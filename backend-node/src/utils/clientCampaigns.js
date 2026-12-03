// Idea 9 (F7): clientas en campañas. GET /api/statistics/clients/campaigns. Las consultas y las cuentas, sin Express.
//
// Por cada edición de campaña (las de Planificación, sin las saltadas) que ya ha empezado: cuántas clientas registradas
// compraron durante ella y cuántas eran nuevas (su primera compra de siempre cae dentro de la edición).
//
// Privacidad: solo salen recuentos. La consulta de compras lee el id de la clienta (para agrupar) y el día; nada más.
// Seguridad: SQL fijo. El único `?` es hoy (en Madrid), que calcula el servidor: el endpoint no lee nada de la petición.
// Reglas: «compra» = un ticket con una prenda o un arreglo (IS_PURCHASE), la misma de la Lista, la ficha y el resto de la
// pestaña Estadísticas; un ticket de solo devolución no es una compra. Así «primera compra» es la «Clienta desde» de la Lista.
const { IS_PURCHASE } = require('./salesRules');
const { periodLabel } = require('./dates');

// Ediciones de campaña que ya han empezado, sin las saltadas (como el resto de pantallas fuera de Planificación).
const CAMPAIGN_EDITIONS = `SELECT p.id, t.name AS type_name, p.start_date, p.end_date
  FROM periods p
  JOIN period_types t ON t.id = p.period_type_id
  WHERE t.kind = 'campaign' AND p.skipped = 0 AND p.start_date <= ?`;

// Un día de compra por fila y clienta registrada.
const CLIENT_PURCHASE_DAYS = `SELECT v.client_id, v.sale_date AS date
  FROM v_sales v
  WHERE v.client_id IS NOT NULL AND ${IS_PURCHASE}
  GROUP BY v.client_id, v.sale_date`;

const isoDay = (value) => String(value).slice(0, 10);
const round4 = (value) => Math.round(value * 10000) / 10000;

const buildClientCampaigns = ({ today, editions, purchaseDays }) => {
  // Días de compra de cada clienta y el de su primera compra.
  const days = [];
  const first = new Map();
  for (const row of purchaseDays) {
    const date = isoDay(row.date);
    days.push({ client: row.client_id, date });
    if (!first.has(row.client_id) || date < first.get(row.client_id)) first.set(row.client_id, date);
  }
  // reduce y no Math.min(...): con decenas de miles de días, el spread puede pasarse del límite de argumentos.
  const firstDay = days.reduce((min, item) => (min === null || item.date < min ? item.date : min), null);
  const firstDataYear = firstDay === null ? null : Number(firstDay.slice(0, 4));

  const rows = editions
    .map((row) => ({ id: row.id, typeName: row.type_name, start: isoDay(row.start_date), end: isoDay(row.end_date) }))
    .filter((row) => row.start <= today)
    .map((row) => {
      // Una edición en curso cuenta hasta hoy.
      const until = row.end < today ? row.end : today;
      const buyers = new Set();
      const newBuyers = new Set();
      for (const item of days) {
        if (item.date < row.start || item.date > until) continue;
        buyers.add(item.client);
        if (first.get(item.client) >= row.start) newBuyers.add(item.client);
      }
      return {
        id: row.id,
        name: periodLabel(row.typeName, row.start, row.end),
        typeName: row.typeName,
        start: row.start,
        end: row.end,
        inProgress: row.end >= today,
        // En el primer año con datos todas cuentan como nuevas: no hay compras anteriores con las que comparar.
        firstDataYear: firstDataYear !== null && Number(row.start.slice(0, 4)) <= firstDataYear,
        clients: buyers.size,
        newClients: newBuyers.size,
        returning: buyers.size - newBuyers.size,
        newShare: buyers.size > 0 ? round4(newBuyers.size / buyers.size) : null
      };
    })
    .sort((a, b) => b.start.localeCompare(a.start) || a.name.localeCompare(b.name, 'es'));

  return { today, firstDataYear, editions: rows };
};

module.exports = { CAMPAIGN_EDITIONS, CLIENT_PURCHASE_DAYS, buildClientCampaigns };
