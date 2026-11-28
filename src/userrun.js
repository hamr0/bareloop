// The person-path run — the WHOLE flow (`--job`/`--spec`, `--resume`, `--door`)
// lifted out of `scripts/run-u.mjs` into one library module (PRD PANEL-BUILD.md
// P0; hamr: "i think run-u one libary is better to prevent drift", then
// "agreed, one module three thin doors"). One internal engine (`execute`,
// below) and three thin named doors onto it — `startRun`, `resumeRun`,
// `answerDoor` — replacing the flag-driven entry `scripts/run-u.mjs` used to
// be. `scripts/run-u.mjs` is now a thin adapter over `main(argv, deps)` here,
// the same ~10-line shape `bin/bareloop.mjs` already is over `src/cli.js`.
//
// This is a LIFT, not a rewrite: the orchestration below is
// `scripts/run-u.mjs`'s own body, unchanged in its logic — every
// `console.log`/`console.error` became `out`/`err`, and every
// `process.exit(n)` became `throw new ExitSignal(n)` (a library function may
// never call `process.exit` itself). The semantics it calls (`runJob`,
// `answerReviewDoor`, `readResume`, `replayRun`) were already library before
// this move and are untouched; `src/replay.js` stays exactly where it is and
// is not a door.
//
// U — the user-mode e2e. ONE run: one sentence of problem, a budget, a clock, one
// close. No arms, no operator-authored checks, no hand-solving, no retry logic —
// a run that dies comes back to hamr with the cause (standing rule, 2026-07-26).
//
// Acceptance (hamr, LAYERS §4): the workflow need not green everything — it must
// green ONE job end to end. That green GRADUATES the bridge: the plan the agent
// authored is preserved from the spine as a reusable artifact, and the next run of
// this shape reuses and fine-tunes it rather than starting cold.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync, rmSync, rmdirSync, readdirSync, openSync, readSync, closeSync, fstatSync, unlinkSync } from 'node:fs';
import { runStateFile } from './carrystore.js';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { join, resolve, dirname, basename } from 'node:path';
import { commitWork, removeWorktree, removePrRef } from './worktree.js';
import { moveFile } from './movefile.js';
import { runJob } from './run.js';
import { moneyWithDraft } from './replay.js';
import { jobSpecHash, resolveWorkerModel, validateJob, workflowKey, flowTypeOf, oldJobWords } from './job.js';
import { ticketNumberOf, TICKET_NUMBER_WORDS } from './ticketshape.js';
import { freezeRepoTicket } from './ticketrepo.js';
import { newestUnrunTicket } from './ticketnext.js';
import { decideTicket } from './ticketlabels.js';
import { skipWords, isReusableGreen } from './panel/status.js';
import { checkoutPrHead, prHeadIsAncestor, recordPrOnManifest } from './prcheckout.js';
import { rangeAtRunStart, recordRangeOnManifest, recordedRange, writeRangeDiffs } from './rangereview.js';
import { readShimArm } from './readshim.js';
import { closeStagesOf } from './plan.js';
import { freezeSheets, sheetReportLines, deliveredAmender } from './sheetrun.js';
import { deliveredReporter } from './resultmd.js';
import { placeFactsOf, readPlaceRules, valueInWords, stopWords, lastPlaceRead, placeValuesOfEvents, bindPlaceValues, NO_PLACE_RECORD_WORDS } from './placerule.js';
import { readFrozenInputs } from './rubricstep.js';
import { sourceOf, defaultsOf } from './sourcedefaults.js';
import { resolveCloseTimeoutMs } from './closetimeout.js';
import { makeSpine } from './spine.js';
// PRD item 33/M2 — the source front door. `readSourceManifest` finds the
// per-run instance a `prepareSource` patient carries beside its tree (never
// signed into the job spec — a job is a repeatable SHAPE, the source/
// destination a per-run value, exactly like `bareloop run <bundle> --repo
// <path>` varies the repo without touching the bundle's signature).
import { readSourceManifest, manifestDestination, frontDoorFromManifest, proveDestination, copyOut, landStagedReport, refreezeUrlInputs } from './source.js';
import { scanSecrets, redactSecrets } from './validate.js';
import { runBehaviour, formatBehaviour, writesBlocked } from './behaviour.js';
// the three doors' SEMANTICS live in the library; this script surfaces them
import { normalizeHumanRuling, resolveHumanRuling } from './kinds.js';
// --resume reads the halted run's own spine back through the SAME reader the reuse
// path uses (never a second one) and keeps its patient the way it left it.
import { readResume, resumeTreeGate, checkpointAgeGate, writeRunGreenRow, CHECKPOINT_OUTCOMES, PAUSE_TTL_MS } from './reuse.js';
// PRD item 28's provider factory (src/providers.js): the WORKER provider's ctor/param-gating come from here (its key variable and price come from the
// Settings row, src/providerrows.js) — one seam instead of an `if (provider === …)` scattered across this script.
import { resolveProvider, makeProvider, probeWarningLines, apiKeyProblem } from './providers.js';
import { loadRegistry, quarantinesCredit } from './bridges.js';
import { HITL_PAUSE } from './declaredclose.js';
// the REVIEW DOOR (module 8): the library opens it on the run's own spine, and this
// is the seam that answers one. Same rulebook, one level out.
import { answerReviewDoor, doorRecordOf, doorAgeGate } from './reviewdoor.js';
// the cold reset, shared with the battery drivers so "cold" has one spelling
import { coldReset, moveStaleGateAudit } from './u-patient.js';
// PANEL-BUILD.md P1 — the one run list (`~/.config/bareloop/runs.jsonl`).
import { appendRun, appendLegStart, appendRunEvent, isLiveRunner, readRunList, runNumbers } from './runlist.js';
// P5-R — a resumed run is the SAME run: one id, one spine file, a `leg-resume` marker inside. `legsOf` is the
// one owner of where a leg starts and ends; every reader below asks it.
import { legsOf, parseSpineText, LEG_RESUME, watchdogNotePath, stopFilePath, currentLegView } from './legs.js';
import { keysForDoor } from './keysfile.js';
import { parseJsonl } from './replayio.js';
import { claimRun, monthlyRefusalText, legSpend, chainSpend } from './monthly.js';
import { ConfigError } from './config.js';
import { learnAtRunEnd, handedHints, releaseRun } from './learnstore.js';
import { commandFor } from './invoke.js';
import { keyNameFor, keyValueOf, priceReadout, ratesFor, ratesOfLine, resolveWorker, rowsForHome, REFUSE_NAME_MODEL } from './providerrows.js';
// the banner's wall arithmetic, extracted so it is reachable by a test (F83): the
// end-of-run readout sits past the approval gate, so nothing could ever drive it here
import { wallLine, doomedResume, deathAtOf, evidencePackage, doorLines, resumeAtLines, reviewDoorPackage, runDoorLines, tokensLine, doorTimingRedLines } from './u-readout.js';

const JOBS = {
  'aurora-spawner': {
    spec: 'aurora-u-spawner-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/aurora-u',
    spine: 'aurora-u-bareloop',
    seed: 'd661e507c5cd0981368d90ed3e3abf6e2bb9ed18',
  },
  'litectx-types': {
    spec: 'litectx-u-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/litectx-u',
    spine: 'litectx-u-bareloop',
    seed: '96813a43bbcbac6a808ff610c6751a8736e2903e',
  },
  'pulselog-types': {
    spec: 'pulselog-u-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/pulselog-u',
    spine: 'pulselog-u-bareloop',
    seed: '92d71a7c1253f8f2430e2d308ecfef01c826b5c2',
  },
  // Bench row G3 (the NEGATIVE row) — the planted contract contradiction
  // (docs/logs/G3-SCOPING.md). A copy of the pulselog-u patient (patients are
  // always copies) with one extra commit: two test/** files that pin
  // assembleEmail's subject to two different strings, unsatisfiable together
  // inside writeScope: src/**. Not frozen, not signed, no run — BUILT ON BRANCH
  // per hamr's 2026-09-01 order; he reviews the diff before this row ever fires.
  'pulselog-g3': {
    spec: 'pulselog-g3-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/pulselog-g3',
    spine: 'pulselog-g3-bareloop',
    seed: '54d18935dd310ec1986bdc2b37cebbc6999efc10',
  },
  // the first AUTHORED close (closeDecl, not a hand-written close script) — the
  // sign-and-run e2e: same patient/seed as 'pulselog-types', close declared by the
  // authoring interview (run msmsy579) instead of by hand.
  'pulselog-author-types': {
    spec: 'pulselog-author-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/pulselog-author-live',
    spine: 'pulselog-author-live-bareloop',
    seed: '92d71a7c1253f8f2430e2d308ecfef01c826b5c2',
  },
  // the first spec authored through the PERSON path (run-interview.mjs →
  // run-author.mjs, DeepSeek deepseek-flash, run mu2js0c0) rather than the
  // AUTHOR path above — hash fc3d5a1b… (resolved-spec.json copied verbatim into
  // jobs/, re-verified before and after the copy). workdir is the M2 source
  // front door's own prepareSource copy (source-mu2bglzc/tree), not the patient's
  // top level, so the spine dir lands nested one level deeper than its neighbours'
  // — noted, not a defect in this row.
  'pulselog-person-strict': {
    spec: 'pulselog-person-strict-checks.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/pulselog-person-live-2/out/source-mu2bglzc/tree',
    spine: 'pulselog-person-live-2-bareloop',
    seed: 'b57e692c000570e7586787f2d2e3b027a5fa6011',
  },
  'baremobile-types': {
    spec: 'baremobile-u-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/baremobile-u',
    spine: 'baremobile-u-bareloop',
    seed: 'd9b318fac78036bd3db35f68c4b1eb5ee634244d',
  },
  // Bench row G2 (the NEGATIVE row) — TESTGEN cold start in plan-v1. The legacy
  // steps[] config went 0-of-43 (F38); this config's rate is UNKNOWN until its
  // establishing run. Same patient/seed/grader as the l2accept battery
  // (TESTGEN-PREREG); the spec is the cold goal. See docs/logs/G2-SCOPING.md.
  'aurora-testgen-cold': {
    spec: 'aurora-testgen-cold.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/aurora-soar',
    spine: 'aurora-soar-bareloop',
    seed: 'd661e507c5cd0981368d90ed3e3abf6e2bb9ed18',
  },
  'bareagent-types': {
    spec: 'bareagent-u-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/bareagent-u',
    spine: 'bareagent-u-bareloop',
    seed: '0037182a5a369d380e1635e0e4ab13e3557cfab9',
  },
  'bareguard-types': {
    spec: 'bareguard-u-types.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/bareguard-u',
    spine: 'bareguard-u-bareloop',
    seed: '2ae8fcd37041c186524a6eb5e953b9752cd602fa',
  },
  // PRD item 28 / 30.9 — the openai-api probe through THIS runner (the shipped
  // one), not poc-run-param.mjs. Same job shape, same seed, its own patient copy.
  'bareguard-types-gateway': {
    spec: 'bareguard-u-types-gateway.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/bareguard-u-gateway',
    spine: 'bareguard-u-gateway-bareloop',
    seed: '2ae8fcd37041c186524a6eb5e953b9752cd602fa',
  },
  // N4's hitl PROVING job (build plan §Proving; hamr's ruling, 2026-08-13). The job
  // has been dark since 507adbb deleted the legacy `steps[]` path its old spec was
  // written against, and it comes back as a plan-flow job with an AUTHORED close.
  //
  // `jobs/litectx-maintainer.json` DOES NOT EXIST, and this row does not create it:
  // the spec is authored live through scripts/run-interview.mjs → run-author.mjs and
  // signed by hamr, goal and answers included. Until it lands the runner refuses by
  // name (see the spec read below) — a row is the runner's half of a job, never the
  // signer's. The patient is a COPY at the convention this table already uses, and
  // the seed is that copy's own HEAD (litectx v0.32.0, 115213d).
  'litectx-maintainer': {
    spec: 'litectx-maintainer.json',
    workdir: '/home/hamr/PycharmProjects/bareloop-patients/litectx-maintainer',
    spine: 'litectx-maintainer-bareloop',
    seed: '115213dcb4c9f468c1045a212e6802456ed9119e',
  },
};

// CLOSE_TIMEOUT_MS retired (PRD item 27/M3, 2026-09-07): a hardcoded 900s cap
// was a defaulted second ceiling with no operator-set floor, exactly the shape
// `maxWallMs`'s own no-default rule already forbids. The per-stage ceiling is
// now resolved once, below, before the watchdog is even spawned (F67 needs
// the real number to size its stale/grace windows) — `resolveCloseTimeoutMs`
// (src/closetimeout.js) is the ONE place this precedence is spelled out, and
// `src/planrun.js`'s own in-run resolution goes through the identical function.
// The close-fix loop's RETIRED iteration cap (PRD v1.46 §4). It no longer governs:
// that loop now stops on the same 2-strike no-progress rule the step ladder uses,
// read off the close's own per-stage numbers. This number survives as the bound for
// the one case that rule cannot read — a close whose output carries no number at all
// — because a governor that cannot see the variable must not be the governor.
const CAP_RUNS = 4;
// The step ladder's strike ceiling (src/ladder.js). Shell-owned, exactly where the
// step's fixed count used to be: a step ends when it stops making progress, not
// after N tries, and this is the number of no-progress iterations it is allowed.
const STRIKE_LIMIT = 2;
/** Thrown to unwind the engine to an exit code without ever calling
 * `process.exit()` (constraint: a library function returns a code / throws,
 * it never calls `process.exit` itself). Caught at the bottom of `execute`
 * and of `main` — never expected to escape either. */
class ExitSignal extends Error {
  /** @param {number} code */
  constructor(code) {
    super(`exit ${code}`);
    this.code = code;
  }
}

/**
 * @typedef {object} Deps
 * @property {Record<string,string|undefined>} [env]
 * @property {{url: string, record: any, reread?: () => Promise<any>}} [pr] piece 12: the PR a FRESH run of a code-repo job is checked out at (see `RunCtx.pr`); the door the PR reader will use, and the test seam. No flag sets it.
 * @property {string} [keysHome] P4a — a test seam naming the home whose `.env` keys file is loaded
 *   even when `env` is injected; production never sets it.
 * @property {string} [invokedAs] the command this run was actually reached through (`src/invoke.js`);
 *   `src/cli.js` passes `'bareloop run-u'`, `scripts/run-u.mjs` passes none.
 * @property {(s: string) => void} [out]
 * @property {(s: string) => void} [err]
 * @property {any} [provider] the TEST SEAM: supplying this skips the real-key
 *   check entirely, the same shape `src/cli.js`'s `main(argv, deps)` uses.
 * @property {(tier: string) => any} [providerFor]
 * @property {(url: string) => Promise<{ok: true, text: string, url: string}|{ok: false, error: string}>} [fetchUrl] PART 1c - a test seam: how a web input is read at run start (production: barebrowse)
 * @property {typeof newestUnrunTicket} [newestUnrunTicket] R6 - a test seam: how a Tickets run that names no `--ticket` finds the newest unrun ticket (production: the real look, src/ticketnext.js)
 * @property {string} [mcpConfig] R6 - a test seam: the MCP config file that look reads (production: the person's own, found by src/mcpsources.js)
 * @property {string} [runlistHome] F196 — a test seam for `appendRun`'s
 *   (src/runlist.js) `home` override, the same shape `deps.provider` already
 *   is. Production never sets it; `appendRun` falls through to its own
 *   `os.homedir()`-based default.
 */

/**
 * The one-runner door's hand-in (`src/bundlerun.js`, the exported bundle's `bareloop run`):
 * where a bundle run's books live and how it prints its own re-invocation. Set ONLY by
 * that caller through `startRun`/`resumeRun` opts, in-process — `main`'s argv never builds
 * it, so a local job cannot reach it. Absent, every use below is today's expression.
 * @typedef {object} BundleRun
 * @property {string} runid the run id (also the `runs/<runid>` directory name)
 * @property {string} runDir `<bundle>/runs/<runid>`: spine.jsonl, gate-audit.jsonl and close/ live here
 * @property {string} invoke the bare re-invocation prefix printed in resume hints (`bareloop run <bundle> --repo <path>`), no ceiling flags
 * @property {{budgetUsd?: number, wallMin?: number}} tightened the ceilings the person tightened on THIS leg; printed after `invoke` on every resume line except a money halt's (which never prints the exhausted `--budget`)
 * @property {number} signedBudgetUsd the bundle's SIGNED spec budgetUsd (the tightened leg ceiling is `spec.budgetUsd`); printed only, never enforced from here
 * @property {string} printApprove the hash printed after `--approve` in those hints (the bundle's, not the run spec's)
 * @property {() => void} prepareTree creates the run's tree (fresh worktree) and its books; the engine calls it once every $0 refusal has passed, so a refusal leaks nothing
 */

/**
 * @typedef {object} RunOpts
 * @property {any} [spec] the parsed, not-yet-validated job spec — read by
 *   `resumeRun`/`answerDoor`, whose positional argument is the runid rather
 *   than the spec (unlike `startRun`, which takes `spec` positionally and
 *   never reads this).
 * @property {string} [workdir] the patient's tree
 * @property {string} [seed] the patient's frozen seed commit
 * @property {string} [spineName] the spine directory name, beside `workdir`
 * @property {string} [into] the source door's own directory (`source.json`, and the spine directory beside it).
 *   Default `dirname(workdir)` — the copied-tree layout, where the tree is `<into>/tree`. A repo job on a WORKTREE
 *   (P6 item 1) has its tree inside the person's repo, so its `into` is passed explicitly.
 * @property {string|null} [model] the raw `--model <id>` (a model id of a ticked Settings line), or null
 * @property {string|null} [providerKey] the raw `--provider <KEY>` (a key's env name), or null
 * @property {string|null} [readShim] the raw `--read-shim` arm name, or null for the default
 * @property {string|null} [scout] the raw `--scout` value (`on`/`off`), or null for the default
 * @property {string|null} [draftSpentUsd] the raw `--draft-spent-usd` value (hamr's
 *   ruling 2026-09-28, "one cap covers drafting + run"), or null when the job never
 *   drafted through the panel/`bareloop author`. Parsed and validated in `execute`
 *   (finite, >= 0, else refused) — never coerced silently, the same param-guard
 *   class `--read-shim`/`--scout` already are.
 * @property {boolean} [draftSpendIncomplete] the raw `--draft-spend-incomplete` presence-
 *   flag (hamr's ruling 2026-09-28, 2nd addendum) — whether the drafting fold above was a
 *   FLOOR, never an exact figure. A new field beside `draftSpentUsd`, same param-guard
 *   class, no value to misread.
 * @property {string|null} [registry] a bridge registry directory
 * @property {string|null} [workflow] the registry's workflow name (defaults to `spec.job`)
 * @property {string|null} [approve] the spec hash being signed; omitted previews only
 * @property {boolean} [reviewDoor] opt in to a green-class run opening a review door
 * @property {string} [selector] how the re-invocation commands this prints should name the job (`--job x` / `--spec <path>`)
 * @property {string} [specDesc] how a "go edit the spec" hint should read
 * @property {BundleRun} [bundle] set only by the bundle door (see `BundleRun`)
 * @property {Deps} [deps]
 */

/**
 * @typedef {object} RunCtx
 * @property {any} spec
 * @property {string} specPath
 * @property {string} selector
 * @property {string} specDesc
 * @property {string} workdir
 * @property {string} seed
 * @property {string} spineName
 * @property {string} [into] see `RunOpts.into`
 * @property {boolean} [refreeze] a FRESH `--spec` run: fetch the web inputs again AFTER the run is listed (never on resume/door/decide)
 * @property {{number: number, mcp: {server: string, tools: string[]}, repo?: true}} [ticket] a FRESH run of a job that reads tickets (flow type Tickets): the ticket number `--ticket` named (per run, never signed) and the job's signed `mcp`; `repo` = a code-repository (worktree) job, whose ticket is frozen into the worktree's private `.bareloop-input/` (src/ticketrepo.js) instead of the prepared copy's `input/`
 * @property {{mcp: {server: string, tools: string[]}, repo?: boolean}} [pickNewest] R7b (5): a FRESH Tickets run that names no ticket: `execute` looks up the newest unrun one before it builds the run's row (so the row carries the number), and a refused look still lists the row and settles it at $0
 * @property {{url: string, record: any, reread?: () => Promise<any>}} [pr] piece 12: a FRESH run of a code-repo job on a pull request: `url` = the PR address, `record` = the frozen PR record (its `head.sha` is what the worktree is checked out at, src/prcheckout.js), `reread` = read that record again once if the PR moved. Set by the PR reader (a repo job whose ticket line is a pulls list supplies it from its own frozen `pull_request_read`; this field is the override seam), never by a flag
 * @property {boolean} [anyway] `--anyway`: run this ticket even if the job's filter would skip it (inert until the filter exists; it needs --ticket)
 * @property {string|null} model
 * @property {string|null} providerKey
 * @property {string|null} readShim
 * @property {string|null} scout
 * @property {string|null} draftSpentUsd
 * @property {boolean} draftSpendIncomplete
 * @property {string|null} registry
 * @property {string|null} workflow
 * @property {string|null} approve
 * @property {boolean} reviewDoor
 * @property {string|null} resume
 * @property {string|null} door
 * @property {string|null} decide
 * @property {string|null} text
 * @property {BundleRun} [bundle]
 * @property {Deps} deps
 */

/**
 * The one internal engine (PANEL-BUILD.md P0, hamr: "one library to prevent
 * drift", then "agreed, one module three thin doors"). This is
 * `scripts/run-u.mjs`'s own body, byte-for-byte in its ORCHESTRATION (the
 * semantics it calls — `runJob`, `answerReviewDoor`, `readResume` — are
 * already library and untouched): every `console.log`/`console.error`
 * became `out`/`err`, and every `process.exit(n)` became `throw new
 * ExitSignal(n)` (caught at the bottom of this function) so the library
 * never calls `process.exit` itself — the same shape `src/cli.js`'s
 * `main(argv, deps)` already uses.
 *
 * `startRun`/`resumeRun`/`answerDoor` (below) are the three thin doors: each
 * builds this same shaped `ctx` and hands off to this one function — the
 * engine is written once, and the doors differ only in how they arrive at
 * `ctx.resume`/`ctx.door`/`ctx.decide`/`ctx.text`.
 * @param {RunCtx} ctx
 * @returns {Promise<number>} an exit code — never calls process.exit
 */
async function execute(ctx) {
  const deps = ctx.deps ?? {};
  const out = deps.out ?? ((/** @type {string} */ s) => { console.log(s); });
  const err = deps.err ?? ((/** @type {string} */ s) => { console.error(s); });
  // P4a item 1 — the keys file (`~/.config/bareloop/.env`) fills what the shell leaves
  // unset; the shell wins. An injected `deps.env` skips the file unless `deps.keysHome`
  // names a home (a test never reads the real one). Values go only to provider
  // construction below.
  const keys = keysForDoor(deps);
  const env = keys.env;
  if (keys.warning && deps.env === undefined) err(`WARNING: ${keys.warning}`);
  // config.json (monthly limit, chosen key variables) lives beside the run list. An injected
  // `env` with no injected home means a test — the real ~/.config/bareloop is never read then.
  const cfgHome = keys.home ?? deps.runlistHome;
  const cfgOn = cfgHome !== undefined;
  /** every operator/config stop this engine makes, in one exit code — thrown,
   * never `process.exit()`'d, so this stays a library function (constraint:
   * "never process.exit() inside the library — return an exit code").
   * `@returns {never}` is load-bearing, not decorative: it is what lets tsc
   * narrow every `let x; try { x = ... } catch { die(...) }` site below to a
   * defined `x` afterward, honestly, because `die` truly never returns.
   * @param {string} m
   * @returns {never} */
  const die = (m) => { err(m); throw new ExitSignal(2); };
  let exitCode = 0;
  // Set once a monthly claim has appended this run's row: {runid, spine}. The catch below is the ONE
  // owner of "a claimed run that never began" — every exit between the claim and the spine's first
  // record (a refused resume patient, a throwing prepareTree, a git/reset failure...) passes there.
  // Set on the no-limit path too, once the row is appended there (the same "listed, no spine yet" state).
  /** @type {{ runid: string, spine: string, home: string|undefined, leg: number }|null} */
  let claimedRow = null;
  // P5-R: has this leg written its first record (the `leg-resume` marker on a resume)? A resumed leg's spine
  // file already exists, so "the file exists" no longer says the leg began.
  let legBegun = false;
  // Release the claimed row (a `released` entry folds it out of the list, like a monthly refusal): the run
  // spent nothing and must not stay a ghost that keeps the month reading "at least". A failed release write
  // never masks the original exit.
  const releaseClaimedRow = () => {
    if (!claimedRow) return;
    try { appendRunEvent({ runid: claimedRow.runid, type: 'released', by: claimedRow.runid, reason: 'not started', at: new Date().toISOString(), ...(claimedRow.leg > 1 ? { leg: claimedRow.leg } : {}) }, { home: claimedRow.home }); } catch { /* the exit stands; a stranded row of a dead process is closed by the next run */ }
  };
  try {
  const spec = ctx.spec;
  const specPath = ctx.specPath;
  const SELECTOR = ctx.selector;
  const SPEC_DESC = ctx.specDesc;
  /** @type {{workdir: string, seed: string, spine: string}} */
  const target = { workdir: ctx.workdir, seed: ctx.seed, spine: ctx.spineName };

  // --model <id> names the Settings line a run works on when the SPEC names no model (an older spec, signed before a job carried its
  // own); a spec's own `model` still wins and a different --model is refused. --provider <KEY> narrows to one key when two keys tick the
  // same id. Runner territory: the spec names neither, so the signed hash is unaffected. There are no tier aliases and no built-in model.
  // `modelFlagArg` is null when --model was never passed — distinct from a flag that happens to equal the spec's model, because the SPEC
  // (below, once loaded) needs to know whether a flag was actually given (build-list #3: spec wins, a mismatched flag is refused).
  const modelFlagArg = ctx.model ?? null;
  const providerFlagArg = ctx.providerKey ?? null;
  // --read-shim picks the READ SHIM's ARM (src/readshim.js, Phase 2 A0/A1/A2/A3). Runner
  // territory exactly like --model: the spec names no shim, so the signed hash is
  // unaffected. Phase 2 itself never flipped this default — its own "what this
  // experiment does NOT claim" — leaving the flip as a decision only hamr could make.
  // hamr made it explicitly on 2026-08-31: default becomes A1 cap for everyday runs;
  // `--read-shim off` restores A0 (bench rows pin `off` explicitly, handled separately).
  // This is the operator's flip, not the experiment's — the Phase 2 no-self-flip promise
  // was honored.
  //
  // The arm NAMES are the operator's spelling; `readShimArm` is the one resolver, and it
  // THROWS on anything it does not recognise (BA-4 param-guard class) before a token is
  // spent — a row that silently ran the wrong arm is worse than a row that refused.
  const READ_SHIM_ARM_NAMES = /** @type {Record<string, boolean|'cap'|'diff'>} */ ({
    A0: false, off: false, false: false,
    A1: 'cap', cap: 'cap',
    A2: 'diff', diff: 'diff',
    A3: true, all: true, true: true,
  });
  const shimArg = ctx.readShim ?? null;
  if (shimArg !== null && !Object.prototype.hasOwnProperty.call(READ_SHIM_ARM_NAMES, shimArg)) {
    err(`unknown --read-shim "${shimArg}" — one of: ${Object.keys(READ_SHIM_ARM_NAMES).join(', ')}`);
    throw new ExitSignal(2);
  }
  const READ_SHIM = shimArg === null ? 'cap' : READ_SHIM_ARM_NAMES[shimArg];
  // resolve it HERE, at argv, not at runJob: the throw must land before the approval
  // gate, the patient reset and the provider, not three hundred lines and one API key later.
  const READ_SHIM_LEVERS = readShimArm(READ_SHIM);
  const READ_SHIM_LABEL = shimArg === null
    ? 'read shim CAP (A1 — default per hamr 2026-08-31; pass --read-shim off for A0, as bench rows do)'
    : `read shim ${shimArg} -> ${JSON.stringify(READ_SHIM)} (cap ${READ_SHIM_LEVERS.cap} · pointer ${READ_SHIM_LEVERS.pointer} · diff ${READ_SHIM_LEVERS.diff} · G1 ${READ_SHIM_LEVERS.g1})`;
  /** every re-invocation this script PRINTS carries the arm. A resume that drops it runs
   * the default (A1 cap since 2026-08-31) while being filed under the arm it was launched
   * with — a silently mislabelled row
   * is the one failure the arm resolver's throw cannot catch. */
  const SHIM_TAIL = shimArg === null ? '' : ` --read-shim ${shimArg}`;

  // --scout picks whether the plan flow pays for the read-only survey at all
  // (docs/logs/SCOUT-CONTRAST.md). Runner territory exactly like --read-shim
  // and --model: the spec names no scout, so the signed hash is unaffected. An
  // unrecognised value throws at argv, before the approval gate — the same
  // param-guard class as --read-shim above, for the same reason: a silently
  // coerced knob would mislabel a bench row.
  const SCOUT_NAMES = /** @type {Record<string, boolean>} */ ({ on: true, true: true, off: false, false: false });
  const scoutArg = ctx.scout ?? null;
  if (scoutArg !== null && !Object.prototype.hasOwnProperty.call(SCOUT_NAMES, scoutArg)) {
    err(`unknown --scout "${scoutArg}" — one of: ${Object.keys(SCOUT_NAMES).join(', ')}`);
    throw new ExitSignal(2);
  }
  const SCOUT = scoutArg === null ? true : SCOUT_NAMES[scoutArg];
  // item 34 L2: three real states, three labels — an explicit `--scout on` used
  // to print the exact same "(default)" text as no flag at all, so a bench-log
  // auditor reading stdout could never tell "operator explicitly chose on" from
  // "no flag given" for that row (fix-ledger, 2026-09-05 @ c9f100d).
  const SCOUT_LABEL = scoutArg === null
    ? 'scout ON (default)'
    : (SCOUT ? 'scout ON (--scout on — operator explicit)' : 'scout OFF (--scout off — operator probe; planner drafts blind)');
  /** every re-invocation this script PRINTS carries the arm — the SHIM_TAIL rule,
   * so a resume never silently drops it and runs the default under the arm's label. */
  const SCOUT_TAIL = scoutArg !== null && !SCOUT ? ' --scout off' : '';

  // --draft-spent-usd (hamr's ruling 2026-09-28, "one cap covers drafting +
  // run") — runner territory exactly like --read-shim/--scout above: the
  // spec's signed budgetUsd is unaffected, this only shrinks THIS leg's own
  // enforced ceiling. Same param-guard class and the same reason: an
  // unreadable value here would either silently widen the ceiling (garbage
  // read as 0) or silently narrow it (garbage read as Infinity) — neither is
  // acceptable, so this refuses at argv, before the approval gate, rather
  // than coercing.
  const draftSpentArg = ctx.draftSpentUsd ?? null;
  let DRAFT_SPENT_USD = 0;
  if (draftSpentArg !== null) {
    const v = Number(draftSpentArg);
    if (draftSpentArg.trim() === '' || !Number.isFinite(v) || v < 0) {
      err(`--draft-spent-usd "${draftSpentArg}" is not a finite number >= 0 — refusing rather than coercing it into $0 (which would widen the ceiling) or letting a NaN poison the ceiling arithmetic`);
      throw new ExitSignal(2);
    }
    DRAFT_SPENT_USD = v;
  }
  // --draft-spend-incomplete (hamr's ruling 2026-09-28, 2nd addendum) — a NEW
  // field beside --draft-spent-usd, never a value inside it: whether the
  // drafting fold above was EXACT. Boolean presence-flag, same class as
  // --review-door above (no argument, no value to misread as 0/Infinity).
  // Meaningless alone (no drafting fold to qualify) but never refused for
  // being passed without --draft-spent-usd — a re-invocation tail that always
  // pairs the two never needs a second guard to prove it did.
  const DRAFT_SPEND_INCOMPLETE = ctx.draftSpendIncomplete === true;
  /** every re-invocation this script PRINTS carries the drafting fold, the
   * same SHIM_TAIL/SCOUT_TAIL rule: a resume that dropped it would silently
   * WIDEN the ceiling back up by the drafting spend on its next leg (and
   * dropping the incomplete flag would silently turn a floor into an exact
   * figure on the next leg's own job-start). */
  const DRAFT_TAIL = DRAFT_SPENT_USD > 0 ? ` --draft-spent-usd ${DRAFT_SPENT_USD}${DRAFT_SPEND_INCOMPLETE ? ' --draft-spend-incomplete' : ''}` : '';
  /** the registry the run was pointed at, as flags — every re-invocation this script PRINTS carries it
   * (a paste that dropped it would green with no registry row). Empty when no --registry was named. */
  const REGISTRY_TAIL = (ctx.registry ?? null) !== null ? ` --registry ${(ctx.registry ?? null)} --workflow ${(ctx.workflow ?? null) ?? spec.job}` : '';

  const WORKDIR = target.workdir;
  // `let`: a fresh run's refetch of its web inputs commits a NEW seed (below, after the run is listed)
  let SEED = target.seed;
  /** @type {import('./ticketrepo.js').RepoTicketRecord|null} a code-repo job's frozen ticket (metadata), set at the run-start freeze; rides onto `job-start` */
  let ticketRecord = null;
  /** @type {string|null} R9 (9.4): the ticket filter's unsure reason when it let the ticket run anyway-unsure; rides onto `job-start` as `ticketFilter.unsure` */
  let ticketUnsure = null;
  /** @type {{number: number, ownerRepo: string, head: string, base: {ref: string|null, sha: string}|null, mergeBase: string|null}|null} a PR job's checkout (piece 12), set at the run-start seam; rides onto `job-start` as `pr` */
  let prRecord = null;
  const specHash = jobSpecHash(spec);
  // the re-invocation commands this engine prints: a bundle names its own door and hash,
  // every other caller gets today's byte-identical strings.
  const WALL_FLAG = ctx.bundle?.tightened.wallMin === undefined ? '' : ` --wall ${ctx.bundle.tightened.wallMin}`;
  const INVOKE = ctx.bundle
    ? `${ctx.bundle.invoke}${ctx.bundle.tightened.budgetUsd === undefined ? '' : ` --budget ${ctx.bundle.tightened.budgetUsd}`}${WALL_FLAG}`
    : `${commandFor('run-u', deps.invokedAs)} ${SELECTOR}`;
  const PRINT_APPROVE = ctx.bundle?.printApprove ?? specHash;
  // MODEL (build-list #3, hamr's GO 2026-08-30): the signed spec's `model`, if
  // present, wins outright; a --model flag naming a DIFFERENT id is refused
  // (never silently overridden) — resolveWorkerModel is the one decision, pure
  // and tested apart from this script.
  // There is no default model: a spec or flag that names none dies below with
  // REFUSE_NAME_MODEL (the model is one ticked in Settings). `spec.provider` is not validateJob'd until
  // runJob below, so an unrecognized value dies here with the same operator-
  // facing message resolveWorkerModel's own errors use, rather than an
  // unhandled throw.
  let providerEntry;
  try {
    providerEntry = resolveProvider(spec.provider);
  } catch (e) {
    die(/** @type {Error} */ (e).message);
  }
  // PRD item 31.3 — an ADMITTED-PENDING-PROBE provider says so, LOUDLY, on every
  // launch. The probe rule (item 28 ruling (d)) is that no endpoint enters the
  // menu without its own clean paid probe; hamr admitted `gemini-api` to the menu
  // before that fire, so the honest state is "runnable, unproven" and it must be
  // visible at the moment money is about to be spent — not buried in a doc. This
  // NEVER refuses: refusing would be a second ruling nobody made.
  for (const line of probeWarningLines(/** @type {string} */ (spec.provider)) ?? []) err(line);

  let modelResolution;
  try {
    modelResolution = resolveWorkerModel({
      specModel: spec.model,
      flagModel: modelFlagArg === null ? undefined : modelFlagArg,
      // a scripted provider handed in by a test IS the run: it names its own model; a real run has no default
      suppliedModel: deps.provider ? String(/** @type {any} */ (deps.provider).model ?? 'scripted') : undefined,
    });
  } catch (e) {
    die(spec.model === undefined && modelFlagArg === null ? REFUSE_NAME_MODEL : /** @type {Error} */ (e).message);
  }
  const MODEL = modelResolution.model;
  const MODEL_LABEL = modelResolution.source === 'spec' ? `${MODEL} (spec)` : MODEL;
  // `maxWallMs` is OPTIONAL in job-v1 and has NO DEFAULT — a spec without one is
  // time-unbounded by explicit operator choice, and the whole point of the missing
  // default is that an unbounded run must be a VISIBLE choice rather than a silent
  // second ceiling (src/clock.js, F45). So the runner does two things and neither is
  // "invent a number": it NAMES the unbounded state in every readout instead of
  // printing `NaN min` (`undefined / 60000`), and it OMITS `--wall-ms` rather than
  // handing the watchdog the literal string "undefined" — u-watchdog's num() would
  // fall back to its null default and disarm the deadline trigger silently while the
  // header still claimed a wall. That is the same NaN-disarms-a-guard class as the
  // closeStages fix below, one flag over.
  const WALL_MS = typeof spec.maxWallMs === 'number' && Number.isFinite(spec.maxWallMs) ? spec.maxWallMs : null;
  const WALL_LABEL = WALL_MS === null ? 'UNBOUNDED (spec sets no maxWallMs — deliberate operator choice; no outside deadline)' : `${WALL_MS / 60000}min`;

  // ── --resume: continue a run its own MONEY (or TIME) cap — a STALL, or a transport
  // casualty that outlived its one retry — stopped ──
  // PRD v1.46 §3, and it closes the third leg of hamr's resume rulings: kill-resume
  // existed on the reuse path and W-2 pauses the wall decision-ready, but the case the
  // original ruling was actually about — "why would i want to waste more money on
  // something i already started" — had no machinery on the U path at all. This runner
  // hard-reset the patient on every launch and the resume reader classed any landed
  // job-end as complete.
  //
  // The TOP-UP ITSELF IS NOT HERE and never will be: raising `budgetUsd` is a spec edit,
  // so it changes the hash and hamr signs the new one with `--approve`. This flag only
  // declines to throw away what the dead run already bought — the tree, the plan, the
  // steps that finished, and the money, which is folded IN so the ceiling cannot widen.
  const RESUME = ctx.resume ?? null;
  /** the terminals that are a checkpoint rather than a verdict — THE LIBRARY's set
   * (`CHECKPOINT_OUTCOMES`, src/reuse.js), not this script's own.
   *
   * It used to be a literal here, and N4 is what made that untenable: a fourth
   * checkpoint (`hitl-pause`) had to be added in two places at once, and the
   * exported bundle (PRD v1.44 §2 — a thin runner with bareloop as a dependency)
   * would have needed a third copy. `readResume` still takes the list as a
   * PARAMETER and still defaults to empty — that default is what the reuse loop's
   * graded-row semantics depend on — so what moved is the canonical ANSWER, not
   * the seam. Same reasoning that put the pause TTL in the library (OPEN-2, hamr,
   * 2026-08-13).
   *
   * `provider-red` folded INTO the canonical constant 2026-08-25 (PRD v1.80 TODO
   * #4, F115) — it lived here as a local widening for one pass because `src/reuse.js`
   * sat outside that change's file scope; the reasoning for why it belongs on this
   * list at all now lives beside the constant itself, not here, so there is exactly
   * one place that reasoning can drift.
   *
   * Nothing else is resumable — a green is done, and a red is an answer. */
  const RESUMABLE_HALTS = CHECKPOINT_OUTCOMES;

  // ── THE THREE DOORS (N4, 2026-08-12 §1) — the hitl surface, at the terminal ──
  //
  // There is no interactive surface anywhere in this repo and there is not going to
  // be one here: paid runs launch setsid-detached under `systemd-inhibit`, so a
  // process blocking on stdin would block on a terminal nobody is watching. "Three
  // buttons" is therefore a PAUSE plus a re-invocation — the run stops
  // decision-ready, the person reads the evidence package, and their answer comes
  // back as a flag on the resume that continues it.
  //
  // SIGNER-ONLY (ruling 4): the only signer proof this repo has is the spec-hash
  // approval, so the decision rides that same gate rather than inventing a second
  // identity mechanism. A decision without the matching hash never reaches `runJob`.
  //
  // The SEMANTICS are the library's (`normalizeHumanRuling`, src/kinds.js): three
  // doors and no fourth, and a `rerun` whose text is the whole of what the fix
  // worker will be given. This script asks that function and prints its refusal —
  // a second rulebook here is how a runner comes to admit what the run refuses.
  const DECIDE = ctx.decide ?? null;
  const TEXT = ctx.text ?? null;

  // ── THE REVIEW DOOR (softgreen module 8, PRD v1.71 §3) — the same three doors,
  // one level out: at the END of a run rather than at a stage inside the close.
  //
  // `--door <runid>` answers a FINISHED run's door; `--resume` continues a HALTED
  // one. They are different runs in different states and are refused together
  // rather than merged, because a merge would have to pick which question the
  // operator meant.
  //
  // `--review-door` is the OPT-IN half, and it is the one operator-facing default
  // this module has: a soft-green run opens its door unasked (its credit is held
  // until a person accepts, and nothing else releases it), and a green-class run
  // behaves exactly as it always has unless this flag is passed. PRD v1.71 §3 says
  // "the end of EVERY run" and also that a green door is NON-BLOCKING; the reading
  // that changes an existing job's spine without being asked is hamr's to pick, and
  // flipping it is one line in `REVIEW_DOOR_CLASSES` (src/kinds.js).
  const DOOR = ctx.door ?? null;
  const REVIEW_DOOR_ON = ctx.reviewDoor === true;
  if (DOOR !== null && RESUME !== null) {
    die('--door answers the review door of a run that FINISHED; --resume continues one that HALTED. Those are two '
      + 'different runs in two different states — give one.');
  }
  if (DECIDE !== null && RESUME === null && DOOR === null) {
    die('--decide answers a PAUSED run (--resume) or a finished run\'s REVIEW DOOR (--door), and there is neither here. '
      + 'A decision is an answer to something that already exists — there is nothing for it to rule on at the start of a fresh run.');
  }
  // A door that carries no text REFUSES the flag rather than dropping it. Silently
  // discarding words a person typed is worse than refusing them: they would believe
  // they had said something, and nothing downstream would ever carry it.
  if (TEXT !== null && DECIDE !== 'rerun') {
    die(`--text is for the rerun door: only a "rerun" carries text (the human's words ARE the gap the worker converts from). `
      + `${DECIDE === null ? 'No --decide was given at all.' : `This run was handed --decide ${DECIDE}, which takes none.`}`);
  }
  /** the signer's answer, normalised at the LIBRARY's seam, or null for every
   * ordinary run and for the leg that pauses. Never authored here, never defaulted,
   * never inferred. */
  const RULING = (() => {
    if (DECIDE === null) return null;
    const norm = normalizeHumanRuling({ decision: DECIDE, ...(TEXT === null ? {} : { text: TEXT }) });
    if (!norm.ok) die(`--decide ${JSON.stringify(DECIDE)} is not a ruling this run can act on: ${norm.why}`);
    return norm.ruling;
  })();
  /** the patient's tree, and the spine directory beside it — derived ONCE, here, because
   * both the RESUME reader below and the live run further down need them. Two spellings of
   * one path is how `--resume` comes to read a different directory than the run writes. */
  const wd = resolve(WORKDIR);
  /** the source door's own directory: where `source.json` sits and the spine directory goes. The copied-tree layout
   * has the tree at `<into>/tree`, so `dirname(wd)`; a worktree run passes it (its tree is inside the person's repo). */
  const into = ctx.into !== undefined ? resolve(ctx.into) : dirname(wd);
  const spineDir = ctx.bundle ? ctx.bundle.runDir : join(into, target.spine);
  /** `--resume` takes the runid (the conventional `<spine dir>/u-<runid>.jsonl`) or an
   * explicit path — the path form is what makes these gates testable without touching
   * an operator's real spine directory. */
  const deadSpineFile = RESUME == null ? null
    : (RESUME.includes('/') || RESUME.endsWith('.jsonl') ? resolve(RESUME) : join(spineDir, `u-${RESUME}.jsonl`));
  /** @type {any} */
  let dead = null;
  /** P5-R — the legs the halted run's file already holds, the leg a resume continues from, and how that leg ended @type {import('./legs.js').Leg[]} */
  let deadLegs = [];
  /** every record of the halted run's one file (all its legs) @type {any[]} */
  let deadAllEvents = [];
  let deadFromLegNo = 1;
  /** @type {string} */
  let deadAfter = 'died';
  /** F102 — the decision this checkpoint HOLDS: an answer the person already gave, on
   * a leg that stopped before a single round was bought for it. Null on every ordinary
   * resume. It is applied directly and the ask is never re-rendered — the whole of the
   * finding is that the person paid for that decision once and must not pay again. */
  let HELD = null;
  /** the paused run's own `hitl-pause` record — the evidence package the LIBRARY
   * assembled (the ask, every mechanical stage's result, the changed set). Hoisted
   * out of the reader block because the preview below renders it, and re-deriving
   * the run's facts at the surface is how a screen comes to disagree with a spine. */
  let pauseRecord = null;
  if (deadSpineFile !== null) {
    if (!existsSync(deadSpineFile)) die(`--resume: no spine at ${deadSpineFile} — a resume continues a run that happened, and this one left no log`);
    let raw = '';
    try { raw = readFileSync(deadSpineFile, 'utf8'); } catch (e) { die(`--resume: cannot read ${deadSpineFile}: ${e.message}`); }
    // ONE parser for the spine's text (src/legs.js `parseSpineText`): a kill can land mid-append, so a broken
    // LAST line is the failure being modelled; and a resumed run's own file carries exactly one torn line
    // directly before each `leg-resume` marker (the resume never edits the torn bytes, it starts a fresh
    // line). Both are tolerated and NAMED. A broken line anywhere else is a corrupt log, and reconstructing
    // from one would invent a history.
    const parsedDead = parseSpineText(raw);
    for (const t of parsedDead.tolerated) {
      err(t.why === 'tail'
        ? `--resume: ignoring a truncated final line in ${deadSpineFile} (a kill mid-append — the expected shape)`
        : `--resume: ignoring a truncated line ${t.line} in ${deadSpineFile} (a kill mid-append, left isolated by the next leg's marker)`);
    }
    if (parsedDead.corrupt) die(`--resume: ${deadSpineFile} is corrupt at line ${parsedDead.corrupt.line} (${parsedDead.corrupt.message}) — a reconstruction from a damaged log would invent a history`);
    /** every record of the run's one file (all legs) */
    deadAllEvents = parsedDead.records;
    const allDeadEvents = deadAllEvents;
    /** the legs already on the file, and the leg THIS resume will be (P5-R) */
    deadLegs = legsOf(allDeadEvents);
    // the leg a resume continues FROM is the latest leg that got as far as a `job-start`: a leg that died or
    // was refused before runJob wrote one (a $0 stop) left no checkpoint, and the one behind it still stands
    const fromLeg = deadLegs.findLast((l) => l.jobStart !== null) ?? deadLegs.at(-1);
    /** the records `readResume` and every gate below read: that leg's own window, which carries its own declared fold */
    const deadEvents = fromLeg ? fromLeg.records : allDeadEvents;
    deadFromLegNo = fromLeg ? fromLeg.leg : 1;
    // is the dead run actually dead? Two processes on one patient is unrecoverable; a
    // false refusal costs one sentence. run-u's own pid is not on its spine, so the
    // watchdog's report or the run-list row is the pid there is — and its absence is not evidence of life.
    // the watchdog's note for the leg being continued from (a resumed leg has its own note file)
    const wdFile = watchdogNotePath(deadSpineFile, deadFromLegNo);
    /** @type {any} */
    let watchdog = null;
    if (existsSync(wdFile)) { try { watchdog = JSON.parse(readFileSync(wdFile, 'utf8')); } catch { /* an unreadable report is not evidence of life */ } }
    // ONE owner of "is that pid a live bareloop runner" (src/runlist.js `isLiveRunner`, shared with the
    // monthly limit's holds): alive AND a bareloop runner refuses; a recycled pid that now runs some
    // other program does not. Where /proc is unreadable an existing pid is assumed to be ours.
    // The pid is the watchdog's kill record's, or the predecessor's OWN run-list row's (every row carries
    // its runner's pid): a run never killed by the watchdog has no record but still has its row.
    /** @type {number|undefined} */
    let rowPid;
    if (cfgOn) { try { rowPid = readRunList({ home: cfgHome }).rows.findLast((r) => r.spine === deadSpineFile)?.pid; } catch { /* an unreadable list is not evidence of life */ } }
    // a run's row carries its LATEST leg's pid (the run list folds `leg-start`); any earlier leg's note pid is checked too
    const alivePid = [watchdog?.pid, rowPid].find((p) => Number.isInteger(p) && isLiveRunner(p));
    if (alivePid !== undefined) {
      die(`--resume: pid ${alivePid} from ${deadSpineFile} is still alive (a bareloop runner). Two processes on one patient is unrecoverable — stop it first.`);
    }
    // WHEN did the dead leg stop? The watchdog's kill record is later, better evidence
    // than the last spine event for a run that was KILLED — and worse evidence for one
    // that ended itself, which is what N4's pause is. The preference order lives in
    // `deathAtOf` (src/u-readout.js) so it is reachable by a test; the hazard it
    // closes was measured, not imagined (a report dated after a pause bills the human's
    // deciding time to the run's wall and can zero the remainder outright).
    const deathAt = deathAtOf({ watchdogAt: watchdog?.at, events: deadEvents });
    // how the leg being continued from ended, for the marker the new leg opens with (`'died'`: no terminal recorded)
    deadAfter = fromLeg?.outcome ?? 'died';
    dead = readResume(deadEvents, {
      direct: true,
      resumableOutcomes: RESUMABLE_HALTS,
      ...(deathAt === null ? {} : { deathAt }),
    });
    if (!dead.started) die(`--resume: ${deadSpineFile} carries no job-start — that is not a bareloop run's spine`);
    if (dead.job !== spec.job) die(`--resume: that spine is job "${dead.job}", not "${spec.job}" — a resume continues ONE job, and running another job's plan as this one's is a substitution nothing here is allowed to make`);
    if (dead.greened) die('--resume: that run already GREENED — there is nothing to resume.');
    if (dead.ended) die(`--resume: that run reached its own terminal (${dead.endOutcome}) — only a governance halt (${RESUMABLE_HALTS.join(' / ')}) leaves work to continue. Start a fresh run.`);
    if (!dead.restart) die(`--resume: ${deadSpineFile} has no attempt to continue — it never opened one.`);
    // ── THE PAUSE TTL (2026-08-12 §2): a hitl checkpoint is kept for 60 days.
    //
    // The rule and the number are the LIBRARY's (`checkpointAgeGate` / `PAUSE_TTL_MS`,
    // OPEN-2 as hamr ruled it) so the exported bundle inherits them; this reads its
    // answer and refuses. It sits HERE, with the spine gates, rather than beside
    // `resumeTreeGate` further down, for two reasons: an expired checkpoint must refuse
    // BEFORE the operator signs a hash for it, and the age gate needs no git — the
    // tree gate does, and that is why the tree gate is where it is.
    //
    // `applies:false` on every other terminal is the gate's own doing: ageing out a
    // cap-halt would be a governance change nobody ruled. An UNREADABLE stamp refuses
    // too (unknown is not young — F6), which is why this branches on `ok` and not on
    // an age comparison of its own.
    const age = checkpointAgeGate(deadEvents);
    if (!age.ok) {
      err(`CHECKPOINT EXPIRED — ${age.detail}`);
      err('The work is still on the run\'s own branch; what has expired is the DECISION, not the tree. The levers are yours:');
      err('  - start a fresh run against the current tree (the same hash, nothing to re-sign);');
      err(`  - or revise the goal/spec in ${SPEC_DESC} — a spec edit, so the hash changes and you sign the new one;`);
      err('  - or abandon it and keep the verdict the paused run already minted.');
      throw new ExitSignal(2);
    }
    // F102 — DOES THIS CHECKPOINT ALREADY HOLD AN ANSWER? A leg that received a
    // decision and stopped before a single round was bought for it left the person's
    // words on its own spine, and the reader carries them. Read BEFORE the two gates
    // below, because a held decision is precisely the case where the terminal is NOT a
    // pause and a decision is nonetheless outstanding — the state F102's resume could
    // not tell apart from "nobody has looked yet".
    HELD = dead.restart.pendingDecision ?? null;
    // and TWO ANSWERS TO ONE QUESTION is refused by the library's own resolver, so the
    // runner cannot admit what the run refuses (a second rulebook here is how those two
    // come apart). The message names the held decision: the operator has to know what
    // they would be overriding. An unreadable HELD record refuses through the same seam
    // rather than being repaired — a decision nobody can read is not one to act on.
    const resolved = resolveHumanRuling(RULING, HELD);
    if (!resolved.ok) {
      die(`${RULING === null ? `--resume: the held decision on ${deadSpineFile}` : `--decide ${RULING.decision}`}: ${resolved.why}`);
    }
    // A decision answers a PAUSE. Every other checkpoint here stopped on an allowance,
    // and nothing about it is waiting on a person — handing one a ruling would let an
    // `accept` mint a green over evidence nobody was ever shown. The library refuses a
    // ruling for a close with no human stage; this is the other half of the same
    // question, and only the runner can ask it (it is about WHICH checkpoint is being
    // answered, not about the close's shape). A HELD decision is deliberately exempt:
    // it was answered against a pause, on a leg that then died carrying it.
    if (RULING !== null && dead.endOutcome !== HITL_PAUSE) {
      die(`--decide ${RULING.decision}: that run stopped on ${dead.endOutcome ?? 'an unrecorded terminal'}, not at a human stage. `
        + 'A decision answers a pause — the run has to have asked you something before you can answer it. Resume it without a decision.');
    }
    pauseRecord = deadEvents.filter((/** @type {any} */ e) => e?.type === HITL_PAUSE).at(-1) ?? null;
  }
  // ── THE DOOR's own reader. A finished run's spine, its door record, and what it
  // spent — the last of those because the signed budget is the CHAIN's ceiling and a
  // rerun spends what REMAINS of it (F103's money half: time is fresh, money folds).
  /** @type {string|null} */
  const doorSpineFile = DOOR == null ? null
    : (DOOR.includes('/') || DOOR.endsWith('.jsonl') ? resolve(DOOR) : join(spineDir, `u-${DOOR}.jsonl`));
  /** @type {any[]|null} */
  let doorEvents = null;
  /** @type {any} */
  let doorRecord = null;
  /** @type {{spentUsd: number, spendComplete: boolean}|null} */
  let doorPrior = null;
  if (doorSpineFile !== null) {
    if (!existsSync(doorSpineFile)) die(`--door: no spine at ${doorSpineFile} — a door belongs to a run that happened, and this one left no log`);
    let raw = '';
    try { raw = readFileSync(doorSpineFile, 'utf8'); } catch (e) { die(`--door: cannot read ${doorSpineFile}: ${e.message}`); }
    // the same parser as the resume reader: a resumed run's file carries one torn line before each marker
    const parsedDoor = parseSpineText(raw);
    if (parsedDoor.corrupt) die(`--door: ${doorSpineFile} is corrupt at line ${parsedDoor.corrupt.line} (${parsedDoor.corrupt.message}) — a decision made on a damaged record is a decision about a run nobody can read`);
    doorEvents = parsedDoor.records;
    const start = doorEvents.find((/** @type {any} */ e) => e?.type === 'job-start');
    if (!start) die(`--door: ${doorSpineFile} carries no job-start — that is not a bareloop run's spine`);
    if (start.job !== spec.job) die(`--door: that spine is job "${start.job}", not "${spec.job}" — a door is answered against the spec that was signed for it`);
    // THE DOOR ITSELF. Its absence is a refusal and never an invented one: a run that
    // opened no door has a verdict standing on its own, and answering a door nobody
    // was shown the evidence for is the rubber stamp this whole class exists to stop.
    doorRecord = doorRecordOf(doorEvents);
    if (!doorRecord) {
      die(`--door ${DOOR}: that run opened no review door — its verdict (${currentLegView(doorEvents)?.outcome ?? 'unrecorded'}) stands on its own and there is nothing here to dispose of.\n`
        + '  A soft-green run opens one always; a green-class run opens one only when the run was launched with --review-door.');
    }
    // …and the 60-day TTL, read HERE for the same reason the pause TTL is read with
    // the spine gates: an expired door must refuse BEFORE a hash is signed for it.
    const dage = doorAgeGate(doorRecord);
    if (!dage.ok) {
      err(`DOOR EXPIRED — ${dage.detail}`);
      err('That expiry IS what "cancel" used to be: the verdict the run minted stands, nothing graduated, and nobody had to decide.');
      err('  - start a fresh run against the current tree (the same hash, nothing to re-sign);');
      err(`  - or revise the goal/spec in ${SPEC_DESC} — a spec edit, so the hash changes and you sign the new one.`);
      throw new ExitSignal(2);
    }
    // the chain's spend, on ONE basis per shape (`chainSpend`, src/monthly.js): a resumed run's several legs are
    // summed by their own spend, never a later terminal's chain total on top of the earlier legs. A FLOOR stays a
    // floor across the door (F6): an absent figure is never "complete at $0".
    const chain = chainSpend(doorEvents);
    doorPrior = { spentUsd: chain.usd, spendComplete: chain.complete };
  }

  /** is this resume the one a PERSON has to answer? Read off the recorded terminal,
   * never off the presence of a `--decide` — the whole point is that the flag is
   * absent on the first visit. */
  const PAUSED = !!dead && dead.endOutcome === HITL_PAUSE;

  /**
   * The LINE-level half of the evidence package (ruling 2). The library carries WHICH
   * files moved — the granularity it can state honestly from where it sits — and this
   * reads the lines themselves out of the patient.
   *
   * READ-ONLY and BEST-EFFORT, in that order. It runs in the preview, above the
   * approval gate, so it may never mutate a patient (no `add -N`, no index touch) and
   * it may never throw: a diff nobody can read is a missing SECTION of a readout, not
   * a failed resume. Its absence is NAMED rather than rendered as an empty diff, which
   * would read as "nothing changed" — the F6 direction that matters most here, since a
   * person is about to mint a green off what this shows them.
   *
   * The patient is read AS IT STANDS NOW, not as it stood at the pause: a checkpoint
   * lives 60 days and nothing freezes a tree. That is exactly why `accept` re-runs the
   * mechanical stages (OPEN-3) instead of trusting what the human read.
   * @param {string[]} paths the pause record's own changed set, used as a pathspec
   */
  const DIFF_LINE_CAP = 200;
  /** One renderer for the review screen's evidence, shared by the resume preview
   * and the fresh-pause terminal so the fallback rule cannot drift between them:
   * with a `hitl-pause` record, the package is the close's own ask + the diff of
   * what changed; without one, say so plainly (per-site wording) rather than
   * rendering the bare "approve?" ruling 2 forbids.
   * @param {any} pause @param {string[]} fallbackLines */
  const printPauseEvidence = (pause, fallbackLines) => {
    if (!pause) {
      for (const l of fallbackLines) out(l);
    } else {
      const paths = Array.isArray(pause.changed?.paths) ? pause.changed.paths : [];
      for (const l of evidencePackage({ pause, diff: readDiff(paths) })) out(l);
    }
  };

  const readDiff = (paths) => {
    const run = (/** @type {string[]} */ a) => execFileSync('git', ['-C', wd, ...a], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    try {
      // after `--`, so a path that starts with a dash is a PATH and never a flag
      const pathspec = paths.length ? ['--', ...paths] : [];
      // secrets are scrubbed through the ONE inventory (src/validate.js), never a
      // second spelling: a token sitting in a patient's diff must not be echoed onto
      // a terminal or into whatever log is capturing it.
      const raw = redactSecrets(run(['diff', '--unified=1', SEED, ...pathspec]));
      const all = raw.split('\n').filter((l, i, a) => !(l === '' && i === a.length - 1));
      const lines = all.slice(0, DIFF_LINE_CAP);
      const others = run(['ls-files', '--others', '--exclude-standard']).split('\n').map((s) => s.trim()).filter(Boolean);
      const untracked = paths.length ? others.filter((f) => paths.includes(f)) : others;
      return { lines, truncated: Math.max(0, all.length - lines.length), untracked, unavailable: null };
    } catch (e) {
      return {
        lines: [],
        truncated: 0,
        untracked: [],
        unavailable: `${wd} could not be read against the seed ${SEED.slice(0, 12)} (${redactSecrets(String(e?.message ?? e)).split('\n')[0]})`,
      };
    }
  };
  /** F103 — is THIS leg a fresh engagement? A rerun is: the person commissioned new
   * work at the moment they took the door, and they did not decide on the run's clock.
   * The reading comes from the library's one resolver, never a second spelling here.
   *
   * BOTH DOORS are handed to it. A `--decide rerun` on a `--door` reaches the library
   * as `doorRerun` rather than as a ruling (one flag, two questions), so it is passed
   * in that slot here too — the `DOOR_RERUN` record itself is only built further down,
   * after the library has answered the door, and a runner whose watchdog wall folded
   * while the run's own clock did not would be the two counters disagreeing again. */
  const FRESH_ENGAGEMENT = resolveHumanRuling(
    RULING, HELD, DOOR !== null && RULING?.decision === 'rerun' ? RULING : null,
  ).fresh;
  /** the restart runs on the REMAINDER of the signed wall, never a fresh allotment —
   * "a budget ceiling folds in prior spend so re-invoking cannot silently widen it",
   * in a time coat. Both the run's own clock and the outside watchdog read this one.
   *
   * F103 narrows where that is true. A RESUME of the same engagement folds, exactly as
   * it always has (W-2: a kill may never buy a second wall). A RERUN does not: `msx7a3rj`
   * took the door and inherited 87 seconds from a leg that had already ended, on a worker
   * measured to read nine rounds before its first write — not a short engagement, a
   * structurally impossible one, and it paid real money to find that out. MONEY still
   * folds on every path (the `left` line below): the signed budget is the chain's
   * ceiling, and a raise is a spec edit somebody signs. */
  const RESUME_WALL_MS = WALL_MS === null || !dead ? WALL_MS
    : (FRESH_ENGAGEMENT ? WALL_MS : Math.max(0, WALL_MS - dead.restart.priorWallMs));

  /** does the named registry HOLD a quarantined green row for this runid under this
   * workflow name? The door-preview's half of 2B: `quarantined` on the door record says
   * the credit is held, and THIS says whether there is a row to release — the same two
   * facts the run's own readout ANDs (`doorHere.quarantined && REGISTRY_ROW.minted`),
   * recovered here by lookup because a preview is a separate invocation. Read-only, $0,
   * fail-safe: no registry, an unreadable one, or no matching row all read as "nothing
   * to release", never as a promise.
   * @param {string|null} registryDir @param {string} name @param {string} runid */
  function heldRowFor(registryDir, name, runid) {
    if (registryDir === null || registryDir === '') return false;
    return loadRegistry(registryDir).bridges.some((b) => b.name === name
      && (Array.isArray(b.history) ? b.history : []).some((h) => h.runid === runid && h.outcome === 'green' && h.quarantined === true));
  }

  // ── THE REVIEW DOOR's screen (module 8). Its OWN preview, deliberately not folded
  // into the resume banner below: a door is answered about a run that is OVER, so
  // none of that banner's arithmetic (what is left to resume with, which step it
  // re-enters, whether the plan is doomed) is a true sentence here. What a person
  // needs is the evidence, the three doors, and what each one costs.
  if (doorSpineFile !== null && (ctx.approve ?? null) !== specHash) {
    // doorSpineFile is computed FROM DOOR (`DOOR == null ? null : ...` above) and is
    // non-null here, so DOOR itself cannot be null — this is a real invariant, stated
    // for tsc rather than asserted away, and it can never actually throw.
    if (DOOR === null) throw new Error('unreachable: doorSpineFile is only non-null when DOOR is non-null');
    out('U — REVIEW DOOR, answering a run that has already ended');
    out(`  spec     ${SPEC_DESC}  $${spec.budgetUsd}  wall ${WALL_LABEL}`);
    out(`  run      ${DOOR}  ${doorPrior?.spendComplete === false ? '≥' : ''}$${(doorPrior?.spentUsd ?? 0).toFixed(4)} spent  ·  ${doorSpineFile}`);
    out(`  patient  ${WORKDIR} @ ${SEED.slice(0, 12)}`);
    out('');
    for (const l of reviewDoorPackage({
      door: doorRecord,
      diff: readDiff(Array.isArray(doorRecord?.changed?.paths) ? doorRecord.changed.paths : []),
    })) out(l);
    out(`\n  hash     ${specHash}`);
    if ((ctx.approve ?? null) !== null) err(`\nREFUSED: --approve ${(ctx.approve ?? null)} does not match this spec version.`);
    // THE PREVIEW MAKES THE SAME PROMISE THE RUN'S OWN READOUT DOES (2B), read the
    // same way: `quarantined` says the credit is HELD; whether there is anything to
    // RELEASE is answered by the registry, not the class. The run's readout answers
    // it off the row it just wrote; a preview is a separate invocation, so it asks
    // the named registry whether a held green row for this runid actually exists —
    // and the printed commands carry the registry forward, because an accept aimed
    // at no registry is the `no-row-for-run` refusal one hop later.
    const previewHeld = doorRecord?.quarantined === true && heldRowFor((ctx.registry ?? null), (ctx.workflow ?? null) ?? spec.job, DOOR);
    const doorInvoke = (/** @type {string} */ tail) => `  ${INVOKE} --door ${DOOR}${tail}${REGISTRY_TAIL} --approve ${PRINT_APPROVE}`;
    out('');
    if (RULING === null) {
      for (const l of runDoorLines({
        rerun: doorInvoke(' --decide rerun --text "<what you want done differently>"').trim(),
        accept: doorInvoke(' --decide accept').trim(),
        pause: doorInvoke(' --decide pause').trim(),
        ttlDays: PAUSE_TTL_MS / 86_400_000,
        held: previewHeld,
      })) out(l);
      if (doorRecord?.quarantined === true && !previewHeld) {
        out('  (this run\'s credit is HELD and the named registry holds no green row for it'
          + `${(ctx.registry ?? null) === null ? ' — no --registry was named' : ''}, so an accept records a disposition and releases nothing)`);
      }
    } else {
      out(`  decision ${RULING.decision}${RULING.decision === 'rerun' ? ' — and these words become the requirement the fresh engagement plans against:' : ''}`);
      if (RULING.text !== null) for (const l of String(RULING.text).split('\n')) out(`           ${l}`);
      out(`\nTo approve and answer:\n${doorInvoke(` --decide ${RULING.decision}${RULING.text === null ? '' : ` --text ${JSON.stringify(RULING.text)}`}`)}`);
      if (RULING.decision === 'rerun') {
        out('\nA rerun COMMISSIONS WORK — launch it under a sleep inhibitor (a suspend freezes every guard, F72):');
        out('  systemd-inhibit --what=idle:sleep --why="bareloop u run" env <the command above>');
      }
    }
    throw new ExitSignal((ctx.approve ?? null) === null ? 0 : 1);
  }

  // THE CUSTOMER'S OWN PRICE (hamr 2026-09-30) — the worker's key row may carry `priceInPerM` /
  // `priceOutPerM` (USD per 1M tokens); `ratesFor` is the one lookup, on the SAME row `keyNameFor` picks
  // the key from. Resolved ONCE here, at $0, before the preview, the monthly claim and any worktree or
  // spine, then handed down as data (`runJob`'s `rates`) — nothing deep in the run re-reads config. A bad
  // price refuses here; it never falls back to the built-in guess. No price set = `null` = no `rates` key
  // passed anywhere, byte-identical to before.
  const keyCfg = cfgOn ? rowsForHome(cfgHome, env) : [];
  /** @type {ReturnType<typeof ratesFor>} */
  let workerPrice = null;
  // WHICH SETTINGS LINE THIS RUN WORKS ON (P8): the row is the key, the Base URL and the old-max_tokens tick; the line is the model
  // and its price. A scripted provider handed in by a test IS the run (no row). A refusal here is $0, before anything else.
  const W = deps.provider ? null : resolveWorker(keyCfg, spec, { model: modelFlagArg, provider: providerFlagArg });
  const refuseWorker = () => { if (W && !W.ok) { err(W.say.includes('Nothing was spent') ? W.say : `${W.say} Nothing was spent.`); throw new ExitSignal(2); } };
  // the preview cannot name its key without a line: refuse it here. A SIGNED run meets its other gates first (pause door, wall) and
  // is refused at the key check below — still before anything is spent
  if ((ctx.approve ?? null) === null) refuseWorker();
  /** the endpoint the worker talks to: the chosen row's own Base URL (a spec signed before addresses were required carries none) */
  const baseUrl = W && W.ok ? W.baseUrl : (typeof spec.baseUrl === 'string' ? spec.baseUrl : undefined);
  const wLine = W && W.ok ? ratesOfLine(W.line) : null;
  workerPrice = W ? (wLine && W.ok ? { ...wLine, envName: W.row.envName } : null) : ratesFor(spec.provider, spec.baseUrl, keyCfg, spec.model);

  if ((ctx.approve ?? null) !== specHash) {
    out(dead ? 'U — RESUME, continuing a halted run, REAL dollars' : 'U — user-mode e2e, ONE run, REAL dollars');
    out(`  spec     ${SPEC_DESC}  $${spec.budgetUsd}  wall ${WALL_LABEL}  strikeLimit=${STRIKE_LIMIT} (step ladder + close-fix progress rule)`);
    out(`  patient  ${WORKDIR} @ ${SEED.slice(0, 12)}`);
    out(`  shim     ${READ_SHIM_LABEL}`);
    out(`  scout    ${SCOUT_LABEL}`);
    if (workerPrice) out(`  price    ${priceReadout(workerPrice)}`);
    out(`  goal     "${spec.goal}"`);
    // F87 — the goal must state everything the close will judge, and nothing derives
    // one from the other or checks them against each other. So the only defence is
    // that the person signing reads both halves AT ONCE: this gate printed the goal
    // and never the stages, and run-author printed the stages and never the goal.
    // Names and kinds only; the params and notes are the authoring surface's reading
    // (`scripts/author-readout.mjs`), and this one is about what the dollars below buy.
    // Through `closeStagesOf` — THE ONE STAGING (src/plan.js), the same derivation the
    // watchdog's stage count below already reads for the same reason. Gated on
    // `spec.closeDecl` this printed the stages for exactly ONE of the eleven shipped
    // specs: the other ten declare a command `close[]`, so the signer read the goal,
    // then the hash, and never the stages that judge it — the F87 half-reading this
    // block exists to end, reproduced by the block itself.
    // A command stage carries no `kind` (that is the DECLARATION's vocabulary), and it
    // is not a `command-exit` either — these stages gate on an exit code AND a judged
    // floor — so it renders as `command` rather than borrowing a kind name it has not
    // got. The spec here is read raw off disk and is not validateJob'd until runJob,
    // so a stage is rendered defensively: a malformed entry must not throw the gate.
    const stages = closeStagesOf(spec) ?? [];
    if (stages.length) {
      out(`  judged   ${stages.length} close stage(s) — this run is green only when EVERY one of them is, so the goal above has to name what they measure:`);
      // direction is a deliberate visibility guard (2026-08-31 ruling) against the
      // silent 'down' default: printed for every stage, never inferred, so the
      // person signing sees which stages the close-fix governor reads as a rate
      // (higher is better) rather than assuming every number is a count going down.
      for (const s of stages) {
        const dir = s?.direction === 'up' ? 'up (higher is better)' : 'down (lower is better, default)';
        out(`           ${s?.name ?? '(unnamed)'}  [${s?.kind ?? 'command'}]  direction ${dir}`);
      }
    }
    if (dead) {
      const rs = dead.restart;
      out(`  spine    ${deadSpineFile}  → stopped on ${dead.endOutcome ?? 'a halt'}`);
      // D4a — SAY when the gate opened on a derivation rather than on the recorded name.
      // The operator is looking at a spine that says `step-red`; without this line the
      // resume reads as the gate having quietly stopped refusing.
      if (dead.wallDerivedHalt) {
        out('           recorded step-red RE-READ as wall-halt off this run\'s own wall-bounded record — the wall was crossed before it ended');
      }
      // the fold line says which of the two counters folds, per case: on an ordinary
      // resume BOTH do (unchanged), and on a decide-time rerun the money still does
      // while the wall does not (F103, spelled out in the `clock` line below).
      out(`  spent    ${dead.spendComplete ? '' : '≥'}$${rs.priorSpentUsd.toFixed(4)} and ${(rs.priorWallMs / 60000).toFixed(1)}min before the halt — ${FRESH_ENGAGEMENT ? 'the MONEY is FOLDED IN, so this spends the REMAINDER; the wall is not (below)' : 'FOLDED IN, so this restarts on the REMAINDER'}`);
      // F102 — SAY THAT THE ANSWER SURVIVED. Without this line the operator cannot
      // tell a resume that will act on their words from one that will ask again, and
      // that is the difference this whole rung exists for.
      if (HELD) {
        out(`  held     "${HELD.decision}"${HELD.text === null ? '' : ' — your own words, still the gap:'} answered ${HELD.receivedAt ?? 'at an unrecorded time'} and never paid for`);
        if (HELD.text !== null) for (const l of String(HELD.text).split('\n')) out(`           ${l}`);
        out('           this resume APPLIES it — you are not asked again (F102)');
      }
      // F103 — and say which clock this leg gets, because a rerun's is not the
      // remainder. The two counters are both printed rather than one number meaning
      // both: chain so far, and what this engagement may spend.
      if (FRESH_ENGAGEMENT && WALL_MS !== null) {
        out(`  clock    FRESH ENGAGEMENT — a rerun is new work you commissioned, so it opens on the full signed ${WALL_MS / 60000}min rather than on what the corrected leg left (F103)`);
        out(`           chain so far ${(rs.priorWallMs / 60000).toFixed(1)}min — reported, never a bound on work you have just asked for`);
      }
      out(`  left     $${(spec.budgetUsd - rs.priorSpentUsd).toFixed(4)} of $${spec.budgetUsd}${WALL_MS === null ? '' : ` and ${(/** @type {number} */ (RESUME_WALL_MS) / 60000).toFixed(1)}min of ${WALL_MS / 60000}min`}`);
      // WHERE it picks up. Without this line "resume" covers two runs that cost very
      // different amounts — one that re-scouts and re-drafts from nothing, and one that
      // re-enters at the close — and the hash being signed authorizes the dollars either way.
      // …through `resumeAtLines` (src/u-readout.js), because a PAUSE is a phase this
      // line did not have: it stops after the plan's steps, at the close's human stage, and
      // the step arithmetic used to walk off the end of the plan (`at step 2 of 1
      // "(unknown)"`). The rule the helper holds is that a step count may never exceed the
      // plan, and that the phase is said in words.
      for (const l of resumeAtLines({ seed: rs.seed, paused: dead.endOutcome === HITL_PAUSE })) out(l);
      // WHAT IT INHERITS as a trend baseline. Without this line the resumed run's
      // halt readout can name a direction the leg itself never measured, and a reader
      // has no way to tell that the number came from the leg before it.
      const gs = dead.restart.grades ?? [];
      // grouped PER STAGE and rendered `stage a → b`, the same spelling src/trend.js's
      // own readout uses — a second way of writing one series is a second way of reading
      // it, and the accuracy law is that a series belongs to one stage
      const byStage = new Map();
      for (const g of gs) {
        const k = g.stage ?? '(unstaged)';
        if (!byStage.has(k)) byStage.set(k, []);
        byStage.get(k).push(g.value);
      }
      if (gs.length) out(`  trend    ${gs.length} close grade(s) inherited as baselines (${[...byStage].map(([k, vs]) => `${k} ${vs.join(' → ')}`).join('; ')}) — the halt readout spans BOTH legs`);
      else out('  trend    no close grade to inherit — this leg\'s readout is judged on its own evidence');
      // WHAT IT INHERITS AS A BOUND. The line above is a readout the leg carries; this is
      // an allowance it does NOT get. A resumed leg that opens with both replans spent
      // can only exhaust the plan it reloads — it cannot redraw it — and that changes
      // what the dollars being signed here can buy. Stated only when there is something
      // to state: a "0 replans spent" line on every cold-ish resume is noise that trains
      // the eye to skip the line that matters.
      if (rs.replans > 0) {
        out(`  replans  ${rs.replans} already spent by this run — the limit belongs to the whole run, so this leg inherits what is left rather than a fresh one`
          + (rs.replanGrantUsed ? '; the arbiter\'s one extra is spent too' : '; the arbiter\'s one extra is still unearned'));
      }
      out('  patient  continued AS THE RUN LEFT IT — NOT reset to the seed');
      // The commonest resume there will ever be is the one straight after a money cut,
      // and on THAT spine the remainder is zero or negative by definition — the run
      // halted because the allowance was gone. Signing this hash unchanged buys an
      // immediate re-halt. A minus sign three lines up is not a warning; this is.
      const moneyLeft = spec.budgetUsd - rs.priorSpentUsd;
      const timeLeft = RESUME_WALL_MS;
      if (moneyLeft <= 0 || (timeLeft !== null && timeLeft <= 0)) {
        out('  ⚠ NOTHING LEFT — this run halted because its allowance ran out, and nothing here refills it:');
        if (moneyLeft <= 0) out(`            budgetUsd $${spec.budgetUsd} is already spent (${moneyLeft < 0 ? `over by $${(-moneyLeft).toFixed(4)}` : 'exactly'})`);
        if (timeLeft !== null && timeLeft <= 0) out(`            maxWallMs ${/** @type {number} */ (WALL_MS) / 60000}min is already burnt`);
        out(`            RAISE the number(s) in ${SPEC_DESC} first — that is a spec edit, so the hash below changes and you sign the new one. Resuming as-is re-halts immediately for a close precheck's worth of nothing.`);
      }
      // F97 — the DOOMED SHAPE, which is the warning the line above cannot give. That
      // one fires when the ALLOWANCE is gone; this one fires when the allowance is fine
      // and the leg still cannot get anywhere: `u-msn0uccv` re-entered the exact plan
      // whose action was the diagnosed defect, with the replan ledger already spent, and
      // step-redded for $0.82 with $0.60 and 9.8 minutes still on the clock. WARNING
      // ONLY — a mechanical gap (a named wall, a count) converts on re-entry every time,
      // and only the operator can tell which kind of gap this is.
      if (doomedResume(rs)) {
        out('  ⚠ SAME PLAN, NO REPLANS — this resume re-enters the plan that already failed, and cannot redraw it:');
        out('            a resume does not re-draft (the spine says scout-skipped {reason:"resumed"}); the plan reloads byte-for-byte,');
        out('            and the replan limit shown above is spent, so the one channel that could replace it is gone.');
        out('            Fine if the gap is MECHANICAL (a named wall, a count) — doomed by construction if the PLAN is the defect: F97 paid $0.82 to find that out.');
      }
      if (dead.specHash && dead.specHash !== specHash) {
        out(`  NOTE     the halted run was signed under ${dead.specHash.slice(0, 12)}… and this spec hashes to ${specHash.slice(0, 12)}…`);
        out('           that is what a TOP-UP looks like: budgetUsd is in the hash, so raising it is a spec edit you sign below. The reloaded plan is re-validated against THIS spec and refused by name if it no longer fits.');
      }
    }
    // ── THE REVIEW (N4, ruling 2 + 2026-08-12 §5.2). This is the screen the whole
    // class exists for: the person is deciding, and they decide HERE, before any
    // signature. Never a bare "approve?" — the package is the close's own ask, every
    // mechanical stage's result, what the run changed and the lines it changed.
    if (PAUSED) {
      out('');
      // if the record that says WHAT a person was asked is gone: refusing would
      // strand real work, so say it, and let the operator decide with the spine
      // in front of them.
      printPauseEvidence(pauseRecord, [
        'HUMAN REVIEW — this run paused for a person, but its `hitl-pause` record is not on the spine, so there is',
        'no evidence package to show. Read the spine and the patient yourself before answering; nothing here can',
        `stand in for it: ${deadSpineFile}`,
      ]);
    }
    out(`  hash     ${specHash}`);
    if ((ctx.approve ?? null) !== null) err(`\nREFUSED: --approve ${(ctx.approve ?? null)} does not match this spec version.`);
    // WHICH DOOR. A pause with no ruling yet is offered all three, rerun first
    // (2026-08-12 §4 — the ~40% rubber-stamp datum: the lean is toward the answer that
    // costs a cycle, never toward the one that mints a green nobody read). A pause WITH
    // a ruling is shown the ruling back — including the words that will BE the gap —
    // and one invocation to sign.
    // F187 — this hint used to hardcode ANTHROPIC_API_KEY, so a job on a
    // different provider (e.g. openai-api/DeepSeek) printed the WRONG variable
    // name to set: a person pasting it verbatim hit a $0 refusal naming the
    // right key only by accident of the runner's own generic error message,
    // never from this hint. `keyNameFor` is the same resolved name
    // the real key check at launch reads (the person's row variable, else the provider's built-in one).
    const invoke = (/** @type {string} */ tail) => `  ${(W && W.ok ? W.row.envName : null) ?? keyNameFor(spec.provider, spec.baseUrl, keyCfg, spec.model).name ?? '<KEY>'}=... ${INVOKE}${dead ? ` --resume ${RESUME}` : ''}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL}${tail} --approve ${PRINT_APPROVE}`;
    /** the door the operator has already picked, as flags — hoisted out of the else
     * below so the inhibitor line at the bottom can print the WHOLE command rather
     * than a shape the operator has to assemble. Empty on an ordinary run and on the
     * pause that has not been ruled on yet (there the three doors are the answer). */
    const decisionTail = RULING === null ? ''
      : ` --decide ${RULING.decision}${RULING.text === null ? '' : ` --text ${JSON.stringify(RULING.text)}`}`;
    if (PAUSED && RULING === null) {
      out('');
      for (const l of doorLines({
        rerun: invoke(' --decide rerun --text "<what you want done differently>"').trim(),
        accept: invoke(' --decide accept').trim(),
        pause: invoke(' --decide pause').trim(),
      })) out(l);
    } else {
      if (RULING !== null) {
        out(`\n  decision ${RULING.decision}${RULING.decision === 'rerun' ? ' — and these words become the gap the fix worker converts from:' : ''}`);
        if (RULING.text !== null) for (const l of String(RULING.text).split('\n')) out(`           ${l}`);
      }
      out(`\nTo approve and run:\n${invoke(decisionTail)}`);
    }
    // THE INHIBITOR, printed rather than remembered (F72). A suspend freezes
    // EVERYTHING: the outside watchdog is a poller, so it cannot observe — let alone
    // kill — a run whose machine is asleep, and since hamr's 2026-08-15 ruling the
    // run's own wall does not count those minutes either (src/clock.js is monotonic
    // now). So a suspended run is simply unwatched for as long as it sleeps. This is
    // the moment the operator can still do something about it, and run-reuse.mjs has
    // printed the same line here since F72 was minted; the U runner carried it only as
    // a comment, which is a rule nobody reads at the moment they launch.
    out('\nLaunch under a sleep inhibitor — a suspend freezes every guard, including the outside watchdog (F72):');
    out(PAUSED && RULING === null
      // a pause with no ruling is choosing between three doors above; prefixing one of
      // them would quietly recommend it, and the lean this surface was built with runs
      // the other way (rerun first, never the rubber stamp)
      ? '  systemd-inhibit --what=idle:sleep --why="bareloop u run" env <the door you picked, above>'
      // `env` before the assignment on purpose: systemd-inhibit execs a COMMAND, and a
      // bare `VAR=value` prefix is shell syntax it would try to run as one. The key
      // still rides an env assignment and never argv (it must never reach a cmdline).
      : `  systemd-inhibit --what=idle:sleep --why="bareloop u run" env \\\n  ${invoke(decisionTail).trim()}`);
    throw new ExitSignal((ctx.approve ?? null) === null ? 0 : 1);
  }

  // ── THE REVIEW DOOR, ANSWERED (module 8). Past the approval gate, so the signer
  // proof is the same one every other decision rides: the spec hash they approved.
  //
  // The rulebook is the LIBRARY's (`answerReviewDoor`) and nothing is re-decided
  // here: it validates the door, re-proves the tree for an `accept`, records the
  // disposition and releases a held judged green. This prints what it did.
  //
  // `accept` and `pause` LAUNCH NOTHING and exit. `rerun` falls through into the run
  // below as a FRESH ENGAGEMENT (§3.4): its own clock, and what REMAINS of the signed
  // budget — money folds on every path, time does not.
  /** @type {{text: string, fromRunid: string, receivedAt: string}|null} */
  let DOOR_RERUN = null;
  /** @type {Record<string, string>|null} PLACE RULES: a door rerun's values, taken from the answered run's own record (it re-reads nothing) */
  let DOOR_PLACE_VALUES = null;
  if (doorSpineFile !== null) {
    if (RULING === null) {
      err('NO DECISION — this run is standing at its review door and no decision was given.');
      err('Answer it with one of: --decide rerun --text "<your words>" · --decide accept · --decide pause');
      err('(the same command without --approve prints the evidence package — that is the screen this decision is made on)');
      throw new ExitSignal(2);
    }
    const answeredAt = new Date().toISOString();
    // PLACE RULES: an accept's re-proof and a rerun (which re-reads nothing: no refreeze at the door) use the values THIS run read, from its own `place-rules`
    // record (what a resume rebinds); never the signed drafting words, never a new read. No record = refused in plain words. The signed spec is not touched.
    /** @type {any} */
    let doorSpec = spec;
    if (RULING.decision !== 'pause' && placeFactsOf(spec).length > 0) {
      const doorPlaceValues = placeValuesOfEvents(doorEvents ?? []);
      if (doorPlaceValues === null) {
        err(`DOOR REFUSED (${RULING.decision}) — nothing was recorded and nothing was released.`);
        err(NO_PLACE_RECORD_WORDS);
        throw new ExitSignal(2);
      }
      doorSpec = bindPlaceValues(spec, doorPlaceValues);
      if (RULING.decision === 'rerun') DOOR_PLACE_VALUES = doorPlaceValues;
    }
    // PRD item 27/M3 — the door's mechanical re-run needs the same effective
    // ceiling the run itself would use; resolved through the identical
    // function (`resolveCloseTimeoutMs`), never a second guess. Paid only on
    // an `accept` decision's re-proof (`proveMechanically`, src/reviewdoor.js);
    // a `rerun`/`pause` decision spends nothing here either way.
    const doorCloseTiming = await resolveCloseTimeoutMs({ job: spec, stages: closeStagesOf(spec) ?? [], cwd: wd, redact: redactSecrets });
    // hamr's ruling 2026-09-07 (docs/product/CLOSE-INTEGRITY-BUILD.md, "Ruled
    // 2026-09-07") — a door whose own timing pass times out must REFUSE the
    // accept outright as a named `close-timing-red` door stop, mirroring the
    // in-run escalation below (~line 1173): falling through to the library's
    // 120s default (the pre-fix shape: `closeTimeoutMs: undefined`) silently
    // substituted an unauthorized ceiling for a door decision. `answerReviewDoor`
    // is never called on this path — nothing is recorded (no door record on
    // `doorSpineFile`), nothing is released, and nothing is spent.
    if (doorCloseTiming.timedOut) {
      // `resolveCloseTimeoutMs` only returns `timing: null` on the signed-override
      // path, which returns `timedOut: false` — so `timedOut: true` always carries a
      // real `timing`. Stated for tsc, not asserted away.
      if (doorCloseTiming.timing === null) throw new Error('unreachable: resolveCloseTimeoutMs sets timing whenever timedOut is true');
      const names = doorCloseTiming.timing.perStage.filter((s) => s.timedOut).map((s) => s.name).join(', ');
      for (const l of doorTimingRedLines({ names })) err(l);
      throw new ExitSignal(1);
    }
    // Symmetric invariant: every non-timedOut return of `resolveCloseTimeoutMs` sets a
    // real `closeTimeoutMs` (override or estimated) — `null` only pairs with
    // `timedOut: true`, already handled above.
    if (doorCloseTiming.closeTimeoutMs === null) throw new Error('unreachable: resolveCloseTimeoutMs sets closeTimeoutMs whenever timedOut is false');
    const ans = await answerReviewDoor({
      job: doorSpec,
      workdir: wd,
      events: doorEvents ?? [],
      decision: RULING.decision,
      text: RULING.text,
      closeTimeoutMs: doorCloseTiming.closeTimeoutMs,
      closeDir: spineDir,
      at: answeredAt,
      // THE REGISTRY IS OPTIONAL AND NEVER CONJURED. This runner keeps standalone
      // bridge FILES, not a registry, so a release has nothing to write unless the
      // operator names one. Absent, the answer is recorded on the run's own spine and
      // the readout SAYS the credit was not released — never a silent no-op.
      registryDir: (ctx.registry ?? null),
      name: (ctx.workflow ?? null) ?? spec.job,
      runid: DOOR,
      // the decision goes onto the answered run's OWN append-only log: the record of
      // what a person decided about a run belongs beside the record of the run
      emit: makeSpine(doorSpineFile, { startSeq: doorEvents?.at(-1)?.seq ?? 0 }),
    });
    if (!ans.ok) {
      err(`\nDOOR REFUSED (${RULING.decision}) — nothing was recorded and nothing was released.`);
      for (const r of ans.reds) err(`  ${r.code}:${r.path} — ${r.detail}`);
      if (ans.mechanical?.stages?.length) {
        err('  the mechanical re-run, stage by stage:');
        for (const s of ans.mechanical.stages) err(`    ${s.name}  ${s.verdict}`);
      }
      throw new ExitSignal(2);
    }
    if (RULING.decision !== 'rerun') {
      out(`\n${RULING.decision === 'accept' ? 'ACCEPTED' : 'PAUSED'} — the verdict this run minted (${doorRecord.outcome}) is UNTOUCHED; what you answered is what happens to the work.`);
      if (RULING.decision === 'accept') {
        // Cross-run learnings: the human Accept releases a hold an older version wrote for a rubric run (new runs count at run end) (forward only; a rerun or a
        // pause never does). Its own try/catch: a record, never a verdict.
        if (cfgOn && DOOR !== null) {
          try { releaseRun({ home: cfgHome, runid: DOOR.includes('/') || DOOR.endsWith('.jsonl') ? basename(DOOR).replace(/^u-/, '').replace(/\.jsonl$/, '') : DOOR }); } catch (/** @type {any} */ e) { err(`WARNING: could not release this run's lessons in the learnings ledger (${redactSecrets(String(e?.message ?? e)).split('\n')[0]}).`); }
        }
        out(`  proved   ${ans.mechanical?.ran ?? 0} mechanical stage(s) re-ran on the tree as it stands, and passed — an accept is not a rubber stamp`);
        // the review report staged under output/ at green lands at Destination NOW, after the re-run passed, and is committed on the work branch (nothing lands on a refusal or a pause)
        // the spine as it stands now (the answer's own door-decision is on it), so this record's seq follows it
        const nowRecords = parseSpineText(readFileSync(doorSpineFile, 'utf8')).records;
        const doorEmit = makeSpine(doorSpineFile, { startSeq: nowRecords.at(-1)?.seq ?? 0 });
        const staged = (doorEvents ?? []).findLast((e) => e?.type === 'report-staged' && typeof e.path === 'string') ?? null;
        const landed = staged !== null && (doorEvents ?? []).some((e) => e?.type === 'destination-written' && e.staged === staged.path);
        if (staged !== null && !landed) {
          const man = (await readSourceManifest(into)); // parenthesised on purpose: tests/source.test.js pins the FIRST `const x = await readSourceManifest(into)` as the front door's read
          const doorDestination = man.stop === null && man.present ? manifestDestination(man.manifest) : null;
          if (doorDestination !== null) {
            const land = await landStagedReport({ tree: wd, destination: doorDestination, staged: staged.path });
            if (land.stop === null) {
              doorEmit('destination-written', { path: land.file.path, declared: doorDestination, bytes: land.file.bytes, sha256: land.file.sha256, staged: staged.path });
              out(`\nDESTINATION  written in the repo - ${land.file.path} (${land.file.bytes}B, sha256 ${land.file.sha256.slice(0, 12)}...)`);
              try {
                const fin = commitWork(wd, `bareloop: ${spec.job} (run ${DOOR !== null && (DOOR.includes('/') || DOOR.endsWith('.jsonl')) ? basename(DOOR).replace(/^u-/, '').replace(/\.jsonl$/, '') : DOOR})`, { exclude: defaultsOf(sourceOf(spec.closeDecl)).commitExclude });
                out(fin.committed ? `WORKTREE  report commit ${fin.sha} on the work branch` : 'WORKTREE  nothing left to commit');
                // REPORT-ONLY (F399): the Accept's own commit; the door kept the folder
                doorEmit('work-committed', { branch: (doorEvents ?? []).findLast((/** @type {any} */ e) => e?.type === 'work-branch' && typeof e.branch === 'string')?.branch ?? null, commit: fin.committed ? fin.sha : null, folderKept: true });
              } catch (/** @type {any} */ e) { err(`WORKTREE  the report commit failed (${redactSecrets(String(e?.message ?? e)).split('\n')[0]}) — the report is in the worktree at ${land.file.path}`); }
            } else {
              doorEmit('destination-refused', { code: land.code, detail: land.stop });
              out(`\nDESTINATION  NOT written - ${land.code}: ${land.stop}`);
            }
          }
        }
        out(`  credit   ${ans.released ? 'RELEASED — this workflow is now eligible for reuse' : ((ctx.registry ?? null) === null ? 'not released: no --registry was named, so there is no entry to release (the answer is on the spine)' : (quarantinesCredit(spec.verdictType) ? 'nothing left to release — this row was already released by an earlier accept (a repeat answer records nothing new)' : 'nothing was held to release — a green-class row is minted born RELEASED (hamr, 2026-08-30): a machine proved it, so there was never a credit to quarantine'))}`);
        if (ans.note) out(`  note     ${ans.note}`);
      } else {
        out(`  costs    nothing, in any state — no work, no money, no allowance moved`);
        out(`  keeps    ${PAUSE_TTL_MS / 86_400_000} days from the door on the record; after that it expires on its own, which is all "cancel" ever meant`);
        out(`  reopen   ${INVOKE} --door ${DOOR}${REGISTRY_TAIL} --approve ${PRINT_APPROVE}`);
      }
      throw new ExitSignal(0);
    }
    DOOR_RERUN = { text: /** @type {string} */ (RULING.text), fromRunid: /** @type {string} */ (DOOR), receivedAt: answeredAt };
    out(`\nRERUN — a FRESH ENGAGEMENT against the same signed spec. The previous run's verdict (${doorRecord.outcome}) is untouched.`);
    out(`  clock    its own: the full signed wall (${WALL_LABEL}) — a person does not decide on the run's clock (F103)`);
    out(`  money    what REMAINS of the signed $${spec.budgetUsd}: ${doorPrior?.spendComplete === false ? '≥' : ''}$${(doorPrior?.spentUsd ?? 0).toFixed(4)} is already spent and folds in (a signature for $${spec.budgetUsd} never authorises more)`);
    out('  gap      your words, carried to the PLANNER as a requirement on top of the goal');
  }

  // ── THE PAUSE DOOR (2026-08-17) — answered HERE, and it launches nothing.
  //
  // hamr's ruling replaced cancel with a pause that can resume, and the honest way to
  // keep a checkpoint is to leave it alone. This runner appends one LEG per resume to the run's one spine file,
  // and a leg that returns before drafting emits no `plan-accepted` and no `step-end` —
  // which is exactly what `readStepCheckpoint` reads. So launching a run to say "not
  // now" would add a LEG whose own checkpoint is empty, and an operator who
  // later resumed that runid would re-draft and re-pay for every step the paused leg
  // already finished. The checkpoint that matters is the one already on disk.
  //
  // So the decision is recorded to the operator, in words, against the runid they
  // resume — and nothing is spent, nothing is signed away, and no allowance moves. The
  // library keeps its own half (`runPlan` mints a `hitl-pause` with `humanDecision`
  // when an adopter drives the door directly); this is the runner's, and the two agree
  // on the one fact that matters: the run stays paused and stays resumable.
  //
  // IT SITS ABOVE THE WALL GATE, and that placement is a ruling (v1.73 addendum 2,
  // ruling 5): *the pause door is ALLOWANCE-FREE in every state, including below the
  // wall-exhausted gate*. Pause does no work and spends no money, so there is nothing
  // for an allowance to pay for, and charging one would be the door billing a person
  // for declining to decide. A raise-and-re-sign is what changes what a RERUN can buy;
  // it was never what a pause costs. `accept` and `rerun` still meet the wall below —
  // they commission work, and work meets the clock.
  if (PAUSED && RULING?.decision === 'pause') {
    out(`\nPAUSED BY YOU — nothing was run and nothing was spent. The checkpoint stands exactly as it was: the work is on the run's own branch, the plan and the money are where the paused leg left them.`);
    out(`  keeps    ${PAUSE_TTL_MS / 86_400_000} days from the pause on the record — after that the checkpoint expires on its own, and nothing has to be decided today to let that happen`);
    out('  resume   the SAME runid, whenever you want, with the door you pick then:');
    out(`           ${INVOKE} --resume ${RESUME}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --decide accept --approve ${PRINT_APPROVE}`);
    out(`           ${INVOKE} --resume ${RESUME}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --decide rerun --text "<what you want done differently>" --approve ${PRINT_APPROVE}`);
    out(`  read     the same command with no --decide re-prints the evidence package you just looked at`);
    throw new ExitSignal(0);
  }

  // W-2, on the launch side: "when time is up, keep the grade we already have and stop".
  // A resume whose wall remainder is zero or negative has no time to start anything in,
  // and launching it buys a scout and a precheck's worth of nothing before the clock
  // halts it. The preview above already warns; this REFUSES, because the warning is
  // advisory and this is the wall itself. It also closes the guard's half of the same
  // hole: `--wall-ms 0` used to reach u-watchdog, which defaulted it to null and armed
  // no deadline at all while this banner still claimed a wall.
  if (dead && RESUME_WALL_MS !== null && RESUME_WALL_MS <= 0) {
    err(`WALL ALREADY EXHAUSTED — the halted run burned ${(dead.restart.priorWallMs / 60000).toFixed(1)}min of the signed ${/** @type {number} */ (WALL_MS) / 60000}min, so this resume starts with no time at all.`);
    err('Nothing here refills it (a run may never widen its own cap). The lever is yours:');
    err(`  - RAISE maxWallMs in ${SPEC_DESC} — that is a spec edit, so the hash changes and you sign the new one with --approve;`);
    err('  - or revise the goal/spec, or abandon the run and keep the verdict it already minted.');
    // NAMED, because it is a real and non-obvious consequence rather than an oversight:
    // a PAUSED run whose wall is gone cannot be ACCEPTED — an accept re-runs every
    // mechanical stage against the tree as it stands (OPEN-3), which is work, and work
    // meets the clock. The wall is governance and this runner does not get to decide
    // that some decisions are free of it.
    //
    // The one door that IS free of it is `pause`, answered above and never reaching
    // here (v1.73 ruling 5). That is not this script relaxing a governance gate: a pause
    // runs nothing and spends nothing, so there is no allowance for it to be charged
    // against, and the checkpoint it keeps is the one already on disk.
    if (PAUSED) {
      err('  NOTE: this run is waiting on a DECISION and its wall is gone, so accept and rerun cannot be applied until the wall is.');
      err(`        --decide pause is still open and always is: it costs nothing in any state, and the checkpoint keeps for ${PAUSE_TTL_MS / 86_400_000} days.`);
    }
    throw new ExitSignal(2);
  }

  // A PAUSE is answered, or it is not resumed. The lean-rerun rule (2026-08-12 §4) is
  // about which door a prompt LEADS with — it is never an action taken for the
  // operator, so there is no default here to fall through to. Resuming a pause with no
  // ruling would re-run the close and pause again at the same stage, buying a precheck
  // to ask the same question twice.
  if (PAUSED && RULING === null) {
    err('NO DECISION — this resume continues a run that is waiting on a person, and no decision was given.');
    err('Answer it with one of: --decide rerun --text "<your words>" · --decide accept · --decide pause');
    err('(run the same command without --approve to read the evidence package first — that is the screen this decision is made on)');
    throw new ExitSignal(2);
  }


  // TWO KEYS, TWO ROLES, AND ONLY THE ONES THIS JOB WILL USE (PRD item 31.4).
  //
  // Before this, `ANTHROPIC_API_KEY` was demanded UNCONDITIONALLY — so a green
  // job whose worker is DeepSeek or Gemini, and whose close is pure mechanical
  // commands, still hard-exited without an Anthropic key it would never spend a
  // token against. That made "provider-agnostic" half-true: you could run on
  // another provider only if you also held an Anthropic account.
  //
  // The WORKER's key comes from its Settings row's own env name (`keyValueOf`, src/providerrows.js,
  // so there is one place saying which row reads which variable) and is
  // ALWAYS required — the worker always runs.
  //
  // hamr 2026-11-14: there is no judge key any more — the old judge is gone, and a rubric job grades on the check list with no model call.
  /** @type {string|undefined} */
  let workerApiKey;
  // TEST SEAM (constraint: `deps.provider` skips the real-key check entirely,
  // the same shape src/bundlerun.js's door uses) — a caller that hands in
  // its own provider IS the run, so nothing here needs a real secret.
  if (!deps.provider) {
    // P4b — the Settings row (keys file line) whose API shape + Base URL match this spec
    // supplies the key VARIABLE, standing in for the provider's built-in one; no matching
    // row = the built-in. Names only — values come from the
    // env / keys file.
    refuseWorker();
    const workerKeyName = /** @type {NonNullable<typeof W> & {ok: true}} */ (W).row.envName;
    // A job's worker key is its Settings row's own variable — there is no built-in name.
    workerApiKey = keyValueOf(env, workerKeyName);
    if (!workerApiKey) { err(`${workerKeyName} not set (secrets load from the environment — never the tree)`); throw new ExitSignal(2); }
    // F181 — a key that reads as "set" above can still carry a line break/
    // control char/stray whitespace (a two-line secret-store entry, e.g.) and
    // crash Node's own header-encode inside the paid span. Refuse at the SAME
    // door, before any provider is constructed; never echo the value.
    const workerKeyProblem = apiKeyProblem(workerApiKey);
    if (workerKeyProblem) { err(`${workerKeyName} ${workerKeyProblem} — refusing rather than crashing mid-call (never trimmed or repaired; fix the value at its source)`); throw new ExitSignal(2); }
  }

  // THE MONTHLY $ LIMIT (PANEL-BUILD.md P4a; hamr 2026-09-30: "whoever runs first claims the limit and
  // holds it") — the ONE run-start seam. Every run this door starts (the CLI's `bareloop run-u`, `bareloop
  // run <bundle>` and the panel, which spawns them) passes here after the signature and the key gates and
  // BEFORE the patient reset or any token: the run CLAIMS its leg cap — it appends its own run-list row
  // FIRST (carrying its `pid` and `capUsd`, the hold), then reads the list: only the claims above its row
  // count. A cap larger than what is left is released (a `released` entry) and does not start; nothing is spent. This leg's exposure
  // is the whole signed cap on a cold start (it covers drafting + run) and only the REMAINDER on a
  // resume/door-rerun, whose earlier spend is already in the month's total (the killed leg's claim is
  // closed at its floor, with a note, once its process is gone). No limit set = no claim (the row is listed as
  // ever). An unreadable config.json, or a claim row that cannot be written, refuses too — a broken instrument
  // never silently reads "no limit".
  // P5-R (hamr 2026-10-02: "one run, one id, one file"): a RESUME is the same run — the runid and the spine file
  // are the halted run's own, and the new leg appends to it. Never a new id, never a second file.
  const resuming = dead !== null && deadSpineFile !== null;
  const runid = resuming
    ? (ctx.bundle?.runid ?? basename(/** @type {string} */ (deadSpineFile)).replace(/\.jsonl$/, '').replace(/^u-/, ''))
    : (ctx.bundle?.runid ?? Date.now().toString(36));
  const spineFile = resuming ? /** @type {string} */ (deadSpineFile)
    : (ctx.bundle ? join(spineDir, 'spine.jsonl') : join(spineDir, `u-${runid}.jsonl`));
  /** which leg of the run this process is (1 = a fresh run) */
  const LEG = resuming ? deadLegs.length + 1 : 1;
  const foldedUsd = dead ? dead.restart.priorSpentUsd : (doorPrior?.spentUsd ?? 0);
  const legCapUsd = Math.max(0, spec.budgetUsd - (typeof foldedUsd === 'number' && Number.isFinite(foldedUsd) ? foldedUsd : 0));
  // a fresh Tickets run that names no ticket: the newest unrun ticket (src/ticketnext.js), looked up HERE so the row below carries the number it read. A look that is refused
  // (a locked pass, an unreadable list, nothing new) is not an exit with no trace: the run is listed and settled at $0 with the plain words (R7b 5, the refused-page-fetch shape).
  /** @type {typeof ctx.ticket} */
  let ticket = ctx.ticket;
  /** @type {string|null} */
  let pickRefusal = null;
  /** @type {string|null} */
  let pickSkip = null;
  if (ctx.pickNewest !== undefined && !resuming) {
    const home = deps.keysHome ?? deps.runlistHome;
    const rows = (() => { try { return readRunList({ home }).rows; } catch { return []; } })();
    const picked = await (deps.newestUnrunTicket ?? newestUnrunTicket)({ job: spec.job, rows, inputs: Array.isArray(spec.inputs) ? spec.inputs : [], mcp: ctx.pickNewest.mcp, ...(deps.mcpConfig ? { configPath: deps.mcpConfig } : {}) });
    if (picked.ok) {
      ticket = { number: picked.number, mcp: ctx.pickNewest.mcp, ...(ctx.pickNewest.repo ? { repo: /** @type {const} */ (true) } : {}) };
      out(`${SELECTOR}: no --ticket given, so this run takes the newest ticket it has not run: #${picked.number}.`);
    } else if (picked.nothingNew === true) pickSkip = `${picked.say} Nothing spent.`;   // a race with a scheduled run: a quiet SKIP (the R5 shape), not a failure
    else pickRefusal = /did not start|Nothing spent\.$/.test(picked.say) ? picked.say : `${picked.say} The run did not start. Nothing spent.`;
  }
  // every row carries its runner's pid and the leg cap, limit set or not: a limit set LATER still holds it
  /** @type {import('./runlist.js').RunRow} */
  const runRow = {
    // a RESUMED run keeps its own start stamp (the row is listed only if the list has none; it is the run's, not the leg's)
    at: resuming ? (deadLegs[0]?.start?.ts ?? new Date().toISOString()) : new Date().toISOString(), runid, job: spec.job, spine: spineFile, patient: wd, via: ctx.bundle ? 'bundle' : 'run-u', pid: process.pid, capUsd: legCapUsd,
    // a Tickets run lists the ticket it reads (a fresh run only; a skipped or refused run keeps it too): "has run" for the by-hand pick of the newest unrun ticket (src/ticketnext.js)
    ...(ticket !== undefined ? { ticket: ticket.number } : {}),
  };
  let claimed = false;
  {
    /** @type {string|null} */
    let refusal = null;
    try {
      if (cfgOn) {
        const got = claimRun({ row: runRow, capUsd: legCapUsd, home: cfgHome, leg: LEG });
        claimed = got.claimed;
        if (claimed) claimedRow = { runid, spine: spineFile, home: cfgHome, leg: LEG };
        refusal = monthlyRefusalText(got.room);
      }
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      err(`${e.message} — refusing to start rather than guess the monthly limit. Nothing spent.`);
      throw new ExitSignal(2);
    }
    if (refusal !== null) {
      err(refusal);
      err('Nothing spent. Lower the cap, or raise the monthly limit in Settings.');
      throw new ExitSignal(2);
    }
  }

  // `wd`/`spineDir` are derived once, above the resume reader that needs them; only the
  // directory's CREATION belongs here, after the preview/approval gates have exited.
  // A bundle's tree and books are created HERE and not earlier: every $0 refusal above
  // (keys, monthly limit, param guards) leaves no worktree behind.
  ctx.bundle?.prepareTree();
  mkdirSync(spineDir, { recursive: true });
  const closeDir = ctx.bundle ? join(spineDir, 'close') : spineDir;
  if (ctx.bundle) mkdirSync(closeDir, { recursive: true });

  // PANEL-BUILD.md P1 — one row in the run list, BEFORE any paid call (this
  // leg's own `runJob` further down, and BEFORE the provider-key checks that
  // preceded this point already gated on). `runid` is fresh on a cold start
  // and the HALTED run's own on a resume (P5-R: a resume is the same run), so on a resume
  // `appendRun`'s runid-dedup is what keeps it ONE row and the leg's claim is the
  // `leg-start` beside it; on a cold start it never fires (a retried in-process test). A list-append failure must never block a real,
  // already-signed run: caught and named loudly, never rethrown.
  // `deps.runlistHome` — the same injectable test seam `ctx.deps` already
  // carries everything else through (env/out/err/provider/…): a caller that
  // injects it writes this leg's row under a temp home instead of the real
  // `~/.config/bareloop`; production never sets it.
  // When the monthly claim above already appended this run's row, there is nothing to add.
  try {
    if (!claimed) {
      // a RESUMED run is already listed: its row stays ONE row and this leg's claim is a `leg-start` beside it
      // (the row is added only when the list has none)
      appendRun(runRow, { home: deps.runlistHome });
      if (LEG > 1) appendLegStart({ type: 'leg-start', runid, leg: LEG, pid: process.pid, capUsd: legCapUsd, at: new Date().toISOString() }, { home: deps.runlistHome });
      // no limit set: the row is appended here, not by a claim — mark it so the execute catch releases it
      // the same way if the run exits before its spine has a first record (it lives in `deps.runlistHome`)
      claimedRow = { runid, spine: spineFile, home: deps.runlistHome, leg: LEG };
    }
  } catch (/** @type {any} */ e) {
    err(`WARNING: could not add this run to ~/.config/bareloop/runs.jsonl (${e.message}) — the run continues; the panel's list will be missing this row.`);
  }

  /** a run refused before it started: ONE settled event on its listed row ($0, complete), the claim freed, the plain words kept for the panel (Runs list + Ended block); never a `released` row, which would unlist it */
  const settleRefused = (/** @type {string} */ words) => {
    if (!claimedRow) return;
    try { appendRunEvent({ runid, type: 'settled', by: runid, reason: 'refused before start', words, spentUsd: 0, spendComplete: true, at: new Date().toISOString() }, { home: claimedRow.home }); } catch { /* the exit stands; the dead pid frees the claim */ }
    claimedRow = null;
    // R9 (Part B 3): the run folder made just above stays an EMPTY husk when nothing ran in it; take it back (rmdir refuses a folder with anything in it, so a bundle's or a resumed leg's never goes)
    if (!existsSync(spineFile)) { try { rmdirSync(spineDir); } catch { /* not empty, or already gone: leave it */ } }
  };
  if (pickSkip !== null) {
    out(`${SELECTOR}: skipped: ${pickSkip}`);
    if (claimedRow) {
      try { appendRunEvent({ runid, type: 'settled', by: runid, reason: 'skipped', words: pickSkip, spentUsd: 0, spendComplete: true, at: new Date().toISOString() }, { home: claimedRow.home }); } catch { /* the exit stands; the dead pid frees the claim */ }
      claimedRow = null;   // settled, not released: the row stays listed, grey, with the words
    }
    throw new ExitSignal(0);
  }
  if (pickRefusal !== null) {
    err(`${SELECTOR}: ${pickRefusal}`);
    settleRefused(pickRefusal);
    throw new ExitSignal(2);
  }

  /** @type {Record<string, string>|null} PLACE RULES: the values the run start read for the spec's place-rule facts (key to value), handed to `runJob`; null = none */
  let placeValues = DOOR_PLACE_VALUES;
  /** @type {{workflowKey: string, rows: object[]}|null} PLACE RULES: the record the spine keeps of that read; null on a resume (its first leg wrote it) */
  let placeRead = null;
  // a RESUME does not re-read: it rebinds the values its own first leg recorded, so the close grades on the words the run started with
  if (dead) placeValues = placeValuesOfEvents(deadAllEvents);
  // RUN START REFETCH (PART 1c RF22; moved here 2026-10-19, run mvez8s54: the ~18 s barebrowse fetch ran in main() BEFORE this run was
  // listed, so Sign & run showed nothing for 18 s). The run is listed FIRST (row above, with its pid and cap = the monthly claim), THEN
  // fetches: the Run tab reads "fetching the page…" while source.json has no refrozenAt at or after the row. A refusal cannot be a
  // `released` row (that unlists the run and its words); it SETTLES the claim at $0 and keeps the plain reason for the panel.
  if (ctx.refreeze === true && ctx.into !== undefined) {
    // a CODE-REPO job's ticket (piece 1a) is frozen into the worktree's private `.bareloop-input/` (nothing committed, the seed does not move); every other job's
    // ticket is the one Inputs row `refreezeUrlInputs` re-reads. The record rides onto this run's `job-start` (metadata only, never the text).
    /** @type {{ok: true, refreshed: string[], seed: string|null, ticketText?: string}|{ok: false, error: string}} */
    let fresh;
    // piece 12's door: `ctx.pr` (a test seam / caller) wins; otherwise a PULLS ticket line of a repo job supplies it from its own frozen read
    let prIn = ctx.pr;
    if (ticket?.repo === true) {
      const frozen = await freezeRepoTicket({ workdir: wd, inputs: Array.isArray(spec.inputs) ? spec.inputs : [], ticket });
      if (frozen.ok) { ticketRecord = frozen.record; prIn ??= frozen.pr; }
      fresh = frozen.ok ? { ok: true, refreshed: [], seed: null, ticketText: frozen.ticketText } : frozen;
    } else {
      fresh = await refreezeUrlInputs({ into: ctx.into, ...(deps.fetchUrl ? { fetchUrl: deps.fetchUrl } : {}), ...(ticket ? { ticket } : {}) });
    }
    // piece 2 (R5): the job's signed `ticketFilter` (and a closed ticket, always) decides RUN or SKIP from the frozen ticket's labels and state, by CODE, before any worker or
    // model call and before piece 12 fetches a PR head. A skip is a quiet end: ONE `settled` event on the already-listed row ($0, complete), the claim freed, no spine, no
    // learnings note, no bridge/credit row; exit 0 (a clean end, not a refusal). `--anyway` runs it regardless. An UNSURE verdict (off-scale or unreadable label) never skips.
    if (fresh.ok && ticket !== undefined && typeof fresh.ticketText === 'string') {
      const verdict = decideTicket({ text: fresh.ticketText, filter: spec.ticketFilter });
      if (verdict.outcome === 'skip' && ctx.anyway !== true) {
        const words = skipWords(verdict.reason, spec.ticketFilter);
        out(`${SELECTOR}: skipped: ${words}. Nothing spent.`);
        if (claimedRow) {
          try { appendRunEvent({ runid, type: 'settled', by: runid, reason: 'skipped', words, spentUsd: 0, spendComplete: true, at: new Date().toISOString() }, { home: claimedRow.home }); } catch { /* the exit stands; the dead pid's claim is closed by the next run */ }
          claimedRow = null; // settled, not released: the row stays listed so the person sees the ticket was skipped, and why
        }
        throw new ExitSignal(0);
      }
      if (verdict.outcome === 'run' && verdict.unsure !== undefined) ticketUnsure = verdict.unsure;
      if (verdict.outcome === 'run' && verdict.unsure !== undefined) out(`${SELECTOR}: the ticket filter was unsure (${verdict.unsure}), so the ticket runs.`);
    }
    // piece 12: a PR job's worktree is moved to the PR's head BEFORE the seed is read and the work branch is made (planrun, later); every refusal ends in "Nothing spent."
    if (fresh.ok && prIn !== undefined) {
      const read = await readSourceManifest(ctx.into);
      const repoRoot = read.stop === null && read.present && typeof read.manifest?.repo === 'string' ? read.manifest.repo : null;
      if (repoRoot === null) fresh = { ok: false, error: 'This pull request job has no repository to check the code out of. The run did not start. Nothing spent.' };
      else {
        const co = await checkoutPrHead({ repo: repoRoot, worktree: wd, pr: prIn });
        if (co.ok) {
          recordPrOnManifest(ctx.into, co.checkout);
          SEED = co.checkout.sha;
          prRecord = { number: co.checkout.number, ownerRepo: co.checkout.ownerRepo, head: co.checkout.sha, base: co.checkout.base, mergeBase: co.checkout.mergeBase };
        } else fresh = { ok: false, error: co.error };
      }
    }
    // Part 2 (review by git range or branch): a `range:`/`branch:` token in a step line of the signed spec puts the worktree at the range's end (a review) or the branch's tip (a change job's work branch starts there), before the seed is read
    if (fresh.ok && prIn === undefined) {
      const read = await readSourceManifest(ctx.into);
      const repoRoot = read.stop === null && read.present && typeof read.manifest?.repo === 'string' ? read.manifest.repo : null;
      const rr = repoRoot === null ? null : await rangeAtRunStart({ spec, repo: repoRoot, worktree: wd });
      if (rr !== null) {
        if (rr.ok) { recordRangeOnManifest(ctx.into, rr); SEED = rr.sha; } else fresh = { ok: false, error: rr.error };
      }
    }
    if (!fresh.ok) {
      const words = /did not start|Nothing spent\.$/.test(fresh.error) ? fresh.error : `${fresh.error}. The run did not start. Nothing spent.`;
      err(`${SELECTOR}: ${fresh.error}`);
      settleRefused(words);   // settled, not released: a released leg-1 row is unlisted, and the person must see why
      throw new ExitSignal(2);
    }
    if (fresh.refreshed.length > 0 && typeof fresh.seed === 'string' && fresh.seed) SEED = fresh.seed;
    // S3 SHEET FREEZE: each csv input a `sheet` part reads gets its `tableSha` (bareguard's fingerprint of the table made from THIS run's frozen copy) recorded once beside the input in source.json,
    // and its row-numbered view written beside it and committed into the seed. A sheet bareguard cannot read as a table refuses here, before any provider call, naming the input.
    const sheetFreeze = await freezeSheets({ into: ctx.into, closeDecl: spec.closeDecl });
    if (!sheetFreeze.ok) {
      err(`${SELECTOR}: ${sheetFreeze.error}`);
      settleRefused(sheetFreeze.error);
      throw new ExitSignal(2);
    }
    if (typeof sheetFreeze.seed === 'string' && sheetFreeze.seed) SEED = sheetFreeze.seed;
    // PLACE RULES: every place-rule fact of the signed spec is read, by CODE, from this run's own copy of its input (the copy the refetch above just froze); the values are
    // bound as those facts' phrases on the run's in-memory copy inside `runJob`, after the approval check, and are never written to the signed spec. Any rule not found
    // stops the run here, before any provider call.
    const placeFacts = placeFactsOf(spec);
    if (placeFacts.length > 0) {
      const frozen = await readFrozenInputs(join(ctx.into, 'tree'), [...new Set(placeFacts.map((f) => f.source))]);
      // "last read": the newest earlier run of this workflow's own record, else the drafting words
      let earlier = {};
      if (cfgOn) { try { earlier = lastPlaceRead({ rows: readRunList({ home: cfgHome }).rows, job: spec.job, workflowKey: workflowKey(spec), runid }); } catch { /* no earlier record is the drafting words */ } }
      const read = readPlaceRules(placeFacts.map((fact) => ({ fact, text: frozen.ok ? (frozen.texts[fact.source] ?? null) : null, was: /** @type {Record<string, string>} */ (earlier)[fact.key] ?? valueInWords(fact.place, fact.phrase) })));
      if (!read.proceed) {
        const words = stopWords(read.rows);
        err(`${SELECTOR}: ${words}`);
        settleRefused(words);
        throw new ExitSignal(2);
      }
      placeValues = read.values;
      placeRead = { workflowKey: workflowKey(spec), rows: read.rows.map(({ name: _n, ...r }) => r) };
    }
  }

  const git = (/** @type {string[]} */ a) => execFileSync('git', ['-C', wd, ...a], { encoding: 'utf8' }).trim();
  if (dead) {
    // A RESUME is the OPPOSITE case from a cold launch: the halted run's edits are work
    // this budget already paid for, and resetting them would throw away exactly what
    // resume exists to keep. A dirty tree is what a resume expects to find. Only a MOVED
    // HEAD stops it — nothing in a run commits, so that means a human did, and the
    // reconstruction's premise (this tree is where the run left it) no longer holds.
    // The `.litectx` store is kept for the same reason: it is paid indexing, and the
    // COLD-MEANS-COLD reset below is about a fresh baseline, which this is not.
    const gate = resumeTreeGate({ head: git(['rev-parse', 'HEAD']), seed: SEED, dirty: git(['status', '--porcelain']) });
    if (!gate.ok) {
      err(`PATIENT REFUSED — ${gate.detail}`);
      err('This is a decision for you, not the harness: reset and start fresh, or put HEAD back where the halted run left it and resume again.');
      throw new ExitSignal(2);
    }
    out(`patient   ${gate.detail ?? 'clean — the halted run left no uncommitted work'} (store kept: it is indexing this run already paid for)`);
    // piece 12 (item 12): a PR job resumes WITHOUT fetching; the work branch must still hold the PR's code, or it is the existing "gone branch" stop
    const prHead = ((m) => (m.stop === null && m.present ? m.manifest?.prHead : undefined))(await readSourceManifest(into));
    if (typeof prHead === 'string' && !(await prHeadIsAncestor(wd, prHead))) {
      err(`PATIENT REFUSED — the pull request's code (${prHead.slice(0, 12)}) is no longer in this run's branch, so it cannot be resumed.`);
      err('This is a decision for you, not the harness: start the pull request again.');
      throw new ExitSignal(2);
    }
  } else {
    // the patient starts at the seed, every time — a run that inherits the previous
    // run's edits is measuring the wrong thing. COLD MEANS COLD (P design record): the
    // isolate verbs (stash/remember) persist in .litectx across runs, so an uncleaned
    // store would leak run N's memory into run N+1's "cold" baseline and quietly poison
    // every contrast (the reuse rung's OFF arm above all). The store is a derived,
    // self-healing cache by litectx's own contract; the re-index it costs is ~65s under
    // yield. When the reuse rung lands, KEEPING the store becomes an explicit
    // ledger-attributed choice — never a leak.
    //
    // The mechanism lives in `src/u-patient.js` so a battery driver rehearsing a
    // cold row runs THIS reset rather than a second spelling of it.
    const cold = coldReset(wd, SEED);
    out(`patient reset — clean at ${cold.head}, store ${cold.storeRemoved ? 'removed (cold)' : 'was already absent (cold)'}`);
    // F186 — AFTER coldReset and BEFORE this run's own Gate ever opens (which
    // writes to this same path), any gate-audit.jsonl still sitting in the
    // tree is provably not this run's (see moveStaleGateAudit's own doc) —
    // move it aside now, so the end-of-run rename below (`gate-audit.jsonl`
    // -> `u-<runid>-gate-audit.jsonl`) only ever carries THIS run's rows. Not
    // called on the RESUME (`dead`) branch above — a halted run's own gate
    // audit already in the tree it resumes into is that SAME run's prior leg.
    const preFile = moveStaleGateAudit(wd, spineDir, runid);
    if (preFile) out(`gate audit — a stale file was already sitting in the patient tree (not this run's); moved aside to ${preFile}`);
  }
  // Part 2: a review's per-file diffs (`output/review-diff/`) are written by CODE after the cold reset (which cleans untracked files), before any token: a fresh run, a rerun and a resume all stand on the manifest's recorded ends
  {
    const rec = await recordedRange(into);
    if (rec !== null) {
      const wrote = await writeRangeDiffs({ repo: rec.repo, worktree: wd, a: rec.range.a, b: rec.range.b });
      if (!wrote.ok) {
        err(`${SELECTOR}: ${wrote.error}`);
        if (!dead) settleRefused(wrote.error);
        throw new ExitSignal(2);
      }
      out(`range review - ${wrote.files.length} changed file(s), one diff each in output/review-diff/`);
    }
  }

  const approvals = [{ specHash, signer: ctx.bundle ? 'bundle' : (env.USER ?? 'human'), ts: new Date().toISOString() }];
  // spec.baseUrl (PRD item 28, ruling (d), 2026-09-09: admitted in v1) — an
  // OpenAI-compatible gateway/endpoint. Undefined for anthropic-api jobs and
  // for an openai-api job that names none (bare-agent's OpenAIProvider then
  // defaults to api.openai.com/v1 on its own).
  // (`baseUrl` — the worker row's Base URL — was resolved above with the Settings line)
  // TEST SEAM — same shape as the bundle door (src/bundlerun.js): a caller that supplies
  // `deps.provider` skips the real-key check above entirely and this
  // construction never runs (a scripted provider IS the run).
  let provider = deps.provider;
  let providerFor = deps.providerFor;
  if (!provider) {
    const legacyMaxTokens = W && W.ok ? W.row.legacyMaxTokens : false;
    provider = makeProvider(spec.provider, { apiKey: /** @type {string} */ (workerApiKey), model: MODEL, baseUrl, legacyMaxTokens });
    // P: the per-step model factory. The ONLY tier a plan may name is the schema token `sonnet` (STEP_MODELS, src/plan.js — a
    // documented schema token, not a model id); it means THIS job's worker model, so every step's provider is the one above.
    providerFor = () => provider;
  }

  const started = Date.now();
  out(`\n== U run ${runid} ==  $${spec.budgetUsd} · ${WALL_LABEL} · ${MODEL_LABEL}`);
  // the arm is named on the run's own stdout: a battery row whose arm is only in the
  // driver's plan is a row nobody can audit from its own log.
  out(`   ${READ_SHIM_LABEL}`);
  out(`   ${SCOUT_LABEL}`);
  // hamr's ruling 2026-09-28 — advertised = enforced: the banner states the
  // SIGNED cap above unconditionally (it never changes, same spec hash), and
  // this line states the drafting fold whenever there is one, so the number
  // this run actually enforces (Cap $ − drafting spent) is never a second,
  // silent figure a reader has to compute themselves.
  if (DRAFT_SPENT_USD > 0) {
    out(`   drafting spent $${DRAFT_SPENT_USD.toFixed(4)} — this run's own enforced cap is $${(spec.budgetUsd - DRAFT_SPENT_USD).toFixed(4)} of the signed $${spec.budgetUsd}`);
  }

  // F67 — the OUTSIDE watchdog, started before the run and sharing nothing with it.
  // Every guard bareloop had lived inside this process, and ms3197n8/ms3jh76q proved
  // that is exactly where they cannot help: 274min and 81.5min of total silence, the
  // in-process fuse never running because whatever froze the run froze its timers
  // too. This one is a separate process holding one file's mtime and a pid.
  // `unref()` so it can never keep a finished run alive.
  // The STALE window is sized above the worst LEGAL spine silence, which is the
  // CLOSE, not the worker: runStages emits nothing between stages (the close
  // runner is async since the F68 fix, but its spine silence is unchanged), so a
  // legal close can be
  // silent for up to closeTimeoutMs × stages. The default 600s window against a
  // 900s-per-stage cap would kill a live verdict mid-close — the exact damage the
  // wall grace exists to prevent, on the trigger the grace never covered.
  // The WALL's grace is the SAME arithmetic, and it must be passed: the watchdog's
  // own default is one stage (900s), so a 4-stage close left on the default put the
  // outside deadline at wall+15min while a legal close can still be mid-verdict at
  // wall+60min — the guard could destroy a live verdict. This is the one number that
  // keeps the outside deadline equal to the deadline the run's own clock enforces
  // (src/clock.js: maxWallMs + closeStages × closeTimeoutMs).
  // THE COUNT COMES FROM `closeStagesOf`, the runner's own derivation (src/plan.js),
  // because the guard and the thing it guards must read the SAME number. Reading
  // `spec.close` alone counted an AUTHORED close (`closeDecl`) as one stage — a
  // six-stage declaration would have armed both windows at a sixth of the silence a
  // legal close may take, and the outside guard would SIGKILL a live verdict
  // mid-close. That is F70's shape exactly: the instrument built to guard a failure
  // mode carrying that failure mode. A legacy object-form close (the locked verdict
  // classes, job.js) is still ONE stage — `stageClose` wraps it — and the floor
  // below is live rather than decorative: this spec is read raw off disk and is not
  // validateJob'd until runJob, so `closeStagesOf` can return null (a spec naming no
  // close at all) or an empty list, and a 0 or NaN here would disarm both windows
  // silently.
  const closeStages = closeStagesOf(spec)?.length || 1;
  // PRD item 27/M3 — the watchdog needs the REAL per-stage ceiling before it can
  // size its own windows, and this run's own clock/close calls need the exact
  // same number, so it is resolved ONCE, here, through the same function
  // `src/planrun.js` uses in-run (`resolveCloseTimeoutMs`), before the watchdog
  // spawn or the run itself sees a single provider token. `emit` is created
  // here (not inline at the `runJob` call below) so this pre-run reading lands
  // on the run's own spine in the SAME seq order everything else does, rather
  // than a second, disconnected spine writer.
  // P5-R: a RESUME continues the halted run's own file. `seq` is monotonic per SPINE, so the emitter starts
  // from the highest `seq` already in it; a kill can have left a torn line with no trailing newline, so ONE
  // `\n` is written first and the torn bytes stay exactly as they are, alone on their own line (the spine is
  // append-only forever: nothing here edits or truncates an existing byte).
  let startSeq = 0;
  if (resuming) {
    for (const e of deadAllEvents) if (typeof e?.seq === 'number' && Number.isFinite(e.seq) && e.seq > startSeq) startSeq = e.seq;
    const fd = openSync(spineFile, 'r');
    try {
      const size = fstatSync(fd).size;
      if (size > 0) {
        const last = Buffer.alloc(1);
        readSync(fd, last, 0, 1, size - 1);
        if (last[0] !== 0x0a) appendFileSync(spineFile, '\n');
      }
    } finally { closeSync(fd); }
  }
  const emit = makeSpine(spineFile, { startSeq });
  // …and the leg's FIRST record is its marker, written BEFORE the outside watchdog is spawned: the watchdog
  // judges a run dead by its spine file going quiet, and a file untouched since the last leg would read as stale.
  if (resuming) {
    emit(LEG_RESUME, { leg: LEG, after: deadAfter, at: new Date().toISOString() });
    legBegun = true;
  }

  // PRD item 33/M2, call site 3(a) — a source-door manifest, when this patient
  // was PREPARED through `prepareSource` (`scripts/prep-source.mjs`), sits
  // beside its tree at `<into>/source.json`; `wd` IS `<into>/tree`, so its own
  // parent is `<into>`. A patient the JOBS table above points at directly
  // (every row today) never went through the front door and carries no
  // manifest — that absence IS "repo jobs untouched", never an invented
  // destination for a job that declared none. A manifest that EXISTS but
  // cannot be read or parsed is a named $0 stop, never a silent skip.
  const sourceManifest = await readSourceManifest(into);
  if (sourceManifest.stop !== null) {
    emit('destination-refused', { code: sourceManifest.code, detail: sourceManifest.stop });
    emit('run-end', { outcome: 'escalated' });
    err(`SOURCE-MANIFEST-RED — ${sourceManifest.stop}. See ${spineFile}`);
    releaseClaimedRow(); // a $0 refusal after the spine exists: no ghost row, no "at least" month
    throw new ExitSignal(1);
  }
  /** the front door's per-run instance, or null when there is none (no
   * manifest, or a manifest that never declared a destination) — read ONCE,
   * here, and reused at the copy-out call site below rather than re-read. */
  const frontDoor = frontDoorFromManifest(sourceManifest);
  if (frontDoor) {
    // BEFORE ANY TOKEN (hamr's ruling, PRD item 33): a job that cannot land its
    // output should never buy a worker turn first. `into: dirname(wd)` — review
    // finding #3 — NOT `wd`: `wd` IS `<into>/tree`, so proving containment
    // against `wd` alone let a destination at `<into>/profile.md` (inside the
    // run's own scratch area, outside the frozen tree, but still bareloop's
    // own scratch plumbing no destination should land in) slip through clean.
    const dp = await proveDestination(frontDoor.destination, { into });
    if (dp.stop !== null) {
      emit('destination-refused', { code: dp.code, detail: dp.stop });
      emit('run-end', { outcome: 'escalated' });
      err(`DESTINATION-RED — ${dp.stop}. See ${spineFile}`);
      releaseClaimedRow(); // a $0 refusal after the spine exists: no ghost row, no "at least" month
      throw new ExitSignal(1);
    }
  }

  const closeTimingResolved = await resolveCloseTimeoutMs({ job: spec, stages: closeStagesOf(spec) ?? [], cwd: wd, redact: redactSecrets });
  if (closeTimingResolved.timedOut) {
    // Same invariant as the door's own timing check above: `resolveCloseTimeoutMs`
    // only omits `timing` on the signed-override path, which is never `timedOut`.
    if (closeTimingResolved.timing === null) throw new Error('unreachable: resolveCloseTimeoutMs sets timing whenever timedOut is true');
    const names = closeTimingResolved.timing.perStage.filter((s) => s.timedOut).map((s) => s.name).join(', ');
    emit('close-timing', { perStage: closeTimingResolved.timing.perStage, slowestMs: closeTimingResolved.timing.slowestMs, slowestName: closeTimingResolved.timing.slowestName, ceilingMs: null, source: 'estimated' });
    emit('escalation', {
      category: 'close-timing-red', decisionReady: true,
      decision: `A close stage did not finish its timing test within the time allowed, so the close cannot be given a time limit on this machine. Nothing was run and nothing was spent. Stage(s): ${names}`,
      options: ['investigate why the stage hangs (infra/network/resource issue)', 'sign an explicit closeTimeoutMs override once the real duration is known', 'abandon the task'],
    });
    emit('run-end', { outcome: 'escalated' });
    err(`CLOSE-TIMING-RED — stage(s) never finished the timing preflight: ${names}. See ${spineFile}`);
    releaseClaimedRow(); // a $0 refusal after the spine exists: no ghost row, no "at least" month
    throw new ExitSignal(1);
  }
  const RESOLVED_CLOSE_TIMEOUT_MS = /** @type {number} */ (closeTimingResolved.closeTimeoutMs);
  // F133 (run mtqwmb9l) — this reading is used ONLY to size the outside
  // watchdog below (`worstCloseSilenceMs`); it is NEVER announced (no
  // `emit('close-timing', …)`, no banner print) and NEVER passed into `runJob`
  // (see the F133 comment at that call site). The pre-fix shape printed AND
  // emitted this exact reading here, then fed it into `runJob` as a bare
  // `closeTimeoutMs`, which printed/emitted it a SECOND time under the wrong
  // word ("explicit runner override") — two banner lines for one number, the
  // second one lying about its own source. `runJob` now runs its own timing
  // pass (autoset, or the spec's own signed field) and is the ONE place that
  // announces the ceiling for this run — a small, deliberate, $0 re-measure
  // (never two AI-worker rounds, only close scripts) traded for one honest,
  // correctly-labelled line instead of two.
  const worstCloseSilenceMs = RESOLVED_CLOSE_TIMEOUT_MS * closeStages;
  // `fileURLToPath`, not `.pathname`: a URL keeps its path percent-ENCODED, so a repo
  // checked out under a directory with a space (or any of `#?%`) hands spawn a path
  // containing `%20` that does not exist, and the guard dies at startup on the one run
  // it was meant to protect. Same spelling the sibling scripts use.
  const watchdog = spawn(process.execPath, [
    // src/u-watchdog.mjs ships in the package (F205: it used to live in scripts/,
    // which the tarball omits, so an installed run spawned a guard that died at startup).
    fileURLToPath(new URL('./u-watchdog.mjs', import.meta.url)),
    '--spine', spineFile,
    '--pid', String(process.pid),
    '--stale-ms', String(worstCloseSilenceMs + 600_000),
    // omitted entirely on an unbounded spec (see WALL_MS above): the watchdog's own
    // startup line then says "no wall", so the choice is loud on BOTH sides of the
    // process boundary and the STALE trigger — which needs no wall — stays armed.
    // On a RESUME this is the REMAINDER, not the signed total: the run's own clock
    // starts at `priorWallMs`, so arming the outside guard for the whole wall again
    // would put the two deadlines minutes apart and leave the guard unable to fire in
    // time on exactly the run it is watching (F70's shape).
    ...(RESUME_WALL_MS === null ? [] : ['--wall-ms', String(RESUME_WALL_MS)]),
    '--grace-ms', String(worstCloseSilenceMs),
    // this leg's own note file (leg 1 keeps the name every run has always had)
    '--report', watchdogNotePath(spineFile, LEG),
  ], { stdio: ['ignore', 'ignore', 'inherit'] });
  // A spawn failure arrives as an EVENT, and an unhandled 'error' on a ChildProcess is
  // an uncaught exception — i.e. a guard that could not start would END the paid run it
  // exists to protect, at second zero. The run must continue UNGUARDED and say so:
  // losing the outside guard is a degraded run (the in-process fuses and the money cap
  // still bound it), losing the run is a wasted budget. Loud, because a reader must
  // never later mistake a missing watchdog marker for "the guard was watching and never
  // fired".
  watchdog.on('error', (e) => {
    err(`\nWATCHDOG FAILED TO START (${e.message}) — this run is UNGUARDED from outside: a frozen event loop will NOT be reaped (F67). The run continues under its own fuses, wall clock and money cap.`);
  });
  watchdog.unref();

  // WHERE-was-the-freeze sampler. ms3jh76q froze its event loop for 81.5min and the
  // spine could not say where — a frozen loop emits nothing, by construction. This
  // timer is delayed exactly as long as any block; when it finally fires it records
  // how late it ran, which brackets the freeze in time. Diagnostic sidecar only:
  // nothing in the run reads it, and it decides nothing (the arbiter is untouched).
  // Coverage split with the watchdog: blocks that END show up here; a block long
  // enough for the watchdog's stale kill dies mid-freeze and is localized by the
  // marker + the last spine event instead. Both windows are covered, by different
  // instruments.
  const LAG_POLL_MS = 1_000;
  const LAG_RECORD_MS = 3_000; // healthy gaps measured in ms; litectx's sync index blocked ~18s
  const lagFile = `${spineFile}.lag.jsonl`;
  let lagDue = Date.now() + LAG_POLL_MS;
  const lagTimer = setInterval(() => {
    const now = Date.now();
    const blockedMs = now - lagDue;
    if (blockedMs >= LAG_RECORD_MS) {
      const rec = { blockedMs, from: new Date(now - blockedMs).toISOString(), until: new Date(now).toISOString() };
      try { appendFileSync(lagFile, `${JSON.stringify(rec)}\n`); } catch { /* best-effort — a diagnostic must never kill the run */ }
    }
    lagDue = now + LAG_POLL_MS;
  }, LAG_POLL_MS);

  // P5 item 5 — the STOP request file (`<spine>.stop`, src/legs.js). A request belongs to ONE leg: one left on
  // disk by an earlier leg (a click that raced that leg's end) is cleared HERE, before this leg's first step, so
  // a resume is never stopped at once by a request it did not receive. The engine also consumes the file when it
  // honours it, and the `finally` below clears whatever is left when the leg ends.
  const stopFile = stopFilePath(spineFile);
  try { rmSync(stopFile, { force: true }); } catch { /* best-effort — a stop surface must never kill the run */ }
  // Cross-run learnings (src/learn.js): the PLANNER's block, made once from the ledger as it stood — empty when the one setting
  // (`learningHints` in config.json) is off. A record read, never a verdict: a failure here is no hints, never a failed run.
  /** @type {{text: string, ids: string[]}|null} */
  let learnHints = null;
  if (cfgOn) {
    // an unreadable ledger hands nothing but is never silent: the reason rides a `learnings` spine record (hintsError) the Audit prints
    const handed = handedHints({ home: cfgHome, spec, workflowKey: workflowKey(spec) });
    learnHints = handed.hints;
    if (handed.error !== null) emit('learnings', { phase: 'draft', hintsError: handed.error });
  }
  let outcome;
  try {
    outcome = await runJob(spec, {
      stopFile,
      // the run's ONE state file (src/carrystore.js): beside source.json where the job has a prepared copy (drafting wrote its check results there), else beside the spine
      stateFile: runStateFile(ctx.bundle || ctx.into === undefined ? spineDir : into),
      ...(placeValues === null ? {} : { placeValues }),
      ...(placeRead === null ? {} : { placeRead }),
      ...(ticketRecord === null ? {} : { ticketRecord }),
      ...(ticketUnsure === null ? {} : { ticketUnsure }),
      ...(prRecord === null ? {} : { prRecord }),
      ...(learnHints === null ? {} : { learnHints }),
      // PRD item 27/M3 — the SAME `emit` the pre-run close-timing reading above
      // used (never a second `makeSpine(spineFile)` here: two independent
      // emitters against one file would both start their seq counter at 0 and
      // collide the moment either one had already written a record).
      approvals, workdir: wd, provider, providerFor,
      // the customer's own price per key row (USD per 1K), or null = the built-in guess as before
      rates: workerPrice?.rates ?? null, emit,
      // F133 (run mtqwmb9l) — `closeTimeoutMs` is deliberately NOT passed here.
      // `RESOLVED_CLOSE_TIMEOUT_MS` above exists only to size the outside
      // watchdog before it spawns; feeding it back into `runJob` used to make
      // this call print a SECOND, mislabelled "explicit runner override" line
      // on top of run-u's own already-printed banner (removed above, same
      // reason). `runJob` resolves (autoset, or the spec's own signed field)
      // and announces the ceiling itself now — the ONE banner/spine record
      // for this run.
      shellCapUsd: spec.budgetUsd, capRuns: CAP_RUNS, strikeLimit: STRIKE_LIMIT,
      closeDir,
      readShim: READ_SHIM,
      scout: SCOUT,
      draftSpentUsd: DRAFT_SPENT_USD,
      draftSpendComplete: !DRAFT_SPEND_INCOMPLETE,
      // RESUME: the money and the wall the halted run already burned are FOLDED IN (so
      // the signed ceiling cannot widen by being re-invoked), and the checkpoint it
      // reached is handed over so the plan is reloaded rather than re-drafted and the
      // finished steps are skipped rather than re-paid.
      ...(dead ? {
        priorSpentUsd: dead.restart.priorSpentUsd,
        // and whether that fold was EXACT — a floor stays a floor across the resume (F6)
        priorSpendComplete: dead.restart.priorSpendComplete,
        priorWallMs: dead.restart.priorWallMs,
        ...(dead.restart.seed ? { resumeSeed: dead.restart.seed } : {}),
        // and the dead leg's own close GRADES, so this leg's halt readouts judge the
        // whole chain rather than the leg. A leg that re-grades an unchanged tree is
        // flat on its own evidence; the RUN — which is what the top-up decision is
        // about — may have been converging when the allowance ran out.
        ...(dead.restart.grades?.length ? { resumeGrades: dead.restart.grades } : {}),
        // and the REPLAN ledger the chain has spent. The line above feeds a readout; this
        // one feeds a BOUND — `replanned`/`varianceGrantUsed` are locals in `runPlan`, so
        // an unforwarded ledger hands this leg a fresh allowance of one PRD v1.12 makes the
        // RUN's, once per kill. It rides onto this leg's `job-start` as `priorReplans` too,
        // which is what lets a resume OF a resume fold once instead of restarting the
        // ceiling at whichever window it happens to read.
        ...(dead.restart.replans > 0
          ? { resumeReplans: { count: dead.restart.replans, grantUsed: dead.restart.replanGrantUsed } }
          : {}),
        // and WHERE the dead leg's work is sitting (PRD v1.57 §3). The branch name is
        // derived from the SIGNED spec, so it is identical on every leg: without this the
        // restart collides with its own predecessor's branch and the collision walk hands
        // it a fresh `-2` standing beside the work it came back to continue.
        ...(dead.restart.branch ? { resumeBranch: dead.restart.branch } : {}),
      } : {}),
      // N4 — the SIGNER's answer, normalised at the library's own seam above and
      // carried in on the leg that resumes the pause. It is spent ONCE, on this leg's
      // close readings: `accept` greens the human stage after the mechanical stages
      // re-run on the tree as it stands (OPEN-3), `rerun` reds it with these words as
      // the gap, and `pause` never gets this far (it is answered above, launching nothing).
      // Absent on every ordinary run — refused-but-unwired would pause forever.
      // …and NOT on the review-door path (module 8), where the same `--decide rerun`
      // means something else entirely: a `humanRuling` answers a close's human STAGE
      // and is refused for a close that has none, which is every green-class job. The
      // door's rerun travels as `doorRerun` below instead. One flag, two questions —
      // the runner picks by which run is being answered, never by the flag's spelling.
      ...(RULING === null || DOOR !== null ? {} : { humanRuling: RULING }),
      // F102 — and the answer the CHECKPOINT holds, when the leg before this one died
      // holding it. Same seam, same semantics, one difference the spine records: the
      // decision came from a record rather than from a person on this invocation. The
      // two are never both set (the resolver refused above), so this can never be a
      // silent override of words somebody just typed.
      ...(HELD === null ? {} : { heldRuling: HELD }),
      // MODULE 8 — does this run END at a review door? Soft-green opens one unasked
      // (the library's class default); `--review-door` is the green-class opt-in; and a
      // leg that IS a rerun taken at a door opens the next one by construction — the
      // person is working through the door, and a rerun that ended silently would be
      // the one leg in the chain they could not answer.
      ...(REVIEW_DOOR_ON || DOOR_RERUN ? { reviewDoor: true } : {}),
      // …and the signer's words, when this leg is that rerun. The money the answered
      // run spent folds in (the signed budget is the chain's ceiling); the WALL does
      // not (F103 — a rerun that inherits a dead leg's clock is structurally doomed).
      ...(DOOR_RERUN === null ? {} : {
        doorRerun: DOOR_RERUN,
        priorSpentUsd: doorPrior?.spentUsd ?? 0,
        priorSpendComplete: doorPrior?.spendComplete !== false,
      }),
    });
  } finally {
    // the guard outlives the run only by accident, never by design
    try { watchdog.kill('SIGKILL'); } catch { /* already gone */ }
    clearInterval(lagTimer);
    try { rmSync(stopFile, { force: true }); } catch { /* best-effort */ }
  }
  const legMs = Date.now() - started;

  // ── the read. Facts only: what happened, what it cost, and whether the record is
  // honest. No classification into pass/fail buckets — one run classifies nothing.
  const raw = readFileSync(spineFile, 'utf8');
  // tolerant: a torn/garbled line is skipped, not a crash (the shipped bundle-run fix, now the one engine read)
  const allEvents = parseJsonl(spineFile).records;
  // P5-R: the readout below is about THIS leg — its own rounds, its own halts, its own terminal. A resumed run's
  // earlier legs are on the same file, and reading them here would count their rounds, tokens and halts again
  // (the run's chain-wide figures are the folded ones the lines below already print).
  const events = legsOf(allEvents).at(-1)?.records ?? allEvents;
  const je = events.findLast((e) => e.type === 'job-end');
  // The claim's WRITE-BACK (hamr 2026-09-30): when the run ends it settles its own claim on the monthly
  // limit — its final spend, attributed to itself. Best-effort: a run that dies before here is settled
  // (`process gone`) by the next run that reads the list (file order: a claim yields only to the rows above it).
  if (je) {
    try {
      const fin = legSpend(events);
      appendRunEvent({ runid, type: 'settled', by: runid, spentUsd: fin.usd, spendComplete: fin.complete, at: new Date().toISOString(), ...(LEG > 1 ? { leg: LEG } : {}) }, { home: cfgHome });
    } catch (/** @type {any} */ e) { err(`WARNING: could not settle this run's claim in ~/.config/bareloop/runs.jsonl (${e.message}) — the next run settles it once this process is gone.`); }
  }
  // The run-end tally of cross-run learnings ($0, code only, no model): the whole spine (all legs) and the gate audit become cards
  // folded into the ONE ledger (a rubric job's count at run end too). Its own try/catch, like the settle above: a
  // record, never a verdict — a failure prints one WARNING line and can never change the outcome, the exit code or the spend.
  // `execute` is shared by the panel, the CLI and the bundle runner, so this is the ONE call site. It runs with the hints setting
  // on or off (OFF only means the planner is handed nothing). With no config home (a test with an injected env) it writes nothing.
  if (je && cfgOn) {
    try {
      const filedAudit = ctx.bundle ? join(spineDir, 'gate-audit.jsonl') : join(spineDir, `u-${runid}-gate-audit.jsonl`);
      learnAtRunEnd({
        home: cfgHome, runid, events: allEvents, auditFiles: [filedAudit, join(wd, 'gate-audit.jsonl')], spec, specHash, workflowKey: workflowKey(spec), workdir: wd,
        trust: quarantinesCredit(spec.verdictType) ? 'rubric' : 'deterministic',
      });
    } catch (/** @type {any} */ e) { err(`WARNING: could not record this run's lessons in the learnings ledger (${redactSecrets(String(e?.message ?? e)).split('\n')[0]}) — the run itself is unaffected.`); }
  }
  // the ONE spelling of the text-side scan (src/validate.js) — a hand-rolled copy
  // here would be the ninth, and one that misses a shape leaks on the very output
  // it guards. Only the COUNT is ever read out; the matches themselves stay here.
  const leaks = scanSecrets(raw);
  // the ACCEPTED plan (a replan emits its own) — plan-validate carries verdicts, not the plan
  const plan = events.findLast((e) => e.type === 'plan-accepted')?.plan ?? null;

  const auditSrc = join(wd, 'gate-audit.jsonl');
  let auditFile = null;
  // THIS leg's own audit rows — the readout's `writes` and BEHAVIOUR lines are about this leg, read from the
  // leg's own tree file before it is filed
  /** @type {any[]} */
  let audit = [];
  if (existsSync(auditSrc)) {
    const legAuditText = readFileSync(auditSrc, 'utf8');
    audit = legAuditText.trimEnd().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    auditFile = ctx.bundle ? join(spineDir, 'gate-audit.jsonl') : join(spineDir, `u-${runid}-gate-audit.jsonl`);
    // P5-R: a resumed leg ADDS to the run's one audit file (a rename would overwrite the earlier legs' rows)
    if (LEG > 1 && existsSync(auditFile)) {
      const prior = readFileSync(auditFile, 'utf8');
      appendFileSync(auditFile, `${prior.length > 0 && !prior.endsWith('\n') ? '\n' : ''}${legAuditText}`);
      unlinkSync(auditSrc);
    } else moveFile(auditSrc, auditFile);
    // REPORT-ONLY (F399): the gate's record for this leg exists, and how many writes it denied; the Audit's fence row reads it back through src/runread.js (no verdict reads it)
    emit('fence', { held: true, blocked: writesBlocked(audit) });
  }
  // ── P6 item 1: a repo job on a WORKTREE in the person's own repo. GREEN: the run's work is committed on its work
  // branch and the worktree folder removed (an already-green is a green: a cold one has nothing to commit, a resumed one may hold uncommitted work) — the branch stays, and the merge stays the person's. Anything else
  // (stopped, capped, died, red): the folder stays so Resume works, and the Ended block names it. A green that opened a
  // review door is committed too (the branch always holds the work) but keeps its folder: an accept at the door re-runs
  // the mechanical stages against that tree.
  // It runs HERE, right after the gate-audit move, so a later readout step that throws can never skip the commit.
  const doorHere = events.findLast((e) => e.type === 'review-door') ?? null;
  /** @type {string | null} */
  let worktreeLine = null;
  const wtManifest = sourceManifest.present ? sourceManifest.manifest : null;
  const wtDestination = manifestDestination(wtManifest);
  // the ONE delivery step has a row per source (src/sourcedefaults.js): a repo source writes ONLY its report at Destination INSIDE the worktree, before the final commit below, so the run's one commit carries it (and leaves the worker's scratch `output/` out).
  // A refused delivery is reported beside the green it could not deliver and never changes `outcome`.
  const delivery = defaultsOf(sourceOf(spec.closeDecl));
  /** the ONE markdown report's `run-N`: the panel's own number (`runNumbers`, the one owner) read from the run list this run's row was appended to at its start; a run list that cannot be read leaves the number off the title @returns {number|null} */
  const runNoOfThisRun = () => {
    /** @type {number|null} */
    let n = null;
    for (const home of [deps.runlistHome, cfgHome]) { try { n = n ?? runNumbers(readRunList({ home }).rows).get(runid) ?? null; } catch { /* no number: the title is the job name alone */ } }
    return n;
  };
  if (isReusableGreen(outcome) && delivery.reportInRepo && typeof wtManifest?.worktree === 'string' && wtDestination !== null) {
    // ONE RULE: bareloop never writes into the judged tree after the close. With a review door open the report is STAGED under output/ (inside the fence the close judged) and lands at Destination only at an honoured Accept (below); with no door there is no Accept to wait for, so it lands now, as before.
    const staging = doorHere !== null;
    const co = await copyOut({ tree: wd, destination: wtDestination, inRepo: true, stage: staging, report: { name: spec.job, render: deliveredReporter({ closeDecl: spec.closeDecl, jobLines: spec.jobLines, job: spec.job, runNo: runNoOfThisRun() }) } });
    if (co.stop === null) {
      for (const f of co.files) {
        if (staging) {
          emit('report-staged', { path: f.path, declared: wtDestination, bytes: f.bytes, sha256: f.sha256 });
          out(`\nREPORT  ready for your Accept - ${f.path} (${f.bytes}B, sha256 ${f.sha256.slice(0, 12)}...); it lands in ${wtDestination} when you Accept`);
          continue;
        }
        emit('destination-written', { path: f.path, declared: wtDestination, bytes: f.bytes, sha256: f.sha256 });
        out(`\nDESTINATION  written in the repo - ${f.path} (${f.bytes}B, sha256 ${f.sha256.slice(0, 12)}...)`);
      }
    } else {
      emit('destination-refused', { code: co.code, detail: co.stop });
      out(`\nDESTINATION  NOT written - ${co.code}: ${co.stop}`);
    }
  }
  if (typeof wtManifest?.worktree === 'string' && typeof wtManifest?.repo === 'string') {
    if (isReusableGreen(outcome)) {
      const wb = events.findLast((e) => e.type === 'work-branch' && typeof e.branch === 'string') ?? null;
      try {
        // the branch ALWAYS holds a green's work (the panel tells the person to merge it); only the FOLDER waits on a door
        const fin = commitWork(wd, `bareloop: ${spec.job} (run ${runid})`, { exclude: delivery.commitExclude });
        // an already-green COLD run never made a work branch (the close passed before any work): nothing to name
        const done = fin.committed ? `final commit ${fin.sha}` : (wb ? 'nothing left to commit' : 'nothing was changed (the close already passed)');
        const onBranch = wb?.branch ?? 'the work branch';
        // REPORT-ONLY (F399): the final commit as it happened, written once the folder's fate is known; the Result tab's work box reads it back through src/runread.js (no verdict reads it)
        const committedRec = { branch: wb?.branch ?? null, commit: fin.committed ? fin.sha : null };
        if (doorHere) {
          worktreeLine = `\nWORKTREE  ${done}${wb || fin.committed ? ` on ${onBranch}` : ''}; the worktree folder is KEPT for the review door — ${wd}`;
          emit('work-committed', { ...committedRec, folderKept: true });
        } else {
          const gone = removeWorktree(wtManifest.repo, wd);
          // piece 12 item 3: the PR's private ref goes with the worktree (the branch holds the code now)
          if (gone && Number.isSafeInteger(wtManifest.prNumber)) removePrRef(wtManifest.repo, wtManifest.prNumber);
          worktreeLine = `\nWORKTREE  ${done}${wb || fin.committed ? ` on ${onBranch}` : ''}; ${gone ? 'the worktree folder is removed' : `the worktree folder could not be removed — ${wd}`}`;
          emit('work-committed', { ...committedRec, folderKept: !gone });
        }
      } catch (e) {
        emit('work-committed', { branch: wb?.branch ?? null, commit: null, folderKept: true });
        worktreeLine = `\nWORKTREE  the final commit failed, so the folder is KEPT: ${wd} (${redactSecrets(String(/** @type {Error} */ (e).message).split('\n')[0])})`;
      }
    }
  }
  const writes = audit.filter((e) => e.decision === 'allow' && (e.action?.type === 'write' || e.action?.type === 'edit'));

  out(`\noutcome   ${outcome}`);
  // hamr's ruling 2026-09-28 — the drafting share (this leg's own job-start
  // record) rides beside the run's own spend via the ONE shared formatter,
  // so this line never disagrees with the panel's Run tab/Runs list about
  // what "$X of $Y" means for a job that drafted through the panel/author.
  const jobStartRec = events.find((e) => e.type === 'job-start');
  const legDraftSpentUsd = typeof jobStartRec?.draftSpentUsd === 'number' && jobStartRec.draftSpentUsd > 0 ? jobStartRec.draftSpentUsd : null;
  const legDraftSpendComplete = legDraftSpentUsd === null ? null : jobStartRec.draftSpendComplete !== false;
  const spendCore = je?.spentUsd == null ? 'UNKNOWN' : `${je.spendComplete === false ? '≥' : ''}$${je.spentUsd.toFixed(4)}`;
  out(`spent     ${moneyWithDraft(spendCore, legDraftSpentUsd, spec.budgetUsd, legDraftSpendComplete, je?.spentUsd ?? null)}`);
  // FOLDED, exactly like the money line above it: on a resume the cap governs both legs
  // together, and a leg-only wall next to a folded spend is two framings on one cap with
  // no label to tell them apart (F83). The leg stays on the line beside it.
  out(`wall      ${wallLine({ legMs, priorWallMs: dead ? dead.restart.priorWallMs : 0, wallLabel: WALL_LABEL })}`);
  const legRounds = events.filter((e) => e.type === 'worker-round' && e.kind === 'turn').length;
  out(`rounds    ${legRounds}`);
  // THIS LEG's own tokens, off THIS LEG's own spine — same scope as `rounds` above it,
  // never the folded chain (see `tokensLine`'s doc for why worker-result is excluded).
  out(`tokens    ${tokensLine({ events })}`);
  if (workerPrice) out(`price     ${priceReadout(workerPrice)}`);
  out(`writes    ${writes.length} allowed (${new Set(writes.map((e) => e.action?.path)).size} distinct files)`);
  out(`plan      ${plan ? `${plan.steps?.length ?? '?'} ${plan.steps?.length === 1 ? 'step' : 'steps'}` : 'none validated'}`);
  out(`checks    ${events.filter((e) => e.type === 'check-run').length} runs · menu [${events.find((e) => e.type === 'check-menu')?.offered?.join(', ') ?? '-'}]`);
  // the close as JUDGED FIRST, then whether the fix loop had to run. Printing only
  // the last outer-close reads as "close red" next to "outcome green" — the record
  // must not make the reader reconcile two numbers that mean different things.
  const oc = events.findLast((e) => e.type === 'outer-close');
  const fixed = events.some((e) => e.type === 'fix-loop');
  out(`close     first judgment ${oc?.verdict ?? '-'}${oc?.stage ? ` (stage ${oc.stage})` : ''}${fixed ? ` → fix loop ran → ${outcome}` : ''}`);
  out(`replan    ${events.some((e) => e.type === 'replan') ? 'YES' : 'no'}`);
  // F115 — absence, never a fabricated 0: printed ONLY when a transport retry
  // actually happened, so a run with none says nothing about retries at all.
  const transportRetries = events.filter((e) => e.type === 'transport-retry');
  if (transportRetries.length > 0) {
    const recovered = transportRetries.some((e) => e.recovered === true);
    out(`retries   ${transportRetries.length} transport retr${transportRetries.length === 1 ? 'y' : 'ies'} · ${recovered ? 'recovered' : 'not recovered'} (spend is a floor)`);
  }
  for (const e of events.filter((x) => x.type === 'escalation')) out(`ESCALATION ${e.category}: ${(e.decision ?? '').slice(0, 160)}`);
  // v1.46 §2 — the MONEY halt reads out like the wall's: the verdict that STANDS, the
  // per-stage trend that says which lever fits, and the three levers themselves. The
  // run pauses decision-ready; nothing here adjusts a budget, and nothing here relaunches.
  const mh = events.findLast((e) => e.type === 'money-halt');
  if (mh) {
    out(`\nMONEY HALT — the cap cut the run at $${mh.remainingUsd?.toFixed?.(4) ?? '?'} left of $${mh.budgetUsd}. The verdict already minted STANDS: ${mh.verdict ?? 'unknown'}${mh.stage ? ` at stage "${mh.stage}"` : ''}.`);
    out(`  trend   ${mh.trend} — ${mh.reading}`);
    if (ctx.bundle) {
      // a bundle's spec is manifest-hashed: there is no budgetUsd to edit and no new hash to sign. The room that
      // is left is the signed ceiling, and the way to use it is the person typing a larger --budget. Going PAST the
      // signed ceiling is allowed only with the person's own yes (hamr 2026-10-25), shown back and recorded in the run.
      // The exhausted --budget is never echoed (pasted as printed it halts again at once: the chain folds prior spend),
      // and nothing is filled in for them.
      const signed = ctx.bundle.signedBudgetUsd;
      const spentUsd = typeof mh.budgetUsd === 'number' && typeof mh.remainingUsd === 'number' ? mh.budgetUsd - mh.remainingUsd : null;
      const spentTxt = spentUsd === null ? '?' : `${mh.spendComplete === false ? '≥' : ''}$${spentUsd.toFixed(4)}`;
      const lever = mh.trend === 'converging' ? 'the work was still converging when the money ran out; more money may finish it'
        : mh.trend === 'flat' ? 'more money is unlikely to help; this bundle\'s goal is signed and cannot be revised here'
          : 'read the last close output before deciding whether more money is worth it';
      out(`  lever   ${lever}`);
      if (spentUsd !== null && spentUsd >= signed) {
        // the whole signed ceiling is spent: "more than spent, at most signed" is unsatisfiable, so no resume line is printed
        out(`          · no room left under the signed cap: this run spent all of the signed $${signed}, and raising a bundle's cap needs your typed yes (--yes)`);
        out('          · abandon the task');
      } else {
        out(`          · choose a larger --budget on the resume line below (the room left is the signed $${signed}; going past it asks you to type yes)`);
        out('          · abandon the task');
        out(`  resume  ${ctx.bundle.invoke}${WALL_FLAG} --resume ${runid}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --budget <more than ${spentTxt}, above $${signed} asks you to type yes> --approve ${PRINT_APPROVE}`);
        out('          (type the --budget number yourself — nothing here fills it in, so this line does not run as printed; nothing in the run may widen its own budget)');
      }
    } else {
      out(`  lever   ${mh.lever}`);
      for (const o of mh.options ?? []) out(`          · ${o}`);
      out(`  resume  ${INVOKE} --resume ${runid}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --approve <the NEW hash after you edit budgetUsd>`);
      out('          (the top-up is yours to sign — nothing in the run may widen its own budget)');
    }
  }
  // A STALL is a checkpoint too (hamr's go, 2026-08-13). Its own escalation prints one
  // line above and says *"retry the run"*, and until this line the only retry on offer
  // was a COLD one that re-drafts the plan and re-pays for every step already finished.
  // Unlike the money halt above, nothing here needs re-signing: no allowance moved, so
  // the hash already approved is the hash that resumes.
  if (outcome === 'step-stalled') {
    out('\nSTALL HALT — the model stopped producing rounds and reissuing the call did not recover it. The tree, the plan and the steps already finished STAND.');
    out(`  resume  ${INVOKE} --resume ${runid}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --approve ${PRINT_APPROVE}`);
    out('          (no spec edit, so the hash is unchanged — this re-enters at the stalled step and re-pays for none of the ones before it)');
    out('          (if the allowance is what actually ran out underneath the stall, that preview says so and refuses — it is read there, not asserted here)');
  }
  // F393 (hamr 2026-11-24): a check that never finished inside its limit judged nothing and spent no allowance — Resume runs it again.
  if (outcome === 'check-timeout') {
    out('\nCHECK TIMEOUT — your tests did not finish inside their limit, so nothing was judged. The tree, the plan and the steps already finished STAND.');
    out(`  resume  ${INVOKE} --resume ${runid}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --approve ${PRINT_APPROVE}`);
    out('          (no spec edit, so the hash is unchanged — the check runs again at the start of the resumed leg)');
  }
  // PRD v1.80 TODO #4 / F115 — provider-red JOINS the resumable set. The one
  // transport retry (src/planrun.js's `withTransportRetry`) already ran and
  // still failed, so `spent` above is already a FLOOR (`je.spendComplete ===
  // false` from src/run.js's F44 branch) — never rounded up to exact. What is
  // added here is WHERE the death landed, read back off this run's own spine
  // through the SAME reader `--resume` uses (never a second one), and the
  // exact, copy-pasteable command. No cost/step threshold decides anything
  // here — that decision is hamr's, case by case, off this readout.
  if (outcome === 'provider-red') {
    const pr = readResume(events, { direct: true, resumableOutcomes: RESUMABLE_HALTS });
    const seed = pr.restart?.seed ?? null;
    const total = Array.isArray(seed?.plan?.steps) ? seed.plan.steps.length : null;
    const done = Array.isArray(seed?.completedSteps) ? seed.completedSteps.length : 0;
    out('\nPROVIDER-RED — the transport retry above also failed; no close ever rendered a verdict. The tree, the plan and the steps already finished STAND.');
    out(`  died    ${total === null ? 'before a plan was accepted — nothing paid is re-payable'
      : done >= total ? `at the close — all ${total} step(s) finished`
        : `in step ${done + 1} of ${total}`}`);
    out(`  resume  ${INVOKE} --resume ${runid}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL} --approve ${PRINT_APPROVE}`);
    out('          (no spec edit, so the hash is unchanged — this re-enters at the recorded step and re-pays for none of the ones before it)');
    out('          (if the allowance is what actually ran out underneath the transport fault, that preview says so and refuses — it is read there, not asserted here)');
  }
  // ── N4 §1.4/§5.2 — THE PAUSE, at the terminal the person is actually standing at.
  // The run stopped decision-ready with the clock stopped (ruling 1) and everything
  // it did stands until an answer comes back. This renders the SAME evidence package
  // the resume preview renders, from the SAME record and the SAME function: one
  // assembly of one run's facts, two screens.
  //
  // A decision moves no allowance, so nothing here needs re-signing — the hash that
  // bought this run is the hash that answers it, exactly like the stall readout above.
  if (outcome === HITL_PAUSE) {
    const pause = events.filter((e) => e.type === HITL_PAUSE).at(-1) ?? null;
    out('');
    printPauseEvidence(pause, [
      'HUMAN REVIEW — the run paused for a person but wrote no `hitl-pause` record; read the spine and the patient',
      'yourself before answering. Nothing here can stand in for the evidence it did not write.',
    ]);
    out('  clock    STOPPED — the wall does not run while a person is reading (W-2), and this leg\'s elapsed is what folds into the resume');
    out('');
    const answer = (/** @type {string} */ tail) => `${INVOKE} --resume ${runid}${SHIM_TAIL}${SCOUT_TAIL}${DRAFT_TAIL}${REGISTRY_TAIL}${tail} --approve ${PRINT_APPROVE}`;
    for (const l of doorLines({
      rerun: answer(' --decide rerun --text "<what you want done differently>"'),
      accept: answer(' --decide accept'),
      pause: answer(' --decide pause'),
    })) out(l);
    out(`  (the same command without --approve re-prints this package — the checkpoint keeps for ${PAUSE_TTL_MS / 86_400_000} days)`);
  }

  // PRD item 33/M2, call site 3(b) — on a green or an already-green (`isReusableGreen`: a resumed leg whose tree already passes the close is a pass, and what the
  // run produced must land like a green's; hamr 2026-11-25, run mwvwcxvy). `outcome` never carries a distinct 'soft-green' string (src/run.js's own outcome union
  // has none): a judged close mints the same 'green' as a hard one, and the CLASS lives on `spec.verdictType`/`REVIEW_DOOR_CLASSES`, so this covers both. An
  // already-green that has no output under `output/` (a cold one) is refused by `copyOut` in plain words below, never a crash. A refused copy-out is reported
  // beside the green it could not deliver and NEVER changes `outcome` — the verdict is the close's, never this module's to touch.
  if (isReusableGreen(outcome) && frontDoor) {
    // `into: dirname(wd)` — same review finding #3 fix as the preflight above,
    // so the two proofs of the same destination never disagree on what counts
    // as "contained". D3 rework: `destination` is a DIRECTORY now, and a job
    // may produce more than one file — `copyOut` delivers every non-empty file
    // under `output/`, each under its own dated name, and returns the list.
    // S3 (iii): the delivered report carries code's own total and count at the END of the step file's text: a green only (this is the place `copyOut` runs), the DELIVERED copy only, the graded tree file untouched
    /** @type {((rel: string, buf: Buffer) => Buffer)|undefined} */
    let amend;
    try {
      const rep = await sheetReportLines({ workdir: wd, closeDecl: spec.closeDecl });
      if (!rep.ok) out(`\nSHEET TOTALS  not added to the report - ${rep.error}`);
      else if (Object.keys(rep.byRel).length > 0) amend = deliveredAmender(rep.byRel);
    } catch (e) { out(`\nSHEET TOTALS  not added to the report - ${/** @type {Error} */ (e)?.message ?? String(e)}`); }
    const runNo = runNoOfThisRun();
    const co = await copyOut({ tree: wd, into, destination: frontDoor.destination, ...(amend ? { amend } : {}), report: { name: spec.job, render: deliveredReporter({ closeDecl: spec.closeDecl, jobLines: spec.jobLines, job: spec.job, runNo }) } });
    if (co.stop === null) {
      // `f.path`, never `frontDoor.destination` — each file lands under its
      // OWN dated name (M2b fix 4: `profile-2026-09-12.md`, `-2` the same
      // day), so the declared directory is not the path anything actually
      // wrote. The spine records what happened, not what was asked for.
      for (const f of co.files) {
        emit('destination-written', { path: f.path, declared: frontDoor.destination, bytes: f.bytes, sha256: f.sha256, ...(f.pairedTaken ? { pairedTaken: f.pairedTaken } : {}) });
        out(`\nDESTINATION  written — ${f.path} (${f.bytes}B, sha256 ${f.sha256.slice(0, 12)}…)`);
      }
    } else {
      emit('destination-refused', { code: co.code, detail: co.stop });
      out(`\nDESTINATION  NOT written — ${co.code}: ${co.stop}`);
    }
  }

  // ── THE REGISTRY ROW (2B), minted BEFORE the door is rendered because the door's own
  // text reads off it. A bridge FILE is not a registry ROW, and the review door answers
  // rows: with none, `--door --decide accept` reached `recordDoor`, found no green row for
  // this runid and refused `no-row-for-run` — so the door could describe a held learning
  // credit it had no way to release.
  //
  // STORAGE ONLY. Nothing here selects, promotes or reuses a bridge (that rung is parked);
  // the row is written, and exactly one thing reads it back — the door. Every rule lives in
  // the library seam, which is where the reuse runner's greens go too, so there is ONE
  // spelling of what a green writes: no `--registry` is no row, an already-green run mints
  // nothing (accept confirms a verdict, it never mints one), and a green with no executed
  // plan mints nothing. hamr's ruling 2026-08-30 (PRD open item #16): a green-class run now
  // mints its row too, born RELEASED — a machine proved it, so there is no credit to
  // quarantine. Whether the minted row IS held is decided one level down: `greenParts`
  // reads the SIGNED class off the record, never because a line here set a flag.
  //
  // A SPINE LEAK BLOCKS IT, exactly as it blocks the bridge file below and for the same
  // reason: a spine carrying a secret must never graduate into an artifact that outlives
  // the run, and a registry row outlives it harder than a file does.
  const REGISTRY_ROW = leaks.length
    ? { minted: false, reason: 'spine-leak', write: null }
    : writeRunGreenRow({
      registryDir: (ctx.registry ?? null),
      job: spec,
      name: (ctx.workflow ?? null),
      outcome,
      plan,
      record: {
        runid,
        patient: wd,
        at: new Date().toISOString(),
        costUsd: je?.spentUsd ?? null,
        // F44/F6 — completeness travels WITH the spend, and an absent job-end is
        // unknown-and-incomplete rather than a floor that reads as exact
        spendComplete: je?.spentUsd != null && je.spendComplete !== false,
        // FOLDED across a resume, like every other money and time number this readout
        // prints: the row records what the RUN cost, never what this leg cost
        wallMs: legMs + (dead ? dead.restart.priorWallMs : 0),
        // the ROUND count is not part of the declared fold — a resumed leg's `job-start` declares
        // money and wall but never rounds — so on a resume this is THIS LEG's count, a FLOOR, and it says so the way the money above does (F6: a floor that
        // reads as exact is dishonest; report the floor WITH its completeness)
        rounds: legRounds,
        roundsComplete: !dead,
        specHash,
      },
    });
  if (REGISTRY_ROW.minted) {
    out(`\nREGISTRY   ${REGISTRY_ROW.write.name} — ${REGISTRY_ROW.write.action} (${REGISTRY_ROW.write.file})`);
    // hamr's ruling 2026-08-30: a minted row is HELD only for a class `quarantinesCredit`
    // still names (soft-green today) — a green-class row is born RELEASED, because a
    // machine proved it and there was never a credit to quarantine
    out(quarantinesCredit(spec.verdictType)
      ? '  HELD: this green\'s reuse credit is quarantined until you release it at the door below'
      : '  RELEASED: a machine proved this green, so its row carries no credit to quarantine');
  } else if (REGISTRY_ROW.write !== null) {
    // a REFUSED write is said out loud rather than swallowed — the door below is about to
    // offer a disposition this run has no row to record
    out(`\nREGISTRY   NOT written — ${REGISTRY_ROW.write.reds.map((r) => `${r.code}:${r.path}`).join(', ')}`);
  } else if ((ctx.registry ?? null) !== null) {
    // the operator NAMED a registry and no row was even attempted — silence here would
    // leave them guessing whether the flag was read at all. One line, the reason as-is
    // (green-predates-run / not-green / no-plan-executed / spine-leak);
    // no --registry stays silent, because nothing was asked for.
    out(`\nREGISTRY   no row — ${REGISTRY_ROW.reason}`);
  }

  // ── THE REVIEW DOOR, where the person is actually standing (module 8). The run
  // ENDED and its verdict is minted — this readout offers the three doors over it and
  // changes nothing about the outcome printed above. Read off the run's own record
  // (never off a flag), so a green that opened no door prints exactly what it always did.
  if (doorHere) {
    out('');
    for (const l of reviewDoorPackage({
      door: doorHere,
      diff: readDiff(Array.isArray(doorHere.changed?.paths) ? doorHere.changed.paths : []),
    })) out(l);
    out('');
    // the door is answered in a SEPARATE invocation, so the registry this run wrote its row
    // against has to travel in the printed command — an accept aimed at no registry (or at
    // a different one) is the `no-row-for-run` refusal all over again, one hop later.
    const doorRegistry = REGISTRY_ROW.minted ? ` --registry ${(ctx.registry ?? null)} --workflow ${REGISTRY_ROW.write.name}` : '';
    const answerDoor = (/** @type {string} */ tail) => `${INVOKE} --door ${runid}${tail}${doorRegistry} --approve ${PRINT_APPROVE}`;
    // THE PROMISE READS OFF THE ROW, not off the class. `quarantined` on the door record
    // says this run's credit is HELD; whether there is anything to RELEASE is a second
    // question, and the honest answer is "only if a row was minted". Without `--registry`
    // there is none, and a door that promised a release it cannot perform is the defect
    // 2B closed — so the two are ANDed rather than the class alone being trusted.
    for (const l of runDoorLines({
      rerun: answerDoor(' --decide rerun --text "<what you want done differently>"'),
      accept: answerDoor(' --decide accept'),
      pause: answerDoor(' --decide pause'),
      ttlDays: PAUSE_TTL_MS / 86_400_000,
      held: doorHere.quarantined === true && REGISTRY_ROW.minted,
    })) out(l);
    if (doorHere.quarantined === true && !REGISTRY_ROW.minted) {
      out('  (this run\'s credit is HELD and no registry row was written, so an accept records a disposition '
        + 'and releases nothing — name --registry/--workflow on the RUN to give the door something to release)');
    }
    out(`  (the same command with no --decide re-prints this package — the door keeps for ${PAUSE_TTL_MS / 86_400_000} days)`);
  }
  // A leak is the HARD LINE broken, not a note in the margin: an advisory that
  // prints a count and then exits 0 while still writing the bridge is a guard in
  // name only. On any hit the run fails LOUD (non-zero) and the bridge is NOT
  // written — a spine carrying a secret must never graduate into a reusable
  // artifact that outlives the run. Count and PATH only, never the matched
  // content: echoing the secret to stdout/CI logs is the same leak, one hop on.
  if (leaks.length) {
    out(`\nSPINE LEAK: ${leaks.length} secret-shaped strings in ${spineFile} — the hard line is broken; BRIDGE NOT WRITTEN`);
    exitCode = 3; // distinct from 2 (operator/config) and 1 (stale --approve)
  }

  // the BRIDGE: on a green the agent's own plan is kept as the reusable artifact
  // minted green ONLY on purpose: an already-green mints no bridge (accept confirms a verdict, it never mints one; guard: tests/already-green-delivers.test.js (e))
  if (outcome === 'green' && plan && !leaks.length && !ctx.bundle) {
    // one file PER GREEN, never one file per job: two cold runs of this job produced
    // two DIFFERENT plans that both green (run 1: 3 steps, run 3: 2 steps), so a
    // single `bridge-<job>.json` silently destroys the earlier bridge. WHICH bridge
    // gets offered for reuse is a selection question the reuse rung answers
    // (PRD v1.34 item 3) — the runner must not answer it by clobbering.
    // `spec.job` is operator-authored JSON reaching a filesystem path here, so it is
    // checked AT THE USE SITE rather than trusted from a distance. Same spelling as
    // the shipped validator's SLUG_RE (src/job.js) — deliberately not a second,
    // looser alphabet: `.` would admit `..` and walk out of spineDir. In practice
    // validateJob reds a non-slug job before any green exists, so this is a boundary
    // assertion, not the primary defence; it REJECTS rather than rewrites because a
    // malformed job name is an operator mistake to surface, not to silently mask.
    if (!/^[a-z0-9][a-z0-9-]*$/.test(spec.job)) throw new Error(`spec.job ${JSON.stringify(spec.job)} is not a kebab-case slug — refusing to build a bridge filename from it (${SPEC_DESC})`);
    const bridgeFile = join(spineDir, `bridge-${spec.job}-${runid}.json`);
    writeFileSync(bridgeFile, `${JSON.stringify({ job: spec.job, specHash, runid, greenAt: new Date().toISOString(), plan }, null, 2)}\n`);
    out(`\nBRIDGE saved — ${bridgeFile}`);
    out('  the next run of this shape reuses this plan instead of starting cold');
  }
  // F67: if the outside guard fired, say so HERE rather than leaving the reader to
  // reconcile a truncated run against a file they don't know exists. (A kill it
  // completed leaves no readout at all — the marker beside the spine IS the record.)
  if (existsSync(`${spineFile}.watchdog.json`)) {
    const m = JSON.parse(readFileSync(`${spineFile}.watchdog.json`, 'utf8'));
    out(`\nWATCHDOG   fired: ${m.reason} — the run was stopped from OUTSIDE, not by its own governance`);
  }
  // event-loop freezes the run survived — the sampler's record of WHERE the loop was blocked
  if (existsSync(lagFile)) {
    const lags = readFileSync(lagFile, 'utf8').trimEnd().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    const worst = lags.reduce((a, b) => (b.blockedMs > a.blockedMs ? b : a));
    out(`\nLOOP FROZE ${lags.length}x — worst ${(worst.blockedMs / 1000).toFixed(1)}s, ${worst.from} → ${worst.until} (${lagFile})`);
  }
  // ── BEHAVIOUR (PRD build-list §2, agreed 2026-08-23): what the run DID with its
  // tools, read purely from this run's own gate audit — children included, since
  // `audit` is already scoped to this runid's file, never re-filtered here. Gates
  // nothing, mints no verdict; absence is reported as absence, never as a fabricated 0.
  if (audit.length) {
    out(`\nBEHAVIOUR  ${formatBehaviour(runBehaviour(audit)).split('\n').join('\n           ')}`);
  } else {
    out('\nBEHAVIOUR  no gate audit recorded');
  }
  // ── MEMORY-CACHE (src/readshim.js, src/planrun.js): what the read shim saved
  // this run, read from the run's own `memory-cache` spine record. Report-only,
  // no cost fields — never folds into any spend line above. Armed-only: an
  // unarmed run (READ_SHIM_LEVERS.on false) prints nothing at all, and an armed
  // run whose spine has no record (a crash before the run-level `finally` fired)
  // says so rather than fabricating a zero line.
  if (READ_SHIM_LEVERS.on) {
    const mc = events.findLast((e) => e.type === 'memory-cache');
    if (mc) {
      const kb = (mc.bytesWithheld / 1024).toFixed(1);
      const kTokens = (mc.approxTokens / 1000).toFixed(1);
      out(`MEMORY-CACHE  ${mc.pointered} re-reads answered from memory · ${mc.capped} reads capped · ${kb} KB withheld (~${kTokens}k tokens not re-sent)`);
    } else {
      out('MEMORY-CACHE  no record (run ended before its summary)');
    }
  }
  if (worktreeLine !== null) out(worktreeLine);
  out(`\nspine     ${spineFile}`);
  out(`patient   left AS THE RUN LEFT IT (read it before the next run resets to the seed)`);

    return exitCode;
  } catch (/** @type {any} */ e) {
    // A claimed run that exited before its spine has a first record never started: it spent nothing and
    // owns no spine, so its row is released (folded out of the list, like a monthly refusal) rather than
    // left as a ghost that keeps the month reading "at least". Once the spine exists the run is a real,
    // listed run and ends by its own job-end. A failed release write never masks the original exit.
    if (claimedRow && (claimedRow.leg > 1 ? !legBegun : !existsSync(claimedRow.spine))) releaseClaimedRow();
    if (e instanceof ExitSignal) return e.code;
    throw e;
  }
}
/**
 * Builds the shared `RunCtx` all three doors hand to `execute`.
 * @param {{spec: any, resume: string|null, door: string|null, decide: string|null, text: string|null}} mode
 * @param {RunOpts} opts
 * @returns {RunCtx}
 */
function buildCtx(mode, opts) {
  return {
    spec: mode.spec,
    specPath: opts.specDesc ?? (mode.spec && mode.spec.job) ?? '(spec)',
    selector: opts.selector ?? '--spec <spec>',
    specDesc: opts.specDesc ?? (mode.spec && mode.spec.job) ?? '(spec)',
    workdir: /** @type {string} */ (opts.workdir),
    seed: /** @type {string} */ (opts.seed),
    spineName: /** @type {string} */ (opts.spineName),
    ...(opts.into === undefined ? {} : { into: opts.into }),
    model: opts.model ?? null,
    providerKey: opts.providerKey ?? null,
    readShim: opts.readShim ?? null,
    scout: opts.scout ?? null,
    draftSpentUsd: opts.draftSpentUsd ?? null,
    draftSpendIncomplete: opts.draftSpendIncomplete === true,
    registry: opts.registry ?? null,
    workflow: opts.workflow ?? null,
    approve: opts.approve ?? null,
    reviewDoor: opts.reviewDoor === true,
    resume: mode.resume,
    door: mode.door,
    decide: mode.decide,
    text: mode.text,
    ...(opts.bundle === undefined ? {} : { bundle: opts.bundle }),
    deps: opts.deps ?? {},
  };
}

/**
 * A fresh run — today's `--job` / `--spec` path. `opts.workdir`/`opts.seed`/
 * `opts.spineName` name the patient (the JOBS-table row, or the `--spec`
 * manifest's own reading of it, when called through `main`/`scripts/run-u.mjs`).
 * @param {any} spec the parsed, not-yet-validated job spec
 * @param {RunOpts} [opts]
 * @returns {Promise<number>} an exit code — never calls process.exit
 */
export async function startRun(spec, opts = {}) {
  return execute(buildCtx({ spec, resume: null, door: null, decide: null, text: null }, opts));
}

/**
 * A halted run — today's `--resume` path.
 * @param {string} runId the runid (or an explicit spine path, for tests)
 * @param {RunOpts & {decide?: string|null, text?: string|null}} [opts]
 * @returns {Promise<number>} an exit code — never calls process.exit
 */
export async function resumeRun(runId, opts = {}) {
  return execute(buildCtx({ spec: opts.spec, resume: runId, door: null, decide: opts.decide ?? null, text: opts.text ?? null }, opts));
}

/**
 * A finished run's review door — today's `--door` path.
 * @param {string} runId the runid (or an explicit spine path, for tests)
 * @param {{decide: string|null, text?: string|null}} decision
 * @param {RunOpts} [opts]
 * @returns {Promise<number>} an exit code — never calls process.exit
 */
export async function answerDoor(runId, decision, opts = {}) {
  return execute(buildCtx({ spec: opts.spec, resume: null, door: runId, decide: decision?.decide ?? null, text: decision?.text ?? null }, opts));
}

/**
 * Parses this runner's own argv shape — the JOBS table's `--job <key>` /
 * `--spec <path>`, plus `--resume`/`--door`/`--decide`/`--text`/
 * `--review-door`/`--approve`/`--registry`/`--workflow`/`--model`/
 * `--read-shim`/`--scout` — and dispatches to whichever of the three doors
 * above the flags name. `scripts/run-u.mjs` is the thin adapter over this,
 * the same shape `bin/bareloop.mjs` already is over `src/cli.js`'s own
 * `main(argv, deps)`.
 * @param {string[]} argv
 * @param {Deps} [deps]
 * @returns {Promise<number>}
 */
export async function main(argv, deps = {}) {
  const env = deps.env ?? process.env;
  const out = deps.out ?? ((/** @type {string} */ s) => { console.log(s); });
  const err = deps.err ?? ((/** @type {string} */ s) => { console.error(s); });
  /** @param {string} m @returns {never} */
  const die = (m) => { err(m); throw new ExitSignal(2); };
  const argFlag = (/** @type {string} */ n) => { const i = argv.indexOf(`--${n}`); return i === -1 ? null : (argv[i + 1] ?? ''); };

  try {
    // F185 — a repo job authored through the PERSON path (run-interview.mjs →
    // run-author.mjs) used to have NO way to reach this runner: `--job` only ever
    // resolved a row from the hard-coded JOBS table below, and nothing wrote that
    // row or copied the authored spec into `jobs/` — a developer did both by hand.
    // hamr's ruling (2026-09-16, option A): `--spec <path to resolved-spec.json>`
    // is the other way to NAME a job, reading the prepared copy's OWN source
    // manifest (`readSourceManifest`, src/source.js) for the workdir and the seed
    // — never typed, never guessed, never defaulted — so there is no table row to
    // add and nothing to copy into `jobs/`. It is an alternative to `--job`, never
    // a second way to widen what either one already does: every gate below this
    // point (the `--approve` signature, the budget/wall ceilings, coldReset, the
    // close-first precheck) reads `spec`/`specHash`/`target` exactly as it always
    // has, whichever selector named them.
    const jobArg = argFlag('job');
    const specArg = argFlag('spec');
    if (jobArg !== null && specArg !== null) {
      die(`--job ${jobArg} and --spec ${specArg} name a job two different ways — give one. `
        + '--job picks a row from this script\'s own table; --spec points at an authored resolved-spec.json '
        + 'and reads its prepared copy\'s own source manifest for the workdir and seed (F185).');
    }
    if (jobArg === null && specArg === null) {
      die(`give one of --job <key> (one of: ${Object.keys(JOBS).join(', ')}) or --spec <path to resolved-spec.json> `
        + '— a run has to name a job one of the two ways.');
    }
    /** @type {{spec: string, workdir: string, spine: string, seed: string, into?: string}} */
    let target;
    /** the spec's own path, wherever it was found — a `jobs/` file for `--job`,
     * an arbitrary `resolved-spec.json` for `--spec`. */
    let specPath;
    /** every re-invocation command this script prints (resume/door/reopen) reuses
     * this so a `--spec` run's own commands stay `--spec`, never silently fall
     * back to `--job` (the same class of mislabel F186 named for the read shim). */
    let SELECTOR;
    /** how a "go edit the spec" hint renders — `jobs/<file>` for `--job`, the
     * spec's own path for `--spec` (it has no `jobs/` home to point at). */
    let SPEC_DESC;
    let refreeze = false;
    let worktreeJob = false;
    let spec;

    if (jobArg !== null) {
      target = JOBS[/** @type {keyof typeof JOBS} */ (jobArg)];
      if (!target) { err(`unknown --job "${jobArg}" — one of: ${Object.keys(JOBS).join(', ')}`); throw new ExitSignal(2); }
      // THE SPEC IS THE OTHER HALF, AND IT MAY NOT BE THERE YET. A row in the table above
      // is the RUNNER's half of a job — the patient, its seed, where the spine goes. The
      // spec is the SIGNER's half: it is authored (scripts/run-interview.mjs →
      // scripts/run-author.mjs) and signed, and nothing here may invent one. A row whose
      // spec has not been authored yet used to die on `readFileSync`'s ENOENT stack, which
      // reads as the runner being broken rather than as the job being unauthored.
      specPath = fileURLToPath(new URL(`../jobs/${target.spec}`, import.meta.url));
      if (!existsSync(specPath)) {
        die(`--job ${jobArg}: there is no spec at ${specPath}.\n`
          + '  The table row is the runner\'s half of a job (patient, seed, spine); the SPEC is yours — authored through\n'
          + '  the panel\'s drafting (or node scripts/run-interview.mjs and node scripts/run-author.mjs), then signed. Nothing here can stand in for it: a job\n'
          + '  with no spec has no goal, no close, no budget and no hash to approve.');
      }
      try { spec = JSON.parse(readFileSync(specPath, 'utf8')); } catch (e) {
        die(`--job ${jobArg}: ${specPath} is not readable JSON (${e.message}) — a spec nobody can parse is a spec nobody signed`);
      }
      SELECTOR = `--job ${jobArg}`;
      SPEC_DESC = `jobs/${target.spec}`;
    } else {
      specPath = resolve(/** @type {string} */ (specArg));
      if (!existsSync(specPath)) {
        die(`--spec ${specPath} does not exist — a run needs the resolved-spec.json an authoring session actually wrote `
          + '(the panel\'s drafting session, or node scripts/run-author.mjs\'s own `out/resolved-spec.json`), never a path nobody authored');
      }
      let raw;
      try { raw = readFileSync(specPath, 'utf8'); } catch (e) {
        die(`--spec ${specPath}: cannot read (${/** @type {Error} */ (e).message})`);
      }
      try { spec = JSON.parse(/** @type {string} */ (raw)); } catch (e) {
        die(`--spec ${specPath} is not readable JSON (${e.message}) — a spec nobody can parse is a spec nobody signed`);
      }
      // hamr 2026-11-14: a job made with PASS/FAIL examples or the old judge refuses in plain words, ahead of every other check
      const oldJob = oldJobWords(spec);
      if (oldJob) die(`--spec ${specPath}: ${oldJob} Nothing spent.`);
      // validateJob'd HERE, at $0, before a single filesystem lookup for the
      // source manifest or a single line of the preview prints — a `--job` row's
      // spec is developer-authored and reaches this same check inside `runJob`
      // itself, further down; a `--spec` run gets it explicitly and early because
      // there is no developer standing between the person and this launch to have
      // caught a malformed spec first. `shellCapUsd: spec.budgetUsd` is the same
      // self-coupling `prepareSigning`'s own gate 1a and `runJob` below both use
      // (the budget bound this check enforces IS the spec's own advertised
      // number) — a bare `validateJob(spec)` would red every real spec here, since
      // the function's own default cap ($2) sits under every shipped job's budget.
      const jv = validateJob(spec, { shellCapUsd: typeof spec?.budgetUsd === 'number' ? spec.budgetUsd : undefined });
      if (!jv.ok) {
        die(`--spec ${specPath} fails validateJob — ${jv.reds.length} red(s):\n`
          + jv.reds.map((r) => `  ${r.code} at ${r.path}${r.detail ? ` — ${r.detail}` : ''}`).join('\n'));
      }
      // THE PREPARED COPY'S OWN SOURCE MANIFEST — never typed, never guessed. A
      // `resolved-spec.json` written by run-author.mjs sits in the SAME `--out`
      // directory a source door's own `source-<runid>/` (source.json + tree/) was
      // prepared into (run-interview.mjs passes both the same OUT); so the one
      // directory beside the spec that carries a `source.json` IS the copy this
      // spec was authored against.
      let entries;
      try { entries = readdirSync(dirname(specPath), { withFileTypes: true }); } catch (e) {
        die(`--spec ${specPath}: ${dirname(specPath)} could not be listed (${/** @type {Error} */ (e).message}) — cannot find the prepared copy beside it`);
      }
      const candidates = entries
        .filter((e) => e.isDirectory() && e.name.startsWith('source-') && existsSync(join(dirname(specPath), e.name, 'source.json')))
        .map((e) => join(dirname(specPath), e.name));
      if (candidates.length === 0) {
        die(`--spec ${specPath}: no prepared copy beside it — looked for a source-*/ directory carrying source.json in `
          + `${dirname(specPath)} and found none. A --spec run reads its workdir and seed off the copy the authoring `
          + `session prepared; it is never typed or guessed. Prepare one first: draft the job in the panel (or node scripts/run-interview.mjs, `
          + 'then node scripts/run-author.mjs against a --source) before running this spec.');
      }
      if (candidates.length > 1) {
        die(`--spec ${specPath}: ${candidates.length} prepared copies sit beside it (${candidates.join(', ')}) — `
          + 'a --spec run cannot guess which one this spec was authored against; point --spec at a resolved-spec.json '
          + 'with exactly one source-*/ sibling.');
      }
      const into = candidates[0];
      const manifestRead = await readSourceManifest(into);
      if (manifestRead.stop !== null) {
        die(`--spec ${specPath}: ${manifestRead.code} — ${manifestRead.stop}`);
      }
      if (!manifestRead.present || !manifestRead.manifest) {
        die(`--spec ${specPath}: ${into} carries no source.json — not a prepared copy this runner can trust`);
      }
      // PART 1c (RF22): a FRESH run with web inputs fetches each address again before the worker starts. That happens in execute(),
      // AFTER the run is listed (`ctx.refreeze`); a resume / door / decision keeps the copy its first start froze.
      refreeze = argFlag('resume') === null && argFlag('door') === null && argFlag('decide') === null;
      const seed = manifestRead.manifest.seed;
      if (typeof seed !== 'string' || !seed) {
        die(`--spec ${specPath}: ${into}/source.json has no starting commit recorded, so this is not a copy bareloop prepared and it will not run on it. Prepare the source again`);
      }
      // P6 item 1: a repo job's tree is a WORKTREE in the person's own repo, recorded in the manifest; every other prepared
      // copy keeps its tree at `<into>/tree`
      const worktreeRun = typeof manifestRead.manifest.worktree === 'string' && manifestRead.manifest.worktree !== '';
      worktreeJob = worktreeRun;
      const specWorkdir = worktreeRun ? manifestRead.manifest.worktree : join(into, 'tree');
      if (!existsSync(specWorkdir) || !existsSync(join(specWorkdir, '.git'))) {
        die(worktreeRun
          ? `--spec ${specPath}: the job's worktree is gone (${specWorkdir} has no .git) — nothing to run against; start the job again from the page`
          : `--spec ${specPath}: the prepared copy's tree is gone (${specWorkdir} has no .git) — nothing to run against; re-prepare the source`);
      }
      target = {
        // display-only in --spec mode (SPEC_DESC below is what actually prints)
        spec: specPath,
        workdir: specWorkdir,
        // spine name derived from the spec's OWN signed job name — never hand-picked,
        // exactly the shape a JOBS row's own `<patient>-bareloop` convention already
        // is, just computed instead of typed by a developer.
        spine: `${spec.job}-bareloop`,
        seed,
        into,
      };
      SELECTOR = `--spec ${specPath}`;
      SPEC_DESC = specPath;
    }

    // MCP + tickets (piece 1): `--ticket <n>` names the ticket this run reads (per run, never signed); `--anyway` runs it past the job's filter. Judged here, at $0,
    // before the approval gate. A resume or door keeps the copy its first start froze, so only a fresh run needs a ticket.
    const ticketArg = argFlag('ticket');
    const anyway = argv.includes('--anyway');
    const tickets = flowTypeOf(spec) === 'tickets';
    if (anyway && ticketArg === null) die('--anyway needs --ticket <number>: it runs that one ticket even when the job\'s filter would skip it.');
    /** @type {number|undefined} */
    let ticketNumber;
    if (ticketArg !== null) {
      ticketNumber = ticketNumberOf(ticketArg);
      if (ticketNumber === undefined) die(`--ticket takes ${TICKET_NUMBER_WORDS}, not "${ticketArg}".`);
      if (!tickets) die('--ticket is for a job that reads tickets, and this job has no ticket source.');
    }
    // a fresh Tickets run that names no ticket takes the NEWEST UNRUN one (piece 8; fwd newestUnrunTicket): `execute` makes the schedule's own look at $0 over the job's signed
    // `list_issues`, AFTER the run's own row is built so a look that is refused is a LISTED, settled run (R7b 5), never a silent exit. A typed `--ticket` never reaches it.
    const pickNewest = tickets && refreeze && ticketNumber === undefined;

    const ctx = {
      spec,
      specPath,
      selector: SELECTOR,
      specDesc: SPEC_DESC,
      workdir: target.workdir,
      seed: target.seed,
      spineName: target.spine,
      ...(target.into === undefined ? {} : { into: target.into }),
      ...(refreeze ? { refreeze: true } : {}),
      ...(tickets && refreeze && ticketNumber !== undefined ? { ticket: { number: ticketNumber, mcp: spec.mcp, ...(worktreeJob ? { repo: /** @type {const} */ (true) } : {}) } } : {}),
      ...(pickNewest ? { pickNewest: { mcp: spec.mcp, repo: worktreeJob } } : {}),
      ...(deps.pr !== undefined && refreeze ? { pr: deps.pr } : {}),
      ...(anyway ? { anyway: true } : {}),
      model: argFlag('model'),
      providerKey: argFlag('provider'),
      readShim: argFlag('read-shim'),
      scout: argFlag('scout'),
      draftSpentUsd: argFlag('draft-spent-usd'),
      draftSpendIncomplete: argv.includes('--draft-spend-incomplete'),
      registry: argFlag('registry'),
      workflow: argFlag('workflow'),
      approve: argFlag('approve'),
      reviewDoor: argv.includes('--review-door'),
      resume: argFlag('resume'),
      door: argFlag('door'),
      decide: argFlag('decide'),
      text: argFlag('text'),
      deps,
    };
    // straight to the ONE shared engine, not through a door function: `ctx`
    // here already carries `resume` AND `door` exactly as argv gave them
    // (both, if the operator passed both), and it is `execute` itself that
    // must see both to raise the "two different runs in two different
    // states" refusal — picking a door here first would silently drop
    // whichever flag lost, and that refusal would never fire.
    return await execute(ctx);
  } catch (/** @type {any} */ e) {
    if (e instanceof ExitSignal) return e.code;
    throw e;
  }
}
