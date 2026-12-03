import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import PrivateData, { Private } from './PrivateData.jsx';
import PrivacyToggle from './PrivacyToggle.jsx';
import { usePrivacyMode } from '../hooks/usePrivacyMode.js';
import WeekSales from '../pages/controlPanel/cards/WeekSales.jsx';
import MonthSummary from '../pages/controlPanel/cards/MonthSummary.jsx';

function Demo() {
    const { visible, toggle } = usePrivacyMode();
    return (
        <>
            <PrivacyToggle visible={visible} onToggle={toggle} />
            <PrivateData hidden={!visible}><h2>Ventas</h2><Private>1.234,00 €</Private></PrivateData>
        </>
    );
}

describe('modo privacidad', () => {
    it('empieza oculto: la zona lo marca, el título sigue a la vista y hay aviso para lectores', () => {
        const { container } = render(<Demo />);
        const zone = container.querySelector('.privacy-zone');
        expect(zone).toHaveClass('is-hidden');
        expect(zone).not.toHaveAttribute('inert');
        expect(screen.getByRole('heading', { name: 'Ventas' })).toBeVisible();
        expect(zone.querySelector('.private-num')).toHaveTextContent('1.234,00 €');
        expect(screen.getByRole('status')).toHaveTextContent('Datos ocultos');
        expect(screen.getByRole('button', { name: 'Mostrar datos' })).toHaveAttribute('aria-pressed', 'false');
    });

    it('al pulsar muestra los datos y al pulsar otra vez los oculta', () => {
        const { container } = render(<Demo />);
        const button = screen.getByRole('button', { name: 'Mostrar datos' });
        fireEvent.click(button);
        const zone = container.querySelector('.privacy-zone');
        expect(zone).not.toHaveClass('is-hidden');
        expect(button).toHaveAttribute('aria-pressed', 'true');
        expect(button).toHaveTextContent('Ocultar datos');
        expect(screen.queryByRole('status')).not.toBeInTheDocument();
        fireEvent.click(button);
        expect(zone).toHaveClass('is-hidden');
        expect(button).toHaveTextContent('Mostrar datos');
    });

    it('no se recuerda: al montar de nuevo vuelve a estar oculto', () => {
        const first = renderHook(() => usePrivacyMode());
        act(() => first.result.current.toggle());
        expect(first.result.current.visible).toBe(true);
        first.unmount();
        const second = renderHook(() => usePrivacyMode());
        expect(second.result.current.visible).toBe(false);
    });
});

describe('qué se difumina en las tarjetas de Inicio', () => {
    const margin = { coverage: 0.95, margin: 0.505, profit: 5248.82, hasEnoughCost: true };
    const summary = {
        summary: { total: 20783.09, units: 300, tickets: 150, mujer: 15000, hombre: 5783.09, profit: 5248.82, margin, returns: { amount: -40, units: -1 } },
        compared: { total: 20063.8, units: 290, tickets: 140, mujer: 14000, hombre: 6063.8, profit: 10000 }
    };
    const daily = { days: [{ date: '2026-01-05', total: 100 }], comparedDays: [{ date: '2025-01-05', total: 80 }] };
    const blurred = (container) => [...container.querySelectorAll('.private-num')].map((node) => node.textContent.replace(/\u00a0/g, ' '));

    it('el beneficio y los importes y recuentos de devoluciones se difuminan; el margen y los porcentajes no', () => {
        const month = { start: new Date(2026, 8, 1), end: new Date(2026, 8, 30) };
        const chart = { from: new Date(2026, 0, 1), to: new Date(2026, 9, 2) };
        const a = render(<MonthSummary summary={summary} daily={daily} month={month} chart={chart} />);
        expect(blurred(a.container)).toContain('5.248,82 €');
        expect(blurred(a.container).join('|')).not.toMatch(/%/);
        expect(a.container.textContent).toContain('50,5');
        a.unmount();
        const b = render(<WeekSales summary={summary} daily={daily} from={new Date(2026, 8, 25)} to={new Date(2026, 9, 1)} showSplit />);
        const nums = blurred(b.container);
        expect(nums).toContain('40,00 €');
        expect(nums).toContain('1');
        expect(nums.join('|')).not.toMatch(/%/);
        expect(b.container.querySelector('.delta-pill .private-num')).toBeNull();
        expect(b.container.textContent.replace(/\u00a0/g, ' ')).toContain('1 devuelta · 40,00 €');
    });
});
