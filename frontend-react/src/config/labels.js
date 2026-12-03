// SECTION_LABELS son los botones de sección (Todo / Mujer / Hombre / Unisex).
export const SECTION_LABELS = { mujer: "Mujer", hombre: "Hombre", unisex: "Unisex" };
const VALUE_LABELS = { section: SECTION_LABELS };
export const getValueLabel = (field, value) => VALUE_LABELS[field]?.[value] ?? value;
