// Layer 2: the exit evaluator — the SHELL's own fixed code for the closed
// exit menu (PRD v1.12 §3). An exit is declarative data; nothing here ever
// executes agent-authored text. Doctrine wired in, not promised:
//
//   - exits verify FORM, not truth: progress gates only; the operator's close
//     stays the one arbiter (checks decide nothing, mint nothing).
//   - `tree-changed` reads OUTCOME — real bytes vs a pre-step snapshot taken
//     by `snapshotScope` — never git status (always shows the planted bug,
//     F45) and never gate intent (the F43 identical-refire trap: an allowed
//     write that lands the same bytes is NOT a change).
//   - a failing exit's detail is a MECHANICAL gap (a named wall, a count) —
//     the genre that converts (F38/F46). One detail is NOT names-and-counts:
//     `json-valid` embeds `JSON.parse`'s own message and V8 quotes a window of
//     the SOURCE inside it, so it can carry file bytes the worker chose. The
//     CALLER scrubs, not this module: `runPlan` redacts every detail (the ONE
//     `SECRET_PATTERNS` inventory) at the emission boundary, before anything
//     rides the spine, which is append-only forever. `evalExits` is a public
//     export — a direct caller wiring results into its own log applies its own
//     redaction.
//   - `check-passes` delegates through the `runCheck` seam the runner wires
//     to the full runClose machinery; the evaluator itself never spawns. An
//     unwired or throwing check fails CLOSED (the broken-close class: an
//     unrunnable check is a stop, never a silent pass).

import { createHash } from 'node:crypto';
import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { globToPrefix } from './validate.js';
import { refusalWords } from './refusalwords.js';

/** The check gap is ALREADY bounded upstream by runClose's boundGap (head +
 * gapKeep block ≤ 8192 + tail ≈ 10KB, with the failing-test NAMES preserved).
 * The evaluator must NOT re-truncate it: a 400-char clamp deletes exactly those
 * `not ok`/`FAILED` names — the mechanical gap the F46 conversion mechanism
 * feeds the worker (F28 reintroduced). This cap is a defensive backstop above
 * boundGap's own envelope: a normal bounded gap passes through intact, and only
 * a pathological seam that returned an unbounded gap would ever be trimmed.
 *
 * Exported for the ONE reason `boundGap`/`GAP_KEEP_TRIM_MARKER` are (src/ralph.js):
 * the replan brief re-bounds this same artifact one seam later (`closeGapBlock`), and
 * a second hand-spelled ceiling there would be a second answer to "how big may a
 * check gap be" — the two would drift on exactly the property that matters, whether
 * the `not ok`/`FAILED` names survive. */
export const CHECK_GAP_MAX = 12000;

/** @typedef {{ type: string, pass: boolean, detail?: string, fault?: string, limitMs?: number }} ExitResult
 * `fault` present means the INSTRUMENT could not judge (unwired snapshot/seam,
 * a check in runClose's forbidden zone) — it carries the runClose verdict name
 * ('failed'|'timed-out'|'killed'|'crashed') so the micro-loop escalates through
 * the same CLOSE_FAULTS taxonomy instead of feeding a fake gap to the worker.
 * A plain pass:false with no fault is honest worker feedback. */

/**
 * Snapshot the file state under a scope prefix — the "before" side of
 * `tree-changed`. Content hashes, not mtimes: only real bytes count as
 * outcome. A scope directory that does not exist yet snapshots empty (the
 * step creating it IS the change). Never throws on a missing dir.
 * @param {string} dir absolute workdir (the run directory)
 * @param {string} scope a validated scope glob (e.g. `tests/**`)
 * @returns {Promise<Map<string, string>>} relative path → sha256
 */
export async function snapshotScope(dir, scope) {
  const prefix = globToPrefix(scope);
  /** @type {Map<string, string>} */
  const snap = new Map();
  // A scope whose prefix names a single regular FILE (a file-valued writeScope
  // becomes `src/x.js/**`) snapshots that one file, keyed by the prefix itself —
  // readdir on a file throws ENOTDIR, which read as an empty tree forever (F212).
  try {
    if ((await stat(join(dir, prefix))).isFile()) {
      snap.set(prefix, createHash('sha256').update(await readFile(join(dir, prefix))).digest('hex'));
      return snap;
    }
  } catch { /* missing or unreadable: fall through to the directory path */ }
  /** @type {string[]} */
  let entries;
  try {
    entries = /** @type {string[]} */ (await readdir(join(dir, prefix), { recursive: true, encoding: 'utf8' }));
  } catch {
    return snap; // missing scope dir = empty snapshot, never a throw
  }
  for (const rel of entries) {
    const full = join(dir, prefix, rel);
    let body;
    try { body = await readFile(full); } catch { continue; } // directories and vanished files skip
    snap.set(`${prefix}/${rel.replaceAll('\\', '/')}`, createHash('sha256').update(body).digest('hex'));
  }
  return snap;
}

/**
 * Evaluate a step's exits — AND-only (decision 8): the step passes iff EVERY
 * listed exit passes. All exits are evaluated (never short-circuit): the gap
 * must name every wall, not the first one hit.
 * @param {Array<Record<string, any>>} exits validated exit items
 * @param {{ dir: string, snapshot?: Map<string, string>, runCheck?: (name: string) => Promise<{pass: boolean, gap?: string}> }} ctx
 *   `dir`: the run directory; `snapshot`: the pre-step `snapshotScope` result
 *   (required by tree-changed — absent fails closed); `runCheck`: the runner's
 *   runClose-backed seam (required by check-passes — absent fails closed).
 * @returns {Promise<{ pass: boolean, results: ExitResult[] }>}
 */
export async function evalExits(exits, { dir, snapshot, runCheck }) {
  /** @type {ExitResult[]} */
  const results = [];
  for (const e of exits) {
    results.push(await evalOne(e, { dir, snapshot, runCheck }));
  }
  return { pass: results.every((r) => r.pass), results };
}

/**
 * @param {Record<string, any>} e
 * @param {{ dir: string, snapshot?: Map<string, string>, runCheck?: (name: string) => Promise<{pass: boolean, gap?: string}> }} ctx
 * @returns {Promise<ExitResult>}
 */
async function evalOne(e, { dir, snapshot, runCheck }) {
  if (e.type === 'artifact-written') {
    let body;
    try { body = await readFile(join(dir, e.path), 'utf8'); } catch {
      return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'not-written', { path: e.path }) };
    }
    if (body.length === 0) return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'empty', { path: e.path }) };
    if (e.pattern !== undefined && !new RegExp(e.pattern, 'm').test(body)) {
      return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'pattern-mismatch', { path: e.path, pattern: e.pattern }) };
    }
    return { type: e.type, pass: true };
  }

  if (e.type === 'tree-changed') {
    if (!(snapshot instanceof Map)) {
      // fail CLOSED as a FAULT: without the before-side this instrument is
      // blind — it must never read "changed" (F45) and never feed the miss to
      // the worker as if it were inaction
      return { type: e.type, pass: false, fault: 'failed', detail: refusalWords('exit-eval', 'no-snapshot', { scope: e.scope }) };
    }
    const now = await snapshotScope(dir, e.scope);
    // deletions count only WITHIN this exit's own scope: the step's `snapshot`
    // is merged across every tree-changed scope, so an unscoped keys() walk
    // would read a SIBLING scope's files (absent from this re-scan) as deletions
    // and pass an unchanged scope by borrowing the other's change.
    const prefix = globToPrefix(e.scope);
    const underScope = (/** @type {string} */ p) => p === prefix || p.startsWith(`${prefix}/`);
    let changed = 0;
    for (const [path, hash] of now) if (snapshot.get(path) !== hash) changed++;
    for (const path of snapshot.keys()) if (underScope(path) && !now.has(path)) changed++; // deletions are real changes
    if (changed === 0) {
      return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'unchanged', { scope: e.scope }) };
    }
    // a file-valued writeScope (`src/x.js/**`) snapshots that one file keyed by the prefix itself: name the file,
    // never the glob path that does not exist on disk
    if (snapshot.has(prefix) || now.has(prefix)) return { type: e.type, pass: true, detail: `${prefix} changed` };
    return { type: e.type, pass: true, detail: refusalWords('exit-eval', 'files-changed', { changed, scope: e.scope }) };
  }

  if (e.type === 'json-valid') {
    let body;
    try { body = await readFile(join(dir, e.path), 'utf8'); } catch {
      return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'not-written', { path: e.path }) };
    }
    try { JSON.parse(body); } catch (err) {
      return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'not-json', { path: e.path, message: String(/** @type {Error} */ (err).message).slice(0, 200) }) };
    }
    return { type: e.type, pass: true };
  }

  if (e.type === 'check-passes') {
    if (typeof runCheck !== 'function') {
      return { type: e.type, pass: false, fault: 'failed', detail: refusalWords('exit-eval', 'check-unwired', { name: e.name }) };
    }
    try {
      const r = await runCheck(e.name);
      if (r.pass) return { type: e.type, pass: true };
      // the seam's fault (a runClose forbidden-zone verdict) rides through by
      // NAME: 'crashed' keeps its F32 routing (worker-crash after writes —
      // the F46 broken-test mechanism), 'timed-out' keeps its own decision
      if (typeof (/** @type {any} */ (r).fault) === 'string') {
        return { type: e.type, pass: false, fault: /** @type {any} */ (r).fault, detail: `check "${e.name}": ${(r.gap ?? '').slice(0, CHECK_GAP_MAX)}`, ...(typeof (/** @type {any} */ (r).limitMs) === 'number' ? { limitMs: /** @type {any} */ (r).limitMs } : {}) };
      }
      return { type: e.type, pass: false, detail: refusalWords('exit-eval', 'check-red', { name: e.name, gap: (r.gap ?? '').slice(0, CHECK_GAP_MAX) }) };
    } catch (err) {
      return { type: e.type, pass: false, fault: 'failed', detail: refusalWords('exit-eval', 'check-crashed', { name: e.name, message: String(/** @type {Error} */ (err).message).slice(0, 200) }) };
    }
  }

  // belt — the validator already reds unknown types; the evaluator must not
  // silently pass what it cannot judge
  return { type: String(e.type), pass: false, fault: 'failed', detail: refusalWords('exit-eval', 'unknown-type', { type: e.type }) };
}
