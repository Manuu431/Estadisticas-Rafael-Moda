// Estado de una clienta según sus compras (F7, tanda 1). Función pura: se prueba sin base de datos.
//
// Decidido el 11/11/2026 con Manuel (el 13/11/2026, «en riesgo» pasó a empezar a los 8 meses en vez de a los 6):
//   habitual    3 compras o más y vino en los últimos 8 meses
//   riesgo      habitual que lleva de 8 a 12 meses sin venir (a estas aún vale la pena avisarlas)
//   perdida     habitual que lleva más de 12 meses; longAgo = más de 24 (se enseñan aparte)
//   nueva       menos de 3 compras y la primera en los últimos 12 meses
//   ocasional   menos de 3 compras y la primera hace más de 12 meses
//   sin-compras ninguna compra de verdad
// «Compra» es la de salesRules (prenda o arreglo; una devolución no lo es). Las fechas son textos YYYY-MM-DD.
const REGULAR_MIN_TICKETS = 3;
// Meses sin venir a partir de los que una habitual pasa a «en riesgo».
const RISK_MONTHS = 8;

const pad = (n, size = 2) => String(n).padStart(size, '0');

// El mismo día N meses antes; si ese día no existe (31 de agosto − 6 meses), el último día de ese mes.
const monthsBefore = (iso, months) => {
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7)) - 1 - months;
  const day = Number(iso.slice(8, 10));
  const target = new Date(Date.UTC(year, month, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  return `${pad(target.getUTCFullYear(), 4)}-${pad(target.getUTCMonth() + 1)}-${pad(Math.min(day, lastDay))}`;
};

const clientStatus = ({ tickets, firstPurchase, lastPurchase }, today) => {
  if (!(Number(tickets) > 0) || !lastPurchase || !firstPurchase) return { status: 'sin-compras', longAgo: false };
  if (Number(tickets) >= REGULAR_MIN_TICKETS) {
    if (lastPurchase >= monthsBefore(today, RISK_MONTHS)) return { status: 'habitual', longAgo: false };
    if (lastPurchase >= monthsBefore(today, 12)) return { status: 'riesgo', longAgo: false };
    return { status: 'perdida', longAgo: lastPurchase < monthsBefore(today, 24) };
  }
  return { status: firstPurchase >= monthsBefore(today, 12) ? 'nueva' : 'ocasional', longAgo: false };
};

module.exports = { REGULAR_MIN_TICKETS, RISK_MONTHS, monthsBefore, clientStatus };
