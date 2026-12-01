// M21 am3 (copied from fwdloop v0.41.0): an input file's bytes are read by ONE decoder, `decodeInputBytes` (src/text.js): valid UTF-8 reads as UTF-8 (a BOM kept),
// anything else as Windows-1252, so a CSV saved by Excel keeps its "Café". The fixture is a REAL 1252 file (0xE9, 0xFC), not valid UTF-8. The hash stays on the BYTES.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, copyFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import * as text from '../src/text.js';
import { proveRubricInputs } from '../src/source.js';
import { readFrozenInputs, sha256Of, stepFileRel } from '../src/rubricstep.js';
import { runStage } from '../src/kinds.js';
import { readStageSheets, recordSheetShas } from '../src/sheetrun.js';
import { parseCsv, sheetTable } from '../src/csv.js';
import { namedFilesText, itemQuoteLine } from '../src/repocite.js';
import { createReadShim, readShimArm } from '../src/readshim.js';
import { gatedShellOptions } from '../src/tools.js';

const require = createRequire(import.meta.url);
const { createShellTools } = require('bare-agent/tools');
const HERE = dirname(fileURLToPath(import.meta.url));
const FIXTURE = join(HERE, 'fixtures', 'sheets', 'cp1252.csv');
/** @type {string[]} */
const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'decode1252-')); made.push(d); return d; };
const copy = () => { const f = join(tmp(), 'cafe.csv'); copyFileSync(FIXTURE, f); return f; };

async function freeze() {
  const into = join(tmp(), 'seed');
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'Sheet', value: copy() }], into });
  assert.equal(r.ok, true, JSON.stringify(r));
  if (!r.ok) throw new Error('unreachable');
  return { into, tree: r.prep.tree, seed: r.prep.manifest.seed };
}

test('the fixture really is Windows-1252, not UTF-8', () => {
  const b = readFileSync(FIXTURE);
  assert.ok(b.includes(0xe9));
  assert.throws(() => new TextDecoder('utf-8', { fatal: true }).decode(b));
});

test('decodeInputBytes: valid UTF-8 (BOM kept) is byte-identical to toString(utf8); anything else is Windows-1252', () => {
  const u = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from('Café,Zürich\n', 'utf8')]);
  assert.equal(text.decodeInputBytes(u), u.toString('utf8'));
  assert.equal(text.decodeInputBytes(u).charCodeAt(0), 0xfeff, 'the BOM is kept, not stripped');
  assert.equal(text.decodeInputBytes(readFileSync(FIXTURE)), 'name,city,amount\nCafé,Zürich,12\n');
});

test('the door accepts a Windows-1252 file (it was refused as not UTF-8); the hash is on the bytes; a NUL-byte file is still refused', async () => {
  const f = await freeze();
  const m = JSON.parse(readFileSync(join(f.into, 'source.json'), 'utf8'));
  assert.equal(m.inputs[0].sha256, sha256Of(readFileSync(FIXTURE)));
  const nul = join(tmp(), 'nul.txt'); writeFileSync(nul, Buffer.from([0x61, 0x00, 0x62]));
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'N', value: nul }], into: join(tmp(), 'seed') });
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /not a plain text file/);
});

test('readFrozenInputs reads the 1252 sheet as "Café"', async () => {
  const f = await freeze();
  const r = await readFrozenInputs(f.tree, ['Sheet']);
  assert.equal(r.ok, true);
  if (r.ok) assert.match(r.texts.Sheet, /Café,Zürich,12/);
});

test('the close-stage cite reads the 1252 input as "Café": a quote of it is found', async () => {
  const f = await freeze();
  mkdirSync(join(f.tree, 'output', 'steps'), { recursive: true });
  writeFileSync(join(f.tree, stepFileRel(1)), JSON.stringify({ text: 'One row.', cites: { Sheet: [{ claim: 'a cafe row', quote: 'Café,Zürich,12' }] } }));
  const cited = [{ text: 'quote the sheet', class: 'countable', check: 'cited', source: 'Sheet' }];
  const r = await runStage({ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: cited } }, { workdir: f.tree, seedRef: f.seed, gapKeep: '' });
  assert.equal(r.verdict, 'green', JSON.stringify(r.gapLines));
});

test('sheetrun: the run start and the close read ONE table (same cells, same tableSha) from the 1252 sheet', async () => {
  const f = await freeze();
  const closeDecl = { stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [{ text: 't', class: 'sheet', checks: [{ table: 'Sheet' }] }] } }] };
  const rec = await recordSheetShas({ into: f.into, closeDecl });
  assert.equal(rec.ok !== false, true, JSON.stringify(rec));
  const manifest = JSON.parse(readFileSync(join(f.into, 'source.json'), 'utf8'));
  const row = manifest.inputs.find((/** @type {any} */ r) => r.label === 'Sheet');
  const want = sheetTable(parseCsv('name,city,amount\nCafé,Zürich,12\n'));
  assert.deepEqual(want.rows[0].cells, ['Café', 'Zürich', '12']);
  const read = await readStageSheets({ workdir: f.tree, recorded: manifest.inputs, params: { step: 1, parts: [{ class: 'sheet', checks: [{ table: 'Sheet' }] }] } });
  assert.equal(read.ok, true, JSON.stringify(read));
  if (read.ok) {
    assert.deepEqual(read.tables.Sheet, want, 'the close reads the same table the text decodes to');
    assert.equal(read.shas.Sheet, row.tableSha, 'the close table carries the sha recorded at the run start');
  }
  assert.match(String(row.tableSha), /^[0-9a-f]{64}$/);
});

test('repocite: the named file reads as "Café" and an item quote line is found in it', () => {
  const dir = tmp();
  execFileSync('git', ['init', '-q'], { cwd: dir });
  copyFileSync(FIXTURE, join(dir, 'c.csv'));
  execFileSync('git', ['add', 'c.csv'], { cwd: dir });
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'x'], { cwd: dir });
  const named = namedFilesText(dir, [{ file: 'c.csv' }]);
  assert.match(named.text, /Café,Zürich,12/);
  assert.equal(itemQuoteLine(dir, 'c.csv', 'Café,Zürich,12'), 2);
});

test('readshim: a stale-range serve of the 1252 file shows "Café"', () => {
  const dir = tmp();
  copyFileSync(FIXTURE, join(dir, 'c.csv'));
  const shim = createReadShim({ arm: readShimArm('cap') });
  const r = shim.serveStale({ file: join(dir, 'c.csv'), path: 'c.csv', startLine: 1, endLine: 1, detail: 'stale' });
  assert.match(r.text, /Café,Zürich,12/);
});

test('gatedShellOptions asks bare-agent to decode utf8-else-1252, and the REAL shell_read returns "Café"', async () => {
  const opts = gatedShellOptions({ allows: async () => true }, dirname(FIXTURE));
  assert.equal(/** @type {any} */ (opts).decode, 'utf8-else-1252');
  const read = createShellTools(opts).tools.find((/** @type {any} */ t) => t.name === 'shell_read');
  const out = await read.execute({ path: FIXTURE });
  assert.match(String(out), /Café,Zürich,12/);
});
