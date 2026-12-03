import BottomSheet from './BottomSheet.jsx';
import FieldDropdown from './FieldDropdown.jsx';

// «Más filtros» común a Clientes, Se pierden y Cobros (el mismo aspecto que el de Ventas). Cada pantalla le pasa
// la lista de campos:
//   { type: 'range', key: 'total', label: 'Total gastado (€)' }   → valores totalFrom / totalTo (números)
//   { type: 'dates', key: 'last', label: 'Última compra' }        → valores lastFrom / lastTo (fechas)
//   { type: 'select', key: 'sort', label: 'Ordenar por', options } → valor sort
// En escritorio es un panel bajo la barra con «Limpiar filtros» y «Aplicar»; en móvil, la hoja «Filtros» con
// «Limpiar» y «Ver resultados». Lo de la barra (buscador, desplegables) se aplica al momento; lo del panel, al aplicar.

const pairKeys = (field) => [`${field.key}From`, `${field.key}To`];

function Pair({ id, field, values, onChange, large }) {
    const [fromKey, toKey] = pairKeys(field);
    const type = field.type === 'dates' ? 'date' : 'number';
    const input = (key, word) => (
        <span className={`panel-field${large ? ' is-large is-plain' : ''}`} key={key}>
            <input
                type={type}
                id={`${id}-${key}`}
                name={key}
                inputMode={type === 'number' ? 'decimal' : undefined}
                placeholder={type === 'number' ? word : undefined}
                aria-label={`${field.label}, ${word.toLowerCase()}`}
                value={values[key] ?? ''}
                onChange={(event) => onChange({ ...values, [key]: event.target.value })}
            />
        </span>
    );
    return (
        <div className={large ? 'sheet-field' : `sales-panel-field${type === 'date' ? ' is-dates' : ''}`}>
            <span className={large ? 'sheet-label' : 'sales-panel-label'}>{field.label}</span>
            <div className={large ? 'sheet-pair' : 'sales-panel-pair'}>
                {input(fromKey, 'Desde')}
                {input(toKey, 'Hasta')}
            </div>
        </div>
    );
}

function Select({ id, field, values, onChange, large }) {
    const fieldId = `${id}-${field.key}`;
    return (
        <div className={large ? 'sheet-field' : 'sales-panel-field'}>
            <label className={large ? 'sheet-label' : 'sales-panel-label'} htmlFor={fieldId}>{field.label}</label>
            <FieldDropdown
                id={fieldId}
                label={field.label}
                showLabel={false}
                large={large}
                value={values[field.key] ?? ''}
                options={field.options}
                onChange={(value) => onChange({ ...values, [field.key]: value })}
            />
        </div>
    );
}

export function FilterFields({ id, fields, values, onChange, large = false }) {
    return fields.map((field) => (field.type === 'select'
        ? <Select key={field.key} id={id} field={field} values={values} onChange={onChange} large={large} />
        : <Pair key={field.key} id={id} field={field} values={values} onChange={onChange} large={large} />));
}

export function MoreFiltersButton({ open, count, controls, onClick }) {
    return (
        <button
            type="button"
            className={`panel-btn is-soft${open ? ' is-open' : ''}`}
            aria-expanded={open}
            aria-controls={controls}
            onClick={onClick}
        >
            <i className="bi bi-sliders" aria-hidden="true" />
            Más filtros{count > 0 ? ` (${count})` : ''}
            <i className="bi bi-chevron-down panel-chevron" aria-hidden="true" />
        </button>
    );
}

export function MoreFiltersPanel({ id, fields, filters }) {
    if (!filters.open) return null;
    return (
        <div className="filters-panel sales-panel list-panel" id={id}>
            <div className="sales-panel-grid">
                <FilterFields id={id} fields={fields} values={filters.draft} onChange={filters.setDraft} />
            </div>
            <div className="d-flex justify-content-end gap-2">
                <button type="button" className="panel-ghost is-compact" onClick={filters.clear}>Limpiar filtros</button>
                <button type="button" className="panel-primary is-compact" onClick={filters.apply}>Aplicar</button>
            </div>
        </div>
    );
}

// Móvil: botón «Filtros» (con el número de filtros puestos) y la hoja. `children` va encima de los campos del panel
// (por ejemplo, los desplegables de la barra que en móvil no caben).
export function FiltersSheetButton({ count, onClick }) {
    return (
        <button type="button" className="m-btn flex-shrink-0 d-inline-flex align-items-center justify-content-center gap-2" aria-haspopup="dialog" onClick={onClick}>
            <i className="bi bi-sliders sales-icon-plus" aria-hidden="true" />
            Filtros{count > 0 ? ` (${count})` : ''}
        </button>
    );
}

export function FiltersSheet({ id, fields, filters, children }) {
    const close = () => filters.setOpen(false);
    return (
        <BottomSheet
            show={filters.open}
            onHide={close}
            title="Filtros"
            className="is-sales"
            footer={
                <>
                    <button type="button" className="m-ghost" onClick={() => { filters.clear(); close(); }}>Limpiar</button>
                    <button type="button" className="m-primary" onClick={() => { filters.apply(); close(); }}>Ver resultados</button>
                </>
            }
        >
            <div className="sales-sheet list-sheet">
                {children}
                <FilterFields id={id} fields={fields} values={filters.draft} onChange={filters.setDraft} large />
            </div>
        </BottomSheet>
    );
}

// Campos numéricos de la barra (se aplican al momento), con la palabra dentro como los desplegables:
// «Meses sin venir [6] a [24]» y «Compras mínimas [3]».
export function BarRange({ label, from, to, onFromChange, onToChange, large = false, className = '' }) {
    return (
        <span className={`panel-field is-labelled bar-number${large ? ' is-large' : ''} ${className}`}>
            <span className="panel-field-label">{label}</span>
            <input type="number" inputMode="numeric" min="0" aria-label={`${label}, desde`} value={from} onChange={(event) => onFromChange(event.target.value)} />
            <span className="bar-number-sep" aria-hidden="true">a</span>
            <input type="number" inputMode="numeric" min="0" aria-label={`${label}, hasta`} placeholder="∞" value={to} onChange={(event) => onToChange(event.target.value)} />
        </span>
    );
}

export function BarNumber({ label, value, onChange, large = false, className = '' }) {
    return (
        <span className={`panel-field is-labelled bar-number${large ? ' is-large' : ''} ${className}`}>
            <span className="panel-field-label">{label}</span>
            <input type="number" inputMode="numeric" min="1" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} />
        </span>
    );
}
