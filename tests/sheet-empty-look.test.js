// fwdloop M25 am1f / am1g (tag v0.47.0), bareloop's way (hamr): an empty row stops DRAFTING at its start, before any model call, and stops a RUN at its start (`freezeSheets`) on any sheet its checks read, whether or
// not the signed plan carries `noEmptyRows`, at $0 with that sentence alone. Real drafting loop and real runner, a provider that counts. $0.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authorCloseForJob } from '../src/authorjob.js';
import { proveRubricInputs } from '../src/source.js';
import { RUBRIC_LANG } from '../src/authoring.js';
import { jobSpecHash } from '../src/job.js';
import { main } from '../src/userrun.js';
import { rubricGoal } from '../src/rubricstep.js';
import { draftStopText } from '../src/authorreadout.js';
import { buildSheetPart } from '../src/sheetclaims.js';
import { readRunList } from '../src/runlist.js';
import { reply, scriptedProvider } from './helpers.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SPEC0 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'part5', 'mve5y8fa.resolved-spec.json'), 'utf8'));
/** @type {string[]} */ const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'sheet-look-empty-')); made.push(d); return d; };
const GAP = 'Item,Amount\nA,2\n\nB,4\n';
const SENTENCE = 'Two tables detected in the sheet "sales": row 3 is empty. A sheet holds one table. Delete the empty row, or put the second table on its own sheet.';

async function prove(/** @type {string} */ csv, /** @type {string} */ into, /** @type {string|undefined} */ destination) {
  const file = join(tmp(), 'sales.csv');
  writeFileSync(file, csv);
  const prep = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into, ...(destination ? { destination } : {}) });
  if (!prep.ok) throw new Error(prep.error);
  return { file, prep: prep.prep };
}

for (const [name, rules] of /** @type {[string, string[]][]} */ ([['a `~` rule', ['Amount is over 1']], ['no `~` rule', []]])) {
  test(`drafting a job with ${name} on a sheet with an empty row stops at its start, before any model call, with the sentence`, async () => {
    const { file, prep } = await prove(GAP, join(tmp(), 'seed'), undefined);
    let calls = 0;
    const called = async () => { calls += 1; return reply({ text: '{"facts":[]}', costUsd: 0.001 }); };
    const r = await authorCloseForJob({
      answers: { 1: `1. Check the sales${rules.map((x) => `\n   ~ ${x}`).join('')}` }, verdictType: 'soft-green', repoPath: prep.tree, lang: RUBRIC_LANG,
      jobLines: [{ n: 1, text: 'Check the sales', rule: rules.join('; '), rules }], inputs: [{ n: 1, label: 'sales', value: file }], writeScope: ['output/'], provider: { generate: called }, ceilingUsd: 1,
      generate: called, editGenerate: called, confirmGenerate: called,
    });
    assert.equal(calls, 0);
    assert.equal(r.ok, false);
    assert.equal(r.stop, 'sheet-rule-fails');
    assert.deepEqual(r.reds.map((x) => x.detail), [SENTENCE]);
  });
}

test('drafting with two sheets that each hold an empty row says one sentence per sheet, each naming it, in the reds and on the stop screen', async () => {
  const dir = tmp();
  const inputs = ['jan', 'feb "2"'].map((label, i) => { const value = join(dir, `s${i}.csv`); writeFileSync(value, GAP); return { n: i + 1, label, value }; });
  const prep = await proveRubricInputs({ inputs, into: join(tmp(), 'seed') });
  if (!prep.ok) throw new Error(prep.error);
  let calls = 0;
  const called = async () => { calls += 1; return reply({ text: '{"facts":[]}', costUsd: 0.001 }); };
  const r = await authorCloseForJob({
    answers: { 1: '1. Check the sales' }, verdictType: 'soft-green', repoPath: prep.prep.tree, lang: RUBRIC_LANG,
    jobLines: [{ n: 1, text: 'Check the sales', rule: '', rules: [] }], inputs, writeScope: ['output/'], provider: { generate: called }, ceilingUsd: 1,
    generate: called, editGenerate: called, confirmGenerate: called,
  });
  assert.equal(calls, 0);
  assert.equal(r.stop, 'sheet-rule-fails');
  const want = ['jan', 'feb "2"'].map((label) => SENTENCE.replace('"sales"', `"${label}"`));
  assert.deepEqual(r.reds.map((x) => x.detail), want);
  assert.ok(draftStopText({ stop: r.stop, reds: r.reds, spend: null }).startsWith(`${want.join('\n')}\n`));
});

// a sheet over bareguard's cell cap (500,000) stops at the same look, in `sheetTooBigWords`' sentence (hamr 2026-12-25)
const COLS = Array.from({ length: 100 }, (_, i) => `c${i}`);
const wide = (/** @type {number} */ rows) => `${COLS.join(',')}\n${`${COLS.map(() => '1').join(',')}\n`.repeat(rows)}`;
const BIG = wide(5001);
const TOO_BIG = 'The sheet "sales" is too big to check: 500,100 cells, and the most is 500,000.';

/** drafting over the sheets given by label, a provider that counts its calls */
async function draftOver(/** @type {[string, string][]} */ sheets) {
  const dir = tmp();
  const inputs = sheets.map(([label, csv], i) => { const value = join(dir, `s${i}.csv`); writeFileSync(value, csv); return { n: i + 1, label, value }; });
  const prep = await proveRubricInputs({ inputs, into: join(tmp(), 'seed') });
  if (!prep.ok) throw new Error(prep.error);
  let calls = 0;
  const called = async () => { calls += 1; return reply({ text: '{"facts":[]}', costUsd: 0.001 }); };
  const r = await authorCloseForJob({
    answers: { 1: '1. Check the sales' }, verdictType: 'soft-green', repoPath: prep.prep.tree, lang: RUBRIC_LANG,
    jobLines: [{ n: 1, text: 'Check the sales', rule: '', rules: [] }], inputs, writeScope: ['output/'], provider: { generate: called }, ceilingUsd: 1,
    generate: called, editGenerate: called, confirmGenerate: called,
  });
  return { r, calls };
}

test('drafting on a sheet over the cell cap stops at its start, before any model call, with the sentence alone', async () => {
  const { r, calls } = await draftOver([['sales', BIG]]);
  assert.equal(calls, 0);
  assert.equal(r.ok, false);
  assert.equal(r.stop, 'sheet-rule-fails');
  assert.deepEqual(r.reds.map((x) => x.detail), [TOO_BIG]);
  assert.equal(draftStopText({ stop: r.stop, reds: r.reds, spend: { knownUsd: 0, spendComplete: true } }), `${TOO_BIG}\nSpent so far: $0.00.`);
});

test('a sheet exactly at the cell cap is not stopped: drafting goes on to the model', async () => {
  const { r, calls } = await draftOver([['sales', wide(5000)]]);
  assert.ok(calls > 0, 'the model was called');
  assert.notEqual(r.stop, 'sheet-rule-fails');
});

test('two sheets over the cap and one with an empty row are all said, one sentence each, in one stop', async () => {
  const { r, calls } = await draftOver([['sales', BIG], ['jan', GAP], ['feb', BIG]]);
  assert.equal(calls, 0);
  assert.equal(r.stop, 'sheet-rule-fails');
  assert.deepEqual(r.reds.map((x) => x.detail), [TOO_BIG, SENTENCE.replace('"sales"', '"jan"'), TOO_BIG.replace('"sales"', '"feb"')]);
});

test('a small sheet that is no table (a ragged row) is not stopped by this look: it drafts as before', async () => {
  const { r, calls } = await draftOver([['sales', 'Item,Amount\nA,2,9\nB,4\n']]);
  assert.ok(calls > 0, 'the model was called');
  assert.notEqual(r.stop, 'sheet-rule-fails');
});

/** a signed spec over a sheet, run by the real runner; `checks` are its sheet checks */
async function run(/** @type {string} */ csv, /** @type {any[]} */ checks, /** @type {number[]} */ claimed = [2, 4]) {
  const dir = tmp();
  const into = join(dir, 'source-seed');
  const { file, prep } = await prove(csv, into, join(dir, 'out'));
  const base = SPEC0.closeDecl.stages.find((/** @type {any} */ s) => s.kind === 'rubric-step');
  const stage = { ...base, params: { step: 1, parts: [buildSheetPart({ text: 'the sheet', checks })] } };
  const closeDecl = { ...SPEC0.closeDecl, stages: SPEC0.closeDecl.stages.map((/** @type {any} */ s) => (s.kind === 'rubric-step' ? stage : s)) };
  delete closeDecl.list; delete closeDecl.picks;
  const jobLines = [{ n: 1, text: 'List the sales', rule: '' }];
  const spec = { ...SPEC0, job: 'sales-sheet', jobLines, inputs: [{ n: 1, label: 'sales', value: file }], provider: 'anthropic-api', closeDecl, goal: rubricGoal({ jobLines, files: prep.manifest.inputs, closeDecl }) };
  delete spec.baseUrl; delete spec.model;
  const specPath = join(dir, 'resolved-spec.json');
  writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const plan = JSON.stringify({ schema: 'plan-v1', steps: [{ id: 'line-1', action: 'Write output/steps/1.json', tools: ['write'], rounds: 6, target: 'output/steps/1.json', exit: [{ type: 'tree-changed', scope: 'output/**' }, { type: 'check-passes', name: stage.name }] }] });
  const step = JSON.stringify({ text: 'Rows listed.', claims: { l1r1: { rows: claimed } } });
  const provider = scriptedProvider([
    { text: 'input/sales.csv holds the sheet' }, { text: plan },
    { toolCalls: [{ id: 't1', name: 'shell_write', arguments: { path: join(prep.tree, 'output', 'steps', '1.json'), content: step } }] },
    { text: 'wrote' },
  ]);
  const home = tmp();
  /** @type {string[]} */ const err = [];
  /** @type {string[]} */ const out = [];
  const rc = await main(['--spec', specPath, '--approve', jobSpecHash(spec)], { provider, env: {}, out: (s) => out.push(String(s)), err: (s) => err.push(String(s)), runlistHome: home });
  return { rc, err: err.join('\n'), out: out.join('\n'), provider, home };
}
const ROWS = { id: 'l1r1', rule: 'cells', table: 'sales', claim: 'l1r1', op: 'rows', where: [{ column: 'Item', cmp: 'notEmpty' }], covers: [] };
const D2 = { id: 'l1d2', rule: 'table', table: 'sales', op: 'noEmptyRows', covers: [], row: 'default' };

test('a run of a plan carrying noEmptyRows on a sheet with an empty row does not start: no model call, the sentence alone, kept on the run\'s own row at $0', async () => {
  const r = await run(GAP, [ROWS, D2]);
  assert.equal(r.rc, 2, `${r.err}\n${r.out}`);
  assert.equal(r.provider.messagesLog.length, 0, 'no model call');
  assert.ok(r.err.startsWith(`--spec `) && r.err.endsWith(`: ${SENTENCE}`), r.err);
  const list = readRunList({ home: r.home });
  assert.equal(list.rows.length, 1);
  assert.deepEqual(list.events.map((/** @type {any} */ e) => [e.type, e.reason, e.words, e.spentUsd]), [['settled', 'refused before start', SENTENCE, 0]]);
});

test('a plan signed before noEmptyRows stops the same way on the very same sheet; a clean sheet runs green, with or without it', async () => {
  const old = await run(GAP, [ROWS]);
  assert.equal(old.rc, 2, `${old.err}\n${old.out}`);
  assert.equal(old.provider.messagesLog.length, 0, 'no model call');
  assert.ok(old.err.endsWith(`: ${SENTENCE}`), old.err);
  const oldClean = await run('Item,Amount\nA,2\nB,4\n', [ROWS], [2, 3]);
  assert.match(oldClean.out, /outcome\s+green/, `${oldClean.err}\n${oldClean.out}`);
  const clean = await run('Item,Amount\nA,2\n,3\nB,4\n', [ROWS, D2]);
  assert.match(clean.out, /outcome\s+green/, `${clean.err}\n${clean.out}`);
});
