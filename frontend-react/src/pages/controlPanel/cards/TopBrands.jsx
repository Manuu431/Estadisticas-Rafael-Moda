import { Private } from '../../../components/PrivateData.jsx';
import { formatEuros, formatEurosRound, formatShare, formatUnits, barWidth } from '../../../utils/format.js';
import { CardError, Skeleton } from './CardState.jsx';

function BrandsSkeleton() {
    return (
        <div className="d-flex flex-column gap-4 flex-grow-1">
            <div className="d-flex align-items-end justify-content-between gap-3 pb-3 panel-divider-bottom">
                <div className="d-flex flex-column gap-2 w-50">
                    <Skeleton className="w-25" />
                    <Skeleton className="is-hero" />
                </div>
                <div className="d-flex flex-column gap-2 w-25">
                    <Skeleton className="is-stat" />
                    <Skeleton />
                </div>
            </div>
            <div className="d-flex flex-column gap-3">
                {[0, 1, 2, 3, 4].map((slot) => <Skeleton key={slot} />)}
            </div>
            <Skeleton className="w-50 mt-auto" />
        </div>
    );
}

export default function TopBrands({ brands, error, onRetry }) {
    if (error) return <CardError onRetry={onRetry} />;
    if (!brands) return <BrandsSkeleton />;
    const { ranking, total } = brands;
    const top = ranking[0];
    if (!top) return <div className="sales-state flex-grow-1"><p className="sales-state-text">Todavía no hay ventas en este periodo.</p></div>;
    return (
        <div className="d-flex flex-column gap-4 flex-grow-1">
            <div className="d-flex align-items-end justify-content-between gap-3 flex-wrap pb-3 panel-divider-bottom">
                <div className="d-flex flex-column gap-1">
                    <span className="panel-label is-accent">N.º 1</span>
                    <span className="panel-display panel-display-brand">{top.name}</span>
                </div>
                <div className="d-flex flex-column gap-1 panel-top-brand">
                    <span className="panel-stat"><Private>{formatEurosRound(top.total)}</Private></span>
                    <span className="panel-muted"><Private>{formatUnits(top.units)}</Private> · {formatShare(top.total, total)} de las ventas</span>
                </div>
            </div>
            <ol className="list-unstyled d-flex flex-column gap-3 m-0">
                {ranking.map((brand, index) => (
                    <li className="panel-rank" key={brand.name}>
                        <span className="panel-muted">{index + 1}</span>
                        <span className="fw-medium text-truncate">{brand.name}</span>
                        <span className="panel-track">
                            <span className={`panel-fill d-block${index === 0 ? '' : ' is-soft'}`} style={barWidth(brand.total, top.total)} />
                        </span>
                        <span className="text-end fw-semibold"><Private>{formatEurosRound(brand.total)}</Private></span>
                        <span className="text-end panel-muted"><Private>{formatUnits(brand.units)}</Private></span>
                    </li>
                ))}
            </ol>
            <div className="mt-auto panel-note">Total del periodo: <strong><Private>{formatEuros(total)}</Private></strong></div>
        </div>
    );
}