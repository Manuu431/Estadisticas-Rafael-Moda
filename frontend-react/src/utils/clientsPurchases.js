import { formatDate, formatEuros, formatNumber, formatTickets } from './format.js';

export const NO_PURCHASES = 'Sin compras';
const DASH = '—';

const money = (value) => (value === null || value === undefined ? DASH : value < 0 ? `−${formatEuros(-value)}` : formatEuros(value));

// Un cliente sin compras llega con tickets 0 y el resto a 0 / null: no se enseñan ceros, se dice «Sin compras».
export function purchaseCells(client) {
    if (!(client.tickets > 0)) return { hasPurchases: false, tickets: NO_PURCHASES, total: DASH, lastPurchase: DASH, averageTicket: DASH };
    return {
        hasPurchases: true,
        tickets: formatNumber(client.tickets),
        total: money(client.total),
        lastPurchase: formatDate(client.lastPurchase),
        averageTicket: money(client.averageTicket)
    };
}

export function purchaseSummary(client) {
    const cells = purchaseCells(client);
    if (!cells.hasPurchases) return NO_PURCHASES;
    return [formatTickets(client.tickets), cells.total, `Última ${cells.lastPurchase}`, `Medio ${cells.averageTicket}`].join(' · ');
}
