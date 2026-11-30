// B3 (2026-11-30 cleanup, ruling A): every sync `git -C <dir> ...` call in src/ goes through ONE function, `gitSync` (src/worktree.js). It
// decides nothing for a caller: the timeout, the streams, the buffer ceiling and the hooks stay each caller's own. The identity proof feeds the
// owner and the old inline `execFileSync` spelling the same calls, good and failing, on a scratch repo, and compares output and error text.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gitSync, NO_HOOKS } from '../src/worktree.js';

const base = mkdtempSync(join(tmpdir(), 'git-sync-'));
after(() => rmSync(base, { recursive: true, force: true }));
const repo = join(base, 'repo');
mkdirSync(repo);
const g = (/** @type {string[]} */ a) => execFileSync('git', ['-C', repo, '-c', 'user.email=t@e.x', '-c', 'user.name=t', ...a], { encoding: 'utf8' });
g(['init', '-q']); writeFileSync(join(repo, 'a.txt'), 'a\n'); g(['add', '.']); g(['commit', '-q', '-m', 'seed']);
writeFileSync(join(repo, 'b.txt'), 'b\n');
const notRepo = join(base, 'plain'); mkdirSync(notRepo);

/** [args, old inline spelling's extra options, gitSync options] for the sites' real shapes */
const CASES = [
  [['rev-parse', 'HEAD'], {}, { timeoutMs: null }],
  [['rev-parse', '--short', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] }, { stdio: ['ignore', 'pipe', 'ignore'], timeoutMs: null }],
  [['status', '--porcelain'], { stdio: ['ignore', 'pipe', 'ignore'] }, { stdio: ['ignore', 'pipe', 'ignore'], timeoutMs: null }],
  [['ls-files', '-z'], { maxBuffer: 256 * 1024 * 1024 }, { maxBuffer: 256 * 1024 * 1024, timeoutMs: null }],
  [['rev-parse', '--verify', '--quiet', 'refs/heads/nope'], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }, { stdio: ['ignore', 'pipe', 'ignore'], timeoutMs: 5000 }],
  [['for-each-ref', 'refs/heads/none'], { stdio: ['ignore', 'pipe', 'pipe'] }, { stdio: ['ignore', 'pipe', 'pipe'], timeoutMs: null }],
];

test('B3 gitSync returns exactly what the old inline execFileSync returned, for every shape the sites use', () => {
  for (const [args, oldOpts, newOpts] of CASES) {
    /** the value, or the error's message (a failing call is part of the shape) @param {() => string} f */
    const outcome = (f) => { try { return f(); } catch (/** @type {any} */ e) { return `THROWS ${e.message}`; } };
    const old = outcome(() => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', ...oldOpts }));
    assert.equal(outcome(() => gitSync(repo, args, newOpts)), old, args.join(' '));
  }
});

test('B3 a failing call throws the same message as before (same argv, so the same "Command failed" text)', () => {
  /** @param {() => any} f */
  const msg = (f) => { try { f(); return 'no throw'; } catch (e) { return String(e.message); } };
  for (const dir of [notRepo, join(base, 'missing')]) {
    const oldMsg = msg(() => execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }));
    assert.equal(msg(() => gitSync(dir, ['rev-parse', 'HEAD'], { stdio: ['ignore', 'pipe', 'pipe'], timeoutMs: null })), oldMsg);
  }
});

test('B3 noHooks puts the no-hooks config first, before -C, the old argv order; without it nothing is added', () => {
  const withHooks = gitSync(repo, ['config', '--get', 'core.hooksPath'], { noHooks: true, timeoutMs: null, stdio: ['ignore', 'pipe', 'pipe'] });
  assert.equal(withHooks.trim(), NO_HOOKS[1].split('=')[1]);
  assert.throws(() => gitSync(repo, ['config', '--get', 'core.hooksPath'], { timeoutMs: null, stdio: ['ignore', 'pipe', 'pipe'] }));
});

test('B3 a given timeout reaches execFileSync (a 1 ms limit kills a real call), and null leaves no limit', () => {
  assert.throws(() => gitSync(repo, ['status', '--porcelain'], { timeoutMs: 1, stdio: ['ignore', 'pipe', 'pipe'] }), /ETIMEDOUT|timed out|SIGTERM|spawnSync/i);
  assert.equal(gitSync(repo, ['rev-parse', 'HEAD'], { timeoutMs: null }).trim().length, 40);
});

test('B3 guard: no file in src/ but worktree.js spells a sync git call by hand', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
  const hits = walk(join(root, 'src')).filter((f) => !f.endsWith('src/worktree.js'))
    .filter((f) => readFileSync(f, 'utf8').split('\n').some((l) => /execFileSync\(\s*'git'/.test(l) && !l.trim().startsWith('//') && !l.trim().startsWith('*')))
    .map((f) => relative(root, f));
  assert.deepEqual(hits, []);
});
