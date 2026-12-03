import { describe, expect, it } from 'vitest';
import { NO_PURCHASES, purchaseCells, purchaseSummary } from './clientsPurchases.js';

const buyer = { tickets: 12, total: 1234.5, lastPurchase: '2026-10-03', averageTicket: 102.875 };
const nobody = { tickets: 0, total: 0, lastPurchase: null, averageTicket: null };

describe('purchaseCells', () => {
    it('da el texto español de cada cifra', () => {
        expect(purchaseCells(buyer)).toEqual({
            hasPurchases: true,
            tickets: '12',
            total: '1.234,50 €',
            lastPurchase: '03/10/2026',
            averageTicket: '102,88 €'
        });
    });

    it('sin compras no enseña ceros: dice «Sin compras» y guiones', () => {
        expect(purchaseCells(nobody)).toEqual({ hasPurchases: false, tickets: NO_PURCHASES, total: '—', lastPurchase: '—', averageTicket: '—' });
    });

    it('un total negativo (más devoluciones que compras) lleva el signo «−»', () => {
        expect(purchaseCells({ ...buyer, total: -20 }).total).toBe('−20,00 €');
    });

    it('un dato que falta cuenta como sin compras y los nulos sueltos salen como guion', () => {
        expect(purchaseCells({}).hasPurchases).toBe(false);
        expect(purchaseCells({ ...buyer, lastPurchase: null, averageTicket: null })).toMatchObject({ lastPurchase: '—', averageTicket: '—' });
    });
});

describe('purchaseSummary', () => {
    it('resume en una frase para la lista móvil', () => {
        expect(purchaseSummary(buyer)).toBe('12 tickets · 1.234,50 € · Última 03/10/2026 · Medio 102,88 €');
    });

    it('en singular con un ticket', () => {
        expect(purchaseSummary({ ...buyer, tickets: 1 })).toMatch(/^1 ticket · /);
    });

    it('sin compras, solo «Sin compras»', () => {
        expect(purchaseSummary(nobody)).toBe('Sin compras');
    });
});
