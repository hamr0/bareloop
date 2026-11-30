// L2 (2026-11-30, hamr's ruling A): the Job tab shows the spec the run's LATEST leg ran under. A run resumed with raised caps is a re-signed spec
// (`resolved-spec-r<k>.json`, a new hash on the leg's job-start); the tab read the FIRST job-start's hash and the original `resolved-spec.json`,
// so it showed the first caps ($0.50, 80 min) for a run that ended on the raised ones. Real layout in a scratch home (real case: u-mwuxqx4f).
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { getRunJob } from '../src/panel/server.js';
import { appendRun } from '../src/runlist.js';
import { jobSpecHash } from '../src/job.js';

/** @type {string[]} */
const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const at = (/** @type {number} */ m) => `2026-11-01T10:${String(m).padStart(2, '0')}:00.000Z`;

const spec = (/** @type {number} */ budgetUsd, /** @type {number} */ maxWallMs) => ({
  schema: 'job-v1', job: 'resumed-job', description: 'd', provider: 'anthropic-api', cadence: { unit: 'day', every: 1 },
  budgetUsd, maxWallMs, writeScope: ['src/**'], goal: 'g', verdictType: 'green', close: [], tools: ['read'], escalation: { mode: 'decision-ready' },
});

/** a run with two legs: leg 1 under spec A ($0.5, 80 min), leg 2 under the re-signed spec B ($1.5, 130 min) */
function makeRun(/** @type {string} */ runid, /** @type {boolean} */ withReSigned) {
  const home = mkdtempSync(join(tmpdir(), 'job-tab-')); dirs.push(home);
  const out = join(home, 'sess'); const into = join(out, 'source-x'); const sdir = join(into, 'resumed-job-bareloop');
  mkdirSync(sdir, { recursive: true });
  const A = spec(0.5, 80 * 60_000); const B = spec(1.5, 130 * 60_000);
  writeFileSync(join(out, 'resolved-spec.json'), JSON.stringify(A));
  if (withReSigned) writeFileSync(join(out, 'resolved-spec-r1.json'), JSON.stringify(B));
  const rows = [
    { type: 'job-start', job: 'resumed-job', specHash: jobSpecHash(A), budgetUsd: 0.5, ts: at(0), seq: 1 },
    { type: 'job-end', outcome: 'cap-halt', spentUsd: 0.5, spendComplete: true, ts: at(5), seq: 2 },
    { type: 'leg-resume', leg: 2, after: 'cap-halt', ts: at(10), seq: 3 },
    { type: 'job-start', job: 'resumed-job', specHash: jobSpecHash(B), budgetUsd: 1.5, ts: at(10), seq: 4 },
    { type: 'job-end', outcome: 'green', spentUsd: 0.9, spendComplete: true, ts: at(20), seq: 5 },
  ];
  const spine = join(sdir, `u-${runid}.jsonl`);
  writeFileSync(spine, `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`);
  appendRun({ at: at(0), runid, job: 'resumed-job', spine, patient: null, via: 'run-u', pid: 999999, capUsd: 1.5 }, { home });
  return { body: getRunJob(runid, { home }), A, B };
}

test('L2 a run resumed under a re-signed spec: the Job tab shows the LATEST leg\'s caps and hash, and the first leg\'s start time', () => {
  const { body, B } = makeRun('lat1', true);
  assert.equal(body.budgetUsd, 1.5);
  assert.equal(body.maxWallMs, 130 * 60_000);
  assert.equal(body.specHash, jobSpecHash(B));
  assert.match(body.signed, new RegExp(jobSpecHash(B).slice(0, 6)));
  assert.equal(body.signedAt, at(0), 'the Signed TIME stays the run\'s first job-start (when the run began)');
});

test('L2 with no re-signed file beside it the tab falls back to the original resolved spec, as before', () => {
  const { body } = makeRun("lat2", false);
  assert.equal(body.budgetUsd, 0.5);
  assert.equal(body.maxWallMs, 80 * 60_000);
});
