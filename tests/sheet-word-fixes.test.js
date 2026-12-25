// hamr signed these words 2026-12-24 (build go 2026-12-25; docs/product/ITEM33-BUILD.md "Addendum 2026-12-25b"): a sheet over bareguard's cell cap is told it is too big (not that it is malformed), a unique
// count says blank cells are not counted, and a days count says which way it goes. Words only. Real bareguard, real run-start door, real CSVs. $0, no model.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rubricVocabulary, createRubric, checkStep, tableSha } from 'bareguard';
import { parseCsv, sheetTable } from '../src/csv.js';
import { proveRubricInputs } from '../src/source.js';
import { freezeSheets, recordSheetShas } from '../src/sheetrun.js';
import { sheetCheckReds, sheetCheckSentence } from '../src/sheetchecks.js';

const MOST = /** @type {any} */ (rubricVocabulary).cells.tableMaxCells;
const HEADER = 'Id,Name,Qty,Due';
const csvOf = (/** @type {number} */ rows) => `${HEADER}\n${'a,b,1,2026-01-01\n'.repeat(rows)}`;
const OVER = csvOf(130_000); // 4 columns x 130,000 rows = 520,000 cells
const AT = csvOf(125_000); // exactly 500,000 cells
const RAGGED = `${HEADER}\na,b,1,2026-01-01\na,short\n`;
const TOO_BIG = 'The sheet "sales" is too big to check: 520,000 cells, and the most is 500,000.';
const MALFORMED_RUN = 'Input "sales": the sheet cannot be read as a table (a row with more or fewer cells than the header, or a repeated column name); fix the sheet.';
const MALFORMED_CHECK = 'line 2: bareguard cannot read "sales" as a table (a row with more or fewer cells than the header, or a repeated column name); fix the sheet';
const CHECK = { id: 'n', rule: 'table', table: 'sales', op: 'noEmpty', column: 'Name' };

/** @type {string[]} */
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });

/** the real door's frozen copy of `csv` as the input "sales" */
async function frozen(/** @type {string} */ csv) {
  const dir = mkdtempSync(join(tmpdir(), 'sheet-words-'));
  made.push(dir);
  const file = join(dir, 'sales.csv');
  writeFileSync(file, csv);
  const into = join(dir, 'seed');
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into });
  assert.equal(r.ok, true, JSON.stringify(r));
  return into;
}
const closeDecl = { stages: [{ name: 'line-2', kind: 'rubric-step', params: { step: 2, parts: [{ text: 't', class: 'sheet', checks: [CHECK] }] } }] };

test('bareguard\'s cap is 500,000 cells, and the table of the test sheets are over it, at it and malformed', () => {
  assert.equal(MOST, 500_000);
  assert.equal(tableSha(sheetTable(parseCsv(OVER))), null);
  assert.notEqual(tableSha(sheetTable(parseCsv(AT))), null);
  assert.equal(tableSha(sheetTable(parseCsv(RAGGED))), null);
});

test('run start: a sheet over the cap is told it is too big, with its cells and the most', async () => {
  const r = await freezeSheets({ into: await frozen(OVER), closeDecl });
  assert.equal(r.ok, false);
  assert.ok(!r.ok && r.error.startsWith(`${TOO_BIG} `), !r.ok ? r.error : '');
  assert.match(!r.ok ? r.error : '', /Nothing spent\.$/);
});

test('draft fingerprint: the same sentence, and nothing after it', async () => {
  const r = await recordSheetShas({ into: await frozen(OVER), closeDecl });
  assert.deepEqual(r, { ok: false, error: TOO_BIG });
});

test('draft check test: a sheet over the cap is told it is too big, after the line prefix', () => {
  assert.deepEqual(sheetCheckReds([CHECK], 2, { sales: sheetTable(parseCsv(OVER)) }), [`line 2: ${TOO_BIG}`]);
});

test('a sheet exactly at the cap is not told it is too big', async () => {
  const r = await freezeSheets({ into: await frozen(AT), closeDecl });
  assert.equal(r.ok, true, JSON.stringify(r).slice(0, 300));
  assert.deepEqual(sheetCheckReds([CHECK], 2, { sales: sheetTable(parseCsv(AT)) }), []);
});

test('a small malformed sheet still gets the old sentence at both sites', async () => {
  const r = await recordSheetShas({ into: await frozen(RAGGED), closeDecl });
  assert.deepEqual(r, { ok: false, error: MALFORMED_RUN });
  assert.deepEqual(sheetCheckReds([CHECK], 2, { sales: sheetTable(parseCsv(RAGGED)) }), [MALFORMED_CHECK]);
});

// ---- what the two new brackets claim is what bareguard grades ----
const ISO = [{ column: 'Due', format: 'YYYY-MM-DD' }];
async function verdict(/** @type {any} */ check, /** @type {string} */ csv, /** @type {any} */ claim) {
  const table = sheetTable(parseCsv(csv));
  const rubric = createRubric({ schema: 1, goal: 'g', inputs: [{ name: 't', sha256: String(tableSha(table)) }], checkpoints: { s: { gating: true, checks: [check] } }, maxReds: 3 });
  return (await checkStep(rubric, 's', { c: claim }, { inputs: {}, tables: { t: table } })).verdict;
}

test('uniqueCount: bareguard skips blank cells, and the sentence says so once, after the range', async () => {
  const check = { id: 'c', rule: 'cells', table: 't', claim: 'c', op: 'uniqueCount', column: 'Name' };
  const csv = 'Id,Name\n1,a\n2,\n3,b\n4,a\n';
  assert.equal(await verdict(check, csv, { value: 2 }), 'green');
  assert.equal(await verdict(check, csv, { value: 3 }), 'red');
  for (const opts of [{}, { answer: true }]) {
    assert.equal(sheetCheckSentence(check, opts), 'count of different Name values (blank cells are not counted)');
    assert.equal(sheetCheckSentence({ ...check, range: { from: 2, to: 9 } }, opts), 'count of different Name values from row 2 to row 9 (blank cells are not counted)');
  }
});

test('daysSince: bareguard reads a later date as below 0, and the sentence says so, column and single cell', async () => {
  const check = { id: 'c', rule: 'cells', table: 't', claim: 'c', op: 'daysSince', column: 'Due', asOf: '2026-01-10', dateFormats: ISO };
  const one = { id: 'c', rule: 'cells', table: 't', claim: 'c', op: 'daysSince', cell: { column: 'Due', row: 2 }, asOf: '2026-01-10', dateFormats: ISO };
  const csv = 'Id,Due\n1,2026-01-15\n';
  assert.equal(await verdict(check, csv, { days: { 2: -5 } }), 'green');
  assert.equal(await verdict(check, csv, { days: { 2: 5 } }), 'red');
  assert.equal(await verdict(one, csv, { value: -5 }), 'green');
  assert.equal(await verdict(one, csv, { value: 5 }), 'red');
  for (const opts of [{}, { answer: true }]) assert.equal(sheetCheckSentence(check, opts), 'days since Due as of 2026-01-10 (below 0 when Due is later)');
  assert.equal(sheetCheckSentence(one, { answer: true }), 'days since the Due on row 2 as of 2026-01-10 (below 0 when Due is later)');
});
