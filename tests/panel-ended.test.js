// PANEL-BUILD.md P5 items 1 + 2 — the Ended block and Resume.
//
// Every server test drives the REAL panel server on an ephemeral port with an injected
// scratch `home` (never the real ~/.config/bareloop). The spawn seam (`spawnFn`) is the
// ONE stub: it replaces the child process only, so the route's own gate, spec-writing,
// hashing and argv assembly are the code under test. The Ended sentences come from the
// real `endedFor` / `getRunDetail` over real spine files.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, utimesSync, appendFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { createPanelServer, endedFor, getRunDetail, getStartFrom, listRuns } from '../src/panel/server.js';
import { appendRun } from '../src/runlist.js';
import { jobSpecHash } from '../src/job.js';
import { specOf } from './trigger-world.mjs';
import { isReusableGreen } from '../src/panel/status.js';
import { makePatient, PLAN, go, dyingAt } from './planrun-fixtures.js';

/** @type {string[]} */
const tmpDirs = [];
after(() => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });
function tmp() {
  const d = mkdtempSync(join(tmpdir(), 'panel-ended-'));
  tmpDirs.push(d);
  return d;
}

// a job today's validateJob admits (Resume refuses an old one at $0 before it spawns)
const SPEC = (({ model: _m, ...rest }) => ({ ...rest, description: 'p5 fixture', maxWallMs: 3_600_000 }))(specOf({ job: 'fix-types', goal: 'make types clean', cap: 8 })); // names no model, like the old fixture

/**
 * One run on disk, laid out the way a panel-authored run is: the spine under
 * `<out>/source-x/<job>-bareloop/`, the signed spec at `<out>/resolved-spec.json`.
 * The spine is aged past the died window, so "still running" is never the reading.
 */
function makeRun(home, {
  runid = 'run1', outcome = 'cap-halt', spec = SPEC, jobEnd = true, spent = 8, hashOverride = null, extra = [], draft = null,
} = {}) {
  const out = tmp();
  const into = join(out, 'source-x');
  const dir = join(into, `${spec.job}-bareloop`);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(into, 'source.json'), JSON.stringify({ source: '/x', destination: '/y' }));
  writeFileSync(join(out, 'resolved-spec.json'), JSON.stringify(spec));
  const specHash = hashOverride ?? jobSpecHash(spec);
  const t = (n) => `2026-10-01T10:0${n}:00.000Z`;
  const records = [
    {
      type: 'job-start', job: spec.job, specHash, budgetUsd: spec.budgetUsd, shape: 'plan', goal: spec.goal, ts: t(0), seq: 1, ...(draft ? { draftSpentUsd: draft, draftSpendComplete: true } : {}),
    },
    { type: 'plan-accepted', plan: { schema: 'plan-v1', steps: [{ id: 'fix-types' }] }, ts: t(1), seq: 2 },
    { type: 'worker-round', kind: 'turn', costUsd: spent, ts: t(2), seq: 3 },
    ...extra,
    ...(jobEnd ? [{ type: 'job-end', outcome, spentUsd: spent, spendComplete: true, ts: t(5), seq: 99 }] : []),
  ];
  const spine = join(dir, `u-${runid}.jsonl`);
  writeFileSync(spine, `${records.map((r) => JSON.stringify(r)).join('\n')}\n`);
  const old = new Date(Date.now() - 3 * 3600 * 1000);
  utimesSync(spine, old, old);
  appendRun({
    at: '2026-10-01T10:00:00.000Z', runid, job: spec.job, spine, patient: null, via: 'run-u',
  }, { home });
  return { out, spine, specHash };
}

/** a spawn stub: records every call; `behave(child)` may write the log and emit exit */
function makeSpawn(behave = () => {}) {
  const calls = [];
  const fn = (cmd, args, opts) => {
    const child = new EventEmitter();
    child.unref = () => {};
    calls.push({ cmd, args, opts });
    setImmediate(() => behave(child));
    return child;
  };
  fn.calls = calls;
  return fn;
}

async function startServer(t, opts = {}) {
  const { close, port, token } = await createPanelServer({ port: 0, env: {}, settleMs: 40, ...opts });
  t.after(() => close());
  const base = `http://127.0.0.1:${port}`;
  const post = (path, body, { withToken = true } = {}) => fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(withToken ? { 'x-bareloop-token': token } : {}) },
    body: JSON.stringify(body ?? {}),
  });
  return { base, post, token };
}

// ---------------------------------------------------------------------------
// item 1 — the Ended block (code-owned sentences, one owner for card + detail)
// ---------------------------------------------------------------------------

test('F265: a stuck loop of refused tool arguments is said in plain words naming what the model did, never "(code: interpreter-red)"', () => {
  const badCall = { kind: 'arg-type', tool: 'shell_write', param: 'content', expected: 'string', got: 'object' };
  for (const outcome of ['interpreter-red', 'escalated']) {
    const e = endedFor({ outcome, stopReason: 'worker loop: stuck:shell_write', spentUsd: 1, budgetUsd: 8, lastEscalation: { category: 'interpreter-red', badCall } }, { died: false, lastThing: null }, {});
    assert.equal(e.reason, 'The model kept sending the content of shell_write as a JSON object instead of a string, and the tool refused it every time, so the step stopped.', outcome);
    assert.equal(e.next, 'Change the job: press Reuse workflow.');
    assert.doesNotMatch(e.reason, /interpreter-red/);
  }
  const missing = endedFor({ outcome: 'interpreter-red', stopReason: null, spentUsd: 1, budgetUsd: 8, lastEscalation: { category: 'interpreter-red', badCall: { kind: 'arg-missing', tool: 'shell_edit', param: 'newText' } } }, { died: false, lastThing: null }, {});
  assert.equal(missing.reason, 'The model kept leaving out the newText of shell_edit, and the tool refused it every time, so the step stopped.');
  // no structured fault: the old generic sentence stays
  const plain = endedFor({ outcome: 'interpreter-red', stopReason: null, spentUsd: 1, budgetUsd: 8, lastEscalation: { category: 'interpreter-red' } }, { died: false, lastThing: null }, {});
  assert.equal(plain.reason, 'Stopped before or outside the work (code: interpreter-red).');
});

test('endedFor: the table — every outcome maps to its fixed reason, next line and buttons', () => {
  const ok = { ok: true };
  const no = { ok: false, why: 'it is still running' };
  const live = (outcome, extra = {}) => endedFor({ outcome, stopReason: null, spentUsd: 8, budgetUsd: 8, ...extra }, { died: false, lastThing: null }, extra.o ?? {});
  assert.equal(live(null), null, 'no Ended block while a run is live');
  assert.deepEqual(live('green'), { reason: 'Goal met.', next: 'Nothing to do.', line: 'goal met', actions: [{ id: 'reuse', label: 'Reuse workflow' }] });
  assert.equal(live('already-green').reason, 'Goal met.');
  assert.deepEqual(live('already-green').actions, [{ id: 'reuse', label: 'Reuse workflow' }], 'already-green offers Reuse workflow too (one door; the card decides the path)');
  assert.equal(live('green', { o: { destinationRefused: 'folder is read only' } }).reason, 'Goal met, but the output could not be delivered.');
  // item 3 (hamr 2026-10-08): the delivery-refused ending follows the same reuse rule — only a green that earned it offers Reuse workflow
  assert.deepEqual(live('green', { o: { destinationRefused: 'folder is read only' } }).actions, [{ id: 'reuse', label: 'Reuse workflow' }]);
  for (const out of ['already-green', 'satisfied']) {
    const r = live(out, { o: { destinationRefused: 'folder is read only' } });
    assert.equal(r.reason, 'Goal met, but the output could not be delivered.', out);
    assert.deepEqual(r.actions, [{ id: 'reuse', label: 'Reuse workflow' }], `${out}: Reuse workflow on every ending`);
  }

  const cap = live('cap-halt', { o: { resume: ok } });
  assert.equal(cap.reason, 'Money cap reached ($8.00 of $8.00).');
  assert.deepEqual(cap.rows, [['raise the cap:', 'Cap $ on the Chat card'], ['then:', 'press Resume']]);
  assert.equal(cap.next, 'raise the cap: Cap $ on the Chat card\nthen: press Resume', 'next stays the plain-text form of the rows');
  assert.deepEqual(cap.actions, [{ id: 'resume', label: 'Resume' }, { id: 'reuse', label: 'Reuse workflow' }], 'Resume then Reuse workflow');
  assert.equal(cap.line, 'money cap reached — resume');

  const wall = live('wall-halt', { o: { resume: ok } });
  assert.equal(wall.reason, 'Time cap reached.');
  assert.deepEqual(wall.rows, [['raise the time:', 'Time cap (min) on the Chat card'], ['then:', 'press Resume']]);

  const dead = { category: 'provider-red', detail: 'HTTP 503' };
  const prov = live('provider-red', { stopReason: 'HTTP 503', lastEscalation: dead, o: { resume: ok } });
  assert.equal(prov.reason, 'The AI call failed.\nWhat it said: HTTP 503');
  assert.equal(prov.next, 'Resume.');
  assert.equal(prov.line, 'the model provider failed — resume', 'one provider-failure wording (hamr 2026-11-26)');
  assert.equal(live('provider-red', { stopReason: 'HTTP 503' }).line, 'the model provider failed');

  assert.equal(live('step-stalled', { o: { resume: ok } }).reason, 'A step stopped making progress.');

  // Reuse workflow (2026-10-03): the button is for GREEN rows only; every red row says where to change the job
  const stalled = live('step-stalled', { o: { resume: ok } });
  assert.deepEqual(stalled.actions, [{ id: 'resume', label: 'Resume' }, { id: 'reuse', label: 'Reuse workflow' }], 'stalled: Resume, Reuse workflow');
  assert.deepEqual(stalled.rows, [['resume:', 'press Resume'], ['or change the job:', 'press Reuse workflow']]);
  assert.deepEqual(live('green', { o: { destinationRefused: 'folder is read only' } }).actions, [{ id: 'reuse', label: 'Reuse workflow' }], 'green + destination refused keeps Reuse workflow');
  assert.match(live('green', { o: { destinationRefused: 'x' } }).next, /Reuse workflow/);
  for (const o of ['cap-halt', 'wall-halt', 'stopped', 'provider-red']) {
    assert.ok(live(o, { o: { resume: ok } }).actions.some((a) => a.id === 'reuse'), `${o}: one door: always Reuse workflow`);
    assert.ok(live(o, { o: { resume: no } }).actions.some((a) => a.id === 'reuse'), `${o} (not resumable): one door: always Reuse workflow`);
  }
  for (const cat of ['wall-halt', 'provider-red']) {
    const e = endedFor({ outcome: 'escalated', stopReason: null, spentUsd: 1, budgetUsd: 8, lastEscalation: { category: cat } }, { died: false, lastThing: null }, {});
    assert.deepEqual(e.actions, [ { id: 'reuse', label: 'Reuse workflow' }], `escalated ${cat}: Reuse workflow only`);
    assert.equal(e.next, 'Change the job: press Reuse workflow.');
  }

  for (const o of ['plan-red', 'check-red', 'step-red', 'escalated']) {
    const r = live(o, { stopReason: 'tests failing' });
    assert.match(r.reason, /^Goal not met — the checks said no \(tests failing\)\.$/, o);
    assert.deepEqual(r.actions, [ { id: 'reuse', label: 'Reuse workflow' }], `${o} offers Reuse workflow only`);
    assert.equal(r.next, 'Change the job: press Reuse workflow.', o);
  }
  assert.match(live('close-red').reason, /^The check itself broke \(instrument fault\), not your goal\.$/);
  for (const o of ['pricing-red', 'unapproved-spec', 'job-red', 'branch-red', 'interpreter-red', 'recipe-stale', 'close-unsupported', 'smoke-red', 'runner-drained']) {
    assert.equal(live(o, { stopReason: 'human-confirms stage raw engine detail' }).reason, `Stopped before or outside the work (code: ${o}).`, o);
  }

  const died = endedFor({ outcome: null, stopReason: null, spentUsd: null, budgetUsd: 8 }, { died: true, lastThing: 'a scout model call at 2026-10-01 10:02' }, { resume: ok });
  assert.match(died.reason, /^died — no ending was recorded \(killed, crashed, or the machine slept\)\. Last thing it did: a scout model call at 2026-10-01 10:02\.$/);
  assert.deepEqual(died.actions, [{ id: 'resume', label: 'Resume' }, { id: 'reuse', label: 'Reuse workflow' }], 'died: Resume, Reuse workflow');

  // never a button the engine would refuse
  const refused = live('cap-halt', { o: { resume: no } });
  assert.deepEqual(refused.actions, [ { id: 'reuse', label: 'Reuse workflow' }], 'a refused Resume is never offered; Reuse workflow still is');
  assert.match(refused.next, /^Resume is not available for this run \(it is still running\)\. Change the job: press Reuse workflow\.$/);
});

// the REAL escalation record of run mup3h70u (the strike governor filed under category cap-halt),
// copied verbatim from its spine — the money cap never fired on that run ($0.28 of $1.50)
const MUP3H70U_ESCALATION = {
  type: 'escalation',
  category: 'cap-halt',
  decisionReady: true,
  verdicts: ['needs_revision', 'worker-crash', 'worker-crash', 'worker-crash'],
  spend: { runs: 4, strikes: 2, strikeLimit: 2 },
  decision: "2/2 strikes — the fix loop stopped making progress against the close's own numbers (no stage improved — (unstaged) 2 → 2 → 2). Continue, change approach, or stop?",
  options: ['revise the goal/spec so the work is reachable (a spec edit, so the new hash needs re-approval)', 'this cannot be resumed — the close already rendered its verdict against the tree; revise the goal/spec and rerun fresh (a new hash needs re-approval)', 'abandon the task'],
  seq: 236,
  ts: '2026-10-01T05:50:31.666Z',
};

test('ITEM 1: an escalated run whose escalation is the STRIKE governor (category cap-halt, spend.strikes) is "stopped improving", never the money cap, and never resumable', () => {
  const home = tmp();
  makeRun(home, { runid: 'strike1', outcome: 'escalated', spent: 0.28, spec: { ...SPEC, budgetUsd: 1.5 }, extra: [MUP3H70U_ESCALATION] });
  const d = getRunDetail('strike1', { home });
  assert.equal(d.ended.reason, 'The fix loop stopped improving (2 of 2 tries, no check got better).');
  assert.equal(d.ended.next, 'Change the job: press Reuse workflow.');
  assert.deepEqual(d.ended.actions, [{ id: 'reuse', label: 'Reuse workflow' }]);
  assert.doesNotMatch(d.ended.reason, /Money cap/);
  assert.equal(listRuns({ home }).find((r) => r.runid === 'strike1').endedLine, 'stopped improving');
});

test('ITEM 1: "Money cap reached" needs a money-halt record (escalated) or the job-end outcome cap-halt itself', () => {
  const home = tmp();
  makeRun(home, { runid: 'mh1', outcome: 'escalated', spent: 1.5, spec: { ...SPEC, budgetUsd: 1.5 }, extra: [MUP3H70U_ESCALATION, { type: 'money-halt', budgetUsd: 1.5, remainingUsd: 0, ts: '2026-10-01T10:04:00.000Z', seq: 60 }] });
  assert.equal(getRunDetail('mh1', { home }).ended.reason, 'Money cap reached ($1.50 of $1.50).');
  makeRun(home, { runid: 'mh2', outcome: 'cap-halt', spent: 1.5, spec: { ...SPEC, budgetUsd: 1.5 } });
  assert.equal(getRunDetail('mh2', { home }).ended.reason, 'Money cap reached ($1.50 of $1.50).');
});

test('ITEM 2: a terminal outcome never says "Resume is not available" or leaks engine prose; only resumable classes may', () => {
  const home = tmp();
  makeRun(home, { runid: 'esc2', outcome: 'escalated', extra: [MUP3H70U_ESCALATION] });
  const d = getRunDetail('esc2', { home });
  assert.doesNotMatch(d.ended.next, /Resume is not available|answer, not a stop/);
  // a resumable class with no signed spec says so in plain words
  makeRun(home, { runid: 'cap2', hashOverride: 'nope' });
  assert.match(getRunDetail('cap2', { home }).ended.next, /^Resume is not available for this run \(no signed job file beside this run matches the hash it ran under\)\. Change the job: press Reuse workflow\.$/);
});

test('ITEM 3: "stopped before or outside the work" shows the code only — raw engine detail (e.g. a retired hitl stage) never reaches the page', () => {
  const home = tmp();
  makeRun(home, { runid: 'hitl1', outcome: 'hitl-decision-red', extra: [{ type: 'escalation', category: 'hitl-decision-red', detail: 'no human-confirms stage in this close', ts: '2026-10-01T10:04:00.000Z', seq: 70 }] });
  const d = getRunDetail('hitl1', { home });
  assert.equal(d.ended.reason, 'Stopped before or outside the work (code: hitl-decision-red).');
  assert.doesNotMatch(JSON.stringify(d.ended), /human-confirms/);
});

test('getRunDetail + listRuns: a cap-halt run carries the Ended block, the Resume action and the card line', () => {
  const home = tmp();
  makeRun(home, { runid: 'cap1' });
  const d = getRunDetail('cap1', { home });
  assert.equal(d.ended.reason, 'Money cap reached ($8.00 of $8.00).');
  assert.deepEqual(d.ended.actions, [{ id: 'resume', label: 'Resume' }, { id: 'reuse', label: 'Reuse workflow' }]);
  assert.equal(d.resume.budgetUsd, 8);
  assert.equal(d.resume.maxWallMin, 60);
  assert.equal(d.resume.spentUsd, 8);
  assert.equal(typeof d.resume.wallUsedMs, 'number', 'the time used so far rides with the resume plan — the route\'s time refusal reads the same figure');
  const row = listRuns({ home }).find((r) => r.runid === 'cap1');
  assert.equal(row.endedLine, 'money cap reached — resume');
  assert.equal(row.glyph, '■', 'a capped run wears the stop sign (hamr 2026-11-24)');
});

test('getRunDetail: a green run reads "Goal met." with no Resume; a died run reads Stopped with no ending and glyph ?', () => {
  const home = tmp();
  makeRun(home, { runid: 'grn1', outcome: 'green' });
  const g = getRunDetail('grn1', { home });
  assert.equal(g.ended.reason, 'Goal met.');
  assert.equal(g.ended.next, 'Nothing to do.');
  assert.deepEqual(g.ended.actions, [{ id: 'reuse', label: 'Reuse workflow' }]);
  assert.equal(g.resume, null);

  makeRun(home, { runid: 'died1', jobEnd: false });
  const d = getRunDetail('died1', { home });
  assert.equal(d.glyph, '?', 'died is never [✗]');
  assert.match(d.ended.reason, /^died — no ending was recorded \(killed, crashed, or the machine slept\)\. Last thing it did: .+\.$/);
  assert.deepEqual(d.ended.actions, [{ id: 'resume', label: 'Resume' }, { id: 'reuse', label: 'Reuse workflow' }]);
});

test('getRunDetail: a destination-refused record on a green names the delivery failure', () => {
  const home = tmp();
  makeRun(home, { runid: 'dst1', outcome: 'green', extra: [{ type: 'destination-refused', code: 'D1', detail: 'folder is read only', ts: '2026-10-01T10:04:00.000Z', seq: 50 }] });
  assert.equal(getRunDetail('dst1', { home }).ended.reason, 'Goal met, but the output could not be delivered.');
});

test('getRunDetail: a run with a job-end the engine would refuse to resume (plan-red) shows no Resume, and a missing signed spec hides it', () => {
  const home = tmp();
  makeRun(home, { runid: 'red1', outcome: 'plan-red' });
  assert.deepEqual(getRunDetail('red1', { home }).ended.actions, [{ id: 'reuse', label: 'Reuse workflow' }], 'a red run offers Reuse workflow too (one door)');
  // cap-halt but the spec beside it is not the one the run was signed under
  makeRun(home, { runid: 'stale1', hashOverride: 'not-the-hash' });
  const s = getRunDetail('stale1', { home });
  assert.deepEqual(s.ended.actions, [{ id: 'reuse', label: 'Reuse workflow' }], 'cap-halt with no usable signed spec: Resume is hidden, Reuse workflow stays');
  assert.match(s.ended.next, /no signed job file beside this run matches the hash/);
});

// ---------------------------------------------------------------------------
// item 2 — POST /api/runs/:runid/resume
// ---------------------------------------------------------------------------

test('resume route: refused without the human-click token', async (t) => {
  const home = tmp();
  makeRun(home, { runid: 'tok1' });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  const res = await post('/api/runs/tok1/resume', {}, { withToken: false });
  assert.equal(res.status, 403);
  assert.equal(spawnFn.calls.length, 0, 'nothing spawned');
});

test('resume route: unknown run is 404; a run that cannot be resumed is 409 with the reason and spawns nothing', async (t) => {
  const home = tmp();
  makeRun(home, { runid: 'red2', outcome: 'plan-red' });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  assert.equal((await post('/api/runs/nope/resume', {})).status, 404);
  const r = await post('/api/runs/red2/resume', {});
  assert.equal(r.status, 409);
  assert.match((await r.json()).error, /Resume is not available for this run \(it ended with an answer, not a stop/);
  assert.equal(spawnFn.calls.length, 0);
});

test('resume route: unchanged caps spawn run-u with the SAME signed spec, --resume <runid> and --approve <its hash>; nothing is written', async (t) => {
  const home = tmp();
  const { out, specHash } = makeRun(home, { runid: 'same1', spent: 5, draft: 0.5 });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn, bareloopBin: '/x/bareloop.mjs' });
  const res = await post('/api/runs/same1/resume', { budgetUsd: 8, maxWallMin: 60 });
  assert.equal(res.status, 200, JSON.stringify(await res.clone().json()));
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.capsChanged, false);
  assert.equal(spawnFn.calls.length, 1);
  const { cmd, args, opts } = spawnFn.calls[0];
  assert.equal(cmd, 'setsid');
  assert.equal(opts.detached, true);
  const i = args.indexOf('run-u');
  assert.deepEqual(args.slice(i, i + 7), ['run-u', '--spec', join(out, 'resolved-spec.json'), '--resume', 'same1', '--approve', specHash]);
  assert.ok(args.includes('systemd-inhibit'), 'held under the inhibitor, like Sign & run');
  assert.deepEqual(args.slice(args.indexOf('--draft-spent-usd'), args.indexOf('--draft-spent-usd') + 2), ['--draft-spent-usd', '0.5'], 'the drafting fold rides every leg');
  assert.deepEqual(readdirSync(out).filter((n) => n !== 'run.log').sort(), ['resolved-spec.json', 'source-x'], 'no revision file when the caps did not change');
});

test('resume route: an older spec\'s Settings line rides as --model / --provider (hash untouched); with none given, no such flags', async (t) => {
  const home = tmp();
  makeRun(home, { runid: 'line1', spent: 5 });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  assert.equal((await post('/api/runs/line1/resume', { budgetUsd: 8, maxWallMin: 60, model: 'm-one', provider: 'A_KEY' })).status, 200);
  const args = spawnFn.calls[0].args;
  assert.deepEqual(args.slice(args.indexOf('--model'), args.indexOf('--model') + 4), ['--model', 'm-one', '--provider', 'A_KEY']);
  assert.ok(args.indexOf('--model') > args.indexOf('--approve'));
  const home2 = tmp();
  makeRun(home2, { runid: 'line2', spent: 5 });
  const spawn2 = makeSpawn();
  const two = await startServer(t, { home: home2, spawnFn: spawn2 });
  await two.post('/api/runs/line2/resume', { budgetUsd: 8, maxWallMin: 60 });
  assert.equal(spawn2.calls[0].args.includes('--model') || spawn2.calls[0].args.includes('--provider'), false);
});

test('resume route: raised caps write resolved-spec-r1.json beside the original (never over it) and approve the NEW hash', async (t) => {
  const home = tmp();
  const { out, specHash } = makeRun(home, { runid: 'raise1' });
  const original = readFileSync(join(out, 'resolved-spec.json'), 'utf8');
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  const res = await post('/api/runs/raise1/resume', { budgetUsd: 12, maxWallMin: 90 });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).capsChanged, true);
  assert.equal(readFileSync(join(out, 'resolved-spec.json'), 'utf8'), original, 'the signed spec is untouched');
  const revised = JSON.parse(readFileSync(join(out, 'resolved-spec-r1.json'), 'utf8'));
  assert.equal(revised.budgetUsd, 12);
  assert.equal(revised.maxWallMs, 90 * 60000);
  assert.equal(revised.goal, SPEC.goal, 'only the caps moved');
  const newHash = jobSpecHash(revised);
  assert.notEqual(newHash, specHash, 'a raised cap is a different signature');
  const { args } = spawnFn.calls[0];
  assert.equal(args[args.indexOf('--approve') + 1], newHash);
  assert.equal(args[args.indexOf('--spec') + 1], join(out, 'resolved-spec-r1.json'));
  // a second resume under another raise takes r2, never overwriting r1
  const before = readFileSync(join(out, 'resolved-spec-r1.json'), 'utf8');
  const res2 = await post('/api/runs/raise1/resume', { budgetUsd: 15 });
  assert.equal(res2.status, 200);
  assert.equal(readFileSync(join(out, 'resolved-spec-r1.json'), 'utf8'), before);
  assert.equal(JSON.parse(readFileSync(join(out, 'resolved-spec-r2.json'), 'utf8')).budgetUsd, 15);
});

test('resume route: a resumed run (signed under r1) is resumed again under ITS caps, not the original', async (t) => {
  const home = tmp();
  const spec1 = { ...SPEC, budgetUsd: 12 };
  // lay the run out by hand: its spine says it ran under the r1 hash
  const r = makeRun(home, { runid: 'chain1', spec: spec1 });
  // the original file is the 8-dollar spec; the spine's hash is spec1's — so only r1 matches
  writeFileSync(join(r.out, 'resolved-spec.json'), JSON.stringify(SPEC));
  writeFileSync(join(r.out, 'resolved-spec-r1.json'), JSON.stringify(spec1));
  const d = getRunDetail('chain1', { home });
  assert.equal(d.resume.budgetUsd, 12, 'the form prefills the caps the run actually ran under');
});

test('resume route: bad caps are 400 and spawn nothing', async (t) => {
  const home = tmp();
  makeRun(home, { runid: 'bad1' });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  assert.equal((await post('/api/runs/bad1/resume', { budgetUsd: -3 })).status, 400);
  assert.equal((await post('/api/runs/bad1/resume', { budgetUsd: 'abc' })).status, 400);
  assert.equal((await post('/api/runs/bad1/resume', { budgetUsd: 8, maxWallMin: 0 })).status, 400);
  assert.equal(spawnFn.calls.length, 0);
});

test('ITEM 5: a money cap at or below what is already spent, or a time cap at or below the time used, is refused at $0 — nothing written, nothing spawned', async (t) => {
  const home = tmp();
  const { out } = makeRun(home, { runid: 'low1' }); // spent 8 of 8, ~5 min used
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  for (const cap of [8, 7.5, 1]) {
    const r = await post('/api/runs/low1/resume', { budgetUsd: cap });
    assert.equal(r.status, 400, `cap ${cap}`);
    assert.match((await r.json()).error, /^The money cap must be above what is already spent \(\$8\.00\) — raise it, then Resume\.$/);
  }
  const w = await post('/api/runs/low1/resume', { budgetUsd: 12, maxWallMin: 5 });
  assert.equal(w.status, 400);
  assert.match((await w.json()).error, /^The time cap must be above the time already used \(5 min\)/);
  assert.equal(spawnFn.calls.length, 0);
  assert.deepEqual(readdirSync(out).filter((n) => n !== 'source-x'), ['resolved-spec.json'], 'no revision file, no log');
  // just above is accepted
  assert.equal((await post('/api/runs/low1/resume', { budgetUsd: 8.01 })).status, 200);
});

// RULED 2026-10-16: the person never sees raw engine output; a known engine sentence passes, anything else is ONE fixed sentence + the log path
async function resumeSaying(t, runid, say) {
  const home = tmp();
  const { out } = makeRun(home, { runid, spent: 5 });
  const spawnFn = makeSpawn((child) => {
    appendFileSync(join(out, 'run.log'), say);
    child.emit('exit', 2);
  });
  const { post } = await startServer(t, { home, spawnFn });
  const res = await post(`/api/runs/${runid}/resume`, {});
  return { status: res.status, body: await res.json(), out };
}

test("resume route: a known engine sentence reaches the page as is (just that sentence)", async (t) => {
  const r = await resumeSaying(t, 'eng1', 'noise before\nNothing spent. Lower the cap, or raise the monthly limit in Settings.\n');
  assert.equal(r.status, 409);
  assert.equal(r.body.error, 'Nothing spent. Lower the cap, or raise the monthly limit in Settings.');
});

test('resume route: raw engine text (validator reds, exit status, --flags) never reaches the page: one fixed sentence with the log path', async (t) => {
  const raw = '--spec /x/resolved-spec.json fails validateJob — 1 red(s): invalid-value at closeDecl.genre — menu: TYPES\n/usr/bin/node-22 failed with exit status 2.\n--resume: that run reached its own terminal (step-red)\n';
  const r = await resumeSaying(t, 'eng2', raw);
  assert.equal(r.status, 409);
  assert.equal(r.body.error, `Resume did not start. Nothing spent. The details are in ${r.body.log}.`);
  assert.match(r.body.log, /[\\/]run\.log$/);
  assert.doesNotMatch(r.body.error, /validateJob|red\(s\)|exit status|node-22|invalid-value/);
});

test('resume route: a run whose saved job fails today\'s checks is refused at $0 in plain words, nothing spawned (RULED 2026-10-16)', async (t) => {
  const home = tmp();
  makeRun(home, { runid: 'old3', spent: 5, spec: { ...SPEC, closeDecl: { genre: 'RETIRED-GENRE', stages: [] } } });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  const res = await post('/api/runs/old3/resume', {});
  const body = await res.json();
  assert.equal(res.status, 409, JSON.stringify(body));
  assert.equal(body.error, "This run was made by an older bareloop. Its saved job doesn't pass today's checks, so it can't be resumed. Use Reuse workflow on a newer run, or start a new job.");
  assert.equal(spawnFn.calls.length, 0);
});

test('resume route: the monthly $ limit refuses before anything is spawned', async (t) => {
  const home = tmp();
  makeRun(home, { runid: 'mon1', spent: 5 });
  writeFileSync(join(home, 'config.json'), JSON.stringify({ monthlyLimitUsd: 1 }));
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  const res = await post('/api/runs/mon1/resume', { budgetUsd: 8 });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /monthly/i);
  assert.equal(spawnFn.calls.length, 0);
});

// ---------------------------------------------------------------------------
// the PAGE: the Ended block and the Resume confirm, extracted verbatim from
// src/panel/index.html and driven against a tiny hand-rolled fake DOM (no jsdom).
// ---------------------------------------------------------------------------

const PAGE = readFileSync(fileURLToPath(new URL('../src/panel/index.html', import.meta.url)), 'utf8');
function fnSrc(name) {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `expected function ${name} in the page`);
  let depth = 0;
  let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) {
    if (PAGE[i] === '{') depth += 1;
    else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; }
  }
  return PAGE.slice(start, i + 1);
}

function makePage({ currentRunid = 'run1' } = {}) {
  const els = {};
  const clicks = [];
  const mk = (id) => {
    const subs = {};
    const el = {
      id, hidden: false, className: '', innerHTML: '', textContent: '', value: '', disabled: false, handlers: {},
      addEventListener(ev, fn) { el.handlers[ev] = fn; },
      click() { clicks.push(id); },
      querySelector(sel) { if (!subs[sel]) subs[sel] = mk(`${id}>${sel}`); return subs[sel]; },
    };
    return el;
  };
  const document = { getElementById(id) { if (!els[id]) els[id] = mk(id); return els[id]; } };
  const posts = [];
  let postResult = { status: 200, body: { ok: true } };
  const authorPost = (path, body) => { posts.push({ path, body }); return Promise.resolve(postResult); };
  const refreshed = [];
  const rendered = [];
  const selected = [];
  const timers = [];
  let detailAfter = { glyph: '✗', died: false };
  // eslint-disable-next-line no-new-func
  const factory = new Function('document', 'authorPost', 'refreshRunsList', 'setTimeout', 'renderJob', 'selectRun', 'getJSON', 'initialRunid', `
    var currentRunid = initialRunid;
    ${fnSrc('escapeXml')}
    ${fnSrc('panelMoney')}
    var lastEndedSig = null;
    var stopAsked = {};
    function reuseWorkflow() {}
    ${fnSrc('summaryRow')}
    ${fnSrc('nextRow')}
    ${fnSrc('renderEnded')}
    ${fnSrc('renderRunActions')}
    ${fnSrc('afterResumeRefresh')}
    return { renderEnded: renderEnded, renderRunActions: renderRunActions, setCurrent: function(v){ currentRunid = v; } };
  `);
  const page = factory(document, authorPost, (f) => refreshed.push(f), (fn, ms) => { timers.push(ms); fn(); }, (j) => rendered.push(j), (...a) => selected.push(a),
    () => Promise.resolve(detailAfter), currentRunid);
  return {
    ...page, document, posts, refreshed, els, clicks, rendered, selected, timers, setPostResult(r) { postResult = r; }, setDetailAfter(d) { detailAfter = d; },
  };
}

const DETAIL = {
  runid: 'run1',
  glyph: '✗',
  died: false,
  ended: {
    reason: 'Money cap reached ($8.00 of $8.00).', next: 'raise the cap: Cap $ on the Chat card\nthen: press Resume', rows: [['raise the cap:', 'Cap $ on the Chat card'], ['then:', 'press Resume']], line: 'money cap reached — resume', actions: [{ id: 'resume', label: 'Resume' }],
  },
  resume: {
    budgetUsd: 8, maxWallMin: 60, spentUsd: 8, spendComplete: true, wallUsedMs: 61 * 60_000 - 5_000,
  },
};

test('page: renderEnded paints ENDED and NEXT as text only (Resume lives in the action row, only when the server offers one), and hides the block while live', () => {
  const pg = makePage();
  pg.renderEnded(DETAIL);
  const box = pg.document.getElementById('ended-block');
  assert.equal(box.hidden, false);
  assert.match(box.innerHTML, /ENDED/);
  assert.match(box.innerHTML, /Money cap reached \(\$8\.00 of \$8\.00\)\./);
  assert.match(box.innerHTML, /NEXT/);
  assert.doesNotMatch(box.innerHTML, /<button|btn-resume|btn-reuse/, 'B5: the Ended block is text only — buttons live in the Run tab\'s action row');
  pg.renderRunActions(DETAIL);
  assert.match(pg.document.getElementById('run-actions').innerHTML, /data-testid="btn-resume-run"/);

  const pg2 = makePage();
  pg2.renderEnded({ ...DETAIL, ended: { ...DETAIL.ended, actions: [] }, resume: null });
  pg2.renderRunActions({ ...DETAIL, ended: { ...DETAIL.ended, actions: [] }, resume: null });
  assert.doesNotMatch(pg2.document.getElementById('run-actions').innerHTML, /btn-resume/, 'no button the engine would refuse');

  pg2.renderEnded({ ...DETAIL, ended: null });
  assert.equal(pg2.document.getElementById('ended-block').hidden, true, 'no Ended block while a run is live');
});

test('page: renderRun calls renderEnded (an engine with a caller), and the list cards carry the endedLine', () => {
  assert.match(fnSrc('renderRun'), /renderEnded\(detail\);/);
  // the list's run card and job card carry the endedLine (the reason) from the server's row
  assert.match(fnSrc('rlRunParts'), /p\.why = r\.endedLine \|\|/);
  assert.match(fnSrc('rlJobCardHtml'), /rlRunParts\(h\)/);
});

// Q2(b) (hamr 2026-10-11): the Resume card learns from start-from whether the signed spec names a model; the resume of a
// model-less spec carries the picked line and does not move the spec hash.
test('Q2(b): start-from says whether the signed spec names a model; a resume carrying model+provider spawns on the SAME hash and writes no revision', async (t) => {
  const home = tmp();
  const { out, specHash } = makeRun(home, { runid: 'old1', spent: 5 });
  assert.equal(getStartFrom('old1', { home }).specNamesModel, false, 'SPEC names no model');
  const named = tmp();
  makeRun(named, { runid: 'new1', spent: 5, spec: { ...SPEC, model: 'deepseek-flash' } });
  assert.equal(getStartFrom('new1', { home: named }).specNamesModel, true);
  // the Resume card filters its Model menu on what the spec holds a line to: shape, endpoint (normalised) or '' for any, shape label
  const pinned = tmp();
  makeRun(pinned, { runid: 'pin1', spent: 5, spec: { ...SPEC, provider: 'openai-api', baseUrl: 'https://Api.Example/v1/' } });
  assert.deepEqual(getStartFrom('pin1', { home: pinned }).specWorker, { provider: 'openai-api', endpoint: 'https://api.example/v1', label: 'OpenAI-compatible' });
  const anyEp = tmp();
  makeRun(anyEp, { runid: 'any1', spent: 5, spec: { ...SPEC, provider: 'anthropic-api' } });
  assert.deepEqual(getStartFrom('any1', { home: anyEp }).specWorker, { provider: 'anthropic-api', endpoint: '', label: 'Anthropic' });
  const spawnFn = makeSpawn();
  const { post } = await startServer(t, { home, spawnFn });
  assert.equal((await post('/api/runs/old1/resume', { budgetUsd: 8, maxWallMin: 60, model: 'deepseek-flash', provider: 'DEEPSEEK_API_KEY' })).status, 200);
  const args = spawnFn.calls[0].args;
  assert.equal(args[args.indexOf('--approve') + 1], specHash);
  assert.equal(specHash, jobSpecHash(SPEC), 'the hash is the unchanged signed spec\'s');
  assert.deepEqual(args.slice(args.indexOf('--model'), args.indexOf('--model') + 4), ['--model', 'deepseek-flash', '--provider', 'DEEPSEEK_API_KEY']);
  assert.deepEqual(readdirSync(out).filter((n) => n !== 'run.log').sort(), ['resolved-spec.json', 'source-x'], 'no revision file');
});

test('a replan answer cut off at its length limit says so in plain words, never "model provider failed" or "checks said no" (hamr 2026-10-16, run mv9gm796)', () => {
  const e = endedFor({
    outcome: 'plan-red', stopReason: 'The replan answer was cut off at its length limit, so no new plan came back.', spentUsd: 1, budgetUsd: 8,
    lastEscalation: { category: 'plan-red', cause: 'truncated', phase: 'replan' },
  }, { died: false, lastThing: null }, {});
  assert.equal(e.reason, 'The replan answer was cut off at its length limit, so no new plan came back.');
  assert.doesNotMatch(`${e.reason} ${e.line}`, /provider|checks said no|truncated|max_tokens/);
  // an ordinary plan-red keeps its words
  const plain = endedFor({ outcome: 'plan-red', stopReason: 'x', spentUsd: 1, budgetUsd: 8, lastEscalation: null }, { died: false, lastThing: null }, {});
  assert.match(plain.reason, /checks said no/);
});

test('isReusableGreen: one spelling - green and already-green reuse; satisfied, held and reds do not; the Ended block reads it', () => {
  for (const o of ['green', 'already-green']) assert.equal(isReusableGreen(o), true, o);
  for (const o of ['satisfied', 'green-held', 'plan-red', 'cap-halt', null, undefined]) assert.equal(isReusableGreen(o), false, String(o));
  const at = (outcome, extra = {}) => endedFor({ outcome, stopReason: null, spentUsd: 1, budgetUsd: 8 }, { died: false, lastThing: null }, extra);
  assert.equal(at('already-green').next, at('green').next, 'an already-green ends like a green: nothing left to do');
  assert.equal(at('already-green', { destinationRefused: 'x' }).next, at('green', { destinationRefused: 'x' }).next);
  assert.notEqual(at('satisfied').next, at('green').next);
});

// ---------------------------------------------------------------------------
// a run whose AI call failed says it in plain words (hamr "A", 2026-12-26)
// ---------------------------------------------------------------------------

const FAULT = 'The AI call failed.';
const faultWords = (said) => `${FAULT}\nWhat it said: ${said}`;
/** run my3yrp01's own records (hamr read the old sentence off it, wifi off), the signed hash swapped for the fixture spec's */
const MY3YRP01 = readFileSync(fileURLToPath(new URL('./fixtures/provider-red/u-my3yrp01.jsonl', import.meta.url)), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const escalationOf = (detail) => ({ ...MY3YRP01.find((r) => r.type === 'escalation'), detail });
const providerRed = (detail, o = {}) => endedFor({ outcome: 'provider-red', stopReason: `provider-red — composed — ${detail}`, spentUsd: 0, budgetUsd: 8, lastEscalation: { category: 'provider-red', detail }, ...o }, { died: false, lastThing: null }, { resume: { ok: true } });

test('run my3yrp01: the ENDED row and the why row say the provider failed, what it said, and Resume', () => {
  const home = tmp();
  const spec = { ...SPEC, job: 'walk-no-total' };
  const { spine } = makeRun(home, { runid: 'my3yrp01', spec });
  writeFileSync(spine, MY3YRP01.map((r) => JSON.stringify(r.type === 'job-start' ? { ...r, specHash: jobSpecHash(spec) } : r)).join('\n') + '\n');
  const old = new Date(Date.now() - 3 * 3600 * 1000);
  utimesSync(spine, old, old);
  const d = getRunDetail('my3yrp01', { home });
  const said = faultWords('getaddrinfo EAI_AGAIN api.deepseek.com');
  assert.equal(d.ended.reason, said);
  assert.equal(d.ended.next, 'Resume.');
  assert.equal(d.stopReason, said, 'the why row');
  assert.ok(d.endedText.endsWith(` · failed · ${said}`), d.endedText);
  assert.equal(d.ended.line, 'the model provider failed — resume', 'the short label is not changed');
});

test('a provider failure: the worker prefix is dropped, no detail is the first line alone, an escalated end reads the same', () => {
  assert.equal(providerRed('worker loop: socket hang up').reason, faultWords('socket hang up'));
  assert.equal(providerRed(undefined).reason, FAULT);
  assert.equal(endedFor({ outcome: 'provider-red', stopReason: 'provider-red', spentUsd: 0, budgetUsd: 8 }, { died: false, lastThing: null }, {}).reason, FAULT);
  const e = endedFor({ outcome: 'escalated', stopReason: 'composed', spentUsd: 1, budgetUsd: 8, lastEscalation: { category: 'provider-red', detail: 'worker loop: socket hang up' } }, { died: false, lastThing: null }, {});
  assert.equal(e.reason, faultWords('socket hang up'));
  assert.equal(e.next, 'Change the job: press Reuse workflow.');
});

test('only the two-line sentence asks the page to break it: every other ending, a gap with newlines included, lays out as before', () => {
  assert.equal(providerRed('socket hang up').lineBreak, true);
  assert.equal(providerRed('worker loop: truncated:max_tokens').lineBreak, undefined);
  assert.equal(providerRed(undefined).lineBreak, undefined, 'one line');
  const gap = endedFor({ outcome: 'plan-red', stopReason: 'close stage "t" failed:\nnot ok 1', spentUsd: 1, budgetUsd: 8 }, { died: false, lastThing: null }, {});
  assert.equal(gap.lineBreak, undefined);
});

test('a provider failure: a secret is masked and the detail is cut to 120 characters', () => {
  const key = `sk-ant-${'a1B2'.repeat(10)}`;
  const masked = providerRed(`401 bad key ${key}`).reason;
  assert.ok(!masked.includes(key), masked);
  assert.match(masked, /\[REDACTED:/);
  assert.equal(providerRed('x'.repeat(200)).reason, faultWords(`${'x'.repeat(120)}…`));
});

test('an answer cut off at its length limit is not called a connection fault: it reads what it read (F229)', () => {
  const home = tmp();
  makeRun(home, { runid: 'cut1', outcome: 'provider-red', extra: [{ ...escalationOf('worker loop: truncated:max_tokens'), seq: 4 }] });
  const d = getRunDetail('cut1', { home });
  const old = d.stopReason;
  assert.equal(old, 'The scout call failed (provider-red) — no result exists. — worker loop: truncated:max_tokens', 'the why row is not changed');
  assert.equal(d.ended.reason, `The model provider failed (${old.slice(0, 120)}${old.length > 120 ? '…' : ''}).`);
});

test('a resumed leg that only the provider ended says the same under its divider', () => {
  const home = tmp();
  const t = '2026-10-01T10:06:00.000Z';
  const { spine } = makeRun(home, { runid: 'leg1', outcome: 'provider-red', extra: [{ ...escalationOf('socket hang up'), seq: 4 }] });
  appendFileSync(spine, [{ type: 'leg-resume', ts: t, seq: 100 }, { ...escalationOf('worker loop: socket hang up'), ts: t, seq: 101 }, { type: 'job-end', outcome: 'provider-red', spentUsd: 8, spendComplete: true, ts: t, seq: 102 }].map((r) => JSON.stringify(r)).join('\n') + '\n');
  assert.equal(getRunDetail('leg1', { home }).legDividers[0].checkOnly.text, `final check only: ${faultWords('socket hang up')}`);
});

// ---------------------------------------------------------------------------
// one failed AI call, one sentence, whatever the error: nothing sorts it (hamr 2026-12-26)
// ---------------------------------------------------------------------------

const { ProviderError, HaltError } = createRequire(import.meta.url)('bare-agent');
const { OpenAIProvider } = createRequire(import.meta.url)('bare-agent/providers');
const ERRORS = {
  'a 400': () => new ProviderError('[OpenAIProvider] maximum context length exceeded', { status: 400 }),
  'a 401': () => new ProviderError('[OpenAIProvider] Authentication Fails', { status: 401 }),
  'our own TypeError': () => new TypeError("Cannot read properties of undefined (reading 'x')"),
  'a refused connection': () => Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:9'), { code: 'ECONNREFUSED' }),
  'a hang up': () => Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }),
  'a 408': () => new ProviderError('request timeout', { status: 408 }),
  'a 429': () => new ProviderError('too many requests', { status: 429 }),
  'a 503': () => new ProviderError('overloaded', { status: 503 }),
};
/** the real engine, its provider throwing from call `n` on: 0 = the scout (relay), 2 = the step (ralph) */
async function thrownAt(t, n, thrower) {
  const wd = makePatient(t);
  const { outcome, events } = await go(wd, dyingAt([{ text: 'scout notes' }, { text: PLAN(wd) }], n, thrower));
  return { outcome, events, esc: events.findLast((e) => e.type === 'escalation') };
}
function detailOfRun(runid, esc) {
  const home = tmp();
  makeRun(home, { runid, outcome: 'provider-red', extra: [{ ...esc, ts: '2026-10-01T10:03:00.000Z', seq: 4 }] });
  return getRunDetail(runid, { home });
}

for (const [where, n] of [['the scout', 0], ['a step', 2]]) {
  for (const [name, thrower] of Object.entries(ERRORS)) {
    test(`${name} at ${where} reads the one sentence and what the provider said`, async (t) => {
      const { outcome, events, esc } = await thrownAt(t, n, thrower);
      assert.equal(outcome, 'provider-red');
      assert.equal(events.filter((e) => 'serviceFault' in e).length, 0);
      const d = detailOfRun('one1', esc);
      const said = faultWords(thrower().message);
      assert.equal(d.ended.reason, said);
      assert.equal(d.ended.lineBreak, true);
      assert.equal(d.ended.next, 'Resume.');
      assert.equal(d.stopReason, said, 'the why row');
    });
  }
  test(`a real provider answered 503 with an HTML page at ${where} reads the same sentence`, async (t) => {
    const server = createServer((q, res) => { q.resume(); q.on('end', () => { res.writeHead(503, { 'content-type': 'text/html' }); res.end('<html><body>503 Service Unavailable</body></html>'); }); });
    await new Promise((done) => server.listen(0, '127.0.0.1', () => done(undefined)));
    t.after(() => { server.closeAllConnections(); server.close(); });
    const real = new OpenAIProvider({ apiKey: 'test-key', model: 'deepseek-flash', baseUrl: `http://127.0.0.1:${/** @type {any} */ (server.address()).port}/v1` });
    const wd = makePatient(t);
    const scripted = dyingAt([{ text: 'scout notes' }, { text: PLAN(wd) }], Infinity);
    let i = 0;
    let thrown = '';
    const { outcome, events } = await go(wd, {
      ...scripted,
      /** @param {any[]} args */
      async generate(...args) {
        if (i++ < n) return scripted.generate(args[0], args[1]);
        try { return await real.generate(...args); } catch (e) { thrown = /** @type {Error} */ (e).message; throw e; }
      },
    });
    assert.equal(outcome, 'provider-red');
    assert.ok(thrown, 'the real provider threw');
    assert.equal(events.filter((e) => 'serviceFault' in e).length, 0);
    const reason = detailOfRun('html1', events.findLast((e) => e.type === 'escalation')).ended.reason;
    assert.equal(reason, faultWords(thrown.length > 120 ? `${thrown.slice(0, 120)}…` : thrown));
  });
  test(`an answer cut off at its length limit at ${where} never gets the field`, async (t) => {
    const wd = makePatient(t);
    // a step's cut-off is a bounded attempt, so the step case cuts the plan draft, its other provider-red route
    const script = n === 0 ? [{ text: 'half', stopReason: 'max_tokens' }] : [{ text: 'scout notes' }, { text: 'half', stopReason: 'max_tokens' }];
    const { events } = await go(wd, dyingAt(script, 9));
    const esc = events.findLast((e) => e.type === 'escalation');
    assert.equal(esc.category, 'provider-red');
    assert.ok(!('serviceFault' in esc));
    assert.match(detailOfRun('cut2', esc).ended.reason, /^The model provider failed \(/);
  });
  test(`the budget gate at ${where} never gets the field`, async (t) => {
    const { events } = await thrownAt(t, n, () => new HaltError('cap', { rule: 'budget' }));
    assert.equal(events.filter((e) => 'serviceFault' in e).length, 0);
  });
}

test('an empty provider error is the first sentence alone, and an old record\'s serviceFault is not read', () => {
  const e = providerRed('', { lastEscalation: { category: 'provider-red', serviceFault: false } });
  assert.equal(e.reason, 'The AI call failed.');
  assert.equal(e.lineBreak, undefined);
});
