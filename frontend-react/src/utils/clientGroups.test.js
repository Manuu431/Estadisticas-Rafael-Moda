import { describe, expect, it } from 'vitest';
import { blockState, campaignRows, campaignNotes, familyRows, hasSales, sectionRows, shareText, summaryRows } from './clientGroups.js';

// Datos inventados (nunca los de la tienda).
const pair = (registered, anonymous) => ({ registered, anonymous });
const VIEW = {
    registered: { amount: 9000, tickets: 120, units: 200, averageTicket: 75, returns: 300 },
    anonymous: { amount: 1000, tickets: 25, units: 30, averageTicket: 40, returns: 0 },
    registeredShare: 0.9,
    sections: [
        { key: 'mujer', ...pair({ amount: 7000, share: 0.7778 }, { amount: 500, share: 0.5 }) },
        { key: 'hombre', ...pair({ amount: 1500, share: 0.1667 }, { amount: 500, share: 0.5 }) },
        { key: 'unisex', ...pair({ amount: 500, share: 0.0556 }, { amount: 0, share: 0 }) }
    ],
    families: [
        { name: 'Vestidos', other: false, ...pair({ amount: 4000, share: 0.5 }, { amount: 100, share: 0.125 }) },
        { name: 'Faldas', other: false, ...pair({ amount: -20, share: -0.0025 }, { amount: 0, share: null }) },
        { name: null, other: true, ...pair({ amount: 4020, share: 0.5025 }, { amount: 700, share: 0.875 }) }
    ]
};

describe('blockState', () => {
    it('error gana a los datos; sin datos, cargando; si no, listo', () => {
        expect(blockState({ data: { a: 1 }, error: new Error('x') })).toBe('error');
        expect(blockState({ data: null, error: null })).toBe('loading');
        expect(blockState({ data: { a: 1 }, error: null })).toBe('ready');
    });
});

describe('shareText', () => {
    it('con un decimal y el signo menos tipográfico; null es una raya, nunca 0 %', () => {
        expect(shareText(0.5)).toBe('50,0 %');
        expect(shareText(-0.0025)).toBe('−0,3 %');
        expect(shareText(null)).toBe('—');
        expect(shareText(0)).toBe('0,0 %');
    });
});

describe('summaryRows', () => {
    it('una fila por cifra y una columna por grupo: vendido, parte, ticket medio, tickets y devuelto', () => {
        expect(summaryRows(VIEW)).toEqual([
            { key: 'amount', label: 'Vendido', registered: '9.000 €', anonymous: '1.000 €' },
            { key: 'share', label: 'Parte de las ventas', registered: '90,0 %', anonymous: '10,0 %' },
            { key: 'average', label: 'Ticket medio', registered: '75,00 €', anonymous: '40,00 €' },
            { key: 'tickets', label: 'Tickets', registered: '120', anonymous: '25' },
            { key: 'returns', label: 'Devuelto', registered: '300 €', anonymous: '0 €' }
        ]);
    });

    it('sin tickets el ticket medio es una raya y sin parte fiable no se inventa', () => {
        const rows = summaryRows({ ...VIEW, registeredShare: null, anonymous: { amount: 0, tickets: 0, units: 0, averageTicket: null, returns: 0 } });
        expect(rows.find((row) => row.key === 'share')).toMatchObject({ registered: '—', anonymous: '—' });
        expect(rows.find((row) => row.key === 'average').anonymous).toBe('—');
    });
});

describe('hasSales', () => {
    it('sin tickets ni importe en los dos grupos no hay nada que enseñar', () => {
        expect(hasSales(VIEW)).toBe(true);
        const empty = { amount: 0, tickets: 0, units: 0, averageTicket: null, returns: 0 };
        expect(hasSales({ ...VIEW, registered: empty, anonymous: empty })).toBe(false);
    });
});
describe('sectionRows y familyRows', () => {
    it('secciones con su nombre, la parte y el importe de cada grupo', () => {
        expect(sectionRows(VIEW)[0]).toEqual({
            key: 'mujer', label: 'Mujer',
            registered: { share: '77,8 %', amount: '7.000 €' },
            anonymous: { share: '50,0 %', amount: '500 €' }
        });
    });

    it('familias en el orden del servidor, «Otras familias» al final y los negativos con «−»', () => {
        const rows = familyRows(VIEW);
        expect(rows.map((row) => row.label)).toEqual(['Vestidos', 'Faldas', 'Otras familias']);
        expect(rows[1].registered).toEqual({ share: '−0,3 %', amount: '−20 €' });
        expect(rows[1].anonymous.share).toBe('—');
        expect(rows[2].key).toBe('other');
    });
});

const edition = (extra) => ({
    id: 1, name: 'Rebajas 2025', typeName: 'Rebajas', start: '2025-01-07', end: '2025-02-28',
    inProgress: false, firstDataYear: false, clients: 40, newClients: 6, returning: 34, newShare: 0.15, ...extra
});

describe('campaignRows', () => {
    it('nombre, fechas con el año, clientas, nuevas con su parte y las que ya habían comprado', () => {
        expect(campaignRows([edition()])[0]).toEqual({
            key: 1, label: 'Rebajas 2025', dates: '7 ene – 28 feb 2025', inProgress: false,
            clients: '40', clientsText: '40 clientas', newClients: '6', newText: '6 nuevas', newShare: '15,0 %', returning: '34'
        });
    });

    it('la edición en curso lo dice; la del primer año con datos lleva asterisco; sin clientas, la parte es una raya', () => {
        const [current, first] = campaignRows([
            edition({ id: 2, name: 'Navidad 2026-27', start: '2026-12-01', end: '2027-01-06', inProgress: true }),
            edition({ id: 3, name: 'Rebajas 2011', firstDataYear: true, clients: 0, newClients: 0, returning: 0, newShare: null })
        ]);
        expect(current.inProgress).toBe(true);
        expect(current.dates).toBe('1 dic 2026 – 6 ene 2027');
        expect(first.label).toBe('Rebajas 2011*');
        expect(first.newShare).toBe('—');
        expect(campaignRows([edition({ clients: 1, newClients: 1 })])[0]).toMatchObject({ clientsText: '1 clienta', newText: '1 nueva' });
    });
});

describe('campaignNotes', () => {
    it('explica «nueva», el asterisco del primer año y la edición en curso, solo si salen', () => {
        expect(campaignNotes([edition()], 2011)).toEqual(['Nueva: su primera compra fue durante la campaña.']);
        expect(campaignNotes([edition({ firstDataYear: true, start: '2011-01-07' }), edition({ inProgress: true })], 2011)).toEqual([
            'Nueva: su primera compra fue durante la campaña.',
            '* 2011 es el primer año con datos: todas las que compraron cuentan como nuevas.',
            'La campaña en curso cuenta hasta hoy.'
        ]);
    });
});
