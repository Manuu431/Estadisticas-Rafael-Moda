import { describe, expect, it } from 'vitest';
import { cashDayRows, cashKpis, cashParams, cashRange, cashState, differenceView, inicioCashView, inicioPendingView, itemText, methodLabel, pendingClients, pendingParams, pendingRows, pendingView, PENDING_ROWS } from './cash.js';

const TODAY = new Date(2026, 10, 10);
const NBSP = ' ';

describe('cashRange y cashParams', () => {
    it('Todo desde que hay datos pide un rango abierto hasta hoy, porque /cash siempre lleva from y to', () => {
        expect(cashRange('all', {}, TODAY)).toEqual({ from: '2000-01-01', to: '2026-11-10' });
    });
    it('el resto de periodos se calculan como en Gastos', () => {
        expect(cashRange('year', {}, TODAY)).toEqual({ from: '2026-01-01', to: '2026-11-10' });
    });
    it('sin periodo válido no se pide nada', () => {
        expect(cashParams(null)).toBeNull();
        expect(cashParams({ from: '2026-11-01', to: '2026-11-10', text: 'x' })).toEqual({ from: '2026-11-01', to: '2026-11-10' });
    });
});

describe('differenceView', () => {
    it('lleva signo y tono; cero no lleva ni signo ni color', () => {
        expect(differenceView(12.5)).toEqual({ text: `+12,50${NBSP}€`, tone: 'is-positive' });
        expect(differenceView(-3)).toEqual({ text: `−3,00${NBSP}€`, tone: 'is-negative' });
        expect(differenceView(0.004)).toEqual({ text: `0,00${NBSP}€`, tone: '' });
    });
});

describe('cashKpis', () => {
    const totals = { sold: 1000, cashed: 900, returned: 20, net: 880, difference: -120, cash: 400, card: 300, bizum: 150.5, cheques: 49.5, other: 0, vouchers: 35 };
    it('da el cobrado, el neto, su reparto por forma (con Cheques) y la línea de vendido, devuelto y diferencia', () => {
        const kpis = cashKpis(totals);
        expect(kpis.cashed).toBe(`900,00${NBSP}€`);
        expect(kpis.net).toBe(`880,00${NBSP}€`);
        expect(kpis.methods.map((m) => [m.label, m.value])).toEqual([
            ['Efectivo', `400,00${NBSP}€`], ['Tarjeta', `300,00${NBSP}€`], ['Bizum', `150,50${NBSP}€`], ['Cheques', `49,50${NBSP}€`]
        ]);
        expect(kpis.sold).toBe(`1.000,00${NBSP}€`);
        expect(kpis.returned).toBe(`20,00${NBSP}€`);
        expect(kpis.difference.tone).toBe('is-negative');
        expect(kpis.vouchers).toBe(`Vales de la tienda: 35,00${NBSP}€`);
    });
    it('«Otros» solo sale si hay dinero sin apartado', () => {
        expect(cashKpis({ ...totals, other: 12 }).methods.at(-1)).toEqual({ key: 'other', label: 'Otros', value: `12,00${NBSP}€` });
    });
});

describe('cashDayRows', () => {
    const days = [
        { date: '2026-11-03', sold: 100, cashed: 100, returned: 0, net: 100, difference: 0, cash: 100, card: 0, bizum: 0, cheques: 0, other: 0 },
        { date: '2026-11-05', sold: 50, cashed: 80, returned: 5, net: 75, difference: 25, cash: 0, card: 60, bizum: 0, cheques: 20, other: 0 }
    ];
    it('ordena del más reciente al más antiguo y da el texto de cada celda', () => {
        const rows = cashDayRows(days, TODAY);
        expect(rows.map((r) => r.key)).toEqual(['2026-11-05', '2026-11-03']);
        expect(rows[0].name).toBe('Jueves 5 nov');
        expect(rows[0].sold).toBe(`50,00${NBSP}€`);
        expect(rows[0].difference).toEqual({ text: `+25,00${NBSP}€`, tone: 'is-positive' });
        expect(rows[0].returned).toBe(`5,00${NBSP}€`);
        expect(rows[0].net).toBe(`75,00${NBSP}€`);
        expect(rows[0].cheques).toBe(`20,00${NBSP}€`);
    });
    it('añade el año si el día no es del año en curso', () => {
        expect(cashDayRows([{ ...days[0], date: '2025-12-31' }], TODAY)[0].name).toBe('Miércoles 31 dic 2025');
    });
    it('un cero es un dato: sale como 0,00 €, no como guion', () => {
        expect(cashDayRows(days, TODAY)[1].card).toBe(`0,00${NBSP}€`);
    });
});

describe('cashState', () => {
    it('error gana a los datos; sin datos es cargando; sin días ni importes es vacío', () => {
        expect(cashState({ data: { days: [] }, error: new Error('x') }).kind).toBe('error');
        expect(cashState({ data: null, error: null }).kind).toBe('loading');
        expect(cashState({ data: { totals: { sold: 0, cashed: 0, returned: 0 }, days: [] }, error: null })).toEqual({ kind: 'empty', message: 'No hay ventas ni cobros en este periodo.' });
        expect(cashState({ data: { totals: { sold: 1, cashed: 0, returned: 0 }, days: [{}] }, error: null }).kind).toBe('ready');
    });
    it('el servidor manda todos los días del periodo (a cero si no hubo nada): sin importes también es vacío', () => {
        const zeroDays = [{ date: '2026-11-01', sold: 0, cashed: 0, returned: 0 }, { date: '2026-11-02', sold: 0, cashed: 0, returned: 0 }];
        expect(cashState({ data: { totals: { sold: 0, cashed: 0, returned: 0, vouchers: 0 }, days: zeroDays }, error: null }).kind).toBe('empty');
        expect(cashState({ data: { totals: { sold: 0, cashed: 0, returned: 20, vouchers: 0 }, days: zeroDays }, error: null }).kind).toBe('ready');
    });
});

describe('inicio', () => {
    it('Cobrado (el neto, menos lo devuelto) y Pendiente salen formateados y nunca como un 0 inventado si no hay dato', () => {
        expect(inicioCashView(null)).toBeNull();
        expect(inicioCashView({ totals: { cashed: 1234.5, net: 1200 } })).toBe(`1.200,00${NBSP}€`);
        expect(inicioPendingView(undefined)).toBeNull();
        expect(inicioPendingView({ total: 0 })).toBe(`0,00${NBSP}€`);
    });
});

describe('pending', () => {
    it('pendingParams manda all=0 o all=1', () => {
        expect(pendingParams(false)).toEqual({ all: 0 });
        expect(pendingParams(true)).toEqual({ all: 1 });
    });
    const data = {
        total: 150, lostTotal: 200, lostCount: 3,
        clients: [{ client: 'Ana Mas', tickets: 2, pending: 100 }, { client: null, tickets: 1, pending: 50 }],
        tickets: [
            { id: 2, date: '2026-10-01', number: 'B-2', client: null, total: 80, cashed: 30, pending: 50, daysSince: 40, lost: false,
                items: [{ name: 'Abrigo', size: 'M', color: 'Marino', units: 1, amount: 80 }], payments: [{ date: '2026-10-01', method: 105, amount: 30 }] },
            { id: 1, date: '2026-09-01', number: 'A-1', client: 'Ana Mas', total: 100, cashed: 0, pending: 100, daysSince: 70, lost: true, items: [], payments: [] }
        ]
    };
    it('pendingView: el total no cuenta lo perdido y la nota lo dice (en singular con 1)', () => {
        expect(pendingView(data)).toEqual({
            total: `150,00${NBSP}€`,
            lostNote: `Sin contar 200,00${NBSP}€ de 3 tickets de hace más de dos años, que se dan por perdidos`
        });
        expect(pendingView({ ...data, lostCount: 1 }).lostNote).toMatch(/de 1 ticket de hace/);
        expect(pendingView({ ...data, lostTotal: 0, lostCount: 0 }).lostNote).toBeNull();
    });
    it('pendingClients: una fila por persona y las ventas sin clienta como «Sin registrar»', () => {
        expect(pendingClients(data.clients)).toEqual([
            { key: 'Ana Mas', name: 'Ana Mas', anonymous: false, tickets: '2 tickets', pending: `100,00${NBSP}€`, since: null, lost: null },
            { key: '__sin-registrar', name: 'Sin registrar', anonymous: true, tickets: '1 ticket', pending: `50,00${NBSP}€`, since: null, lost: null }
        ]);
        expect(pendingClients(undefined)).toEqual([]);
        expect(pendingClients([{ client: 'Ana', tickets: 2, pending: 360, lost: 300, since: '2024-05-25' }])[0]).toMatchObject({
            since: 'desde el 25/05/2024', lost: `300,00${NBSP}€ perdido`
        });
    });
    it('itemText: nombre, talla, color y unidades solo si las hay', () => {
        expect(itemText({ name: 'Abrigo', size: 'M', color: 'Marino', units: 1 })).toBe('Abrigo · T. M · Marino');
        expect(itemText({ name: 'Falda', size: null, color: null, units: 2 })).toBe('Falda · 2 uds.');
    });
    it('pendingRows va del más antiguo al más reciente, anónima sin nombre y días en singular', () => {
        const rows = pendingRows(data.tickets);
        expect(rows.map((r) => r.id)).toEqual([1, 2]);
        expect(rows[0].client).toBe('Ana Mas');
        expect(rows[1].client).toBe('Anónima');
        expect(rows[0].date).toBe('01/09/2026');
        expect(rows[0].days).toBe('70 días');
        expect(rows[1].payments).toEqual([{ key: '2026-10-01|105|0', date: '01/10/2026', method: 'Bizum', amount: `30,00${NBSP}€` }]);
        expect(rows[1].items).toEqual([{ key: '0', text: 'Abrigo · T. M · Marino', amount: `80,00${NBSP}€` }]);
        expect([rows[0].lost, rows[1].lost]).toEqual([true, false]);
        expect(pendingRows([{ ...data.tickets[0], daysSince: 1 }])[0].days).toBe('1 día');
        expect(pendingRows([{ ...data.tickets[0], daysSince: 0 }])[0].days).toBe('Hoy');
    });
    it('pagina de 12 en 12', () => {
        expect(PENDING_ROWS).toBe(12);
    });
});

describe('methodLabel', () => {
    it('traduce los códigos y deja pasar un texto', () => {
        expect(methodLabel(0)).toBe('Contado');
        expect(methodLabel('1')).toBe('Tarjeta');
        expect(methodLabel(3)).toBe('A cuenta');
        expect(methodLabel(2)).toBe('Vale');
        expect(methodLabel(102)).toBe('Devolución');
        expect(methodLabel('bizum')).toBe('Bizum');
        expect(methodLabel(null)).toBe('—');
        expect(methodLabel(999)).toBe('Otra');
    });
});
