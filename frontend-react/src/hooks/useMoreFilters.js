import { useMemo, useState } from 'react';
import { activeCount } from '../utils/listFilters.js';

// Estado de «Más filtros» (components/MoreFilters.jsx): lo que se está escribiendo (draft), lo aplicado, si el panel
// o la hoja están abiertos y cuántos filtros hay puestos. Un rango desde–hasta cuenta como un filtro.
const pairKeys = (field) => [`${field.key}From`, `${field.key}To`];

export function useMoreFilters(defaults, fields) {
    const [draft, setDraft] = useState(defaults);
    const [applied, setApplied] = useState(defaults);
    const [open, setOpen] = useState(false);
    const groups = useMemo(() => fields.filter((f) => f.type !== 'select').map(pairKeys), [fields]);
    return {
        draft,
        setDraft,
        applied,
        open,
        setOpen,
        count: activeCount(applied, defaults, groups),
        apply: () => setApplied(draft),
        clear: () => {
            setDraft(defaults);
            setApplied(defaults);
        }
    };
}

