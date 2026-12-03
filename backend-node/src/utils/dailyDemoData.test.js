const test = require('node:test');
const assert = require('node:assert/strict');
const { dailyProcessDate, buildCatalog, buildDailySales, buildMissingEditions } = require('./dailyDemoData');

const NOW = new Date('2026-12-03T10:00:00Z');
const catalog = buildCatalog(
  [
    { id: 1, section: 'mujer', kind: 'product', unit_price: '129.00', unit_cost: '64.50' },
    { id: 2, section: 'hombre', kind: 'product', unit_price: '65.00', unit_cost: null },
    { id: 3, section: 'unisex', kind: 'product', unit_price: '25.00', unit_cost: '12.00' },
    { id: 4, section: 'mujer', kind: 'product', unit_price: null, unit_cost: null },
    { id: 5, section: 'unisex', kind: 'service', unit_price: '10.00', unit_cost: null },
    { id: 6, section: 'unisex', kind: 'discount', unit_price: null, unit_cost: null }
  ],
  [
    { product_id: 1, size: '38', color: 'Negro' },
    { product_id: 1, size: '40', color: 'Camel' },
    { product_id: 1, size: '40', color: null },
    { product_id: 2, size: 'M', color: 'Azul marino' },
    { product_id: 3, size: null, color: null }
  ]
);
const clients = [{ id: 11, tickets: 9 }, { id: 12, tickets: 2 }, { id: 13, tickets: 1 }];

// Every day from `from` to `to` (both included), as YYYY-MM-DD.
const days = (from, to) => {
  const list = [];
  for (let ms = Date.parse(`${from}T00:00:00Z`); ms <= Date.parse(`${to}T00:00:00Z`); ms += 86400000) list.push(new Date(ms).toISOString().slice(0, 10));
  return list;
};
const cents = (value) => Math.round(value * 100);
const sum = (rows, key) => rows.reduce((total, row) => total + cents(row[key]), 0);
const hour = (ticket) => Number(ticket.soldAt.slice(11, 13));
const isRegistered = (ticket) => ticket.clientId !== null || ticket.newClient !== undefined;
const generate = (date, extra = {}) => buildDailySales({ date, now: NOW, catalog, clients, lastTicketCode: 100, lastClientCode: 10486, ...extra });
const year = days('2026-01-01', '2026-11-30').map((date) => [date, generate(date)]);

test('The processed day is always today in Madrid, including UTC rollover and year change', () => {
  assert.equal(dailyProcessDate(new Date('2026-01-01T18:00:00Z')), '2026-01-01');
  assert.equal(dailyProcessDate(new Date('2026-01-01T06:00:00Z')), '2026-01-01');
  assert.equal(dailyProcessDate(new Date('2025-12-31T23:30:00Z')), '2026-01-01');
  assert.equal(dailyProcessDate(new Date('2026-07-01T06:00:00Z')), '2026-07-01');
});

test('the catalog keeps the garments with a price, their sizes and colours, the services and the loose discount', () => {
  assert.deepEqual(catalog.garments, [
    { productId: 1, section: 'mujer', unitPrice: 129, unitCost: 64.5, sizes: ['38', '40'], colors: ['Negro', 'Camel'] },
    { productId: 2, section: 'hombre', unitPrice: 65, unitCost: null, sizes: ['M'], colors: ['Azul marino'] },
    { productId: 3, section: 'unisex', unitPrice: 25, unitCost: 12, sizes: [null], colors: [null] }
  ]);
  assert.deepEqual(catalog.services, [{ productId: 5, unitPrice: 10 }]);
  assert.equal(catalog.discountProductId, 6);
});

test('daily generation is deterministic for the requested Madrid date and does not depend on the hour it runs', () => {
  const morning = generate('2026-10-20');
  assert.deepEqual(generate('2026-10-20', { now: new Date('2026-10-20T21:00:00Z') }), morning);
  assert.ok(morning.tickets.length > 0);
  assert.ok(morning.tickets.every((ticket) => ticket.soldAt.startsWith('2026-10-20 ')));
});

test('opening hours as in the seed: mornings and afternoons on weekdays, Saturday morning only, Sunday closed', () => {
  for (const [date, day] of year) {
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const fair = date === '2026-11-14' || date === '2026-11-15';
    if (weekday === 0 && !fair) assert.equal(day.tickets.length, 0, date);
    else assert.ok(day.tickets.length > 0, date);
    for (const ticket of day.tickets) {
      assert.ok((hour(ticket) >= 10 && hour(ticket) <= 13) || (hour(ticket) >= 17 && hour(ticket) <= 20), ticket.soldAt);
      if (weekday === 6 && !fair) assert.ok(hour(ticket) <= 13, `${ticket.soldAt} is a Saturday afternoon`);
    }
  }
  // The stock fair weekend opens on Saturday afternoon and on Sunday.
  assert.ok(generate('2026-11-14').tickets.some((ticket) => hour(ticket) >= 17));
  assert.ok(generate('2026-11-15').tickets.length > 0);
});

test('every ticket adds up: total = its lines, paid + pending = total, numbered after the last ticket of the year', () => {
  for (const [date, day] of year) {
    day.tickets.forEach((ticket, index) => {
      assert.equal(ticket.sourceYear, 2026);
      assert.equal(ticket.sourceCode, 101 + index, date);
      if (index > 0) assert.ok(ticket.soldAt >= day.tickets[index - 1].soldAt);
      assert.equal(cents(ticket.total), sum(ticket.lines, 'amount'), ticket.soldAt);
      assert.equal(sum(ticket.payments, 'amount') + cents(ticket.pending), cents(ticket.total), ticket.soldAt);
      assert.ok(ticket.pending >= 0);
      assert.deepEqual(ticket.lines.map((line) => line.sourceLine), ticket.lines.map((_, i) => i + 1));
      assert.deepEqual(ticket.payments.map((payment) => payment.sourceLine), ticket.payments.map((_, i) => i + 1));
      for (const payment of ticket.payments) {
        assert.equal(payment.paidOn, date);
        assert.ok([0, 1, 2, 3, 10, 101, 102, 105, 106].includes(payment.method), String(payment.method));
      }
      for (const line of ticket.lines) {
        assert.equal(cents(line.amount), Math.round(line.unitPrice * line.units * (100 - line.discountPct)), ticket.soldAt);
        assert.ok(line.unitPrice >= 0 && line.units !== 0 && line.discountPct >= 0 && line.discountPct <= 100);
        assert.ok(line.unitCost === null || line.unitCost >= 0);
      }
    });
  }
});

test('lines look like the seed: sizes and colours of the product, sale discounts, some lines without cost', () => {
  const lines = year.flatMap(([date, day]) => day.tickets.flatMap((ticket) => ticket.lines.map((line) => ({ ...line, date }))));
  const garments = lines.filter((line) => line.productId <= 3 && line.units > 0);
  for (const line of garments) {
    const product = catalog.garments.find((item) => item.productId === line.productId);
    assert.ok(product.sizes.includes(line.size));
    assert.ok(line.color === null || product.colors.includes(line.color));
    if (line.productId === 2) assert.equal(line.unitCost, null);   // a product that never had a cost keeps none
  }
  assert.ok(garments.some((line) => line.productId === 1 && line.unitCost === null), 'about 3 % of lines without cost');
  assert.ok(garments.filter((line) => line.date.slice(5, 7) === '07').some((line) => line.discountPct >= 20), 'summer sales discount');
  assert.ok(garments.filter((line) => line.date.slice(5, 7) === '10').every((line) => [0, 10].includes(line.discountPct)));
  assert.ok(lines.some((line) => line.productId === 5), 'a repair now and then');
  assert.ok(lines.some((line) => line.productId === 6 && line.units === -1), 'a loose ticket discount now and then');
});

test('payments: card, cash, Bizum, cheques, vouchers, split and deposits that stay pending; about 60 % registered', () => {
  const tickets = year.flatMap(([, day]) => day.tickets);
  const methods = new Set(tickets.flatMap((ticket) => ticket.payments.map((payment) => payment.method)));
  for (const method of [0, 1, 105, 10, 2, 3]) assert.ok(methods.has(method), `method ${method}`);
  const deposits = tickets.filter((ticket) => ticket.payments.some((payment) => payment.method === 3));
  assert.ok(deposits.every((ticket) => ticket.pending > 0 && isRegistered(ticket)));
  assert.ok(tickets.filter((ticket) => !deposits.includes(ticket)).every((ticket) => ticket.pending === 0));
  const registered = tickets.filter(isRegistered).length / tickets.length;
  assert.ok(registered > 0.5 && registered < 0.7, String(registered));
  assert.ok(tickets.every((ticket) => ticket.clientId === null || clients.some((client) => client.id === ticket.clientId)));
});

test('now and then a new client comes in: invented name and town, next code, and she buys that day', () => {
  const created = year.filter(([, day]) => day.newClients.length);
  assert.ok(created.length > 10 && created.length < 120, String(created.length));
  for (const [, day] of created) {
    day.newClients.forEach((client, index) => {
      assert.equal(client.sourceCode, 10487 + index);
      assert.match(client.name, /^\S+ \S+ \S+$/);
      assert.ok(day.tickets.some((ticket) => ticket.newClient === index));
    });
  }
  // With nobody active yet, every registered ticket is a new client.
  const fresh = generate('2026-10-20', { clients: [] });
  assert.ok(fresh.tickets.every((ticket) => ticket.clientId === null));
  assert.ok(fresh.newClients.length > 0);
});

test('returns: a garment sold in the last days comes back in a ticket of its own, in the morning, with its refund', () => {
  const recentLines = Array.from({ length: 300 }, (_, i) => ({
    id: i + 1, client_id: i % 2 ? 11 : null, product_id: 1, size: '38', color: 'Negro', unit_price: '129.00', discount_pct: i % 3 ? '0.00' : '20.00', unit_cost: '64.50'
  }));
  const returns = days('2026-03-02', '2026-03-31')
    .flatMap((date) => generate(date, { recentLines }).tickets.filter((ticket) => ticket.isReturn));
  assert.ok(returns.length > 0);
  for (const ticket of returns) {
    assert.ok(hour(ticket) <= 13);
    assert.equal(ticket.lines.length, 1);
    const [line] = ticket.lines;
    assert.deepEqual([line.units, line.productId, line.size, line.color, line.unitCost], [-1, 1, '38', 'Negro', 64.5]);
    assert.ok(ticket.total < 0 && ticket.pending === 0);
    assert.equal(ticket.payments.length, 1);
    assert.ok([101, 102, 106].includes(ticket.payments[0].method));
    assert.equal(cents(ticket.payments[0].amount), cents(ticket.total));
    assert.ok(ticket.clientId === null || ticket.clientId === 11);
  }
});

test('deposits get their rest paid (method 4) on a later day, never in the first three days, and some never do', () => {
  const openDeposits = Array.from({ length: 40 }, (_, i) => ({ id: 500 + i, pending: '35.50', sold_at: '2026-03-01 11:00:00', last_payment_line: 1 }));
  const settled = new Map();
  for (const date of days('2026-03-02', '2026-06-28')) {
    const open = openDeposits.filter((row) => !settled.has(row.id));
    for (const settlement of generate(date, { openDeposits: open }).settlements) {
      assert.ok(date >= '2026-03-04', `settled on ${date}`);
      assert.deepEqual([settlement.method, settlement.amount, settlement.sourceLine, settlement.paidOn], [4, 35.5, 2, date]);
      settled.set(settlement.ticketId, date);
    }
  }
  assert.ok(settled.size > 20 && settled.size < 40, String(settled.size));
  // Closed day (Sunday): nobody comes in to pay.
  assert.deepEqual(generate('2026-03-08', { openDeposits }).settlements, []);
});

test('generation accepts today and rejects future and invalid dates or an empty catalog', () => {
  const common = { now: new Date('2026-10-22T21:00:00Z'), catalog, clients };
  assert.ok(buildDailySales({ ...common, date: '2026-10-22' }).tickets.length > 0);
  assert.throws(() => buildDailySales({ ...common, date: '2026-10-23' }), /must not be in the future/);
  assert.throws(() => buildDailySales({ ...common, date: '2026-02-31' }), /valid date/);
  assert.throws(() => buildDailySales({ ...common, date: '2026-10-20', catalog: { garments: [], services: [] } }), /No existing/);
});

test('editions: adds the missing ones of this year and the next that have not started, skips manually moved types', () => {
  const types = [
    { id: 1, first_year: 2020, repeats: 1, start_day: 1, start_month: 3, end_day: 31, end_month: 8 },
    { id: 2, first_year: 2020, repeats: 1, start_day: 5, start_month: 12, end_day: 6, end_month: 1 },
    { id: 3, first_year: 2026, repeats: 0, start_day: 1, start_month: 5, end_day: 2, end_month: 5 },
    { id: 4, first_year: 2020, repeats: 1, start_day: 1, start_month: 3, end_day: 31, end_month: 8, last_year: 2026 }
  ];
  const rows = buildMissingEditions({
    types,
    existingPeriods: [
      { period_type_id: 1, start_date: '2026-03-05', end_date: '2026-08-31' },
      { period_type_id: 2, start_date: '2026-12-05', end_date: '2027-01-06' }
    ],
    date: '2026-10-20'
  });
  // Type 1 was moved by hand (5 March): left alone. Type 3 does not repeat. Type 4 ends in 2026 and its 2026 edition started.
  assert.deepEqual(rows, [[2, '2027-12-05', '2028-01-06', 0]]);
  assert.deepEqual(buildMissingEditions({ types: [types[1]], existingPeriods: [], date: '2026-10-20' }), [
    [2, '2026-12-05', '2027-01-06', 0],
    [2, '2027-12-05', '2028-01-06', 0]
  ]);
});
