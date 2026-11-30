// B9 part 1 (2026-11-30 cleanup, ruling A): ONE `norm` (src/pickrecord.js): lower case, white space made one space, trimmed; `null` and
// `undefined` read as empty text. Two copies (checkpick, pickrecord) read `null` as the word "null", so `sameWords(null, 'null')` was true and
// pickrecord could match a missing rule text to a rule that said "null".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { norm, sameWords } from '../src/pickrecord.js';
import { sameRuleWords } from '../src/checkpick.js';

/** the four old spellings, kept as oracles */
const OLD = {
  checkblock: (/** @type {unknown} */ t) => String(t ?? '').toLowerCase().replace(/\s+/g, ' ').trim(),
  sheetfind: (/** @type {unknown} */ h) => String(h ?? '').trim().replace(/\s+/g, ' ').toLowerCase(),
  checkpick: (/** @type {unknown} */ t) => String(t).toLowerCase().replace(/\s+/g, ' ').trim(),
};
const STRINGS = ['', ' ', 'Hello  World', '  A\tB\nC  ', 'ÄÖÜ  Straße', 'İstanbul', 'null', 'undefined', 'x y', ' Total ', 'MiXeD   Case', 'a.b, c;'];

test('B9 norm equals the checkblock, sheetfind and old checkpick spellings for every string', () => {
  for (const s of STRINGS) {
    assert.equal(norm(s), OLD.checkblock(s), JSON.stringify(s));
    assert.equal(norm(s), OLD.sheetfind(s), JSON.stringify(s));
    assert.equal(norm(s), OLD.checkpick(s), JSON.stringify(s));
  }
  for (const v of [0, 12, true, false, ['a', 'B']]) assert.equal(norm(v), OLD.checkblock(v));
});

test('B9 norm(null) and norm(undefined) are empty text, not the word "null" (it was, in checkpick and pickrecord)', () => {
  assert.equal(norm(null), '');
  assert.equal(norm(undefined), '');
  assert.equal(OLD.checkpick(null), 'null');
  assert.equal(sameWords(null, 'null'), false);
  assert.equal(sameWords(null, undefined), true);
  assert.equal(sameRuleWords(null, 'null'), false);
});

test('B9 guard: the text-compare `norm` is defined once, in src/pickrecord.js (another `norm` in shapebuild.js strips leading zeros of a time: a different job)', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (/\.m?js$/.test(p)) out.push(p); } return out; };
  const defs = walk(join(root, 'src')).filter((f) => /^(export\s+)?(const|function)\s+norm\b[^\n]*replace\(\/\\s\+\/g/m.test(readFileSync(f, 'utf8'))).map((f) => relative(root, f));
  assert.deepEqual(defs, ['src/pickrecord.js']);
});

test('B9 matchRecord: a stored pick whose rule text is "null" no longer matches a guardrail whose text is null (it matched before)', async () => {
  const { matchRecord } = await import('../src/pickrecord.js');
  const lines = [{ n: 1, text: 'first line' }];
  /** @param {any} ruleText @param {any} text @param {number} occurrence */
  const kept = (ruleText, text, occurrence) => matchRecord([{ lineWords: 'first line', occurrence, ruleText, check: null, own: false, left: false }], lines, [{ line: 1, rule: 1, text }]).kept.length;
  const occ = [0, 1].find((o) => kept('x', 'x', o) === 1);
  assert.notEqual(occ, undefined, 'control: an ordinary stored pick is kept');
  assert.equal(kept('null', null, /** @type {number} */ (occ)), 0);
  assert.equal(kept('null', 'null', /** @type {number} */ (occ)), 1, 'a rule that really says null still matches itself');
});
