// Margen con cobertura (tarea 3.2). Del margen solo nos fiamos si sabemos el coste de casi todas las prendas:
// en la caja hay prendas sin coste (precio de compra a 0 o vacío) y no se inventa.
//
// Entradas (sumas de v_sales, solo prendas: kind = 'product'; ver salesRules.js):
//   garmentAmount          importe de todas las prendas
//   garmentAmountWithCost  importe de las prendas cuyo unit_cost no es NULL
//   profit                 beneficio de las líneas con coste (el que ya calcula la vista)
// Cobertura = con coste / todas (0 a 1). Si cubre al menos el 70 %, margen = beneficio / importe con coste,
// en fracción (0,4 = 40 %). Si no, margen null: el beneficio se enseña, el porcentaje no.
const MIN_COVERAGE = 0.7;

const toNumber = (value) => Number(value ?? 0);
const round4 = (value) => Math.round(value * 10000) / 10000;

const buildMargin = ({ garmentAmount, garmentAmountWithCost, profit }) => {
  const total = toNumber(garmentAmount);
  const withCost = toNumber(garmentAmountWithCost);
  // Con importe 0 o negativo (solo devoluciones) no hay cobertura que medir.
  const ratio = total > 0 ? withCost / total : null;
  const coverage = ratio === null ? null : round4(ratio);
  // Se compara la razón sin redondear: 69,996 % no debe pasar por 70 % solo por el redondeo.
  const hasEnoughCost = ratio !== null && ratio >= MIN_COVERAGE;
  const margin = hasEnoughCost && withCost !== 0 ? round4(toNumber(profit) / withCost) : null;
  return { coverage, margin, profit: toNumber(profit), hasEnoughCost };
};

module.exports = { MIN_COVERAGE, buildMargin };
