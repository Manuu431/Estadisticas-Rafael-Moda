const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readCashRange, listDays, buildCash, madridToday, daysSince, readAll, buildPending, lostCutoff, MAX_DAYS } = require('./cash');

// --- rango de /cash ---------------------------------------------------------------------------------

test('rango: dos fechas que existen, en orden', () => {
  assert.deepEqual(readCashRange({ from: '2026-03-01', to: '2026-03-31' }), { from: '2026-03-01', to: '2026-03-31' });
  assert.deepEqual(readCashRange({ from: '2026-03-01', to: '2026-03-01' }), { from: '2026-03-01', to: '2026-03-01' });
});

test('rango: falta una fecha, viene con otro formato o no existe → error', () => {
  for (const query of [{}, { from: '2026-03-01' }, { from: '2026-3-1', to: '2026-03-31' }, { from: '2026-02-30', to: '2026-03-31' },
    { from: ['2026-03-01'], to: '2026-03-31' }, { from: '2026-03-01', to: '2026-03-31; DROP' }]) {
    assert.ok(readCashRange(query).error, JSON.stringify(query));
  }
});

test('rango: «desde» después de «hasta» → error', () => {
  assert.ok(readCashRange({ from: '2026-04-01', to: '2026-03-31' }).error);
});

test('rango: más de MAX_DAYS días → error (se rellena un día por fila: no se puede pedir un millón)', () => {
  assert.ok(MAX_DAYS >= 366 * 20);   // desde 2011 cabe de sobra
  assert.ok(readCashRange({ from: '0001-01-01', to: '9999-12-31' }).error);
  assert.equal(readCashRange({ from: '2011-01-01', to: '2026-12-31' }).error, undefined);
});

test('días del rango, ambos incluidos, también al cambiar de mes, de año y en un año bisiesto', () => {
  assert.deepEqual(listDays('2024-02-28', '2024-03-01'), ['2024-02-28', '2024-02-29', '2024-03-01']);
  assert.deepEqual(listDays('2025-12-31', '2026-01-01'), ['2025-12-31', '2026-01-01']);
  assert.deepEqual(listDays('2026-03-29', '2026-03-30'), ['2026-03-29', '2026-03-30']);   // cambio de hora
});

// --- /cash ------------------------------------------------------------------------------------------

const cash = () => buildCash({
  from: '1991-03-01',
  to: '1991-03-03',
  sold: [{ date: '1991-03-01', total: '100.00' }, { date: '1991-03-03', total: '-20.00' }],
  payments: [
    { date: '1991-03-01', method: 0, amount: '30.10' },     // contado
    { date: '1991-03-01', method: 3, amount: '20.00' },     // a cuenta (efectivo)
    { date: '1991-03-01', method: 1, amount: '40.20' },     // tarjeta
    { date: '1991-03-01', method: 2, amount: '10.00' },     // vale entregado: no es dinero
    { date: '1991-03-02', method: 4, amount: '50.00' },     // resto contado de otro día
    { date: '1991-03-02', method: 105, amount: '15.00' },   // bizum
    { date: '1991-03-03', method: 102, amount: '-20.00' },  // devolución en efectivo
    { date: '1991-03-03', method: 101, amount: '-5.00' },   // vale generado
    { date: '1991-03-03', method: 10, amount: '7.00' },     // compensado: cheque de campaña, es dinero (llega al banco)
    { date: '1991-03-03', method: 55, amount: '999.00' }    // forma desconocida: no cuenta
  ]
});

test('cobros por día: vendido, cobrado (dinero), devuelto en positivo, neto, diferencia y reparto', () => {
  assert.deepEqual(cash().days, [
    { date: '1991-03-01', sold: 100, cashed: 90.3, returned: 0, net: 90.3, difference: -9.7,
      cash: 50.1, card: 40.2, bizum: 0, cheques: 0, other: 0 },
    { date: '1991-03-02', sold: 0, cashed: 65, returned: 0, net: 65, difference: 65,
      cash: 50, card: 0, bizum: 15, cheques: 0, other: 0 },
    { date: '1991-03-03', sold: -20, cashed: 7, returned: 20, net: -13, difference: 7,
      cash: 0, card: 0, bizum: 0, cheques: 7, other: 0 }
  ]);
});

// La caja de la tienda es lo cobrado menos lo devuelto (11/11/2026: un cambio con 5 € devueltos cuenta −5 €).
// Por eso la diferencia con lo vendido se mide desde el neto: una devolución baja las ventas y la caja a la vez.
test('neto = cobrado − devuelto, y diferencia = neto − vendido', () => {
  const result = buildCash({ from: '2026-11-02', to: '2026-11-02',
    sold: [{ date: '2026-11-02', total: '-5.00' }],
    payments: [{ date: '2026-11-02', method: 102, amount: '-5.00' }] });
  assert.deepEqual([result.totals.cashed, result.totals.returned, result.totals.net, result.totals.difference], [0, 5, -5, 0]);
});

test('totales del periodo: suman los días al céntimo, vales = lo que no es dinero, y lo desconocido fuera', () => {
  assert.deepEqual(cash().totals, {
    sold: 80, cashed: 162.3, returned: 20, net: 142.3, difference: 62.3,
    cash: 100.1, card: 40.2, bizum: 15, cheques: 7, other: 0, vouchers: 5
  });
  const { from, to } = cash();
  assert.deepEqual({ from, to }, { from: '1991-03-01', to: '1991-03-03' });
});

test('los días sin ventas ni pagos salen con ceros (y sin −0)', () => {
  const result = buildCash({ from: '1991-03-01', to: '1991-03-02', sold: [], payments: [] });
  assert.deepEqual(result.days.map((day) => day.date), ['1991-03-01', '1991-03-02']);
  for (const day of result.days) {
    for (const [key, value] of Object.entries(day)) if (key !== 'date') assert.ok(Object.is(value, 0), `${key} = ${value}`);
  }
  assert.ok(Object.values(result.totals).every((value) => Object.is(value, 0)));
});

test('sumas en céntimos: 0,1 + 0,2 da 0,3 y no 0,30000000000000004', () => {
  const result = buildCash({ from: '1991-03-01', to: '1991-03-01', sold: [], payments: [
    { date: '1991-03-01', method: 0, amount: '0.10' }, { date: '1991-03-01', method: 0, amount: '0.20' }
  ] });
  assert.equal(result.totals.cashed, 0.3);
});

test('una fila fuera del rango pedido no se cuela en los días', () => {
  const result = buildCash({ from: '1991-03-01', to: '1991-03-01', sold: [{ date: '1991-02-28', total: '5' }], payments: [] });
  assert.equal(result.days.length, 1);
  assert.equal(result.totals.sold, 0);
});

// --- fechas de /pending -----------------------------------------------------------------------------

test('hoy en Madrid, aunque en UTC aún sea ayer o ya sea mañana', () => {
  assert.equal(madridToday(new Date('2026-07-31T22:30:00Z')), '2026-08-01');   // 00:30 en Madrid (verano)
  assert.equal(madridToday(new Date('2026-12-31T22:59:00Z')), '2026-12-31');   // 23:59 en Madrid (invierno)
});

test('corte de los perdidos: dos años antes, el mismo día (29 de febrero → 28)', () => {
  assert.equal(lostCutoff('2026-11-11'), '2024-11-11');
  assert.equal(lostCutoff('2028-02-29'), '2026-02-28');
});

test('días desde la venta', () => {
  assert.equal(daysSince('2026-11-10', '2026-11-10'), 0);
  assert.equal(daysSince('2026-10-31', '2026-11-10'), 10);
  assert.equal(daysSince('2025-11-10', '2026-11-10'), 365);
  assert.equal(daysSince('2026-03-28', '2026-03-30'), 2);   // cambio de hora: siguen siendo días enteros
});

test('all: 0 o nada → sin los perdidos; 1 → todos; otra cosa → error', () => {
  assert.deepEqual(readAll(undefined), { all: false });
  assert.deepEqual(readAll('0'), { all: false });
  assert.deepEqual(readAll('1'), { all: true });
  for (const value of ['true', '2', '', ['1']]) assert.ok(readAll(value).error, JSON.stringify(value));
});

// --- /pending ---------------------------------------------------------------------------------------
// 11/11/2026, la tienda: lo de hace más de dos años se da por perdido (no suma); de cada pendiente quiere ver quién,
// cuánto, desde cuándo y qué prenda fue, y lo que debe cada persona y en total.

const pending = () => buildPending({
  today: '1991-06-10',
  cutoff: '1989-06-10',
  totals: { live: '150.50', lost: '9.00', lostCount: 1 },
  tickets: [
    { id: 2, date: '1988-03-01', number: 5, clientId: 7, client: 'ZZ91 Ana', total: '9.00', pending: '9.00' },
    { id: 4, date: '1990-01-15', number: 77, clientId: 7, client: 'ZZ91 Ana', total: '200.00', pending: '100.00' },
    { id: 6, date: '1991-02-01', number: 30, clientId: 8, client: 'ZZ91 Bea', total: '20.00', pending: '20.00' },
    { id: 9, date: '1991-06-01', number: 12, clientId: null, client: null, total: '50.50', pending: '30.50' }
  ],
  payments: [
    { ticket_id: 4, date: '1990-01-15', method: 3, amount: '60.00' },
    { ticket_id: 4, date: '1990-02-01', method: 2, amount: '40.00' },   // pagado con un vale: también es pagado
    { ticket_id: 9, date: '1991-06-01', method: 1, amount: '20.00' }
  ],
  items: [
    { ticket_id: 4, name: 'ZZ91 Abrigo', size: 'M', color: 'Marino', units: 1, amount: '150.00' },
    { ticket_id: 4, name: 'ZZ91 Falda', size: null, color: null, units: 2, amount: '50.00' }
  ]
});

test('pendientes: el total no cuenta los perdidos, que van aparte con su número de tickets', () => {
  const { total, lostTotal, lostCount } = pending();
  assert.deepEqual({ total, lostTotal, lostCount }, { total: 150.5, lostTotal: 9, lostCount: 1 });
});

test('pendientes: cada ticket con lo pagado, lo que falta, los días, si está perdido, sus prendas y sus pagos', () => {
  const [lost, ana] = pending().tickets;
  assert.equal(lost.lost, true);
  assert.deepEqual(ana, {
    id: 4, date: '1990-01-15', number: 77, client: 'ZZ91 Ana', total: 200, cashed: 100, pending: 100, daysSince: 511, lost: false,
    items: [{ name: 'ZZ91 Abrigo', size: 'M', color: 'Marino', units: 1, amount: 150 },
      { name: 'ZZ91 Falda', size: null, color: null, units: 2, amount: 50 }],
    payments: [{ date: '1990-01-15', method: 'A cuenta', amount: 60 }, { date: '1990-02-01', method: 'Vale entregado', amount: 40 }]
  });
});

test('pendientes por persona: solo lo no perdido, de más a menos; las anónimas juntas al final', () => {
  assert.deepEqual(pending().clients, [
    { client: 'ZZ91 Ana', tickets: 1, pending: 100 },
    { client: 'ZZ91 Bea', tickets: 1, pending: 20 },
    { client: null, tickets: 1, pending: 30.5 }
  ]);
});

test('pendientes: un ticket sin pagos ni prendas sale con cobrado 0 y listas vacías; sin pendientes, todo a 0', () => {
  const result = buildPending({ today: '1991-06-10', cutoff: '1989-06-10', totals: { live: null, lost: null, lostCount: 0 },
    tickets: [{ id: 1, date: '1991-06-10', number: 1, clientId: null, client: null, total: '10.00', pending: '10.00' }],
    payments: [], items: [] });
  assert.equal(result.tickets[0].cashed, 0);
  assert.deepEqual([result.tickets[0].payments, result.tickets[0].items], [[], []]);
  assert.deepEqual(buildPending({ today: '1991-06-10', cutoff: '1989-06-10', totals: {}, tickets: [], payments: [], items: [] }),
    { total: 0, lostTotal: 0, lostCount: 0, clients: [], tickets: [] });
});

test('pendientes: solo salen las columnas del contrato (nada que no se haya pedido)', () => {
  const result = buildPending({ today: '1991-06-10', cutoff: '1989-06-10', totals: {}, payments: [],
    items: [{ ticket_id: 1, name: 'X', size: null, color: null, units: 1, amount: '1', cost: '0.5' }],
    tickets: [{ id: 1, date: '1991-06-10', number: 1, clientId: 3, client: 'X', total: '1', pending: '1', phone: '600', nif: 'Z' }] });
  assert.deepEqual(Object.keys(result.tickets[0]),
    ['id', 'date', 'number', 'client', 'total', 'cashed', 'pending', 'daysSince', 'lost', 'items', 'payments']);
  assert.deepEqual(Object.keys(result.tickets[0].items[0]), ['name', 'size', 'color', 'units', 'amount']);
});

// En la caja de la tienda los pagos de Bizum negativos son de tickets con total negativo: devoluciones por Bizum
// (como la 102 y la 106 para efectivo y tarjeta). Un Bizum negativo es «Devuelto», no un cobro negativo.
test('buildCash: un Bizum negativo cuenta como devuelto y no resta del cobrado ni del reparto', () => {
  const result = buildCash({
    from: '2026-03-02',
    to: '2026-03-02',
    sold: [],
    payments: [
      { date: '2026-03-02', method: 105, amount: '40.00' },
      { date: '2026-03-02', method: 105, amount: '-15.00' }
    ]
  });
  assert.equal(result.totals.cashed, 40);
  assert.equal(result.totals.bizum, 40);
  assert.equal(result.totals.returned, 15);
});
