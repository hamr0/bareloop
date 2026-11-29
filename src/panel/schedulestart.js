// T Part 4 (PANEL-BUILD.md T addendum, C.4): the ONE starter of a scheduled run. A scheduled fire is exactly a Reuse the
// person did not click: it goes through the SAME start path as `POST /api/author/start` (`startSession`, which proves the
// Inputs at $0, prepares the copy, runs signing gates 1-3) and the SAME `signRun` (the only function that spawns a run).
//   wouldAccept(job, cause)  cheap, $0, no copy, no session: would a start go through?
//   start(job, cause, hooks) runs the session to `prepared`, THEN calls hooks.beforeSpawn (the consuming row), writes
//                            trigger.json (wx), then signRun with --review-door. Returns {ok, ...} and never throws.
// RULED 2026-10-14 (retry when back up): everything that can say "no" says it BEFORE beforeSpawn, so a refusal consumes
// nothing. Only a spawn error comes after it; the caller then writes a `released` row (schedules.fire).
// Rewritten from fwdloop src/panel/authorstart.js `start` (the trigger.json `wx` write before the spawn); where fwd
// writes `ran` before the starter answers, the starter now answers first (T16).
import {
  existsSync, readFileSync, rmSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { jobSpecHash, workflowKey } from '../job.js';
import { parseInputs } from '../jobblock.js';
import { judgePick, keyValueOf } from '../providerrows.js';
import { recheck } from '../triggerfiles.js';
import { scheduledWords } from '../schedulewords.js';
import { withoutNotSpent } from '../refusalwords.js';
import { signRun } from './authorroutes.js';
import { startDestinationProblem } from './authorsession.js';
import { removePrRef } from '../worktree.js';

/** how long a headless session may take to reach `prepared` (copy, install, signing gates) */
export const PREPARE_TIMEOUT_MS = 20 * 60_000;
/** how long the starter listens for a child that refuses at once (run-u checks its spec and approve hash first thing) */
export const CHILD_GRACE_MS = 1500;

/**
 * The Destination a fire's session is given: the one the schedule was signed with (a plain-files job's per-run folder, which the
 * spec does not hold), else the ONE Destination record's value (`fallback`: the Reuse prefill reads it from source.json). @param {any} schedule @param {any} spec @param {string|undefined} fallback
 */
function destinationOf(schedule, spec, fallback) {
  if (typeof schedule.destination === 'string' && schedule.destination !== '') return schedule.destination;
  if (typeof fallback === 'string' && fallback !== '') return fallback;
  // no record exists yet (a by-hand start of a job that never ran: its schedule was signed on the card): the signed fence is what the new run's record is CREATED from, never shown as Destination
  return Array.isArray(spec.writeScope) ? spec.writeScope.join(', ') : fallback;
}

/**
 * The spec one fire runs: the signed schedule's spec; for a file cause, Inputs line 1 is the arriving file. Every other
 * field must be deep-equal and the workflow key unchanged (F.4): the person signed the SCHEDULE, each fire's hash is
 * derived by code. A clock fire's spec equals the signed spec byte for byte (same hash).
 * @param {{spec: any, specHash: string, workflowKey: string}} schedule
 * A TICKET fire leaves the spec UNCHANGED (hash equal, like a clock fire): the ticket number is per run, never signed, and rides on argv (`--ticket N`).
 * @param {{kind: 'clock'}|{kind: 'file', path: string}|{kind: 'ticket'}} cause
 * @returns {{ok: true, spec: any, hash: string}|{ok: false, why: string}}
 */
export function perFireSpec(schedule, cause) {
  if (jobSpecHash(schedule.spec) !== schedule.specHash) return { ok: false, why: 'The saved schedule no longer matches what you signed. Nothing started.' };
  const spec = JSON.parse(JSON.stringify(schedule.spec));
  if (cause.kind === 'file') {
    // the card text is `label: value` lines: a name holding a line break would read back as ANOTHER Inputs line, and edge whitespace
    // is trimmed to a path that does not exist (a leading space in the file name sits mid-path and is harmless). Refused with its reason, never rewritten.
    if (/[\r\n]/.test(cause.path) || cause.path !== cause.path.trim()) {
      return { ok: false, why: `The file name ${JSON.stringify(cause.path)} has a line break or a space at its end, which the job form cannot carry. Rename the file. Nothing started.` };
    }
    const first = Array.isArray(spec.inputs) ? spec.inputs[0] : null;
    if (!first) return { ok: false, why: 'The saved schedule has no input for the file to replace. Nothing started.' };
    spec.inputs = [{ ...first, value: cause.path }, ...spec.inputs.slice(1)];
  }
  const { inputs: _a, ...restA } = spec;
  const { inputs: _b, ...restB } = schedule.spec;
  if (JSON.stringify(restA) !== JSON.stringify(restB) || workflowKey(spec) !== schedule.workflowKey) {
    return { ok: false, why: 'This run would differ from what you signed by more than its input. Nothing started.' };
  }
  return { ok: true, spec, hash: jobSpecHash(spec) };
}

/**
 * @param {{
 *   door: ReturnType<typeof import('./schedules.js').createScheduleDoor>,
 *   startSession: ReturnType<typeof import('./authorroutes.js').createAuthorRoutes>['startSession'],
 *   envNow: () => Record<string, string|undefined>,
 *   spawnFn: Function, bareloopBin: string, sessionsRoot?: string, home?: string,
 *   rowsFor: () => readonly import('../providerrows.js').KeyRow[],
 *   startFrom: (runid: string) => any,
 *   now?: () => number, prepareTimeoutMs?: number, pollMs?: number, childGraceMs?: number,
 *   forgetSession?: (id: string) => void, ranSince?: (job: string, sinceMs: number) => boolean,
 * }} deps
 */
export function createStarter(deps) {
  const { now = Date.now, prepareTimeoutMs = PREPARE_TIMEOUT_MS, pollMs = 25, childGraceMs = CHILD_GRACE_MS } = deps;

  /** Remove what a start that did not go through made: the session leaves the headless map and its folder is deleted. @param {any} session */
  function discard(session) {
    try { deps.forgetSession?.(session.state.id); } catch { /* the map entry is gone or never was */ }
    // a refused PR job's private ref (piece 12 item 13) goes with it: the child that checked the PR out recorded it in this folder's source.json
    try {
      const m = JSON.parse(readFileSync(join(session.state.outDir, 'source.json'), 'utf8'));
      if (typeof m.repo === 'string' && Number.isSafeInteger(m.prNumber)) removePrRef(m.repo, m.prNumber);
    } catch { /* no source.json, or no PR job: nothing to clean */ }
    try { if (typeof session.state.outDir === 'string' && session.state.outDir !== '') rmSync(session.state.outDir, { recursive: true, force: true }); } catch { /* already gone */ }
  }

  /** The signed copy still hashes to what the session signed (what `run-u --approve` checks first). @param {any} session @returns {string|null} words, or null when fine */
  function specProblem(session) {
    try {
      const spec = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
      if (jobSpecHash(spec) === session.state.specHash) return null;
    } catch { /* unreadable: the same words */ }
    return "The saved copy of this job no longer matches what was signed. Nothing started.";
  }

  /** The child's own refusal line from its log, only when it says REFUSED (the log is never quoted otherwise). @param {string} outDir */
  function refusalLine(outDir) {
    try {
      const line = readFileSync(join(outDir, 'run.log'), 'utf8').split('\n').map((x) => x.trim()).filter((x) => x.startsWith('REFUSED')).at(-1);
      return line ? `: ${line.slice(0, 200)}` : '';
    } catch { return ''; }
  }

  /** A by-hand start has no card of its own: its Destination is still the ONE record's value, read through the schedule's origin run ('' when that run is gone). @param {any} schedule @returns {string} */
  function recordDestinationOf(schedule) {
    const origin = deps.startFrom(schedule.originRunid);
    return origin && origin.ok && typeof origin.card?.destination === 'string' ? origin.card.destination : '';
  }

  /** @param {any} schedule @param {any} cause @returns {{ok: true, spec: any, hash: string}|{ok: false, why: string}} */
  function resolveFire(schedule, cause) {
    return perFireSpec(schedule, cause.kind === 'file' ? { kind: 'file', path: cause.path } : cause.kind === 'ticket' ? { kind: 'ticket' } : { kind: 'clock' });
  }

  /**
   * The schedule a start runs from: the job's signed schedule, or - for a by-hand "Run it anyway" with no ticket schedule at all (`cause.fromRun`, am3) - a stand-in built from the
   * skipped run's own saved signed job through the one `startFrom`. `null` = nothing to run from.
   * @param {string} job @param {any} cause @returns {any}
   */
  function scheduleOf(job, cause) {
    if (cause.kind !== 'ticket' || typeof cause.fromRun !== 'string') return deps.door.readSchedule(job);
    const pre = deps.startFrom(cause.fromRun);
    if (!pre || !pre.ok) return null;
    const spec = pre.spec;
    return {
      spec, specHash: jobSpecHash(spec), workflowKey: workflowKey(spec), originRunid: cause.fromRun, trigger: { kind: 'new-ticket', input: '' }, destination: pre.card.destination,
      inputsText: typeof pre.card.inputs === 'string' && pre.card.inputs !== '' ? pre.card.inputs : (spec.inputs ?? []).map((/** @type {any} */ i) => `${i.label}: ${i.value}`).join('\n'),
    };
  }

  return {
    /**
     * Cheap, $0, no copy, no session. `{ok: true}` or `{ok: false, why}` (words).
     * @param {string} job
     * @param {{kind: 'clock'} | {kind: 'file', path: string, sha: string} | {kind: 'ticket', number: number, sha: string, byHand?: boolean, anyway?: boolean, fromRun?: string}} cause `byHand` (R7, am3) = "Run it anyway" while the schedule is still off: no good run exists yet to read the saved job from
     * @returns {{ok: true}|{ok: false, why: string}}
     */
    wouldAccept(job, cause) {
      const schedule = scheduleOf(job, cause);
      if (!schedule) return { ok: false, why: 'This job has no schedule any more. Nothing started.' };
      const fire = resolveFire(schedule, cause);
      if (!fire.ok) return fire;
      // the origin run's saved job is still readable (the start reads it). A by-hand start (R7, am3) runs the signed schedule's own spec: there is no good run yet
      const byHand = cause.kind === 'ticket' && cause.byHand === true;
      const pre = byHand ? { ok: true, card: { destination: recordDestinationOf(schedule) } } : deps.startFrom(schedule.originRunid);
      if (!pre || !pre.ok) return { ok: false, why: "The good run this schedule was made from is gone from the list, so its saved job cannot be read. Nothing started." };
      // THE session start's Destination check (authorsession.js), on the card the start would build: before any session exists
      const inputsText = cause.kind === 'file'
        ? fire.spec.inputs.map((/** @type {any} */ i) => `${i.label}: ${i.value}`).join('\n')
        : schedule.inputsText;
      const destProblem = startDestinationProblem({
        inputs: inputsText, destination: destinationOf(schedule, fire.spec, pre.card.destination), checkType: fire.spec.verdictType === 'soft-green' ? 'rubric' : 'deterministic',
      });
      if (destProblem !== null) return { ok: false, why: `${withoutNotSpent(destProblem)} Nothing started.` };
      // the inputs are there: the arriving file, looked at again at use time; a clock fire's first input, when it is a local path
      if (cause.kind === 'file') {
        const r = recheck({ path: cause.path, sha: cause.sha });
        if (r.state === 'deleted') return { ok: false, why: `The file ${cause.path} is not there (${r.say}). Nothing started.` };
        if (r.state === 'changed') return { ok: false, why: `The file ${cause.path} changed before its turn. Nothing started.` };
      } else if (cause.kind === 'clock') {
        for (const inp of fire.spec.inputs ?? []) {
          const v = String(inp.value);
          if (/^https?:\/\//i.test(v)) continue;
          if (!existsSync(v)) return { ok: false, why: `The input "${inp.label}" is not there (${v}). Nothing started.` };
        }
      }
      // the keys load, and the model line is still ticked, priced and keyed
      const rows = deps.rowsFor();
      const row = rows.find((r) => r.provider === fire.spec.provider && r.models.some((l) => l.model === fire.spec.model));
      if (!row) return { ok: false, why: "The key for this job's model is not set up. Put it in your keys file and tick the model in Settings > Providers. Nothing started." };
      const pick = judgePick(rows, { provider: row.envName, model: fire.spec.model });
      if (!pick.ok) return { ok: false, why: `${pick.say.replace(/ Nothing was spent\.$/, '')}. Nothing started.`.replace(/\.\./g, '.') };
      const key = keyValueOf(deps.envNow(), pick.choice.envName);
      if (!key) return { ok: false, why: `${pick.choice.envName} is not set up: put its key in your keys file. Nothing started.` };
      return { ok: true };
    },

    /**
     * Start the run. Never throws. `consumed` says whether `beforeSpawn` ran, so the caller knows whether a `released` row is owed.
     * @param {string} job
     * @param {{kind: 'clock', slot: number, catchUp: boolean, missed: number} | {kind: 'file', path: string, sha: string} | {kind: 'ticket', number: number, sha: string, byHand?: boolean, anyway?: boolean, fromRun?: string}} cause
     *   `byHand` (R7, am3): the person's own "Run it anyway" while the schedule is still off - the same path as Sign & run (no review door, no `trigger.json`, `--anyway`), the job's normal cap, no ledger row
     * @param {{beforeSpawn?: () => void}} [hooks]
     * @returns {Promise<{ok: true, sessionId: string, specHash: string, consumed: true}|{ok: false, why: string, consumed: boolean, installNeeded?: true}>}
     */
    async start(job, cause, hooks = {}) {
      let consumed = false;
      try {
        const schedule = scheduleOf(job, cause);
        if (!schedule) return { ok: false, why: 'This job has no schedule any more. Nothing started.', consumed };
        const fire = resolveFire(schedule, cause);
        if (!fire.ok) return { ok: false, why: fire.why, consumed };
        const byHand = cause.kind === 'ticket' && cause.byHand === true;
        // a by-hand start (R7, am3) has no good run to read the saved job from yet: the card is made from the signed spec itself
        const pre = byHand ? { ok: true, card: { jobName: String(fire.spec.job), checkType: fire.spec.verdictType === 'soft-green' ? 'rubric' : 'deterministic', thinking: fire.spec.thinking === true, jobText: '', destination: recordDestinationOf(schedule) } } : deps.startFrom(schedule.originRunid);
        if (!pre || !pre.ok) return { ok: false, why: "The good run this schedule was made from is gone from the list, so its saved job cannot be read. Nothing started.", consumed };
        const spec = fire.spec;
        const rows = deps.rowsFor();
        const row = rows.find((r) => r.provider === spec.provider && r.models.some((l) => l.model === spec.model));
        const inputsText = cause.kind === 'file'
          ? spec.inputs.map((/** @type {any} */ i) => `${i.label}: ${i.value}`).join('\n')
          : schedule.inputsText;
        const card = {
          ...pre.card,
          inputs: inputsText,
          destination: destinationOf(schedule, spec, pre.card.destination),
          capUsd: spec.budgetUsd,
          // a ticket fire: the number rides on the card exactly as the person's typed Ticket box does, and `signRun` turns it into `--ticket N`; a queued Run it anyway (an `arrived` row with `anyway: true`, R8) adds `--anyway` below
          ...(cause.kind === 'ticket' ? { ticket: String(cause.number) } : {}),
          ...(typeof spec.maxWallMs === 'number' ? { maxWallMs: spec.maxWallMs } : { maxWallMs: undefined }),
          model: spec.model,
          ...(row ? { provider: row.envName } : {}),
        };
        const ip = parseInputs(card.inputs);
        if (!ip.ok) return { ok: false, why: `${ip.error}. Nothing started.`, consumed };
        const made = await deps.startSession(card, { spec, workflowKey: schedule.workflowKey }, ip.inputs, { headless: true });
        if (!made.ok) return { ok: false, why: `${withoutNotSpent(made.error)} Nothing started.`.replace(/\.\. /g, '. '), consumed };
        const { session } = made;
        const t0 = Date.now();
        const settled = new Set(['prepared', 'refused', 'error', 'abandoned', 'signing-failed', 'install-needed']);
        while (!settled.has(session.state.phase) && Date.now() - t0 < prepareTimeoutMs) await new Promise((r) => { setTimeout(r, pollMs); });
        if (session.state.phase !== 'prepared') {
          const phase = session.state.phase;
          const finished = settled.has(phase);
          if (!finished || phase === 'install-needed') session.abandon();
          const why = phase === 'install-needed' ? "Packages are missing in the job's copy. Nothing started."
            : (!finished ? 'Getting the job ready took too long. Nothing started.' : `The job could not be made ready: ${String(session.state.error ?? phase)}. Nothing started.`);
          // a start that is refused leaves nothing behind. (A session still running when the time ran out is only abandoned: its pipeline may still be writing.)
          if (finished) discard(session);
          // an install-needed refusal tells the caller (the door owns the wait schedule and the give-up); every other refusal is tried again at once
          return phase === 'install-needed' ? { ok: false, why, consumed, installNeeded: true } : { ok: false, why, consumed };
        }
        // what the child checks first, checked here by the same owner: the saved copy must still hash to what the session signed
        const stale = specProblem(session);
        if (stale !== null) { discard(session); return { ok: false, why: stale, consumed }; }
        // EVERY "no" is behind us. From here the slot or file is consumed (the caller's row), and only a spawn error can undo it.
        hooks.beforeSpawn?.();
        consumed = true;
        const outDir = session.state.outDir;
        const words = scheduledWords(schedule.trigger, deps.door.userHome) ?? '';
        const catchUp = cause.kind === 'clock' && cause.catchUp === true;
        // a by-hand start is not the schedule's: it writes no `trigger.json` (so the run reads "By hand"), opens no review door and says `--anyway` like the person's own Run it anyway
        if (!byHand) writeFileSync(join(outDir, 'trigger.json'), `${JSON.stringify({
          kind: cause.kind, trigger: words, reason: `Started by the schedule: ${words}${catchUp ? ' (catch-up)' : ''}`, catchUp,
          ...(cause.kind === 'clock' ? { slot: cause.slot, missed: cause.missed, lateMs: Math.max(0, now() - cause.slot) }
            : cause.kind === 'ticket' ? { ticket: cause.number, sha: cause.sha } : { file: cause.path, sha: cause.sha }),
          // RULED 2026-10-15: what the Job tab and Audit say about a scheduled start (older records lack these; the words fall back)
          triggerKind: schedule.trigger.kind, sessionId: session.state.id, originRunid: schedule.originRunid, sig: schedule.specHash, startedAt: now(),
        }, null, 2)}\n`, { flag: 'wx', mode: 0o600 });
        /** @type {Error|null} */
        let spawnError = null;
        /** @type {number|null} */
        let exitCode = null;
        const spawnedAt = Date.now();
        const signed = signRun(session, session.state.specHash, {
          env: deps.envNow(), spawnFn: /** @type {any} */ (deps.spawnFn), bareloopBin: deps.bareloopBin, sessionsRoot: deps.sessionsRoot, home: deps.home,
          reviewDoor: !byHand, ...(byHand || (cause.kind === 'ticket' && cause.anyway === true) ? { anyway: true } : {}), onSpawnError: (e) => { spawnError = e; }, onExit: (code) => { exitCode = typeof code === 'number' ? code : 1; },
        });
        // a spawn failure is reported on the next turn of the event loop; give it that turn before calling this started
        await new Promise((r) => { setImmediate(r); });
        if (!signed.ok) { discard(session); return { ok: false, why: `${signed.error ?? 'The run did not start'}. Nothing started.`.replace(/\.\./g, '.'), consumed }; }
        if (spawnError) { discard(session); return { ok: false, why: `The run could not be launched (${/** @type {Error} */ (spawnError).message}). Nothing started.`, consumed }; }
        // a child that refuses at once (run-u checks its spec, approve hash and prechecks first thing) exits non-zero within moments: listen
        // for that short while. The real launcher forks (`setsid`), so there it reports 0 and the run goes on; only a child that is
        // gone with a non-zero code, and wrote no row to the run list, is a refusal.
        while (exitCode === null && Date.now() - spawnedAt < childGraceMs) await new Promise((r) => { setTimeout(r, Math.min(pollMs, 10)); });
        if (exitCode !== null && exitCode !== 0 && !(deps.ranSince?.(job, spawnedAt) ?? false)) {
          const why = `The run was refused as it started${refusalLine(outDir)}. Nothing started.`;
          discard(session);
          return { ok: false, why, consumed };
        }
        return { ok: true, sessionId: session.state.id, specHash: session.state.specHash, consumed: true };
      } catch (e) {
        return { ok: false, why: `The run could not start (${/** @type {Error} */ (e).message}). Nothing started.`, consumed };
      }
    },
  };
}
