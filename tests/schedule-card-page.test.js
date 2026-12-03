// borrowed-from: fwdloop test/m13-p5-ui.test.js@v0.29.0 (the Schedule row's ids, words and hints), re-shaped for bareloop's ONE card. ITEM33-BUILD piece 9 (R7). The page the panel SERVES is checked
// for the control's ids, its words (src/refusalwords.js SCHEDULE_WORDS.card is the one table) and its position, and the page's own functions are extracted VERBATIM and driven against tiny fakes
// (no browser here; the look is checked by screenshot, phone width by hamr's own DevTools).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCHEDULE_WORDS } from '../src/refusalwords.js';
import { newCardChoices } from '../src/schedulechoices.js';
import { world } from './flowtype-world.mjs';

async function served(t) { const w = await world(t, { serve: true }); return w.page(); }
const ALL_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
function fnSrcOf(PAGE, name) {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start !== -1, `expected function ${name} in the page`);
  let depth = 0; let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
}
const build = (PAGE, names, scope = {}, vars = '') => {
  const keys = Object.keys(scope);
  // eslint-disable-next-line no-new-func
  return new Function(...keys, `${vars}\n${names.map((n) => fnSrcOf(PAGE, n)).join('\n')}\nreturn {${names.join(',')}};`)(...keys.map((k) => scope[k]));
};
/** a tiny DOM: elements by id, each remembering value / hidden / disabled; the Schedule select takes the options the page paints into it */
function dom({ flow = 'plain', verdict = 'deterministic', resume = null, sched = null, sel = 'hand', time = '09:00', path = '', days = ALL_DAYS, mins = 60 } = {}) {
  const els = {};
  const el = (id, o = {}) => (els[id] ??= { id, value: '', hidden: false, disabled: false, ...o });
  const schedEl = el('jf-sched', { value: sel, children: [], appendChild(c) { this.children.push(c); } });
  Object.defineProperty(schedEl, 'innerHTML', { get() { return ''; }, set(v) { if (v === '') schedEl.children = []; } });
  const timeEl = el('jf-sched-time', { value: time });
  const pathEl = el('jf-sched-path', { value: path });
  for (const d of ALL_DAYS) el(`jf-sched-day-${d}`, { checked: days.includes(d) });
  for (const m of [15, 30, 60]) el(`jf-sched-min-${m}`, { checked: m === mins, value: String(m) });
  const field = el('jf-sched-field');
  const scope = {
    document: { getElementById: (id) => el(id), createElement: () => ({ value: '', textContent: '' }) }, cardSchedEl: schedEl, cardSchedTimeEl: timeEl, cardSchedPathEl: pathEl, cardSchedFieldEl: field, flowTypeEl: { value: flow },
    verdictValue: () => verdict, resumeRun: resume, sched,
  };
  return { els, scope, options: () => schedEl.children.map((o) => o.value) };
}
const CHOICES = newCardChoices();
const vars = `var carryFromId = null; var reuseCheckType = "deterministic"; var SCHED_CHOICES = ${JSON.stringify(CHOICES)}; var SCHED_DAYS = ${JSON.stringify(SCHEDULE_WORDS.dayTicks)}; var SCHED_MINUTES = ${JSON.stringify(SCHEDULE_WORDS.minuteChoices)}; var schedPainted = null;`;
const TICKS = ['ticksRead', 'ticksWrite', 'ticksDisable', 'minutesRead', 'minutesWrite', 'minutesDisable'];
const MINS = [15, 30, 60];

test('the SERVED card has the Schedule row with fwd\'s ids and the table\'s words, once each, between Flow type / MCP and Destination, in the card\'s own classes', async (t) => {
  const PAGE = await served(t);
  const once = (id) => assert.equal(PAGE.split(` id="${id}"`).length - 1, 1, `${id} appears exactly once`);
  for (const id of ['jf-sched-field', 'jf-sched', 'jf-sched-clock', 'jf-sched-days', 'jf-sched-minbox', 'jf-sched-time', 'jf-sched-filebox', 'jf-sched-path', 'jf-sched-hint', 'jf-sched-hint-rubric', 'jf-sched-ticket-hint']) once(id);
  const card = PAGE.slice(PAGE.indexOf('id="job-card"'));
  assert.ok(card.indexOf('id="jf-mcp"') < card.indexOf('id="jf-sched"') && card.indexOf('id="jf-sched-field"') < card.indexOf('id="jf-dest"'));
  const W = SCHEDULE_WORDS.card;
  assert.match(PAGE, new RegExp(`<label for="jf-sched">${W.label}</label>`));
  assert.match(PAGE, /<select id="jf-sched" data-testid="jf-sched" aria-label="Schedule">\s*<\/select>/, 'the page types no option: the server\'s list is painted in');
  const served_choices = JSON.parse(PAGE.match(/var SCHED_CHOICES = (\{.*\});/)[1]);
  assert.deepEqual(served_choices, CHOICES, 'the page holds exactly what scheduleChoicesOf returns, per Flow');
  assert.deepEqual(served_choices.plain.rubric.map((c) => c.id).includes('new-ticket'), false);
  assert.deepEqual(served_choices.tickets.deterministic.at(-1).id, 'new-ticket');
  assert.deepEqual(served_choices.plain.deterministic.map((c) => c.id).filter((id) => id.includes('file')), [], 'a Deterministic job is offered no file choice');
  assert.deepEqual(served_choices.plain.rubric.map((c) => c.id).filter((id) => id.includes('file')), ['new-file', 'file-updated']);
  assert.deepEqual(JSON.parse(PAGE.match(/var SCHED_MINUTES = (\[.*\]);/)[1]), SCHEDULE_WORDS.minuteChoices, 'the minute radios come from the table');
  assert.deepEqual(JSON.parse(PAGE.match(/var SCHED_DAYS = (\[.*\]);/)[1]), SCHEDULE_WORDS.dayTicks, 'the day ticks and their words come from the table');
  const hint = (id) => PAGE.match(new RegExp(`<div class="hint" id="${id}"[^>]*hidden>([^<]*)</div>`))[1];
  assert.equal(hint('jf-sched-hint'), W.hint);
  assert.equal(hint('jf-sched-hint-rubric'), W.rubricHint);
  assert.equal(hint('jf-sched-ticket-hint'), W.ticketHint);
  assert.doesNotMatch(PAGE, /__BARELOOP_SCHED_/, 'every token was filled');
  assert.doesNotMatch(PAGE, /__BARELOOP_PAGE_WORDS__/, 'the page words were filled in by the server');
  assert.match(PAGE, /var PW = \{"noReply":"Could not reach the panel\. Check it is still running\."/, 'the server wrote the page\'s own sentences from the table');
  assert.match(PAGE, /<div class="when-sub" id="jf-sched-clock" hidden>\s*<div class="day-ticks" id="jf-sched-days"[^>]*hidden><\/div>\s*<input id="jf-sched-time" type="time" value="09:00"[^>]*aria-label="Time, HH:MM">/);
  assert.match(PAGE, /<div class="when-sub" id="jf-sched-filebox" hidden>\s*<input id="jf-sched-path" type="text"/);
  assert.doesNotMatch(PAGE, /jf-sched-minute|minute past the hour/, 'the hourly minute box is gone');
  const row = PAGE.slice(PAGE.indexOf('id="jf-sched-field"'), PAGE.indexOf('<label for="jf-dest">'));
  assert.doesNotMatch(row, /style=/, 'the card\'s own classes only: .field, select, .when-sub, .hint, .day-ticks');
  assert.doesNotMatch(row, /\bclass="(?!field|when-sub|hint|day-ticks)/);
});

test('scheduleOfCard: by hand is nothing; a new ticket sends only its kind (the card fills the rest); every kind sends its template plus the box it needs', async (t) => {
  const PAGE = await served(t);
  const of = (o) => { const d = dom(o); return build(PAGE, ['cardChoices', 'choiceOf', 'scheduleOfCard', ...TICKS], d.scope, vars).scheduleOfCard(); };
  assert.equal(of({ sel: 'hand' }), null);
  assert.deepEqual(of({ flow: 'tickets', sel: 'new-ticket' }), { kind: 'new-ticket' });
  assert.deepEqual(of({ sel: 'every-minutes' }), { kind: 'every-minutes', minutes: 60 }, 'the default radio is 60');
  assert.deepEqual(of({ sel: 'every-minutes', mins: 15 }), { kind: 'every-minutes', minutes: 15 });
  assert.deepEqual(of({ sel: 'every-minutes', mins: 30 }), { kind: 'every-minutes', minutes: 30 });
  // the ticked days go to the server as page input; the ONE owner (clockTriggerOfTicks) maps them to the stored kind, the page maps nothing
  assert.deepEqual(of({ sel: 'days', time: '06:30' }), { kind: 'ticks', days: ALL_DAYS, hour: 6, minute: 30 });
  assert.deepEqual(of({ sel: 'days', time: '18:00', days: ['mon', 'wed', 'fri'] }), { kind: 'ticks', days: ['mon', 'wed', 'fri'], hour: 18, minute: 0 });
  assert.deepEqual(of({ sel: 'days', time: '18:00', days: [] }).days, [], 'no day ticked goes to the server, which says so');
  const bad = of({ sel: 'days', time: '' });
  assert.deepEqual([bad.kind, Number.isNaN(bad.hour), Number.isNaN(bad.minute)], ['ticks', true, true], 'an empty time goes to the server, which says so');
  assert.deepEqual(of({ sel: 'new-file', verdict: 'rubric', path: ' /in/box ' }), { kind: 'new-file', folder: '/in/box' });
  assert.deepEqual(of({ sel: 'file-updated', verdict: 'rubric', path: '/in/data.csv' }), { kind: 'file-updated', path: '/in/data.csv' });
});

test('currentCard sends no `schedule` key for by hand (so the signed job carries no trigger) and the pick when there is one', async (t) => {
  const PAGE = await served(t);
  const val = (id) => ({ value: id === 'jf-cap-money' ? '2' : '' });
  const mk = (schedule) => build(PAGE, ['pickParts', 'currentCard'], { document: { getElementById: val }, verdictValue: () => 'deterministic', thinkingBox: { checked: false }, flowTypeEl: { value: 'plain' }, mcpEl: { value: '' }, ticketEl: { value: '' }, scheduleOfCard: () => schedule }, vars).currentCard();
  assert.equal('schedule' in mk(null), false);
  assert.deepEqual(mk({ kind: 'daily', hour: 9, minute: 0 }).schedule, { kind: 'daily', hour: 9, minute: 0 });
});

test('paintCardSchedule: the menu is the server\'s list for the Flow ("When a new ticket arrives" only on a Tickets flow, a pick left over falls back to by hand); the time / minute boxes and the hints follow the pick; a rubric job\'s hint says accepted', async (t) => {
  const PAGE = await served(t);
  const paint = (o) => { const d = dom(o); build(PAGE, ['cardChoices', 'choiceOf', 'paintCardSchedule'], d.scope, vars).paintCardSchedule(); return d; };
  const plain = paint({ flow: 'plain', sel: 'new-ticket' });
  assert.deepEqual(plain.options(), CHOICES.plain.deterministic.map((c) => c.id));
  assert.equal(plain.els['jf-sched'].children[0].textContent, 'By hand');
  assert.equal(plain.els['jf-sched'].value, 'hand', 'Tickets MCP -> plain drops the ticket pick');
  assert.equal(plain.els['jf-sched-hint'].hidden, true, 'by hand: no hint');
  const tickets = paint({ flow: 'tickets', sel: 'new-ticket' });
  assert.equal(tickets.options().at(-1), 'new-ticket');
  assert.equal(tickets.els['jf-sched'].value, 'new-ticket');
  assert.equal(tickets.els['jf-sched-ticket-hint'].hidden, false);
  assert.equal(tickets.els['jf-sched-hint'].hidden, false);
  assert.equal(tickets.els['jf-sched-clock'].hidden, true, 'no time box for a ticket');
  const days = paint({ flow: 'plain', sel: 'days' });
  assert.deepEqual([days.els['jf-sched-clock'].hidden, days.els['jf-sched-days'].hidden, days.els['jf-sched-filebox'].hidden], [false, false, true], 'the day ticks and the time');
  assert.equal(days.els['jf-sched-ticket-hint'].hidden, true);
  const em = paint({ flow: 'plain', sel: 'every-minutes' });
  assert.deepEqual([em.els['jf-sched-clock'].hidden, em.els['jf-sched-minbox'].hidden], [true, false], 'the 15 / 30 / 60 radios, no time');
  assert.equal(days.els['jf-sched-minbox'].hidden, true);
  // the file choices follow the Check type: a Rubric job on Plain gets them, Deterministic (or an MCP flow) does not, and a pick left over falls back to by hand
  const files = paint({ flow: 'plain', sel: 'new-file', verdict: 'rubric' });
  assert.deepEqual(files.options().slice(-2), ['new-file', 'file-updated']);
  assert.equal(files.els['jf-sched'].value, 'new-file');
  assert.deepEqual([files.els['jf-sched-clock'].hidden, files.els['jf-sched-filebox'].hidden, files.els['jf-sched-path'].placeholder], [true, false, '/full/path/to/folder']);
  assert.equal(paint({ flow: 'plain', sel: 'file-updated', verdict: 'rubric' }).els['jf-sched-path'].placeholder, '/full/path/to/file');
  const back = paint({ flow: 'plain', sel: 'new-file', verdict: 'deterministic' });
  assert.equal(back.els['jf-sched'].value, 'hand', 'Rubric -> Deterministic drops the file pick');
  assert.equal(back.options().some((id) => id.includes('file')), false);
  assert.equal(paint({ flow: 'mcp', sel: 'new-file', verdict: 'rubric' }).options().some((id) => id.includes('file')), false, 'no file choice on an MCP flow');
  const rubric = paint({ flow: 'plain', sel: 'days', verdict: 'rubric' });
  assert.equal(rubric.els['jf-sched-hint'].hidden, true);
  assert.equal(rubric.els['jf-sched-hint-rubric'].hidden, false, 'a rubric job waits for the Accept, and says so');
  assert.equal(paint({ flow: 'plain', sel: 'days' }).els['jf-sched-hint-rubric'].hidden, true);
});

test('the row is hidden on a resume card and on the two-click schedule card (which has its own When field)', async (t) => {
  const PAGE = await served(t);
  const hidden = (o) => { const d = dom(o); build(PAGE, ['cardChoices', 'choiceOf', 'paintCardSchedule'], d.scope, vars).paintCardSchedule(); return d.els['jf-sched-field'].hidden; };
  assert.equal(hidden({}), false);
  assert.equal(hidden({ resume: { runid: 'r' } }), true);
  assert.equal(hidden({ sched: { job: 'j' } }), true);
});

test('setCardSchedule fills the row from a card (a re-attached session) and a missing schedule is by hand; an old kind opens on its ticks', async (t) => {
  const PAGE = await served(t);
  const set = (sc, o = {}) => { const d = dom({ sel: 'hand', time: '01:01', ...o }); const fns = build(PAGE, ['cardChoices', 'choiceOf', 'choiceOfTrigger', 'paintCardSchedule', 'setCardSchedule', ...TICKS], d.scope, vars); fns.setCardSchedule(sc); return d; };
  const ticked = (d) => ALL_DAYS.filter((x) => d.els[`jf-sched-day-${x}`].checked);
  assert.equal(set(undefined).els['jf-sched'].value, 'hand');
  assert.equal(set({ kind: 'file-updated', path: '/x' }).els['jf-sched'].value, 'hand', 'a kind the card does not offer (a Deterministic card) reads as by hand');
  const f = set({ kind: 'file-updated', path: '/x/y.csv' }, { verdict: 'rubric' });
  assert.deepEqual([f.els['jf-sched'].value, f.els['jf-sched-path'].value], ['file-updated', '/x/y.csv']);
  // the server sends the days an old kind ticks (withTicks); the page maps nothing
  const d = set({ kind: 'daily', hour: 7, minute: 5, days: ALL_DAYS });
  assert.equal(d.els['jf-sched'].value, 'days');
  assert.equal(d.els['jf-sched-time'].value, '07:05');
  assert.deepEqual(ticked(d), ALL_DAYS);
  const w = set({ kind: 'weekdays', hour: 7, minute: 5, days: ['mon', 'tue', 'wed', 'thu', 'fri'] });
  assert.deepEqual([w.els['jf-sched'].value, ticked(w)], ['days', ['mon', 'tue', 'wed', 'thu', 'fri']]);
  const one = set({ kind: 'weekly', day: 'wed', hour: 7, minute: 5, days: ['wed'] });
  assert.deepEqual([one.els['jf-sched'].value, ticked(one)], ['days', ['wed']]);
  const some = set({ kind: 'days', days: ['sat', 'sun'], hour: 7, minute: 5 });
  assert.deepEqual([some.els['jf-sched'].value, ticked(some)], ['days', ['sat', 'sun']]);
  const m30 = set({ kind: 'every-minutes', minutes: 30 });
  assert.deepEqual([m30.els['jf-sched'].value, MINS.filter((m) => m30.els[`jf-sched-min-${m}`].checked)], ['every-minutes', [30]]);
  assert.equal(set({ kind: 'new-ticket' }, { flow: 'tickets' }).els['jf-sched'].value, 'new-ticket');
});

test('syncCardLock freezes the Schedule row while a drafting session is live (it was started from these values) and leaves it open otherwise, a Reuse included', async (t) => {
  const PAGE = await served(t);
  const els = {};
  for (const id of ['jf-name', 'jf-job', 'jf-inputs', 'jf-dest', 'jf-cap-money', 'jf-cap-time', 'jf-model', 'job-card']) els[id] = { id, classList: { toggle() {} } };
  const mkSel = () => ({ classList: { toggle(c, on) { this.on = on; } } });
  const flowTypeEl = mkSel(); const mcpEl = mkSel(); const ticketEl = mkSel(); const cardSchedEl = mkSel(); const cardSchedTimeEl = mkSel(); const cardSchedPathEl = mkSel();
  for (const d of ALL_DAYS) els[`jf-sched-day-${d}`] = mkSel();
  for (const m of MINS) els[`jf-sched-min-${m}`] = mkSel();
  const doc = { getElementById: (id) => els[id], querySelectorAll: () => ({ forEach() {} }) };
  const run = (vars) => build(PAGE, ['syncCardLock', 'ticksDisable', 'minutesDisable'], { document: doc, flowTypeEl, mcpEl, ticketEl, cardSchedEl, cardSchedTimeEl, cardSchedPathEl, paintFlowType() {}, syncThinking() {} },
    `var LOCKED_IDS = ["jf-name", "jf-job"]; var OPEN_IDS = ["jf-inputs"]; var CAP_IDS = []; var sched = null; var SCHED_DAYS = ${JSON.stringify(SCHEDULE_WORDS.dayTicks)}; var SCHED_MINUTES = ${JSON.stringify(SCHEDULE_WORDS.minuteChoices)}; ${vars}`).syncCardLock;
  run('var sessionLive = false, reuseOn = false, resumeRun = null;')();
  const frozen = () => [cardSchedEl.disabled, cardSchedTimeEl.disabled, cardSchedPathEl.disabled, ...ALL_DAYS.map((d) => els[`jf-sched-day-${d}`].disabled), ...MINS.map((m) => els[`jf-sched-min-${m}`].disabled)];
  assert.deepEqual(frozen(), Array(13).fill(false));
  run('var sessionLive = true, reuseOn = false, resumeRun = null;')();
  assert.deepEqual(frozen(), Array(13).fill(true), 'a live session: the select, the time, the path and every day tick are frozen');
  run('var sessionLive = false, reuseOn = true, resumeRun = null;')();
  assert.deepEqual(frozen(), Array(13).fill(false), 'a Reuse is a fresh start: the person may schedule it');
});

test('the page file on disk holds NO schedule word for the card\'s row: tokens only, filled by the server from the schedule words table (a reword is one edit in src/refusalwords.js)', async () => {
  const { readFileSync } = await import('node:fs');
  const raw = readFileSync(new URL('../src/panel/index.html', import.meta.url), 'utf8');
  const row = raw.slice(raw.indexOf('id="jf-sched-field"'), raw.indexOf('<label for="jf-dest">'));
  assert.doesNotMatch(row, /Schedule<|By hand|When a new ticket|Every day|off until the first green|older tickets never run|minute past|Time, HH:MM/);
  assert.equal([...row.matchAll(/__BARELOOP_SCHED_[A-Z_]+__/g)].length, 5, 'label, time label, three hints');
  const { scheduleCardFill } = await import('../src/refusalwords.js');
  assert.deepEqual(Object.keys(scheduleCardFill(CHOICES)).sort(), [...new Set(raw.match(/__BARELOOP_SCHED_[A-Z_]+__/g))].sort(), 'every token the page holds is one the server fills, and no more');
});

test('fillCard fills the Schedule row from the card it is handed (a re-attached session, a Reuse prefill), and a card with none sets by hand', async (t) => {
  const PAGE = await served(t);
  const calls = [];
  const els = {};
  const scope = {
    document: { getElementById: (id) => (els[id] ??= { value: '' }) }, setVal() {}, setFlow() {}, setThinkingTick() {}, fitCardBoxes() {}, setCardSchedule: (sc) => calls.push(sc),
  };
  const { fillCard } = build(PAGE, ['fillCard'], scope, vars);
  fillCard({ schedule: { kind: 'daily', hour: 6, minute: 5 }, flowType: 'plain' });
  fillCard({ flowType: 'plain' });
  assert.deepEqual(calls, [{ kind: 'daily', hour: 6, minute: 5 }, undefined]);
});
