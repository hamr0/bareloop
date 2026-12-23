// fwdloop M25 am1a as amended by am1e (tag v0.47.0): code's own `$` `[default]` sheet checks. `l<line>d1` = the row count the worker answers (bareguard `rowCount` claim, no column), only while a file check stands and
// no cells check does; `l<line>d2` = `noEmptyRows`, whenever any sheet check stands on the line. Neither has a Drop. Real CheckBlock, real builder, real bareguard grading, $0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckBlock } from '../src/checkblock.js';
import { parseCsv, sheetTable } from '../src/csv.js';
import { buildSheetLine, buildSheetChecks } from '../src/sheetbuild.js';
import { sheetCheckSentence, MAX_SHEET_CHECKS } from '../src/sheetchecks.js';
import { gradeStep, cardOfClose, listMatchesClose, rubricStepShapeReds, checksOfClose } from '../src/rubricstep.js';
import { sheetFoundLine } from '../src/sheetrows.js';
import { tableSha } from 'bareguard';

const CSV = 'Item,Amount,Qty,Total\nA,2,3,6\nB,4,5,20\n';
const TABLES = { sales: sheetTable(parseCsv(CSV)) };
const RULE = 'Total is Amount times Qty';
const LINES = [{ n: 1, text: 'Check the sales', rule: RULE, rules: [RULE] }];
const MATH = { line: 1, rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Amount', b: 'Qty', result: 'Total', covers: [1] };
const ROWS = { line: 1, rule: 'cells', table: 'sales', claim: 'x', op: 'rows', where: [{ column: 'Amount', cmp: 'notEmpty' }], covers: [] };
const D1 = { id: 'l1d1', rule: 'cells', table: 'sales', claim: 'l1d1', op: 'rowCount', covers: [], row: 'default' };
const D2 = { id: 'l1d2', rule: 'table', table: 'sales', op: 'noEmptyRows', covers: [], row: 'default' };

async function block(/** @type {any[]} */ suggestions) {
  const b = new CheckBlock({ texts: { sales: CSV }, labels: ['sales'], asks: false, split: true });
  b.fromJob(LINES);
  b.setGuards(['changed-from-seed'], ['output/']);
  b.setSheetLines([1]);
  b.reconcile();
  b.setSheet(await buildSheetChecks({ lines: LINES, tables: TABLES, suggestions }));
  return b;
}
const closeOf = (/** @type {CheckBlock} */ b) => { const v = b.closeView(); return { genre: 'rubric-files', lang: 'rubric-files', stages: [{ name: 'changed-from-seed', kind: 'files-changed', params: { requireNonEmpty: true, allowPrefixes: ['output/'] } }, ...v.stages], list: v.list, picks: v.picks }; };
const cardOf = (/** @type {CheckBlock} */ b) => cardOfClose({ closeDecl: closeOf(b), jobLines: LINES });
const stepOf = (/** @type {CheckBlock} */ b) => closeOf(b).stages.find((/** @type {any} */ s) => s.params?.step === 1).params;
const idsOf = (/** @type {CheckBlock} */ b) => stepOf(b).parts.find((/** @type {any} */ p) => p.class === 'sheet').checks.map((/** @type {any} */ c) => c.id);

test('a file-only line carries both of code\'s checks; a line with a cells check carries only no-empty-rows; a line with no check carries neither', async () => {
  const fileOnly = await buildSheetLine({ line: LINES[0], tables: TABLES, suggestions: [MATH] });
  assert.deepEqual(fileOnly.checks.slice(1), [D1, D2]);
  const withCells = await buildSheetLine({ line: LINES[0], tables: TABLES, suggestions: [MATH, ROWS] });
  assert.deepEqual(withCells.checks.filter((c) => c.row === 'default'), [D2]);
  assert.deepEqual((await buildSheetLine({ line: LINES[0], tables: TABLES, suggestions: [] })).checks, []);
});

test('the card and the signed list show both as [default], in plain words, never undefined or a raw code', async () => {
  const b = await block([MATH]);
  const card = cardOf(b);
  const mine = card.checkItems.filter((c) => /^L1\.sheet\./.test(String(c.key)));
  assert.deepEqual(mine.map((c) => [c.key, c.by]), [['L1.sheet.l1d1', 'default'], ['L1.sheet.l1d2', 'default']]);
  assert.equal(mine[0].text, "AI's row count \u2014 count of rows");
  assert.match(mine[1].text, /no empty rows/);
  assert.equal(/undefined|noEmptyRows|rowCount/.test(JSON.stringify(card.checkItems)), false, JSON.stringify(card.checkItems));
  assert.equal(card.checkItems.find((c) => c.key === 'L1.~1')?.by, 'you');
  assert.deepEqual(idsOf(b), ['l1r1', 'l1d1', 'l1d2']);
  assert.equal(listMatchesClose(closeOf(b)).ok, true, JSON.stringify(listMatchesClose(closeOf(b))));
});

test('neither code check can be dropped, and no Drop of them is recorded for a Revise', async () => {
  const b = await block([MATH]);
  for (const key of ['L1.sheet.l1d1', 'L1.sheet.l1d2']) assert.equal(b.rowChoice(key, 'drop').ok, false, key);
  assert.deepEqual(b.sheetDroppedRecord(), []);
  assert.deepEqual(b.choicesRecord(), []);
  b.carrySheetDropped([{ lineWords: 'check the sales', occurrence: 0, check: { rule: 'table', table: 'sales', op: 'noEmptyRows' } }]);
  b.carryChoices([{ lineWords: 'check the sales', occurrence: 0, tail: 'sheet.l1d2', choice: 'drop' }]);
  assert.deepEqual(idsOf(b), ['l1r1', 'l1d1', 'l1d2']);
});

test('the row count is decided AFTER Drop / Add: dropping the only cells check adds it, adding it back removes it', async () => {
  const b = await block([MATH, ROWS]);
  assert.deepEqual(idsOf(b), ['l1r1', 'l1a1', 'l1d2']);
  assert.equal(cardOf(b).checkItems.some((c) => c.key === 'L1.sheet.l1d1'), false);
  assert.equal(b.closeView().list.some((/** @type {any} */ r) => r.key === 'L1.sheet.l1d1'), false, 'an absent check is not on the signed list');
  assert.deepEqual(b.rowChoice('L1.sheet.l1a1', 'drop'), { ok: true });
  assert.deepEqual(idsOf(b), ['l1r1', 'l1d1', 'l1d2']);
  assert.equal(cardOf(b).checkItems.some((c) => c.key === 'L1.sheet.l1d1' && c.by === 'default'), true);
  assert.deepEqual(b.rowChoice('L1.sheet.l1a1', 'add'), { ok: true });
  assert.deepEqual(idsOf(b), ['l1r1', 'l1a1', 'l1d2']);
});

test('dropping the last real check of a line leaves no sheet part (code\'s checks alone are never a part)', async () => {
  const b = await block([ROWS]);
  assert.deepEqual(b.rowChoice('L1.sheet.l1a1', 'drop'), { ok: true });
  assert.equal(closeOf(b).stages.some((/** @type {any} */ s) => s.params?.parts?.some((/** @type {any} */ p) => p.class === 'sheet')), false);
});

test('the words of one check: the row count claim, the old table row count, no empty rows', () => {
  assert.equal(sheetCheckSentence(D1), 'count of rows');
  assert.equal(sheetCheckSentence({ rule: 'table', op: 'rowCount', n: 8 }), 'the sheet has 8 rows');
  assert.equal(sheetCheckSentence(D2), 'no empty rows');
});

test('a full list of the AI\'s checks plus code\'s two is still a legal sheet part', () => {
  const many = Array.from({ length: MAX_SHEET_CHECKS }, (_, i) => ({ id: `l1a${i + 1}`, rule: 'table', table: 'sales', op: 'noDuplicates', column: 'Item', covers: [], row: 'agent' }));
  assert.deepEqual(rubricStepShapeReds({ step: 1, parts: [{ text: 't', class: 'sheet', checks: [...many, D1, D2] }] }, 'trial'), []);
});

test('a file-only step: the right count is green, a wrong count red, an empty answer red, a wrong row red naming it', async () => {
  const b = await block([MATH]);
  const grade = async (/** @type {any} */ body, csv = CSV) => {
    const table = sheetTable(parseCsv(csv));
    const bytes = JSON.stringify(body);
    return gradeStep({ params: stepOf(b), bytes, outputBytes: bytes, inputs: {}, tables: { sales: table } }, { sales: String(tableSha(table)) });
  };
  assert.equal((await grade({ text: 'done', claims: { l1d1: { value: 2 } } })).verdict, 'green');
  assert.equal((await grade({ text: 'done', claims: { l1d1: { value: 3 } } })).verdict, 'red');
  assert.equal((await grade({ text: 'done', claims: {} })).verdict, 'red');
  assert.equal((await grade({ text: 'done' })).verdict, 'red');
  const bad = await grade({ text: 'done', claims: { l1d1: { value: 2 } } }, CSV.replace('6\n', '7\n'));
  assert.equal(bad.verdict, 'red');
  assert.match(bad.gapLines.join('\n'), /2/);
});

test('views: the signed rows read [you] or [default] with plain words, and no red or found line carries raw code or "undefined"', async () => {
  const b = await block([MATH]);
  const items = checksOfClose(closeOf(b), LINES).filter((c) => c.line === 1);
  assert.deepEqual(items.filter((c) => /^L1\.(~|sheet\.)/.test(String(c.key))).map((c) => [c.by, c.key]), [['you', 'L1.~1'], ['default', 'L1.sheet.l1d1'], ['default', 'L1.sheet.l1d2']]);
  assert.equal(/undefined|noEmptyRows|rowCount|rowMath/.test(JSON.stringify(items)), false, JSON.stringify(items));
  assert.match(items.find((c) => c.key === 'L1.~1')?.text ?? '', /Total is Amount times Qty on every row/);
  assert.equal(sheetFoundLine(D1, { l1d1: { value: 2 } }), 'AI\'s row count checked \u2014 2');
  assert.equal(sheetFoundLine(D2, {}), 'no empty rows checked');
  const table = sheetTable(parseCsv(CSV.replace('6\n', '7\n')));
  const bytes = JSON.stringify({ text: 'x', claims: { l1d1: { value: 9 } } });
  const g = await gradeStep({ params: stepOf(b), bytes, outputBytes: bytes, inputs: {}, tables: { sales: table } }, { sales: String(tableSha(table)) });
  assert.equal(/undefined|\["|row-math-mismatch|value-mismatch/.test(g.gapLines.join('\n')), false, g.gapLines.join('\n'));
});
