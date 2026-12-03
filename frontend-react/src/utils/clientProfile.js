// Ficha de clienta (F7, tanda 2): los textos de cada bloque. Las cuentas las hace el servidor
// (backend utils/clientProfile.js); aquí solo se da formato, sin React, para probarlo sin pintar nada.
import { barWidth, formatDate, formatEuros, formatEurosRound, formatNumber, formatTickets, formatUnits } from './format.js';
import { clientMeta } from './clientsList.js';
import { monthsSince, sinceText, statusView } from './clientStatus.js';
import { methodLabel } from './cash.js';
import { SECTION_LABELS } from '../config/labels.js';
import { DATABASE_TABLES } from '../config/database.js';

const API_BASE = DATABASE_TABLES.clients.endpoint;
const DASH = '—';
const NO_BRAND = 'Sin marca';
const MONTHS = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

const isId = (id) => /^[1-9]\d{0,9}$/.test(String(id ?? ''));

export const profilePath = (id) => `/clientes/ficha/${id}`;
// Un id que no es un entero positivo no se pide: la ficha dice «no existe» sin preguntar al servidor.
export const profileUrl = (id) => (isId(id) ? `${API_BASE}/${id}/profile` : null);

const signed = (format) => (value) => (value < 0 ? `−${format(-value)}` : format(value));
const money = signed(formatEuros);
const moneyRound = signed(formatEurosRound);
const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;

// 404 (no existe) y 400 (id mal puesto) son «esta clienta no está», no un fallo que se arregle reintentando.
export function profileState({ data, error }) {
    if (error) {
        const status = error.response?.status;
        return { kind: status === 404 || status === 400 ? 'missing' : 'error' };
    }
    return data ? { kind: 'ready' } : { kind: 'loading' };
}

export function profileHeader({ client, status, summary }) {
    return {
        name: client.name,
        place: clientMeta(client),
        status: statusView(status),
        since: summary.firstPurchase ? `Clienta desde el ${formatDate(summary.firstPurchase)}` : null
    };
}

const agoText = (iso, today) => {
    const months = monthsSince(iso, today);
    return months < 1 ? 'Hace menos de un mes' : `Hace ${sinceText(months)}`;
};

export function profileKpis(summary, today) {
    const unitsNote = [formatUnits(summary.units)];
    if (summary.returns.units > 0) {
        unitsNote.push(`${plural(summary.returns.units, 'devuelta', 'devueltas')} (${formatEuros(summary.returns.amount)})`);
    }
    const last = { label: 'Última compra', value: summary.lastPurchase ? formatDate(summary.lastPurchase) : DASH };
    if (summary.lastPurchase) last.note = agoText(summary.lastPurchase, today);
    return [
        { label: 'Total gastado', value: money(summary.total) },
        { label: 'Compras', value: formatNumber(summary.tickets), note: unitsNote.join(' · ') },
        { label: 'Ticket medio', value: summary.averageTicket === null ? DASH : money(summary.averageTicket) },
        last
    ];
}

// Barras al mejor año. Un año solo con devoluciones (negativo) no pinta barra.
export function yearRows(years) {
    const peak = Math.max(0, ...years.map((row) => row.total));
    return years.map((row) => ({
        year: row.year,
        total: moneyRound(row.total),
        tickets: row.tickets > 0 ? formatTickets(row.tickets) : 'Sin compras',
        width: barWidth(Math.max(0, row.total), peak),
        empty: row.tickets === 0,
        // Con una sola compra el desglose por meses no dice nada nuevo.
        expandable: row.tickets > 1
    }));
}

// Un año mes a mes, con los tickets que ya trae la ficha y las reglas del servidor: el importe es la suma de sus líneas
// (ya vienen sin los cobros de apartados, como `v.kind <> 'payment'`) y una compra es un ticket con alguna prenda o
// arreglo vendido (IS_PURCHASE). Así los meses suman lo que dice el año. Solo los meses con algún ticket, del más
// reciente al más antiguo (como los años); la barra, al mejor mes de ese año.
const isPurchase = (item) => (item.kind === 'product' || item.kind === 'service') && item.units > 0;

export function monthRows(tickets, year) {
    const months = new Map();
    for (const ticket of tickets) {
        const date = String(ticket.date);
        if (Number(date.slice(0, 4)) !== Number(year)) continue;
        const key = date.slice(0, 7);
        const month = months.get(key) ?? { cents: 0, tickets: 0 };
        for (const item of ticket.items ?? []) month.cents += Math.round(Number(item.amount) * 100);
        if ((ticket.items ?? []).some(isPurchase)) month.tickets += 1;
        months.set(key, month);
    }
    const rows = [...months.entries()].sort(([a], [b]) => b.localeCompare(a));
    const peak = Math.max(0, ...rows.map(([, month]) => month.cents));
    return rows.map(([key, month]) => ({
        key,
        month: MONTHS[Number(key.slice(5, 7)) - 1],
        total: moneyRound(month.cents / 100),
        tickets: month.tickets > 0 ? formatTickets(month.tickets) : 'Sin compras',
        width: barWidth(Math.max(0, month.cents), peak),
        empty: month.tickets === 0
    }));
}

// Marca y familia: en qué gasta más (por importe). Talla y color: qué se lleva más (por prendas).
export const FAVOURITE_TABS = [
    { value: 'brand', label: 'Marca', by: 'total' },
    { value: 'family', label: 'Familia', by: 'total' },
    { value: 'size', label: 'Talla', by: 'units' },
    { value: 'color', label: 'Color', by: 'units' }
];

export function favouriteRows(rows, by) {
    const peak = Math.max(0, ...rows.map((row) => row[by]));
    return rows.map((row) => ({
        name: row.name,
        value: by === 'units' ? formatUnits(row.units) : moneyRound(row.total),
        detail: by === 'units' ? moneyRound(row.total) : formatUnits(row.units),
        width: barWidth(Math.max(0, row[by]), peak)
    }));
}

// «Abrigo · Lois · T. M · Marino · 2 uds.»; una devolución, «Jersey · devuelta». «Sin marca» no aporta y no se escribe.
export function profileItemText(item) {
    const parts = [item.name];
    if (item.kind === 'product' && item.units < 0) return `${item.name} · devuelta`;
    if (item.brand && item.brand !== NO_BRAND) parts.push(item.brand);
    if (item.size) parts.push(`T. ${item.size}`);
    if (item.color) parts.push(item.color);
    if (item.units > 1) parts.push(`${formatNumber(item.units)} uds.`);
    return parts.join(' · ');
}

// Resumen de una línea del ticket: prendas vendidas, devueltas y arreglos (los descuentos no se cuentan).
const ticketSummary = (items) => {
    let sold = 0;
    let returned = 0;
    let services = 0;
    for (const item of items) {
        if (item.kind === 'product' && item.units > 0) sold += item.units;
        else if (item.kind === 'product' && item.units < 0) returned -= item.units;
        else if (item.kind === 'service' && item.units > 0) services += item.units;
    }
    const parts = [];
    if (sold > 0) parts.push(formatUnits(sold));
    if (returned > 0) parts.push(plural(returned, 'devuelta', 'devueltas'));
    if (services > 0) parts.push(plural(services, 'arreglo', 'arreglos'));
    return parts.length > 0 ? parts.join(' · ') : 'Sin prendas';
};

export function ticketRows(tickets) {
    return tickets.map((ticket) => ({
        id: ticket.id,
        date: formatDate(ticket.date),
        number: String(ticket.number),
        total: money(ticket.total),
        // Cobrado = la suma de sus pagos, como en Cobros. Sin ningún pago apuntado no se sabe: «—», no un 0.
        cashed: (ticket.payments ?? []).length > 0 ? money(ticket.cashed) : DASH,
        pending: ticket.pending > 0 ? formatEuros(ticket.pending) : null,
        lost: Boolean(ticket.lost),
        summary: ticketSummary(ticket.items),
        items: ticket.items.map((item, index) => ({ key: String(index), text: profileItemText(item), amount: money(item.amount) })),
        payments: (ticket.payments ?? []).map((payment, index) => ({
            key: `${payment.date}|${payment.method}|${index}`,
            date: formatDate(payment.date),
            method: methodLabel(payment.method),
            amount: money(payment.amount)
        }))
    }));
}

// Opciones de los desplegables de los filtros, sacadas de sus propias prendas (sin descuentos ni arreglos):
// solo se ofrece lo que alguna vez ha comprado. Años del más reciente al más antiguo; lo demás, por orden alfabético.
const ALL = (label) => ({ value: '', label });
const sortedValues = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
const asOptions = (values, all) => [ALL(all), ...values.map((value) => ({ value, label: value }))];

export function ticketFilterOptions(tickets) {
    const garments = tickets.flatMap((ticket) => ticket.items ?? []).filter((item) => item.kind === 'product');
    const pick = (key) => sortedValues(garments.map((item) => item[key]));
    const years = [...new Set(tickets.map((ticket) => String(ticket.date).slice(0, 4)))].sort().reverse();
    const sections = Object.keys(SECTION_LABELS).filter((key) => garments.some((item) => item.section === key));
    return {
        years: asOptions(years, 'Todos'),
        brand: asOptions(pick('brand'), 'Todas'),
        family: asOptions(pick('family'), 'Todas'),
        section: [ALL('Todas'), ...sections.map((key) => ({ value: key, label: SECTION_LABELS[key] }))],
        size: asOptions(pick('size'), 'Todas'),
        color: asOptions(pick('color'), 'Todos')
    };
}

// Lo que queda con los filtros puestos: «12 tickets · 1.234,50 €» (suma de los totales, en céntimos).
export function ticketsTotalText(tickets) {
    const cents = tickets.reduce((sum, ticket) => sum + Math.round(Number(ticket.total) * 100), 0);
    return `${formatTickets(tickets.length)} · ${money(cents / 100)}`;
}

// Pendiente de cobro (regla de Cobros: lo de hace más de dos años se da por perdido y no suma). Sin nada, null.
export function pendingView(pending) {
    if (!(pending.total > 0) && !(pending.lostTotal > 0)) return null;
    const lost = pending.lostTotal > 0 ? `sin contar ${formatEuros(pending.lostTotal)} de hace más de dos años` : null;
    const parts = [];
    if (pending.tickets > 0) parts.push(`En ${formatTickets(pending.tickets)}`);
    if (lost) parts.push(parts.length > 0 ? lost : lost.charAt(0).toUpperCase() + lost.slice(1));
    return { value: formatEuros(pending.total), note: parts.join(' · ') };
}
