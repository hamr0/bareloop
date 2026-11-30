// B8 (2026-11-30 cleanup, ruling A): ONE read of a step's answer file (`stepFileOf`, src/rubricstep.js) that says what it found
// (ok / missing / not-regular / over-limit / unreadable) and decides nothing. The review-findings reader now skips PER LINE: one line's
// missing answer file no longer drops the findings of the lines after it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { stepFileOf, stepFileRel, STEP_MAX_BYTES } from '../src/rubricstep.js';
import { reviewFindingsRecords } from '../src/reviewfindings.js';

/** @param {import('node:test').TestContext} t */
function tree(t) {
  const d = mkdtempSync(join(tmpdir(), 'stepfile-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  mkdirSync(join(d, 'output', 'steps'), { recursive: true });
  return d;
}

test('B8 stepFileOf names every state and never reads a file it must not', async (t) => {
  const d = tree(t);
  writeFileSync(join(d, stepFileRel(1)), '{"results":[]}');
  mkdirSync(join(d, stepFileRel(2)));
  writeFileSync(join(d, stepFileRel(3)), Buffer.alloc(STEP_MAX_BYTES + 1, 97));
  assert.deepEqual(await_ok(await stepFileOf(d, stepFileRel(1))), { state: 'ok', text: '{"results":[]}' });
  assert.equal((await stepFileOf(d, stepFileRel(9))).state, 'missing');
  assert.deepEqual(pick(await stepFileOf(d, stepFileRel(2))), { state: 'not-regular', bytes: null });
  assert.deepEqual(pick(await stepFileOf(d, stepFileRel(3))), { state: 'over-limit', bytes: null });
  const unreadable = await stepFileOf(join(d, 'output', 'steps', '1.json'), 'x'); // a file used as a directory: ENOTDIR, not "missing"
  assert.equal(unreadable.state, 'unreadable');
  assert.ok(unreadable.message);
});
/** @param {any} f */ const await_ok = (f) => ({ state: f.state, text: f.bytes?.toString('utf8') });
/** @param {any} f */ const pick = (f) => ({ state: f.state, bytes: f.bytes });

test('B8 reviewFindingsRecords: line 1\'s answer file is missing, line 2\'s findings still come out (the whole read gave up before)', async (t) => {
  const d = tree(t);
  writeFileSync(join(d, stepFileRel(2)), JSON.stringify({ results: [{ file: 'a.js', quote: 'q', why: 'because' }] }));
  const shape = { class: 'shape', fields: [] };
  const closeDecl = { lang: 'text', source: 'repo', stages: [1, 2].map((n) => ({ name: `s${n}`, kind: 'rubric-step', params: { step: n, parts: [shape] } })) };
  const stages = [{ name: 's1', verdict: 'satisfied' }, { name: 's2', verdict: 'satisfied' }];
  const out = await reviewFindingsRecords({ closeDecl, stages, workdir: d, scrub: (s) => s });
  assert.deepEqual(out.map((r) => ({ line: r.line, total: r.total, items: r.items.length })), [{ line: 2, total: 1, items: 1 }]);
});

test('B8 reviewFindingsRecords: with every file there, both lines come out as before', async (t) => {
  const d = tree(t);
  for (const n of [1, 2]) writeFileSync(join(d, stepFileRel(n)), JSON.stringify({ results: [{ file: 'a.js', quote: 'q', why: 'w' }] }));
  const shape = { class: 'shape', fields: [] };
  const closeDecl = { lang: 'text', source: 'repo', stages: [1, 2].map((n) => ({ name: `s${n}`, kind: 'rubric-step', params: { step: n, parts: [shape] } })) };
  const out = await reviewFindingsRecords({ closeDecl, stages: [{ name: 's1', verdict: 'satisfied' }, { name: 's2', verdict: 'satisfied' }], workdir: d, scrub: (s) => s });
  assert.deepEqual(out.map((r) => r.line), [1, 2]);
});
