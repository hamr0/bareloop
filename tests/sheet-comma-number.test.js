// hamr 2026-12-06 (garbage in, garbage out; read what is clear, never guess; be honest about our checks): bareguard 0.41 reads dot-style numbers only, so a check that makes bareguard read numbers from a
// decimal-comma column is never built (interim, until bareguard ships a signed per-column decimal): the rule reads Not checked with ONE plain reason. ONE owner decides it: `commaNumberColumn` (src/sheetchecks.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, sheetTable } from '../src/csv.js';
import { buildSheetLine } from '../src/sheetbuild.js';
import { commaNumberColumn } from '../src/sheetchecks.js';
import { refusalWords } from '../src/refusalwords.js';

const CSV = 'Item;Status;Amount\nTea;unpaid;1.250,00\nMilk;paid;12,50\nBread;unpaid;640,00\nEggs;paid;3,20\n';
const tables = { t: sheetTable(parseCsv(CSV)) };
const WHY = 'column "Amount" writes numbers with a decimal comma; number checks on it come later';
const line = (/** @type {string} */ rule) => ({ n: 2, text: 'list the rows', rule, rules: [rule] });
const rows = (/** @type {any[]} */ where) => ({ rule: 'cells', table: 't', claim: 'x', op: 'rows', where, covers: [1] });

test('a rule over a number cmp on a decimal-comma column is Not checked with the plain reason', async () => {
  const r = await buildSheetLine({ line: line('only rows where Amount is over 500'), tables, suggestions: [rows([{ column: 'Amount', cmp: 'gt', value: 500 }])] });
  assert.equal(r.checks.length, 0);
  assert.equal(r.rows[0].state, 'not-checked');
  assert.equal(r.rows[0].reason, WHY);
  assert.equal(r.rows[0].reason, refusalWords('sheet-build', 'comma-column', { column: 'Amount' }));
});
test('a rule over a text Status column still builds', async () => {
  const r = await buildSheetLine({ line: line('only unpaid rows'), tables, suggestions: [rows([{ column: 'Status', cmp: 'equals', value: 'unpaid' }])] });
  assert.equal(r.checks.length, 1);
  assert.equal(r.rows[0].state, 'built');
});
test('sumIf / countIf are graded as the rows check of their where: a text where builds even when the summed column is comma style; a number where on it does not', async () => {
  const sum = (/** @type {any[]} */ where) => ({ rule: 'cells', table: 't', claim: 's', op: 'sumIf', column: 'Amount', where, covers: [1] });
  const ok = await buildSheetLine({ line: line('total of unpaid rows'), tables, suggestions: [sum([{ column: 'Status', cmp: 'equals', value: 'unpaid' }])] });
  assert.equal(ok.checks.length, 1);
  const no = await buildSheetLine({ line: line('total of rows over 500'), tables, suggestions: [sum([{ column: 'Amount', cmp: 'gt', value: 500 }])] });
  assert.equal(no.checks.length, 0);
  assert.equal(no.rows[0].reason, WHY);
});
test('the owner: which ops read the column as numbers', () => {
  const c = (/** @type {any} */ o) => commaNumberColumn({ rule: 'cells', table: 't', claim: 'x', ...o }, tables.t);
  for (const op of ['sum', 'average', 'median', 'min', 'max', 'percentOfTotal', 'groupTotals', 'topN']) assert.equal(c({ op, column: 'Amount' }), 'Amount', op);
  assert.equal(c({ op: 'count', column: 'Amount' }), null);
  assert.equal(c({ op: 'sum', column: 'Item' }), null);
  assert.equal(commaNumberColumn({ rule: 'table', table: 't', op: 'allNumbers', column: 'Amount' }, tables.t), 'Amount');
  assert.equal(commaNumberColumn({ rule: 'table', table: 't', op: 'rowMath', fn: 'add', a: 'Item', b: 'Amount', result: 'Status' }, tables.t), 'Amount');
  assert.equal(c({ op: 'found', column: 'Amount', needle: '12', valueKind: 'number' }), 'Amount');
  assert.equal(c({ op: 'found', column: 'Amount', needle: '12,50', valueKind: 'text' }), null);
});
test('a dot-style number column is untouched', async () => {
  const dot = { t: sheetTable(parseCsv('Item,Amount\nTea,12.50\nMilk,640.00\n')) };
  const r = await buildSheetLine({ line: line('only rows where Amount is over 500'), tables: dot, suggestions: [rows([{ column: 'Amount', cmp: 'gt', value: 500 }])] });
  assert.equal(r.checks.length, 1);
});
test('guard: only src/sheetchecks.js decides it (sheetbuild.js calls it, no other src file)', () => {
  const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const hits = readdirSync(dir).filter((f) => f.endsWith('.js') && /commaNumberColumn/.test(readFileSync(join(dir, f), 'utf8'))).sort();
  assert.deepEqual(hits, ['sheetbuild.js', 'sheetchecks.js']);
});
