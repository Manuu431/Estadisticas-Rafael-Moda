// GET /api/statistics/clients/overview (F7, tanda 3) contra un MySQL de verdad.
//
// Igual que clientProfile.integration.test.js: UNA conexión a la BD de pruebas, una transacción, datos inventados y ROLLBACK
// al final; el controlador usa esa conexión en lugar del pool. Necesita DB_TEST_NAME (acabada en _test). Sin ella, o sin
// MySQL, los tests se saltan. Como el endpoint cuenta toda la base, solo se comprueban los años 1992–1993, donde solo hay
// datos de este test (los datos de ejemplo empiezan en 2020).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { openTestConnection } = require('./utils/testDb');

const DB_NAME = process.env.DB_TEST_NAME;
if (DB_NAME && !/_test$/.test(DB_NAME)) throw new Error('DB_TEST_NAME must end in _test');

let connection = null;
let skip = DB_NAME ? false : 'DB_TEST_NAME is not set';
let statistics;

const call = (handler) => new Promise((resolve, reject) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { resolve({ status: this.statusCode, body }); return this; }
  };
  Promise.resolve(handler({ query: {}, params: {}, body: {} }, res, reject)).catch(reject);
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
  statistics = require('./controllers/statisticsController');

  const brand = await insert("INSERT INTO brands (name) VALUES ('ZZ92 Marca')");
  const dresses = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Vestidos', 'product')");
  const payments = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Cobro', 'payment')");
  const dress = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ92-1', 'ZZ92 Vestido', ?, ?, 'mujer')", [brand, dresses]);
  const payment = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ92 Cobro', ?, ?, 'unisex')", [brand, payments]);
  const ana = await insert("INSERT INTO clients (source_code, name) VALUES (992001, 'ZZ92 Ana')");
  const eva = await insert("INSERT INTO clients (source_code, name) VALUES (992002, 'ZZ92 Eva')");

  let code = 0;
  let n = 0;
  const ticket = (clientId, soldAt, total) => insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (1992, ?, ?, ?, ?, 0)',
    [++code, soldAt, clientId, total]
  );
  const line = (ticketId, productId, units, amount) => insert(
    'INSERT INTO sale_lines (ticket_id, source_line, product_id, units, unit_price, amount) VALUES (?, ?, ?, ?, ?, ?)',
    [ticketId, ++n, productId, units, Math.abs(amount), amount]
  );
  // 1992: Ana compra 100 (y un cobro de 5 que no cuenta); una venta anónima de 40.
  // 1993: Ana vuelve (60) y devuelve 20 en otro ticket; Eva compra por primera vez (30).
  const t1 = await ticket(ana, '1992-05-01 10:00:00', 100);
  await line(t1, dress, 1, 100);
  await line(t1, payment, 1, 5);
  const t2 = await ticket(null, '1992-06-01 10:00:00', 40);
  await line(t2, dress, 1, 40);
  const t3 = await ticket(ana, '1993-02-01 10:00:00', 60);
  await line(t3, dress, 1, 60);
  const t4 = await ticket(ana, '1993-03-01 10:00:00', -20);
  await line(t4, dress, -1, -20);
  const t5 = await ticket(eva, '1993-04-01 10:00:00', 30);
  await line(t5, dress, 1, 30);
});

after(async () => {
  if (connection) {
    await connection.rollback();
    await connection.end();
  }
});

test('estadísticas de clientas: nuevas y que vuelven por año y cohortes, con las reglas de la Lista', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(statistics.getClientsOverview);
  assert.equal(status, 200);
  const year = (y) => body.years.find((row) => row.year === y);
  assert.deepEqual(
    [year(1992).clients, year(1992).newClients, year(1992).registeredAmount, year(1992).anonymousAmount, year(1992).amount],
    [1, 1, 100, 40, 140]
  );
  assert.deepEqual(
    [year(1993).clients, year(1993).newClients, year(1993).returning, year(1993).newAmount, year(1993).returningAmount],
    [2, 1, 1, 30, 40]
  );
  const cohort = (y) => body.cohorts.find((row) => row.year === y);
  assert.deepEqual([cohort(1992).clients, cohort(1992).returned, cohort(1992).active], [1, 1, 0]);
  assert.deepEqual([cohort(1993).clients, cohort(1993).returned], [1, 0]);
  // Nada de nombres en la respuesta.
  assert.doesNotMatch(JSON.stringify(body), /ZZ92/);
});
