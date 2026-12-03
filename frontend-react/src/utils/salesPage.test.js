import { describe, expect, it } from 'vitest';
import { PAGE_SIZE, salesProfit, salesRequest, salesSummary } from './salesPage.js';

describe('salesRequest', () => {
    const filters = { brand: 'Lois', sale_date_min: '2026-10-01', sale_date_max: '2026-10-22' };

    it('en escritorio pide la página que toca', () => {
        expect(salesRequest(filters, { isMobile: false, page: 1, count: 24 })).toEqual({ ...filters, limit: String(PAGE_SIZE), offset: '0' });
        expect(salesRequest(filters, { isMobile: false, page: 3, count: 24 })).toEqual({ ...filters, limit: String(PAGE_SIZE), offset: '24' });
    });

    it('en móvil pide siempre desde el principio tantas como se enseñan', () => {
        expect(salesRequest(filters, { isMobile: true, page: 3, count: 36 })).toEqual({ ...filters, limit: '36', offset: '0' });
    });
});

describe('salesSummary', () => {
    it('pasa los importes a céntimos', () => {
        expect(salesSummary({ lines: 2333, units: 2573, amount: 210677.55, profit: 98674.31 })).toEqual({ lines: 2333, units: 2573, amountCents: 21067755, profitCents: 9867431 });
    });

    it('sin datos todo vale cero', () => {
        expect(salesSummary(undefined)).toEqual({ lines: 0, units: 0, amountCents: 0, profitCents: 0 });
    });

    it('no pierde céntimos con decimales binarios', () => {
        expect(salesSummary({ lines: 1, units: 1, amount: 1.15, profit: 0.29 })).toMatchObject({ amountCents: 115, profitCents: 29 });
    });
});
const full = { coverage: 1, margin: 0.392, profit: 120, hasEnoughCost: true };
const partial = { coverage: 0.52, margin: null, profit: 37, hasEnoughCost: false };
const none = { coverage: 0, margin: null, profit: 0, hasEnoughCost: false };

describe('salesSummary con margen', () => {
    it('pasa el margen del servidor tal cual', () => {
        expect(salesSummary({ lines: 1, units: 1, amount: 10, profit: 4, margin: full }).margin).toEqual(full);
    });

    it('sin margen del servidor no se inventa uno', () => {
        expect(salesSummary({ lines: 1, units: 1, amount: 10, profit: 4 })).not.toHaveProperty('margin');
    });
});

describe('salesProfit', () => {
    const summary = (margin) => salesSummary({ lines: 30, units: 31, amount: 300, profit: 120, margin });

    it('con coste suficiente: el beneficio y «Margen 39,2 %»', () => {
        expect(salesProfit(summary(full))).toEqual({ text: '120,00\u00a0€', note: 'Margen 39,2 %', known: true });
    });

    it('con poco coste: el beneficio y sobre qué parte de las ventas se calcula', () => {
        expect(salesProfit(summary(partial))).toEqual({ text: '120,00\u00a0€', note: 'Margen sobre el 52,0 % de las ventas', known: true });
    });

    it('sin ningún coste: un guion, nunca un 0 inventado', () => {
        expect(salesProfit(summary(none))).toEqual({ text: '—', note: 'Sin datos de coste suficientes', known: false });
    });

    it('sin margen del servidor: el beneficio a secas y sin nota', () => {
        expect(salesProfit(salesSummary({ lines: 1, units: 1, amount: 10, profit: 4 }))).toEqual({ text: '4,00\u00a0€', note: null, known: true });
    });
});
