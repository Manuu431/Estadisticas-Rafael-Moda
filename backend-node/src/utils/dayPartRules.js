// Mañana y tarde (F10). Es la ÚNICA regla del corte: Inicio, Ventas, Gastos y Comparativa la leen de aquí.
// Un solo corte a las 15:30 (antes = mañana, desde las 15:30 = tarde; decidido por Manuel el 03/12/2026) y no dos franjas exactas (10:00–13:30 y
// 17:00–20:30): así no se pierden las ventas de quien llega a las 13:40 o se queda hasta las 20:45. Para moverlo
// basta con cambiar AFTERNOON_FROM.
//
// La hora es la de la venta, sales.sold_at, que se guarda en hora local de la tienda, así
// que el SQL la compara tal cual, sin zonas horarias.
const AFTERNOON_FROM = '15:30';

// Valores que acepta la API en `dayPart` (o en `aDayPart` / `bDayPart` de Comparativa). Lista cerrada.
const DAY_PARTS = Object.freeze(['morning', 'afternoon']);

const CUT_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

const minutesOf = (cut) => {
  if (typeof cut !== 'string' || !CUT_PATTERN.test(cut)) throw new Error(`Invalid day-part cut: ${cut}`);
  const [hours, minutes] = cut.split(':').map(Number);
  return hours * 60 + minutes;
};

const dayPartOf = (date, cut = AFTERNOON_FROM) =>
  date.getHours() * 60 + date.getMinutes() < minutesOf(cut) ? 'morning' : 'afternoon';

// Lunes a viernes. La tienda no abre el sábado por la tarde: la comparación de mañana y tarde solo cuenta laborables.
const isWeekday = (date) => date.getDay() >= 1 && date.getDay() <= 5;

const readDayPart = (value) => {
  if (value === undefined || value === '') return { dayPart: null };
  if (typeof value !== 'string' || !DAY_PARTS.includes(value)) return { error: 'Unknown dayPart, expected morning or afternoon' };
  return { dayPart: value };
};

const readWeekdays = (value) => {
  if (value === undefined || value === '0') return { weekdays: false };
  if (value === '1') return { weekdays: true };
  return { error: 'Invalid weekdays, expected 0 or 1' };
};

// Fragmentos de SQL fijos: la petición solo elige cuál (de DAY_PARTS) y nunca se escribe en el SQL. El corte pasa
// por CUT_PATTERN antes de entrar, así que solo puede ser «HH:MM».
const dayPartSql = (dayPart, cut = AFTERNOON_FROM) => {
  if (dayPart === null || dayPart === undefined) return null;
  minutesOf(cut);
  if (dayPart === 'morning') return `TIME(v.sold_at) < '${cut}:00'`;
  if (dayPart === 'afternoon') return `TIME(v.sold_at) >= '${cut}:00'`;
  throw new Error(`Unknown day part: ${dayPart}`);
};

// WEEKDAY() de MySQL: 0 = lunes … 6 = domingo.
const WEEKDAYS_SQL = 'WEEKDAY(v.sold_at) < 5';

module.exports = { AFTERNOON_FROM, DAY_PARTS, dayPartOf, isWeekday, readDayPart, readWeekdays, dayPartSql, WEEKDAYS_SQL };
