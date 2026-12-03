// Cobros y pendientes de cobro (F9): todo lo que no es SQL, sin base de datos, para probarlo en milisegundos.
//
// - Qué forma de pago es dinero lo decide utils/cashRules.js (una sola lista).
// - Las sumas se hacen en céntimos enteros: con euros en coma flotante 0,1 + 0,2 no da 0,3.
// - Las fechas son textos YYYY-MM-DD (la conexión usa dateStrings) y se cuentan en UTC, donde todos los días
//   tienen 24 h: así un cambio de hora no mueve ni un día.
const { classifyMethod, methodName, REFUND_WHEN_NEGATIVE } = require('./cashRules');

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;
// /cash rellena un objeto por día: el tope evita que un rango absurdo (año 1 a 9999) tumbe el servidor.
// 30 años: desde 2011 cabe de sobra.
const MAX_DAYS = 366 * 30;

const toUtc = (iso) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
const fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
const isRealDate = (value) => typeof value === 'string' && ISO_DATE.test(value) && fromUtc(toUtc(value)) === value;

const cents = (value) => Math.round(Number(value ?? 0) * 100);
// `|| 0` quita el −0, que JSON enseña como 0 pero que no es igual a 0 para Object.is.
const euros = (value) => value / 100 || 0;

const readCashRange = (query) => {
  const { from, to } = query;
  if (!isRealDate(from) || !isRealDate(to)) return { error: 'Missing or invalid from/to, expected YYYY-MM-DD' };
  if (from > to) return { error: 'from must not be after to' };
  if ((toUtc(to) - toUtc(from)) / DAY_MS + 1 > MAX_DAYS) return { error: 'Range too long' };
  return { from, to };
};

const listDays = (from, to) => {
  const days = [];
  for (let ms = toUtc(from); ms <= toUtc(to); ms += DAY_MS) days.push(fromUtc(ms));
  return days;
};

const emptyDay = () => ({ sold: 0, cashed: 0, cash: 0, card: 0, bizum: 0, cheques: 0, other: 0, returned: 0, vouchers: 0 });

// GET /api/statistics/cash. `sold` son las ventas por día (las mismas reglas que /summary) y `payments`, los pagos
// agrupados por día y forma. Cobrado = solo las formas de dinero; Devuelto se da en positivo (como las devoluciones
// de /summary); Neto = cobrado − devuelto, que es lo que la tienda apunta como caja del día; Vales = la suma, con su
// signo, de lo que se movió sin dinero (vales de la tienda). Diferencia = neto − vendido: una devolución baja a la vez
// las ventas y la caja, así que no es una diferencia. Los días sin nada salen con ceros, para que la tabla tenga todos
// los días del periodo.
const dayView = (day) => ({
  sold: euros(day.sold),
  cashed: euros(day.cashed),
  returned: euros(day.returned),
  net: euros(day.cashed - day.returned),
  difference: euros(day.cashed - day.returned - day.sold),
  cash: euros(day.cash),
  card: euros(day.card),
  bizum: euros(day.bizum),
  cheques: euros(day.cheques),
  other: euros(day.other)
});

const buildCash = ({ from, to, sold, payments }) => {
  const byDay = new Map(listDays(from, to).map((date) => [date, emptyDay()]));
  for (const row of sold) {
    const day = byDay.get(row.date);
    if (day) day.sold += cents(row.total);
  }
  for (const row of payments) {
    const day = byDay.get(row.date);
    if (!day) continue;
    const amount = cents(row.amount);
    const method = Number(row.method);
    const { kind, split } = classifyMethod(method);
    if (kind === 'money' && amount < 0 && REFUND_WHEN_NEGATIVE.includes(method)) {
      day.returned -= amount;
    } else if (kind === 'money') {
      day.cashed += amount;
      day[split] += amount;
    } else if (kind === 'returned') {
      day.returned -= amount;
    } else if (kind === 'notMoney') {
      day.vouchers += amount;
    }
  }
  const totals = emptyDay();
  const days = [];
  for (const [date, day] of byDay) {
    for (const key of Object.keys(totals)) totals[key] += day[key];
    days.push({ date, ...dayView(day) });
  }
  return { from, to, totals: { ...dayView(totals), vouchers: euros(totals.vouchers) }, days };
};

// --- Pendientes de cobro ---------------------------------------------------------------------------

// «Hoy» es el de la tienda (Madrid), no el del reloj UTC: a las 00:30 del 1 de agosto ya es 1 de agosto.
const madridToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

// Decisión de la tienda (11/11/2026): lo que se debe desde hace más de dos años se da por perdido. Corte = el mismo día de hace
// dos años (el 29 de febrero pasa al 28); una venta de ese día o posterior sigue viva.
const LOST_AFTER_YEARS = 2;
const lostCutoff = (today) => {
  const year = String(Number(today.slice(0, 4)) - LOST_AFTER_YEARS).padStart(4, '0');
  const candidate = `${year}${today.slice(4)}`;
  return isRealDate(candidate) ? candidate : `${year}-02-28`;
};

const daysSince = (date, today) => Math.round((toUtc(today) - toUtc(date)) / DAY_MS);

const readAll = (value) => {
  if (value === undefined || value === '0') return { all: false };
  if (value === '1') return { all: true };
  return { error: 'all must be 0 or 1' };
};

// Lo que debe cada persona: solo lo que no está perdido, de más a menos. Las ventas sin clienta registrada no son de
// una misma persona, pero se juntan en una fila (client null) al final para que la suma de la lista sea el total.
const byClient = (tickets) => {
  const groups = new Map();
  for (const row of tickets) {
    const key = row.clientId ?? null;
    const group = groups.get(key) ?? { client: key === null ? null : row.client ?? null, tickets: 0, pending: 0 };
    group.tickets += 1;
    group.pending += cents(row.pending);
    groups.set(key, group);
  }
  return [...groups.values()]
    .sort((a, b) => (a.client === null) - (b.client === null) || b.pending - a.pending)
    .map((group) => ({ client: group.client, tickets: group.tickets, pending: euros(group.pending) }));
};

// GET /api/statistics/pending. `tickets`, `payments` e `items` ya vienen filtrados por el SQL (pending > 0 y, sin all,
// sin los perdidos). `totals.live` es lo que se debe (sin los perdidos) y `lost`/`lostCount`, lo perdido. «Cobrado» de
// un ticket = la suma de sus pagos con cualquier forma (también un vale): es lo que ya está pagado. `items` son las
// prendas del ticket. Solo salen las columnas del contrato, una a una: aunque la consulta trajera otra, no se cuela.
// Los pagos de cada ticket (fecha, nombre de la forma e importe) y lo cobrado = su suma con cualquier forma. Lo usan los
// pendientes de Cobros y la ficha de clienta, así que los dos enseñan lo mismo. Un pago de un ticket que no está en la
// lista no se cuela.
const paymentsByTicket = (tickets, payments = []) => {
  const paymentsOf = new Map(tickets.map((row) => [row.id, []]));
  for (const row of payments) {
    paymentsOf.get(row.ticket_id)?.push({ date: row.date, method: methodName(Number(row.method)), amount: euros(cents(row.amount)) });
  }
  return paymentsOf;
};
const cashedOf = (ticketPayments) => euros(ticketPayments.reduce((sum, payment) => sum + cents(payment.amount), 0));

const buildPending = ({ today, cutoff, totals, tickets, payments, items = [] }) => {
  const paymentsOf = paymentsByTicket(tickets, payments);
  const itemsOf = new Map(tickets.map((row) => [row.id, []]));
  for (const row of items) {
    itemsOf.get(row.ticket_id)?.push({
      name: row.name, size: row.size ?? null, color: row.color ?? null, units: Number(row.units), amount: euros(cents(row.amount))
    });
  }
  const isLost = (row) => row.date < cutoff;
  return {
    total: euros(cents(totals.live)),
    lostTotal: euros(cents(totals.lost)),
    lostCount: Number(totals.lostCount ?? 0),
    clients: byClient(tickets.filter((row) => !isLost(row))),
    tickets: tickets.map((row) => {
      const ticketPayments = paymentsOf.get(row.id);
      return {
        id: row.id,
        date: row.date,
        number: row.number,
        client: row.client ?? null,
        total: euros(cents(row.total)),
        cashed: cashedOf(ticketPayments),
        pending: euros(cents(row.pending)),
        daysSince: daysSince(row.date, today),
        lost: isLost(row),
        items: itemsOf.get(row.id),
        payments: ticketPayments
      };
    })
  };
};

module.exports = { MAX_DAYS, readCashRange, listDays, buildCash, madridToday, lostCutoff, daysSince, readAll, paymentsByTicket, cashedOf, buildPending };
