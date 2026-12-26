// PRD v1.107 Part 6: the Result tab's server side. REAL archived runs as fixtures (tests/fixtures/part5): mve5y8fa (green, waiting at the Accept door; its
// delivered step file is the real one, sha-checked against the spine's destination-written seq 48) and mvdg1xo3 (red, delivered nothing). The routes read
// ONLY the paths the run's own destination-written records name, re-check their sha256, and never take a path from the request.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  copyFileSync, mkdirSync, readFileSync, utimesSync, writeFileSync, rmSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { request } from 'node:http';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePart5World } from './part5-world.mjs';
import { createPanelServer, getAcceptContext, getRunDetail } from '../src/panel/server.js';
import { planFromSpec } from '../src/panel/jobplan.js';
import { factPartOf, factSentence } from '../src/facts.js';
import { refusalWords, SCHEDULE_WORDS } from '../src/refusalwords.js';

const FX = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'part5');
const STEP = join(FX, 'mve5y8fa.step-1-2026-10-18.json');
const STEP_SHA = 'b4edf688a9109205ec33d6a97c2e917da5b617821fe0ff96e7414e64a5f0b0b6';
// mve5y8fa's last spine event; its Accept door lives 60 days from there, so every door decision here reads THIS clock, never today's
const FIXTURE_END_MS = Date.parse('2026-10-18T18:33:32.290Z');
const HOUR_MS = 3600 * 1000;
const sha = (b) => createHash('sha256').update(b).digest('hex');

/** the part5 world with mve5y8fa's delivered file placed in the scratch dir and its destination-written record pointed there */
async function world(clockMs = FIXTURE_END_MS + 3 * HOUR_MS) {
  const w = makePart5World();
  const delivered = join(dirname(w.out('mve5y8fa')), 'delivered', 'steps', '1-2026-10-18.json');
  mkdirSync(dirname(delivered), { recursive: true });
  copyFileSync(STEP, delivered);
  const spine = w.spine('mve5y8fa');
  const text = readFileSync(spine, 'utf8');
  const rec = text.split('\n').find((l) => l.includes('"type":"destination-written"'));
  assert.ok(rec, 'the real spine has a destination-written record');
  assert.equal(JSON.parse(rec).sha256, STEP_SHA, 'the fixture step file is the one the real run delivered (seq 48)');
  writeFileSync(spine, text.replace(JSON.parse(rec).path, delivered));
  const old = new Date(Date.now() - 3 * 3600 * 1000);
  for (const id of ['mve5y8fa', 'mvdg1xo3']) utimesSync(w.spine(id), old, old);
  const { port, close, token } = await createPanelServer({ port: 0, home: w.home, schedulerIntervalMs: 0, scheduleNow: () => clockMs });
  test.after(() => close());
  const base = `http://127.0.0.1:${port}`;
  const get = async (p) => { const r = await fetch(`${base}${p}`); const t = await r.text(); let body = t; try { body = JSON.parse(t); } catch { /* text */ } return { status: r.status, body, headers: r.headers, raw: t }; };
  return { ...w, delivered, port, token, base, get };
}

test('detail: the Result tab shows for a rubric run with a rubric-step stage (red and green alike), and carries the delivered list from the run\'s own record', async () => {
  const w = await world();
  const g = (await w.get('/api/runs/mve5y8fa')).body;
  assert.equal(g.checkType, 'rubric');
  assert.equal(g.hasResult, true);
  assert.equal(g.accept, true, 'waiting at the door');
  assert.deepEqual(g.delivered, [{ path: w.delivered, bytes: 1473, sha256: STEP_SHA }]);
  const r = (await w.get('/api/runs/mvdg1xo3')).body;
  assert.equal(r.hasResult, true, 'a red rubric run has the tab too');
  assert.deepEqual(r.delivered, [], 'a red run delivered nothing');
});

test('the Accept door reads the clock it is handed: 3 hours after the run waits, 61 days after it has expired (run page and Accept check alike)', () => {
  const w = makePart5World();
  const old = new Date(Date.now() - 3 * HOUR_MS); // not live: the spine has been quiet for hours
  utimesSync(w.spine('mve5y8fa'), old, old);
  const at = (ms) => ({ home: w.home, now: () => FIXTURE_END_MS + ms });
  assert.equal(getAcceptContext('mve5y8fa', at(3 * HOUR_MS)).waiting, true);
  assert.equal(getAcceptContext('mve5y8fa', at(61 * 24 * HOUR_MS)).waiting, false, 'past the 60-day door');
  assert.equal(getRunDetail('mve5y8fa', at(3 * HOUR_MS)).accept, true);
  assert.equal(getRunDetail('mve5y8fa', at(61 * 24 * HOUR_MS)).accept, false, 'past the 60-day door');
});

test('the panel\'s one clock reaches every Accept reader: run page and its NEXT, runs list, job grid, schedule row, needs-remove and the Accept door agree, 3 hours after and 61 days after', async () => {
  for (const [ms, waiting] of [[3 * HOUR_MS, true], [61 * 24 * HOUR_MS, false]]) {
    const w = await world(FIXTURE_END_MS + ms);
    // the job grid is for Tickets jobs: RE-SHAPE the real job-start so it read a ticket
    const spine = w.spine('mve5y8fa');
    writeFileSync(spine, readFileSync(spine, 'utf8').replace('"type":"job-start"', '"type":"job-start","ticket":{"number":7,"title":"a ticket"}'));
    const old = new Date(Date.now() - 3 * HOUR_MS); // rewritten just now: age it again, or the run reads as still live
    utimesSync(spine, old, old);
    const when = `${ms / HOUR_MS}h after`;
    // the job has a schedule, so its run page reads whether the newest run waits (RE-SHAPE: the real job had none)
    const spec = JSON.parse(readFileSync(join(FX, 'mve5y8fa.resolved-spec.json'), 'utf8'));
    mkdirSync(join(w.home, 'triggers', spec.job), { recursive: true });
    writeFileSync(join(w.home, 'triggers', spec.job, 'schedule.json'), JSON.stringify({ trigger: { kind: 'daily', hour: 9, minute: 0 }, specHash: 'x', spec }));
    const detail = (await w.get('/api/runs/mve5y8fa')).body;
    assert.equal(detail.accept, waiting, `run page, ${when}`);
    assert.equal(JSON.stringify(detail).includes('press Accept'), waiting, `run page NEXT, ${when}`);
    assert.equal(detail.schedule.line2.includes(SCHEDULE_WORDS.acceptWaiting), waiting, `schedule row, ${when}`);
    // empty words: a waiting run is refused for the words, an expired one for not waiting; neither starts anything
    const rerun = await fetch(`${w.base}/api/runs/mve5y8fa/rerun`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': w.token }, body: '{"text":""}' });
    assert.equal((await rerun.json()).error, waiting ? refusalWords('run-route', 'rerun-words', {}) : refusalWords('run-route', 'not-waiting-other', { what: 'rerun' }), `Accept door route, ${when}`);
    const listed = (await w.get('/api/runs')).body.runs.find((r) => r.runid === 'mve5y8fa');
    assert.equal(listed.needs, waiting ? 'Accept' : null, `runs list, ${when}`);
    const grid = (await w.get('/api/runs/mve5y8fa/grid')).body;
    const row = grid.groups.flatMap((g) => g.rows).find((r) => r.runId === 'mve5y8fa');
    assert.equal(row.needs, waiting ? 'Accept' : null, `job grid, ${when}`);
    const removed = await fetch(`${w.base}/api/runs/mve5y8fa/needs-remove`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-bareloop-token': w.token }, body: '{}' });
    assert.equal(removed.status, 409);
    assert.equal((await removed.json()).error, refusalWords('run-route', waiting ? 'waiting-accept' : 'not-in-needs', {}), `needs-remove route, ${when}`);
  }
});

test('detail: a non-rubric run that ENDED has the generic Result tab (R7b item 4); a rubric run whose close has no rubric-step stage too; neither carries the rubric payload', async () => {
  const { keysHome, makeRun, specOf } = await import('./trigger-world.mjs');
  const home = keysHome();
  // makeRun's job-start carries no verdictType (the label would read 'unknown'); real run-u spines carry it
  for (const [runid, files, verdictType] of [['det1', false, 'green'], ['rub1', true, 'soft-green']]) {
    const { spine } = makeRun(home, { runid, spec: specOf({ job: `${runid}-job`, files }), outcome: 'green' });
    writeFileSync(spine, readFileSync(spine, 'utf8').replace('"type":"job-start"', `"type":"job-start","verdictType":"${verdictType}"`));
  }
  const { port, close } = await createPanelServer({ port: 0, home, schedulerIntervalMs: 0 });
  test.after(() => close());
  const p = { get: async (path) => { const r = await fetch(`http://127.0.0.1:${port}${path}`); const t = await r.text(); let body = t; try { body = JSON.parse(t); } catch { /* text */ } return { status: r.status, body }; } };
  const det = (await p.get('/api/runs/det1')).body;
  assert.equal(det.checkType, 'deterministic');
  assert.equal(det.hasResult, true);
  const rub = (await p.get('/api/runs/rub1')).body;
  assert.equal(rub.checkType, 'rubric');
  assert.equal(rub.hasResult, true, 'rubric, but no rubric-step stage: the generic tab');
  for (const id of ['det1', 'rub1']) {
    const res = await p.get(`/api/runs/${id}/result`);
    assert.equal(res.status, 200);
    assert.equal(res.body.kind, 'generic');
    assert.equal(res.body.lines, undefined, 'no rubric lines');
  }
  assert.equal((await p.get('/api/runs/nope/result')).status, 404);
});

test('/result (green, mve5y8fa): one row per delivered result, columns are the signed fact names, cells are the file\'s values, ✓ basis is the run\'s own check', async () => {
  const w = await world();
  const res = await w.get('/api/runs/mve5y8fa/result');
  assert.equal(res.status, 200, res.raw);
  const spec = JSON.parse(readFileSync(join(FX, 'mve5y8fa.resolved-spec.json'), 'utf8'));
  const fp = factPartOf(spec.closeDecl.stages[1].params);
  const file = JSON.parse(readFileSync(STEP, 'utf8'));
  const [line] = res.body.lines;
  assert.equal(res.body.lines.length, 1);
  assert.equal(line.n, 1);
  assert.equal(line.text, 'List 3 flights from Boston to Chicago');
  assert.deepEqual(line.rules, ['under $450', 'not a red-eye', 'nonstop']);
  assert.equal(line.kind, 'facts');
  assert.equal(line.passed, true);
  assert.deepEqual(line.facts.map((f) => f.name), fp.facts.map((f) => f.name), 'every column name is a signed fact name');
  assert.deepEqual(line.facts.map((f) => f.kind), ['value', 'value', 'phrase', 'phrase', 'phrase']);
  assert.deepEqual(line.facts.map((f) => f.sentence), fp.facts.map((f) => factSentence(f, fp.source)), 'factSentence is the one owner of fact wording');
  assert.equal(line.rows.length, file.results.length, 'the rows are the delivered file\'s results[]');
  file.results.forEach((r, i) => {
    assert.equal(line.rows[i].quote, r.quote);
    assert.deepEqual(line.rows[i].cells, [`$${r.values.price}`, r.values['departure time'], 'Nonstop', 'Boston Logan International Airport', "Chicago O'Hare International Airport"]);
  });
  assert.deepEqual(line.file, { i: 0, state: 'ok', words: null });
  assert.equal(res.body.gap, null);
  assert.deepEqual(res.body.door, { head: 'waiting for you', ask: 'the checks passed; is this what you wanted?' }, 'the door\'s words come from the server');
  assert.deepEqual(res.body.delivered, [{ i: 0, path: w.delivered, name: '1-2026-10-18.json', bytes: 1473, state: 'ok', words: null }]);
});

test('/result: Not checked is split by the signed plan\'s line, and in total is exactly the Job tab\'s items (its per-line rows plus its fold)', async () => {
  const w = await world();
  const sess = w.out('mve5y8fa');
  // RE-SHAPE of the real spec (the real one has no refusals and no text line): a refusal on line 1, a prose line 2 with its own text stage
  const spec = JSON.parse(readFileSync(join(FX, 'mve5y8fa.resolved-spec.json'), 'utf8'));
  spec.jobLines.push({ n: 2, text: 'Write a short summary', rule: 'one paragraph', rules: ['one paragraph'] });
  spec.closeDecl.stages.push({ name: 'line-2-summary', kind: 'rubric-step', params: { step: 2, parts: [{ class: 'text', text: 'Write a short summary', rules: [1], covers: [1], check: 'maxLines', value: 1 }] }, fromLine: [2] });
  spec.closeDecl.refused = [{ line: 1, rule: 3, reason: 'the page cannot say it' }, { line: 2, rule: 1, reason: 'a paragraph is not counted' }];
  writeFileSync(join(sess, 'resolved-spec.json'), JSON.stringify(spec));
  const res = (await w.get('/api/runs/mve5y8fa/result')).body;
  const job = (await w.get('/api/runs/mve5y8fa/job')).body.plan;
  const l1 = res.lines.find((l) => l.n === 1); const l2 = res.lines.find((l) => l.n === 2);
  assert.deepEqual(l1.notChecked, ['"nonstop" — the page cannot say it']);
  assert.deepEqual(l2.notChecked, ['"one paragraph" — a paragraph is not counted', 'line 2: what the text says — you judge it at Accept']);
  assert.equal(res.notChecked.some((t) => t.startsWith('line 2: what the text says')), false, 'a line-tied item is not repeated at the bottom');
  const mine = [...res.lines.flatMap((l) => l.notChecked), ...res.notChecked].sort();
  const theirs = [...job.lines.flatMap((l) => l.refused), ...job.notChecked].sort();
  assert.deepEqual(mine, theirs, 'the same items as the Job tab in total');
  assert.deepEqual(res.notChecked, planFromSpec(spec).notChecked.filter((t) => !t.startsWith('line 2: what the text says')));
  assert.ok(res.notChecked.length > 0, 'the real spec\'s own notes tie to no line and stay at the bottom');
});

test('/result (red, mvdg1xo3): no rows and passed false on every line (no ✓ basis), and the check\'s own first gap words', async () => {
  const w = await world();
  const res = (await w.get('/api/runs/mvdg1xo3/result')).body;
  assert.equal(res.lines[0].passed, false);
  assert.equal(res.lines[0].rows, null);
  assert.equal(res.lines[0].file, null);
  assert.deepEqual(res.delivered, []);
  assert.equal(typeof res.gap.line, 'string');
  assert.ok(res.gap.line.length > 0);
  assert.equal(typeof res.gap.more, 'number');
});

test('/result and /download refuse a file that changed or vanished after the run: in words, never stale content', async () => {
  const w = await world();
  writeFileSync(w.delivered, readFileSync(STEP, 'utf8').replace('144', '145'));
  const changed = (await w.get('/api/runs/mve5y8fa/result')).body;
  assert.equal(changed.lines[0].file.state, 'changed');
  assert.equal(changed.lines[0].file.words, 'the saved file changed after the run');
  assert.equal(changed.lines[0].rows, null, 'no content from a file that no longer matches its record');
  assert.equal(JSON.stringify(changed).includes('145'), false);
  const dl = await w.get('/api/runs/mve5y8fa/download?i=0');
  assert.equal(dl.status, 409);
  assert.equal(dl.raw, 'the saved file changed after the run');
  rmSync(w.delivered);
  const gone = (await w.get('/api/runs/mve5y8fa/result')).body;
  assert.equal(gone.lines[0].file.state, 'gone');
  assert.equal(gone.lines[0].file.words, 'the saved file is gone');
  assert.equal((await w.get('/api/runs/mve5y8fa/download?i=0')).raw, 'the saved file is gone');
});

test('/download streams delivered file i as an attachment, byte for byte; the request cannot name a path', async () => {
  const w = await world();
  // a sibling the run never delivered, beside the real one
  writeFileSync(join(dirname(w.delivered), 'secret.txt'), 'not delivered');
  const ok = await fetch(`${w.base}/api/runs/mve5y8fa/download?i=0`);
  assert.equal(ok.status, 200);
  assert.match(ok.headers.get('content-disposition'), /^attachment; filename="1-2026-10-18\.json"/);
  assert.equal(ok.headers.get('x-content-type-options'), 'nosniff');
  const buf = Buffer.from(await ok.arrayBuffer());
  assert.equal(sha(buf), STEP_SHA);
  for (const q of ['i=1', 'i=-1', 'i=abc', 'i=0.5', 'i=../delivered/steps/secret.txt', 'i=', '', 'path=/etc/passwd', 'path=secret.txt&i=9', 'file=/etc/passwd']) {
    const r = await w.get(`/api/runs/mve5y8fa/download?${q}`);
    assert.equal(r.status, 404, `?${q}`);
    assert.equal(r.raw.includes('not delivered'), false);
  }
  assert.equal((await w.get('/api/runs/mvdg1xo3/download?i=0')).status, 404, 'a red run delivered nothing');
  assert.equal((await w.get('/api/runs/nosuchrun/download?i=0')).status, 404);
});

test('a destination-written record naming a relative path is not a delivered file', async () => {
  const w = await world();
  const spine = w.spine('mve5y8fa');
  writeFileSync(spine, `${readFileSync(spine, 'utf8')}${JSON.stringify({ type: 'destination-written', path: 'steps/x.json', bytes: 1, sha256: STEP_SHA, seq: 99 })}\n`);
  const d = (await w.get('/api/runs/mve5y8fa')).body.delivered;
  assert.equal(d.length, 1);
  assert.equal((await w.get('/api/runs/mve5y8fa/download?i=1')).status, 404);
});

test('the existing Host guard applies to /result and /download (a foreign Host is refused)', async () => {
  const w = await world();
  for (const path of ['/api/runs/mve5y8fa/result', '/api/runs/mve5y8fa/download?i=0']) {
    const status = await new Promise((resolve, reject) => {
      const req = request({ host: '127.0.0.1', port: w.port, path, headers: { host: 'evil.example' } }, (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); });
      req.on('error', reject);
      req.end();
    });
    assert.equal(status, 403, path);
  }
});

test('a line is passed only when the run ended green AND its stage is satisfied in the run\'s FINAL close (read from the spine, never re-decided here)', async () => {
  const w = await world();
  const spine = w.spine('mve5y8fa');
  const orig = readFileSync(spine, 'utf8');
  const passedOf = async () => (await w.get('/api/runs/mve5y8fa/result')).body.lines[0].passed;
  assert.equal(await passedOf(), true);
  // F399: the line reads the final close (src/runread.js), not a step-level check-run: make the final close's stage red
  const recs = orig.split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const fc = recs.findLast((r) => (r.type === 'close-verdict' && Array.isArray(r.stages)) || r.type === 'outer-close');
  for (const st of fc.stages) st.verdict = 'needs_revision';
  writeFileSync(spine, `${recs.map((r) => JSON.stringify(r)).join('\n')}\n`);
  assert.equal(await passedOf(), false, 'the final close\'s stage for this line is not satisfied');
  writeFileSync(spine, orig.replace('"type":"job-end","outcome":"green"', '"type":"job-end","outcome":"step-red"'));
  assert.equal(await passedOf(), false, 'the run did not end green');
});

test('delivered file gone: the line shows the rows of the file the check read when the run\'s tree still holds exactly it, and says "gone" only in delivered[] (once per file)', async () => {
  const w = await world();
  // RE-SHAPE (no archived spine has an output-judged record): one record carrying the real step file's real sha, and that file in the run's tree
  const spine = w.spine('mve5y8fa');
  writeFileSync(spine, `${readFileSync(spine, 'utf8')}${JSON.stringify({ type: 'output-judged', step: 'x', iteration: 1, path: 'output/steps/1.json', bytes: 1473, sha256: STEP_SHA, seq: 9999 })}\n`);
  const tree = join(w.out('mve5y8fa'), 'source-seed', 'tree', 'output', 'steps');
  mkdirSync(tree, { recursive: true });
  copyFileSync(STEP, join(tree, '1.json'));
  rmSync(w.delivered);
  const res = (await w.get('/api/runs/mve5y8fa/result')).body;
  assert.equal(res.lines[0].rows.length, 3);
  assert.equal(res.lines[0].fromCheck, true);
  assert.deepEqual(res.delivered.map((d) => d.words), ['the saved file is gone']);
  // changed in the tree too: no rows
  writeFileSync(join(tree, '1.json'), readFileSync(STEP, 'utf8').replace('144', '145'));
  assert.equal((await w.get('/api/runs/mve5y8fa/result')).body.lines[0].rows, null);
});
