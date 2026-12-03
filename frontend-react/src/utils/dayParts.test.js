import { describe, expect, it } from 'vitest';
import {
    DAY_PART_SEGMENTS,
    DAY_PARTS_NAMES,
    WEEKDAYS_NOTE,
    compareDayPartParams,
    dayPartParams,
    readDayPart
} from './dayParts.js';

describe('franja (mañana / tarde)', () => {
    it('el control es Todo / Mañana / Tarde, con «Todo» vacío para que por defecto no cambie nada', () => {
        expect(DAY_PART_SEGMENTS).toEqual([
            { value: '', label: 'Todo' },
            { value: 'morning', label: 'Mañana' },
            { value: 'afternoon', label: 'Tarde' }
        ]);
    });

    it('lee la franja de la URL y descarta lo que no conoce', () => {
        expect(readDayPart('morning')).toBe('morning');
        expect(readDayPart('afternoon')).toBe('afternoon');
        expect(readDayPart(null)).toBe('');
        expect(readDayPart('tarde')).toBe('');
        expect(readDayPart('evening')).toBe('');
    });

    it('solo manda dayPart a la API si hay una franja elegida', () => {
        expect(dayPartParams('')).toEqual({});
        expect(dayPartParams('morning')).toEqual({ dayPart: 'morning' });
    });
});

describe('Comparativa', () => {
    it('sin franja no manda nada; con franja, la misma en los dos periodos', () => {
        expect(compareDayPartParams('dates', '')).toEqual({});
        expect(compareDayPartParams('campaigns', 'afternoon')).toEqual({ aDayPart: 'afternoon', bDayPart: 'afternoon' });
    });

    it('«Mañana y tarde»: A son las mañanas y B las tardes, solo de lunes a viernes, y no mira el filtro de franja', () => {
        expect(compareDayPartParams('dayParts', '')).toEqual({ aDayPart: 'morning', bDayPart: 'afternoon', weekdays: '1' });
        expect(compareDayPartParams('dayParts', 'morning')).toEqual({ aDayPart: 'morning', bDayPart: 'afternoon', weekdays: '1' });
    });

    it('los nombres y la nota de «Mañana y tarde»', () => {
        expect(DAY_PARTS_NAMES).toEqual({ legendA: 'Mañanas', legendB: 'Tardes', shortA: 'Mañana', shortB: 'Tarde', inB: 'por la tarde' });
        expect(WEEKDAYS_NOTE).toBe('De lunes a viernes: los sábados por la tarde no se abre.');
    });
});
