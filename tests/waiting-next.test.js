// A green run that waits for the person's Accept must not say "NEXT: Nothing to do." (hamr 2026-12-24). Real spine files through the real
// `getRunDetail` / `listRuns` / HTTP route; the clock is always the test's own.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createPanelServer, endedFor, getRunDetail, listRuns } from '../src/panel/server.js';
import { appendRun } from '../src/runlist.js';

/** @type {string[]} */
const tmpDirs = [];
after(() => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'waiting-next-')); tmpDirs.push(d); return d; };

const DOOR_TS = '2026-10-05T10:04:00.000Z';
const at = (days) => () => Date.parse(DOOR_TS) + days * 86_400_000;
const SOON = at(1);
const ROWS = [['check the result:', 'the Result tab'], ['then:', 'press Accept']];
const TEXT = 'check the result: the Result tab\nthen: press Accept';
const door = { type: 'review-door', ts: DOOR_TS, seq: 98 };
const decision = (d) => ({ type: 'door-decision', decision: d, honoured: true, ts: DOOR_TS, seq: 100 });

/** one green run on disk; `fresh` leaves the spine's mtime at now, so the run still counts as live */
function makeRun(home, { extra = [], worktree = false, fresh = false } = {}) {
  const out = tmp();
  const into = join(out, 'source-x');
  const dir = join(into, 'fix-types-bareloop');
  mkdirSync(dir, { recursive: true });
  const repo = join(out, 'repo');
  const folder = join(repo, '.bareloop', 'wt', 's1');
  writeFileSync(join(into, 'source.json'), JSON.stringify(worktree ? { source: repo, destination: 'src/', worktree: folder, repo } : { source: '/x', destination: '/y' }));
  const records = [
    { type: 'job-start', job: 'fix-types', budgetUsd: 8, shape: 'plan', goal: 'g', ts: '2026-10-05T10:00:00.000Z', seq: 1 },
    ...(worktree ? [{ type: 'work-branch', branch: 'bareloop-job', created: true, resumed: false, from: null, base: 'abc', repo: folder, ts: DOOR_TS, seq: 2 }] : []),
    { type: 'job-end', outcome: 'green', spentUsd: 1, spendComplete: true, ts: DOOR_TS, seq: 97 },
    door, ...extra,
  ];
  const spine = join(dir, 'u-run1.jsonl');
  writeFileSync(spine, `${records.map((r) => JSON.stringify(r)).join('\n')}\n`);
  if (!fresh) { const old = new Date(Date.now() - 3 * 3600 * 1000); utimesSync(spine, old, old); }
  appendRun({ at: '2026-10-05T10:00:00.000Z', runid: 'run1', job: 'fix-types', spine, patient: worktree ? folder : null, via: 'run-u' }, { home });
  return { repo };
}

const detailOf = (o, now = SOON) => { const home = tmp(); const r = makeRun(home, o); return { ...r, home, d: getRunDetail('run1', { home, now }) }; };

test('a green run waiting at its door: NEXT says check the result, then press Accept; everything else as before', () => {
  const { d, home } = detailOf({});
  assert.equal(d.accept, true);
  assert.deepEqual(d.ended.rows, ROWS);
  assert.equal(d.ended.next, TEXT);
  assert.equal(d.ended.reason, 'Goal met.');
  assert.equal(d.ended.line, 'goal met');
  assert.deepEqual(d.ended.actions, [{ id: 'reuse', label: 'Reuse workflow' }]);
  const row = listRuns({ home, now: SOON })[0];
  assert.equal(row.needs, 'Accept');
  assert.equal(row.endedLine, 'goal met', 'the list line does not change');
});

test('a pause leaves the door open: still press Accept', () => {
  const { d } = detailOf({ extra: [decision('pause')] });
  assert.deepEqual(d.ended.rows, ROWS);
});

test('not waiting any more (accepted, rerun, expired): "Nothing to do." as before', () => {
  for (const [label, o, now] of [['accepted', { extra: [decision('accept')] }, SOON], ['rerun', { extra: [decision('rerun')] }, SOON], ['expired', {}, at(61)]]) {
    const { d, home } = detailOf(o, now);
    assert.equal(d.accept, false, label);
    assert.equal(d.ended.next, 'Nothing to do.', label);
    assert.equal(d.ended.rows, undefined, label);
    assert.equal(listRuns({ home, now })[0].needs, null, label);
  }
});

test('a live run never counts as waiting', () => {
  const { d } = detailOf({ fresh: true }, () => Date.now());
  assert.equal(d.accept, false);
  assert.doesNotMatch(d.ended.next, /Accept/);
});

test('a worktree run waiting (repo review job): the two Accept rows come first, the merge rows stay after them', () => {
  const { d, repo } = detailOf({ worktree: true });
  assert.deepEqual(d.ended.rows.slice(0, 5), [...ROWS, ['in:', repo], ['keep the work:', 'git merge bareloop-job'], ['throw it away:', 'git branch -D bareloop-job']]);
  const after_ = detailOf({ worktree: true, extra: [decision('accept')] });
  assert.equal(after_.d.ended.rows[0][0], 'in:');
});

test('endedFor: only a reusable green waits; a refused destination keeps its rows', () => {
  const sum = (outcome) => ({ outcome, stopReason: null, spentUsd: 1, budgetUsd: 8 });
  const alive = { died: false, lastThing: null };
  const wt = { folder: '/r/.bareloop/wt/s', repo: '/r', branch: 'b', exists: false };
  assert.deepEqual(endedFor(sum('already-green'), alive, { waiting: true }).rows, ROWS);
  assert.deepEqual(endedFor(sum('green'), alive, { waiting: true, worktree: { ...wt, branch: null } }).rows, ROWS);
  assert.deepEqual(endedFor(sum('green'), alive, { waiting: false }), endedFor(sum('green'), alive, {}));
  for (const worktree of [null, wt]) {
    const o = { destinationRefused: 'read only', worktree };
    assert.deepEqual(endedFor(sum('green'), alive, { ...o, waiting: true }), endedFor(sum('green'), alive, o));
  }
  assert.deepEqual(endedFor(sum('step-red'), alive, { waiting: true }), endedFor(sum('step-red'), alive, {}));
});

test('HTTP: the run route reads the panel\'s own clock for NEXT', async () => {
  for (const [now, next] of [[SOON, TEXT], [at(61), 'Nothing to do.']]) {
    const home = tmp();
    makeRun(home, {});
    const { close, port, token } = await createPanelServer({ port: 0, env: {}, home, schedulerIntervalMs: 0, sessionsRoot: tmp(), scheduleNow: now });
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/runs/run1`, { headers: { 'x-bareloop-token': token } });
      const body = await res.json();
      assert.equal(res.status, 200, JSON.stringify(body));
      assert.equal(body.ended.next, next);
    } finally { await close(); }
  }
});

const PAGE = readFileSync(new URL('../src/panel/index.html', import.meta.url), 'utf8');
function pageFn(name) {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  let depth = 0; let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
}

test('page: the Run tab draws both rows under NEXT', () => {
  // eslint-disable-next-line no-new-func
  const nextRow = new Function(`${['escapeXml', 'summaryRow', 'nextRow'].map(pageFn).join('\n')}\nreturn nextRow;`)();
  const html = nextRow(detailOf({}).d.ended);
  for (const [label, text] of ROWS) assert.ok(html.includes(`<span class="next-label">${label}</span><span class="next-text">${text}</span>`), html);
});
