import { formatDate, formatEuros, formatNumber } from './format.js';

// Estado de cada clienta: lo calcula el servidor (backend utils/clientStatus.js). Aquí solo se pinta.
// La etiqueta lleva siempre el texto: el color ayuda, pero no es lo único que lo dice.
const STATUS = {
    habitual: { label: 'Habitual', modifier: 'is-regular' },
    riesgo: { label: 'En riesgo', modifier: 'is-risk' },
    perdida: { label: 'Perdida', modifier: 'is-lost' },
    nueva: { label: 'Nueva', modifier: 'is-new' },
    ocasional: { label: 'Ocasional', modifier: 'is-occasional' }
};

export function statusView(status) {
    const item = STATUS[status];
    return item ? { label: item.label, className: `client-status ${item.modifier}` } : null;
}

// Meses enteros desde la última compra hasta hoy (el 11/5 al 11/11 son 6; el 12/5, aún 5).
export function monthsSince(iso, today) {
    const [year, month, day] = iso.split('-').map(Number);
    let months = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month);
    if (today.getDate() < day) months -= 1;
    return Math.max(0, months);
}

// El mismo día N meses antes de hoy, en texto YYYY-MM-DD; si ese día no existe (31 de agosto − 6 meses), el último
// día de ese mes. Es la misma cuenta que monthsBefore del servidor (backend utils/clientStatus.js), que decide el estado.
const pad = (n) => String(n).padStart(2, '0');

export function monthsBefore(today, months) {
    const target = new Date(today.getFullYear(), today.getMonth() - months, 1);
    const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    return `${target.getFullYear()}-${pad(target.getMonth() + 1)}-${pad(Math.min(today.getDate(), lastDay))}`;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

export function sinceText(months) {
    if (months < 1) return 'Menos de un mes';
    if (months < 24) return plural(months, 'mes', 'meses');
    const years = Math.floor(months / 12);
    const rest = months % 12;
    return rest === 0 ? plural(years, 'año', 'años') : `${plural(years, 'año', 'años')} y ${plural(rest, 'mes', 'meses')}`;
}

export function lostCounts(clients) {
    const counts = { risk: 0, lost: 0, longAgo: 0 };
    for (const client of clients ?? []) {
        if (client.status === 'riesgo') counts.risk += 1;
        else if (client.status === 'perdida') counts[client.longAgo ? 'longAgo' : 'lost'] += 1;
    }
    return counts;
}

// Orden de la lista «Se pierden»: primero en riesgo (aún se las puede recuperar), luego perdidas en el último año y,
// si se piden, las de hace más de dos años; dentro de cada grupo, de la que más ha gastado a la que menos.
const group = (client) => (client.status === 'riesgo' ? 0 : client.longAgo ? 2 : 1);

export function lostRows(clients, today, { includeLongAgo = false } = {}) {
    return (clients ?? [])
        .filter((client) => client.status === 'riesgo' || (client.status === 'perdida' && (includeLongAgo || !client.longAgo)))
        .sort((a, b) => group(a) - group(b) || b.total - a.total || a.name.localeCompare(b.name, 'es'))
        .map((client) => lostRowView(client, today));
}

// Textos de una fila de «Se pierden». El estado puede ser otro (habitual, ocasional…) si los filtros lo dejan pasar.
export function lostRowView(client, today) {
    return {
        id: client.id,
        name: client.name,
        city: client.city,
        tickets: formatNumber(client.tickets),
        total: formatEuros(client.total),
        averageTicket: client.averageTicket === null ? '—' : formatEuros(client.averageTicket),
        lastPurchase: formatDate(client.lastPurchase),
        since: sinceText(monthsSince(client.lastPurchase, today)),
        status: statusView(client.status)
    };
}
