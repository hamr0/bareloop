// A shape line whose count comes from the job line's words ("List 3 plans" = at least 1, src/checkpick.js jobLineCount) signs its count row as `L<n>.$count` (kind count, built, pointing at the shape part).
// The card, the Job tab and the Audit read the shape part's `[default]` count row through shapeRowsOf, which looked for the key `L<n>.$shape` only, so the signed row never matched and the card showed NO count row
// (seen live: draft new-shape11, session smx8rj41se3xv; the fact road showed "result count at least 1 item"). ONE owner of the row's key: shapeCountRowKey (src/shaperows.js), read by the card readers and the Result tab.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CheckBlock } from '../src/checkblock.js';
import { buildShapes } from '../src/shapebuild.js';
import { checksOfClose } from '../src/rubricstep.js';
import { rowResultsOf } from '../src/rowresults.js';

const NR = { max: 128, forbidden: ['.', ':', '[', ']'], reserved: null };
const blurb = { name: 'blurb', kind: 'text', required: true, bounds: { maxWords: 59 }, fromRule: 1 };
function signed(/** @type {string} */ text) {
  const LN = [{ n: 1, text, rules: ['the blurb is under 60 words'] }];
  const b = new CheckBlock({ texts: { page: 'Plans' }, labels: ['page'], asks: false, split: true });
  b.fromJob(LN);
  b.setGuards(['changed-from-seed'], ['output/']);
  b.reconcile();
  b.setShape(buildShapes({ lines: LN, labels: ['page'], suggestions: [{ line: 1, fields: [blurb], extraFields: [], itemCountFrom: [] }], nameRules: NR }));
  return { LN, closeDecl: b.closeView() };
}

test('"List 3 plans" on the shape road: the signed count row L1.$count is drawn, in the shape road\'s own count words', () => {
  const { LN, closeDecl } = signed('List 3 plans');
  const part = closeDecl.stages[0].params.parts.find((/** @type {any} */ p) => p.class === 'shape');
  assert.equal(part.minItems, 1);
  assert.ok(closeDecl.list.some((/** @type {any} */ r) => r.key === 'L1.$count' && r.state === 'built'), 'the signed list holds the count row');
  const rows = checksOfClose(closeDecl, LN).filter((r) => r.line === 1);
  assert.deepEqual(rows.filter((r) => r.key === 'L1.$count').map((r) => [r.by, r.text]), [['default', 'the answer lists at least 1 item']]);
});

test('a shape line whose job line says no number has no count row (unchanged)', () => {
  const { LN, closeDecl } = signed('List each plan');
  assert.equal(checksOfClose(closeDecl, LN).filter((r) => /lists (at least|exactly|at most)/.test(r.text)).length, 0);
});

test('the Result tab: a count-under gap of the shape road lands on the same count row', () => {
  const { closeDecl } = signed('List 3 plans');
  const params = closeDecl.stages[0].params;
  const r = rowResultsOf(closeDecl.list, params, { verdict: 'red', rawGaps: [{ id: 'p2-itemShape', check: 'itemShape', kind: 'count-under', limit: 1 }] });
  assert.deepEqual(r.unclaimed, []);
  assert.equal(r.rows.find((x) => x.key === 'L1.$count')?.result, 'failed');
});
