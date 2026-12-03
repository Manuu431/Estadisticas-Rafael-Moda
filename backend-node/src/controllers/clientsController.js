const pool = require('../config/db');
const { citiesQuery } = require('../utils/clientOptions');
const { purchasesQuery, buildClientPurchases } = require('../utils/clientSales');
const { madridToday, lostCutoff } = require('../utils/cash');
const profile = require('../utils/clientProfile');

const names = ([rows]) => rows.map((row) => row.name);

const getOptions = async (req, res, next) => {
  try {
    const cities = citiesQuery(req.query.province);
    const [provinces, citiesRows, count] = await Promise.all([
      pool.query("SELECT DISTINCT province AS name FROM clients WHERE province IS NOT NULL AND province <> '' ORDER BY province"),
      pool.query(cities.sql, cities.values),
      pool.query('SELECT COUNT(*) AS total FROM clients')
    ]);
    res.json({ provinces: names(provinces), cities: names(citiesRows), total: Number(count[0][0].total) });
  } catch (err) {
    next(err);
  }
};

// GET /api/clients/purchases: la lista de clientes (mismos filtros y orden que GET /api/clients) con sus compras
// y su estado (habitual, en riesgo, perdida, nueva, ocasional o sin compras), calculado con la fecha de hoy en Madrid.
// Como la lista, no pagina en el servidor: la tabla de Clientes pagina en el navegador.
const getPurchases = async (req, res, next) => {
  const { sql, values } = purchasesQuery(req.query);
  try {
    const [rows] = await pool.query(sql, values);
    const today = madridToday();
    res.json(rows.map((row) => buildClientPurchases(row, today)));
  } catch (err) {
    next(err);
  }
};

// GET /api/clients/:id/profile: la ficha de una clienta (F7, tanda 2). El id es lo único que llega de la petición:
// si no es un entero positivo, 400 sin consultar nada; si no existe, 404. Todo el SQL es fijo (utils/clientProfile.js).
const getProfile = async (req, res, next) => {
  const parsed = profile.readClientId(req.params.id);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const { id } = parsed;
  try {
    const [[client]] = await pool.query(profile.CLIENT, [id]);
    if (!client) return res.status(404).json({ error: 'Not found' });
    const groupKeys = Object.keys(profile.PROFILE_GROUPS);
    const [[[summary]], [[sections]], [years], [tickets], [lines], [payments], ...groupRows] = await Promise.all([
      pool.query(profile.SUMMARY, [id]),
      pool.query(profile.SECTIONS, [id]),
      pool.query(profile.YEARS, [id]),
      pool.query(profile.TICKETS, [id]),
      pool.query(profile.LINES, [id]),
      pool.query(profile.PAYMENTS, [id]),
      ...groupKeys.map((key) => pool.query(profile.groupQuery(profile.PROFILE_GROUPS[key]), [id]))
    ]);
    const groups = Object.fromEntries(groupKeys.map((key, index) => [key, groupRows[index][0]]));
    const today = madridToday();
    res.json(profile.buildProfile({ today, cutoff: lostCutoff(today), client, summary, years, sections, groups, tickets, lines, payments }));
  } catch (err) {
    next(err);
  }
};

module.exports = { getOptions, getPurchases, getProfile };