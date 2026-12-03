const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildClientStats, median, FREQUENCY_GROUPS, STATUS_ORDER } = require('./clientStats');

// Estadísticas de clientas (F7, tanda 3). Datos inventados: cada fila es un ticket de una clienta registrada, con su día,
// su importe neto (sin cobros) y si es una compra de verdad (prenda o arreglo; un ticket de solo devolución no lo es).
const today = '2026-11-13';
const t = (client, date, amount, purchase = 1) => ({ client_id: client, date, amount, purchase });

test('median: la del medio; con un número par, la media de las dos del medio; sin datos, null', () => {
  assert.equal(median([]), null);
  assert.equal(median([5]), 5);
  assert.equal(median([9, 1, 5]), 5);
  assert.equal(median([1, 2, 3, 10]), 2.5);
});

test('sin datos: todo a cero o null, sin años', () => {
  const stats = buildClientStats({ today, tickets: [], anonymousDays: [] });
  assert.deepEqual(stats.summary, { clients: 0, active: 0, newThisYear: 0, year: 2026, anonymousShareLast12: null });
  assert.deepEqual(stats.years, []);
  assert.deepEqual(stats.cohorts, []);
  assert.equal(stats.frequency.medianGapDays, null);
  assert.equal(stats.frequency.medianFirstGapDays, null);
  assert.equal(stats.concentration.last12.top10.share, null);
  assert.equal(stats.statuses.every((row) => row.clients === 0), true);
  assert.deepEqual(stats.statuses.map((row) => row.key), STATUS_ORDER);
});

test('nuevas y que vuelven por año: nueva = primera compra ese año; los años sin nada salen a cero', () => {
  const stats = buildClientStats({
    today,
    tickets: [
      t(1, '2023-03-01', 100), t(1, '2025-05-01', 50), t(1, '2026-01-10', 20),
      t(2, '2025-02-01', 80), t(2, '2025-02-01', 10), // dos tickets el mismo día
      t(3, '2026-06-01', 40)
    ],
    anonymousDays: [{ date: '2025-07-01', amount: 30 }, { date: '2024-01-02', amount: 5 }]
  });
  assert.deepEqual(stats.years.map((y) => y.year), [2023, 2024, 2025, 2026]);
  const [y2023, y2024, y2025, y2026] = stats.years.map(({ months: _months, ...year }) => year); // los meses, en su propio test
  assert.deepEqual(y2023, { year: 2023, clients: 1, newClients: 1, returning: 0, amount: 100, registeredAmount: 100, newAmount: 100, returningAmount: 0, anonymousAmount: 0, partial: false, firstDataYear: true });
  assert.deepEqual(y2024, { year: 2024, clients: 0, newClients: 0, returning: 0, amount: 5, registeredAmount: 0, newAmount: 0, returningAmount: 0, anonymousAmount: 5, partial: false, firstDataYear: false });
  assert.equal(y2025.clients, 2);
  assert.equal(y2025.newClients, 1);
  assert.equal(y2025.returning, 1);
  assert.equal(y2025.newAmount, 90);
  assert.equal(y2025.returningAmount, 50);
  assert.equal(y2025.registeredAmount, 140);
  assert.equal(y2025.anonymousAmount, 30);
  assert.equal(y2025.amount, 170);
  assert.equal(y2026.partial, true);
  assert.equal(y2026.newClients, 1);
  assert.equal(y2026.returning, 1);
});

test('el primer año con datos sale aunque solo tenga ventas anónimas', () => {
  const stats = buildClientStats({ today, tickets: [t(1, '2025-01-01', 10)], anonymousDays: [{ date: '2024-05-05', amount: 7 }] });
  assert.equal(stats.years[0].year, 2024);
  assert.equal(stats.years[0].firstDataYear, true);
  assert.equal(stats.years[1].firstDataYear, false);
});

test('un ticket de solo devolución no hace clienta ni «nueva», pero su importe cuenta en lo vendido del año', () => {
  const stats = buildClientStats({ today, tickets: [t(1, '2026-01-01', 60), t(2, '2026-02-01', -25, 0)], anonymousDays: [] });
  const [year] = stats.years;
  assert.equal(year.clients, 1);
  assert.equal(year.newClients, 1);
  assert.equal(year.registeredAmount, 35);
  assert.equal(year.newAmount, 60);
  assert.equal(year.returningAmount, -25);
  assert.equal(stats.summary.clients, 1);
});

test('resumen: clientas con compras, activas en los últimos 12 meses, nuevas este año y parte anónima', () => {
  const stats = buildClientStats({
    today,
    tickets: [
      t(1, '2020-01-01', 100), t(1, '2025-11-13', 50), // el mismo día de hace 12 meses: aún activa
      t(2, '2025-11-12', 30),                          // un día antes: ya no
      t(3, '2026-02-01', 40),
      t(4, '2026-03-01', -10, 0)                        // solo una devolución: no es clienta con compras
    ],
    anonymousDays: [{ date: '2026-01-01', amount: 30 }, { date: '2025-01-01', amount: 1000 }]
  });
  assert.equal(stats.summary.clients, 3);
  assert.equal(stats.summary.active, 2);
  assert.equal(stats.summary.newThisYear, 1);
  assert.equal(stats.summary.year, 2026);
  // Últimos 12 meses: registradas 50 + 40 − 10 = 80; anónimas 30 → 30 / 110.
  assert.equal(stats.summary.anonymousShareLast12, 0.2727);
});

test('frecuencia: grupos por número de compras con lo que gasta cada uno', () => {
  assert.deepEqual(FREQUENCY_GROUPS.map((g) => [g.min, g.max]), [[1, 1], [2, 2], [3, 5], [6, 10], [11, 15], [16, 20], [21, null]]);
  const tickets = [];
  const buy = (client, n, amount) => {
    for (let i = 0; i < n; i += 1) tickets.push(t(client, `2020-01-${String(i + 1).padStart(2, '0')}`, amount));
  };
  buy(1, 1, 10); buy(2, 1, 20); buy(3, 2, 15); buy(4, 4, 10); buy(5, 12, 5); buy(6, 16, 1); buy(7, 21, 1);
  const { frequency } = buildClientStats({ today, tickets, anonymousDays: [] });
  assert.deepEqual(frequency.groups.map((g) => [g.key, g.clients, g.amount]), [
    ['1', 2, 30], ['2', 1, 30], ['3-5', 1, 40], ['6-10', 0, 0], ['11-15', 1, 60], ['16-20', 1, 16], ['21+', 1, 21]
  ]);
  assert.equal(frequency.clients, 7);
  assert.equal(frequency.amount, 197);
});

test('frecuencia: dos tickets el mismo día son dos compras (como en la Lista) pero una sola visita para los días entre compras', () => {
  const stats = buildClientStats({
    today,
    tickets: [
      t(1, '2026-01-01', 10), t(1, '2026-01-01', 10), t(1, '2026-01-11', 10), t(1, '2026-01-31', 10), // días: 10, 20
      t(2, '2026-02-01', 10), t(2, '2026-03-03', 10),                                                  // 30
      t(3, '2026-04-01', 10),
      t(4, '2026-05-01', -5, 0), t(4, '2026-05-01', 20)
    ],
    anonymousDays: [{ date: '2011-01-01', amount: 1 }] // el primer año con datos es otro
  });
  assert.equal(stats.frequency.groups.find((g) => g.key === '3-5').clients, 1); // la 1: 4 tickets de compra
  assert.equal(stats.frequency.medianGapDays, 20);       // 10, 20, 30
  assert.equal(stats.frequency.medianFirstGapDays, 20);  // 10 (clienta 1), 30 (clienta 2)
  assert.equal(stats.frequency.gaps, 3);
});

test('la primera compra del primer año con datos no cuenta para «de la primera a la segunda»', () => {
  const stats = buildClientStats({
    today,
    tickets: [t(1, '2011-01-01', 10), t(1, '2011-01-21', 10), t(2, '2012-01-01', 10), t(2, '2012-01-05', 10)],
    anonymousDays: []
  });
  assert.equal(stats.frequency.medianGapDays, 12);
  assert.equal(stats.frequency.medianFirstGapDays, 4);
});

test('concentración: el 10 % y el 20 % que más compra (redondeando hacia arriba) sobre lo de las que compraron', () => {
  const tickets = [];
  // 10 clientas que compraron en los últimos 12 meses: 1000, 500, 100 × 8 = 2300.
  [1000, 500, 100, 100, 100, 100, 100, 100, 100, 100].forEach((amount, i) => tickets.push(t(i + 1, '2026-06-01', amount)));
  // Una de hace años con mucho gasto: solo cuenta «desde siempre».
  tickets.push(t(99, '2015-06-01', 5000));
  const { concentration } = buildClientStats({ today, tickets, anonymousDays: [{ date: '2026-06-01', amount: 2300 }] });
  assert.deepEqual(concentration.last12.top10, { clients: 1, amount: 1000, share: 0.4348 });
  assert.deepEqual(concentration.last12.top20, { clients: 2, amount: 1500, share: 0.6522 });
  assert.equal(concentration.last12.clients, 10);
  assert.equal(concentration.last12.amount, 2300);
  assert.equal(concentration.last12.anonymousShare, 0.5);
  // Desde siempre: 11 clientas → el 10 % son 2 (5000 + 1000) de 7300.
  assert.deepEqual(concentration.all.top10, { clients: 2, amount: 6000, share: 0.8219 });
  assert.equal(concentration.all.anonymousShare, 0.2396);
});

test('concentración: sin compras o con un total que no es positivo, el porcentaje es null', () => {
  const { concentration } = buildClientStats({ today, tickets: [t(1, '2026-06-01', -50)], anonymousDays: [] });
  assert.equal(concentration.last12.top10.share, null);
  assert.equal(concentration.last12.anonymousShare, null);
});

test('estado: los mismos grupos que la Lista, con lo gastado en los últimos 12 meses y desde siempre', () => {
  const stats = buildClientStats({
    today,
    tickets: [
      // habitual: 3 compras, la última hace 1 mes
      t(1, '2024-01-01', 100), t(1, '2025-01-01', 100), t(1, '2026-10-13', 50),
      // en riesgo: 3 compras, la última hace 10 meses
      t(2, '2024-01-01', 10), t(2, '2024-06-01', 10), t(2, '2026-01-13', 10),
      // perdida (12–24 meses)
      t(3, '2023-01-01', 20), t(3, '2023-06-01', 20), t(3, '2025-06-01', 20),
      // perdida hace más de dos años
      t(4, '2015-01-01', 30), t(4, '2015-02-01', 30), t(4, '2016-01-01', 30),
      // nueva
      t(5, '2026-09-01', 70),
      // ocasional, con una devolución reciente (resta en los últimos 12 meses)
      t(6, '2019-01-01', 80), t(6, '2026-02-01', -15, 0)
    ],
    anonymousDays: []
  });
  const byKey = Object.fromEntries(stats.statuses.map((row) => [row.key, row]));
  assert.deepEqual(stats.statuses.map((row) => row.key), ['habitual', 'riesgo', 'perdida', 'perdida-antigua', 'nueva', 'ocasional']);
  assert.deepEqual(byKey.habitual, { key: 'habitual', clients: 1, amountLast12: 50, amountAll: 250 });
  assert.deepEqual(byKey.riesgo, { key: 'riesgo', clients: 1, amountLast12: 10, amountAll: 30 });
  assert.deepEqual(byKey.perdida, { key: 'perdida', clients: 1, amountLast12: 0, amountAll: 60 });
  assert.deepEqual(byKey['perdida-antigua'], { key: 'perdida-antigua', clients: 1, amountLast12: 0, amountAll: 90 });
  assert.deepEqual(byKey.nueva, { key: 'nueva', clients: 1, amountLast12: 70, amountAll: 70 });
  assert.deepEqual(byKey.ocasional, { key: 'ocasional', clients: 1, amountLast12: -15, amountAll: 65 });
});

test('cohortes: por año de la primera compra, cuántas volvieron otro día y cuántas siguen viniendo', () => {
  const stats = buildClientStats({
    today,
    tickets: [
      t(1, '2024-03-01', 10), t(1, '2024-03-01', 10),  // dos tickets el mismo día: no volvió
      t(2, '2024-05-01', 10), t(2, '2026-01-01', 10),  // volvió y sigue
      t(3, '2024-07-01', 10), t(3, '2024-09-01', 10),  // volvió, ya no viene
      t(4, '2026-02-01', 10),
      t(5, '2026-03-01', 10, 0)                         // solo devolución: no es de ninguna cohorte
    ],
    anonymousDays: []
  });
  assert.deepEqual(stats.cohorts, [
    { year: 2024, clients: 3, returned: 2, active: 1, firstDataYear: true },
    { year: 2025, clients: 0, returned: 0, active: 0, firstDataYear: false },
    { year: 2026, clients: 1, returned: 0, active: 1, firstDataYear: false }
  ]);
});

test('importes en céntimos: no arrastra los errores de coma flotante', () => {
  const stats = buildClientStats({ today, tickets: [t(1, '2026-01-01', 0.1), t(1, '2026-01-02', 0.2)], anonymousDays: [] });
  assert.equal(stats.years[0].registeredAmount, 0.3);
  assert.equal(stats.frequency.amount, 0.3);
});

test('acepta importes como texto (DECIMAL de MySQL) y las fechas de los tickets en cualquier orden', () => {
  const stats = buildClientStats({ today, tickets: [t(1, '2026-05-01', '20.50'), t(1, '2026-01-01', '10.25')], anonymousDays: [{ date: '2025-01-01', amount: '1.00' }] });
  assert.equal(stats.years[1].registeredAmount, 30.75);
  assert.equal(stats.years[0].anonymousAmount, 1);
  assert.equal(stats.frequency.medianFirstGapDays, 120);
});

test('meses de cada año: misma cuenta que el año, nueva = primera compra ese mes; el año en curso hasta el mes de hoy', () => {
  const stats = buildClientStats({
    today,
    tickets: [
      t(1, '2025-03-01', 100), t(1, '2025-03-20', 10), t(1, '2026-02-10', 20),
      t(2, '2026-02-01', 80), t(2, '2026-05-01', 30)
    ],
    anonymousDays: [{ date: '2026-02-03', amount: 7 }]
  });
  const [y2025, y2026] = stats.years;
  assert.deepEqual(y2025.months.map((m) => m.month), Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`));
  assert.equal(y2026.months.length, 11);
  assert.equal(y2026.months.at(-1).partial, true);
  assert.equal(y2026.months[0].partial, false);
  const mar = y2025.months[2];
  assert.deepEqual([mar.clients, mar.newClients, mar.returning, mar.registeredAmount], [1, 1, 0, 110]);
  const feb = y2026.months[1];
  assert.deepEqual([feb.clients, feb.newClients, feb.returning, feb.newAmount, feb.returningAmount, feb.anonymousAmount, feb.amount],
    [2, 1, 1, 80, 20, 7, 107]);
  const may = y2026.months[4];
  assert.deepEqual([may.clients, may.newClients, may.returning], [1, 0, 1]);
  assert.deepEqual([y2026.months[0].clients, y2026.months[0].amount], [0, 0]);
  // Los importes de los meses suman los del año. «Nuevas» no: la 2 es nueva en 2026, pero en mayo ya había comprado en febrero.
  const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);
  for (const year of stats.years) {
    for (const key of ['amount', 'registeredAmount', 'anonymousAmount']) {
      assert.equal(Math.round(sum(year.months, key) * 100), Math.round(year[key] * 100), `${year.year} ${key}`);
    }
  }
});
