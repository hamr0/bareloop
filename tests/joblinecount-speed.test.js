// jobLineCount reads a long job line in linear time. A person types the line in the panel with no length cap, so a quadratic reader stalls the panel on a long line of numbers
// ("1.1.1.1." x 40k took 3.5 s, 120k took 35 s). Two causes: the range regex backtracked over every digit group at every start, and the "$ before it" test re-read the text before each match.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jobLineCount } from '../src/checkpick.js';

const BOUND_MS = 1200; // new code: 1 to 56 ms per shape (measured, >=20x headroom); old code: 2.6 s to 4.6 s at these sizes

/** @type {[string, string, number][]} */
const SHAPES = [
  ['dotted numbers', '1.1.1.1.', 40_000],
  ['comma numbers', '1,1,1,1,', 40_000],
  ['spaced numbers', '1 1 1 1 ', 120_000],
  ['between', 'between 1 ', 240_000],
  ['number words', 'one two ', 120_000],
];

for (const [name, unit, size] of SHAPES) {
  test(`jobLineCount stays fast on a long line of ${name}`, () => {
    const line = unit.repeat(Math.ceil(size / unit.length));
    const t0 = performance.now();
    jobLineCount(line);
    const ms = performance.now() - t0;
    assert.ok(ms < BOUND_MS, `${name}: ${line.length} chars took ${Math.round(ms)} ms (bound ${BOUND_MS})`);
  });
}

test('jobLineCount still reads the plain lines', () => {
  assert.deepEqual(jobLineCount('List 3 flights'), { min: 1 });
  assert.equal(jobLineCount('3 to 5 flights'), null);
  assert.equal(jobLineCount('between 3 and 5 flights'), null);
  assert.deepEqual(jobLineCount('exactly 4 flights'), { min: 4, max: 4 });
});
