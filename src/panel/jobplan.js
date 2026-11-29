// The job plan MODEL (P7, docs/product/PANEL-BUILD.md "The job" block): ONE owner of the structure the page's single
// `renderJobPlan()` draws in two places — the drafting confirm card (the plan bubble) and the read-only Job tab. The
// server builds it; the page only draws it (so the two places can never read the same plan two ways).
//
//   { lines: [{n, text, rule, rules: [string...], checks: [{name, cls}], refused: [reason...]}],
//     loose: [{name, cls}],        checks that name no job line (an older caller, or a model slip)
//     notChecked: [text...],       "Not checked" — what nothing checks
//     notCheckedBy: {text: 'you'|'agent'|'default'},  the tag of a Not checked row, by its row's kind (a refused line under a job line is keyed by its text too)
//     alwaysOn: [text...],         the mandatory guards / protections, which serve no job line
//     older: boolean }             an older job: the numbered lines were not saved
//
// `cls` is 'machine check' | 'judge' | null (null = not known yet: the confirm card's checks are the model's plan, the
// stage kinds exist only after drafting). Pure; no file IO.
import { NOT_REACHED } from './status.js';
import { ticketFilterWords } from '../ticketfilter.js';
import { KIND_CATALOGUE } from '../authoring.js';
import { stageQuestionsByName } from '../refusalwords.js';
import { SHAPE_HEAD, SHAPE_TRUTH_WORDS } from '../shaperows.js';
import { WEEK_ONLY_WORDS } from '../checklist.js';
import { splitReadNotes } from '../pagedropwords.js';
import { checksOfClose, carriesOneList, FENCE_KEY, guardKeyOf, stageKeyOf, guardRowText, signedFactNames, proseNotChecked, confirmedGoalOf, refusedOf, listRowName, ruleNotCheckedItems } from '../rubricstep.js';
import { lineRules } from '../jobline.js';
import { jobTypeLine } from '../sourcedefaults.js';

/** `by` = who added the check: the drafter (`agent`) or the person's own pick (`you`); absent = code's own (an always-on guard, a number tie) or not known */
/** `stage` = the signed close stage the row belongs to (its recorded verdict is the row's result in the Audit) */
/** @typedef {{text: string, by: 'agent'|'you'|'default'|null, result: 'passed'|'failed'|'none'|'not-reached'|'not-checked'|'held'|'record-missing', word?: string, key?: string, why?: string, shape?: true, kind?: 'truth'|'shape'|'file'}} AuditRow */
/** `fence` = a repo job's `~` rule the write fence keeps (its result is the gate's record of the run, like the fence row's) */
/** @typedef {{name: string, cls: 'machine check'|'judge'|null, by?: 'agent'|'you'|'default'|null, key?: string, stage?: string, fence?: true, shape?: true, kind?: 'truth'|'shape'|'file'}} PlanCheck */
/** @typedef {{n: number, text: string, rule: string, rules: string[], checks: PlanCheck[], refused: string[], always?: string[], picked?: string[]}} PlanLine */
/** @typedef {{lines: PlanLine[], loose: PlanCheck[], notChecked: string[], readNotes: string[], alwaysOn: string[], older: boolean, shapeHead?: string, goal?: string, ticketFilter?: string, notCheckedBy?: Record<string, 'you'|'agent'|'default'>, suggested?: {key: string, line: number, text: string}[], editable?: boolean, restorable?: {key: string, line: number, text: string}[], ncRows?: NcRow[], jobType?: string}} JobPlan */
/** a Not checked row of the signed look (hamr 2026-11-19): `line` 0 = no one line owns it, `why` = the code-owned reason, drawn behind "why" */
/** @typedef {{line: number, text: string, why?: string, by?: 'agent'|'you'|'default', addBack?: string}} NcRow */

/** the kind word of a check row (hamr 2026-11-19, signed list look): `shape` = code checks the form of the items, `file` = code checks the files (the write fence, a guard, a line's output-file floor, a rule the fence keeps), `truth` = every other check @param {{key?: string, shape?: true, fence?: true}} c @returns {'truth'|'shape'|'file'} */
export function kindOfCheck(c) {
  if (c.shape === true) return 'shape';
  if (c.fence === true || c.key === FENCE_KEY || (typeof c.key === 'string' && c.key.startsWith('J.$guard.')) || (typeof c.key === 'string' && /^L\d+\.\$floor$/.test(c.key))) return 'file';
  return 'truth';
}

/** a Not checked text `head — reason` split into the row and the reason behind "why"; the quotes round a rule go; "you judge it at Accept" is the group title's, not a reason @param {string} raw @returns {{text: string, why?: string}} */
export function splitNotChecked(raw) {
  const i = raw.indexOf(' \u2014 ');
  if (i < 0) return { text: raw };
  const text = raw.slice(0, i).replace(/^"([\s\S]*)"$/, '$1');
  const why = raw.slice(i + 3);
  return why === 'you judge it at Accept' ? { text } : { text, why };
}

/** the one model both views read: every check carries its kind word and the Not checked rows come split (line, row, why, tag) @param {JobPlan} plan @returns {JobPlan} */
function finishPlan(plan) {
  const by = plan.notCheckedBy ?? {};
  /** @type {NcRow[]} */
  const ncRows = [];
  /** @param {number} line @param {string} raw */
  const add = (line, raw) => ncRows.push({ line, ...splitNotChecked(raw), ...(by[raw] ? { by: by[raw] } : {}) });
  for (const l of plan.lines) for (const r of l.refused) add(l.n, r);
  // a one-line job draws its no-line rows inside Line 1's block, where "line 1: " says nothing; a many-line job keeps the prefix (the row sits outside any line block)
  for (const r of plan.notChecked) {
    const own = plan.lines.length === 1 ? /^line (\d+): ([\s\S]*)$/.exec(r) : null;
    if (own && Number(own[1]) === plan.lines[0].n) { ncRows.push({ line: 0, ...splitNotChecked(own[2]), ...(by[r] ? { by: by[r] } : {}) }); continue; }
    add(0, r);
  }
  const withKind = (/** @type {PlanCheck} */ c) => ({ ...c, kind: kindOfCheck(c) });
  // a rule the person dropped (confirm card only): its Not checked row carries the key the Add back button posts
  for (const x of plan.restorable ?? []) {
    const n = ncRows.find((r) => r.addBack === undefined && r.text === x.text && (r.line === x.line || r.line === 0));
    if (n) n.addBack = x.key;
  }
  return { ...plan, lines: plan.lines.map((l) => ({ ...l, checks: l.checks.map(withKind) })), loose: plan.loose.map(withKind), ncRows };
}

/** the Job type line of the draft card and the Job tab, from the ONE owner (src/sourcedefaults.js `jobTypeLine`); absent on a rubric job on files @param {any} spec @returns {{jobType?: string}} */
function jobTypePart(spec) {
  const line = jobTypeLine(spec);
  return line === null ? {} : { jobType: line };
}

/** the one heading of a shape line's rows, code's words, only when some line has a shape row (hamr 2026-11-18) @param {PlanLine[]} lines @returns {{shapeHead?: string}} */
function shapeHeadPart(lines) {
  return lines.some((l) => l.checks.some((c) => c.shape === true)) ? { shapeHead: SHAPE_HEAD } : {};
}

/** the ticket filter's code-owned words as a plan part, or nothing (R5) @param {any} f @returns {{ticketFilter?: string}} */
function filterPart(f) {
  const w = ticketFilterWords(f);
  return w === null ? {} : { ticketFilter: w };
}

/**
 * `machine check` for a kind a command decides, `judge` for one that needs judgement; `null` for a stage whose kind is
 * unknown (a hand-written command close has no kind: it is a command, so a machine check).
 * @param {unknown} kind
 * @returns {'machine check'|'judge'|null}
 */
export function checkClassOfKind(kind) {
  if (typeof kind !== 'string') return null;
  const spec = Object.hasOwn(KIND_CATALOGUE, kind) ? KIND_CATALOGUE[kind] : null;
  if (!spec) return null;
  return spec.verdictClass === 'green' ? 'machine check' : 'judge';
}

/**
 * The plan of a SIGNED spec. With `jobLines`, each stage lands under EACH line its `fromLine` array names (a stage with none is
 * a mandatory guard: "Always checked"), `closeDecl.refused` reasons land under their line, and `closeDecl.notes` are the
 * drafter's own "not checked" words. Without `jobLines` (a spec that predates the job block) the signed goal sentence is
 * line 1 and every stage name is a check under it — `older: true`.
 * `ledger` = the draft log's final check-list rows (`readDraftLedger`), the words a Not checked row is named by; absent (no draft log) a row is named from its key.
 * @param {any} spec
 * @param {{key: string, words: string[]}[]|null} [ledger]
 * @param {{signed?: boolean}} [o] `signed`: a view of a run's SIGNED spec (a waiting reason reads as not answered while drafting, see `refusedOf`)
 * @returns {JobPlan}
 */
export function planFromSpec(spec, ledger = null, o = {}) {
  /** @type {{name: string, cls: 'machine check'|'judge'|null, fromLine: number[]|null, by?: 'agent'|'you'|'default'|null, stage?: string, key?: string, shape?: true}[]} */
  let stages = [];
  if (spec && Array.isArray(spec.closeDecl?.stages)) {
    stages = spec.closeDecl.stages.filter((/** @type {any} */ s) => s && typeof s.name === 'string' && s.name)
      .flatMap((/** @type {any} */ s) => {
        const fromLine = Array.isArray(s.fromLine) && s.fromLine.length ? s.fromLine.filter(Number.isInteger) : null;
        // PART 1b: a rubric-step stage is shown as the checks it RUNS — one code-worded row per fact, per count, per limit — read by
        // the same reader (`checksOfClose`) the confirm card and the sign-time invariant use, so the Job tab cannot differ from them
        const rows = s.kind === 'rubric-step' ? checksOfClose({ stages: [s], picks: spec.closeDecl.picks, list: spec.closeDecl.list }, Array.isArray(spec.jobLines) ? spec.jobLines : null).filter((r) => r.line !== 0) : [];
        // a guard stage the signed list holds as a job-level `$` row (piece 2) is that row: one check that serves no one line, drawn once, never "Always checked"
        const guardRow = s.kind !== 'rubric-step' && Array.isArray(spec.closeDecl.list) ? spec.closeDecl.list.find((/** @type {any} */ r) => r && r.kind === 'guard' && r.state === 'built' && r.key === guardKeyOf(s.name)) : null;
        if (guardRow) return [{ name: guardRowText(s.name), cls: checkClassOfKind(s.kind), fromLine: /** @type {number[]} */ ([0]), by: /** @type {'default'} */ ('default'), stage: s.name, key: String(guardRow.key) }];
        // a repo job's `!` work stage is its list row (Addendum 2026-11-15 (d)): the row's key rides on the check
        const stageRow = s.kind !== 'rubric-step' && Array.isArray(spec.closeDecl.list) && spec.closeDecl.list.some((/** @type {any} */ r) => r && r.kind === 'stage' && r.key === stageKeyOf(s.name));
        return rows.length > 0 ? rows.map((r) => ({ name: r.text, cls: /** @type {'machine check'} */ ('machine check'), fromLine, by: r.by, stage: s.name, ...(r.key ? { key: r.key } : {}), ...(r.shape ? { shape: /** @type {const} */ (true) } : {}) })) : [{ name: stageRow ? (stageQuestionsByName(spec).get(s.name) ?? s.name) : s.name, cls: checkClassOfKind(s.kind), fromLine, by: /** @type {'agent'} */ ('agent'), stage: s.name, ...(stageRow ? { key: stageKeyOf(s.name) } : {}) }];
      });
  } else if (spec && Array.isArray(spec.close)) {
    stages = spec.close.filter((/** @type {any} */ s) => s && typeof s.name === 'string' && s.name)
      .map((/** @type {any} */ s) => ({ name: s.name, cls: /** @type {'machine check'} */ ('machine check'), fromLine: null }));
  }
  // a prose step says what it does not check (PART 1b, RF5): the person judges the text at Accept
  const allNotes = [
    ...(Array.isArray(spec?.closeDecl?.notes) && !carriesOneList(spec.closeDecl) ? spec.closeDecl.notes.filter((/** @type {any} */ n) => typeof n === 'string' && n) : []),
    ...proseNotChecked(spec?.closeDecl),
  ];
  // code's notes on which written forms of a still-checked fact were not used are "How the page was read", not Not checked
  const { notChecked: notes, readNotes } = splitReadNotes(allNotes, signedFactNames(spec?.closeDecl));
  const jl = Array.isArray(spec?.jobLines) ? spec.jobLines.filter((/** @type {any} */ l) => l && Number.isInteger(l.n) && typeof l.text === 'string') : [];
  if (jl.length === 0) {
    return finishPlan({
      lines: [{
        n: 1, text: typeof spec?.goal === 'string' && spec.goal ? spec.goal : '(no goal recorded)', rule: '', rules: [],
        checks: stages.map((s) => ({ name: s.name, cls: s.cls })), refused: [],
      }],
      loose: [], notChecked: notes, readNotes, alwaysOn: [], older: true, ...jobTypePart(spec), ...filterPart(spec?.ticketFilter),
    });
  }
  /** @type {PlanLine[]} */
  const lines = jl.map((/** @type {any} */ l) => ({ n: l.n, text: l.text, rule: typeof l.rule === 'string' ? l.rule : '', rules: lineRules(l), checks: [], refused: [] }));
  /** @type {PlanCheck[]} */
  const loose = [];
  /** @type {string[]} */
  const alwaysOn = [];
  /** Not checked rows tagged by their row's kind (F-c): `[you]` a rule the person wrote, `[agent]` the agent's, `[default]` code's @type {Record<string, 'you'|'agent'|'default'>} */
  const refusedBy = {};
  for (const s of stages) {
    if (s.fromLine === null) { alwaysOn.push(s.name); continue; }
    // a check that serves several job lines is shown under EACH line it serves (no new element: the same check line, repeated)
    const served = lines.filter((l) => /** @type {number[]} */ (s.fromLine).includes(l.n));
    for (const line of served) line.checks.push({ name: s.name, cls: s.cls, ...(s.by ? { by: s.by } : {}), ...(s.stage ? { stage: s.stage } : {}), ...(s.key ? { key: s.key } : {}), ...(s.shape ? { shape: true } : {}) });
    if (served.length === 0) loose.push({ name: s.name, cls: s.cls, ...(s.by ? { by: s.by } : {}), ...(s.stage ? { stage: s.stage } : {}), ...(s.key ? { key: s.key } : {}) });
  }
  // the write fence is a job-level `$` row of the signed list (hamr 2026-11-15): one check that serves no one line
  for (const c of checksOfClose(spec?.closeDecl ?? {}).filter((x) => x.key === FENCE_KEY)) loose.push({ name: c.text, cls: null, by: 'default', key: FENCE_KEY });
  // a `~` rule the write fence keeps (a repo job's list; code proved the claim at drafting) is a check of its own line, kept by the fence
  for (const c of checksOfClose(spec?.closeDecl ?? {}, spec?.jobLines ?? null).filter((x) => x.fence !== undefined)) {
    lines.find((l) => l.n === c.line)?.checks.push({ name: c.text, cls: null, by: 'you', key: c.key, fence: true });
  }
  // an always-on guard that the drafter said covers a job line is shown under that line too ("› check · always-on: <guard>"); a close with the one list says none (code cannot prove a guard keeps a rule: Not checked)
  for (const g of carriesOneList(spec?.closeDecl) ? [] : Array.isArray(spec?.closeDecl?.guardLines) ? spec.closeDecl.guardLines : []) {
    if (!g || typeof g.guard !== 'string' || !Array.isArray(g.lines)) continue;
    for (const line of lines.filter((l) => g.lines.includes(l.n))) (line.always ??= []).push(g.guard);
  }
  for (const r of refusedOf(spec?.closeDecl, o)) {
    const line = lines.find((l) => l.n === r?.line);
    // a refusal of ONE ~ rule (PART 1b, RF16) names the rule in the person's words, so the row reads as that rule's Not checked; a list row of another kind names its fact when it has one
    const ruleText = line && Number.isInteger(r.rule) ? lineRules(spec.jobLines.find((/** @type {any} */ l) => l?.n === r.line))[Number(r.rule) - 1] : (r.label ?? null);
    // a list row that is not a fact or a rule (a phrase, a count) is named by its words: the draft log's, else the text after the key's kind prefix
    const named = line && !ruleText && r.fromList && r.key && r.kind !== 'stage' ? listRowName(r.kind, r.key, ledger?.find((x) => x.key === r.key)?.words) : null;
    const text = ruleText ? `"${ruleText}" — ${r.reason}` : (named ? `${named} — ${r.reason}` : r.reason);
    if (line) { line.refused.push(text); if (r.by) refusedBy[text] = r.by; }
  }
  // a row the list dropped because it names a version or a date from the input is told, with its reason (the signed card preview, A11); other dropped rows are not drawn
  for (const r of Array.isArray(spec?.closeDecl?.list) ? spec.closeDecl.list : []) {
    if (!r || r.state !== 'dropped' || r.reason !== WEEK_ONLY_WORDS || typeof r.key !== 'string' || r.kind === 'rule') continue;
    const line = lines.find((l) => l.n === r.line);
    if (line) line.refused.push(`${listRowName(r.kind, r.key, ledger?.find((x) => x.key === r.key)?.words)} — ${r.reason}`);
  }
  const notCheckedBy = { ...refusedBy };
  // a shape field the person did not add (Suggested: not in the signed shape) is still on the signed list: it is told under Suggested, by its name (the spec holds no sentence for a field that was held out)
  /** @type {{key: string, line: number, text: string}[]} */
  const suggested = [];
  for (const r of Array.isArray(spec?.closeDecl?.list) ? spec.closeDecl.list : []) {
    if (r && r.kind === 'shape' && r.by === 'agent' && r.state === 'dropped' && typeof r.key === 'string' && Number.isInteger(r.line)) suggested.push({ key: r.key, line: r.line, text: r.key.replace(/^L\d+\.shape\./, '') });
  }
  for (const i of ruleNotCheckedItems(spec?.closeDecl, spec?.jobLines, ledger, o)) if (i.by) notCheckedBy[i.text] = i.by;
  // the model's signed goal sentence rides along: the page draws it as the "AI's summary" row (an older job shows it as line 1 instead)
  // (a rubric job's signed goal is the whole worker brief: only the sentence the person confirmed is the summary)
  const summary = typeof spec?.goal === 'string' && spec.goal ? confirmedGoalOf(spec.goal) : null;
  return finishPlan({ lines, loose, notChecked: notes, readNotes, alwaysOn, older: false, ...jobTypePart(spec), ...shapeHeadPart(lines), ...(Object.keys(notCheckedBy).length ? { notCheckedBy } : {}), ...(summary ? { goal: summary } : {}), ...(suggested.length ? { suggested } : {}), ...filterPart(spec?.ticketFilter) });
}

/**
 * The plan of the confirm turn, before anything is drafted: the person's own job lines, the model's checks under the
 * line each names, its own "not checked" words, and the real protections (code-owned) as "Always checked".
 * @param {{n: number, text: string, rule: string, rules?: string[]}[]|null|undefined} jobLines
 * @param {{checkItems?: {text: string, fromLine: number[]|null, by?: 'agent'|'you'|'default'|null, key?: string}[], jobType?: string, checks?: string[], notChecked?: string[], protections?: string[], signedFacts?: string[], ticketFilter?: any, picked?: {line: number, text: string}[], notCheckedBy?: Record<string, 'you'|'agent'|'default'>, suggested?: {key: string, line: number, text: string}[], restorable?: {key: string, line: number, text: string}[], editable?: boolean}} plan
 * `signedFacts` = the names of the facts the look signs (so an S1 copy of a signed fact reads as a note, not Not checked)
 * @returns {JobPlan}
 */
export function planFromConfirm(jobLines, plan) {
  const items = Array.isArray(plan?.checkItems) && plan.checkItems.length
    ? plan.checkItems
    : (Array.isArray(plan?.checks) ? plan.checks.map((c) => ({ text: String(c), fromLine: null })) : []);
  const jl = Array.isArray(jobLines) ? jobLines : [];
  /** @type {PlanLine[]} */
  const lines = jl.map((l) => ({ n: l.n, text: l.text, rule: l.rule, rules: lineRules(l), checks: [], refused: [] }));
  /** @type {PlanCheck[]} */
  const loose = [];
  // the person's picks are drawn once, from `plan.picked` (their words, with `kept from last draft`) as `[you picked]` check rows: a close row for the same pick is not a second row
  const hasPicked = Array.isArray(plan?.picked) && plan.picked.length > 0;
  for (const c of items.filter((x) => !(hasPicked && /** @type {any} */ (x).by === 'you' && (/** @type {any} */ (x).pick === true || !(/** @type {any} */ (x).key))))) {
    const by = /** @type {any} */ (c).by === null ? {} : { by: /** @type {'agent'|'you'|'default'} */ (/** @type {any} */ (c).by ?? 'agent') };
    const served = lines.filter((l) => Array.isArray(c.fromLine) && c.fromLine.includes(l.n));
    const key = typeof (/** @type {any} */ (c).key) === 'string' ? { key: /** @type {any} */ (c).key } : {};
    for (const line of served) line.checks.push({ name: c.text, cls: null, ...by, ...key, ...(/** @type {any} */ (c).shape === true ? { shape: true } : {}) });
    if (served.length === 0) loose.push({ name: c.text, cls: null, ...by, ...key });
  }
  const { notChecked, readNotes } = splitReadNotes(plan?.notChecked, plan?.signedFacts);
  // R10 (fwd am16 (6)): the checks the person picked, each under its line, in the one table's plain words (`kept from last draft` rides in `text` when a Revise kept it)
  for (const x of Array.isArray(plan?.picked) ? plan.picked : []) {
    const line = lines.find((l) => l.n === x?.line);
    if (line && typeof x.text === 'string') (line.picked ??= []).push(x.text);
  }
  return finishPlan({
    lines, loose, notChecked, readNotes, alwaysOn: [...(plan?.protections ?? [])], older: false, ...(typeof plan?.jobType === 'string' ? { jobType: plan.jobType } : {}), ...shapeHeadPart(lines), ...filterPart(plan?.ticketFilter),
    ...(plan?.notCheckedBy && typeof plan.notCheckedBy === 'object' && Object.keys(plan.notCheckedBy).length ? { notCheckedBy: plan.notCheckedBy } : {}),
    ...(Array.isArray(plan?.suggested) && plan.suggested.length ? { suggested: plan.suggested } : {}),
    ...(plan?.editable === true ? { editable: true } : {}),
    ...(Array.isArray(plan?.restorable) && plan.restorable.length ? { restorable: plan.restorable } : {}),
  });
}

/** the words of a row the run recorded no verdict for: never "passed" */
export const AUDIT_NO_RESULT = 'no result recorded';

/**
 * The Audit's check list (hamr ruling A, 2026-11-13): the SAME sections as the card, read from the SAME model (`plan` = {@link planFromSpec}'s, plus `guards` = the
 * code-owned protections the confirm card shows), each row with its tag and, after the run, its result. A check's result is the recorded verdict of its own signed stage
 * (`results`: stage name to passed), never re-derived; a row no verdict was recorded for says so. A Not checked row's result is "not checked" (its reason is in its words).
 * The write fence is enforced per write by the gate, so its row reads the gate's own record of THIS run (hamr ruling A, 2026-11-13): `blocked` = the write/edit attempts the gate denied
 * (`held · N writes blocked`), or `null` when the run's gate record is missing (said in plain words, never "held").
 * Each row reads ITS OWN recorded result when the close recorded one (`rowRes`, piece 4: `{results: key -> {result, why?}, unclaimed: line -> words}`), else (a close recorded before rows existed) the verdict of its stage.
 * A gap no row owns is its own failed item of its line, in the gap's words.
 * @param {JobPlan} plan @param {string[]} guards @param {Map<string, boolean>|null} results @param {number|null} [blocked] @param {boolean} [closeRan] the results are a CLOSE's (the latest), so a declared stage missing from them was not reached (the close stops at its first red); else a stage no verdict was recorded for reads none
 * @param {{results: Map<string, {result: string, why?: string}>, unclaimed: Map<number, string[]>}|null} [rowRes]
 * `loose` = the job-level rows with their `other · ` words, for the Result tab's reader only (not drawn on the Audit)
 * @returns {{checks: AuditRow[], notChecked: AuditRow[], always: AuditRow[], loose: AuditRow[], lines: {n: number, text: string, checks: AuditRow[], notChecked: AuditRow[]}[], jobNotChecked: AuditRow[], shapeHead?: string, suggested?: {key: string, line: number, text: string}[]}}
 */
export function auditChecksOf(plan, guards, results, blocked = null, closeRan = false, rowRes = null) {
  /** @param {string|undefined|null} stage @returns {'passed'|'failed'|'none'|'not-reached'} */
  const verdict = (stage) => (!stage || !results ? 'none' : (!results.has(stage) ? (closeRan ? 'not-reached' : 'none') : (results.get(stage) ? 'passed' : 'failed')));
  /** @type {AuditRow[]} */
  const checks = [];
  /** one row: its own recorded result when there is one, else its stage's verdict @param {{by?: any, stage?: string, key?: string, fence?: true, shape?: true}} c @param {string} text @returns {AuditRow} */
  const rowOf0 = (c, text) => {
    const shape = c.shape === true ? { shape: /** @type {const} */ (true) } : {};
    // the fence row reads the gate's own record of THIS run (never a stage verdict): held · N writes blocked, or the record is missing
    if (c.key === FENCE_KEY || c.fence === true) {
      const by = c.fence === true ? /** @type {'you'} */ ('you') : /** @type {'default'} */ ('default');
      return blocked === null
        ? { text, by, result: /** @type {'record-missing'} */ ('record-missing'), word: "the gate's record for this run is missing", key: String(c.key) }
        : { text, by, result: /** @type {'held'} */ ('held'), word: `held · ${blocked} ${blocked === 1 ? 'write' : 'writes'} blocked`, key: String(c.key) };
    }
    const own = c.key ? rowRes?.results.get(c.key) : undefined;
    if (!own) return { text, by: c.by ?? null, result: verdict(c.stage), ...(c.key ? { key: c.key } : {}), ...shape };
    // `unread`: the line's file could not be read, so this row was not looked at: never passed, never failed
    return { text, by: c.by ?? null, result: own.result === 'passed' ? 'passed' : own.result === 'failed' ? 'failed' : 'none', ...(own.result === 'failed' && own.why ? { why: own.why } : {}), key: String(c.key), ...shape };
  };
  /** @param {{by?: any, stage?: string, key?: string, fence?: true, shape?: true}} c @param {string} text @returns {AuditRow} */
  const rowOf = (c, text) => ({ ...rowOf0(c, text), kind: kindOfCheck(c) });
  for (const l of plan.lines) {
    // a shape row reads `name · sentence` as the card does (signed mock C): no `line N ·` prefix, the heading above says what is checked
    for (const c of l.checks) checks.push(rowOf(c, c.shape === true ? c.name : `line ${l.n} · ${c.name}`));
    for (const u of rowRes?.unclaimed.get(l.n) ?? []) checks.push({ text: `line ${l.n} · ${u}`, by: null, result: 'failed' });
  }
  // the job-level rows no line owns (the `$` defaults, the write fence) are the Audit's "Always checked" (fwdloop); `loose` keeps them with their old `other · ` words for the Result tab's one reader
  const loose = plan.loose.map((c) => rowOf(c, `other · ${c.name}`));
  const looseAlways = plan.loose.map((c, i) => ({ ...loose[i], text: c.name }));
  /** @type {AuditRow[]} */
  const notChecked = [];
  const by = plan.notCheckedBy ?? {};
  // the truth of a shape line's items is told in its own words (signed mock C: no `line N ·` prefix)
  for (const l of plan.lines) for (const r of l.refused) notChecked.push({ text: r.includes(SHAPE_TRUTH_WORDS) ? SHAPE_TRUTH_WORDS : `line ${l.n} · ${r}`, by: by[r] ?? (r.includes(SHAPE_TRUTH_WORDS) ? 'default' : null), result: 'not-checked' });
  for (const r of plan.notChecked) notChecked.push({ text: r, by: by[r] ?? null, result: 'not-checked' });
  const names = guards.length > 0 ? guards : plan.alwaysOn;
  // a guard/fence row the loose rows already show (same signed row: the fence key, the guard's stage or key) is shown once, as the loose row
  const shown = (/** @type {string} */ head) => plan.loose.some((c) => (head === 'write fence' ? c.key === FENCE_KEY : (c.stage === head || (typeof c.key === 'string' && c.key.endsWith(`.$guard.${head}`)))));
  const always = [...looseAlways, ...names.filter((g) => !shown(g.split(' — ')[0])).map((g) => {
    const head = g.split(' — ')[0];
    const file = /^line (\d+) file$/.exec(head);
    // the write fence is held by the gate (the row reads the gate's own record, above), never another stage's verdict
    const stage = file ? `line-${file[1]}` : (head === 'write fence' ? null : head);
    if (head === 'write fence') {
      return blocked === null
        ? { text: g, by: /** @type {'default'} */ ('default'), result: /** @type {'record-missing'} */ ('record-missing'), word: "the gate's record for this run is missing" }
        : { text: g, by: /** @type {'default'} */ ('default'), result: /** @type {'held'} */ ('held'), word: `held · ${blocked} ${blocked === 1 ? 'write' : 'writes'} blocked` };
    }
    return { text: g, by: /** @type {'default'} */ ('default'), result: verdict(stage) };
  })];
  // the signed look (hamr 2026-11-19): one block per job line, each with its CHECKED rows (words without a `line N ·` prefix) and its NOT CHECKED rows; the job-level rows no line owns come apart
  /** @param {NcRow} n @returns {AuditRow} */
  const ncOf = (n) => ({ text: n.text, by: n.by ?? null, result: 'not-checked', ...(n.why ? { why: n.why } : {}) });
  const ncRows = plan.ncRows ?? [];
  const lineBlocks = plan.lines.map((l) => ({
    n: l.n, text: l.text,
    checks: [...l.checks.map((c) => rowOf(c, c.name)), ...(rowRes?.unclaimed.get(l.n) ?? []).map((u) => /** @type {AuditRow} */ ({ text: u, by: null, result: 'failed', kind: 'truth' }))],
    notChecked: ncRows.filter((n) => n.line === l.n).map(ncOf),
  }));
  const jobNotChecked = ncRows.filter((n) => n.line === 0).map(ncOf);
  for (const r of [...checks, ...loose, ...always, ...lineBlocks.flatMap((b) => b.checks)]) if (r.result === 'not-reached') r.word = NOT_REACHED.word;
  return { checks, notChecked, always: always.map((r) => ({ kind: /** @type {'file'} */ ('file'), ...r })), loose, lines: lineBlocks, jobNotChecked, ...(plan.shapeHead ? { shapeHead: plan.shapeHead } : {}), ...(Array.isArray(plan.suggested) && plan.suggested.length ? { suggested: plan.suggested } : {}) };
}
