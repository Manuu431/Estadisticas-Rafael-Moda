import { formatEuros, formatEurosSigned, formatNumber, formatShare } from './format.js';

const NO_COST = 'sin datos de coste suficientes';

// Decide qué se cuenta del margen. El servidor ya aplica la regla del 70 % (hasEnoughCost); aquí solo se elige el texto.
export function marginView(margin) {
    if (margin?.hasEnoughCost && margin.margin !== null) {
        return { kind: 'percent', text: `margen ${formatShare(margin.margin, 1).replace('−', '-')}` };
    }
    if (margin?.coverage > 0) return { kind: 'partial', text: `margen sobre el ${formatShare(margin.coverage, 1)} de las ventas` };
    return { kind: 'none', text: NO_COST };
}

// Sin ningún coste conocido, el beneficio sería un 0 inventado: se enseña un guion.
export function profitText(margin, profit, format = formatEuros) {
    return marginView(margin).kind === 'none' ? '—' : format(profit);
}

export function returnsText(returns) {
    const units = Math.abs(returns?.units ?? 0);
    if (units === 0) return null;
    return `${formatNumber(units)} ${units === 1 ? 'devuelta' : 'devueltas'} · ${formatEuros(Math.abs(returns.amount))}`;
}

// Lo mismo que returnsText, pero por piezas, para que la pantalla pueda envolver solo las cifras (modo privacidad).
export function returnsParts(returns) {
    const units = Math.abs(returns?.units ?? 0);
    if (units === 0) return null;
    return { units: formatNumber(units), label: units === 1 ? 'devuelta' : 'devueltas', amount: formatEuros(Math.abs(returns.amount)) };
}

// Beneficio de una línea de Ventas. `null` = la línea no tiene coste: no se sabe, no es 0.
export function lineProfit(profit, { signGains = true } = {}) {
    if (profit === null || profit === undefined) return { kind: 'none', text: 'sin coste' };
    const value = Number(profit);
    const text = value >= 0 && !signGains ? formatEuros(value) : formatEurosSigned(value);
    return { kind: value < 0 ? 'loss' : 'gain', text };
}

// Las filas por periodo no traen su propia cobertura de coste: si el total no tiene margen fiable, el % de cada fila tampoco.
export function periodShareNote(margin) {
    const view = marginView(margin);
    if (view.kind === 'percent') return null;
    return `${view.text.charAt(0).toUpperCase()}${view.text.slice(1)}: por eso no se enseña el porcentaje de cada periodo.`;
}
