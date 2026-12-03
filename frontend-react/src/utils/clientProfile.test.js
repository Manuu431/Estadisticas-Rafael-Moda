import { describe, expect, it } from 'vitest';
import {
    profileUrl, profilePath, profileState, profileHeader, profileKpis, yearRows, favouriteRows, FAVOURITE_TABS, ticketRows, pendingView, profileItemText,
    ticketFilterOptions, ticketsTotalText, monthRows
} from './clientProfile.js';
import { DATABASE_TABLES } from '../config/database.js';

const TODAY = new Date(2026, 10, 13);

const summary = (overrides = {}) => ({
    tickets: 12, total: 1234.5, averageTicket: 102.88, units: 20, firstPurchase: '2014-02-03', lastPurchase: '2026-10-03',
    returns: { amount: 0, units: 0 }, ...overrides
});

describe('rutas de la ficha', () => {
    it('la página y la API llevan el id', () => {
        expect(profilePath(7)).toBe('/clientes/ficha/7');
        expect(profileUrl('7')).toBe(`${DATABASE_TABLES.clients.endpoint}/7/profile`);
    });

    it('un id que no es un entero positivo no pide nada', () => {
        for (const bad of ['abc', '0', '-1', '07', '1.5', '', undefined]) expect(profileUrl(bad)).toBeNull();
    });
});

describe('profileState', () => {
    it('cargando, error, no existe y lista', () => {
        expect(profileState({ data: null, error: null })).toEqual({ kind: 'loading' });
        expect(profileState({ data: null, error: { response: { status: 500 } } })).toEqual({ kind: 'error' });
        expect(profileState({ data: null, error: { response: { status: 404 } } })).toEqual({ kind: 'missing' });
        expect(profileState({ data: null, error: { response: { status: 400 } } })).toEqual({ kind: 'missing' });
        expect(profileState({ data: { client: {} }, error: null })).toEqual({ kind: 'ready' });
    });

    it('un error gana a los datos antiguos', () => {
        expect(profileState({ data: { client: {} }, error: { response: { status: 500 } } })).toEqual({ kind: 'error' });
    });
});

describe('profileHeader', () => {
    it('lugar con la regla de la lista, pastilla de estado y desde cuándo es clienta', () => {
        const header = profileHeader({
            client: { name: 'Ana', city: 'Pego', province: 'Alicante', postal_code: '03780' }, status: 'riesgo', summary: summary()
        });
        expect(header).toEqual({
            name: 'Ana', place: 'Pego (Alicante) · 03780', status: { label: 'En riesgo', className: 'client-status is-risk' },
            since: 'Clienta desde el 03/02/2014'
        });
    });

    it('sin compras: sin pastilla ni «desde»', () => {
        const header = profileHeader({ client: { name: 'Ana', city: null, province: null, postal_code: null }, status: 'sin-compras', summary: summary({ firstPurchase: null }) });
        expect(header.status).toBeNull();
        expect(header.since).toBeNull();
        expect(header.place).toBe('');
    });
});

describe('profileKpis', () => {
    it('total, compras, ticket medio, prendas y última compra con el tiempo que ha pasado', () => {
        expect(profileKpis(summary(), TODAY)).toEqual([
            { label: 'Total gastado', value: '1.234,50 €' },
            { label: 'Compras', value: '12', note: '20 prendas' },
            { label: 'Ticket medio', value: '102,88 €' },
            { label: 'Última compra', value: '03/10/2026', note: 'Hace 1 mes' }
        ]);
    });

    it('devoluciones solo si las hay; un total negativo lleva «−»; sin compras, guiones', () => {
        const kpis = profileKpis(summary({ total: -50, returns: { amount: 40, units: 1 } }), TODAY);
        expect(kpis[0].value).toBe('−50,00 €');
        expect(kpis[1].note).toBe('20 prendas · 1 devuelta (40,00 €)');
        const none = profileKpis(summary({ tickets: 0, total: 0, averageTicket: null, units: 0, lastPurchase: null }), TODAY);
        expect(none.map((kpi) => kpi.value)).toEqual(['0,00 €', '0', '—', '—']);
        expect(none[3].note).toBeUndefined();
    });

    it('hace menos de un mes y hace años', () => {
        expect(profileKpis(summary({ lastPurchase: '2026-11-01' }), TODAY)[3].note).toBe('Hace menos de un mes');
        expect(profileKpis(summary({ lastPurchase: '2023-05-01' }), TODAY)[3].note).toBe('Hace 3 años y 6 meses');
    });
});

describe('yearRows', () => {
    it('barras proporcionales al mejor año; un año sin compras dice «Sin compras»', () => {
        const rows = yearRows([{ year: 2026, total: 50, tickets: 1 }, { year: 2025, total: 0, tickets: 0 }, { year: 2024, total: 200, tickets: 3 }]);
        expect(rows).toEqual([
            { year: 2026, total: '50 €', tickets: '1 ticket', width: { '--w': '25%' }, empty: false, expandable: false },
            { year: 2025, total: '0 €', tickets: 'Sin compras', width: { '--w': '0%' }, empty: true, expandable: false },
            { year: 2024, total: '200 €', tickets: '3 tickets', width: { '--w': '100%' }, empty: false, expandable: true }
        ]);
    });

    it('un año solo con devoluciones (importe negativo) no pinta barra y lleva «−»', () => {
        const [row] = yearRows([{ year: 2026, total: -40, tickets: 0 }]);
        expect(row.total).toBe('−40 €');
        expect(row.width).toEqual({ '--w': '0%' });
    });
});

// Pedido por Manuel (13/11/2026): un año con más de una compra se despliega mes a mes. Se calcula con los tickets que
// ya trae la ficha y con las reglas del servidor (importe = sus líneas, que ya vienen sin los cobros de apartados;
// compra = un ticket con alguna prenda o arreglo vendido), así que los meses suman lo que dice el año.
describe('monthRows', () => {
    const line = (amount, units = 1, kind = 'product') => ({ amount, units, kind });
    const tickets = [
        { id: 5, date: '2026-10-20', total: 80, items: [line(80)] },
        { id: 4, date: '2026-10-03', total: 120, items: [line(130, 2), line(-10, -1, 'discount')] },
        { id: 3, date: '2026-03-15', total: -40, items: [line(-40, -1)] },
        { id: 2, date: '2026-01-10', total: 30, items: [line(30, 1, 'service')] },
        { id: 1, date: '2025-12-31', total: 999, items: [line(999)] }
    ];

    it('solo los meses con algún ticket de ese año, del más reciente al más antiguo, con importe y compras', () => {
        expect(monthRows(tickets, 2026)).toEqual([
            { key: '2026-10', month: 'Octubre', total: '200 €', tickets: '2 tickets', width: { '--w': '100%' }, empty: false },
            { key: '2026-03', month: 'Marzo', total: '−40 €', tickets: 'Sin compras', width: { '--w': '0%' }, empty: true },
            { key: '2026-01', month: 'Enero', total: '30 €', tickets: '1 ticket', width: { '--w': '15%' }, empty: false }
        ]);
    });

    it('un año sin tickets no tiene meses', () => {
        expect(monthRows(tickets, 2020)).toEqual([]);
        expect(monthRows([], 2026)).toEqual([]);
    });
});

describe('favouriteRows', () => {
    it('cuatro pestañas: marca y familia por importe, talla y color por prendas', () => {
        expect(FAVOURITE_TABS.map((tab) => [tab.value, tab.by])).toEqual([['brand', 'total'], ['family', 'total'], ['size', 'units'], ['color', 'units']]);
    });

    it('por importe: la barra se mide con el importe y la cifra principal es el importe', () => {
        expect(favouriteRows([{ name: 'Lois', total: 200, units: 3 }, { name: 'Mango', total: 50, units: 4 }], 'total')).toEqual([
            { name: 'Lois', value: '200 €', detail: '3 prendas', width: { '--w': '100%' } },
            { name: 'Mango', value: '50 €', detail: '4 prendas', width: { '--w': '25%' } }
        ]);
    });

    it('por prendas: la cifra principal son las prendas', () => {
        expect(favouriteRows([{ name: 'M', total: 200, units: 4 }, { name: 'L', total: 50, units: 1 }], 'units')).toEqual([
            { name: 'M', value: '4 prendas', detail: '200 €', width: { '--w': '100%' } },
            { name: 'L', value: '1 prenda', detail: '50 €', width: { '--w': '25%' } }
        ]);
    });
});

describe('ticketRows', () => {
    const ticket = {
        id: 30, date: '2026-10-03', number: 31793, total: 120, pending: 20, lost: false,
        items: [
            { name: 'Abrigo', brand: 'Lois', size: 'M', color: 'Marino', units: 2, amount: 130, kind: 'product' },
            { name: 'Jersey', brand: 'Sin marca', size: null, color: null, units: -1, amount: -40, kind: 'product' },
            { name: 'Arreglo', brand: 'Sin marca', size: null, color: null, units: 1, amount: 10, kind: 'service' },
            { name: 'Descuento', brand: 'Sin marca', size: null, color: null, units: -1, amount: -10, kind: 'discount' }
        ]
    };

    it('fecha, número, resumen de lo que lleva, total y pendiente', () => {
        const [row] = ticketRows([ticket]);
        expect(row).toMatchObject({
            id: 30, date: '03/10/2026', number: '31793', total: '120,00 €', pending: '20,00 €', lost: false,
            summary: '2 prendas · 1 devuelta · 1 arreglo'
        });
        expect(row.items.map((item) => [item.text, item.amount])).toEqual([
            ['Abrigo · Lois · T. M · Marino · 2 uds.', '130,00 €'],
            ['Jersey · devuelta', '−40,00 €'],
            ['Arreglo', '10,00 €'],
            ['Descuento', '−10,00 €']
        ]);
    });

    it('sin pendiente, null; un ticket sin líneas dice «Sin prendas»', () => {
        const [row] = ticketRows([{ ...ticket, pending: 0, items: [] }]);
        expect(row.pending).toBeNull();
        expect(row.summary).toBe('Sin prendas');
    });

    // Pedido por Manuel (13/11/2026): lo que se pagó de cada ticket, como en Cobros.
    it('lo cobrado y los pagos (fecha · forma · importe); una devolución en efectivo sale en negativo', () => {
        const [row] = ticketRows([{
            ...ticket,
            cashed: 100,
            payments: [{ date: '2026-10-03', method: 'A cuenta', amount: 60 }, { date: '2026-10-20', method: 'Devolución efectivo', amount: -10 }]
        }]);
        expect(row.cashed).toBe('100,00 €');
        expect(row.payments.map((p) => [p.date, p.method, p.amount])).toEqual([
            ['03/10/2026', 'A cuenta', '60,00 €'],
            ['20/10/2026', 'Devolución efectivo', '−10,00 €']
        ]);
    });

    it('sin pagos apuntados, lo cobrado es «—» (no un 0 inventado)', () => {
        const [row] = ticketRows([{ ...ticket, payments: [] }]);
        expect(row.cashed).toBe('—');
        expect(row.payments).toEqual([]);
        expect(ticketRows([ticket])[0].payments).toEqual([]);
    });

    it('la marca «Sin marca» no se escribe', () => {
        expect(profileItemText({ name: 'Falda', brand: 'Sin marca', size: 'S', color: null, units: 1, kind: 'product' })).toBe('Falda · T. S');
    });
});

describe('pendingView', () => {
    it('lo que debe hoy y, aparte, lo que se da por perdido', () => {
        expect(pendingView({ total: 20, tickets: 1, lostTotal: 0, lostCount: 0 })).toEqual({ value: '20,00 €', note: 'En 1 ticket' });
        expect(pendingView({ total: 20, tickets: 2, lostTotal: 15.5, lostCount: 1 })).toEqual({
            value: '20,00 €', note: 'En 2 tickets · sin contar 15,50 € de hace más de dos años'
        });
        expect(pendingView({ total: 0, tickets: 0, lostTotal: 15.5, lostCount: 1 })).toEqual({
            value: '0,00 €', note: 'Sin contar 15,50 € de hace más de dos años'
        });
        expect(pendingView({ total: 0, tickets: 0, lostTotal: 0, lostCount: 0 })).toBeNull();
    });
});

describe('filtros de los tickets', () => {
    const item = (extra) => ({ name: 'Vestido', brand: 'Lois', family: 'Vestidos', section: 'mujer', size: 'M', color: 'Negro', units: 1, amount: 50, kind: 'product', ...extra });
    const tickets = [
        { id: 2, date: '2026-10-03', total: 120, items: [item({ brand: 'Mango', size: 'S', color: null }), item({ name: 'Descuento', brand: 'Sin marca', family: 'Descuento', size: null, color: null, kind: 'discount' })] },
        { id: 1, date: '2024-01-03', total: 80, items: [item({ family: 'Abrigos', section: 'hombre', size: 'XL' })] }
    ];

    it('opciones sacadas de sus prendas (sin descuentos ni arreglos), con «Todas» / «Todos» delante', () => {
        const options = ticketFilterOptions(tickets);
        const values = (list) => list.map((o) => o.value);
        expect(options.years).toEqual([{ value: '', label: 'Todos' }, { value: '2026', label: '2026' }, { value: '2024', label: '2024' }]);
        expect(values(options.brand)).toEqual(['', 'Lois', 'Mango']);
        expect(options.brand[0].label).toBe('Todas');
        expect(values(options.family)).toEqual(['', 'Abrigos', 'Vestidos']);
        expect(options.section).toEqual([{ value: '', label: 'Todas' }, { value: 'mujer', label: 'Mujer' }, { value: 'hombre', label: 'Hombre' }]);
        expect(values(options.size)).toEqual(['', 'S', 'XL']);
        expect(values(options.color)).toEqual(['', 'Negro']);
    });

    it('la línea de lo que queda: «N tickets · X €»', () => {
        expect(ticketsTotalText(tickets)).toBe('2 tickets · 200,00 €');
        expect(ticketsTotalText([{ total: -40 }])).toBe('1 ticket · −40,00 €');
        expect(ticketsTotalText([])).toBe('0 tickets · 0,00 €');
    });
});
