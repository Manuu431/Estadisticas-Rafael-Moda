// Ficha de una clienta (F7, tanda 2): GET /api/clients/:id/profile. Las consultas y las cuentas, sin Express.
//
// Privacidad: de la clienta solo salen nombre, CP, ciudad y provincia, elegidos uno a uno (la tabla no guarda teléfono,
// NIF, email ni domicilio, y aunque una consulta trajera otra columna, buildProfile no la copia).
//
// Seguridad: todo el SQL es texto fijo. Lo único que viene de la petición es el id, que readClientId deja pasar solo si
// es un entero positivo y que va siempre como parámetro `?`. Las columnas de los rankings salen de una lista cerrada.
//
// Reglas: las de siempre (utils/salesRules.js), así que «Compras», «Total» y «Última compra» cuadran con la lista.
const { IS_SALE, IS_PRODUCT, IS_SOLD_ITEM, IS_RETURN, IS_PURCHASE, SOLD_UNITS, SALE_TICKETS, HAS_HAPPENED, SIZE_NAME, COLOR_NAME } = require('./salesRules');
const { clientStatus } = require('./clientStatus');
const { paymentsByTicket, cashedOf } = require('./cash');

const MAX_INT = 2147483647; // clients.id es INT
const TOP = 5;

const cents = (value) => Math.round(Number(value ?? 0) * 100);
// `|| 0` quita el −0, que no es igual a 0 para Object.is.
const euros = (value) => value / 100 || 0;
const money = (value) => euros(cents(value));
const count = (value) => Number(value ?? 0) || 0;

// Solo dígitos, sin ceros delante, sin espacios ni signos: «07», « 7» o «1e3» no son un id.
const readClientId = (value) => {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value)) return { error: 'Invalid client id' };
  const id = Number(value);
  return id <= MAX_INT ? { id } : { error: 'Invalid client id' };
};

const CLIENT = 'SELECT id, name, postal_code, city, province FROM clients WHERE id = ?';

const BY_CLIENT = `v.client_id = ? AND ${IS_SALE}`;

// Mismas cuentas que la lista (utils/clientSales.js) más prendas y devoluciones.
const SUMMARY = `SELECT ${SALE_TICKETS} AS tickets,
         ROUND(COALESCE(SUM(v.amount), 0), 2) AS total,
         ${SOLD_UNITS} AS units,
         MIN(CASE WHEN ${IS_PURCHASE} THEN v.sale_date END) AS first_purchase,
         MAX(CASE WHEN ${IS_PURCHASE} THEN v.sale_date END) AS last_purchase,
         ROUND(COALESCE(SUM(CASE WHEN ${IS_RETURN} THEN v.amount END), 0), 2) AS returned_amount,
         COALESCE(SUM(CASE WHEN ${IS_RETURN} THEN v.units END), 0) AS returned_units
  FROM v_sales v WHERE ${BY_CLIENT}`;

const SECTIONS = `SELECT ROUND(COALESCE(SUM(CASE WHEN v.section = 'mujer' THEN v.amount END), 0), 2) AS mujer,
         ROUND(COALESCE(SUM(CASE WHEN v.section = 'hombre' THEN v.amount END), 0), 2) AS hombre,
         ROUND(COALESCE(SUM(CASE WHEN v.section = 'unisex' THEN v.amount END), 0), 2) AS unisex
  FROM v_sales v WHERE ${BY_CLIENT}`;

const YEARS = `SELECT YEAR(v.sale_date) AS year, ROUND(SUM(v.amount), 2) AS total, ${SALE_TICKETS} AS tickets
  FROM v_sales v WHERE ${BY_CLIENT}
  GROUP BY YEAR(v.sale_date)`;

// Lo que compra. Marca y familia: prendas, importe neto y ordenadas por importe (en qué gasta más).
// Talla y color: lo que salió por la puerta, ordenadas por prendas (qué talla se lleva). Como los desgloses de Comparativa.
const PROFILE_GROUPS = {
  brand: { column: 'v.brand', only: IS_PRODUCT, by: 'total' },
  family: { column: 'v.family', only: IS_PRODUCT, by: 'total' },
  size: { column: SIZE_NAME, only: IS_SOLD_ITEM, by: 'units' },
  color: { column: COLOR_NAME, only: IS_SOLD_ITEM, by: 'units' }
};

const groupQuery = ({ column, only }) => `SELECT ${column} AS name, ROUND(SUM(v.amount), 2) AS total, ${SOLD_UNITS} AS units
  FROM v_sales v WHERE v.client_id = ? AND ${only}
  GROUP BY ${column}`;

// Todos sus tickets, del más reciente al más antiguo. Tickets, lines and payments read `tickets` directly, so they
// carry the v_sales rule by hand: a sale whose time has not come yet does not show (HAS_HAPPENED).
const TICKETS = `SELECT t.id, DATE(t.sold_at) AS date, t.source_code AS number, t.total, t.pending
  FROM tickets t WHERE t.client_id = ? AND ${HAS_HAPPENED}
  ORDER BY t.sold_at DESC, t.id DESC`;

// Las líneas de esos tickets, sin los cobros de apartados (no son venta): así suman el total del ticket.
// Familia y sección van para los filtros de la lista de tickets.
const LINES = `SELECT l.ticket_id, p.name, b.name AS brand, f.name AS family, p.section, l.size, l.color, l.units, l.amount, f.kind
  FROM sale_lines l
  JOIN tickets t ON t.id = l.ticket_id
  JOIN products p ON p.id = l.product_id
  JOIN brands b ON b.id = p.brand_id
  JOIN families f ON f.id = p.family_id
  WHERE t.client_id = ? AND ${HAS_HAPPENED} AND f.kind <> 'payment'
  ORDER BY l.ticket_id, l.source_line, l.id`;

// Los pagos de esos tickets (F9: a cuenta, resto contado, tarjeta…), como en los pendientes de Cobros.
const PAYMENTS = `SELECT p.ticket_id, p.paid_on AS date, p.method, p.amount
  FROM payments p
  JOIN tickets t ON t.id = p.ticket_id
  WHERE t.client_id = ? AND ${HAS_HAPPENED}
  ORDER BY p.ticket_id, p.paid_on, p.id`;

// Un año por fila desde el de la primera compra hasta el de hoy; los años sin nada, a 0 (un hueco también dice algo).
const fillYears = (rows, today) => {
  if (rows.length === 0) return [];
  const byYear = new Map(rows.map((row) => [Number(row.year), row]));
  const first = Math.min(...byYear.keys());
  const last = Math.max(Number(today.slice(0, 4)), ...byYear.keys());
  const years = [];
  for (let year = last; year >= first; year -= 1) {
    const row = byYear.get(year);
    years.push({ year, total: row ? money(row.total) : 0, tickets: row ? count(row.tickets) : 0 });
  }
  return years;
};

// Las TOP primeras por importe o por prendas; a igualdad, por nombre. Por prendas, una fila sin prendas vendidas
// (solo una devolución) no es «la talla que más compra».
const topGroup = (rows, by) => rows
  .map((row) => ({ name: row.name, total: money(row.total), units: count(row.units) }))
  .filter((row) => by !== 'units' || row.units > 0)
  .sort((a, b) => b[by] - a[by] || a.name.localeCompare(b.name, 'es'))
  .slice(0, TOP);

const textOrNull = (value) => (typeof value === 'string' && value.trim() !== '' ? value : null);

// Pendiente de cobro: menos de 0 es pagado de más, no deuda. Lo de antes de `cutoff` (dos años) se da por perdido,
// como en Cobros: no suma en el total y se cuenta aparte.
const buildProfile = ({ today, cutoff, client, summary, years, sections, groups, tickets, lines, payments = [] }) => {
  const tickets_ = count(summary.tickets);
  const total = money(summary.total);
  const firstPurchase = summary.first_purchase ?? null;
  const lastPurchase = summary.last_purchase ?? null;
  const { status, longAgo } = clientStatus({ tickets: tickets_, firstPurchase, lastPurchase }, today);

  const itemsOf = new Map(tickets.map((row) => [row.id, []]));
  for (const line of lines) {
    itemsOf.get(line.ticket_id)?.push({
      name: line.name,
      brand: textOrNull(line.brand),
      family: textOrNull(line.family),
      section: textOrNull(line.section),
      size: textOrNull(line.size),
      color: textOrNull(line.color),
      units: count(line.units),
      amount: money(line.amount),
      kind: line.kind
    });
  }

  const paymentsOf = paymentsByTicket(tickets, payments);
  const pending = { total: 0, tickets: 0, lostTotal: 0, lostCount: 0 };
  const ticketRows = tickets.map((row) => {
    const owed = Math.max(0, cents(row.pending));
    const lost = owed > 0 && row.date < cutoff;
    if (owed > 0 && lost) { pending.lostTotal += owed; pending.lostCount += 1; }
    if (owed > 0 && !lost) { pending.total += owed; pending.tickets += 1; }
    const ticketPayments = paymentsOf.get(row.id);
    return {
      id: row.id,
      date: row.date,
      number: row.number,
      total: money(row.total),
      cashed: cashedOf(ticketPayments),
      pending: euros(owed),
      lost,
      items: itemsOf.get(row.id),
      payments: ticketPayments
    };
  });

  return {
    client: { id: client.id, name: client.name, postal_code: client.postal_code ?? null, city: client.city ?? null, province: client.province ?? null },
    status,
    longAgo,
    summary: {
      tickets: tickets_,
      total,
      // Ticket medio = total / compras, como en la lista. Sin compras no hay media.
      averageTicket: tickets_ > 0 ? euros(Math.round(cents(total) / tickets_)) : null,
      units: count(summary.units),
      firstPurchase,
      lastPurchase,
      // Las devoluciones llegan en negativo y se dan en positivo, como en /summary.
      returns: { amount: euros(-cents(summary.returned_amount)), units: -count(summary.returned_units) || 0 }
    },
    years: fillYears(years, today),
    sections: { mujer: money(sections.mujer), hombre: money(sections.hombre), unisex: money(sections.unisex) },
    favourites: Object.fromEntries(Object.entries(PROFILE_GROUPS).map(([key, group]) => [key, topGroup(groups[key] ?? [], group.by)])),
    pending: { total: euros(pending.total), tickets: pending.tickets, lostTotal: euros(pending.lostTotal), lostCount: pending.lostCount },
    tickets: ticketRows
  };
};

module.exports = { readClientId, CLIENT, SUMMARY, SECTIONS, YEARS, TICKETS, LINES, PAYMENTS, PROFILE_GROUPS, groupQuery, fillYears, topGroup, buildProfile };
