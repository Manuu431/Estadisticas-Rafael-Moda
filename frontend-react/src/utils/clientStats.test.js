import { describe, expect, it } from 'vitest';
import {
    statsState, summaryKpis, countScale, yearBars, monthBars, yearNotes, frequencyRows, gapKpis, CONCENTRATION_WINDOWS, concentrationView,
    statusRows, cohortRows, roundedEuros
} from './clientStats.js';

const NBSP = ' ';

const year = (y, extra = {}) => ({
    year: y, clients: 0, newClients: 0, returning: 0, amount: 0, registeredAmount: 0, newAmount: 0, returningAmount: 0, anonymousAmount: 0,
    partial: false, firstDataYear: false, ...extra
});

const stats = {
    today: '2026-11-13',
    summary: { clients: 2193, active: 475, newThisYear: 85, year: 2026, anonymousShareLast12: 0.0537 },
    years: [
        year(2011, { clients: 431, newClients: 431, firstDataYear: true }),
        year(2025, { clients: 456, newClients: 76, returning: 380 }),
        year(2026, { clients: 405, newClients: 85, returning: 320, partial: true })
    ],
    frequency: {
        groups: [
            { key: '1', min: 1, max: 1, clients: 786, amount: 73766.88 },
            { key: '2', min: 2, max: 2, clients: 318, amount: 50876 },
            { key: '3-5', min: 3, max: 5, clients: 425, amount: 139824 },
            { key: '6-10', min: 6, max: 10, clients: 249, amount: 177766.29 },
            { key: '11-15', min: 11, max: 15, clients: 200, amount: 400000 },
            { key: '16-20', min: 16, max: 20, clients: 100, amount: 300000 },
            { key: '21+', min: 21, max: null, clients: 115, amount: 591693.3 }
        ],
        clients: 2193,
        amount: 1733926.47,
        gaps: 14381,
        medianGapDays: 83,
        medianFirstGapDays: 222
    },
    concentration: {
        last12: { clients: 475, amount: 99410.89, top10: { clients: 48, amount: 39141.58, share: 0.3937 }, top20: { clients: 95, amount: 57205.06, share: 0.5754 }, anonymousShare: 0.0537 },
        all: { clients: 2193, amount: 1733926.47, top10: { clients: 220, amount: 1073540.04, share: 0.6191 }, top20: { clients: 439, amount: 1358050.68, share: 0.7832 }, anonymousShare: 0.0688 }
    },
    statuses: [
        { key: 'habitual', clients: 270, amountLast12: 78222.73, amountAll: 790203.15 },
        { key: 'riesgo', clients: 94, amountLast12: 10870.81, amountAll: 144714.48 },
        { key: 'perdida', clients: 127, amountLast12: -200, amountAll: 143359.36 },
        { key: 'perdida-antigua', clients: 598, amountLast12: 0, amountAll: 531006.6 },
        { key: 'nueva', clients: 95, amountLast12: 9129.3, amountAll: 9129.3 },
        { key: 'ocasional', clients: 1009, amountLast12: 1188.05, amountAll: 115513.58 }
    ],
    cohorts: [
        { year: 2011, clients: 431, returned: 365, active: 113, firstDataYear: true },
        { year: 2025, clients: 0, returned: 0, active: 0, firstDataYear: false },
        { year: 2026, clients: 85, returned: 15, active: 85, firstDataYear: false }
    ]
};

describe('statsState', () => {
    it('error gana; sin datos, cargando; sin clientas con compras, vacío', () => {
        expect(statsState({ data: stats, error: new Error('x') }).kind).toBe('error');
        expect(statsState({ data: null, error: null }).kind).toBe('loading');
        expect(statsState({ data: { ...stats, summary: { ...stats.summary, clients: 0 } }, error: null })).toEqual({ kind: 'empty', message: 'Todavía no hay clientas con compras.' });
        expect(statsState({ data: stats, error: null }).kind).toBe('ready');
    });
});

describe('summaryKpis', () => {
    it('cuatro cifras con su nota', () => {
        expect(summaryKpis(stats.summary)).toEqual([
            { label: 'Clientas con compras', value: '2.193', note: 'Alguna vez' },
            { label: 'Compraron en el último año', value: '475', note: '21,7 % de todas' },
            { label: 'Nuevas en 2026', value: '85', note: 'Primera compra este año' },
            { label: 'Ventas con clienta registrada', value: '94,6 %', note: 'Últimos 12 meses' }
        ]);
    });
    it('sin parte anónima calculable: «Sin datos suficientes», nunca 0 %', () => {
        expect(summaryKpis({ ...stats.summary, anonymousShareLast12: null })[3].value).toBe('Sin datos suficientes');
    });
});

describe('countScale', () => {
    it('pasos de 1, 2 o 5 por una potencia de diez, como mucho 4 tramos', () => {
        expect(countScale(532)).toEqual({ top: 600, ticks: [0, 200, 400, 600] });
        expect(countScale(7)).toEqual({ top: 8, ticks: [0, 2, 4, 6, 8] });
        expect(countScale(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] });
        expect(countScale(0)).toEqual({ top: 4, ticks: [0, 1, 2, 3, 4] });
    });
});

describe('yearBars', () => {
    it('una barra por año con nuevas y las que vuelven; el año en curso lleva asterisco y el corto, dos cifras', () => {
        const bars = yearBars(stats.years);
        expect(bars.map((bar) => [bar.label, bar.short, bar.newClients, bar.returning])).toEqual([
            ['2011', '’11', 431, 0], ['2025', '’25', 76, 380], ['2026*', '’26*', 85, 320]
        ]);
        expect(bars[2].name).toBe('2026, hasta hoy');
        expect(bars[0].name).toBe('2011');
    });
});

describe('monthBars', () => {
    it('una barra por mes del año elegido; el mes en curso lleva asterisco y su nombre dice «hasta hoy»', () => {
        const months = [
            { month: '2026-01', clients: 30, newClients: 5, returning: 25, partial: false },
            { month: '2026-11', clients: 12, newClients: 2, returning: 10, partial: true }
        ];
        const bars = monthBars(months);
        expect(bars.map((bar) => [bar.label, bar.short, bar.newClients, bar.returning])).toEqual([
            ['ene', 'E', 5, 25], ['nov*', 'N*', 2, 10]
        ]);
        expect(bars[0].name).toBe('Enero de 2026');
        expect(bars[1].name).toBe('Noviembre de 2026, hasta hoy');
        expect(monthBars(undefined)).toEqual([]);
    });
});

describe('yearNotes', () => {
    it('explica el primer año con datos y el año en curso', () => {
        expect(yearNotes(stats.years)).toEqual([
            '2011 es el primer año con datos: todas las que compraron ese año cuentan como nuevas.',
            '* 2026, hasta hoy.'
        ]);
        expect(yearNotes([])).toEqual([]);
    });
});

describe('frequencyRows', () => {
    it('nombre, clientas con su parte y lo que gastan con su parte; la barra es la parte del dinero', () => {
        const rows = frequencyRows(stats.frequency);
        expect(rows.map((row) => row.label)).toEqual(['1 compra', '2 compras', 'De 3 a 5', 'De 6 a 10', 'De 11 a 15', 'De 16 a 20', 'Más de 20']);
        expect(rows[0]).toMatchObject({ clients: '786 clientas · 35,8 %', amount: `73.767${NBSP}€`, amountShare: '4,3 %' });
        expect(rows[6].amountShare).toBe('34,1 %');
        expect(rows[6].width).toEqual({ '--w': `${(591693.3 / 1733926.47) * 100}%` });
    });
    it('una sola clienta en singular; sin dinero, sin barra', () => {
        const rows = frequencyRows({ groups: [{ key: '1', min: 1, max: 1, clients: 1, amount: 0 }], clients: 1, amount: 0 });
        expect(rows[0].clients).toBe('1 clienta · 100,0 %');
        expect(rows[0].width).toEqual({ '--w': '0%' });
    });
});

describe('gapKpis', () => {
    it('medianas en días; sin datos, «Sin datos suficientes»', () => {
        expect(gapKpis(stats.frequency, 2011)).toEqual([
            { label: 'Entre una compra y la siguiente', value: '83 días', note: 'La mitad vuelve antes (mediana)' },
            { label: 'De la primera compra a la segunda', value: '222 días', note: 'Mediana, sin contar 2011' }
        ]);
        const empty = gapKpis({ medianGapDays: null, medianFirstGapDays: 1 }, 2011);
        expect(empty[0].value).toBe('Sin datos suficientes');
        expect(empty[1].value).toBe('1 día');
    });
});

describe('concentrationView', () => {
    it('ventanas y textos del 10 % y el 20 %', () => {
        expect(CONCENTRATION_WINDOWS.map((item) => item.value)).toEqual(['last12', 'all']);
        const view = concentrationView(stats.concentration, 'last12');
        expect(view.groups[0]).toEqual({
            label: 'El 10 % que más compra',
            value: '39,4 %',
            note: `48 de 475 clientas · 39.142${NBSP}€`,
            width: { '--w': '39.37%' }
        });
        expect(view.groups[1].value).toBe('57,5 %');
        expect(view.anonymous).toBe('5,4 %');
        expect(view.total).toBe(`475 clientas compraron · 99.411${NBSP}€`);
    });
    it('sin porcentaje: «—» y sin barra', () => {
        const view = concentrationView({ all: { clients: 0, amount: 0, top10: { clients: 0, amount: 0, share: null }, top20: { clients: 0, amount: 0, share: null }, anonymousShare: null } }, 'all');
        expect(view.groups[0].value).toBe('—');
        expect(view.groups[0].width).toEqual({ '--w': '0%' });
        expect(view.anonymous).toBe('—');
    });
});

describe('roundedEuros', () => {
    it('sin decimales, con el signo menos de verdad', () => {
        expect(roundedEuros(-200)).toBe(`−200${NBSP}€`);
        expect(roundedEuros(1234.5)).toBe(`1.235${NBSP}€`);
        expect(roundedEuros(0)).toBe(`0${NBSP}€`);
    });
});

describe('statusRows', () => {
    it('etiqueta, pastilla, clientas con su parte y lo gastado; una fila de total al final', () => {
        const { rows, total } = statusRows(stats.statuses);
        expect(rows.map((row) => row.label)).toEqual(['Habitual', 'En riesgo', 'Perdida', 'Perdida', 'Nueva', 'Ocasional']);
        expect(rows.map((row) => row.detail)).toEqual([null, null, 'De 12 a 24 meses sin venir', 'Más de 2 años sin venir', null, null]);
        expect(rows[3].className).toBe('client-status is-lost');
        expect(rows[0]).toMatchObject({ clients: '270', clientShare: '12,3 %', last12: `78.223${NBSP}€`, all: `790.203${NBSP}€` });
        expect(rows[2].last12).toBe(`−200${NBSP}€`);
        expect(total).toEqual({ clients: '2.193', last12: `99.211${NBSP}€`, all: `1.733.926${NBSP}€` });
    });
});

describe('cohortRows', () => {
    it('del año más reciente al más antiguo, con número y porcentaje; sin clientas, guiones', () => {
        const rows = cohortRows(stats.cohorts);
        expect(rows.map((row) => row.label)).toEqual(['2026', '2025', '2011*']);
        expect(rows[2]).toMatchObject({ clients: '431', returned: '365', returnedShare: '84,7 %', active: '113', activeShare: '26,2 %' });
        expect(rows[1]).toMatchObject({ clients: '0', returnedShare: '—', activeShare: '—' });
    });
});
