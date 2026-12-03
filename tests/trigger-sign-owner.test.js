// ITEM33-BUILD addendum 2026-12-01: ONE sign check of a trigger (`triggerSignProblem`, src/schedulechoices.js) run by the New job card's $0 check, by signing a schedule with the job and by the
// existing card's two clicks; ONE mapping owner of the ticked days (`clockTriggerOfTicks`, src/triggerclock.js); `ticks` is page input only and is never stored. Guard tests plus the owner's own cases.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scheduleChoicesOf, triggerSignProblem } from '../src/schedulechoices.js';
import { endNothingSpent, endNothingSigned, endNothingChanged } from '../src/refusalwords.js';
import { validateTrigger } from '../src/trigger.js';
import { validateJob } from '../src/job.js';
import { specOf } from './trigger-world.mjs';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const codeLines = (f) => readFileSync(f, 'utf8').split('\n').map((l, i) => [i + 1, l]).filter(([, l]) => !/^\s*(\/\/|\*|\/\*)/.test(l));
/** the files of src/ whose code (not comments) matches `re`, as paths under src/ */
const filesWith = (re) => walk(SRC).filter((f) => /\.(js|html)$/.test(f) && codeLines(f).some(([, l]) => re.test(l))).map((f) => f.slice(SRC.length)).sort();

const rubricPlain = scheduleChoicesOf({ newCard: true, flowType: 'plain', verdictType: 'soft-green' });
const detPlain = scheduleChoicesOf({ newCard: true, flowType: 'plain', verdictType: 'green' });

test('triggerSignProblem: a clock trigger passes, a ticket is the ticket owner\'s, a file trigger needs a Rubric + Plain job, a non-repo first input and a usable folder or file', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'tso-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const notes = join(dir, 'n.txt');
  writeFileSync(notes, 'x\n');
  const ends = { 'card-schedule': endNothingSpent, 'schedule-sign': endNothingSigned, 'schedule-set': endNothingChanged };
  const ask = (trigger, choices, firstInput = notes, door = 'card-schedule') => triggerSignProblem(trigger, { end: ends[door], choices, firstInput });
  assert.equal(ask({ kind: 'daily', hour: 9, minute: 0 }, detPlain), null);
  assert.equal(ask({ kind: 'days', days: ['mon', 'fri'], hour: 9, minute: 0 }, detPlain), null);
  assert.equal(ask({ kind: 'every-minutes', minutes: 60 }, detPlain), null);
  assert.equal(ask({ kind: 'new-ticket', input: 'issues' }, detPlain), null, 'the ticket look is `ticketLookOf`\'s');
  assert.equal(ask({ kind: 'new-file', folder: dir }, rubricPlain), null);
  assert.equal(ask({ kind: 'file-updated', path: notes }, rubricPlain), null);
  assert.match(ask({ kind: 'new-file', folder: dir }, detPlain), /needs Check type Rubric and Flow Plain/);
  assert.match(ask({ kind: 'new-file', folder: dir }, rubricPlain, fileURLToPath(new URL('..', import.meta.url))), /^A job that works on a repo cannot start when a file arrives/);
  assert.match(ask({ kind: 'new-file', folder: join(dir, 'gone') }, rubricPlain), /Nothing spent\.$/);
  mkdirSync(join(dir, 'sub'));
  assert.match(ask({ kind: 'file-updated', path: join(dir, 'sub') }, rubricPlain), /Nothing spent\.$/, 'a folder is not a file to watch');
  // each door says it in its own ending
  assert.match(ask({ kind: 'new-file', folder: dir }, detPlain, notes, 'schedule-sign'), /Nothing was signed\.$/);
  assert.match(ask({ kind: 'new-file', folder: dir }, detPlain, notes, 'schedule-set'), /Nothing was changed\.$/);
});

test('guard: ONE sign check - only triggerSignProblem asks allowsTrigger or checkTarget for a sign; every door calls it', () => {
  assert.deepEqual(filesWith(/\ballowsTrigger\(/), ['schedulechoices.js'], 'no other site asks the list a question the owner answers');
  assert.deepEqual(filesWith(/\bcheckTarget\(/), ['schedulechoices.js', 'triggerfiles.js'], 'the folder / file sign check lives in the owner (triggerfiles.js is where it is defined and where arm() runs it)');
  assert.deepEqual(filesWith(/\btriggerSignProblem\(/), ['cardschedule.js', 'panel/schedules.js', 'schedulechoices.js']);
  const sched = codeLines(join(SRC, 'panel/schedules.js')).filter(([, l]) => /\btriggerSignProblem\(/.test(l));
  assert.equal(sched.length, 2, 'the existing card\'s two clicks (inspect) and signWithJob');
  assert.deepEqual(codeLines(join(SRC, 'panel/schedules.js')).filter(([, l]) => /refusalWords\('schedule-set', 'repo-file-trigger'|refusalWords\('schedule-sign', 'file-trigger'|refusalWords\('card-schedule', 'file-trigger'/.test(l)), [], 'no copy of the refusal beside the owner');
});

test('guard: ONE mapping owner of the ticked days - clockTriggerOfTicks is called only by the doors that take the page\'s ticks, and `ticks` is stored nowhere', () => {
  assert.deepEqual(filesWith(/\bclockTriggerOfTicks\(/), ['cardschedule.js', 'panel/schedules.js', 'triggerclock.js']);
  // page input only: no trigger validator, no kind list and no spec accepts it
  for (const t of [{ kind: 'ticks', days: ['mon', 'wed'], hour: 9, minute: 0 }, { kind: 'ticks' }]) {
    assert.equal(validateTrigger(t).ok, false, JSON.stringify(t));
    const reds = validateJob({ ...specOf(), trigger: t }, { shellCapUsd: 1 }).reds.map((r) => `${r.code}:${r.path}`);
    assert.ok(reds.includes('invalid-value:trigger.kind'), `a spec carrying ticks is red: ${reds}`);
  }
  assert.equal(scheduleChoicesOf({ newCard: true, flowType: 'plain' }).some((c) => c.kinds?.includes('ticks')), false, 'ticks is a template, never a stored kind a choice stands for');
});
