// P7 page: the two numbered boxes (The job, Inputs), the ONE plan renderer shared by the chat bubble and the Job tab,
// the Job tab's rows (Inputs, Destination, Cap, Signed), the folded prefill. Same posture as the other *-page tests:
// page functions extracted by name and run against a fake DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const PAGE = readFileSync(fileURLToPath(new URL('../src/panel/index.html', import.meta.url)), 'utf8');
function fnSrc(name) {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `expected function ${name} in the page`);
  let depth = 0; let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
}
const escapeXml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// eslint-disable-next-line no-new-func
const renderJobPlan = new Function('escapeXml', `${fnSrc('tagWordOf')}\n${fnSrc('byTagOf')}\n${fnSrc('ckTagHtml')}\n${fnSrc('ckRowHtml')}\n${fnSrc('ckGroupHtml')}\n${fnSrc('renderJobPlan')}\nreturn renderJobPlan;`)(escapeXml);

const PLAN = {
  lines: [
    { n: 1, text: 'Find <3> flights', rule: 'PASS: quoted; FAIL: invented', checks: [{ name: 'flights-found', cls: 'judge' }], refused: [] },
    { n: 2, text: 'Sort them', rule: '', checks: [{ name: 'sorted', cls: 'machine check' }], refused: ['no command can check the layout'] },
  ],
  loose: [{ name: 'stray', cls: null }], notChecked: ['looks nice'], alwaysOn: ['no-suppressions', 'changed-from-seed'], older: false,
};

test('renderJobPlan: the legend shows only when the plan has a › check row', () => {
  const none = renderJobPlan({ lines: [{ n: 1, text: 'Do it', rule: '', checks: [], refused: [] }], loose: [], notChecked: [], alwaysOn: [], older: false });
  assert.doesNotMatch(none, /jp-legend/, 'a goal-only plan has no › rows, so no legend');
  assert.match(renderJobPlan(PLAN), /jp-legend/);
  const loose = renderJobPlan({ lines: [], loose: [{ name: 'x', cls: null }], older: false });
  assert.match(loose, /jp-legend/, 'an other-checks row counts');
  const always = renderJobPlan({ lines: [{ n: 1, text: 'a', checks: [], always: ['g'] }], loose: [], older: false });
  assert.match(always, /jp-legend/, 'an always-on row under a line counts');
});

test('renderJobPlan: legend, numbered lines with their rule, rows as `[tag] kind words` in CHECKED / NOT CHECKED groups, the rows no line owns in an "Every line" block; every text escaped', () => {
  const h = renderJobPlan(PLAN);
  assert.match(h, /Done when every check below passes/);
  assert.match(h, /class="num">1<\/span>Find &lt;3&gt; flights/, 'a job line is escaped');
  assert.match(h, /class="sub">~ PASS: quoted; FAIL: invented</);
  assert.match(h, /<span class="kind" data-testid="ck-kind">truth<\/span><span class="ck-t">flights-found<\/span>/);
  assert.match(h, /title="machine check"/, 'the check class stays reachable, as the row\'s title');
  assert.match(h, /<span class="ck-t">stray<\/span>/, 'a check with no class has no title');
  assert.match(h, /<div class="ck-h">NOT CHECKED \u00B7 1 \u00B7 you judge these at Accept<\/div><div class="ck-row" data-testid="plan-refused">[^]*no command can check the layout/);
  assert.match(h, /<div class="ck-h">CHECKED \u00B7 3<\/div>/, 'the stray row and the two guards are CHECKED rows of the Every line block');
  assert.match(h, /data-by="default">\[default\]<\/span><span class="kind" data-testid="ck-kind">file<\/span><span class="ck-t">no-suppressions/);
  assert.match(h, /data-testid="plan-job-level"/);
  assert.doesNotMatch(h, /Always checked|other checks|plan-older/);
  assert.doesNotMatch(h, /<script|<input|<button/i);
});

test('renderJobPlan: a line covered by an always-on guard shows a [default] file row under it, escaped; none = no row', () => {
  const h = renderJobPlan({ ...PLAN, lines: [{ n: 1, text: 'Fix src', rule: '', rules: [], checks: [], refused: [], always: ['changed-from-seed', 'no-<x>'] }] });
  assert.equal((h.match(/data-testid="plan-always"/g) ?? []).length, 4, 'two under the line, the two protections beside them');
  assert.match(h, /file<\/span><span class="ck-t">always-on: changed-from-seed/);
  assert.match(h, /always-on: no-&lt;x&gt;/);
  assert.ok(!/always-on:/.test(renderJobPlan(PLAN)));
});

test('renderJobPlan: "How the page was read" is its own fold after the check groups, counted apart; none = no fold', () => {
  const h = renderJobPlan({ ...PLAN, readNotes: ['line 1: "price" \u2014 "from" was not used.', 'second <note>'] });
  assert.match(h, /NOT CHECKED \u00B7 1 \u00B7 you judge these at Accept/, 'the notes are not in the Not checked count');
  assert.match(h, /<details class="fold" data-testid="plan-readnotes"><summary>How the page was read · 2<\/summary><ul><li>line 1/);
  assert.match(h, /second &lt;note&gt;/);
  assert.ok(h.lastIndexOf('plan-notchecked') < h.indexOf('plan-readnotes'));
  assert.doesNotMatch(renderJobPlan(PLAN), /plan-readnotes/);
});

test("renderJobPlan: the AI's summary is a labelled row under the legend (escaped); an older job shows no summary row (its goal is line 1)", () => {
  const h = renderJobPlan({ ...PLAN, goal: 'Fix <the> dates' });
  assert.match(h, /data-testid="plan-goal"><span class="lbl">AI's summary<\/span>Fix &lt;the&gt; dates</);
  assert.ok(h.indexOf('jp-legend') < h.indexOf('plan-goal') && h.indexOf('plan-goal') < h.indexOf('plan-line'));
  assert.doesNotMatch(renderJobPlan(PLAN), /plan-goal/, 'no goal, no row');
  assert.doesNotMatch(renderJobPlan({ ...PLAN, goal: 'x', older: true }), /plan-goal/);
});

test('renderJobPlan: an older job says its numbered lines were not saved; empty folds are left out', () => {
  const h = renderJobPlan({ lines: [{ n: 1, text: 'old goal', rule: '', checks: [{ name: 'suite-green', cls: null }], refused: [] }], loose: [], notChecked: [], alwaysOn: [], older: true });
  assert.match(h, /older job — numbered lines were not saved/);
  assert.ok(h.indexOf('plan-older') < h.indexOf('jp-legend') && h.indexOf('plan-older') < h.indexOf('plan-line'), 'the note is at the TOP, before the legend and line 1');
  assert.doesNotMatch(h, /<details/);
});

test('ONE renderer: the chat plan bubble and the Job tab both call renderJobPlan (no second drawing of the plan)', () => {
  assert.equal((PAGE.match(/function renderJobPlan\(/g) || []).length, 1);
  assert.match(fnSrc('renderMessages'), /renderJobPlan\(m\.plan, /);
  assert.match(fnSrc('renderJob'), /renderJobPlan\(plan\)/);
  assert.match(fnSrc('renderMessages'), /m\.kind === "plan"/);
});

test('renderMessages: a plan message is drawn as the plan bubble with the footer; an unchanged poll tick does not redraw (folds stay open)', () => {
  const thread = { innerHTML: '', scrollTop: 0, scrollHeight: 10 };
  // eslint-disable-next-line no-new-func
  const f = new Function('thread', 'escapeXml', 'renderJobPlan', 'chatWhoLabel', `var lastMsgSig = null;\n${fnSrc('renderMessages')}\nreturn renderMessages;`)(thread, escapeXml, () => '<PLAN/>', (r) => (r === 'bot' ? 'bareloop' : ''));
  const state = { messages: [{ role: 'bot', kind: 'plan', text: 'Sign & run to confirm', plan: { lines: [], goal: 'fix it', questions: ['which folder?'] } }] };
  f(state);
  assert.match(thread.innerHTML, /data-testid="plan-bubble"/);
  assert.match(thread.innerHTML, /<PLAN\/>/);
  assert.doesNotMatch(thread.innerHTML, /goal sentence/, 'the goal is the AI\'s summary row inside renderJobPlan, not a loose extra line');
  assert.match(thread.innerHTML, /data-testid="plan-questions"><span class="lbl">AI's open questions<\/span><ul><li>which folder\?<\/li><\/ul><b>Revise if you need to\.<\/b>/);
  assert.doesNotMatch(thread.innerHTML, /questions: /, 'no grey "questions: a · b" line any more');
  assert.match(thread.innerHTML, /Sign &amp; run to confirm/);
  thread.innerHTML = 'user opened a fold';
  f(JSON.parse(JSON.stringify(state)));
  assert.equal(thread.innerHTML, 'user opened a fold', 'same messages: not redrawn');
  f({ messages: [...state.messages, { role: 'you', text: 'hi' }] });
  assert.match(thread.innerHTML, /hi/);
});

test('renderMessages: no open-questions row when the plan has no questions; each question is its own item, escaped', () => {
  const thread = { innerHTML: '', scrollTop: 0, scrollHeight: 10 };
  // eslint-disable-next-line no-new-func
  const f = new Function('thread', 'escapeXml', 'renderJobPlan', 'chatWhoLabel', `var lastMsgSig = null;\n${fnSrc('renderMessages')}\nreturn renderMessages;`)(thread, escapeXml, () => '<PLAN/>', () => 'bareloop');
  f({ messages: [{ role: 'bot', kind: 'plan', text: 't', plan: { lines: [], questions: [] } }] });
  assert.doesNotMatch(thread.innerHTML, /plan-questions|Revise if you need to/);
  f({ messages: [{ role: 'bot', kind: 'plan', text: 't2', plan: { lines: [], questions: ['a <b>?', 'c?'] } }] });
  assert.match(thread.innerHTML, /<li>a &lt;b&gt;\?<\/li><li>c\?<\/li>/);
});

/** a fake numbered box: the mirror reports 21px per logical line (2 rows when a line is longer than 10 chars) */
function gutterHarness(id, value) {
  const ta = { value, clientWidth: 300, scrollTop: 0 };
  const gut = { innerHTML: '', scrollTop: 0 };
  const mir = { style: {}, children: [], set innerHTML(h) { this._h = h; this.children = [...h.matchAll(/<div>(.*?)<\/div>/g)].map((m) => ({ offsetHeight: m[1].length > 10 ? 42 : 21 })); } };
  const els = { [id]: ta, [`${id}-gut`]: gut, [`${id}-mir`]: mir };
  // eslint-disable-next-line no-new-func
  const gutterSync = new Function('document', 'escapeXml', `${fnSrc('gutterSync')}\nreturn gutterSync;`)({ getElementById: (k) => els[k] }, escapeXml);
  gutterSync(id);
  return [...gut.innerHTML.matchAll(/<div(?: style="height:(\d+)px")?>(.*?)<\/div>/g)].map((m) => [m[2], m[1] ? Number(m[1]) : null]);
}

test('gutter: a plain job line is numbered, a ~ line shows ~ (no number) and an empty line shows nothing; each row is as tall as its wrapped line', () => {
  const rows = gutterHarness('jf-job', 'Fix the failing date tests\n~ no tests\n\nKeep API\nMake npm test pass\n~ no deps');
  assert.deepEqual(rows.map((r) => r[0]), ['1', '~', '', '2', '3', '~']);
  assert.deepEqual(rows.map((r) => r[1]), [42, 21, 21, 21, 42, 21], 'heights come from the mirror (a long line wraps to two rows)');
});

test('gutter: Inputs numbers every non-empty line (a ~ is just text there)', () => {
  const rows = gutterHarness('jf-inputs', 'repo: /x\n\nspec: a.md');
  assert.deepEqual(rows.map((r) => r[0]), ['1', '', '2']);
});

test('fillCard is the ONE prefill (re-attach, Reuse, Edit in chat, Resume): the six boxes P7 left, then a re-fit', () => {
  const vals = {};
  const calls = [];
  // eslint-disable-next-line no-new-func
  const ticks = [];
  const fillCard = new Function('setVal', 'fitCardBoxes', 'setThinkingTick', 'setFlow', 'setCardSchedule', `${fnSrc('fillCard')}\nreturn fillCard;`)((id, v) => { vals[id] = v; }, () => calls.push('fit'), (on) => ticks.push(on), (type, server) => calls.push(`flow:${type}:${server}`), () => {});
  fillCard({ jobName: 'j', jobText: 'a\n~ b', inputs: 'repo: /r', destination: 'src/', capUsd: 2, maxWallMs: 600000 });
  assert.deepEqual(vals, { 'jf-name': 'j', 'jf-job': 'a\n~ b', 'jf-inputs': 'repo: /r', 'jf-dest': 'src/', 'jf-cap-money': 2, 'jf-cap-time': 10 });
  assert.deepEqual(calls, ['flow:undefined:undefined', 'fit'], 'the card\'s Flow type and MCP are restored with the boxes (piece 8: a plain card has neither)');
  assert.deepEqual(ticks, [false], 'the Thinking on tick is restored from the card (unticked when the card has none)');
  fillCard({ jobName: 'j', thinking: true });
  assert.deepEqual(ticks, [false, true], 'a ticked card re-ticks the box');
  for (const old of ['jf-goal', 'jf-source', 'jf-success', 'jf-guardrails', 'jf-judge', 'details-goal', 'details-success', 'details-guardrails', 'details-source']) {
    assert.ok(!PAGE.includes(old), `${old} is gone from the page`);
  }
  assert.equal((PAGE.match(/setVal\("jf-name"/g) || []).length, 1, 'the four repeated prefill blocks are folded into one');
});

test('Job tab: renderJob paints the plan, numbered Inputs, Destination, caps and the Signed row; an imported/none job falls back to the goal as line 1', () => {
  const els = {};
  const el = (id) => (els[id] ??= { id, textContent: '', innerHTML: '', hidden: false, title: '', removeAttribute() {}, setAttribute() {} });
  const doc = { getElementById: el };
  // eslint-disable-next-line no-new-func
  const renderJob = new Function('document', 'renderJobPlan', 'escapeXml', 'panelMoney', 'duration', 'paintOfferedRow', `var lastJobToolsList = null;\n${fnSrc('renderJob')}\nreturn renderJob;`)(
    doc, (p) => `<plan older=${p.older} lines=${p.lines.length}/>`, escapeXml, (n) => `$${n}`, (n) => `${n}ms`, () => {},
  );
  renderJob({
    job: 'j', resolved: true, checkType: 'rubric', model: 'm', description: null, plan: PLAN,
    inputs: [{ n: 1, label: 'repo', value: '/r' }, { n: 2, label: 'spec', value: 'docs/s.md' }], destination: 'out/', tools: 't', budgetUsd: 1, maxWallMs: 1200000, signed: '2026-10-10 14:02 · a3f9c1', note: '',
  });
  assert.equal(els['details-plan'].innerHTML, '<plan older=false lines=2/>');
  assert.match(els['details-inputs'].innerHTML, /<span class="num-in">1<\/span> repo: \/r/);
  assert.match(els['details-inputs'].innerHTML, /<span class="num-in">2<\/span> spec: docs\/s\.md/);
  assert.equal(els['details-dest'].textContent, 'out/');
  assert.equal(els['details-signed'].textContent, '2026-10-10 14:02 · a3f9c1');
  renderJob({ job: 'old', resolved: false, checkType: 'green', model: 'm', goal: 'the old goal', plan: null, inputs: null, signed: null, destination: 'not recorded', tools: 'not recorded', budgetUsd: null, maxWallMs: null, note: 'n' });
  assert.equal(els['details-plan'].innerHTML, '<plan older=true lines=1/>');
  assert.equal(els['details-inputs'].innerHTML, 'not recorded');
  assert.equal(els['details-signed'].textContent, 'not recorded');
});

test('the Check type radio switches the empty-box examples (placeholders); a typed value is never touched by it', () => {
  const attrs = {};
  const tip = { hidden: true };
  const els = { 'jf-job': { setAttribute: (k, v) => { attrs.job = v; } }, 'jf-inputs': { setAttribute: (k, v) => { attrs.inputs = v; } }, 'jf-range-tip': tip };
  // eslint-disable-next-line no-new-func
  const setJobPlaceholders = new Function('document', 'JOB_PLACEHOLDERS', 'INPUTS_PLACEHOLDER', `${fnSrc('setJobPlaceholders')}\nreturn setJobPlaceholders;`)(
    { getElementById: (id) => els[id] }, { deterministic: 'DET', rubric: 'RUB' }, 'INP',
  );
  setJobPlaceholders('rubric');
  assert.deepEqual(attrs, { job: 'RUB', inputs: 'INP' });
  setJobPlaceholders('deterministic');
  assert.equal(attrs.job, 'DET');
  setJobPlaceholders('reuse');
  assert.equal(attrs.job, 'DET');
  // Part 2 item 9: the range/branch tip under The job shows for Deterministic and is hidden for rubric
  assert.equal(tip.hidden, false, 'deterministic shows the tip');
  setJobPlaceholders('rubric');
  assert.equal(tip.hidden, true, 'rubric hides the tip');
  setJobPlaceholders('deterministic');
  assert.equal(tip.hidden, false);
  assert.match(fnSrc('onVerdictChange'), /setJobPlaceholders\(v\)/);
});

test('the plan marker colour: --plan is defined for dark and both light theme blocks, and only the marker uses it', () => {
  assert.equal((PAGE.match(/--plan:#7aa2f7/g) || []).length, 1, 'dark');
  assert.equal((PAGE.match(/--plan:#2668c2/g) || []).length, 2, 'light (media query + data-theme)');
  const uses = [...PAGE.matchAll(/^\s*([^{\n]*)\{[^}]*var\(--plan\)[^}]*\}/gm)].map((m) => m[1].trim());
  assert.deepEqual(uses, ['.jp-legend b,.jp .mk', '.jp details>summary::before']);
});

test('Job tab layout: The job flows at full height (no inner scroll), a wrapped line hangs under its text, and the rows run The job, Inputs, Destination, Tools, Cap, Signed', () => {
  assert.doesNotMatch(PAGE, /class="ro-value scroll" id="details-plan"/, 'no inner scroll box on the plan');
  const tab = PAGE.slice(PAGE.indexOf('id="job-card-readonly"'), PAGE.indexOf('</section>', PAGE.indexOf('id="job-card-readonly"')));
  const order = ['id="details-plan"', 'id="details-inputs"', 'id="details-dest"', 'id="details-tools"', 'id="details-cap-money"', 'id="details-signed"'].map((k) => tab.indexOf(k));
  assert.ok(order.every((i) => i !== -1) && order.every((v, i) => i === 0 || v > order[i - 1]), `row order: ${order}`);
  const jl = PAGE.match(/\.jp \.jl\{([^}]*)\}/)[1];
  assert.match(jl, /padding-left:30px/);
  assert.match(jl, /text-indent:-30px/);
  assert.match(PAGE, /\.jp \.jl \.sub,\.jp \.jl \.fold\{padding-left:0;text-indent:0;\}/, 'the rule and check lines under a job line do not inherit the hang');
});

test('left pane: 420px by default, 630px only from 1200px up; the stacked layout (max-width:899px) keeps its 100%', () => {
  assert.match(PAGE, /\.left-pane\{width:420px;flex:none;/);
  assert.match(PAGE, /@media \(min-width: 1200px\)\{ \.left-pane\{width:630px;\} \}/);
  assert.match(PAGE, /@media \(max-width: 899px\)\{\s*\.main\{flex-direction:column;\}\s*\.left-pane\{width:100%;/);
  assert.doesNotMatch(PAGE, /\.left-pane\{width:630px;flex/, 'the base rule never changes: 630 is wide-only');
});

test('renderJobPlan: each `~` rule is its own marked row under its numbered line (fwdloop shape); the gutter number is on the job line only', () => {
  const h = renderJobPlan({ ...PLAN, loose: [], lines: [{ n: 1, text: 'List the last 3 releases', rule: 'every version quoted from the changelog; under 120 words', rules: ['every version quoted from the changelog', 'under 120 words'], checks: [], refused: [] }] });
  assert.match(h, /class="sub">~ every version quoted from the changelog<\/div><div class="sub">~ under 120 words<\/div>/);
  assert.equal((h.match(/class="num"/g) ?? []).length, 1, 'only the job line carries a gutter number');
  assert.doesNotMatch(h, /~ every version quoted from the changelog; under/, 'not joined');
});

test('Part 2 item 9: the page carries the range/branch tip once, under The job, with the two ruled lines; the sample placeholder is unchanged', () => {
  assert.equal((PAGE.match(/<div[^>]*id="jf-range-tip"/g) || []).length, 1);
  const tip = PAGE.match(/<div class="hint" id="jf-range-tip"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(tip, 'tip is a .hint div');
  assert.equal(tip[1].replace(/<br>/g, '\n').replace(/&nbsp;/g, ' ').trim(), 'Review only some changes? Add a line:\nrange: v1.2..v1.3 or commit..commit   or   branch: my-feature');
  assert.ok(PAGE.indexOf('id="jf-job-mir"') < PAGE.indexOf('id="jf-range-tip"') && PAGE.indexOf('id="jf-range-tip"') < PAGE.indexOf('for="jf-inputs"'), 'under The job box, before Inputs');
  assert.match(PAGE, /deterministic: "Fix the failing date tests in src\/date\.js\\n~ npm test passes\\n\(~ rules say what to check, not what to avoid\)"/);
});
