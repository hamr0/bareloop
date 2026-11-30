// L0 (2026-11-30 cleanup, ruling A): the leg questions every reader asked by hand are named once in src/legs.js: `isResumedLeg(records)` (the leg
// begins with a `leg-resume` marker) and `latestStartedLeg(legs)` / `latestJobStart(events)` (the latest leg that reached a job-start).
// The identity proof against the real archived spines (97 of 97 equal, 19 resumed legs all agreeing) is a $0 read reported with the commit;
// this file proves the same over made-up spines of every shape and guards against a fifth hand-written copy.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { legsOf, isResumedLeg, latestStartedLeg, latestJobStart, LEG_RESUME } from '../src/legs.js';

const js = (/** @type {string} */ id) => ({ type: 'job-start', id });
const marker = { type: LEG_RESUME, leg: 2 };
const other = { type: 'worker-round' };
/** [name, records] */
const SPINES = /** @type {[string, any[]][]} */ ([
  ['empty', []], ['one leg with start', [js('a'), other]], ['one leg no start', [other]],
  ['two legs both started', [js('a'), other, marker, js('b'), other]],
  ['leg 2 died before its job-start', [js('a'), other, marker, other]],
  ['three legs, middle started, last not', [js('a'), marker, js('b'), marker, other]],
  ['first record is a marker', [marker, js('a')]], ['no leg started at all', [other, marker, other]],
  ['junk entries', [null, 5, js('a'), 'x', marker, js('b')]],
]);
/** the expression the four sites spelled by hand */
const old = (/** @type {any[]} */ r) => (legsOf(r).findLast((l) => l.jobStart !== null) ?? null)?.jobStart ?? null;

test('L0 latestJobStart equals the old hand-written expression for every spine shape', () => {
  for (const [name, recs] of SPINES) {
    assert.equal(latestJobStart(recs), old(recs), name);
    const legs = legsOf(recs);
    assert.equal(latestStartedLeg(legs), legs.findLast((l) => l.jobStart !== null) ?? null, name);
  }
  assert.equal(latestJobStart(SPINES[3][1])?.id, 'b');
  assert.equal(latestJobStart(SPINES[4][1])?.id, 'a', 'a leg that died before its job-start leaves the one behind it standing');
});

test('L0 isResumedLeg is true exactly for a leg that begins with the marker (legs 2+), never from a job-start key', () => {
  for (const [name, recs] of SPINES) for (const l of legsOf(recs)) assert.equal(isResumedLeg(l.records), l.records[0].type === LEG_RESUME, name);
  assert.equal(isResumedLeg(legsOf(SPINES[3][1])[1].records), true);
  assert.equal(isResumedLeg(legsOf(SPINES[3][1])[0].records), false);
  assert.equal(isResumedLeg([{ type: 'job-start', priorSpentUsd: 1 }]), false, 'priorSpentUsd on a first leg is not a resume');
  assert.equal(isResumedLeg([]), false);
});

test('L0 guard: no src file but legs.js finds the latest started leg by hand', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (/\.m?js$/.test(p)) out.push(p); } return out; };
  const hits = walk(join(root, 'src')).filter((f) => !f.endsWith('src/legs.js')).filter((f) => /\.jobStart !== null\)/.test(readFileSync(f, 'utf8'))).map((f) => relative(root, f));
  assert.deepEqual(hits, []);
});
