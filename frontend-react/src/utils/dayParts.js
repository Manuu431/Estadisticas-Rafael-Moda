// Mañana y tarde (F10). La hora del corte vive solo en el servidor (backend-node/src/utils/dayPartRules.js); aquí
// solo están los nombres y qué se manda a la API.
export const DAY_PART_SEGMENTS = [
    { value: '', label: 'Todo' },
    { value: 'morning', label: 'Mañana' },
    { value: 'afternoon', label: 'Tarde' }
];

const DAY_PART_VALUES = DAY_PART_SEGMENTS.map((segment) => segment.value).filter(Boolean);

export const readDayPart = (value) => (DAY_PART_VALUES.includes(value) ? value : '');

export const dayPartParams = (dayPart) => (dayPart ? { dayPart } : {});

// Modo «Mañana y tarde» de Comparativa: mismo rango, A = mañanas y B = tardes, y solo de lunes a viernes para que sea
// justo (el sábado por la tarde no se abre). En los demás modos, la franja elegida va en los dos periodos.
export const DAY_PARTS_MODE = 'dayParts';

export function compareDayPartParams(mode, dayPart) {
    if (mode === DAY_PARTS_MODE) return { aDayPart: 'morning', bDayPart: 'afternoon', weekdays: '1' };
    return dayPart ? { aDayPart: dayPart, bDayPart: dayPart } : {};
}

export const DAY_PARTS_NAMES = { legendA: 'Mañanas', legendB: 'Tardes', shortA: 'Mañana', shortB: 'Tarde', inB: 'por la tarde' };

export const WEEKDAYS_NOTE = 'De lunes a viernes: los sábados por la tarde no se abre.';
