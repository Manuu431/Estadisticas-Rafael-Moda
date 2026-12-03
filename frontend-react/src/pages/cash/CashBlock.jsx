import { useState } from 'react';
import PanelCard from '../../components/PanelCard.jsx';
import FieldDropdown from '../../components/FieldDropdown.jsx';
import { filterDays } from '../../utils/listFilters.js';
import Pagination from '../../components/Pagination.jsx';
import { Skeleton, CardError } from '../controlPanel/cards/CardState.jsx';
import { CASH_ROWS, cashDayRows, cashKpis } from '../../utils/cash.js';
import { paginate } from '../../utils/paginate.js';

function Group({ label, value, note }) {
    return (
        <div className="d-flex flex-column gap-1">
            <span className="panel-label">{label}</span>
            <span className="panel-stat">{value}</span>
            {note && <span className="panel-muted">{note}</span>}
        </div>
    );
}

function Tone({ view }) {
    return <span className={`cash-diff ${view.tone}`}>{view.text}</span>;
}

function DaysTable({ rows }) {
    return (
        <div className="sales-scroll">
            <div className="cash-table" role="table" aria-label="Cobros día a día">
                <div role="row" className="cash-row is-head">
                    <span role="columnheader">Día</span>
                    <span role="columnheader">Vendido</span>
                    <span role="columnheader">Cobrado</span>
                    <span role="columnheader">Devuelto</span>
                    <span role="columnheader">Neto</span>
                    <span role="columnheader">Diferencia</span>
                    <span role="columnheader">Efectivo</span>
                    <span role="columnheader">Tarjeta</span>
                    <span role="columnheader">Bizum</span>
                    <span role="columnheader">Cheques</span>
                </div>
                {rows.map((row) => (
                    <div role="row" className="cash-row" key={row.key}>
                        <span role="cell" className="cash-cell-name">{row.name}</span>
                        <span role="cell">{row.sold}</span>
                        <span role="cell">{row.cashed}</span>
                        <span role="cell" className="cash-cell-soft">{row.returned}</span>
                        <span role="cell" className="cash-cell-strong">{row.net}</span>
                        <span role="cell"><Tone view={row.difference} /></span>
                        <span role="cell" className="cash-cell-soft">{row.cash}</span>
                        <span role="cell" className="cash-cell-soft">{row.card}</span>
                        <span role="cell" className="cash-cell-soft">{row.bizum}</span>
                        <span role="cell" className="cash-cell-soft">{row.cheques}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

function DaysList({ rows }) {
    return (
        <ul className="m-list list-unstyled m-0" aria-label="Cobros día a día">
            {rows.map((row) => (
                <li className="cash-item" key={row.key}>
                    <span className="cash-item-main">
                        <span className="cash-item-name">{row.name}</span>
                        <span className="cash-item-meta">Vendido {row.sold} · Neto <strong>{row.net}</strong></span>
                        <span className="cash-item-meta">Cobrado {row.cashed} · Devuelto {row.returned}</span>
                        <span className="cash-item-meta">Efectivo {row.cash} · Tarjeta {row.card} · Bizum {row.bizum} · Cheques {row.cheques}</span>
                    </span>
                    <Tone view={row.difference} />
                </li>
            ))}
        </ul>
    );
}

const SHOW_OPTIONS = [
    { value: '', label: 'Todos' },
    { value: 'moving', label: 'Con ventas o cobros' },
    { value: 'difference', label: 'Con diferencia' }
];
const DAY_SORTS = [
    { value: 'date-desc', label: 'Más reciente' },
    { value: 'date-asc', label: 'Más antiguo' },
    { value: 'net-desc', label: 'Más neto en caja' },
    { value: 'sold-desc', label: 'Más vendido' },
    { value: 'difference-desc', label: 'Más diferencia' }
];

function CashSkeleton({ compact }) {
    return (
        <PanelCard title="Cobrado">
            <div className="clients-anon" role="status" aria-label="Cargando los cobros">
                {[0, 1, 2, 3, 4, 5].map((key) => <Skeleton key={key} className="is-stat" />)}
            </div>
            <div className="cash-skeleton-table" aria-hidden="true">
                {Array.from({ length: compact ? 4 : CASH_ROWS }, (_, index) => <Skeleton key={index} className="cash-skeleton-row" />)}
            </div>
        </PanelCard>
    );
}

function CashBlock({ state, data, today, note, compact, onRetry }) {
    const [requested, setRequested] = useState(1);
    const [show, setShow] = useState('');
    const [sort, setSort] = useState('date-desc');
    if (state.kind === 'loading') return <CashSkeleton compact={compact} />;
    if (state.kind === 'error') {
        return (
            <PanelCard title="Cobrado">
                <CardError onRetry={onRetry} />
            </PanelCard>
        );
    }
    const kpis = cashKpis(data.totals);
    const all = cashDayRows(filterDays(data.days, { show, sort }), today, { keepOrder: true });
    const pick = (setter) => (value) => { setter(value); setRequested(1); };
    const { rows, pages, page } = paginate(all, requested, CASH_ROWS);
    return (
        <PanelCard title="Cobrado" note={note}>
            <div className="clients-anon cash-kpis">
                <Group label="Neto en caja" value={kpis.net} note="Cobrado menos devuelto" />
                {kpis.methods.map((method) => <Group key={method.key} label={method.label} value={method.value} />)}
            </div>
            <p className="m-0 panel-note cash-summary">
                Vendido <strong>{kpis.sold}</strong> · Cobrado <strong>{kpis.cashed}</strong> · Devuelto <strong>{kpis.returned}</strong> · Diferencia <Tone view={kpis.difference} />
            </p>
            {state.kind === 'empty' ? (
                <div className="sales-state"><p className="sales-state-text">{state.message}</p></div>
            ) : (
                <>
                    <div className={compact ? 'clients-selects cash-day-filters' : 'd-flex flex-wrap gap-2 cash-day-filters'}>
                        <FieldDropdown label="Días" value={show} options={SHOW_OPTIONS} onChange={pick(setShow)} large={compact} />
                        <FieldDropdown label="Ordenar" value={sort} options={DAY_SORTS} onChange={pick(setSort)} large={compact} alignEnd={compact} />
                    </div>
                    {all.length === 0 && <div className="sales-state"><p className="sales-state-text">No hay días con estos filtros.</p></div>}
                    {compact ? <DaysList rows={rows} /> : <DaysTable rows={rows} />}
                    {pages > 1 && (
                        <div className="cash-days-foot">
                            <Pagination currentPage={page} totalPages={pages} onPageChange={setRequested} totalItems={all.length} pageSize={CASH_ROWS} itemLabel="días" />
                        </div>
                    )}
                </>
            )}
            <p className="m-0 panel-muted">{kpis.vouchers}</p>
        </PanelCard>
    );
}

export default CashBlock;
