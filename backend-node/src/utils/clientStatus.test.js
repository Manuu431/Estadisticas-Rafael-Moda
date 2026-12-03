const { test } = require('node:test');
const assert = require('node:assert/strict');
const { monthsBefore, clientStatus, REGULAR_MIN_TICKETS, RISK_MONTHS } = require('./clientStatus');

// Decidido el 11/11/2026 y ajustado el 13/11/2026: habitual = 3 compras o más; en riesgo, de 8 a 12 meses sin venir; perdida, más de 12;
// y «hace mucho» (perdida hace más de dos años) aparte, para no ahogar la lista de las que aún vale la pena avisar.

test('monthsBefore: el mismo día N meses antes; si ese día no existe, el último del mes', () => {
  assert.equal(monthsBefore('2026-11-11', 6), '2026-05-11');
  assert.equal(monthsBefore('2026-11-11', 12), '2025-11-11');
  assert.equal(monthsBefore('2026-03-15', 6), '2025-09-15');
  assert.equal(monthsBefore('2026-08-31', 6), '2026-02-28');
  assert.equal(monthsBefore('2024-08-31', 6), '2024-02-29');
  assert.equal(monthsBefore('2026-11-11', 24), '2024-11-11');
});

const today = '2026-11-11';
const status = (tickets, firstPurchase, lastPurchase) => clientStatus({ tickets, firstPurchase, lastPurchase }, today);

test('sin compras', () => {
  assert.deepEqual(status(0, null, null), { status: 'sin-compras', longAgo: false });
});

test('habitual (3 compras o más) que vino en los últimos 8 meses', () => {
  assert.equal(REGULAR_MIN_TICKETS, 3);
  assert.equal(RISK_MONTHS, 8);
  assert.equal(status(3, '2020-01-01', '2026-10-01').status, 'habitual');
  assert.equal(status(9, '2015-01-01', '2026-05-10').status, 'habitual');     // 6 meses y un día: antes «en riesgo», ahora habitual
  assert.equal(status(9, '2015-01-01', '2026-03-11').status, 'habitual');     // justo 8 meses: aún habitual
});

test('en riesgo: habitual que lleva de 8 a 12 meses sin venir', () => {
  assert.equal(status(4, '2018-01-01', '2026-03-10').status, 'riesgo');
  assert.equal(status(4, '2018-01-01', '2025-11-11').status, 'riesgo');     // justo 12 meses: aún en riesgo
});

test('perdida: habitual que lleva más de 12 meses; «hace mucho» si son más de 24', () => {
  assert.deepEqual(status(5, '2015-01-01', '2025-11-10'), { status: 'perdida', longAgo: false });
  assert.deepEqual(status(5, '2015-01-01', '2024-11-11'), { status: 'perdida', longAgo: false });
  assert.deepEqual(status(5, '2015-01-01', '2024-11-10'), { status: 'perdida', longAgo: true });
});

test('con menos de 3 compras: nueva si la primera fue en los últimos 12 meses; si no, ocasional', () => {
  assert.equal(status(1, '2026-09-01', '2026-09-01').status, 'nueva');
  assert.equal(status(2, '2025-11-11', '2026-02-01').status, 'nueva');
  assert.equal(status(2, '2025-11-10', '2026-02-01').status, 'ocasional');
  assert.equal(status(1, '2013-05-01', '2013-05-01').status, 'ocasional');
});

test('sin fecha de compra (datos raros) no se inventa un estado de habitual', () => {
  assert.equal(status(3, null, null).status, 'sin-compras');
});
