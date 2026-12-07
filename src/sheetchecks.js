// borrowed-from: fwdloop src/sheetchecks.js@v0.35.0 (M10b piece 1; docs/product/ITEM33-BUILD.md "Addendum 2026-11-17", S2). A sheet check is a bareguard `cells` / `table` check object, kept as DATA exactly as bareguard
// defines it (`rubricVocabulary`); bareloop has no check language of its own. What lives here, each once:
//   - `sheetCheckColumns`  every column name a check holds, read from bareguard's vocabulary (`columnAt` on each field; the code proves each is an exact header of the sheet);
//   - `sheetCheckReds`     the $0 test: bareguard's `checkTables` judges the checks over the drafting copy's tables; each problem comes back as a red naming the job line;
//   - `sheetCheckSentence` the plain words of one check, written from its typed fields (never from model text);
//   - `bareguardChecks`    the code-only fields (`covers`, `row`) cleaned off on the way into bareguard;
//   - `sheetNoClaimReds`   a stage-shape red for S3: a stage whose checks are ALL table checks has nothing to answer.
// Not copied (docs/product/ITEM33-BUILD.md S2): `sheetCoversReds` and `sheetCheckWordReds` (the build refuses the same things itself with `groundedLiterals`: src/sheetbuild.js) and `sheetCheckRows` (S4 shows the rows).
// Throws away: nothing is stored here; the sentence leaves out fields that do not change what the check says (id, claim, range, tolerance, valueKind).
// Third outcomes, each named, never silently fine: a sheet bareguard cannot read as a table (`tableSha` null: a row with another cell count than the header, a repeated header), a name with no drafting copy, a refusal by `createRubric`.

import { checkTables, tableSha, rubricVocabulary } from 'bareguard';
import { refusalWords } from './refusalwords.js';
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
  const read = [];
  if (NUMBER_COLUMN_OPS.includes(check.op)) read.push(check.column);
  if (KIND_COLUMN_OPS.includes(check.op) && check.valueKind === 'number') read.push(check.column);
  if (check.op === 'band' && !check.asOf) read.push(check.column);
  if (check.op === 'rows' && check.valueKind === 'number') read.push(check.keyColumn);
  if (check.op === 'rowMath') read.push(check.a, check.b, check.result);
  const numberCmps = V.rules[check.rule]?.fields?.where?.cmpKinds?.number ?? [];
  if (Array.isArray(check.where)) for (const w of check.where) if (isRec(w) && numberCmps.includes(w.cmp)) read.push(w.column);
  /** @type {string[]} */
  const out = [];
  for (const name of read) {
    const at = typeof name === 'string' ? table.header.indexOf(name) : -1;
    if (at !== -1 && !out.includes(name) && columnNumbers(table.rows.map((r) => String(r.cells[at] ?? ''))).style === 'comma') out.push(name);
  }
  return out;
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

/**
 * The plain words of ONE sheet check, written from its typed fields (never from model text). The ONE function; the plan card, the readout and the Checked
 * list all call it. An op with no sentence of its own reads `<rule> <op> on <column>` plus its conditions, so a check can never be shown as nothing.
 * @param {any} check a bareguard cells / table check object @returns {string}
 */
export function sheetCheckSentence(check) {
  if (!isRec(check)) return refusalWords('sheet-check', 'unreadable', {});
  const col = typeof check.column === 'string' ? check.column : '';
  const asOf = typeof check.asOf === 'string' ? ` as of ${check.asOf}` : '';
  switch (check.op) {
    case 'rows': return `rows${whereWords(check)}`;
    case 'countIf': return `count of rows${whereWords(check)}`;
    case 'count': return `count of ${col}`;
    case 'sumIf': return `sum of ${col}${whereWords(check)}`;
    case 'sum': return `sum of ${col}`;
    case 'averageIf': return `average of ${col}${whereWords(check)}`;
    case 'average': return `average of ${col}`;
    case 'band': return `band on ${col}${asOf}: ${(Array.isArray(check.bands) ? check.bands : []).map(bandName).join(', ')}${whereWords(check)}`;
    case 'daysSince': return `days since ${col || 'a date cell'}${asOf}${whereWords(check)}`;
    case 'noDuplicates': return `no duplicate ${col}`;
    case 'noEmpty': return `no empty ${col}`;
    case 'allNumbers': return `every ${col} is a number`;
    case 'allDates': return `every ${col} is a date`;
    case 'rowCount': return `the sheet has ${check.n} rows`;
    default: return `${check.rule} ${check.op}${col ? ` on ${col}` : ''}${whereWords(check)}`;
  }
}

/**
 * A built check may carry bareloop's own `covers` (the numbers of the job line's `~` rules it verifies).
 * bareguard does not know it, so the checks are cleaned HERE, the ONE place, on the way into bareguard (`createRubric` at sign time and at run time).
 * `row` (bareloop's own typed tag of a check code made an `[agent]` row) is cleaned here too.
 * @param {any[]} checks @returns {any[]} a copy without `covers` and `row`
 */
export function bareguardChecks(checks) {
  return checks.map((c) => { if (!isRec(c) || !('covers' in c || 'row' in c)) return c; const { covers: _kept, row: _row, ...rest } = c; return rest; });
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
    else if (p.kind === 'unreadable-table' && !seen.has(key)) reds.push(refusalWords('sheet-check', 'unreadable-table', { at, table: p.table }));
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

/**
 * A stage whose sheet checks are ALL `table` checks has nothing to answer (a table check judges the sheet itself and carries no claim), so the
 * step would be asked for nothing. Refused at $0, naming the line. @param {any[]} checks @param {number} line @returns {string[]}
 */
export function sheetNoClaimReds(checks, line) {
  if (checks.length === 0 || !checks.every((c) => isRec(c) && c.rule === 'table')) return [];
  return [refusalWords('sheet-check', 'no-claim', { line })];
}
