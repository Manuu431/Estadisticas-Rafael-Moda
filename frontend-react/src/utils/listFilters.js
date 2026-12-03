// Filtros y orden de las listas que ya están en el navegador (Clientes, Se pierden y Cobros). Funciones puras:
// reciben las filas y los filtros (los textos tal cual salen de los campos) y devuelven las filas que quedan,
// ordenadas. Un campo vacío es «sin filtro». No piden nada al servidor: por eso se aplican al momento.
import { monthsBefore, monthsSince } from './clientStatus.js';

export function numberOrNull(text) {
    if (text === undefined || text === null || String(text).trim() === '') return null;
    const value = Number(String(text).trim().replace(',', '.'));
    return Number.isFinite(value) ? value : null;
}

// Con un filtro puesto, una fila sin dato (un ticket medio null) no pasa: no se sabe si cumple.
export function inRange(value, from, to) {
    const min = numberOrNull(from);
    const max = numberOrNull(to);
    if (min === null && max === null) return true;
    if (value === null || value === undefined) return false;
    return (min === null || value >= min) && (max === null || value <= max);
}

// Fechas en texto YYYY-MM-DD: se comparan como texto.
export function dateInRange(iso, from, to) {
    if (!from && !to) return true;
    if (!iso) return false;
    return (!from || iso >= from) && (!to || iso <= to);
}

export const normalizeText = (text) => String(text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

// Cuántos filtros hay puestos (para «Más filtros (2)»). Un rango desde–hasta cuenta como uno.
export function activeCount(values, defaults, groups = []) {
    const grouped = new Set(groups.flat());
    let count = groups.filter((keys) => keys.some((key) => (values[key] ?? '') !== (defaults[key] ?? ''))).length;
    for (const key of Object.keys(defaults)) {
        if (!grouped.has(key) && (values[key] ?? '') !== (defaults[key] ?? '')) count += 1;
    }
    return count;
}

const byName = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'es');

// Orden «campo-dirección». Los vacíos (null) van siempre al final, suba o baje; a igualdad, por nombre.
function sorter(get, direction, tieBreak) {
    return (a, b) => {
        const x = get(a);
        const y = get(b);
        if (x === null || x === undefined) return y === null || y === undefined ? tieBreak(a, b) : 1;
        if (y === null || y === undefined) return -1;
        const diff = typeof x === 'string' ? x.localeCompare(y) : x - y;
        return (direction === 'asc' ? diff : -diff) || tieBreak(a, b);
    };
}

function sortRows(rows, sort, fields, fallback) {
    const [key, direction] = String(sort ?? '').split('-');
    const get = fields[key];
    return [...rows].sort(get ? sorter(get, direction, fallback) : fallback);
}

const matches = (search, ...texts) => {
    const needle = normalizeText(search);
    return !needle || texts.some((text) => normalizeText(text).includes(needle));
};

// --- Clientes, Lista -----------------------------------------------------------------------------

const CLIENT_SORT = {
    name: (c) => c.name,
    total: (c) => (c.tickets > 0 ? c.total : null),
    tickets: (c) => (c.tickets > 0 ? c.tickets : null),
    last: (c) => c.lastPurchase,
    first: (c) => c.firstPurchase,
    average: (c) => c.averageTicket
};

export function filterClients(clients, f) {
    const rows = (clients ?? []).filter((c) =>
        (!f.status || c.status === f.status)
        && inRange(c.tickets, f.ticketsFrom, f.ticketsTo)
        && inRange(c.tickets > 0 ? c.total : null, f.totalFrom, f.totalTo)
        && inRange(c.averageTicket, f.averageFrom, f.averageTo)
        && dateInRange(c.lastPurchase, f.lastFrom, f.lastTo)
        && dateInRange(c.firstPurchase, f.firstFrom, f.firstTo));
    return sortRows(rows, f.sort || 'name-asc', CLIENT_SORT, (a, b) => byName(a.name, b.name) || a.id - b.id);
}

// --- Clientes, Se pierden ------------------------------------------------------------------------

// Por defecto, la regla de «Se pierden»: 3 compras o más y de 8 a 24 meses sin venir (en riesgo desde los 8, como el servidor).
export const LOST_DEFAULTS = { search: '', monthsFrom: '8', monthsTo: '24', minTickets: '3' };
// Orden por defecto: en riesgo, perdidas del último año, perdidas hace más de dos años y el resto.
const statusGroup = (c) => (c.status === 'riesgo' ? 0 : c.status === 'perdida' ? (c.longAgo ? 2 : 1) : 3);

export function filterLost(clients, f, today) {
    const v = { ...LOST_DEFAULTS, ...f };
    const minTickets = numberOrNull(v.minTickets) ?? 1;
    const withMonths = (clients ?? [])
        .filter((c) => c.tickets >= Math.max(1, minTickets) && c.lastPurchase)
        .map((c) => ({ client: c, months: monthsSince(c.lastPurchase, today) }));
    // Los extremos van por fecha, igual que la regla del servidor (riesgo: más de 6 meses; perdida de hace más de dos
    // años: antes del mismo día de hace 24 meses). En meses enteros, el 31/10/2024 visto el 13/11/2026 son «24» y se
    // colaba en «6 a 24» aunque el servidor la cuente como de hace más de dos años.
    const from = numberOrNull(v.monthsFrom);
    const to = numberOrNull(v.monthsTo);
    const after = from !== null && from > 0 ? monthsBefore(today, Math.floor(from)) : null;
    const since = to !== null ? monthsBefore(today, Math.floor(to)) : null;
    const rows = withMonths.filter(({ client: c }) =>
        (after === null || c.lastPurchase < after)
        && (since === null || c.lastPurchase >= since)
        && matches(v.search, c.name, c.city, c.postal_code)
        && (!v.province || c.province === v.province)
        && (!v.city || c.city === v.city)
        && inRange(c.total, v.totalFrom, v.totalTo)
        && inRange(c.averageTicket, v.averageFrom, v.averageTo)
        && dateInRange(c.lastPurchase, v.lastFrom, v.lastTo));
    const fields = {
        name: (r) => r.client.name,
        total: (r) => r.client.total,
        tickets: (r) => r.client.tickets,
        months: (r) => r.months,
        average: (r) => r.client.averageTicket
    };
    const fallback = (a, b) => statusGroup(a.client) - statusGroup(b.client) || b.client.total - a.client.total || byName(a.client.name, b.client.name);
    const sort = v.sort && v.sort !== 'status' ? v.sort : null;
    return sortRows(rows, sort, fields, fallback).map((row) => row.client);
}

// --- Cobros, pendientes --------------------------------------------------------------------------

const PENDING_SORT = {
    date: (t) => t.date,
    pending: (t) => t.pending,
    total: (t) => t.total,
    client: (t) => t.client ?? null
};

export function filterPending(tickets, f) {
    const rows = (tickets ?? []).filter((t) =>
        matches(f.search, t.client, String(t.number))
        && (!f.who || (f.who === 'registered' ? Boolean(t.client) : !t.client))
        && inRange(t.pending, f.pendingFrom, f.pendingTo)
        && inRange(t.total, f.totalFrom, f.totalTo)
        && inRange(t.daysSince, f.daysFrom, f.daysTo)
        && dateInRange(t.date, f.dateFrom, f.dateTo));
    const byDate = (a, b) => a.date.localeCompare(b.date) || String(a.number).localeCompare(String(b.number));
    return sortRows(rows, f.sort || 'date-asc', PENDING_SORT, byDate);
}

// Lo que debe cada persona entre los tickets que quedan; de más a menos y las anónimas al final. Sin `includeLost`,
// sin los perdidos; con él, también, y `lost` dice cuánto de lo suyo es perdido. `since` = la venta más antigua.
export function pendingByPerson(tickets, { includeLost = false } = {}) {
    const groups = new Map();
    for (const t of tickets ?? []) {
        if (t.lost && !includeLost) continue;
        const key = t.client || null;
        const group = groups.get(key) ?? { client: key, tickets: 0, cents: 0, lostCents: 0, since: t.date };
        const cents = Math.round(Number(t.pending) * 100);
        group.tickets += 1;
        group.cents += cents;
        if (t.lost) group.lostCents += cents;
        if (t.date < group.since) group.since = t.date;
        groups.set(key, group);
    }
    return [...groups.values()]
        .sort((a, b) => (a.client === null) - (b.client === null) || b.cents - a.cents || byName(a.client, b.client))
        .map((g) => ({ client: g.client, tickets: g.tickets, pending: g.cents / 100, lost: g.lostCents / 100, since: g.since }));
}

// --- Cobros, día a día ---------------------------------------------------------------------------

const DAY_SORT = { date: (d) => d.date, net: (d) => d.net, sold: (d) => d.sold, difference: (d) => Math.abs(d.difference) };

export function filterDays(days, f) {
    const rows = (days ?? []).filter((d) => {
        if (f.show === 'moving') return Boolean(d.sold || d.cashed || d.returned);
        if (f.show === 'difference') return Math.round(Number(d.difference) * 100) !== 0;
        return true;
    });
    return sortRows(rows, f.sort || 'date-desc', DAY_SORT, (a, b) => b.date.localeCompare(a.date));
}

// --- Ficha de clienta, tickets -------------------------------------------------------------------

const isGarment = (item) => item.kind === 'product';

// Prendas del ticket: las que salen por la puerta (sin devoluciones, descuentos ni arreglos), como «Prendas» en la ficha.
export const ticketUnits = (ticket) => (ticket.items ?? [])
    .reduce((sum, item) => sum + (isGarment(item) && item.units > 0 ? item.units : 0), 0);

const PROFILE_SORT = { date: (t) => t.date, total: (t) => t.total, units: ticketUnits };
const PROFILE_ITEM_FILTERS = ['brand', 'family', 'section', 'size', 'color'];

// Marca, familia, sección, talla y color: el ticket pasa si lleva alguna prenda así (un descuento «Sin marca» o un
// arreglo no hacen que un ticket sea «de esa marca»). «Solo con pendiente» incluye lo que se da por perdido: la fila
// ya lo marca. Sin orden elegido, el del servidor: del más reciente al más antiguo.
export function filterProfileTickets(tickets, f) {
    const rows = (tickets ?? []).filter((t) => {
        const items = t.items ?? [];
        const garments = items.filter(isGarment);
        return matches(f.search, String(t.number), ...items.map((i) => i.name), ...items.map((i) => i.brand))
            && (!f.year || String(t.date).slice(0, 4) === f.year)
            && inRange(t.total, f.totalFrom, f.totalTo)
            && inRange(ticketUnits(t), f.unitsFrom, f.unitsTo)
            && dateInRange(t.date, f.dateFrom, f.dateTo)
            && PROFILE_ITEM_FILTERS.every((key) => !f[key] || garments.some((i) => i[key] === f[key]))
            && (f.show !== 'returns' || garments.some((i) => i.units < 0))
            && (f.show !== 'pending' || t.pending > 0);
    });
    const newestFirst = (a, b) => b.date.localeCompare(a.date) || b.id - a.id;
    return sortRows(rows, f.sort || 'date-desc', PROFILE_SORT, newestFirst);
}
