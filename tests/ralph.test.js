// Shell exit criteria, as behavior tests over the public API (spine read back
// as a pure listener). Reference semantics: adaptlearn's M0 suite. The suite
// can fail — the green-path scenario exists so a shell hardwired to red is
// caught, and vice versa.

import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makeSpine } from '../src/spine.js';
import { ralph, runClose, CLOSE_ENV_DENY } from '../src/ralph.js';
import { StallError } from '../src/stall.js';

const noop = () => {};
const dir = mkdtempSync(join(tmpdir(), 'ralph-test-'));
after(() => rmSync(dir, { recursive: true, force: true }));

async function run(name, close, capRuns = 3, middle = noop) {
  const file = join(dir, `${name}.jsonl`);
  const outcome = await ralph({ middle, close, capRuns, emit: makeSpine(file) });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  return { outcome, events };
}

const RED = ['node', '-e', 'console.error("gap: artifact missing"); process.exit(1)'];
const GREEN = ['node', '-e', 'process.exit(0)'];
const BROKEN = [join(dir, 'no-such-close')];

test('noop middle: red every iteration, cap-halt own category, decision-ready escalation', async () => {
  const { outcome, events } = await run('noop-red', RED);
  assert.equal(outcome, 'escalated');
  assert.deepEqual(
    events.filter((e) => e.type === 'close-verdict').map((e) => e.verdict),
    ['needs_revision', 'needs_revision', 'needs_revision'],
  );
  const halt = events.find((e) => e.type === 'cap-halt');
  assert.equal(halt.category, 'cap-halt');
  const esc = events.find((e) => e.type === 'escalation');
  assert.ok(esc.decisionReady);
  assert.equal(esc.category, 'cap-halt');
  assert.ok(esc.options.length >= 2);
  assert.deepEqual(esc.spend, { runs: 3, capRuns: 3 });
  assert.equal(esc.verdicts.length, 3);
  assert.equal(events.at(-1).outcome, 'escalated');
});

test('passing close: green at first iteration, stop-at-first-green, no escalation', async () => {
  const { outcome, events } = await run('green', GREEN);
  assert.equal(outcome, 'green');
  assert.deepEqual(
    events.map((e) => e.type),
    // close-unaudited rides at run-start: GREEN declares no judgment signal, so
    // the record says so out loud (PRD v1.11) rather than trusting exit 0 blindly
    ['run-start', 'close-unaudited', 'iteration-start', 'middle-done', 'close-verdict', 'run-end'],
  );
  assert.equal(events.at(-1).outcome, 'green');
});

test('broken close: failed verdict escalates immediately, never retried', async () => {
  const { outcome, events } = await run('broken', BROKEN);
  assert.equal(outcome, 'escalated');
  assert.equal(events.filter((e) => e.type === 'iteration-start').length, 1);
  const esc = events.find((e) => e.type === 'escalation');
  assert.equal(esc.category, 'broken-close');
  assert.ok(esc.decisionReady);
});

test('gap feeds back to the middle on the next iteration', async () => {
  const gaps = [];
  await run('gap-feedback', RED, 2, (_i, gap) => gaps.push(gap));
  assert.equal(gaps[0], undefined);
  assert.match(gaps[1], /artifact missing/);
});

test('a silent red close still yields a truthy gap (feedback and stall detection stay alive)', async () => {
  const gaps = [];
  await run('silent-red', ['node', '-e', 'process.exit(1)'], 2, (_i, gap) => gaps.push(gap));
  assert.ok(gaps[1], 'gap must be truthy — every consumer guards with `if (gap)`');
  assert.match(gaps[1], /no output/);
});

test('a middle throwing a category named after an Object.prototype member escalates cleanly', async () => {
  const middle = () => {
    const err = new Error('weird category');
    /** @type {any} */ (err).category = 'toString';
    throw err;
  };
  const { outcome, events } = await run('proto-category', GREEN, 3, middle);
  assert.equal(outcome, 'escalated', 'must escalate, never crash inside the escalation path');
  const esc = events.find((e) => e.type === 'escalation');
  assert.ok(esc, 'escalation event reached the spine');
  assert.ok(esc.decisionReady);
  assert.match(esc.decision, /middle itself broke/, 'unknown category falls back to the generic decision');
});

// F66/W2 — a stall inside a step's middle is a GOVERNANCE stop, not a broken
// harness: the watchdog gave up on a model that stopped producing rounds, and
// the socket never failed. Thrown as the REAL StallError the worker path throws
// (`w.ask` → categorize → here), so this couples to the production category, not
// to a hand-stamped fixture. Falling through to the default decision would send
// a human to fix an interpreter that did nothing wrong — the same rule
// `step-variance` and `wall-halt` already carry.
test('a stall inside the middle escalates as a stall — never as a broken interpreter', async () => {
  const middle = () => { throw new StallError('no round completed for 300s, 3 times in this step — not reissuing again', 3); };
  const { outcome, events } = await run('step-stalled', GREEN, 3, middle);
  assert.equal(outcome, 'escalated');
  const esc = events.find((e) => e.type === 'escalation');
  assert.equal(esc.category, 'step-stalled');
  assert.ok(esc.decisionReady);
  assert.match(esc.decision, /stopped producing rounds/, 'the decision names the stall');
  assert.doesNotMatch(esc.decision, /middle itself broke/, 'never blame the interpreter for a provider stall');
  assert.ok(esc.options.some((/** @type {string} */ o) => /replan/.test(o)), 'the replan lever is offered — this category is a replan trigger');
  assert.equal(esc.lib, 'bare-agent', 'the throw-site attribution survives the relay');
});

test('a middle that fixes the world by iteration 2 closes green under the same cap', async () => {
  const flag = join(dir, 'fixed-marker');
  const close = ['node', '-e', `require('node:fs').existsSync(${JSON.stringify(flag)}) ? process.exit(0) : process.exit(1)`];
  const middle = (i) => { if (i === 2) writeFileSync(flag, 'green'); };
  const { outcome, events } = await run('recovers', close, 3, middle);
  assert.equal(outcome, 'green');
  assert.equal(events.at(-1).iterations, 2);
});

test('a real node --test close reds under the test runner (NODE_TEST_CONTEXT strip is load-bearing)', async () => {
  // Confound check: this test only proves the strip if the hazard is present here.
  // adaptlearn verified 2026-07-08: with NODE_TEST_CONTEXT set, a failing
  // `node --test` exits 0 — a fake green, the only real failure (design law #8).
  assert.ok(process.env.NODE_TEST_CONTEXT, 'runner must set NODE_TEST_CONTEXT or this test is vacuous');
  const failing = join(dir, 'failing-close.js');
  writeFileSync(failing, `
    const { test } = require('node:test');
    const assert = require('node:assert');
    test('close red', () => { assert.equal(1, 2); });
  `);
  const { outcome, events } = await run('real-close-red', ['node', '--test', failing], 1);
  assert.equal(outcome, 'escalated', 'a failing real close must red, never fake-green');
  assert.equal(events.find((e) => e.type === 'close-verdict').verdict, 'needs_revision');
});

// ---- the close child runs WORKER-AUTHORED code (pytest/npm test/tsc execute
// whatever the worker just wrote), so the operator's credentials have no
// business being readable there. Operator ruling: "strip it when unnecessary,
// minimize unneeded exposure." These tests read the CHILD's own environment
// back out — the only instrument that can see what the child actually got. ----

/** A close that reports which of the named vars its own process can see, plus
 * whether PATH/HOME survived. `keep` is the over-strip control: names that must
 * ALL still be there. Exits 1 so the report rides out as the gap. */
const envProbe = (/** @type {string[]} */ names, /** @type {string[]} */ keep = []) => ['node', '-e',
  `const want=${JSON.stringify(names)}; const keep=${JSON.stringify(keep)};`
  + 'console.log("SEEN=" + want.filter((k) => k in process.env).join(","));'
  + 'console.log("LOST=" + keep.filter((k) => !(k in process.env)).join(","));'
  + 'console.log("PATH=" + (process.env.PATH ? 1 : 0) + " HOME=" + (process.env.HOME ? 1 : 0));'
  + 'console.log("BENIGN=" + (process.env.BARELOOP_TEST_BENIGN ?? "")); process.exit(1)'];

/** Set vars in THIS process, run fn, always restore. The parent must really
 * hold them or the test is vacuous — asserted inside. */
async function withParentEnv(/** @type {Record<string,string>} */ vars, /** @type {() => Promise<any>} */ fn) {
  const prior = Object.fromEntries(Object.keys(vars).map((k) => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(prior)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
}

test('the close child cannot read the operator\'s credentials — explicit names, AWS_*, and the name-shape rule', async () => {
  const planted = {
    // the explicit knowns
    ANTHROPIC_API_KEY: 'sk-ant-test', OPENAI_API_KEY: 'sk-openai-test', GEMINI_API_KEY: 'g-test',
    GOOGLE_API_KEY: 'g2-test', ANTHROPIC_AUTH_TOKEN: 'at-test', GITHUB_TOKEN: 'ghp-test',
    GH_TOKEN: 'gh-test', NPM_TOKEN: 'npm-test',
    // the AWS_* prefix class (neither name matches the shape rule)
    AWS_ACCESS_KEY_ID: 'AKIATEST', AWS_SESSION_TOKEN: 'aws-sess',
    // the name-shape rule, on names no literal list would ever hold
    ACME_INTERNAL_API_KEY: 'acme', VAULT_SECRET: 'v', SOME_SERVICE_TOKEN: 't',
    DB_PASSWORD: 'p', GOOGLE_APPLICATION_CREDENTIALS: '/tmp/creds.json', MY_CREDENTIAL: 'c',
    // the credential spellings the shape rule CANNOT see — no `_`-bounded suffix
    // (measured surviving into the child; operator ruling 2026-07-31, "add")
    PGPASSWORD: 'pg', PGPASSFILE: '/tmp/.pgpass', PGSSLKEY: '/tmp/client.key',
    MYSQL_PWD: 'my', REDISCLI_AUTH: 'r',
    STRIPE_KEY: 'sk_test', STRIPE_SECRET_KEY: 'sk_live',
    SSH_PRIVATE_KEY: '-----BEGIN', PRIVATE_KEY: '-----BEGIN', SECRET_KEY: 'django',
    TOKEN: 't', SECRET: 's', API_KEY: 'k', PASSWORD: 'p', PASSWD: 'p',
    // the control: a benign var with no credential shape must still reach the close
    BARELOOP_TEST_BENIGN: 'kept',
  };
  // the over-strip control: connection CONFIG and near-miss names are not
  // credentials and must survive (the exact-name match is what keeps them).
  const benign = {
    PGHOST: 'localhost', PGUSER: 'postgres', PGDATABASE: 'app', MYSQL_HOST: 'localhost',
    TOKENIZERS_PARALLELISM: 'false', SECRETS_DIR: '/run/secrets', API_KEYS_PATH: '/tmp/k',
  };
  await withParentEnv({ ...planted, ...benign }, async () => {
    const names = Object.keys(planted).filter((k) => k !== 'BARELOOP_TEST_BENIGN');
    const keep = Object.keys(benign);
    // confound check: the hazard must be present in THIS process or the test is vacuous
    assert.ok(names.every((k) => k in process.env), 'the parent must hold every planted var');
    const v = await runClose(envProbe(names, keep));
    assert.equal(v.verdict, 'needs_revision');
    assert.match(v.gap, /^SEEN=$/m, `no credential-shaped var may reach the close child — got: ${v.gap}`);
    assert.match(v.gap, /^LOST=$/m, `config and near-miss names are not credentials — got: ${v.gap}`);
    assert.match(v.gap, /^PATH=1 HOME=1$/m, 'PATH and HOME are what a close needs to RUN — they survive');
    assert.match(v.gap, /^BENIGN=kept$/m, 'a benign var still reaches the close (the strip is a denylist, not an allowlist)');
  });
});

test('the strip is the child\'s, not the parent\'s — the operator\'s own process keeps its key', async () => {
  await withParentEnv({ ANTHROPIC_API_KEY: 'sk-ant-test' }, async () => {
    await runClose(GREEN);
    assert.equal(process.env.ANTHROPIC_API_KEY, 'sk-ant-test', 'bare-agent needs the key — runClose must never mutate the host env');
  });
});

test('CLOSE_ENV_DENY is frozen and its shape rule is stateless (reuse across names is safe)', () => {
  assert.ok(Object.isFrozen(CLOSE_ENV_DENY));
  assert.equal(CLOSE_ENV_DENY.shape.global, false, 'a /g regex would make .test stateful and skip every other name');
  assert.ok(CLOSE_ENV_DENY.shape.test('X_TOKEN') && CLOSE_ENV_DENY.shape.test('X_TOKEN'), 'repeat reads agree');
  assert.equal(CLOSE_ENV_DENY.shape.test('PATH'), false);
  assert.equal(CLOSE_ENV_DENY.shape.test('NODE_OPTIONS'), false);
});

test('spine: seq monotonic from 1, ts stamped last on every event', async () => {
  const { events } = await run('spine-shape', RED, 2);
  events.forEach((e, i) => {
    assert.equal(e.seq, i + 1);
    assert.equal(Object.keys(e).at(-1), 'ts');
    assert.ok(!Number.isNaN(Date.parse(e.ts)));
  });
});

test('spine: reserved envelope keys (type/seq/ts) cannot be overridden by a spread payload', () => {
  const emit = makeSpine(join(dir, 'reserved.jsonl'));
  const ev = emit('honest', { type: 'evil', seq: 999, ts: 'evil', keep: 1 });
  assert.equal(ev.type, 'honest', 'payload type must not relabel the event');
  assert.equal(ev.seq, 1, 'payload seq must not break monotonicity');
  assert.equal(ev.keep, 1, 'non-reserved payload keys pass through');
  assert.equal(Object.keys(ev).at(-1), 'ts', 'ts stays the final key');
  assert.ok(!Number.isNaN(Date.parse(ev.ts)), 'ts is the spine\'s stamp, not the payload\'s');
});

// ---- secrets never enter the spine (hard line): the shell scrubs close output
// at the SOURCE, before gap becomes a spine event or a worker prompt. The
// redactor is INJECTED (ralph stays stdlib-only); default is identity. ----

test('runClose scrubs a secret from the gap via the injected redactor, before it is returned', async () => {
  const close = ['node', '-e', 'console.error("GET 401 Authorization: Bearer " + "sk-" + "ant-abcdefghijklmnop"); process.exit(1)'];
  const redact = (x) => String(x).replace(/Bearer\s+sk-[\w-]+/g, 'Bearer [REDACTED]');
  const v = await runClose(close, redact);
  assert.equal(v.verdict, 'needs_revision');
  assert.ok(!v.gap.includes('sk-ant'), 'the token never survives into the gap');
  assert.ok(v.gap.includes('[REDACTED]'));
});

test('runClose default redactor is identity — a benign gap is byte-identical (V4: the shell does not summarize)', async () => {
  const close = ['node', '-e', 'console.error("AssertionError: 5 !== 6"); process.exit(1)'];
  const v = await runClose(close);
  assert.equal(v.gap.trimEnd(), 'AssertionError: 5 !== 6');
});

// ─── F68: the close runner must not freeze the loop it reports to ────────────
// Measured before the fix, on this exact harness: a 2.0s close let 2 ticks of a
// 25ms interval through and blocked the loop for 2045ms — the whole close. That
// is the shipped defect (9 lag records in one green run, worst 74.3s, each one
// bracketing a close). While it held, the F66 stall fuse's timers could not fire
// and every in-flight instrument shared the freeze. The assertions below are the
// same measurement with the sign flipped.

test('F68: the host event loop keeps running while a close runs — the arbiter no longer freezes the instruments watching it', async () => {
  const SLOW = ['node', '-e', 'setTimeout(() => { console.log("judged"); }, 1200)'];
  let last = Date.now();
  let worstGap = 0, ticks = 0;
  const ticker = setInterval(() => {
    const now = Date.now();
    worstGap = Math.max(worstGap, now - last);
    last = now;
    ticks += 1;
  }, 25);
  const t0 = Date.now();
  const v = await runClose(SLOW);
  const closeMs = Date.now() - t0;
  clearInterval(ticker);

  assert.equal(v.verdict, 'satisfied', 'the close still rendered its verdict — this measures the wait, not the semantics');
  assert.ok(closeMs >= 1200, `precondition: the close really took its time (${closeMs}ms) — otherwise there was nothing to block`);
  // Generous by design (a loaded CI box is slow): the defect blocked for the FULL
  // duration, so anything near the close's own length is the freeze coming back.
  assert.ok(worstGap < closeMs / 3, `the loop stayed alive: worst inter-tick gap ${worstGap}ms against a ${closeMs}ms close`);
  assert.ok(ticks > 10, `the ticker kept ticking through the close (${ticks} ticks; the sync runner allowed 2)`);
});

test('F68: a close that reads stdin sees EOF, exactly as it did under the sync runner — it never blocks on an idle pipe', async () => {
  // spawnSync hands the child an immediately-closed stdin. An async spawn leaves
  // the pipe OPEN by default, so a close reading stdin would hang to the timeout —
  // a silent behaviour change in the arbiter. This pins the EOF.
  const READS_STDIN = ['node', '-e',
    'let n = 0; process.stdin.on("data", (c) => { n += c.length; });'
    + 'process.stdin.on("end", () => { console.log("tests 3 (stdin EOF after " + n + " bytes)"); process.exit(0); });'];
  const v = await runClose(READS_STDIN, undefined, { timeoutMs: 4000, judged: { pattern: '^tests (\\d+)', min: 3 } });
  assert.equal(v.verdict, 'satisfied', 'the close reached EOF and judged — never timed out');
  assert.equal(v.judgedCount, 3);
});

test('F68: output past the 1 MiB per-stream ceiling stays a FAULT, not a red on truncated output (spawnSync\'s maxBuffer, kept)', async () => {
  // The old runner returned ENOBUFS through `error`, which runClose reads as
  // `failed` → broken-close. Collecting an unbounded stream instead would turn an
  // over-long close into a needs_revision judged on a truncated tail — a verdict
  // rendered on output nobody can trust. The ceiling is preserved deliberately.
  const HUGE = ['node', '-e', 'process.exitCode = 1; process.stdout.write("x".repeat(3 * 1024 * 1024) + "\\nTAIL\\n");'];
  const v = await runClose(HUGE);
  assert.equal(v.verdict, 'failed', 'over the ceiling is an instrument stop, never a judged red');
  assert.match(v.detail, /ENOBUFS/, 'and it says which ceiling it hit');

  // The ceiling is PER STREAM, as spawnSync's is — a close that dumps its flood to
  // stderr must not slip past a stdout-only guard.
  const HUGE_ERR = ['node', '-e', 'process.exitCode = 1; process.stderr.write("y".repeat(2 * 1024 * 1024));'];
  assert.equal((await runClose(HUGE_ERR)).verdict, 'failed', 'stderr has its own ceiling, not a shared one');

  const under = ['node', '-e', 'process.exitCode = 1; process.stdout.write("x".repeat(512 * 1024) + "\\nAssertionError: THE-REAL-CAUSE\\n");'];
  const ok = await runClose(under);
  assert.equal(ok.verdict, 'needs_revision', 'and a big-but-legal stream still judges normally');
  assert.match(ok.gap, /THE-REAL-CAUSE/, 'with its tail intact — half a megabyte is collected whole');
});

test('F68: a multi-byte close stream is decoded ONCE, whole — a character straddling a chunk boundary is not mangled', async () => {
  // The runner now collects raw chunks off a stream instead of being handed one
  // decoded string. Decoding PER CHUNK turns any character straddling a chunk
  // boundary into replacement characters — and the judged pattern and gapKeep both
  // read that text, so the corruption would land in the arbiter's own reading.
  // The child splits ONE character across two writes deliberately: a bulk-stream
  // version of this test proves nothing, because the 64KB boundary lands in the
  // elided middle of the gap where no assertion can see it (a smoke test in
  // disguise). Small output, no bounding, corruption in plain view.
  const SPLIT = ['node', '-e',
    'const b = Buffer.from("中".repeat(4) + " AssertionError: MULTIBYTE-INTACT\\n");'
    + 'process.stdout.write(b.subarray(0, 4));' // 4 bytes = one whole 中 + one byte of the next
    + 'setTimeout(() => { process.stdout.write(b.subarray(4)); process.exit(1); }, 80);'];
  const v = await runClose(SPLIT);
  assert.equal(v.verdict, 'needs_revision');
  assert.ok(v.gap.length < 400, 'precondition: short enough that the gap is the WHOLE stream — nothing is elided');
  assert.ok(!v.gap.includes('�'), 'no replacement characters — the chunks were concatenated before decoding');
  assert.match(v.gap, /^中{4} AssertionError: MULTIBYTE-INTACT$/m, 'every character survives the boundary intact');
});

test('F71: a FROZEN host loop mid-close never shortens the capture — a close bigger than a pipe is still read whole', async () => {
  // The price of the async runner: the reader shares the host's event loop, so a
  // frozen loop stops draining the child's pipe. Once the drain stalls, the close's
  // own writes queue inside ITS process — and node DROPS whatever is still queued
  // when a child calls `process.exit()`. The parent then sees a clean EOF, a real
  // exit code and no fault, so a short capture is indistinguishable from a short
  // close: the gap silently loses its failure names (F28, nondeterministically).
  // Measured on this box, 300KB of close output behind a 50ms freeze: ending
  // `process.exit(1)` loses the tail 6/6 (8,490 of 304,903 bytes captured; the child
  // reports `pendingBytes=296413` on its way out), ending `process.exitCode = 1`
  // loses 0/30 at every freeze length. The threshold is ~16KB of output plus a ≥50ms
  // freeze (8/8 lost); ≤5KB is immune 0/8 at every freeze. spawnSync — whose reader
  // CANNOT stall — loses 0/6 on the same 32KB close and 1/6 on the 300KB one, so the
  // rewrite widened this window rather than opening it.
  // This pins the half the runner owns: past the pipe's 64KB capacity, with the loop
  // frozen mid-capture, a close that exits cleanly is captured WHOLE. (Mutation-
  // checked: it kills a reader that caps its accumulation at 64KB, 4/4. It does NOT
  // kill resolving on `exit` instead of `close`, nor a late-attached data listener —
  // both measured lossless in this shape, so neither is claimed.)
  const BIG = ['node', '-e',
    "for (let i = 0; i < 6000; i++) console.log('line ' + i + ' ' + '.'.repeat(40));"
    + "console.log('SENTINEL-END'); process.exitCode = 1"];
  // freeze the host loop 300ms while the close is mid-stream (F68's own defect shape)
  setTimeout(() => { const t = Date.now(); while (Date.now() - t < 300) { /* burn */ } }, 30);
  const v = await runClose(BIG);
  assert.equal(v.verdict, 'needs_revision', 'a legal 300KB stream still judges normally');
  assert.match(v.gap, /SENTINEL-END/,
    'the close\'s LAST line arrived — writes are ordered, so the sentinel is present only if every byte was captured');
});

// ---- N2 queue: close timeout as an option; tail-biased gap bound ----

// NOTE: the two tests that lived here pinned `timeout → failed → broken-close`.
// That pooling IS the F25/Z-2 collapse — "cannot run" and "did not finish
// judging" need opposite human decisions. Their surviving assertions (a timeout
// terminates rather than hangs, and is never retried) moved into the
// close-timeout tests in the forbidden-zone block below.

test('the gap bound is tail-biased: the error at the END of long output survives (the assertion diff lives there)', async () => {
  const close = ['node', '-e', 'console.error("x".repeat(3000) + "\\nAssertionError: THE-REAL-CAUSE"); process.exit(1)'];
  const v = await runClose(close);
  assert.equal(v.verdict, 'needs_revision');
  assert.ok(v.gap.includes('THE-REAL-CAUSE'), 'the tail is the useful part — it must survive the bound');
  assert.ok(v.gap.includes('x'.repeat(100)), 'a head sample survives too (what ran)');
  assert.ok(v.gap.length <= 2100, `bounded (got ${v.gap.length})`);
});

test('redaction happens BEFORE the tail-biased bound: a token near the end never survives', async () => {
  const close = ['node', '-e', 'console.error("x".repeat(2500) + " Bearer " + "sk-" + "tail0123456789abcdef end"); process.exit(1)'];
  const redact = (x) => String(x).replace(/sk-[\w-]+/g, '[REDACTED]');
  const v = await runClose(close, redact);
  assert.ok(!v.gap.includes('sk-tail'), 'the tail token never survives');
  assert.ok(v.gap.includes('[REDACTED]'), 'the tail was included (bias) and scrubbed (order)');
});

test('ralph threads the redactor into runClose so the spine close-verdict carries no secret', async () => {
  const file = join(dir, 'scrub.jsonl');
  // token built at runtime so it is NOT literal in the argv (run-start emits close.join(' ');
  // a real close argv comes from the validator-swept job spec and cannot carry a secret)
  const close = ['node', '-e', 'console.error("Bearer " + "sk-" + "live0123456789abcdef"); process.exit(1)'];
  const redact = (x) => String(x).replace(/sk-[\w-]+/g, '[REDACTED]');
  await ralph({ middle: noop, close, capRuns: 1, emit: makeSpine(file), redact });
  const raw = readFileSync(file, 'utf8');
  assert.ok(!raw.includes('sk-live'), 'no token anywhere on the spine');
  const cv = raw.trimEnd().split('\n').map((l) => JSON.parse(l)).find((e) => e.type === 'close-verdict');
  assert.ok(cv.gap.includes('[REDACTED]'));
});

// ---- the close runs where the WORK is (F8, found by the real job #1 run) ----
// A close is a command in a repository: `npm test`, `make check`, `./gradlew test`
// — every one of them is cwd-relative. Run it in the wrong directory and the
// arbiter judges the wrong tree; exit-code-is-truth becomes exit-code-of-something-
// else-is-truth. The old suite could never catch this: every test close named an
// ABSOLUTE path, so cwd never mattered.

test('runClose executes the close in the given cwd — a cwd-relative close judges THAT tree, not the runner\'s', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'close-cwd-'));
  after(() => rmSync(repo, { recursive: true, force: true }));
  writeFileSync(join(repo, 'check.mjs'), 'process.exit(0)');           // greens ONLY from inside repo
  const elsewhere = mkdtempSync(join(tmpdir(), 'close-cwd-other-'));
  after(() => rmSync(elsewhere, { recursive: true, force: true }));
  writeFileSync(join(elsewhere, 'check.mjs'), 'process.exit(1)');      // the same relative name, red

  const green = await runClose(['node', 'check.mjs'], undefined, { cwd: repo });
  assert.equal(green.verdict, 'satisfied', 'the close ran inside the workdir');

  const red = await runClose(['node', 'check.mjs'], undefined, { cwd: elsewhere });
  assert.equal(red.verdict, 'needs_revision', 'the SAME argv reds in the other tree — cwd is load-bearing');
});

test('ralph threads cwd to every close it runs — the arbiter never judges another repository', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'ralph-cwd-'));
  after(() => rmSync(repo, { recursive: true, force: true }));
  writeFileSync(join(repo, 'check.mjs'), 'process.exit(1)'); // red until the middle fixes it
  const file = join(dir, 'ralph-cwd.jsonl');
  const middle = () => writeFileSync(join(repo, 'check.mjs'), 'process.exit(0)');
  const outcome = await ralph({ middle, close: ['node', 'check.mjs'], capRuns: 2, emit: makeSpine(file), cwd: repo });
  assert.equal(outcome, 'green', 'the close saw the middle\'s work because it ran where the work is');
});

// ─── The forbidden zone (PRD v1.11 / F17, from adaptlearn F25) ───────────────
// The bands are clean green (exit == expect, judgment rendered) and clean red
// (exit != expect, judgment rendered). EVERYTHING ELSE rendered no judgment and
// is therefore NOT a verdict — it escalates by its own name and is NEVER retried
// (retrying a broken arbiter is the §5b violation adaptlearn found live).

const KILLED = ['node', '-e', 'process.kill(process.pid,"SIGKILL")'];
const HANGS = ['node', '-e', 'setTimeout(()=>{}, 30000)'];
// prints its own judged count to STDOUT while the gap comes from STDERR
const judgedClose = (n, exit) => ['node', '-e', `console.log("tests ${n}"); console.error("gap: three recall tests failed"); process.exit(${exit})`];
const JUDGED = { pattern: '^tests (\\d+)$', min: 3 };

test('close killed by signal: no judgment rendered — its own verdict, never a red', async () => {
  const v = await runClose(KILLED);
  assert.equal(v.verdict, 'killed', 'a signal death is not a failing test suite');
  assert.equal(v.signal, 'SIGKILL');
});

test('ralph escalates close-killed immediately and NEVER retries the broken arbiter', async () => {
  const { outcome, events } = await run('killed', KILLED, 3);
  assert.equal(outcome, 'escalated');
  const esc = events.find((e) => e.type === 'escalation');
  assert.equal(esc.category, 'close-killed');
  assert.equal(esc.decisionReady, true);
  assert.equal(events.filter((e) => e.type === 'iteration-start').length, 1, 'one iteration — the cap was NOT burned against a dead judge');
});

test('close timeout: "did not finish judging" is its own verdict, distinct from "cannot run"', async () => {
  const v = await runClose(HANGS, undefined, { timeoutMs: 300 }); // would hold the event loop 30s — terminates, never hangs
  assert.equal(v.verdict, 'timed-out', 'not pooled into failed/broken-close — the fixes differ');
  assert.match(v.detail, /never finished judging/i, 'the detail says what it is: no judgment, not a failure');
  const broken = await runClose(BROKEN);
  assert.equal(broken.verdict, 'failed', 'a missing binary is still cannot-run — the two are NOT one bucket');
});

// A close that TRAPS SIGTERM (a test runner installing its own handler, a shell
// wrapper swallowing it) answers the deadline's polite request with silence. With
// SIGTERM as the only lever there is no second deadline, so the promise stays
// pending FOREVER and the whole run hangs on the out-of-process watchdog. The
// deadline must be able to end the child it cannot persuade.
// A shell and `exec`, not node: the trap must be armed before the deadline, and node's
// own startup took longer than 1500ms on a loaded machine, so SIGTERM killed the child
// before it could refuse. An ignored signal stays ignored across `exec`, and there is
// one process, so SIGKILL on it closes the pipes.
const IGNORES_SIGTERM = ['sh', '-c', "trap '' TERM; exec sleep 40"];
// The deadline is 1500ms deliberately, NOT the 300ms the tests above use: a signal that
// lands before the child has armed its trap is killed by the DEFAULT action.
const TRAP_DEADLINE_MS = 1500;

test('close timeout on a SIGTERM-trapping close still RESOLVES — SIGKILL follows the grace, the promise is never left pending', { timeout: 30_000 }, async () => {
  const t0 = Date.now();
  const v = await runClose(IGNORES_SIGTERM, undefined, { timeoutMs: TRAP_DEADLINE_MS });
  const ms = Date.now() - t0;
  assert.equal(v.verdict, 'timed-out', 'first fault still wins: the deadline named the outcome, the kill only enforced it');
  assert.match(v.detail, /never finished judging/i);
  // Precondition, against the boot race above: the trap really held, so SIGTERM
  // alone did NOT end this child — the escalation is what did. (Couples to
  // CLOSE_KILL_GRACE_MS being >= 1s; if that shrinks, this bound moves with it.)
  assert.ok(ms >= TRAP_DEADLINE_MS + 1000, `precondition: SIGTERM was refused and the grace ran (${ms}ms)`);
  // Unfixed this never returns at all — the test-level guard above is what ends
  // the run. Fixed: deadline + CLOSE_KILL_GRACE_MS + slack for a loaded box.
  assert.ok(ms < 15_000, `the close was ended, not waited on (${ms}ms)`);
});

test('ralph escalates close-timeout by its own name, with raise-the-timeout among the options', async () => {
  const file = join(dir, 'timeout.jsonl');
  const outcome = await ralph({ middle: noop, close: HANGS, capRuns: 3, emit: makeSpine(file), closeTimeoutMs: 300 });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'escalated');
  const esc = events.find((e) => e.type === 'escalation');
  assert.equal(esc.category, 'close-timeout');
  assert.ok(esc.options.some((/** @type {string} */ o) => /timeout/i.test(o)), 'the decision names the timeout lever');
  assert.equal(events.filter((e) => e.type === 'iteration-start').length, 1, 'never retried — a judge that cannot answer is not re-asked');
});

test('CONTROL — an honest red that DID render judgment passes the floor and stays a plain red', async () => {
  const v = await runClose(judgedClose(391, 1), undefined, { judged: JUDGED });
  assert.equal(v.verdict, 'needs_revision', 'the floor must not over-trigger on a real red');
  assert.equal(v.judgedCount, 391);
  assert.match(v.gap, /three recall tests failed/);
});

test('close-crashed: exit says red but nothing was judged — a crash, not a verdict', async () => {
  const v = await runClose(judgedClose(1, 1), undefined, { judged: JUDGED });
  assert.equal(v.verdict, 'crashed', 'judged 1 of a declared floor of 3 — the suite died at load');
  assert.equal(v.judgedCount, 1);
});

test('close-crashed on GREEN too: exit 0 having judged nothing is a FAKE GREEN (law #8)', async () => {
  const v = await runClose(judgedClose(0, 0), undefined, { judged: JUDGED });
  assert.equal(v.verdict, 'crashed', 'a green that judged nothing is the only real failure there is');
  assert.notEqual(v.verdict, 'satisfied');
});

test('ralph escalates close-crashed immediately — a crashed judge is never retried', async () => {
  const file = join(dir, 'crashed.jsonl');
  const outcome = await ralph({ middle: noop, close: judgedClose(0, 1), capRuns: 3, emit: makeSpine(file), judged: JUDGED });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'escalated');
  assert.equal(events.find((e) => e.type === 'escalation').category, 'close-crashed');
  assert.equal(events.filter((e) => e.type === 'iteration-start').length, 1);
});

test('no judged block: the close still works, and the blind spot is NAMED on the record', async () => {
  const v = await runClose(judgedClose(391, 1));
  assert.equal(v.verdict, 'needs_revision');
  assert.equal(v.unaudited, true, 'the hole is stamped, not hidden — an unaudited close cannot detect a crash');
  const audited = await runClose(judgedClose(391, 1), undefined, { judged: JUDGED });
  assert.ok(!audited.unaudited, 'a declared floor is audited');
});

test('a judged pattern that matches nothing is a crash, not a silent pass', async () => {
  const v = await runClose(['node', '-e', 'console.log("no counts here"); process.exit(0)'], undefined, { judged: JUDGED });
  assert.equal(v.verdict, 'crashed');
  assert.equal(v.judgedCount, null, 'honest null: no number was rendered (F6 convention)');
});

test('close.expect is HONORED: a close whose declared success is exit 1 greens on exit 1', async () => {
  assert.equal((await runClose(['node', '-e', 'process.exit(1)'], undefined, { expect: 1 })).verdict, 'satisfied');
  assert.equal((await runClose(['node', '-e', 'process.exit(0)'], undefined, { expect: 1 })).verdict, 'needs_revision',
    'and exit 0 is the RED — the arbiter judges against the signed number, not against 0');
});

test('the judged count is read from a REDACTED stream — a secret in the close output never rides the count', async () => {
  const close = ['node', '-e', 'console.log("tests 391"); console.error("sk-ant-api03-AAAABBBBCCCCDDDDEEEEFFFFGGGGHHHHIIIIJJJJKKKKLLLLMMMM"); process.exit(1)'];
  const v = await runClose(close, (s) => s.replace(/sk-ant-[A-Za-z0-9-]+/g, '[redacted]'), { judged: JUDGED });
  assert.equal(v.judgedCount, 391);
  assert.doesNotMatch(v.gap, /sk-ant-api03/);
});

// ─── worker-crash attribution (F32, from battery pass 1 / F31) ──────────────
// A crash is not a verdict (F17) — but battery pass 1 measured that 4 of 7 rows
// crashed the close because of the WORKER'S OWN EDIT, and the forbidden zone
// escalated every one without ever telling the worker. With a clean precheck
// baseline (run.js escalates a crash-at-precheck before tokens), a crash that
// follows worker writes is the worker's broken edit: the most recoverable red
// there is. Attribution is INJECTED (`workerWrites`, answered by the runner from
// the gate audit); no seam or zero writes keeps the old behavior: escalate.

test('F32: a close crash AFTER worker writes is worker-crash — fed back as a gap, retried, recoverable to green', async () => {
  const state = join(dir, 'wc-state');
  writeFileSync(state, 'pristine');
  // crashes under the judged floor while the "edit" is broken; judges honestly once fixed
  const close = ['node', '-e', `const s=require('node:fs').readFileSync(${JSON.stringify(state)},'utf8').trim(); if(s==="broken"){console.log("tests 1");process.exit(1)} console.log("tests 3"); process.exit(0)`];
  const file = join(dir, 'worker-crash-recovers.jsonl');
  /** @type {(string|undefined)[]} */
  const gaps = [];
  const middle = (/** @type {number} */ i, /** @type {string|undefined} */ gap) => {
    gaps.push(gap);
    writeFileSync(state, i === 1 ? 'broken' : 'fixed');
  };
  const outcome = await ralph({
    middle, close, capRuns: 3, emit: makeSpine(file), judged: JUDGED,
    workerWrites: () => [state], // the runner's answer from the gate audit: the worker wrote this
  });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'green', 'the crash was the worker\'s own edit — recoverable, and recovered');
  assert.equal(events.filter((e) => e.type === 'iteration-start').length, 2, 'the run CONTINUED past the crash');
  const wc = events.find((e) => e.type === 'worker-crash');
  assert.ok(wc, 'the attribution is a visible spine record');
  assert.equal(wc.category, 'worker-crash');
  assert.ok(wc.files.includes(state), 'the record names the files the worker touched');
  assert.match(String(gaps[1]), /crashed/i, 'the worker is TOLD its edit crashed the suite');
  assert.ok(String(gaps[1]).includes(state), 'and WHICH files it wrote');
  assert.ok(!events.some((e) => e.type === 'escalation'), 'no escalation — this red never was decision-ready');
});

test('F32 control: a crash with ZERO worker writes stays an instrument stop — close-crashed, never retried', async () => {
  const file = join(dir, 'worker-crash-zero-writes.jsonl');
  const outcome = await ralph({
    middle: noop, close: judgedClose(1, 1), capRuns: 3, emit: makeSpine(file), judged: JUDGED,
    workerWrites: () => [], // the audit has no writes: the worker did not do this
  });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'escalated');
  assert.equal(events.find((e) => e.type === 'escalation').category, 'close-crashed');
  assert.equal(events.filter((e) => e.type === 'iteration-start').length, 1, 'an instrument crash is never retried');
  assert.ok(!events.some((e) => e.type === 'worker-crash'), 'nothing to attribute');
});

test('F32: a worker that keeps crashing the suite is bounded by the SAME cap — worker-crash verdicts, cap-halt stop', async () => {
  const file = join(dir, 'worker-crash-cap.jsonl');
  const outcome = await ralph({
    middle: noop, close: judgedClose(1, 1), capRuns: 2, emit: makeSpine(file), judged: JUDGED,
    workerWrites: () => ['/repo/src/broken.js'],
  });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'escalated');
  const esc = events.find((e) => e.type === 'escalation');
  assert.equal(esc.category, 'cap-halt', 'the stop is a budget story, not a crash story');
  assert.deepEqual(esc.verdicts, ['worker-crash', 'worker-crash'], 'the routed verdict is DISTINCT on the record — never plain crashed, never needs_revision');
});

test('F32: a fake green the worker caused (exit 0, judged nothing, writes exist) is worker-crash — NEVER green', async () => {
  const file = join(dir, 'worker-crash-fake-green.jsonl');
  const outcome = await ralph({
    middle: noop, close: judgedClose(0, 0), capRuns: 1, emit: makeSpine(file), judged: JUDGED,
    workerWrites: () => ['/repo/src/broken.js'],
  });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'escalated', 'cap-halt after the one attempt — but never green');
  assert.ok(events.some((e) => e.type === 'worker-crash'), 'the exit-0 crash is attributed and fed back like any other');
  assert.ok(!events.some((e) => e.type === 'run-end' && e.outcome === 'green'), 'law #8: a green that judged nothing stays not-a-green');
});

test('F32: the gap announces a trimmed file list, never silently truncates it', async () => {
  const file = join(dir, 'worker-crash-many-files.jsonl');
  /** @type {(string|undefined)[]} */
  const gaps = [];
  await ralph({
    middle: (/** @type {number} */ _i, /** @type {string|undefined} */ gap) => gaps.push(gap),
    close: judgedClose(1, 1), capRuns: 2, emit: makeSpine(file), judged: JUDGED,
    workerWrites: () => Array.from({ length: 45 }, (_, i) => `/repo/src/f${i}.js`),
  });
  const g = String(gaps[1]);
  assert.ok(g.includes('/repo/src/f0.js'), 'the head of the list is present');
  assert.match(g, /and 15 more/, 'the trim is announced — silent truncation is the F28 disease');
});

// ─── the kept-failures gap bound (F28) ───────────────────────────────────────
// The gap is the worker's ONLY feedback channel. `boundGap` head/tail-elides a
// big stream, and a large TAP suite prints its `not ok` lines in the MIDDLE — so
// the shell deleted the failing-test NAMES in transit and the worker was told
// "5 fail" and never WHICH. gapKeep (spec-owned) preserves matching lines.

// A ~67KB TAP-like stream with `notOk` failing lines buried dead-centre, well
// past the 400-byte head and 1500-byte tail the bound keeps.
const tapClose = (notOk = 5, lines = 750) => ['node', '-e',
  `const L=[];for(let i=1;i<=${lines};i++){if(i===${Math.floor(lines / 2)}){for(let k=1;k<=${notOk};k++)L.push("not ok "+k+" - notify falsy guard wrongly rejects a valid empty batch, case "+k);}L.push("ok "+i+" - passing subtest number "+i+" in the mailproof suite covering assorted behaviour paths");}console.log(L.join("\\n"));console.log("# tests "+(${lines}+${notOk}));console.log("# pass ${lines}");console.log("# fail "+${notOk});process.exit(1);`];

test('F28: without gapKeep a big TAP stream buries every `not ok` in the elided middle — ZERO reach the gap (the shipped default, locked)', async () => {
  const v = await runClose(tapClose(5));
  assert.equal(v.verdict, 'needs_revision');
  assert.ok(v.gap.length > 0);
  assert.equal((v.gap.match(/not ok/g) ?? []).length, 0,
    'the failure lines are cut out — this IS the F28 defect, kept as the documented default so the fix is contrastable');
  assert.match(v.gap, /# fail 5/, 'the tail summary still survives (tail-biased bound)');
});

test('F28 fix: gapKeep "^not ok" carries ALL five failure lines verbatim, plus the tail summary and the elision marker', async () => {
  const v = await runClose(tapClose(5), undefined, { gapKeep: '^not ok' });
  assert.equal(v.verdict, 'needs_revision');
  const kept = v.gap.match(/^not ok \d+ - notify falsy guard/gm) ?? [];
  assert.equal(kept.length, 5, 'every failing test NAME reaches the worker — the causal navigation input (F28)');
  assert.match(v.gap, /# fail 5/, 'the tail summary is still present');
  assert.match(v.gap, /truncated/, 'the head/tail middle is still bounded — gapKeep ADDS to the bound, it does not remove it');
});

test('F28 hazard: failures on STDOUT survive even when STDERR is non-empty — the gap sees BOTH streams', async () => {
  // The old `err || out` returned stderr ALONE when it was non-empty, silently
  // losing a stdout-printed failure. Small output (no bounding) — this isolates
  // the stream-combination, not the keep pattern.
  const close = ['node', '-e', 'console.log("not ok 1 - the real failure the worker must see"); console.error("npm warn deprecated something unrelated"); process.exit(1)'];
  const v = await runClose(close);
  assert.equal(v.verdict, 'needs_revision');
  assert.match(v.gap, /not ok 1 - the real failure/, 'the stdout failure is not clobbered by stderr noise');
  assert.match(v.gap, /npm warn deprecated/, 'and the stderr noise is still present — both streams, never one');
});

test('F28: the kept-failures block is HARD-capped at 50 lines and ANNOUNCES the trim — a pathological close cannot rebuild the bloat', async () => {
  // 200 matching lines fenced by ok filler (so head and tail hold no `not ok` and
  // the count reflects ONLY the keep block). Silent truncation is the disease this
  // fix cures, so a trimmed block must say so.
  const many = ['node', '-e',
    'const L=[];for(let i=1;i<=300;i++)L.push("ok "+i+" - leading filler passing test number "+i);'
    + 'for(let i=1;i<=200;i++)L.push("not ok "+i+" - failing case number "+i+" that must be capped");'
    + 'for(let i=1;i<=300;i++)L.push("ok "+(i+300)+" - trailing filler passing test number "+(i+300));'
    + 'console.log(L.join("\\n"));console.log("# fail 200");process.exit(1)'];
  const v = await runClose(many, undefined, { gapKeep: '^not ok' });
  const kept = v.gap.match(/^not ok /gm) ?? [];
  assert.equal(kept.length, 50, `keep block capped at 50 lines, got ${kept.length}`);
  assert.match(v.gap, /more elided/, 'the cap trim is announced with an explicit marker, never silent');
});

test('F28: ralph threads gapKeep into every close it runs — the loop\'s feedback channel carries the failure names', async () => {
  const file = join(dir, 'gapkeep-thread.jsonl');
  const outcome = await ralph({ middle: noop, close: tapClose(3), capRuns: 1, emit: makeSpine(file), gapKeep: '^not ok' });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(outcome, 'escalated');
  const verdict = events.find((e) => e.type === 'close-verdict');
  assert.equal((verdict.gap.match(/^not ok/gm) ?? []).length, 3, 'gapKeep reached runClose through ralph — the failure names are on the spine');
});

// ─── Layer 2: the judge seam (PRD v1.12 §4 — "ralph() with the judge
// generalized to a shell-owned seam"). A plan STEP's micro-loop judges by the
// exit evaluator instead of a close command; the seam is injected by the
// SHELL (run.js wires evalExits) and is inexpressible in any config or plan.
// The outer close path is byte-identical when no judge is passed.

test('judge seam: an injected judge replaces runClose — satisfied greens, needs_revision feeds its gap to the middle', async () => {
  const file = join(dir, 'judge-green.jsonl');
  const gapsSeen = [];
  let calls = 0;
  const judge = async () => (++calls < 2 ? { verdict: 'needs_revision', gap: '0 files changed under tests/** — the tree is byte-identical' } : { verdict: 'satisfied' });
  const outcome = await ralph({
    middle: (i, gap) => { gapsSeen.push(gap); },
    judge, capRuns: 3, emit: makeSpine(file),
  });
  assert.equal(outcome, 'green');
  assert.equal(calls, 2);
  assert.equal(gapsSeen[0], undefined, 'attempt 1 has no gap');
  assert.match(gapsSeen[1], /0 files changed/, 'the exit gap reaches attempt 2 verbatim (the F46 mechanism)');
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(events.filter((e) => e.type === 'close-verdict').map((e) => e.verdict), ['needs_revision', 'satisfied']);
});

test('judge seam: a forbidden-zone verdict from the judge escalates by its own name and never retries (an instrument fault is a stop)', async () => {
  const file = join(dir, 'judge-fault.jsonl');
  let middleRuns = 0;
  const outcome = await ralph({
    middle: () => { middleRuns++; },
    judge: async () => ({ verdict: 'failed', detail: 'check "clean-run" cannot run — runCheck is not wired' }),
    capRuns: 3, emit: makeSpine(file),
  });
  assert.equal(outcome, 'escalated');
  assert.equal(middleRuns, 1, 'never retried past the fault');
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  const esc = events.find((e) => e.type === 'escalation');
  assert.equal(esc.category, 'broken-close');
  assert.match(esc.detail, /clean-run/);
});

test('judge seam: a crashed judge verdict AFTER worker writes routes as worker-crash and loops (F32 carried to plan steps — the F46 broken-test mechanism)', async () => {
  const file = join(dir, 'judge-crash.jsonl');
  let calls = 0;
  const judge = async () => (++calls < 2
    ? { verdict: 'crashed', detail: 'check judged 0 of a declared floor of 5 — pytest died at collection' }
    : { verdict: 'satisfied' });
  const gapsSeen = [];
  const outcome = await ralph({
    middle: (i, gap) => { gapsSeen.push(gap); },
    judge, capRuns: 3, emit: makeSpine(file),
    workerWrites: () => ['/w/tests/test_orchestrator.py'],
  });
  assert.equal(outcome, 'green');
  assert.match(gapsSeen[1], /CRASHED/, 'the crash routes as feedback, not an instrument stop — the worker broke its own test file');
  assert.match(gapsSeen[1], /test_orchestrator\.py/);
});

test('judge seam: cap-halt when the judge stays red — same taxonomy as the close path', async () => {
  const file = join(dir, 'judge-cap.jsonl');
  const outcome = await ralph({
    middle: noop,
    judge: async () => ({ verdict: 'needs_revision', gap: 'check "clean-run" red: 2 failed' }),
    capRuns: 2, emit: makeSpine(file),
  });
  assert.equal(outcome, 'escalated');
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(events.find((e) => e.type === 'escalation').category, 'cap-halt');
});

test('judge seam: run-start labels the judge (no close argv exists to print); no close-unaudited noise', async () => {
  const file = join(dir, 'judge-label.jsonl');
  await ralph({ middle: noop, judge: async () => ({ verdict: 'satisfied' }), capRuns: 1, emit: makeSpine(file) });
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.match(events.find((e) => e.type === 'run-start').close, /judge/);
  assert.equal(events.find((e) => e.type === 'close-unaudited'), undefined, 'the judged-floor story belongs to closes, not the exit judge');
});

// ─── the two exhaustion rules are ALTERNATIVES, and one of them must be real ──
// Measured, not read: with neither `capRuns` nor `ladder`, `1 <= undefined` is
// false, so the loop body never ran once and ralph still emitted a cap-halt plus
// an escalation reading "undefined/undefined runs spent, close still red" — a
// governance stop reported for a run that never happened, on the PUBLIC export.
// That is this repo's named blind-instrument class: an instrument narrating a
// bound it never enforced.

test('no capRuns and no ladder: ralph REFUSES at entry — a loop with neither exhaustion rule cannot stop honestly', async () => {
  const file = join(dir, 'no-bound.jsonl');
  let ran = 0;
  await assert.rejects(
    () => ralph({ middle: () => { ran++; }, close: RED, emit: makeSpine(file) }),
    (e) => {
      // the refusal must name BOTH alternatives, because either one fixes it and a
      // message naming one sends the caller to the wrong repair
      assert.match(e.message, /capRuns/);
      assert.match(e.message, /ladder/);
      return true;
    },
  );
  assert.equal(ran, 0, 'the middle never ran — no tokens are spent by a call that was already malformed');
});

test('a non-positive or non-integer capRuns is the same refusal — a bound of 0, 2.5 or "3" bounds nothing', async () => {
  for (const bad of [0, -1, 2.5, '3', null, NaN]) {
    await assert.rejects(
      () => ralph({ middle: noop, close: RED, capRuns: /** @type {any} */ (bad), emit: () => ({}) }),
      /capRuns/,
      `capRuns: ${JSON.stringify(bad)} must be refused, never run as a bound`,
    );
  }
});

test('a ladder with no capRuns is LEGAL — the governor is the other exhaustion rule, not a missing one', async () => {
  const file = join(dir, 'ladder-no-cap.jsonl');
  let strikes = 0;
  const ladder = {
    record: () => ({ strikes: ++strikes }),
    struckOut: () => strikes >= 2,
    report: () => ({ strikes, limit: 2, iterations: strikes }),
    brief: () => 'no progress.',
  };
  const outcome = await ralph({ middle: noop, close: RED, ladder, emit: makeSpine(file) });
  assert.equal(outcome, 'escalated');
  const events = readFileSync(file, 'utf8').trimEnd().split('\n').map((l) => JSON.parse(l));
  assert.equal(events.filter((e) => e.type === 'middle-done').length, 2, 'the middle really ran — the ladder bounded it, not the absent count');
  assert.equal(events.find((e) => e.type === 'escalation').category, 'cap-halt');
});
