// One owner per job (2026-11-30 cleanup, section A): a helper that once had several byte-identical copies is defined ONCE, in its owner. Each test greps `src/` for definitions of the
// helper and fails when a second one appears. Same style as tests/runread-guard.test.js: a walk of src, an exact list of where a definition may live.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js') || p.endsWith('.mjs')) out.push(p); } return out; };
const SRC = walk(join(ROOT, 'src')).map((f) => ({ rel: relative(ROOT, f), lines: readFileSync(f, 'utf8').split('\n') }));
/** the files (with a line count) whose code lines (not comments) match `re` @param {RegExp} re @returns {Record<string, number>} */
function definers(re) {
  /** @type {Record<string, number>} */ const out = {};
  for (const { rel, lines } of SRC) {
    const n = lines.filter((l) => { const t = l.trim(); return !t.startsWith('//') && !t.startsWith('*') && !t.startsWith('/*') && re.test(l); }).length;
    if (n) out[rel] = n;
  }
  return out;
}

test('A1 rubricStagesOf is defined once, in src/runread.js', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?function rubricStagesOf\b|\brubricStagesOf\s*=\s*(\(|function)/), { 'src/runread.js': 1 });
});

test('A2 NO_HOOKS is defined once, in src/worktree.js (a leaf: the learn.js import closure may not reach a provider), and frozen', async () => {
  assert.deepEqual(definers(/^\s*(export\s+)?const NO_HOOKS\b/), { 'src/worktree.js': 1 });
  const { NO_HOOKS } = await import('../src/worktree.js');
  assert.ok(Object.isFrozen(NO_HOOKS));
  assert.deepEqual([...NO_HOOKS], ['-c', 'core.hooksPath=/dev/null/bareloop-no-hooks']);
});

test('A3 scrubRed is defined once, in src/authorflow.js (authorjob.js imports it)', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?(const|function) scrubRed\b/), { 'src/authorflow.js': 1 });
});

test('A4 sortedJson is defined once, in src/sheetclaims.js (rubricstep.js imports it)', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?(const|function) sortedJson\b/), { 'src/sheetclaims.js': 1 });
});

test('A5 the regex escape is a named function once, escapeRe in src/refusalwords.js, and the three files the spec names carry no inline copy', () => {
  // other files spell the same replace inline (authorscout, declaredclose, job, legs, panel/server, replay, shapebuild, sheetlook, ...): not in the spec's A5 list, reported, left as they are
  const ESCAPE_REPLACE = /\.replace\(\/\[\.\*\+\?\^\$\{\}\(\)\|\[\\\]\\\\\]\/g/;
  assert.deepEqual(definers(/^\s*(export\s+)?(const|function) escapeRe\b/), { 'src/refusalwords.js': 1 });
  const inline = definers(ESCAPE_REPLACE);
  assert.equal(inline['src/refusalwords.js'], 1);
  assert.equal(inline['src/factwords.js'], undefined);
  assert.equal(inline['src/checkblock.js'], undefined);
  assert.equal(definers(/\bconst esc = /)['src/refusalwords.js'], undefined);
  assert.equal(definers(/\bconst esc = /)['src/checkblock.js'], undefined);
});

test('A6 isDir is defined once, in src/bridges.js (bundle.js imports it)', () => {
  // src/bundleref.js carries a third copy that is not in the spec's A6 list (found by this guard): reported, left as it is
  assert.deepEqual(definers(/^\s*(export\s+)?(function isDir\b|const isDir = \()/), { 'src/bridges.js': 1, 'src/bundleref.js': 1 });
});

test('A7 defaultLoop is defined in src/pagemap.js, plus src/authorscout.js whose Loop carries a `policy` field (a different shape, on purpose)', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?(const|function) defaultLoop\b/), { 'src/pagemap.js': 1, 'src/authorscout.js': 1 });
});

test('A8 the plain `red(code, path, detail)` recorder is makeRed in src/validate.js: no closure of that body is spelled again', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?const makeRed\b/), { 'src/validate.js': 1 });
  // the body of the plain shape; the two `extra`-spread closures (authoring.js, declaredclose.js) differ (they always carry a `detail` key) and stay, see the CHANGELOG
  assert.deepEqual(definers(/reds\.push\(detail \? \{ code, path, detail \} : \{ code, path \}\)/), { 'src/validate.js': 1 });
});

test('A9 the panel JSON reply is sendJson in src/panel/http.js; the route files and server.js write no JSON header of their own, bar the bodiless HEAD variant', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?function sendJson\b/), { 'src/panel/http.js': 1 });
  // server.js keeps ONE spelling of the header: the HEAD answer (same headers, no body), which is not a copy of the reply
  assert.deepEqual(definers(/'content-type': 'application\/json; charset=utf-8'/), { 'src/panel/http.js': 1, 'src/panel/server.js': 1 });
});

test('A10 a model call is booked once, by bookCall in src/text.js: no look-style asker spells the `label: ..., ...priceOf(r)` record or its scrubRaw of the answer itself', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?function bookCall\b/), { 'src/text.js': 1 });
  // the booking half: the priced record pushed onto `calls` and the raw scrubbed in the same closure
  // three other recorders book a call too and are NOT the same job (not in the spec's six): src/ask.js `add` (keeps a failure `reason`, no onCall), src/authorscout.js (two recorders: one tells the shell, one omits an empty raw)
  assert.deepEqual(definers(/const call = \{ label[^}]*\.\.\.priceOf\(r\) \}/), { 'src/text.js': 1, 'src/ask.js': 1, 'src/authorscout.js': 2 });
  for (const f of ['destpoint', 'noteask', 'reviewpick', 'pagemap', 'shapelook', 'sheetlook']) assert.match(readFileSync(join(ROOT, 'src', `${f}.js`), 'utf8'), /bookCall\(\{ label: [A-Z_]+_CALL_LABEL,/, f);
});

test('A11 jsonOf (try, parse, else null) is defined once, in src/runread.js (mcpuse.js imports it)', () => {
  assert.deepEqual(definers(/^\s*(export\s+)?const jsonOf\b/), { 'src/runread.js': 1 });
  assert.deepEqual(definers(/JSON\.parse\(readFileSync\(p, 'utf8'\)\); \} catch \{ return null; \}/), { 'src/runread.js': 1 });
});

test('A12 appendExported and appendLegStart write through ONE appendRow in src/runlist.js: no `{ ...x, type: "exported"|"leg-start" }` line of their own', () => {
  assert.deepEqual(definers(/^\s*function appendRow\b/), { 'src/runlist.js': 1 });
  assert.deepEqual(definers(/JSON\.stringify\(\{ \.\.\.\w+, type: '(exported|leg-start)' \}\)/), {});
  assert.deepEqual(definers(/JSON\.stringify\(\{ \.\.\.row, type \}\)/), { 'src/runlist.js': 1 });
});
