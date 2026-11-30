// B4 (2026-11-30 cleanup, ruling A): ONE atomic write (`writeFileAtomic` / `writeFileAtomicAsync`, src/movefile.js): a temp file
// `<file>.<pid>.tmp`, mode 0o600, a rename over the target, the temp removed when anything fails. Seven sites wrote this by hand; three
// left the file world-readable and six left the temp behind on a failure.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, chmodSync, rmSync, readdirSync as ls, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileAtomic, writeFileAtomicAsync } from '../src/movefile.js';
import { writeLedger, ledgerPath } from '../src/learnstore.js';
import { setManifestDestination } from '../src/source.js';

const base = mkdtempSync(join(tmpdir(), 'write-atomic-'));
after(() => rmSync(base, { recursive: true, force: true }));
const mode = (/** @type {string} */ f) => statSync(f).mode & 0o777;

test('B4 writeFileAtomic writes the whole text, mode 600, and leaves no temp file; an existing 644 file becomes 600', () => {
  const f = join(base, 'a.json');
  writeFileAtomic(f, 'one\n');
  assert.equal(readFileSync(f, 'utf8'), 'one\n');
  assert.equal(mode(f), 0o600);
  writeFileSync(f, 'old'); chmodSync(f, 0o644);
  writeFileAtomic(f, 'two\n');
  assert.equal(mode(f), 0o600);
  assert.equal(readFileSync(f, 'utf8'), 'two\n');
  assert.deepEqual(readdirSync(base).filter((n) => n.endsWith('.tmp')), []);
});

test('B4 a failed write removes its temp file and rethrows the original error', async () => {
  const dir = join(base, 'fail'); mkdirSync(join(dir, 'target'), { recursive: true });
  writeFileSync(join(dir, 'target', 'keep'), 'x'); // a non-empty directory sits where the file should go: the rename fails
  assert.throws(() => writeFileAtomic(join(dir, 'target'), 'text'), (e) => /** @type {any} */ (e).code === 'EISDIR' || /** @type {any} */ (e).code === 'ENOTEMPTY' || /** @type {any} */ (e).code === 'EEXIST');
  await assert.rejects(writeFileAtomicAsync(join(dir, 'target'), 'text'));
  assert.deepEqual(ls(dir).filter((n) => n.endsWith('.tmp')), [], 'no temp left behind');
});

test('B4 the async twin writes the same bytes and mode', async () => {
  const f = join(base, 'b.json');
  await writeFileAtomicAsync(f, 'async\n');
  assert.equal(readFileSync(f, 'utf8'), 'async\n');
  assert.equal(mode(f), 0o600);
});

test('B4 site: the source record (setManifestDestination) is now owner-only (it was 644)', async () => {
  const f = join(base, 'source.json');
  writeFileSync(f, JSON.stringify({ kind: 'folder' })); chmodSync(f, 0o644);
  await setManifestDestination(f, 'out');
  assert.equal(mode(f), 0o600);
  assert.equal(JSON.parse(readFileSync(f, 'utf8')).destination, 'out');
});

test('B4 site: a failed ledger write leaves no temp file (it left `.tmp-<pid>` before)', () => {
  const home = join(base, 'home');
  const file = ledgerPath(home);
  mkdirSync(join(file, 'inner'), { recursive: true }); // the ledger path is a non-empty directory: the rename fails
  assert.throws(() => writeLedger(/** @type {any} */ ({ rows: [] }), home));
  assert.deepEqual(ls(dirname(file)).filter((n) => /tmp/.test(n)), []);
});

test('B4 guard: no file in src/ writes `<file>.tmp` and renames it by hand, bar src/movefile.js and the standalone src/u-watchdog.mjs', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (/\.m?js$/.test(p)) out.push(p); } return out; };
  const hits = walk(join(root, 'src')).filter((f) => !/src\/(movefile\.js|u-watchdog\.mjs)$/.test(f))
    .filter((f) => /\$\{[A-Za-z.]+\}\.(tmp-\$\{process\.pid\}|\$\{process\.pid\}\.tmp)/.test(readFileSync(f, 'utf8')))
    .map((f) => relative(root, f));
  assert.deepEqual(hits, []);
  assert.ok(existsSync(join(root, 'src', 'u-watchdog.mjs')));
});
