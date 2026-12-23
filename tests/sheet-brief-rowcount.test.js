// Live run mxzh3gp7 (2026-12-23): the goal showed `fields: {"l1d1":{"value":3}}` and nothing said what `l1d1` is; the planner guessed "the Total of row 5", the worker copied 8, the close red it. The brief now says
// what code's row-count box holds, from the check's typed op, only when such a box is graded, and never with the answer. $0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineBriefs, rubricGoal } from '../src/rubricstep.js';
import { buildSheetPart } from '../src/sheetclaims.js';

const MATH = { id: 'l1r1', rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Qty', b: 'Price', result: 'Total', covers: [1] };
const D1 = { id: 'l1d1', rule: 'cells', table: 'sales', claim: 'l1d1', op: 'rowCount', covers: [], row: 'default' };
const D2 = { id: 'l1d2', rule: 'table', table: 'sales', op: 'noEmptyRows', covers: [], row: 'default' };
const SUM = { id: 'l1a1', rule: 'cells', table: 'sales', claim: 'l1a1', op: 'sum', column: 'Total', covers: [], row: 'agent' };
const close = (/** @type {any[]} */ checks) => ({ stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [buildSheetPart({ text: 'the sheet', checks })] } }] });
const brief = (/** @type {any[]} */ checks) => lineBriefs(close(checks))[0].text;
const LINE = '  l1d1: how many data rows the sheet "sales" has, not counting the header.';

test('a step that grades code\'s row count says what the box holds, naming its sheet, right under the fields', () => {
  const lines = brief([MATH, D1, D2]).split('\n');
  const at = lines.indexOf('  fields: {"l1d1":{"value":3}}');
  assert.ok(at > 0, lines.join('\n'));
  assert.equal(lines[at + 1], LINE);
  const goal = rubricGoal({ jobLines: [{ n: 1, text: 'Check the sales', rule: 'on each row, Total is Qty times Price' }], files: [{ label: 'sales', rel: 'input/good.csv' }], closeDecl: close([MATH, D1, D2]) });
  assert.ok(goal.includes(LINE));
});

test('each row-count box names its own sheet', () => {
  const text = brief([D1, { ...D1, id: 'x', claim: 'l1d9', table: 'returns' }]);
  assert.ok(text.includes(LINE));
  assert.ok(text.includes('  l1d9: how many data rows the sheet "returns" has, not counting the header.'));
});

test('a step with no graded row count says nothing about a row count: a sum gets its own line, a file-only check set and an old table row count keep their brief byte for byte', () => {
  const before = [
    'Job line 1 is a SHEET line. Write output/steps/1.json as {"text": "...", "claims": {...}} - "text" is your answer to the line in your own words, "claims" holds one box for each name listed under "fields" below; no "cites".',
    '  Answer with one field for each name in "fields", in the shape shown for it. Give the values themselves, worked out from the input - never a cell reference and never a formula. The values shown only illustrate the shape; use the real ones from the input and the job line.',
  ];
  const tail = '  To name a row, use the row number the numbered view of the sheet shows for it (the second input file for the sheet): the header is row 1 and the first data row is row 2.';
  const sum = brief([SUM, D2]).split('\n');
  assert.deepEqual([sum.slice(0, 2), sum[2].startsWith('  fields: {"l1a1":'), sum.slice(3)], [before, true, ['  l1a1: sum of Total', tail]]);
  for (const checks of [[MATH, D2], [{ id: 'l1a2', rule: 'table', table: 'sales', op: 'rowCount', n: 4, covers: [], row: 'agent' }]]) {
    assert.deepEqual(brief(checks).split('\n'), [...before, '  fields: {}', tail]);
  }
});
