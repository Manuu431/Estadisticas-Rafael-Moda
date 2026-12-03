import { useState } from 'react';
import FieldDropdown from '../../components/FieldDropdown.jsx';
import { SearchField } from '../../components/SalesFields.jsx';
import { FiltersSheet, FiltersSheetButton, MoreFiltersButton, MoreFiltersPanel } from '../../components/MoreFilters.jsx';
import { useMoreFilters } from '../../hooks/useMoreFilters.js';
import { filterPending, pendingByPerson } from '../../utils/listFilters.js';
import { formatEuros } from '../../utils/format.js';
import Pagination from '../../components/Pagination.jsx';
import ShowMoreButton from '../../components/table/ShowMoreButton.jsx';
import TicketDetail from '../../components/table/TicketDetail.jsx';
import { Skeleton, CardError } from '../controlPanel/cards/CardState.jsx';
import { useShowMore } from '../../hooks/useShowMore.js';
import { PENDING_ROWS, pendingClients, pendingRows, pendingView } from '../../utils/cash.js';
import { paginate } from '../../utils/paginate.js';

const EMPTY = 'No hay nada pendiente de cobro.';
const NO_MATCH = 'No hay pendientes con estos filtros.';

const WHO_OPTIONS = [
    { value: '', label: 'Todas' },
    { value: 'registered', label: 'Registradas' },
    { value: 'anonymous', label: 'Sin registrar' }
];
const PENDING_SORTS = [
    { value: 'date-asc', label: 'Más antiguo primero' },
    { value: 'date-desc', label: 'Más reciente primero' },
    { value: 'pending-desc', label: 'Más pendiente' },
    { value: 'total-desc', label: 'Ticket más caro' },
    { value: 'client-asc', label: 'Clienta (A–Z)' }
];
const PENDING_FIELDS = [
    { type: 'range', key: 'pending', label: 'Pendiente (€)' },
    { type: 'range', key: 'total', label: 'Total del ticket (€)' },
    { type: 'range', key: 'days', label: 'Días desde la venta' },
    { type: 'dates', key: 'date', label: 'Fecha de la venta' },
    { type: 'select', key: 'sort', label: 'Ordenar por', options: PENDING_SORTS }
];
const PENDING_DEFAULTS = { pendingFrom: '', pendingTo: '', totalFrom: '', totalTo: '', daysFrom: '', daysTo: '', dateFrom: '', dateTo: '', sort: 'date-asc' };

function DesktopTable({ rows }) {
    const [requested, setRequested] = useState(1);
    const [openId, setOpenId] = useState(null);
    const { rows: shown, pages, page } = paginate(rows, requested, PENDING_ROWS);
    return (
        <>
            <div className="sales-scroll">
                <div className="cash-pending-table" role="table" aria-label="Pendientes de cobro">
                    <div role="row" className="cash-pending-row is-head">
                        <span role="columnheader"><span className="visually-hidden">Ver pagos</span></span>
                        <span role="columnheader">Fecha</span>
                        <span role="columnheader">N.º de ticket</span>
                        <span role="columnheader">Clienta</span>
                        <span role="columnheader">Total</span>
                        <span role="columnheader">Cobrado</span>
                        <span role="columnheader">Pendiente</span>
                        <span role="columnheader">Días</span>
                    </div>
                    {shown.map((ticket) => {
                        const open = openId === ticket.id;
                        const panel = `cash-payments-${ticket.id}`;
                        return (
                            <div className={`cash-pending${open ? ' is-open' : ''}`} key={ticket.id}>
                                <div role="row" className="cash-pending-row is-main" onClick={() => setOpenId(open ? null : ticket.id)}>
                                    <span role="cell">
                                        <button
                                            type="button"
                                            className="cash-toggle"
                                            aria-expanded={open}
                                            aria-controls={panel}
                                            aria-label={`Detalle del ticket ${ticket.number}`}
                                        >
                                            <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />
                                        </button>
                                    </span>
                                    <span role="cell">{ticket.date}</span>
                                    <span role="cell">{ticket.number}</span>
                                    <span role="cell" className={`cash-cell-name${ticket.client === 'Anónima' ? ' is-anon' : ''}`}>{ticket.client}</span>
                                    <span role="cell">{ticket.total}</span>
                                    <span role="cell" className="cash-cell-soft">{ticket.cashed}</span>
                                    <span role="cell" className="cash-cell-strong">{ticket.pending}</span>
                                    <span role="cell" className="cash-cell-soft">
                                        {ticket.days}
                                        {ticket.lost && <span className="cash-lost">Perdido</span>}
                                    </span>
                                </div>
                                {open && <TicketDetail id={panel} ticket={ticket} />}
                            </div>
                        );
                    })}
                </div>
            </div>
            {pages > 1 && (
                <Pagination
                    currentPage={page}
                    totalPages={pages}
                    onPageChange={(next) => { setOpenId(null); setRequested(next); }}
                    totalItems={rows.length}
                    pageSize={PENDING_ROWS}
                    itemLabel="tickets"
                    edges
                />
            )}
        </>
    );
}

function MobileList({ rows }) {
    const [openId, setOpenId] = useState(null);
    const { visible, remaining, showMore } = useShowMore(rows);
    return (
        <div className="cash-pending-mobile">
            <ul className="m-list list-unstyled m-0">
                {visible.map((ticket) => {
                    const open = openId === ticket.id;
                    const panel = `cash-payments-${ticket.id}`;
                    return (
                        <li className="cash-pending-item" key={ticket.id}>
                            <button type="button" className="cash-pending-head" aria-expanded={open} aria-controls={panel} onClick={() => setOpenId(open ? null : ticket.id)}>
                                <span className="cash-item-main">
                                    <span className="cash-item-name">{ticket.client}</span>
                                    <span className="cash-item-meta">
                                        {ticket.date} · Ticket {ticket.number} · {ticket.days}
                                        {ticket.lost && <span className="cash-lost">Perdido</span>}
                                    </span>
                                    <span className="cash-item-meta">Total {ticket.total} · Cobrado {ticket.cashed}</span>
                                </span>
                                <span className="cash-pending-amount">{ticket.pending}</span>
                                <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'} cash-pending-chevron`} aria-hidden="true" />
                            </button>
                            {open && <TicketDetail id={panel} ticket={ticket} />}
                        </li>
                    );
                })}
            </ul>
            <ShowMoreButton remaining={remaining} noun="pendientes" onClick={showMore} />
        </div>
    );
}

const PEOPLE_ROWS = 8;

// Lo que debe cada persona (de los tickets que dejan los filtros), de 8 en 8. Con «Ver también los perdidos», también
// lo perdido, y la fila dice cuánto lo es.
function Clients({ rows }) {
    const [requested, setRequested] = useState(1);
    if (rows.length === 0) return null;
    const { rows: shown, pages, page } = paginate(rows, requested, PEOPLE_ROWS);
    return (
        <div className="cash-clients">
            <h3 className="m-0 panel-label">Por persona</h3>
            <ul className="list-unstyled m-0" aria-label="Pendiente por persona">
                {shown.map((row) => (
                    <li className="cash-client" key={row.key}>
                        <span className="d-flex flex-column cash-client-main">
                            <span className={`cash-client-name${row.anonymous ? ' is-anon' : ''}`}>{row.name}</span>
                            {row.since && <span className="cash-client-since">{row.since}{row.lost ? ` · ${row.lost}` : ''}</span>}
                        </span>
                        <span className="cash-client-tickets">{row.tickets}</span>
                        <span className="cash-client-amount">{row.pending}</span>
                    </li>
                ))}
            </ul>
            {pages > 1 && (
                <Pagination currentPage={page} totalPages={pages} onPageChange={setRequested} totalItems={rows.length} pageSize={PEOPLE_ROWS} itemLabel="personas" />
            )}
        </div>
    );
}

function PendingSkeleton({ compact }) {
    return (
        <div className="cash-skeleton-table" aria-busy="true" aria-label="Cargando los pendientes de cobro">
            {Array.from({ length: compact ? 4 : 6 }, (_, index) => <Skeleton key={index} className="cash-skeleton-row" />)}
        </div>
    );
}

function PendingBlock({ data, loading, error, all, onToggleAll, compact, onRetry }) {
    const [search, setSearch] = useState('');
    const [who, setWho] = useState('');
    const [showPeople, setShowPeople] = useState(true);
    const more = useMoreFilters(PENDING_DEFAULTS, PENDING_FIELDS);
    const view = !loading && !error ? pendingView(data) : null;
    const filters = { ...more.applied, search, who };
    const filtered = view ? filterPending(data.tickets, filters) : [];
    const rows = pendingRows(filtered, { keepOrder: true });
    const filtering = Boolean(search.trim() || who || more.count > 0);
    const filteredTotal = filtered.filter((t) => !t.lost).reduce((sum, t) => sum + Math.round(Number(t.pending) * 100), 0) / 100;
    const resetKey = JSON.stringify([all, filters]);
    let body;
    if (error) body = <CardError onRetry={onRetry} />;
    else if (!view) body = <PendingSkeleton compact={compact} />;
    else if (rows.length === 0) body = <div className="sales-state"><p className="sales-state-text">{filtering ? NO_MATCH : EMPTY}</p></div>;
    else body = compact ? <MobileList key={resetKey} rows={rows} /> : <DesktopTable key={resetKey} rows={rows} />;
    const searchField = (
        <SearchField value={search} onChange={setSearch} large={compact} placeholder="Clienta o n.º de ticket" label="Buscar pendientes" className="clients-search" />
    );
    const whoSelect = <FieldDropdown label="Clienta" value={who} options={WHO_OPTIONS} onChange={setWho} large={compact} />;
    const peopleButton = (
        <button type="button" className={`${compact ? 'm-btn' : 'panel-btn'}${showPeople ? ' is-open' : ''}`} aria-pressed={showPeople} onClick={() => setShowPeople(!showPeople)}>
            <i className={`bi ${showPeople ? 'bi-eye-slash' : 'bi-people'}`} aria-hidden="true" />
            {showPeople ? 'Ocultar «Por persona»' : 'Ver «Por persona»'}
        </button>
    );
    const filterBar = view && (data.tickets ?? []).length > 0 && (compact ? (
        <div className="d-flex flex-column clients-mobile cash-filters">
            {searchField}
            <div className="clients-selects">
                {whoSelect}
                <FiltersSheetButton count={more.count} onClick={() => more.setOpen(true)} />
            </div>
            {peopleButton}
            <FiltersSheet id="pending-sheet" fields={PENDING_FIELDS} filters={more} />
        </div>
    ) : (
        <div className="d-flex flex-column clients-filters-wrap cash-filters">
            <div className="d-flex flex-wrap align-items-center clients-filters filters-bar">
                {searchField}
                {whoSelect}
                {peopleButton}
                <MoreFiltersButton open={more.open} count={more.count} controls="pending-more" onClick={() => more.setOpen(!more.open)} />
            </div>
            <MoreFiltersPanel id="pending-more" fields={PENDING_FIELDS} filters={more} />
        </div>
    ));
    const inner = (
        <>
            <div className="cash-pending-top">
                <div className="d-flex flex-column gap-1">
                    <h2 className="m-0 panel-card-title">Pendientes de cobro</h2>
                    {view ? (
                        <>
                            <span className="panel-stat cash-pending-total">{view.total}</span>
                            {view.lostNote && <span className="panel-muted">{view.lostNote}</span>}
                            {filtering && (
                                <span className="panel-muted cash-filtered">
                                    Con estos filtros: <strong>{formatEuros(filteredTotal)}</strong> en {filtered.length} {filtered.length === 1 ? 'ticket' : 'tickets'}
                                </span>
                            )}
                        </>
                    ) : (
                        !error && <Skeleton className="is-stat cash-skeleton-total" />
                    )}
                </div>
                <button type="button" className={`panel-btn${all ? ' is-open' : ''}`} aria-pressed={all} onClick={onToggleAll}>
                    {all && <i className="bi bi-check-lg" aria-hidden="true" />}
                    Ver también los perdidos
                </button>
            </div>
            {filterBar}
            {view && showPeople && <Clients key={`people-${resetKey}`} rows={pendingClients(pendingByPerson(filtered, { includeLost: all }))} />}
            {body}
        </>
    );
    return <section className="data-card cash-pending-card" aria-label="Pendientes de cobro">{inner}</section>;
}

export default PendingBlock;
