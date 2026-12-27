// PANEL-BUILD.md P3 — the WRITE side of the panel: chat/authoring + sign +
// run-start. Everything in `src/panel/server.js` proper stays read-only
// (that file's own header comment); this module is the ONE place a POST can
// reach, and it is deliberately kept separate so the read-only file's own
// "GET/HEAD only" invariant is never touched by this build.
//
// THE HUMAN-CLICK GUARD (hard line, PANEL-BUILD.md §5: "only hamr's own
// click signs. The chat can't."): every route in this file requires BOTH —
//   (a) the per-server-start token, minted once by {@link mintToken} and
//       templated into `index.html` exactly like the port, sent back on
//       every POST as the `x-bareloop-token` header;
//   (b) an Origin/Host header naming this same server's own bind address.
// The SIGN route additionally requires the EXACT `specHash` from that
// session's own `signing.json` (never trusted from the request body alone
// without that check) — a mismatch, a missing gate, or a session not yet
// `prepared` all refuse. No other route in this file (start/send/
// sign-prepare) can reach the sign path — `signRun` is the only function
// here that ever calls `spawnFn`.

import { randomBytes } from 'node:crypto';
import { spawn as realSpawn } from 'node:child_process';
import { openSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { planMatchesClose, listMatchesClose } from '../rubricstep.js';
import { ticketNumberOf } from '../ticketshape.js';
import { newestUnrunTicket } from '../ticketnext.js';
import { readRunList } from '../runlist.js';
import { BOX } from './refusal.js';
import { createSession, recordedDestination, ticketRubricInputs, validateJobCard, validateReuseCard, jobBoxesChanged, buildReuseSpec, cardFields, nextFreeJobName, jobNameTaken, JOB_NAME_TAKEN_WORDS, startDestinationProblem, resolveFlowCard, ticketBoxProblem, STEP_LABELS } from './authorsession.js';
import { parseInputs } from '../jobblock.js';
import { isRowChoice } from '../pickrecord.js';
import { isReusableGreen } from './status.js';
import { proveInputFiles, looksLikeRubricInput, webFetchState } from '../source.js';
import { validateJob, flowTypeOf, oldJobWords } from '../job.js';
import { ticketAnyway } from './tickets.js';
import { cardScheduleOf } from '../cardschedule.js';
import { refusalWords, guardRefusedLine, panelMoney2 } from '../refusalwords.js';

/** plain words for a run whose saved job no longer passes today's `validateJob` (RULED 2026-10-15): never the raw red codes */
export const OLD_JOB_REUSE_WORDS = refusalWords('old-run', 'reuse', {});
export const OLD_JOB_RESUME_WORDS = refusalWords('old-run', 'other', { what: 'resumed' });
export const OLD_JOB_ACCEPT_WORDS = refusalWords('old-run', 'other', { what: 'accepted' });
export const OLD_JOB_RERUN_WORDS = refusalWords('old-run', 'other', { what: 'rerun' });
export const OLD_JOB_PAUSE_WORDS = refusalWords('old-run', 'other', { what: 'paused from here' });
import { checkMonthlyRoom, monthlyRefusalText } from '../monthly.js';
import { ConfigError } from '../config.js';
import { keysForDoor, keysHome } from '../keysfile.js';
import { endpointOf, judgePick, keyValueOf, rowsForHome, tickedLines } from '../providerrows.js';
import { thinkingForLine } from '../thinking.js';
import { apiKeyProblem, checkProviderReachable } from '../providers.js';
import { reviseRefusal, sessionsRootOf } from '../revises.js';
import { CHOICE_SAYS } from '../questionbox.js';
import { withDraftTimes } from '../draftspend.js';
import { sendJson } from './http.js';

/** @returns {string} a fresh per-process token — never persisted, never logged */
export function mintToken() {
  return randomBytes(24).toString('hex');
}

/**
 * The ONE spelling of this panel's own bind address (`host:port`), shared by the Host and Origin checks.
 * @param {number} port
 */
const bindAddress = (port) => `127.0.0.1:${port}`;

/**
 * The ONE Host check: the request names this panel's own bind address. A page on another
 * origin reaching the panel through a rebound DNS name sends that name as Host, so it fails here.
 * @param {import('node:http').IncomingMessage} req
 * @param {{port: number}} o
 * @returns {{ok: true}|{ok: false, reason: string}}
 */
export function checkHostGuard(req, { port }) {
  return req.headers.host === bindAddress(port) ? { ok: true } : { ok: false, reason: 'wrong Host' };
}

/**
 * `true` when a request may reach ANY route in this file — the token header
 * plus an Origin/Host that names this exact bind address. `req.headers`
 * lower-cases header names (node's own `http` behaviour), so this reads
 * lower-case names throughout.
 * @param {import('node:http').IncomingMessage} req
 * @param {{token: string, port: number}} o
 * @returns {{ok: true}|{ok: false, reason: string}}
 */
export function checkHumanGuard(req, { token, port }) {
  const got = req.headers['x-bareloop-token'];
  if (got !== token) return { ok: false, reason: refusalWords('guard', 'token', {}) };
  const want = bindAddress(port);
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.length > 0) {
    if (origin !== `http://${want}` && origin !== `https://${want}`) return { ok: false, reason: refusalWords('guard', 'origin', {}) };
  } else if (!checkHostGuard(req, { port }).ok) {
    return { ok: false, reason: refusalWords('guard', 'host', {}) };
  }
  return { ok: true };
}

/**
 * The one-at-a-time authoring session store (build spec: "one authoring
 * session at a time — a second Start is refused while one is live"). A
 * session is "live" from creation until its phase settles into a terminal
 * one; a terminal session is kept (so its chat/hash stay readable) but no
 * longer counts against the one-at-a-time rule.
 */
/**
 * PRD v1.106 Part 5 Q2: the "fetching the page..." step is done once the run's own refetch has written `refrozenAt` (source.json, written last).
 * Settled when the state is read, so nothing polls and the step never stays running after the fetch.
 * @param {any} state
 */
export function settleFetchingStep(state) {
  const st = Array.isArray(state?.steps) ? state.steps.find((/** @type {any} */ x) => x.id === 'fetching') : null;
  if (!st || st.status !== 'running') return;
  const file = join(String(state.outDir), 'source-seed', 'source.json');
  if (existsSync(file) && !webFetchState(file, st.since).fetching) st.status = 'done';
}

const TERMINAL_PHASES = new Set(['refused', 'abandoned', 'error', 'signed', 'signing-failed']);

/**
 * The schedule door as this file uses it (a typedef of its own, so no panel file names another in a type: import-cycles test B).
 * `createScheduleDoor` in schedules.js returns it.
 * @typedef {{readSchedule: (job: string) => any, read: (job: string) => any, cardFor: (job: string) => any, prepare: (b: any) => any, set: (b: any) => any,
 *   signWithJob: (a: any) => any, cancel: (job: string) => any, arriveAnyway: (a: {job: string, number: number, reason: string, runid?: string}) => Promise<any>}} ScheduleDoorSeam
 */

/**
 * Builds this file's own request handler, holding its session store in a
 * closure (one per `createPanelServer` call, exactly like `handleRequest`'s
 * own module holds none — this file owns the state `src/panel/server.js`
 * deliberately has none of).
 * @param {{ port: number, token: string, env?: Record<string,string|undefined>,
 *   sessionsRoot?: string, spawnFn?: typeof realSpawn, bareloopBin?: string,
 *   jobsDir?: string, fetchImpl?: typeof fetch, home?: string, mcpHome?: string, now?: () => number, newestUnrunTicket?: typeof newestUnrunTicket,
 *   schedules?: ScheduleDoorSeam,
 *   isSkippedTicket?: (job: string, number: number) => boolean, skippedRunOf?: (job: string, number: number) => string|null,
 *   sessionDeps?: Record<string, any>,
 *   runJobNames?: () => string[],
 *   startFrom?: {get: (runid: string, o?: {model?: string}) => any, getImport: (id: string, o?: {model?: string}) => any, listJobs?: (o?: {model?: string}) => any[]} }} opts
 */
export function createAuthorRoutes(opts) {
  // the RAW env with the keys file re-merged on every use, so an edited file takes effect
  // without a restart (never a start-time snapshot). An injected env with no `home` skips the file.
  const envNow = () => keysForDoor({ env: opts.env, keysHome: opts.home }).env;
  const spawnFn = opts.spawnFn ?? realSpawn;
  const bareloopBin = opts.bareloopBin ?? new URL('../../bin/bareloop.mjs', import.meta.url).pathname;
  // TEST SEAM ONLY: a test injects a fake `fetch`-shaped function so the
  // model-readiness route's own network probe (item 7 below) never makes a
  // real request — production always uses the real global `fetch`.
  const fetchImpl = opts.fetchImpl ?? fetch;
  /** @type {Map<string, ReturnType<typeof createSession>>} */
  const sessions = new Map();

  /** Headless (scheduled) sessions live apart from the person's: neither blocks nor is blocked by the other (T I.5). Not addressable over HTTP. */
  /** @type {Map<string, ReturnType<typeof createSession>>} */
  const headless = new Map();

  /** the session's state as the page reads it: the progress lines carry their drafting times, read from the drafting log at this moment (src/draftspend.js) */
  /** the served state: the card's Destination is the ONE record's (source.json), never a copy the draft made onto the card (hamr 2026-11-24) */
  const withRecord = (/** @type {{state: any}} */ s, /** @type {any} */ v) => (v?.card ? { ...v, card: { ...v.card, destination: recordedDestination(s.state) } } : v);
  const viewOf = (/** @type {{state: any}} */ s) => withRecord(s, withDraftTimes(s.state));
  const hasLiveSession = () => [...sessions.values()].some((s) => !TERMINAL_PHASES.has(s.state.phase));

  /**
   * THE one session start (T Part 4, C.4.2): prove the Inputs at $0, then create the session — the route's tail, factored so the
   * HTTP route and the schedule starter share ONE function. A scheduled fire is exactly a Reuse the person did not click.
   * `headless` puts the session in its own map and skips the one-live-session rule.
   * @param {any} card the form (fields only)
   * @param {{spec: any, workflowKey: string}|null} reuse
   * @param {import('../jobblock.js').JobInput[]} inputs the parsed Inputs
   * @param {{headless?: boolean, lastRows?: Record<string, 'yes'|'no'>}} [o] `lastRows` (headless only): what the run the schedule came from answered to "Is the last row a total?", by input label
   * @returns {Promise<{ok: true, session: ReturnType<typeof createSession>}|{ok: false, status: number, error: string, box: import('./refusal.js').RefusalBox|null}>}
   */
  function startSession(card, reuse, inputs, o = {}) {
    // fwd M4e am14 item 3: a third revise of one draft is refused at $0, before any input proof, session or model call
    const tooMany = o.headless ? null : reviseRefusal(sessionsRootOf(opts.sessionsRoot), card?.carryFrom, card?.carryKind);
    if (tooMany !== null) return Promise.resolve({ ok: /** @type {false} */ (false), status: 409, error: tooMany, box: null });
    // ONE owner of "is this a rubric job on files": a reuse (and so a scheduled fire) reads it from the signed spec's verdict type,
    // never from the card; a fresh job reads the card. A rubric job whose line 1 is a file or URL has no repo to prove inputs against;
    // the session proves every line itself (`proveRubricInputs`), at $0, before any model call.
    const rubric = reuse ? reuse.spec?.verdictType === 'soft-green' : card?.checkType === 'rubric';
    if (reuse) card = { ...card, checkType: rubric ? 'rubric' : 'deterministic' };
    // hamr 2026-11-14 (piece 6): a job made with PASS/FAIL examples or the old judge is not reused, nor fired by a schedule; old runs are not repaired
    const oldJob = reuse ? oldJobWords(reuse.spec) : null;
    if (oldJob !== null) return Promise.resolve({ ok: /** @type {false} */ (false), status: 400, error: refusalWords('start-session', 'old-job', { words: oldJob }), box: null });
    // piece 8: the card's Flow type and MCP pick, decided at $0 before any session (a reuse keeps the signed spec's own MCP). Nothing is started: the pick reads the check log.
    /** @type {ReturnType<typeof resolveFlowCard>} */
    const flow = reuse
      ? { ok: true, flowType: flowTypeOf(reuse.spec), pick: reuse.spec?.mcp ? { server: reuse.spec.mcp.server, tools: reuse.spec.mcp.tools } : null }
      : resolveFlowCard(card, { ...(opts.home !== undefined ? { home: opts.home } : {}), ...(opts.mcpHome !== undefined ? { mcpHome: opts.mcpHome } : {}) });
    if (!flow.ok) return Promise.resolve({ ok: /** @type {false} */ (false), status: 400, error: flow.error, box: null });
    // hamr 2026-11-14 (piece 5): a Tickets + rubric job's one input is its ticket line, numbered 1, by the same owner the card, the session and Reuse read
    inputs = ticketRubricInputs(inputs, { rubric, flowType: flow.flowType });
    if (flow.flowType === 'tickets') card = { ...card, flowType: 'tickets' };
    const filesJob = rubric && inputs.length > 0 && looksLikeRubricInput(inputs[0].value);
    const ticketProblem = ticketBoxProblem(card, flow.flowType);
    if (ticketProblem !== null) return Promise.resolve({ ok: /** @type {false} */ (false), status: 400, error: ticketProblem, box: BOX.inputs });
    // piece 9 (R7): the card's Schedule row, decided at $0 before any session exists. A scheduled fire is a headless start with no Schedule row, so it never reaches this.
    const sch = o.headless ? { ok: /** @type {const} */ (true), trigger: null } : cardScheduleOf(card, {
      flowType: flow.flowType, pick: flow.pick, inputs, rubric, hasSchedule: (job) => { try { return !!opts.schedules?.readSchedule(job); } catch { return false; } },
    });
    if (!sch.ok) return Promise.resolve({ ok: /** @type {false} */ (false), status: 400, error: sch.error, box: null });
    /** @typedef {{ok: true, session: ReturnType<typeof createSession>}|{ok: false, status: number, error: string, box: import('./refusal.js').RefusalBox|null}} StartResult */
    return (filesJob ? Promise.resolve(/** @type {{ok: true}} */ ({ ok: true })) : proveInputFiles(inputs, flow.pick ? { mcp: flow.pick } : {})).then(/** @returns {Promise<StartResult>|StartResult} */ (proof) => {
      if (!proof.ok) return { ok: /** @type {false} */ (false), status: 400, error: proof.error, box: BOX.inputs };
      if (!o.headless && hasLiveSession()) return { ok: /** @type {false} */ (false), status: 409, error: refusalWords('start-session', 'live', {}), box: null };
      // the SAME Destination check the session runs, at $0, BEFORE the session (and its folder) exists
      const destProblem = startDestinationProblem(card);
      if (destProblem !== null) return { ok: /** @type {false} */ (false), status: 400, error: destProblem, box: BOX.dest };
      // R7b rulings (live runs mw6skdyk, mw6u5794): a by-hand Tickets session looks for a new ticket NOW, at $0, before any session, copy, draft or model call, through the ONE reader
      // (`run-u` calls the same one at run start). Nothing new, or a look that cannot read, refuses in the card's own error line. A scheduled fire (headless) carries its ticket and never looks.
      const lookJob = reuse ? String(reuse.spec?.job ?? card.jobName) : card.jobName;
      return (!o.headless && flow.flowType === 'tickets' && flow.pick
        ? (opts.newestUnrunTicket ?? newestUnrunTicket)({
          job: lookJob, rows: (() => { try { return readRunList({ ...(opts.home !== undefined ? { home: opts.home } : {}) }).rows; } catch { return []; } })(), inputs, mcp: flow.pick,
        })
        : Promise.resolve({ ok: /** @type {true} */ (true) })
      ).then(/** @returns {StartResult} */ (picked) => {
        if (!picked.ok) return { ok: /** @type {false} */ (false), status: 400, error: refusalWords('start-session', 'no-new-ticket', { say: /** @type {any} */ (picked).say }), box: BOX.inputs };
        const session = createSession(cardFields(card), {
          env: envNow(), sessionsRoot: opts.sessionsRoot, ...(opts.home !== undefined ? { home: opts.home } : {}), ...(reuse ? { reuse } : {}), flow: { flowType: flow.flowType, pick: flow.pick }, ...(typeof card.carryFrom === 'string' ? { carryFrom: card.carryFrom, carryKind: card.carryKind } : {}), ...(sch.trigger ? { schedule: sch.trigger } : {}), ...(opts.sessionDeps ?? {}),
          ...(o.headless ? { recordedLastRows: o.lastRows ?? {} } : {}),
        });
        (o.headless ? headless : sessions).set(session.id, session);
        return { ok: /** @type {true} */ (true), session };
      });
    }).catch((e) => ({ ok: /** @type {false} */ (false), status: 500, error: refusalWords('start-session', 'inputs-check-failed', { message: /** @type {Error} */ (e)?.message ?? e }), box: null }));
  }

  /**
   * @param {import('node:http').IncomingMessage} req
   * @param {import('node:http').ServerResponse} res
   * @param {string} pathname
   * @param {any} body already-parsed JSON body (or `null`)
   * @returns {boolean} true if this module handled the request
   */
  function handle(req, res, pathname, body) {
    if (!pathname.startsWith('/api/author')) return false;

    const send = (code, obj) => sendJson(res, code, obj);

    const guard = checkHumanGuard(req, { token: opts.token, port: opts.port });
    if (!guard.ok) { send(403, { ok: false, error: guardRefusedLine(guard.reason) }); return true; }

    // ── build item 7: model readiness, BEFORE drafting, $0/no tokens ──────
    // ONE server-side function (`checkProviderReachable`, src/providers.js)
    // the future Settings providers table (PANEL-BUILD.md P4) reuses as-is —
    // this route is the ONLY caller today. Never returns key material: the
    // page sees the key's NAME (`envKey`) and a status word, never the value.
    if (pathname === '/api/author/model-check') {
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      const q = new URL(/** @type {string} */ (req.url), 'http://127.0.0.1').searchParams;
      const rows = rowsForHome(keysHome(opts.home), envNow());
      const pick = judgePick(rows, { provider: q.get('provider'), model: q.get('model') });
      if (!pick.ok) { send(400, { ok: false, error: pick.say }); return true; }
      const choice = pick.choice;
      // the key of the Settings row this line belongs to
      const keyName = choice.envName;
      const raw = keyValueOf(envNow(), keyName);
      const problem = raw ? apiKeyProblem(raw) : null;
      const keyStatus = !raw ? 'missing' : (problem ? 'bad-shape' : 'found');
      if (keyStatus !== 'found') {
        send(200, {
          ok: true, envKey: keyName, keyStatus, keyProblem: problem,
          reachability: { checked: false, reachable: null, modelListed: null, status: null, note: refusalWords('provider-probe', 'no-usable-key', {}) },
        });
        return true;
      }
      // GET ONLY, no completion request, never spends a token (see
      // `checkProviderReachable`'s own doc) — a short timeout so a flaky
      // endpoint never hangs the card.
      checkProviderReachable({
        providerName: choice.provider, apiKey: /** @type {string} */ (raw), model: choice.name,
        baseUrl: choice.baseUrl, fetchImpl, timeoutMs: 4000,
      }).then((r) => {
        send(200, {
          ok: true,
          envKey: keyName,
          keyStatus,
          keyProblem: null,
          reachability: {
            checked: true, reachable: r.reachable, modelListed: r.modelListed, status: r.status, note: r.note,
            // the card's whole sentence for a provider nothing could reach (the page types none of it); `note` keeps the detail
            say: r.status === 'unreachable' ? `${refusalWords('model-list', 'unreachable', {})} ${refusalWords('model-list', 'can-still-start', {})}` : null,
          },
        });
      });
      return true;
    }

    // ── P4a: the monthly-limit note under the cap field. READ-ONLY, $0 — the same
    // library check (`checkMonthlyRoom`, src/monthly.js) the run-start seam and the
    // Sign refusal use, so the note the person sees is never a second opinion. The
    // page is never the arbiter: Sign & run re-checks server-side regardless.
    // ── P4b: Chat's Model menu IS the Settings rows (a blank Name is not offered). ──
    if (pathname === '/api/author/models') {
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      // every ticked-and-priced line of a row, labelled `<KEY> · <model>`; `thinking` is the server's answer for the "Thinking on" box
      const lines = tickedLines(rowsForHome(keysHome(opts.home), envNow())).map(({ row, line }) => ({
        slot: row.envName, model: line.model, label: `${row.envName} · ${line.model}`, shape: row.provider, endpoint: endpointOf(row.provider, row.baseUrl), thinking: thinkingForLine(row.provider, line.model, row.baseUrl),
      }));
      send(200, { ok: true, lines, say: lines.length === 0 ? refusalWords('author-route', 'no-models', {}) : '' });
      return true;
    }

    if (pathname === '/api/author/monthly-check') {
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      const q = new URL(/** @type {string} */ (req.url), 'http://127.0.0.1').searchParams;
      const cap = Number(q.get('cap'));
      if (!Number.isFinite(cap) || cap <= 0) { send(200, { ok: true, refusal: null }); return true; }
      try {
        const room = checkMonthlyRoom({ capUsd: cap, home: opts.home, sessionsRoot: opts.sessionsRoot, ...(opts.now ? { now: opts.now } : {}) });
        send(200, { ok: true, refusal: monthlyRefusalText(room), leftUsd: room.leftUsd, atLeast: room.atLeast });
      } catch (e) {
        if (!(e instanceof ConfigError)) throw e;
        send(200, { ok: true, refusal: null, configProblem: e.message });
      }
      return true;
    }

    // ── REUSE WORKFLOW (replaces P5 item 3's Start from this). `GET /api/author/start-from?runid=` (or `?import=`) —
    // the prefill from the SIGNED job, which boxes are locked, the track record. $0, read-only. The route keeps its name.
    if (pathname === '/api/author/start-from') {
      if (!opts.startFrom) { send(404, { ok: false, error: 'not found' }); return true; }
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      const sp = new URL(/** @type {string} */ (req.url), 'http://127.0.0.1').searchParams;
      const runid = sp.get('runid') ?? '';
      // `model` = the card's Model box right now: the estimate line counts only runs on that worker
      const asModel = sp.has('model') ? { model: sp.get('model') ?? '', provider: sp.get('provider') ?? '' } : {};
      const pre = sp.has('import') ? opts.startFrom.getImport(sp.get('import') ?? '', asModel) : opts.startFrom.get(runid, asModel);
      if (pre === null) { send(404, { ok: false, error: refusalWords('run-route', 'no-such-run', {}) }); return true; }
      if (!pre.ok) { send(409, pre); return true; }
      // the card of a SCHEDULED job opens with the folder that schedule delivers to (a plain-files job keeps it on the schedule, not in the spec)
      const sched = sp.get('mode') === 'schedule' && opts.schedules ? opts.schedules.readSchedule(pre.origin.job) : null;
      const card = typeof sched?.destination === 'string' ? { ...pre.card, destination: sched.destination } : pre.card;
      send(200, {
        ok: true, origin: pre.origin, card, from: pre.from, note: pre.note,
        // ONE door (v1.101): `green` = the origin earned a real green (an imported job counts), so an unchanged job reuses the signed plan;
        // `nextName` = the Job name box once a job box changes (the box shows the origin's name until then). Nothing is locked.
        green: pre.origin.importId !== undefined || isReusableGreen(pre.outcome) || pre.neverRan === true,
        nextName: nextFreeJobName(pre.origin.job, opts.runJobNames ? opts.runJobNames() : [], { jobsDir: opts.jobsDir }),
        specHash: pre.specHash, workflowKey: pre.workflowKey, trackRecord: pre.trackRecord,
        line: pre.line, specNamesModel: pre.specNamesModel, specWorker: pre.specWorker,
        // T Part 3: `mode=schedule` also returns the job's current schedule (data only) for the When field's prefill; Part 7 adds the
        // card's own words (`scheduleCard`: now / refusal / the button table). A reuse never touches a schedule (v1.100).
        ...(sp.get('mode') === 'schedule' && opts.schedules ? { schedule: opts.schedules.read(pre.origin.job), scheduleCard: opts.schedules.cardFor(pre.origin.job) } : {}),
      });
      return true;
    }

    // The Reuse workflow picker's list: one entry per job with a green local run (newest green's runid + the SAME
    // estimate line start-from returns). $0, read-only; `?model=` passes through exactly as start-from's does.
    if (pathname === '/api/author/reuse-jobs') {
      if (!opts.startFrom || !opts.startFrom.listJobs) { send(404, { ok: false, error: 'not found' }); return true; }
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      const sp = new URL(/** @type {string} */ (req.url), 'http://127.0.0.1').searchParams;
      const asModel = sp.has('model') ? { model: sp.get('model') ?? '', provider: sp.get('provider') ?? '' } : {};
      send(200, { ok: true, jobs: opts.startFrom.listJobs(asModel) });
      return true;
    }

    // ── T Part 3: the schedule door, two clicks, both $0 (no drafter, no run, no provider call). Click 1 signs and
    // writes nothing; click 2 carries the hash it was shown. `when: null` cancels (never refused). Placed with the
    // other exact matches, before the session regex below.
    if (pathname === '/api/author/schedule-prepare' || pathname === '/api/author/schedule') {
      if (!opts.schedules) { send(404, { ok: false, error: 'not found' }); return true; }
      if (req.method !== 'POST') { send(405, { ok: false, error: 'POST only' }); return true; }
      const r = pathname.endsWith('-prepare') ? opts.schedules.prepare(body ?? {}) : opts.schedules.set(body ?? {});
      send(r.status, r.body);
      return true;
    }

    // ── R8 (piece 4): "Run it anyway" on a skipped ticket, after the person's reason. A click route behind the token + Origin/Host guard above (the authoring session can reach no route here by
    // itself); with no schedule on it starts that ticket's run at once, else it queues ONE `arrived` row. Placed with the other exact matches, before the session regex below.
    if (pathname === '/api/author/ticket-anyway') {
      if (!opts.schedules || !opts.isSkippedTicket) { send(404, { ok: false, error: 'not found' }); return true; }
      if (req.method !== 'POST') { send(405, { ok: false, error: 'POST only' }); return true; }
      ticketAnyway({ body, isSkipped: opts.isSkippedTicket, door: opts.schedules, ...(opts.skippedRunOf ? { skippedRunOf: opts.skippedRunOf } : {}) })
        .then((r) => send(r.status, r.body))
        .catch((e) => send(500, { ok: false, error: refusalWords('author-route', 'run-anyway-failed', { message: /** @type {Error} */ (e).message }) }));
      return true;
    }

    // A refreshed page re-attaches to the one live (non-terminal) session: its id and state (card, messages, steps),
    // or `null`. The server's session map is the only truth; nothing is stored page-side.
    if (pathname === '/api/author/live') {
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      const live = [...sessions.values()].find((s) => !TERMINAL_PHASES.has(s.state.phase));
      if (live) settleFetchingStep(live.state);
      send(200, { ok: true, sessionId: live ? live.state.id : null, state: live ? withRecord(live, live.state) : null });
      return true;
    }

    if (pathname === '/api/author/start') {
      if (req.method !== 'POST') { send(405, { ok: false, error: 'POST only' }); return true; }
      if (hasLiveSession()) { send(409, { ok: false, error: refusalWords('start-session', 'live', {}), box: null }); return true; }
      const card = body ?? {};
      const rows = rowsForHome(keysHome(opts.home), envNow());
      // Reuse workflow, ONE DOOR (v1.101): every box is open; the CARD's job boxes (job text, check type, thinking) are compared with
      // the origin run's. A GREEN origin (or an imported job) with no job box changed signs the origin's plan verbatim, under the
      // origin's name, with no drafting. Any other start drafts: a changed job is a NEW workflow under the Job name box; an unchanged
      // job from a run that is neither green nor already-green drafts again under the ORIGIN's name (another try of the same job). The name is decided
      // here, before drafting, so the hash the person signs already covers it. The server never trusts the page.
      /** @type {{spec: any, workflowKey: string}|null} */
      let reuse = null;
      /** @type {string|undefined} */
      let allowName;
      const from = card.startFrom;
      const fromRunid = typeof from === 'string' ? from : (typeof from?.runid === 'string' ? from.runid : null);
      const fromImport = typeof from?.importId === 'string' ? from.importId : null;
      if (fromRunid !== null || fromImport !== null) {
        const pre = opts.startFrom ? (fromImport !== null ? opts.startFrom.getImport(fromImport) : opts.startFrom.get(fromRunid)) : null;
        if (pre === null || pre === undefined) { send(404, { ok: false, error: refusalWords('author-route', 'no-such-run-to-reuse', {}), box: null }); return true; }
        if (!pre.ok) { send(409, pre); return true; }
        const changed = jobBoxesChanged(card, pre.card);
        if (changed) {
          // a NEW workflow: its name may not be any existing job's, the origin's included (a different job cannot pass for the old one)
          if (typeof card.jobName === 'string' && (card.jobName === pre.origin.job || jobNameTaken(card.jobName, { jobsDir: opts.jobsDir, runJobNames: opts.runJobNames ? opts.runJobNames() : [] }))) {
            send(400, { ok: false, error: JOB_NAME_TAKEN_WORDS(card.jobName), box: BOX.name });
            return true;
          }
        } else {
          // a scheduled run's green waits for the person's Accept (quarantine): its plan is neither reused nor re-drafted until then
          if (pre.outcome === 'green-held') { send(409, { ok: false, error: refusalWords('author-route', 'held-by-schedule', {}), box: null }); return true; }
          card.jobName = pre.origin.job; // an unchanged job keeps its name; a typed one is ignored
          if (fromImport !== null || isReusableGreen(pre.outcome) || pre.neverRan === true) {
            const rv = validateReuseCard(card, { rows });
            if (!rv.ok) { send(400, { ok: false, error: rv.error, box: null }); return true; }
            const spec = buildReuseSpec(pre.spec, card, rows);
            // validateJob can THROW (not only red) on a saved job the guard-battery lookup no longer admits: same plain words, never a raw 500
            /** @type {ReturnType<typeof validateJob>|null} */
            let jv = null;
            try { jv = validateJob(spec, { shellCapUsd: spec.budgetUsd }); } catch { jv = null; }
            // RULED 2026-10-15: an old run's saved job that fails today's checks gets plain words; the raw red codes ride in `reds`, which the page never shows
            if (jv === null || !jv.ok) { send(400, { ok: false, error: OLD_JOB_REUSE_WORDS, box: null, reds: jv === null ? [] : jv.reds.map((r) => `${r.code} at ${r.path}`) }); return true; }
            reuse = { spec, workflowKey: pre.workflowKey };
          } else allowName = pre.origin.job;
        }
      }
      if (reuse === null) {
        const v = validateJobCard(card, { jobsDir: opts.jobsDir, runJobNames: opts.runJobNames ? opts.runJobNames() : [], rows, ...(allowName !== undefined ? { allowName } : {}) });
        if (!v.ok) { send(400, { ok: false, error: v.error, box: v.box }); return true; }
      }
      // P7: the Inputs are proven at $0 before a session (so before any token): line 1 the repo, lines 2+ tracked files inside it.
      // A miss is a plain 400 naming the line, shown under the card exactly like every other refused start.
      const ip = parseInputs(card.inputs);
      if (!ip.ok) { send(400, { ok: false, error: ip.error, box: BOX.inputs }); return true; }
      startSession(card, reuse, ip.inputs).then((r) => {
        if (!r.ok) { send(r.status, { ok: false, error: r.error, box: r.box }); return; }
        send(200, { ok: true, sessionId: r.session.id, reuse: reuse !== null, state: viewOf(r.session) });
      });
      return true;
    }

    const m = /^\/api\/author\/([A-Za-z0-9]+)(\/(send|sign-prepare|sign|check-deps|abandon|row-edit))?$/.exec(pathname);
    if (!m) { send(404, { ok: false, error: 'not found' }); return true; }
    const session = sessions.get(m[1]);
    if (!session) { send(404, { ok: false, error: refusalWords('author-route', 'no-such-session', {}) }); return true; }
    const sub = m[3] ?? null;

    if (sub === null) {
      if (req.method !== 'GET') { send(405, { ok: false, error: 'GET only' }); return true; }
      settleFetchingStep(session.state);
      send(200, { ok: true, state: viewOf(session) });
      return true;
    }
    if (req.method !== 'POST') { send(405, { ok: false, error: 'POST only' }); return true; }

    if (sub === 'send') {
      // hamr 2026-11-12 (fwd M10 am32 A): while a question is open the page always posts the button's typed choice; an answer with none is from an old page and is refused, nothing logged, the question stays open
      if (session.state.pendingAsk?.kind === 'answer' && body?.choice === undefined) { send(400, { ok: false, refused: 'bad-choice', error: CHOICE_SAYS.outOfDate, state: viewOf(session) }); return true; }
      const r =session.send(String(body?.text ?? ''), body?.choice);
      send(r.ok ? 200 : 400, { ...r, state: viewOf(session) });
      return true;
    }
    if (sub === 'abandon') {
      // a Revise ends this draft: the third one is refused here, so the plan the person is looking at is not thrown away for nothing
      const tooMany = body?.kind === 'revise' ? reviseRefusal(sessionsRootOf(opts.sessionsRoot), session.id, 'revise') : null;
      if (tooMany !== null) { send(409, { ok: false, error: tooMany, state: viewOf(session) }); return true; }
      const r = session.abandon();
      send(r.ok ? 200 : 400, { ...r, state: viewOf(session) });
      return true;
    }
    if (sub === 'check-deps') {
      const r = session.checkDeps();
      send(r.ok ? 200 : 400, { ...r, state: viewOf(session) });
      return true;
    }
    if (sub === 'row-edit') {
      // hamr 2026-11-13 (N-2): the confirm card's Drop / Add. $0 and instant: a row edit through the live check block, never a model call
      // the FINAL repo card's Drop (hamr 2026-11-15): the signing gates run again, so the answer comes when they have
      // a sheet job's FINAL card takes a Drop and an Add (S4): the live check block edits the row, the gates run again
      if (session.state.phase === 'prepared' && isRowChoice(body?.op)) {
        session.finalEdit(body?.op, body?.key).then((r) => send(r.ok ? 200 : 400, { ...r, state: viewOf(session) }), () => send(500, { ok: false, error: refusalWords('author-route', 'check-change-failed', {}) }));
        return true;
      }
      const r = session.rowEdit(body?.op, body?.key);
      send(r.ok ? 200 : 400, { ...r, state: viewOf(session) });
      return true;
    }
    if (sub === 'sign-prepare') {
      const r = session.signPrepare();
      send(r.ok ? 200 : 400, { ...r, state: viewOf(session) });
      return true;
    }
    if (sub === 'sign') {
      const claimedHash = String(body?.specHash ?? '');
      const r = signRun(session, claimedHash, { env: envNow(), spawnFn, bareloopBin, sessionsRoot: opts.sessionsRoot, home: opts.home, ...(opts.now ? { now: opts.now } : {}), ...(opts.schedules ? { schedules: opts.schedules } : {}) });
      send(r.ok ? 200 : 400, r);
      return true;
    }
    send(404, { ok: false, error: 'not found' });
    return true;
  }

  return {
    handle, sessions, headless, openDrafts: () => [...sessions.values()].filter((s) => !TERMINAL_PHASES.has(s.state.phase)).length, startSession, envNow, spawnFn, bareloopBin,
    /** a headless session the starter has removed from disk leaves its map too @param {string} id */
    forgetHeadless: (id) => { headless.delete(id); },
  };
}


/**
 * THE ONLY function in this file (or anywhere in the panel) that spawns a
 * run. Refuses unless the session is `prepared` AND the hash the request
 * carried matches the session's OWN `signing.json` `specHash` exactly — the
 * click carries the hash (per the mockup's own "the person never has to copy
 * it to sign"), and this is where it is checked, not trusted.
 * @param {ReturnType<typeof createSession>} session
 * @param {string} claimedHash
 * @param {{env: any, spawnFn: typeof realSpawn, bareloopBin: string, sessionsRoot?: string, home?: string, reviewDoor?: boolean, onSpawnError?: (e: Error) => void, onExit?: (code: number|null) => void, anyway?: boolean, now?: () => number, schedules?: ScheduleDoorSeam}} o
 *   `schedules` (R7, piece 9): the schedule door. A session whose card picked a Schedule has it signed WITH the job here, written OFF, before the run is spawned; a refusal spawns nothing.
 * @returns {{ok: boolean, error?: string, job?: string}}
 */
export function signRun(session, claimedHash, o) {
  if (session.state.phase !== 'prepared') return { ok: false, error: refusalWords('sign-refused', 'not-prepared', { phase: session.state.phase }) };
  if (!session.state.specHash || claimedHash !== session.state.specHash) return { ok: false, error: refusalWords('sign-refused', 'hash-mismatch', {}) };
  if (!session.state.resolvedSpecPath) return { ok: false, error: refusalWords('sign-refused', 'no-spec', {}) };
  // P4a — the monthly $ limit REFUSES here too, server-side, before anything is spawned
  // (the page's note is a courtesy; this is the check). Same library call, same text as
  // the run-start seam in src/userrun.js. The session stays `prepared`, so the person can
  // lower nothing (the cap is signed in) but may raise the limit in Settings and sign again.
  try {
    const spec = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
    const refusal = monthlyRefusalText(checkMonthlyRoom({ capUsd: Number(spec.budgetUsd), home: o.home, sessionsRoot: o.sessionsRoot, ...(o.now ? { now: o.now } : {}) }));
    if (refusal !== null) return { ok: false, error: refusal };
  } catch (e) {
    if (e instanceof ConfigError) return { ok: false, error: refusalWords('run-route', 'monthly-config', { message: e.message }) };
    return { ok: false, error: refusalWords('sign-refused', 'monthly-unreadable', {}) };
  }
  // PART 1a, the sign-vs-run invariant: the checks on the plan card the person saw are exactly the checks of the close about to be
  // signed, per line. A mismatch is refused in plain words and nothing is spawned.
  if (session.state.finalPlan) {
    try {
      const spec = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
      const m = planMatchesClose(session.state.finalPlan.checkItems, spec.closeDecl, spec.jobLines ?? null);
      if (!m.ok) return { ok: false, error: m.error };
      // B2: a close that carries the one check list must agree with it: every built row points at a check the close runs, and every check has a row
      const lm = listMatchesClose(spec.closeDecl);
      if (!lm.ok) return { ok: false, error: lm.error };
    } catch { return { ok: false, error: refusalWords('sign-refused', 'plan-unreadable', {}) }; }
  }
  // PIECE 9 (R7): the Schedule the card picked is signed WITH the job it is a field of (`spec.trigger`), written OFF beside the run about to start; the first green run turns it on. Before the
  // spawn, so a refusal starts nothing and a run is never left without the schedule the person signed it with.
  /** @type {string|null} the job whose waiting schedule this sign wrote */
  let scheduledJob = null;
  if (session.state.schedule) {
    if (!o.schedules) return { ok: false, error: refusalWords('sign-refused', 'no-schedule-door', {}) };
    try {
      const spec = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
      const dest = recordedDestination(session.state).trim();
      const made = o.schedules.signWithJob({ spec, specHash: session.state.specHash, trigger: spec.trigger, inputsText: typeof session.state.card?.inputs === 'string' ? session.state.card.inputs : '', destination: /^(\/|[a-zA-Z]:[\\/])/.test(dest) ? dest : null });
      if (!made.ok) return { ok: false, error: made.say };
      scheduledJob = spec.job;
    } catch { return { ok: false, error: refusalWords('sign-refused', 'schedule-unreadable', {}) }; }
  }
  const logFile = join(session.state.outDir, 'run.log');
  // array argv, never a shell string — `--approve <hash>` is a literal
  // element, checkable byte-for-byte by a test stubbing `spawnFn`, and there
  // is no shell to mis-quote a path or a hash through.
  // hamr's ruling 2026-09-28 ("one cap covers drafting + run") — this
  // session's own drafting spend (the known floor `authorsession.js`'s
  // `onCall` tracks, off the SAME `metered` list the chat's cost readout
  // already used) rides along so the run's own enforced ceiling is
  // `Cap $ − drafting spent`, computed in the ONE place (`src/run.js`'s
  // `remainingUsd`) that arithmetic lives. Omitted when there is nothing to
  // report (a session that spent $0 drafting, e.g. every gate 1-3-only
  // path) — `run-u`'s own flag default (0) is identical, so this is never a
  // silent difference.
  const draftSpentUsd = typeof session.state.draftSpentUsd === 'number' && session.state.draftSpentUsd > 0
    ? session.state.draftSpentUsd : null;
  // hamr's ruling 2026-09-28 (2nd addendum) — a NEW field beside draftSpentUsd
  // (never a value inside it): whether this session's own known floor was
  // EXACT. Meaningless without a drafting spend, so only ever passed
  // alongside --draft-spent-usd, matching run-u's own guard.
  const draftIncomplete = draftSpentUsd !== null && session.state.draftSpendComplete === false;
  const ticketArg = ticketNumberOf(session.state.card?.ticket);
  const args = [
    'systemd-inhibit', '--why=bareloop panel run',
    process.execPath, o.bareloopBin,
    'run-u', '--spec', session.state.resolvedSpecPath, '--approve', session.state.specHash,
    // T (F.1): a scheduled run opens the review door even when deterministic, so its green waits for the person's Accept
    ...(o.reviewDoor === true ? ['--review-door'] : []),
    // piece 8: a Tickets MCP run reads the ticket number typed on the card (per run, never signed): the same number `--ticket` takes, read by the same function
    ...(ticketArg !== undefined ? ['--ticket', String(ticketArg)] : []),
    // R7 (am3): the person's own "Run it anyway" on a ticket - `run-u` reads `--anyway` as "start it even if the job's filter skipped it". Never set by a card or a scheduled fire.
    ...(o.anyway === true && ticketArg !== undefined ? ['--anyway'] : []),
    ...(draftSpentUsd !== null ? ['--draft-spent-usd', String(draftSpentUsd), ...(draftIncomplete ? ['--draft-spend-incomplete'] : [])] : []),
  ];
  /** @type {number|null} */
  let logFd = null;
  try { logFd = openSync(logFile, 'a'); } catch { logFd = null; }
  /** a run that never started takes its waiting schedule back (cancel is never refused; it writes its own plain row) */
  const dropSchedule = () => { if (scheduledJob !== null) { try { o.schedules?.cancel(scheduledJob); } catch { /* the schedule file is already gone */ } } };
  /** @type {ReturnType<typeof realSpawn>} */
  let child;
  try {
    child = o.spawnFn('setsid', args, {
      detached: true, stdio: ['ignore', logFd ?? 'ignore', logFd ?? 'ignore'], env: o.env,
    });
  } catch (e) { dropSchedule(); throw e; }
  if (scheduledJob !== null && typeof child?.once === 'function') child.once('error', dropSchedule);
  if (typeof child?.unref === 'function') child.unref();
  if (o.onSpawnError && typeof child?.once === 'function') child.once('error', o.onSpawnError);
  if (o.onExit && typeof child?.once === 'function') child.once('exit', o.onExit);
  session.state.phase = 'signed';
  // hamr 2026-10-05: the sign shows as the last step of the one progress list, never as a thread bubble
  // hamr 2026-10-05 (option A): the drafting-spend line is that step's detail — nothing when there was no drafting spend (a Reuse)
  const draftLine = draftSpentUsd !== null
    ? `drafting spent ${draftIncomplete ? 'at least ' : ''}${panelMoney2(draftSpentUsd)} (folds out of the run's own cap)`
    : '';
  if (Array.isArray(session.state.steps)) session.state.steps.push({ id: 'signed', label: STEP_LABELS.signed, status: 'done', detail: draftLine });
  // PRD v1.106 Part 5 Q2: a run with a web input fetches the page again before its log exists (3-5 s of silence): say so, next to the sign step
  const sinceIso = new Date().toISOString();
  if (Array.isArray(session.state.steps) && webFetchState(join(session.state.outDir, 'source-seed', 'source.json'), sinceIso).hasWeb) {
    session.state.steps.push({ id: 'fetching', label: STEP_LABELS.fetching, status: 'running', since: sinceIso });
  }
  return { ok: true, job: session.state.resolvedSpecPath };
}
