// fwdloop v0.42.0 am9d (copy, hamr 2026-12-03): "under / fewer than / below / less than N words" is at most N-1, "more than / over N words" is at least N+1;
// "at most / no more than / up to / at least / no fewer than N" stay N. Both paths end the same: code's own reader (countCheck) and the AI suggestion's keep-or-drop. $0.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { countCheck, keepOrDrop, rowsFromAnswer, SUGGEST_SYSTEM, wordBoundNumbers } from '../src/checkpick.js';

const WORDS = [
  ['under', 'maxWords', 79], ['fewer than', 'maxWords', 79], ['below', 'maxWords', 79], ['less than', 'maxWords', 79],
  ['more than', 'minWords', 81], ['over', 'minWords', 81], ['above', 'minWords', 81], ['longer than', 'minWords', 81], ['no longer than', 'maxWords', 80], ['not longer than', 'maxWords', 80],
  ['shorter than', 'maxWords', 79], ['no shorter than', 'minWords', 80], ['not shorter than', 'minWords', 80], ['not above', 'maxWords', 80],
  ['at most', 'maxWords', 80], ['no more than', 'maxWords', 80], ['up to', 'maxWords', 80], ['at least', 'minWords', 80], ['no fewer than', 'minWords', 80],
];

for (const [word, rule, value] of WORDS) {
  test(`"${word} 80 words" reads ${rule} ${value}, and keep-or-drop takes that number`, () => {
    const text = `${word} 80 words`;
    assert.deepEqual(countCheck(text), { rule, value });
    assert.deepEqual(keepOrDrop(text, { rule, value }), { kept: true, check: { rule, value } });
  });
}

test('keep-or-drop takes N-1 / N+1 for the strict words (and not N), nothing else', () => {
  assert.equal(keepOrDrop('at most 80 words', { rule: 'maxWords', value: 79 }).kept, false);
  assert.equal(keepOrDrop('at least 80 words', { rule: 'minWords', value: 81 }).kept, false);
  assert.equal(keepOrDrop('under 80 words', { rule: 'minWords', value: 81 }).kept, false, 'under gives no N+1');
  assert.equal(keepOrDrop('more than 80 words', { rule: 'maxWords', value: 79 }).kept, false, 'more than gives no N-1');
  assert.equal(keepOrDrop('under 80 words', { rule: 'maxWords', value: 78 }).kept, false);
  assert.equal(keepOrDrop('under 80 words', { rule: 'maxWords', value: 80 }).kept, false, "the rule's own edge is not a bound it allows");
  assert.equal(keepOrDrop('over 80 words', { rule: 'minWords', value: 80 }).kept, false);
});

test('the suggestion prompt says the same reading', () => {
  assert.match(SUGGEST_SYSTEM, /under \/ fewer than \/ below \/ less than N words': use maxWords N-1/);
  assert.match(SUGGEST_SYSTEM, /more than \/ over N words': use minWords N\+1/);
});

// fwd repro: the direction comes from the phrase right in front of the words number, never from another "more than" / "over" elsewhere in the line.
for (const [text, rule, value] of [
  ['under 100 words, with more than 3 sources', 'maxWords', 99],
  ['no more than 100 words, over 3 sources', 'maxWords', 100],
  ['not under 100 words', 'minWords', 100],
  ['not fewer than 100 words', 'minWords', 100],
  ['not less than 100 words', 'minWords', 100],
  ['at least 3 sources and under 100 words', 'maxWords', 99],
  ['more than 100 words', 'minWords', 101],
  ['under 100 words', 'maxWords', 99],
]) {
  test(`"${text}" reads ${rule} ${value}`, () => {
    assert.deepEqual(countCheck(text), { rule, value });
  });
}

// a suggestion's DIRECTION is read by the one reader (wordsCheck) the rule's own check uses, never by its number alone: 'under 100 words' + minWords 100 is a wrong-way check that used to be kept.
for (const [text, rule, value, kept] of [
  ['under 100 words', 'minWords', 100, false],
  ['under 100 words', 'maxWords', 99, true],
  ['not under 100 words', 'maxWords', 100, false],
  ['not under 100 words', 'minWords', 100, true],
  ['under 100 words, with more than 3 sources', 'minWords', 100, false],
  ['under 100 words, with more than 3 sources', 'maxWords', 99, true],
  ['more than 100 words', 'minWords', 101, true],
  ['more than 100 words', 'maxWords', 100, false],
]) {
  test(`keep-or-drop on "${text}" with ${rule} ${value} is ${kept ? 'kept' : 'dropped'}`, () => {
    assert.equal(keepOrDrop(text, { rule, value }).kept, kept);
  });
}

test('a wrong-way suggestion is dropped with a reason that says which way the guardrail asks', () => {
  const r = /** @type {any} */ (keepOrDrop('under 100 words', { rule: 'minWords', value: 100 }));
  assert.equal(r.kept, false);
  assert.match(r.why, /wrong way/);
  assert.match(r.why, /at most 99 words/);
});

// "no less than N words" and "N words or more / above / over" read as at least N
for (const text of ['no less than 100 words', '100 words or more', '100 words or above', '100 words or over']) {
  test(`"${text}" reads minWords 100`, () => {
    assert.deepEqual(countCheck(text), { rule: 'minWords', value: 100 });
    assert.equal(keepOrDrop(text, { rule: 'minWords', value: 100 }).kept, true);
  });
}

// the words-direction table reads a phrase AFTER the number too ("500 words minimum"), only when it ends its clause
const AFTER_CASES = [
  ['500 words minimum', [], [500], { rule: 'minWords', value: 500 }],
  ['500 words at least', [], [500], { rule: 'minWords', value: 500 }],
  ['Write 500 words minimum.', [], [500], { rule: 'minWords', value: 500 }],
  ['500 words min', [], [500], { rule: 'minWords', value: 500 }],
  ['1,000 words minimum', [], [1000], { rule: 'minWords', value: 1000 }],
  ['under 100 words or more concise', [99], [], { rule: 'maxWords', value: 99 }],
  ['under 1,000 words or more concise', [999], [], { rule: 'maxWords', value: 999 }],
  ['100 words or more sources', [100], [], { rule: 'maxWords', value: 100 }],
  ['at most 3 bullets, 100 words minimum', [], [100], null],
];
for (const [text, max, min, count] of AFTER_CASES) {
  test(`"${text}" reads max ${JSON.stringify(max)}, min ${JSON.stringify(min)}`, () => {
    assert.deepEqual(wordBoundNumbers('maxWords', text), max);
    assert.deepEqual(wordBoundNumbers('minWords', text), min);
    assert.deepEqual(countCheck(text), count);
  });
}

// ---- punctuation between the direction phrase and "N words" (self-review 2026-12-05) ----------------------------------------------------------------------
for (const [text, rule] of [
  ['minimum: 100 words', 'minWords'], ['100 words, minimum', 'minWords'], ['100 words (minimum)', 'minWords'], ['100 words - minimum', 'minWords'], ['100 words; minimum', 'minWords'],
  ['max: 100 words', 'maxWords'], ['Takes 5 min. 100 words max', 'maxWords'], ['Keep it min. 100 words max', 'maxWords'], ['100 words (max)', 'maxWords'], ['100 words, maximum', 'maxWords'], ['No minimum. 100 words max', 'maxWords'],
]) {
  test(`"${text}" reads ${rule} 100`, () => assert.deepEqual(countCheck(text), { rule, value: 100 }));
}
test('Min. 100 words reads no direction', () => assert.deepEqual(countCheck('Min. 100 words'), { rule: 'maxWords', value: 100 }));
for (const text of ['100 words, at least 3 sources', '100 words; minimum 3 bullets']) {
  test(`"${text}": the minimum is about the other count, not the words number`, () => assert.notEqual(countCheck(text)?.rule, 'minWords'));
}

test('"80 words or longer" reads minWords 80 (the after side, like "or more")', () => {
  assert.deepEqual(countCheck('80 words or longer'), { rule: 'minWords', value: 80 });
  assert.deepEqual(keepOrDrop('80 words or longer', { rule: 'minWords', value: 80 }), { kept: true, check: { rule: 'minWords', value: 80 } });
});

// hamr ruling 2026-12-06: "not longer than / no longer than N" say at most N. The number was N by the default anyway; what only the table changes is that code READ a direction (said), so an AI pick the other way is kept beside it as aiOther.
for (const phrase of ['not longer than', 'no longer than']) {
  test(`"${phrase} 100 words" reads maxWords 100 from the table: an AI minWords pick is kept as aiOther`, () => {
    const text = `${phrase} 100 words`;
    assert.deepEqual(countCheck(text), { rule: 'maxWords', value: 100 });
    const [row] = rowsFromAnswer([{ line: 1, rule: 1, text }], { checks: [{ line: 1, guardrail: 1, rule: 'minWords', value: 100 }] });
    assert.deepEqual(row.check, { rule: 'maxWords', value: 100 });
    assert.deepEqual(row.aiOther, { rule: 'minWords', value: 100 });
  });
}
