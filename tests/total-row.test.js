// "Is the last row a total?" (docs/product/ITEM33-BUILD.md "Addendum 2026-12-25"; FINDINGS F460). Every CSV file input of a rubric job is asked once, before any AI call; Yes drops that last row from the
// run's OWN copy only. $0: the real source door, the real session, the real judge (`runStage` / `gradeStep`), a scripted provider for the engine run. Imports of the new module are dynamic so each test
// is its own red before it exists.
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSession, buildReuseSpec } from '../src/panel/authorsession.js';
import { main } from '../src/userrun.js';
import { jobSpecHash, workflowKey } from '../src/job.js';
import { proveRubricInputs } from '../src/source.js';
import { freezeSheets } from '../src/sheetrun.js';
import { buildSheetPart } from '../src/sheetclaims.js';
import { runStage, EXIT_RED, EXIT_GREEN } from '../src/kinds.js';
import { stepFileRel } from '../src/rubricstep.js';
import { readRunList } from '../src/runlist.js';
import { ROW_EDIT_TOOL } from '../src/rowedit.js';
import { LEDGER_TOOL } from '../src/checklist.js';
import { ANTH_CFG, scriptedProvider } from './helpers.js';

/** @type {string[]} */ const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const tmp = (p = 'total-row-') => { const d = mkdtempSync(join(tmpdir(), p)); dirs.push(d); return d; };
const sha = (/** @type {Buffer|string} */ b) => createHash('sha256').update(b).digest('hex');
const until = async (/** @type {() => boolean} */ fn, ms = 20000) => { const t0 = Date.now(); while (!fn() && Date.now() - t0 < ms) await new Promise((r) => { setTimeout(r, 10); }); return fn(); };
const lastrow = () => import('../src/lastrow.js');

const SALES = 'Item,Qty,Price,Amount\nApple,1,10,10\nPear,2,11,22\nPlum,1,14,14\nFig,3,12,36\nTotal,,,82\n';
const CUT = 'Item,Qty,Price,Amount\nApple,1,10,10\nPear,2,11,22\nPlum,1,14,14\nFig,3,12,36\n';
const file = (/** @type {string|Buffer} */ body = SALES, name = 'sales.csv') => { const f = join(tmp(), name); writeFileSync(f, body); return f; };
const json = (/** @type {string} */ f) => JSON.parse(readFileSync(f, 'utf8'));

// ------------------------------------------------------------------ the one cut: bytes of the run's copy
const kept = async (/** @type {string|Buffer} */ body) => (await lastrow()).lastRowOf(Buffer.from(body));

test('the cut drops only the last record, whatever the line endings, BOM, separator or quoted line breaks', async () => {
  const cases = [
    ['LF', 'a,b\n1,2\nTotal,2\n', 'a,b\n1,2\n'],
    ['CRLF', 'a,b\r\n1,2\r\nTotal,2\r\n', 'a,b\r\n1,2\r\n'],
    ['BOM', '﻿a,b\n1,2\nTotal,2\n', '﻿a,b\n1,2\n'],
    ['no final newline', 'a,b\n1,2\nTotal,2', 'a,b\n1,2\n'],
    ['trailing blank lines', 'a,b\n1,2\nTotal,2\n\n\n', 'a,b\n1,2\n'],
    [';', 'a;b\n1;2,5\nTotal;2,5\n', 'a;b\n1;2,5\n'],
    ['line break in the dropped row', 'a,b\n1,2\n"To\ntal",2\n', 'a,b\n1,2\n'],
    ['line break in the row above', 'a,b\n"x\ny",2\nTotal,2\n', 'a,b\n"x\ny",2\n'],
  ];
  for (const [name, body, want] of cases) {
    const got = await kept(body);
    assert.ok(got, name);
    assert.deepEqual(got.kept, Buffer.from(want), name);
  }
});

test('a Windows-1252 file whose only odd bytes are in the dropped row keeps the rest reading as before (no byte slice)', async () => {
  // `Ã©` in 1252 is the two bytes C3 A9, which alone are valid UTF-8 for `é`; the E9 in the last row is what makes the whole file 1252
  const body = Buffer.concat([Buffer.from('name,n\n'), Buffer.from([0xc3, 0xa9]), Buffer.from(',1\nb,2\nTot'), Buffer.from([0xe9]), Buffer.from(',3\n')]);
  const got = await kept(body);
  const { decodeInputBytes } = await import('../src/text.js');
  assert.equal(decodeInputBytes(got.kept), 'name,n\nÃ©,1\nb,2\n');
  assert.equal(got.text, 'Toté, 3');
});

test('the row text is the cells joined, on one line, masked and clipped; the rows read are recorded; fewer than 2 data rows is not asked', async () => {
  const got = await kept(SALES);
  assert.equal(got.text, 'Total, , , 82');
  assert.deepEqual([got.row, got.from, got.to], [6, 2, 5]);
  const key = `sk-ant-api03-${'A'.repeat(90)}`;
  const masked = await kept(`a,b\n1,2\n${key},3\n`);
  assert.equal(masked.text.includes(key), false);
  const long = await kept(`a,b\n1,2\n${'word '.repeat(200)},3\n`);
  assert.ok(long.text.length <= 201 && long.text.endsWith('…'), long.text);
  assert.equal(await kept('a,b\nTotal,2\n'), null, 'one data row: leaving it out empties the sheet');
  assert.equal(await kept('a,b\n'), null);
  assert.equal(await kept(''), null);
});

// ------------------------------------------------------------------ the real session door
const home = () => { const h = tmp('total-row-home-'); writeFileSync(join(h, '.env'), 'ANTHROPIC_API_KEY=fake-not-a-real-key\n', { mode: 0o600 }); writeFileSync(join(h, 'config.json'), JSON.stringify(ANTH_CFG)); return h; };
const PLAN = { goal: 'List the items.', checks: [], notChecked: [], questions: [] };
const survey = () => ({ state: 'PRESENT', reason: null, cause: null, budgetStop: null, calls: [], raws: [], facts: { rubricFiles: true, inputs: [{ n: 1, label: 'sales' }], look: { facts: [], prose: [], notFound: [], dropped: [] } } });
const seams = () => {
  const calls = { n: 0 };
  const count = () => { calls.n += 1; };
  return {
    calls,
    generate: async () => { count(); throw new Error('no model call'); },
    lookFn: async () => { count(); return survey(); },
    ledgerGenerate: async (/** @type {any} */ _m, /** @type {any[]} */ tools) => { count(); await tools.find((t) => t.name === LEDGER_TOOL).execute({ extra: [] }); return { text: '', error: null, msgs: [], metrics: { costUsd: 0.002, unpricedRounds: 0 } }; },
    confirmGenerate: async (/** @type {any} */ _c, /** @type {any[]} */ tools) => { count(); await tools[0].execute(PLAN); return { text: JSON.stringify(PLAN), error: null, cost: 0.0005 }; },
    editGenerate: async (/** @type {any} */ _m, /** @type {any[]} */ tools) => { count(); await tools.find((t) => t.name === ROW_EDIT_TOOL).execute({ edits: [], sheetChecks: [] }); return { text: '', error: null, msgs: [], metrics: { costUsd: 0.01, unpricedRounds: 0 } }; },
  };
};
const cardFor = (/** @type {Record<string, string>} */ inputs) => ({
  checkType: 'rubric', model: 'claude-sonnet-5', jobName: 'total-row-job', jobText: '1. Name the first item\n~ say Apple',
  inputs: Object.entries(inputs).map(([l, f]) => `${l}: ${f}`).join('\n'), destination: join(tmp(), 'delivered'), capUsd: 1,
});
const specFor = (/** @type {Record<string, string>} */ inputs) => ({
  schema: 'job-v1', job: 'total-row-job', description: 'total-row fixture.', provider: 'anthropic-api', model: 'claude-sonnet-5',
  budgetUsd: 1, maxWallMs: 1_800_000, writeScope: ['output/'], goal: 'Quote the first item.', verdictType: 'soft-green', escalation: { mode: 'decision-ready' },
  jobLines: [{ n: 1, text: 'Quote the first item', rule: '' }],
  inputs: Object.entries(inputs).map(([label, value], i) => ({ n: i + 1, label, value })),
  closeDecl: {
    genre: 'TEXT', lang: 'text',
    stages: [
      { name: 'changed-from-seed', kind: 'files-changed', params: { requireNonEmpty: true, allowPrefixes: ['output/'] } },
      { name: 'line-1-first', kind: 'rubric-step', fromLine: [1], params: { step: 1, parts: [{ text: 'Quote the first item', class: 'fact', source: Object.keys(inputs)[0], facts: [{ name: 'item', shape: 'phrase', phrase: 'Apple' }] }] } },
    ],
  },
});
const env = { ANTHROPIC_API_KEY: 'fake-not-a-real-key' };
const fresh = (/** @type {Record<string, string>} */ inputs, /** @type {any} */ more = {}) => {
  const s = seams();
  const session = createSession(cardFor(inputs), { env, home: home(), sessionsRoot: more.sessionsRoot ?? tmp('total-row-sess-'), ...s, ...more });
  return { session, calls: s.calls };
};
const reuse = (/** @type {Record<string, string>} */ inputs, /** @type {any} */ more = {}) => {
  const card = cardFor(inputs);
  const origin = specFor(inputs);
  const s = seams();
  const session = createSession(card, { env, home: home(), sessionsRoot: tmp('total-row-sess-'), reuse: { spec: buildReuseSpec(origin, card, null), workflowKey: workflowKey(origin) }, ...s, ...more });
  return { session, calls: s.calls };
};
const into = (/** @type {any} */ s) => join(s.state.outDir, 'source-seed');
const record = (/** @type {any} */ s) => json(join(into(s), 'source.json'));
const copy = (/** @type {any} */ s, name = 'sales.csv') => readFileSync(join(into(s), 'tree', 'input', name), 'utf8');
const asked = async (/** @type {any} */ s) => assert.ok(await until(() => s.state.pendingAsk?.source === 'total-row'), `no question (${s.state.phase} ${s.state.error})`);
const past = async (/** @type {any} */ s) => {
  assert.ok(await until(() => ['prepared', 'refused', 'error'].includes(s.state.phase) || s.state.pendingAsk?.kind === 'menu'), `stuck (${s.state.phase} ${s.state.error})`);
  assert.equal(['refused', 'error'].includes(s.state.phase), false, String(s.state.error));
};

/** the person's `the total Amount is right` rule, graded by the real judge over the run's own copy */
const sumCheck = async (/** @type {any} */ s, /** @type {number} */ claimed) => {
  const part = buildSheetPart({ text: 'the total Amount', checks: [{ id: 'l1r1', rule: 'cells', table: 'sales', claim: 'l1r1', op: 'sum', column: 'Amount', covers: [1] }] });
  const stage = { name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [part] } };
  const frozen = await freezeSheets({ into: into(s), closeDecl: { stages: [stage] } });
  assert.equal(frozen.ok, true, JSON.stringify(frozen));
  const tree = join(into(s), 'tree');
  mkdirSync(join(tree, 'output', 'steps'), { recursive: true });
  writeFileSync(join(tree, stepFileRel(1)), JSON.stringify({ text: 'The total.', claims: { l1r1: { value: claimed } } }));
  return runStage(stage, { workdir: tree, seedRef: frozen.seed, gapKeep: '' });
};

test('fresh draft: asked before any model call with the signed words; Yes drops the row from the run\'s copy only, and 82 passes where 164 is refused', async () => {
  const f = file();
  const before = readFileSync(f);
  const { session, calls } = fresh({ sales: f });
  await asked(session);
  assert.equal(calls.n, 0, 'no model call before the question');
  const box = session.state.pendingAsk.box;
  assert.equal(box.line, 'About sheet "sales"');
  assert.equal(box.text, 'Is the last row a total?\nTotal, , , 82');
  assert.deepEqual(box.choices, [{ choice: 'yes', label: 'Yes, leave it out' }, { choice: 'no', label: 'No, count it' }]);
  assert.equal(box.orLabel, null);
  assert.equal(session.send('x', 'drop').ok, false, 'only yes and no are answers');
  assert.equal(session.send('', 'yes').ok, true);
  await past(session);
  assert.equal(copy(session), CUT);
  assert.deepEqual(readFileSync(f), before, 'the person\'s file is never touched');
  const row = record(session).inputs[0];
  assert.equal(row.sha256, sha(CUT));
  assert.deepEqual(row.lastRow, { answer: 'yes', row: 6, from: 2, to: 5, text: 'Total, , , 82', sha256: sha(before), bytes: before.length });
  assert.equal(record(session).files.find((/** @type {any} */ m) => m.path === 'sales.csv').bytes, Buffer.byteLength(CUT));
  assert.equal((await sumCheck(session, 82)).exitCode, EXIT_GREEN);
  assert.equal((await sumCheck(session, 164)).exitCode, EXIT_RED);
});

test('No: the copy and the record are as before but for the answer; today\'s behaviour (164 passes, 82 is refused)', async () => {
  const f = file();
  const { session } = fresh({ sales: f });
  await asked(session);
  session.send('', 'no');
  await past(session);
  assert.equal(copy(session), SALES);
  const row = record(session).inputs[0];
  assert.equal(row.sha256, sha(SALES));
  assert.deepEqual(row.lastRow, { answer: 'no' });
  assert.equal((await sumCheck(session, 164)).exitCode, EXIT_GREEN);
  assert.equal((await sumCheck(session, 82)).exitCode, EXIT_RED);
});

test('two sheets are two questions, told apart by name; a sheet with one data row and a text input are not asked', async () => {
  const { session } = fresh({ sales: file(), costs: file('x,y\nrent,5\nsum,5\n', 'costs.csv'), one: file('x\n1\n', 'one.csv'), notes: file('a\nb\nc\n', 'notes.txt') });
  await asked(session);
  assert.equal(session.state.pendingAsk.box.line, 'About sheet "sales"');
  session.send('', 'no');
  assert.ok(await until(() => session.state.pendingAsk?.box?.line === 'About sheet "costs"'), 'second question');
  assert.equal(session.state.pendingAsk.box.text, 'Is the last row a total?\nsum, 5');
  session.send('', 'yes');
  await past(session);
  assert.equal(copy(session, 'costs.csv'), 'x,y\nrent,5\n');
  assert.equal(copy(session, 'sales.csv'), SALES);
  assert.deepEqual(record(session).inputs.map((/** @type {any} */ r) => r.lastRow?.answer), ['no', 'yes', undefined, undefined]);
});

test('Abandon while the question is open ends the session: nothing cut, no model call', async () => {
  const { session, calls } = fresh({ sales: file() });
  await asked(session);
  assert.equal(session.abandon().ok, true);
  assert.equal(session.state.pendingAsk, null);
  await new Promise((r) => { setTimeout(r, 200); });
  assert.equal(session.state.phase, 'abandoned');
  assert.equal(copy(session), SALES);
  assert.equal(calls.n, 0);
});

test('Reuse asks too, and drafts with no model call either way', async () => {
  const { session, calls } = reuse({ sales: file() });
  await asked(session);
  session.send('', 'yes');
  assert.ok(await until(() => ['prepared', 'refused', 'error'].includes(session.state.phase)));
  assert.equal(session.state.phase, 'prepared', String(session.state.error));
  assert.equal(copy(session), CUT);
  assert.equal(calls.n, 0);
});

test('a start nobody can answer never asks: recorded yes drops, recorded no and nothing recorded count the row', async () => {
  for (const [recorded, want] of /** @type {const} */ ([[{ sales: 'yes' }, CUT], [{ sales: 'no' }, SALES], [{}, SALES]])) {
    const { session } = reuse({ sales: file() }, { recordedLastRows: recorded });
    let questions = 0;
    assert.ok(await until(() => { if (session.state.pendingAsk) questions += 1; return ['prepared', 'refused', 'error'].includes(session.state.phase); }));
    assert.equal(session.state.phase, 'prepared', String(session.state.error));
    assert.equal(questions, 0);
    assert.equal(copy(session), want, JSON.stringify(recorded));
    assert.equal(record(session).inputs[0].lastRow?.answer, /** @type {any} */ (recorded).sales);
  }
});

test('Revise and Start over ask again, so a wrong "yes" can be changed to "no" and the new copy has the row', async () => {
  for (const carryKind of /** @type {const} */ (['revise', 'startover'])) {
    const sessionsRoot = tmp('total-row-carry-');
    const f = file();
    const first = fresh({ sales: f }, { sessionsRoot });
    await asked(first.session);
    first.session.send('', 'yes');
    await past(first.session);
    first.session.abandon();
    const again = fresh({ sales: f }, { sessionsRoot, carryFrom: first.session.id, carryKind });
    await asked(again.session);
    again.session.send('', 'no');
    await past(again.session);
    assert.equal(copy(again.session), SALES, carryKind);
    assert.deepEqual(record(again.session).inputs[0].lastRow, { answer: 'no' }, carryKind);
    again.session.abandon();
  }
});

test('after Yes an untouched file is not "changed"; a real edit is', async () => {
  const f = file();
  const { session } = fresh({ sales: f });
  await asked(session);
  session.send('', 'yes');
  await past(session);
  const { changedInputs } = await import('../src/changedinput.js');
  const look = () => changedInputs({ spinePath: join(into(session), 'j-bareloop', 'u-x.jsonl'), spec: { inputs: [{ label: 'sales', value: f }] } });
  assert.deepEqual(look(), []);
  writeFileSync(f, SALES.replace('Total,,,82', 'Total,,,83'));
  assert.deepEqual(look().map((g) => g.state), ['changed'], 'an edit of the left-out row');
  writeFileSync(f, CUT);
  assert.deepEqual(look().map((g) => g.state), ['changed'], 'the file is now what the copy is, but not what it was');
});

// ------------------------------------------------------------------ the real engine: the delivered report
async function delivered(/** @type {'yes'|'no'} */ answer) {
  const dir = tmp('total-row-run-');
  const f = file();
  const dest = join(dir, 'out'); mkdirSync(dest);
  const spec = { ...specFor({ sales: f }), cadence: { unit: 'day', every: 1 } };
  const specPath = join(dir, 'resolved-spec.json'); writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const prep = await proveRubricInputs({ inputs: spec.inputs, into: join(dir, 'source-seed'), destination: dest });
  assert.ok(prep.ok, prep.error);
  const { lastRowOf, settleLastRow } = await lastrow();
  const tree = prep.prep.tree;
  const settled = await settleLastRow({ tree, manifestPath: prep.prep.manifestPath, label: 'sales', found: lastRowOf(readFileSync(f)), answer });
  assert.equal(settled.ok, true, JSON.stringify(settled));
  const provider = scriptedProvider([
    { text: 'input/sales.csv holds the sales' },
    { text: JSON.stringify({ schema: 'plan-v1', steps: [{ id: 'line-1', action: 'Write output/steps/1.json', tools: ['write'], rounds: 6, target: 'output/steps/1.json', exit: [{ type: 'tree-changed', scope: 'output/**' }, { type: 'check-passes', name: 'line-1-first' }] }] }) },
    { toolCalls: [{ id: 't1', name: 'shell_write', arguments: { path: join(tree, 'output', 'steps', '1.json'), content: `${JSON.stringify({ results: [{ quote: 'Apple,1,10,10', values: {} }] })}\n` } }] },
    { text: 'wrote' },
  ]);
  const runHome = tmp('total-row-runhome-');
  /** @type {string[]} */ const lines = [];
  const rc = await main(['--spec', specPath, '--approve', jobSpecHash(spec)], { provider, env: {}, out: (s) => lines.push(String(s)), err: (s) => lines.push(String(s)), runlistHome: runHome });
  assert.equal(rc, 0, lines.join('\n'));
  assert.equal(readRunList({ home: runHome }).rows.length, 1);
  const md = readdirSync(dest).filter((n) => n.endsWith('.md'));
  assert.equal(md.length, 1, readdirSync(dest).join());
  return readFileSync(join(dest, md[0]), 'utf8');
}

test('the report names the row that was left out, even with no check on the sheet; with nothing left out there is no line', async () => {
  const yes = await delivered('yes');
  assert.ok(yes.includes('\n\nSheet "sales": rows 2 to 5 were read. Row 6 was left out: Total, , , 82\n\n## 1.'), yes);
  const no = await delivered('no');
  assert.equal(no.includes('left out'), false);
  assert.equal(no.includes('Sheet "'), false);
});

// ------------------------------------------------------------------ a scheduled start reads the answer of the run its schedule came from
test('a scheduled fire uses the answer recorded by the run the schedule came from, and never waits on a question', async () => {
  const { makeRun, panel, clock, recordingSpawn, DAILY, SLOT, keysHome } = await import('./trigger-world.mjs');
  for (const [recorded, want] of /** @type {const} */ ([['yes', CUT], ['no', SALES], [null, SALES]])) {
    const h = keysHome();
    const f = file();
    const spec = specFor({ sales: f });
    const run = makeRun(h, { runid: 'r1', spec, accepted: true });
    writeFileSync(join(run.out, 'source-seed', 'source.json'), JSON.stringify({ source: f, destination: '/tw/out', inputs: [{ label: 'sales', rel: 'input/sales.csv', sha256: sha(SALES), ...(recorded ? { lastRow: { answer: recorded } } : {}) }] }));
    const now = clock(SLOT - 3600_000);
    const sessionsRoot = tmp('total-row-fire-');
    const spawnFn = recordingSpawn();
    const p = await panel({ home: h, now, sessionsRoot, spawnFn });
    const body = { runid: 'r1', when: DAILY, inputs: `sales: ${f}`, destination: tmp('total-row-dest-'), capUsd: 1, maxWallMs: 1_800_000 };
    const pre = await p.post('/api/author/schedule-prepare', body);
    assert.equal(pre.status, 200, JSON.stringify(pre.body));
    assert.equal((await p.post('/api/author/schedule', { ...body, hash: pre.body.hash })).status, 200);
    now.set(SLOT + 60_000);
    await p.scheduler.tick();
    assert.ok(await until(() => spawnFn.spawns.length === 1, 30_000), `never spawned (${recorded})`);
    const [session] = readdirSync(sessionsRoot);
    assert.equal(readFileSync(join(sessionsRoot, session, 'source-seed', 'tree', 'input', 'sales.csv'), 'utf8'), want, String(recorded));
  }
});

// ------------------------------------------------------------------ a last row of empty cells is not a total: it is an empty row
const HEAD_2 = 'Item,Amount\nApple,10\nPear,22\nTotal,32\n';
const stopped = async (/** @type {any} */ s) => {
  assert.ok(await until(() => ['prepared', 'refused', 'error'].includes(s.state.phase) || s.state.pendingAsk !== null), `stuck ${s.state.phase}`);
  assert.equal(s.state.pendingAsk, null, `asked: ${s.state.pendingAsk?.question}`);
  return String(s.state.error);
};

test('a last row whose cells are all empty is not asked about, whatever the separator, the spaces or the blank lines after it', async () => {
  for (const [name, body] of [
    [',', `${HEAD_2},\n`],
    ['spaces', `${HEAD_2}  ,   \n`],
    [';', 'Item;Amount\nApple;10\nTotal;10\n;\n'],
    ['quoted empty cells', `${HEAD_2}"",""\n`],
    ['a blank line after it', `${HEAD_2},\n\n`],
    ['fewer cells than the header', 'a,b,c,d\n1,2,3,4\n5,6,7,8\n,\n'],
  ]) assert.equal(await kept(body), null, name);
  assert.equal((await kept(`${HEAD_2}\n`))?.text, 'Total, 32', 'a truly blank last line is no row');
  assert.equal((await kept(`${HEAD_2},0\n`))?.text, ', 0', 'one filled cell is asked');
});

test('a sheet ending in an empty row: no question, the empty-row stop names it; with the line removed the question is about Total', async () => {
  const { session, calls } = fresh({ sales: file(`${HEAD_2},\n`) });
  const error = await stopped(session);
  assert.equal(session.state.phase, 'refused', error);
  assert.match(error, /Two tables detected in the sheet "sales": row 5 is empty\./);
  assert.equal(calls.n, 0, 'no model call');
  const again = fresh({ sales: file(HEAD_2) });
  await asked(again.session);
  assert.match(again.session.state.pendingAsk.question, /^Is the last row a total\?\nTotal, 32$/);
  again.session.abandon();
});

test('a start nobody can answer with a recorded yes drops nothing from a sheet ending in an empty row: the run start\'s empty-row stop fires', async () => {
  const { session, calls } = reuse({ sales: file(`${HEAD_2},\n`) }, { recordedLastRows: { sales: 'yes' } });
  await past(session);
  assert.equal(calls.n, 0);
  assert.equal(copy(session), `${HEAD_2},\n`);
  assert.equal(record(session).inputs[0].lastRow, undefined);
  // the engine's own run start (src/userrun.js), over this start's copy, with a check that reads the sheet
  const part = buildSheetPart({ text: 'the total Amount', checks: [{ id: 'l1r1', rule: 'cells', table: 'sales', claim: 'l1r1', op: 'sum', column: 'Amount', covers: [1] }] });
  const frozen = await freezeSheets({ into: into(session), closeDecl: { stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [part] } }] } });
  assert.equal(frozen.ok, false, JSON.stringify(frozen));
  assert.match(String(/** @type {any} */ (frozen).error), /Two tables detected in the sheet "sales": row 5 is empty\./);
});
