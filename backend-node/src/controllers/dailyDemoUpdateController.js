const crypto = require('node:crypto');
const { dailyProcessDate, buildCatalog, buildDailySales, buildMissingEditions } = require('../utils/dailyDemoData');

// The Cron sends `Authorization: Bearer <CRON_SECRET>`. A missing or short secret (under 16 characters, see
// docs/actualizacion-diaria-datos-demo.md) closes the endpoint instead of leaving it easy to guess.
const MIN_SECRET_LENGTH = 16;

const isAuthorized = (authorization, secret) => {
  if (typeof secret !== 'string' || secret.length < MIN_SECRET_LENGTH || typeof authorization !== 'string') return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const received = Buffer.from(authorization);
  return expected.length === received.length && crypto.timingSafeEqual(expected, received);
};

// What the day is built from (utils/dailyDemoData.js). Fixed SQL; the only parameter is the processed date.
// Products with their price and cost (the seed keeps one price per product), and the size/colour variants already sold.
const CATALOG_PRODUCTS = `SELECT p.id, p.section, f.kind,
         MAX(CASE WHEN l.units > 0 THEN l.unit_price END) AS unit_price, MAX(l.unit_cost) AS unit_cost
  FROM products p
  JOIN families f ON f.id = p.family_id
  LEFT JOIN sale_lines l ON l.product_id = p.id
  WHERE f.kind IN ('product', 'service', 'discount')
  GROUP BY p.id, p.section, f.kind
  ORDER BY p.id`;
const CATALOG_VARIANTS = `SELECT DISTINCT l.product_id, l.size, l.color
  FROM sale_lines l
  JOIN products p ON p.id = l.product_id
  JOIN families f ON f.id = p.family_id
  WHERE f.kind = 'product' AND l.units > 0
  ORDER BY l.product_id, l.size, l.color`;
// Clients who bought in the last year, with how many tickets: the more often, the likelier she comes back today.
const ACTIVE_CLIENTS = `SELECT t.client_id AS id, COUNT(*) AS tickets
  FROM tickets t
  WHERE t.client_id IS NOT NULL AND t.total > 0 AND t.sold_at >= DATE_SUB(?, INTERVAL 1 YEAR) AND t.sold_at < ?
  GROUP BY t.client_id
  ORDER BY t.client_id`;
// Garments sold in the last 20 days (they may come back today).
const RECENT_LINES = `SELECT l.id, t.client_id, l.product_id, l.size, l.color, l.unit_price, l.discount_pct, l.unit_cost
  FROM sale_lines l
  JOIN tickets t ON t.id = l.ticket_id
  JOIN products p ON p.id = l.product_id
  JOIN families f ON f.id = p.family_id
  WHERE f.kind = 'product' AND l.units > 0 AND t.sold_at >= DATE_SUB(?, INTERVAL 20 DAY) AND t.sold_at < ?
  ORDER BY l.id`;
// Deposits (method 3) of the last 120 days still waiting for their rest (method 4).
const OPEN_DEPOSITS = `SELECT t.id, t.pending, t.sold_at, (SELECT MAX(x.source_line) FROM payments x WHERE x.ticket_id = t.id) AS last_payment_line
  FROM tickets t
  WHERE t.pending > 0 AND t.sold_at >= DATE_SUB(?, INTERVAL 120 DAY) AND t.sold_at < ?
    AND EXISTS (SELECT 1 FROM payments d WHERE d.ticket_id = t.id AND d.method = 3)
    AND NOT EXISTS (SELECT 1 FROM payments r WHERE r.ticket_id = t.id AND r.method = 4)
  ORDER BY t.id`;
const LAST_TICKET_CODE = 'SELECT COALESCE(MAX(source_code), 0) AS code FROM tickets WHERE source_year = ?';
const LAST_CLIENT_CODE = 'SELECT COALESCE(MAX(source_code), 10000) AS code FROM clients';

const runDailyDemoUpdate = async ({ db = require('../config/db'), now = new Date() } = {}) => {
  const date = dailyProcessDate(now);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    try {
      await connection.query('INSERT INTO demo_update_days (process_date) VALUES (?)', [date]);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        await connection.rollback();
        return { date, alreadyProcessed: true, tickets: 0, lines: 0, payments: 0, clients: 0, settlements: 0, editions: 0 };
      }
      throw err;
    }
    const [products] = await connection.query(CATALOG_PRODUCTS);
    const [variants] = await connection.query(CATALOG_VARIANTS);
    const [clients] = await connection.query(ACTIVE_CLIENTS, [date, date]);
    const [recentLines] = await connection.query(RECENT_LINES, [date, date]);
    const [openDeposits] = await connection.query(OPEN_DEPOSITS, [date, date]);
    const [[lastTicket]] = await connection.query(LAST_TICKET_CODE, [Number(date.slice(0, 4))]);
    const [[lastClient]] = await connection.query(LAST_CLIENT_CODE);
    const day = buildDailySales({
      date, now, catalog: buildCatalog(products, variants), clients, recentLines, openDeposits,
      lastTicketCode: Number(lastTicket.code), lastClientCode: Number(lastClient.code)
    });

    const clientIds = [];
    for (const client of day.newClients) {
      const [result] = await connection.query(
        'INSERT INTO clients (source_code, name, postal_code, city, province) VALUES (?, ?, ?, ?, ?)',
        [client.sourceCode, client.name, client.postalCode, client.city, client.province]
      );
      clientIds.push(result.insertId);
    }
    const lineRows = [];
    const paymentRows = [];
    for (const ticket of day.tickets) {
      const clientId = ticket.newClient === undefined ? ticket.clientId : clientIds[ticket.newClient];
      const [result] = await connection.query(
        'INSERT INTO tickets (source_year, source_code, sold_at, client_id, total, pending) VALUES (?, ?, ?, ?, ?, ?)',
        [ticket.sourceYear, ticket.sourceCode, ticket.soldAt, clientId, ticket.total, ticket.pending]
      );
      for (const line of ticket.lines) {
        lineRows.push([result.insertId, line.sourceLine, line.productId, line.size, line.color, line.units, line.unitPrice, line.discountPct, line.amount, line.unitCost]);
      }
      for (const payment of ticket.payments) paymentRows.push([result.insertId, payment.sourceLine, payment.paidOn, payment.method, payment.amount]);
    }
    for (const settlement of day.settlements) {
      paymentRows.push([settlement.ticketId, settlement.sourceLine, settlement.paidOn, settlement.method, settlement.amount]);
    }
    if (lineRows.length) {
      await connection.query(
        'INSERT INTO sale_lines (ticket_id, source_line, product_id, size, color, units, unit_price, discount_pct, amount, unit_cost) VALUES ?',
        [lineRows]
      );
    }
    if (paymentRows.length) {
      await connection.query('INSERT INTO payments (ticket_id, source_line, paid_on, method, amount) VALUES ?', [paymentRows]);
    }
    if (day.settlements.length) {
      await connection.query('UPDATE tickets SET pending = 0 WHERE id IN (?)', [day.settlements.map((settlement) => settlement.ticketId)]);
    }

    const [types] = await connection.query('SELECT * FROM period_types');
    const [periods] = await connection.query('SELECT period_type_id, start_date, end_date FROM periods');
    const editions = buildMissingEditions({ types, existingPeriods: periods, date });
    if (editions.length) {
      await connection.query('INSERT INTO periods (period_type_id, start_date, end_date, expenses) VALUES ?', [editions]);
    }
    await connection.commit();
    return {
      date,
      alreadyProcessed: false,
      tickets: day.tickets.length,
      lines: lineRows.length,
      payments: paymentRows.length,
      clients: day.newClients.length,
      settlements: day.settlements.length,
      editions: editions.length
    };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
};

const dailyDemoUpdate = async (req, res) => {
  if (!isAuthorized(req.get('authorization'), process.env.CRON_SECRET)) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const result = await runDailyDemoUpdate();
    return res.status(200).json({ ok: true, ...result });
  } catch (err) {
    console.error('Daily demo data update failed:', err.code || err.message);
    return res.status(500).json({ error: 'Daily demo data update failed' });
  }
};

module.exports = { isAuthorized, runDailyDemoUpdate, dailyDemoUpdate };
