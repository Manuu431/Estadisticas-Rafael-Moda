const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildClientGroups, FAMILY_LIMIT } = require('./clientGroups');

// Idea 8: registradas frente a anónimas. Datos inventados con la forma de las dos consultas fijas:
//   totals: por grupo (registrada o no) y ventana (últimos 12 meses o antes), tickets, importe neto, prendas y devuelto\n//           (en negativo, como llega de la base de datos).
//   lines:  por grupo, ventana, si es prenda, familia y sección, el importe neto.
const today = '2026-12-03';
const total = (registered, recent, tickets, amount, units = 0, returned = 0) => ({
  registered, recent, tickets, amount, units, returned_amount: returned
});
const line = (registered, recent, name, section, amount, product = 1) => ({ registered, recent, is_product: product, name, section, amount });

test('sin ventas: ceros, ticket medio y partes null (nunca un 0 inventado)', () => {
  const groups = buildClientGroups({ today, totals: [], lines: [] });
  assert.equal(groups.today, today);
  assert.equal(groups.from, '2025-12-03');
  for (const view of [groups.last12, groups.all]) {
    assert.deepEqual(view.registered, { amount: 0, tickets: 0, units: 0, averageTicket: null, returns: 0 });
    assert.deepEqual(view.anonymous, { amount: 0, tickets: 0, units: 0, averageTicket: null, returns: 0 });
    assert.equal(view.registeredShare, null);
    assert.deepEqual(view.sections.map((row) => [row.key, row.registered.share, row.anonymous.share]), [
      ['mujer', null, null], ['hombre', null, null], ['unisex', null, null]
    ]);
    assert.deepEqual(view.families, []);
  }
});

test('ventanas: los últimos 12 meses solo cuentan lo reciente; desde siempre, todo', () => {
  const groups = buildClientGroups({
    today,
    totals: [
      total(1, 1, 4, 400, 6, -20), total(1, 0, 6, 300.5, 7, 0),
      total(0, 1, 2, 100, 2, 0), total(0, 0, 1, 50, 1, -10)
    ],
    lines: []
  });
  assert.deepEqual(groups.last12.registered, { amount: 400, tickets: 4, units: 6, averageTicket: 100, returns: 20 });
  assert.deepEqual(groups.last12.anonymous, { amount: 100, tickets: 2, units: 2, averageTicket: 50, returns: 0 });
  assert.deepEqual(groups.all.registered, { amount: 700.5, tickets: 10, units: 13, averageTicket: 70.05, returns: 20 });
  assert.deepEqual(groups.all.anonymous, { amount: 150, tickets: 3, units: 3, averageTicket: 50, returns: 10 });
  assert.equal(groups.last12.registeredShare, 0.8);
  assert.equal(groups.all.registeredShare, 0.8236);
});

test('ticket medio en céntimos y redondeado; sin tickets de compra (solo devoluciones), null', () => {
  const groups = buildClientGroups({ today, totals: [total(1, 1, 3, 100), total(0, 1, 0, -30, 0, -30)], lines: [] });
  assert.equal(groups.last12.registered.averageTicket, 33.33);
  assert.equal(groups.last12.anonymous.averageTicket, null);
  // Con un grupo en negativo la parte no tiene sentido.
  assert.equal(groups.last12.registeredShare, null);
});

test('secciones: parte de lo vendido por cada grupo, con arreglos y descuentos (todo lo que es venta)', () => {
  const groups = buildClientGroups({
    today,
    totals: [],
    lines: [
      line(1, 1, 'Vestidos', 'mujer', 300), line(1, 1, 'Arreglos', 'unisex', 20, 0), line(1, 1, 'Camisas', 'hombre', 80),
      line(1, 0, 'Vestidos', 'mujer', 100),
      line(0, 1, 'Camisas', 'hombre', 50), line(0, 1, 'Vestidos', 'mujer', 50)
    ]
  });
  const row = (view, key) => view.sections.find((item) => item.key === key);
  assert.deepEqual(row(groups.last12, 'mujer'), { key: 'mujer', registered: { amount: 300, share: 0.75 }, anonymous: { amount: 50, share: 0.5 } });
  assert.deepEqual(row(groups.last12, 'unisex'), { key: 'unisex', registered: { amount: 20, share: 0.05 }, anonymous: { amount: 0, share: 0 } });
  assert.deepEqual(row(groups.all, 'mujer').registered, { amount: 400, share: 0.8 });
});

test('familias: solo prendas, ordenadas por lo que suman los dos grupos; parte sobre las prendas de cada grupo', () => {
  const groups = buildClientGroups({
    today,
    totals: [],
    lines: [
      line(1, 1, 'Vestidos', 'mujer', 300), line(1, 1, 'Vestidos', 'unisex', 100), line(1, 1, 'Camisas', 'hombre', 100),
      line(1, 1, 'Arreglos', 'unisex', 999, 0), // un arreglo no es una familia de prendas
      line(0, 1, 'Camisas', 'hombre', 450), line(0, 1, 'Bolsos', 'mujer', 50)
    ]
  });
  assert.deepEqual(groups.last12.families, [
    { name: 'Camisas', other: false, registered: { amount: 100, share: 0.2 }, anonymous: { amount: 450, share: 0.9 } },
    { name: 'Vestidos', other: false, registered: { amount: 400, share: 0.8 }, anonymous: { amount: 0, share: 0 } },
    { name: 'Bolsos', other: false, registered: { amount: 0, share: 0 }, anonymous: { amount: 50, share: 0.1 } }
  ]);
});

test(`familias: las ${FAMILY_LIMIT} primeras y el resto junto en «Otras»`, () => {
  const lines = Array.from({ length: FAMILY_LIMIT + 3 }, (_, i) => line(1, 1, `F${i + 1}`, 'mujer', 100 - i));
  const groups = buildClientGroups({ today, totals: [], lines });
  const { families } = groups.last12;
  assert.equal(families.length, FAMILY_LIMIT + 1);
  assert.deepEqual(families.slice(0, 2).map((row) => row.name), ['F1', 'F2']);
  const other = families.at(-1);
  const rest = [100 - FAMILY_LIMIT, 99 - FAMILY_LIMIT, 98 - FAMILY_LIMIT].reduce((sum, value) => sum + value, 0);
  assert.deepEqual([other.name, other.other, other.registered.amount, other.anonymous.amount], [null, true, rest, 0]);
  // Las partes suman 1 (con su redondeo a cuatro decimales).
  assert.ok(Math.abs(families.reduce((sum, row) => sum + row.registered.share, 0) - 1) < 0.001);
});

test('una familia con devoluciones puede quedar en negativo; un grupo sin prendas en positivo da partes null', () => {
  const groups = buildClientGroups({
    today,
    totals: [],
    lines: [line(1, 1, 'Vestidos', 'mujer', 200), line(1, 1, 'Faldas', 'mujer', -20), line(0, 1, 'Faldas', 'mujer', -10)]
  });
  const faldas = groups.last12.families.find((row) => row.name === 'Faldas');
  assert.deepEqual(faldas.registered, { amount: -20, share: -0.1111 });
  assert.deepEqual(faldas.anonymous, { amount: -10, share: null });
});

test('las fechas de la ventana salen de monthsBefore (fin de mes recortado)', () => {
  assert.equal(buildClientGroups({ today: '2027-02-28', totals: [], lines: [] }).from, '2026-02-28');
});
