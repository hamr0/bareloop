// hamr 2026-12-01: "if it's a number it's used, if it's a number with a sign it is used, no invention or adding". A result carries a sign only if the input wrote one there.
// Live defect: run mx515syg (session smx5150fapahj) signed refund_amount as money "$" though the input says "Refund amount: 24.50"; the worker then wrote "$24.50", a sign not on the input.
// The shape fixture is the REAL shape-map answer of that draft (tests/fixtures/shape-relation-target/shape-map.raw.json); only the line's third rule is changed, so refund_amount is a plain money field (not a requiredWhen target). $0, no provider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildShapes } from '../src/shapebuild.js';
import { applyPageRules } from '../src/pagerules.js';
import { createRubric } from 'bareguard';
import { shapeItemCheck } from '../src/shaperows.js';
import { CheckBlock } from '../src/checkblock.js';
import { sha256Of, gradeStep } from '../src/rubricstep.js';

const D = new URL('./fixtures/shape-relation-target/', import.meta.url);
const TEXT = readFileSync(new URL('orders.txt', D), 'utf8');
const RAW = JSON.parse(JSON.parse(readFileSync(new URL('shape-map.raw.json', D), 'utf8')).raw);
const NR = { max: 128, forbidden: ['.', ':', '[', ']'], reserved: null };
const LINES = [{ n: 1, text: 'List every order with its order id, order date, ship date, status and refund amount.', rules: ['the ship date is after the order date', 'no order is listed twice', 'the refund amount is under 100'] }];

/** the real answer with rule 3 now the refund field's own rule (a bound `lt: 100`), no requiredWhen relation */
function suggestion() {
  const s = structuredClone(RAW.shapes[0]);
  s.relations = s.relations.filter((/** @type {any} */ r) => r.kind !== 'requiredWhen');
  s.fields.find((/** @type {any} */ f) => f.name === 'refund_amount').bounds.lt = 100;
  return s;
}
const refund = (/** @type {string} */ text) => buildShapes({ lines: LINES, labels: ['Orders'], suggestions: [suggestion()], nameRules: NR, texts: { Orders: text } }).built[1].fields.find((f) => f.name === 'refund_amount');

test('shape: the input has no "$" -> refund_amount is a NUMBER read from text, never a "$" money field; bareguard grades "24.50" green', () => {
  const f = /** @type {any} */ (refund(TEXT));
  assert.equal(f.kind, 'number');
  assert.deepEqual(f.bounds, { lt: 100, fromText: true });
  const check = shapeItemCheck({ fields: [{ name: 'refund_amount', spec: { kind: f.kind, ...f.bounds } }] }, 'c');
  assert.doesNotThrow(() => createRubric({ schema: 1, goal: 'g', inputs: [], checkpoints: { c: { gating: false, checks: [check] } } }));
});

test('shape: the input DOES write "$24.50" -> refund_amount signs money with "$"', () => {
  const f = /** @type {any} */ (refund(TEXT.replace('24.50', '$24.50').replace('18.00', '$18.00')));
  assert.equal(f.kind, 'money');
  assert.equal(f.bounds.currency, '$');
});

const PAGE = (/** @type {string} */ a) => `Order list\nRefund amount: ${a}\nRefund amount: ${a}\n`;
const MAP = { facts: [{ name: 'refund', from: 'line 1 rule 1', shape: 'money', words: ['Refund amount'], currency: ['$'] }] };
const JOB = [{ n: 1, text: 'List the orders', rules: ['the refund is under 100'] }];

test('truth: a money fact whose sign is not on the page (bare "24.50") becomes a number fact on the same label', () => {
  const r = applyPageRules(PAGE('24.50'), MAP, JOB);
  assert.deepEqual(r.facts.map((f) => [f.name, f.shape, f.words, f.currency, f.unit]), [['refund', 'number', ['Refund amount:'], undefined, undefined]]);
});

test('truth: a page that writes "$24.50" keeps money "$"', () => {
  const r = applyPageRules(PAGE('$24.50'), MAP, JOB);
  assert.deepEqual(r.facts.map((f) => [f.shape, f.currency]), [['money', ['$']]]);
});

test('truth: a sign the AI did not list ("$24.50" on the page, no currency given) is NOT turned into a number fact', () => {
  const r = applyPageRules(PAGE('$24.50'), { facts: [{ ...MAP.facts[0], currency: undefined }] }, JOB);
  assert.deepEqual(r.facts, []);
});

test('shape: REAL bareguard grade of the signed close: "24.50" is green, a non-number is red', async () => {
  const b = new CheckBlock({ texts: { Orders: TEXT }, labels: ['Orders'], asks: false, split: true });
  b.fromJob(LINES); b.setGuards(['changed-from-seed'], ['output/']); b.reconcile();
  b.setShape(buildShapes({ lines: LINES, labels: ['Orders'], suggestions: [suggestion()], nameRules: NR, texts: { Orders: TEXT } }));
  b.reconcile();
  const st = b.closeView().stages[0];
  const grade = async (/** @type {string} */ amount) => {
    const item = (/** @type {string} */ id, /** @type {any} */ extra = {}) => ({ order_id: id, order_date: '2026-11-02', ship_date: '2026-11-04', ...extra });
    const bytes = JSON.stringify({ text: 'x', cites: { Orders: [{ claim: 'Order A-101 is paid', quote: 'Order A-101 for Lena Park was placed on 2026-11-02 and shipped on 2026-11-04. Status: paid.' }] }, results: [item('A-102', { refund_amount: amount })] });
    return [...(await gradeStep({ params: st.params, bytes, outputBytes: bytes, inputs: { Orders: TEXT } }, { Orders: sha256Of(TEXT) })).gapLines].join('\n');
  };
  assert.doesNotMatch(await grade('24.50'), /refund/);
  assert.match(await grade('about twenty'), /refund/);
});

// hamr 2026-12-01 ruling: a currency the person's OWN ~ rule writes is never dropped as not on the input and the field/fact is never turned into a number; on an input without it the run goes red honestly.
const EUR_JOB = [{ n: 1, text: 'List the orders', rules: ['the refund is under 100 €'] }];
const EUR_MAP = { facts: [{ name: 'refund', from: 'line 1 rule 1', shape: 'money', words: ['Refund amount'], currency: ['€'] }] };

test('truth: the rule writes "€", the page only "$" -> the fact stays money "€" (not dropped, not a number fact)', () => {
  const r = applyPageRules(PAGE('$24.50'), EUR_MAP, EUR_JOB);
  assert.deepEqual(r.facts.map((f) => [f.shape, f.currency]), [['money', ['€']]]);
});

test('truth: the rule does NOT write "€" -> the same page still drops it (no number fact either, the page writes a "$")', () => {
  const r = applyPageRules(PAGE('$24.50'), EUR_MAP, JOB);
  assert.deepEqual(r.facts, []);
});

test('truth: a page that writes the amount with a WORD after it ("43 US dollars") is never read as a plain number', () => {
  const r = applyPageRules('Refund amount: 43 US dollars\nRefund amount: 43 US dollars\n', EUR_MAP, JOB);
  assert.deepEqual(r.facts, []);
});

test('shape: the person\'s rule writes "€", the input has none -> refund_amount stays money "€"', () => {
  const lines = [{ ...LINES[0], rules: [LINES[0].rules[0], LINES[0].rules[1], 'the refund amount is under 100 €'] }];
  const s = suggestion();
  s.fields.find((/** @type {any} */ f) => f.name === 'refund_amount').bounds.currency = '€';
  const f = /** @type {any} */ (buildShapes({ lines, labels: ['Orders'], suggestions: [s], nameRules: NR, texts: { Orders: TEXT } }).built[1].fields.find((/** @type {any} */ x) => x.name === 'refund_amount'));
  assert.equal(f.kind, 'money');
  assert.equal(f.bounds.currency, '€');
});
