const { test } = require('node:test');
const assert = require('node:assert/strict');
const { CASH_RULES, classifyMethod, methodName } = require('./cashRules');

test('dinero: contado, tarjeta, a cuenta, resto contado, compensado (cheques de campaña) y bizum', () => {
  for (const code of [0, 1, 3, 4, 10, 105]) assert.equal(classifyMethod(code).kind, 'money', `forma ${code}`);
});

test('devuelto: devolución en efectivo y en tarjeta', () => {
  for (const code of [102, 106]) assert.equal(classifyMethod(code).kind, 'returned', `forma ${code}`);
});

test('no es dinero: vales de la tienda y la marca de pendiente', () => {
  for (const code of [2, 101, 99]) assert.equal(classifyMethod(code).kind, 'notMoney', `forma ${code}`);
});

test('reparto del dinero por forma: efectivo 0, 3, 4; tarjeta 1; bizum 105', () => {
  assert.deepEqual([0, 3, 4].map((code) => classifyMethod(code).split), ['cash', 'cash', 'cash']);
  assert.equal(classifyMethod(1).split, 'card');
  assert.equal(classifyMethod(105).split, 'bizum');
  assert.equal(classifyMethod(10).split, 'cheques');
});

test('una forma de dinero que no está en el reparto va a «otros»', () => {
  const rules = { ...CASH_RULES, money: [...CASH_RULES.money, 7] };
  assert.deepEqual(classifyMethod(7, rules), { kind: 'money', split: 'other' });
});

test('una forma desconocida no se cuenta como dinero (nunca se inventa caja)', () => {
  assert.deepEqual(classifyMethod(55), { kind: 'unknown', split: null });
});

test('ninguna forma está en dos grupos y el reparto solo usa formas de dinero', () => {
  const all = [...CASH_RULES.money, ...CASH_RULES.returned, ...CASH_RULES.notMoney];
  assert.equal(new Set(all).size, all.length);
  for (const codes of Object.values(CASH_RULES.split)) {
    for (const code of codes) assert.ok(CASH_RULES.money.includes(code), `forma ${code}`);
  }
});

test('nombre de cada forma para la lista de pagos, y uno genérico si no se conoce', () => {
  assert.equal(methodName(0), 'Contado');
  assert.equal(methodName(105), 'Bizum');
  assert.equal(methodName(106), 'Devolución tarjeta');
  assert.equal(methodName(55), 'Forma 55');
});
