import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ClientProfile from './ClientProfile.jsx';
import { DATABASE_TABLES } from '../../config/database.js';

// La hoja «Filtros» (Offcanvas) pregunta por matchMedia, que jsdom no tiene.
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });

const screenSize = vi.hoisted(() => ({ mobile: false }));
const fetchResult = vi.hoisted(() => ({ value: null, urls: [] }));

vi.mock('../../utils/useIsMobile.js', () => ({ useIsMobile: () => screenSize.mobile }));
vi.mock('../../hooks/useFetch.js', () => ({
    useFetch: (url) => {
        fetchResult.urls.push(url);
        return { data: null, error: null, refetch: () => {}, ...fetchResult.value };
    }
}));

const ticket = (id, date, total, items, pending = 0, lost = false) => ({
    id, date, number: 1000 + id, total, pending, lost, items,
    cashed: total - pending,
    payments: [{ date, method: 'Tarjeta', amount: total - pending }]
});
const dress = { name: 'Vestido', brand: 'Marca A', family: 'Vestidos', section: 'mujer', size: 'M', color: 'Negro', units: 1, amount: 80, kind: 'product' };
const coat = { ...dress, name: 'Abrigo', brand: 'Marca B', family: 'Abrigos', size: 'L', units: 2, amount: 300 };

const PROFILE = {
    client: { id: 7, name: 'Clienta Inventada', postal_code: '03780', city: 'Pego', province: 'Alicante' },
    status: 'habitual',
    longAgo: false,
    summary: { tickets: 14, total: 1200, averageTicket: 85.71, units: 18, firstPurchase: '2015-03-02', lastPurchase: '2026-10-03', returns: { amount: 0, units: 0 } },
    years: [{ year: 2026, total: 400, tickets: 4 }, { year: 2025, total: 0, tickets: 0 }, { year: 2024, total: 800, tickets: 10 }],
    sections: { mujer: 1000, hombre: 200, unisex: 0 },
    favourites: {
        brand: [{ name: 'Marca A', total: 700, units: 9 }, { name: 'Marca B', total: 500, units: 9 }],
        family: [{ name: 'Vestidos', total: 900, units: 10 }],
        size: [{ name: 'M', total: 1000, units: 15 }],
        color: [{ name: 'Negro', total: 600, units: 7 }]
    },
    pending: { total: 20, tickets: 1, lostTotal: 0, lostCount: 0 },
    tickets: [
        ...Array.from({ length: 14 }, (_, index) => ticket(14 - index, `2026-10-${String(14 - index).padStart(2, '0')}`, 80, [dress], index === 0 ? 20 : 0)),
        ticket(0, '2024-03-02', 300, [coat], 50, true)
    ]
};

const renderAt = (path = '/clientes/ficha/7', state) => render(
    <MemoryRouter initialEntries={[{ pathname: path, state }]}>
        <Routes>
            <Route path="/clientes/ficha/:id" element={<ClientProfile />} />
            <Route path="/clientes/:tab?" element={<p>Lista de clientes</p>} />
        </Routes>
    </MemoryRouter>
);

beforeEach(() => {
    screenSize.mobile = false;
    fetchResult.value = { data: PROFILE };
    fetchResult.urls = [];
});

describe('ClientProfile', () => {
    it('pide la ficha de la clienta de la dirección', () => {
        renderAt();
        expect(fetchResult.urls).toContain(`${DATABASE_TABLES.clients.endpoint}/7/profile`);
    });

    it('cabecera con nombre, lugar, estado y desde cuándo es clienta; sin teléfono ni email', () => {
        const { container } = renderAt();
        expect(screen.getByRole('heading', { level: 1, name: 'Clienta Inventada' })).toBeInTheDocument();
        expect(screen.getByText('Pego (Alicante) · 03780')).toBeInTheDocument();
        expect(screen.getByText('Habitual')).toBeInTheDocument();
        expect(screen.getByText('Clienta desde el 02/03/2015')).toBeInTheDocument();
        expect(container.textContent).not.toMatch(/tel[eé]fono|email|NIF/i);
    });

    it('cifras, pendiente con enlace a Cobros, años y lo que compra', () => {
        renderAt();
        expect(screen.getByRole('region', { name: 'Cifras de la clienta' })).toHaveTextContent('Total gastado1.200,00');
        expect(screen.getByText('Pendiente de cobro')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Ver en Cobros/ })).toHaveAttribute('href', '/cobros');
        const years = within(screen.getByRole('list', { name: 'Compras por año' })).getAllByRole('listitem');
        expect(years.map((row) => row.textContent)).toEqual(['2026400 €4 tickets', '20250 €Sin compras', '2024800 €10 tickets']);
        expect(screen.getByRole('list', { name: 'Marca: las que más compra' })).toHaveTextContent('Marca A');
        fireEvent.click(screen.getByRole('button', { name: 'Talla' }));
        expect(screen.getByRole('list', { name: 'Talla: las que más compra' })).toHaveTextContent('15 prendas');
    });

    it('tickets paginados de 12 en 12; el botón de cada fila despliega sus prendas y sus pagos', () => {
        renderAt();
        const table = screen.getByRole('table', { name: 'Tickets de la clienta' });
        expect(within(table).getAllByRole('row')).toHaveLength(13);
        expect(screen.getByText(/Mostrando 1–12 de 15/)).toBeInTheDocument();
        const toggle = screen.getByRole('button', { name: 'Prendas y pagos del ticket 1014' });
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const detail = screen.getByRole('region', { name: 'Detalle del ticket 1014' });
        expect(detail).toHaveTextContent('Vestido · Marca A · T. M · Negro');
        expect(detail).toHaveTextContent('Forma de pago');
        expect(detail).toHaveTextContent('14/10/2026Tarjeta60,00 €');
    });

    it('cada fila dice el total, lo cobrado y el pendiente; lo de hace más de dos años, «Perdido»', () => {
        renderAt();
        const [, first] = within(screen.getByRole('table', { name: 'Tickets de la clienta' })).getAllByRole('row');
        expect(first).toHaveTextContent('80,00 €60,00 €20,00 €');
        fireEvent.click(screen.getByRole('button', { name: 'Última página' }));
        const last = within(screen.getByRole('table', { name: 'Tickets de la clienta' })).getAllByRole('row').at(-1);
        expect(last).toHaveTextContent('300,00 €250,00 €50,00 €Perdido');
    });

    it('filtros: el buscador y «Más filtros» filtran en el navegador, dicen lo que queda y vuelven a la página 1', () => {
        renderAt();
        fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar tickets' }), { target: { value: 'abrigo' } });
        expect(screen.getByRole('status')).toHaveTextContent('Con estos filtros: 1 ticket · 300,00 €');
        expect(within(screen.getByRole('table', { name: 'Tickets de la clienta' })).getAllByRole('row')).toHaveLength(2);
        fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar tickets' }), { target: { value: '' } });

        fireEvent.click(screen.getByRole('button', { name: /Más filtros/ }));
        fireEvent.change(screen.getByRole('spinbutton', { name: 'Importe del ticket (€), desde' }), { target: { value: '100' } });
        fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
        expect(screen.getByRole('button', { name: /Más filtros \(1\)/ })).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('1 ticket · 300,00 €');

        fireEvent.change(screen.getByRole('spinbutton', { name: 'Importe del ticket (€), desde' }), { target: { value: '1000' } });
        fireEvent.click(screen.getByRole('button', { name: 'Aplicar' }));
        expect(screen.getByText('No hay tickets con estos filtros.')).toBeInTheDocument();
    });

    it('en móvil, lista de tickets con «Ver más tickets», lo cobrado y la hoja «Filtros»', () => {
        screenSize.mobile = true;
        renderAt();
        expect(screen.getByRole('button', { name: 'Ver más tickets (3)' })).toBeInTheDocument();
        const head = screen.getAllByRole('button', { expanded: false }).find((button) => button.textContent.includes('Ticket 1014'));
        expect(head).toHaveTextContent('Cobrado 60,00 € · Pendiente 20,00 €');
        fireEvent.click(head);
        expect(head).toHaveAttribute('aria-expanded', 'true');
        expect(screen.getByRole('button', { name: 'Filtros' })).toBeInTheDocument();
    });

    it('un año con más de una compra se despliega mes a mes con la flecha; uno con una sola, no', () => {
        renderAt();
        const toggle = screen.getByRole('button', { name: '2026, mes a mes' });
        expect(toggle).toHaveAttribute('aria-expanded', 'false');
        expect(screen.queryByRole('button', { name: '2025, mes a mes' })).not.toBeInTheDocument();
        fireEvent.click(toggle);
        expect(toggle).toHaveAttribute('aria-expanded', 'true');
        const months = screen.getByRole('list', { name: '2026 mes a mes' });
        expect(toggle).toHaveAttribute('aria-controls', months.id);
        const monthItems = within(months).getAllByRole('listitem');
        expect(monthItems).toHaveLength(1);
        expect(monthItems[0]).toHaveTextContent('Octubre1.120 €14 tickets');
        // Se pueden tener varios años abiertos; otra pulsación lo cierra.
        fireEvent.click(screen.getByRole('button', { name: '2024, mes a mes' }));
        expect(screen.getByRole('list', { name: '2024 mes a mes' })).toHaveTextContent('Marzo');
        expect(screen.getByRole('list', { name: '2026 mes a mes' })).toBeInTheDocument();
        fireEvent.click(toggle);
        expect(screen.queryByRole('list', { name: '2026 mes a mes' })).not.toBeInTheDocument();
    });

    it('«‹» vuelve a la pestaña de la que se vino; sin origen, a la lista', () => {
        renderAt('/clientes/ficha/7', { from: '/clientes/se-pierden' });
        expect(screen.getByRole('link', { name: 'Se pierden' })).toHaveAttribute('href', '/clientes/se-pierden');
    });

    it('un origen desconocido no se usa', () => {
        renderAt('/clientes/ficha/7', { from: 'https://otra-web' });
        expect(screen.getByRole('link', { name: 'Clientes' })).toHaveAttribute('href', '/clientes');
    });

    it('cargando: siluetas, nunca ceros', () => {
        fetchResult.value = { data: null };
        const { container } = renderAt();
        expect(screen.getByRole('status', { name: 'Cargando la ficha' })).toBeInTheDocument();
        expect(container.textContent).not.toMatch(/0,00/);
    });

    it('error: el aviso de siempre con «Reintentar»', () => {
        fetchResult.value = { data: null, error: { response: { status: 500 } } };
        renderAt();
        expect(screen.getByText('No se han podido cargar estos datos.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });

    it('una clienta que no existe o un id mal puesto: «Esta clienta no existe.» sin pedir nada', () => {
        fetchResult.value = { data: null, error: { response: { status: 404 } } };
        const { unmount } = renderAt();
        expect(screen.getByText('Esta clienta no existe.')).toBeInTheDocument();
        unmount();
        fetchResult.value = { data: null };
        fetchResult.urls = [];
        renderAt('/clientes/ficha/abc');
        expect(screen.getByText('Esta clienta no existe.')).toBeInTheDocument();
        expect(fetchResult.urls.every((url) => url === null)).toBe(true);
    });

    it('sin compras: la cabecera y «Esta clienta no tiene compras.»', () => {
        fetchResult.value = {
            data: { ...PROFILE, status: 'sin-compras', summary: { ...PROFILE.summary, tickets: 0, firstPurchase: null }, tickets: [] }
        };
        renderAt();
        expect(screen.getByText('Esta clienta no tiene compras.')).toBeInTheDocument();
        expect(screen.queryByText('Habitual')).not.toBeInTheDocument();
    });
});
