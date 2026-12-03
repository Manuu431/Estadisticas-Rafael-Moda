import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import Clients from './Clients.jsx';
import { chosen, dropdown, pickOption } from '../test/dropdown.js';

const screenSize = vi.hoisted(() => ({ mobile: false }));

vi.mock('../utils/useIsMobile.js', () => ({ useIsMobile: () => screenSize.mobile }));

// La hoja «Filtros» (Offcanvas) pregunta por matchMedia, que jsdom no tiene.
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const OPTIONS = { provinces: ['Alicante', 'Valencia'], cities: ['Oliva', 'Pego'], total: 486 };
const buyer = (id, name, status, total, lastPurchase, longAgo = false) => ({
    id, name, postal_code: '46780', city: 'Oliva', province: 'Valencia', tickets: 4, total, firstPurchase: '2015-01-01', lastPurchase,
    averageTicket: total / 4, status, longAgo
});
const CLIENTS = [
    { id: 1, name: 'Alicia Server Mas', postal_code: '03780', city: 'Pego', province: 'Alicante', status: 'sin-compras' },
    buyer(2, 'Berta Riesgo', 'riesgo', 400, '2026-02-01'),
    buyer(3, 'Carmen Perdida', 'perdida', 900, '2025-06-01'),
    buyer(4, 'Dolores Antigua', 'perdida', 3000, '2019-01-01', true),
    buyer(5, 'Elena Habitual', 'habitual', 5000, '2026-10-01')
];

vi.mock('../hooks/useFetch.js', () => ({
    useFetch: (url) => ({ data: url.endsWith('/options') ? OPTIONS : url.endsWith('/statistics/clients') || url.endsWith('/overview') || url.endsWith('/zones') ? null : CLIENTS, loading: false, error: null, refetch: () => {} })
}));

const renderAt = (path = '/clientes') => {
    const tree = () => (
        <MemoryRouter initialEntries={[path]}>
            <Routes><Route path="/clientes/:tab?" element={<Clients title="Clientes" />} /></Routes>
        </MemoryRouter>
    );
    const utils = render(tree());
    return { ...utils, rerender: () => utils.rerender(tree()) };
};

describe('Clients', () => {
    it('al pasar de móvil a escritorio no pierde los filtros puestos', () => {
        screenSize.mobile = true;
        const { rerender } = renderAt();
        pickOption('Provincia', 'Alicante');
        fireEvent.change(screen.getByLabelText('Buscar clientes'), { target: { value: 'ali' } });

        screenSize.mobile = false;
        rerender();

        expect(chosen('Provincia')).toBe('Alicante');
        expect(screen.getByLabelText('Buscar clientes')).toHaveValue('ali');
        expect(screen.getByPlaceholderText('Buscar por nombre o código postal')).toBeInTheDocument();
    });

    it('en escritorio la barra va dentro de la tarjeta y en móvil fuera de ella', () => {
        screenSize.mobile = false;
        const { unmount } = renderAt();
        expect(dropdown('Provincia').closest('.data-card')).not.toBeNull();
        unmount();

        screenSize.mobile = true;
        renderAt();
        expect(dropdown('Provincia').closest('.data-card')).toBeNull();
    });
});

describe('Clients: pestañas y «Se pierden»', () => {
    it('la pestaña «Se pierden» lleva el número de clientas en riesgo y perdidas en el último año', () => {
        screenSize.mobile = false;
        renderAt();
        expect(screen.getByRole('tab', { name: 'Lista' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('tab', { name: /Se pierden/ })).toHaveTextContent('Se pierden2');
    });

    it('por defecto, de 8 a 24 meses sin venir: primero en riesgo, luego perdidas; los meses y las compras se cambian', () => {
        screenSize.mobile = false;
        renderAt('/clientes/se-pierden');
        expect(screen.getByRole('tab', { name: /Se pierden/ })).toHaveAttribute('aria-selected', 'true');
        const table = () => screen.getByRole('table', { name: 'Clientas que se pierden' });
        const names = () => within(table()).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent);
        expect(names()).toEqual(['Berta Riesgo', 'Carmen Perdida']);
        expect(within(table()).getByText('En riesgo')).toHaveClass('client-status', 'is-risk');
        fireEvent.change(screen.getByLabelText('Meses sin venir, hasta'), { target: { value: '' } });
        expect(names()).toEqual(['Berta Riesgo', 'Carmen Perdida', 'Dolores Antigua']);
        fireEvent.change(screen.getByLabelText('Compras mínimas'), { target: { value: '5' } });
        expect(screen.queryByRole('table', { name: 'Clientas que se pierden' })).toBeNull();
        expect(screen.getByText('No hay clientas con estos filtros.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: /Volver a lo de siempre/ }));
        expect(names()).toEqual(['Berta Riesgo', 'Carmen Perdida']);
        expect(screen.queryByLabelText('Buscar clientes')).toBeNull();
    });

    it('Se pierden: ordenar desde «Más filtros»', () => {
        screenSize.mobile = false;
        renderAt('/clientes/se-pierden');
        fireEvent.change(screen.getByLabelText('Meses sin venir, hasta'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /^Más filtros/ }));
        fireEvent.click(screen.getByRole('button', { name: /Ordenar por/ }));
        fireEvent.click(screen.getByRole('option', { name: 'Más gastado' }));
        fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
        const rows = within(screen.getByRole('table', { name: 'Clientas que se pierden' })).getAllByRole('row').slice(1);
        expect(rows.map((row) => within(row).getAllByRole('cell')[0].textContent)).toEqual(['Dolores Antigua', 'Carmen Perdida', 'Berta Riesgo']);
    });

    it('Lista: el Estado filtra al momento y «Más filtros» ordena', () => {
        screenSize.mobile = false;
        renderAt();
        const names = () => within(screen.getByRole('table', { name: 'Clientes' })).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell')[0].textContent);
        expect(names()).toHaveLength(5);
        fireEvent.click(screen.getByRole('button', { name: /Estado: Todos/ }));
        fireEvent.click(screen.getByRole('option', { name: 'En riesgo' }));
        expect(names()).toEqual(['Berta Riesgo']);
        fireEvent.click(screen.getByRole('button', { name: /Estado: En riesgo/ }));
        fireEvent.click(screen.getByRole('option', { name: 'Todos' }));
        fireEvent.click(screen.getByRole('button', { name: /^Más filtros/ }));
        fireEvent.change(screen.getByLabelText('Total gastado (€), desde'), { target: { value: '500' } });
        fireEvent.click(screen.getByRole('button', { name: /Ordenar por/ }));
        fireEvent.click(screen.getByRole('option', { name: 'Más gastado' }));
        fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
        expect(names()).toEqual(['Elena Habitual', 'Dolores Antigua', 'Carmen Perdida']);
    });

    it('en móvil, lista con la etiqueta de estado', () => {
        screenSize.mobile = true;
        renderAt('/clientes/se-pierden');
        const list = screen.getByRole('list', { name: 'Clientas que se pierden' });
        expect(screen.getByRole('button', { name: /^Filtros/ })).toBeInTheDocument();
        expect(within(list).getAllByRole('listitem')).toHaveLength(2);
        expect(within(list).getByText('Perdida')).toHaveClass('is-lost');
    });

    it('la pestaña «Estadísticas» abre /clientes/estadisticas sin la barra de filtros de la lista', () => {
        screenSize.mobile = false;
        renderAt('/clientes/estadisticas');
        expect(screen.getByRole('tab', { name: 'Estadísticas' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('status', { name: 'Cargando las estadísticas de clientas' })).toBeInTheDocument();
        expect(screen.queryByRole('region', { name: 'Listado de clientes' })).toBeNull();
    });

    it('la pestaña «Zonas» abre /clientes/zonas sin la barra de filtros de la lista', () => {
        screenSize.mobile = false;
        renderAt('/clientes/zonas');
        expect(screen.getByRole('tab', { name: 'Zonas' })).toHaveAttribute('aria-selected', 'true');
        expect(screen.getByRole('status', { name: 'Cargando las zonas de las clientas' })).toBeInTheDocument();
        expect(screen.queryByRole('region', { name: 'Listado de clientes' })).toBeNull();
    });

    it('una pestaña que no existe vuelve a la lista', () => {
        screenSize.mobile = false;
        renderAt('/clientes/no-existe');
        expect(screen.getByRole('tab', { name: 'Lista' })).toHaveAttribute('aria-selected', 'true');
    });
});