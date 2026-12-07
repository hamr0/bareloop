// The list-numbering strip in textNumberReds must be linear: a worker-written markdown rule of dashes or stars (no "1. " after it) once hung the close (30 dashes 6.4 s, 32 dashes 46.7 s; nested quantifier).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textNumberReds } from '../src/rubricstep.js';

const BOUND_MS = 200; // the linear strip takes well under 10 ms on these lines
textNumberReds('warm up 1. a', ['x'], []); // first call loads the number reader; time only the strip
const timed = (/** @type {string} */ line) => {
  const t = performance.now();
  const reds = textNumberReds(line, ['12 a'], []);
  return { ms: performance.now() - t, reds };
};

for (const [name, line] of [
  ['dashes', '-'.repeat(40) + 'x'],
  ['stars', '*'.repeat(40) + 'x'],
  ['mixed marks and spaces', '- '.repeat(40) + 'x'],
  ['hashes then dashes', '#-*'.repeat(14) + 'x'],
]) {
  test(`a ${name} line is stripped in linear time`, { timeout: 5000 }, () => {
    const { ms, reds } = timed(line);
    assert.deepEqual(reds, []);
    assert.ok(ms < BOUND_MS, `took ${ms} ms`);
  });
}

test('list numbering behind marks is still not a number the text writes', () => {
  assert.deepEqual(textNumberReds('- 1. a\n## 2) b\n  * - 3. c', ['x'], []), []);
  assert.deepEqual(textNumberReds('--- 7 apples', ['x'], []), [7]);
});
