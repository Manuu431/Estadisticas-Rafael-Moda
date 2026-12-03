const { test } = require('node:test');
const assert = require('node:assert/strict');
const { AFTERNOON_FROM, DAY_PARTS, dayPartOf, isWeekday, readDayPart, readWeekdays, dayPartSql, WEEKDAYS_SQL } = require('./dayPartRules');

const at = (text) => new Date(`${text}`);

test('el corte es a las 15:30, en una sola constante', () => {
  assert.equal(AFTERNOON_FROM, '15:30');
  assert.deepEqual(DAY_PARTS, ['morning', 'afternoon']);
});

test('antes de las 15:30 es mañana; desde las 15:30 en punto, tarde', () => {
  assert.equal(dayPartOf(at('2026-11-02T10:00:00')), 'morning');
  assert.equal(dayPartOf(at('2026-11-02T13:40:00')), 'morning');
  assert.equal(dayPartOf(at('2026-11-02T15:00:00')), 'morning');
  assert.equal(dayPartOf(at('2026-11-02T15:29:59')), 'morning');
  assert.equal(dayPartOf(at('2026-11-02T15:30:00')), 'afternoon');
  assert.equal(dayPartOf(at('2026-11-02T15:30:01')), 'afternoon');
  assert.equal(dayPartOf(at('2026-11-02T20:45:00')), 'afternoon');
  assert.equal(dayPartOf(at('2026-11-02T00:00:00')), 'morning');
  assert.equal(dayPartOf(at('2026-11-02T23:59:59')), 'afternoon');
});

test('el corte se puede mover sin tocar nada más', () => {
  assert.equal(dayPartOf(at('2026-11-02T13:45:00'), '13:30'), 'afternoon');
  assert.equal(dayPartOf(at('2026-11-02T13:29:00'), '13:30'), 'morning');
});

test('de lunes a viernes es laborable; sábado y domingo, no', () => {
  // 02/11/2026 es lunes.
  const days = ['02', '03', '04', '05', '06', '07', '08'].map((day) => isWeekday(at(`2026-11-${day}T11:00:00`)));
  assert.deepEqual(days, [true, true, true, true, true, false, false]);
});

test('franja: vacío o ausente es «todo»; los valores conocidos pasan; el resto es un error', () => {
  assert.deepEqual(readDayPart(undefined), { dayPart: null });
  assert.deepEqual(readDayPart(''), { dayPart: null });
  assert.deepEqual(readDayPart('morning'), { dayPart: 'morning' });
  assert.deepEqual(readDayPart('afternoon'), { dayPart: 'afternoon' });
  for (const bad of ['evening', 'MORNING', 'morning ', '1', ['morning'], ['morning', 'afternoon'], { a: 1 }, "morning' OR 1=1"]) {
    assert.ok(readDayPart(bad).error, JSON.stringify(bad));
  }
});

test('solo laborables: ausente o 0 es no, 1 es sí; el resto es un error', () => {
  assert.deepEqual(readWeekdays(undefined), { weekdays: false });
  assert.deepEqual(readWeekdays('0'), { weekdays: false });
  assert.deepEqual(readWeekdays('1'), { weekdays: true });
  for (const bad of ['true', 'yes', '2', '', ['1']]) assert.ok(readWeekdays(bad).error, JSON.stringify(bad));
});

test('el SQL de cada franja es un fragmento fijo que solo depende de la constante', () => {
  assert.equal(dayPartSql(null), null);
  assert.equal(dayPartSql('morning'), "TIME(v.sold_at) < '15:30:00'");
  assert.equal(dayPartSql('afternoon'), "TIME(v.sold_at) >= '15:30:00'");
  assert.throws(() => dayPartSql('evening'));
  assert.equal(WEEKDAYS_SQL, 'WEEKDAY(v.sold_at) < 5');
});

test('un corte mal escrito no llega nunca al SQL', () => {
  assert.throws(() => dayPartSql('morning', "15:30' OR '1"));
  assert.throws(() => dayPartSql('morning', '25:00'));
  assert.equal(dayPartSql('morning', '13:30'), "TIME(v.sold_at) < '13:30:00'");
});
