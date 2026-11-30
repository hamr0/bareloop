// L1 (2026-11-30, hamr's explicit go): a resumed leg never counts the drafting spend again. `legSpend` used to decide "resumed" by the key
// `priorSpentUsd` in the leg's job-start, but the writer (src/run.js) leaves that key out when the fold is zero, so a resume after a $0 first
// leg counted `draftSpentUsd` a second time. Real spines (three runs; the home folder in paths rewritten, no secret: scanSecrets is empty),
// copied to tests/fixtures; the test never reads ~/.config.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { legsOf, parseSpineText } from '../src/legs.js';
import { legSpend, runSpend } from '../src/ledger.js';

const FIX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'legspend-draft-once');
const read = (/** @type {string} */ id) => parseSpineText(readFileSync(join(FIX, `u-${id}.jsonl`), 'utf8')).records;
/** [runid, drafting counted once, what the old code summed (drafting twice), the resumed leg's own spend] */
const CASES = [['mwrqzy1u', 0.04453, 0.08906, 0], ['mwsblixt', 0.111474, 0.161034, 0.061914], ['mwt89eey', 0.11312796, 0.16174296, 0.06451296]];
const close = (/** @type {number} */ a, /** @type {number} */ b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

for (const [id, once, twice, leg2] of CASES) {
  test(`L1 ${id}: the resumed leg has no priorSpentUsd and its own draftSpentUsd; the run counts drafting once`, () => {
    const legs = legsOf(read(String(id)));
    assert.equal(legs.length, 2);
    assert.equal('priorSpentUsd' in legs[1].jobStart, false, 'the real shape: no priorSpentUsd on the resumed leg');
    assert.ok(legs[1].jobStart.draftSpentUsd > 0, 'and a drafting figure that must not be counted again');
    close(runSpend(read(String(id))).usd, Number(once));
    assert.notEqual(Math.round(Number(twice) * 1e6), Math.round(runSpend(read(String(id))).usd * 1e6), 'not the doubled figure the old code gave');
    close(legSpend(legs[1].records).usd, Number(leg2));
  });
}

test('L1 a first leg still counts its drafting, and a door rerun (priorSpentUsd on a new spine) still does not count it again', () => {
  const first = [{ type: 'job-start', draftSpentUsd: 0.5 }, { type: 'job-end', outcome: 'green', spendComplete: true, engagementSpentUsd: 1 }];
  close(legSpend(first).usd, 1.5);
  const rerun = [{ type: 'job-start', draftSpentUsd: 0.5, priorSpentUsd: 1 }, { type: 'job-end', outcome: 'green', spendComplete: true, engagementSpentUsd: 2 }];
  close(legSpend(rerun).usd, 2);
  const resumed = [{ type: 'leg-resume', leg: 2 }, { type: 'job-start', draftSpentUsd: 0.5 }, { type: 'job-end', outcome: 'green', spendComplete: true, engagementSpentUsd: 1 }];
  close(legSpend(resumed).usd, 1);
});
