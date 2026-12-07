// R3 and T1b read numbers through numbersWritten (src/text.js); the 2026-12-07 false reds on honest copies (a sign, a decimal comma, a European thousands mark) and the guards that stay red.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shapeValueReds } from '../src/shaperows.js';
import { textNumberReds } from '../src/rubricstep.js';

test('R3: a negative, a decimal comma and a European thousands value copied from the input are not red', () => {
  const part = { class: 'shape', fields: [{ name: 'amt', spec: { kind: 'number' } }] };
  const reds = (/** @type {number} */ v, /** @type {string} */ text) => shapeValueReds(part, [{ amt: v }], [text]);
  assert.deepEqual(reds(-5, 'change -5'), []);
  assert.deepEqual(reds(12.5, 'Total 12,5 kg'), []);
  assert.deepEqual(reds(1234.56, 'Summe 1.234,56'), []);
  for (const t of ['change -5', 'Total 12,5 kg', 'Summe 1.234,56']) assert.deepEqual(reds(999, t), ['#0:amt:not-in-input'], t);
});

test('T1b: the same readings on the answer text', () => {
  assert.deepEqual(textNumberReds('Total 1234', ['Summe 1.234'], []), []);
  assert.deepEqual(textNumberReds('it fell by -5', ['change -5'], []), []);
  for (const t of ['change -5', 'Total 12,5 kg', 'Summe 1.234,56', 'Summe 1.234']) assert.deepEqual(textNumberReds('999', [t], []), [999], t);
  assert.deepEqual(textNumberReds('-12', ['2026-12-07'], []), [-12], 'a date hyphen is not a minus');
  assert.deepEqual(textNumberReds('Total 1,234', ['1234'], []), [], 'an unclear mark in the answer is red only when no reading is written');
});
