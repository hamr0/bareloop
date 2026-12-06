// hamr 2026-12-05 (spec-sheet-decimal): a sheet column's decimal mark (comma or dot) is decided once per COLUMN, by ONE owner (`columnNumbers`, src/sheetfind.js);
// column finding and the sumIf total both read through it, and the total is written in the column's own style. $0, synthetic sheets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetTotalLines } from '../src/sheetclaims.js';
import { findColumn } from '../src/sheetfind.js';
import * as find from '../src/sheetfind.js';
import { parseCsv } from '../src/csv.js';

const totalOf = (/** @type {string[]} */ cells) => {
  const tables = { t: { header: ['Amount'], rows: cells.map((c, i) => ({ rowNumber: i + 2, cells: [c] })) } };
  const checks = [{ rule: 'cells', op: 'sumIf', table: 't', column: 'Amount', claim: 'c' }];
  const claims = { c: { rows: cells.map((_, i) => i + 2) } };
  return sheetTotalLines(checks, claims, tables)[0];
};
const csvOf = (/** @type {string[]} */ cells) => `Item,Amount\n${cells.map((c, i) => `x${i},"${c}"`).join('\n')}\n`;
const offered = (/** @type {string[]} */ cells) => findColumn(csvOf(cells), 'Price');

test('12,50 / 8,00: offered, total 20,50', () => {
  assert.deepEqual(offered(['12,50', '8,00']), { kind: 'ask', column: 'Amount', numbers: 2, rows: 2 });
  assert.equal(totalOf(['12,50', '8,00']), 'Total of rows 2, 3: 20,50 (computed by code from the rows named)');
});
test('1.234,50 / 5,00: total 1.239,50', () => {
  assert.equal(totalOf(['1.234,50', '5,00']), 'Total of rows 2, 3: 1.239,50 (computed by code from the rows named)');
});
test('12,50 / 8.50 (mixed): not offered, not computed', () => {
  assert.equal(offered(['12,50', '8.50']).kind, 'none');
  assert.match(totalOf(['12,50', '8.50']), /not computed \(row 2 /);
});
test('1,250 / 2,000 (unclear only): not a number column (hamr 2026-12-06), not offered, not computed', () => {
  assert.equal(offered(['1,250', '2,000']).kind, 'none');
  assert.match(totalOf(['1,250', '2,000']), /not computed/);
});
test('1.250 / 12,50: comma style, total 1.262,50', () => {
  assert.equal(totalOf(['1.250', '12,50']), 'Total of rows 2, 3: 1.262,50 (computed by code from the rows named)');
});
test('$10 / €10: not offered, not computed', () => {
  assert.equal(offered(['$10', '€10']).kind, 'none');
  assert.match(totalOf(['$10', '€10']), /not computed/);
});
test('1e3, 0x10 and .5 stay not numbers in a comma column too', () => {
  for (const bad of ['1e3', '0x10', '.5', ',5']) assert.match(totalOf(['12,50', bad]), /not computed \(row 3 /, bad);
});
test('a space is a thousands mark in a comma column; a clear dot column is unchanged', () => {
  assert.equal(totalOf(['1 250', '0,50']), 'Total of rows 2, 3: 1.250,50 (computed by code from the rows named)');
  assert.equal(totalOf(['1,234.50', ' 10 ']), 'Total of rows 2, 3: 1,244.50 (computed by code from the rows named)');
});
test('the style is read from the WHOLE column, not only the rows named', () => {
  const tables = { t: { header: ['Amount'], rows: ['12,50', '1 250', '8,00'].map((c, i) => ({ rowNumber: i + 2, cells: [c] })) } };
  const out = sheetTotalLines([{ rule: 'cells', op: 'sumIf', table: 't', column: 'Amount', claim: 'c' }], { c: { rows: [3] } }, tables);
  assert.equal(out[0], 'Total of rows 3: 1.250 (computed by code from the rows named)');
});
test('columnNumbers: the owner returns the style and each cell value or null', () => {
  assert.deepEqual(find.columnNumbers(['12,50', '', 'abc']), { style: 'comma', values: [12.5, null, null] });
  assert.deepEqual(find.columnNumbers(['12', '8.5']), { style: 'dot', values: [12, 8.5] });
  assert.deepEqual(find.columnNumbers(['12,50', '8.50']), { style: null, values: [null, null] });
});
test('a ;-separated European sheet: two columns, the total is 20,50', () => {
  const sheet = parseCsv('Item;Amount\nTea;12,50\nMilk;8,00\n');
  assert.deepEqual(sheet.header, ['Item', 'Amount']);
  const tables = { t: { header: sheet.header, rows: sheet.rows.map((r) => ({ rowNumber: r.rowNumber, cells: r.raw })) } };
  const out = sheetTotalLines([{ rule: 'cells', op: 'sumIf', table: 't', column: 'Amount', claim: 'c' }], { c: { rows: [2, 3] } }, tables);
  assert.equal(out[0], 'Total of rows 2, 3: 20,50 (computed by code from the rows named)');
  assert.deepEqual(findColumn('Item;Amount\nTea;12,50\nMilk;8,00\n', 'Price'), { kind: 'ask', column: 'Amount', numbers: 2, rows: 2 });
});

test('hamr 2026-12-06: a column of only unclear numbers is not a number column; plain no-mark numbers stay dot; a clear cell decides', () => {
  for (const cells of [['1,250', '2,500', '3,000'], ['1.250', '2.500']]) assert.deepEqual(find.columnNumbers(cells), { style: null, values: cells.map(() => null) }, cells.join(' '));
  assert.deepEqual(find.columnNumbers(['640', '12', '3']), { style: 'dot', values: [640, 12, 3] });
  assert.deepEqual(find.columnNumbers(['12,50', '1.250']), { style: 'comma', values: [12.5, 1250] });
});
