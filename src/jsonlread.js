// The leaf of the JSONL readers: imports nothing of bareloop, so a low-level store (the trigger ledger) can use it without closing an import loop.
// `parseJsonlText` is the ONE line loop (`readJsonl` in src/legs.js adds the bad-line policy on top); `readAdvisoryJsonl` is the ONE reader of an
// ADVISORY store (learnings audit lines, MCP checks, imports list, trigger ledger, bundle history): a missing file is no records, a line that does
// not parse is SKIPPED and COUNTED, never silent (B1, 2026-11-30). Money and verdict books never use it: they read through `readJsonl(file, 'throw')`.
import { existsSync, readFileSync, statSync } from 'node:fs';

/** @param {string} file @returns {string|null} the file's stamp, `size:mtimeMs`, or null when it cannot be stat'ed: the ONE spelling the stamp caches (spines in src/legs.js, the trigger ledger) key on */
export function statSig(file) {
  try { const st = statSync(file); return `${st.size}:${st.mtimeMs}`; } catch { return null; }
}

/** set a key in a stat-sig cache kept to `max` entries: a NEW key at the cap drops the oldest first, a key already cached evicts nothing (the ONE spelling the spine and trigger-ledger caches use) @template K, V @param {Map<K, V>} map @param {number} max @param {K} key @param {V} value */
export function setBounded(map, max, key, value) {
  if (map.size >= max && !map.has(key)) map.delete(/** @type {K} */ (map.keys().next().value));
  map.set(key, value);
}

/**
 * @param {string} text
 * @returns {{ records: any[], bad: {line: number, message: string}[] }} every line that parses, and every non-blank line that does not (1-based)
 */
export function parseJsonlText(text) {
  /** @type {any[]} */
  const records = [];
  /** @type {{line: number, message: string}[]} */
  const bad = [];
  text.split('\n').forEach((line, i) => {
    if (line.trim() === '') return;
    try { records.push(JSON.parse(line)); } catch (/** @type {any} */ e) { bad.push({ line: i + 1, message: e.message }); }
  });
  return { records, bad };
}

/**
 * @param {string} file
 * @returns {{ records: any[], skipped: number }}
 */
export function readAdvisoryJsonl(file) {
  if (!existsSync(file)) return { records: [], skipped: 0 };
  const { records, bad } = parseJsonlText(readFileSync(file, 'utf8'));
  return { records, skipped: bad.length };
}
