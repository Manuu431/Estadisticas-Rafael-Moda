import FieldDropdown from './FieldDropdown.jsx';
import DayPartFilter from './DayPartFilter.jsx';

function PanelSelect({ id, label, allLabel, value, options, onChange }) {
    const items = [{ value: '', label: allLabel }, ...options.map((option) => ({ value: option, label: option }))];
    return (
        <div className="sales-panel-field">
            <label className="sales-panel-label" htmlFor={id}>{label}</label>
            <FieldDropdown id={id} label={label} showLabel={false} value={value} options={items} onChange={onChange} />
        </div>
    );
}

function PanelRange({ id, label, from, to, onFromChange, onToChange }) {
    return (
        <div className="sales-panel-field">
            <span className="sales-panel-label">{label}</span>
            <div className="sales-panel-pair">
                <span className="panel-field">
                    <input
                        type="number"
                        id={`${id}-from`}
                        name={`${id}-from`}
                        placeholder="Desde"
                        aria-label={`${label}, desde`}
                        value={from}
                        onChange={(event) => onFromChange(event.target.value)}
                    />
                </span>
                <span className="panel-field">
                    <input
                        type="number"
                        id={`${id}-to`}
                        name={`${id}-to`}
                        placeholder="Hasta"
                        aria-label={`${label}, hasta`}
                        value={to}
                        onChange={(event) => onToChange(event.target.value)}
                    />
                </span>
            </div>
        </div>
    );
}

// Day-part filter: the usual segmented control, with its label on top like the other panel fields.
export function PanelDayPart({ value, onChange, large = false }) {
    return (
        <div className={large ? 'sheet-field' : 'sales-panel-field'}>
            <span className={large ? 'sheet-label' : 'sales-panel-label'}>Franja</span>
            <DayPartFilter value={value} onChange={onChange} className="sales-daypart" />
        </div>
    );
}

function SalesPanelFields({ panel, options, onChange }) {
    const set = (field) => (value) => onChange({ ...panel, [field]: value });
    return (
        <>
            <PanelSelect id="panel-family" label="Familia" allLabel="Todas" value={panel.family} options={options.families} onChange={set('family')} />
            <PanelSelect id="panel-size" label="Talla" allLabel="Todas" value={panel.size} options={options.sizes} onChange={set('size')} />
            <PanelSelect id="panel-color" label="Color" allLabel="Todos" value={panel.color} options={options.colors} onChange={set('color')} />
            <PanelRange id="panel-price" label="Precio de venta (€)" from={panel.priceFrom} to={panel.priceTo} onFromChange={set('priceFrom')} onToChange={set('priceTo')} />
            <PanelRange id="panel-profit" label="Beneficio (€)" from={panel.profitFrom} to={panel.profitTo} onFromChange={set('profitFrom')} onToChange={set('profitTo')} />
            <PanelDayPart value={panel.dayPart} onChange={set('dayPart')} />
        </>
    );
}

export default SalesPanelFields;