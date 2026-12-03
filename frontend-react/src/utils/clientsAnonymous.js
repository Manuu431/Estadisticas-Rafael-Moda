import { formatEuros, formatFraction, formatTickets } from './format.js';

export const NO_SHARE = 'Sin datos suficientes';

const group = ({ amount, tickets }) => ({ amount: formatEuros(amount), tickets: formatTickets(tickets) });

// El % llega como fracción 0..1 o null; null es «sin dato» y nunca se enseña como 0 %.
export function anonymousView(data) {
    if (!data?.registered || !data.anonymous) return null;
    const share = data.anonymousShare ?? {};
    const hasTickets = typeof share.tickets === 'number';
    return {
        registered: group(data.registered),
        anonymous: group(data.anonymous),
        share: typeof share.amount === 'number' ? formatFraction(share.amount) : NO_SHARE,
        shareTickets: hasTickets ? `${formatFraction(share.tickets)} de los tickets` : ''
    };
}
