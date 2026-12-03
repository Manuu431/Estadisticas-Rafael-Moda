// Idea 8 (F7): qué compran las clientas registradas frente a las ventas sin clienta (anónimas).
// GET /api/statistics/clients/groups. Las consultas y las cuentas, sin Express.
//
// Privacidad: las consultas no leen ni el id ni el nombre de nadie; solo si el ticket tiene clienta (sí / no).
// Seguridad: SQL fijo. Los dos `?` son las fechas de la ventana, que calcula el servidor (hoy en Madrid), no la petición.
// Reglas: las de utils/salesRules.js. Totales y secciones = todo lo que es venta (sin cobros), neto: las devoluciones restan y
// salen además aparte. Tickets = los que tienen una compra de verdad (prenda o arreglo). Familias = solo prendas, como los
// rankings de marca y familia. Ventanas: «últimos 12 meses» (del mismo día de hace 12 meses a hoy) y «desde siempre», las
// mismas que la tarjeta Concentración de esta pestaña.
const { IS_SALE, IS_RETURN, IS_PRODUCT, SOLD_UNITS, SALE_TICKETS } = require('./salesRules');
const { monthsBefore } = require('./clientStatus');

// La ventana va en cada fila (recent = 1 si es de los últimos 12 meses); «desde siempre» suma las dos.
const GROUP_COLUMNS = '(v.client_id IS NOT NULL) AS registered, (v.sale_date >= ?) AS recent';
// GROUP BY por los alias: así la ventana no se repite (ni su `?`). Ningún alias coincide con una columna de v_sales.
const GROUP_BY = 'registered, recent';

// Por grupo y ventana: tickets de compra, importe neto, prendas y lo devuelto.
const GROUP_TOTALS = `SELECT ${GROUP_COLUMNS}, ${SALE_TICKETS} AS tickets, ROUND(SUM(v.amount), 2) AS amount,
         ${SOLD_UNITS} AS units, ROUND(COALESCE(SUM(CASE WHEN ${IS_RETURN} THEN v.amount END), 0), 2) AS returned_amount
  FROM v_sales v
  WHERE ${IS_SALE} AND v.sale_date <= ?
  GROUP BY ${GROUP_BY}`;

// Por grupo, ventana, familia y sección: el importe neto. `product` separa las prendas (familias) del resto (arreglos y
// descuentos sueltos, que sí cuentan en las secciones). Se llama is_product porque v_sales ya tiene una columna `product`.
const GROUP_LINES = `SELECT ${GROUP_COLUMNS}, (${IS_PRODUCT}) AS is_product, v.family AS name, v.section,
         ROUND(SUM(v.amount), 2) AS amount
  FROM v_sales v
  WHERE ${IS_SALE} AND v.sale_date <= ?
  GROUP BY ${GROUP_BY}, is_product, v.family, v.section`;

// Los parámetros, en orden: el primer día de la ventana (SELECT) y hoy (WHERE).
const groupArgs = (from, today) => [from, today];

const SECTION_KEYS = ['mujer', 'hombre', 'unisex'];
// Familias que se enseñan; el resto va junto en «Otras». Es una constante para poder cambiarla en una línea.
const FAMILY_LIMIT = 8;

const cents = (value) => Math.round(Number(value ?? 0) * 100);
const euros = (value) => value / 100 || 0;
const round4 = (value) => Math.round(value * 10000) / 10000;
// Parte de `part` sobre `total`; sin un total positivo no tiene sentido (null, nunca 0).
const share = (part, total) => (total > 0 ? round4(part / total) || 0 : null);
const isOn = (value) => Number(value) === 1;

const emptyTotals = () => ({ amount: 0, tickets: 0, units: 0, returns: 0 });
const groupKey = (row) => (isOn(row.registered) ? 'registered' : 'anonymous');

const sumTotals = (rows) => {
  const sums = { registered: emptyTotals(), anonymous: emptyTotals() };
  for (const row of rows) {
    const target = sums[groupKey(row)];
    target.amount += cents(row.amount);
    target.tickets += Number(row.tickets ?? 0);
    target.units += Number(row.units ?? 0);
    // Lo devuelto llega en negativo; se da en positivo («se devolvieron 20 €»).
    target.returns -= cents(row.returned_amount);
  }
  return sums;
};

const totalsView = (sums) => ({
  amount: euros(sums.amount),
  tickets: sums.tickets,
  units: sums.units,
  averageTicket: sums.tickets > 0 ? euros(Math.round(sums.amount / sums.tickets)) : null,
  returns: euros(sums.returns)
});

// Suma por clave (sección o familia) y grupo.
const sumBy = (rows, keyOf) => {
  const sums = new Map();
  for (const row of rows) {
    const key = keyOf(row);
    if (!sums.has(key)) sums.set(key, { registered: 0, anonymous: 0 });
    sums.get(key)[groupKey(row)] += cents(row.amount);
  }
  return sums;
};

const pairView = (amounts, totals) => ({
  registered: { amount: euros(amounts.registered), share: share(amounts.registered, totals.registered) },
  anonymous: { amount: euros(amounts.anonymous), share: share(amounts.anonymous, totals.anonymous) }
});

const groupTotal = (sums) => {
  const totals = { registered: 0, anonymous: 0 };
  for (const amounts of sums.values()) {
    totals.registered += amounts.registered;
    totals.anonymous += amounts.anonymous;
  }
  return totals;
};

const buildView = (totals, lines) => {
  const sums = sumTotals(totals);
  const registered = totalsView(sums.registered);
  const anonymous = totalsView(sums.anonymous);
  const bothPositive = sums.registered.amount >= 0 && sums.anonymous.amount >= 0;

  const sections = sumBy(lines, (row) => row.section);
  const sectionTotals = groupTotal(sections);
  const empty = { registered: 0, anonymous: 0 };

  // Familias ordenadas por lo que suman los dos grupos (así el orden es el mismo para las dos columnas).
  const families = sumBy(lines.filter((row) => isOn(row.is_product)), (row) => row.name);
  const familyTotals = groupTotal(families);
  const ranked = [...families.entries()]
    .sort(([nameA, a], [nameB, b]) => (b.registered + b.anonymous) - (a.registered + a.anonymous) || String(nameA).localeCompare(String(nameB), 'es'));
  const shown = ranked.slice(0, FAMILY_LIMIT).map(([name, amounts]) => ({ name, other: false, ...pairView(amounts, familyTotals) }));
  const rest = ranked.slice(FAMILY_LIMIT);
  if (rest.length > 0) {
    const amounts = rest.reduce((sum, [, item]) => ({ registered: sum.registered + item.registered, anonymous: sum.anonymous + item.anonymous }), { registered: 0, anonymous: 0 });
    shown.push({ name: null, other: true, ...pairView(amounts, familyTotals) });
  }

  return {
    registered,
    anonymous,
    registeredShare: bothPositive ? share(sums.registered.amount, sums.registered.amount + sums.anonymous.amount) : null,
    sections: SECTION_KEYS.map((key) => ({ key, ...pairView(sections.get(key) ?? empty, sectionTotals) })),
    families: shown
  };
};

const buildClientGroups = ({ today, totals, lines }) => {
  const recent = (row) => isOn(row.recent);
  return {
    today,
    from: monthsBefore(today, 12),
    last12: buildView(totals.filter(recent), lines.filter(recent)),
    all: buildView(totals, lines)
  };
};

module.exports = { GROUP_TOTALS, GROUP_LINES, groupArgs, FAMILY_LIMIT, buildClientGroups };
