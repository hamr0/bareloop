// numbersWritten (src/text.js, the ONE owner of "which numbers does this text write"): R3 (shapeValueReds) and T1b (textNumberReds) both read numbers through it. 2026-12-07 ruling.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { numbersWritten } from '../src/text.js';

const sorted = (/** @type {number[]} */ a) => [...new Set(a)].sort((x, y) => x - y);
const nw = (/** @type {string} */ t) => sorted(numbersWritten(t));

test('numbersWritten: plain numbers and decimals', () => {
  assert.deepEqual(nw('12 and 99 and 7.25 and 3.14159'), [3.14159, 7.25, 12, 99]);
  assert.deepEqual(nw('no digits here'), []);
});

test('numbersWritten: a sign counts only when not directly after a digit or letter, and yields both -n and n', () => {
  assert.deepEqual(nw('change -5'), [-5, 5]);
  assert.deepEqual(nw('change −5'), [-5, 5]);
  assert.deepEqual(nw('2026-12-07'), [7, 12, 2026]);
  assert.deepEqual(nw('abc-5'), [5]);
  assert.deepEqual(nw('(-5)'), [-5, 5]);
});

test('numbersWritten: both marks present, the last is the decimal', () => {
  assert.deepEqual(nw('Summe 1.234,56'), [1234.56]);
  assert.deepEqual(nw('Total 1,234.50'), [1234.5]);
});

test('numbersWritten: one mark kind repeated is thousands', () => {
  assert.deepEqual(nw('1.234.567'), [1234567]);
  assert.deepEqual(nw('1,234,567'), [1234567]);
});

test('numbersWritten: one mark then 1-2 or 4+ digits is a decimal', () => {
  assert.deepEqual(nw('12,5 kg'), [12.5]);
  assert.deepEqual(nw('7.25'), [7.25]);
  assert.deepEqual(nw('1,2345'), [1.2345]);
});

test('numbersWritten: one mark then exactly 3 digits is unclear and yields both readings', () => {
  assert.deepEqual(nw('1.234'), [1.234, 1234]);
  assert.deepEqual(nw('1,234'), [1.234, 1234]);
});
