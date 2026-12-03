// Zonas de las clientas (F7, tanda 4): GET /api/statistics/clients/zones. La consulta y las cuentas, sin Express.
//
// Privacidad: la consulta lee el lugar de cada clienta (CP, población, provincia) y sus cifras de compra, pero NO el id ni el
// nombre, y esta función solo devuelve grupos (provincia, población, tramo de CP) con recuentos e importes. Nunca un nombre ni
// un dato de contacto. Seguridad: el SQL es texto fijo, sin parámetros; el endpoint no lee nada de la petición.
//
// Reglas: las de siempre (utils/salesRules.js). Por clienta, «tickets» = tickets con una compra de verdad (prenda o arreglo),
// «total» = la suma neta de sus líneas sin cobros y «última compra» = el día de su última compra, como en la Lista. Una
// clienta que solo tiene devoluciones (0 compras) no entra. La provincia puede faltar: esas clientas cuentan como «sin zona».
const { IS_SALE, IS_PURCHASE } = require('./salesRules');
const { monthsBefore } = require('./clientStatus');

// Una fila por clienta con compras. Se une con `clients` solo para leer el lugar.
const ZONE_CLIENTS = `SELECT c.postal_code, c.city, c.province, t.tickets, t.total, t.last_date
  FROM (
    SELECT v.client_id,
           COUNT(DISTINCT CASE WHEN ${IS_PURCHASE} THEN v.ticket_id END) AS tickets,
           ROUND(SUM(v.amount), 2) AS total,
           MAX(CASE WHEN ${IS_PURCHASE} THEN v.sale_date END) AS last_date
    FROM v_sales v
    WHERE v.client_id IS NOT NULL AND ${IS_SALE}
    GROUP BY v.client_id
    HAVING tickets > 0
  ) t
  JOIN clients c ON c.id = t.client_id`;

// Dónde está la tienda. «Local» = la población de la tienda; «Resto de la provincia» = su provincia sin esa población.
// Son constantes visibles (no vienen de la petición); si la tienda se mudara, se cambian aquí.
const SHOP = { city: 'Oliva', province: 'Valencia' };

const cents = (value) => Math.round(Number(value ?? 0) * 100);
const euros = (value) => value / 100 || 0;
const round4 = (value) => Math.round(value * 10000) / 10000;

// Clave para agrupar lugares escritos a mano: sin mayúsculas, acentos, signos ni espacios de más.
const placeKey = (text) => String(text ?? '')
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

const clean = (text) => {
  const value = String(text ?? '').trim().replace(/\s+/g, ' ');
  return value === '' ? null : value;
};

const AREA_ORDER = [
  { key: 'local', label: 'En la población de la tienda' },
  { key: 'provincia', label: 'Resto de la provincia' },
  { key: 'fuera', label: 'Fuera de la provincia' },
  { key: 'sinZona', label: 'Sin zona conocida' }
];

// Cuenta clientas, activas (compraron en los últimos 12 meses), tickets e importe (en céntimos mientras se suma).
const emptyGroup = () => ({ clients: 0, active: 0, tickets: 0, cents: 0, spellings: new Map(), provinces: new Map() });

const countIn = (map, text) => {
  if (text) map.set(text, (map.get(text) ?? 0) + 1);
};

// La forma escrita más repetida; con empate, la primera por orden alfabético (así el resultado no depende del orden de las filas).
const mostCommon = (map) => {
  let best = null;
  for (const [text, n] of map) {
    if (best === null || n > best.n || (n === best.n && text < best.text)) best = { text, n };
  }
  return best ? best.text : null;
};

const add = (group, client, active, spelling, province) => {
  group.clients += 1;
  group.active += active ? 1 : 0;
  group.tickets += client.tickets;
  group.cents += client.cents;
  countIn(group.spellings, spelling);
  countIn(group.provinces, province);
};

const finish = (group, total, name) => ({
  name,
  clients: group.clients,
  active: group.active,
  tickets: group.tickets,
  total: euros(group.cents),
  share: total > 0 ? round4(group.cents / total) : null
});

const byTotalThenName = (a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es');

const buildZoneStats = ({ today, clients }) => {
  const limit = monthsBefore(today, 12);
  const shopCity = placeKey(SHOP.city);
  const shopProvince = placeKey(SHOP.province);
  const all = emptyGroup();
  const noProvince = emptyGroup();
  const noPostalCode = emptyGroup();
  const provinces = new Map();
  const cities = new Map();
  const postalCodes = new Map();
  const areas = new Map(AREA_ORDER.map((area) => [area.key, emptyGroup()]));
  let totalCents = 0;

  const bucket = (map, key) => {
    if (!map.has(key)) map.set(key, emptyGroup());
    return map.get(key);
  };

  for (const row of clients) {
    const client = { tickets: Number(row.tickets) || 0, cents: cents(row.total) };
    const active = Boolean(row.last_date) && String(row.last_date) >= limit;
    const city = clean(row.city);
    const province = clean(row.province);
    const postal = clean(row.postal_code);
    const cityKey = placeKey(city);
    const provinceKey = placeKey(province);
    const postalPrefix = postal && /^\d{5}$/.test(postal) ? postal.slice(0, 3) : null;
    totalCents += client.cents;
    add(all, client, active, null, null);

    if (provinceKey) add(bucket(provinces, provinceKey), client, active, province, null);
    else add(noProvince, client, active, null, null);
    if (cityKey) add(bucket(cities, cityKey), client, active, city, province);
    if (postalPrefix) add(bucket(postalCodes, postalPrefix), client, active, null, province);
    else add(noPostalCode, client, active, null, null);

    let area = 'sinZona';
    if (cityKey === shopCity) area = 'local';
    else if (provinceKey === shopProvince) area = 'provincia';
    else if (provinceKey) area = 'fuera';
    add(areas.get(area), client, active, null, null);
  }

  return {
    shop: { ...SHOP },
    summary: {
      clients: all.clients,
      active: all.active,
      tickets: all.tickets,
      total: euros(all.cents),
      noProvince: { clients: noProvince.clients, tickets: noProvince.tickets, total: euros(noProvince.cents) },
      noPostalCode: { clients: noPostalCode.clients, tickets: noPostalCode.tickets, total: euros(noPostalCode.cents) }
    },
    areas: AREA_ORDER.map(({ key, label }) => ({ key, ...finish(areas.get(key), totalCents, label) })),
    provinces: [...provinces.values()].map((group) => finish(group, totalCents, mostCommon(group.spellings))).sort(byTotalThenName),
    cities: [...cities.values()]
      .map((group) => ({ ...finish(group, totalCents, mostCommon(group.spellings)), province: mostCommon(group.provinces) }))
      .sort(byTotalThenName),
    postalCodes: [...postalCodes.entries()]
      .map(([code, group]) => {
        const { clients: count, active, tickets, total, share } = finish(group, totalCents, code);
        return { code, province: mostCommon(group.provinces), clients: count, active, tickets, total, share };
      })
      .sort((a, b) => b.total - a.total || a.code.localeCompare(b.code))
  };
};

module.exports = { ZONE_CLIENTS, SHOP, placeKey, buildZoneStats };
