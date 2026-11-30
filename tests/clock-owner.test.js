// B7 (2026-11-30 cleanup, ruling A): product code takes `now` as a FUNCTION returning ms; ONE reader (`clockOf` in src/clockof.js) turns it into a
// number. A number or a Date used to be accepted by some sites and silently ignored by others; now both are refused in plain words, and a server
// started with a number clock fails at start, not at its first tick. The door clocks that were missing (the monthly check at the run and author
// routes) now reach the one clock the schedule door reads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { clockOf, clockFnOf } from '../src/clockof.js';
import { listRuns, runsListPayload, createPanelServer } from '../src/panel/server.js';
import { learnAtRunEnd } from '../src/learnstore.js';
import { deliveredReporter } from '../src/resultmd.js';
import { updateConfig } from '../src/config.js';
import { fireWorld, panel } from './trigger-world.mjs';

const dirs = [];
const scratch = () => { const d = mkdtempSync(join(tmpdir(), 'clock-owner-')); dirs.push(d); return d; };
test.after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const FUNCTION_WORDS = /handed over as a function/;

test('clockOf: no clock is the real time, a function is its reading, a number or a Date is refused in plain words', () => {
  const before = Date.now();
  const real = clockOf({});
  assert.ok(real >= before && real <= Date.now());
  assert.ok(Math.abs(clockOf(undefined) - Date.now()) < 1000, 'no options reads the real clock');
  assert.equal(clockOf({ now: () => 42 }), 42);
  assert.throws(() => clockOf({ now: 42 }), FUNCTION_WORDS);
  assert.throws(() => clockOf({ now: new Date() }), /a Date was given/);
  assert.equal(clockFnOf(undefined), Date.now);
});

test('the panel readers refuse a number clock instead of ignoring it, and read an injected function', () => {
  const home = scratch();
  assert.throws(() => listRuns({ home, now: 5 }), FUNCTION_WORDS);
  assert.throws(() => runsListPayload({ home, now: Date.now() }), FUNCTION_WORDS);
  assert.deepEqual(listRuns({ home, now: () => 5 }), []);
});

test('a server started with a number schedule clock fails at start (not at its first tick)', async () => {
  const r = await createPanelServer({ port: 0, home: scratch(), env: {}, scheduleNow: 5, sessionsRoot: scratch() }).then((s) => s, (e) => e);
  if (!(r instanceof Error)) await r.close();
  assert.ok(r instanceof Error, 'the server started');
  assert.match(r.message, FUNCTION_WORDS);
});

test('the author door\'s monthly check reads the door clock (it read the real one before)', async () => {
  const w = await fireWorld();
  updateConfig({ monthlyLimitUsd: 100 }, { home: w.home });
  let reads = 0;
  const real = w.now;
  const spy = Object.assign(() => { reads += 1; return real(); }, real);
  const p2 = await panel({ home: w.home, now: spy });
  const before = reads;
  const r = await p2.get('/api/author/monthly-check?cap=5');
  assert.equal(r.status, 200);
  assert.ok(reads > before, 'the monthly check never read the injected clock');
});

test('learnings and the run report take a clock function: a Date is refused', () => {
  const home = scratch();
  assert.throws(() => learnAtRunEnd({ home, runid: 'r1', events: [], auditFiles: [], spec: { job: 'j' }, specHash: 'h', workdir: null, trust: 'deterministic', now: new Date() }), /a Date was given/);
  assert.throws(() => deliveredReporter({ closeDecl: { stages: [] }, jobLines: [], job: 'j', runNo: 1, now: new Date() })([]), /a Date was given/);
  assert.doesNotThrow(() => deliveredReporter({ closeDecl: { stages: [] }, jobLines: [], job: 'j', runNo: 1, now: () => 0 })([]));
});

test('guard: no src file asks whether `now` is a number or defaults it to a Date, and every panel monthly check passes the door clock', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
  const files = walk(join(root, 'src'));
  const hits = files.flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f: relative(root, f), l, n: i + 1 }))
    .filter(({ l }) => /typeof [\w.]*now\w* === 'number'|\bnow = new Date\(\)/.test(l) && !l.trim().startsWith('//') && !l.trim().startsWith('*')).map(({ f: ff, n }) => `${ff}:${n}`));
  // left on purpose: `pickDelivery` is a published export whose `now` is a Date (bareloop.context.md); changing it is a breaking change for hamr to rule
  assert.deepEqual(hits, ['src/source.js:1031']);
  const bare = files.filter((f) => f.includes('/panel/')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f: relative(root, f), l, n: i + 1 }))
    .filter(({ l }) => /checkMonthlyRoom\(\{/.test(l) && !/\bnow\b/.test(l)).map(({ f: ff, n }) => `${ff}:${n}`));
  assert.deepEqual(bare, []);
});
