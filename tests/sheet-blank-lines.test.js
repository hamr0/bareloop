// An empty row refuses a sheet at the draft's start and at the run's start. Both doors must say so in memory bounded by the file: a blank line is one byte, a row of a wide sheet is not. $0.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, sheetTable } from '../src/csv.js';
import { emptyRowSentences } from '../src/sheetchecks.js';
import { buildSheetChecks } from '../src/sheetbuild.js';
import { refusalWords } from '../src/refusalwords.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'sheet-blank-lines-'));
after(() => rmSync(dir, { recursive: true, force: true }));

/** the sentences the look says for `csv` @param {string} csv */
const said = (csv) => emptyRowSentences(['sales'], { sales: sheetTable(parseCsv(csv)) });
/** measured on this machine, 100,000 rows: about 0.3 s reading the cells there are; 34 s reading every column over every row */
const FIND_BOUND_MS = 8000;
const many = (/** @type {string} */ list) => `More than one table detected in the sheet "sales": rows ${list} are empty. A sheet holds one table. Delete the empty rows, or put each table on its own sheet.`;
/** `3, 4, ..., 22` @param {number} from @param {number} to */
const upTo = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const listed = (/** @type {number[]} */ ns) => `${ns.slice(0, -1).join(', ')} and ${ns.at(-1)}`;
const sheet = (/** @type {string} */ gap) => `Item,Amount\nA,2\n${gap}B,4\n`;

test('20 empty rows are all named, as before', () => {
  assert.deepEqual(said(sheet('\n'.repeat(20))), [many(listed(upTo(3, 22)))]);
});

test('21 and very many empty rows name the first 20 and count the rest, whether they are blank lines or rows of separators', () => {
  const first = upTo(3, 22).join(', ');
  assert.deepEqual(said(sheet('\n'.repeat(21))), [many(`${first} and 1 more`)]);
  assert.deepEqual(said(sheet(',\n'.repeat(21))), [many(`${first} and 1 more`)]);
  assert.deepEqual(said(sheet('\n'.repeat(100_000))), [many(`${first} and 99,980 more`)]);
});

test('with blank lines and separator rows mixed, the 20 named are the first 20 of the sheet', () => {
  // rows 3-17 blank (15), 18-27 separators (10), 28-57 blank (30), 58 separators, then data
  const csv = sheet(`${'\n'.repeat(15)}${',\n'.repeat(10)}${'\n'.repeat(30)},\n`);
  assert.deepEqual(said(csv), [many(`${upTo(3, 22).join(', ')} and 36 more`)]);
  // a separator row after more than 20 blank lines is not one of the first 20
  assert.deepEqual(said(sheet(`,\n${'\n'.repeat(30)},\n`)), [many(`${upTo(3, 22).join(', ')} and 12 more`)]);
});

/** one door on `csv` in a child with a 512 MB heap @param {'draft'|'run'|'find'} door @param {string} file */
const inSmallHeap = (door, file) => JSON.parse(execFileSync(process.execPath, ['--max-old-space-size=512', join(HERE, 'sheet-blank-lines-world.mjs'), door, file], { encoding: 'utf8', timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'] }));

const WIDE = `${upTo(1, 1000).map((i) => `c${i}`).join(',')}\n${'\n'.repeat(100_000)}${upTo(1, 1000).map(() => '1').join(',')}\n`;
const LONG = `Item,Amount\n${'\n'.repeat(5 * 1024 * 1024 - 20)}B,4\n`;

for (const [name, csv, want] of /** @type {[string, string, string]} */ (/** @type {unknown} */ ([
  ['1000 columns and 100,000 blank lines', WIDE, many(`${upTo(2, 21).join(', ')} and 99,980 more`)],
  ['5 MB of almost only newlines', LONG, many(`${upTo(2, 21).join(', ')} and 5,242,840 more`)],
]))) {
  for (const door of /** @type {const} */ (['draft', 'run'])) {
    test(`${name}: the ${door === 'draft' ? 'draft' : 'run'} start refuses it in a 512 MB heap`, () => {
      const file = join(dir, `${door}-${csv.length}.csv`);
      writeFileSync(file, csv);
      assert.ok(statSync(file).size < 6 * 1024 * 1024);
      const r = inSmallHeap(door, file);
      assert.equal(r.calls, 0);
      assert.equal(r.said.length, 1);
      assert.ok(r.said[0].startsWith(want), r.said[0].slice(0, 400));
    });
  }
}

test('a file rule broken on more than 20 rows names the first 20 and counts the rest too', async () => {
  const csv = `Qty,Price,Total\n${'2,3,7\n'.repeat(25)}`;
  const lines = [{ n: 1, text: 'Check the sales', rules: ['Total is Qty times Price'] }];
  const check = { line: 1, rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Qty', b: 'Price', result: 'Total', covers: [1] };
  const built = await buildSheetChecks({ lines, tables: { sales: sheetTable(parseCsv(csv)) }, suggestions: [check] });
  assert.equal(built.ruleFails.length, 1);
  const f = built.ruleFails[0];
  assert.equal(refusalWords('sheet-rule', 'rows-break', { rows: f.rows, rule: f.text, line: f.line }),
    `Rows ${upTo(2, 21).join(', ')} and 5 more break your rule "Total is Qty times Price" (line 1). Fix rows ${upTo(2, 21).join(', ')} and 5 more in the sheet and draft again.`);
});

test('a file rule broken on exactly 20 rows names all of them, as before', async () => {
  const lines = [{ n: 1, text: 'Check the sales', rules: ['Total is Qty times Price'] }];
  const check = { line: 1, rule: 'table', table: 'sales', op: 'rowMath', fn: 'mul', a: 'Qty', b: 'Price', result: 'Total', covers: [1] };
  const built = await buildSheetChecks({ lines, tables: { sales: sheetTable(parseCsv(`Qty,Price,Total\n${'2,3,7\n'.repeat(20)}`)) }, suggestions: [check] });
  assert.deepEqual(built.ruleFails[0].rows, upTo(2, 21));
});

// The same bound for short rows under a wide header: a row is as long as its own cells, never the header's width.
const SHORT = `${upTo(1, 1000).map((i) => `c${i}`).join(',')}\n${'x\n'.repeat(100_000)}`;
const shortFile = () => { const file = join(dir, 'short-rows.csv'); writeFileSync(file, SHORT); return file; };

test('1000 columns and 100,000 one-cell rows: the draft goes past the empty-row look, asks the model and ends, in a 512 MB heap', () => {
  const r = inSmallHeap('draft', shortFile());
  // nothing here refuses a sheet with short rows at the draft: it is the run's start that does (the next test)
  assert.deepEqual({ ok: r.ok, stop: r.stop, said: r.said, calls: r.calls }, { ok: true, stop: 'unchanged', said: [], calls: 3 });
});

// bareguard tests the size (rows x header columns) before the shape, so this short-row sheet is told it is too big (signed words, 2026-12-25b)
test('1000 columns and 100,000 one-cell rows: the run start refuses it as too big, in a 512 MB heap', () => {
  const r = inSmallHeap('run', shortFile());
  assert.equal(r.calls, 0);
  assert.ok(r.said[0].startsWith('The sheet "sales" is too big to check: 100,000,000 cells, and the most is 500,000.'), r.said[0].slice(0, 300));
});

test('1000 columns and 100,000 one-cell rows: the column search reads the cells there are, not columns times rows', () => {
  const r = inSmallHeap('find', shortFile());
  assert.deepEqual(r.said, [{ kind: 'none', rows: 100_000 }]);
  assert.ok(r.ms < FIND_BOUND_MS, `${r.ms} ms`);
});
