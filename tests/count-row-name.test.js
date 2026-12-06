// A Not checked `$count` row is named in the card's words (`result count at least 1 item`), never `count "$count"` (fwdloop M23 am2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ruleNotCheckedItems, listRowName } from '../src/rubricstep.js';
import { planFromSpec } from '../src/panel/jobplan.js';

const reason = 'a result count needs a fact to count; this line has none';
const jobLines = [{ n: 1, text: 'Write 3 sections, each under 600 words', rule: 'under 600 words', rules: ['under 600 words'] }];
const closeDecl = { list: [{ line: 1, key: 'L1.$count', kind: 'count', by: 'default', from: 'default', state: 'not-checked', reason }], stages: [] };

test('the Not checked list names a count row as the card does (from the draft log words)', () => {
  const [i] = ruleNotCheckedItems(closeDecl, jobLines, [{ key: 'L1.$count', words: ['result count at least 1 item'] }]);
  assert.equal(i.text, `line 1: result count at least 1 item — ${reason}`);
});

test('listRowName without a line text keeps the key-tail form; other kinds unchanged', () => {
  assert.equal(listRowName('count', 'L1.$count', []), 'count "$count"');
  assert.equal(listRowName('phrase', 'L1.phrase.### fixed', []), 'phrase "### fixed"');
});

test('the Job tab names it the same way', () => {
  const plan = planFromSpec({ jobLines, closeDecl, inputs: [] }, [{ key: 'L1.$count', words: ['result count at least 1 item'] }]);
  const all = JSON.stringify(plan);
  assert.match(all, /result count at least 1 item/);
  assert.doesNotMatch(all, /count \\"\$count\\"/);
});

// M23 am2 (one way only): the `$count` row is created WITH its words; the name comes from them, never a recompute from the line text.
import { CheckBlock } from '../src/checkblock.js';
import { ledgerRecord } from '../src/checklist.js';

test('the block creates the count row with its card words, and the draft-log record carries them', () => {
  const b = new CheckBlock({});
  b.fromJob([{ n: 1, text: 'List the top 3 results', rules: [] }]);
  const row = b.rows.find((r) => r.key === 'L1.$count');
  assert.deepEqual(row.words, ['result count at least 1 item']);
  assert.deepEqual(ledgerRecord(b.rows).find((r) => r.key === 'L1.$count').words, ['result count at least 1 item']);
});

test('listRowName names a count row from its words alone (no line text)', () => {
  assert.equal(listRowName('count', 'L1.$count', ['result count at least 1 item']), 'result count at least 1 item');
});

test('the Not checked list reads the count row from the draft log words', () => {
  const ledger = [{ key: 'L1.$count', rowKind: 'count', words: ['result count at least 1 item'], state: 'not-checked' }];
  const [i] = ruleNotCheckedItems(closeDecl, jobLines, ledger);
  assert.equal(i.text, `line 1: result count at least 1 item — ${reason}`);
});

// the Audit's Checks fold: server.js auditChecksFor -> planFromSpec(spec, readDraftLedger(dir)) -> auditChecksOf; the Not checked row carries the card's words
import { auditChecksOf } from '../src/panel/jobplan.js';
test('the Audit fold names the Not checked count row in the card words', () => {
  const plan = planFromSpec({ jobLines, closeDecl, inputs: [] }, [{ key: 'L1.$count', words: ['result count at least 1 item'] }], { signed: true });
  const a = auditChecksOf(plan, [], null, null, false, { results: new Map(), unclaimed: new Map() });
  const text = JSON.stringify([...a.notChecked, ...a.lines.flatMap((l) => l.notChecked)]);
  assert.match(text, /result count at least 1 item/);
  assert.doesNotMatch(text, /count \\"\$count\\"/);
});
