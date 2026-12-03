// GET /api/statistics/clients/zones (F7, tanda 4) contra un MySQL de verdad.
//
// Igual que clientProfile.integration.test.js: UNA conexión a la BD de pruebas, una transacción, datos inventados y ROLLBACK
// al final; el controlador usa esa conexión en lugar del pool. Necesita DB_TEST_NAME (acabada en _test). Sin ella, o sin
// MySQL, los tests se saltan. Como el endpoint cuenta toda la base, solo se comprueban los años año 1994, donde solo hay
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

  const brand = await insert("INSERT INTO brands (name) VALUES ('ZZ94 Marca')");
  const dresses = await insert("INSERT INTO families (name, kind) VALUES ('ZZ94 Vestidos', 'product')");
  const payments = await insert("INSERT INTO families (name, kind) VALUES ('ZZ94 Cobro', 'payment')");
  const dress = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ94-1', 'ZZ94 Vestido', ?, ?, 'mujer')", [brand, dresses]);
  const payment = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ94 Cobro', ?, ?, 'unisex')", [brand, payments]);
  const ana = await insert("INSERT INTO clients (source_code, name, postal_code, city, province) VALUES (994001, 'ZZ94 Ana', '99401', 'ZZ94 Villa', 'ZZ94 Provincia')");
  const eva = await insert("INSERT INTO clients (source_code, name, postal_code, city, province) VALUES (994002, 'ZZ94 Eva', '99402', 'zz94 VILLA', 'ZZ94 Provincia')");

  const eva2 = await insert("INSERT INTO clients (source_code, name) VALUES (994003, 'ZZ94 Solo devolucion')");
  let code = 0;
  let n = 0;
  const ticket = (clientId, soldAt, total) => insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (1994, ?, ?, ?, ?, 0)',
    [++code, soldAt, clientId, total]
  );
  const line = (ticketId, productId, units, amount) => insert(
    'INSERT INTO sale_lines (ticket_id, source_line, product_id, units, unit_price, amount) VALUES (?, ?, ?, ?, ?, ?)',
    [ticketId, ++n, productId, units, Math.abs(amount), amount]
  );
  // Ana: 100 + 60 en dos tickets (y un cobro de 5 que no cuenta). Eva: 30. La tercera solo devuelve: no entra.
  const t1 = await ticket(ana, '1994-05-01 10:00:00', 100);
  await line(t1, dress, 1, 100);
  await line(t1, payment, 1, 5);
  const t2 = await ticket(ana, '1994-06-01 10:00:00', 60);
  await line(t2, dress, 1, 60);
  const t3 = await ticket(eva, '1994-07-01 10:00:00', 30);
  await line(t3, dress, 1, 30);
  const t4 = await ticket(eva2, '1994-08-01 10:00:00', -20);
  await line(t4, dress, -1, -20);
});

after(async () => {
  if (connection) {
    await connection.rollback();
    await connection.end();
  }
});

test('zonas de las clientas: agrupa por población y provincia con las reglas de la Lista y sin nombres', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(statistics.getClientsZones);
  assert.equal(status, 200);
  const city = body.cities.find((row) => row.name === 'ZZ94 Villa');
  assert.deepEqual([city.clients, city.tickets, city.total, city.province], [2, 3, 190, 'ZZ94 Provincia']);
  const province = body.provinces.find((row) => row.name === 'ZZ94 Provincia');
  assert.deepEqual([province.clients, province.total], [2, 190]);
  assert.equal(body.postalCodes.find((row) => row.code === '994').clients, 2);
  assert.doesNotMatch(JSON.stringify(body), /ZZ94 (Ana|Eva|Solo)/);
});
