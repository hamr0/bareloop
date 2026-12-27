// ITEM33-BUILD "Addendum 2026-12-24" (FINDINGS F458): a rubric job on local files that waits at its review door says when a file input is no longer what
// the run froze; an honoured Accept records the sentences on the door-decision; the Audit shows them. $0: real freeze, real engine, a scripted worker.
import assert from 'node:assert/strict';
import { test, after } from 'node:test';
import { execFileSync } from 'node:child_process';
import {
  chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, truncateSync, utimesSync, writeFileSync, appendFileSync,
} from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { main } from '../src/userrun.js';
import { jobSpecHash } from '../src/job.js';
import { proveRubricInputs } from '../src/source.js';
import * as reviewdoor from '../src/reviewdoor.js';
import { engineRefusalWords } from '../src/panel/runroutes.js';
import { dateTimeWords, stageQuestionsByName } from '../src/refusalwords.js';
import { keysHome, makeRun, panel, specOf } from './trigger-world.mjs';
import { readRunList } from '../src/runlist.js';
import { readSpine } from '../src/legs.js';
import { getRunDetail } from '../src/panel/server.js';
import { scriptedProvider } from './helpers.js';

/** @type {string[]} */ const dirs = [];
after(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });
const tmp = (p = 'ci-') => { const d = mkdtempSync(join(tmpdir(), p)); dirs.push(d); return d; };
const sha = (b) => createHash('sha256').update(b).digest('hex');
const two = (n) => String(n).padStart(2, '0');
const stamp = (iso) => { const d = new Date(iso); return `${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`; };
const { answerReviewDoor, doorWaiting } = reviewdoor;
const look = async (w) => (await import('../src/changedinput.js')).changedInputs({ spinePath: w.spine, spec: w.spec });
const TAIL = ' To use the new file, press Reuse workflow.';

// ------------------------------------------------------------------ the look, on really frozen files
/** freeze the named files (each in its own folder; `[folder, name, body]`) the way a run start does */
async function frozen(files) {
  const root = tmp('ci-look-');
  const inputs = files.map(([folder, name, body], i) => {
    mkdirSync(join(root, folder), { recursive: true });
    const f = join(root, folder, name); writeFileSync(f, body);
    return { n: i + 1, label: folder, value: f };
  });
  const into = join(root, 'source-seed');
  const got = await proveRubricInputs({ inputs, into });
  assert.ok(got.ok, got.error);
  const manifestPath = join(into, 'source.json');
  const manifest = () => JSON.parse(readFileSync(manifestPath, 'utf8'));
  const edit = (fn) => { const m = manifest(); fn(m); writeFileSync(manifestPath, JSON.stringify(m)); };
  const at = (folder) => inputs.find((i) => i.label === folder).value;
  return { root, into, spec: { inputs }, spine: join(into, 'j-bareloop', 'u-x.jsonl'), at, edit, when: stamp(manifest().fetchedAt) };
}
const changed = (name, when) => `The file ${name} has changed. These results are from the copy taken at ${when}.`;
const gone = (name, path, when) => `The file ${name} is no longer at ${path}. These results are from the copy taken at ${when}.`;
const unread = (name) => `The file ${name} could not be checked for changes.`;

test('an unchanged file, and one whose mtime alone changed, say nothing', async () => {
  const w = await frozen([['a', 'a.txt', 'alpha\n'], ['b', 'b.txt', Buffer.from([0x43, 0x61, 0x66, 0xe9, 0x0a])], ['e', 'e.txt', '']]);
  utimesSync(w.at('a'), new Date(0), new Date(0));
  assert.deepEqual(await look(w), []);
});

test('changed: a same-length edit, a longer file, a shorter file, a symlink to other bytes; the NOTE line carries the Reuse tail, the sentence does not', async () => {
  const w = await frozen([['same', 'same.txt', 'abcd\n'], ['more', 'more.txt', 'abcd\n'], ['less', 'less.txt', 'abcd\n'], ['link', 'link.txt', 'abcd\n']]);
  writeFileSync(w.at('same'), 'abXd\n');
  appendFileSync(w.at('more'), 'one more\n');
  writeFileSync(w.at('less'), 'ab\n');
  const other = join(w.root, 'other.txt'); writeFileSync(other, 'zzzz\n'); rmSync(w.at('link')); symlinkSync(other, w.at('link'));
  const got = await look(w);
  assert.deepEqual(got.map((g) => g.state), ['changed', 'changed', 'changed', 'changed']);
  assert.deepEqual(got.map((g) => g.sentence), ['same.txt', 'more.txt', 'less.txt', 'link.txt'].map((n) => changed(n, w.when)));
  assert.deepEqual(got.map((g) => g.note), got.map((g) => `NOTE: ${g.sentence}${TAIL}`));
});

test('a live size that differs from the frozen one is changed without a read: a 3 GB sparse file could not be read whole', async () => {
  const w = await frozen([['big', 'big.txt', 'abcd\n']]);
  truncateSync(w.at('big'), 3e9);
  assert.deepEqual((await look(w)).map((g) => g.state), ['changed']);
});

test('gone: the file, or its whole folder, is not there; the path is shown and there is no Reuse tail', async () => {
  const w = await frozen([['a', 'a.txt', 'alpha\n'], ['b', 'b.txt', 'beta\n']]);
  rmSync(w.at('a'));
  rmSync(dirname(w.at('b')), { recursive: true });
  const got = await look(w);
  assert.deepEqual(got.map((g) => g.sentence), [gone('a.txt', w.at('a'), w.when), gone('b.txt', w.at('b'), w.when)]);
  assert.deepEqual(got.map((g) => g.note), got.map((g) => `NOTE: ${g.sentence}`));
});

test('unreadable: chmod 000, a directory at the path, a FIFO at the path (returns at once)', async () => {
  const w = await frozen([['mode', 'mode.txt', 'a\n'], ['dir', 'dir.txt', 'b\n'], ['fifo', 'fifo.txt', 'c\n']]);
  chmodSync(w.at('mode'), 0o000);
  rmSync(w.at('dir')); mkdirSync(w.at('dir'));
  rmSync(w.at('fifo')); execFileSync('mkfifo', [w.at('fifo')]);
  const t0 = Date.now();
  const got = await look(w);
  assert.ok(Date.now() - t0 < 2000);
  chmodSync(w.at('mode'), 0o600);
  assert.deepEqual(got.map((g) => g.sentence), ['mode.txt', 'dir.txt', 'fifo.txt'].map(unread));
  assert.deepEqual(got.map((g) => g.note), got.map((g) => `NOTE: ${g.sentence}`));
});

test('two inputs with one file name: the changed and the unchecked sentences show the full path, also when only one changed; gone keeps name and path', async () => {
  const w = await frozen([['jan', 'sales.csv', 'a\n'], ['feb', 'sales.csv', 'b\n'], ['solo', 'solo.txt', 'c\n']]);
  writeFileSync(w.at('feb'), 'B\n');
  writeFileSync(w.at('solo'), 'C\n');
  assert.deepEqual((await look(w)).map((g) => g.sentence), [changed(w.at('feb'), w.when), changed('solo.txt', w.when)]);
  writeFileSync(w.at('solo'), 'c\n');
  rmSync(w.at('feb')); mkdirSync(w.at('feb'));
  assert.deepEqual((await look(w)).map((g) => g.sentence), [unread(w.at('feb'))]);
  rmSync(w.at('feb'), { recursive: true });
  assert.deepEqual((await look(w)).map((g) => g.sentence), [gone('sales.csv', w.at('feb'), w.when)]);
});

test('never "same" without the facts: no absolute path, two paths, no spec, no recorded hash or size, a copy time that cannot be read', async () => {
  const one = async () => frozen([['a', 'a.txt', 'alpha\n']]);
  const said = async (w) => (await look(w)).map((g) => g.sentence);
  let w = await one(); w.spec = { inputs: [] }; assert.deepEqual(await said(w), [unread('a.txt')]);
  w = await one(); w.spec = null; assert.deepEqual(await said(w), [unread('a.txt')]);
  w = await one(); w.spec = { inputs: [{ label: 'a', value: 'a.txt' }] }; assert.deepEqual(await said(w), [unread('a.txt')]);
  w = await one(); w.spec = { inputs: [...w.spec.inputs, ...w.spec.inputs] }; assert.deepEqual(await said(w), [unread('a.txt')]);
  w = await one(); w.edit((m) => { delete m.inputs[0].sha256; }); assert.deepEqual(await said(w), [unread('a.txt')]);
  w = await one(); w.edit((m) => { delete m.files; }); assert.deepEqual(await said(w), [unread('a.txt')]);
  w = await one(); w.edit((m) => { m.fetchedAt = 'garbage'; }); assert.deepEqual(await said(w), [unread('a.txt')]);
});

test('web, ticket and mcp rows are not looked at; a repo record says nothing', async () => {
  const w = await frozen([['a', 'a.txt', 'alpha\n']]);
  w.edit((m) => {
    m.inputs.push({ label: 'web', rel: 'input/w.txt', sha256: 'x', url: 'https://example.invalid/p' });
    m.inputs.push({ label: 'ticket', rel: 'input/t.txt', sha256: 'x', ticket: { number: 1 } });
    m.inputs.push({ label: 'mcp', rel: 'input/m.txt', sha256: 'x', mcp: { server: 's' } });
  });
  assert.deepEqual(await look(w), []);
  writeFileSync(w.at('a'), 'other\n');
  assert.equal((await look(w)).length, 1);
  w.edit((m) => { m.kind = 'repo'; });
  assert.deepEqual(await look(w), []);
});

// ------------------------------------------------------------------ answerReviewDoor writes the field, and only on an honoured accept
test('answerReviewDoor: inputChanged lands on an honoured accept only; empty means no field; pause and rerun never carry it', async () => {
  const events = [{ type: 'review-door', outcome: 'green', ts: '2026-12-01T10:00:00.000Z', seq: 1 }];
  const answer = async (decision, inputChanged) => {
    const got = [];
    const r = await answerReviewDoor({
      job: {}, workdir: tmp(), events, decision, ...(decision === 'rerun' ? { text: 'again' } : {}), ...(inputChanged === undefined ? {} : { inputChanged }),
      now: () => Date.parse('2026-12-02T10:00:00.000Z'), emit: (type, data) => got.push({ type, ...data }),
    });
    assert.ok(r.ok, JSON.stringify(r.reds));
    return got[0];
  };
  assert.deepEqual((await answer('accept', ['one', 'two'])).inputChanged, ['one', 'two']);
  assert.equal('inputChanged' in (await answer('accept', [])), false);
  assert.equal('inputChanged' in (await answer('accept', undefined)), false);
  assert.equal('inputChanged' in (await answer('pause', ['one'])), false);
  assert.equal('inputChanged' in (await answer('rerun', ['one'])), false);
});

// ------------------------------------------------------------------ the real engine: a green run waiting at its door
const DRAFT = '# Changelog\n\n## [0.55.0] - 2026-11-04\n\n- first\n';
const EDITED = '# Changelog\n\n## [0.56.0] - 2026-11-10\n\n- second\n';
const specFor = (file) => ({
  schema: 'job-v1', job: 'newest-release', description: 'changed-input fixture.', provider: 'anthropic-api',
  cadence: { unit: 'day', every: 1 }, budgetUsd: 2, maxWallMs: 1_800_000, writeScope: ['output/'],
  goal: 'Quote the newest release heading of the changelog.', verdictType: 'soft-green', escalation: { mode: 'decision-ready' },
  jobLines: [{ n: 1, text: 'Quote the newest release heading', rule: '' }],
  inputs: [{ n: 1, label: 'changelog', value: file }],
  closeDecl: {
    genre: 'TEXT', lang: 'text',
    stages: [
      { name: 'changed-from-seed', kind: 'files-changed', params: { requireNonEmpty: true, allowPrefixes: ['output/'] } },
      { name: 'line-1-newest-release', kind: 'rubric-step', fromLine: [1], params: { step: 1, parts: [{ text: 'Quote the newest release heading', class: 'fact', source: 'changelog', facts: [{ name: 'version', shape: 'phrase', phrase: '0.55.0' }] }] } },
    ],
  },
});
const filesUnder = (dir) => Object.fromEntries(readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
  .map((e) => { const p = join(e.parentPath, e.name); return [p.slice(dir.length), sha(readFileSync(p))]; }).sort());

async function greenWorld() {
  const dir = tmp('ci-run-');
  const file = join(dir, 'CHANGELOG.md'); writeFileSync(file, DRAFT);
  const dest = join(dir, 'out'); mkdirSync(dest);
  const spec = specFor(file);
  const specPath = join(dir, 'resolved-spec.json'); writeFileSync(specPath, `${JSON.stringify(spec, null, 2)}\n`);
  const prep = await proveRubricInputs({ inputs: spec.inputs, into: join(dir, 'source-seed'), destination: dest });
  assert.ok(prep.ok, prep.error);
  const tree = prep.prep.tree;
  const script = () => scriptedProvider([
    { text: 'input/CHANGELOG.md holds the changelog' },
    { text: JSON.stringify({ schema: 'plan-v1', steps: [{ id: 'line-1', action: 'Write output/steps/1.json', tools: ['write'], rounds: 6, target: 'output/steps/1.json', exit: [{ type: 'tree-changed', scope: 'output/**' }, { type: 'check-passes', name: 'line-1-newest-release' }] }] }) },
    { toolCalls: [{ id: 't1', name: 'shell_write', arguments: { path: join(tree, 'output', 'steps', '1.json'), content: `${JSON.stringify({ results: [{ quote: '## [0.55.0] - 2026-11-04', values: {} }] })}\n` } }] },
    { text: 'wrote' },
  ]);
  const home = tmp('ci-home-');
  /** @type {string[]} */ const lines = [];
  const io = { provider: script(), env: {}, out: (s) => lines.push(String(s)), err: (s) => lines.push(String(s)), runlistHome: home };
  const rc = await main(['--spec', specPath, '--approve', jobSpecHash(spec), '--review-door'], io);
  assert.equal(rc, 0, lines.join('\n'));
  const row = readRunList({ home }).rows[0];
  const read = () => readSpine(row.spine, 'view').records;
  assert.ok(doorWaiting(read()), lines.join('\n'));
  const run = async (args, provider = scriptedProvider([])) => {
    lines.length = 0; io.provider = provider;
    const code = await main(['--spec', specPath, '--door', row.spine, ...args], io);
    return { code, text: lines.join('\n'), provider };
  };
  const door = (decision, provider, extra = []) => run(['--decide', decision, '--approve', jobSpecHash(spec), ...extra], provider);
  const preview = () => run([]);
  const clock = () => Date.parse(read().at(-1).ts) + 60_000;
  const detail = (later = 0) => getRunDetail(row.runid, { home, now: () => clock() + later });
  const when = stamp(JSON.parse(readFileSync(join(dir, 'source-seed', 'source.json'), 'utf8')).fetchedAt);
  return { dir, file, dest, tree, row, read, door, preview, detail, script, when };
}
const decisionOf = (w) => w.read().findLast((e) => e.type === 'door-decision');
const doorPart = (d) => d.parts.find((p) => p.kind === 'door');

test('a waiting run: the panel detail and the door preview carry the NOTE line; Accept records the bare sentence, spends nothing, touches no delivered file; then code looks no more', async () => {
  const w = await greenWorld();
  assert.equal('changedInput' in w.detail(), false, 'unchanged: no field');
  assert.equal((await w.preview()).text.includes('NOTE: The file'), false);
  writeFileSync(w.file, EDITED);
  const sentence = changed('CHANGELOG.md', w.when);
  const note = `NOTE: ${sentence}${TAIL}`;
  assert.equal(w.detail().accept, true);
  assert.deepEqual(w.detail().changedInput, [note]);
  assert.equal(JSON.stringify(w.detail(3_600_000)), JSON.stringify(w.detail()), 'a later look at a waiting run reads the same, so an open page does not redraw');
  assert.equal(doorPart(w.detail()).doorView.changed, undefined, 'nothing in the Audit before the accept');
  const p = await w.preview();
  assert.ok(p.text.split('\n').includes(note), p.text);
  const delivered = filesUnder(w.dest);
  assert.ok(Object.keys(delivered).length > 0);
  const status = w.detail().status;
  const head = doorPart(w.detail()).doorView.head;
  const before = w.read().length;
  const a = await w.door('accept');
  assert.equal(a.code, 0, a.text);
  assert.equal(a.provider.calls.length, 0);
  assert.ok(a.text.split('\n').includes(note), a.text);
  assert.deepEqual(decisionOf(w).inputChanged, [sentence]);
  assert.deepEqual(w.read().slice(before).map((e) => e.type).filter((t) => t !== 'door-decision' && t !== 'work-committed'), [], 'no new record type');
  assert.deepEqual(filesUnder(w.dest), delivered);
  const d = w.detail();
  assert.equal(d.accept, false);
  assert.equal('changedInput' in d, false);
  assert.deepEqual(doorPart(d).doorView.changed, [sentence]);
  assert.equal(doorPart(d).doorView.head !== head, true);
  assert.equal(doorPart(d).doorView.head, 'you accepted');
  assert.deepEqual(d.status, status);
  assert.equal((await w.preview()).text.includes('NOTE: The file'), false, 'answered: not looked at again');
});

test('an untouched file leaves the accept record without the field', async () => {
  const w = await greenWorld();
  const a = await w.door('accept');
  assert.equal(a.code, 0, a.text);
  assert.equal('inputChanged' in decisionOf(w), false);
  assert.equal(doorPart(w.detail()).doorView.changed, undefined);
});

test('a refused accept, a pause and a rerun write no field', async () => {
  const w = await greenWorld();
  writeFileSync(w.file, EDITED);
  const p = await w.door('pause');
  assert.equal(p.code, 0, p.text);
  assert.equal('inputChanged' in decisionOf(w), false);
  writeFileSync(join(w.tree, 'stray.txt'), 'outside output/\n');
  const a = await w.door('accept');
  assert.notEqual(a.code, 0, a.text);
  assert.equal(decisionOf(w).honoured, false);
  assert.equal('inputChanged' in decisionOf(w), false);
  rmSync(join(w.tree, 'stray.txt'));
  const r = await w.door('rerun', w.script(), ['--text', 'again']);
  assert.equal(r.code, 0, r.text);
  const rerun = w.read().find((e) => e.type === 'door-decision' && e.decision === 'rerun');
  assert.equal(rerun.honoured, true);
  assert.equal('inputChanged' in rerun, false);
});

// ------------------------------------------------------------------ the page
const PAGE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'panel', 'index.html'), 'utf8');
const src = (name) => {
  const start = PAGE.indexOf(`function ${name}(`);
  assert.ok(start >= 0, name);
  let depth = 0; let i = PAGE.indexOf('{', start);
  for (; i < PAGE.length; i += 1) { if (PAGE[i] === '{') depth += 1; else if (PAGE[i] === '}') { depth -= 1; if (depth === 0) break; } }
  return PAGE.slice(start, i + 1);
};
const ESC = src('escapeXml');
const NOTES = ['NOTE: The file a<b>.txt has changed. These results are from the copy taken at 12/24 10:00. To use the new file, press Reuse workflow.', 'NOTE: The file b.txt could not be checked for changes.'];
const DOOR = { head: 'waiting for you', ask: 'what now?' };

test('page, Result tab: each NOTE line sits above the buttons, escaped; with none the card is byte for byte what it was', () => {
  const f = new Function(`${ESC}\n${src('changedInputHtml')}\n${src('resultDoorHtml')}\nreturn resultDoorHtml;`)();
  const h = f(DOOR, NOTES);
  assert.equal([...h.matchAll(/class="changed-input" data-testid="result-changed-input"/g)].length, 2);
  assert.ok(h.includes('a&lt;b&gt;.txt'));
  assert.ok(h.lastIndexOf('result-changed-input') < h.indexOf('data-testid="result-accept"'));
  assert.equal(f(DOOR, undefined), f(DOOR, []));
  assert.equal(f(DOOR, undefined).includes('changed-input'), false);
  // both tabs hand the lines over
  assert.equal([...PAGE.matchAll(/resultDoorHtml\((?:data|rd)\.door, detail(?: && detail)?\.changedInput, detail(?: && detail)?\.acceptRefusal\)/g)].length, [...PAGE.matchAll(/resultDoorHtml\((?:data|rd)\.door/g)].length);
});

test('page, Run tab: the NOTE lines sit above the action buttons; with none the bar is byte for byte what it was', () => {
  const bar = { innerHTML: '', hidden: false, querySelector: () => null };
  const f = new Function('document', `var stopAsked = {};\n${ESC}\n${src('changedInputHtml')}\n${src('renderRunActions')}\nreturn renderRunActions;`)({ getElementById: () => bar });
  const detail = { runid: 'r', live: false, accept: true, ended: null };
  f(detail);
  const plain = bar.innerHTML;
  f({ ...detail, changedInput: NOTES });
  assert.equal([...bar.innerHTML.matchAll(/class="changed-input" data-testid="run-changed-input"/g)].length, 2);
  assert.ok(bar.innerHTML.lastIndexOf('run-changed-input') < bar.innerHTML.indexOf('btn-accept-run'));
  assert.ok(bar.innerHTML.endsWith(plain));
  f(detail);
  assert.equal(bar.innerHTML, plain);
});

test('page, Audit: one grey line per sentence at the door part, the sentence alone; CSS: bold, red, wraps', () => {
  const f = new Function(`${ESC}\nfunction auditTimeCellHtml(){ return ""; }\n${src('doorTableHtml')}\nreturn doorTableHtml;`)();
  const rows = [{ path: 'output/x', text: 'you accepted', time: null }];
  const h = f({ doorView: { rows, changed: ['The file a<b> has changed. These results are from the copy taken at 12/24 10:00.'] } });
  assert.match(h, /<div class="hint" data-testid="audit-input-changed">The file a&lt;b&gt; has changed\. These results are from the copy taken at 12\/24 10:00\.<\/div>$/);
  assert.equal(h.includes('NOTE:'), false);
  assert.equal(f({ doorView: { rows } }).includes('audit-input-changed'), false);
  const css = /\.changed-input\{([^}]*)\}/.exec(PAGE)?.[1] ?? '';
  for (const part of ['font-weight:700', 'color:var(--red)', 'overflow-wrap:anywhere']) assert.ok(css.includes(part), part);
});

// ------------------------------------------------------------------ an OPEN page: a file edited while the page is on screen (no reload)
const HEAD = { head: 'waiting for you', ask: 'what now?' };
const NOTE = ['NOTE: The file a.txt has changed. To use the new file, press Reuse workflow.'];
const waiting = (extra = {}) => ({ runid: 'r1', glyph: '✓', status: { word: 'passed' }, live: false, accept: true, ended: null, hasResult: true, ...extra });

/** the page's own selection, poll, Run-tab and Result-tab functions over a fake document, server and clock. `renderRun` is cut to its two calls that draw a NOTE. */
function openPage(first) {
  const server = { detail: first };
  const clock = { now: 1_000_000 };
  const fetched = [];
  const paints = { run: 0, result: 0 };
  const els = {};
  const make = (id) => {
    let html = ''; let kids = {};
    return {
      hidden: false, textContent: '', scrollTop: 0, classList: { remove() {}, add() {} },
      get innerHTML() { return html; },
      set innerHTML(v) { html = v; kids = {}; if (id === 'run-actions') paints.run += 1; if (id === 'result-body' && v) paints.result += 1; },
      querySelector(q) {
        if (q === '#result-rerun-text' && html.includes('id="result-rerun-text"')) return (kids.text ??= { value: '' });
        if (q.startsWith('#result-rerun-box') && html.includes('id="result-rerun-box"')) {
          kids.box ??= { hidden: true };
          return q.includes(':not([hidden])') && kids.box.hidden ? null : kids.box;
        }
        if (q === '[data-testid="result-rerun"]') return (kids.go ??= { disabled: true });
        return null;
      },
      querySelectorAll: () => [],
      insertAdjacentHTML(_where, more) { html += more; },
      getAttribute: () => 'false', click() {},
    };
  };
  // the right pane's folds: every redraw of the run rebuilds them closed (one <details> starts open, as a failed item does)
  const pane = { scrollTop: 0, toggles: [], details: [] };
  const rebuild = (ids = ['audit-checks-toggle', 'audit-part-toggle-0', 'audit-part-toggle-1'], folds = [false, true, false]) => {
    pane.toggles = ids.map((id) => ({ open: false, click() { this.open = !this.open; }, getAttribute: () => id }));
    pane.details = folds.map((open) => ({ open }));
  };
  pane.querySelectorAll = (q) => (q === 'details' ? pane.details : pane.toggles.filter((t) => t.open));
  pane.querySelector = (q) => pane.toggles.find((t) => q === `[data-testid="${t.getAttribute()}"][aria-expanded="false"]` && !t.open) ?? null;
  els['right-pane-body'] = pane;
  const document = { hidden: false, getElementById: (id) => (els[id] ??= make(id)) };
  const getJSON = (url) => {
    fetched.push(url);
    if (url === '/api/runs') return Promise.resolve({ runs: [{ runid: 'r1', glyph: server.detail.glyph, status: server.detail.status }] });
    if (url.endsWith('/result')) return Promise.resolve({ runid: 'r1', kind: 'rubric', door: HEAD });
    if (url.endsWith('/grid')) return Promise.reject(new Error('404'));
    if (url === '/api/runs/r1') return Promise.resolve(structuredClone(server.detail));
    return Promise.resolve({});
  };
  const fns = ['escapeXml', 'changedInputHtml', 'renderRunActions', 'resultDoorHtml', 'syncResultTab', 'clearResult', 'loadResult', 'renderResult', 'paintResultBody',
    'resultTabShown', 'statusSigOf', 'selectRun', 'sig', 'withScrollPreserved', 'refreshRunsList', 'refreshOpenRun', 'pollTick', 'acceptDoor'].map(src).join('\n');
  // every page-level `var` the functions read is declared as the page declares it
  const vars = [...PAGE.matchAll(/^ {2}var (currentRunid|selectToken|runIsLive|openRefetches|lastOpenFetchAt|openStatusSig|resultDetail|resultData|lastRunDetailSig|lastRunsListRefreshAt|lastRunsPayloadSig|lastRunsSig|pollFailStreak|POLL_MS|RUNS_LIST_POLL_MS)\b[^;\n]*;/gm)].map((m) => m[0]).join('\n');
  const authorPost = () => Promise.resolve(server.reply);
  const page = new Function('document', 'getJSON', 'Date', 'rebuild', 'authorPost', `var PW = { refusedNoReason: 'no reason given', noReply: 'no reply' };
    ${vars}
    var stopAsked = {}, resultGrid = null, gridUi = {}, gridRowData = {}, lastLegDividers = [], lastJobToolsList = null, runsFilterBar = { refresh(){} };
    function hideImportView(){} function clearSelection(){} function paintRunsList(){} function renderAudit(){} function renderJob(){} function paintOnline(){} function setRunsData(){} function tickSince(){}
    function resultHeadHtml(){ return ""; } function resultField(){ return ""; } function wireResultDoor(){} function rubricResultHtml(data, detail, door){ return door; }
    function renderRun(detail){ rebuild(); renderRunActions(detail); syncResultTab(detail); }
    ${fns}
    return { selectRun: selectRun, pollTick: pollTick, acceptDoor: acceptDoor };`)(document, getJSON, { now: () => clock.now }, rebuild, authorPost);
  const settle = () => new Promise((r) => setTimeout(r, 1));
  return {
    server, paints, els, pane,
    openFolds: () => ({ toggles: pane.toggles.filter((t) => t.open).map((t) => t.getAttribute()), details: pane.details.map((d) => d.open) }),
    detailFetches: () => fetched.filter((u) => u === '/api/runs/r1').length,
    /** press Accept on one tab; `server.reply` is what the accept route answers. Returns the button. */
    async press(hostId) {
      const btn = { disabled: false };
      page.acceptDoor(server.detail, btn, document.getElementById(hostId));
      await settle();
      return btn;
    },
    count: (id, testid) => (els[id]?.innerHTML ?? '').split(`data-testid="${testid}"`).length - 1,
    async open() { page.selectRun('r1'); await settle(); },
    /** `ms` of the page's own 2 s poll */
    async wait(ms) { for (let t = 0; t < ms; t += 2000) { clock.now += 2000; page.pollTick(); await settle(); } },
    noteOn: (id, testid) => (els[id]?.innerHTML ?? '').includes(`data-testid="${testid}"`),
  };
}
const bothNotes = (p) => ({ run: p.noteOn('run-actions', 'run-changed-input'), result: p.noteOn('result-body', 'result-changed-input') });

test('page, open: the harness cuts renderRun to calls the real renderRun makes', () => {
  for (const call of ['renderRunActions(detail);', 'syncResultTab(detail);']) assert.ok(src('renderRun').includes(call), call);
});

test('page, open: a file changed while a run waits for Accept: the NOTE appears on both tabs without a reload; typed rerun words stay', async () => {
  const p = openPage(waiting());
  await p.open();
  assert.deepEqual(bothNotes(p), { run: false, result: false });
  assert.ok(p.noteOn('result-body', 'result-accept'), 'the Result tab has drawn its door');
  const body = p.els['result-body'];
  body.querySelector('#result-rerun-text').value = 'only morning flights';
  body.querySelector('#result-rerun-box').hidden = false;
  p.server.detail = waiting({ changedInput: NOTE });
  await p.wait(12_000);
  assert.deepEqual(bothNotes(p), { run: true, result: true });
  assert.equal(body.querySelector('#result-rerun-text').value, 'only morning flights');
  assert.equal(body.querySelector('#result-rerun-box').hidden, false);
});

test('page, open: a run that ENDS into waiting while open is watched the same way', async () => {
  const p = openPage({ runid: 'r1', glyph: '▶', status: { word: 'running' }, live: true, accept: false, ended: null, hasResult: false });
  await p.open();
  p.server.detail = waiting();
  await p.wait(2_000);
  p.server.detail = waiting({ changedInput: NOTE });
  await p.wait(12_000);
  assert.equal(p.noteOn('run-actions', 'run-changed-input'), true);
});

test('page, open: a refetch that changed nothing draws nothing, and after Accept the refetch stops', async () => {
  const p = openPage(waiting());
  await p.open();
  const before = { ...p.paints };
  await p.wait(30_000);
  assert.deepEqual(p.paints, before);
  assert.equal(p.detailFetches(), 1 + 3, 'once per list cadence, not once per 2 s tick');
  p.server.detail = waiting({ accept: false });
  await p.wait(10_000);
  const after = p.detailFetches();
  await p.wait(60_000);
  assert.equal(p.detailFetches(), after);
});

test('page, open (control): a scheduled job\'s finished run was already refetched, and shows the NOTE', async () => {
  const p = openPage(waiting({ schedule: { scheduled: true } }));
  await p.open();
  p.server.detail = waiting({ schedule: { scheduled: true }, changedInput: NOTE });
  await p.wait(12_000);
  assert.deepEqual(bothNotes(p), { run: true, result: true });
});

test('page, open: the redraw that brings the NOTE keeps the folds the person had open', async () => {
  const p = openPage(waiting());
  await p.open();
  p.pane.toggles[2].click();
  p.pane.details[2].open = true;
  p.server.detail = waiting({ changedInput: NOTE });
  await p.wait(12_000);
  assert.deepEqual(bothNotes(p), { run: true, result: true });
  assert.deepEqual(p.openFolds(), { toggles: ['audit-part-toggle-1'], details: [false, true, true] });
});

test('page, open: a RUNNING run\'s redraw reopens nothing, as before', async () => {
  const live = { runid: 'r1', glyph: '▶', status: { word: 'running' }, live: true, accept: false, ended: null, hasResult: false };
  const p = openPage(live);
  await p.open();
  p.pane.toggles[2].click();
  p.pane.details[2].open = true;
  p.server.detail = { ...live, spentUsd: 1 };
  await p.wait(2_000);
  assert.deepEqual(p.openFolds(), { toggles: [], details: [false, true, false] });
});

// ------------------------------------------------------------------ the reason of a refused Accept stays on the page (F462)
const LOG = '/x/run.log';
const questionsFor = (file) => (n) => stageQuestionsByName(specFor(file)).get(n) ?? null;
const refusedOf = (w) => w.read().filter((e) => e.type === 'door-decision' && e.decision === 'accept' && e.honoured === false);
/** a stray file outside output/: the files-changed stage says no */
const strayIn = (w, name = 'stray.txt') => writeFileSync(join(w.tree, name), 'outside output/\n');
/** the delivered step file now quotes a line that is not the newest release: the rubric stage says no */
const breakQuote = (w) => writeFileSync(join(w.tree, 'output', 'steps', '1.json'), `${JSON.stringify({ results: [{ quote: '## [9.9.9] - 2030-01-01', values: {} }] })}\n`);

for (const [label, breakIt] of [['one failed check', breakQuote], ['files changed outside', (w) => strayIn(w)]]) {
  test(`refused Accept (${label}): ONE record with the failed stages; the log road and the record road word it the same; the detail carries time then sentence`, async () => {
    const w = await greenWorld();
    assert.equal('acceptRefusal' in w.detail(), false, 'nothing refused yet');
    breakIt(w);
    const before = w.read().length;
    const a = await w.door('accept');
    assert.notEqual(a.code, 0, a.text);
    assert.deepEqual(w.read().slice(before).map((e) => e.type), ['door-decision'], 'one record, no new type');
    const rec = refusedOf(w)[0];
    assert.ok(Array.isArray(rec.stages) && rec.stages.length >= 1, JSON.stringify(rec));
    assert.ok(rec.stages.includes(rec.stage), 'the old field stays');
    assert.equal(rec.reason, 'the tree moved under the signer');
    const fromLog = engineRefusalWords(a.text, 'accept', LOG, questionsFor(w.file));
    assert.equal(w.detail().acceptRefusal, `${dateTimeWords(Date.parse(rec.ts))} · ${fromLog}`);
    assert.match(fromLog, /^Accept did not go through: .*Nothing was recorded\.$/);
    if (label === 'files changed outside') {
      assert.deepEqual(rec.outside, { n: 1, prefixes: 'output/', files: ['stray.txt'] });
      assert.equal(fromLog, 'Accept did not go through: a file changed outside output/: stray.txt. Nothing was recorded.');
    } else {
      assert.equal('outside' in rec, false);
      assert.equal(fromLog, `Accept did not go through: the check "${questionsFor(w.file)('line-1-newest-release')}" said no. Nothing was recorded.`);
    }
    process.stdout.write(`# SENTENCE ${label}: ${w.detail().acceptRefusal}\n`);
  });
}

test('the outside file names on the record are masked like every other recorded text', async () => {
  const w = await greenWorld();
  const key = 'AKIAIOSFODNN7EXAMPLE';
  strayIn(w, `${key}.txt`);
  assert.notEqual((await w.door('accept')).code, 0);
  assert.equal(JSON.stringify(refusedOf(w)[0]).includes(key), false);
  assert.equal(w.detail().acceptRefusal.includes(key), false);
});

test('the detail has the refusal only while the run waits: a pause keeps it, an accept drops it', async () => {
  const w = await greenWorld();
  strayIn(w);
  assert.notEqual((await w.door('accept')).code, 0);
  assert.equal((await w.door('pause')).code, 0);
  assert.match(w.detail().acceptRefusal, /stray\.txt/);
  assert.equal('acceptRefusal' in w.detail(61 * 86_400_000), false, 'the door expired: not waiting');
  rmSync(join(w.tree, 'stray.txt'));
  const a = await w.door('accept');
  assert.equal(a.code, 0, a.text);
  assert.equal('acceptRefusal' in w.detail(), false);
});

test('doorRefusal: the newest refused accept after the latest door; cleared by an honoured accept or rerun, not by a pause', () => {
  const { doorRefusal } = reviewdoor;
  const door = { type: 'review-door', ts: '2026-12-01T10:00:00.000Z' };
  const no = (stage) => ({ type: 'door-decision', decision: 'accept', honoured: false, stage });
  const yes = (decision) => ({ type: 'door-decision', decision, honoured: true });
  assert.equal(doorRefusal([]), null);
  assert.equal(doorRefusal([no('a')]), null, 'no door');
  assert.equal(doorRefusal([door]), null);
  assert.equal(doorRefusal([door, no('a'), no('b')]).stage, 'b', 'newest wins');
  assert.equal(doorRefusal([door, no('a'), yes('pause')]).stage, 'a');
  assert.equal(doorRefusal([door, no('a'), yes('accept')]), null);
  assert.equal(doorRefusal([door, no('a'), yes('rerun')]), null);
  assert.equal(doorRefusal([door, no('a'), door]), null, 'a refusal before a newer door');
});

test('an old-shape record (no stages field) is worded from its stage; with no nameable reason it says the fixed sentence, never a code', async () => {
  const home = keysHome();
  const spec = { ...specFor('/nowhere/CHANGELOG.md'), job: 'old-shape' };
  const run = makeRun(home, { runid: 'o1', spec, outcome: 'green' });
  const add = (r) => appendFileSync(run.spine, `${JSON.stringify(r)}\n`);
  const ts = new Date().toISOString();
  const detail = () => getRunDetail('o1', { home });
  add({ type: 'review-door', outcome: 'green', ts, seq: 20 });
  add({ type: 'door-decision', decision: 'accept', honoured: false, stage: 'line-1-newest-release', reason: 'x', ts, seq: 21 });
  assert.equal(detail().acceptRefusal, `${dateTimeWords(Date.parse(ts))} · Accept did not go through: the check "${questionsFor('/x')('line-1-newest-release')}" said no. Nothing was recorded.`);
  add({ type: 'door-decision', decision: 'accept', honoured: false, stage: null, reason: 'x', ts, seq: 22 });
  assert.equal(detail().acceptRefusal, `${dateTimeWords(Date.parse(ts))} · Accept did not go through. Nothing was recorded. The details are in ${run.out}/run.log.`);
});

test('the accept route says `recorded` only when a refused record newer than the click is on the spine', async () => {
  const home = keysHome();
  const spec = specOf({ job: 'acc-job', files: true });
  const run = makeRun(home, { runid: 'a1', spec, outcome: 'green' });
  const add = (r) => appendFileSync(run.spine, `${JSON.stringify(r)}\n`);
  const refusal = { type: 'door-decision', decision: 'accept', honoured: false, stage: 'suite-green', ts: new Date().toISOString(), seq: 21 };
  add({ type: 'review-door', outcome: 'green', ts: new Date().toISOString(), seq: 20 });
  add(refusal);
  let records = false;
  const spawnFn = () => {
    const handlers = {};
    if (records) add(refusal);
    const child = { unref() {}, once(ev, h) { handlers[ev] = h; return child; } };
    setImmediate(() => handlers.exit?.(2));
    return child;
  };
  const p = await panel({ home, spawnFn });
  const old = await p.post('/api/runs/a1/accept', {});
  assert.equal(old.status, 409);
  assert.equal(old.body.recorded, false, 'an older refusal is not this click');
  records = true;
  assert.equal((await p.post('/api/runs/a1/accept', {})).body.recorded, true);
});

const REFUSED = '12/26 10:00 · Accept did not go through: a file changed outside output/: a<b>.txt. Nothing was recorded.';
const onceEach = (p) => ({
  run: p.count('run-actions', 'run-accept-refused'), result: p.count('result-body', 'result-accept-refused'),
  appended: p.count('run-actions', 'accept-err') + p.count('result-body', 'accept-err'),
});

test('page: a refused and recorded Accept appends nothing; the line is drawn once on each tab, escaped, above Accept, and survives later refetches', async () => {
  const p = openPage(waiting());
  await p.open();
  p.server.reply = { status: 409, body: { ok: false, error: 'raw route words', recorded: true } };
  p.server.detail = waiting({ acceptRefusal: REFUSED });
  const btn = await p.press('run-actions');
  assert.equal(btn.disabled, false);
  assert.deepEqual(onceEach(p), { run: 1, result: 1, appended: 0 });
  p.server.detail = waiting({ acceptRefusal: REFUSED, changedInput: NOTE });
  await p.wait(12_000);
  assert.deepEqual(onceEach(p), { run: 1, result: 1, appended: 0 });
  for (const [id, button] of [['run-actions', 'btn-accept-run'], ['result-body', 'result-accept']]) {
    const h = p.els[id].innerHTML;
    assert.ok(h.includes('a&lt;b&gt;.txt'), id);
    assert.ok(h.indexOf('accept-refused') < h.indexOf(`data-testid="${button}"`), id);
  }
});

test('page: an accept still going (202) that then refuses: the line appears on the next refetch', async () => {
  const p = openPage(waiting());
  await p.open();
  p.server.reply = { status: 202, body: { ok: true, pending: true, words: 'still re-checking' } };
  await p.press('run-actions');
  p.server.detail = waiting({ acceptRefusal: REFUSED });
  await p.wait(12_000);
  assert.deepEqual(onceEach(p), { run: 1, result: 1, appended: 0 });
});

test('page: an unrecorded refusal still shows its appended text', async () => {
  for (const [body, words] of [[{ ok: false, error: 'not waiting', recorded: false }, 'not waiting'], [{ ok: false }, 'no reason given']]) {
    const p = openPage(waiting());
    await p.open();
    p.server.reply = { status: 409, body };
    const btn = await p.press('run-actions');
    assert.equal(btn.disabled, false);
    assert.ok(p.els['run-actions'].innerHTML.endsWith(`<span class="resume-err" data-testid="accept-err">${words}</span>`), p.els['run-actions'].innerHTML);
  }
});
