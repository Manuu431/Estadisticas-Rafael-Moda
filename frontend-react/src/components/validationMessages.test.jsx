import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import TypeDialog from './TypeDialog.jsx';
import EditionDialog from './EditionDialog.jsx';
import Login from '../pages/Login.jsx';

vi.mock('../utils/useIsMobile.js', () => ({ useIsMobile: () => false }));

const field = (id) => document.getElementById(`dialog-${id}`);

describe('mensajes de validación en español', () => {
    it('TypeDialog: campos vacíos', async () => {
        render(<TypeDialog show onHide={() => {}} data={{}} mode="create" type="campaignTypes" />);
        fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
        expect(await screen.findByText('Escribe el nombre.')).toBeInTheDocument();
        expect(screen.getByText('Escribe el año de inicio.')).toBeInTheDocument();
        expect(screen.getByText('Elige el mes de inicio.')).toBeInTheDocument();
        expect(screen.getByText('Elige el día de fin.')).toBeInTheDocument();
    });

    it('TypeDialog: nombre demasiado largo y año fuera de rango', async () => {
        render(<TypeDialog show onHide={() => {}} data={{}} mode="create" type="campaignTypes" />);
        fireEvent.change(field('name'), { target: { name: 'name', value: 'x'.repeat(31) } });
        fireEvent.change(field('first_year'), { target: { name: 'first_year', value: '1900' } });
        fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
        expect(await screen.findByText('El nombre no puede tener más de 30 caracteres.')).toBeInTheDocument();
        expect(screen.getByText('El año de inicio no puede ser anterior a 1975.')).toBeInTheDocument();
    });

    it('EditionDialog: fechas vacías', async () => {
        render(<EditionDialog show onHide={() => {}} data={{}} mode="create" type="campaigns" />);
        fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
        expect(await screen.findByText('Elige la fecha de inicio.')).toBeInTheDocument();
        expect(screen.getByText('Elige la fecha de finalización.')).toBeInTheDocument();
    });

    it('EditionDialog: gastos demasiado altos', async () => {
        render(<EditionDialog show onHide={() => {}} data={{}} mode="create" type="campaigns" />);
        fireEvent.change(field('expenses'), { target: { name: 'expenses', value: '99999999' } });
        fireEvent.click(screen.getByRole('button', { name: 'Crear' }));
        expect(await screen.findByText('Los gastos no pueden superar los 9.999.999.')).toBeInTheDocument();
    });

    it('Login: correo y contraseña vacíos', async () => {
        render(<MemoryRouter><Login /></MemoryRouter>);
        fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
        expect(await screen.findByText('Escribe tu correo electrónico.')).toBeInTheDocument();
        expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument();
    });
});
