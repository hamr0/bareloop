// Panel idle load (2026-12-04): the two ONE readers (readLedger, readSpine) answer an unchanged file from the last read yet see a changed one on the very next read,
// so a warm runs-list call no longer re-reads every schedule ledger.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { runsListPayload } from '../src/panel/server.js';
import { appendRow, readLedger } from '../src/triggerledger.js';
import { readSpine } from '../src/legs.js';
import { fireWorld, tmp } from './trigger-world.mjs';

test('readLedger sees an appended row, an outside append and a rewrite on the very next read; an unchanged file comes from the cache', () => {
  const file = join(tmp('rb-led-'), 'ledger.jsonl');
  assert.equal(readLedger(file).rows.length, 0, 'a missing file is no rows');
  appendRow(file, { kind: 'a', id: '1' });
  assert.equal(readLedger(file).rows.length, 1);
  const again = readLedger(file);
  assert.equal(readLedger(file), again, 'unchanged: the same read comes back');
  appendRow(file, { kind: 'b', id: '2' });
  assert.deepEqual(readLedger(file).rows.map((r) => r.kind), ['a', 'b'], 'appendRow is seen at once');
  appendFileSync(file, `${JSON.stringify({ kind: 'c', id: '3' })}\n`);
  assert.deepEqual(readLedger(file).rows.map((r) => r.kind), ['a', 'b', 'c'], 'an outside append is seen at once');
  writeFileSync(file, `${JSON.stringify({ kind: 'z', id: '9' })}\n`);
  assert.deepEqual(readLedger(file).rows.map((r) => r.kind), ['z'], 'a rewrite is seen');
});

test('readSpine: an ended spine comes from the cache; a growing spine and a resume appended after job-end are seen on the very next read', () => {
  const file = join(tmp('rb-spine-'), 'u-r1.jsonl');
  const rec = (o) => `${JSON.stringify(o)}\n`;
  writeFileSync(file, rec({ type: 'job-start', ts: '2026-12-04T10:00:00.000Z' }));
  assert.equal(readSpine(file, 'view').records.length, 1);
  appendFileSync(file, rec({ type: 'step', ts: '2026-12-04T10:00:01.000Z' }));
  assert.equal(readSpine(file, 'view').records.length, 2, 'a live spine grows and the next read sees it');
  appendFileSync(file, rec({ type: 'job-end', outcome: 'green', ts: '2026-12-04T10:00:02.000Z' }));
  const ended = readSpine(file, 'view');
  assert.equal(ended.records.length, 3);
  assert.equal(readSpine(file, 'view'), ended, 'an ended spine is answered from the cache');
  appendFileSync(file, rec({ type: 'leg-resume', ts: '2026-12-04T11:00:00.000Z' }));
  assert.equal(readSpine(file, 'view').records.length, 4, 'a resume appends and is seen at once');
});

/** this process's bytes read so far (Linux /proc: every read(2), whichever fs call made it) */
const rchar = () => Number(/rchar: (\d+)/.exec(readFileSync('/proc/self/io', 'utf8'))[1]);

test('bytes guard: with 4 ticket schedules of 470 KB ledgers a warm runs-list call reads under 0.6 MB (it was ~8 MB: every call re-read every ledger 4 times)', async () => {
  const w = await fireWorld({});
  const schedule = JSON.parse(readFileSync(join(w.dir, 'schedule.json'), 'utf8'));
  const ticket = { ...schedule, trigger: { kind: 'new-ticket', input: 'issues' } };
  const filler = `${JSON.stringify({ kind: 'baseline', sig: schedule.specHash, at: 1, number: 1, name: 'x'.repeat(200) })}\n`;
  const body = filler.repeat(Math.ceil(470_000 / filler.length));
  for (let i = 1; i <= 4; i += 1) {
    const dir = join(w.home, 'triggers', `tk-${i}`);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'schedule.json'), JSON.stringify(ticket));
    writeFileSync(join(dir, 'ledger.jsonl'), body);
  }
  const call = () => runsListPayload({ home: w.home, schedules: w.door, now: w.now });
  call(); // cold
  const before = rchar();
  call();
  const mb = (rchar() - before) / 1e6;
  assert.ok(mb < 0.6, `a warm call read ${mb.toFixed(3)} MB`);
});

test('a full spine cache re-reading an ALREADY cached file (it changed, still ended) evicts no other entry', () => {
  const dir = tmp('rb-spine-full-');
  const rec = (o) => `${JSON.stringify(o)}\n`;
  const ended = (n) => rec({ type: 'job-start', ts: '2026-12-04T10:00:00.000Z', n }) + rec({ type: 'job-end', outcome: 'green', ts: '2026-12-04T10:00:02.000Z' });
  const files = [];
  const reads = [];
  for (let i = 0; i < 600; i += 1) { files.push(join(dir, `u-${i}.jsonl`)); writeFileSync(files[i], ended(i)); reads.push(readSpine(files[i], 'view')); }
  assert.equal(readSpine(files[0], 'view'), reads[0], 'the cache holds the first file before the re-read');
  writeFileSync(files[599], `${ended(599)}${rec({ type: 'leg-resume', ts: '2026-12-04T11:00:00.000Z' })}${rec({ type: 'job-end', outcome: 'green', ts: '2026-12-04T11:00:02.000Z' })}`);
  assert.equal(readSpine(files[599], 'view').records.length, 4, 'the changed file is read again');
  assert.equal(readSpine(files[0], 'view'), reads[0], 'the first file is still cached: re-setting a cached key evicted nothing');
});
