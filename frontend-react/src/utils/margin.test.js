import { describe, expect, it } from 'vitest';
import { lineProfit, marginView, periodShareNote, profitText, returnsText } from './margin.js';

const enough = { coverage: 0.9, margin: 0.392, profit: 1000, hasEnoughCost: true };
const partial = { coverage: 0.62, margin: null, profit: 500, hasEnoughCost: false };
const empty = { coverage: 0, margin: null, profit: 0, hasEnoughCost: false };

describe('marginView', () => {
    it('con coste suficiente enseña el porcentaje del margen', () => {
        expect(marginView(enough)).toEqual({ kind: 'percent', text: 'margen 39,2 %' });
    });

    it('con poca cobertura no inventa un porcentaje: dice sobre cuánto se calcula', () => {
        expect(marginView(partial)).toEqual({ kind: 'partial', text: 'margen sobre el 62,0 % de las ventas' });
    });

    it('sin nada de coste lo dice claro', () => {
        expect(marginView(empty)).toEqual({ kind: 'none', text: 'sin datos de coste suficientes' });
        expect(marginView({ ...empty, coverage: null })).toEqual({ kind: 'none', text: 'sin datos de coste suficientes' });
    });

    it('si el servidor no manda margen, tampoco inventa', () => {
        expect(marginView(undefined)).toEqual({ kind: 'none', text: 'sin datos de coste suficientes' });
    });

    it('un margen negativo conserva el signo', () => {
        expect(marginView({ ...enough, margin: -0.05 }).text).toBe('margen -5,0 %');
    });
});

describe('profitText', () => {
    const money = (value) => `${value} €`;

    it('enseña el beneficio cuando hay algo de coste', () => {
        expect(profitText(enough, 1000, money)).toBe('1000 €');
        expect(profitText(partial, 500, money)).toBe('500 €');
    });

    it('sin datos de coste no enseña un 0 inventado', () => {
        expect(profitText(empty, 0, money)).toBe('—');
    });
});

describe('returnsText', () => {
    it('no dice nada si no hay devoluciones', () => {
        expect(returnsText({ amount: 0, units: 0 })).toBeNull();
        expect(returnsText(undefined)).toBeNull();
    });

    it('cuenta prendas e importe, en singular y plural', () => {
        expect(returnsText({ amount: 59.9, units: 1 })).toBe('1 devuelta · 59,90\u00a0€');
        expect(returnsText({ amount: 1234.5, units: 3 })).toBe('3 devueltas · 1.234,50\u00a0€');
    });

    it('acepta el importe negativo que venga del servidor', () => {
        expect(returnsText({ amount: -59.9, units: -1 })).toBe('1 devuelta · 59,90\u00a0€');
    });
});

describe('lineProfit', () => {
    it('una línea sin coste dice «sin coste», no +0,00 €', () => {
        expect(lineProfit(null)).toEqual({ kind: 'none', text: 'sin coste' });
        expect(lineProfit(undefined)).toEqual({ kind: 'none', text: 'sin coste' });
    });

    it('un beneficio de verdad, aunque sea 0, se enseña', () => {
        expect(lineProfit(0)).toEqual({ kind: 'gain', text: '+0,00 €' });
        expect(lineProfit('12.5')).toEqual({ kind: 'gain', text: '+12,50 €' });
    });

    it('en la tabla de escritorio las ganancias van sin signo', () => {
        expect(lineProfit(12.5, { signGains: false }).text).toBe('12,50\u00a0€');
    });

    it('una pérdida lleva el signo menos', () => {
        expect(lineProfit(-3)).toEqual({ kind: 'loss', text: '−3,00 €' });
    });
});

describe('periodShareNote', () => {
    it('con margen fiable no hace falta nota', () => {
        expect(periodShareNote(enough)).toBeNull();
    });

    it('sin margen fiable explica por qué falta el porcentaje', () => {
        expect(periodShareNote(partial)).toBe('Margen sobre el 62,0 % de las ventas: por eso no se enseña el porcentaje de cada periodo.');
        expect(periodShareNote(empty)).toBe('Sin datos de coste suficientes: por eso no se enseña el porcentaje de cada periodo.');
    });
});
