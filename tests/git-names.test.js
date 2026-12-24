// git C-quotes a file name with a non-ASCII letter, a `"` or a `\` in newline output (`"caf\303\251/\303\251.js"`), so a name read that way is no name of any file. Every place that reads NAMES from git asks
// for `-z`. Real git, temp repos, $0.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { proveRubricInputs, prepareSource, proveInputFiles } from '../src/source.js';
import { freezeSheets } from '../src/sheetrun.js';
import { buildSheetPart, sheetNumberedView } from '../src/sheetclaims.js';
import { changedSet, runStage } from '../src/kinds.js';
import { jobSpecHash } from '../src/job.js';
import { rubricGoal } from '../src/rubricstep.js';
import { main } from '../src/userrun.js';
import { scriptedProvider } from './helpers.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
/** @type {string[]} */ const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'git-names-')); made.push(d); return d; };
const git = (/** @type {string} */ dir, /** @type {string[]} */ ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
const seedNames = (/** @type {string} */ tree) => git(tree, 'ls-tree', '-r', '-z', '--name-only', 'HEAD').split('\0').filter(Boolean);

const ODD = ['é.csv', '日本.csv', 'عربي.csv', 'a"b.csv', 'a b.csv', 'b\\c.csv'];

test('an input whose file name has a non-ASCII letter, a quote or a backslash is taken, and the record and the seed hold the real name', async () => {
  const dir = tmp();
  const inputs = ODD.map((name, i) => { writeFileSync(join(dir, name), 'a\n1\n'); return { n: i + 1, label: `in${i}`, value: join(dir, name) }; });
  const r = await proveRubricInputs({ inputs, into: join(dir, 'seed') });
  if (!r.ok) throw new Error(r.error);
  assert.deepEqual(r.prep.manifest.inputs.map((/** @type {any} */ x) => x.rel), ODD.map((n) => `input/${n}`));
  assert.deepEqual(seedNames(r.prep.tree).sort(), [...ODD.map((n) => `input/${n}`), 'output/.gitkeep'].sort());
});

test('a file that really is missing from the seed is still refused, by its real name', async () => {
  const dir = tmp();
  const source = join(dir, 'src');
  mkdirSync(join(source, 'sub'), { recursive: true });
  writeFileSync(join(source, 'sub', 'é.txt'), 'a\n');
  const into = join(dir, 'seed');
  // a repository planted in the copy's subfolder: git records the folder as one link, so the file under it is not in the seed
  const r = await prepareSource({ source, into, afterScan: () => {
    const sub = join(into, 'tree', 'input', 'sub');
    mkdirSync(sub, { recursive: true });
    git(sub, 'init', '-q');
    git(sub, 'commit', '-q', '--allow-empty', '-m', 'x');
  } });
  assert.notEqual(r.stop, null);
  assert.match(String(r.stop), /did not make it into/);
  assert.match(String(r.stop), /sub\/é\.txt/);
});

test('run start freezes a sheet whose file name and label are not ASCII: the numbered view is written and committed', async () => {
  const dir = tmp();
  const value = join(dir, 'é.csv');
  const csv = 'Id\n1\n';
  writeFileSync(value, csv);
  const into = join(dir, 'seed');
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'café', value }], into });
  if (!r.ok) throw new Error(r.error);
  const checks = [{ id: 'l1r1', rule: 'cells', table: 'café', claim: 'l1r1', op: 'rows', where: [{ column: 'Id', cmp: 'notEmpty' }], covers: [1] }];
  const frozen = await freezeSheets({ into, closeDecl: { stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [buildSheetPart({ text: 't', checks })] } }] } });
  assert.equal(frozen.ok, true, JSON.stringify(frozen));
  assert.equal(readFileSync(join(r.prep.tree, 'input', 'é.rows.txt'), 'utf8'), sheetNumberedView(csv, [1, 2]));
  assert.deepEqual(seedNames(r.prep.tree).sort(), ['input/é.csv', 'input/é.rows.txt', 'output/.gitkeep']);
  assert.equal(git(r.prep.tree, 'status', '--porcelain'), '');
});

/** a seeded repo with a tracked `café/é.js`, then a suppression added to it and to a new file */
function changedRepo() {
  const d = tmp();
  git(d, 'init', '-q');
  mkdirSync(join(d, 'café'));
  writeFileSync(join(d, 'café', 'é.js'), 'let a = 1;\n');
  git(d, 'add', '-A');
  git(d, 'commit', '-qm', 'seed');
  const seed = git(d, 'rev-parse', 'HEAD').trim();
  writeFileSync(join(d, 'café', 'é.js'), 'let a = 1;\n// eslint-disable-next-line\n');
  writeFileSync(join(d, 'café', 'new "é".js'), '// eslint-disable-next-line\n');
  mkdirSync(join(d, '.smoke'));
  writeFileSync(join(d, '.smoke', 'é.log'), 'x');
  return { d, seed };
}
const NEW = 'café/new "é".js';

test('the changed set names a tracked-and-changed and an untracked-and-new file truly, and the arbiter book stays out of it', async () => {
  const { d, seed } = changedRepo();
  const cs = await changedSet(d, seed);
  if (cs.stop !== null) throw new Error(cs.stop);
  assert.deepEqual(cs.tracked, ['café/é.js']);
  assert.deepEqual(cs.untracked, [NEW]);
  assert.deepEqual(cs.excluded, [{ path: '.smoke/é.log', book: '.smoke/' }]);
});

test('the guard reads the suppression in a non-ASCII file (it read green), and the fence judges its real folder', async () => {
  const { d, seed } = changedRepo();
  const stage = (/** @type {string} */ kind, /** @type {any} */ params) => runStage({ name: kind, kind, params }, { workdir: d, seedRef: seed, gapKeep: '' });
  const patterns = [{ id: 'eslint', regex: 'eslint-disable' }];
  for (const scope of [undefined, { includePrefixes: ['café/'] }]) {
    const g = await stage('pattern-absent-in-diff', { extensions: ['.js'], patterns, ...(scope ? { scope } : {}) });
    assert.equal(g.verdict, 'red');
    assert.deepEqual(g.detail.hits.map((/** @type {any} */ h) => [h.path, h.line]).sort(), [[NEW, 1], ['café/é.js', 2]].sort());
  }
  const inside = await stage('files-changed', { allowPrefixes: ['café/'], requireNonEmpty: true });
  assert.equal(inside.verdict, 'green', JSON.stringify(inside.detail));
  const outside = await stage('files-changed', { allowPrefixes: ['src/'], requireNonEmpty: true });
  assert.equal(outside.verdict, 'red');
  assert.deepEqual(outside.detail.outside, [NEW, 'café/é.js'].sort());
});

test('the review door\'s diff view lists a new file under its real name', async () => {
  const SPEC0 = JSON.parse(readFileSync(join(HERE, 'fixtures', 'part5', 'mve5y8fa.resolved-spec.json'), 'utf8'));
  const dir = tmp();
  const file = join(tmp(), 'sales.csv');
  writeFileSync(file, 'Item,Amount\nA,2\n');
  const prep = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into: join(dir, 'source-seed'), destination: join(dir, 'out') });
  if (!prep.ok) throw new Error(prep.error);
  const tree = prep.prep.tree;
  const checks = [{ id: 'l1r1', rule: 'cells', table: 'sales', claim: 'l1r1', op: 'rows', where: [{ column: 'Item', cmp: 'notEmpty' }], covers: [] }];
  const base = SPEC0.closeDecl.stages.find((/** @type {any} */ s) => s.kind === 'rubric-step');
  const stage = { ...base, params: { step: 1, parts: [buildSheetPart({ text: 'the sheet', checks })] } };
  const closeDecl = { ...SPEC0.closeDecl, stages: SPEC0.closeDecl.stages.map((/** @type {any} */ s) => (s.kind === 'rubric-step' ? stage : s)) };
  delete closeDecl.list; delete closeDecl.picks;
  const jobLines = [{ n: 1, text: 'List the sales', rule: '' }];
  const spec = { ...SPEC0, job: 'sales-sheet', jobLines, inputs: [{ n: 1, label: 'sales', value: file }], provider: 'anthropic-api', closeDecl, goal: rubricGoal({ jobLines, files: prep.prep.manifest.inputs, closeDecl }) };
  delete spec.baseUrl; delete spec.model;
  const specPath = join(dir, 'resolved-spec.json');
  writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const plan = JSON.stringify({ schema: 'plan-v1', steps: [{ id: 'line-1', action: 'Write output/steps/1.json', tools: ['write'], rounds: 6, target: 'output/steps/1.json', exit: [{ type: 'tree-changed', scope: 'output/**' }, { type: 'check-passes', name: stage.name }] }] });
  const write = (/** @type {string} */ id, /** @type {string} */ name, /** @type {string} */ content) => ({ toolCalls: [{ id, name: 'shell_write', arguments: { path: join(tree, 'output', 'steps', name), content } }] });
  const provider = scriptedProvider([
    { text: 'input/sales.csv holds the sheet' }, { text: plan },
    write('t1', 'é.txt', 'x\n'), write('t2', '1.json', JSON.stringify({ text: 'Rows listed.', claims: { l1r1: { rows: [2] } } })), { text: 'wrote' },
  ]);
  /** @type {string[]} */ const out = [];
  await main(['--spec', specPath, '--approve', jobSpecHash(spec), '--review-door'], { provider, env: {}, out: (s) => out.push(String(s)), err: (s) => out.push(String(s)), runlistHome: tmp() });
  const said = out.find((l) => l.includes('NEW file(s)'));
  assert.ok(said, out.join('\n'));
  assert.match(said, /output\/steps\/é\.txt/);
  assert.doesNotMatch(said, /\\303/);
});

test('the review door\'s diff shows the change of a file whose name starts with ":" (it showed nothing)', async () => {
  const repo = repoWith(['src/mod.mjs', ':colon.mjs']);
  git(repo, 'branch', '-M', 'main');
  const dir = tmp();
  const spec = {
    schema: 'job-v1', job: 'colon-door-job', description: 'append a line', provider: 'anthropic-api', cadence: { unit: 'day', every: 1 }, budgetUsd: 2, maxWallMs: 1_800_000,
    writeScope: ['src/**', ':colon.mjs'], goal: 'Append a line.', verdictType: 'green', close: [{ name: 'has-marker', cmd: 'node close.mjs has-marker', expect: 0, sha256: 'a'.repeat(64) }],
    tools: ['read', 'grep', 'write', 'edit', 'recall', 'get'], escalation: { mode: 'decision-ready' },
  };
  const specPath = join(dir, 'resolved-spec.json');
  writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const worktree = join(repo, '.bareloop', 'wt', 'sess1');
  const prep = await prepareSource({ source: repo, into: join(dir, 'source-seed'), destination: 'src/', worktree });
  assert.equal(prep.stop, null, JSON.stringify(prep));
  writeFileSync(join(worktree, ':colon.mjs'), 'a\nCOLON_LINE\n');
  writeFileSync(join(worktree, 'src', 'mod.mjs'), 'a\nMOD_LINE\n');
  // the record a run that ended at its door leaves (tests/reviewdoor-u.test.js): the changed paths are what the diff is asked for by name
  const at = new Date().toISOString();
  const spine = join(dir, 'u-colon.jsonl');
  writeFileSync(spine, `${[
    { type: 'job-start', job: spec.job, specHash: jobSpecHash(spec), budgetUsd: 2, goal: spec.goal, ts: at, seq: 1 },
    { type: 'review-door', outcome: 'green', verdictType: 'green', quarantined: false, stages: [], mechanical: [], changed: { paths: [':colon.mjs', 'src/mod.mjs'] }, decisionReady: true, decision: 'd', options: ['accept', 'rerun', 'pause'], ts: at, seq: 2 },
    { type: 'job-end', outcome: 'green', spentUsd: 0.1, spendComplete: true, ts: at, seq: 3 },
  ].map((e) => JSON.stringify(e)).join('\n')}\n`);
  /** @type {string[]} */ const out = [];
  await main(['--spec', specPath, '--door', spine, '--model', 'claude-sonnet-5'], { env: {}, out: (s) => out.push(String(s)), err: (s) => out.push(String(s)), runlistHome: tmp() });
  const said = out.join('\n');
  assert.match(said, /\+MOD_LINE/, said);
  assert.match(said, /\+COLON_LINE/, said);
});

// ── the guard ────────────────────────────────────────────────────────────────
/** calls that list names and need no `-z`: only whether anything came back is read. `[file, the call as written, why]` */
const EMPTINESS_ONLY = [
  ['src/ticketrepo.js', "['ls-files', '--', TICKET_INPUT_DIR]", 'only whether the repo tracks anything under the ticket folder'],
  ['src/worktree.js', "['diff', '--cached', '--name-only']", 'only whether anything is staged'],
];
const LISTS_NAMES = /'(?:--name-only|--name-status|ls-files|ls-tree)'/;

test('every git call in src/ and bin/ that lists names asks for -z, save the named emptiness-only ones', () => {
  const files = ['src', 'bin'].flatMap((top) => readdirSync(join(ROOT, top), { recursive: true }).map((f) => join(top, String(f))).filter((f) => /\.(?:js|mjs)$/.test(f)));
  /** @type {string[]} */ const bare = [];
  const used = new Set();
  for (const file of files) {
    for (const line of readFileSync(join(ROOT, file), 'utf8').split('\n')) {
      if (/^\s*(?:\/\/|\*|\/\*)/.test(line) || !LISTS_NAMES.test(line) || line.includes("'-z'")) continue;
      const exempt = EMPTINESS_ONLY.findIndex(([f, call]) => f === file && line.includes(call));
      if (exempt === -1) bare.push(`${file}: ${line.trim()}`); else used.add(exempt);
    }
  }
  assert.deepEqual(bare, []);
  assert.equal(used.size, EMPTINESS_ONLY.length, 'an exempt entry no call needs is removed');
});

// ── a name that starts with `:` is pathspec syntax to git, never a name, unless asked literally ──
test('the guard reads the suppression in a file and a folder whose name starts with ":" (it read green)', async () => {
  const d = tmp();
  git(d, 'init', '-q');
  mkdirSync(join(d, ':dir'));
  for (const n of [':colon.js', join(':dir', 'x.js')]) writeFileSync(join(d, n), 'let a = 1;\n');
  git(d, 'add', '-A');
  git(d, 'commit', '-qm', 'seed');
  const seed = git(d, 'rev-parse', 'HEAD').trim();
  for (const n of [':colon.js', join(':dir', 'x.js')]) writeFileSync(join(d, n), 'let a = 1;\n// eslint-disable-next-line\n');
  const g = await runStage({ name: 'g', kind: 'pattern-absent-in-diff', params: { extensions: ['.js'], patterns: [{ id: 'eslint', regex: 'eslint-disable' }] } }, { workdir: d, seedRef: seed, gapKeep: '' });
  assert.equal(g.verdict, 'red', JSON.stringify(g));
  assert.deepEqual(g.detail.hits.map((/** @type {any} */ h) => [h.path, h.line]).sort(), [[':colon.js', 2], [':dir/x.js', 2]]);
});

/** a git repo holding these tracked files @param {string[]} names */
function repoWith(names) {
  const d = tmp();
  git(d, 'init', '-q');
  for (const n of names) { mkdirSync(dirname(join(d, n)), { recursive: true }); writeFileSync(join(d, n), 'a\n'); }
  git(d, 'add', '-A');
  git(d, 'commit', '-qm', 'seed');
  return d;
}

test('a tracked repo input whose name starts with ":" is taken, and an untracked one is not passed off as another tracked file', async () => {
  const repo = repoWith([':colon.txt', ':dir/x.txt', 'ab.txt']);
  const prove = (/** @type {string} */ value) => proveInputFiles([{ n: 1, label: 'repo', value: repo }, { n: 2, label: 'in', value }]);
  for (const value of [':colon.txt', ':dir']) { const r = await prove(value); assert.equal(r.ok, true, `${value}: ${JSON.stringify(r)}`); }
  for (const value of [':ab.txt', 'a*.txt']) {
    writeFileSync(join(repo, value), 'a\n');
    const r = await prove(value);
    assert.equal(r.ok, false, `${value} is not tracked`);
  }
});
