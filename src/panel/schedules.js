// T Part 3 (PANEL-BUILD.md T addendum, C.3): the schedule door. The ONE place a trigger is set or cancelled, and
// the one reader the cards use. Two clicks, both $0 (no drafter, no run, no provider call):
//   prepare(body)  POST /api/author/schedule-prepare   first click: every check, signs and writes nothing, returns {words, hash}
//   set(body)      POST /api/author/schedule           second click: carries the hash; signs, writes schedule.json, arms
//   cancel(body)   (same route, `when: null`)          never refused: reads no green gate, no spec, no keys, no monthly limit
// Files live under `<home>/triggers/<job>/` keyed by JOB NAME (never by signature hash), so a re-sign writes into
// the same folder and a queued file is never orphaned (T18):
//   schedule.json   the CURRENT signed schedule (atomic write; absent = by hand)
//   ledger.jsonl    ONE append-only ledger, every row carrying `sig` (the spec hash it was written under)
// Rewritten from fwdloop src/panel/authortrigger.js (prepare/set/read/armFor/shapeOf); bareloop's gate is `greenFor`.
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { writeFileAtomic } from '../movefile.js';
import { homedir, userInfo } from 'node:os';
import { dirname, join } from 'node:path';
import { readRunList, runIsAlive, runlistHome } from '../runlist.js';
import { jobSpecHash, validateJob, workflowKey } from '../job.js';
import { parseInputs } from '../jobblock.js';
import { looksLikeRepoSource } from '../source.js';
import { checkMonthlyRoom, monthlyRefusalText } from '../monthly.js';
import { ConfigError } from '../config.js';
import { doorAccepted } from '../reviewdoor.js';
import { findRow } from '../providerrows.js';
import { validateTrigger, isClockTrigger, isFileTrigger, isTicketTrigger } from '../trigger.js';
import { scheduleChoicesOf, triggerSignProblem } from '../schedulechoices.js';
import { armTrigger, nextSlot, recordFire, clockTriggerOfTicks, withTicks } from '../triggerclock.js';
import { appendRow, readLedger, withoutReleased } from '../triggerledger.js';
import { createFileTrigger, queueOf, readSeen, recordDropped, recordRan } from '../triggerfiles.js';
import { lookProblemOf, recordAnyway, recordTicketRan } from '../triggertickets.js';
import { ticketLookOf } from '../ticketschedule.js';
import { buildReuseSpec, startDestinationProblem, validateReuseCard } from './authorsession.js';
import { refusalWords, SCHEDULE_DAYS_SAY, endNothingChanged, endNothingSigned, SCHEDULE_WORDS, dateTimeWords, gaveUpDateWords, lateRefusalWords, nextInWords, nextSlotShort, nextTimeWords, retryNextWords, sameMonthAs, scheduledNextFor, scheduledWords, lookProblemWords, skippedWords } from '../refusalwords.js';

/** a spawn error after the consuming row releases it at most this many times; then it stays consumed (bounded rows) */
export const MAX_RELEASES = 3;
/** a headless start counts as busy from the fire until runs.jsonl shows a row for the job, or this long */
const STARTING_MS = 120_000;
/** a live pid whose process started more than this after its run row was written is a RECYCLED pid, not that run */
export const PID_REUSE_SLACK_MS = 5000;
/** Linux counts process start time in clock ticks; 100 is the value on every mainstream build (getconf CLK_TCK) */
const CLK_TCK = 100;
const SLUG_RE = /^[a-z][a-z0-9-]*$/;
/** the outcome rows a card's "last outcome" may be (clock and file alike) */
/** the rows that are one FIRE's result (what the SCHEDULE row calls `last`) */
const FIRE_KINDS = ['started', 'busy', 'monthly-exhausted', 'refused'];
const OUTCOME_KINDS = ['started', 'busy', 'monthly-exhausted', 'refused', 'deleted', 'changed', 'gave-up'];
/** RULED 2026-10-15: waits (ms) between consecutive `install-needed` refusals of a job: Fibonacci 1, 2, 3, 5, 8, 13, 21 minutes. A test injects its own via `deps.installRetrySteps`. */
export const INSTALL_RETRY_STEPS_MS = Object.freeze([1, 2, 3, 5, 8, 13, 21].map((m) => m * 60_000));
/** RULED 2026-10-15: the total wait a slot or file gets. A wait that would pass it is not taken: the schedule gives up and pauses (the job waits in Needs you). */
export const INSTALL_GIVE_UP_MS = 60 * 60_000;

/**
 * When a process started, in epoch ms, from `/proc/<pid>/stat` field 22 (clock ticks since boot) and `/proc/stat` btime
 * (whole seconds, so good to about a second). `null` where /proc cannot be read: the caller then trusts `isLiveRunner` alone.
 * @param {number} pid
 * @param {(path: string) => string} [read]
 * @returns {number|null}
 */
export function procStartMs(pid, read = (p) => readFileSync(p, 'utf8')) {
  try {
    const stat = read(`/proc/${pid}/stat`);
    // the command name (field 2) sits in parentheses and may hold spaces or parentheses: count fields after the LAST ")"
    const after = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
    const ticks = Number(after[19]); // field 22 = index 19 after the state (field 3)
    const btime = Number((/^btime (\d+)$/m.exec(read('/proc/stat')) ?? [])[1]);
    if (!Number.isFinite(ticks) || !Number.isFinite(btime)) return null;
    return btime * 1000 + (ticks / CLK_TCK) * 1000;
  } catch { return null; }
}

/**
 * Is this listed run's runner alive? `runIsAlive` (the pid is alive AND a bareloop runner) plus the PID REUSE GUARD: a
 * pid whose process started MORE than 5 s after the row was written is a recycled pid, not that run. A resumed run's row
 * keeps its first leg's time while its pid is the latest leg's, so the guard is skipped for it (the cmdline check stands).
 * @param {any} row @param {number} nowMs
 */
export function runnerAlive(row, nowMs) {
  if (!runIsAlive(row, nowMs)) return false;
  if (!Number.isInteger(row.pid) || row.leg !== undefined) return true;
  const at = Date.parse(row.at);
  const started = procStartMs(row.pid);
  if (!Number.isFinite(at) || started === null) return true;
  return started <= at + PID_REUSE_SLACK_MS;
}

/**
 * @typedef {{runid: string, outcome: string|null, spec: any, records: any[], ticket?: number}} JobRun
 * @typedef {{job: string, trigger: import('../trigger.js').Trigger, spec: any, specHash: string, workflowKey: string,
 *   originRunid: string, inputsText: string, destination?: string, signedBy: string, signedAt: string}} Schedule
 */

/**
 * @param {{
 *   home?: string,
 *   sessionsRoot?: string,
 *   now?: () => number,
 *   jobRuns: (job: string) => JobRun[],
 *   startFrom: (runid: string) => any,
 *   jobOfRun: (runid: string) => string|null,
 *   rowsFor: () => readonly import('../providerrows.js').KeyRow[],
 *   runRows?: () => any[],
 *   installRetrySteps?: readonly number[], installGiveUpMs?: number,
 *   userHome?: string,
 * }} deps `userHome` = the folder shown as `~` in words (default the OS home). `installRetrySteps` (ms) and `installGiveUpMs` = the install-needed back-off (tests inject them). `runRows` = a test seam for the one run-list read the busy check does. `jobRuns(job)` = the job's listed runs, newest first, each with its signed spec when on disk and its terminal
 *   outcome off the spine; `startFrom(runid)` = the panel's `getStartFrom`; `jobOfRun` = the listed run's job name.
 */
export function createScheduleDoor(deps) {
  const { now = Date.now } = deps;
  const userHome = deps.userHome ?? homedir();
  /** @typedef {{wouldAccept: (job: string, cause: any) => any, start: (job: string, cause: any, o?: any) => Promise<any>}} Starter what `createStarter` in schedulestart.js returns, as this door uses it */
  /** @type {Starter|null} */
  let starter = null;
  /** job -> ms the headless start began: closes the gap between the spawn and the row run-u appends (T19) @type {Map<string, number>} */
  const starting = new Map();
  const installSteps = deps.installRetrySteps ?? INSTALL_RETRY_STEPS_MS;
  const giveUpMs = deps.installGiveUpMs ?? INSTALL_GIVE_UP_MS;
  /** job -> {key, count, firstAt, until, why}: consecutive refusals of a start that consumed nothing (`install-needed`, RULED 2026-10-15; every other one, 2026-12-04); the job's fire waits until `until` (Fibonacci waits). In memory: a restart begins at the first wait again. @type {Map<string, {key: string, count: number, firstAt: number, until: number, why: string}>} */
  const installWait = new Map();
  /** the one wait test: the job's fire for this cause key is inside a wait @param {string} job @param {string} key */
  const waitsFor = (job, key) => { const w = installWait.get(job); return !!w && w.key === key && now() < w.until; };
  const triggersRoot = join(runlistHome(deps.home), 'triggers');
  /** @param {string} job */
  const dirOf = (job) => {
    if (!SLUG_RE.test(job)) throw new Error(`"${job}" is not a job name`);
    return join(triggersRoot, job);
  };
  /** @param {string} job */
  const ledgerOf = (job) => join(dirOf(job), 'ledger.jsonl');
  /** @param {string} job */
  const scheduleFileOf = (job) => join(dirOf(job), 'schedule.json');

  /** The current signed schedule of a job, or null (absent, unreadable or not an object). @param {string} job @returns {Schedule|null} */
  function readSchedule(job) {
    try {
      const o = JSON.parse(readFileSync(scheduleFileOf(job), 'utf8'));
      return o && typeof o === 'object' && o.trigger && typeof o.specHash === 'string' ? o : null;
    } catch { return null; }
  }

  /** @param {string} job @param {Schedule} schedule */
  function writeSchedule(job, schedule) {
    const file = scheduleFileOf(job);
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
    writeFileAtomic(file, `${JSON.stringify(schedule, null, 2)}\n`);
  }

  /**
   * THE gate (T3). The job's CURRENT workflow key is the key of its newest listed run whose signed spec is on disk.
   * It passes when a run with THAT key has a real `green` outcome (`already-green` does not count) and, for a rubric
   * job, that run's spine holds an honoured accept. An edited job has a new key, so an older green does not count (T5).
   * @param {string} job @param {Set<string>} [skip] runs that do not count (R7: the runs that existed when a schedule was signed WITH its job, so only a later run turns it on)
   * @returns {{ok: true, run: JobRun, key: string} | {ok: false, say: string}}
   */
  function greenFor(job, skip) {
    const runs = deps.jobRuns(job);
    const head = runs.find((r) => r.spec);
    if (!head) return { ok: false, say: SCHEDULE_WORDS.notGreen };
    const key = workflowKey(head.spec);
    // real green ONLY on purpose: the schedule gate never takes an already-green (T3; guard: tests/already-green-delivers.test.js (e))
    const hit = runs.find((r) => !(skip && skip.has(r.runid)) && r.spec && workflowKey(r.spec) === key && r.outcome === 'green'
      && (r.spec.verdictType !== 'soft-green' || doorAccepted(r.records)));
    return hit ? { ok: true, run: hit, key } : { ok: false, say: SCHEDULE_WORDS.notGreen };
  }

  /**
   * The ledger rows of the CURRENT signing (live ones), oldest first. @param {string} job @param {string} sig
   */
  function rowsOf(job, sig) {
    return withoutReleased(readLedger(ledgerOf(job)).rows).filter((r) => r.sig === sig);
  }

  /**
   * R7 (piece 9): the `armed` row of a signing, or undefined. A `waiting` row (a schedule signed WITH its job on the New job card) starts the signing over: an `armed` row older than the
   * newest `waiting` row belongs to an earlier life of the same signature and does not count.
   * @param {import('../triggerledger.js').LedgerRow[]} rows the live rows of one signing
   */
  function armedRowOf(rows) {
    const w = rows.map((r) => r.kind).lastIndexOf('waiting');
    return rows.slice(w + 1).find((r) => r.kind === 'armed');
  }

  /**
   * R7 (piece 9): the `waiting` row when the signing is signed with its job and still OFF - no `armed` row after it, and no later `signed` row (the two-click door's click 2 supersedes the wait).
   * @param {import('../triggerledger.js').LedgerRow[]} rows the live rows of one signing @returns {import('../triggerledger.js').LedgerRow|null}
   */
  function waitingRowOf(rows) {
    if (armedRowOf(rows)) return null;
    const marks = rows.filter((r) => r.kind === 'waiting' || r.kind === 'signed');
    const last = marks.length > 0 ? marks[marks.length - 1] : null;
    return last !== null && last.kind === 'waiting' ? last : null;
  }

  /**
   * The ONE writer of "this schedule was armed". A file kind records what is already there first (it never runs),
   * then the armed row, so a failure between the two leaves it unarmed and the next call finishes it. Idempotent for
   * a signing: a second call with the same sig writes nothing. Throws, naming why, when the target is not usable.
   * R7: a schedule signed WITH its job waits (`waitingRowOf`): it arms only when a run that began after the signing has a real green (`greenFor`, so a rubric job needs its honoured Accept);
   * until then this returns `{armed: false, waiting: true}` and writes nothing. A ticket schedule keeps the ticket number that run read (`ticketN`).
   * @param {string} job @param {Schedule} schedule @param {{baseline?: boolean}} [o] `baseline: false` = a re-sign that kept the same folder/file: its queue and baseline stand
   * @returns {{armed: boolean, already?: boolean, waiting?: boolean}}
   */
  function armFor(job, schedule, o = {}) {
    const sig = schedule.specHash;
    const ledger = ledgerOf(job);
    const rows = rowsOf(job, sig);
    if (armedRowOf(rows)) return { armed: true, already: true };
    const wait = waitingRowOf(rows);
    /** @type {number|undefined} */
    let ticketN;
    if (wait) {
      const green = cachedGreen(job, new Set(Array.isArray(wait.before) ? wait.before.map(String) : []));
      // the run that turns it on must be of THIS workflow (an edited job is a new workflow and its schedule never arms)
      if (!green.ok || green.key !== schedule.workflowKey) return { armed: false, waiting: true };
      if (isTicketTrigger(schedule.trigger) && Number.isInteger(green.run.ticket)) ticketN = green.run.ticket;
      // the schedule now names the run it was turned on by (the card opens from it); written before the armed row, so a crash between the two is finished by the next call
      if (green.run.runid !== schedule.originRunid) writeSchedule(job, { ...schedule, originRunid: green.run.runid });
    }
    if (isFileTrigger(schedule.trigger) && o.baseline !== false) {
      const t = schedule.trigger;
      createFileTrigger({
        mode: t.kind === 'new-file' ? 'new' : 'updated', target: t.kind === 'new-file' ? t.folder : t.path, ledger, sig, now,
      }).arm();
    }
    armTrigger(ledger, now(), sig, ticketN);
    return { armed: true, already: false };
  }

  /**
   * Every queued file gets one `dropped` row with its reason and one plain-words outcome row — never silent, never orphaned.
   * @param {string} job @param {string} sig the signature the new rows are written under @param {'schedule-changed'|'schedule-cancelled'} why
   */
  function dropQueue(job, sig, why) {
    const ledger = ledgerOf(job);
    for (const item of queueOf(readSeen(ledger))) {
      recordDropped(ledger, item, why, now(), sig);
      appendRow(ledger, {
        kind: 'changed', sig, at: now(), sha: item.sha, file: item.name, why,
        say: refusalWords('schedule-queue', 'dropped', { name: item.name, why }),
      });
    }
  }

  /** Remove a job's schedule (a cancel), writing the plain rows first. An edit never does (v1.100); old `edited` rows still read. @param {string} job @param {Schedule} cur */
  function removeSchedule(job, cur) {
    const sig = cur.specHash;
    dropQueue(job, sig, 'schedule-cancelled');
    appendRow(ledgerOf(job), { kind: 'cancelled', sig, at: now(), say: refusalWords('schedule-say', 'cancelled', {}) });
    rmSync(scheduleFileOf(job), { force: true });
  }

  /**
   * Every $0 check of a schedule change, shared by both clicks.
   * @param {any} body
   */
  function inspect(body) {
    /** @param {number} status @param {Record<string, any>} b */
    const reply = (status, b) => ({ ok: /** @type {false} */ (false), reply: { status, body: { ok: false, ...b } } });
    const runid = typeof body?.runid === 'string' ? body.runid : '';
    const job = (typeof body?.job === 'string' && SLUG_RE.test(body.job) ? body.job : null) ?? deps.jobOfRun(runid);
    if (!job || !SLUG_RE.test(job)) return reply(400, { refused: 'run', say: refusalWords('schedule-set', 'no-such-run', {}) });
    // by hand: a cancel reads nothing else (T3, never refused)
    if (body?.when === null) {
      const cur = readSchedule(job);
      return { ok: /** @type {true} */ (true), cancel: /** @type {true} */ (true), job, cur, words: SCHEDULE_WORDS.cancelWords, hash: cancelHash(job, cur) };
    }
    const green = greenFor(job);
    if (!green.ok) return reply(409, { refused: 'no-green-run', say: green.say });
    // the page sends the ticked days as {kind:'ticks', days, hour, minute}: the ONE owner maps them to the stored kind (a signed daily/weekdays/weekly keeps its hash)
    const when = body?.when?.kind === 'ticks' ? clockTriggerOfTicks(body.when.days, body.when.hour, body.when.minute) : null;
    if (when && !when.ok) return reply(400, { refused: 'bad-trigger', say: refusalWords('schedule-set', 'bad-trigger', { say: SCHEDULE_DAYS_SAY[when.why] }) });
    const tv = validateTrigger(when ? when.trigger : body?.when);
    if (!tv.ok) return reply(400, { refused: 'bad-trigger', say: refusalWords('schedule-set', 'bad-trigger', { say: tv.say }) });
    const { trigger } = tv;
    const pre = deps.startFrom(green.run.runid);
    if (!pre || !pre.ok) return reply(409, { refused: 'no-green-run', say: SCHEDULE_WORDS.notGreen });
    const rows = deps.rowsFor();
    const worker = findRow(rows, { provider: pre.spec.provider, baseUrl: pre.spec.baseUrl, model: pre.spec.model });
    // Model stays the green run's (T9): the card's model is the signed one, never an open box here
    const card = {
      inputs: body?.inputs, destination: body?.destination, capUsd: body?.capUsd, maxWallMs: body?.maxWallMs,
      model: pre.spec.model, ...(worker ? { provider: worker.envName } : {}),
    };
    const rv = validateReuseCard(card, { rows });
    if (!rv.ok) return reply(400, { refused: 'bad-card', say: refusalWords('schedule-set', 'bad-card', { error: rv.error }) });
    // the SAME Destination check the session start runs (never a copy), at both clicks: a fire that would be refused for its
    // Destination is never signed
    const destProblem = startDestinationProblem({ ...card, checkType: pre.spec.verdictType === 'soft-green' ? 'rubric' : 'deterministic' });
    if (destProblem !== null) return reply(400, { refused: 'bad-card', say: refusalWords('schedule-set', 'bad-destination', { problem: destProblem }) });
    const ip = parseInputs(card.inputs);
    // the ONE sign check (`triggerSignProblem`, shared with the New job card): a trigger this job is not offered (a file trigger on a repo or code job, I.3) is never signed, and a folder or file that cannot be watched is refused
    const first = ip.ok ? ip.inputs[0]?.value : '';
    const problem = triggerSignProblem(trigger, { existingCard: true, end: endNothingChanged, choices: scheduleChoicesOf({ spec: pre.spec, verdictType: pre.spec.verdictType, firstInput: first ?? '' }), firstInput: first ?? '' });
    if (problem !== null) return reply(400, { refused: 'bad-trigger', say: problem });
    const spec = buildReuseSpec(pre.spec, card, rows);
    spec.trigger = trigger;
    if (isTicketTrigger(trigger)) {
      // MCP + tickets piece 3: the look reads with the SIGNED tools. The job to be signed (the card's Inputs included) must be a Tickets MCP job whose tools include `list_issues`, and the
      // named Inputs line must be an issues list; the refusal is plain words at sign time, never a schedule that can never look
      const look = ticketLookOf(spec, trigger);
      if (!look.ok) return reply(400, { refused: 'bad-trigger', say: look.say });
    }
    const jv = validateJob(spec, { shellCapUsd: spec.budgetUsd });
    if (!jv.ok) return reply(400, { refused: 'bad-spec', say: refusalWords('schedule-set', 'spec-not-valid', { reds: jv.reds }) });
    if (workflowKey(spec) !== green.key) return reply(400, { refused: 'bad-spec', say: refusalWords('schedule-set', 'spec-not-the-good-run', {}) });
    let monthlyNote = null;
    try {
      const room = checkMonthlyRoom({ capUsd: spec.budgetUsd, home: deps.home, sessionsRoot: deps.sessionsRoot, now });
      const refusal = monthlyRefusalText(room);
      if (refusal) monthlyNote = refusalWords('schedule-set', 'monthly-note', { refusal });
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      monthlyNote = /** @type {Error} */ (e).message;
    }
    // an absolute Destination (a plain-files job's per-run folder) is not in the spec, so it rides on the schedule and in the hash the
    // two clicks bind: changing it between the clicks is a stale hash. The signature (`hash`) stays the spec's own.
    const destination = typeof card.destination === 'string' && /^(\/|[a-zA-Z]:[\\/])/.test(card.destination.trim()) ? card.destination.trim() : null;
    return {
      ok: /** @type {true} */ (true), cancel: /** @type {false} */ (false), job, trigger, spec, key: green.key, originRunid: green.run.runid,
      inputsText: typeof card.inputs === 'string' ? card.inputs : '', words: scheduledWords(trigger, userHome), hash: jobSpecHash(spec), monthlyNote,
      destination, bind: destination === null ? jobSpecHash(spec) : jobSpecHash({ spec, destination }),
      cur: readSchedule(job),
    };
  }

  /** the hash a cancel's second click carries: binds the job and the signing it removes @param {string} job @param {Schedule|null} cur */
  function cancelHash(job, cur) {
    return jobSpecHash({ cancel: job, of: cur ? cur.specHash : null });
  }

  /** Does a re-sign keep the same kind and the same folder/file (so the queue is carried over)? @param {Schedule|null} cur @param {import('../trigger.js').Trigger} next */
  function sameTarget(cur, next) {
    const a = cur?.trigger;
    if (!a || !isFileTrigger(a) || !isFileTrigger(next) || a.kind !== next.kind) return false;
    return a.kind === 'new-file' ? a.folder === /** @type {any} */ (next).folder : a.path === /** @type {any} */ (next).path;
  }

  /**
   * Is a run of this job live, or a start in progress? Reads the run list ONCE and asks `runIsAlive` of this job's rows;
   * a run waiting at its review door has ended (its pid is gone), so it is NOT busy (T7). Carries the pid-reuse guard.
   * @param {string} job
   */
  function busy(job) {
    const rows = (deps.runRows ? deps.runRows() : readRunList({ home: deps.home }).rows).filter((r) => r && r.job === job);
    const t = starting.get(job);
    if (t !== undefined) {
      if (now() - t >= STARTING_MS || rows.some((r) => Date.parse(r.at) >= t)) starting.delete(job);
      else return true;
    }
    return rows.some((r) => runnerAlive(r, now()));
  }

  /**
   * The schedule and what the ledger says about it, as DATA: armed under the CURRENT signing, the next slot (clock kinds),
   * the last outcome (rows with `sig` equal to the current signing, never a wall-clock compare, T19). No green gate.
   * @param {string} job
   */
  function stateOf(job) {
    const schedule = readSchedule(job);
    if (!schedule) return { schedule: null, trigger: null, armed: false, armedAt: null, waiting: false, nextSlotMs: null, lastOutcome: null, retryInMs: null, gaveUp: null, lookProblem: null };
    const rows = withoutReleased(readLedger(ledgerOf(job)).rows).filter((r) => r.sig === schedule.specHash);
    const armed = armedRowOf(rows);
    const outcomes = rows.filter((r) => OUTCOME_KINDS.includes(r.kind));
    return {
      schedule, trigger: schedule.trigger, armed: armed !== undefined, armedAt: armed ? armed.at : null, waiting: waitingRowOf(rows) !== null,
      nextSlotMs: isClockTrigger(schedule.trigger) && armed ? nextSlot(/** @type {any} */ (schedule.trigger), now()) : null,
      lastOutcome: outcomes.length > 0 ? outcomes[outcomes.length - 1] : null,
      retryInMs: (() => { const w = installWait.get(job); return w && w.until > now() ? w.until - now() : null; })(),
      gaveUp: pausedRow(rows),
      // R9 (fwd 9b.3): the cause when the newest look of a ticket schedule could not read (pass locked, a server error), else null; a later look that reads clears it
      lookProblem: schedule.trigger.kind === 'new-ticket' ? lookProblemOf(readSeen(ledgerOf(job), schedule.specHash)) : null,
    };
  }

  /**
   * RULED 2026-10-15: the `gave-up` row that pauses a schedule, or null. Read from the ledger (a restart does not resume trying): the
   * newest of the `gave-up` / `resumed` rows of the CURRENT signing is a `gave-up`. A re-sign writes `resumed` (so an identical re-sign unpauses too).
   * @param {import('../triggerledger.js').LedgerRow[]} rows the live rows of the current signing
   */
  function pausedRow(rows) {
    const marks = rows.filter((r) => r.kind === 'gave-up' || r.kind === 'resumed');
    const last = marks.length > 0 ? marks[marks.length - 1] : null;
    return last !== null && last.kind === 'gave-up' ? last : null;
  }

  /** Is this job's schedule paused (it gave up)? @param {string} job */
  function paused(job) {
    const schedule = readSchedule(job);
    if (!schedule) return false;
    return pausedRow(withoutReleased(readLedger(ledgerOf(job)).rows).filter((r) => r.sig === schedule.specHash)) !== null;
  }

  /**
   * The newest fire of the CURRENT signing: a `started` row or one that started nothing (`busy`, `monthly-exhausted`, `refused`), or null.
   * @param {string} job @param {Schedule} schedule
   */
  function lastFireRow(job, schedule) {
    const rows = withoutReleased(readLedger(ledgerOf(job)).rows).filter((r) => r.sig === schedule.specHash && FIRE_KINDS.includes(r.kind));
    return rows.length > 0 ? rows[rows.length - 1] : null;
  }

  /** @type {Map<string, {key: string, green: ReturnType<typeof greenFor>}>} */
  const greenMemo = new Map();
  /**
   * `greenFor`, memoised on the job's run-list state (each of its spines' size and mtime), so the Run tab's poll does not
   * re-parse every run of the job each time. A finished run changes its spine, so the key moves and the gate is asked again.
   * @param {string} job @param {Set<string>} [skip] see {@link greenFor}; part of the memo key
   */
  function cachedGreen(job, skip) {
    const rows = (deps.runRows ? deps.runRows() : readRunList({ home: deps.home }).rows).filter((r) => r && r.job === job);
    const key = `${rows.map((r) => {
      try { const st = statSync(r.spine); return `${r.runid}:${st.size}:${st.mtimeMs}`; } catch { return `${r.runid}:gone`; }
    }).join('|')}#${skip ? [...skip].sort().join(',') : ''}`;
    const hit = greenMemo.get(job);
    if (hit && hit.key === key) return hit.green;
    const green = greenFor(job, skip);
    greenMemo.set(job, { key, green });
    return green;
  }

  return {
    /** The starter is built after the author routes (which need this door), so it is attached here. @param {Starter} s */
    attachStarter(s) { starter = s; },

    busy,
    paused,

    /**
     * RULED 2026-10-15 (v1.104): the fires that started NOTHING (busy, month used up, refused) of ALL signings of the job's schedule
     * (the job's ledger is the job's, so every signing's rows are in it; cancelled-and-set-again rows stay). Newest first. Lines are
     * `MM/DD HH:MM  <words>`. The caller shows the first 7 and counts them all.
     * @param {string} job
     * @returns {{at: number, line: string}[]}
     */
    skippedFor(job) {
      if (!SLUG_RE.test(job)) return [];
      return withoutReleased(readLedger(ledgerOf(job)).rows).map((r, i) => ({ r, i }))
        .filter(({ r }) => r.kind === 'busy' || r.kind === 'monthly-exhausted' || r.kind === 'refused')
        .sort((a, b) => (Number(b.r.at) - Number(a.r.at)) || (b.i - a.i))
        .map(({ r }) => ({ at: Number(r.at), line: `${dateTimeWords(Number(r.at))}  ${skippedWords(r)}` }));
    },

    /**
     * How many lines of the job's ledger could not be read (a torn append); they are left out of `skippedFor` and the card says so.
     * @param {string} job
     * @returns {number}
     */
    skippedLines(job) {
      return SLUG_RE.test(job) ? readLedger(ledgerOf(job)).skipped : 0;
    },

    /**
     * One fire, in this order (T15): inside a refused start's wait nothing; busy, then monthly, then wouldAccept, then the starter (which calls `beforeSpawn`, the
     * ONE consuming row, only after every "no" is behind it). Each outcome is ONE row in ledger.jsonl, told once per
     * `key|outcome|why` (read back from disk, so a restart does not repeat it). RULED 2026-10-14: a busy, monthly or refused
     * fire consumes NOTHING, so the next tick tries again; a spawn error after `beforeSpawn` writes a `released` row (bounded).
     * @param {string} job
     * @param {{kind: 'clock', slot: number, catchUp: boolean, missed: number} | {kind: 'file', path: string, sha: string, size?: number} | {kind: 'ticket', number: number, sha: string, why?: string, anyway?: boolean}} cause
     * @param {{beforeSpawn?: () => void, busy?: boolean}} [hooks] `busy` = the scheduler's one read of the run list this tick
     * @returns {Promise<{outcome: 'busy'|'monthly-exhausted'|'refused'|'started', why?: string, told: boolean, sessionId?: string}>}
     */
    async fire(job, cause, hooks = {}) {
      const schedule = readSchedule(job);
      if (!schedule || !starter) return { outcome: 'refused', why: refusalWords('schedule-fire', 'no-schedule', {}), told: false };
      const sig = schedule.specHash;
      const ledger = ledgerOf(job);
      const key = cause.kind === 'clock' ? String(cause.slot) : cause.sha;
      const consumeId = cause.kind === 'clock' ? `fire:${cause.slot}` : `ran:${cause.sha}`;
      const base = cause.kind === 'file' ? { file: cause.path, sha: cause.sha }
        : cause.kind === 'ticket' ? { ticket: cause.number, sha: cause.sha } : { slot: cause.slot, catchUp: cause.catchUp, missed: cause.missed };
      /** @param {'busy'|'monthly-exhausted'|'refused'} outcome @param {string} why @param {Record<string, unknown>} [extra] */
      const told = (outcome, why, extra = {}) => {
        const tag = `${key}|${outcome}|${why}`;
        const seen = readLedger(ledger).rows.some((r) => r.told === tag);
        if (!seen) appendRow(ledger, { kind: outcome, sig, at: now(), told: tag, key, ...base, why, ...extra });
        return { outcome, why, told: !seen };
      };
      if (paused(job)) return { outcome: 'refused', why: refusalWords('schedule-fire', 'gave-up', {}), told: false };
      // RULED 2026-10-15, widened 2026-12-04 to every refused start: inside a wait nothing is read or written (no run list, no spines, no copy, no install). `busy` and `monthly-exhausted` never wait.
      if (waitsFor(job, key)) return { outcome: 'refused', why: /** @type {{why: string}} */ (installWait.get(job)).why, told: false };
      /**
       * THE back-off ladder (one owner): a refusal that consumed nothing waits the next step, and gives up when the wait would pass the give-up time.
       * Told once; the give-up is ONE `gave-up` row written after the refusal row, so it is the newest outcome (the paused ledger state stops every later fire). @param {string} why
       */
      const refuse = (why) => {
        const prev = installWait.get(job)?.key === key ? installWait.get(job) : undefined; // a different cause starts its own ladder
        const count = (prev?.count ?? 0) + 1;
        const firstAt = prev?.firstAt ?? now();
        const step = installSteps[count - 1];
        let gave = false;
        if (step === undefined || now() + step - firstAt > giveUpMs) { installWait.delete(job); gave = true; }
        else installWait.set(job, { key, count, firstAt, until: now() + step, why });
        const out = told('refused', why);
        if (gave) appendRow(ledger, { kind: 'gave-up', sig, at: now(), key, ...base, why });
        return out;
      };
      if (hooks.busy ?? busy(job)) return told('busy', refusalWords('schedule-fire', 'busy', {}));
      try {
        const room = checkMonthlyRoom({ capUsd: schedule.spec.budgetUsd, home: deps.home, sessionsRoot: deps.sessionsRoot, now });
        if (!room.ok) {
          return told('monthly-exhausted', refusalWords('schedule-fire', 'monthly-exhausted', {}), { leftUsd: room.leftUsd, needUsd: schedule.spec.budgetUsd, atLeast: room.atLeast === true });
        }
      } catch (e) {
        if (!(e instanceof ConfigError)) throw e;
        return told('refused', refusalWords('schedule-fire', 'monthly-config', { message: e.message }));
      }
      // already consumed (a live `fire`/`ran` row, e.g. given up on after releases): never start it a second time
      if (readLedger(ledger).rows.length > 0 && withoutReleased(readLedger(ledger).rows).some((r) => r.id === consumeId && (cause.kind !== 'ticket' || r.sig === sig))) {
        return { outcome: 'refused', why: refusalWords('schedule-fire', 'already-started', {}), told: false };
      }
      const accept = starter.wouldAccept(job, cause);
      if (!accept.ok) return refuse(accept.why);
      const beforeSpawn = hooks.beforeSpawn ?? (() => {
        if (cause.kind === 'file') recordRan(ledger, { sha: cause.sha, path: cause.path, size: cause.size ?? 0 }, now(), sig);
        else if (cause.kind === 'ticket') recordTicketRan(ledger, sig, { sha: cause.sha, name: `#${cause.number}` }, now());
        else recordFire(ledger, { fire: true, slot: cause.slot, catchUp: cause.catchUp, missed: cause.missed }, now(), sig);
      });
      starting.set(job, now());
      const r = await starter.start(job, cause, { beforeSpawn });
      if (r.ok) {
        installWait.delete(job);
        appendRow(ledger, { kind: 'started', sig, at: now(), key, ...base, sessionId: r.sessionId, specHash: r.specHash });
        return { outcome: 'started', told: true, sessionId: r.sessionId };
      }
      starting.delete(job);
      if (r.consumed) {
        // a spawn error AFTER the consuming row: release it so the slot or file is retryable, a bounded number of times
        const releases = readLedger(ledger).rows.filter((x) => x.kind === 'released' && x.of === consumeId).length;
        if (releases < MAX_RELEASES) {
          appendRow(ledger, { kind: 'released', of: consumeId, sig, at: now(), why: r.why });
          return told('refused', lateRefusalWords(r.why, releases, MAX_RELEASES));
        }
        return told('refused', lateRefusalWords(r.why, releases, MAX_RELEASES));
      }
      return refuse(r.why);
    },

    /**
     * True while a job's fire for this cause key (a file's or ticket's sha, a clock slot) sits inside a refused start's wait: the scheduler asks before it re-reads the queued file or the run list.
     * @param {string} job @param {string} key
     * @returns {boolean}
     */
    waiting(job, key) {
      return waitsFor(job, key);
    },

    /**
     * R7, am3 (fwd M13 am3): "Run it anyway" on a ticket while the job's ticket schedule is still OFF (signed with the job, waiting for its first green run): start that ticket's run at
     * once, by hand, with the job's normal cap, after the same busy / monthly / would-accept checks a fire makes. `null` = not this door's case (no ticket schedule, or it is on: the queue
     * takes it, R8). Else `{ok, say}`; a refusal starts nothing and spends $0. It writes NO ledger row: a skipped run never arms the schedule, a green one does (`armFor`).
     * `fromRun` (am3, no ticket schedule at all): the skipped run whose saved signed job is started instead of a schedule's.
     * @param {{job: string, number: number, fromRun?: string}} a
     * @returns {Promise<{ok: boolean, say: string}|null>}
     */
    async startAnyway({ job, number, fromRun }) {
      if (!SLUG_RE.test(job)) return null;
      /** @type {any} */
      let spec;
      if (fromRun === undefined) {
        const schedule = readSchedule(job);
        if (!schedule || !isTicketTrigger(schedule.trigger) || !stateOf(job).waiting || !starter) return null;
        spec = schedule.spec;
      } else {
        // am3 with NO ticket schedule: the signed job is the skipped run's own (its session's saved copy, read through the one `startFrom`)
        if (!starter) return null;
        const pre = deps.startFrom(fromRun);
        if (!pre || !pre.ok) return { ok: false, say: refusalWords('ticket-run', 'job-unreadable', { error: pre?.error }) };
        spec = pre.spec;
      }
      if (!Number.isSafeInteger(number) || number < 1) return { ok: false, say: refusalWords('ticket-run', 'bad-number', {}) };
      if (busy(job)) return { ok: false, say: refusalWords('ticket-run', 'busy', {}) };
      try {
        const room = checkMonthlyRoom({ capUsd: spec.budgetUsd, home: deps.home, sessionsRoot: deps.sessionsRoot, now });
        if (!room.ok) return { ok: false, say: refusalWords('ticket-run', 'no-room', {}) };
      } catch (e) {
        if (!(e instanceof ConfigError)) throw e;
        return { ok: false, say: refusalWords('schedule-fire', 'monthly-config', { message: e.message }) };
      }
      const cause = { kind: /** @type {const} */ ('ticket'), number, sha: `ticket:${number}`, byHand: true, ...(fromRun === undefined ? {} : { fromRun }) };
      const accept = starter.wouldAccept(job, cause);
      if (!accept.ok) return { ok: false, say: accept.why };
      starting.set(job, now());
      const r = await starter.start(job, cause);
      if (!r.ok) { starting.delete(job); return { ok: false, say: r.why }; }
      return { ok: true, say: fromRun === undefined ? refusalWords('schedule-say', 'ticket-started-off', { number }) : refusalWords('schedule-say', 'ticket-started', { number }) };
    },

    /**
     * R8 (piece 4, `POST /api/author/ticket-anyway`): the ONE door of "Run it anyway" once the person has given a reason (the route checks it). A ticket schedule that is still OFF starts that
     * ticket's run at once ({@link startAnyway}, by hand, no row); one that is ON takes ONE `arrived` row with the reason and `anyway: true` ({@link recordAnyway}), and the queue starts it
     * with `--anyway` under the job's normal cap. A job with NO ticket schedule (am3: for a first ticket this is the only way to run it) starts at once from the skipped run's own saved signed job
     * (`runid`, the grid's skipped row, through the one `startFrom` and the one starter); with no readable job there, or no `runid`, it is refused in words and nothing is written.
     * @param {{job: string, number: number, reason: string, runid?: string}} a
     * @returns {Promise<{ok: boolean, say: string, started?: boolean}>}
     */
    async arriveAnyway({ job, number, reason, runid }) {
      const schedule = SLUG_RE.test(job) ? readSchedule(job) : null;
      if ((!schedule || !isTicketTrigger(schedule.trigger)) && SLUG_RE.test(job) && typeof runid === 'string' && runid !== '') {
        const r = await this.startAnyway({ job, number, fromRun: runid });
        if (r === null) return { ok: false, say: refusalWords('ticket-run', 'not-started-now', {}) };
        return { ok: r.ok, say: r.say, ...(r.ok ? { started: true } : {}) };
      }
      if (!schedule || !isTicketTrigger(schedule.trigger)) return { ok: false, say: refusalWords('ticket-run', 'no-ticket-schedule', { job }) };
      if (stateOf(job).waiting) {
        const r = await this.startAnyway({ job, number });
        if (r === null) return { ok: false, say: refusalWords('ticket-run', 'not-started-now', {}) };
        return { ok: r.ok, say: r.say, ...(r.ok ? { started: true } : {}) };
      }
      const r = recordAnyway(ledgerOf(job), schedule.specHash, { number, reason }, now());
      return r.ok ? { ok: true, say: refusalWords('schedule-say', 'ticket-queued', { number }) } : { ok: false, say: r.say };
    },

    greenFor,
    armFor,
    readSchedule,
    ledgerOf,

    /**
     * A failure the scheduler met on a job (a folder that went away, a file refused), written as ONE `refused` row per
     * `tag`, read back from disk so a restart does not repeat it (T13). Returns whether it wrote.
     * @param {string} job @param {string} sig @param {string} tag @param {string} why
     */
    tellOnce(job, sig, tag, why) {
      const ledger = ledgerOf(job);
      const key = `scheduler|${tag}`;
      if (readLedger(ledger).rows.some((r) => r.told === key)) return false;
      appendRow(ledger, { kind: 'refused', sig, at: now(), told: key, why });
      return true;
    },

    /** Click 1. All $0 checks; signs and writes nothing; returns `{words, hash, monthlyNote}`. @param {any} body */
    prepare(body) {
      const s = inspect(body);
      if (!s.ok) return s.reply;
      return { status: 200, body: { ok: true, job: s.job, words: s.words, hash: s.cancel ? s.hash : s.bind, monthlyNote: s.cancel ? null : s.monthlyNote, cancel: s.cancel } };
    },

    /** Click 2, carrying the hash it was shown. $0: no drafter, no run. @param {any} body */
    set(body) {
      const s = inspect(body);
      if (!s.ok) return s.reply;
      if (typeof body.hash !== 'string' || body.hash !== (s.cancel ? s.hash : s.bind)) return { status: 409, body: { ok: false, refused: 'stale-hash', say: SCHEDULE_WORDS.stale } };
      if (s.cancel) {
        if (s.cur) removeSchedule(s.job, s.cur);
        return { status: 200, body: { ok: true, job: s.job, cancelled: true, words: SCHEDULE_WORDS.cancelWords } };
      }
      const cur = s.cur;
      const keep = sameTarget(cur, s.trigger);
      if (cur && !keep && (isFileTrigger(cur.trigger) || isTicketTrigger(cur.trigger))) dropQueue(s.job, jobSpecHash(s.spec), 'schedule-changed');
      /** @type {Schedule} */
      const schedule = {
        job: s.job, trigger: s.trigger, spec: s.spec, specHash: s.hash, workflowKey: s.key, originRunid: s.originRunid,
        inputsText: s.inputsText, ...(s.destination === null ? {} : { destination: s.destination }), signedBy: userInfo().username, signedAt: new Date(now()).toISOString(),
      };
      writeSchedule(s.job, schedule);
      appendRow(ledgerOf(s.job), { kind: 'signed', sig: s.hash, at: now() });
      // a re-sign of a schedule that gave up unpauses it (the same signature included) and starts the install waits over
      if (paused(s.job)) appendRow(ledgerOf(s.job), { kind: 'resumed', sig: s.hash, at: now() });
      installWait.delete(s.job);
      let armed = true; let say = null;
      try { armFor(s.job, schedule, { baseline: !keep }); } catch (e) { armed = false; say = refusalWords('schedule-sign', 'not-armed', { message: /** @type {Error} */ (e).message }); }
      return { status: 200, body: { ok: true, job: s.job, words: s.words, hash: s.hash, armed, ...(say ? { say } : {}) } };
    },

    /**
     * R7 (piece 9, hamr: schedule exactly like fwd): the New job card's Sign & run signs the schedule WITH the job, written OFF. It writes `schedule.json`, a `signed` row and a `waiting`
     * row that remembers the runs the job already had (`before`): only a run that began after this turns the schedule on (`armFor`, the one turn-on), and a skipped run never does.
     * Nothing looks or fires while it waits. $0. A refusal names why and writes nothing. The job is the one just signed, so a job that already has a schedule is refused (the two-click door edits it).
     * @param {{spec: any, specHash: string, trigger: unknown, inputsText: string, destination?: string|null}} o `spec` = the signed spec WITH its `trigger`; `specHash` = the hash the person signed (it must be the spec's own)
     * @returns {{ok: true, hash: string}|{ok: false, say: string}}
     */
    signWithJob(o) {
      const job = o.spec?.job;
      if (typeof job !== 'string' || !SLUG_RE.test(job)) return { ok: false, say: refusalWords('schedule-sign', 'no-name', {}) };
      const tv = validateTrigger(o.trigger);
      if (!tv.ok) return { ok: false, say: refusalWords('schedule-sign', 'bad-trigger', { say: tv.say }) };
      // the ONE sign check, as the existing card's clicks run it: offered for this Flow and Check type, not a repo, a folder or file that can be watched
      const problem = triggerSignProblem(tv.trigger, {
        end: endNothingSigned, choices: scheduleChoicesOf({ newCard: true, flowType: o.spec?.flowType, verdictType: o.spec?.verdictType }), firstInput: o.spec?.inputs?.[0]?.value ?? '',
      });
      if (problem !== null) return { ok: false, say: problem };
      if (readSchedule(job)) return { ok: false, say: refusalWords('schedule-sign', 'already-has-schedule', { job }) };
      if (isTicketTrigger(tv.trigger)) {
        const look = ticketLookOf(o.spec, tv.trigger);
        if (!look.ok) return { ok: false, say: look.say };
      }
      const hash = jobSpecHash(o.spec);
      if (hash !== o.specHash) return { ok: false, say: refusalWords('schedule-sign', 'copy-changed', {}) };
      const before = (deps.runRows ? deps.runRows() : readRunList({ home: deps.home }).rows).filter((r) => r && r.job === job).map((r) => String(r.runid));
      /** @type {Schedule} */
      const schedule = {
        job, trigger: tv.trigger, spec: o.spec, specHash: hash, workflowKey: workflowKey(o.spec), originRunid: '',
        inputsText: o.inputsText, ...(typeof o.destination === 'string' && o.destination !== '' ? { destination: o.destination } : {}), signedBy: userInfo().username, signedAt: new Date(now()).toISOString(),
      };
      writeSchedule(job, schedule);
      appendRow(ledgerOf(job), { kind: 'signed', sig: hash, at: now() });
      appendRow(ledgerOf(job), { kind: 'waiting', sig: hash, at: now(), before });
      installWait.delete(job);
      return { ok: true, hash };
    },

    /** Cancel a job's schedule, never refused. @param {string} job @returns {boolean} there was one */
    cancel(job) {
      const cur = SLUG_RE.test(job) ? readSchedule(job) : null;
      installWait.delete(job);
      if (!cur) { rmSync(scheduleFileOf(job), { force: true }); return false; }
      removeSchedule(job, cur);
      return true;
    },

    /** Every job with a schedule.json: `{job, dir, schedule}`. One readdir; nothing else read when there is none. */
    scan() {
      /** @type {{job: string, dir: string, schedule: Schedule}[]} */
      const out = [];
      let names = [];
      try { names = readdirSync(triggersRoot); } catch { return out; }
      for (const job of names) {
        if (!SLUG_RE.test(job)) continue;
        const schedule = readSchedule(job);
        if (schedule) out.push({ job, dir: dirOf(job), schedule });
      }
      return out;
    },

    /**
     * What a card shows of a job's schedule, as DATA (no words): the trigger, whether it is armed under the CURRENT
     * signing, the next slot (clock kinds), the last outcome (rows under the current signing only, never a wall-clock
     * compare, T19), whether the job has a green run, and the refusal sentence when it has none.
     * @param {string} job
     */
    read(job) {
      if (!SLUG_RE.test(job)) return null;
      const green = greenFor(job);
      return { job, hasGreen: green.ok, refusal: green.ok ? null : green.say, ...stateOf(job) };
    },

    stateOf,
    /** is this job's schedule signed with its job and still off? (the Audit and Job tab read it) @param {string} job */
    isWaiting(job) { return SLUG_RE.test(job) && stateOf(job).waiting; },
    userHome,

    /**
     * What the Run tab shows of a job's schedule (A.12: one read of the schedule files and the ledger; the green gate is
     * memoised per run-list state, so a poll never re-parses every run). The SERVER decides: `scheduled` shows Cancel /
     * modify, else `canSchedule` shows Schedule run, else no button. `fromRunid` = the green run the card opens from. `waitingRunNo` = the job's newest run when it waits
     * for the person's Accept (the next scheduled run does NOT wait for it, T7).
     * @param {string} job @param {{waitingRunNo?: number|null}} [o]
     */
    view(job, o = {}) {
      if (!SLUG_RE.test(job)) return null;
      const st = stateOf(job);
      if (!st.schedule) {
        const g = cachedGreen(job);
        return { scheduled: false, canSchedule: g.ok, words: SCHEDULE_WORDS, ...(g.ok ? { fromRunid: g.run.runid } : {}) };
      }
      // R7: signed with the job and still off - the grey line says so, whatever else is true of a schedule that has not started
      const next = st.waiting ? { text: SCHEDULE_WORDS.waiting, red: false } : scheduledNextFor({
        trigger: st.schedule.trigger, armed: st.armed, nextSlotMs: st.nextSlotMs, lastOutcome: st.lastOutcome, waitingRunNo: o.waitingRunNo ?? null, now: now(), retryInMs: st.retryInMs, gaveUp: st.gaveUp, lookProblem: st.lookProblem,
      });
      const last = lastFireRow(job, st.schedule);
      const nextWords = st.waiting ? SCHEDULE_WORDS.waiting : !st.armed ? 'next: not armed yet' : isClockTrigger(st.schedule.trigger)
        ? (st.nextSlotMs === null ? 'next: not armed yet' : `next ${nextSlotShort(st.nextSlotMs)}`)
        : (st.schedule.trigger.kind === 'new-ticket' ? 'next: waiting for a new ticket' : st.schedule.trigger.kind === 'new-file' ? 'next: waiting for a new file' : 'next: waiting for the file to change');
      // hamr 2026-10-15: only a refusal that is not retrying, the give-up and a used-up month are problems (red); busy and an install back-off are not
      let problem = false;
      let ended = nextWords;
      if (st.gaveUp !== null) { problem = true; ended = SCHEDULE_WORDS.problemNext; }
      else if (last !== null && last.kind === 'monthly-exhausted' && sameMonthAs(last.at, now())) { problem = true; ended = SCHEDULE_WORDS.monthNext; }
      else if (st.lookProblem !== null && !st.waiting) { problem = true; ended = `last look ${dateTimeWords(st.lookProblem.at)} · ${lookProblemWords(st.lookProblem)}`; }
      else if (last !== null && last.kind === 'refused') {
        if (typeof st.retryInMs === 'number') ended = retryNextWords(st.retryInMs);
        else { problem = true; ended = SCHEDULE_WORDS.problemNext; }
      }
      return {
        scheduled: true, canSchedule: false, words: SCHEDULE_WORDS, fromRunid: st.schedule.originRunid,
        text: scheduledWords(st.schedule.trigger, userHome), next: next.text, nextRed: next.red, waiting: st.waiting,
        // aligned with fwdloop M9 am7: the SCHEDULE row's second line is put together by the server from these
        lastRow: last, problem, nextWords: ended, accept: o.waitingRunNo !== undefined && o.waitingRunNo !== null,
      };
    },

    /**
     * The schedule card's data for `start-from?mode=schedule`: the current schedule in the When field's own terms, the
     * words, the refusal that disables the field (a job with no good run and no schedule), and the edit note.
     * Cancel is never refused, so a scheduled job is never disabled here.
     * @param {string} job
     */
    cardFor(job) {
      const st = stateOf(job);
      const green = st.schedule ? null : cachedGreen(job);
      const t = st.schedule ? st.schedule.trigger : null;
      // the ONE list of choices this job gets (`scheduleChoicesOf`); the page shows exactly it
      const specNow = st.schedule ? st.schedule.spec : (green && green.ok ? green.run.spec : null);
      return {
        scheduled: st.schedule !== null, trigger: withTicks(t), now: t ? [scheduledWords(t, userHome), st.waiting ? SCHEDULE_WORDS.waiting : null].filter(Boolean).join(' · ') : null,
        refusal: green && !green.ok ? green.say : null,
        choices: scheduleChoicesOf({ spec: specNow, verdictType: specNow?.verdictType, firstInput: specNow?.inputs?.[0]?.value ?? '', current: t }),
        words: SCHEDULE_WORDS,
      };
    },

    /**
     * RULED 2026-10-15: the jobs whose schedule gave up, for the runs list's Needs you section (the SERVER decides; the page works out nothing):
     * `[{job, pill: 'Check', words, at: 'MM/DD HH:MM', runId}]`, newest give-up first. `runId` = the job's HEAD run by time. Never ages out.
     * @param {Map<string, string|null>|Record<string, string|null>} heads
     */
    listGaveUp(heads) {
      const headOf = (/** @type {string} */ job) => (heads instanceof Map ? heads.get(job) : heads[job]) ?? null;
      const out = [];
      for (const { job } of this.scan()) {
        try {
          const g = stateOf(job).gaveUp;
          if (!g) continue;
          const at = typeof g.at === 'number' ? g.at : now();
          out.push({ job, pill: SCHEDULE_WORDS.gaveUpPill, words: String(g.why ?? ''), at: gaveUpDateWords(at), runId: headOf(job), _ms: at });
        } catch { /* unreadable: absent */ }
      }
      out.sort((x, y) => y._ms - x._ms || (x.job < y.job ? -1 : 1));
      return out.map(({ _ms, ...rest }) => rest);
    },

    /**
     * The Scheduled section of the runs list: `[{job, at, in, words, runId}]`, soonest first; a file trigger (no clock
     * time) after those that have one, by name. `heads` = job -> its HEAD run id by time (summarizeJobs), so the click
     * opens the job's newest run, never "the first in server order". A job that cannot be read is absent.
     * @param {Map<string, string|null>|Record<string, string|null>} heads
     */
    listScheduled(heads) {
      const nowMs = now();
      const headOf = (/** @type {string} */ job) => (heads instanceof Map ? heads.get(job) : heads[job]) ?? null;
      const out = [];
      for (const { job, schedule } of this.scan()) {
        try {
          const st = stateOf(job);
          const when = st.nextSlotMs;
          out.push({
            job, at: when === null ? null : nextTimeWords(when, nowMs), in: when === null ? null : nextInWords(when, nowMs),
            words: scheduledWords(schedule.trigger, userHome), runId: headOf(job), _ms: when,
          });
        } catch { /* unreadable: absent */ }
      }
      out.sort((x, y) => (x._ms === null ? 1 : 0) - (y._ms === null ? 1 : 0) || (x._ms ?? 0) - (y._ms ?? 0) || (x.job < y.job ? -1 : x.job > y.job ? 1 : 0));
      return out.map(({ _ms, ...rest }) => rest);
    },
  };
}
