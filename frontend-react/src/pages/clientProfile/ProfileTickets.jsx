import { useMemo, useState } from 'react';
import FieldDropdown from '../../components/FieldDropdown.jsx';
import { SearchField } from '../../components/SalesFields.jsx';
import { FiltersSheet, FiltersSheetButton, MoreFiltersButton, MoreFiltersPanel } from '../../components/MoreFilters.jsx';
import Pagination from '../../components/Pagination.jsx';
import ShowMoreButton from '../../components/table/ShowMoreButton.jsx';
import TicketDetail from '../../components/table/TicketDetail.jsx';
import { useMoreFilters } from '../../hooks/useMoreFilters.js';
import { useShowMore } from '../../hooks/useShowMore.js';
import { paginate } from '../../utils/paginate.js';
import { formatTickets } from '../../utils/format.js';
import { filterProfileTickets } from '../../utils/listFilters.js';
import { ticketFilterOptions, ticketRows, ticketsTotalText } from '../../utils/clientProfile.js';

const PAGE_SIZE = 12;
const NO_LINES = 'Este ticket no tiene prendas.';

const SORTS = [
    { value: 'date-desc', label: 'Más reciente primero' },
    { value: 'date-asc', label: 'Más antiguo primero' },
    { value: 'total-desc', label: 'La compra más grande' },
    { value: 'total-asc', label: 'La compra más pequeña' },
    { value: 'units-desc', label: 'Más prendas' }
];
const SHOW = [
    { value: '', label: 'Todos' },
    { value: 'returns', label: 'Solo con devoluciones' },
    { value: 'pending', label: 'Solo con pendiente' }
];
const DEFAULTS = {
    totalFrom: '', totalTo: '', unitsFrom: '', unitsTo: '', dateFrom: '', dateTo: '',
    brand: '', family: '', section: '', size: '', color: '', show: '', sort: 'date-desc'
};

// Los campos del panel dependen de lo que ha comprado (las marcas, familias, tallas y colores de sus tickets).
const panelFields = (options) => [
    { type: 'range', key: 'total', label: 'Importe del ticket (€)' },
    { type: 'range', key: 'units', label: 'Prendas' },
    { type: 'dates', key: 'date', label: 'Fecha' },
    { type: 'select', key: 'brand', label: 'Marca', options: options.brand },
    { type: 'select', key: 'family', label: 'Familia', options: options.family },
    { type: 'select', key: 'section', label: 'Sección', options: options.section },
    { type: 'select', key: 'size', label: 'Talla', options: options.size },
    { type: 'select', key: 'color', label: 'Color', options: options.color },
    { type: 'select', key: 'show', label: 'Mostrar', options: SHOW },
    { type: 'select', key: 'sort', label: 'Ordenar por', options: SORTS }
];

function Pending({ ticket }) {
    if (!ticket.pending) return <span className="clients-muted">—</span>;
    return (
        <>
            {ticket.pending}
            {ticket.lost && <span className="cash-lost">Perdido</span>}
        </>
    );
}

function DesktopTable({ rows }) {
    const [requested, setRequested] = useState(1);
    const [openId, setOpenId] = useState(null);
    const { rows: shown, pages, page } = paginate(rows, requested, PAGE_SIZE);
    return (
        <>
            <div className="sales-scroll">
                <div className="profile-tickets-table" role="table" aria-label="Tickets de la clienta">
                    <div role="row" className="profile-ticket-row is-head">
                        <span role="columnheader"><span className="visually-hidden">Ver prendas y pagos</span></span>
                        <span role="columnheader">Fecha</span>
                        <span role="columnheader">N.º de ticket</span>
                        <span role="columnheader">Lleva</span>
                        <span role="columnheader">Total</span>
                        <span role="columnheader">Cobrado</span>
                        <span role="columnheader">Pendiente</span>
                    </div>
                    {shown.map((ticket) => {
                        const open = openId === ticket.id;
                        const panel = `profile-ticket-${ticket.id}`;
                        return (
                            <div className={`cash-pending${open ? ' is-open' : ''}`} key={ticket.id}>
                                <div role="row" className="profile-ticket-row is-main" onClick={() => setOpenId(open ? null : ticket.id)}>
                                    <span role="cell">
                                        <button
                                            type="button"
                                            className="cash-toggle"
                                            aria-expanded={open}
                                            aria-controls={panel}
                                            aria-label={`Prendas y pagos del ticket ${ticket.number}`}
                                        >
                                            <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />
                                        </button>
                                    </span>
                                    <span role="cell">{ticket.date}</span>
                                    <span role="cell">{ticket.number}</span>
                                    <span role="cell" className="clients-trunc clients-muted">{ticket.summary}</span>
                                    <span role="cell" className="clients-strong">{ticket.total}</span>
                                    <span role="cell" className="clients-muted">{ticket.cashed}</span>
                                    <span role="cell"><Pending ticket={ticket} /></span>
                                </div>
                                {open && <TicketDetail id={panel} ticket={ticket} emptyItems={NO_LINES} />}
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
                    pageSize={PAGE_SIZE}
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
            <ul className="m-list list-unstyled m-0" aria-label="Tickets de la clienta">
                {visible.map((ticket) => {
                    const open = openId === ticket.id;
                    const panel = `profile-ticket-${ticket.id}`;
                    return (
                        <li className="cash-pending-item" key={ticket.id}>
                            <button type="button" className="cash-pending-head" aria-expanded={open} aria-controls={panel} onClick={() => setOpenId(open ? null : ticket.id)}>
                                <span className="cash-item-main">
                                    <span className="cash-item-name">{ticket.date}</span>
                                    <span className="cash-item-meta">Ticket {ticket.number} · {ticket.summary}</span>
                                    <span className="cash-item-meta">
                                        Cobrado {ticket.cashed}
                                        {ticket.pending ? ` · Pendiente ${ticket.pending}` : ''}
                                        {ticket.lost && <span className="cash-lost">Perdido</span>}
                                    </span>
                                </span>
                                <span className="cash-pending-amount">{ticket.total}</span>
                                <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'} cash-pending-chevron`} aria-hidden="true" />
                            </button>
                            {open && <TicketDetail id={panel} ticket={ticket} emptyItems={NO_LINES} />}
                        </li>
                    );
                })}
            </ul>
            <ShowMoreButton remaining={remaining} noun="tickets" onClick={showMore} />
        </div>
    );
}

// Buscador y Año en la barra (al momento); el resto en «Más filtros» (escritorio) o en la hoja «Filtros» (móvil).
// Todo se filtra en el navegador sobre los tickets que ya trae la ficha (utils/listFilters.js, filterProfileTickets).
function ProfileTickets({ tickets, mobile }) {
    const [search, setSearch] = useState('');
    const [year, setYear] = useState('');
    const options = useMemo(() => ticketFilterOptions(tickets), [tickets]);
    const fields = useMemo(() => panelFields(options), [options]);
    const more = useMoreFilters(DEFAULTS, fields);
    const filters = { ...more.applied, search, year };
    const filtered = filterProfileTickets(tickets, filters);
    const rows = ticketRows(filtered);
    const filtering = Boolean(search.trim() || year || more.count > 0);
    // Cambiar un filtro vuelve a la página 1 (y a los 12 primeros en móvil): la lista se monta de nuevo.
    const resetKey = JSON.stringify(filters);

    const searchField = (
        <SearchField value={search} onChange={setSearch} large={mobile} placeholder="Prenda, marca o n.º de ticket" label="Buscar tickets" className="clients-search" />
    );
    const yearSelect = <FieldDropdown label="Año" value={year} options={options.years} onChange={setYear} large={mobile} className="profile-year-filter" />;
    const filterBar = tickets.length > 0 && (mobile ? (
        <div className="d-flex flex-column clients-mobile profile-filters">
            {searchField}
            <div className="clients-selects">
                {yearSelect}
                <FiltersSheetButton count={more.count} onClick={() => more.setOpen(true)} />
            </div>
            <FiltersSheet id="profile-tickets-sheet" fields={fields} filters={more} />
        </div>
    ) : (
        <div className="d-flex flex-column clients-filters-wrap profile-filters">
            <div className="d-flex flex-wrap align-items-center clients-filters filters-bar">
                {searchField}
                {yearSelect}
                <MoreFiltersButton open={more.open} count={more.count} controls="profile-tickets-more" onClick={() => more.setOpen(!more.open)} />
            </div>
            <MoreFiltersPanel id="profile-tickets-more" fields={fields} filters={more} />
        </div>
    ));

    let body;
    if (tickets.length === 0) body = <div className="sales-state"><p className="sales-state-text">Esta clienta no tiene tickets.</p></div>;
    else if (rows.length === 0) body = <div className="sales-state"><p className="sales-state-text">No hay tickets con estos filtros.</p></div>;
    else body = mobile ? <MobileList key={resetKey} rows={rows} /> : <DesktopTable key={resetKey} rows={rows} />;

    return (
        <section className="data-card profile-tickets" aria-label="Tickets">
            <div className="profile-tickets-top">
                <h2 className="m-0 panel-card-title">Tickets</h2>
                <span className="d-flex flex-column profile-tickets-count">
                    <span className="panel-muted">{formatTickets(tickets.length)}</span>
                    {filtering && (
                        <span className="panel-muted cash-filtered" role="status">
                            Con estos filtros: <strong>{ticketsTotalText(filtered)}</strong>
                        </span>
                    )}
                </span>
            </div>
            {filterBar}
            {body}
        </section>
    );
}

export default ProfileTickets;
