import { describe, expect, it } from 'vitest';
import { SECTION_LABELS, getValueLabel } from './labels.js';

describe('etiquetas de sección', () => {
    it('el backend ya devuelve unisex: se enseña «Unisex» en tablas y desgloses', () => {
        expect(getValueLabel('section', 'unisex')).toBe('Unisex');
        expect(getValueLabel('section', 'mujer')).toBe('Mujer');
    });

    it('los botones de sección son Mujer, Hombre y Unisex', () => {
        expect(Object.keys(SECTION_LABELS)).toEqual(['mujer', 'hombre', 'unisex']);
    });

    it('un valor desconocido se enseña tal cual', () => {
        expect(getValueLabel('section', 'niños')).toBe('niños');
    });
});
