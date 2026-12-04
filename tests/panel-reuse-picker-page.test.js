// Reuse workflow PICKER (hamr 2026-10-06) — the PAGE side. Same posture as p5-startfrom-page.test.js: the page's own
// functions extracted from src/panel/index.html and run against tiny fakes (no jsdom). The list and the estimate line
// are the server's (tests/p5-startfrom.test.js covers GET /api/author/reuse-jobs); here: 3 radios, filter + marks,
// empty states, pick -> start-from, change, leaving reuse, radios clickable, checkType taken from the picked job.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pageWordsJson } from '../src/refusalwords.js';
import { fileURLToPath } from 'node:url';

const PAGE = readFileSync(fileURLToPath(new URL('../src/panel/index.html', import.meta.url)), 'utf8');
function fnSrc(name) {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `expected function ${name} in the page`);
  let depth = 0;
  let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) {
    if (PAGE[i] === '{') depth += 1;
    else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; }
  }
  return PAGE.slice(start, i + 1);
}
/** build `fnNames` (real page source) inside a scope holding `scope` (name -> value) and `vars` (var decl text) */
function build(fnNames, scope = {}, vars = '', ret = '') {
  const keys = Object.keys(scope);
  // eslint-disable-next-line no-new-func
  return new Function(...keys, `var PW = ${pageWordsJson()}; var sched = null; function scheduleOff() { sched = null; } function paintCardSchedule() {} // the New card's Schedule row is stood in for here; T Part 7: the schedule card's state, off in these tests\n${vars}\n${fnNames.map(fnSrc).join('\n')}\nreturn {${[...fnNames, ret].filter(Boolean).join(',')}};`)(...keys.map((k) => scope[k]));
}
const escapeXml = (x) => String(x).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const JOBS = [
  { job: 'fix-failing-tests', runid: 'r1', checkType: 'deterministic', line: 'Same job — 4 green · 1 not green · about $0.42 and 7 min a run' },
  { job: 'doc-summary-weekly', runid: 'r3', checkType: 'rubric', line: 'Same job — 3 green · 2 not green · about $0.08 and 2 min a run' },
];

test('markup: Check type is ONE radio group of three — Deterministic, Rubric, Reuse workflow — and the labels never wrap', () => {
  const card = PAGE.slice(PAGE.indexOf('id="job-card"'), PAGE.indexOf('id="jf-model"'));
  const radios = [...card.matchAll(/<input type="radio" name="jf-verdict" value="(\w+)"[^>]*> ([^<]+)</g)].map((m) => [m[1], m[2].trim()]);
  assert.deepEqual(radios, [['deterministic', 'Deterministic'], ['rubric', 'Rubric'], ['reuse', 'Reuse workflow']]);
  assert.match(PAGE, /\.radio-row label\{white-space:nowrap;\}/, 'so "Reuse workflow" does not wrap at 420px');
  assert.match(card, /id="rw-q"[^>]*placeholder="type a job name…"/);
  assert.match(card, /id="rw-change"[^>]*>change</);
});

test('list: typing filters by case-insensitive substring of the job name; matched letters are <mark>ed; each row is the name over "<check type> · <the server line>"', () => {
  const q = { value: '' };
  const list = { innerHTML: '' };
  const { renderReuseList } = build(['rwMark', 'rwMeta', 'renderReuseList'], { rwQ: q, rwList: list, escapeXml }, 'var rwJobs = JOBS_; var rwFailed = false; var rwShown = []; var rwHl = 0;'.replace('JOBS_', JSON.stringify(JOBS)));
  renderReuseList();
  assert.equal([...list.innerHTML.matchAll(/data-testid="rw-item"/g)].length, 2, 'empty query lists every job');
  assert.match(list.innerHTML, /rubric · 3 green · 2 not green · about \$0\.08 and 2 min a run/, 'check type prefixed, "Same job — " dropped, the rest is the server line verbatim');
  assert.match(list.innerHTML, /deterministic · 4 green/);
  q.value = 'SUMM';
  renderReuseList();
  assert.equal([...list.innerHTML.matchAll(/data-testid="rw-item"/g)].length, 1);
  assert.match(list.innerHTML, /doc-<mark>summ<\/mark>ary-weekly/, 'matched letters (original casing) marked');
  assert.doesNotMatch(list.innerHTML, /fix-failing/);
});

test('list: empty states — no match says so with the query; no green jobs at all says that; a failed load says it could not load', () => {
  const q = { value: 'zz' };
  const list = { innerHTML: '' };
  const mk = (jobs, failed) => build(['rwMark', 'rwMeta', 'renderReuseList'], { rwQ: q, rwList: list, escapeXml }, `var rwJobs = ${JSON.stringify(jobs)}; var rwFailed = ${failed}; var rwFailText = PW.readJobs; var rwShown = []; var rwHl = 0;`).renderReuseList;
  mk(JOBS, false)();
  assert.match(list.innerHTML, /No green job matches "zz"\./);
  q.value = '<b>';
  mk(JOBS, false)();
  assert.match(list.innerHTML, /matches "&lt;b&gt;"/, 'the query is escaped');
  q.value = '';
  mk([], false)();
  assert.match(list.innerHTML, /No green jobs yet\./);
  mk(null, true)();
  assert.match(list.innerHTML, /Could not read your job list\. Reload the page\./);
  // F428: a stale-token refusal shows the restarted line there instead
  build(['rwMark', 'rwMeta', 'renderReuseList'], { rwQ: q, rwList: list, escapeXml }, 'var rwJobs = null; var rwFailed = true; var rwFailText = "The panel was restarted"; var rwShown = []; var rwHl = 0;').renderReuseList();
  assert.match(list.innerHTML, /The panel was restarted/);
});

test('pick: a job hands its newest-green runid and the card Model to the EXISTING reuse door (reuseWorkflow -> start-from?runid=&model=) — no second fill path', async () => {
  const calls = [];
  const { pickReuseJob } = build(['pickParts', 'pickQuery', 'pickReuseJob'], { reuseWorkflow: (...a) => calls.push(a), modelSelect: { value: 'GW_KEY|deepseek-flash' } });
  pickReuseJob(JOBS[1]);
  assert.deepEqual(calls, [['r3', 'model=deepseek-flash&provider=GW_KEY']], 'the pick carries the KEY and the model (two keys can tick one model id)');
  // and reuseWorkflow itself asks start-from with the model, then dispatches bareloop-reuse (the one fill path)
  const urls = []; const events = [];
  const { reuseWorkflow } = build(['reuseWorkflow'], {
    authorGet: (u) => { urls.push(u); return Promise.resolve({ ok: true, card: {}, line: 'l' }); },
    document: { getElementById: () => ({ click() {} }), dispatchEvent: (e) => events.push(e) },
    CustomEvent: class { constructor(t, i) { this.type = t; this.detail = i.detail; } }, window: { alert() { throw new Error('no alert'); } },
  });
  reuseWorkflow('r 3', 'model=deepseek-flash&provider=GW_KEY');
  await new Promise((r) => { setTimeout(r, 10); });
  assert.deepEqual(urls, ['/api/author/start-from?runid=r%203&model=deepseek-flash&provider=GW_KEY']);
  assert.equal(events[0].type, 'bareloop-reuse');
  assert.match(PAGE, /document\.addEventListener\("bareloop-reuse", function\(e\)\{ applyReuse\(e\.detail \|\| \{\}\); \}\);/, 'the listener and the picker share applyReuse');
});

test('picked state: applyReuse (either door) puts the radio on the JOB\'s own check type, fills every box, locks NOTHING, remembers the origin card for the job-box compare, and shows the "Reuse: <job>" origin line (v1.101)', () => {
  const log = [];
  const sfLine = { hidden: true, textContent: '', className: '' };
  const sfNote = { hidden: true, textContent: '' };
  const originLine = { hidden: true, textContent: '' };
  const api = build(['rwMeta', 'applyReuse'], {
    clearStartFrom: () => log.push('clear'), openNewCard: () => log.push('open'), modelSelect: { value: '' }, setPick() {},
    setVerdict: (v) => log.push(`verdict:${v}`), fillCard: (c) => log.push(`fill:${c.jobName}`), setReuseLocked: (on) => log.push(`lock:${on}`),
    renderPicker: () => log.push('picker'), sfLine, sfNote, originLine, refreshModelStatus() {}, refreshReuseLine() {}, refreshCapNote() {}, refreshStartEnabled() {},
  }, 'var startFrom = null, reuseCheckType = "deterministic", reusePickedName = "", reuseOrigin = null, nameTouched = true;', '__s: () => ({startFrom, reuseCheckType, reusePickedName, reuseOrigin, nameTouched})');
  const card3 = { checkType: 'rubric', jobName: 'doc-summary-weekly', model: '' };
  api.applyReuse({ runid: 'r3', label: 'doc-summary-weekly (run-3)', prefill: { card: card3, origin: { job: 'doc-summary-weekly' }, green: true, nextName: 'doc-summary-weekly-2', line: 'Same job — 3 green · 2 not green' } });
  assert.deepEqual(api.__s(), { startFrom: { runid: 'r3' }, reuseCheckType: 'rubric', reusePickedName: 'doc-summary-weekly', reuseOrigin: { card: card3, green: true, name: 'doc-summary-weekly', nextName: 'doc-summary-weekly-2' }, nameTouched: false });
  assert.ok(log.includes('verdict:rubric') && !log.includes('verdict:reuse'), 'the radio shows the job\'s own type, so the person can change it');
  assert.ok(log.includes('lock:false') && !log.includes('lock:true'), 'nothing is locked');
  assert.ok(log.indexOf('picker') > log.indexOf('lock:false'));
  assert.deepEqual([originLine.hidden, originLine.textContent], [false, 'Reuse: doc-summary-weekly (run-3)']);
  // the schedule card (lock) is the one place the job boxes stay locked, with the radio on Reuse
  log.length = 0;
  api.applyReuse({ runid: 'r3', lock: true, prefill: { card: card3, origin: { job: 'doc-summary-weekly' }, green: true } });
  assert.ok(log.includes('lock:true') && log.includes('verdict:reuse'));
  // the import door (no runid) reaches the same state
  api.applyReuse({ importId: 'abc', prefill: { card: { checkType: 'deterministic', jobName: 'imp' }, line: '' } });
  assert.deepEqual(api.__s().startFrom, { importId: 'abc' });
});

test('renderPicker: hidden unless the radio is Reuse workflow; search box before a pick, the bold name + change after; a re-attached reuse session counts as picked', () => {
  const mkEl = () => ({ hidden: false, innerHTML: '' });
  const rwBox = mkEl(); const rwSearch = mkEl(); const rwPicked = mkEl(); const rwPickedTxt = mkEl();
  const sfLine = { hidden: false };
  const state = (verdict, startFrom, reuseSession) => build(['renderPicker'], { verdictValue: () => verdict, rwBox, rwSearch, rwPicked, rwPickedTxt, sfLine, escapeXml },
    `var startFrom = ${JSON.stringify(startFrom)}; var reuseSession = ${reuseSession}; var reusePickedName = "a<b";`).renderPicker();
  state('deterministic', null, false);
  assert.equal(rwBox.hidden, true);
  state('reuse', null, false);
  assert.deepEqual([rwBox.hidden, rwSearch.hidden, rwPicked.hidden], [false, false, true]);
  state('reuse', { runid: 'r1' }, false);
  assert.deepEqual([rwBox.hidden, rwSearch.hidden, rwPicked.hidden], [false, true, false]);
  assert.equal(rwPickedTxt.innerHTML, '<b>a&lt;b</b>');
  state('reuse', null, true);
  assert.equal(rwPicked.hidden, false, 're-attached live reuse session shows as picked');
  state('rubric', { runid: 'r1' }, false);
  assert.equal(rwBox.hidden, true, 'a stale pick never shows under another type');
});

test('change: back to the EMPTY search state — clear the reuse, radio stays on Reuse workflow, card emptied, search reopened', () => {
  const log = [];
  const { unpickReuse } = build(['unpickReuse'], { clearStartFrom: () => log.push('clearStartFrom'), setVerdict: (v) => log.push(`verdict:${v}`), openPicker: () => log.push('openPicker') });
  unpickReuse();
  assert.deepEqual(log, ['clearStartFrom', 'verdict:reuse', 'openPicker']);
  const log2 = [];
  const q = { value: 'x', focus: () => log2.push('focus') };
  const { openPicker } = build(['openPicker'], {
    clearCardBoxes: () => log2.push('boxes'), rwQ: q, document: { getElementById: () => ({ disabled: false }) }, renderPicker: () => log2.push('picker'),
    renderReuseList: () => log2.push('list'), loadReuseJobs: () => log2.push('load'), refreshStartEnabled: () => log2.push('start'),
  }, 'var rwHl = 3;');
  openPicker();
  assert.equal(q.value, '');
  assert.deepEqual(log2, ['picker', 'list', 'load', 'start', 'focus'], 'opening the picker (the Reuse radio click) never blanks the boxes');
});

test('openPicker: a fresh open resets rwJobs/rwFailed so the list reads "Loading…" (no stale list flash) until the fetch lands', () => {
  const list = { innerHTML: '' };
  const q = { value: '', focus() {} };
  const api = build(['rwMark', 'rwMeta', 'renderReuseList', 'openPicker'], {
    rwQ: q, rwList: list, escapeXml, document: { getElementById: () => ({ disabled: false }) }, renderPicker() {}, loadReuseJobs() {}, refreshStartEnabled() {},
  }, `var rwJobs = ${JSON.stringify(JOBS)}; var rwFailed = true; var rwShown = []; var rwHl = 0;`);
  api.openPicker();
  assert.match(list.innerHTML, /Loading\u2026/);
  assert.doesNotMatch(list.innerHTML, /No green jobs yet|Could not load|fix-failing/);
});

test('list: not yet arrived (rwJobs null, not failed) reads Loading…, not "No green jobs yet."', () => {
  const list = { innerHTML: '' };
  build(['rwMark', 'rwMeta', 'renderReuseList'], { rwQ: { value: '' }, rwList: list, escapeXml }, 'var rwJobs = null; var rwFailed = false; var rwShown = []; var rwHl = 0;').renderReuseList();
  assert.match(list.innerHTML, /Loading\u2026/);
  assert.doesNotMatch(list.innerHTML, /No green jobs yet/);
});

test('leaving reuse: Deterministic or Rubric while the picker shows (picked or not) = clearStartFrom + empty card on that type; outside reuse they only switch the empty-box examples; Reuse opens the picker once', () => {
  const log = [];
  const mk = (hidden) => build(['onVerdictChange'], {
    rwBox: { hidden }, openPicker: () => log.push('openPicker'), clearStartFrom: (keep) => log.push(keep ? 'clearStartFrom(keep)' : 'clearStartFrom'), clearCardBoxes: () => log.push('boxes'),
    setVerdict: (v) => log.push(`verdict:${v}`), renderPicker: () => log.push('picker'), refreshStartEnabled: () => log.push('start'),
    setJobPlaceholders: (v) => log.push(`ph:${v}`), syncReuseName: () => log.push('name'),
  }, 'var startFrom = null;').onVerdictChange;
  mk(false)('rubric');
  assert.deepEqual(log.splice(0), ['clearStartFrom(keep)', 'verdict:rubric', 'picker', 'ph:rubric', 'name', 'start']);
  mk(false)('deterministic');
  assert.ok(log.includes('ph:deterministic'), 'the examples follow the radio');
  log.length = 0;
  mk(true)('rubric');
  assert.deepEqual(log, ['ph:rubric', 'name', 'start'], 'det <-> rubric outside the picker clears nothing (a Reuse card keeps its origin and the name box follows the compare)');
  log.length = 0;
  mk(true)('reuse');
  assert.deepEqual(log, ['openPicker']);
  log.length = 0;
  mk(false)('reuse');
  assert.deepEqual(log, [], 'already in reuse: nothing');
});

test('radios stay CLICKABLE during reuse (only a live session freezes them); the reuse lock never greys the Check type', () => {
  const src = fnSrc('syncCardLock');
  assert.match(src, /r\.disabled = live \|\| resuming;/);
  assert.doesNotMatch(src, /r\.disabled = reuseOn/);
  assert.doesNotMatch(PAGE, /\.job-card\.reuse \.radio-row label\{/, 'no dimmed/not-allowed radio labels on a reuse card');
});

test('checkType on the start request comes from the PICKED job when the radio is Reuse workflow, never from the radio', () => {
  const val = (id) => ({ value: id === 'jf-cap-money' ? '2' : '' });
  const flow = { flowTypeEl: { value: 'plain' }, mcpEl: { value: '' }, ticketEl: { value: '' }, scheduleOfCard: () => null };
  const mk = (verdict, reuseCheckType) => build(['pickParts', 'currentCard'], { document: { getElementById: val }, verdictValue: () => verdict, thinkingBox: { checked: false }, ...flow }, `var carryFromId = null; var reuseCheckType = ${JSON.stringify(reuseCheckType)};`).currentCard();
  assert.equal(mk('reuse', 'rubric').checkType, 'rubric');
  assert.equal(mk('reuse', 'deterministic').checkType, 'deterministic');
  assert.equal(mk('rubric', 'deterministic').checkType, 'rubric');
  assert.equal(mk('deterministic', 'rubric').checkType, 'deterministic', 'a stale pick never leaks into a plain card');
});

test('Sign & run: disabled before a pick (startOk needs startFrom while the radio is Reuse workflow); the main button reads "Sign & run" on a reuse card, pick or not', () => {
  const run = (verdict, startFrom, cap = '2') => {
    const api = build(['refreshStartEnabled'], {
      moneyCapInput: { value: cap }, verdictValue: () => verdict, syncCardLock() {}, renderMain() {}, refreshClearBtn() {},
    }, `var startOk = null, sessionLive = false, keyOk = true, startFrom = ${JSON.stringify(startFrom)};`, '__ok: () => startOk');
    api.refreshStartEnabled();
    return api.__ok();
  };
  assert.equal(run('reuse', null), false, 'nothing picked');
  assert.equal(run('reuse', { runid: 'r1' }), true);
  assert.equal(run('deterministic', null), true, 'plain cards unchanged');
  assert.match(fnSrc('renderMain'), /mainButtonFor\(st, !msgInput\.value\.trim\(\), reusePathNow\(\) \|\| verdictValue\(\) === "reuse"\)/);
});

test('clearStartFrom(true) (a radio click leaving reuse) keeps the box values; plain clearStartFrom() still empties a picked job\'s values', () => {
  const mk = () => {
    const els = {};
    for (const id of ['jf-name', 'jf-job', 'jf-inputs', 'jf-dest', 'jf-cap-money', 'jf-cap-time']) els[id] = { value: 'typed' };
    const sf = { hidden: false };
    const api = build(['clearStartFrom'], {
      document: { getElementById: (id) => els[id], querySelectorAll: () => [] }, sfLine: sf, sfNote: sf, originLine: sf, setReuseLocked() {}, renderPicker() {}, renderMain() {},
    }, 'function setFlow(){} function setCardSchedule(){} var startFrom = {runid: "r1"}, reuseSession = false, autoSigned = false, reuseCheckType = "rubric"; var CARD_BOX_IDS = ["jf-name", "jf-job", "jf-inputs", "jf-dest", "jf-cap-money", "jf-cap-time"]; var NUMBERED_IDS = []; function gutterSync(){}');
    return { api, els };
  };
  const a = mk(); a.api.clearStartFrom(true);
  assert.equal(a.els['jf-job'].value, 'typed');
  const b = mk(); b.api.clearStartFrom();
  assert.equal(b.els['jf-job'].value, '');
});
