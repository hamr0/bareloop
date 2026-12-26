// Run in a child with a small heap by tests/sheet-blank-lines.test.js: one door (`draft` = the real drafting loop with a scripted model, `run` = the run-start freeze, `find` = the column search) on the CSV file
// given, printing what it answered. $0.
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { authorCloseForJob } from '../src/authorjob.js';
import { proveRubricInputs } from '../src/source.js';
import { RUBRIC_LANG } from '../src/authoring.js';
import { freezeSheets } from '../src/sheetrun.js';
import { buildSheetPart } from '../src/sheetclaims.js';
import { findColumn } from '../src/sheetfind.js';
import { ROW_EDIT_TOOL } from '../src/rowedit.js';
import { reply } from './helpers.js';

const [door, file] = process.argv.slice(2);
const into = mkdtempSync(join(tmpdir(), 'sheet-blank-'));
let calls = 0;
// the scripted model: the sheet look names a word that is no column (so the columns are searched), the row edit suggests one check on the first column
const generate = async () => { calls += 1; return reply({ text: JSON.stringify({ facts: [{ from: 'line 1 rule 1', word: 'Price', kind: 'number' }] }), costUsd: 0.001 }); };
const editGenerate = async (/** @type {any} */ _m, /** @type {any[]} */ tools) => {
  calls += 1;
  await tools.find((t) => t.name === ROW_EDIT_TOOL).execute({ edits: [], sheetChecks: [{ line: 1, rule: 'table', table: 'sales', op: 'allNumbers', column: 'c1', covers: [1] }] });
  return { text: '', error: null, msgs: [], metrics: { costUsd: 0.001, unpricedRounds: 0 } };
};
if (door === 'find') {
  const text = readFileSync(file, 'utf8');
  const t0 = performance.now();
  const found = findColumn(text, 'Price');
  process.stdout.write(JSON.stringify({ said: [found], ms: Math.round(performance.now() - t0), peakMb: Math.round(process.resourceUsage().maxRSS / 1024) }));
} else try {
  const prep = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into: join(into, 'seed') });
  if (!prep.ok) throw new Error(prep.error);
  let said;
  let done = {};
  if (door === 'draft') {
    const r = await authorCloseForJob({
      answers: { 1: '1. Check the sales\n   ~ Price is a number' }, verdictType: 'soft-green', repoPath: prep.prep.tree, lang: RUBRIC_LANG,
      jobLines: [{ n: 1, text: 'Check the sales', rule: 'Price is a number', rules: ['Price is a number'] }], inputs: [{ n: 1, label: 'sales', value: file }], writeScope: ['output/'],
      provider: { generate }, ceilingUsd: 1, generate, editGenerate, confirmGenerate: generate,
    });
    said = r.reds.map((x) => x.detail);
    done = { ok: r.ok, stop: r.stop };
  } else {
    const checks = [{ id: 'l1d2', rule: 'table', table: 'sales', op: 'noEmptyRows', covers: [], row: 'default' }];
    const r = await freezeSheets({ into: join(into, 'seed'), closeDecl: { stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [buildSheetPart({ text: 'the sheet', checks })] } }] } });
    said = [r.ok ? 'frozen' : r.error];
  }
  process.stdout.write(JSON.stringify({ ...done, said, calls, peakMb: Math.round(process.resourceUsage().maxRSS / 1024) }));
} finally {
  rmSync(into, { recursive: true, force: true });
}
