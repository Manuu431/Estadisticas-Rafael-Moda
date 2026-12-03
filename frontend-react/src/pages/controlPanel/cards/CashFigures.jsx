import { Private } from '../../../components/PrivateData.jsx';
import { Link } from 'react-router-dom';
import { Skeleton, CardError } from './CardState.jsx';
import { inicioCashView, inicioPendingView } from '../../../utils/cash.js';

// Cobrado sale del periodo elegido; Pendiente de cobro es a día de hoy. Un pago no se reparte por sección: con el filtro puesto, las dos siguen sin filtrar.
function CashFigures({ cash, pending, section, dayPart }) {
    if (cash.error || pending.error) {
        return <CardError onRetry={() => { cash.refetch(); pending.refetch(); }} />;
    }
    const cashed = inicioCashView(cash.settled && !cash.loading ? cash.data : null);
    const owed = inicioPendingView(pending.settled && !pending.loading ? pending.data : null);
    return (
        <>
            <div className="clients-anon">
                <div className="d-flex flex-column gap-1">
                    <span className="panel-label">Cobrado</span>
                    {cashed === null ? <Skeleton className="is-stat" /> : <span className="panel-stat"><Private>{cashed}</Private></span>}
                    <span className="panel-muted">En el periodo elegido, menos lo devuelto</span>
                </div>
                <div className="d-flex flex-column gap-1">
                    <span className="panel-label">Pendiente de cobro</span>
                    {owed === null ? <Skeleton className="is-stat" /> : <span className="panel-stat"><Private>{owed}</Private></span>}
                    <span className="panel-muted">a día de hoy</span>
                    <Link className="d-inline-flex align-items-center gap-1 panel-link cash-link" to="/cobros">
                        Ver pendientes<i className="bi bi-chevron-right" aria-hidden="true" />
                    </Link>
                </div>
            </div>
            {section && <span className="panel-note">Cobrado y pendiente no se filtran por sección: un pago no se reparte entre Mujer, Hombre y Unisex.</span>}
            {dayPart && <span className="panel-note">Cobrado y pendiente no se filtran por franja: los pagos se apuntan por día, sin hora.</span>}
        </>
    );
}

export default CashFigures;
