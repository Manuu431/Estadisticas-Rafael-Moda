// Compras por cliente y ventas de clientes registrados frente a anónimos (tarea 3.3).
//
// Privacidad: solo salen las columnas que ya tiene la tabla clients (nombre, CP, ciudad, provincia) más importes
// y recuentos. La tabla no guarda teléfono, NIF, email ni domicilio, y aquí además se eligen las columnas una a una
// (nada de SELECT *), así que si algún día se añadiera una columna sensible no saldría sola por este endpoint.
//
// Seguridad: el SQL es texto fijo. Lo único que viene de la petición (provincia, ciudad, buscador…) pasa por
// buildConditions, que solo acepta columnas de una lista cerrada y manda los valores como parámetros `?`.
const { buildConditions } = require('./filters');
const { IS_SALE, SALE_TICKETS, IS_PURCHASE } = require('./salesRules');
const { clientStatus } = require('./clientStatus');

const toNumber = (value) => Number(value ?? 0);
const round2 = (value) => Math.round(value * 100) / 100;
const round4 = (value) => Math.round(value * 10000) / 10000;

// Por cliente, con las mismas reglas que el resto de estadísticas (salesRules.js):
//   tickets        tickets con una compra de verdad (prenda o arreglo); no cuentan los de solo devolución o descuento
//   total          importe neto sin cobros (payment): las devoluciones restan, como en la caja
//   first_purchase día de la primera compra de verdad (para saber si es nueva)
//   last_purchase  día de la última compra de verdad (una devolución no es una compra)
// El LEFT JOIN hace que un cliente sin compras siga saliendo, con NULL, que buildClientPurchases pasa a 0 / null.
const PURCHASES = `SELECT v.client_id,
         ${SALE_TICKETS} AS tickets,
         ROUND(SUM(v.amount), 2) AS total,
         MIN(CASE WHEN ${IS_PURCHASE} THEN v.sale_date END) AS first_purchase,
         MAX(CASE WHEN ${IS_PURCHASE} THEN v.sale_date END) AS last_purchase
  FROM v_sales v
  WHERE v.client_id IS NOT NULL AND ${IS_SALE}
  GROUP BY v.client_id`;

// Los filtros se aplican dentro de la subconsulta de clients: así sus columnas (`name`, `city`…) no se pueden
// confundir con las de las compras. El orden es el de la lista de clientes (orderBy.clients: nombre e id).
const purchasesQuery = (query) => {
  const { conditions, values } = buildConditions('clients', query);
  const filtered = conditions.length > 0 ? ` WHERE ${conditions.join(' AND ')}` : '';
  const sql = `SELECT c.id, c.name, c.postal_code, c.city, c.province, s.tickets, s.total, s.first_purchase, s.last_purchase
FROM (SELECT id, name, postal_code, city, province FROM clients${filtered}) c
LEFT JOIN (${PURCHASES}) s ON s.client_id = c.id
ORDER BY c.\`name\`, c.\`id\``;
  return { sql, values };
};

// `today` (YYYY-MM-DD, hora de Madrid) decide el estado: habitual, en riesgo, perdida… (utils/clientStatus.js).
const buildClientPurchases = (row, today) => {
  const tickets = toNumber(row.tickets);
  const total = toNumber(row.total);
  const firstPurchase = row.first_purchase ?? null;
  const lastPurchase = row.last_purchase ?? null;
  const { status, longAgo } = clientStatus({ tickets, firstPurchase, lastPurchase }, today);
  return {
    id: row.id,
    name: row.name,
    postal_code: row.postal_code,
    city: row.city,
    province: row.province,
    tickets,
    total,
    firstPurchase,
    lastPurchase,
    // Ticket medio = total / tickets, como en Comparativa. Sin tickets de compra no hay media (no se divide entre 0).
    averageTicket: tickets > 0 ? round2(total / tickets) : null,
    status,
    longAgo
  };
};

// Registrado = el ticket tiene client_id; anónimo = cliente contado (client_id NULL).
// Porcentaje anónimo en fracción (0,25 = 25 %), como el margen. Del importe solo se da si los dos grupos son
// positivos: con un grupo en negativo (solo devoluciones) saldría un porcentaje sin sentido (−100 %, 200 %).
const buildRegisteredVsAnonymous = (row) => {
  const registered = { amount: toNumber(row.registered_amount), tickets: toNumber(row.registered_tickets) };
  const anonymous = { amount: toNumber(row.anonymous_amount), tickets: toNumber(row.anonymous_tickets) };
  const amountTotal = registered.amount + anonymous.amount;
  const ticketTotal = registered.tickets + anonymous.tickets;
  const amountMakesSense = amountTotal > 0 && registered.amount >= 0 && anonymous.amount >= 0;
  return {
    registered,
    anonymous,
    anonymousShare: {
      amount: amountMakesSense ? round4(anonymous.amount / amountTotal) : null,
      tickets: ticketTotal > 0 ? round4(anonymous.tickets / ticketTotal) : null
    }
  };
};

module.exports = { purchasesQuery, buildClientPurchases, buildRegisteredVsAnonymous };
