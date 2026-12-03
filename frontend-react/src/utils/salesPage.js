import { capitalize, formatMoney } from './format.js';
import { marginView, profitText } from './margin.js';

export const PAGE_SIZE = 12;

const EMPTY = { lines: 0, units: 0, amountCents: 0, profitCents: 0 };

export const salesRequest = (filters, { isMobile, page, count }) => ({
    ...filters,
    limit: String(isMobile ? count : PAGE_SIZE),
    offset: String(isMobile ? 0 : (page - 1) * PAGE_SIZE)
});

// El margen (cobertura de coste, regla del 70 %) viene de /api/sales; si el servidor no lo manda, no se inventa.
export const salesSummary = (summary) => summary
    ? {
        lines: summary.lines,
        units: summary.units,
        amountCents: Math.round(summary.amount * 100),
        profitCents: Math.round(summary.profit * 100),
        ...('margin' in summary ? { margin: summary.margin } : {})
    }
    : EMPTY;

// Beneficio del resumen de Ventas con la misma regla que Inicio, Gastos y Comparativa (utils/margin.js):
// sin ningún coste conocido, un guion (no un 0) y la nota que lo explica. `known` = hay beneficio que pintar en verde.
export const salesProfit = (summary) => {
    if (!('margin' in summary)) return { text: formatMoney(summary.profitCents), note: null, known: true };
    const view = marginView(summary.margin);
    return { text: profitText(summary.margin, summary.profitCents, formatMoney), note: capitalize(view.text), known: view.kind !== 'none' };
};
