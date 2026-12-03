import { useMemo } from 'react';
import PanelCard from './PanelCard.jsx';
import { Skeleton, CardError } from '../pages/controlPanel/cards/CardState.jsx';
import { DATABASE_TABLES } from '../config/database.js';
import { useFetch } from '../hooks/useFetch.js';
import { apiDate, periodRange, periodSubtitle } from '../utils/dates.js';
import { anonymousView } from '../utils/clientsAnonymous.js';

function Group({ label, amount, tickets }) {
    return (
        <div className="d-flex flex-column gap-1">
            <span className="panel-label">{label}</span>
            <span className="panel-stat">{amount}</span>
            <span className="panel-muted">{tickets}</span>
        </div>
    );
}

function ClientsAnonymous() {
    const range = useMemo(() => periodRange('mes', new Date()), []);
    const { data, error, refetch } = useFetch(DATABASE_TABLES.statistics.clients, { from: apiDate(range.from), to: apiDate(range.to) });
    const view = anonymousView(data);
    let body;
    if (error) body = <CardError onRetry={refetch} />;
    else if (!view) {
        body = (
            <div className="clients-anon" role="status" aria-label="Cargando clientes registrados y anónimos">
                {[0, 1, 2].map((key) => <Skeleton key={key} className="is-stat" />)}
            </div>
        );
    } else {
        body = (
            <div className="clients-anon">
                <Group label="Registrados" amount={view.registered.amount} tickets={view.registered.tickets} />
                <Group label="Anónimos" amount={view.anonymous.amount} tickets={view.anonymous.tickets} />
                <Group label="% anónimo" amount={view.share} tickets={view.shareTickets} />
            </div>
        );
    }
    return (
        <PanelCard title="Clientes registrados y anónimos" note={`Este mes · ${periodSubtitle('mes', range)}`}>
            {body}
        </PanelCard>
    );
}

export default ClientsAnonymous;
