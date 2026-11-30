// One schedule list (ITEM33-BUILD addendum 2026-11-30e, R1-R4): `scheduleChoicesOf` is the ONE function that decides which schedule choices a job gets. The page, the New job
// card's $0 check and the sign check read it; no other site lists trigger kinds for a card. Also pinned: an old signed trigger validates and hashes exactly as before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scheduleChoicesOf, allowsTrigger } from '../src/schedulechoices.js';
import { validateTrigger } from '../src/trigger.js';
import { SCHEDULE_WORDS } from '../src/refusalwords.js';
import { jobSpecHash } from '../src/job.js';
import { fireWorld } from './trigger-world.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const ids = (cs) => cs.map((c) => c.id);
const CLOCK_IDS = ['every-15', 'every-30', 'hourly', 'daily', 'weekdays', 'weekly-mon', 'weekly-tue', 'weekly-wed', 'weekly-thu', 'weekly-fri', 'weekly-sat', 'weekly-sun'];
const TICKET_SPEC = { flowType: 'tickets', mcp: { server: 'github', tools: ['list_issues'] }, inputs: [{ n: 1, label: 'issues', value: 'https://github.com/o/r/issues' }] };

test('R2: By hand then Every 15 minutes, 30 minutes, hour, day, weekday, Monday..Sunday, with the words from the one table', () => {
  const cs = scheduleChoicesOf({ newCard: true, flowType: 'plain' });
  assert.deepEqual(ids(cs), ['hand', ...CLOCK_IDS]);
  assert.deepEqual(cs.map((c) => c.words), ['By hand', 'Every 15 minutes', 'Every 30 minutes', 'Every hour', 'Every day', 'Every weekday', 'Every Monday', 'Every Tuesday', 'Every Wednesday', 'Every Thursday', 'Every Friday', 'Every Saturday', 'Every Sunday']);
  for (const c of cs) assert.equal(c.words, SCHEDULE_WORDS.choice[c.id]);
  assert.deepEqual(cs[0].trigger, null);
  assert.deepEqual(cs[1].trigger, { kind: 'every-minutes', minutes: 15 });
  assert.deepEqual(cs[3], { id: 'hourly', words: 'Every hour', trigger: { kind: 'hourly' }, needs: 'minute' });
  assert.deepEqual(cs.find((c) => c.id === 'weekly-fri').trigger, { kind: 'weekly', day: 'fri' });
  assert.deepEqual(cs.map((c) => c.needs), [null, null, null, 'minute', 'time', 'time', ...Array(7).fill('time')]);
});

test('R3: the two file choices only for a non-repo rubric job, only on the existing-job card', () => {
  const rubric = { verdictType: 'soft-green', firstInput: '/tw/in/notes.txt' };
  assert.deepEqual(ids(scheduleChoicesOf({ ...rubric })), ['hand', ...CLOCK_IDS, 'new-file', 'file-updated']);
  const files = scheduleChoicesOf({ ...rubric }).filter((c) => c.needs === 'path');
  assert.deepEqual(files.map((c) => [c.id, c.field, c.trigger]), [['new-file', 'folder', { kind: 'new-file' }], ['file-updated', 'path', { kind: 'file-updated' }]]);
  assert.deepEqual(ids(scheduleChoicesOf({ newCard: true, ...rubric })), ['hand', ...CLOCK_IDS], 'never on the New job card (a brand-new job\'s folder is not proven yet)');
  assert.deepEqual(ids(scheduleChoicesOf({ verdictType: 'green', firstInput: '/tw/in/notes.txt' })), ['hand', ...CLOCK_IDS], 'a code (repo) job');
  assert.deepEqual(ids(scheduleChoicesOf({ verdictType: 'soft-green', firstInput: fileURLToPath(new URL('..', import.meta.url)) })), ['hand', ...CLOCK_IDS], 'a rubric job whose first input is a repo folder');
});

test('R3: a new ticket only for a Tickets MCP job with an issues-list input; on the New card by Flow, on the existing card by the signed input labels', () => {
  assert.deepEqual(ids(scheduleChoicesOf({ newCard: true, flowType: 'plain' })).includes('new-ticket'), false);
  assert.deepEqual(ids(scheduleChoicesOf({ newCard: true, flowType: 'mcp' })).includes('new-ticket'), false);
  const nt = scheduleChoicesOf({ newCard: true, flowType: 'tickets' }).at(-1);
  assert.deepEqual([nt.id, nt.trigger, nt.needs], ['new-ticket', { kind: 'new-ticket' }, null], 'the card fills the input itself');
  const ex = scheduleChoicesOf({ spec: TICKET_SPEC, verdictType: 'green' }).at(-1);
  assert.deepEqual([ex.id, ex.needs, ex.inputs, ex.words], ['new-ticket', 'input', ['issues'], 'When a new ticket arrives in <input>']);
  assert.equal(ids(scheduleChoicesOf({ spec: { ...TICKET_SPEC, mcp: { server: 'github', tools: [] } } })).includes('new-ticket'), false, 'no list_issues signed');
  assert.equal(ids(scheduleChoicesOf({ spec: { ...TICKET_SPEC, flowType: 'plain' } })).includes('new-ticket'), false);
  const kept = scheduleChoicesOf({ spec: { ...TICKET_SPEC, flowType: 'plain' }, current: { kind: 'new-ticket', input: 'issues' } }).at(-1);
  assert.deepEqual([kept.id, kept.inputs], ['new-ticket', ['issues']], 'a schedule already signed on a ticket keeps its choice');
});

test('allowsTrigger: the sign check reads the same list', () => {
  const cs = scheduleChoicesOf({ verdictType: 'green', firstInput: '/x' });
  for (const t of [{ kind: 'every-minutes', minutes: 30, }, { kind: 'hourly', minute: 5 }, { kind: 'daily', hour: 1, minute: 2 }, { kind: 'weekdays', hour: 1, minute: 2 }, { kind: 'weekly', day: 'sun', hour: 1, minute: 2 }]) assert.equal(allowsTrigger(cs, t), true, JSON.stringify(t));
  assert.equal(allowsTrigger(cs, { kind: 'new-file', folder: '/in' }), false);
  assert.equal(allowsTrigger(cs, { kind: 'file-updated', path: '/in/f' }), false);
  const rub = scheduleChoicesOf({ verdictType: 'soft-green', firstInput: '/tw/in/notes.txt' });
  assert.equal(allowsTrigger(rub, { kind: 'new-file', folder: '/in' }), true);
  assert.equal(allowsTrigger(rub, { kind: 'file-updated', path: '/in/f' }), true);
});

test('R4: the old kinds validate to the same shape and hash exactly as before (a signed schedule keeps working)', () => {
  const base = { schema: 'job-v1', job: 'j', goal: 'g', budgetUsd: 1 };
  const pinned = [
    [{ kind: 'daily', hour: 9, minute: 0 }, '83e72ab61bfd0395adf13dc9d96af489feb1ab0d20d985e1d700285504e3394f'],
    [{ kind: 'weekdays', hour: 9, minute: 5 }, '0a67e1211fd09ba5d544eddc7829fff133d49d9ddde1bdfa2b2a166ae2832e13'],
    [{ kind: 'weekly', day: 'mon', hour: 9, minute: 0 }, '099adfb5ce7f4830edcc255e4fb24f4c76f56bc6a63b5c8abe5f2eace3e8750c'],
    [{ kind: 'new-file', folder: '/in' }, 'ecd8fa9edcd0eda795c3aad1b95057bbc2b70f061f089e826612e03ab124fc0e'],
    [{ kind: 'file-updated', path: '/in/f.txt' }, 'fac04891169776da87f8379d04b059b27231dc6c3cc5177310b144c90afed027'],
    [{ kind: 'new-ticket', input: 'issues' }, '4c7d4234dfa7200499b24fe2f8d945f3dae0343069962412859904cd3330b9f1'],
  ];
  for (const [t, hash] of pinned) {
    const v = validateTrigger(t);
    assert.equal(v.ok, true, JSON.stringify(t));
    assert.deepEqual(v.trigger, t);
    assert.equal(jobSpecHash({ ...base, trigger: v.trigger }), hash, JSON.stringify(t));
  }
});

test('R1 guard: no other site in src/ lists trigger kinds for a card', () => {
  const OWNERS = new Set(['trigger.js', 'triggerclock.js', 'schedulechoices.js']);
  const KINDS = ['daily', 'weekdays', 'weekly', 'every-minutes', 'hourly', 'new-file', 'file-updated', 'new-ticket'];
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  const bad = [];
  for (const f of walk(SRC).filter((p) => /\.(js|html)$/.test(p))) {
    if (OWNERS.has(f.slice(SRC.length))) continue;
    readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      const named = KINDS.filter((k) => line.includes(`'${k}'`) || line.includes(`"${k}"`));
      if (named.length >= 2 && !/^\s*(\/\/|\*)/.test(line) && !/===|!==/.test(line)) bad.push(`${f.slice(SRC.length)}:${i + 1}: ${named.join(',')}`);
    });
  }
  assert.deepEqual(bad, [], 'a list of trigger kinds lives only in trigger.js / triggerclock.js / schedulechoices.js');
  const page = readFileSync(join(SRC, 'panel/index.html'), 'utf8');
  assert.doesNotMatch(page, /WHEN_KINDS/, 'the page lists nothing: it shows what the server returned');
  assert.doesNotMatch(page, /<option value="(daily|weekdays|weekly|new-ticket)"/);
  assert.equal('options' in SCHEDULE_WORDS, false, 'the old existing-card option list is gone');
  assert.equal('options' in SCHEDULE_WORDS.card, false, 'the old New-card option list is gone');
  assert.equal(typeof SCHEDULE_WORDS.choice, 'object', 'ONE list');
});

test('the existing-job card and the sign check read the one list: cardFor sends exactly scheduleChoicesOf; a file trigger on a code job and an unlisted cadence are refused at click 1', async () => {
  const w = await fireWorld();
  const card = w.door.cardFor('sched-job');
  assert.deepEqual(card.choices, scheduleChoicesOf({ spec: w.spec, verdictType: 'soft-green', firstInput: w.spec.inputs[0].value, current: card.trigger }));
  assert.equal(card.choices.some((c) => c.id === 'new-file'), true, 'a non-repo rubric job');
  const prep = (when) => w.p.post('/api/author/schedule-prepare', { ...w.body, when });
  assert.equal((await prep({ kind: 'every-minutes', minutes: 30 })).status, 200);
  assert.equal((await prep({ kind: 'hourly', minute: 5 })).status, 200);
  const bad = await prep({ kind: 'every-minutes', minutes: 20 });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.refused, 'bad-trigger');
});
