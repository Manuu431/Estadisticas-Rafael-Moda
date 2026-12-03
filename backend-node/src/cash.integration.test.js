// /api/statistics/cash y /api/statistics/pending (F9) contra un MySQL de verdad, con cifras exactas.
//
// Igual que queries.integration.test.js: UNA conexión a la BD de pruebas, una transacción, datos inventados y
// ROLLBACK al final; los controladores usan esa conexión en lugar del pool. Necesita DB_TEST_NAME (acabada en _test)
// y la BD con el esquema de F9 (tabla payments y tickets.pending). Sin ella, o sin MySQL, los tests se saltan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { openTestConnection } = require('./utils/testDb');
const { madridToday } = require('./utils/cash');

const DB_NAME = process.env.DB_TEST_NAME;
if (DB_NAME && !/_test$/.test(DB_NAME)) throw new Error('DB_TEST_NAME must end in _test');

let connection = null;
let skip = DB_NAME ? false : 'DB_TEST_NAME is not set';
let statistics;
const ids = {};

const call = (handler, query = {}) => new Promise((resolve, reject) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { resolve({ status: this.statusCode, body }); return this; }
  };
  Promise.resolve(handler({ query, params: {}, body: {} }, res, reject)).catch(reject);
});

const insert = async (sql, values) => (await connection.query(sql, values))[0].insertId;

// Un mes antes de hoy (en Madrid): un pendiente vivo (lo de hace más de dos años se da por perdido).
const recentDay = () => {
  const today = new Date(`${madridToday()}T12:00:00Z`);
  today.setUTCDate(today.getUTCDate() - 30);
  return today.toISOString().slice(0, 10);
};

before(async () => {
  if (skip) return;
  const opened = await openTestConnection(DB_NAME);
  if (opened.skip) {
    skip = opened.skip;
    return;
  }
  connection = opened.connection;
  await connection.beginTransaction();
  const fakePool = { query: (...args) => connection.query(...args) };
  const dbPath = require.resolve('./config/db');
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakePool };
  statistics = require('./controllers/statisticsController');

  // Datos inventados de 1990–1991 (los datos de ejemplo empiezan en 2020) y uno de hace un mes, con código de 1980 para no chocar.
  const brand = await insert("INSERT INTO brands (name) VALUES ('ZZ91 Marca')");
  const dresses = await insert("INSERT INTO families (name, kind, category) VALUES ('ZZ91 Vestidos', 'product', 'ZZ91 Grupo')");
  const payments = await insert("INSERT INTO families (name, kind) VALUES ('ZZ91 Cobro', 'payment')");
  const dress = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ91-1', 'ZZ91 Vestido', ?, ?, 'mujer')", [brand, dresses]);
  const paymentProduct = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ91 Cobro', ?, ?, 'unisex')", [brand, payments]);
  const ana = await insert("INSERT INTO clients (source_code, name, postal_code, city, province) VALUES (991001, 'ZZ91 Ana', '00000', 'ZZ91 Oliva', 'ZZ91 Valencia')");

  const ticket = (year, code, soldAt, total, pending, clientId = null) => insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (?, ?, ?, ?, ?, ?)',
    [year, code, soldAt, clientId, total, pending]
  );
  // Each line gets its own source_line: (ticket_id, source_line) is unique, and a ticket can have several lines.
  let lineNo = 0;
  const line = (ticketId, productId, units, amount) => insert(
    'INSERT INTO sale_lines (ticket_id, source_line, product_id, units, unit_price, amount) VALUES (?, ?, ?, ?, ?, ?)',
    [ticketId, ++lineNo, productId, units, Math.abs(amount), amount]
  );
  let n = 0;
  const pay = (ticketId, paidOn, method, amount) => insert(
    'INSERT INTO payments (ticket_id, source_line, paid_on, method, amount) VALUES (?, ?, ?, ?, ?)',
    [ticketId, ++n, paidOn, method, amount]
  );

  // 1 de marzo: un vestido de 100 pagado con 60 en efectivo y 40 con tarjeta.
  const t1 = await ticket(1991, 1, '1991-03-01 10:00:00', 100, 0);
  await line(t1, dress, 1, 100);
  await pay(t1, '1991-03-01', 0, 60);
  await pay(t1, '1991-03-01', 1, 40);
  // 1 de marzo: un vestido de 80 a cuenta: 50 ese día, 10 de resto el 3 de marzo, y quedan 20 pendientes.
  ids.t2 = await ticket(1991, 2, '1991-03-01 11:00:00', 80, 20);
  await line(ids.t2, dress, 1, 80);
  await pay(ids.t2, '1991-03-01', 3, 50);
  await pay(ids.t2, '1991-03-03', 4, 10);
  // 2 de marzo: un cobro de un apartado (no es venta, sin filas de pago) y un vestido de 15 pagado con Bizum.
  await line(await ticket(1991, 3, '1991-03-02 10:00:00', 20, 0), paymentProduct, 1, 20);
  const t6 = await ticket(1991, 6, '1991-03-02 12:00:00', 15, 0);
  await line(t6, dress, 1, 15);
  await pay(t6, '1991-03-02', 105, 15);
  // 3 de marzo: una devolución de 30 en efectivo y un vestido de 25 pagado con un vale (no es dinero).
  const t4 = await ticket(1991, 4, '1991-03-03 10:00:00', -30, 0);
  await line(t4, dress, -1, -30);
  await pay(t4, '1991-03-03', 102, -30);
  const t5 = await ticket(1991, 5, '1991-03-03 11:00:00', 25, 0);
  await line(t5, dress, 1, 25);
  await pay(t5, '1991-03-03', 2, 25);
  // Un ticket pagado de más (pendiente negativo): no es un pendiente.
  await ticket(1991, 8, '1991-03-04 10:00:00', 10, -5);
  // 4 de marzo: un vestido de 12 pagado con un cheque de campaña («COMPENSADO», 10): es dinero, en «Cheques».
  const t9 = await ticket(1991, 9, '1991-03-04 11:00:00', 12, 0);
  await line(t9, dress, 1, 12);
  await pay(t9, '1991-03-04', 10, 12);

  // Pendientes perdidos (1990–1991, más de dos años) y uno vivo, de Ana, con un vestido y una línea de cobro (no es prenda).
  ids.t7 = await ticket(1990, 7, '1990-12-20 10:00:00', 120, 70, ana);
  await pay(ids.t7, '1990-12-20', 3, 50);
  ids.recentDate = recentDay();
  ids.recent = await ticket(1980, 1, `${ids.recentDate} 18:00:00`, 40, 40, ana);
  await line(ids.recent, dress, 1, 40);
  await line(ids.recent, paymentProduct, 1, 0.01);

  // A sale whose time has not come yet (the daily demo update writes the whole day in the morning): v_sales hides it,
  // so its payments and what it still owes must not show either.
  ids.future = await ticket(2099, 1, '2099-06-01 19:00:00', 90, 60, ana);
  await line(ids.future, dress, 1, 90);
  await pay(ids.future, '2099-06-01', 3, 30);
});

after(async () => {
  if (connection) {
    await connection.rollback();
    await connection.end();
  }
});

test('/cash: vendido con las reglas de /summary, cobrado con dinero y cheques, reparto, devuelto, neto y vales', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(statistics.getCash, { from: '1991-03-01', to: '1991-03-04' });
  assert.equal(status, 200);
  assert.deepEqual(body.totals, {
    sold: 202, cashed: 187, returned: 30, net: 157, difference: -45, cash: 120, card: 40, bizum: 15, cheques: 12, other: 0, vouchers: 25
  });
  const day = (date, sold, cashed, returned, cash, card, bizum, cheques) => ({
    date, sold, cashed, returned, net: cashed - returned, difference: cashed - returned - sold, cash, card, bizum, cheques, other: 0
  });
  assert.deepEqual(body.days, [
    day('1991-03-01', 180, 150, 0, 110, 40, 0, 0),
    day('1991-03-02', 15, 15, 0, 0, 0, 15, 0),
    day('1991-03-03', -5, 10, 30, 10, 0, 0, 0),
    day('1991-03-04', 12, 12, 0, 0, 0, 0, 12)
  ]);
  assert.deepEqual({ from: body.from, to: body.to }, { from: '1991-03-01', to: '1991-03-04' });
});

test('/cash: el vendido de un día es el total de /summary de ese día', async (t) => {
  if (skip) return t.skip(skip);
  const day = { from: '1991-03-01', to: '1991-03-01', comparedFrom: '1991-03-01', comparedTo: '1991-03-01' };
  const [{ body: cash }, { body: summary }] = await Promise.all([call(statistics.getCash, day), call(statistics.getSummary, day)]);
  assert.equal(cash.totals.sold, summary.summary.total);
});

test('/cash: un pago se cuenta el día del pago, no el de la venta', async (t) => {
  if (skip) return t.skip(skip);
  const { body } = await call(statistics.getCash, { from: '1991-03-03', to: '1991-03-03' });
  assert.equal(body.totals.cash, 10);   // el resto contado del ticket del día 1
});

test('/cash: parámetros mal puestos → 400 sin consultar nada', async (t) => {
  if (skip) return t.skip(skip);
  for (const query of [{}, { from: '1991-03-04', to: '1991-03-01' }, { from: '1991-02-30', to: '1991-03-01' }]) {
    assert.equal((await call(statistics.getCash, query)).status, 400, JSON.stringify(query));
  }
});

test('/pending?all=1: todos los tickets con algo pendiente, del más antiguo al más reciente, con prendas y pagos', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(statistics.getPending, { all: '1' });
  assert.equal(status, 200);
  assert.deepEqual([body.total, body.lostTotal, body.lostCount], [40, 90, 2]);
  assert.deepEqual(body.tickets.map((ticket) => ticket.id), [ids.t7, ids.t2, ids.recent]);
  const [t7, t2, recent] = body.tickets;
  assert.deepEqual({ ...t7, daysSince: undefined }, {
    id: ids.t7, date: '1990-12-20', number: 7, client: 'ZZ91 Ana', total: 120, cashed: 50, pending: 70, daysSince: undefined,
    lost: true, items: [], payments: [{ date: '1990-12-20', method: 'A cuenta', amount: 50 }]
  });
  assert.deepEqual(t2.payments, [{ date: '1991-03-01', method: 'A cuenta', amount: 50 }, { date: '1991-03-03', method: 'Resto contado', amount: 10 }]);
  assert.deepEqual([t2.client, t2.cashed, t2.pending, t2.lost], [null, 60, 20, true]);
  assert.deepEqual(t2.items, [{ name: 'ZZ91 Vestido', size: null, color: null, units: 1, amount: 80 }]);
  assert.deepEqual([recent.date, recent.daysSince, recent.cashed, recent.payments, recent.lost], [ids.recentDate, 30, 0, [], false]);
  assert.deepEqual(recent.items, [{ name: 'ZZ91 Vestido', size: null, color: null, units: 1, amount: 40 }]);   // sin la línea de cobro
  assert.deepEqual(body.clients, [{ client: 'ZZ91 Ana', tickets: 1, pending: 40 }]);   // solo lo vivo
});

test('/pending (all=0 o sin all): sin los perdidos, que solo cuentan en lostTotal y lostCount', async (t) => {
  if (skip) return t.skip(skip);
  for (const query of [{}, { all: '0' }]) {
    const { body } = await call(statistics.getPending, query);
    assert.deepEqual(body.tickets.map((ticket) => ticket.id), [ids.recent]);
    assert.deepEqual([body.total, body.lostTotal, body.lostCount], [40, 90, 2]);
  }
});

test('/cash and /pending ignore sales whose time has not come yet (sold_at after NOW())', async (t) => {
  if (skip) return t.skip(skip);
  const { body: cash } = await call(statistics.getCash, { from: '2099-06-01', to: '2099-06-01' });
  assert.deepEqual([cash.totals.sold, cash.totals.cashed, cash.totals.cash, cash.totals.other], [0, 0, 0, 0]);
  for (const query of [{}, { all: '1' }]) {
    const { body } = await call(statistics.getPending, query);
    assert.ok(!body.tickets.some((ticket) => ticket.id === ids.future), JSON.stringify(query));
    assert.equal(body.total, 40);
  }
});

test('/pending: all distinto de 0 o 1 → 400', async (t) => {
  if (skip) return t.skip(skip);
  assert.equal((await call(statistics.getPending, { all: 'yes' })).status, 400);
});
