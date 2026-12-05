// Panel idle load (2026-12-04): a refused scheduled start of ANY kind waits on the ONE back-off ladder (the door's `installWait`).
// A busy or monthly-exhausted fire is NOT backed off (hamr's ruling): it is unchanged.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createScheduler } from '../src/panel/scheduler.js';
import { INSTALL_GIVE_UP_MS, INSTALL_RETRY_STEPS_MS } from '../src/panel/schedules.js';
import { CLOCK, fireWorld } from './trigger-world.mjs';

const MIN = 60_000;

/** a world whose keys are gone (wouldAccept says no); `at` = the minute offsets (from now) at which wouldAccept ran */
async function refusedWorld(when) {
  const w = await fireWorld(when ? { when } : {});
  rmSync(join(w.home, '.env'));
  const t0 = w.now();
  const at = [];
  const orig = w.starter.wouldAccept.bind(w.starter);
  w.starter.wouldAccept = (...a) => { at.push((w.now() - t0) / MIN); return orig(...a); };
  return { ...w, at };
}
async function tickFor(w, s, minutes) {
  for (let ms = 0; ms <= minutes * MIN; ms += 5000) { await s.tick(); w.now.add(5000); }
}

test('a refused FOLDER schedule retries on the ladder 1, 2, 3, 5, 8, 13, 21 minutes, then ONE gave-up row, the pill Check and the same words', async () => {
  assert.deepEqual(INSTALL_RETRY_STEPS_MS.map((x) => x / MIN), [1, 2, 3, 5, 8, 13, 21]);
  const w = await refusedWorld('files');
  const s = createScheduler({ door: w.door, now: w.now, intervalMs: 0 });
  writeFileSync(join(w.inbox, 'a.txt'), 'one\n');
  await tickFor(w, s, 200);
  // the file is first seen a few ticks in (it must be stable for 2 polls); offsets are from the first start attempt
  const first = w.at[0];
  assert.deepEqual(w.at.map((x) => Math.round((x - first) * 12) / 12), [0, 1, 3, 6, 11, 19, 32, 53], `attempts: ${w.at}`);
  const g = w.rows().filter((r) => r.kind === 'gave-up');
  assert.equal(g.length, 1);
  assert.match(g[0].why, /key for this job's model is not set up/);
  const { body } = await w.p.get('/api/runs');
  assert.equal(body.gaveUp.length, 1);
  assert.equal(body.gaveUp[0].pill, 'Check');
  assert.equal(INSTALL_GIVE_UP_MS, 60 * MIN);
});

test('a CLOCK schedule waits the same way: inside the wait wouldAccept is not entered and no row is written', async () => {
  const w = await refusedWorld();
  const s = createScheduler({ door: w.door, now: w.now, intervalMs: 0 });
  await s.tick();
  assert.equal(w.at.length, 1);
  const d1 = (await w.p.get('/api/runs/r1')).body.schedule;
  assert.equal(d1.problem, false, 'still retrying is not a problem');
  assert.match(d1.line2, /refused: .* · next: tries again in 1 min$/, 'the same words as install-needed');
  const rows = w.rows().length;
  for (let i = 0; i < 100; i += 1) { w.now.add(500); await s.tick(); }
  assert.equal(w.at.length, 1, 'the start path was not entered again inside the wait');
  assert.equal(w.rows().length, rows, 'nothing written per tick');
  assert.equal(w.door.waiting('sched-job', String(CLOCK().slot)), true);
  w.now.add(2 * MIN);
  await s.tick();
  assert.equal(w.at.length, 2, 'after the wait it tries again');
  await tickFor(w, s, 200);
  const d2 = (await w.p.get('/api/runs/r1')).body.schedule;
  assert.equal(d2.problem, true, 'given up is red');
  assert.match(d2.line2, / · next: fix it in Cancel \/ modify schedule$/);
});

test('a schedule that is NOT refused fires as before (signed, armed, fire, started) and waits for nothing', async () => {
  const w = await fireWorld({});
  const s = createScheduler({ door: w.door, now: w.now, intervalMs: 0 });
  await s.tick();
  assert.deepEqual(w.rows().map((r) => r.kind), ['signed', 'armed', 'fire', 'started']);
  assert.equal(w.door.waiting('sched-job', String(CLOCK().slot)), false);
});

test('a busy fire is NOT backed off: it is told once and asked again at once', async () => {
  const w = await fireWorld({});
  for (let i = 0; i < 3; i += 1) assert.equal((await w.door.fire('sched-job', CLOCK(), { busy: true })).outcome, 'busy');
  assert.equal(w.rows().filter((r) => r.kind === 'busy').length, 1);
  assert.equal(w.door.waiting('sched-job', String(CLOCK().slot)), false);
  assert.equal((await w.door.fire('sched-job', CLOCK(), { busy: false })).outcome, 'started');
});

test('a refusal with a DIFFERENT key starts a fresh ladder: file A refused twice, then file B refused once, B waits step 1 (not step 3) and keeps its own start', async () => {
  const w = await refusedWorld('files');
  const fileA = { kind: 'file', path: join(w.inbox, 'a.txt'), sha: 'sha-a' };
  const fileB = { kind: 'file', path: join(w.inbox, 'b.txt'), sha: 'sha-b' };
  assert.equal((await w.door.fire('sched-job', fileA)).outcome, 'refused');
  w.now.add(INSTALL_RETRY_STEPS_MS[0] + 1000);
  assert.equal((await w.door.fire('sched-job', fileA)).outcome, 'refused'); // A is now on step 2 (waits 2 min)
  w.now.add(INSTALL_RETRY_STEPS_MS[1] + 1000);
  assert.equal((await w.door.fire('sched-job', fileB)).outcome, 'refused'); // B is the first refusal of ITS cause
  assert.equal(w.door.waiting('sched-job', 'sha-b'), true);
  w.now.add(INSTALL_RETRY_STEPS_MS[0] + 1000); // step 1, not step 3
  assert.equal(w.door.waiting('sched-job', 'sha-b'), false, 'B waited step 1 only; it did not inherit A\'s count');
  assert.equal(w.rows().filter((r) => r.kind === 'gave-up').length, 0);
});
