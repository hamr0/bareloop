// J1 evidence (quote-value-wide, 8 of 8 listing runs): the PLANNER ordered the worker to write the yearly price "99 US dollars a year" as "8.25 US dollars a month" and the run went green.
// The planner is told, only when a signed shape field carries a unit or a currency, to copy every value as the input writes it. Conditional injection: any other job's planner prompt is byte-identical. $0.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planPrompt, COPY_VALUE_WORDS } from '../src/planrun.js';
import { shapeFieldHasUnit } from '../src/shaperows.js';

const field = (/** @type {string} */ name, /** @type {any} */ spec) => ({ name, spec });
const job = (/** @type {any[]} */ fields) => ({
  schema: 'job-v1', job: 'r', writeScope: ['output/'],
  closeDecl: { lang: 'text', stages: [{ name: 'line-1', kind: 'rubric-step', fromLine: [1], params: { step: 1, parts: [{ class: 'shape', text: 'x', fields }] } }] },
});
const prompt = (/** @type {any} */ j) => planPrompt(j, '{}', [], 6, null, null, null);
const TEXT = 'Copy every value exactly as the input writes it: the number and its unit together. Never convert, divide, round or relabel a value to make it fit a check. Why: a person reads every result at Accept and compares it with the input. To them a changed value is a wrong answer, even if every check passed, and they will reject the run. So it wastes the whole run. If a value can\'t meet a rule, write it as the input has it and let that check fail. An honest fail tells the person something true. A changed value that passes tells them something false.';

test('the words are the signed text, verbatim', () => { assert.equal(COPY_VALUE_WORDS.trim(), TEXT); });

test('a quantity (unit) field, or a money field with a currency, puts the line in the planner prompt', () => {
  assert.ok(prompt(job([field('plan', { kind: 'text' }), field('price', { kind: 'number', required: true, quantity: { unit: 'US dollars' } })])).includes(TEXT));
  assert.ok(prompt(job([field('price', { kind: 'money', currency: '$' })])).includes(TEXT));
});

test('no unit and no currency on any field, or no shape part: the prompt is byte-identical to the one without the line', () => {
  const none = job([field('plan', { kind: 'text' }), field('price', { kind: 'number', required: true, lt: 100 })]);
  assert.equal(prompt(none).includes('Copy every value'), false);
  const withUnit = prompt(job([field('price', { kind: 'number', quantity: { unit: 'US dollars' } })]));
  assert.equal(withUnit.replace(COPY_VALUE_WORDS, ''), prompt(none), 'the only difference is the one block');
  const noShape = { schema: 'job-v1', job: 'r', writeScope: ['output/'], closeDecl: { lang: 'text', stages: [{ name: 'line-1', kind: 'rubric-step', fromLine: [1], params: { step: 1, parts: [] } }] } };
  assert.equal(prompt(noShape).includes('Copy every value'), false);
});

test('shapeFieldHasUnit reads a quantity unit, a money currency or unit; a bare number or text field has none', () => {
  assert.equal(shapeFieldHasUnit({ kind: 'number', quantity: { unit: 'GB' } }), true);
  assert.equal(shapeFieldHasUnit({ kind: 'money', currency: '$' }), true);
  assert.equal(shapeFieldHasUnit({ kind: 'money', unit: 'a month' }), true);
  assert.equal(shapeFieldHasUnit({ kind: 'number', lt: 5 }), false);
  assert.equal(shapeFieldHasUnit({ kind: 'text', minChars: 1 }), false);
});
