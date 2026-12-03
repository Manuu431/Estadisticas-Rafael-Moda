// The daily demo update against a real MySQL with the current schema (schema.sql).
//
// Like cash.integration.test.js: ONE connection to the test database, one transaction, invented data and ROLLBACK at the
// end. The task opens and commits its own transaction, so it gets a wrapper of that connection where begin, commit and
// release do nothing. Needs DB_TEST_NAME (ending in _test); without it, or without MySQL, the tests are skipped.
// Everything happens in 2098, a year nobody else uses (and still in the future, so v_sales hides it).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { openTestConnection } = require('./utils/testDb');
const { runDailyDemoUpdate } = require('./controllers/dailyDemoUpdateController');

const DB_NAME = process.env.DB_TEST_NAME;
if (DB_NAME && !/_test$/.test(DB_NAME)) throw new Error('DB_TEST_NAME must end in _test');

let connection = null;
let skip = DB_NAME ? false : 'DB_TEST_NAME is not set';
const ids = {};
const results = [];
const FIRST_DAY = Date.UTC(2098, 1, 2);   // Sunday 2 February 2098
const DAYS = 40;

const insert = async (sql, values) => (await connection.query(sql, values))[0].insertId;
const rows = async (sql, values) => (await connection.query(sql, values))[0];
const db = () => ({
  getConnection: async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: (...args) => connection.query(...args)
  })
});
// 08:00 in Madrid (winter, UTC+1) of the n-th day.
const morningOf = (n) => new Date(FIRST_DAY + n * 86400000 + 7 * 3600000);

before(async () => {
  if (skip) return;
  const opened = await openTestConnection(DB_NAME);
  if (opened.skip) {
    skip = opened.skip;
    return;
  }
  connection = opened.connection;
  await connection.beginTransaction();

  const brand = await insert("INSERT INTO brands (name) VALUES ('ZZ98 Marca')");
  const dresses = await insert("INSERT INTO families (name, kind, category) VALUES ('ZZ98 Vestidos', 'product', 'ZZ98 Grupo')");
  const repairs = await insert("INSERT INTO families (name, kind) VALUES ('ZZ98 Arreglos', 'service')");
  await insert("INSERT INTO families (name, kind) VALUES ('ZZ98 Descuento', 'discount')");
  const dress = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ98-1', 'ZZ98 Vestido', ?, ?, 'mujer')", [brand, dresses]);
  const shirt = await insert("INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES ('ZZ98-2', 'ZZ98 Camisa', ?, ?, 'hombre')", [brand, dresses]);
  const repair = await insert("INSERT INTO products (name, brand_id, family_id, section) VALUES ('ZZ98 Arreglo', ?, ?, 'unisex')", [brand, repairs]);
  ids.ana = await insert("INSERT INTO clients (source_code, name, city, province) VALUES (998001, 'ZZ98 Ana', 'ZZ98 Oliva', 'ZZ98 Valencia')");
  ids.type = await insert("INSERT INTO period_types (kind, name, start_day, start_month, end_day, end_month, first_year) VALUES ('campaign', 'ZZ98 Rebajas', 7, 1, 28, 2, 2098)");
  await insert("INSERT INTO periods (period_type_id, start_date, end_date) VALUES (?, '2098-01-07', '2098-02-28')", [ids.type]);

  // January 2098: what the days are built from. Ana buys and leaves five deposits pending.
  let code = 0;
  ids.deposits = [];
  for (let n = 0; n < 5; n++) {
    const ticket = await insert(
      'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (2098, ?, ?, ?, 129, 89)',
      [++code, `2098-01-${String(20 + n).padStart(2, '0')} 11:00:00`, ids.ana]
    );
    await connection.query(
      'INSERT INTO sale_lines (ticket_id, source_line, product_id, size, color, units, unit_price, amount, unit_cost) VALUES (?, 1, ?, ?, ?, 1, 129, 129, 64.5)',
      [ticket, dress, n % 2 ? '38' : '40', n % 2 ? 'Negro' : 'Camel']
    );
    await connection.query("INSERT INTO payments (ticket_id, source_line, paid_on, method, amount) VALUES (?, 1, ?, 3, 40)", [ticket, `2098-01-${20 + n}`]);
    ids.deposits.push(ticket);
  }
  const anonymous = await insert("INSERT INTO tickets (source_year, source_code, sold_at, total) VALUES (2098, ?, '2098-01-31 18:00:00', 75)", [++code]);
  await connection.query(
    'INSERT INTO sale_lines (ticket_id, source_line, product_id, size, color, units, unit_price, amount, unit_cost) VALUES (?, 1, ?, ?, ?, 1, 65, 65, NULL), (?, 2, ?, NULL, NULL, 1, 10, 10, NULL)',
    [anonymous, shirt, 'M', 'Gris', anonymous, repair]
  );
  await connection.query("INSERT INTO payments (ticket_id, source_line, paid_on, method, amount) VALUES (?, 1, '2098-01-31', 1, 75)", [anonymous]);
  ids.lastCode = code;

  for (let n = 0; n < DAYS; n++) results.push(await runDailyDemoUpdate({ db: db(), now: morningOf(n) }));
});

after(async () => {
  if (connection) {
    await connection.rollback();
    await connection.end();
  }
});

test('forty days in a row: closed on Sundays, Saturday mornings only, ticket numbers go on from the last one', async (t) => {
  if (skip) return t.skip(skip);
  assert.ok(results.every((result) => !result.alreadyProcessed));
  const tickets = await rows("SELECT source_code AS code, sold_at FROM tickets WHERE source_year = 2098 AND sold_at >= '2098-02-01' ORDER BY sold_at, id");
  assert.equal(tickets.length, results.reduce((sum, result) => sum + result.tickets, 0));
  assert.ok(tickets.length > 100);
  assert.deepEqual(tickets.map((row) => row.code), tickets.map((_, i) => ids.lastCode + i + 1));
  for (const { sold_at: soldAt } of tickets) {
    const weekday = new Date(`${soldAt.slice(0, 10)}T12:00:00Z`).getUTCDay();
    const hour = Number(soldAt.slice(11, 13));
    assert.notEqual(weekday, 0, soldAt);
    if (weekday === 6) assert.ok(hour < 14, soldAt);
  }
});

test('every new ticket adds up: lines = total, payments + pending = total; nothing shows in v_sales before its time', async (t) => {
  if (skip) return t.skip(skip);
  const wrong = await rows(`SELECT t.id, t.total, t.pending,
      (SELECT COALESCE(SUM(l.amount), 0) FROM sale_lines l WHERE l.ticket_id = t.id) AS lines_total,
      (SELECT COALESCE(SUM(p.amount), 0) FROM payments p WHERE p.ticket_id = t.id) AS paid
    FROM tickets t WHERE t.source_year = 2098
    HAVING lines_total <> t.total OR paid + t.pending <> t.total`);
  assert.deepEqual(wrong, []);
  const [{ line_count: lineCount }] = await rows("SELECT COUNT(*) AS line_count FROM sale_lines l JOIN tickets t ON t.id = l.ticket_id WHERE t.sold_at >= '2098-02-01'");
  assert.equal(lineCount, results.reduce((sum, result) => sum + result.lines, 0));
  const [{ visible }] = await rows("SELECT COUNT(*) AS visible FROM v_sales WHERE sold_at >= '2098-01-01'");
  assert.equal(visible, 0);
});

test('registered and new clients, deposits settled with their rest (method 4) and next year\'s edition', async (t) => {
  if (skip) return t.skip(skip);
  const [{ registered, total }] = await rows("SELECT COUNT(client_id) AS registered, COUNT(*) AS total FROM tickets WHERE sold_at >= '2098-02-01'");
  assert.ok(registered / total > 0.4 && registered / total < 0.8, `${registered} / ${total}`);
  const created = await rows("SELECT source_code FROM clients WHERE source_code > 998001 ORDER BY source_code");
  assert.equal(created.length, results.reduce((sum, result) => sum + result.clients, 0));
  assert.deepEqual(created.map((row) => row.source_code), created.map((_, i) => 998002 + i));

  // Rests of the January deposits and of the ones made in these forty days.
  const settled = await rows(
    "SELECT t.id, t.pending, p.source_line, p.amount FROM tickets t JOIN payments p ON p.ticket_id = t.id AND p.method = 4 WHERE t.source_year = 2098"
  );
  assert.equal(settled.length, results.reduce((sum, result) => sum + result.settlements, 0));
  assert.ok(settled.some((row) => ids.deposits.includes(row.id)));
  for (const row of settled) assert.deepEqual([Number(row.pending), row.source_line], [0, 2]);
  for (const row of settled.filter((item) => ids.deposits.includes(item.id))) assert.equal(Number(row.amount), 89);
  const editions = await rows('SELECT start_date, end_date FROM periods WHERE period_type_id = ? ORDER BY start_date', [ids.type]);
  assert.deepEqual(editions.map((row) => [row.start_date, row.end_date]), [['2098-01-07', '2098-02-28'], ['2099-01-07', '2099-02-28']]);
});

test('running the same day again does nothing', async (t) => {
  if (skip) return t.skip(skip);
  const again = await runDailyDemoUpdate({ db: db(), now: morningOf(3) });
  assert.deepEqual([again.alreadyProcessed, again.tickets], [true, 0]);
});
