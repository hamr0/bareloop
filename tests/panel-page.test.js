// PANEL-BUILD.md P1 — the panel PAGE (`src/panel/index.html`). The step-map
// renderer (`buildStepMapHTML`/`wrapTitleLines`) is copied verbatim from
// `design/panel-mockup.html` into this file's inline `<script>` (one
// renderer, no second hand-authored map — the build spec's own rule). It has
// no module exports (a plain IIFE, matching the mockup it was copied from),
// so this file extracts the PURE geometry functions (no DOM calls) straight
// out of the page's own source text and evaluates them in isolation — the
// real algorithm shipped in the page, not a reimplementation of it that
// could silently drift from what actually renders.
//
// PANEL-BUILD.md §7's named gap: no fixture before this session ever had a
// step title long enough to force the map's 2-line wrap path. This proves
// that path renders without overlap/squeeze — with a REAL long step id read
// off an archived spine when one is available, and an authored one
// (labelled as such) otherwise.

import { mintParts } from './helpers/mint-status.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE_PATH = join(HERE, '..', 'src', 'panel', 'index.html');

/** Extracts the pure step-map geometry functions straight out of the page's
 * own inline script and returns them as callable functions — never a
 * reimplementation, the exact text the browser would run. */
function loadStepMapGeometry() {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function escapeXml');
  const end = html.indexOf('function renderStepMap(');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected to find the step-map geometry block in src/panel/index.html');
  const body = html.slice(start, end);
  // eslint-disable-next-line no-new-func
  const factory = new Function(`${body}
    return { buildStepMapHTML, stepMapKeyHTML, stepTitleText, stepNumberIndices, buildOrderedBoxes, partHasNoVerdict, partResultGlyph, boxRetryTry, partBoxState, tryGlyph, signOf };
  `);
  return factory();
}

test('src/panel/index.html carries exactly one step-map renderer (no second hand-authored map)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const occurrences = html.split('function buildStepMapHTML').length - 1;
  assert.equal(occurrences, 1);
});

test('buildStepMapHTML (ruling 1A): one chip per step, in the given order, each carrying its own full text', () => {
  const { buildStepMapHTML } = loadStepMapGeometry();
  const steps = [
    { title: 'scout', state: 'done', noNumber: true, attempts: [], status: { sign: '✓', word: 'passed' } },
    { title: 'plan', state: 'done', noNumber: true, attempts: [], status: { sign: '✓', word: 'passed' } },
    { title: 'doc-audit-sweep', state: 'stopped', attempts: [], status: { sign: '■', word: 'stopped' } },
  ];
  const html = buildStepMapHTML(steps);
  assert.match(html, /^<div class="map-chips" /);
  const chips = [...html.matchAll(/<span class="map-chip[^"]*"[^>]*>(.*?)\]<\/span>/g)].map((m) => m[1].replace(/<[^>]+>/g, ''));
  assert.deepEqual(chips, ['[✓ scout', '[✓ plan', '[■ 1 doc-audit-sweep']);
  // fit-to-text flow, wrapping, no horizontal scroll: the CSS contract
  const css = readFileSync(PAGE_PATH, 'utf8');
  assert.match(css, /\.map-chips\{display:flex;flex-wrap:wrap;/);
  const chipRule = css.match(/\.map-chip\{[^}]*\}/)[0];
  assert.match(chipRule, /display:inline-block;width:auto;max-width:100%/, 'as wide as its own text, never wider than the line');
  assert.match(chipRule, /overflow-wrap:anywhere/, 'a name longer than the line wraps inside its chip');
  assert.doesNotMatch(chipRule, /text-overflow|overflow:hidden|white-space:nowrap/, 'a name is never truncated');
  assert.doesNotMatch(css.match(/\.map-box\{[^}]*\}/)[0], /overflow-x:auto/, 'no horizontal scroll on the map');
});

// ---------------------------------------------------------------------------
// prefer a REAL long step id off an archived spine when one exists; fall
// back to an authored one, named as such (never presented as real).
// ---------------------------------------------------------------------------

const REAL_PATIENTS_DIR = '/home/hamr/PycharmProjects/bareloop-patients';

function findRealLongStepId() {
  if (!existsSync(REAL_PATIENTS_DIR)) return null;
  let dirs;
  try { dirs = readdirSync(REAL_PATIENTS_DIR, { withFileTypes: true }).filter((e) => e.isDirectory()); } catch { return null; }
  for (const d of dirs) {
    const dirPath = join(REAL_PATIENTS_DIR, d.name);
    let files;
    try { files = readdirSync(dirPath); } catch { continue; }
    for (const f of files.filter((n) => n.endsWith('.jsonl') && !n.endsWith('-gate-audit.jsonl') && !n.endsWith('.lag.jsonl'))) {
      let text;
      try { text = readFileSync(join(dirPath, f), 'utf8'); } catch { continue; }
      for (const line of text.split('\n')) {
        if (!line.includes('"step-start"')) continue;
        try {
          const rec = JSON.parse(line);
          if (typeof rec.step === 'string' && rec.step.length >= 30) return rec.step;
        } catch { /* skip malformed line */ }
      }
    }
  }
  return null;
}

test('step-title is never truncated, exercised with a REAL long step id when the archive has one, else an authored fixture (named honestly)', () => {
  const { buildStepMapHTML } = loadStepMapGeometry();
  const real = findRealLongStepId();
  const title = real ?? 'update-references-in-source-across-the-whole-repository-tree'; // authored fixture — no real step id in the archive reached 30+ chars at test time
  if (!real) {
    // honest label — this assertion documents that the fixture is authored, not found
    assert.ok(title.length >= 30, 'authored fixture must itself be long enough to force the wrap');
  }
  const html = buildStepMapHTML([{ title, state: 'running', attempts: [] }, { title: 'x', state: 'waiting', attempts: [] }]);
  assert.ok(html.includes(`1 ${title}]`), 'the long name is rendered in full — never truncated');
});

// ---------------------------------------------------------------------------
// Workflows/History row layout — glyph+name stays on ONE line (ellipsis,
// never wrap), meta stays on ONE line (ellipsis, never wrap onto a 3rd/4th
// line). Defect: a long real job name + runid (e.g. "pulselog-person-
// live-2-bareloop (u-mu2p83go)") was breaking the glyph off onto its own
// line and wrapping meta onto a 4th line at both 1440px and 390px, verified
// visually with real headless screenshots (see the build report).
// ---------------------------------------------------------------------------

test('rl-card markup (P9 v2): glyph+name sit in one nowrap/ellipsis line (rl-l1 > dot + rl-nm), the name carries its full text as a title, and line 2 clips too', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.ok(!html.includes('row-break'), 'the old flex-wrap row-break trick must be fully removed');
  assert.match(html, /<span class="rl-l1"><span class="dot [^]*<span class="rl-nm" title="/, 'the job card builds rl-l1 > dot + rl-nm[title]');
  const css = html.match(/<style>[\s\S]*?<\/style>/)[0];
  assert.match(css.match(/\.rl-nm\{[^}]*\}/)[0], /white-space:nowrap[^}]*text-overflow:ellipsis|text-overflow:ellipsis[^}]*white-space:nowrap/);
  assert.match(css.match(/\.rl-l2\{[^}]*\}/)[0], /white-space:nowrap/);
  assert.match(css.match(/\.rl-l2\{[^}]*\}/)[0], /text-overflow:ellipsis/);
});

test('wf-name and wf-meta-line CSS: single-line with ellipsis (never wrap) so a long job name/runid or meta string truncates instead of pushing onto extra lines', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const cssBlockMatch = html.match(/<style>[\s\S]*?<\/style>/);
  assert.ok(cssBlockMatch, 'expected an inline <style> block');
  const css = cssBlockMatch[0];
  const wfNameRule = css.match(/\.wf-name\{[^}]*\}/);
  assert.ok(wfNameRule, 'expected a .wf-name CSS rule');
  assert.match(wfNameRule[0], /white-space:nowrap/);
  assert.match(wfNameRule[0], /text-overflow:ellipsis/);
  assert.match(wfNameRule[0], /overflow:hidden/);
  const metaLineRule = css.match(/\.wf-meta-line\{[^}]*\}/);
  assert.ok(metaLineRule, 'expected a .wf-meta-line CSS rule');
  assert.match(metaLineRule[0], /white-space:nowrap/);
  assert.match(metaLineRule[0], /text-overflow:ellipsis/);
  assert.match(metaLineRule[0], /overflow:hidden/);
});

// ---------------------------------------------------------------------------
// Defect: Workflows/History row meta renders "deterministic· $1.5056· 6m08s"
// — no space BEFORE the "·" separator (only after it) once .wf-meta-line
// dropped its old flex/column-gap layout for a single nowrap/ellipsis line —
// the ONLY spacing left comes from the ::before content string itself, so it
// must carry a leading space too. design/panel-mockup.html reads
// "deterministic · $0.66 · 4m 02s" (spaced both sides).
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Defect (F196): a died-before-any-step run's synthetic "died during
// planning" placeholder box was being counted as step 1 ("steps: 0 of 1
// done"), and the map box's own title carried a "1 " number prefix as if it
// were a real step. `realSteps()` filters synthetic steps out of the
// summary count / step-card list; `stepTitleText()` skips the number prefix
// for any step flagged `noNumber` (set from `synthetic` by renderRun).
// ---------------------------------------------------------------------------

/** Extracts one named function's source text verbatim (brace-depth counted
 * from its own `function name(` marker, wherever it lives in the page). */
function extractFnSource(html, name) {
  const start = html.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `expected to find function ${name} in src/panel/index.html`);
  const braceStart = html.indexOf('{', start);
  let depth = 0;
  let i = braceStart;
  for (; i < html.length; i += 1) {
    if (html[i] === '{') depth += 1;
    else if (html[i] === '}') { depth -= 1; if (depth === 0) break; }
  }
  return html.slice(start, i + 1);
}

/** Extracts one named function's source text verbatim out of the page's own
 * inline script (never a reimplementation) and returns it as a callable. */
function extractFn(html, name) {
  // eslint-disable-next-line no-new-func
  return new Function(`${extractFnSource(html, name)}\nreturn ${name};`)();
}

/** Extracts SEVERAL named functions verbatim (any source order — function
 * DECLARATIONS hoist within the constructed scope, so a caller defined
 * earlier in the page than its own callee still resolves it) and returns the
 * one named `returnName` as a callable, with its real dependency chain
 * intact (never a reimplementation/stub of the functions it calls). */
// everything the list's search reads: the ONE row text (`rlRunParts`) and the ONE match test (`runMatchesSearch`)
const SEARCH_FNS = ['runLabel', 'rowIsLive', 'rowWallText', 'rowSpendText', 'liveSpendText', 'liveWallPhrase', 'duration', 'panelMoney', 'panelMoneyWithDraft', 'escapeXml', 'rlShortDate', 'runAtText', 'rlRunParts', 'runMatchesSearch'];
function loadFns(html, names, returnName) {
  const body = names.map((n) => extractFnSource(html, n)).join('\n');
  // eslint-disable-next-line no-new-func
  return new Function(`${body}\nreturn ${returnName};`)();
}

test('realSteps: filters out any step flagged `synthetic` (the "died during planning" placeholder), keeps real steps', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const realSteps = extractFn(html, 'realSteps');
  const steps = [
    { id: 'a', state: 'done' },
    { id: 'b', state: 'stopped' },
    { id: 'died during planning', state: 'died', synthetic: true },
  ];
  const result = realSteps(steps);
  assert.equal(result.length, 2);
  assert.ok(result.every((s) => !s.synthetic));
});

test('realSteps: a died-before-any-step run (only the synthetic placeholder) reduces to an EMPTY list — the summary must read "0 of 0"/"none started", never "0 of 1"', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const realSteps = extractFn(html, 'realSteps');
  const steps = [{ id: 'died during planning', state: 'died', synthetic: true }];
  assert.equal(realSteps(steps).length, 0);
});

test('stepTitleText: a step flagged noNumber renders WITHOUT the leading "<n> " step-number prefix a real step gets', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { stepTitleText } = loadStepMapGeometry();
  assert.equal(stepTitleText(0, { title: 'died during planning', noNumber: true }), 'died during planning');
  assert.equal(stepTitleText(0, { title: 'run the checks' }), '1 run the checks');
  assert.equal(stepTitleText(2, { title: 'run the checks' }), '3 run the checks');
  assert.ok(html.length > 0); // keep html referenced (lint)
});

// ---------------------------------------------------------------------------
// F197 (regression from 7acd320): once a "scout + plan" noNumber box was
// prepended to the map (item 1, 2026-09-26), a run's real first step started
// numbering from 2 instead of 1 — the map's own text was still numbering by
// raw array POSITION (`idx` in the steps array), not by count-of-numbered-
// boxes-so-far. On real run mu2p83go this made the only real step's box read
// "2 annotate-checks-strict" instead of "1 annotate-checks-strict".
// ---------------------------------------------------------------------------

test('buildStepMapHTML: a noNumber box (scout+plan) ahead of a real step must NOT shift the real step\'s number — first real step stays "1 <title>", never "2 <title>"', () => {
  const { buildStepMapHTML } = loadStepMapGeometry();
  const boxes = [
    { title: 'scout + plan', state: 'done', noNumber: true, attempts: [] },
    { title: 'annotate-checks-strict', state: 'done', attempts: [] },
  ];
  const svg = buildStepMapHTML(boxes, 900);
  assert.match(svg, /1 annotate-checks-strict/, `expected the real step to render as step 1, got: ${svg}`);
  assert.doesNotMatch(svg, /2 annotate-checks-strict/, `real step must not be mislabelled step 2 by the noNumber box ahead of it: ${svg}`);
});

test('buildStepMapHTML: a noNumber box (scout+plan), a real step A, a real step B, and a noNumber box (fix loop) — A is "1", B is "2", never "2"/"3"', () => {
  const { buildStepMapHTML } = loadStepMapGeometry();
  const boxes = [
    { title: 'scout + plan', state: 'done', noNumber: true, attempts: [] },
    { title: 'step A', state: 'done', attempts: [] },
    { title: 'step B', state: 'done', attempts: [] },
    { title: 'fix loop', state: 'done', noNumber: true, attempts: [] },
  ];
  const svg = buildStepMapHTML(boxes, 1200);
  assert.match(svg, /1 step A/, `expected step A labelled 1, got: ${svg}`);
  assert.match(svg, /2 step B/, `expected step B labelled 2, got: ${svg}`);
  assert.doesNotMatch(svg, /2 step A/);
  assert.doesNotMatch(svg, /3 step B/);
});

// ---------------------------------------------------------------------------
// F198: the Run tab's step-CARD list must render in the SAME order as the
// map — scout+plan, then the plan's own steps in run order, then fix loop.
// A prior build (item 1, 2026-09-26) had renderRun build the card list by
// iterating the plan's own steps FIRST, then appending a scout+plan card and
// a fix-loop card AFTER them — so on real run mu2p83go the cards read
// "1 · annotate-checks-strict", "scout + plan", "fix loop", while the map
// (built from a separately-ordered `mapBoxes` list) correctly showed
// scout+plan first. `buildOrderedBoxes()` is now the ONE ordered list that
// feeds both the map and the card list, so they cannot drift apart again.
// ---------------------------------------------------------------------------

// build item B (2026-09-26 rewrite): buildOrderedBoxes now takes
// `detail.parts` directly (src/replay.js's own ONE ordered part list) — not
// a hand-assembled {scoutPlan,steps,fixLoop} object — so the map/card list
// and the Audit tab's grouped rows read off the exact same server-computed
// list and can never drift apart (F198's own bug class, generalized).

test('buildOrderedBoxes: parts render in their own given order (scout, plan, each step, fix) — the same order the map itself renders in', () => {
  const { buildOrderedBoxes } = loadStepMapGeometry();
  const parts = [
    { kind: 'scout', label: 'scout', occurrence: null, outcome: null, attempts: [] },
    { kind: 'plan', label: 'plan', occurrence: null, outcome: null, attempts: [] },
    {
      kind: 'step', label: 'step A', occurrence: 1, outcome: 'green', attempts: [],
    },
    {
      kind: 'step', label: 'step B', occurrence: 1, outcome: 'green', attempts: [],
    },
    {
      kind: 'fix', label: 'fix', occurrence: null, outcome: 'green', attempts: [{ n: 1, outcome: 'green' }],
    },
  ];
  const ordered = buildOrderedBoxes(parts, false);
  assert.deepEqual(ordered.map((b) => b.kind), ['scout', 'plan', 'step', 'step', 'fix']);
  assert.equal(ordered[0].title, 'scout');
  assert.equal(ordered[1].title, 'plan');
  assert.equal(ordered[2].part.label, 'step A');
  assert.equal(ordered[3].part.label, 'step B');
  assert.equal(ordered[4].title, 'fix');
});

test('buildOrderedBoxes: with only a plan step of its own, the list is just that one part (no phantom boxes)', () => {
  const { buildOrderedBoxes } = loadStepMapGeometry();
  const parts = [{
    kind: 'step', label: 'only step', occurrence: 1, outcome: 'green', attempts: [],
  }];
  const ordered = buildOrderedBoxes(parts, false);
  assert.deepEqual(ordered.map((b) => b.kind), ['step']);
});

test('buildOrderedBoxes + stepNumberIndices: real step A/B keep numbers "1"/"2" regardless of the noNumber (non-step) parts around them — proves the card list and the map read numbers off the exact same list', () => {
  const { buildOrderedBoxes, stepNumberIndices } = loadStepMapGeometry();
  const parts = [
    { kind: 'scout', label: 'scout', occurrence: null, outcome: null, attempts: [] },
    {
      kind: 'step', label: 'step A', occurrence: 1, outcome: 'green', attempts: [],
    },
    {
      kind: 'step', label: 'step B', occurrence: 1, outcome: 'green', attempts: [],
    },
    {
      kind: 'fix', label: 'fix', occurrence: null, outcome: 'red', attempts: [{ n: 1, outcome: 'red' }],
    },
  ];
  const ordered = buildOrderedBoxes(parts, false);
  const numbers = stepNumberIndices(ordered);
  // ordered = [scout, step A, step B, fix] -> numbers = [-1, 0, 1, -1]
  assert.equal(numbers[1], 0); // step A displays as "1"
  assert.equal(numbers[2], 1); // step B displays as "2"
});

test('.wf-meta + .wf-meta::before separator carries a space on BOTH sides (" · "), never just a trailing space', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const cssBlockMatch = html.match(/<style>[\s\S]*?<\/style>/);
  assert.ok(cssBlockMatch, 'expected an inline <style> block');
  const css = cssBlockMatch[0];
  const sepRule = css.match(/\.wf-meta \+ \.wf-meta::before\{[^}]*\}/);
  assert.ok(sepRule, 'expected a .wf-meta + .wf-meta::before rule');
  assert.match(sepRule[0], /content:" · "/, `expected content:" · " (space both sides), got: ${sepRule[0]}`);
});

function loadToolsCacheHelpers(html) {
  const start = html.indexOf('function toolDisplayLabel');
  const end = html.indexOf('function renderRun(detail){');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected toolDisplayLabel/toolsLine/cacheLine in src/panel/index.html');
  const body = html.slice(start, end);
  // eslint-disable-next-line no-new-func
  return new Function(`${body}\nreturn { toolDisplayLabel, toolsLine, cacheLine };`)();
}

test('item 7: toolsLine — unknown (no log saved) when behaviour is null, never a fake "0 calls"', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { toolsLine } = loadToolsCacheHelpers(html);
  assert.equal(toolsLine(null), 'unknown (no log saved)');
});

test('item 7: toolsLine — a real gate-audit-derived behaviour object formats top tools by count, mirroring src/behaviour.js displayLabel', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { toolsLine } = loadToolsCacheHelpers(html);
  // real numbers from bareloop-patients u-mu2p83go.jsonl, verified against
  // `node bin/bareloop.mjs replay` in the build report.
  const behaviour = {
    totalCalls: 142, byTool: {
      shell_read: 75, shell_grep: 44, ctx_recent: 2, edit: 21,
    },
  };
  assert.equal(toolsLine(behaviour), '142 calls — read 75 · grep 44 · edit 21 · recent 2');
  assert.equal(toolsLine({ totalCalls: 0, byTool: {} }), '0 calls');
});

test('item 7: cacheLine — not recorded when memoryCache is null; real numbers otherwise, matching replay\'s own KB formula', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { cacheLine } = loadToolsCacheHelpers(html);
  assert.equal(cacheLine(null), 'not recorded');
  // real numbers from u-mu2p83go.jsonl's memory-cache record.
  assert.equal(cacheLine({ pointered: 7, bytesWithheld: 4865 }), '7 re-reads answered from memory · 4.8 KB not re-sent');
});

// ---------------------------------------------------------------------------
// hamr's ruling 2026-09-28 ("panel money 2-decimals") — panelMoney is the
// ONE money render every display in the page goes through; RED-PROVEN by
// breaking the function (dropped the <$0.01 branch, dropped the epsilon
// guard, swapped floor for round) and confirming each assertion below turns
// red before restoring — see the build report for the exact breaks used.
// ---------------------------------------------------------------------------

/** Like loadFns, but returns SEVERAL named functions at once as an object (one shared hoisted scope, so they can call each other). `extraSrc` is any additional verbatim source to prepend. */
function fnSrcOf(html, name) { return extractFnSource(html, name); }
function loadFns2(html, sourceNames, returnNames, extraSrc) {
  const body = (extraSrc ? `${extraSrc}\n` : '') + sourceNames.map((n) => extractFnSource(html, n)).join('\n');
  const returnObj = `{ ${returnNames.join(', ')} }`;
  // eslint-disable-next-line no-new-func
  return new Function(`${body}\nreturn ${returnObj};`)();
}

function loadMoneyFns(html) {
  return loadFns2(
    html,
    ['panelMoney', 'panelMoneyWithDraft', 'liveSpendText', 'liveWallPhrase', 'duration', 'rowIsLive', 'rowWallText', 'rowSpendText'],
    ['panelMoney', 'panelMoneyWithDraft', 'liveSpendText', 'liveWallPhrase', 'duration', 'rowIsLive', 'rowWallText', 'rowSpendText'],
  );
}

test('panelMoney: exact amounts round half-up to 2 decimals', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoney } = loadMoneyFns(html);
  assert.equal(panelMoney(3.71), '$3.71');
  assert.equal(panelMoney(3.71), '$3.71', 'a 4-decimal-clean value stays exact');
  assert.equal(panelMoney(0.815), '$0.82', 'exact half-up — 0.815 rounds UP to 0.82, not down (float-representation guarded)');
  assert.equal(panelMoney(0), '$0.00', 'a real exact zero prints $0.00, never "unknown"');
});

test('panelMoney: a real positive amount under a cent renders 4 decimals (hamr 2026-10-19), never "<$0.01" or "$0.00"', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoney } = loadMoneyFns(html);
  assert.equal(panelMoney(0.004), '$0.0040');
  assert.equal(panelMoney(0.0054), '$0.0054');
  assert.equal(panelMoney(0.0001), '$0.0001');
  assert.equal(panelMoney(0.00001), '<$0.0001', 'too small for 4 decimals is still never $0.00');
  assert.equal(panelMoney(0.00996), '$0.01', 'rounds up to a cent, never $0.0100');
  assert.equal(panelMoney(0.00999, true), '$0.0099', 'a floor under a cent rounds DOWN at 4 decimals');
  assert.equal(panelMoney(0.01), '$0.01');
  assert.equal(panelMoney(0), '$0.00', 'zero stays $0.00');
});

test('panelMoney: floor mode rounds DOWN, never overstating a floor as exact-higher', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoney } = loadMoneyFns(html);
  assert.equal(panelMoney(0.819, true), '$0.81', 'floor 0.819 -> $0.81, never rounded up to $0.82');
  assert.equal(panelMoney(0.82, true), '$0.82', 'a floor that lands exactly on a cent stays that cent (float-guarded, not understated)');
});

test('panelMoney: null/undefined/non-finite keeps the honest "unknown" text, never a fabricated $0', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoney } = loadMoneyFns(html);
  assert.equal(panelMoney(null), 'unknown');
  assert.equal(panelMoney(undefined), 'unknown');
  assert.equal(panelMoney(NaN), 'unknown');
});

test('panelMoney (page copy) and panelMoney2 (src/refusalwords.js, the Node owner) print identically', async () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoney } = loadMoneyFns(html);
  const { panelMoney2 } = await import('../src/refusalwords.js');
  for (const v of [0, 0.00001, 0.0001, 0.0035, 0.0054, 0.00996, 0.0099, 0.01, 0.0149, 0.815, 0.82, 3.71, 291.17, null, undefined, NaN]) {
    assert.equal(panelMoney2(v), panelMoney(v), `value ${v}`);
  }
  assert.equal(panelMoney2(0.0054), '$0.0054');
});

test('panelMoneyWithDraft: 2-decimal composite, matching src/replay.js\'s moneyWithDraft shape but at 2 decimals', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoneyWithDraft } = loadMoneyFns(html);
  assert.equal(panelMoneyWithDraft(3.71, false, 0.81, true, 5), '$3.71 run + $0.81 drafting = $4.52 of $5.00');
  // the real run mve5y8fa (run $0.0054, drafting $0.0035): every part under a cent keeps 4 decimals (hamr 2026-10-19), the sum is the rule on the true sum
  assert.equal(panelMoneyWithDraft(0.0054, false, 0.0035, true, 1), '$0.0054 run + $0.0035 drafting = $0.0089 of $1.00');
  assert.equal(panelMoneyWithDraft(0.1802, false, 0.0035, true, 0.5), '$0.18 run + $0.0035 drafting = $0.18 of $0.50');
  assert.equal(panelMoneyWithDraft(3.68, false, null, null, 5), '$3.68 of $5.00');
  assert.equal(panelMoneyWithDraft(3.68, false, null, null), '$3.68', 'no drafting share, no cap -> unchanged base render');
});

test('panelMoneyWithDraft: an INCOMPLETE drafting fold reads "at least" on BOTH the bracket and the leading figure — hamr\'s ruling 2026-09-28 (2nd addendum)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoneyWithDraft } = loadMoneyFns(html);
  assert.equal(
    panelMoneyWithDraft(3.71, false, 0.81, false, 5),
    'at least $3.71 run + at least $0.81 drafting = at least $4.52 of $5.00',
  );
});

test('panelMoneyWithDraft: an already-floor leading figure (e.g. a died run\'s own spend-floor) never doubles the "at least" prefix', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { panelMoneyWithDraft } = loadMoneyFns(html);
  assert.equal(panelMoneyWithDraft(0.018, true, null, null), 'at least $0.02');
  assert.equal(panelMoneyWithDraft(0.018, true, 0.81, false), 'at least $0.02 run + at least $0.81 drafting = at least $0.83');
});

test('rowSpendText: a died row reads its own spend-floor as "at least $X"; a live row with an incomplete draft reads "at least" on both parts', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { rowSpendText } = loadMoneyFns(html);
  assert.equal(rowSpendText({ died: true, spendFloorUsd: 0.018, spentUsd: null }), 'at least $0.02');
  assert.equal(rowSpendText({ died: false, spentUsd: 3.71, draftSpentUsd: 0.81, draftSpendComplete: true }), '$3.71 run + $0.81 drafting = $4.52');
  assert.equal(
    rowSpendText({ died: false, spentUsd: 3.71, draftSpentUsd: 0.81, draftSpendComplete: false }),
    'at least $3.71 run + at least $0.81 drafting = at least $4.52',
  );
  assert.equal(rowSpendText({ died: false, spentUsd: 3.68, draftSpentUsd: null, draftSpendComplete: null }), '$3.68', 'no drafting share -> unchanged from the plain render');
});

test('item 4: desktop (min-width:900px) bounds #BareloopPanel/.main to the viewport so each pane-body scrolls internally, never the whole page', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const cssBlockMatch = html.match(/<style>[\s\S]*?<\/style>/);
  assert.ok(cssBlockMatch);
  const css = cssBlockMatch[0];
  const desktopBlock = css.match(/@media \(min-width: 900px\)\{[\s\S]*?\n  \}/);
  assert.ok(desktopBlock, 'expected a @media (min-width: 900px) block');
  assert.match(desktopBlock[0], /#BareloopPanel\{height:100vh;min-height:0;overflow:hidden;\}/);
  assert.match(desktopBlock[0], /\.main\{overflow:hidden;\}/);
});

test('item 4: a phone-only "↑ list" back-link exists (hidden on desktop, shown under the existing 899px breakpoint)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /data-testid="back-to-list"/);
  assert.match(html, /\.back-to-list-link\{display:none;/);
  assert.match(html, /@media \(max-width: 899px\)\{ \.back-to-list-link\{display:inline-block;\} \}/);
});

test('item 4: row selection scrolls the run view into view on mobile only, gated by the same 899px breakpoint as the CSS', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /window\.matchMedia\("\(max-width: 899px\)"\)\.matches/);
  assert.match(html, /function scrollRunIntoViewMobile\(\)\{/);
  assert.match(html, /getElementById\("right-pane-anchor"\)/);
  assert.match(html, /getElementById\("left-pane-anchor"\)/);
  // the run card's click (the one delegated handler, `rlClick`) calls it
  const runRowClick = fnSrcOf(html, 'rlClick').match(/selectRun\(card\.getAttribute\("data-rl-run"\)\);[^]*getElementById\("tab-run"\)\.click\(\);[^]*scrollRunIntoViewMobile\(\);/);
  assert.ok(runRowClick, 'expected rlClick to open the Run tab and call scrollRunIntoViewMobile()');
});

test('item 5: filterRuns — no filters selected -> everything passes (each group empty = no filter for that group)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterRuns = loadFilterRunsWithSearch(html);
  const runs = [
    { checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z' },
    { checkType: 'rubric', glyph: '✗', at: '2026-01-01T00:00:00.000Z' },
  ];
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  assert.equal(filterRuns(runs, { checkTypes: [], results: [], time: 'all' }, now).length, 2);
});

test('item 5: filterRuns — checkType OR within group, AND across groups', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterRuns = loadFilterRunsWithSearch(html);
  const runs = [
    { checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z' },
    { checkType: 'rubric', glyph: '✓', at: '2026-09-20T00:00:00.000Z' },
    { checkType: 'unknown', glyph: '✓', at: '2026-09-20T00:00:00.000Z' },
    { checkType: 'deterministic', glyph: '✗', at: '2026-09-20T00:00:00.000Z' },
  ];
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  // OR within checkType group: deterministic OR rubric
  const r1 = filterRuns(runs, { checkTypes: ['deterministic', 'rubric'], results: [], time: 'all' }, now);
  assert.equal(r1.length, 3); // rows 1,2,4

  // AND across groups: checkType=deterministic AND result=✓
  const r2 = filterRuns(runs, { checkTypes: ['deterministic'], results: ['✓'], time: 'all' }, now);
  assert.deepEqual(r2, [runs[0]]);
});

test('item 5: filterRuns — time is single-select (7d/30d/all), excludes older rows and unparseable dates', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterRuns = loadFilterRunsWithSearch(html);
  const now = Date.parse('2026-09-25T12:00:00.000Z');
  const runs = [
    { checkType: 'deterministic', glyph: '✓', at: '2026-09-24T00:00:00.000Z' }, // 1 day old
    { checkType: 'deterministic', glyph: '✓', at: '2026-09-01T00:00:00.000Z' }, // 24 days old
    { checkType: 'deterministic', glyph: '✓', at: '2026-01-01T00:00:00.000Z' }, // very old
    { checkType: 'deterministic', glyph: '✓', at: 'not a date' }, // unparseable
  ];
  const r7 = filterRuns(runs, { checkTypes: [], results: [], time: '7d' }, now);
  assert.deepEqual(r7, [runs[0]]);
  const r30 = filterRuns(runs, { checkTypes: [], results: [], time: '30d' }, now);
  assert.deepEqual(r30, [runs[0], runs[1]]);
  const rAll = filterRuns(runs, { checkTypes: [], results: [], time: 'all' }, now);
  assert.equal(rAll.length, 4);
});

test('item 5 + F-panel-chip-collision: ONE filter-bar component feeds the one runs list — the checkType/result/time chip groups, a clear button, a count element; no "unknown" check-type chip', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterBarHTML = loadFilterBarHTML(html);
  const markup = filterBarHTML('runs');
  assert.match(markup, /data-testid="runs-filters"/);
  assert.match(markup, /id="runs-filter-clear"/);
  assert.match(markup, /id="runs-filter-count"/);
  assert.match(markup, /data-filter-group="checkType"/);
  assert.match(markup, /data-filter-group="result"/);
  assert.match(markup, /data-filter-group="time"/);
  assert.match(markup, /title="deterministic"[^>]*>D</);
  assert.match(markup, /title="rubric"[^>]*>R</);
  assert.doesNotMatch(markup, /data-filter-value="unknown"/);
  assert.doesNotMatch(markup, /\[&#10003;\]/);
});

test('P9 v2 D.10: the chip order is a declared array, drawn in that order: D, R, ✓, ✗, ?, ▶, ◷, 7d, 30d, all, clear', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterBarHTML = loadFilterBarHTML(html);
  const labels = [...filterBarHTML('runs').matchAll(/<button class="chip fchip"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['D', 'R', '&#10003;', '&#10007;', '?', '&#9654;', '&#9719;', '7d', '30d', 'all', 'clear']);
  assert.match(html, /var RL_CHIPS = \[/);
});

test('item 5 + F-panel-chip-collision: the shared filter-bar component wraps localStorage access in try/catch (per-viewer convenience only)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function createFilterBar');
  const end = html.indexOf('document.getElementById("runs-filterbar-anchor")');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected createFilterBar in src/panel/index.html');
  const body = html.slice(start, end);
  assert.match(body, /try\{[\s\S]*localStorage\.getItem[\s\S]*\}catch\(e\)/);
  assert.match(body, /try\{[\s\S]*localStorage\.setItem[\s\S]*\}catch\(e\)/);
});

test('item 2 (2026-09-26 merge): filterWorkflows matches a job if ANY of its runs match (not only the latest) — a one-line adapter over filterRuns, same real dependency chain as matchesSearch', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  // filterWorkflows calls filterRuns internally (never a reimplementation),
  // and filterRuns itself calls matchesSearch (item 1) — extract all three
  // (function declarations hoist, so extraction order doesn't matter) so the
  // real dependency chain is exercised rather than stubbed.
  const filterWorkflows = loadFns(html, [...SEARCH_FNS, 'filterRuns', 'filterWorkflows'], 'filterWorkflows');
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  const jobA = {
    job: 'a',
    runs: [{ runid: 'a2', job: 'a', checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z' }],
  };
  const jobB = {
    job: 'b',
    runs: [{ runid: 'b1', job: 'b', checkType: 'rubric', glyph: '✗', at: '2026-01-01T00:00:00.000Z' }],
  };
  const jobs = [jobA, jobB];
  assert.deepEqual(filterWorkflows(jobs, { checkTypes: [], results: [], time: 'all' }, now), jobs);
  assert.deepEqual(filterWorkflows(jobs, { checkTypes: ['deterministic'], results: [], time: 'all' }, now), [jobA]);
  assert.deepEqual(filterWorkflows(jobs, { checkTypes: [], results: [], time: '7d' }, now), [jobA]);
});

test('item 2 (2026-09-26 merge): filterWorkflows matches a job whose LATEST run fails a filter but an OLDER run in that same job passes it', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterWorkflows = loadFns(html, [...SEARCH_FNS, 'filterRuns', 'filterWorkflows'], 'filterWorkflows');
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  const job = {
    job: 'mixed',
    runs: [
      { runid: 'newest', job: 'mixed', checkType: 'rubric', glyph: '✗', at: '2026-09-24T00:00:00.000Z' }, // latest — does NOT match
      { runid: 'older', job: 'mixed', checkType: 'deterministic', glyph: '✓', at: '2026-09-01T00:00:00.000Z' }, // older — DOES match
    ],
  };
  const matched = filterWorkflows([job], { checkTypes: ['deterministic'], results: [], time: 'all' }, now);
  assert.equal(matched.length, 1, 'the job must still show up because an older run of it matches');
  assert.equal(matched[0].job, 'mixed');
});

test('item 6/build item B: the part card meta line carries a plain-language title (hover) explaining parts/calls/tools — no new glyph', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(
    html,
    /class="step-meta" title="a part is one piece of the run \(scout, plan, a step, replan, fix, judge\); a call is one model round"/,
  );
});

// ---------------------------------------------------------------------------
// item 1 (2026-09-25): the shared search box (job name + runid substring, AND
// with the chip filters). `filterRuns` calls `matchesSearch`, so both must be
// extracted together (same brace-matching trick the filterWorkflows test
// above already uses) — never a reimplementation of the search predicate.
// ---------------------------------------------------------------------------
function loadFilterRunsWithSearch(html) {
  return loadFns(html, [...SEARCH_FNS, 'filterRuns'], 'filterRuns');
}

function loadFilterBarHTML(html) {
  const a = html.indexOf('var RL_CHIPS = [');
  const b = html.indexOf('\n  ];', a) + 5;
  // eslint-disable-next-line no-new-func
  return new Function(`${html.slice(a, b)}\n${extractFnSource(html, 'escapeXml')}\n${extractFnSource(html, 'filterBarHTML')}\nreturn filterBarHTML;`)();
}
const runMatches = (html) => loadFns(html, SEARCH_FNS, 'runMatchesSearch');

test('item 1: runMatchesSearch — case-insensitive substring on job name or runid; empty/whitespace query = no filter', () => {
  const m = runMatches(readFileSync(PAGE_PATH, 'utf8'));
  const run = { job: 'pulselog-person', runid: 'mu2p83go', model: 'deepseek-chat' };
  assert.equal(m(run, 'PULSE'), true);
  assert.equal(m(run, 'mu2p'), true);
  assert.equal(m(run, 'nomatch'), false);
  assert.equal(m(run, ''), true);
  assert.equal(m(run, '   '), true);
});

test('item C: runMatchesSearch — also matches the model field, null model never crashes', () => {
  const m = runMatches(readFileSync(PAGE_PATH, 'utf8'));
  assert.equal(m({ job: 'j', runid: 'r', model: 'deepseek-chat' }, 'deepseek'), true);
  assert.equal(m({ job: 'j', runid: 'r', model: 'claude-sonnet-5' }, 'SONNET'), true);
  assert.equal(m({ job: 'j', runid: 'r', model: 'claude-sonnet-5' }, 'deepseek'), false);
  assert.equal(m({ job: 'j', runid: 'r', model: null }, 'deepseek'), false);
  assert.equal(m({ job: 'j', runid: 'r' }, ''), true);
});

test('P9 v2 D.8: search reads the WHOLE visible row — word, why, date text, cost, wall, model, check type, run-N and `job (run-N)`', () => {
  const m = runMatches(readFileSync(PAGE_PATH, 'utf8'));
  const run = {
    job: 'pulselog', runid: 'mu2p83go', runNo: 2, at: '2026-10-04T10:00:00.000Z', model: 'deepseek-flash', checkType: 'rubric',
    status: { sign: '✗', word: 'capped' }, endedLine: 'money cap $0.50', spentUsd: 0.41, spendComplete: true, wall: '20m00s',
  };
  for (const q of ['run-2', 'RUN-2', 'pulselog (run-2)', 'capped', 'money cap', '$0.41', '20m00s', 'rubric', 'deepseek-flash']) assert.equal(m(run, q), true, q);
  assert.equal(m(run, '10/04'), true, 'the date as the card shows it (local MM/DD)');
  assert.equal(m(run, 'run-3'), false);
  assert.equal(m({ ...run, runNo: undefined }, 'run-2'), false, 'no runNo never false-matches');
  const filterRuns = loadFilterRunsWithSearch(readFileSync(PAGE_PATH, 'utf8'));
  const runs = [{ job: 'a', runid: 'x1', runNo: 1 }, { job: 'a', runid: 'x2', runNo: 2 }];
  assert.deepEqual(filterRuns(runs, { search: 'run-2' }).map((r) => r.runid), ['x2']);
});

test('item 1: filterRuns — search is AND with the chip groups, matches job or runid', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterRuns = loadFilterRunsWithSearch(html);
  const runs = [
    { job: 'pulselog-person', runid: 'mu2p83go', checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z' },
    { job: 'other-job', runid: 'xyz123', checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z' },
  ];
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  // matches by job substring
  assert.deepEqual(filterRuns(runs, { checkTypes: [], results: [], time: 'all', search: 'pulse' }, now), [runs[0]]);
  // matches by runid substring
  assert.deepEqual(filterRuns(runs, { checkTypes: [], results: [], time: 'all', search: 'xyz' }, now), [runs[1]]);
  // AND with a chip filter that would otherwise pass both
  assert.deepEqual(filterRuns(runs, { checkTypes: ['deterministic'], results: [], time: 'all', search: 'nomatch' }, now), []);
  // no search key at all behaves as before (undefined -> no filter)
  assert.equal(filterRuns(runs, { checkTypes: [], results: [], time: 'all' }, now).length, 2);
});

test('item C: filterRuns — search also matches the run\'s model field', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterRuns = loadFilterRunsWithSearch(html);
  const runs = [
    {
      job: 'pulselog-person', runid: 'mu2p83go', model: 'deepseek-chat', checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z',
    },
    {
      job: 'other-job', runid: 'xyz123', model: 'claude-sonnet-5', checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z',
    },
  ];
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  assert.deepEqual(filterRuns(runs, { checkTypes: [], results: [], time: 'all', search: 'deepseek' }, now), [runs[0]]);
  assert.deepEqual(filterRuns(runs, { checkTypes: [], results: [], time: 'all', search: 'sonnet' }, now), [runs[1]]);
  assert.deepEqual(filterRuns(runs, { checkTypes: [], results: [], time: 'all', search: 'nomodel' }, now), []);
});

test('item C: filterWorkflows — search matches a run\'s own model field, off the job\'s real per-run list', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterWorkflows = loadFns(html, [...SEARCH_FNS, 'filterRuns', 'filterWorkflows'], 'filterWorkflows');
  const now = Date.parse('2026-09-25T00:00:00.000Z');
  const jobs = [
    {
      job: 'a',
      runs: [{
        runid: 'a1', job: 'a', checkType: 'deterministic', glyph: '✓', at: '2026-09-20T00:00:00.000Z', model: 'deepseek-chat',
      }],
    },
    {
      job: 'b',
      runs: [{
        runid: 'b1', job: 'b', checkType: 'rubric', glyph: '✗', at: '2026-01-01T00:00:00.000Z', model: 'claude-sonnet-5',
      }],
    },
  ];
  assert.deepEqual(filterWorkflows(jobs, { checkTypes: [], results: [], time: 'all', search: 'deepseek' }, now), [jobs[0]]);
  assert.deepEqual(filterWorkflows(jobs, { checkTypes: [], results: [], time: 'all', search: 'sonnet' }, now), [jobs[1]]);
});

test('item 1: the search input exists in the shared filter bar for both scopes, and clear empties it', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const filterBarHTML = loadFilterBarHTML(html);
  const markup = filterBarHTML('runs');
  assert.match(markup, /id="runs-filter-search"/);
  assert.match(markup, /data-testid="runs-filter-search"/);
  // clear resets search to "" alongside the chip groups
  assert.match(html, /state = \{ checkTypes: \[\], results: \[\], time: "all", search: "", scheduledOnly: false \};/);
});

test('P9 v2 O item 5 (replaces D.11 "search jobs and runs…"): the Runs search placeholder is `job, run-23, or date 10/13` (words per am8)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /placeholder="job, run-23, or date 10\/13" /);
  assert.doesNotMatch(html, /placeholder="search jobs and runs/);
});

test('item 1: search state persists via the same localStorage key as the chip filters', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /search: typeof parsed\.search === "string" \? parsed\.search : ""/);
  assert.match(html, /searchInput\.addEventListener\("input"/);
});

// ---------------------------------------------------------------------------
// item 2 (2026-09-25): Audit tab — model-call rows + round column
// ---------------------------------------------------------------------------

// item 1 (2026-09-26 build spec): renderAudit's own per-row cells (round/
// action/path/decision) now come from ONE shared set of auditXCellHtml
// builders (`auditIsModelCall`/`auditRoundCellHtml`/`auditActionCellHtml`/
// `auditPathCellHtml`/`auditDecisionCellHtml`/`auditRowClassName`, defined
// right after `duration()`) — the SAME functions the Grouped view's rounds
// table (`renderRoundHeaderRow`/`renderRoundToolRow`) calls, so the two views
// can never drift on how a model-call row vs a tool-call row reads. These
// tests move from pinning renderAudit's own inline body to pinning that
// shared builder region instead.
function auditCellBuilderSource(html) {
  const start = html.indexOf('function auditIsModelCall(r){');
  const end = html.indexOf('// item 7: tools/cache summary rows');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected the shared auditXCellHtml builders in src/panel/index.html');
  return html.slice(start, end);
}

test('item 2: audit table header carries a Round column, and the shared cell builders render a model-call row distinctly from a tool-call row', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /<thead><tr><th>Round<\/th><th>Step<\/th><th>Action<\/th><th>File<\/th><th>Decision<\/th><th>Time<\/th><\/tr><\/thead>/);
  const body = auditCellBuilderSource(html);
  assert.match(body, /r\.kind === "model-call"/);
  assert.match(body, /"model call"/);
  assert.match(body, /r\.costUsd/);
  assert.match(body, /r\.tokens/);
  assert.match(body, /r\.durationMs/);
  assert.match(body, /typeof r\.round === "number"/);
});

test('item: Decision cell for a model-call row shows only cost/tokens/duration, no "model call" badge text; Action cell carries that label instead', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const body = auditCellBuilderSource(html);
  // decisionCell for a model-call row is built from the joined cost/tokens/duration
  // bits alone — no "badge cyan"/"model call" wrapper the way the old markup had.
  assert.doesNotMatch(body, /badge cyan\\">model call/);
  const decisionAssign = body.slice(body.indexOf('function auditDecisionCellHtml'), body.indexOf('function auditRowClassName'));
  assert.doesNotMatch(decisionAssign.slice(0, decisionAssign.indexOf('return "<span')), /model call/);
  assert.match(decisionAssign, /return escapeXml\(bits\.join\(" · "\)\)/);
  // Action cell keeps identifying a model-call row as such.
  assert.match(body, /auditIsModelCall\(r\) \? "model call" : escapeXml\(r\.actionText \|\| r\.action \|\| "unknown"\)/);
});

test('item: Audit table cells are built in Round, Step, Action, Path, Decision, Time order, matching the header', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function renderAudit(result){');
  const end = html.indexOf('document.querySelectorAll(".chip[data-filter]").forEach(function(chip){');
  const body = html.slice(start, end);
  const trStart = body.indexOf('tr.innerHTML =');
  const trEnd = body.indexOf(';', body.indexOf('auditTimeCellHtml(r)'));
  const trBody = body.slice(trStart, trEnd);
  const roundIdx = trBody.indexOf('roundCell');
  const stepIdx = trBody.indexOf('stepCell');
  const actionIdx = trBody.indexOf('auditActionCellHtml(r)');
  const pathIdx = trBody.indexOf('pathCell');
  const decisionIdx = trBody.indexOf('decisionCell');
  const timeIdx = trBody.indexOf('auditTimeCellHtml(r)');
  assert.ok(roundIdx < stepIdx && stepIdx < actionIdx && actionIdx < pathIdx && pathIdx < decisionIdx && decisionIdx < timeIdx,
    `expected Round < Step < Action < Path < Decision < Time in tr.innerHTML build order, got: ${trBody}`);
});

test('item: Audit table header cells are sticky on scroll, inside a bounded self-scrolling wrapper (pane-body alone does not reliably scroll on mobile)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /\[data-testid="audit-table"\] th\{[^}]*position:sticky/);
  assert.match(html, /\[data-testid="audit-table"\] th\{[^}]*top:0/);
  assert.match(html, /\[data-testid="audit-table"\] th\{[^}]*z-index:\s*\d/);
  // th already carries a solid background (var(--panel2)) so scrolled rows
  // don't show through underneath the sticky header.
  assert.match(html, /th\{[^}]*background:var\(--panel2\)/);
  // the table itself has a bounded, always-scrolling wrapper — on mobile
  // #BareloopPanel/.main are unbound and the PAGE scrolls, so .pane-body
  // never develops its own scroll offset there and a sticky th anchored
  // only to it would scroll away with the page (verified live at 390px).
  assert.match(html, /\.audit-table-scroll\{[^}]*overflow:auto/);
  assert.match(html, /<div class="audit-table-scroll">\s*<table data-testid="audit-table">/);
});

test('build item C rewrite (2026-09-26): renderAudit\'s Step cell shows a tooltip on a null part (round-part reason, never the old phase-string/ts-heuristic wording) and appends "· aN" when an attempt number is present', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function renderAudit(result){');
  const end = html.indexOf('document.querySelectorAll(".chip[data-filter]").forEach(function(chip){');
  const body = html.slice(start, end);
  assert.match(body, /r\.partLabel === null/);
  assert.match(body, /before the first model call/);
  assert.match(body, /r\.reason === "unassigned"/);
  assert.doesNotMatch(body, /final check/, 'the old ts-window "final-check" heuristic must be gone, replaced by the round\'s own seq matched against parts');
  assert.match(body, /typeof r\.attemptN === "number"/);
});

test('item 3 (2026-09-26): the shared Path cell builder shows "&mdash;" (never "unknown") for a model-call row', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const body = auditCellBuilderSource(html);
  assert.match(body, /if\(auditIsModelCall\(r\)\) return "&mdash;";/);
});

// ---------------------------------------------------------------------------
// item 2 (2026-09-26 build spec): short (tree-root-relative) paths in BOTH
// the Flat and Grouped views, full absolute path kept in a title tooltip —
// server sends both `path` (full) and `pathShort`, never losing information.
// ---------------------------------------------------------------------------

test('item 2: auditPathCellHtml shows pathShort with the full path in a title tooltip, falling back to the full path when no pathShort was resolvable', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const body = auditCellBuilderSource(html);
  const fnStart = body.indexOf('function auditPathCellHtml');
  const fnEnd = body.indexOf('function auditDecisionCellHtml');
  const fn = body.slice(fnStart, fnEnd);
  assert.match(fn, /var full = r\.path \|\| "unknown";/);
  assert.match(fn, /var shown = r\.pathShort \|\| r\.path \|\| "unknown";/);
  assert.match(fn, /title="[^"]*escapeXml\(full\)/);
  assert.match(fn, /escapeXml\(shown\)/);
});

// ---------------------------------------------------------------------------
// item 1 (2026-09-26 build spec): the Grouped view's rounds render as a real
// TABLE (Round · Action · Path · Decision · Time), the round's own model call
// as a distinct header row, reusing the SAME cell builders as Flat.
// ---------------------------------------------------------------------------

test('item 1: renderRoundsPage builds a real table (thead + rounds-table), the round header row visually distinct, tool-call rows via the shared cell builders', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /function renderRoundHeaderRow\(r\)\{/);
  assert.match(html, /class="round-header-row"/);
  assert.match(html, /function renderRoundToolRow\(tc\)\{/);
  assert.match(html, /auditRowClassName\(tc\)/, 'a denied tool-call row must reuse the same row-blocked class Flat uses');
  assert.match(html, /<table class="rounds-table" data-testid="rounds-table">/);
  assert.match(html, /<thead><tr><th>Round<\/th><th>Action<\/th><th>File<\/th><th>Decision<\/th><th>Time<\/th><\/tr><\/thead>/);
  // wrapped in the same scroll/sticky-header wrapper Flat uses
  assert.match(html, /<div class="audit-table-scroll"><table class="rounds-table"/);
  // still keeps pagination working across the load-more append path (item 5)
  assert.match(html, /tbody = roundsEl\.querySelector\(".rounds-table tbody"\);/);
});

test('item 1: the round-header-row is visually distinct (its own CSS rule), and the rounds table shares Flat\'s sticky-header rule via .audit-table-scroll', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /tr\.round-header-row td\{[^}]*background:var\(--panel2\)/);
  assert.match(html, /tr\.round-header-row td\{[^}]*font-weight:700/);
  assert.match(html, /\.audit-table-scroll table th\{[^}]*position:sticky/);
});

// ---------------------------------------------------------------------------
// fix (2026-09-28): Time cell overflowed the Audit tab sideways at 390px by
// showing the full ISO timestamp. `auditShortTime`/`auditTimeCellHtml` shows
// `HH:MM:SS` taken from the ISO string AS-IS (UTC, no local-time conversion),
// full ISO kept in the cell's `title`; ONE helper shared by the Flat table
// and both Grouped-view rounds-table row builders.
// ---------------------------------------------------------------------------

test('fix: auditShortTime extracts HH:MM:SS as-is from an ISO string, no timezone conversion', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function auditShortTime(');
  const end = html.indexOf('function auditTimeCellHtml(');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected auditShortTime in src/panel/index.html');
  const fn = new Function('String', html.slice(start, end) + 'return auditShortTime;')(String);
  assert.strictEqual(fn('2026-09-27T08:20:58.924Z'), '08:20:58');
  assert.strictEqual(fn(null), null);
  assert.strictEqual(fn(undefined), null);
});

test('fix: auditTimeCellHtml renders the short time with the full ISO string in a title tooltip', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  // auditTimeCellHtml calls escapeXml + auditShortTime; load both plus the
  // real escapeXml implementation so the helper runs for real, not stubbed.
  const escStart = html.indexOf('function escapeXml(');
  const escEnd = html.indexOf('function ', escStart + 20);
  const escSrc = html.slice(escStart, escEnd);
  const helpersStart = html.indexOf('function auditShortTime(');
  const helpersEnd = html.indexOf('// item 7: tools/cache summary rows');
  assert.ok(helpersStart !== -1 && helpersEnd !== -1 && helpersEnd > helpersStart, 'expected auditShortTime/auditTimeCellHtml in src/panel/index.html');
  const helpersSrc = html.slice(helpersStart, helpersEnd);
  const fn = new Function('String', escSrc + helpersSrc + 'return auditTimeCellHtml;')(String);
  const withTime = fn({ time: '2026-09-27T08:20:58.924Z' });
  assert.match(withTime, /^<span title="2026-09-27T08:20:58\.924Z">08:20:58<\/span>$/);
  assert.strictEqual(fn({}), 'unknown');
});

test('fix: all three Audit-tab Time cells (Flat table row, Grouped round-header row, Grouped tool-call row) use the shared auditTimeCellHtml helper, not a duplicate', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  // Flat table (renderAudit)
  const flatStart = html.indexOf('function renderAudit(result){');
  const flatEnd = html.indexOf('document.querySelectorAll(".chip[data-filter]").forEach(function(chip){');
  assert.match(html.slice(flatStart, flatEnd), /auditTimeCellHtml\(r\)/);
  // Grouped round-header row (the round's own model call)
  const headStart = html.indexOf('function renderRoundHeaderRow(r){');
  const headEnd = html.indexOf('function renderRoundToolRow(');
  assert.match(html.slice(headStart, headEnd), /auditTimeCellHtml\(pseudo\)/);
  // Grouped tool-call row
  const toolStart = html.indexOf('function renderRoundToolRow(tc){');
  const toolEnd = html.indexOf('function renderRoundRows(');
  assert.match(html.slice(toolStart, toolEnd), /auditTimeCellHtml\(tc\)/);
  // no leftover raw-ISO rendering at any of the three call sites
  assert.doesNotMatch(html.slice(flatStart, flatEnd), /escapeXml\(r\.time/);
  assert.doesNotMatch(html.slice(headStart, headEnd), /escapeXml\(pseudo\.time/);
  assert.doesNotMatch(html.slice(toolStart, toolEnd), /escapeXml\(tc\.time/);
});

test('fix: the Raw log view is untouched — result.raw is rendered verbatim, not run through the time helper', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /document\.getElementById\("audit-rawlog"\)\.textContent = result\.raw \|\| "";/);
});

// ---------------------------------------------------------------------------
// item 3 (2026-09-25): tools line shows EVERY tool (no top-5 truncation),
// plus the "offered, never used" second line.
// ---------------------------------------------------------------------------

function loadToolsFns(html) {
  const start = html.indexOf('function toolDisplayLabel(');
  const end = html.indexOf('function renderRun(detail){');
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected toolDisplayLabel/toolsLine/offeredLine in src/panel/index.html');
  const body = html.slice(start, end);
  // eslint-disable-next-line no-new-func
  return new Function(`${body}\nreturn { toolsLine, offeredLine };`)();
}

test('item 3: toolsLine lists EVERY tool used, no top-5 truncation, sorted by count descending', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { toolsLine } = loadToolsFns(html);
  const behaviour = {
    totalCalls: 7,
    byTool: {
      shell_read: 3, shell_grep: 1, edit: 1, ctx_recall: 1, ctx_get: 1,
    },
  };
  const line = toolsLine(behaviour);
  assert.match(line, /^7 calls —/);
  // all 5 distinct tools present, not truncated to fewer
  ['read', 'grep', 'edit', 'recall', 'get'].forEach((name) => {
    assert.ok(line.indexOf(name) !== -1, `expected "${name}" in tools line: ${line}`);
  });
  assert.doesNotMatch(line, /…/);
});

test('item 3 (2026-09-26 revision): offeredLine — the FULL granted-tools list, joined verbatim, never subtracted against what was used; null only when nothing was offered at all', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const { offeredLine } = loadToolsFns(html);
  assert.equal(offeredLine(['read', 'grep', 'edit', 'write', 'recall', 'get']), 'read · grep · edit · write · recall · get');
  // still shown even when every offered tool was actually used — no subtraction
  assert.equal(offeredLine(['read', 'edit']), 'read · edit');
  assert.equal(offeredLine(null), null); // no granted list at all
  assert.equal(offeredLine([]), null);
});

test('item 3: the Run summary carries a hidden "offered" row that paintOfferedRow fills from the Job tab\'s own granted-tools list', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /id="summary-offered-row" hidden/);
  assert.match(html, /var lastJobToolsList = null;/);
  assert.match(html, /function paintOfferedRow\(\)\{/);
  assert.match(html, /lastJobToolsList = Array\.isArray\(job\.toolsList\) \? job\.toolsList : null;\s*\n\s*paintOfferedRow\(\);/);
  assert.doesNotMatch(html, /lastRunBehaviour/, 'offeredLine no longer looks at run behaviour, so the module var must be gone entirely, not dead');
});

// ---------------------------------------------------------------------------
// item 4 (2026-09-25): map boxes show attempts inline
// ---------------------------------------------------------------------------

test('item 4: attemptsInlineText / stepTitleText — attempts append to the box title as "attempt N [check/cross]" (the sign is the server\'s status, read not derived)', () => {
  const { attemptsInlineText, stepTitleText } = (function(){
    const html = readFileSync(PAGE_PATH, 'utf8');
    const start = html.indexOf('function signOf(');
    const end = html.indexOf('function renderStepMap(');
    const body = html.slice(start, end);
    // eslint-disable-next-line no-new-func
    return new Function(`${body}\nreturn { attemptsInlineText, stepTitleText };`)();
  })();
  const red = { key: 'failed', sign: '✗', word: 'failed' };
  const green = { key: 'passed', sign: '✓', word: 'passed' };
  assert.equal(attemptsInlineText([]), '');
  assert.equal(attemptsInlineText(null), '');
  assert.equal(
    attemptsInlineText([{ n: 1, outcome: 'red', status: red }, { n: 2, outcome: 'green', status: green }]),
    'attempt 1 ✗ · attempt 2 ✓',
  );
  assert.equal(stepTitleText(0, { title: 'annotate-checks', attempts: [] }), '1 annotate-checks');
  assert.equal(
    stepTitleText(0, { title: 'annotate-checks', attempts: [{ n: 1, outcome: 'green', status: green }] }),
    '1 annotate-checks — attempt 1 ✓',
  );
});

test('build item B: buildOrderedBoxes feeds each part\'s own attempts into the map data (never a step-shaped re-derivation), except a no-verdict part kind (scout/plan/replan/judge) which shows no inline attempt/result glyph at all', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /attempts: partHasNoVerdict\(part\) \? \[\] : \(Array\.isArray\(part\.attempts\) \? part\.attempts : \[\]\)/);
});

// live-check regression (caught on a real headless render of mu2p83go, see
// build report): a scout/plan/replan/judge part's ONE attempt is always the
// wholePartAttempt synthetic placeholder (outcome:null) — before this fix,
// buildOrderedBoxes fed that straight into the map/card display and it
// rendered as a bare "attempt 1 ?" / a trailing "· ?" on every such box,
// reading as an unresolved result when nothing was ever judged there.
test('build item B RED-PROOF: partResultGlyph/partHasNoVerdict — scout/plan/replan/judge (no per-part verdict) render NO result glyph at all, never a fabricated "?"; step/fix/run (a real verdict) still do', () => {
  const { buildOrderedBoxes, partHasNoVerdict, partResultGlyph } = loadStepMapGeometry();
  const noVerdictKinds = ['scout', 'plan', 'replan', 'judge'];
  noVerdictKinds.forEach((kind) => {
    const part = {
      kind, label: kind, occurrence: null, outcome: null, attempts: [{ n: 1, outcome: null }],
    };
    assert.equal(partHasNoVerdict(part), true, `${kind} must be a no-verdict kind`);
    const [minted] = mintParts([part]);
    const [box] = buildOrderedBoxes([minted]);
    assert.deepEqual(box.attempts, [], `${kind}'s synthetic attempt must not reach map/card display`);
    assert.equal(partResultGlyph(minted, box), null, `${kind} must render no result glyph at all`);
  });
  // a real single-attempt step (a genuine green) still shows its glyph —
  // wrapped in a plain inline colour span (`glyphSpan`), the part-card renderer inserts this string via innerHTML.
  const [stepPart] = mintParts([{
    kind: 'step', label: 'x', occurrence: 1, outcome: 'green', attempts: [{ n: 1, outcome: 'green' }],
  }]);
  const [stepBox] = buildOrderedBoxes([stepPart]);
  assert.equal(partResultGlyph(stepPart, stepBox), '<span class="glyph-green">✓</span>');
  // a multi-attempt fix loop still joins every attempt's own glyph, each in its own colour span.
  const [fixPart] = mintParts([{
    kind: 'fix', label: 'fix', occurrence: null, outcome: 'green', attempts: [{ n: 1, outcome: 'red' }, { n: 2, outcome: 'green' }],
  }]);
  const [fixBox] = buildOrderedBoxes([fixPart]);
  assert.equal(partResultGlyph(fixPart, fixBox), '<span class="glyph-red">✗</span><span class="glyph-green">✓</span>');
});

// Panel P2 defect 2 (hamr-watched run mujjtrvd, 2026-09-27): `partBoxState`
// checks `part.outcome` BEFORE `isLastLivePart`, so a live run's own
// still-open fix-loop part must carry `outcome: null` (fixed at the source,
// src/replay.js — see tests/replay.test.js's mujjtrvd-midrun.jsonl fixture
// test) for this check to ever reach the isLastLivePart branch at all. This
// test proves the PANEL side of that fix: given the now-correct null
// outcome, the last live part reads "running" (with a pulsing map dot, this
// file's own `s.state === "running"` branch), never "stopped".
//
// item 1 (2026-09-27, panel P2 defect: "a running attempt shows the died
// glyph"): hamr's glyph ruling reserves "?" for DIED only — an open attempt
// on a run that is genuinely still running must read the same "▶" the run
// glyph itself uses for "in progress", never the died "?". This test was
// updated in that same fix: it used to assert the openFixPart's result
// glyph was "?" even while `box.state === 'running'`, which was itself the
// bug this item fixes.
test('build item (2026-09-27, panel P2 defect 2 + item 1): a live run\'s LAST part with outcome null reads state "running", never "stopped" — and its result glyph is "▶" (open, live), never the died "?" or a fabricated "✗"', () => {
  const { buildOrderedBoxes, partBoxState, partResultGlyph } = loadStepMapGeometry();
  const open = { kind: 'fix', label: 'fix', occurrence: null, outcome: null, attempts: [{ n: 1, outcome: null }] };
  // the SERVER says running (src/panel/server.js withStatuses): the last part of a running run
  const [live] = mintParts([open], { runKey: 'running' });
  const [box] = buildOrderedBoxes([live]);
  assert.equal(box.state, 'running', 'a live run\'s last part with outcome null must read running');
  assert.equal(partBoxState(live), 'running');
  assert.equal(partResultGlyph(live, box), '▶', 'the live box\'s own result glyph must be "▶", not the died "?"');
  assert.equal(box.status.word, 'running');
  // the same part on a run that DIED reads died, sign ?
  const [dead] = mintParts([open], { died: true });
  const [deadBox] = buildOrderedBoxes([dead]);
  assert.equal(deadBox.state, 'died');
  assert.equal(partResultGlyph(dead, deadBox), '?');
  // a part with a red outcome stays stopped, even as the last part of a running run
  const [red] = mintParts([{ ...open, outcome: 'red' }], { runKey: 'running' });
  assert.equal(partBoxState(red), 'stopped');
});

// A part its leg's halt cut off on a DIED run: the server stamps `status.key === 'died'` on it (outcome null), and its
// box must read "died" — never fall through to the green "done" state (or "running", even as the last part).
test('partBoxState: an open part whose status is died reads "died"', () => {
  const { partBoxState } = loadStepMapGeometry();
  const diedPart = {
    kind: 'step', label: 'x', occurrence: 1, outcome: null, status: { key: 'died' }, attempts: [{ n: 1, outcome: null }],
  };
  assert.equal(partBoxState(diedPart), 'died');
});

// item 1 RED-PROOF, real fixture (mujjtrvd-midrun.jsonl via replayRun): the SAME parts data read as a genuinely live run (the server's
// status says running) and as a died variant (status died) — the open attempt renders "▶" live, "?" died. A finished run's
// (real, non-null-outcome) attempts are unaffected either way.
test('item 1 RED-PROOF (real fixture mujjtrvd-midrun): the open attempt on step 2 reads ▶ when the run is live, ? when it is a died variant of the same parts, and finished attempts are unchanged', async () => {
  const { replayRun } = await import('../src/replay.js');
  const { buildOrderedBoxes, partResultGlyph } = loadStepMapGeometry();
  const spinePath = new URL('./fixtures/mujjtrvd-midrun.jsonl', import.meta.url).pathname;
  const spine = readFileSync(spinePath, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const s = replayRun(spine, [], { runId: 'mujjtrvd' });
  const lastPart = s.parts[s.parts.length - 1];
  assert.equal(lastPart.kind, 'step', 'precondition: step 2 (still running) is the last part on this slice');
  assert.equal(lastPart.outcome, null, 'precondition: the open attempt has no outcome yet');

  const liveParts = mintParts(s.parts, { runKey: 'running' });
  const liveBoxes = buildOrderedBoxes(liveParts);
  const liveLastBox = liveBoxes[liveBoxes.length - 1];
  assert.equal(liveLastBox.state, 'running');
  assert.equal(partResultGlyph(liveParts[liveParts.length - 1], liveLastBox), '▶', 'live variant: open attempt reads ▶, never the died ?');

  const diedParts = mintParts(s.parts, { died: true });
  const diedBoxes = buildOrderedBoxes(diedParts);
  const diedLastBox = diedBoxes[diedBoxes.length - 1];
  assert.notEqual(diedLastBox.state, 'running', 'a died variant\'s last part must never read as running');
  assert.equal(partResultGlyph(diedParts[diedParts.length - 1], diedLastBox), '?', 'died variant: the same open attempt reads the died ?');

  // finished: the earlier, resolved attempts read the same on both
  liveParts.slice(0, -1).forEach((p, i) => {
    assert.deepEqual(p.attempts.map((a) => a.status.sign), diedParts[i].attempts.map((a) => a.status.sign));
  });
});

// wiring check: every caller that draws an attempt's sign reads the server's status (src/panel/status.js attemptStatusFor, attached in
// getRunDetail); none re-derives live/died/outcome. Regex-checked against the shipped source text (the grid builder is DOM-only).
test('item 1: every attempt-sign call site reads the server\'s status (map title, part cards / Audit headers via partResultGlyph, and the Audit grid\'s try columns)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /function tryGlyph\(a\)\{/);
  assert.match(html, /function signOf\(x\)\{/);
  assert.match(html, /glyph: signOf\(t\),/, 'a step try column');
  assert.match(html, /glyph: tryGlyph\(a\), hint/, 'a fix try column (a try with no verdict reads ?)');
  assert.match(html, /glyphSpan\(tryGlyph\(a\)\)\; \}\)\.join\(""\)/, 'the part header joins each try\'s tryGlyph');
  assert.match(html, /buildGridBody\(body, idx, part, box\.state === "running"\)/, 'the Audit tab passes its own box\'s live-ness into the grid builder');
});

// ---------------------------------------------------------------------------
// Panel P2 defect 1 (hamr-watched run mujjtrvd, 2026-09-27): the [▶] glyph
// itself pulses wherever a live run's `.dot.amber` is shown (runs list rows,
// the Workflows job row, the run header) — same rhythm as the map box's own
// running-part dot (opacity 1 -> 0.3 -> 1, 1.2s), off by
// `prefers-reduced-motion: reduce`. `.dot.amber` is minted only for glyph
// "▶" (glyphForOutcome, src/panel/server.js), never for a died [?] or
// finished [✓]/[✗] run, so scoping the animation to this one CSS selector
// alone already excludes every non-live state.
// ---------------------------------------------------------------------------
test('src/panel/index.html: .dot.pulse (the live [▶] glyph and a run waiting for Accept; RULED 2026-10-15) pulses via a keyframe animation, disabled under prefers-reduced-motion', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const amberRuleMatch = html.match(/\.dot\.pulse::before\{[^}]*\}/);
  assert.ok(amberRuleMatch, 'expected a .dot.pulse::before rule');
  assert.match(amberRuleMatch[0], /animation\s*:/, '.dot.pulse::before must declare a pulsing animation');
  assert.match(html, /@keyframes\s+pulse-glyph\s*\{[^}]*0%[^}]*100%[^}]*opacity\s*:\s*1[\s\S]*?50%[^}]*opacity\s*:\s*0\.3/, 'expected a pulse-glyph keyframe going 1 -> 0.3 -> 1, matching the map dot\'s own rhythm');
  const reducedMotionBlock = html.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{([^}]*\.dot\.pulse::before\s*\{[^}]*\})/);
  assert.ok(reducedMotionBlock, 'expected prefers-reduced-motion: reduce to turn the .dot.pulse pulse off');
  assert.match(reducedMotionBlock[1], /animation\s*:\s*none/);
  // never for a died [?] (magenta) or finished [✓]/[✗] (green/red) dot.
  ['green', 'red', 'magenta', 'grey'].forEach((cls) => {
    const rule = html.match(new RegExp(`\\.dot\\.${cls}::before\\{[^}]*\\}`));
    assert.ok(rule, `expected a .dot.${cls}::before rule`);
    assert.doesNotMatch(rule[0], /animation/, `.dot.${cls} must never pulse`);
  });
});

// ---------------------------------------------------------------------------
// build item C (2026-09-26 rewrite): the Run tab's cards no longer expand at
// all (build spec item B — "Remove Run-tab card expand/attempts/rounds UI");
// this coverage moves to its Audit-tab equivalent — the grouped-by-part rows
// render collapsed-by-default toggles and lazy-load rounds via the SAME
// /api/runs/:runid/rounds?part=<i>&attempt=<n> endpoint on expand.
// ---------------------------------------------------------------------------

test('build item C: Audit tab grouped rows render collapsed-by-default part toggles, and lazy-load rounds via /api/runs/:runid/rounds?part=<i> on expand', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /audit-part-toggle/);
  assert.match(html, /body\.className = "audit-part-body";\s*\n\s*body\.hidden = !startExpanded;/);
  assert.match(html, /roundsEl\.className = "rounds-list"/, 'a part with no sub-loop expands straight to its rounds table');
  assert.match(html, /class="rounds-fold" data-fxrounds=/, 'the grid folds each try\'s rounds, fetched lazily on open');
  assert.match(html, /function loadRounds\(/);
  assert.match(html, /"part=" \+ encodeURIComponent\(partIndex\) \+ "&attempt=" \+ encodeURIComponent\(attempt\.n\) \+ "&offset=" \+ offset/);
  assert.match(html, /"\/api\/runs\/" \+ encodeURIComponent\(currentRunid\) \+ "\/rounds\?" \+ params/);
});

test('item 5: renderRoundsPage builds "showing A–B of N" text and a load-more button only when more rounds remain', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.ok(html.indexOf("var pageInfo = '<div class=\"hint\">showing ' + (data.offset + 1) +") !== -1, 'expected the "showing A of B" pagination text builder in src/panel/index.html');
  assert.ok(html.indexOf("+ shownTo + ' of ' + data.totalRounds + '</div>';") !== -1);
  assert.match(html, /var hasMore = shownTo < data\.totalRounds;/);
  assert.match(html, /var loadMoreHtml = hasMore \? '<button class="btn small rounds-load-more"/);
  // toolLogSaved:false renders the honest "no log saved" line, never a fake empty tool-call list
  assert.match(html, /tool calls: no log saved/);
  // a round's check result renders with the same green\/red badge vocabulary as everywhere else
  assert.match(html, /data\.check\.outcome === "green" \? "green" : "red"/);
});

// ---------------------------------------------------------------------------
// item 6 (2026-09-25): "took" (finished/died) vs "elapsed" (live [▶] only)
// ---------------------------------------------------------------------------

test('item 6: run-counters reads "took Xs" for a finished or died run, "Xs elapsed" only for a live [▶] run (with a job-end reached OR died — the still-running-with-no-end case is build item 6 2026-09-28\'s liveWallPhrase instead)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.ok(html.indexOf('var isLive = detail.glyph === "▶" && !detail.died;') !== -1);
  assert.ok(html.indexOf('wallPhrase = isLive ? (wallText + " elapsed") : ("took " + wallText);') !== -1);
});

// ---------------------------------------------------------------------------
// item 2 (2026-09-26 build spec): Workflows and History merge into ONE left
// "Runs" tab with a [Workflows]/[History] toggle over a single shared filter
// bar. Coverage here: the left-tab markup itself, the toggle's default +
// localStorage persistence, groupRunsByJob (the client-side replacement for
// the deleted /api/workflows endpoint), and the "match ANY run, auto-expand
// a job whose latest run doesn't match" rules — off a real archived job name
// (bareagent-u-types, run mshcpdg4) wherever the build report names one.
// ---------------------------------------------------------------------------

test('item 2: left pane has ONE "Runs" tab — the old separate tab ids and the Workflows / History switch are gone (P9 v2)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /data-testid="left-tab-runs"/);
  assert.doesNotMatch(html, /data-testid="left-tab-workflows"/);
  assert.doesNotMatch(html, /data-testid="left-tab-history"/);
  assert.doesNotMatch(html, /runs-view-workflows|runs-view-history|data-runs-view/);
});

test('item 2: ONE filter bar anchor ("runs" scope) feeds the one runs list', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /id="runs-filterbar-anchor"/);
  assert.doesNotMatch(html, /workflows-filterbar-anchor|history-filterbar-anchor|var historyFilterBar|var workflowsFilterBar/);
  assert.match(html, /filterBarHTML\("runs"\)/);
});

test('boxRetryTry: the one shared rule — a box with >1 attempts reports its final try number, a single-attempt or no-verdict (attempts: []) box reports 0', () => {
  const { boxRetryTry } = loadStepMapGeometry();
  assert.equal(boxRetryTry({ attempts: [{ n: 1, outcome: 'red' }, { n: 2, outcome: 'red' }, { n: 3, outcome: 'green' }] }), 3);
  assert.equal(boxRetryTry({ attempts: [{ n: 1, outcome: 'green' }] }), 0);
  assert.equal(boxRetryTry({ attempts: [] }), 0);
});

test('buildStepMapHTML: a step with 3 attempts renders a dashed-border chip marked "try 3"', () => {
  const { buildOrderedBoxes, buildStepMapHTML } = loadStepMapGeometry();
  const parts = [
    {
      kind: 'step', label: 'flaky step', occurrence: 1, outcome: 'green',
      attempts: [{ n: 1, outcome: 'red' }, { n: 2, outcome: 'red' }, { n: 3, outcome: 'green' }],
    },
  ];
  const html = buildStepMapHTML(buildOrderedBoxes(parts, false));
  assert.match(html, /class="map-chip [^"]*\bretry\b[^"]*"[^>]*data-retry="3"/);
  assert.match(readFileSync(PAGE_PATH, 'utf8'), /\.map-chip\.retry\{border-style:dashed;\}/);
});

test('buildStepMapHTML: a fix loop with 4 attempts renders a dashed-border chip marked "try 4"', () => {
  const { buildOrderedBoxes, buildStepMapHTML } = loadStepMapGeometry();
  const parts = [
    {
      kind: 'fix', label: 'fix', occurrence: null, outcome: 'green',
      attempts: [
        { n: 1, outcome: 'red' }, { n: 2, outcome: 'red' }, { n: 3, outcome: 'red' }, { n: 4, outcome: 'green' },
      ],
    },
  ];
  const html = buildStepMapHTML(buildOrderedBoxes(parts, false));
  assert.match(html, /\bretry\b[^"]*"[^>]*data-retry="4"/);
});

test('buildStepMapHTML: a single-attempt step and a no-verdict part (e.g. plan) render NO retry mark', () => {
  const { buildOrderedBoxes, buildStepMapHTML } = loadStepMapGeometry();
  const parts = [
    { kind: 'plan', label: 'plan', occurrence: null, outcome: null, attempts: [] },
    { kind: 'step', label: 'clean step', occurrence: 1, outcome: 'green', attempts: [{ n: 1, outcome: 'green' }] },
  ];
  const html = buildStepMapHTML(buildOrderedBoxes(parts, false));
  assert.doesNotMatch(html, /\bretry\b|data-retry/, 'no box here has >1 attempts, so no retry mark should render');
});

test('MAP: no sign legend (hamr 2026-10-04); one small line-style key `dashed box = retry · dotted edge = resumed after` sits under the MAP; each step card carries its own sign + word', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.doesNotMatch(html, /stepMapLegendHTML|map-legend/);
  assert.doesNotMatch(html, /dot green"><\/span>done|dot magenta"><\/span>died/);
  assert.match(html, /class="step-state"[^]*?class="st-word"/);
  const src = html.slice(html.indexOf('function stepMapKeyHTML('), html.indexOf('function renderStepMap('));
  // eslint-disable-next-line no-new-func
  const key = new Function(src + '\nreturn stepMapKeyHTML;')();
  assert.match(key([{}]), /↻N = took N tries \(dashed box\)<\/span><\/div>$/);
  assert.doesNotMatch(key([{}]), /dotted/);
  assert.match(key([{}, { resumedNext: true }]), /↻N = took N tries \(dashed box\)<\/span><span>dotted edge = resumed after<\/span>/);
  assert.match(html, /buildStepMapHTML\(steps\) \+ stepMapKeyHTML\(steps\)/);
});

// ---------------------------------------------------------------------------
// P2 (PANEL-BUILD.md, 2026-09-27 rulings) — the single poll owner that
// drives the left Runs list (every 2s tick, Q1=A) and the open run's own
// detail (only while it's live, stopping once it dies or gets a real
// verdict). The five functions below (`sig`, `withScrollPreserved`,
// `refreshRunsList`, `refreshOpenRun`, `pollTick`) are extracted VERBATIM
// out of the page (never a reimplementation) and driven against a tiny
// hand-rolled fake DOM + a fully injectable `getJSON` stub — same posture
// as `makeWorkflowsPage` above (no jsdom — one-dep budget).
//
// Fail-first proof: none of these five function names exist anywhere in
// the pre-P2 page (`git show 16825a7:src/panel/index.html` — the branch
// HEAD before this session's polling commit) — `extractFnSource` would
// throw "expected to find function X" for every one of them, so every test
// below is a genuine red against the pre-change source, not a vacuous pass.
// ---------------------------------------------------------------------------

/** A fake element with just enough surface for the poll functions'
 * scrollTop save/restore and the failure-streak note's textContent. */
function makeScrollEl() {
  return { scrollTop: 0, textContent: '' };
}

/**
 * Builds the real poll functions (`pollTick`/`refreshRunsList`/
 * `refreshOpenRun`) extracted verbatim from the page, wired to a fake
 * `document` and a fully test-controlled `getJSON(path)` stub (never a real
 * `fetch` — these tests exercise the polling/staleness/skip logic on top of
 * it, not the fetch wrapper itself). `runsFilterBar.setItems` and
 * `renderRun` are recording stubs; `setItems`'s stub additionally resets
 * `left-pane-body`'s scrollTop to 0 to simulate a real DOM rebuild, so the
 * scroll-preservation test is a genuine proof of `withScrollPreserved`
 * restoring it, not a vacuous "nothing touched it anyway" pass.
 * @param {(path: string) => Promise<any>} getJSONImpl
 */
function makePollHarness(getJSONImpl) {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const src = [
    extractFnSource(html, 'sig'),
    extractFnSource(html, 'withScrollPreserved'),
    extractFnSource(html, 'paintOnline'),
    extractFnSource(html, 'refreshRunsList'),
    extractFnSource(html, 'refreshOpenRun'),
    extractFnSource(html, 'pollTick'),
  ].join('\n');

  const elementsById = {};
  const doc = {
    hidden: false,
    getElementById(id) {
      if (!elementsById[id]) elementsById[id] = makeScrollEl();
      return elementsById[id];
    },
  };

  const getJSONCalls = [];
  const renderRunCalls = [];
  const setItemsCalls = [];

  // eslint-disable-next-line no-new-func
  const factory = new Function('document', 'getJSONImpl', 'getJSONCalls', 'renderRunCalls', 'setItemsCalls', `
    function getJSON(path){ getJSONCalls.push(path); return getJSONImpl(path); }
    function setRunsData(result){ setItemsCalls.push(result.runs); }
    function tickSince(){}
    var runsFilterBar = {
      refresh: function(){
        var el = document.getElementById("left-pane-body");
        if (el) el.scrollTop = 0; // simulates a real innerHTML rebuild resetting scroll
      }
    };
    function renderRun(detail){ renderRunCalls.push(detail); }
    var currentRunid = null;
    var runIsLive = false;
    var openRefetches = false;
    var lastOpenFetchAt = 0;
    var selectToken = 0;
    var lastRunsSig = null;
    var lastRunsPayloadSig = null;
    var lastRunDetailSig = null;
    var openStatusSig = null;
    function statusSigOf(r){ return r ? String(r.glyph) + "|" + (r.status && r.status.word ? r.status.word : "") : null; }
    var lastRunsListRefreshAt = 0;
    var RUNS_LIST_POLL_MS = 10000;
    var pollFailStreak = 0;
    ${src}
    return {
      pollTick: pollTick,
      refreshRunsList: refreshRunsList,
      refreshOpenRun: refreshOpenRun,
      setCurrentRunid: function(v){ currentRunid = v; },
      getCurrentRunid: function(){ return currentRunid; },
      setRunIsLive: function(v){ runIsLive = v; },
      getRunIsLive: function(){ return runIsLive; },
      bumpSelectToken: function(){ selectToken += 1; return selectToken; },
      setLastRunsListRefreshAt: function(v){ lastRunsListRefreshAt = v; },
      getLastRunsListRefreshAt: function(){ return lastRunsListRefreshAt; },
    };
  `);
  const page = factory(doc, getJSONImpl, getJSONCalls, renderRunCalls, setItemsCalls);
  return {
    ...page, doc, getJSONCalls, renderRunCalls, setItemsCalls,
  };
}

/** A promise + its own resolve/reject, for controlling exactly when an
 * in-flight `getJSON` response lands relative to other test actions
 * (the stale-response race test needs this). */
function deferredPromise() {
  let resolve;
  const promise = new Promise((res) => { resolve = res; });
  return { promise, resolve };
}

test('refreshOpenRun: fetches the open live run and calls renderRun once for a changed payload', async () => {
  const h = makePollHarness((path) => {
    assert.equal(path, '/api/runs/r1');
    return Promise.resolve({ glyph: '▶', died: false, x: 1 });
  });
  h.setCurrentRunid('r1');
  h.setRunIsLive(true);
  await h.refreshOpenRun();
  assert.equal(h.renderRunCalls.length, 1);
  assert.deepEqual(h.renderRunCalls[0], { glyph: '▶', died: false, x: 1 });
  assert.equal(h.getRunIsLive(), true, 'a still-running glyph keeps runIsLive true');
});

test('refreshOpenRun: a run that reaches a real verdict (✓) flips runIsLive false, and the NEXT tick fetches nothing more', async () => {
  let calls = 0;
  const h = makePollHarness(() => { calls += 1; return Promise.resolve({ glyph: '✓', died: false }); });
  h.setCurrentRunid('r1');
  h.setRunIsLive(true);
  await h.refreshOpenRun();
  assert.equal(h.getRunIsLive(), false, 'a real verdict must stop the poll for this run');
  assert.equal(calls, 1);
  await h.refreshOpenRun(); // caller (pollTick) would call this again on the next 2s tick
  assert.equal(calls, 1, 'no fetch at all once the run is no longer live — poll for THIS run has stopped');
});

test('refreshOpenRun: a died run (glyph ?) also flips runIsLive false — died stops the poll same as a real verdict', async () => {
  const h = makePollHarness(() => Promise.resolve({ glyph: '?', died: true }));
  h.setCurrentRunid('r1');
  h.setRunIsLive(true);
  await h.refreshOpenRun();
  assert.equal(h.getRunIsLive(), false);
});

test('refreshOpenRun: a stale in-flight response for a run switched away from never overwrites the newer selection', async () => {
  const d = deferredPromise();
  const h = makePollHarness(() => d.promise);
  h.setCurrentRunid('r1');
  h.setRunIsLive(true);
  const inFlight = h.refreshOpenRun(); // request for r1 now in flight
  // the person clicks a different run mid-poll — selectRun's own token bump
  h.setCurrentRunid('r2');
  h.bumpSelectToken();
  d.resolve({ glyph: '▶', died: false }); // r1's stale response finally lands
  await inFlight;
  assert.equal(h.renderRunCalls.length, 0, 'a stale r1 response must never render onto the r2 selection now open');
});

test('refreshOpenRun: an unchanged payload does not call renderRun a second time', async () => {
  const payload = { glyph: '▶', died: false, x: 1 };
  const h = makePollHarness(() => Promise.resolve(payload));
  h.setCurrentRunid('r1');
  h.setRunIsLive(true);
  await h.refreshOpenRun();
  await h.refreshOpenRun();
  assert.equal(h.renderRunCalls.length, 1, 'the second identical payload must not rebuild the DOM again');
});

test('refreshOpenRun: does nothing (no fetch) when no run is selected, or the selected run is not live', async () => {
  let calls = 0;
  const h = makePollHarness(() => { calls += 1; return Promise.resolve({ glyph: '▶', died: false }); });
  await h.refreshOpenRun(); // no currentRunid at all
  assert.equal(calls, 0);
  h.setCurrentRunid('r1');
  h.setRunIsLive(false); // e.g. already died/finished
  await h.refreshOpenRun();
  assert.equal(calls, 0);
});

test('refreshRunsList: skips re-render (setRunsData + repaint) when the fetched payload is unchanged, still re-renders on a real change', async () => {
  let payload = { runs: [{ runid: 'a' }] };
  const h = makePollHarness(() => Promise.resolve(payload));
  // force:true on every call here — this test is about the SIGNATURE dedup
  // (setItems skipped on an unchanged payload), not the 10s list throttle,
  // which has its own dedicated tests below.
  await h.refreshRunsList(true);
  assert.equal(h.setItemsCalls.length, 1);
  await h.refreshRunsList(true); // identical payload
  assert.equal(h.setItemsCalls.length, 1, 'an unchanged runs list must not rebuild the DOM again');
  payload = { runs: [{ runid: 'a' }, { runid: 'b' }] };
  await h.refreshRunsList(true);
  assert.equal(h.setItemsCalls.length, 2, 'a real change must still re-render');
});

test('refreshRunsList: preserves the left pane\'s scrollTop across a poll-driven re-render', async () => {
  const h = makePollHarness(() => Promise.resolve({ runs: [{ runid: 'a' }] }));
  h.doc.getElementById('left-pane-body').scrollTop = 240;
  await h.refreshRunsList();
  // the setItems stub itself resets scrollTop to 0 (simulating a real
  // rebuild) — this only stays 240 if withScrollPreserved actually restores
  // it afterward, not merely because nothing touched it.
  assert.equal(h.doc.getElementById('left-pane-body').scrollTop, 240);
});

test('refreshRunsList: a failing fetch keeps the last good state and only surfaces a note after 3 consecutive failures', async () => {
  const h = makePollHarness(() => Promise.reject(new Error('boom')));
  // force:true — this test is about the failure-streak counter, not the
  // 10s list throttle (each call here must actually reach the fetch).
  await h.refreshRunsList(true);
  await h.refreshRunsList(true);
  assert.equal(h.doc.getElementById('runs-filter-count').textContent, '', 'no alarming note before 3 consecutive failures');
  await h.refreshRunsList(true);
  assert.match(h.doc.getElementById('runs-filter-count').textContent, /fetch failing/);
  assert.equal(h.setItemsCalls.length, 0, 'never wiped/rebuilt the list on a failed fetch');
});

// ---------------------------------------------------------------------------
// F195 (docs/wiki/FINDINGS.md) — hamr's ruling B, 2026-09-27: the Runs list
// throttles to a 10s refresh (RUNS_LIST_POLL_MS) instead of every 2s tick;
// the open run's own detail is unaffected. Fail-first: RUNS_LIST_POLL_MS
// and the `force` param on `refreshRunsList`/`pollTick` do not exist on the
// pre-throttle page — these tests red against that source.
// ---------------------------------------------------------------------------

test('refreshRunsList: a call made again immediately (well under 10s) skips the fetch entirely', async () => {
  let calls = 0;
  const h = makePollHarness(() => { calls += 1; return Promise.resolve({ runs: [{ runid: 'a' }] }); });
  await h.refreshRunsList();
  assert.equal(calls, 1);
  await h.refreshRunsList(); // called again immediately — well under RUNS_LIST_POLL_MS
  assert.equal(calls, 1, 'a tick inside the 10s window must not re-fetch the list at all');
});

test('refreshRunsList: fetches again once RUNS_LIST_POLL_MS has elapsed since the last real fetch', async () => {
  let calls = 0;
  const h = makePollHarness(() => { calls += 1; return Promise.resolve({ runs: [{ runid: 'a' }] }); });
  await h.refreshRunsList();
  assert.equal(calls, 1);
  h.setLastRunsListRefreshAt(Date.now() - 10001); // simulate 10s+ having elapsed
  await h.refreshRunsList();
  assert.equal(calls, 2, 'once the throttle window has elapsed, the tick must fetch again');
});

test('refreshRunsList: force:true bypasses the throttle regardless of elapsed time', async () => {
  let calls = 0;
  const h = makePollHarness(() => { calls += 1; return Promise.resolve({ runs: [{ runid: 'a' }] }); });
  await h.refreshRunsList();
  await h.refreshRunsList(true); // immediately again, but forced
  assert.equal(calls, 2, 'force:true must always reach the fetch, throttle or not');
});

test('pollTick: forces one immediate runs-list refresh the moment the open run stops being live', async () => {
  let runsCalls = 0;
  const h = makePollHarness((path) => {
    if (path === '/api/runs') { runsCalls += 1; return Promise.resolve({ runs: [] }); }
    return Promise.resolve({ glyph: '✓', died: false }); // the open run just finished
  });
  h.setCurrentRunid('r1');
  h.setRunIsLive(true);
  await h.pollTick();
  assert.equal(h.getRunIsLive(), false);
  assert.equal(runsCalls, 2, 'one throttled list call at tick start, one forced call once the run ends');
});

test('pollTick: does NOT force an extra list refresh when the open run was already not live', async () => {
  let runsCalls = 0;
  const h = makePollHarness((path) => {
    if (path === '/api/runs') { runsCalls += 1; return Promise.resolve({ runs: [] }); }
    return Promise.resolve({ glyph: '✓', died: false });
  });
  h.setCurrentRunid('r1');
  h.setRunIsLive(false); // already finished before this tick
  await h.pollTick();
  assert.equal(runsCalls, 1, 'no run-ended transition this tick — only the normal (throttled) list call');
});

test('pollTick: visibilitychange-style forced tick refreshes the list even inside the 10s window', async () => {
  let runsCalls = 0;
  const h = makePollHarness((path) => {
    if (path === '/api/runs') { runsCalls += 1; return Promise.resolve({ runs: [] }); }
    return Promise.resolve({ glyph: '▶', died: false });
  });
  await h.refreshRunsList(); // normal call, sets lastRunsListRefreshAt
  assert.equal(runsCalls, 1);
  await h.pollTick(true); // the page wires this on visibilitychange when the tab returns
  assert.equal(runsCalls, 2, 'a forced catch-up tick must not be swallowed by the 10s throttle');
});

test('buildStepMapHTML: a running chip pulses (CSS), a done/waiting chip does not', () => {
  const { buildOrderedBoxes, buildStepMapHTML } = loadStepMapGeometry();
  const parts = [
    { kind: 'step', label: 'a', occurrence: 1, outcome: 'green', attempts: [{ n: 1, outcome: 'green' }] },
    { kind: 'step', label: 'b', occurrence: 1, outcome: null, attempts: [] },
  ];
  const html = buildStepMapHTML(buildOrderedBoxes(mintParts(parts, { runKey: 'running' }))); // the server says the last part is the running one
  assert.equal([...html.matchAll(/class="map-chip s-running/g)].length, 1, 'exactly one running chip');
  assert.match(readFileSync(PAGE_PATH, 'utf8'), /\.map-chip\.s-running \.chip-sign\{animation:chip-pulse/);
});

test('pollTick: does nothing while document.hidden is true, and resumes fetching once visible again', async () => {
  let calls = 0;
  const h = makePollHarness(() => { calls += 1; return Promise.resolve({ runs: [] }); });
  h.doc.hidden = true;
  h.pollTick();
  await Promise.resolve();
  await Promise.resolve();
  assert.equal(calls, 0, 'a hidden tab must not poll');
  h.doc.hidden = false;
  h.pollTick();
  await Promise.resolve();
  await Promise.resolve();
  assert.ok(calls >= 1, 'a visible tab does poll');
});

// PANEL-BUILD.md P3 visual-contract fixes (2026-09-27): the built Chat tab
// had drifted from design/panel-mockup.html on form-control font/width and
// on the disabled look of the primary action buttons. These assertions pin
// the ported rules so a future edit can't silently drop them again.

test('Chat tab CSS: inputs/selects inherit the page monospace font (ported verbatim from the mockup, not left at the browser UA sans default)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(
    html,
    /input,select\{font:inherit;padding:6px 8px;border:1px solid var\(--border-strong\);border-radius:0;background:var\(--bg\);color:var\(--text\);\}/,
    'expected the mockup-verbatim input,select{font:inherit;...} rule'
  );
  assert.match(html, /input::placeholder\{color:var\(--text-faint\);\}/, 'expected the mockup-verbatim input::placeholder rule');
});

test('Chat tab CSS: .field inputs/selects are full width (mockup .field input,.field select{width:100%}), not left at the browser default half-width', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /\.field input,\.field select\{width:100%;\}/);
});

test('Chat tab CSS: #chat-msg is the ~2x-height, 2px-border text box from the mockup', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /#chat-msg\{min-height:64px;padding:8px 12px;border:2px solid var\(--field-border\);background:var\(--field-bg\);\}/);
});

test('Chat tab markup: the ONE main button starts disabled in the served HTML (before any session/phase exists, it must not be clickable)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const mainTag = html.match(/<button class="btn primary wide" type="button" id="chat-main-btn"[^>]*>/)[0];
  assert.match(mainTag, /\bdisabled\b/, 'expected chat-main-btn to render disabled by default');
});

test('Chat tab CSS: a disabled .btn.primary is visibly different from the enabled primary fill (not just opacity on the same blue), so Sign & run / Start drafting do not look clickable while disabled', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const m = html.match(/\.btn\.primary:disabled\{([^}]*)\}/);
  assert.ok(m, 'expected a .btn.primary:disabled override rule');
  assert.ok(!/--primary-bg/.test(m[1]), 'a disabled primary button must not keep the enabled primary-bg background token');
  assert.match(m[1], /background:var\(--btn-bg\)/);
  assert.match(m[1], /color:var\(--text-faint\)/);
});

// fix (2026-09-28, hamr's ruling "one cap covers drafting + run", supersedes
// the P3 Q2=A drafting-cap-field tests above): the separate Drafting $ cap
// field is GONE — drafting now runs under the same Cap $ every run does.
test('Job card cap row: $ cap | Time cap only (P4b: no Token price field anywhere); there is no separate Drafting $ cap field', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const capRowStart = html.indexOf('<div class="cap-row"');
  const block = html.slice(capRowStart, html.indexOf('<div class="hint" id="chat-card-error"'));
  const moneyIdx = block.indexOf('jf-cap-money');
  const timeIdx = block.indexOf('jf-cap-time');
  assert.ok(moneyIdx !== -1 && timeIdx !== -1, 'expected both cap fields present');
  assert.ok(moneyIdx < timeIdx, 'expected order $ cap, Time cap');
  assert.doesNotMatch(html, /jf-price|Token price/, 'the Token price field is gone (P4b: no price anywhere)');
  assert.doesNotMatch(html, /jf-cap-draft/, 'the separate Drafting $ cap field is gone (superseded 2026-09-28)');
});

test('fix (2026-09-29): the cap-row is two equal full-width columns (Cap $ | Time cap) at every width, no stacking media rule', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /\.cap-row\{display:grid;grid-template-columns:minmax\(0,1fr\) minmax\(0,1fr\);/);
  assert.doesNotMatch(html, /\.cap-row\{grid-template-columns:1fr;\}/);
});

test('fix (2026-09-28): the cap-row labels read "Cap $" and "Time cap (min)"; no "Drafting cap $" label exists', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /<label for="jf-cap-money">Cap \$ <span class="req">required<\/span><\/label>/);
  assert.match(html, /<label for="jf-cap-time">Time cap \(min\)<\/label>/);
  assert.doesNotMatch(html, /Drafting cap \$/);
});

test('build item 5 (2026-09-28): the page opens on the Chat tab by default — tab-chat is aria-selected, panel-chat is active/visible, panel-runs starts hidden', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /<button role="tab" id="tab-chat" aria-controls="panel-chat" aria-selected="true"/);
  assert.match(html, /<button role="tab" id="tab-runs" aria-controls="panel-runs" aria-selected="false"/);
  assert.match(html, /<section id="panel-chat" class="tabpanel active"/);
  const runsSectionTag = html.match(/<section id="panel-runs"[^>]*>/)[0];
  assert.match(runsSectionTag, /\bhidden\b/, 'panel-runs must start hidden so Chat is the visible left pane on load');
});

test('build item 5 RED-PROOF (2026-09-28): the initial /api/runs load no longer force-clicks the LEFT "tab-runs" tab — only the RIGHT "tab-run" details tab', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('getJSON("/api/runs").then(function(result){');
  const end = html.indexOf('startPolling();', start) + 'startPolling();'.length;
  assert.ok(start !== -1 && end > start, 'expected the initial /api/runs load block to be present');
  const block = html.slice(start, end);
  assert.doesNotMatch(block, /tab-runs"\)\.click\(\)/, 'the left-pane Runs tab must not be auto-clicked on load (build item 5: Chat is the default)');
  assert.match(block, /tab-run"\)\.click\(\)/, 'the right-pane Run details tab still loads the newest run, ready for when the person switches to Runs themselves');
});

test('progress list (2026-10-05 placement): ONE list element sits under the chat thread, directly above the ask box, hidden until a session has steps', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /<ol class="chat-steps" id="chat-progress-row"[^>]*hidden><\/ol>/);
  const at = (id) => html.indexOf(`id="${id}"`);
  assert.ok(at('job-card') < at('chat-thread') && at('chat-thread') < at('chat-progress-row'), 'job card, then thread, then the progress list');
  assert.ok(at('chat-progress-row') < at('chat-action-error') && at('chat-action-error') < html.indexOf('<textarea id="chat-msg"') && html.indexOf('<textarea id="chat-msg"') < at('chat-main-btn'), 'progress list, action error, ask box, main button');
  assert.doesNotMatch(html, /chat-progress-glyph|chat-progress-label|\[progress\./, 'the old glyph+label row is gone');
});

test('progress list (2026-10-05): renderProgress reports a change only when the content changed; renderActions scrolls the newest line into view only then, only while live, and never focuses', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const row = { hidden: true, innerHTML: '', lastElementChild: null };
  const rp = ['renderProgress', 'progressLabelFor', 'escapeXml'].map((n) => extractFnSource(html, n)).join('\n');
  const ra = extractFnSource(html, 'renderActions');
  let scrolls = 0; let lastArg = null;
  const li = { scrollIntoView: (o) => { scrolls += 1; lastArg = o; } };
  // eslint-disable-next-line no-new-func
  const renderActions = new Function('progressRow', 'errEl', 'CLIENT_TERMINAL_PHASES', 'refreshStartEnabled', 'renderQuestionBox', `var lastState, sessionLive; var refusalKey = "", dismissedRefusalId = null; function paintRefusal(){} /* its own tests: refusal-box-page.test.js */\n${rp}\n${extractFnSource(html, 'syncDestinationFromSession')}\nfunction syncJobBoxFromSession(){} /* its own tests: job-box-follows-answers.test.js */\n${ra}\nreturn renderActions;`)(
    row, { textContent: '' }, ['refused', 'abandoned', 'error', 'signed', 'signing-failed'], () => {}, () => {} /* the question box has its own tests (question-box.test.js) */);
  const a = { phase: 'drafting', steps: [{ id: 'copy', label: 'making worktree', status: 'running', detail: '' }] };
  row.lastElementChild = li;
  renderActions(a); assert.equal(scrolls, 1, 'a new line scrolls');
  renderActions(JSON.parse(JSON.stringify(a))); assert.equal(scrolls, 1, 'an identical poll tick does not scroll');
  renderActions({ phase: 'drafting', steps: [{ id: 'copy', label: 'making worktree', status: 'done', detail: '' }, { id: 'draft', label: 'drafting', status: 'running', detail: '' }] });
  assert.equal(scrolls, 2, 'a new/changed line scrolls');
  assert.deepEqual(lastArg, { block: 'nearest' });
  renderActions({ phase: 'signed', steps: [{ id: 'signed', label: 'signed hash', status: 'done', detail: '' }] });
  assert.equal(scrolls, 2, 'a terminal phase never scrolls');
  const progressPath = rp + ra;
  assert.doesNotMatch(progressPath, /\.focus\(/, 'the progress render path never moves keyboard focus');
});

test('progress list (hamr 2026-11-24): a running step wears the sign \u25B6 in text; no CSS dots, no JS dot timer, no ticking clock', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.doesNotMatch(html, /step-dots/, 'the animated dots are gone: the sign says running');
  assert.doesNotMatch(html, /\.chat-steps \.step\.run \.step-sign::after/);
  assert.match(html, /cls === "run" \? "\\u25B6"/);
  assert.doesNotMatch(html, /progressDotCount/, 'no JS dot timer any more');
});

test('build item 2 (2026-09-28): onPhase no longer posts a chat bubble — it only advances the progress list, never say()\'d', () => {
  const src = readFileSync(new URL('../src/panel/authorsession.js', import.meta.url), 'utf8');
  const start = src.indexOf('const onPhase = (name, data = {}) => {');
  const end = src.indexOf('\n  };', start) + 5;
  assert.ok(start !== -1, 'expected onPhase to be present');
  const body = src.slice(start, end);
  const codeOnly = body.split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
  assert.doesNotMatch(codeOnly, /say\(/, 'onPhase must never post a chat message of its own');
  assert.match(body, /stepStart\(PHASE_STEP\[name\]/);
});

test('build item 2 (2026-09-28): the rendered "who" label for a system/bot message is plain "bareloop", never the jargon "bareloop (progress)" suffix', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.doesNotMatch(html, /bareloop \(progress\)/, 'the "(progress)" suffix must be gone — progress now lives in the single indicator line, not the chat label');
});

test('build item 4 (2026-09-28): Start drafting disables immediately on click (before the network response), and is re-enabled only on a terminal phase', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function doStart(){');
  const end = html.indexOf('function doCheckDeps', start);
  assert.ok(start !== -1 && end !== -1 && end > start, 'expected the Start click handler to be present');
  const body = html.slice(start, end);
  const sessionLiveIdx = body.indexOf('sessionLive = true;');
  const postIdx = body.indexOf('authorPost("/api/author/start"');
  assert.ok(sessionLiveIdx !== -1 && postIdx !== -1 && sessionLiveIdx < postIdx, 'sessionLive must be set to true BEFORE the start request is sent, not after the response arrives');
  assert.match(body, /refreshStartEnabled\(\)/);
});

test('build item 4 RED-PROOF (2026-09-28): CLIENT_TERMINAL_PHASES matches the server\'s own TERMINAL_PHASES set exactly — a drift here would silently re-lock or silently unlock Start', () => {
  const pageHtml = readFileSync(PAGE_PATH, 'utf8');
  const clientMatch = pageHtml.match(/var CLIENT_TERMINAL_PHASES = \[([^\]]*)\];/);
  assert.ok(clientMatch, 'expected CLIENT_TERMINAL_PHASES to be declared');
  const clientSet = new Set(clientMatch[1].split(',').map((s) => s.trim().replace(/"/g, '')));
  const routesSrc = readFileSync(new URL('../src/panel/authorroutes.js', import.meta.url), 'utf8');
  const serverMatch = routesSrc.match(/const TERMINAL_PHASES = new Set\(\[([^\]]*)\]\);/);
  assert.ok(serverMatch, 'expected TERMINAL_PHASES to be declared in authorroutes.js');
  const serverSet = new Set(serverMatch[1].split(',').map((s) => s.trim().replace(/'/g, '')));
  assert.deepEqual([...clientSet].sort(), [...serverSet].sort());
});

test('build item 5 (2026-09-28): ONE $0 readiness line renders under the Model field (superseding item 7\'s two lines), and Start is gated on the key being usable', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelFieldStart = html.indexOf('<label for="jf-model">Model</label>');
  const modelFieldEnd = html.indexOf('jf-name', modelFieldStart); // the NEXT field, Job name
  const modelField = html.slice(modelFieldStart, modelFieldEnd);
  assert.match(modelField, /id="jf-model-status"/);
  assert.doesNotMatch(modelField, /id="jf-key-status"/, 'the old two-element split must be gone');
  assert.doesNotMatch(modelField, /id="jf-reach-status"/);
  assert.match(html, /var keyOk = false;/);
  assert.match(html, /startOk = capOk && !sessionLive && keyOk && \(verdictValue\(\) !== "reuse" \|\| startFrom !== null\);/, 'Start is still gated on the key (and, on Reuse workflow, on a pick)');
});

// ---------------------------------------------------------------------------
// build item 5 (2026-09-28, session mul5fofw): collapse the key + reachability
// read into ONE line. All good: "[✓] OPENAI_API_KEY found · deepseek-flash
// reachable". Otherwise: one red line with the FIRST problem. Start-gating
// (`keyOk`) stays on the key alone — a reachability failure shows red but
// never blocks (an endpoint can be flaky), unchanged from item 7.
// ---------------------------------------------------------------------------

test('build item 5: modelStatusLine — the all-good line, verbatim shape', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'modelStatusLine'], 'modelStatusLine');
  const r = {
    ok: true, envKey: 'OPENAI_API_KEY', keyStatus: 'found', keyProblem: null,
    reachability: { checked: true, reachable: true, modelListed: true, status: 'ok', note: null },
  };
  const line = modelStatusLine(r, 'deepseek-flash');
  assert.equal(line.text, '[✓] OPENAI_API_KEY found · deepseek-flash reachable');
  assert.equal(line.ok, true);
  assert.equal(line.keyOk, true);
});

test('build item 5: modelStatusLine — a missing key is red, keyOk false, reachability never even mentioned', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'modelStatusLine'], 'modelStatusLine');
  const r = {
    ok: true, envKey: 'ANTHROPIC_API_KEY', keyStatus: 'missing', keyProblem: null,
    reachability: { checked: false, reachable: null, modelListed: null, status: null, note: 'no usable key' },
  };
  const line = modelStatusLine(r, 'claude-sonnet-5');
  assert.equal(line.text, '[✗] ANTHROPIC_API_KEY not set');
  assert.equal(line.ok, false);
  assert.equal(line.keyOk, false);
});

test('build item 5: modelStatusLine — a rejected key (401) is red', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'modelStatusLine'], 'modelStatusLine');
  const r = {
    ok: true, envKey: 'OPENAI_API_KEY', keyStatus: 'found', keyProblem: null,
    reachability: { checked: true, reachable: false, modelListed: null, status: 'HTTP 401', note: null },
  };
  const line = modelStatusLine(r, 'deepseek-flash');
  assert.equal(line.text, '[✗] key rejected (HTTP 401)');
  assert.equal(line.ok, false);
  assert.equal(line.keyOk, true, 'the KEY was found — a 401 on the reachability probe is a separate axis');
});

test('build item 5: modelStatusLine — key found, reachability unreachable (flaky) — RED line, but keyOk stays true (never blocks Start)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'modelStatusLine'], 'modelStatusLine');
  const r = {
    ok: true, envKey: 'OPENAI_API_KEY', keyStatus: 'found', keyProblem: null,
    reachability: { checked: true, reachable: false, modelListed: null, status: 'timeout', note: null },
  };
  const line = modelStatusLine(r, 'deepseek-flash');
  assert.equal(line.text, '[✗] timeout — may be flaky, not blocking');
  assert.equal(line.ok, false);
  assert.equal(line.keyOk, true);
});

test('build item 5: modelStatusLine — key found, reachability not yet checked (e.g. key just found, probe in flight state modelled as checked:false) — green, no reachability clause', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'modelStatusLine'], 'modelStatusLine');
  const r = {
    ok: true, envKey: 'OPENAI_API_KEY', keyStatus: 'found', keyProblem: null,
    reachability: { checked: false, reachable: null, modelListed: null, status: null, note: null },
  };
  const line = modelStatusLine(r, 'deepseek-flash');
  assert.equal(line.text, '[✓] OPENAI_API_KEY found');
  assert.equal(line.ok, true);
  assert.equal(line.keyOk, true);
});

test('build item 5: modelStatusLine — an unusable model-check response (server error) reads as one red line, keyOk false', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'staleLineOr', 'modelStatusLine'], 'modelStatusLine');
  assert.equal(modelStatusLine(null, 'deepseek-flash').text, '[✗] could not check the key');
  assert.equal(modelStatusLine({ ok: false }, 'deepseek-flash').text, '[✗] could not check the key');
  assert.equal(modelStatusLine({ ok: false }, 'deepseek-flash').keyOk, false);
});

test('build item 5: refreshModelStatus renders through modelStatusLine into ONE element (#jf-model-status), never the retired two-element split', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const src = extractFnSource(html, 'refreshModelStatus');
  assert.match(src, /var line = modelStatusLine\(r, modelId\);/);
  assert.match(src, /modelStatusEl\.textContent = line\.text;/);
  assert.match(src, /keyOk = line\.keyOk;/);
  assert.doesNotMatch(src, /keyStatusEl|reachStatusEl/, 'the old two-element vars must be gone');
});

test('build item 7 (2026-09-28): refreshModelStatus calls the model-check route with the SELECTED model id, and runs on both load and change', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /\/api\/author\/model-check\?" \+ pickQuery\(modelSelect\.value\)/, 'the KEY and the model both go: two keys can tick one id');
  assert.match(html, /modelSelect\.addEventListener\("change", refreshModelStatus\)/);
  const start = html.indexOf('function refreshModelStatus(){');
  const callIdx = html.indexOf('refreshModelStatus();', start);
  assert.ok(start !== -1 && callIdx !== -1 && callIdx > start, 'refreshModelStatus must also be called once on load, not just on change');
});

// fix (2026-09-28): a 401/403 means the key was REJECTED, not flakiness —
// RED-PROVEN below against the extracted, real page function.
test('fix (2026-09-28): reachStatusText — a 401/403 reads "key rejected", never "may be flaky"; every other status keeps "may be flaky, not blocking"', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const reachStatusText = extractFn(html, 'reachStatusText');
  assert.equal(reachStatusText('HTTP 401'), '[✗] key rejected (HTTP 401)');
  assert.equal(reachStatusText('HTTP 403'), '[✗] key rejected (HTTP 403)');
  for (const status of ['timeout', 'network-error', 'HTTP 500', 'HTTP 429', 'HTTP 503', 'unsupported-provider', 'ECONNRESET']) {
    assert.equal(reachStatusText(status), `[✗] ${status} — may be flaky, not blocking`, `${status} must keep the original "may be flaky" wording, not read as a key rejection`);
  }
});

test('fix (2026-09-28): modelStatusLine renders its reach text through reachStatusText, never a second hand-composed string (build item 5 moved this call from refreshModelStatus into modelStatusLine)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const src = extractFnSource(html, 'modelStatusLine');
  assert.match(src, /return \{ keyOk: true, ok: false, text: reachStatusText\(reach\.status\) \};/);
  assert.doesNotMatch(src, /may be flaky/, 'the wording must live in ONE place (reachStatusText), not be re-spelled inline here too');
});

// ---------------------------------------------------------------------------
// build item 1 (2026-09-28, session mul5fofw): the "lost answer" bug. hamr
// typed an answer to the worseThanBefore question and clicked Send; the
// server never received it and no error was ever visible. ROOT CAUSE (found
// by reading the real handlers, not guessed): (a) `sendBtn`/`reviseBtn`
// unconditionally cleared `msgInput.value` even when the POST failed, so a
// rejected answer vanished from the box with zero trace; (b) any error they
// DID surface went to `#chat-card-error`, the SAME element `renderActions`
// (driven by the 2s `poll()`, which every one of these handlers also calls
// in its own `.then`) unconditionally overwrites every tick — so the error
// was wiped before a person could read it, often within the same callback.
// Fixed by chatPostOutcome() (the one place that now decides success) plus
// a dedicated #chat-action-error element poll()/renderActions never touches.
// ---------------------------------------------------------------------------

test('build item 1: chatPostOutcome — RED-PROOF against the pre-fix decision rule', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const chatPostOutcome = extractFn(html, 'chatPostOutcome');
  // the real, still-live server shape for a REFUSED request (e.g. a stale
  // token after a server restart): {ok:false, error:'refused — ...'} at a
  // non-200 status. The OLD per-handler rule (`r.body && r.body.error &&
  // !r.body.ok`) happened to catch this ONE shape, but nothing before this
  // function existed checked `r.status` at all, so a same-shaped 200 (a
  // route that mistakenly reports ok:false with no distinct status) and a
  // malformed body both fell through uncaught. chatPostOutcome must refuse
  // on ALL of them.
  assert.equal(chatPostOutcome({ status: 403, body: { ok: false, error: 'refused — bad token' } }).ok, false);
  assert.equal(chatPostOutcome({ status: 403, body: { ok: false, error: 'refused — bad token' } }).error, 'refused — bad token');
  // a 200 whose body forgot `.error` (or set it to '') must still read as a
  // failure once `ok` isn't literally `true` — the old `r.body.error &&
  // !r.body.ok` rule read this as "no branch matches" and quietly did
  // nothing (no error shown, but the send handler still cleared the input).
  assert.equal(chatPostOutcome({ status: 200, body: { ok: false, error: '' } }).ok, false);
  assert.match(chatPostOutcome({ status: 200, body: { ok: false, error: '' } }).error, /the request failed/);
  // a genuine success only when status is exactly 200 AND ok is exactly true.
  assert.equal(chatPostOutcome({ status: 200, body: { ok: true } }).ok, true);
  assert.equal(chatPostOutcome({ status: 200, body: { ok: true } }).error, '');
  // undefined/null r (what a misbehaving fetch shim could hand back) must
  // never throw — it's a failure, not a crash.
  assert.equal(chatPostOutcome(undefined).ok, false);
  assert.equal(chatPostOutcome(null).ok, false);
});

test('build item 1: sendBtn only clears msgInput inside the o.ok branch — a failed POST must never wipe the typed answer', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const sendSrc = html.slice(html.indexOf('function doSend('), html.indexOf('function doReopen('));
  for (const [name, src] of [['send', sendSrc]]) {
    assert.match(src, /if\(o\.ok\)\{\s*chatActionOk\(\);\s*msgInput\.value = "";/, `${name}: msgInput.value = "" must sit inside the o.ok branch`);
    // the ONLY place msgInput.value is assigned in this handler is that one
    // success-branch line — never a second unconditional clear elsewhere.
    const assigns = src.match(/msgInput\.value = /g) || [];
    assert.equal(assigns.length, 1, `${name}: msgInput.value must be assigned exactly once (inside the success branch), found ${assigns.length}`);
  }
});

test('build item 1: every chat POST site (send, revise, sign-prepare, sign, check-deps) has a .catch so a rejected fetch (network drop, server restart) surfaces, never silently no-ops', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const chatBlock = html.slice(html.indexOf('function doCheckDeps('), html.indexOf('refreshStartEnabled();\n  })();'));
  const catches = chatBlock.match(/\}\)\.catch\(function\(\)\{ chatActionFailed\(/g) || [];
  assert.equal(catches.length, 5, `expected 5 .catch(...chatActionFailed...) call sites (check-deps, send, revise, sign-prepare, sign), found ${catches.length}`);
});

test('build item 1: #chat-action-error is never written to inside renderActions/renderProgress/poll — only the chat action handlers own it, so the 2s poll can never wipe an error before it is read', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  for (const fn of ['renderActions', 'renderProgress', 'poll', 'renderMessages']) {
    const src = extractFnSource(html, fn);
    assert.doesNotMatch(src, /actionErrEl/, `${fn} must never touch #chat-action-error`);
  }
});

test('build item 1: #chat-action-error exists in the markup, distinct from #chat-card-error, and is cleared on New session / Start', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /id="chat-action-error"/);
  assert.match(html, /var actionErrEl = document\.getElementById\("chat-action-error"\);/);
  // 2026-10-05: + New is gone; Clear/Abandon (resetCard) and Reuse both go through openNewCard(), where the clear lives
  assert.match(extractFnSource(html, 'resetCard'), /clearStartFrom\(\);\s*openNewCard\(\);/);
  const newSrc = extractFnSource(html, 'openNewCard');
  assert.match(newSrc, /actionErrEl\.textContent = "";/);
});

// ---------------------------------------------------------------------------
// build item 3 (2026-09-28, session mul5fofw): the progress line. Observed
// bugs: "checking prior behaviour" shown while waiting on hamr's own answer,
// and "plan confirmed" shown while the plan was actually awaiting his
// confirm — a pending ask must always win over the last machine phase name.
// Also: the label must sit BEFORE the animated dots in the markup so the
// cycling indicator never pushes it around.
// ---------------------------------------------------------------------------

test('build item 3: progressLabelFor — a pending ask always beats the stale progressLabel, with the right wording per kind', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const progressLabelFor = extractFn(html, 'progressLabelFor');
  assert.equal(
    progressLabelFor({ pendingAsk: { kind: 'menu' }, progressLabel: 'checking prior behaviour' }),
    'waiting for your OK',
    'a menu ask must never show a stale machine step name',
  );
  assert.equal(
    progressLabelFor({ pendingAsk: { kind: 'install-needed' }, progressLabel: 'drafting' }),
    'install needed',
  );
  assert.equal(
    progressLabelFor({ pendingAsk: { kind: 'answer' }, progressLabel: 'drafting' }),
    'waiting for your answer',
  );
  assert.equal(
    progressLabelFor({ pendingAsk: { kind: 'language' }, progressLabel: 'confirming plan' }),
    'waiting for your answer',
  );
  assert.equal(
    progressLabelFor({ pendingAsk: { kind: 'fix' }, progressLabel: 'confirming plan' }),
    'waiting for your answer',
  );
  assert.equal(
    progressLabelFor({ pendingAsk: null, progressLabel: 'drafting' }),
    'drafting',
    'no pending ask -> the real machine step label',
  );
  assert.equal(
    progressLabelFor({ pendingAsk: null, progressLabel: null }),
    'working',
    'no pending ask and no label yet -> the generic fallback, never blank',
  );
});

test('progress list: renderProgress draws one line per step (running = dots, done = check, failed = cross + its reason once); a pending ask replaces the running label', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const row = { hidden: true, innerHTML: '' };
  const src = ['renderProgress', 'progressLabelFor', 'escapeXml'].map((n) => extractFnSource(html, n)).join('\n');
  // eslint-disable-next-line no-new-func
  const bound = new Function('progressRow', `${src}\nreturn renderProgress;`)(row);
  bound({ steps: [] });
  assert.equal(row.hidden, true);
  bound({ steps: [
    { id: 'copy', label: 'making worktree', status: 'done', detail: '' },
    { id: 'check', label: 'checking source', status: 'failed', detail: '3 files look like secrets: a.js, b.js' },
  ] });
  assert.equal(row.hidden, false);
  assert.equal((row.innerHTML.match(/<li /g) || []).length, 2);
  assert.match(row.innerHTML, /step ok" data-step="copy"[^]*\u2713/);
  assert.match(row.innerHTML, /step bad" data-step="check"[^]*\u2717[^]*3 files look like secrets: a\.js, b\.js/);
  assert.equal((row.innerHTML.match(/3 files look like secrets/g) || []).length, 1, 'the reason appears once');
  bound({ steps: [{ id: 'copy', label: 'making worktree', status: 'running', detail: '' }] });
  assert.match(row.innerHTML, /step run"/);
  bound({ steps: [{ id: 'confirm', label: 'confirming plan', status: 'running', detail: '' }], pendingAsk: { kind: 'menu' } });
  assert.match(row.innerHTML, /waiting for your OK/);
  assert.doesNotMatch(row.innerHTML, /step run"/, 'waiting on the person is not an animation');
  for (const kind of ['menu', 'install-needed', 'other']) {
    bound({ steps: [
      { id: 'copy', label: 'making worktree', status: 'done', detail: '' },
      { id: 'deps', label: 'checking packages', status: 'running', detail: 'Packages missing in the copy. Run: npm ci' },
    ], pendingAsk: { kind } });
    const waitLi = row.innerHTML.match(/<li class="step wait"[^]*?<\/li>/);
    assert.ok(waitLi, `${kind}: a waiting step has its own class`);
    assert.doesNotMatch(waitLi[0], /\u2713|\u2717/, `${kind}: a waiting step carries no check and no cross`);
    assert.match(waitLi[0], /Packages missing in the copy/, `${kind}: its detail stays`);
    assert.doesNotMatch(row.innerHTML, /step run"/, `${kind}: no animation`);
    assert.match(row.innerHTML, /step ok" data-step="copy"[^]*\u2713/, 'a done step still shows the check');
  }
});

test('progress list (hamr 2026-10-05): a step\'s detail is its OWN line under the step, prefixed "> "; a failed step keeps the cross and its reason on that line', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const row = { hidden: true, innerHTML: '' };
  const src = ['renderProgress', 'progressLabelFor', 'escapeXml'].map((n) => extractFnSource(html, n)).join('\n');
  // eslint-disable-next-line no-new-func
  const bound = new Function('progressRow', `${src}\nreturn renderProgress;`)(row);
  bound({ steps: [
    { id: 'reuse', label: 'reusing signed workflow', status: 'done', detail: 'drafting skipped ($0)' },
    { id: 'check', label: 'checking source', status: 'failed', detail: '3 files look like secrets' },
  ] });
  const lis = row.innerHTML.match(/<li [^]*?<\/li>/g);
  assert.equal(lis.length, 2);
  assert.match(lis[0], /<(div|span) class="step-detail">&gt; drafting skipped \(\$0\)<\/(div|span)>/, 'detail carries the "> " prefix');
  assert.ok(lis[0].indexOf('step-sign') < lis[0].indexOf('step-detail'), 'sign is on the step line, detail after it');
  assert.match(lis[0], /step-line/, 'the step has its own line element separate from the detail');
  assert.match(lis[1], /\u2717[^]*&gt; 3 files look like secrets/);
  const css = html.match(/\.chat-steps \.step-detail\{[^}]*\}/)[0];
  assert.match(css, /flex-basis:100%|flex:1 1 100%|display:block/, 'the detail takes a full line of its own');
});

test('Check again is the ONE main button\'s wording while waiting on an install (hamr 2026-10-05, supersedes option A)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /text: "Check again", action: "check-deps"/);
  assert.doesNotMatch(html, /id="chat-check-deps-btn"/);
});

test('Runs list order (hamr 2026-10-05): the runs/workflows list comes first, imported jobs below it', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.ok(html.indexOf('id="wf-list"') < html.indexOf('id="import-list"'), 'wf-list is before import-list');
});

// ---------------------------------------------------------------------------
// build item 4 (2026-09-28, session mul5fofw): chat messages are one short
// plain line per step, no "bareloop" who-label on SYSTEM lines (they are
// step notices, not a message from anyone) — only "you" and the model's own
// bot replies keep a who-label.
// ---------------------------------------------------------------------------

test('build item 4: chatWhoLabel — "you" and bot keep a label, system carries none', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const chatWhoLabel = extractFn(html, 'chatWhoLabel');
  assert.equal(chatWhoLabel('you'), 'you');
  assert.equal(chatWhoLabel('bot'), 'bareloop');
  assert.equal(chatWhoLabel('system'), '');
});

test('build item 4: renderMessages source builds html without a .who div when chatWhoLabel returns empty, WITH one otherwise', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const src = extractFnSource(html, 'renderMessages');
  assert.match(src, /var who = chatWhoLabel\(m\.role\);/);
  assert.match(src, /var whoHtml = who \? \('<div class="who">' \+ escapeXml\(who\) \+ '<\/div>'\) : "";/);
  assert.doesNotMatch(src, /<div class="who">' \+ escapeXml\(who\) \+ '<\/div>' \+ escapeXml\(m\.text\)/, 'must never unconditionally emit the .who div any more');
});

test('progress list: no pipeline step is a chat bubble any more — the thread carries chat turns only', () => {
  const src = readFileSync(new URL('../src/panel/authorsession.js', import.meta.url), 'utf8');
  const code = src.split('\n').filter((l) => !l.trim().startsWith('//')).join('\n');
  assert.doesNotMatch(code, /say\('system'/);
});

// ---------------------------------------------------------------------------
// build item 6 (2026-09-28, session mul5fofw): the Run tab must show a
// running floor while a run is live (no job-end), instead of the observed
// "unknown ($0.73 drafting) of $5.00 · unknown elapsed".
// ---------------------------------------------------------------------------

test('build item 6: liveSpendText — "$X so far" using panelMoney, plus the drafting bracket, never "at least" for the leading figure', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const liveSpendText = loadFns(html, ['panelMoney', 'liveSpendText'], 'liveSpendText');
  assert.equal(liveSpendText(0.72, 0.73, true), '$0.72 so far ($0.73 drafting)');
  assert.equal(liveSpendText(0.72, 0.73, false), '$0.72 so far (at least $0.73 drafting)');
  assert.equal(liveSpendText(0.72, null, null), '$0.72 so far');
  assert.equal(liveSpendText(null, 0.73, true), 'unknown');
});

test('build item 6: liveWallPhrase — "running <duration>", never "unknown" once the spine has a timed record', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const liveWallPhrase = loadFns(html, ['duration', 'liveWallPhrase'], 'liveWallPhrase');
  assert.equal(liveWallPhrase(4 * 60 * 1000 + 12 * 1000), 'running 4m12s');
  assert.equal(liveWallPhrase(null), 'elapsed unknown');
});

test('build item 6: renderRun uses liveSpendText/liveWallPhrase exactly when live with no job-end (spentUsd null, not died), never for a died or finished run', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const start = html.indexOf('function renderRun(detail){');
  const end = html.indexOf('function renderRun(', start + 1) === -1 ? html.indexOf('</script>', start) : html.length;
  const src = html.slice(start, start + 6000);
  assert.match(src, /var isLiveNoEnd = !detail\.died && detail\.spentUsd === null && detail\.fromBridge !== true;/);
  assert.match(src, /spendText = liveSpendText\(detail\.spendFloorUsd, detail\.draftSpentUsd, detail\.draftSpendComplete\);/);
  assert.match(src, /wallPhrase = liveWallPhrase\(detail\.wallFloorMs\);/);
  void end;
});

// ---------------------------------------------------------------------------
// build item 4 (2026-09-28, session mul5fofw): the Run-tab card for a LIVE
// run's own `kind:"run"` synthetic part (replay.js — shown when no step has
// started yet: still scouting/planning) still read a bare "unknown" between
// "N tools" and the $ amount, because `partLine1Text`/the Run-tab's own
// inline card builder each independently called `duration(part.wallMs)`/
// `panelMoney(part.spentUsd)` — a SECOND wall/spend reader next to the
// Summary box's already-fixed `liveSpendText`/`liveWallPhrase` (build item 6,
// commit 4d31377). Fixed by giving `partLine1Text` ONE owner: it now floats
// to the run-level floor for exactly the `kind:"run"` part of a still-live
// run, and is called (with `detail`) from BOTH the Run tab's cards and the
// Audit tab's Grouped headers.
// ---------------------------------------------------------------------------

test('build item 4: partLine1Text floats a LIVE run-part\'s "unknown" wall/spend to the same floor liveWallPhrase/liveSpendText already give the Summary box', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const partLine1Text = loadFns(html, ['duration', 'panelMoney', 'liveWallPhrase', 'liveSpendText', 'partLine1Text'], 'partLine1Text');
  const liveDetail = { died: false, spentUsd: null, wallFloorMs: 4 * 60 * 1000 + 12 * 1000, spendFloorUsd: 0.72, draftSpentUsd: null, draftSpendComplete: null };
  const part = { kind: 'run', rounds: 3, toolCalls: 5, wallMs: null, spentUsd: null, unpricedRounds: 0 };
  const text = partLine1Text(part, liveDetail);
  assert.equal(text, '3 calls &middot; 5 tools &middot; running 4m12s &middot; $0.72 so far',
    `bare "unknown" must never appear between "N tools" and the money figure on a live run's own card: ${text}`);
  assert.doesNotMatch(text, /unknown/, 'no "unknown" survives once the run-level floor is available');
});

test('build item 4: partLine1Text leaves a DIED or finished run\'s "unknown" exactly as before — the floor substitution is for the LIVE case only', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const partLine1Text = loadFns(html, ['duration', 'panelMoney', 'liveWallPhrase', 'liveSpendText', 'partLine1Text'], 'partLine1Text');
  const diedDetail = { died: true, spentUsd: null, wallFloorMs: 12000, spendFloorUsd: 0.1, draftSpentUsd: null, draftSpendComplete: null };
  const part = { kind: 'run', rounds: 1, toolCalls: 2, wallMs: null, spentUsd: null, unpricedRounds: 0 };
  const text = partLine1Text(part, diedDetail);
  assert.match(text, /unknown/, 'a died run\'s own card is unaffected — it has no live floor to borrow, only its already-honest "unknown"');
});

test('build item 4: partLine1Text never floats a non-run part (step/scout/plan/fix/judge) — only the whole-run\'s own kind:"run" card borrows the run-level floor', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const partLine1Text = loadFns(html, ['duration', 'panelMoney', 'liveWallPhrase', 'liveSpendText', 'partLine1Text'], 'partLine1Text');
  const liveDetail = { died: false, spentUsd: null, wallFloorMs: 999999, spendFloorUsd: 9.99, draftSpentUsd: null, draftSpendComplete: null };
  const stepPart = { kind: 'step', rounds: 2, toolCalls: 1, wallMs: null, spentUsd: null, unpricedRounds: 0 };
  const text = partLine1Text(stepPart, liveDetail);
  assert.match(text, /unknown/, 'a step part\'s own null wall/spend has no run-level floor to borrow — untouched');
  assert.doesNotMatch(text, /999999|9\.99|running 16/i);
});

test('build item 4: BOTH call sites (Run-tab cards and Audit Grouped headers) now route through the SAME partLine1Text(part, detail) — never a second inline reader', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const runCallIdx = html.indexOf('var line1Bits = [partLine1Text(part, detail)];');
  assert.ok(runCallIdx > -1, 'the Run tab\'s card builder calls the shared function with detail, not an inline array');
  const groupCallIdx = html.indexOf("partLine1Text(part, detail) +");
  assert.ok(groupCallIdx > -1, 'the Audit tab\'s Grouped header calls the same shared function with detail');
});

// ---------------------------------------------------------------------------
// plain-checks build (2026-09-28, hamr's ruling): the "checks N/M" headline
// is WITHDRAWN ("confusing — reads like 6 failed when 5 never ran"), replaced
// everywhere by plain words. `attemptChecksLine` derives "all N checks
// passed" / "check #N <question> — <number>" from a declared close's own
// `stages` list (the SAME shape src/declaredclose.js's runDeclaredStages
// already attaches to every close-verdict/outer-close record and
// src/replay.js already carries through to each fix-loop attempt, including
// the opening outer-close grade as attempt 1) plus the server's own
// `declaredStages`/`question` fields. A rubric/command close carries no such
// list — "" (leave as today), per hamr's own ruling.
// ---------------------------------------------------------------------------

test('plain-checks: attemptChecksLine reads "all N checks passed" on an all-green declared close', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const attemptChecksLine = loadFns(html, ['escapeXml', 'declaredPosition', 'stageQuestionText', 'stageNumberText', 'attemptChecksLine'], 'attemptChecksLine');
  const attempt = { stages: [{ name: 'a', verdict: 'satisfied' }, { name: 'b', verdict: 'satisfied' }] };
  assert.equal(attemptChecksLine(attempt), 'all 2 checks passed');
});

test('plain-checks: attemptChecksLine returns "" for a rubric/command close (no stages list) or an empty one — "leave as today"', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const attemptChecksLine = loadFns(html, ['escapeXml', 'declaredPosition', 'stageQuestionText', 'stageNumberText', 'attemptChecksLine'], 'attemptChecksLine');
  assert.equal(attemptChecksLine({ stages: null }), '');
  assert.equal(attemptChecksLine({ stages: undefined }), '');
  assert.equal(attemptChecksLine({ stages: [] }), '');
});

test('checks-count fix (2026-09-28, hamr\'s live catch on run mulbz0ny) stays true under plain words: attemptChecksLine\'s "#N" total comes from `declaredStagesTotal`, never `stages.length`, when an attempt\'s own stages array is shorter than the close it belongs to (first-red-wins stopped it early)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const attemptChecksLine = loadFns(html, ['escapeXml', 'declaredPosition', 'stageQuestionText', 'stageNumberText', 'attemptChecksLine'], 'attemptChecksLine');
  // mul5fofw's attempt 2: only 2 of 7 declared stages ran before the close stopped
  const stages = [
    { name: 'changed-from-seed', verdict: 'satisfied' },
    {
      name: 'typecheck-target-zero-errors', verdict: 'needs_revision', value: 4, baseline: 0, direction: 'lower-is-better', baselineKind: 0, question: 'src/checks.js has 0 type errors?',
    },
  ];
  const declaredStages = [
    { name: 'changed-from-seed', question: 'did it change any file?' },
    { name: 'typecheck-target-zero-errors', question: 'src/checks.js has 0 type errors?' },
  ];
  assert.equal(
    attemptChecksLine({ stages, declaredStagesTotal: 7, declaredStages }),
    'check #2 src/checks.js has 0 type errors? — 4 left, need 0',
  );
  // no declaredStagesTotal/declaredStages (no spec resolvable) -> falls back
  // to the ran-array's own position/length, unchanged from before this fix
  assert.equal(
    attemptChecksLine({ stages }),
    'check #2 src/checks.js has 0 type errors? — 4 left, need 0',
  );
});

test('plain-checks: attemptChecksLine — hamr\'s exact examples, "attempt 2 ✗ · check #2 …" and "attempt 3 ✓ · all 7 checks passed" (minus the "attempt N" prefix, which the caller adds)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const attemptChecksLine = loadFns(html, ['escapeXml', 'declaredPosition', 'stageQuestionText', 'stageNumberText', 'attemptChecksLine'], 'attemptChecksLine');
  const declaredStages = ['changed-from-seed', 'typecheck-target-zero-errors', 'typecheck-outside-not-worse', 'tests-kept', 'suite-green', 'suite-zero-failing-tests', 'no-suppressions']
    .map((name) => ({ name, question: `${name}?` }));
  const stages = [
    { name: 'changed-from-seed', verdict: 'satisfied' },
    { name: 'typecheck-target-zero-errors', verdict: 'satisfied', value: 0, baseline: 0, direction: 'lower-is-better', baselineKind: 0 },
    {
      name: 'typecheck-outside-not-worse', verdict: 'needs_revision', value: 47, baseline: 46, direction: 'lower-is-better', baselineKind: 'seed', question: "other files didn't get more type errors?",
    },
  ];
  assert.equal(
    attemptChecksLine({ stages, declaredStagesTotal: 7, declaredStages }),
    "check #3 other files didn't get more type errors? — 47, limit 46",
  );
  const allPass = [
    { name: 'changed-from-seed', verdict: 'satisfied' },
  ];
  assert.equal(attemptChecksLine({ stages: allPass, declaredStagesTotal: 7 }), 'all 7 checks passed');
});

test('plain-checks: stageQuestionText falls back to the stage\'s own name when `question` is absent (no honest plain question, or no spec resolved)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const stageQuestionText = loadFns(html, ['stageQuestionText'], 'stageQuestionText');
  assert.equal(stageQuestionText({ name: 'a-human-stage', question: null }), 'a-human-stage');
  assert.equal(stageQuestionText({ name: 'no-suppressions', question: 'no casts or silencers added?' }), 'no casts or silencers added?');
  assert.equal(stageQuestionText({ name: null, question: null }), 'unknown');
});

test('checks-wording build item 2 (plain-checks reworded separators): stageNumberText — the 3 closed numeric shapes ("left, need" / "of" / ", limit"), and "" for a value-less (pass/fail) stage', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const stageNumberText = loadFns(html, ['stageNumberText'], 'stageNumberText');
  assert.equal(stageNumberText({
    value: 12, baseline: 0, direction: 'lower-is-better', baselineKind: 0,
  }), '12 left, need 0');
  assert.equal(stageNumberText({
    value: 40, baseline: 45, direction: 'higher-is-better', baselineKind: 'seed',
  }), '40 of 45');
  assert.equal(stageNumberText({
    value: 47, baseline: 46, direction: 'lower-is-better', baselineKind: 'seed',
  }), '47, limit 46');
  assert.equal(stageNumberText({ verdict: 'satisfied' }), '', 'no value at all -> pass/fail, no number text');
  assert.equal(stageNumberText({
    value: 47, baseline: 46,
  }), '47 (baseline 46)', 'a numeric stage with no resolvable kind/direction falls back to the spec-verbatim wording, never a guessed shape');
});

test('plain-checks: partLine1Text appends the LATEST attempt\'s plain checks line for the fix part, never for a part with no attempts/stages', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const partLine1Text = loadFns(html, ['duration', 'panelMoney', 'liveWallPhrase', 'liveSpendText', 'escapeXml', 'declaredPosition', 'stageQuestionText', 'stageNumberText', 'attemptChecksLine', 'partLine1Text'], 'partLine1Text');
  const fixPart = {
    kind: 'fix', rounds: 3, toolCalls: 4, wallMs: 1000, spentUsd: 0.1, unpricedRounds: 0,
    attempts: [
      { n: 1, stages: [{ name: 'typecheck-target-zero-errors', verdict: 'satisfied' }, { name: 'no-suppressions', verdict: 'needs_revision' }] },
      { n: 2, stages: [{ name: 'typecheck-target-zero-errors', verdict: 'satisfied' }, { name: 'no-suppressions', verdict: 'satisfied' }] },
    ],
  };
  const text = partLine1Text(fixPart, null);
  assert.match(text, /all 2 checks passed$/, `the LAST attempt's grading decides the card's headline: ${text}`);

  const noAttemptsPart = { kind: 'step', rounds: 1, toolCalls: 1, wallMs: 100, spentUsd: 0.01, unpricedRounds: 0 };
  assert.doesNotMatch(partLine1Text(noAttemptsPart, null), /checks passed|check #/, 'no attempts, no stages -> no headline at all');
});

test('bug fix: no duplicate HTML "id" attributes in the panel page — a repeated id makes getElementById(...) silently resolve to the WRONG element (the Job tab bug: the Chat tab\'s draft `#job-card` shadowed the Details tab\'s readonly `#job-card`, leaving the Job tab permanently blank)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  const seen = new Map();
  const dupes = [];
  for (const id of ids) {
    seen.set(id, (seen.get(id) || 0) + 1);
  }
  for (const [id, count] of seen) {
    if (count > 1) dupes.push(`${id} (${count}x)`);
  }
  assert.deepEqual(dupes, [], `duplicate id attribute(s) found: ${dupes.join(', ')}`);
});

test('bug fix: the Details/Job tabpanel\'s readonly job card has its own unique id, and renderJob() targets that id (not the Chat tab\'s draft job-card, which sits earlier in the DOM and would otherwise win any getElementById lookup)', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /<div class="job-card compact" id="job-card" data-testid="job-card">/);
  assert.match(html, /<div class="job-card" id="job-card-readonly" hidden data-testid="job-card-readonly">/);
  const renderJobStart = html.indexOf('function renderJob(job){');
  const renderJobEnd = html.indexOf('\n  }', renderJobStart);
  const renderJobBody = html.slice(renderJobStart, renderJobEnd);
  assert.match(renderJobBody, /getElementById\("job-card-readonly"\)/);
  assert.doesNotMatch(renderJobBody, /getElementById\("job-card"\)/);
});

test('Model is the fifth open box on a reuse card: setReuseLocked no longer locks the Model menu, and a Model change refetches the estimate line for that worker', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const lock = extractFnSource(html, 'setReuseLocked');
  assert.doesNotMatch(lock, /modelSelect/, 'the Model menu stays editable on a reuse card');
  const fn = extractFnSource(html, 'refreshReuseLine');
  assert.match(fn, /"&" \+ pickQuery\(modelSelect\.value\)/);
  assert.match(fn, /sfLine\.textContent = r\.line/);
  assert.match(html, /modelSelect\.addEventListener\("change", refreshReuseLine\)/);
});

test('progress list: a signed session ends "signed hash" with a check and its "> drafting spent" detail (hamr 2026-10-05)', () => {
  const html = readFileSync(fileURLToPath(new URL('../src/panel/index.html', import.meta.url)), 'utf8');
  const src = ['renderProgress', 'progressLabelFor', 'escapeXml'].map((n) => extractFnSource(html, n)).join('\n');
  const row = { hidden: true, innerHTML: '' };
  const render = new Function('progressRow', `${src}\nreturn renderProgress;`)(row);
  render({ phase: 'signed', pendingAsk: null, steps: [
    { id: 'hash', label: 'generating hash', status: 'done', detail: 'spec hash abc' },
    { id: 'signed', label: 'signed hash', status: 'done', detail: "drafting spent $0.12 (folds out of the run's own cap)" },
  ] });
  const last = row.innerHTML.slice(row.innerHTML.lastIndexOf('<li'));
  assert.match(last, /class="step ok"[^>]*data-step="signed"/);
  assert.match(last, /<span class="step-label">signed hash<\/span><span class="step-sign">✓<\/span>/);
  assert.match(last, /&gt; drafting spent \$0\.12/);
});


// M3 (Part 1c full-run fixes): after Sign & run the Runs list is re-fetched (forced, past the 10s throttle) until a run that was not
// listed at the click appears. The REAL `afterSignRefresh` / `currentRunIds` / `refreshRunsList` are extracted verbatim from the page.
test('M3: afterSignRefresh forces list refreshes past the throttle until a new run appears, then stops; bounded when none ever does', async () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const src = [
    extractFnSource(html, 'sig'), extractFnSource(html, 'withScrollPreserved'), extractFnSource(html, 'paintOnline'), extractFnSource(html, 'refreshRunsList'),
    extractFnSource(html, 'afterSignRefresh'), extractFnSource(html, 'currentRunIds'),
  ].join('\n');
  const make = (listFor) => {
    const calls = [];
    const timers = [];
    // eslint-disable-next-line no-new-func
    const f = new Function('calls', 'timers', 'listFor', `
      var document = { hidden: false, getElementById: function(){ return { scrollTop: 0 }; } };
      var setTimeout = function(fn){ timers.push(fn); };
      function getJSON(path){ calls.push(path); return Promise.resolve({ runs: listFor(calls.length) }); }
      var runsFilterBar = { refresh: function(){} };
      function setRunsData(){}
      var lastRunsPayloadSig = null;
      var lastRunsSig = ${JSON.stringify(JSON.stringify([{ runid: 'old1' }]))};
      var lastRunsListRefreshAt = Date.now();
      var RUNS_LIST_POLL_MS = 10000;
      var pollFailStreak = 0;
      var currentRunid = null; var openStatusSig = null;
      function statusSigOf(r){ return r ? String(r.glyph) + "|" + (r.status && r.status.word ? r.status.word : "") : null; }
      ${src}
      return { afterSignRefresh: afterSignRefresh, currentRunIds: currentRunIds };
    `)(calls, timers, listFor);
    return { f, calls, timers };
  };
  const flush = () => new Promise((r) => setImmediate(r));
  // the row appears on the 3rd fetch: 3 forced fetches (the throttle was just reset, so only `force` explains them), then stop
  const a = make((n) => (n >= 3 ? [{ runid: 'old1' }, { runid: 'new1' }] : [{ runid: 'old1' }]));
  assert.deepEqual(a.f.currentRunIds(), ['old1']);
  a.f.afterSignRefresh(a.f.currentRunIds(), 12);
  for (let i = 0; i < 6; i += 1) { await flush(); const t = a.timers.shift(); if (t) t(); }
  await flush();
  assert.equal(a.calls.length, 3);
  assert.equal(a.timers.length, 0, 'it stops once a new run is listed');
  // never appears: bounded (1 + 12 tries)
  const b = make(() => [{ runid: 'old1' }]);
  b.f.afterSignRefresh(['old1'], 12);
  for (let i = 0; i < 30; i += 1) { await flush(); const t = b.timers.shift(); if (t) t(); }
  await flush();
  assert.equal(b.calls.length, 13);
});

test('M3 call site: the chat poll calls afterSignRefresh when the session reaches "signed", with the ids captured at the Sign click', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const at = html.indexOf('if(j.state.phase === "signed"){');
  assert.ok(at !== -1);
  assert.match(html.slice(at, at + 300), /afterSignRefresh\(knownRunIdsAtSign \|\| currentRunIds\(\), 12\)/);
  assert.equal((html.match(/knownRunIdsAtSign = currentRunIds\(\)/g) ?? []).length, 2, 'both sign paths (click and Reuse auto-sign) capture the ids');
});

test('fix: modelStatusLine — a blank Base URL (status no-base-url) reads the server sentence, never the raw code or "flaky"', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'modelStatusLine'], 'modelStatusLine');
  const r = {
    ok: true, envKey: 'ANTHROPIC_API_KEY', keyStatus: 'found', keyProblem: null,
    reachability: { checked: true, reachable: false, modelListed: null, status: 'no-base-url', note: 'Type a Base URL.' },
  };
  const line = modelStatusLine(r, 'm');
  assert.equal(line.text, '[✗] Type a Base URL.');
  assert.equal(line.keyOk, true);
});

test('the page writes none of its own failure sentences: the words come from the table through __BARELOOP_PAGE_WORDS__ (no reply, a refusal with no words, a failed read)', async () => {
  const { pageWordsJson } = await import('../src/refusalwords.js');
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.equal(html.split('__BARELOOP_PAGE_WORDS__').length - 1, 1, 'one placeholder, filled once by the server');
  for (const sentence of [/could not reach the panel/i, /"network error/i, /refused \(/, /Could not read your/, /Could not load the job list/, /could not read your spend/, /could not open that folder/, /Settings cannot do that/, /Finish or clear what is on the card/, /Write what you want done differently/, /Not drafted: fix/, /missing or wrong token/, /The panel was restarted/]) {
    assert.doesNotMatch(html, sentence, `the page still writes ${sentence}`);
  }
  const words = JSON.parse(pageWordsJson());
  assert.equal(words.noReply, 'Could not reach the panel. Check it is still running.');
  assert.equal(words.noReplySigned, 'Could not reach the panel. Check it is still running. Nothing was signed.');
  assert.equal(words.staleTokenRefusal, 'refused — missing or wrong token');
  assert.ok(!/refused \(\d/.test(words.refusedNoReason) && words.refusedNoReason.length > 10);
  for (const key of Object.keys(words)) assert.ok(html.includes(`PW.${key}`), `PW.${key} is read by the page`);
});

// ---------------------------------------------------------------------------
// F428: a panel restart kills the open page's token. The page reloads itself ONCE (mark in sessionStorage, cleared by the
// first call that succeeds); if still stale it asks; every generic "could not ..." fallback shows the restarted line.
// ---------------------------------------------------------------------------

/** staleTokenCheck + its decision, loaded verbatim with a fake sessionStorage / location / PW. */
function loadStaleToken() {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const store = new Map();
  const calls = { reload: 0, hook: 0 };
  const sessionStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  const body = ['staleTokenAction', 'staleTokenCheck'].map((n) => extractFnSource(html, n)).join('\n');
  // eslint-disable-next-line no-new-func
  const make = new Function('sessionStorage', 'location', 'PW', 'staleTokenHook', `var STALE_TOKEN_REFUSAL = PW.staleTokenRefusal; var STALE_TOKEN_LINE = PW.restarted; var STALE_RELOAD_MARK = 'bareloop-stale-reloaded';\n${body}\nreturn { staleTokenAction: staleTokenAction, staleTokenCheck: staleTokenCheck };`);
  const PW = { staleTokenRefusal: 'refused — missing or wrong token', restarted: 'The panel was restarted — reload this page.' };
  const fns = make(sessionStorage, { reload: () => { calls.reload += 1; } }, PW, () => { calls.hook += 1; });
  return { ...fns, store, calls, PW };
}

test('F428: staleTokenAction — first stale refusal reloads, a second one (already reloaded) asks', () => {
  const { staleTokenAction } = loadStaleToken();
  assert.equal(staleTokenAction(false), 'reload');
  assert.equal(staleTokenAction(true), 'ask');
});

test('F428: staleTokenCheck — reloads once, then asks and never reloads again; a success clears the mark so a later restart gets its one reload', () => {
  const { staleTokenCheck, store, calls, PW } = loadStaleToken();
  const stale = () => ({ ok: false, error: PW.staleTokenRefusal });
  const j1 = staleTokenCheck(stale(), 403);
  assert.equal(calls.reload, 1);
  assert.equal(store.get('bareloop-stale-reloaded'), '1');
  assert.equal(j1.error, PW.restarted);
  assert.equal(j1.stale, true);
  const j2 = staleTokenCheck(stale(), 403); // after the reload, still stale
  assert.equal(calls.reload, 1, 'no second reload');
  assert.equal(calls.hook, 1, 'asks instead');
  assert.equal(j2.error, PW.restarted);
  staleTokenCheck({ ok: true }, 200);
  assert.equal(store.has('bareloop-stale-reloaded'), false, 'mark cleared by a success');
  staleTokenCheck(stale(), 403);
  assert.equal(calls.reload, 2, 'a later restart reloads once again');
});

test('F428: staleTokenCheck — a non-token refusal is left alone (no reload, no flag)', () => {
  const { staleTokenCheck, calls } = loadStaleToken();
  const j = staleTokenCheck({ ok: false, error: 'something else' }, 403);
  assert.equal(calls.reload, 0);
  assert.equal(j.stale, undefined);
  assert.equal(j.error, 'something else');
});

test('F428: modelStatusLine — a stale-token refusal shows the restarted line, never "could not check the key"; a real failure keeps today\'s text', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const modelStatusLine = loadFns(html, ['reachStatusText', 'staleLineOr', 'modelStatusLine'], 'modelStatusLine');
  const line = modelStatusLine({ ok: false, stale: true, error: 'The panel was restarted — reload this page.' }, 'm');
  assert.match(line.text, /The panel was restarted/);
  assert.doesNotMatch(line.text, /could not check the key/);
  assert.equal(line.keyOk, false);
  assert.equal(modelStatusLine({ ok: false }, 'm').text, '[✗] could not check the key');
});

test('F428: every generic read-failure fallback goes through staleLineOr (one owner), not a per-site token check', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  for (const w of ['readSpend', 'readProviders', 'readMcp', 'readJobs', 'readModels']) {
    assert.match(html, new RegExp(`staleLineOr\\([^)]*PW\\.${w}\\)`), `${w} must pass through staleLineOr`);
  }
  assert.doesNotMatch(html, /r\.error === STALE_TOKEN|\.error === STALE_TOKEN_LINE/, 'no per-site string check of the stale line');
});

test('the server words that hold newlines keep one part a line: every element paintRefusal and the chat action error write into is pre-wrap and wraps a long word', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  const boxIds = [...String(/var REFUSAL_ERR_IDS = \{([^}]*)\}/.exec(html)?.[1]).matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.ok(boxIds.length >= 6, 'the box lines paintRefusal writes into');
  const css = [...html.slice(html.indexOf('<style>'), html.indexOf('</style>')).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((x) => x.trim()), body: m[2] }));
  for (const id of [...boxIds, 'chat-card-error', 'chat-action-error']) {
    const tag = new RegExp(`<div[^>]* id="${id}"[^>]*>`).exec(html)?.[0];
    assert.ok(tag, id);
    const names = [`#${id}`, ...String(/ class="([^"]*)"/.exec(tag)?.[1] ?? '').split(' ').filter(Boolean).flatMap((c) => [`.${c}`, `.${c}:not(:empty)`])];
    const body = css.filter((r) => r.selectors.some((x) => names.includes(x))).map((r) => r.body).join(';');
    assert.match(body, /white-space:\s*pre-wrap/, `${id}: the newlines show`);
    assert.match(body, /overflow-wrap:\s*anywhere/, `${id}: a long word still wraps`);
  }
});

test('the ENDED reason and the why row keep the server\'s line break only when the Ended block asks for it: no other ending\'s layout changes', () => {
  const html = readFileSync(PAGE_PATH, 'utf8');
  assert.match(html, /\.two-lines\{white-space:pre-wrap;/);
  const summaryRow = loadFns(html, ['escapeXml', 'summaryRow'], 'summaryRow');
  assert.match(summaryRow('ENDED', 'a\nb', 'ended-reason', false, '', '', 'two-lines'), /<span class="ended-text two-lines" data-testid="ended-reason">a\nb<\/span>/);
  assert.match(summaryRow('ENDED', 'a', 'ended-reason', false), /<span class="ended-text" data-testid="ended-reason">a<\/span>/);
  assert.match(extractFnSource(html, 'renderEnded'), /"ended-reason", false, "", "", e\.lineBreak \? "two-lines" : ""\)/);
  assert.match(html, /<span class="sum-val' \+ \(detail\.ended && detail\.ended\.lineBreak \? " two-lines" : ""\) \+ '" data-testid="summary-why">/);
});
