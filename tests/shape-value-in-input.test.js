// R3 (docs/logs/quote-value-wide-PREREG.md, Amendment 2026-12-06): a number or money field's value must be written, as written, on some single line of the run's input.
// J1 evidence: the AI wrote the yearly "99 US dollars a year" as "8.25 US dollars a month" (99/12) and "99 US dollars a month"; bareguard's itemShape checks the FORM only, so the run was green.
// REAL gradeStep (bareguard) over a signed shape part; the input is the J1 prices file. $0.
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gradeStep, stepFileRel } from '../src/rubricstep.js';
import { proveRubricInputs } from '../src/source.js';
import { runStage } from '../src/kinds.js';
import { shapeValueReds } from '../src/shaperows.js';
import { plainShapeItem } from '../src/shapewords.js';

const J1 = 'Basic plan: 12 US dollars a month\nBasic yearly: 99 US dollars a year\nPro plan: 29 US dollars a month\n';
const part = { class: 'shape', text: 'x', fields: [{ name: 'plan', spec: { kind: 'text', required: true } }, { name: 'price', spec: { kind: 'number', required: true, quantity: { unit: 'US dollars' } } }] };
const params = { step: 1, parts: [part] };
const grade = (/** @type {any[]} */ results, /** @type {any} */ extra = { inputTexts: [J1] }, /** @type {any} */ p = params) => gradeStep({ params: p, bytes: JSON.stringify({ results }), outputBytes: null, inputs: {}, ...extra }, {});

test('R3 red: "8.25 US dollars a month" and "99 US dollars a month" are on no input line', async () => {
  for (const price of ['8.25 US dollars a month', '99 US dollars a month']) {
    const g = await grade([{ plan: 'Basic yearly', price }]);
    assert.equal(g.verdict, 'red', price);
    assert.match(g.gapLines.join('\n'), /item 1: "price" is not written on any line of the input/);
  }
});

test('R3 pass: the value as the input writes it', async () => {
  const g = await grade([{ plan: 'Basic', price: '12 US dollars a month' }, { plan: 'Basic yearly', price: '99 US dollars a year' }, { plan: 'Pro', price: '29 US dollars a month' }]);
  assert.equal(g.verdict, 'green', g.gapLines.join('\n'));
});

test('one red item among good ones counts one red and the row owner is the field', async () => {
  const g = await grade([{ plan: 'Basic', price: '12 US dollars a month' }, { plan: 'Basic yearly', price: '8.25 US dollars a month' }]);
  assert.equal(g.verdict, 'red');
  assert.equal(g.detail.redCount, 1);
  assert.deepEqual(g.rawGaps.filter((/** @type {any} */ x) => x.check === 'itemShape').flatMap((/** @type {any} */ x) => x.items), ['#1:price:not-in-input']);
});

test('without input texts (a repo job, a sheet job, pagedry) R3 does not run: the verdict is what it was', async () => {
  const g = await grade([{ plan: 'Basic yearly', price: '8.25 US dollars a month' }], {});
  assert.equal(g.verdict, 'green');
});

test('shapeValueReds: matcher cases (string substring on one line, number token, money sign, absent field skipped)', () => {
  const f = (/** @type {string} */ kind, /** @type {any} */ extra = {}) => ({ class: 'shape', fields: [{ name: 'v', spec: { kind, ...extra } }] });
  const reds = (/** @type {any} */ p, /** @type {any[]} */ vals, /** @type {string[]} */ texts) => shapeValueReds(p, vals.map((v) => (v === undefined ? {} : { v })), texts);
  assert.deepEqual(reds(f('number'), [99, 8.25, 12], [J1]), ['#1:v:not-in-input']);
  assert.deepEqual(reds(f('number'), ['99 US dollars a year', '99 US dollars a month', '  99   US dollars A YEAR '], [J1]), ['#1:v:not-in-input']);
  assert.deepEqual(reds(f('money', { currency: '$' }), ['$166', '$167', ''], ['Flight A: $166\nFlight B: $201']), ['#1:v:not-in-input']);
  assert.deepEqual(reds(f('number'), [1234.5], ['Total 1,234.5']), []);
  assert.deepEqual(reds(f('number'), [undefined, null, ''], [J1]), [], 'an absent or empty field is bareguard\'s job');
  assert.deepEqual(reds({ class: 'shape', fields: [{ name: 'v', spec: { kind: 'text' } }] }, ['nowhere'], [J1]), [], 'text fields are not R3\'s');
  assert.deepEqual(reds(f('number'), ['12 US dollars a month'], ['Basic plan: 12 US dollars\na month']), ['#0:v:not-in-input'], 'a value split over two lines is on no single line');
  assert.deepEqual(reds(f('number'), [5], []), [], 'no input lines: R3 is skipped');
});

test('the red is one sentence and reads back through the words table', () => {
  assert.equal(plainShapeItem('#1:price:not-in-input'), 'item 2: "price" is not written on any line of the input');
});

// the close itself: a files job's shape part carries no cite, so the run's file is read from the frozen copy (recorded sha256) by src/kinds.js, never from a cited label
/** @type {string[]} */
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
async function closeOf(/** @type {any[]} */ results) {
  const dir = mkdtempSync(join(tmpdir(), 'shape-r3-')); made.push(dir);
  const file = join(dir, 'prices.txt'); writeFileSync(file, J1);
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'prices', value: file }], into: join(dir, 'seed') });
  if (!r.ok) throw new Error(JSON.stringify(r));
  mkdirSync(join(r.prep.tree, 'output', 'steps'), { recursive: true });
  writeFileSync(join(r.prep.tree, stepFileRel(1)), JSON.stringify({ results }));
  return runStage({ name: 'line-1', kind: 'rubric-step', params }, { workdir: r.prep.tree, seedRef: r.prep.manifest.seed, gapKeep: '' });
}

test('the close reads the run\'s own file: the changed yearly value is red in plain words, the as-written one is green', async () => {
  const bad = await closeOf([{ plan: 'Basic yearly', price: '8.25 US dollars a month' }]);
  assert.equal(bad.verdict, 'red');
  assert.match(bad.gapLines.join('\n'), /item 1: "price" is not written on any line of the input/);
  const good = await closeOf([{ plan: 'Basic yearly', price: '99 US dollars a year' }]);
  assert.equal(good.verdict, 'green', good.gapLines.join('\n'));
});

test('the changed value lands on the field\'s own row of the one list (rowResultsOf), not unclaimed', async () => {
  const { rowResultsOf } = await import('../src/rowresults.js');
  const list = [{ line: 1, key: 'L1.shape.price', kind: 'shape', state: 'built', by: 'agent', text: 'price' }];
  const g = await grade([{ plan: 'Basic yearly', price: '8.25 US dollars a month' }]);
  const res = rowResultsOf(list, params, g);
  assert.deepEqual(res.rows.map((r) => [r.key, r.result]), [['L1.shape.price', 'failed']]);
  assert.deepEqual(res.unclaimed, []);
});
