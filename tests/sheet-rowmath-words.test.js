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

// a table check's row filter is on the card before the person signs (branch review 2026-12-23). bareguard 0.44.0: every table op takes a `range`; only rowMath takes a `where`.
const TABLE_OPS = /** @type {[string, Record<string, unknown>, string][]} */ ([
  ['noEmpty', { column: 'Item' }, 'no empty Item'],
  ['noDuplicates', { column: 'Item' }, 'no duplicate Item'],
  ['allNumbers', { column: 'Qty' }, 'every Qty is a number'],
  ['allDates', { column: 'Day' }, 'every Day is a date'],
  ['rowCount', { n: 8 }, 'the sheet has 8 rows'],
  ['noEmptyRows', {}, 'no empty rows'],
  ['rowMath', { fn: 'mul', a: 'Qty', b: 'Price', result: 'Total' }, 'Total is Qty times Price on every row'],
]);

test('each table op says its row range, and reads as before without one; the worker ask never says it twice', () => {
  assert.deepEqual(TABLE_OPS.map(([op]) => op).sort(), Object.keys(/** @type {any} */ (rubricVocabulary).rules.table.ops).sort(), 'a new table op fails here');
  for (const [op, fields, words] of TABLE_OPS) {
    const check = { rule: 'table', table: 's', op, ...fields };
    const ranged = { ...check, range: { from: 2, to: 3 } };
    assert.equal(sheetCheckSentence(check), words);
    assert.equal(sheetCheckSentence(ranged), `${words} from row 2 to row 3`);
    assert.equal(sheetCheckSentence(ranged, { answer: true }), `${words} from row 2 to row 3`);
  }
});

test('the where of a row math check, alone and with a range (the one table op that takes a where)', () => {
  const where = [{ column: 'Status', cmp: 'equals', value: 'paid' }];
  assert.equal(sheetCheckSentence(math({ where })), 'Total is Qty times Price on every row where Status is "paid"');
  assert.equal(sheetCheckSentence(math({ where, range: { from: 2, to: 3 } })), 'Total is Qty times Price on every row from row 2 to row 3 where Status is "paid"');
});
