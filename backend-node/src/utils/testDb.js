// Shared by the *.integration.test.js files: one quick connection to the test database.
// If MySQL is down or unreachable the suite is skipped (with a reason) instead of failing or hanging.
const mysql = require('mysql2/promise');

const CONNECT_TIMEOUT_MS = 3000;

// Returns { connection } or { skip: '<reason>' }. Never leaves a half-open connection behind.
const openTestConnection = async (database) => {
  let connection = null;
  try {
    connection = await mysql.createConnection({
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database,
      dateStrings: true,
      connectTimeout: CONNECT_TIMEOUT_MS
    });
    return { connection };
  } catch (err) {
    if (connection) connection.destroy();
    return { skip: `MySQL de pruebas no disponible (${err.code || err.message})` };
  }
};

module.exports = { openTestConnection };
