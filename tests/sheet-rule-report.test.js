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
async function closeFor(/** @type {any[]} */ suggestions, /** @type {any} */ base) {
  const b = new CheckBlock({ texts: { sales: CSV }, labels: ['sales'], asks: false, split: true });
  b.fromJob(LINES);
  b.setGuards(['changed-from-seed'], ['output/']);
  b.setSheetLines([1]);
  b.reconcile();
  b.setSheet(await buildSheetChecks({ lines: LINES, tables: { sales: sheetTable(parseCsv(CSV)) }, suggestions }));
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

test('the real runner writes the line into the delivered report', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sheet-rule-md-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const csv = join(dir, 'sales.csv');
  writeFileSync(csv, CSV);
  const dest = join(dir, 'out');
  const into = join(dir, 'source-seed');
  const prep = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: csv }], into, destination: dest });
  if (!prep.ok) throw new Error(JSON.stringify(prep));
  const closeDecl = await closeFor([MATH, NODUP, AGENT], SPEC0.closeDecl);
  const stage = closeDecl.stages.find((/** @type {any} */ s) => s.kind === 'rubric-step');
  const spec = { ...SPEC0, job: 'sales-sheet', jobLines: LINES, inputs: [{ n: 1, label: 'sales', value: csv }], provider: 'anthropic-api', closeDecl, goal: rubricGoal({ jobLines: LINES, files: prep.prep.manifest.inputs, closeDecl }) };
  delete spec.baseUrl; delete spec.model;
  const specPath = join(dir, 'resolved-spec.json');
  writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const plan = JSON.stringify({ schema: 'plan-v1', steps: [{ id: 'line-1', action: 'Write output/steps/1.json', tools: ['write'], rounds: 6, target: 'output/steps/1.json', exit: [{ type: 'tree-changed', scope: 'output/**' }, { type: 'check-passes', name: stage.name }] }] });
  const step = JSON.stringify({ text: 'Checked.', claims: { l1d1: { value: 2 } } });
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
  assert.ok(md.includes(`- ${RULE}: checked on all 2 rows ✓`), md);
  assert.ok(md.includes(`- ${RULE2}: checked on all 2 rows ✓`), md);
  assert.equal(md.split('checked on all').length, 3, md);
});
