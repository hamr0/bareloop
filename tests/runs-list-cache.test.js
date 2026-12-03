// fwdloop v0.42.0 am9f (copy, hamr 2026-12-03): the runs list answers an unchanged ended spine from the last call. Same payload as an uncached twin (the same run under another path),
// the clock-dependent fields still move with `now`, and a changed spine is read again. Real spines on disk under a scratch home.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, readFileSync, rmSync, statSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listRuns } from '../src/panel/server.js';
import { appendRun } from '../src/runlist.js';
import { jobSpecHash } from '../src/job.js';

/** @type {string[]} */
const tmpDirs = [];
after(() => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'runs-cache-')); tmpDirs.push(d); return d; };
const STOP_MS = Date.parse('2026-10-01T10:05:00.000Z');
const DAY = 86_400_000;

/** one ended, resumable (cap-halt) run on disk, spec beside the spine; each call lays it out under a NEW path (an uncached twin) */
function makeRun(/** @type {string} */ home) {
  const spec = { job: 'fix-types', description: 'fixture', budgetUsd: 8, maxWallMs: 3_600_000, goal: 'make types clean' };
  const out = tmp();
  const dir = join(out, 'source-x', 'fix-types-bareloop');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(out, 'source-x', 'source.json'), JSON.stringify({ source: '/x', destination: '/y' }));
  writeFileSync(join(out, 'resolved-spec.json'), JSON.stringify(spec));
  const t = (/** @type {number} */ n) => `2026-10-01T10:0${n}:00.000Z`;
  const records = [
    { type: 'job-start', job: 'fix-types', specHash: jobSpecHash(spec), budgetUsd: 8, shape: 'plan', goal: spec.goal, ts: t(0), seq: 1 },
    { type: 'plan-accepted', plan: { schema: 'plan-v1', steps: [{ id: 'fix-types' }] }, ts: t(1), seq: 2 },
    { type: 'worker-round', kind: 'turn', costUsd: 8, ts: t(2), seq: 3 },
    { type: 'job-end', outcome: 'cap-halt', spentUsd: 8, spendComplete: true, ts: t(5), seq: 99 },
  ];
  const spine = join(dir, 'u-rc1.jsonl');
  writeFileSync(spine, `${records.map((r) => JSON.stringify(r)).join('\n')}\n`);
  const old = new Date(Date.now() - 3 * 3600 * 1000); utimesSync(spine, old, old);
  appendRun({ at: '2026-10-01T10:00:00.000Z', runid: 'rc1', job: 'fix-types', spine, patient: null, via: 'run-u' }, { home });
  return spine;
}
const payload = (/** @type {string} */ home, /** @type {number} */ now) => JSON.stringify(listRuns({ home, now: () => now }));

test('an unchanged ended spine: the second call equals the first and an uncached twin; the clock still decides needs (Resume, then out after 7 days)', () => {
  const a = tmp(); const b = tmp();
  makeRun(a); makeRun(b);
  const soon = STOP_MS + 3_600_000; const late = STOP_MS + 8 * DAY;
  const first = payload(a, soon);
  assert.equal(payload(a, soon), first, 'second call, same clock');
  assert.equal(first, payload(b, soon), 'an uncached twin');
  assert.equal(JSON.parse(first)[0].needs, 'Resume');
  const aged = payload(a, late);
  assert.equal(JSON.parse(aged)[0].needs, null, 'a cached spine does not freeze the clock');
  assert.equal(aged, payload(b, late));
});

test('a spine that changed is read again (size and mtime key): the payload follows it and equals the twin that got the same line', () => {
  const a = tmp(); const b = tmp();
  const sa = makeRun(a); const sb = makeRun(b);
  const now = STOP_MS + 3_600_000;
  const before = payload(a, now);
  const line = `${JSON.stringify({ type: 'job-end', outcome: 'cap-halt', spentUsd: 99.5, spendComplete: true, ts: '2026-10-01T10:06:00.000Z', seq: 100 })}\n`;
  appendFileSync(sa, line); appendFileSync(sb, line);
  const after1 = payload(a, now);
  assert.notEqual(after1, before, 'the new line shows');
  assert.equal(after1, payload(b, now));
});

test('the cache is really used: bytes rewritten to the same size with the same mtime are not read again (the key is size and mtime, as fwd\'s)', () => {
  const a = tmp();
  const s = makeRun(a);
  const now = STOP_MS + 3_600_000;
  const first = payload(a, now);
  const st = statSync(s);
  writeFileSync(s, readFileSync(s, 'utf8').replace('"spentUsd":8,', '"spentUsd":7,'));
  utimesSync(s, st.atime, st.mtime);
  assert.equal(statSync(s).size, st.size);
  assert.equal(payload(a, now), first, 'served from the last call');
});
