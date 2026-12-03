import { formatEuros, formatFraction, formatNumber } from './format.js';
import { formatBucketRange } from './compare.js';
import { roundedEuros } from './clientStats.js';

// Pestaña «Estadísticas» de Clientes, ideas 8 y 9: registradas frente a anónimas (/api/statistics/clients/groups) y clientas
// en campañas (/api/statistics/clients/campaigns). Las cuentas las hace el servidor (backend utils/clientGroups.js y
// utils/clientCampaigns.js); aquí solo se convierten en textos para pintar.

// Estado de un bloque con su propia petición. Un error gana a los datos antiguos.
export function blockState({ data, error }) {
    if (error) return 'error';
    if (!data) return 'loading';
    return 'ready';
}

// Una parte (fracción) con un decimal y el «−» tipográfico; null es una raya, nunca un 0 inventado.
export function shareText(value) {
    if (value === null || value === undefined) return '—';
    return value < 0 ? `−${formatFraction(-value)}` : formatFraction(value);
}

const GROUP_KEYS = ['registered', 'anonymous'];

// ¿Hay algo que enseñar en esta ventana? Sin tickets ni importe en los dos grupos, no.
export const hasSales = (view) => GROUP_KEYS.some((key) => view[key].tickets > 0 || view[key].amount !== 0);

// Resumen de cada grupo, una fila por cifra (así cabe igual en escritorio y en móvil). Lo devuelto va aparte: el
// importe «Vendido» ya es neto (las devoluciones restan), como en el resto de la app.
export function summaryRows(view) {
    const share = view.registeredShare;
    const row = (key, label, value) => ({ key, label, registered: value('registered'), anonymous: value('anonymous') });
    return [
        row('amount', 'Vendido', (key) => roundedEuros(view[key].amount)),
        row('share', 'Parte de las ventas', (key) => (share === null ? '—' : formatFraction(key === 'registered' ? share : 1 - share))),
        row('average', 'Ticket medio', (key) => (view[key].averageTicket === null ? '—' : formatEuros(view[key].averageTicket))),
        row('tickets', 'Tickets', (key) => formatNumber(view[key].tickets)),
        row('returns', 'Devuelto', (key) => roundedEuros(view[key].returns))
    ];
}

const cell = (part) => ({ share: shareText(part.share), amount: roundedEuros(part.amount) });

const SECTION_LABELS = { mujer: 'Mujer', hombre: 'Hombre', unisex: 'Unisex' };

export function sectionRows(view) {
    return view.sections.map((row) => ({
        key: row.key,
        label: SECTION_LABELS[row.key] ?? row.key,
        registered: cell(row.registered),
        anonymous: cell(row.anonymous)
    }));
}

export function familyRows(view) {
    return view.families.map((row) => ({
        key: row.other ? 'other' : row.name,
        label: row.other ? 'Otras familias' : row.name,
        registered: cell(row.registered),
        anonymous: cell(row.anonymous)
    }));
}

const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;

// Ediciones de campaña, en el orden del servidor (la más reciente primero).
export function campaignRows(editions) {
    return editions.map((row) => ({
        key: row.id,
        label: `${row.name}${row.firstDataYear ? '*' : ''}`,
        dates: formatBucketRange({ from: row.start, to: row.end }),
        inProgress: row.inProgress,
        clients: formatNumber(row.clients),
        clientsText: plural(row.clients, 'clienta', 'clientas'),
        newClients: formatNumber(row.newClients),
        newText: plural(row.newClients, 'nueva', 'nuevas'),
        newShare: shareText(row.newShare),
        returning: formatNumber(row.returning)
    }));
}

export function campaignNotes(editions, firstDataYear) {
    const notes = ['Nueva: su primera compra fue durante la campaña.'];
    if (firstDataYear && editions.some((row) => row.firstDataYear)) {
        notes.push(`* ${firstDataYear} es el primer año con datos: todas las que compraron cuentan como nuevas.`);
    }
    if (editions.some((row) => row.inProgress)) notes.push('La campaña en curso cuenta hasta hoy.');
    return notes;
}
