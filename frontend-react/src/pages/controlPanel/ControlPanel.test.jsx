import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ControlPanel from './ControlPanel.jsx';
import axios from '../../config/axios.js';
import { DATABASE_TABLES } from '../../config/database.js';

vi.mock('../../config/axios.js', () => ({ default: { get: vi.fn(), post: vi.fn() } }));

describe('Inicio, cabecera', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
        vi.setSystemTime(new Date(2026, 10, 13, 12, 30, 0));
        vi.resetAllMocks();
    });

    const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });

    it('enseña solo la fecha, sin «Actualizado a las …»', async () => {
        // Las tarjetas se quedan cargando: aquí solo importa la cabecera.
        axios.get.mockImplementation(() => new Promise(() => {}));
        render(<MemoryRouter><ControlPanel title="Inicio" /></MemoryRouter>);
        await flush();
        const kicker = screen.getByText(/Viernes, 13 de noviembre de 2026/);
        expect(kicker).toHaveTextContent(/^Viernes, 13 de noviembre de 2026$/);
    });
});

// F10: la franja de la URL (?franja=afternoon) va a la semana, al mes y a las marcas; cobros y campañas no la llevan.
describe('Inicio, franja (mañana / tarde)', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
        vi.setSystemTime(new Date(2026, 10, 13, 12, 30, 0));
        vi.resetAllMocks();
        axios.get.mockImplementation(() => new Promise(() => {}));
    });

    const flush = () => act(async () => { await vi.advanceTimersByTimeAsync(0); });
    const paramsOf = (url) => axios.get.mock.calls.filter(([called]) => called === url).map(([, options]) => options?.params ?? {});
    const noDayPart = () => axios.get.mock.calls.every(([, options]) => !('dayPart' in (options?.params ?? {})));

    it('sin franja no manda dayPart a nadie; el control empieza en «Todo»', async () => {
        render(<MemoryRouter><ControlPanel title="Inicio" /></MemoryRouter>);
        await flush();
        expect(noDayPart()).toBe(true);
        const franja = screen.getByRole('group', { name: 'Franja del día' });
        expect(franja.querySelector('[aria-pressed="true"]')).toHaveTextContent('Todo');
    });

    it('con ?franja=afternoon la manda a resumen, días y marcas, pero no a cobros ni campañas', async () => {
        render(<MemoryRouter initialEntries={['/?franja=afternoon']}><ControlPanel title="Inicio" /></MemoryRouter>);
        await flush();
        const S = DATABASE_TABLES.statistics;
        for (const url of [S.summary, S.daily, S.brands]) {
            expect(paramsOf(url).length).toBeGreaterThan(0);
            expect(paramsOf(url).every((params) => params.dayPart === 'afternoon')).toBe(true);
        }
        for (const url of [S.cash, S.pending, DATABASE_TABLES.campaigns.endpoint]) {
            expect(paramsOf(url).some((params) => 'dayPart' in params)).toBe(false);
        }
    });

    it('una franja desconocida en la URL se trata como «Todo»', async () => {
        render(<MemoryRouter initialEntries={['/?franja=noche']}><ControlPanel title="Inicio" /></MemoryRouter>);
        await flush();
        expect(noDayPart()).toBe(true);
    });
});
