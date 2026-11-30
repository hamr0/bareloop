// L (PANEL-BUILD.md addendum 2026-10-24) — the `bareloop` launcher: the bare-`bareloop` menu and `bareloop start | stop | status | install`.
//
// No pid file: the panel is FOUND by asking 127.0.0.1:4700..4709 for `GET /api/whoami` (src/panel/server.js), several at once, 2000 ms
// each; a reply with `app === "bareloop"` is a panel. Every call prints the same two header lines first, from {@link buildHeader}.
// The run counts are the panel's own (`runsListForCount`: the `listRuns` rows' `status.key` and `needs`, plus the schedules that gave up) — never a second spelling of "running" or "needs you".
// This file owns no arbiter state: it starts/stops the panel process and reads the run list at $0. Every OS touch (spawn, kill, open,
// port bind, clock, stdin) comes through `deps` so tests inject all of them and never see a real panel.

import {
  existsSync, statSync, mkdirSync, chmodSync, openSync, closeSync,
} from 'node:fs';
import { createServer } from 'node:net';
import { spawn as realSpawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { npmEnv } from './npminstall.js';
import { readConfig, updateConfig, ConfigError } from './config.js';
import { keysHome, keysFilePath, ensureKeysFile } from './keysfile.js';
import { openInOs } from './opener.js';
import { PLAIN } from './tty-colour.js';
import { runsListForCount, packageVersion, panelUrl } from './panel/server.js';
import { endNothingChanged, refusalWords, dateTimeWords } from './refusalwords.js';

const HERE = dirname(fileURLToPath(import.meta.url));
/** the first port tried, and how many in a row (4700..4709) */
export const PORT_START = 4700;
export const PORT_COUNT = 10;
const PROBE_TIMEOUT_MS = 2000;
const WAIT_DEADLINE_MS = 10_000;
/** how long `start` keeps asking a TAKEN port that stays silent before it refuses to open another panel next to it */
const SILENT_PORT_WAIT_MS = 10_000;
const POLL_MS = 100;
/** not in the signed text: how long `npm install -g` may run before its own child is killed */
const NPM_DEADLINE_MS = 300_000;
const MIN_NODE_MAJOR = 22;
const RULE_WIDTH = 56;

/**
 * @typedef {object} Panel one answered probe
 * @property {number} port @property {number} pid @property {string} version @property {number} drafts @property {number} schedules
 * @property {string} url
 * @property {string|null} [startedAt] ISO time the panel process started (`whoami`); absent on an older panel
 */

/**
 * @typedef {object} LauncherDeps every OS touch, injectable (a test passes all of them)
 * @property {string} [home] the bareloop home (`~/.config/bareloop`); undefined = the real one
 * @property {number} [portStart] @property {number} [portCount]
 * @property {number[]} [ports] an explicit port list (tests); wins over portStart/portCount
 * @property {number} [timeoutMs] probe timeout per port
 * @property {number} [deadlineMs] start/stop wait deadline
 * @property {number} [silentWaitMs] how long start keeps asking a taken, silent port (default 10 s)
 * @property {string} [nodeVersion] default process.versions.node
 * @property {typeof fetch} [fetchImpl]
 * @property {(cmd: string, args: string[], o: object) => any} [npmSpawn] runs `npm install -g bareloop@latest` for `update` (default node:child_process spawn, no shell)
 * @property {number} [npmDeadlineMs] how long `update`'s npm install may run before its child is killed (default 300 s)
 * @property {boolean} [terminal] false = no person at a terminal (piped / redirected stdin): `update` then never installs, it prints the command (absent = ask)
 * @property {typeof fetch} [npmFetch] the registry check of `update` only (default the global fetch); nothing else ever goes online
 * @property {(cmd: string, args: string[], o: object) => any} [spawnFn] default node:child_process spawn
 * @property {(pid: number, sig: string|number) => void} [kill] default process.kill
 * @property {((target: string) => Promise<boolean>)} [open] default the shared OS opener
 * @property {(port: number) => Promise<boolean>} [portFree] default: try to bind 127.0.0.1:port
 * @property {(ms: number) => Promise<void>} [sleep]
 * @property {() => number} [clock] monotonic ms clock for stop's wait-until-gone deadlines (default performance.now); tests pass a fake one so load cannot move a deadline
 * @property {(question: string) => Promise<string>} [ask] the y/N and menu reader
 * @property {string} [bareloopBin] default bin/bareloop.mjs of this package
 * @property {import('./tty-colour.js').Paint} [paint] colour for stdout lines (default none); {@link makePaint} decides TTY / NO_COLOR / TERM
 * @property {import('./tty-colour.js').Paint} [paintErr] colour for stderr lines (default: `paint`)
 * @property {() => number} [now] clock (a function returning ms) for the run list's age rules (default: real time); tests pass their own
 * @property {string} [platform]
 * @property {Record<string, string|undefined>} [env] raw env: handed whole to the panel child, stripped by npmEnv for the update npm child (default process.env)
 */

/**
 * The run counts, from the panel's own `listRuns` rows. `status.key === 'running'` is the panel's word; `needs` is the one tag
 * {@link import('./panel/server.js').needsStateFor} decides. A part that is 0 still shows.
 * @param {any[]} rows
 * @param {number} [gaveUp] schedules that gave up: the panel's Needs-you holds them too
 * @returns {{running: number, needYou: number, total: number}}
 */
export function countRuns(rows, gaveUp = 0) {
  let running = 0;
  let needYou = gaveUp;
  for (const r of rows) {
    if (r && r.status && r.status.key === 'running') running += 1;
    if (r && typeof r.needs === 'string' && r.needs !== '') needYou += 1;
  }
  return { running, needYou, total: rows.length };
}

/**
 * "installed ✓" = the folder exists, config.json is there and reads with no problem, `.env` exists with mode 600, node >= 22.
 * Otherwise the FIRST missing thing in plain words.
 * @param {{home?: string, nodeVersion?: string}} o
 * @returns {{ok: boolean, problem: string|null}}
 */
export function installState(o) {
  const dir = keysHome(o.home);
  if (!existsSync(dir)) return { ok: false, problem: refusalWords('install-state', 'no-folder', {}) };
  const cfg = readConfig({ home: o.home });
  if (cfg.problem) return { ok: false, problem: refusalWords('install-state', 'config-unreadable', {}) };
  if (!cfg.exists) return { ok: false, problem: refusalWords('install-state', 'no-settings', {}) };
  const env = keysFilePath(o.home);
  if (!existsSync(env)) return { ok: false, problem: refusalWords('install-state', 'no-keys', {}) };
  try {
    if ((statSync(env).mode & 0o077) !== 0) return { ok: false, problem: refusalWords('install-state', 'keys-open', {}) };
  } catch { return { ok: false, problem: refusalWords('install-state', 'keys-unreadable', {}) }; }
  const major = Number((o.nodeVersion ?? process.versions.node).split('.')[0]);
  if (!(major >= MIN_NODE_MAJOR)) return { ok: false, problem: refusalWords('install-state', 'node-old', { MIN_NODE_MAJOR }) };
  return { ok: true, problem: null };
}

/**
 * Ask one port for `/api/whoami`. Never throws. `silent` = no reply inside the timeout (a loaded or stuck process may still be a
 * panel); `other` = something replied (or refused) and it is not a bareloop whoami.
 * @param {{port: number, timeoutMs?: number, fetchImpl?: typeof fetch}} o
 * @returns {Promise<{state: 'panel', panel: Panel}|{state: 'other'}|{state: 'silent'}>}
 */
export async function probePort(o) {
  const f = o.fetchImpl ?? fetch;
  const ms = o.timeoutMs ?? PROBE_TIMEOUT_MS;
  const port = o.port;
  try {
    const res = await f(`${panelUrl(port)}/api/whoami`, { signal: AbortSignal.timeout(ms) });
    if (!res.ok) return { state: 'other' };
    const j = /** @type {any} */ (await res.json());
    if (!j || j.app !== 'bareloop') return { state: 'other' };
    return {
      state: 'panel',
      panel: {
        port,
        pid: Number(j.pid),
        version: String(j.version ?? ''),
        drafts: Number(j.drafts) || 0,
        schedules: Number(j.schedules) || 0,
        url: panelUrl(port),
        startedAt: typeof j.startedAt === 'string' && Number.isFinite(Date.parse(j.startedAt)) ? j.startedAt : null,
      },
    };
  } catch (e) {
    const name = /** @type {any} */ (e)?.name;
    return name === 'TimeoutError' || name === 'AbortError' ? { state: 'silent' } : { state: 'other' };
  }
}

/**
 * Ask 127.0.0.1 across the ports in parallel; a reply with `app === "bareloop"` is a panel. Never throws.
 * @param {{ports: number[], timeoutMs?: number, fetchImpl?: typeof fetch}} o
 * @returns {Promise<Panel[]>} in port order
 */
export async function probePanels(o) {
  const answers = await Promise.all(o.ports.map((port) => probePort({ port, timeoutMs: o.timeoutMs, fetchImpl: o.fetchImpl })));
  return /** @type {Panel[]} */ (answers.flatMap((a) => (a.state === 'panel' ? [a.panel] : [])));
}

/**
 * ` · started 10/24 21:40` (local, the panel's own date style: `dateTimeWords`); '' for an older panel that reports no start time.
 * @param {Panel} p @returns {string}
 */
const startedWords = (p) => (p.startedAt ? ` · started ${dateTimeWords(Date.parse(p.startedAt))}` : '');

/** @param {LauncherDeps} d @returns {number[]} */
function portsOf(d) {
  if (d.ports) return d.ports;
  const start = d.portStart ?? PORT_START;
  return Array.from({ length: d.portCount ?? PORT_COUNT }, (_, i) => start + i);
}

/** @param {LauncherDeps} d @returns {Promise<Panel[]>} */
function probeAll(d) {
  return probePanels({ ports: portsOf(d), timeoutMs: d.timeoutMs, fetchImpl: d.fetchImpl });
}

/**
 * The header, ONCE per call: the two lines every `bareloop` command prints first, plus the panels the probe found (the commands
 * reuse them, so nothing is probed twice).
 * @param {LauncherDeps & {version?: string}} d
 * @returns {Promise<{lines: string[], panels: Panel[]}>}
 */
export async function buildHeader(d) {
  const version = d.version ?? packageVersion();
  const panels = await probeAll(d);
  const inst = installState({ home: d.home, nodeVersion: d.nodeVersion });
  const P = d.paint ?? PLAIN;
  const sep = P.grey(' · ');
  const where = panels.length === 0
    ? `panel ${P.grey('not running')}`
    : `panel${panels.length > 1 ? 's' : ''} ${P.green('running')} at ${panels.map((p) => P.cyan(p.url) + (p.startedAt ? P.grey(startedWords(p)) : '') + (p.version !== version ? P.yellow(` (version ${p.version} — stop and start to use ${version})`) : '')).join(', ')}`;
  const state = inst.ok ? P.green('installed ✓') : `${P.red('not installed')} — ${inst.problem}, pick ${P.boldCyan('5')} install`;
  const first = `${P.boldCyan('bareloop')} ${P.grey(version)}${sep}${state}${sep}${where}`;
  let second;
  try {
    const l = runsListForCount({ home: d.home, ...(d.now !== undefined ? { now: d.now } : {}) });
    const c = countRuns(l.runs, l.gaveUp.length);
    second = `${P.grey('runs:')} ${c.running > 0 ? P.green(`${c.running} running`) : P.grey(`${c.running} running`)}${sep}`
      + `${c.needYou > 0 ? P.yellow(`${c.needYou} need you`) : P.grey(`${c.needYou} need you`)}${sep}${c.total} in all`;
  } catch {
    second = `${P.grey('runs:')} ${refusalWords('launcher', 'runs-unreadable', {})}`;
  }
  // the thin rule frames the header only on a colour terminal (plain output keeps exactly the two lines)
  const rule = P.on ? [P.grey('─'.repeat(RULE_WIDTH))] : [];
  return { lines: [...rule, first, second, ...rule], panels };
}

/**
 * @param {LauncherDeps & {version?: string}} d
 * @returns {Promise<string[]>} the two header lines
 */
export async function headerLines(d) {
  return (await buildHeader(d)).lines;
}

/**
 * Print the header unless the caller (the menu) already did; hand back the panels either way.
 * @param {{out: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown]
 */
async function headerOnce(io, d, shown) {
  if (shown) return shown;
  const h = await buildHeader(d);
  for (const l of h.lines) io.out(l);
  return h;
}

/** stderr line, red on a colour terminal @param {{err: (s: string) => void}} io @param {LauncherDeps} d @param {string} text */
const fail = (io, d, text) => io.err((d.paintErr ?? d.paint ?? PLAIN).red(text));

/** @param {number} n @param {string} one @param {string} many */
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** @param {LauncherDeps} d */
const sleepOf = (d) => d.sleep ?? ((/** @type {number} */ ms) => new Promise((r) => { setTimeout(r, ms); }));

/** @param {number} port @returns {Promise<boolean>} true when nothing holds 127.0.0.1:port */
function bindFree(port) {
  return new Promise((resolve) => {
    const s = createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '127.0.0.1', () => { s.close(() => resolve(true)); });
  });
}

/**
 * `bareloop install` — creates only what is missing, never reads a key value.
 * @param {{out: (s: string) => void, err: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown]
 * @returns {Promise<number>}
 */
export async function installCmd(io, d, shown) {
  await headerOnce(io, d, shown);
  const major = Number((d.nodeVersion ?? process.versions.node).split('.')[0]);
  if (!(major >= MIN_NODE_MAJOR)) {
    fail(io, d, endNothingChanged(refusalWords('launcher', 'node-too-old', { min: MIN_NODE_MAJOR, version: d.nodeVersion ?? process.versions.node })));
    return 1;
  }
  const dir = keysHome(d.home);
  /** @type {string[]} */
  const made = [];
  if (!existsSync(dir)) { mkdirSync(dir, { recursive: true, mode: 0o700 }); made.push(`${dir} (only you can open it)`); }
  const envFile = keysFilePath(d.home);
  if (ensureKeysFile(d.home)) made.push(`${envFile} (the keys file, only you can read it)`);
  else {
    try {
      if ((statSync(envFile).mode & 0o077) !== 0) { chmodSync(envFile, 0o600); made.push(`${envFile} set so only you can read it`); }
    } catch { /* unreadable: the header says so */ }
  }
  const cfg = readConfig({ home: d.home });
  if (cfg.problem) {
    fail(io, d, refusalWords('launcher', 'left-alone', { problem: cfg.problem }));
    return 1;
  }
  if (!cfg.exists) {
    try { updateConfig({}, { home: d.home }); made.push(`${join(dir, 'config.json')} (your settings)`); } catch (e) {
      if (!(e instanceof ConfigError)) throw e;
      fail(io, d, refusalWords('launcher', 'left-alone', { problem: e.message }));
      return 1;
    }
  }
  if (made.length === 0) { io.out('Already set up. This does not update bareloop. Pick 6 update for that.'); return 0; }
  io.out('Installed. Created:');
  for (const m of made) io.out(`  ${m}`);
  return 0;
}

/**
 * `bareloop status` — the header, then one line per panel (or `Panel not running.`). Exit 0 running, 3 not running; 0 when the menu ran it.
 * @param {{out: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown] header the menu already printed
 * @returns {Promise<number>}
 */
export async function statusCmd(io, d, shown) {
  const h = await headerOnce(io, d, shown);
  if (h.panels.length === 0) {
    io.out('Panel not running.');
    // the sub-command's exit says "not running" (3); from the menu the menu itself worked (0)
    return shown ? 0 : 3;
  }
  for (const p of h.panels) {
    const body = `pid ${p.pid} · version ${p.version} · ${plural(p.drafts, 'draft', 'drafts')} open · ${plural(p.schedules, 'schedule', 'schedules')} on${startedWords(p)}`;
    io.out(h.panels.length > 1 ? `${p.url} · ${body}` : body);
  }
  return 0;
}

/** @param {string} v @returns {number[]|null} major, minor, patch of `1.2.3` (a `-pre` tail is ignored); null when it is not that shape */
function parseVersion(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(v);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** @param {number[]} a @param {number[]} b @returns {boolean} a is newer than b */
const isNewer = (a, b) => ((a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2])) > 0;

/**
 * `bareloop update` — the only launcher command that goes online, and only when pressed: reads the newest published version from the npm
 * registry (5 s deadline) and says whether there is a newer one. It installs nothing; it tells the person the command.
 * @param {{out: (s: string) => void, err: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown]
 * @returns {Promise<number>}
 */
export async function updateCmd(io, d, shown) {
  await headerOnce(io, d, shown);
  const mine = d.version ?? packageVersion();
  /** @type {number[]|null} */
  let latest = null;
  /** @type {string} */
  let latestText = '';
  try {
    const res = await (d.npmFetch ?? fetch)('https://registry.npmjs.org/bareloop/latest', { signal: AbortSignal.timeout(5000) });
    if (res.ok) {
      const j = /** @type {{version?: unknown}} */ (await res.json());
      latestText = typeof j?.version === 'string' ? j.version : '';
      latest = parseVersion(latestText);
    }
  } catch { /* offline, timeout, bad JSON: the one plain line below */ }
  const have = parseVersion(mine);
  if (!latest || !have) {
    fail(io, d, refusalWords('launcher', 'npm-unreachable', {}));
    return 1;
  }
  if (!isNewer(latest, have)) { io.out(`You have the newest bareloop (${mine}).`); return 0; }
  const manual = 'npm install -g bareloop@latest';
  io.out(`bareloop ${latestText} is out. You have ${mine}.`);
  if (!d.ask || d.terminal === false) { io.out(`To update: ${manual}`); return 0; }
  // an empty Enter or other text asks once more; a second one ends as "no"
  let yes = false;
  for (let i = 0; i < 2; i += 1) {
    const a = (await d.ask('Update now? (y/n) ')).trim().toLowerCase();
    if (a === 'y' || a === 'yes') { yes = true; break; }
    if (a === 'n' || a === 'no' || a === 'q') break;
  }
  if (!yes) { io.out(refusalWords('launcher', 'not-updated', { manual })); return 0; }
  const ok = await new Promise((resolve) => {
    let timer;
    const end = (/** @type {boolean} */ v) => { clearTimeout(timer); resolve(v); };
    try {
      const child = (d.npmSpawn ?? realSpawn)('npm', ['install', '-g', 'bareloop@latest'], { stdio: 'inherit', env: npmEnv(d.env ?? process.env) });
      // not in the signed text: npm may run this long, then its own child is ended (aligned with fwdloop)
      timer = setTimeout(() => { try { child.kill('SIGTERM'); } catch { /* already gone */ } end(false); }, d.npmDeadlineMs ?? NPM_DEADLINE_MS);
      child.once('error', () => end(false));
      child.once('close', (code) => end(code === 0));
    } catch { end(false); }
  });
  if (!ok) { fail(io, d, refusalWords('launcher', 'update-failed', { manual })); return 1; }
  io.out(`Updated to ${latestText}. Then ${shown ? 'pick 3 restart' : 'run bareloop restart'}.`); // the menu door (shown) has the menu; the subcommand door has none
  return 0;
}

/**
 * Wait until `port` stops (gone=true) or starts (gone=false) answering whoami as bareloop.
 * @param {LauncherDeps} d @param {number} port @param {boolean} gone
 * @returns {Promise<boolean>} false when the deadline passed first
 */
async function waitFor(d, port, gone) {
  const sleep = sleepOf(d);
  const deadline = d.deadlineMs ?? WAIT_DEADLINE_MS;
  // real clock time (CLOCK_MONOTONIC): a probe can take up to its whole timeout, so counting POLL_MS a turn would overshoot the deadline many times over
  const clock = d.clock ?? (() => performance.now());
  const t0 = clock();
  while (clock() - t0 <= deadline) {
    const found = await probePanels({ ports: [port], timeoutMs: d.timeoutMs, fetchImpl: d.fetchImpl });
    if (gone ? found.length === 0 : found.length > 0) return true;
    await sleep(POLL_MS);
  }
  return false;
}

/**
 * A taken port that no probe recognised: ask it again until it answers or ~10 s of real time pass. A bareloop whoami = a panel;
 * any other reply = not ours (move on); still silent at the end = `silent`.
 * @param {LauncherDeps} d @param {number} port
 * @returns {Promise<{state: 'panel', panel: Panel}|{state: 'other'}|{state: 'silent'}>}
 */
async function askTakenPort(d, port) {
  const sleep = sleepOf(d);
  const limit = d.silentWaitMs ?? SILENT_PORT_WAIT_MS;
  const t0 = performance.now();
  for (;;) {
    const r = await probePort({ port, timeoutMs: d.timeoutMs, fetchImpl: d.fetchImpl });
    if (r.state !== 'silent') return r;
    if (performance.now() - t0 >= limit) return r;
    await sleep(POLL_MS);
  }
}

/**
 * `bareloop start` — find a running panel first; else start one detached on the first free port 4700..4709, wait until it answers,
 * open the page.
 * @param {{out: (s: string) => void, err: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown]
 * @returns {Promise<number>}
 */
export async function startCmd(io, d, shown) {
  const h = await headerOnce(io, d, shown);
  const P = d.paint ?? PLAIN;
  const open = d.open ?? ((/** @type {string} */ t) => openInOs(t, { platform: d.platform, underTest: false }));
  /** @param {string} url @param {string} said */
  const finish = async (url, said) => {
    const opened = await open(url);
    io.out(opened ? `${said} — opening the page.` : `${said} — open it in your browser.`);
    return 0;
  };
  /** @param {Panel} found */
  const alreadyRunning = async (found) => {
    const rc = await finish(found.url, `Panel already running at ${P.cyan(found.url)}`);
    const mine = d.version ?? packageVersion();
    if (found.version !== mine) io.out(P.yellow(refusalWords('launcher', 'other-version', { found, mine })));
    return rc;
  };
  if (h.panels.length > 0) return alreadyRunning(h.panels[0]);
  const free = d.portFree ?? bindFree;
  const ports = portsOf(d);
  /** @type {number|null} */
  let chosen = null;
  for (const p of ports) {
    if (await free(p)) { chosen = p; break; }
    // taken: if it is a loaded panel that missed the probe, a second panel next to it would double every scheduled run
    const verdict = await askTakenPort(d, p);
    if (verdict.state === 'panel') return alreadyRunning(verdict.panel);
    if (verdict.state === 'silent') {
      fail(io, d, refusalWords('launcher', 'port-silent', { port: p }));
      return 1;
    }
  }
  if (chosen === null) {
    fail(io, d, refusalWords('launcher', 'no-free-port', { first: ports[0], last: ports[ports.length - 1] }));
    return 1;
  }
  if (chosen !== ports[0]) io.out(refusalWords('launcher', 'port-taken', { ports, chosen }));
  const dir = keysHome(d.home);
  try { mkdirSync(dir, { recursive: true, mode: 0o700 }); } catch { /* the log open below reports it */ }
  const logFile = join(dir, 'panel.log');
  /** @type {number|null} */
  let logFd = null;
  try { logFd = openSync(logFile, 'a'); } catch { logFd = null; }
  const bin = d.bareloopBin ?? join(HERE, '..', 'bin', 'bareloop.mjs');
  const platform = d.platform ?? process.platform;
  const argv = [process.execPath, bin, 'panel', '--port', String(chosen)];
  const spawnFn = d.spawnFn ?? realSpawn;
  const [cmd, args] = platform === 'linux' ? ['setsid', argv] : [argv[0], argv.slice(1)];
  try {
    const child = spawnFn(cmd, args, { detached: true, stdio: ['ignore', logFd ?? 'ignore', logFd ?? 'ignore'], env: d.env ?? process.env });
    if (child && typeof child.once === 'function') child.once('error', () => { /* seen as "never answered" below */ });
    if (child && typeof child.unref === 'function') child.unref();
  } catch (e) {
    fail(io, d, refusalWords('launcher', 'start-failed', { message: /** @type {Error} */ (e).message }));
    return 1;
  } finally {
    if (logFd !== null) { try { closeSync(logFd); } catch { /* the child holds its own copy */ } }
  }
  if (!(await waitFor(d, chosen, false))) {
    fail(io, d, refusalWords('launcher', 'no-answer', { seconds: (d.deadlineMs ?? WAIT_DEADLINE_MS) / 1000, logFile }));
    return 1;
  }
  return finish(panelUrl(chosen), `${P.green('Panel started')} at ${P.cyan(panelUrl(chosen))}`);
}

/**
 * `bareloop stop [--yes]` — SIGTERM the pid of EVERY panel the probe finds (one panel at a time is the rule; no "which one"), wait until each
 * port stops answering. Drafts are in memory: warn (summed over all found panels) and ask y/N unless `--yes`.
 * @param {string[]} args
 * @param {{out: (s: string) => void, err: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown]
 * @returns {Promise<number>}
 */
export async function stopCmd(args, io, d, shown) {
  const bad = args.find((a) => a !== '--yes');
  if (bad !== undefined) {
    fail(io, d, refusalWords('launcher', 'stop-option', { option: bad }));
    return 1;
  }
  const h = await headerOnce(io, d, shown);
  const yes = args.includes('--yes');
  const panels = h.panels;
  if (panels.length === 0) { io.out('Panel not running.'); return 0; }
  const ask = d.ask;
  const drafts = panels.reduce((n, p) => n + p.drafts, 0);
  if (drafts > 0 && !yes) {
    io.out(`${drafts === 1 ? '1 draft is' : `${drafts} drafts are`} open in the panel and will be lost.`);
    io.out('Runs keep going. Scheduled runs wait until the panel is started again.');
    const a = ask ? (await ask('Stop the panel? [y/N] ')).trim().toLowerCase() : '';
    if (a !== 'y' && a !== 'yes') { io.out(refusalWords('launcher', 'not-stopped', {})); return 0; }
  }
  const kill = d.kill ?? ((/** @type {number} */ pid, /** @type {string} */ sig) => process.kill(pid, /** @type {NodeJS.Signals} */ (sig)));
  for (const p of panels) {
    if (!Number.isInteger(p.pid) || p.pid <= 1) { fail(io, d, refusalWords('launcher', 'no-pid', { url: p.url })); return 1; }
    try { kill(p.pid, 'SIGTERM'); } catch (e) {
      fail(io, d, refusalWords('launcher', 'stop-failed', { url: p.url, pid: p.pid, message: /** @type {Error} */ (e).message }));
      return 1;
    }
  }
  // the pid being gone is the truth (signal 0: ESRCH = gone, EPERM = alive); the port going quiet is checked after, for those that went
  const clock = d.clock ?? (() => performance.now());
  const t0 = clock();
  const limit = d.deadlineMs ?? WAIT_DEADLINE_MS;
  const sleep = sleepOf(d);
  let pending = panels.slice();
  while (pending.length > 0) {
    pending = pending.filter((p) => {
      try { kill(p.pid, 0); return true; } catch (e) { return /** @type {any} */ (e)?.code !== 'ESRCH'; }
    });
    if (pending.length === 0 || clock() - t0 > limit) break;
    await sleep(POLL_MS);
  }
  if (pending.length > 0) {
    for (const p of panels) {
      if (!pending.includes(p)) io.out(`The panel at ${p.url} (pid ${p.pid}) stopped.`);
    }
    for (const p of pending) fail(io, d, refusalWords('launcher', 'did-not-stop', { url: p.url, pid: p.pid }));
    return 1;
  }
  for (const p of panels) {
    if (!(await waitFor(d, p.port, true))) {
      fail(io, d, refusalWords('launcher', 'still-answers', { url: p.url, seconds: (d.deadlineMs ?? WAIT_DEADLINE_MS) / 1000, pid: p.pid }));
      return 1;
    }
  }
  io.out((d.paint ?? PLAIN).green(panels.length > 1 ? `${panels.length} panels stopped.` : 'Panel stopped.'));
  return 0;
}

/**
 * `bareloop restart [--yes]` — the existing stop (same open-drafts warning and ask; `--yes` skips it), then the existing start, on the
 * port the panel had when it is free again (else the normal first-free-port rule). No panel running: says so and just starts.
 * No new process model, no pid file.
 * @param {string[]} args
 * @param {{out: (s: string) => void, err: (s: string) => void}} io @param {LauncherDeps & {version?: string}} d @param {{lines: string[], panels: Panel[]}} [shown]
 * @returns {Promise<number>}
 */
export async function restartCmd(args, io, d, shown) {
  const h = await headerOnce(io, d, shown);
  if (h.panels.length === 0) {
    io.out('Panel not running — starting it.');
    return startCmd(io, d, { lines: h.lines, panels: [] });
  }
  const rc = await stopCmd(args, io, d, h);
  if (rc !== 0) return rc;
  // a declined "Stop the panel?" is exit 0 too: only start when the panel is really gone
  if ((await probeAll(d)).length > 0) return 0;
  const was = h.panels[0].port;
  const ports = [was, ...portsOf(d).filter((p) => p !== was)];
  return startCmd(io, { ...d, ports }, { lines: h.lines, panels: [] });
}

/**
 * The bare `bareloop` menu (PRD v1.114, one menu): the panel's six choices, the four job commands, one question. Runs the chosen command
 * and returns its exit code. The job commands (7 export, 8 run, 9 resume, 10 history) are `d.jobs`, supplied by the CLI: each prompts for
 * what it needs on the same asker this menu uses.
 * @param {{out: (s: string) => void, err: (s: string) => void}} io @param {LauncherDeps & {version?: string, jobs?: {export: () => Promise<number>, run: () => Promise<number>, resume: () => Promise<number>, history: () => Promise<number>}}} d
 * @returns {Promise<number>}
 */
export async function menuCmd(io, d) {
  const ask = d.ask;
  const h = await buildHeader(d);
  for (const l of h.lines) io.out(l);
  const P = d.paint ?? PLAIN;
  if (!P.on) io.out('');
  const n = (/** @type {string} */ k) => P.boldCyan(k);
  const ind = P.on ? '  ' : '';
  io.out(`${ind}panel: ${n('1')} start   ${n('2')} stop   ${n('3')} restart   ${n('4')} status   ${n('5')} install   ${n('6')} update`);
  io.out(`${ind}jobs:  ${n('7')} export   ${n('8')} run   ${n('9')} resume   ${n('10')} history`);
  io.out(`${ind}${n('q')} quit`);
  const choice = ask ? (await ask(`${P.cyan('>')} `)).trim().toLowerCase() : 'q';
  // the header is already on screen: the chosen command reuses it instead of printing it a second time
  if (choice === '1' || choice === 'start') return startCmd(io, d, h);
  if (choice === '2' || choice === 'stop') return stopCmd([], io, d, h);
  if (choice === '3' || choice === 'restart') return restartCmd([], io, d, h);
  if (choice === '4' || choice === 'status') return statusCmd(io, d, h);
  if (choice === '5' || choice === 'install') return installCmd(io, d, h);
  if (choice === '6' || choice === 'update') return updateCmd(io, d, h);
  const jobChoices = { 7: 'export', export: 'export', 8: 'run', run: 'run', 9: 'resume', resume: 'resume', 10: 'history', history: 'history' };
  const job = Object.hasOwn(jobChoices, choice) ? jobChoices[choice] : undefined; // never `constructor` / `__proto__`
  if (job !== undefined && d.jobs) return d.jobs[/** @type {'export'|'run'|'resume'|'history'} */ (job)]();
  if (choice === '' || choice === 'q' || choice === 'quit') return 0;
  fail(io, d, refusalWords('pick', 'menu', { choice }));
  return 1;
}
