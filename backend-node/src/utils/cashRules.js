// Qué forma de pago del programa de caja es dinero. Es la ÚNICA lista: Cobros, Inicio y los pendientes la leen
// de aquí. Decisión de la tienda (11/11/2026): «COMPENSADO» es el pago con un cheque de campaña; es un ingreso
// aunque el dinero llegue al banco días después, así que cuenta como cobrado, en su propio apartado («Cheques»).
// Los vales de la tienda (2 entregado, 101 generado) no son dinero nuevo: casi no se usan desde 2014.
//
// Los códigos son los de las formas de pago del programa de caja, tal cual se guardan en payments.method:
//   0 CONTADO · 1 TARJETA · 2 VALE ENTREGADO · 3 A CUENTA · 4 RESTO CONTADO · 10 COMPENSADO · 99 PENDIENTE (marca;
//   no se guarda) · 101 VALE GENERADO · 102 DEVOLUCION EFVO · 105 BIZUM · 106 DEVOL.TARJETA
//
// money     dinero que entra en caja: «Cobrado»
// returned  dinero que sale por una devolución: «Devuelto» (en payments.amount viene en negativo)
// notMoney  se mueve sin dinero (vales de la tienda): «Vales»
// split     reparto de lo cobrado por forma; lo que es dinero y no está aquí va a «otros»
// Una forma que no está en ninguna lista no cuenta en nada: nunca se inventa dinero.
const CASH_RULES = Object.freeze({
  money: Object.freeze([0, 1, 3, 4, 10, 105]),
  returned: Object.freeze([102, 106]),
  notMoney: Object.freeze([2, 101, 99]),
  split: Object.freeze({
    cash: Object.freeze([0, 3, 4]),
    card: Object.freeze([1]),
    bizum: Object.freeze([105]),
    cheques: Object.freeze([10])
  })
});

// Formas de dinero que el programa de caja usa también para devolver: con importe negativo son «Devuelto», no un cobro
// negativo. En la tienda, los pagos de Bizum (105) negativos son de tickets con total negativo.
const REFUND_WHEN_NEGATIVE = Object.freeze([105]);

const METHOD_NAMES = Object.freeze({
  0: 'Contado',
  1: 'Tarjeta',
  2: 'Vale entregado',
  3: 'A cuenta',
  4: 'Resto contado',
  10: 'Compensado',
  99: 'Pendiente',
  101: 'Vale generado',
  102: 'Devolución efectivo',
  105: 'Bizum',
  106: 'Devolución tarjeta'
});

const classifyMethod = (code, rules = CASH_RULES) => {
  if (rules.money.includes(code)) {
    const split = Object.keys(rules.split).find((name) => rules.split[name].includes(code));
    return { kind: 'money', split: split ?? 'other' };
  }
  if (rules.returned.includes(code)) return { kind: 'returned', split: null };
  if (rules.notMoney.includes(code)) return { kind: 'notMoney', split: null };
  return { kind: 'unknown', split: null };
};

const methodName = (code) => METHOD_NAMES[code] ?? `Forma ${code}`;

module.exports = { CASH_RULES, REFUND_WHEN_NEGATIVE, classifyMethod, methodName };
