// fwdloop M25 am1d (tag v0.47.0): the `.md` report lists each PASSED file check that holds a `~` rule, `- <rule words>: checked on all N rows ✓`. The renderer alone, then the real runner (`main --spec`),
// which hands it the run's own passed rows and the sheet's row count. $0, scripted worker.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { proveRubricInputs } from '../src/source.js';
import { jobSpecHash } from '../src/job.js';
import { main } from '../src/userrun.js';
import { rubricGoal } from '../src/rubricstep.js';
import { CheckBlock } from '../src/checkblock.js';
import { buildSheetChecks } from '../src/sheetbuild.js';
import { parseCsv, sheetTable } from '../src/csv.js';
import { renderRunMd } from '../src/resultmd.js';
import { sheetRowsOf } from '../src/sheetrows.js';
import { scriptedProvider } from './helpers.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SPEC0 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'part5', 'mve5y8fa.resolved-spec.json'), 'utf8'));
const CSV = 'Item,Amount,Qty,Total\nA,2,3,6\nB,4,5,20\n';
const RULE = 'Total is Amount times Qty';
const RULE2 = 'no item is listed twice';
const LINES = [{ n: 1, text: 'Check the sales', rule: `${RULE}; ${RULE2}`, rules: [RULE, RULE2] }];
const MATH = { line: 1, rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Amount', b: 'Qty', result: 'Total', covers: [1] };
const NODUP = { line: 1, rule: 'table', table: 'sales', op: 'noDuplicates', column: 'Item', covers: [2] };
const AGENT = { line: 1, rule: 'table', table: 'sales', op: 'noEmpty', column: 'Item', covers: [] };

/** the signed close as the check block writes it for these suggestions */
async function closeFor(/** @type {any[]} */ suggestions, /** @type {any} */ base, csv = CSV, lines = LINES) {
  const b = new CheckBlock({ texts: { sales: csv }, labels: ['sales'], asks: false, split: true });
  b.fromJob(lines);
  b.setGuards(['changed-from-seed'], ['output/']);
  b.setSheetLines([1]);
  b.reconcile();
  b.setSheet(await buildSheetChecks({ lines, tables: { sales: sheetTable(parseCsv(csv)) }, suggestions }));
  const v = b.closeView();
  const guards = [{ name: 'changed-from-seed', kind: 'files-changed', params: { requireNonEmpty: true, allowPrefixes: ['output/'] } }];
  return { ...base, stages: [...guards, ...v.stages], list: v.list, picks: v.picks };
}

test('the renderer lists a passed rule-held file check, joins several rules of one check, leaves out an [agent] one and one with no passed record', async () => {
  const closeDecl = await closeFor([{ ...MATH, covers: [1, 2] }, AGENT], SPEC0.closeDecl);
  const file = Buffer.from(JSON.stringify({ text: 'done', claims: { l1d1: { value: 2 } } }));
  const render = (/** @type {Set<string>} */ passed) => renderRunMd({ job: 'j', runNo: 1, now: new Date(0), closeDecl, jobLines: LINES, steps: [{ n: 1, orig: file, delivered: file }], passed, sheetRows: { sales: 2 } });
  const md = /** @type {string} */ (render(new Set(['L1.~1', 'L1.~2', 'L1.sheet.l1a1'])));
  assert.ok(md.includes(`\n- ${RULE}; ${RULE2}: checked on all 2 rows ✓\n`), md);
  assert.equal(md.split('checked on all').length, 2, 'the [agent] file check is not listed');
  assert.ok(md.includes('- Count of rows: 2\n'), 'the other checked lines stay');
  assert.equal(/** @type {string} */ (render(new Set(['L1.~1']))).includes('checked on all'), false, 'one of its rules has no passed record');
  assert.equal(/** @type {string} */ (render(new Set())).includes('checked on all'), false);
});

/** the real runner (`main --spec`) over these suggestions, scripted worker: the signed close and the delivered report */
async function deliver(/** @type {any} */ t, /** @type {string} */ text, /** @type {any[]} */ lines, /** @type {any[]} */ suggestions, /** @type {number} */ count) {
  const dir = mkdtempSync(join(tmpdir(), 'sheet-rule-md-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const csv = join(dir, 'sales.csv');
  writeFileSync(csv, text);
  const dest = join(dir, 'out');
  const into = join(dir, 'source-seed');
  const prep = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: csv }], into, destination: dest });
  if (!prep.ok) throw new Error(JSON.stringify(prep));
  const closeDecl = await closeFor(suggestions, SPEC0.closeDecl, text, lines);
  const stage = closeDecl.stages.find((/** @type {any} */ s) => s.kind === 'rubric-step');
  const spec = { ...SPEC0, job: 'sales-sheet', jobLines: lines, inputs: [{ n: 1, label: 'sales', value: csv }], provider: 'anthropic-api', closeDecl, goal: rubricGoal({ jobLines: lines, files: prep.prep.manifest.inputs, closeDecl }) };
  delete spec.baseUrl; delete spec.model;
  const specPath = join(dir, 'resolved-spec.json');
  writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const plan = JSON.stringify({ schema: 'plan-v1', steps: [{ id: 'line-1', action: 'Write output/steps/1.json', tools: ['write'], rounds: 6, target: 'output/steps/1.json', exit: [{ type: 'tree-changed', scope: 'output/**' }, { type: 'check-passes', name: stage.name }] }] });
  const step = JSON.stringify({ text: 'Checked.', claims: { l1d1: { value: count } } });
  const provider = scriptedProvider([
    { text: 'input/sales.csv holds the sheet' }, { text: plan },
    { toolCalls: [{ id: 't1', name: 'shell_write', arguments: { path: join(prep.prep.tree, 'output', 'steps', '1.json'), content: step } }] },
    { text: 'wrote' },
  ]);
  const home = mkdtempSync(join(tmpdir(), 'sheet-rule-md-home-'));
  t.after(() => rmSync(home, { recursive: true, force: true }));
  /** @type {string[]} */ const err = [];
  /** @type {string[]} */ const out = [];
  const rc = await main(['--spec', specPath, '--approve', jobSpecHash(spec)], { provider, env: {}, out: (s) => out.push(String(s)), err: (s) => err.push(String(s)), runlistHome: home });
  assert.equal(rc, 0, `${err.join('\n')}\n${out.join('\n')}`);
  assert.match(out.join('\n'), /outcome\s+green/);
  const md = readFileSync(join(dest, /** @type {string} */ (readdirSync(dest).find((f) => f.endsWith('.md')))), 'utf8');
  return { closeDecl, md };
}

test('the real runner writes the line into the delivered report', async (t) => {
  const { md } = await deliver(t, CSV, LINES, [MATH, NODUP, AGENT], 2);
  assert.ok(md.includes(`- ${RULE}: checked on all 2 rows ✓`), md);
  assert.ok(md.includes(`- ${RULE2}: checked on all 2 rows ✓`), md);
  assert.equal(md.split('checked on all').length, 3, md);
});

// ---- a filtered check says what it looked at, never "all" (branch review 2026-12-23) ----
const PAID = [{ column: 'Status', cmp: 'equals', value: 'paid' }];
const oneRule = (/** @type {string} */ rule) => [{ n: 1, text: 'Check the sales', rule, rules: [rule] }];

test('the real runner: a row math check held only where Status is "paid" never claims all rows while an unpaid row breaks the rule', async (t) => {
  const rule = 'Total is Amount times Qty where Status is paid';
  const { closeDecl, md } = await deliver(t, 'Item,Amount,Qty,Total,Status\nA,2,3,6,paid\nB,4,5,99,unpaid\nC,1,1,1,paid\nD,2,2,7,unpaid\n', oneRule(rule), [{ ...MATH, where: PAID }], 4);
  assert.ok(md.includes(`\n- ${rule}: checked only on rows where Status is "paid" ✓\n`), md);
  assert.doesNotMatch(md, /checked on all/);
  assert.match(sheetRowsOf(closeDecl, oneRule(rule))[0].text, /on every row where Status is "paid"/);
});

test('the real runner: a no-duplicate check held on rows 2 to 3 never claims all rows while a duplicate sits outside them, and the card says the rows', async (t) => {
  const rule = 'no item is listed twice in rows 2 to 3';
  const { closeDecl, md } = await deliver(t, 'Item,Amount\nA,1\nB,2\nA,3\n', oneRule(rule), [{ ...NODUP, covers: [1], range: { from: 2, to: 3 } }], 3);
  assert.ok(md.includes(`\n- ${rule}: checked only on rows 2 to 3 ✓\n`), md);
  assert.doesNotMatch(md, /checked on all/);
  assert.equal(sheetRowsOf(closeDecl, oneRule(rule))[0].text, `no duplicate Item — no duplicate Item from row 2 to row 3 — covers "${rule}"`);
});

test('the renderer: both filters, one row alone, one row with a where, and no filter (the old bytes)', async () => {
  const file = Buffer.from(JSON.stringify({ text: 'done', claims: {} }));
  const line = async (/** @type {string} */ rule, /** @type {Record<string, unknown>} */ more) => {
    const csv = 'Item,Amount,Qty,Total,Status\nA,2,3,6,paid\nB,4,5,20,paid\n';
    const closeDecl = await closeFor([{ ...MATH, ...more }], SPEC0.closeDecl, csv, oneRule(rule));
    const md = /** @type {string} */ (renderRunMd({ job: 'j', runNo: 1, now: new Date(0), closeDecl, jobLines: oneRule(rule), steps: [{ n: 1, orig: file, delivered: file }], passed: new Set(['L1.~1']), sheetRows: { sales: 2 } }));
    return md.split('\n').filter((l) => l.startsWith(`- ${rule}:`));
  };
  const both = 'Total is Amount times Qty where Status is paid, rows 2 to 9';
  assert.deepEqual(await line(both, { where: PAID, range: { from: 2, to: 9 } }), [`- ${both}: checked only on rows 2 to 9 where Status is "paid" ✓`]);
  const one = 'Total is Amount times Qty on row 2';
  assert.deepEqual(await line(one, { range: { from: 2, to: 2 } }), [`- ${one}: checked only on row 2 ✓`]);
  const onePaid = 'Total is Amount times Qty on row 2 where Status is paid';
  assert.deepEqual(await line(onePaid, { where: PAID, range: { from: 2, to: 2 } }), [`- ${onePaid}: checked only on row 2 where Status is "paid" ✓`]);
  assert.deepEqual(await line(RULE, {}), [`- ${RULE}: checked on all 2 rows ✓`]);
});

test('a ranged sum says its rows on the card row the person signs (F456, the cells ops)', async () => {
  const rule = 'report the sum of Amount for rows 2 to 3';
  const sum = { line: 1, rule: 'cells', table: 'sales', op: 'sum', column: 'Amount', range: { from: 2, to: 3 }, covers: [1] };
  const closeDecl = await closeFor([sum], SPEC0.closeDecl, 'Item,Amount\nA,1\nB,2\nC,3\n', oneRule(rule));
  assert.equal(sheetRowsOf(closeDecl, oneRule(rule))[0].text, `sum — sum of Amount from row 2 to row 3 — covers "${rule}"`);
});

test('the real runner: a column with a blank cell passes `every Amount is a number` only with allowEmpty, and the report says blank cells are allowed', async (t) => {
  const rule = 'every Amount is a number';
  const { closeDecl, md } = await deliver(t, 'Item,Amount\nA,1\nB,\nC,3\n', oneRule(rule), [{ line: 1, rule: 'table', table: 'sales', op: 'allNumbers', column: 'Amount', allowEmpty: true, covers: [1] }], 3);
  assert.ok(md.includes(`\n- ${rule}: checked on all 3 rows (blank cells are allowed) ✓\n`), md);
  assert.equal(sheetRowsOf(closeDecl, oneRule(rule))[0].text, `all numbers — every Amount is a number (blank cells are allowed) — covers "${rule}"`);
});
