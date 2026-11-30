// B9 part 2 (2026-11-30 cleanup, ruling A): a recorded time stamp is read by ONE function, `stampMs` in src/legs.js: milliseconds, or `null` when it is
// not a readable date. `tsOf` (a spine record's `ts`) and `atMs` (a run row's `at`) both go through it, so an unknown time is never rendered as epoch 0:
// lists put such a row last, the Audit and Job tabs say "unknown" or leave the time out. The run NUMBER order (`runNumbers`) is unchanged on purpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampMs, legsOf } from '../src/legs.js';
import { atMs, newestFirst, runNumbers } from '../src/runlist.js';
import { dateTimeWords } from '../src/refusalwords.js';
import { fireWorld, makeRun } from './trigger-world.mjs';

const GOOD = '2026-10-02T10:00:00.000Z';

test('stampMs: a readable date string is its milliseconds; anything else is null, never 0', () => {
  assert.equal(stampMs(GOOD), Date.parse(GOOD));
  for (const bad of ['', 'garbage', '2026-13-45', null, undefined, 0, 5, {}, [], new Date(GOOD)]) assert.equal(stampMs(bad), null, String(bad));
});

test('atMs reads a row\'s `at` and tsOf a record\'s `ts`, both through stampMs; a bad stamp is null', () => {
  assert.equal(atMs({ at: GOOD }), Date.parse(GOOD));
  assert.equal(atMs({ at: 'garbage' }), null);
  assert.equal(atMs({ ts: GOOD }), null, 'atMs reads `at`, never `ts`');
  assert.equal(atMs(null), null);
  const legs = legsOf([{ type: 'job-start', ts: 'garbage' }, { type: 'job-end', ts: GOOD }]);
  assert.deepEqual([legs[0].startMs, legs[0].endMs], [null, Date.parse(GOOD)]);
});

test('newestFirst sorts newest first and puts a row with an unknown time last, whatever the direction of the others', () => {
  const rows = [{ id: 'bad', at: 'garbage' }, { id: 'old', at: '2026-10-01T00:00:00.000Z' }, { id: 'new', at: GOOD }, { id: 'bad2', at: '' }];
  assert.deepEqual([...rows].sort(newestFirst).map((r) => r.id), ['new', 'old', 'bad', 'bad2']);
  assert.equal(newestFirst(rows[0], rows[3]), 0);
});

test('runNumbers is unchanged: a run with an unknown time keeps the number it always had (oldest), so numbers never shift when new runs arrive', () => {
  const rows = [{ runid: 'a', job: 'j', at: GOOD }, { runid: 'b', job: 'j', at: 'garbage' }, { runid: 'c', job: 'j', at: '2026-10-03T00:00:00.000Z' }];
  assert.deepEqual([...runNumbers(rows)], [['b', 1], ['a', 2], ['c', 3]]);
});

test('a run whose stamp is unreadable: the Audit schedule section says "unknown" and the Job tab leaves the time out (it showed 01/01 as the time)', async () => {
  const w = await fireWorld();
  makeRun(w.home, { runid: 'r9', spec: w.spec, outcome: 'green', accepted: true, at: 'garbage' });
  const audit = (await w.p.get('/api/runs/r9')).body.scheduleSection;
  assert.equal(audit.rows[0].text, 'unknown  by hand.');
  const started = (await w.p.get('/api/runs/r9/job')).body.started;
  assert.equal(started.includes(dateTimeWords(0)), false, 'the epoch shows as a time');
  assert.equal(started, 'By hand');
});

test('guard: no src file reads a stamp its own way or does arithmetic on atMs; the stamp reader lives in src/legs.js', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
  const lines = walk(join(root, 'src')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f: relative(root, f), l: l.trim(), n: i + 1 })))
    .filter(({ l }) => !l.startsWith('//') && !l.startsWith('*') && !l.startsWith('/*'));
  assert.deepEqual(lines.filter(({ l }) => /Number\.isFinite\(t\) \? t : (0|null)/.test(l)).map(({ f }) => f), ['src/legs.js'], 'one stamp reader');
  assert.deepEqual(lines.filter(({ l, f }) => /\batMs\([^)]*\)\s*[-+<>]/.test(l) && !(f === 'src/runlist.js' && l.includes('?? 0'))).map(({ f, n }) => `${f}:${n}`), []);
});
