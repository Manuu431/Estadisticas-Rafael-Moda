// Lo que se despliega bajo un ticket: sus líneas y, debajo, sus pagos (fecha · forma de pago · importe), en la caja
// de ediciones de Planificación (.planning-editions). Lo usan los pendientes de Cobros y la ficha de clienta, así que
// un ticket se ve igual en los dos sitios. `ticket.items` y `ticket.payments` ya vienen con el texto formateado.
// `emptyItems`: qué decir si no hay líneas (null = no decir nada, como en Cobros).
function Items({ items, emptyItems }) {
    if (items.length === 0) {
        return emptyItems ? <p className="m-0 panel-muted cash-payments-empty cash-garments">{emptyItems}</p> : null;
    }
    return (
        <div className="cash-garments">
            <div className="cash-garment is-head">
                <span>Prenda</span>
                <span>Importe</span>
            </div>
            {items.map((item) => (
                <div className="cash-garment" key={item.key}>
                    <span className="cash-garment-name">{item.text}</span>
                    <span>{item.amount}</span>
                </div>
            ))}
        </div>
    );
}

function TicketDetail({ id, ticket, emptyItems = null }) {
    return (
        <div className="planning-editions cash-payments" id={id} role="region" aria-label={`Detalle del ticket ${ticket.number}`}>
            <Items items={ticket.items} emptyItems={emptyItems} />
            {ticket.payments.length === 0 ? (
                <p className="m-0 panel-muted cash-payments-empty">Este ticket no tiene pagos.</p>
            ) : (
                <>
                    <div className="cash-payment is-head">
                        <span>Fecha</span>
                        <span>Forma de pago</span>
                        <span>Importe</span>
                    </div>
                    {ticket.payments.map((payment) => (
                        <div className="cash-payment" key={payment.key}>
                            <span>{payment.date}</span>
                            <span>{payment.method}</span>
                            <span>{payment.amount}</span>
                        </div>
                    ))}
                </>
            )}
        </div>
    );
}

export default TicketDetail;
