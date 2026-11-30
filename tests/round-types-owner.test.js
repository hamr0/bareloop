// Section C (2026-11-30 cleanup): two names for two ideas, each defined once. `SPEND_RECORD_TYPES` = the record types that carry spend; `ACCOUNTED_ROUND_TYPES` = the rounds the run ledger
// sums. A site that means one of them imports its name; none spells the pair again. Same style as tests/one-owner-plain-copies.test.js (a walk of src, an exact list of where a spelling may live).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPEND_RECORD_TYPES, ACCOUNTED_ROUND_TYPES } from '../src/ledger.js';
import { ACCOUNTED_ROUND_TYPES as FROM_RUN } from '../src/run.js';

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

test('C the two constants keep their exact sets, are frozen, and run.js still exports the accounted one under the same name', () => {
  assert.deepEqual([...ACCOUNTED_ROUND_TYPES], ['worker-round', 'judge-round']);
  assert.deepEqual([...SPEND_RECORD_TYPES], ['worker-round', 'judge-round', 'worker-turn']);
  assert.ok(Object.isFrozen(ACCOUNTED_ROUND_TYPES) && Object.isFrozen(SPEND_RECORD_TYPES));
  assert.equal(FROM_RUN, ACCOUNTED_ROUND_TYPES);
});

test('C each constant is defined once, in src/ledger.js', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?const ACCOUNTED_ROUND_TYPES\b/), { 'src/ledger.js': 1 });
  assert.deepEqual(definers(/^\s*(export\s+)?const SPEND_RECORD_TYPES\b/), { 'src/ledger.js': 1 });
});

test('C no src file spells `worker-round` next to `judge-round` on one code line, bar the two definitions and the three-type label function in panel/server.js', () => {
  const both = definers(/'worker-round'.*'judge-round'|'judge-round'.*'worker-round'/);
  assert.deepEqual(both, { 'src/ledger.js': 1, 'src/panel/server.js': 1 });
});
