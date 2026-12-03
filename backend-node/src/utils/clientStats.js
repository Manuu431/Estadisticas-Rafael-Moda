// Estadísticas de clientas (F7, tanda 3): GET /api/statistics/clients/overview. Las consultas y las cuentas, sin Express.
//
// Privacidad: aquí no sale ningún nombre ni dato de contacto, solo recuentos e importes de grupos de clientas. Las consultas
// solo leen el id de la clienta (para agrupar), el día, el importe y si el ticket es una compra.
//
// Seguridad: el SQL es texto fijo, sin parámetros: el endpoint no lee nada de la petición.
//
// Reglas: las de siempre (utils/salesRules.js y utils/clientStatus.js). Por clienta, «compras» = tickets con una compra de
// verdad (prenda o arreglo), «total» = la suma neta de sus tickets sin cobros, «primera / última compra» = el día de su primera
// y su última compra. Así las cifras cuadran con la Lista (/api/clients/purchases), «Se pierden» y la ficha.
const { IS_SALE, IS_PURCHASE } = require('./salesRules');
const { clientStatus, monthsBefore } = require('./clientStatus');

// Un ticket por fila, de las clientas registradas. El importe es neto y sin cobros (IS_SALE), como el total de la Lista.
const CLIENT_TICKETS = `SELECT v.client_id, v.ticket_id, MIN(v.sale_date) AS date, ROUND(SUM(v.amount), 2) AS amount,
         MAX(CASE WHEN ${IS_PURCHASE} THEN 1 ELSE 0 END) AS purchase
  FROM v_sales v
  WHERE v.client_id IS NOT NULL AND ${IS_SALE}
  GROUP BY v.client_id, v.ticket_id`;

// Lo vendido sin clienta registrada (cliente contado), por día.
const ANONYMOUS_DAYS = `SELECT v.sale_date AS date, ROUND(SUM(v.amount), 2) AS amount
  FROM v_sales v
  WHERE v.client_id IS NULL AND ${IS_SALE}
  GROUP BY v.sale_date`;

// Grupos de frecuencia por número de compras. «3 o más» es la regla de habitual (clientStatus.REGULAR_MIN_TICKETS).
const FREQUENCY_GROUPS = [
  { key: '1', min: 1, max: 1 },
  { key: '2', min: 2, max: 2 },
  { key: '3-5', min: 3, max: 5 },
  { key: '6-10', min: 6, max: 10 },
  { key: '11-15', min: 11, max: 15 },
  { key: '16-20', min: 16, max: 20 },
  { key: '21+', min: 21, max: null }
];

// Las perdidas de hace más de dos años van en su propia fila, como en «Se pierden».
const STATUS_ORDER = ['habitual', 'riesgo', 'perdida', 'perdida-antigua', 'nueva', 'ocasional'];

const DAY_MS = 24 * 60 * 60 * 1000;
const cents = (value) => Math.round(Number(value ?? 0) * 100);
// `|| 0` quita el −0, que no es igual a 0 para Object.is.
const euros = (value) => value / 100 || 0;
const round4 = (value) => Math.round(value * 10000) / 10000;
const yearOf = (iso) => Number(iso.slice(0, 4));
const days = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

const median = (values) => {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
};

// Fracción de `part` sobre `total`; sin un total positivo no tiene sentido (null, nunca 0).
const share = (part, total) => (total > 0 ? round4(part / total) : null);

// Agrupa los tickets por clienta: compras, total, días de compra (distintos) e importe por día.
const groupClients = (tickets) => {
  const byClient = new Map();
  for (const row of tickets) {
    const id = row.client_id;
    if (!byClient.has(id)) byClient.set(id, { purchases: 0, total: 0, days: new Set(), tickets: [] });
    const client = byClient.get(id);
    const amount = cents(row.amount);
    const date = String(row.date).slice(0, 10);
    client.total += amount;
    client.tickets.push({ date, amount });
    if (Number(row.purchase) === 1) {
      client.purchases += 1;
      client.days.add(date);
    }
  }
  for (const client of byClient.values()) {
    client.purchaseDays = [...client.days].sort();
    client.first = client.purchaseDays[0] ?? null;
    client.last = client.purchaseDays.at(-1) ?? null;
  }
  return byClient;
};

// Parte del 10 % / 20 % que más compra. El número de clientas se redondea hacia arriba: con 9 clientas, el 10 % es 1.
const topShare = (totals, fraction, total) => {
  const count = Math.ceil(totals.length * fraction);
  const amount = totals.slice(0, count).reduce((sum, value) => sum + value, 0);
  return { clients: count, amount: euros(amount), share: share(amount, total) };
};

// Concentración en una ventana de días (from incluido; sin from, desde siempre). Cuenta las clientas que compraron en ella.
const concentration = (clients, anonymousDays, from, today) => {
  const inWindow = (date) => (!from || date >= from) && date <= today;
  const totals = [];
  let registered = 0;
  for (const client of clients.values()) {
    const amount = client.tickets.filter((ticket) => inWindow(ticket.date)).reduce((sum, ticket) => sum + ticket.amount, 0);
    registered += amount;
    if (client.purchaseDays.some(inWindow)) totals.push(amount);
  }
  totals.sort((a, b) => b - a);
  const total = totals.reduce((sum, value) => sum + value, 0);
  const anonymous = anonymousDays.filter((day) => inWindow(day.date)).reduce((sum, day) => sum + day.amount, 0);
  const anonymousMakesSense = registered >= 0 && anonymous >= 0;
  return {
    clients: totals.length,
    amount: euros(total),
    top10: topShare(totals, 0.1, total),
    top20: topShare(totals, 0.2, total),
    anonymousShare: anonymousMakesSense ? share(anonymous, registered + anonymous) : null
  };
};

const buildClientStats = ({ today, tickets, anonymousDays: anonymousRows }) => {
  const clients = groupClients(tickets);
  const anonymousDays = anonymousRows.map((row) => ({ date: String(row.date).slice(0, 10), amount: cents(row.amount) }));
  const currentYear = yearOf(today);
  const yearAgo = monthsBefore(today, 12);
  const buyers = [...clients.values()].filter((client) => client.purchases > 0);

  const allDates = [...tickets.map((row) => String(row.date).slice(0, 10)), ...anonymousDays.map((day) => day.date)];
  const firstDataYear = allDates.length > 0 ? Math.min(...allDates.map(yearOf)) : null;
  const yearRange = firstDataYear === null ? [] : Array.from({ length: currentYear - firstDataYear + 1 }, (_, i) => firstDataYear + i);

  // Por año y, dentro de cada año, por mes: clientas que compraron, cuántas eran nuevas (primera compra en ese periodo) y lo
  // que compró cada grupo. La misma cuenta para años ('2026') y meses ('2026-02'), así los meses suman lo mismo que su año.
  const periodTotals = (keys, keyLength) => {
    const rows = new Map(keys.map((key) => [key, { buyers: new Set(), newBuyers: new Set(), registered: 0, newAmount: 0, anonymous: 0 }]));
    const keyOf = (date) => date.slice(0, keyLength);
    for (const [id, client] of clients) {
      const firstKey = client.first ? keyOf(client.first) : null;
      for (const ticket of client.tickets) {
        const row = rows.get(keyOf(ticket.date));
        if (!row) continue;
        row.registered += ticket.amount;
        if (keyOf(ticket.date) === firstKey) row.newAmount += ticket.amount;
      }
      for (const day of client.purchaseDays) {
        const row = rows.get(keyOf(day));
        if (!row) continue;
        row.buyers.add(id);
        if (keyOf(day) === firstKey) row.newBuyers.add(id);
      }
    }
    for (const day of anonymousDays) {
      const row = rows.get(keyOf(day.date));
      if (row) row.anonymous += day.amount;
    }
    return (key) => {
      const row = rows.get(key);
      return {
        clients: row.buyers.size,
        newClients: row.newBuyers.size,
        returning: row.buyers.size - row.newBuyers.size,
        amount: euros(row.registered + row.anonymous),
        registeredAmount: euros(row.registered),
        newAmount: euros(row.newAmount),
        returningAmount: euros(row.registered - row.newAmount),
        anonymousAmount: euros(row.anonymous)
      };
    };
  };
  const currentMonth = today.slice(0, 7);
  const monthKeys = yearRange.flatMap((year) => Array.from({ length: 12 }, (_, i) => `${year}-${String(i + 1).padStart(2, '0')}`))
    .filter((key) => key <= currentMonth);
  const yearTotals = periodTotals(yearRange.map(String), 4);
  const monthTotals = periodTotals(monthKeys, 7);
  const yearRows = yearRange.map((year) => ({
    year,
    ...yearTotals(String(year)),
    partial: year === currentYear,
    firstDataYear: year === firstDataYear,
    months: monthKeys.filter((key) => key.startsWith(`${year}-`)).map((month) => ({ month, ...monthTotals(month), partial: month === currentMonth }))
  }));

  // Frecuencia: grupos por número de compras y días entre visitas (días de compra distintos).
  const groups = FREQUENCY_GROUPS.map((group) => ({ ...group, clients: 0, amount: 0 }));
  const gaps = [];
  const firstGaps = [];
  for (const client of buyers) {
    const group = groups.find((item) => client.purchases >= item.min && (item.max === null || client.purchases <= item.max));
    group.clients += 1;
    group.amount += client.total;
    for (let i = 1; i < client.purchaseDays.length; i += 1) gaps.push(days(client.purchaseDays[i - 1], client.purchaseDays[i]));
    // La primera compra del primer año con datos puede no ser la primera de verdad (no hay datos de antes).
    if (client.purchaseDays.length > 1 && yearOf(client.first) !== firstDataYear) firstGaps.push(days(client.purchaseDays[0], client.purchaseDays[1]));
  }
  const frequencyAmount = groups.reduce((sum, group) => sum + group.amount, 0);
  const roundDays = (value) => (value === null ? null : Math.round(value));

  // Estado: el de la Lista, con lo gastado en los últimos 12 meses y desde siempre.
  const statuses = new Map(STATUS_ORDER.map((key) => [key, { key, clients: 0, amountLast12: 0, amountAll: 0 }]));
  for (const client of buyers) {
    const { status, longAgo } = clientStatus({ tickets: client.purchases, firstPurchase: client.first, lastPurchase: client.last }, today);
    const row = statuses.get(status === 'perdida' && longAgo ? 'perdida-antigua' : status);
    row.clients += 1;
    row.amountAll += client.total;
    row.amountLast12 += client.tickets.filter((ticket) => ticket.date >= yearAgo && ticket.date <= today).reduce((sum, ticket) => sum + ticket.amount, 0);
  }

  // Cohortes: por año de la primera compra, cuántas volvieron otro día y cuántas compraron en los últimos 12 meses.
  const cohorts = new Map(yearRange.map((year) => [year, { year, clients: 0, returned: 0, active: 0, firstDataYear: year === firstDataYear }]));
  for (const client of buyers) {
    const cohort = cohorts.get(yearOf(client.first));
    if (!cohort) continue;
    cohort.clients += 1;
    if (client.purchaseDays.length > 1) cohort.returned += 1;
    if (client.last >= yearAgo) cohort.active += 1;
  }

  const last12 = concentration(clients, anonymousDays, yearAgo, today);
  return {
    today,
    summary: {
      clients: buyers.length,
      active: buyers.filter((client) => client.last >= yearAgo).length,
      newThisYear: buyers.filter((client) => yearOf(client.first) === currentYear).length,
      year: currentYear,
      anonymousShareLast12: last12.anonymousShare
    },
    years: yearRows,
    frequency: {
      groups: groups.map((group) => ({ ...group, amount: euros(group.amount) })),
      clients: buyers.length,
      amount: euros(frequencyAmount),
      gaps: gaps.length,
      medianGapDays: roundDays(median(gaps)),
      medianFirstGapDays: roundDays(median(firstGaps))
    },
    concentration: { last12, all: concentration(clients, anonymousDays, null, today) },
    statuses: [...statuses.values()].map((row) => ({ ...row, amountLast12: euros(row.amountLast12), amountAll: euros(row.amountAll) })),
    cohorts: [...cohorts.values()]
  };
};

module.exports = { CLIENT_TICKETS, ANONYMOUS_DAYS, FREQUENCY_GROUPS, STATUS_ORDER, median, buildClientStats };
