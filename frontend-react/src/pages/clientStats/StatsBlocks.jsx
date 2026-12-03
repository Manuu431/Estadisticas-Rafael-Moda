import { useState } from 'react';
import PanelCard from '../../components/PanelCard.jsx';
import Segments from '../../components/Segments.jsx';
import Pagination from '../../components/Pagination.jsx';
import { paginate } from '../../utils/paginate.js';
import {
    CONCENTRATION_WINDOWS, cohortRows, concentrationView, frequencyRows, gapKpis, statusRows, summaryKpis
} from '../../utils/clientStats.js';

export function Kpi({ label, value, note }) {
    return (
        <div className="d-flex flex-column gap-1">
            <span className="panel-label">{label}</span>
            <span className="panel-stat">{value}</span>
            {note ? <span className="panel-muted">{note}</span> : null}
        </div>
    );
}

export function StatsSummary({ summary }) {
    return (
        <section className="panel-card profile-kpis-card" aria-label="Resumen de clientas">
            <div className="profile-kpis">
                {summaryKpis(summary).map((kpi) => <Kpi key={kpi.label} {...kpi} />)}
            </div>
        </section>
    );
}

export function StatsFrequency({ frequency, firstDataYear }) {
    const rows = frequencyRows(frequency);
    return (
        <PanelCard title="Cuántas veces compran" note="La barra es su parte de lo que compran las registradas, desde siempre">
            <ol className="list-unstyled d-flex flex-column m-0 stats-rows" aria-label="Clientas por número de compras">
                {rows.map((row) => (
                    <li className="stats-freq" key={row.key}>
                        <span className="d-flex flex-column stats-freq-name">
                            <span className="fw-semibold">{row.label}</span>
                            <span className="stats-sub">{row.clients}</span>
                        </span>
                        <span className="panel-track" aria-hidden="true">
                            <span className="panel-fill d-block" style={row.width} />
                        </span>
                        <span className="d-flex flex-column stats-num">
                            <span className="fw-semibold">{row.amount}</span>
                            <span className="stats-sub">{row.amountShare}</span>
                        </span>
                    </li>
                ))}
            </ol>
            <div className="mt-auto pt-3 panel-divider stats-kpis">
                {gapKpis(frequency, firstDataYear).map((kpi) => <Kpi key={kpi.label} {...kpi} />)}
            </div>
        </PanelCard>
    );
}

export function StatsConcentration({ concentration, compact }) {
    const [windowKey, setWindowKey] = useState('last12');
    const view = concentrationView(concentration, windowKey);
    const control = (
        <Segments
            options={CONCENTRATION_WINDOWS}
            value={windowKey}
            onChange={setWindowKey}
            label="Periodo de la concentración"
            className={compact ? 'd-flex w-100 profile-segs' : ''}
        />
    );
    return (
        <PanelCard title="Concentración" note={view.total} action={control}>
            <div className="d-flex flex-column gap-4">
                {view.groups.map((group) => (
                    <div className="d-flex flex-column gap-2" key={group.label}>
                        <span className="panel-label">{group.label}</span>
                        <span className="d-flex align-items-baseline justify-content-between gap-3 flex-wrap">
                            <span className="stats-share">{group.value}</span>
                            <span className="panel-note">{group.note}</span>
                        </span>
                        <span className="panel-track is-thin" aria-hidden="true">
                            <span className="panel-fill d-block" style={group.width} />
                        </span>
                    </div>
                ))}
            </div>
            <p className="m-0 mt-auto pt-3 panel-divider panel-note">
                Es su parte de lo que compran las registradas en el periodo. Sin clienta registrada: <strong>{view.anonymous}</strong> de las ventas.
            </p>
        </PanelCard>
    );
}

export function StatsStatuses({ statuses, compact }) {
    const { rows, total } = statusRows(statuses);
    const note = 'Mismas reglas que la Lista y «Se pierden»';
    if (compact) {
        return (
            <PanelCard title="Estado de las clientas" note={note}>
                <ul className="list-unstyled m-0 stats-m-list" aria-label="Clientas por estado">
                    {rows.map((row) => (
                        <li className="stats-m-item" key={row.key}>
                            <span className="d-flex flex-column gap-1 align-items-start">
                                <span className={row.className}>{row.label}</span>
                                <span className="stats-sub">{row.detail ? `${row.detail} · ` : ''}{row.clients} · {row.clientShare}</span>
                            </span>
                            <span className="d-flex flex-column stats-num">
                                <span className="fw-semibold">{row.last12}</span>
                                <span className="stats-sub">{row.all} desde siempre</span>
                            </span>
                        </li>
                    ))}
                </ul>
                <p className="m-0 stats-foot">Importe de arriba: últimos 12 meses. En total, {total.clients} clientas.</p>
            </PanelCard>
        );
    }
    return (
        <PanelCard title="Estado de las clientas" note={note}>
            <div className="stats-table" role="table" aria-label="Clientas por estado">
                <div className="stats-status-row is-head" role="row">
                    <span role="columnheader">Estado</span>
                    <span role="columnheader">Clientas</span>
                    <span role="columnheader">%</span>
                    <span role="columnheader">Últimos 12 meses</span>
                    <span role="columnheader">Desde siempre</span>
                </div>
                {rows.map((row) => (
                    <div className="stats-status-row" role="row" key={row.key}>
                        <span role="cell" className="d-flex flex-column align-items-start gap-1 stats-status-name">
                            <span className={row.className}>{row.label}</span>
                            {row.detail ? <span className="stats-sub">{row.detail}</span> : null}
                        </span>
                        <span role="cell" className="fw-semibold">{row.clients}</span>
                        <span role="cell" className="stats-muted">{row.clientShare}</span>
                        <span role="cell" className="fw-semibold">{row.last12}</span>
                        <span role="cell" className="stats-muted">{row.all}</span>
                    </div>
                ))}
                <div className="stats-status-row is-total" role="row">
                    <span role="cell">Total</span>
                    <span role="cell">{total.clients}</span>
                    <span role="cell" />
                    <span role="cell">{total.last12}</span>
                    <span role="cell">{total.all}</span>
                </div>
            </div>
        </PanelCard>
    );
}

const COHORT_PAGE = 8;

function Cell({ value, share }) {
    return (
        <span role="cell" className="d-flex flex-column stats-num">
            <span className="fw-semibold">{value}</span>
            {share ? <span className="stats-sub">{share}</span> : null}
        </span>
    );
}

export function StatsCohorts({ cohorts, compact }) {
    const [page, setPage] = useState(1);
    const all = cohortRows(cohorts);
    const { rows, pages, page: current } = paginate(all, page, COHORT_PAGE);
    const firstYear = cohorts.find((row) => row.firstDataYear)?.year;
    return (
        <PanelCard title="Por año de su primera compra" note="¿Cuántas volvieron y cuántas siguen viniendo?">
            <div className={`stats-table${all.length > COHORT_PAGE ? ' is-paged' : ''}`} role="table" aria-label="Clientas por año de su primera compra">
                <div className="stats-cohort-row is-head" role="row">
                    <span role="columnheader">Año</span>
                    <span role="columnheader">Nuevas</span>
                    <span role="columnheader">Volvieron</span>
                    <span role="columnheader">{compact ? 'Siguen' : 'Siguen viniendo'}</span>
                </div>
                {rows.map((row) => (
                    <div className="stats-cohort-row" role="row" key={row.year}>
                        <span role="cell" className="fw-semibold">{row.label}</span>
                        <Cell value={row.clients} />
                        <Cell value={row.returned} share={row.returnedShare} />
                        <Cell value={row.active} share={row.activeShare} />
                    </div>
                ))}
            </div>
            <div className="mt-auto d-flex flex-column gap-2">
                <p className="m-0 stats-foot">
                    Volvieron: otra compra otro día. Siguen viniendo: compraron en los últimos 12 meses. Las de los últimos años han tenido
                    menos tiempo para volver.{firstYear ? ` * ${firstYear} es el primer año con datos.` : ''}
                </p>
                {all.length > COHORT_PAGE ? (
                    <div className="stats-pages">
                        <Pagination currentPage={current} totalPages={pages} onPageChange={setPage} totalItems={all.length} pageSize={COHORT_PAGE} itemLabel="años" />
                    </div>
                ) : null}
            </div>
        </PanelCard>
    );
}
