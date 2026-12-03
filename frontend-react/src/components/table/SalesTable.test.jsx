import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import SalesTable from './SalesTable.jsx';

const sale = { id: 1, sold_at: '2026-09-28 18:15:00', sale_date: '2026-09-28', product: 'Camisa', brand: 'Lois', section: 'unisex', size: 'M', units: 1, amount: '10.00', profit: '4.00' };
const profitOf = (row) => render(<SalesTable data={[row]} />).container.querySelector('.sales-profit');

describe('SalesTable', () => {
    it('una línea sin coste dice «sin coste» y no «+0,00 €»', () => {
        const profit = profitOf({ ...sale, profit: null });
        expect(profit).toHaveTextContent('sin coste');
        expect(profit).toHaveClass('is-none');
    });

    it('un beneficio de verdad se enseña sin signo, y una pérdida con «−»', () => {
        expect(profitOf(sale)).toHaveTextContent(/^4,00\s€$/);
        expect(profitOf({ ...sale, profit: '-2.50' })).toHaveTextContent(/^−2,50\s€$/);
    });

    it('la pastilla de sección dice «Unisex» con su propia clase', () => {
        const { container } = render(<SalesTable data={[sale]} />);
        expect(container.querySelector('.sales-pill.is-unisex')).toHaveTextContent('Unisex');
    });

    it('la segunda línea de Prenda enseña el color de la línea', () => {
        render(<SalesTable data={[{ ...sale, color: 'Marino' }]} />);
        expect(screen.getByText('Marino')).toHaveClass('sales-sub');
    });

    it('sin color dice «Sin color» y sin talla un guion', () => {
        const { container } = render(<SalesTable data={[{ ...sale, color: null, size: null }]} />);
        expect(screen.getByText('Sin color')).toBeInTheDocument();
        expect(container.querySelectorAll('[role="cell"]')[4]).toHaveTextContent('—');
    });
});
