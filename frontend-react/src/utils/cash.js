import { format, parseISO } from 'date-fns';
import { es } from 'date-fns/locale';
import { capitalize, formatDate, formatEuros, formatEurosSigned, round2 } from './format.js';
import { expensesRange } from './expenses.js';
import { apiDate } from './dates.js';

export const PENDING_ROWS = 12;
export const CASH_ROWS = 7;
const OPEN_START = '2000-01-01';
const NO_DATA = '—';

// «Todo, desde que hay datos»: /cash siempre lleva from y to, así que se pide desde una fecha anterior a cualquier venta.
export function cashRange(kind, picked, today) {
    if (kind === 'all') return { from: OPEN_START, to: apiDate(today) };
    return expensesRange(kind, picked, today);
}

export const cashParams = (range) => (range ? { from: range.from, to: range.to } : null);

export function differenceView(value) {
    const rounded = round2(Number(value ?? 0));
    if (rounded === 0) return { text: formatEuros(0), tone: '' };
    return { text: formatEurosSigned(rounded), tone: rounded > 0 ? 'is-positive' : 'is-negative' };
}

// Cheques = «COMPENSADO», los cheques de campaña: son ingreso aunque lleguen al banco días después. «Otros» solo
// sale si alguna forma de dinero nueva no tiene apartado. Neto = cobrado − devuelto: la caja que apunta la tienda.
export function cashKpis(totals) {
    const t = totals ?? {};
    const methods = [
        { key: 'cash', label: 'Efectivo', value: formatEuros(t.cash) },
        { key: 'card', label: 'Tarjeta', value: formatEuros(t.card) },
        { key: 'bizum', label: 'Bizum', value: formatEuros(t.bizum) },
        { key: 'cheques', label: 'Cheques', value: formatEuros(t.cheques) }
    ];
    if (round2(Number(t.other ?? 0)) !== 0) methods.push({ key: 'other', label: 'Otros', value: formatEuros(t.other) });
    return {
        cashed: formatEuros(t.cashed),
        net: formatEuros(t.net),
        methods,
        sold: formatEuros(t.sold),
        returned: formatEuros(t.returned),
        difference: differenceView(t.difference),
        vouchers: `Vales de la tienda: ${formatEuros(t.vouchers)}`
    };
}

// Del más reciente al más antiguo; con `keepOrder`, en el orden que ya traen (lo decide filterDays).
export function cashDayRows(days, today, { keepOrder = false } = {}) {
    const year = today.getFullYear();
    const rows = [...(days ?? [])];
    if (!keepOrder) rows.sort((a, b) => b.date.localeCompare(a.date));
    return rows
        .map((day) => {
            const date = parseISO(day.date);
            const label = capitalize(format(date, 'EEEE d MMM', { locale: es }));
            return {
                key: day.date,
                name: date.getFullYear() === year ? label : `${label} ${date.getFullYear()}`,
                sold: formatEuros(day.sold),
                cashed: formatEuros(day.cashed),
                returned: formatEuros(day.returned),
                net: formatEuros(day.net),
                difference: differenceView(day.difference),
                cash: formatEuros(day.cash),
                card: formatEuros(day.card),
                bizum: formatEuros(day.bizum),
                cheques: formatEuros(day.cheques)
            };
        });
}

export const CASH_EMPTY = 'No hay ventas ni cobros en este periodo.';

export function cashState({ data, error }) {
    if (error) return { kind: 'error' };
    if (!data) return { kind: 'loading' };
    const t = data.totals ?? {};
    // El servidor manda todos los días del periodo, también los que no tuvieron nada (a cero): vacío es no tener importes.
    const empty = !t.sold && !t.cashed && !t.returned;
    return empty ? { kind: 'empty', message: CASH_EMPTY } : { kind: 'ready' };
}

// Inicio: sin dato no hay cifra (null), nunca un 0 inventado. «Cobrado» en Inicio es el neto (menos lo devuelto),
// que es lo que la tienda apunta como caja.
export const inicioCashView = (data) => (data?.totals ? formatEuros(data.totals.net) : null);
export const inicioPendingView = (data) => (data && typeof data.total === 'number' ? formatEuros(data.total) : null);

export const pendingParams = (all) => ({ all: all ? 1 : 0 });

// Lo de hace más de dos años se da por perdido (decisión de la tienda): no suma en el total y la nota lo dice.
export function pendingView(data) {
    if (!data) return null;
    const count = Number(data.lostCount ?? 0);
    return {
        total: formatEuros(data.total),
        lostNote: data.lostTotal > 0
            ? `Sin contar ${formatEuros(data.lostTotal)} de ${count} ${count === 1 ? 'ticket' : 'tickets'} de hace más de dos años, que se dan por perdidos`
            : null
    };
}

const ticketsText = (count) => `${count} ${count === 1 ? 'ticket' : 'tickets'}`;

// Lo que debe cada persona (ya ordenado por el servidor). Las ventas sin clienta registrada van juntas al final.
export function pendingClients(clients) {
    return (clients ?? []).map((row) => ({
        key: row.client ?? '__sin-registrar',
        name: row.client || 'Sin registrar',
        anonymous: !row.client,
        tickets: ticketsText(row.tickets),
        pending: formatEuros(row.pending),
        since: row.since ? `desde el ${formatDate(row.since)}` : null,
        lost: row.lost > 0 ? `${formatEuros(row.lost)} perdido` : null
    }));
}

// «Abrigo · T. M · Marino · 2 uds.»: talla, color y unidades solo si los hay (las unidades, si son más de una).
export function itemText(item) {
    const parts = [item.name];
    if (item.size) parts.push(`T. ${item.size}`);
    if (item.color) parts.push(item.color);
    if (Number(item.units) > 1) parts.push(`${item.units} uds.`);
    return parts.join(' · ');
}

// Códigos de forma de pago de la tienda (ver DESIGN.md, «Cobros, página»).
const METHODS = { 0: 'Contado', 1: 'Tarjeta', 2: 'Vale', 3: 'A cuenta', 4: 'Resto contado', 10: 'Compensado', 101: 'Vale', 102: 'Devolución', 105: 'Bizum', 106: 'Devolución' };

export function methodLabel(method) {
    if (method === null || method === undefined || method === '') return NO_DATA;
    const code = Number(method);
    if (Number.isInteger(code) && String(method).trim() !== '') return METHODS[code] ?? 'Otra';
    return capitalize(String(method));
}

const daysText = (days) => (days === 0 ? 'Hoy' : `${days} ${days === 1 ? 'día' : 'días'}`);

// Del más antiguo al más reciente; con `keepOrder`, en el orden que ya traen (lo decide filterPending).
export function pendingRows(tickets, { keepOrder = false } = {}) {
    const rows = [...(tickets ?? [])];
    if (!keepOrder) rows.sort((a, b) => a.date.localeCompare(b.date) || String(a.number).localeCompare(String(b.number)));
    return rows
        .map((ticket) => ({
            id: ticket.id,
            date: formatDate(ticket.date),
            number: String(ticket.number),
            client: ticket.client || 'Anónima',
            total: formatEuros(ticket.total),
            cashed: formatEuros(ticket.cashed),
            pending: formatEuros(ticket.pending),
            days: daysText(ticket.daysSince),
            lost: Boolean(ticket.lost),
            items: (ticket.items ?? []).map((item, index) => ({ key: `${index}`, text: itemText(item), amount: formatEuros(item.amount) })),
            payments: (ticket.payments ?? []).map((payment, index) => ({
                key: `${payment.date}|${payment.method}|${index}`,
                date: formatDate(payment.date),
                method: methodLabel(payment.method),
                amount: formatEuros(payment.amount)
            }))
        }));
}
