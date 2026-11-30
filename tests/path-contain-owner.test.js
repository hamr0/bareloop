// B5 (2026-11-30 cleanup, ruling A): ONE containment rule (`isInside` / `relEscapes`, src/movefile.js). A path is outside a root when its
// relative path is `..`, starts `../`, or is absolute: a file NAMED `..hidden` is inside. Two sites called such a file "outside"
// (src/authorflow.js resolveSourcePrefixes, src/readshim.js the first-read map); both now use the exact rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LiteCtx } from 'litectx';
import { isInside, relEscapes } from '../src/movefile.js';
import { resolveSourcePrefixes } from '../src/authorflow.js';
import { createReadShim, readShimArm } from '../src/readshim.js';
import { createRequire } from 'node:module';
import { initPatientRepo } from './helpers.js';

const require = createRequire(import.meta.url);
const { createShellTools } = require('bare-agent/tools');

test('B5 relEscapes / isInside: the exact rule, root counted by allowRoot', () => {
  for (const rel of ['..', '../x', '../../x', '/abs']) assert.equal(relEscapes(rel), true, rel);
  for (const rel of ['', '.', 'a', 'a/b', '..hidden', '..hidden/x', '.../x', 'a/../b']) assert.equal(relEscapes(rel), false, rel);
  assert.equal(isInside('/r', '/r', { allowRoot: true }), true);
  assert.equal(isInside('/r', '/r', { allowRoot: false }), false);
  assert.equal(isInside('/r', '/r/a', { allowRoot: false }), true);
  assert.equal(isInside('/r', '/r/..hidden/a', { allowRoot: false }), true);
  assert.equal(isInside('/r', '/r/..hidden', { allowRoot: false }), true);
  assert.equal(isInside('/r', '/other', { allowRoot: true }), false);
  assert.equal(isInside('/r', '/r/../x', { allowRoot: true }), false);
});

test('B5 resolveSourcePrefixes: a link to a tracked folder named `..hidden` inside the repo resolves to that folder (it kept the link spelling before)', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'contain-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '..hidden'));
  writeFileSync(join(dir, '..hidden', 'a.js'), 'x\n');
  symlinkSync('..hidden', join(dir, 'lnk'));
  const out = resolveSourcePrefixes({ workdir: dir, sourcePaths: ['lnk'], seedFiles: ['lnk/a.js', '..hidden/a.js'] });
  assert.deepEqual(out, ['..hidden']);
});

test('B5 first-read map: a big file under a `..hidden` folder is treated as inside the repo (it was skipped silently before)', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'contain-map-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(join(dir, '..hidden'));
  const body = Array.from({ length: 80 }, (_, i) => `/** doc ${i} */\nexport function fn${i}(a) {\n  return a + ${i};\n}\n`).join('');
  writeFileSync(join(dir, '..hidden', 'big.js'), body);
  initPatientRepo(dir);
  const lc = new LiteCtx({ root: dir });
  await lc.index({ yield: true });
  /** @type {{type: string, data: any}[]} */
  const events = [];
  const shim = createReadShim({ arm: readShimArm('cap'), readMap: { root: dir, hasGet: true, getNode: (/** @type {string} */ r) => lc.getNode(r), refresh: () => lc.index({ yield: true }), emit: (/** @type {string} */ type, /** @type {any} */ data) => events.push({ type, data }) } });
  const read = shim.wrapRead(createShellTools().tools.find((/** @type {{name: string}} */ x) => x.name === 'shell_read'));
  await read.execute({ path: join(dir, '..hidden', 'big.js') });
  assert.ok(events.some((e) => e.data.path === '..hidden/big.js'), `the map code looked at the file: ${JSON.stringify(events)}`);
});

test('B5 guard: no src file tests a relative path with a bare startsWith(\'..\')', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (/\.m?js$/.test(p)) out.push(p); } return out; };
  const hits = walk(join(root, 'src')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f: relative(root, f), l, i: i + 1 }))
    .filter(({ l }) => /startsWith\(\s*'\.\.'\s*\)/.test(l) && !l.trim().startsWith('//') && !l.trim().startsWith('*')).map(({ f: ff, i }) => `${ff}:${i}`));
  assert.deepEqual(hits, []);
});
