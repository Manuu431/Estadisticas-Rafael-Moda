// Login without MySQL: the pool is replaced by a fake one to check which token is issued. What matters most here is
// how long the session lasts.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const SECRET = 'auth-controller-test-'.padEnd(48, 'q');
const PASSWORD = 'una-contraseña-de-prueba';
const queries = [];
let previous;
let hash;
let login;
let enterDemo;
let TOKEN_TTL_SECONDS;

before(async () => {
  previous = { secret: process.env.JWT_SECRET, demo: process.env.DEMO_MODE };
  process.env.JWT_SECRET = SECRET;
  hash = await bcrypt.hash(PASSWORD, 4);
  const fakePool = {
    query: async (sql, [email]) => {
      queries.push(email);
      return [email === 'admin@prueba.test' ? [{ id: 7, email, password: hash }] : []];
    }
  };
  const dbPath = require.resolve(path.join(__dirname, '..', 'config', 'db'));
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakePool };
  ({ login, enterDemo, TOKEN_TTL_SECONDS } = require('./authController'));
});

after(() => {
  process.env.JWT_SECRET = previous.secret;
  if (previous.demo === undefined) delete process.env.DEMO_MODE;
  else process.env.DEMO_MODE = previous.demo;
});

const call = async (handler, body) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; }
  };
  let error;
  await handler({ body }, res, (err) => { error = err; });
  if (error) throw error;
  return res;
};

test('a session lasts 12 hours, not 7 days', async () => {
  assert.equal(TOKEN_TTL_SECONDS, 12 * 60 * 60);
  const res = await call(login, { email: 'admin@prueba.test', password: PASSWORD });
  assert.equal(res.statusCode, 200);
  const payload = jwt.verify(res.body.token, SECRET, { algorithms: ['HS256'] });
  assert.equal(payload.exp - payload.iat, 12 * 60 * 60);
  assert.equal(payload.id, 7);
  assert.equal(payload.demo, undefined);
});

test('a wrong password and an unknown email get the same 401 and no token', async () => {
  const wrong = await call(login, { email: 'admin@prueba.test', password: 'mala' });
  const unknown = await call(login, { email: 'nadie@prueba.test', password: PASSWORD });
  assert.deepEqual([wrong.statusCode, wrong.body], [401, { error: 'Invalid credentials' }]);
  assert.deepEqual([unknown.statusCode, unknown.body], [401, { error: 'Invalid credentials' }]);
});

test('missing, blank or oversized credentials are rejected without querying the database', async () => {
  queries.length = 0;
  for (const body of [{}, { email: '  ', password: 'x' }, { email: 'a@b.c', password: '' }, { email: ['a'], password: 'x' },
    { email: `${'a'.repeat(255)}@b.c`, password: 'x' }, { email: 'a@b.c', password: 'x'.repeat(1025) }]) {
    const res = await call(login, body);
    assert.equal(res.statusCode, 400);
  }
  assert.deepEqual(queries, []);
});

test('the demo token is read-only material: 12 hours and flagged as demo, only with DEMO_MODE=true', async () => {
  process.env.DEMO_MODE = 'false';
  assert.equal((await call(enterDemo, {})).statusCode, 404);
  process.env.DEMO_MODE = 'true';
  const res = await call(enterDemo, {});
  const payload = jwt.verify(res.body.token, SECRET, { algorithms: ['HS256'] });
  assert.equal(payload.demo, true);
  assert.equal(payload.exp - payload.iat, 12 * 60 * 60);
});
