// The authoring runner's SIGNING readout — the goal, and the stages that will
// judge it — in the one place a test can reach it.
//
// PANEL-BUILD.md P0 task 4/4 — moved here (was `scripts/author-readout.mjs`)
// because its callers (`src/authorrun.js`, `src/interviewrun.js`) now live
// under `src/`, and `tsconfig.json`'s `rootDir: ./src` refuses an import that
// reaches back out into `scripts/`. This module carries no executable
// top-level code and no logic changed in the move — only the three relative
// import paths below, from `../src/x.js` to `./x.js`.
//
// The lines a person actually signs against live here rather than inline in
// the runner, and the runner calls them — the same reason `src/u-readout.js`
// exists.
//
// F87 is the whole point of the pairing. The goal must state everything the close
// will judge, and NOTHING derives one from the other or checks them against each
// other; an unstated stage is a cost the run discovers at its tail. The only
// defence is that the person signing reads both halves at once — and neither
// signing surface offered that: this one printed the declaration and never the
// goal, run-u's --approve gate printed the goal and never the declaration.
// A half of a reading is not a smaller reading; it is a different one.
//
// The ceiling parse and the crash record below are here for the same one reason,
// not because they are readouts: the runner is a script, and a rule no test can
// reach is a rule nothing checks.
import { scrubRaw } from './text.js';
import { checkTimedOutText } from './kinds.js';
import { survivorsText } from './shell.js';
export { checkTimedOutText };
import { panelMoney2 } from './panelmoney.js';
import { redactSecrets } from './validate.js';
import { stepFileRel } from './rubricstep.js';
import { lineRules } from './jobline.js';
import { jobTypeLine } from './sourcedefaults.js';
import { planFromSpec, kindOfCheck } from './panel/jobplan.js';
import { decidedWords } from './draftspend.js';
import { ticketFilterWords } from './ticketfilter.js';
import { withoutNotSpent } from './refusalwords.js';

/**
 * @param {{goal?: string|null, closeDecl?: any}} spec the RESOLVED spec — the bytes
 *   that get hashed and signed, never the operator's draft and never the authored
 *   half on its own.
 * @returns {string[]} one console line each, in print order.
 */
export function declarationLines({ goal, closeDecl }) {
  // An absent goal reads as ABSENT. A bare `goal` label with nothing after it is
  // indistinguishable from a goal that says nothing, and this readout exists to
  // make exactly that kind of silence visible.
  const lines = [`goal       ${goal === undefined || goal === null || goal === '' ? '(none — the draft carried no goal, and a close judges against one)' : JSON.stringify(goal)}`];
  lines.push('declaration');
  for (const s of closeDecl?.stages ?? []) {
    lines.push(`  ${s.name}  [${s.kind}]${s.offer === false ? '  (not lendable)' : ''}${(s.needs ?? []).length ? `  needs: ${s.needs.join(', ')}` : ''}`);
    lines.push(`      params ${JSON.stringify(s.params ?? {})}`);
  }
  for (const n of closeDecl?.notes ?? []) lines.push(`  note: ${n}`);
  return lines;
}

/**
 * F176'S FALLBACK, SAID OUT LOUD — the revise ladder kept the NEWEST SOUND
 * declaration rather than the last one it happened to try, because "kept the
 * last accepted revision" is not the same claim as "kept the best revision"
 * (docs/wiki/FINDINGS.md F176). Absent on every run where the fallback never
 * fired (the overwhelming majority), which is why this returns an EMPTY list
 * rather than a "no fallback" line — a green close has nothing to say here and
 * printing it every run would be noise, not information.
 * @param {{fellBack?: {from: string, to: string, brokenStages: string[]}|null}|null} authoring `authored.authoring`
 * @returns {string[]}
 */
export function fellBackLines(authoring) {
  const fb = authoring?.fellBack;
  if (!fb) return [];
  const stages = fb.brokenStages?.length ? fb.brokenStages.join(', ') : '(unnamed)';
  return [`FELL BACK  ${fb.from} broke ${fb.brokenStages?.length ?? 0} check(s) (${stages}) — kept ${fb.to} instead`];
}

/**
 * THE CONFIRM TURN'S OPEN QUESTIONS (PRD item 33 M3 piece 4, ruling 5's D3
 * addendum) — shown at the SIGNING readout, from `authored.json`'s own
 * `confirmed.openQuestions`, never added to the signed spec format itself
 * (D4: the closeDecl's `notes` are the model's own record; this is the
 * person's "fix" text from a round that hit the 2-round cap, ruling 5,
 * passed to the composer verbatim rather than spending a 3rd call, D3). A
 * close with none is shown as `(none)` rather than an empty line — the
 * absence is itself part of what the signer reads before signing.
 * @param {{openQuestions?: string[]}|null} confirmed `authored.confirmed`
 * @returns {string[]}
 */
export function openQuestionLines(confirmed) {
  const qs = confirmed?.openQuestions ?? [];
  if (!qs.length) return ['open questions  (none)'];
  const lines = [`open questions  ${qs.length} — the confirm turn hit its 2-round cap with a "fix" still pending; read `
    + 'these before you sign'];
  for (const q of qs) lines.push(`  ? ${q}`);
  return lines;
}

/**
 * F175's open half, said at the SIGNING readout too (run mu0voeo4, hamr's
 * 2026-09-16 ruling) — every question the plan raised that "Confirm" or
 * "Type the goal yourself" forced the person to answer inline, from
 * `authored.json`'s own `confirmed.answeredQuestions`. Shown only when
 * non-empty (the overwhelming majority of plans raise no question at all,
 * and printing an empty block every run would be noise, not information) —
 * unlike {@link openQuestionLines}, an empty list here says nothing, because
 * absence is the ordinary case, not a fact the signer needs flagged.
 * @param {{answeredQuestions?: string[]}|null} confirmed `authored.confirmed`
 * @returns {string[]}
 */
export function answeredQuestionLines(confirmed) {
  const qas = confirmed?.answeredQuestions ?? [];
  if (!qas.length) return [];
  const lines = [`answered questions  ${qas.length} — the plan raised these and the person answered them inline before signing`];
  for (const qa of qas) for (const line of String(qa).split('\n')) lines.push(`  ${line}`);
  return lines;
}

/**
 * THE AUTHORING CEILING, parsed from `--budget`. Housed here for the same reason
 * the readout above is: the runner is a script, and a rule no test can reach is a
 * rule nothing checks.
 *
 * ABSENT IS UNBOUNDED, and that is the only way to get there. A malformed value
 * is an ERROR rather than a fallback: `--budget banana` silently collapsing to
 * "no ceiling" is precisely the failure this flag exists to prevent, wearing the
 * operator's own typo. Zero and negatives are rejected on the same rule — a
 * ceiling that can fund nothing is a typo for "unbounded" far more often than it
 * is a request, and the honest way to ask for nothing is not to ask.
 *
 * There is NO DEFAULT anywhere in this function, deliberately: a defaulted cap is
 * a silent second ceiling (the `maxWallMs` precedent), and the number is the
 * operator's to set or to decline.
 * @param {string|null} raw the argv value, or null when the flag was not given
 * @returns {{ceilingUsd: number|null, error: string|null}}
 */
export function parseCeiling(raw) {
  if (raw === null) return { ceilingUsd: null, error: null };
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    return {
      ceilingUsd: null,
      error: `--budget ${raw} is not a positive number of dollars — omit the flag entirely to run UNBOUNDED, which is `
        + 'stated on stdout; there is no way to ask for a ceiling and get none by accident',
    };
  }
  return { ceilingUsd: n, error: null };
}

/**
 * The ceiling's header line. An UNBOUNDED run is ANNOUNCED — printed before the
 * provider is built, so it reaches stdout ahead of the first paid byte rather
 * than being inferred from the total afterwards. An unbounded run is legal; it is
 * never allowed to be an accident.
 * @param {number|null} ceilingUsd
 */
export function ceilingLine(ceilingUsd) {
  return ceilingUsd === null
    ? 'budget   UNBOUNDED — no --budget was given, so nothing stops this pipeline spending; spend is reported, never capped'
    : `budget   $${ceilingUsd} ceiling — the pipeline stops BETWEEN metered calls once the spend reaches it`;
}

/**
 * ONE PROGRESS PHASE, as a console line.
 *
 * The pipeline used to run up to ~15 minutes saying nothing between
 * `author-start` and its result — a real survey ladder, a real declaration
 * ladder, and a real toolchain per close stage, all inside one await. Silence
 * and a hang are the same bytes on a terminal, and the operator's only lever is
 * to kill a run that may be working.
 *
 * It says WHAT is happening, never how far along it is: there is no honest
 * fraction to print (a survey attempt has no progress, and a suite stage
 * finishes when it finishes), and an invented percentage is a number nobody
 * measured. What it does carry is the two facts a person waiting actually uses —
 * which phase, and how long the last thing took.
 *
 * `durationMs` prints as UNKNOWN when it is absent rather than as 0 (F6's rule,
 * in its time form): a stage whose duration was never measured did not take no
 * time.
 * @param {string} phase @param {any} [data]
 * @returns {string}
 */
export function phaseLine(phase, data = {}) {
  const ms = (/** @type {any} */ v) => (typeof v === 'number' && Number.isFinite(v) ? `${(v / 1000).toFixed(1)}s` : 'unknown');
  switch (phase) {
    case 'seed': return '· reading the seed commit…';
    case 'scout': return `· scout running (up to ${data.attempts ?? '?'} attempt(s)) — a real survey over the repository…`;
    case 'scout-done': return `· scout ${data.state ?? 'unknown'} — ${data.facts ?? 0} fact(s)`;
    case 'look': return '· looking at your input — a read-only search for the facts the job asks for…';
    case 'shape-skipped': return `· the shape look did not complete: ${data.reason ?? 'unknown'}; going on without a shape`;
    case 'look-done': return `· look ${data.state ?? 'unknown'} — ${data.facts ?? 0} fact(s) can be checked`;
    case 'fence-point': return '· pointing at the files your rules keep as they are…';
    case 'fence-point-done': return data.reason ? `· pointing failed (${data.reason}); those rules are asked about` : `· ${data.kept ?? 0} of ${data.sent ?? 0} pointer(s) proved by code`;
    case 'ledger-suggest': return '· suggesting extra checks from your input…';
    case 'ledger-built': { const rows = Array.isArray(data.rows) ? data.rows : []; const not = rows.filter((/** @type {any} */ r) => r.state === 'not-checked').length; return `· the list of checks: ${rows.length} row(s), ${not} not checked`; }
    case 'draft-ledger-try': return `·   ${data.label}: ${data.kept ?? '?'} edit(s) kept, ${(data.refused ?? []).length} refused`;
    case 'draft-ledger': { const rows = Array.isArray(data.rows) ? data.rows : []; const n = (/** @type {string} */ st) => rows.filter((/** @type {any} */ r) => r.state === st).length; return `· the list at the end: ${n('built')} built, ${n('not-checked')} not checked`; }
    case 'listing': return '· listing the files the declaration may name…';
    case 'listing-done': return `· listing ${data.stop ? `STOPPED (${data.stop})` : `${data.files ?? 'unknown'} file(s)`}`;
    case 'author': return '· authoring the close declaration…';
    case 'author-try-failed': return `·   ${data.call} refused — ${tryRefusedText(data)}`;
    case 'author-call': return `· ${data.call} (call ${(data.i ?? 0) + 1} of up to ${(data.of ?? 0) + 1})…`;
    case 'seed-read': return `· measuring ${data.stages ?? '?'} stage(s) at the seed — each one runs a real toolchain…`;
    case 'stage': return `·   ${data.stage} [${data.kind}] ${data.verdict} — ${ms(data.durationMs)}`;
    case 'seed-read-done': return `· seed read done (${data.stages ?? '?'} stage(s))`;
    // A phase this renderer does not know is PRINTED, not swallowed: the callers
    // are the library's own seams and a new one appearing unrendered is how a
    // readout silently stops covering what it reports on.
    default: return `· ${phase} ${JSON.stringify(data ?? {})}`;
  }
}

/** an ABSENT field stays absent — `null`, never a filled-in guess — and every
 * field that survives goes through the ONE redactor on its way to a file that
 * outlives the run. `name`/`message`/`code` are short, but `message` is the field
 * most likely in this whole record to quote a path, a URL or an environment value
 * back at us, so it rides the same inventory as everything else.
 * @param {unknown} v */
const field = (v) => (v === undefined || v === null ? null : redactSecrets(String(v)));

/**
 * ONE crashed authoring run, ready for the spine.
 *
 * It exists because a crash used to leave NO body. `run-author.mjs` awaited the
 * paid pipeline at the top level, so a throw anywhere inside it went to the
 * operator's terminal as an unhandled rejection and the spine kept exactly one
 * line — `author-start` — which is byte-for-byte what a run still in flight looks
 * like. The terminal scrolls; the spine is the record.
 *
 * The STACK is the evidence (the incident that minted this had no idea WHERE the
 * throw came from), and a stack is the one field here that can be arbitrarily
 * long and can quote anything the process had open. So it goes through `scrubRaw`
 * — the ONE persist boundary for a raw blob — which redacts it over the same
 * `SECRET_PATTERNS` inventory the validator reds on and bounds it with the bound
 * announcing its own size (F28). Nothing here is hand-rolled: a second spelling
 * of either rule is how the two drift.
 *
 * A non-Error throw (a string, a plain object) is honest rather than coerced into
 * an Error shape: it has no `name`, so `name` is `null`, and `String(err)` is what
 * lands in the raw.
 * @param {unknown} err whatever was thrown
 * @returns {{name: string|null, message: string|null, code: string|null,
 *   raw: ReturnType<typeof scrubRaw>}}
 */
export function crashRecord(err) {
  const e = /** @type {any} */ (err);
  const obj = e !== null && (typeof e === 'object' || typeof e === 'function');
  const stack = obj && typeof e.stack === 'string' && e.stack ? e.stack : String(err);
  // ONE level of `cause`, and no recursion: a wrapped throw names its origin in
  // exactly that field, and `scrubRaw` already knows how a diagnosis becomes
  // persistable (it redacts `reason` through the same inventory). Walking a chain
  // would be speculative code standing over a shape nothing here has produced.
  const cause = obj ? e.cause : undefined;
  return {
    name: field(obj ? e.name : undefined),
    message: field(obj ? e.message : undefined),
    code: field(obj ? e.code : undefined),
    raw: scrubRaw({
      label: 'author-crash',
      attempt: 1,
      text: stack,
      reason: cause === undefined || cause === null ? null : String(cause?.message ?? cause),
    }),
  };
}

// ── THE PLAIN REASON FOR A REFUSED RUBRIC PROPOSAL ──────────────────────────
//
// A rubric draft that stopped at `proposal-invalid` / `rubric-invalid` used to
// say only that code, and the technical reds behind it were lost to the person
// (live, panel session smv0j8bp2pbyn, 2026-10-09; hamr: "A user should get a
// reason that they can understand and do something about"). ONE owner: the
// panel session and the CLI both print `proposalStopText`, so there is one
// spelling and two doors. Every sentence is written HERE, by code — the model
// never words a reason — and the structured red travels beside it so the record
// loses nothing.

/** the longest case name / quoted piece a plain sentence will carry */
const PLAIN_QUOTE_MAX = 60;
/** the most bullets a message lists before it says how many more there are */
const PLAIN_MAX_BULLETS = 8;
/** the most reds one drafting-log record carries, and the longest string in any of them */
const RECORD_MAX_REDS = 40;
const RECORD_STR_MAX = 600;

/** a code-written sentence that carries the person's own words (a rubric-step sorting red): scrubbed and one line, bounded wide enough to stay whole
 * @param {unknown} s @returns {string} */
function fullText(s) {
  // every caller renders a drafting refusal AFTER a model call was paid; a red text written for the $0 front doors ends "Nothing spent." — false here
  const one = withoutNotSpent(redactSecrets(String(s ?? '')).replace(/\s+/g, ' ').trim());
  return one.length > 400 ? `${one.slice(0, 400)}…` : one;
}

/** model-derived text in a person-facing line: scrubbed, one line, bounded
 * @param {unknown} s @returns {string} */
function safeText(s) {
  const one = withoutNotSpent(redactSecrets(String(s ?? '')).replace(/\s+/g, ' ').trim());
  return one.length > PLAIN_QUOTE_MAX ? `${one.slice(0, PLAIN_QUOTE_MAX)}…` : one;
}

/**
 * @typedef {{code: string, path: string, detail: string, [k: string]: any}} PlainRed
 * @typedef {{kind: string, sentence: string, red: PlainRed}} PlainReason
 */

/** a shape red on a rubric-step stage's own parameters (live fix B3): invalid-value / missing-field at `stages[n].params.step|parts…` */
const isRubricShape = (/** @type {PlainRed} */ r) => (r.code === 'invalid-value' || r.code === 'missing-field') && /^stages\[\d+\]\.params\.(step|parts)\b/.test(r.path);

/**
 * The plain sentence for a shape red on a rubric-step: WHERE (stage, part, fact, field — counted from 1, the way the plan card shows
 * them) and WHAT is wrong, in the red's own detail. Code-worded, secret-scrubbed.
 * @param {PlainRed} r @returns {string}
 */
function rubricShapeSentence(r) {
  const m = /^stages\[(\d+)\]\.params\.(.*)$/.exec(r.path);
  const where = [`stage ${Number(m?.[1] ?? 0) + 1}`];
  for (const seg of (m?.[2] ?? '').split('.').filter(Boolean)) {
    const idx = /^(parts|facts)\[(\d+)\]$/.exec(seg);
    if (idx) where.push(`${idx[1] === 'parts' ? 'part' : 'fact'} ${Number(idx[2]) + 1}`);
    else if (seg !== 'parts' && seg !== 'facts') where.push(`field "${safeText(seg)}"`);
  }
  return `The model's check for a job line is not shaped right (${where.join(', ')}): ${fullText(r.detail).replace(/\.$/, '')}.`;
}

/**
 * The ONE table of plain kinds → sentence builders. A builder gets the red. `unmapped` is the only kind the table does not list.
 * Order matters: the first matching entry wins.
 * @type {{kind: string, when: (r: PlainRed) => boolean, say: (r: PlainRed) => string}[]}
 */
const PLAIN_TABLE = [
  // Part 1b live fix B3: the rubric-step reds are whole sentences already (src/rubricstep.js); a shape red on its parameters is worded here
  { kind: 'rubric-red', when: (r) => r.code.startsWith('rubric-'), say: (r) => fullText(r.detail) },
  { kind: 'rubric-shape', when: isRubricShape, say: (r) => rubricShapeSentence(r) },
];

/**
 * Every plain kind the table can emit — the list the test enumerates against.
 * @returns {string[]}
 */
export function plainKinds() {
  return PLAIN_TABLE.map((e) => e.kind);
}

/**
 * Map the technical reds of a refused proposal to plain sentences, one per red.
 * An unknown code is NEVER dropped: it becomes a generic sentence that still
 * quotes the code and path, under the kind `unmapped`.
 * @param {PlainRed[]} reds
 * @returns {PlainReason[]}
 */
export function plainReasons(reds) {
  return (Array.isArray(reds) ? reds : []).map((red) => {
    const r = /** @type {PlainRed} */ ({ ...red, code: String(red?.code ?? ''), path: String(red?.path ?? ''), detail: String(red?.detail ?? '') });
    const hit = PLAIN_TABLE.find((e) => e.when(r));
    if (hit) return { kind: hit.kind, sentence: hit.say(r), red: r };
    return {
      kind: 'unmapped',
      sentence: `The model's proposal failed a check that has no plain wording yet ("${safeText(r.code)}" at ${safeText(r.path)}).`,
      red: r,
    };
  });
}

/**
 * The money clause: the measured figure, "at least" when a call was unpriced,
 * and `null` when there is no honest figure (the caller then says unknown or
 * drops the clause — never a zero).
 * @param {{knownUsd?: number|null, spendComplete?: boolean|null}|null|undefined} spend
 * @returns {string|null}
 */
function spendText(spend) {
  if (!spend || typeof spend.knownUsd !== 'number' || !Number.isFinite(spend.knownUsd)) return null;
  return `${spend.spendComplete === false ? 'at least ' : ''}${panelMoney2(spend.knownUsd)}`;
}

/**
 * WHY one drafting try was refused, in the code's own words: the unique `detail` of each red it raised (the same sentences
 * `draftStopText` quotes at a stop), else the plain `reason` the loop gave (a seed-read failure raises no red). Scrubbed,
 * one line, bounded; never empty.
 * @param {{reds?: PlainRed[]|null, reason?: string|null}} o
 * @returns {string}
 */
export function tryRefusedText({ reds = null, reason = null }) {
  const said = [...new Set((Array.isArray(reds) ? reds : []).map((r) => fullText(r?.detail)).filter(Boolean))];
  if (said.length === 0 && reason) said.push(fullText(reason));
  if (said.length === 0) return 'no reason was recorded';
  const text = said.slice(0, 3).join('; ') + (said.length > 3 ? `; …and ${said.length - 3} more` : '');
  return text.length > 600 ? `${text.slice(0, 600)}…` : text;
}

/** the most characters of a refused declaration the drafting log keeps (a bigger one is kept as cut text, said so) */
const DECLARATION_RECORD_MAX = 60000;

/**
 * A refused declaration as the drafting log keeps it (live fix A3), so a failed draft can be read and replayed at $0: the declaration
 * itself, every secret masked as everywhere else (the JSON text goes through `redactSecrets`, then parses back), and bounded.
 * @param {unknown} declaration
 * @returns {{declaration: unknown}|{declarationText: string, declarationCut: true}|{}} nothing when there is no declaration
 */
export function declarationRecord(declaration) {
  if (declaration === undefined || declaration === null) return {};
  let text;
  try { text = redactSecrets(JSON.stringify(declaration)); } catch { return {}; }
  if (typeof text !== 'string') return {};
  if (text.length > DECLARATION_RECORD_MAX) return { declarationText: text.slice(0, DECLARATION_RECORD_MAX), declarationCut: true };
  try { return { declaration: JSON.parse(text) }; } catch { return { declarationText: text, declarationCut: true }; }
}

/** one red as a line of a stop message: a rubric red is a whole sentence already, a rubric shape red is worded by code, any other is bounded
 * @param {any} r @returns {string} */
function said1(r) {
  const red = /** @type {PlainRed} */ ({ code: String(r?.code ?? ''), path: String(r?.path ?? ''), detail: String(r?.detail ?? '') });
  if (red.code.startsWith('rubric-')) return fullText(red.detail);
  return isRubricShape(red) ? rubricShapeSentence(red) : safeText(red.detail);
}

// ── ANY DRAFTING STOP, in plain words (P7 item 6, live session smv2bzdqmp0f8, 2026-10-10) ───────────────────────────
// A provider-red used to reach the panel as the bare line "Stopped: provider-red" — a code, no reason. Every stop of the
// drafting loop that is not a rubric-proposal or signing refusal (those have their own wording above and below) now says
// what happened, what it cost and what to do, in words. The stop's own reds are quoted (scrubbed, bounded), never dropped.

/** the reason inside a `scout-absent` red's detail: `the survey is ABSENT (<reason>) — an absent facts object ...` (src/authorflow.js) */
const SCOUT_REASON_RE = /^the survey is [^(]*\((.*)\) — an absent facts/s;

/**
 * ONE owner of the plain sentence for every drafting stop code (hamr 2026-10-09: "a user should get a reason they can
 * understand and do something about"). What happened; `STOP_TODO` below overrides the default "draft again" where that is wrong.
 * Used by `draftStopText` for every stop the panel and the CLI show; a code not listed reads `STOP_UNKNOWN`, never the raw code.
 * @type {Record<string, string>}
 */
export const STOP_HEADS = {
  'provider-red': 'The AI provider failed before a usable plan came back — a connection or service fault, not a problem with your job.',
  'artifact-red': 'The AI answered, but its answer could not be used as a plan.',
  'cap-halt': 'Drafting stopped on your cost cap.',
  'pricing-red': 'Drafting stopped: the cost of a call could not be priced, so the cap cannot be enforced.',
  'max-revisions': 'The AI used all its tries without a plan that passed the checks.',
  precheck: 'Drafting stopped before any call: something it needs was missing.',
  unchanged: 'Drafting stopped: the AI sent the same plan twice.',
  'scout-absent': 'Drafting stopped: the first look at your repo or input did not complete.',
  refused: 'Drafting stopped: something in the job or its inputs is not allowed.',
  'interview-incomplete': 'Drafting stopped: the job form was not complete, so there was nothing to draft from.',
  'broken-close': 'Drafting stopped: the final check the model wrote could not run.',
  'plan-red': 'Drafting stopped: the plan code built from your checks did not pass its own gate. That is a fault in the build, not in your job.',
  'listing-absent': 'Drafting stopped: the list of your files was not available, so the checks could not name any.',
  'listing-conflict': 'Drafting stopped: the list of your files was given twice and the two did not agree.',
  'listing-unreadable': 'Drafting stopped: your repo\'s file list could not be read.',
  'non-code-source': 'Drafting stopped: this source is not a code repo, and this kind of job only works on code.',
  'authoring-failed': 'Drafting stopped for a reason that was not recorded.',
  'confirm-abandoned': 'Drafting stopped: the confirm step ended before you answered, so nothing was signed.',
  'confirm-restart': 'Drafting stopped: you chose to start over, so nothing was signed.',
};

/** the "What to do" for the stops where "draft again" is not the right advice */
const STOP_TODO = /** @type {Record<string, string>} */ ({
  refused: 'change what the message above names, then draft again.',
  'interview-incomplete': 'fill in every line of the job form, then draft again.',
  'non-code-source': 'point the job at a code repo, or use a folder or file job instead.',
  'listing-unreadable': 'check the repo is a readable git repo with at least one commit, then draft again.',
  'confirm-abandoned': 'start a new draft when you are ready; nothing more was spent.',
  'confirm-restart': 'change the answers you want and start the draft again.',
  'plan-red': 'draft again; if it stops the same way twice, report it (nothing was spent on a close).',
  'check-timed-out': 'make the tests finish sooner (or point the job at a faster test command), then draft again.',
});

/** a stop code this table does not know: still plain words, never the code */
const STOP_UNKNOWN = 'Drafting stopped for a reason this screen has no wording for.';

/**
 * @param {{stop: string, reds?: PlainRed[]|null, refusal?: {detail?: string}|null,
 *   spend?: {knownUsd?: number|null, spendComplete?: boolean|null}|null, wholeJob?: boolean}} o `wholeJob` - a rubric job on the person's
 *   own inputs (PART 1c, I1): a failed draft asks nothing piecemeal; the person reviews the whole job and submits it again
 * @returns {string}
 */
export function draftStopText({ stop, reds = null, refusal = null, spend = null, wholeJob = false }) {
  const spent = spendText(spend);
  // PRD v1.107 Part 5b: too many early asks - the code-owned list (every ask and its reading) is the whole message, quoted in full
  if (stop === 'look-asks-too-many') {
    const detail = (Array.isArray(reds) ? reds : []).find((r) => r?.code === 'look-asks-too-many')?.detail;
    if (detail) return `${redactSecrets(String(detail))}\nSpent so far: ${spent ?? 'unknown'}.`;
  }
  // the Destination check's own stop (two wrong answers): the code's own sentence is the whole message
  if (stop === 'destination-stop') {
    const detail = (Array.isArray(reds) ? reds : []).find((r) => r?.code === 'destination-stop')?.detail;
    if (detail) return `${redactSecrets(String(detail))}\nSpent so far: ${spent ?? 'unknown'}.`;
  }
  const heads = STOP_HEADS;
  const redList = Array.isArray(reds) ? reds : [];
  // F217: the first look at the repo failing (a dropped connection, a timeout) arrives as a `precheck` stop with a
  // `scout-absent` red. That is NOT "something it needs was missing", and its reason sits past the 60-char quote bound
  // behind a fixed lead-in, so the person saw neither. Word it as the scout's stop and quote the reason in full (scrubbed).
  const scoutRed = stop === 'precheck' ? redList.find((r) => r?.code === 'scout-absent') : undefined;
  // a starting check that hit the limit: the plain words name the limit that bound it (carried on the red), the real stop text follows beneath
  const timedOutRed = stop === 'check-timed-out' ? redList.find((r) => r?.code === 'check-timed-out' && typeof r.limitMs === 'number') : undefined;
  const head = timedOutRed ? checkTimedOutText(timedOutRed.limitMs) : scoutRed ? heads['scout-absent'] : (Object.hasOwn(heads, stop) ? heads[stop] : STOP_UNKNOWN);
  /** @type {string[]} */
  const said = scoutRed
    ? [SCOUT_REASON_RE.exec(String(scoutRed.detail ?? ''))?.[1]
      ?.replace(/\s+/g, ' ').trim().slice(0, 240) ?? safeText(scoutRed.detail)].map((x) => redactSecrets(x)).filter(Boolean)
    : [...new Set(redList.map((r) => said1(r)).filter(Boolean))];
  if (said.length === 0 && refusal?.detail) said.push(safeText(refusal.detail));
  const lines = [`${head} Spent so far: ${spent ?? 'unknown'}.`];
  // a kill that left processes running: who, and the one command that stops them (said only then)
  const left = [...new Set(redList.flatMap((r) => (Array.isArray(r?.survivors) ? r.survivors.filter((/** @type {unknown} */ n) => Number.isInteger(n)) : [])))];
  if (left.length) lines.push(survivorsText(left));
  if (said.length) {
    lines.push('What it said:');
    for (const x of said.slice(0, PLAIN_MAX_BULLETS)) lines.push(` • ${x}`);
    if (said.length > PLAIN_MAX_BULLETS) lines.push(` • …and ${said.length - PLAIN_MAX_BULLETS} more.`);
  }
  lines.push(stop === 'cap-halt' || stop === 'pricing-red'
    ? 'What to do: raise the cap or fix the price in Settings, then draft again.'
    : Object.hasOwn(STOP_TODO, stop) ? `What to do: ${STOP_TODO[stop]}`
    : (wholeJob ? 'What to do: review the whole job - every line and its ~ rules, and the inputs - and submit it again.' : 'What to do: draft again.'));
  return lines.join('\n');
}

// ── THE SIGNING GATES' REFUSAL, in plain words (hamr, 2026-10-09) ──────────────────────────
//
// `prepareSigning` (src/authorjob.js) can refuse with a list of reds from three gates (the old fourth, the calibration gate, is gone).
// Same principle as the proposal text above ("a user should get a reason that they can understand and do
// something about"): one owner, written by code, the structured reds travel beside it in the drafting log.
//
// WHOSE FAULT. A calibration-miswrite is NOT claimed to be the model's mistake: the practice case was written by
// the model, but the check can be the one that is wrong (live, 2026-10-09: two of three misses were our rule).
// The text says the practice case and the check DISAGREE, and leaves it at that.
//
// EVERY RED CODE REACHABLE AT THE REFUSAL, enumerated from source:
//   gate 1a/1b (the declaration; validateJob + validateCloseDecl): DECLARATION_CODES below, plus seed-unreadable
//     and listing-unreadable (authorjob.js)
//   gate 2 (precheck): broken-close
//   gate 3 refuses with NO red at all (refusal only: the close already passes at the seed)
// An unknown code is never dropped: it becomes a generic sentence that quotes the code.

/** codes the declaration gates (validateJob, validateCloseDecl) raise: one plain sentence covers the family */
export const DECLARATION_CODES = Object.freeze([
  'bounds', 'class-absent', 'class-battery-locked', 'class-ceiling', 'cmd-denied', 'duplicate-kind', 'duplicate-name',
  'env-ownership-absent', 'genre-env-missing', 'genre-env-ungrounded', 'genre-owned-env', 'guard-missing',
  'guard-weakened', 'guards-absent', 'human-stage-not-last', 'human-stage-offered', 'invalid-value', 'job-line-uncovered',
  'listing-absent', 'listing-conflict', 'locked-kind', 'missing-field', 'missing-required', 'one-population',
  'path-not-in-listing', 'secret-literal', 'unknown-field', 'unknown-kind',
]);

/**
 * @type {{kind: string, when: (r: PlainRed) => boolean, say: (r: PlainRed) => string[], todo: string}[]}
 * Order matters; the first match wins. `todo` is the one thing the person can do.
 */
const SIGNING_TABLE = [
  // M2: a rubric job's check has no install/build/test commands to blame — its own wording, never the code-job one
  { kind: 'broken-close-rubric', when: (r) => r.code === 'broken-close' && r.rubricJob === true,
    say: (r) => [`A check of the close (${safeText(r.path.split('.').pop() ?? '')}) could not run, so nothing it reported could be trusted.`],
    todo: 'draft again; if it fails the same way, report the check named above' },
  // a check that hit the limit at the gates: the same plain words as the drafting stop (the limit that bound it rides the red)
  { kind: 'check-timed-out', when: (r) => r.code === 'broken-close' && typeof r.limitMs === 'number',
    say: (r) => [checkTimedOutText(r.limitMs)],
    todo: 'make the tests finish sooner (or point the job at a faster test command), then try again' },
  { kind: 'broken-close', when: (r) => r.code === 'broken-close',
    say: (r) => [`A check of the close (${safeText(r.path.split('.').pop() ?? '')}) cannot run on this repository, so nothing it reported could be trusted.`],
    todo: 'check that the project\'s tools (its install, build and test commands) run, then try again' },
  { kind: 'seed-unreadable', when: (r) => r.code === 'seed-unreadable',
    say: () => ['bareloop could not read the repository\'s starting commit.'], todo: 'check that the source is a git repository with at least one commit' },
  { kind: 'listing-unreadable', when: (r) => r.code === 'listing-unreadable',
    say: () => ['bareloop could not list the files of the repository\'s starting commit.'], todo: 'check that the source is a git repository with at least one commit' },
  // Part 1a: the rubric-step sorting reds are already whole sentences in the person's words (src/rubricstep.js `checkRubricParts`)
  { kind: 'rubric-part', when: (r) => r.code.startsWith('rubric-'), say: (r) => [fullText(r.detail)], todo: 'draft again, or reword that line' },
  { kind: 'rubric-shape', when: isRubricShape, say: (r) => [rubricShapeSentence(r)], todo: 'draft again, or reword that line' },
  { kind: 'declaration', when: (r) => DECLARATION_CODES.includes(r.code),
    say: (r) => [`The close the model wrote was refused before anything ran ("${safeText(r.code)}" at ${safeText(r.path)}).`], todo: 'draft again' },
];

/** the sentence when the gates refuse with no red at all (the close already passes on the untouched repository) */
const SEED_GREEN_SENTENCE = 'Nothing in the close fails on the repository as it is, so there is nothing for a run to do.';

/** the sentence and the to-do when a rubric / page job's close has no check that can fail (hamr ruling 2026-11-10) */
const NO_CHECK_SENTENCE = 'This job has no check that can fail: no `~` rule, and no check the AI built was kept. A run needs at least one check, a quoted fact or a count. Without one, its pass would prove nothing. For an answer nobody checks, a plain chat AI is the right tool.';
const NO_CHECK_TODO = 'add a `~` rule (for example the version, the date, or "under 80 words"), or answer the question with what the output must contain';

/**
 * Plain sentences for the reds of a refused signing, one or more per red. An unknown code is a generic sentence that quotes the code.
 * @param {PlainRed[]} reds
 * @returns {{kind: string, sentence: string, todo: string, red: PlainRed}[]}
 */
export function signingReasons(reds) {
  /** @type {{kind: string, sentence: string, todo: string, red: PlainRed}[]} */
  const out = [];
  for (const red of Array.isArray(reds) ? reds : []) {
    const r = /** @type {PlainRed} */ ({ ...red, code: String(red?.code ?? ''), path: String(red?.path ?? ''), detail: String(red?.detail ?? '') });
    const hit = SIGNING_TABLE.find((e) => e.when(r));
    if (hit) {
      for (const sentence of hit.say(r)) out.push({ kind: hit.kind, sentence, todo: hit.todo, red: r });
      // a kill that left processes running: who, and the one command that stops them (said only then)
      const left = Array.isArray(r.survivors) ? r.survivors.filter((/** @type {unknown} */ n) => Number.isInteger(n)) : [];
      if (left.length) out.push({ kind: hit.kind, sentence: survivorsText(left), todo: hit.todo, red: r });
      continue;
    }
    const [pr] = plainReasons([r]);
    if (pr && pr.kind !== 'unmapped') { out.push({ kind: pr.kind, sentence: pr.sentence, todo: 'draft again', red: r }); continue; }
    out.push({
      kind: 'unmapped',
      sentence: `A check before signing failed and has no plain wording yet ("${safeText(r.code)}" at ${safeText(r.path)}).`,
      todo: 'draft again; if it fails the same way, report the code above',
      red: r,
    });
  }
  return out;
}

/** every plain kind `signingReasons` can emit besides the proposal table's — what the test enumerates
 * @returns {string[]} */
export function signingKinds() {
  return [...SIGNING_TABLE.map((e) => e.kind), 'seed-green', 'unmapped'];
}

/**
 * THE MESSAGE a person reads when the signing gates refuse. The panel's failed step and the CLI print exactly this.
 * @param {{reds: PlainRed[], refusal?: {detail?: string}|null, noCheck?: boolean,
 *   spend?: {knownUsd?: number|null, spendComplete?: boolean|null}|null}} o `noCheck` = the check block has no built check (block.hasBuiltCheck() is false): the stop is the end check's own words
 * @returns {string}
 */
export function signingStopText({ reds, refusal = null, spend = null, noCheck = false }) {
  const reasons = signingReasons(reds);
  if (reasons.length === 0) {
    reasons.push({ kind: 'seed-green', sentence: noCheck ? NO_CHECK_SENTENCE : SEED_GREEN_SENTENCE,
      todo: noCheck ? NO_CHECK_TODO : 'check that the close measures the right thing, or describe a sharper problem',
      red: { code: '', path: '', detail: String(refusal?.detail ?? '') } });
  }
  const unique = [...new Set(reasons.map((x) => x.sentence))];
  const shown = unique.slice(0, PLAIN_MAX_BULLETS);
  const spent = spendText(spend);
  const lines = [`The checks before signing did not all pass, so nothing was signed. Spent so far: ${spent ?? 'unknown'}.`, 'What was wrong:'];
  for (const s of shown) lines.push(` • ${s}`);
  if (unique.length > shown.length) lines.push(` • …and ${unique.length - shown.length} more.`);
  lines.push(`What to do: ${reasons[0].todo}${reasons[0].todo === 'draft again' && spent ? ` (about ${spent} to reach here)` : ''}.`);
  return lines.join('\n');
}

/**
 * The reds as the drafting log keeps them: every structured field, the plain
 * sentence beside it, every string secret-scrubbed and bounded, the list capped.
 * @param {PlainRed[]} reds @param {{signing?: boolean}} [o] `signing`: the reds are the signing gates', worded by signingReasons
 * @returns {Record<string, any>[]}
 */
export function redsRecord(reds, { signing = false } = {}) {
  /** @param {unknown} s */
  const cut = (s) => { const t = redactSecrets(String(s ?? '')); return t.length > RECORD_STR_MAX ? `${t.slice(0, RECORD_STR_MAX)}…` : t; };
  return (signing ? signingReasons(reds) : plainReasons(reds)).slice(0, RECORD_MAX_REDS).map(({ kind, sentence, red }) => {
    /** @type {Record<string, any>} */
    const out = { kind, plain: sentence };
    for (const [k, v] of Object.entries(red)) {
      if (typeof v === 'string') out[k] = cut(v);
      else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
      else if (Array.isArray(v)) out[k] = v.slice(0, 10).map((x) => (typeof x === 'string' ? cut(x) : x));
    }
    return out;
  });
}

/** The draft readout's section headings: the ONE list (fwd v0.34.0 `READOUT_HEADS`). `buildReadout` writes them from here and `readoutHeadIndexes` finds them by it, so the panel's bold and the text cannot drift. */
export const READOUT_HEADS = Object.freeze({
  inputs: 'INPUTS',
  steps: 'STEPS',
  jobLines: 'JOB LINES',
  answers: 'YOUR ANSWERS',
});

/** The readout's top line prefix: ONE owner for the text `buildReadout` writes and the bold `readoutHeadIndexes` finds. */
export const READOUT_HEADER_PREFIX = 'DRAFT READOUT \u2014 NOT SIGNED \u2014 job ';

/** Zero-based indexes of the header and heading lines in a readout's text (split on "\n"): the panel draws those bold. @param {string} text @returns {number[]} */
export function readoutHeadIndexes(text) {
  const heads = new Set(Object.values(READOUT_HEADS));
  /** @type {number[]} */
  const idx = [];
  String(text).split('\n').forEach((l, i) => { if (heads.has(/** @type {any} */ (l)) || l.startsWith(READOUT_HEADER_PREFIX)) idx.push(i); });
  return idx;
}

/** the signed look's groups as readout rows (hamr 2026-11-19): tag column first, kind word second, the rows the card draws (`planFromSpec`'s plan, one reader); an empty group is not told
 * @param {{checks: {name: string, by?: string|null, key?: string, shape?: true, fence?: true}[], nc: {text: string, why?: string, by?: string}[], suggested: {text: string}[]}} g @returns {string[]} */
function readoutGroups({ checks, nc, suggested }) {
  const row = (/** @type {string|null|undefined} */ by, /** @type {string} */ kind, /** @type {string} */ text) => `       ${`[${by ?? 'default'}]`.padEnd(9)}  ${kind.padEnd(5)}  ${text}`;
  /** @type {string[]} */
  const out = [];
  if (checks.length) out.push(`     CHECKED \u00B7 ${checks.length}`, ...checks.map((c) => row(c.by, kindOfCheck(c), c.name)));
  if (nc.length) out.push(`     NOT CHECKED \u00B7 ${nc.length} \u00B7 you judge these at Accept`, ...nc.map((n) => row(n.by, '', `${n.text}${n.why ? ` \u2014 ${n.why}` : ''}`)));
  if (suggested.length) out.push(`     SUGGESTED \u00B7 add if you want it`, ...suggested.map((s) => row('agent', 'shape', s.text)));
  return out;
}

/** @param {number|null|undefined} ms the signed time cap in words; an absent one reads unbounded, never 0 @returns {string} */
function capTimeWords(ms) {
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return 'no time cap set';
  return ms < 60000 ? `${Math.round(ms / 1000)} s` : `${Math.round(ms / 60000)} min`;
}

/**
 * The plain-text readout of the draft the person is about to sign (hamr 2026-11-15, copied from fwdloop v0.34.0 `buildReadout`; ASKS, SEND TARGET, flows root and grants are fwd-only and not here).
 * DISPLAY ONLY: built from the signed resolved spec, the draft log and the session's own figures; never signed, never stored, never part of the hash. Pure. The check, fence and Not checked rows are `planFromSpec`'s (the model the card and the Audit draw), grouped in the signed look by `readoutGroups`. The whole text goes through `redactSecrets`.
 * @param {{spec: any, name?: string, modelId?: string|null, rounds: number, costUsd: number|null, spendComplete?: boolean, specHash?: string|null, source?: string, destination?: string,
 *   humans?: {question: string, answer: string, line?: number, choice?: string, words?: string}[], ledger?: {key: string, words: string[]}[]|null}} o
 *   `costUsd` = the known drafting spend; `spendComplete` false = a provider call was unpriced, so it reads "at least"
 * @returns {string}
 */
export function buildReadout({ spec, name, modelId = null, rounds, costUsd, spendComplete = true, specHash = null, source = '', destination = '', humans = [], ledger = null }) {
  const jobLines = Array.isArray(spec?.jobLines) ? spec.jobLines : [];
  const closeDecl = spec?.closeDecl;
  const out = [];
  // the second line says which road the job took (the ONE owner, src/sourcedefaults.js `jobTypeLine`); a rubric job on files has none
  const jobType = jobTypeLine(spec);
  out.push(`${READOUT_HEADER_PREFIX}${name ?? spec?.job ?? '?'}`, ...(jobType === null ? [] : [jobType]), '');
  const cost = typeof costUsd === 'number' ? (spendComplete === false ? `at least ${panelMoney2(costUsd)} (a provider call is unpriced)` : panelMoney2(costUsd)) : 'unknown';
  out.push(`Drafted by: ${modelId ?? spec?.model ?? '?'} in ${rounds} round(s), cost ${cost}`);
  out.push(`Cap: ${typeof spec?.budgetUsd === 'number' ? panelMoney2(spec.budgetUsd) : 'unknown'} (money) \u00B7 ${capTimeWords(spec?.maxWallMs)} (time)`, '');
  out.push(READOUT_HEADS.inputs);
  if (source) out.push(`  source = ${source}`);
  for (const i of Array.isArray(spec?.inputs) ? spec.inputs : []) out.push(`  ${i.n}. ${i.label} = ${i.value}`);
  if (destination) out.push(`  destination = ${destination}`);
  if (spec?.mcp && typeof spec.mcp === 'object') out.push(`  mcp: ${spec.mcp.server} \u00B7 tools: ${(spec.mcp.tools ?? []).join(', ')}`);
  const filter = ticketFilterWords(spec?.ticketFilter);
  if (filter) out.push(`  ticket filter: ${filter}`);
  out.push('', READOUT_HEADS.steps);
  const rubricLines = new Set((Array.isArray(closeDecl?.stages) ? closeDecl.stages : []).filter((/** @type {any} */ st) => st?.kind === 'rubric-step' && Number.isInteger(st.params?.step)).map((/** @type {any} */ st) => st.params.step));
  const plan = planFromSpec(spec, ledger);
  const many = plan.lines.length > 1;
  for (const l of jobLines) {
    out.push(`  (line ${l.n}) ${l.text}`);
    if (rubricLines.has(l.n)) out.push(`     writes: ${stepFileRel(l.n)}`);
    const pl = plan.lines.find((x) => x.n === l.n);
    if (!pl) continue;
    // a one-line job reads its line-less rows (the guards, the fence, a line-less Not checked) inside its one block, as the card does
    out.push(...readoutGroups({ checks: many ? pl.checks : [...pl.checks, ...plan.loose], nc: [...(plan.ncRows ?? []).filter((n) => n.line === l.n), ...(many ? [] : (plan.ncRows ?? []).filter((n) => n.line === 0))],
      suggested: (plan.suggested ?? []).filter((s) => s.line === l.n) }));
  }
  if (many) {
    const rest = readoutGroups({ checks: plan.loose, nc: (plan.ncRows ?? []).filter((n) => n.line === 0), suggested: [] });
    if (rest.length) out.push('  EVERY LINE', ...rest);
  }
  out.push('', READOUT_HEADS.jobLines);
  for (const l of jobLines) {
    out.push(`  ${l.n}. ${l.text}`);
    for (const r of lineRules(l)) out.push(`  ~ ${r}`);
  }
  if (specHash) out.push('', `Plan hash: ${specHash}`);
  if (humans.length) {
    out.push('', READOUT_HEADS.answers);
    for (const h of humans) out.push(`  ${Number.isInteger(h.line) ? `line ${h.line}: ` : ''}${decidedWords(h) ?? `${h.question} \u2014 ${h.answer}`}`);
  }
  return redactSecrets(`${out.join('\n')}\n`);
}
