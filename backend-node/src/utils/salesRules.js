const { buildMargin } = require('./margin');

// Qué cuenta como venta en las estadísticas (tarea 3.1). Están aquí, en un solo sitio, para que todas las
// pantallas sumen lo mismo. Son trozos de SQL FIJOS sobre el alias `v` de la vista v_sales: no llevan nada que
// venga de la petición, así que se pueden pegar en la consulta sin riesgo de inyección.
//
// Los tipos de línea (families.kind):
//   product   prendas
//   service   arreglos de modista
//   discount  descuentos del ticket que no se pudieron repartir entre prendas
//   payment   cobros de apartados: el dinero de una prenda que ya se contó al venderla. Sumarlo sería contar la
//             venta dos veces, así que NO entra en ningún total.

// Es venta (entra en los totales de ventas e ingresos). Las devoluciones también entran, en negativo:
// el total es lo que de verdad se quedó la caja, igual que tickets.total.
const IS_SALE = "v.kind <> 'payment'";

// Es una prenda (para los rankings de marca y familia). El importe es neto: una devolución resta a su marca.
const IS_PRODUCT = "v.kind = 'product'";

// Es una prenda que salió por la puerta. Para contar prendas y para los desgloses de talla y color:
// una devolución no es una prenda vendida, y un descuento sin repartir también lleva units = -1.
const IS_SOLD_ITEM = "v.kind = 'product' AND v.units > 0";

// Es una devolución (is_return lo calcula la vista: units < 0 y kind = 'product').
const IS_RETURN = 'v.is_return = 1';

const SOLD_UNITS = `COALESCE(SUM(CASE WHEN ${IS_SOLD_ITEM} THEN v.units END), 0)`;

// Un ticket cuenta si tiene al menos una venta de verdad (una prenda o un arreglo). No cuentan los que solo son
// una devolución, un cobro o un descuento suelto: no son una compra, y bajarían el ticket medio.
const IS_PURCHASE = "v.kind IN ('product', 'service') AND v.units > 0";
const SALE_TICKETS = `COUNT(DISTINCT CASE WHEN ${IS_PURCHASE} THEN v.ticket_id END)`;

// The same rule as v_sales, for the queries that read `tickets` (alias `t`) directly (payments, pending, the client
// profile): a sale whose time has not come yet does not exist. The daily demo update writes the whole day in the
// morning (docs/actualizacion-diaria-datos-demo.md), so without this a 19:00 sale and its payment would show at 9:00.
const HAS_HAPPENED = 't.sold_at <= NOW()';

// Talla y color vacíos son una categoría propia y con nombre, no una fila en blanco.
const SIZE_NAME = "COALESCE(NULLIF(TRIM(v.size), ''), 'Sin talla')";
const COLOR_NAME = "COALESCE(NULLIF(TRIM(v.color), ''), 'Sin color')";

// Beneficio y coste: en v_sales `cost` y `profit` son NULL si la línea no tiene coste (no se inventa un 0).
// SUM() de SQL se salta los NULL, así que los agregados suman solo las líneas que tienen coste.
//
// Margen con cobertura (3.2): ver GARMENT_AMOUNT y GARMENT_AMOUNT_WITH_COST más abajo y utils/margin.js.

// Sumas para el margen con cobertura (3.2): importe de todas las prendas y de las que tienen coste.
// Las usa utils/margin.js (buildMargin). Son SQL fijo, sin nada de la petición.
const GARMENT_AMOUNT = `COALESCE(SUM(CASE WHEN ${IS_PRODUCT} THEN v.amount END), 0)`;
const GARMENT_AMOUNT_WITH_COST = `COALESCE(SUM(CASE WHEN ${IS_PRODUCT} AND v.unit_cost IS NOT NULL THEN v.amount END), 0)`;
// Las dos sumas ya con alias, para pegarlas en un SELECT (Gastos y la lista de Ventas). SQL fijo, sin `?`.
const MARGIN_SUMS = `ROUND(${GARMENT_AMOUNT}, 2) AS garment_amount, ROUND(${GARMENT_AMOUNT_WITH_COST}, 2) AS garment_amount_with_cost`;

const toNumber = (value) => Number(value ?? 0);
// Las devoluciones llegan en negativo de la base de datos y se dan en positivo («se devolvieron 50 €»).
// `|| 0` evita un −0, que JSON enseña como 0 pero que en JavaScript no es igual a 0 para Object.is.
const positive = (value) => -toNumber(value) || 0;

const buildSummary = (row) => ({
  total: toNumber(row.total),
  units: toNumber(row.units),
  tickets: toNumber(row.tickets),
  mujer: toNumber(row.mujer),
  hombre: toNumber(row.hombre),
  unisex: toNumber(row.unisex),
  profit: toNumber(row.profit),
  returns: { amount: positive(row.returned_amount), units: positive(row.returned_units) },
  lastSale: row.lastSale ?? null
});

// Resumen de la lista de Ventas (/api/sales): suma TODAS las líneas que cumplen los filtros, no solo la página.
// `margin` sigue la misma regla de cobertura que /summary, /compare y /expenses (utils/margin.js).
const buildListSummary = (row) => ({
  lines: toNumber(row.line_count),
  units: toNumber(row.units),
  amount: toNumber(row.amount),
  profit: toNumber(row.profit),
  margin: buildMargin({ garmentAmount: row.garment_amount, garmentAmountWithCost: row.garment_amount_with_cost, profit: row.profit })
});

module.exports = { IS_SALE, IS_PRODUCT, IS_SOLD_ITEM, IS_RETURN, IS_PURCHASE, SOLD_UNITS, SALE_TICKETS, HAS_HAPPENED, SIZE_NAME, COLOR_NAME, GARMENT_AMOUNT, GARMENT_AMOUNT_WITH_COST, MARGIN_SUMS, buildSummary, buildListSummary };
