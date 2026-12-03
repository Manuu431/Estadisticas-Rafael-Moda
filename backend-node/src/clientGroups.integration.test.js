// GET /api/statistics/clients/groups y /clients/campaigns (ideas 8 y 9) contra un MySQL de verdad.
//
// Igual que clientStats.integration.test.js: UNA conexión a la BD de pruebas, una transacción, datos inventados y ROLLBACK al
// final; el controlador usa esa conexión en lugar del pool. Necesita DB_TEST_NAME (acabada en _test). Sin ella, o sin MySQL,
// los tests se saltan. Los dos endpoints cuentan toda la base: «groups» se comprueba como diferencia (antes y después de
// insertar) y «campaigns» con una campaña propia de 1992, año en que solo hay datos de este test (los datos de ejemplo empiezan en 2020).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const mysql = require('mysql2/promise');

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
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: DB_NAME,
      dateStrings: true
    });
  } catch (err) {
    skip = `MySQL not available (${err.code})`;
    return;
  }
  await connection.beginTransaction();
  const fakePool = { query: (...args) => connection.query(...args) };
  const dbPath = require.resolve('./config/db');
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakePool };
  statistics = require('./controllers/statisticsController');
});

after(async () => {
  if (connection) {
    await connection.rollback();
    await connection.end();
  }
});

const seed = async () => {
  const brand = await insert("INSERT INTO brands (name) VALUES ('ZZ92 Marca')");
  const dresses = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Vestidos', 'product')");
  const shirts = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Camisas', 'product')");
  const payments = await insert("INSERT INTO families (name, kind) VALUES ('ZZ92 Cobro', 'payment')");
  const dress = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ92-1', 'ZZ92 Vestido', ?, ?, 'mujer')", [brand, dresses]);
  const shirt = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ92-2', 'ZZ92 Camisa', ?, ?, 'hombre')", [brand, shirts]);
  const payment = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ92 Cobro', ?, ?, 'unisex')", [brand, payments]);
  const ana = await insert("INSERT INTO clients (source_code, name) VALUES (992001, 'ZZ92 Ana')");
  const eva = await insert("INSERT INTO clients (source_code, name) VALUES (992002, 'ZZ92 Eva')");
  const type = await insert(
    "INSERT INTO period_types (kind, name, start_day, start_month, end_day, end_month, first_year) VALUES ('campaign', 'ZZ92 Rebajas', 7, 1, 28, 2, 1992)"
  );
  await insert('INSERT INTO periods (period_type_id, start_date, end_date) VALUES (?, ?, ?)', [type, '1992-01-07', '1992-02-28']);
  await insert('INSERT INTO periods (period_type_id, start_date, end_date, skipped) VALUES (?, ?, ?, 1)', [type, '1993-01-07', '1993-02-28']);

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
  // Ana compra antes de las rebajas y vuelve en ellas; Eva compra por primera vez en las rebajas y devuelve después.
  // Un ticket anónimo con un cobro de 5 € que no cuenta.
  const t1 = await ticket(ana, '1991-12-01 10:00:00', 100);
  await line(t1, dress, 1, 100);
  const t2 = await ticket(ana, '1992-01-10 10:00:00', 60);
  await line(t2, shirt, 1, 60);
  const t3 = await ticket(eva, '1992-02-01 10:00:00', 30);
  await line(t3, dress, 1, 30);
  const t4 = await ticket(eva, '1992-03-01 10:00:00', -30);
  await line(t4, dress, -1, -30);
  const t5 = await ticket(null, '1992-01-20 10:00:00', 45);
  await line(t5, shirt, 1, 40);
  await line(t5, payment, 1, 5);
};

test('registradas frente a anónimas y clientas en campañas, con las reglas de siempre', async (t) => {
  if (skip) return t.skip(skip);
  const before92 = (await call(statistics.getClientsGroups)).body.all;
  await seed();

  const groups = await call(statistics.getClientsGroups);
  assert.equal(groups.status, 200);
  const { all } = groups.body;
  const diff = (group, key) => Math.round((all[group][key] - before92[group][key]) * 100) / 100;
  // Registradas: 100 + 60 + 30 − 30 = 160 en 3 tickets de compra (la devolución no es un ticket de compra), 30 devueltos.
  assert.deepEqual([diff('registered', 'amount'), diff('registered', 'tickets'), diff('registered', 'units'), diff('registered', 'returns')], [160, 3, 3, 30]);
  // Anónimas: 40 (el cobro no cuenta) en 1 ticket.
  assert.deepEqual([diff('anonymous', 'amount'), diff('anonymous', 'tickets')], [40, 1]);
  // Secciones: el vestido de Eva se devolvió, así que a Mujer le quedan los 100 de Ana; Hombre, la camisa de Ana.
  const section = (key, group) => all.sections.find((row) => row.key === key)[group].amount;
  const beforeSection = (key, group) => before92.sections.find((row) => row.key === key)[group].amount;
  assert.equal(Math.round((section('mujer', 'registered') - beforeSection('mujer', 'registered')) * 100) / 100, 100);
  assert.equal(Math.round((section('hombre', 'anonymous') - beforeSection('hombre', 'anonymous')) * 100) / 100, 40);

  const campaigns = await call(statistics.getClientsCampaigns);
  assert.equal(campaigns.status, 200);
  const ours = campaigns.body.editions.filter((row) => row.typeName === 'ZZ92 Rebajas');
  // La de 1993 está saltada: no sale.
  assert.deepEqual(ours.map((row) => [row.name, row.clients, row.newClients, row.returning]), [['ZZ92 Rebajas 1992', 2, 1, 1]]);

  // Nada de nombres de clientas en ninguna de las dos respuestas.
  assert.doesNotMatch(JSON.stringify(groups.body), /ZZ92 (Ana|Eva)/);
  assert.doesNotMatch(JSON.stringify(campaigns.body), /ZZ92 (Ana|Eva)|992001|992002/);
});
