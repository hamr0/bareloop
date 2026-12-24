// S1 (docs/product/ITEM33-BUILD.md "Addendum 2026-11-17", ported from fwdloop v0.35.0 test/m10b-csv-reader): the sheet is read right (quoted cells, real row numbers) and handed to bareguard as its table shape.
// The cell-letter addresses (colLetter / colIndex / parseCellRef) are retired, so a row has `byName` and `raw` only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { tableSha } from 'bareguard';
import { parseCsv, sheetTable } from '../src/csv.js';
import * as csv from '../src/csv.js';

const fixture = (/** @type {string} */ n) => readFileSync(new URL(`./fixtures/sheets/${n}`, import.meta.url), 'utf8');

test('a quoted cell with a comma is one cell', () => {
  const { header, rows } = parseCsv('Item,Amount,Tax\nrent,"1,200.50",5\n');
  assert.equal(header.length, 3);
  assert.deepEqual(rows[0].raw, ['rent', '1,200.50', '5']);
  assert.equal(rows[0].byName.Amount, '1,200.50');
});

test('a doubled quote inside a quoted cell is one quote', () => {
  const { rows } = parseCsv('Item,Note\nrent,"say ""hi"", ok"\n');
  assert.equal(rows[0].byName.Note, 'say "hi", ok');
});

test('a line break inside quotes stays in the cell and the next row keeps its real line', () => {
  const { rows } = parseCsv('Item,Note\nrent,"two\nlines"\nbeans,x\n');
  assert.equal(rows[0].byName.Note, 'two\nlines');
  assert.equal(rows[0].rowNumber, 2);
  assert.equal(rows[1].rowNumber, 4);
  assert.equal(rows[1].byName.Item, 'beans');
});

test('CRLF ends a row and leaves no \\r in a cell', () => {
  const { header, rows } = parseCsv('A,B\r\n1,2\r\n3,"4"\r\n');
  assert.deepEqual(header, ['A', 'B']);
  assert.deepEqual(rows.map((r) => [r.rowNumber, r.byName.A, r.byName.B]), [[2, '1', '2'], [3, '3', '4']]);
});

test('a blank line in the middle is skipped but later rows keep their real sheet row number', () => {
  const { rows } = parseCsv('A,B\n1,2\n\n3,4\n\n\n5,6\n');
  assert.deepEqual(rows.map((r) => [r.rowNumber, r.byName.A]), [[2, '1'], [4, '3'], [7, '5']]);
});

test('the retired cell-address helpers are not exported', () => {
  for (const name of ['colLetter', 'colIndex', 'parseCellRef']) assert.equal(name in csv, false, name);
  assert.equal('cells' in parseCsv('A\n1\n').rows[0], false);
});

test('sheetTable: cells in header order, header exactly as in the file', () => {
  const t = sheetTable(parseCsv(' Invoice # ,Due date,Amount\nINV-1,2026-01-15,"1,000.00"\n'));
  assert.deepEqual(t.header, [' Invoice # ', 'Due date', 'Amount']);
  assert.deepEqual(t.rows, [{ rowNumber: 2, cells: ['INV-1', '2026-01-15', '1,000.00'] }]);
});

test('a ragged row reaches bareguard raw: short and long rows are not padded or cut, so tableSha refuses the table', () => {
  const t = sheetTable(parseCsv('A,B,C\n1\n1,2,3,4,5\n'));
  assert.deepEqual(t.rows, [{ rowNumber: 2, cells: ['1'] }, { rowNumber: 3, cells: ['1', '2', '3', '4', '5'] }]);
  assert.equal(tableSha(t), null);
  assert.equal(typeof tableSha(sheetTable(parseCsv('A,B,C\n1,2,3\n'))), 'string');
});

test('a trailing all-blank row (commas only) is a row of empty cells; a trailing empty line is not a row', () => {
  const t = sheetTable(parseCsv('A,B\n1,2\n,\n\n'));
  assert.deepEqual(t.rows, [{ rowNumber: 2, cells: ['1', '2'] }, { rowNumber: 3, cells: ['', ''] }]);
});

test('the frozen-sheet shapes read whole: 40 expense rows (quoted cells kept) and 8 aging rows', () => {
  const exp = sheetTable(parseCsv(fixture('expenses.csv')));
  const age = sheetTable(parseCsv(fixture('aging.csv')));
  assert.equal(exp.rows.length, 40);
  assert.equal(age.rows.length, 8);
  assert.ok(exp.rows.every((r) => r.cells.length === exp.header.length));
  assert.equal(exp.rows[3].cells[1], 'Office supplies, bulk');
  assert.equal(exp.rows[5].cells[2], '1,200.50');
  assert.deepEqual(exp.rows.map((r) => r.rowNumber), Array.from({ length: 40 }, (_, i) => i + 2));
});

test('bareguard accepts the table: tableSha is a sha256, and moves when one cell changes', () => {
  const t = sheetTable(parseCsv(fixture('aging.csv')));
  const sha = tableSha(t);
  assert.match(String(sha), /^[0-9a-f]{64}$/);
  const u = sheetTable(parseCsv(fixture('aging.csv').replace('200.00', '201.00')));
  assert.notEqual(tableSha(u), sha);
});

test('a leading UTF-8 byte-order mark is dropped once: a BOM + quoted first header parses like the same text without it', () => {
  const plain = parseCsv('"Invoice #",Amt\n1,2\n');
  const bom = parseCsv('﻿"Invoice #",Amt\n1,2\n');
  assert.deepEqual(plain.header, ['Invoice #', 'Amt']);
  assert.deepEqual(bom, plain);
  assert.deepEqual(parseCsv('﻿Invoice #,Amt\n1,2\n').header, ['Invoice #', 'Amt'], 'a plain BOM file still works');
  assert.deepEqual(parseCsv('Invoice #,Amt\n1,2\n').header, ['Invoice #', 'Amt'], 'no BOM: unchanged');
  assert.equal(parseCsv('A,B\n﻿1,2\n').rows[0].byName.A, '﻿1', 'only a LEADING mark is dropped; one inside the data is data');
});

// hamr 2026-12-05 (spec-sheet-decimal, "A"): a `;`-separated sheet (European Excel/LibreOffice export) is read as columns; the separator is read once from the first record
test('a ; header with more ; than , is split on ;', () => {
  const { header, rows } = parseCsv('Item;Amount\nTea;12,50\nMilk;8,00\n');
  assert.deepEqual(header, ['Item', 'Amount']);
  assert.deepEqual(rows.map((r) => r.raw), [['Tea', '12,50'], ['Milk', '8,00']]);
  assert.equal(rows[1].rowNumber, 3);
});
test('a comma CSV with a ; inside a quoted header cell stays comma', () => {
  const { header, rows } = parseCsv('"a;b;c",Amount\nTea,5\n');
  assert.deepEqual(header, ['a;b;c', 'Amount']);
  assert.deepEqual(rows[0].raw, ['Tea', '5']);
});
test('a one-column header (no separator) stays one column, and a tie stays comma', () => {
  assert.deepEqual(parseCsv('Item\nTea;12\n').header, ['Item']);
  assert.deepEqual(parseCsv('a;b,c\n1,2\n').header, ['a;b', 'c']);
});
test('a ; file with a quoted ; cell keeps the cell whole', () => {
  const { rows } = parseCsv('Item;Note\nTea;"x;y"\n');
  assert.deepEqual(rows[0].raw, ['Tea', 'x;y']);
});

test('a row has a key only for a cell it has, never one per header column; a repeated name is its LAST column', () => {
  const [short, full] = parseCsv('A,B,A,constructor\n1,2\n1,2,3,4,5\n').rows;
  assert.deepEqual({ ...short.byName }, { B: '2' });
  assert.equal(short.byName.A ?? '', '', 'the last A column is past the row: empty, not the first A');
  assert.equal(short.byName.constructor, undefined);
  assert.deepEqual({ ...full.byName }, { B: '2', A: '3', constructor: '4' });
});
