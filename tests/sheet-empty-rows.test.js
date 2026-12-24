// fwdloop M25 am1e item 3 and am1f (tag v0.47.0): a blank line between rows (or right after the header) is an empty row; a line break inside a quoted cell, a blank line before the header and trailing blank lines are
// not. The same words at draft and run. Old signed plans keep their checks and hash. A run looks at every sheet its checks read, at its start. $0, real bareguard.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tableSha, createRubric, rubricSha } from 'bareguard';
import { parseCsv, sheetTable } from '../src/csv.js';
import { tableCheckFailsOnInput } from '../src/sheetchecks.js';
import { buildSheetPart, sheetNumberedView } from '../src/sheetclaims.js';
import { buildStepSpec, gradeStep, stepFileRel } from '../src/rubricstep.js';
import { sheetPrompt } from '../src/sheetlook.js';
import { freezeSheets } from '../src/sheetrun.js';
import { proveRubricInputs } from '../src/source.js';
import { runStage, EXIT_STOP } from '../src/kinds.js';

const HERE = dirname(fileURLToPath(import.meta.url));
/** @type {string[]} */ const made = [];
after(() => { for (const d of made) rmSync(d, { recursive: true, force: true }); });
const tmp = () => { const d = mkdtempSync(join(tmpdir(), 'sheet-empty-')); made.push(d); return d; };
const tbl = (/** @type {string} */ s) => sheetTable(parseCsv(s));
const shape = (/** @type {string} */ s) => tbl(s).rows.map((r) => [r.rowNumber, r.cells.join('|')]);
const NONE = { id: 'e', rule: 'table', table: 's', op: 'noEmptyRows' };
const words = (/** @type {string} */ s) => tableCheckFailsOnInput(NONE, { s: tbl(s) })?.what ?? null;
const oneIn = (/** @type {string} */ table) => `Two tables detected in the sheet "${table}": row 3 is empty. A sheet holds one table. Delete the empty row, or put the second table on its own sheet.`;
const ONE = 'Two tables detected in the sheet "s": row 3 is empty. A sheet holds one table. Delete the empty row, or put the second table on its own sheet.';

test('a blank line between rows is an all-blank row at its own number; no other row number moves', () => {
  assert.deepEqual(shape('Id,Name\n1,x\n\n2,y\n'), [[2, '1|x'], [3, '|'], [4, '2|y']]);
  assert.deepEqual(shape('Id,Name\n\n1,x\n'), [[2, '|'], [3, '1|x']], 'right after the header');
  assert.deepEqual(shape('Id,Name\r\n1,x\r\n\r\n\r\n2,y\r\n'), [[2, '1|x'], [3, '|'], [4, '|'], [5, '2|y']]);
});

test('a line break in a quoted cell, a blank line before the header and trailing blank lines are no empty row', () => {
  assert.deepEqual(shape('Id,Name\n1,"a\n\nb"\n2,y\n'), [[2, '1|a\n\nb'], [5, '2|y']]);
  assert.deepEqual(shape('\n\nId,Name\n1,x\n'), [[4, '1|x']]);
  assert.deepEqual(shape('Id,Name\n1,x\n\n\n'), [[2, '1|x']]);
});

test('the empty-row sentence, one row and several, for a ,, row and a blank line alike', () => {
  assert.equal(words('Id,Name\n1,x\n\n2,y\n'), ONE);
  assert.equal(words('Id,Name\n1,x\n,\n2,y\n'), ONE);
  assert.equal(words('Id,Name\n1,x\n\n2,y\n\n3,z\n'), 'More than one table detected in the sheet "s": rows 3 and 5 are empty. A sheet holds one table. Delete the empty rows, or put each table on its own sheet.');
  assert.equal(words('Id,Name\n1,x\n\n2,y\n\n3,z\n,\n4,w\n'), 'More than one table detected in the sheet "s": rows 3, 5 and 7 are empty. A sheet holds one table. Delete the empty rows, or put each table on its own sheet.');
  assert.equal(words('Id,Name\n1,x\n2,y\n'), null);
});

test('the same sentence is the run gap, never raw bareguard code', async () => {
  const t = tbl('Id,Name\n1,x\n\n2,y\n');
  const params = { step: 1, parts: [buildSheetPart({ text: 't', checks: [{ ...NONE, id: 'l1d2', table: 's', covers: [], row: 'default' }] })] };
  const bytes = JSON.stringify({ text: 'x', claims: {} });
  const g = await gradeStep({ params, bytes, outputBytes: bytes, inputs: {}, tables: { s: t } }, { s: String(tableSha(t)) });
  assert.equal(g.verdict, 'red');
  assert.deepEqual(g.gapLines, [`line 1: ${ONE}`]);
});

test('the worker\'s row-numbered view keeps its bytes (built from the parsed rows) and no prompt carries anything new', async () => {
  const csv = 'Id,Name\n1,x\n\n2,y\n';
  const view = sheetNumberedView(csv, [1, ...parseCsv(csv).rows.map((r) => r.rowNumber)]);
  assert.equal(view, 'row 1: Id,Name\nrow 2: 1,x\nrow 4: 2,y\n');
  assert.doesNotMatch(sheetPrompt({ jobLines: [{ n: 1, text: 'List', rules: [] }], label: 'sales', text: csv }), /blankBefore|endLine|\n \| \n/);

  const { frozen, tree } = await freeze({ sales: 'Id,Name\n1,x\n2,y\n' }, [idRows('l1r1', 'sales')]);
  assert.equal(frozen.ok, true, JSON.stringify(frozen));
  assert.equal(readFileSync(join(tree, 'input', 's0.rows.txt'), 'utf8'), 'row 1: Id,Name\nrow 2: 1,x\nrow 3: 2,y\n');
});

// ---- run start looks at every sheet a check reads ----
const idRows = (/** @type {string} */ id, /** @type {string} */ table) => ({ id, rule: 'cells', table, claim: id, op: 'rows', where: [{ column: 'Id', cmp: 'notEmpty' }], covers: [1] });

/** real inputs, real freeze; `before` / `after` are the run's record and tree on each side of it */
async function freeze(/** @type {Record<string, string>} */ sheets, /** @type {any[]} */ checks) {
  const dir = tmp();
  const inputs = Object.entries(sheets).map(([label, csv], i) => { const value = join(dir, `s${i}.csv`); writeFileSync(value, csv); return { n: i + 1, label, value }; });
  const into = join(dir, 'seed');
  const r = await proveRubricInputs({ inputs, into });
  if (!r.ok) throw new Error(r.error);
  const tree = r.prep.tree;
  const state = () => ({
    record: readFileSync(join(into, 'source.json'), 'utf8'),
    files: readdirSync(join(tree, 'input')).sort(),
    head: execFileSync('git', ['-C', tree, 'rev-parse', 'HEAD'], { encoding: 'utf8' }),
  });
  const before = state();
  const frozen = await freezeSheets({ into, closeDecl: { stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [buildSheetPart({ text: 't', checks })] } }] } });
  return { frozen, tree, before, after: state() };
}
test('run start: a blank line only in the SECOND sheet a step reads stops the run, record and tree untouched', async () => {
  const checks = [idRows('l1r1', 'jan'), { id: 'l1r2', rule: 'cells', table: 'feb', claim: 'l1r2', op: 'countEmpty', column: 'Id', covers: [1] },
    { id: 'l1d2', rule: 'table', table: 'jan', op: 'noEmptyRows', covers: [], row: 'default' }];
  const r = await freeze({ jan: 'Id,Amount\na,600\nb,20\n', feb: 'Id,Amount\nc,700\n\nd,30\n' }, checks);
  assert.deepEqual(r.frozen, { ok: false, error: oneIn('feb') });
  assert.deepEqual(r.after, r.before);
});

test('run start: a plan signed with no noEmptyRows check stops on a sheet with a blank line, record and tree untouched', async () => {
  const r = await freeze({ sales: 'Id,Name\n1,x\n\n2,y\n' }, [idRows('l1r1', 'sales')]);
  assert.deepEqual(r.frozen, { ok: false, error: oneIn('sales') });
  assert.deepEqual(r.after, r.before);
});

test('run start: two sheets with an empty row are each named, and a label with quotes or other odd characters is said as it is', async () => {
  const odd = 'net "Q1" $& (é)';
  const gapped = 'Id,Name\n1,x\n\n2,y\n';
  const r = await freeze({ jan: gapped, [odd]: gapped }, [idRows('l1r1', 'jan'), idRows('l1r2', odd)]);
  assert.deepEqual(r.frozen, { ok: false, error: `${oneIn('jan')} ${oneIn(odd)}` });
  assert.deepEqual(r.after, r.before);
});

test('run start: two clean sheets start, each with its numbered view', async () => {
  const r = await freeze({ jan: 'Id,Amount\na,600\n', feb: 'Id,Amount\nc,700\n' }, [idRows('l1r1', 'jan'), idRows('l1r2', 'feb')]);
  assert.equal(r.frozen.ok, true, JSON.stringify(r.frozen));
  assert.deepEqual(r.after.files, ['s0.csv', 's0.rows.txt', 's1.csv', 's1.rows.txt']);
});

test('the close gap of two sheets with an empty row names each sheet, from the check the gap belongs to', async () => {
  const t = tbl('Id,Name\n1,x\n\n2,y\n');
  const checks = [{ ...NONE, id: 'l1d2', table: 'jan', covers: [], row: 'default' }, { ...NONE, id: 'l1a1', table: 'feb "2"', covers: [], row: 'agent' }];
  const params = { step: 1, parts: [buildSheetPart({ text: 't', checks })] };
  const bytes = JSON.stringify({ text: 'x', claims: {} });
  const g = await gradeStep({ params, bytes, outputBytes: bytes, inputs: {}, tables: { jan: t, 'feb "2"': t } }, { jan: String(tableSha(t)), 'feb "2"': String(tableSha(t)) });
  assert.equal(g.verdict, 'red');
  assert.deepEqual(g.gapLines, [`line 1: ${oneIn('jan')}`, `line 1: ${oneIn('feb "2"')}`]);
});

// ---- old plans ----
const PINNED = {
  'walk-md.spec': '6d736a88a1cfb69a07e4616729964e4ee9401861d20daae5019a58b6f28ba6f5',
  'expenses.closeDecl': '41201b7120a51406468a7c7b46dd379c6e72e9bae81fc9660a1bda497f9b2f22',
  'aging.closeDecl': '49027c5902c13486279406adf3fa39bf392f7c763b953c513dd99ceb3302f342',
};

test('a signed spec made before this change keeps its checks and its rubric hash (pinned on main\'s code)', () => {
  for (const [f, sha] of Object.entries(PINNED)) {
    const s = JSON.parse(readFileSync(join(HERE, 'fixtures', 'resultmd', `${f}.json`), 'utf8'));
    const st = (s.closeDecl ?? s).stages.find((/** @type {any} */ x) => x.kind === 'rubric-step' && x.params.parts.some((/** @type {any} */ p) => p.class === 'sheet'));
    const roles = [...new Set(st.params.parts.flatMap((/** @type {any} */ p) => p.checks ?? []).map((/** @type {any} */ c) => c.table))];
    const shas = Object.fromEntries(roles.map((r) => [r, String(tableSha(tbl(readFileSync(join(HERE, 'fixtures', 'sheets', `${r}.csv`), 'utf8'))))]));
    assert.equal(rubricSha(createRubric(buildStepSpec(st.params, shas))), sha, f);
  }
});

test('an old frozen run whose CSV has a blank line: its recorded fingerprint was made without blank rows, so the close stops in plain words, never green, never a crash', async () => {
  const csv = 'Id,Name\n1,x\n\n2,y\n';
  const file = join(tmp(), 'sales.csv');
  writeFileSync(file, csv);
  const into = join(tmp(), 'seed');
  const r = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into });
  if (!r.ok) throw new Error(r.error);
  const checks = [{ id: 'l1r1', rule: 'cells', table: 'sales', claim: 'l1r1', op: 'rows', where: [{ column: 'Id', cmp: 'notEmpty' }], covers: [1] }];
  const stage = { name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [buildSheetPart({ text: 't', checks })] } };
  // what the old run start recorded: the table made without the blank row
  const parsed = parseCsv(csv);
  const old = String(tableSha({ header: parsed.header, rows: parsed.rows.map((x) => ({ rowNumber: x.rowNumber, cells: [...x.raw] })) }));
  const manifest = JSON.parse(readFileSync(join(into, 'source.json'), 'utf8'));
  writeFileSync(join(into, 'source.json'), JSON.stringify({ ...manifest, inputs: manifest.inputs.map((/** @type {any} */ i) => ({ ...i, tableSha: old })) }));
  mkdirSync(join(r.prep.tree, 'output', 'steps'), { recursive: true });
  writeFileSync(join(r.prep.tree, stepFileRel(1)), JSON.stringify({ text: 'x', claims: { l1r1: { rows: [2, 4] } } }));
  const res = await runStage(stage, { workdir: r.prep.tree, seedRef: manifest.seed, gapKeep: '' });
  assert.equal(res.exitCode, EXIT_STOP);
  assert.match(res.gapLines.join('\n'), /input "sales" - the saved sheet no longer gives the table this run recorded at its start/);
});
