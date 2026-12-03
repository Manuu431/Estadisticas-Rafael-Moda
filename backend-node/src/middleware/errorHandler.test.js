const { test, mock } = require('node:test');
const assert = require('node:assert/strict');
const errorHandler = require('./errorHandler');

const response = () => ({
  statusCode: 200,
  body: null,
  status(code) { this.statusCode = code; return this; },
  json(body) { this.body = body; return this; }
});

test('un error de la base de datos no escribe en el log el SQL con los valores (pueden ser datos de clientes)', (t) => {
  const log = mock.method(console, 'error', () => {});
  t.after(() => log.mock.restore());
  const err = Object.assign(new Error("Unknown column 'x'"), {
    code: 'ER_BAD_FIELD_ERROR', errno: 1054, sqlState: '42S22',
    sql: "SELECT x FROM clients WHERE name = 'Nombre Secreto'", sqlMessage: "Unknown column 'x'"
  });
  const res = response();
  errorHandler(err, {}, res, () => {});
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.body, { error: 'Server error' });
  const logged = JSON.stringify(log.mock.calls.map((call) => call.arguments));
  assert.ok(!logged.includes('Nombre Secreto'));
  assert.ok(logged.includes('ER_BAD_FIELD_ERROR'));
});

test('un error que no es de la base de datos se sigue escribiendo entero en el log', (t) => {
  const log = mock.method(console, 'error', () => {});
  t.after(() => log.mock.restore());
  const err = new Error('boom');
  errorHandler(err, {}, response(), () => {});
  assert.equal(log.mock.calls[0].arguments[0], err);
});

test('un error 4xx responde «Bad request» sin escribir nada en el log', (t) => {
  const log = mock.method(console, 'error', () => {});
  t.after(() => log.mock.restore());
  const res = response();
  errorHandler(Object.assign(new Error('bad json'), { status: 400 }), {}, res, () => {});
  assert.equal(res.statusCode, 400);
  assert.deepEqual(res.body, { error: 'Bad request' });
  assert.equal(log.mock.callCount(), 0);
});
