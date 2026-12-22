// hamr 2026-12-07 (bareguard 0.43 per-column `decimals`, ruling #89): a check that makes bareguard read numbers from a decimal-comma column is BUILT with `decimals: [{column, decimal: ','}]`
// for that column and for no other (a dot column's check keeps its bytes and its signed hash). ONE owner decides which columns: `commaNumberColumns` (src/sheetchecks.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRubric, checkStep, tableSha, rubricSha } from 'bareguard';
import { parseCsv, sheetTable } from '../src/csv.js';
import { buildSheetLine } from '../src/sheetbuild.js';
import { commaNumberColumns, bareguardChecks } from '../src/sheetchecks.js';
import { gradedChecks } from '../src/sheetclaims.js';

const CSV = 'Item;Status;Amount\nTea;unpaid;1.250,00\nMilk;paid;12,50\nBread;unpaid;640,00\nEggs;paid;3,20\n';
const tables = { t: sheetTable(parseCsv(CSV)) };
const DEC = [{ column: 'Amount', decimal: ',' }];
const line = (/** @type {string} */ rule) => ({ n: 2, text: 'list the rows', rule, rules: [rule] });
const rows = (/** @type {any[]} */ where) => ({ rule: 'cells', table: 't', claim: 'x', op: 'rows', where, covers: [1] });
/** grade one built check against a table with bareguard's real checkStep */
async function grade(/** @type {any} */ check, /** @type {any} */ output, /** @type {any} */ tbl = tables.t) {
  const rubric = createRubric({ schema: 1, goal: 'sheet', inputs: [{ name: 't', sha256: /** @type {string} */ (tableSha(tbl)) }], checkpoints: { s: { gating: true, checks: gradedChecks([check]) } }, maxReds: 3 });
  return (await checkStep(rubric, 's', output, { inputs: {}, tables: { t: tbl } })).verdict;
}

test('a number cmp on a decimal-comma column is BUILT with decimals for that column; rows 2 and 4 are over 500', async () => {
  const r = await buildSheetLine({ line: line('only rows where Amount is over 500'), tables, suggestions: [rows([{ column: 'Amount', cmp: 'gt', value: 500 }])] });
  assert.equal(r.rows[0].state, 'built');
  assert.deepEqual(r.checks[0].decimals, DEC);
  assert.equal(await grade(r.checks[0], { [r.checks[0].claim]: { rows: [2, 4] } }), 'green');
  assert.notEqual(await grade(r.checks[0], { [r.checks[0].claim]: { rows: [2, 3] } }), 'green');
});
test('a sum over a comma column grades green with the right total and red with a wrong one (1.250,00 + 12,50 + 640,00 + 3,20 = 1905.7)', async () => {
  const sum = { rule: 'cells', table: 't', claim: 's', op: 'sum', column: 'Amount', covers: [1] };
  const r = await buildSheetLine({ line: line('the total of Amount'), tables, suggestions: [sum] });
  assert.equal(r.rows[0].state, 'built');
  assert.deepEqual(r.checks[0].decimals, DEC);
  assert.equal(await grade(r.checks[0], { [r.checks[0].claim]: { value: 1905.7 } }), 'green');
  assert.notEqual(await grade(r.checks[0], { [r.checks[0].claim]: { value: 1905.8 } }), 'green');
});
test('a space-thousands comma column (1 250,00) reads too', async () => {
  const sp = { t: sheetTable(parseCsv('Item;Amount\nTea;1 250,00\nMilk;12,50\n')) };
  const sum = { rule: 'cells', table: 't', claim: 's', op: 'sum', column: 'Amount', covers: [1] };
  const r = await buildSheetLine({ line: line('the total of Amount'), tables: sp, suggestions: [sum] });
  assert.equal(r.rows[0].state, 'built');
  assert.equal(await grade(r.checks[0], { [r.checks[0].claim]: { value: 1262.5 } }, sp.t), 'green');
});
test('a rule over a text Status column builds with NO decimals', async () => {
  const r = await buildSheetLine({ line: line('only unpaid rows'), tables, suggestions: [rows([{ column: 'Status', cmp: 'equals', value: 'unpaid' }])] });
  assert.equal(r.rows[0].state, 'built');
  assert.equal('decimals' in r.checks[0], false);
});
test('sumIf / countIf: a text where adds no decimals; a number where on the comma column carries them, and the graded rows check carries them only for the where', async () => {
  const sum = (/** @type {any[]} */ where) => ({ rule: 'cells', table: 't', claim: 's', op: 'sumIf', column: 'Amount', where, covers: [1] });
  const ok = await buildSheetLine({ line: line('total of unpaid rows'), tables, suggestions: [sum([{ column: 'Status', cmp: 'equals', value: 'unpaid' }])] });
  assert.equal(ok.checks.filter((c) => c.row !== 'default').length, 1);
  assert.equal('decimals' in ok.checks[0], false);
  const num = await buildSheetLine({ line: line('total of rows over 500'), tables, suggestions: [sum([{ column: 'Amount', cmp: 'gt', value: 500 }])] });
  assert.equal(num.rows[0].state, 'built');
  assert.deepEqual(num.checks[0].decimals, DEC);
  const graded = gradedChecks(num.checks)[0];
  assert.equal(graded.op, 'rows');
  assert.deepEqual(graded.decimals, DEC);
  assert.equal(await grade(num.checks[0], { [num.checks[0].claim]: { rows: [2, 4] } }), 'green');
});
test('the owner: which columns bareguard reads as numbers and the sheet writes with a comma', () => {
  const c = (/** @type {any} */ o) => commaNumberColumns({ rule: 'cells', table: 't', claim: 'x', ...o }, tables.t);
  for (const op of ['sum', 'average', 'median', 'min', 'max', 'percentOfTotal', 'groupTotals', 'topN']) assert.deepEqual(c({ op, column: 'Amount' }), ['Amount'], op);
  assert.deepEqual(c({ op: 'count', column: 'Amount' }), []);
  assert.deepEqual(c({ op: 'sum', column: 'Item' }), []);
  assert.deepEqual(commaNumberColumns({ rule: 'table', table: 't', op: 'allNumbers', column: 'Amount' }, tables.t), ['Amount']);
  assert.deepEqual(commaNumberColumns({ rule: 'table', table: 't', op: 'rowMath', fn: 'add', a: 'Item', b: 'Amount', result: 'Status' }, tables.t), ['Amount']);
  assert.deepEqual(c({ op: 'found', column: 'Amount', needle: '12', valueKind: 'number' }), ['Amount']);
  assert.deepEqual(c({ op: 'found', column: 'Amount', needle: '12,50', valueKind: 'text' }), []);
});
test('a dot-style number column is untouched: the check is byte-identical (no decimals field, same signed hash as the check without the field)', async () => {
  const dot = { t: sheetTable(parseCsv('Item,Amount\nTea,12.50\nMilk,640.00\n')) };
  const r = await buildSheetLine({ line: line('only rows where Amount is over 500'), tables: dot, suggestions: [rows([{ column: 'Amount', cmp: 'gt', value: 500 }])] });
  assert.equal(r.checks.filter((c) => c.row !== 'default').length, 1);
  assert.equal('decimals' in r.checks[0], false);
  const spec = (/** @type {any} */ c) => createRubric({ schema: 1, goal: 'g', inputs: [{ name: 't', sha256: /** @type {string} */ (tableSha(dot.t)) }], checkpoints: { s: { gating: true, checks: bareguardChecks([c]) } }, maxReds: 3 });
  assert.equal(rubricSha(spec(r.checks[0])), rubricSha(spec({ ...rows([{ column: 'Amount', cmp: 'gt', value: 500 }]), id: r.checks[0].id, claim: r.checks[0].claim })));
});
test('a model-supplied decimals is never kept: code alone decides the style', async () => {
  const dot = { t: sheetTable(parseCsv('Item,Amount\nTea,12.50\nMilk,640.00\n')) };
  const r = await buildSheetLine({ line: line('only rows where Amount is over 500'), tables: dot, suggestions: [{ ...rows([{ column: 'Amount', cmp: 'gt', value: 500 }]), decimals: DEC }] });
  assert.equal('decimals' in r.checks[0], false);
});
test('guard: only src/sheetchecks.js decides it (sheetbuild.js calls it, no other src file)', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const hits = readdirSync(dir).filter((f) => f.endsWith('.js') && /commaNumberColumn/.test(readFileSync(join(dir, f), 'utf8'))).sort();
  assert.deepEqual(hits, ['sheetbuild.js', 'sheetchecks.js']);
});
