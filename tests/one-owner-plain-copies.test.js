// One owner per job (2026-11-30 cleanup, section A): a helper that once had several byte-identical copies is defined ONCE, in its owner. Each test greps `src/` for definitions of the
// helper and fails when a second one appears. Same style as tests/runread-guard.test.js: a walk of src, an exact list of where a definition may live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js') || p.endsWith('.mjs')) out.push(p); } return out; };
const SRC = walk(join(ROOT, 'src')).map((f) => ({ rel: relative(ROOT, f), lines: readFileSync(f, 'utf8').split('\n') }));
/** the files (with a line count) whose code lines (not comments) match `re` @param {RegExp} re @returns {Record<string, number>} */
function definers(re) {
  /** @type {Record<string, number>} */ const out = {};
  for (const { rel, lines } of SRC) {
    const n = lines.filter((l) => { const t = l.trim(); return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*') && re.test(l); }).length;
    if (n) out[rel] = n;
  }
  return out;
}

test('A1 rubricStagesOf is defined once, in src/runread.js', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?function rubricStagesOf\b|\brubricStagesOf\s*=\s*(\(|function)/), { 'src/runread.js': 1 });
});

test('A2 NO_HOOKS is defined once, in src/shell.js, and frozen', async () => {
  assert.deepEqual(definers(/^\s*(export\s+)?const NO_HOOKS\b/), { 'src/shell.js': 1 });
  const { NO_HOOKS } = await import('../src/shell.js');
  assert.ok(Object.isFrozen(NO_HOOKS));
  assert.deepEqual([...NO_HOOKS], ['-c', 'core.hooksPath=/dev/null/bareloop-no-hooks']);
});

test('A3 scrubRed is defined once, in src/authorflow.js (authorjob.js imports it)', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?(const|function) scrubRed\b/), { 'src/authorflow.js': 1 });
});

test('A4 sortedJson is defined once, in src/sheetclaims.js (rubricstep.js imports it)', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?(const|function) sortedJson\b/), { 'src/sheetclaims.js': 1 });
});
