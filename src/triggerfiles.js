// T Part 2 (docs/product/PANEL-BUILD.md, "T: triggers build spec", C.2): the file triggers.
// Rewritten from fwdloop src/trigger-files.js. Poll-based, NOT fs.watch (EMFILE, and it misses atomic renames).
// This file only says WHAT to run ({path, sha, size}); starting the run, pinning the input and the busy,
// monthly and wouldAccept checks are the caller's (src/panel/schedules.js `fire`).
//
// Modes:   'updated' — one file;   'new' — one folder, top level only, regular files only.
// Symlinks are refused, checked at use time (realpathSync on the folder, lstat on the file), never lexically.
// A file is taken only after its size AND mtime were unchanged for STABLE_POLLS consecutive polls.
//
// Seen rows live in the job's ONE ledger (triggerledger.js reads and appends; every row carries `sig`):
//   { id, kind:'baseline'|'arrived'|'ran'|'dropped', sha, name, size, at, sig }  (+ `path` on arrived, `why` and `of` on dropped)
// 'baseline' = present when the trigger was armed: never runs. 'arrived' = a finished file with a never-seen sha was
// seen (a 2nd arrival of a dropped sha gets id `arrived:<sha>:<n>`). 'ran' = the CONSUMING row, written by the
// starter's `beforeSpawn` hook only AFTER busy, monthly and wouldAccept said yes (T16, RULED 2026-10-14): a refused
// start writes no `ran`, so the file stays at the head of the queue and the next tick tries again. A `released`
// row (a spawn error after `ran`) cancels the `ran`, and the file is retryable. 'dropped' = deleted or changed
// before its turn. A sha with a live `ran` row never arrives again, whatever its name or mtime.
// poll() writes nothing: it only reports finished files whose sha is new.
import {
  existsSync, lstatSync, readFileSync, readdirSync, realpathSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { appendRow, readLedger, withoutReleased } from './triggerledger.js';
import { compareNatural } from './natural.js';
import { refusalWords } from './refusalwords.js';

/** @typedef {{id:string, kind:'baseline'|'arrived'|'ran'|'dropped'|'unreadable'|'looked', sha:string, name:string, size:number, at:number, sig?:string, path?:string, why?:string, of?:string}} SeenRow */
/** @typedef {{path:string, sha:string, size:number}} ToRun */
/** @typedef {{path:string, why:string}} Refused */

/** Consecutive polls with the same size and mtime before a file is taken. (Two matches in a row = taken on the third sighting.) */
export const STABLE_POLLS = 2;

// `unreadable` / `looked` are the ticket look's own rows (src/triggertickets.js): a look that could not read, and the first look that read after one
const SEEN_KINDS = ['baseline', 'arrived', 'ran', 'dropped', 'unreadable', 'looked'];

/**
 * The seen-kind rows of the job's ledger that still count (a released `ran` does not). `sig` (the ticket look only) = just the rows of that signing; absent = every row.
 * @param {string} file @param {string} [sig] @returns {SeenRow[]}
 */
export function readSeen(file, sig) {
  return /** @type {SeenRow[]} */ (withoutReleased(readLedger(file).rows).filter((r) => SEEN_KINDS.includes(r.kind) && (sig === undefined || r.sig === sig)));
}

/**
 * The ONE appender here: write-once by live id (a second row with the same id is not written). With `sig` (the ticket look) the id is unique within that signing and the row is stamped with it.
 * @param {string} file @param {SeenRow} row @param {string} [sig] @returns {boolean} written
 */
export function appendSeen(file, row, sig) {
  if (readSeen(file, sig).some((r) => r.id === row.id)) return false;
  appendRow(file, sig === undefined ? row : { ...row, sig });
  return true;
}
/** Rows of one sha, file order. @param {SeenRow[]} rows @param {string} sha */
const ofSha = (rows, sha) => rows.filter((r) => r.sha === sha);
/** An arrived row is still waiting: neither its sha ran nor a dropped row names it. @param {SeenRow[]} rows @param {SeenRow} a */
const waiting = (rows, a) => a.kind === 'arrived'
  && !rows.some((r) => (r.kind === 'ran' && r.sha === a.sha) || (r.kind === 'dropped' && ((/** @type {any} */ (r)).of ?? `arrived:${r.sha}`) === a.id));

/**
 * Does this finished version arrive? Item 6 + am2: only a sha that already RAN never arrives again; one already arrived and still queued does not
 * arrive twice; one that was dropped (never ran) may. A `baseline` blocks only while it is still the starting point: file-updated = until the file
 * has changed away (any later arrived/ran/dropped row of ANOTHER sha); new-file = for that sha for good (hamr 2026-10-13: content present at arm never runs, so a renamed or copied baseline file is not new).
 * @param {SeenRow[]} rows @param {{sha:string}} it @param {'new'|'updated'} mode
 */
function arrives(rows, it, mode) {
  const mine = ofSha(rows, it.sha);
  if (mine.some((r) => r.kind === 'ran' || waiting(rows, r))) return false;
  const bi = rows.findLastIndex((r) => r.kind === 'baseline' && r.sha === it.sha);
  if (bi < 0) return true;
  return mode === 'updated' && rows.slice(bi + 1).some((r) => r.kind !== 'baseline' && r.sha !== it.sha);
}

/** Arrived rows are never overwritten: the 2nd arrival of a sha (after a drop) gets its own id. @param {string} ledger @param {ToRun & {name?:string}} item @param {number} at the scheduler's clock, never the file's mtime @param {string} sig */
export function recordArrived(ledger, item, at, sig) {
  const rows = readSeen(ledger);
  if (rows.some((r) => r.sha === item.sha && (r.kind === 'ran' || waiting(rows, r)))) return false; // one writer decides: ran or already queued
  const n = rows.filter((r) => r.kind === 'arrived' && r.sha === item.sha).length;
  return appendSeen(ledger, { id: n ? `arrived:${item.sha}:${n}` : `arrived:${item.sha}`, kind: 'arrived', sha: item.sha, name: basename(item.path), size: item.size, path: item.path, at, sig });
}
/** The consuming row. Called ONLY by the starter's `beforeSpawn` hook, after the starter agreed (T16). @param {string} ledger @param {{sha:string, path:string, size:number}} item @param {number} at @param {string} sig */
export const recordRan = (ledger, item, at, sig) => appendSeen(ledger, { id: `ran:${item.sha}`, kind: 'ran', sha: item.sha, name: basename(item.path), size: item.size, at, sig });
/** `of` = the arrived row it cancels (item.id when a queue row is passed). @param {string} ledger @param {{sha:string, path:string, size:number, id?:string}} item @param {string} why a plain reason: deleted, changed, schedule-changed, schedule-cancelled @param {number} at @param {string} sig */
export function recordDropped(ledger, item, why, at, sig) {
  const of = item.id ?? `arrived:${item.sha}`;
  return appendSeen(ledger, { id: `dropped:${of}`, kind: 'dropped', sha: item.sha, name: basename(item.path), size: item.size, why, at, of, sig });
}

/**
 * The queue: arrived and neither ran nor dropped, oldest arrival first. Identical arrival times: by name (numbers as numbers, `#9` before `#10`), then by sha (deterministic).
 * @param {SeenRow[]} rows @returns {(SeenRow & {path:string})[]}
 */
export function queueOf(rows) {
  const cmp = (/** @type {string} */ x, /** @type {string} */ y) => (x < y ? -1 : x > y ? 1 : 0);
  return /** @type {any} */ (rows.filter((r) => waiting(rows, r)))
    .sort((x, y) => x.at - y.at || compareNatural(x.name, y.name) || cmp(x.sha, y.sha));
}

/**
 * At a queued file's turn, look at it again, at use time: lstat (no symlink, a regular file), realpath of its folder, re-hash.
 * @param {{path:string, sha:string}} item
 * @returns {{state:'ok', path:string, sha:string, size:number} | {state:'deleted', say:string} | {state:'changed', sha:string}}
 */
export function recheck(item) {
  let parent;
  try { parent = realpathSync(dirname(item.path)); } catch { return { state: 'deleted', say: refusalWords('trigger-file', 'folder-gone', {}) }; }
  const p = join(parent, basename(item.path));
  let st;
  try { st = lstatSync(p); } catch { return { state: 'deleted', say: refusalWords('trigger-file', 'deleted', {}) }; }
  if (st.isSymbolicLink() || !st.isFile()) return { state: 'deleted', say: refusalWords('trigger-file', 'not-regular', {}) };
  let buf;
  try { buf = readFileSync(p); } catch { return { state: 'deleted', say: refusalWords('trigger-file', 'deleted', {}) }; }
  const sha = sha256(buf);
  return sha === item.sha ? { state: 'ok', path: p, sha, size: buf.length } : { state: 'changed', sha };
}

/** @param {Buffer} buf */
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/**
 * The target is usable NOW, or an Error naming why: a file that is not a symlink and not something else (a file that does not exist yet
 * is allowed: it may arrive), a folder that exists, resolved with realpathSync. The one rule `arm` and a door's set-time check share.
 * @param {'new'|'updated'} mode @param {string} target
 */
export function checkTarget(mode, target) {
  if (mode === 'updated') {
    if (existsSync(target) && lstatSync(target).isSymbolicLink()) throw new Error(refusalWords('trigger-file', 'symlink', { path: target }));
    if (existsSync(target) && !lstatSync(target).isFile()) throw new Error(refusalWords('trigger-file', 'not-a-file', { path: target }));
  } else {
    let real;
    try { real = realpathSync(target); } catch { throw new Error(refusalWords('trigger-file', 'folder-missing', { path: target })); }
    if (!lstatSync(real).isDirectory()) throw new Error(refusalWords('trigger-file', 'not-a-folder', { path: target }));
  }
}

/**
 * @param {{mode:'new'|'updated', target:string, ledger:string, sig:string, now?:() => number}} opts target = folder (new) or file (updated)
 */
export function createFileTrigger({ mode, target, ledger, sig, now = Date.now }) {
  if (mode !== 'new' && mode !== 'updated') throw new Error(`file trigger mode "${mode}" is not one of new, updated`);
  /** @type {Map<string, {key:string, same:number, takenKey:string|null}>} */
  const track = new Map();
  const toldRefused = new Set();

  /**
   * The regular-file candidates right now, re-resolved at use time.
   * @returns {{files:string[], refused:Refused[]}}
   */
  function candidates() {
    /** @type {Refused[]} */ const refused = [];
    if (mode === 'updated') {
      let parent;
      try { parent = realpathSync(dirname(target)); } catch { return { files: [], refused }; }
      const p = join(parent, basename(target));
      let st;
      try { st = lstatSync(p); } catch { return { files: [], refused }; }
      if (st.isSymbolicLink()) return { files: [], refused: [{ path: p, why: refusalWords('trigger-file', 'symlink', { path: p }) }] };
      if (!st.isFile()) return { files: [], refused: [{ path: p, why: refusalWords('trigger-file', 'not-a-file', { path: p }) }] };
      return { files: [p], refused };
    }
    let real;
    try { real = realpathSync(target); } catch { return { files: [], refused }; }
    const files = [];
    for (const name of readdirSync(real)) {
      const p = join(real, name);
      let st;
      try { st = lstatSync(p); } catch { continue; }
      if (st.isSymbolicLink()) refused.push({ path: p, why: refusalWords('trigger-file', 'symlink', { path: p }) });
      else if (st.isFile()) files.push(p);
    }
    return { files, refused };
  }

  /** Validate the target now and record what is already there as the baseline: it never runs. */
  function arm() {
    checkTarget(mode, target);
    for (const p of candidates().files) {
      const buf = readFileSync(p);
      const sha = sha256(buf);
      appendSeen(ledger, { id: `baseline:${sha}:${basename(p)}`, kind: 'baseline', sha, name: basename(p), size: buf.length, at: now(), sig }); // write-once: re-arming adds nothing
    }
  }

  /** @param {string} p @param {{key:string}} t @returns {ToRun|null|'changed'} null = this sha already ran */
  function take(p, t) {
    const buf = readFileSync(p);
    const st2 = lstatSync(p);
    if (`${st2.size}:${st2.mtimeMs}` !== t.key) return 'changed'; // changed while reading: retry next poll
    const sha = sha256(buf);
    if (!arrives(readSeen(ledger), { sha }, mode)) return null; // ran, still queued, or still the starting point
    return { path: p, sha, size: buf.length };
  }

  /**
   * One poll. Synchronous, so a caller drives it from setInterval and a test drives it by hand.
   * @returns {{arrived: ToRun[], refused: Refused[]}} finished files with a never-seen sha (the caller records them); refused paths are told once per trigger object
   */
  function poll() {
    const { files, refused } = candidates();
    const arrived = [];
    const present = new Set(files);
    for (const p of [...track.keys()]) if (!present.has(p)) track.delete(p);
    for (const p of files) {
      let st;
      try { st = lstatSync(p); } catch { continue; }
      const key = `${st.size}:${st.mtimeMs}`;
      let t = track.get(p);
      if (!t) { t = { key, same: 0, takenKey: null }; track.set(p, t); } else if (t.key !== key) { t.key = key; t.same = 0; } else t.same++;
      if (t.same >= STABLE_POLLS && t.takenKey !== key) {
        let got;
        try { got = take(p, t); } catch { continue; } // vanished while reading
        if (got === 'changed') continue;
        t.takenKey = key;
        if (got) arrived.push(got);
      }
    }
    const told = refused.filter((r) => !toldRefused.has(r.path));
    for (const r of told) toldRefused.add(r.path);
    return { arrived, refused: told };
  }

  return { arm, poll };
}
