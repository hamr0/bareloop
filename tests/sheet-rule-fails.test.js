// fwdloop M25 am1b and am1c (tag v0.47.0): a file check a `~` rule holds that already fails on the draft's sheet STOPS the draft, naming line, rule and rows; a check that reads a column of unclear numbers as
// numbers is refused in fwd's sentence. Real builder, real bareguard, real drafting loop (`authorCloseForJob`), fake model, $0.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { authorCloseForJob } from '../src/authorjob.js';
import { proveRubricInputs } from '../src/source.js';
import { RUBRIC_LANG } from '../src/authoring.js';
import { ROW_EDIT_TOOL } from '../src/rowedit.js';
import { parseCsv, sheetTable } from '../src/csv.js';
import { buildSheetLine } from '../src/sheetbuild.js';
import { draftStopText, redsRecord } from '../src/authorreadout.js';
import { reply } from './helpers.js';

/** @type {string[]} */ const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'sheet-fails-')); made.push(d); return d; };
const tbl = (/** @type {string} */ s) => sheetTable(parseCsv(s));
const RULE = 'Total is Amount times Qty';
const GOOD = 'Item,Amount,Qty,Total\nA,2,3,6\nB,4,5,20\n';
const WRONG = 'Item,Amount,Qty,Total\nA,2,3,7\nB,4,5,20\n';
const MATH = { line: 1, rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Amount', b: 'Qty', result: 'Total', covers: [1] };
const LINE = { n: 1, text: 'Check the sales', rule: RULE, rules: [RULE] };
const SENTENCE = 'Row 2 breaks your rule "Total is Amount times Qty" (line 1). Fix row 2 in the sheet and draft again.';
const TWO_WAYS = (/** @type {string} */ a, /** @type {string} */ b) => `The Amount column writes decimals in two ways, like "${a}" and "${b}", so code can't check it as numbers. Write them all one way, then draft again.`;
const UNCLEAR = (/** @type {string} */ cell) => `The Amount column has numbers like "${cell}" that could mean 1250 or 1.25, so code can't check it as numbers. Write them without the mark (1250) or with decimals (1,250.00 or 1.250,00), then draft again.`;

test('builder: a failing file check a rule holds is listed in ruleFails with its rows, never moved to Not checked; a failing one no rule names is refused as before', async () => {
  const held = await buildSheetLine({ line: LINE, tables: { sales: tbl(WRONG) }, suggestions: [MATH] });
  assert.deepEqual(held.ruleFails.map((f) => [f.line, f.rule, f.text, f.table, f.rows]), [[1, 1, RULE, 'sales', [2]]]);
  assert.deepEqual(held.refused, []);
  const free = await buildSheetLine({ line: LINE, tables: { sales: tbl(WRONG) }, suggestions: [{ ...MATH, covers: [] }] });
  assert.deepEqual(free.ruleFails, []);
  assert.deepEqual(free.refused.map((r) => r.helper), ['runTableChecks']);
});

/** the real drafting loop over one CSV, the model suggesting `tries[k]` on its k-th row-edit turn (the last one repeats) */
async function draft(/** @type {string} */ csv, /** @type {{edits?: any[], sheetChecks: any[]}[]} */ tries, rule = RULE) {
  const file = join(tmp(), 'sales.csv');
  writeFileSync(file, csv);
  const proved = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into: join(tmp(), 'seed') });
  if (!proved.ok) throw new Error(proved.error);
  const calls = { look: 0, edit: 0 };
  const provider = { async generate() { calls.look += 1; return reply({ text: JSON.stringify({ facts: [] }), costUsd: 0.001 }); } };
  const r = await authorCloseForJob({
    answers: { 1: `1. Check the sales\n   ~ ${rule}` }, verdictType: 'soft-green', repoPath: proved.prep.tree, lang: RUBRIC_LANG,
    jobLines: [{ n: 1, text: 'Check the sales', rule, rules: [rule] }], inputs: [{ n: 1, label: 'sales', value: file }], writeScope: ['output/'], provider, ceilingUsd: 1,
    generate: async () => { throw new Error('no drafting-model call'); },
    editGenerate: async (_m, tools) => {
      const t = tries[Math.min(calls.edit, tries.length - 1)];
      calls.edit += 1;
      await tools.find((x) => x.name === ROW_EDIT_TOOL).execute({ edits: t.edits ?? [], sheetChecks: t.sheetChecks });
      return { text: '', error: null, msgs: [], metrics: { costUsd: 0.01, unpricedRounds: 0 } };
    },
  });
  return { r, calls };
}

test('the draft stops on a wrong row, naming line, rule and row, with no close; the fixed sheet drafts with the rule as [you]', async () => {
  const bad = await draft(WRONG, [{ sheetChecks: [MATH] }]);
  assert.equal(bad.r.ok, false);
  assert.equal(bad.r.stop, 'sheet-rule-fails');
  assert.deepEqual(bad.r.reds.map((x) => x.detail), [SENTENCE]);
  assert.equal(bad.calls.edit, 1, 'no revise is paid: no try can change the sheet');
  const said = draftStopText({ stop: 'sheet-rule-fails', reds: bad.r.reds, spend: { knownUsd: 0.01, spendComplete: true } });
  assert.equal(said.split('\n')[0], SENTENCE);
  assert.doesNotMatch(said, /sheet-rule-fails|no wording/);
  const good = await draft(GOOD, [{ sheetChecks: [MATH] }]);
  assert.equal(good.r.ok, true, JSON.stringify(good.r.reds));
  assert.equal(good.r.closeDecl.list.find((/** @type {any} */ x) => x.key === 'L1.~1')?.by, 'you');
});

test('a failing rule check that arrives on a REVISE still stops the draft: the earlier try is not kept', async () => {
  const { r, calls } = await draft(WRONG, [{ edits: [{ op: 'no-such-op' }], sheetChecks: [{ line: 1, rule: 'table', table: 'sales', op: 'noDuplicates', column: 'Item', covers: [] }] }, { sheetChecks: [MATH] }]);
  assert.equal(calls.edit, 2);
  assert.equal(r.ok, false);
  assert.equal(r.stop, 'sheet-rule-fails');
});

test('am1c: a check that reads a column of unclear numbers is refused in the sentence alone; a clear comma column and a text check are unchanged', async () => {
  const unclear = 'Item;Amount;Qty;Total\nA;1,250;1;1,250\nB;2,500;1;2,500\n';
  const rules = ['Amount is over 1000'];
  const line = { n: 1, text: 'List the sales', rule: rules[0], rules };
  const over = { rule: 'table', table: 'sales', op: 'allNumbers', column: 'Amount', covers: [1] };
  for (const s of [over, { rule: 'cells', table: 'sales', claim: 'x', op: 'rows', where: [{ column: 'Amount', cmp: 'gt', value: 1000 }], covers: [1] }]) {
    const b = await buildSheetLine({ line, tables: { sales: tbl(unclear) }, suggestions: [s] });
    assert.deepEqual(b.checks, [], s.op);
    assert.deepEqual(b.ruleFails, []);
    assert.equal(b.rows[0].reason, UNCLEAR('1,250'), s.op);
  }
  const text = await buildSheetLine({ line, tables: { sales: tbl(unclear) }, suggestions: [{ rule: 'table', table: 'sales', op: 'noDuplicates', column: 'Amount', covers: [1] }] });
  assert.equal(text.ruleRows.length, 1);
  const clear = await buildSheetLine({ line, tables: { sales: tbl('Item;Amount\nA;1250,50\nB;2.500,00\n') }, suggestions: [over] });
  assert.equal(clear.ruleRows.length, 1);
  const mixed = await buildSheetLine({ line, tables: { sales: tbl('Item;Amount\nA;12,50\nB;8.50\n') }, suggestions: [over] });
  assert.deepEqual(mixed.checks, []);
  assert.equal(mixed.rows[0].reason, TWO_WAYS('12,50', '8.50'));
});

test('am1c: an unclear cell says its own two readings; both styles name one of each; a cell with one reading is not given two', async () => {
  const s = { rule: 'table', table: 'sales', op: 'allNumbers', column: 'Amount', covers: [1] };
  const reason = async (/** @type {string[]} */ cells) => (await buildSheetLine({ line: { n: 1, text: 'Check', rules: ['every Amount is a number'] }, tables: { sales: tbl(`Item;Amount\n${cells.map((c) => `A;${c}`).join('\n')}\n`) }, suggestions: [s] })).rows[0].reason;
  const two = (/** @type {string} */ cell, /** @type {string} */ a, /** @type {string} */ b, /** @type {string} */ en, /** @type {string} */ de) => `The Amount column has numbers like "${cell}" that could mean ${a} or ${b}, so code can't check it as numbers. Write them without the mark (${a}) or with decimals (${en} or ${de}), then draft again.`;
  assert.equal(await reason(['12,500', '2,500']), two('12,500', '12500', '12.5', '12,500.00', '12.500,00'));
  assert.equal(await reason(['1.250']), two('1.250', '1250', '1.25', '1,250.00', '1.250,00'));
  assert.equal(await reason(['-12,500']), two('-12,500', '-12500', '-12.5', '-12,500.00', '-12.500,00'));
  // a cell with one reading only is passed over for one with two
  assert.equal(await reason(['1,250,000', '12,500']), two('12,500', '12500', '12.5', '12,500.00', '12.500,00'));
  assert.equal(await reason(['1,250,000']), 'The Amount column has numbers like "1,250,000" that don\'t say which mark is the decimal, so code can\'t check it as numbers. Write them without thousands marks or with two decimals (1,250.00 or 1.250,00), then draft again.');
  // clear cells of both styles: one of each, also beside a plain number and an unclear cell
  assert.equal(await reason(['640', '1,250', '1,250.00', '2.300,50']), TWO_WAYS('1,250.00', '2.300,50'));
});

test('am1c: the sentence for "1,250" is as it was', async () => {
  const b = await buildSheetLine({ line: { n: 1, text: 'Check', rules: ['every Amount is a number'] }, tables: { sales: tbl('Item;Amount\nA;1,250\n') }, suggestions: [{ rule: 'table', table: 'sales', op: 'allNumbers', column: 'Amount', covers: [1] }] });
  assert.equal(b.rows[0].reason, UNCLEAR('1,250'));
});

test('the drafting log words a sheet stop with the person\'s own sentence, never "no plain wording yet"', () => {
  for (const signing of [false, true]) {
    const [rec] = redsRecord([{ code: 'sheet-rule-fails', path: 'inputs', detail: SENTENCE }], { signing });
    assert.equal(rec.plain, SENTENCE, `signing ${signing}`);
    assert.equal(rec.kind, 'sheet-rule-fails');
  }
});
