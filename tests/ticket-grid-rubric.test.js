// A rubric ticket run's opened grid row draws its result the way the Result tab draws a rubric run (spec-ticket-grid-rubric-result). REAL payload: the /result body of run mx5thfz9
// (tickets-walk, ticket #19, passed), captured with getRunResult (tests/fixtures/ticket-grid-rubric). The page's own pure drawing functions are cut out of src/panel/index.html by name.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE = readFileSync(join(HERE, '..', 'src', 'panel', 'index.html'), 'utf8');
const src = (name) => {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `page function ${name}`);
  let depth = 0; let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
};
const ESC = 'function escapeXml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}';
const NONE = /var RESULT_NONE = "([^"]+)";/.exec(PAGE)[1];
const STUBS = 'function glyphClass(g){ return String(g); } function buildOrderedBoxes(){ return []; } function buildStepMapHTML(){ return ""; } function gridGlyph(g){ return g; }';
const names = ['tagWordOf', 'byTagOf', 'resultFileWords', 'resultField', 'resultLineBox', 'resultProofHtml', 'resultFactsLine', 'resultTextLine', 'resultNotChecked', 'resultPageLink', 'resultCheckRowsHtml', 'resultGapNote', 'resultGapFor', 'resultLineCard',
  'resultDoorHtml', 'tgChecksLine', 'stageQuestionText', 'stageNumberText', 'stageTriedText', 'resultDiffHtml', 'resultJobCard', 'resultRanCard', 'resultFindingsCard', 'shapeResultCard', 'tgOpenHtml', 'rubricResultHtml'].filter((n) => PAGE.includes(`function ${n}(`));
const fns = new Function(`${ESC}\n${STUBS}\nvar RESULT_NONE = ${JSON.stringify(NONE)};\n${names.map(src).join('\n')}\nreturn {${names.join(', ')}};`)();
const payload = JSON.parse(readFileSync(join(HERE, 'fixtures', 'ticket-grid-rubric', 'mx5thfz9.result.json'), 'utf8'));
const row = { runId: 'mx5thfz9', name: 'run-1', title: 'r7 live test: fix sum', ref: '#19', url: 'https://github.com/hamr0/hol-guard/issues/19', bucket: 'done', needs: null, status: { key: 'passed', word: 'passed' }, reason: '' };

test('a rubric ticket run\'s opened row draws its line cards, Not checked and Saved, not a pointer to another page', () => {
  const h = fns.tgOpenHtml(row, payload, false);
  assert.equal((h.match(/data-testid="result-line"/g) || []).length, 2, 'one card per job line');
  assert.match(h, /<h4>Line 1<\/h4>/);
  assert.match(h, /<h4>Line 2<\/h4>/);
  assert.ok(h.includes('The ticket, titled r7 live test: fix sum'), 'the answer text of line 1');
  assert.match(h, /data-testid="result-line-notchecked"/);
  assert.match(h, /data-testid="result-saved"/);
  assert.match(h, /tickets-walk-2026-12-02\.md/);
  assert.equal(h.includes('grid-own-result'), false);
  assert.equal(h.includes('own result is on its page'), false);
  assert.match(h, /data-testid="ticket-run" data-run="mx5thfz9"/, 'the run id button stays last');
});

test('the door is drawn once, where the grid puts it: only for the run in hand', () => {
  const none = fns.tgOpenHtml(row, payload, false);
  const mine = fns.tgOpenHtml(row, payload, true);
  assert.equal((none.match(/result-door/g) || []).length, 0);
  assert.ok((mine.match(/data-testid="result-door/g) || []).length >= 1);
  assert.equal(mine.split(' id="result-rerun-box"').length - 1, 1, 'the door once, not twice');
});

test('a generic (repo) row is unchanged: it still draws its own changed/checks lines', () => {
  const h = fns.tgOpenHtml(row, { runid: 'x', kind: 'generic', changed: null, checks: null, work: null }, false);
  assert.match(h, /data-testid="grid-changed">no edit was recorded/);
});

test('guard: the pointer-to-another-page hint text appears nowhere in src/', () => {
  const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
  const hits = walk(join(HERE, '..', 'src')).filter((p) => /own result is on its page|grid-own-result/.test(readFileSync(p, 'utf8')));
  assert.deepEqual(hits, []);
});
