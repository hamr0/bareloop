// A Not-checked row says ONE reason (spec .claude/scratch/spec-why-one-reason.md, hamr 2026-12-02 "go").
// LIVE panel sessions smx61zusocao9 (new-shape3, run mx61wqtq) and smx61j1dtirut (new-shape2): a row's "why" was every reading note of the fact glued together,
// ending in '"X" would read the same value as "X"'. The real page-map replies are tests/fixtures/why-one-reason/ and tests/fixtures/shape-many-rules/ (the same prices page). $0, no provider.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CheckBlock } from '../src/checkblock.js';
import { parseMapAnswer } from '../src/pagemap.js';
import { applyPageRules } from '../src/pagerules.js';
import * as RW from '../src/refusalwords.js';
const { dropRows, dropLine, dropSentence, isReadNote } = RW;

const TEXT = readFileSync(new URL('./fixtures/shape-many-rules/prices.txt', import.meta.url), 'utf8');
const RAW3 = JSON.parse(readFileSync(new URL('./fixtures/shape-many-rules/page-map.raw.json', import.meta.url), 'utf8')).raw;
const RAW2 = JSON.parse(readFileSync(new URL('./fixtures/why-one-reason/page-map-new-shape2.raw.json', import.meta.url), 'utf8')).raw;
const LINES = [{ n: 1, text: 'List each plan with its monthly price.', rules: ['each price is in US dollars', 'each price is under 100 US dollars'] }];
const rulesOf = (/** @type {any} */ l) => l.rules;

function look(/** @type {string} */ raw) {
  const kept = applyPageRules(TEXT, /** @type {any} */ (parseMapAnswer(raw)).mapping, LINES);
  const b = new CheckBlock({ texts: { prices: TEXT }, labels: ['prices'], asks: false, split: true });
  b.fromJob(LINES); b.setGuards(['changed-from-seed'], ['output/']); b.addLook(kept.facts, kept.dropped); b.reconcile();
  return { kept, b };
}
const whys = (/** @type {CheckBlock} */ b) => b.rows.flatMap((r) => [r.lookWhy, r.can?.ok === false ? r.can.why : undefined]).filter((x) => typeof x === 'string');

test('REAL smx61zusocao9: two facts with ONE name - the later one is the one dropped, its row (~1) says it was listed twice, in one sentence', () => {
  const { kept, b } = look(RAW3);
  const s1 = kept.dropped.filter((d) => d.reason !== 'reads-no-amount' && d.reason !== 'r1');
  assert.equal(s1.length, 1);
  assert.equal(s1[0].rule, 1, 'the dropped fact is the one tied to ~1, not the kept one found again by name');
  const rule1 = b.rows.find((r) => r.key === 'L1.~1');
  assert.equal(rule1?.lookWhy, '"US dollar price under 100" was listed twice; it is checked once.');
  for (const r of b.rows.filter((x) => x.kind === 'fact')) assert.equal(r.lookWhy, undefined, `no word note is the reason of ${r.key}`);
});

test('REAL smx61zusocao9: the word notes are NOT the reason; they stay as reading notes (a row of their own, never a Not-checked reason)', () => {
  const { kept } = look(RAW3);
  const rows = dropRows(kept.dropped);
  const whole = rows.filter((r) => r.full);
  assert.ok(whole.every((r) => r.sentences.length === 1), 'a whole-fact row carries its ONE reason');
  const notes = rows.filter((r) => !r.full).flatMap((r) => r.sentences);
  assert.ok(notes.some((s) => s.includes('"a month"')), 'the word notes are still said, as notes');
  assert.equal(notes.some((s) => s.includes('"Pro plan:"')), false, 'per-item labels (Basic/Pro/Team plan) are no longer dropped as "does not show the same values": the fact is signed with no label (tests/per-item-labels.test.js)');
  for (const r of rows.filter((x) => !x.full)) assert.equal(isReadNote(dropLine(r, LINES, rulesOf), []), true, 'a note line is a read note');
  for (const r of whole) assert.equal(/does not show the same|never shows an amount/.test(dropLine(r, LINES, rulesOf)), false, 'a Not-checked line carries no word note');
});

test('REAL smx61j1dtirut: ~1 says ONE reason (the whole-fact drop), none of the word notes', () => {
  const { kept, b } = look(RAW2);
  const s1 = kept.dropped.find((d) => d.reason === 's1');
  const rule1 = b.rows.find((r) => r.key === 'L1.~1');
  assert.equal(rule1?.lookWhy, dropSentence(/** @type {any} */ (s1)));
  assert.equal(/does not show the same|never shows an amount/.test(String(rule1?.lookWhy)), false);
});

test('no reason anywhere says a name would read the same value as itself', () => {
  for (const raw of [RAW3, RAW2]) {
    const { kept, b } = look(raw);
    for (const d of kept.dropped) if (d.reason === 's1') assert.notEqual(d.other, d.fact);
    for (const w of [...whys(b), ...dropRows(kept.dropped).flatMap((r) => r.sentences)]) {
      const m = /^"([^"]+)" would read the same value as "([^"]+)"/.exec(w);
      if (m) assert.notEqual(m[1], m[2], w);
    }
  }
});

test('lookWhyOf is the one owner of a look reason', () => {
  const { kept } = look(RAW3);
  const whole = dropRows(kept.dropped).find((r) => r.full);
  assert.equal(RW.lookWhyOf(/** @type {any} */ (whole)), '"US dollar price under 100" was listed twice; it is checked once.');
});

test('GUARD: no file but src/refusalwords.js joins drop sentences into a reason', () => {
  const dir = new URL('../src/', import.meta.url);
  const hits = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.js') && n !== 'refusalwords.js')) {
    if (/sentences\.join/.test(readFileSync(new URL(f, dir), 'utf8'))) hits.push(f);
  }
  assert.deepEqual(hits, []);
});
