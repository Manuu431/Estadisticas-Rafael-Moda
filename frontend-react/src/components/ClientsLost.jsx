import { useMemo, useState } from 'react';
import Pagination from './Pagination.jsx';
import ShowMoreButton from './table/ShowMoreButton.jsx';
import TablePlaceholder from './table/TablePlaceholder.jsx';
import { SearchField } from './SalesFields.jsx';
import { BarNumber, BarRange, FiltersSheet, FiltersSheetButton, MoreFiltersButton, MoreFiltersPanel } from './MoreFilters.jsx';
import { useMoreFilters } from '../hooks/useMoreFilters.js';
import { useShowMore } from '../hooks/useShowMore.js';
import { clientInitials } from '../utils/clientsList.js';
import { lostRowView } from '../utils/clientStatus.js';
import { formatNumber } from '../utils/format.js';
import { LOST_DEFAULTS, filterLost } from '../utils/listFilters.js';
import { paginate } from '../utils/paginate.js';
import { ClientLink } from './table/ClientLink.jsx';
import { useOpenClient } from '../hooks/useOpenClient.js';

const PAGE_SIZE = 12;
const COLUMNS = ['Nombre', 'Ciudad', 'Estado', 'Compras', 'Total gastado', 'Ticket medio', 'Última compra', 'Sin venir'];
const NUMERIC = ['Compras', 'Total gastado', 'Ticket medio'];
const EMPTY = 'No hay clientas con estos filtros.';
const INTRO = 'Clientas que compraban a menudo y han dejado de venir. Por defecto, las de 3 compras o más que llevan de 8 a 24 meses sin venir: cambia los meses y las compras para ver otras.';

const LOST_SORTS = [
    { value: 'status', label: 'En riesgo primero y más gastado' },
    { value: 'total-desc', label: 'Más gastado' },
    { value: 'months-desc', label: 'Más tiempo sin venir' },
    { value: 'months-asc', label: 'Menos tiempo sin venir' },
    { value: 'tickets-desc', label: 'Más compras' },
    { value: 'average-desc', label: 'Ticket medio más alto' },
    { value: 'name-asc', label: 'Nombre (A–Z)' }
];
const MORE_DEFAULTS = { province: '', city: '', totalFrom: '', totalTo: '', averageFrom: '', averageTo: '', lastFrom: '', lastTo: '', sort: 'status' };

const uniqueSorted = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
const withAll = (label, values) => [{ value: '', label }, ...values.map((value) => ({ value, label: value }))];

const Pill = ({ status }) => (status ? <span className={status.className}>{status.label}</span> : <span className="clients-muted">—</span>);

function Head() {
    return (
        <div role="row" className="clients-lost-row is-head">
            {COLUMNS.map((name) => (
                <span role="columnheader" key={name} className={NUMERIC.includes(name) ? 'clients-num' : ''}>{name}</span>
            ))}
        </div>
    );
}

function DesktopTable({ rows }) {
    const [requested, setRequested] = useState(1);
    const { rows: shown, pages, page } = paginate(rows, requested, PAGE_SIZE);
    const open = useOpenClient();
    return (
        <>
            <div className="clients-scroll">
                <div role="table" aria-label="Clientas que se pierden">
                    <Head />
                    {shown.map((row) => (
                        <div role="row" className="clients-lost-row is-link" key={row.id} onClick={open(row)}>
                            <span role="cell" className="clients-name"><ClientLink client={row} className="clients-link" /></span>
                            <span role="cell" className="clients-trunc">{row.city}</span>
                            <span role="cell"><Pill status={row.status} /></span>
                            <span role="cell" className="clients-num">{row.tickets}</span>
                            <span role="cell" className="clients-num clients-strong">{row.total}</span>
                            <span role="cell" className="clients-num clients-muted">{row.averageTicket}</span>
                            <span role="cell">{row.lastPurchase}</span>
                            <span role="cell" className="clients-muted">{row.since}</span>
                        </div>
                    ))}
                </div>
            </div>
            {pages > 1 && (
                <Pagination currentPage={page} totalPages={pages} onPageChange={setRequested} totalItems={rows.length} pageSize={PAGE_SIZE} itemLabel="clientas" edges />
            )}
        </>
    );
}

function MobileList({ rows }) {
    const { visible, remaining, showMore } = useShowMore(rows);
    return (
        <div className="clients-list">
            <ul className="m-list list-unstyled m-0" aria-label="Clientas que se pierden">
                {visible.map((row) => (
                    <li key={row.id}>
                        <ClientLink client={row} className="clients-item is-link">
                            <span className="clients-avatar" aria-hidden="true">{clientInitials(row.name)}</span>
                            <span className="clients-item-main">
                                <span className="clients-item-name">{row.name}</span>
                                <span className="clients-item-meta is-wrap">{[row.city, `${row.tickets} compras`, row.total].filter(Boolean).join(' · ')}</span>
                                <span className="clients-item-buys">Última {row.lastPurchase} · {row.since} sin venir</span>
                            </span>
                            <Pill status={row.status} />
                            <i className="bi bi-chevron-right clients-item-chevron" aria-hidden="true" />
                        </ClientLink>
                    </li>
                ))}
            </ul>
            <ShowMoreButton remaining={remaining} noun="clientas" onClick={showMore} />
        </div>
    );
}

function ClientsLost({ data, state, onRetry, today, mobile }) {
    const [search, setSearch] = useState('');
    const [monthsFrom, setMonthsFrom] = useState(LOST_DEFAULTS.monthsFrom);
    const [monthsTo, setMonthsTo] = useState(LOST_DEFAULTS.monthsTo);
    const [minTickets, setMinTickets] = useState(LOST_DEFAULTS.minTickets);
    const ready = state.kind === 'ready' || state.kind === 'empty';
    const all = useMemo(() => (ready ? data : []), [ready, data]);
    const fields = useMemo(() => [
        { type: 'select', key: 'province', label: 'Provincia', options: withAll('Todas', uniqueSorted(all.map((c) => c.province))) },
        { type: 'select', key: 'city', label: 'Ciudad', options: withAll('Todas', uniqueSorted(all.map((c) => c.city))) },
        { type: 'range', key: 'total', label: 'Total gastado (€)' },
        { type: 'range', key: 'average', label: 'Ticket medio (€)' },
        { type: 'dates', key: 'last', label: 'Última compra' },
        { type: 'select', key: 'sort', label: 'Ordenar por', options: LOST_SORTS }
    ], [all]);
    const more = useMoreFilters(MORE_DEFAULTS, fields);
    const filters = { ...more.applied, search, monthsFrom, monthsTo, minTickets };
    const filtered = ready ? filterLost(all, filters, today) : [];
    const rows = filtered.map((client) => lostRowView(client, today));
    const risk = filtered.filter((c) => c.status === 'riesgo').length;
    const lost = filtered.filter((c) => c.status === 'perdida').length;
    const resetKey = JSON.stringify(filters);
    const reset = () => {
        setSearch('');
        setMonthsFrom(LOST_DEFAULTS.monthsFrom);
        setMonthsTo(LOST_DEFAULTS.monthsTo);
        setMinTickets(LOST_DEFAULTS.minTickets);
        more.clear();
    };
    const changed = search || monthsFrom !== LOST_DEFAULTS.monthsFrom || monthsTo !== LOST_DEFAULTS.monthsTo
        || minTickets !== LOST_DEFAULTS.minTickets || more.count > 0;
    const months = <BarRange label="Meses sin venir" from={monthsFrom} to={monthsTo} onFromChange={setMonthsFrom} onToChange={setMonthsTo} large={mobile} />;
    const tickets = <BarNumber label="Compras mínimas" value={minTickets} onChange={setMinTickets} large={mobile} />;
    const searchField = (
        <SearchField value={search} onChange={setSearch} large={mobile} placeholder="Nombre, ciudad o código postal" label="Buscar clientas" className="clients-search" />
    );
    let body;
    if (!ready) {
        body = mobile ? <TablePlaceholder loadingText="Cargando clientas…" state={state} onRetry={onRetry} />
            : <TablePlaceholder header={<Head />} loadingText="Cargando clientas…" state={state} onRetry={onRetry} />;
    } else if (rows.length === 0) {
        body = <div className="sales-state"><p className="sales-state-text">{EMPTY}</p></div>;
    } else {
        body = mobile ? <MobileList key={resetKey} rows={rows} /> : <DesktopTable key={resetKey} rows={rows} />;
    }
    const clearButton = changed && (
        <button type="button" className={mobile ? 'm-btn' : 'panel-btn clients-clear'} onClick={reset}>
            {!mobile && <i className="bi bi-x-lg" aria-hidden="true" />}
            Volver a lo de siempre
        </button>
    );
    return (
        <section className="data-card clients-lost" aria-label="Clientas que se pierden">
            <div className="clients-lost-top">
                <p className="m-0 clients-lost-intro">{INTRO}</p>
                {ready && (
                    <p className="m-0 clients-lost-counts">
                        <strong>{formatNumber(filtered.length)}</strong> {filtered.length === 1 ? 'clienta' : 'clientas'} · <strong>{formatNumber(risk)}</strong> en riesgo · <strong>{formatNumber(lost)}</strong> perdidas
                    </p>
                )}
            </div>
            {mobile ? (
                <div className="d-flex flex-column clients-mobile clients-lost-filters">
                    {searchField}
                    {months}
                    {/* Uno por línea: con «Filtros» al lado, a 375 px el número de «Compras mínimas» no cabía y no se veía. */}
                    {tickets}
                    <FiltersSheetButton count={more.count} onClick={() => more.setOpen(true)} />
                    {clearButton}
                    <FiltersSheet id="lost-sheet" fields={fields} filters={more} />
                </div>
            ) : (
                <div className="d-flex flex-column clients-filters-wrap clients-lost-filters">
                    <div className="d-flex flex-wrap align-items-center clients-filters filters-bar">
                        {searchField}
                        {months}
                        {tickets}
                        {clearButton}
                        <MoreFiltersButton open={more.open} count={more.count} controls="lost-more" onClick={() => more.setOpen(!more.open)} />
                    </div>
                    <MoreFiltersPanel id="lost-more" fields={fields} filters={more} />
                </div>
            )}
            {body}
        </section>
    );
}

export default ClientsLost;
