// PANEL-BUILD.md P1 — the read-only panel server. `node:http` ONLY (no new
// dependency — the one-production-dependency bar already spends its one slot
// on bare-agent, LIBRARY_CONVENTIONS.md). Layering law (PANEL-BUILD.md §2):
// this file is one more CALLER of the same `src/` library functions
// `src/cli.js` calls — `src/replayio.js`'s read side and `src/runlist.js`'s
// run list — never a re-implementation of either.
//
// READ-ONLY, BY CONSTRUCTION: GET/HEAD only (anything else -> 405) EXCEPT the two
// human-click-guarded route families in their own modules (`/api/author/*`,
// `/api/settings/*` — P3/P4a); no endpoint here runs a job, spends money, signs, or
// returns a key/.env value. Nothing
// here imports `src/providers.js` or touches `process.env` for a secret —
// grepped before writing this file, and the same discipline is kept here.
//
// PATH SAFETY: a URL may name a runid ONLY (validated against
// `RUNID_RE` below); the server looks that runid up in the run list and
// reads ONLY the path stored there for that row. A URL segment is NEVER
// joined into a filesystem path directly — the one exception is the fixed,
// whitelisted `/` route, which always serves this same directory's own
// `index.html`, never a URL-derived filename.
//
// Bound to 127.0.0.1 ONLY (PANEL-BUILD.md P1's own port-4700 note). A taken
// port fails LOUDLY (prints the port, exits non-zero) — this module never
// silently tries another port (hamr's rule, restated across this codebase
// for every cap/threshold: a shell never widens what it was asked to do).

import { itemPath } from '../repocite.js';
import { createServer } from 'node:http';
import {
  readFileSync, existsSync, readdirSync, lstatSync, realpathSync, statSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  dirname, join, basename, relative,
} from 'node:path';
import { fileURLToPath } from 'node:url';
import { readRunList, readNeedsRemovals, DIED_MTIME_MS, runIsAlive, atMs, newestFirst, runNumbers, runNameOf, legOf } from '../runlist.js';
import { checkExportable } from '../runexport.js';
import { relEscapes } from '../movefile.js';
import { sourceNearSpine, signedSpecForRun } from '../runfiles.js';
import { readManifestDestination } from '../source.js';
import { webFetchState } from '../source.js';
import { lastRowAnswers } from '../lastrow.js';
import { isWebUrl } from '../pagefetch.js';
import { jobTypeLine, sourceOf } from '../sourcedefaults.js';
import { rangeTokens } from '../rangereview.js';
import { draftingPartFor, sessionDirForRow, readDraftSteps, readDraftLedger, mmss, stepped } from '../draftspend.js';
import { isAgree } from '../pagemap.js';
import { readingOfQuestion, refusalWords, pageWordsJson, stageQuestionsByName, catchUpWords, dateTimeWords, jobScheduleWords, lowerFirst, scheduleCardFill, scheduledWords, acceptRefusalSentence, sectionThisRunWords, skippedWords, startedAuditWords, startedWords, triesTailWords, SCHEDULE_WORDS, withResume, panelMoney2, actionWords } from '../refusalwords.js';
import { redactSecrets } from '../validate.js';
import { newCardChoices } from '../schedulechoices.js';
import {
  replayOne, parseJsonl, resolveSiblings, isSidecarByName,
} from '../replayio.js';
import { summarizeForAllLine, auditWindowsOf, replayRun, duration } from '../replay.js';
import { stampMs, legsOf, latestJobStart, firstJobStart, readSpine, spineMemo, dropSpinesExcept, legsWallMs, stopFilePath, capKindOf, currentLegView, finalCloseOf, endOf, END_WORDS, endKindOfWords } from '../legs.js';
import { chainSpend } from '../ledger.js';
import { runBehaviour, writesBlocked } from '../behaviour.js';
import { SPEND_RECORD_TYPES, ACCOUNTED_ROUND_TYPES, floorsFromRecords, spendRoundsIn } from '../ledger.js';
import { jobSpecHash, workflowKey, flowTypeOf, FLOW_TYPE_LABELS } from '../job.js';
import { attachMemos, learningsHanded, attachLearnings } from './handed.js';
import { confirmProtections } from '../authorflow.js';
import { createScheduleDoor } from './schedules.js';
import { buildJobGrid } from './jobgrid.js';
import { TICKET_LOOK_MS } from '../triggertickets.js';
import { createStarter } from './schedulestart.js';
import { createScheduler } from './scheduler.js';
import { doorWaiting, heldScheduled, doorRefusal } from '../reviewdoor.js';
import { changedInputs } from '../changedinput.js';
import { createAuthorRoutes, mintToken, checkHostGuard } from './authorroutes.js';
import { createRunRoutes } from './runroutes.js';
import { clockOf, clockFnOf } from '../clockof.js';
import { createImportRoutes, readImports, bundleStatus, IMPORT_CHANGED_LINE } from './importroutes.js';
import { parseImportedRunId, safeSpinePath, spineStartedAt } from './importrun.js';
import { checkBundleDeps, resolveBundleSpec } from '../bundle.js';
import { checkCloseByteSignature } from '../close-integrity.js';
import { keysHome, keysForDoor } from '../keysfile.js';
import { rowsForHome, findRow, modelChoiceFor, tickedLines, endpointOf } from '../providerrows.js';
import { SHAPES } from '../providershapes.js';
import { resolveProvider } from '../providers.js';
import { readResume, checkpointAgeGate, CHECKPOINT_OUTCOMES } from '../reuse.js';
import { checkTimeoutWords } from '../kinds.js';
import {
  statusFor, partStatusFor, attemptStatusFor, GOAL_MET_LINE, doorViewOf, ACTOR_MARKER, DOOR_WORDS, isReusableGreen, STATUS, NOT_REACHED, scheduleSignFor,
} from './status.js';
import { thinkingJobText } from '../thinking.js';
import { ticketFilterWords } from '../ticketfilter.js';
import { filterUnsure } from '../ticketlabels.js';
import { sheetRowsOf, sheetFoundLine } from '../sheetrows.js';
import { shapePartOf, SHAPE_TRUTH_WORDS } from '../shaperows.js';
import { shapeResultModel } from '../shaperesult.js';
import { checksOf as readChecks, outputOf as readOutput, fileState, rubricStagesOf } from '../runread.js';
import { judgedFilesOf, stepFileRel, proseNotCheckedItems, carriesOneList, checksOfClose } from '../rubricstep.js';
import { lineRules } from '../jobline.js';
import { factPartOf, factSentence, ruleWords, moneyAs, quotedWords } from '../facts.js';
import { createSettingsRoutes } from './settingsroutes.js';
import { planFromSpec, auditChecksOf } from './jobplan.js';
import { sendJson } from './http.js';

const HERE = dirname(fileURLToPath(import.meta.url));

/** bareloop's own version, from its package.json (read once when the panel starts); 'unknown' if it cannot be read, never a guess
 * @param {string} [file] test seam: another package.json
 * @returns {string} */
export function packageVersion(file = join(HERE, '..', '..', 'package.json')) {
  try {
    const v = JSON.parse(readFileSync(file, 'utf8')).version;
    return typeof v === 'string' && v.length > 0 ? v : 'unknown';
  } catch { return 'unknown'; }
}

/**
 * `GET /api/whoami` body. `drafts` counts the person's drafting sessions that are not finished (the headless scheduled ones are not drafts).
 * @param {{ port: number, version?: string, startedAt?: string, packageJsonPath?: string, authorRoutes?: ReturnType<typeof createAuthorRoutes>, schedules?: ReturnType<typeof createScheduleDoor> }} opts
 */
function whoamiPayload(opts) {
  const drafts = opts.authorRoutes ? opts.authorRoutes.openDrafts() : 0;
  let schedules = 0;
  try { schedules = opts.schedules ? opts.schedules.scan().length : 0; } catch { schedules = 0; }
  return { app: 'bareloop', version: opts.version ?? packageVersion(opts.packageJsonPath), pid: process.pid, port: opts.port, drafts, schedules, ...(opts.startedAt ? { startedAt: opts.startedAt } : {}) };
}

/** Largest POST body the panel buffers (job cards are short prose); a bigger one is refused with 413. */
const MAX_BODY_BYTES = 1024 * 1024;

/**
 * A runid, as it appears in a URL path segment — never a raw filesystem
 * path. `~` is included so a backfill-disambiguated runid (F197:
 * `src/runlist.js`'s `backfillRuns`, e.g. `run~2` when two archived spines
 * derive the same filename-based runid) is a legal, reachable id, never a
 * 400.
 */
export const RUNID_RE = /^[A-Za-z0-9._~-]+$/;

/** Default bind port (PANEL-BUILD.md P1: checked free on the build machine, not guaranteed elsewhere — the server still fails loudly on collision, see {@link createPanelServer}). */
export const DEFAULT_PORT = 4700;

/**
 * `[✓]`/`[✗]`/`[■]`/`[▶]` — the ONLY vocabulary a result is ever rendered in
 * (auto-memory `ui-verdict-words.md`: never the words green/red/soft-green
 * anywhere in the page). `null` (no `job-end` reached — a killed-mid-run or
 * still-running spine) reads `▶` — the same "in progress / unresolved" glyph
 * P1's own four-glyph vocabulary reserves for that state; a genuinely still-
 * running attempt and an archived spine that never reached its own end are
 * the same fact from this read-only side: no verdict has been recorded yet.
 * @param {string|null} outcome
 * @returns {'✓'|'✗'|'■'|'▶'|'–'}
 */
export function glyphForOutcome(outcome) {
  return /** @type {'✓'|'✗'|'■'|'▶'|'–'} */ (statusFor({ outcome }).sign);
}

/**
 * Soft-green was admitted at commit 30df0f9 (2026-08-18) — before that,
 * `green` was the only admissible verdict type, so a run started before this
 * moment that carries no `verdictType` at all (pre-F117 spine) really was
 * deterministic; there was no other check type it could have been. Tighten-
 * only, named so a future change is a deliberate, visible edit (item 3,
 * 2026-09-25).
 */
export const SOFTGREEN_ADMITTED_ISO = '2026-08-18T00:00:00.000Z';

/**
 * `true` when `atIso` parses to a moment strictly before {@link
 * SOFTGREEN_ADMITTED_ISO}. An unparseable/missing `atIso` reads `false`
 * (never assumed old) — an unknown date is a genuinely unknown check type,
 * not a free pass to guess "old".
 * @param {string|null|undefined} atIso
 * @returns {boolean}
 */
function isPreSoftgreen(atIso) {
  const t = typeof atIso === 'string' ? Date.parse(atIso) : NaN;
  return Number.isFinite(t) && t < Date.parse(SOFTGREEN_ADMITTED_ISO);
}

/**
 * `deterministic` (green) / `rubric` (soft-green) / `unknown` (a class this
 * reader doesn't recognize) — the settled UI wording (PANEL-BUILD.md §6),
 * never the internal `green`/`soft-green` spelling. Item 3 (2026-09-25): a
 * spine with NO `verdictType` (pre-F117) is genuinely ambiguous UNLESS its
 * own run date (`atIso`, the job-start ts) predates {@link
 * SOFTGREEN_ADMITTED_ISO} — in that one case, `deterministic` was the only
 * check type that could have run, so it is reported as such (not fabricated:
 * derived from the frozen historical fact that soft-green did not exist
 * yet), paired with {@link checkTypeTitle}'s tooltip explaining the
 * derivation rather than presenting it as if it had been directly recorded.
 * `atIso` is optional so every existing single-arg caller/test keeps its
 * prior behavior (no date -> 'unknown', same as before this item).
 * @param {string|null} verdictType
 * @param {string|null} [atIso] the run's own job-start timestamp
 * @returns {'deterministic'|'rubric'|'unknown'}
 */
export function checkTypeLabel(verdictType, atIso) {
  if (verdictType === 'green') return 'deterministic';
  if (verdictType === 'soft-green') return 'rubric';
  if (isPreSoftgreen(atIso)) return 'deterministic';
  return 'unknown';
}

/**
 * The tooltip/title text for {@link checkTypeLabel}'s pre-softgreen-cutoff
 * branch — `null` for every other case (a real `verdictType` needs no
 * explanation; a genuinely unknown one has none to give).
 * @param {string|null} verdictType
 * @param {string|null} [atIso]
 * @returns {string|null}
 */
export function checkTypeTitle(verdictType, atIso) {
  if (verdictType === 'green' || verdictType === 'soft-green') return null;
  if (isPreSoftgreen(atIso)) return 'not recorded — deterministic was the only check type before 2026-08-18';
  return null;
}

// DIED (hamr's ruling B, 2026-09-25): a run with no `job-end` is `died` [?], never [✗], once nothing is
// running it — `runIsAlive` (src/runlist.js: the row's pid first, the spine-mtime rule DIED_MTIME_MS only
// for a row with no pid; the monthly limit reads the same rule); the constant is re-exported here for the panel's callers.
export { DIED_MTIME_MS };

/**
 * Plain-words description of ONE spine record, for the died "why" sentence's
 * "Last thing it did: …" clause. Built from the REAL record shapes this
 * codebase's own spines carry (grepped, and read directly off a real dead
 * archive — poc-sjisejl8 — while building this), never a guess: an
 * unrecognized `type` still gets an honest, literal fallback rather than a
 * silently wrong label.
 * @param {any} r
 * @returns {string}
 */
function describeLastRecord(r) {
  // the three-type test below is the LABEL idea (any model-call record, incl. the unpriced `worker-turn`), not ACCOUNTED_ROUND_TYPES or SPEND_RECORD_TYPES
  if (!r || typeof r !== 'object') return 'nothing (no record at all)';
  const type = typeof r.type === 'string' ? r.type : 'unknown';
  if (type === 'worker-round' || type === 'worker-turn' || type === 'judge-round') {
    if (typeof r.phase === 'string' && r.phase.startsWith('step:')) {
      const stepId = r.phase.slice('step:'.length);
      return typeof r.iteration === 'number' ? `step ${stepId} iteration ${r.iteration}` : `step ${stepId}`;
    }
    if (typeof r.phase === 'string' && r.phase.length > 0) return `a ${r.phase} model call`;
    return type === 'judge-round' ? 'a judge model call' : 'a model call';
  }
  /** @type {Record<string, (r: any) => string>} */
  const labels = {
    'job-start': () => 'starting the job',
    'scout-start': () => 'starting the scout',
    'scout-result': () => 'the scout finishing',
    'check-run': () => 'a check run',
    'output-judged': () => 'recording the file a check read',
    'rubric-evidence': () => 'recording the words a check read',
    'check-preflight': () => 'a preflight check',
    'check-menu': () => 'building the check menu',
    'step-start': (rec) => `starting step ${rec.step ?? '?'}`,
    'step-end': (rec) => `finishing step ${rec.step ?? '?'}`,
    'iteration-start': (rec) => `starting iteration ${rec.iteration ?? '?'}`,
    'exit-eval': (rec) => `an exit check${typeof rec.step === 'string' ? ` for step ${rec.step}` : ''}`,
    materials: () => 'gathering materials',
    'plan-validate': () => 'validating the plan',
    'plan-accepted': () => 'accepting the plan',
    'plan-executed': () => 'finishing the plan',
    'work-branch': () => 'preparing the work branch',
    'scope-menu': () => 'building the scope menu',
    'close-verdict': () => 'a close verdict',
    'close-precheck': () => 'a close precheck',
    'close-timing': () => 'timing the close',
    'primitive-smoke': () => 'a primitive smoke check',
    engagement: () => 'starting the engagement',
    'wall-clock': () => 'reading the wall clock',
    ladder: () => 'a strike-ladder check',
    'fix-loop': () => 'a fix-loop iteration',
    'transport-retry': () => 'a transport retry',
    'memory-cache': () => 'reading the memory cache',
    'run-start': () => 'starting the run',
    'run-end': () => 'ending the run',
    'outer-close': () => 'the outer close',
    'attempt-bounded': () => 'bounding the attempt',
    'middle-done': () => 'finishing a middle step',
    'resume-seed': () => 'seeding a resume',
    escalation: (rec) => `an escalation${typeof rec.category === 'string' ? ` (${rec.category})` : ''}`,
  };
  const label = labels[type];
  return label ? label(r) : `a ${type} record`;
}

/**
 * `YYYY-MM-DD HH:MM` (local time, 24h, zero-padded) — the ONE
 * timestamp-WITH-TIME format this page ever shows (a plain date elsewhere
 * stays `YYYY-MM-DD`, e.g. `row.at.slice(0,10)`, untouched — that's a
 * different, shorter field, not this helper's concern). Used instead of a
 * locale-dependent `toLocaleString()` spelling (F195: the died "why" line
 * read `9/9/2026, 11:49:40 AM`, inconsistent with every other date on the
 * page) so a future second timestamp-with-time spot routes through the same
 * one function rather than growing its own `toLocale*` call.
 * @param {string|number|Date} ts
 * @returns {string}
 */
export function formatTimestamp(ts) {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return 'an unknown time';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Died-run derivation: `died` (the mtime rule above), the plain-words
 * `why` sentence, the priced-rounds spend floor, and the first→last
 * record wall floor — all `null`/`false` when this run is NOT died (a real
 * `job-end` was reached, or the file is still fresh). Reads the spine's raw
 * records directly (never re-derives from `replayRun`'s own windowed
 * fields, which assume a `job-end` exists) — the ONE owner of this
 * derivation, used by every caller below (`/api/runs`, `/api/runs/:id`) so
 * the two never drift apart.
 * @param {import('../runlist.js').RunRow} row the run's listed row (its pid, else its spine's mtime, says whether it is still running)
 * @param {any[]} records raw parsed spine records (already read once by the caller)
 * @param {string|null} outcome `replayRun`'s own `summary.outcome`
 * @returns {{died: boolean, why: string|null, lastThing: string|null, spendFloorUsd: number|null, wallFloorMs: number|null}}
 */
function deriveDeath(row, records, outcome) {
  const notDied = {
    died: false, why: null, lastThing: null, spendFloorUsd: null, wallFloorMs: null,
  };
  if (outcome !== null && outcome !== undefined) return notDied; // a real job-end was reached
  // no job-end yet — the floor derivation is identical whether this turns
  // out to be a died run or one that is genuinely still running (build item
  // 6): computed here, once, before the died/still-running branch below.
  const floors = floorsFromRecords(records);
  if (runIsAlive(row)) return { ...notDied, ...floors }; // something is still running it — genuinely `running`, not died

  const withTs = records.filter((r) => r && typeof r === 'object' && typeof r.ts === 'string');
  const last = withTs.length ? withTs[withTs.length - 1] : null;
  const when = last ? formatTimestamp(last.ts) : 'an unknown time';
  const lastThing = `${describeLastRecord(last)} at ${when}`;
  const why = refusalWords('run-died', 'why', { lastThing });

  return {
    died: true, why, lastThing, ...floors,
  };
}

/**
 * P5 item 2 — may this run be resumed, and under which spec file? The ONE owner of
 * "would the engine accept `--resume` for this run" on the panel side: it asks the SAME
 * library readers the engine's own refusals come from (`readResume` with
 * `CHECKPOINT_OUTCOMES`, `checkpointAgeGate`), plus the two facts the panel needs to
 * spawn it (a signed spec file beside the run, whose hash is the one the run was signed
 * under). `ok:false` means the panel declines to offer a button the engine would refuse
 * by design; it carries a plain `why`.
 *
 * The spec file is the run's own `resolved-spec.json` or one of its
 * `resolved-spec-r<k>.json` siblings (a resume under raised caps writes one), picked by
 * HASH against the run's `job-start.specHash` — a run resumed under raised caps must be
 * resumed again under ITS caps, never the original's. No match = no resume offered.
 * @param {{ spine: string, job: string, pid?: number }} row
 * @param {any[]} records the run's raw spine records
 * @returns {{ok: true, specPath: string, spec: any, specHash: string, budgetUsd: number|null,
 *   maxWallMin: number|null, spentUsd: number|null, spendComplete: boolean,
 *   draftSpentUsd: number|null, draftSpendComplete: boolean|null, wallUsedMs: number|null}|{ok: false, why: string}}
 */
export function resumePlanFor(row, records) {
  if (runIsAlive(row)) return { ok: false, why: refusalWords('resume-plan', 'running', {}) };
  // P5-R: a resumed run is one file of several legs. What may be resumed again is the LATEST leg, under the spec
  // THAT leg ran with (its `job-start.specHash` — a leg resumed under raised caps carries the re-signed hash), so
  // resume #2 is offered under the latest signed caps, never the first leg's.
  const jobStart = latestJobStart(records);
  if (!jobStart) return { ok: false, why: refusalWords('resume-plan', 'no-start', {}) };
  const dead = readResume(records, { direct: true, resumableOutcomes: CHECKPOINT_OUTCOMES });
  if (!dead.started) return { ok: false, why: refusalWords('resume-plan', 'no-start', {}) };
  if (dead.greened) return { ok: false, why: refusalWords('resume-plan', 'greened', {}) };
  if (dead.ended) return { ok: false, why: refusalWords('resume-plan', 'ended', {}) };
  if (!dead.restart) return { ok: false, why: refusalWords('resume-plan', 'no-attempt', {}) };
  const age = checkpointAgeGate(records);
  if (!age.ok) return { ok: false, why: String(age.detail ?? refusalWords('resume-plan', 'expired', {})) };
  const near = sourceNearSpine(row.spine);
  if (!near.specPath) return { ok: false, why: refusalWords('resume-plan', 'no-spec', {}) };
  // P6 item 1: a worktree run resumes IN its worktree — a folder that is gone is a resume the engine would refuse
  const wt = worktreeOfRun(row, records);
  if (wt && !wt.exists) return { ok: false, why: refusalWords('resume-plan', 'worktree-gone', { folder: wt.folder }) };
  const dir = dirname(near.specPath);
  /** @type {string[]} */
  let names = [];
  try { names = readdirSync(dir).filter((n) => n === 'resolved-spec.json' || /^resolved-spec-r\d+\.json$/.test(n)); } catch { names = []; }
  for (const n of names) {
    let spec;
    try { spec = JSON.parse(readFileSync(join(dir, n), 'utf8')); } catch { continue; }
    if (!spec || typeof spec !== 'object') continue;
    const specHash = jobSpecHash(spec);
    if (specHash !== jobStart.specHash || spec.job !== dead.job) continue;
    const draft = typeof jobStart.draftSpentUsd === 'number' && jobStart.draftSpentUsd > 0 ? jobStart.draftSpentUsd : null;
    const spentKnown = typeof dead.spentUsd === 'number' && Number.isFinite(dead.spentUsd);
    return {
      ok: true,
      specPath: join(dir, n),
      spec,
      specHash,
      budgetUsd: typeof spec.budgetUsd === 'number' ? spec.budgetUsd : null,
      maxWallMin: typeof spec.maxWallMs === 'number' ? spec.maxWallMs / 60000 : null,
      spentUsd: spentKnown ? dead.spentUsd + (draft ?? 0) : null,
      spendComplete: spentKnown && dead.spendComplete !== false && (draft === null || jobStart.draftSpendComplete !== false),
      draftSpentUsd: draft,
      draftSpendComplete: draft === null ? null : jobStart.draftSpendComplete !== false,
      wallUsedMs: typeof dead.restart.priorWallMs === 'number' && Number.isFinite(dead.restart.priorWallMs) ? dead.restart.priorWallMs : null,
    };
  }
  return { ok: false, why: refusalWords('resume-plan', 'no-matching-spec', {}) };
}

/**
 * P5-R — the Audit tab's LEG DIVIDERS (hamr 2026-10-02: "clear audit mention resume"). One per resume, CODE-OWNED
 * fixed sentences (ui-verdict-words: never model text) built from how the previous leg ended (`after`) and what the
 * run had spent when it stopped:
 * `── stopped: money cap reached ($8.00) · resumed 2026-10-03 14:10 ──`.
 * `beforePart` is the index of the first part of the leg that picked up (the parts list length when that leg has not
 * started a part yet). Money is the chain's own spend at that leg's end on the ONE basis ({@link chainSpend}).
 * @param {any[]} spineRecords the run's raw records
 * @param {any[]} parts `summary.parts` (each carries `leg` on a resumed run)
 * @returns {{leg: number, beforePart: number, after: string|null, at: string|null, text: string, checkOnly?: {sign: string, word: string, text: string}}[]}
 */
export function legDividersFor(spineRecords, parts) {
  const legs = legsOf(spineRecords);
  /** @type {{leg: number, beforePart: number, after: string|null, at: string|null, text: string, checkOnly?: {sign: string, word: string, text: string}}[]} */
  const out = [];
  for (let k = 1; k < legs.length; k += 1) {
    const l = legs[k];
    const first = parts.findIndex((p) => typeof p.leg === 'number' && p.leg >= l.leg);
    const spent = chainSpend(legs.slice(0, k).flatMap((x) => x.records));
    const money = `${spent.complete ? '' : 'at least '}${panelMoney2(spent.usd)}`;
    const a = l.after;
    // the kind of ending comes from the owner (src/legs.js endOf); only the sentence is spelled here
    const e = endOf({ leg: { outcome: a === 'died' || a === null ? null : a, records: [] }, cutBy: 'leg' });
    let stopped;
    if (e.end === 'capped-money') stopped = refusalWords('leg-stop', 'money-cap', { money });
    else if (e.end === 'capped-time') stopped = refusalWords('leg-stop', 'time-cap', {});
    else if (e.end === 'provider') stopped = END_WORDS.provider;
    else if (e.end === 'check-timeout') stopped = refusalWords('leg-stop', 'tests', {});
    else if (e.end === 'stalled') stopped = refusalWords('leg-stop', 'stalled', {});
    else if (e.end === 'stopped') stopped = refusalWords('leg-stop', 'you-stopped', {});
    else if (a === 'hitl-pause') stopped = refusalWords('leg-stop', 'paused', {});
    else if (e.end === 'died') stopped = refusalWords('leg-stop', 'no-ending', {});
    else stopped = String(a);
    const at = typeof l.start?.at === 'string' ? l.start.at : (typeof l.start?.ts === 'string' ? l.start.ts : null);
    const hasParts = parts.some((p) => typeof p.leg === 'number' && p.leg === l.leg);
    out.push({
      leg: l.leg,
      beforePart: first === -1 ? parts.length : first,
      after: a,
      at,
      text: `stopped: ${stopped} · resumed ${at ? formatTimestamp(at) : 'at an unknown time'}`,
      ...(hasParts ? {} : checkOnlyLineFor(l, k + 1 < legs.length)),
    });
  }
  return out;
}

/**
 * hamr 2026-11-26 (option B): the ONE line under a leg divider for a leg that has no part of its own (only the final check ran, run mwue75ih
 * leg 3). A leg whose worker ran always owns a part (F407, one row per leg), so "no part" alone means no worker. CODE-OWNED fixed sentences: a green leg says every check already passed; any other ending reuses {@link endedFor}'s plain stop
 * words, with that outcome's sign and word from the status table. A last leg with no ending yet (live, or died: the run's own status says
 * which) gets none.
 * @param {{outcome: string|null, records: any[]}} leg
 * @param {boolean} hasNext a later leg exists, so a leg with no `job-end` died
 * @returns {{checkOnly?: {sign: string, word: string, text: string}}} `{}` when the leg shows none
 */
function checkOnlyLineFor(leg, hasNext) {
  const outcome = leg.outcome ?? (hasNext ? 'died' : null);
  if (outcome === null) return {};
  // the leg's own last escalation and money halt, from the ONE owner (a leg's records open with its marker, so they read as one leg)
  const view = currentLegView(leg.records);
  const esc = view?.lastEscalation ?? null;
  const moneyHalt = view?.moneyHalt ?? false;
  const st = statusFor({ outcome: outcome === 'died' ? null : outcome, died: outcome === 'died', category: typeof esc?.category === 'string' ? esc.category : null, moneyHalt });
  const words = st.key === 'passed'
    ? 'every check already passed, nothing left to do'
    : (endedFor({ outcome, stopReason: null, spentUsd: null, budgetUsd: null, lastEscalation: esc }, { died: outcome === 'died', lastThing: null, }, { moneyHalt })?.reason ?? outcome);
  return { checkOnly: { sign: st.sign, word: st.word, text: `final check only: ${words}` } };
}

/** outcomes whose ending is "the checks said no" (a graded answer from a working close) */
const GOAL_NOT_MET = new Set(['plan-red', 'check-red', 'step-red', 'escalated']);

/**
 * P5 item 1 — the ENDED block: why a run ended, what to do next, and which buttons the
 * engine would accept. CODE-OWNED FIXED SENTENCES (ui-verdict-words: never model text);
 * the only slot-fills are numbers and the engine's own recorded detail. ONE owner,
 * feeding both `getRunDetail` (`ended`) and `summarizeRow` (`endedLine`). `null` while
 * a run is live (no Ended block while running).
 *
 * The table (outcome → reason / next / buttons) is PANEL-BUILD.md P5 item 1. The
 * Resume button appears only when `o.resume` says the engine would accept it; "Reuse workflow"
 * (replaces P5 item 3, 2026-10-03; one door on every ending since 2026-10-15) starts a NEW run.
 * @param {{outcome: string|null, stopReason: string|null, spentUsd: number|null, budgetUsd: number|null, lastEscalation?: any}} summary
 * @param {{died: boolean, lastThing: string|null}} death
 * @param {{resume?: {ok: boolean, why?: string}|null, destinationRefused?: string|null, moneyHalt?: boolean, waiting?: boolean,
 *   worktree?: {folder: string, repo: string, branch: string|null, exists: boolean}|null, exportName?: string|null}} [o]
 *   `worktree` (P6 item 1): the run's worktree in the person's repo, from {@link worktreeOfRun}; absent for every other run
 *   `waiting`: the run waits at its review door for the person's Accept ({@link doorWaiting}); a reusable green then says so first in NEXT
 *   `exportName` (PRD v1.114): the run's `job (run-N)` name; a green worktree run (a repo job) shows the export command to copy beside the merge text
 * @returns {{reason: string, next: string, rows?: [string, string][], line: string, actions: {id: string, label: string}[], lineBreak?: true}|null}
 */
export function endedFor(summary, death, o = {}) {
  const base = withReuseAction(endedBase(summary, death, o));
  const wt = o.worktree;
  if (!base || !wt) return base;
  // P6 item 1 — the run worked on a worktree in the person's own repo. GREEN: the branch carries the work (the folder is
  // removed by the engine) and the merge stays the person's — the two commands are shown as TEXT, never run by a button.
  // Any other ending: the worktree folder stays (Resume needs it), so the block names it.
  const green = !death.died && (isReusableGreen(summary.outcome) || summary.outcome === 'satisfied');
  // a run waiting for Accept says so FIRST; the worktree rows stay after it (never on a refused delivery, whose rows are its own)
  const acceptFirst = o.waiting && !o.destinationRefused && isReusableGreen(summary.outcome) ? ACCEPT_ROWS : [];
  if (green) {
    if (!wt.branch) return base;
    // one instruction per row (fwdloop's shape): `in:` names the repo as its own first row, then the commands, then the kept folder
    return {
      ...base,
      ...splitNext([
        ...acceptFirst,
        ['in:', wt.repo],
        ['keep the work:', `git merge ${wt.branch}`],
        ['throw it away:', `git branch -D ${wt.branch}`],
        ...(o.exportName ? [/** @type {[string, string]} */ (['reusable bundle:', `bareloop export "${o.exportName}" --out "${exportOutDefault(o.exportName)}"`])] : []),
        ...(wt.exists ? [/** @type {[string, string]} */ (['folder still there:', wt.folder])] : []),
      ]),
    };
  }
  // any other ending: the worktree folder stays (Resume needs it); a multi-instruction NEXT gets it as one more row
  if (wt.exists && base.rows) return { ...base, ...splitNext([...base.rows, ['your work is in:', wt.folder]]) };
  return wt.exists ? { ...base, next: `${base.next} Your work is in ${wt.folder}.` } : base;
}

/** the NEXT of a green run that waits at its review door (hamr 2026-12-24: "Nothing to do." could make the person miss the Accept) @type {[string, string][]} */
const ACCEPT_ROWS = [['check the result:', 'the Result tab'], ['then:', 'press Accept']];

/**
 * A real relative folder for the export command, from the run's `job (run-N)` name: the job part with anything a shell would act on turned
 * into `-`, so `--out "./<job>-bundle"` pastes as is; the person may change it. The name is quoted in the command too.
 * @param {string} exportName
 */
function exportOutDefault(exportName) {
  const job = exportName.replace(/ \(run-\d+\)$/, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'job';
  return `./${job}-bundle`;
}

/**
 * A NEXT with several instructions is `rows` of [label, instruction], one per line (label muted, instruction in a second column);
 * `next` stays the one plain string every other reader gets: the rows joined "label instruction", one per line. The only writer of both
 * (the shape fwdloop copied from bareloop 8cad363 and bareloop copied back, 2026-10-25).
 * @param {[string, string][]} rows
 * @returns {{next: string, rows: [string, string][]}}
 */
function splitNext(rows) { return { next: rows.map(([l, x]) => `${l} ${x}`).join('\n'), rows }; }

/**
 * ONE door (hamr 2026-10-15, v1.101): "Reuse workflow" is offered on EVERY ending (green, failed, capped, stopped, died, every other
 * red), after Resume when both show. ONE place, so no ending branch can forget it.
 * @param {{reason: string, next: string, rows?: [string, string][], line: string, actions: {id: string, label: string}[]}|null} ended
 */
function withReuseAction(ended) {
  if (!ended || ended.actions.some((a) => a.id === 'reuse')) return ended;
  return { ...ended, actions: [...ended.actions, { id: 'reuse', label: 'Reuse workflow' }] };
}

/** the spend and the cap a money-cap ending names, when the run recorded both @param {any} summary @returns {{spent?: string, budget?: string}} */
function capFacts(summary) {
  return typeof summary.spentUsd === 'number' && typeof summary.budgetUsd === 'number' ? { spent: panelMoney2(summary.spentUsd), budget: panelMoney2(summary.budgetUsd) } : {};
}

/** a detail as an Ended sentence quotes it, cut to its length @param {string|null} s */
function detailOf(s) {
  if (typeof s !== 'string' || s.length === 0) return '';
  return s.length > 120 ? `${s.slice(0, 120)}…` : s;
}

/** what the provider said: the leg's last escalation's own `detail`, without the engine's `worker loop: ` prefix (never parsed out of `stopReason`) @param {any} summary @returns {string} */
function providerSaid(summary) {
  const d = summary.lastEscalation?.detail;
  return typeof d === 'string' ? d.replace(/^worker loop: /, '').trim() : '';
}

/** the plain words for a failed AI call (a connection or service fault, unless the record says it was not one), secret-masked; `null` for an answer cut off at its length limit, which is none (F229) @param {any} summary */
function providerFaultWords(summary) {
  const said = providerSaid(summary);
  if (/^(native session: )?truncated:/.test(said)) return null;
  const detail = detailOf(redactSecrets(said));
  return summary.lastEscalation?.serviceFault === false ? refusalWords('run-ended', 'provider-other', { detail }) : refusalWords('run-ended', 'provider', { detail });
}

/** the Ended sentence of a provider failure; `lineBreak` marks the two-line one, the only reason the page breaks @param {any} summary @returns {{reason: string, lineBreak?: true}} */
function providerReason(summary) {
  const fault = providerFaultWords(summary);
  if (fault === null) return { reason: refusalWords('run-ended', 'provider-cut', { detail: detailOf(summary.stopReason) }) };
  return { reason: fault, ...(fault.includes('\n') ? { lineBreak: /** @type {const} */ (true) } : {}) };
}

/** @param {any} summary @param {any} death @param {any} o */
function endedBase(summary, death, o) {
  const resumeOk = !!(o.resume && o.resume.ok);
  /** @type {{id: string, label: string}[]} */
  const RESUME = [{ id: 'resume', label: 'Resume' }];
  /** Reuse workflow (replaces P5 item 3's Start from this, hamr 2026-10-03): the same signed job on a new source — a NEW
   *  run, never a rerun. Offered on GREEN rows only; every red row says "Change the job: press Reuse workflow" instead. */
  const REUSE = [{ id: 'reuse', label: 'Reuse workflow' }];
  const CHANGE = 'Change the job: press Reuse workflow.';
  /** a resumable ending whose Resume the engine would refuse: say so, never offer the button */
  const resumeOr = (/** @type {string} */ okNext) => ({ next: resumeOk ? okNext : `${refusalWords('resume-plan', 'unavailable', { why: o.resume && o.resume.why ? o.resume.why : '' })} ${CHANGE}` });
  /** the same, for a two-step ending: rows when the engine would accept the resume, else the one "not available" sentence */
  const resumeRows = (/** @type {[string, string][]} */ rows) => (resumeOk ? splitNext(rows) : resumeOr(''));

  if (death.died) {
    return {
      reason: refusalWords('run-died', 'why', { lastThing: death.lastThing }),
      ...resumeOr('Resume.'),
      line: withResume(refusalWords('run-line', 'no-ending', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  const raw = summary.outcome;
  if (raw === null || raw === undefined) return null;
  const outcome = raw;
  const esc = summary.lastEscalation;
  const cat = typeof esc?.category === 'string' ? esc.category : null;

  // F265: a stuck loop of refused tool arguments (bare-agent `checkArgs`): the engine recorded the fault in structured fields
  // (`badCall`), so the sentence names what the model did instead of the raw code
  const refused = esc?.badCall;
  if (refused && typeof refused === 'object' && typeof refused.param === 'string' && (outcome === 'interpreter-red' || outcome === 'escalated')) {
    return {
      reason: refused.kind === 'arg-missing' ? refusalWords('run-ended', 'arg-missing', { param: refused.param, tool: refused.tool }) : refusalWords('run-ended', 'arg-wrong', { param: refused.param, tool: refused.tool, got: refused.got, expected: refused.expected }),
      next: CHANGE,
      line: refusalWords('run-line', 'tool-refused', {}),
      actions: [],
    };
  }

  // `escalated` is a TERMINAL: its sentence may name the real governor, but it is never
  // resumable. Two governors, never mixed (F198): the STRIKE ladder (the fix loop stopped
  // improving) also files category `cap-halt` — it is the MONEY cap only when the spine
  // says so (a `money-halt` record, or the job-end outcome `cap-halt` itself).
  if (outcome === 'escalated') {
    const strikes = esc?.spend?.strikes;
    const limit = esc?.spend?.strikeLimit;
    // the kind of ending comes from the owner (src/legs.js endOf): a money cap, the strike ladder, a time cap, a provider failure
    const e = endOf({ own: { green: false, outcome }, trip: { category: cat }, legCap: capKindOf({ outcome, category: cat, moneyHalt: o.moneyHalt }) });
    if (e.end === 'capped-money') {
      return {
        reason: refusalWords('run-ended', 'money-cap', { ...capFacts(summary) }), next: CHANGE, line: refusalWords('run-line', 'money-cap', {}), actions: [],
      };
    }
    if (e.ladder && typeof strikes === 'number' && typeof limit === 'number') {
      return {
        reason: refusalWords('run-ended', 'fix-loop', { strikes, limit }),
        next: CHANGE,
        line: refusalWords('run-line', 'stopped-improving', {}),
        actions: [],
      };
    }
    if (e.end === 'capped-time') {
      return { reason: refusalWords('run-ended', 'time-cap', {}), next: CHANGE, line: refusalWords('run-line', 'time-cap', {}), actions: [] };
    }
    if (e.end === 'provider') {
      return {
        ...providerReason(summary), next: CHANGE, line: refusalWords('run-line', 'provider-failed', {}), actions: [],
      };
    }
  }

  if (isReusableGreen(outcome) || outcome === 'satisfied') {
    if (o.destinationRefused) {
      // Reuse workflow only on a run that earned its green (hamr 2026-10-08, as below); every ending offers Reuse workflow
      // (withReuseAction adds it) and is told to change the job
      const earned = isReusableGreen(outcome);
      return {
        reason: refusalWords('run-ended', 'not-delivered', {}),
        ...(earned ? splitNext([['fix the destination:', 'the Destination'], ['then:', 'press Reuse workflow']]) : { next: CHANGE }),
        line: refusalWords('run-line', 'not-delivered', { goalMet: GOAL_MET_LINE }),
        actions: earned ? REUSE : [],
      };
    }
    // a reusable green (isReusableGreen: green or already-green, hamr 2026-10-15) says nothing is left to do; every ending offers
    // Reuse workflow (withReuseAction adds it). `satisfied` is a close VERDICT, never a run outcome, so it is not one.
    if (!isReusableGreen(outcome)) return { reason: 'Goal met.', next: CHANGE, line: GOAL_MET_LINE, actions: [] };
    return { reason: 'Goal met.', ...(o.waiting ? splitNext(ACCEPT_ROWS) : { next: 'Nothing to do.' }), line: GOAL_MET_LINE, actions: REUSE };
  }
  if (outcome === 'cap-halt') {
    return {
      reason: refusalWords('run-ended', 'money-cap', { ...capFacts(summary) }),
      ...resumeRows([['raise the cap:', 'Cap $ on the Chat card'], ['then:', 'press Resume']]),
      line: withResume(refusalWords('run-line', 'money-cap', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  if (outcome === 'wall-halt') {
    return {
      reason: refusalWords('run-ended', 'time-cap', {}),
      ...resumeRows([['raise the time:', 'Time cap (min) on the Chat card'], ['then:', 'press Resume']]),
      line: withResume(refusalWords('run-line', 'time-cap', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  if (outcome === 'stopped') {
    // P5 item 5: the PERSON ended the leg (Stop). Nothing failed; the finished steps stand.
    return {
      reason: refusalWords('run-ended', 'you-stopped', {}),
      ...resumeOr('Resume.'),
      line: withResume(refusalWords('leg-stop', 'you-stopped', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  if (outcome === 'check-timeout') {
    // F393: the check never finished, so nothing was judged; the words are kinds.js's one sentence
    return {
      reason: checkTimeoutWords(esc?.limitMs),
      ...resumeOr('Resume.'),
      line: withResume(refusalWords('leg-stop', 'tests', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  if (outcome === 'provider-red') {
    return {
      ...providerReason(summary),
      ...resumeOr('Resume.'),
      line: withResume(refusalWords('run-line', 'provider-failed', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  if (outcome === 'step-stalled') {
    return {
      reason: refusalWords('run-ended', 'stalled', {}),
      ...resumeRows([['resume:', 'press Resume'], ['or change the job:', 'press Reuse workflow']]),
      line: withResume(refusalWords('run-line', 'step-stalled', {}), resumeOk),
      actions: resumeOk ? RESUME : [],
    };
  }
  // hamr 2026-10-16: a replan answer cut off at its length limit is a bounded failed attempt in plain words, not the
  // provider's fault and not "the checks said no" (the engine files it as a plan-red escalation with cause 'truncated')
  if (outcome === 'plan-red' && esc?.cause === 'truncated' && esc?.phase === 'replan') {
    return {
      reason: refusalWords('run-ended', 'replan-cut', {}),
      next: CHANGE,
      line: refusalWords('run-line', 'replan-cut', {}),
      actions: [],
    };
  }
  if (GOAL_NOT_MET.has(outcome)) {
    const d = detailOf(summary.stopReason);
    return {
      reason: refusalWords('run-ended', 'goal-not-met', { detail: d }),
      next: CHANGE,
      line: refusalWords('run-line', 'checks-said-no', {}),
      actions: [],
    };
  }
  if (outcome === 'close-red') {
    return {
      reason: refusalWords('run-ended', 'check-broke', {}),
      next: CHANGE,
      line: refusalWords('run-line', 'check-broke', {}),
      actions: [],
    };
  }
  // the raw engine detail is never shown here (it can name retired surfaces); the code is enough
  return {
    reason: refusalWords('run-ended', 'other', { code: outcome }),
    next: CHANGE,
    line: refusalWords('run-line', 'before-work', {}),
    actions: [],
  };
}

/**
 * The Ended block for one listed run (P5 item 1): asks {@link resumePlanFor} only when
 * the run's ending is one a resume could ever apply to, so a finished green never reads
 * its spec files. Returns the block, the resume plan (for the confirm box's numbers) and
 * nothing else — the sentences all live in {@link endedFor}.
 * @param {{ spine: string, job: string, pid?: number }} row
 * @param {any[]} records
 * @param {any} summary `replayOne`'s summary
 * @param {{died: boolean, lastThing: string|null}} death
 */
/**
 * The Run tab's NOW row (hamr 2026-11-24, D1-D2), read from the run's own spine alone - the caller asks only while the run is live. One of
 * "Running your tests · M:SS", "AI working · M:SS", "Drafting · M:SS", or null (nothing is made up between them). The time moves in 30 s steps
 * (`stepped`, src/draftspend.js, the one owner of the time math), never a ticking clock.
 *  - tests: the newest record is a `check-start` (written when a check pass begins; src/planrun.js) or a `check-running` tick (its own time minus
 *    its `elapsedMs` is when the check began, so a spine from before `check-start` reads the same). Anything written after either retires it:
 *    a stale line is the failure, a missing one is not.
 *  - otherwise the NEAREST phase marker decides: `iteration-start` = the worker is in an attempt, counted from it; `scout-start` = the scout (a worker too) is looking, counted from it until the planner starts (hamr 2026-11-24); `materials` = the planner is
 *    drafting a plan (a refused draft, `plan-validate` not ok, keeps it going), counted from it; any marker that ends the stretch
 *    (`middle-done`, `plan-accepted`, `plan-red`, `step-end`, `run-end`, `outer-close`, `job-end`, or a check's own records) = null.
 * @param {any[]} records
 * @param {number} nowMs
 * @returns {string|null}
 */
export function nowOf(records, nowMs) {
  const ms = (/** @type {any} */ r) => Date.parse(r?.ts);
  const since = (/** @type {number} */ from) => (Number.isFinite(from) ? mmss(stepped(nowMs - from)) : null);
  const last = records[records.length - 1];
  if (last && typeof last === 'object' && (last.type === 'check-start' || last.type === 'check-running')) {
    const t = since(last.type === 'check-start' ? ms(last) : ms(last) - (Number.isFinite(last.elapsedMs) ? last.elapsedMs : 0));
    return t === null ? null : `Running your tests \u00B7 ${t}`;
  }
  for (let i = records.length - 1; i >= 0; i -= 1) {
    const r = records[i];
    if (!r || typeof r !== 'object') continue;
    if (r.type === 'iteration-start' || r.type === 'scout-start') { const t = since(ms(r)); return t === null ? null : `AI working \u00B7 ${t}`; }
    if (r.type === 'materials') { const t = since(ms(r)); return t === null ? null : `Drafting \u00B7 ${t}`; }
    if (NOW_ENDS.has(r.type)) return null;
  }
  return null;
}
/** the records that end a stretch `nowOf` could be counting (a refused `plan-validate` is not one) */
const NOW_ENDS = new Set(['middle-done', 'plan-accepted', 'plan-red', 'step-end', 'run-end', 'outer-close', 'job-end', 'check-start', 'check-running', 'check-run', 'check-preflight', 'close-precheck']);

/**
 * The current leg's `check-reused` line (code-written in src/planrun.js `tellReuse`, shown verbatim), or null. The ONE owner is src/legs.js
 * `currentLegView`: the line speaks for this leg's start pass and is gone once a later test run begins (F394, F397). It says this leg's start pass took a saved check result.
 * @param {any[]} records
 */
export function checkReusedOf(records) {
  return currentLegView(records)?.reused ?? null;
}


/** the timestamp of the spine's LAST record that carries one, or null (a died run has no job-end: this is when it went quiet) */
function lastRecordTs(/** @type {any[]} */ records) {
  for (let i = records.length - 1; i >= 0; i -= 1) {
    const r = records[i];
    if (r && typeof r === 'object' && typeof r.ts === 'string') return r.ts;
  }
  return null;
}

/**
 * When the run's latest leg ended (its `job-end` stamp), else, for a died run, when it went quiet; null otherwise. The ONE spelling of the
 * time a run "stopped at" (the list row, the Ended line, the Needs-you state).
 * @param {any[]} records raw parsed spine records @param {{died: boolean}} death
 * @returns {string|null}
 */
function stoppedAtOf(records, death) {
  return currentLegView(records)?.endedTs ?? (death.died ? lastRecordTs(records) : null);
}

/**
 * A live run's plain "why" for the runs list: `step N of M` (the step it is on, of the plan's steps), or null while no plan is accepted yet
 * (the card then says only `running`). Same words the Run tab's header uses.
 * @param {any[]} records @param {any} summary
 * @returns {string|null}
 */
function liveStepWhy(records, summary) {
  const plan = legsOf(records).at(-1)?.plan ?? null;
  const total = Array.isArray(plan?.steps) ? plan.steps.length : 0;
  if (total === 0) return null;
  const done = new Set((summary.steps ?? []).filter((/** @type {any} */ u) => u && u.outcome !== null && u.outcome !== undefined && !u.stopReason).map((/** @type {any} */ u) => u.id)).size;
  return `step ${Math.min(done + 1, total)} of ${total}`;
}

function endedForRow(row, records, summary, death, withWorktree = false, /** @type {string|null} */ exportName = null, /** @type {(() => number)|undefined} */ now = undefined) {
  const out = summary.outcome;
  const maybeResumable = death.died || out === 'escalated' || (typeof out === 'string' && CHECKPOINT_OUTCOMES.includes(out));
  const resume = maybeResumable ? resumePlanFor(row, records) : null;
  const view = currentLegView(records);
  const refused = readOutput(records, null)?.refused ?? null;
  const moneyHalt = view?.moneyHalt === true;
  const ended = endedFor(summary, death, {
    resume,
    moneyHalt,
    destinationRefused: refused ? String(refused.detail ?? refused.code ?? refusalWords('run-row', 'destination-refused', {})) : null,
    worktree: withWorktree ? worktreeOfRun(row, records) : null,
    exportName,
    // the same answer as `getRunDetail`'s `accept`: a live run never waits; `doorWaiting` (src/reviewdoor.js) is the one rule
    waiting: !runIsAlive(row) && doorWaiting(records, { now }),
  });
  const esc = summary.lastEscalation;
  const status = statusFor({
    outcome: out, died: death.died, category: typeof esc?.category === 'string' ? esc.category : null,
    moneyHalt,
  });
  return { ended, resume, status };
}

/**
 * P5 item 6 — a run whose row is listed (its runner is alive) but whose spine does not
 * exist YET: the runner appends the row first, then opens the spine. It is `starting`,
 * never `file missing`. Carries the same field names a normal row/detail does so every
 * client reader (filters, groups) sees a live `▶` run, with every figure honestly null.
 * @param {{ runid: string, job: string, at: string, via: string, spine: string }} row
 * @returns {any}
 */
function startingStub(row) {
  // PRD v1.106 Part 5 Q2 (moved after the listing 2026-10-19, run mvez8s54): while the run's own refetch of a web input is still going
  // (source.json has a web input and no refrozenAt at or after the row), the words are the server's: "fetching the page…"
  const near = sourceNearSpine(row.spine);
  const fetching = near.sourceJsonPath !== null && webFetchState(near.sourceJsonPath, row.at).fetching;
  return {
    startingWord: fetching ? 'fetching the page…' : 'starting…',
    startingNote: fetching ? 'the run has not started yet' : 'the run has not written its log yet',
    runid: row.runid,
    job: row.job,
    at: row.at,
    via: row.via,
    fileMissing: false,
    starting: true,
    live: true,
    liveWhy: null,
    needs: null,
    stoppedAt: null,
    liveSince: typeof row.at === 'string' ? row.at : null,
    priorWallMs: 0,
    died: false,
    glyph: '▶',
    status: statusFor({ outcome: null }),
    outcome: null,
    endedLine: null,
    ended: null,
    resume: null,
    checkType: 'unknown',
    checkTypeTitle: null,
    model: null,
    spend: 'unknown',
    wall: 'unknown',
    date: typeof row.at === 'string' ? row.at.slice(0, 10) : null,
    spentUsd: null,
    spendComplete: false,
    spendFloorUsd: null,
    wallFloorMs: null,
    draftSpentUsd: null,
    draftSpendComplete: null,
    budgetUsd: null,
    steps: [],
    parts: [],
  };
}

/**
 * A run that REFUSED before it started (its refetch of a web input was refused, run mvez8s54 shape): listed, settled at $0, no spine.
 * The status word is the table's `failed` (statusFor: "refusals, instrument stops -> failed"); the plain words ride on `endedLine`.
 * @param {{ runid: string, job: string, at: string, via: string }} row @param {string} words @param {'refused-before-start'|'skipped'} [outcome] @param {boolean} [reuseOffered] the Run tab's [Reuse workflow] shows (the run never ran its plan: {@link neverRanPlan}); `skipped` (R5): a ticket the job's filter did not let through, the same no-spine shape with its own status word
 * @returns {any}
 */
function refusedStub(row, words, outcome = 'refused-before-start', reuseOffered = false) {
  const status = statusFor({ outcome });
  return {
    runid: row.runid, job: row.job, at: row.at, via: row.via, fileMissing: false, refused: outcome !== 'skipped', skipped: outcome === 'skipped', live: false, needs: null, stoppedAt: null,
    died: false, glyph: status.sign, status,
    outcome, endedLine: words, ended: null, reuseOffered, resume: null, checkType: 'unknown', checkTypeTitle: null, model: null,
    spend: '$0', wall: '', date: typeof row.at === 'string' ? row.at.slice(0, 10) : null, spentUsd: 0, spendComplete: true,
    spendFloorUsd: null, wallFloorMs: null, draftSpentUsd: null, draftSpendComplete: null, budgetUsd: null, steps: [], parts: [],
  };
}

/** the plain words of a run that settled as "refused before start" (leg 1), or null @param {any[]} events @param {{runid: string}} row */
function refusalWordsOf(events, row) {
  const e = events.find((x) => x && x.type === 'settled' && x.runid === row.runid && x.reason === 'refused before start' && legOf(x) === 1);
  return e && typeof e.words === 'string' && e.words !== '' ? e.words : null;
}

/**
 * R5 (piece 2): the plain words of a run a Tickets job's filter SKIPPED at run start (leg 1), or null. Same home as a refusal: one `settled` event on the run's row, no spine.
 * @param {any[]} events @param {{runid: string}} row
 */
function skipWordsOf(events, row) {
  const e = events.find((x) => x && x.type === 'settled' && x.runid === row.runid && x.reason === 'skipped' && legOf(x) === 1);
  return e && typeof e.words === 'string' && e.words !== '' ? e.words : null;
}

/**
 * R9 (9b.2, fwd 7a98141): did this run END BEFORE ITS FIRST STEP, at $0? The rule, from recorded facts only: the run has NO spine on disk, and its row carries a leg-1 `settled` event
 * that is `refused before start` or `skipped` with `spentUsd` exactly 0 and `spendComplete` not false. Such a run never ran its plan (no step, no model call), so Reuse workflow with
 * the job unchanged signs and goes with the signed job; a red run that DID run (it has a spine) still drafts.
 * @param {any[]} events @param {{runid: string, spine: string}} row
 */
export function neverRanPlan(events, row) {
  if (existsSync(row.spine)) return false;
  return events.some((x) => x && x.type === 'settled' && x.runid === row.runid && legOf(x) === 1
    && (x.reason === 'refused before start' || x.reason === 'skipped') && x.spentUsd === 0 && x.spendComplete !== false);
}

/**
 * RULED 2026-10-15 (Remove from Needs you): the ONE place a run's Needs-you state is decided. `Accept` (a live door) is never removable and never ages out.
 * A `Resume` tag leaves when the person removed it AFTER (or at) the stop it is for — a removal covers only the ending it was made on, so a later stop
 * brings the run back — or after `needsYouDays`. `removedMs` is the newest removal that covers the current ending (or null), `expired` is true when only
 * the age rule took a Resume run out.
 * @param {{live: boolean, records: any[], resume: {ok?: boolean}|null|undefined, stoppedAt: string|null, nowMs: number, removedMs?: number}} f
 * @returns {{needs: 'Accept'|'Resume'|null, removedMs: number|null, expired: boolean}}
 */
export function needsStateFor(f) {
  if (!f.live && doorWaiting(f.records, { now: () => f.nowMs })) return { needs: 'Accept', removedMs: null, expired: false };
  const stopMs = typeof f.stoppedAt === 'string' ? Date.parse(f.stoppedAt) : NaN;
  const covers = typeof f.removedMs === 'number' && (!Number.isFinite(stopMs) || f.removedMs >= stopMs);
  const tag = needsTag(f.resume, f.stoppedAt, f.nowMs);
  const canResume = !f.live && !!f.resume && f.resume.ok === true;
  if (covers && canResume) return { needs: null, removedMs: /** @type {number} */ (f.removedMs), expired: false };
  return { needs: tag, removedMs: null, expired: canResume && tag === null };
}

/**
 * The replay and the raw records of one spine, worked out again only when the file changed (fwdloop v0.42.0 am9f: answer an unchanged run from the last call). Both depend on the spine's
 * bytes and its path alone (`skipAudit`: no sidecar is read, the clock is never asked); everything that depends on the clock, a live process, other files or the removals list (`live`,
 * `died`, `needs`, the resume plan, the ended line) is still worked out by `summarizeRow` on every call. The ONE spine cache lives in `readSpine` (src/legs.js, ended runs only).
 * @param {string} spine @returns {{summary: any, rawRecords: any[]}}
 */
function readSpineOnce(spine) {
  const summary = spineMemo(spine, () => replayOne(spine, { skipAudit: true }));
  return { summary, rawRecords: readSpine(spine, 'view').records };
}

/**
 * One `/api/runs` row, or `{ ...row, fileMissing: true }` when the row's
 * spine no longer exists on disk — never silently listed as if it were
 * still there (the same rule {@link import('../runlist.js').formatRunRow}
 * already applies to the CLI's own listing).
 * @param {import('../runlist.js').RunRow} row
 * @param {number} [nowMs] @param {Map<string, number>} [removals] `readNeedsRemovals`: when each run was taken out of Needs you
 * @param {any[]} [events] the run list's settled/released events (a run that refused before it started has no spine; its words are here)
 * @returns {any}
 */
function summarizeRow(row, nowMs = Date.now(), removals = undefined, events = []) {
  if (!existsSync(row.spine)) {
    const refusal = refusalWordsOf(events, row);
    if (refusal !== null) return refusedStub(row, refusal, 'refused-before-start', neverRanPlan(events, row));
    const skipped = skipWordsOf(events, row);
    if (skipped !== null) return refusedStub(row, skipped, 'skipped', neverRanPlan(events, row));
    if (runIsAlive(row)) return startingStub(row);
    return {
      runid: row.runid, job: row.job, at: row.at, via: row.via, fileMissing: true, live: false, needs: null, stoppedAt: null,
    };
  }
  let summary;
  let rawRecords;
  try {
    ({ summary, rawRecords } = readSpineOnce(row.spine));
  } catch (e) {
    return {
      runid: row.runid, job: row.job, at: row.at, via: row.via, fileMissing: false, readError: String(/** @type {Error} */ (e).message),
      live: false, needs: null, stoppedAt: null,
    };
  }
  const line = summarizeForAllLine(summary);
  const death = deriveDeath(row, rawRecords, summary.outcome);
  const { ended, status, resume } = endedForRow(row, rawRecords, summary, death, false, null, () => nowMs);
  // P9 v2: the server decides every state the runs list draws (the page works out nothing).
  const live = !death.died && (summary.outcome === null || summary.outcome === undefined) && runIsAlive(row);
  const stoppedAt = live ? null : stoppedAtOf(rawRecords, death);
  const legs = legsOf(rawRecords);
  const priorWall = legs.length <= 1 ? { ms: 0, complete: true } : legsWallMs(legs.slice(0, -1));
  const liveStart = live ? legs.at(-1)?.startMs ?? null : null;
  return {
    runid: row.runid,
    job: row.job,
    at: row.at,
    via: row.via,
    fileMissing: false,
    live,
    liveWhy: live ? liveStepWhy(rawRecords, summary) : null,
    // a run waiting at its review door needs the person's Accept (never ages out, T10); else the Resume rule
    needs: needsStateFor({ live, records: rawRecords, resume, stoppedAt, nowMs, removedMs: removals ? removals.get(row.runid) : undefined }).needs,
    stoppedAt,
    // a live run's wall counts up from the start of its CURRENT leg; earlier legs add `priorWallMs` (the gap between legs is nobody's).
    // `priorWallMs` is null when the earlier legs' wall is not exact: the card then shows this leg's wall only, and says so.
    liveSince: liveStart === null ? (live && typeof row.at === 'string' ? row.at : null) : new Date(liveStart).toISOString(),
    priorWallMs: live ? (priorWall.complete ? priorWall.ms : null) : null,
    died: death.died,
    endedLine: ended ? ended.line : null,
    // P5-R: one card per run — how many times it was resumed (a resumed run is the same run, never a second card)
    resumedCount: Math.max(0, summary.legs.length - 1),
    glyph: status.sign,
    status,
    checkType: checkTypeLabel(summary.verdictType, row.at),
    checkTypeTitle: checkTypeTitle(summary.verdictType, row.at),
    model: summary.model,
    // died: never "unknown" when a priced round exists — glyph [?] already
    // carries the word "died", so the row meta text itself never repeats it.
    // `spend` is the LIBRARY's own 4-decimal string (never changed here —
    // `--all`'s CLI listing reads the same `summarizeForAllLine`, F: "do not
    // change the library's CLI output"). The panel page renders its own
    // 2-decimal text off the numeric fields below instead of this string.
    spend: death.died ? (death.spendFloorUsd !== null ? `at least ${panelMoney2(death.spendFloorUsd)}` : 'unknown') : line.spend,
    wall: death.died ? (death.wallFloorMs !== null ? `at least ${duration(death.wallFloorMs)}` : 'unknown') : line.wall,
    date: typeof row.at === 'string' ? row.at.slice(0, 10) : null,
    // numeric fields for the panel's own 2-decimal render (hamr's ruling
    // 2026-09-28, "panel money 2-decimals") — `spentUsd`/`spendComplete` are
    // `null`/`false` on a died row (no job-end, see `spendFloorUsd` instead);
    // `draftSpentUsd`/`draftSpendComplete` are `null` when this run carried
    // no drafting fold at all, exactly like `summary.draftSpentUsd` itself.
    spentUsd: death.died ? null : summary.spentUsd,
    spendComplete: death.died ? false : summary.spendComplete,
    // P5 item 6: the SAME floors the right pane reads (`deriveDeath`), for a died OR a
    // still-running spine — so a live card and its pane show the same numbers. Both
    // null once a job-end exists (the real figures above are complete then).
    spendFloorUsd: death.spendFloorUsd,
    wallFloorMs: death.wallFloorMs,
    draftSpentUsd: summary.draftSpentUsd,
    draftSpendComplete: summary.draftSpendComplete,
    budgetUsd: summary.budgetUsd,
  };
}

/**
 * The Resume route's reader (P5 item 2): the listed row plus the resume plan, from the
 * ONE {@link resumePlanFor} the Ended block asks. `null` when the runid is not listed
 * or its spine is gone.
 * @param {string} runid
 * @param {{ home?: string }} [opts]
 * @returns {{row: any, plan: any}|null}
 */
export function getResumeContext(runid, opts = {}) {
  const { rows } = readRunList(opts);
  const row = rows.find((r) => r && r.runid === runid);
  if (!row || !existsSync(row.spine)) return null;
  return { row, plan: resumePlanFor(row, readSpine(row.spine, 'view').records) };
}

/**
 * The Stop route's reader (P5 item 5): the listed row, whether its LATEST leg is live (`runIsAlive`: the row's pid
 * is the latest leg's, folded from the run list's `leg-start`), and whether its spine exists yet. `null` when the
 * runid is not listed.
 * @param {string} runid
 * @param {{ home?: string }} [opts]
 * @returns {{row: any, live: boolean, spineExists: boolean}|null}
 */
export function getStopContext(runid, opts = {}) {
  const { rows } = readRunList(opts);
  const row = rows.find((r) => r && r.runid === runid);
  if (!row) return null;
  return { row, live: runIsAlive(row), spineExists: existsSync(row.spine) };
}

/**
 * The Remove-from-Needs-you route's reader (RULED 2026-10-15): the listed row and the Needs-you tag the runs list shows for it right now
 * (`summarizeRow`, the one rule). `null` when the runid is not listed.
 * @param {string} runid
 * @param {{ home?: string, now?: () => number }} [opts]
 * @returns {{row: any, needs: 'Accept'|'Resume'|null}|null}
 */
export function getNeedsContext(runid, opts = {}) {
  const { rows } = readRunList(opts);
  const row = rows.find((r) => r && r.runid === runid);
  if (!row) return null;
  const nowMs = clockOf(opts);
  return { row, needs: summarizeRow(row, nowMs, readNeedsRemovals(opts)).needs ?? null };
}

/** The named limits of the runs list, in ONE place (P9 v2 D.13): quiet after 30 days, 7 older runs shown, a Resume tag ages out after 7 days. Sent in `GET /api/runs`; the page reads them from there. */
export const RUNS_LIST_LIMITS = Object.freeze({ quietDays: 30, olderRuns: 7, needsYouDays: 7 });

/**
 * The ONE rule for a run's Needs-you tag (P9 v2 E): `Resume` when the engine would accept a resume (the SAME `resumePlanFor` answer the Run
 * tab's Resume card shows, already asked once per row by `endedForRow`), until the run has been stopped `needsYouDays` (exactly that old is out;
 * no readable stop time stays in). `Accept` comes from {@link doorWaiting} (T Part 8), asked in `summarizeRow`, never here.
 * @param {{ok?: boolean}|null|undefined} resume @param {string|null} stoppedAt @param {number} nowMs
 * @returns {'Accept'|'Resume'|null}
 */
export function needsTag(resume, stoppedAt, nowMs) {
  if (!resume || resume.ok !== true) return null;
  const t = typeof stoppedAt === 'string' ? Date.parse(stoppedAt) : NaN;
  if (Number.isFinite(t) && nowMs - t >= RUNS_LIST_LIMITS.needsYouDays * 86_400_000) return null;
  return 'Resume';
}

/**
 * One entry per job, newest activity first: `headRunid` is the job's newest run BY TIME (never "the first row in server order"), `activityMs` the
 * newest KNOWN time over its runs (`stoppedAt`, else `at`), `quiet` only when that time is known and older than the quiet limit. A job with a live
 * run is never quiet; an unknown age is never guessed into quiet.
 * @param {any[]} rows `listRuns` rows @param {number} nowMs
 * @returns {{job: string, headRunid: string|null, quiet: boolean, activityMs: number|null}[]}
 */
export function summarizeJobs(rows, nowMs) {
  /** @type {Map<string, {head: any, headMs: number, act: number|null, live: boolean}>} */
  const by = new Map();
  const ms = stampMs;
  for (const r of rows) {
    if (!r || typeof r.job !== 'string') continue;
    const e = by.get(r.job) ?? { head: null, headMs: -Infinity, act: null, live: false };
    const at = ms(r.at);
    if (e.head === null || (at !== null && at > e.headMs)) { e.head = r; e.headMs = at ?? -Infinity; }
    const t = Math.max(at ?? -Infinity, ms(r.stoppedAt) ?? -Infinity);
    if (t > -Infinity && (e.act === null || t > e.act)) e.act = t;
    if (r.live === true) e.live = true;
    by.set(r.job, e);
  }
  const quietMs = RUNS_LIST_LIMITS.quietDays * 86_400_000;
  return [...by.entries()]
    .map(([job, e]) => ({ job, headRunid: e.head ? e.head.runid : null, quiet: !e.live && e.act !== null && nowMs - e.act > quietMs, activityMs: e.act }))
    .sort((a, b) => {
      if (a.activityMs !== b.activityMs) {
        if (a.activityMs === null) return 1;
        if (b.activityMs === null) return -1;
        return b.activityMs - a.activityMs;
      }
      return a.job < b.job ? -1 : a.job > b.job ? 1 : 0;
    });
}

/**
 * `GET /api/runs` — every listed run, NEWEST FIRST BY `at` (never by file/
 * append order — a backfill scan appends rows in sorted-PATH order, which
 * does not track chronological `at` order; a plain `.reverse()` here once
 * silently mis-sorted any list `appendRun` didn't build strictly
 * chronologically), each enriched with a cheap ($0, `skipAudit:true`)
 * summary. A row with an unparseable/missing `at` sorts last (Unix epoch 0),
 * never crashes the sort or floats to the top. Ties (identical `at`) keep
 * their original file order among themselves (stable sort) rather than an
 * arbitrary one. The Workflows view (item 2, 2026-09-26 merge) groups this
 * SAME payload by job client-side (`groupRunsByJob` in `index.html`) rather
 * than a second server-side endpoint, so the glyph/checkType mapping is
 * still computed in exactly one place.
 * @param {{ home?: string, now?: () => number }} [opts] `now` (a function returning ms) is injectable for the Needs-you age rule
 * @returns {any[]}
 */
export function listRuns(opts = {}) {
  const { rows, events } = readRunList(opts);
  const nowMs = clockOf(opts);
  const nos = runNumbers(rows);
  const removals = readNeedsRemovals(opts);
  const listed = rows
    .map((row, index) => ({ row, index })) // index: stable tie-break, see doc above
    .sort((a, b) => newestFirst(a.row, b.row) || (a.index - b.index))
    .map(({ row }) => ({ ...summarizeRow(row, nowMs, removals, events), runNo: nos.get(row.runid) }));
  const spines = new Set(rows.map((r) => r.spine));
  dropSpinesExcept(spines); // a spine that left the list leaves the cache
  return listed;
}

/**
 * `GET /api/runs` (P9 v2 F): `{runs, jobs, limits}`. The server decides every state the left list draws — `live`, `needs`, each job's head run and
 * quiet flag, the limits — and the page works out nothing. `scheduled` is the triggers piece (PRD v1.99, T Part 7).
 * @param {{ home?: string, now?: () => number, schedules?: ReturnType<typeof createScheduleDoor> }} [opts]
 */
export function runsListPayload(opts = {}) {
  const nowMs = clockOf(opts);
  const runs = listRuns({ ...opts, now: () => nowMs });
  const jobs = summarizeJobs(runs, nowMs);
  // T Part 7: the Scheduled section, `[{job, at, in, words, runId}]`; runId = the job's HEAD run by time (summarizeJobs), never the first in server order
  const scheduled0 = opts.schedules ? opts.schedules.listScheduled(new Map(jobs.map((j) => [j.job, j.headRunid]))) : [];
  // RULED 2026-10-15: schedules that gave up wait in Needs you; the server builds the cards (job, pill, words, date, the head run to open)
  const gaveUp0 = opts.schedules ? opts.schedules.listGaveUp(new Map(jobs.map((j) => [j.job, j.headRunid]))) : [];
  // RULED 2026-10-15: both cards name the run they open (`job · run-N`), the number from the run list
  const noOf = (/** @type {any} */ x) => { const r = runs.find((q) => q.runid === x.runId); return r && typeof r.runNo === 'number' ? { ...x, runNo: r.runNo } : x; };
  const gaveUp = gaveUp0.map(noOf);
  const scheduled = scheduled0.map(noOf);
  return { runs, jobs, scheduled, gaveUp, limits: RUNS_LIST_LIMITS };
}

/**
 * The runs list as the panel builds it, for a caller with no panel running (the launcher header): the same `runsListPayload` over a
 * schedule door built read-only (no scheduler, no timer), so Needs you = the rows tagged `needs` + the schedules that gave up, ONE owner.
 * @param {{ home?: string, now?: () => number, env?: Record<string, string|undefined> }} [opts]
 * @returns {{ runs: any[], gaveUp: any[] }}
 */
export function runsListForCount(opts = {}) {
  const home = opts.home;
  const schedules = createScheduleDoor({
    ...(home ? { home } : {}),
    jobRuns: (job) => jobRunsOf(job, { home }),
    startFrom: (runid) => getStartFrom(runid, { home }),
    jobOfRun: (runid) => readRunList({ home }).rows.find((r) => r && r.runid === runid)?.job ?? null,
    rowsFor: () => rowsForHome(keysHome(home), keysForDoor({ env: opts.env ?? {}, keysHome: home }).env),
  });
  const { runs, gaveUp } = runsListPayload({ home, ...(opts.now !== undefined ? { now: opts.now } : {}), schedules });
  return { runs, gaveUp };
}

/**
 * The run's DRAFTING PART (hamr 2026-10-06, option A), or null: it exists only when the run came out of a panel
 * session whose drafting log carries a metered call (src/draftspend.js, `draftingPartFor`) and the spine carries the
 * drafting figure. It is the FIRST element of `detail.parts`, so EVERY index a reader is handed — `detail.parts`,
 * `legDividers.beforePart`, the flat Audit rows' `partIndex`, the rounds endpoint's `part` — lives in ONE index space
 * (the shown list), shifted by {@link draftingShift} in exactly those four places and nowhere else.
 * @param {any} row @param {any} summary a `replayOne` summary of the row's spine @param {{ home?: string }} opts
 * @returns {any|null}
 */
function draftingFor(row, summary, opts) {
  return draftingPartFor(row, { draftSpentUsd: summary.draftSpentUsd, draftSpendComplete: summary.draftSpendComplete }, opts);
}

/** @param {any} row @param {any} summary @param {{ home?: string }} opts @returns {0|1} how far the drafting part pushes every other part's index */
function draftingShift(row, summary, opts) {
  return draftingFor(row, summary, opts) ? 1 : 0;
}

/**
 * The run-list row of a run, for the readers below. An IMPORTED run (`<importId>~<runid>`, see importrun.js) is not in
 * the run list: its row is built from the imports file and a checked path inside that bundle's own `runs/` folder
 * (read only, no pid — never live, never resumable from here). `undefined` when no such run.
 * @param {string} runid
 * @param {{ home?: string }} opts
 * @returns {any}
 */
function findRunRow(runid, opts) {
  const imp = parseImportedRunId(runid);
  if (imp) {
    const bundle = readImports(opts.home).rows.find((x) => x.id === imp.importId);
    const spine = bundle ? safeSpinePath(bundle.dir, imp.runid) : null;
    if (!bundle || !spine) return undefined;
    return { runid, job: bundle.job, at: spineStartedAt(spine), via: 'import', spine, patient: null };
  }
  return readRunList(opts).rows.find((r) => r && r.runid === runid);
}

/**
 * T Part 7 — `detail.schedule`: `{scheduled, canSchedule, words, text?, next?, nextRed?}` from the schedule door's ONE read of the
 * schedule files and ledger (A.12). `waitingRunNo` = the job's NEWEST run when it waits for the person's Accept: ONE spine parse,
 * never a run context per run. A job that cannot be read has no schedule block.
 * @param {string} job @param {any[]} rows the run list @param {Map<string, number>} nos @param {{ schedules?: ReturnType<typeof createScheduleDoor>, now?: () => number }} opts
 */
function scheduleDetailFor(job, rows, nos, opts) {
  try {
    const door = /** @type {ReturnType<typeof createScheduleDoor>} */ (opts.schedules);
    let newest = null;
    for (const r of rows) if (r && r.job === job && (newest === null || newestFirst(r, newest) <= 0)) newest = r;
    let waitingRunNo = null;
    if (newest && existsSync(newest.spine) && door.readSchedule(job) && !runIsAlive(newest)) {
      const records = readSpine(newest.spine, 'view').records;
      if (doorWaiting(records, { now: opts.now })) waitingRunNo = nos.get(newest.runid) ?? null;
    }
    return door.view(job, { waitingRunNo });
  } catch { return null; }
}

/**
 * The record `trigger.json` a SCHEDULED start wrote beside its signed spec (why the run started), or null for every hand run.
 * @param {{ spine: string }} row @returns {any|null}
 */
function triggerRecordOf(row) {
  const near = sourceNearSpine(row.spine);
  if (!near.specPath) return null;
  try { return JSON.parse(readFileSync(join(dirname(near.specPath), 'trigger.json'), 'utf8')); } catch { return null; }
}

/**
 * T Part 8 — what the Accept route needs: the run's row, whether its runner is alive, whether it waits at its review door
 * ({@link doorWaiting}), and the signed spec it was judged by (the file and hash `run-u --door --approve` takes).
 * @param {string} runid @param {{ home?: string, now?: () => number }} opts
 * @returns {{row: any, live: boolean, waiting: boolean, specPath: string|null, specHash: string|null}|null}
 */
export function getAcceptContext(runid, opts = {}) {
  const row = findRunRow(runid, opts);
  if (!row || row.via === 'import') return null;
  if (!existsSync(row.spine)) return { row, live: runIsAlive(row), waiting: false, specPath: null, specHash: null };
  const records = readSpine(row.spine, 'view').records;
  const signed = signedSpecForRun(row, records);
  return { row, live: runIsAlive(row), waiting: doorWaiting(records, { now: opts.now }), specPath: signed ? signed.specPath : null, specHash: signed ? signed.specHash : null };
}

// ── PRD v1.107 Part 6: the Result tab (rubric jobs only) ─────────────────────────────────────────────────────────────────────────────




/**
 * THE reading of what a run CHECKED (src/runread.js `checksOf`), for one run row: the signed spec in hand, and the fence's OLD-RUN fallback (the gate-audit sidecar scoped by the run's windows) asked only when no leg wrote a `fence` record.
 * @param {{spine: string, patient: string|null}} row @param {any[]} records @param {any} spec
 */
function checksReadOf(row, records, spec) {
  return readChecks(records, null, { spec, auditBlocked: () => { const rows = scopedAuditRows(row, records); return rows === null ? null : writesBlocked(rows); } });
}

/** what the Result tab's open door asks, after the door's own head words */
export const RESULT_DOOR_ASK = 'the checks passed; is this what you wanted?';

/** the two sentences for a delivered file that is no longer what the run wrote (code-owned, one spelling) */
export const RESULT_FILE_GONE = refusalWords('panel-reply', 'file-gone', {});
export const RESULT_FILE_CHANGED = refusalWords('panel-reply', 'file-changed', {});
const RESULT_WHY_HEAD = refusalWords('panel-reply', 'why-failed', {});
/** the note for a plain .md saved under a new name because the name paired with its JSON was already taken (code-owned; the page types no words) @param {string} taken */
export const RESULT_MD_RENAMED = (taken) => `saved under a new name because ${taken} was already taken`;
/** the same two states for a red run's file, which is the last one the check read (not a delivered file) */
export const RESULT_JUDGED_GONE = refusalWords('panel-reply', 'judged-gone', {});
export const RESULT_JUDGED_CHANGED = refusalWords('panel-reply', 'judged-changed', {});
/** what a red run's rows are, said once above them */
export const RESULT_JUDGED_NOTE = 'a red run delivers nothing; these rows are the last file the check read';



/** a delivered step file's job line: `steps/<n>-YYYY-MM-DD[-k].json` (copyOut's dated name of `output/steps/<n>.json`), else null */
function stepOfDelivered(path) {
  const m = /^(\d+)-\d{4}-\d{2}-\d{2}(?:-\d+)?\.json$/.exec(basename(path));
  return m ? Number(m[1]) : null;
}


/** the words beside a Result-tab page link: the page is read again from the web, so it can differ from what the run read */
export const RESULT_PAGE_MAY_CHANGE = 'The page may have changed since this run.';

/**
 * The web address each input LABEL was read from, off the run's own `source.json` (`inputs[].url`, written at drafting and rewritten at run start).
 * Only http(s) addresses; a file or repo input has no `url` and so no entry. No source.json beside the run = an empty map (no link, nothing guessed).
 * @param {string} spinePath @returns {Map<string, string>}
 */
function pageUrlsByLabel(spinePath) {
  /** @type {Map<string, string>} */
  const out = new Map();
  const { sourceJsonPath } = sourceNearSpine(spinePath);
  if (sourceJsonPath === null) return out;
  try {
    const m = JSON.parse(readFileSync(sourceJsonPath, 'utf8'));
    for (const r of Array.isArray(m?.inputs) ? m.inputs : []) {
      if (r && typeof r.label === 'string' && typeof r.url === 'string' && isWebUrl(r.url)) out.set(r.label, r.url.trim());
    }
  } catch { /* unreadable record: no link */ }
  return out;
}

/**
 * What a result's check read, from the run's own `rubric-evidence` record (report-only; bareguard 0.25 `full.evidence`), for the proof fold.
 * `null` = no evidence (an old run, a malformed claim, or a quote that is not the one the check read): the page shows the plain quote.
 * `text` is bareguard's normalized quote; `marks` are `[start, end]` UTF-16 offsets into it, sorted, overlaps merged. Which spans: every span the
 * check read EXCEPT a bind-only membership token that is not this claim's (`canon` present, `matched` absent) - hamr 2026-10-19, ruled A.
 * The offsets are bareguard's; nothing here searches the quote for anything.
 * @param {any} ev one `evidence` entry @param {unknown} quote the result's own quote as the file holds it
 * @returns {{text: string, marks: number[][]}|null}
 */
function proofOf(ev, quote) {
  if (!ev || typeof ev.text !== 'string' || !Array.isArray(ev.spans) || typeof quote !== 'string') return null;
  // the entry must be about THIS quote (bareguard's normalization: marks removed, whitespace collapsed, trimmed), else it is another try's
  if (quote.replace(/\*\*|__/g, '').replace(/\s+/g, ' ').trim() !== ev.text) return null;
  const spans = ev.spans
    .filter((/** @type {any} */ sp) => sp && Number.isInteger(sp.start) && Number.isInteger(sp.end) && sp.start >= 0 && sp.end > sp.start && sp.end <= ev.text.length
      && !(sp.canon !== undefined && sp.matched !== true))
    .map((/** @type {any} */ sp) => [sp.start, sp.end])
    .sort((/** @type {number[]} */ x, /** @type {number[]} */ y) => x[0] - y[0] || x[1] - y[1]);
  /** @type {number[][]} */
  const marks = [];
  for (const sp of spans) {
    const last = marks[marks.length - 1];
    if (last && sp[0] < last[1]) last[1] = Math.max(last[1], sp[1]);
    else marks.push([sp[0], sp[1]]);
  }
  return { text: ev.text, marks };
}

/**
 * A money fact's amount exactly as the page wrote it ("144 US dollars", "€344"): the quote's text from the first to the last of the value's own
 * currency/unit/value spans in bareguard's evidence for this claim (a membership token that is not the claim's own is left out). `null` = nothing
 * located, or more than a short run: the caller keeps today's text. Offsets are bareguard's; nothing is searched.
 * @param {any} ev one `evidence` entry (already known to be about this result's quote) @param {number} j the fact's index (bareguard's decide index)
 * @returns {string|null}
 */
function moneyAsRead(ev, j) {
  const own = ev.spans.filter((/** @type {any} */ sp) => sp && sp.decide === j && ['value', 'currency', 'unit'].includes(sp.role)
    && Number.isInteger(sp.start) && Number.isInteger(sp.end) && sp.start >= 0 && sp.end > sp.start && sp.end <= ev.text.length
    && !(sp.canon !== undefined && sp.matched !== true));
  if (own.length === 0) return null;
  const t = ev.text.slice(Math.min(...own.map((/** @type {any} */ sp) => sp.start)), Math.max(...own.map((/** @type {any} */ sp) => sp.end))).trim();
  return t !== '' && t.length <= 40 ? t : null;
}

/** a fact's cell: a money amount in the fact's own signed currency/unit (src/facts.js moneyAs), anything else as the file wrote it */
function resultCell(f, v) {
  const t = cellText(v);
  return f.shape === 'money' && /^\d[\d.,]*$/.test(t.trim()) ? moneyAs(f, t.trim(), true) : t;
}

/** the words after a fact whose limit the person agreed to in a Part 5b look ask */
export const RESULT_YOU_CONFIRMED = '(you confirmed)';

/**
 * The facts of line `n` whose limit came from a Part 5b `agree` answer, read from the drafting session's `human` rows (source 'look', this line,
 * the answer `agree`): the ask proposed `<fact name> <ruleWords>`, and `agree` wrote exactly that as a `~` rule on the line. A fact is confirmed only
 * when that proposal equals what the SIGNED fact says now AND the line's signed `~` rules hold it word for word. No draft log (a Reuse run, a CLI
 * run, a deleted session) = nothing is confirmed; nothing is guessed.
 * @param {any} row @param {any} jobLine the signed job line @param {any} fp the signed fact part @param {{ home?: string, sessionsRoot?: string }} opts
 * @returns {Set<string>} fact names
 */
function confirmedFactNames(row, jobLine, fp, opts) {
  const names = new Set();
  const dir = sessionDirForRow(row, opts);
  if (!dir || !jobLine) return names;
  const written = lineRules(jobLine);
  const humans = readDraftSteps(dir).flatMap((st) => st.humans);
  for (const h of humans) {
    if (h.source !== 'look' || h.line !== jobLine.n || !isAgree(h.answer)) continue;
    const reading = readingOfQuestion(h.question);
    if (reading === null || !written.includes(reading)) continue;
    for (const f of fp.facts) if (f.rule && reading === `${f.name} ${ruleWords(f)}`) names.add(f.name);
  }
  return names;
}

/** a result value as the file wrote it, for a table cell */
function cellText(v) {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

/**
 * Which Result tab a run wears: `'rubric'` (a soft-green run whose signed close has a rubric-step stage: the page-reading tab, unchanged), `'generic'`
 * (any other run that ENDED, green or failed: R7b item 4), or `null` (not ended yet, or died with no `job-end`). ONE owner for the tab's gate
 * ({@link getRunDetailBody}'s `hasResult`) and the route.
 * @param {{ at?: string }} row @param {any[]} records @param {any} spec
 * @returns {'rubric'|'generic'|null}
 */
function resultKindOf(row, records, spec) {
  const start = latestJobStart(records);
  if (checkTypeLabel(typeof start?.verdictType === 'string' ? start.verdictType : null, row.at ?? null) === 'rubric' && rubricStagesOf(spec).length > 0) return 'rubric';
  return currentLegView(records)?.jobEnd ? 'generic' : null;
}

/** the Job type line of a payload, from the ONE owner (src/sourcedefaults.js `jobTypeLine`): `{jobType}` or nothing (a rubric job on files, no spec) @param {any} spec @returns {{jobType?: string}} */
function jobTypePart(spec) {
  const line = jobTypeLine(spec);
  return line === null ? {} : { jobType: line };
}

/** the words of the work box and the diff box, code-owned (one spelling) */
const RESULT_WORK_NOTE = 'shown as text; the merge is yours, no button runs it.';

/**
 * the allowed folder of a write fence entry in plain words: `src/**` is `src/`; an entry this cannot read as a folder or file is `null`
 * @param {string} entry
 */
function scopePrefixOf(entry) {
  const m = /^(.*?)(?:\/\*\*?)?$/.exec(entry);
  const base = m ? m[1] : entry;
  return base !== '' && !/[*?[\]{}]/.test(base) ? base : null;
}

/**
 * The generic Result tab's "What changed" box, from the spine's own `attempt-diff` records (they survive a deleted branch): the LAST edit's diff, every
 * edit behind a fold, and the header numbers counted over every diff the records hold. `null` when the run recorded no edit at all.
 * @param {ReturnType<typeof readOutput>} out what {@link readOutput} read (`diffs`, `changed`) @param {string[]|null} writeScope
 */
function changedOf(out, writeScope) {
  const edits = out ? out.diffs : [];
  if (!out || edits.length === 0) return null;
  const paths = out.changed;
  let plus = 0; let minus = 0; let anyCut = false;
  for (const e of edits) {
    for (const f of e.files) {
      if (f.cut !== null) anyCut = true;
      for (const line of f.diff.split('\n')) {
        if (line.startsWith('+') && !line.startsWith('+++')) plus += 1;
        else if (line.startsWith('-') && !line.startsWith('---')) minus += 1;
      }
    }
  }
  // Result tab A: ONE row per file, +a −r summed over every edit (so the rows add up to the header's numbers), the diff of the file's LAST edit
  /** @type {Map<string, {path: string, plus: number, minus: number, diff: string, cutNote: string|null, binary: boolean}>} */
  const byPath = new Map();
  for (const e of edits) {
    for (const f of e.files) {
      const row = byPath.get(f.path) ?? { path: f.path, plus: 0, minus: 0, diff: '', cutNote: null, binary: false };
      for (const line of f.diff.split('\n')) {
        if (line.startsWith('+') && !line.startsWith('+++')) row.plus += 1;
        else if (line.startsWith('-') && !line.startsWith('---')) row.minus += 1;
      }
      row.diff = f.diff;
      row.cutNote = f.cut === null ? null : `...(${f.cut} more line${f.cut === 1 ? '' : 's'} cut)`;
      byPath.set(f.path, row);
    }
    for (const b of e.binary) if (!byPath.has(b)) byPath.set(b, { path: b, plus: 0, minus: 0, diff: '', cutNote: null, binary: true });
  }
  const shown = paths.length > 4 ? `${paths.slice(0, 4).join(', ')} and ${paths.length - 4} more` : paths.join(', ');
  const head = `${paths.length} file${paths.length === 1 ? '' : 's'} · ${shown} · +${plus} −${minus} lines over ${edits.length} edit${edits.length === 1 ? '' : 's'}`;
  const last = edits[edits.length - 1];
  const cutLines = last.files.reduce((a, f) => a + (f.cut ?? 0), 0);
  const note = [
    edits.length > 1 ? 'the last edit only' : null,
    last.files.some((f) => f.cut !== null) ? `${cutLines} more line${cutLines === 1 ? '' : 's'} cut` : null,
  ].filter(Boolean).join('; ');
  // the fence line: every path the run wrote inside what was allowed, or what lay outside
  let scopeLine = null;
  const prefixes = writeScope ? writeScope.map(scopePrefixOf) : [];
  if (writeScope && writeScope.length > 0 && prefixes.every((x) => x !== null)) {
    const inside = (/** @type {string} */ p) => prefixes.some((x) => p === x || p.startsWith(`${x}/`));
    const outside = paths.filter((p) => !inside(p));
    const allowed = prefixes.map((x) => (writeScope.includes(`${x}/**`) || writeScope.includes(`${x}/*`) ? `${x}/` : x)).join(', ');
    scopeLine = outside.length === 0
      ? refusalWords('result-scope', 'inside', { allowed, count: paths.length })
      : refusalWords('result-scope', 'outside', { allowed, outside: outside.join(', ') });
  }
  return {
    head, files: paths.length, paths, plus, minus, edits: edits.length, anyCut, byFile: [...byPath.values()],
    last: { files: last.files.map((f) => ({ path: f.path, diff: f.diff })), note: note === '' ? null : `...(${note})` },
    all: edits.map((e) => ({ n: e.n, step: e.step, files: e.files.map((f) => ({ path: f.path, diff: f.diff, cutNote: f.cut === null ? null : `...(${f.cut} more line${f.cut === 1 ? '' : 's'} cut)` })) })),
    foldWords: `show every edit of the run (${edits.length})`,
    scopeLine,
  };
}

/**
 * The checks a run's STEPS ran in the loop, for a run the outer close never reached (a strike-ladder cap-halt, a stop): read through the Audit tab's own data owner
 * (`replayRun` parts, worded by {@link enrichPartsWithStageKind} / {@link tryChecksOf}), never a second reader of `check-run` / `exit-eval` records. Each check's standing is its LAST graded
 * try; a name a later step ran again takes that later standing. The in-loop record carries no structured number, so `value`/`baseline` are null (no figure is parsed out of the gap prose);
 * `tries` is how many times the step that ran it tried. `null` when no step ran any check.
 * @param {any[]|null} rawParts the replay parts of the run's CURRENT leg (`checksOf(..).stepParts()`: never the whole spine, so an earlier leg's tries do not merge in) @param {any} spec
 */
function stepChecksOf(rawParts, spec) {
  /** @type {any[]|null|undefined} */
  let parts;
  try { parts = enrichPartsWithStageKind(rawParts ?? [], stageKindMetaFromSpec(spec), spec); } catch { return null; }
  /** @type {Map<string, any>} */
  const byName = new Map();
  for (const p of parts ?? []) {
    if (!p || p.kind !== 'step' || !Array.isArray(p.attempts)) continue;
    const graded = p.attempts.filter((/** @type {any} */ a) => Array.isArray(a.checks) && a.checks.length > 0);
    const last = graded.at(-1);
    if (!last) continue;
    for (const c of last.checks) {
      byName.set(c.name, {
        name: c.name, question: typeof c.question === 'string' && c.question ? c.question : null, passed: c.pass === true,
        status: c.pass === true ? STATUS.passed : STATUS.failed, value: null, baseline: null, direction: null, baselineKind: null,
        notes: null, tries: p.attempts.length,
      });
    }
  }
  const stages = [...byName.values()];
  if (stages.length === 0) return null;
  const ok = stages.filter((s) => s.passed).length;
  return {
    head: `${ok} of ${stages.length} passed · the steps ran them; the close never ran`,
    passed: ok, total: stages.length, allPassed: ok === stages.length, stages, notes: [],
  };
}

/**
 * The Result tab's checks of a repo close that carries the one list (Addendum 2026-11-15 (d)): drawn from the list's rows only, by the Audit's own reader ({@link auditChecksFor}), each with its tag and its OWN result: an `!` stage row its
 * recorded verdict, a `$` guard row its guard stage, the `$` fence row and a fence-kept `~` row the gate's record of the run, a Not checked row none. The head and the counts stay the close's own. A close with no list, or a rubric close, is returned as it was.
 * @param {any} base what {@link checksBoxOf} read @param {any} row @param {any[]} records @param {any} spec @param {{ home?: string, sessionsRoot?: string }} opts @param {ReturnType<typeof readChecks>} c
 */
function repoRowChecks(base, row, records, spec, opts, c) {
  const cd = spec?.closeDecl;
  if (!base || !carriesOneList(cd) || (Array.isArray(cd.stages) ? cd.stages : []).some((/** @type {any} */ x) => x && x.kind === 'rubric-step')) return base;
  const ac = auditChecksFor(row, records, spec, opts, c);
  if (!ac) return base;
  const tag = (/** @type {any} */ by) => (by === 'you' ? '~ [you] ' : by === 'agent' ? '! [agent] ' : by === 'default' ? '$ [default] ' : '');
  const grey = (/** @type {string} */ word) => ({ sign: '\u00b7', word });
  const mk = (/** @type {any} */ r) => {
    const standing = r.result === 'passed' ? { passed: true, notReached: false, status: STATUS.passed }
      : r.result === 'failed' ? { passed: false, notReached: false, status: STATUS.failed }
        : r.result === 'held' ? { passed: true, notReached: false, status: { sign: STATUS.passed.sign, word: String(r.word) } }
          : r.result === 'record-missing' ? { passed: false, notReached: true, status: grey(String(r.word)) }
            : r.result === 'not-reached' ? { passed: false, notReached: true, status: NOT_REACHED }
              : r.result === 'not-checked' ? { passed: false, notReached: true, status: grey('not checked') }
                : { passed: false, notReached: true, status: grey('no result recorded') };
    return { name: r.key ?? r.text, question: `${tag(r.by)}${r.text}`, ...standing, value: null, baseline: null, direction: null, baselineKind: null, notes: typeof r.why === 'string' && r.why ? r.why : null };
  };
  return { ...base, stages: [...ac.checks, ...ac.loose, ...ac.notChecked].map(mk) };
}

/**
 * The generic Result tab's "The checks" box, from the run's FINAL close record (the last `outer-close` or fix-loop staged `close-verdict`): each stage's plain question ({@link stageQuestionText}'s one
 * owner, through the spec's own declaration), its pass/fail word from the status table, and the number the close read. A run the close never reached
 * falls back to the checks its steps ran ({@link stepChecksOf}); `null` when neither exists.
 * @param {NonNullable<ReturnType<typeof readChecks>>} c what {@link readChecks} read @param {any} spec
 */
function checksBoxOf(c, spec) {
  // the run's FINAL close, read through src/runread.js (its one owner of "the final close of the current leg": live runs mwg3pov1, mwvwcxvy)
  if (!c.close) return stepChecksOf(c.stepParts(), spec);
  const kindMeta = stageKindMetaFromSpec(spec);
  const stages = c.stages.map((/** @type {any} */ raw) => {
    const s = attachStageKind(raw, kindMeta);
    const passed = s.verdict === 'satisfied';
    return {
      name: s.name, question: typeof s.question === 'string' && s.question ? s.question : null, passed,
      status: passed ? STATUS.passed : STATUS.failed,
      value: typeof s.value === 'number' ? s.value : null, baseline: typeof s.baseline === 'number' ? s.baseline : null,
      direction: s.direction ?? null, baselineKind: s.baselineKind ?? null,
      notes: typeof s.notes === 'string' && s.notes !== '' ? s.notes : null,
    };
  });
  const ok = stages.filter((/** @type {any} */ s) => s.passed).length;
  // a stage the signed close declares but this LATEST close never reached (it stops at the first red) is "not reached" — never the precheck's old reading; checksOf names them, this adds each one's question and direction
  const unreached = c.notReached.flatMap((/** @type {string} */ name) => {
    const m = kindMeta?.get(name);
    return m ? [{
      name, question: m.question, passed: false, notReached: true, status: NOT_REACHED,
      value: null, baseline: null, direction: m.direction, baselineKind: m.baselineKind, notes: null,
    }] : [];
  });
  const shown = kindMeta ? [...kindMeta.keys()].map((n) => stages.find((/** @type {any} */ s) => s.name === n) ?? unreached.find((u) => u.name === n)).concat(stages.filter((/** @type {any} */ s) => !kindMeta.has(s.name))) : stages;
  return {
    head: `${ok} of ${stages.length} passed${unreached.length ? ` · ${unreached.length} not reached` : ''} · the close ran them after the worker stopped`,
    passed: ok, total: stages.length, notReached: unreached.length, allPassed: ok === stages.length, stages: shown,
    notes: stages.filter((/** @type {any} */ s) => s.notes).map((/** @type {any} */ s) => ({ name: s.name, text: s.notes })),
  };
}

/**
 * The generic Result tab's "The work" box: the run's work branch, but ONLY while that branch still exists in the person's repo (asked of git itself).
 * The merge and delete lines are TEXT; nothing runs them. `null` when the run has no work branch, no repo is known, or the branch is gone.
 * @param {{ spine: string }} row @param {any[]} records
 */
function workOf(row, records) {
  const near = sourceNearSpine(row.spine);
  let repo = null;
  if (near.sourceJsonPath) { try { const m = JSON.parse(readFileSync(near.sourceJsonPath, 'utf8')); if (typeof m?.worktree === 'string' && m.worktree !== '' && typeof m?.repo === 'string') repo = m.repo; } catch { repo = null; } }
  if (repo === null) return null;
  // the branch and its made-from commit are what the run recorded; whether the branch STILL exists is git's live answer (the one git call, inside src/runread.js)
  const land = readOutput(records, null, { repo })?.landing ?? null;
  if (!land || !land.branch || land.tip === null) return null;
  const wt = { repo, branch: land.branch };
  const final = land.tip;
  return {
    branch: wt.branch, finalCommit: final.slice(0, 7), madeFrom: typeof land.base === 'string' ? land.base.slice(0, 7) : null, repo: wt.repo,
    merge: `git merge ${wt.branch}`, drop: `git branch -D ${wt.branch}`, note: RESULT_WORK_NOTE,
  };
}

/**
 * The ticket a run read, from its `job-start` record (`{number, title, url}`), or null. ONE reader: the generic Result tab's ticket box and the ticket grid's row both ask here.
 * @param {any} start the run's `job-start` record @returns {{number: number, title: string|null, url: string|null}|null}
 */
function ticketOfStart(start) {
  const t = start && start.ticket && typeof start.ticket === 'object' ? start.ticket : null;
  if (!t || !Number.isInteger(t.number)) return null;
  return { number: t.number, title: typeof t.title === 'string' ? t.title : null, url: typeof t.url === 'string' && /^https?:\/\//i.test(t.url) ? t.url : null };
}

/** the words of the FINDINGS header's proof line, code-owned (the close's own cite row says each quote was found) */
const RESULT_FINDINGS_CITE = 'each quote found in its file';

/** how many words of a finding's why its closed row shows */
const FINDING_SHORT_WORDS = 8;

/**
 * The words of a finding's CLOSED row, cut in code (never by CSS width): `base` = the file's basename; `at` = the line its quote starts on, from the record (found by code with the cite's own matcher when the run ended;
 * absent on an older record, then the row shows the name alone); `short` = the first words of the why on a word boundary, then `…` only when words were cut.
 * @param {any} x one record item @returns {{base: string, at: number|null, short: string}}
 */
function findingRowWords(x) {
  const words = (typeof x.why === 'string' ? x.why : '').split(/\s+/).filter((w) => w !== '');
  return {
    base: itemPath(x.file).split('/').pop() || x.file,
    at: Number.isInteger(x.at) && x.at > 0 ? x.at : null,
    short: words.slice(0, FINDING_SHORT_WORDS).join(' ') + (words.length > FINDING_SHORT_WORDS ? '\u2026' : ''),
  };
}

/**
 * Result tab A, FINDINGS: what the close passed, from the run's own `review-findings` records (src/reviewfindings.js; report only), never from the run folder.
 * One entry per item in line order; `base`/`at`/`short` = the closed row's words (`findingRowWords`). `cite` = the words of the close's own cite row when EVERY review line's cite row passed, else null. `null` when the run has no record (an older run, a red run): the page then draws today's tab.
 * @param {ReturnType<typeof readOutput>} out what {@link readOutput} read (`findings`) @param {ReturnType<typeof readChecks>} c what {@link readChecks} read (`rows`)
 */
function findingsOf(out, c) {
  if (!out || !c) return null;
  const byLine = out.findings?.byLine ?? new Map();
  if (byLine.size === 0) return null;
  const lines = [...byLine.keys()].sort((a, b) => a - b);
  const rowRes = c.rows;
  const items = lines.flatMap((n) => byLine.get(n).items.filter((/** @type {any} */ x) => x && typeof x.file === 'string').map((/** @type {any} */ x) => ({
    line: n, file: x.file, quote: typeof x.quote === 'string' ? x.quote : '', why: typeof x.why === 'string' ? x.why : '', ...findingRowWords(x),
  })));
  const total = lines.reduce((a, n) => a + (Number.isInteger(byLine.get(n).total) ? byLine.get(n).total : byLine.get(n).items.length), 0);
  const cited = lines.every((n) => rowRes.get(`L${n}.$cited`)?.result === 'passed');
  return { total, items, cut: total > items.length, cite: cited ? RESULT_FINDINGS_CITE : null };
}

/**
 * Result tab A, THE JOB's extra line for a range or branch review: `covers A..B · N files changed`. The span is the typed one (a branch is diffed against main) when the signed job names it, else the run's recorded
 * ends (short shas); the file count is the review-findings record's (code's own files.txt, read when the line passed). `null` when the run recorded no range on its manifest.
 * @param {{ spine: string }} row @param {any} spec @param {ReturnType<typeof readOutput>} out what {@link readOutput} read (`findings.files`)
 */
function coversOf(row, spec, out) {
  const near = sourceNearSpine(row.spine);
  let range = null;
  if (near.sourceJsonPath) {
    try { range = JSON.parse(readFileSync(near.sourceJsonPath, 'utf8'))?.range ?? null; } catch { range = null; }
  }
  if (!range || typeof range.a !== 'string' || typeof range.b !== 'string') return null;
  const t = rangeTokens(spec?.jobLines)[0];
  const span = t ? (t.kind === 'range' ? `${t.a}..${t.b}` : `main..${t.name}`) : `${range.a.slice(0, 7)}..${range.b.slice(0, 7)}`;
  const n = out?.findings?.files ?? undefined;
  return `covers ${span}${Number.isInteger(n) ? ` \u00B7 ${n} file${n === 1 ? '' : 's'} changed` : ''}`;
}

/**
 * Result tab A, HOW IT RAN: the step count and the try count in words, from the run's own step list (the page draws the chips from the same parts the Run tab's map does). `null` when no step ran.
 * @param {any} detail the run's detail body
 */
function ranOf(detail) {
  const steps = Array.isArray(detail?.steps) ? detail.steps.filter((/** @type {any} */ s) => s && s.synthetic !== true) : [];
  if (steps.length === 0) return null;
  const tries = steps.reduce((/** @type {number} */ a, /** @type {any} */ s) => a + Math.max(1, Array.isArray(s.attempts) ? s.attempts.length : 1), 0);
  return { steps: steps.length, tries, line: `${steps.length} step${steps.length === 1 ? '' : 's'} \u00B7 ${tries} ${tries === 1 ? 'try' : 'tries'}` };
}

/**
 * The generic Result tab (R7b item 4; hamr signed the mockup 2026-11-07) for a run that ENDED and is not a rubric job: five boxes of facts read
 * from the run's own records, plus the ticket a ticket job read. The page draws it; it decides nothing.
 * @param {string} runid @param {any} row @param {any[]} records @param {any} spec @param {any} opts
 */
function genericResultOf(runid, row, records, spec, opts) {
  const start = latestJobStart(records);
  const writeScope = Array.isArray(spec?.writeScope) && spec.writeScope.every((/** @type {any} */ x) => typeof x === 'string') ? spec.writeScope : null;
  const t0 = ticketOfStart(start);
  const ticket = t0 ? { number: t0.number, title: t0.title ?? '', url: t0.url } : null;
  const detail = getRunDetailBody(runid, opts);
  const plan = legsOf(records).at(-1)?.planExecuted ?? null;
  const spentUsd = detail && typeof detail.spentUsd === 'number' ? detail.spentUsd : null;
  const complete = detail ? detail.spendComplete !== false : true;
  const ids = plan ? plan.steps.map((/** @type {any} */ x) => String(x?.id)) : [];
  const replans = plan && Number.isInteger(plan.replans) ? plan.replans : 0;
  const c = checksReadOf(row, records, spec);
  const out = readOutput(records, null);
  return {
    runid,
    kind: 'generic',
    ...jobTypePart(spec),
    job: { asked: jobTextFromSpec(spec) || (typeof start?.goal === 'string' ? start.goal : ''), scope: writeScope, lines: Array.isArray(spec?.jobLines) ? spec.jobLines.filter((/** @type {any} */ l) => l && Number.isInteger(l.n) && typeof l.text === 'string').map((/** @type {any} */ l) => ({ n: l.n, text: l.text, rules: lineRules(l) })) : [] },
    ran: ranOf(detail),
    ticket,
    changed: changedOf(out, writeScope),
    checks: repoRowChecks(c ? checksBoxOf(c, spec) : null, row, records, spec, opts, c),
    work: workOf(row, records),
    run: {
      spent: spentUsd === null ? 'unknown' : `${complete ? '' : 'at least '}${panelMoney2(spentUsd)}`,
      spentNote: spentUsd !== null && !complete ? 'a floor: some rounds were unpriced' : null,
      time: detail && typeof detail.wallMs === 'number' ? duration(detail.wallMs) : 'unknown',
      steps: plan ? `${ids.length} step${ids.length === 1 ? '' : 's'}${ids.length ? ` (${ids.join(', ')})` : ''}, ${replans === 0 ? 'no replan' : `${replans} replan${replans === 1 ? '' : 's'}`}` : null,
    },
    // R8: why the run ended, in the Run tab's own words (`detail.ended.reason`): the ticket grid's opened row says it for a run that did not pass
    endedWords: typeof detail?.ended?.reason === 'string' && detail.ended.reason !== '' ? detail.ended.reason : null,
    ...(detail?.ended?.lineBreak ? { lineBreak: true } : {}),
    door: { head: DOOR_WORDS.waiting.head, ask: RESULT_DOOR_ASK },
  };
}

/**
 * R8 (piece 10): the ticket grid of the job a run belongs to, or `null` when that job is not a Tickets job (no run of it read a ticket) or the run is unknown. ONE row per run of the job, from
 * the run list's own entry (`summarizeRow`: status, needs, money, wall, ending words), the ticket from `job-start` ({@link ticketOfStart}), the checks from {@link checksOf} and the steps from
 * the run's `plan-executed` record. The page opens a row through `GET /api/runs/:runid/result` (the generic payload, one owner): this reads no diff and no branch.
 * @param {string} runid @param {{ home?: string, now?: () => number, schedules?: ReturnType<typeof createScheduleDoor> }} [opts]
 */
export function getJobGrid(runid, opts = {}) {
  const list = readRunList(opts);
  const anchor = list.rows.find((r) => r && r.runid === runid);
  if (!anchor || typeof anchor.job !== 'string') return null;
  const grid = ticketGridOfJob(anchor.job, list, opts);
  return grid === null ? null : { runid, job: anchor.job, ...grid };
}

/**
 * Does this run's own record say it read a ticket? (the run list row's `ticket`, else its `job-start` ticket). The cheap gate before a whole job is read.
 * @param {any} row
 */
function rowReadTicket(row) {
  if (Number.isInteger(row.ticket)) return true;
  if (!existsSync(row.spine)) return false;
  try { return ticketOfStart(latestJobStart(readSpine(row.spine, 'view').records)) !== null; } catch { return false; }
}

/**
 * @param {string} job @param {{rows: any[], events: any[]}} list @param {{ home?: string, now?: () => number, schedules?: ReturnType<typeof createScheduleDoor> }} opts
 */
function ticketGridOfJob(job, list, opts) {
  const mine = list.rows.filter((r) => r && r.job === job);
  if (!mine.some((r) => rowReadTicket(r))) return null;
  const nowMs = clockOf(opts);
  const removals = readNeedsRemovals(opts);
  const nos = runNumbers(list.rows);
  const entries = mine.map((r) => {
    const e = summarizeRow(r, nowMs, removals, list.events);
    /** @type {any[]|null} */
    let records = null;
    if (existsSync(r.spine)) { try { records = readSpine(r.spine, 'view').records; } catch { records = null; } }
    const startRec = records ? latestJobStart(records) : null;
    const t = records ? ticketOfStart(startRec) : null;
    const rc = records ? readChecks(records, null, { spec: resolveSpecForRow(r) }) : null;
    const checks = rc ? checksBoxOf(rc, resolveSpecForRow(r)) : null;
    const plan = records ? (legsOf(records).at(-1)?.planExecuted ?? null) : null;
    const status = e.status ?? { key: 'failed', ...STATUS.failed };
    return {
      runId: r.runid, runNo: nos.get(r.runid) ?? null, at: atMs(r),
      statusKey: status.key, sign: status.sign, word: status.word, needs: e.needs ?? null,
      unsure: filterUnsure({ filter: startRec?.ticketFilter }),
      number: t ? t.number : (Number.isInteger(r.ticket) ? r.ticket : null), title: t ? t.title : null, url: t ? t.url : null,
      steps: plan ? { done: plan.steps.filter((/** @type {any} */ x) => isReusableGreen(x?.outcome)).length, total: plan.steps.length } : null,
      checks: checks ? { passed: checks.passed, total: checks.total } : null,
      spentUsd: typeof e.spentUsd === 'number' ? e.spentUsd : null, spendComplete: e.spendComplete === true, spendFloorUsd: typeof e.spendFloorUsd === 'number' ? e.spendFloorUsd : null,
      wall: typeof e.wall === 'string' && e.wall !== '' ? e.wall : null,
      reason: typeof e.endedLine === 'string' && e.endedLine !== '' ? e.endedLine : (e.fileMissing === true ? refusalWords('run-row', 'log-gone', {}) : null),
    };
  });
  let scheduleLine = null;
  try {
    const v = opts.schedules ? opts.schedules.view(job) : null;
    if (v && v.scheduled === true && typeof v.text === 'string') scheduleLine = `${v.text} · looks every ${TICKET_LOOK_MS / 60_000} min`;
  } catch { scheduleLine = null; }
  return buildJobGrid({ entries, scheduleLine });
}

/**
 * Is ticket `number` a skipped ticket of `job` that nobody has run since? The ONE check behind `POST /api/author/ticket-anyway`: the grid's own skipped row says so.
 * @param {string} job @param {number} number @param {{ home?: string, now?: () => number }} [opts]
 */
export function isSkippedTicket(job, number, opts = {}) {
  return skippedRunOf(job, number, opts) !== null;
}

/**
 * The run id of the skipped row {@link isSkippedTicket} means (the newest one of that ticket, with Run it anyway on it), or null. The no-schedule "Run it anyway" (am3) starts from that
 * run's own saved signed job.
 * @param {string} job @param {number} number @param {{ home?: string, now?: () => number }} [opts]
 */
export function skippedRunOf(job, number, opts = {}) {
  const list = readRunList(opts);
  const grid = ticketGridOfJob(job, list, opts);
  if (grid === null) return null;
  const skip = grid.groups.find((g) => g.key === 'skip');
  return skip?.rows.find((r) => r.number === number && r.anyway === true)?.runId ?? null;
}

/**
 * `GET /api/runs/:runid/result` — the Result tab: for each rubric job line, its words and `~` rules from the signed spec, the facts it requires
 * (worded by {@link factSentence}), and — read from the run's own delivered step file, sha256-checked against its `destination-written`
 * record — one row per result with each fact's cell. `passed` is read from the run's own `check-run` record; the tab never re-decides. A red run
 * delivers nothing, so it has no rows: it carries the check's own first gap instead. `null` = no such run or no result tab for it.
 * Every OTHER job (R7b item 4) that ENDED gets the generic payload from {@link genericResultOf} (`kind: 'generic'`); the rubric payload below is
 * untouched and carries no `kind`.
 * @param {string} runid @param {{ home?: string }} opts
 */
export function getRunResult(runid, /** @type {{ home?: string, sessionsRoot?: string }} */ opts = {}) {
  const row = findRunRow(runid, opts);
  if (!row || row.via === 'import' || !existsSync(row.spine)) return null;
  const records = readSpine(row.spine, 'view').records;
  const spec = resolveSpecForRow(row);
  const kind = resultKindOf(row, records, spec);
  if (kind === 'generic') return genericResultOf(runid, row, records, spec, opts);
  if (kind === null) return null;
  const stages = rubricStagesOf(spec);
  const c = checksReadOf(row, records, spec);
  const box = c ? checksBoxOf(c, spec) : null;
  const out0 = readOutput(records, null, { read: true });
  const delivered = out0 ? out0.delivered : [];
  const read = delivered.map((d) => ({ state: d.state, buf: d.content }));
  const mdFiles = delivered.flatMap((d, i) => (d.path.toLowerCase().endsWith('.md')
    ? [{ i, name: basename(d.path), state: read[i].state, words: read[i].state === 'gone' ? RESULT_FILE_GONE : (read[i].state === 'changed' ? RESULT_FILE_CHANGED : null), ...(d.pairedTaken ? { note: RESULT_MD_RENAMED(basename(d.pairedTaken)) } : {}) }] : []));
  const jobLines = Array.isArray(spec?.jobLines) ? spec.jobLines : [];
  // Not checked, split by the line the SIGNED plan ties each item to: a refusal carries its line (closeDecl.refused[].line, planFromSpec's
  // `lines[].refused`), a prose step carries its stage's step. What the plan ties to no line stays in `notChecked` (the bottom). Together they are
  // exactly the Job tab's items (its per-line "not checked" rows plus its Not checked fold) — never a second spelling.
  const ledgerDir = sessionDirForRow(row, opts);
  const plan = planFromSpec(spec, ledgerDir ? readDraftLedger(ledgerDir) : null, { signed: true });
  const proseByLine = proseNotCheckedItems(spec?.closeDecl);
  const prosePool = proseByLine.map((i) => i.text);
  const tiedToLine = (/** @type {number} */ n) => [...(plan.lines.find((l) => l.n === n)?.refused ?? []), ...proseByLine.filter((i) => i.line === n).map((i) => i.text)];
  const bottom = [...plan.notChecked];
  for (const t of prosePool) { const k = bottom.indexOf(t); if (k >= 0) bottom.splice(k, 1); }
  const pageUrls = pageUrlsByLabel(row.spine);
  const greenEnd = isReusableGreen(currentLegView(records)?.outcome);
  const lines = stages.map((/** @type {any} */ st) => {
    const n = st.params.step;
    const jl = jobLines.find((/** @type {any} */ l) => l && l.n === n) ?? null;
    const fp = factPartOf(st.params);
    const di = delivered.map((d, i) => ({ d, i })).filter(({ d }) => stepOfDelivered(d.path) === n).pop() ?? null;
    // the line passed when the run ended green and its stage is satisfied in the run's FINAL close (live runs mv5e1ktb, mwgoxy6n: the step-level check-run said none)
    // the standing the Audit box reads for the same record: the final close's stage, else the check the steps ran (one box, one word)
    const standing = box?.stages.find((/** @type {any} */ x) => x.name === st.name && !x.notReached);
    const stageWord = standing === undefined ? undefined : (standing.passed === true ? 'passed' : 'failed');
    const passed = greenEnd && stageWord === 'passed';
    // each row of the line with its OWN mark (piece 4), from the final close's per-row record; a row the record has no result for (an older run) reads the stage's mark
    const rowRes = { results: c?.rows ?? new Map(), unclaimed: c?.unclaimed ?? new Map() };
    const checkRows = (plan.lines.find((l) => l.n === n)?.checks ?? []).map((c) => {
      const got = c.key ? rowRes.results.get(c.key) : undefined;
      return { ...(c.key ? { key: c.key } : {}), text: c.name, by: c.by ?? null, result: got ? (got.result === 'unread' ? 'none' : got.result) : (passed ? 'passed' : (stageWord === 'failed' ? 'failed' : 'none')), ...(got?.why ? { why: got.why } : {}) };
    });
    /** @type {any} */
    const out = {
      checkRows,
      unclaimed: rowRes.unclaimed.get(n) ?? [],
      notChecked: tiedToLine(n),
      ...(plan.notCheckedBy ? { notCheckedBy: plan.notCheckedBy } : {}),
      n, text: jl && typeof jl.text === 'string' ? jl.text : '', rules: jl ? lineRules(jl) : [], kind: fp ? 'facts' : 'text', passed,
      file: di ? { i: di.i, state: read[di.i].state, words: read[di.i].state === 'gone' ? RESULT_FILE_GONE : (read[di.i].state === 'changed' ? RESULT_FILE_CHANGED : null) } : null,
    };
    let obj = null;
    if (di && read[di.i].buf) { try { obj = JSON.parse(/** @type {Buffer} */ (read[di.i].buf).toString('utf8')); } catch { obj = null; } }
    if (!di && !greenEnd) {
      // a red run: the last file the check judged (never a ✓: `passed` is false for it)
      const j = c ? c.judged(n, treeRootForRun(row)) : { state: /** @type {'none'} */ ('none'), buf: null };
      if (j.state !== 'none') {
        out.file = { i: null, state: j.state, words: j.state === 'gone' ? RESULT_JUDGED_GONE : (j.state === 'changed' ? RESULT_JUDGED_CHANGED : null), judged: true, note: RESULT_JUDGED_NOTE };
        if (j.buf) { try { obj = JSON.parse(j.buf.toString('utf8')); } catch { obj = null; } }
      }
    } else if (di && !read[di.i].buf) {
      // the delivered file is gone or changed: that is said ONCE, in the Saved card. The line shows the rows of the file the check read, if the
      // run's own tree still holds exactly it (sha256 against the output-judged record), else the page says there is no saved result to show
      const j = c ? c.judged(n, treeRootForRun(row)) : { state: /** @type {'none'} */ ('none'), buf: null };
      if (j.buf) { try { obj = JSON.parse(j.buf.toString('utf8')); out.fromCheck = true; } catch { obj = null; } }
    }
    // S5: a passed check of a sheet line says what was found (the claim's own count or value, never a cell's text); a failed one keeps bareguard's gap words in `why`
    const sheetPart = Array.isArray(st.params.parts) ? st.params.parts.find((/** @type {any} */ p) => p && p.class === 'sheet' && Array.isArray(p.checks)) : null;
    if (sheetPart && obj && typeof obj === 'object' && obj.claims && typeof obj.claims === 'object') {
      const idOf = new Map(sheetRowsOf({ stages: [st] }, jobLines).filter((x) => x.id !== undefined).reverse().map((x) => [x.key, x.id]));
      out.checkRows = out.checkRows.map((/** @type {any} */ r) => {
        const check = r.key && r.result === 'passed' ? sheetPart.checks.find((/** @type {any} */ c) => c && c.id === idOf.get(r.key)) : null;
        return check ? { ...r, found: sheetFoundLine(check, obj.claims) } : r;
      });
    }
    // shape jobs (signed mock A): a shape line's answer is a GRID (items as rows, the signed fields as columns); the model is src/shaperesult.js's, read from the file the check judged and the close's recorded item reds
    const shapePart = shapePartOf(st.params);
    if (shapePart) {
      out.kind = 'shape';
      const results = obj && typeof obj === 'object' && Array.isArray(obj.results) ? obj.results : null;
      out.shape = results === null ? null : shapeResultModel({ part: shapePart, results, reds: c?.shapeItems.get(st.name) ?? [], rules: jl ? lineRules(jl) : [] });
      out.notChecked = out.notChecked.map((/** @type {string} */ t) => (t.includes(SHAPE_TRUTH_WORDS) ? SHAPE_TRUTH_WORDS : t));
      out.notCheckedBy = { ...(plan.notCheckedBy ?? {}), [SHAPE_TRUTH_WORDS]: 'default' };
    } else if (fp) {
      out.source = fp.source;
      out.page = pageUrls.get(fp.source) ?? null;
      const confirmed = confirmedFactNames(row, jl, fp, opts);
      out.facts = fp.facts.map((/** @type {any} */ f) => ({
        name: f.name, kind: f.shape === 'phrase' ? 'phrase' : 'value', sentence: factSentence(f, fp.source),
        ...(confirmed.has(f.name) ? { note: RESULT_YOU_CONFIRMED } : {}),
      }));
      const results = obj && Array.isArray(obj.results) ? obj.results : null;
      // what the check read, from the run's last `rubric-evidence` record for this line (the claim index IS the result's index in `results[]`)
      const evRec = c?.evidence(n) ?? null;
      const evCheck = `p${st.params.parts.indexOf(fp) + 1}-facts`;
      out.rows = results === null ? null : results.map((/** @type {any} */ r, /** @type {number} */ k) => {
        const values = r && typeof r === 'object' && r.values && typeof r.values === 'object' ? r.values : {};
        const quote = r && typeof r === 'object' && typeof r.quote === 'string' ? r.quote : '';
        const ev = evRec ? evRec.evidence.find((/** @type {any} */ e) => e && e.check === evCheck && e.claim === k) : null;
        const proof = proofOf(ev, quote);
        return {
          n: k + 1,
          quote,
          ...(proof ? { proof } : {}),
          // a money amount is shown the way the check read it off the page; without evidence (or nothing located) it is the fact's own spelling
          cells: fp.facts.map((/** @type {any} */ f, /** @type {number} */ j) => (f.shape === 'phrase' ? (Array.isArray(f.anyOf) ? `one of the words ${quotedWords(f.anyOf)}` : String(f.phrase))
            : ((f.shape === 'money' && proof ? moneyAsRead(ev, j) : null) ?? resultCell(f, values[f.name])))),
        };
      });
    } else if (obj && typeof obj === 'object') {
      out.answer = typeof obj.text === 'string' ? obj.text : null;
      const cites = obj.cites && typeof obj.cites === 'object' ? obj.cites : {};
      out.cites = Object.entries(cites).filter(([, list]) => Array.isArray(list)).map(([label, list]) => ({
        label,
        items: /** @type {any[]} */ (list).map((c) => ({ claim: cellText(c?.claim), quote: cellText(c?.quote) })),
      }));
    }
    return out;
  });
  const end = currentLegView(records)?.jobEnd ?? null;
  // a run that did not end green delivered nothing: say the check's own first gap (the Audit's try line words), never rows
  let gap = null;
  if (!end || !isReusableGreen(end.outcome)) {
    const bad = c?.redCheck ?? null;
    const g = bad ? gapOneLine(bad.detail) : null;
    // M24 am5: `forLine` = the job line whose step failed (one owner: runread.js redLine), only when that line has a box here; else null and the note stays under the boxes
    gap = g ? { head: RESULT_WHY_HEAD, line: g.line, more: g.more, moreText: g.more > 0 ? `(+${g.more} more)` : null, forLine: lines.some((/** @type {any} */ l) => l.n === c?.redLine) ? c?.redLine : null } : null;
  }
  // the distinct web pages the results read, in line order: ONE = the page draws a single link at the top, 2+ = each line carries its own `page`
  const pages = [...new Set(lines.map((/** @type {any} */ l) => l.page).filter((/** @type {any} */ u) => typeof u === 'string'))];
  // Result tab A (hamr 2026-11-21): what the run was and how it ran, and, for a review that passed, its findings from the spine's own record (no run folder)
  const findings = sourceOf(spec?.closeDecl) === 'repo' ? findingsOf(out0, c) : null;
  const covers = findings === null ? null : coversOf(row, spec, out0);
  return {
    runid,
    ...jobTypePart(spec),
    ...(findings === null ? {} : { ran: ranOf(getRunDetailBody(runid, opts)), findings }),
    ...(covers === null ? {} : { covers }),
    lines,
    pages,
    pageNote: pages.length ? RESULT_PAGE_MAY_CHANGE : null,
    notChecked: bottom,
    ...(plan.notCheckedBy ? { notCheckedBy: plan.notCheckedBy } : {}),
    readNotes: plan.readNotes,
    // the door's words, from the one table (src/panel/status.js DOOR_WORDS); the page types none of them
    door: { head: DOOR_WORDS.waiting.head, ask: RESULT_DOOR_ASK },
    delivered: delivered.map((d, i) => ({
      i, path: d.path, name: basename(d.path), bytes: d.bytes, state: read[i].state,
      words: read[i].state === 'gone' ? RESULT_FILE_GONE : (read[i].state === 'changed' ? RESULT_FILE_CHANGED : null),
    })),
    // MD3: the plain text files delivered beside the step files (their own `delivered` entries, same states and words); absent when the run delivered none (a red or an old run)
    ...(mdFiles.length ? { md: mdFiles } : {}),
    gap,
  };
}

/** download content types by extension; anything else is plain bytes */
const DOWNLOAD_TYPES = { '.json': 'application/json', '.md': 'text/plain', '.txt': 'text/plain', '.csv': 'text/csv' };

/**
 * `GET /api/runs/:runid/download?i=<n>` — delivered file `n` (an index into the run's own `destination-written` list), or why not. The path is
 * the record's, never the request's; the sha256 must still match the record. `view` (`?view=1`, MD3): a `.md` / `.txt` file is served inline (opens in the tab), any other file stays an attachment.
 * @param {string} runid @param {unknown} index @param {{ home?: string }} opts @param {boolean} [view]
 * @returns {{ok: true, name: string, type: string, buf: Buffer, inline: boolean}|{ok: false, code: number, error: string}}
 */
export function getRunDownload(runid, index, opts = {}, view = false) {
  const row = findRunRow(runid, opts);
  if (!row || row.via === 'import' || !existsSync(row.spine)) return { ok: false, code: 404, error: refusalWords('panel-reply', 'no-such-run', {}) };
  const delivered = readOutput(readSpine(row.spine, 'view').records, null)?.delivered ?? [];
  const i = typeof index === 'string' && /^\d{1,6}$/.test(index) ? Number(index) : -1;
  if (i < 0 || i >= delivered.length) return { ok: false, code: 404, error: refusalWords('panel-reply', 'no-such-file', {}) };
  const got = fileState(delivered[i]);
  if (got.state !== 'ok') return { ok: false, code: 409, error: got.state === 'gone' ? RESULT_FILE_GONE : RESULT_FILE_CHANGED };
  const name = basename(delivered[i].path);
  const ext = name.includes('.') ? name.slice(name.lastIndexOf('.')).toLowerCase() : '';
  return { ok: true, name, type: Object.hasOwn(DOWNLOAD_TYPES, ext) ? /** @type {Record<string,string>} */ (DOWNLOAD_TYPES)[ext] : 'application/octet-stream', buf: got.buf, inline: view && (ext === '.md' || ext === '.txt') };
}

/**
 * `GET /api/runs/:runid` — the full replay for the Run tab: steps (or
 * iterations), counters, summary-box fields. Looks `runid` up in the run
 * list FIRST and reads only the path stored there (path safety — see file
 * header); `null` when the runid is not in the list at all (caller renders
 * 404).
 * @param {string} runid
 * @param {{ home?: string, schedules?: ReturnType<typeof createScheduleDoor>, now?: () => number }} [opts]
 * @returns {any|null}
 */
export function getRunDetail(runid, opts = {}) {
  const d = getRunDetailBody(runid, opts);
  if (!d) return d;
  const { rows, events } = readRunList(opts);
  const nos = runNumbers(rows);
  const runNo = nos.get(runid);
  // T Part 7: what the Run tab shows of the job's schedule — the SERVER decides every state and word (the page works out nothing)
  const schedule = opts.schedules && typeof d.job === 'string' ? scheduleDetailFor(d.job, rows, nos, opts) : null;
  const extra = opts.schedules && typeof d.job === 'string' ? scheduleExtrasFor(runid, d.job, rows, events, nos, opts, schedule) : {};
  return { ...d, ...(runNo === undefined ? {} : { runNo }), ...(schedule ? { schedule: extra.schedule ?? schedule } : {}), ...(extra.audit ?? {}) };
}

/**
 * Aligned with fwdloop M9 am7: the SCHEDULE row's second line and the Audit's schedule rows, made on the server from the door's data.
 * `schedule` = the door's view with `line2`, `problem` (and no raw ledger row); `audit` = `{scheduleSection}` or, for a run a cancelled schedule started, `{startedAudit}`.
 * @param {string} runid @param {string} job @param {any[]} rows @param {any[]} events @param {Map<string, number>} nos @param {any} opts @param {any} view
 * @returns {{schedule?: any, audit?: {startedAudit?: string, scheduleSection?: any}}}
 */
function scheduleExtrasFor(runid, job, rows, events, nos, opts, view) {
  try {
    const door = /** @type {ReturnType<typeof createScheduleDoor>} */ (opts.schedules);
    /** @type {any} */
    let schedule;
    if (view) {
      const { lastRow, nextWords, accept, ...rest } = view;
      schedule = { ...rest, line2: null };
      if (view.scheduled) {
        let lastWords = null;
        if (lastRow) {
          if (lastRow.kind === 'started') {
            const mine = rows.filter((r) => r && r.job === job).sort(newestFirst).slice(0, 25);
            let hit = null; let fallback = null;
            for (const r of mine) {
              const rec = triggerRecordOf(r);
              if (!rec) continue;
              if (fallback === null) fallback = { r, rec };
              if (rec.sessionId && rec.sessionId === lastRow.sessionId) { hit = { r, rec }; break; }
            }
            const got = hit ?? fallback;
            const no = got ? nos.get(got.r.runid) : undefined;
            // events: a fire refused at the run-start fetch has no spine, only its settled event; without them it has no status word
            const word = got ? summarizeRow(got.r, Date.now(), undefined, events).status?.word : undefined;
            lastWords = `last ${dateTimeWords(Number(lastRow.at))}${no ? ` · run-${no}` : ''}${word ? ` · ${word}` : ''}${got?.rec.catchUp === true ? ' · catch-up' : ''}`;
          } else {
            lastWords = `last ${dateTimeWords(Number(lastRow.at))} · ${skippedWords(lastRow, true)}`;
          }
        }
        // R7: a schedule signed with the job says only that it waits (and a run waiting for the Accept, which is what a rubric job waits for)
        schedule.line2 = (view.waiting === true ? [accept ? SCHEDULE_WORDS.acceptWaiting : null, nextWords] : [lastWords ?? 'no run yet', accept ? SCHEDULE_WORDS.acceptWaiting : null, nextWords]).filter(Boolean).join(' · ');
      }
    }
    const row = rows.find((r) => r && r.runid === runid);
    const rec = row ? triggerRecordOf(row) : null;
    const cur = door.readSchedule(job);
    if (!cur) {
      // no schedule now: a run a cancelled schedule started keeps its one old line; a hand run has nothing
      const origin = rec ? (rec.originRunid ?? null) : null;
      return { ...(schedule ? { schedule } : {}), audit: rec ? { startedAudit: startedAuditWords(rec, origin ? (nos.get(origin) ?? null) : null) } : {} };
    }
    // RULED 2026-10-15 (v1.104): ONE `schedule` section on every run of a job that has a schedule now, folded when the page opens
    const originNo = nos.get(cur.originRunid) ?? null;
    const tries = door.skippedFor(job);
    const running = rows.some((r) => r && r.job === job && r.via !== 'import' && runIsAlive(r));
    const { sign, word } = scheduleSignFor({ running, red: !!(view && view.problem) });
    const words = scheduledWords(cur.trigger, door.userHome);
    const head = [lowerFirst(words ?? ''), originNo === null ? null : `from run-${originNo}`, door.isWaiting(job) ? lowerFirst(SCHEDULE_WORDS.waiting) : null, triesTailWords(tries.length) || null].filter(Boolean).join(' · ');
    const startedAt = row ? atMs(row) : null;
    const when = row ? (startedAt === null ? 'unknown' : dateTimeWords(startedAt)) : '';
    const thisRun = rec ? sectionThisRunWords(rec) : `by hand.${runid === cur.originRunid ? ' The schedule was set from this run.' : ''}`;
    const shown = tries.slice(0, 7).map((x, i) => ({ label: i === 0 ? 'tries' : '', text: x.line }));
    const lost = door.skippedLines(job);
    const lostRow = lost > 0 ? [{ label: 'note', text: refusalWords('jsonl-read', 'store-note', { skipped: lost, store: 'schedule' }) }] : [];
    const scheduleSection = {
      title: SCHEDULE_WORDS.scheduleGroup, sign, word, head,
      rows: [{ label: 'this run', text: `${when}  ${thisRun}` }, ...(shown.length > 0 ? shown : [{ label: 'tries', text: 'none' }]), ...lostRow],
    };
    return { ...(schedule ? { schedule } : {}), audit: { scheduleSection } };
  } catch { return {}; }
}

/**
 * @param {string} runid
 * @param {{ home?: string, now?: () => number }} opts
 * @returns {any|null}
 */
function getRunDetailBody(runid, opts) {
  const row = findRunRow(runid, opts);
  if (!row) return null;
  if (!existsSync(row.spine)) {
    const { events: settledEvents } = readRunList(opts);
    const refusal = refusalWordsOf(settledEvents, row);
    if (refusal !== null) return refusedStub(row, refusal, 'refused-before-start', neverRanPlan(settledEvents, row));
    const skipped = skipWordsOf(settledEvents, row);
    if (skipped !== null) return refusedStub(row, skipped, 'skipped', neverRanPlan(settledEvents, row));
    if (runIsAlive(row)) return startingStub(row);
    return {
      runid, job: row.job, at: row.at, via: row.via, fileMissing: true,
    };
  }
  // build item 7 (2026-09-28): resolve the audit path through the ONE
  // shared resolver (`resolveAuditPathsForRow`, already the sole owner for
  // `scopedBehaviour`/`getRunAudit`) BEFORE calling `replayOne`, and hand it
  // the result — otherwise `replayOne`'s own internal resolution only ever
  // finds the FINISHED-run convention, so a still-LIVE run's part-level
  // `byTool`/`toolCalls` (summary.parts, read from `replayRun`) read
  // "unknown" even though the SAME run's Run-tab tools/cache summary and
  // Audit tab (both driven through `resolveAuditPathsForRow` already) can
  // see the during-run sidecar just fine.
  const rawSpine = readSpine(row.spine, 'view');
  const rawSpineRecords = rawSpine.records;
  const auditPaths = resolveAuditPathsForRow(row, rawSpineRecords);
  const summary = replayOne(row.spine, { auditPathOverride: auditPaths.length > 0 ? auditPaths : null });
  const timelineKind = summary.timelineKind;
  // the drafting part (see draftingFor) heads the parts list; the enrichment below touches the spine's own parts only
  const draftingPartHere = draftingFor(row, summary, opts);
  const draftingShiftHere = draftingShift(row, summary, opts);
  const specForParts = resolveSpecForRow(row);
  // the memory and the learnings each part was handed, placed where they were passed on (src/panel/handed.js)
  const handed = attachLearnings(
    attachMemos(enrichPartsWithStageKind(summary.parts, stageKindMetaFromSpec(specForParts), specForParts), rawSpineRecords),
    draftingPartHere, learningsHanded(rawSpineRecords),
  );
  const enrichedParts = handed.parts;
  const death = deriveDeath(row, rawSpineRecords, summary.outcome);
  const runName = runNameOf(row.job, runNumbers(readRunList(opts).rows).get(row.runid));
  // the export row only for a run export would take — the one rule, `checkExportable`, never a copy of it
  const exportName = checkExportable(row, runName).ok ? runName : null;
  const { ended, resume, status } = endedForRow(row, rawSpineRecords, summary, death, true, exportName, opts.now);

  /** @param {string|null} outcome @param {boolean} isLast */
  const stateFor = (outcome, isLast) => {
    const isGreen = isReusableGreen(outcome) || outcome === 'satisfied';
    if (outcome !== null && outcome !== undefined) return isGreen ? 'done' : 'stopped';
    if (isLast && death.died) return 'died';
    if (isLast && summary.outcome === null) return 'running';
    return 'waiting';
  };

  // item 4 (2026-09-25): a PLAN run keeps one box per step, each carrying its
  // own `attempts` (src/replay.js's new per-step field — one entry per
  // exit-eval that actually ran, reusing that SAME windowing, never a second
  // one). A LOOP-shape run (no step-start at all — an older/non-plan run,
  // `timelineKind:'iterations'`) used to render ONE box PER ITERATION
  // (labelled "1 iteration 1", "2 iteration 2", …, each counted as if it
  // were its own step); it now renders as ONE implicit step whose `attempts`
  // are the run's own iterations, since a loop-shape run's iterations ARE
  // its attempts (there is no separate step layer above them to attach to).
  /** @type {any[]} */
  let steps;
  if (timelineKind === 'iterations') {
    const units = summary.iterations;
    const attempts = units.map((u, idx) => ({
      n: idx + 1,
      iteration: u.iteration,
      outcome: (isReusableGreen(u.verdict) || u.verdict === 'satisfied') ? 'green' : 'red',
    }));
    const rounds = units.reduce((acc, u) => acc + u.rounds, 0);
    const allToolsKnown = units.every((u) => typeof u.toolCalls === 'number');
    const toolCalls = allToolsKnown ? units.reduce((acc, u) => acc + (u.toolCalls ?? 0), 0) : null;
    const allWallKnown = units.every((u) => typeof u.wallMs === 'number');
    const wallMs = allWallKnown ? units.reduce((acc, u) => acc + (u.wallMs ?? 0), 0) : null;
    const unpricedRounds = units.reduce((acc, u) => acc + u.unpricedRounds, 0);
    const spentUsd = unpricedRounds > 0 ? null : units.reduce((acc, u) => acc + (u.spentUsd ?? 0), 0);
    steps = units.length === 0 ? [] : [{
      id: summary.job ?? row.job,
      occurrence: null,
      outcome: summary.outcome,
      state: stateFor(summary.outcome, true),
      rounds,
      toolCalls,
      wallMs,
      spentUsd,
      unpricedRounds,
      checks: null,
      treeChanged: null,
      tripped: units.length ? units[units.length - 1].tripped : null,
      attempts,
    }];
  } else {
    steps = summary.steps.map((u, idx) => {
      const isLast = idx === summary.steps.length - 1;
      return {
        id: u.id,
        occurrence: u.occurrence,
        outcome: u.outcome ?? null,
        state: endKindOfWords(u.stopReason) !== null ? 'stopped' : stateFor(u.outcome, isLast),
        rounds: u.rounds,
        toolCalls: u.toolCalls,
        wallMs: u.wallMs,
        spentUsd: u.spentUsd,
        unpricedRounds: u.unpricedRounds,
        checks: u.checks,
        treeChanged: u.treeChanged,
        tripped: u.tripped,
        attempts: u.attempts,
      };
    });
    // P5-R: a step cut off by its leg's halt and CONTINUED by the next leg is ONE step — the summary counts steps, not
    // parts. The continued part replaces the stopped one in this list (so it is done iff its continuation is), and the
    // two parts' rounds/time/spend/attempts are added up (an unknown figure stays unknown).
    /** @type {any[]} */
    const merged = [];
    summary.steps.forEach((u, idx) => {
      const cur = steps[idx];
      const prev = merged[merged.length - 1];
      if (u.continued === true && prev && prev.id === cur.id) {
        const add = (/** @type {number|null} */ a, /** @type {number|null} */ b) => (typeof a === 'number' && typeof b === 'number' ? a + b : null);
        merged[merged.length - 1] = {
          ...cur,
          occurrence: prev.occurrence,
          rounds: add(prev.rounds, cur.rounds),
          toolCalls: add(prev.toolCalls, cur.toolCalls),
          wallMs: add(prev.wallMs, cur.wallMs),
          spentUsd: add(prev.spentUsd, cur.spentUsd),
          unpricedRounds: (prev.unpricedRounds ?? 0) + (cur.unpricedRounds ?? 0),
          attempts: [...(prev.attempts ?? []), ...(cur.attempts ?? [])].map((a, n) => ({ ...a, n: n + 1 })),
        };
      } else merged.push(cur);
    });
    steps = merged;
  }
  // died before any step/iteration ever started (steps empty — the run was
  // still in scout/planning) — one placeholder box, never an empty map. Its
  // "id" IS the map's own display text (the map renders `String(s.id)`
  // verbatim), so no separate client-side special case is needed for the
  // map. `synthetic: true` marks it as a LABEL, not a real step — F196: it
  // was being counted into "steps: 0 of 1 done" (should read "0 of 0"), and
  // the map box carried a "1" number as if it were a real step 1. The
  // client (index.html) excludes any `synthetic` step from both the summary
  // count and the numbered step-card list; the map keeps the one box but
  // renders it without a leading step number.
  if (death.died && steps.length === 0) {
    steps.push({
      id: 'died during planning',
      occurrence: null,
      outcome: null,
      state: 'died',
      rounds: null,
      toolCalls: null,
      wallMs: null,
      spentUsd: null,
      unpricedRounds: 0,
      checks: null,
      treeChanged: null,
      tripped: null,
      attempts: [],
      synthetic: true,
    });
  }
  // the page draws checks / notChecked / always; `loose` is the Result tab's server-side reader only, never shipped twice
  const checksRead = checksReadOf(row, rawSpineRecords, specForParts);
  const auditChecksAll = auditChecksFor(row, rawSpineRecords, specForParts, opts, checksRead);
  const auditChecks = auditChecksAll === null ? null : { checks: auditChecksAll.checks, notChecked: auditChecksAll.notChecked, always: auditChecksAll.always, lines: auditChecksAll.lines, jobNotChecked: auditChecksAll.jobNotChecked, ...(auditChecksAll.shapeHead ? { shapeHead: auditChecksAll.shapeHead } : {}), ...(auditChecksAll.suggested ? { suggested: auditChecksAll.suggested } : {}) };
  /** the NOW row's words, only while the run is live (null once it ends or when no stretch is being counted) */
  const nowText = row.via !== 'import' && runIsAlive(row) && !death.died && summary.outcome === null ? nowOf(rawSpineRecords, clockOf(opts)) : null;
  return {
    // build item (2026-09-26): the LISTED runid (this function's own
    // `runid` parameter, from `runlist`'s row) is the identity — never
    // `summary.runId`, which `resolveSiblings` derives from the spine
    // FILENAME STEM and silently drops a `~2`-style collision suffix
    // runlist assigns when two spines share a basename in different dirs
    // (getRunAudit/getRunRounds/getRunJob already return the parameter
    // directly; this was the one holdout).
    runid,
    job: summary.job ?? row.job,
    goal: summary.goal,
    checkType: checkTypeLabel(summary.verdictType, row.at),
    checkTypeTitle: checkTypeTitle(summary.verdictType, row.at),
    // the Audit header's Job type line (hamr 2026-11-21): the ONE owner, src/sourcedefaults.js `jobTypeLine`; absent on a rubric job on files
    ...jobTypePart(specForParts),
    model: summary.model,
    provider: summary.provider,
    budgetUsd: summary.budgetUsd,
    glyph: status.sign,
    status,
    // the header's times: when the run started (its list row) and when its last job-end was written (null while live / died)
    startedAt: typeof row.at === 'string' ? row.at : null,
    endedAt: currentLegView(rawSpineRecords)?.endedTs,
    outcome: summary.outcome,
    died: death.died,
    // the why row: a provider fault the Ended block says in plain words reads the same there
    stopReason: death.died ? death.why : (ended && ended.reason === providerFaultWords(summary) ? ended.reason : summary.stopReason),
    // P5 item 1: the Ended block — `{reason, next, line, actions}` (code-owned fixed
    // sentences, {@link endedFor}), `null` while the run is live. `resume` carries the
    // numbers the Resume confirm box prefills (the signed caps, spent so far); `null`
    // whenever Resume is not offered.
    ended,
    // aligned with fwdloop M9 am7: `MM/DD HH:MM · <outcome word> · <reason>` (local end time); null while the run is live
    endedText: (() => {
      const ts = stoppedAtOf(rawSpineRecords, death);
      const ms = ts === null ? NaN : Date.parse(ts);
      return ended && Number.isFinite(ms) ? `${dateTimeWords(ms)} · ${status.word} · ${ended.reason}` : null;
    })(),
    // P5 item 5: is the run's LATEST leg live (the page offers Stop only then), and has a stop been asked for
    // (the request file exists beside the spine) — the page reads "stopping after this turn…" until the leg ends
    live: row.via !== 'import' && runIsAlive(row),
    stopping: row.via !== 'import' && runIsAlive(row) && existsSync(stopFilePath(row.spine)),
    // hamr 2026-11-24 (D1-D2): the NOW row, only while the run is live: "Running your tests · M:SS" / "AI working · M:SS" / "Drafting · M:SS" (see nowOf); null once it ends
    now: nowText,
    // D3: this leg's check-reused line (the words are the table's `check-reused/note`) - the current leg's own `check-reused` record, shown above the NOW text (so only while NOW shows)
    nowReused: nowText ? checkReusedOf(rawSpineRecords) : null,
    // P5-R: the run's legs in order (`after` = how the leg before ended) and the resume count — the Audit tab's
    // dividers and the map's connectors read these; never a second derivation of where a leg starts
    legs: summary.legs,
    // drafting belongs to leg 1: a divider's `beforePart` moves with the parts list it indexes
    legDividers: legDividersFor(rawSpineRecords, summary.parts).map((d) => ({ ...d, beforePart: d.beforePart + draftingShiftHere })),
    resumedCount: Math.max(0, summary.legs.length - 1),
    resume: resume && resume.ok ? {
      budgetUsd: resume.budgetUsd, maxWallMin: resume.maxWallMin, spentUsd: resume.spentUsd, spendComplete: resume.spendComplete,
      wallUsedMs: resume.wallUsedMs,
    } : null,
    spentUsd: summary.spentUsd,
    // draftSpentUsd (hamr's ruling 2026-09-28) — the drafting share of this
    // run's cap, or null when this run carried none. `src/replay.js`'s
    // `moneyWithDraft` is the one place that decides how to render it.
    draftSpentUsd: summary.draftSpentUsd,
    // draftSpendComplete (hamr's ruling 2026-09-28, 2nd addendum) — whether
    // the drafting share above was EXACT; `null` when there is no drafting
    // share to qualify at all. Read by the panel's own `panelMoneyWithDraft`.
    draftSpendComplete: summary.draftSpendComplete,
    // a spend/wall floor summed from real priced rounds/timestamped records
    // present in the file — never null/unknown when at least one priced
    // round exists. `deriveDeath` already returns `null` for both whenever
    // a real job-end WAS reached (the normal `spentUsd`/`wallMs` fields
    // above are the real, complete figures there); build item 6
    // (2026-09-28) widened this from "died runs only" to ALSO cover a
    // genuinely still-running spine, so the Run tab can show a running
    // floor instead of "unknown" while a run is live.
    spendFloorUsd: death.spendFloorUsd,
    wallFloorMs: death.wallFloorMs,
    spendComplete: summary.spendComplete,
    wallMs: summary.wallMs,
    timelineKind,
    steps,
    // scoutPlan/fixLoop (panel build item 1, 2026-09-26): reused VERBATIM off
    // `replayOne`'s own already-computed fields — never a second windowing
    // pass here. Both `null` on the common case (no scout/plan rounds, or the
    // close was satisfied on its first outer-close precheck with no fix loop
    // ever starting) — see src/replay.js's own construction comments.
    scoutPlan: summary.scoutPlan,
    fixLoop: summary.fixLoop,
    // parts (panel build item B/C, 2026-09-26): the ONE ordered part list
    // (`src/replay.js`'s own field, computed once server-side) — drives the
    // Run tab's map+cards and the Audit tab's grouped rows. Passed through
    // VERBATIM (never re-derived client-side) EXCEPT each attempt's own
    // declared-close `stages` array, which gets its per-stage `kind`/
    // `direction`/`baselineKind` attached here (build item, 2026-09-28: the
    // gap 764a9ef named — the signed closeDecl is the only place this lives,
    // and it is not part of `replayOne`'s own spine-derived shape) — see
    // {@link enrichPartsWithStageKind}. `kindMeta` is `null` (every stage
    // passes through unchanged) whenever no spec resolves at all, so the two
    // tabs still never disagree about order/counts/blocked-call figures.
    // a run that DIED (no job-end, runner gone — `death`, decided once above) leaves its last part in flight: that part reads
    // `died`, never the "happened, so passed" default. Replay alone cannot tell died from still running, so the verdict lives here.
    parts: (handed.drafting && Array.isArray(enrichedParts) ? [handed.drafting, ...enrichedParts] : enrichedParts)?.map((p, i, all) => withStatuses(p, i === all.length - 1, status.key, death.died)),
    replans: summary.replans,
    close: summary.close,
    branch: summary.branch,
    date: typeof row.at === 'string' ? row.at.slice(0, 10) : null,
    at: row.at,
    via: row.via,
    skipped: summary.skipped,
    // one plain note when a line of the run's record could not be read: the page shows what it can read, never an empty page (B1)
    spineNote: rawSpine.skipped > 0 ? refusalWords('jsonl-read', 'view-note', { skipped: rawSpine.skipped }) : null,
    // item 7 (2026-09-25), corrected item 2 (2026-09-25): the Run summary's
    // tools/cache rows. `behaviour` is {@link scopedBehaviour} — the SAME
    // gate-audit rows the Audit tab now shows (this run's own job-start..
    // job-end ts window, item 2's fix for a real measured defect: a
    // gate-audit sidecar CAN carry other runs' rows when several spines
    // share one filename — see {@link runAuditWindows}'s doc) — never
    // `replayRun`'s own top-level `summary.behaviour`, which reads the
    // WHOLE sidecar file unscoped and is contaminated on a real archived run
    // (measured: pulselog-person-live-2's mu2p83go reads 142 unscoped tool
    // calls vs 82 once scoped to this run's own window; `bareloop replay`'s
    // CLI output, src/replay.js, still reports the old unscoped figure —
    // untouched here, flagged separately, out of this panel-only fix's
    // scope). `null` when no gate-audit sidecar was ever found (never a fake
    // all-zero object). `memoryCache` is still reused verbatim from
    // `replayRun` (a single spine record, never audit-sidecar-sourced, so it
    // carries no contamination risk); `null` when the spine carries no
    // `memory-cache` record at all (never armed on this run).
    behaviour: scopedBehaviour(row, rawSpineRecords),
    // Cross-run learnings now ride on the part that received them (`part.learnings`, `part.learningsError`; src/panel/handed.js).
    // PRD v1.106 Part 5 F: the two Run summary rows, worded here (the page prints them)
    callsLine: callsLineOf(rawSpineRecords, scopedBehaviour(row, rawSpineRecords)),
    checksLine: checksLineOf(rawSpineRecords, specForParts),
    auditChecks,
    memoryCache: summary.memoryCache,
    // PLACE RULES: what the run start read for each place-rule check (plain lines from code), or null when the run has none; the Audit page's placement of it is not built yet
    placeRules: checksRead ? checksRead.placeRules : null,
    // T Part 8: is this run waiting for the person's Accept? The SAME answer fills the runs list's Needs-you tag (`doorWaiting`, one owner)
    // While it waits (and only then) the server also looks at the file inputs and words what changed (`changedInput`, absent when nothing did)
    // and words the last refused Accept (`acceptRefusal`, absent when there is none), from the run's own record
    ...(() => {
      const accept = !runIsAlive(row) && doorWaiting(rawSpineRecords, { now: opts.now });
      const signed = accept ? signedSpecForRun(row, rawSpineRecords) : null;
      const notes = accept ? changedInputs({ spinePath: row.spine, spec: signed?.spec ?? null }).map((c) => c.note) : [];
      const refused = accept ? doorRefusal(rawSpineRecords) : null;
      return {
        accept,
        ...(notes.length > 0 ? { changedInput: notes } : {}),
        ...(refused === null ? {} : { acceptRefusal: acceptRefusalLine(refused, row, signed) }),
      };
    })(),
    // PRD v1.107 Part 6: the Result tab shows for a rubric run whose signed close has a rubric-step stage, never otherwise; `delivered` is the
    // files the run's own `destination-written` records name (the Result tab's downloads index into this list, never a path from a request)
    hasResult: resultKindOf(row, rawSpineRecords, specForParts) !== null,
    delivered: (readOutput(rawSpineRecords, null)?.delivered ?? []).map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 })),
    // T Part 7: why a SCHEDULED run started (the words `trigger.json` carried) and the fixed catch-up sentence; null on every hand run
    ...(() => {
      const trig = triggerRecordOf(row);
      return { startedBy: trig && typeof trig.reason === 'string' ? trig.reason : null, catchUp: catchUpWords(trig) };
    })(),
    // RULED 2026-10-15 (Remove from Needs you): the server says whether the button shows (a Resume card only, never a live Accept) and the Audit line
    ...(() => {
      const nowMs = clockOf(opts);
      const live = !death.died && (summary.outcome === null || summary.outcome === undefined) && runIsAlive(row);
      const stoppedAt = live ? null : stoppedAtOf(rawSpineRecords, death);
      const st = needsStateFor({ live, records: rawSpineRecords, resume, stoppedAt, nowMs, removedMs: readNeedsRemovals(opts).get(row.runid) });
      /** @type {string|null} */
      let needsAudit = null;
      if (st.removedMs !== null) needsAudit = `removed from Needs you by you · ${dateTimeWords(st.removedMs)}`;
      else if (st.expired) needsAudit = `removed from Needs you after ${RUNS_LIST_LIMITS.needsYouDays} days`;
      return { canRemoveFromNeeds: st.needs === 'Resume', needsAudit };
    })(),
  };
}

/**
 * The `[startTs, endTs]` window (both epoch ms, `endTs` possibly
 * `Infinity`) that actually belongs to ONE run inside a gate-audit sidecar
 * that can be SHARED across several runs' spines pointing at the same
 * filename (measured directly on a real archived patient — pulselog-person-
 * live-2, run mu2p83go: its sidecar carries rows from 7 distinct `run_id`s
 * spanning 06:56Z to 13:25Z on one day, but the run's own `job-start`..
 * `job-end` window is 13:19:40Z..13:25:48Z; every row before that window
 * belongs to an EARLIER, unrelated run that happened to reuse the same
 * sidecar path). F195: this is a thin wrapper over `src/replay.js`'s own
 * {@link auditWindow} — the ONE owner of this rule (`replayRun` itself now
 * applies it too, so `bareloop replay` and the panel can never disagree
 * about which rows belong to a run) — kept here only to find `job-start`/
 * `job-end` off the raw `spineRecords` array the panel already has in hand.
 * @param {any[]} spineRecords
 * @returns {{startTs: number, endTs: number}[]} one window per leg of the run (P5-R); one for a run nobody resumed
 */
function runAuditWindows(spineRecords) {
  return auditWindowsOf(spineRecords);
}

/** @param {string} ts @param {{startTs: number, endTs: number}[]} windows */
function inAnyWindow(ts, windows) {
  const ms = Date.parse(ts);
  return Number.isFinite(ms) && windows.some((w) => ms >= w.startTs && ms <= w.endTs);
}

/**
 * The `round` column (item 2, 2026-09-25): which model-call round was
 * running when an audit row happened, derived from ts ordering against this
 * spine's own round-spending records (`SPEND_RECORD_TYPES` —
 * `worker-round`/`judge-round`/`worker-turn`, the same canonical set
 * `src/replay.js` itself imports rather than re-spelling). Round N's window
 * opens at that Nth record's own `ts` (measured on mu2p83go: a round record's
 * `ts` lands within ~10ms of its own gate-audit `llm` row, i.e. essentially
 * simultaneous — the round record fires right as the model call is logged,
 * before its resulting tool calls run) and stays open until the NEXT round
 * record's `ts`, so every tool call the round's own model turn asked for
 * lands inside it. A row whose `ts` falls BEFORE the first round record
 * (scout/materials/pre-round activity) gets `null` — never a fabricated
 * round 0 or round 1 — same honesty rule as an unparseable ts.
 * @param {any[]} spineRecords
 * @returns {(rowTs: string|null) => number|null}
 */
/**
 * Every `SPEND_RECORD_TYPES` round record on this spine with a parseable
 * `ts`, sorted ascending — the ONE shared derivation {@link makeRoundLookup}
 * (the `round` number column) and {@link makePartLookup} (the Audit
 * tab's `step` column, item 2, 2026-09-26) both build on, so the two can
 * never disagree about which record is "round N".
 * @param {any[]} spineRecords
 * @returns {any[]}
 */
function sortedRoundRecords(spineRecords) {
  return spineRecords
    .filter((r) => r && SPEND_RECORD_TYPES.includes(r.type) && typeof r.ts === 'string' && Number.isFinite(Date.parse(r.ts)))
    .sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
}

function makeRoundLookup(spineRecords) {
  const roundTsMs = sortedRoundRecords(spineRecords).map((r) => Date.parse(r.ts));
  return (rowTs) => {
    if (typeof rowTs !== 'string') return null;
    const ms = Date.parse(rowTs);
    if (!Number.isFinite(ms)) return null;
    let lo = 0;
    let hi = roundTsMs.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (roundTsMs[mid] <= ms) { found = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return found === -1 ? null : found + 1; // 1-indexed round number
  };
}

/**
 * One owner for "where does THIS run's gate-audit sidecar live on disk right
 * now" — used by both {@link scopedBehaviour} (Run tab) and {@link
 * getRunAudit} (Audit tab), so the two can never disagree. Two cases:
 *  (a) the FINISHED convention ({@link resolveSiblings}: `<spine-stem>-
 *      gate-audit.jsonl` beside the spine) — `run-u`'s end-of-run rename
 *      (`src/userrun.js:1727-1729`) and every existing archived-run test
 *      already reads this shape;
 *  (b) LIVE fallback (panel P2 defect 3, hamr-watched run mujjtrvd,
 *      2026-09-27): while a run has no `job-end` yet, its sidecar is still
 *      sitting at its DURING-RUN path, `<row.patient>/gate-audit.jsonl` —
 *      `run-u` writes it at `wd` (`src/userrun.js:1727`'s `auditSrc`) and
 *      `bareloop run`/`via:'bundle'` writes it at the worktree
 *      (`src/cli.js:448`'s `auditSrc`); `row.patient` already carries
 *      exactly that path for both (`src/userrun.js:1355`, `src/cli.js:418`),
 *      so this one fallback covers both without knowing which via wrote it.
 *      Only tried when (a) found nothing AND this run's own spine carries no
 *      `job-end` yet, so a finished run never pays the extra stat and never
 *      risks reading a stale leftover file ((a)'s rename already moved it
 *      away by the time job-end lands). `row.patient` is `null` on a
 *      `backfill` row (never a live run) and on some pre-cutoff `run-u` rows
 *      — both correctly fall through to `null` here.
 * Callers still scope the rows they read from this file by this run's own
 * job-start..job-end ts window ({@link runAuditWindows}) — a shared tree/
 * worktree gate-audit file can carry another run's rows too (this file's own
 * header comment on `runAuditWindow`), live or finished.
 *
 * NOT handled here (a separate, pre-existing gap, out of this fix's scope):
 * a FINISHED `via:'bundle'` run's sidecar is renamed to a bare
 * `gate-audit.jsonl` inside its own `runs/<runid>/` dir (`src/cli.js:449`),
 * but its spine is named `spine.jsonl`, so {@link resolveSiblings} looks for
 * `spine-gate-audit.jsonl` and never finds it — a finished bundle run reads
 * `no-sidecar`/`toolLogSaved:false` even though its tool log really was
 * saved. Reported, not fixed here (a naming mismatch in `src/cli.js`'s own
 * rename target, not a panel-server read-path bug).
 * @param {{spine: string, patient: string|null}} row
 * @param {any[]} spineRecords
 * @returns {string[]} every file the run's tool log is in, earliest leg first (empty: none was ever written)
 */
function resolveAuditPathsForRow(row, spineRecords) {
  /** @type {string[]} */
  const paths = [];
  const { auditPath } = resolveSiblings(row.spine);
  if (auditPath && existsSync(auditPath)) paths.push(auditPath);
  // P5-R: a resumed run's LIVE leg writes its tool log in the patient tree while the earlier legs' rows already sit in
  // the run's own file — both are the run's, in that order. "Live" = the LATEST leg has no job-end yet.
  const last = currentLegView(spineRecords);
  const hasJobEnd = last ? last.jobEnd !== null : false;
  if (hasJobEnd) return paths;
  if (paths.length > 0 && legsOf(spineRecords).length <= 1) return paths; // a never-resumed run's sibling is the whole log
  if (typeof row.patient !== 'string' || row.patient.length === 0) return paths;
  const live = join(row.patient, 'gate-audit.jsonl');
  if (existsSync(live) && !paths.includes(live)) paths.push(live);
  return paths;
}

/**
 * `runBehaviour`, fed only the gate-audit rows inside this run's own ts
 * window (see {@link runAuditWindows}) — the panel-side fix for the same
 * contamination `getRunAudit` fixes for the Audit tab, kept as ONE shared
 * scoping function so the Audit tab and the Run tab's tools/cache summary
 * can never disagree with each other about which rows belong to this run.
 * `null` when no gate-audit sidecar exists at all (never a fake all-zero
 * object — same rule `replayRun`'s own `auditAvailable` already follows).
 * `auditPath` resolution (finished sibling, or the live during-run fallback)
 * is {@link resolveAuditPathsForRow} — the one shared owner.
 * @param {{spine: string, patient: string|null}} row
 * @param {any[]} spineRecords
 * @returns {ReturnType<typeof runBehaviour>|null}
 */
function scopedBehaviour(row, spineRecords) {
  const windowed = scopedAuditRows(row, spineRecords);
  return windowed === null ? null : runBehaviour(windowed);
}

/**
 * The gate-audit rows inside this run's own ts window(s), the ONE scoping behind the Run tab's tools summary and the Audit's write-fence row; `null` when no
 * gate-audit sidecar was found for the run (never an empty list posing as a clean record).
 * @param {{spine: string, patient: string|null}} row
 * @param {any[]} spineRecords
 * @returns {any[]|null}
 */
function scopedAuditRows(row, spineRecords) {
  const auditPaths = resolveAuditPathsForRow(row, spineRecords);
  if (auditPaths.length === 0) return null;
  const windows = runAuditWindows(spineRecords);
  return auditPaths.flatMap((ap) => parseJsonl(ap).records).filter((r) => r && typeof r === 'object' && typeof r.ts === 'string' && inAnyWindow(r.ts, windows));
}

/**
 * The Audit tab's part/attempt columns (build item C, 2026-09-26) — REPLACES
 * `makeRoundPhaseLookup`'s phase-string heuristic (deleted here): that
 * function mislabelled replan rounds as `plan` and needed a whole per-kind
 * switch statement to recognize scout/plan/fix/step phases. `summary.parts`
 * (`src/replay.js`'s own ONE ordered part list) already carries every part's
 * own attempt seq windows (`startSeq`/`endSeq`, exclusive/inclusive same as
 * every other windowing rule in this codebase) — a round's OWN `seq` matched
 * against those windows tells you which part+attempt it belongs to directly,
 * with no phase-string special-casing and no risk of a replan window being
 * mislabelled as its neighbouring plan/step window (each part owns a
 * disjoint, contiguous seq range by construction — see `src/replay.js`'s
 * `parts` builder).
 *
 * `partIndex`/`attemptN` are `null` (never a guessed 0) when the round's own
 * seq falls before this run's very first part-attempt window (should not
 * happen on a spine with at least a `job-start`, since the first part's first
 * attempt always opens at `-Infinity`, but a malformed/partial spine is
 * handled honestly rather than assumed).
 * @param {ReturnType<typeof import('../replay.js').replayRun>} summary
 * @returns {(roundRecord: any|null) => {partIndex: number|null, partLabel: string|null, attemptN: number|null, reason: 'no-round'|'unassigned'|null}}
 */
function makePartLookup(summary) {
  const parts = Array.isArray(summary.parts) ? summary.parts : [];
  return (roundRecord) => {
    if (!roundRecord) return {
      partIndex: null, partLabel: null, attemptN: null, reason: 'no-round',
    };
    const seq = typeof roundRecord.seq === 'number' ? roundRecord.seq : null;
    if (seq === null) return {
      partIndex: null, partLabel: null, attemptN: null, reason: 'unassigned',
    };
    for (let pi = 0; pi < parts.length; pi += 1) {
      const attempts = Array.isArray(parts[pi].attempts) ? parts[pi].attempts : [];
      for (const a of attempts) {
        if (typeof a.startSeq === 'number' && typeof a.endSeq === 'number' && seq > a.startSeq && seq <= a.endSeq) {
          return {
            partIndex: pi, partLabel: partDisplayLabel(parts[pi]), attemptN: a.n, reason: null,
          };
        }
      }
    }
    return {
      partIndex: null, partLabel: null, attemptN: null, reason: 'unassigned',
    };
  };
}

/**
 * The part's own display label — the step id (plus a "(try N)" suffix on a
 * replanned occurrence) for a `kind:'step'` part, else the part's plain
 * `label` (scout/plan/replan/fix/judge/run). ONE owner shared by the Audit
 * tab's grouped rows and this file's flat-row lookup above.
 * @param {any} part
 * @returns {string}
 */
function partDisplayLabel(part) {
  if (part.kind === 'step' && part.occurrence > 1) return `${part.label} (try ${part.occurrence})`;
  return part.label;
}

/**
 * The run's tree root (the patient's own working directory) — used to
 * shorten every path the Audit tab shows (item 2, 2026-09-26 build spec).
 * Resolution order, honest at every step, never a guessed root:
 *  (a) `row.patient` — the run list's own recorded workdir (`run-u`/`bundle`
 *      rows carry it directly — see `src/runlist.js`'s `RunRow` shape,
 *      `src/userrun.js:1355`/`src/cli.js:418`); the real thing, trusted as-is;
 *  (b) the source-seed layout's own `tree/` dir — the same `into` derivation
 *      {@link sourceNearSpine} uses (`dirname(dirname(spine))`, only when its
 *      basename starts with `source-`) plus `tree` (verified against
 *      `src/userrun.js`'s own `specWorkdir = join(into, 'tree')`, and against
 *      a real archived run, pulselog-person-live-2's mu2p83go, whose row
 *      carries `patient: null` since it was `runs backfill`-added — a
 *      backfilled person-path run's tree root is ONLY ever recovered this
 *      way); only trusted when that directory actually exists on disk;
 *  else `null` — every path stays absolute, never shortened against a guess.
 * @param {{ spine: string, patient: string|null }} row
 * @returns {string|null}
 */
function treeRootForRun(row) {
  if (typeof row.patient === 'string' && row.patient.length > 0) return row.patient;
  const into = dirname(dirname(row.spine));
  if (!basename(into).startsWith('source-')) return null;
  const tree = join(into, 'tree');
  return existsSync(tree) ? tree : null;
}

/**
 * Shortens an absolute `path` to be relative to `root` when it genuinely
 * lives under `root` (the tree root itself shortens to `'.'`) — a path
 * outside `root`, or a `null`/missing `root`, is returned exactly as given,
 * never truncated to something that only LOOKS relative (item 2).
 * @param {string|null} path
 * @param {string|null} root
 * @returns {string|null}
 */
function shortenPath(path, root) {
  if (typeof path !== 'string' || path.length === 0 || !root) return path;
  const rel = relative(root, path);
  if (rel === '') return '.';
  if (relEscapes(rel)) return path;
  return rel;
}

/**
 * `GET /api/runs/:runid/audit` — the Audit tab's rows, off the run's own
 * gate-audit sidecar (name-convention resolution, `src/replayio.js`'s
 * `resolveSiblings`), scoped to this run's own ts window (see {@link
 * runAuditWindow} — a sidecar can carry other runs' rows). A row's real
 * fields (`ts`, `action.type`, `action.path`, `decision`) plus `partIndex`/
 * `partLabel`/`attemptN` — see {@link makePartLookup} (build item C,
 * 2026-09-26 rewrite): derived from the row's own ROUND's `seq` matched
 * against `summary.parts`' own attempt windows, never phase-string guessing.
 * `reason` names WHY `partIndex` is `null`: `'no-round'` (the row's `ts` falls
 * before the very first model call) vs `'unassigned'` (a round exists but its
 * seq matched no part window — an honest gap, never fabricated) vs `null`
 * when `partIndex` is real.
 * `round` — see
 * {@link makeRoundLookup}. A `phase:'record'`/`action.type:'llm'` row (item
 * 2: every MODEL CALL, `decision` always `null` on the real record) is
 * marked `kind:'model-call'` with its own `result.{costUsd,tokens,
 * durationMs}` surfaced directly (never re-derived); every other row is
 * `kind:'tool-call'`, unchanged.
 * `reason` distinguishes the two ways this can come back empty (item 1,
 * 2026-09-25): `'no-sidecar'` — no gate-audit sidecar was ever written for
 * this run (an older version, or a run-u/native path that never emitted one)
 * — vs `'sidecar-empty'` — a sidecar file DOES exist but has zero rows FOR
 * THIS RUN'S OWN WINDOW (the run made no tool/model calls the gate audited,
 * or every row on disk belongs to a different run sharing the same
 * filename). The client renders these as two different sentences; never a
 * bare empty table for either.
 * @param {string} runid
 * @param {{ home?: string }} [opts]
 * @returns {{runid: string, rows: any[], raw: string, empty: boolean, reason: 'no-sidecar'|'sidecar-empty'|null}|null}
 */
export function getRunAudit(runid, opts = {}) {
  const row = findRunRow(runid, opts);
  if (!row) return null;
  if (!existsSync(row.spine)) {
    return {
      runid, rows: [], raw: '', empty: true, reason: 'no-sidecar',
    };
  }
  const { records: spineRecords, skipped: spineSkipped } = readSpine(row.spine, 'view');
  // {@link resolveAuditPathsForRow} needs `spineRecords` (to know whether this
  // run has reached `job-end` yet) before it can decide whether the LIVE
  // during-run fallback is even worth trying — so the spine is parsed once,
  // here, before the sidecar path is resolved (moved up from right after the
  // old `resolveSiblings`-only check this replaces).
  const auditPaths = resolveAuditPathsForRow(row, spineRecords);
  if (auditPaths.length === 0) {
    return {
      runid, rows: [], raw: '', empty: true, reason: 'no-sidecar',
    };
  }
  const windows = runAuditWindows(spineRecords);
  const roundOf = makeRoundLookup(spineRecords);
  const roundRecords = sortedRoundRecords(spineRecords);
  // `preParsedSpine` avoids a second parse of the same spine file just read
  // above; `skipAudit:true` since this call only needs `summary.parts`' own
  // attempt seq windows (for {@link makePartLookup}), never `replayOne`'s own
  // audit-derived `behaviour` field.
  const summary = replayOne(row.spine, {
    preParsedSpine: { records: spineRecords, skipped: spineSkipped },
    skipAudit: true,
  });
  const partOf = makePartLookup(summary);
  const shift = draftingShift(row, summary, opts); // the drafting part heads the shown list: every index moves with it

  const { records } = { records: auditPaths.flatMap((ap) => parseJsonl(ap).records) };
  const windowed = records.filter((r) => r && typeof r === 'object' && typeof r.ts === 'string' && inAnyWindow(r.ts, windows));
  // item 1 (build item, 2026-09-26): "Raw log" must show only THIS run's own
  // window, same rule as `windowed` above (a sidecar can carry other runs'
  // rows — see {@link runAuditWindows}'s doc). Filtered at the LINE level
  // (never the parsed-record level) so a matched line stays byte-for-byte —
  // "raw" means raw, not a re-serialized JSON.stringify of the parsed
  // object. A line whose `ts` can't be parsed (malformed JSON, or a
  // well-formed row missing/mistyping `ts`) is dropped rather than guessed
  // into the window, matching the same honesty rule `windowed` already
  // follows for its own rows.
  const rawText = auditPaths.map((ap) => readFileSync(ap, 'utf8'))
    .join('\n')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .filter((line) => {
      let r;
      try { r = JSON.parse(line); } catch { return false; }
      return !!r && typeof r === 'object' && typeof r.ts === 'string' && inAnyWindow(r.ts, windows);
    })
    .join('\n');
  // item 2 (2026-09-26 build spec): every row's path shortened relative to
  // the run's own tree root — computed ONCE here, never per-row, since the
  // root never changes within one run's rows.
  const treeRoot = treeRootForRun(row);
  const auditRows = windowed.map((r) => {
    const isModelCall = r.action && r.action.type === 'llm';
    const resultObj = isModelCall && r.result && typeof r.result === 'object' ? r.result : null;
    const n = roundOf(r.ts);
    const {
      partIndex, partLabel, attemptN, reason,
    } = partOf(n === null ? null : roundRecords[n - 1]);
    const path = r.action && typeof r.action.path === 'string' ? r.action.path : null;
    return {
      time: typeof r.ts === 'string' ? r.ts : null,
      action: r.action && typeof r.action.type === 'string' ? r.action.type : null,
      actionText: !isModelCall && r.action && typeof r.action.type === 'string' ? actionWords(typeof r.action.args?.tool === 'string' ? r.action.args.tool : r.action.type) : null,
      path,
      pathShort: shortenPath(path, treeRoot),
      decision: typeof r.decision === 'string' ? r.decision : null,
      partIndex: partIndex === null ? null : partIndex + shift,
      partLabel,
      attemptN,
      reason,
      round: n,
      kind: isModelCall ? 'model-call' : 'tool-call',
      costUsd: resultObj && typeof resultObj.costUsd === 'number' && Number.isFinite(resultObj.costUsd) ? resultObj.costUsd : null,
      tokens: resultObj && typeof resultObj.tokens === 'number' && Number.isFinite(resultObj.tokens) ? resultObj.tokens : null,
      durationMs: resultObj && typeof resultObj.durationMs === 'number' && Number.isFinite(resultObj.durationMs) ? resultObj.durationMs : null,
    };
  });
  const empty = auditRows.length === 0;
  return {
    runid, rows: auditRows, raw: rawText, empty, reason: empty ? 'sidecar-empty' : null,
  };
}

/** The default/max page size for {@link getRunRounds} — tighten-only,
 * named so a future change is a deliberate, visible edit (item 5,
 * 2026-09-25). */
export const ROUNDS_PAGE_DEFAULT = 50;
export const ROUNDS_PAGE_MAX = 200;

/**
 * `GET /api/runs/:runid/rounds?part=<index>&attempt=<n>&offset=&limit=`
 * — build item C (2026-09-26 rewrite): the Audit tab's expandable attempt
 * detail, built server-side in one endpoint and rendered lazily on expand.
 * REPLACES the earlier step-id/occurrence/`FIX_LOOP_STEP_ID`-sentinel/
 * `timelineKind` branching (three separate ways to resolve a window,
 * deleted here) with ONE rule: `part` indexes directly into
 * `summary.parts` (`src/replay.js`'s own ONE ordered part list — scout,
 * plan, each step occurrence, replan, fix, judge, or a single `run` part on
 * an old spine), and `attempt` indexes into THAT part's own `attempts` array
 * — every part kind already carries at least one (a real per-attempt list
 * for `step`/`fix`, or a single synthetic whole-part attempt for
 * scout/plan/replan/judge/run, `src/replay.js`'s `wholePartAttempt`). No
 * second windowing pass: each attempt's own `startSeq`/`endSeq` is read
 * directly off `replayOne`'s already-computed summary.
 * Tool calls per round reuse {@link getRunAudit}'s own already-scoped,
 * already-round-tagged rows — filtered to this round's number, never
 * re-derived. `toolLogSaved:false` (no gate-audit sidecar at all) still
 * returns every round from the spine's own worker-round records, each with
 * `toolCalls: null` (never a fabricated empty array — the client renders
 * "tool calls: no log saved").
 * Pagination: `offset`/`limit` slice the ATTEMPT's rounds list (never a
 * round's own tool-call list) — `limit` defaults to {@link
 * ROUNDS_PAGE_DEFAULT}, clamped to {@link ROUNDS_PAGE_MAX}; the response
 * always carries `totalRounds` so the client can print "showing A–B of N",
 * never a silently truncated list.
 * `null` when the run isn't listed, the requested part/attempt index doesn't
 * resolve to a real window, or the spine file is missing — the caller
 * renders 404, same posture as {@link getRunAudit}/{@link getRunJob}.
 * @param {string} runid
 * @param {{ all?: boolean, part?: number, attempt?: number, offset?: number, limit?: number }} query
 * @param {{ home?: string }} [opts]
 * @returns {any|null}
 */
export function getRunRounds(runid, query = {}, opts = {}) {
  const row = findRunRow(runid, opts);
  if (!row) return null;
  if (!existsSync(row.spine)) return null;

  const partIndex = typeof query.part === 'number' && Number.isInteger(query.part) && query.part >= 0 ? query.part : 0;
  const attempt = typeof query.attempt === 'number' && Number.isInteger(query.attempt) && query.attempt > 0 ? query.attempt : 1;
  const offset = typeof query.offset === 'number' && Number.isInteger(query.offset) && query.offset >= 0 ? query.offset : 0;
  const limit = typeof query.limit === 'number' && Number.isInteger(query.limit) && query.limit > 0
    ? Math.min(query.limit, ROUNDS_PAGE_MAX) : ROUNDS_PAGE_DEFAULT;

  const summary = replayOne(row.spine);
  // `part` is an index into the SHOWN list (`detail.parts`): when the drafting part heads it, index 0 is the drafting
  // part (it has no rounds table) and the spine's own part k is shown at k + 1
  const shift = draftingShift(row, summary, opts);
  if (shift && partIndex === 0) return null;
  const part = Array.isArray(summary.parts) ? summary.parts[partIndex - shift] : null;
  if (!part) return null;
  // PRD v1.106 Part 5 (C): a plan step with graded tries shows ONE table for the whole step (a Try column, round numbers from 1 per step,
  // a check row after each try, 20 rows a page); `all=1` asks for it. Every other part keeps its per-attempt table.
  if (query.all === true && part.kind === 'step' && Array.isArray(part.attempts) && part.attempts.some((x) => Array.isArray(x.checks))) {
    return stepRoundsPage(runid, row, part, { partIndex, offset, limit: Number.isInteger(query.limit) && /** @type {number} */ (query.limit) > 0 ? Math.min(/** @type {number} */ (query.limit), ROUNDS_PAGE_MAX) : STEP_ROWS_PAGE }, opts);
  }
  // a step's cut-off try ran no check, so it is no attempt: its window is the one after the last graded try (the Audit grid folds its rounds too)
  const graded = Array.isArray(part.attempts) ? part.attempts[attempt - 1] : null;
  const a = graded
    ?? (part.kind === 'step' && part.cutOffTry && part.cutOffTry.n === attempt ? { ...part.cutOffTry, outcome: null, verdict: null, stages: null, detail: null } : null);
  if (!a) return null;
  /** @type {{startSeq: number, endSeq: number, outcome: string|null, detail: string|null}} */
  const window = {
    startSeq: a.startSeq,
    endSeq: a.endSeq,
    outcome: a.outcome,
    detail: a.detail ?? (a.verdict || a.stages ? closeStageDetail({ verdict: a.verdict, stages: a.stages }) : null),
  };
  const stepLabel = partDisplayLabel(part);

  const { records: spineRecords } = readSpine(row.spine, 'view');
  const roundOf = makeRoundLookup(spineRecords);
  const roundRecordsInWindow = spendRoundsIn(spineRecords, window.startSeq, window.endSeq)
    .sort((a, b) => a.seq - b.seq);

  const auditResult = getRunAudit(runid, opts);
  const toolLogSaved = !!auditResult && auditResult.reason !== 'no-sidecar';
  /** @type {Map<number, any[]>} */
  const toolsByRound = new Map();
  if (toolLogSaved) {
    for (const r of auditResult.rows) {
      if (r.kind !== 'tool-call' || typeof r.round !== 'number') continue;
      const bucket = toolsByRound.get(r.round) ?? [];
      bucket.push(r);
      toolsByRound.set(r.round, bucket);
    }
  }

  const totalRounds = roundRecordsInWindow.length;
  const page = roundRecordsInWindow.slice(offset, offset + limit);
  const rounds = page.map((r) => {
    const n = roundOf(r.ts);
    const modelCallRow = toolLogSaved ? auditResult.rows.find((a) => a.kind === 'model-call' && a.round === n) : null;
    return {
      n,
      ts: typeof r.ts === 'string' ? r.ts : null,
      costUsd: typeof r.costUsd === 'number' && Number.isFinite(r.costUsd) ? r.costUsd : null,
      tokens: typeof r.tokens === 'number' && Number.isFinite(r.tokens) ? r.tokens : null,
      durationMs: modelCallRow ? modelCallRow.durationMs : null,
      toolCalls: toolLogSaved ? (n === null ? [] : (toolsByRound.get(n) ?? [])) : null,
    };
  });

  return {
    runid,
    part: partIndex,
    partKind: part.kind,
    step: stepLabel,
    occurrence: part.kind === 'step' ? part.occurrence : null,
    attempt,
    rounds,
    totalRounds,
    offset,
    limit,
    // only a step or fix try ran a check; a scout/plan/replan/judge part's whole-part window has none (F427 C: it read "check: unknown")
    check: graded && (part.kind === 'step' || part.kind === 'fix') ? { outcome: window.outcome, detail: window.detail } : null,
    toolLogSaved,
  };
}

/** the Audit step table's page size (PRD v1.106 Part 5 choice 3): rows, not rounds */
export const STEP_ROWS_PAGE = 20;

/** the Round table's check row: the sign and the plain words, ONE place (PRD v1.106 Part 5 C) @param {number} passed @param {number} failed */
export function checkRowWords(passed, failed) {
  return failed > 0 ? { sign: '✗', text: `${failed} failed, ${passed} passed` } : { sign: '✓', text: `${passed} passed` };
}

/**
 * One plan step's whole Round table (PRD v1.106 Part 5 C): every model call, every tool call and one check row per graded try, in order, each
 * with its Try; round numbers restart at 1 inside the step (the flat Audit view keeps the run-wide numbers). A page is `limit` ROWS.
 * @param {string} runid @param {any} row @param {any} part @param {{partIndex: number, offset: number, limit: number}} q @param {{ home?: string }} opts
 */
function stepRoundsPage(runid, row, part, q, opts) {
  const attempts = part.attempts.filter((/** @type {any} */ x) => Array.isArray(x.checks));
  const cut = part.cutOffTry ?? null;
  /** @type {Array<{n: number, startSeq: number, endSeq: number, a: any}>} */
  const windows = attempts.map((/** @type {any} */ a) => ({ n: a.n, startSeq: a.startSeq, endSeq: a.endSeq, a }));
  if (cut) windows.push({ n: cut.n, startSeq: cut.startSeq, endSeq: cut.endSeq, a: null });
  const lo = windows[0].startSeq;
  const hi = windows[windows.length - 1].endSeq;
  const tryOfSeq = (/** @type {number} */ seq) => windows.find((w) => seq > w.startSeq && seq <= w.endSeq)?.n ?? windows[windows.length - 1].n;
  const { records: spineRecords } = readSpine(row.spine, 'view');
  const roundOf = makeRoundLookup(spineRecords);
  const spend = spendRoundsIn(spineRecords, lo, hi)
    .sort((/** @type {any} */ a, /** @type {any} */ b) => a.seq - b.seq);
  const auditResult = getRunAudit(runid, opts);
  const toolLogSaved = !!auditResult && auditResult.reason !== 'no-sidecar';
  /** @type {Map<number, any[]>} */
  const toolsByRound = new Map();
  if (toolLogSaved && auditResult) {
    for (const r of auditResult.rows) {
      if (r.kind !== 'tool-call' || typeof r.round !== 'number') continue;
      const bucket = toolsByRound.get(r.round) ?? [];
      bucket.push(r);
      toolsByRound.set(r.round, bucket);
    }
  }
  const spec = resolveSpecForRow(row);
  const exitTs = new Map(spineRecords.filter((/** @type {any} */ r) => r && r.type === 'exit-eval' && typeof r.seq === 'number').map((/** @type {any} */ r) => [r.seq, r.ts]));
  /** @type {Array<{seq: number, rows: any[]}>} */
  const blocks = [];
  spend.forEach((/** @type {any} */ r, i) => {
    const runWide = roundOf(r.ts);
    const tryN = tryOfSeq(r.seq);
    const local = i + 1;
    const modelCall = toolLogSaved && auditResult ? auditResult.rows.find((x) => x.kind === 'model-call' && x.round === runWide) : null;
    const rows = [{
      kind: 'model', round: local, try: tryN, time: typeof r.ts === 'string' ? r.ts : null,
      costUsd: typeof r.costUsd === 'number' && Number.isFinite(r.costUsd) ? r.costUsd : null,
      tokens: typeof r.tokens === 'number' && Number.isFinite(r.tokens) ? r.tokens : null,
      durationMs: modelCall ? modelCall.durationMs : null,
    }];
    for (const tc of (runWide === null ? [] : (toolsByRound.get(runWide) ?? []))) rows.push({ ...tc, kind: 'tool', round: local, try: tryN });
    blocks.push({ seq: r.seq, rows });
  });
  for (const w of windows) {
    if (!w.a) continue; // a try that was cut off before any check has no check row
    const passed = w.a.checks.filter((/** @type {any} */ c) => c.pass).length;
    const failed = w.a.checks.length - passed;
    const named = w.a.checks.find((/** @type {any} */ c) => c.type === 'check-passes');
    const judgedPath = named && named.name ? judgedFilesOf(spec?.closeDecl, named.name)[0] ?? null : null;
    blocks.push({
      seq: w.endSeq,
      rows: [{ kind: 'check', round: null, try: w.n, time: exitTs.get(w.endSeq) ?? null, path: judgedPath, ...checkRowWords(passed, failed) }],
    });
  }
  blocks.sort((a, b) => a.seq - b.seq);
  const all = blocks.flatMap((b) => b.rows);
  return {
    runid,
    part: q.partIndex,
    partKind: 'step',
    mode: 'step',
    step: partDisplayLabel(part),
    rows: all.slice(q.offset, q.offset + q.limit),
    totalRows: all.length,
    offset: q.offset,
    limit: q.limit,
    toolLogSaved,
  };
}

/**
 * The `↳ close:`-style text for one iteration's OWN close-verdict — same
 * shape as `src/replay.js`'s private `closeStageLine`, but that helper is
 * not exported (a formatting concern of the CLI's printable page); the
 * `/rounds` endpoint needs the same "failing stage names" text as plain
 * data, not a pre-formatted line, so it is derived here instead of importing
 * a print-only helper.
 * @param {{verdict: string|null, stages: any[]|null}|null} closeStage
 * @returns {string|null}
 */
function closeStageDetail(closeStage) {
  if (!closeStage || !closeStage.verdict) return null;
  const failing = Array.isArray(closeStage.stages) ? closeStage.stages.filter((s) => s && s.verdict !== 'satisfied').map((s) => s.name) : [];
  return failing.length ? `failing: ${failing.join(', ')}` : null;
}

/**
 * `<x>/runs/<runid>/spine.jsonl` -> `<x>` (the bundle directory carrying
 * `spec.json` — see `src/bundle.js`'s own export layout). `null` for every
 * other spine layout (run-u's free-standing spines have no bundle dir at
 * all — resolving one would mean guessing, which this function refuses to
 * do).
 * @param {string} spinePath
 * @returns {string|null}
 */
function bundleDirForSpine(spinePath) {
  if (basename(spinePath) !== 'spine.jsonl') return null; // only the bundle layout uses this bare filename
  const runsDir = dirname(dirname(spinePath)); // <x>/runs/<runid> -> <x>/runs
  if (basename(runsDir) !== 'runs') return null; // not actually the bundle layout
  return dirname(runsDir); // <x>/runs -> <x>
}

/**
 * P6 item 1 — the worktree a run worked on in the person's own repo, read off the run's own `source.json` (the manifest
 * the source door wrote: `worktree` + `repo`) and its spine's `work-branch` record. `null` for every run that has none
 * (a copied-tree run, a bundle run, an import). `exists` is whether the folder is still on disk: a green run's folder is
 * removed by the engine, any other ending leaves it.
 * @param {{ spine: string }} row
 * @param {any[]} records the run's raw spine records
 * @returns {{folder: string, repo: string, branch: string|null, exists: boolean}|null}
 */
function worktreeOfRun(row, records) {
  const near = sourceNearSpine(row.spine);
  if (!near.sourceJsonPath) return null;
  let m;
  try { m = JSON.parse(readFileSync(near.sourceJsonPath, 'utf8')); } catch { return null; }
  if (typeof m?.worktree !== 'string' || m.worktree === '' || typeof m?.repo !== 'string') return null;
  const branch = readOutput(records, null)?.landing?.branch ?? null;
  return { folder: m.worktree, repo: m.repo, branch, exists: existsSync(m.worktree) };
}

/**
 * The resolved SPEC OBJECT for a run — routes (a) bundle `spec.json`, (b)
 * `jobs/<job>.json`, (c) the run's own `resolved-spec.json` beside the spine
 * (the three real-spec routes {@link getRunJob}'s `fromSpec` also tries, in
 * the same order; never route (d), the run's own job-start record, which
 * carries no `closeDecl` for {@link stageKindMetaFromSpec} to read a
 * stage's kind from). A specHash mismatch against `jobs/<job>.json` is NOT
 * checked here — the Job tab's own mismatch note is a display concern of
 * that endpoint, not a reason to withhold a stage's kind (the declaration a
 * hash mismatch flags is still the one the close actually ran under until
 * the run is repeated). `null` when no route resolves or every candidate
 * fails to parse as an object — never a guessed spec.
 * @param {{ spine: string, job: string }} row
 * @returns {any|null}
 */
function resolveSpecForRow(row) {
  if (!existsSync(row.spine)) return null;
  const bundleDir = bundleDirForSpine(row.spine);
  const bundleSpecPath = bundleDir ? join(bundleDir, 'spec.json') : null;
  if (bundleSpecPath && existsSync(bundleSpecPath)) {
    try {
      const spec = JSON.parse(readFileSync(bundleSpecPath, 'utf8'));
      if (spec && typeof spec === 'object') return spec;
    } catch { /* falls through to the next route */ }
  }
  const jobsSpecPath = join(jobsDir(), `${row.job}.json`);
  if (existsSync(jobsSpecPath)) {
    try {
      const spec = JSON.parse(readFileSync(jobsSpecPath, 'utf8'));
      if (spec && typeof spec === 'object') return spec;
    } catch { /* falls through to the next route */ }
  }
  const near = sourceNearSpine(row.spine);
  if (near.specPath) {
    try {
      const spec = JSON.parse(readFileSync(near.specPath, 'utf8'));
      if (spec && typeof spec === 'object') return spec;
    } catch { /* no spec resolvable */ }
  }
  return null;
}


/**
 * Per-stage `{kind, direction, baselineKind, question}`, keyed by stage NAME,
 * off a resolved spec's own signed `closeDecl.stages` — the facts the client
 * needs to pick §3a's numeric wording (down-to-a-goal / up-out-of-a-total /
 * not-worse-than-a-baseline / pass-fail-only) AND the plain-checks build's
 * own question text ({@link stageQuestionText}), never guessed from the
 * runtime number or the stage's model-authored name alone: a `lower-is-better`
 * stage whose SEED happened to measure 0 is numerically indistinguishable
 * from a `baseline: 0` declared goal, so the declared baseline KIND (`'seed'`
 * vs the literal `0`) has to travel separately from the measured number.
 * Iteration order is `spec.closeDecl.stages`' own DECLARED order (a `Map`
 * preserves insertion order) — the plain-checks build's client reads this
 * same order for a stage's `#N` position and for which declared stages never
 * ran. `null` when the spec has no `closeDecl.stages` array at all (a
 * command-close spec, or no spec resolved).
 * @param {any} spec
 * @returns {Map<string, {kind: string|null, direction: string|null, baselineKind: 'seed'|0|null, question: string|null, fromLine: number[]}>|null}
 */
function stageKindMetaFromSpec(spec) {
  if (!spec || typeof spec !== 'object' || !spec.closeDecl || !Array.isArray(spec.closeDecl.stages)) return null;
  const questions = stageQuestionsByName(spec);
  /** @type {Map<string, {kind: string|null, direction: string|null, baselineKind: 'seed'|0|null, question: string|null, fromLine: number[]}>} */
  const map = new Map();
  for (const s of spec.closeDecl.stages) {
    if (!s || typeof s.name !== 'string' || s.name.length === 0) continue;
    const kind = typeof s.kind === 'string' ? s.kind : null;
    const params = s.params && typeof s.params === 'object' ? s.params : null;
    const direction = params && typeof params.direction === 'string' ? params.direction : null;
    const baselineKind = params && (params.baseline === 'seed' || params.baseline === 0) ? params.baseline : null;
    const question = questions.get(s.name) ?? null;
    map.set(s.name, {
      kind, direction, baselineKind, question, fromLine: Array.isArray(s.fromLine) ? s.fromLine.filter(Number.isInteger) : [],
    });
  }
  return map;
}

/**
 * Stage name to the panel's plain question, off a signed spec — the SAME owner ({@link stageKindMetaFromSpec}) the step map and Audit use.
 * @param {any} spec
 * @returns {Map<string, string|null>}
 */
function stageQuestionsOfSpec(spec) {
  return new Map([...(stageKindMetaFromSpec(spec) ?? new Map())].map(([n, m]) => [n, m.question]));
}

/**
 * A refused `door-decision` record in the page's words: when, then the one sentence ({@link acceptRefusalSentence}, the accept route's own).
 * A record from before `stages` was kept is read from its `stage`; one that names nothing a person can read says the fixed sentence.
 * @param {any} rec @param {{spine: string}} row @param {{spec: any, specPath: string}|null} signed
 * @returns {string}
 */
function acceptRefusalLine(rec, row, signed) {
  const stages = Array.isArray(rec.stages) ? rec.stages : (typeof rec.stage === 'string' ? [rec.stage] : []);
  const questions = signed ? stageQuestionsOfSpec(signed.spec) : new Map();
  const sentence = acceptRefusalSentence({ stages, outside: rec.outside ?? null }, (n) => questions.get(n) ?? null)
    ?? refusalWords('engine-refusal', 'accept-failed', { logFile: join(dirname(signed?.specPath ?? row.spine), 'run.log') });
  const at = Date.parse(rec.ts);
  return Number.isFinite(at) ? `${dateTimeWords(at)} · ${sentence}` : sentence;
}

/**
 * Attaches one stage's `{kind, direction, baselineKind, question}` (from
 * {@link stageKindMetaFromSpec}'s map) onto its already-recorded runtime
 * shape (`{name, verdict, value?, baseline?, …}`, straight off the spine) —
 * a shallow copy, never a mutation of the spine-derived object, and only when
 * BOTH a name and a matching declaration entry exist; otherwise the stage
 * passes through unchanged (the client's existing name fallback still
 * renders for it).
 * @param {any} stage
 * @param {Map<string, {kind: string|null, direction: string|null, baselineKind: 'seed'|0|null, question: string|null}>|null} kindMeta
 * @returns {any}
 */
function attachStageKind(stage, kindMeta) {
  if (!stage || typeof stage !== 'object' || typeof stage.name !== 'string' || !kindMeta) return stage;
  const meta = kindMeta.get(stage.name);
  if (!meta) return stage;
  return {
    ...stage, kind: meta.kind, direction: meta.direction, baselineKind: meta.baselineKind, question: meta.question,
  };
}

/**
 * `summary.parts` (verbatim except each attempt's `stages` array, which gets
 * {@link attachStageKind} applied per stage) — a shallow re-map, never a
 * mutation of `replayOne`'s own returned objects (other endpoints, e.g.
 * {@link getRunAudit}, call `replayOne` fresh per request, but this stays
 * defensive rather than relying on that).
 *
 * Also stamps each attempt with `declaredStagesTotal` (checks-count fix,
 * 2026-09-28): `kindMeta.size` — the number of stages the signed
 * `closeDecl` DECLARED, never `stages.length` (the number that RAN). First-
 * red-wins means an attempt that stopped early carries a `stages` array
 * shorter than the declaration; the client reads this field for the total
 * count so an unrun stage still counts in the total exactly once, computed
 * here and never re-derived client-side — "checks 1/2" on a 7-stage close
 * (hamr's live catch) was this exact bug.
 *
 * `declaredStages` (plain-checks build, 2026-09-28): every declared stage's
 * `{name, question}`, in DECLARED order — `Array.from(kindMeta)` walks a
 * `Map`'s own insertion order, which is `spec.closeDecl.stages`' order. The
 * client zips this against the attempt's own (shorter, when first-red-wins
 * stopped it early) `stages` array BY NAME to render every declared stage in
 * the expanded view, including ones that never ran ("· not run") — never by
 * POSITION, because a stage's declared index is exactly what `#N` in the
 * headline/expanded view already means, and a name lookup is robust to any
 * future reordering between the resolved spec and the executed close.
 *
 * Both fields are `null`/omitted whenever `kindMeta` is `null` — no spec
 * resolved, or the spec carries no `closeDecl.stages` at all — so the client
 * falls back to `stages.length` and renders only the stages that ran, exactly
 * as before this build.
 * @param {any[]|null|undefined} parts
 * @param {Map<string, any>|null} kindMeta
 * @returns {any[]|null|undefined}
 */
function enrichPartsWithStageKind(parts, kindMeta, spec = null) {
  if (!Array.isArray(parts)) return parts;
  const declaredStagesTotal = kindMeta ? kindMeta.size : null;
  const declaredStages = kindMeta
    ? Array.from(kindMeta, ([name, meta]) => ({ name, question: meta.question }))
    : null;
  return parts.map((part) => {
    const attempts = Array.isArray(part.attempts) ? part.attempts.map((a) => {
      // PRD v1.106 Part 5 (D1): a plan step's attempt carries the checks its try RAN (replay), worded here; they also stand in as the attempt's
      // `stages`, which is what the page's headline and check list read (before this they were null, so every check read "not run")
      const checks = Array.isArray(a.checks) ? tryChecksOf(a.checks, kindMeta, spec) : null;
      return {
        ...a,
        ...(part.kind === 'fix' ? fixTryWords(a) : {}),
        ...(checks ? { checks, judged: (Array.isArray(a.outputJudged) ? a.outputJudged : []).map(judgedFileLine), stages: checks.map(stageOfCheck) } : { stages: (kindMeta && Array.isArray(a.stages)) ? a.stages.map((s) => attachStageKind(s, kindMeta)) : a.stages }),
        ...(declaredStagesTotal ? { declaredStagesTotal } : {}),
        ...(declaredStages ? { declaredStages } : {}),
      };
    }) : part.attempts;
    return {
      ...part,
      attempts,
      ...(part.kind === 'step' ? (() => { const tries = triesOf(attempts, part.cutOffTry); return { tries, triesLine: triesLineOf(tries), marker: ACTOR_MARKER.model, tally: toolsTallyLine(part.byTool, part.blocked) }; })() : {}),
      ...(part.kind === 'door' && part.door ? { marker: ACTOR_MARKER.human, doorView: doorViewOf(part.door) } : {}),
    };
  });
}

/** the words for a try the wall (or a cap, or a stop) ended before any of its checks ran (D2) */
const CUT_OFF_WORDS = refusalWords('audit-try', 'cut-off', {});

/** the words for a try no check ran in and that the person stopped, or that died (the Audit grid's "?" row) */
const STOPPED_WORDS = refusalWords('audit-try', 'you-stopped', {});
const DIED_WORDS = refusalWords('audit-try', 'died', {});

/**
 * The Audit grid's "?" row words for a fix try that ended with no verdict (`attempt.stop`, src/replay.js): ONE table, code-owned.
 * A provider drop names its own cause; a stop by the person says so; anything else a try can end on without a close (a cap, the wall) reads
 * the same words a cut-off step try does.
 * @param {{by: string, what: string|null, detail: string|null}} stop
 * @returns {string}
 */
function noVerdictWords(stop) {
  // the kind of ending comes from the owner (src/legs.js endOf); the provider failure has ONE wording (hamr 2026-11-26, ruling 4)
  const e = endOf({ own: { green: false, outcome: 'escalated' }, trip: { category: stop.what } });
  if (e.end === 'provider') return stop.detail ? refusalWords('audit-try', 'provider-detail', { provider: END_WORDS.provider, detail: stop.detail }) : refusalWords('audit-try', 'provider', { provider: END_WORDS.provider });
  if (stop.by === 'run-end' && e.end === 'stopped') return STOPPED_WORDS;
  return CUT_OFF_WORDS;
}

/**
 * The end a part has that replay could not give it (the verdict is known only here: the run's died flag, and a capped run's fix loop). A step a halt
 * cut is ended by replay itself (src/legs.js endOf); the fix loop's LAST try, when the run ended capped, is read through the same owner from its own
 * `stop` (the cap's escalation closed its window). `died` is an external fact (pid / mtime), never in the spine.
 * @param {any} part @param {boolean} isLast @param {string} runStatusKey @param {boolean} isDied
 */
function endedByHalt(part, isLast, runStatusKey, isDied) {
  if (part.stopReason) return part;
  if (isDied && part.outcome == null) return { ...part, stopReason: endOf({ died: true }).words };
  if (!isLast || runStatusKey !== 'capped' || part.kind !== 'fix' || part.outcome === 'green' || !Array.isArray(part.attempts)) return part;
  const stop = part.attempts[part.attempts.length - 1]?.stop;
  const e = stop ? endOf({ own: { green: false, outcome: 'escalated' }, trip: { category: stop.what }, legCap: 'money' }) : null;
  return e && (e.end === 'capped-money' || e.end === 'capped-time') ? { ...part, stopReason: e.words } : part;
}


/**
 * THE ONE PLACE a part's and its attempts' sign + word are minted (hamr 2026-11-26: one owner; the page renders them, it derives none): the verdict is known
 * only here (died, capped), so the part, each attempt and each graded try get their table entry (src/panel/status.js) from the same resolved facts.
 * @param {any} p a replay part (or the drafting part) @param {boolean} isLast @param {string} runStatusKey @param {boolean} died the run died
 */
export function withStatuses(p, isLast, runStatusKey, died) {
  const isDied = died && isLast && p.kind !== 'drafting';
  const base = isDied ? diedFixTry(p) : p;
  const resolved = endedByHalt(base, isLast, runStatusKey, isDied);
  const live = isLast && runStatusKey === 'running' && p.kind !== 'drafting';
  const status = partStatusFor(resolved, { live });
  const ctx = { live: status.key === 'running', runCapped: isLast && runStatusKey === 'capped' };
  const withAttempt = (/** @type {any} */ a) => ({ ...a, status: attemptStatusFor(a, resolved, ctx) });
  return {
    ...base,
    ...(Array.isArray(base.attempts) ? { attempts: base.attempts.map(withAttempt) } : {}),
    ...(Array.isArray(base.tries) ? { tries: base.tries.map((/** @type {any} */ t) => ({ ...t, status: attemptStatusFor({ outcome: t.outcome, cutOff: t.cutOff }, resolved, ctx) })) } : {}),
    status,
  };
}

/** a died run's fix part: its last try never got a verdict (the Audit grid's "?" row says it died) @param {any} part */
function diedFixTry(part) {
  if (part.kind !== 'fix' || !Array.isArray(part.attempts) || part.attempts.length === 0) return part;
  const last = part.attempts[part.attempts.length - 1];
  if (last.outcome != null) return part;
  return { ...part, attempts: [...part.attempts.slice(0, -1), { ...last, noVerdict: DIED_WORDS }] };
}

/**
 * A fix try's failing-check lines and its no-verdict words, worded for the page. The spine's gap lines each open with `close: `, the first also with
 * the failing stage's own name (`close: <stage>: `): those are cut and nothing else, so a file path stays (a step's {@link reasonsOf} cuts more, and
 * is untouched).
 * @param {any} a a fix attempt (src/replay.js)
 * @returns {{reasons: string[], noVerdict?: string}}
 */
function fixTryWords(a) {
  const lines = Array.isArray(a.reasons) ? a.reasons : [];
  const failing = Array.isArray(a.stages) ? a.stages.find((/** @type {any} */ st) => st && st.verdict !== 'satisfied') : null;
  const stageHead = failing && typeof failing.name === 'string' ? `close: ${failing.name}: ` : null;
  const reasons = lines.map((/** @type {string} */ l) => (stageHead && l.startsWith(stageHead) ? l.slice(stageHead.length) : l.replace(/^close:\s*/, '')));
  return { reasons, ...(a.stop ? { noVerdict: noVerdictWords(a.stop) } : {}) };
}

/**
 * "71 model · 91 tool · 0 denied" — the Run summary's `calls:` row (PRD v1.106 Part 5 F). Model calls are the run's own spend records
 * (`worker-round`, `judge-round`; the attempt-level `worker-result` echoes are not rounds and drafting is not the run's), tool and denied come
 * from the gate-audit rows scoped to this run (the same figure `tools:` shows). No tool log saved says so, never a zero.
 * @param {any[]} records the run's raw spine @param {{totalCalls: number, denied: number}|null} behaviour
 * @returns {string}
 */
export function callsLineOf(records, behaviour) {
  const model = records.filter((r) => r && ACCOUNTED_ROUND_TYPES.includes(r.type)).length;
  return behaviour
    ? `${model} model · ${behaviour.totalCalls} tool · ${behaviour.denied} denied`
    : `${model} model · tool calls: no log saved`;
}

/**
 * "3 run · 3 passed · 0 failed" (+ " · N not reached") — counts of what the run's LATEST close ran, never a fraction (the "checks N/M" headline stays withdrawn).
 * Read from {@link checksOf}, the one owner the Audit checks fold and the Result checks box read (live run mwg3pov1): the last staged close, a stage it never reached counts as
 * neither passed nor failed, and a run no close reached falls back to the checks its steps ran. No history of earlier tries. A run with neither says `not recorded`.
 * @param {any[]} records the run's raw spine @param {any} spec the run's signed spec (names the stages the close declares)
 * @returns {string}
 */
export function checksLineOf(records, spec) {
  const rc = readChecks(records, null, { spec });
  const c = rc ? checksBoxOf(rc, spec) : null;
  if (!c || c.total === 0) return 'not recorded';
  return `${c.total} run · ${c.passed} passed · ${c.total - c.passed} failed${c.notReached ? ` · ${c.notReached} not reached` : ''}`;
}

/** 1 -> "1st", 4 -> "4th", 12 -> "12th" @param {number} n */
function ordinal(n) {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' })[/** @type {1|2|3} */ (n % 10)] ?? 'th'}`;
}

/**
 * The step card's extra line (PRD v1.106 Part 5 G): "5 tries · last try: 1 check passed, 1 failed", with the cut-off try named when there is one
 * (the table's audit-try rows: how many tries, whether the last was cut off, what its checks did). Words for what passed and failed, never a fraction. `null`
 * when the step has no graded try (an old spine).
 * @param {Array<{n: number, cutOff: boolean, passed: number, failed: number, ran: number}>} tries
 * @returns {string|null}
 */
export function triesLineOf(tries) {
  if (!Array.isArray(tries) || tries.length === 0) return null;
  const last = tries[tries.length - 1];
  const count = `${tries.length} ${tries.length === 1 ? 'try' : 'tries'}${last.cutOff ? ` (the ${ordinal(last.n)} ${CUT_OFF_WORDS})` : ''}`;
  const checks = (/** @type {number} */ n) => `${n} ${n === 1 ? 'check' : 'checks'}`;
  let lastWords;
  if (last.cutOff || last.ran === 0) lastWords = refusalWords('audit-try', 'none-ran', {});
  else if (last.failed === 0) lastWords = `${checks(last.passed)} passed`;
  else if (last.passed === 0) lastWords = `${checks(last.failed)} failed`;
  else lastWords = `${checks(last.passed)} passed, ${last.failed} failed`;
  return `${count} · last try: ${lastWords}`;
}

/** tool kinds in the order the Audit tally lists them; anything else follows alphabetically */
const TALLY_ORDER = ['read', 'grep', 'write', 'edit'];

/**
 * "tools: read 16 · grep 22 · write 5 · denied 0" — the step's tool calls by kind, then how many the gate denied (PRD v1.106 Part 5 C). The
 * `shell_`/`ctx_` prefixes are stripped like the rest of the page. `null` when no tool log was saved (nothing honest to count).
 * @param {Record<string, number>|null|undefined} byTool @param {number|null|undefined} blocked
 * @returns {string|null}
 */
export function toolsTallyLine(byTool, blocked) {
  if (!byTool || typeof byTool !== 'object') return null;
  const named = Object.entries(byTool).map(([k, n]) => [k.replace(/^shell_/, '').replace(/^ctx_/, ''), n]);
  named.sort((a, b) => {
    const ia = TALLY_ORDER.indexOf(String(a[0]));
    const ib = TALLY_ORDER.indexOf(String(b[0]));
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || String(a[0]).localeCompare(String(b[0]));
  });
  return `tools: ${[...named.map(([k, n]) => `${k} ${n}`), `denied ${typeof blocked === 'number' ? blocked : 0}`].join(' · ')}`;
}

/**
 * A step's tries in order: each graded try (it ran checks) and, last, the one cut off with no check run (D2). `ran` is how many checks ran,
 * `passed`/`failed` how they went; a cut-off try ran none. The Audit, the step card and the Run summary all read this one list.
 * @param {any[]} attempts @param {any} cutOffTry
 * @returns {Array<{words?: string, n: number, cutOff: boolean, outcome: string|null, iteration: number|null, ran: number, passed: number, failed: number, thinking: string|null}>}
 */
function triesOf(attempts, cutOffTry) {
  const graded = (Array.isArray(attempts) ? attempts : []).filter((a) => Array.isArray(a.checks)).map((a) => ({
    n: a.n,
    cutOff: false,
    outcome: a.outcome ?? null,
    iteration: typeof a.iteration === 'number' ? a.iteration : null,
    ran: a.checks.length,
    passed: a.checks.filter((/** @type {any} */ c) => c.pass).length,
    failed: a.checks.filter((/** @type {any} */ c) => !c.pass).length,
    thinking: typeof a.thinking === 'string' ? a.thinking : null,
  }));
  if (!cutOffTry) return graded;
  return [...graded, {
    words: CUT_OFF_WORDS, n: graded.length + 1, cutOff: true, outcome: null, iteration: typeof cutOffTry.iteration === 'number' ? cutOffTry.iteration : null, ran: 0, passed: 0, failed: 0, thinking: typeof cutOffTry.thinking === 'string' ? cutOffTry.thinking : null,
  }];
}

/** the words for a `check-passes` result that no `check-run` named (an old spine), and the one tree-changed question, both code-owned here */
const FILES_CHANGED_QUESTION = 'did it change any file?';

/**
 * A rule line's failing reasons, one per `close: <stage>: …` line of a check's detail, each with that prefix (and the `line N: ` the check row
 * already names) removed. A detail with no `close:` lines is one reason: its own first line.
 * @param {string|null|undefined} detail
 * @returns {string[]}
 */
function reasonsOf(detail) {
  if (typeof detail !== 'string' || detail.trim() === '') return [];
  const lines = detail.split('\n').map((l) => l.trim()).filter((l) => l !== '');
  const closeLines = lines.filter((l) => l.startsWith('close: '));
  if (closeLines.length === 0) return [lines[0]];
  return closeLines.map((l) => l.replace(/^close: [^:]+: /, '').replace(/^line \d+: /, ''));
}

/**
 * The try line's gap: the first failing reason, and how many more there are (PRD v1.106 Part 5 C). ONE function, beside {@link stageQuestionText}.
 * @param {string|null|undefined} detail
 * @returns {{ line: string, more: number }|null}
 */
export function gapOneLine(detail) {
  const reasons = reasonsOf(detail);
  return reasons.length === 0 ? null : { line: reasons[0], more: reasons.length - 1 };
}

/**
 * "from line 1 ~ under $450; not a red-eye" — the job line(s) a check serves and the `~` rules written under them (the signed `jobLines`).
 * `null` when the stage serves no job line (a mandatory guard).
 * @param {number[]} fromLine @param {any} spec
 * @returns {string|null}
 */
export function fromLineText(fromLine, spec) {
  if (!Array.isArray(fromLine) || fromLine.length === 0) return null;
  const lines = Array.isArray(spec?.jobLines) ? spec.jobLines : [];
  return fromLine.map((n) => {
    const rule = lines.find((l) => l && l.n === n)?.rule;
    return `from line ${n}` + (typeof rule === 'string' && rule !== '' ? ` ~ ${rule}` : '');
  }).join(' · ');
}

/**
 * One try's checks in the order they RAN (choice 6), worded: `{n, type, name, question, pass, detail, gap, more, reasons, from}`.
 * A `tree-changed` result is the declared `files-changed` stage; a `check-passes` result is the stage its `check-run` named.
 * @param {Array<{type: string, pass: boolean, detail: string|null, name: string|null}>} checks
 * @param {Map<string, any>|null} kindMeta @param {any} spec
 */
function tryChecksOf(checks, kindMeta, spec) {
  const metas = kindMeta ? [...kindMeta] : [];
  const filesChanged = metas.find(([, m]) => m.kind === 'files-changed') ?? null;
  const others = metas.filter(([, m]) => m.kind !== 'files-changed');
  return checks.map((c, i) => {
    let name = c.name;
    let meta = name && kindMeta ? kindMeta.get(name) ?? null : null;
    if (c.type === 'tree-changed' && filesChanged) { name = filesChanged[0]; meta = filesChanged[1]; }
    if (c.type === 'check-passes' && !meta && others.length === 1) { name = others[0][0]; meta = others[0][1]; }
    const reasons = c.pass ? [] : reasonsOf(c.detail);
    const gap = c.pass ? null : gapOneLine(c.detail);
    return {
      n: i + 1,
      type: c.type,
      name: name ?? c.type,
      question: c.type === 'tree-changed' ? FILES_CHANGED_QUESTION : (meta?.question ?? null),
      pass: c.pass,
      // a files-changed result names its count; a failing check-passes names its reasons (folded on the page), a passing one nothing
      note: c.type === 'tree-changed' ? c.detail : (c.pass ? null : `${reasons.length} reason${reasons.length === 1 ? '' : 's'}`),
      gap: gap ? gap.line : null,
      more: gap ? gap.more : 0,
      moreText: gap && gap.more > 0 ? `(+${gap.more} more)` : null,
      reasonsLabel: reasons.length > 1 ? `the ${reasons.length} reasons` : null,
      reasons,
      from: meta ? fromLineText(meta.fromLine, spec) : null,
    };
  });
}

/**
 * "output judged: output/steps/1.json · 2.1 KB · sha256 674b…30" — the file a try's check read (PRD v1.106 Part 5 choice 14). ONE place owns
 * these words. `size` is bytes under 1 KB, else KB with one decimal; the hash shows its first 4 and last 2 characters.
 * @param {{path: string|null, bytes: number|null, sha256: string|null}} o
 * @returns {string}
 */
export function judgedFileLine(o) {
  const size = typeof o.bytes === 'number' ? (o.bytes < 1024 ? `${o.bytes} B` : `${(o.bytes / 1024).toFixed(1)} KB`) : null;
  const sha = typeof o.sha256 === 'string' && o.sha256.length >= 8 ? `sha256 ${o.sha256.slice(0, 4)}…${o.sha256.slice(-2)}` : null;
  return ['output judged:', [o.path ?? 'a file', size, sha].filter(Boolean).join(' · ')].join(' ');
}

/** a worded check as the `{name, verdict, question}` stage shape the attempt headline reads */
function stageOfCheck(c) {
  return { name: c.name, verdict: c.pass ? 'satisfied' : 'needs_revision', question: c.question };
}

/**
 * The close's stage names, in declared order — `close[].name` (a hand-authored
 * command close) or `closeDecl.stages[].name` (an authored declaration); the
 * two are mutually exclusive (`validateJob`'s own `close-duplicated` red).
 * `null` when neither carries a named stage (an old/malformed spec) — never a
 * fabricated placeholder.
 * @param {any} spec
 * @returns {string|null}
 */
export function successFromSpec(spec) {
  if (!spec || typeof spec !== 'object') return null;
  // a one-list job (Addendum 2026-11-14 (c) piece 3): the checks ARE its rows, in the card's own words, never the stage names
  if (carriesOneList(spec.closeDecl)) return checksOfClose(spec.closeDecl, spec.jobLines ?? null).map((c) => c.text).join(' · ');
  const stages = Array.isArray(spec.close) ? spec.close
    : (spec.closeDecl && Array.isArray(spec.closeDecl.stages) ? spec.closeDecl.stages : null);
  if (!stages) return null;
  const names = stages.filter((s) => s && typeof s.name === 'string' && s.name.length > 0).map((s) => s.name);
  return names.length > 0 ? names.join(' · ') : null;
}

/**
 * The Audit's check list (hamr ruling A): the card's own sections (planFromSpec for the checks and Not checked, confirmProtections for Always checked) with each row's
 * result read from the run's recorded stage verdicts ({@link checksOf}), never re-derived. `null` for a run with no signed spec (nothing to list).
 * @param {{spine: string, patient: string|null}} row @param {any[]} records @param {any} spec @param {{ home?: string, sessionsRoot?: string }} opts @param {ReturnType<typeof readChecks>} [c] what {@link readChecks} read (the caller's, when it has one)
 */
function auditChecksFor(row, records, spec, opts, c = checksReadOf(row, records, spec)) {
  if (!spec || typeof spec !== 'object') return null;
  const ledgerDir = sessionDirForRow(row, opts);
  const plan = planFromSpec(spec, ledgerDir ? readDraftLedger(ledgerDir) : null, { signed: true });
  /** @type {string[]} */
  let guards = [];
  if (spec.closeDecl && typeof spec.closeDecl.lang === 'string' && typeof spec.verdictType === 'string') {
    try {
      guards = confirmProtections({
        verdictType: spec.verdictType, lang: spec.closeDecl.lang, jobLines: Array.isArray(spec.jobLines) ? spec.jobLines : null, closeDecl: spec.closeDecl,
        writeScope: Array.isArray(spec.writeScope) && spec.writeScope.every((/** @type {any} */ x) => typeof x === 'string') ? spec.writeScope : null,
      });
    } catch { guards = []; }
  }
  const got = c ? checksBoxOf(c, spec) : null;
  const results = got ? new Map(got.stages.filter((/** @type {any} */ x) => !x.notReached).map((/** @type {any} */ x) => [x.name, x.passed === true])) : null;
  return auditChecksOf(plan, guards, results, c?.fence ? c.fence.blocked : null, got !== null && got.notReached !== undefined, c ? { results: c.rows, unclaimed: c.unclaimed } : { results: new Map(), unclaimed: new Map() });
}

/**
 * The write fence plus the guard checks a close actually carries — reusing
 * {@link confirmProtections} (`src/authorflow.js`), the SAME function the
 * authoring CLI's confirm turn shows a person, never a second hand-typed list
 * (build spec item 2). Guard names only resolve for a `closeDecl` spec
 * (`classGuards` needs its `lang`+the spec's `verdictType`); an old-shape
 * `close`-array spec falls back to the write fence alone — its guard stages
 * (e.g. `no-suppressions`) already show up in {@link successFromSpec}'s own
 * stage list, and inventing a second detector to relabel them as "guards" here
 * would be exactly the per-age special-casing the build spec rules out.
 * `confirmProtections` itself can throw for an unrecognized verdictType/lang
 * (a spec this panel was never validated against) — caught here so a stale or
 * hand-edited spec never 500s the Job tab, only shows less than it could.
 * @param {any} spec
 * @returns {string|null}
 */
export function guardrailsFromSpec(spec) {
  if (!spec || typeof spec !== 'object') return null;
  const writeScope = Array.isArray(spec.writeScope) && spec.writeScope.every((s) => typeof s === 'string')
    ? spec.writeScope : null;
  const fenceLine = writeScope && writeScope.length > 0
    ? `write fence — the run may only change files matching: ${writeScope.join(', ')}` : null;
  if (spec.closeDecl && typeof spec.closeDecl.lang === 'string' && typeof spec.verdictType === 'string') {
    try {
      const lines = confirmProtections({ verdictType: spec.verdictType, lang: spec.closeDecl.lang, writeScope, closeDecl: spec.closeDecl });
      if (lines.length > 0) return lines.join(' · ');
    } catch { /* falls through to the write-fence-only line below */ }
  }
  return fenceLine;
}

/**
 * The granted tool list, RAW (as declared, in order) — `null` when the spec
 * carries none (a job may legally declare no `tools` at all). The one owner
 * of this array; {@link toolsFromSpec}'s joined display string is derived
 * from it, and item 3 (2026-09-25)'s "offered, never used" line on the Run
 * tab reads this raw array directly (`toolsList` on the Job response) rather
 * than reverse-parsing the joined string.
 * @param {any} spec
 * @returns {string[]|null}
 */
function toolsListFromSpec(spec) {
  if (!spec || typeof spec !== 'object') return null;
  if (!Array.isArray(spec.tools) || spec.tools.length === 0) return null;
  const names = spec.tools.filter((t) => typeof t === 'string' && t.length > 0);
  return names.length > 0 ? names : null;
}

/**
 * The Job tab's MCP rows (piece 8): the signed flow type (in the card's own words), the server and the tools the job signed, plus a ticket filter / watched fields when the spec
 * carries them. `null` for a plain job (no MCP rows at all).
 * @param {any} spec
 * @returns {{flowType: string, server: string, tools: string[], ticketFilter?: any, ticketFilterWords?: string|null, ticketWatch?: string[]}|null}
 */
function mcpDetailFromSpec(spec) {
  const m = spec?.mcp;
  if (!m || typeof m.server !== 'string' || !Array.isArray(m.tools)) return null;
  return {
    flowType: FLOW_TYPE_LABELS[flowTypeOf(spec)], server: m.server, tools: m.tools.filter((/** @type {any} */ t) => typeof t === 'string'),
    ...(spec.ticketFilter ? { ticketFilter: spec.ticketFilter, ticketFilterWords: ticketFilterWords(spec.ticketFilter) } : {}), ...(Array.isArray(spec.ticketWatch) ? { ticketWatch: spec.ticketWatch } : {}),
  };
}

/**
 * The granted tool list, verbatim, in declared order — `null` when the spec
 * carries none (a job may legally declare no `tools` at all).
 * @param {any} spec
 * @returns {string|null}
 */
function toolsFromSpec(spec) {
  const names = toolsListFromSpec(spec);
  return names ? names.join(' · ') : null;
}

/**
 * The Signed row of the Job tab: `YYYY-MM-DD HH:MM · <first 6 of specHash>`, the time being the run's FIRST `job-start`
 * in local time (hamr, P7). `null` when either part is not on record — never a made-up stamp.
 * @param {string|null|undefined} ts an ISO stamp @param {string|null|undefined} hash
 * @returns {string|null}
 */
export function signedLine(ts, hash) {
  const t = typeof ts === 'string' ? new Date(ts) : null;
  if (!t || Number.isNaN(t.getTime()) || typeof hash !== 'string' || hash.length < 6) return null;
  const p2 = (/** @type {number} */ n) => String(n).padStart(2, '0');
  return `${t.getFullYear()}-${p2(t.getMonth() + 1)}-${p2(t.getDate())} ${p2(t.getHours())}:${p2(t.getMinutes())} · ${hash.slice(0, 6)}`;
}

/**
 * The Job box's text for a signed spec: the person's own numbered lines (a `~` line per entry of `rules`, or — for a spec
 * signed before `rules` existed — per '; '-split piece of `rule`), or — for
 * an older job that saved no job lines — the signed goal sentence as the one line.
 * @param {any} spec @returns {string}
 */
export function jobTextFromSpec(spec) {
  if (Array.isArray(spec?.jobLines) && spec.jobLines.length) {
    return spec.jobLines.map((/** @type {any} */ l) => [String(l.text), ...(Array.isArray(l.rules) ? l.rules.map((r) => `~ ${r}`) : l.rule ? String(l.rule).split('; ').map((r) => `~ ${r}`) : [])].join('\n')).join('\n');
  }
  return typeof spec?.goal === 'string' ? spec.goal : '';
}

/**
 * The Inputs box's text for a signed spec: its numbered inputs, or — for an older job — `repo: <source>` from the
 * caller's best knowledge of the source (or empty).
 * @param {any} spec @param {string} source @returns {string}
 */
export function inputsTextFromSpec(spec, source) {
  if (Array.isArray(spec?.inputs) && spec.inputs.length) return spec.inputs.map((/** @type {any} */ i) => `${i.label}: ${i.value}`).join('\n');
  return source ? `repo: ${source}` : '';
}

/**
 * `<src/panel>/../../jobs` — the repo's `jobs/` directory of signed specs,
 * resolved from the bareloop PACKAGE ROOT (this module's own on-disk
 * location), never from `process.cwd()` — a panel launched from any working
 * directory must resolve the same jobs/ dir (item 2, 2026-09-25).
 * @returns {string}
 */
function jobsDir() {
  return join(HERE, '..', '..', 'jobs');
}

/**
 * `GET /api/runs/:runid/job` — the Job tab, filled from the first source
 * that actually resolves (item 2, 2026-09-25), in order:
 *  (a) the bundle's own `spec.json` (a `bareloop run` bundle keeps one
 *      beside its `runs/` dir) — the pre-existing path, unchanged;
 *  (b) `jobs/<job>.json` in the repo's own jobs/ dir (resolved from the
 *      package root) — its `jobSpecHash` is compared against the run's own
 *      job-start `specHash`; a mismatch is shown, never hidden (the job may
 *      have been edited since this run signed it);
 *  (c) NEW (item 2, 2026-09-25): the run's own `resolved-spec.json`, found
 *      beside the spine via {@link sourceNearSpine} — a person-path (`--spec`
 *      or a source-seed-backed JOBS-table row) run's signed copy, never
 *      searched for, only read when the on-disk shape unambiguously names it;
 *  (d) the run's own job-start record (goal/model/budgetUsd/verdictType only
 *      — a narrower, unsigned record, `resolved:false`);
 *  else every spec-only field reads `'not recorded'`, never fabricated.
 * `resolvedFrom` names which of these actually supplied the fields, shown in
 * the page. `source`/`destination` are resolved SEPARATELY from the rest (any
 * branch above may supply the goal/close/etc while carrying no source.json of
 * its own) — from the source front door's manifest when `sourceNearSpine`
 * finds one, else the run list's own recorded `patient` path for a `source`
 * with no manifest, else `'not recorded'`. `success`/`guardrails`/`tools` come
 * from the resolved SPEC only (a) (b) (c) — a job-start record and `none()`
 * carry no close/writeScope/tools at all, so those stay `'not recorded'`.
 * @param {string} runid
 * @param {{ home?: string, schedules?: ReturnType<typeof createScheduleDoor> }} [opts]
 * @returns {any|null}
 */
export function getRunJob(runid, opts = {}) {
  const body = withThinkingRow(getRunJobBody(runid, opts), runid, opts);
  if (!body || !opts.schedules) return body;
  try {
    const door = /** @type {ReturnType<typeof createScheduleDoor>} */ (opts.schedules);
    const { rows } = readRunList(opts);
    const row = rows.find((r) => r && r.runid === runid);
    const job = row ? row.job : body.job;
    const nos = runNumbers(rows);
    const cur = door.readSchedule(job);
    const started = startedWords(row ? triggerRecordOf(row) : null, row ? atMs(row) : null);
    const spec = cur ? cur.spec : null;
    const schedule = jobScheduleWords({
      trigger: cur ? cur.trigger : null, originNo: cur ? (nos.get(cur.originRunid) ?? null) : null,
      model: spec && typeof spec.model === 'string' ? spec.model : null,
      destination: cur ? (typeof cur.destination === 'string' && cur.destination !== '' ? cur.destination : recordDestinationOfRun(rows.find((r) => r && r.runid === cur.originRunid))) : null,
      home: door.userHome, waiting: cur ? door.isWaiting(job) : false,
    });
    return { ...body, started, schedule };
  } catch { return body; }
}

/** The ONE Destination record of a run (its source.json `destination`); `null` = no record or none set. @param {any} row @returns {string|null} */
function recordDestinationOfRun(row) {
  if (!row || typeof row.spine !== 'string') return null;
  const { sourceJsonPath } = sourceNearSpine(row.spine);
  return sourceJsonPath ? readManifestDestination(sourceJsonPath) : null;
}

/**
 * PRD v1.106 Part 3 — the Job tab's `Thinking` row, worded by src/thinking.js and ALWAYS present (hamr 2026-10-18). The rule shown is
 * the job's signed "Thinking on" tick for a run whose spine recorded thinking decisions, `—` for a run from before the thinking rule; a tick that cannot be read counts as not ticked (the default), never an empty row.
 * @param {any|null} body the Job tab body @param {string} runid @param {{ home?: string }} opts
 * @returns {any|null}
 */
function withThinkingRow(body, runid, opts) {
  if (!body) return body;
  const { thinkingTick, ...rest } = body;
  let recorded = false;
  try {
    const row = findRunRow(runid, opts);
    recorded = !!row && existsSync(row.spine) && readSpine(row.spine, 'view').records.some((/** @type {any} */ r) => r?.type === 'thinking-decision');
  } catch { /* an unreadable spine has no records: the row reads — */ }
  return { ...rest, thinking: thinkingJobText(thinkingTick === true, recorded) };
}

/** @param {string} runid @param {{ home?: string }} opts */
function getRunJobBody(runid, opts) {
  const row = findRunRow(runid, opts);
  if (!row) return null;

  // a run that ended BEFORE it started (refused or skipped: a listed row, no spine file) still has its session folder: its path names it (R7b), so the signed job shows from there
  const near = sourceNearSpine(row.spine);
  let manifest = null;
  if (near.sourceJsonPath) {
    try { manifest = JSON.parse(readFileSync(near.sourceJsonPath, 'utf8')); } catch { manifest = null; }
  }

  /** @param {string|null} v @returns {string} */
  const notRecorded = (v) => (typeof v === 'string' && v.length > 0 ? v : 'not recorded');
  const sourceDisplay = () => {
    if (manifest && typeof manifest.source === 'string' && manifest.source.length > 0) return manifest.source;
    if (typeof row.patient === 'string' && row.patient.length > 0) return row.patient;
    return 'not recorded';
  };
  const destDisplay = () => {
    if (manifest && typeof manifest.destination === 'string' && manifest.destination.length > 0) return manifest.destination;
    return 'not recorded';
  };

  // Read this run's job-start records once: the FIRST (when the run began: the Signed row's time) and the LATEST leg's (what the run ended
  // under: the hash, the caps, the model). A resume under raised caps is a re-signed spec on its latest leg (`latestJobStart`, src/legs.js).
  let jobStart = null;
  /** @type {any[]|null} the spine's records, read once for the Signed row too */
  let spineRecords = null;
  if (existsSync(row.spine)) {
    try {
      const { records } = readSpine(row.spine, 'view');
      spineRecords = records;
      jobStart = firstJobStart(records);
    } catch { jobStart = null; }
  }
  const latestStart = spineRecords ? latestJobStart(spineRecords) : null;
  // A spec is a repeatable SHAPE and may legally omit `model` (resolved at
  // run time — `resolveWorkerModel`, e.g. `resolved-spec.json` for run
  // mu2p83go carries no `model` key at all, `deepseek-flash` was resolved and
  // only the job-start record says so): the job-start record's own `model` is
  // the real fact for what actually ran, shown whenever the spec itself is
  // silent on it — never a second age-conditioned code path, just the more
  // specific of two real fields.
  const modelDisplay = (/** @type {any} */ spec) => notRecorded(
    typeof spec.model === 'string' && spec.model.length > 0 ? spec.model
      : (typeof latestStart?.model === 'string' ? latestStart.model : null),
  );

  // the Signed row: the run's FIRST job-start, local time (P7)
  let firstStart = jobStart;
  // the check list's rows as the drafting ended, from the run's own session folder (none for a CLI or imported run: the plan then names a row from its key)
  const ledgerOf = () => { const dir = sessionDirForRow(row, opts); return dir ? readDraftLedger(dir) : null; };
  /** @param {any} spec @param {boolean} resolved @param {string} resolvedFrom @param {string|null} note */
  const fromSpec = (spec, resolved, resolvedFrom, note) => ({
    // P7: the same plan model the chat's plan bubble is drawn from (src/panel/jobplan.js), read from the SIGNED spec
    plan: planFromSpec(spec, ledgerOf(), { signed: true }),
    jobLines: Array.isArray(spec.jobLines) ? spec.jobLines : null,
    inputs: Array.isArray(spec.inputs) && spec.inputs.length ? spec.inputs : [{ n: 1, label: 'repo', value: sourceDisplay() }],
    signedAt: typeof firstStart?.ts === 'string' ? firstStart.ts : null,
    specHash: typeof latestStart?.specHash === 'string' ? latestStart.specHash : null,
    signed: signedLine(firstStart?.ts, typeof latestStart?.specHash === 'string' ? latestStart.specHash : null),
    runid,
    job: typeof spec.job === 'string' ? spec.job : row.job,
    resolved,
    resolvedFrom,
    checkType: checkTypeLabel(typeof spec.verdictType === 'string' ? spec.verdictType : null, row.at),
    checkTypeTitle: checkTypeTitle(typeof spec.verdictType === 'string' ? spec.verdictType : null, row.at),
    model: modelDisplay(spec),
    description: typeof spec.description === 'string' && spec.description.length > 0 ? spec.description : null,
    goal: notRecorded(typeof spec.goal === 'string' ? spec.goal : null),
    budgetUsd: typeof spec.budgetUsd === 'number' ? spec.budgetUsd : null,
    maxWallMs: typeof spec.maxWallMs === 'number' ? spec.maxWallMs : null,
    source: sourceDisplay(),
    destination: destDisplay(),
    success: notRecorded(successFromSpec(spec)),
    guardrails: notRecorded(guardrailsFromSpec(spec)),
    tools: notRecorded(toolsFromSpec(spec)),
    toolsList: toolsListFromSpec(spec),
    mcp: mcpDetailFromSpec(spec),
    thinkingTick: spec.thinking === true,
    note,
  });
  const none = () => ({
    plan: null, jobLines: null, inputs: [{ n: 1, label: 'repo', value: sourceDisplay() }], signedAt: null, specHash: null, signed: null,
    runid,
    job: row.job,
    resolved: false,
    resolvedFrom: 'none',
    checkType: 'unknown',
    checkTypeTitle: null,
    model: 'not recorded',
    description: null,
    goal: 'not recorded',
    budgetUsd: null,
    maxWallMs: null,
    source: sourceDisplay(),
    destination: destDisplay(),
    success: 'not recorded',
    guardrails: 'not recorded',
    tools: 'not recorded',
    toolsList: null,
    thinkingTick: false,
    note: refusalWords('run-spec', 'none', {}),
  });

  // (a) bundle spec.json — unchanged path, still tried first.
  if (existsSync(row.spine)) {
    const bundleDir = bundleDirForSpine(row.spine);
    const specPath = bundleDir ? join(bundleDir, 'spec.json') : null;
    if (specPath && existsSync(specPath)) {
      let spec = null;
      try { spec = JSON.parse(readFileSync(specPath, 'utf8')); } catch { spec = null; }
      if (spec && typeof spec === 'object') {
        return fromSpec(spec, true, 'bundle spec.json', null);
      }
    }
  }

  // (b) jobs/<job>.json in the repo's own jobs/ dir.
  const jobsSpecPath = join(jobsDir(), `${row.job}.json`);
  if (existsSync(jobsSpecPath)) {
    let spec = null;
    try { spec = JSON.parse(readFileSync(jobsSpecPath, 'utf8')); } catch { spec = null; }
    if (spec && typeof spec === 'object') {
      const specHash = typeof latestStart?.specHash === 'string' ? latestStart.specHash : null;
      let mismatch = false;
      if (specHash) {
        try { mismatch = jobSpecHash(spec) !== specHash; } catch { mismatch = false; }
      }
      const note = mismatch ? refusalWords('run-spec', 'edited', {}) : null;
      return fromSpec(spec, true, `jobs/${row.job}.json`, note);
    }
  }

  // (c) NEW — the run's own resolved-spec.json, found beside the spine.
  if (near.specPath) {
    // the spec the LATEST leg ran under (`signedSpecForRun`), else the original file: a resume under raised caps is a re-signed spec beside it
    const signed = spineRecords ? signedSpecForRun(row, spineRecords) : null;
    let spec = signed ? signed.spec : null;
    if (spec === null) { try { spec = JSON.parse(readFileSync(near.specPath, 'utf8')); } catch { spec = null; } }
    if (spec && typeof spec === 'object') {
      return fromSpec(spec, true, "the run's own resolved-spec.json", null);
    }
  }

  // (d) the run's own job-start record — narrower, unsigned.
  if (jobStart) {
    // the leg that ran last decides the hash, the cap and the rest; the run's FIRST job-start only says when it began
    const ls = latestStart ?? jobStart;
    return {
      plan: null, jobLines: null, inputs: [{ n: 1, label: 'repo', value: sourceDisplay() }],
      signedAt: typeof jobStart.ts === 'string' ? jobStart.ts : null,
      specHash: typeof ls.specHash === 'string' ? ls.specHash : null,
      signed: signedLine(jobStart.ts, ls.specHash),
      runid,
      job: typeof ls.job === 'string' ? ls.job : row.job,
      resolved: false,
      resolvedFrom: "the run's own start record",
      checkType: checkTypeLabel(typeof ls.verdictType === 'string' ? ls.verdictType : null, row.at),
      checkTypeTitle: checkTypeTitle(typeof ls.verdictType === 'string' ? ls.verdictType : null, row.at),
      model: notRecorded(typeof ls.model === 'string' ? ls.model : null),
      description: null,
      goal: notRecorded(typeof ls.goal === 'string' ? ls.goal : null),
      budgetUsd: typeof ls.budgetUsd === 'number' ? ls.budgetUsd : null,
      maxWallMs: null,
      source: sourceDisplay(),
      destination: destDisplay(),
      success: 'not recorded',
      guardrails: 'not recorded',
      tools: 'not recorded',
      toolsList: null,
      note: "from the run's own start record",
    };
  }

  return none();
}

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// REUSE WORKFLOW (hamr 2026-10-03; replaces P5 item 3's "Start from this"). A GREEN run — or an imported job — can be
// run again as the SAME signed workflow on a new source. This section is the ONE owner of (a) the prefill, (b) which
// boxes are locked, (c) the track record. The page asks; it never decides. A reuse is a NEW run (a new runid).
// Nothing here drafts: changing the goal, checks, guardrails, judge examples or model is Clear (then draft).
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The worker a signed spec ran: provider, baseUrl and model ('' when an older spec names none: bareloop keeps no default).
 * @param {any} spec
 * @returns {{provider: string, baseUrl?: string, model: string}}
 */
function workerOfSpec(spec) {
  const provider = typeof spec?.provider === 'string' ? spec.provider : '';
  const model = typeof spec?.model === 'string' ? spec.model : '';
  return { provider, ...(typeof spec?.baseUrl === 'string' && spec.baseUrl ? { baseUrl: spec.baseUrl } : {}), model };
}
/** @param {{provider: string, baseUrl?: string, model: string}} w @returns {string} one spelling of "the same worker" */
const workerId = (w) => `${w.provider}\u0000${w.baseUrl ?? ''}\u0000${w.model}`;
/**
 * The model id a reuse card's Model box shows for a row: the spec's own model when the row has a line for it, else the
 * row's first ticked line; `undefined` when there is no row or no such line.
 * @param {import('../providerrows.js').KeyRow|null} row
 * @param {string|null|undefined} specModel
 * @returns {string|undefined}
 */
function rowModelOf(row, specModel) {
  if (!row) return undefined;
  if (specModel && row.models.some((l) => l.model === specModel)) return specModel;
  return tickedLines([row])[0]?.line.model;
}
/**
 * The worker the reuse card's CURRENT Model box names: the Settings row's provider, baseUrl and Name. `null` when the
 * box is blank or names no row.
 * @param {string} model a Settings Name
 * @param {{ home?: string, provider?: string }} opts `provider` is the key's env name the card picked
 * @returns {{provider: string, baseUrl?: string, model: string}|null}
 */
function workerOfChoice(model, opts) {
  const c = modelChoiceFor(rowsForHome(keysHome(opts.home)), { provider: opts.provider, model });
  return c ? { provider: c.provider, ...(c.baseUrl ? { baseUrl: c.baseUrl } : {}), model: c.name } : null;
}

/**
 * The track record of a WORKFLOW: every LISTED run whose signed spec (the one its latest leg ran under) has this
 * `workflowKey` — the same goal, checks, guardrails, model and close, whatever source, destination or caps. One run =
 * ONE entry (a resumed run is one run, its FINAL outcome — `legsOf`), and a run that is still live is neither green
 * nor not-green yet. `avgSpendUsd` / `avgWallMs` average the FINISHED runs (a recorded terminal) whose figure is exact
 * (chain spend priced; working time from readable stamps, resume gaps excluded) — `null` when no run qualifies, never 0.
 * Read from the runs the panel already lists: no registry, no plan handover (hamr ruling A).
 * `opts.worker` narrows the record to runs on the same WORKER (provider + baseUrl + model — Model is open on a reuse, so
 * the key no longer separates models): `undefined` = every model, a worker = only runs whose signed spec ran that one,
 * `null` = no model chosen, so no run matches.
 * @param {string} key a {@link workflowKey}
 * @param {{ home?: string, worker?: {provider: string, baseUrl?: string, model: string}|null }} [opts]
 * @returns {{runs: number, green: number, notGreen: number, live: number, finished: number, avgSpendUsd: number|null, avgWallMs: number|null}}
 */
export function trackRecordFor(key, opts = {}) {
  const { rows } = readRunList(opts);
  let green = 0;
  let notGreen = 0;
  let live = 0;
  let finished = 0;
  let spendSum = 0;
  let spendN = 0;
  let wallSum = 0;
  let wallN = 0;
  for (const row of rows) {
    if (!row || !existsSync(row.spine)) continue;
    let records;
    try { records = readSpine(row.spine, 'view').records; } catch { continue; }
    const legs = legsOf(records);
    const signed = signedSpecForRun(row, records);
    if (!signed || workflowKey(signed.spec) !== key) continue;
    if (opts.worker !== undefined && (opts.worker === null || workerId(workerOfSpec(signed.spec)) !== workerId(opts.worker))) continue;
    const outcome = legs.at(-1)?.outcome ?? null;
    if (outcome === null && runIsAlive(row)) { live += 1; continue; }
    if (isReusableGreen(outcome)) green += 1; else notGreen += 1;
    // the averages read FINISHED runs only (a recorded terminal), and only figures that are exact: an unpriced run
    // or one with unreadable stamps is left out, never counted as $0 or 0 min (unknown is never zero)
    if (outcome === null) continue;
    finished += 1;
    // an already-green run counts as green above, but its ~$0 spend and near-zero wall are not a real run's cost: it stays out of the averages
    if (outcome === 'already-green') continue;
    const sp = chainSpend(records);
    if (sp.complete) { spendSum += sp.usd; spendN += 1; }
    const wall = legsWallMs(legs);
    if (wall.ms !== null && wall.complete) { wallSum += wall.ms; wallN += 1; }
  }
  return {
    runs: green + notGreen + live, green, notGreen, live, finished,
    avgSpendUsd: spendN > 0 ? spendSum / spendN : null,
    avgWallMs: wallN > 0 ? wallSum / wallN : null,
  };
}

/**
 * The estimate line above a reuse card (code-owned fixed text): `Same job — G green · N not green · about $X and
 * M min a run`, from the workflow's own listed runs. What is unknown is said, never rendered as $0 or 0 min.
 * @param {{runs?: number, green: number, notGreen: number, finished?: number, avgSpendUsd: number|null, avgWallMs?: number|null}|null} record
 * @returns {string}
 */
export function reuseLine(record) {
  if (!record) return 'Same job';
  if ('runs' in record && record.runs === 0) return 'Same job — no runs yet on this model';
  const head = `Same job — ${record.green} green · ${record.notGreen} not green`;
  const wallMs = record.avgWallMs ?? null;
  const cost = record.avgSpendUsd === null ? null : panelMoney2(record.avgSpendUsd);
  const mins = wallMs === null ? null : (wallMs < 60_000 ? '<1' : String(Math.round(wallMs / 60_000)));
  if (cost !== null && mins !== null) return `${head} · about ${cost} and ${mins} min a run`;
  if (cost !== null) return `${head} · about ${cost} a run, time not recorded`;
  if (mins !== null) return `${head} · about ${mins} min a run, cost not recorded`;
  return (record.finished ?? record.green + record.notGreen) === 0
    ? `${head} · no finished run yet to price or time`
    : `${head} · cost and time not recorded`;
}

/**
 * `start-from` (the route keeps its name) for one listed run: the card prefilled from the run's SIGNED job, which
 * the track record (v1.101: nothing is locked, every box is open). The job boxes carry the signed values, read by the
 * SAME readers the Job tab uses (`successFromSpec`/`guardrailsFromSpec`); the open four — Source, Destination, the
 * $ cap and the Time cap — start at what the run had. `ok:false` when the run's signed job is not on disk (nothing
 * to copy: change the job: Clear the card). `null` when the runid is not listed.
 * @param {string} runid
 * @param {{ home?: string, model?: string, provider?: string }} [opts] `model` = the Model box's current Name (the estimate counts only runs on that worker); absent = the card's own Model
 * @returns {{ok: true, origin: {runid: string, job: string}, outcome: string|null, neverRan: boolean, lastRows: Record<string, 'yes'|'no'>, card: Record<string, any>, from: 'signed job',
 *   note: string|null,
 *   specHash: string, workflowKey: string, spec: any, specPath: string, specNamesModel: boolean,
 *   specWorker: {provider: string, endpoint: string, label: string},
 *   trackRecord: ReturnType<typeof trackRecordFor>, line: string}|{ok: false, error: string}|null}
 */
export function getStartFrom(runid, opts = {}) {
  const { rows, events } = readRunList(opts);
  const row = rows.find((r) => r && r.runid === runid);
  if (!row) return null;
  // a ticket the job's filter SKIPPED has no log (R5) but its session kept the signed job beside where the log would be: the no-schedule "Run it anyway" (am3) starts from it
  // R9 (9b.2): so does a run refused before its first step (a refused run-start fetch, a locked-token look): it has no log either, and its session kept the signed job the same way
  const skipped = neverRanPlan(events, row);
  if (!existsSync(row.spine) && !skipped) return { ok: false, error: refusalWords('reuse-refused', 'no-log', {}) };
  const records = skipped ? [] : readSpine(row.spine, 'view').records;
  const signed = skipped ? skippedSignedSpec(row) : signedSpecForRun(row, records);
  if (!signed) return { ok: false, error: refusalWords('reuse-refused', 'no-signed-job', {}) };
  const near = sourceNearSpine(row.spine);
  const spec = signed.spec;
  /** @type {Record<string, any>} */
  let saved = {};
  if (near.specPath) {
    try {
      const raw = JSON.parse(readFileSync(join(dirname(near.specPath), 'card.json'), 'utf8'));
      if (raw && typeof raw === 'object') saved = raw;
    } catch { saved = {}; }
  }
  let manifest = null;
  if (near.sourceJsonPath) { try { manifest = JSON.parse(readFileSync(near.sourceJsonPath, 'utf8')); } catch { manifest = null; } }
  const jobStart = latestJobStart(records);
  const card = reuseCardFromSpec(spec, {
    model: typeof saved.model === 'string' && saved.model ? saved.model
      : (rowModelOf(findRow(rowsForHome(keysHome(opts.home)), { provider: spec.provider, baseUrl: spec.baseUrl, model: spec.model }), spec.model)
        ?? (typeof jobStart?.model === 'string' ? jobStart.model : '')),
    source: typeof saved.source === 'string' && saved.source ? saved.source : (typeof manifest?.source === 'string' ? manifest.source : (typeof row.patient === 'string' ? row.patient : '')),
    // a card saved by P7 or later keeps the Inputs text the person typed
    inputs: typeof saved.inputs === 'string' && saved.inputs ? saved.inputs : '',
    // ONE Destination: the record (source.json) is the only place it is read from (a plain-files folder, a review's report folder, a repo job's fence); never the saved card or the signed fence
    destination: manifest === null ? undefined : (typeof manifest.destination === 'string' ? manifest.destination : ''),
    jobName: row.job,
  });
  const key = workflowKey(spec);
  const trackRecord = trackRecordFor(key, { ...opts, worker: workerOfChoice(opts.model ?? card.model, { ...opts, provider: opts.provider ?? card.provider }) });
  return {
    ok: true,
    origin: { runid, job: row.job },
    // the run's terminal outcome — the Reuse start (POST /api/author/start) reuses a green or already-green run only.
    // T D.2: a SCHEDULED run's green reads `green-held` until the person accepts it, so that same refusal holds it unchanged
    outcome: (() => {
      const o = legsOf(records).at(-1)?.outcome ?? null;
      return isReusableGreen(o) && heldScheduled(records, triggerRecordOf(row)) ? 'green-held' : o;
    })(),
    // R9 (9b.2): the run ended before its first step at $0 (see neverRanPlan): the signed job stands, so an unchanged Reuse is "Sign & run", not a redraft
    neverRan: skipped,
    // what that run answered to "Is the last row a total?" per sheet (src/lastrow.js): a scheduled start, which nobody can answer, uses it
    lastRows: lastRowAnswers(manifest),
    card,
    from: 'signed job',
    note: Array.isArray(spec.jobLines) && spec.jobLines.length ? null : 'older job — numbered lines were not saved',
    specHash: signed.specHash,
    workflowKey: key,
    spec,
    specPath: signed.specPath,
    // an older spec signed before models were required names none: the Resume card then opens its Model box (run-u takes `--model`)
    specNamesModel: typeof spec.model === 'string' && spec.model !== '',
    // what resolveWorker will hold a picked line to: the spec's shape, and its endpoint when it names one ('' = any endpoint)
    specWorker: {
      provider: String(spec.provider),
      endpoint: typeof spec.baseUrl === 'string' && spec.baseUrl.trim() !== '' ? endpointOf(String(spec.provider), spec.baseUrl) : '',
      label: SHAPES.find((x) => x.id === spec.provider)?.label ?? String(spec.provider),
    },
    trackRecord,
    line: reuseLine(trackRecord),
  };
}

/**
 * The signed job a SKIPPED run's session left (`resolved-spec.json` beside where its log would be), or null. A skipped run has no `job-start` to name the hash, so the file stands as the
 * session saved it; whatever starts from it is signed afresh by the start's own gates.
 * @param {{ spine: string }} row @returns {{spec: any, specPath: string, specHash: string}|null}
 */
function skippedSignedSpec(row) {
  const { specPath } = sourceNearSpine(row.spine);
  if (!specPath) return null;
  try {
    const spec = JSON.parse(readFileSync(specPath, 'utf8'));
    return spec && typeof spec === 'object' ? { spec, specPath, specHash: jobSpecHash(spec) } : null;
  } catch { return null; }
}

/**
 * T Part 3: a job's listed runs, newest first, each with its signed spec (null when not on disk), its terminal outcome and
 * its parsed spine. The schedule door's gate (`greenFor`) reads this; nothing here builds a run context.
 * @param {string} job
 * @param {{ home?: string }} [opts]
 * @returns {{runid: string, outcome: string|null, spec: any, records: any[], ticket?: number}[]}
 */
export function jobRunsOf(job, opts = {}) {
  const { rows } = readRunList(opts);
  /** @type {{runid: string, outcome: string|null, spec: any, records: any[], ticket?: number}[]} */
  const out = [];
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if (!row || row.job !== job || !existsSync(row.spine)) continue;
    let records;
    try { records = readSpine(row.spine, 'view').records; } catch { continue; }
    const outcome = legsOf(records).at(-1)?.outcome ?? null;
    // T D.2: a scheduled run's green is HELD until accepted, so it is not a good run for the schedule gate either
    out.push({
      // real green ONLY on purpose: the schedule gate's held-green rule (guard: tests/already-green-delivers.test.js (e))
      runid: row.runid, outcome: outcome === 'green' && heldScheduled(records, triggerRecordOf(row)) ? 'green-held' : outcome, spec: signedSpecForRun(row, records)?.spec ?? null, records,
      // a Tickets run's ticket number (the run list row carries it): the schedule signed with the job starts after this one (R7)
      ...(Number.isInteger(row.ticket) ? { ticket: row.ticket } : {}),
    });
  }
  return out;
}

/**
 * The Reuse workflow picker's list: one entry per JOB (same-job identity = `workflowKey`, the one `getStartFrom` uses)
 * that has at least one GREEN local run, newest green first. `runid` = that job's newest green run, so the page hands
 * it to the existing start-from flow unchanged; `line` is `getStartFrom`'s own estimate line (never a second
 * spelling). Local runs only — an imported job keeps its Reuse button in the Import view. $0, read-only.
 * @param {{ home?: string, model?: string, provider?: string }} [opts] `model` passes through to the estimate line, as start-from's does
 * @returns {{job: string, runid: string, checkType: 'deterministic'|'rubric', line: string}[]}
 */
export function listReuseJobs(opts = {}) {
  const { rows } = readRunList(opts);
  const seen = new Set();
  /** @type {{job: string, runid: string, checkType: 'deterministic'|'rubric', line: string}[]} */
  const jobs = [];
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const row = rows[i];
    if (!row || !existsSync(row.spine)) continue;
    let records;
    try { records = readSpine(row.spine, 'view').records; } catch { continue; }
    const outcome = legsOf(records).at(-1)?.outcome ?? null;
    // a real green or an already-green (hamr 2026-10-15: if it is already fixed and nothing is to be done, it is green and can be reused)
    if (!isReusableGreen(outcome)) continue;
    if (heldScheduled(records, triggerRecordOf(row))) continue; // T D.2: a scheduled green waits for the person's Accept
    const signed = signedSpecForRun(row, records);
    if (!signed) continue;
    const key = workflowKey(signed.spec);
    if (seen.has(key)) continue;
    const pre = getStartFrom(row.runid, opts);
    if (!pre || !pre.ok) continue;
    seen.add(key);
    jobs.push({ job: pre.card.jobName, runid: row.runid, checkType: pre.card.checkType === 'rubric' ? 'rubric' : 'deterministic', line: pre.line });
  }
  return jobs;
}

/**
 * The reuse card for a signed spec: locked boxes from the spec through the Job tab's own readers, open boxes from
 * the spec's own fence and caps (Source and the saved text from the caller — a spec carries neither).
 * @param {any} spec
 * @param {{model: string, source: string, inputs?: string, jobName: string, destination?: string}} extra `destination` = the ONE Destination record's value (source.json); undefined only when the run has no record (a bundle import), then the spec's fence; `inputs` = the Inputs text the person saved (else built from the spec's inputs, else `repo: <source>`)
 * @returns {Record<string, any>}
 */
function reuseCardFromSpec(spec, extra) {
  // a bundle IMPORT has no source.json, so no record: its signed fence is the only Destination there is (a run with a record never reaches this)
  const importFence = (Array.isArray(spec.writeScope) ? spec.writeScope.filter((/** @type {any} */ x) => typeof x === 'string') : []).join(', ');
  return {
    jobName: typeof spec.job === 'string' && spec.job ? spec.job : extra.jobName,
    checkType: spec.verdictType === 'soft-green' ? 'rubric' : 'deterministic',
    model: typeof spec.model === 'string' && spec.model && !extra.model ? spec.model : extra.model,
    jobText: jobTextFromSpec(spec),
    thinking: spec.thinking === true,
    inputs: extra.inputs || inputsTextFromSpec(spec, extra.source),
    destination: extra.destination ?? importFence,
    capUsd: typeof spec.budgetUsd === 'number' ? spec.budgetUsd : null,
    maxWallMs: typeof spec.maxWallMs === 'number' ? spec.maxWallMs : undefined,
    // piece 8: a job with an MCP shows its Flow type and server on the card; a plain job adds nothing (so its card is what it was)
    ...(spec.mcp && typeof spec.mcp.server === 'string' ? { flowType: flowTypeOf(spec), mcp: spec.mcp.server } : {}),
  };
}

/**
 * P5 item 4 — the facts of a spec for an IMPORTED job's view, read by the SAME readers the Job tab uses for a run
 * (so an imported job and a run read alike): check type, goal, success checks, guardrails, model, caps.
 * @param {any} spec
 * @returns {{checkType: string, goal: string, success: string, guardrails: string, plan: ReturnType<typeof planFromSpec>, inputs: any[]|null, model: string, budgetUsd: number|null, maxWallMs: number|null}}
 */
function describeSpec(spec) {
  const nr = (/** @type {string|null} */ v) => (typeof v === 'string' && v.length > 0 ? v : 'not recorded');
  return {
    checkType: checkTypeLabel(typeof spec.verdictType === 'string' ? spec.verdictType : null, null),
    goal: nr(typeof spec.goal === 'string' ? spec.goal : null),
    success: nr(successFromSpec(spec)),
    guardrails: nr(guardrailsFromSpec(spec)),
    plan: planFromSpec(spec, null, { signed: true }),
    inputs: Array.isArray(spec.inputs) && spec.inputs.length ? spec.inputs : null,
    model: nr(typeof spec.model === 'string' ? spec.model : null),
    budgetUsd: typeof spec.budgetUsd === 'number' ? spec.budgetUsd : null,
    maxWallMs: typeof spec.maxWallMs === 'number' ? spec.maxWallMs : null,
  };
}

/**
 * Reuse workflow, for an IMPORTED job: the bundle is read AGAIN now and must be clean (`readBundle` — its own hash
 * covers every close script, so a swapped script is `bundle-tampered` here), must resolve its own `bareloop`
 * dependency (`checkBundleDeps`), and every close stage's signed sha256 must match the script's bytes on disk
 * (`checkCloseByteSignature`, over the spec with `$BARELOOP_BUNDLE` resolved to this folder — the same in-memory
 * substitution `bareloop run <bundle>` makes). The reuse spec is that resolved spec; the close scripts stay where
 * they were just verified (the engine re-verifies their bytes at run start and before every close run). The person
 * signs it on this machine at [Sign & run]. Same card, same locked/open boxes as a run's reuse. `null` when no such
 * imported job.
 * @param {string} id
 * @param {{ home?: string, model?: string, provider?: string }} [opts] `model` as for {@link getStartFrom}
 * @returns {{ok: true, origin: {runid: null, job: string, importId: string}, card: Record<string, any>, from: 'imported job',
 *   note: string|null, specHash: string, workflowKey: string, spec: any,
 *   specPath: null, trackRecord: ReturnType<typeof trackRecordFor>, line: string}|{ok: false, error: string}|null}
 */
export function getStartFromImport(id, opts = {}) {
  const row = readImports(opts.home).rows.find((r) => r.id === id);
  if (!row) return null;
  const st = bundleStatus(row);
  if (st.status === 'changed') return { ok: false, error: IMPORT_CHANGED_LINE };
  if (st.status !== 'ok') return { ok: false, error: refusalWords('reuse-refused', 'import-unreadable', { status: st.statusText }) };
  const deps = checkBundleDeps(row.dir);
  if (!deps.ok) return { ok: false, error: deps.reds[0]?.detail ?? refusalWords('reuse-refused', 'import-dependency', {}) };
  const { spec } = resolveBundleSpec(st.bundle, row.dir);
  const bytes = checkCloseByteSignature(spec, row.dir);
  if (!bytes.ok) return { ok: false, error: refusalWords('reuse-refused', 'import-close-bytes', { stages: bytes.reds.map((r) => r.stage).join(', ') }) };
  // the bundle's provider is no longer forced: Model is open on a reuse, so the person's chosen Settings row is the worker.
  // The card opens on the row matching the bundle's own provider when there is one, else blank (the page's menu picks).
  const rows = rowsForHome(keysHome(opts.home));
  const named = rowModelOf(findRow(rows, { provider: spec.provider, baseUrl: spec.baseUrl, model: spec.model }), spec.model) ?? '';
  const card = reuseCardFromSpec(spec, { model: named, source: '', jobName: row.job });
  const key = workflowKey(spec);
  const trackRecord = trackRecordFor(key, { ...opts, worker: workerOfChoice(opts.model ?? card.model, { ...opts, provider: opts.provider ?? card.provider }) });
  return {
    ok: true,
    origin: { runid: null, job: row.job, importId: id },
    card,
    from: 'imported job',
    note: refusalWords('run-spec', 'source-needed', {}),
    specHash: jobSpecHash(spec),
    workflowKey: key,
    spec,
    specPath: null,
    trackRecord,
    line: reuseLine(trackRecord),
  };
}

/** @param {any} res @param {number} code @param {string} text */
function sendText(res, code, text) {
  res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}

/**
 * Handle one request against the read-only API + the page. Exported
 * separately from {@link createPanelServer} so tests can drive it without a
 * real listening socket where that is simpler (most path-safety/405 tests
 * still go through a real socket, per the build spec).
 *
 * PANEL-BUILD.md P3: this file's own GET/HEAD-only rule stands for every
 * route it owns; `/api/author/*` is the ONE family of routes that may be
 * POSTed to, and it is handled entirely by {@link createAuthorRoutes}
 * (`src/panel/authorroutes.js`) — a separate module so this file's own
 * "read-only, by construction" header comment stays true of everything else
 * in it. `opts.authorRoutes` is absent on every P1/P2 caller (read-only
 * tests, and the CLI's own `panelMain` when no author routes are wired) —
 * only `createPanelServer` below always supplies one.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 * @param {{ home?: string, mcpHome?: string, sessionsRoot?: string, version?: string, startedAt?: string, packageJsonPath?: string, port: number, token?: string, authorRoutes?: ReturnType<typeof createAuthorRoutes>, settingsRoutes?: ReturnType<typeof createSettingsRoutes>, runRoutes?: ReturnType<typeof createRunRoutes>, importRoutes?: ReturnType<typeof createImportRoutes>, schedules?: ReturnType<typeof createScheduleDoor>, now?: () => number }} opts
 */
export function handleRequest(req, res, opts) {
  /** the ONE writable route family for a path, or null — `/api/author/*` (authoring) or
   * `/api/settings/*` (Settings, P4a): separate modules, each behind the human-click guard.
   * @param {any} o @param {string} p */
  function routesFor(o, p) {
    if (o.authorRoutes && p.startsWith('/api/author')) return o.authorRoutes;
    if (o.settingsRoutes && p.startsWith('/api/settings')) return o.settingsRoutes;
    if (o.runRoutes && /^\/api\/runs\/[^/]+\/(resume|stop|accept|rerun|pause|needs-remove)$/.test(p)) return o.runRoutes;
    if (o.importRoutes && (p === '/api/fs/list' || p === '/api/imports' || p.startsWith('/api/imports/'))) return o.importRoutes;
    return null;
  }
  const method = req.method ?? 'GET';

  let url;
  try {
    url = new URL(/** @type {string} */ (req.url), 'http://127.0.0.1');
  } catch {
    sendText(res, 400, refusalWords('panel-reply', 'bad-request', {}));
    return;
  }
  const { pathname } = url;

  // every read names the panel's own address as Host — no token needed to read, but another origin's
  // page (a rebound DNS name) must not be able to fetch the run list
  if ((method === 'GET' || method === 'HEAD') && !checkHostGuard(req, { port: opts.port }).ok) {
    sendText(res, 403, refusalWords('panel-reply', 'wrong-host', {}));
    return;
  }

  if (method !== 'GET' && method !== 'HEAD') {
    const routes = routesFor(opts, pathname);
    if (routes) {
      let raw = '';
      let size = 0;
      let refused = false;
      req.on('data', (c) => {
        if (refused) return;
        size += c.length;
        if (size > MAX_BODY_BYTES) {
          refused = true;
          raw = '';
          res.once('finish', () => { req.destroy(); });
          res.setHeader('connection', 'close');
          sendText(res, 413, refusalWords('panel-reply', 'body-too-big', { max: MAX_BODY_BYTES }));
          return;
        }
        raw += c;
      });
      req.on('end', () => {
        if (refused) return;
        /** @type {any} */
        let body = null;
        if (raw.length > 0) { try { body = JSON.parse(raw); } catch { body = null; } }
        // this callback runs OUTSIDE createServer's try/catch (which covers only the synchronous GET path), so a
        // synchronous throw in a route handler (a full disk, a permission fault) would be an uncaught exception that
        // takes the whole panel down: answer 500 JSON instead and keep serving
        try {
          routes.handle(req, res, pathname, body);
        } catch (e) {
          if (res.headersSent) { res.end(); return; }
          sendJson(res, 500, { ok: false, error: refusalWords('panel-reply', 'internal', { message: /** @type {Error} */ (e)?.message ?? String(e) }) });
        }
      });
      return;
    }
    sendText(res, 405, refusalWords('panel-reply', 'method-not-allowed', {}));
    return;
  }
  const getRoutes = routesFor(opts, pathname);
  if (getRoutes) {
    getRoutes.handle(req, res, pathname, null);
    return;
  }

  const send = (code, body) => {
    if (method === 'HEAD') {
      const text = JSON.stringify(body);
      res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text) });
      res.end();
      return;
    }
    sendJson(res, code, body);
  };

  if (pathname === '/' || pathname === '/index.html') {
    const indexPath = join(HERE, 'index.html');
    let html;
    try {
      html = readFileSync(indexPath, 'utf8');
    } catch {
      sendText(res, 500, refusalWords('panel-reply', 'page-missing', {}));
      return;
    }
    html = html.replace(/__BARELOOP_PANEL_PORT__/g, String(opts.port));
    // the topbar reads `bareloop · v<version> · ...`: the version is bareloop's OWN package.json, read once when the panel starts
    // and templated in exactly like the port — never written into the HTML
    html = html.replace(/__BARELOOP_PANEL_VERSION__/g, opts.version ?? packageVersion(opts.packageJsonPath));
    // PANEL-BUILD.md P3's human-click guard: a per-server-start token,
    // templated into the page exactly like the port — absent on every P1/P2
    // caller (no `opts.token`), which is fine: the page's own JS only reads
    // it to send on a POST, and there are none to send without P3's routes.
    html = html.replace(/__BARELOOP_PANEL_TOKEN__/g, String(opts.token ?? ''));
    // the page's own plain sentences: written by the words table, never by the page
    html = html.split('__BARELOOP_PAGE_WORDS__').join(pageWordsJson());
    // the New job card's Schedule row (R7): its words come from the schedule words table, never from the page
    for (const [token, words] of Object.entries(scheduleCardFill(newCardChoices()))) html = html.split(token).join(words);
    if (method === 'HEAD') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html) });
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': Buffer.byteLength(html) });
    res.end(html);
    return;
  }

  // L (PANEL-BUILD.md addendum 2026-10-24): who is answering here — the launcher's probe (`bareloop start|stop|status`). Read-only, no token;
  // the Host guard above already holds. `drafts` = open drafting sessions (in memory, lost on stop); `schedules` = jobs with a schedule on.
  if (pathname === '/api/whoami') {
    send(200, whoamiPayload(opts));
    return;
  }

  if (pathname === '/api/runs') { send(200, runsListPayload({ home: opts.home, schedules: opts.schedules, now: opts.now })); return; }

  const runMatch = /^\/api\/runs\/([^/]+)(\/(audit|job|rounds|result|download|grid))?$/.exec(pathname);
  if (runMatch) {
    const rawRunid = runMatch[1];
    const sub = runMatch[3] ?? null;
    // PATH SAFETY: a runid must match RUNID_RE before it is used for
    // ANYTHING — including the lookup itself. A runid carrying a slash
    // (encoded or not — `decodeURIComponent` runs first via `URL`'s own
    // pathname decoding) never reaches the run-list lookup at all.
    const runid = rawRunid;
    if (!RUNID_RE.test(runid)) { sendText(res, 400, 'bad runid'); return; }
    if (sub === 'audit') {
      const result = getRunAudit(runid, { home: opts.home });
      if (!result) { sendText(res, 404, refusalWords('panel-reply', 'no-such-run', {})); return; }
      send(200, result);
      return;
    }
    if (sub === 'job') {
      const result = getRunJob(runid, { home: opts.home, schedules: opts.schedules });
      if (!result) { sendText(res, 404, refusalWords('panel-reply', 'no-such-run', {})); return; }
      send(200, result);
      return;
    }
    if (sub === 'result') {
      const result = getRunResult(runid, { home: opts.home, sessionsRoot: opts.sessionsRoot });
      if (!result) { sendText(res, 404, refusalWords('panel-reply', 'no-result-tab', {})); return; }
      send(200, result);
      return;
    }
    if (sub === 'grid') {
      const result = getJobGrid(runid, { home: opts.home, schedules: opts.schedules, now: opts.now });
      if (!result) { sendText(res, 404, refusalWords('panel-reply', 'not-tickets-job', {})); return; }
      send(200, result);
      return;
    }
    if (sub === 'download') {
      const got = getRunDownload(runid, url.searchParams.get('i'), { home: opts.home }, url.searchParams.get('view') === '1');
      if (!got.ok) { sendText(res, got.code, got.error); return; }
      // the name is the delivered file's own basename; quotes and control characters never reach the header
      const plain = got.name.replace(/[^A-Za-z0-9._-]/g, '_');
      res.writeHead(200, {
        'content-type': `${got.type}; charset=utf-8`,
        'content-length': got.buf.length,
        'content-disposition': got.inline ? 'inline' : `attachment; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(got.name)}`,
        'x-content-type-options': 'nosniff',
      });
      if (method === 'HEAD') res.end(); else res.end(got.buf);
      return;
    }
    if (sub === 'rounds') {
      /** @param {string|null} v @returns {number|undefined} */
      const num = (v) => (v !== null && /^\d+$/.test(v) ? Number(v) : undefined);
      const query = {
        all: url.searchParams.get('all') === '1',
        part: num(url.searchParams.get('part')),
        attempt: num(url.searchParams.get('attempt')),
        offset: num(url.searchParams.get('offset')),
        limit: num(url.searchParams.get('limit')),
      };
      const result = getRunRounds(runid, query, { home: opts.home });
      if (!result) { sendText(res, 404, refusalWords('panel-reply', 'no-such-part', {})); return; }
      send(200, result);
      return;
    }
    const result = getRunDetail(runid, { home: opts.home, schedules: opts.schedules, now: opts.now });
    if (!result) { sendText(res, 404, refusalWords('panel-reply', 'no-such-run', {})); return; }
    send(200, result);
    return;
  }

  sendText(res, 404, 'not found');
}

/**
 * The ONE spelling of the panel's own address (the launcher prints and opens it too).
 * @param {number} boundPort
 * @returns {string}
 */
export function panelUrl(boundPort) {
  return `http://127.0.0.1:${boundPort}`;
}

/**
 * Start the panel server. Binds `127.0.0.1` ONLY. A taken port is a LOUD,
 * non-zero-exit failure — this never falls back to another port (see file
 * header). Resolves once actually listening; rejects on a bind error
 * (including `EADDRINUSE`) with a `.port` field on the error for the
 * caller's message.
 *
 * PANEL-BUILD.md P3: a fresh {@link mintToken} token and one {@link
 * createAuthorRoutes} instance are built here, ONCE per server start, and
 * held for the server's lifetime — `opts.env`/`opts.sessionsRoot`/
 * `opts.spawnFn`/`opts.bareloopBin` are test seams the author routes take
 * (a real caller passes none of them and {@link createAuthorRoutes} defaults
 * each one to the real environment/spawn/binary, this file itself touching
 * none of them, and the real
 * `~/.config/bareloop/panel-sessions`, the real `child_process.spawn`, and
 * this package's own `bin/bareloop.mjs`).
 * @param {{ port?: number, home?: string, env?: Record<string,string|undefined>,
 *   sessionsRoot?: string, spawnFn?: (...a: any[]) => any, bareloopBin?: string,
 *   fetchImpl?: typeof fetch, settleMs?: number, userHome?: string,
 *   openFolderSpawn?: (cmd: string, args: string[], o: object) => any, platform?: string, mcpHome?: string, packageJsonPath?: string,
 *   scheduleNow?: () => number, sessionDeps?: Record<string, any>, schedulerIntervalMs?: number, acceptWaitMs?: number }} [opts] `scheduleNow`, `sessionDeps` and `schedulerIntervalMs` are TEST SEAMS (`scheduleNow` is the panel's one clock: the scheduler, the schedule card, the run page and the Accept door's expiry; `sessionDeps` is createSession's stubs; `schedulerIntervalMs` is the scheduler's timer, 0 = none)
 * @returns {Promise<{ server: import('node:http').Server, port: number, token: string, schedules: ReturnType<typeof createScheduleDoor>, scheduler: ReturnType<typeof createScheduler>, close: () => Promise<void> }>}
 */
export function createPanelServer(opts = {}) {
  const requestedPort = opts.port ?? DEFAULT_PORT;
  const home = opts.home;
  const token = mintToken();
  // the version THIS process runs, read once at start: package.json on disk can move on while the panel keeps running old code
  const version = packageVersion(opts.packageJsonPath);
  // when THIS process started, ISO, set once here (`GET /api/whoami`'s `startedAt`: the launcher shows it)
  const startedAt = new Date().toISOString();
  return new Promise((resolve, reject) => {
    // the schedule clock is a function; a number or a Date is refused HERE, at start, not silently ignored until the first tick
    clockFnOf(opts.scheduleNow);
    // Bound port is resolved from the live socket (`server.address().port`)
    // once listening starts, not the requested value — this is what makes
    // `port: 0` (OS-assigned ephemeral port) work for callers such as the
    // test suite, while `--port N` / DEFAULT_PORT callers still get back
    // exactly the port they asked for.
    let boundPort = requestedPort;
    /** @type {ReturnType<typeof createAuthorRoutes>|undefined} */
    let authorRoutes;
    /** @type {ReturnType<typeof createSettingsRoutes>|undefined} */
    let settingsRoutes;
    /** @type {ReturnType<typeof createRunRoutes>|undefined} */
    let runRoutes;
    /** @type {ReturnType<typeof createImportRoutes>|undefined} */
    let importRoutes;
    /** @type {ReturnType<typeof createScheduler>|undefined} */
    let scheduler;
    /** @type {ReturnType<typeof createScheduleDoor>|undefined} */
    let schedulesRef;
    const server = createServer((req, res) => {
      try {
        handleRequest(req, res, {
          home, sessionsRoot: opts.sessionsRoot, port: boundPort, token, authorRoutes, settingsRoutes, runRoutes, importRoutes, version, startedAt, packageJsonPath: opts.packageJsonPath, schedules: schedulesRef,
          now: opts.scheduleNow, // the door's one clock: the run page's Accept check reads it too
        });
      } catch (e) {
        sendText(res, 500, refusalWords('panel-reply', 'internal', { message: /** @type {Error} */ (e).message }));
      }
    });
    server.once('error', (e) => {
      const err = /** @type {any} */ (e);
      err.port = requestedPort;
      reject(err);
    });
    server.listen(requestedPort, '127.0.0.1', () => {
      const addr = server.address();
      boundPort = typeof addr === 'object' && addr !== null ? addr.port : requestedPort;
      const rowsFor = () => rowsForHome(keysHome(home), keysForDoor({ env: opts.env, keysHome: home }).env);
      const schedules = createScheduleDoor({
        home,
        ...(opts.userHome ? { userHome: opts.userHome } : {}),
        ...(opts.scheduleNow ? { now: opts.scheduleNow } : {}),
        sessionsRoot: opts.sessionsRoot,
        jobRuns: (job) => jobRunsOf(job, { home }),
        startFrom: (runid) => getStartFrom(runid, { home }),
        jobOfRun: (runid) => readRunList({ home }).rows.find((r) => r && r.runid === runid)?.job ?? null,
        rowsFor,
      });
      schedulesRef = schedules;
      authorRoutes = createAuthorRoutes({
        schedules,
        isSkippedTicket: (job, n) => isSkippedTicket(job, n, { home }),
        skippedRunOf: (job, n) => skippedRunOf(job, n, { home }),
        runJobNames: () => readRunList({ home }).rows.flatMap((r) => (r && typeof r.job === 'string' ? [r.job] : [])),
        ...(opts.sessionDeps ? { sessionDeps: opts.sessionDeps } : {}),
        port: boundPort,
        token,
        env: opts.env,
        ...(opts.scheduleNow ? { now: opts.scheduleNow } : {}),
        sessionsRoot: opts.sessionsRoot,
        spawnFn: opts.spawnFn,
        bareloopBin: opts.bareloopBin,
        fetchImpl: opts.fetchImpl,
        home,
        mcpHome: opts.mcpHome,
        startFrom: {
          get: (runid, o = {}) => getStartFrom(runid, { home, ...o }),
          getImport: (id, o = {}) => getStartFromImport(id, { home, ...o }),
          listJobs: (o = {}) => listReuseJobs({ home, ...o }),
        },
      });
      schedules.attachStarter(createStarter({
        door: schedules, startSession: authorRoutes.startSession, envNow: authorRoutes.envNow, spawnFn: authorRoutes.spawnFn,
        bareloopBin: authorRoutes.bareloopBin, sessionsRoot: opts.sessionsRoot, home, rowsFor, startFrom: (runid) => getStartFrom(runid, { home }),
        forgetSession: authorRoutes.forgetHeadless,
        ...(opts.scheduleNow ? { now: opts.scheduleNow } : {}), // the SAME clock the scheduler reads, so lateMs and startedAt agree with the slot
        ranSince: (job, sinceMs) => readRunList({ home }).rows.some((r) => r && r.job === job && Date.parse(r.at) >= sinceMs - 1000),
      }));
      // T Part 5: the scheduler runs the clock and the folder watch while THIS server is up (panel only, T6); stopped on close
      scheduler = createScheduler({
        door: schedules, ...(opts.scheduleNow ? { now: opts.scheduleNow } : {}), ...(opts.schedulerIntervalMs !== undefined ? { intervalMs: opts.schedulerIntervalMs } : {}),
      });
      scheduler.start();
      settingsRoutes = createSettingsRoutes({
        port: boundPort, token, home, env: opts.env, fetchImpl: opts.fetchImpl,
        openFolderSpawn: opts.openFolderSpawn, platform: opts.platform, mcpHome: opts.mcpHome,
      });
      runRoutes = createRunRoutes({
        port: boundPort,
        token,
        home,
        ...(opts.scheduleNow ? { now: opts.scheduleNow } : {}),
        env: opts.env,
        spawnFn: opts.spawnFn,
        bareloopBin: opts.bareloopBin,
        settleMs: opts.settleMs,
        getResumeContext: (runid) => getResumeContext(runid, { home }),
        getStopContext: (runid) => getStopContext(runid, { home }),
        getAcceptContext: (runid) => getAcceptContext(runid, { home, now: opts.scheduleNow }),
        stageQuestionsOfSpec,
        getNeedsContext: (runid) => getNeedsContext(runid, { home, now: opts.scheduleNow }),
        ...(opts.acceptWaitMs !== undefined ? { acceptWaitMs: opts.acceptWaitMs } : {}),
      });
      importRoutes = createImportRoutes({
        port: boundPort, token, home, userHome: opts.userHome, describeSpec,
      });
      resolve({
        server,
        port: boundPort,
        token,
        schedules,
        scheduler: /** @type {ReturnType<typeof createScheduler>} */ (scheduler),
        close: () => new Promise((res2) => { scheduler?.stop(); server.close(() => res2(undefined)); }),
      });
    });
  });
}

/**
 * `bareloop panel [--port N]` — the CLI entry (`src/cli.js` dispatch).
 * Never picks a different port on collision (see file header): prints a
 * loud, named error to stderr and returns 1.
 * @param {string[]} argv
 * @param {{ out: (s: string) => void, err: (s: string) => void, runlistHome?: string, env?: Record<string,string|undefined> }} ctx
 *   `env` is the RAW shell env (never the start-time merge with the keys file) — the routes
 *   re-merge `~/.config/bareloop/.env` onto it per request so Reload keys is real;
 *   undefined = the process env.
 * @returns {Promise<number>}
 */
export async function panelMain(argv, ctx) {
  let port = DEFAULT_PORT;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--port') {
      const v = Number(argv[i + 1]);
      if (!Number.isInteger(v) || v <= 0 || v > 65535) { ctx.err(refusalWords('panel-start', 'bad-port', { got: JSON.stringify(argv[i + 1]) })); return 1; }
      port = v;
      i += 1;
    }
  }
  try {
    const { port: boundPort } = await createPanelServer({ port, home: ctx.runlistHome, env: ctx.env });
    ctx.out(`bareloop panel — ${panelUrl(boundPort)} (Ctrl-C to stop)`);
    // never resolves on its own — the process stays up until killed, same
    // shape any other long-running dev server takes.
    await new Promise(() => {});
    return 0;
  } catch (e) {
    const err = /** @type {any} */ (e);
    if (err && err.code === 'EADDRINUSE') {
      ctx.err(refusalWords('panel-start', 'port-in-use', { port }));
      return 1;
    }
    ctx.err(refusalWords('panel-start', 'failed', { message: err && err.message ? err.message : String(err) }));
    return 1;
  }
}
