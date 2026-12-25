// F453 (live run mxcc800h; POC .claude/scratch/boxwords/PREREG.md): the goal showed each answer box's SHAPE only, so a box that checked "unpaid" was answered as unpaid AND over 500. Every graded box now gets one
// line saying what it holds, in the words of `sheetCheckSentence` (src/sheetchecks.js), the one owner; never the answer, an op name or the check's JSON. $0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rubricVocabulary, createRubric, checkStep, tableSha } from 'bareguard';
import { parseCsv, sheetTable } from '../src/csv.js';
import { sheetBrief } from '../src/sheetclaims.js';
import { sheetCheckSentence } from '../src/sheetchecks.js';
import { lineBriefs } from '../src/rubricstep.js';

const CELLS = /** @type {any} */ (rubricVocabulary).rules.cells.ops;
const cell = (/** @type {Record<string, unknown>} */ more) => ({ id: 'c', rule: 'cells', table: 't', claim: 'c', ...more });
const answer = (/** @type {any} */ c) => sheetCheckSentence(c, { answer: true });
const iso = [{ column: 'Due', format: 'YYYY-MM-DD' }];
const paid = [{ column: 'Status', cmp: 'equals', value: 'paid' }];

test('every cells op bareguard signs has a sentence: a new one fails here, never reads as a code', () => {
  assert.ok(Object.keys(CELLS).length >= 24);
  for (const [op, def] of Object.entries(CELLS)) {
    const c = /** @type {any} */ (def).example.check;
    for (const s of [sheetCheckSentence(c), answer(c)]) {
      assert.equal(s.startsWith(`cells ${op}`), false, `${op}: ${s}`);
      assert.doesNotMatch(s, /\b(countEmpty|countIf|sumIf|averageIf|uniqueCount|groupTotals|percentOfTotal|topN|daysSince|daysBetween|rowCount)\b|undefined|\[object/, `${op}: ${s}`);
    }
  }
});

test('the ops that had no sentence now read from their typed fields', () => {
  const says = (/** @type {Record<string, unknown>} */ more, /** @type {string} */ words) => assert.equal(sheetCheckSentence(cell(more)), words);
  says({ op: 'countEmpty', column: 'Tax' }, 'count of blank Tax cells');
  says({ op: 'median', column: 'Amount' }, 'the median of Amount');
  says({ op: 'min', column: 'Amount' }, 'the smallest Amount');
  says({ op: 'max', column: 'Total', where: paid }, 'the largest Total where Status is "paid"');
  says({ op: 'found', column: 'Id', needle: 'a2' }, 'whether any Id cell is exactly "a2"');
  says({ op: 'found', column: 'Amount', needle: '600', valueKind: 'number' }, 'whether any Amount cell is exactly 600');
  says({ op: 'lookup', column: 'Amount', keyColumn: 'Id', keyValue: 'a1', valueKind: 'number' }, 'Amount on the row where Id is "a1"');
  says({ op: 'topN', column: 'Total', n: 3 }, 'rows with the 3 largest Total');
  says({ op: 'topN', column: 'Total', n: 1, order: 'asc' }, 'row with the smallest Total');
  says({ op: 'topN', column: 'Total', n: 2, ties: 'all' }, 'rows with the 2 largest Total (every row tied for last place included)');
  says({ op: 'uniqueCount', column: 'Cat' }, 'count of different Cat values (blank cells are not counted)');
  says({ op: 'duplicates', column: 'Cat' }, 'Cat values that appear more than once');
  says({ op: 'groupTotals', column: 'Amount', groupColumn: 'Cat' }, 'total of Amount for each Cat');
  says({ op: 'percentOfTotal', column: 'Amount', where: paid }, 'percent of the Amount total that is in rows where Status is "paid"');
  says({ op: 'daysBetween', from: { column: 'Due', row: 2 }, to: { column: 'Due', row: 3 }, dateFormats: iso }, 'days from the Due on row 2 to the Due on row 3');
  says({ op: 'earliest', column: 'Due', dateFormats: iso }, 'the earliest Due');
  says({ op: 'latest', column: 'Due', dateFormats: iso }, 'the latest Due');
  says({ op: 'max', column: 'Total', range: { from: 2, to: 9 }, where: paid }, 'the largest Total from row 2 to row 9 where Status is "paid"');
  says({ op: 'percentOfTotal', column: 'Amount', where: paid, range: { from: 2, to: 9 } }, 'percent of the Amount total from row 2 to row 9 that is in rows where Status is "paid"');
});

test('the answer words add what the card leaves out: band limits, the date cell, blank rows, the date form', () => {
  const bands = [{ name: 'Current', lte: 0 }, { name: '1-30', gte: 1, lte: 30 }, { name: 'late', gt: 30, lt: 90 }, { name: 'very late', gte: 90 }, { name: 'ahead', lt: -5 }];
  const band = cell({ op: 'band', column: 'Due', asOf: '2026-10-31', dateFormats: iso, bands });
  assert.equal(sheetCheckSentence(band), 'band on Due as of 2026-10-31: Current, 1-30, late, very late, ahead');
  assert.equal(answer(band), 'band on Due as of 2026-10-31: Current (0 or less), 1-30 (1 to 30), late (over 30 and under 90), very late (90 or more), ahead (under -5) (the numbers are days from Due to 2026-10-31, below 0 when Due is later)');
  assert.equal(answer({ ...band, allowEmpty: true, bands: [bands[1]] }), 'band on Due as of 2026-10-31: 1-30 (1 to 30) (the numbers are days from Due to 2026-10-31, below 0 when Due is later) (rows with a blank Due are left out)');
  assert.equal(answer(cell({ op: 'daysSince', column: 'Due', asOf: '2026-10-31', dateFormats: iso, allowEmpty: true })), 'days since Due as of 2026-10-31 (below 0 when Due is later) (rows with a blank Due are left out)');
  const one = cell({ op: 'daysSince', cell: { column: 'Due', row: 5 }, asOf: '2026-10-31', dateFormats: iso });
  assert.equal(sheetCheckSentence(one), 'days since a date cell as of 2026-10-31 (below 0 when Due is later)');
  assert.equal(answer(one), 'days since the Due on row 5 as of 2026-10-31 (below 0 when Due is later)');
  const ranged = cell({ op: 'sum', column: 'Total', range: { from: 2, to: 9 } });
  assert.equal(sheetCheckSentence(ranged), 'sum of Total from row 2 to row 9');
  assert.equal(answer(ranged), 'sum of Total from row 2 to row 9');
  assert.equal(answer(cell({ op: 'max', column: 'Total', range: { from: 2, to: 9 } })), 'the largest Total from row 2 to row 9', 'a sentence that says its range once');
  assert.equal(answer(cell({ op: 'earliest', column: 'Due', dateFormats: iso })), 'the earliest Due, written as the sheet writes it');
  assert.equal(answer(cell({ op: 'lookup', column: 'Due', keyColumn: 'Id', keyValue: 'a1', valueKind: 'date', dateFormats: iso })), 'Due on the row where Id is "a1", written as the sheet writes it');
});

test('one line per graded claim: the sum and count of a rows box add no line, two checks of one claim share one, a table check has none', () => {
  const rows = { id: 'r', rule: 'cells', table: 't', claim: 'r', op: 'rows', where: paid };
  const checks = [rows, { ...rows, id: 's', op: 'sumIf', column: 'Amount' }, { ...rows, id: 'n', op: 'countIf' },
    cell({ id: 'a', claim: 'x', op: 'max', column: 'Amount' }), cell({ id: 'b', claim: 'x', op: 'max', column: 'Amount' }),
    cell({ id: 'd', claim: 'y', op: 'min', column: 'Amount' }), cell({ id: 'e', claim: 'y', op: 'max', column: 'Amount' }),
    { id: 't', rule: 'table', table: 't', op: 'noEmptyRows' }];
  assert.deepEqual(sheetBrief(checks).boxes, ['r: rows where Status is "paid"', 'x: the largest Amount', 'y: the smallest Amount; the largest Amount']);
});

test('code\'s row count with a row range says the range instead of the whole sheet', () => {
  assert.deepEqual(sheetBrief([cell({ claim: 'n', op: 'rowCount', range: { from: 2, to: 9 } })]).boxes, ['n: count of rows from row 2 to row 9']);
  assert.deepEqual(sheetBrief([cell({ claim: 'n', op: 'rowCount' })]).boxes, ['n: how many data rows the sheet "t" has, not counting the header.']);
});

test('the lines sit right under the fields of the sheet line', () => {
  const checks = [cell({ id: 'a', claim: 'x', op: 'max', column: 'Amount' })];
  const lines = lineBriefs({ stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [{ text: 's', class: 'sheet', checks }] } }] })[0].text.split('\n');
  const at = lines.findIndex((l) => l.startsWith('  fields: '));
  assert.equal(lines[at + 1], '  x: the largest Amount');
});

// ---- self-review 2026-12-23: what the words lead to is what bareguard grades ----
/** real bareguard on a real parsed sheet: the verdict of one claimed answer */
async function verdict(/** @type {any} */ check, /** @type {string} */ csv, /** @type {any} */ claim) {
  const table = sheetTable(parseCsv(csv));
  const rubric = createRubric({ schema: 1, goal: 'g', inputs: [{ name: 't', sha256: String(tableSha(table)) }], checkpoints: { s: { gating: true, checks: [check] } }, maxReds: 3 });
  return (await checkStep(rubric, 's', { c: claim }, { inputs: {}, tables: { t: table } })).verdict;
}

test('band with asOf: the worker is told the numbers are days to asOf, and that reading grades green, the other way red; the card is unchanged', async () => {
  const check = cell({ op: 'band', column: 'Due', asOf: '2026-10-31', dateFormats: iso, bands: [{ name: 'soon', gte: 0, lte: 30 }, { name: 'other', lt: 0 }] });
  assert.equal(answer(check), 'band on Due as of 2026-10-31: soon (0 to 30), other (under 0) (the numbers are days from Due to 2026-10-31, below 0 when Due is later)');
  assert.equal(sheetCheckSentence(check), 'band on Due as of 2026-10-31: soon, other');
  const csv = 'Id,Due\na,2026-10-01\nb,2026-11-20\n';
  assert.equal(await verdict(check, csv, { bands: { 2: 'soon', 3: 'other' } }), 'green');
  assert.equal(await verdict(check, csv, { bands: { 2: 'other', 3: 'soon' } }), 'red');
  const scoped = { ...check, range: { from: 2, to: 9 }, where: paid, allowEmpty: true };
  assert.equal(answer(scoped), 'band on Due as of 2026-10-31: soon (0 to 30), other (under 0) from row 2 to row 9 where Status is "paid" (the numbers are days from Due to 2026-10-31, below 0 when Due is later) (rows with a blank Due are left out)');
  const plain = cell({ op: 'band', column: 'Amount', bands: [{ name: 'big', gt: 5 }] });
  assert.equal(answer(plain), 'band on Amount: big (over 5)', 'no asOf, nothing added');
});

test('found: the worker is told a whole cell must match, and bareguard grades exactly that', async () => {
  const check = cell({ op: 'found', column: 'Customer', needle: 'SARL' });
  for (const s of [sheetCheckSentence(check), answer(check)]) assert.equal(s, 'whether any Customer cell is exactly "SARL"');
  const part = 'Id,Customer\na,Dupont SARL\n';
  assert.equal(await verdict(check, part, { value: false }), 'green');
  assert.equal(await verdict(check, part, { value: true }), 'red');
  const whole = 'Id,Customer\na,SARL\n';
  assert.equal(await verdict(check, whole, { value: true }), 'green');
  assert.equal(await verdict(check, whole, { value: false }), 'red');
});

test('count: the worker is told blank cells are not counted, and bareguard counts that way; the card is unchanged', async () => {
  const check = cell({ op: 'count', column: 'Price' });
  assert.equal(answer(check), 'count of Price (blank cells are not counted)');
  assert.equal(sheetCheckSentence(check), 'count of Price');
  assert.equal(answer({ ...check, range: { from: 2, to: 9 } }), 'count of Price from row 2 to row 9 (blank cells are not counted)');
  const csv = 'Id,Price\na,1\nb,\nc,3\n';
  assert.equal(await verdict(check, csv, { value: 2 }), 'green');
  assert.equal(await verdict(check, csv, { value: 3 }), 'red');
});
