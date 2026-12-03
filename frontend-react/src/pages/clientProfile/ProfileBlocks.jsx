import { useState } from 'react';
import { Link } from 'react-router-dom';
import PanelCard from '../../components/PanelCard.jsx';
import Segments from '../../components/Segments.jsx';
import { barWidth, formatEuros, formatShare } from '../../utils/format.js';
import { FAVOURITE_TABS, favouriteRows, monthRows, pendingView, profileKpis, yearRows } from '../../utils/clientProfile.js';

// Cifras de la clienta: total, compras, ticket medio, última compra y, si debe algo, el pendiente de cobro.
export function ProfileKpis({ summary, pending, today }) {
    const kpis = profileKpis(summary, today);
    const owed = pendingView(pending);
    return (
        <section className="panel-card profile-kpis-card" aria-label="Cifras de la clienta">
            <div className="profile-kpis">
                {kpis.map((kpi) => (
                    <div className="d-flex flex-column gap-1" key={kpi.label}>
                        <span className="panel-label">{kpi.label}</span>
                        <span className="panel-stat">{kpi.value}</span>
                        {kpi.note ? <span className="panel-muted">{kpi.note}</span> : null}
                    </div>
                ))}
                {owed ? (
                    <div className="d-flex flex-column gap-1">
                        <span className="panel-label">Pendiente de cobro</span>
                        <span className="panel-stat">{owed.value}</span>
                        <span className="panel-muted">{owed.note}</span>
                        <Link className="d-inline-flex align-self-start gap-1 panel-link" to="/cobros">
                            Ver en Cobros <i className="bi bi-chevron-right" aria-hidden="true" />
                        </Link>
                    </div>
                ) : null}
            </div>
        </section>
    );
}

function YearCells({ row }) {
    return (
        <>
            <span className="panel-track" aria-hidden="true">
                <span className="panel-fill d-block" style={row.width} />
            </span>
            <span className="profile-year-total">{row.total}</span>
            <span className="profile-year-tickets">{row.tickets}</span>
        </>
    );
}

// Un año con más de una compra se despliega mes a mes (monthRows, con los tickets que ya trae la ficha). Se pueden
// tener varios años abiertos a la vez: sirve para comparar el mismo mes de dos años.
export function ProfileYears({ years, tickets = [] }) {
    const rows = yearRows(years);
    const [open, setOpen] = useState(() => new Set());
    const toggle = (year) => setOpen((current) => {
        const next = new Set(current);
        if (next.has(year)) next.delete(year);
        else next.add(year);
        return next;
    });
    return (
        <PanelCard title="Compras por año" note="Del año de su primera compra hasta hoy">
            {rows.length === 0 ? (
                <p className="m-0 panel-muted">Sin compras.</p>
            ) : (
                <ol className="list-unstyled d-flex flex-column m-0 profile-years" aria-label="Compras por año">
                    {rows.map((row) => {
                        const isOpen = open.has(row.year);
                        const panel = `profile-months-${row.year}`;
                        return (
                            <li className={`profile-year-item${isOpen ? ' is-open' : ''}`} key={row.year}>
                                <div className={`profile-year${row.empty ? ' is-empty' : ''}`}>
                                    {row.expandable ? (
                                        <button
                                            type="button"
                                            className="profile-year-toggle"
                                            aria-expanded={isOpen}
                                            aria-controls={panel}
                                            aria-label={`${row.year}, mes a mes`}
                                            onClick={() => toggle(row.year)}
                                        >
                                            <i className={`bi ${isOpen ? 'bi-chevron-down' : 'bi-chevron-right'}`} aria-hidden="true" />
                                            <span aria-hidden="true">{row.year}</span>
                                        </button>
                                    ) : (
                                        <span className="profile-year-label">{row.year}</span>
                                    )}
                                    <YearCells row={row} />
                                </div>
                                {isOpen && (
                                    <ol className="list-unstyled d-flex flex-column m-0 profile-months" id={panel} aria-label={`${row.year} mes a mes`}>
                                        {monthRows(tickets, row.year).map((month) => (
                                            <li className={`profile-year is-month${month.empty ? ' is-empty' : ''}`} key={month.key}>
                                                <span className="profile-year-label">{month.month}</span>
                                                <YearCells row={month} />
                                            </li>
                                        ))}
                                    </ol>
                                )}
                            </li>
                        );
                    })}
                </ol>
            )}
        </PanelCard>
    );
}

function SectionSplit({ sections }) {
    const total = sections.mujer + sections.hombre + sections.unisex;
    if (!(total > 0) || sections.mujer < 0 || sections.hombre < 0 || sections.unisex < 0) return null;
    const hasUnisex = sections.unisex > 0;
    return (
        <div className="d-flex flex-column gap-2">
            <span className="d-flex panel-split" aria-hidden="true">
                <span className="panel-split-fill" style={barWidth(sections.mujer, total)} />
                {hasUnisex ? <span className="panel-split-fill is-unisex" style={barWidth(sections.unisex, total)} /> : null}
            </span>
            <div className="d-flex justify-content-between gap-3 flex-wrap panel-note">
                <span className="d-flex align-items-center gap-2">
                    <span className="panel-swatch is-mujer" />
                    Mujer <strong>{formatEuros(sections.mujer)}</strong> · {formatShare(sections.mujer, total)}
                </span>
                <span className="d-flex align-items-center gap-2">
                    <span className="panel-swatch is-hombre" />
                    Hombre <strong>{formatEuros(sections.hombre)}</strong> · {formatShare(sections.hombre, total)}
                </span>
                {hasUnisex ? (
                    <span className="d-flex align-items-center gap-2">
                        <span className="panel-swatch is-unisex" />
                        Unisex <strong>{formatEuros(sections.unisex)}</strong> · {formatShare(sections.unisex, total)}
                    </span>
                ) : null}
            </div>
        </div>
    );
}

// Lo que compra: reparto por sección y las 5 primeras marcas, familias, tallas o colores.
export function ProfileFavourites({ sections, favourites }) {
    const [tab, setTab] = useState(FAVOURITE_TABS[0].value);
    const current = FAVOURITE_TABS.find((item) => item.value === tab);
    const rows = favouriteRows(favourites[tab] ?? [], current.by);
    return (
        <PanelCard title="Lo que compra" note="Marca y familia, por lo que gasta; talla y color, por prendas">
            <SectionSplit sections={sections} />
            <Segments
                options={FAVOURITE_TABS}
                value={tab}
                onChange={setTab}
                label="Ver por"
                className="d-flex profile-segs"
            />
            {rows.length === 0 ? (
                <p className="m-0 panel-muted">Sin prendas compradas.</p>
            ) : (
                <ol className="list-unstyled d-flex flex-column gap-3 m-0" aria-label={`${current.label}: las que más compra`}>
                    {rows.map((row, index) => (
                        <li className="panel-rank" key={row.name}>
                            <span className="panel-muted">{index + 1}</span>
                            <span className="fw-medium text-truncate">{row.name}</span>
                            <span className="panel-track" aria-hidden="true">
                                <span className={`panel-fill d-block${index === 0 ? '' : ' is-soft'}`} style={row.width} />
                            </span>
                            <span className="text-end fw-semibold">{row.value}</span>
                            <span className="text-end panel-muted">{row.detail}</span>
                        </li>
                    ))}
                </ol>
            )}
        </PanelCard>
    );
}
