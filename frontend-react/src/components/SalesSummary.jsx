import { Skeleton } from '../pages/controlPanel/cards/CardState.jsx';
import { formatMoney, formatSalesLines, formatUnits } from '../utils/format.js';
import { salesProfit } from '../utils/salesPage.js';

const UNKNOWN = '—';

// With no sales the profit really is 0 and there is no margin to explain: the note only shows when there are lines.
const profitOf = (kind, summary) => (kind === 'ready' ? salesProfit(summary) : { text: formatMoney(summary.profitCents), note: null, known: true });

function SalesSummary({ kind, summary }) {
    if (kind === 'loading') {
        return (
            <div className="d-flex flex-column align-items-end gap-2 panel-summary" aria-hidden="true">
                <Skeleton className="sales-summary-skeleton" />
                <Skeleton className="sales-summary-skeleton is-short" />
            </div>
        );
    }
    if (kind === 'error') {
        return (
            <p className="m-0 panel-summary">
                <strong>{UNKNOWN}</strong> vendidos · <strong>{UNKNOWN}</strong> de beneficio
                <br />
                {UNKNOWN} líneas de venta · {UNKNOWN} prendas
            </p>
        );
    }
    const profit = profitOf(kind, summary);
    return (
        <p className="m-0 panel-summary">
            <strong>{formatMoney(summary.amountCents)}</strong> vendidos · <strong>{profit.text}</strong> de beneficio
            <br />
            {formatSalesLines(summary.lines)} · {formatUnits(summary.units)}
            {profit.note && (
                <>
                    <br />
                    <span className="panel-summary-margin">{profit.note}</span>
                </>
            )}
        </p>
    );
}

export function SalesSummaryCard({ kind, summary }) {
    if (kind === 'loading') {
        return (
            <div className="sales-card" aria-hidden="true">
                <Skeleton className="sales-card-skeleton" />
                <Skeleton className="sales-card-skeleton" />
                <Skeleton className="sales-card-skeleton is-wide" />
            </div>
        );
    }
    const known = kind !== 'error';
    const profit = known ? profitOf(kind, summary) : { text: UNKNOWN, note: null, known: true };
    return (
        <div className="sales-card">
            <div className="sales-card-stat">
                <span className="sales-card-label">Vendido</span>
                <span className="sales-card-value">{known ? formatMoney(summary.amountCents) : UNKNOWN}</span>
            </div>
            <div className="sales-card-stat">
                <span className="sales-card-label">Beneficio</span>
                <span className={`sales-card-value${profit.known ? ' sales-card-profit' : ''}`}>{profit.text}</span>
                {profit.note && <span className="sales-card-margin">{profit.note}</span>}
            </div>
            <span className="sales-card-note">{known ? `${formatSalesLines(summary.lines)} · ${formatUnits(summary.units)}` : `${UNKNOWN} líneas de venta · ${UNKNOWN} prendas`}</span>
        </div>
    );
}

export default SalesSummary;
