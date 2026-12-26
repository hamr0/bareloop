// borrowed-from: fwdloop src/sheetchecks.js@v0.35.0 (M10b piece 1; docs/product/ITEM33-BUILD.md "Addendum 2026-11-17", S2). A sheet check is a bareguard `cells` / `table` check object, kept as DATA exactly as bareguard
// defines it (`rubricVocabulary`); bareloop has no check language of its own. What lives here, each once:
//   - `sheetCheckColumns`  every column name a check holds, read from bareguard's vocabulary (`columnAt` on each field; the code proves each is an exact header of the sheet);
//   - `sheetCheckReds`     the $0 test: bareguard's `checkTables` judges the checks over the drafting copy's tables; each problem comes back as a red naming the job line;
//   - `sheetCheckSentence` the plain words of one check, written from its typed fields (never from model text);
//   - `bareguardChecks`    the code-only fields (`covers`, `row`) cleaned off on the way into bareguard;
// Not copied (docs/product/ITEM33-BUILD.md S2): `sheetCoversReds` and `sheetCheckWordReds` (the build refuses the same things itself with `groundedLiterals`: src/sheetbuild.js) and `sheetCheckRows` (S4 shows the rows).
// Throws away: nothing is stored here; the sentence leaves out fields that do not change what the check says (id, claim, tolerance, valueKind).
// Third outcomes, each named, never silently fine: a sheet bareguard cannot read as a table (`tableSha` null: a row with another cell count than the header, a repeated header), a name with no drafting copy, a refusal by `createRubric`.

import {
  checkTables, tableSha, rubricVocabulary, createRubric, runTableChecks, renderGaps,
} from 'bareguard';
import { refusalWords, rowsNotNamed, ROWS_NAMED } from './refusalwords.js';
import { columnNumbers } from './sheetfind.js';

/** the bareguard rules a sheet check may use (`diff` is out of scope) */
export const SHEET_RULES = Object.freeze(['cells', 'table']);
/** most checks one step may carry */
export const MAX_SHEET_CHECKS = 20;

const isRec = (/** @type {unknown} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);

const V = /** @type {any} */ (rubricVocabulary);

/**
 * Every column name one check holds, read from bareguard's own vocabulary: each field of the check's rule that carries `columnAt` ("self": a name; "self.column": a cell
 * `{column, row}`; "each.column": a list of `{column}`; "each": a list of names). A row-math `b` of `{const}` is no column. bareguard owns which fields these are.
 * @param {any} check @returns {string[]}
 */
export function sheetCheckColumns(check) {
  if (!isRec(check)) return [];
  const out = [];
  for (const [k, f] of Object.entries(V.rules[check.rule]?.fields ?? {})) {
    const at = /** @type {any} */ (f).columnAt;
    const v = check[k];
    if (!at || v === undefined) continue;
    if (at === 'self') { if (typeof v === 'string') out.push(v); } else if (at === 'self.column') { if (isRec(v) && typeof v.column === 'string') out.push(v.column); } else if (Array.isArray(v)) for (const e of v) { if (at === 'each.column' ? isRec(e) && typeof e.column === 'string' : typeof e === 'string') out.push(at === 'each.column' ? e.column : e); }
  }
  return out;
}

/** the ops whose `column` bareguard reads as numbers (sumIf / countIf are graded as the rows check of their `where`: src/sheetclaims.js `gradedChecks`, so their own column is never read) */
const NUMBER_COLUMN_OPS = Object.freeze(['sum', 'average', 'averageIf', 'median', 'min', 'max', 'percentOfTotal', 'groupTotals', 'topN', 'allNumbers']);
/** the ops whose `column` is read as numbers only with valueKind 'number' */
const KIND_COLUMN_OPS = Object.freeze(['found', 'lookup', 'uniqueCount']);

/**
 * THE ONE decision (hamr 2026-12-07, bareguard 0.43 signs a decimal style per column, ruling #89): every column a check makes bareguard read as numbers while the sheet writes it with a decimal comma
 * (`columnNumbers(...).style === 'comma'`, src/sheetfind.js), once each, in reading order. The check is built with `decimals: [{column, decimal: ','}]` for exactly these columns and nothing for a dot column.
 * Number columns: the op's own column (NUMBER_COLUMN_OPS; found / lookup / uniqueCount with valueKind number), a row-math a / b / result, a `rows` keyColumn with valueKind number, and a `where` column under a number cmp.
 * @param {any} check @param {{header: string[], rows: {cells: string[]}[]}} table @returns {string[]}
 */
export function commaNumberColumns(check, table) {
  if (!isRec(check) || !isRec(table)) return [];
  /** @type {string[]} */
  const out = [];
  for (const name of numberReadColumns(check)) {
    const at = table.header.indexOf(name);
    if (at !== -1 && !out.includes(name) && columnNumbers(table.rows.map((r) => String(r.cells[at] ?? ''))).style === 'comma') out.push(name);
  }
  return out;
}

/**
 * The ONE list of the columns a check makes bareguard read as numbers, in reading order: the op's own column (NUMBER_COLUMN_OPS; found / lookup / uniqueCount with valueKind number), a row-math a / b / result,
 * a `rows` keyColumn with valueKind number, and a `where` column under a number cmp. A name the check carries, not checked against a header.
 * @param {any} check @returns {string[]}
 */
export function numberReadColumns(check) {
  if (!isRec(check)) return [];
  /** @type {string[]} */
  const read = [];
  if (NUMBER_COLUMN_OPS.includes(check.op)) read.push(check.column);
  if (KIND_COLUMN_OPS.includes(check.op) && check.valueKind === 'number') read.push(check.column);
  if (check.op === 'band' && !check.asOf) read.push(check.column);
  if (check.op === 'rows' && check.valueKind === 'number') read.push(check.keyColumn);
  if (check.op === 'rowMath') read.push(check.a, check.b, check.result);
  const numberCmps = V.rules[check.rule]?.fields?.where?.cmpKinds?.number ?? [];
  if (Array.isArray(check.where)) for (const w of check.where) if (isRec(w) && numberCmps.includes(w.cmp)) read.push(w.column);
  return read.filter((name) => typeof name === 'string');
}

/**
 * The two numbers an unclear cell (`12,500`) could be, the mark read as thousands first, then as the decimal; one number when only one style can read it (`1,250,000`). Read by `columnNumbers` (the one reader) beside a
 * clear cell of each style. @param {string} cell @returns {number[]}
 */
function readingsOf(cell) {
  const read = [columnNumbers([cell, '1.5']).values[0], columnNumbers([cell, '1,5']).values[0]];
  return [...new Set(read.filter((v) => v !== null))].sort((a, b) => Math.abs(b) - Math.abs(a));
}

/**
 * fwdloop M25 am1c: the first column a check reads as numbers that `columnNumbers` (the one reader) says is no number column. When its clear cells use both styles, `ways` is the first clear cell and the first of the
 * other style; else (only unclear cells like `1,250`) `cell` is the first one that could be two numbers, or the first one when none could.
 * @param {any} check @param {{header: string[], rows: {cells: string[]}[]}} table
 * @returns {{column: string, ways: [string, string]}|{column: string, cell: string, readings: number[]}|null}
 */
export function unclearNumberColumn(check, table) {
  if (!isRec(table)) return null;
  for (const name of numberReadColumns(check)) {
    const at = table.header.indexOf(name);
    if (at === -1) continue;
    const cells = table.rows.map((r) => String(r.cells[at] ?? '').trim());
    if (columnNumbers(cells).style !== null) continue;
    // a comma cell reads as one on its own; a dot cell is one that will not stand beside a comma cell
    const comma = cells.find((c) => columnNumbers([c]).style === 'comma');
    const dot = cells.find((c) => columnNumbers([c, '1,5']).style === null && columnNumbers([c]).style === 'dot');
    if (comma !== undefined && dot !== undefined) return { column: name, ways: cells.indexOf(comma) < cells.indexOf(dot) ? [comma, dot] : [dot, comma] };
    const unclear = cells.filter((c) => columnNumbers([c]).style === null);
    const cell = unclear.find((c) => readingsOf(c).length === 2) ?? unclear[0] ?? '';
    return { column: name, cell, readings: readingsOf(cell) };
  }
  return null;
}

/**
 * THE ONE owner of which sentence says `unclearNumberColumn`'s finding. The examples are the thousands reading of the cell, written without a mark and with two decimals in each style.
 * @param {NonNullable<ReturnType<typeof unclearNumberColumn>>} u @returns {string}
 */
export function unclearNumberWords(u) {
  if ('ways' in u) return refusalWords('sheet-build', 'two-decimal-styles', { column: u.column, first: u.ways[0], second: u.ways[1] });
  if (u.readings.length < 2) return refusalWords('sheet-build', 'unclear-mark', { column: u.column, cell: u.cell });
  const [whole, other] = u.readings;
  const english = whole.toLocaleString('en-US', { minimumFractionDigits: 2 });
  return refusalWords('sheet-build', 'unclear-numbers', { column: u.column, cell: u.cell, whole, other, english, european: english.replace(/[.,]/g, (m) => (m === ',' ? '.' : ',')) });
}

const CMP_WORDS = Object.freeze({
  gt: '>', gte: '>=', lt: '<', lte: '<=', eq: '=', before: 'before', after: 'after', dateOn: 'on', equals: 'is',
});

/** @param {any} w one `where` condition @returns {string} */
function conditionWords(w) {
  if (!isRec(w)) return '?';
  const col = String(w.column);
  const v = (/** @type {unknown} */ x) => (typeof x === 'string' ? `"${x}"` : String(x));
  if (w.cmp === 'between' || w.cmp === 'dateBetween') return `${col} between ${v(w.lo)} and ${v(w.hi)}`;
  if (w.cmp === 'empty') return `${col} is empty`;
  if (w.cmp === 'notEmpty') return `${col} is not empty`;
  const sym = /** @type {Record<string, string>} */ (CMP_WORDS)[w.cmp];
  return `${col} ${sym ?? String(w.cmp)} ${v(w.value)}`;
}

/** @param {any} check @returns {string} " where A > 1 and B is empty", or "" */
const whereWords = (check) => (Array.isArray(check.where) && check.where.length > 0 ? ` where ${check.where.map(conditionWords).join(' and ')}` : '');

/** @param {any} b one band @returns {string} */
const bandName = (b) => (isRec(b) ? String(b.name) : '?');

/** bareguard's row-math functions in words (`pct`: a as a percent of b); a test fails when bareguard gains one this table does not name */
const ROW_MATH_WORDS = Object.freeze({ add: 'plus', sub: 'minus', mul: 'times', div: 'divided by', pct: 'as a percent of' });

/**
 * THE ONE owner of what a check with `allowEmpty` does with a blank cell, read by the plan card, the worker's ask and the report line; "" for a check that does not allow blanks. bareguard gives `allowEmpty` to these
 * ops only (a test fails when it gains another). @param {any} check @returns {string} the phrase, without brackets
 */
function blankCellWords(check) {
  if (check.allowEmpty !== true) return '';
  switch (check.op) {
    case 'allNumbers':
    case 'allDates': return refusalWords('sheet-check', 'blank-allowed', {});
    // a blank operand reads as 0 (never a blank result); a constant `b` has no cell
    case 'rowMath': return refusalWords('sheet-check', 'blank-zero', { columns: [check.a, ...(isRec(check.b) ? [] : [check.b])] });
    case 'band':
    case 'daysSince': return refusalWords('sheet-check', 'blank-left-out', { column: typeof check.column === 'string' ? check.column : '' });
    default: return '';
  }
}

/** @param {string} words @returns {string} ` (words)`, or "" */
const bracketed = (words) => (words === '' ? '' : ` (${words})`);

/** @param {any} check a row-math check with a known `fn` @returns {string} `Total is Qty times Price on every row` */
function rowMathWords(check) {
  const b = isRec(check.b) ? check.b.const : check.b;
  const range = isRec(check.range) ? check.range : {};
  return refusalWords('sheet-check', 'row-math', {
    result: check.result, a: check.a, op: /** @type {Record<string, string>} */ (ROW_MATH_WORDS)[check.fn], b, from: range.from, to: range.to, where: whereWords(check), tolerance: check.tolerance,
    blank: blankCellWords(check),
  });
}

/** @param {any} check @returns {string} " from row 2 to row 9", or "" */
const rangeWords = (check) => (isRec(check.range) ? refusalWords('sheet-check', 'range', { from: check.range.from, to: check.range.to }) : '');

/** @param {any} c a date cell `{column, row}` @returns {string} */
const cellWords = (c) => refusalWords('sheet-check', 'date-cell', { column: c?.column, row: c?.row });

/** the words of one check's op, its row range and `where` included (`scope`, the ONE place they are said, so no caller adds them again), or "" for an op with no sentence @param {any} check @param {boolean} answer @returns {string} */
function opWords(check, answer) {
  const col = typeof check.column === 'string' ? check.column : '';
  const asOf = typeof check.asOf === 'string' ? ` as of ${check.asOf}` : '';
  const scope = `${rangeWords(check)}${whereWords(check)}`;
  const dateColumn = col || (isRec(check.cell) ? String(check.cell.column) : ''); // the column of a days count, the single-cell form included
  const bandWords = (/** @type {any} */ b) => (answer && isRec(b) ? refusalWords('sheet-check', 'band-limits', { name: b.name, gt: b.gt, gte: b.gte, lt: b.lt, lte: b.lte }) : bandName(b));
  switch (check.op) {
    case 'rows': return `rows${scope}`;
    case 'countIf': return `count of rows${scope}`;
    case 'count': return `count of ${col}${scope}`;
    case 'sumIf':
    case 'sum': return `sum of ${col}${scope}`;
    case 'averageIf':
    case 'average': return `average of ${col}${scope}`;
    case 'band': return `band on ${col}${asOf}: ${(Array.isArray(check.bands) ? check.bands : []).map(bandWords).join(', ')}${scope}`;
    case 'daysSince': return `days since ${col || (answer && isRec(check.cell) ? cellWords(check.cell) : 'a date cell')}${asOf}${scope}${refusalWords('sheet-check', 'later-below-zero', { column: dateColumn })}`;
    case 'noDuplicates': return `no duplicate ${col}${scope}`;
    case 'noEmpty': return `no empty ${col}${scope}`;
    case 'allNumbers': return `every ${col} is a number${scope}`;
    case 'allDates': return `every ${col} is a date${scope}`;
    case 'rowMath': return Object.hasOwn(ROW_MATH_WORDS, check.fn) ? rowMathWords(check) : '';
    // bareguard 0.44.0's cells `rowCount` is a claim (no n); the table `rowCount` keeps its words
    case 'rowCount': return check.rule === 'cells' ? `${refusalWords('sheet-check', 'row-count', {})}${scope}` : `the sheet has ${check.n} rows${scope}`;
    case 'noEmptyRows': return `${refusalWords('sheet-check', 'no-empty-rows', {})}${scope}`;
    case 'countEmpty': return refusalWords('sheet-check', 'count-blank', { column: col, scope });
    case 'median': return refusalWords('sheet-check', 'median', { column: col, scope });
    case 'min': return refusalWords('sheet-check', 'smallest', { column: col, scope });
    case 'max': return refusalWords('sheet-check', 'largest', { column: col, scope });
    case 'found': return refusalWords('sheet-check', 'found', { needle: check.valueKind === 'number' ? String(check.needle) : `"${check.needle}"`, column: col, scope });
    case 'lookup': return refusalWords('sheet-check', 'lookup', { column: col, keyColumn: check.keyColumn, keyValue: check.keyValue, scope });
    case 'topN': return refusalWords('sheet-check', 'top', { n: check.n, smallest: check.order === 'asc', column: col, allTied: check.ties === 'all', scope });
    case 'uniqueCount': return `${refusalWords('sheet-check', 'unique-count', { column: col, scope })}${refusalWords('sheet-check', 'blank-not-counted', {})}`;
    case 'duplicates': return refusalWords('sheet-check', 'duplicates', { column: col, scope });
    case 'groupTotals': return refusalWords('sheet-check', 'group-totals', { column: col, group: check.groupColumn, scope });
    case 'percentOfTotal': return refusalWords('sheet-check', 'percent-of-total', { column: col, range: rangeWords(check), where: whereWords(check) });
    case 'daysBetween': return refusalWords('sheet-check', 'days-between', { from: cellWords(check.from), to: cellWords(check.to) });
    case 'earliest': return refusalWords('sheet-check', 'earliest', { column: col, scope });
    case 'latest': return refusalWords('sheet-check', 'latest', { column: col, scope });
    default: return '';
  }
}

/**
 * The report's line for a passed file check that holds `~` rules: "checked on all N rows" only when the check looked at every row; a check with a row range or a `where` says which rows it looked at, and no count.
 * @param {any} check @param {string} rule the covered rules' words @param {number} rows the sheet's data row count @returns {string}
 */
export function fileRuleSentence(check, rule, rows) {
  const where = whereWords(check);
  const notes = { tolerance: check.tolerance, blank: blankCellWords(check) };
  if (!isRec(check.range) && where === '') return refusalWords('sheet-rule', 'checked-all', { rule, rows, ...notes });
  return refusalWords('sheet-rule', 'checked-only', { rule, from: check.range?.from, to: check.range?.to, where, ...notes });
}

/**
 * The plain words of ONE sheet check, written from its typed fields (never from model text). The ONE function; the plan card, the readout, the Checked
 * list and the worker's goal (src/sheetclaims.js `sheetBrief`) all call it. A row range and a `where` are always said, to every reader, and so is what an `allowEmpty` check does with a blank cell ({@link blankCellWords}). `answer` is the goal's ask: what a worker needs to know what to answer, so it also says each band's limits, the date cell,
 * which way a band's days count, the blank cells a count leaves out and that a date is written as the sheet writes it. An op with no sentence of its own reads `<rule> <op> on <column>` plus its row range and conditions, so a check can never be shown as nothing.
 * @param {any} check a bareguard cells / table check object @param {{answer?: boolean}} [opts] @returns {string}
 */
export function sheetCheckSentence(check, opts) {
  if (!isRec(check)) return refusalWords('sheet-check', 'unreadable', {});
  const answer = opts?.answer === true;
  const col = typeof check.column === 'string' ? check.column : '';
  const words = opWords(check, answer);
  if (words === '') return `${check.rule} ${check.op}${col ? ` on ${col}` : ''}${rangeWords(check)}${whereWords(check)}`;
  // row math says its blanks inside its own notes (`rowMathWords`); every other check says them once, here
  const blank = check.op === 'rowMath' ? '' : bracketed(blankCellWords(check));
  if (!answer) return `${words}${blank}`;
  const days = check.op === 'band' && typeof check.asOf === 'string' ? refusalWords('sheet-check', 'band-days', { column: col, asOf: check.asOf }) : '';
  const counted = check.op === 'count' ? refusalWords('sheet-check', 'blank-not-counted', {}) : '';
  const date = check.op === 'earliest' || check.op === 'latest' || (check.op === 'lookup' && check.valueKind === 'date') ? refusalWords('sheet-check', 'date-as-written', {}) : '';
  return `${words}${days}${counted}${blank}${date}`;
}

/**
 * A built check may carry bareloop's own `covers` (the numbers of the job line's `~` rules it verifies).
 * bareguard does not know it, so the checks are cleaned HERE, the ONE place, on the way into bareguard (`createRubric` at sign time and at run time).
 * `row` (bareloop's own typed tag of a check code made an `[agent]` row, or of code's own `[default]` check) is cleaned here too.
 * @param {any[]} checks @returns {any[]} a copy without `covers` and `row`
 */
export function bareguardChecks(checks) {
  return checks.map((c) => { if (!isRec(c) || !('covers' in c || 'row' in c)) return c; const { covers: _kept, row: _row, ...rest } = c; return rest; });
}

/**
 * THE ONE owner of "bareguard gives this sheet no table because it is over its cell cap": the person's sentence, with the sheet's cells (rows x columns) and bareguard's own limit; null for a sheet within it
 * (its `tableSha` is then null for its shape, and the caller says that). The run start and the line checks ask when `tableSha` is null or bareguard says `unreadable-table`; the drafting start look (src/authorjob.js) asks of every CSV input. bareguard tests the size before the shape.
 * @param {{header: string[], rows: any[]}} table @param {string} name the sheet's input label @returns {string|null}
 */
export function sheetTooBigWords(table, name) {
  const most = V.cells.tableMaxCells;
  const cells = Math.max(table.header.length * table.rows.length, table.header.length); // a header alone can be over the cap
  return cells > most ? refusalWords('sheet-table', 'too-big', { table: name, cells, most }) : null;
}

/**
 * The $0 test of one line's sheet checks: bareguard's `checkTables` is given the checks and the signed fingerprint of each sheet they read
 * (`tableSha` of the drafting copy's table) and returns every problem; each becomes a red that names the job line (and the check) in bareloop's words. A sheet with no
 * saved copy, a sheet bareguard cannot read as a table, or a column that is no header of its sheet is reported first; a check bareguard refuses only when none of those is.
 * Never throws.
 * @param {any[]} checks the step's `close.sheet` (already known to be a list of objects) @param {number} line the job line the step comes from
 * @param {Record<string, {header: string[], rows: any[]}>} tables the drafting copy's table of each sheet role @returns {string[]} reds, each naming the line
 */
export function sheetCheckReds(checks, line, tables) {
  const at = `line ${line}:`;
  /** @type {Map<string, string>} */
  const shas = new Map();
  for (const c of checks) if (isRec(c) && typeof c.table === 'string' && !shas.has(c.table)) shas.set(c.table, (tables[c.table] ? tableSha(tables[c.table]) : null) ?? '0'.repeat(64));
  const inputs = [...shas].map(([name, sha256]) => ({ name, sha256 }));
  const problems = checkTables({ schema: 1, goal: `line ${line}`, inputs, checkpoints: { sheet: { gating: true, checks: bareguardChecks(checks) } }, maxReds: 3 }, tables);
  const reds = [];
  const seen = new Set();
  /** @param {string} name @param {string} table */
  const columnRed = (name, table) => refusalWords('sheet-column', 'not-real', { at, name, table, columns: tables[table].header.map((h) => `'${h}'`).join(', ') });
  for (const p of problems) {
    const key = `${p.kind}\u0000${p.table}`;
    if (p.kind === 'no-table' && !seen.has(key)) reds.push(refusalWords('sheet-check', 'no-table', { at, table: p.table }));
    else if (p.kind === 'unreadable-table' && !seen.has(key)) {
      const big = sheetTooBigWords(tables[String(p.table)], String(p.table));
      reds.push(big === null ? refusalWords('sheet-check', 'unreadable-table', { at, table: p.table }) : `${at} ${big}`);
    }
    else if (p.kind === 'not-a-column') reds.push(columnRed(String(p.column), String(p.table)));
    else if (p.kind === 'refused' && typeof p.index === 'number' && isRec(checks[p.index]) && tables[checks[p.index].table]) {
      // bareguard names no column of a check it refuses; the person is told the wrong column first, as before
      for (const name of sheetCheckColumns(checks[p.index])) if (!tables[checks[p.index].table].header.includes(name)) reds.push(columnRed(name, checks[p.index].table));
    }
    seen.add(key);
  }
  if (reds.length > 0) return reds;
  const refused = problems.find((p) => p.kind === 'refused' || p.kind === 'sha-mismatch');
  if (refused) {
    const msg = String(refused.message ?? refused.kind).replace(/^invalid rubric: /, '');
    reds.push(refusalWords('sheet-check', 'refused', { at, id: typeof refused.id === 'string' ? refused.id : undefined, message: msg }));
  }
  return reds;
}

/** @param {unknown[]} items bareguard's row items (the number before any `:`) @returns {number[]} the sheet's row numbers, once each, sorted; [] when any is no number */
const rowNumbers = (items) => {
  const nums = items.map((i) => Number.parseInt(String(i), 10));
  return nums.every(Number.isInteger) ? [...new Set(nums)].sort((a, b) => a - b) : [];
};

/**
 * The ONE owner of the words of a sheet gap bareguard has no sentence for (fwdloop M25 am1f: an `empty-rows` gap reads bareloop's sentence, from its typed row items and the sheet its check reads, always named:
 * a gap carries no table of its own, so the caller hands the check's `table`). Null for every other gap: it keeps its own words.
 * @param {any} gap @param {unknown} table the `table` of the check the gap belongs to @param {number} [leftOut] blank lines the table holds no row for (src/csv.js `sheetTable`) @returns {string|null}
 */
export function sheetGapWords(gap, table, leftOut = 0) {
  if (gap?.kind !== 'empty-rows' || !Array.isArray(gap.items) || typeof table !== 'string') return null;
  const rows = rowsToName([gap], leftOut);
  return rows.length > 0 ? refusalWords('sheet-rule', 'empty-rows', { rows, table }) : null;
}

/**
 * THE ONE maker of the row list a person reads: the gaps' rows, sorted, the first `ROWS_NAMED`; when there are more, one last entry says how many (`99,980 more`), so the sentence joins it like any list. The count holds
 * what is not listed: bareguard lists only the first items of a gap (`itemsTotal`), and an empty-row gap's table may leave blank lines out (`leftOut`).
 * @param {any[]} gaps each with `items` @param {number} [leftOut] @returns {(number|string)[]}
 */
function rowsToName(gaps, leftOut = 0) {
  const rows = rowNumbers(gaps.flatMap((g) => g.items));
  const unlisted = gaps.reduce((n, g) => n + (typeof g.itemsTotal === 'number' ? g.itemsTotal - g.items.length : 0) + (g.kind === 'empty-rows' ? leftOut : 0), 0);
  const rest = rows.length + unlisted - ROWS_NAMED;
  return rest > 0 && rows.length > 0 ? [...rows.slice(0, ROWS_NAMED), rowsNotNamed(rest)] : rows;
}

/**
 * The empty-row look (fwdloop M25 am1f / am1g), at $0 before any model call: each `noEmptyRows` check on its sheet, the person's sentences once each.
 * @param {string[]} roles the sheets to look at @param {Record<string, {header: string[], rows: any[]}>} tables by input label @returns {string[]}
 */
export function emptyRowSentences(roles, tables) {
  return [...new Set(roles.flatMap((table) => tableCheckFailsOnInput({ id: 'empty', rule: 'table', table, op: 'noEmptyRows' }, tables)?.what ?? []))];
}

/**
 * The ONE place a `table` check is run on a sheet outside the close: the draft's sheet (M10b am5, fwdloop M25 am1b). A table check judges the sheet itself, so bareguard's `runTableChecks` (the run's own
 * evaluation path) can run it at $0, no model, no answer. Only a `red` verdict counts: a sheet bareguard cannot read as a table, or a rubric it refuses, is `null` here (`sheetCheckReds` has said so).
 * `rows` are the failing rows' sheet numbers, sorted, from the gaps' typed `items`; none when a gap names no row (a row count). `what` is bareguard's words without the check's id.
 * `rows` is the list a person reads (`rowsToName`): past `ROWS_NAMED` it ends with the words of the rest.
 * @param {any} check a table check with an id @param {Record<string, {header: string[], rows: any[], blankRowsLeftOut?: number}>} tables @returns {{what: string, rows: (number|string)[]}|null}
 */
export function tableCheckFailsOnInput(check, tables) {
  if (!isRec(check) || check.rule !== 'table' || typeof check.table !== 'string' || !isRec(tables[check.table])) return null;
  const sha = tableSha(tables[check.table]);
  if (sha === null) return null;
  /** @type {any} */
  let row;
  try {
    const rubric = createRubric({ schema: 1, goal: 'sheet', inputs: [{ name: check.table, sha256: sha }], checkpoints: { sheet: { gating: true, checks: bareguardChecks([check]) } }, maxReds: 3 });
    row = runTableChecks(rubric, 'sheet', { [check.table]: tables[check.table] }).find((r) => r.id === check.id);
  } catch { return null; }
  if (row?.verdict !== 'red') return null;
  const gaps = Array.isArray(row.gaps) ? row.gaps : [];
  const named = gaps.length > 0 && gaps.every((/** @type {any} */ g) => Array.isArray(g.items) && g.items.length > 0);
  const said = gaps.map((/** @type {any} */ g) => sheetGapWords(g, check.table, tables[check.table].blankRowsLeftOut)).find((w) => w !== null) ?? renderGaps(gaps);
  return { what: said.startsWith(`${check.id}: `) ? said.slice(check.id.length + 2) : said, rows: named ? rowsToName(gaps, tables[check.table].blankRowsLeftOut) : [] };
}
