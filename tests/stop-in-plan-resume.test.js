// Run mx3dltck (live walk, 2026-11-30): the person pressed Stop during leg 1's PLAN (scout passed), then Resumed; leg 2 re-ran scout and plan.
// The Audit read scout:L1 "stopped", the divider before scout:L2, plan:L1 after the divider with no time. The pieces of a part that spans legs
// are ordered leg-major, the stop words sit on the last piece of the leg that ended, and each piece's windows stay inside its own leg.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { replayRun } from '../src/replay.js';
import { legDividersFor } from '../src/panel/server.js';
import { legIndexOfSeq, legsOf } from '../src/legs.js';

const here = dirname(fileURLToPath(import.meta.url));
const rd = (/** @type {string} */ n) => readFileSync(join(here, 'fixtures', n), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const recs = rd('u-mx3dltck.jsonl');
const s = replayRun(recs, rd('u-mx3dltck-gate-audit.jsonl'), { runId: 'mx3dltck' });
const by = (/** @type {string} */ id) => s.parts.find((p) => p.id === id);

test('mx3dltck: the pieces run leg-major and the divider sits before scout:L2', () => {
  assert.deepEqual(s.parts.slice(0, 4).map((p) => `${p.id}@${p.leg}`), ['scout:L1@1', 'plan:L1@1', 'scout:L2@2', 'plan:L2@2']);
  assert.equal(legDividersFor(recs, s.parts)[0].beforePart, 2);
});

test('mx3dltck: the stop words sit only on plan:L1; scout:L1 passed', () => {
  assert.equal(by('scout:L1')?.stopReason, undefined);
  assert.match(String(by('plan:L1')?.stopReason), /Stop/);
  assert.equal(by('scout:L2')?.stopReason, undefined);
  assert.equal(by('plan:L2')?.stopReason, undefined);
});

test('mx3dltck: every piece has a time and a tool count, spend per piece and run total unchanged', () => {
  for (const id of ['scout:L1', 'plan:L1', 'scout:L2', 'plan:L2']) {
    assert.equal(typeof by(id)?.wallMs, 'number', `${id} wall`);
    assert.equal(typeof by(id)?.toolCalls, 'number', `${id} tools`);
  }
  assert.ok(Math.abs(/** @type {number} */ (by('scout:L1')?.spentUsd) - 0.0019422) < 1e-12, 'scout:L1 spend');
  assert.ok(Math.abs(/** @type {number} */ (by('plan:L1')?.spentUsd) - 0.00196356) < 1e-12, 'plan:L1 spend');
  assert.ok(Math.abs(/** @type {number} */ (by('scout:L2')?.spentUsd) - 0.0015444) < 1e-12, 'scout:L2 spend');
  assert.ok(Math.abs(/** @type {number} */ (by('plan:L2')?.spentUsd) - 0.0030396) < 1e-12, 'plan:L2 spend');
  assert.ok(Math.abs(/** @type {number} */ (s.spentUsd) - 0.01002348) < 1e-9);
  assert.equal(s.spendComplete, true);
});

test('legIndexOfSeq: the last leg whose start seq is at or before the seq (first leg for anything else)', () => {
  const legs = legsOf(recs);
  assert.equal(legs.length, 2);
  const k = legs[1].start.seq;
  assert.equal(legIndexOfSeq(legs, k - 1), 0);
  assert.equal(legIndexOfSeq(legs, k), 1);
  assert.equal(legIndexOfSeq(legs, undefined), 0);
  assert.equal(legIndexOfSeq(legs, Number.NaN), 0);
  assert.equal(legIndexOfSeq([], 5), 0);
});

test('guard: only src/legs.js decides which leg a seq belongs to', () => {
  const root = join(here, '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (/\.m?js$/.test(p)) out.push(p); } return out; };
  const hits = [...walk(join(root, 'src')), ...walk(join(root, 'bin'))].filter((f) => !f.endsWith('src/legs.js'))
    .filter((f) => /seq >= l\.start\??\.seq|seq >= legs\[[^\]]*\]\.start\??\.seq/.test(readFileSync(f, 'utf8'))).map((f) => relative(root, f));
  assert.deepEqual(hits, []);
});
