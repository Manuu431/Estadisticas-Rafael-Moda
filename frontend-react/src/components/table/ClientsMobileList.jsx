import ShowMoreButton from './ShowMoreButton.jsx';
import { useShowMore } from '../../hooks/useShowMore.js';
import { clientInitials, clientMeta } from '../../utils/clientsList.js';
import { purchaseCells, purchaseSummary } from '../../utils/clientsPurchases.js';
import { statusView } from '../../utils/clientStatus.js';
import { ClientLink } from './ClientLink.jsx';

function ClientsMobileList({ rows }) {
    const { visible, remaining, showMore } = useShowMore(rows);
    return (
        <div className="clients-list">
            <ul className="m-list list-unstyled m-0">
                {visible.map((client) => {
                    const status = statusView(client.status);
                    return (
                    <li key={client.id}>
                        <ClientLink client={client} className="clients-item is-link">
                            <span className="clients-avatar" aria-hidden="true">{clientInitials(client.name)}</span>
                            <span className="clients-item-main">
                                <span className="clients-item-name">{client.name}</span>
                                <span className="clients-item-meta">{clientMeta(client)}</span>
                                <span className={`clients-item-buys${purchaseCells(client).hasPurchases ? '' : ' is-none'}`}>{purchaseSummary(client)}</span>
                            </span>
                            {status && <span className={status.className}>{status.label}</span>}
                            <i className="bi bi-chevron-right clients-item-chevron" aria-hidden="true" />
                        </ClientLink>
                    </li>
                    );
                })}
            </ul>
            <ShowMoreButton remaining={remaining} noun="clientes" onClick={showMore} />
        </div>
    );
}

export default ClientsMobileList;