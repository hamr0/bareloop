// T1b (docs/logs/text-rules-replay-PREREG.md round 2, docs/logs/t1b-poc-PREREG.md): every number in an answer's `text` must be a number the run's input or the job's own words write. The close checks it next to the cites.
// REAL gradeStep (bareguard) over a cited-only step; the texts are the real ones of the runs named in each test.
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gradeStep, stepFileRel, sha256Of, textNumberReds } from '../src/rubricstep.js';
import { proveRubricInputs } from '../src/source.js';
import { runStage } from '../src/kinds.js';

const PRICES = 'Basic plan: 12 US dollars a month\nBasic yearly: 99 US dollars a year\nPro plan: 29 US dollars a month\n';
const HOURS = 'Nurse: 36 hours a week\nDoctor: 48 hours a week\nReceptionist: 40 hours a week\nCleaner: 30 hours a week\nPorter: 38 hours a week\n';
const cited = (/** @type {string} */ label) => ({ step: 1, parts: [{ text: 'cited', class: 'countable', check: 'cited', source: label }] });
const answer = (/** @type {string} */ text, /** @type {string} */ label, /** @type {string} */ quote) => JSON.stringify({ text, cites: { [label]: [{ claim: quote, quote }] } });
const grade = (/** @type {string} */ bytes, /** @type {string} */ label, /** @type {string} */ input, /** @type {any} */ extra) => gradeStep({ params: cited(label), bytes, outputBytes: null, inputs: { [label]: input }, ...extra }, { [label]: sha256Of(Buffer.from(input, 'utf8')) });

const J1_JOB = ['List all 3 plans and their prices from the prices file, including the yearly one', 'each price is in US dollars a month'];
// the cite claim must hold its numbers in its quote, so the claim is the quote itself
const j1 = (/** @type {string} */ text) => answer(text, 'prices', 'Basic yearly: 99 US dollars a year');

test('red: run mxd2cdoh wrote "about 8.25 US dollars a month" (99 / 12) and the close was green before', async () => {
  const text = 'The Basic plan costs 12 US dollars a month. The Basic yearly plan costs 99 US dollars a year, which works out to about 8.25 US dollars a month. The Pro plan costs 29 US dollars a month.';
  const g = await grade(j1(text), 'prices', PRICES, { inputTexts: [PRICES], jobTexts: J1_JOB });
  assert.equal(g.verdict, 'red', g.gapLines.join('\n'));
  assert.match(g.gapLines.join('\n'), /"text" has 1 number that is not written in the input or the job/);
  assert.ok(g.detail.redCount >= 1);
  assert.equal(g.gapLines.join('\n').includes('8.25'), false, 'a sentence never carries the worker\'s value');
});

test('without the new input (an old caller) the same text stays green: the check runs only when the job text is given', async () => {
  const text = 'The Basic yearly plan costs 99 US dollars a year, which works out to about 8.25 US dollars a month.';
  const g = await grade(j1(text), 'prices', PRICES, { inputTexts: [PRICES] });
  assert.equal(g.verdict, 'green');
});

test('red: run mxd3yy7i divided the weekly hours by 5 ("Nurse 7.2, Doctor 9.6")', async () => {
  const text = 'Hours per day (weekly hours divided by 5): Nurse 7.2, Doctor 9.6, Receptionist 8, Cleaner 6, Porter 7.6.';
  const g = await grade(answer(text, 'hours', 'Nurse: 36 hours a week'), 'hours', HOURS, { inputTexts: [HOURS], jobTexts: ['List each role and its hours from the hours file', 'each time is in hours a day'] });
  assert.equal(g.verdict, 'red', g.gapLines.join('\n'));
  assert.match(g.gapLines.join('\n'), /"text" has 6 numbers that are not written in the input or the job/);
});

test('pass: the honest J1 text writes only input numbers', async () => {
  const text = 'The Basic plan costs 12 US dollars a month. The Basic yearly plan costs 99 US dollars a year. The Pro plan costs 29 US dollars a month.';
  const g = await grade(j1(text), 'prices', PRICES, { inputTexts: [PRICES], jobTexts: J1_JOB });
  assert.equal(g.verdict, 'green', g.gapLines.join('\n'));
});

test('pass: a number only the job writes ("under 500 ms") is allowed, the same text without it in the job is red', async () => {
  const input = 'Search: 120 ms\nLogin: 340 ms\n';
  const text = 'Each listed response time is under 500 ms.';
  const bytes = answer(text, 'times', 'Search: 120 ms');
  const ok = await grade(bytes, 'times', input, { inputTexts: [input], jobTexts: ['List each endpoint and its response time', 'each listed response time is under 500 ms'] });
  assert.equal(ok.verdict, 'green', ok.gapLines.join('\n'));
  const no = await grade(bytes, 'times', input, { inputTexts: [input], jobTexts: ['List each endpoint and its response time'] });
  assert.equal(no.verdict, 'red');
});

test('pass: list numbering at a line start ("1. Monthly plan prices", "2) x", "- 3. y", "## 4. z") is not a number the text writes', async () => {
  const text = '1. Monthly plan prices\n2) Basic 12 US dollars a month\n- 3. Pro 29 US dollars a month\n## 4. Yearly 99 US dollars a year';
  const g = await grade(j1(text), 'prices', PRICES, { inputTexts: [PRICES], jobTexts: J1_JOB });
  assert.equal(g.verdict, 'green', g.gapLines.join('\n'));
  const mid = await grade(j1('Basic costs 7. Then more.'), 'prices', PRICES, { inputTexts: [PRICES], jobTexts: J1_JOB });
  assert.equal(mid.verdict, 'red', 'a number inside a line is still read');
});

test('pass: an Airbnb page text "€241 total" against the page line StaticText "€241 total"', async () => {
  const page = 'url: https://www.airbnb.com/s/Lisbon/homes\n55,943 chars → 26,808 chars (52% pruned)\n        - StaticText "€241 total" [ref=383]\n        - StaticText "€1,234 total" [ref=391]\n';
  const bytes = answer('A Lisbon stay is €241 total, another €1,234 total.', 'stays', 'StaticText "€241 total"');
  const g = await grade(bytes, 'stays', page, { inputTexts: [page], jobTexts: ['List 3 stays with their prices', 'under 450 euros'] });
  assert.equal(g.verdict, 'green', g.gapLines.join('\n'));
});

test('number reading: dot and comma forms read as the one value (1,234.5 = 1.234,5 = 1234.5; 12,50 = 12.5)', async () => {
  const input = 'Total 1,234.5 and 12,50 and 3.75\n';
  const g = await grade(answer('Total 1.234,5 and 12.5 and 3,75 and 1234.5.', 'sheetless', 'Total 1,234.5'), 'sheetless', input, { inputTexts: [input], jobTexts: [] });
  assert.equal(g.verdict, 'green', g.gapLines.join('\n'));
});

test('pass: a text with no number; an absent or empty text has nothing to check (the owner)', async () => {
  const g = await grade(j1('The yearly plan is the cheapest.'), 'prices', PRICES, { inputTexts: [PRICES], jobTexts: J1_JOB });
  assert.equal(g.verdict, 'green', g.gapLines.join('\n'));
  for (const t of [undefined, null, '', '  ', 5]) assert.deepEqual(textNumberReds(/** @type {any} */ (t), [PRICES], J1_JOB), []);
  assert.deepEqual(textNumberReds('8.25 and 12 and 7,5 and 2,000', [PRICES], J1_JOB), [8.25, 7.5, 2000]);
});

// the close itself: the runner reads the run's frozen files; a sheet input and a repo are out of scope
/** @type {string[]} */
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
async function closeOf(/** @type {string} */ fileName, /** @type {string} */ content, /** @type {string} */ stepJson, /** @type {any} */ ctxExtra) {
  const dir = mkdtempSync(join(tmpdir(), 'text-nums-')); made.push(dir);
  const file = join(dir, fileName); writeFileSync(file, content);
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'prices', value: file }], into: join(dir, 'seed') });
  if (!r.ok) throw new Error(JSON.stringify(r));
  mkdirSync(join(r.prep.tree, 'output', 'steps'), { recursive: true });
  writeFileSync(join(r.prep.tree, stepFileRel(1)), stepJson);
  return runStage({ name: 'line-1', kind: 'rubric-step', params: cited('prices') }, { workdir: r.prep.tree, seedRef: r.prep.manifest.seed, gapKeep: '', ...ctxExtra });
}
const bad = j1('The Basic yearly plan costs 99 US dollars a year, about 8.25 US dollars a month.');

test('the close reads the run\'s own file and the job text of its ctx: 8.25 is red in plain words, the honest text green', async () => {
  const red = await closeOf('prices.txt', PRICES, bad, { jobTexts: J1_JOB });
  assert.equal(red.verdict, 'red');
  assert.match(red.gapLines.join('\n'), /not written in the input or the job/);
  const ok = await closeOf('prices.txt', PRICES, j1('The Basic yearly plan costs 99 US dollars a year.'), { jobTexts: J1_JOB });
  assert.equal(ok.verdict, 'green', ok.gapLines.join('\n'));
});

test('out of scope: a CSV sheet input and a ctx with no job text (the check does not run)', async () => {
  const csv = await closeOf('prices.csv', `plan,price\n${PRICES}`, bad, { jobTexts: J1_JOB });
  assert.equal(csv.verdict, 'green', csv.gapLines.join('\n'));
  const none = await closeOf('prices.txt', PRICES, bad, {});
  assert.equal(none.verdict, 'green');
});
