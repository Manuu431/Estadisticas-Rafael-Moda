// Datos de ejemplo de la demo: todo inventado (nombres, ventas, pagos). `npm run seed` escribe db/seed.sql hasta hoy.
//
// Imita una caja de verdad para que cada pantalla tenga algo que enseñar:
//   - Tickets con su número por año, líneas con color y talla, descuentos por línea en rebajas y ferias.
//   - Prendas de mujer, hombre y unisex; arreglos (kind = service) y algún descuento suelto del ticket (kind = discount).
//   - Clientes registrados y anónimos. Cada cliente tiene una historia: cuándo llega, cuánto viene y si deja de venir,
//     para que salgan habituales, en riesgo, perdidas, nuevas, ocasionales y sin compras (utils/clientStatus.js).
//   - Pagos: tarjeta, efectivo, Bizum, cheques de campaña, vales, pagos a cuenta con el resto otro día y pendientes de cobro.
//   - Devoluciones en un ticket aparte, con su reembolso.
//   - Horario: mañanas y tardes entre semana, el sábado solo por la mañana y, en las ferias de stock, también el sábado por la
//     tarde y el domingo (Mañana y tarde, utils/dayPartRules.js).
//   - Algunas líneas sin coste, para que el margen se enseñe con su cobertura (utils/margin.js).
// Reglas que cumple siempre (db/generate_seed.test.js): total del ticket = suma de sus líneas; pagado + pendiente = total;
// nada después de ahora. Con el mismo «ahora» sale siempre lo mismo (generador pseudoaleatorio con semilla fija).
const fs = require('fs');
const path = require('path');

const OUT = path.join(__dirname, 'seed.sql');
const START = new Date(2020, 0, 1);
const ADMIN_EMAIL = 'admin@gmail.com';
const ADMIN_HASH = '$2b$10$3EK44uMLrzTOerbezmUfB.dTF5jnwXLck5fAi7od4KjiRr6jSUa16';
const CLIENT_COUNT = 486;
const DAILY_BASE = 810;
const AVG_TICKET = 150;
// Parte de los tickets que se hacen a una clienta registrada (el resto, «cliente contado»).
const REGISTERED_SHARE = 0.6;

const BRANDS = ['Escorpión', 'Kleymac', 'Lois', 'Massana', 'Naf Naf', 'Paz Torras', 'Pertegaz', 'Sinigual', 'Victorio & Lucchino', 'Sin marca'];
const BRAND_TIER = { 'Victorio & Lucchino': 1.45, Pertegaz: 1.3, Massana: 1.2, 'Paz Torras': 1.1, Escorpión: 1, Kleymac: 0.92, Lois: 0.85, 'Naf Naf': 0.8, Sinigual: 0.78 };
const BRANDS_BY_SECTION = {
  mujer: ['Paz Torras', 'Massana', 'Victorio & Lucchino', 'Sinigual', 'Naf Naf', 'Escorpión', 'Lois'],
  hombre: ['Lois', 'Kleymac', 'Pertegaz', 'Escorpión'],
  unisex: ['Lois', 'Escorpión', 'Kleymac', 'Naf Naf']
};
// Una marca sin coste en el programa hasta 2022: con ese filtro, el margen sale «sobre el X % de las ventas».
const NO_COST_BRAND = 'Sinigual';
const NO_COST_UNTIL = '2022-01-01';
// [nombre, grupo, tipo de línea]
const FAMILIES = [
  ['Vestidos', 'Vestidos', 'product'],
  ['Faldas', 'Faldas', 'product'],
  ['Blusas', 'Blusas y camisas', 'product'],
  ['Camisas', 'Blusas y camisas', 'product'],
  ['Pantalones', 'Pantalones y vaqueros', 'product'],
  ['Vaqueros', 'Pantalones y vaqueros', 'product'],
  ['Americanas', 'Chaquetas y americanas', 'product'],
  ['Abrigos', 'Chaquetas y americanas', 'product'],
  ['Jerséis', 'Punto', 'product'],
  ['Complementos', 'Complementos', 'product'],
  ['Arreglos', null, 'service'],
  ['Descuento', null, 'discount']
];
const COLORS = ['Negro', 'Azul marino', 'Camel', 'Gris', 'Blanco', 'Burdeos', 'Crudo', 'Marfil', 'Verde botella', 'Azul noche', 'Beige', 'Gris marengo', 'Estampado', 'Azul celeste', 'Marrón', 'Verde oliva', 'Azul oscuro', 'Azul claro'];
const SIZES = {
  alpha: ['S', 'M', 'L', 'XL'],
  unica: ['Única'],
  none: [null],
  num: { mujer: ['36', '38', '40', '42', '44', '46'], hombre: ['40', '42', '44', '46', '48', '50'] }
};
// [nombre, familia, sección, tallas, precio base, variantes]
const TEMPLATES = [
  ['Vestido de fiesta', 'Vestidos', 'mujer', 'num', 199, 6],
  ['Vestido midi', 'Vestidos', 'mujer', 'num', 129, 9],
  ['Vestido de punto', 'Vestidos', 'mujer', 'alpha', 65, 8],
  ['Falda midi', 'Faldas', 'mujer', 'num', 79, 7],
  ['Falda plisada', 'Faldas', 'mujer', 'num', 69, 5],
  ['Blusa de seda', 'Blusas', 'mujer', 'num', 89, 7],
  ['Blusa estampada', 'Blusas', 'mujer', 'num', 55, 8],
  ['Blusa lazada', 'Blusas', 'mujer', 'num', 45, 6],
  ['Camisa entallada', 'Camisas', 'mujer', 'num', 55, 6],
  ['Pantalón de pinza', 'Pantalones', 'mujer', 'num', 72, 8],
  ['Pantalón palazzo', 'Pantalones', 'mujer', 'num', 68, 5],
  ['Vaquero recto', 'Vaqueros', 'mujer', 'num', 59, 8],
  ['Vaquero slim', 'Vaqueros', 'mujer', 'num', 59, 7],
  ['Americana entallada', 'Americanas', 'mujer', 'num', 139, 5],
  ['Abrigo de lana', 'Abrigos', 'mujer', 'num', 205, 5],
  ['Abrigo de paño', 'Abrigos', 'mujer', 'num', 215, 4],
  ['Jersey de punto', 'Jerséis', 'mujer', 'alpha', 69, 9],
  ['Jersey cuello alto', 'Jerséis', 'mujer', 'alpha', 62, 7],
  ['Bufanda de lana', 'Complementos', 'mujer', 'unica', 35, 5],
  ['Bolso de piel', 'Complementos', 'mujer', 'unica', 89, 4],
  ['Camisa Oxford', 'Camisas', 'hombre', 'alpha', 65, 9],
  ['Camisa de cuadros', 'Camisas', 'hombre', 'alpha', 55, 7],
  ['Pantalón chino', 'Pantalones', 'hombre', 'num', 70, 9],
  ['Pantalón de vestir', 'Pantalones', 'hombre', 'num', 85, 5],
  ['Vaquero recto', 'Vaqueros', 'hombre', 'num', 62, 9],
  ['Vaquero slim', 'Vaqueros', 'hombre', 'num', 62, 7],
  ['Jersey cuello pico', 'Jerséis', 'hombre', 'alpha', 75, 8],
  ['Jersey cuello alto', 'Jerséis', 'hombre', 'alpha', 72, 6],
  ['Americana', 'Americanas', 'hombre', 'num', 209, 5],
  ['Abrigo de paño', 'Abrigos', 'hombre', 'num', 239, 4],
  ['Cinturón de piel', 'Complementos', 'hombre', 'unica', 49, 6],
  ['Corbata de seda', 'Complementos', 'hombre', 'unica', 39, 4],
  ['Sudadera', 'Jerséis', 'unisex', 'alpha', 59, 3],
  ['Gorro de punto', 'Complementos', 'unisex', 'unica', 29, 3],
  ['Calcetines de lana', 'Complementos', 'unisex', 'unica', 12, 3],
  ['Paraguas', 'Complementos', 'unisex', 'none', 25, 2]
];
// Arreglos de modista: se cobran en el ticket, cuentan como venta y no son prendas.
const SERVICES = [['Arreglo de bajo', 10], ['Arreglo de cintura', 14], ['Arreglo de mangas', 12], ['Estrechar chaqueta', 18]];
const PERIOD_TYPES = [
  ['campaign', 'Rebajas de invierno', 7, 1, 28, 2, 2020, 1, 380],
  ['campaign', 'San Valentín', 1, 2, 14, 2, 2022, 1, 120],
  ['campaign', 'Comuniones', 15, 4, 31, 5, 2020, 1, 300],
  ['campaign', 'Día de la Madre', 20, 4, 3, 5, 2021, 1, 150],
  ['campaign', 'Rebajas de verano', 1, 7, 31, 8, 2020, 1, 520],
  ['campaign', 'Presentación Otoño-Invierno', 15, 9, 12, 10, 2023, 1, 450],
  ['campaign', 'Black Friday', 27, 11, 30, 11, 2020, 1, 250],
  ['campaign', 'Navidad y Reyes', 5, 12, 6, 1, 2020, 1, 600],
  ['campaign', '50 aniversario', 3, 5, 20, 5, 2026, 0, 900],
  ['season', 'Primavera-Verano', 1, 3, 31, 8, 2020, 1, 3200],
  ['season', 'Otoño-Invierno', 1, 9, 28, 2, 2020, 1, 3600]
];
// Ferias de stock: un fin de semana (sábado y domingo) sin fecha fija, guardadas como campañas que no se repiten.
// Son los únicos días en que hay ventas el sábado por la tarde y el domingo.
const FAIRS = [
  ['Feria de stock de marzo', 2023, 3, 18, 280],
  ['Feria de stock de octubre', 2024, 10, 19, 320],
  ['Feria de stock de abril', 2025, 4, 5, 300],
  ['Feria de stock de noviembre', 2026, 11, 14, 340]
];
const FIRST_NAMES = ['Alicia', 'Amparo', 'Andrés', 'Beatriz', 'Carmen', 'Consuelo', 'Elena', 'Enrique', 'Francisco', 'Inmaculada', 'Josep', 'Lucía', 'Manuel', 'María', 'Miguel', 'Nuria', 'Pilar', 'Rafael', 'Rosa', 'Salvador', 'Teresa', 'Vicente', 'Ana', 'Jorge', 'Marta', 'Pau', 'Sara', 'Javier', 'Clara', 'Óscar', 'Irene', 'Ramón', 'Silvia', 'Tomás', 'Verónica', 'Alberto', 'Noelia', 'Sergio', 'Patricia', 'Ignacio'];
const SURNAMES = ['Server', 'Llorca', 'Martí', 'Sanchis', 'Ferrer', 'Pastor', 'Morant', 'Gil', 'Moll', 'Costa', 'Escrivà', 'Fuster', 'Peiró', 'Roig', 'Mas', 'Vidal', 'Bataller', 'Sendra', 'Frau', 'Garcia', 'Ripoll', 'Tormo', 'Cardona', 'Boronat', 'Savall', 'Mengual', 'Ivars', 'Signes', 'Gadea', 'Fornés', 'Cabanes', 'Alemany', 'Puig', 'Grau', 'Blasco', 'Aparisi', 'Català', 'Domínguez', 'Pla', 'Soler'];
// [población, provincia, CP, peso, otras formas de escribirla a mano]
const TOWNS = [
  ['Oliva', 'Valencia', '46780', 34, ['OLIVA']],
  ['Gandia', 'Valencia', '46701', 22, ['Gandía', 'GANDIA']],
  ['Pego', 'Alicante', '03780', 9, []],
  ['Dénia', 'Alicante', '03700', 8, ['Denia']],
  ['Tavernes de la Valldigna', 'Valencia', '46760', 6, []],
  ['Villalonga', 'Valencia', '46720', 5, []],
  ['Bellreguard', 'Valencia', '46713', 4, []],
  ['Piles', 'Valencia', '46712', 3, []],
  ['Xeraco', 'Valencia', '46770', 3, []],
  ['Daimús', 'Valencia', '46710', 2, []],
  ['Xàbia', 'Alicante', '03730', 3, []],
  ['Ondara', 'Alicante', '03760', 3, []],
  ['Benidorm', 'Alicante', '03501', 1, []],
  ['Valencia', 'Valencia', '46004', 6, []],
  ['Alicante', 'Alicante', '03001', 3, []],
  ['Castellón de la Plana', 'Castellón', '12001', 1, []],
  ['Madrid', 'Madrid', '28014', 2, []],
  ['Barcelona', 'Barcelona', '08002', 2, []]
];
const MONTH_WEIGHT = [1, 0.71, 0.79, 0.92, 1.01, 0.85, 0.5, 0.33, 0.69, 0.81, 0.87, 1.14];
const YEAR_FACTOR = { 2020: 0.552, 2021: 0.801, 2022: 1, 2023: 1.064, 2024: 1.117, 2025: 1.172, 2026: 1.33 };
// Domingo (solo en ferias) … sábado (solo por la mañana, salvo en ferias).
const DOW_WEIGHT = [0.9, 0.82, 0.95, 1, 1.02, 1.12, 0.85];
const FAIR_SATURDAY = 1.7;
// [hora, minuto, minutos de la franja, peso]
const MORNING_SLOTS = [[10, 0, 60, 0.8], [11, 0, 60, 1.2], [12, 0, 60, 1.1], [13, 0, 30, 0.5]];
const AFTERNOON_SLOTS = [[17, 0, 60, 1], [18, 0, 60, 1.5], [19, 0, 60, 1.4], [20, 0, 30, 0.6]];
// Formas de pago (utils/cashRules.js): 0 contado, 1 tarjeta, 2 vale entregado, 3 a cuenta, 4 resto contado, 10 cheque de
// campaña, 101 vale generado, 102 devolución en efectivo, 105 Bizum, 106 devolución con tarjeta.
const PAYMENT_STYLES = [['card', 55], ['cash', 32], ['bizum', 7], ['cheque', 2], ['voucher', 1.5], ['split', 2.5]];
const REFUND_METHODS = [[102, 55], [106, 35], [101, 10]];

const pad = (value) => String(value).padStart(2, '0');
const isoDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const isoStamp = (date) => `${isoDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
const addDays = (date, days) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const round2 = (value) => Math.round(value * 100) / 100;
// Importe de una línea en céntimos: precio × unidades × (100 − descuento %) / 100, redondeado una sola vez.
const lineCents = (unitPrice, units, discountPct) => Math.round(unitPrice * units * (100 - discountPct));

const createRandom = (seed) => {
  let state = seed;
  const rnd = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const between = (min, max) => min + rnd() * (max - min);
  const intBetween = (min, max) => Math.floor(between(min, max + 1));
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const weighted = (list) => {
    const total = list.reduce((sum, item) => sum + item[1], 0);
    let mark = rnd() * total;
    for (const item of list) {
      mark -= item[1];
      if (mark <= 0) return item[0];
    }
    return list[list.length - 1][0];
  };
  const dateBetween = (from, to) => addDays(from, intBetween(0, Math.max(0, Math.round((to - from) / 86400000))));
  return { rnd, between, intBetween, pick, weighted, dateBetween };
};

const isSalePeriod = (date) => {
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return (month === 1 && day >= 7) || month === 2 || month === 7 || month === 8 || (month === 11 && day >= 27);
};

const buildSeed = ({ start = START, now = new Date(), seed = 20260930 } = {}) => {
  const { rnd, between, intBetween, pick, weighted, dateBetween } = createRandom(seed);
  const today = isoDate(now);
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  const brands = BRANDS.map((name, index) => ({ id: index + 1, name }));
  const brandId = new Map(brands.map((brand) => [brand.name, brand.id]));
  const families = FAMILIES.map(([name, category, kind], index) => ({ id: index + 1, name, category, kind }));
  const familyId = new Map(families.map((family) => [family.name, family.id]));

  // Un producto por modelo (nombre + marca + sección), con sus colores: el color es de cada línea vendida.
  const products = [];
  for (const [name, family, section, sizeKind, basePrice, variants] of TEMPLATES) {
    const pool = BRANDS_BY_SECTION[section];
    const used = new Set();
    for (let i = 0; i < variants; i++) {
      const brand = pick(pool);
      if (used.has(brand)) continue;
      used.add(brand);
      const colors = [...new Set([pick(COLORS), pick(COLORS), pick(COLORS)].slice(0, intBetween(1, 3)))];
      products.push({
        id: products.length + 1,
        sourceCode: `M${String(1001 + products.length).padStart(5, '0')}`,
        name,
        brandId: brandId.get(brand),
        brand,
        familyId: familyId.get(family),
        section,
        colors,
        sizes: sizeKind === 'num' ? SIZES.num[section] : SIZES[sizeKind],
        base: round2(basePrice * BRAND_TIER[brand] * between(0.92, 1.08)),
        costRatio: between(0.46, 0.54)
      });
    }
  }
  const garmentCount = products.length;
  const garments = { mujer: [], hombre: [], unisex: [] };
  for (const product of products) garments[product.section].push(product);
  // Productos comodín (sin código de modelo): los arreglos y el descuento suelto.
  const services = SERVICES.map(([name, price]) => {
    const product = { id: products.length + 1, sourceCode: null, name, brandId: brandId.get('Sin marca'), familyId: familyId.get('Arreglos'), section: 'unisex', price };
    products.push(product);
    return product;
  });
  const discountProduct = { id: products.length + 1, sourceCode: null, name: 'Descuento', brandId: brandId.get('Sin marca'), familyId: familyId.get('Descuento'), section: 'unisex' };
  products.push(discountProduct);

  // Clientes y su historia. kind: regular (viene a menudo), occasional (de vez en cuando) u oneoff (una o dos veces).
  // stop: el último día en que vuelve (null = sigue viniendo). Las regulares que se van se reparten para que haya
  // clientas en riesgo (8–12 meses sin venir), perdidas hace poco y perdidas hace más de dos años.
  const monthsAgo = (months) => addDays(end, -Math.round(months * 30.44));
  const clients = [];
  const usedNames = new Set();
  while (clients.length < CLIENT_COUNT) {
    const name = `${pick(FIRST_NAMES)} ${pick(SURNAMES)} ${pick(SURNAMES)}`;
    if (usedNames.has(name)) continue;
    usedNames.add(name);
    const id = clients.length + 1;
    const [city, province, postalCode, , spellings] = weighted(TOWNS.map((town) => [town, town[3]]));
    const place = rnd();
    const client = {
      id,
      sourceCode: 10000 + id,
      name,
      city: place < 0.03 ? null : (spellings.length && rnd() < 0.15 ? pick(spellings) : city),
      province: place < 0.03 ? null : province,
      postalCode: place < 0.06 ? null : postalCode
    };
    const kind = weighted([['regular', 30], ['occasional', 30], ['oneoff', 40]]);
    const never = rnd() < 0.05;
    let first = rnd() < 0.45 ? dateBetween(start, addDays(start, 180)) : dateBetween(start, addDays(end, -7));
    let stop = null;
    let weight;
    if (kind === 'regular') {
      weight = between(2, 5);
      const leaves = rnd();
      if (leaves < 0.1) stop = dateBetween(monthsAgo(11.5), monthsAgo(8.5));
      else if (leaves < 0.2) stop = dateBetween(monthsAgo(23), monthsAgo(13));
      else if (leaves < 0.35) stop = dateBetween(addDays(start, 400), monthsAgo(26));
      if (stop && first > addDays(stop, -365)) first = dateBetween(start, addDays(stop, -365));
    } else if (kind === 'occasional') {
      weight = between(0.3, 0.6);
    } else {
      weight = between(0.08, 0.15);
      stop = addDays(first, intBetween(0, 400));
    }
    client.life = { first: never ? null : first, stop, weight, bought: false };
    clients.push(client);
  }
  // Cada cliente entra en la cola el día que llega y su primera compra es uno de los tickets siguientes; después
  // vuelve según su peso mientras no haya pasado su último día.
  const arrivals = clients.filter((client) => client.life.first).sort((a, b) => a.life.first - b.life.first);
  let arrivalIndex = 0;
  const waiting = [];
  const firstVisit = () => {
    const client = waiting.shift();
    client.life.bought = true;
    return client.id;
  };
  const pickClient = (date) => {
    while (arrivalIndex < arrivals.length && arrivals[arrivalIndex].life.first <= date) waiting.push(arrivals[arrivalIndex++]);
    if (rnd() >= REGISTERED_SHARE) return null;
    if (waiting.length && rnd() < 0.5) return firstVisit();
    let total = 0;
    const active = [];
    for (const client of clients) {
      const { bought, stop, weight } = client.life;
      if (!bought || (stop && date > stop)) continue;
      active.push(client);
      total += weight;
    }
    if (!active.length) return waiting.length ? firstVisit() : null;
    let mark = rnd() * total;
    for (const client of active) {
      mark -= client.life.weight;
      if (mark <= 0) return client.id;
    }
    return active[active.length - 1].id;
  };

  const fairDays = new Set();
  for (const [name, year, month, day] of FAIRS) {
    const saturday = new Date(year, month - 1, day);
    if (saturday.getDay() !== 6) throw new Error(`${name} must start on a Saturday`);
    fairDays.add(isoDate(saturday));
    fairDays.add(isoDate(addDays(saturday, 1)));
  }

  const tickets = [];
  const payments = [];
  const pay = (ticket, paidOn, method, amountCents) => payments.push({ ticket, paidOn, method, amountCents });
  const stampOn = (date, slots) => {
    const slot = weighted(slots.map((entry) => [entry, entry[3]]));
    const stamp = new Date(date);
    stamp.setHours(slot[0], slot[1] + intBetween(0, slot[2] - 1), intBetween(0, 59), 0);
    return stamp;
  };

  const payTicket = (ticket, totalCents) => {
    const date = isoDate(ticket.soldAt);
    if (ticket.clientId !== null && totalCents >= 6000 && rnd() < 0.06) {
      // Pago a cuenta: una parte el día de la compra y el resto otro día (o nunca, y se queda pendiente).
      const deposit = Math.round(totalCents * between(0.2, 0.5));
      pay(ticket, date, 3, deposit);
      const restDay = isoDate(addDays(ticket.soldAt, intBetween(3, 120)));
      if (rnd() >= 0.1 && restDay <= today) pay(ticket, restDay, 4, totalCents - deposit);
      return;
    }
    const style = weighted(PAYMENT_STYLES);
    if (style === 'card') pay(ticket, date, 1, totalCents);
    else if (style === 'cash') pay(ticket, date, 0, totalCents);
    else if (style === 'bizum') pay(ticket, date, 105, totalCents);
    else if (style === 'cheque') {
      const cheque = Math.min(totalCents, pick([1000, 2000]));
      pay(ticket, date, 10, cheque);
      if (totalCents > cheque) pay(ticket, date, 1, totalCents - cheque);
    } else if (style === 'voucher') {
      const voucher = Math.min(totalCents, intBetween(1, 3) * 1000);
      pay(ticket, date, 2, voucher);
      if (totalCents > voucher) pay(ticket, date, 0, totalCents - voucher);
    } else {
      const card = Math.round(totalCents * between(0.3, 0.7));
      pay(ticket, date, 1, card);
      pay(ticket, date, 0, totalCents - card);
    }
  };

  const cursor = new Date(start);
  while (cursor <= end) {
    const dow = cursor.getDay();
    const day = isoDate(cursor);
    const fair = fairDays.has(day);
    if (dow === 0 && !fair) {
      cursor.setDate(cursor.getDate() + 1);
      continue;
    }
    const slots = dow === 6 && !fair ? MORNING_SLOTS : [...MORNING_SLOTS, ...AFTERNOON_SLOTS];
    const onSale = fair || isSalePeriod(cursor);
    const year = cursor.getFullYear();
    const target = DAILY_BASE * (YEAR_FACTOR[year] || 1.33) * MONTH_WEIGHT[cursor.getMonth()] * DOW_WEIGHT[dow] * (fair && dow === 6 ? FAIR_SATURDAY : 1) * between(0.72, 1.3);
    const ticketCount = Math.max(1, Math.round(target / (AVG_TICKET * (onSale ? 0.87 : 1))));
    for (let n = 0; n < ticketCount; n++) {
      const stamp = stampOn(cursor, slots);
      if (stamp > now) continue;
      const ticket = { soldAt: stamp, clientId: pickClient(cursor), lines: [] };
      const lineCount = weighted([[1, 60], [2, 28], [3, 9], [4, 3]]);
      for (let i = 0; i < lineCount; i++) {
        const product = pick(garments[weighted([['mujer', 70], ['hombre', 22], ['unisex', 8]])]);
        const units = weighted([[1, 90], [2, 9], [3, 1]]);
        const discountPct = onSale && rnd() < 0.65 ? pick([20, 25, 30, 35]) : (rnd() < 0.03 ? 10 : 0);
        const noCost = (product.brand === NO_COST_BRAND && day < NO_COST_UNTIL) || rnd() < 0.03;
        ticket.lines.push({
          productId: product.id,
          size: pick(product.sizes),
          color: rnd() < 0.02 ? null : pick(product.colors),
          units,
          unitPrice: product.base,
          discountPct,
          amountCents: lineCents(product.base, units, discountPct),
          unitCost: noCost ? null : round2(product.base * product.costRatio)
        });
      }
      if (rnd() < 0.035) {
        const service = pick(services);
        ticket.lines.push({ productId: service.id, size: null, color: null, units: 1, unitPrice: service.price, discountPct: 0, amountCents: lineCents(service.price, 1, 0), unitCost: null });
      }
      if (!onSale && lineCount >= 2 && rnd() < 0.02) {
        // Un descuento del ticket que no se repartió entre las prendas: una línea propia en negativo.
        const garmentCents = ticket.lines.reduce((sum, line) => sum + line.amountCents, 0);
        const discount = round2(Math.max(3, (garmentCents / 100) * between(0.05, 0.1)));
        ticket.lines.push({ productId: discountProduct.id, size: null, color: null, units: -1, unitPrice: discount, discountPct: 0, amountCents: lineCents(discount, -1, 0), unitCost: null });
      }
      tickets.push(ticket);
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  // Devoluciones: una prenda vuelve entre 1 y 20 días después, en un ticket propio (por la mañana), con su reembolso.
  for (const sale of tickets.slice()) {
    for (const line of sale.lines) {
      if (line.productId > garmentCount || rnd() >= 0.022) continue;
      let date = addDays(sale.soldAt, intBetween(1, 20));
      if (date.getDay() === 0 && !fairDays.has(isoDate(date))) date = addDays(date, 1);
      const stamp = stampOn(date, MORNING_SLOTS);
      if (stamp > now) continue;
      tickets.push({
        soldAt: stamp,
        clientId: sale.clientId,
        isReturn: true,
        lines: [{ ...line, units: -1, amountCents: lineCents(line.unitPrice, -1, line.discountPct) }]
      });
    }
  }

  // Numeración de caja: por orden de hora, un número por año y una línea por posición. Después, los pagos.
  tickets.sort((a, b) => a.soldAt - b.soldAt);
  const lines = [];
  const perYear = new Map();
  tickets.forEach((ticket, index) => {
    ticket.id = index + 1;
    ticket.sourceYear = ticket.soldAt.getFullYear();
    ticket.sourceCode = (perYear.get(ticket.sourceYear) ?? 0) + 1;
    perYear.set(ticket.sourceYear, ticket.sourceCode);
    ticket.totalCents = ticket.lines.reduce((sum, line) => sum + line.amountCents, 0);
    ticket.lines.forEach((line, lineIndex) => lines.push({
      ticketId: ticket.id,
      sourceLine: lineIndex + 1,
      productId: line.productId,
      size: line.size,
      color: line.color,
      units: line.units,
      unitPrice: line.unitPrice,
      discountPct: line.discountPct,
      amount: line.amountCents / 100,
      unitCost: line.unitCost
    }));
    if (ticket.isReturn) pay(ticket, isoDate(ticket.soldAt), weighted(REFUND_METHODS), ticket.totalCents);
    else payTicket(ticket, ticket.totalCents);
  });
  payments.sort((a, b) => a.ticket.id - b.ticket.id);
  const paid = new Map();
  const paymentRows = payments.map(({ ticket, paidOn, method, amountCents }) => {
    const sofar = paid.get(ticket.id) ?? { count: 0, cents: 0 };
    paid.set(ticket.id, { count: sofar.count + 1, cents: sofar.cents + amountCents });
    return { ticketId: ticket.id, sourceLine: sofar.count + 1, paidOn, method, amount: amountCents / 100 };
  });
  const ticketRows = tickets.map((ticket) => ({
    id: ticket.id,
    sourceYear: ticket.sourceYear,
    sourceCode: ticket.sourceCode,
    soldAt: ticket.soldAt,
    clientId: ticket.clientId,
    total: ticket.totalCents / 100,
    pending: (ticket.totalCents - (paid.get(ticket.id)?.cents ?? 0)) / 100
  }));

  const periodTypes = [];
  const periods = [];
  const addType = (type) => {
    const row = { id: periodTypes.length + 1, ...type };
    periodTypes.push(row);
    return row;
  };
  for (const [kind, name, startDay, startMonth, endDay, endMonth, firstYear, repeats, baseExpenses] of PERIOD_TYPES) {
    const type = addType({ kind, name, startDay, startMonth, endDay, endMonth, firstYear, repeats });
    const lastYear = repeats ? end.getFullYear() : firstYear;
    const crosses = endMonth < startMonth || (endMonth === startMonth && endDay < startDay);
    for (let year = firstYear; year <= lastYear; year++) {
      const startDate = new Date(year, startMonth - 1, startDay);
      const endDate = new Date(crosses ? year + 1 : year, endMonth - 1, endDay);
      periods.push({
        typeId: type.id,
        startDate,
        endDate,
        expenses: startDate > end ? 0 : Math.round((baseExpenses * (YEAR_FACTOR[year] || 1.33) * between(0.85, 1.15)) / 10) * 10
      });
    }
  }
  for (const [name, year, month, day, expenses] of FAIRS) {
    const startDate = new Date(year, month - 1, day);
    const endDate = addDays(startDate, 1);
    const type = addType({ kind: 'campaign', name, startDay: day, startMonth: month, endDay: endDate.getDate(), endMonth: endDate.getMonth() + 1, firstYear: year, repeats: 0 });
    periods.push({ typeId: type.id, startDate, endDate, expenses: startDate > end ? 0 : expenses });
  }

  return {
    today,
    users: [{ id: 1, email: ADMIN_EMAIL, password: ADMIN_HASH }],
    clients: clients
      .map(({ id, sourceCode, name, postalCode, city, province }) => ({ id, sourceCode, name, postalCode, city, province }))
      .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    brands,
    families,
    products: products.map(({ id, sourceCode, name, brandId: brand, familyId: family, section }) => ({ id, sourceCode, name, brandId: brand, familyId: family, section })),
    tickets: ticketRows,
    lines,
    payments: paymentRows,
    periodTypes,
    periods
  };
};

const sqlValue = (value) => {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return String(value);
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
};
const money = (value) => (value === null ? 'NULL' : value.toFixed(2));

const block = (table, columns, rows) => {
  if (!rows.length) return '';
  const chunks = [];
  for (let i = 0; i < rows.length; i += 400) {
    chunks.push(`INSERT INTO \`${table}\` (${columns.map((name) => `\`${name}\``).join(', ')}) VALUES\n${rows.slice(i, i + 400).map((row) => `(${row.join(',')})`).join(',\n')};`);
  }
  return `${chunks.join('\n')}\n`;
};

const TABLES = ['payments', 'sale_lines', 'tickets', 'products', 'families', 'brands', 'periods', 'period_types', 'clients', 'users', 'demo_update_days'];

const toSql = (data) => [
  'SET NAMES utf8mb4;',
  'SET FOREIGN_KEY_CHECKS = 0;',
  ...TABLES.map((table) => `TRUNCATE TABLE \`${table}\`;`),
  'SET FOREIGN_KEY_CHECKS = 1;',
  block('users', ['id', 'email', 'password'], data.users.map((row) => [row.id, sqlValue(row.email), sqlValue(row.password)])),
  block('clients', ['id', 'source_code', 'name', 'postal_code', 'city', 'province'], data.clients.map((row) => [row.id, row.sourceCode, sqlValue(row.name), sqlValue(row.postalCode), sqlValue(row.city), sqlValue(row.province)])),
  block('brands', ['id', 'name'], data.brands.map((row) => [row.id, sqlValue(row.name)])),
  block('families', ['id', 'name', 'kind', 'category'], data.families.map((row) => [row.id, sqlValue(row.name), sqlValue(row.kind), sqlValue(row.category)])),
  block('products', ['id', 'source_code', 'name', 'brand_id', 'family_id', 'section'], data.products.map((row) => [row.id, sqlValue(row.sourceCode), sqlValue(row.name), row.brandId, row.familyId, sqlValue(row.section)])),
  block('tickets', ['id', 'source_year', 'source_code', 'sold_at', 'client_id', 'total', 'pending'], data.tickets.map((row) => [row.id, row.sourceYear, row.sourceCode, sqlValue(isoStamp(row.soldAt)), sqlValue(row.clientId), money(row.total), money(row.pending)])),
  block('sale_lines', ['ticket_id', 'source_line', 'product_id', 'size', 'color', 'units', 'unit_price', 'discount_pct', 'amount', 'unit_cost'], data.lines.map((row) => [row.ticketId, row.sourceLine, row.productId, sqlValue(row.size), sqlValue(row.color), row.units, money(row.unitPrice), money(row.discountPct), money(row.amount), money(row.unitCost)])),
  block('payments', ['ticket_id', 'source_line', 'paid_on', 'method', 'amount'], data.payments.map((row) => [row.ticketId, row.sourceLine, sqlValue(row.paidOn), row.method, money(row.amount)])),
  block('period_types', ['id', 'kind', 'name', 'start_day', 'start_month', 'end_day', 'end_month', 'first_year', 'repeats'], data.periodTypes.map((row) => [row.id, sqlValue(row.kind), sqlValue(row.name), row.startDay, row.startMonth, row.endDay, row.endMonth, row.firstYear, row.repeats])),
  block('periods', ['period_type_id', 'start_date', 'end_date', 'expenses'], data.periods.map((row) => [row.typeId, sqlValue(isoDate(row.startDate)), sqlValue(isoDate(row.endDate)), row.expenses.toFixed(2)])),
  // Hoy ya está generado hasta ahora: la actualización diaria de la demo no vuelve a crear ventas de este día.
  block('demo_update_days', ['process_date'], [[sqlValue(data.today)]])
].join('\n').trimEnd();

if (require.main === module) {
  const data = buildSeed();
  fs.writeFileSync(OUT, toSql(data), 'utf8');
  const kindOf = new Map(data.products.map((product) => [product.id, data.families.find((family) => family.id === product.familyId).kind]));
  const revenue = data.lines.reduce((total, line) => total + (kindOf.get(line.productId) === 'payment' ? 0 : line.amount), 0);
  const pending = data.tickets.reduce((total, ticket) => total + Math.max(0, ticket.pending), 0);
  console.log(`seed.sql escrito en ${OUT}`);
  console.log(`${data.clients.length} clientes · ${data.products.length} productos · ${data.tickets.length} tickets · ${data.lines.length} líneas · ${data.payments.length} pagos`);
  console.log(`${data.periodTypes.length} tipos · ${data.periods.length} ediciones`);
  console.log(`ventas ${revenue.toFixed(2)} € · pendiente de cobro ${pending.toFixed(2)} €`);
}

// The daily demo update (src/utils/dailyDemoData.js) generates each new day with these same rules, so the days it adds
// look like the ones in the seed.
const RULES = {
  DAILY_BASE, AVG_TICKET, REGISTERED_SHARE, MONTH_WEIGHT, YEAR_FACTOR, DOW_WEIGHT, FAIR_SATURDAY, MORNING_SLOTS, AFTERNOON_SLOTS,
  PAYMENT_STYLES, REFUND_METHODS, FAIRS, FIRST_NAMES, SURNAMES, TOWNS, isSalePeriod, lineCents
};

module.exports = { buildSeed, toSql, RULES };
