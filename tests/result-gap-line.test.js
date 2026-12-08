// fwd M24 am5 items 1-2 (copied from v0.45.0, signed by hamr 2026-12-07): on a failed run the Result tab's failure note sits INSIDE the box of the job line whose
// step failed, right after its checks, and starts "Why it failed:" (was "The check said:"). With no line to name it stays under the boxes.
// The line is decided on the server from the run's own records (runread.js `redLine`: the check-run name before the red exit-eval -> its rubric stage -> the job line);
// the page only places it. REAL archived red run mvdg1xo3 (tests/fixtures/part5), page functions cut from index.html's own source.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, writeFileSync, utimesSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePart5World } from './part5-world.mjs';
import { getRunResult } from '../src/panel/server.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = readFileSync(join(HERE, '..', 'src', 'panel', 'index.html'), 'utf8');
const src = (name) => {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  let depth = 0; let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
};
const ESC = 'function escapeXml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}';
const NONE = /var RESULT_NONE = "([^"]+)";/.exec(PAGE)[1];
const names = ['tagWordOf', 'byTagOf', 'resultFileWords', 'resultField', 'resultLineBox', 'resultProofHtml', 'resultFactsLine', 'resultTextLine', 'resultNotChecked', 'resultCheckRowsHtml', 'resultGapNote', 'resultGapFor', 'resultLineCard', 'rubricResultHtml'];
const fns = new Function(`${ESC}\nvar RESULT_NONE = ${JSON.stringify(NONE)};\n${names.map(src).join('\n')}\nreturn {${names.join(', ')}};`)();

/** the real /result body of the red run mvdg1xo3; `mut` may change its spine text first */
function redResult(mut = (t) => t, mutSpec = (t) => t) {
  const w = makePart5World();
  const specFile = join(w.out('mvdg1xo3'), 'resolved-spec.json');
  writeFileSync(specFile, mutSpec(readFileSync(specFile, 'utf8')));
  const spine = w.spine('mvdg1xo3');
  writeFileSync(spine, mut(readFileSync(spine, 'utf8')));
  const old = new Date(Date.now() - 3 * 3600 * 1000);
  utimesSync(spine, old, old);
  return getRunResult('mvdg1xo3', { home: w.home });
}

test('server: the red run names its failed job line and says "Why it failed:"', () => {
  const r = redResult();
  assert.equal(r.gap.forLine, 1);
  assert.equal(r.gap.head, 'Why it failed:');
  assert.equal(typeof r.gap.line, 'string');
});

test('server: no check-run record before the red check = no line named (null), never guessed', () => {
  const r = redResult((t) => t.split('\n').filter((l) => !l.includes('"type":"check-run"')).join('\n'));
  assert.equal(r.gap.forLine, null);
  assert.equal(r.gap.head, 'Why it failed:');
});

test('page: the note is inside its line card, after the checks, with "(+N more)"; drawn once', () => {
  const r = redResult();
  const data = { ...r, gap: { ...r.gap, moreText: '(+2 more)' } };
  const h = fns.rubricResultHtml(data, { parts: [] }, '');
  assert.equal([...h.matchAll(/data-testid="result-gap"/g)].length, 1);
  const card = h.slice(h.indexOf('data-testid="result-line"'), h.indexOf('data-testid="result-gap"'));
  assert.ok(card.includes('<h4>Line 1</h4>'), 'inside line 1\'s card');
  assert.match(h, /data-testid="result-gap">Why it failed: [^<]+ \(\+2 more\)<\/div>/);
  assert.equal(h.includes('The check said'), false);
  // inside = the card's closing tag comes after the note
  const after = h.slice(h.indexOf('data-testid="result-gap"'));
  assert.ok(after.indexOf('</div></div>') > after.indexOf('(+2 more)'), 'the card closes after the note');
  const checks = h.indexOf('result-checkrows');
  assert.ok(checks < 0 || checks < h.indexOf('data-testid="result-gap"'), 'after the checks');
});

test('page: no line named = the note stays under the line boxes (and is not inside one)', () => {
  const r = redResult((t) => t.split('\n').filter((l) => !l.includes('"type":"check-run"')).join('\n'));
  const h = fns.rubricResultHtml(r, { parts: [] }, '');
  assert.equal([...h.matchAll(/data-testid="result-gap"/g)].length, 1);
  assert.match(h, /data-testid="result-gap">Why it failed: /);
  assert.ok(h.indexOf('result-gap') > h.indexOf('data-testid="result-line"'));
  const before = h.slice(h.indexOf('data-testid="result-line"'), h.indexOf('data-testid="result-gap"'));
  assert.ok(before.includes('</div></div>') || before.endsWith('</div>'), 'the line card closed before the note');
});

test('page: a run with no gap draws no note', () => {
  const r = redResult();
  const h = fns.rubricResultHtml({ ...r, gap: null }, { parts: [] }, '');
  assert.equal(h.includes('result-gap'), false);
});

/** the spine with the red exit-eval's window (seq 170) rewritten: its own `check-run` records replaced by `names` in order, and its check-passes results by `passes` */
const windowOf = (/** @type {string[]} */ names, /** @type {boolean[]} */ passes) => (/** @type {string} */ t) => {
  const out = [];
  for (const l of t.split('\n')) {
    const r = l.trim() ? JSON.parse(l) : null;
    if (r && r.type === 'check-run' && r.seq === 169) names.forEach((name, i) => out.push(JSON.stringify({ ...r, name, seq: 169 + (i + 1) / 10 })));
    else if (r && r.type === 'exit-eval' && r.seq === 170) out.push(JSON.stringify({ ...r, results: [...passes.map((pass) => ({ type: 'check-passes', pass, detail: 'x' })), { type: 'tree-changed', pass: true, detail: 'y' }] }));
    else out.push(l);
  }
  return out.join('\n');
};
/** the signed spec with a second rubric stage, for job line 2 */
const twoLines = (/** @type {string} */ t) => {
  const spec = JSON.parse(t);
  const first = spec.closeDecl.stages.find((/** @type {any} */ s) => s.kind === 'rubric-step');
  spec.closeDecl.stages.push({ ...first, name: 'line-2-other', params: { ...first.params, step: 2 } });
  return JSON.stringify(spec);
};

test('server: several check-passes in one try: the FIRST failing one decides the line', () => {
  const a = redResult(windowOf(['line-2-other', 'line-1-flight-facts', 'line-2-other'], [true, false, false]), twoLines);
  assert.equal(a.gap.forLine, 1, 'line 2 passed, line 1 failed first');
  const b = redResult(windowOf(['line-1-flight-facts', 'line-2-other', 'line-1-flight-facts'], [true, false, false]), twoLines);
  assert.equal(b.gap.forLine, 2, 'line 1 passed, line 2 failed first');
});

test('server: a failing check that is not a rubric stage names no line (null: the note stays under the boxes)', () => {
  const r = redResult(windowOf(['changed-from-seed'], [false]));
  assert.equal(r.gap.forLine, null);
  assert.equal(r.gap.head, 'Why it failed:');
});
