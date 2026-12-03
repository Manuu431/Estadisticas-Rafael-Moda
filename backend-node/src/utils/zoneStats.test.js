const { test } = require('node:test');
const assert = require('node:assert/strict');
const { ZONE_CLIENTS, placeKey, buildZoneStats } = require('./zoneStats');

const TODAY = '2026-11-17';
const row = (city, province, cp, tickets, total, last) => ({ postal_code: cp, city, province, tickets, total, last_date: last });

test('placeKey ignora mayúsculas, acentos, signos y espacios de más', () => {
  assert.equal(placeKey('  ÓLIVA '), 'oliva');
  assert.equal(placeKey('La Font d´en  Carròs'), 'la font d en carros');
  assert.equal(placeKey(null), '');
  assert.equal(placeKey('   '), '');
});

test('la consulta es texto fijo: sin parámetros, sin nombre ni id de clienta en lo que devuelve', () => {
  assert.ok(!ZONE_CLIENTS.includes('?'));
  const selected = ZONE_CLIENTS.slice(0, ZONE_CLIENTS.indexOf('FROM'));
  assert.ok(!/name|client_id|\bid\b/i.test(selected), selected);
  assert.ok(/postal_code/.test(selected));
});

test('sin clientas: todo a cero y listas vacías', () => {
  const stats = buildZoneStats({ today: TODAY, clients: [] });
  assert.equal(stats.summary.clients, 0);
  assert.deepEqual(stats.provinces, []);
  assert.deepEqual(stats.cities, []);
  assert.deepEqual(stats.postalCodes, []);
  assert.equal(stats.areas.every((area) => area.clients === 0 && area.share === null), true);
});

test('agrupa poblaciones aunque estén escritas distinto y enseña la forma más repetida', () => {
  const stats = buildZoneStats({
    today: TODAY,
    clients: [
      row('Oliva', 'Valencia', '46780', 3, 300, '2026-10-01'),
      row('OLIVA', 'Valencia', '46780', 1, 50.5, '2020-01-01'),
      row('Oliva', 'Valencia', '46780', 2, 100, '2026-02-01'),
      row('Pego', 'Alicante', '03780', 4, 400, '2026-09-01')
    ]
  });
  assert.equal(stats.cities.length, 2);
  const oliva = stats.cities.find((c) => c.name === 'Oliva');
  assert.deepEqual(
    { clients: oliva.clients, active: oliva.active, tickets: oliva.tickets, total: oliva.total, province: oliva.province },
    { clients: 3, active: 2, tickets: 6, total: 450.5, province: 'Valencia' }
  );
  assert.deepEqual(stats.cities.map((c) => c.name), ['Oliva', 'Pego']);
  assert.equal(stats.cities[0].share, 0.5297);
  assert.equal(stats.summary.total, 850.5);
});

test('«activa» = última compra en los últimos 12 meses (el mismo día de hace un año cuenta)', () => {
  const stats = buildZoneStats({
    today: TODAY,
    clients: [row('Oliva', 'Valencia', '46780', 1, 10, '2025-11-17'), row('Oliva', 'Valencia', '46780', 1, 10, '2025-11-16'), row('Oliva', 'Valencia', '46780', 1, 10, null)]
  });
  assert.equal(stats.summary.active, 1);
});

test('provincias: por importe; las clientas sin provincia no entran en la lista pero sí en el resumen', () => {
  const stats = buildZoneStats({
    today: TODAY,
    clients: [
      row('Oliva', 'Valencia', '46780', 2, 200, '2026-01-01'),
      row('Madrid', 'Madrid', '28014', 1, 500, '2026-01-01'),
      row('Xativa', null, null, 1, 30, '2026-01-01')
    ]
  });
  assert.deepEqual(stats.provinces.map((p) => [p.name, p.clients, p.total]), [['Madrid', 1, 500], ['Valencia', 1, 200]]);
  assert.equal(stats.summary.noProvince.clients, 1);
  assert.equal(stats.summary.noProvince.total, 30);
});

test('tramos de código postal: las tres primeras cifras, solo con CP de 5 cifras', () => {
  const stats = buildZoneStats({
    today: TODAY,
    clients: [
      row('Oliva', 'Valencia', '46780', 1, 100, '2026-01-01'),
      row('Piles', 'Valencia', '46787', 1, 50, '2026-01-01'),
      row('Pego', 'Alicante', '03780', 1, 300, '2026-01-01'),
      row('Oliva', 'Valencia', '4678', 1, 20, '2026-01-01'),
      row('Oliva', 'Valencia', null, 1, 20, '2026-01-01')
    ]
  });
  assert.deepEqual(stats.postalCodes.map((p) => [p.code, p.province, p.clients, p.total]), [['037', 'Alicante', 1, 300], ['467', 'Valencia', 2, 150]]);
  assert.equal(stats.summary.noPostalCode.clients, 2);
});

test('zonas: la población de la tienda, el resto de su provincia, fuera y sin zona', () => {
  const stats = buildZoneStats({
    today: TODAY,
    clients: [
      row('óliva', 'Valencia', '46780', 1, 100, '2026-01-01'),
      row('Oliva', null, null, 1, 10, '2026-01-01'),
      row('Gandia', 'Valencia', '46700', 1, 200, '2026-01-01'),
      row('Pego', 'Alicante', '03780', 1, 300, '2026-01-01'),
      row(null, null, null, 1, 40, '2026-01-01'),
      row(null, 'Valencia', null, 1, 60, '2026-01-01')
    ]
  });
  const by = Object.fromEntries(stats.areas.map((a) => [a.key, a]));
  assert.deepEqual([by.local.clients, by.local.total], [2, 110]);
  assert.deepEqual([by.provincia.clients, by.provincia.total], [2, 260]);
  assert.deepEqual([by.fuera.clients, by.fuera.total], [1, 300]);
  assert.deepEqual([by.sinZona.clients, by.sinZona.total], [1, 40]);
  assert.equal(stats.areas.reduce((sum, a) => sum + a.clients, 0), stats.summary.clients);
  assert.deepEqual(stats.shop, { city: 'Oliva', province: 'Valencia' });
});

test('importes con céntimos sin arrastrar redondeos y sin -0', () => {
  const stats = buildZoneStats({
    today: TODAY,
    clients: [row('A', 'Valencia', '46001', 1, 0.1, '2026-01-01'), row('A', 'Valencia', '46001', 1, 0.2, '2026-01-01'), row('B', 'Madrid', '28001', 1, -0, '2026-01-01')]
  });
  assert.equal(stats.cities.find((c) => c.name === 'A').total, 0.3);
  assert.ok(Object.is(stats.cities.find((c) => c.name === 'B').total, 0));
});
