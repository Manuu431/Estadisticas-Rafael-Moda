import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import ComparePeriods from './ComparePeriods.jsx';
import CompareKpis from './CompareKpis.jsx';
import { compareKpis } from '../../utils/compare.js';
import { DAY_PARTS_NAMES } from '../../utils/dayParts.js';

const DATES = {
    a: { key: 'custom', from: '2026-10-01', to: '2026-10-31' },
    b: { key: 'custom', from: '2025-10-01', to: '2025-10-31' }
};

const setup = (mode) => render(
    <ComparePeriods
        mode={mode}
        onModeChange={vi.fn()}
        options={[]}
        a=""
        b=""
        onChoose={vi.fn()}
        dates={DATES}
        onDatesChange={vi.fn()}
        dayPartsDates={DATES.a}
        onDayPartsDatesChange={vi.fn()}
    />
);

describe('Comparativa, «Mañana y tarde»', () => {
    it('es la cuarta opción de «Comparar»', () => {
        setup('dates');
        const modes = screen.getByRole('group', { name: 'Comparar por' });
        expect([...modes.querySelectorAll('button')].map((button) => button.textContent)).toEqual(['Fechas', 'Campañas', 'Temporadas', 'Mañana y tarde']);
    });

    it('pide un solo periodo y dice qué es A, qué es B y que solo cuentan de lunes a viernes', () => {
        setup('dayParts');
        expect(screen.getByText('Periodo')).toBeInTheDocument();
        expect(screen.queryByText('Periodo A')).not.toBeInTheDocument();
        expect(screen.getAllByLabelText(/Desde|Hasta/)).toHaveLength(2);
        expect(screen.getByText('A: las mañanas')).toBeInTheDocument();
        expect(screen.getByText('B: las tardes')).toBeInTheDocument();
        expect(screen.getByText('De lunes a viernes: los sábados por la tarde no se abre.')).toBeInTheDocument();
    });

    it('las cifras dicen «frente a X por la tarde»', () => {
        const summary = { total: 100, units: 2, tickets: 1, profit: 40, margin: null };
        render(<CompareKpis kpis={compareKpis(summary, summary)} shortB={DAY_PARTS_NAMES.shortB} inB={DAY_PARTS_NAMES.inB} isMobile={false} />);
        expect(screen.getAllByText(/por la tarde$/).length).toBeGreaterThan(0);
        expect(screen.queryByText(/ en Tarde/)).not.toBeInTheDocument();
    });
});
