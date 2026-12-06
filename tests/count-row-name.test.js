// A Not checked `$count` row is named in the card's words (`result count at least 1 item`), never `count "$count"` (fwdloop M23 am2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleNotCheckedItems, listRowName } from '../src/rubricstep.js';
import { planFromSpec } from '../src/panel/jobplan.js';

const reason = 'a result count needs a fact to count; this line has none';
const jobLines = [{ n: 1, text: 'Write 3 sections, each under 600 words', rule: 'under 600 words', rules: ['under 600 words'] }];
const closeDecl = { list: [{ line: 1, key: 'L1.$count', kind: 'count', by: 'default', from: 'default', state: 'not-checked', reason }], stages: [] };

test('the Not checked list names a count row as the card does', () => {
  const [i] = ruleNotCheckedItems(closeDecl, jobLines, null);
  assert.equal(i.text, `line 1: result count at least 1 item — ${reason}`);
});

test('listRowName without a line text keeps the key-tail form; other kinds unchanged', () => {
  assert.equal(listRowName('count', 'L1.$count', []), 'count "$count"');
  assert.equal(listRowName('phrase', 'L1.phrase.### fixed', []), 'phrase "### fixed"');
});

test('the Job tab names it the same way', () => {
  const plan = planFromSpec({ jobLines, closeDecl, inputs: [] });
  const all = JSON.stringify(plan);
  assert.match(all, /result count at least 1 item/);
  assert.doesNotMatch(all, /count \\"\$count\\"/);
});
