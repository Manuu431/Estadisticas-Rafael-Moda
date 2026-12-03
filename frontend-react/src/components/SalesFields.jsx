import FieldDropdown from './FieldDropdown.jsx';
import { SALES_PERIODS, customPeriodError, isDateFieldInvalid, setDateField } from '../utils/salesPeriod.js';

export function PeriodSelect({ period, onChange }) {
    return (
        <FieldDropdown
            label="Periodo"
            value={period.key}
            options={SALES_PERIODS}
            onChange={(key) => onChange({ ...period, key })}
            className="panel-field-period"
        />
    );
}

export function BrandSelect({ brands, value, onChange }) {
    const options = [{ value: '', label: 'Todas' }, ...brands.map((brand) => ({ value: brand, label: brand }))];
    return <FieldDropdown label="Marca" value={value} options={options} onChange={onChange} className="panel-field-brand" />;
}

export function SearchField({ value, onChange, large = false, placeholder = 'Buscar prenda o color', label = 'Buscar ventas', className = 'panel-field-search' }) {
    return (
        <label className={`panel-field ${className}${large ? ' is-large' : ''}`}>
            <i className="bi bi-search" aria-hidden="true" />
            <input
                type="search"
                name="search"
                autoComplete="off"
                placeholder={placeholder}
                aria-label={label}
                value={value}
                onChange={(event) => onChange(event.target.value)}
            />
        </label>
    );
}

export function CustomDates({ period, onChange }) {
    if (period.key !== 'custom') return null;
    const error = customPeriodError(period);
    const dateField = (name, label) => (
        <label className="panel-field is-labelled panel-field-period">
            <span className="panel-field-label">{label}</span>
            <input
                type="date"
                name={name}
                defaultValue={period[name]}
                aria-invalid={isDateFieldInvalid(period, name)}
                onChange={(event) => onChange(setDateField(period, name, event.target.value, event.target.validity.badInput))}
            />
        </label>
    );
    return (
        <div className="d-flex flex-column gap-2">
            <div className="d-flex flex-wrap gap-2">
                {dateField('from', 'Desde')}
                {dateField('to', 'Hasta')}
            </div>
            {error && <p className="text-negative m-0 panel-note" role="alert">{error}</p>}
        </div>
    );
}