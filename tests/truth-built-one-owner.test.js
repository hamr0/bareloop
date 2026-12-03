// LIVE session smx5r5ppjhqqt (job walk-shapes, live run mx5r6zvm, 2026-12-02): "each price is under 100 US dollars" got a shape field from the shape look, then the drafter's edit tied it to a fact whose label sits once
// on a page that asks for 3 results. match() said "has a truth check", build() refused it one pass later, and the rule ended Not checked with no shape row. "Does this rule have a working truth check" has ONE owner: match().
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CheckBlock } from '../src/checkblock.js';
import { buildShapes } from '../src/shapebuild.js';

const fx = JSON.parse(readFileSync(new URL('./fixtures/shape-scope/live-smx5r5ppjhqqt-prices.json', import.meta.url), 'utf8'));
const NR = { max: 128, forbidden: ['.', ':', '[', ']'], reserved: null };
const row = (/** @type {CheckBlock} */ b, /** @type {string} */ key) => b.rows.find((r) => r.key === key);

/** the live order: look facts (no rule link), the count row, the shape look, then ONE reconcile after the drafter's edit */
// the job line now says the count ("exactly 3"): the AI's own count (fx.countEdit) is refused, so the count that wants 3 results comes from the line's words
const jobLines = fx.jobLines.map((/** @type {any} */ l) => ({ ...l, text: l.text.replace('List each plan', 'List exactly 3 of each plan') }));
function liveBlock(/** @type {boolean} */ countFirst = true) {
  const facts = JSON.parse(fx.pageMapRaw).facts.map((/** @type {any} */ x) => ({ line: 1, name: x.name, shape: x.shape, source: 'prices', words: x.words, unit: x.unit, lang: x.lang }));
  const b = new CheckBlock({ texts: { prices: fx.prices }, labels: ['prices'], asks: false, split: true });
  b.fromJob(jobLines);
  b.setGuards(['changed-from-seed'], ['output/']);
  b.addLook(facts, []);
  if (countFirst) b.applyDelta({ label: 'pre:ledger-suggest', pre: true, edits: [fx.countEdit] });
  b.setShape(buildShapes({ lines: jobLines, labels: ['prices'], suggestions: JSON.parse(fx.shapeMapRaw).shapes, nameRules: NR }));
  b.applyDelta({ label: 'author', edits: [fx.authorEdit] });
  return b;
}

test('LIVE smx5r5ppjhqqt: a rule whose truth check cannot be built takes its shape field in ONE reconcile', () => {
  const b = liveBlock();
  b.reconcile();
  const r = row(b, 'L1.~2');
  assert.equal(r?.state, 'built', 'the rule is checked');
  assert.equal(r?.can?.how, 'shape');
  assert.equal(row(b, 'L1.shape.plan')?.state, 'built', 'the [shape] plan row stays');
  const part = b.closeView().stages.flatMap((/** @type {any} */ s) => s.params.parts).find((/** @type {any} */ p) => p.class === 'shape');
  assert.deepEqual(part?.fields.map((/** @type {any} */ x) => x.name).sort(), ['plan', 'price']);
});

test('the refusal of a fact rule is decided in match(): can.ok is false before build runs', () => {
  const b = liveBlock();
  b.match();
  const r = row(b, 'L1.~2');
  assert.equal(r?.can?.ok === true && r.can.how === 'fact', false);
  assert.match(String(r?.can?.why ?? r?.can?.how), /code could not build a legal check from it|shape/);
});

test('count rows are decided before rule rows in match(), whatever the row order', () => {
  const b = liveBlock();
  const count = b.rows.find((r) => r.kind === 'count');
  assert.ok(count);
  b.rows.splice(b.rows.indexOf(count), 1);
  b.rows.push(count); // the count row now comes AFTER the rules
  b.reconcile();
  assert.equal(row(b, 'L1.~2')?.can?.how, 'shape', 'the rule saw the count row (the label said once, the line wants 3) although it sits last');
});

test('guard: truthRefused is nowhere in src/ or bin/', () => {
  const files = [];
  for (const d of ['../src', '../bin']) for (const f of readdirSync(new URL(d + '/', import.meta.url), { recursive: true })) if (/\.(js|mjs)$/.test(String(f))) files.push(new URL(`${d}/${f}`, import.meta.url));
  assert.ok(files.length > 20);
  assert.deepEqual(files.filter((u) => readFileSync(u, 'utf8').includes('truthRefused')).map((u) => u.pathname), []);
});
