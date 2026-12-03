import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ClientsAnonymous from './ClientsAnonymous.jsx';

const state = vi.hoisted(() => ({ value: {} }));
vi.mock('../hooks/useFetch.js', () => ({ useFetch: () => state.value }));

const data = { registered: { amount: 3000, tickets: 40 }, anonymous: { amount: 1000, tickets: 10 }, anonymousShare: { amount: 0.25, tickets: 0.2 } };

describe('ClientsAnonymous', () => {
    it('enseña importe y tickets de cada grupo y el % anónimo', () => {
        state.value = { data, error: null, refetch: vi.fn() };
        render(<ClientsAnonymous />);
        expect(screen.getByText(/^3\.000,00\s€$/)).toBeInTheDocument();
        expect(screen.getByText('40 tickets')).toBeInTheDocument();
        expect(screen.getByText('25,0 %')).toBeInTheDocument();
    });

    it('con % null dice «Sin datos suficientes»', () => {
        state.value = { data: { ...data, anonymousShare: { amount: null, tickets: null } }, error: null, refetch: vi.fn() };
        render(<ClientsAnonymous />);
        expect(screen.getByText('Sin datos suficientes')).toBeInTheDocument();
        expect(screen.queryByText(/^0,0 %/)).not.toBeInTheDocument();
    });

    it('cargando dibuja siluetas y no ceros', () => {
        state.value = { data: null, error: null, refetch: vi.fn() };
        const { container } = render(<ClientsAnonymous />);
        expect(container.querySelectorAll('.panel-skeleton')).toHaveLength(3);
        expect(screen.queryByText(/€/)).not.toBeInTheDocument();
    });

    it('si falla, el error de siempre con «Reintentar»', () => {
        state.value = { data: null, error: new Error('x'), refetch: vi.fn() };
        render(<ClientsAnonymous />);
        expect(screen.getByRole('alert')).toHaveTextContent('No se han podido cargar estos datos.');
        expect(screen.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    });
});
