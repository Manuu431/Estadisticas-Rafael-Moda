import { beforeAll, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import SalesFilters from './SalesFilters.jsx';
import { DEFAULT_SALES_PERIOD } from '../utils/salesPeriod.js';

const OPTIONS = {
    brands: ['Escorpión', 'Lois'],
    families: ['Abrigos', 'Camisas'],
    colors: ['Azul marino', 'Negro'],
    sizes: ['S', 'M', '38', 'Única']
};

vi.mock('../hooks/useFetch.js', () => ({ useFetch: () => ({ data: OPTIONS }) }));

beforeAll(() => {
    window.innerWidth = 375;
    window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
});

const setup = () => {
    const onFilterChange = vi.fn();
    const onPeriodChange = vi.fn();
    render(<SalesFilters period={DEFAULT_SALES_PERIOD} onPeriodChange={onPeriodChange} onFilterChange={onFilterChange} />);
    const lastFilters = () => onFilterChange.mock.calls.at(-1)[0];
    return { lastFilters, onPeriodChange };
};

const openSheet = () => fireEvent.click(screen.getByRole('button', { name: /Filtros/ }));
const sheet = () => screen.getByRole('dialog');
const toggleOf = (label) => within(sheet()).getByRole('button', { name: new RegExp(`^${label}: `) });
const pick = (label, option) => {
    fireEvent.click(toggleOf(label));
    fireEvent.click(within(sheet()).getByRole('option', { name: option }));
};
const type = (label, value) => fireEvent.change(within(sheet()).getByLabelText(label), { target: { value } });
const press = (name) => fireEvent.click(within(sheet()).getByRole('button', { name }));

describe('SalesFilters en móvil, barra', () => {
    it('lleva buscador, Todo / Mujer / Hombre y «Filtros», sin «Más filtros»', () => {
        setup();
        expect(screen.getByLabelText('Buscar ventas')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Hombre' })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Filtros/ })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Más filtros/ })).not.toBeInTheDocument();
    });

    it('la sección se aplica al momento', () => {
        const { lastFilters } = setup();
        fireEvent.click(screen.getByRole('button', { name: 'Mujer' }));
        expect(lastFilters()).toEqual({ section: 'mujer' });
    });

    it('el buscador se aplica 300 ms después de dejar de escribir', async () => {
        const { lastFilters } = setup();
        fireEvent.change(screen.getByLabelText('Buscar ventas'), { target: { value: 'escorpion' } });
        expect(lastFilters()).toEqual({});
        await waitFor(() => expect(lastFilters()).toEqual({ search: 'escorpion' }), { timeout: 1000 });
    });
});

describe('SalesFilters en móvil, hoja «Filtros»', () => {
    it('trae Periodo, Marca, Familia, Talla, Color, Precio, Beneficio y Franja, sin ID ni Descuento', () => {
        setup();
        openSheet();
        const labels = [...sheet().querySelectorAll('.sheet-label')].map((label) => label.textContent);
        expect(labels).toEqual(['Periodo', 'Marca', 'Familia', 'Talla', 'Color', 'Precio de venta (€)', 'Beneficio (€)', 'Franja']);
        expect(within(sheet()).queryByText('ID')).not.toBeInTheDocument();
        expect(within(sheet()).queryByText('Descuento')).not.toBeInTheDocument();
    });

    it('los seis desplegables son botones con lista propia (sin <select> nativo), con «Todas» / «Todos» primero', () => {
        setup();
        openSheet();
        expect(sheet().querySelector('select')).toBeNull();
        const first = (label) => {
            const toggle = toggleOf(label);
            fireEvent.click(toggle);
            return within(toggle.parentElement).getAllByRole('option')[0].textContent;
        };
        expect(first('Marca')).toBe('Todas');
        expect(first('Familia')).toBe('Todas');
        expect(first('Talla')).toBe('Todas');
        expect(first('Color')).toBe('Todos');
        expect(toggleOf('Periodo')).toHaveAccessibleName('Periodo: Este mes');
    });

    it('«Cerrar» y «Ver resultados» están en la hoja', () => {
        setup();
        openSheet();
        expect(within(sheet()).getByRole('button', { name: 'Cerrar' })).toBeInTheDocument();
        expect(within(sheet()).getByRole('button', { name: 'Ver resultados' })).toBeInTheDocument();
        expect(within(sheet()).getByRole('button', { name: 'Limpiar' })).toBeInTheDocument();
    });

    it('nada se aplica hasta pulsar «Ver resultados», y entonces se aplica todo a la vez', async () => {
        const { lastFilters, onPeriodChange } = setup();
        openSheet();
        pick('Marca', 'Lois');
        pick('Familia', 'Camisas');
        pick('Talla', 'M');
        pick('Color', 'Negro');
        type('Precio de venta (€), desde', '50');
        type('Beneficio (€), hasta', '80');
        pick('Periodo', 'Este año');
        expect(lastFilters()).toEqual({});
        expect(onPeriodChange).not.toHaveBeenCalled();
        press('Ver resultados');
        expect(lastFilters()).toEqual({ family: 'Camisas', size: 'M', color: 'Negro', unit_price_min: '50', profit_max: '80', brand: 'Lois' });
        expect(onPeriodChange).toHaveBeenLastCalledWith({ key: 'ano', from: '', to: '' });
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 1500 });
    });

    it('«Personalizado…» enseña «Desde» y «Hasta» bajo el periodo', () => {
        setup();
        openSheet();
        expect(within(sheet()).queryByLabelText('Desde')).not.toBeInTheDocument();
        pick('Periodo', 'Personalizado…');
        expect(within(sheet()).getByLabelText('Desde')).toBeInTheDocument();
        expect(within(sheet()).getByLabelText('Hasta')).toBeInTheDocument();
    });

    it('«Limpiar» vacía toda la hoja, lo aplica y cierra, pero no toca la sección', async () => {
        const { lastFilters, onPeriodChange } = setup();
        fireEvent.click(screen.getByRole('button', { name: 'Hombre' }));
        openSheet();
        pick('Marca', 'Lois');
        pick('Familia', 'Camisas');
        pick('Periodo', 'Este año');
        press('Ver resultados');
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 1500 });
        expect(lastFilters()).toEqual({ family: 'Camisas', brand: 'Lois', section: 'hombre' });
        openSheet();
        press('Limpiar');
        expect(lastFilters()).toEqual({ section: 'hombre' });
        expect(onPeriodChange).toHaveBeenLastCalledWith(DEFAULT_SALES_PERIOD);
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 1500 });
    });

    it('con «Personalizado…» y una fecha sin poner, «Ver resultados» no cierra ni aplica nada y dice qué falta', async () => {
        const { lastFilters, onPeriodChange } = setup();
        openSheet();
        pick('Periodo', 'Personalizado…');
        pick('Familia', 'Camisas');
        type('Desde', '2026-06-01');
        press('Ver resultados');
        expect(within(sheet()).getByRole('alert')).toHaveTextContent('Elige las dos fechas del periodo.');
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(onPeriodChange).not.toHaveBeenCalled();
        expect(lastFilters()).toEqual({});
    });

    it('lo que ya habías puesto en la hoja se conserva tras el aviso', () => {
        setup();
        openSheet();
        pick('Periodo', 'Personalizado…');
        pick('Familia', 'Camisas');
        type('Desde', '2026-06-01');
        press('Ver resultados');
        expect(within(sheet()).getByLabelText('Desde')).toHaveValue('2026-06-01');
        expect(toggleOf('Familia')).toHaveAccessibleName('Familia: Camisas');
        expect(toggleOf('Periodo')).toHaveAccessibleName('Periodo: Personalizado…');
    });

    it('al completar las fechas el aviso desaparece y «Ver resultados» aplica el periodo', async () => {
        const { lastFilters, onPeriodChange } = setup();
        openSheet();
        pick('Periodo', 'Personalizado…');
        type('Desde', '2026-06-01');
        press('Ver resultados');
        expect(within(sheet()).getByRole('alert')).toBeInTheDocument();
        type('Hasta', '2026-06-30');
        expect(within(sheet()).queryByRole('alert')).not.toBeInTheDocument();
        pick('Familia', 'Camisas');
        press('Ver resultados');
        expect(onPeriodChange).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'custom', from: '2026-06-01', to: '2026-06-30' }));
        expect(lastFilters()).toEqual({ family: 'Camisas' });
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument(), { timeout: 1500 });
    });

    it('con «Desde» posterior a «Hasta» tampoco aplica y lo explica', () => {
        const { onPeriodChange } = setup();
        openSheet();
        pick('Periodo', 'Personalizado…');
        type('Desde', '2026-06-30');
        type('Hasta', '2026-06-01');
        press('Ver resultados');
        expect(within(sheet()).getByRole('alert')).toHaveTextContent('«Desde» no puede ser posterior a «Hasta».');
        expect(onPeriodChange).not.toHaveBeenCalled();
    });

    it('cambiar el periodo a otro que no es Personalizado quita el aviso', () => {
        setup();
        openSheet();
        pick('Periodo', 'Personalizado…');
        press('Ver resultados');
        expect(within(sheet()).getByRole('alert')).toBeInTheDocument();
        pick('Periodo', 'Este año');
        expect(within(sheet()).queryByRole('alert')).not.toBeInTheDocument();
    });
});