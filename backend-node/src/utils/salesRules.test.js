const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildSummary, buildListSummary, MARGIN_SUMS } = require('./salesRules');

const ROW = {
  total: '130.00', units: '5', tickets: 3, mujer: '45.00', hombre: '60.00', unisex: '25.00',
  profit: '37.00', returned_amount: '-50.00', returned_units: '-1', lastSale: '1990-03-13 11:00:00'
};

test('buildSummary pasa los DECIMAL de MySQL (texto) a número', () => {
  assert.deepEqual(buildSummary(ROW), {
    total: 130, units: 5, tickets: 3, mujer: 45, hombre: 60, unisex: 25, profit: 37,
    returns: { amount: 50, units: 1 },
    lastSale: '1990-03-13 11:00:00'
  });
});

test('buildSummary da las devoluciones en positivo: «se devolvieron 50 € y 1 prenda»', () => {
  const { returns } = buildSummary({ ...ROW, returned_amount: '-120.50', returned_units: '-3' });
  assert.deepEqual(returns, { amount: 120.5, units: 3 });
});

test('buildSummary sin devoluciones da 0 y no −0', () => {
  const { returns } = buildSummary({ ...ROW, returned_amount: '0.00', returned_units: '0' });
  assert.ok(Object.is(returns.amount, 0) && Object.is(returns.units, 0));
});

test('buildSummary de un periodo sin ventas: todo a 0 y lastSale null', () => {
  const empty = { total: '0.00', units: '0', tickets: 0, mujer: '0.00', hombre: '0.00', unisex: '0.00', profit: '0.00', returned_amount: '0.00', returned_units: '0', lastSale: null };
  const summary = buildSummary(empty);
  assert.equal(summary.total, 0);
  assert.equal(summary.lastSale, null);
});

// Resumen de la lista de Ventas (/api/sales): lleva el margen con cobertura, con la misma regla que /summary.
const LIST_ROW = { line_count: 8, units: '5', amount: '130.00', profit: '37.00', garment_amount: '125.00', garment_amount_with_cost: '65.00' };

test('buildListSummary pasa los DECIMAL a número y añade el margen con cobertura (52 % < 70 %: sin %)', () => {
  assert.deepEqual(buildListSummary(LIST_ROW), {
    lines: 8, units: 5, amount: 130, profit: 37,
    margin: { coverage: 0.52, margin: null, profit: 37, hasEnoughCost: false }
  });
});

test('buildListSummary con coste en todas las prendas da el margen sobre el importe con coste', () => {
  const { margin } = buildListSummary({ ...LIST_ROW, profit: '37.00', garment_amount: '65.00', garment_amount_with_cost: '65.00' });
  assert.deepEqual(margin, { coverage: 1, margin: 0.5692, profit: 37, hasEnoughCost: true });
});

test('buildListSummary sin líneas: todo a 0 y margen sin cobertura (null), nunca un 0 % inventado', () => {
  const empty = { line_count: 0, units: '0', amount: '0', profit: '0', garment_amount: '0', garment_amount_with_cost: '0' };
  assert.deepEqual(buildListSummary(empty), {
    lines: 0, units: 0, amount: 0, profit: 0,
    margin: { coverage: null, margin: null, profit: 0, hasEnoughCost: false }
  });
});

test('MARGIN_SUMS es SQL fijo con los dos alias que lee buildListSummary', () => {
  assert.match(MARGIN_SUMS, /AS garment_amount,/);
  assert.match(MARGIN_SUMS, /AS garment_amount_with_cost$/);
  assert.doesNotMatch(MARGIN_SUMS, /\?/);
});
