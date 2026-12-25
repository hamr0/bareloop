// PANEL-BUILD.md P3 — the chat/authoring session engine. LAYERING LAW
// (PANEL-BUILD.md §2): this file is one more CALLER of the same `src/`
// library functions `bareloop interview`/`bareloop author` already call
// (`src/interviewrun.js`, `src/authorrun.js`) — it mirrors their library
// calls (the same functions, in the same order, with the same $0-before-paid
// discipline), it never drives either script's own readline loop, and it
// never reimplements anything arbiter-territory: `validateJob`,
// `jobSpecHash`, `prepareSigning`'s gates, `checkApproval` all stay in the
// library, called here exactly as `src/authorrun.js` calls them.
//
// WHAT THIS FILE DOES NOT DO: sign anything (`prepareSigning` only PREPARES —
// see its own doc, "it stops at prepareSigning"), spawn a run, or read a
// provider key anywhere but from the injected `env` (never logged, never
// sent to the page — `src/panel/server.js`'s own routes own that boundary).
//
// THE ASK CHANNEL: `runConfirmTurn` (via `authorCloseForJob`) takes one
// interactive seam, `ask(step) -> Promise<string|null>` — `src/authorrun.js`
// backs it with a readline loop over stdin; this backs the IDENTICAL seam
// with an HTTP-driven resolver queue of depth one (`answer()`, called from
// `src/panel/server.js`'s POST routes). Nothing here changes what a step
// means or what an answer does — only where the answer comes from.

import { judgePick, keyValueOf, modelChoiceFor, ratesOfLine, rowsForHome } from '../providerrows.js';
import { withoutNotSpent, refusalWords } from '../refusalwords.js';
import { withTicks } from '../triggerclock.js';
import {
  mkdirSync, existsSync, writeFileSync, readdirSync,
} from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import {
  prepareSource, setManifestDestination, readManifestDestination, proveDestination, proveRubricInputs, looksLikeRubricInput, missingDependencies, looksLikeRepoSource, nearestGitAncestor, nonRepoSourceMessage, destinationMissingInRepo, repoTrackedFiles,
} from '../source.js';
import {
  worktreePath, uncommittedCount, shortHead, removeWorktree,
} from '../worktree.js';
import { detectLanguage } from '../detectlang.js';
import {
  validateJob, jobSpecHash, workflowKey, resolveWorkerModel,
} from '../job.js';
import {
  authorCloseForJob, assembleSpec, AUTHORED_SPEC_FIELDS, CONFIRM_AUTHORED_FIELDS, PLAIN_FOLDER_DEFERRED_FIELDS,
} from '../authorjob.js';
import { prepareSigning } from '../authorjob.js';
import { recordSheetShas } from '../sheetrun.js';
import { sheetRolesOf } from '../sheetclaims.js';
import { checkCloseByteSignature } from '../close-integrity.js';
import {
  questionsFor, requiredAnswersFor, makeLoopGenerate, confirmSystemFor,
} from '../authorflow.js';
import {
  resolveProvider, buildRunnerProviders, apiKeyProblem,
} from '../providers.js';
import { resolveJobJudge } from '../judged.js';
import { assertThinkingMode, thinkingPlanFor, thinkingRowText, thinkingCallOptions } from '../thinking.js';
import { RUBRIC_LANG, RUBRIC_FENCE } from '../authoring.js';
import { rubricGoal, cardOfClose, signedFactNames, carriesOneList, stageNameOfKey } from '../rubricstep.js';
import { redactSecrets } from '../validate.js';
import { FLOW_TYPES, flowTypeOf, oldJobWords } from '../job.js';
import { mcpPickFor, signFlow } from '../mcppick.js';
import { parseTicketList, ticketNumberOf, TICKET_NUMBER_WORDS } from '../ticketshape.js';
import { newestUnrunTicket } from '../ticketnext.js';
import { readTicket } from '../ticket.js';
import { readRunList } from '../runlist.js';
import { fetchPageText } from '../pagefetch.js';
import { plainWords, SUGGEST_SYSTEM } from '../checkpick.js';
import { LEDGER_SYSTEM } from '../checklist.js';
import { FENCE_POINT_SYSTEM } from '../fencepointcall.js';
import { ROW_EDIT_SYSTEM } from '../rowedit.js';
import { choiceEntries } from '../checkblock.js';
import { isRowChoice, readRecordFile, readRowChoices, readSheetDropped, readShapeDropped, writeRecordPart, RECORD_FILE, KEPT_WORDS } from '../pickrecord.js';
import { MAX_REVISES, draftLabelOf, nextRevisesUsed, sessionsRootOf, writeRevisesUsed } from '../revises.js';
import { runDestPoint, destQuestionText, yesNoOf, scoutCodePaths, destinationHoldsCode, destinationIsRoot, destFenceQuestion } from '../destpoint.js';
import { chooseRoad, makePick, needsRuleRefusal, REVIEW_CALL_LABEL } from '../reviewpick.js';
import { jobTypeLineOf, JOB_TYPE_LABEL, CHANGE_JOB_TYPE } from '../sourcedefaults.js';
import { draftRefusal } from '../rangereview.js';
import { refGuess, refGuessQuestion, refGuessToken } from '../refguess.js';
import { lastRowSheets, lastRowQuestion, settleLastRow, carriedLastRow } from '../lastrow.js';
import { runNoteAsk } from '../noteask.js';
import { tallyCalls } from '../text.js';
import { appendDraftLog, draftedLine, readDraftLedger, readDraftSteps } from '../draftspend.js';
import { checkRunningNote } from '../kinds.js';
import { CHECK_LIMIT_MS } from '../shell.js';
import { createCarryStore, runStateFile } from '../carrystore.js';
import { signingStopText, draftStopText, redsRecord, declarationRecord, tryRefusedText, buildReadout, readoutHeadIndexes } from '../authorreadout.js';
import { runNpmCi, NPM_CI_LOCKS } from '../npminstall.js';
import {
  parseJobBlock, parseInputs, renderJobLines, signedJobLines, jobBoxText, REPO_RUBRIC_WORDS,
} from '../jobblock.js';
import { planFromConfirm } from './jobplan.js';
import { boxFor, offersOf, panelQuestionText, answerEffectWords, refuseChoice, resolveChoice, CHOICE_SAYS } from '../questionbox.js';
import { isTicketTrigger } from '../trigger.js';
import { ticketLookOf } from '../ticketschedule.js';
import { BOX, refusalOf } from './refusal.js';

/**
 * THE PROGRESS LIST's one table (hamr 2026-10-04, "one place showing all"): every pipeline step the left Chat panel
 * lists, in the order they first appear, each with a stable id and a plain code-owned label. A step is one line that
 * updates in place (running -> done or failed with its reason); the thread carries only chat turns.
 * @type {Readonly<Record<string, string>>}
 */
export const STEP_LABELS = Object.freeze({
  thinking: 'thinking',
  setup: 'checking setup',
  copy: 'making worktree',
  check: 'checking source',
  install: 'waiting on install',
  reuse: 'reusing signed workflow',
  read: 'reading repo',
  scout: 'scouting repo',
  look: 'looking at your input',
  listing: 'listing files',
  confirm: 'confirming plan',
  draft: 'drafting',
  gates: 'checking signing gates',
  hash: 'generating hash',
  signed: 'signed hash',
  fetching: 'fetching the page…',
});

/** the one line under "checking signing gates" while the repo's own check runs once on the seed (code-owned, never the model's) */
export const SEED_CHECK_LINE = "Running your repo's own check once before signing (on a big repo this can take minutes).";

/**
 * The same steps, worded for a job on the person's own local FILES (Part 1a): there is no worktree and no repo to read.
 * Code-owned, one table beside STEP_LABELS; a step with no entry keeps its STEP_LABELS word.
 * @type {Readonly<Record<string, string>>}
 */
export const FILE_JOB_STEP_LABELS = Object.freeze({
  copy: 'copying input files',
  read: 'reading input files',
});

/**
 * The library's own `onPhase(name, ...)` calls (`src/authorjob.js`/`src/authorflow.js`) -> the step each one advances.
 * A phase with no entry leaves the current step as it was.
 * @type {Readonly<Record<string, keyof typeof STEP_LABELS>>}
 */
export const PHASE_STEP = Object.freeze({
  'confirm-language-pick': 'confirm',
  'confirm-round': 'confirm',
  'confirm-done': 'confirm',
  'author-call': 'draft',
  'author-fallback': 'draft',
  'seed-read': 'read',
  'seed-read-done': 'read',
  stage: 'gates',
  seed: 'read',
  scout: 'scout',
  'scout-done': 'scout',
  look: 'look',
  'look-done': 'look',
  confirm: 'confirm',
  'confirm-turn-done': 'confirm',
  listing: 'listing',
  'listing-done': 'listing',
  author: 'draft',
});

export { thinkingRowText };

/** @typedef {{id: string, label: string, status: 'running'|'done'|'failed', detail: string}} StepLine */

/** @param {StepLine[]} steps @param {string} id the LATEST line carrying this id (the list is a time-ordered log; an id can repeat) */
export function latestStep(steps, id) {
  for (let i = steps.length - 1; i >= 0; i -= 1) if (steps[i].id === id) return steps[i];
  return undefined;
}

/**
 * The progress list is a chronological log of segments (hamr 2026-10-05): starting a different step closes the running
 * line; a step that already has a line and starts again AFTER other steps gets a NEW line appended at the end (the
 * earlier line keeps its status and detail). Existing lines are never moved. Re-starting the step that is still the
 * LAST line just resumes that line.
 * @param {StepLine[]} steps @param {string} id @param {string} [detail] (absent = keep what the line has)
 * @param {Readonly<Record<string, string>>} [labels] the label table (a file job passes its own)
 */
export function advanceSteps(steps, id, detail, labels = STEP_LABELS) {
  for (const x of steps) if (x.status === 'running' && x.id !== id) x.status = 'done';
  const last = steps.at(-1);
  if (last && last.id === id) { last.status = 'running'; if (detail !== undefined) last.detail = detail; return; }
  steps.push({ id, label: labels[id] ?? id, status: 'running', detail: detail ?? '' });
}

/** source-door refusals that come from CHECKING the copied source (the scan/freeze), not from reaching it */
const SOURCE_CHECK_CODES = new Set([
  'source-carries-secret', 'source-env-file', 'source-symlink', 'source-nested-repo', 'source-not-text',
  'source-file-oversize', 'source-changed-after-scan', 'source-untracked-in-repo',
]);

/** the line under the plan bubble, in plain words (the bubble itself is drawn by the page's one `renderJobPlan`) */
export const PLAN_FOOTER = 'Draft the plan to see its checks, or Revise to edit the boxes.';

/**
 * The confirm turn's plan as a chat message (P7): a STRUCTURED `{role:'bot', kind:'plan', plan}` the page draws with the
 * same renderer the Job tab uses — each numbered job line, its `~` rule, its drafted checks folded; the AI's own "not
 * checked"; the always-on guards. `questions` (what the plan still asks) ride inside the plan. One owner of the shape.
 * @param {{goal?: string, checks?: string[], checkItems?: {text: string, fromLine: number[]|null, by?: 'agent'|'you'|'default'|null, key?: string}[], notChecked?: string[], notCheckedBy?: Record<string, 'you'|'agent'|'default'>, suggested?: {key: string, line: number, text: string}[], editable?: boolean, questions?: string[], protections?: string[], signedFacts?: string[], ticketFilter?: any, picked?: {line: number, text: string}[]}} p the confirm turn's plan
 * @param {{n: number, text: string, rule: string}[]|null} jobLines
 * @returns {{role: 'bot', kind: 'plan', text: string, plan: ReturnType<typeof planFromConfirm> & {goal: string, questions: string[]}}}
 */
export function planMessage(p, jobLines) {
  return {
    role: 'bot', kind: 'plan', text: PLAN_FOOTER,
    plan: { ...planFromConfirm(jobLines, p), goal: String(p.goal ?? ''), questions: [...(p.questions ?? [])] },
  };
}

/** @param {string} name @returns {boolean} kebab-case slug, same rule `job.js`'s `SLUG_RE` enforces */
function isSlug(name) {
  return typeof name === 'string' && /^[a-z][a-z0-9-]*$/.test(name);
}

/** the one sentence both doors (New job card, Reuse) refuse a taken job name with (hamr 2026-11-27, ruling "A") */
export const JOB_NAME_TAKEN_WORDS = (/** @type {string} */ name) => refusalWords('job-card', 'job-name-taken', { name });

/**
 * THE owner of "is this job name taken": `true` when `jobs/<name>.json` already exists in the repo's own jobs/ dir
 * (resolved from THIS module's own on-disk location, never `process.cwd()`,
 * the same rule `src/panel/server.js`'s `jobsDir()` follows) OR `name` is a job in the panel's run list (`opts.runJobNames`;
 * absent = jobs/ only) — a name collision refuses at $0 rather than silently
 * overwriting or authoring a second spec under one name.
 * @param {string} name
 * @param {{jobsDir?: string, runJobNames?: Iterable<string>}} [opts] test seam; the run-list job names
 * @returns {boolean}
 */
export function jobNameTaken(name, opts = {}) {
  if (opts.runJobNames && new Set(opts.runJobNames).has(name)) return true;
  const dir = opts.jobsDir ?? join(new URL('../../jobs', import.meta.url).pathname);
  if (!existsSync(dir)) return false;
  try {
    return readdirSync(dir).includes(`${name}.json`);
  } catch { return false; }
}

/**
 * The next free name for a NEW workflow made from `origin` (RULED 2026-10-15, v1.101): `<base>-N`, N the next free number from 2.
 * Base: when the origin ends in `-<digits>` AND the part before it is itself a job (in the run list or jobs/), that part (so `x-2`
 * suggests `x-3`, never `x-2-2`); else the origin's own name. Free = not a run-list job and not {@link jobNameTaken}.
 * @param {string} origin
 * @param {Iterable<string>} runJobs job names in the panel's run list
 * @param {{jobsDir?: string}} [opts] test seam for {@link jobNameTaken}
 * @returns {string}
 */
export function nextFreeJobName(origin, runJobs, opts = {}) {
  const used = new Set(runJobs);
  const m = /^(.+)-\d+$/.exec(origin);
  const base = m && (used.has(m[1]) || jobNameTaken(m[1], opts)) ? m[1] : origin;
  for (let n = 2; ; n += 1) {
    const name = `${base}-${n}`;
    if (!used.has(name) && !jobNameTaken(name, opts)) return name;
  }
}

/** the form's fields, in card order — the names the card form and its request bodies carry (P5 item 3); `card.json` stores them minus `destination` (see `cardFileFields`) */
export const CARD_FIELDS = Object.freeze(['jobName', 'checkType', 'provider', 'model', 'thinking', 'jobText', 'inputs', 'destination', 'capUsd', 'maxWallMs', 'flowType', 'mcp', 'ticket', 'schedule']);

/**
 * The card's Inputs as the JOB reads them: the one place that decides which lines are inputs (hamr 2026-11-14, piece 5): the fresh card, the session, the
 * Destination check and Reuse (`buildReuseSpec`) all read THIS, never a copy.
 * @param {any} card
 * @param {{rubric?: boolean, flowType?: 'plain'|'mcp'|'tickets'}} [o]
 * @returns {{ok: true, inputs: import('../jobblock.js').JobInput[]}|{ok: false, error: string}}
 */
export function cardInputs(card, o = {}) {
  const ip = parseInputs(card?.inputs);
  if (!ip.ok) return ip;
  return { ok: true, inputs: ticketRubricInputs(ip.inputs, { rubric: o.rubric ?? card?.checkType === 'rubric', flowType: o.flowType ?? flowOfCard(card).flowType }) };
}

/**
 * The renumbering itself, for a caller that holds parsed lines already (`startSession`): a Tickets + rubric job reads the ticket and nothing else (a repo line is
 * not an input of it), so the ticket line stands alone, numbered 1 (a signed spec's inputs must run 1, 2, 3...). Any other job keeps its lines as typed.
 * @param {import('../jobblock.js').JobInput[]} inputs @param {{rubric: boolean, flowType: 'plain'|'mcp'|'tickets'}} o
 * @returns {import('../jobblock.js').JobInput[]}
 */
export function ticketRubricInputs(inputs, { rubric, flowType }) {
  if (!rubric || flowType !== 'tickets') return inputs;
  const line = inputs.find((i) => parseTicketList(i.value).ok);
  return line ? [{ ...line, n: 1 }] : inputs;
}

/**
 * The repo a card names: Inputs line 1 (P7 — the Source box is gone; the first input IS the repo). `''` when the Inputs
 * box does not parse (the card validator refuses that before anything uses this).
 * @param {any} card
 * @returns {string}
 */
export function cardSource(card) {
  const p = cardInputs(card);
  return p.ok ? p.inputs[0].value : '';
}

/**
 * The Destination as the ONE record says it (source.json `destination`, beside the draft's prepared copy), or the draft's own card value until the record exists. The card, the
 * served state and every later reader take it from here; nothing copies the record back onto the card (hamr 2026-11-24).
 * @param {{outDir: string, card?: any}} state
 * @returns {string}
 */
export function recordedDestination(state) {
  return readManifestDestination(join(String(state.outDir), 'source-seed', 'source.json')) ?? String(state.card?.destination ?? '');
}

/** What `card.json` stores: the form's fields WITHOUT `destination` — the Destination has ONE record (source.json), so the card file keeps no copy of it. @param {any} card */
export function cardFileFields(card) {
  const { destination: _record, ...rest } = cardFields(card);
  return rest;
}

/**
 * Only the form's own fields, nothing else a request body might carry (`startFrom`, stray keys).
 * @param {any} card
 * @returns {Record<string, any>}
 */
export function cardFields(card) {
  /** @type {Record<string, any>} */
  const out = {};
  for (const f of CARD_FIELDS) if (card?.[f] !== undefined) out[f] = f === 'schedule' && card[f] && typeof card[f] === 'object' ? withTicks(card[f]) : card[f];
  return out;
}

/**
 * REUSE WORKFLOW, ONE DOOR (RULED 2026-10-15, v1.101; replaces v1.88's five open boxes). Every box on the card is open. What decides
 * the path is the CARD compared with the origin run's card, never the drafted spec: the JOB boxes are the job text (numbered lines,
 * `~` rules), the check type and the thinking tick. The RUN boxes (Inputs, Destination, Model, $ cap, Time cap)
 * never decide it. A green origin with no job box changed reuses the signed plan verbatim (no drafting); anything else drafts.
 */
export const JOB_BOXES = Object.freeze(['jobText', 'checkType', 'thinking', 'flowType', 'mcp']);

/**
 * The card's flow type and MCP, normalised: a card with no `flowType` (or `plain`) is plain with no MCP; any other pick keeps its server name.
 * @param {any} card @returns {{flowType: 'plain'|'mcp'|'tickets', mcp: string}}
 */
export function flowOfCard(card) {
  const t = card?.flowType;
  if (t !== 'mcp' && t !== 'tickets') return { flowType: 'plain', mcp: '' };
  return { flowType: t, mcp: typeof card?.mcp === 'string' ? card.mcp.trim() : '' };
}

/**
 * ITEM33-BUILD piece 8: what the card's Flow type and MCP become, decided at $0 before any session (nothing is started, no server runs). A plain card is `{flowType:'plain', pick:null}`.
 * An MCP or Tickets card needs a server named in Settings > MCP and that server's newest successful `check tools` (`mcpPickFor`: ALL its tools, set by code); an unknown flow type, no pick, a
 * never-checked MCP and a Tickets card with no ticket-list Inputs line are refused in plain words.
 * @param {any} card @param {{ home?: string, mcpHome?: string }} [o]
 * @returns {{ok: true, flowType: 'plain'|'mcp'|'tickets', pick: {server: string, tools: string[]}|null} | {ok: false, error: string}}
 */
export function resolveFlowCard(card, o = {}) {
  if (card?.flowType !== undefined && !FLOW_TYPES.includes(card.flowType)) return { ok: false, error: refusalWords('job-card', 'flow-type', { types: FLOW_TYPES.join(', ') }) };
  const { flowType, mcp } = flowOfCard(card);
  if (flowType === 'plain') return { ok: true, flowType, pick: null };
  if (mcp === '') return { ok: false, error: refusalWords('job-card', 'pick-mcp', {}) };
  const pick = mcpPickFor(mcp, o);
  if (!pick.ok) return { ok: false, error: pick.say };
  if (flowType === 'tickets') {
    const ip = parseInputs(card.inputs);
    if (ip.ok && !ip.inputs.some((i) => parseTicketList(i.value).ok)) {
      return { ok: false, error: refusalWords('job-card', 'ticket-list', {}) };
    }
  }
  return { ok: true, flowType, pick: { server: pick.server, tools: pick.tools } };
}

/**
 * The by-hand ticket of a Tickets MCP run (ITEM33-BUILD piece 8): the number typed on the card, the same number `--ticket` takes, or BLANK = the newest ticket this job has not run
 * (R6: `run-u` finds it with the schedule's own look, src/ticketnext.js, and a list that cannot be looked at says so and asks for a number). Any other job takes none.
 * @param {any} card @param {'plain'|'mcp'|'tickets'} flowType the FINAL flow type of the job (the card's, or the reused spec's)
 * @returns {string|null} the refusal in plain words, or null when the card is fine
 */
export function ticketBoxProblem(card, flowType) {
  const typed = typeof card?.ticket === 'string' ? card.ticket.trim() : (typeof card?.ticket === 'number' ? String(card.ticket) : '');
  if (flowType !== 'tickets') return typed === '' ? null : refusalWords('job-card', 'ticket-not-needed', {});
  if (typed === '') return null;
  return ticketNumberOf(typed) === undefined ? refusalWords('job-card', 'ticket-number', { words: TICKET_NUMBER_WORDS, typed }) : null;
}

/**
 * Did any JOB box on `card` change from what the origin run prefilled (`origin`)? Whitespace is not compared (a one-line input drops
 * a text's newlines); an absent thinking tick reads as off.
 * @param {Record<string, any>} card the form as it was submitted
 * @param {Record<string, any>} origin the form as the server prefilled it
 * @returns {boolean}
 */
export function jobBoxesChanged(card, origin) {
  const text = (/** @type {any} */ v) => (typeof v === 'string' ? v.replace(/\s+/g, '') : '');
  return text(card?.jobText) !== text(origin?.jobText)
    || flowOfCard(card).flowType !== flowOfCard(origin).flowType
    || flowOfCard(card).mcp !== flowOfCard(origin).mcp
    || (card?.checkType === 'rubric') !== (origin?.checkType === 'rubric')
    || (card?.thinking === true) !== (origin?.thinking === true);
}

/**
 * The spec a reuse signs: a COPY of the origin's signed spec with ONLY the open fields set from the card —
 * `writeScope` from Destination, `inputs` from the Inputs box (P7), `budgetUsd` from the $ cap, `maxWallMs` from the Time cap (absent when blank), and the
 * worker (`provider`/`baseUrl`/`model`) from the Model Name chosen in Settings > Providers, spelled exactly as normal
 * authoring spells it (`baseUrl` only when the row has one; `model` only when the Name is not the provider's default
 * tier). A RUBRIC (soft-green) origin with no explicit `judge` first has its judge pinned to the ORIGIN's resolved judge
 * identity — the judge must not change because the worker did (`resolveJobJudge`, the one spelling); an explicit
 * `judge` is kept; a deterministic job has no judge to move. The repo (Inputs line 1) is in a spec only as `inputs`. The copy
 * hashes to a NEW `jobSpecHash` and the SAME `workflowKey` — the caller checks the second after building.
 * @param {any} originSpec
 * @param {Record<string, any>} card
 * @param {readonly import('../providerrows.js').KeyRow[]} [rows] the Settings rows; without them (or without `card.model`) the worker is left as signed
 * @returns {any}
 */
export function buildReuseSpec(originSpec, card, rows) {
  const spec = JSON.parse(JSON.stringify(originSpec));
  // an ABSOLUTE Destination is a per-run output folder (a plain-files job): it is never part of the signed spec, and the spec's own
  // fence (inside the run's tree) stays as signed; a rubric/review job keeps its output/ fence (its Destination is a report folder, not a fence). A repo job's Destination is the fence and is relative (an absolute one is refused).
  if (spec.verdictType !== 'soft-green' && !isAbsoluteDestination(String(card.destination ?? '').trim())) spec.writeScope = String(card.destination ?? '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
  const ip = cardInputs(card, { rubric: spec.verdictType === 'soft-green', flowType: flowTypeOf(spec) });
  if (ip.ok) spec.inputs = ip.inputs; else delete spec.inputs;
  spec.budgetUsd = card.capUsd;
  if (typeof card.maxWallMs === 'number' && Number.isFinite(card.maxWallMs) && card.maxWallMs > 0) spec.maxWallMs = card.maxWallMs;
  else delete spec.maxWallMs;
  const choice = rows && typeof card.model === 'string' ? modelChoiceFor(rows, { provider: card.provider, model: card.model }) : null;
  if (choice) {
    if (spec.verdictType === 'soft-green' && !spec.judge) spec.judge = resolveJobJudge(originSpec, originSpec.provider ?? choice.provider, resolveWorkerModel);
    resolveProvider(choice.provider);
    spec.provider = choice.provider;
    if (choice.baseUrl) spec.baseUrl = choice.baseUrl; else delete spec.baseUrl;
    spec.model = choice.name; // a job always carries its own model
  }
  return spec;
}

/**
 * `$0` validation for a REUSE start: the signed job carries the goal, checks and guardrails, so those boxes are not
 * required here — only what the new session itself needs: Inputs, a Destination, a Model that is a Settings Name,
 * and the cap. (The spec built from the open boxes is validated by the route with `validateJob`.)
 * @param {any} card
 * @param {{rows?: readonly import('../providerrows.js').KeyRow[]}} [opts]
 * @returns {{ok: true}|{ok: false, error: string}}
 */
export function validateReuseCard(card, opts = {}) {
  if (!card || typeof card !== 'object') return { ok: false, error: refusalWords('job-card', 'missing', {}) };
  const pick = judgePick(opts.rows ?? [], { provider: card.provider, model: card.model });
  if (!pick.ok) return { ok: false, error: pick.say };
  const ip = parseInputs(card.inputs);
  if (!ip.ok) return { ok: false, error: ip.error };
  if (typeof card.destination !== 'string' || card.destination.trim() === '') return { ok: false, error: refusalWords('job-card', 'destination', {}) };
  if (typeof card.capUsd !== 'number' || !Number.isFinite(card.capUsd) || card.capUsd <= 0) {
    return { ok: false, error: refusalWords('job-card', 'cap', {}) };
  }
  return { ok: true };
}

/** A Destination written as an absolute path (POSIX or a Windows drive path). @param {string} destination @returns {boolean} */
const isAbsoluteDestination = (destination) => /^(\/|[a-zA-Z]:[\\/])/.test(destination);

export { nonRepoSourceMessage };

/** the refusal for a plain-files rubric job whose Destination is not an absolute folder (ends with the words the session start shows) */
export const FILES_DESTINATION_WORDS = refusalWords('job-card', 'files-destination', {});

/** the fixed example of a Destination refusal (code-owned; it never guesses a folder from the job's words) */
export const DESTINATION_HINT = 'Type the folder that holds the files the job should change, like src/.';

/**
 * THE ONE Destination check of a session start, at $0, before any session, copy or model call. The session's own pipeline, the HTTP
 * start (`startSession`), the schedule's two clicks and a scheduled fire's `wouldAccept` all call THIS (never a copy of it), so a start
 * that would be refused for its Destination is refused before anything is made.
 * @param {{inputs?: unknown, destination?: unknown, checkType?: unknown}} card the Inputs text (line 1 = the source), the Destination and the check type
 * @returns {string|null} the plain refusal, or null when the Destination is fine
 */
export function startDestinationProblem(card) {
  const ip = cardInputs(card);
  const source = ip.ok ? (ip.inputs[0]?.value ?? '') : '';
  const destination = typeof card?.destination === 'string' ? card.destination : '';
  const isRepoLike = looksLikeRepoSource(source);
  const repo = repoDestinationProblem(destination, isRepoLike);
  if (repo !== null) return repo;
  // R7b (F287): a repo's Destination is the write fence, so every piece of it must name something the repo really has (its committed tree: what the job's copy holds)
  if (isRepoLike) {
    const root = nearestGitAncestor(resolve(source))?.dir;
    const missing = root === undefined ? null : destinationMissingInRepo(root, destination);
    if (missing !== null) return refusalWords('job-card', 'destination-missing', { missing, hint: DESTINATION_HINT });
  }
  if (card?.checkType === 'rubric' && !isRepoLike && !isAbsoluteDestination(destination)) return FILES_DESTINATION_WORDS;
  return null;
}

/**
 * The ONE Destination rule for a REPO source (fresh card and Reuse card alike): there Destination is the write fence,
 * relative to the repo, so an absolute path is refused — at $0, before any copy or model call. A FOLDER source (or a
 * source that does not peek as a repo) keeps today's behaviour: its Destination is an absolute output directory.
 * @param {string} destination
 * @param {boolean} isRepoLike `looksLikeRepoSource(cardSource(card))`
 * @returns {string|null} the plain refusal, or null when the Destination is fine
 */
export function repoDestinationProblem(destination, isRepoLike) {
  return isRepoLike && isAbsoluteDestination(destination) ? refusalWords('job-card', 'repo-destination', {}) : null;
}

/**
 * `$0` validation of the job card fields the server must check BEFORE it
 * creates a session or spends anything — never inside the async pipeline,
 * so a bad card refuses synchronously, in the same HTTP response.
 * @param {any} card
 * @param {{jobsDir?: string, runJobNames?: Iterable<string>, allowName?: string, rows?: readonly import('../providerrows.js').KeyRow[]}} [opts] `rows` = the Settings rows (the Model menu); jobsDir is a server-side test seam — NEVER read off the client card; `allowName` = the origin job's own name on an unchanged red Reuse (it is the same job, not a collision)
 * @returns {{ok: true}|{ok: false, error: string, box: import('./refusal.js').RefusalBox|null}} `box` = the card box the refusal is about (F400), a literal at each check
 */
export function validateJobCard(card, opts = {}) {
  if (!card || typeof card !== 'object') return { ok: false, error: refusalWords('job-card', 'missing', {}), box: null };
  const { jobName, checkType, model, destination, capUsd } = card;
  if (!isSlug(jobName)) return { ok: false, error: refusalWords('job-card', 'job-name-slug', {}), box: BOX.name };
  if (jobName !== opts.allowName && jobNameTaken(jobName, { jobsDir: opts.jobsDir, runJobNames: opts.runJobNames })) {
    return { ok: false, error: JOB_NAME_TAKEN_WORDS(jobName), box: BOX.name };
  }
  if (checkType !== 'deterministic' && checkType !== 'rubric') return { ok: false, error: refusalWords('job-card', 'check-type', {}), box: null };
  const pick = judgePick(opts.rows ?? [], { provider: card.provider, model });
  if (!pick.ok) return { ok: false, error: pick.say, box: BOX.model };
  if (card.thinking !== undefined && typeof card.thinking !== 'boolean') return { ok: false, error: refusalWords('job-card', 'thinking', {}), box: null };
  const jb = parseJobBlock(card.jobText);
  if (!jb.ok) return { ok: false, error: jb.error, box: BOX.job };
  const ib = cardInputs(card);
  if (!ib.ok) return { ok: false, error: ib.error, box: BOX.inputs };
  // hamr 2026-11-14: a repo job is Deterministic. Rubric on a repo is for a Tickets job only (its input is the ticket, below).
  if (checkType === 'rubric' && flowOfCard(card).flowType !== 'tickets' && looksLikeRepoSource(ib.inputs[0].value)) return { ok: false, error: REPO_RUBRIC_WORDS, box: BOX.job };
  if (typeof destination !== 'string' || destination.trim() === '') return { ok: false, error: refusalWords('job-card', 'destination', {}), box: BOX.dest };
  if (typeof capUsd !== 'number' || !Number.isFinite(capUsd) || capUsd <= 0) {
    return { ok: false, error: refusalWords('job-card', 'cap', {}), box: BOX.capUsd };
  }
  return { ok: true };
}

/**
 * ONE session's engine — created already RUNNING (the caller awaits nothing;
 * the pipeline drives itself, reporting through `state`). `state.pendingAsk`
 * is the ONE thing a person answers next; `answer()`/`send()`/
 * `signPrepare()` are the only ways in.
 * @param {any} card the validated job card (see {@link validateJobCard})
 * @param {{env?: Record<string,string|undefined>, sessionsRoot?: string, home?: string, timeoutMs?: number,
 *   scout?: any, generate?: Function, pickGenerate?: Function|null, ledgerGenerate?: Function|null, fenceGenerate?: Function|null, noteFn?: Function|null, editGenerate?: Function|null, carryFrom?: string, carryKind?: string, confirmGenerate?: Function, authorFn?: Function,
 *   prepareSigningFn?: Function, npmCiFn?: Function, lookFn?: Function|null, destFn?: Function|null, reviewPick?: ((jobLines: any[]) => Promise<{answer: string, reason?: string|null}>)|null, newestUnrunTicket?: typeof newestUnrunTicket, readTicketFn?: typeof readTicket, fetchUrl?: (url: string) => Promise<{ok: true, text: string, url: string}|{ok: false, error: string}>, draftThinking?: "on"|"off", recordedLastRows?: Record<string, 'yes'|'no'>, reuse?: {spec: any, workflowKey: string}, schedule?: import('../trigger.js').Trigger|null, flow?: {flowType: 'plain'|'mcp'|'tickets', pick: {server: string, tools: string[]}|null}}} [deps] `scout`..`prepareSigningFn` are
 *   TEST SEAMS ONLY — see the note just above where each is read, below. `reuse` (Reuse workflow) is NOT a seam: the
 *   caller (`/api/author/start`) sets it only when the server's own same-job rule held.
 * @returns {any} the session object
 */
export function createSession(card, deps = {}) {
  const env = deps.env ?? process.env;
  // The drafter's THINKING mode ('on' | 'off'): the card's "Thinking on" tick (unticked = 'off'), signed into the job only when ticked.
  // `deps.draftThinking` is an operator override for tests/probes; a bad value throws here, before a session exists.
  const draftThinking = assertThinkingMode(deps.draftThinking ?? (card.thinking === true ? 'on' : 'off'));
  // P7: the person's own words, parsed ONCE by the one parser (src/jobblock.js). The card validator refused a malformed
  // block before a session exists; a reuse card's job text is the origin's and is not drafted from.
  const jobParsed = parseJobBlock(card.jobText);
  const jobLines = jobParsed.ok ? jobParsed.lines : [];
  const inputsParsed = cardInputs(card, { flowType: deps.flow?.flowType ?? 'plain' });
  const INPUTS = inputsParsed.ok ? inputsParsed.inputs : [];
  /** the repo — Inputs line 1 */
  const SOURCE = INPUTS[0]?.value ?? '';
  const sessionsRoot = sessionsRootOf(deps.sessionsRoot);
  // config.json lives beside the sessions dir (~/.config/bareloop) unless a home is injected
  const configHome = deps.home ?? dirname(sessionsRoot);
  const timeoutMs = deps.timeoutMs ?? CHECK_LIMIT_MS;
  /** the ONE state file (src/carrystore.js `runStateFile`, in `prep.into`): made once the source is prepared. The signing gates keep and read completed command results in it by (command, files fingerprint), so a later gates try and the run's own start do not rerun the suite (hamr 2026-11-24) @type {any} */
  let checkStore;
  /** Abandon ends a draft; a check still running for it (a repo's own tests) is killed with it, whole (hamr 2026-11-21) */
  const abortChecks = new AbortController();
  // TEST SEAMS ONLY (never set by `src/panel/authorroutes.js`'s real caller):
  // override the declaration composer and/or `prepareSigning` itself so a
  // test can drive the REAL confirm turn / ask() channel /
  // hash-matching machinery this file owns, without also re-running (and
  // re-proving) `authorClose`'s own composer ladder or `prepareSigning`'s own
  // gates — both already have their own test suites. Absent, both default to
  // the real library functions, exactly as production always runs.
  const authorFnOverride = deps.authorFn ?? null;
  const prepareSigningFn = deps.prepareSigningFn ?? prepareSigning;
  const id = `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const outDir = join(sessionsRoot, id);
  mkdirSync(outDir, { recursive: true });
  // R10 (fwd am17/am18/am20): the picks record of the earlier session this draft follows (a Revise, or a Start over), read from that session's own folder. The id is a session id
  // (never a path); no record, or an unreadable one, is no record: every rule is asked.
  const carriedPicks = typeof deps.carryFrom === 'string' && /^s[a-z0-9]+$/.test(deps.carryFrom) ? readRecordFile(join(sessionsRoot, deps.carryFrom, RECORD_FILE)) : null;
  // hamr 2026-11-13 (N-2): the Drop/Add choices of that same earlier draft ride in the same record file
  const carriedChoices = typeof deps.carryFrom === 'string' && /^s[a-z0-9]+$/.test(deps.carryFrom) ? readRowChoices(join(sessionsRoot, deps.carryFrom, RECORD_FILE)) : null;
  // S4: the sheet checks that draft's person dropped ride in the same record file; a Revise keeps a Drop of the very same check (code still judges it: a check this draft did not build is not dropped)
  const carriedSheetDropped = typeof deps.carryFrom === 'string' && /^s[a-z0-9]+$/.test(deps.carryFrom) ? readSheetDropped(join(sessionsRoot, deps.carryFrom, RECORD_FILE)) : null;
  const carriedShapeDropped = typeof deps.carryFrom === 'string' && /^s[a-z0-9]+$/.test(deps.carryFrom) ? readShapeDropped(join(sessionsRoot, deps.carryFrom, RECORD_FILE)) : null;
  /** the confirm card's Drop/Add door for the plan now waiting (set by `ask`, cleared when it is answered): a row edit through the live check block, $0, no model call @type {((op: 'drop'|'add', key: string) => any)|null} */
  let planEdit = null;

  // fwd M4e am14 item 3: the revises this draft has used (src/revises.js); the page reads `revisesLeft` to word its button
  const revisesUsed = nextRevisesUsed(sessionsRoot, deps.carryFrom, deps.carryKind);
  writeRevisesUsed(outDir, revisesUsed);
  // fwd am14 item 6: the draft record says which kind of draft this is (a first draft says nothing); the Audit's Draft group reads it back
  const draftLabel = draftLabelOf(deps.carryFrom, deps.carryKind, revisesUsed);
  if (draftLabel !== null) appendDraftLog(outDir, { kind: 'draft-label', no: 0, label: draftLabel, at: new Date().toISOString() });

  /** @type {any} */
  const state = {
    id,
    revisesUsed,
    revisesLeft: Math.max(0, MAX_REVISES - revisesUsed),
    // the form as submitted + whether it is a reuse session: a refreshed page re-attaches to a live session from these
    card: cardFields(card),
    reuse: deps.reuse !== undefined,
    // R7: the schedule the card asked for (the typed trigger the job is signed with); `signRun` writes it OFF beside the run it starts
    ...(deps.schedule ? { schedule: deps.schedule } : {}),
    messages: /** @type {{role: string, text: string}[]} */ ([]),
    pendingAsk: /** @type {any} */ (null),
    cost: /** @type {any} */ (null),
    specHash: /** @type {string|null} */ (null),
    resolvedSpecPath: /** @type {string|null} */ (null),
    error: /** @type {string|null} */ (null),
    outDir,
    // draftSpentUsd (hamr's ruling 2026-09-28, "one cap covers drafting +
    // run") — the KNOWN FLOOR of this session's own drafting spend, updated
    // by `onCall` below off the SAME `metered` list `state.cost` already
    // reads (never a second running total). Never $0 when a call came back
    // unpriced (F6: unpriced is never free) — `known` below is the floor
    // either way. `signRun` (src/panel/authorroutes.js) reads this figure
    // straight off `state` to pass `--draft-spent-usd` to `run-u`.
    draftSpentUsd: 0,
    // draftSpendComplete (hamr's ruling 2026-09-28, 2nd addendum) — was the
    // floor above EXACT? Updated alongside `draftSpentUsd` by `onCall` below,
    // off the same `tallyCalls` read `costSoFar()` (src/authorrun.js) uses for
    // this same pipeline's own drafting-spend line — an unpriced OR
    // unpriced-rounds-carrying call flips this false and it never heals.
    // `signRun` reads it to pass `--draft-spend-incomplete` to `run-u`.
    draftSpendComplete: true,
    // the short, human step label the progress indicator shows next to its
    // animated glyph (build item 3) — updated by `onPhase` below and by this
    // file's own top-level phase transitions; never a chat bubble of its own
    // (build item 2: onPhase used to post one, and it read as jargon/
    // duplicate of the refusal that often followed it in the same breath).
    progressLabel: /** @type {string|null} */ (null),
    // the progress list (STEP_LABELS): one entry per pipeline step, updated in place — see stepStart/stepEnd below
    steps: /** @type {{id: string, label: string, status: 'running'|'done'|'failed', detail: string}[]} */ ([]),
  };

  // The drafting LOG's step events (src/draftspend.js, DRAFT_LOG_FILE): after every progress-list change, diff the list
  // against what was already logged and append the start / end / re-open of each line — the ONE writer of step times.
  /** @type {('running'|'ended')[]} */
  const loggedSteps = [];
  const logSteps = () => {
    const at = new Date().toISOString();
    state.steps.forEach((/** @type {any} */ x, no) => {
      if (loggedSteps[no] === undefined) { appendDraftLog(outDir, { kind: 'step-start', no, id: x.id, label: x.label, at }); loggedSteps[no] = 'running'; }
      if (x.status === 'running' && loggedSteps[no] === 'ended') { appendDraftLog(outDir, { kind: 'step-reopen', no, at }); loggedSteps[no] = 'running'; }
      if (x.status !== 'running' && loggedSteps[no] === 'running') { appendDraftLog(outDir, { kind: 'step-end', no, status: x.status, label: x.label, at }); loggedSteps[no] = 'ended'; }
    });
  };

  /** a rubric job on local files words its copy/read steps for files (set once the card is known) */
  let fileJob = card.checkType === 'rubric' && looksLikeRubricInput(INPUTS[0]?.value ?? '');
  /** @param {string} id @param {string} [detail] (absent = keep what the step has) start (or restart) a step; whatever step was running is finished */
  const stepStart = (id, detail) => {
    const labels = fileJob ? { ...STEP_LABELS, ...FILE_JOB_STEP_LABELS } : STEP_LABELS;
    advanceSteps(state.steps, id, detail, labels);
    state.progressLabel = labels[id] ?? id;
    logSteps();
  };
  /** @param {string} id @param {string} detail set a step's latest line's detail without changing its status */
  const stepDetail = (id, detail) => { const x = latestStep(state.steps, id); if (x) x.detail = detail; };
  /** the signing gates' still-running note: the gates step's one line (src/kinds.js `checkRunningNote`) */
  const gatesTick = (/** @type {{elapsedMs: number}} */ t) => stepDetail('gates', checkRunningNote(t));
  /** @param {string} id @param {string} label the latest line of `id` reads `label` instead of its table label (the install step: bareloop installing vs the person) */
  const stepLabel = (id, label) => { const x = latestStep(state.steps, id); if (x) x.label = label; };
  /** finish the running step as done (or the latest line of `id`, when given) */
  const stepDone = (id) => { for (const x of state.steps) if (x.status === 'running' && (id === undefined || x.id === id)) x.status = 'done'; logSteps(); };
  /** @param {string} reason the running step (else the last one) fails with the code-owned reason on its own line */
  const stepFail = (reason) => {
    let x = state.steps.find((/** @type {any} */ y) => y.status === 'running');
    if (!x) {
      x = state.steps.at(-1);
      if (!x || x.status === 'failed') { x = { id: 'stopped', label: 'stopped', status: 'running', detail: '' }; state.steps.push(x); }
    }
    x.status = 'failed';
    x.detail = reason;
    logSteps();
  };

  /** @param {'bot'|'you'|'system'} role @param {string} text */
  const say = (role, text) => { state.messages.push({ role, text }); };
  /** the bot message of the question now open: the panel's question box shows it, so the thread holds it back (`askOpen`) until the question is answered @type {{role: string, text: string, askOpen?: boolean}|null} */
  let openMsg = null;
  const sayOpen = (/** @type {string} */ text) => { openMsg = { role: 'bot', text, askOpen: true }; state.messages.push(openMsg); };
  const closeOpenMsg = () => { if (openMsg) { delete openMsg.askOpen; openMsg = null; } };
  /** the button the person used to answer the question just resolved (`agree`, `drop`, `rule`, ...), or null when they typed words (the CLI, an old page); read once, right after the `await ask(...)` @type {string|null} */
  let answeredChoice = null;
  const takeChoice = () => { const c = answeredChoice; answeredChoice = null; return c; };
  /** a structured message (the plan bubble): the page draws it, the thread keeps it as data */
  /** the checks the person has agreed so far (their plain words, `kept from last draft` on a carried one): the plan bubble draws each once, as a `[you picked]` row @type {{line: number, text: string}[]} */
  const pickedSoFar = [];
  /** the draft's Job type line (src/sourcedefaults.js `jobTypeLineOf`), known once the road is chosen; the plan bubble draws it @type {string|null} */
  let jobTypeNow = null;
  const planMsg = (/** @type {any} */ p, /** @type {any} */ lines) => planMessage(jobTypeNow === null ? p : { ...p, jobType: jobTypeNow }, lines);
  const sayPlan = (/** @type {any} */ plan) => { state.messages.push(planMsg({ ...plan, ...(pickedSoFar.length ? { picked: [...pickedSoFar] } : {}) }, jobLines)); };

  /** @type {((value: string|null) => void)|null} */
  let resolvePending = null;

  /** @type {(() => void)|null} the F182-mirrored install-gap wait's own
   * resolver — a SEPARATE channel from `resolvePending`/`ask()` above (the
   * confirm turn hasn't started yet when this one is live), signalled by
   * `checkDeps()`, below, itself called only from the "Check again" POST
   * route (`src/panel/authorroutes.js`). */
  let resolveDepsCheck = null;
  /** @returns {Promise<void>} resolves once `checkDeps()` is called */
  const waitForDepsCheck = () => new Promise((resolveFn) => { resolveDepsCheck = resolveFn; });

  /**
   * The confirm turn's own `ask` seam — HTTP-backed, depth one. `describe`
   * renders the SAME plain-language prompts `src/authorrun.js`'s own `ask`
   * writes to its terminal, adapted for the chat thread rather than stdout.
   * @param {{kind: string, [k: string]: any}} step
   * @returns {Promise<string|null>}
   */
  const ask = (step) => new Promise((resolveFn0) => {
    // PRD v1.106 Part 5 Q1: every question the person answers (the confirm card's, the early look ask, the last-try ask) is one `human` row in the
    // drafting log, with the answer secret-masked BEFORE it is written. Written only when the answer exists (a blank one re-asks and leaves nothing).
    const resolveFn = step.kind !== 'answer' ? resolveFn0 : (/** @type {string|null} */ value) => {
      const said = value === null ? '' : redactSecrets(String(value).trim());
      if (said !== '' && typeof step.question === 'string') {
        const running = state.steps.findLastIndex((/** @type {any} */ x) => x.status === 'running');
        appendDraftLog(outDir, {
          kind: 'human', no: running === -1 ? Math.max(0, state.steps.length - 1) : running, source: typeof step.source === 'string' ? step.source : 'confirm',
          question: redactSecrets(step.question), answer: said, ...(answeredChoice === null ? {} : { choice: answeredChoice }),
          // what was decided, for the readout (it never prints a question that quotes the rule's old words): the agreed reading, or the person's own correction
          ...(answeredChoice === 'agree' && typeof step.agreeWords === 'string' ? { words: redactSecrets(step.agreeWords) } : answeredChoice === 'rule' ? { words: said } : {}), ...(Number.isInteger(step.line) ? { line: step.line } : {}), at: new Date().toISOString(),
        });
      }
      resolveFn0(value);
    };
    const box = boxFor(step);
    // the plan's Drop/Add door is a function: it never rides in `state` (that is JSON)
    const { edit: stepEdit, ...stepPure } = step;
    planEdit = typeof stepEdit === 'function' ? stepEdit : null;
    state.pendingAsk = box === null ? stepPure : { ...stepPure, box };
    resolvePending = resolveFn;
    if (step.kind === 'language') say('bot', `${step.field?.prompt ?? 'Which language is this job about?'} (${(step.candidates ?? []).join(', ')})`);
    else if (step.kind === 'menu') {
      sayPlan(step.plan ?? {});
    } else if (step.kind === 'answer' && (step.source === 'dest-point' || step.source === 'ref-point')) sayOpen(panelQuestionText(/** @type {any} */ (step)));
    else if (step.kind === 'answer' && step.source === 'total-row') sayOpen(`About sheet "${step.sheet}": ${step.question}`);
    else if (step.kind === 'answer') sayOpen(`A question the plan raised (${step.index} of ${step.total})${Number.isInteger(step.line) ? `, about job line ${step.line}` : ''}: ${panelQuestionText(/** @type {any} */ (step))}${answerEffectWords(/** @type {any} */ (step)) === null ? '' : ` ${answerEffectWords(/** @type {any} */ (step))}`}`);
    else if (step.kind === 'goal') say('bot', 'Type the goal sentence yourself.');
  });

  /** @param {string|null} value @param {string|null} [choice] the button used, when the answer came from the question box @returns {boolean} */
  const answer = (value, choice = null) => {
    if (!resolvePending) return false;
    const r = resolvePending;
    resolvePending = null;
    state.pendingAsk = null;
    planEdit = null;
    closeOpenMsg();
    answeredChoice = choice;
    r(value);
    return true;
  };

  let lastTryRefused = false;
  const onPhase = (name, data = {}) => {
    // COLLAPSED INTO THE PROGRESS INDICATOR ONLY (build item 3) — this used
    // to also `say('system', `… ${name}`)`, one jargon chat bubble per
    // library phase (`… confirm-turn-done`, `… seed-read`, …), read back to
    // back with the plain-language refusal that often followed a phase like
    // `confirm-turn-done` in the very next line (build item 2's "the
    // refusal line appears twice"). The thread now carries only what a
    // person needs to read; the step-by-step detail lives in one line.
    // ONE owner of the drafting line's detail (model + cap): the drafting line is started here, by the real author phase
    if (PHASE_STEP[name]) stepStart(PHASE_STEP[name], PHASE_STEP[name] === 'draft' ? `${card.model}, $${card.capUsd.toFixed(2)} cap` : undefined);
    // WHY a try was refused: the drafting log keeps it beside the call that made it (it used to say only "retry 3 of 3"), and the
    // progress line shows it briefly, in code's words
    // PRD v1.131 tick 7: the retention counts of a rubric draft, one line when it ends (counts only, no words)
    // the one check list of a rubric job: each row once when it is built and once at the end, and each try's refusals (kind `ledger` / `ledger-try`)
    if (name === 'note-answered') appendDraftLog(outDir, { kind: 'note-ask', no: Math.max(0, state.steps.length - 1), state: data.state, answers: data.answers, ...(data.reason ? { reason: redactSecrets(String(data.reason)) } : {}), at: new Date().toISOString() });
    if (name === 'ledger-built' && Array.isArray(data.rows)) for (const r of data.rows) appendDraftLog(outDir, { phase: 'built', ...r, kind: 'ledger', no: Math.max(0, state.steps.length - 1), at: new Date().toISOString() });
    if (name === 'fence-point-done') appendDraftLog(outDir, { kind: 'fence-point', no: Math.max(0, state.steps.length - 1), edits: redactSecrets(JSON.stringify(data.edits ?? [])), results: redactSecrets(JSON.stringify(data.results ?? [])), reason: data.reason == null ? null : redactSecrets(String(data.reason)), at: new Date().toISOString() });
    if (name === 'draft-ledger-try') appendDraftLog(outDir, { kind: 'ledger-try', no: Math.max(0, state.steps.length - 1), label: data.label, kept: data.kept, refused: data.refused, at: new Date().toISOString() });
    if (name === 'draft-ledger' && Array.isArray(data.rows)) for (const r of data.rows) appendDraftLog(outDir, { phase: 'final', ...r, kind: 'ledger', no: Math.max(0, state.steps.length - 1), at: new Date().toISOString() });
    if (name === 'shape-skipped') appendDraftLog(outDir, { kind: 'shape-skipped', no: Math.max(0, state.steps.length - 1), reason: redactSecrets(String(data.reason ?? '')), line: refusalWords('draft-note', 'shape-skipped', { reason: redactSecrets(String(data.reason ?? 'unknown')) }), at: new Date().toISOString() });
    if (name === 'draft-retention' && Array.isArray(data.lines)) appendDraftLog(outDir, { kind: 'retention', no: Math.max(0, state.steps.length - 1), lines: data.lines, at: new Date().toISOString() });
    // a check running past 5 minutes: the running step's one line says so, in code's own words (src/kinds.js `checkRunningNote`; hamr 2026-11-21)
    if (name === 'check-running' && typeof data.text === 'string') {
      const running = state.steps.findLast((/** @type {any} */ x) => x.status === 'running');
      if (running) running.detail = data.text;
    }
    if (name === 'author-try-failed') {
      lastTryRefused = true;
      const no = state.steps.findLastIndex((/** @type {any} */ x) => x.id === 'draft');
      const reason = tryRefusedText(data);
      appendDraftLog(outDir, {
        kind: 'try-refused', no: no === -1 ? state.steps.length - 1 : no, call: String(data.call ?? ''), reason,
        ...(Array.isArray(data.reds) && data.reds.length ? { reds: redsRecord(data.reds) } : {}), ...declarationRecord(data.declaration),
        // the real stop text of each check that could not run (what `reason` only names), masked and bounded like every red
        ...(Array.isArray(data.stops) && data.stops.length ? { stops: data.stops.slice(0, 10).map((/** @type {any} */ x) => ({ stage: redactSecrets(String(x?.stage ?? '')), text: redactSecrets(String(x?.text ?? '')).slice(0, 2000), ...(Array.isArray(x?.survivors) ? { survivors: x.survivors.filter((/** @type {unknown} */ n) => Number.isInteger(n)).slice(0, 50) } : {}) })) } : {}),
        at: new Date().toISOString(),
      });
      stepDetail('draft', `${data.call}: refused — ${reason.length > 160 ? `${reason.slice(0, 160)}…` : reason}`);
    }
    // a drafting call after the first (`author-call` i >= 1, of up to `of + 1`) is relabelled in plain words, so a long silence on call 2
    // of 3 does not read as a hang. The loop drafts again after a try that PASSED too (the drafter sees its own seed-read), so
    // "retry" is said only when the previous try was actually refused; otherwise it is "look". The same one line, never a second one.
    if (name === 'author-call' && Number.isInteger(data.i) && data.i >= 1 && Number.isInteger(data.of)) {
      const label = `${STEP_LABELS.draft} (${lastTryRefused ? 'retry' : 'look'} ${data.i + 1} of ${data.of + 1})`;
      // hamr 2026-11-24 (walk mwuxqx4f): a look after a try that was NOT refused used to leave no record of why drafting ran again. The ladder always drafts
      // again after a passing try (the drafter is shown what its checks read at the starting point) until its last call; say so in the drafting log, in code's words
      if (!lastTryRefused) appendDraftLog(outDir, {
        kind: 'try-again', no: Math.max(0, state.steps.findLastIndex((/** @type {any} */ x) => x.id === 'draft')), call: String(data.call ?? ''),
        reason: refusalWords('draft-note', 'look-again', { n: data.i + 1, of: data.of + 1 }),
        at: new Date().toISOString(),
      });
      lastTryRefused = false;
      stepLabel('draft', label);
      state.progressLabel = label;
    }
  };
  // ABANDON (hamr's ruling 2026-10-05): once abandoned the phase is frozen at 'abandoned' — whatever the in-flight
  // run() does afterwards (a late refuse, a phase write) never overwrites it, so the one-at-a-time lock stays released.
  let abandoned = false;
  let phaseValue = 'starting';
  Object.defineProperty(state, 'phase', {
    enumerable: true,
    get: () => phaseValue,
    set: (v) => { if (!abandoned) phaseValue = v; },
  });
  /** @type {{label: string, costUsd: number|null, unpricedRounds: number}[]} */
  const metered = [];
  const onCall = (call) => {
    metered.push({ label: call.label, costUsd: call.costUsd ?? null, unpricedRounds: call.unpricedRounds ?? 0 });
    // hamr's ruling 2026-09-28 (2nd addendum) — the SAME `tallyCalls` reader
    // `src/authorrun.js`'s own `costSoFar()` uses over this same call-shape
    // list, so this session's floor/complete read can never drift from the
    // CLI author path's: `spendComplete` is false the moment ANY call came
    // back with a null costUsd or a nonzero unpricedRounds (F6), never just
    // costUsd===null alone as this used to read.
    const t = tallyCalls(metered);
    state.cost = t.spendComplete ? `$${t.knownUsd.toFixed(4)}` : `≥$${t.knownUsd.toFixed(4)} (unpriced calls present)`;
    state.draftSpentUsd = t.knownUsd;
    state.draftSpendComplete = t.spendComplete;
    // self-review 2026-10-05 (hamr's ruling A): the call reaches DISK as a log line after every metered call, and the money
    // readers fold those lines with this same `tallyCalls`, so an abandoned / refused / restarted session's drafting spend still counts (src/draftspend.js)
    const nowIso = new Date().toISOString();
    // the same call, one line in the drafting LOG (the part a run's views show first): the step running right now,
    // the call's label, the drafting model, its cost (null stays null: unpriced is never $0). One owner: this onCall.
    const runningNo = state.steps.findLastIndex((/** @type {any} */ x) => x.status === 'running');
    const callNo = runningNo === -1 ? state.steps.length - 1 : runningNo;
    // bare-agent's own verdict on the call's run — `thinkingStatus`: 'applied' | 'unsupported' | 'ignored' | 'unknown' — present only
    // when thinkingMode was sent. The first drafting row then says what REALLY happened ("the model thought anyway", "can't change it",
    // "not confirmed"); a row that moved to a worse word never moves back.
    if (draftThinkingPlan !== null && call.thinkingStatus !== undefined && call.thinkingStatus !== thinkingStatusSeen
      && !(thinkingStatusSeen !== null && thinkingStatusSeen !== 'applied' && call.thinkingStatus === 'applied')) {
      thinkingStatusSeen = call.thinkingStatus;
      const row = latestStep(state.steps, 'thinking');
      if (row) {
        row.label = thinkingRowText({ mode: draftThinkingPlan.mode, support: draftThinkingPlan.support, status: call.thinkingStatus });
        appendDraftLog(outDir, { kind: 'step-label', no: state.steps.indexOf(row), label: row.label, at: new Date().toISOString() });
      }
    }
    appendDraftLog(outDir, {
      kind: 'call', no: callNo, step: state.steps[callNo]?.id ?? null, label: call.label, model: draftIdentity?.model ?? null,
      provider: draftIdentity?.provider ?? null, baseUrl: draftIdentity?.baseUrl ?? null,
      thinking: draftThinkingPlan === null ? null : draftThinkingPlan.mode, thinkingSupport: draftThinkingPlan === null ? null : draftThinkingPlan.support,
      ...(call.thinkingStatus === undefined ? {} : { thinkingStatus: call.thinkingStatus }),
      // idea A core: the page-word map's scrubbed answer (src/pagemap.js) - unsigned, kept so a run can be replayed at $0
      ...(typeof call.raw === 'string' ? { raw: call.raw } : {}),
      costUsd: call.costUsd ?? null, unpricedRounds: call.unpricedRounds ?? 0, at: nowIso,
    });
  };
  /** what the drafting calls will carry for thinking — the tick's mode and bare-agent's support answer — set once the Model resolves; null before
   * @type {ReturnType<typeof thinkingPlanFor>|null} */
  let draftThinkingPlan = null;
  /** the worst-so-far `thinkingStatus` a drafting call reported (null until one did) @type {string|null} */
  let thinkingStatusSeen = null;
  /** P6 item 1: the worktree this session made in the person's repo (null until made, and again once removed) @type {{repo: string, dir: string}|null} */
  let madeWorktree = null;
  /** a session that ends WITHOUT ever running (refused, errored, abandoned) takes its worktree with it; a signed one keeps it for the run */
  const dropWorktree = () => {
    if (madeWorktree === null) return;
    const w = madeWorktree;
    madeWorktree = null;
    removeWorktree(w.repo, w.dir);
  };
  /** @type {{provider: string, baseUrl: string|null, model: string}|null} the worker the drafting calls ran on, set once the Model Name resolves */
  let draftIdentity = null;

  // A terminal stop is recorded ONCE, on `state` (phase + error) — never also as a chat bubble: the page shows it in the
  // one progress line, so a thread copy was the same refusal a second and third time (hamr's live reuse test 2026-10-04).
  // F400: `box` is the card box the refusal is about (a literal at the call site, from src/panel/refusal.js), or null = the words stay under the Draft button.
  /** @param {string} message @param {string} [phase] @param {import('./refusal.js').RefusalBox|null} [box] */
  const refuse = (message, phase = 'refused', box = null) => {
    if (abandoned) return;
    dropWorktree();
    state.phase = phase;
    state.error = message;
    state.refusal = refusalOf(box, message);
    stepFail(message);
  };

  async function run() {
    // ── keys, at $0, before anything is prepared ────────────────────────
    const keyRows = rowsForHome(configHome, env);
    const pick = judgePick(keyRows, { provider: card.provider, model: card.model });
    const modelChoice = pick.ok ? pick.choice : null;
    // hamr 2026-10-11: the FIRST drafting row says whether the drafter thinks, before any other line ("checking setup" follows).
    // A Reuse session drafts nothing, so it has no row. A provider shape that cannot be built is refused below, in words.
    if (modelChoice && deps.reuse === undefined) {
      try {
        draftThinkingPlan = thinkingPlanFor({ providerName: modelChoice.provider, model: modelChoice.name, baseUrl: modelChoice.baseUrl ?? null }, draftThinking);
        state.steps.push({ id: 'thinking', label: thinkingRowText({ mode: draftThinkingPlan.mode, support: draftThinkingPlan.support }), status: 'done', detail: '' });
        logSteps();
      } catch { draftThinkingPlan = null; }
    }
    stepStart('setup');
    if (!modelChoice) { refuse(pick.ok ? refusalWords('pick-model', '', {}) : pick.say, 'refused', BOX.model); return; }
    draftIdentity = { provider: modelChoice.provider, baseUrl: modelChoice.baseUrl ?? null, model: modelChoice.name };
    let providerEntry;
    try { providerEntry = resolveProvider(modelChoice.provider); } catch (e) { refuse(/** @type {Error} */ (e).message, 'refused', BOX.model); return; }
    // the key is the chosen row's own variable (P8: no built-in name)
    const keyCfg = keyRows;
    const draftKeyName = modelChoice.envName;
    const apiKey = keyValueOf(env, draftKeyName);
    if (!apiKey) { refuse(refusalWords('model-key', 'not-set', { name: draftKeyName }), 'refused', BOX.model); return; }
    // the customer's own price on this row (USD per 1M in config.json), resolved once here at $0 and
    // handed to every model call this session makes; a bad price refuses, never falls back to the guess
    /** @type {import('../providerrows.js').PriceResult} */
    let draftPrice = null;
    {
      const chosenRow = keyCfg.find((r) => r.envName === modelChoice.envName);
      const dl = chosenRow?.models.find((l) => l.model === modelChoice.name);
      const dp = dl ? ratesOfLine(dl) : null;
      draftPrice = dp ? { ...dp, envName: modelChoice.envName } : null;
    }
    const keyProblem = apiKeyProblem(apiKey);
    if (keyProblem) { refuse(refusalWords('model-key', 'problem', { name: draftKeyName, problem: keyProblem }), 'refused', BOX.model); return; }

    // hamr 2026-11-14 (piece 6): a job made with PASS/FAIL examples or the old judge is not reused; old runs are not repaired. Before any copy or read.
    const oldJob = deps.reuse ? oldJobWords(deps.reuse.spec) : null;
    if (oldJob !== null) { refuse(refusalWords('old-job-refused', '', { words: oldJob })); return; }
    let verdictType = card.checkType === 'rubric' ? 'soft-green' : 'green';
    const into = join(outDir, 'source-seed');
    const isRepoLike = looksLikeRepoSource(SOURCE);
    // PART 1a: a RUBRIC job whose first input is not a repo works on the person's own local FILES — every numbered input
    // line is one file, frozen by `proveRubricInputs`; there is no repo, no language and no scout (docs/product/ITEM33-BUILD.md)
    let RUBRIC_FILES = card.checkType === 'rubric' && !isRepoLike;
    // hamr's ruling B (2026-10-05): ONE rule for both a fresh card and a reuse card, at $0, before the copy and any model call
    const destProblem = startDestinationProblem(card);
    if (destProblem !== null) { refuse(destProblem, 'refused', BOX.dest); return; }

    // Part 2 (hamr 2026-11-21, "refusal should be at the draft"): what git alone can decide about a range/branch token (many tokens, an end or branch that is not there) is refused HERE, $0, before the worktree, the install and any model call.
    // The one helper (src/rangereview.js `draftRefusal`) is read by the CLI door too. A `range:` on a change job needs the review pick (an AI call), so it stays right after the pick.
    const rangeRepo = isRepoLike && card.checkType !== 'rubric' ? nearestGitAncestor(resolve(SOURCE))?.dir ?? null : null;
    if (rangeRepo !== null) {
      const early = await draftRefusal({ repo: rangeRepo, jobLines });
      if (early !== null) { refuse(early, 'refused', BOX.job); return; }
    }
    // hamr 2026-11-23: EVERY new draft (Change, Review, rubric) needs at least one `~` rule; code counts them, $0, before the copy and any model call. A Reuse replays a signed plan and is never asked.
    if (!deps.reuse) {
      const noRule = needsRuleRefusal(jobLines);
      if (noRule !== null) { refuse(noRule, 'refused', BOX.job); return; }
    }

    state.phase = 'preparing-source';
    stepStart('copy');
    // P6 item 1 (hamr 2026-10-05, Q1 = A / Q3 = A): a REPO source gets a worktree in the person's own repo, made now at
    // drafting start — `.bareloop/wt/<session id>` at their current commit. Edits they have not committed are not in it,
    // and the progress line says so (a notice, never a refusal).
    const repoRoot = isRepoLike ? nearestGitAncestor(resolve(SOURCE))?.dir ?? null : null;
    if (repoRoot !== null) {
      const dirty = uncommittedCount(repoRoot);
      if (dirty > 0) {
        stepDetail('copy', refusalWords('worktree-note', 'uncommitted', { count: dirty, head: shortHead(repoRoot) ?? 'HEAD' }));
      }
    }
    // ONE rule for Destination (the same for a fresh card and a reuse card): for a REPO source it is the write fence
    // (writeScope globs, relative to the repo — set into the spec below, never proven as a directory); for a FOLDER source
    // it is an absolute output directory, proven by `prepareSource` -> `proveDestination`. The door routes on a peek at
    // the source; a source that does not peek as a repo (missing path, typo, a linked worktree) would otherwise have its
    // fence read as a directory and refused as "not absolute" — hiding the real problem with the Source. A scope-shaped
    // (relative) Destination is therefore handed to the door only when the source is repo-like.
    const destIsDir = isAbsoluteDestination(card.destination);
    /** @type {any} */
    let prep;
    if (RUBRIC_FILES) {
      // hamr 2026-11-14 (piece 5): a Tickets + rubric job's one input is the ticket. The drafting-time read takes the newest ticket this job has not run
      // (the product's own lookup, `newestUnrunTicket`) and reads it (`readTicket`): there is no ticket-number box. Run start re-reads the same list row.
      const ticketFlow = deps.flow?.flowType === 'tickets' && deps.flow.pick ? deps.flow.pick : null;
      /** @param {string} url @returns {Promise<{ok: true, text: string, url: string}|{ok: false, error: string}>} */
      const readNewestTicket = async (url) => {
        const rows = (() => { try { return readRunList({ home: configHome }).rows; } catch { return []; } })();
        const picked = await (deps.newestUnrunTicket ?? newestUnrunTicket)({ job: card.jobName, rows, inputs: INPUTS, mcp: /** @type {{server: string, tools: string[]}} */ (ticketFlow) });
        if (!picked.ok) return { ok: false, error: withoutNotSpent(picked.say) };
        const t = await (deps.readTicketFn ?? readTicket)({ mcp: /** @type {{server: string, tools: string[]}} */ (ticketFlow), listUrl: url, number: picked.number });
        return t.ok ? { ok: true, text: t.ticket.text, url } : { ok: false, error: t.error };
      };
      const pageFetch = deps.fetchUrl ?? fetchPageText;
      const draftFetch = ticketFlow ? (/** @type {string} */ url) => (parseTicketList(url).ok ? readNewestTicket(url) : pageFetch(url)) : deps.fetchUrl;
      const proved = await proveRubricInputs({ inputs: INPUTS, into, destination: card.destination, ...(draftFetch ? { fetchUrl: draftFetch } : {}) });
      prep = proved.ok ? proved.prep : { stop: proved.error, code: proved.code };
      // what each header-only page read came back with (already secret-masked at capture), so the next live failure shows it
      if (!proved.ok && proved.attempts?.length) appendDraftLog(outDir, { kind: 'page-fetch-attempts', no: Math.max(0, state.steps.length - 1), attempts: proved.attempts, at: new Date().toISOString() });
    } else {
      prep = await prepareSource({
        source: SOURCE, into, ...(isRepoLike || destIsDir ? { destination: card.destination } : {}),
        ...(repoRoot === null ? {} : { worktree: worktreePath(repoRoot, id) }),
      });
    }
    if (repoRoot !== null && prep.stop === null && prep.manifest?.worktree) madeWorktree = { repo: repoRoot, dir: prep.manifest.worktree };
    if (abandoned) dropWorktree();
    if (prep.stop !== null) {
      // reaching the source and checking it are two lines: a scan/freeze refusal means the copy itself worked
      if (SOURCE_CHECK_CODES.has(/** @type {any} */ (prep).code)) stepStart('check');
      refuse(prep.stop, 'refused', BOX.inputs);
      return;
    }
    // F460 (src/lastrow.js): every sheet file is asked "Is the last row a total?", before any model call. A start nobody can answer (`deps.recordedLastRows`, a scheduled one) never asks: it does what the run its
    // schedule came from recorded, and counts the row when that run recorded nothing. A Revise / Start over keeps the earlier draft's answer for the same label and the same file.
    if (RUBRIC_FILES) {
      const sheets = lastRowSheets({ inputs: INPUTS, manifest: prep.manifest, tree: prep.tree });
      for (const [i, sheet] of sheets.entries()) {
        /** @type {'yes'|'no'|null} */
        let answered = deps.recordedLastRows !== undefined ? deps.recordedLastRows[sheet.label] ?? null
          : typeof deps.carryFrom === 'string' && /^s[a-z0-9]+$/.test(deps.carryFrom) ? carriedLastRow(join(sessionsRoot, deps.carryFrom, 'source-seed', 'source.json'), sheet.label, sheet.sha256) : null;
        if (answered === null && deps.recordedLastRows === undefined) {
          const a = await ask({ kind: 'answer', source: 'total-row', index: i + 1, total: sheets.length, question: lastRowQuestion(sheet.found), sheet: sheet.label });
          if (a === null) return;
          answered = yesNoOf(a) === 'yes' ? 'yes' : 'no';
        }
        if (answered === null) continue;
        const done = await settleLastRow({ tree: prep.tree, manifestPath: /** @type {string} */ (prep.manifestPath), label: sheet.label, found: sheet.found, answer: answered });
        if (!done.ok) { refuse(done.error, 'refused', BOX.inputs); return; }
        prep.manifest = done.manifest;
      }
    }
    // the ONE state file of this job, beside source.json (the run finds it at the same `into`); drafting only keeps and reads check results in it (hamr 2026-11-24)
    checkStore = createCarryStore({ workdir: prep.tree, stateFile: runStateFile(dirname(prep.manifestPath)), emit: () => {}, resume: true });
    stepStart('check');

    // ONE Destination (hamr 2026-11-22): its home is the record `source.json` (`prep.manifestPath`). A source that recorded none at prepare (a relative Destination on a non-repo code job) gets the card's value written once here;
    // from then on `setDestination` is the only writer (record first, atomic), nothing copies it back onto the card: every later reader reads the record (`destinationNow`), the served state overlays it (`recordedDestination`), and the fence is built from it (`fenceFromRecord`).
    const MANIFEST_PATH = /** @type {string} */ (prep.manifestPath);
    if (card.checkType !== 'rubric' && readManifestDestination(MANIFEST_PATH) === null && String(card.destination ?? '').trim() !== '') {
      try { await setManifestDestination(MANIFEST_PATH, card.destination); } catch (e) { refuse(refusalWords('draft-refused', 'record-destination', { message: /** @type {Error} */ (e).message })); return; }
    }
    const scopeOfDestination = (/** @type {string} */ d) => d.split(/[,\n]/).map((x) => x.trim()).filter(Boolean);
    const destinationNow = () => readManifestDestination(MANIFEST_PATH) ?? card.destination;
    const fenceFromRecord = () => scopeOfDestination(destinationNow());
    const setDestination = async (/** @type {string} */ value) => {
      await setManifestDestination(MANIFEST_PATH, value);
      return readManifestDestination(MANIFEST_PATH) ?? value;
    };

    const IS_REPO_SOURCE = prep.manifest.kind === 'repo';
    let LANG = RUBRIC_FILES ? RUBRIC_LANG : 'none-detected';
    /** @type {any} */
    let langResult = null;
    if (IS_REPO_SOURCE) {
      langResult = detectLanguage(prep.tree);
      if (langResult.kind === 'language-unsupported') {
        refuse(`${langResult.refusal.detail}`, 'refused', BOX.inputs);
        return;
      }
      LANG = langResult.kind === 'resolved' ? langResult.lang : (langResult.kind === 'ambiguous' ? langResult.candidates[0] : 'none-detected');

      // ── the install gap, WAITED FOR, never a dead end (build item 1,
      // mirroring F182's fix in `src/interviewrun.js`) ── the tree this
      // session works from (`prep.tree`) is the job's own WORKTREE (P6 item 1:
      // a detached checkout of the person's current commit, inside their
      // repo), so a JS/TS repo's tree never carries `node_modules` until
      // someone installs there. Refusing outright here was ITSELF the F182
      // class of bug one layer up. For an npm lock file bareloop
      // runs `npm ci --ignore-scripts` itself first (P6 item 3, below); any other
      // gap (or a failed install) waits on the person: this re-checks the SAME
      // worktree on demand, via the "Check again" button (`checkDeps()`, below),
      // instead of ending the session.
      let depsGap = missingDependencies(prep.tree, prep.manifest.sourceSubdir ?? '');
      // P6 item 3: a committed npm lock file -> bareloop runs `npm ci --ignore-scripts` itself, $0, before
      // any model call. Any failure (or another lock file) falls through to the wait below, unchanged.
      /** @type {string|null} */
      let installFailed = null;
      if (depsGap && depsGap.lockFile && NPM_CI_LOCKS.includes(depsGap.lockFile)) {
        stepStart('install', 'Installing packages (npm ci)…');
        stepLabel('install', 'installing packages');
        state.progressLabel = 'installing packages';
        const ci = await (deps.npmCiFn ?? runNpmCi)(depsGap.dir, {});
        if (ci.ok) {
          depsGap = missingDependencies(prep.tree, prep.manifest.sourceSubdir ?? '');
          if (!depsGap) {
            stepDetail('install', 'Installed packages (npm ci).');
            stepDone('install');
            stepStart('check');
          } else installFailed = refusalWords('install-needed', 'still-missing-after-install', {});
        } else installFailed = ci.reason;
      }
      if (depsGap) {
        state.phase = 'install-needed';
        stepLabel('install', STEP_LABELS.install); // the person is the one installing now
        stepStart('install', refusalWords('install-needed', 'ask', { failed: installFailed ? redactSecrets(installFailed) : null, tree: prep.tree, command: depsGap.command }));
        for (;;) {
          state.pendingAsk = { kind: 'install-needed', tree: prep.tree, command: depsGap.command, reason: depsGap.reason };
          // eslint-disable-next-line no-await-in-loop
          await waitForDepsCheck();
          state.pendingAsk = null;
          depsGap = missingDependencies(prep.tree, prep.manifest.sourceSubdir ?? '');
          if (!depsGap) break;
          stepDetail('install', refusalWords('install-needed', 'still-missing', { reason: depsGap.reason, tree: prep.tree, command: depsGap.command }));
        }
        stepDone('install');
        stepStart('check');
        state.phase = 'drafting';
      }
    }
    if (!IS_REPO_SOURCE && !RUBRIC_FILES) {
      refuse(nonRepoSourceMessage(prep.manifest.kind), 'refused', BOX.inputs);
      return;
    }

    /**
     * The signing half — shared by the drafted path and the same-job path: write the resolved spec, check it,
     * run signing gates 1–3 (gate 4 only for a rubric), and land in `prepared`. `seedRef` null = the gates resolve
     * the seed themselves.
     * @param {any} spec @param {string|null} seedRef
     */
    const finish = async (spec, seedRef, hasBuiltCheck = /** @type {boolean|null} */ (null)) => {
      if (abandoned) return;
      // R7 (piece 9): a schedule picked on the card is part of the job the person signs, so the FIRST run's hash already covers it. By hand adds nothing (the key stays absent).
      if (deps.schedule) {
        spec.trigger = deps.schedule;
        if (isTicketTrigger(deps.schedule)) {
          const look = ticketLookOf(spec, deps.schedule);
          if (!look.ok) { refuse(look.say); return; }
        }
      }
      const specFile = join(outDir, 'resolved-spec.json');
      writeFileSync(specFile, `${JSON.stringify(spec, null, 2)}\n`);
      state.resolvedSpecPath = specFile;

      const jv = validateJob(spec, { shellCapUsd: spec.budgetUsd });
      if (!jv.ok) {
        refuse(`spec-invalid: ${jv.reds.map((r) => r.code).join(', ')}`);
        return;
      }

      // An operator-written COMMAND close (an imported job's) has no declaration to ground: `prepareSigning` refuses it
      // by design ("its stages are signed as written"). Its gate here is the byte signature of every close script —
      // checked now, and again by the engine at run start and before every close run — and the hash the person signs
      // is the spec's own, exactly as `bareloop run <bundle>` signs the bundle's. Nothing about the close is judged.
      if (!spec.closeDecl) {
        const bytes = checkCloseByteSignature(spec, outDir);
        if (!bytes.ok) {
          refuse(refusalWords('draft-refused', 'close-bytes', { stages: bytes.reds.map((r) => r.stage).join(', ') }));
          return;
        }
        const hash = jobSpecHash(spec);
        writeFileSync(join(outDir, 'signing.json'), `${JSON.stringify({
          ok: true, specHash: hash, note: 'command close — signed as written; close script bytes verified', gates: { closeBytes: { ok: true } },
        }, null, 2)}\n`);
        state.specHash = hash;
        writeFileSync(join(outDir, 'card.json'), `${JSON.stringify(cardFileFields(card), null, 2)}\n`);
        state.phase = 'prepared';
        stepStart('hash', `spec hash ${hash}`);
        stepDone();
        return;
      }

      // the end check: a rubric close with no real check never reaches the signing gates (R10, hamr 2026-11-10)
      // the check block says it (block.hasBuiltCheck(), carried out of drafting): a rubric run needs at least one built check
      const noCheck = hasBuiltCheck === false ? signingStopText({ reds: [], noCheck: true, spend: { knownUsd: state.draftSpentUsd, spendComplete: state.draftSpendComplete } }) : null;
      if (noCheck) {
        refuse(noCheck);
        return;
      }
      state.phase = 'signing-gates';
      // a code close runs the repo's own check once on the seed inside these gates (minutes on a big repo): say so, in code's own words, as this step's `>` line when it starts (hamr 2026-11-21, session smwqsiwgokb3s)
      const runsRepoCheck = (Array.isArray(spec.closeDecl?.stages) ? spec.closeDecl.stages : []).some((/** @type {any} */ st) => st?.kind === 'command-exit' || st?.kind === 'count-not-worse');
      stepStart('gates', runsRepoCheck ? SEED_CHECK_LINE : 'gates 1–3 cost $0');
      const signing = await prepareSigningFn({
        spec, workdir: prep.tree, seedRef: seedRef, timeoutMs, onTick: gatesTick, checkStore, signal: abortChecks.signal,
        shellCapUsd: spec.budgetUsd,
      });
      const signingFile = join(outDir, 'signing.json');
      writeFileSync(signingFile, `${JSON.stringify(signing, null, 2)}\n`);
      if (!signing.ok) {
        // plain words for the person (src/authorreadout.js, the one owner the CLI prints too); the full reds go into
        // the drafting log on the failed step, so the cause survives the session
        const runningNo = state.steps.findLastIndex((/** @type {any} */ x) => x.status === 'running');
        appendDraftLog(outDir, {
          kind: 'step-reds', no: runningNo === -1 ? state.steps.length - 1 : runningNo, stop: 'signing-gates-failed',
          reds: redsRecord(signing.reds ?? [], { signing: true }), at: new Date().toISOString(),
        });
        refuse(signingStopText({
          reds: signing.reds ?? [], refusal: signing.refusal, noCheck: hasBuiltCheck === false,
          spend: { knownUsd: state.draftSpentUsd, spendComplete: state.draftSpendComplete },
        }));
        return;
      }
      state.specHash = signing.specHash;
      // P5 item 3 — the form text, VERBATIM, beside the resolved spec: what "Start from this" prefills from.
      // Written at sign-prepare (the session reached `prepared`), only by sessions created from now on.
      writeFileSync(join(outDir, 'card.json'), `${JSON.stringify(cardFileFields(card), null, 2)}\n`);
      state.phase = 'prepared';
      stepStart('hash', `spec hash ${signing.specHash}`);
      stepDone();
    };
    // REUSE WORKFLOW: the route hands in a COPY of the origin's signed spec with only the four open boxes set (see
    // `buildReuseSpec`). No scout, no draft, no confirm turn: $0 of drafting. The signing gates still run against THIS
    // session's fresh copy of the source (gates 1-3 are $0; a rubric's gate 4 is the only spend). The jobSpecHash is
    // NEW (the caps and fence are in it); the workflowKey must be the origin's — a spec that drifted past the open
    // fields is refused, never signed. The person's click on Sign & run is the signature, as for any job.
    const MODEL = modelChoice.name;
    if (deps.reuse) {
      state.phase = 'drafting';
      stepStart('reuse', 'drafting skipped ($0)');
      const reused = JSON.parse(JSON.stringify(deps.reuse.spec));
      if (workflowKey(reused) !== deps.reuse.workflowKey) {
        refuse(refusalWords('draft-refused', 'reused-spec', {}));
        return;
      }
      // S4: a sheet stage is graded at the seed against the fingerprint this session records beside its own copy of the input; a draft records it inside the author loop, which a Reuse skips (src/sheetrun.js `recordSheetShas`)
      if (sheetRolesOf(reused.closeDecl).length > 0) {
        const rec = await recordSheetShas({ into: dirname(prep.tree), closeDecl: reused.closeDecl });
        if (!rec.ok) { refuse(rec.error); return; }
      }
      // the fence is built from the record too: a relative Destination is the repo job's fence (an absolute one is a plain-files drop-off, never in the spec)
      const recorded = readManifestDestination(MANIFEST_PATH);
      if (reused.verdictType !== 'soft-green' && recorded !== null && !isAbsoluteDestination(recorded.trim())) reused.writeScope = scopeOfDestination(recorded);
      await finish(reused, null);
      return;
    }

    const { provider } = buildRunnerProviders({
      providerName: modelChoice.provider, apiKey, model: MODEL, baseUrl: modelChoice.baseUrl, legacyMaxTokens: modelChoice.legacyMaxTokens,
    });
    // REVIEW THE CODE (docs/product/ITEM33-BUILD.md "Addendum 2026-11-20 (b)", item 1): the CROSSROADS of a Deterministic repo job, ONE function for both doors (src/reviewpick.js `chooseRoad`), and the WRITER of the signed
    // source. The drafter is asked ONE binary question: change the code, or review it? Change = the D flow below, untouched. Review = the rubric road (soft-green, the text close) over the repo: `road.source` is signed into
    // `closeDecl.source` by `authorCloseForJob`. A test that replaces the model boundary (`deps.generate`) asks nothing unless it brings `deps.reviewPick`; failure is OPEN (the D flow).
    const road = await chooseRoad({
      verdictType, isRepoSource: IS_REPO_SOURCE, jobLines,
      pick: deps.reviewPick !== undefined ? deps.reviewPick : (deps.generate ? null : makePick({
        provider, ceilingUsd: card.capUsd, onCall, ...(draftPrice?.rates ? { rates: draftPrice.rates } : {}),
        ...(Object.keys(thinkingCallOptions(provider, draftThinking)).length ? { callOptions: thinkingCallOptions(provider, draftThinking) } : {}),
      })),
    });
    if (abandoned) return;
    if (typeof road.refusal === 'string') { refuse(road.refusal); return; } // Part 2: a range/branch token the job cannot use, plain words, before any run spend
    if (road.review && rangeRepo !== null) { // a review branch needs `main` (a change job's branch does not): known only now
      const late = await draftRefusal({ repo: rangeRepo, jobLines, review: true });
      if (late !== null) { refuse(late); return; }
    }
    if (road.answer !== null) appendDraftLog(outDir, { kind: REVIEW_CALL_LABEL, no: Math.max(0, state.steps.length - 1), answer: road.answer, ...(road.reason ? { reason: redactSecrets(road.reason) } : {}), at: new Date().toISOString() });
    if (road.review) { verdictType = road.verdictType; LANG = road.lang; RUBRIC_FILES = road.rubricFiles; }
    jobTypeNow = jobTypeLineOf(verdictType, road.review ? 'repo' : null);

    // "Did you mean branch: X?" (src/refguess.js, hamr 2026-11-23): code compares the job's words with the repo's real branches (and, on a review, `A..B` words whose ends resolve) and asks ONE yes/no question; Yes writes the typed
    // token onto that job line, which the one token reader then reads like a typed one. $0, no model. Asked once per draft, after the road is known (a change job's `range:` is refused, so it gets no range question).
    if (rangeRepo !== null) {
      const guess = await refGuess({ repo: rangeRepo, jobLines, review: road.review });
      if (guess !== null) {
        const a = await ask({ kind: 'answer', source: 'ref-point', index: 1, total: 1, question: refGuessQuestion(guess), line: guess.line });
        if (a === null) return;
        const said = yesNoOf(a);
        appendDraftLog(outDir, { kind: 'ref-point', no: Math.max(0, state.steps.length - 1), guess: redactSecrets(refGuessToken(guess)), answer: said, at: new Date().toISOString() });
        if (said === 'yes') {
          const line = jobLines.find((l) => l.n === guess.line);
          if (line) {
            line.text = `${line.text} ${refGuessToken(guess)}`;
            // the page's Job box follows state.card.jobText (syncJobBoxFromSession), as after a ~ answer (syncJobLines): box and plan card read the same line
            state.card = { ...state.card, jobText: jobBoxText(jobLines) };
            card = { ...card, jobText: state.card.jobText };
          }
          if (road.review) {
            const late = await draftRefusal({ repo: rangeRepo, jobLines, review: true });
            if (late !== null) { refuse(late); return; }
          }
        }
      }
    }

    // a rubric job writes only inside the tree's own `output/` (a review's report is written by code); its Destination is a drop-off folder
    // (proven above, per run), never a fence
    let writeScope = RUBRIC_FILES ? [...RUBRIC_FENCE] : fenceFromRecord();
    /** @type {any} the confirm turn (below) fills `goal` in once accepted —
     * declared loosely rather than typed field-by-field, since this object's
     * own shape is a `job-v1` draft `validateJob` itself is the real
     * authority on, not a second hand-typed interface here. */
    const draft = {
      schema: 'job-v1',
      job: card.jobName,
      description: `${card.jobName} — authored through the bareloop panel (${verdictType}, ${LANG})`,
      // P7: the person's own words, signed beside the model's goal sentence
      jobLines: signedJobLines(jobLines),
      inputs: INPUTS,
      provider: modelChoice.provider,
      ...(modelChoice.baseUrl ? { baseUrl: modelChoice.baseUrl } : {}),
      // a job always carries its own model (P8: there is no provider default to omit it against)
      model: modelChoice.name,
      // the "Thinking on" tick is signed ONLY when ticked (unticked writes no field: the hash stays what it would have been)
      ...(card.thinking === true && draftThinkingPlan?.support !== false ? { thinking: true } : {}),
      budgetUsd: card.capUsd,
      ...(typeof card.maxWallMs === 'number' ? { maxWallMs: card.maxWallMs } : {}),
      writeScope,
      escalation: { mode: 'decision-ready' },
    };
    const draftReds = validateJob(draft, { shellCapUsd: draft.budgetUsd }).reds
      .filter((r) => ![...AUTHORED_SPEC_FIELDS, ...CONFIRM_AUTHORED_FIELDS, ...PLAIN_FOLDER_DEFERRED_FIELDS]
        .some((f) => String(r.path) === f || String(r.path).startsWith(`${f}.`)));
    if (draftReds.length) {
      refuse(refusalWords('draft-refused', 'spec-invalid', { reds: draftReds.map((r) => `${r.code} at ${r.path}`).join('; ') }));
      return;
    }

    /** @type {Record<string, string>} */
    const answers = { 1: renderJobLines(jobLines) };
    const required = RUBRIC_FILES ? [1] : requiredAnswersFor(verdictType);
    for (const n of required) {
      if (!answers[n]) { refuse(refusalWords('draft-refused', 'answer-missing', { verdictType, count: required.length, key: n })); return; }
    }

    // TEST SEAMS (see the constructor's own note): a test overrides
    // `generate`/`confirmGenerate` directly (bypassing this real, constructed
    // `provider` for the model boundary) and/or `scout` (bypassing the real
    // paid scout) so it can drive the REAL confirm turn/ask()/hash
    // machinery below with a deterministic fake, never a live provider call.
    // no NEW model call starts after an abandon; a call already in flight books its usage via onCall and is discarded
    const noCallAfterAbandon = (fn) => (...a) => { if (abandoned) throw new Error('abandoned — no new model call'); return fn(...a); };
    const generate = noCallAfterAbandon(deps.generate ?? makeLoopGenerate(provider, { rates: draftPrice?.rates ?? null, draftThinking }));
    const confirmGenerate = noCallAfterAbandon(deps.confirmGenerate ?? makeLoopGenerate(provider, { system: confirmSystemFor(RUBRIC_FILES ? RUBRIC_LANG : ''), rates: draftPrice?.rates ?? null, draftThinking }));
    // R10 (fwd am16): the check-suggestion call's own model boundary (SUGGEST_SYSTEM, the drafter's thinking); a test that replaces the model boundary never reaches it unless it brings `deps.pickGenerate`
    const pickGenerate = deps.pickGenerate !== undefined ? deps.pickGenerate : (deps.generate ? null : noCallAfterAbandon(makeLoopGenerate(provider, { system: SUGGEST_SYSTEM, rates: draftPrice?.rates ?? null, draftThinking })));
    // the one check list's call has its own model boundary (LEDGER_SYSTEM, the drafter's thinking); like the others, a test that replaces the model boundary never reaches it unless it brings `deps.ledgerGenerate`
    // the repo job's pointing call: its own model boundary (FENCE_POINT_SYSTEM), the drafter's thinking (off); a test that replaces the model boundary never reaches it unless it brings `deps.fenceGenerate`
    const fenceGenerate = deps.fenceGenerate !== undefined ? deps.fenceGenerate : (deps.generate ? null : noCallAfterAbandon(makeLoopGenerate(provider, { system: FENCE_POINT_SYSTEM, rates: draftPrice?.rates ?? null, draftThinking })));
    const ledgerGenerate = deps.ledgerGenerate !== undefined ? deps.ledgerGenerate : (deps.generate ? null : noCallAfterAbandon(makeLoopGenerate(provider, { system: LEDGER_SYSTEM, rates: draftPrice?.rates ?? null, draftThinking })));
    // the row-edit turn (the drafter's reply of a rubric job, src/rowedit.js) has its own model boundary; a test that replaces `generate` need not bring one
    const editGenerate = deps.editGenerate !== undefined ? deps.editGenerate : (deps.generate ? null : noCallAfterAbandon(makeLoopGenerate(provider, { system: ROW_EDIT_SYSTEM, rates: draftPrice?.rates ?? null, draftThinking })));

    // R7b (3), hamr's option A: the drafting AI POINTS when a job line's file to change lies outside Destination; code checks the claim (src/destpoint.js) and asks ONE typed
    // yes/no question through the same `ask` as the fit check's "go on". "yes" sets the fence (below) AND this session's card Destination (the page re-fills its box from it);
    // "no" goes on unchanged. The fence and the draft are updated before the composer sees them, so the signed spec carries the answer. The caller's own card object is never mutated. A repo job only; failure is OPEN.
    /** the committed tree and the job lines the pointing call named a file for: the Destination check after the scout reads both (null tree = no check) @type {readonly string[]|null} */
    let destTree = null;
    /** @type {number[]} */
    let destNamed = [];
    if (!RUBRIC_FILES && isRepoLike) {
      const destFn = deps.destFn !== undefined ? deps.destFn : (deps.generate ? null : runDestPoint);
      const tracked = destFn ? repoTrackedFiles(prep.tree) : null;
      if (destFn && tracked !== null) {
        destTree = tracked;
        const pointed = await destFn({
          jobLines, files: tracked, destination: destinationNow(), provider, ceilingUsd: card.capUsd, onCall, ...(draftPrice?.rates ? { rates: draftPrice.rates } : {}),
          ...(Object.keys(thinkingCallOptions(provider, draftThinking)).length ? { callOptions: thinkingCallOptions(provider, draftThinking) } : {}),
        });
        if (abandoned) return;
        destNamed = Array.isArray(pointed.named) ? pointed.named : (pointed.point ? [pointed.point.line] : []);
        appendDraftLog(outDir, { kind: 'dest-point', no: Math.max(0, state.steps.length - 1), state: pointed.state, ...(pointed.point ? { line: pointed.point.line, file: redactSecrets(pointed.point.file), folder: redactSecrets(pointed.point.folder) } : {}), ...(pointed.reason ? { reason: redactSecrets(pointed.reason) } : {}), at: new Date().toISOString() });
        if (pointed.state === 'point' && pointed.point) {
          const question = destQuestionText(pointed.point, destinationNow());
          let said = null;
          let typedDest = '';
          while (said === null) {
            const a = await ask({ kind: 'answer', source: 'dest-point', index: 1, total: 1, question, line: pointed.point.line, folder: pointed.point.folder, current: destinationNow() });
            if (a === null) return;
            // a typed Destination (the question box's own words, already checked at $0 by `send`) is taken as typed; buttons and old words say yes or no
            if (takeChoice() === 'path') { said = 'typed'; typedDest = String(a).trim(); break; }
            said = yesNoOf(a);
            if (said === null) say('bot', refusalWords('answer', 'yes-or-no', {}));
          }
          const newDest = said === 'typed' ? typedDest : pointed.point.folder;
          appendDraftLog(outDir, { kind: 'dest-answer', no: Math.max(0, state.steps.length - 1), answer: said, from: redactSecrets(destinationNow()), to: redactSecrets(newDest), at: new Date().toISOString() });
          if (said === 'yes' || said === 'typed') {
            await setDestination(newDest);
            writeScope = fenceFromRecord();
            draft.writeScope = writeScope;
            say('bot', `Destination is now ${newDest}. Drafting.`);
          } else say('bot', 'Destination stays as it is. Drafting.');
        }
      }
    }

    // P7 item 5 (fwdloop am24/25): the last drafting try, after two failed ones, may ask. Each question comes through the same
    // ask path as every other (the chat box + Send); the answer is REQUIRED (a blank one asks again, there is no skip) and is
    // added WORD FOR WORD as a `~` rule on the job line it names — never rewritten. The lines are mutated in place, so the
    // signed `jobLines`, the answers text and the plan card all read the same words.
    /** the job text as the draft shows and signs it: the signed lines, the card's box, the answers text and one message (the check list's rebuilt lines, or the lines a try-3 answer added) */
    const syncJobLines = (/** @type {any[]} */ lines, /** @type {string|null} */ say = null, /** @type {any} */ confirmed = null) => {
      // ONE owner: the session's own lines take the rebuilt ones in place, so the plan cards (`planMessage(..., jobLines)`) and the signed rows read the same words
      if (lines !== jobLines) jobLines.splice(0, jobLines.length, ...lines);
      draft.jobLines = signedJobLines(lines);
      // the card's job box holds the rules as they now are (an answer replaced the rule it was asked about), so a Revise reopens the boxes with them; `card` is what card.json stores
      state.card = { ...state.card, jobText: jobBoxText(lines) };
      card = { ...card, jobText: state.card.jobText };
      answers[1] = renderJobLines(lines);
      if (say !== null) state.messages.push({ ...planMsg({ ...(confirmed ?? {}), ...(pickedSoFar.length ? { picked: [...pickedSoFar] } : {}) }, lines), text: say });
    };
    /** the answers message of a check-list ask, drawn once the list has rebuilt the lines @type {{say: string, confirmed: any}|null} */
    let pendingSay = null;
    const answerQuestions = async (/** @type {{questions: {line: number, question: string, rule?: number, source?: string, ask?: string, reading?: string, ruleText?: string, check?: Record<string, any>}[], dropped: {reason: string, raw: any}[], confirmed: any}} */ o) => {
      if (o.dropped.length) appendDraftLog(outDir, { kind: 'questions-dropped', no: Math.max(0, state.steps.length - 1), dropped: o.dropped, at: new Date().toISOString() });
      const total = o.questions.length;
      /** @type {{line: number, rule: number}[]} */
      const left = [];
      /** R10: the picks the person made (fwd am16): the check agreed to, or their own words with no check @type {{line: number, rule: number, check: Record<string, any>|null, added?: string, own?: boolean}[]} */
      const picks = [];
      /** the choices the check block applies (src/blockasks.js) @type {{key: string, choice: string, text?: string}[]} */
      const choices = [];
      for (let k = 0; k < total; k += 1) {
        const q = o.questions[k];
        let text = '';
        /** the button the person used for this question (src/questionbox.js); null only for the drafter's own typed question: a typed choice decides, never the words */
        let via = null;
        for (;;) {
          // a try-3 question (the drafter's own) says what its answer does: it REPLACES the rule it names, or ADDS a new one (Addendum 2026-11-14 (c) piece 5); a look question has its own words
          const asked = q.source === 'look' ? null : jobLines.find((l) => l.n === q.line);
          const replaces = asked && Number.isInteger(q.rule) ? asked.rules[/** @type {number} */ (q.rule) - 1] : undefined;
          const a = await ask({ kind: 'answer', source: typeof q.source === 'string' ? q.source : 'try-3', index: k + 1, total, question: q.question, line: q.line, ...(q.source === 'look' ? { ask: q.ask, rule: q.rule, offers: offersOf(q), agreeWords: q.ask === 'check' && q.check ? plainWords(/** @type {any} */ (q.check)) : typeof q.reading === 'string' ? q.reading : undefined } : {}), ...(typeof replaces === 'string' ? { replaces } : {}), ...(q.source !== 'look' && /** @type {any} */ (q).new === true ? { adds: true } : {}) });
          if (a === null) return null;
          via = takeChoice();
          // one `~` line is one line: the person's own words, newlines folded to spaces, nothing else touched
          text = String(a).replace(/\s*\n\s*/g, ' ').trim();
          if (text) break;
          say('bot', refusalWords('draft-answer', 'no-skip', {}));
        }
        // a code-forced look question about a `~` rule is answered by a BUTTON (hamr 2026-11-15; `send` refuses words with no choice): `agree` writes the code's reading (a reading ask) or the proposed check (a check ask)
        // as the rule, `drop` leaves the rule Not checked. Only a READING question also takes the person's own correction (`rule`, the box's words), which REPLACES the asked rule. The choice decides, never the words.
        const agrees = via === 'agree';
        const dropsIt = via === 'drop';
        const corrects = via === 'rule' && q.source === 'look' && q.ask === 'reading';
        // a column TIE (S1): the picker's choice, `text` = the column's name; the block rewrites the rule with it
        const picksColumn = via === 'column' && q.source === 'look' && q.ask === 'reading' && Array.isArray(/** @type {any} */ (q).columns);
        if (q.source === 'look' && q.ask === 'reading' && typeof q.reading === 'string' && agrees) text = q.reading;
        if (q.source === 'look' && typeof (/** @type {any} */ (q)).key === 'string' && (agrees || dropsIt || corrects || picksColumn)) choices.push({ key: /** @type {any} */ (q).key, choice: dropsIt ? 'drop' : picksColumn ? 'column' : corrects ? 'rule' : 'agree', ...(corrects || picksColumn ? { text } : {}) });
        // R10 (fwd am16): a check-pick ask. `agree` REPLACES the asked rule with the proposal's plain words and picks the check; "drop it" leaves the rule Not checked
        const isPick = q.source === 'look' && q.ask === 'check' && Number.isInteger(q.rule);
        if (isPick && dropsIt) { left.push({ line: q.line, rule: /** @type {number} */ (q.rule) }); appendDraftLog(outDir, { kind: 'check-pick', no: Math.max(0, state.steps.length - 1), line: q.line, rule: q.rule, ruleText: redactSecrets(String(q.ruleText ?? '')), proposed: q.reading ?? null, how: 'drop it', at: new Date().toISOString() }); continue; }
        if (isPick) {
          const agreed = q.ask === 'check' && q.check && agrees;
          if (agreed) text = plainWords(/** @type {any} */ (q.check));
          if (agreed) pickedSoFar.push({ line: q.line, text: plainWords(/** @type {any} */ (q.check)) });
          picks.push({ line: q.line, rule: /** @type {number} */ (q.rule), check: agreed ? /** @type {any} */ (q.check) : null, ...(agreed ? {} : { own: true }) });
          appendDraftLog(outDir, { kind: 'check-pick', no: Math.max(0, state.steps.length - 1), line: q.line, rule: q.rule, ruleText: redactSecrets(String(q.ruleText ?? '')), proposed: q.reading ?? null, how: agreed ? 'agree' : 'own words', ...(agreed ? { picked: q.check } : {}), added: redactSecrets(text), at: new Date().toISOString() });
        }
        // one rule in, one rule out (hamr 2026-11-14): an answer about a rule of the check list REPLACES that rule, and the list is the one owner (the caller rebuilds the job text from it: `onJobLines`).
        // Only an answer that is not about a list row (a model's own try-3 question) is still added word for word as a new `~` rule on its line.
        // A try-3 question (the drafter's own) names the rule it is about (the answer REPLACES it, one in one out) or says `new` (the answer is added); the draft log counts each under its own kind
        const line = jobLines.find((l) => l.n === q.line);
        if (q.source !== 'look' && line) {
          const old = Number.isInteger(q.rule) ? line.rules[/** @type {number} */ (q.rule) - 1] : undefined;
          if (typeof old === 'string') line.rules[/** @type {number} */ (q.rule) - 1] = text; else line.rules.push(text);
          line.rule = line.rules.join('; ');
          appendDraftLog(outDir, { kind: 'try3-question', no: Math.max(0, state.steps.length - 1), line: q.line, ...(typeof old === 'string' ? { rule: q.rule, ruleText: redactSecrets(old) } : { new: true }), how: typeof old === 'string' ? 'replaced' : 'added', question: redactSecrets(q.question), answer: redactSecrets(text), at: new Date().toISOString() });
        }
      }
      const said = left.length === total ? 'Noted: those stay Not checked. Drafting.' : 'Your answers are in on those job lines. Drafting again.';
      // a check-list ask (every question carries a list key): the list has not yet replaced the asked rules, so the message waits for the rebuilt lines (`onJobLines`) and is drawn from them
      if (o.questions.every((q) => typeof (/** @type {any} */ (q)).key === 'string')) pendingSay = { say: said, confirmed: o.confirmed };
      else syncJobLines(jobLines, said, o.confirmed);
      return { jobLines, answers, left, picks, choices };
    };

    // 2026-11-14 (b): the note question's own call (src/noteask.js), same provider, model and thinking-off as the destination call; a test that replaces the model boundary never reaches it unless it brings `deps.noteFn`
    const noteFn = deps.noteFn !== undefined ? deps.noteFn : (deps.generate ? null : (/** @type {any} */ o) => runNoteAsk({
      ...o, provider, ...(draftPrice?.rates ? { rates: draftPrice.rates } : {}),
      ...(Object.keys(thinkingCallOptions(provider, draftThinking)).length ? { callOptions: thinkingCallOptions(provider, draftThinking) } : {}),
    }));

    // The Destination check (hamr 2026-11-22), a Change code job's, run by `authorCloseForJob` right after the scout and by CODE alone (no model call): a job where no line names a file needs a Destination that
    // holds some of the code or tests the scout found. Not held: ONE closed question (approve the scout's folders, or type a folder), two wrong answers and the draft stops in plain words.
    // No tree, no scout paths (none, or none in the tree), or every line naming a file (that is the file check above): nothing is asked and drafting goes on.
    const destCheck = !RUBRIC_FILES && isRepoLike && destTree !== null && jobTypeNow === `${JOB_TYPE_LABEL}: ${CHANGE_JOB_TYPE}`
      ? async (/** @type {{facts: any}} */ { facts }) => {
        const tree = /** @type {readonly string[]} */ (destTree);
        const entries = scoutCodePaths(facts, tree);
        // the file check above owns every job that names a file; this one is for a job where no line does (a line like "make the tests pass" is not a change to a file)
        const unnamed = destNamed.length === 0 ? jobLines[0] : undefined;
        if (entries.length === 0 || unnamed === undefined || destinationHoldsCode(destinationNow(), entries, tree)) return null;
        const holds = (/** @type {string} */ d) => !destinationIsRoot(d) && destinationHoldsCode(d, entries, tree);
        const proposal = entries.join(', ');
        const no = Math.max(0, state.steps.length - 1);
        const from = destinationNow();
        let wrong = 0;
        for (;;) {
          const a = await ask({ kind: 'answer', source: 'dest-point', closed: true, index: 1, total: 1, question: destFenceQuestion({ destination: destinationNow(), entries }), line: unnamed.n, folder: proposal, current: destinationNow() });
          if (a === null) return { abandoned: true };
          const via = takeChoice();
          const typed = via === 'path' ? String(a).trim() : null;
          if (typed === null && yesNoOf(a) === 'yes') {
            appendDraftLog(outDir, { kind: 'dest-fence', no, state: 'asked', line: unnamed.n, entries, answer: 'yes', from: redactSecrets(from), to: redactSecrets(proposal), at: new Date().toISOString() });
            await setDestination(proposal);
            writeScope = fenceFromRecord();
            draft.writeScope = writeScope;
            say('bot', `Destination is now ${proposal}. Drafting.`);
            return { writeScope };
          }
          if (typed !== null && holds(typed)) {
            appendDraftLog(outDir, { kind: 'dest-fence', no, state: 'asked', line: unnamed.n, entries, answer: 'typed', from: redactSecrets(from), to: redactSecrets(typed), at: new Date().toISOString() });
            await setDestination(typed);
            writeScope = fenceFromRecord();
            draft.writeScope = writeScope;
            say('bot', `Destination is now ${typed}. Drafting.`);
            return { writeScope };
          }
          wrong += 1;
          appendDraftLog(outDir, { kind: 'dest-fence', no, state: 'wrong', line: unnamed.n, entries, answer: typed === null ? 'other' : 'typed', to: redactSecrets(typed ?? String(a)), at: new Date().toISOString() });
          const shown = typed ?? String(a).trim();
          const why = typed !== null && destinationIsRoot(typed) ? refusalWords('dest-fence-wrong', 'root', {}) : refusalWords('dest-fence-wrong', 'holds-none', { shown, proposal });
          if (wrong >= 2) return { stop: refusalWords('dest-fence-wrong', 'stop', { destination: redactSecrets(destinationNow().trim().replace(/\s*\n\s*/g, ', ')), proposal }) };
          say('bot', refusalWords('dest-fence-wrong', 'reask', { why: redactSecrets(why), proposal }));
        }
      }
      : null;

    state.phase = 'drafting';
    // no early "drafting" line: the real author phase (PHASE_STEP) starts it, carrying draftDetail (see onPhase)
    // build item 4 — the DISPLAY id (card.model, e.g. "deepseek-flash"), not
    // the internal resolved tier model string (MODEL) or the raw provider
    // name — the same id the Model field's own dropdown showed.
    const authored = await authorCloseForJob({
      answers, verdictType, repoPath: prep.tree, lang: LANG,
      questions: questionsFor(verdictType),
      jobLines, inputs: INPUTS, source: road.review ? road.source : 'files',
      writeScope, provider, generate, ...(destCheck ? { destCheck } : {}),
      ceilingUsd: card.capUsd,
      rates: draftPrice?.rates ?? null,
      draftThinking,
      onPhase, onCall,
      carriedSheetDropped, carriedShapeDropped, ask, answerQuestions, confirmGenerate, isRepo: !RUBRIC_FILES, langResult, pickGenerate, ledgerGenerate, fenceGenerate, noteFn, onJobLines: (/** @type {any[]} */ lines) => { const p = pendingSay; pendingSay = null; syncJobLines(lines, p ? p.say : null, p ? p.confirmed : null); }, editGenerate, carriedPicks, carriedChoices,
      onChoices: (/** @type {any[]} */ rec) => { try { writeRecordPart(join(outDir, RECORD_FILE), { rowChoices: rec }); } catch { /* a convenience: a disk fault only means the next draft starts without them */ } },
      // R10: this draft's record (the picks it kept and the ones just answered) goes to its own folder for the next draft to carry; each kept pick is logged as such
      onPicks: (/** @type {{entries: any[], kept: {line: number, rule: number, entry: any}[]}} */ o) => {
        try { writeRecordPart(join(outDir, RECORD_FILE), { picks: o.entries }); } catch { /* the record is a convenience: a disk fault only means the next draft asks again */ }
        for (const k of o.kept) {
          if (k.entry.check) pickedSoFar.push({ line: k.line, text: `${plainWords(/** @type {any} */ (k.entry.check))} \u00B7 ${KEPT_WORDS}` });
          appendDraftLog(outDir, { kind: 'check-pick', no: Math.max(0, state.steps.length - 1), line: k.line, rule: k.rule, ruleText: redactSecrets(String(k.entry.ruleText ?? '')), how: KEPT_WORDS, ...(k.entry.check ? { picked: k.entry.check } : {}), ...(k.entry.left ? { left: true } : {}), ...(k.entry.own ? { own: true } : {}), at: new Date().toISOString() });
        }
      },
      ...(deps.scout ? { scout: deps.scout } : {}),
      // PART 1c: a test that replaces the model boundary (`generate`) must not reach the real paid look; `deps.lookFn` brings its own
      ...(deps.lookFn !== undefined ? { lookFn: deps.lookFn } : (deps.generate ? { lookFn: null } : {})),
      ...(authorFnOverride ? { authorFn: authorFnOverride } : {}),
      // R5 (piece 2): a Tickets job's drafter is told about the ticket filter and may propose one (the person signs it)
      authorOpts: { closeCtx: { checkStore, reuse: () => {}, signal: abortChecks.signal }, ...(deps.flow?.flowType === 'tickets' ? { ticket: true } : {}) },
    });

    if (!authored.ok) {
      // ITEM 6 (P7): every drafting stop says WHY in plain words (the reds travel into the drafting log beside it) — the bare
      // "Stopped: provider-red" of live session smv2bzdqmp0f8 carried a code and no reason.
      const stopReds = authored.reds ?? [];
      if (stopReds.length) {
        const no = state.steps.findLastIndex((/** @type {any} */ x) => x.status === 'running');
        appendDraftLog(outDir, { kind: 'step-reds', no: no === -1 ? state.steps.length - 1 : no, stop: authored.stop ?? 'authoring-failed', reds: redsRecord(stopReds), at: new Date().toISOString() });
      }
      refuse(draftStopText({
        stop: String(authored.stop ?? 'authoring-failed'), reds: stopReds, refusal: authored.refusal,
        spend: { knownUsd: state.draftSpentUsd, spendComplete: state.draftSpendComplete },
        wholeJob: RUBRIC_FILES,
      }), authored.stop === 'confirm-abandoned' ? 'abandoned' : 'refused');
      return;
    }

    if (RUBRIC_FILES) draft.goal = redactSecrets(rubricGoal({ jobLines, files: Array.isArray(prep.manifest.inputs) ? prep.manifest.inputs : [], confirmedGoal: authored.confirmed?.goal ?? null, closeDecl: authored.closeDecl }));
    else if (authored.confirmed?.goal) draft.goal = redactSecrets(String(authored.confirmed.goal));
    // piece 8: the card's Flow type and MCP pick are signed by CODE, after the draft (the agent cannot carry them: `assembleSpec` refuses a draft that does). A plain card adds nothing.
    const spec = signFlow(assembleSpec(draft, { ...authored, verdictType: /** @type {string} */ (authored.verdictType) }), deps.flow?.flowType ?? 'plain', deps.flow?.pick ?? null, authored.authoring?.ticketFilter);
    // PART 1a (run mv5bk400): the card AFTER drafting is built from the signed close itself (cardOfClose), never from what the confirm turn planned.
    // a repo job that signs the one list gets the same card: its rows, never what the confirm turn planned (Addendum 2026-11-15 (d))
    if (RUBRIC_FILES || carriesOneList(spec.closeDecl)) {
      const rec = cardOfClose({ closeDecl: spec.closeDecl, jobLines, ledger: readDraftLedger(outDir) });
      // the checks this draft ended with, each marked who added it (`agent` or `you`): the Audit's Draft group shows them (a log line, not a second record of the plan)
      appendDraftLog(outDir, { kind: 'draft-checks', no: Math.max(0, state.steps.length - 1), checks: rec.checkItems.filter((/** @type {any} */ c) => c.by === 'agent' || c.by === 'you').map((/** @type {any} */ c) => ({ line: c.fromLine[0], text: redactSecrets(String(c.text)), by: c.by })), at: new Date().toISOString() });
      // F-b (hamr 2026-11-13): a suggestion code could not build is not on the card; it is one plain sentence in the Audit's draft lines
      appendDraftLog(outDir, { kind: 'draft-notbuilt', no: Math.max(0, state.steps.length - 1), rows: (Array.isArray(authored.notBuilt) ? authored.notBuilt : []).map((/** @type {any} */ x) => ({ line: x.line, text: redactSecrets(String(x.text)) })), at: new Date().toISOString() });
      // R10: the checks the person picked, for the plan card's "You picked" rows (the check rows and the Not checked rows come from the signed close itself)
      const picked = Array.isArray(authored.picked) ? authored.picked : [];
      state.finalPlan = { goal: String(draft.goal ?? ''), checkItems: rec.checkItems, picked, notChecked: rec.notChecked, notCheckedBy: rec.notCheckedBy, protections: authored.confirmed?.protections ?? [], signedFacts: signedFactNames(spec.closeDecl), ...(spec.ticketFilter ? { ticketFilter: spec.ticketFilter } : {}) };
    }
    await finish(spec, authored.seedRef, authored.hasBuiltCheck ?? null);
    if (state.phase === 'prepared') finalCtx = { spec, seedRef: authored.seedRef, tree: prep.tree, repo: !RUBRIC_FILES, block: RUBRIC_FILES ? (authored.block ?? null) : null };
    if (state.finalPlan && state.phase === 'prepared') {
      // The confirm turn's plan bubble (and a try-3 "answers are in" one) is the DRAFTER's wording of the checks, written before
      // any close existed. Once the close is signed-ready its card is the only plan the person sees: the earlier ones are
      // dropped, so drafter prose can never sit above (and be read instead of) the code's sentences (run mv5e1ktb).
      state.messages = state.messages.filter((/** @type {any} */ m) => m.kind !== 'plan');
      state.messages.push({
        ...finalPlanMessage(),
        text: 'These are the checks the signed close will run, and what it will not check. Sign & run to accept them, or Revise to edit the boxes and draft again.',
      });
    }
  }

  /** the signed-ready card as a chat message; a repo job's agent rows can be Dropped on it (the person shapes the spec they sign: `dropStage`) */
  const finalPlanMessage = () => {
    const drafted = draftedLine(outDir);
    return { ...finalPlanCard(), readout: draftReadout(), ...(drafted ? { drafted } : {}) };
  };
  /** the draft readout of the signed-ready plan (hamr 2026-11-15): text + head indexes, display only, built from the signed spec in `finalCtx`, the draft log and this session's own figures; one function, so Drop never carries a stale or a second one */
  const draftReadout = () => {
    const steps = readDraftSteps(outDir);
    const text = buildReadout({
      spec: finalCtx?.spec, name: String(finalCtx?.spec?.job ?? card.jobName), modelId: String(card.model), rounds: steps.reduce((n, x) => n + x.calls.length, 0),
      costUsd: state.draftSpentUsd, spendComplete: state.draftSpendComplete, specHash: state.specHash, source: cardSource(card), destination: recordedDestination(state),
      humans: steps.flatMap((x) => x.humans), ledger: readDraftLedger(outDir),
    });
    return { text, heads: readoutHeadIndexes(text) };
  };
  /** S4: the sheet rows the person has dropped, waiting under Suggested (Add); only a sheet job's final card has any */
  const sheetSuggested = () => (finalCtx?.block ? finalCtx.block.suggestedView().filter((/** @type {any} */ x) => /^L\d+\.(sheet|shape)\./.test(x.key)) : []);
  const sheetEditable = () => finalCtx?.block != null && (finalCtx.block.shapeDrops.rules.size > 0 || finalCtx.block.rows.some((/** @type {any} */ r) => ((r.kind === 'sheet' || r.kind === 'shape') && r.by === 'agent') || r.can?.how === 'shape'));
  const finalPlanCard = () => planMsg({ checkItems: state.finalPlan.checkItems, checks: state.finalPlan.checkItems.map((/** @type {any} */ c) => c.text), notChecked: state.finalPlan.notChecked, notCheckedBy: state.finalPlan.notCheckedBy, protections: state.finalPlan.protections, signedFacts: state.finalPlan.signedFacts, picked: state.finalPlan.picked, ticketFilter: state.finalPlan.ticketFilter, questions: [], ...(finalCtx?.repo ? { editable: true } : sheetEditable() ? { editable: true, suggested: sheetSuggested(), restorable: finalCtx?.block?.droppedRulesView() ?? [] } : {}) }, jobLines);
  /** @type {{spec: any, seedRef: string|null, tree: string, repo: boolean, block?: import('../checkblock.js').CheckBlock|null}|null} the spec the final card shows and the seed it was gated against */
  let finalCtx = null;
  let dropping = false;

  // fire-and-forget — the caller (src/panel/server.js) never awaits this; it
  // polls `state` instead. A crash anywhere in `run()` is caught here so it
  // can never take the panel server process down with it.
  run().catch((e) => {
    refuse(refusalWords('drafting-stop', 'internal-error', { message: /** @type {Error} */ (e)?.message ?? String(e) }), 'error');
  });

  /**
   * The plain words a final-card Drop or Add that the signing gates refused is told in (one owner for a repo stage Drop and a sheet row's): a validator red in its own plain sentence (`tryRefusedText`, the words the draft's own refusals use), a signing red as the signing stop tells it.
   * @param {any} jv the job validator's answer @param {any} signing the signing gates' answer, or null when the validator already refused @param {string} verb "Dropping that check" / "Adding that check back"
   */
  const gatesRefusal = (jv, signing, verb) => {
    /** @type {any} */
    const uncovered = signing === null ? jv.reds.find((/** @type {any} */ r) => r.code === 'job-line-uncovered' && Number.isInteger(r.line)) : undefined;
    const why = uncovered
      ? refusalWords('final-edit', 'line-uncovered', { verb, line: uncovered.line })
      : signing === null
        ? tryRefusedText({ reds: jv.reds.map((/** @type {any} */ r) => ({ ...r, detail: String(r.detail ?? '') })) })
        : signingStopText({ reds: signing.reds ?? [], refusal: signing.refusal, noCheck: false, spend: { knownUsd: state.draftSpentUsd, spendComplete: state.draftSpendComplete } });
    return { ok: /** @type {const} */ (false), refused: /** @type {const} */ ('gates'), error: uncovered ? why : refusalWords('drafting-stop', 'verb-refused', { verb, why }) };
  };

  /**
   * Drop or Add on a sheet or shape job's FINAL card (S4; shape jobs, clause 4: the same row edit on an `[agent]` field row, its Drop kept for a Revise in `shapeDropped`). Until clause 5 signs a shape part the gates below refuse a shape plan and the edit is undone:
   *  the live check block of the draft does the row edit (`rowChoice`, the one owner), the line's stage, the signed list, `refused` and `picks` are read back from it, and the $0 signing gates run again on a COPY of
   * the spec; the hash is the gates' new one. A refusal changes nothing (the row edit is undone). No model seam is called. The person's Drop is kept for a Revise in the picks record (`sheetDropped`).
   * @param {unknown} op @param {unknown} key @returns {Promise<{ok: true}|{ok: false, error: string, refused: string}>}
   */
  const sheetFinalEdit = async (op, key) => {
    const block = finalCtx?.block;
    if (state.phase !== 'prepared' || finalCtx === null || !state.finalPlan || finalCtx.repo || !block || (block.shapeDrops.rules.size === 0 && !block.rows.some((/** @type {any} */ r) => r.kind === 'sheet' || r.kind === 'shape' || r.can?.how === 'shape')) || dropping) return { ok: false, refused: 'no-plan', error: refusalWords('final-edit', 'no-plan', {}) };
    if (!isRowChoice(op)) return { ok: false, refused: 'bad-choice', error: refusalWords('job-card', 'not-a-choice', {}) };
    dropping = true;
    try {
      const k = String(key ?? '');
      const edit = block.rowChoice(k, op);
      if (!edit.ok) return { ok: false, refused: 'bad-row', error: edit.why };
      const spec = structuredClone(finalCtx.spec);
      const view = block.closeView();
      spec.closeDecl.stages = [...spec.closeDecl.stages.filter((/** @type {any} */ st) => !/^line-\d+$/.test(String(st?.name))), ...view.stages];
      spec.closeDecl.list = view.list;
      const refused = block.refusedView(jobLines, view.stages);
      if (refused.length) spec.closeDecl.refused = refused; else delete spec.closeDecl.refused;
      if (view.picks.length) spec.closeDecl.picks = structuredClone(view.picks); else delete spec.closeDecl.picks;
      const jv = validateJob(spec, { shellCapUsd: spec.budgetUsd });
      const signing = jv.ok ? await prepareSigningFn({ spec, workdir: finalCtx.tree, seedRef: finalCtx.seedRef, timeoutMs, onTick: gatesTick, checkStore, signal: abortChecks.signal, shellCapUsd: spec.budgetUsd }) : null;
      if (signing === null || !signing.ok) {
        block.rowChoice(k, op === 'drop' ? 'add' : 'drop');
        return gatesRefusal(jv, signing, op === 'drop' ? 'Dropping that check' : 'Adding that check back');
      }
      writeFileSync(join(outDir, 'resolved-spec.json'), `${JSON.stringify(spec, null, 2)}\n`);
      writeFileSync(join(outDir, 'signing.json'), `${JSON.stringify(signing, null, 2)}\n`);
      state.specHash = signing.specHash;
      finalCtx = { ...finalCtx, spec };
      const rec = cardOfClose({ closeDecl: spec.closeDecl, jobLines, ledger: readDraftLedger(outDir) });
      state.finalPlan = { ...state.finalPlan, checkItems: rec.checkItems, notChecked: rec.notChecked, notCheckedBy: rec.notCheckedBy };
      const at = state.messages.findLastIndex((/** @type {any} */ m) => m.kind === 'plan');
      const msg = { ...finalPlanMessage(), text: 'These are the checks the signed close will run, and what it will not check. Sign & run to accept them, or Revise to edit the boxes and draft again.' };
      if (at === -1) state.messages.push(msg); else state.messages[at] = msg;
      appendDraftLog(outDir, { kind: 'row-edit', no: Math.max(0, state.steps.length - 1), op, key: redactSecrets(k), at: new Date().toISOString() });
      // a Revise keeps a Drop of the very same check: the block's record of the dropped sheet checks (typed fields, not ids)
      try { writeRecordPart(join(outDir, RECORD_FILE), { sheetDropped: block.sheetDroppedRecord(), shapeDropped: block.shapeDroppedRecord() }); } catch { /* a convenience: a disk fault only means the next draft starts without it */ }
      return { ok: true };
    } finally { dropping = false; }
  };

  const api = {
    id,
    state,
    /** @param {string} text @param {unknown} [choice] the button used in the question box (`agree`, `drop`, `rule`); absent = the words reading (the CLI's way, old pages) */
    send: (text, choice) => {
      if (!state.pendingAsk) return { ok: false, error: refusalWords('session', 'nothing-asked', {}) };
      if (state.pendingAsk.kind === 'menu') return { ok: false, error: refusalWords('session', 'use-sign-run', {}) };
      if (state.pendingAsk.kind === 'install-needed') return { ok: false, error: refusalWords('session', 'install-first', {}) };
      // a check question (a look's reading, a proposed check) is answered by its button only (hamr 2026-11-15): typed words with no choice are refused and the question stays open
      if (choice === undefined && state.pendingAsk.kind === 'answer' && state.pendingAsk.source === 'look') return { ok: false, refused: 'bad-choice', error: CHOICE_SAYS.bad };
      if (choice !== undefined) {
        // hamr 2026-11-12 (fwd am29/am31): the question box posts a typed choice. A refusal leaves the question open: nothing said, nothing logged, nothing resolved.
        const no = refuseChoice(state.pendingAsk, choice, text);
        if (no !== null) return { ok: false, refused: 'bad-choice', error: no };
        const r = resolveChoice(choice, text);
        if ('error' in r) return { ok: false, refused: 'blank-answer', error: r.error };
        // a typed Destination goes through the SAME $0 check the card's Destination does, before it is taken; a refusal keeps the question open with that check's own words
        if (choice === 'path') {
          const problem = startDestinationProblem({ inputs: card.inputs, destination: r.value, checkType: card.checkType });
          if (problem !== null) return { ok: false, refused: 'bad-destination', error: problem };
        }
        say('you', r.shown);
        answer(r.value, /** @type {string} */ (choice));
        return { ok: true };
      }
      say('you', text);
      answer(text);
      return { ok: true };
    },
    /** The Abandon button (hamr's ruling 2026-10-05): ends a LIVE, unsigned session. Spend already booked stays booked
     * (`draftSpentUsd`/`cost` are never touched); the phase freezes at 'abandoned' (a TERMINAL phase, so the
     * one-at-a-time lock releases); a parked ask or install wait is released so the run unwinds. */
    abandon: () => {
      if (['refused', 'abandoned', 'error', 'signed', 'signing-failed'].includes(state.phase)) return { ok: false, error: refusalWords('session', 'not-live', {}) };
      abandoned = true;
      abortChecks.abort();
      phaseValue = 'abandoned';
      dropWorktree();
      state.error = refusalWords('session', 'abandoned', {});
      state.pendingAsk = null;
      closeOpenMsg();
      if (resolvePending) { const r = resolvePending; resolvePending = null; r(null); }
      if (resolveDepsCheck) { const r = resolveDepsCheck; resolveDepsCheck = null; r(); }
      return { ok: true };
    },
    /** the [Check again] button — re-runs the SAME `missingDependencies`
     * check on the SAME copy, never a second install of its own. */
    checkDeps: () => {
      if (state.phase !== 'install-needed' || !resolveDepsCheck) return { ok: false, error: refusalWords('session', 'no-install-wait', {}) };
      const r = resolveDepsCheck;
      resolveDepsCheck = null;
      r();
      return { ok: true };
    },
    /**
     * Drop or Add on the confirm card (hamr 2026-11-13, N-2): an instant row edit through the live check block. $0: no model call, no new draft. The block reconciles the whole list; a refusal is plain
     * words and changes nothing. On success the plan bubble is drawn again from the rows and the person's choices are kept for a Revise.
     * @param {unknown} op @param {unknown} key @returns {{ok: true}|{ok: false, error: string, refused?: string}}
     */
    rowEdit: (op, key) => {
      if (!state.pendingAsk || state.pendingAsk.kind !== 'menu' || planEdit === null) return { ok: false, refused: 'no-plan', error: refusalWords('final-edit', 'no-plan', {}) };
      if (!isRowChoice(op)) return { ok: false, refused: 'bad-choice', error: refusalWords('job-card', 'not-a-choice', {}) };
      const r = planEdit(op, String(key ?? ''));
      if (!r.ok) return { ok: false, refused: 'bad-row', error: String(r.why) };
      const at = state.messages.findLastIndex((/** @type {any} */ m) => m.kind === 'plan');
      const msg = planMsg({ ...r.plan, ...(pickedSoFar.length ? { picked: [...pickedSoFar] } : {}) }, jobLines);
      if (at === -1) state.messages.push(msg); else state.messages[at] = msg;
      state.pendingAsk = { ...state.pendingAsk, plan: r.plan };
      if (Array.isArray(r.choices)) { try { writeRecordPart(join(outDir, RECORD_FILE), { rowChoices: r.choices }); } catch { /* a convenience */ } }
      appendDraftLog(outDir, { kind: 'row-edit', no: Math.max(0, state.steps.length - 1), op, key: redactSecrets(String(key)), at: new Date().toISOString() });
      return { ok: true };
    },
    /**
     * Drop on a repo `! [agent]` stage row of the FINAL card (hamr 2026-11-15, spec 2 pick b): the person shaping the spec they are about to sign. The stage and its list row leave a COPY of the spec; the $0 signing gates (the validator and the seed read)
     * run again on it and the hash is recomputed before the card is drawn again. A gate that refuses (a line left with no check, no work stage red at the seed) refuses the Drop in plain words and nothing changes. Add: a repo has no Suggested rows, so there is none.
     * @param {unknown} key @returns {Promise<{ok: true}|{ok: false, error: string, refused: string}>}
     */
    dropStage: async (key) => {
      if (state.phase !== 'prepared' || finalCtx === null || !state.finalPlan || !finalCtx.repo || dropping) return { ok: false, refused: 'no-plan', error: refusalWords('final-edit', 'no-plan-drop', {}) };
      const name = stageNameOfKey(key);
      const rowOk = name !== '' && Array.isArray(finalCtx.spec.closeDecl?.list) && finalCtx.spec.closeDecl.list.some((/** @type {any} */ r) => r && r.key === key && r.kind === 'stage' && r.state === 'built');
      if (!rowOk) return { ok: false, refused: 'bad-row', error: refusalWords('final-edit', 'only-agent', {}) };
      dropping = true;
      try {
        const droppedLine = Number(finalCtx.spec.closeDecl.list.find((/** @type {any} */ r) => r && r.key === key)?.line ?? 1);
        const spec = structuredClone(finalCtx.spec);
        spec.closeDecl.stages = spec.closeDecl.stages.filter((/** @type {any} */ st) => st.name !== name);
        spec.closeDecl.list = spec.closeDecl.list.filter((/** @type {any} */ r) => r.key !== key);
        const jv = validateJob(spec, { shellCapUsd: spec.budgetUsd });
        const signing = jv.ok ? await prepareSigningFn({ spec, workdir: finalCtx.tree, seedRef: finalCtx.seedRef, timeoutMs, onTick: gatesTick, checkStore, signal: abortChecks.signal, shellCapUsd: spec.budgetUsd }) : null;
        if (signing === null || !signing.ok) return gatesRefusal(jv, signing, 'Dropping that check');
        writeFileSync(join(outDir, 'resolved-spec.json'), `${JSON.stringify(spec, null, 2)}\n`);
        writeFileSync(join(outDir, 'signing.json'), `${JSON.stringify(signing, null, 2)}\n`);
        state.specHash = signing.specHash;
        finalCtx = { ...finalCtx, spec };
        const rec = cardOfClose({ closeDecl: spec.closeDecl, jobLines, ledger: readDraftLedger(outDir) });
        state.finalPlan = { ...state.finalPlan, checkItems: rec.checkItems, notChecked: rec.notChecked, notCheckedBy: rec.notCheckedBy };
        const at = state.messages.findLastIndex((/** @type {any} */ m) => m.kind === 'plan');
        const msg = { ...finalPlanMessage(), text: 'These are the checks the signed close will run, and what it will not check. Sign & run to accept them, or Revise to edit the boxes and draft again.' };
        if (at === -1) state.messages.push(msg); else state.messages[at] = msg;
        appendDraftLog(outDir, { kind: 'row-edit', no: Math.max(0, state.steps.length - 1), op: 'drop', key: redactSecrets(String(key)), at: new Date().toISOString() });
        // the same record a rubric Drop writes (the check block's own `choiceEntries`): a Revise keeps this Drop, code still judging it (never the last check on a line)
        try {
          const entry = choiceEntries(jobLines.map((/** @type {any} */ l) => ({ n: l.n, text: l.text })), [{ line: droppedLine, key: String(key), choice: 'drop' }]);
          const had = readRowChoices(join(outDir, RECORD_FILE)) ?? [];
          writeRecordPart(join(outDir, RECORD_FILE), { rowChoices: [...had.filter((/** @type {any} */ c) => !entry.some((e) => e.lineWords === c.lineWords && e.occurrence === c.occurrence && e.tail === c.tail)), ...entry] });
        } catch { /* a convenience: a disk fault only means the next draft starts without it */ }
        return { ok: true };
      } finally { dropping = false; }
    },
    /**
     * Drop or Add on the FINAL card (prepared): a repo job's `! [agent]` stage row is Dropped through `dropStage`; a sheet job's `[agent]` row is Dropped or Added through the live check block (`sheetFinalEdit`). $0 either way, no model call.
     * @param {unknown} op @param {unknown} key @returns {Promise<{ok: true}|{ok: false, error: string, refused?: string}>}
     */
    finalEdit: (op, key) => (finalCtx?.repo
      ? (op === 'drop' ? api.dropStage(key) : Promise.resolve({ ok: false, refused: 'no-plan', error: refusalWords('final-edit', 'no-plan', {}) }))
      : sheetFinalEdit(op, key)),
    /** click 1 — the confirm pick. Never signs on its own. */
    signPrepare: () => {
      // the final card (prepared) has no menu left: the plan is already confirmed, so this click has nothing to confirm and the page moves on to the signing click (it never signs here)
      if (state.phase === 'prepared' && !state.pendingAsk) return { ok: true };
      if (!state.pendingAsk || state.pendingAsk.kind !== 'menu') return { ok: false, error: refusalWords('session', 'plan-not-ready', {}) };
      answer('confirm');
      return { ok: true };
    },
  };
  return api;
}
