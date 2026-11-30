// borrowed-from: fwdloop src/mcp-checks.js@6f9bd72 (the config home is bareloop's `keysHome`; the "newest OK tools" reader is kept for the New job card, R4)
// The log of `check tools` presses: `mcp-checks.jsonl` beside config.json in the config home. APPEND-ONLY: each press appends one line, nothing is ever rewritten or
// removed. A line is `{server, path, at, ok, tools:[{name, hint}]}` or `{server, path, at, ok:false, error}`. A tool row is a NAME and a hint (`read-only` or null),
// an error is a fixed plain sentence: no env value, no command line and no key is ever written here. The page shows the newest line per path and server.
// A torn or foreign line is skipped when reading, so a half-written last line never hides the earlier ones.
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { keysHome } from './keysfile.js';
import { readAdvisoryJsonl } from './jsonlread.js';

export const MCP_CHECKS_FILE = 'mcp-checks.jsonl';

/** @param {string|undefined} home the config home (undefined = `~/.config/bareloop`) */
export const mcpChecksFile = (home) => join(keysHome(home), MCP_CHECKS_FILE);

/** append ONE line; throws when it cannot be written @param {string|undefined} home @param {Record<string, any>} entry */
export function appendMcpCheck(home, entry) {
  mkdirSync(keysHome(home), { recursive: true, mode: 0o700 });
  appendFileSync(mcpChecksFile(home), `${JSON.stringify(entry)}\n`, { mode: 0o600 });
}

/** every well-formed line, oldest first, and how many lines could not be read; none when the file is missing @param {string|undefined} home @returns {{lines: any[], skipped: number}} */
function checkLines(home) {
  const read = readAdvisoryJsonl(mcpChecksFile(home));
  const lines = read.records.filter((r) => typeof r?.server === 'string' && typeof r?.path === 'string' && typeof r?.at === 'string');
  return { lines, skipped: read.skipped };
}

/** the newest line per `path\tserver`, and how many lines of the file could not be read @param {string|undefined} home @returns {{checks: Map<string, any>, skipped: number}} */
export function newestMcpChecks(home) {
  const out = new Map();
  const { lines, skipped } = checkLines(home);
  for (const r of lines) out.set(`${r.path}\t${r.server}`, r);
  return { checks: out, skipped };
}

/** the tool names of the newest OK line (with at least one tool) for this server at this path, or null @param {string|undefined} home @param {string} server @param {string} path @returns {string[]|null} */
export function newestOkMcpTools(home, server, path) {
  /** @type {string[]|null} */
  let tools = null;
  for (const r of checkLines(home).lines) {
    if (r.server !== server || r.path !== path || r.ok !== true || !Array.isArray(r.tools)) continue;
    const names = r.tools.map((/** @type {any} */ x) => x?.name).filter((/** @type {unknown} */ n) => typeof n === 'string' && n !== '');
    if (names.length > 0) tools = [...new Set(names)];
  }
  return tools;
}
