// "Is the last row a total?" (docs/product/ITEM33-BUILD.md "Addendum 2026-12-25"; FINDINGS F460). The ONE owner of it: the question's words, which sheets are asked, the cut of the run's OWN copy, the record on
// the input's `source.json` row (`lastRow`) and the report's line. No detection and no guess: the person says, per sheet. The person's file is never written.
import { readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { parseCsv } from './csv.js';
import { decodeInputBytes } from './text.js';
import { redactSecrets } from './validate.js';
import { isSheetInput } from './inputlook.js';
import { commitFrozenFiles } from './source.js';

/** the most of a row's text that is shown */
const ROW_SHOWN = 200;
const sha256 = (/** @type {Buffer} */ b) => createHash('sha256').update(b).digest('hex');

/**
 * The last row of a sheet and the sheet without it, or null when there are fewer than 2 data rows (leaving the only one out would empty the sheet). The cut is made on the DECODED text, just before the line the
 * last record starts on, and written as UTF-8: never a slice of the bytes, whose encoding is chosen over the whole file (an odd byte in the dropped row alone would change how the rest reads).
 * @param {Buffer} buf the sheet's bytes
 * @returns {{row: number, from: number, to: number, text: string, kept: Buffer}|null} `row` = the line the dropped record starts on, `from` / `to` = the lines of the first and last data row left
 */
export function lastRowOf(buf) {
  const text = decodeInputBytes(buf);
  const { rows } = parseCsv(text);
  if (rows.length < 2) return null;
  const last = rows[rows.length - 1];
  let at = 0;
  for (let line = 1; line < last.rowNumber; line += 1) at = text.indexOf('\n', at) + 1;
  const shown = redactSecrets(last.raw.join(', ')).replace(/[\r\n]+/g, ' ');
  return {
    row: last.rowNumber, from: rows[0].rowNumber, to: rows[rows.length - 2].rowNumber,
    text: shown.length > ROW_SHOWN ? `${shown.slice(0, ROW_SHOWN)}…` : shown,
    kept: Buffer.from(text.slice(0, at), 'utf8'),
  };
}

/** @param {{text: string}} found @returns {string} */
export const lastRowQuestion = (found) => `Is the last row a total?\n${found.text}`;

/**
 * The sheets to ask about: each CSV input that is a local file (a web, ticket or MCP row is not) with at least 2 data rows, read from the run's frozen copy.
 * @param {{inputs: {label: string, value: string}[], manifest: any, tree: string}} o
 * @returns {{label: string, sha256: string, found: NonNullable<ReturnType<typeof lastRowOf>>}[]}
 */
export function lastRowSheets({ inputs, manifest, tree }) {
  return inputs.filter(isSheetInput).flatMap((input) => {
    const row = manifest.inputs.find((/** @type {any} */ r) => r.label === input.label);
    if (!row || row.url !== undefined) return [];
    const found = lastRowOf(readFileSync(join(tree, row.rel)));
    return found === null ? [] : [{ label: input.label, sha256: row.sha256, found }];
  });
}

/**
 * Do what was answered to one sheet, and record it on its `source.json` row. `yes`: the copy loses its last row and is committed as the new seed; the row and the file list then describe the copy, and `lastRow`
 * keeps the line, its text and the person's file's own sha256 and size (what `src/changedinput.js` compares the live file with). `no`: only the answer is recorded.
 * @param {{tree: string, manifestPath: string, label: string, found: NonNullable<ReturnType<typeof lastRowOf>>, answer: 'yes'|'no'}} o
 * @returns {Promise<{ok: true, manifest: any}|{ok: false, error: string}>}
 */
export async function settleLastRow({ tree, manifestPath, label, found, answer }) {
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
  const row = manifest.inputs.find((/** @type {any} */ r) => r.label === label);
  if (answer !== 'yes') row.lastRow = { answer: 'no' };
  else {
    const at = join(tree, row.rel);
    const before = readFileSync(at);
    await writeFile(at, found.kept);
    const commit = await commitFrozenFiles(tree, 'bareloop: run start - a sheet without its last row');
    if (!commit.ok) return commit;
    row.lastRow = { answer: 'yes', row: found.row, from: found.from, to: found.to, text: found.text, sha256: row.sha256, bytes: before.length };
    row.sha256 = sha256(found.kept);
    manifest.files = manifest.files.map((/** @type {any} */ m) => (`input/${m.path}` === row.rel ? { ...m, bytes: found.kept.length, ...(m.sha256 === undefined ? {} : { sha256: row.sha256 }) } : m));
    manifest.seed = commit.seed;
  }
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
  return { ok: true, manifest };
}

/** what a run's record says was answered, by input label (what a start nobody can answer uses) @param {any} manifest @returns {Record<string, 'yes'|'no'>} */
export function lastRowAnswers(manifest) {
  const rows = Array.isArray(manifest?.inputs) ? manifest.inputs : [];
  return Object.fromEntries(rows.filter((/** @type {any} */ r) => r?.lastRow?.answer).map((/** @type {any} */ r) => [r.label, r.lastRow.answer]));
}

/**
 * The answer an earlier draft recorded for the same label AND the same file of the person's (a Revise / Start over), else null.
 * @param {string} manifestPath the earlier session's `source.json` @param {string} label @param {string} fileSha the sha256 of the person's file now
 * @returns {'yes'|'no'|null}
 */
export function carriedLastRow(manifestPath, label, fileSha) {
  let manifest;
  try { manifest = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { return null; }
  const row = (Array.isArray(manifest?.inputs) ? manifest.inputs : []).find((/** @type {any} */ r) => r?.label === label);
  return row?.lastRow && (row.lastRow.sha256 ?? row.sha256) === fileSha ? row.lastRow.answer : null;
}

/** the report's line for each sheet that had its last row left out; none otherwise @param {string} into the folder holding `source.json` @returns {string[]} */
export function lastRowNotes(into) {
  let manifest;
  try { manifest = JSON.parse(readFileSync(join(into, 'source.json'), 'utf8')); } catch { return []; }
  return (Array.isArray(manifest?.inputs) ? manifest.inputs : []).filter((/** @type {any} */ r) => r?.lastRow?.answer === 'yes')
    .map((/** @type {any} */ r) => `Sheet "${r.label}": rows ${r.lastRow.from} to ${r.lastRow.to} were read. Row ${r.lastRow.row} was left out: ${r.lastRow.text}`);
}
