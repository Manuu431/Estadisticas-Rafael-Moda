import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Cash from './Cash.jsx';
import CashFigures from '../controlPanel/cards/CashFigures.jsx';

const mocks = vi.hoisted(() => ({ mobile: false, cash: null, pending: null, calls: [] }));

vi.mock('../../utils/useIsMobile.js', () => ({ useIsMobile: () => mocks.mobile }));

// La hoja «Filtros» (Offcanvas) pregunta por matchMedia, que jsdom no tiene.
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
vi.mock('../../hooks/useFetch.js', () => ({
    useFetch: (url, params) => {
        if (url) mocks.calls.push([url, params]);
        const source = url?.endsWith('/statistics/cash') ? mocks.cash : url?.endsWith('/statistics/pending') ? mocks.pending : { data: [] };
        return { settled: true, loading: false, error: null, refetch: () => {}, ...source };
    }
}));

const TOTALS = { sold: 1000, cashed: 900, returned: 20, net: 880, difference: -120, cash: 400, card: 300, bizum: 150, cheques: 50, other: 0, vouchers: 35 };
const DAYS = Array.from({ length: 9 }, (_, index) => ({ date: `2026-11-${String(index + 1).padStart(2, '0')}`, sold: 100, cashed: 90, returned: 0, net: 90, difference: -10, cash: 40, card: 30, bizum: 10, cheques: 10, other: 0 }));
const ticket = (id, extra = {}) => ({
    id, date: '2026-09-01', number: `T-${id}`, client: id % 2 ? 'Ana Mas' : null, total: 100, cashed: 40, pending: 60, daysSince: 70, lost: false,
    items: [{ name: 'Abrigo', size: 'M', color: 'Marino', units: 1, amount: 100 }], payments: [{ date: '2026-09-01', method: 105, amount: 40 }], ...extra
});
const PENDING = { total: 120, lostTotal: 200, lostCount: 2, clients: [{ client: 'Ana Mas', tickets: 1, pending: 60 }, { client: null, tickets: 1, pending: 60 }] };

beforeEach(() => {
    mocks.mobile = false;
    mocks.calls = [];
    mocks.cash = { data: { from: '2026-01-01', to: '2026-11-10', totals: TOTALS, days: DAYS } };
    mocks.pending = { data: { ...PENDING, tickets: [ticket(1), ticket(2)] } };
});

const renderCash = () => render(<MemoryRouter><Cash title="Cobros" /></MemoryRouter>);

describe('Cobros: bloque Cobrado', () => {
    it('enseña el neto en caja, el reparto por forma (con Cheques), la tabla día a día y la línea de vales', () => {
        renderCash();
        const block = screen.getByText('Cobrado', { selector: 'h2' }).closest('section');
        expect(within(block).getByText('Neto en caja', { selector: '.panel-label' })).toBeInTheDocument();
        expect(within(block).getByText(/880,00/, { selector: '.panel-stat' })).toBeInTheDocument();
        expect(within(block).getByText('Efectivo', { selector: '.panel-label' })).toBeInTheDocument();
        expect(within(block).getByText('Cheques', { selector: '.panel-label' })).toBeInTheDocument();
        expect(within(block).queryByText('Otros', { selector: '.panel-label' })).toBeNull();
        expect(within(block).getByRole('columnheader', { name: 'Neto' })).toBeInTheDocument();
        expect(within(block).getByRole('table', { name: 'Cobros día a día' })).toBeInTheDocument();
        expect(within(block).getByText('Mostrando 1–7 de 9 días')).toBeInTheDocument();
        expect(within(block).getByText(/Vales de la tienda: 35,00/)).toBeInTheDocument();
        expect(within(block).getAllByText(/−10,00/, { selector: '.cash-diff' })[0]).toHaveClass('is-negative');
    });

    it('pide /cash con from y to', () => {
        renderCash();
        const call = mocks.calls.find(([url]) => url.endsWith('/statistics/cash'));
        expect(Object.keys(call[1]).sort()).toEqual(['from', 'to']);
    });

    it('cargando dibuja siluetas, no ceros; con error, el CardError', () => {
        mocks.cash = { settled: false, loading: true, data: null };
        const { unmount } = renderCash();
        const block = screen.getByText('Cobrado', { selector: 'h2' }).closest('section');
        expect(within(block).getByRole('status', { name: 'Cargando los cobros' })).toBeInTheDocument();
        expect(within(block).queryByText(/€/)).toBeNull();
        unmount();
        mocks.cash = { error: new Error('x'), data: null };
        renderCash();
        expect(screen.getAllByText('No se han podido cargar estos datos.').length).toBeGreaterThan(0);
    });

    it('sin ventas ni cobros dice que no hay nada en el periodo', () => {
        mocks.cash = { data: { totals: { ...TOTALS, sold: 0, cashed: 0, returned: 0 }, days: [] } };
        renderCash();
        expect(screen.getByText('No hay ventas ni cobros en este periodo.')).toBeInTheDocument();
    });
});

describe('Cobros: pendientes', () => {
    it('por defecto, sin los perdidos y con su nota; el interruptor pide all=1 y marca los perdidos', () => {
        renderCash();
        expect(screen.getByText(/Sin contar 200,00.*de 2 tickets de hace más de dos años/)).toBeInTheDocument();
        expect(mocks.calls.some(([url, params]) => url.endsWith('/statistics/pending') && params.all === 0)).toBe(true);
        fireEvent.click(screen.getByRole('button', { name: /Ver también los perdidos/ }));
        expect(mocks.calls.some(([url, params]) => url.endsWith('/statistics/pending') && params.all === 1)).toBe(true);
        expect(screen.getByRole('button', { name: /Ver también los perdidos/ })).toHaveAttribute('aria-pressed', 'true');
    });

    it('un ticket perdido lleva la etiqueta «Perdido»', () => {
        mocks.pending = { data: { ...PENDING, tickets: [ticket(1, { lost: true }), ticket(2)] } };
        renderCash();
        expect(screen.getAllByText('Perdido')).toHaveLength(1);
    });

    it('lista lo que debe cada persona, con las ventas sin clienta como «Sin registrar»', () => {
        renderCash();
        const list = screen.getByRole('list', { name: 'Pendiente por persona' });
        expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
            expect.stringMatching(/^Ana Mas.*1 ticket60,00/), expect.stringMatching(/^Sin registrar.*1 ticket60,00/)
        ]);
    });

    it('pulsar una fila enseña sus prendas y sus pagos, y solo hay una abierta', () => {
        renderCash();
        const toggles = screen.getAllByRole('button', { name: /Detalle del ticket/ });
        fireEvent.click(toggles[0]);
        expect(toggles[0]).toHaveAttribute('aria-expanded', 'true');
        const region = screen.getByRole('region', { name: 'Detalle del ticket T-1' });
        expect(region).toHaveTextContent('Bizum');
        expect(region).toHaveTextContent('Abrigo · T. M · Marino');
        fireEvent.click(toggles[1]);
        expect(toggles[0]).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('region', { name: 'Detalle del ticket T-1' })).toBeNull();
        expect(screen.getByRole('region', { name: 'Detalle del ticket T-2' })).toBeInTheDocument();
        expect(screen.getByText('Anónima')).toBeInTheDocument();
    });

    it('sin pendientes: mensaje vacío', () => {
        mocks.pending = { data: { total: 0, lostTotal: 0, lostCount: 0, clients: [], tickets: [] } };
        renderCash();
        expect(screen.getByText('No hay nada pendiente de cobro.')).toBeInTheDocument();
    });

    it('en móvil, lista con «Ver más» de 12 en 12', () => {
        mocks.mobile = true;
        mocks.pending = { data: { ...PENDING, tickets: Array.from({ length: 14 }, (_, index) => ticket(index + 1)) } };
        renderCash();
        expect(screen.getAllByRole('listitem').filter((li) => li.classList.contains('cash-pending-item'))).toHaveLength(12);
        fireEvent.click(screen.getByRole('button', { name: /Ver más pendientes \(2\)/ }));
        expect(screen.getAllByRole('listitem').filter((li) => li.classList.contains('cash-pending-item'))).toHaveLength(14);
    });
});

describe('Cobros: filtros', () => {
    const many = () => [
        ticket(1, { client: 'Ana Mas', pending: 60 }),
        ticket(2, { client: null, pending: 15, number: 'T-2', date: '2026-11-04' }),
        ticket(3, { client: 'Berta Pla', pending: 126, date: '2026-11-03' })
    ];

    it('el buscador y «Clienta» filtran al momento, y la nota dice cuánto suman los que quedan', () => {
        mocks.pending = { data: { ...PENDING, tickets: many() } };
        renderCash();
        fireEvent.change(screen.getByLabelText('Buscar pendientes'), { target: { value: 'berta' } });
        const table = screen.getByRole('table', { name: 'Pendientes de cobro' });
        expect(within(table).getAllByRole('row')).toHaveLength(2);
        expect(screen.getByText(/Con estos filtros:/)).toHaveTextContent('126,00');
        fireEvent.change(screen.getByLabelText('Buscar pendientes'), { target: { value: '' } });
        fireEvent.click(screen.getByRole('button', { name: /Clienta: Todas/ }));
        fireEvent.click(screen.getByRole('option', { name: 'Sin registrar' }));
        expect(within(screen.getByRole('table', { name: 'Pendientes de cobro' })).getAllByRole('row')).toHaveLength(2);
    });

    it('«Más filtros» se aplica al pulsar «Aplicar» y cuenta los filtros puestos; «Por persona» sigue a los filtros', () => {
        mocks.pending = { data: { ...PENDING, tickets: many() } };
        renderCash();
        fireEvent.click(screen.getByRole('button', { name: /^Más filtros/ }));
        fireEvent.change(screen.getByLabelText('Pendiente (€), desde'), { target: { value: '50' } });
        expect(within(screen.getByRole('table', { name: 'Pendientes de cobro' })).getAllByRole('row')).toHaveLength(4);
        fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
        expect(within(screen.getByRole('table', { name: 'Pendientes de cobro' })).getAllByRole('row')).toHaveLength(3);
        expect(screen.getByRole('button', { name: /^Más filtros \(1\)/ })).toBeInTheDocument();
        const people = screen.getByRole('list', { name: 'Pendiente por persona' });
        expect(within(people).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
            expect.stringMatching(/^Berta Pla.*1 ticket126,00/), expect.stringMatching(/^Ana Mas.*1 ticket60,00/)
        ]);
        fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
        expect(within(screen.getByRole('table', { name: 'Pendientes de cobro' })).getAllByRole('row')).toHaveLength(4);
        fireEvent.click(screen.getByRole('button', { name: /Ocultar «Por persona»/ }));
        expect(screen.queryByRole('list', { name: 'Pendiente por persona' })).toBeNull();
        fireEvent.click(screen.getByRole('button', { name: /Ver «Por persona»/ }));
        expect(screen.getByRole('list', { name: 'Pendiente por persona' })).toBeInTheDocument();
    });

    it('día a día: «Días» y «Ordenar» cambian la tabla', () => {
        mocks.cash = { data: { totals: TOTALS, days: [
            { ...DAYS[0], date: '2026-11-01', sold: 0, cashed: 0, net: 0, difference: 0 },
            { ...DAYS[0], date: '2026-11-02', sold: 50, cashed: 500, net: 500, difference: 450 }
        ] } };
        renderCash();
        const block = screen.getByText('Cobrado', { selector: 'h2' }).closest('section');
        const names = () => within(within(block).getByRole('table', { name: 'Cobros día a día' })).getAllByRole('row').slice(1).map((row) => row.firstChild.textContent);
        expect(names()).toEqual(['Lunes 2 nov', 'Domingo 1 nov']);
        fireEvent.click(within(block).getByRole('button', { name: /Días: Todos/ }));
        fireEvent.click(screen.getByRole('option', { name: 'Con diferencia' }));
        expect(names()).toEqual(['Lunes 2 nov']);
    });
});

describe('Inicio: cifras de cobros', () => {
    const wrap = (props) => render(<MemoryRouter><CashFigures {...props} /></MemoryRouter>);
    const ok = (data) => ({ settled: true, loading: false, error: null, data, refetch: () => {} });

    it('enseña Cobrado y Pendiente con el enlace a /cobros y, con sección, avisa de que no se filtran', () => {
        wrap({ cash: ok({ totals: TOTALS }), pending: ok({ total: 500 }), section: 'mujer' });
        expect(screen.getByText(/880,00/)).toBeInTheDocument();   // el neto: cobrado menos devuelto
        expect(screen.getByText(/500,00/)).toBeInTheDocument();
        expect(screen.getByText('a día de hoy')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Ver pendientes/ })).toHaveAttribute('href', '/cobros');
        expect(screen.getByText(/no se filtran por sección/)).toBeInTheDocument();
    });

    it('cargando: siluetas y ningún cero; error: CardError', () => {
        const { container, unmount } = wrap({ cash: { settled: false, loading: true, data: null }, pending: ok({ total: 5 }), section: '' });
        expect(container.querySelectorAll('.panel-skeleton')).toHaveLength(1);
        expect(screen.queryByText(/0,00/)).toBeNull();
        unmount();
        wrap({ cash: { ...ok(null), error: new Error('x') }, pending: ok({ total: 5 }), section: '' });
        expect(screen.getByRole('alert')).toBeInTheDocument();
    });
});
