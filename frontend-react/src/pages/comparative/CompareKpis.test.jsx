import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import CompareKpis from './CompareKpis.jsx';
import { compareKpis } from '../../utils/compare.js';

const full = { coverage: 1, margin: 0.4, profit: 80, hasEnoughCost: true };
const none = { coverage: 0, margin: null, profit: 0, hasEnoughCost: false };
const summary = (margin) => ({ total: 200, profit: 80, units: 10, tickets: 4, margin });

describe('CompareKpis: nota de cobertura de coste', () => {
    it('con margen fiable en los dos periodos, la tarjeta de Beneficio lo cuenta', () => {
        render(<CompareKpis kpis={compareKpis(summary(full), summary(full))} shortB="2025" isMobile={false} />);
        expect(screen.getByLabelText('Beneficio')).toHaveTextContent('Margen 40,0 % · 2025: margen 40,0 %');
    });

    it('sin coste suficiente lo dice y el beneficio queda en un guion', () => {
        render(<CompareKpis kpis={compareKpis(summary(none), summary(full))} shortB="2025" isMobile />);
        const card = screen.getByLabelText('Beneficio');
        expect(card).toHaveTextContent('Sin datos de coste suficientes · 2025: margen 40,0 %');
        expect(card).toHaveTextContent('—');
    });

    it('solo la tarjeta de Beneficio lleva la nota', () => {
        const { container } = render(<CompareKpis kpis={compareKpis(summary(full), summary(full))} shortB="2025" isMobile={false} />);
        expect(container.querySelectorAll('.compare-kpi-margin')).toHaveLength(1);
    });
});
