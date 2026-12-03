const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Same cost as scripts/hash-password.js.
const BCRYPT_COST = 10;
// An email cannot be longer than 254 characters (RFC 5321) and the column holds 100. Longer values are rejected
// before touching the database. 1024 is plenty for a password (bcrypt only reads the first 72 bytes).
const MAX_EMAIL = 254;
const MAX_PASSWORD = 1024;

// Hash of a random password nobody knows. When the email does not exist the password is still compared against it,
// so an unknown email takes as long as a wrong password (~70 ms of bcrypt) and the response time does not reveal
// which emails have an account. The response is the same in both cases.
const DUMMY_HASH = bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), BCRYPT_COST);

// How long a session lasts. The token lives in localStorage, so whoever copies it from the browser gets in until it
// expires: 12 hours cover a working day and the next day you log in again (it used to be 7 days). The demo token
// lasts the same. On a 401 the frontend clears the token and goes back to the login.
const TOKEN_TTL_SECONDS = 12 * 60 * 60;

const login = async (req, res, next) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) return res.status(400).json({ error: 'Missing credentials' });
  if (email.length > MAX_EMAIL || password.length > MAX_PASSWORD) return res.status(400).json({ error: 'Missing credentials' });
  try {
    const [results] = await pool.query('SELECT id, email, password FROM users WHERE email = ?', [email.trim()]);
    const user = results[0];
    const passwordMatch = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
    if (!user || !passwordMatch) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: TOKEN_TTL_SECONDS });
    res.json({ token, user: { id: user.id, username: user.email } });
  } catch (err) {
    next(err);
  }
};

const enterDemo = (req, res) => {
  if (process.env.DEMO_MODE !== 'true') return res.status(404).json({ error: 'Demo mode is disabled' });
  const token = jwt.sign({ id: 0, email: 'demo', demo: true }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: TOKEN_TTL_SECONDS });
  res.json({ token, user: { id: 0, username: 'Demo' } });
};

module.exports = { login, enterDemo, TOKEN_TTL_SECONDS };
