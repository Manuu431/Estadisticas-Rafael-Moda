import { barWidth, formatEurosRound, formatFraction, formatNumber, formatShare } from './format.js';
import { statusView } from './clientStatus.js';
import { SHORT_MONTHS, formatMonthOfYear } from './dates.js';

// Pestaña «Estadísticas» de Clientes (F7, tanda 3). Las cuentas las hace el servidor (backend utils/clientStats.js); aquí
// solo se convierten en textos y medidas para pintar. Ver docs/adaptacion/F7-ESTADISTICAS.md.

const NO_DATA = 'Sin datos suficientes';
const plural = (n, one, many) => `${formatNumber(n)} ${n === 1 ? one : many}`;
const fraction = (value) => (value === null || value === undefined ? '—' : formatFraction(value));

// Importe redondeado al euro, con el signo menos tipográfico (una devolución puede dejar un grupo en negativo).
export const roundedEuros = (value) => (value < 0 ? `−${formatEurosRound(-value)}` : formatEurosRound(value));

export function statsState({ data, error }) {
    if (error) return { kind: 'error' };
    if (!data) return { kind: 'loading' };
    if (data.summary.clients === 0) return { kind: 'empty', message: 'Todavía no hay clientas con compras.' };
    return { kind: 'ready' };
}

export function summaryKpis(summary) {
    const registered = summary.anonymousShareLast12 === null ? null : 1 - summary.anonymousShareLast12;
    return [
        { label: 'Clientas con compras', value: formatNumber(summary.clients), note: 'Alguna vez' },
        { label: 'Compraron en el último año', value: formatNumber(summary.active), note: `${formatShare(summary.active, summary.clients)} de todas` },
        { label: `Nuevas en ${summary.year}`, value: formatNumber(summary.newThisYear), note: 'Primera compra este año' },
        { label: 'Ventas con clienta registrada', value: registered === null ? NO_DATA : formatFraction(registered), note: 'Últimos 12 meses' }
    ];
}

// Eje Y de recuentos (clientas): pasos de 1, 2 o 5 por una potencia de diez, con 4 tramos como mucho.
const COUNT_BASES = [1, 2, 5];
const COUNT_INTERVALS = 4;

export function countScale(peak) {
    if (!(peak > 0)) return { top: COUNT_INTERVALS, ticks: [0, 1, 2, 3, 4] };
    let step = 0;
    for (let power = 0; step === 0; power += 1) {
        step = COUNT_BASES.map((base) => base * 10 ** power).find((size) => peak / size <= COUNT_INTERVALS) ?? 0;
    }
    const top = Math.ceil(peak / step) * step;
    return { top, ticks: Array.from({ length: top / step + 1 }, (_, index) => index * step) };
}

// Una barra por año: nuevas (primera compra ese año) abajo y las que ya habían comprado encima.
export function yearBars(years) {
    return years.map((row) => {
        const mark = row.partial ? '*' : '';
        return {
            ...row,
            label: `${row.year}${mark}`,
            short: `’${String(row.year).slice(2)}${mark}`,
            name: row.partial ? `${row.year}, hasta hoy` : String(row.year)
        };
    });
}

// Los meses de un año (al pulsar su barra): misma forma que yearBars. Etiqueta «ene» (en móvil, la inicial) y nombre completo
// para el tooltip; el mes en curso, con asterisco y «hasta hoy».
const MONTH_LETTERS = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
export function monthBars(months) {
    return (months ?? []).map((row) => {
        const index = Number(row.month.slice(5, 7)) - 1;
        const date = new Date(Number(row.month.slice(0, 4)), index, 1);
        const mark = row.partial ? '*' : '';
        const name = formatMonthOfYear(date);
        return {
            ...row,
            label: `${SHORT_MONTHS[index]}${mark}`,
            short: `${MONTH_LETTERS[index]}${mark}`,
            name: `${name.charAt(0).toUpperCase()}${name.slice(1)}${row.partial ? ', hasta hoy' : ''}`
        };
    });
}

export function yearNotes(years) {
    const notes = [];
    const first = years.find((row) => row.firstDataYear);
    if (first) notes.push(`${first.year} es el primer año con datos: todas las que compraron ese año cuentan como nuevas.`);
    const current = years.find((row) => row.partial);
    if (current) notes.push(`* ${current.year}, hasta hoy.`);
    return notes;
}

const FREQUENCY_LABELS = {
    1: '1 compra', 2: '2 compras', '3-5': 'De 3 a 5', '6-10': 'De 6 a 10', '11-15': 'De 11 a 15', '16-20': 'De 16 a 20', '21+': 'Más de 20'
};

// Grupos por número de compras. La barra es la parte de lo que compran las registradas, que es lo que se compara con la
// parte de clientas: pocas clientas que vienen mucho suelen hacer la mayor parte del dinero.
export function frequencyRows(frequency) {
    return frequency.groups.map((group) => ({
        key: group.key,
        label: FREQUENCY_LABELS[group.key] ?? group.key,
        clients: `${plural(group.clients, 'clienta', 'clientas')} · ${formatShare(group.clients, frequency.clients)}`,
        amount: roundedEuros(group.amount),
        amountShare: formatShare(group.amount, frequency.amount),
        width: barWidth(Math.max(group.amount, 0), frequency.amount)
    }));
}

const daysText = (days) => (days === null || days === undefined ? NO_DATA : plural(days, 'día', 'días'));

export function gapKpis(frequency, firstDataYear) {
    return [
        { label: 'Entre una compra y la siguiente', value: daysText(frequency.medianGapDays), note: 'La mitad vuelve antes (mediana)' },
        {
            label: 'De la primera compra a la segunda',
            value: daysText(frequency.medianFirstGapDays),
            note: firstDataYear ? `Mediana, sin contar ${firstDataYear}` : 'Mediana'
        }
    ];
}

export const CONCENTRATION_WINDOWS = [
    { value: 'last12', label: 'Últimos 12 meses' },
    { value: 'all', label: 'Desde siempre' }
];

const shareWidth = (share) => ({ '--w': `${share > 0 ? Math.round(share * 10000) / 100 : 0}%` });

export function concentrationView(concentration, windowKey) {
    const data = concentration[windowKey];
    const group = (label, top) => ({
        label,
        value: fraction(top.share),
        note: `${formatNumber(top.clients)} de ${plural(data.clients, 'clienta', 'clientas')} · ${roundedEuros(top.amount)}`,
        width: shareWidth(top.share)
    });
    return {
        groups: [group('El 10 % que más compra', data.top10), group('El 20 % que más compra', data.top20)],
        anonymous: fraction(data.anonymousShare),
        total: `${plural(data.clients, 'clienta compró', 'clientas compraron')} · ${roundedEuros(data.amount)}`
    };
}

// Las dos filas de perdidas llevan la misma pastilla («Perdida») y debajo cuánto llevan sin venir.
const STATUS_DETAILS = { perdida: 'De 12 a 24 meses sin venir', 'perdida-antigua': 'Más de 2 años sin venir' };

export function statusRows(statuses) {
    const clients = statuses.reduce((sum, row) => sum + row.clients, 0);
    const sum = (key) => statuses.reduce((total, row) => total + Math.round(row[key] * 100), 0) / 100;
    const rows = statuses.map((row) => {
        const view = statusView(row.key === 'perdida-antigua' ? 'perdida' : row.key);
        return {
            key: row.key,
            label: view.label,
            detail: STATUS_DETAILS[row.key] ?? null,
            className: view.className,
            clients: formatNumber(row.clients),
            clientShare: formatShare(row.clients, clients),
            last12: roundedEuros(row.amountLast12),
            all: roundedEuros(row.amountAll)
        };
    });
    return { rows, total: { clients: formatNumber(clients), last12: roundedEuros(sum('amountLast12')), all: roundedEuros(sum('amountAll')) } };
}

// Por año de la primera compra, del más reciente al más antiguo.
export function cohortRows(cohorts) {
    const share = (part, total) => (total > 0 ? formatShare(part, total) : '—');
    return [...cohorts].reverse().map((row) => ({
        year: row.year,
        label: `${row.year}${row.firstDataYear ? '*' : ''}`,
        clients: formatNumber(row.clients),
        returned: formatNumber(row.returned),
        returnedShare: share(row.returned, row.clients),
        active: formatNumber(row.active),
        activeShare: share(row.active, row.clients)
    }));
}
