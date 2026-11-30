// B1 (2026-11-30 cleanup, ruling A): the ADVISORY stores (learnings audit lines, trigger ledger, imports list, MCP checks and use, bundle history)
// read through ONE reader, `readAdvisoryJsonl` in src/jsonlread.js: a line that does not parse is SKIPPED and COUNTED, the count is returned and shown
// where the store is shown (plain words from `jsonl-read/store-note`). Money and verdict books keep `readJsonl(file, 'throw')` (jsonl-owner.test.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAdvisoryJsonl } from '../src/jsonlread.js';
import { refusalWords } from '../src/refusalwords.js';
import { learnAtRunEnd } from '../src/learnstore.js';
import { readLedger } from '../src/triggerledger.js';
import { readImports, importsPath } from '../src/panel/importroutes.js';
import { newestMcpChecks, mcpChecksFile } from '../src/mcpchecks.js';
import { countMcpUse } from '../src/mcpuse.js';
import { readBundle } from '../src/bundle.js';
import { fireWorld } from './trigger-world.mjs';

const dirs = [];
const scratch = () => { const d = mkdtempSync(join(tmpdir(), 'advisory-')); dirs.push(d); return d; };
test.after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const note = (skipped, what) => refusalWords('jsonl-read', 'store-note', { skipped, what });

test('readAdvisoryJsonl: a missing file is no records; a torn or blank line is skipped and counted, never thrown on', () => {
  const d = scratch();
  assert.deepEqual(readAdvisoryJsonl(join(d, 'none.jsonl')), { records: [], skipped: 0 });
  const f = join(d, 'a.jsonl');
  writeFileSync(f, '{"a":1}\n\n{torn\n{"b":2}\n{"c"');
  assert.deepEqual(readAdvisoryJsonl(f), { records: [{ a: 1 }, { b: 2 }], skipped: 2 });
});

test('the store note says how many lines were left out, in plain words', () => {
  assert.equal(note(1, 'the imported list'), '1 line of the imported list could not be read and is left out.');
  assert.match(note(3, 'x'), /^3 lines of x could not be read and are left out\.$/);
});

test('learnings: a torn gate-audit line is counted and returned by the run-end tally; the good lines still count', () => {
  const d = scratch();
  const audit = join(d, 'gate-audit.jsonl');
  writeFileSync(audit, '{"phase":"gate","action":{"type":"read"},"decision":"allow"}\n{torn\n');
  const r = learnAtRunEnd({ home: d, runid: 'r1', events: [], auditFiles: [audit, join(d, 'missing.jsonl')], spec: { job: 'j' }, specHash: 'h', workdir: null, trust: 'deterministic' });
  assert.equal(r.skipped, 1);
});

test('trigger ledger: the schedule section of the Audit says how many lines of the ledger were left out', async () => {
  const w = await fireWorld();
  const section = async () => (await w.p.get('/api/runs/r1')).body.scheduleSection;
  assert.equal((await section()).rows.some((x) => x.label === 'note'), false, 'a clean ledger shows no note');
  appendFileSync(w.ledger, '{torn\n');
  assert.equal(readLedger(w.ledger).skipped, 1);
  const rows = (await section()).rows;
  assert.deepEqual(rows.at(-1), { label: 'note', text: note(1, "this job's schedule record") });
});

test('imports list: a torn line is counted and returned beside the rows', () => {
  const home = scratch();
  const file = importsPath(home);
  mkdirSync(dirname(file), { recursive: true });
  const dir = scratch();
  writeFileSync(file, `${JSON.stringify({ at: '2026-10-04T10:00:00.000Z', dir, job: 'j', bundleHash: 'h' })}\n{torn\n`);
  const got = readImports(home);
  assert.equal(got.rows.length, 1);
  assert.equal(got.skipped, 1);
});

test('MCP checks: a torn line is counted beside the newest checks', () => {
  const home = scratch();
  writeFileSync(mcpChecksFile(home), `${JSON.stringify({ server: 's', path: '/p', at: '2026-11-01T00:00:00.000Z', ok: true, tools: [] })}\n{torn\n`);
  const got = newestMcpChecks(home);
  assert.equal(got.checks.size, 1);
  assert.equal(got.skipped, 1);
});

test('MCP use: a torn gate-audit line and a torn first job-start are counted beside the counts', () => {
  const base = scratch();
  const into = join(base, 'r', 'source-abc');
  mkdirSync(join(into, 'job-bareloop'), { recursive: true });
  mkdirSync(join(into, 'tree'), { recursive: true });
  writeFileSync(join(into, 'source.json'), '{}');
  const spine = join(into, 'job-bareloop', 'u-r.jsonl');
  writeFileSync(spine, '{"type":"job-start","ts":"x"\n');
  writeFileSync(join(into, 'tree', 'gate-audit.jsonl'), `${JSON.stringify({ phase: 'gate', action: { type: 'github_issue_read' }, decision: 'allow', ts: 't' })}\n{torn\n`);
  const got = countMcpUse([{ runid: 'r', spine }], ['github']);
  assert.equal(got.use.get('github').calls, 1);
  assert.equal(got.skipped, 2);
});

test('bundle history: readBundle returns the count of history lines it could not read', () => {
  const d = scratch();
  writeFileSync(join(d, 'history.jsonl'), '{"a":1}\n{torn\n');
  const b = readBundle(d);
  assert.deepEqual([b.history, b.historySkipped], [[{ a: 1 }], 1]);
});

test('guard: the advisory stores read through readAdvisoryJsonl; none parses its lines by hand', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  for (const f of ['src/learnstore.js', 'src/triggerledger.js', 'src/mcpchecks.js', 'src/bundle.js', 'src/panel/importroutes.js', 'src/mcpuse.js']) {
    const text = readFileSync(join(root, f), 'utf8');
    assert.match(text, /readAdvisoryJsonl\(|readAdvisoryJsonl\b/, `${f} reads through the owner`);
  }
  assert.doesNotMatch(readFileSync(join(root, 'src/jsonlread.js'), 'utf8'), /from '\.{1,2}\//, 'the leaf imports nothing of bareloop');
  const hand = /JSON\.parse\((l|line)\)/;
  // exempt on purpose: importroutes `recordImport` (a rewrite that must keep every unreadable line), mcpuse's one first-job-start line (counted by hand)
  for (const f of ['src/learnstore.js', 'src/triggerledger.js', 'src/mcpchecks.js', 'src/bundle.js']) {
    assert.doesNotMatch(readFileSync(join(root, f), 'utf8'), hand, `${f} parses a line by hand`);
  }
});
