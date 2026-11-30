// T Part 1 (PANEL-BUILD.md T addendum): clock maths, mirrored from fwdloop test/m9-clock.test.js.
// $0, no network, no real sleeps. Local-time slots are built with the Date constructor so the
// suite is timezone-independent; the DST cases run in a child with TZ=Europe/Berlin.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  GRACE_MS, validateSchedule, due, nextSlot, armTrigger as arm, recordFire as fire,
} from '../src/triggerclock.js';
import { readLedger } from '../src/triggerledger.js';
import { track } from './tmp-track.mjs';

const SIG = 'sig-test';
const armTrigger = (f, now) => arm(f, now, SIG);
const recordFire = (f, d, now) => fire(f, d, now, SIG);
const readRows = (f) => readLedger(f).rows;

const HERE = path.dirname(fileURLToPath(import.meta.url));
const dir = () => track(mkdtempSync(path.join(tmpdir(), 'tclock-')));
const at = (y, mo, d, h, mi, s = 0) => new Date(y, mo - 1, d, h, mi, s).getTime();
// 2026-10-12 is a Monday.
const daily9 = { kind: 'daily', hour: 9, minute: 0 };

test('validateSchedule: three kinds, typed object, anything else refused by name', () => {
  assert.deepEqual(validateSchedule({ kind: 'daily', hour: 9, minute: 5 }), { kind: 'daily', hour: 9, minute: 5 });
  assert.deepEqual(validateSchedule({ kind: 'weekdays', hour: 0, minute: 0 }), { kind: 'weekdays', hour: 0, minute: 0 });
  assert.deepEqual(validateSchedule({ kind: 'weekly', day: 'mon', hour: 23, minute: 59 }), { kind: 'weekly', day: 'mon', hour: 23, minute: 59 });
  const bad = [
    ['*/5 * * * *', /schedule/], [null, /schedule/], [{ kind: 'hourly', hour: 1, minute: 0 }, /hour/], [{ kind: 'cron', hour: 1, minute: 0 }, /kind "cron"/],
    [{ kind: 'daily', hour: 24, minute: 0 }, /hour/], [{ kind: 'daily', hour: 9, minute: 60 }, /minute/],
    [{ kind: 'daily', hour: 9.5, minute: 0 }, /hour/], [{ kind: 'daily', hour: '9', minute: 0 }, /hour/],
    [{ kind: 'weekly', hour: 9, minute: 0 }, /day/], [{ kind: 'weekly', day: 'monday', hour: 9, minute: 0 }, /day/],
    [{ kind: 'daily', hour: 9, minute: 0, day: 'mon' }, /day/], [{ kind: 'daily', hour: 9, minute: 0, cron: '* * * * *' }, /cron/],
  ];
  for (const [b, re] of bad) assert.throws(() => validateSchedule(b), re, JSON.stringify(b));
});

test('due: nothing before the first slot; the arm time is the starting point', () => {
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 12, 10, 0) }];
  // armed Monday 10:00, daily 09:00: Monday's 09:00 is before arming and never fires
  assert.equal(due(daily9, armed, at(2026, 10, 12, 10, 1)).fire, false);
  assert.equal(due(daily9, armed, at(2026, 10, 13, 8, 59)).fire, false);
  const d = due(daily9, armed, at(2026, 10, 13, 9, 0));
  assert.equal(d.fire, true);
  assert.equal(d.catchUp, false);
  assert.equal(d.slot, at(2026, 10, 13, 9, 0));
  assert.equal(due(daily9, [], at(2026, 10, 13, 9, 0)).fire, false, 'not armed = never fires');
});

test('catch-up: more than 120000 ms late is catch-up; exactly 120000 ms is NOT (the tie)', () => {
  assert.equal(GRACE_MS, 120000);
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 12, 8, 0) }];
  const slot = at(2026, 10, 12, 9, 0);
  assert.equal(due(daily9, armed, slot).catchUp, false);
  assert.equal(due(daily9, armed, slot + 119999).catchUp, false);
  const tie = due(daily9, armed, slot + 120000);
  assert.deepEqual([tie.fire, tie.catchUp], [true, false], 'exactly 2:00 late is on time');
  assert.equal(due(daily9, armed, slot + 120001).catchUp, true);
  const five = due(daily9, armed, slot + 5 * 60000);
  assert.deepEqual([five.fire, five.catchUp, five.slot], [true, true, slot], '5 minutes late -> catchUp true');
});

test('three missed times give ONE fire, marked catch-up (item 3)', () => {
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 9, 12, 0) }]; // Fri
  // panel off; back Tuesday 08:00: Sat, Sun, Mon 09:00 were missed
  const now = at(2026, 10, 13, 8, 0);
  const d = due(daily9, armed, now);
  assert.equal(d.fire, true);
  assert.equal(d.catchUp, true);
  assert.equal(d.missed, 3, 'Sat, Sun, Mon; Fri 09:00 is before arming');
});

test('three missed: exactly three slots -> one fire with missed 3', () => {
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 9, 10, 0) }];
  const now = at(2026, 10, 12, 9, 30); // Sat, Sun, Mon 09:00 missed
  const d = due(daily9, armed, now);
  assert.deepEqual([d.fire, d.catchUp, d.missed, d.slot], [true, true, 3, at(2026, 10, 12, 9, 0)]);
  const f = dir() + '/ledger.jsonl';
  armTrigger(f, at(2026, 10, 9, 10, 0));
  recordFire(f, d, now);
  assert.equal(readRows(f).filter((r) => r.kind === 'fire').length, 1);
  assert.equal(due(daily9, readRows(f), now + 60000).fire, false, 'after the one fire, nothing is still due');
  assert.equal(due(daily9, readRows(f), at(2026, 10, 13, 9, 0)).fire, true, 'next slot is normal');
});

test('several missed slots with the latest on time are still a catch-up', () => {
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 9, 10, 0) }];
  const d = due(daily9, armed, at(2026, 10, 12, 9, 1));
  assert.deepEqual([d.fire, d.catchUp, d.missed], [true, true, 3]);
});

test('weekdays skips Sat/Sun; weekly fires on its day only', () => {
  const wk = { kind: 'weekdays', hour: 9, minute: 0 };
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 9, 10, 0) }]; // Fri 10:00
  assert.equal(due(wk, armed, at(2026, 10, 10, 9, 0)).fire, false, 'Sat');
  assert.equal(due(wk, armed, at(2026, 10, 11, 9, 0)).fire, false, 'Sun');
  const m = due(wk, armed, at(2026, 10, 12, 9, 0));
  assert.deepEqual([m.fire, m.catchUp, m.missed], [true, false, 0], 'Mon, one slot, on time');
  const w = { kind: 'weekly', day: 'mon', hour: 9, minute: 0 };
  assert.equal(due(w, armed, at(2026, 10, 11, 23, 0)).fire, false);
  assert.equal(due(w, armed, at(2026, 10, 12, 9, 0)).fire, true);
  const w2 = { kind: 'weekly', day: 'sun', hour: 9, minute: 0 };
  assert.equal(due(w2, armed, at(2026, 10, 11, 9, 0)).fire, true);
});

test('nextSlot: the next time, strictly after; weekly and weekdays skip ahead', () => {
  assert.equal(nextSlot(daily9, at(2026, 10, 12, 8, 0)), at(2026, 10, 12, 9, 0));
  assert.equal(nextSlot(daily9, at(2026, 10, 12, 9, 0)), at(2026, 10, 13, 9, 0), 'strictly after');
  assert.equal(nextSlot({ kind: 'weekdays', hour: 9, minute: 0 }, at(2026, 10, 9, 9, 30)), at(2026, 10, 12, 9, 0));
  assert.equal(nextSlot({ kind: 'weekly', day: 'mon', hour: 9, minute: 0 }, at(2026, 10, 12, 9, 30)), at(2026, 10, 19, 9, 0));
});

test('ledger: append-only JSONL, write-once by id, survives restart (reread from disk)', () => {
  const f = path.join(dir(), 'sub', 'clock.jsonl');
  assert.deepEqual(readRows(f), [], 'missing file = no rows');
  armTrigger(f, at(2026, 10, 12, 8, 0));
  const armedId = readRows(f)[0].id;
  assert.throws(() => armTrigger(f, at(2026, 10, 12, 8, 0)), /already/, 'same id is write-once');
  const d = due(daily9, readRows(f), at(2026, 10, 12, 9, 0));
  recordFire(f, d, at(2026, 10, 12, 9, 0));
  assert.throws(() => recordFire(f, d, at(2026, 10, 12, 9, 0)), /already/, 'a slot fires once');
  const raw = readFileSync(f, 'utf8').split('\n').filter(Boolean);
  assert.equal(raw.length, 2);
  assert.equal(JSON.parse(raw[0]).id, armedId);
  // "restart": no process state is kept, so a fresh read decides
  const rows = readRows(f);
  assert.equal(due(daily9, rows, at(2026, 10, 12, 9, 0, 30)).fire, false, 'already fired');
  assert.equal(due(daily9, rows, at(2026, 10, 13, 9, 0)).fire, true);
  assert.ok(!existsSync(path.join(path.dirname(f), 'latest.json')));
});

test('a fire row records catchUp and missed for the history row', () => {
  const f = path.join(dir(), 'c.jsonl');
  armTrigger(f, at(2026, 10, 12, 8, 0));
  const now = at(2026, 10, 12, 9, 5);
  recordFire(f, due(daily9, readRows(f), now), now);
  const row = readRows(f).find((r) => r.kind === 'fire');
  assert.equal(row.catchUp, true);
  assert.equal(row.slot, at(2026, 10, 12, 9, 0));
  assert.equal(row.at, now);
});

function berlin(code) {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', code], {
    env: { ...process.env, TZ: 'Europe/Berlin' }, encoding: 'utf8', timeout: 20000, cwd: path.join(HERE, '..'),
  });
  assert.equal(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
}
const dstScript = (armISO, nows) => `
import { due, armTrigger, recordFire } from './src/triggerclock.js'; import { readLedger } from './src/triggerledger.js';
import { mkdtempSync, rmSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path';
const d = mkdtempSync(path.join(tmpdir(), 'tdst-')); const f = path.join(d, 'l.jsonl');
const s = { kind: 'daily', hour: 2, minute: 30 };
armTrigger(f, Date.parse(${JSON.stringify(armISO)}), 's');
const out = [];
for (const n of ${JSON.stringify(nows)}) { const t = Date.parse(n); const x = due(s, readLedger(f).rows, t); if (x.fire) recordFire(f, x, t, 's'); out.push([n, x.fire, x.catchUp]); }
rmSync(d, { recursive: true, force: true });
console.log(JSON.stringify(out));`;

test('DST spring (Berlin, 02:30 does not exist on 2026-03-29): fires once, shifted, not a catch-up', () => {
  const out = berlin(dstScript('2026-03-28T02:30:00+01:00', [
    '2026-03-29T03:30:00+02:00', '2026-03-29T12:00:00+02:00', '2026-03-29T23:59:00+02:00', '2026-03-30T02:30:00+02:00']));
  assert.deepEqual(out.map((o) => [o[1], o[2]]), [[true, false], [false, false], [false, false], [true, false]]);
});

test('DST autumn (Berlin, 02:30 happens twice on 2026-10-25): fires once', () => {
  const out = berlin(dstScript('2026-10-24T02:30:00+02:00', [
    '2026-10-25T02:30:00+02:00', '2026-10-25T02:30:00+01:00', '2026-10-25T12:00:00+01:00', '2026-10-26T02:30:00+01:00']));
  assert.deepEqual(out.map((o) => [o[1], o[2]]), [[true, false], [false, false], [false, false], [true, false]]);
});

test('a released fire is not consumed: the slot is due again, and its id may be written again', async () => {
  const { appendRow } = await import('../src/triggerledger.js');
  const f = path.join(dir(), 'r.jsonl');
  armTrigger(f, at(2026, 10, 12, 8, 0));
  const now = at(2026, 10, 12, 9, 0);
  recordFire(f, due(daily9, readRows(f), now), now);
  assert.equal(due(daily9, readRows(f), now + 1000).fire, false);
  appendRow(f, { kind: 'released', of: `fire:${now}`, sig: SIG });
  assert.equal(due(daily9, readRows(f), now + 1000).fire, true, 'released = retryable');
  recordFire(f, due(daily9, readRows(f), now + 1000), now + 1000);
  assert.equal(due(daily9, readRows(f), now + 2000).fire, false);
});

test('a refused slot records nothing and stays due on every later tick (retry when back up)', () => {
  const f = path.join(dir(), 'n.jsonl');
  armTrigger(f, at(2026, 10, 12, 8, 0));
  const before = readFileSync(f, 'utf8');
  for (const m of [0, 1, 30, 600]) assert.equal(due(daily9, readRows(f), at(2026, 10, 12, 9, 0) + m * 60000).fire, true);
  assert.equal(readFileSync(f, 'utf8'), before, 'due is a pure read');
});

// ---- one schedule list (ITEM33-BUILD addendum 2026-11-30e, R4): two new clock kinds, every-minutes {15|30} and hourly {minute} ----
test('validateSchedule: every-minutes takes 15 or 30 only, hourly a minute 0-59, nothing else rides along', () => {
  assert.deepEqual(validateSchedule({ kind: 'every-minutes', minutes: 15 }), { kind: 'every-minutes', minutes: 15 });
  assert.deepEqual(validateSchedule({ kind: 'every-minutes', minutes: 30 }), { kind: 'every-minutes', minutes: 30 });
  assert.deepEqual(validateSchedule({ kind: 'hourly', minute: 0 }), { kind: 'hourly', minute: 0 });
  assert.deepEqual(validateSchedule({ kind: 'hourly', minute: 59 }), { kind: 'hourly', minute: 59 });
  const bad = [
    [{ kind: 'every-minutes', minutes: 20 }, /minutes/], [{ kind: 'every-minutes' }, /minutes/], [{ kind: 'every-minutes', minutes: '15' }, /minutes/],
    [{ kind: 'every-minutes', minutes: 15, hour: 1 }, /hour/], [{ kind: 'hourly', minute: 60 }, /minute/], [{ kind: 'hourly', minute: -1 }, /minute/],
    [{ kind: 'hourly', minute: 1.5 }, /minute/], [{ kind: 'hourly' }, /minute/], [{ kind: 'hourly', minute: 5, day: 'mon' }, /day/],
  ];
  for (const [b, re] of bad) assert.throws(() => validateSchedule(b), re, JSON.stringify(b));
});

test('every 15 minutes fires at :00 :15 :30 :45 and every 30 at :00 :30 (local time); the next slot is strictly after', () => {
  const m15 = { kind: 'every-minutes', minutes: 15 };
  const m30 = { kind: 'every-minutes', minutes: 30 };
  assert.equal(nextSlot(m15, at(2026, 10, 12, 10, 0)), at(2026, 10, 12, 10, 15));
  assert.equal(nextSlot(m15, at(2026, 10, 12, 10, 14, 59)), at(2026, 10, 12, 10, 15));
  assert.equal(nextSlot(m15, at(2026, 10, 12, 23, 50)), at(2026, 10, 13, 0, 0));
  assert.equal(nextSlot(m30, at(2026, 10, 12, 10, 1)), at(2026, 10, 12, 10, 30));
  assert.equal(nextSlot(m30, at(2026, 10, 12, 10, 30)), at(2026, 10, 12, 11, 0));
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 12, 10, 1) }];
  assert.equal(due(m15, armed, at(2026, 10, 12, 10, 14)).fire, false);
  const d = due(m15, armed, at(2026, 10, 12, 10, 15));
  assert.deepEqual([d.fire, d.catchUp, d.slot], [true, false, at(2026, 10, 12, 10, 15)]);
});

test('hourly fires at :MM of every hour; minute 0 is the top of the hour', () => {
  const h15 = { kind: 'hourly', minute: 15 };
  assert.equal(nextSlot(h15, at(2026, 10, 12, 10, 14)), at(2026, 10, 12, 10, 15));
  assert.equal(nextSlot(h15, at(2026, 10, 12, 10, 15)), at(2026, 10, 12, 11, 15));
  assert.equal(nextSlot(h15, at(2026, 10, 12, 23, 20)), at(2026, 10, 13, 0, 15));
  assert.equal(nextSlot({ kind: 'hourly', minute: 0 }, at(2026, 10, 12, 10, 0)), at(2026, 10, 12, 11, 0));
  assert.equal(nextSlot({ kind: 'hourly', minute: 59 }, at(2026, 10, 12, 10, 59)), at(2026, 10, 12, 11, 59));
});

test('slots missed while off collapse to ONE catch-up for the new kinds (the latest slot, marked)', () => {
  const armed = [{ id: 'a', kind: 'armed', at: at(2026, 10, 12, 10, 1) }];
  const d = due({ kind: 'every-minutes', minutes: 15 }, armed, at(2026, 10, 12, 12, 1));
  assert.deepEqual([d.fire, d.catchUp, d.slot, d.missed], [true, true, at(2026, 10, 12, 12, 0), 8]);
  const h = due({ kind: 'hourly', minute: 30 }, armed, at(2026, 10, 12, 15, 40));
  assert.deepEqual([h.fire, h.catchUp, h.slot, h.missed], [true, true, at(2026, 10, 12, 15, 30), 6]);
  const f = dir() + '/ledger.jsonl';
  armTrigger(f, at(2026, 10, 12, 10, 1));
  recordFire(f, d, at(2026, 10, 12, 12, 1));
  assert.equal(due({ kind: 'every-minutes', minutes: 15 }, readRows(f), at(2026, 10, 12, 12, 2)).fire, false, 'the old slots never fire later');
});
