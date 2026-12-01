// ITEM33-BUILD piece 9 (R7), the one turn-on of a schedule signed WITH its job (`armFor`), beyond the POC: only a run that began after the signing arms it (a Reuse of a job that already had
// greens does not), an edited workflow never does, the ticket number the run read is the first look's cut (and none is none), and the card-time schedule and the two-click door agree
// about the same job (the build doc's Unchecked item: sign with a schedule, Cancel, then set it again through the door). The REAL card routes, door, scheduler; fake MCP; injected clock.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { appendRow, readLedger } from '../src/triggerledger.js';
import { readSeen } from '../src/triggerfiles.js';
import { jobSpecHash } from '../src/job.js';
import { cardWorld } from './schedule-card-world.mjs';
import { DAILY } from './trigger-world.mjs';

const HOUR = 3_600_000;
const kinds = (f, job = 'tk-job') => readLedger(path.join(f.dir(job), 'ledger.jsonl')).rows.map((r) => r.kind);
async function tickAll(f) { await f.scheduler.tick(); await f.scheduler.settled(); await f.scheduler.tick(); }
const plainCard = (f, over = {}) => f.card({ flowType: undefined, mcp: undefined, inputs: `repo: ${f.repo}`, ...over });

test('a Reuse of a job that already had a green run: that green does NOT turn the schedule on; the new run\'s green does', async (t) => {
  const f = await cardWorld(t);
  const first = await f.signCard(plainCard(f, { jobName: 'tk-reuse' }));
  assert.equal(first.signed.status, 200);
  f.run(first.spec, { runid: 'old1', outcome: 'green', at: '2026-10-01T10:00:00.000Z' });
  // Reuse workflow: the unchanged job from its green run, with a schedule picked on the card
  const reused = await f.signCard(plainCard(f, { jobName: 'tk-reuse', startFrom: 'old1', schedule: { kind: 'daily', hour: 7, minute: 0 }, destination: 'src/' }));
  assert.equal(reused.started.body.reuse, true);
  assert.equal(reused.signed.status, 200, JSON.stringify(reused.signed));
  assert.deepEqual(reused.spec.trigger, { kind: 'daily', hour: 7, minute: 0 }, 'a reuse signs the schedule too');
  assert.equal(readLedger(path.join(f.dir('tk-reuse'), 'ledger.jsonl')).rows.at(-1).before.includes('old1'), true, 'the signing remembers the runs the job already had');
  f.now.add(HOUR);
  await tickAll(f);
  assert.equal(kinds(f, 'tk-reuse').includes('armed'), false, 'an old green is not the run this schedule waits for');
  f.run(reused.spec, { runid: 'new1', outcome: 'green', at: '2026-10-02T10:00:00.000Z' });
  await tickAll(f);
  assert.equal(kinds(f, 'tk-reuse').filter((k) => k === 'armed').length, 1);
});

test('a workflow edited since (the green run is of another workflow key) never turns the schedule on', async (t) => {
  const f = await cardWorld(t);
  const out = await f.signCard(plainCard(f, { jobName: 'tk-edit', schedule: { kind: 'daily', hour: 9, minute: 0 } }));
  f.run({ ...out.spec, goal: 'a different job entirely' }, { runid: 'e1', outcome: 'green' });
  await tickAll(f);
  assert.equal(kinds(f, 'tk-edit').includes('armed'), false);
});

test('a ticket schedule whose first green run recorded no ticket arms with no cut (the first look baselines what is there)', async (t) => {
  const f = await cardWorld(t);
  const out = await f.signCard(f.card({ jobName: 'tk-nocut', schedule: { kind: 'new-ticket' } }));
  assert.equal(out.signed.status, 200, JSON.stringify(out.signed));
  f.run(out.spec, { runid: 'g1', outcome: 'green' });
  await tickAll(f);
  const armed = readLedger(path.join(f.dir('tk-nocut'), 'ledger.jsonl')).rows.find((r) => r.kind === 'armed');
  assert.ok(armed);
  assert.equal('ticketN' in armed, false);
});

test('a clock schedule does not change the two-click door: a job scheduled AFTER its green still arms at the first check, no waiting row', async (t) => {
  const f = await cardWorld(t);
  const first = await f.signCard(plainCard(f, { jobName: 'tk-door' }));
  f.run(first.spec, { runid: 'g1', outcome: 'green' });
  const body = { runid: 'g1', when: DAILY, inputs: `repo: ${f.repo}`, destination: 'src/', capUsd: 2 };
  const pre = await f.w.post('/api/author/schedule-prepare', body);
  assert.equal(pre.status, 200, JSON.stringify(pre.body));
  const set = await f.w.post('/api/author/schedule', { ...body, hash: pre.body.hash });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.equal(set.body.armed, true);
  assert.deepEqual(kinds(f, 'tk-door'), ['signed', 'armed']);
});

test('card-time schedule and the two-click door agree: sign with a schedule, Cancel it, set it again through the door - on, not waiting', async (t) => {
  const f = await cardWorld(t);
  const out = await f.signCard(plainCard(f, { jobName: 'tk-both', schedule: { kind: 'daily', hour: 9, minute: 0 } }));
  assert.equal(out.signed.status, 200);
  assert.equal(f.door.isWaiting('tk-both'), true);
  f.run(out.spec, { runid: 'g1', outcome: 'green' });
  // Cancel is never refused, waiting or not
  assert.equal(f.door.cancel('tk-both'), true);
  assert.equal(existsSync(path.join(f.dir('tk-both'), 'schedule.json')), false);
  assert.equal(f.door.isWaiting('tk-both'), false);
  // set it again through the two-click door (the card is the green run's card: the same Inputs, Destination and caps)
  const body = { runid: 'g1', when: { kind: 'weekdays', hour: 8, minute: 15 }, inputs: `repo: ${f.repo}`, destination: 'src/', capUsd: 2 };
  const pre = await f.w.post('/api/author/schedule-prepare', body);
  assert.equal(pre.status, 200, JSON.stringify(pre.body));
  const set = await f.w.post('/api/author/schedule', { ...body, hash: pre.body.hash });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.equal(set.body.armed, true, 'the door arms at once: the job already had its good run');
  assert.equal(f.door.isWaiting('tk-both'), false);
  assert.equal(f.door.read('tk-both').armed, true);
});

test('the SAME signature signed with the job again after it was armed and cancelled waits again: a `waiting` row starts that signing over, it is not "already armed"', async (t) => {
  const f = await cardWorld(t);
  const out = await f.signCard(plainCard(f, { jobName: 'tk-again', schedule: { kind: 'daily', hour: 9, minute: 0 } }));
  f.run(out.spec, { runid: 'g1', outcome: 'green' });
  await tickAll(f);
  assert.equal(f.door.read('tk-again').armed, true, 'the green run turned it on');
  assert.equal(f.door.cancel('tk-again'), true);
  f.now.add(60_000);   // the person signs again a little later (and the scheduler need not have ticked in between: that is the point)
  const spec = { ...out.spec };
  assert.equal(f.door.signWithJob({ spec, specHash: jobSpecHash(spec), trigger: spec.trigger, inputsText: `repo: ${f.repo}`, destination: null }).ok, true);
  assert.equal(f.door.isWaiting('tk-again'), true, 'the earlier `armed` row of the same signature does not count');
  assert.equal(f.door.read('tk-again').armed, false);
  // and it is turned on again by a green run that began AFTER this signing, not by the old one
  await tickAll(f);
  assert.equal(f.door.isWaiting('tk-again'), true);
  f.run(out.spec, { runid: 'g2', outcome: 'green' });
  await tickAll(f);
  assert.equal(f.door.isWaiting('tk-again'), false);
  assert.equal(f.door.read('tk-again').armed, true);
});

test('a later `signed` row (the two-click door) ends the wait even when the door could not arm it (its target went away): the schedule is not "waiting for a green run" any more', async (t) => {
  const f = await cardWorld(t);
  const out = await f.signCard(plainCard(f, { jobName: 'tk-signed', schedule: { kind: 'daily', hour: 9, minute: 0 } }));
  assert.equal(f.door.isWaiting('tk-signed'), true);
  appendRow(f.door.ledgerOf('tk-signed'), { kind: 'signed', sig: out.state.specHash, at: 5 });
  assert.equal(f.door.isWaiting('tk-signed'), false, 'a re-sign through the door supersedes the card\'s wait');
});

test('signWithJob is the card\'s door only: a file trigger, a bad trigger and a nameless job are refused and write nothing', async (t) => {
  const f = await cardWorld(t);
  const base = (await f.signCard(plainCard(f, { jobName: 'tk-door2', schedule: { kind: 'daily', hour: 9, minute: 0 } }))).spec;
  const sign = (over, trigger) => { const spec = { ...base, ...over, trigger }; return f.door.signWithJob({ spec, specHash: jobSpecHash(spec), trigger, inputsText: 'repo: /r' }); };
  const file = sign({ job: 'tk-file' }, { kind: 'new-file', folder: '/tmp' });
  assert.equal(file.ok, false);
  assert.equal(file.say, 'A job that works on a repo cannot start when a file arrives. Only a job on your own files can. Nothing was signed.', 'the repo backstop, in plain words, before any spend');
  assert.match(sign({ job: 'tk-bad' }, { kind: 'daily', hour: 30, minute: 0 }).say, / Nothing was signed\.$/);
  assert.match(sign({ job: 'Bad Name' }, { kind: 'daily', hour: 9, minute: 0 }).say, /no name a schedule can be kept under/);
  assert.equal(existsSync(path.join(f.dir('tk-file'), 'schedule.json')), false);
  assert.equal(existsSync(path.join(f.dir('tk-bad'), 'schedule.json')), false);
});

test('a waiting schedule is superseded by the two-click door\'s click 2 (a later `signed` row), which arms it at once', async (t) => {
  const f = await cardWorld(t);
  const out = await f.signCard(plainCard(f, { jobName: 'tk-super', schedule: { kind: 'daily', hour: 9, minute: 0 } }));
  f.run(out.spec, { runid: 'g1', outcome: 'green' });
  // the door modifies the SAME schedule before the next check turned it on (same card, same signature)
  const body = { runid: 'g1', when: { kind: 'daily', hour: 9, minute: 0 }, inputs: `repo: ${f.repo}`, destination: 'src/', capUsd: 2 };
  const pre = await f.w.post('/api/author/schedule-prepare', body);
  const set = await f.w.post('/api/author/schedule', { ...body, hash: pre.body.hash });
  assert.equal(set.status, 200, JSON.stringify(set.body));
  assert.equal(f.door.isWaiting('tk-super'), false);
  assert.equal(JSON.parse(readFileSync(path.join(f.dir('tk-super'), 'schedule.json'), 'utf8')).specHash, set.body.hash);
});

test('the check is cheap while a job waits: a tick asks the green gate from the run list and writes nothing', async (t) => {
  const f = await cardWorld(t);
  await f.signCard(plainCard(f, { jobName: 'tk-cheap', schedule: { kind: 'daily', hour: 9, minute: 0 } }));
  const before = readFileSync(path.join(f.dir('tk-cheap'), 'ledger.jsonl'), 'utf8');
  for (let i = 0; i < 50; i += 1) { f.now.add(500); await f.scheduler.tick(); }
  assert.equal(readFileSync(path.join(f.dir('tk-cheap'), 'ledger.jsonl'), 'utf8'), before, '50 ticks, not one row');
});

// ---- ITEM33-BUILD 2026-12-01: the New job card offers the file choices to a Rubric job on Plain files; signed WITH the job, the schedule waits OFF and the baseline is taken at the first green ----
test('a file trigger signed WITH the job records its baseline when it turns on at the first green (what is in the folder then, never what arrived after)', async (t) => {
  const f = await cardWorld(t);
  const base = (await f.signCard(plainCard(f, { jobName: 'tk-fbase' }))).spec;
  const inbox = path.join(f.w.base, 'inbox');
  mkdirSync(inbox, { recursive: true });
  writeFileSync(path.join(inbox, 'old.txt'), 'already here\n');
  // a rubric job on plain files: its first input is a file, no repo
  const spec = { ...base, job: 'tk-fbase', verdictType: 'soft-green', flowType: 'plain', inputs: [{ n: 1, label: 'notes', value: path.join(inbox, 'old.txt') }], trigger: { kind: 'new-file', folder: inbox } };
  const hash = jobSpecHash(spec);
  const signed = f.door.signWithJob({ spec, specHash: hash, trigger: spec.trigger, inputsText: `notes: ${path.join(inbox, 'old.txt')}` });
  assert.equal(signed.ok, true, JSON.stringify(signed));
  assert.deepEqual(kinds(f, 'tk-fbase'), ['signed', 'waiting'], 'signed OFF: no armed row');
  assert.deepEqual(readSeen(f.door.ledgerOf('tk-fbase'), hash), [], 'nothing is looked at, nothing is recorded, while it waits');
  writeFileSync(path.join(inbox, 'between.txt'), 'dropped before the first green\n');
  // a rubric job turns on only at its HONOURED Accept: a green without one does not
  f.run(spec, { runid: 'g1', outcome: 'green' });
  await tickAll(f);
  assert.equal(kinds(f, 'tk-fbase').includes('armed'), false, 'a rubric green waits for the Accept');
  f.run(spec, { runid: 'g2', outcome: 'green', accepted: true });
  await tickAll(f);
  assert.equal(kinds(f, 'tk-fbase').filter((k) => k === 'armed').length, 1, 'armed at the first honoured green');
  const seen = readSeen(f.door.ledgerOf('tk-fbase'), hash);
  assert.deepEqual(seen.filter((r) => r.kind === 'baseline').map((r) => r.name).sort(), ['between.txt', 'old.txt'], 'the baseline is what is there AT the first green');
  assert.equal(seen.some((r) => r.kind === 'arrived'), false, 'the baseline never runs');
  assert.equal(kinds(f, 'tk-fbase').includes('fire'), false);
  // only a file that arrives AFTER the turn-on queues
  writeFileSync(path.join(inbox, 'fresh.txt'), 'new one\n');
  for (let i = 0; i < 6; i += 1) { f.now.add(2000); await f.scheduler.tick(); }
  await f.scheduler.settled();
  const after = readSeen(f.door.ledgerOf('tk-fbase'), hash).filter((r) => r.kind === 'arrived').map((r) => r.name);
  assert.deepEqual(after, ['fresh.txt'], 'old.txt and between.txt never run; fresh.txt does');
});

test('signWithJob: the file choices are signed only for a Rubric job on Plain files; a Deterministic job, a repo first input and a folder that is gone are refused in words and write nothing', async (t) => {
  const f = await cardWorld(t);
  const base = (await f.signCard(plainCard(f, { jobName: 'tk-fgate' }))).spec;
  const inbox = path.join(f.w.base, 'inbox2');
  mkdirSync(inbox, { recursive: true });
  const notes = path.join(inbox, 'n.txt');
  writeFileSync(notes, 'x\n');
  const rubric = { ...base, verdictType: 'soft-green', flowType: 'plain', inputs: [{ n: 1, label: 'notes', value: notes }] };
  const sign = (over, trigger) => { const spec = { ...rubric, ...over, trigger }; return f.door.signWithJob({ spec, specHash: jobSpecHash(spec), trigger, inputsText: 'notes: x' }); };
  const det = sign({ job: 'tk-f1', verdictType: 'green' }, { kind: 'new-file', folder: inbox });
  assert.match(det.say, /needs Check type Rubric and Flow Plain.* Nothing was signed\.$/);
  assert.match(sign({ job: 'tk-f2', flowType: 'mcp' }, { kind: 'new-file', folder: inbox }).say, /needs Check type Rubric and Flow Plain/);
  assert.match(sign({ job: 'tk-f3', inputs: [{ n: 1, label: 'repo', value: f.repo }] }, { kind: 'new-file', folder: inbox }).say, /^A job that works on a repo cannot start when a file arrives/);
  const gone = sign({ job: 'tk-f4' }, { kind: 'new-file', folder: path.join(inbox, 'nope') });
  assert.equal(gone.ok, false);
  assert.match(gone.say, / Nothing was signed\.$/);
  assert.match(sign({ job: 'tk-f5' }, { kind: 'file-updated', path: path.join(inbox, 'no', 'such', 'f.csv') }).say, / Nothing was signed\.$/, 'a watched file needs its folder');
  for (const j of ['tk-f1', 'tk-f2', 'tk-f3', 'tk-f4', 'tk-f5']) assert.equal(existsSync(path.join(f.dir(j), 'schedule.json')), false, j);
  assert.equal(sign({ job: 'tk-f6' }, { kind: 'file-updated', path: notes }).ok, true);
  assert.equal(sign({ job: 'tk-f7' }, { kind: 'new-file', folder: inbox }).ok, true);
});
