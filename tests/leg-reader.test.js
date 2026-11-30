// hamr 2026-11-30 ("go"): ONE leg reader (ITEM33-BUILD Addendum 2026-11-30d). Each fact about a leg - when it ended, which plan it ran,
// which job-start it started under - is read once by `legsOf` (src/legs.js); no view reads the spine its own way. Spines are REAL
// (tests/fixtures/leg-reader, already-green-result, legspend-draft-once; /home/hamr rewritten to /home/user, scanSecrets clean).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync, mkdirSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { legsOf, legsWallMs, latestJobStart } from '../src/legs.js';
import { legWall } from '../src/monthly.js';
import { floorsFromRecords } from '../src/ledger.js';
import { appendRun } from '../src/runlist.js';
import { getRunJob } from '../src/panel/server.js';
import { scanSecrets } from '../src/validate.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const raw = (/** @type {string} */ f) => readFileSync(join(HERE, 'fixtures', f), 'utf8');
const load = (/** @type {string} */ f) => raw(f).split('\n').filter(Boolean).map((l) => JSON.parse(l));

test('fixtures carry no secret shape and no home path', () => {
  for (const f of ['leg-reader/u-mvqy5oxl.jsonl', 'already-green-result/u-mwvwcxvy.jsonl', 'legspend-draft-once/u-mwt89eey.jsonl']) assert.deepEqual(scanSecrets(raw(f)), [], f);
  assert.ok(!raw('leg-reader/u-mvqy5oxl.jsonl').includes('/home/hamr'));
});

test('BUG 1 wall: a door decision days after job-end never stretches the leg (u-mvqy5oxl: 75.8 s, not 18.7 days)', () => {
  const recs = load('leg-reader/u-mvqy5oxl.jsonl');
  const end = recs.findLast((r) => r.type === 'job-end');
  const start = recs.find((r) => r.type === 'job-start');
  const exact = Date.parse(end.ts) - Date.parse(start.ts);
  assert.ok(recs.at(-1).ts > end.ts, 'the fixture has records after job-end (the door decision)');
  const legs = legsOf(recs);
  assert.equal(legs[0].endMs, Date.parse(end.ts));
  const w = legsWallMs(legs);
  assert.ok(w.ms !== null && Math.abs(w.ms - exact) < 1000, `legsWallMs ${w.ms} vs job-start to job-end ${exact}`);
  // every reader of one leg's working time gives that one figure
  assert.equal(legWall(recs).ms, w.ms);
  assert.equal(floorsFromRecords(recs).wallFloorMs, w.ms);
});

test('BUG 2 plan: a resumed leg that re-emitted no plan reads the last accepted one (u-mwvwcxvy), searched back across legs', () => {
  const legs = legsOf(load('already-green-result/u-mwvwcxvy.jsonl'));
  assert.equal(legs.length, 2);
  assert.equal(legs[1].records.some((r) => r.type === 'plan-accepted'), false, 'leg 2 emitted no plan of its own');
  assert.ok(Array.isArray(legs[0].plan?.steps) && legs[0].plan.steps.length > 0);
  assert.deepEqual(legs[1].plan, legs[0].plan);
  // a leg that has its own plan reads that one, not an earlier leg's
  const mk = (/** @type {string} */ id) => ({ type: 'plan-accepted', plan: { steps: [{ id }] } });
  const two = legsOf([{ type: 'job-start', ts: 'a' }, mk('one'), { type: 'leg-resume' }, mk('two'), { type: 'job-end', outcome: 'green' }]);
  assert.equal(two[0].plan.steps[0].id, 'one');
  assert.equal(two[1].plan.steps[0].id, 'two');
  assert.equal(legsOf([{ type: 'job-start' }])[0].plan, null);
});

test('BUG 3 job-start: the Job tab shows the hash and cap of the leg that ran last (u-mwt89eey: 0.6 then 0.7)', () => {
  const recs = load('legspend-draft-once/u-mwt89eey.jsonl');
  const starts = recs.filter((r) => r.type === 'job-start');
  assert.notEqual(starts[0].specHash, starts.at(-1).specHash);
  assert.notEqual(starts[0].budgetUsd, starts.at(-1).budgetUsd);
  assert.equal(latestJobStart(recs), starts.at(-1));
  const home = mkdtempSync(join(tmpdir(), 'leg-reader-'));
  try {
    const dir = join(home, 'spines');
    mkdirSync(dir);
    copyFileSync(join(HERE, 'fixtures/legspend-draft-once/u-mwt89eey.jsonl'), join(dir, 'u-mwt89eey.jsonl'));
    appendRun({ at: starts[0].ts, runid: 'mwt89eey', job: 'no-such-job-in-the-jobs-dir-xyz', spine: join(dir, 'u-mwt89eey.jsonl'), patient: null, via: 'run-u' }, { home });
    const body = getRunJob('mwt89eey', { home });
    assert.equal(body.specHash, starts.at(-1).specHash);
    assert.equal(body.budgetUsd, starts.at(-1).budgetUsd);
    assert.equal(body.signedAt, starts[0].ts, 'signedAt stays the first: when the run began');
  } finally { rmSync(home, { recursive: true, force: true }); }
});
