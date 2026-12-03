import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ClientZones from './ClientZones.jsx';

const fetchResult = vi.hoisted(() => ({ value: null, urls: [], refetch: null }));

vi.mock('../../hooks/useFetch.js', () => ({
    useFetch: (url) => {
        fetchResult.urls.push(url);
        return { data: null, error: null, refetch: fetchResult.refetch, ...fetchResult.value };
    }
}));

// Invented data.
const group = (extra) => ({ clients: 0, active: 0, tickets: 0, total: 0, share: null, ...extra });

const ZONES = {
    shop: { city: 'Villa Uno', province: 'Provincia A' },
    summary: { clients: 200, active: 80, tickets: 900, total: 10000, noProvince: { clients: 10, tickets: 20, total: 500 }, noPostalCode: { clients: 0, tickets: 0, total: 0 } },
    areas: [
        { key: 'local', name: 'x', ...group({ clients: 100, active: 50, total: 6000, share: 0.6 }) },
        { key: 'provincia', name: 'x', ...group({ clients: 60, total: 3000, share: 0.3 }) },
        { key: 'fuera', name: 'x', ...group({ clients: 30, total: 800, share: 0.08 }) },
        { key: 'sinZona', name: 'x', ...group({ clients: 10, total: 200, share: 0.02 }) }
    ],
    provinces: [{ name: 'Provincia A', ...group({ clients: 160, total: 9000, share: 0.9 }) }],
    cities: Array.from({ length: 12 }, (_, i) => ({ name: `Pueblo ${i + 1}`, province: 'Provincia A', ...group({ clients: 10, active: 4, tickets: 30, total: 1000 - i, share: 0.1 }) })),
    postalCodes: [{ code: '123', province: 'Provincia A', ...group({ clients: 150, total: 8000, share: 0.8 }) }]
};

beforeEach(() => {
    fetchResult.value = { data: ZONES };
    fetchResult.urls = [];
    fetchResult.refetch = vi.fn();
});

describe('ClientZones', () => {
    it('pide /api/statistics/clients/zones y pinta resumen, zonas, provincias, códigos y poblaciones', () => {
        render(<ClientZones mobile={false} />);
        expect(fetchResult.urls[0]).toMatch(/\/statistics\/clients\/zones$/);
        expect(screen.getByRole('region', { name: 'Resumen de zonas' })).toHaveTextContent('Clientas con compras');
        const areas = screen.getByRole('list', { name: 'Clientas por zona' });
        expect(within(areas).getByText('En Villa Uno')).toBeInTheDocument();
        expect(within(areas).getByText('Resto de Provincia A')).toBeInTheDocument();
        expect(within(screen.getByRole('list', { name: 'Provincias' })).getByText('Provincia A')).toBeInTheDocument();
        expect(within(screen.getByRole('list', { name: 'Códigos postales' })).getByText('123xx')).toBeInTheDocument();
        expect(screen.getByText('10 clientas sin provincia no salen en esta lista.')).toBeInTheDocument();
    });

    it('la tabla de poblaciones pagina de 10 en 10', () => {
        render(<ClientZones mobile={false} />);
        const table = screen.getByRole('table', { name: 'Clientas por población' });
        expect(within(table).getAllByRole('row')).toHaveLength(11);
        fireEvent.click(screen.getByRole('button', { name: 'Página siguiente' }));
        expect(within(table).getAllByRole('row')).toHaveLength(3);
        expect(within(table).getByText('Pueblo 12')).toBeInTheDocument();
    });

    it('en móvil, las poblaciones van en lista', () => {
        render(<ClientZones mobile />);
        expect(screen.queryByRole('table')).toBeNull();
        expect(within(screen.getByRole('list', { name: 'Clientas por población' })).getAllByRole('listitem')).toHaveLength(10);
    });

    it('cargando: siluetas, nunca ceros', () => {
        fetchResult.value = { data: null };
        render(<ClientZones mobile={false} />);
        expect(screen.getByRole('status', { name: 'Cargando las zonas de las clientas' })).toBeInTheDocument();
        expect(screen.queryByText('0')).toBeNull();
    });

    it('error: CardError con Reintentar', () => {
        fetchResult.value = { data: null, error: new Error('x') };
        render(<ClientZones mobile={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
        expect(fetchResult.refetch).toHaveBeenCalled();
    });

    it('sin clientas con compras: mensaje de vacío', () => {
        fetchResult.value = { data: { ...ZONES, summary: { ...ZONES.summary, clients: 0 } } };
        render(<ClientZones mobile={false} />);
        expect(screen.getByText('Todavía no hay clientas con compras.')).toBeInTheDocument();
    });
});
