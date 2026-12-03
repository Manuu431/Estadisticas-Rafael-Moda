import { useState } from 'react';
import PanelCard from '../../components/PanelCard.jsx';
import Segments from '../../components/Segments.jsx';
import Pagination from '../../components/Pagination.jsx';
import { paginate } from '../../utils/paginate.js';
import { CONCENTRATION_WINDOWS } from '../../utils/clientStats.js';
import { blockState, campaignNotes, campaignRows, familyRows, hasSales, sectionRows, summaryRows } from '../../utils/clientGroups.js';
import { CardError, Skeleton } from '../controlPanel/cards/CardState.jsx';

// Pestaña «Estadísticas» de Clientes, ideas 8 y 9. Cada bloque tiene su propia petición (la hace ClientStats, en paralelo con
// el resto) y su propio estado: cargando, error o datos. Ver DESIGN.md, «Clientes, estadísticas: registradas y anónimas» y
// «Clientes, estadísticas: clientas en campañas».

const GROUPS_TITLE = 'Registradas y anónimas';
const CAMPAIGNS_TITLE = 'Clientas en campañas';

function BlockLoading({ title, label }) {
    return (
        <PanelCard title={title}>
            <div className="d-flex flex-column gap-3" role="status" aria-label={label}>
                <Skeleton className="w-75" />
                <Skeleton className="is-box" />
                <Skeleton className="w-50" />
            </div>
        </PanelCard>
    );
}

function BlockError({ title, onRetry }) {
    return <PanelCard title={title}><CardError onRetry={onRetry} /></PanelCard>;
}

function BlockEmpty({ text }) {
    return <div className="sales-state"><p className="sales-state-text">{text}</p></div>;
}

// Una tabla de tres columnas: nombre · registradas · anónimas. `cells` pinta cada celda (una cifra, o parte e importe).
function GroupTable({ label, head, rows, twoLines }) {
    return (
        <div className="stats-table" role="table" aria-label={label}>
            <div className="groups-row is-head" role="row">
                <span role="columnheader">{head}</span>
                <span role="columnheader">Registradas</span>
                <span role="columnheader">Anónimas</span>
            </div>
            {rows.map((row) => (
                <div className="groups-row" role="row" key={row.key}>
                    <span role="cell" className="groups-name">{row.label}</span>
                    {['registered', 'anonymous'].map((group) => (
                        <span role="cell" className="d-flex flex-column stats-num" key={group}>
                            {twoLines ? (
                                <>
                                    <span className="fw-semibold">{row[group].share}</span>
                                    <span className="stats-sub">{row[group].amount}</span>
                                </>
                            ) : <span className="fw-semibold">{row[group]}</span>}
                        </span>
                    ))}
                </div>
            ))}
        </div>
    );
}

export function StatsGroups({ fetch, compact }) {
    const [windowKey, setWindowKey] = useState('last12');
    const state = blockState(fetch);
    if (state === 'loading') return <BlockLoading title={GROUPS_TITLE} label="Cargando registradas y anónimas" />;
    if (state === 'error') return <BlockError title={GROUPS_TITLE} onRetry={fetch.refetch} />;
    const view = fetch.data[windowKey];
    const control = (
        <Segments options={CONCENTRATION_WINDOWS} value={windowKey} onChange={setWindowKey} label="Periodo de registradas y anónimas" className={compact ? 'd-flex w-100 profile-segs' : ''} />
    );
    return (
        <PanelCard title={GROUPS_TITLE} note="Qué compra cada grupo" action={control}>
            {hasSales(view) ? (
                <>
                    <GroupTable label="Resumen de registradas y anónimas" head="Cifra" rows={summaryRows(view)} />
                    <GroupTable label="Parte de cada sección" head="Sección" rows={sectionRows(view)} twoLines />
                    {view.families.length > 0 ? (
                        <GroupTable label="Parte de cada familia" head="Familia" rows={familyRows(view)} twoLines />
                    ) : null}
                    <p className="m-0 mt-auto stats-foot">
                        Lo vendido y las secciones son netos (las devoluciones restan; lo devuelto va aparte), sin los cobros de
                        apartados. Las familias, solo prendas: su parte es sobre lo que compra cada grupo en prendas.
                    </p>
                </>
            ) : <BlockEmpty text="No hay ventas en este periodo." />}
        </PanelCard>
    );
}

const CAMPAIGN_PAGE = 10;

function CampaignName({ row }) {
    return (
        <span className="d-flex flex-column align-items-start gap-1 groups-name">
            <span className="fw-semibold groups-cut">{row.label}</span>
            <span className="d-flex align-items-center gap-2 flex-wrap stats-sub">
                {row.dates}
                {row.inProgress ? <span className="d-inline-flex align-items-center gap-2 campaign-pill"><span className="campaign-dot" />En curso</span> : null}
            </span>
        </span>
    );
}

export function StatsCampaigns({ fetch, compact }) {
    const [page, setPage] = useState(1);
    const state = blockState(fetch);
    if (state === 'loading') return <BlockLoading title={CAMPAIGNS_TITLE} label="Cargando las clientas en campañas" />;
    if (state === 'error') return <BlockError title={CAMPAIGNS_TITLE} onRetry={fetch.refetch} />;
    const { editions, firstDataYear } = fetch.data;
    const note = 'Clientas registradas que compraron en cada campaña';
    if (editions.length === 0) {
        return <PanelCard title={CAMPAIGNS_TITLE} note={note}><BlockEmpty text="Todavía no hay campañas que hayan empezado." /></PanelCard>;
    }
    const all = campaignRows(editions);
    const { rows, pages, page: current } = paginate(all, page, CAMPAIGN_PAGE);
    const paged = all.length > CAMPAIGN_PAGE;
    const list = compact ? (
        <ul className="list-unstyled m-0 stats-m-list" aria-label="Clientas por campaña">
            {rows.map((row) => (
                <li className="stats-m-item" key={row.key}>
                    <CampaignName row={row} />
                    <span className="d-flex flex-column stats-num">
                        <span className="fw-semibold">{row.clientsText}</span>
                        <span className="stats-sub">{row.newText} · {row.newShare}</span>
                    </span>
                </li>
            ))}
        </ul>
    ) : (
        <div className={`stats-table campaigns-table${paged ? ' is-paged' : ''}`} role="table" aria-label="Clientas por campaña">
            <div className="campaigns-row is-head" role="row">
                <span role="columnheader">Campaña</span>
                <span role="columnheader">Clientas</span>
                <span role="columnheader">Nuevas</span>
                <span role="columnheader">Ya compraban</span>
            </div>
            {rows.map((row) => (
                <div className="campaigns-row" role="row" key={row.key}>
                    <span role="cell" className="groups-name"><CampaignName row={row} /></span>
                    <span role="cell" className="fw-semibold">{row.clients}</span>
                    <span role="cell" className="d-flex flex-column stats-num">
                        <span className="fw-semibold">{row.newClients}</span>
                        <span className="stats-sub">{row.newShare}</span>
                    </span>
                    <span role="cell">{row.returning}</span>
                </div>
            ))}
        </div>
    );
    return (
        <PanelCard title={CAMPAIGNS_TITLE} note={note}>
            {list}
            <div className="mt-auto d-flex flex-column gap-2">
                <p className="m-0 stats-foot">{campaignNotes(editions, firstDataYear).join(' ')}</p>
                {paged ? (
                    <div className="stats-pages">
                        <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} totalItems={all.length} pageSize={CAMPAIGN_PAGE} itemLabel="campañas" />
                    </div>
                ) : null}
            </div>
        </PanelCard>
    );
}
