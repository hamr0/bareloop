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

test('numbersWritten: one mark kind repeated is thousands only when every group after the first has exactly 3 digits, else separate numbers', () => {
  assert.deepEqual(nw('1,2,3'), [1, 2, 3]);
  assert.deepEqual(nw('v1.2.3'), [1, 2, 3]);
  assert.deepEqual(nw('1,234,5'), [1, 5, 234]);
  assert.deepEqual(nw('1.234.56'), [1, 56, 234]);
  assert.deepEqual(nw('1,234,567,890'), [1234567890]);
  assert.deepEqual(nw('12.345.678'), [12345678]);
});

test('numbersWritten: a leading dot reads as 0.n, only with no digit or letter directly before it', () => {
  assert.deepEqual(nw('.5'), [0.5]);
  assert.deepEqual(nw('a margin of .5 here'), [0.5]);
  assert.deepEqual(nw('-.5'), [-0.5, 0.5]);
  assert.deepEqual(nw('v.5'), [5]);
  assert.deepEqual(nw('1.5'), [1.5]);
  assert.deepEqual(nw(',5'), [5]);
});

test('numbersWritten: an en dash is a minus by the same rule', () => {
  assert.deepEqual(nw('change –5'), [-5, 5]);
  assert.deepEqual(nw('5–10'), [5, 10]);
  assert.deepEqual(nw('abc–5'), [5]);
});

test('numbersWritten: stays linear on adversarial text', () => {
  for (const unit of ['1,', '.5', '–', '1.', '1.2.3.', '–.5']) {
    const t = unit.repeat(Math.ceil(200000 / unit.length));
    const time = () => { const t0 = performance.now(); numbersWritten(t); return performance.now() - t0; };
    const ms = Math.min(time(), time(), time()); // best of 3, so one busy moment does not red it
    // measured 2026-12-22: linear 13-70 ms quiet, up to 390 ms at load ~30 (518 ms once in a full suite); deliberate quadratic versions 2.1 s, 19 s and 30 s
    assert.ok(ms < 1500, `${unit} took ${ms} ms`);
  }
});

test('numbersWritten: Indian grouping (all commas, 2-digit middle groups, last group 3) is one number', () => {
  assert.deepEqual(nw('1,00,000'), [100000]);
  assert.deepEqual(nw('12,34,567'), [1234567]);
  assert.deepEqual(nw('1,23,45,678'), [12345678]);
  assert.deepEqual(nw('1,234,567'), [1234567]);
  assert.deepEqual(nw('12,34,56'), [12, 34, 56]);
  assert.deepEqual(nw('1,2,3'), [1, 2, 3]);
  assert.deepEqual(nw('1,234,5'), [1, 5, 234]);
  assert.deepEqual(nw('123,45,678'), [45, 123, 678]);
  assert.deepEqual(nw('1.00.000'), [0, 1]);
});

test('numbersWritten: a leading dot does not fire after an ellipsis', () => {
  assert.deepEqual(nw('wait...5 seconds'), [5]);
  assert.deepEqual(nw('see…5'), [5]);
  assert.deepEqual(nw('loading... .5'), [0.5]);
  assert.deepEqual(nw('.5'), [0.5]);
  assert.deepEqual(nw('-.5'), [-0.5, 0.5]);
  assert.deepEqual(nw('costs 5.\n.5'), [0.5, 5]);
});
