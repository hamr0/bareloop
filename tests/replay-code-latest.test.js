// L3 (2026-11-30, ruling A): the replay header's `code: bareloop <version> @ <sha>` says which code ran the run's LAST leg (the leg that rendered the
// verdict), like the budget and spec hash beside it; it read the FIRST job-start (real case muux1x96: leg 1 on 0.34.0, leg 2 on 0.37.0, header said 0.34.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replayRun } from '../src/replay.js';

const at = (/** @type {number} */ m) => `2026-11-01T10:${String(m).padStart(2, '0')}:00.000Z`;
const start = (/** @type {string} */ version, /** @type {string|null} */ sha, /** @type {number} */ m, /** @type {number} */ seq) => ({ type: 'job-start', job: 'j', specHash: `h-${version}`, budgetUsd: 1, code: { version, sha }, ts: at(m), seq });

test('L3 a resumed run reports the code of its latest leg; a single leg is unchanged', () => {
  const two = [start('0.34.0', '8cdb55', 0, 1), { type: 'job-end', outcome: 'cap-halt', spentUsd: 0.1, spendComplete: true, ts: at(5), seq: 2 },
    { type: 'leg-resume', leg: 2, ts: at(10), seq: 3 }, start('0.37.0', '012ed3', 10, 4), { type: 'job-end', outcome: 'green', spentUsd: 0.2, spendComplete: true, ts: at(20), seq: 5 }];
  assert.deepEqual(replayRun(two, [], { runId: 'x', auditAvailable: false }).code, { version: '0.37.0', sha: '012ed3' });
  const one = two.slice(0, 2);
  assert.deepEqual(replayRun(one, [], { runId: 'x', auditAvailable: false }).code, { version: '0.34.0', sha: '8cdb55' });
  const noCodeLast = [two[0], two[1], two[2], { ...two[3], code: undefined }, two[4]];
  assert.equal(replayRun(noCodeLast, [], { runId: 'x', auditAvailable: false }).code, null, 'not recorded on the last leg reads not recorded, never the first leg\'s code');
});
