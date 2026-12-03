const test = require('node:test');
const assert = require('node:assert/strict');
const { isAuthorized, runDailyDemoUpdate, dailyDemoUpdate } = require('./dailyDemoUpdateController');

// A fake connection that answers each query by its first words and records every call.
const fakeConnection = ({ fail } = {}) => {
  const calls = [];
  let nextId = 1000;
  const answers = [
    [/^SELECT p\.id, p\.section/, () => [[
      { id: 1, section: 'mujer', kind: 'product', unit_price: '129.00', unit_cost: '64.50' },
      { id: 2, section: 'hombre', kind: 'product', unit_price: '65.00', unit_cost: '30.00' },
      { id: 3, section: 'unisex', kind: 'service', unit_price: '10.00', unit_cost: null }
    ]]],
    [/^SELECT DISTINCT l\.product_id/, () => [[{ product_id: 1, size: '38', color: 'Negro' }, { product_id: 2, size: 'M', color: 'Gris' }]]],
    [/^SELECT t\.client_id AS id/, () => [[{ id: 7, tickets: 4 }]]],
    [/^SELECT l\.id, t\.client_id/, () => [[]]],
    [/^SELECT t\.id, t\.pending/, () => [[{ id: 55, pending: '40.00', sold_at: '2026-09-01 11:00:00', last_payment_line: 1 }]]],
    [/^SELECT COALESCE\(MAX\(source_code\), 0\)/, () => [[{ code: 812 }]]],
    [/^SELECT COALESCE\(MAX\(source_code\), 10000\)/, () => [[{ code: 10486 }]]],
    [/^SELECT \* FROM period_types/, () => [[]]],
    [/^SELECT period_type_id/, () => [[]]],
    [/^(INSERT|UPDATE)/, () => [{ insertId: nextId++ }]]
  ];
  const connection = {
    calls,
    async beginTransaction() { calls.push(['begin']); },
    async query(sql, values) {
      const text = sql.trim();
      const call = [text, values];
      calls.push(call);
      if (fail instanceof RegExp && fail.test(text)) throw new Error('database unavailable');
      if (/^INSERT INTO demo_update_days/.test(text) && fail === 'duplicate') {
        const err = new Error('duplicate');
        err.code = 'ER_DUP_ENTRY';
        throw err;
      }
      const answer = answers.find(([pattern]) => pattern.test(text));
      if (!answer) throw new Error(`unexpected query: ${text.slice(0, 40)}`);
      const result = answer[1]();
      call.push(result[0].insertId);
      return result;
    },
    async commit() { calls.push(['commit']); },
    async rollback() { calls.push(['rollback']); },
    release() { calls.push(['release']); }
  };
  return connection;
};
const run = (connection, now = new Date('2026-12-04T07:00:00Z')) => runDailyDemoUpdate({ db: { getConnection: async () => connection }, now });
const statements = (connection, pattern) => connection.calls.filter(([sql]) => pattern.test(sql));

test('CRON authorization requires a matching bearer token and secret', () => {
  const secret = 'a-long-cron-secret-value';
  assert.equal(isAuthorized(`Bearer ${secret}`, secret), true);
  assert.equal(isAuthorized('Bearer ', ''), false);
  assert.equal(isAuthorized(secret, secret), false);
  assert.equal(isAuthorized('Bearer other', secret), false);
  assert.equal(isAuthorized(undefined, secret), false);
  // A short secret closes the endpoint even when the header matches.
  assert.equal(isAuthorized('Bearer short-secret', 'short-secret'), false);
});

test('without the secret the endpoint answers 401 and does not touch the database', async () => {
  const previous = process.env.CRON_SECRET;
  process.env.CRON_SECRET = 'a-long-cron-secret-value';
  try {
    const res = { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
    await dailyDemoUpdate({ get: () => 'Bearer wrong' }, res);
    assert.deepEqual([res.code, res.body], [401, { error: 'Unauthorized' }]);
  } finally {
    if (previous === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previous;
  }
});

test('a duplicate process date exits without generating duplicate rows', async () => {
  const connection = fakeConnection({ fail: 'duplicate' });
  const result = await run(connection);
  assert.equal(result.alreadyProcessed, true);
  assert.deepEqual(connection.calls.map(([sql]) => sql), ['begin', 'INSERT INTO demo_update_days (process_date) VALUES (?)', 'rollback', 'release']);
});

test('a day is written with the new schema: numbered tickets, lines, payments, rests of deposits, in one transaction', async () => {
  const connection = fakeConnection();
  const result = await run(connection);   // Friday 4 December 2026
  assert.equal(result.date, '2026-12-04');
  assert.ok(result.tickets > 0);
  assert.deepEqual(connection.calls[0], ['begin']);
  assert.deepEqual(connection.calls.at(-2), ['commit']);
  assert.deepEqual(connection.calls.at(-1), ['release']);
  assert.deepEqual(statements(connection, /^INSERT INTO demo_update_days/)[0][1], ['2026-12-04']);
  for (const [sql, values] of statements(connection, /^SELECT (t\.client_id AS id|l\.id|t\.id, t\.pending)/)) assert.deepEqual(values, ['2026-12-04', '2026-12-04'], sql);

  const tickets = statements(connection, /^INSERT INTO tickets/);
  assert.equal(tickets.length, result.tickets);
  assert.match(tickets[0][0], /\(source_year, source_code, sold_at, client_id, total, pending\)/);
  assert.deepEqual(tickets.map(([, values]) => values[1]), tickets.map((_, i) => 813 + i));
  for (const [, values] of tickets) {
    assert.equal(values[0], 2026);
    assert.ok(values[2].startsWith('2026-12-04 '));
    assert.ok(values[3] === null || values[3] === 7 || values[3] >= 1000, String(values[3]));
  }
  const [[linesSql, [lines]]] = statements(connection, /^INSERT INTO sale_lines/);
  assert.match(linesSql, /\(ticket_id, source_line, product_id, size, color, units, unit_price, discount_pct, amount, unit_cost\)/);
  assert.equal(lines.length, result.lines);
  const [[, [payments]]] = statements(connection, /^INSERT INTO payments/);
  assert.equal(payments.length, result.payments);
  // Each ticket: lines add up to its total, payments + pending = total.
  for (const [, values, ticketId] of tickets) {
    const linesCents = lines.filter((row) => row[0] === ticketId).reduce((sum, row) => sum + Math.round(row[8] * 100), 0);
    const paidCents = payments.filter((row) => row[0] === ticketId).reduce((sum, row) => sum + Math.round(row[4] * 100), 0);
    assert.equal(linesCents, Math.round(values[4] * 100));
    assert.equal(paidCents + Math.round(values[5] * 100), Math.round(values[4] * 100));
  }
  // A settled deposit: its rest (method 4) as the next payment line and pending back to 0.
  const updates = statements(connection, /^UPDATE tickets SET pending = 0/);
  assert.equal(updates.length, result.settlements > 0 ? 1 : 0);
  if (result.settlements) assert.ok(payments.some((row) => row[0] === 55 && row[1] === 2 && row[3] === 4 && row[4] === 40));
});

test('a Sunday outside the fairs writes no tickets but still marks the day and adds missing editions', async () => {
  const connection = fakeConnection();
  const result = await run(connection, new Date('2026-12-06T07:00:00Z'));
  assert.deepEqual([result.tickets, result.lines, result.payments], [0, 0, 0]);
  assert.equal(statements(connection, /^INSERT INTO tickets/).length, 0);
  assert.deepEqual(connection.calls.at(-2), ['commit']);
});

test('task errors roll back and release the connection', async () => {
  const connection = fakeConnection({ fail: /^INSERT INTO tickets/ });
  await assert.rejects(run(connection), /database unavailable/);
  assert.deepEqual(connection.calls.slice(-2), [['rollback'], ['release']]);
  assert.equal(statements(connection, /^INSERT INTO sale_lines|^INSERT INTO payments/).length, 0);
  assert.ok(!connection.calls.some(([sql]) => sql === 'commit'));
});
