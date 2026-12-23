// hamr 2026-12-23: a row-math check reads as a sentence built from its typed fields (never model text), and code's row count is named as the AI's. Every `fn` bareguard has is covered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rubricVocabulary } from 'bareguard';
import { sheetCheckSentence } from '../src/sheetchecks.js';
import { sheetCheckName } from '../src/sheetrows.js';

const math = (/** @type {Record<string, unknown>} */ more = {}) => ({ rule: 'table', table: 's', op: 'rowMath', fn: 'mul', a: 'Qty', b: 'Price', result: 'Total', ...more });

test('the five row-math functions, each in words', () => {
  assert.equal(sheetCheckSentence(math({ fn: 'add' })), 'Total is Qty plus Price on every row');
  assert.equal(sheetCheckSentence(math({ fn: 'sub' })), 'Total is Qty minus Price on every row');
  assert.equal(sheetCheckSentence(math()), 'Total is Qty times Price on every row');
  assert.equal(sheetCheckSentence(math({ fn: 'div' })), 'Total is Qty divided by Price on every row');
  assert.equal(sheetCheckSentence(math({ fn: 'pct' })), 'Total is Qty as a percent of Price on every row');
});

test('every fn bareguard signs has words: a new one fails here, never reads as a code', () => {
  const fns = /** @type {any} */ (rubricVocabulary).rules.table.fields.fn.enum;
  assert.ok(fns.length >= 5);
  for (const fn of fns) assert.doesNotMatch(sheetCheckSentence(math({ fn })), /rowMath|undefined|table/, fn);
});

test('a constant b, a where, a row range, a tolerance and allowEmpty are all said', () => {
  assert.equal(sheetCheckSentence(math({ b: { const: 2 } })), 'Total is Qty times 2 on every row');
  assert.equal(sheetCheckSentence(math({ where: [{ column: 'Status', cmp: 'equals', value: 'paid' }] })), 'Total is Qty times Price on every row where Status is "paid"');
  assert.equal(sheetCheckSentence(math({ range: { from: 2, to: 9 } })), 'Total is Qty times Price on every row from row 2 to row 9');
  assert.equal(sheetCheckSentence(math({ tolerance: 0.5 })), 'Total is Qty times Price on every row (within 0.5)');
  assert.equal(sheetCheckSentence(math({ allowEmpty: true })), 'Total is Qty times Price on every row (a blank Qty or Price counts as 0)');
  assert.equal(sheetCheckSentence(math({ allowEmpty: false })), 'Total is Qty times Price on every row');
  assert.equal(sheetCheckSentence(math({ b: { const: 2 }, range: { from: 2, to: 9 }, where: [{ column: 'Qty', cmp: 'gt', value: 1 }], tolerance: 0, allowEmpty: true })),
    'Total is Qty times 2 on every row from row 2 to row 9 where Qty > 1 (within 0; a blank Qty counts as 0)');
});

test('the name of code\'s row count is "AI\'s row count"; the table row count keeps "row count"', () => {
  assert.equal(sheetCheckName({ rule: 'cells', op: 'rowCount' }), "AI's row count");
  assert.equal(sheetCheckName({ rule: 'table', op: 'rowCount', n: 8 }), 'row count');
});
