// `git()` (src/shell.js) answers with git's STDOUT on success: a warning git prints on stderr is no answer (with `core.autocrlf=true`, "LF will be replaced by CRLF" was read as one more changed file, F455).
// A refusal keeps both streams, and `sh()`'s own `out` still joins them (the closes, checks and test runs read it). Real git, temp repos, $0.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { git, sh } from '../src/shell.js';
import { changedSet, runStage } from '../src/kinds.js';

/** @type {string[]} */ const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const run = (/** @type {string} */ dir, /** @type {string[]} */ ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' });
const WARNING = /warning: .*LF will be replaced by CRLF/;

/** a seeded repo with `core.autocrlf=true`, then an LF file changed (with a suppression) and a new one, both under `src/` */
function crlfRepo() {
  const d = mkdtempSync(join(tmpdir(), 'git-streams-'));
  made.push(d);
  run(d, 'init', '-q');
  run(d, 'config', 'core.autocrlf', 'false');
  mkdirSync(join(d, 'src'));
  writeFileSync(join(d, 'src', 'a.js'), 'let a = 1;\n');
  run(d, 'add', '-A');
  run(d, 'commit', '-qm', 'seed');
  const seed = run(d, 'rev-parse', 'HEAD').trim();
  run(d, 'config', 'core.autocrlf', 'true');
  writeFileSync(join(d, 'src', 'a.js'), 'let a = 1;\n// eslint-disable-next-line\n');
  writeFileSync(join(d, 'src', 'b.js'), 'let b = 1;\n');
  // the precondition: THIS git really prints the warning here, so no test below can pass on a quiet git
  assert.match(spawnSync('git', ['-C', d, 'diff', '--name-only', '-z', seed], { encoding: 'utf8' }).stderr, WARNING);
  return { d, seed };
}

test('git() success: `out` is stdout alone, no warning in it', async () => {
  const { d, seed } = crlfRepo();
  const r = await git(d, ['diff', '--name-only', '-z', seed]);
  assert.equal(r.ok, true);
  assert.equal(r.out, 'src/a.js\0');
});

test('git() refusal: `err` still carries what git said', async () => {
  const { d } = crlfRepo();
  const r = await git(d, ['rev-parse', '--verify', 'no-such-ref^{commit}']);
  assert.equal(r.ok, false);
  assert.match(r.err, /fatal:/);
});

test('sh(): `out` still joins stdout then stderr; `stdout` is stdout alone', async () => {
  const r = await sh('sh', ['-c', 'echo one; echo two >&2'], { cwd: tmpdir() });
  if (r.stop !== null) throw new Error(r.stop);
  assert.equal(r.out, 'one\ntwo\n');
  assert.equal(r.stdout, 'one\n');
});

test('a git warning is no changed file: the changed set is the real files, the fence and the guard judge them', async () => {
  const { d, seed } = crlfRepo();
  const cs = await changedSet(d, seed);
  if (cs.stop !== null) throw new Error(cs.stop);
  assert.deepEqual(cs.paths, ['src/a.js', 'src/b.js']);
  const stage = (/** @type {string} */ kind, /** @type {any} */ params) => runStage({ name: kind, kind, params }, { workdir: d, seedRef: seed, gapKeep: '' });
  const inside = await stage('files-changed', { allowPrefixes: ['src/'], requireNonEmpty: true });
  assert.equal(inside.verdict, 'green', JSON.stringify(inside.detail));
  const outside = await stage('files-changed', { allowPrefixes: ['docs/'], requireNonEmpty: true });
  assert.equal(outside.verdict, 'red');
  assert.deepEqual(outside.detail.outside, ['src/a.js', 'src/b.js']);
  const guard = await stage('pattern-absent-in-diff', { extensions: ['.js'], patterns: [{ id: 'eslint', regex: 'eslint-disable' }] });
  assert.equal(guard.verdict, 'red');
  assert.deepEqual(guard.detail.hits.map((/** @type {any} */ h) => [h.path, h.line]), [['src/a.js', 2]]);
});
