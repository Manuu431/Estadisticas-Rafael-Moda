const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildClientCampaigns } = require('./clientCampaigns');

// Idea 9: clientas en campañas. Datos inventados con la forma de las dos consultas fijas:
//   editions:     ediciones de campaña no saltadas (id, nombre del tipo, inicio y fin).
//   purchaseDays: un día de compra por fila de cada clienta registrada (solo el id, para agrupar).
const today = '2026-12-03';
const edition = (id, typeName, start, end) => ({ id, type_name: typeName, start_date: start, end_date: end });
const day = (client, date) => ({ client_id: client, date });

test('sin ediciones ni compras: lista vacía', () => {
  assert.deepEqual(buildClientCampaigns({ today, editions: [], purchaseDays: [] }), { today, firstDataYear: null, editions: [] });
});

test('cuenta las clientas que compraron en la edición y cuántas eran nuevas (primera compra dentro de ella)', () => {
  const result = buildClientCampaigns({
    today,
    editions: [edition(1, 'Rebajas', '2025-01-07', '2025-02-28')],
    purchaseDays: [
      day(1, '2024-05-01'), day(1, '2025-01-10'), // ya había comprado: vuelve
      day(2, '2025-01-07'), day(2, '2025-02-28'), // primera compra el primer día: nueva (dos días, una clienta)
      day(3, '2025-03-01'), // compra al día siguiente de acabar: no cuenta
      day(4, '2025-02-01'), day(4, '2024-12-31') // compró la víspera: no es nueva
    ]
  });
  assert.equal(result.firstDataYear, 2024);
  assert.deepEqual(result.editions, [{
    id: 1, name: 'Rebajas 2025', typeName: 'Rebajas', start: '2025-01-07', end: '2025-02-28',
    inProgress: false, firstDataYear: false, clients: 3, newClients: 1, returning: 2, newShare: 0.3333
  }]);
});

test('una edición que cruza de año se llama «Navidad 2025-26»; la más reciente va primero', () => {
  const result = buildClientCampaigns({
    today,
    editions: [edition(1, 'Rebajas', '2025-01-07', '2025-02-28'), edition(2, 'Navidad', '2025-12-15', '2026-01-06'), edition(3, 'Black Friday', '2025-11-28', '2025-11-30')],
    purchaseDays: [day(1, '2025-12-20')]
  });
  assert.deepEqual(result.editions.map((row) => row.name), ['Navidad 2025-26', 'Black Friday 2025', 'Rebajas 2025']);
  assert.deepEqual(result.editions.map((row) => row.clients), [1, 0, 0]);
  assert.deepEqual(result.editions.map((row) => row.newShare), [1, null, null]);
});

test('la edición en curso cuenta hasta hoy y lo dice; las que aún no han empezado no salen', () => {
  const result = buildClientCampaigns({
    today,
    editions: [edition(1, 'Navidad', '2026-12-01', '2027-01-06'), edition(2, 'Rebajas', '2027-01-07', '2027-02-28'), edition(3, 'Hoy', today, today)],
    purchaseDays: [day(1, '2026-12-02'), day(2, '2026-12-03')]
  });
  assert.deepEqual(result.editions.map((row) => [row.name, row.inProgress, row.clients]), [['Hoy 2026', true, 1], ['Navidad 2026-27', true, 2]]);
});

test('el primer año con datos se marca: todas las que compraron entonces cuentan como nuevas', () => {
  const result = buildClientCampaigns({
    today,
    editions: [edition(1, 'Rebajas', '2011-01-07', '2011-02-28'), edition(2, 'Rebajas', '2012-01-07', '2012-02-28')],
    purchaseDays: [day(1, '2011-01-10'), day(1, '2012-01-10'), day(2, '2012-01-20')]
  });
  assert.deepEqual(result.editions.map((row) => [row.start, row.firstDataYear, row.clients, row.newClients]), [
    ['2012-01-07', false, 2, 1],
    ['2011-01-07', true, 1, 1]
  ]);
});

test('acepta fechas con hora (como las devuelve un DATE sin dateStrings) y no repite clientas', () => {
  const result = buildClientCampaigns({
    today,
    editions: [edition(1, 'Rebajas', '2025-01-07 00:00:00', '2025-02-28')],
    purchaseDays: [day(1, '2025-01-08'), day(1, '2025-01-08'), day(1, '2025-01-09 00:00:00')]
  });
  assert.deepEqual([result.editions[0].start, result.editions[0].clients, result.editions[0].newClients], ['2025-01-07', 1, 1]);
});
