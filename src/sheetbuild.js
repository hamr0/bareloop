// borrowed-from: fwdloop src/sheetbuild.js@v0.35.0 (M17 am2 + am3 + am5 + am7; docs/product/ITEM33-BUILD.md "Addendum 2026-11-17", S2): the ONE builder of the sheet checks of a line. The AI never writes a sheet check: what it
// sends in the row-edit reply's `sheetChecks` is read here only as a typed SUGGESTION (bareguard's rule fields plus the `covers` numbers); code refuses or builds every one on bareguard's shapes and writes the check itself.
//   refusals (each by bareguard, in this order): the vocabulary (rule, op), the line's sheets, the schema (a field of the rule), `columnAt` (a column of the sheet's header), `checkTables` (and its problems),
//   `groundedLiterals` (a number or date in the person's own words), `claimSchema` (an answer box), `unclearNumbers` (fwdloop M25 am1c, code's own: a column read as numbers that is no number column), and for a
//   `table` check `runTableChecks` on the sheet frozen at draft time. A failing `table` check that covers a `~` rule is no refusal: it is listed in `ruleFails` and the draft stops (M25 am1b).
//   placement: every suggestion that passes all of them is BUILT. A cells (answer) check is placed before a table check, then in the order sent. A check is a RULE ROW's check when none of the rules it
//   covers is held by an earlier rule row, else (or when it covers no rule) its own `[agent]` row. A `table` (file) check is placed by the same rule (fwdloop M25 am1): the `~` rule it covers is checked by code on
//   the input sheet and is the person's `[you]` row. A `table` check that covers no free rule is its own `[agent]` row covering nothing. Nothing is hidden; nothing sits beside a rule's row.
// One writer per field: `id`, `claim`, `covers` and `table` (when absent and the line reads one sheet) are assigned here. A rule row's id is `l<line>r<rules>`, an agent row's `l<line>a<k>`; the claim is the id.
// What this throws away: a suggestion's `id`, `claim`, `text` (and its `covers`: an agent row's is only the rule no rule row holds); a refused suggestion's check (only its reason is kept, on the rules it named).
// Third outcomes, named: a suggestion that is not an object, names no rule or op bareguard has, a table it cannot read, a column that is no header, a line that is no sheet line: refused with that helper's words, and
// listed in `refused`; a rule that no check holds is Not checked with the last refusal that named it, or the no-pick sentence (`NO_VALUE_WHY`).
// Adapted: fwd's `buildSheetChecks` rewrote a declaration's `close.sheet`; bareloop has no such declaration (the checks live in the stage S3 builds), so it takes the suggestions and the sheet lines and returns the
// built result as data. fwd's `tableChecksFailingOnInput` read a declaration the same way; here it is `tableCheckFailsOnInput` (src/sheetchecks.js) over one check.
import { rubricVocabulary, claimSchema, groundedLiterals } from 'bareguard';
import { SHEET_RULES, sheetCheckColumns, sheetCheckReds, bareguardChecks, commaNumberColumns, unclearNumberColumn, tableCheckFailsOnInput } from './sheetchecks.js';
import { isColumnChoiceRule } from './sheetoffer.js';
import { wordsSaidOn } from './rubricstep.js';
import { lineRules } from './jobline.js';
import { refusalWords } from './refusalwords.js';

const V = /** @type {any} */ (rubricVocabulary);
const isRec = (/** @type {unknown} */ v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/** the fields of a suggestion code does not read: it names every check itself */
export const SUGGESTION_DROPPED = Object.freeze(['id', 'claim', 'text', 'covers']);

/** why a `~` rule no check holds is Not checked, when no suggestion named it (hamr 2026-11-17: judged at Accept, not at an Ask) */
export const NO_VALUE_WHY = refusalWords('sheet-build', 'no-check', {});

/**
 * @param {any} ai a suggestion as the AI sent it @returns {{covers: number[], fields: Record<string, any>}}
 */
export function toSuggestion(ai) {
  /** @type {Record<string, any>} */
  const fields = {};
  if (isRec(ai)) for (const [k, v] of Object.entries(ai)) if (!SUGGESTION_DROPPED.includes(k)) fields[k] = v;
  return { covers: isRec(ai) && Array.isArray(ai.covers) ? ai.covers : [], fields };
}

/**
 * @typedef {{check: any, covers: number[]}} Placed
 * @typedef {{line: number, rule: number, text: string, table: string, what: string, rows: (number|string)[]}} RuleFail a file check a `~` rule holds that already fails on the draft's sheet (fwdloop M25 am1b); one per rule it covers
 * @typedef {{rule: number, text: string, state: 'built'|'column'|'agent-row'|'not-checked', reason: string|null, id: string|null}} RuleState
 * Code's own `$` `[default]` checks of a line (fwdloop M25 am1a + am1e), `row: 'default'`, covering no rule, never droppable: `l<line>d1`, the row count the worker answers (bareguard `rowCount` claim, no column), and
 * `l<line>d2`, `noEmptyRows`. `defaultRows` always carries both; `checks` carries `d1` only while a file check stands and no cells check does (a step with no answer would otherwise be asked for nothing).
 * The check block asks again after Drop / Add (src/checkblock.js `buildSheetPartOf`), through {@link defaultChecksFor}.
 * @param {{line: {n: number, text?: string, rules?: string[], rule?: string}, tables: Record<string, {header: string[], rows: any[]}>, suggestions: any[]}} o
 * @returns {Promise<{rows: RuleState[], ruleRows: Placed[], agentRows: Placed[], defaultRows: Placed[], checks: any[], refused: {helper: string, why: string}[], ruleFails: RuleFail[]}>}
 */
export async function buildSheetLine({ line, tables, suggestions }) {
  const rules = lineRules(line);
  const roles = Object.keys(tables);
  const words = wordsSaidOn({ text: line.text, rules });
  /** @type {{helper: string, why: string}[]} */
  const refused = [];
  /** @type {Map<number, string>} */
  const refusedFor = new Map();
  /** @type {RuleFail[]} */
  const ruleFails = [];
  /** @type {{nums: number[], fields: Record<string, any>}[]} */
  const buildable = [];
  for (const src of suggestions) {
    const s = toSuggestion(src);
    const nums = [...new Set(s.covers)].filter((n) => Number.isInteger(n) && n >= 1 && n <= rules.length && !isColumnChoiceRule(rules[n - 1])).sort((a, b) => a - b);
    const refuse = (/** @type {string} */ helper, /** @type {string} */ why, /** @type {string} */ said = refusalWords('sheet-build', 'suggestion-refused', { helper, why })) => { refused.push({ helper, why }); for (const n of nums) if (!refusedFor.has(n)) refusedFor.set(n, said); };
    const f = s.fields;
    if (!SHEET_RULES.includes(f.rule) || !isRec(V.rules[f.rule]?.ops) || !Object.hasOwn(V.rules[f.rule].ops, f.op)) { refuse('vocabulary', refusalWords('sheet-build', 'no-op', { rule: String(f.rule), op: String(f.op) })); continue; }
    const role = typeof f.table === 'string' ? f.table : roles.length === 1 ? roles[0] : null;
    if (role === null || !roles.includes(role)) { refuse('tables', refusalWords('sheet-build', 'not-one-of-sheets', { table: String(f.table) })); continue; }
    // `line` is the reply's own routing field (src/sheetoffer.js `sheetSuggestProp`), read by buildSheetChecks, never part of a check
    // `decimals` is code's alone: a model-supplied one is dropped, and exactly the comma columns the check reads as numbers are signed below
    const { line: _line, decimals: _own, ...own } = f;
    /** @type {Record<string, any>} */
    const check = { ...own, table: role };
    const bad = Object.keys(check).filter((k) => k !== 'rule' && !Object.hasOwn(V.rules[f.rule].fields, k));
    if (bad.length > 0) { refuse('schema', refusalWords('sheet-build', 'bad-field', { fields: bad.join(', '), rule: f.rule })); continue; }
    const commaCols = commaNumberColumns(check, tables[role]);
    if (commaCols.length > 0) check.decimals = commaCols.map((column) => ({ column, decimal: ',' }));
    const probe = { id: 'probe', ...check, ...(f.rule === 'cells' ? { claim: 'probe' } : {}) };
    const cols = sheetCheckColumns(probe).filter((c) => !tables[role].header.includes(c));
    if (cols.length > 0) { refuse('columnAt', refusalWords('sheet-build', 'not-a-column', { column: cols[0], table: role })); continue; }
    const reds = sheetCheckReds([probe], line.n, tables);
    if (reds.length > 0) { refuse('checkTables', reds[0].replace(/^line \d+: /, '')); continue; }
    const miss = groundedLiterals(bareguardChecks([probe])[0], words).missing;
    if (miss.length > 0) { refuse('groundedLiterals', refusalWords('sheet-build', 'not-in-words', { kind: miss[0].kind, value: JSON.stringify(miss[0].value), path: miss[0].path })); continue; }
    if (f.rule === 'cells' && claimSchema(bareguardChecks([probe])[0]) === null) { refuse('claimSchema', refusalWords('sheet-build', 'no-answer-box', {})); continue; }
    // fwdloop M25 am1c: the person reads this one as the rule's reason, so it is the sentence alone, with no helper name in front
    const unclear = unclearNumberColumn(probe, tables[role]);
    if (unclear !== null) { const why = refusalWords('sheet-build', 'unclear-numbers', { column: unclear.column, cell: unclear.cell }); refuse('unclearNumbers', why, why); continue; }
    const fail = f.rule === 'table' ? tableCheckFailsOnInput(probe, tables) : null;
    if (fail !== null && nums.length > 0) { for (const n of nums) ruleFails.push({ line: line.n, rule: n, text: rules[n - 1], table: role, what: fail.what, rows: fail.rows }); continue; }
    if (fail !== null) { refuse('runTableChecks', refusalWords('sheet-build', 'table-fails', {})); continue; }
    buildable.push({ nums, fields: check });
  }
  // placement: answer (cells) checks first, then the order sent (a stable sort)
  const order = buildable.map((b, i) => ({ b, i })).sort((x, y) => (x.b.fields.rule === 'cells' ? 0 : 1) - (y.b.fields.rule === 'cells' ? 0 : 1) || x.i - y.i).map((x) => x.b);
  /** @type {Map<number, string>} */
  const held = new Map();
  /** @type {Map<number, string>} */
  const coveredByAgent = new Map();
  /** @type {Placed[]} */
  const ruleRows = [];
  /** @type {Placed[]} */
  const agentRows = [];
  for (const b of order) {
    const asRule = b.nums.length > 0 && b.nums.every((n) => !held.has(n) && !coveredByAgent.has(n));
    const id = asRule ? `l${line.n}r${b.nums.join('_')}` : `l${line.n}a${agentRows.length + 1}`;
    // an [agent] row shows only a rule no rule row holds and no earlier [agent] row shows (never shown nowhere, never two rows); `row: 'agent'` is the tag's own typed field
    const shown = asRule ? b.nums : b.fields.rule === 'table' ? [] : b.nums.filter((n) => !held.has(n) && !coveredByAgent.has(n));
    const check = { id, ...b.fields, ...(b.fields.rule === 'cells' ? { claim: id } : {}), covers: shown, ...(asRule ? {} : { row: 'agent' }) };
    if (asRule) { for (const n of b.nums) held.set(n, id); ruleRows.push({ check, covers: b.nums }); } else { for (const n of shown) coveredByAgent.set(n, id); agentRows.push({ check, covers: shown }); }
  }
  /** @type {RuleState[]} */
  const rows = rules.map((text, i) => {
    const n = i + 1;
    if (isColumnChoiceRule(text)) return { rule: n, text, state: 'column', reason: null, id: null };
    if (held.has(n)) return { rule: n, text, state: 'built', reason: null, id: /** @type {string} */ (held.get(n)) };
    if (coveredByAgent.has(n)) return { rule: n, text, state: 'agent-row', reason: null, id: /** @type {string} */ (coveredByAgent.get(n)) };
    return { rule: n, text, state: 'not-checked', reason: refusedFor.get(n) ?? NO_VALUE_WHY, id: null };
  });
  const own = [...ruleRows, ...agentRows].map((p) => p.check);
  /** @type {Placed[]} */
  const defaultRows = own.length === 0 ? [] : [
    { check: { id: `l${line.n}d1`, rule: 'cells', table: own[0].table, claim: `l${line.n}d1`, op: 'rowCount', covers: [], row: 'default' }, covers: [] },
    { check: { id: `l${line.n}d2`, rule: 'table', table: own[0].table, op: 'noEmptyRows', covers: [], row: 'default' }, covers: [] },
  ];
  return { rows, ruleRows, agentRows, defaultRows, checks: [...own, ...defaultChecksFor(defaultRows, own)], refused, ruleFails };
}

/**
 * Which of code's own checks stand beside `checks` (the one rule of am1e): none with no check; the row count only while no cells check stands; `no empty rows` always.
 * @param {Placed[]} defaultRows @param {any[]} checks the rule and agent checks that stand @returns {any[]}
 */
export function defaultChecksFor(defaultRows, checks) {
  if (checks.length === 0) return [];
  const answered = checks.some((c) => c.rule === 'cells');
  return defaultRows.map((p) => p.check).filter((c) => c.rule !== 'cells' || !answered);
}

/**
 * Build the checks of every sheet line from the reply's suggestions, each routed to its job line by its own `line`. Every sheet line in `lines` gets a result, a line with no suggestion included (its rules are
 * then Not checked with the no-pick sentence, never silently nothing). A suggestion that names no sheet line, or is not an object, is refused and listed with its helper.
 * @param {{lines: {n: number, text?: string, rules?: string[], rule?: string}[], tables: Record<string, {header: string[], rows: any[]}>, suggestions: any[]}} o
 * @returns {Promise<{built: Record<number, Awaited<ReturnType<typeof buildSheetLine>>>, checks: any[], notChecked: Record<string, string>, refused: {line: number|null, helper: string, why: string}[], ruleFails: RuleFail[]}>}
 * `ruleFails`: the draft stops on any (src/authorflow.js). `notChecked`: `line N: "rule"` -> the refusal that named it (or `NO_VALUE_WHY`), for each rule of a sheet line that no check holds
 */
export async function buildSheetChecks({ lines, tables, suggestions }) {
  /** @type {Record<number, Awaited<ReturnType<typeof buildSheetLine>>>} */
  const built = {};
  /** @type {Record<string, string>} */
  const notChecked = {};
  /** @type {{line: number|null, helper: string, why: string}[]} */
  const refused = [];
  /** @type {RuleFail[]} */
  const ruleFails = [];
  /** @type {Map<number, any[]>} */
  const byLine = new Map(lines.map((l) => [l.n, []]));
  for (const s of suggestions) {
    if (!isRec(s)) { refused.push({ line: null, helper: 'schema', why: refusalWords('suggestion-red', 'not-object', {}) }); continue; }
    const mine = byLine.get(/** @type {number} */ (s.line));
    if (mine === undefined) { refused.push({ line: Number.isInteger(s.line) ? s.line : null, helper: 'line', why: refusalWords('sheet-build', 'line-not-sheet', { line: String(s.line) }) }); continue; }
    mine.push(s);
  }
  for (const line of lines) {
    const r = await buildSheetLine({ line, tables, suggestions: byLine.get(line.n) ?? [] });
    built[line.n] = r;
    for (const x of r.refused) refused.push({ line: line.n, ...x });
    ruleFails.push(...r.ruleFails);
    for (const row of r.rows) if (row.state === 'not-checked') notChecked[`line ${line.n}: "${row.text}"`] = /** @type {string} */ (row.reason);
  }
  return { built, checks: lines.flatMap((l) => built[l.n].checks), notChecked, refused, ruleFails };
}
