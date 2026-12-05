// R10 = fwdloop M10 amendment 16 (ported, ruled 2026-11-09): the check-pick. ONE suggestion call per rubric job, code keeps or drops each suggestion, CODE asks (a proposal or
// "I can't check this"), the plan carries exactly the checks the person picked and the drafter writes none. Real bareguard 0.31 (the vocabulary, the rubric); the model is a script
// that can only DELIVER a tool call. No network.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keepOrDrop, scopedRules, rowsFromAnswer, SUGGEST_SCHEMA, SUGGEST_TOOL, plainWords } from '../src/checkpick.js';
import { CheckBlock, REASON } from '../src/checkblock.js';
import { questionsOfBlock } from '../src/blockasks.js';
import { ROW_EDIT_TOOL } from '../src/rowedit.js';
import { runCheckSuggest } from '../src/checksuggest.js';
import { authorClose, GREEN_QUESTIONS, MAX_QUESTIONS } from '../src/authorflow.js';
import { authorCloseForJob as forJob } from '../src/authorjob.js';
import { RUBRIC_LANG } from '../src/authoring.js';
import { proveRubricInputs } from '../src/source.js';
import { buildSeedListing } from '../src/authorscout.js';
import { cardOfClose } from '../src/rubricstep.js';

const HERE = dirname(fileURLToPath(import.meta.url));
/** @type {string[]} */
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = (p = 'r10-pick-') => { const d = mkdtempSync(join(tmpdir(), p)); made.push(d); return d; };
const changelogCopy = () => { const f = join(tmp(), 'CHANGELOG.md'); copyFileSync(join(HERE, '..', 'CHANGELOG.md'), f); return f; };

// ---- keep-or-drop: each drop is a test that fails first (the module is new) ----------------------------------------------------------------
test('keepOrDrop keeps a check whose rule, fields, number and words are the guardrail\'s own', () => {
  assert.deepEqual(keepOrDrop('under 80 words', { rule: 'maxWords', value: 79 }), { kept: true, check: { rule: 'maxWords', value: 79 } });
  assert.deepEqual(keepOrDrop('exactly 3 bullets', { rule: 'listItems', value: 3 }), { kept: true, check: { rule: 'listItems', value: 3 } });
  assert.deepEqual(keepOrDrop('must say nonstop', { rule: 'mustCarry', phrases: ['nonstop'] }), { kept: true, check: { rule: 'mustCarry', phrases: ['nonstop'] } });
});
test('keepOrDrop drops: a number the guardrail never named (80 for "under 80", its own edge), a rule off bareguard\'s list, a field the rule does not take, a made-up word, none', () => {
  assert.equal(keepOrDrop('under 80 words', { rule: 'maxWords', value: 80 }).kept, false);
  assert.equal(keepOrDrop('under 80 words', { rule: 'maxWords', value: 90 }).kept, false);
  assert.match(/** @type {any} */ (keepOrDrop('under 80 words', { rule: 'regexMatch', value: 80 })).why, /not on bareguard's list/);
  assert.match(/** @type {any} */ (keepOrDrop('under 80 words', { rule: 'maxWords', value: 80, names: ['x'] })).why, /does not take names/);
  assert.match(/** @type {any} */ (keepOrDrop('has an intro and a summary', { rule: 'sections', names: ['Intro', 'Conclusion'] })).why, /not in the guardrail's words/);
  assert.match(/** @type {any} */ (keepOrDrop('must say nonstop', { rule: 'mustCarry', phrases: ['nonstop flight'] })).why, /not in the guardrail's words/);
  assert.equal(/** @type {any} */ (keepOrDrop('anything', { rule: 'none' })).why, 'none');
  assert.equal(keepOrDrop('anything', null).kept, false);
  assert.match(/** @type {any} */ (keepOrDrop('3 sections: a, b', { rule: 'sections', names: ['a', 'b'] })).why, /says 3 sections/);
});
test('keepOrDrop drops a rule that IS on bareguard\'s list but is not offered here', () => {
  const r = /** @type {any} */ (keepOrDrop('at least 5', { rule: 'min', value: 5 }));
  assert.equal(r.kept, false);
  assert.match(r.why, /is on bareguard's list but is not offered here/);
});
test('the answer form is one anyOf variant per offered rule plus none, each with exactly that rule\'s own fields', () => {
  const v = SUGGEST_SCHEMA.properties.checks.items.anyOf.map((/** @type {any} */ x) => x.properties.rule.const);
  assert.deepEqual(v, ['nonEmpty', 'maxWords', 'minWords', 'maxLines', 'listItems', 'maxListItems', 'minListItems', 'sections', 'sectionOrder', 'sectionWords', 'mustCarry', 'blockLines', 'none']);
  const mw = SUGGEST_SCHEMA.properties.checks.items.anyOf.find((/** @type {any} */ x) => x.properties.rule.const === 'maxWords');
  assert.deepEqual(Object.keys(mw.properties).sort(), ['guardrail', 'line', 'rule', 'value']);
  assert.equal(mw.additionalProperties, false);
});

// ---- scope ------------------------------------------------------------------------------------------------------------------------------------
test('scopedRules: every ~ rule of a local-file job; a page job only for a rule that names a word number; a look-tied or look-dropped rule is left to it; a repeat is one', () => {
  const lines = [{ n: 1, text: 'a', rule: 'under 80 words; use plain words; under 80 words', rules: ['under 80 words', 'use plain words', 'under 80 words'] }, { n: 2, text: 'b', rule: 'nonstop', rules: ['nonstop'] }];
  assert.deepEqual(scopedRules(lines, { inputs: [{ value: '/x/CHANGELOG.md' }] }).map((r) => `${r.line}.${r.rule}`), ['1.1', '1.2', '2.1']);
  assert.deepEqual(scopedRules(lines, { inputs: [{ value: 'https://example.com/p' }] }).map((r) => `${r.line}.${r.rule}`), ['1.1'], 'a page job: only the rule with a word number');
  assert.deepEqual(scopedRules(lines, { inputs: [], look: { facts: [{ line: 1, forRule: 2 }], dropped: [{ line: 2, rule: 1 }] } }).map((r) => `${r.line}.${r.rule}`), ['1.1']);
});

// ---- the asks: fwd's exact words; a proposal is not counted, a can't-check is ---------------------------------------------------------------
test('the asks (questionsOfBlock): fwd\'s words for a proposal, not counted; a rule with no check ("be nice") is NOT asked (option A, hamr 2026-11-15) and reads Not checked with code\'s reason', () => {
  const b = new CheckBlock({ texts: { Changelog: 'x' }, labels: ['Changelog'] });
  b.fromJob([{ n: 1, text: 'Summarise', rules: ['under 80 words', 'be nice'] }]);
  b.addLook([]);
  b.applyDelta({ label: 'pre', pre: true, edits: [{ op: 'pick', line: 1, rules: [1], check: { rule: 'maxWords', value: 79 } }] });
  b.reconcile();
  const asks = questionsOfBlock(b);
  assert.equal(asks.length, 1);
  const [a] = asks;
  assert.equal(a.question, 'Line 1, guardrail "under 80 words": I propose at most 79 words.');
  assert.deepEqual([a.counted, a.ask, a.source], [false, 'check', 'look']);
  assert.equal(b.rows.find((r) => r.kind === 'rule' && r.rule === 2)?.reason, REASON.noRule);
  assert.equal(rowsFromAnswer([{ line: 1, rule: 1, text: 'x' }], { checks: [] })[0].why, 'no entry');
});

// ---- settle + apply -----------------------------------------------------------------------------------------------------------------------------
const RULES = [{ line: 1, rule: 1, text: 'under 80 words' }, { line: 1, rule: 2, text: 'be nice' }, { line: 1, rule: 3, text: 'no jargon' }];
const LINES_AFTER = [{ n: 1, text: 'Summarise', rule: 'x', rules: ['at most 80 words', 'be very nice', 'no jargon'] }];
const draftWith = (parts, refused = []) => ({ stages: [{ name: 'line-1', kind: 'rubric-step', fromLine: [1], params: { step: 1, parts } }], refused });
test('picks on the block: the pick is the line\'s only shape check, carries the guardrail and its added ~ rule; the others are Not checked with the reason; nothing the drafter could write is left to drop', () => {
  const b = new CheckBlock({ texts: { Changelog: 'x' }, labels: ['Changelog'], asks: false });
  b.fromJob([{ n: 1, text: 'Summarise', rules: ['at most 80 words', 'be very nice', 'no jargon'] }]);
  b.addLook([]);
  b.carry({ picks: [{ line: 1, rule: 1, check: { rule: 'maxWords', value: 80 } }, { line: 1, rule: 2, check: null, own: true }], left: [{ line: 1, rule: 3 }] });
  const c = b.reconcile();
  const parts = c.stages.flatMap((st) => st.params.parts);
  assert.deepEqual(parts.map((p) => p.check), ['maxWords', 'cited']);
  assert.deepEqual(parts[0], { text: 'at most 80 words', class: 'countable', check: 'maxWords', value: 80, rules: [1] });
  const refused = b.rows.filter((r) => r.kind === 'rule' && r.state !== 'built').map((r) => [r.rule, r.reason.slice(0, 21)]);
  assert.deepEqual(refused, [[2, 'Your own words are on'], [3, 'You chose to leave it']]);
  const row = cardOfClose({ closeDecl: { genre: 'text', lang: 'text', stages: c.stages, list: b.signedRows(), refused: b.rows.filter((r) => r.kind === 'rule' && r.state !== 'built').map((r) => ({ line: r.line, rule: r.rule, reason: String(r.reason) })) }, jobLines: [{ n: 1, text: 'Summarise', rule: 'x', rules: ['under 80 words', 'be nice', 'no jargon', 'at most 80 words', 'be very nice'] }] });
  assert.ok(row.checkItems.some((x) => x.text === 'the text is at most 80 words'));
  assert.ok(row.notChecked.some((n) => /^line 1: "no jargon" — You chose to leave it Not checked/.test(n)));
});
test('no pick: every counting rule stays unbuilt and none is checked (nothing to ask in the CLI: Not checked in plain words)', () => {
  const b = new CheckBlock({ texts: { Changelog: 'x' }, labels: ['Changelog'], asks: false });
  b.fromJob([{ n: 1, text: 'Summarise', rules: ['under 80 words', 'be nice', 'no jargon'] }]);
  b.addLook([]);
  b.reconcile();
  assert.deepEqual(b.rows.filter((r) => r.kind === 'rule').map((r) => r.state), ['not-checked', 'not-checked', 'not-checked']);
  assert.ok(b.rows.filter((r) => r.kind === 'rule').every((r) => typeof r.reason === 'string' && r.reason.length > 10));
});

// ---- the call over the structured ladder ----------------------------------------------------------------------------------------------------
const scripted = (args, calls = []) => async (_m, tools) => {
  calls.push(tools.map((t) => t.name));
  if (args !== null) await tools.find((t) => t.name === SUGGEST_TOOL).execute(args);
  return { text: '', error: null, msgs: [], metrics: { costUsd: 0.0007, unpricedRounds: 0 } };
};
test('runCheckSuggest: one forced typed tool call, its cost booked and reported through onCall; an unusable answer (twice) reads "I can\'t check this" for every non-count rule, never a guess', async () => {
  const seen = []; const booked = [];
  const ok = await runCheckSuggest({ jobLines: [{ n: 1, text: 'Summarise' }], scoped: RULES.slice(0, 1), generate: scripted({ checks: [{ line: 1, guardrail: 1, rule: 'maxWords', value: 79 }] }, seen), onCall: (c) => booked.push(c) });
  assert.equal(ok.state, 'ok');
  assert.deepEqual(seen, [[SUGGEST_TOOL]]);
  assert.deepEqual(ok.rows[0].check, { rule: 'maxWords', value: 79 });
  assert.deepEqual(booked.map((c) => [c.label, c.costUsd]), [['check-suggest', 0.0007]]);
  const bad = await runCheckSuggest({ jobLines: [{ n: 1, text: 'Summarise' }], scoped: RULES.slice(0, 2), generate: scripted(null) });
  assert.equal(bad.state, 'absent');
  assert.equal(bad.calls.length, 2, 'one retry, both booked');
  assert.deepEqual(bad.rows.map((r) => r.check), [{ rule: 'maxWords', value: 79 }, null], 'a count rule gets code\'s own proposal (R10 D3); "be nice" reads "I can\'t check this"');
});

// ---- the whole drafting loop: the plan carries only what was picked ----------------------------------------------------------------------------
test('authorClose with picks: exactly the picked check reaches the plan (a drafter\'s own 79 for "under 80" or made-up section is inexpressible: the AI sends edits); the drafter\'s message does not restate the picks', async () => {
  const file = changelogCopy();
  const proved = await proveRubricInputs({ inputs: [{ n: 1, label: 'Changelog', value: file }], into: join(tmp(), 'seed') });
  assert.equal(proved.ok, true);
  if (!proved.ok) return;
  const prep = proved.prep;
  const line = { n: 1, text: 'Summarise the latest release', rule: 'at most 80 words; be nice; no jargon', rules: ['at most 80 words', 'be nice', 'no jargon'] };
  /** @type {string[]} */ const prompts = [];
  const generate = async (m, tools) => {
    prompts.push(m[0].content);
    await tools.find((t) => t.name === ROW_EDIT_TOOL).execute({ edits: [{ op: 'pick', line: 1, rules: [1], check: { rule: 'maxWords', value: 79 } }] });
    return { text: '', error: null, msgs: [], metrics: { costUsd: 0.01, unpricedRounds: 0 } };
  };
  const listing = await buildSeedListing({ workdir: prep.tree, seedRef: prep.manifest.seed, sourcePaths: undefined, testPaths: undefined });
  const block = new CheckBlock({ texts: { Changelog: 'x' }, labels: ['Changelog'], asks: false });
  block.fromJob([line]);
  block.addLook([]);
  block.carry({ picks: [{ line: 1, rule: 1, check: { rule: 'maxWords', value: 80 } }], left: [{ line: 1, rule: 2 }, { line: 1, rule: 3 }] });
  block.reconcile();
  const r = await authorClose({
    workdir: prep.tree, seedRef: prep.manifest.seed, lang: RUBRIC_LANG, verdictType: 'soft-green',
    answers: { 1: '1. Summarise the latest release' }, questions: { 1: GREEN_QUESTIONS[1] },
    scout: { state: 'PRESENT', facts: { rubricFiles: true, inputs: [{ n: 1, label: 'Changelog' }] }, calls: [], raws: [] },
    listing, generate, writeScope: ['output/'], jobLines: [line], inputs: [{ n: 1, label: 'Changelog', value: file }], block,
  });
  assert.equal(r.ok, true, JSON.stringify(r.reds));
  const parts = r.declaration.stages[1].params.parts;
  assert.deepEqual(parts.filter((p) => p.check !== 'cited').map((p) => [p.check, p.value]), [['maxWords', 80]], 'only the pick; a drafter pick edit of 79 on a settled rule is refused ("already on the list" would be the proposal of an asked rule)');
  assert.deepEqual(parts[0].rules, [1]);
  assert.deepEqual(r.declaration.refused.map((x) => x.rule).sort(), [2, 3]);
  assert.doesNotMatch(prompts[0].split('INPUT "Changelog"')[0], /SETTLED BY CODE|THE LIST OF CHECKS/, 'no injected text restates what code settled');
});

// ---- the job door: asks before any draft, the cap counts only "I can't check this" ------------------------------------------------------------------
async function doorWorld(lines, { answer, suggest, look = { facts: [], prose: [], notFound: [] } } = {}) {
  const file = changelogCopy();
  const proved = await proveRubricInputs({ inputs: [{ n: 1, label: 'Changelog', value: file }], into: join(tmp(), 'seed') });
  assert.equal(proved.ok, true);
  if (!proved.ok) throw new Error('unreachable');
  /** @type {string[]} */ const order = [];
  /** @type {any[]} */ const asked = [];
  /** @type {any} */ let seen = null;
  const survey = { state: 'PRESENT', reason: null, cause: null, budgetStop: null, calls: [], raws: [], facts: { rubricFiles: true, inputs: [{ n: 1, label: 'Changelog' }], look } };
  const r = await forJob({
    answers: { 1: '1. x' }, verdictType: 'soft-green', repoPath: proved.prep.tree, lang: RUBRIC_LANG, jobLines: JSON.parse(JSON.stringify(lines)), inputs: [{ n: 1, label: 'Changelog', value: file }], writeScope: ['output/'],
    provider: { fake: true }, ceilingUsd: 1, onPhase: (p) => order.push(p),
    lookFn: async () => survey,
    pickGenerate: scripted(suggest),
    answerQuestions: async (o) => {
      asked.push(o.questions);
      const jl = JSON.parse(JSON.stringify(lines)); const picks = []; const left = [];
      for (const q of o.questions) {
        const a = answer(q);
        if (a === 'drop it') { left.push({ line: q.line, rule: q.rule }); continue; }
        const text = a === 'agree' && q.ask === 'check' ? plainWords(q.check) : a;
        picks.push({ line: q.line, rule: q.rule, check: a === 'agree' && q.ask === 'check' ? q.check : null, added: text, ...(a === 'agree' && q.ask === 'check' ? {} : { own: true }) });
        // one rule in, one rule out: the answer REPLACES the asked rule (the seam's job text is rebuilt from the check list afterwards)
        jl[0].rules[q.rule - 1] = text; jl[0].rule = jl[0].rules.join('; ');
      }
      const choices = o.questions.map((q) => { const a = answer(q); return a === 'drop it' ? { key: q.key, choice: 'drop', text: a } : (a === 'agree' && q.ask === 'check' ? { key: q.key, choice: 'agree', text: '' } : { key: q.key, choice: 'rule', text: a }); });
      return { jobLines: jl, answers: { 1: 'ans' }, left, picks, choices };
    },
    generate: async () => { throw new Error('no model call'); },
    authorFn: async (o) => { order.push('authorFn'); seen = o; return { ok: false, stop: 'max-revisions', declaration: null, iterations: [], raws: [], cost: { costUsd: 0, knownUsd: 0, spendComplete: true, calls: [], unpricedRounds: 0 }, reds: [] }; },
  });
  return { r, order, asked, get seen() { return seen; }, survey };
}
const L2 = [{ n: 1, text: 'Summarise', rule: 'under 80 words; be nice', rules: ['under 80 words', 'be nice'] }];
test('the door: a proposal is asked before any draft and a rule with no check is not (option A); agree becomes the ~ rule; the drafter gets the picks; the suggestion call\'s cost joins the survey\'s', async () => {
  const w = await doorWorld(L2, { suggest: { checks: [{ line: 1, guardrail: 1, rule: 'maxWords', value: 79 }, { line: 1, guardrail: 2, rule: 'none' }] }, answer: () => 'agree' });
  assert.deepEqual(w.order.filter((x) => ['check-suggest', 'check-ask', 'authorFn'].includes(x)), ['check-suggest', 'check-ask', 'authorFn']);
  assert.deepEqual(w.asked[0].map((q) => [q.ask, q.line, q.rule]), [['check', 1, 1]]);
  const ruleRows = w.seen.block.rows.filter((r) => r.kind === 'rule');
  assert.deepEqual(ruleRows.map((r) => [r.rule, r.pick?.rule ?? null, r.text]), [[1, 'maxWords', 'at most 79 words'], [2, null, 'be nice']]);
  assert.equal(ruleRows[1].reason, 'No rule can check this, so you judge it at Accept.');
  assert.deepEqual(w.seen.jobLines[0].rules, ['at most 79 words', 'be nice']);
  assert.deepEqual(w.survey.calls.map((c) => c.label), ['check-suggest'], 'the call\'s spend joins the survey\'s, so the one ceiling holds it');
});
/** a kept look fact with a time reading the rule's words do not hold: a real ask, counted (the look's asks are the only counted ones since option A, 2026-11-15) */
const readingOf = (k) => ({ line: 1, name: `Departure ${k}`, shape: 'time', source: 'Changelog', words: ['Unreleased'], forRule: k, reading: { op: 'between', lo: '06:00', hi: '21:00' } });
test('the cap: proposals never count and a rule with no check is not asked at all; four reading asks over MAX_QUESTIONS stop at $0 with the list and ask nothing', async () => {
  const many = [{ n: 1, text: 'Do', rule: 'a; b; c; d', rules: ['a', 'b', 'c', 'd'] }];
  const nothing = await doorWorld(many, { suggest: { checks: [] }, answer: () => 'agree' });
  assert.equal(nothing.asked.length, 0, 'four rules with no check: nothing is asked, nothing counts, no stop');
  assert.equal(nothing.r.stop, 'max-revisions', 'the draft goes on (the fixture\'s drafter fails it)');
  const four = await doorWorld(many, { suggest: { checks: [] }, answer: () => 'agree', look: { facts: [1, 2, 3, 4].map(readingOf), prose: [], notFound: [] } });
  assert.equal(four.r.stop, 'look-asks-too-many');
  assert.equal(four.asked.length, 0);
  assert.match(four.r.reds[0].detail, /Your job has 4 rules I can't check or had to guess\./);
  assert.match(four.r.reds[0].detail, /line 1 "a" → Departure 1 between 06:00 and 21:00/);
  const three = [{ n: 1, text: 'Do', rule: 'a; b; c', rules: ['a', 'b', 'c'] }];
  const exactly = await doorWorld(three, { suggest: { checks: [] }, answer: () => 'agree', look: { facts: [1, 2, 3].map(readingOf), prose: [], notFound: [] } });
  assert.equal(exactly.asked[0].length, 3, 'exactly MAX_QUESTIONS counted asks are asked, not refused');
  const proposals = [{ n: 1, text: 'Do', rule: 'under 2 words; under 3 words; under 4 words; under 5 words', rules: ['under 2 words', 'under 3 words', 'under 4 words', 'under 5 words'] }];
  const ok = await doorWorld(proposals, { suggest: { checks: [1, 2, 3, 4].map((n) => ({ line: 1, guardrail: n, rule: 'maxWords', value: n })) }, answer: () => 'agree' });
  assert.equal(ok.asked[0].length, 4, 'four proposals are asked, none counts');
  assert.ok(ok.asked[0].length > MAX_QUESTIONS);
  assert.equal(ok.order.includes('authorFn'), true);
});
test('no pickGenerate: nothing is suggested or asked (a test seam) and the draft gets no picks', async () => {
  const file = changelogCopy();
  const proved = await proveRubricInputs({ inputs: [{ n: 1, label: 'Changelog', value: file }], into: join(tmp(), 'seed') });
  if (!proved.ok) throw new Error('x');
  let seen = null;
  await forJob({ answers: { 1: '1. x' }, verdictType: 'soft-green', repoPath: proved.prep.tree, lang: RUBRIC_LANG, jobLines: JSON.parse(JSON.stringify(L2)), inputs: [{ n: 1, label: 'Changelog', value: file }], writeScope: ['output/'], provider: { fake: true }, ceilingUsd: 1,
    lookFn: async () => ({ state: 'PRESENT', calls: [], raws: [], facts: { rubricFiles: true, inputs: [], look: { facts: [{ line: 1, forRule: 1, name: 'a', shape: 'phrase', source: 'Changelog', words: ['Unreleased'] }, { line: 1, forRule: 2, name: 'b', shape: 'phrase', source: 'Changelog', words: ['Unreleased'] }], prose: [], notFound: [] } } }),
    answerQuestions: async () => { throw new Error('asked'); }, generate: async () => { throw new Error('no'); },
    authorFn: async (o) => { seen = o; return { ok: false, stop: 'x', reds: [], cost: null, iterations: [], raws: [] }; } });
  assert.ok(seen.block, 'the draft gets the block');
  assert.equal(seen.block.rows.some((r) => r.pick), false, 'and no picks');
});

test('the plan card: a pick is one `[you]` check row under its line (planFromConfirm), in the one table\'s plain words', async () => {
  const { planFromConfirm } = await import('../src/panel/jobplan.js');
  const plan = planFromConfirm([{ n: 1, text: 'Summarise', rule: 'under 80 words', rules: ['under 80 words'] }], { checkItems: [], picked: [{ line: 1, text: 'at most 80 words' }] });
  assert.deepEqual(plan.lines[0].picked, ['at most 80 words']);
  assert.equal(planFromConfirm([{ n: 1, text: 'x', rule: '', rules: [] }], { checkItems: [] }).lines[0].picked, undefined);
});

// ---- hamr 2026-12-05 (option A): a words rule the AI read the other way is asked in words, and it counts toward the 3 asks --------------------------------------
test('rowsFromAnswer: a wrong-way AI words pick keeps code\'s reading as the check and the AI\'s as aiOther; an agreeing pick, a non-words pick and a rule code cannot read have none', () => {
  const rs = [{ line: 1, rule: 1, text: '500 words minimum' }, { line: 1, rule: 2, text: 'under 100 words' }, { line: 1, rule: 3, text: 'at least 50 words' }, { line: 1, rule: 4, text: 'exactly 3 bullets' }, { line: 1, rule: 5, text: 'between 100 and 200 words' }];
  const rows = rowsFromAnswer(rs, { checks: [
    { line: 1, guardrail: 1, rule: 'maxWords', value: 500 }, { line: 1, guardrail: 2, rule: 'minWords', value: 100 }, { line: 1, guardrail: 3, rule: 'minWords', value: 50 },
    { line: 1, guardrail: 4, rule: 'maxWords', value: 3 }, { line: 1, guardrail: 5, rule: 'minWords', value: 100 }] });
  assert.deepEqual(rows[0].check, { rule: 'minWords', value: 500 });
  assert.deepEqual(rows[0].aiOther, { rule: 'maxWords', value: 500 });
  assert.deepEqual(rows[1].check, { rule: 'maxWords', value: 99 });
  assert.deepEqual(rows[1].aiOther, { rule: 'minWords', value: 100 });
  assert.equal(rows[2].aiOther, undefined, 'the AI agreed');
  assert.equal(rows[3].aiOther, undefined, 'not a words rule');
  assert.equal(rows[4].aiOther, undefined, 'code reads no single bound here');
});
/** a block with one `~` rule and the pick edit rowsFromAnswer would send for it */
function disagreeBlock(text, ai) {
  const row = rowsFromAnswer([{ line: 1, rule: 1, text }], { checks: [{ line: 1, guardrail: 1, ...ai }] })[0];
  const b = new CheckBlock({ texts: { Changelog: 'x' }, labels: ['Changelog'] });
  b.fromJob([{ n: 1, text: 'Summarise', rule: text, rules: [text] }]);
  b.addLook([]);
  b.applyDelta({ label: 'pre', pre: true, edits: [{ op: 'pick', line: 1, rules: [1], check: row.check, ...(row.aiOther ? { aiOther: row.aiOther } : {}) }] });
  b.reconcile();
  return b;
}
test('the block: a disagreeing words pick is one counted ask that says both readings; an agreeing pick keeps today\'s words and is not counted', () => {
  const [a, ...rest] = questionsOfBlock(disagreeBlock('500 words minimum', { rule: 'maxWords', value: 500 }));
  assert.equal(rest.length, 0);
  assert.deepEqual([a.ask, a.counted, a.check], ['check', true, { rule: 'minWords', value: 500 }]);
  assert.equal(a.question, 'Line 1, rule "500 words minimum": I read this as at least 500 words; the AI read it as at most 500 words.');
  const [g] = questionsOfBlock(disagreeBlock('500 words minimum', { rule: 'minWords', value: 500 }));
  assert.deepEqual([g.counted, g.question], [false, 'Line 1, guardrail "500 words minimum": I propose at least 500 words.']);
});
test('Agree on a disagreeing ask: the job line\'s rule becomes code\'s plain words (one in, one out); Drop it leaves the words; a Revise carry holds no aiOther', () => {
  const b = disagreeBlock('500 words minimum', { rule: 'maxWords', value: 500 });
  const [q] = questionsOfBlock(b);
  assert.deepEqual(b.applyAnswer(q.key, 'agree'), { ok: true });
  b.reconcile();
  assert.deepEqual(b.jobLinesView([{ n: 1, text: 'Summarise' }])[0].rules, ['at least 500 words']);
  assert.equal(b.open.length, 0);
  const d = disagreeBlock('500 words minimum', { rule: 'maxWords', value: 500 });
  assert.deepEqual(d.applyAnswer(questionsOfBlock(d)[0].key, 'drop'), { ok: true });
  assert.deepEqual(d.jobLinesView([{ n: 1, text: 'Summarise' }])[0].rules, ['500 words minimum']);
  const c = new CheckBlock({ texts: { Changelog: 'x' }, labels: ['Changelog'] });
  c.fromJob([{ n: 1, text: 'Summarise', rule: '500 words minimum', rules: ['500 words minimum'] }]);
  c.addLook([]);
  c.carry({ picks: [{ line: 1, rule: 1, check: { rule: 'minWords', value: 500 } }], left: [] });
  assert.equal(c.rows.some((r) => r.aiOther), false);
});
test('the cap: disagreeing words picks count toward MAX_QUESTIONS, so four stop at $0 with the list and ask nothing; three are asked', async () => {
  const mk = (k) => ({ n: 1, text: 'Do', rule: Array.from({ length: k }, (_, i) => `${i + 1}00 words minimum`).join('; '), rules: Array.from({ length: k }, (_, i) => `${i + 1}00 words minimum`) });
  const wrong = (k) => ({ checks: Array.from({ length: k }, (_, i) => ({ line: 1, guardrail: i + 1, rule: 'maxWords', value: (i + 1) * 100 })) });
  const four = await doorWorld([mk(4)], { suggest: wrong(4), answer: () => 'agree' });
  assert.equal(four.r.stop, 'look-asks-too-many');
  assert.equal(four.asked.length, 0);
  const three = await doorWorld([mk(3)], { suggest: wrong(3), answer: () => 'agree' });
  assert.equal(three.asked[0].length, 3);
  assert.ok(three.asked[0].every((q) => q.counted));
});

test('rowsFromAnswer: a words rule with no direction phrase ("about 100 words") gets no aiOther, whatever the AI picked; the check is as before', () => {
  const rs = ['about 100 words', 'around 100 words', 'exactly 100 words', 'a short summary of 100 words', 'Min. 100 words'].map((text, i) => ({ line: 1, rule: i + 1, text }));
  const rows = rowsFromAnswer(rs, { checks: rs.map((r) => ({ line: 1, guardrail: r.rule, rule: 'minWords', value: 100 })) });
  for (const r of rows) assert.equal(r.aiOther, undefined, r.text);
  assert.deepEqual(rows[0].check, { rule: 'maxWords', value: 100 });
});

test('rowsFromAnswer: the AI\'s other-way reading is kept (aiOther) only when its value is a whole number above 0; text, markup, 0, negative or fractional values carry none', () => {
  const rs = [{ line: 1, rule: 1, text: '500 words minimum' }];
  for (const value of ['xxxx"<b>', 0, -3, 2.5, null, undefined]) {
    const [row] = rowsFromAnswer(rs, { checks: [{ line: 1, guardrail: 1, rule: 'maxWords', value }] });
    assert.deepEqual(row.check, { rule: 'minWords', value: 500 });
    assert.equal(row.aiOther, undefined, String(value));
  }
  assert.deepEqual(rowsFromAnswer(rs, { checks: [{ line: 1, guardrail: 1, rule: 'maxWords', value: 500 }] })[0].aiOther, { rule: 'maxWords', value: 500 });
});
