// Daily demo update (/api/internal/daily-demo-update): the invented data of one more day, with the same rules as the
// seed (db/generate_seed.js, RULES), so the days it adds look like the ones before. Everything here is pure: the
// controller reads what it needs from the database, passes it in and writes what comes out.
//
// One day brings:
//   - Sales tickets in the opening hours of the seed: mornings and afternoons on weekdays, Saturday morning only, Sunday
//     closed (except the stock fairs). Lines with size, colour, sale discount and a cost that can be NULL; a repair or a
//     loose ticket discount now and then.
//   - Registered (~60 %) and anonymous tickets. A registered ticket goes to a client who bought in the last year (weighted
//     by how often she came) or, now and then, to a new client with an invented name.
//   - Payments: card, cash, Bizum, campaign cheques, vouchers, split, and deposits (method 3) that leave the ticket pending.
//   - The rest (method 4) of older deposits, paid today, and returns of garments sold in the last 20 days, each in a
//     ticket of its own with its refund.
// The whole day is generated in the morning; v_sales and the HAS_HAPPENED rule hide each sale until its time comes.
// The same date always gives the same day (pseudo-random generator seeded with the date).
const { editionDates } = require('./dates');
const { RULES } = require('../../db/generate_seed');

const TIME_ZONE = 'Europe/Madrid';
// Chance that a registered ticket is a brand-new client (~40 a year, as many as the seed brings in).
const NEW_CLIENT_SHARE = 0.05;
// The seed returns 2.2 % of garments within 20 days: spread over those days, the chance per line and day.
const RETURN_WINDOW_DAYS = 20;
const RETURN_DAILY_CHANCE = 0.022 / RETURN_WINDOW_DAYS;
// Rest of a deposit: not before 3 days and about 1 in 40 per open day, so most are paid within four months and a few
// stay pending (the controller only looks at deposits of the last 120 days).
const SETTLE_AFTER_DAYS = 3;
const SETTLE_DAILY_CHANCE = 1 / 40;
const DEPOSIT_MIN_CENTS = 6000;
const DEPOSIT_SHARE = 0.06;

const datePartsInMadrid = (date) => Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date).filter((part) => part.type !== 'literal').map(({ type, value }) => [type, Number(value)])
);

const pad = (value) => String(value).padStart(2, '0');
const formatDate = ({ year, month, day }) => `${year}-${pad(month)}-${pad(day)}`;

const dailyProcessDate = (now = new Date()) => formatDate(datePartsInMadrid(now));

const seededRandom = (text) => {
  let state = [...text].reduce((value, char) => (Math.imul(value, 31) + char.charCodeAt(0)) | 0, 7);
  const rnd = () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min, max) => min + rnd() * (max - min);
  const intBetween = (min, max) => Math.floor(between(min, max + 1));
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const weighted = (items) => {
    const total = items.reduce((sum, item) => sum + item[1], 0);
    let mark = rnd() * total;
    for (const [value, weight] of items) {
      mark -= weight;
      if (mark <= 0) return value;
    }
    return items.at(-1)[0];
  };
  return { rnd, between, intBetween, pick, weighted };
};

const toMoney = (value) => (value === null || value === undefined ? null : Number(value));
const euros = (cents) => cents / 100 || 0;
const daysBetween = (from, to) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);

// What the shop sells, from the products and the variants (size, colour) already sold. A garment needs a price to be
// sold again; its cost is the one it had (NULL if it never had one: the cost is not invented).
const buildCatalog = (productRows, variantRows) => {
  const variants = new Map();
  for (const row of variantRows) {
    const entry = variants.get(Number(row.product_id)) ?? { sizes: [], colors: [] };
    if (!entry.sizes.includes(row.size)) entry.sizes.push(row.size);
    if (row.color !== null && !entry.colors.includes(row.color)) entry.colors.push(row.color);
    variants.set(Number(row.product_id), entry);
  }
  const garments = [];
  const services = [];
  let discountProductId = null;
  for (const row of productRows) {
    const id = Number(row.id);
    if (row.kind === 'discount') discountProductId ??= id;
    if (row.unit_price === null || row.unit_price === undefined) continue;
    if (row.kind === 'service') services.push({ productId: id, unitPrice: Number(row.unit_price) });
    if (row.kind !== 'product' || !variants.has(id)) continue;
    const { sizes, colors } = variants.get(id);
    garments.push({ productId: id, section: row.section, unitPrice: Number(row.unit_price), unitCost: toMoney(row.unit_cost), sizes, colors: colors.length ? colors : [null] });
  }
  return { garments, services, discountProductId };
};

const validateDate = (date, now) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const parsed = match && new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  const validDate = parsed && formatDate({ year: parsed.getUTCFullYear(), month: parsed.getUTCMonth() + 1, day: parsed.getUTCDate() }) === date;
  if (!validDate) throw new Error('The sales date must be a valid date in Europe/Madrid');
  if (date > dailyProcessDate(now)) throw new Error('The sales date must not be in the future in Europe/Madrid');
};

const fairDays = () => {
  const days = new Set();
  for (const [, year, month, day] of RULES.FAIRS) {
    days.add(formatDate({ year, month, day }));
    const sunday = new Date(Date.UTC(year, month - 1, day + 1));
    days.add(formatDate({ year: sunday.getUTCFullYear(), month: sunday.getUTCMonth() + 1, day: sunday.getUTCDate() }));
  }
  return days;
};

// [date, slots] → 'YYYY-MM-DD HH:MM:SS' inside one of the slots (hour, minute, length in minutes, weight).
const stampIn = (date, slots, random) => {
  const slot = random.weighted(slots.map((entry) => [entry, entry[3]]));
  const minutes = slot[1] + random.intBetween(0, slot[2] - 1);
  return `${date} ${pad(slot[0] + Math.floor(minutes / 60))}:${pad(minutes % 60)}:${pad(random.intBetween(0, 59))}`;
};

// The seed's payment styles, in cents. A deposit leaves the rest pending.
const payTicket = (totalCents, registered, random) => {
  if (registered && totalCents >= DEPOSIT_MIN_CENTS && random.rnd() < DEPOSIT_SHARE) {
    return [[3, Math.round(totalCents * random.between(0.2, 0.5))]];
  }
  const style = random.weighted(RULES.PAYMENT_STYLES);
  if (style === 'card') return [[1, totalCents]];
  if (style === 'cash') return [[0, totalCents]];
  if (style === 'bizum') return [[105, totalCents]];
  if (style === 'cheque') {
    const cheque = Math.min(totalCents, random.pick([1000, 2000]));
    return totalCents > cheque ? [[10, cheque], [1, totalCents - cheque]] : [[10, cheque]];
  }
  if (style === 'voucher') {
    const voucher = Math.min(totalCents, random.intBetween(1, 3) * 1000);
    return totalCents > voucher ? [[2, voucher], [0, totalCents - voucher]] : [[2, voucher]];
  }
  const card = Math.round(totalCents * random.between(0.3, 0.7));
  return [[1, card], [0, totalCents - card]];
};

const newClientFor = (random) => {
  const name = `${random.pick(RULES.FIRST_NAMES)} ${random.pick(RULES.SURNAMES)} ${random.pick(RULES.SURNAMES)}`;
  const [city, province, postalCode, , spellings] = random.weighted(RULES.TOWNS.map((town) => [town, town[3]]));
  const place = random.rnd();
  return {
    name,
    city: place < 0.03 ? null : (spellings.length && random.rnd() < 0.15 ? random.pick(spellings) : city),
    province: place < 0.03 ? null : province,
    postalCode: place < 0.06 ? null : postalCode
  };
};

// Inputs (all as the controller reads them):
//   catalog        buildCatalog(...)
//   clients        [{ id, tickets }] who bought in the last year, with how many tickets
//   recentLines    garment lines sold in the last 20 days: [{ id, client_id, product_id, size, color, unit_price, discount_pct, unit_cost }]
//   openDeposits   deposits still pending: [{ id, pending, sold_at, last_payment_line }]
//   lastTicketCode the highest ticket number of the year; lastClientCode the highest client code
// Output: { newClients, tickets, settlements }. A ticket carries clientId (or newClient, the index in newClients), its
// lines and payments already numbered, total and pending. Settlements are the rests paid today of older deposits.
const buildDailySales = ({ date, now = new Date(), catalog, clients = [], recentLines = [], openDeposits = [], lastTicketCode = 0, lastClientCode = 0 }) => {
  validateDate(date, now);
  if (!catalog?.garments?.length) throw new Error('No existing sale lines are available as demo templates');
  const empty = { newClients: [], tickets: [], settlements: [] };
  const [year, month, day] = date.split('-').map(Number);
  const local = new Date(year, month - 1, day);
  const weekday = local.getDay();
  const fair = fairDays().has(date);
  if (weekday === 0 && !fair) return empty;

  const random = seededRandom(date);
  const slots = weekday === 6 && !fair ? RULES.MORNING_SLOTS : [...RULES.MORNING_SLOTS, ...RULES.AFTERNOON_SLOTS];
  const onSale = fair || RULES.isSalePeriod(local);
  const target = RULES.DAILY_BASE * (RULES.YEAR_FACTOR[year] || 1.33) * RULES.MONTH_WEIGHT[month - 1] * RULES.DOW_WEIGHT[weekday]
    * (fair && weekday === 6 ? RULES.FAIR_SATURDAY : 1) * random.between(0.72, 1.3);
  const ticketCount = Math.max(1, Math.round(target / (RULES.AVG_TICKET * (onSale ? 0.87 : 1))));

  const bySection = { mujer: [], hombre: [], unisex: [] };
  for (const garment of catalog.garments) bySection[garment.section]?.push(garment);
  const pickGarment = () => {
    const pool = bySection[random.weighted([['mujer', 70], ['hombre', 22], ['unisex', 8]])];
    return random.pick(pool.length ? pool : catalog.garments);
  };
  const active = clients.filter((client) => Number(client.tickets) > 0).map((client) => [Number(client.id), Number(client.tickets)]);
  const newClients = [];
  const pickClient = () => {
    if (random.rnd() >= RULES.REGISTERED_SHARE) return { clientId: null };
    if (!active.length || random.rnd() < NEW_CLIENT_SHARE) {
      newClients.push({ sourceCode: lastClientCode + newClients.length + 1, ...newClientFor(random) });
      return { clientId: null, newClient: newClients.length - 1 };
    }
    return { clientId: random.weighted(active) };
  };

  const drafts = [];
  for (let n = 0; n < ticketCount; n++) {
    const soldAt = stampIn(date, slots, random);
    const client = pickClient();
    const lines = [];
    const lineCount = random.weighted([[1, 60], [2, 28], [3, 9], [4, 3]]);
    for (let i = 0; i < lineCount; i++) {
      const garment = pickGarment();
      const units = random.weighted([[1, 90], [2, 9], [3, 1]]);
      const discountPct = onSale && random.rnd() < 0.65 ? random.pick([20, 25, 30, 35]) : (random.rnd() < 0.03 ? 10 : 0);
      const noCost = garment.unitCost === null || random.rnd() < 0.03;
      lines.push({
        productId: garment.productId,
        size: random.pick(garment.sizes),
        color: random.rnd() < 0.02 ? null : random.pick(garment.colors),
        units,
        unitPrice: garment.unitPrice,
        discountPct,
        cents: RULES.lineCents(garment.unitPrice, units, discountPct),
        unitCost: noCost ? null : garment.unitCost
      });
    }
    if (catalog.services.length && random.rnd() < 0.035) {
      const service = random.pick(catalog.services);
      lines.push({ productId: service.productId, size: null, color: null, units: 1, unitPrice: service.unitPrice, discountPct: 0, cents: RULES.lineCents(service.unitPrice, 1, 0), unitCost: null });
    }
    if (catalog.discountProductId && !onSale && lineCount >= 2 && random.rnd() < 0.02) {
      // A ticket discount that was not spread over the garments: a line of its own, negative.
      const garmentCents = lines.reduce((sum, line) => sum + line.cents, 0);
      const discount = Math.round(Math.max(3, (garmentCents / 100) * random.between(0.05, 0.1)) * 100) / 100;
      lines.push({ productId: catalog.discountProductId, size: null, color: null, units: -1, unitPrice: discount, discountPct: 0, cents: RULES.lineCents(discount, -1, 0), unitCost: null });
    }
    const totalCents = lines.reduce((sum, line) => sum + line.cents, 0);
    const registered = client.clientId !== null || client.newClient !== undefined;
    drafts.push({ soldAt, ...client, lines, payments: payTicket(totalCents, registered, random) });
  }

  // Returns: a garment sold in the last days comes back in the morning, in a ticket of its own, with its refund.
  const returnsRandom = seededRandom(`${date}:returns`);
  for (const row of recentLines) {
    if (returnsRandom.rnd() >= RETURN_DAILY_CHANCE) continue;
    const unitPrice = Number(row.unit_price);
    const discountPct = Number(row.discount_pct);
    const lineCents = RULES.lineCents(unitPrice, -1, discountPct);
    drafts.push({
      soldAt: stampIn(date, RULES.MORNING_SLOTS, returnsRandom),
      clientId: row.client_id === null ? null : Number(row.client_id),
      isReturn: true,
      lines: [{ productId: Number(row.product_id), size: row.size, color: row.color, units: -1, unitPrice, discountPct, cents: lineCents, unitCost: toMoney(row.unit_cost) }],
      payments: [[returnsRandom.weighted(RULES.REFUND_METHODS), lineCents]]
    });
  }

  // Cash-register numbering: by time, after the last ticket of the year; lines and payments numbered inside each ticket.
  drafts.sort((a, b) => (a.soldAt < b.soldAt ? -1 : a.soldAt > b.soldAt ? 1 : 0));
  const tickets = drafts.map((draft, index) => {
    const totalCents = draft.lines.reduce((sum, line) => sum + line.cents, 0);
    const paidCents = draft.payments.reduce((sum, [, cents]) => sum + cents, 0);
    return {
      sourceYear: year,
      sourceCode: lastTicketCode + index + 1,
      soldAt: draft.soldAt,
      clientId: draft.clientId,
      ...(draft.newClient !== undefined && { newClient: draft.newClient }),
      ...(draft.isReturn && { isReturn: true }),
      total: euros(totalCents),
      pending: euros(totalCents - paidCents),
      lines: draft.lines.map(({ cents, ...line }, i) => ({ sourceLine: i + 1, ...line, amount: euros(cents) })),
      payments: draft.payments.map(([method, cents], i) => ({ sourceLine: i + 1, paidOn: date, method, amount: euros(cents) }))
    };
  });

  // The rest of older deposits, paid today.
  const settleRandom = seededRandom(`${date}:settlements`);
  const settlements = [];
  for (const row of openDeposits) {
    const chance = settleRandom.rnd();
    if (daysBetween(String(row.sold_at).slice(0, 10), date) < SETTLE_AFTER_DAYS || chance >= SETTLE_DAILY_CHANCE) continue;
    settlements.push({ ticketId: Number(row.id), sourceLine: Number(row.last_payment_line) + 1, paidOn: date, method: 4, amount: Number(row.pending) });
  }

  return { newClients, tickets, settlements };
};

// Editions of this year and the next (as «Generar años pendientes» does) that are missing and have not started yet.
// A type whose stored dates differ from the ones it defines was moved by hand: left alone so it is not duplicated.
const buildMissingEditions = ({ types, existingPeriods, date }) => {
  const year = Number(date.slice(0, 4));
  const existingByTypeYear = new Set(existingPeriods.map((period) => `${period.period_type_id}-${String(period.start_date).slice(0, 4)}`));
  const manuallyMovedTypes = new Set();
  for (const period of existingPeriods) {
    const type = types.find((item) => Number(item.id) === Number(period.period_type_id));
    if (!type) continue;
    const periodYear = Number(String(period.start_date).slice(0, 4));
    const [expectedStart, expectedEnd] = editionDates(type, periodYear);
    if (String(period.start_date).slice(0, 10) !== expectedStart || String(period.end_date).slice(0, 10) !== expectedEnd) {
      manuallyMovedTypes.add(Number(type.id));
    }
  }
  const rows = [];
  for (const type of types) {
    if (!type.repeats || manuallyMovedTypes.has(Number(type.id))) continue;
    for (const target of [year, year + 1]) {
      if (target < Number(type.first_year) || (type.last_year && target > Number(type.last_year))) continue;
      if (existingByTypeYear.has(`${type.id}-${target}`)) continue;
      const [startDate, endDate] = editionDates(type, target);
      if (startDate <= date) continue;
      rows.push([type.id, startDate, endDate, 0]);
    }
  }
  return rows;
};

module.exports = { TIME_ZONE, datePartsInMadrid, dailyProcessDate, buildCatalog, buildDailySales, buildMissingEditions };
