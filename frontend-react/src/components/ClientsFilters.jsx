import { useEffect, useState } from 'react';
import { useDebouncedValue } from "../hooks/useDebouncedValue.js";
import { useIsMobile } from "../utils/useIsMobile.js";
import { SearchField } from "./SalesFields.jsx";
import FieldDropdown from "./FieldDropdown.jsx";
import { FiltersSheet, FiltersSheetButton, MoreFiltersButton, MoreFiltersPanel } from "./MoreFilters.jsx";

const SEARCH_DELAY = 300;
const NO_OPTIONS = [];
const withAll = (names) => [{ value: '', label: 'Todas' }, ...names.map((name) => ({ value: name, label: name }))];

const STATUS_OPTIONS = [
    { value: '', label: 'Todos' },
    { value: 'habitual', label: 'Habitual' },
    { value: 'riesgo', label: 'En riesgo' },
    { value: 'perdida', label: 'Perdida' },
    { value: 'nueva', label: 'Nueva' },
    { value: 'ocasional', label: 'Ocasional' },
    { value: 'sin-compras', label: 'Sin compras' }
];

// La barra lleva lo que filtra el servidor (buscador, provincia, ciudad) y el Estado; «Más filtros» (`more`, de
// useMoreFilters) lleva las cifras, las fechas y el orden, que se aplican en el navegador.
function ClientsFilters({ options, onFilterChange, status = '', onStatusChange = () => {}, more = null, moreFields = [] }) {
    const [search, setSearch] = useState('');
    const [province, setProvince] = useState('');
    const [city, setCity] = useState('');
    const isMobile = useIsMobile();
    const typed = search.trim();
    const debouncedSearch = useDebouncedValue(typed, SEARCH_DELAY);
    const appliedSearch = typed ? debouncedSearch : '';
    useEffect(() => {
        onFilterChange({
            ...(appliedSearch ? { search: appliedSearch } : {}),
            ...(province ? { province } : {}),
            ...(city ? { city } : {})
        });
    }, [appliedSearch, province, city, onFilterChange]);
    const hasFilters = Boolean(typed || province || city || status || (more && more.count > 0));
    const changeProvince = (next) => {
        setProvince(next);
        if (next) setCity('');
    };
    const clearFilters = () => {
        setSearch('');
        setProvince('');
        setCity('');
        onStatusChange('');
        more?.clear();
    };
    const statusSelect = (
        <FieldDropdown label="Estado" value={status} options={STATUS_OPTIONS} onChange={onStatusChange} className="clients-status" large={isMobile} alignEnd={isMobile} />
    );
    const provinceSelect = (
        <FieldDropdown
            label="Provincia"
            value={province}
            options={withAll(options?.provinces ?? NO_OPTIONS)}
            onChange={changeProvince}
            className="clients-province"
            large={isMobile}
        />
    );
    const citySelect = (
        <FieldDropdown
            label="Ciudad"
            value={city}
            options={withAll(options?.cities ?? NO_OPTIONS)}
            onChange={setCity}
            className="clients-city"
            large={isMobile}
            alignEnd
        />
    );
    if (isMobile) {
        return (
            <div className="d-flex flex-column clients-mobile">
                <SearchField
                    large
                    value={search}
                    onChange={setSearch}
                    placeholder="Nombre o código postal"
                    label="Buscar clientes"
                    className="clients-search"
                />
                <div className="clients-selects">
                    {provinceSelect}
                    {citySelect}
                </div>
                {more && (
                    <div className="clients-selects">
                        {statusSelect}
                        <FiltersSheetButton count={more.count} onClick={() => more.setOpen(true)} />
                    </div>
                )}
                {more && <FiltersSheet id="clients-sheet" fields={moreFields} filters={more} />}
                {hasFilters && (
                    <button type="button" className="m-btn" onClick={clearFilters}>Limpiar filtros</button>
                )}
            </div>
        );
    }
    return (
        <div className="d-flex flex-column clients-filters-wrap">
            <div className="d-flex flex-wrap align-items-center clients-filters filters-bar">
                <SearchField
                    value={search}
                    onChange={setSearch}
                    placeholder="Buscar por nombre o código postal"
                    label="Buscar clientes"
                    className="clients-search"
                />
                {provinceSelect}
                {citySelect}
                {more && statusSelect}
                {hasFilters && (
                    <button type="button" className="panel-btn clients-clear" onClick={clearFilters}>
                        <i className="bi bi-x-lg" aria-hidden="true" />
                        Limpiar filtros
                    </button>
                )}
                {more && <MoreFiltersButton open={more.open} count={more.count} controls="clients-more" onClick={() => more.setOpen(!more.open)} />}
            </div>
            {more && <MoreFiltersPanel id="clients-more" fields={moreFields} filters={more} />}
        </div>
    );
}

export default ClientsFilters;