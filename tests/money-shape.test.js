// Money shape (money-shape B1/B2, POC rounds M3a-M3c): the shape builder trims a unit form, and a required text field's "has some text" carries a rule only when the rule writes no number. $0, no model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildShapeLine } from '../src/shapebuild.js';

const NR = { max: 128, forbidden: ['.', ':', '[', ']'], reserved: ['missing', 'wrong-type', 'wrong-value'] };
const build = (/** @type {string} */ text, /** @type {string[]} */ rules, /** @type {any[]} */ fields, /** @type {Record<string, string>|null} */ texts = null) =>
  buildShapeLine({ line: { n: 1, text, rules }, labels: [], suggestion: { extraFields: [], itemCountFrom: [], countFromRule: null, fields }, nameRules: NR, texts });
const textField = (/** @type {string} */ name) => ({ name, kind: 'text', required: true, bounds: { minChars: 1 }, fromRule: 1 });
const carriers = (/** @type {any} */ r) => r.fields.filter((/** @type {any} */ x) => x.rules.includes(1)).map((/** @type {any} */ x) => x.name);

test('B1: a unit written with a leading space is trimmed, so the price field is kept with its quantity unit', () => {
  const price = { name: 'price', kind: 'number', required: true, bounds: { lt: 100, quantity: { unit: ' US dollars' } }, fromRule: 1 };
  const r = build('List the plans', ['each price is under 100 US dollars'], [price], { prices: 'Basic: 12 US dollars\nPro: 20 US dollars' });
  assert.deepEqual(carriers(r), ['price']);
  assert.equal(r.rows[0].state, 'built');
  assert.equal(r.fields[0].bounds.quantity.unit, 'US dollars');
});
