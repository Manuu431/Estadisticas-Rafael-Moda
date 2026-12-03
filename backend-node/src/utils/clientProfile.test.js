const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readClientId, fillYears, topGroup, buildProfile, PROFILE_GROUPS, groupQuery } = require('./clientProfile');

const TODAY = '2026-11-13';
const CUTOFF = '2024-11-13';
const client = { id: 7, name: 'Ana', postal_code: '46780', city: 'Oliva', province: 'Valencia' };

test('id de clienta: solo un entero positivo escrito tal cual', () => {
  assert.deepEqual(readClientId('7'), { id: 7 });
  assert.deepEqual(readClientId('2147483647'), { id: 2147483647 });
  for (const bad of [undefined, '', '0', '-1', '07', '1.5', '1e3', ' 7', '7 ', 'abc', '2147483648', '99999999999', ['7']]) {
    assert.ok(readClientId(bad).error, `debería rechazar ${JSON.stringify(bad)}`);
  }
});

test('compras por año: de la primera hasta el año de hoy, con los años sin compras a 0, del más reciente al más antiguo', () => {
  const rows = [{ year: 2022, total: '100.50', tickets: 2 }, { year: 2024, total: '-20.00', tickets: 0 }];
  assert.deepEqual(fillYears(rows, TODAY), [
    { year: 2026, total: 0, tickets: 0 },
    { year: 2025, total: 0, tickets: 0 },
    { year: 2024, total: -20, tickets: 0 },
    { year: 2023, total: 0, tickets: 0 },
    { year: 2022, total: 100.5, tickets: 2 }
  ]);
  assert.deepEqual(fillYears([], TODAY), []);
});

test('ranking: marca y familia por importe, talla y color por prendas; desempate por nombre; máximo 5', () => {
  const rows = [
    { name: 'B', total: '50.00', units: 1 },
    { name: 'A', total: '50.00', units: 3 },
    { name: 'C', total: '80.00', units: 2 },
    { name: 'D', total: '10.00', units: 0 },
    { name: 'E', total: '5.00', units: 1 },
    { name: 'F', total: '4.00', units: 1 },
    { name: 'G', total: '3.00', units: 1 }
  ];
  assert.deepEqual(topGroup(rows, 'total').map((row) => row.name), ['C', 'A', 'B', 'D', 'E']);
  assert.deepEqual(topGroup(rows, 'units').map((row) => row.name), ['A', 'C', 'B', 'E', 'F']);
  assert.deepEqual(topGroup(rows, 'total')[0], { name: 'C', total: 80, units: 2 });
});

test('ranking por prendas: sin prendas vendidas no sale (una talla de la que solo hay una devolución)', () => {
  assert.deepEqual(topGroup([{ name: 'M', total: '-30.00', units: 0 }], 'units'), []);
});

test('los grupos son una lista cerrada y la consulta lleva la clienta como parámetro, nunca en el texto', () => {
  assert.deepEqual(Object.keys(PROFILE_GROUPS), ['brand', 'family', 'size', 'color']);
  const sql = groupQuery(PROFILE_GROUPS.brand);
  assert.match(sql, /WHERE v\.client_id = \? AND /);
  assert.doesNotMatch(sql, /\$\{/);
});

const baseInput = () => ({
  today: TODAY,
  cutoff: CUTOFF,
  client: { ...client, source_code: 99, phone: '600000000' },
  summary: {
    tickets: 3, total: '300.00', units: '5', first_purchase: '2014-02-03', last_purchase: '2026-10-03',
    returned_amount: '-40.00', returned_units: '-1'
  },
  years: [{ year: 2026, total: '300.00', tickets: 3 }],
  sections: { mujer: '250.00', hombre: '50.00', unisex: '0.00' },
  groups: {
    brand: [{ name: 'Lois', total: '200.00', units: 3 }],
    family: [{ name: 'Abrigos', total: '200.00', units: 1 }],
    size: [{ name: 'M', total: '100.00', units: 4 }],
    color: [{ name: 'Sin color', total: '30.00', units: 1 }]
  },
  tickets: [
    { id: 30, date: '2026-10-03', number: 31793, total: '120.00', pending: '20.00' },
    { id: 20, date: '2022-01-10', number: 12000, total: '-40.00', pending: '0.00' },
    { id: 10, date: '2014-02-03', number: 900, total: '220.00', pending: '15.50' }
  ],
  lines: [
    { ticket_id: 30, name: 'Abrigo', brand: 'Lois', family: 'Abrigos', section: 'mujer', size: 'M', color: 'Marino', units: 1, amount: '130.00', kind: 'product' },
    { ticket_id: 30, name: 'Descuento', brand: 'Sin marca', family: 'Descuento', section: 'unisex', size: null, color: '', units: -1, amount: '-10.00', kind: 'discount' },
    { ticket_id: 20, name: 'Jersey', brand: 'Lois', family: 'Jerseys', section: 'hombre', size: 'L', color: null, units: -1, amount: '-40.00', kind: 'product' },
    { ticket_id: 99, name: 'Otro ticket', brand: 'X', family: 'X', section: 'mujer', size: null, color: null, units: 1, amount: '1.00', kind: 'product' }
  ],
  // Pagos de cada ticket (F9): a cuenta y resto contado del 30, una devolución en efectivo del 20 y uno de un ticket ajeno.
  payments: [
    { ticket_id: 30, date: '2026-10-03', method: 3, amount: '60.00' },
    { ticket_id: 30, date: '2026-10-20', method: '1', amount: '40.00' },
    { ticket_id: 20, date: '2022-01-10', method: 102, amount: '-40.00' },
    { ticket_id: 99, date: '2026-01-01', method: 0, amount: '1.00' }
  ]
});

test('ficha: datos de la clienta elegidos uno a uno, estado y cifras con las reglas de la lista', () => {
  const profile = buildProfile(baseInput());
  assert.deepEqual(profile.client, client);
  assert.equal(profile.status, 'habitual');
  assert.equal(profile.longAgo, false);
  assert.deepEqual(profile.summary, {
    tickets: 3, total: 300, averageTicket: 100, units: 5, firstPurchase: '2014-02-03', lastPurchase: '2026-10-03',
    returns: { amount: 40, units: 1 }
  });
  assert.deepEqual(profile.sections, { mujer: 250, hombre: 50, unisex: 0 });
  assert.deepEqual(Object.keys(profile), ['client', 'status', 'longAgo', 'summary', 'years', 'sections', 'favourites', 'pending', 'tickets']);
});

test('ficha: rankings, tickets con sus líneas y pendiente sin lo de hace más de dos años', () => {
  const profile = buildProfile(baseInput());
  assert.deepEqual(profile.favourites.brand, [{ name: 'Lois', total: 200, units: 3 }]);
  assert.deepEqual(profile.favourites.size, [{ name: 'M', total: 100, units: 4 }]);
  assert.deepEqual(profile.years[0], { year: 2026, total: 300, tickets: 3 });
  assert.equal(profile.years.length, 1);
  assert.deepEqual(profile.pending, { total: 20, tickets: 1, lostTotal: 15.5, lostCount: 1 });
  assert.deepEqual(profile.tickets.map((t) => t.id), [30, 20, 10]);
  assert.deepEqual(profile.tickets[0], {
    id: 30, date: '2026-10-03', number: 31793, total: 120, cashed: 100, pending: 20, lost: false,
    items: [
      { name: 'Abrigo', brand: 'Lois', family: 'Abrigos', section: 'mujer', size: 'M', color: 'Marino', units: 1, amount: 130, kind: 'product' },
      { name: 'Descuento', brand: 'Sin marca', family: 'Descuento', section: 'unisex', size: null, color: null, units: -1, amount: -10, kind: 'discount' }
    ],
    payments: [
      { date: '2026-10-03', method: 'A cuenta', amount: 60 },
      { date: '2026-10-20', method: 'Tarjeta', amount: 40 }
    ]
  });
  assert.equal(profile.tickets[1].pending, 0);
  assert.equal(profile.tickets[1].lost, false);
  assert.equal(profile.tickets[2].lost, true);
  assert.equal(profile.tickets[2].items.length, 0);
});

// Pedido por Manuel (13/11/2026): lo que se pagó de cada ticket, como en Cobros. «Cobrado» = la suma de sus pagos con
// cualquier forma (la misma cuenta que /api/statistics/pending); una devolución en efectivo sale en negativo.
test('ficha: pagos de cada ticket con el nombre de la forma de pago y lo cobrado; sin pagos, 0 y lista vacía', () => {
  const profile = buildProfile(baseInput());
  assert.deepEqual(profile.tickets[1].payments, [{ date: '2022-01-10', method: 'Devolución efectivo', amount: -40 }]);
  assert.equal(profile.tickets[1].cashed, -40);
  assert.deepEqual(profile.tickets[2].payments, []);
  assert.equal(profile.tickets[2].cashed, 0);
});

test('ficha: sin la lista de pagos (llamada antigua) los tickets salen con pagos vacíos', () => {
  const input = baseInput();
  delete input.payments;
  assert.deepEqual(buildProfile(input).tickets.map((t) => t.payments), [[], [], []]);
});

test('ficha: un pendiente negativo (pagado de más) no es deuda', () => {
  const input = baseInput();
  input.tickets = [{ id: 30, date: '2026-10-03', number: 1, total: '10.00', pending: '-0.50' }];
  const profile = buildProfile(input);
  assert.equal(profile.tickets[0].pending, 0);
  assert.deepEqual(profile.pending, { total: 0, tickets: 0, lostTotal: 0, lostCount: 0 });
});

test('ficha de una clienta sin compras: sin estado, sin medias y listas vacías', () => {
  const profile = buildProfile({
    today: TODAY, cutoff: CUTOFF, client,
    summary: { tickets: 0, total: null, units: null, first_purchase: null, last_purchase: null, returned_amount: null, returned_units: null },
    years: [], sections: { mujer: null, hombre: null, unisex: null },
    groups: { brand: [], family: [], size: [], color: [] }, tickets: [], lines: []
  });
  assert.equal(profile.status, 'sin-compras');
  assert.deepEqual(profile.summary, {
    tickets: 0, total: 0, averageTicket: null, units: 0, firstPurchase: null, lastPurchase: null, returns: { amount: 0, units: 0 }
  });
  assert.deepEqual(profile.years, []);
  assert.deepEqual(profile.tickets, []);
});
