import { describe, expect, it } from 'vitest';
import { zonesState, zonesKpis, areaRows, rankingRows, cityRows, zonesNotes } from './clientZones.js';

const NBSP = ' ';

// Datos inventados (nunca los de la tienda).
const group = (extra) => ({ clients: 0, active: 0, tickets: 0, total: 0, share: null, ...extra });

const ZONES = {
    shop: { city: 'Oliva', province: 'Valencia' },
    summary: {
        clients: 200, active: 80, tickets: 900, total: 10000,
        noProvince: { clients: 10, tickets: 20, total: 500 },
        noPostalCode: { clients: 30, tickets: 50, total: 800 }
    },
    areas: [
        { key: 'local', name: 'En la población de la tienda', ...group({ clients: 100, active: 50, tickets: 500, total: 6000, share: 0.6 }) },
        { key: 'provincia', name: 'Resto de la provincia', ...group({ clients: 60, active: 20, tickets: 250, total: 3000, share: 0.3 }) },
        { key: 'fuera', name: 'Fuera de la provincia', ...group({ clients: 30, active: 10, tickets: 120, total: 800, share: 0.08 }) },
        { key: 'sinZona', name: 'Sin zona conocida', ...group({ clients: 10, active: 0, tickets: 30, total: 200, share: 0.02 }) }
    ],
    provinces: [
        { name: 'Valencia', ...group({ clients: 160, active: 70, tickets: 750, total: 9000, share: 0.9 }) },
        { name: 'Alicante', ...group({ clients: 30, active: 10, tickets: 120, total: 500, share: 0.05 }) }
    ],
    cities: [
        { name: 'Oliva', province: 'Valencia', ...group({ clients: 100, active: 50, tickets: 500, total: 6000.5, share: 0.6 }) },
        { name: 'Pego', province: null, ...group({ clients: 1, active: 0, tickets: 1, total: -20, share: null }) }
    ],
    postalCodes: [
        { code: '467', province: 'Valencia', ...group({ clients: 150, active: 60, tickets: 700, total: 8000, share: 0.8 }) },
        { code: '037', province: 'Alicante', ...group({ clients: 20, active: 5, tickets: 40, total: 400, share: 0.04 }) }
    ]
};

describe('zonesState', () => {
    it('error, cargando, vacío y listo', () => {
        expect(zonesState({ data: null, error: new Error('x') })).toEqual({ kind: 'error' });
        expect(zonesState({ data: null, error: null })).toEqual({ kind: 'loading' });
        expect(zonesState({ data: { ...ZONES, summary: { ...ZONES.summary, clients: 0 } }, error: null })).toEqual({
            kind: 'empty', message: 'Todavía no hay clientas con compras.'
        });
        expect(zonesState({ data: ZONES, error: null })).toEqual({ kind: 'ready' });
    });
});

describe('zonesKpis', () => {
    it('clientas, poblaciones y provincias distintas, y con zona conocida', () => {
        const kpis = zonesKpis(ZONES);
        expect(kpis.map((k) => k.label)).toEqual(['Clientas con compras', 'Poblaciones distintas', 'Provincias distintas', 'Con zona conocida']);
        expect(kpis[0]).toMatchObject({ value: '200', note: '80 compraron en el último año' });
        expect(kpis[1].value).toBe('2');
        expect(kpis[2].value).toBe('2');
        expect(kpis[3]).toMatchObject({ value: '95,0 %', note: 'Con población o provincia' });
    });
});

describe('areaRows', () => {
    it('nombra las zonas con la tienda, y da recuento, importe y parte', () => {
        const rows = areaRows(ZONES);
        expect(rows.map((r) => r.label)).toEqual(['En Oliva', 'Resto de Valencia', 'Fuera de Valencia', 'Sin zona conocida']);
        expect(rows[0]).toMatchObject({ clients: '100 clientas · 50,0 %', amount: `6.000${NBSP}€`, amountShare: '60,0 %' });
        expect(rows[0].width).toEqual({ '--w': '60%' });
    });
    it('singular con una clienta', () => {
        const rows = areaRows({ ...ZONES, areas: [{ key: 'local', ...group({ clients: 1, total: 10 }) }] });
        expect(rows[0].clients).toMatch(/^1 clienta ·/);
    });
});

describe('rankingRows', () => {
    it('provincias: importe redondeado y barra sobre el total', () => {
        const rows = rankingRows(ZONES.provinces, ZONES.summary);
        expect(rows[0]).toMatchObject({ key: 'Valencia', label: 'Valencia', clients: '160 clientas · 80,0 %', amount: `9.000${NBSP}€`, amountShare: '90,0 %' });
        expect(rows[0].width).toEqual({ '--w': '90%' });
    });
    it('tramos de CP: «467xx» y debajo la provincia', () => {
        const rows = rankingRows(ZONES.postalCodes, ZONES.summary, { postal: true });
        expect(rows[0]).toMatchObject({ key: '467', label: '467xx', detail: 'Valencia' });
    });
});

describe('cityRows', () => {
    it('poblaciones con provincia («—» si falta) e importe con signo menos', () => {
        const rows = cityRows(ZONES.cities);
        expect(rows[0]).toMatchObject({ name: 'Oliva', province: 'Valencia', clients: '100', active: '50', tickets: '500', amount: `6.001${NBSP}€`, share: '60,0 %' });
        expect(rows[1]).toMatchObject({ province: '—', amount: `−20${NBSP}€`, share: '—' });
    });
});

describe('zonesNotes', () => {
    it('avisa de lo que no se puede situar', () => {
        expect(zonesNotes(ZONES)).toEqual({
            provinces: '10 clientas sin provincia no salen en esta lista.',
            postalCodes: '30 clientas sin código postal válido no salen en esta lista.'
        });
    });
    it('sin nada que avisar, nada', () => {
        const clean = { ...ZONES, summary: { ...ZONES.summary, noProvince: { clients: 0 }, noPostalCode: { clients: 0 } } };
        expect(zonesNotes(clean)).toEqual({ provinces: null, postalCodes: null });
    });
});
