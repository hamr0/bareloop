// extractArtifact exit criteria (F2 port requirements #1/#2): fence-robust —
// the first fenced block ANYWHERE is the artifact (prose-wrapped and mid-text
// fences were the F21 instrument caveat); no fence → the trimmed whole text
// (N0 parity, including the unclosed-leading-fence fallback stripFences had);
// nothing extractable → artifact-red material (code null + a named reason),
// never a silent empty write that corrupts the close signal.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractArtifact, priceOf, tallyCalls, capStop, callCasualty } from '../src/text.js';

const CODE = 'export function sum(a, b) { return a + b; }';

test('a clean fenced block extracts verbatim (lang tag stripped)', () => {
  const r = extractArtifact('```js\n' + CODE + '\n```');
  assert.deepEqual(r, { code: CODE, red: null });
});

test('prose-wrapped mid-text fence: ONLY the code survives (the F21 instrument caveat)', () => {
  const r = extractArtifact('Here is the fix you asked for:\n\n```js\n' + CODE + '\n```\n\nHope this helps!');
  assert.deepEqual(r, { code: CODE, red: null });
});

test('multiple fenced blocks: the FIRST is the artifact (deterministic, documented)', () => {
  const r = extractArtifact('```js\n' + CODE + '\n```\nAlternatively:\n```js\nexport const nope = 1;\n```');
  assert.equal(r.code, CODE);
});

test('no fence: the trimmed whole text is the artifact (N0 parity)', () => {
  const r = extractArtifact('  \n' + CODE + '\n\n');
  assert.deepEqual(r, { code: CODE, red: null });
});

test('unclosed leading fence: stripped like stripFences did (N0 parity fallback)', () => {
  const r = extractArtifact('```js\n' + CODE);
  assert.deepEqual(r, { code: CODE, red: null });
});

test('an empty response is artifact-red material, not a silent empty write', () => {
  const r = extractArtifact('   \n  ');
  assert.equal(r.code, null);
  assert.equal(r.red, 'empty response');
});

test('an empty fenced block is artifact-red material', () => {
  const r = extractArtifact('Sure! Here you go:\n```js\n\n```');
  assert.equal(r.code, null);
  assert.equal(r.red, 'empty fenced block');
});

test('null/undefined degrade to artifact-red, never a throw', () => {
  assert.equal(extractArtifact(undefined).red, 'empty response');
  assert.equal(extractArtifact(null).red, 'empty response');
});

// ---- the wrapper-vs-content gate (review 2026-07-13, confirmed by execution):
// a fence is the artifact's WRAPPER only when it opens near the top (the chatty
// preamble shape). A fence buried deep inside an unfenced reply is the
// artifact's OWN content — extracting it truncated a doc-generator module to
// its 2-line example fragment with red:null.

test('an unfenced artifact whose OWN content contains a deep fence pair survives whole — never truncated to the fragment', () => {
  const artifact = [
    '// README generator — renders usage docs for a package',
    "import { name } from './pkg.js';",
    '',
    'export function renderReadme() {',
    '  return `# ${name}',
    '',
    'Usage:',
    '```js',
    "import { thing } from 'pkg';",
    'thing();',
    '```',
    '`;',
    '}',
  ].join('\n');
  const r = extractArtifact(artifact);
  assert.deepEqual(r, { code: artifact, red: null });
});

test('a fence opening past the preamble window is content even when prose precedes it (the documented trade-off)', () => {
  const longPreamble = ['line one', 'line two', 'line three', 'line four', 'line five', 'line six'].join('\n');
  const text = longPreamble + '\n```js\n' + CODE + '\n```';
  const r = extractArtifact(text);
  assert.deepEqual(r, { code: text, red: null }, 'past the window the whole text is the artifact');
});

test('a fence within the preamble window still extracts (chatty wrapper, the F21 case)', () => {
  const text = 'Sure!\nHere is\nthe fix\nyou asked for:\n```js\n' + CODE + '\n```';
  assert.deepEqual(extractArtifact(text), { code: CODE, red: null });
});

// ---- priceOf: the ONE spelling of the F6 honest-null cost read ----
// metrics.costUsd is the honest null when nothing priced; `cost` sums priced
// rounds only, so `?? cost` would launder unpriced into $0 (F6). Four shipped
// call sites collapsed onto this helper — the next priced seam gets no chance
// to re-invent the `?? 0` bug.

test('priceOf: metrics present → its costUsd verbatim, null stays null (the honest unknown)', () => {
  assert.deepEqual(priceOf({ metrics: { costUsd: null, unpricedRounds: 2 }, cost: 0.5 }),
    { costUsd: null, unpricedRounds: 2 });
  assert.deepEqual(priceOf({ metrics: { costUsd: 0.25, unpricedRounds: 0 } }),
    { costUsd: 0.25, unpricedRounds: 0 });
});

test('priceOf: a metrics costUsd of exactly $0 is a real price, never coerced (falsy-zero honesty)', () => {
  assert.deepEqual(priceOf({ metrics: { costUsd: 0, unpricedRounds: 0 }, cost: 0.5 }),
    { costUsd: 0, unpricedRounds: 0 });
});

test('priceOf: no metrics → legacy cost, and no cost at all → the honest null', () => {
  assert.deepEqual(priceOf({ cost: 0.3 }), { costUsd: 0.3, unpricedRounds: 0 });
  assert.deepEqual(priceOf({}), { costUsd: null, unpricedRounds: 0 });
  assert.deepEqual(priceOf(null), { costUsd: null, unpricedRounds: 0 });
});

// ---- tallyCalls + capStop: the ONE money-ceiling predicate ----
// The authoring pipeline meters two populations of paid call (the survey's and
// the declaration's) in two different accumulators. One predicate reads both, so
// "am I over the ceiling?" cannot be answered two ways by two modules — the same
// reason priceOf above exists at all.

test('tallyCalls: priced calls sum, and ONE unpriced call makes the total unknown (F6)', () => {
  assert.deepEqual(tallyCalls([
    { label: 'a', costUsd: 0.03, unpricedRounds: 0 },
    { label: 'b', costUsd: 0.01, unpricedRounds: 0 },
  ]), { costUsd: 0.04, knownUsd: 0.04, spendComplete: true, nullCostCalls: 0, unpricedRounds: 0 });

  const blind = tallyCalls([
    { label: 'a', costUsd: 0.03, unpricedRounds: 0 },
    { label: 'b', costUsd: null, unpricedRounds: 0 },
  ]);
  assert.equal(blind.costUsd, null, 'unknown is reported as unknown, never as the priced half');
  assert.equal(blind.knownUsd, 0.03, 'and the priced half is still stated, explicitly');
  assert.equal(blind.spendComplete, false);
  assert.equal(blind.nullCostCalls, 1);

  const partial = tallyCalls([{ label: 'a', costUsd: 0.03, unpricedRounds: 2 }]);
  assert.equal(partial.costUsd, null, 'a priced call with unpriced ROUNDS is an under-count, not a total');
  assert.equal(partial.unpricedRounds, 2);
});

test('tallyCalls: no calls is a complete $0 — nothing spent is knowable, not unknown', () => {
  assert.deepEqual(tallyCalls([]), { costUsd: 0, knownUsd: 0, spendComplete: true, nullCostCalls: 0, unpricedRounds: 0 });
  assert.deepEqual(tallyCalls(null), { costUsd: 0, knownUsd: 0, spendComplete: true, nullCostCalls: 0, unpricedRounds: 0 });
});

test('capStop: NO ceiling is UNBOUNDED — the predicate never fires, at any spend or any blindness', () => {
  // an absent ceiling is a visible operator choice (the maxWallMs precedent), so
  // there is nothing here to enforce and unpriced spend is merely reported
  assert.equal(capStop({ ceilingUsd: null, knownUsd: 9999, spendComplete: true }), null);
  assert.equal(capStop({ ceilingUsd: undefined, knownUsd: 9999, spendComplete: false }), null);
});

test('capStop: under the ceiling with COMPLETE spend is the only way through', () => {
  assert.equal(capStop({ ceilingUsd: 1, knownUsd: 0, spendComplete: true }), null);
  assert.equal(capStop({ ceilingUsd: 1, knownUsd: 0.999999, spendComplete: true }), null);
});

test('capStop: known spend AT or OVER the ceiling is a cap-halt', () => {
  assert.equal(capStop({ ceilingUsd: 1, knownUsd: 1, spendComplete: true }), 'cap-halt',
    'at the cap is spent — the next call is the one that breaches it');
  assert.equal(capStop({ ceilingUsd: 1, knownUsd: 1.5, spendComplete: true }), 'cap-halt');
  assert.equal(capStop({ ceilingUsd: 0, knownUsd: 0, spendComplete: true }), 'cap-halt',
    'a zero ceiling funds nothing, and says so rather than funding one call');
});

test('capStop: spend that cannot be KNOWN stops on its own axis — unpriced is never $0 (F6)', () => {
  assert.equal(capStop({ ceilingUsd: 1, knownUsd: 0.01, spendComplete: false }), 'pricing-red',
    'a ceiling that cannot see the spend cannot enforce it honestly');
});

test('capStop: a MALFORMED ceiling is an error, never a silent UNBOUNDED (PRD v1.62)', () => {
  // The library seam is the one the CLI's guard cannot cover: `parseCeiling` lives
  // in src/authorreadout.js and the UNBOUNDED banner is printed by the
  // runner, so an adopter calling `authorClose({ceilingUsd: '2.50'})` used to buy
  // a paid pipeline with NOTHING enforcing the ceiling it just set — the advertised
  // ceiling and the enforced ceiling must be the same ceiling, and here they were
  // a number and no number. F6's rule in its ceiling form: unknown is never
  // laundered into "free".
  for (const bad of ['2.50', '', '$5', NaN, Infinity, -Infinity, true, {}, [2.5]]) {
    assert.throws(() => capStop({ ceilingUsd: /** @type {any} */ (bad), knownUsd: 9999, spendComplete: true }),
      /finite number of dollars or null/,
      `${JSON.stringify(bad) ?? String(bad)} must not read as UNBOUNDED`);
  }
});

test('capStop: the guard admits exactly the two legal shapes it always admitted', () => {
  // the contrast that makes the throw above a guard rather than a wall: an
  // EXPLICIT absence is still unbounded, and a finite number still governs
  assert.equal(capStop({ ceilingUsd: null, knownUsd: 9999, spendComplete: true }), null);
  assert.equal(capStop({ ceilingUsd: undefined, knownUsd: 9999, spendComplete: true }), null);
  assert.equal(capStop({ ceilingUsd: 2.5, knownUsd: 0, spendComplete: true }), null);
  assert.equal(capStop({ ceilingUsd: 2.5, knownUsd: 2.5, spendComplete: true }), 'cap-halt');
});

test('capStop: a breach that is CERTAIN outranks a blindness that is not — cap-halt wins', () => {
  // known spend alone is already at the ceiling, so the unknown remainder cannot
  // change the answer; naming this pricing-red would send the operator to price a
  // call when the actual fact is that the money is gone
  assert.equal(capStop({ ceilingUsd: 1, knownUsd: 1.2, spendComplete: false }), 'cap-halt');
});

// ── callCasualty: the ONE predicate for "was this throw a call casualty" ────
//
// F179/F180 (docs/wiki/FINDINGS.md): bare-agent 0.42.0's OpenAIProvider.generate
// used to throw a raw SyntaxError mid-call (a malformed tool-call arguments
// string, JSON.parse with no try/catch) rather than resolve with `{error}`, and
// this predicate used to admit that class too. bare-agent 0.43.0 fixed it
// upstream (BA-27) — no provider bareloop constructs can still throw a JSON
// SyntaxError out of generate() after a billed round, so that branch was
// removed as dead code; the two tests below pin that it stays removed. The
// idle-timeout class remains: `authorscout.js`'s `settled` narrows a rejected
// `loop.run()` to it, and `askStructured` (src/authorflow.js) reuses the same
// predicate for its own generate seam.

test('callCasualty: a HaltError is NEVER admitted — a governance exit is not a transport casualty', async () => {
  const { HaltError } = await import('bare-agent');
  assert.equal(callCasualty(new HaltError('budget exhausted', { rule: 'test-rule' })), null);
});

test('callCasualty: an ETIMEDOUT-coded error is admitted, reason is the message', () => {
  const err = /** @type {any} */ (new Error('idle socket'));
  err.code = 'ETIMEDOUT';
  assert.equal(callCasualty(err), 'idle socket');
});

test('callCasualty: a TimeoutError-named error is admitted even without the ETIMEDOUT code', () => {
  const err = /** @type {any} */ (new Error('total duration deadline'));
  err.name = 'TimeoutError';
  assert.equal(callCasualty(err), 'total duration deadline');
});

test('callCasualty: a JSON-mentioning SyntaxError is NOT admitted (F179 branch removed, bare-agent 0.43.0 fixed BA-27 upstream)', () => {
  const err = new SyntaxError('Unexpected non-whitespace character after JSON at position 5734');
  assert.equal(callCasualty(err), null);
});

test('callCasualty: a SyntaxError whose message does not mention JSON is NOT admitted', () => {
  const err = new SyntaxError('Unexpected token in this is not about json at all');
  assert.equal(callCasualty(err), null, 'a syntax error unrelated to JSON parsing is a programming bug, not a casualty');
});

test('callCasualty: a plain TypeError (a programming bug) is never laundered', () => {
  assert.equal(callCasualty(new TypeError('cannot read property of undefined')), null);
});

test('callCasualty: a plain Error with no matching code/name is never laundered', () => {
  assert.equal(callCasualty(new Error('boom')), null);
});

test('callCasualty: null/undefined/non-error inputs never throw and are never admitted', () => {
  assert.equal(callCasualty(null), null);
  assert.equal(callCasualty(undefined), null);
  assert.equal(callCasualty('a plain string'), null);
  assert.equal(callCasualty({}), null);
});

// ── F217: a dropped connection is a call casualty (REAL shapes off bare-agent 0.49.0's OpenAIProvider) ────

test('callCasualty (F217): node\'s raw ECONNRESET "socket hang up" is admitted, in plain words', () => {
  const err = Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' });
  assert.equal(callCasualty(err), 'the connection to the provider dropped (socket hang up)');
});

test('callCasualty (F217): bare-agent\'s BA-25 body-cut ProviderError (context.bound transport) is admitted', async () => {
  const { ProviderError } = await import('bare-agent');
  const err = new ProviderError('[OpenAIProvider] response stream aborted before the body completed', { retryable: true, context: { bound: 'transport', event: 'aborted' } });
  assert.match(String(callCasualty(err)), /^the connection to the provider dropped \(.*aborted before the body completed\)$/);
});

// F217 re-raised a refused connection; superseded 2026-12-26: it is a failed call like a dropped one
test('callCasualty: a refused connection is admitted; an HTTP-status ProviderError and an unrelated raw code are NOT', async () => {
  const { ProviderError } = await import('bare-agent');
  assert.equal(callCasualty(new ProviderError('[OpenAIProvider] bad key', { status: 401 })), null);
  assert.equal(callCasualty(Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:1'), { code: 'ECONNREFUSED' })), 'connect ECONNREFUSED 127.0.0.1:1');
  assert.equal(callCasualty(Object.assign(new Error('nope'), { code: 'EACCES' })), null);
});

test('extractArtifact on an unclosed fence followed by 200000 characters is linear (the backtracking regex took seconds), and a closed fence still reads', () => {
  const t0 = performance.now();
  assert.deepEqual(extractArtifact('```' + 'a'.repeat(200000) + ' 1'), { code: '1', red: null });
  assert.deepEqual(extractArtifact('```js\nconst a = 1;\n```'), { code: 'const a = 1;', red: null });
  assert.ok(performance.now() - t0 < 300, `took ${performance.now() - t0} ms`);
});
