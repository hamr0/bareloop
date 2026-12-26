// SHAPE JOBS (itemShape), docs/product/ITEM33-BUILD.md "Addendum 2026-11-18: shape jobs" and the rules-first rulings of 2026-11-19: the shape look is ONE AI call for the whole job that proposes, for the `~` rules still left Not checked,
// the fields of a list of items (fields, kinds, bounds, `fromRule`, extra fields, `itemCountFrom`). It runs only when code left at least one `~` rule without a check after today's truth checks and the person's answers
// (`CheckBlock.shapeCandidates`, src/authorjob.js): a job whose rules are all checkable makes no call. The AI only SUGGESTS; CODE builds or refuses every field (src/shapebuild.js, R1-R5, a real bound from the rule, bareguard's own refusal).
//   `shapeLookPrompt`   the call's user text (the job, the inputs bounded, which rules still need a field, the menu of src/shapemenu.js with each closed option's values, the answer form); `SHAPE_SYSTEM` its system text (both are prompt registers);
//   `parseShapeAnswer`  strict: one JSON object `{"shapes":[...]}`, nothing else, no repair;
//   `runShapeLook`      the sibling of `runSheetLook`: the same call, book, retry and spend plumbing (the cap is checked BEFORE the call, a 429 waits the vendor's stated time once, a transport failure is retried once and the failed
//                       attempt is booked UNPRICED, each call's scrubbed answer rides `onCall`); an unreadable answer twice is ABSENT in plain words (the caller does not let that stop the draft: it goes on without a shape).
import { scrubRaw, tallyCalls, capStop, callCasualty, skipsRetry, bookCall } from './text.js';
import { redactSecrets } from './validate.js';
import { isTransportFailure, isOutputCutOff } from './transport.js';
import { isRateLimited, rateLimitWaitMs } from './ratelimit.js';
import { AUTHOR_CALL_TIMEOUT_MS, AUTHOR_SCOUT_MAX_TOKENS, SURVEY_CAUSES } from './authorscout.js';
import { defaultLoop } from './pagemap.js';
import { refusalWords, escapeRe } from './refusalwords.js';
import { lineRules } from './jobline.js';
import { SHAPE_KINDS, SHAPE_OPTION_VALUES, NAME_MAX_CHARS, COMPARE_OPS, COMPARE_KINDS, WHEN_TRIGGER_KINDS, UNIQUE_MAX_FIELDS } from './shapemenu.js';

/** the label of the one paid call about a shape, as the drafting book and the progress line see it (the sibling of `SHEET_CALL_LABEL`) */
export const SHAPE_CALL_LABEL = 'shape-map';
/** how much of each input the call is shown (the POC's bound, declared in its preregistration) */
export const SHAPE_SHOWN_CHARS = 8000;

export const SHAPE_SYSTEM = 'You map a person\'s job to the SHAPE of an answer: a list of items, each item with named fields. You never grade and never invent bounds: a bound is only what the person wrote. Reply with JSON only.';

/** the menu as the drafter reads it, one line per kind of src/shapemenu.js (the one place it is named): `  boolean: bounds equals` @returns {string[]} */
export function shapeMenuLines() {
  return Object.entries(SHAPE_KINDS).map(([k, b]) => `  ${k}: bounds ${b.length ? b.map((o) => (SHAPE_OPTION_VALUES[k]?.[o] ? `${o} (one of ${SHAPE_OPTION_VALUES[k][o].map((v) => `"${v}"`).join(', ')})` : o)).join(', ') : '(none)'}`);
}

/**
 * The note about the item fields the job's SOURCE already adds to every item (`have`: their names, from the source's row in src/sourcedefaults.js): they exist, a `~` rule about one of them is mapped onto it, and no second field is
 * made for the same thing. Said only when the table has default fields, never by a flag: none = nothing is said and the prompt is byte-identical to a job without them.
 * @param {readonly string[]} have @returns {string}
 */
export const haveWords = (have) => (have.length === 0 ? '' : `Every item already has these fields, made by code: ${have.map((n) => `"${n}"`).join(', ')}. To say that a ~ rule is about one of them, `
  + 'give a field with exactly that name, kind text, required true, and that rule\'s number as "fromRule"; its bounds only from that rule\'s own words.\n'
  + `Do not add a second field for what ${have.join(', ')} already hold. An extra field only for something else the job asks for.\n`);

/** @param {readonly string[]} xs @returns {string} `a, b or c` */
const orList = (xs) => `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`;

/**
 * The three relations between the fields of ONE item that bareguard can check (the ops, the kinds and the key size are bareguard's own, src/shapemenu.js), each with ONE example on names unrelated to any job (F415: an example is copied word for word).
 * Said only where the shape look already runs for a `~` rule left Not checked; code guards and signs every relation it gets (src/shapebuild.js).
 */
export const RELATIONS_TEXT = 'A ~ rule may be about how the fields of ONE item relate. Put such a rule in "relations" (its "fromRule" is the rule\'s number on the line) and give every field it names in "extraFields" (fromRule null, with its kind). Only these three forms exist:\n'
  + `- {"fromRule":N,"kind":"compare","field":"a","op":">=","to":"b"}: field a is ${orList(COMPARE_OPS)} field b of the same item; both fields are of the same kind: ${orList(COMPARE_KINDS)}. `
  + 'Example: the rule "the finish lap is greater than the start lap" is {"fromRule":1,"kind":"compare","field":"finish_lap","op":">","to":"start_lap"}.\n'
  + `- {"fromRule":N,"kind":"requiredWhen","target":"x","field":"t","in":["v"]}: field x must be given only when field t holds one of the values the rule names; t is kind ${orList(WHEN_TRIGGER_KINDS)}. `
  + 'Example: the rule "if the type is express, give the courier" is {"fromRule":1,"kind":"requiredWhen","target":"courier","field":"type","in":["express"]}.\n'
  + `- {"fromRule":N,"kind":"uniqueBy","fields":["a","b"]}: no two items hold the same value in all these fields together (at most ${UNIQUE_MAX_FIELDS} fields). `
  + 'Example: the rule "no seat is sold twice for one show" is {"fromRule":1,"kind":"uniqueBy","fields":["show","seat"]}.\n'
  + 'A rule that is not one of these three forms gets no relation.\n';

/**
 * A number with a unit in WORDS (bareguard 0.41 `quantity`), ONE example on names unrelated to any job (F415: an example is copied word for word). Said only when a rule left for shape writes a unit the inputs also write right after a number
 * (or the rule writes it after a number itself): code compares words with the inputs, it keeps no list of units.
 */
export const QUANTITY_TEXT = 'A number the input writes with a unit or currency in words or letters (kg, cm, US dollars, kWh/100 km): kind number, bounds quantity {"unit": the unit copied exactly as the input writes it, spaces and all}. Never change a written unit into a sign or another spelling: code checks that the unit is written on the input and reads the number right before those exact words, so a unit not copied as written is dropped and not checked. Use kind money only when the input itself writes a sign ($, €, £) next to the number. '
  + 'Example: the rule "each course is in furlongs" is {"name":"course_length","kind":"number","required":true,"bounds":{"quantity":{"unit":"furlongs"}},"fromRule":1}.\n';

/** does a rule left for shape name a unit the inputs write right after a number? (a word of the rule that follows a digit in an input, or in the rule itself) @param {{n: number, text: string, rule?: string, rules?: string[]}[]} jobLines @param {{line: number, rules: number[]}[]} left @param {Record<string, string>} texts @returns {boolean} */
function namesUnit(jobLines, left, texts) {
  const inputs = Object.values(texts).join('\n');
  return left.some((x) => {
    const l = jobLines.find((j) => j.n === x.line);
    return l !== undefined && x.rules.some((n) => {
      const rule = lineRules(l)[n - 1] ?? '';
      return (rule.match(/\p{L}+/gu) ?? []).some((w) => new RegExp(`\\d\\s*${escapeRe(w)}(?![\\p{L}\\d])`, 'iu').test(inputs) || new RegExp(`\\d\\s*${escapeRe(w)}(?![\\p{L}\\d])`, 'iu').test(rule));
    });
  });
}

/**
 * What the AI is told: the job (its `~` rules numbered per line), the inputs (bounded), the kind menu and the answer form.
 * @param {{jobLines: {n: number, text: string, rule?: string, rules?: string[]}[], lineNums: number[], texts: Record<string, string>, left?: {line: number, rules: number[]}[], have?: readonly string[]}} o `lineNums` the lines a shape can be offered for, `left` the rules still without a check, `have` the item fields the source already adds
 * @returns {string}
 */
export function shapeLookPrompt({ jobLines, lineNums, texts, left = [], have = [] }) {
  const job = jobLines.map((l) => `LINE ${l.n}: ${l.text}${lineRules(l).map((r, i) => `\n~ rule ${i + 1}: ${r}`).join('')}`).join('\n');
  const inputs = Object.entries(texts).map(([label, t]) => `Input "${label}"${t.length > SHAPE_SHOWN_CHARS ? ` (first ${SHAPE_SHOWN_CHARS} of ${t.length} characters)` : ''}:\n<<<\n${t.slice(0, SHAPE_SHOWN_CHARS)}\n>>>`).join('\n\n');
  // only when code left some `~` rules without a check: say which, so the AI gives a field for those and no other (injected only IF the case happens)
  const needs = left.length ? `Only these ~ rules have no check yet: ${left.map((x) => `line ${x.line} rule${x.rules.length === 1 ? '' : 's'} ${x.rules.join(', ')}`).join('; ')}. Give a field for no other rule. For each of these, give a field ONLY if that rule's own words give it a limit code can check: a number, a count of characters, words or entries, a list of allowed values, or yes/no. "Each item has a title" counts: required, with minChars 1. A rule whose words give no limit gets no field; it stays with the person. "fromRule" is the rule's number on the line (1 is its first rule). Extra fields are fine.\n` : '';
  return `THE JOB (each ~ rule applies to the line above it):\n${job}\n\nTHE INPUTS:\n${inputs}\n\n`
    + `A job line whose answer is a LIST OF ITEMS with named fields (for example one item per flight, per resume or per research topic) gets a shape. The lines a shape can be offered for: ${lineNums.join(', ')}. A line whose answer is not such a list gets none.\n`
    + needs
    + (left.length ? RELATIONS_TEXT : '')
    + (namesUnit(jobLines, left, texts) ? QUANTITY_TEXT : '')
    + haveWords(have)
    + '- "extraFields": any other field you think would help (none is fine); its "fromRule" is null and code shows it to the person as a suggestion.\n'
    + '- "kind" is one of the kinds below; "bounds" holds only the bounds that kind accepts, taken from that field\'s own rule. A yes/no rule ("the flight is nonstop") is kind boolean with "equals": true.\n'
    + '- "itemCountFrom": the labels of the inputs that give exactly one item each, only when the person wrote it ("one blurb per resume"); otherwise [].\n'
    + '- "countFromRule": the number of the ~ rule on the line that says how FEW items the list must have ("at least 3 issues"), only when a rule says it with a number; otherwise null. A rule that limits a field (words or characters in one field) is not it.\n'
    + `- A field name is at most ${NAME_MAX_CHARS} characters and holds none of . : [ ] ; a list field writes its entries as "of": {"kind": "text", ...bounds}.\n\n`
    + `The field kinds (and the bounds each kind accepts):\n${shapeMenuLines().join('\n')}\n\n`
    + 'Return ONLY a JSON object, no prose, no code fence, with "shapes" empty when no line is a list of items:\n'
    + `{"shapes":[{"line":1,"fields":[{"name":"...","kind":"...","required":true,"bounds":{},"fromRule":1}],"extraFields":[{"name":"...","kind":"...","required":false,"bounds":{},"fromRule":null}],${left.length ? '"relations":[],' : ''}"itemCountFrom":[],"countFromRule":null}]}`;
}

/**
 * Read the AI's answer: ONE JSON object `{"shapes":[...]}`, each shape an object with a whole `line`, its `fields` and `extraFields` lists (an absent list is none). No repair: anything else is a malformed answer. What a field MEANS is judged by code (src/shapebuild.js).
 * @param {unknown} text @returns {{ok: true, shapes: Record<string, any>[]}|{ok: false}}
 */
export function parseShapeAnswer(text) {
  /** @type {any} */
  let m;
  try { m = JSON.parse(String(text ?? '').trim()); } catch { return { ok: false }; }
  if (m === null || typeof m !== 'object' || Array.isArray(m) || !Array.isArray(m.shapes)) return { ok: false };
  for (const s of m.shapes) {
    if (s === null || typeof s !== 'object' || Array.isArray(s) || !Number.isInteger(s.line)) return { ok: false };
    if (s.countFromRule !== undefined && s.countFromRule !== null && !Number.isInteger(s.countFromRule)) return { ok: false };
    for (const k of ['fields', 'extraFields', 'itemCountFrom', 'relations']) if (s[k] !== undefined && s[k] !== null && !Array.isArray(s[k])) return { ok: false };
  }
  return { ok: true, shapes: m.shapes };
}

/**
 * Run the shape look: ONE call for the job. The same call / book / retry / spend plumbing as `runSheetLook` (src/sheetlook.js).
 * @param {{texts: Record<string, string>, have?: readonly string[], inputs?: {n: number, label: string}[], jobLines: {n: number, text: string, rule?: string, rules?: string[]}[], lineNums: number[], left?: {line: number, rules: number[]}[],
 *   provider?: any, maxTokens?: number, ceilingUsd?: number|null, callTimeoutMs?: number, priorCalls?: {costUsd: number|null, unpricedRounds: number}[],
 *   onCall?: (call: {label: string, costUsd: number|null, unpricedRounds: number, thinkingStatus?: string, raw?: string}) => void,
 *   createLoop?: (o: {system: string, onLlmResult: any, provider: any, rates?: {in: number, out: number}}) => any,
 *   rates?: {in: number, out: number}|null, callOptions?: Record<string, any>, sleep?: (ms: number) => Promise<void>}} o
 * @returns {Promise<{state: 'PRESENT'|'ABSENT', shapes: Record<string, any>[], reason: string|null, cause: string|null, raws: ReturnType<typeof scrubRaw>[], calls: {label: string, costUsd: number|null, unpricedRounds: number}[], budgetStop: 'cap-halt'|'pricing-red'|null}>}
 */
export async function runShapeLook({
  texts, jobLines, lineNums, left = [], have = [], provider = null, maxTokens = AUTHOR_SCOUT_MAX_TOKENS, ceilingUsd = null, callTimeoutMs = AUTHOR_CALL_TIMEOUT_MS, priorCalls = [],
  onCall = () => {}, createLoop = defaultLoop, rates = null, callOptions = {}, sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
}) {
  const callTimeout = Number.isFinite(Number(callTimeoutMs)) && Number(callTimeoutMs) > 0 ? Math.min(Math.trunc(Number(callTimeoutMs)), AUTHOR_CALL_TIMEOUT_MS) : AUTHOR_CALL_TIMEOUT_MS;
  const priced = rates ? { rates } : {};
  /** @type {{label: string, costUsd: number|null, unpricedRounds: number}[]} */
  const calls = [];
  /** @type {ReturnType<typeof scrubRaw>[]} */
  const raws = [];
  const record = (/** @type {any} */ r, /** @type {number} */ attempt) => bookCall({ label: SHAPE_CALL_LABEL, r, attempt, calls, raws, onCall });
  const absent = (/** @type {string} */ reason, /** @type {string} */ cause, /** @type {'cap-halt'|'pricing-red'|null} */ budgetStop = null) => ({ state: /** @type {'ABSENT'} */ ('ABSENT'), shapes: [], reason, cause, raws, calls, budgetStop });
  const content = shapeLookPrompt({ jobLines, lineNums, texts, left, have });
  let transportRetried = false;
  let rateRetried = false;
  let attempts = 0;
  for (;;) {
    // the cap is checked BEFORE every call, never inside one
    const halt = capStop({ ceilingUsd, ...tallyCalls([...priorCalls, ...calls]) });
    if (halt) return absent(halt === 'cap-halt' ? refusalWords('shape-look', 'spend-cap', { ceilingUsd }) : refusalWords('shape-look', 'unpriced', {}), SURVEY_CAUSES.NOT_FUNDED, halt);
    attempts += 1;
    const loop = createLoop({ system: SHAPE_SYSTEM, onLlmResult: undefined, provider, ...priced });
    /** @type {any} */
    let r;
    try {
      r = await loop.run([{ role: 'user', content }], [], { cacheMessages: true, maxTokens, timeoutMs: callTimeout, ...callOptions });
    } catch (e) {
      if (isRateLimited(e) && !rateRetried) {
        const wait = rateLimitWaitMs(e);
        if (wait !== null) { rateRetried = true; attempts -= 1; await sleep(wait); continue; }
      }
      const casualty = callCasualty(e) ?? (isTransportFailure(e) ? String(/** @type {any} */ (e)?.message ?? e) : null);
      if (casualty === null) throw e;
      // the failed attempt may already be billed: it is booked UNPRICED, so the spend stays "not complete" (never a $0)
      record({ error: casualty }, attempts);
      if (!transportRetried && !skipsRetry(e, ceilingUsd)) { transportRetried = true; continue; }
      return absent(refusalWords('shape-look', 'call-failed', { error: redactSecrets(casualty) }), SURVEY_CAUSES.CALL_FAILED);
    }
    record(r, attempts);
    if (r?.error && !isOutputCutOff(r)) return absent(refusalWords('shape-look', 'call-failed', { error: redactSecrets(String(r.error)) }), SURVEY_CAUSES.CALL_FAILED);
    const parsed = isOutputCutOff(r) ? { ok: false } : parseShapeAnswer(r?.text);
    if (parsed.ok) return { state: 'PRESENT', shapes: /** @type {any} */ (parsed).shapes, reason: null, cause: null, raws, calls, budgetStop: null };
    if (attempts >= 2) return absent(refusalWords('map-unreadable', '', { subject: 'the shape of the answer' }), SURVEY_CAUSES.UNPARSEABLE);
  }
}
