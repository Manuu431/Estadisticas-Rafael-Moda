import { describe, expect, it } from 'vitest';
import { activeCount, dateInRange, filterClients, filterDays, filterLost, filterPending, filterProfileTickets, inRange, LOST_DEFAULTS, normalizeText, numberOrNull, pendingByPerson, ticketUnits } from './listFilters.js';

describe('piezas', () => {
    it('numberOrNull: vacío es «sin filtro»; acepta coma decimal', () => {
        expect(numberOrNull('')).toBeNull();
        expect(numberOrNull(undefined)).toBeNull();
        expect(numberOrNull('12,5')).toBe(12.5);
        expect(numberOrNull('0')).toBe(0);
        expect(numberOrNull('abc')).toBeNull();
    });
    it('inRange y dateInRange incluyen los extremos; sin valor no pasa si hay filtro', () => {
        expect(inRange(5, '5', '10')).toBe(true);
        expect(inRange(11, '', '10')).toBe(false);
        expect(inRange(null, '1', '')).toBe(false);
        expect(inRange(null, '', '')).toBe(true);
        expect(dateInRange('2026-03-01', '2026-03-01', '')).toBe(true);
        expect(dateInRange('2026-02-28', '2026-03-01', '')).toBe(false);
        expect(dateInRange(null, '', '2026-03-01')).toBe(false);
    });
    it('normalizeText quita acentos y mayúsculas', () => {
        expect(normalizeText('  Álvarez ÑOÑO ')).toBe('alvarez nono');
    });
    it('activeCount cuenta los campos distintos del valor por defecto', () => {
        expect(activeCount({ a: '', b: '3', sort: 'name' }, { a: '', b: '', sort: 'name' })).toBe(1);
        expect(activeCount({ aFrom: '1', aTo: '2' }, { aFrom: '', aTo: '' }, [['aFrom', 'aTo']])).toBe(1);
    });
});

const TODAY = new Date(2026, 10, 11);
const client = (id, name, extra) => ({
    id, name, city: 'Oliva', province: 'Valencia', postal_code: '46780', tickets: 5, total: 500, averageTicket: 100,
    firstPurchase: '2015-01-01', lastPurchase: '2026-10-01', status: 'habitual', longAgo: false, ...extra
});
const CLIENTS = [
    client(1, 'Ana', { total: 900, tickets: 9, status: 'habitual' }),
    client(2, 'Berta', { total: 200, tickets: 2, averageTicket: 100, status: 'ocasional', lastPurchase: '2019-05-01', firstPurchase: '2019-01-01' }),
    client(3, 'Carmen', { total: 1500, tickets: 4, averageTicket: 375, status: 'riesgo', lastPurchase: '2026-03-01', city: 'Pego', province: 'Alicante' }),
    client(4, 'Dolores', { total: 3000, tickets: 12, averageTicket: 250, status: 'perdida', longAgo: true, lastPurchase: '2020-01-01' }),
    client(5, 'Elena', { total: 0, tickets: 0, averageTicket: null, status: 'sin-compras', lastPurchase: null, firstPurchase: null })
];
const ids = (rows) => rows.map((row) => row.id);

describe('filterClients (Lista)', () => {
    it('sin filtros, el orden por nombre de siempre', () => {
        expect(ids(filterClients(CLIENTS, {}))).toEqual([1, 2, 3, 4, 5]);
    });
    it('estado, compras, gastado, ticket medio y fechas', () => {
        expect(ids(filterClients(CLIENTS, { status: 'riesgo' }))).toEqual([3]);
        expect(ids(filterClients(CLIENTS, { ticketsFrom: '4', ticketsTo: '9' }))).toEqual([1, 3]);
        expect(ids(filterClients(CLIENTS, { totalFrom: '1000' }))).toEqual([3, 4]);
        expect(ids(filterClients(CLIENTS, { averageTo: '120' }))).toEqual([1, 2]);
        expect(ids(filterClients(CLIENTS, { lastFrom: '2026-01-01' }))).toEqual([1, 3]);
        expect(ids(filterClients(CLIENTS, { firstFrom: '2018-01-01', firstTo: '2019-12-31' }))).toEqual([2]);
    });
    it('ordenar por total, compras, última compra o ticket medio; los vacíos al final', () => {
        expect(ids(filterClients(CLIENTS, { sort: 'total-desc' }))).toEqual([4, 3, 1, 2, 5]);
        expect(ids(filterClients(CLIENTS, { sort: 'tickets-desc' }))).toEqual([4, 1, 3, 2, 5]);
        expect(ids(filterClients(CLIENTS, { sort: 'last-desc' }))).toEqual([1, 3, 4, 2, 5]);
        expect(ids(filterClients(CLIENTS, { sort: 'last-asc' }))).toEqual([2, 4, 3, 1, 5]);
        expect(ids(filterClients(CLIENTS, { sort: 'average-desc' }))).toEqual([3, 4, 1, 2, 5]);
    });
});

describe('filterLost (Se pierden)', () => {
    it('por defecto: 3 compras o más y de 8 a 24 meses sin venir; primero en riesgo, luego por lo gastado', () => {
        expect(LOST_DEFAULTS).toMatchObject({ monthsFrom: '8', monthsTo: '24', minTickets: '3' });
        expect(ids(filterLost(CLIENTS, {}, TODAY))).toEqual([3]);
        expect(ids(filterLost(CLIENTS, { monthsFrom: '8', monthsTo: '' }, TODAY))).toEqual([3, 4]);
    });
    it('con 7 meses sin venir ya no sale por defecto (desde el 13/11/2026 «en riesgo» empieza a los 8)', () => {
        const seven = client(6, 'Fina', { tickets: 5, lastPurchase: '2026-04-01' });
        expect(ids(filterLost([...CLIENTS, seven], {}, TODAY))).toEqual([3]);
        expect(ids(filterLost([...CLIENTS, seven], { monthsFrom: '6' }, TODAY))).toEqual([3, 6]);
    });
    it('los extremos por fecha, como la regla del servidor: por defecto salen justo las en riesgo y las perdidas del último año', () => {
        // Hoy 11/11/2026. Hace 24 meses justos (11/11/2024) aún cuenta; el día antes ya es «hace más de dos años»,
        // aunque en meses enteros también sean 24. Hace 8 meses justos (11/3/2026) es habitual; el día antes, en riesgo.
        const edge = [
            client(10, 'Justo 24', { status: 'perdida', lastPurchase: '2024-11-11' }),
            client(11, 'Más de 24', { status: 'perdida', longAgo: true, lastPurchase: '2024-10-31' }),
            client(12, 'Justo 8', { status: 'habitual', lastPurchase: '2026-03-11' }),
            client(13, 'Más de 8', { status: 'riesgo', lastPurchase: '2026-03-10' })
        ];
        expect(ids(filterLost(edge, {}, TODAY)).sort()).toEqual([10, 13]);
        expect(ids(filterLost(edge, { monthsFrom: '0', monthsTo: '' }, TODAY)).sort()).toEqual([10, 11, 12, 13]);
    });
    it('compras mínimas, buscador, provincia, ciudad y gastado', () => {
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', minTickets: '2' }, TODAY))).toEqual([3, 4, 1, 2]);
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', search: 'pego' }, TODAY))).toEqual([3]);
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', province: 'Valencia', totalFrom: '1000' }, TODAY))).toEqual([4]);
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', city: 'Pego' }, TODAY))).toEqual([3]);
    });
    it('ordenar por meses sin venir o por nombre', () => {
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', sort: 'months-asc' }, TODAY))).toEqual([1, 3, 4]);
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', sort: 'name-asc' }, TODAY))).toEqual([1, 3, 4]);
        expect(ids(filterLost(CLIENTS, { monthsFrom: '0', monthsTo: '', sort: 'total-desc' }, TODAY))).toEqual([4, 3, 1]);
    });
});

const ticket = (id, extra) => ({ id, date: '2026-10-01', number: id, client: 'Ana Mas', total: 100, cashed: 40, pending: 60, daysSince: 41, lost: false, ...extra });
const TICKETS = [
    ticket(1, {}),
    ticket(2, { client: null, pending: 15, total: 65, daysSince: 7, date: '2026-11-04' }),
    ticket(3, { client: 'Berta Pla', pending: 126, total: 226, daysSince: 8, date: '2026-11-03' }),
    ticket(4, { client: 'Ana Mas', pending: 300, total: 300, daysSince: 900, lost: true, date: '2024-05-25' })
];

describe('filterPending (Cobros)', () => {
    it('sin filtros, del más antiguo al más reciente', () => {
        expect(ids(filterPending(TICKETS, {}))).toEqual([4, 1, 3, 2]);
    });
    it('buscador por clienta o número, registradas o no, pendiente, total, días y fecha', () => {
        expect(ids(filterPending(TICKETS, { search: 'berta' }))).toEqual([3]);
        expect(ids(filterPending(TICKETS, { search: '2' }))).toEqual([2]);
        expect(ids(filterPending(TICKETS, { who: 'registered' }))).toEqual([4, 1, 3]);
        expect(ids(filterPending(TICKETS, { who: 'anonymous' }))).toEqual([2]);
        expect(ids(filterPending(TICKETS, { pendingFrom: '50', pendingTo: '200' }))).toEqual([1, 3]);
        expect(ids(filterPending(TICKETS, { totalTo: '100' }))).toEqual([1, 2]);
        expect(ids(filterPending(TICKETS, { daysTo: '30' }))).toEqual([3, 2]);
        expect(ids(filterPending(TICKETS, { dateFrom: '2026-11-01' }))).toEqual([3, 2]);
    });
    it('ordenar por lo que se debe o por clienta', () => {
        expect(ids(filterPending(TICKETS, { sort: 'pending-desc' }))).toEqual([4, 3, 1, 2]);
        expect(ids(filterPending(TICKETS, { sort: 'date-desc' }))).toEqual([2, 3, 1, 4]);
        expect(ids(filterPending(TICKETS, { sort: 'client-asc' }))).toEqual([4, 1, 3, 2]);
    });
    it('pendingByPerson: lo que debe cada persona en las filas que quedan, sin los perdidos, anónimas al final', () => {
        expect(pendingByPerson(TICKETS)).toEqual([
            { client: 'Berta Pla', tickets: 1, pending: 126, lost: 0, since: '2026-11-03' },
            { client: 'Ana Mas', tickets: 1, pending: 60, lost: 0, since: '2026-10-01' },
            { client: null, tickets: 1, pending: 15, lost: 0, since: '2026-11-04' }
        ]);
    });
    it('pendingByPerson con los perdidos: los suma, dice cuánto es perdido y desde cuándo se debe', () => {
        expect(pendingByPerson(TICKETS, { includeLost: true })[0]).toEqual({ client: 'Ana Mas', tickets: 2, pending: 360, lost: 300, since: '2024-05-25' });
    });
});

const day = (date, extra) => ({ date, sold: 0, cashed: 0, returned: 0, net: 0, difference: 0, cash: 0, card: 0, bizum: 0, cheques: 0, other: 0, ...extra });
const DAYS = [
    day('2026-11-01'),
    day('2026-11-02', { sold: 687, cashed: 687, net: 682, returned: 5, difference: -5 }),
    day('2026-11-03', { sold: 1256, cashed: 1130, net: 1130, difference: -126 }),
    day('2026-11-04', { sold: 400, cashed: 400, net: 400 })
];

describe('filterDays (Cobros, día a día)', () => {
    it('todos, solo con movimiento o solo con diferencia', () => {
        expect(filterDays(DAYS, {}).map((d) => d.date)).toEqual(['2026-11-04', '2026-11-03', '2026-11-02', '2026-11-01']);
        expect(filterDays(DAYS, { show: 'moving' }).map((d) => d.date)).toEqual(['2026-11-04', '2026-11-03', '2026-11-02']);
        expect(filterDays(DAYS, { show: 'difference' }).map((d) => d.date)).toEqual(['2026-11-03', '2026-11-02']);
    });
    it('ordenar por neto, por vendido o del más antiguo', () => {
        expect(filterDays(DAYS, { sort: 'net-desc' }).map((d) => d.date)[0]).toBe('2026-11-03');
        expect(filterDays(DAYS, { sort: 'sold-desc' }).map((d) => d.date)[0]).toBe('2026-11-03');
        expect(filterDays(DAYS, { sort: 'date-asc' }).map((d) => d.date)[0]).toBe('2026-11-01');
    });
});

// Ficha de clienta (13/11/2026): los tickets de una clienta, filtrados y ordenados en el navegador.
const item = (extra) => ({ name: 'Vestido', brand: 'Lois', family: 'Vestidos', section: 'mujer', size: 'M', color: 'Negro', units: 1, amount: 50, kind: 'product', ...extra });
const PROFILE_TICKETS = [
    // Del servidor llegan del más reciente al más antiguo.
    { id: 4, date: '2026-10-03', number: 31793, total: 120, pending: 20, lost: false, items: [item({ name: 'Abrigo', family: 'Abrigos', units: 2, amount: 130 }), item({ name: 'Descuento', brand: 'Sin marca', kind: 'discount', units: -1, amount: -10 })] },
    { id: 3, date: '2025-06-01', number: 30001, total: -40, pending: 0, lost: false, items: [item({ name: 'Jersey', brand: 'Mango', family: 'Jerseys', section: 'hombre', size: 'L', color: null, units: -1, amount: -40 })] },
    { id: 2, date: '2025-01-15', number: 29000, total: 300, pending: 0, lost: false, items: [item({ units: 3, amount: 270 }), item({ name: 'Arreglo', kind: 'service', brand: 'Sin marca', family: 'Arreglos', section: 'unisex', size: null, color: null, amount: 30 })] },
    { id: 1, date: '2014-02-03', number: 900, total: 80, pending: 15.5, lost: true, items: [item({ brand: 'Mango', color: 'Rojo', amount: 80 })] }
];

describe('filterProfileTickets (ficha de clienta)', () => {
    it('sin filtros, en el orden del servidor: del más reciente al más antiguo', () => {
        expect(ids(filterProfileTickets(PROFILE_TICKETS, {}))).toEqual([4, 3, 2, 1]);
    });
    it('prendas = las que salen por la puerta (sin devoluciones, descuentos ni arreglos)', () => {
        expect(PROFILE_TICKETS.map(ticketUnits)).toEqual([2, 0, 3, 1]);
    });
    it('buscador por prenda, marca o número de ticket, sin acentos ni mayúsculas', () => {
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { search: 'ABRIGO' }))).toEqual([4]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { search: 'mango' }))).toEqual([3, 1]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { search: '2900' }))).toEqual([2]);
    });
    it('año, importe del ticket, prendas y fecha', () => {
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { year: '2025' }))).toEqual([3, 2]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { totalFrom: '100' }))).toEqual([4, 2]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { totalTo: '0' }))).toEqual([3]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { unitsFrom: '2' }))).toEqual([4, 2]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { dateFrom: '2025-01-01', dateTo: '2025-12-31' }))).toEqual([3, 2]);
    });
    it('marca, familia, sección, talla y color: el ticket lleva alguna prenda así (no cuentan descuentos ni arreglos)', () => {
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { brand: 'Mango' }))).toEqual([3, 1]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { brand: 'Sin marca' }))).toEqual([]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { family: 'Abrigos' }))).toEqual([4]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { section: 'hombre' }))).toEqual([3]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { section: 'unisex' }))).toEqual([]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { size: 'L' }))).toEqual([3]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { color: 'Rojo' }))).toEqual([1]);
    });
    it('solo con devoluciones o solo con pendiente (también lo que se da por perdido)', () => {
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { show: 'returns' }))).toEqual([3]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { show: 'pending' }))).toEqual([4, 1]);
    });
    it('ordenar: más antiguo, la compra más grande, la más pequeña y más prendas', () => {
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { sort: 'date-asc' }))).toEqual([1, 2, 3, 4]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { sort: 'total-desc' }))).toEqual([2, 4, 1, 3]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { sort: 'total-asc' }))).toEqual([3, 1, 4, 2]);
        expect(ids(filterProfileTickets(PROFILE_TICKETS, { sort: 'units-desc' }))).toEqual([2, 4, 1, 3]);
    });
    it('a igualdad, el más reciente primero', () => {
        const same = [{ ...PROFILE_TICKETS[3], id: 5, date: '2013-01-01' }, PROFILE_TICKETS[3], { ...PROFILE_TICKETS[3], id: 6, date: '2015-01-01' }];
        expect(ids(filterProfileTickets(same, { sort: 'total-desc' }))).toEqual([6, 1, 5]);
    });
});
