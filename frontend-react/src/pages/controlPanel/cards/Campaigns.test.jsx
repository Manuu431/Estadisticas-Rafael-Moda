import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Campaigns from './Campaigns.jsx';

const today = new Date(2026, 9, 2);

const campaign = (id, type, typeName, start, end, extra = {}) => ({
    id,
    period_type_id: type,
    type_name: typeName,
    start_date: start,
    end_date: end,
    expenses: 600,
    profits: 5992.47,
    balance: 5392.47,
    ...extra
});

const campaigns = [
    campaign(1, 10, 'Presentación Otoño-Invierno', '2026-09-15', '2026-10-12'),
    campaign(2, 20, 'Black Friday', '2026-11-27', '2026-11-30', { profits: 1108, balance: 1108 }),
    campaign(3, 30, 'Navidad y Reyes', '2026-12-05', '2027-01-07', { profits: 16055, balance: 16055 }),
    campaign(4, 40, 'Rebajas de invierno', '2027-01-07', '2027-02-28', { profits: 6215, balance: 6215 }),
    campaign(5, 20, 'Black Friday', '2025-11-28', '2025-12-01', { profits: 980, balance: 980 })
];

const text = (container) => container.textContent.split(String.fromCharCode(160)).join(' ');

describe('Campaigns', () => {
    it('la campaña en curso va la primera, marcada «En curso», con lo que le queda y el beneficio hasta hoy', () => {
        const { container } = render(<Campaigns campaigns={campaigns} today={today} />);
        const rows = container.querySelectorAll('.panel-date-chip');
        expect(rows).toHaveLength(4);
        expect(screen.getByText('Presentación Otoño-Invierno')).toBeInTheDocument();
        expect(screen.getByText('En curso')).toBeInTheDocument();
        expect(text(container)).toContain('Quedan 10 días');
        expect(text(container)).toContain('+5.992 €');
    });

    it('después, las siguientes por orden de fecha hasta 4 en total, con los días que faltan', () => {
        const { container } = render(<Campaigns campaigns={campaigns} today={today} />);
        expect(screen.getByText('Navidad y Reyes')).toBeInTheDocument();
        expect(screen.getByText('Rebajas de invierno')).toBeInTheDocument();
        expect(screen.getAllByText('Black Friday')).toHaveLength(1);
        expect(text(container)).toContain('en 56 días');
    });

    it('para cada próxima campaña busca el beneficio de su edición anterior', () => {
        const { container } = render(<Campaigns campaigns={campaigns} today={today} />);
        expect(text(container)).toContain('La última vez: +980');
    });

    it('dice «Primera edición» cuando la campaña no se ha hecho nunca', () => {
        render(<Campaigns campaigns={campaigns} today={today} />);
        expect(screen.getAllByText('Primera edición').length).toBeGreaterThan(0);
    });

    it('avisa de que las cifras son de una sección cuando hay filtro y una campaña en curso', () => {
        const { container } = render(<Campaigns campaigns={campaigns} today={today} section="mujer" />);
        expect(text(container)).toContain('Solo Mujer');
    });

    it('sin campaña en curso no dice nada de ella: solo las próximas, sin la etiqueta «En curso»', () => {
        const futuras = campaigns.filter((item) => item.id !== 1);
        render(<Campaigns campaigns={futuras} today={today} />);
        expect(screen.queryByText(/Ninguna campaña en curso/)).toBeNull();
        expect(screen.queryByText('En curso')).toBeNull();
        expect(screen.getByText('Black Friday')).toBeInTheDocument();
        expect(screen.getByText('Rebajas de invierno')).toBeInTheDocument();
    });

    it('mientras no hay datos enseña el esqueleto', () => {
        const { container } = render(<Campaigns campaigns={null} today={today} />);
        expect(container.querySelectorAll('.panel-skeleton').length).toBeGreaterThan(0);
    });

    it('si falla la carga ofrece reintentar', () => {
        const onRetry = vi.fn();
        render(<Campaigns campaigns={null} today={today} error={new Error('boom')} onRetry={onRetry} />);
        screen.getByRole('button', { name: 'Reintentar' }).click();
        expect(onRetry).toHaveBeenCalledOnce();
    });
});
