// GET /api/clients/:id/profile (F7, tanda 2) contra un MySQL de verdad, con cifras exactas.
//
// Igual que cash.integration.test.js: UNA conexión a la BD de pruebas, una transacción, datos inventados y ROLLBACK al
// final; el controlador usa esa conexión en lugar del pool. Necesita DB_TEST_NAME (acabada en _test). Sin ella, o sin
// MySQL, los tests se saltan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { openTestConnection } = require('./utils/testDb');

const DB_NAME = process.env.DB_TEST_NAME;
if (DB_NAME && !/_test$/.test(DB_NAME)) throw new Error('DB_TEST_NAME must end in _test');

let connection = null;
let skip = DB_NAME ? false : 'DB_TEST_NAME is not set';
let clients;
const ids = {};

const call = (handler, params) => new Promise((resolve, reject) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { resolve({ status: this.statusCode, body }); return this; }
  };
  Promise.resolve(handler({ query: {}, params, body: {} }, res, reject)).catch(reject);
});

const insert = async (sql, values) => (await connection.query(sql, values))[0].insertId;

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
  clients = require('./controllers/clientsController');

  // Datos inventados de 1992–1993 (los datos de ejemplo empiezan en 2020).
  const brand = await insert("INSERT INTO brands (name) VALUES ('ZZ92 Marca')");
  const dresses = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Vestidos', 'product')");
  const payments = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Cobro', 'payment')");
  const repairs = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Arreglo', 'service')");
  const dress = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ92-1', 'ZZ92 Vestido', ?, ?, 'mujer')", [brand, dresses]);
  const payment = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ92 Cobro', ?, ?, 'unisex')", [brand, payments]);
  const repair = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ92 Arreglo', ?, ?, 'unisex')", [brand, repairs]);
  ids.ana = await insert("INSERT INTO clients (source_code, name, postal_code, city, province) VALUES (992001, 'ZZ92 Ana', '00000', 'ZZ92 Oliva', 'ZZ92 Valencia')");
  ids.empty = await insert("INSERT INTO clients (source_code, name) VALUES (992002, 'ZZ92 Sin compras')");

  const ticket = (code, soldAt, total, pending = 0) => insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (1992, ?, ?, ?, ?, ?)',
    [code, soldAt, ids.ana, total, pending]
  );
  let n = 0;
  const line = (ticketId, productId, units, amount, size = null, color = null) => insert(
    'INSERT INTO sale_lines (ticket_id, source_line, product_id, units, unit_price, amount, size, color) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [ticketId, ++n, productId, units, Math.abs(amount), amount, size, color]
  );
  // 1992: dos vestidos (M, Marino) de 100 y un arreglo de 10. 1993: un vestido L de 50, que luego devuelve, y un cobro.
  ids.t1 = await ticket(1, '1992-05-01 10:00:00', 210, 30);
  await line(ids.t1, dress, 2, 200, 'M', 'Marino');
  await line(ids.t1, repair, 1, 10);
  ids.t2 = await ticket(2, '1993-06-01 10:00:00', 50);
  await line(ids.t2, dress, 1, 50, 'L', '');
  await line(ids.t2, payment, 1, 5);
  ids.t3 = await ticket(3, '1993-07-01 10:00:00', -50);
  await line(ids.t3, dress, -1, -50, 'L');
  // Pagos: 180 a cuenta del primero (quedan 30) y la devolución en efectivo del tercero.
  await connection.query(
    'INSERT INTO payments (ticket_id, source_line, paid_on, method, amount) VALUES (?, 1, ?, 3, 180), (?, 1, ?, 102, -50)',
    [ids.t1, '1992-05-01', ids.t3, '1993-07-01']
  );
  // A sale whose time has not come yet (the daily demo update writes the whole day in the morning): hidden everywhere.
  ids.future = await insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (2099, 1, ?, ?, 90, 60)',
    ['2099-06-01 19:00:00', ids.ana]
  );
  await line(ids.future, dress, 1, 90, 'S', 'Rojo');
  await connection.query('INSERT INTO payments (ticket_id, source_line, paid_on, method, amount) VALUES (?, 1, ?, 3, 30)', [ids.future, '2099-06-01']);
});

after(async () => {
  if (connection) {
    await connection.rollback();
    await connection.end();
  }
});

test('ficha: cifras, años, lo que compra y tickets con sus líneas (sin cobros), del más reciente al más antiguo', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(clients.getProfile, { id: String(ids.ana) });
  assert.equal(status, 200);
  assert.deepEqual(body.client, { id: ids.ana, name: 'ZZ92 Ana', postal_code: '00000', city: 'ZZ92 Oliva', province: 'ZZ92 Valencia' });
  assert.equal(body.status, 'ocasional');
  assert.deepEqual(body.summary, {
    tickets: 2, total: 210, averageTicket: 105, units: 3, firstPurchase: '1992-05-01', lastPurchase: '1993-06-01',
    returns: { amount: 50, units: 1 }
  });
  assert.deepEqual(body.years.slice(-2), [{ year: 1993, total: 0, tickets: 1 }, { year: 1992, total: 210, tickets: 1 }]);
  assert.deepEqual(body.sections, { mujer: 200, hombre: 0, unisex: 10 });
  assert.deepEqual(body.favourites.brand, [{ name: 'ZZ92 Marca', total: 200, units: 3 }]);
  assert.deepEqual(body.favourites.size, [{ name: 'M', total: 200, units: 2 }, { name: 'L', total: 50, units: 1 }]);
  assert.deepEqual(body.favourites.color, [{ name: 'Marino', total: 200, units: 2 }, { name: 'Sin color', total: 50, units: 1 }]);
  assert.deepEqual(body.tickets.map((ticket) => ticket.id), [ids.t3, ids.t2, ids.t1]);
  assert.deepEqual(body.tickets[1].items.map((item) => item.kind), ['product']);
  assert.deepEqual(body.tickets[2].items.map((item) => [item.name, item.units, item.amount]), [['ZZ92 Vestido', 2, 200], ['ZZ92 Arreglo', 1, 10]]);
  assert.deepEqual(body.pending, { total: 0, tickets: 0, lostTotal: 30, lostCount: 1 });
  assert.deepEqual(body.tickets[2].payments, [{ date: '1992-05-01', method: 'A cuenta', amount: 180 }]);
  assert.deepEqual(body.tickets.map((ticket) => ticket.cashed), [-50, 0, 180]);
  assert.deepEqual(body.tickets[2].items.map((item) => [item.family, item.section]), [['ZZ92 Vestidos', 'mujer'], ['ZZ92 Arreglo', 'unisex']]);
});

test('profile: a sale whose time has not come yet does not show (no ticket, no payment, nothing pending)', async (t) => {
  if (skip) return t.skip(skip);
  const { body } = await call(clients.getProfile, { id: String(ids.ana) });
  assert.ok(!body.tickets.some((ticket) => ticket.id === ids.future));
  assert.equal(body.summary.lastPurchase, '1993-06-01');
  assert.deepEqual(body.pending, { total: 0, tickets: 0, lostTotal: 30, lostCount: 1 });
});

test('ficha de una clienta sin compras: 200 con listas vacías', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(clients.getProfile, { id: String(ids.empty) });
  assert.equal(status, 200);
  assert.equal(body.status, 'sin-compras');
  assert.deepEqual([body.years, body.tickets, body.summary.tickets], [[], [], 0]);
});

test('ficha de una clienta que no existe → 404; id mal puesto → 400', async (t) => {
  if (skip) return t.skip(skip);
  assert.equal((await call(clients.getProfile, { id: '2147483647' })).status, 404);
  assert.equal((await call(clients.getProfile, { id: 'x' })).status, 400);
});
