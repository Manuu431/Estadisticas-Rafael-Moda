import { useState } from 'react';
import PanelCard from '../../components/PanelCard.jsx';
import Pagination from '../../components/Pagination.jsx';
import { paginate } from '../../utils/paginate.js';
import { areaRows, cityRows, rankingRows, zonesKpis } from '../../utils/clientZones.js';
import { Kpi } from '../clientStats/StatsBlocks.jsx';

export function ZonesSummary({ data }) {
    return (
        <section className="panel-card profile-kpis-card" aria-label="Resumen de zonas">
            <div className="profile-kpis">
                {zonesKpis(data).map((kpi) => <Kpi key={kpi.label} {...kpi} />)}
            </div>
        </section>
    );
}

// Una fila de ranking: nombre y recuento, barra con la parte del dinero y, a la derecha, importe y su parte.
function RankRow({ row }) {
    return (
        <li className="stats-freq">
            <span className="d-flex flex-column stats-freq-name">
                <span className="fw-semibold">{row.label}</span>
                <span className="stats-sub">{row.detail ?? row.clients}</span>
                {row.detail ? <span className="stats-sub">{row.clients}</span> : null}
            </span>
            <span className="panel-track" aria-hidden="true">
                <span className="panel-fill d-block" style={row.width} />
            </span>
            <span className="d-flex flex-column stats-num">
                <span className="fw-semibold">{row.amount}</span>
                <span className="stats-sub">{row.amountShare}</span>
            </span>
        </li>
    );
}

export function ZonesAreas({ data }) {
    const rows = areaRows(data);
    return (
        <PanelCard title="Locales y visitantes" note="La barra es su parte de lo que compran las clientas, desde siempre">
            <ol className="list-unstyled d-flex flex-column m-0 stats-rows" aria-label="Clientas por zona">
                {rows.map((row) => <RankRow key={row.key} row={row} />)}
            </ol>
            <p className="m-0 mt-auto pt-3 panel-divider panel-note">
                La zona sale de la población escrita en la ficha y, si falta, de la provincia. Las clientas sin ninguna de las dos van en «Sin zona conocida».
            </p>
        </PanelCard>
    );
}

const RANKING_PAGE = 8;

export function ZonesRanking({ title, note, groups, summary, postal = false, foot, itemLabel }) {
    const [page, setPage] = useState(1);
    const all = rankingRows(groups, summary, { postal });
    const { rows, pages, page: current } = paginate(all, page, RANKING_PAGE);
    return (
        <PanelCard title={title} note={note}>
            {all.length === 0 ? <p className="m-0 panel-muted">Sin datos todavía.</p> : (
                <ol className="list-unstyled d-flex flex-column m-0 stats-rows" aria-label={title}>
                    {rows.map((row) => <RankRow key={row.key} row={row} />)}
                </ol>
            )}
            <div className="mt-auto d-flex flex-column gap-2">
                {foot ? <p className="m-0 stats-foot">{foot}</p> : null}
                {all.length > RANKING_PAGE ? (
                    <div className="stats-pages">
                        <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} totalItems={all.length} pageSize={RANKING_PAGE} itemLabel={itemLabel} />
                    </div>
                ) : null}
            </div>
        </PanelCard>
    );
}

const CITY_PAGE = 10;

export function ZonesCities({ cities, compact }) {
    const [page, setPage] = useState(1);
    const all = cityRows(cities);
    const { rows, pages, page: current } = paginate(all, page, CITY_PAGE);
    const title = 'Poblaciones';
    return (
        <PanelCard title={title} note="Ordenadas por lo que compran. Activas: compraron en el último año">
            {all.length === 0 ? <p className="m-0 panel-muted">Sin datos todavía.</p> : compact ? (
                <ul className="list-unstyled m-0 stats-m-list" aria-label="Clientas por población">
                    {rows.map((row) => (
                        <li className="stats-m-item" key={row.key}>
                            <span className="d-flex flex-column min-w-0 zones-city-name">
                                <span className="fw-semibold">{row.name}</span>
                                <span className="stats-sub">{row.province} · {row.clients} clientas · {row.active} activas</span>
                            </span>
                            <span className="d-flex flex-column stats-num">
                                <span className="fw-semibold">{row.amount}</span>
                                <span className="stats-sub">{row.share}</span>
                            </span>
                        </li>
                    ))}
                </ul>
            ) : (
                <div className={`stats-table zones-table${all.length > CITY_PAGE ? ' is-paged' : ''}`} role="table" aria-label="Clientas por población">
                    <div className="zones-city-row is-head" role="row">
                        <span role="columnheader">Población</span>
                        <span role="columnheader">Provincia</span>
                        <span role="columnheader">Clientas</span>
                        <span role="columnheader">Activas</span>
                        <span role="columnheader">Tickets</span>
                        <span role="columnheader">Total</span>
                        <span role="columnheader">%</span>
                    </div>
                    {rows.map((row) => (
                        <div className="zones-city-row" role="row" key={row.key}>
                            <span role="cell" className="fw-medium zones-cut">{row.name}</span>
                            <span role="cell" className="stats-muted zones-cut">{row.province}</span>
                            <span role="cell">{row.clients}</span>
                            <span role="cell" className="stats-muted">{row.active}</span>
                            <span role="cell" className="stats-muted">{row.tickets}</span>
                            <span role="cell" className="fw-semibold">{row.amount}</span>
                            <span role="cell" className="stats-muted">{row.share}</span>
                        </div>
                    ))}
                </div>
            )}
            {all.length > CITY_PAGE ? (
                <div className="mt-auto stats-pages">
                    <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} totalItems={all.length} pageSize={CITY_PAGE} itemLabel="poblaciones" />
                </div>
            ) : null}
        </PanelCard>
    );
}
