// S1 (ported from fwdloop v0.35.0 test/m10-sheetfind): when a job word is not a column of the sheet, CODE finds the column that passes the same test (numbers in the rows) and
// builds the ask; the model names no column and decides no ask. $0, synthetic sheets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findColumn, columnQuestion, FIT_RATIO } from '../src/sheetfind.js';
import { wordForms } from '../src/factwords.js';
import { sheetPrompt } from '../src/sheetlook.js';

/** a sheet of `n` rows: Date, Description, Amount (a number in `amountRows` of them), Tax (a number in `taxRows`) */
const sheet = (/** @type {number} */ n, /** @type {number} */ amountRows, /** @type {number} */ taxRows, { amount = 'Amount', tax = 'Tax' } = {}) => {
  const head = ['Date', 'Description', amount, tax].filter((h) => h !== '');
  const rows = [];
  for (let i = 1; i <= n; i += 1) {
    const cells = [`2026-09-${String((i % 28) + 1).padStart(2, '0')}`, `Office item ${i}`];
    if (amount !== '') cells.push(i <= amountRows ? `${100 + i}.50` : '');
    if (tax !== '') cells.push(i <= taxRows ? `${i}.25` : '');
    rows.push(cells.join(','));
  }
  return `${[head.join(','), ...rows].join('\n')}\n`;
};

test('a word that is not a column asks once, naming the one column with numbers and its true count', () => {
  const r = findColumn(sheet(40, 40, 10), 'Price');
  assert.deepEqual(r, { kind: 'ask', column: 'Amount', numbers: 40, rows: 40 });
  assert.equal(columnQuestion('Price', /** @type {any} */ (r), 1, true), "no column 'Price'; 'Amount' has numbers in 40 of 40 rows. Use it? (your answer replaces that ~ rule on line 1).");
});

test('a column with numbers in only a few rows and a text column are not offered', () => {
  const r = findColumn(sheet(40, 40, 10), 'Price');
  assert.equal(r.kind === 'ask' && r.column, 'Amount');
});

test('two columns that fit equally: no ask, both named', () => {
  assert.deepEqual(findColumn(sheet(40, 40, 40), 'Price'), { kind: 'tie', columns: ['Amount', 'Tax'], rows: 40 });
});

test('no column with numbers: no ask, the rows counted', () => {
  assert.deepEqual(findColumn(sheet(40, 0, 10, { amount: '' }), 'Price'), { kind: 'none', rows: 40 });
});

test('the count shown is the true count: numbers in 39 of 40 rows says 39 of 40; a word with no rule says the answer becomes the check', () => {
  const r = findColumn(sheet(40, 39, 0), 'Price');
  assert.equal(columnQuestion('Price', /** @type {any} */ (r), 3), "no column 'Price'; 'Amount' has numbers in 39 of 40 rows. Use it? (your answer becomes the agent's check on line 3).");
});

test('the word that IS a header (any case, spaces around) is kept as that header: nothing to ask', () => {
  assert.deepEqual(findColumn(sheet(5, 5, 5), ' amount '), { kind: 'header', column: 'Amount' });
});

test('a plural matches a header (F196): "amounts" is "Amount"', () => {
  assert.deepEqual(findColumn(sheet(5, 5, 5), 'amounts'), { kind: 'header', column: 'Amount' });
  assert.deepEqual(wordForms('Amount').sort(), ['amount', 'amounts']);
  assert.ok(wordForms('Category').includes('categories') && wordForms('categories').includes('category') && wordForms('Box').includes('boxes'));
  assert.deepEqual(wordForms('  '), []);
});

test('a column that fills less than FIT_RATIO of the rows is not offered (35 of 40 is under 0.9)', () => {
  assert.equal(FIT_RATIO, 0.9);
  assert.deepEqual(findColumn(sheet(40, 35, 0), 'Price'), { kind: 'none', rows: 40 });
  assert.equal(findColumn(sheet(40, 36, 0), 'Price').kind, 'ask'); // 36 of 40 = 0.9
});

test('dates, words and n/a are not numbers; signs, thousands commas and decimals are', () => {
  const text = 'When,Note,Value\n2026-09-01,n/a,1200.5\n2026-09-02,x,-3\n2026-09-03,y,4\n';
  assert.deepEqual(findColumn(text, 'Price'), { kind: 'ask', column: 'Value', numbers: 3, rows: 3 });
});

test('no data rows: nothing fits', () => {
  assert.deepEqual(findColumn('Date,Amount\n', 'Price'), { kind: 'none', rows: 0 });
});

test('one number reader: a comma list and a glued currency sign are not numbers (the totals call them "not computed" too); a decimal-comma column and plain numbers are (spec-sheet-decimal)', () => {
  const col = (/** @type {string[]} */ cells) => findColumn(`When,Value\n${cells.map((c, i) => `2026-09-0${i + 1},"${c}"`).join('\n')}\n`, 'Price');
  assert.deepEqual(col(['12,50', '3,00', '4,25']), { kind: 'ask', column: 'Value', numbers: 3, rows: 3 }); // was 'none' under the interim strict reader (b44877d4); a decimal-comma column is a number column now
  assert.deepEqual(col(['1,2,3', '1,2,3', '1,2,3']), { kind: 'none', rows: 3 });
  assert.deepEqual(col(['$10', '$5', '$7']), { kind: 'none', rows: 3 });
  assert.deepEqual(col(['$1,234.50', '€10', '-$5']), { kind: 'none', rows: 3 });
  assert.deepEqual(col(['12', '8.50', '1,234']), { kind: 'ask', column: 'Value', numbers: 3, rows: 3 });
});

// A row is read by column position: these hold what reading it by header name answered.
test('a repeated header name reads the LAST column of that name, also where a row stops short of it', () => {
  // the first "Amount" holds numbers and the last holds words: the last one is read, so no column fits
  assert.deepEqual(findColumn('Amount,Item,Amount\n1,a,x\n2,b,y\n', 'Price'), { kind: 'none', rows: 2 });
  assert.deepEqual(findColumn('Amount,Item,Amount\nx,a,1\ny,b,2\n', 'Price'), { kind: 'tie', columns: ['Amount', 'Amount'], rows: 2 });
  assert.deepEqual(findColumn('Amount,Item,Amount\n1,a\n2,b\n', 'Price'), { kind: 'none', rows: 2 });
});

test('short, long, blank and quoted cells, and a ";" sheet with comma decimals', () => {
  const rows = (/** @type {number} */ n, /** @type {(i: number) => string} */ row) => Array.from({ length: n }, (_, i) => row(i + 1)).join('');
  // 9 of 10 rows hold a number (FIT_RATIO): one short row is still a fit, two are not
  assert.deepEqual(findColumn(`Item,Amount\n${rows(9, (i) => `a,${i}\n`)}a\n`, 'Price'), { kind: 'ask', column: 'Amount', numbers: 9, rows: 10 });
  assert.deepEqual(findColumn(`Item,Amount\n${rows(8, (i) => `a,${i}\n`)}a\na,  \n`, 'Price'), { kind: 'none', rows: 10 });
  // a cell past the header is no column's
  assert.deepEqual(findColumn('Item\na,1\nb,2\n', 'Price'), { kind: 'none', rows: 2 });
  assert.deepEqual(findColumn('Item;Amount\n"a;b";"1.234,50"\nc;12,50\n', 'Price'), { kind: 'ask', column: 'Amount', numbers: 2, rows: 2 });
});

test('the sheet prompt shows one cell per header column: empty where a row is short, the last column\'s for a repeated name', () => {
  const p = sheetPrompt({ jobLines: [{ n: 1, text: 'List', rules: [] }], label: 's', text: 'A,B,A\n1,2,3\n4\n5,6,7,8\n' });
  assert.ok(p.includes('A | B | A\n3 | 2 | 3\n |  | \n7 | 6 | 7\n'), p);
});
