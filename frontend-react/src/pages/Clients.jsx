import { useCallback, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import ClientsFilters from "../components/ClientsFilters.jsx";
import { paginate } from "../utils/paginate.js";
import ClientsTable from "../components/table/ClientsTable.jsx";
import ClientsMobileList from "../components/table/ClientsMobileList.jsx";
import TablePlaceholder from "../components/table/TablePlaceholder.jsx";
import Pagination from "../components/Pagination.jsx";
import ClientsAnonymous from "../components/ClientsAnonymous.jsx";
import ClientsLost from "../components/ClientsLost.jsx";
import ClientStats from "./clientStats/ClientStats.jsx";
import ClientZones from "./clientZones/ClientZones.jsx";
import { Skeleton } from "./controlPanel/cards/CardState.jsx";
import { DATABASE_TABLES } from "../config/database.js";
import { useFetch } from "../hooks/useFetch.js";
import { formatClientsRegistered } from "../utils/format.js";
import { clientsState } from "../utils/clientsState.js";
import { lostCounts } from "../utils/clientStatus.js";
import { filterClients } from "../utils/listFilters.js";
import { useMoreFilters } from "../hooks/useMoreFilters.js";
import { useIsMobile } from "../utils/useIsMobile.js";

const OPTIONS_URL = DATABASE_TABLES.clients.endpointOptions;
const PURCHASES_URL = DATABASE_TABLES.clients.endpointPurchases;
const PAGE_SIZE = 12;
const NO_FILTERS = {};

// «Más filtros» de la Lista: cifras, fechas y orden (se aplican en el navegador, sobre lo que manda el servidor).
const LIST_SORTS = [
    { value: 'name-asc', label: 'Nombre (A–Z)' },
    { value: 'total-desc', label: 'Más gastado' },
    { value: 'total-asc', label: 'Menos gastado' },
    { value: 'tickets-desc', label: 'Más compras' },
    { value: 'last-desc', label: 'Última compra, la más reciente' },
    { value: 'last-asc', label: 'Última compra, la más antigua' },
    { value: 'first-asc', label: 'Clienta desde hace más tiempo' },
    { value: 'average-desc', label: 'Ticket medio más alto' }
];
const LIST_FIELDS = [
    { type: 'range', key: 'tickets', label: 'Compras' },
    { type: 'range', key: 'total', label: 'Total gastado (€)' },
    { type: 'range', key: 'average', label: 'Ticket medio (€)' },
    { type: 'dates', key: 'last', label: 'Última compra' },
    { type: 'dates', key: 'first', label: 'Clienta desde' },
    { type: 'select', key: 'sort', label: 'Ordenar por', options: LIST_SORTS }
];
const LIST_DEFAULTS = {
    ticketsFrom: '', ticketsTo: '', totalFrom: '', totalTo: '', averageFrom: '', averageTo: '',
    lastFrom: '', lastTo: '', firstFrom: '', firstTo: '', sort: 'name-asc'
};

// Pestañas de Clientes (F7). «Lista» es /clientes; las demás, /clientes/<slug>.
const TABS = [
    { slug: '', label: 'Lista' },
    { slug: 'se-pierden', label: 'Se pierden' },
    { slug: 'estadisticas', label: 'Estadísticas' },
    { slug: 'zonas', label: 'Zonas' }
];

function Tabs({ current, lostCount, mobile, onSelect }) {
    return (
        <div className={mobile ? 'planning-segs is-four panel-segs d-flex' : 'planning-tabs'} role="tablist" aria-label="Apartados de clientes">
            {TABS.map((item) => {
                const selected = item.slug === current;
                const count = item.slug === 'se-pierden' ? lostCount : undefined;
                return (
                    <button
                        type="button"
                        role="tab"
                        key={item.slug || 'lista'}
                        className={mobile ? `panel-seg flex-fill${selected ? ' is-on' : ''}` : `planning-tab${selected ? ' is-on' : ''}`}
                        aria-selected={selected}
                        onClick={() => onSelect(item.slug)}
                    >
                        {item.label}
                        {count === undefined ? null : <span className="planning-count">{count}</span>}
                    </button>
                );
            })}
        </div>
    );
}

function ClientsList({ isMobile }) {
    const [filters, setFilters] = useState({});
    const [page, setPage] = useState(1);
    // Las ciudades dependen de la provincia elegida.
    const { data: options } = useFetch(OPTIONS_URL, filters.province ? { province: filters.province } : undefined);
    const [status, setStatus] = useState('');
    const moreFilters = useMoreFilters(LIST_DEFAULTS, LIST_FIELDS);
    const more = {
        ...moreFilters,
        apply: () => { moreFilters.apply(); setPage(1); },
        clear: () => { moreFilters.clear(); setPage(1); }
    };
    const { data: fetched, settled, error, refetch } = useFetch(PURCHASES_URL, filters);
    const applied = moreFilters.applied;
    const clients = useMemo(() => (fetched ? filterClients(fetched, { ...applied, status }) : fetched), [fetched, applied, status]);
    const state = clientsState({ data: clients, settled, error });
    const { rows: pageRows, pages: totalPages, page: currentPage } = paginate(clients ?? [], page, PAGE_SIZE);
    const changeFilters = useCallback((next) => {
        setFilters(next);
        setPage(1);
    }, []);
    const changeStatus = (next) => {
        setStatus(next);
        setPage(1);
    };
    const filtersBar = (
        <ClientsFilters options={options} onFilterChange={changeFilters} status={status} onStatusChange={changeStatus} more={more} moreFields={LIST_FIELDS} />
    );
    const desktopList = state.kind === 'ready' ? (
        <>
            <ClientsTable data={pageRows} />
            <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setPage}
                totalItems={clients.length}
                pageSize={PAGE_SIZE}
                itemLabel="clientes"
                edges
            />
        </>
    ) : (
        <TablePlaceholder header={<ClientsTable data={[]} />} loadingText="Cargando clientes…" state={state} onRetry={refetch} />
    );
    const mobileList = state.kind === 'ready' ? (
        <ClientsMobileList key={JSON.stringify([applied, status, filters])} rows={clients} />
    ) : (
        <div className="data-card">
            <TablePlaceholder loadingText="Cargando clientes…" state={state} onRetry={refetch} />
        </div>
    );
    return (
        <>
            <ClientsAnonymous />
            <section className={isMobile ? 'clients-shell' : 'data-card'} aria-label="Listado de clientes">
                {filtersBar}
                {isMobile ? mobileList : desktopList}
            </section>
        </>
    );
}

function Clients(props) {
    const { tab = '' } = useParams();
    const navigate = useNavigate();
    const isMobile = useIsMobile();
    const { data: options, error: optionsError } = useFetch(OPTIONS_URL);
    // Todas las clientas, sin filtros: para el recuento de la pestaña y la lista «Se pierden».
    const all = useFetch(PURCHASES_URL, NO_FILTERS);
    const allState = clientsState({ data: all.data, settled: all.settled, error: all.error });
    const ready = allState.kind === 'ready' || allState.kind === 'empty';
    const counts = ready ? lostCounts(all.data) : null;
    if (!TABS.some((item) => item.slug === tab)) return <Navigate to="/clientes" replace />;
    return (
        <div className="clients-page">
            <header className="d-flex flex-column panel-heading">
                {options ? <span className="panel-period">{formatClientsRegistered(options.total)}</span> : optionsError ? null : <Skeleton className="clients-count-skeleton" />}
                <h1 className="m-0 panel-title">{props.title}</h1>
            </header>
            <Tabs
                current={tab}
                mobile={isMobile}
                lostCount={counts ? counts.risk + counts.lost : undefined}
                onSelect={(slug) => navigate(slug ? `/clientes/${slug}` : '/clientes')}
            />
            {tab === 'se-pierden' ? <ClientsLost data={all.data} state={allState} onRetry={all.refetch} today={new Date()} mobile={isMobile} /> : null}
            {tab === 'estadisticas' ? <ClientStats mobile={isMobile} /> : null}
            {tab === 'zonas' ? <ClientZones mobile={isMobile} /> : null}
            {tab === '' ? <ClientsList isMobile={isMobile} /> : null}
        </div>
    );
}

export default Clients;
