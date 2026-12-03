import { useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import FieldDropdown from '../../components/FieldDropdown.jsx';
import { countScale, monthBars, roundedEuros, yearBars, yearNotes } from '../../utils/clientStats.js';
import { formatNumber } from '../../utils/format.js';

// Nuevas y que vuelven, por año: barras apiladas. Nuevas (la serie principal) en naranja abajo y las que ya habían comprado
// encima en el gris del periodo comparado (DESIGN.md, «Comparación de dos series»). Tokens con var(); los textos de los ejes,
// por CSS (.stats-chart .recharts-cartesian-axis-tick-value), porque var() no vale en un atributo SVG.
const SIZES = {
    desktop: { xAxis: 26, xMargin: 13, yAxis: 44, yMargin: 10, categoryGap: '18%', maxBar: 34, radius: 5 },
    mobile: { xAxis: 22, xMargin: 10, yAxis: 34, yMargin: 6, categoryGap: '14%', maxBar: 18, radius: 3 }
};

function ChartTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const row = payload[0].payload;
    return (
        <div className="d-flex flex-column gap-1 chart-tooltip">
            <span className="fw-semibold">{row.name}</span>
            <span className="d-flex align-items-center gap-2">
                <span className="panel-dot is-a" aria-hidden="true" />
                Nuevas
                <strong className="ms-auto">{formatNumber(row.newClients)}</strong>
            </span>
            <span className="d-flex align-items-center gap-2">
                <span className="panel-dot is-b" aria-hidden="true" />
                Ya habían comprado
                <strong className="ms-auto">{formatNumber(row.returning)}</strong>
            </span>
            <span className="d-flex gap-3 stats-tooltip-line">
                Compraron las nuevas
                <strong className="ms-auto">{roundedEuros(row.newAmount)}</strong>
            </span>
            <span className="d-flex gap-3">
                Las que ya habían comprado
                <strong className="ms-auto">{roundedEuros(row.returningAmount)}</strong>
            </span>
            <span className="d-flex gap-3">
                Sin clienta registrada
                <strong className="ms-auto">{roundedEuros(row.anonymousAmount)}</strong>
            </span>
        </div>
    );
}

// Pulsar la barra de un año enseña la misma gráfica por meses de ese año. Las barras de
// Recharts no reciben el foco, así que el desplegable «Año» hace lo mismo con el teclado; «‹ Todos los años» vuelve.
function StatsYearsChart({ years, compact }) {
    const [selected, setSelected] = useState(null);
    const yearRow = years.find((row) => row.year === selected);
    const bars = yearRow ? monthBars(yearRow.months) : yearBars(years);
    const scale = countScale(Math.max(0, ...bars.map((bar) => bar.clients)));
    const size = compact ? SIZES.mobile : SIZES.desktop;
    const last = bars.at(-1);
    const title = yearRow ? `Nuevas y que vuelven en ${yearRow.year}, por mes` : 'Nuevas y que vuelven, por año';
    const summary = last
        ? `${title}. En ${last.name}: ${formatNumber(last.newClients)} nuevas y ${formatNumber(last.returning)} que ya habían comprado.`
        : title;
    const yearOptions = [{ value: '', label: 'Todos' }, ...[...years].reverse().map((row) => ({ value: String(row.year), label: String(row.year) }))];
    const pick = (value) => setSelected(value ? Number(value) : null);
    const openYear = (state) => {
        if (yearRow) return;
        const row = state?.activePayload?.[0]?.payload;
        if (row?.year) setSelected(row.year);
    };
    return (
        <section className="panel-card stats-card" aria-label={title}>
            <div className="stats-card-head">
                <div className="d-flex flex-column">
                    <h2 className="m-0 panel-card-title">{title}</h2>
                    <span className="panel-muted">
                        {yearRow ? 'Nueva = su primera compra fue ese mes' : 'Clientas registradas que compraron cada año. Pulsa un año para verlo por meses'}
                    </span>
                </div>
                <div className="expenses-legend">
                    <span><span className="panel-dot is-a" aria-hidden="true" />Nuevas</span>
                    <span><span className="panel-dot is-b" aria-hidden="true" />Ya habían comprado</span>
                </div>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-2 stats-year-pick">
                <FieldDropdown label="Año" value={selected ? String(selected) : ''} options={yearOptions} onChange={pick} className="stats-year-field" large={compact} />
                {yearRow && (
                    <button type="button" className="panel-btn" onClick={() => setSelected(null)}>
                        <i className="bi bi-chevron-left" aria-hidden="true" />Todos los años
                    </button>
                )}
            </div>
            <div className="stats-chart" role="img" aria-label={summary}>
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                        data={bars}
                        margin={{ top: 8, right: 0, bottom: 0, left: 0 }}
                        barCategoryGap={size.categoryGap}
                        onClick={openYear}
                        className={yearRow ? undefined : 'is-clickable'}
                    >
                        <CartesianGrid vertical={false} stroke="var(--rm-line-soft)" />
                        <XAxis
                            dataKey={compact ? 'short' : 'label'}
                            height={size.xAxis}
                            tickLine={false}
                            axisLine={false}
                            tickSize={0}
                            tickMargin={size.xMargin}
                            interval="preserveStartEnd"
                            minTickGap={4}
                        />
                        <YAxis
                            width={size.yAxis}
                            tickLine={false}
                            axisLine={false}
                            tickSize={0}
                            tickMargin={size.yMargin}
                            domain={[0, scale.top]}
                            ticks={scale.ticks}
                            allowDecimals={false}
                            tickFormatter={formatNumber}
                        />
                        <Tooltip content={<ChartTooltip />} cursor={{ fill: 'var(--rm-cream-light)' }} />
                        <Bar dataKey="newClients" name="Nuevas" stackId="clients" fill="var(--rm-orange)" maxBarSize={size.maxBar} />
                        <Bar dataKey="returning" name="Ya habían comprado" stackId="clients" fill="var(--rm-compare)" radius={[size.radius, size.radius, 0, 0]} maxBarSize={size.maxBar} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
            <div className="d-flex flex-column gap-1">
                {(yearRow
                    ? [yearRow.partial && last ? `* ${last.name}.` : null, yearRow.firstDataYear ? `${yearRow.year} es el primer año con datos: en sus meses, todas cuentan como nuevas la primera vez que salen.` : null].filter(Boolean)
                    : yearNotes(years)
                ).map((note) => <p className="m-0 stats-foot" key={note}>{note}</p>)}
            </div>
        </section>
    );
}

export default StatsYearsChart;
