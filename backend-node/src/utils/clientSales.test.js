const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildClientPurchases, buildRegisteredVsAnonymous, purchasesQuery } = require('./clientSales');

const client = { id: 7, name: 'Ana', postal_code: '46780', city: 'Oliva', province: 'Valencia' };

const TODAY = '2026-11-11';

test('compras de un cliente: tickets, total, primera y última compra, ticket medio con dos decimales y estado', () => {
  assert.deepEqual(buildClientPurchases({ ...client, tickets: 3, total: '100.00', first_purchase: '1990-01-02', last_purchase: '1990-04-12' }, TODAY), {
    ...client, tickets: 3, total: 100, firstPurchase: '1990-01-02', lastPurchase: '1990-04-12', averageTicket: 33.33,
    status: 'perdida', longAgo: true
  });
  assert.equal(buildClientPurchases({ ...client, tickets: 3, total: '1', first_purchase: '2020-01-01', last_purchase: '2026-10-01' }, TODAY).status, 'habitual');
});

test('cliente sin compras: 0 tickets, total 0 y sin fechas ni ticket medio (no desaparece)', () => {
  assert.deepEqual(buildClientPurchases({ ...client, tickets: null, total: null, first_purchase: null, last_purchase: null }, TODAY), {
    ...client, tickets: 0, total: 0, firstPurchase: null, lastPurchase: null, averageTicket: null, status: 'sin-compras', longAgo: false
  });
});

test('cliente con solo una devolución: total negativo, pero sin tickets de compra no hay ticket medio', () => {
  const result = buildClientPurchases({ ...client, tickets: 0, total: '-50.00', last_purchase: null }, TODAY);
  assert.equal(result.total, -50);
  assert.equal(result.averageTicket, null);
});

test('las compras no devuelven columnas que no se pidieron (nada de source_code ni otros datos personales)', () => {
  const result = buildClientPurchases({ ...client, source_code: 99, phone: '600000000', tickets: 1, total: 10, first_purchase: '1990-04-01', last_purchase: '1990-04-01' }, TODAY);
  assert.deepEqual(Object.keys(result), ['id', 'name', 'postal_code', 'city', 'province', 'tickets', 'total', 'firstPurchase', 'lastPurchase', 'averageTicket', 'status', 'longAgo']);
});

test('registrado frente a anónimo: importes, tickets y porcentaje anónimo en fracción de 4 decimales', () => {
  assert.deepEqual(buildRegisteredVsAnonymous({ registered_amount: '200.00', registered_tickets: 2, anonymous_amount: '100.00', anonymous_tickets: 1 }), {
    registered: { amount: 200, tickets: 2 },
    anonymous: { amount: 100, tickets: 1 },
    anonymousShare: { amount: 0.3333, tickets: 0.3333 }
  });
});

test('sin ventas en el rango: todo a 0 y porcentajes null (no se divide entre cero)', () => {
  assert.deepEqual(buildRegisteredVsAnonymous({}), {
    registered: { amount: 0, tickets: 0 },
    anonymous: { amount: 0, tickets: 0 },
    anonymousShare: { amount: null, tickets: null }
  });
});

test('si un grupo queda en negativo (solo devoluciones) el porcentaje de importe no tiene sentido: null', () => {
  const result = buildRegisteredVsAnonymous({ registered_amount: 100, registered_tickets: 1, anonymous_amount: -50, anonymous_tickets: 0 });
  assert.deepEqual(result.anonymous, { amount: -50, tickets: 0 });
  assert.equal(result.anonymousShare.amount, null);
  assert.equal(result.anonymousShare.tickets, 0);
});

test('solo ventas anónimas: el 100 % es anónimo', () => {
  const result = buildRegisteredVsAnonymous({ registered_amount: 0, registered_tickets: 0, anonymous_amount: 80, anonymous_tickets: 2 });
  assert.deepEqual(result.anonymousShare, { amount: 1, tickets: 1 });
});

test('consulta de compras: sin filtros, solo SQL fijo, ordenada por nombre como la lista de clientes', () => {
  const { sql, values } = purchasesQuery({});
  assert.deepEqual(values, []);
  assert.match(sql, /ORDER BY c\.`name`, c\.`id`$/);
  assert.doesNotMatch(sql, /SELECT \*/);
});

test('consulta de compras: provincia y ciudad van como parámetros ?, nunca pegadas en el SQL', () => {
  const evil = "x' OR 1=1 -- ";
  const { sql, values } = purchasesQuery({ province: evil, city: 'Oliva', search: 'Ana' });
  assert.ok(!sql.includes(evil) && !sql.includes('Oliva') && !sql.includes('Ana'));
  assert.deepEqual(values.slice(0, 2), [evil, 'Oliva']);
  assert.ok(values.includes('%Ana%'));
});

test('consulta de compras: una columna que no es de clientes (teléfono) se ignora', () => {
  const { values } = purchasesQuery({ phone: '600000000' });
  assert.deepEqual(values, []);
});
