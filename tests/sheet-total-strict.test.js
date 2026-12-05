// F356: the sumIf total reads a cell as a number only when it is a strict plain number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetTotalLines } from '../src/sheetclaims.js';

const totalOf = (cells) => {
  const tables = { t: { header: ['Amount'], rows: cells.map((c, i) => ({ rowNumber: i + 2, cells: [c] })) } };
  const checks = [{ rule: 'cells', op: 'sumIf', table: 't', column: 'Amount', claim: 'c' }];
  const claims = { c: { rows: cells.map((_, i) => i + 2) } };
  return sheetTotalLines(checks, claims, tables)[0];
};

test('F356 / spec-sheet-decimal: a decimal-comma column is totalled in its own style; a column mixing comma and dot is not computed', () => {
  assert.equal(totalOf(['12,50', '3,00']), 'Total of rows 2, 3: 15,50 (computed by code from the rows named)'); // was "not computed" under the interim strict reader (b44877d4)
  assert.match(totalOf(['12,50', '3.00']), /not computed \(row 2 has no number in the column "Amount"\)/);
});
test('F356: exponent and hex are not numbers', () => {
  assert.match(totalOf(['1e3']), /not computed \(row 2 /);
  assert.match(totalOf(['0x10']), /not computed \(row 2 /);
});
test('F356: thousands groups still sum', () => {
  assert.equal(totalOf(['1,234.50', ' 10 ']), 'Total of rows 2, 3: 1,244.50 (computed by code from the rows named)');
});
test('a currency sign is not a number: the total is not computed, so a $ / € column never sums', () => {
  assert.match(totalOf(['$1,234.50']), /not computed \(row 2 /);
  assert.match(totalOf(['€10']), /not computed \(row 2 /);
  assert.match(totalOf(['-$5']), /not computed \(row 2 /);
  assert.match(totalOf(['$-5']), /not computed \(row 2 /);
});
test('plain 12 / 8.50 / 1,234 sum to 1,254.50', () => {
  assert.equal(totalOf(['12', '8.50', '1,234']), 'Total of rows 2, 3, 4: 1,254.50 (computed by code from the rows named)');
});
