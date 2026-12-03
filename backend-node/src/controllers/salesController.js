const pool = require('../config/db');
const { sortSizes } = require('../utils/sizes');
const { buildConditions, pageParams } = require('../utils/filters');
const { IS_SALE, SOLD_UNITS, MARGIN_SUMS, buildListSummary } = require('../utils/salesRules');
const { readDayPart, dayPartSql } = require('../utils/dayPartRules');

// La lista enseña todas las líneas (también los cobros, para poder buscarlos), pero los totales siguen
// las reglas de utils/salesRules.js: el cobro no suma venta y las prendas no cuentan devoluciones.
const SALE_AMOUNT = `COALESCE(SUM(CASE WHEN ${IS_SALE} THEN v.amount END), 0)`;

const names = ([rows]) => rows.map((row) => row.name);

const getOptions = async (req, res, next) => {
  try {
    const [brands, families, colors, sizes] = await Promise.all([
      pool.query('SELECT name FROM brands ORDER BY name'),
      pool.query('SELECT name FROM families ORDER BY name'),
      // El color es de cada línea vendida, no del producto. Talla y color pueden faltar (NULL) en los datos de la caja:
      // se quitan aquí para que el desplegable no tenga una opción vacía y sortSizes no reciba null.
      pool.query("SELECT DISTINCT color AS name FROM sale_lines WHERE color IS NOT NULL AND color <> '' ORDER BY color"),
      pool.query("SELECT DISTINCT size AS name FROM sale_lines WHERE size IS NOT NULL AND size <> ''")
    ]);
    res.json({ brands: names(brands), families: names(families), colors: names(colors), sizes: sortSizes(names(sizes)) });
  } catch (err) {
    next(err);
  }
};

const listSales = async (req, res, next) => {
  const part = readDayPart(req.query.dayPart);
  if (part.error) return res.status(400).json({ error: part.error });
  const { conditions, values } = buildConditions('sales', req.query);
  // Franja (F10): fragmento fijo de utils/dayPartRules.js, sin valores de la petición.
  if (part.dayPart) conditions.push(dayPartSql(part.dayPart));
  const where = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  const { limit, offset } = pageParams(req.query);
  try {
    const [[rows], [[summary]]] = await Promise.all([
      pool.query(`SELECT v.* FROM v_sales v${where} ORDER BY sold_at DESC, id DESC LIMIT ? OFFSET ?`, [...values, limit, offset]),
      pool.query(
        `SELECT COUNT(*) AS line_count, ${SOLD_UNITS} AS units, ${SALE_AMOUNT} AS amount,
                COALESCE(SUM(CASE WHEN ${IS_SALE} THEN v.profit END), 0) AS profit,
                ${MARGIN_SUMS}
         FROM v_sales v${where}`,
        values
      )
    ]);
    const days = {};
    if (rows.length > 0) {
      const [dayRows] = await pool.query(
        `SELECT sale_date, ROUND(${SALE_AMOUNT}, 2) AS amount FROM v_sales v${where ? `${where} AND` : ' WHERE'} sold_at >= ? AND sold_at < DATE_ADD(?, INTERVAL 1 DAY) GROUP BY sale_date`,
        [...values, rows[rows.length - 1].sale_date, rows[0].sale_date]
      );
      for (const day of dayRows) days[day.sale_date] = Number(day.amount);
    }
    res.json({
      rows,
      // Mismo WHERE (y mismos valores) que la lista: el margen respeta todos los filtros de Ventas.
      summary: buildListSummary(summary),
      days
    });
  } catch (err) {
    next(err);
  }
};

module.exports = { getOptions, listSales };