// The "job" block's parser (P7, docs/product/PANEL-BUILD.md "Addendum 2026-10-10"): ONE owner of how the person's
// own multi-line words become numbered job lines and numbered inputs. The panel server AND the CLI interview both
// call these two functions, so the two doors can never read the same text two ways.
//
// Both are pure and $0: a malformed block is a named red `{ok: false, error}`, never a throw and never a guess.

import { refusalWords } from './refusalwords.js';

/** @typedef {{n: number, text: string, rule: string, rules: string[]}} JobLine one numbered job line; `rule` = its `~` lines joined with '; ' ('' when none), `rules` = those same `~` lines one by one */
/** @typedef {{n: number, label: string, value: string}} JobInput one numbered `label: value` input line */

/** hamr 2026-11-14: Rubric on a repo is allowed ONLY for a Tickets job; any other repo + rubric start is refused at $0 in these words */
export const REPO_RUBRIC_WORDS = refusalWords('job-block', 'repo-rubric', {});

/** the joiner for consecutive `~` lines (fwd's joinGuardrails) */
export const RULE_JOINER = '; ';

/** hamr 2026-11-14: a `~ PASS:` / `~ FAIL:` line is refused at $0; the check list (`~` rules, Drop and Add) covers what the examples did */
export const PASS_FAIL_GONE_WORDS = refusalWords('job-block', 'pass-fail-gone', {});

/**
 * The line's words without its own typed number. The box's gutter numbers each line by position and every renderer prefixes `n. ` to the text, so a person who also typed "1. " read "1. 1. ..." (the ONE owner is here, hamr: 4A): a typed leading
 * `<n>.` followed by a space that EQUALS the line's own position is the person's line marker and is not kept. Any other leading number stays as typed (another position, a decimal "1.5 liters", a bare "2024").
 * @param {string} text the trimmed line @param {number} n its position @returns {string}
 */
function ownMarkerOf(text, n) {
  const m = /^(\d+)\.\s+(\S.*)$/s.exec(text);
  return m && Number(m[1]) === n ? m[2] : text;
}

/**
 * Parse "The job" box. A plain line is a numbered job line (1, 2, 3...). A line starting `~` has no number and belongs
 * to the numbered line above; consecutive `~` lines become ONE rule joined with `'; '`. A `~` line starting `PASS:` or
 * `FAIL:` is a red ({@link PASS_FAIL_GONE_WORDS}). Empty lines are ignored. A `~` before line 1 is a red.
 * @param {unknown} text the box's raw text
 * @returns {{ok: true, lines: JobLine[]}|{ok: false, error: string}}
 */
export function parseJobBlock(text) {
  if (typeof text !== 'string') return { ok: false, error: refusalWords('job-block', 'required', {}) };
  /** @type {JobLine[]} */
  const lines = [];
  /** @type {string[]} */
  let rule = [];
  const flush = () => { if (lines.length) { lines[lines.length - 1].rule = rule.join(RULE_JOINER); lines[lines.length - 1].rules = rule; } rule = []; };
  let row = 0;
  for (const raw of text.split(/\r?\n/)) {
    const t = raw.trim();
    if (t === '') continue;
    row += 1;
    if (t.startsWith('~')) {
      if (lines.length === 0) return { ok: false, error: refusalWords('job-block', 'orphan-rule', { line: row }) };
      const body = t.slice(1).trim();
      if (body === '') continue;
      if (/^(PASS|FAIL):/i.test(body)) return { ok: false, error: PASS_FAIL_GONE_WORDS };
      rule.push(body);
      continue;
    }
    flush();
    const n = lines.length + 1;
    lines.push({ n, text: ownMarkerOf(t, n), rule: '', rules: [] });
  }
  flush();
  if (lines.length === 0) return { ok: false, error: refusalWords('job-block', 'required', {}) };
  return { ok: true, lines };
}

/** a label: a word or two, no colon */
const LABEL_RE = /^[A-Za-z][A-Za-z0-9_ -]{0,39}$/;

/**
 * Parse the "Inputs" box: one `label: value` per line, numbered 1, 2, 3 in the order written. Empty lines are ignored.
 * This only checks the SHAPE — what a value must point at (line 1 an absolute repo, lines 2+ tracked files inside it)
 * is proven by the panel at $0.
 * @param {unknown} text
 * @returns {{ok: true, inputs: JobInput[]}|{ok: false, error: string}}
 */
export function parseInputs(text) {
  if (typeof text !== 'string') return { ok: false, error: refusalWords('job-block', 'inputs-required', {}) };
  /** @type {JobInput[]} */
  const inputs = [];
  for (const raw of text.split(/\r?\n/)) {
    const t = raw.trim();
    if (t === '') continue;
    const n = inputs.length + 1;
    const i = t.indexOf(':');
    const label = i < 0 ? '' : t.slice(0, i).trim();
    const value = i < 0 ? '' : t.slice(i + 1).trim();
    if (!LABEL_RE.test(label) || value === '') return { ok: false, error: refusalWords('job-block', 'input-shape', { line: n }) };
    inputs.push({ n, label, value });
  }
  if (inputs.length === 0) return { ok: false, error: refusalWords('job-block', 'inputs-required', {}) };
  return { ok: true, inputs };
}

/**
 * The person's job lines as the drafter reads them (answer 1 of the interview): each numbered line, then its rule
 * (the `~` lines joined) indented under it. One spelling, so the number the person typed beside a line is the number a
 * stage's `fromLine` names.
 * @param {JobLine[]} lines
 * @returns {string}
 */
export function renderJobLines(lines) {
  return lines.map((l) => `${l.n}. ${l.text}${l.rule ? `\n   rule: ${l.rule}` : ''}`).join('\n');
}

/**
 * The job lines as the job BOX reads them (R10): each line's text, then one `~` line per rule. The inverse of {@link parseJobBlock}, so a card reopened by a Revise holds
 * the `~` lines the person's answers added.
 * @param {{text: string, rules: string[]}[]} lines @returns {string}
 */
export function jobBoxText(lines) {
  return lines.map((l) => [l.text, ...l.rules.map((r) => `~ ${r}`)].join('\n')).join('\n');
}

/**
 * The inputs as the drafter is told about them: "the person pointed at these inputs: N label path".
 * @param {JobInput[]} inputs
 * @returns {string}
 */
export function renderInputs(inputs) {
  return `the person pointed at these inputs: ${inputs.map((i) => `${i.n} ${i.label} ${i.value}`).join(' · ')}`;
}

/**
 * The signed `jobLines` field from parsed lines: the person's own words, `{n, text, rule, rules}`. `rules` is the same `~` lines as an array, BESIDE the joined `rule` (never
 * replacing it); it is omitted on a line with no `~` line, and an older spec lacks it entirely.
 * @param {JobLine[]} lines
 * @returns {{n: number, text: string, rule: string, rules?: string[]}[]}
 */
export function signedJobLines(lines) {
  return lines.map((l) => ({ n: l.n, text: l.text, rule: l.rule, ...(l.rules.length ? { rules: [...l.rules] } : {}) }));
}
