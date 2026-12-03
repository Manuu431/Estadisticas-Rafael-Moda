import { describe, expect, it } from 'vitest';
import { NO_SHARE, anonymousView } from './clientsAnonymous.js';

const data = {
    registered: { amount: 3000, tickets: 40 },
    anonymous: { amount: 1000.5, tickets: 1 },
    anonymousShare: { amount: 0.25, tickets: 0.0244 }
};

describe('anonymousView', () => {
    it('da importe y tickets de cada grupo y el % anónimo por importe', () => {
        expect(anonymousView(data)).toEqual({
            registered: { amount: '3.000,00 €', tickets: '40 tickets' },
            anonymous: { amount: '1.000,50 €', tickets: '1 ticket' },
            share: '25,0 %',
            shareTickets: '2,4 % de los tickets'
        });
    });

    it('un % null es «sin dato», nunca 0 %', () => {
        const view = anonymousView({ ...data, anonymousShare: { amount: null, tickets: null } });
        expect(view.share).toBe(NO_SHARE);
        expect(view.shareTickets).toBe('');
        expect(NO_SHARE).toBe('Sin datos suficientes');
    });

    it('un 0 de verdad sí se enseña como 0,0 %', () => {
        expect(anonymousView({ ...data, anonymousShare: { amount: 0, tickets: 0 } }).share).toBe('0,0 %');
    });

    it('sin respuesta, devuelve null', () => {
        expect(anonymousView(null)).toBeNull();
    });
});
