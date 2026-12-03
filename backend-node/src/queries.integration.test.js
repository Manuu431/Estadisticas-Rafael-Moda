// Las consultas de los controladores contra el esquema nuevo (db/schema.sql) en un MySQL de verdad.
//
// Cómo no ensucia nada: abre UNA conexión a la BD de pruebas, empieza una transacción, mete unos datos
// inventados y al final hace ROLLBACK. Los controladores usan esa conexión en lugar del pool (se cambia en la
// caché de require antes de cargarlos), así que ven los datos de prueba y nadie más los ve.
//
// Necesita DB_TEST_NAME en .env (tiene que acabar en _test, para no tocar nunca la BD de la tienda).
// Sin ella, o sin MySQL, los tests se saltan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
const { openTestConnection } = require('./utils/testDb');

const DB_NAME = process.env.DB_TEST_NAME;
if (DB_NAME && !/_test$/.test(DB_NAME)) throw new Error('DB_TEST_NAME must end in _test');

let connection = null;
let skip = DB_NAME ? false : 'DB_TEST_NAME is not set';
let controllers;
const ids = {};

const call = (handler, query = {}) => new Promise((resolve, reject) => {
  const res = {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { resolve({ status: this.statusCode, body }); return this; }
  };
  Promise.resolve(handler({ query, params: {}, body: {} }, res, reject)).catch(reject);
});

const insert = async (sql, values) => (await connection.query(sql, values))[0].insertId;

before(async () => {
  if (skip) return;
  const opened = await openTestConnection(DB_NAME);
  if (opened.skip) {
    skip = opened.skip;
    return;
  }
  connection = opened.connection;
  await connection.beginTransaction();
  const fakePool = { query: (...args) => connection.query(...args) };
  const dbPath = require.resolve('./config/db');
  require.cache[dbPath] = { id: dbPath, filename: dbPath, loaded: true, exports: fakePool };
  controllers = {
    sales: require('./controllers/salesController'),
    statistics: require('./controllers/statisticsController'),
    crud: require('./controllers/crudController'),
    clients: require('./controllers/clientsController'),
    periods: require('./controllers/periodController')
  };

  // Datos inventados en marzo de 1990: los datos de ejemplo empiezan en 2020, así que no se mezclan con nada.
  // Hay un caso de cada tipo de línea que trae la caja: prenda con y sin coste, sin talla ni color,
  // arreglo (servicio), devolución sola en su ticket, cobro de un apartado, descuento sin repartir y una prenda unisex.
  const brandA = await insert("INSERT INTO brands (name) VALUES ('ZZ35 Marca A')");
  const brandB = await insert("INSERT INTO brands (name) VALUES ('ZZ35 Marca B')");
  const family = async (name, kind) => insert('INSERT INTO families (name, kind, category) VALUES (?, ?, ?)', [name, kind, kind === 'product' ? 'ZZ35 Grupo' : null]);
  ids.dresses = await family('ZZ35 Vestidos', 'product');
  ids.scarves = await family('ZZ35 Bufandas', 'product');
  ids.service = await family('ZZ35 Arreglo', 'service');
  ids.payment = await family('ZZ35 Cobro', 'payment');
  ids.discount = await family('ZZ35 Descuento', 'discount');
  const product = async (code, name, brand, fam, section) => insert(
    'INSERT INTO products (source_code, name, brand_id, family_id, section) VALUES (?, ?, ?, ?, ?)', [code, name, brand, fam, section]
  );
  const dress = await product('ZZ35-1', 'ZZ35 Vestido', brandA, ids.dresses, 'mujer');
  ids.dress = dress;
  const trousers = await product('ZZ35-2', 'ZZ35 Pantalón', brandB, ids.dresses, 'hombre');
  const scarf = await product('ZZ35-3', 'ZZ35 Bufanda', brandA, ids.scarves, 'unisex');
  const repair = await product(null, 'ZZ35 Arreglo', brandB, ids.service, 'unisex');
  const payment = await product(null, 'ZZ35 Cobro', brandB, ids.payment, 'unisex');
  const discount = await product(null, 'ZZ35 Descuento', brandB, ids.discount, 'unisex');
  const ticket = async (code, soldAt, total) => insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, total) VALUES (1990, ?, ?, ?)', [code, soldAt, total]
  );
  const line = async (ticketId, n, productId, size, color, units, price, amount, cost) => insert(
    'INSERT INTO sale_lines (ticket_id, source_line, product_id, size, color, units, unit_price, amount, unit_cost) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [ticketId, n, productId, size, color, units, price, amount, cost]
  );
  // Ticket 1: vestido con coste (beneficio 30) y dos pantalones SIN coste, sin talla ni color.
  const t1 = await ticket(1, '1990-03-10 10:00:00', 110);
  await line(t1, 1, dress, 'M', 'ZZ35 Rojo', 1, 50, 50, 20);
  await line(t1, 2, trousers, null, null, 2, 30, 60, null);
  // Ticket 2: otro vestido (beneficio 25) y un arreglo (servicio, sin coste).
  const t2 = await ticket(2, '1990-03-11 11:00:00', 55);
  await line(t2, 1, dress, 'M', 'ZZ35 Rojo', 1, 50, 45, 20);
  await line(t2, 2, repair, null, null, 1, 10, 10, null);
  // Ticket 3: solo una devolución, la del vestido del ticket 1 (beneficio −30).
  const t3 = await ticket(3, '1990-03-12 12:00:00', -50);
  await line(t3, 1, dress, 'M', 'ZZ35 Rojo', -1, 50, -50, 20);
  // Ticket 4: solo el cobro de un apartado (no es venta).
  const t4 = await ticket(4, '1990-03-12 13:00:00', 100);
  await line(t4, 1, payment, null, null, 1, 100, 100, null);
  // Ticket 5: un descuento que no se pudo repartir (cantidad −1, pero NO es una devolución).
  const t5 = await ticket(5, '1990-03-13 10:00:00', -5);
  await line(t5, 1, discount, null, null, -1, 5, -5, null);
  // Ticket 6: una bufanda unisex con coste (beneficio 12).
  const t6 = await ticket(6, '1990-03-13 11:00:00', 20);
  await line(t6, 1, scarf, 'S', 'ZZ35 Azul', 1, 20, 20, 8);

  // Clientes (3.3), en ABRIL de 1990 para no mover ninguna cifra de marzo. Nombres, ciudades y provincias inventados.
  const client = async (code, name, city, province) => insert(
    "INSERT INTO clients (source_code, name, postal_code, city, province) VALUES (?, ?, '00000', ?, ?)", [code, name, city, province]
  );
  const ana = await client(990001, 'ZZ33 Ana', 'ZZ33 Oliva', 'ZZ33 Valencia');
  const bea = await client(990002, 'ZZ33 Bea', 'ZZ33 Pego', 'ZZ33 Alicante');
  await client(990003, 'ZZ33 Carla', 'ZZ33 Gandia', 'ZZ33 Valencia');
  const dora = await client(990004, 'ZZ33 Dora', 'ZZ33 Oliva', 'ZZ33 Valencia');
  const clientTicket = async (code, soldAt, total, clientId) => insert(
    'INSERT INTO tickets (source_year, source_code, sold_at, total, client_id) VALUES (1990, ?, ?, ?, ?)', [code, soldAt, total, clientId]
  );
  // Ana: un vestido (50), dos pantalones + arreglo (70), la devolución del vestido (−50) y un cobro (100, no es venta).
  await line(await clientTicket(101, '1990-04-02 10:00:00', 50, ana), 1, dress, 'M', 'ZZ35 Rojo', 1, 50, 50, 20);
  const t102 = await clientTicket(102, '1990-04-05 12:00:00', 70, ana);
  await line(t102, 1, trousers, 'L', null, 2, 30, 60, null);
  await line(t102, 2, repair, null, null, 1, 10, 10, null);
  await line(await clientTicket(103, '1990-04-06 10:00:00', -50, ana), 1, dress, 'M', 'ZZ35 Rojo', -1, 50, -50, 20);
  await line(await clientTicket(104, '1990-04-07 10:00:00', 100, ana), 1, payment, null, null, 1, 100, 100, null);
  // Bea: una bufanda (20).
  await line(await clientTicket(105, '1990-04-03 10:00:00', 20, bea), 1, scarf, 'S', 'ZZ35 Azul', 1, 20, 20, 8);
  // Carla no ha comprado nada. Dora solo tiene un cobro (no es una compra).
  await line(await clientTicket(106, '1990-04-03 11:00:00', 30, dora), 1, payment, null, null, 1, 30, 30, null);
  // Cliente contado (anónimo): un vestido (45), un descuento suelto (−5) y una bufanda (30).
  await line(await clientTicket(107, '1990-04-04 10:00:00', 45, null), 1, dress, 'M', 'ZZ35 Rojo', 1, 50, 45, 20);
  await line(await clientTicket(108, '1990-04-04 10:05:00', -5, null), 1, discount, null, null, -1, 5, -5, null);
  await line(await clientTicket(109, '1990-04-08 10:00:00', 30, null), 1, scarf, 'S', 'ZZ35 Azul', 1, 30, 30, 8);

  const type = await insert(
    "INSERT INTO period_types (kind, name, start_day, start_month, end_day, end_month, first_year, repeats) VALUES ('campaign', 'ZZ35 Rebajas', 1, 3, 31, 3, 1990, 0)"
  );
  await insert("INSERT INTO periods (period_type_id, start_date, end_date, expenses) VALUES (?, '1990-03-01', '1990-03-31', 5)", [type]);
});

after(async () => {
  if (!connection) return;
  await connection.rollback();
  await connection.end();
});

const MARCH = { from: '1990-03-01', to: '1990-03-31' };
const MARCH_SALES = { sale_date_min: '1990-03-01', sale_date_max: '1990-03-31' };
const RANGE = { ...MARCH, comparedFrom: '1989-03-01', comparedTo: '1989-03-31' };

// Las cifras que se esperan, calculadas a mano con los datos de arriba:
// Ventas (product + service + discount, sin el cobro): 50 + 60 + 45 + 10 − 50 − 5 + 20 = 130.
const TOTAL = 130;
// Prendas vendidas (solo product y units > 0): 1 vestido + 2 pantalones + 1 vestido + 1 bufanda. La devolución no resta aquí.
const UNITS = 5;
// Beneficio = solo líneas con coste: 30 + 25 − 30 + 12. Las líneas sin coste no restan nada ni se inventan.
const PROFIT = 37;
// Coste de las líneas que lo tienen: 20 + 20 − 20 + 8.
const COST = 28;
// Tickets con alguna venta de verdad (prenda o arreglo): 1, 2 y 6. No cuentan el de solo devolución,
// el de solo cobro ni el de solo descuento.
const TICKETS = 3;

test('opciones de Ventas: el color sale de las líneas (ya no está en products) y sin tallas ni colores vacíos', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.sales.getOptions);
  assert.equal(status, 200);
  assert.ok(body.colors.includes('ZZ35 Rojo'));
  assert.ok(body.sizes.includes('M'));
  assert.ok(!body.sizes.includes(null) && !body.colors.includes(null));
});

test('lista de Ventas: enseña todas las líneas, pero el resumen no suma el cobro ni cuenta devoluciones como prendas', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.sales.listSales, { ...MARCH_SALES, limit: '50' });
  assert.equal(status, 200);
  assert.equal(body.rows.length, 8);
  // Margen: prendas 50 + 60 + 45 − 50 + 20 = 125, con coste 65 → cobertura 52 % (< 70 %): sin porcentaje, como /summary.
  assert.deepEqual(body.summary, {
    lines: 8, units: UNITS, amount: TOTAL, profit: PROFIT,
    margin: { coverage: 0.52, margin: null, profit: PROFIT, hasEnoughCost: false }
  });
  // El total del día 12 es la devolución sola: el cobro de 100 € del mismo día no es venta.
  assert.equal(body.days['1990-03-12'], -50);
  const line = body.rows.find((row) => row.color === 'ZZ35 Rojo');
  for (const column of ['kind', 'is_return', 'client_id', 'discount_pct', 'amount']) assert.ok(Object.hasOwn(line, column), column);
  // Una línea sin coste tiene el beneficio vacío (NULL), no 0: no sabemos cuánto se ganó.
  const noCost = body.rows.find((row) => row.product === 'ZZ35 Pantalón');
  assert.equal(noCost.profit, null);
  assert.equal(noCost.cost, null);
});

test('lista de Ventas: se puede filtrar por kind e is_return, y el descuento (−1) no cuenta como devolución', async (t) => {
  if (skip) return t.skip(skip);
  const products = await call(controllers.sales.listSales, { ...MARCH_SALES, kind: 'product', limit: '50' });
  assert.equal(products.body.rows.length, 5);
  const returns = await call(controllers.sales.listSales, { ...MARCH_SALES, is_return: '1', limit: '50' });
  assert.equal(returns.body.rows.length, 1);
  assert.equal(Number(returns.body.rows[0].amount), -50);
  // Si se pide solo el cobro, la línea se ve pero no suma venta.
  const payments = await call(controllers.sales.listSales, { ...MARCH_SALES, kind: 'payment', limit: '50' });
  assert.equal(payments.body.rows.length, 1);
  assert.deepEqual(payments.body.summary, {
    lines: 1, units: 0, amount: 0, profit: 0,
    margin: { coverage: null, margin: null, profit: 0, hasEnoughCost: false }
  });
});

test('lista de Ventas: el margen del resumen sigue los mismos filtros que la lista (marca, búsqueda, beneficio, sección)', async (t) => {
  if (skip) return t.skip(skip);
  const margin = async (filters) => (await call(controllers.sales.listSales, { ...MARCH_SALES, ...filters })).body.summary.margin;
  // Marca A: vestido 50 + 45 − 50 y bufanda 20 = 65, todo con coste; beneficio 30 + 25 − 30 + 12 = 37 → 37 / 65.
  assert.deepEqual(await margin({ brand: 'ZZ35 Marca A' }), { coverage: 1, margin: 0.5692, profit: 37, hasEnoughCost: true });
  // Buscar «Pantal»: solo los dos pantalones sin coste → cobertura 0, ni margen ni beneficio inventados.
  assert.deepEqual(await margin({ search: 'Pantal' }), { coverage: 0, margin: null, profit: 0, hasEnoughCost: false });
  // Beneficio ≥ 1: las líneas sin coste (beneficio NULL) y la devolución quedan fuera → 50 + 45 + 20 = 115, beneficio 67.
  assert.deepEqual(await margin({ profit_min: '1' }), { coverage: 1, margin: 0.5826, profit: 67, hasEnoughCost: true });
  // Hombre: los pantalones (60, sin coste) y nada más → cobertura 0.
  assert.deepEqual(await margin({ section: 'hombre' }), { coverage: 0, margin: null, profit: 0, hasEnoughCost: false });
});

test('resumen: total sin cobros, prendas sin devoluciones, devoluciones aparte y reparto por las tres secciones', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.statistics.getSummary, RANGE);
  assert.equal(status, 200);
  const { lastSale, ...summary } = body.summary;
  assert.deepEqual(summary, {
    total: TOTAL,
    units: UNITS,
    tickets: TICKETS,
    mujer: 45,
    hombre: 60,
    unisex: 25,
    profit: PROFIT,
    returns: { amount: 50, units: 1 },
    // Prendas: 50 + 60 + 45 − 50 + 20 = 125; con coste: 50 + 45 − 50 + 20 = 65 → 52 %, por debajo del 70 %.
    margin: { coverage: 0.52, margin: null, profit: PROFIT, hasEnoughCost: false }
  });
  assert.equal(summary.mujer + summary.hombre + summary.unisex, summary.total);
  // La última venta no es el cobro de las 13:00 del día 12 sino la bufanda del 13.
  assert.equal(lastSale, '1990-03-13 11:00:00');
  assert.equal(body.compared.total, 0);
  assert.deepEqual(body.compared.returns, { amount: 0, units: 0 });
  assert.equal(body.compared.lastSale, null);
});

test('resumen por sección: mujer lleva su devolución aparte y unisex ya no da 400', async (t) => {
  if (skip) return t.skip(skip);
  const mujer = await call(controllers.statistics.getSummary, { ...RANGE, section: 'mujer' });
  assert.equal(mujer.status, 200);
  assert.equal(mujer.body.summary.total, 45);
  assert.equal(mujer.body.summary.units, 2);
  assert.equal(mujer.body.summary.tickets, 2);
  assert.equal(mujer.body.summary.profit, 25);
  assert.deepEqual(mujer.body.summary.returns, { amount: 50, units: 1 });
  // Mujer: prendas 50 + 45 − 50 = 45, todas con coste → 100 %; margen = 25 / 45 = 0,5556.
  assert.deepEqual(mujer.body.summary.margin, { coverage: 1, margin: 0.5556, profit: 25, hasEnoughCost: true });

  const unisex = await call(controllers.statistics.getSummary, { ...RANGE, section: 'unisex' });
  assert.equal(unisex.status, 200);
  // Arreglo 10 + descuento −5 + bufanda 20. El cobro, aunque es unisex, no entra.
  assert.equal(unisex.body.summary.total, 25);
  assert.equal(unisex.body.summary.units, 1);
  assert.equal(unisex.body.summary.tickets, 2);
  assert.equal(unisex.body.summary.profit, 12);

  const unknown = await call(controllers.statistics.getSummary, { ...RANGE, section: 'niños' });
  assert.equal(unknown.status, 400);
});

test('ventas por día: sin el cobro (el día 12 solo tiene la devolución)', async (t) => {
  if (skip) return t.skip(skip);
  const { body } = await call(controllers.statistics.getDaily, RANGE);
  assert.deepEqual(body.days, [
    { date: '1990-03-10', total: 110 },
    { date: '1990-03-11', total: 55 },
    { date: '1990-03-12', total: -50 },
    { date: '1990-03-13', total: 15 }
  ]);
  assert.deepEqual(body.comparedDays, []);
});

test('ranking de marcas: solo prendas, importe neto de devoluciones y prendas solo con units > 0', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.statistics.getBrands, MARCH);
  assert.equal(status, 200);
  // Marca A: vestidos 50 + 45 − 50 y bufanda 20 = 65, 3 prendas. Marca B: pantalones 60, 2 prendas.
  // El arreglo, el cobro y el descuento son de la marca B, pero no son prendas: no cuentan.
  assert.deepEqual(body, {
    ranking: [
      { name: 'ZZ35 Marca A', total: 65, units: 3 },
      { name: 'ZZ35 Marca B', total: 60, units: 2 }
    ],
    total: 125
  });
});

test('comparativa: desgloses de prenda sin cobros ni servicios, «Sin talla» y «Sin color» como categoría propia', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.statistics.getCompare, { aFrom: MARCH.from, aTo: MARCH.to, bFrom: '1989-03-01', bTo: '1989-03-31' });
  assert.equal(status, 200);
  const { lastSale, ...summaryA } = body.a.summary;
  assert.equal(lastSale, '1990-03-13 11:00:00');
  assert.equal(summaryA.total, TOTAL);
  assert.equal(summaryA.units, UNITS);
  assert.deepEqual(summaryA.returns, { amount: 50, units: 1 });
  const rows = (list) => list.map(({ name, a }) => [name, a]);
  assert.deepEqual(rows(body.breakdown.brand), [['ZZ35 Marca A', 65], ['ZZ35 Marca B', 60]]);
  assert.deepEqual(rows(body.breakdown.family), [['ZZ35 Vestidos', 105], ['ZZ35 Bufandas', 20]]);
  // La sección reparte el total entero (con arreglo y descuento en unisex), así que suma lo mismo que el resumen.
  assert.deepEqual(rows(body.breakdown.section), [['hombre', 60], ['mujer', 45], ['unisex', 25]]);
  // Talla y color: lo que salió por la puerta (units > 0). La devolución del vestido M no resta.
  assert.deepEqual(rows(body.breakdown.size), [['M', 95], ['Sin talla', 60], ['S', 20]]);
  assert.deepEqual(rows(body.breakdown.color), [['ZZ35 Rojo', 95], ['Sin color', 60], ['ZZ35 Azul', 20]]);
});

test('gastos: ingresos sin el cobro; coste y beneficio solo de las líneas con coste', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.statistics.getExpenses, { by: 'month', ...MARCH });
  assert.equal(status, 200);
  assert.deepEqual(body.totals, {
    amount: TOTAL, cost: COST, profit: PROFIT,
    margin: { coverage: 0.52, margin: null, profit: PROFIT, hasEnoughCost: false }
  });
  assert.deepEqual(body.rows, [{ key: '1990-03', amount: TOTAL, cost: COST, profit: PROFIT }]);
});

test('gastos: del 11 al 13 todas las prendas tienen coste (100 %) y sale el margen; un día sin ventas no da margen', async (t) => {
  if (skip) return t.skip(skip);
  const { body } = await call(controllers.statistics.getExpenses, { by: 'day', from: '1990-03-11', to: '1990-03-13' });
  // Prendas: 45 − 50 + 20 = 15, todas con coste. Beneficio 25 − 30 + 12 = 7 → margen 7 / 15 = 0,4667.
  assert.deepEqual(body.totals.margin, { coverage: 1, margin: 0.4667, profit: 7, hasEnoughCost: true });
  const empty = await call(controllers.statistics.getExpenses, { by: 'day', from: '1989-03-01', to: '1989-03-31' });
  assert.deepEqual(empty.body.totals.margin, { coverage: null, margin: null, profit: 0, hasEnoughCost: false });
});

test('catálogo: familias filtradas por kind (exacto) y productos sin la columna color', async (t) => {
  if (skip) return t.skip(skip);
  const families = await call(controllers.crud.getAll('families'), { kind: 'service', name: 'ZZ35' });
  assert.deepEqual(families.body.map((row) => row.name), ['ZZ35 Arreglo']);
  const products = await call(controllers.crud.getAll('products'), { source_code: 'ZZ35-1' });
  assert.equal(products.body.length, 1);
  assert.ok(!Object.hasOwn(products.body[0], 'color'));
});

test('clientes: la lista y las opciones funcionan con la tabla reducida (nombre, CP, ciudad, provincia)', async (t) => {
  if (skip) return t.skip(skip);
  assert.equal((await call(controllers.crud.getAll('clients'), { name: 'ZZ35' })).status, 200);
  const options = await call(controllers.clients.getOptions);
  assert.equal(options.status, 200);
  assert.equal(typeof options.body.total, 'number');
});

test('campañas: el beneficio de una edición sale de v_sales y el reparto de gastos por sección no cuenta el cobro', async (t) => {
  if (skip) return t.skip(skip);
  const all = await call(controllers.periods.listPeriods('campaign'), {});
  assert.equal(all.status, 200);
  const edition = all.body.find((row) => row.type_name === 'ZZ35 Rebajas');
  assert.equal(edition.profits, PROFIT);
  assert.equal(edition.balance, PROFIT - 5);

  // Mujer vendió 45 de 130: le tocan 5 × 45 / 130 = 1,73 € de gasto (con el cobro serían 45 / 230 = 0,98 €).
  const mujer = await call(controllers.periods.listPeriods('campaign'), { section: 'mujer' });
  const mujerEdition = mujer.body.find((row) => row.type_name === 'ZZ35 Rebajas');
  assert.equal(mujerEdition.profits, 25);
  assert.equal(mujerEdition.expenses, 1.73);

  const unisex = await call(controllers.periods.listPeriods('campaign'), { section: 'unisex' });
  assert.equal(unisex.status, 200);
  assert.equal(unisex.body.find((row) => row.type_name === 'ZZ35 Rebajas').profits, 12);
});

// Compras por cliente (3.3). Ana: tickets 101 y 102 (el de solo devolución y el de solo cobro no son compras);
// total 50 + 70 − 50 = 70 (sin el cobro); última compra el 5 (la devolución del 6 no es una compra); media 70 / 2 = 35.
test('compras por cliente: tickets, total neto sin cobros, última compra y ticket medio; quien no compró sale con 0', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.clients.getPurchases, { name: 'ZZ33' });
  assert.equal(status, 200);
  const rest = { postal_code: '00000' };
  const occasional = { status: 'ocasional', longAgo: false };
  const none = { status: 'sin-compras', longAgo: false };
  assert.deepEqual(body.map(({ id: _id, ...row }) => row), [
    { name: 'ZZ33 Ana', ...rest, city: 'ZZ33 Oliva', province: 'ZZ33 Valencia', tickets: 2, total: 70, firstPurchase: '1990-04-02', lastPurchase: '1990-04-05', averageTicket: 35, ...occasional },
    { name: 'ZZ33 Bea', ...rest, city: 'ZZ33 Pego', province: 'ZZ33 Alicante', tickets: 1, total: 20, firstPurchase: '1990-04-03', lastPurchase: '1990-04-03', averageTicket: 20, ...occasional },
    { name: 'ZZ33 Carla', ...rest, city: 'ZZ33 Gandia', province: 'ZZ33 Valencia', tickets: 0, total: 0, firstPurchase: null, lastPurchase: null, averageTicket: null, ...none },
    // Dora solo tiene un cobro: no es una compra, así que sale igual que quien no compró nada.
    { name: 'ZZ33 Dora', ...rest, city: 'ZZ33 Oliva', province: 'ZZ33 Valencia', tickets: 0, total: 0, firstPurchase: null, lastPurchase: null, averageTicket: null, ...none }
  ]);
  // Ni source_code ni ninguna otra columna que no se haya pedido.
  assert.deepEqual(Object.keys(body[0]), ['id', 'name', 'postal_code', 'city', 'province', 'tickets', 'total', 'firstPurchase', 'lastPurchase', 'averageTicket', 'status', 'longAgo']);
});

test('compras por cliente: los filtros de provincia y ciudad de la lista siguen funcionando, también juntos', async (t) => {
  if (skip) return t.skip(skip);
  const alicante = await call(controllers.clients.getPurchases, { province: 'ZZ33 Alicante' });
  assert.deepEqual(alicante.body.map((row) => row.name), ['ZZ33 Bea']);
  const oliva = await call(controllers.clients.getPurchases, { province: 'ZZ33 Valencia', city: 'ZZ33 Oliva' });
  assert.deepEqual(oliva.body.map((row) => row.name), ['ZZ33 Ana', 'ZZ33 Dora']);
  // Un intento de inyección en el filtro es solo un texto que no coincide con ninguna provincia.
  const evil = await call(controllers.clients.getPurchases, { province: "ZZ33 Alicante' OR '1'='1" });
  assert.deepEqual(evil.body, []);
});

// Abril: registrados = Ana 70 + Bea 20 = 90 en 3 tickets (el cobro de Dora no cuenta);
// anónimos = 45 − 5 + 30 = 70 en 2 tickets (el descuento suelto no es un ticket de compra).
// Porcentaje anónimo: 70 / 160 = 0,4375 del importe y 2 / 5 = 0,4 de los tickets.
test('registrado frente a anónimo: importes y tickets de cada grupo sin cobros y el porcentaje anónimo', async (t) => {
  if (skip) return t.skip(skip);
  const { status, body } = await call(controllers.statistics.getClients, { from: '1990-04-01', to: '1990-04-30' });
  assert.equal(status, 200);
  assert.deepEqual(body, {
    registered: { amount: 90, tickets: 3 },
    anonymous: { amount: 70, tickets: 2 },
    anonymousShare: { amount: 0.4375, tickets: 0.4 }
  });
  // Marzo es todo de cliente contado: 100 % anónimo, con el mismo total y tickets que el resumen.
  const march = await call(controllers.statistics.getClients, MARCH);
  assert.deepEqual(march.body, {
    registered: { amount: 0, tickets: 0 },
    anonymous: { amount: TOTAL, tickets: TICKETS },
    anonymousShare: { amount: 1, tickets: 1 }
  });
});

test('registrado frente a anónimo: un día con solo una devolución da porcentajes null; sin ventas, todo a 0', async (t) => {
  if (skip) return t.skip(skip);
  const returnDay = await call(controllers.statistics.getClients, { from: '1990-04-06', to: '1990-04-06' });
  assert.deepEqual(returnDay.body, {
    registered: { amount: -50, tickets: 0 },
    anonymous: { amount: 0, tickets: 0 },
    anonymousShare: { amount: null, tickets: null }
  });
  const empty = await call(controllers.statistics.getClients, { from: '1989-04-01', to: '1989-04-30' });
  assert.deepEqual(empty.body.anonymousShare, { amount: null, tickets: null });
});

test('registrado frente a anónimo: valida fechas y sección como el resto de /api/statistics', async (t) => {
  if (skip) return t.skip(skip);
  assert.equal((await call(controllers.statistics.getClients, { from: '1990-04-01' })).status, 400);
  assert.equal((await call(controllers.statistics.getClients, { from: "1990-04-01' OR 1=1", to: '1990-04-30' })).status, 400);
  assert.equal((await call(controllers.statistics.getClients, { from: '1990-04-01', to: '1990-04-30', section: 'niños' })).status, 400);
  // Con sección: abril, hombre = los pantalones de Ana (60), registrados.
  const hombre = await call(controllers.statistics.getClients, { from: '1990-04-01', to: '1990-04-30', section: 'hombre' });
  assert.deepEqual(hombre.body.registered, { amount: 60, tickets: 1 });
  assert.deepEqual(hombre.body.anonymous, { amount: 0, tickets: 0 });
});

// F10 · Mañana y tarde. Va el ÚLTIMO porque mete datos propios en junio de 1990 (lunes 4 y sábado 9), lejos de las cifras
// de marzo y abril de los tests de arriba. Corte a las 15:30: 15:29:59 es mañana y 15:30:00 ya es tarde.
test('franja: el corte de las 15:30 en resumen, Ventas, Gastos y la comparación de mañanas y tardes de lunes a viernes', async (t) => {
  if (skip) return t.skip(skip);
  const ticket = async (code, soldAt, amount) => {
    const id = await insert('INSERT INTO tickets (source_year, source_code, sold_at, total) VALUES (1990, ?, ?, ?)', [code, soldAt, amount]);
    await insert(
      "INSERT INTO sale_lines (ticket_id, source_line, product_id, size, color, units, unit_price, amount, unit_cost) VALUES (?, 1, ?, 'M', 'ZZ35 Rojo', 1, ?, ?, NULL)",
      [id, ids.dress, amount, amount]
    );
  };
  await ticket(9001, '1990-06-04 15:29:59', 10);
  await ticket(9002, '1990-06-04 15:30:00', 20);
  await ticket(9003, '1990-06-09 17:00:00', 40);
  const JUNE = { from: '1990-06-01', to: '1990-06-30', comparedFrom: '1989-06-01', comparedTo: '1989-06-30' };

  const all = await call(controllers.statistics.getSummary, JUNE);
  const morning = await call(controllers.statistics.getSummary, { ...JUNE, dayPart: 'morning' });
  const afternoon = await call(controllers.statistics.getSummary, { ...JUNE, dayPart: 'afternoon' });
  assert.equal(all.body.summary.total, 70);
  assert.equal(morning.body.summary.total, 10);
  // La venta del sábado por la tarde (feria) es una venta de verdad: el filtro la cuenta.
  assert.equal(afternoon.body.summary.total, 60);
  assert.equal(morning.body.summary.total + afternoon.body.summary.total, all.body.summary.total);

  const days = await call(controllers.statistics.getDaily, { ...JUNE, dayPart: 'afternoon' });
  assert.deepEqual(days.body.days.map((day) => day.total), [20, 40]);
  const brands = await call(controllers.statistics.getBrands, { from: '1990-06-01', to: '1990-06-30', dayPart: 'morning' });
  assert.equal(brands.body.total, 10);

  const list = await call(controllers.sales.listSales, { sale_date_min: '1990-06-01', sale_date_max: '1990-06-30', dayPart: 'afternoon' });
  assert.equal(list.status, 200);
  assert.equal(list.body.summary.lines, 2);
  assert.equal(list.body.summary.amount, 60);

  const expenses = await call(controllers.statistics.getExpenses, { by: 'month', from: '1990-06-01', to: '1990-06-30', dayPart: 'morning' });
  assert.equal(expenses.body.totals.amount, 10);

  // «Mañana y tarde»: mismo rango, A = mañanas, B = tardes, solo de lunes a viernes (el sábado por la tarde no cuenta).
  const compare = await call(controllers.statistics.getCompare, {
    aFrom: '1990-06-01', aTo: '1990-06-30', bFrom: '1990-06-01', bTo: '1990-06-30',
    aDayPart: 'morning', bDayPart: 'afternoon', weekdays: '1'
  });
  assert.equal(compare.status, 200);
  assert.equal(compare.body.a.summary.total, 10);
  assert.equal(compare.body.b.summary.total, 20);
  assert.deepEqual(compare.body.breakdown.brand, [{ name: 'ZZ35 Marca A', a: 10, b: 20 }]);

  assert.equal((await call(controllers.statistics.getSummary, { ...JUNE, dayPart: 'evening' })).status, 400);
  assert.equal((await call(controllers.sales.listSales, { dayPart: "morning' OR 1=1" })).status, 400);
});
