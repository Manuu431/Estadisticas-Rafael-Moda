import { purchaseCells } from '../../utils/clientsPurchases.js';
import { statusView } from '../../utils/clientStatus.js';
import { ClientLink } from './ClientLink.jsx';
import { useOpenClient } from '../../hooks/useOpenClient.js';

const COLUMNS = ['Nombre', 'Estado', 'Ciudad', 'Provincia', 'CP', 'Tickets', 'Total', 'Última compra', 'Ticket medio'];
const NUMERIC = ['CP', 'Tickets', 'Total', 'Ticket medio'];

function ClientsTable({ data }) {
    const open = useOpenClient();
    return (
        <div className="clients-scroll">
            <div role="table" aria-label="Clientes">
                <div role="row" className="clients-row is-head">
                    {COLUMNS.map((name) => (
                        <span role="columnheader" key={name} className={NUMERIC.includes(name) ? 'clients-num' : ''}>{name}</span>
                    ))}
                </div>
                {data.map((client) => {
                    const buys = purchaseCells(client);
                    const muted = buys.hasPurchases ? '' : ' is-none';
                    const status = statusView(client.status);
                    return (
                        <div role="row" className="clients-row is-link" key={client.id} onClick={open(client)}>
                            <span role="cell" className="clients-name"><ClientLink client={client} className="clients-link" /></span>
                            <span role="cell">{status ? <span className={status.className}>{status.label}</span> : <span className="is-none">—</span>}</span>
                            <span role="cell" className="clients-trunc">{client.city}</span>
                            <span role="cell" className="clients-trunc clients-muted">{client.province}</span>
                            <span role="cell" className="clients-num clients-muted">{client.postal_code}</span>
                            <span role="cell" className={`clients-num${muted}`}>{buys.tickets}</span>
                            <span role="cell" className={`clients-num${muted}`}>{buys.total}</span>
                            <span role="cell" className={`clients-trunc${muted}`}>{buys.lastPurchase}</span>
                            <span role="cell" className={`clients-num${muted}`}>{buys.averageTicket}</span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

export default ClientsTable;
