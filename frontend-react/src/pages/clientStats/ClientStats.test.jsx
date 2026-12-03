import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ClientStats from './ClientStats.jsx';

const fetchResult = vi.hoisted(() => ({ value: null, groups: null, campaigns: null, urls: [], refetch: null }));

// Cada petición, su respuesta: /groups y /campaigns (ideas 8 y 9) tienen la suya; el resto, la del overview.
vi.mock('../../hooks/useFetch.js', () => ({
    useFetch: (url) => {
        fetchResult.urls.push(url);
        const value = url.endsWith('/groups') ? fetchResult.groups : url.endsWith('/campaigns') ? fetchResult.campaigns : fetchResult.value;
        return { data: null, error: null, refetch: fetchResult.refetch, ...value };
    }
}));

// Invented data.
const year = (y, clients, newClients, extra = {}) => ({
    year: y, clients, newClients, returning: clients - newClients, amount: 1000, registeredAmount: 900, newAmount: 300, returningAmount: 600,
    anonymousAmount: 100, partial: false, firstDataYear: false, ...extra
});

const STATS = {
    today: '2026-11-13',
    summary: { clients: 120, active: 40, newThisYear: 9, year: 2026, anonymousShareLast12: 0.1 },
    years: Array.from({ length: 10 }, (_, index) => year(2017 + index, 50 + index, 10, {
        firstDataYear: index === 0,
        partial: index === 9,
        months: index === 9 ? [
            { month: '2026-10', clients: 20, newClients: 3, returning: 17, partial: false },
            { month: '2026-11', clients: 8, newClients: 1, returning: 7, partial: true }
        ] : []
    })),
    frequency: {
        groups: [
            { key: '1', min: 1, max: 1, clients: 50, amount: 2000 },
            { key: '2', min: 2, max: 2, clients: 30, amount: 3000 },
            { key: '3-5', min: 3, max: 5, clients: 20, amount: 5000 },
            { key: '6-10', min: 6, max: 10, clients: 15, amount: 8000 },
            { key: '11+', min: 11, max: null, clients: 5, amount: 12000 }
        ],
        clients: 120, amount: 30000, gaps: 300, medianGapDays: 61, medianFirstGapDays: 150
    },
    concentration: {
        last12: { clients: 40, amount: 6000, top10: { clients: 4, amount: 2220, share: 0.37 }, top20: { clients: 8, amount: 3600, share: 0.6 }, anonymousShare: 0.1 },
        all: { clients: 120, amount: 30000, top10: { clients: 12, amount: 18000, share: 0.6 }, top20: { clients: 24, amount: 24900, share: 0.83 }, anonymousShare: 0.2 }
    },
    statuses: [
        { key: 'habitual', clients: 20, amountLast12: 4000, amountAll: 15000 },
        { key: 'riesgo', clients: 5, amountLast12: 500, amountAll: 3000 },
        { key: 'perdida', clients: 10, amountLast12: 0, amountAll: 4000 },
        { key: 'perdida-antigua', clients: 30, amountLast12: 0, amountAll: 5000 },
        { key: 'nueva', clients: 9, amountLast12: 900, amountAll: 900 },
        { key: 'ocasional', clients: 46, amountLast12: 600, amountAll: 2100 }
    ],
    cohorts: Array.from({ length: 10 }, (_, index) => ({ year: 2017 + index, clients: 10, returned: 5, active: 2, firstDataYear: index === 0 }))
};

const side = (amount, share) => ({ amount, share });
const groupView = (registeredAmount) => ({
    registered: { amount: registeredAmount, tickets: 100, units: 150, averageTicket: 90, returns: 120 },
    anonymous: { amount: 1000, tickets: 20, units: 25, averageTicket: 50, returns: 0 },
    registeredShare: registeredAmount / (registeredAmount + 1000),
    sections: [
        { key: 'mujer', registered: side(7000, 0.7778), anonymous: side(600, 0.6) },
        { key: 'hombre', registered: side(1500, 0.1667), anonymous: side(400, 0.4) },
        { key: 'unisex', registered: side(500, 0.0556), anonymous: side(0, 0) }
    ],
    families: [
        { name: 'Vestidos', other: false, registered: side(5000, 0.6), anonymous: side(300, 0.3) },
        { name: null, other: true, registered: side(3000, 0.4), anonymous: side(700, 0.7) }
    ]
});
const GROUPS = { today: '2026-12-03', from: '2025-12-03', last12: groupView(9000), all: groupView(99000) };
const edition = (id, start, extra = {}) => ({
    id, name: `Rebajas ${start.slice(0, 4)}`, typeName: 'Rebajas', start, end: `${start.slice(0, 4)}-02-28`,
    inProgress: false, firstDataYear: false, clients: 40, newClients: 4, returning: 36, newShare: 0.1, ...extra
});
const CAMPAIGNS = {
    today: '2026-12-03',
    firstDataYear: 2011,
    editions: Array.from({ length: 12 }, (_, index) => edition(index + 1, `${2026 - index}-01-07`, { firstDataYear: index === 11, inProgress: index === 0 }))
};

beforeEach(() => {
    fetchResult.value = { data: STATS };
    fetchResult.groups = { data: GROUPS };
    fetchResult.campaigns = { data: CAMPAIGNS };
    fetchResult.urls = [];
    fetchResult.refetch = vi.fn();
});

describe('ClientStats', () => {
    it('pide /statistics/clients/overview sin parámetros y pinta las seis partes', () => {
        render(<ClientStats />);
        expect(fetchResult.urls[0]).toMatch(/\/statistics\/clients\/overview$/);
        expect(screen.getByLabelText('Resumen de clientas')).toHaveTextContent('Clientas con compras120');
        expect(screen.getByRole('img', { name: /Nuevas y que vuelven, por año\. En 2026, hasta hoy: 10 nuevas y 49/ })).toBeInTheDocument();
        expect(screen.getByText('2017 es el primer año con datos: todas las que compraron ese año cuentan como nuevas.')).toBeInTheDocument();
        expect(screen.getByRole('list', { name: 'Clientas por número de compras' }).children).toHaveLength(5); // los grupos que manda el servidor
        expect(screen.getByText('61 días')).toBeInTheDocument();
        expect(screen.getByRole('table', { name: 'Clientas por estado' })).toHaveTextContent('Más de 2 años sin venir');
        expect(screen.getByRole('table', { name: 'Clientas por año de su primera compra' })).toBeInTheDocument();
    });

    it('nuevas y que vuelven: elegir un año enseña sus meses y «Todos los años» vuelve', () => {
        render(<ClientStats />);
        fireEvent.click(screen.getByRole('button', { name: 'Año: Todos' }));
        fireEvent.click(screen.getByRole('option', { name: '2026' }));
        expect(screen.getByRole('img', { name: /Nuevas y que vuelven en 2026, por mes\. En Noviembre de 2026, hasta hoy: 1 nuevas y 7/ })).toBeInTheDocument();
        expect(screen.getByText('* Noviembre de 2026, hasta hoy.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Todos los años/ }));
        expect(screen.getByRole('img', { name: /Nuevas y que vuelven, por año/ })).toBeInTheDocument();
    });

    it('concentración: últimos 12 meses por defecto y «Desde siempre» al pulsarlo', () => {
        render(<ClientStats />);
        expect(screen.getByText('37,0 %')).toBeInTheDocument();
        const control = () => within(screen.getByRole('group', { name: 'Periodo de la concentración' })).getByRole('button', { name: 'Desde siempre' });
        fireEvent.click(control());
        expect(control()).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByText('83,0 %')).toBeInTheDocument();
    });

    it('cohortes: de 8 en 8, la más reciente primero, con paginación', () => {
        render(<ClientStats />);
        const table = screen.getByRole('table', { name: 'Clientas por año de su primera compra' });
        const rows = within(table).getAllByRole('row');
        expect(rows).toHaveLength(9);
        expect(rows[1]).toHaveTextContent('2026');
        expect(screen.getByText(/Mostrando 1–8 de 10 años/)).toBeInTheDocument();
        fireEvent.click(within(table.closest('section')).getByRole('button', { name: 'Página siguiente' }));
        expect(within(screen.getByRole('table', { name: 'Clientas por año de su primera compra' })).getAllByRole('row')[2]).toHaveTextContent('2017*');
    });

    it('en móvil, el estado es una lista', () => {
        render(<ClientStats mobile />);
        expect(screen.getByRole('list', { name: 'Clientas por estado' }).children).toHaveLength(6);
        expect(screen.queryByRole('table', { name: 'Clientas por estado' })).toBeNull();
    });

    it('cargando: siluetas, nunca ceros', () => {
        fetchResult.value = { data: null };
        render(<ClientStats />);
        expect(screen.getByRole('status', { name: 'Cargando las estadísticas de clientas' })).toBeInTheDocument();
        expect(screen.queryByText('0')).toBeNull();
    });

    it('error: «Reintentar» repite la petición', () => {
        fetchResult.value = { data: STATS, error: new Error('boom') };
        render(<ClientStats />);
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
        expect(fetchResult.refetch).toHaveBeenCalled();
        expect(screen.queryByLabelText('Resumen de clientas')).toBeNull();
    });

    it('registradas y anónimas: pide /groups, últimos 12 meses por defecto y «Desde siempre» al pulsarlo', () => {
        render(<ClientStats />);
        expect(fetchResult.urls.some((url) => /\/statistics\/clients\/groups$/.test(url))).toBe(true);
        const summary = screen.getByRole('table', { name: 'Resumen de registradas y anónimas' });
        expect(summary).toHaveTextContent('Vendido9.000 €1.000 €');
        expect(summary).toHaveTextContent('Ticket medio90,00 €50,00 €');
        expect(screen.getByRole('table', { name: 'Parte de cada sección' })).toHaveTextContent('Mujer77,8 %');
        expect(screen.getByRole('table', { name: 'Parte de cada familia' })).toHaveTextContent('Otras familias');
        fireEvent.click(within(screen.getByRole('group', { name: 'Periodo de registradas y anónimas' })).getByRole('button', { name: 'Desde siempre' }));
        expect(screen.getByRole('table', { name: 'Resumen de registradas y anónimas' })).toHaveTextContent('Vendido99.000 €');
    });

    it('registradas y anónimas: cargando, error y sin ventas, solo en su tarjeta', () => {
        fetchResult.groups = { data: null };
        const { unmount } = render(<ClientStats />);
        expect(screen.getByRole('status', { name: 'Cargando registradas y anónimas' })).toBeInTheDocument();
        expect(screen.getByLabelText('Resumen de clientas')).toBeInTheDocument();
        unmount();
        fetchResult.groups = { data: GROUPS, error: new Error('boom') };
        const second = render(<ClientStats />);
        expect(screen.queryByRole('table', { name: 'Resumen de registradas y anónimas' })).toBeNull();
        expect(screen.getByRole('table', { name: 'Clientas por campaña' })).toBeInTheDocument();
        second.unmount();
        const empty = { amount: 0, tickets: 0, units: 0, averageTicket: null, returns: 0 };
        fetchResult.groups = { data: { ...GROUPS, last12: { ...GROUPS.last12, registered: empty, anonymous: empty, registeredShare: null } } };
        render(<ClientStats />);
        expect(screen.getByText('No hay ventas en este periodo.')).toBeInTheDocument();
    });

    it('clientas en campañas: de 10 en 10, la más reciente primero, con la nota y la edición en curso', () => {
        render(<ClientStats />);
        const rows = within(screen.getByRole('table', { name: 'Clientas por campaña' })).getAllByRole('row');
        expect(rows).toHaveLength(11);
        expect(rows[1]).toHaveTextContent('Rebajas 2026');
        expect(rows[1]).toHaveTextContent('En curso');
        expect(rows[1]).toHaveTextContent('10,0 %');
        expect(screen.getByText(/Mostrando 1–10 de 12 campañas/)).toBeInTheDocument();
        const card = screen.getByRole('table', { name: 'Clientas por campaña' }).closest('section');
        expect(screen.getByText(/Nueva: su primera compra fue durante la campaña\./)).toHaveTextContent('2011 es el primer año con datos');
        fireEvent.click(within(card).getByRole('button', { name: 'Página siguiente' }));
        expect(within(screen.getByRole('table', { name: 'Clientas por campaña' })).getAllByRole('row')[2]).toHaveTextContent('Rebajas 2015*');
    });

    it('clientas en campañas: en móvil es una lista; sin campañas, un mensaje', () => {
        const { unmount } = render(<ClientStats mobile />);
        const list = screen.getByRole('list', { name: 'Clientas por campaña' });
        expect(list.children).toHaveLength(10);
        expect(list.children[0]).toHaveTextContent('40 clientas');
        unmount();
        fetchResult.campaigns = { data: { ...CAMPAIGNS, editions: [] } };
        render(<ClientStats />);
        expect(screen.getByText('Todavía no hay campañas que hayan empezado.')).toBeInTheDocument();
    });

    it('sin clientas con compras: un mensaje', () => {
        fetchResult.value = { data: { ...STATS, summary: { ...STATS.summary, clients: 0 } } };
        render(<ClientStats />);
        expect(screen.getByText('Todavía no hay clientas con compras.')).toBeInTheDocument();
    });
});
