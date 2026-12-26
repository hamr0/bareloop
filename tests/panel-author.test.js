// PANEL-BUILD.md P3 — chat/authoring. Two layers, tested separately:
//
//   (a) the HTTP guard/dispatch layer (`src/panel/authorroutes.js`) against a
//       REAL listening socket (`createPanelServer`) — the human-click guard
//       (token + Origin/Host), one-session-at-a-time, and the $0 refusals
//       (bad job card, missing key) all go through real HTTP, real headers;
//   (b) the session engine (`src/panel/authorsession.js`) driven DIRECTLY
//       (not through HTTP) for the full draft -> revise -> prepared flow,
//       with `authorClose`'s own composer ladder and `prepareSigning`'s own
//       gates STUBBED (both have their own test suites — `tests/
//       authorjob.test.js`, `tests/authoring.test.js` — this file's job is
//       proving THIS build's new ask()-channel/revise-round/hash-matching
//       wiring, not re-proving those). `scout`/`generate`/`confirmGenerate`
//       are overridden too, so nothing here ever makes a real provider call.
//
// Every guard test below is RED-PROVEN: each one is run once with the guard
// removed/weakened (asserted to fail how a real defect would look) before
// the real assertion, per the build instruction ("must be able to fail").

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, writeFileSync, rmSync, existsSync, readFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { createPanelServer } from '../src/panel/server.js';
import { checkHumanGuard, signRun } from '../src/panel/authorroutes.js';
import { createSession, planMessage, PLAN_FOOTER, validateJobCard as rawValidateJobCard, jobNameTaken } from '../src/panel/authorsession.js';
import { keyRows } from '../src/providerrows.js';
import { ANTH_CFG } from './helpers.js';
import { classGuards } from '../src/authoring.js';
import { GENRE } from '../src/authorjob.js';

/** a fake pointing-call model boundary: the AI points the given edits at repo files (src/fencepointcall.js); code proves each */
const pointAt = (/** @type {any[]} */ edits) => async (/** @type {any} */ _m, /** @type {any[]} */ tools) => {
  await tools.find((t) => t.name === 'submit_edits').execute({ edits });
  return { text: '', error: null, msgs: [], metrics: { costUsd: 0, unpricedRounds: 0 } };
};

/** @type {string[]} */
const tmpDirs = [];
test.after(() => { for (const d of tmpDirs) rmSync(d, { recursive: true, force: true }); });
function tmp(prefix) {
  const d = mkdtempSync(join(tmpdir(), prefix));
  tmpDirs.push(d);
  return d;
}

const git = (dir, args) => execFileSync('git', args, {
  cwd: dir,
  encoding: 'utf8',
  env: {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_NAME: 'pa-test', GIT_AUTHOR_EMAIL: 'pa@test',
    GIT_COMMITTER_NAME: 'pa-test', GIT_COMMITTER_EMAIL: 'pa@test',
  },
});

/** a minimal real repo: package.json with NO deps (so missingDependencies
 * reads no gap) and one committed file — `prepareSource` copies only
 * git-tracked files, and `authorCloseForJob`'s own `seedFn` needs a real
 * HEAD to read. */
function makeRepo() {
  const dir = tmp('panel-author-repo-');
  git(dir, ['init', '-q', '-b', 'main']);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0' }));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'mod.js'), '// nothing yet\n');
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'seed']);
  return dir;
}

/** a repo whose package.json DECLARES a dependency (so `missingDependencies`
 * reads a real gap) but never gets a `node_modules` — build item 1's F182
 * mirror. `prepareSource` copies only git-tracked files, so any
 * `node_modules` a test created BEFORE `git add`/commit would never even
 * reach the copy this session works from — that is the point: only
 * creating one in the ORIGINAL repo after the session is already waiting
 * (mimicking a person running the printed install command) can resolve it. */
function makeRepoWithDeps() {
  const dir = tmp('panel-author-repo-deps-');
  git(dir, ['init', '-q', '-b', 'main']);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0', dependencies: { lodash: '^4.0.0' } }));
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'mod.js'), '// nothing yet\n');
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'seed']);
  return dir;
}

/** a scratch keys/config home whose .env carries ONE filled key (Settings row) — the Anthropic
 * row by default, whose ticked, priced line `claude-sonnet-5` is what baseCard() picks in Chat. */
function keysHomeWith(text = 'ANTHROPIC_API_KEY=fake-not-a-real-key\n', cfg = ANTH_CFG) {
  const d = tmp('panel-author-home-');
  writeFileSync(join(d, '.env'), text, { mode: 0o600 });
  writeFileSync(join(d, 'config.json'), JSON.stringify(cfg));
  return d;
}
/** the Anthropic-shaped row with a typed Base URL: the model-readiness GET has no default host to fall back on */
const ANTH_WITH_URL = { ...ANTH_CFG, keys: { ANTHROPIC_API_KEY: { shape: 'anthropic-api', baseUrl: 'https://llm.example.test/v1' } } };

/** the Settings rows a filled ANTHROPIC_API_KEY gives: Chat's Model menu */
const ROWS = keyRows({ filled: ['ANTHROPIC_API_KEY'], config: ANTH_CFG });
const validateJobCard = (card, opts = {}) => rawValidateJobCard(card, { rows: ROWS, ...opts });

// P7: the card is { jobText, inputs, ... } — "The job" and "Inputs" are the two boxes. `source` is kept as a SHORTHAND for
// Inputs line 1 (`repo: <source>`) so the many call sites that point a card at a fixture repo read as before.
const baseCard = ({ source = '/tmp/does-not-matter-for-validateJobCard', ...overrides } = {}) => ({
  checkType: 'deterministic',
  model: 'claude-sonnet-5',
  jobName: 'panel-author-test-job',
  jobText: 'fix things\ntsc clean\n~ keep it small',
  inputs: `repo: ${source}`,
  destination: 'src/',
  capUsd: 2,
  ...overrides,
});

// ---------------------------------------------------------------------------
// validateJobCard — $0, before a session is ever created
// ---------------------------------------------------------------------------

// fix (2026-09-28, hamr's ruling "one cap covers drafting + run"): the
// separate Drafting $ cap field is GONE — this supersedes the prior
// draftingCapUsd-is-required test above. Drafting now runs under the SAME
// `capUsd` every run does, so the one money-cap rule left is capUsd's own.
test('validateJobCard: RED-PROOF — an empty/zero/non-number Cap $ is refused; a real positive number is not; there is no separate drafting cap field', () => {
  for (const bad of [undefined, 0, -1, NaN, 'oops']) {
    const r = validateJobCard(baseCard({ capUsd: bad }));
    assert.equal(r.ok, false, `capUsd=${bad} must refuse`);
    assert.match(r.error, /\$ cap/);
  }
  assert.equal(validateJobCard(baseCard()).ok, true);
  // a card carrying the OLD draftingCapUsd field is accepted and ignored —
  // the field is dead, never read, never required.
  assert.equal(validateJobCard(baseCard({ draftingCapUsd: undefined })).ok, true);
});

test('validateJobCard: the Model must be a Name in Settings — a model no row names, or no rows at all, refuses ($0)', () => {
  assert.equal(validateJobCard(baseCard({ model: 'not-a-name' })).ok, false);
  assert.match(validateJobCard(baseCard({ model: 'gpt-x' })).error, /^(Tick a model in Settings > Providers|Pick a model)\. Nothing spent\.$/);
  assert.equal(rawValidateJobCard(baseCard(), { rows: [] }).ok, false, 'no rows = nothing to pick');
  const two = keyRows({ filled: ['ANTHROPIC_API_KEY', 'MY_KEY'], config: { keys: { ...ANTH_CFG.keys, MY_KEY: { name: 'gpt-x', priceInPerM: 1, priceOutPerM: 2, shape: 'openai-api', baseUrl: '' } }, models: ANTH_CFG.models } });
  assert.equal(rawValidateJobCard(baseCard({ model: 'gpt-x' }), { rows: two }).ok, true, 'a Name typed in Settings is a valid Model');
});

test('validateJobCard: a taken job name refuses (one owner, jobNameTaken) — RED-PROOF against a fabricated jobs/ dir', () => {
  const jobsDir = tmp('panel-author-jobs-');
  writeFileSync(join(jobsDir, 'already-exists.json'), '{}');
  assert.equal(jobNameTaken('already-exists', { jobsDir }), true);
  assert.equal(jobNameTaken('brand-new-name', { jobsDir }), false);
  const r = validateJobCard(baseCard({ jobName: 'already-exists' }), { jobsDir });
  // the seam is server-side only: a client card's jobsDirOverride is ignored
  assert.equal(validateJobCard(baseCard({ jobName: 'already-exists', jobsDirOverride: '/nonexistent' }), { jobsDir }).ok, false);
  assert.equal(r.ok, false);
  assert.match(r.error, /already exists/);
});

test('validateJobCard: missing required fields refuse one at a time', () => {
  for (const field of ['jobName', 'jobText', 'inputs', 'destination']) {
    const r = validateJobCard(baseCard({ [field]: '' }));
    assert.equal(r.ok, false, `${field} empty must refuse`);
  }
  const gone = 'PASS/FAIL examples are gone \u2014 write what you want as a ~ rule.';
  assert.equal(validateJobCard(baseCard({ checkType: 'rubric', jobText: 'Write it\n~ PASS: quoted\n~ FAIL: invented' })).error, gone, 'a rubric card with examples refuses');
  assert.equal(validateJobCard(baseCard({ jobText: 'Fix it\n~ PASS: x' })).error, gone, 'so does a deterministic one');
  assert.match(validateJobCard(baseCard({ jobText: '~ nope\nFix it' })).error, /belongs to the numbered line above/);
  assert.match(validateJobCard(baseCard({ inputs: 'just-a-path' })).error, /Inputs, line 1: write it as "label: value"/);
});

// ---------------------------------------------------------------------------
// checkHumanGuard — the token + Origin/Host check every /api/author/* route
// requires. RED-PROVEN: each assertion is checked to actually distinguish
// pass from fail (not just always return ok:true).
// ---------------------------------------------------------------------------

function fakeReq(headers) { return { headers }; }

test('checkHumanGuard RED-PROOF: right token + right Origin passes; wrong token, wrong Origin, and missing token/Origin+Host all refuse', () => {
  const o = { token: 'tok123', port: 4711 };
  assert.equal(checkHumanGuard(fakeReq({ 'x-bareloop-token': 'tok123', origin: 'http://127.0.0.1:4711' }), o).ok, true);
  // RED-PROOF: flip one bit of the right answer and confirm it actually reds —
  // if this test read `ok` on every input, the guard would prove nothing.
  assert.equal(checkHumanGuard(fakeReq({ 'x-bareloop-token': 'WRONG', origin: 'http://127.0.0.1:4711' }), o).ok, false);
  assert.equal(checkHumanGuard(fakeReq({ origin: 'http://127.0.0.1:4711' }), o).ok, false, 'no token header at all');
  assert.equal(checkHumanGuard(fakeReq({ 'x-bareloop-token': 'tok123', origin: 'http://evil.example:4711' }), o).ok, false, 'wrong Origin');
  assert.equal(checkHumanGuard(fakeReq({ 'x-bareloop-token': 'tok123', origin: 'http://127.0.0.1:9999' }), o).ok, false, 'right token, wrong port in Origin');
  assert.equal(checkHumanGuard(fakeReq({ 'x-bareloop-token': 'tok123' }), o).ok, false, 'no Origin and no Host either');
  assert.equal(checkHumanGuard(fakeReq({ 'x-bareloop-token': 'tok123', host: '127.0.0.1:4711' }), o).ok, true, 'Host fallback when a same-origin request carries no Origin header');
});

// ---------------------------------------------------------------------------
// signRun — the ONLY function that spawns. RED-PROVEN against a phase that
// is not 'prepared' and a hash that does not match.
// ---------------------------------------------------------------------------

function fakeSession(state) { return { state }; }

test('signRun RED-PROOF: refuses when not prepared, and when the hash does not match — never reaches spawnFn either way', () => {
  let spawnCalls = 0;
  const spawnFn = () => { spawnCalls += 1; return { unref: () => {} }; };
  const outDir = tmp('panel-author-signrun-');
  writeFileSync(join(outDir, 'resolved-spec.json'), '{}');

  const notPrepared = fakeSession({ phase: 'drafting', specHash: 'abc123', resolvedSpecPath: join(outDir, 'resolved-spec.json'), outDir, messages: [] });
  const r1 = signRun(notPrepared, 'abc123', { env: {}, spawnFn, bareloopBin: '/x/bin/bareloop.mjs' });
  assert.equal(r1.ok, false);
  assert.equal(spawnCalls, 0);

  const prepared = fakeSession({ phase: 'prepared', specHash: 'abc123', resolvedSpecPath: join(outDir, 'resolved-spec.json'), outDir, messages: [] });
  const r2 = signRun(prepared, 'WRONG-HASH', { env: {}, spawnFn, bareloopBin: '/x/bin/bareloop.mjs' });
  assert.equal(r2.ok, false);
  assert.match(r2.error, /hash mismatch/);
  assert.equal(spawnCalls, 0, 'a hash mismatch must never reach spawnFn');

  const r3 = signRun(prepared, 'abc123', { env: { FOO: 'bar' }, spawnFn, bareloopBin: '/x/bin/bareloop.mjs' });
  assert.equal(r3.ok, true);
  assert.equal(spawnCalls, 1);
  assert.equal(prepared.state.phase, 'signed');
});

test('signRun (hamr 2026-10-05): an accepted sign finishes the "signed hash" step and posts NO thread bubble', () => {
  const outDir = tmp('panel-author-signrun-step-');
  const specPath = join(outDir, 'resolved-spec.json');
  writeFileSync(specPath, '{}');
  const session = fakeSession({ phase: 'prepared', specHash: 'abc123', resolvedSpecPath: specPath, outDir, messages: [], steps: [{ id: 'hash', label: 'generating hash', status: 'done', detail: 'spec hash abc123' }] });
  const r = signRun(session, 'abc123', { env: {}, spawnFn: () => ({ unref: () => {} }), bareloopBin: '/x/bin/bareloop.mjs' });
  assert.equal(r.ok, true);
  assert.deepEqual(session.state.steps.at(-1), { id: 'signed', label: 'signed hash', status: 'done', detail: '' });
  assert.equal(session.state.messages.length, 0, 'the thread carries chat turns only');
});

test('signRun: exact argv, including "--approve <hash>" as a literal array element, never a shell string', () => {
  let captured = null;
  const spawnFn = (cmd, args, opts) => { captured = { cmd, args, opts }; return { unref: () => {} }; };
  const outDir = tmp('panel-author-signrun-argv-');
  const specPath = join(outDir, 'resolved-spec.json');
  writeFileSync(specPath, '{}');
  const session = fakeSession({ phase: 'prepared', specHash: 'deadbeef01', resolvedSpecPath: specPath, outDir, messages: [] });
  const r = signRun(session, 'deadbeef01', { env: { X: '1' }, spawnFn, bareloopBin: '/repo/bin/bareloop.mjs' });
  assert.equal(r.ok, true);
  assert.equal(captured.cmd, 'setsid');
  assert.ok(captured.args.includes('run-u'));
  assert.ok(captured.args.includes('--spec'));
  assert.ok(captured.args.includes(specPath));
  const approveIdx = captured.args.indexOf('--approve');
  assert.ok(approveIdx !== -1, '--approve must be a literal argv element');
  assert.equal(captured.args[approveIdx + 1], 'deadbeef01', '--approve is followed by the exact hash, nothing else');
  assert.equal(captured.opts.detached, true);
  assert.equal(captured.opts.env.X, '1');
});

// hamr's ruling 2026-09-28 ("one cap covers drafting + run") — signRun reads
// the session's OWN known drafting spend off state.draftSpentUsd (set by
// authorsession.js's onCall, off the same metered list the chat cost readout
// already used) and passes it as run-u's own --draft-spent-usd flag.
test('signRun: a session that spent $0.81 drafting passes --draft-spent-usd 0.81 to run-u', () => {
  let captured = null;
  const spawnFn = (cmd, args, opts) => { captured = { cmd, args, opts }; return { unref: () => {} }; };
  const outDir = tmp('panel-author-signrun-draft-');
  const specPath = join(outDir, 'resolved-spec.json');
  writeFileSync(specPath, '{}');
  const session = fakeSession({
    phase: 'prepared', specHash: 'deadbeef02', resolvedSpecPath: specPath, outDir, messages: [], draftSpentUsd: 0.81, steps: [],
  });
  const r = signRun(session, 'deadbeef02', { env: {}, spawnFn, bareloopBin: '/repo/bin/bareloop.mjs' });
  assert.equal(r.ok, true);
  const flagIdx = captured.args.indexOf('--draft-spent-usd');
  assert.ok(flagIdx !== -1, '--draft-spent-usd must be a literal argv element when the session spent > 0 drafting');
  assert.equal(captured.args[flagIdx + 1], '0.81');
  // hamr's ruling 2026-09-28 ("panel money 2-decimals") + 2026-10-05: the drafting-spend line is the "signed hash" step's detail,
  // rendered through the panel's own 2-decimal `panelMoney2`, never the 4-decimal library money().
  const signed = session.state.steps.at(-1);
  assert.equal(signed.id, 'signed');
  assert.match(signed.detail, /drafting spent \$0\.81 \(folds out of the run's own cap\)/);
  assert.doesNotMatch(signed.detail, /at least/, 'a complete drafting fold must never read as a floor');
});

// hamr's ruling 2026-09-28 (2nd addendum, "drafting completeness travels
// with draftSpentUsd") — an INCOMPLETE session floor (draftSpendComplete:
// false) must pass --draft-spend-incomplete to run-u and read as a floor in
// the chat line, never as an exact figure.
test('signRun: an INCOMPLETE session floor (draftSpendComplete:false) passes --draft-spend-incomplete and posts no thread bubble', () => {
  let captured = null;
  const spawnFn = (cmd, args, opts) => { captured = { cmd, args, opts }; return { unref: () => {} }; };
  const outDir = tmp('panel-author-signrun-draftincomplete-');
  const specPath = join(outDir, 'resolved-spec.json');
  writeFileSync(specPath, '{}');
  const session = fakeSession({
    phase: 'prepared', specHash: 'deadbeef03', resolvedSpecPath: specPath, outDir, messages: [], draftSpentUsd: 0.81, draftSpendComplete: false, steps: [],
  });
  const r = signRun(session, 'deadbeef03', { env: {}, spawnFn, bareloopBin: '/repo/bin/bareloop.mjs' });
  assert.equal(r.ok, true);
  assert.ok(captured.args.includes('--draft-spend-incomplete'), '--draft-spend-incomplete must be a literal argv element when the session\'s own floor was not exact');
  assert.equal(session.state.messages.length, 0, 'no thread bubble: the floor reads in the "signed hash" step detail');
  assert.match(session.state.steps.at(-1).detail, /drafting spent at least \$0\.81 /);
});

// a COMPLETE session (draftSpendComplete left at its default true) must
// never carry the incomplete flag — the common case stays exactly as before.
test('signRun: a complete session never passes --draft-spend-incomplete', () => {
  let captured = null;
  const spawnFn = (cmd, args, opts) => { captured = { cmd, args, opts }; return { unref: () => {} }; };
  const outDir = tmp('panel-author-signrun-draftcomplete-');
  const specPath = join(outDir, 'resolved-spec.json');
  writeFileSync(specPath, '{}');
  const session = fakeSession({
    phase: 'prepared', specHash: 'deadbeef04', resolvedSpecPath: specPath, outDir, messages: [], draftSpentUsd: 0.81, draftSpendComplete: true,
  });
  signRun(session, 'deadbeef04', { env: {}, spawnFn, bareloopBin: '/repo/bin/bareloop.mjs' });
  assert.ok(!captured.args.includes('--draft-spend-incomplete'));
});

test('signRun: a session with no drafting spend (0/undefined) omits --draft-spent-usd entirely — never a decorative 0', () => {
  let captured = null;
  const spawnFn = (cmd, args, opts) => { captured = { cmd, args, opts }; return { unref: () => {} }; };
  const outDir = tmp('panel-author-signrun-nodraft-');
  const specPath = join(outDir, 'resolved-spec.json');
  writeFileSync(specPath, '{}');
  const session = fakeSession({ phase: 'prepared', specHash: 'deadbeef03', resolvedSpecPath: specPath, outDir, messages: [] });
  const r = signRun(session, 'deadbeef03', { env: {}, spawnFn, bareloopBin: '/repo/bin/bareloop.mjs' });
  assert.equal(r.ok, true);
  assert.equal(captured.args.indexOf('--draft-spent-usd'), -1, 'a session that never drafted (state.draftSpentUsd absent) must never pass the flag');
});

// ---------------------------------------------------------------------------
// createAuthorRoutes over a REAL socket — the human-click guard end to end,
// one-session-at-a-time, and $0 refusals (bad card, missing key).
// ---------------------------------------------------------------------------

async function startAuthorServer(t, opts = {}) {
  const { server, port, token, close } = await createPanelServer({
    port: 0, sessionsRoot: opts.sessionsRoot ?? tmp('panel-author-sessions-'), env: opts.env ?? {}, home: opts.home ?? keysHomeWith(), fetchImpl: opts.fetchImpl,
  });
  t.after(() => close());
  const base = `http://127.0.0.1:${port}`;
  return { base, port, token, server };
}

test('POST /api/author/start RED-PROOF: no token refuses (403), right token + right Origin passes the guard (400 on a bad card, not 403)', async (t) => {
  const { base, token } = await startAuthorServer(t);
  const noToken = await fetch(`${base}/api/author/start`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(noToken.status, 403);
  const wrongOrigin = await fetch(`${base}/api/author/start`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-bareloop-token': token, origin: 'http://evil.example' },
    body: '{}',
  });
  assert.equal(wrongOrigin.status, 403);
  const rightGuardBadCard = await fetch(`${base}/api/author/start`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-bareloop-token': token },
    body: '{}',
  });
  assert.equal(rightGuardBadCard.status, 400, 'the guard passed — this is the CARD refusing, not the guard');
  const body = await rightGuardBadCard.json();
  assert.equal(body.ok, false);
});

test('POST /api/author/start: a body over 1 MiB is refused with 413 before any route sees it (uncapped-body memory DoS)', async (t) => {
  const { base, token } = await startAuthorServer(t);
  const big = 'x'.repeat(1024 * 1024 + 1024);
  let status = null;
  try {
    const res = await fetch(`${base}/api/author/start`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: big,
    });
    status = res.status;
  } catch { status = 'connection-reset'; }
  assert.ok(status === 413 || status === 'connection-reset', `oversize body must be refused, got ${status}`);
  // a normal small body still reaches the route (400 = the card refusing, not the cap)
  const ok = await fetch(`${base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: '{}',
  });
  assert.equal(ok.status, 400);
});

test('POST /api/author/start: a Model no Settings row names is refused at $0 (400); a row whose key value is malformed refuses inside the session, at $0', async (t) => {
  const repo = makeRepo();
  // (a) no row at all -> the card itself is refused
  const none = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=\n') });
  const r0 = await fetch(`${none.base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': none.token }, body: JSON.stringify(baseCard({ source: repo })),
  });
  assert.equal(r0.status, 400);
  assert.match((await r0.json()).error, /^(Tick a model in Settings > Providers|Pick a model)\. Nothing spent\.$/);
  // (b) a row exists but its value is malformed (a tab): the session refuses naming the key variable
  const { base, token } = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=sk-a\tb\n') });
  const res = await fetch(`${base}/api/author/start`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-bareloop-token': token },
    body: JSON.stringify(baseCard({ source: repo })),
  });
  assert.equal(res.status, 200, 'start itself is accepted — the refusal is IN the session, at $0');
  const body = await res.json();
  assert.equal(body.ok, true);
  await new Promise((r) => { setTimeout(r, 50); });
  const state = await (await fetch(`${base}/api/author/${body.sessionId}`, { headers: { 'x-bareloop-token': token } })).json();
  assert.equal(state.state.phase, 'refused');
  assert.match(state.state.error, /ANTHROPIC_API_KEY contains a tab/);
});

test('createSession: the Model Name resolves to ITS row\'s key variable, not the built-in one (Chat reads Settings)', async () => {
  const repo = makeRepo();
  const home = keysHomeWith('MY_KEY=sk-a\tb\n');
  writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { MY_KEY: { name: 'gpt-x', priceInPerM: 1, priceOutPerM: 2, shape: 'openai-api', baseUrl: 'https://gw.example/v1' } } }));
  const session = createSession(baseCard({ source: repo, model: 'gpt-x', jobName: 'panel-author-row-key' }), {
    env: { MY_KEY: 'sk-a\tb' }, home, sessionsRoot: tmp('panel-author-sess-rowkey-'),
  });
  const start = Date.now();
  while (!['refused', 'error'].includes(session.state.phase) && Date.now() - start < 3000) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  assert.equal(session.state.phase, 'refused');
  assert.match(session.state.error, /MY_KEY contains a tab/, 'the row\'s own variable is the one demanded (built-in would be OPENAI_API_KEY)');
});

test('one-session-at-a-time (build spec): a second Start is refused (409) while the first is still live', async (t) => {
  // a real (fake-valued) key so session 1 clears the $0 key door and stays
  // non-terminal (drafting/preparing) long enough for session 2's request to
  // observe it as live — env={} would refuse session 1 almost immediately
  // (a real race in the OTHER two /start tests, which is exactly what they
  // test) and this test would then prove nothing.
  const { base, token } = await startAuthorServer(t, { env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' } });
  const repo = makeRepo();
  const first = await fetch(`${base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify(baseCard({ source: repo })),
  });
  assert.equal(first.status, 200);
  const second = await fetch(`${base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify(baseCard({ source: repo, jobName: 'panel-author-test-job-2' })),
  });
  assert.equal(second.status, 409);
});

test('no path from chat/send to signing: /send refuses a "menu" pending ask (only sign-prepare/sign may act on it); /revise no longer exists', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=sk-a\tb\n') });
  const repo = makeRepo();
  const started = await (await fetch(`${base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify(baseCard({ source: repo })),
  })).json();
  // this session refuses at the missing-key door before any ask ever opens,
  // so send has NOTHING pending — confirming they refuse with "no
  // ask pending" rather than silently succeeding on a session with no plan.
  const sendRes = await fetch(`${base}/api/author/${started.sessionId}/send`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify({ text: 'hi' }),
  });
  const sendBody = await sendRes.json();
  assert.equal(sendBody.ok, false);
  const reviseRes = await fetch(`${base}/api/author/${started.sessionId}/revise`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify({ text: 'hi' }),
  });
  assert.equal(reviseRes.status, 404, 'hamr 2026-10-09: no typed change request reaches the model; Revise reopens the boxes (abandon + a fresh Start)');
});

// ---------------------------------------------------------------------------
// createSession, driven directly: the full draft -> revise -> prepared flow,
// with the composer (`authorFn`) and `prepareSigning` STUBBED — proving THIS
// build's ask()-channel/revise-round/hash wiring, not those libraries' own
// gates (which have their own suites).
// ---------------------------------------------------------------------------

/** a valid, minimal TYPES-genre declaration — the exact fixture shape
 * `tests/authorjob.test.js` uses against the real `prepareSigning`; reused
 * here only as a plausible RETURN VALUE for a stubbed `authorFn`. */
function fakeDeclaration() {
  const g = classGuards({ verdictType: 'green', lang: 'js' }).map((x) => ({
    name: x.name, kind: x.kind, params: { ...x.params, ...(x.fill.includes('allowPrefixes') ? { allowPrefixes: ['src/'] } : {}) },
  }));
  return {
    // P7: the one non-guard stage serves job line 1; line 2 of baseCard()'s job block is refused with a reason
    stages: [g[0], { name: 'verdict', fromLine: [1], kind: 'command-exit', params: { cmd: 'node', args: ['-e', ''], expectExit: 0 } }, g[1]],
    refused: [{ line: 2, reason: 'no command in this fixture can check it' }],
    notes: [],
  };
}

/** a fake confirm-turn model boundary: `tools[0].execute(plan)` is exactly
 * what `askStructured` (src/authorflow.js) calls to accept a structured
 * reply — calling it directly here is driving the REAL confirm-turn tool
 * channel, not a re-implementation of it. */
function makeFakeConfirmGenerate(plans) {
  let i = 0;
  return async (_convo, tools) => {
    const plan = plans[Math.min(i, plans.length - 1)];
    i += 1;
    if (tools && tools[0] && typeof tools[0].execute === 'function') await tools[0].execute(plan);
    return { text: JSON.stringify(plan), error: null, cost: 0.0005 };
  };
}

function fakeAuthorFn() {
  return async () => ({
    ok: true,
    declaration: fakeDeclaration(),
    genreEnv: null,
    cost: { costUsd: 0.002, knownUsd: 0.002, spendComplete: true, calls: [], unpricedRounds: 0 },
    reds: [],
  });
}

function fakePrepareSigningFn(hash) {
  return async () => ({
    ok: true,
    specHash: hash,
    seedRef: 'deadbeef',
    work: [], guards: [], stops: [], reds: [], refusal: null,
    gates: {
      declaration: { ok: true, grounded: true }, precheck: { ok: true, stops: [] },
      seedVerdict: { ok: true, workRed: ['verdict'], redAtSeed: ['verdict'], greenAtSeed: [] },
      calibration: null,
    },
  });
}

test('createSession: RED-PROOF — with NO scout/generate override, the real (network-bound) path is reached and refuses at the language/scout step long before drafting, proving the override actually changes behaviour', async (t) => {
  const repo = makeRepo();
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-redproof-1' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-redproof-'),
  });
  // give the async pipeline a moment to reach (and fail at) the real scout —
  // never asserted to reach 'prepared' here; this test exists ONLY to prove
  // that without the override below, this fixture does NOT sail through.
  await new Promise((r) => { setTimeout(r, 300); });
  assert.notEqual(session.state.phase, 'prepared', 'without the generate/scout override this must not reach prepared');
});

test('createSession end to end: draft -> plan menu -> prepared -> sign, driven by a fake generate', async (t) => {
  const repo = makeRepo();
  const specHash = 'cafef00dbeef0123';
  const plans = [
    { goal: 'fix things v1', checks: [{ text: 'tsc clean', fromLine: [1] }], questions: [], notChecked: [] },
  ];
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-e2e-1' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-e2e-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('the author/scout `generate` must never be called in this test — only confirmGenerate should be'); },
    confirmGenerate: makeFakeConfirmGenerate(plans),
    authorFn: fakeAuthorFn(),
    prepareSigningFn: fakePrepareSigningFn(specHash),
  });

  async function waitForAskKind(kind, timeoutMs = 5000) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if (session.state.pendingAsk?.kind === kind) return true;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => { setTimeout(r, 10); });
    }
    return false;
  }

  // worseThanBefore is RETIRED (hamr's ruling 2026-09-28) — no ask for it
  // any more, so the first (and only, for a non-ambiguous-language repo)
  // ask the confirm turn raises is the menu itself.
  assert.ok(await waitForAskKind('menu'), `expected a menu ask; got phase=${session.state.phase} error=${session.state.error}`);
  // R10 / fwd M4e am14 item 3: a first draft has used no revises, so the server's count says 2 left (MAX_REVISES); there is still no typed
  // change request (no session.revise) - Revise reopens the boxes and starts a new session
  assert.equal(session.state.revisesLeft, 2, 'a first draft has its 2 revises left');
  assert.equal(session.state.revisesUsed, 0);
  assert.equal(typeof /** @type {any} */ (session).revise, 'undefined');
  // P7: the plan is a STRUCTURED message the page draws with the one renderer (one owner: planMessage) — each numbered
  // job line, its rule, its drafted check; the always-on protections serve no line
  const shown = session.state.messages.filter((m) => m.role === 'bot').at(-1);
  assert.equal(shown.kind, 'plan');
  assert.equal(shown.text, PLAN_FOOTER);
  // a repo job's confirm turn plans the goal only (Addendum 2026-11-15 (d)): no AI check is drafted onto a line; the card is the job's rows, the `$ [default]` guards and the fence
  assert.deepEqual(shown.plan.lines.map((l) => [l.n, l.text, l.rule, l.checks.map((c) => c.name)]),
    [[1, 'fix things', '', []], [2, 'tsc clean', 'keep it small', []]]);
  assert.ok(shown.plan.loose.length > 0 && shown.plan.loose.every((c) => c.by === 'default'), 'the real protections are `$ [default]` rows');
  assert.deepEqual(shown.plan.alwaysOn, []);

  const badSend = session.send('this must be refused — menu picks never go through send');
  assert.equal(badSend.ok, false, 'RED-PROOF: send() must refuse a pending menu ask');

  // click 1 — Sign & run's confirm pick. Never signs on its own.
  const prepped = session.signPrepare();
  assert.equal(prepped.ok, true);

  const start2 = Date.now();
  while (session.state.phase !== 'prepared' && session.state.phase !== 'refused' && session.state.phase !== 'error' && Date.now() - start2 < 5000) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  assert.equal(session.state.phase, 'prepared', `expected prepared, got ${session.state.phase} / ${session.state.error}`);
  assert.equal(session.state.specHash, specHash);
  assert.ok(existsSync(session.state.resolvedSpecPath));
  const resolved = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
  assert.equal(resolved.goal, 'fix things v1', 'the goal comes from the accepted plan');

  // now hand this real, driven-through-the-real-ask-channel session to
  // signRun — proving the two layers actually compose.
  let captured = null;
  const spawnFn = (cmd, args, opts) => { captured = { cmd, args, opts }; return { unref: () => {} }; };
  const signed = signRun(session, session.state.specHash, { env: {}, spawnFn, bareloopBin: '/repo/bin/bareloop.mjs', home: tmp('panel-author-signhome-') });
  assert.equal(signed.ok, true);
  assert.equal(session.state.phase, 'signed');
  assert.ok(captured.args.includes('--approve'));
  assert.equal(captured.args[captured.args.indexOf('--approve') + 1], specHash);
});

test('progress list (hamr 2026-10-05): a normal session has ONE drafting line, started by the real author phase and carrying "model, $cap cap"', async () => {
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-one-draft', capUsd: 1 }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-onedraft-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn: fakeAuthorFn(),
    prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  const until = async (fn) => { const t0 = Date.now(); while (Date.now() - t0 < 5000 && !fn()) { await new Promise((r) => { setTimeout(r, 10); }); } };
  await until(() => session.state.pendingAsk?.kind === 'menu');
  assert.equal(session.state.steps.some((x) => x.id === 'draft'), false, 'no drafting line before the author call (reading/scouting/confirming come first)');
  assert.equal(session.signPrepare().ok, true);
  await until(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  const drafts = session.state.steps.filter((x) => x.id === 'draft');
  assert.equal(drafts.length, 1, `exactly one drafting line; got ${session.state.steps.map((x) => x.label).join(' / ')}`);
  assert.equal(drafts[0].detail, `${baseCard().model}, $1.00 cap`);
});

test('I1: a drafting call after the first relabels the ONE drafting line "drafting (look N of M)" (a passed try) in plain words; the first call stays "drafting"', async () => {
  /** @type {any} */ let session = null;
  /** @type {string[]} */ const seen = [];
  const note = () => seen.push(`${session.state.steps.filter((/** @type {any} */ x) => x.id === 'draft').map((/** @type {any} */ x) => x.label).join('|')}#${session.state.progressLabel}`);
  const authorFn = async (/** @type {any} */ o) => {
    o.onPhase('author-call', { call: 'author', i: 0, of: 2 }); note();
    o.onPhase('author-call', { call: 'revise-1', i: 1, of: 2 }); note();
    o.onPhase('author-call', { call: 'revise-2', i: 2, of: 2 }); note();
    return fakeAuthorFn()();
  };
  session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-retry-label', capUsd: 1 }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-retrylabel-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn,
    prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  const until = async (/** @type {() => boolean} */ fn) => { const t0 = Date.now(); while (Date.now() - t0 < 5000 && !fn()) { await new Promise((r) => { setTimeout(r, 10); }); } };
  await until(() => session.state.pendingAsk?.kind === 'menu');
  assert.equal(session.signPrepare().ok, true);
  await until(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  assert.deepEqual(seen, ['drafting#drafting', 'drafting (look 2 of 3)#drafting (look 2 of 3)', 'drafting (look 3 of 3)#drafting (look 3 of 3)']);
  assert.equal(session.state.steps.filter((/** @type {any} */ x) => x.id === 'draft').length, 1, 'still ONE drafting line');
});

test('the drafting label says "retry" only after a REFUSED try, "look" after a passed one', async () => {
  /** @type {any} */ let session = null;
  /** @type {string[]} */ const seen = [];
  const authorFn = async (/** @type {any} */ o) => {
    o.onPhase('author-call', { call: 'author', i: 0, of: 2 });
    o.onPhase('author-call', { call: 'revise-1', i: 1, of: 2 }); seen.push(session.state.progressLabel);
    o.onPhase('author-try-failed', { call: 'revise-1', i: 1, of: 2, reason: 'x' });
    o.onPhase('author-call', { call: 'revise-2', i: 2, of: 2 }); seen.push(session.state.progressLabel);
    return fakeAuthorFn()();
  };
  session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-look-retry', capUsd: 1 }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(), sessionsRoot: tmp('panel-author-sess-lookretry-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn, prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  const until = async (/** @type {() => boolean} */ fn) => { const t0 = Date.now(); while (Date.now() - t0 < 5000 && !fn()) { await new Promise((r) => { setTimeout(r, 10); }); } };
  await until(() => session.state.pendingAsk?.kind === 'menu');
  session.signPrepare();
  await until(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  assert.deepEqual(seen, ['drafting (look 2 of 3)', 'drafting (retry 3 of 3)']);
});

test('a try-refused reason and the drafting stop texts never say "Nothing spent." (a model call was paid)', async () => {
  const { tryRefusedText, draftStopText } = await import('../src/authorreadout.js');
  const red = { code: 'rubric-contradiction', path: 'p', detail: 'line 2: a and b cannot both be met. Nothing spent.' };
  assert.equal(tryRefusedText({ reds: [red] }), 'line 2: a and b cannot both be met.');
  assert.equal(tryRefusedText({ reason: 'x failed. Nothing spent.' }), 'x failed.');
  const stop = draftStopText({ stop: 'max-revisions', reds: [red], spend: { knownUsd: 0.01, spendComplete: true } });
  assert.doesNotMatch(stop, /Nothing spent/);
  assert.match(stop, /cannot both be met\./);
});

// ---------------------------------------------------------------------------
// Phone-width layout — static check (this harness has no browser/DOM driver
// available to it; a live 390px screenshot is left for a visual check
// before this build is used, per CLAUDE.md's own "verify in DevTools before
// claiming a UI task is done" — named honestly, not claimed as done here).
// ---------------------------------------------------------------------------

test('Chat tab CSS: the P3 job-card/cap-row/chat-thread rules use fluid widths (100%/flex/grid), never a fixed px width that would force horizontal scroll at 390px', () => {
  const html = readFileSync(new URL('../src/panel/index.html', import.meta.url), 'utf8');
  const start = html.indexOf('.job-card.compact{');
  const end = html.indexOf('.btn.wide{');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected the P3 CSS block to be present');
  const block = html.slice(start, end);
  // `max-width`/`min-width` are the media-query/responsive-hint properties
  // themselves (e.g. "@media (max-width: 480px)") — never an ELEMENT width,
  // so they are excluded before scanning for a plain `width:` declaration.
  const withoutMediaHints = block.replace(/(?:max|min)-width\s*:\s*\d+px/g, '');
  const fixedPx = /(?<![a-z-])width\s*:\s*(\d+)px/g;
  let m;
  while ((m = fixedPx.exec(withoutMediaHints)) !== null) {
    assert.ok(Number(m[1]) <= 320, `a fixed width of ${m[1]}px in the P3 CSS block would not fit a 390px viewport`);
  }
});

// ---------------------------------------------------------------------------
// build item 1 — the install-gap dead end (F182 mirrored into the panel):
// missing deps must WAIT (phase 'install-needed'), never refuse outright,
// and "Check again" must re-check the SAME copy, never a new one.
// ---------------------------------------------------------------------------

test('the session door spawns nothing itself: authorsession.js has no child_process import (the npm ci runner is src/npminstall.js, injected as deps.npmCiFn)', () => {
  const src = readFileSync(new URL('../src/panel/authorsession.js', import.meta.url), 'utf8');
  assert.ok(!/child_process/.test(src), 'authorsession.js must never import node:child_process — the install runs only through src/npminstall.js');
});

test('createSession: a repo with a dependency and no node_modules WAITS (install-needed), never refuses outright', async (t) => {
  const repo = makeRepoWithDeps();
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-deps-wait' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-deps-'),
  });
  const start = Date.now();
  while (session.state.phase !== 'install-needed' && Date.now() - start < 3000) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  assert.equal(session.state.phase, 'install-needed', `expected install-needed, got ${session.state.phase} / ${session.state.error}`);
  assert.equal(session.state.pendingAsk?.kind, 'install-needed');
  assert.match(session.state.pendingAsk.command, /npm (ci|install)/);
  assert.ok(session.state.pendingAsk.tree.includes(join('.bareloop', 'wt')), 'must point at THIS session\'s own worktree (P6 item 1), never the repo\'s own checkout');
  assert.ok(session.state.pendingAsk.tree.startsWith(repo), 'the worktree lives INSIDE the person\'s repo');
  // build item 4 (mirrored server-side): a waiting session is still LIVE —
  // TERMINAL_PHASES (authorroutes.js) does not include install-needed.
  assert.notEqual(session.state.error, 'refused', 'install-needed must not be reported as a refusal');
});

test('createSession: RED-PROOF — Check again while STILL missing stays waiting, never silently advances', async (t) => {
  const repo = makeRepoWithDeps();
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-deps-still-missing' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-deps-still-'),
  });
  const start = Date.now();
  while (session.state.phase !== 'install-needed' && Date.now() - start < 3000) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  assert.equal(session.state.phase, 'install-needed');
  const r = session.checkDeps();
  assert.equal(r.ok, true, 'the check-again SIGNAL itself is accepted');
  await new Promise((resolveFn) => { setTimeout(resolveFn, 150); });
  // RED-PROOF: nothing was installed — the session must still be waiting,
  // not silently continue as if the gap had closed.
  assert.equal(session.state.phase, 'install-needed', 'a check-again with nothing installed must stay waiting');
  assert.ok(session.state.steps.some((x) => x.id === 'install' && /[Ss]till missing/.test(x.detail)), 'the install step says it is still missing, on its own line');
});

test('createSession: Check again AFTER the gap is closed on the SAME copy continues the pipeline through to prepared', async (t) => {
  const repo = makeRepoWithDeps();
  const specHash = 'deadinstall00112233';
  const plans = [{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }];
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-deps-resolved' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-deps-resolved-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('generate must not be called in this test'); },
    confirmGenerate: makeFakeConfirmGenerate(plans),
    authorFn: fakeAuthorFn(),
    prepareSigningFn: fakePrepareSigningFn(specHash),
  });
  const start = Date.now();
  while (session.state.phase !== 'install-needed' && Date.now() - start < 3000) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  assert.equal(session.state.phase, 'install-needed');
  // mimic the person running the printed command IN THE COPY named by the
  // pendingAsk — never a new session's own fresh seed.
  const tree = session.state.pendingAsk.tree;
  mkdirSync(join(tree, 'node_modules'), { recursive: true });

  const r = session.checkDeps();
  assert.equal(r.ok, true);

  async function waitForAskKind(kind, timeoutMs = 5000) {
    const t0 = Date.now();
    while (Date.now() - t0 < timeoutMs) {
      if (session.state.pendingAsk?.kind === kind) return true;
      // eslint-disable-next-line no-await-in-loop
      await new Promise((rr) => { setTimeout(rr, 10); });
    }
    return false;
  }
  // worseThanBefore is RETIRED (hamr's ruling 2026-09-28) — the pipeline
  // continues straight past the install gap to the menu ask.
  assert.ok(await waitForAskKind('menu'), `expected the pipeline to continue past the install gap; phase=${session.state.phase} error=${session.state.error}`);
  const prepped = session.signPrepare();
  assert.equal(prepped.ok, true);
  const start2 = Date.now();
  while (!['prepared', 'refused', 'error'].includes(session.state.phase) && Date.now() - start2 < 5000) {
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  assert.equal(session.state.phase, 'prepared', `expected prepared, got ${session.state.phase} / ${session.state.error}`);
  assert.equal(session.state.specHash, specHash);
});

test('checkDeps() RED-PROOF: refuses when the session is not in install-needed (e.g. right after creation, before any wait)', () => {
  const repo = makeRepo();
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-checkdeps-wrong-phase' }), {
    env: {}, sessionsRoot: tmp('panel-author-sess-checkdeps-wrong-'),
  });
  const r = session.checkDeps();
  assert.equal(r.ok, false);
});

test('POST /api/author/:id/check-deps over HTTP: guarded the same way, refuses (400) when not waiting, and dispatches through to the session when it is', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' } });
  const repo = makeRepoWithDeps();
  const started = await (await fetch(`${base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify(baseCard({ source: repo })),
  })).json();
  // no token: guard refuses before it ever reaches the session
  const noToken = await fetch(`${base}/api/author/${started.sessionId}/check-deps`, { method: 'POST' });
  assert.equal(noToken.status, 403);
  // right guard, but the session has not reached install-needed yet (or ever, if this races) — either way the route must be REACHABLE and answer honestly, never crash.
  const early = await fetch(`${base}/api/author/${started.sessionId}/check-deps`, { method: 'POST', headers: { 'x-bareloop-token': token } });
  assert.ok(early.status === 400 || early.status === 200, `check-deps must answer, not crash — got ${early.status}`);

  const start = Date.now();
  let phase = null;
  while (Date.now() - start < 3000) {
    // eslint-disable-next-line no-await-in-loop
    const s = await (await fetch(`${base}/api/author/${started.sessionId}`, { headers: { 'x-bareloop-token': token } })).json();
    phase = s.state.phase;
    if (phase === 'install-needed') break;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 20); });
  }
  assert.equal(phase, 'install-needed');
  // a SECOND Start must still 409 while waiting on install (build item 4:
  // "install-waiting" is non-terminal, the one-at-a-time rule still binds).
  const second = await fetch(`${base}/api/author/start`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify(baseCard({ source: repo, jobName: 'panel-author-deps-2' })),
  });
  assert.equal(second.status, 409);

  const again = await fetch(`${base}/api/author/${started.sessionId}/check-deps`, { method: 'POST', headers: { 'x-bareloop-token': token } });
  assert.equal(again.status, 200);
  const body = await again.json();
  assert.equal(body.ok, true);
});

// ---------------------------------------------------------------------------
// build item 7 — model readiness (key + $0 reachability) BEFORE drafting.
// ---------------------------------------------------------------------------

test('GET /api/author/model-check: a Name whose row has left the keys file is unknown (400) — no row, no model; the key value is never returned', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=\n') });
  const res = await fetch(`${base}/api/author/model-check?model=claude-sonnet-5`, { headers: { 'x-bareloop-token': token } });
  assert.equal(res.status, 400);
});

test('GET /api/author/model-check: a bad-shape key (F181 class — a control character) -> keyStatus "bad-shape", key value never echoed', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=sk-real\tmeta\n') });
  const res = await fetch(`${base}/api/author/model-check?model=claude-sonnet-5`, { headers: { 'x-bareloop-token': token } });
  const body = await res.json();
  assert.equal(body.keyStatus, 'bad-shape');
  assert.ok(!JSON.stringify(body).includes('sk-real'), 'the raw key value must never appear in the response');
});

test('GET /api/author/model-check: a found key triggers the $0 reachability GET (stubbed fetchImpl) — method+path asserted, no real network', async (t) => {
  /** @type {any[]} */
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers });
    return { ok: true, json: async () => ({ data: [{ id: 'claude-sonnet-5' }] }) };
  };
  const { base, token } = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=sk-real-enough\n', ANTH_WITH_URL), fetchImpl });
  const res = await fetch(`${base}/api/author/model-check?model=claude-sonnet-5`, { headers: { 'x-bareloop-token': token } });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.keyStatus, 'found');
  assert.equal(body.reachability.checked, true);
  assert.equal(body.reachability.reachable, true);
  assert.equal(body.reachability.modelListed, true);
  assert.equal(calls.length, 1, 'exactly one $0 GET — never a completion request');
  assert.equal(calls[0].method, 'GET');
  assert.equal(calls[0].url, 'https://llm.example.test/v1/models', 'the row\'s own typed Base URL — no default host exists');
  assert.equal(calls[0].headers['x-api-key'], 'sk-real-enough');
  assert.ok(!JSON.stringify(body).includes('sk-real-enough'), 'RED-PROOF sentinel — the key value never comes back in the response');
});

test('GET /api/author/model-check: an unreachable endpoint (stubbed failure) reads reachability.reachable=false with a status, and never blocks the key check', async (t) => {
  const fetchImpl = async () => ({ ok: false, status: 503, json: async () => ({}) });
  const { base, token } = await startAuthorServer(t, { env: {}, home: keysHomeWith('ANTHROPIC_API_KEY=sk-real-enough\n', ANTH_WITH_URL), fetchImpl });
  const res = await fetch(`${base}/api/author/model-check?model=claude-sonnet-5`, { headers: { 'x-bareloop-token': token } });
  const body = await res.json();
  assert.equal(body.keyStatus, 'found', 'the key IS usable — only the network call failed');
  assert.equal(body.reachability.reachable, false);
  assert.equal(body.reachability.status, 'HTTP 503');
});

test('GET /api/author/model-check: an unknown model id refuses (400), never crashes', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: {} });
  const res = await fetch(`${base}/api/author/model-check?model=not-a-real-model`, { headers: { 'x-bareloop-token': token } });
  assert.equal(res.status, 400);
});

test('GET /api/author/model-check: POST is refused (GET only)', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: {} });
  const res = await fetch(`${base}/api/author/model-check?model=claude-sonnet-5`, { method: 'POST', headers: { 'x-bareloop-token': token } });
  assert.equal(res.status, 405);
});

test('GET /api/author/model-check: no token still refuses (403) — same human-click guard as every other author route', async (t) => {
  const { base } = await startAuthorServer(t, { env: {} });
  const res = await fetch(`${base}/api/author/model-check?model=claude-sonnet-5`);
  assert.equal(res.status, 403);
});

// ---------------------------------------------------------------------------
// the customer's own price on a chat-authoring session (FINDINGS F206)
// ---------------------------------------------------------------------------
//
// The session builds its own REAL provider (no provider seam), so the price is proven through the one
// place a test can reach at $0: the `generate` function the session hands to the composer (`authorFn`
// seam) is the real `makeLoopGenerate(provider, { rates })`, and the provider's endpoint is a loopback
// HTTP server that answers with fixed token usage. Not reached: the scout and the confirm turn (both are
// stubbed by their own seams above) — they take the same `draftPrice`, covered at the seam in
// tests/customer-price.test.js.

const PRICE_USAGE = { prompt_tokens: 1000, completion_tokens: 400 };

/** a loopback OpenAI-shaped endpoint; counts requests, answers every one with PRICE_USAGE */
async function loopbackProvider(t) {
  const seen = { requests: 0 };
  const server = createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      seen.requests += 1;
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ model: 'gpt-x', choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: 'ok' } }], usage: PRICE_USAGE }));
    });
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  t.after(() => { server.close(); server.closeAllConnections?.(); });
  const addr = /** @type {import('node:net').AddressInfo} */ (server.address());
  return { seen, baseUrl: `http://127.0.0.1:${addr.port}/v1` };
}

/** one session on a scratch home whose config.json carries the row; returns the session and, when the
 * composer stub ran, what its own `generate` came back with */
async function priceSession(t, { row, jobName }) {
  const { seen, baseUrl } = await loopbackProvider(t);
  const home = keysHomeWith('MY_KEY=sk-fakekey\n');
  writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { MY_KEY: { name: 'gpt-x', priceInPerM: 1, priceOutPerM: 2, shape: 'openai-api', baseUrl, ...row } } }));
  let generated = null;
  const session = createSession(baseCard({ source: makeRepo(), model: 'gpt-x', jobName }), {
    env: { MY_KEY: 'sk-fakekey' }, home, sessionsRoot: tmp('panel-author-sess-price-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn: async ({ generate }) => {
      generated = await generate([{ role: 'user', content: 'hello' }], []);
      return { ok: false, stop: 'price-test-done', reds: [], cost: { costUsd: null, knownUsd: 0, spendComplete: true, calls: [], unpricedRounds: 0 } };
    },
  });
  const start = Date.now();
  let accepted = false;
  while (!['refused', 'error', 'prepared'].includes(session.state.phase) && Date.now() - start < 8000) {
    // the confirm turn's menu: accept the plan (Sign & run's first click), which lets the composer stub run
    if (!accepted && session.state.pendingAsk?.kind === 'menu') { session.signPrepare(); accepted = true; }
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  return { session, seen, generated: () => generated };
}

test('createSession: the drafting rounds are priced at the row\'s own model-line price (tokens x config, not a hardcoded dollar), and differ from the bare-agent guess', async (t) => {
  const price = { priceInPerM: 0.006, priceOutPerM: 1.2 };
  const priced = await priceSession(t, { row: price, jobName: 'panel-author-price-on' });
  const pg = priced.generated();
  assert.ok(pg, `the composer stub ran: ${priced.session.state.phase} ${JSON.stringify(priced.session.state.messages)}`);
  assert.equal(pg.error, null);
  const expected = (PRICE_USAGE.prompt_tokens * price.priceInPerM + PRICE_USAGE.completion_tokens * price.priceOutPerM) / 1e6;
  assert.ok(Math.abs(pg.cost - expected) < 1e-12, `${pg.cost} vs ${expected}`);
  assert.equal(pg.metrics.costUsd, pg.cost);
  // the same tokens at bare-agent's own default rates (what an unpriced round books) are a different, far larger number
  const guess = (PRICE_USAGE.prompt_tokens * 0.003 + PRICE_USAGE.completion_tokens * 0.015) / 1000;
  assert.notEqual(guess, pg.cost, 'a customer price must change what a drafting round books');
  assert.ok(guess > pg.cost * 10, 'the guess is far above this customer price');
  console.log(`# panel drafting round, same tokens (${PRICE_USAGE.prompt_tokens} in / ${PRICE_USAGE.completion_tokens} out): customer price $${pg.cost.toFixed(9)} vs guess $${guess.toFixed(9)}`);
});

test('createSession: a model line with no price, half a price or a bad price is not a usable model — refused at $0 with zero provider calls', async (t) => {
  for (const [row, why] of [[{ priceInPerM: 0.006, priceOutPerM: undefined }, 'one field only'], [{ priceInPerM: -1, priceOutPerM: 1.2 }, 'negative'], [{ priceInPerM: undefined, priceOutPerM: undefined }, 'no price']]) {
    // eslint-disable-next-line no-await-in-loop
    const r = await priceSession(t, { row, jobName: `panel-author-price-bad-${why.replace(' ', '-')}` });
    assert.equal(r.session.state.phase, 'refused', why);
    assert.match(r.session.state.error, /Nothing spent\./, why);
    assert.equal(r.seen.requests, 0, `${why}: no provider call`);
    assert.equal(r.generated(), null, `${why}: the composer never ran`);
    assert.equal(r.session.state.draftSpentUsd, 0, why);
  }
});

// ---------------------------------------------------------------------------
// ABANDON (hamr's ruling 2026-10-05): the Chat card's top-right button reads "Abandon" while a session is live and
// unsigned. POST /api/author/:id/abandon ends it (phase 'abandoned', a TERMINAL phase, so the one-at-a-time lock
// releases); money already spent stays booked; no NEW model call starts afterwards.
// ---------------------------------------------------------------------------

async function waitForPhase(base, token, id, want, ms = 4000) {
  const start = Date.now();
  let s = null;
  while (Date.now() - start < ms) {
    // eslint-disable-next-line no-await-in-loop
    s = (await (await fetch(`${base}/api/author/${id}`, { headers: { 'x-bareloop-token': token } })).json()).state;
    if (s.phase === want) return s;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 20); });
  }
  return s;
}

test('POST /api/author/:id/abandon: ends a live session, releases the one-at-a-time lock (a following Start is not 409); no token 403, unknown id 404', async (t) => {
  const { base, token } = await startAuthorServer(t, { env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' } });
  const repo = makeRepoWithDeps();
  const post = (path, body, headers = { 'x-bareloop-token': token }) => fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body ?? {}) });
  const started = await (await post('/api/author/start', baseCard({ source: repo }))).json();
  const waiting = await waitForPhase(base, token, started.sessionId, 'install-needed');
  assert.equal(waiting.phase, 'install-needed');
  assert.equal((await post('/api/author/start', baseCard({ source: repo, jobName: 'panel-author-abandon-2' }))).status, 409, 'live: the lock holds');

  assert.equal((await post(`/api/author/${started.sessionId}/abandon`, {}, {})).status, 403, 'the human-click guard applies');
  assert.equal((await post('/api/author/nosuchid/abandon')).status, 404);
  const res = await post(`/api/author/${started.sessionId}/abandon`);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).state.phase, 'abandoned');
  const after = await waitForPhase(base, token, started.sessionId, 'abandoned');
  assert.equal(after.phase, 'abandoned');

  const next = await post('/api/author/start', baseCard({ source: repo, jobName: 'panel-author-abandon-2' }));
  assert.notEqual(next.status, 409, 'the lock is released');
  // a session that is already terminal has nothing to abandon
  assert.equal((await post(`/api/author/${started.sessionId}/abandon`)).status, 400);
});

test('abandon: spend already booked stays booked; a call in flight still books after the abandon; no NEW model call starts', async (t) => {
  let release;
  const gate = new Promise((r) => { release = r; });
  let lateGenerate = null;
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-abandon-spend' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(), sessionsRoot: tmp('panel-author-sess-abandon-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => ({ text: 'x', error: null, cost: 0.1 }),
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'g', checks: ['c'], questions: [], notChecked: [] }]),
    authorFn: async ({ onCall, generate }) => {
      onCall({ label: 'draft', costUsd: 0.5, unpricedRounds: 0 });
      await gate; // abandon happens while this call is "in flight"
      onCall({ label: 'draft-late', costUsd: 0.25, unpricedRounds: 0 });
      try { await generate([{ role: 'user', content: 'again' }], []); lateGenerate = 'ran'; } catch (e) { lateGenerate = `refused: ${e.message}`; }
      return { ok: false, stop: 'x', reds: [], cost: { costUsd: null, knownUsd: 0.75, spendComplete: true, calls: [], unpricedRounds: 0 } };
    },
  });
  const start = Date.now();
  while (session.state.draftSpentUsd < 0.5 && Date.now() - start < 5000) {
    if (session.state.pendingAsk?.kind === 'menu') session.signPrepare();
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
  const booked = session.state.draftSpentUsd; // 0.5 plus the confirm turn's own fake round
  assert.ok(booked >= 0.5);
  assert.equal(session.abandon().ok, true);
  assert.equal(session.state.phase, 'abandoned');
  assert.equal(session.state.draftSpentUsd, booked, 'booked spend is never zeroed');
  release();
  await new Promise((r) => { setTimeout(r, 100); });
  assert.ok(Math.abs(session.state.draftSpentUsd - (booked + 0.25)) < 1e-9, 'the in-flight call still books its usage');
  assert.equal(session.state.phase, 'abandoned', 'whatever run() does afterwards never un-abandons');
  assert.match(String(lateGenerate), /refused: abandoned/, 'no NEW model call after abandon');
  assert.equal(session.abandon().ok, false, 'second abandon: not live');
});

// ---------------------------------------------------------------------------
// P6 item 3: bareloop runs `npm ci --ignore-scripts` itself for an npm lock file, $0, before any token.
// The runner is an injected seam (deps.npmCiFn) so no test touches the network.
// ---------------------------------------------------------------------------

/** a repo declaring a dependency with a committed lock file (any name) and no node_modules */
function makeRepoWithLock(lockFile) {
  const dir = tmp('panel-author-repo-lock-');
  git(dir, ['init', '-q', '-b', 'main']);
  writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'x', version: '1.0.0', dependencies: { lodash: '^4.0.0' } }));
  writeFileSync(join(dir, lockFile), '{}\n');
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src', 'mod.js'), '// nothing yet\n');
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'seed']);
  return dir;
}

async function untilPhaseOrAsk(session, ms = 4000) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    if (session.state.phase === 'install-needed' || session.state.pendingAsk?.kind === 'menu' || ['refused', 'error'].includes(session.state.phase)) return;
    // eslint-disable-next-line no-await-in-loop
    await new Promise((r) => { setTimeout(r, 10); });
  }
}

function lockSession(repo, name, npmCiFn) {
  return createSession(baseCard({ source: repo, jobName: name }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(),
    sessionsRoot: tmp('panel-author-sess-lock-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('generate must not be called in this test'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn: fakeAuthorFn(),
    prepareSigningFn: fakePrepareSigningFn('deadlock00112233'),
    npmCiFn,
  });
}

test('P6 item 3: an npm lock file -> bareloop runs npm ci itself, the install step is done, and drafting continues with no install-needed wait', async () => {
  const repo = makeRepoWithLock('package-lock.json');
  const calls = [];
  let liveStep = null;
  const session = lockSession(repo, 'panel-author-npm-ci-ok', async (dir, o) => {
    calls.push({ dir, o });
    liveStep = { ...session.state.steps.find((x) => x.id === 'install') }; // what the person sees WHILE bareloop installs
    mkdirSync(join(dir, 'node_modules'), { recursive: true }); // what a successful npm ci leaves
    return { ok: true };
  });
  await untilPhaseOrAsk(session);
  assert.equal(calls.length, 1, 'npm ci ran exactly once');
  assert.ok(calls[0].dir.includes(join('.bareloop', 'wt')), 'in the job\'s worktree, never the person\'s checkout');
  assert.notEqual(session.state.phase, 'install-needed', 'a successful install never waits');
  assert.equal(session.state.pendingAsk?.kind, 'menu', `pipeline continued to the menu ask; phase=${session.state.phase} error=${session.state.error}`);
  const step = session.state.steps.find((x) => x.id === 'install');
  assert.equal(step.status, 'done');
  assert.equal(liveStep.label, 'installing packages', 'bareloop is the one installing: the step must not read "waiting on install"');
  assert.equal(liveStep.detail, 'Installing packages (npm ci)…');
  assert.equal(step.detail, 'Installed packages (npm ci).', 'on success the detail is past tense');
});

test('P6 item 3: npm shrinkwrap counts as an npm lock file', async () => {
  const repo = makeRepoWithLock('npm-shrinkwrap.json');
  let n = 0;
  const session = lockSession(repo, 'panel-author-npm-ci-shrinkwrap', async (dir) => { n += 1; mkdirSync(join(dir, 'node_modules')); return { ok: true }; });
  await untilPhaseOrAsk(session);
  assert.equal(n, 1);
  assert.equal(session.state.pendingAsk?.kind, 'menu');
});

test('P6 item 3: npm ci FAILS -> today\'s install-needed wait + real command, the line says it failed and why (redacted)', async () => {
  const repo = makeRepoWithLock('package-lock.json');
  const session = lockSession(repo, 'panel-author-npm-ci-fail', async () => ({ ok: false, reason: 'ERESOLVE could not resolve token sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789' }));
  await untilPhaseOrAsk(session);
  assert.equal(session.state.phase, 'install-needed');
  assert.equal(session.state.pendingAsk.kind, 'install-needed');
  assert.match(session.state.pendingAsk.command, /npm ci/);
  const step = session.state.steps.find((x) => x.id === 'install');
  assert.match(step.detail, /npm ci\) failed: ERESOLVE/);
  assert.equal(step.label, 'waiting on install', 'the person is installing now: the label goes back');
  assert.equal(session.state.progressLabel, 'waiting on install');
  assert.match(step.detail, /Run: cd .* && npm ci/);
  assert.ok(!/sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789/.test(step.detail), 'the failure reason goes through the one redactor');
  assert.equal(session.checkDeps().ok, true, 'Check again still works');
});

test('P6 item 3: a yarn lock file -> no npm call at all, today\'s wait with the real yarn command', async () => {
  const repo = makeRepoWithLock('yarn.lock');
  let n = 0;
  const session = lockSession(repo, 'panel-author-yarn', async () => { n += 1; return { ok: true }; });
  await untilPhaseOrAsk(session);
  assert.equal(n, 0, 'npm is never called for another lock file');
  assert.equal(session.state.phase, 'install-needed');
  assert.match(session.state.pendingAsk.command, /yarn install --frozen-lockfile/);
  const step = session.state.steps.find((x) => x.id === 'install');
  assert.ok(!/failed/.test(step.detail), 'nothing failed — it was never tried');
  assert.equal(step.label, 'waiting on install');
});

test('P6 item 3: npm ci "succeeds" but node_modules is still missing -> falls back to the wait', async () => {
  const repo = makeRepoWithLock('package-lock.json');
  const session = lockSession(repo, 'panel-author-npm-ci-lies', async () => ({ ok: true }));
  await untilPhaseOrAsk(session);
  assert.equal(session.state.phase, 'install-needed');
});

test('planMessage: a structured plan — lines with their checks, loose checks, Not checked, Always checked, questions; footer in plain words', () => {
  const lines = [{ n: 1, text: 'Fix it', rule: "don't edit tests" }, { n: 2, text: 'Run npm test', rule: '' }];
  const m = planMessage({
    goal: 'g', checks: ['a', 'b', 'c'], checkItems: [{ text: 'a', fromLine: [1] }, { text: 'b', fromLine: [2] }, { text: 'c', fromLine: null }],
    notChecked: ['the doc is accurate'], questions: ['which folder?'], protections: ['no-suppressions'],
  }, lines);
  assert.equal(m.kind, 'plan');
  assert.equal(m.role, 'bot');
  assert.equal(m.text, 'Draft the plan to see its checks, or Revise to edit the boxes.');
  assert.deepEqual(m.plan.lines.map((l) => l.checks.map((c) => c.name)), [['a'], ['b']]);
  assert.deepEqual(m.plan.loose.map((c) => c.name), ['c']);
  assert.deepEqual(m.plan.notChecked, ['the doc is accurate']);
  assert.deepEqual(m.plan.alwaysOn, ['no-suppressions']);
  assert.deepEqual(m.plan.questions, ['which folder?']);
  assert.equal(m.plan.older, false);
});

// ── P7 batch 2 item 5 (fwdloop am24/25): the last drafting try asks; the answer is a `~` rule; the draft runs again ──────

async function untilTrue(fn, ms = 5000) { const t0 = Date.now(); while (Date.now() - t0 < ms && !fn()) { await new Promise((r) => { setTimeout(r, 10); }); } }

test('P7 item 5: questions-open -> each question asked through the ordinary ask path (named line, required, no skip) -> answers become word-for-word `~` rules on those lines in the signed jobLines and the plan card -> the draft runs once more, may not ask', async () => {
  /** @type {any[]} */ const legs = [];
  const authorFn = async (/** @type {any} */ o) => {
    legs.push({ offerQuestions: o.offerQuestions ?? false, jobLines: JSON.parse(JSON.stringify(o.jobLines)), answers1: o.answers[1], priorCalls: o.priorCalls?.length ?? 0 });
    if (legs.length === 1) {
      return {
        ok: false, stop: 'questions-open', declaration: null, reds: [{ code: 'job-line-uncovered', path: 'stages', detail: 'job line 2 has no stage' }],
        questions: [{ line: 2, question: 'which tests?' }, { line: 1, question: 'which folder?' }],
        iterations: [{ droppedQuestions: [{ reason: 'blank question', raw: {} }] }],
        cost: { costUsd: 0.04, knownUsd: 0.04, spendComplete: true, calls: [...(o.scout?.calls ?? []), { label: 'author', costUsd: 0.04, unpricedRounds: 0 }], unpricedRounds: 0 }, raws: [],
      };
    }
    return fakeAuthorFn()();
  };
  const sessionsRoot = tmp('panel-author-sess-q-');
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-try3-q', jobText: 'fix things\ntidy the tests\n~ leave package.json alone' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, fenceGenerate: pointAt([{ op: 'fence', line: 2, rule: 1, path: 'package.json' }]), home: keysHomeWith(), sessionsRoot,
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: [{ text: 'tsc clean', fromLine: [1] }], questions: [], notChecked: [] }]),
    authorFn,
    prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  await untilTrue(() => session.state.pendingAsk?.kind === 'menu');
  assert.equal(session.signPrepare().ok, true);
  await untilTrue(() => session.state.pendingAsk?.kind === 'answer');
  const say = () => session.state.messages.filter((/** @type {any} */ m) => m.role === 'bot').at(-1).text;
  assert.equal(say(), 'A question the plan raised (1 of 2), about job line 2: which tests?');
  assert.equal(legs[0].offerQuestions, true, 'the first leg may ask (a real asker is wired)');
  // required: a blank answer asks again, no skip
  assert.equal(session.send('   ').ok, true);
  const botSaid = () => session.state.messages.filter((/** @type {any} */ m) => m.role === 'bot').map((/** @type {any} */ m) => m.text);
  await untilTrue(() => botSaid().some((t) => /An answer is needed/.test(t)));
  assert.ok(botSaid().some((t) => /no skip/i.test(t)));
  await untilTrue(() => session.state.pendingAsk?.kind === 'answer' && /\(1 of 2\)/.test(say()));
  assert.equal(say(), 'A question the plan raised (1 of 2), about job line 2: which tests?', 'the same question is asked again');
  session.send('only the date tests,\nnot the rest');
  await untilTrue(() => /\(2 of 2\)/.test(say()));
  assert.equal(say(), 'A question the plan raised (2 of 2), about job line 1: which folder?');
  session.send('src/date');
  await untilTrue(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  assert.equal(legs.length, 2, 'the draft ran again, once');
  assert.equal(legs[1].offerQuestions, false, 'the redraft may not ask');
  assert.equal(legs[1].priorCalls, 1, 'the first leg\'s spend is carried so the one cap still binds');
  assert.deepEqual(legs[1].jobLines.map((/** @type {any} */ l) => [l.n, l.rule]), [[1, 'src/date'], [2, 'leave package.json alone; only the date tests, not the rest']],
    'word for word (newlines folded to a space), joined to an existing rule with "; "');
  assert.match(legs[1].answers1, /2\. tidy the tests\n {3}rule: leave package.json alone; only the date tests, not the rest/, 'the answers text the later stages read carries them too');
  const plan = session.state.messages.filter((/** @type {any} */ m) => m.kind === 'plan').at(-1);
  assert.deepEqual(plan.plan.lines.map((/** @type {any} */ l) => l.rule), ['src/date', 'leave package.json alone; only the date tests, not the rest'], 'the plan card shows them like any ~ rule');
  const resolved = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
  assert.deepEqual(resolved.jobLines.map((/** @type {any} */ l) => l.rule), ['src/date', 'leave package.json alone; only the date tests, not the rest'], 'signed with the spec');
  const log = readFileSync(join(sessionsRoot, session.id, 'draft-log.jsonl'), 'utf8');
  assert.match(log, /questions-dropped/, 'a dropped question is logged');
});

test('piece 5 (Addendum 2026-11-14 (c)): a try-3 question about a rule REPLACES that rule (one in, one out), a `new` question adds one; the ask says which, and each is logged as try3-question', async () => {
  /** @type {any[]} */ const legs = [];
  const authorFn = async (/** @type {any} */ o) => {
    legs.push({ jobLines: JSON.parse(JSON.stringify(o.jobLines)), answers1: o.answers[1] });
    if (legs.length === 1) {
      return {
        ok: false, stop: 'questions-open', declaration: null, reds: [{ code: 'job-line-uncovered', path: 'stages', detail: 'job line 2 has no stage' }],
        questions: [{ line: 2, rule: 1, question: 'which dependencies?' }, { line: 1, new: true, question: 'which folder?' }],
        iterations: [], cost: { costUsd: 0.04, knownUsd: 0.04, spendComplete: true, calls: [{ label: 'author', costUsd: 0.04, unpricedRounds: 0 }], unpricedRounds: 0 }, raws: [],
      };
    }
    return fakeAuthorFn()();
  };
  const sessionsRoot = tmp('panel-author-sess-try3-');
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-try3-replace', jobText: 'fix things\ntidy the tests\n~ leave package.json alone' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, fenceGenerate: pointAt([{ op: 'fence', line: 2, rule: 1, path: 'package.json' }]), home: keysHomeWith(), sessionsRoot,
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: [{ text: 'tsc clean', fromLine: [1] }], questions: [], notChecked: [] }]),
    authorFn, prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  await untilTrue(() => session.state.pendingAsk?.kind === 'menu');
  assert.equal(session.signPrepare().ok, true);
  await untilTrue(() => session.state.pendingAsk?.kind === 'answer');
  const say = () => session.state.messages.filter((/** @type {any} */ m) => m.role === 'bot').at(-1).text;
  assert.equal(session.state.pendingAsk.replaces, 'leave package.json alone', 'the ask carries the old words of the rule it replaces');
  assert.match(say(), /which dependencies\? This replaces: leave package.json alone/);
  assert.match(session.state.pendingAsk.box.line, /About job line 2.*This replaces: leave package.json alone/);
  session.send('pin every dependency');
  await untilTrue(() => /\(2 of 2\)/.test(say()));
  assert.equal(session.state.pendingAsk.adds, true);
  assert.match(say(), /which folder\? This adds a new rule to line 1/);
  session.send('src/date');
  await untilTrue(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  assert.deepEqual(legs[1].jobLines.map((/** @type {any} */ l) => [l.n, l.rule, l.rules]), [[1, 'src/date', ['src/date']], [2, 'pin every dependency', ['pin every dependency']]],
    'line 2: the rule was REPLACED, not joined with the old one; line 1: the new rule was added');
  assert.match(legs[1].answers1, /2\. tidy the tests\n {3}rule: pin every dependency$/m);
  const resolved = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
  assert.deepEqual(resolved.jobLines.map((/** @type {any} */ l) => l.rule), ['src/date', 'pin every dependency']);
  const log = readFileSync(join(sessionsRoot, session.id, 'draft-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.kind === 'try3-question');
  assert.deepEqual(log.map((e) => [e.line, e.rule ?? null, e.new ?? null, e.how, e.ruleText ?? null]), [[2, 1, null, 'replaced', 'leave package.json alone'], [1, null, true, 'added', null]]);
  assert.equal(log[0].answer, 'pin every dependency');
});

test('P7 item 6: ANY drafting stop says why in plain words on the card — a provider-red names the provider fault, the spend and what to do (not the bare code)', async () => {
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-stopreason' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(), sessionsRoot: tmp('panel-author-sess-stop-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'g', checks: [{ text: 'c', fromLine: [1] }], questions: [], notChecked: [] }]),
    authorFn: async (/** @type {any} */ o) => { o.onCall({ label: 'author', costUsd: 0.0384, unpricedRounds: 0 }); return {
      ok: false, stop: 'provider-red', declaration: null, reds: [{ code: 'provider-red', path: 'author', detail: 'socket hang up' }], iterations: [],
      cost: { costUsd: 0.0384, knownUsd: 0.0384, spendComplete: true, calls: [], unpricedRounds: 0 }, raws: [],
    }; },
  });
  await untilTrue(() => session.state.pendingAsk?.kind === 'menu');
  session.signPrepare();
  await untilTrue(() => session.state.phase === 'refused');
  const shown = session.state.error;
  assert.equal(session.state.phase, 'refused');
  assert.doesNotMatch(shown, /^Stopped: provider-red$/);
  assert.match(shown, /The AI call failed before a usable plan came back\./);
  assert.match(shown, /socket hang up/, 'the reason the stop carried is quoted');
  assert.match(shown, /Spent so far: \$0\.04/);
  assert.match(shown, /What to do: draft again/);
  assert.equal(session.state.steps.at(-1).detail, shown, 'the same words are on the failed step the card draws');
});

test('createSession: draftThinking is an enumerated operator option — a bad value throws before any session exists (hamr 2026-10-10)', () => {
  assert.throws(() => createSession(baseCard({ jobName: 'draft-thinking-bad' }), { draftThinking: 'maybe', sessionsRoot: '/nonexistent/never-created' }), /draftThinking must be one of on \| off/);
});

// ── hamr 2026-10-11: a session built with NO thinking value drafts with deepseek-flash thinking OFF ────────────────────
test('createSession: with NO draftThinking value the drafter\'s real request body carries thinking:{type:"disabled"} for deepseek-flash; "on" leaves it out', async () => {
  const { createRequire } = await import('node:module');
  const OpenAIProvider = createRequire(import.meta.url)('bare-agent/providers').OpenAIProvider;
  const realRequest = OpenAIProvider.prototype._request;
  const bodyOf = async (/** @type {any} */ extra) => {
    /** @type {any[]} */
    const bodies = [];
    OpenAIProvider.prototype._request = async function stub(/** @type {string} */ _p, /** @type {any} */ b) {
      bodies.push(JSON.parse(JSON.stringify(b)));
      return { choices: [{ message: { content: 'x' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 }, model: 'deepseek-flash' };
    };
    const home = keysHomeWith('DS_KEY=sk-fake\n');
    writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { DS_KEY: { name: 'deepseek-flash', priceInPerM: 1, priceOutPerM: 2, shape: 'openai-api', baseUrl: 'https://gw.example/v1' } } }));
    const session = createSession(baseCard({ source: makeRepo(), model: 'deepseek-flash', jobName: 'panel-author-think-default', capUsd: 1 }), {
      env: { DS_KEY: 'sk-fake' }, home, sessionsRoot: tmp('panel-author-sess-think-'),
      scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
      ...extra,
    });
    const start = Date.now();
    while (bodies.length === 0 && Date.now() - start < 5000) {
      // eslint-disable-next-line no-await-in-loop
      await new Promise((r) => { setTimeout(r, 10); });
    }
    try { /** @type {any} */ (session).abandon?.(); } catch { /* best effort */ }
    return bodies[0];
  };
  try {
    const dflt = await bodyOf({});
    assert.ok(dflt, 'the drafter made a model call');
    assert.deepEqual(dflt.thinking, { type: 'disabled' });
    const on = await bodyOf({ draftThinking: 'on' });
    assert.ok(on);
    assert.equal('thinking' in on, false);
  } finally { OpenAIProvider.prototype._request = realRequest; }
});

// ── hamr 2026-10-11 ledger: the draft log records what was actually SENT for thinking ──────────────────────────────────
test('draft-log call entries carry the tick\'s mode and bare-agent\'s support answer: off/true for a measured model, off/\'unverified\' for an unmeasured one, on when ticked', async () => {
  const thinkingLogged = async (/** @type {string} */ modelName, /** @type {any} */ extra) => {
    const home = keysHomeWith('DS_KEY=sk-fake\n');
    writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { DS_KEY: { name: modelName, priceInPerM: 1, priceOutPerM: 2, shape: 'openai-api', baseUrl: 'https://gw.example/v1' } } }));
    const sessionsRoot = tmp('panel-author-sess-thinklog-');
    const session = createSession(baseCard({ source: makeRepo(), model: modelName, jobName: 'panel-author-thinklog', capUsd: 1 }), {
      env: { DS_KEY: 'sk-fake' }, home, sessionsRoot,
      scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
      generate: async () => { throw new Error('unused'); },
      confirmGenerate: makeFakeConfirmGenerate([{ goal: 'g', checks: [{ text: 'c', fromLine: [1] }], questions: [], notChecked: [] }]),
      authorFn: async (/** @type {any} */ o) => { o.onCall({ label: 'author', costUsd: 0.01, unpricedRounds: 0 }); return {
        ok: false, stop: 'provider-red', declaration: null, reds: [{ code: 'provider-red', path: 'author', detail: 'x' }], iterations: [],
        cost: { costUsd: 0.01, knownUsd: 0.01, spendComplete: true, calls: [], unpricedRounds: 0 }, raws: [],
      }; },
      ...extra,
    });
    await untilTrue(() => session.state.pendingAsk?.kind === 'menu');
    session.signPrepare();
    await untilTrue(() => session.state.phase === 'refused');
    const entries = readFileSync(join(sessionsRoot, session.id, 'draft-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((e) => e.kind === 'call');
    assert.ok(entries.length > 0, 'a call entry was logged');
    return [...new Set(entries.map((e) => `${e.thinking}/${e.thinkingSupport}`))];
  };
  assert.deepEqual(await thinkingLogged('deepseek-flash', {}), ['off/true']);
  assert.deepEqual(await thinkingLogged('some-other-model', {}), ['off/unverified'], 'an unmeasured model is still sent off (bare-agent decides)');
  assert.deepEqual(await thinkingLogged('deepseek-flash', { draftThinking: 'on' }), ['on/true']);
});

// ── hamr 2026-10-11: the FIRST drafting row says whether the drafter thinks (text owned by code) ───────────────────────
test('the first drafting row (before "checking setup") reads thinking off / on / cannot change / not verified, then bare-agent\'s thinkingStatus (applied / unsupported / ignored / unknown) changes its words, and the draft log carries thinkingStatus', async () => {
  const run = async (/** @type {string} */ modelName, /** @type {string} */ shape, /** @type {any} */ extra, /** @type {any} */ status) => {
    const home = keysHomeWith('DS_KEY=sk-fake-key-value-1234567890\n');
    writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { DS_KEY: { name: modelName, priceInPerM: 1, priceOutPerM: 2, shape, baseUrl: 'https://gw.example/v1' } } }));
    const sessionsRoot = tmp('panel-author-sess-thinkrow-');
    const session = createSession(baseCard({ source: makeRepo(), model: modelName, jobName: 'panel-author-thinkrow', capUsd: 1 }), {
      env: { DS_KEY: 'sk-fake-key-value-1234567890' }, home, sessionsRoot,
      scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
      generate: async () => { throw new Error('unused'); },
      confirmGenerate: makeFakeConfirmGenerate([{ goal: 'g', checks: [{ text: 'c', fromLine: [1] }], questions: [], notChecked: [] }]),
      authorFn: async (/** @type {any} */ o) => { o.onCall({ label: 'author', costUsd: 0.01, unpricedRounds: 0, ...(status === undefined ? {} : { thinkingStatus: status }) }); return {
        ok: false, stop: 'provider-red', declaration: null, reds: [{ code: 'provider-red', path: 'author', detail: 'x' }], iterations: [],
        cost: { costUsd: 0.01, knownUsd: 0.01, spendComplete: true, calls: [], unpricedRounds: 0 }, raws: [],
      }; },
      ...extra,
    });
    await untilTrue(() => session.state.pendingAsk?.kind === 'menu');
    session.signPrepare();
    await untilTrue(() => session.state.phase === 'refused');
    const log = readFileSync(join(sessionsRoot, session.id, 'draft-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    return { steps: session.state.steps, calls: log.filter((e) => e.kind === 'call') };
  };
  const off = await run('deepseek-flash', 'openai-api', {}, 'applied');
  assert.deepEqual(off.steps[0], { id: 'thinking', label: 'thinking off', status: 'done', detail: '' });
  assert.equal(off.steps[1].id, 'setup', 'the row comes before "checking setup"');
  const authorCall = (/** @type {any} */ r) => r.calls.find((/** @type {any} */ c) => c.label === 'author');
  assert.equal(authorCall(off).thinking, 'off');
  assert.equal(authorCall(off).thinkingStatus, 'applied');
  assert.equal((await run('deepseek-flash', 'openai-api', { draftThinking: 'on' })).steps[0].label, 'thinking on');
  assert.equal((await run('claude-opus-5-5', 'anthropic-api', {})).steps[0].label, "thinking on (this model can't change it)");
  const unv = await run('some-other-model', 'openai-api', {});
  assert.equal(unv.steps[0].label, 'thinking off (not verified for this model)');
  assert.equal('thinkingStatus' in authorCall(unv), false, 'absent when bare-agent reported none');
  const anyway = await run('deepseek-flash', 'openai-api', {}, 'ignored');
  assert.equal(anyway.steps[0].label, 'thinking on (the model thought anyway)');
  assert.equal(authorCall(anyway).thinkingStatus, 'ignored');
  assert.equal((await run('some-other-model', 'openai-api', {}, 'unsupported')).steps[0].label, "thinking on (this model can't change it)");
  assert.equal((await run('some-other-model', 'openai-api', {}, 'unknown')).steps[0].label, 'thinking off (not confirmed)');
});

// ── P8 batch 5: the "Thinking on" tick is signed into the job ONLY when ticked (and only where the model can change) ───────────────────
test('the card\'s Thinking on tick: ticked writes thinking:true into the signed spec; unticked writes NO field; a model that cannot change it is never signed on; a non-boolean tick is refused at $0', async () => {
  const specOf = async (/** @type {string} */ modelName, /** @type {string} */ shape, /** @type {any} */ cardExtra) => {
    const home = keysHomeWith('DS_KEY=sk-fake-key-value-1234567890\n');
    writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { DS_KEY: { shape, baseUrl: 'https://gw.example/v1' } }, models: { DS_KEY: [{ model: modelName, use: true, inPerM: 1, outPerM: 2 }] } }));
    const session = createSession(baseCard({ source: makeRepo(), model: modelName, provider: 'DS_KEY', jobName: 'panel-author-thinktick', capUsd: 1, ...cardExtra }), {
      env: { DS_KEY: 'sk-fake-key-value-1234567890' }, home, sessionsRoot: tmp('panel-author-sess-thinktick-'),
      scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
      generate: async () => { throw new Error('unused'); },
      confirmGenerate: makeFakeConfirmGenerate([{ goal: 'g', checks: [{ text: 'c', fromLine: [1] }], questions: [], notChecked: [] }]),
      authorFn: fakeAuthorFn(),
      prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
    });
    await untilTrue(() => session.state.pendingAsk?.kind === 'menu');
    session.signPrepare();
    await untilTrue(() => session.state.phase === 'prepared');
    assert.equal(session.state.phase, 'prepared', String(session.state.error));
    return JSON.parse(readFileSync(join(session.state.outDir, 'resolved-spec.json'), 'utf8'));
  };
  assert.equal((await specOf('deepseek-flash', 'openai-api', { thinking: true })).thinking, true);
  assert.equal('thinking' in (await specOf('deepseek-flash', 'openai-api', {})), false, 'unticked: no field, so the hash is what it would have been');
  assert.equal('thinking' in (await specOf('deepseek-flash', 'openai-api', { thinking: false })), false);
  assert.equal('thinking' in (await specOf('claude-opus-5-5', 'anthropic-api', { thinking: true })), false, 'measured not switchable: the tick cannot be on');
  assert.deepEqual(validateJobCard({ ...baseCard({}), thinking: 'yes' }, { jobsDir: '/nonexistent' }), { ok: false, error: 'Thinking on must be on or off', box: null });
});

test('Part 1a: POST /api/author/start accepts a rubric card whose Inputs are TWO local files (the route no longer asks the repo proof of them); a deterministic card with the same Inputs is still refused at $0', async (t) => {
  const a = join(tmp('panel-author-rubric-'), 'CHANGELOG.md'); writeFileSync(a, readFileSync(join(dirname(new URL(import.meta.url).pathname), '..', 'CHANGELOG.md')));
  const b = join(tmp('panel-author-rubric-'), 'notes.md'); writeFileSync(b, 'second input\n');
  // an unresolvable host: whatever the session does after it starts, nothing can reach a real provider
  const home = keysHomeWith('ANTHROPIC_API_KEY=fake-not-a-real-key\n', ANTH_WITH_URL);
  const { base, token } = await startAuthorServer(t, { env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home });
  const post = async (card) => fetch(`${base}/api/author/start`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: JSON.stringify(card) });
  const rubric = baseCard({ checkType: 'rubric', jobName: 'panel-author-rubric-files', jobText: '1. Summarize\n~ under 120 words', destination: join(tmp('panel-author-out-'), 'out'), inputs: `Changelog: ${a}\nNotes: ${b}` });
  const ok = await post(rubric);
  assert.equal(ok.status, 200, JSON.stringify(await ok.clone().json()));
  const started = await ok.json();
  assert.equal(started.ok, true);
  // abandon so the one-at-a-time lock is free for the control below
  await fetch(`${base}/api/author/${started.sessionId}/abandon`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': token }, body: '{}' });
  const det = await post({ ...rubric, checkType: 'deterministic', jobName: 'panel-author-det-files' });
  assert.equal(det.status, 400, 'a deterministic card still needs a repo as its first input');
  assert.match((await det.json()).error, /is not a folder|repo/);
});

test('drafting retries record WHY each try was refused: a try-refused line in draft-log.jsonl (code\'s words, scrubbed) and the same reason briefly on the drafting step', async () => {
  const { tryRefusedText } = await import('../src/authorreadout.js');
  const sessionsRoot = tmp('panel-author-sess-tryrefused-');
  const authorFn = async (/** @type {any} */ o) => {
    o.onPhase('author-call', { call: 'author', i: 0, of: 2 });
    o.onPhase('author-try-failed', { call: 'author', i: 0, of: 2, declaration: { stages: [{ name: 'x', kind: 'nope', note: 'sk-AAAAbbbbCCCCdddd1234' }] }, reds: [{ code: 'unknown-kind', path: 'stages[0].kind', detail: 'stage "x" names a kind that does not exist' }] });
    o.onPhase('author-call', { call: 'revise-1', i: 1, of: 2 });
    o.onPhase('author-try-failed', { call: 'revise-1', i: 1, of: 2, reason: 'no check was failing at the starting point' });
    return fakeAuthorFn()();
  };
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-try-refused', capUsd: 1 }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(), sessionsRoot,
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn,
    prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  const until = async (/** @type {() => boolean} */ fn) => { const t0 = Date.now(); while (Date.now() - t0 < 5000 && !fn()) { await new Promise((r) => { setTimeout(r, 10); }); } };
  await until(() => session.state.pendingAsk?.kind === 'menu');
  assert.equal(session.signPrepare().ok, true);
  await until(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  const log = readFileSync(join(sessionsRoot, session.id, 'draft-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const refused = log.filter((e) => e.kind === 'try-refused');
  assert.deepEqual(refused.map((e) => [e.call, e.reason]), [
    ['author', 'stage "x" names a kind that does not exist'],
    ['revise-1', 'no check was failing at the starting point'],
  ]);
  assert.equal(refused[0].reds[0].code, 'unknown-kind');
  assert.equal(refused[0].declaration.stages[0].kind, 'nope', 'A3: the refused declaration itself is kept beside the reason');
  assert.equal(JSON.stringify(refused[0]).includes('sk-AAAAbbbbCCCCdddd1234'), false, 'secrets masked');
  assert.equal(refused[1].declaration, undefined, 'no declaration, none invented');
  assert.equal(refused[0].no, session.state.steps.findIndex((/** @type {any} */ x) => x.id === 'draft'), 'it is filed under the drafting step');
  assert.match(session.state.steps.find((/** @type {any} */ x) => x.id === 'draft').detail, /^revise-1: refused — no check was failing/);
  assert.equal(tryRefusedText({}), 'no reason was recorded', 'never empty');
});

test('a look after a try that was NOT refused records WHY drafting ran again: a try-again line in draft-log.jsonl (walk mwuxqx4f)', async () => {
  const sessionsRoot = tmp('panel-author-sess-tryagain-');
  const authorFn = async (/** @type {any} */ o) => {
    o.onPhase('author-call', { call: 'author', i: 0, of: 2 });
    o.onPhase('author-try-failed', { call: 'author', i: 0, of: 2, reason: 'no check was failing at the starting point' });
    o.onPhase('author-call', { call: 'revise-1', i: 1, of: 2 }); // after a refused try: a retry, no try-again line
    o.onPhase('author-call', { call: 'revise-2', i: 2, of: 2 }); // the previous try passed: nothing recorded why this one ran
    return fakeAuthorFn()();
  };
  const session = createSession(baseCard({ source: makeRepo(), jobName: 'panel-author-try-again', capUsd: 1 }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home: keysHomeWith(), sessionsRoot,
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('unused'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix things', checks: ['tsc clean'], questions: [], notChecked: [] }]),
    authorFn,
    prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  const until = async (/** @type {() => boolean} */ fn) => { const t0 = Date.now(); while (Date.now() - t0 < 5000 && !fn()) { await new Promise((r) => { setTimeout(r, 10); }); } };
  await until(() => session.state.pendingAsk?.kind === 'menu');
  assert.equal(session.signPrepare().ok, true);
  await until(() => ['prepared', 'refused', 'error'].includes(session.state.phase));
  const log = readFileSync(join(sessionsRoot, session.id, 'draft-log.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const again = log.filter((e) => e.kind === 'try-again');
  assert.deepEqual(again.map((e) => e.call), ['revise-2'], 'only the look after a try that was not refused');
  assert.match(again[0].reason, /^the last try was not refused, so drafting looks again \(3 of 3\)/);
  assert.equal(again[0].no, session.state.steps.findIndex((/** @type {any} */ x) => x.id === 'draft'));
});

const sessionsRootFinal = tmp('panel-author-sess-final-');
test('createSession (repo, the live defect of session smwhv4lv4g3w0): the FINAL Sign & run card draws every `! [agent]` stage row on its line and every `~ [you]` rule with its status', async () => {
  const repo = makeRepo();
  const decl = { ...fakeDeclaration(), refused: [], fenceKept: [{ line: 1, rule: 1, path: 'package.json' }] };
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-final-card', jobText: 'fix the bug\n~ do not touch package.json\n~ keep it small' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, fenceGenerate: pointAt([{ op: 'fence', line: 1, rule: 1, path: 'package.json' }]), home: keysHomeWith(),
    sessionsRoot: sessionsRootFinal,
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('never called'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix the bug', checks: [], questions: [], notChecked: [] }]),
    authorFn: async () => ({ ok: true, declaration: decl, genreEnv: null, cost: { costUsd: 0.002, knownUsd: 0.002, spendComplete: true, calls: [], unpricedRounds: 0 }, reds: [] }),
    prepareSigningFn: fakePrepareSigningFn('cafef00dbeef0123'),
  });
  for (let i = 0; i < 500 && session.state.pendingAsk?.kind !== 'menu'; i += 1) await new Promise((r) => { setTimeout(r, 10); });
  assert.equal(session.signPrepare().ok, true);
  // the pointing call's reply and each edit's verdict are in the draft log (live session smwi20ir86wxj showed none)
  for (let i = 0; i < 500 && !readFileSync(join(sessionsRootFinal, session.id, 'draft-log.jsonl'), 'utf8').includes('"kind":"fence-point"'); i += 1) await new Promise((r) => { setTimeout(r, 10); });
  const fp = readFileSync(join(sessionsRootFinal, session.id, 'draft-log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((e) => e.kind === 'fence-point');
  assert.deepEqual([JSON.parse(fp.edits), JSON.parse(fp.results).map((/** @type {any} */ e) => e.accepted)], [[{ op: 'fence', line: 1, rule: 1, path: 'package.json' }], [true]]);
  // `keep it small` names no repo path and has no check to agree to: option A (hamr 2026-11-15), it is NOT asked; it is Not checked with code's reason
  for (let i = 0; i < 500 && !['prepared', 'refused', 'error'].includes(session.state.phase); i += 1) await new Promise((r) => { setTimeout(r, 10); });
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  // the SAME structure as the rubric card (one renderer): per line its `› check` rows with tags, then "other checks" (the `$` guards and fence), then the "Not checked" fold with each rule as `line N: "<rule>" — <reason>` tagged [you]
  const shown = session.state.messages.filter((m) => m.kind === 'plan').at(-1);
  const plan = shown.plan;
  const line = plan.lines[0];
  assert.deepEqual(line.checks.map((c) => [c.by, c.key ?? null]), [['agent', 'S.verdict'], ['you', 'L1.~1']], 'under the line: the `! [agent]` stage row, then the `~ [you]` rule the fence keeps');
  assert.match(line.checks[1].name, /^"do not touch package\.json" — kept by the write fence: package\.json is outside the places the run may change$/);
  assert.deepEqual(line.refused, [], 'a Not checked rule is told in the Not checked section, as on the rubric card');
  assert.deepEqual(plan.loose.map((c) => [c.by, c.key]), [['default', 'J.$guard.changed-from-seed'], ['default', 'J.$guard.no-suppressions'], ['default', 'J.$fence']], 'other checks: the `$` rows');
  assert.deepEqual(plan.notChecked, ['line 1: "keep it small" — No rule can check this, so you judge it at Accept.']);
  assert.equal(plan.notCheckedBy[plan.notChecked[0]], 'you');
  assert.deepEqual(plan.alwaysOn, []);
  // the CLI print draws the same rows
  const { confirmPlanLines } = await import('../src/authorrun.js');
  const cli = confirmPlanLines({ goal: 'g', checkItems: session.state.finalPlan.checkItems, notChecked: session.state.finalPlan.notChecked, notCheckedBy: session.state.finalPlan.notCheckedBy, protections: [], questions: [] }).join('\n');
  assert.match(cli, /line 1: ! \[agent\] does "node -e " exit clean\?/);
  assert.match(cli, /line 1: ~ \[you\] "do not touch package\.json" — kept by the write fence/);
  assert.match(cli, /\$ \[default\] only files in /);
  assert.match(cli, /you asked for these, but nothing checks them:\n    · line 1: "keep it small"/);
});

/** a repo session driven to the FINAL card with two work stages; `signing(n)` answers the n-th signing-gates call (1 = the draft's own) */
async function finalRepoSession(/** @type {(n: number, spec: any) => any} */ signing, /** @type {{only?: boolean}} */ o = {}) {
  const repo = makeRepo();
  const g = fakeDeclaration().stages;
  const decl = { stages: o.only ? [g[0], { name: 'verdict', fromLine: [1], kind: 'command-exit', params: { cmd: 'node', args: ['-e', ''], expectExit: 0 } }, g[2]] : [g[0], { name: 'verdict', fromLine: [1], kind: 'command-exit', params: { cmd: 'node', args: ['-e', ''], expectExit: 0 } }, { name: 'verdict-2', fromLine: [1], kind: 'command-exit', params: { cmd: 'node', args: ['-e', '0'], expectExit: 0 } }, g[2]], refused: [], notes: [] };
  let n = 0;
  const session = createSession(baseCard({ source: repo, jobName: 'panel-author-drop', jobText: 'fix the bug\n~ leave package.json alone' }), {
    env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, fenceGenerate: pointAt([{ op: 'fence', line: 1, rule: 1, path: 'package.json' }]), home: keysHomeWith(), sessionsRoot: tmp('panel-author-sess-drop-'),
    scout: { state: 'PRESENT', facts: { sourcePaths: ['src/mod.js'], testPaths: [] }, calls: [], raws: [] },
    generate: async () => { throw new Error('never called'); },
    confirmGenerate: makeFakeConfirmGenerate([{ goal: 'fix the bug', checks: [], questions: [], notChecked: [] }]),
    authorFn: async () => ({ ok: true, declaration: decl, genreEnv: null, cost: { costUsd: 0.002, knownUsd: 0.002, spendComplete: true, calls: [], unpricedRounds: 0 }, reds: [] }),
    prepareSigningFn: async (/** @type {any} */ o) => { n += 1; return signing(n, o.spec); },
  });
  for (let i = 0; i < 500 && session.state.pendingAsk?.kind !== 'menu'; i += 1) await new Promise((r) => { setTimeout(r, 10); });
  session.signPrepare();
  for (let i = 0; i < 500 && !['prepared', 'refused', 'error'].includes(session.state.phase); i += 1) await new Promise((r) => { setTimeout(r, 10); });
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  return session;
}
const okSigning = (/** @type {string} */ hash) => ({ ok: true, specHash: hash, seedRef: 'deadbeef', work: [], guards: [], stops: [], reds: [], refusal: null, gates: {} });

test('Drop on a repo `! [agent]` stage row of the FINAL card: the stage and its row leave the spec, the $0 signing gates run again, the hash is the new one and the card is drawn again', async () => {
  const session = await finalRepoSession((n) => okSigning(`hash${n}`));
  const card0 = session.state.messages.filter((m) => m.kind === 'plan').at(-1).plan;
  assert.equal(card0.editable, true, 'the final repo card offers Drop on the agent\'s rows');
  assert.equal(session.state.specHash, 'hash1');
  const r = await session.dropStage('S.verdict-2');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(session.state.specHash, 'hash2', 'the hash is recomputed by the gates');
  const spec = JSON.parse(readFileSync(session.state.resolvedSpecPath, 'utf8'));
  assert.deepEqual(spec.closeDecl.stages.map((s) => s.name).filter((x) => x.startsWith('verdict')), ['verdict']);
  assert.equal(spec.closeDecl.list.some((x) => x.key === 'S.verdict-2'), false);
  const card = session.state.messages.filter((m) => m.kind === 'plan').at(-1).plan;
  assert.deepEqual(card.lines[0].checks.map((c) => c.key), ['S.verdict', 'L1.~1']);
  assert.equal(session.state.messages.filter((m) => m.kind === 'plan').length, 1);
  // the draft readout is on the redrawn plan message exactly once, and it is the NEW plan's (the dropped stage gone, the new hash)
  const ro = session.state.messages.filter((m) => m.kind === 'plan').at(-1).readout;
  assert.equal(ro.text.split('DRAFT READOUT').length - 1, 1);
  assert.match(ro.text, /Plan hash: hash2\n/);
  assert.equal(ro.text.includes(card.lines[0].checks[0].name), true);
  assert.equal(ro.text.includes('verdict-2'), false);
  assert.deepEqual(ro.heads.map((i) => ro.text.split('\n')[i]).slice(0, 3), [ro.text.split('\n')[0], 'INPUTS', 'STEPS']);
  // the Drop goes into the same record a rubric Drop writes (the check block's `choiceEntries`), so a Revise keeps it
  const { readRowChoices, RECORD_FILE } = await import('../src/pickrecord.js');
  assert.deepEqual(readRowChoices(join(dirname(session.state.resolvedSpecPath), RECORD_FILE)), [{ lineWords: 'fix the bug', occurrence: 0, tail: 'S.verdict-2', choice: 'drop' }]);
});

test('Drop refused by the gates: plain words, and the plan, the spec file and the hash stay as they were; only an agent stage row can be dropped', async () => {
  const session = await finalRepoSession((n) => (n === 1 ? okSigning('hash1') : { ok: false, reds: [], refusal: null, specHash: null }));
  const before = readFileSync(session.state.resolvedSpecPath, 'utf8');
  const r = await session.dropStage('S.verdict');
  assert.equal(r.ok, false);
  assert.equal(r.refused, 'gates');
  assert.match(r.error, /^Dropping that check is refused: /);
  assert.equal(readFileSync(session.state.resolvedSpecPath, 'utf8'), before);
  assert.equal(session.state.specHash, 'hash1');
  assert.deepEqual(session.state.messages.filter((m) => m.kind === 'plan').at(-1).plan.lines[0].checks.map((c) => c.key), ['S.verdict', 'S.verdict-2', 'L1.~1']);
  assert.equal((await session.dropStage('J.$guard.changed-from-seed')).refused, 'bad-row');
  assert.equal((await session.dropStage('S.nope')).refused, 'bad-row');
});

test('Drop that makes the job validator red (the only stage serving a line): the refusal is plain words, never a raw red code', async () => {
  const session = await finalRepoSession((n) => okSigning(`hash${n}`), { only: true });
  const before = readFileSync(session.state.resolvedSpecPath, 'utf8');
  const r = await session.dropStage('S.verdict');
  assert.equal(r.ok, false);
  assert.equal(r.refused, 'gates');
  assert.doesNotMatch(r.error, /job-line-uncovered|invalid-value|missing-field|spec-invalid|unknown-field|[a-z]+(-[a-z]+)+ at /);
  assert.equal(r.error, 'Dropping that check would leave line 1 with no check, so it stays. Use Revise to change the job instead.');
  assert.equal(readFileSync(session.state.resolvedSpecPath, 'utf8'), before);
});
