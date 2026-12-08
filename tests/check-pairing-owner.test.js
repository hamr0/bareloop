// One owner for "which check-run named which check-passes result": src/replay.js (the attempt loop's `namesHere` / `nameAt` pairing, the window
// (previous exit-eval OF THE STEP, this exit-eval)). src/runread.js `redLine` reads that pairing from replayRun's `attemptWindows[].checks`; it never pairs a second way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checksOf } from '../src/runread.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const code = (/** @type {string} */ rel) => readFileSync(join(ROOT, rel), 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');

test('the check-run / check-passes pairing is written once (replay.js); runread.js does not pair', () => {
  assert.equal((code('src/replay.js').match(/type === 'check-run'/g) || []).length, 1, 'replay.js pairs once');
  assert.equal(/['"`]check-run['"`]/.test(code('src/runread.js')), false, 'runread.js names no check-run record: it asks replay');
});

test('redLine on the real red run mvdg1xo3 is job line 1', () => {
  const dir = join(ROOT, 'tests', 'fixtures', 'part5');
  const spine = readFileSync(join(dir, 'u-mvdg1xo3.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const spec = JSON.parse(readFileSync(join(dir, 'mvdg1xo3.resolved-spec.json'), 'utf8'));
  assert.equal(checksOf(spine, null, { spec })?.redLine, 1);
});
