// THE LOOKING HALF (M3a, close-authoring gate 4) — the authoring scout and the
// mechanical seed listing.
//
// What is under test is not "does a survey come back". It is the four things
// D11 and gate-2's addendum 5 paid for:
//
//   - the grant is read-only BY MENU CONSTRUCTION, not by promise. The test
//     derives the expectation from the SHIPPED constants, so a verb added to
//     TOOL_MENU tomorrow is covered without anyone remembering to widen a list;
//   - F59's ABSENT-vs-empty split. `{}` must never read as "no special facts
//     are needed" — under D11 that lands in a SIGNED artefact and grades the
//     wrong checkout. Five routes in, and every one of them names itself;
//   - the reserved TOOLLESS final round. A scout that spends every round on
//     tools otherwise returns nothing at all (measured: 15 of 18 surveys);
//   - the listing is MECHANICAL and every trim is ANNOUNCED (F28), and the
//     validator's copy is the WHOLE tree while the prompt's copy is scoped —
//     handing the validator the scoped subset would silently switch off M2's
//     one-population law (a job scoped to src/ would read as whole-tree).
//
// The listing runs against REAL temp git repos with real commits: `git ls-tree`
// at a seed is exactly the instrument whose behaviour is being relied on.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { TOOL_MENU, WRITE_VERBS, STORE_VERBS } from '../src/job.js';
import {
  AUTHOR_SCOUT_VERBS, AUTHOR_SCOUT_ROUNDS, AUTHOR_SCOUT_MIN_BYTES, AUTHOR_SCOUT_BLOB_MAX,
  SCOUT_RECOVERY_PROMPT, scoutPrompt, classifySurvey, runAuthorScout, defaultSurveyor,
  seedFileList, buildSeedListing, LIST_CAP, LISTING_BYTE_CAP, cleanEntry,
  SCOUT_ATTEMPTS, SCOUT_RETRY_CAUSES, SURVEY_CAUSES, scoutReaskTurn,
} from '../src/authorscout.js';
import { scrubRaw, RAW_PERSIST_MAX, RAW_TRIM_MARKER } from '../src/text.js';
import { scanSecrets, redactSecrets } from '../src/validate.js';
import { TOOL_BY_VERB } from '../src/tools.js';
import { scriptedProvider } from './helpers.js';

const HERE = dirname(fileURLToPath(import.meta.url));

// ── fixtures ─────────────────────────────────────────────────────────────────

/** @param {string} dir @param {string[]} args */
const git = (dir, args) => execFileSync('git', args, {
  cwd: dir,
  encoding: 'utf8',
  env: {
    ...process.env,
    GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null',
    GIT_AUTHOR_NAME: 'scout-test', GIT_AUTHOR_EMAIL: 'scout@test',
    GIT_COMMITTER_NAME: 'scout-test', GIT_COMMITTER_EMAIL: 'scout@test',
  },
});

/** @param {any} t @param {Record<string,string>} files */
function makeRepo(t, files) {
  const dir = mkdtempSync(join(tmpdir(), 'bareloop-scout-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  git(dir, ['init', '-q', '-b', 'main']);
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, rel)), { recursive: true });
    writeFileSync(join(dir, rel), body);
  }
  git(dir, ['add', '-A']);
  git(dir, ['commit', '-q', '-m', 'seed']);
  return { dir, seed: git(dir, ['rev-parse', 'HEAD']).trim() };
}

/**
 * A scripted loop factory. One entry per Loop the scout creates, in order —
 * the SURVEY loop first, the F59 recovery loop (if any) second.
 * `msgs` overrides the transcript a run hands back — the ONE thing the re-ask
 * re-asks OVER. Omitted it is a one-turn transcript (what a real Loop always
 * returns, since `msgs` starts from the caller's own messages); `msgs: []` is the
 * degenerate case the ladder's fallback exists for.
 * @param {{text?: string, turns?: number, error?: string|null, costUsd?: number|null,
 *   unpricedRounds?: number, msgs?: any[]}[]} scripts
 */
function scriptLoops(scripts) {
  /** @type {any[]} */
  const created = [];
  const factory = (/** @type {any} */ { system, onLlmResult }) => {
    const spec = scripts[created.length] ?? { text: '' };
    /** @type {any} */
    const loop = {
      system, stopped: false, runs: /** @type {any[]} */ ([]),
      async run(/** @type {any} */ messages, /** @type {any} */ tools, /** @type {any} */ opts) {
        loop.runs.push({ messages, tools, opts });
        for (let i = 0; i < (spec.turns ?? 1); i += 1) {
          if (loop.stopped) break;
          if (onLlmResult) await onLlmResult({ kind: 'turn' });
        }
        return {
          text: spec.text ?? '',
          error: spec.error ?? null,
          msgs: spec.msgs ?? [{ role: 'assistant', content: spec.text ?? '' }],
          metrics: {
            costUsd: 'costUsd' in spec ? spec.costUsd : 0.01,
            unpricedRounds: spec.unpricedRounds ?? 0,
          },
        };
      },
      stop() { loop.stopped = true; },
    };
    created.push(loop);
    return loop;
  };
  return { factory, created };
}

/** a surveyor stub: records the grant it was handed, and whether it was cleaned up */
function stubSurveyor() {
  /** @type {any} */
  const seen = { granted: null, cleaned: 0, workdir: null };
  const createSurveyor = async (/** @type {any} */ o) => {
    seen.granted = o.granted;
    seen.workdir = o.workdir;
    return {
      tools: [{ name: 'shell_read', execute: async () => '' }],
      policy: null, onLlmResult: null,
      cleanup: async () => { seen.cleaned += 1; },
    };
  };
  return { createSurveyor, seen };
}

const FACTS = { language: 'javascript', runner: 'node --test', sourcePaths: ['src'], testPaths: ['test'] };
const factsBlob = (/** @type {any} */ f = FACTS) => `\`\`\`json\n${JSON.stringify(f, null, 2)}\n\`\`\`\n${'x'.repeat(400)}`;

// ── 1. the grant is read-only BY CONSTRUCTION ────────────────────────────────

test('the scout grant is TOOL_MENU minus every write-class and store-class verb', () => {
  // derived from the SHIPPED constants — a verb added to TOOL_MENU is covered
  // without anyone remembering to widen a literal list here
  const expected = TOOL_MENU.filter((v) => !WRITE_VERBS.includes(v) && !STORE_VERBS.includes(v));
  assert.deepEqual([...AUTHOR_SCOUT_VERBS], expected);
  for (const v of [...WRITE_VERBS, ...STORE_VERBS]) assert.ok(!AUTHOR_SCOUT_VERBS.includes(v), `${v} must not be granted`);
  assert.ok(AUTHOR_SCOUT_VERBS.includes('read') && AUTHOR_SCOUT_VERBS.includes('grep'), 'a read-only survey still needs to read');
});

test('the scout prompt names the absolute repository root and asks for no work', () => {
  const p = scoutPrompt('/abs/patient');
  assert.match(p, /\/abs\/patient/);
  assert.match(p, /sourcePaths/);
  assert.match(p, /envNeeds/);
});

// ── 2. F59: ABSENT is a distinct state from empty ────────────────────────────

test('classifySurvey: a real survey is PRESENT and carries the parsed facts', () => {
  const blob = factsBlob();
  const r = classifySurvey(blob, { bytes: Buffer.byteLength(blob), rounds: 3, bounded: false, recovered: false, error: null });
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.reason, null);
  assert.equal(r.facts.runner, 'node --test');
});

test('classifySurvey: five routes to ABSENT, each naming itself', () => {
  const at = (/** @type {string} */ blob) => classifySurvey(blob, { bytes: Buffer.byteLength(blob), rounds: 8, bounded: true, recovered: false, error: null });

  const tiny = at('{}');
  assert.equal(tiny.state, 'ABSENT');
  assert.match(tiny.reason, new RegExp(String(AUTHOR_SCOUT_MIN_BYTES)));

  const pad = 'x'.repeat(AUTHOR_SCOUT_MIN_BYTES + 50);
  const noJson = at(pad);
  assert.equal(noJson.state, 'ABSENT');

  const bad = at(`\`\`\`json\n{not json\n\`\`\`\n${pad}`);
  assert.equal(bad.state, 'ABSENT');
  assert.match(bad.reason, /did not parse as JSON/);

  const arr = at(`\`\`\`json\n[1,2,3]\n\`\`\`\n${pad}`);
  assert.equal(arr.state, 'ABSENT');
  assert.match(arr.reason, /non-object/);

  // THE point of the finding: an empty object is the scout FAILING, never
  // "no special facts are needed"
  const empty = at(`\`\`\`json\n{}\n\`\`\`\n${pad}`);
  assert.equal(empty.state, 'ABSENT');
  assert.match(empty.reason, /EMPTY object/);
  assert.equal(empty.facts, null);
});

// ── 3. the scout run: bound, reserved round, caps, cost, cleanup ─────────────

test('runAuthorScout: the round bound stops the loop at SCOUT_ROUNDS', async () => {
  const { factory, created } = scriptLoops([{ text: factsBlob(), turns: AUTHOR_SCOUT_ROUNDS + 5 }]);
  const { createSurveyor, seen } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created[0].stopped, true, 'the loop must be stopped at the bound');
  assert.equal(r.meta.rounds, AUTHOR_SCOUT_ROUNDS, 'no round beyond the bound is metered');
  assert.equal(r.meta.bounded, true);
  assert.deepEqual(seen.granted, [...AUTHOR_SCOUT_VERBS]);
  assert.equal(seen.cleaned, 1, 'the surveyor is always cleaned up');
});

// The survey is the pipeline's FIRST paid stage, and its spend used to exist
// only inside `calls[]` — which dies with the process. A run killed mid-survey
// therefore lost 100% of what it had spent (F6/F12). `onCall` fires from inside
// the ONE recorder, so a call cannot be metered without the report going out —
// the same pairing invariant the persisted raw already rides.

test('runAuthorScout: every metered call is REPORTED as it lands, recovery round included', async () => {
  /** @type {any[]} */
  const told = [];
  const { factory } = scriptLoops([
    { text: '', turns: AUTHOR_SCOUT_ROUNDS + 2, costUsd: 0.03 },
    { text: factsBlob(), turns: 1, costUsd: 0.02, unpricedRounds: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({
    workdir: '/w', createLoop: factory, createSurveyor,
    onCall: (/** @type {any} */ c) => told.push(c),
  });
  assert.equal(r.meta.recovered, true, 'the reserved round fired — and it is a paid call like any other');
  // R9 (Part B 4): a call that ANSWERED also reports its scrubbed answer (`raw`) so the drafting log keeps it; an empty answer reports none
  assert.deepEqual(told.map(({ raw, ...c }) => c), [
    { label: 'author-scout', costUsd: 0.03, unpricedRounds: 0 },
    { label: 'author-scout-recovery', costUsd: 0.02, unpricedRounds: 1 },
  ]);
  assert.equal('raw' in told[0], false, 'an empty answer adds no raw');
  assert.equal(told[1].raw, r.raws[1].text, 'the report carries the same scrubbed text the persisted raw holds');
  // ONE list, read two ways — the report is not a second accumulator
  assert.deepEqual(r.calls, told.map(({ raw, ...c }) => c));
});

test('runAuthorScout: an UNPRICED call reports its null — never a floor wearing a complete coat (F6)', async () => {
  /** @type {any[]} */
  const told = [];
  const { factory } = scriptLoops([{ text: factsBlob(), turns: 1, costUsd: null, unpricedRounds: 2 }]);
  const { createSurveyor } = stubSurveyor();
  await runAuthorScout({
    workdir: '/w', createLoop: factory, createSurveyor, onCall: (/** @type {any} */ c) => told.push(c),
  });
  assert.equal(told.length, 1);
  assert.equal(told[0].costUsd, null);
  assert.equal(told[0].unpricedRounds, 2);
});

test('runAuthorScout without an onCall is unchanged — the reporter is optional and never load-bearing', async () => {
  const { factory } = scriptLoops([{ text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.calls.length, 1);
});

test('runAuthorScout: a survey that finishes on its own is not bounded and gets no recovery round', async () => {
  const { factory, created } = scriptLoops([{ text: factsBlob(), turns: 2 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.meta.bounded, false);
  assert.equal(r.meta.recovered, false);
  assert.equal(created.length, 1, 'no second loop when the survey came back whole');
});

test('runAuthorScout: F59 — a bounded, empty survey gets ONE reserved TOOLLESS round', async () => {
  const { factory, created } = scriptLoops([
    { text: '', turns: AUTHOR_SCOUT_ROUNDS + 2 },
    { text: factsBlob(), turns: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 2, 'the recovery loop must exist');
  assert.deepEqual(created[1].runs[0].tools, [], 'the recovery round is TOOLLESS by construction, never by request');
  assert.equal(r.meta.recovered, true);
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.facts.runner, 'node --test');
});

test('runAuthorScout: a survey that ended SHORT but was never cut off gets no recovery round', async () => {
  // F59's reserved round is sized for ONE population — a scout that spent every
  // round on tools and never got to write. A scout that finished on its own with
  // little to say is a different fact, and paying for a second call on it would
  // be treating "nothing to report" as "was interrupted"
  const { factory, created } = scriptLoops([{ text: 'tiny', turns: 1 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 1, 'an unbounded survey is never recovered');
  assert.equal(r.state, 'ABSENT');
  assert.equal(r.meta.recovered, false);
});

test('runAuthorScout: a recovery that comes back SMALLER is discarded, not adopted', async () => {
  const { factory, created } = scriptLoops([
    { text: 'a'.repeat(120), turns: AUTHOR_SCOUT_ROUNDS + 2 },
    { text: 'b', turns: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 2, 'the recovery round fires — bounded and short');
  assert.equal(r.meta.recovered, false);
  assert.equal(r.raw, 'a'.repeat(120), 'the larger survey survives; a worse second answer never overwrites it');
});

test('runAuthorScout: the recovery round only replaces a SMALLER survey', async () => {
  const good = factsBlob();
  const { factory, created } = scriptLoops([
    { text: good, turns: AUTHOR_SCOUT_ROUNDS + 2 },
    { text: 'tiny', turns: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  // bounded but NOT short → no recovery loop is created at all
  assert.equal(created.length, 1);
  assert.equal(r.meta.recovered, false);
  assert.equal(r.state, 'PRESENT');
});

test('runAuthorScout: when the RECOVERY round itself dies, ABSENT names the recovery\'s own error', async () => {
  // The F59 recovery is the call that produced the survey being classified, so
  // its failure is the one that describes what came back. Reading the FIRST
  // call's error instead gives the operator a reason belonging to a call the
  // recovery was there to replace — and when the first call had no error at all,
  // a dead recovery reported no error at all.
  const { factory, created } = scriptLoops([
    { text: '', turns: AUTHOR_SCOUT_ROUNDS + 2 },
    { text: '', turns: 1, error: 'truncated:max_tokens' },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 2, 'the recovery round must have fired');
  assert.equal(r.meta.error, 'truncated:max_tokens');
  assert.equal(r.state, 'ABSENT');
  assert.match(r.reason, /truncated:max_tokens/, 'the ABSENT reason must not point at the wrong call');
});

test('runAuthorScout: a SURVIVING recovery does not erase the first call\'s error', async () => {
  const { factory, created } = scriptLoops([
    { text: '', turns: AUTHOR_SCOUT_ROUNDS + 2, error: 'ENETUNREACH' },
    { text: factsBlob(), turns: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 2);
  assert.equal(r.meta.error, 'ENETUNREACH', 'classification semantics are otherwise unchanged');
  assert.equal(r.state, 'ABSENT');
});

test('runAuthorScout: with NO recovery round the first call\'s error is still the one reported', async () => {
  const { factory, created } = scriptLoops([{ text: factsBlob(), turns: 1, error: 'boom' }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 1);
  assert.equal(r.meta.error, 'boom');
});

test('runAuthorScout: the survey blob is capped and secrets are scrubbed', async () => {
  const secret = 'sk-ant-api03-AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
  const huge = `${secret} ${'y'.repeat(AUTHOR_SCOUT_BLOB_MAX * 2)}`;
  const { factory } = scriptLoops([{ text: huge, turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  // ONE attempt: this test is about the capture boundary, not the retry ladder.
  // The cap is tighten-only, so asking for one is the operator's to do.
  const r = await runAuthorScout({ workdir: '/w', attempts: 1, createLoop: factory, createSurveyor });
  assert.ok(r.meta.bytes <= AUTHOR_SCOUT_BLOB_MAX, `blob ${r.meta.bytes} must not exceed ${AUTHOR_SCOUT_BLOB_MAX}`);
  assert.ok(!r.raw.includes(secret), 'a captured key is captured forever — the survey is scrubbed at capture');
});

test('runAuthorScout: cost is metered per call and an unpriced call is honest-null (F6)', async () => {
  const { factory } = scriptLoops([{ text: factsBlob(), turns: 1, costUsd: null }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.calls.length, 1);
  assert.equal(r.calls[0].label, 'author-scout');
  assert.equal(r.calls[0].costUsd, null, 'null is the honest unknown — never 0');
});

test('classifySurvey: a survey call that FAILED is ABSENT even when it left readable text behind', () => {
  // the half a short-blob fixture cannot reach: a call can die AND still have
  // produced a parseable-looking body, and a facts object read out of a failed
  // call is exactly the silent-wrong-answer this state exists to refuse
  const blob = factsBlob();
  const r = classifySurvey(blob, { bytes: Buffer.byteLength(blob), rounds: 4, bounded: false, recovered: false, error: 'ENETUNREACH' });
  assert.equal(r.state, 'ABSENT');
  assert.match(r.reason, /ENETUNREACH/);
  assert.equal(r.facts, null);
});

test('runAuthorScout: a provider error still cleans up and reports ABSENT', async () => {
  const { factory } = scriptLoops([{ text: '', turns: 1, error: 'provider exploded' }]);
  const { createSurveyor, seen } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'ABSENT');
  assert.equal(r.meta.error, 'provider exploded');
  assert.equal(seen.cleaned, 1);
});

test('runAuthorScout: a throw from the loop is relayed AFTER cleanup', async () => {
  const { createSurveyor, seen } = stubSurveyor();
  const createLoop = () => ({ run: async () => { throw new Error('boom'); }, stop: () => {} });
  await assert.rejects(
    () => runAuthorScout({ workdir: '/w', createLoop, createSurveyor }),
    /boom/,
  );
  assert.equal(seen.cleaned, 1, 'a leaked surveyor leaks a litectx handle and a gate');
});

// F179 (2026-09-15, superseded): `settled`'s admitted-casualty class
// (src/text.js `callCasualty`, shared with `askStructured`) used to widen past
// the idle-timeout it was built for to also admit a malformed tool-call-
// arguments SyntaxError, off bare-agent 0.42.0's unguarded
// `JSON.parse(tc.function.arguments)` throw. bare-agent 0.43.0 fixed that
// upstream (BA-27): no provider bareloop constructs can still throw a JSON
// SyntaxError out of `generate()`, so `callCasualty`'s SyntaxError branch was
// removed as dead code — a SyntaxError is no longer admitted here either (see
// the neighbouring TypeError/HaltError re-raise tests). The idle-timeout class
// stays the one this test pins.

test('runAuthorScout: a call rejecting with an ETIMEDOUT casualty lands as call-failed, cost null — never a crash', async () => {
  const { createSurveyor, seen } = stubSurveyor();
  const idleTimeout = /** @type {any} */ (new Error('idle socket'));
  idleTimeout.code = 'ETIMEDOUT';
  const createLoop = () => ({ run: async () => { throw idleTimeout; }, stop: () => {} });
  const r = await runAuthorScout({ workdir: '/w', createLoop, createSurveyor });
  assert.equal(r.state, 'ABSENT');
  assert.equal(r.cause, 'call-failed');
  assert.match(r.reason, /idle socket/);
  assert.equal(r.calls[0].costUsd, null, 'a rejected call has no knowable cost');
  assert.equal(seen.cleaned, 1);
});

// F179's scope note (docs/wiki/FINDINGS.md): the scout builds its own Loop and
// was never wired to the authoring-flow retry ladder (`askStructured`'s
// malformed-tool-call-arguments axis) — this stays true after the 0.43.0 bump.
// A malformed survey tool call now arrives as bare-agent's own priced
// `toolCalls: [] + malformedToolCall` marker (never a throw), but
// `runAuthorScout` never reads `r?.malformedToolCall` anywhere in this module
// (grep confirms) — the round's `text` (empty, since the model tried to call a
// tool) is classified by the SAME path an ordinary empty reply takes.
test('runAuthorScout: a REAL OpenAIProvider survey round with a malformed tool call is classified as an ordinary EMPTY survey, not a distinct malformed-tool-call cause — current classification, pinned', async () => {
  const { OpenAIProvider } = await import('bare-agent/providers');
  const provider = new OpenAIProvider({ apiKey: 'test-key', model: 'deepseek-flash' });
  provider._request = async () => ({
    choices: [{
      message: { content: '', tool_calls: [{ id: 'call_1', function: { name: 'shell_read', arguments: '{"path":"x"}}' } }] },
      finish_reason: 'tool_calls',
    }],
    usage: { prompt_tokens: 50, completion_tokens: 10 },
    model: 'deepseek-flash',
  });
  const { createSurveyor, seen } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', provider, attempts: 1, createSurveyor });
  assert.equal(r.state, 'ABSENT');
  // classifySurvey's EMPTY route (blob '' and no r.error) — the malformed
  // marker is silently dropped rather than surfacing as its own cause. This is
  // the current behaviour, not a claim that it is correct (see the new open
  // finding filed alongside this commit).
  assert.equal(r.cause, SURVEY_CAUSES.EMPTY);
  assert.equal(typeof r.calls[0].costUsd, 'number', 'the round is still priced off real usage, even though its malformed marker is unread');
  assert.equal(seen.cleaned, 1);
});

test('runAuthorScout: a thrown TypeError (a programming bug) still re-raises — callCasualty never launders it', async () => {
  const { createSurveyor, seen } = stubSurveyor();
  const createLoop = () => ({ run: async () => { throw new TypeError('cannot read property of undefined'); }, stop: () => {} });
  await assert.rejects(
    () => runAuthorScout({ workdir: '/w', createLoop, createSurveyor }),
    TypeError,
  );
  assert.equal(seen.cleaned, 1);
});

// ── 4. the mechanical seed listing (L1) ─────────────────────────────────────

test('seedFileList reads the SEED commit, never the working tree', async (t) => {
  const { dir, seed } = makeRepo(t, { 'src/a.js': 'a', 'src/b.js': 'b', 'README.md': '#' });
  // dirty the tree AFTER the seed — a listing that reads the worktree would see it
  writeFileSync(join(dir, 'src/invented.js'), 'later');
  const r = await seedFileList(dir, seed);
  assert.equal(r.stop, null);
  assert.deepEqual([...r.files].sort(), ['README.md', 'src/a.js', 'src/b.js']);
});

test('seedFileList hides the engine\'s own stores (.bareloop/, .smoke/, .litectx/) tracked in the patient, never a lookalike path', async (t) => {
  const { dir, seed } = makeRepo(t, {
    'src/a.js': 'a', '.bareloop/wt/s1/src/sum.js': 'x', '.bareloop/notes.md': 'n', '.smoke/x.json': '{}', '.litectx/i.db': 'i', 'src/.bareloop-notes.md': 'keep', 'docs/.smoke/keep.md': 'keep',
  });
  const r = await seedFileList(dir, seed);
  assert.equal(r.stop, null);
  assert.deepEqual([...r.files].sort(), ['docs/.smoke/keep.md', 'src/.bareloop-notes.md', 'src/a.js']);
});

test('seedFileList: a seed that does not exist is a named stop, never an empty listing', async (t) => {
  const { dir } = makeRepo(t, { 'a.js': 'a' });
  const r = await seedFileList(dir, '0000000000000000000000000000000000000000');
  assert.notEqual(r.stop, null);
  assert.equal(r.files, null, 'an unreadable listing must never render as "no files"');
});

test('seedFileList: a command that cannot even be RUN is a stop, not an empty tree', async () => {
  // the other failure branch: git exiting non-zero is one thing, git never
  // starting is another, and both must refuse rather than report a clean tree
  const r = await seedFileList('/definitely/not/a/directory/anywhere', 'HEAD');
  assert.notEqual(r.stop, null);
  assert.equal(r.files, null);
});

test('buildSeedListing: the VALIDATOR gets the whole tree, the PROMPT gets the scoped block', async (t) => {
  const { dir, seed } = makeRepo(t, {
    'src/email.js': 'e', 'src/backup.js': 'b', 'test/email.test.js': 't', 'docs/guide.md': 'd',
  });
  const r = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: ['src'], testPaths: ['test'] });
  assert.equal(r.stop, null);
  // the flat list is UNSCOPED: handing M2 the scoped subset would make a job
  // scoped to src/ read as whole-tree and switch off the one-population law
  assert.ok(r.files.includes('docs/guide.md'), 'the validator listing is the whole tree');
  // the rendered block is scoped
  assert.match(r.block, /src\/email\.js/);
  assert.ok(!r.block.includes('docs/guide.md'), 'the prompt block is scoped to the survey\'s own paths');
  assert.equal(r.meta.totalSeedFiles, 4);
});

test('buildSeedListing: a scoped path that matches nothing SAYS so', async (t) => {
  const { dir, seed } = makeRepo(t, { 'src/a.js': 'a' });
  const r = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: ['lib'], testPaths: [] });
  assert.match(r.block, /NO FILES EXIST/);
  assert.equal(r.meta.entries.find((/** @type {any} */ e) => e.entry === 'lib').matched, 0);
});

test('buildSeedListing: an over-cap path is trimmed with the trim ANNOUNCED and counts complete (F28)', async (t) => {
  /** @type {Record<string,string>} */
  const files = {};
  for (let i = 0; i < LIST_CAP + 10; i += 1) files[`src/deep/f${i}.js`] = 'x';
  files['src/top.js'] = 'x';
  const { dir, seed } = makeRepo(t, files);
  const r = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: ['src'], testPaths: [] });
  assert.match(r.block, /listing trimmed/);
  assert.match(r.block, new RegExp(`${LIST_CAP + 11} files`), 'the TOTAL is stated even when names are not');
  assert.match(r.block, /src\/deep\/ — \d+ files/, 'withheld names are replaced by a counted directory, never dropped');
  assert.match(r.block, /src\/top\.js/, 'direct children are still listed in full');
});

test('buildSeedListing: the whole-block byte cap degrades in announced tiers', async (t) => {
  /** @type {Record<string,string>} */
  const files = {};
  for (let i = 0; i < 60; i += 1) files[`src/pkg${i}/mod.js`] = 'x';
  const { dir, seed } = makeRepo(t, files);
  const full = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: ['src'], testPaths: [] });
  assert.equal(full.meta.tier, 'full');
  // the cap is a real knob, so the mechanism is tested by BINDING it rather than
  // by manufacturing a repository big enough to reach the shipped default
  const tight = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: ['src'], testPaths: [], byteCap: 900 });
  assert.notEqual(tight.meta.tier, 'full');
  assert.match(tight.block, /whole-listing cap/);
  assert.match(tight.block, /60 files/, 'the total survives every tier');
});

test('buildSeedListing: a FLAT directory still ends up bounded — names give way, counts do not', async (t) => {
  /** @type {Record<string,string>} */
  const files = {};
  for (let i = 0; i < 200; i += 1) files[`src/module_with_a_long_name_${i}.js`] = 'x';
  const { dir, seed } = makeRepo(t, files);
  // a flat directory has no subdirectories to collapse into: grouping alone
  // shrinks nothing, so the deepest tier must cap the NAMES or the block is
  // unbounded — and this block is a prompt ingredient
  const r = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: ['src'], testPaths: [], byteCap: 900 });
  assert.equal(r.meta.tier, 'counts-only');
  assert.match(r.block, /200 files/, 'the count is complete even when the names are gone');
  // the NAME cap is what does the work here — asserted specifically, so it
  // cannot quietly be doing nothing while the backstop below cleans up after it
  assert.match(r.block, /of 200 file names not printed/);
  assert.ok(!/line\(s\) were cut/.test(r.block), 'the tier alone is enough; the backstop should not have been needed');
  assert.ok(Buffer.byteLength(r.block) <= 900 + 400, `block is ${Buffer.byteLength(r.block)}B against a 900B cap`);
});

test('buildSeedListing: the BACKSTOP bounds a block that beats every tier', async (t) => {
  // enough scoped paths, each with enough subdirectories, and even counts-only
  // is large — and this block is a prompt ingredient, so "usually small" is not
  // a bound
  /** @type {Record<string,string>} */
  const files = {};
  const roots = [];
  for (let p = 0; p < 12; p += 1) {
    roots.push(`pkg${p}`);
    for (let i = 0; i < 20; i += 1) files[`pkg${p}/sub${i}/mod.js`] = 'x';
  }
  const { dir, seed } = makeRepo(t, files);
  const r = await buildSeedListing({ workdir: dir, seedRef: seed, sourcePaths: roots, testPaths: [], byteCap: 700 });
  assert.equal(r.meta.tier, 'counts-only');
  assert.match(r.block, /line\(s\) were cut/, 'the cut is announced, never silent');
  assert.ok(Buffer.byteLength(r.block) <= 700 + 400, `block is ${Buffer.byteLength(r.block)}B against a 700B cap`);
});

test('cleanEntry strips the surveyor\'s prose annotations off a path', () => {
  assert.equal(cleanEntry('src/aurora_cli (symlink)'), 'src/aurora_cli');
  assert.equal(cleanEntry('src/'), 'src');
  assert.equal(cleanEntry('  src  '), 'src');
});

test('cleanEntry on an entry with 30000 slashes before a last character is linear (the trailing-slash regex was quadratic), and still drops only trailing slashes', () => {
  const t0 = performance.now();
  const mid = `src${'/'.repeat(30000)}x`;
  assert.equal(cleanEntry(mid), mid);
  assert.equal(cleanEntry(`${mid}${'/'.repeat(30000)} (symlink)`), mid);
  assert.ok(performance.now() - t0 < 1000, `took ${performance.now() - t0} ms`);
});

// ── the REAL surveyor: the fence, not the promise ────────────────────────────
//
// `defaultSurveyor` is the seam that builds the actual gate, and it needs NO
// model to prove what it is for: the grant is read-only by menu construction,
// and the arbiter's own books are denied outright. `wireGate`'s policy answers
// `true` for allow and a deny STRING otherwise, so a fence can be interrogated
// directly. `ctx: false` keeps it deterministic and free — no index is built.

test('defaultSurveyor: the arbiter\'s own books are DENIED, and nothing anywhere is writable', async (t) => {
  const { dir } = makeRepo(t, { 'src/a.js': 'a\n', '.smoke': 'x\n' });
  const s = await defaultSurveyor({ workdir: dir, granted: AUTHOR_SCOUT_VERBS, ctx: false });
  t.after(() => s.cleanup());
  const ask = (/** @type {string} */ tool, /** @type {any} */ args) => s.policy(tool, args, {});

  // a normal source read inside the repository is the CONTROL — without it a
  // deny-everything fence would pass every assertion below and prove nothing
  assert.equal(await ask('shell_read', { path: join(dir, 'src/a.js') }), true);

  for (const book of ['gate-audit.jsonl', '.smoke', '.litectx']) {
    const d = await ask('shell_read', { path: join(dir, book) });
    assert.notEqual(d, true, `${book} is the arbiter's own book — the worker must never read it`);
  }
  // and the deny reaches the litectx STORE through the same door, not just its root
  assert.notEqual(await ask('shell_read', { path: join(dir, '.litectx', 'store.json') }), true);
  // outside the repository entirely
  assert.notEqual(await ask('shell_read', { path: join(dir, '..', 'elsewhere.txt') }), true);

  // writeScope is EMPTY: every write-class action is refused, including inside
  // the very directory the survey may read
  assert.notEqual(await ask('shell_write', { path: join(dir, 'src/a.js'), content: 'x' }), true);
  assert.notEqual(await ask('shell_write', { path: join(dir, 'brand-new.js'), content: 'x' }), true);
  assert.notEqual(await ask('shell_edit', { path: join(dir, 'src/a.js'), newText: 'x' }), true);
});

test('defaultSurveyor: the tool objects handed over carry no write-class or store-class verb at all', async (t) => {
  const { dir } = makeRepo(t, { 'src/a.js': 'a\n' });
  const s = await defaultSurveyor({ workdir: dir, granted: AUTHOR_SCOUT_VERBS, ctx: false });
  t.after(() => s.cleanup());
  const names = s.tools.map((/** @type {{name: string}} */ x) => x.name);
  assert.ok(names.length > 0, 'a surveyor with no tools would pass every negative below while surveying nothing');
  for (const verb of [...WRITE_VERBS, ...STORE_VERBS]) {
    assert.ok(!names.includes(TOOL_BY_VERB[verb]), `${verb} must have no tool object to refuse in the first place`);
  }
});

test('the scout bounds are PINNED to the plan scout\'s own numbers', () => {
  // planrun does not export them, so the pin is read off its source. Two scouts
  // with two different SCOUT_MIN_BYTES are two instruments, and the one that
  // decides ABSENT is the one nobody calibrated (F59 was sized on 18 archived
  // surveys; that sizing belongs to both callers or to neither).
  const src = readFileSync(join(HERE, '..', 'src', 'planrun.js'), 'utf8');
  /** @param {string} name */
  const pinned = (name) => Number(new RegExp(`const ${name} = ([\\d_ *]+);`).exec(src)?.[1].replace(/[_ ]/g, ''));
  assert.equal(AUTHOR_SCOUT_ROUNDS, pinned('SCOUT_ROUNDS'));
  assert.equal(AUTHOR_SCOUT_BLOB_MAX, pinned('SCOUT_BLOB_MAX'));
  assert.equal(AUTHOR_SCOUT_MIN_BYTES, pinned('SCOUT_MIN_BYTES'));
});

test('the recovery prompt is a fixed constant, not composed per call', () => {
  assert.equal(typeof SCOUT_RECOVERY_PROMPT, 'string');
  assert.match(SCOUT_RECOVERY_PROMPT, /out of exploration turns/);
});

test('the re-ask turn carries the MECHANICAL reason, scrubbed, and asks for nothing but the form', () => {
  const KEY = `sk-ant-api03-${'A'.repeat(95)}`;
  assert.notEqual(redactSecrets(KEY), KEY, 'the fixture must be a shape the ONE inventory actually knows');
  const turn = scoutReaskTurn(`the survey did not parse as JSON: Unexpected token at position 1339 near token=${KEY}`);
  assert.match(turn, /MEASURED PARSE/, 'the header says the reason was measured, not judged');
  assert.match(turn, /position 1339/, 'the mechanical detail is the gap genre that converts (F38/F39)');
  assert.ok(!turn.includes(KEY), 'the classifier quotes the model\'s own text — it rides the ONE redactor on the way back out');
  assert.match(turn, /not in question/, 'the FINDINGS are not re-litigated; only the form failed');
  assert.match(turn, /ONLY the JSON object/);
  // an absent reason renders a turn, never the string "null"
  assert.ok(!/null|undefined/.test(scoutReaskTurn(/** @type {any} */ (null))));
});

// ── 5. THE MALFORMED-CLASS RETRY, AND THE RAW AS THE AUDIT ARTIFACT ─────────
//
// Run mslhn707, live: a survey that broke JSON at position 1339 was a
// FIRST-STRIKE KILL — `scout-absent`, the run over, $0.053 spent, and the raw
// text that would have said WHY thrown away with the process. Two changes, and
// the second is what makes the first decidable later:
//
//   - three attempts, HARDCODED, fired only on the TYPED malformed class. A
//     provider error, a truncation and a VALID-JSON survey with vacuous content
//     never retry: reacting to content is a designed loop, not a retry (F38/F39
//     — retrying a semantic failure pays for the same distribution twice);
//   - every attempt's raw text PERSISTS on the run's own audit trail, scrubbed
//     through the one helper, so the malformation can be read rather than
//     remembered. That record is the evidence the tool-mode escalation waits on.

/** a survey body that is UNPARSEABLE and long enough to clear the ABSENT floor */
const badBlob = (/** @type {string} */ tag = 'a') => `\`\`\`json\n{"language": "javascript", "runner": "${tag}",\n\`\`\`\n${'x'.repeat(AUTHOR_SCOUT_MIN_BYTES + 50)}`;
/** VALID JSON whose content is vacuous — the semantic class, which never retries */
const vacuousBlob = () => `\`\`\`json\n{}\n\`\`\`\n${'x'.repeat(AUTHOR_SCOUT_MIN_BYTES + 50)}`;

test('SCOUT_ATTEMPTS is a hardcoded 3, and the retryable causes are the MALFORMED class only', () => {
  assert.equal(SCOUT_ATTEMPTS, 3);
  // typed at the detection site: the gate cannot silently widen to "any ABSENT"
  assert.deepEqual([...SCOUT_RETRY_CAUSES].sort(), ['empty', 'unparseable']);
  for (const semantic of [SURVEY_CAUSES.EMPTY_OBJECT, SURVEY_CAUSES.NON_OBJECT, SURVEY_CAUSES.CALL_FAILED, SURVEY_CAUSES.SHORT]) {
    assert.ok(!SCOUT_RETRY_CAUSES.includes(semantic), `${semantic} must never retry`);
  }
});

test('classifySurvey types its cause — every ABSENT route names one, PRESENT names none', () => {
  const meta = (/** @type {string} */ blob, /** @type {any} */ over = {}) => ({
    bytes: Buffer.byteLength(blob), rounds: 3, bounded: false, recovered: false, error: null, ...over,
  });
  const at = (/** @type {string} */ b, /** @type {any} */ o = {}) => classifySurvey(b, meta(b, o));
  assert.equal(at(factsBlob()).cause, null);
  assert.equal(at(factsBlob(), { error: 'ENETUNREACH' }).cause, SURVEY_CAUSES.CALL_FAILED);
  assert.equal(at(factsBlob(), { error: 'truncated:max_tokens' }).cause, SURVEY_CAUSES.CALL_FAILED);
  assert.equal(at('   \n  ').cause, SURVEY_CAUSES.EMPTY);
  assert.equal(at('tiny').cause, SURVEY_CAUSES.SHORT);
  assert.equal(at(badBlob()).cause, SURVEY_CAUSES.UNPARSEABLE);
  assert.equal(at(`\`\`\`json\n[1,2]\n\`\`\`\n${'x'.repeat(300)}`).cause, SURVEY_CAUSES.NON_OBJECT);
  assert.equal(at(vacuousBlob()).cause, SURVEY_CAUSES.EMPTY_OBJECT);
});

test('runAuthorScout: a MALFORMED survey is re-asked, and the second attempt converts', async () => {
  const { factory, created } = scriptLoops([{ text: badBlob(), turns: 2 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'PRESENT', 'the run that used to die at strike one now converts');
  assert.equal(r.facts.runner, 'node --test');
  assert.equal(r.meta.attempts, 2);
  assert.equal(created.length, 2, 'exactly one re-ask');
  assert.deepEqual(created[1].runs[0].tools, [], 'the re-ask is TOOLLESS — the facts were already read, only the form failed');
  // the re-prompt names what failed MECHANICALLY (the converting gap genre)
  const turn = created[1].runs[0].messages.at(-1).content;
  assert.match(turn, /did not parse as JSON/);
  assert.match(turn, /position/, 'the parse position is the mechanical detail');
  // every retry is a paid call, metered into the same book under its own label
  assert.deepEqual(r.calls.map((c) => c.label), ['author-scout', 'author-scout#2']);
});

test('runAuthorScout: a retry with NO conversation to re-ask over re-runs the full survey, tools and all', async () => {
  // The fallback the ladder's `attempt === 1 || !lastMsgs?.length` arm exists for.
  // A re-ask is toolless BECAUSE the model already read the repository and only
  // the form failed — with no transcript that premise is gone, and a toolless
  // re-ask over nothing would be a bare "say it again" to a model that was never
  // shown the tree. So the fallback re-surveys. Unreachable through the shipped
  // Loop (its `msgs` starts from the caller's own messages and is never empty)
  // and reachable through the `createLoop` seam, which is what this exercises.
  const { factory, created } = scriptLoops([
    { text: badBlob(), turns: 2, msgs: [] },
    { text: factsBlob(), turns: 2 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.meta.attempts, 2);
  assert.equal(created.length, 2);
  assert.ok(created[1].runs[0].tools.length > 0, 'with no conversation to re-ask over, the retry is a full TOOLABLE survey');
  assert.equal(created[1].runs[0].messages.at(-1).content, created[0].runs[0].messages.at(-1).content,
    'and it is the survey prompt again, never the re-ask turn');
  // the CONTRAST that makes the assertions above able to fail: the same
  // malformation WITH a transcript takes the toolless re-ask arm
  const withMsgs = scriptLoops([{ text: badBlob(), turns: 2 }, { text: factsBlob(), turns: 1 }]);
  await runAuthorScout({ workdir: '/w', createLoop: withMsgs.factory, createSurveyor: stubSurveyor().createSurveyor });
  assert.deepEqual(withMsgs.created[1].runs[0].tools, []);
});

test('runAuthorScout: the attempts EXHAUST at SCOUT_ATTEMPTS and the red says after how many', async () => {
  const { factory, created } = scriptLoops([{ text: badBlob('a'), turns: 1 }, { text: badBlob('b'), turns: 1 }, { text: badBlob('c'), turns: 1 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'ABSENT');
  assert.equal(created.length, SCOUT_ATTEMPTS, 'a fourth attempt is never made, however malformed the third was');
  assert.equal(r.meta.attempts, SCOUT_ATTEMPTS);
  assert.match(r.reason, /did not parse as JSON/, 'the honest reason survives the retry');
  assert.match(r.reason, new RegExp(`after ${SCOUT_ATTEMPTS} attempts`));
  assert.equal(r.calls.length, SCOUT_ATTEMPTS, 'each attempt is metered — a retry is never a free call');
});

test('runAuthorScout: a SEMANTIC failure never retries — valid JSON with vacuous content is not malformed', async () => {
  for (const [what, text] of [['an empty object', vacuousBlob()], ['a non-object', `\`\`\`json\n[1,2]\n\`\`\`\n${'x'.repeat(300)}`]]) {
    const { factory, created } = scriptLoops([{ text, turns: 1 }, { text: factsBlob(), turns: 1 }]);
    const { createSurveyor } = stubSurveyor();
    const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
    assert.equal(r.state, 'ABSENT', what);
    assert.equal(created.length, 1, `${what} must NOT be retried — reacting to content is a designed loop, not a retry`);
    assert.equal(r.calls.length, 1);
  }
});

test('runAuthorScout: a TRUNCATED or dead call never retries — that stays provider-red routed', async () => {
  for (const err of ['truncated:max_tokens', 'ENETUNREACH']) {
    const { factory, created } = scriptLoops([{ text: badBlob(), turns: 1, error: err }, { text: factsBlob(), turns: 1 }]);
    const { createSurveyor } = stubSurveyor();
    const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
    assert.equal(r.state, 'ABSENT');
    assert.equal(r.cause, SURVEY_CAUSES.CALL_FAILED);
    assert.equal(created.length, 1, `${err} is a casualty, and a redraft on it pays for the same failure again`);
  }
});

test('runAuthorScout: the attempt cap is TIGHTEN-ONLY — an operator may lower it, never widen it', async () => {
  const script = [{ text: badBlob('a'), turns: 1 }, { text: badBlob('b'), turns: 1 }, { text: badBlob('c'), turns: 1 },
    { text: badBlob('d'), turns: 1 }, { text: badBlob('e'), turns: 1 }, { text: factsBlob(), turns: 1 }];
  for (const widened of [4, 99, Infinity]) {
    const { factory, created } = scriptLoops(script);
    const { createSurveyor } = stubSurveyor();
    const r = await runAuthorScout({ workdir: '/w', attempts: widened, createLoop: factory, createSurveyor });
    assert.equal(created.length, SCOUT_ATTEMPTS, `attempts:${widened} must clamp to the hardcoded ${SCOUT_ATTEMPTS}`);
    assert.equal(r.meta.attemptsAllowed, SCOUT_ATTEMPTS);
  }
  // and LOWER is honoured, because tightening is the operator's to do
  const { factory, created } = scriptLoops(script);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', attempts: 1, createLoop: factory, createSurveyor });
  assert.equal(created.length, 1);
  assert.equal(r.meta.attemptsAllowed, 1);
  assert.match(r.reason, /did not parse as JSON/);
  assert.ok(!/after \d+ attempts/.test(r.reason), 'one attempt is the un-retried case and says nothing about retries');
});

// ── the survey's own money ceiling ───────────────────────────────────────────
//
// The survey is the pipeline's FIRST paid stage, and its retry ladder buys up to
// three calls plus a recovery round. The attempt cap bounds how many times it may
// ask; it says nothing about what those asks cost. The ceiling binds between the
// calls, so an exhausted wallet stops the ladder instead of finishing it.

test('runAuthorScout: NO ceiling is unbounded — the attempt ladder is bounded by attempts alone', async () => {
  const { factory, created } = scriptLoops([{ text: badBlob('a'), turns: 1, costUsd: 40 },
    { text: badBlob('b'), turns: 1, costUsd: 40 }, { text: factsBlob(), turns: 1, costUsd: 40 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 3, 'nothing bounds the money when nobody set a bound');
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.budgetStop, null, 'and the field says so, rather than being absent and read as falsy either way');
});

test('runAuthorScout: the ceiling stops the RETRY LADDER between attempts, and names why it stopped', async () => {
  const { factory, created } = scriptLoops([{ text: badBlob('a'), turns: 1, costUsd: 0.04 },
    { text: badBlob('b'), turns: 1, costUsd: 0.04 }, { text: factsBlob(), turns: 1, costUsd: 0.04 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 0.07 });

  assert.equal(created.length, 2, 'two attempts fit under the ceiling; the third is never paid for');
  assert.equal(r.budgetStop, 'cap-halt');
  assert.equal(r.calls.length, 2, 'and the spend that was incurred is on the record');
  assert.equal(r.state, 'ABSENT', 'the survey is still honestly absent — the halt explains WHY it stayed that way');
});

test('runAuthorScout: a survey that cannot be PRICED stops the ladder on its own axis (F6)', async () => {
  const { factory, created } = scriptLoops([{ text: badBlob('a'), turns: 1, costUsd: null },
    { text: factsBlob(), turns: 1, costUsd: 0.01 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 5 });
  assert.equal(created.length, 1, 'the cap went blind, so the retry is never funded');
  assert.equal(r.budgetStop, 'pricing-red', 'DISTINCT from cap-halt — the money is not gone, the meter is');
});

test('runAuthorScout: the F59 RECOVERY round is behind the ceiling too — no paid call escapes it', async () => {
  // a bounded, short first call is exactly the shape that earns the reserved
  // toolless round; with the wallet already spent it does not get one
  const { factory, created } = scriptLoops([
    { text: 'tiny', turns: AUTHOR_SCOUT_ROUNDS + 2, costUsd: 0.09 },
    { text: factsBlob(), turns: 1, costUsd: 0.01 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 0.08 });
  assert.equal(created.length, 1, 'the recovery loop is never even built');
  assert.equal(r.budgetStop, 'cap-halt');
  assert.equal(r.calls.length, 1);
});

// …and the OTHER direction, which is what makes the assertion above able to
// fail: `budgetStop` names the ceiling as WHAT ENDED THE LADDER. A ceiling that
// was merely breached while the ladder ended on something else has refused
// nothing, and saying otherwise routes the operator at a number that cannot
// move the outcome. The refusal itself is unchanged in every case below — the
// same predicate, the same tally, the same call not made; only the attribution
// is at issue.

test('runAuthorScout: a breached ceiling with NO recovery pending is not a governance stop', async () => {
  // a dead socket on a ONE-turn call: `bounded` is false, so no reserved round
  // was ever due and the cap refused nothing. Reporting `cap-halt` here sends the
  // operator to raise a budget into a transport failure the money never caused.
  for (const err of ['ENETUNREACH', 'truncated:max_tokens']) {
    const { factory, created } = scriptLoops([{ text: '', turns: 1, error: err, costUsd: 0.09 }]);
    const { createSurveyor } = stubSurveyor();
    const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 0.05 });
    assert.equal(created.length, 1);
    assert.equal(r.cause, SURVEY_CAUSES.CALL_FAILED, `${err} is what ended this ladder`);
    assert.equal(r.budgetStop, null, `${err}: the ceiling refused no call, so it is not what stopped the survey`);
  }
});

test('runAuthorScout: a PRESENT survey that spent past the ceiling reports NO governance stop', async () => {
  // the ladder ended on SUCCESS. The wallet is over — and the next call is what a
  // ceiling refuses, so a survey nobody needed to re-ask has nothing refused.
  const { factory, created } = scriptLoops([{ text: factsBlob(), turns: 1, costUsd: 0.09 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 0.05 });
  assert.equal(created.length, 1);
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.budgetStop, null, 'nothing was refused, so nothing stopped on the ceiling');
});

test('runAuthorScout: an UNPRICEABLE call with no recovery pending is not a pricing-red governance stop', async () => {
  // the same rule on F6's axis: `pricing-red` says the ceiling could not be
  // enforced against a call it was about to fund. With no call pending there was
  // nothing to enforce it against.
  const { factory } = scriptLoops([{ text: '', turns: 1, error: 'ENETUNREACH', costUsd: null }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 5 });
  assert.equal(r.cause, SURVEY_CAUSES.CALL_FAILED);
  assert.equal(r.budgetStop, null);
});

test('runAuthorScout: a RETRYABLE cause under a breached ceiling still names the cap — via the ladder', async () => {
  // the discriminator that keeps the fix from being a silent capability loss: the
  // top-of-loop latch is untouched, so a malformation that WOULD have been re-asked
  // still reports the ceiling as what refused the re-ask.
  const { factory, created } = scriptLoops([{ text: badBlob(), turns: 1, costUsd: 0.09 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor, ceilingUsd: 0.05 });
  assert.equal(created.length, 1, 'the retry is never funded');
  assert.equal(r.cause, SURVEY_CAUSES.UNPARSEABLE);
  assert.equal(r.budgetStop, 'cap-halt', 'a retry WAS due, and the ceiling is what refused it');
});

test('runAuthorScout: EVERY attempt persists its raw, labelled and indexed, with the parse error beside it', async () => {
  const { factory } = scriptLoops([{ text: badBlob('one'), turns: 1 }, { text: badBlob('two'), turns: 1 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.state, 'PRESENT');
  assert.equal(r.raws.length, 3, 'the raw is the autopsy artifact — a discarded attempt is exactly the one worth reading');
  assert.deepEqual(r.raws.map((x) => x.label), ['author-scout', 'author-scout#2', 'author-scout#3']);
  assert.deepEqual(r.raws.map((x) => x.attempt), [1, 2, 3]);
  assert.match(r.raws[0].text, /"runner": "one"/, 'the raw is what the model actually said, verbatim');
  assert.match(r.raws[1].text, /"runner": "two"/);
  assert.equal(r.raws[0].cause, SURVEY_CAUSES.UNPARSEABLE, 'the typed cause rides with the raw it describes');
  assert.match(r.raws[0].reason, /did not parse as JSON/);
  assert.equal(r.raws[2].cause, null, 'the attempt that succeeded carries no failure');
  // the pairing invariant: every metered call has a raw, and vice versa
  assert.deepEqual(r.raws.map((x) => x.label), r.calls.map((c) => c.label));
});

test('runAuthorScout: the F59 recovery round persists its OWN raw beside the survey it replaced', async () => {
  const { factory } = scriptLoops([{ text: '', turns: AUTHOR_SCOUT_ROUNDS + 2 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.deepEqual(r.raws.map((x) => x.label), ['author-scout', 'author-scout-recovery']);
  assert.deepEqual(r.raws.map((x) => x.label), r.calls.map((c) => c.label), 'one raw per metered call, always');
});

test('runAuthorScout: a persisted raw is SCRUBBED — masked, never deleted, and never a second inventory', async () => {
  const secret = ['sk', 'live', 'A1b2C3d4E5f6G7h8I9j0KLMN'].join('-');
  assert.equal(scanSecrets(secret).length, 1, 'the fixture must be a shape the ONE inventory actually detects');
  const body = `${badBlob()} export ANTHROPIC_API_KEY=${secret} and the survey ends here`;
  const { factory } = scriptLoops([{ text: body, turns: 1 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.deepEqual(scanSecrets(JSON.stringify(r.raws)), [], 'a persisted raw that captures a key captures it forever');
  assert.ok(r.raws[0].text.includes('[REDACTED:'), 'the mask is the shared redactor, not a silent deletion');
  assert.match(r.raws[0].text, /and the survey ends here/, 'everything around the token survives — the raw is the autopsy');
});

// The raw's TEXT is scrubbed at creation; the verdict is STAMPED on afterwards,
// and a stamp that skips the boundary the text rode is the same hole one field
// over. `classifySurvey` quotes the transport's own error prose verbatim into
// `reason` (`the first look at your repo failed: <meta.error>`), and provider prose is the
// one string in this module nobody wrote and nobody bounds.
test('runAuthorScout: the STAMPED verdict rides the same scrub boundary as the raw it describes', async () => {
  const secret = ['sk', 'live', 'C1b2C3d4E5f6G7h8I9j0KLMN'].join('-');
  assert.equal(scanSecrets(secret).length, 1, 'the fixture must be a shape the ONE inventory actually detects');
  const { factory } = scriptLoops([
    { text: badBlob(), turns: 1, error: `ENETUNREACH POSTing with ANTHROPIC_API_KEY=${secret} to the provider` },
    { text: factsBlob(), turns: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(r.cause, SURVEY_CAUSES.CALL_FAILED);
  assert.deepEqual(scanSecrets(JSON.stringify(r.raws)), [],
    'the stamped reason is PERSISTED — a record that captures a key captures it forever');
  assert.ok(r.raws[0].reason.includes('[REDACTED:'), 'the mask is the shared redactor, not a silent deletion');
  assert.match(r.raws[0].reason, /the first look at your repo failed/, 'everything around the token survives — the raw is the autopsy');
  assert.equal(r.raws[0].cause, SURVEY_CAUSES.CALL_FAILED, 'the typed cause is enumerated and passes through untouched');
});

test('runAuthorScout: an oversized raw is TRIMMED and the trim ANNOUNCES itself (F28)', async () => {
  const huge = `${badBlob()}${'z'.repeat(RAW_PERSIST_MAX * 3)}`;
  const { factory } = scriptLoops([{ text: huge, turns: 1 }, { text: factsBlob(), turns: 1 }]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', blobMax: RAW_PERSIST_MAX * 4, createLoop: factory, createSurveyor });
  const raw = r.raws[0];
  assert.equal(raw.trimmed, true);
  assert.ok(Buffer.byteLength(raw.text) <= RAW_PERSIST_MAX + 200, `the persisted raw is bounded: ${Buffer.byteLength(raw.text)}`);
  assert.ok(raw.text.includes(RAW_TRIM_MARKER), 'a trim is never silent');
  assert.match(raw.text, new RegExp(`${RAW_PERSIST_MAX}`), 'the cap itself is named');
  assert.ok(raw.bytes > RAW_PERSIST_MAX, 'the FULL size is still reported — a bound eats detail, never evidence');
});

test('scrubRaw is the ONE persist boundary: it scrubs, bounds, and announces, for any writer', () => {
  const secret = ['sk', 'live', 'B1b2C3d4E5f6G7h8I9j0KLMN'].join('-');
  const plain = scrubRaw({ label: 'x', attempt: 1, text: `head ${secret} tail` });
  assert.deepEqual(scanSecrets(JSON.stringify(plain)), []);
  assert.match(plain.text, /head .* tail/);
  assert.equal(plain.trimmed, false);
  assert.equal(plain.cause, null);
  // absent input is absent, never an empty string pretending to be an answer
  const none = scrubRaw({ label: 'x', attempt: 2, text: null });
  assert.equal(none.text, '');
  assert.equal(none.bytes, 0);
  // multi-byte content must not be cut into a broken sequence
  // a THREE-byte character, deliberately: at the 8000-byte cap a two-byte one
  // divides evenly and the walk-back never fires, so the fixture could not show
  // the negative. `€` puts a continuation byte exactly on the cut.
  const wide = scrubRaw({ label: 'x', attempt: 3, text: '€'.repeat(RAW_PERSIST_MAX) });
  assert.equal(wide.trimmed, true);
  assert.ok(!wide.text.split(RAW_TRIM_MARKER)[0].includes('�'), 'a byte-wise cut would split a multi-byte character');
  // …and the ANNOUNCEMENT counts what was actually withheld. The multi-byte
  // walk-back can cut short of the cap, so a number derived from the cap
  // under-reports the withheld bytes — an announced bound that misstates its own
  // arithmetic is the announcement failing at its one job.
  const keptBytes = Buffer.byteLength(wide.text.split(`\n[${RAW_TRIM_MARKER}`)[0], 'utf8');
  const announced = Number(new RegExp(`${RAW_TRIM_MARKER} (\\d+) of`).exec(wide.text)?.[1]);
  assert.equal(announced, wide.bytes - keptBytes, 'withheld = full size − what was actually kept');
});

test('runAuthorScout: the verdict is stamped on the raw it DESCRIBES, not on whichever call came last', async () => {
  // a recovery that comes back SMALLER is discarded, so the blob being
  // classified is the FIRST call's — stamping the cause on the recovery's raw
  // would attribute a reading to an emission nobody judged
  const { factory, created } = scriptLoops([
    { text: 'a'.repeat(120), turns: AUTHOR_SCOUT_ROUNDS + 2 },
    { text: 'b', turns: 1 },
  ]);
  const { createSurveyor } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', createLoop: factory, createSurveyor });
  assert.equal(created.length, 2, 'the recovery must have fired for this test to mean anything');
  assert.equal(r.meta.recovered, false, 'and it must have been discarded');
  assert.deepEqual(r.raws.map((x) => x.label), ['author-scout', 'author-scout-recovery']);
  assert.equal(r.raws[0].cause, SURVEY_CAUSES.SHORT, 'the surviving blob is the one that was judged');
  assert.equal(r.raws[1].cause, null, 'the discarded emission is kept, and no verdict is invented for it');
  assert.equal(r.raws[1].text, 'b', 'kept verbatim — a discarded attempt is exactly the one worth reading');
});

// F147 (second instance; sibling fix: src/planrun.js `askFrom`, commit 031ffe1):
// `r.msgs` fed into the F59 recovery loop is a prior `loop.run()`'s returned
// transcript, which bare-agent already prepended `system` to. The recovery
// loop below is built with the same `system` and would prepend it again,
// leaving two identical system messages at index 0/1 — real OpenAI tolerates
// that; vLLM-class OpenAI-compatible backends 400 on it.
//
// `scriptLoops` (used everywhere else in this file) fully replaces bare-agent's
// `Loop`, so it never performs the real prepend and cannot see a duplicate
// either way — confirmed by hand: it read green on both the fixed and the
// reverted line. Only `runAuthorScout`'s REAL seams (`defaultLoop` — the real
// bare-agent `Loop`, left un-overridden — and `defaultSurveyor` against a real
// repo) drive the actual bare-agent prepend, so this test uses those, wired to
// `scriptedProvider` (its `messagesLog` field, added at 031ffe1 for the sibling
// planrun.js fix) as the one seam that IS meant to be faked — the provider.
test('runAuthorScout (real Loop + real provider stub): the F59 recovery round sends exactly ONE system message, not two', async (t) => {
  const { dir } = makeRepo(t, { 'src/a.js': 'a\n' });
  const provider = scriptedProvider([
    { text: 'short' }, // round 1: toolless, short reply -> bounded && short (< AUTHOR_SCOUT_MIN_BYTES)
    { text: factsBlob() }, // the F59 recovery round
  ]);
  const r = await runAuthorScout({ workdir: dir, provider, rounds: 1, ctx: false });
  assert.deepEqual(r.raws.map((x) => x.label), ['author-scout', 'author-scout-recovery'],
    'the recovery must have fired for this test to mean anything');
  assert.equal(provider.calls.length, 2, 'exactly two provider calls: the survey, then the recovery');
  const recoveryMessages = provider.messagesLog[1];
  const systemMessages = recoveryMessages.filter((/** @type {any} */ m) => m.role === 'system');
  assert.equal(systemMessages.length, 1, `expected exactly one system message, got ${systemMessages.length}`);
  assert.equal(recoveryMessages[0].role, 'system', 'the single system message stays at index 0');
});

test('runAuthorScout (F217): a REAL OpenAIProvider whose socket is reset ("socket hang up", ECONNRESET) lands as call-failed with the plain reason, cost null — never an uncaught throw', async () => {
  const { OpenAIProvider } = await import('bare-agent/providers');
  const provider = new OpenAIProvider({ apiKey: 'test-key', model: 'deepseek-flash' });
  provider._request = async () => { throw Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' }); };
  const { createSurveyor, seen } = stubSurveyor();
  const r = await runAuthorScout({ workdir: '/w', provider, attempts: 1, createSurveyor });
  assert.equal(r.state, 'ABSENT');
  assert.equal(r.cause, 'call-failed');
  assert.match(r.reason, /the connection to the provider dropped \(socket hang up\)/);
  assert.equal(seen.cleaned, 1);
});
