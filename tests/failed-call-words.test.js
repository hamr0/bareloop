// A call that FAILED (nothing came back) has an unknown cost, so a capped draft stops (`capStop`, unchanged). What the person is TOLD is the provider failure, not "fix the price" (FINDINGS F461).
// A reply that ARRIVED with no price keeps the pricing message. $0: real refused and reset connections on local ports, a local fake server; no model call, no stubbed library seam in the session tests.
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import net from 'node:net';
import http from 'node:http';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSession } from '../src/panel/authorsession.js';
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
import { bookCall, tallyCalls, capStop } from '../src/text.js';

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
  // the input look and the repo scout stop as a failed look, never as pricing (both take a dropped connection; a refused one they rethrow, today and after)
  const dropped = buildRunnerProviders({ providerName: 'anthropic-api', apiKey: 'fake-not-a-real-key', model: 'claude-sonnet-5', baseUrl: (await reset()).url }).provider;
  const look = await runInputLook({ jobLines, texts, inputs, provider: dropped, ceilingUsd: 1, onCall: () => {} });
  assert.equal(look.budgetStop, null);
  assert.equal(look.cause, 'call-failed');
  assert.equal(told(look.calls), ' • the look call failed');
  const scout = await runAuthorScout({ workdir: tmp(), provider: dropped, ceilingUsd: 1, onCall: () => {} });
  assert.equal(scout.cause, 'call-failed');
  assert.equal(told(scout.calls), ' • the survey call failed');
  // the drafter's own book, and a later stage reading a book that holds an earlier failure
  const book = makeCostBook({ ceilingUsd: 1 });
  book.add('confirm', { error: 'connect ECONNREFUSED 127.0.0.1:9' });
  assert.equal(book.capStop(), 'pricing-red');
  assert.equal(told(book.report().calls), ' • connect ECONNREFUSED 127.0.0.1:9', 'a drafting call has no line of its own: the error as the provider stop shows it');
});
