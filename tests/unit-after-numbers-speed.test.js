// the unit the input writes after its numbers (unitAfterNumbers, src/shapebuild.js) reads one long line in linear time: a 40,000-digit line and an 87 KB "0,1,2,..." line (no spaces) took seconds when each digit rescanned its whole number run
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildShapes } from '../src/shapebuild.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/m23-am3/money-answers.json', import.meta.url), 'utf8'));
const NR = { max: 128, forbidden: ['.', ':', '[', ']'], reserved: ['missing', 'wrong-type', 'wrong-value'] };
const shapes = JSON.parse(fx.shapeMapRaw).shapes;
const lineText = /** @type {string} */ (fx.job.split('\n')[0]).replace(/^1\.\s*/, '');
// the real builder, with a "$" the input never writes, so the unit-after-numbers fallback reads the input
const build = (/** @type {string} */ prices) => buildShapes({ lines: [{ n: 1, text: lineText, rules: ['each price is in US dollars a month'] }], labels: [], suggestions: shapes, nameRules: NR, texts: { prices } });
const BOUND_MS = 500; // the linear form takes a few ms; the quadratic one took seconds

for (const [name, blob] of [['40,000 digits', '9'.repeat(40000)], ['87 KB "0,1,2,..."', Array.from({ length: 16000 }, (_, i) => i).join(',')]]) {
  test(`one ${name} line is read in linear time`, () => {
    const t0 = performance.now();
    const r = build(`${blob}\n12 US dollars a month`);
    const ms = performance.now() - t0;
    assert.deepEqual(r.refused, []);
    assert.ok(ms < BOUND_MS, `${name}: ${ms.toFixed(0)} ms`);
  });
}
