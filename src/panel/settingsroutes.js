// rewritten-from: fwdloop src/panel/settings.js@f9449e8 (the Providers routes; the Money routes are bareloop's own)
// PANEL-BUILD.md P4a / P8 — Settings routes (`/api/settings/*`). A separate module from the
// authoring routes on purpose: the chat/authoring session can reach NO route here (it has
// no path to this file's handlers), and every route here is behind the same human-click
// guard (per-server-start token + Origin/Host, `checkHumanGuard`) — GET too, because the
// pages these serve name key variables and spend.
//
// Providers (P8): the rows are the keys file's filled lines (plus a shell-only key that config
// already names); API shape / Base URL / old-max_tokens save to config.json `keys.<ENV NAME>`
// and the model lines to `models.<ENV NAME>` (src/providerrows.js is the one owner of the rows).
// Test and Refresh are ONE free GET of `<Base URL>/models` (src/modellist.js), never a completion,
// and write no spend row. Every refusal is a plain sentence in `say`; the page shows `say`, never
// a code or an HTTP status.
//
// Every write goes to `~/.config/bareloop/config.json` through `src/config.js` (the one
// writer); the monthly limit is a person's own number, set by hand — nothing here (and
// nothing the agent can reach) raises it on their behalf. Key VALUES never appear in any
// response: names and found / not set only.
import { checkHumanGuard } from './authorroutes.js';
import {
  readConfig, updateConfig, ConfigError, providerFieldProblem, cleanBaseUrl, modelsProblem,
} from '../config.js';
import { spendSummary, monthlyLimitOf } from '../monthly.js';
import { openInOs } from '../opener.js';
import { loadKeysEnv, keysFilePath, keysHome, filledKeyNames, ensureKeysFile } from '../keysfile.js';
import { SHAPES } from '../providershapes.js';
import { keyRows, effectiveModels, usableKey, rowNamesOf } from '../providerrows.js';
import { apiKeyProblem } from '../providers.js';
import { listModels } from '../modellist.js';
import { homedir } from 'node:os';
import { listServerTools } from 'bare-agent/mcp';
import { mcpPathProblem } from '../config.js';
import { mcpSources, expandMcpPath, DEFAULT_MCP_PLACES } from '../mcpsources.js';
import { appendMcpCheck, newestMcpChecks } from '../mcpchecks.js';
import { countMcpUse } from '../mcpuse.js';
import { MCP_PASS_ENV } from '../ticketmcp.js';
import { readRunList } from '../runlist.js';
import { refusalWords, guardRefusedLine } from '../refusalwords.js';
import { sendJson } from './http.js';

const MCP_CHECK_MS = 15000;

/**
 * `openFolderSpawn` / `platform` are test seams for the Open keys folder button (a real caller passes
 * neither: `child_process.spawn` and `process.platform`). `mcpHome` is the test seam for the person's home folder the four MCP config places
 * live under and where `check tools` starts a server (a real caller passes none: `os.homedir()`), so a test reads a fixture home, never the real `~`.
 * @param {{ port: number, token: string, home?: string, mcpHome?: string, env?: Record<string,string|undefined>,
 *   fetchImpl?: typeof fetch, now?: () => number, openFolderSpawn?: (cmd: string, args: string[], o: object) => any,
 *   platform?: string }} opts
 */
export function createSettingsRoutes(opts) {
  const fetchImpl = opts.fetchImpl ?? fetch;
  /** the env keys are looked up in: the door's env (shell + keys file), re-read against the
   * keys file on every call so "Reload keys" is just another request. NAMES leave this
   * module; values never do.
   * @returns {ReturnType<typeof loadKeysEnv>} */
  const keys = () => loadKeysEnv({ env: opts.env, home: opts.home });

  /**
   * The row names: every key in the keys file with a value, plus a key only the SHELL holds when
   * config already names it (`keys.<ENV>` or `models.<ENV>`).
   * @param {Record<string, any>} config
   * @returns {{ filled: string[], shellOnly: string[], all: string[] }}
   */
  function rowNames(config) {
    const filled = filledKeyNames(opts.home);
    const all = rowNamesOf(filled, config, opts.env ?? process.env);
    return { filled, shellOnly: all.filter((n) => !filled.includes(n)), all };
  }
  /** config.json, or a plain-words problem (never read as "nothing set"). @returns {{config: Record<string, any>, problem: string|null}} */
  function config() {
    const c = readConfig({ home: opts.home });
    return c.problem ? { config: {}, problem: refusalWords('settings-read', 'config-broken', {}) } : { config: c.config, problem: null };
  }
  /** @param {string} refused @param {string} say @param {number} [status] */
  const refuse = (refused, say, status = 400) => ({ status, body: { ok: false, refused, say } });
  /** @param {number} status @param {any} body */
  const reply = (status, body) => ({ status, body });
  /** The row a request names, or null: only a key that is a row is a provider. @param {unknown} slot @param {Record<string, any>} cfg */
  const slotOf = (slot, cfg) => (typeof slot === 'string' && rowNames(cfg).all.includes(slot) ? slot : null);

  /** One row's key for a header only; or `{why}` in plain words. @param {string} slot @param {ReturnType<typeof loadKeysEnv>} k @returns {{ key?: string, why?: string }} */
  function keyFor(slot, k) {
    if (k.unreadable) return { why: String(k.warning) };
    const value = k.env[slot];
    if (value === undefined || value === '') return { why: refusalWords('settings-key', 'not-set', {}) };
    if (value !== 'null' && apiKeyProblem(value)) return { why: refusalWords('settings-key', 'bad', {}) };
    return { key: /** @type {string} */ (usableKey(value)) };
  }

  /**
   * Test and Refresh: the ONE free GET (src/modellist.js) for a row. `{unknown:true}` when the slot is not a row.
   * @param {unknown} rawSlot
   * @returns {Promise<{unknown: true}|{ok: true, models: string[], ms: number}|{ok: false, why: string}>}
   */
  async function listFor(rawSlot) {
    const c = config();
    const k = keys();
    const slot = slotOf(rawSlot, c.config);
    if (!slot) return { unknown: true };
    if (c.problem) return { ok: false, why: c.problem };
    const row = keyRows({ filled: [slot], config: c.config })[0];
    // the address comes first: a row with no address has nothing to send yet
    if (row.baseUrl.trim() === '') return { ok: false, why: refusalWords('settings-test', 'no-base-url', { slot }) };
    const kf = keyFor(slot, k);
    if (kf.why) return { ok: false, why: kf.why };
    const r = await listModels({ shape: row.provider, baseUrl: row.baseUrl, key: /** @type {string} */ (kf.key), fetchImpl });
    return r.ok ? r : { ok: false, why: r.why };
  }

  /** The Providers GET. */
  function providers() {
    const k = keys();
    const c = config();
    const names = rowNames(c.config);
    const rows = keyRows({ filled: names.all, config: c.config });
    const spend = spendSummary({ home: opts.home, now: opts.now, rows });
    return reply(200, {
      ok: true,
      keysFile: { path: keysFilePath(opts.home), exists: k.exists, refusal: k.warning },
      configProblem: c.problem,
      shapes: SHAPES.map((x) => ({ id: x.id, label: x.label })),
      rows: rows.map((r) => {
        const raw = k.env[r.envName];
        let keyStatus = 'not set';
        if (k.unreadable) keyStatus = 'refused — see above';
        else if (raw && raw !== 'null' && apiKeyProblem(raw)) keyStatus = refusalWords('settings-key', 'bad', {});
        else if (names.filled.includes(r.envName)) keyStatus = 'set in file';
        else if (names.shellOnly.includes(r.envName)) keyStatus = 'found in shell';
        const own = spend.tokensByModel[r.envName] ?? {};
        return {
          slot: r.envName, label: r.envName, envVar: r.envName, keyStatus,
          shape: r.provider, baseUrl: r.baseUrl, legacyMaxTokens: r.legacyMaxTokens,
          tokens: spend.tokensByRow[r.envName] ?? 0,
          models: r.models.map(({ model, use, inPerM, outPerM }) => ({
            model, use, ...(inPerM === undefined ? {} : { inPerM }), ...(outPerM === undefined ? {} : { outPerM }),
            // this model's own tokens from the spend rows that name it; absent = no row names it (never 0)
            ...(Object.hasOwn(own, model) ? { tokens: own[model] } : {}),
          })),
        };
      }),
    });
  }

  /**
   * Save one model line: {slot, model, use?, inPerM?, outPerM?}. A field left out keeps the line's value; a price
   * `null` clears it. The WHOLE list is judged by `modelsProblem` (the one rule) before anything is written.
   * @param {any} body
   */
  function modelRoute(body) {
    const c = config();
    const k = keys();
    const slot = slotOf(body?.slot, c.config);
    if (!slot) return refuse('unknown-provider', refusalWords('settings-refused', 'unknown-provider', {}));
    if (c.problem) return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    if (Object.hasOwn(body, 'cachedInPerM')) {
      return refuse('bad-price', refusalWords('settings-save', 'cached-price', {}));
    }
    if (typeof body.model !== 'string') return refuse('bad-model', refusalWords('settings-save', 'pick-model', {}));
    const list = effectiveModels(slot, c.config).map((m) => ({ ...m }));
    /** @type {Record<string, any>|undefined} */
    let line = list.find((m) => m.model === body.model);
    if (!line) { line = { model: body.model, use: false }; list.push(/** @type {any} */ (line)); }
    if (Object.hasOwn(body, 'use')) line.use = body.use;
    for (const f of /** @type {const} */ (['inPerM', 'outPerM'])) {
      if (!Object.hasOwn(body, f)) continue;
      if (body[f] === null) delete line[f];
      else line[f] = body[f];
    }
    const problem = modelsProblem(list);
    if (problem) return refuse('bad-model', problem);
    try {
      updateConfig({ models: { [slot]: list } }, { home: opts.home });
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    }
    return reply(200, { ok: true, slot });
  }

  /** Save a row's shape, Base URL and old-max_tokens tick. Every field is judged first; write only if all pass. @param {any} body */
  function providerRoute(body) {
    const c = config();
    const slot = slotOf(body?.slot, c.config);
    if (!slot) return refuse('unknown-provider', refusalWords('settings-refused', 'unknown-provider', {}));
    if (c.problem) return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    /** @type {Record<string, string>} */
    const say = { shape: refusalWords('settings-save', 'bad-shape', {}), baseUrl: refusalWords('settings-save', 'bad-base-url', {}), legacyMaxTokens: refusalWords('settings-save', 'bad-legacy-max-tokens', {}) };
    /** @type {Record<string, string|boolean|null>} */
    const patch = {};
    for (const key of Object.keys(say)) {
      if (!Object.hasOwn(body, key)) continue;
      const v = body[key];
      const clearUrl = key === 'baseUrl' && v === '';
      if (!clearUrl && providerFieldProblem(key, v) !== null) return refuse('bad-provider', say[key]);
      patch[key] = clearUrl ? null : (key === 'baseUrl' ? cleanBaseUrl(v) : v);
    }
    if (Object.keys(patch).length === 0) return refuse('bad-provider', refusalWords('settings-save', 'nothing-to-save', {}));
    try {
      updateConfig({ keys: { [slot]: patch } }, { home: opts.home });
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    }
    return reply(200, { ok: true, slot });
  }

  /**
   * Open the FOLDER of the server's own keys file (never a file, never an editor, never a path from the request) in the OS file manager:
   * argv array, no shell, detached. Another OS, a failed spawn, or a test process with no injected opener: `opened:false` + the path,
   * which the page shows as text.
   * @param {any} body
   * @returns {Promise<{status: number, body: any}>}
   */
  function openKeysFolder(body) {
    if (body !== null && typeof body === 'object' && Object.keys(body).length > 0) {
      return Promise.resolve(refuse('no-path-allowed', refusalWords('settings-open', 'path-sent', {})));
    }
    const dir = keysHome(opts.home);
    const cannot = () => reply(200, { ok: true, opened: false, path: dir });
    // under a test process (NODE_ENV=test or `node --test`) nothing is spawned unless a test injected an opener
    const underTest = process.env.NODE_ENV === 'test' || process.env.NODE_TEST_CONTEXT !== undefined;
    return openInOs(dir, { platform: opts.platform, spawnFn: opts.openFolderSpawn, underTest })
      .then((opened) => (opened ? reply(200, { ok: true, opened: true, path: dir }) : cannot()));
  }


  // ---- Settings > MCP (piece 7). Reads the MCP config files (never writes them) and shows names, flags and counts only: no command, args, env or key.
  /** @type {Set<string>} */
  const checking = new Set();
  /** a tool hint as the page shows it: only `readOnlyHint: true` is a hint; anything else is "no hint" (null) @param {any} a */
  const hintOf = (a) => (a?.readOnlyHint === true ? 'read-only' : null);
  const sources = () => mcpSources({ ...(opts.home === undefined ? {} : { home: opts.home }), ...(opts.mcpHome === undefined ? {} : { mcpHome: opts.mcpHome }) });

  function mcpGet() {
    const src = sources();
    const names = [...new Set(src.places.flatMap((p) => p.servers.map((x) => x.name)))];
    const { use, skipped: useSkipped } = countMcpUse(readRunList({ home: opts.home }).rows, names);
    const { checks, skipped: checksSkipped } = newestMcpChecks(opts.home);
    const places = src.places.map((p) => ({
      path: p.path,
      added: p.added,
      status: p.status,
      servers: p.servers.map((x) => {
        const u = use.get(x.name);
        const c = x.remote || x.shadowedBy !== null ? null : checks.get(`${p.path}\t${x.name}`) ?? null;
        return {
          name: x.name,
          remote: x.remote,
          shadowedBy: x.shadowedBy,
          check: c === null ? null : (c.ok === true && Array.isArray(c.tools)
            ? { at: c.at, ok: true, tools: c.tools.map((/** @type {any} */ t) => ({ name: String(t?.name), hint: t?.hint === 'read-only' ? 'read-only' : null })) }
            : { at: c.at, ok: false, error: typeof c.error === 'string' ? c.error : refusalWords('settings-check', 'failed', {}) }),
          use: x.remote || x.shadowedBy !== null || !u ? null : { calls: u.calls, runs: u.runs, last: u.last, denied: u.denied, tools: Object.fromEntries(u.tools) },
        };
      }),
    }));
    const unread = useSkipped + checksSkipped;
    return reply(200, { ok: true, problem: src.problem, places, note: unread > 0 ? refusalWords('jsonl-read', 'store-note', { skipped: unread, what: 'the MCP checks and use records' }) : null });
  }

  /** the plain sentence for a failed `check tools`; the library's own message can hold the start command, so it is never passed on @param {any} e */
  function checkFailure(e) {
    if (e?.context?.timeout === true) return refusalWords('settings-check', 'no-answer', {});
    if (e?.context?.spawnError === true) return refusalWords('settings-check', 'not-started', {});
    if (e?.context?.notFound === true) return refusalWords('settings-check', 'gone', {});
    return refusalWords('settings-check', 'failed', {});
  }

  /** The one place a press starts a server: ONLY from this POST (never a page load or a GET), that one server, once, with the same start options as a run. @param {any} body */
  async function mcpCheck(body) {
    const server = body?.server;
    if (typeof server !== 'string' || server === '') return refuse('bad-server', refusalWords('settings-check', 'pick-one', {}));
    const place = sources().places.find((p) => p.servers.some((x) => x.name === server));
    const row = place?.servers.find((x) => x.name === server);
    if (!place || !row) return refuse('unknown-mcp', refusalWords('settings-check', 'not-listed', {}));
    if (row.remote) return refuse('remote-mcp', refusalWords('settings-check', 'remote', { server }));
    if (row.shadowedBy !== null) return refuse('shadowed-mcp', refusalWords('settings-check', 'shadowed', {}));
    if (checking.has(server)) return refuse('already-checking', refusalWords('settings-check', 'already-checking', {}), 409);
    checking.add(server);
    const line = { server, path: place.path, at: new Date(opts.now ? opts.now() : Date.now()).toISOString() };
    try {
      let entry;
      try {
        // confirmServer vets ONLY the named server (bare-agent needs exactly `true`); the start options are a run's: PATH and HOME, the home folder as cwd
        const tools = await listServerTools({ server, configPaths: [place.file], passEnv: MCP_PASS_ENV, cwd: opts.mcpHome ?? homedir(), confirmServer: (/** @type {string} */ n) => n === server, timeout: MCP_CHECK_MS });
        entry = { ...line, ok: true, tools: tools.map((t) => ({ name: t.name, hint: hintOf(t.annotations) })) };
      } catch (e) {
        entry = { ...line, ok: false, error: checkFailure(e) };
      }
      try {
        appendMcpCheck(opts.home, entry);
      } catch {
        return refuse('log-failed', refusalWords('settings-check', 'log-failed', {}), 500);
      }
      return reply(200, { ok: true, checked: entry.ok });
    } finally {
      checking.delete(server);
    }
  }

  /** @param {any} body */
  function mcpPathAdd(body) {
    const raw = typeof body?.path === 'string' ? body.path.trim() : body?.path;
    // the person may type `~/x`; the config keeps absolute paths only (`mcpPathProblem`), so it is written out first
    const typed = typeof raw === 'string' ? expandMcpPath(raw, opts.mcpHome) : raw;
    const why = mcpPathProblem([typed]);
    if (why) return refuse('bad-path', refusalWords('settings-save', 'bad-path', { why }));
    const c = config();
    if (c.problem) return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    const list = Array.isArray(c.config.mcpPaths) ? c.config.mcpPaths : [];
    if (DEFAULT_MCP_PLACES(opts.mcpHome).includes(typed) || list.includes(typed)) return refuse('path-listed', refusalWords('settings-save', 'path-listed', {}));
    try {
      updateConfig({ mcpPaths: [...list, typed] }, { home: opts.home });
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    }
    return reply(200, { ok: true, path: typed });
  }

  /** @param {any} body */
  function mcpPathRemove(body) {
    const c = config();
    if (c.problem) return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    const list = Array.isArray(c.config.mcpPaths) ? c.config.mcpPaths : [];
    const typed = typeof body?.path === 'string' ? expandMcpPath(body.path, opts.mcpHome) : null;
    if (typed === null || !list.includes(typed)) return refuse('path-unknown', refusalWords('settings-save', 'path-unknown', {}));
    const next = list.filter((/** @type {string} */ p) => p !== typed);
    try {
      updateConfig({ mcpPaths: next.length ? next : null }, { home: opts.home });
    } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      return refuse('config-broken', refusalWords('settings-save', 'config-broken', {}));
    }
    return reply(200, { ok: true });
  }

  /**
   * The POST routes that answer asynchronously.
   * @param {string} pathname
   * @param {any} body
   * @returns {Promise<{status: number, body: any}>|{status: number, body: any}}
   */
  function postRoute(pathname, body) {
    if (pathname === '/api/settings/provider') return providerRoute(body);
    if (pathname === '/api/settings/model') return modelRoute(body);
    if (pathname === '/api/settings/open-keys-folder') return openKeysFolder(body);
    if (pathname === '/api/settings/mcp-check') return mcpCheck(body);
    if (pathname === '/api/settings/mcp-path') return mcpPathAdd(body);
    if (pathname === '/api/settings/mcp-path-remove') return mcpPathRemove(body);
    return listFor(body?.slot).then((r) => {
      if ('unknown' in r) return refuse('unknown-provider', refusalWords('settings-refused', 'unknown-provider', {}));
      if (pathname === '/api/settings/test') return reply(200, r.ok ? { ok: true, ms: r.ms } : r);
      // /api/settings/models
      if (!r.ok) return reply(200, r);
      const ids = r.models;
      return reply(200, ids.length === 0 ? { ok: false, why: refusalWords('settings-test', 'no-models', {}) } : { ok: true, models: ids });
    });
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {string} pathname
   * @param {any} body already-parsed JSON body (or `null`)
   * @returns {boolean} true if this module handled the request
   */
  function handle(req, res, pathname, body) {
    if (!pathname.startsWith('/api/settings')) return false;
    const send = (/** @type {number} */ code, /** @type {any} */ obj) => sendJson(res, code, obj);
    const guard = checkHumanGuard(req, { token: opts.token, port: opts.port });
    if (!guard.ok) { send(403, { ok: false, error: guardRefusedLine(guard.reason) }); return true; }

    if (pathname === '/api/settings/money') {
      if (req.method === 'GET') {
        const cfg = readConfig({ home: opts.home });
        const rows = keyRows({ filled: rowNames(cfg.config).all, config: cfg.config });
        const s = spendSummary({ home: opts.home, now: opts.now, rows });
        /** @type {number|null} */
        let limit = null;
        let configProblem = cfg.problem;
        // a limit the file names but that is not a number above 0 is a problem, never "no limit"
        try { limit = monthlyLimitOf(cfg.config, opts.home); } catch (e) {
          if (!(e instanceof ConfigError)) throw e;
          configProblem = e.message;
        }
        send(200, {
          ok: true,
          configProblem,
          totalUsd: s.total.usd, totalAtLeast: s.total.atLeast,
          monthUsd: s.month.usd, monthAtLeast: s.month.atLeast,
          totalTokens: s.total.tokens, monthTokens: s.month.tokens,
          monthlyLimitUsd: limit,
          byProvider: Object.values(s.byProvider).sort((a, b) => b.totalUsd - a.totalUsd),
        });
        return true;
      }
      if (req.method === 'POST') {
        // an empty / unparseable body, or a JSON body without the key, is NOT "clear the limit" — only
        // an explicit null / blank clears it (that is how the auto-saving field clears it)
        if (body === null || typeof body !== 'object' || Array.isArray(body) || !Object.hasOwn(body, 'monthlyLimitUsd')) {
          send(400, { ok: false, error: 'send {"monthlyLimitUsd": <number above 0>} to set the limit, or null to clear it' });
          return true;
        }
        // a blank / null limit removes it (no limit); anything else must be a number > 0
        const raw = body.monthlyLimitUsd;
        const limit = raw === null || raw === '' ? null : Number(raw);
        if (limit !== null && !(Number.isFinite(limit) && limit > 0)) {
          send(400, { ok: false, error: refusalWords('settings-money', 'bad-limit', {}) });
          return true;
        }
        try {
          updateConfig({ monthlyLimitUsd: limit }, { home: opts.home });
        } catch (e) {
          if (!(e instanceof ConfigError)) throw e;
          send(400, { ok: false, error: e.message });
          return true;
        }
        send(200, { ok: true, monthlyLimitUsd: limit });
        return true;
      }
      send(405, { ok: false, error: 'GET or POST only' });
      return true;
    }

    // ── Providers (P8) ──
    if (pathname === '/api/settings/providers' && req.method === 'GET') {
      // a missing keys file is created with its two comment lines (never edited if present)
      ensureKeysFile(opts.home);
      const r = providers();
      send(r.status, r.body);
      return true;
    }
    if (pathname === '/api/settings/mcp' && req.method === 'GET') {
      const r = mcpGet();
      send(r.status, r.body);
      return true;
    }
    const postPaths = ['/api/settings/provider', '/api/settings/model', '/api/settings/models', '/api/settings/test', '/api/settings/open-keys-folder',
      '/api/settings/mcp-check', '/api/settings/mcp-path', '/api/settings/mcp-path-remove'];
    if (req.method === 'POST' && postPaths.includes(pathname)) {
      Promise.resolve(postRoute(pathname, body)).then((r) => send(r.status, r.body));
      return true;
    }

    const r = refuse('no-such-settings-route', refusalWords('settings-refused', 'no-such-route', {}), 404);
    send(r.status, r.body);
    return true;
  }
  return { handle };
}
