// Run in a child with a small heap by tests/sheet-blank-lines.test.js: one door (`draft` = the real drafting loop, `run` = the run-start freeze) on the CSV file given, printing what it answered. $0.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { authorCloseForJob } from '../src/authorjob.js';
import { proveRubricInputs } from '../src/source.js';
import { RUBRIC_LANG } from '../src/authoring.js';
import { freezeSheets } from '../src/sheetrun.js';
import { buildSheetPart } from '../src/sheetclaims.js';

const [door, file] = process.argv.slice(2);
const into = mkdtempSync(join(tmpdir(), 'sheet-blank-'));
let calls = 0;
const called = async () => { calls += 1; throw new Error('no model call is expected'); };
try {
  const prep = await proveRubricInputs({ inputs: [{ n: 1, label: 'sales', value: file }], into: join(into, 'seed') });
  if (!prep.ok) throw new Error(prep.error);
  let said;
  if (door === 'draft') {
    const r = await authorCloseForJob({
      answers: { 1: '1. Check the sales' }, verdictType: 'soft-green', repoPath: prep.prep.tree, lang: RUBRIC_LANG,
      jobLines: [{ n: 1, text: 'Check the sales', rule: '', rules: [] }], inputs: [{ n: 1, label: 'sales', value: file }], writeScope: ['output/'],
      provider: { generate: called }, ceilingUsd: 1, generate: called, editGenerate: called, confirmGenerate: called,
    });
    said = r.reds.map((x) => x.detail);
  } else {
    const checks = [{ id: 'l1d2', rule: 'table', table: 'sales', op: 'noEmptyRows', covers: [], row: 'default' }];
    const r = await freezeSheets({ into: join(into, 'seed'), closeDecl: { stages: [{ name: 'line-1', kind: 'rubric-step', params: { step: 1, parts: [buildSheetPart({ text: 'the sheet', checks })] } }] } });
    said = [r.ok ? 'frozen' : r.error];
  }
  process.stdout.write(JSON.stringify({ said, calls, peakMb: Math.round(process.resourceUsage().maxRSS / 1024) }));
} finally {
  rmSync(into, { recursive: true, force: true });
}
