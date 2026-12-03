import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import TypeDialog from './TypeDialog.jsx';

vi.mock('../utils/useIsMobile.js', () => ({ useIsMobile: () => false }));

const SAVED = { id: 1, name: 'Rebajas', first_year: 2020, repeats: 1, last_year: null, start_month: 7, start_day: 1, end_month: 8, end_day: 31 };
const open = (props = {}) => render(<TypeDialog show onHide={() => {}} data={{}} mode="create" type="campaignTypes" {...props} />);
const toggleOf = (label) => screen.getByRole('button', { name: new RegExp(`^${label}: `) });
const optionsOf = (label) => {
    const toggle = toggleOf(label);
    fireEvent.click(toggle);
    return within(toggle.parentElement).getAllByRole('option').map((item) => item.textContent);
};
const pick = (label, option) => {
    const toggle = toggleOf(label);
    fireEvent.click(toggle);
    fireEvent.click(within(toggle.parentElement).getByRole('option', { name: option }));
};

describe('TypeDialog, desplegables de mes y día', () => {
    it('usan la lista de la app, no un select nativo, y empiezan en «Mes» y «Día»', () => {
        open();
        expect(document.querySelector('.rm-dialog select')).toBeNull();
        expect(toggleOf('Mes de inicio')).toHaveAccessibleName('Mes de inicio: Mes');
        expect(toggleOf('Día de fin')).toHaveAccessibleName('Día de fin: Día');
    });

    it('la etiqueta visible apunta al botón', () => {
        open();
        expect(screen.getByText('Mes de inicio', { selector: 'label' })).toHaveAttribute('for', toggleOf('Mes de inicio').id);
    });

    it('el mes lista los doce meses y el día depende del mes elegido', () => {
        open();
        expect(optionsOf('Mes de inicio')).toHaveLength(13);
        expect(optionsOf('Día de inicio')).toEqual(['Día']);
        pick('Mes de inicio', 'Febrero');
        const days = optionsOf('Día de inicio');
        expect(days).toHaveLength(30);
        expect(days.at(-1)).toBe('29');
        pick('Mes de inicio', 'Abril');
        expect(optionsOf('Día de inicio')).toHaveLength(31);
    });

    it('al cambiar el mes se vacía el día', () => {
        open();
        pick('Mes de inicio', 'Marzo');
        pick('Día de inicio', '15');
        expect(toggleOf('Día de inicio')).toHaveAccessibleName('Día de inicio: 15');
        pick('Mes de inicio', 'Mayo');
        expect(toggleOf('Mes de inicio')).toHaveAccessibleName('Mes de inicio: Mayo');
        expect(toggleOf('Día de inicio')).toHaveAccessibleName('Día de inicio: Día');
    });

    it('al editar enseña el mes y el día guardados', () => {
        open({ mode: 'edit', data: SAVED });
        expect(toggleOf('Mes de inicio')).toHaveAccessibleName('Mes de inicio: Julio');
        expect(toggleOf('Día de fin')).toHaveAccessibleName('Día de fin: 31');
    });

    it('al visualizar los cuatro desplegables están desactivados', () => {
        open({ mode: 'view', data: SAVED });
        for (const label of ['Mes de inicio', 'Día de inicio', 'Mes de fin', 'Día de fin']) expect(toggleOf(label)).toBeDisabled();
    });

    it('elegir el mes quita su error de validación tras intentar crear', async () => {
        open();
        fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
        expect(await screen.findByText('Elige el mes de inicio.')).toBeInTheDocument();
        pick('Mes de inicio', 'Enero');
        await waitFor(() => expect(screen.queryByText('Elige el mes de inicio.')).not.toBeInTheDocument());
        expect(screen.getByText('Elige el día de inicio.')).toBeInTheDocument();
    });
});
