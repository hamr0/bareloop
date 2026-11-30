// PANEL-BUILD.md P1 (2026-09-24 rulings) — "one home for runs": a single LIST
// of every run bareloop has started, never a move of the runs themselves.
// Patient copies stay exactly where they already live (`bareloop-patients/…`
// for run-u, `<bundleDir>/runs/<runid>/` for `bareloop run`); jobs stay in
// `jobs/` (moving them into the home is deferred to P3, hamr picked "A").
// This module is the ONE place that list lives: `~/.config/bareloop/
// runs.jsonl` — the same directory the keys file (PRD §7d) lives in, kept
// separate from any repo tree (secrets/run metadata never enter the tree,
// the spine, or a repo's own configs).
//
// One JSON object per line: `{ at, runid, job, spine, patient, via }`.
// `spine`/`patient` are always ABSOLUTE paths (or `patient: null` when the
// caller doesn't know one) — a relative path here would resolve differently
// depending on who later reads the file. `via` says how the row was minted:
// `'run-u'` (src/userrun.js, the person-path run), `'bundle'`
// (src/userrun.js's bundle door, `bareloop run`), or `'backfill'` (`bareloop runs
// backfill`, reconstructed from an archived spine already on disk).
//
// SECRETS: a row carries only paths/ids/names — never a key, a prompt, or any
// value read out of the run's own tree. Nothing here reads a spine's payload
// beyond `job`/`ts` on its `job-start` record.
//
// No new env var: grepped the tree for an existing HOME-override convention
// before adding one (2026-09-24) — none exists (`src/tools.js`'s
// `expandHome` calls `os.homedir()` directly, same as every other caller).
// This module follows that precedent and adds an injectable `home` param for
// tests instead, the same test-seam shape `deps.provider` already is
// elsewhere in this codebase.

import {
  existsSync, mkdirSync, appendFileSync, chmodSync, readdirSync, statSync,
  readFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import {
  join, dirname, basename, resolve,
} from 'node:path';
import { parseJsonl, isSidecarByName, looksLikeSpine, resolveSiblings } from './replayio.js';
import { readSpine, stampMs } from './legs.js';

/**
 * `~/.config/bareloop` (or the injected override) — the one home directory
 * for both the keys file (PRD §7d, not this module's concern) and the run
 * list.
 * @param {string} [override] test seam; a caller in production never passes it
 * @returns {string}
 */
export function runlistHome(override) {
  return override ?? join(homedir(), '.config', 'bareloop');
}

/**
 * `<home>/runs.jsonl`.
 * @param {string} [home]
 * @returns {string}
 */
export function runlistPath(home) {
  return join(runlistHome(home), 'runs.jsonl');
}

/**
 * @typedef {{ at: string, runid: string, job: string, spine: string, patient: string|null, via: 'run-u'|'bundle'|'backfill', pid?: number, capUsd?: number, leg?: number, ticket?: number }} RunRow
 * `ticket` (a Tickets run, ITEM33-BUILD R6): the ticket number this run reads; older rows have none.
 * `pid`/`capUsd` (optional; older and backfilled rows carry neither): the runner's process id and the
 * leg's $ cap — what the monthly limit holds while that pid is a live bareloop runner (src/monthly.js).
 * `leg` (P5-R; only on a row {@link readRunList} FOLDED from `leg-start` entries, i.e. a RESUMED run):
 * the number of the run's latest leg — a resumed run is the same run, one row, and its `pid`/`capUsd`
 * are that latest leg's.
 */

/**
 * Append one row to the run list, mkdir -p'ing the home directory first.
 * IDEMPOTENT BY RUNID: a row already carrying `row.runid` is never
 * duplicated (a resume, or a re-run of `backfill`, must not double-list one
 * run) — the file is read once first to check.
 *
 * Perms: the home directory is created `0700` and the file kept `0600`
 * (chmod'd after every append, in case it pre-existed with wider perms) —
 * the same "outside any repo, keys-file-adjacent" posture PRD §7d states for
 * `.env` in this same directory, even though this file carries no secret
 * itself.
 *
 * THROWS on any IO failure (permission denied, disk full, …) — the caller
 * (a live run) is required to catch this and continue the run rather than
 * let a list-append failure abort paid work (hamr's rule: a panel list must
 * never block real work). This function itself does not swallow, so a
 * direct caller (e.g. `backfillRuns`, a $0 path) sees the real error.
 * @param {RunRow} row
 * @param {{ home?: string }} [opts]
 * @returns {{ appended: boolean, reason?: 'duplicate-runid' }}
 */
export function appendRun(row, opts = {}) {
  const home = runlistHome(opts.home);
  const path = runlistPath(opts.home);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  if (existsSync(path)) {
    const { records } = parseJsonl(path);
    // only RUN rows count: a settled/released event names the same runid for another purpose
    if (records.some((r) => r && !r.type && r.runid === row.runid)) {
      return { appended: false, reason: 'duplicate-runid' };
    }
  }
  appendFileSync(path, `${JSON.stringify(row)}\n`);
  try { chmodSync(path, 0o600); } catch { /* best-effort perms; the append above already landed */ }
  return { appended: true };
}

/**
 * @typedef {{ runid: string, type: 'settled'|'released', by: string, at: string, reason?: string, words?: string, spentUsd?: number, spendComplete?: boolean, leg?: number }} RunEvent
 * `words` (2026-10-19): on a `settled` with `reason: 'refused before start'` (or, R5, `reason: 'skipped'`: a ticket the job's filter did not let through), the plain words the panel shows for that run (it has no spine).
 * `leg` (P5-R): which leg of the run the write-back is about; absent = leg 1 (every entry written before P5-R).
 * A resumed run is ONE row, so `settled`/`released` are per leg: a later leg's `released` gives back THAT leg's
 * claim and never removes the run.
 * A claim's write-back, appended (never rewritten) beside the run rows. `settled` = the run's claim on the
 * monthly limit is over (`spentUsd`/`spendComplete` are its final figure, `by` is WHO wrote it: the run itself
 * at its `job-end`, or the next run that found its process gone, `reason: 'process gone'`). `released` = the
 * claim was taken and then given back unspent, its run never started. The month's totals keep reading real
 * spend off the spines; an event only releases the hold and records who wrote it.
 */

/**
 * Append one {@link RunEvent}. Not locked: one short line, one append. THROWS on IO failure.
 * @param {RunEvent} event
 * @param {{ home?: string }} [opts]
 * @returns {void}
 */
export function appendRunEvent(event, opts = {}) {
  appendRow(event.type, event, opts);
}

/**
 * RULED 2026-10-15 ("Remove from Needs you"): the person took a stopped run's card out of the Needs-you list. ONE row
 * `{runid, type:'needs-removed', at}` appended beside the run rows; it is not a run, a claim or an event ({@link readRunList}
 * ignores it, so the monthly limit, the run counter and the scheduler never see it). Nothing is rewritten.
 * @param {string} runid
 * @param {{ home?: string, now?: () => number }} [opts]
 * @returns {string} the `at` written
 */
export function appendNeedsRemoved(runid, opts = {}) {
  const at = new Date((opts.now ?? Date.now)()).toISOString();
  appendRow('needs-removed', { runid, type: 'needs-removed', at }, opts); // `type` sits in the row too: the line keeps its key order (runid, type, at)
  return at;
}

/**
 * The newest `needs-removed` time (ms) per run id. An absent file is an empty map; a row with no readable time is not a removal.
 * @param {{ home?: string }} [opts]
 * @returns {Map<string, number>}
 */
export function readNeedsRemovals(opts = {}) {
  /** @type {Map<string, number>} */
  const out = new Map();
  const path = runlistPath(opts.home);
  if (!existsSync(path)) return out;
  for (const r of parseJsonl(path).records) {
    if (!r || r.type !== 'needs-removed' || typeof r.runid !== 'string') continue;
    const t = typeof r.at === 'string' ? Date.parse(r.at) : NaN;
    if (Number.isFinite(t) && t >= (out.get(r.runid) ?? -Infinity)) out.set(r.runid, t);
  }
  return out;
}

/**
 * @typedef {{ type: 'exported', runid: string, job: string, bundle: string, bundleHash: string, at: string }} ExportedRow
 * RULED 2026-10-25 (PRD v1.114): `bareloop export` appends ONE of these per bundle it makes, so `bareloop run` can find the bundle by the
 * run's name. Not a run, a claim or an event: {@link readRunList} ignores it (it has a `type`), so the monthly limit, the run counter and the
 * scheduler never see it. Nothing is rewritten.
 */

/**
 * Append one typed row (`{...row, type}`) to the run list: the directory made, one line appended, the file owner-only. Not locked: one short line, one append. THROWS on IO failure.
 * @param {string} type @param {Record<string, any>} row @param {{ home?: string }} opts
 * @returns {void}
 */
function appendRow(type, row, opts) {
  const path = runlistPath(opts.home);
  mkdirSync(runlistHome(opts.home), { recursive: true, mode: 0o700 });
  appendFileSync(path, `${JSON.stringify({ ...row, type })}\n`);
  try { chmodSync(path, 0o600); } catch { /* best-effort perms */ }
}

/**
 * Append one {@link ExportedRow}. THROWS on IO failure.
 * @param {Omit<ExportedRow, 'type'>} row
 * @param {{ home?: string }} [opts]
 * @returns {void}
 */
export function appendExported(row, opts = {}) {
  appendRow('exported', row, opts);
}

/**
 * Every `exported` row, in file order (a re-export of the same run is a later row). An absent file is an empty list.
 * @param {{ home?: string }} [opts]
 * @returns {ExportedRow[]}
 */
export function readExported(opts = {}) {
  const path = runlistPath(opts.home);
  if (!existsSync(path)) return [];
  return parseJsonl(path).records.filter((r) => r && r.type === 'exported' && typeof r.bundle === 'string' && typeof r.runid === 'string');
}

/**
 * @typedef {{ type: 'leg-start', runid: string, leg: number, pid?: number, capUsd?: number, at: string }} LegStart
 * A resumed run's NEW claim (P5-R, hamr 2026-10-02: one run, one id, one row): appended beside the run's row
 * instead of a second row. {@link readRunList} folds it into the row.
 */

/**
 * Append one {@link LegStart}: a resumed run's leg claim. Not locked: one short line, one append. THROWS on IO failure.
 * @param {LegStart} entry
 * @param {{ home?: string }} [opts]
 * @returns {void}
 */
export function appendLegStart(entry, opts = {}) {
  appendRow('leg-start', entry, opts);
}

/**
 * The leg a write-back names (absent = 1).
 * @param {{ leg?: number }} e
 * @returns {number}
 */
const legOf = (e) => (Number.isInteger(e.leg) && /** @type {number} */ (e.leg) >= 1 ? /** @type {number} */ (e.leg) : 1);

/**
 * Has this row's LATEST leg been settled? The ONE spelling (the monthly limit and the settle writer share it).
 * @param {RunEvent[]} events {@link readRunList}'s `events`
 * @param {{ runid: string, leg?: number }} row
 * @returns {boolean}
 */
export function isSettled(events, row) {
  const leg = legOf(row);
  return events.some((e) => e.type === 'settled' && e.runid === row.runid && legOf(e) === leg);
}

/**
 * Tolerant reader — reuses {@link parseJsonl} (never a second hand-rolled
 * parser). An absent file reads as an empty list, not an error: a fresh
 * install has never run `appendRun` yet. FOLDS the file: `rows` are the RUNS
 * only (an event line is never listed as a run, and a run whose claim was
 * `released` never started, so it is not listed either); `events` are the
 * write-backs, in file order.
 * @param {{ home?: string }} [opts]
 * @returns {{ rows: RunRow[], skipped: number, events: RunEvent[] }}
 */
export function readRunList(opts = {}) {
  const path = runlistPath(opts.home);
  if (!existsSync(path)) return { rows: [], skipped: 0, events: [] };
  const { records, skipped } = parseJsonl(path);
  // the FIRST settle for a (runid, leg) is authoritative: two runs may both close the same dead claim, and the
  // second note is a duplicate (a `released` line likewise); file order decides, later copies are ignored
  const seen = new Set();
  /** @type {RunEvent[]} */
  const events = records.filter((r) => {
    if (!r || (r.type !== 'settled' && r.type !== 'released')) return false;
    const key = `${r.type}:${r.runid}:${legOf(r)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  // a leg-1 `released` = the run never started: not listed. A LATER leg's `released` only gives that leg's claim back.
  const released = new Set(events.filter((e) => e.type === 'released' && legOf(e) === 1).map((e) => e.runid));
  const voided = new Set(events.filter((e) => e.type === 'released' && legOf(e) > 1).map((e) => `${e.runid}:${legOf(e)}`));
  /** @type {Map<string, RunRow & {claimAt: number}>} */
  const byRunid = new Map();
  /** @type {(RunRow & {claimAt: number})[]} */
  const rows = [];
  records.forEach((r, i) => {
    if (!r) return;
    if (!r.type) {
      if (released.has(r.runid)) return;
      const row = { ...r, claimAt: i };
      rows.push(row);
      if (!byRunid.has(r.runid)) byRunid.set(r.runid, row);
    } else if (r.type === 'leg-start') {
      const row = byRunid.get(r.runid);
      if (!row || !Number.isInteger(r.leg) || r.leg < 2 || voided.has(`${r.runid}:${r.leg}`) || r.leg <= legOf(row)) return;
      // the run's pid/cap are its LATEST leg's; the claim's place in the file (the monthly limit's "who is above
      // whom") is that leg-start line's, since that is where the leg claimed
      row.leg = r.leg;
      row.pid = r.pid;
      row.capUsd = r.capUsd;
      row.claimAt = i;
    }
  });
  // file order = claim order: a resumed run's latest claim sits where its latest leg-start line is
  const ordered = rows.some((r) => r.leg !== undefined) ? [...rows].sort((a, b) => a.claimAt - b.claimAt) : rows;
  return { rows: ordered.map(({ claimAt: _c, ...row }) => row), skipped, events };
}

/**
 * Is this pid a live bareloop runner? `process.kill(pid, 0)` says whether the
 * pid exists (EPERM = it exists, just not ours); `/proc/<pid>/cmdline` says whether it is a
 * bareloop runner — a recycled pid that now belongs to some other program is NOT. A runner is
 * a node executable (argv[0] is `node`, `nodejs`, `node22`, ...) with a later argv entry named
 * `bareloop`, `bareloop.mjs`, `run-u.mjs` or `u-watchdog.mjs` (the basename, so the npm bin
 * symlink counts), or a process whose argv[0] is itself one of those names. A non-node program
 * that merely has such a name in its arguments (`nvim /x/bareloop`, `git -C /x/bareloop`) is not
 * a runner. Residual, accepted: a recycled pid that is a node program with such an argument
 * still reads as a runner. The wrong direction to err is "not a runner" on a real live run — it
 * would release that run's cap. Where `/proc` is unreadable (not Linux, or not ours) the
 * existence test alone decides: alive. The ONE spelling — the monthly limit's holds, and
 * `--resume`'s old-pid check share it.
 * @param {number} pid
 * @returns {boolean}
 */
export function isLiveRunner(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); } catch (/** @type {any} */ e) { if (e?.code !== 'EPERM') return false; }
  /** @type {string|null} */
  let cmdline = null;
  try { cmdline = readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch { /* no /proc, or not ours */ }
  if (cmdline === null) return true;
  const names = ['bareloop', 'bareloop.mjs', 'run-u.mjs', 'u-watchdog.mjs'];
  const [argv0 = '', ...rest] = cmdline.split('\0');
  const first = basename(argv0);
  if (names.includes(first)) return true;
  return first.startsWith('node') && rest.some((a) => names.includes(basename(a)));
}

/**
 * The runid a spine file names, for BOTH layouts this scan understands:
 * the bundle layout (`.../runs/<runid>/spine.jsonl` — the runid lives in the
 * directory name, since every bundle run is literally named `spine.jsonl`)
 * and every other convention ({@link resolveSiblings}'s filename-based
 * read, e.g. `u-<id>.jsonl`).
 * @param {string} spinePath
 * @returns {string}
 */
function runidForSpine(spinePath) {
  const base = basename(spinePath);
  const parent = dirname(spinePath);
  if (base === 'spine.jsonl' && basename(dirname(parent)) === 'runs') {
    return basename(parent);
  }
  return resolveSiblings(spinePath).runId;
}

// DIED (hamr's ruling B, 2026-09-25): a run with no `job-end` never shares
// the failed glyph — [✗] stays reserved for a run whose close/arbiter
// actually rendered a "no" (a real result). A spine that just stops, with
// no ending ever recorded, is a DIFFERENT fact (killed, crashed, or the
// machine slept) and gets its own [?] glyph. The distinguishing signal is
// the spine FILE's own mtime, never wall-clock "now minus job-start" (a
// resumed/paused run can legitimately sit quiet for a long time without
// having died): still fresh (written to within this window) reads as the
// existing `running` [▶] state; older than this reads as died. Tighten-only,
// named so a future change is a deliberate, visible edit. Lives here (not in
// the panel) because the monthly limit reads the same rule (src/monthly.js).
export const DIED_MTIME_MS = 10 * 60 * 1000;

/**
 * The ONE "is this run alive" rule, for the panel's glyph ([▶] vs [?]) and the monthly limit's hold. A
 * row that carries its runner's `pid` is alive exactly while that pid is a live bareloop runner
 * ({@link isLiveRunner}) however quiet its spine; only a row with NO pid (an older row) falls back to
 * the spine-mtime rule above. A run that has ENDED (a `job-end` on its spine) is a different fact the
 * callers read off the spine itself — this answers "is a process still running it", nothing more.
 * @param {{ pid?: number, spine: string }} row
 * @param {number} [nowMs] the clock for the mtime fallback
 * @returns {boolean}
 */
export function runIsAlive(row, nowMs = Date.now()) {
  if (Number.isInteger(row.pid)) return isLiveRunner(/** @type {number} */ (row.pid));
  try { return nowMs - statSync(row.spine).mtimeMs <= DIED_MTIME_MS; } catch { return false; }
}

// A backfill scan of a real patients directory can be arbitrarily deep
// (person-path runs archive several levels down: `<dir>/<proj>/out/
// source-<x>/<proj>-bareloop/u-<id>.jsonl`, 4 levels under the dir a person
// actually points `backfill` at) — a non-recursive/immediate-subdir-only
// scan silently misses every run nested past that first level (measured:
// the newest real run in a 2026-09-09-capped panel was 12 days stale while
// real runs existed through 2026-09-21). Tighten-only cap, named so a future
// change to it is a deliberate, visible edit, never a silent number bump.
export const MAX_BACKFILL_DEPTH = 6;

/**
 * Every `.jsonl` file under `dir`, recursively, that is not a sidecar by
 * name — bounded to {@link MAX_BACKFILL_DEPTH} directory levels below `dir`
 * itself (`dir` is depth 0). Never descends into `node_modules` or `.git`
 * (a copied repo source or a bundle's own worktree can carry either, and
 * neither ever holds a real archived spine worth scanning). Never follows a
 * symlinked directory (a symlink is skipped outright — `Dirent.isDirectory`/
 * `isFile` both read false for one, since `readdirSync` with `withFileTypes`
 * types by `lstat`, not the link's target — so it silently falls out of
 * both branches below rather than needing a separate check).
 * @param {string} dir
 * @param {number} [maxDepth]
 * @returns {string[]}
 */
function jsonlFilesIn(dir, maxDepth = MAX_BACKFILL_DEPTH) {
  /** @type {Set<string>} */
  const found = new Set();
  /** @param {string} d @param {number} depth */
  function walk(d, depth) {
    let entries;
    try { entries = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        if (depth < maxDepth) walk(join(d, entry.name), depth + 1);
        continue;
      }
      if (entry.isFile() && entry.name.endsWith('.jsonl') && !isSidecarByName(entry.name)) {
        found.add(join(d, entry.name));
      }
    }
  }
  if (existsSync(dir)) walk(dir, 0);
  return [...found].sort();
}

/**
 * `bareloop runs backfill <dir>` — recursively scan `dir` (bounded to
 * {@link MAX_BACKFILL_DEPTH} levels, never into `node_modules`/`.git`,
 * never following a symlinked directory) for archived spine files — both
 * the free-standing layout (e.g. `<dir>/<x>/u-<id>.jsonl`, at any depth) and
 * the bundle layout (`<dir>/.../runs/<runid>/spine.jsonl`) — and add one row
 * per spine whose RESOLVED ABSOLUTE PATH is not already in the list.
 *
 * F197: dedup is by spine path, never by `runidForSpine`'s own derived
 * runid. A spine carrying no `runid` field falls back to a filename-derived
 * id (e.g. `run` for a `run.jsonl` with no runid inside) — a SECOND such
 * file elsewhere (same basename, different directory: not a rare shape,
 * `bareloop-patients/quickstart-proof/run.jsonl` is a real example) is a
 * DIFFERENT run, not a duplicate, and dedup-by-runid would have silently
 * dropped it. When the derived runid collides with one already in the list
 * (pre-existing or added earlier in this same pass), the row's OWN runid is
 * disambiguated (`<base>~2`, `<base>~3`, …) so every row keeps a runid the
 * panel's `/api/runs/:runid` lookup can resolve unambiguously — see
 * {@link RUNID_RE} in `src/panel/server.js`, updated to allow `~`.
 *
 * IDEMPOTENT: running twice adds nothing the second time (the resolved-path
 * set already contains every spine this pass would otherwise re-add). Never
 * silent about what it found: every candidate `.jsonl` is bucketed into
 * exactly one of added / already listed / skipped (not a spine, or
 * unreadable).
 * @param {string} dir
 * @param {{ home?: string }} [opts]
 * @returns {{ added: number, alreadyListed: number, skipped: number, addedRows: RunRow[] }}
 */
export function backfillRuns(dir, opts = {}) {
  if (!existsSync(dir)) throw new Error(`backfillRuns: no such directory: ${dir}`);

  const candidates = new Set(jsonlFilesIn(dir));

  const { rows: existingRows } = readRunList(opts);
  const knownPaths = new Set(existingRows.map((r) => (r && typeof r.spine === 'string' ? resolve(r.spine) : null)).filter(Boolean));
  const knownRunids = new Set(existingRows.map((r) => r && r.runid).filter(Boolean));

  let added = 0;
  let alreadyListed = 0;
  let skipped = 0;
  /** @type {RunRow[]} */
  const addedRows = [];

  for (const spinePath of [...candidates].sort()) {
    const resolvedPath = resolve(spinePath);
    if (knownPaths.has(resolvedPath)) { alreadyListed += 1; continue; }
    let parsed;
    try {
      parsed = readSpine(spinePath, 'view');
    } catch {
      skipped += 1;
      continue;
    }
    if (!looksLikeSpine(parsed.records)) { skipped += 1; continue; }
    const baseRunid = runidForSpine(spinePath);
    let runid = baseRunid;
    if (knownRunids.has(runid)) {
      let n = 2;
      while (knownRunids.has(`${baseRunid}~${n}`)) n += 1;
      runid = `${baseRunid}~${n}`;
    }
    const jobStart = parsed.records.find((r) => r && r.type === 'job-start') ?? null;
    const job = typeof jobStart?.job === 'string' ? jobStart.job : '(unknown job)';
    // `at`: the job-start record's own `ts` (stamped by src/spine.js's
    // `makeSpine`) when present; else the earliest timestamped record on the
    // spine; else the file's own mtime, honestly — never a fabricated "now".
    const earliestTs = parsed.records.find((r) => typeof r?.ts === 'string')?.ts ?? null;
    const at = typeof jobStart?.ts === 'string' ? jobStart.ts
      : earliestTs ?? statSync(spinePath).mtime.toISOString();
    // `patient`: no spine record carries the run's workdir (verified against
    // src/run.js's own `job-start` emit, 2026-09-24) — reported honestly as
    // `null` rather than guessed from directory layout, which does not hold
    // across the archive's several naming conventions (see src/replayio.js's
    // own file-header comment).
    const row = {
      at, runid, job, spine: resolvedPath, patient: null, via: /** @type {const} */ ('backfill'),
    };
    const result = appendRun(row, opts);
    if (result.appended) {
      added += 1; addedRows.push(row); knownPaths.add(resolvedPath); knownRunids.add(runid);
    } else {
      // only reachable if two candidates in the SAME pass resolve to the
      // same path under different spellings, or an unexpected runid clash
      // appendRun itself caught — either way, honestly counted, never lost.
      alreadyListed += 1;
    }
  }

  return { added, alreadyListed, skipped, addedRows };
}

/**
 * One printable line per row for `bareloop runs` (no subcommand): `job
 * (runid) · date · spine path`, with `file missing` appended when the row's
 * `spine` no longer exists on disk (an archive moved/pruned since the row
 * was written — never silently listed as if it were still there).
 * @param {RunRow} row
 * @returns {string}
 */
export function formatRunRow(row) {
  const date = typeof row.at === 'string' ? row.at.slice(0, 10) : '(unknown date)';
  const missing = existsSync(row.spine) ? '' : ' — file missing';
  return `${row.job} (${row.runid}) · ${date} · ${row.spine}${missing}`;
}

/**
 * When a listed run started (its row's `at`), in ms; `null` when the stamp is not readable (never epoch 0).
 * @param {any} r
 * @returns {number|null}
 */
export function atMs(r) { return stampMs(r?.at); }

/**
 * Newest first, for `Array.sort`: a row whose time is unknown goes last. Equal times compare 0 (the caller breaks ties).
 * @param {any} a @param {any} b
 * @returns {number}
 */
export function newestFirst(a, b) {
  const x = atMs(a);
  const y = atMs(b);
  if (x === y) return 0;
  if (x === null) return 1;
  if (y === null) return -1;
  return y - x;
}

/**
 * A run's name for a person: `job (run-N)`, N from {@link runNumbers}. The ONE spelling (the panel, `bareloop export` and `bareloop run` all print it).
 * @param {string} job @param {number|undefined} n
 * @returns {string}
 */
export function runNameOf(job, n) { return `${job} (run-${n})`; }

/**
 * The ONE owner of run names (P6 item 7): runs of the same job (`row.job`) are numbered oldest `at` first, 1-based
 * (ties keep file order). A resume is one row, so it counts once; died and stopped runs are rows too. Every view
 * reads this number — the page never counts on its own.
 * @param {any[]} rows
 * @returns {Map<string, number>} runid → N
 */
export function runNumbers(rows) {
  /** @type {Map<string, any[]>} */
  const byJob = new Map();
  rows.forEach((row, index) => {
    if (!row || typeof row.runid !== 'string') return;
    const g = byJob.get(row.job) || [];
    g.push({ row, index });
    byJob.set(row.job, g);
  });
  /** @type {Map<string, number>} */
  const out = new Map();
  for (const g of byJob.values()) {
    g.sort((a, b) => ((atMs(a.row) ?? 0) - (atMs(b.row) ?? 0)) || (a.index - b.index));
    g.forEach(({ row }, i) => out.set(row.runid, i + 1));
  }
  return out;
}
