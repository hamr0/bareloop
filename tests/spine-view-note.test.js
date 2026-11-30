// B1 (2026-11-30 cleanup, ruling A): a VIEW never becomes unreadable from one damaged line in the middle of a spine. The panel's
// run detail shows every part it can read plus ONE plain note that a line could not be read; the export check, which decides
// "is this run green", stops instead (a damaged log is not exportable).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getRunDetail } from '../src/panel/server.js';
import { appendRun } from '../src/runlist.js';
import { checkExportable } from '../src/runexport.js';

/** @type {string[]} */
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const at = (/** @type {number} */ m) => `2026-10-01T10:${String(m).padStart(2, '0')}:00.000Z`;

/** a finished one-step run; `damage` puts one unparseable line in the middle of the spine */
function makeRun(/** @type {string} */ runid, /** @type {boolean} */ damage) {
  const home = mkdtempSync(join(tmpdir(), 'spine-note-')); dirs.push(home);
  const dir = join(home, 'src-x', 'job-bareloop');
  mkdirSync(dir, { recursive: true });
  const plan = { schema: 'plan-v1', steps: [{ id: 'a' }] };
  const lines = [
    { type: 'job-start', job: 'job', specHash: 'h1', budgetUsd: 8, shape: 'plan', goal: 'g', ts: at(0), seq: 1 },
    { type: 'plan-accepted', plan, ts: at(1), seq: 2 },
    { type: 'step-start', step: 'a', ts: at(2), seq: 3 },
    { type: 'worker-round', kind: 'turn', costUsd: 1, phase: 'step:a', ts: at(3), seq: 4 },
    { type: 'step-end', step: 'a', outcome: 'green', ts: at(4), seq: 5 },
    { type: 'job-end', outcome: 'green', spentUsd: 1, engagementSpentUsd: 1, spendComplete: true, ts: at(5), seq: 6 },
  ].map((r) => JSON.stringify(r));
  if (damage) lines.splice(2, 0, '{"type":"step-st');
  const spine = join(dir, `u-${runid}.jsonl`);
  writeFileSync(spine, `${lines.join('\n')}\n`);
  appendRun({ at: at(0), runid, job: 'job', spine, patient: null, via: 'run-u', pid: 999999, capUsd: 8 }, { home });
  return { home, spine, detail: getRunDetail(runid, { home }) };
}

test('B1 a spine with one damaged middle line still shows its parts, plus one plain note', () => {
  const { detail } = makeRun('n1', true);
  assert.ok(detail.parts.some((/** @type {any} */ p) => p.kind === 'step'), 'the readable parts are still shown');
  assert.equal(detail.spineNote, "1 line of this run's record could not be read and is left out of what is shown here.");
});

test('B1 an undamaged spine carries no note', () => {
  assert.equal(makeRun('n2', false).detail.spineNote, null);
});

test('B1 the page has the note slot and fills it from the detail', () => {
  const html = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'panel', 'index.html'), 'utf8');
  assert.match(html, /id="spine-note" data-testid="spine-note" hidden/);
  assert.match(html, /sn\.textContent = detail\.spineNote \|\| "";/);
});

test('B1 the export check refuses a damaged log in plain words; an undamaged green log passes the read', () => {
  const bad = makeRun('n3', true);
  const row = { runid: 'n3', job: 'job', spine: bad.spine };
  const r = checkExportable(row, 'job (run-1)');
  assert.equal(r.ok, false);
  assert.match(/** @type {any} */ (r).why, /is damaged at line 3 \(/);
});
