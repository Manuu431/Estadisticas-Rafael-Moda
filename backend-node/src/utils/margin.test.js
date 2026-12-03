const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildMargin, MIN_COVERAGE } = require('./margin');

test('el mínimo de cobertura es el 70 %', () => {
  assert.equal(MIN_COVERAGE, 0.7);
});

test('cobertura suficiente: margen = beneficio / importe de prendas con coste', () => {
  assert.deepEqual(buildMargin({ garmentAmount: 1000, garmentAmountWithCost: 800, profit: 320 }), {
    coverage: 0.8, margin: 0.4, profit: 320, hasEnoughCost: true
  });
});

test('cobertura justo en el 70 %: ya es suficiente', () => {
  const result = buildMargin({ garmentAmount: 100, garmentAmountWithCost: 70, profit: 28 });
  assert.equal(result.coverage, 0.7);
  assert.equal(result.hasEnoughCost, true);
  assert.equal(result.margin, 0.4);
});

test('cobertura por debajo del 70 %: sin margen, pero el beneficio sigue siendo el de las líneas con coste', () => {
  assert.deepEqual(buildMargin({ garmentAmount: 125, garmentAmountWithCost: 65, profit: 37 }), {
    coverage: 0.52, margin: null, profit: 37, hasEnoughCost: false
  });
});

test('sin ventas de prenda: cobertura y margen null, sin cobertura suficiente', () => {
  assert.deepEqual(buildMargin({ garmentAmount: 0, garmentAmountWithCost: 0, profit: 0 }), {
    coverage: null, margin: null, profit: 0, hasEnoughCost: false
  });
});

test('llegan null o texto de la base de datos (SUM vacío, DECIMAL): se tratan como números', () => {
  assert.deepEqual(buildMargin({ garmentAmount: null, garmentAmountWithCost: null, profit: null }), {
    coverage: null, margin: null, profit: 0, hasEnoughCost: false
  });
  assert.equal(buildMargin({ garmentAmount: '200.00', garmentAmountWithCost: '200.00', profit: '50.00' }).margin, 0.25);
});

test('denominador 0 con cobertura suficiente (devolución que anula lo vendido): margen null, sin dividir entre 0', () => {
  const result = buildMargin({ garmentAmount: 50, garmentAmountWithCost: 0, profit: 0 });
  assert.equal(result.margin, null);
  const zero = buildMargin({ garmentAmount: 0.01, garmentAmountWithCost: 0.01, profit: 0 });
  assert.equal(zero.margin, 0);
});

test('importe de prendas negativo (más devoluciones que ventas): no hay cobertura fiable', () => {
  const result = buildMargin({ garmentAmount: -50, garmentAmountWithCost: -50, profit: -10 });
  assert.equal(result.coverage, null);
  assert.equal(result.margin, null);
  assert.equal(result.hasEnoughCost, false);
});

test('redondeo a 4 decimales en cobertura y margen', () => {
  const result = buildMargin({ garmentAmount: 3, garmentAmountWithCost: 2, profit: 1 });
  assert.equal(result.coverage, 0.6667);
  const margin = buildMargin({ garmentAmount: 3, garmentAmountWithCost: 3, profit: 1 });
  assert.equal(margin.margin, 0.3333);
});

test('todas las prendas sin coste: cobertura 0, sin margen y beneficio 0 (no un margen inventado)', () => {
  assert.deepEqual(buildMargin({ garmentAmount: 240, garmentAmountWithCost: 0, profit: 0 }), {
    coverage: 0, margin: null, profit: 0, hasEnoughCost: false
  });
});

test('justo por debajo del 70 % no pasa aunque la cobertura redondeada diga 0,7', () => {
  const result = buildMargin({ garmentAmount: 100000, garmentAmountWithCost: 69996, profit: 28000 });
  assert.equal(result.coverage, 0.7);
  assert.equal(result.hasEnoughCost, false);
  assert.equal(result.margin, null);
});

test('devoluciones: restan del importe con coste y pueden dejar la cobertura por debajo del 70 %', () => {
  // 1.000 € vendidos (800 con coste) y se devuelven 200 € de prendas con coste: 600 de 800 = 75 %.
  const ok = buildMargin({ garmentAmount: 800, garmentAmountWithCost: 600, profit: 240 });
  assert.equal(ok.coverage, 0.75);
  assert.equal(ok.margin, 0.4);
  // Si se devuelven 300 € con coste: 500 de 700 = 71,43 %; con 400 €: 400 de 600 = 66,67 %, ya sin margen.
  assert.equal(buildMargin({ garmentAmount: 700, garmentAmountWithCost: 500, profit: 200 }).hasEnoughCost, true);
  const low = buildMargin({ garmentAmount: 600, garmentAmountWithCost: 400, profit: 160 });
  assert.equal(low.coverage, 0.6667);
  assert.equal(low.margin, null);
  assert.equal(low.profit, 160);
});
