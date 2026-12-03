// Comprueba que los datos de ejemplo cuadran como cuadrarían los de una caja de verdad y que hay de todo lo que enseña
// alguna pantalla (clientes que vuelven y que se pierden, pagos a cuenta, pendientes, devoluciones, unisex, tardes…).
// Se genera una vez, con una fecha de «hoy» fija para que el resultado no dependa del día en que se pasan los tests.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildSeed, toSql } = require('./generate_seed');
const { clientStatus } = require('../src/utils/clientStatus');
const { classifyMethod } = require('../src/utils/cashRules');
const { dayPartOf } = require('../src/utils/dayPartRules');

const NOW = new Date(2026, 11, 3, 12, 30, 0);
const TODAY = '2026-12-03';
const data = buildSeed({ now: NOW });

const cents = (value) => Math.round(value * 100);
const pad = (value) => String(value).padStart(2, '0');
const isoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const familyOf = new Map(data.products.map((product) => [product.id, data.families.find((family) => family.id === product.familyId)]));
const ticketById = new Map(data.tickets.map((ticket) => [ticket.id, ticket]));
const linesByTicket = Map.groupBy(data.lines, (line) => line.ticketId);
const paymentsByTicket = Map.groupBy(data.payments, (payment) => payment.ticketId);
const kindOf = (line) => familyOf.get(line.productId).kind;
const isPurchase = (ticket) => (linesByTicket.get(ticket.id) ?? []).some((line) => ['product', 'service'].includes(kindOf(line)) && line.units > 0);

test('el total de cada ticket es la suma de sus líneas, al céntimo', () => {
  for (const ticket of data.tickets) {
    const sum = (linesByTicket.get(ticket.id) ?? []).reduce((total, line) => total + cents(line.amount), 0);
    assert.equal(sum, cents(ticket.total), `ticket ${ticket.id}`);
  }
});

test('lo pagado más lo pendiente es el total de cada ticket', () => {
  for (const ticket of data.tickets) {
    const paid = (paymentsByTicket.get(ticket.id) ?? []).reduce((total, payment) => total + cents(payment.amount), 0);
    assert.equal(paid + cents(ticket.pending), cents(ticket.total), `ticket ${ticket.id}`);
  }
});

test('nada en el futuro: ni ventas después de ahora ni pagos después de hoy ni antes de la venta', () => {
  for (const ticket of data.tickets) assert.ok(ticket.soldAt <= NOW, `ticket ${ticket.id}`);
  for (const payment of data.payments) {
    assert.ok(payment.paidOn <= TODAY, `pago del ${payment.paidOn}`);
    assert.ok(payment.paidOn >= isoDate(ticketById.get(payment.ticketId).soldAt));
  }
});

test('las líneas cumplen las reglas del esquema y el importe sale del precio, las unidades y el descuento', () => {
  for (const line of data.lines) {
    assert.notEqual(line.units, 0);
    assert.ok(line.unitPrice >= 0);
    assert.ok(line.discountPct >= 0 && line.discountPct <= 100);
    assert.ok(line.unitCost === null || line.unitCost >= 0);
    if (kindOf(line) === 'product') {
      assert.equal(cents(line.amount), Math.round(line.unitPrice * line.units * (100 - line.discountPct)), `línea del ticket ${line.ticketId}`);
    }
  }
});

test('la numeración imita la de una caja: un número por año y una línea por posición dentro del ticket', () => {
  const keys = new Set(data.tickets.map((ticket) => `${ticket.sourceYear}-${ticket.sourceCode}`));
  assert.equal(keys.size, data.tickets.length);
  for (const ticket of data.tickets) assert.equal(ticket.sourceYear, ticket.soldAt.getFullYear());
  const lineKeys = new Set(data.lines.map((line) => `${line.ticketId}-${line.sourceLine}`));
  assert.equal(lineKeys.size, data.lines.length);
  assert.equal(new Set(data.clients.map((client) => client.sourceCode)).size, data.clients.length);
});

test('hay devoluciones: líneas de prenda en negativo, con su reembolso', () => {
  const returns = data.lines.filter((line) => kindOf(line) === 'product' && line.units < 0);
  assert.ok(returns.length > 100, `${returns.length} devoluciones`);
  for (const line of returns) assert.ok(line.amount < 0);
  const refunds = data.payments.filter((payment) => classifyMethod(payment.method).kind === 'returned');
  assert.ok(refunds.length > 50);
  for (const payment of refunds) assert.ok(payment.amount < 0);
});

test('cobros: dinero de varias formas, cheques, vales, pagos a cuenta y pendientes recientes y antiguos', () => {
  const methods = new Set(data.payments.map((payment) => payment.method));
  for (const method of [0, 1, 3, 4, 10, 105, 2]) assert.ok(methods.has(method), `forma ${method}`);
  const pending = data.tickets.filter((ticket) => ticket.pending > 0);
  const recent = pending.filter((ticket) => isoDate(ticket.soldAt) >= '2025-12-03');
  const old = pending.filter((ticket) => isoDate(ticket.soldAt) < '2024-12-03');
  assert.ok(recent.length >= 5, `${recent.length} pendientes del último año`);
  assert.ok(old.length >= 2, `${old.length} pendientes de hace más de dos años`);
  for (const ticket of pending) assert.ok(ticket.clientId !== null, 'un pendiente siempre es de una clienta registrada');
  const restLater = data.payments.filter((payment) => payment.method === 4 && payment.paidOn > isoDate(ticketById.get(payment.ticketId).soldAt));
  assert.ok(restLater.length > 20, 'el resto de un pago a cuenta se paga otro día');
});

test('tipos de línea y secciones: prendas de las tres secciones, arreglos y descuentos sueltos', () => {
  const kinds = new Set(data.lines.map(kindOf));
  for (const kind of ['product', 'service', 'discount']) assert.ok(kinds.has(kind), kind);
  const sectionOf = new Map(data.products.map((product) => [product.id, product.section]));
  const sections = new Set(data.lines.filter((line) => kindOf(line) === 'product').map((line) => sectionOf.get(line.productId)));
  assert.deepEqual([...sections].sort(), ['hombre', 'mujer', 'unisex']);
});

test('coste: casi todas las líneas lo tienen, pero no todas (el margen se enseña con su cobertura)', () => {
  const products = data.lines.filter((line) => kindOf(line) === 'product');
  const withoutCost = products.filter((line) => line.unitCost === null).length / products.length;
  assert.ok(withoutCost > 0.01 && withoutCost < 0.15, `${(withoutCost * 100).toFixed(1)} % sin coste`);
});

test('color y talla son de cada línea; alguna línea sin color', () => {
  const colors = new Set(data.lines.map((line) => line.color).filter(Boolean));
  assert.ok(colors.size >= 10);
  assert.ok(data.lines.some((line) => kindOf(line) === 'product' && line.color === null));
});

test('clientes registrados y anónimos', () => {
  const purchases = data.tickets.filter(isPurchase);
  const registered = purchases.filter((ticket) => ticket.clientId !== null).length / purchases.length;
  assert.ok(registered > 0.4 && registered < 0.75, `${(registered * 100).toFixed(1)} % registrados`);
});

test('hay clientes en cada estado: habituales, en riesgo, perdidas, nuevas, ocasionales y sin compras', () => {
  const byClient = new Map(data.clients.map((client) => [client.id, { tickets: 0, firstPurchase: null, lastPurchase: null }]));
  for (const ticket of data.tickets) {
    if (ticket.clientId === null || !isPurchase(ticket)) continue;
    const row = byClient.get(ticket.clientId);
    const date = isoDate(ticket.soldAt);
    row.tickets += 1;
    if (!row.firstPurchase || date < row.firstPurchase) row.firstPurchase = date;
    if (!row.lastPurchase || date > row.lastPurchase) row.lastPurchase = date;
  }
  const counts = {};
  for (const row of byClient.values()) {
    const { status } = clientStatus(row, TODAY);
    counts[status] = (counts[status] ?? 0) + 1;
  }
  for (const status of ['habitual', 'riesgo', 'perdida', 'nueva', 'ocasional', 'sin-compras']) {
    assert.ok((counts[status] ?? 0) >= 5, `${status}: ${counts[status] ?? 0}`);
  }
});

test('lugares: varias provincias, poblaciones escritas de forma distinta y clientes sin lugar', () => {
  const provinces = new Set(data.clients.map((client) => client.province).filter(Boolean));
  assert.ok(provinces.size >= 4);
  const gandia = new Set(data.clients.map((client) => client.city).filter((city) => city && /gand/i.test(city)));
  assert.ok(gandia.size >= 2, 'la misma población escrita de varias formas');
  assert.ok(data.clients.some((client) => client.city === null));
});

test('horario: mañanas y tardes entre semana, el sábado solo por la mañana salvo en las ferias de stock, el domingo solo en ferias', () => {
  const fairs = data.periods.filter((period) => data.periodTypes.find((type) => type.id === period.typeId).name.startsWith('Feria de stock'));
  assert.ok(fairs.length >= 2, 'hay ferias de stock');
  const inFair = (date) => fairs.some((fair) => isoDate(fair.startDate) <= isoDate(date) && isoDate(date) <= isoDate(fair.endDate));
  const sales = data.tickets.filter(isPurchase);
  const weekday = sales.filter((ticket) => ticket.soldAt.getDay() >= 1 && ticket.soldAt.getDay() <= 5);
  assert.ok(weekday.some((ticket) => dayPartOf(ticket.soldAt) === 'morning'));
  assert.ok(weekday.some((ticket) => dayPartOf(ticket.soldAt) === 'afternoon'));
  const weekend = sales.filter((ticket) => ticket.soldAt.getDay() === 0 || (ticket.soldAt.getDay() === 6 && dayPartOf(ticket.soldAt) === 'afternoon'));
  assert.ok(weekend.length > 0, 'ventas de feria en fin de semana');
  for (const ticket of weekend) assert.ok(inFair(ticket.soldAt), `venta de fin de semana fuera de feria: ${ticket.soldAt}`);
});

test('el mismo «hoy» da siempre los mismos datos, y el SQL trae todas las tablas', () => {
  const sql = toSql(data);
  assert.equal(toSql(buildSeed({ now: NOW })), sql);
  for (const table of ['users', 'clients', 'brands', 'families', 'products', 'tickets', 'sale_lines', 'payments', 'period_types', 'periods', 'demo_update_days']) {
    assert.match(sql, new RegExp(`INSERT INTO \`${table}\``), table);
  }
});
