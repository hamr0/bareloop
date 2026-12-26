// "Has a file input changed since the run froze it?" (ITEM33-BUILD "Addendum 2026-12-24", FINDINGS F458). The ONE look and the ONE maker of its sentences:
// the panel's detail, the engine's Accept and the terminal's door all call {@link changedInputs}. The live file's bytes are hashed and dropped: nothing from it
// reaches a record, a log, the AI or the page. Whether to look at all (the run waits at its door) is the caller's question (`doorWaiting`, src/reviewdoor.js).
import { closeSync, constants, fstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, isAbsolute } from 'node:path';
import { sourceNearSpine } from './runfiles.js';
import { isRubricFilesManifest } from './source.js';
import { dateTimeWords, refusalWords } from './refusalwords.js';

/**
 * @param {string} path @param {string} sha256 the frozen copy's hash @param {number} bytes the frozen copy's size
 * @returns {'same'|'changed'|'gone'|'unreadable'} `gone` = nothing at the path; `unreadable` = anything else that stops the look, never `same`
 */
function stateOf(path, sha256, bytes) {
  let fd = null;
  try {
    // non-blocking, then fstat before any read: a named pipe or a device never blocks and is never read
    fd = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK);
    const st = fstatSync(fd);
    if (!st.isFile()) return 'unreadable';
    // another size is another file: no read, so a file grown large since the run is never read
    if (st.size !== bytes) return 'changed';
    const buf = Buffer.alloc(bytes);
    let got = 0;
    for (let n = 1; got < bytes && n > 0; got += n) n = readSync(fd, buf, got, bytes - got, got);
    return got === bytes && createHash('sha256').update(buf).digest('hex') === sha256 ? 'same' : 'changed';
  } catch (e) {
    return /** @type {any} */ (e).code === 'ENOENT' ? 'gone' : 'unreadable';
  } finally {
    if (fd !== null) closeSync(fd);
  }
}

/**
 * One entry per file input of a rubric job on local files that is not the same as the run's frozen copy; `[]` for every other run, and when all are the same.
 * The person's own path is the signed spec's `inputs[].value`, joined by label to the rows of `source.json`; web, ticket and MCP rows are not looked at.
 * @param {{spinePath: string, spec: any}} o `spec` = the signed spec the run was judged by, or null when there is none (then nothing can be checked)
 * @returns {{state: 'changed'|'gone'|'unreadable', sentence: string, note: string}[]} `sentence` is what a record keeps; `note` is the line a waiting screen shows
 */
export function changedInputs({ spinePath, spec }) {
  const { sourceJsonPath } = sourceNearSpine(spinePath);
  if (sourceJsonPath === null) return [];
  /** @type {any} */
  let manifest;
  try { manifest = JSON.parse(readFileSync(sourceJsonPath, 'utf8')); } catch { return []; }
  if (!isRubricFilesManifest(manifest)) return [];
  const copied = Date.parse(manifest.fetchedAt);
  const files = manifest.inputs.filter((/** @type {any} */ r) => r && r.url === undefined && !r.ticket && !r.mcp).map((/** @type {any} */ row) => {
    const values = (Array.isArray(spec?.inputs) ? spec.inputs : []).filter((/** @type {any} */ i) => i?.label === row.label).map((/** @type {any} */ i) => i.value);
    const path = values.length === 1 && typeof values[0] === 'string' && isAbsolute(values[0]) ? values[0] : null;
    // a sheet whose last row was left out (src/lastrow.js): the copy is not the person's file, so the live file is held to the hash and size recorded of THEIR file
    const sha = row.lastRow?.sha256 ?? row.sha256;
    const bytes = row.lastRow?.bytes ?? (Array.isArray(manifest.files) ? manifest.files : []).find((/** @type {any} */ m) => `input/${m?.path}` === row.rel)?.bytes;
    const checkable = path !== null && typeof sha === 'string' && typeof bytes === 'number' && Number.isFinite(copied);
    return { path, name: basename(path ?? String(row.rel)), state: checkable ? stateOf(path, sha, bytes) : 'unreadable' };
  });
  return files.filter((/** @type {any} */ f) => f.state !== 'same').map((/** @type {any} */ f) => {
    // two of one name from different places are told apart by their paths, also when only one of them changed
    const said = f.path !== null && files.some((/** @type {any} */ o) => o.name === f.name && o.path !== f.path) ? f.path : f.name;
    const sentence = f.state === 'gone'
      ? refusalWords('changed-input', 'gone', { name: f.name, path: f.path, at: dateTimeWords(copied) })
      : f.state === 'changed'
        ? refusalWords('changed-input', 'changed', { name: said, at: dateTimeWords(copied) })
        : refusalWords('changed-input', 'unreadable', { name: said });
    // only the waiting screen's line for a changed file says what to press; the sentence a record keeps never does
    return { state: f.state, sentence, note: refusalWords('changed-input', 'note', { sentence, reuse: f.state === 'changed' }) };
  });
}
