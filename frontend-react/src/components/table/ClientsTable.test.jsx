import { describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import ClientsTable from './ClientsTable.jsx';

const clients = [
    { id: 4, name: 'Beatriz Sanchis Pla', postal_code: '03780', city: 'Pego', province: 'Alicante', tickets: 12, total: 1234.5, lastPurchase: '2026-10-03', averageTicket: 102.875, status: 'habitual' },
    { id: 1, name: 'Alicia Server Mas', postal_code: '46780', city: 'Oliva', province: 'Valencia', tickets: 0, total: 0, lastPurchase: null, averageTicket: null, status: 'sin-compras' }
];

describe('ClientsTable', () => {
    it('lleva las columnas de datos y de compras, en ese orden y sin ID', () => {
        render(<ClientsTable data={clients} />, { wrapper: MemoryRouter });
        const headers = screen.getAllByRole('columnheader').map((cell) => cell.textContent);
        expect(headers).toEqual(['Nombre', 'Estado', 'Ciudad', 'Provincia', 'CP', 'Tickets', 'Total', 'Última compra', 'Ticket medio']);
    });

    it('pinta cada cliente en su fila con los datos en el orden de las columnas', () => {
        render(<ClientsTable data={clients} />, { wrapper: MemoryRouter });
        const rows = screen.getAllByRole('row');
        expect(rows).toHaveLength(3);
        const cells = within(rows[1]).getAllByRole('cell').map((cell) => cell.textContent);
        expect(cells).toEqual(['Beatriz Sanchis Pla', 'Habitual', 'Pego', 'Alicante', '03780', '12', '1.234,50\u00a0€', '03/10/2026', '102,88\u00a0€']);
    });

    it('un cliente sin compras dice «Sin compras» y guiones, en gris', () => {
        const { container } = render(<ClientsTable data={clients} />, { wrapper: MemoryRouter });
        const cells = within(screen.getAllByRole('row')[2]).getAllByRole('cell').map((cell) => cell.textContent);
        expect(cells[1]).toBe('—');   // sin compras no hay estado
        expect(cells.slice(5)).toEqual(['Sin compras', '—', '—', '—']);
        expect(container.querySelectorAll('.clients-row .is-none')).toHaveLength(5);
    });

    it('conserva el cero inicial del código postal', () => {
        render(<ClientsTable data={clients} />, { wrapper: MemoryRouter });
        expect(screen.getByText('03780')).toBeInTheDocument();
    });

    it('no ofrece botones para ordenar', () => {
        render(<ClientsTable data={clients} />, { wrapper: MemoryRouter });
        expect(screen.queryByRole('button')).not.toBeInTheDocument();
    });

    it('el nombre es un enlace a la ficha (se llega con el teclado) y la fila también la abre con el ratón', () => {
        render(
            <MemoryRouter initialEntries={['/clientes']}>
                <Routes>
                    <Route path="/clientes" element={<ClientsTable data={clients} />} />
                    <Route path="/clientes/ficha/:id" element={<p>Ficha abierta</p>} />
                </Routes>
            </MemoryRouter>
        );
        expect(screen.getByRole('link', { name: 'Beatriz Sanchis Pla' })).toHaveAttribute('href', '/clientes/ficha/4');
        fireEvent.click(within(screen.getAllByRole('row')[2]).getAllByRole('cell')[2]);
        expect(screen.getByText('Ficha abierta')).toBeInTheDocument();
    });
});
