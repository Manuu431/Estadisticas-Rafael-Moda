import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import SalesSummary, { SalesSummaryCard } from './SalesSummary.jsx';

const summary = { lines: 185, units: 197, amountCents: 1928460, profitCents: 991230 };
const zero = { lines: 0, units: 0, amountCents: 0, profitCents: 0 };
const text = (container) => container.textContent.split(String.fromCharCode(160)).join(' ');

describe('SalesSummary', () => {
    it('con datos, enseña los cuatro números', () => {
        const { container } = render(<SalesSummary kind="ready" summary={summary} />);
        expect(text(container)).toBe('19.284,60 € vendidos · 9.912,30 € de beneficio185 líneas de venta · 197 prendas');
    });

    it('sin ventas, enseña ceros porque son un dato', () => {
        const { container } = render(<SalesSummary kind="empty" summary={zero} />);
        expect(text(container)).toContain('0,00 € vendidos');
        expect(text(container)).toContain('0 líneas de venta · 0 prendas');
    });

    it('mientras carga no enseña ningún número, solo siluetas', () => {
        const { container } = render(<SalesSummary kind="loading" summary={summary} />);
        expect(container.textContent).toBe('');
        expect(container.querySelectorAll('.panel-skeleton')).toHaveLength(2);
    });

    it('si falla la carga, enseña guiones y no ceros', () => {
        const { container } = render(<SalesSummary kind="error" summary={zero} />);
        expect(text(container)).toBe('— vendidos · — de beneficio— líneas de venta · — prendas');
    });
});

describe('SalesSummaryCard (móvil)', () => {
    it('pone Vendido y Beneficio con sus importes, y debajo las líneas y las prendas', () => {
        const { container } = render(<SalesSummaryCard kind="ready" summary={summary} />);
        expect(text(container)).toBe('Vendido19.284,60 €Beneficio9.912,30 €185 líneas de venta · 197 prendas');
    });

    it('el beneficio va en verde', () => {
        const { container } = render(<SalesSummaryCard kind="ready" summary={summary} />);
        expect(container.querySelector('.sales-card-profit')).toHaveTextContent('9.912,30');
    });

    it('en singular dice «1 línea de venta · 1 prenda»', () => {
        const { container } = render(<SalesSummaryCard kind="ready" summary={{ lines: 1, units: 1, amountCents: 7900, profitCents: 4300 }} />);
        expect(text(container)).toContain('1 línea de venta · 1 prenda');
    });

    it('sin ventas muestra ceros', () => {
        const { container } = render(<SalesSummaryCard kind="empty" summary={zero} />);
        expect(text(container)).toContain('0,00 €');
        expect(text(container)).toContain('0 líneas de venta · 0 prendas');
    });

    it('mientras carga no muestra números, solo siluetas', () => {
        const { container } = render(<SalesSummaryCard kind="loading" summary={summary} />);
        expect(container.textContent).toBe('');
        expect(container.querySelectorAll('.panel-skeleton').length).toBeGreaterThan(0);
    });

    it('si falla la carga muestra guiones', () => {
        const { container } = render(<SalesSummaryCard kind="error" summary={zero} />);
        expect(text(container)).toBe('Vendido—Beneficio—— líneas de venta · — prendas');
    });
});
describe('SalesSummary y SalesSummaryCard: nota de cobertura de coste', () => {
    const full = { coverage: 1, margin: 0.392, profit: 99.12, hasEnoughCost: true };
    const partial = { coverage: 0.52, margin: null, profit: 99.12, hasEnoughCost: false };
    const none = { coverage: 0, margin: null, profit: 0, hasEnoughCost: false };

    it('escritorio: con margen fiable añade «Margen 39,2 %» en una tercera línea', () => {
        const { container } = render(<SalesSummary kind="ready" summary={{ ...summary, margin: full }} />);
        expect(container.querySelector('.panel-summary-margin')).toHaveTextContent('Margen 39,2 %');
        expect(text(container)).toContain('9.912,30 € de beneficio');
    });

    it('escritorio: sin ningún coste, el beneficio es un guion y lo explica', () => {
        const { container } = render(<SalesSummary kind="ready" summary={{ ...summary, margin: none }} />);
        expect(text(container)).toContain('— de beneficio');
        expect(container.querySelector('.panel-summary-margin')).toHaveTextContent('Sin datos de coste suficientes');
    });

    it('escritorio: sin ventas, ni error, ni margen del servidor no hay nota', () => {
        for (const props of [{ kind: 'empty', summary: { ...zero, margin: none } }, { kind: 'error', summary: zero }, { kind: 'ready', summary }]) {
            const { container, unmount } = render(<SalesSummary {...props} />);
            expect(container.querySelector('.panel-summary-margin')).toBeNull();
            unmount();
        }
    });

    it('móvil: la nota va bajo el beneficio', () => {
        const { container } = render(<SalesSummaryCard kind="ready" summary={{ ...summary, margin: partial }} />);
        expect(container.querySelector('.sales-card-margin')).toHaveTextContent('Margen sobre el 52,0 % de las ventas');
        expect(container.querySelector('.sales-card-profit')).toHaveTextContent('9.912,30');
    });

    it('móvil: sin ningún coste, guion sin el verde de ganancia', () => {
        const { container } = render(<SalesSummaryCard kind="ready" summary={{ ...summary, margin: none }} />);
        expect(container.querySelector('.sales-card-profit')).toBeNull();
        expect(text(container)).toContain('Beneficio—Sin datos de coste suficientes');
    });

    it('móvil: sin ventas no hay nota y el beneficio sigue a cero', () => {
        const { container } = render(<SalesSummaryCard kind="empty" summary={{ ...zero, margin: none }} />);
        expect(container.querySelector('.sales-card-margin')).toBeNull();
        expect(text(container)).toContain('Beneficio0,00 €');
    });
});
