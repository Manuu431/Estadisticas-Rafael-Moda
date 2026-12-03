const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SECTIONS } = require('./sections');

test('las secciones válidas son las tres del esquema (products.section), unisex incluida', () => {
  assert.deepEqual(SECTIONS, ['mujer', 'hombre', 'unisex']);
});
