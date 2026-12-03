import { DATABASE_TABLES } from '../../config/database.js';
import { useFetch } from '../../hooks/useFetch.js';
import { statsState } from '../../utils/clientStats.js';
import { CardError, Skeleton } from '../controlPanel/cards/CardState.jsx';
import StatsYearsChart from './StatsYearsChart.jsx';
import { StatsCohorts, StatsConcentration, StatsFrequency, StatsStatuses, StatsSummary } from './StatsBlocks.jsx';
import { StatsCampaigns, StatsGroups } from './GroupBlocks.jsx';

// Pestaña «Estadísticas» de Clientes: /clientes/estadisticas. Tres peticiones sin parámetros, en paralelo:
// /api/statistics/clients/overview y, para las ideas 8 y 9, /clients/groups y /clients/campaigns; el servidor hace las
// cuentas y aquí solo se pinta. Ver DESIGN.md.

function Pair({ children }) {
    return (
        <div className="row g-4">
            {children.map((child, index) => <div className="col-12 col-xl-6" key={index}>{child}</div>)}
        </div>
    );
}

function LoadingStats() {
    const card = (className) => <section className="panel-card h-100 d-flex flex-column gap-3"><Skeleton className="w-50" /><Skeleton className={className} /></section>;
    return (
        <div className="stats-page" role="status" aria-label="Cargando las estadísticas de clientas">
            <section className="panel-card profile-kpis-card">
                <div className="profile-kpis">
                    {[0, 1, 2, 3].map((slot) => <Skeleton key={slot} className="is-stat" />)}
                </div>
            </section>
            {card('is-chart')}
            <Pair>{[card('is-box'), card('is-box')]}</Pair>
            <Pair>{[card('is-box'), card('is-box')]}</Pair>
            <Pair>{[card('is-box'), card('is-box')]}</Pair>
        </div>
    );
}

function ClientStats({ mobile }) {
    const { data, error, refetch } = useFetch(DATABASE_TABLES.statistics.clientsOverview);
    // Ideas 8 y 9: dos peticiones más, a la vez que la primera; cada bloque pinta su propio estado.
    const groups = useFetch(DATABASE_TABLES.statistics.clientsGroups);
    const campaigns = useFetch(DATABASE_TABLES.statistics.clientsCampaigns);
    const state = statsState({ data, error });
    if (state.kind === 'loading') return <LoadingStats />;
    if (state.kind === 'error') return <section className="panel-card"><CardError onRetry={refetch} /></section>;
    if (state.kind === 'empty') {
        return <section className="data-card"><div className="sales-state"><p className="sales-state-text">{state.message}</p></div></section>;
    }
    const firstDataYear = data.years.find((row) => row.firstDataYear)?.year ?? null;
    return (
        <div className="stats-page">
            <StatsSummary summary={data.summary} />
            <StatsYearsChart years={data.years} compact={mobile} />
            <Pair>
                {[
                    <StatsFrequency key="frequency" frequency={data.frequency} firstDataYear={firstDataYear} />,
                    <StatsConcentration key="concentration" concentration={data.concentration} compact={mobile} />
                ]}
            </Pair>
            <Pair>
                {[
                    <StatsStatuses key="statuses" statuses={data.statuses} compact={mobile} />,
                    <StatsCohorts key="cohorts" cohorts={data.cohorts} compact={mobile} />
                ]}
            </Pair>
            <Pair>
                {[
                    <StatsGroups key="groups" fetch={groups} compact={mobile} />,
                    <StatsCampaigns key="campaigns" fetch={campaigns} compact={mobile} />
                ]}
            </Pair>
        </div>
    );
}

export default ClientStats;
