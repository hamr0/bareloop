// Per-item labels (poc/money-no-label, fix 2): a page that labels each item on its own line ("Basic plan:", "Pro plan:", "Team plan:") reads each plan's price by the money
// form on that item's quote, with no label signed (src/pagerules.js anchorless; src/checkblock.js label-less money link and no `anchor` key). A shared label ("From") or a lone
// labelled line is unchanged. Real applyPageRules, real dry read, real CheckBlock, real bareguard grading through runStage; only the page-word map (the AI's answer) is written here.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyPageRules } from '../src/pagerules.js';
import { dryReadMoney } from '../src/pagedry.js';
import { lookFactOf } from '../src/inputlook.js';
import { CheckBlock } from '../src/checkblock.js';
import { proveRubricInputs } from '../src/source.js';
import { runStage } from '../src/kinds.js';
import { stepFileRel } from '../src/rubricstep.js';

/** @type {string[]} */
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'per-item-')); made.push(d); return d; };
const fixture = (/** @type {string} */ n) => join(import.meta.dirname, 'fixtures', 'per-item-labels', n);

const jobOf = (/** @type {string} */ sign) => [{ n: 1, text: 'List the 3 plans with their prices', rules: [`each price is under ${sign}100`] }];
const JOB = jobOf('$');
const WORDS = ['Basic plan:', 'Pro plan:', 'Team plan:'];

/** the AI's page-word map -> the look fact -> the close's parts, through the real seams */
async function closeFor(/** @type {string} */ file, /** @type {string[]} */ words, /** @type {string} */ sign) {
  const text = readFileSync(fixture(file), 'utf8');
  const map = { facts: [{ name: 'price', from: 'rule 1', shape: 'money', words, currency: [sign], reading: { op: 'lt', value: 100 } }] };
  const kept = applyPageRules(text, map, jobOf(sign));
  const read = await dryReadMoney(text, kept.facts);
  const b = new CheckBlock({ texts: { Plans: text }, labels: ['Plans'], asks: false });
  b.fromJob(jobOf(sign));
  b.addLook(read.facts.map((k) => lookFactOf(k, 'Plans')), []);
  const close = b.reconcile();
  return { kept, read, b, close };
}

async function grade(/** @type {string} */ file, /** @type {any} */ close, /** @type {any[]} */ results) {
  const into = join(tmp(), 'seed');
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'Plans', value: fixture(file) }], into });
  assert.equal(r.ok, true);
  if (!r.ok) throw new Error('unreachable');
  mkdirSync(join(r.prep.tree, 'output', 'steps'), { recursive: true });
  writeFileSync(join(r.prep.tree, stepFileRel(1)), JSON.stringify({ results }));
  const parts = close.parts.filter((/** @type {any} */ p) => p.class === 'fact');
  return runStage({ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts } }, { workdir: r.prep.tree, seedRef: r.prep.manifest.seed, gapKeep: '' });
}

for (const [file, sign] of [['plans-usd.txt', '$'], ['plans-eur.txt', '€']]) {
  test(`per-item labels (${sign}): the price rule is a truth fact with no anchor; the right answer is green, wrong ones red`, async () => {
    const { kept, b, close } = await closeFor(file, WORDS, sign);
    assert.equal(kept.facts.length, 1, 'the price fact is signed, not dropped for no label');
    assert.deepEqual(kept.facts[0].words, [], 'no one label is signed');
    const fact = close.parts.flatMap((/** @type {any} */ p) => p.facts ?? []).find((/** @type {any} */ f) => f.name === 'price');
    assert.ok(fact, 'the close carries the price fact');
    assert.equal(Object.hasOwn(fact, 'anchor'), false, 'no anchor key');
    assert.deepEqual(fact.rule, { op: 'lt', value: 100 });
    assert.equal(b.rows.find((r) => r.kind === 'rule' && r.line === 1)?.state, 'built', 'the price rule is checked');
    const f = (/** @type {number} */ n) => `${sign}${n}`;
    const q = (/** @type {string} */ name, /** @type {number} */ n) => `${name}: ${f(n)} a month`;
    // the worker writes the plain number as the value and copies the item's own line as the quote
    const good = [['Basic plan', 12], ['Pro plan', 29], ['Team plan', 79]].map(([nm, n]) => ({ quote: q(String(nm), Number(n)), values: { price: String(n) } }));
    assert.equal((await grade(file, close, good)).verdict, 'green');
    const big = [good[0], good[1], { quote: q('Team plan', 129), values: { price: '129' } }];
    const over = await grade(file.replace('.txt', '-over.txt'), close, big); // the same plan priced at 129 on the page itself
    assert.equal(over.verdict, 'red', 'a value over the limit');
    assert.match(over.gapLines.join('\n'), /result 3, fact "price"/);
    const wrong = [good[0], { quote: good[1].quote, values: { price: '12' } }, good[2]];
    assert.equal((await grade(file, close, wrong)).verdict, 'red', 'the value of another plan');
    const nosign = [good[0], good[1], { quote: 'Team plan: 79 a month', values: { price: '79' } }];
    assert.equal((await grade(file, close, nosign)).verdict, 'red', 'a quote with no currency sign');
    const euros = [good[0], good[1], { quote: 'Team plan: 79 euros a month', values: { price: '79' } }];
    assert.equal((await grade(file, close, euros)).verdict, 'red', 'a quote with words for a currency the page does not write');
  });
}

test('unchanged: a label that repeats on every item ("From") keeps its anchor', () => {
  const text = 'Flights\n\nMadrid to Rome From €89 round trip\n\nMadrid to Rome From €120 round trip\n';
  const r = applyPageRules(text, { facts: [{ name: 'price', from: 'rule 1', shape: 'money', words: ['From'], currency: ['€'] }] }, JOB);
  assert.deepEqual(r.facts[0].words, ['From']);
});

test('unchanged: one labelled line keeps its label (today\'s behaviour)', () => {
  const text = readFileSync(fixture('plans-usd.txt'), 'utf8');
  const r = applyPageRules(text, { facts: [{ name: 'price', from: 'rule 1', shape: 'money', words: ['Basic plan:'], currency: ['$'] }] }, JOB);
  assert.deepEqual(r.facts[0].words, ['Basic plan:']);
});

// self-review 2026-12-02 (fix ledger 1 and 2): a label-less money fact is made ONLY by the per-item loop, which keeps the item labels (`itemLabels`) and only when every price on the page sits on an item line.
test('a label-less money fact from the look alone (no item labels) is Not checked, never a check that reads every amount on the page', async () => {
  const text = readFileSync(fixture('total-and-fees.txt'), 'utf8');
  const job = [{ n: 1, text: 'Give the flight price', rules: ['price is under $100'] }];
  const map = { facts: [{ name: 'price', from: 'rule 1', shape: 'money', words: [], currency: ['$'], reading: { op: 'lt', value: 100 } }] };
  const kept = applyPageRules(text, map, job);
  const read = await dryReadMoney(text, kept.facts);
  const b = new CheckBlock({ texts: { Page: text }, labels: ['Page'], asks: false });
  b.fromJob(job);
  b.addLook(read.facts.map((k) => lookFactOf(k, 'Page')), []);
  b.reconcile();
  assert.notEqual(b.rows.find((r) => r.kind === 'rule' && r.line === 1)?.state, 'built', 'the rule must not be checked by a fact that reads Baggage fee $30 as the price');
});

test('per-item labels: a price on a line with none of the labels stops the per-item reading (the label list stays as before)', () => {
  const text = readFileSync(fixture('plans-stray-amount.txt'), 'utf8');
  const map = { facts: [{ name: 'price', from: 'rule 1', shape: 'money', words: ['Basic plan:', 'Pro plan:', 'Team plan:'], currency: ['$'] }] };
  const kept = applyPageRules(text, map, JOB);
  assert.equal(kept.facts[0]?.itemLabels, undefined, 'no per-item reading: the $5000 line is not a plan');
  assert.ok(kept.facts[0]?.words.length > 0, 'a label stays signed');
});

test('per-item labels: the fact keeps the item labels, and a quote with no item label (a bare "$12 a month") is red', async () => {
  const { kept, close } = await closeFor('plans-usd.txt', WORDS, '$');
  assert.deepEqual(kept.facts[0].itemLabels, WORDS);
  const bare = [{ quote: '$12 a month', values: { price: '12' } }, { quote: 'Pro plan: $29 a month', values: { price: '29' } }, { quote: 'Team plan: $79 a month', values: { price: '79' } }];
  assert.equal((await grade('plans-usd.txt', close, bare)).verdict, 'red');
});
