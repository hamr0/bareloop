// fwdloop M25 am1 (tag v0.47.0): a `table` (file) check whose `covers` names a `~` rule is that rule's `[you]` row, tied like a cells check; a step whose only sheet checks are file checks is no longer refused. $0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCsv, sheetTable } from '../src/csv.js';
import { buildSheetLine } from '../src/sheetbuild.js';
import { sheetRowsOf } from '../src/sheetrows.js';
import { sheetShapeReds, buildSheetPart } from '../src/sheetclaims.js';
import { sheetOfferRules } from '../src/sheetoffer.js';

const tbl = (/** @type {string} */ s) => sheetTable(parseCsv(s));
const TABLES = { sales: tbl('Item,Amount,Qty,Total\nA,2,3,6\nB,4,5,20\n') };
const RULE = 'Total is Amount times Qty';
const LINE = { n: 1, text: 'Check the sales', rule: RULE, rules: [RULE] };
const MATH = { rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Amount', b: 'Qty', result: 'Total' };
const built = (/** @type {any[]} */ suggestions) => buildSheetLine({ line: LINE, tables: TABLES, suggestions });

test('a table check a rule\'s covers names is that rule\'s row: built, id l1r1, covers [1], no agent tag', async () => {
  const r = await built([{ ...MATH, covers: [1] }]);
  assert.deepEqual(r.rows.map((x) => [x.state, x.id]), [['built', 'l1r1']]);
  assert.deepEqual(r.ruleRows.map((p) => [p.check.id, p.check.covers, p.check.row]), [['l1r1', [1], undefined]]);
  assert.equal(r.agentRows.length, 0);
});

test('a table check no rule names stays its own [agent] row; the rule is Not checked', async () => {
  const r = await built([{ ...MATH, covers: [] }]);
  assert.deepEqual(r.agentRows.map((p) => [p.check.id, p.check.covers, p.check.row]), [['l1a1', [], 'agent']]);
  assert.equal(r.rows[0].state, 'not-checked');
});

test('the signed rows of a rule-held table check read [you], on the rule\'s own key', async () => {
  const r = await built([{ ...MATH, covers: [1] }]);
  const part = buildSheetPart({ text: 'x', checks: r.ruleRows.map((p) => p.check), rules: [1] });
  const rows = sheetRowsOf({ stages: [{ kind: 'rubric-step', params: { step: 1, parts: [part] } }] }, [LINE]);
  assert.deepEqual(rows.map((x) => [x.by, x.key]).slice(0, 1), [['you', 'L1.~1']]);
  assert.match(rows[0].text, /covers "Total is Amount times Qty"/);
});

test('a step whose sheet checks are all table checks has no stage-shape red (it is no longer refused)', () => {
  /** @type {string[]} */ const reds = [];
  sheetShapeReds({ checks: [{ ...MATH, id: 'l1r1', covers: [1] }] }, 'w', (c, p, d) => reds.push(`${c} ${p} ${d}`));
  assert.deepEqual(reds, []);
});

test('the drafter is no longer told a cells check is needed beside table checks', () => {
  assert.doesNotMatch(sheetOfferRules(['sales'], [1]).join('\n'), /suggest at least one cells check/);
});
