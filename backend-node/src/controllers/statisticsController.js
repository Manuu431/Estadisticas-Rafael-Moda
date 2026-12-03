const pool = require('../config/db');
const { SECTIONS } = require('../utils/sections');
const { mergeBreakdown } = require('../utils/compare');
const { readBy, groupExpression, buildExpenses } = require('../utils/expenses');
const { IS_SALE, IS_PRODUCT, IS_SOLD_ITEM, IS_RETURN, IS_PURCHASE, SOLD_UNITS, SALE_TICKETS, HAS_HAPPENED, SIZE_NAME, COLOR_NAME, MARGIN_SUMS, buildSummary } = require('../utils/salesRules');
const { buildMargin } = require('../utils/margin');
const { buildRegisteredVsAnonymous } = require('../utils/clientSales');
const { readCashRange, buildCash, madridToday, lostCutoff, readAll, buildPending } = require('../utils/cash');
const { CLIENT_TICKETS, ANONYMOUS_DAYS, buildClientStats } = require('../utils/clientStats');
const { ZONE_CLIENTS, buildZoneStats } = require('../utils/zoneStats');
const { GROUP_TOTALS, GROUP_LINES, groupArgs, buildClientGroups } = require('../utils/clientGroups');
const { CAMPAIGN_EDITIONS, CLIENT_PURCHASE_DAYS, buildClientCampaigns } = require('../utils/clientCampaigns');
const { monthsBefore } = require('../utils/clientStatus');
const { readDayPart, readWeekdays, dayPartSql, WEEKDAYS_SQL } = require('../utils/dayPartRules');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WINDOW = 'v.sold_at >= ? AND v.sold_at < DATE_ADD(?, INTERVAL 1 DAY)';

const readQuery = (query, keys) => {
  const dates = {};
  for (const key of keys) {
    const value = query[key];
    if (typeof value !== 'string' || !ISO_DATE.test(value)) return { error: `Missing or invalid ${key}, expected YYYY-MM-DD` };
    dates[key] = value;
  }
  const section = query.section ?? '';
  if (section !== '' && !SECTIONS.includes(section)) return { error: 'Unknown section' };
  const part = readDayPart(query.dayPart);
  if (part.error) return { error: part.error };
  return { dates, section: section || null, dayPart: part.dayPart };
};

// `filter` = { section, dayPart, weekdays }, ya validado. `only` es una de las reglas fijas de utils/salesRules.js
// (qué líneas cuentan); la sección va como parámetro; la franja y «solo laborables» son fragmentos fijos de
// utils/dayPartRules.js (la petición solo elige cuál, nunca se escribe en el SQL).
const conditions = ({ section, dayPart, weekdays } = {}, only) =>
  [only, section ? 'v.section = ?' : null, dayPartSql(dayPart), weekdays ? WEEKDAYS_SQL : null].filter(Boolean).join(' AND ');
const where = (filter, only) => `${WINDOW} AND ${conditions(filter, only)}`;
const args = (from, to, filter = {}) => (filter.section ? [from, to, filter.section] : [from, to]);

// Las líneas de cobro (payment) se quitan en el WHERE: no son venta y no deben mover ni el total,
// ni el reparto por sección, ni la fecha de la última venta.
// El total es neto (las devoluciones restan, como en la caja) y las devoluciones salen además aparte,
// en returned_amount / returned_units, para que se vea cuánto se devolvió.
const summarize = async (from, to, filter) => {
  const [[row]] = await pool.query(
    `SELECT ROUND(COALESCE(SUM(v.amount), 0), 2) AS total,
            ${SOLD_UNITS} AS units,
            ${SALE_TICKETS} AS tickets,
            ROUND(COALESCE(SUM(CASE WHEN v.section = 'mujer' THEN v.amount END), 0), 2) AS mujer,
            ROUND(COALESCE(SUM(CASE WHEN v.section = 'hombre' THEN v.amount END), 0), 2) AS hombre,
            ROUND(COALESCE(SUM(CASE WHEN v.section = 'unisex' THEN v.amount END), 0), 2) AS unisex,
            ROUND(COALESCE(SUM(v.profit), 0), 2) AS profit,
            ROUND(COALESCE(SUM(CASE WHEN ${IS_RETURN} THEN v.amount END), 0), 2) AS returned_amount,
            COALESCE(SUM(CASE WHEN ${IS_RETURN} THEN v.units END), 0) AS returned_units,
            ${MARGIN_SUMS},
            MAX(v.sold_at) AS lastSale
     FROM v_sales v WHERE ${where(filter, IS_SALE)}`,
    args(from, to, filter)
  );
  const margin = buildMargin({ garmentAmount: row.garment_amount, garmentAmountWithCost: row.garment_amount_with_cost, profit: row.profit });
  return { ...buildSummary(row), margin };
};

const daily = async (from, to, filter) => {
  const [rows] = await pool.query(
    `SELECT v.sale_date AS date, ROUND(SUM(v.amount), 2) AS total
     FROM v_sales v WHERE ${where(filter, IS_SALE)}
     GROUP BY v.sale_date ORDER BY v.sale_date`,
    args(from, to, filter)
  );
  return rows.map((row) => ({ date: row.date, total: Number(row.total) }));
};

// Ranking de marcas: solo prendas. Importe neto (una devolución resta a su marca); prendas, solo las vendidas.
const ranking = async (from, to, filter) => {
  const [rows] = await pool.query(
    `SELECT v.brand AS name, ROUND(SUM(v.amount), 2) AS total, ${SOLD_UNITS} AS units
     FROM v_sales v WHERE ${where(filter, IS_PRODUCT)}
     GROUP BY v.brand ORDER BY total DESC, name ASC`,
    args(from, to, filter)
  );
  const brands = rows.map((row) => ({ name: row.name, total: Number(row.total), units: Number(row.units) }));
  return {
    ranking: brands.slice(0, 5),
    total: Math.round(brands.reduce((sum, brand) => sum + brand.total, 0) * 100) / 100
  };
};

// Desgloses de Comparativa. Lista fija: la columna y la regla nunca salen de la petición.
//   marca y familia: prendas, importe neto (como el ranking de marcas de Inicio)
//   sección: todas las ventas, para que las secciones sumen lo mismo que el total
//   talla y color: lo que salió por la puerta (units > 0), con «Sin talla» / «Sin color» para los vacíos
const GROUPS = {
  brand: { column: 'v.brand', only: IS_PRODUCT },
  family: { column: 'v.family', only: IS_PRODUCT },
  section: { column: 'v.section', only: IS_SALE },
  size: { column: SIZE_NAME, only: IS_SOLD_ITEM },
  color: { column: COLOR_NAME, only: IS_SOLD_ITEM }
};

const grouped = async ({ column, only }, { from, to, filter }) => {
  const [rows] = await pool.query(
    `SELECT ${column} AS name, ROUND(SUM(v.amount), 2) AS total
     FROM v_sales v WHERE ${where(filter, only)}
     GROUP BY ${column}`,
    args(from, to, filter)
  );
  return rows.map((row) => ({ name: row.name, total: Number(row.total) }));
};

const breakdown = async (group, a, b) => {
  const [rowsA, rowsB] = await Promise.all([grouped(group, a), grouped(group, b)]);
  return mergeBreakdown(rowsA, rowsB);
};

const getSummary = async (req, res, next) => {
  const parsed = readQuery(req.query, ['from', 'to', 'comparedFrom', 'comparedTo']);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { dates, section, dayPart } = parsed;
  try {
    const [summary, compared] = await Promise.all([
      summarize(dates.from, dates.to, { section, dayPart }),
      summarize(dates.comparedFrom, dates.comparedTo, { section, dayPart })
    ]);
    res.json({ summary, compared });
  } catch (err) {
    next(err);
  }
};

const getDaily = async (req, res, next) => {
  const parsed = readQuery(req.query, ['from', 'to', 'comparedFrom', 'comparedTo']);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { dates, section, dayPart } = parsed;
  try {
    const [days, comparedDays] = await Promise.all([
      daily(dates.from, dates.to, { section, dayPart }),
      daily(dates.comparedFrom, dates.comparedTo, { section, dayPart })
    ]);
    res.json({ days, comparedDays });
  } catch (err) {
    next(err);
  }
};

const getBrands = async (req, res, next) => {
  const parsed = readQuery(req.query, ['from', 'to']);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  try {
    res.json(await ranking(parsed.dates.from, parsed.dates.to, { section: parsed.section, dayPart: parsed.dayPart }));
  } catch (err) {
    next(err);
  }
};

// Comparativa: cada periodo lleva su franja (aDayPart, bDayPart) y los dos pueden contar solo de lunes a viernes
// (weekdays=1). Con el filtro «Franja», el navegador manda la misma en los dos; con «Mañana y tarde», el mismo rango
// con A = morning y B = afternoon y weekdays=1 (los sábados por la tarde no se abre). Sin sección: la Comparativa
// tiene su propio desglose por sección.
const readCompareFilters = (query) => {
  const partA = readDayPart(query.aDayPart);
  if (partA.error) return { error: partA.error };
  const partB = readDayPart(query.bDayPart);
  if (partB.error) return { error: partB.error };
  const days = readWeekdays(query.weekdays);
  if (days.error) return { error: days.error };
  return {
    a: { dayPart: partA.dayPart, weekdays: days.weekdays },
    b: { dayPart: partB.dayPart, weekdays: days.weekdays }
  };
};

const getCompare = async (req, res, next) => {
  const parsed = readQuery(req.query, ['aFrom', 'aTo', 'bFrom', 'bTo']);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const filters = readCompareFilters(req.query);
  if (filters.error) return res.status(400).json({ error: filters.error });
  const { aFrom, aTo, bFrom, bTo } = parsed.dates;
  const a = { from: aFrom, to: aTo, filter: filters.a };
  const b = { from: bFrom, to: bTo, filter: filters.b };
  try {
    const [summaryA, summaryB, daysA, daysB, ...groups] = await Promise.all([
      summarize(aFrom, aTo, a.filter),
      summarize(bFrom, bTo, b.filter),
      daily(aFrom, aTo, a.filter),
      daily(bFrom, bTo, b.filter),
      ...Object.values(GROUPS).map((column) => breakdown(column, a, b))
    ]);
    const [brand, family, section, size, color] = groups;
    res.json({
      a: { summary: summaryA, days: daysA },
      b: { summary: summaryB, days: daysB },
      breakdown: { brand, family, section, size, color }
    });
  } catch (err) {
    next(err);
  }
};

// Ingresos = todas las ventas (sin cobros). Coste y beneficio: SUM se salta los NULL, así que solo cuentan las
// líneas con coste. Por eso, con líneas sin coste, ingresos − gastos no es el beneficio: `margin` (3.2) dice cuánto
// se puede fiar uno del porcentaje (cobertura de coste de las prendas).
const SUMS = `ROUND(SUM(v.amount), 2) AS amount, ROUND(SUM(v.cost), 2) AS cost, ROUND(SUM(v.profit), 2) AS profit`;
// Solo los totales llevan además las sumas de prendas para el margen con cobertura (3.2): MARGIN_SUMS, de salesRules.js.

const expenses = async (by, from, to, dayPart) => {
  const filtered = from ? `WHERE ${where({ dayPart }, IS_SALE)}` : `WHERE ${conditions({ dayPart }, IS_SALE)}`;
  const params = from ? [from, to] : [];
  const period = groupExpression(by);
  const [[rows], [[totals]]] = await Promise.all([
    pool.query(
      `SELECT ${period} AS period, ${SUMS}
       FROM v_sales v ${filtered}
       GROUP BY ${period} ORDER BY period`,
      params
    ),
    pool.query(`SELECT ${SUMS}, ${MARGIN_SUMS}, MIN(v.sale_date) AS first, MAX(v.sale_date) AS last FROM v_sales v ${filtered}`, params)
  ]);
  const margin = buildMargin({ garmentAmount: totals.garment_amount, garmentAmountWithCost: totals.garment_amount_with_cost, profit: totals.profit });
  const result = buildExpenses({ by, rows, totals, range: from ? { from, to } : null });
  return { ...result, totals: { ...result.totals, margin } };
};

const getExpenses = async (req, res, next) => {
  const grouping = readBy(req.query.by);
  if (grouping.error) return res.status(400).json({ error: grouping.error });
  const part = readDayPart(req.query.dayPart);
  if (part.error) return res.status(400).json({ error: part.error });
  let dates = {};
  if (req.query.from !== undefined || req.query.to !== undefined) {
    const parsed = readQuery(req.query, ['from', 'to']);
    if (parsed.error) return res.status(400).json({ error: parsed.error });
    dates = parsed.dates;
  }
  try {
    res.json(await expenses(grouping.by, dates.from, dates.to, part.dayPart));
  } catch (err) {
    next(err);
  }
};

// GET /api/statistics/clients?from&to[&section]: ventas de clientes registrados frente a anónimas (cliente contado,
// tickets.client_id NULL). Mismas reglas que el resumen: sin cobros, importe neto y tickets solo con una compra de verdad.
// Solo devuelve sumas y recuentos: ningún dato de ningún cliente.
const REGISTERED = 'v.client_id IS NOT NULL';
const ANONYMOUS = 'v.client_id IS NULL';

const getClients = async (req, res, next) => {
  const parsed = readQuery(req.query, ['from', 'to']);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { dates, section } = parsed;
  try {
    const [[row]] = await pool.query(
      `SELECT ROUND(COALESCE(SUM(CASE WHEN ${REGISTERED} THEN v.amount END), 0), 2) AS registered_amount,
              COUNT(DISTINCT CASE WHEN ${REGISTERED} AND ${IS_PURCHASE} THEN v.ticket_id END) AS registered_tickets,
              ROUND(COALESCE(SUM(CASE WHEN ${ANONYMOUS} THEN v.amount END), 0), 2) AS anonymous_amount,
              COUNT(DISTINCT CASE WHEN ${ANONYMOUS} AND ${IS_PURCHASE} THEN v.ticket_id END) AS anonymous_tickets
       FROM v_sales v WHERE ${where({ section }, IS_SALE)}`,
      args(dates.from, dates.to, { section })
    );
    res.json(buildRegisteredVsAnonymous(row));
  } catch (err) {
    next(err);
  }
};

// --- Cobros (F9) -------------------------------------------------------------------------------------
// Qué forma de pago es dinero: utils/cashRules.js. Las cuentas: utils/cash.js. Aquí solo hay SQL fijo con `?`.

// Pagos por día y forma, por el día del PAGO (un resto contado cuenta el día que entra, no el de la venta).
// Only payments of sales that have already happened (HAS_HAPPENED, the same rule as v_sales).
const PAYMENTS_BY_DAY = `SELECT p.paid_on AS date, p.method, ROUND(SUM(p.amount), 2) AS amount
  FROM payments p JOIN tickets t ON t.id = p.ticket_id
  WHERE p.paid_on BETWEEN ? AND ? AND ${HAS_HAPPENED}
  GROUP BY p.paid_on, p.method
  ORDER BY p.paid_on, p.method`;

// GET /api/statistics/cash?from&to: vendido (con `daily`, las mismas reglas que /summary) frente a cobrado, día a día.
const getCash = async (req, res, next) => {
  const range = readCashRange(req.query);
  if (range.error) return res.status(400).json({ error: range.error });
  try {
    const [sold, [payments]] = await Promise.all([
      daily(range.from, range.to, {}),
      pool.query(PAYMENTS_BY_DAY, [range.from, range.to])
    ]);
    res.json(buildCash({ from: range.from, to: range.to, sold, payments }));
  } catch (err) {
    next(err);
  }
};

// GET /api/statistics/pending?all=0|1: tickets con algo pendiente de cobro hoy (tickets.pending > 0). Lo de hace más de
// dos años se da por perdido: no suma en el total y sin `all` no sale. Del cliente, solo el nombre (nada de teléfono,
// NIF ni email: la tabla ni los tiene). De cada ticket, sus prendas (nombre, talla, color, unidades e importe).
// LIVE es texto fijo; la fecha de corte va siempre como `?`. A sale whose time has not come yet owes nothing (HAS_HAPPENED).
const LIVE = ' AND t.sold_at >= ?';
const PENDING_TOTALS = `SELECT ROUND(COALESCE(SUM(CASE WHEN t.sold_at >= ? THEN t.pending END), 0), 2) AS live,
         ROUND(COALESCE(SUM(CASE WHEN t.sold_at < ? THEN t.pending END), 0), 2) AS lost,
         COUNT(CASE WHEN t.sold_at < ? THEN 1 END) AS lostCount
  FROM tickets t WHERE t.pending > 0 AND ${HAS_HAPPENED}`;
const pendingTickets = (onlyLive) => `SELECT t.id, DATE(t.sold_at) AS date, t.source_code AS number, t.client_id AS clientId,
         c.name AS client, t.total, t.pending
  FROM tickets t LEFT JOIN clients c ON c.id = t.client_id
  WHERE t.pending > 0 AND ${HAS_HAPPENED}${onlyLive ? LIVE : ''}
  ORDER BY t.sold_at, t.id`;
const pendingPayments = (onlyLive) => `SELECT p.ticket_id, p.paid_on AS date, p.method, p.amount
  FROM payments p JOIN tickets t ON t.id = p.ticket_id
  WHERE t.pending > 0 AND ${HAS_HAPPENED}${onlyLive ? LIVE : ''}
  ORDER BY p.ticket_id, p.paid_on, p.id`;
const pendingItems = (onlyLive) => `SELECT sl.ticket_id, pr.name, sl.size, sl.color, sl.units, sl.amount
  FROM sale_lines sl
  JOIN tickets t ON t.id = sl.ticket_id
  JOIN products pr ON pr.id = sl.product_id
  JOIN families f ON f.id = pr.family_id
  WHERE t.pending > 0 AND ${HAS_HAPPENED} AND f.kind = 'product'${onlyLive ? LIVE : ''}
  ORDER BY sl.ticket_id, sl.id`;

const getPending = async (req, res, next) => {
  const parsed = readAll(req.query.all);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const today = madridToday();
  const cutoff = lostCutoff(today);
  const filter = parsed.all ? [] : [cutoff];
  try {
    const [[[totals]], [tickets], [payments], [items]] = await Promise.all([
      pool.query(PENDING_TOTALS, [cutoff, cutoff, cutoff]),
      pool.query(pendingTickets(!parsed.all), filter),
      pool.query(pendingPayments(!parsed.all), filter),
      pool.query(pendingItems(!parsed.all), filter)
    ]);
    res.json(buildPending({ today, cutoff, totals, tickets, payments, items }));
  } catch (err) {
    next(err);
  }
};

// GET /api/statistics/clients/overview: estadísticas de clientas (F7, tanda 3). No lee nada de la petición: todo se calcula
// sobre la historia entera y «hoy» en Madrid. Dos consultas fijas sin parámetros; las cuentas, en utils/clientStats.js.
// Solo devuelve recuentos e importes de grupos: ningún nombre ni dato de una clienta.
const getClientsOverview = async (req, res, next) => {
  try {
    const [[tickets], [anonymousDays]] = await Promise.all([pool.query(CLIENT_TICKETS), pool.query(ANONYMOUS_DAYS)]);
    res.json(buildClientStats({ today: madridToday(), tickets, anonymousDays }));
  } catch (err) {
    next(err);
  }
};

// GET /api/statistics/clients/zones: zonas de las clientas (F7, tanda 4). Como el overview, no lee nada de la petición: una
// consulta fija sin parámetros y las cuentas en utils/zoneStats.js. Solo devuelve grupos (provincia, población, tramo de CP)
// con recuentos e importes: ningún nombre, id ni dato de contacto.
const getClientsZones = async (req, res, next) => {
  try {
    const [clients] = await pool.query(ZONE_CLIENTS);
    res.json(buildZoneStats({ today: madridToday(), clients }));
  } catch (err) {
    next(err);
  }
};

// GET /api/statistics/clients/groups: registradas frente a anónimas (idea 8). No lee nada de la petición: las dos ventanas
// (últimos 12 meses y desde siempre) salen de «hoy» en Madrid. Dos consultas fijas cuyos `?` son esas fechas; las cuentas, en
// utils/clientGroups.js. Ningún id ni nombre: solo si el ticket tiene clienta, familias, secciones e importes.
const getClientsGroups = async (req, res, next) => {
  const today = madridToday();
  const params = groupArgs(monthsBefore(today, 12), today);
  try {
    const [[totals], [lines]] = await Promise.all([pool.query(GROUP_TOTALS, params), pool.query(GROUP_LINES, params)]);
    res.json(buildClientGroups({ today, totals, lines }));
  } catch (err) {
    next(err);
  }
};

// GET /api/statistics/clients/campaigns: clientas en cada edición de campaña (idea 9). No lee nada de la petición; el único
// `?` es hoy. Las cuentas, en utils/clientCampaigns.js. Solo recuentos: el id de la clienta se usa para agrupar y no sale.
const getClientsCampaigns = async (req, res, next) => {
  const today = madridToday();
  try {
    const [[editions], [purchaseDays]] = await Promise.all([pool.query(CAMPAIGN_EDITIONS, [today]), pool.query(CLIENT_PURCHASE_DAYS)]);
    res.json(buildClientCampaigns({ today, editions, purchaseDays }));
  } catch (err) {
    next(err);
  }
};

module.exports = { getSummary, getDaily, getBrands, getCompare, getExpenses, getClients, getClientsOverview, getClientsZones, getClientsGroups, getClientsCampaigns, getCash, getPending };
