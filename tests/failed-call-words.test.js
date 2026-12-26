// A call that FAILED (nothing came back) has an unknown cost, so a capped draft stops (`capStop`, unchanged). What the person is TOLD is the provider failure, not "fix the price" (FINDINGS F461).
// An AI that could not be reached (refused, no such host, dropped) says the same head on every job, a repo job too (2026-12-26).
// A reply that ARRIVED with no price keeps the pricing message. $0: real refused and reset connections on local ports, a local fake server; no model call, no stubbed library seam in the session tests.
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import net from 'node:net';
import http from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSession } from '../src/panel/authorsession.js';
import { authorCloseForJob } from '../src/authorjob.js';
import { createPanelServer } from '../src/panel/server.js';
import { listModels } from '../src/modellist.js';
import { draftStopText } from '../src/authorreadout.js';
import { makeCostBook } from '../src/ask.js';
import { runSheetLook } from '../src/sheetlook.js';
import { runPageMap } from '../src/pagemap.js';
import { runShapeLook } from '../src/shapelook.js';
import { runReviewPick } from '../src/reviewpick.js';
import { runNoteAsk } from '../src/noteask.js';
import { runDestPoint } from '../src/destpoint.js';
import { runAuthorScout, runInputLook } from '../src/authorscout.js';
import { buildRunnerProviders } from '../src/providers.js';
import { bookCall, tallyCalls, capStop, callCasualty, priceOf } from '../src/text.js';
import { HaltError, ProviderError } from 'bare-agent';

/** @type {string[]} */ const dirs = [];
/** @type {{close: Function}[]} */ const servers = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); for (const s of servers) s.close(); });
const tmp = (p = 'failed-call-') => { const d = mkdtempSync(join(tmpdir(), p)); dirs.push(d); return d; };
const until = async (/** @type {() => boolean} */ fn, ms = 30000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await new Promise((r) => { setTimeout(r, 10); }); return fn(); };

const listen = (/** @type {any} */ s) => new Promise((r) => { s.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${s.address().port}`)); });
/** a port nothing listens on: every connection is refused */
async function refused() { const s = net.createServer(); const url = await listen(s); await new Promise((r) => { s.close(r); }); return url; }
/** every connection is accepted and reset; `n.seen` counts them */
async function reset() {
  const n = { seen: 0 };
  const s = net.createServer((c) => { n.seen += 1; c.resetAndDestroy(); });
  const url = await listen(s); servers.push(s);
  return { url, n };
}
/** a reply that ARRIVES with no usage block, so it cannot be priced */
async function unpriced() {
  const s = http.createServer((q, res) => { q.resume(); q.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5', content: [{ type: 'text', text: 'x' }], stop_reason: 'end_turn' })); }); });
  const url = await listen(s); servers.push({ close: () => { s.closeAllConnections(); s.close(); } });
  return url;
}

const PRICE_WORDS = [/price/i, /Settings/, /raise the cap/];
const noPriceWords = (/** @type {string} */ text) => { for (const re of PRICE_WORDS) assert.doesNotMatch(text, re, text); };
const HEAD = 'The AI provider failed before a usable plan came back — a connection or service fault, not a problem with your job.';
const PRICING = 'Drafting stopped: the cost of a call could not be priced, so the cap cannot be enforced. Spent so far: at least $0.00.\nWhat to do: raise the cap or fix the price in Settings, then draft again.';

// ------------------------------------------------------------------ the real session door
/** drafting with the real model seams against `baseUrl` */
async function draft(/** @type {string} */ baseUrl, /** @type {{name?: string, body?: string}} */ o = {}) {
  const home = tmp('failed-call-home-');
  writeFileSync(join(home, '.env'), 'ANTHROPIC_API_KEY=fake-not-a-real-key\n', { mode: 0o600 });
  writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { ANTHROPIC_API_KEY: { shape: 'anthropic-api', baseUrl } }, models: { ANTHROPIC_API_KEY: [{ model: 'claude-sonnet-5', use: true, inPerM: 3, outPerM: 15 }] } }));
  const file = join(tmp(), o.name ?? 'sales.csv'); writeFileSync(file, o.body ?? 'Item,Amount\nApple,10\nPear,22\n');
  const s = createSession({
    checkType: 'rubric', model: 'claude-sonnet-5', jobName: 'failed-call-job', jobText: '1. Say what the total Amount is\n~ the total Amount is right',
    inputs: `sales: ${file}`, destination: join(tmp(), 'out'), capUsd: 0.5,
  }, { env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home, sessionsRoot: tmp('failed-call-sess-') });
  if ((o.name ?? 'sales.csv').endsWith('.csv')) {
    assert.ok(await until(() => s.state.pendingAsk?.source === 'total-row'), `${s.state.phase} ${s.state.error}`);
    s.send('', 'no');
  }
  assert.ok(await until(() => ['refused', 'error', 'prepared'].includes(s.state.phase) || s.state.pendingAsk !== null), `stuck ${s.state.phase}`);
  const log = readFileSync(join(s.state.outDir, 'draft-log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { s, text: String(s.state.error), calls: log.filter((e) => e.kind === 'call') };
}
const providerFailure = (/** @type {string} */ text, /** @type {RegExp} */ said) => {
  const lines = text.split('\n');
  assert.equal(lines[0], `${HEAD} Spent so far: at least $0.00.`, text);
  assert.equal(lines[1], 'What it said:', text);
  assert.match(lines[2], said, text);
  assert.equal(lines.at(-1), 'What to do: draft again.', text); // a rubric job too: nothing is wrong with the job
  noPriceWords(text);
};

test('refused connection in the sheet look: the person is told the provider failed, with the error; one call, stopped as before', async () => {
  const { s, text, calls } = await draft(await refused());
  assert.equal(s.state.phase, 'refused');
  providerFailure(text, /^ • the call about the sheet failed: .*ECONNREFUSED/);
  assert.equal(calls.length, 1, 'no retry and no extra call');
  assert.equal(calls[0].costUsd, null, 'still booked as unknown');
  assert.equal(s.state.draftSpendComplete, false);
});

test('a dropped connection (ECONNRESET) in the sheet look: the same, and the same number of requests', async () => {
  const srv = await reset();
  const { text, calls } = await draft(srv.url);
  providerFailure(text, /^ • the call about the sheet failed: .*(ECONNRESET|socket hang up)/);
  assert.equal(calls.length, 1);
  assert.equal(srv.n.seen, 1, 'the cap stopped the transport retry, as before');
});

test('refused connection in the page map (a text input): the page words', async () => {
  const { text, calls } = await draft(await refused(), { name: 'notes.txt', body: 'Apple 10\nPear 22\n' });
  providerFailure(text, /^ • the call about the page failed: .*ECONNREFUSED/);
  assert.equal(calls.length, 1);
});

test('a reply that arrived with no price keeps the pricing message, byte for byte', async () => {
  const { text } = await draft(await unpriced());
  assert.equal(text, PRICING.replace('\n', '\nWhat it said:\n • the survey stopped on the authoring cap, not on anything it …\n'));
});

test('the pricing message: an unpriced reply, or a mix with a failed call, is unchanged; only failures alone read as the provider', () => {
  const spend = { knownUsd: 0, spendComplete: false };
  const failed = { label: 'sheet-map', costUsd: null, unpricedRounds: 0, failed: 'connect ECONNREFUSED 127.0.0.1:9' };
  const reply = { label: 'page-map', costUsd: null, unpricedRounds: 0 };
  const rounds = { label: 'page-map', costUsd: 0.001, unpricedRounds: 1 };
  for (const calls of [[reply], [rounds], [failed, reply], [rounds, failed], [], null]) {
    assert.equal(draftStopText({ stop: 'pricing-red', spend, calls }), PRICING, JSON.stringify(calls));
  }
  const priced = { label: 'confirm', costUsd: 0.002, unpricedRounds: 0 };
  noPriceWords(draftStopText({ stop: 'pricing-red', spend, calls: [priced, failed] }));
  assert.equal(draftStopText({ stop: 'cap-halt', spend, calls: [failed] }), draftStopText({ stop: 'cap-halt', spend }), 'a spent cap is not touched');
});

test('the book: a reply with an error that was priced, or cut off, is not a failure; nothing about the money rule moves', () => {
  const calls = /** @type {any[]} */ ([]);
  const add = (/** @type {any} */ r) => bookCall({ label: 'sheet-map', r, attempt: 1, calls, onCall: () => {} });
  add({ error: 'refusal', metrics: { costUsd: 0.001, unpricedRounds: 0 } });
  add({ error: 'truncated:max_tokens' });
  add({ text: 'x' });
  add({ error: 'connect ECONNREFUSED' });
  assert.deepEqual(calls.map((c) => 'failed' in c), [false, false, false, true]);
  assert.equal(capStop({ ceilingUsd: 1, ...tallyCalls(calls) }), 'pricing-red');
});

// ------------------------------------------------------------------ every paid asker against a refused port: what each one says
test('table: the six looks, the scout and input look, and the drafter book', async () => {
  const baseUrl = await refused();
  const { provider } = buildRunnerProviders({ providerName: 'anthropic-api', apiKey: 'fake-not-a-real-key', model: 'claude-sonnet-5', baseUrl });
  const jobLines = [{ n: 1, text: 'Say the total', rule: 'the total is right', rules: ['the total is right'] }];
  const base = { jobLines, provider, ceilingUsd: 1, onCall: () => {}, sleep: async () => {} };
  const texts = { sales: 'Item,Amount\nApple,10\nPear,22\n' };
  const inputs = [{ n: 1, label: 'sales' }];
  const told = (/** @type {any[]} */ calls) => {
    const text = draftStopText({ stop: 'pricing-red', calls, spend: { knownUsd: 0, spendComplete: false } });
    noPriceWords(text);
    return text.split('\n')[2].replace(/: .*/, '');
  };
  // the three looks stop the draft themselves: the cap stops their retry
  for (const [name, run, said] of /** @type {const} */ ([
    ['page', () => runPageMap({ ...base, texts, inputs }), ' • the call about the page failed'],
    ['sheet', () => runSheetLook({ ...base, texts, inputs }), ' • the call about the sheet failed'],
    ['shape', () => runShapeLook({ ...base, texts, lineNums: [1] }), ' • the call about the shape of the answer failed'],
  ])) {
    const got = /** @type {any} */ (await run());
    assert.equal(got.calls.length, 1, name);
    assert.equal(told(got.calls), said, name);
  }
  // these three fail open: the draft goes on, their reason goes to the drafting log only, and a LATER stop reading the same book says it
  const files = ['src/a.js'];
  const pick = await runReviewPick({ ...base });
  const note = await runNoteAsk({ lines: [{ n: 1, text: 'Say the total' }], provider, ceilingUsd: 1, onCall: () => {}, sleep: async () => {} });
  const dest = await runDestPoint({ ...base, files, destination: 'src/' });
  for (const [name, got, said] of /** @type {const} */ ([['review', pick, ' • the review question call failed'], ['note', note, ' • the note question call failed'], ['folder', dest, ' • the folder check call failed']])) {
    assert.equal(got.calls.length, 1, name);
    assert.match(String(got.reason), /the spend cap was reached$/, `${name}: today's log words, not shown to the person`);
    assert.equal(told(got.calls), said, name);
  }
  // the input look and the repo scout stop as a failed look, never as pricing, refused and dropped alike
  const dropped = buildRunnerProviders({ providerName: 'anthropic-api', apiKey: 'fake-not-a-real-key', model: 'claude-sonnet-5', baseUrl: (await reset()).url }).provider;
  for (const [how, p, error] of /** @type {const} */ ([['refused', provider, /ECONNREFUSED/], ['dropped', dropped, /the connection to the provider dropped \(/]])) {
    for (const [name, run, said] of /** @type {const} */ ([
      ['look', (/** @type {any} */ prov) => runInputLook({ jobLines, texts, inputs, provider: prov, ceilingUsd: 1, onCall: () => {} }), ' • the look call failed'],
      ['scout', (/** @type {any} */ prov) => runAuthorScout({ workdir: tmp(), provider: prov, ceilingUsd: 1, onCall: () => {} }), ' • the first look at your repo failed'],
    ])) {
      let requests = 0;
      const counted = { ...p, generate: (/** @type {any[]} */ ...a) => { requests += 1; return p.generate(...a); } };
      const got = /** @type {any} */ (await run(counted));
      assert.equal(got.budgetStop, null, `${how} ${name}`);
      assert.equal(got.cause, 'call-failed', `${how} ${name}`);
      assert.match(String(got.reason), error, `${how} ${name}`);
      assert.equal(requests, 1, `${how} ${name}: no retry`);
      assert.deepEqual(got.calls.map((/** @type {any} */ c) => c.costUsd), [null], `${how} ${name}: booked as unknown`);
      assert.equal(told(got.calls), said, `${how} ${name}`);
    }
  }
  // the drafter's own book, and a later stage reading a book that holds an earlier failure
  const book = makeCostBook({ ceilingUsd: 1 });
  book.add('confirm', { error: 'connect ECONNREFUSED 127.0.0.1:9' });
  assert.equal(book.capStop(), 'pricing-red');
  assert.equal(told(book.report().calls), ' • connect ECONNREFUSED 127.0.0.1:9', 'a drafting call has no line of its own: the error as the provider stop shows it');
});

// ------------------------------------------------------------------ one head for "the AI could not be reached" (2026-12-26)

// https: a plain-http address that is not loopback is refused as a setting, before any call
const NO_HOST = 'https://no-such-host.invalid:9';
const NO_HOST_SAID = '(getaddrinfo (ENOTFOUND|EAI_AGAIN) no-such-host\\.invalid)';

/** a small committed JS repo */
function smallRepo() {
  const repo = tmp('failed-call-repo-');
  writeFileSync(join(repo, 'package.json'), '{"name":"p","version":"1.0.0","type":"module","scripts":{"test":"node --test"}}\n');
  mkdirSync(join(repo, 'src')); writeFileSync(join(repo, 'src', 'a.js'), 'export const a = 1;\n');
  const git = (/** @type {string[]} */ ...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a]);
  git('init', '-q', '-b', 'main'); git('add', '-A'); git('commit', '-qm', 'seed');
  return repo;
}

/** a Deterministic repo job drafted through the real panel session against `baseUrl` */
function startRepoDraft(/** @type {string} */ baseUrl, /** @type {Record<string, any>} */ deps = {}) {
  const home = tmp('failed-call-home-');
  writeFileSync(join(home, '.env'), 'ANTHROPIC_API_KEY=fake-not-a-real-key\n', { mode: 0o600 });
  writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { ANTHROPIC_API_KEY: { shape: 'anthropic-api', baseUrl } }, models: { ANTHROPIC_API_KEY: [{ model: 'claude-sonnet-5', use: true, inPerM: 3, outPerM: 15 }] } }));
  return createSession({
    checkType: 'deterministic', model: 'claude-sonnet-5', jobName: 'failed-call-repo', jobText: '1. Make a equal 2\n~ a is 2',
    inputs: `repo: ${smallRepo()}`, destination: 'src/', capUsd: 0.5,
  }, { env: { ANTHROPIC_API_KEY: 'fake-not-a-real-key' }, home, sessionsRoot: tmp('failed-call-sess-'), ...deps });
}
async function finished(/** @type {any} */ s) {
  assert.ok(await until(() => ['refused', 'error', 'prepared'].includes(s.state.phase) || s.state.pendingAsk !== null, 60000), `stuck ${s.state.phase}`);
  const log = readFileSync(join(s.state.outDir, 'draft-log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  return { s, text: String(s.state.error), calls: log.filter((e) => e.kind === 'call') };
}
const threePart = (/** @type {string} */ said) => new RegExp(`^${HEAD.replace(/\./g, '\\.')} Spent so far: at least \\$0\\.00\\.\nWhat it said:\n • ${said}\nWhat to do: draft again\\.$`);
const unreached = (/** @type {{text: string, calls: any[], s: any}} */ o, /** @type {string} */ said) => {
  assert.equal(o.s.state.phase, 'refused', o.text);
  assert.match(o.text, threePart(said));
  assert.deepEqual(o.calls.map((c) => c.costUsd), o.calls.map(() => null), 'booked as unknown');
  assert.equal(o.s.state.draftSpendComplete, false);
};
const REPO_CALLS = ['review-pick', 'dest-point', 'author-scout'];

test('repo job, refused: the provider head and the first look\'s own bullet; one request a call', async () => {
  const o = await finished(startRepoDraft(await refused()));
  unreached(o, 'the first look at your repo failed: connect ECONNREFUSED 127\\.0\\.0\\.1:\\d+');
  assert.deepEqual(o.calls.map((c) => c.label), REPO_CALLS);
});

test('repo job, dropped: the same head; one request a call, as before', async () => {
  const srv = await reset();
  const o = await finished(startRepoDraft(srv.url));
  unreached(o, 'the first look at your repo failed: the connection to the provider dropped \\(.*(ECONNRESET|socket hang up).*\\)');
  assert.deepEqual(o.calls.map((c) => c.label), REPO_CALLS);
  assert.equal(srv.n.seen, 3);
});

test('repo job, no such host: the same head', async () => {
  const o = await finished(startRepoDraft(NO_HOST));
  unreached(o, `the first look at your repo failed: ${NO_HOST_SAID}`);
  assert.deepEqual(o.calls.map((c) => c.label), REPO_CALLS);
});

test('rubric sheet job, no such host: the same head, the sheet look\'s own bullet, one call', async () => {
  const o = await draft(NO_HOST);
  unreached(o, `the call about the sheet failed: ${NO_HOST_SAID}`);
  assert.equal(o.calls.length, 1);
});

test('repo job, localhost refused: Node gives an error with no message there, and the bullet is still never empty', async () => {
  const url = (await refused()).replace('127.0.0.1', 'localhost');
  unreached(await finished(startRepoDraft(url)), 'the first look at your repo failed: .*ECONNREFUSED.*');
});

test('repo job, the drafter\'s own call refused after a good first look: the same head', async () => {
  const scout = { state: 'PRESENT', reason: null, cause: null, budgetStop: null, calls: [], raws: [], facts: { testCommand: 'node --test', sourceDirs: ['src'] } };
  const o = await finished(startRepoDraft(await refused(), { scout }));
  unreached(o, 'connect ECONNREFUSED 127\\.0\\.0\\.1:\\d+');
  assert.deepEqual(o.calls.map((c) => c.label).slice(0, 2), ['review-pick', 'dest-point']);
  assert.equal(o.calls.length, 3, 'one call for the drafter, no retry');
});

test('a first look that came back empty keeps its own head', async () => {
  const s = http.createServer((q, res) => { q.resume(); q.on('end', () => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5', content: [], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 1 } })); }); });
  const url = await listen(s); servers.push({ close: () => { s.closeAllConnections(); s.close(); } });
  const o = await finished(startRepoDraft(url));
  assert.match(o.text, /^Drafting stopped: the first look at your repo or input did not complete\./, o.text);
  assert.match(o.text, /came back EMPTY/);
});

test('the head is read off the failed call, never the error text: a cut-off or answered first look keeps its own', () => {
  const reds = [{ code: 'scout-absent', path: 'scout', detail: 'the survey is ABSENT (the first look at your repo failed: x) — an absent facts object is never "no special facts are needed"' }];
  const spend = { knownUsd: 0, spendComplete: false };
  const said = (/** @type {any[]|null} */ calls) => draftStopText({ stop: 'precheck', reds, spend, calls }).split('\n')[0];
  const call = (/** @type {string} */ label, /** @type {any} */ r) => ({ label, ...priceOf(r) });
  const dead = call('author-scout', { error: 'connect ECONNREFUSED' });
  assert.ok(said([dead]).startsWith(HEAD));
  assert.ok(said([call('author-scout', { text: 'x', metrics: { costUsd: 0.01 } }), call('author-scout-recovery', { error: 'timed out' })]).startsWith(HEAD));
  for (const calls of [null, [], [call('author-scout', { error: 'truncated:max_tokens' })], [call('author-scout', { text: '', metrics: { costUsd: 0.01 } })], [dead, call('author-scout#2', { text: '{', metrics: { costUsd: 0.01 } })]]) {
    assert.match(said(calls), /^Drafting stopped: the first look/, JSON.stringify(calls));
  }
});

const shaped = (/** @type {string} */ code, message = `x ${code}`) => Object.assign(new Error(message), { code });

test('callCasualty: every "could not reach it" code is a failed call, and an empty message falls back to the code', () => {
  for (const code of ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH', 'ENETUNREACH', 'EPIPE']) {
    assert.equal(callCasualty(shaped(code)), `x ${code}`);
    assert.equal(callCasualty(Object.assign(new AggregateError([], ''), { code })), code);
  }
  assert.equal(callCasualty(new TypeError('boom ECONNREFUSED')), null, 'by code, never by the words');
  assert.equal(callCasualty(new ProviderError('bad key', { status: 401 })), null);
  assert.equal(callCasualty(new HaltError('halt', { rule: 'x' })), null);
});

test('the first look: a bug and an HTTP answer still throw as they did', async () => {
  for (const err of [new TypeError('boom'), new ProviderError('bad key', { status: 401 })]) {
    await assert.rejects(runAuthorScout({ workdir: tmp(), provider: { generate: async () => { throw err; } }, ceilingUsd: 1, onCall: () => {} }), (e) => e === err);
  }
});

test('Abandon while the first look is waiting: the session stays abandoned', async () => {
  /** @type {any[]} */ const sockets = [];
  const srv = net.createServer((c) => { sockets.push(c); if (sockets.length < 3) c.resetAndDestroy(); });
  const url = await listen(srv); servers.push(srv);
  const s = startRepoDraft(url);
  assert.ok(await until(() => sockets.length === 3, 60000), `${s.state.phase} ${s.state.error}`);
  s.abandon();
  sockets[2].resetAndDestroy();
  await new Promise((r) => { setTimeout(r, 500); });
  assert.equal(s.state.phase, 'abandoned');
});

test('a look asks again once with no cap and never with one, the same for a refused call and a host that does not exist', async () => {
  const jobLines = [{ n: 1, text: 'Say the total', rule: 'the total is right', rules: ['the total is right'] }];
  const texts = { sales: 'Item,Amount\nApple,10\nPear,22\n' };
  const inputs = [{ n: 1, label: 'sales' }];
  for (const [code, requests, ceilingUsd] of /** @type {const} */ ([['ECONNREFUSED', 2, null], ['EPIPE', 2, null], ['ENOTFOUND', 2, null], ['EHOSTUNREACH', 2, null], ['ECONNREFUSED', 1, 1], ['ENOTFOUND', 1, 1]])) {
    let n = 0;
    const provider = { generate: async () => { n += 1; throw shaped(code); } };
    const base = { jobLines, provider, ceilingUsd, onCall: () => {}, sleep: async () => {} };
    for (const [name, run] of /** @type {const} */ ([
      ['page', () => runPageMap({ ...base, texts, inputs })],
      ['sheet', () => runSheetLook({ ...base, texts, inputs })],
      ['shape', () => runShapeLook({ ...base, texts, lineNums: [1] })],
      ['review', () => runReviewPick({ ...base })],
      ['note', () => runNoteAsk({ lines: [{ n: 1, text: 'Say the total' }], provider, ceilingUsd, onCall: () => {}, sleep: async () => {} })],
      ['folder', () => runDestPoint({ ...base, files: ['src/a.js'], destination: 'src/' })],
    ])) {
      n = 0;
      await run();
      assert.equal(n, requests, `${name} ${code} cap ${ceilingUsd}`);
    }
  }
});

// ------------------------------------------------------------------ the line under the Model box (the model-check route, then the page's own function on its answer)

const PAGE = readFileSync(new URL('../src/panel/index.html', import.meta.url), 'utf8');
/** one function of the page's own script, verbatim */
function pageFn(/** @type {string} */ name) {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start !== -1, name);
  let depth = 0;
  let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
}
const modelStatusLine = new Function(`${pageFn('reachStatusText')}\n${pageFn('modelStatusLine')}\nreturn modelStatusLine;`)();

/** what the card shows for a row whose Base URL is `baseUrl`: the real route, the real fetch */
async function underTheModelBox(/** @type {string} */ baseUrl) {
  const home = tmp('failed-call-home-');
  writeFileSync(join(home, '.env'), 'ANTHROPIC_API_KEY=fake-not-a-real-key\n', { mode: 0o600 });
  writeFileSync(join(home, 'config.json'), JSON.stringify({ keys: { ANTHROPIC_API_KEY: { shape: 'anthropic-api', baseUrl } }, models: { ANTHROPIC_API_KEY: [{ model: 'claude-sonnet-5', use: true, inPerM: 3, outPerM: 15 }] } }));
  const { port, token, close } = await createPanelServer({ port: 0, env: {}, home, sessionsRoot: tmp('failed-call-sess-') });
  servers.push({ close: () => close() });
  const r = await (await fetch(`http://127.0.0.1:${port}/api/author/model-check?model=claude-sonnet-5`, { headers: { 'x-bareloop-token': token } })).json();
  return { line: modelStatusLine(r, 'claude-sonnet-5'), status: r.reachability.status };
}

test('under the Model box: refused, no such host and dropped each read the exact line, and Start is not blocked', async () => {
  for (const [how, url] of [['refused', await refused()], ['no such host', NO_HOST], ['dropped', (await reset()).url]]) {
    const got = await underTheModelBox(url);
    assert.equal(got.line.text, '[✗] Could not reach the provider. You can still start.', how);
    assert.equal(got.status, 'unreachable', how);
    assert.deepEqual([got.line.keyOk, got.line.ok], [true, false], how);
    const listed = await listModels({ shape: 'anthropic-api', baseUrl: url, key: 'fake-not-a-real-key' });
    assert.equal(/** @type {any} */ (listed).detail, `nothing answering at ${url}/models`, `${how}: the detail is unchanged`);
  }
});

test('under the Model box: a timeout and an HTTP 500 read as before', async () => {
  const slow = http.createServer(() => {});
  const failing = http.createServer((q, res) => { res.writeHead(500); res.end(); });
  for (const s of [slow, failing]) servers.push({ close: () => { s.closeAllConnections(); s.close(); } });
  assert.equal((await underTheModelBox(await listen(slow))).line.text, '[✗] timeout — may be flaky, not blocking');
  assert.equal((await underTheModelBox(await listen(failing))).line.text, '[✗] HTTP 500 — may be flaky, not blocking');
});

// ------------------------------------------------------------------ the cross goes on the step that failed

const stepsOf = (/** @type {any} */ s) => s.state.steps.map((/** @type {any} */ x) => `${x.label}:${x.status}`);
/** the stop and reds the drafting log keeps */
const stopOf = (/** @type {any} */ s) => {
  const e = readFileSync(join(s.state.outDir, 'draft-log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((x) => x.kind === 'step-reds');
  return { stop: e.stop, codes: e.reds.map((/** @type {any} */ r) => r.code) };
};
const lookFailedOn = (/** @type {any} */ s, /** @type {string} */ label) => {
  const last = s.state.steps.at(-1);
  assert.deepEqual([last.label, last.status], [label, 'failed'], stepsOf(s).join(', '));
  assert.equal(last.detail, s.state.error);
  assert.ok(!s.state.steps.some((/** @type {any} */ x) => x.id === 'draft' || x.id === 'listing'), stepsOf(s).join(', '));
};

test('steps, repo job: a refused first look is the failed step; no listing or drafting line', async () => {
  const o = await finished(startRepoDraft(await refused()));
  lookFailedOn(o.s, 'scouting repo');
  assert.deepEqual(stopOf(o.s), { stop: 'precheck', codes: ['scout-absent'] });
  assert.deepEqual(o.calls.map((c) => [c.label, c.costUsd]), REPO_CALLS.map((l) => [l, null]));
});

test('steps, rubric sheet job: a refused look is the failed step; no listing or drafting line', async () => {
  const o = await draft(await refused());
  lookFailedOn(o.s, 'looking at your input');
  assert.equal(o.calls.length, 1);
});

test('steps, an input with nothing in it: no look starts, so the step that read it failed', async () => {
  const o = await draft(await refused(), { name: 'notes.txt', body: '' });
  lookFailedOn(o.s, 'reading input files');
  assert.equal(o.calls.length, 0);
});

test('steps, repo job: an answered-empty first look points no rule at the fence and asks nothing', async () => {
  /** @type {string[]} */ const asked = [];
  const s = http.createServer((q, res) => { let body = ''; q.on('data', (d) => { body += d; }); q.on('end', () => { asked.push(body); res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'claude-sonnet-5', content: [], stop_reason: 'end_turn', usage: { input_tokens: 10, output_tokens: 1 } })); }); });
  const url = await listen(s); servers.push({ close: () => { s.closeAllConnections(); s.close(); } });
  const o = await finished(startRepoDraft(url));
  lookFailedOn(o.s, 'scouting repo');
  assert.equal(o.s.state.pendingAsk, null);
  assert.deepEqual(stopOf(o.s), { stop: 'precheck', codes: ['scout-absent'] });
  assert.deepEqual(o.calls.map((c) => c.label).filter((l) => !/^(review-pick|dest-point|author-scout)/.test(l)), [], 'no call after the look');
  assert.equal(asked.length, o.calls.length, 'every request is one of those calls');
});

test('every absent look: no listing, no fence-point call, no asks, no author phase; the refusal keeps its stop, reds and cost', async () => {
  const repo = smallRepo();
  const spent = { label: 'author-scout', costUsd: 0.01, unpricedRounds: 0 };
  for (const [cause, budgetStop, stop, code] of /** @type {const} */ ([
    ['call-failed', null, 'precheck', 'scout-absent'], ['empty', null, 'precheck', 'scout-absent'], ['unparseable', null, 'precheck', 'scout-absent'], ['not-funded', 'cap-halt', 'cap-halt', 'cap-halt'],
  ])) {
    /** @type {string[]} */ const phases = [];
    let touched = 0;
    const r = /** @type {any} */ (await authorCloseForJob({
      answers: { 1: '1. Make a equal 2\n~ a is 2' }, verdictType: 'green', repoPath: repo, lang: 'js', writeScope: ['src/'],
      jobLines: [{ n: 1, text: 'Make a equal 2', rule: 'a is 2', rules: ['a is 2'] }],
      generate: async () => { touched += 1; return { text: '' }; },
      fenceGenerate: async () => { touched += 1; return { text: '' }; },
      answerQuestions: async () => { touched += 1; return null; },
      scoutFn: async () => ({ state: 'ABSENT', reason: 'x', cause, budgetStop, calls: [spent], raws: [], facts: null }),
      listingFn: async () => { touched += 1; return { stop: null, files: ['package.json', 'src/a.js'], block: '', meta: {} }; },
      onPhase: (name) => { phases.push(name); },
    }));
    assert.deepEqual(phases, ['seed', 'scout', 'scout-done'], cause);
    assert.equal(touched, 0, cause);
    assert.deepEqual([r.ok, r.stop, r.reds.map((/** @type {any} */ x) => x.code)], [false, stop, [code]], cause);
    assert.deepEqual(r.cost.calls, [spent], cause);
  }
});
