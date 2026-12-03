import { describe, expect, it } from 'vitest';
import { lostCounts, lostRows, monthsBefore, monthsSince, sinceText, statusView } from './clientStatus.js';

const TODAY = new Date(2026, 10, 11);
const NBSP = ' ';

describe('statusView', () => {
    it('da la etiqueta y la clase de cada estado; sin compras no lleva pastilla', () => {
        expect(statusView('habitual')).toEqual({ label: 'Habitual', className: 'client-status is-regular' });
        expect(statusView('riesgo')).toEqual({ label: 'En riesgo', className: 'client-status is-risk' });
        expect(statusView('perdida')).toEqual({ label: 'Perdida', className: 'client-status is-lost' });
        expect(statusView('nueva')).toEqual({ label: 'Nueva', className: 'client-status is-new' });
        expect(statusView('ocasional')).toEqual({ label: 'Ocasional', className: 'client-status is-occasional' });
        expect(statusView('sin-compras')).toBeNull();
        expect(statusView(undefined)).toBeNull();
    });
});

describe('monthsBefore', () => {
    it('el mismo día N meses antes, como el servidor; si ese día no existe, el último del mes', () => {
        expect(monthsBefore(TODAY, 6)).toBe('2026-05-11');
        expect(monthsBefore(TODAY, 24)).toBe('2024-11-11');
        expect(monthsBefore(TODAY, 0)).toBe('2026-11-11');
        expect(monthsBefore(new Date(2026, 7, 31), 6)).toBe('2026-02-28');
        expect(monthsBefore(new Date(2028, 7, 31), 6)).toBe('2028-02-29');
    });
});

describe('monthsSince y sinceText', () => {
    it('cuenta meses enteros desde la última compra', () => {
        expect(monthsSince('2026-05-11', TODAY)).toBe(6);
        expect(monthsSince('2026-05-12', TODAY)).toBe(5);
        expect(monthsSince('2025-11-11', TODAY)).toBe(12);
        expect(monthsSince('2026-10-31', TODAY)).toBe(0);
    });
    it('lo dice en meses y, desde dos años, en años y meses', () => {
        expect(sinceText(7)).toBe('7 meses');
        expect(sinceText(1)).toBe('1 mes');
        expect(sinceText(0)).toBe('Menos de un mes');
        expect(sinceText(24)).toBe('2 años');
        expect(sinceText(31)).toBe('2 años y 7 meses');
        expect(sinceText(37)).toBe('3 años y 1 mes');
    });
});

const client = (id, status, total, lastPurchase, extra = {}) => ({
    id, name: `Clienta ${id}`, city: 'Oliva', tickets: 5, total, lastPurchase, averageTicket: total / 5, status, longAgo: false, ...extra
});
const CLIENTS = [
    client(1, 'perdida', 900, '2025-06-01'),
    client(2, 'riesgo', 300, '2026-03-01'),
    client(3, 'habitual', 5000, '2026-10-01'),
    client(4, 'riesgo', 1200, '2026-02-01'),
    client(5, 'perdida', 4000, '2020-01-01', { longAgo: true }),
    client(6, 'nueva', 50, '2026-10-20')
];

describe('lostCounts', () => {
    it('cuenta en riesgo, perdidas en el último año y las de hace más de dos años', () => {
        expect(lostCounts(CLIENTS)).toEqual({ risk: 2, lost: 1, longAgo: 1 });
        expect(lostCounts(undefined)).toEqual({ risk: 0, lost: 0, longAgo: 0 });
    });
});

describe('lostRows', () => {
    it('solo en riesgo y perdidas: primero en riesgo y, dentro, de más a menos gastado', () => {
        expect(lostRows(CLIENTS, TODAY).map((row) => row.id)).toEqual([4, 2, 1]);
    });
    it('con las de hace más de dos años, van al final', () => {
        expect(lostRows(CLIENTS, TODAY, { includeLongAgo: true }).map((row) => row.id)).toEqual([4, 2, 1, 5]);
    });
    it('da los textos de cada celda', () => {
        const [first] = lostRows(CLIENTS, TODAY);
        expect(first).toMatchObject({
            id: 4, name: 'Clienta 4', city: 'Oliva', tickets: '5', total: `1.200,00${NBSP}€`, averageTicket: `240,00${NBSP}€`,
            lastPurchase: '01/02/2026', since: '9 meses', status: { label: 'En riesgo', className: 'client-status is-risk' }
        });
    });
});
