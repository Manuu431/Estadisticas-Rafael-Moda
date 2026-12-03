import { DATABASE_TABLES } from '../../config/database.js';
import { useFetch } from '../../hooks/useFetch.js';
import { zonesNotes, zonesState } from '../../utils/clientZones.js';
import { CardError, Skeleton } from '../controlPanel/cards/CardState.jsx';
import { ZonesAreas, ZonesCities, ZonesRanking, ZonesSummary } from './ZonesBlocks.jsx';

// Pestaña «Zonas» de Clientes: /clientes/zonas. Una sola petición sin parámetros
// (/api/statistics/clients/zones); el servidor agrupa y aquí solo se pinta. Solo grupos (provincia, población, tramo de CP):
// ningún nombre ni dato de una clienta.

function Pair({ children }) {
    return (
        <div className="row g-4">
            {children.map((child, index) => <div className="col-12 col-xl-6" key={index}>{child}</div>)}
        </div>
    );
}

function LoadingZones() {
    const card = (className) => <section className="panel-card h-100 d-flex flex-column gap-3"><Skeleton className="w-50" /><Skeleton className={className} /></section>;
    return (
        <div className="stats-page" role="status" aria-label="Cargando las zonas de las clientas">
            <section className="panel-card profile-kpis-card">
                <div className="profile-kpis">
                    {[0, 1, 2, 3].map((slot) => <Skeleton key={slot} className="is-stat" />)}
                </div>
            </section>
            {card('is-box')}
            <Pair>{[card('is-box'), card('is-box')]}</Pair>
            {card('is-box')}
        </div>
    );
}

function ClientZones({ mobile }) {
    const { data, error, refetch } = useFetch(DATABASE_TABLES.statistics.clientsZones);
    const state = zonesState({ data, error });
    if (state.kind === 'loading') return <LoadingZones />;
    if (state.kind === 'error') return <section className="panel-card"><CardError onRetry={refetch} /></section>;
    if (state.kind === 'empty') {
        return <section className="data-card"><div className="sales-state"><p className="sales-state-text">{state.message}</p></div></section>;
    }
    const notes = zonesNotes(data);
    return (
        <div className="stats-page">
            <ZonesSummary data={data} />
            <ZonesAreas data={data} />
            <Pair>
                {[
                    <ZonesRanking key="provinces" title="Provincias" note="Por lo que compran las clientas, desde siempre" groups={data.provinces} summary={data.summary} foot={notes.provinces} itemLabel="provincias" />,
                    <ZonesRanking key="postal" title="Códigos postales" note="Agrupados por sus tres primeras cifras (467xx)" groups={data.postalCodes} summary={data.summary} postal foot={notes.postalCodes} itemLabel="tramos" />
                ]}
            </Pair>
            <ZonesCities cities={data.cities} compact={mobile} />
        </div>
    );
}

export default ClientZones;
