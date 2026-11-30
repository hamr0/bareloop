// hamr 2026-11-30 ("a view never reads the spine its own way"; ITEM33-BUILD Addendum 2026-11-30d): the facts of a leg - its job-start, its
// job-end, the plan it ran, the plan it executed, how long it worked - are read by `legsOf` (src/legs.js) and nobody else. This guard fails
// when a src file other than legs.js finds, filters or scans spine records for one of the four record types, or computes a leg's wall
// from a job-end stamp itself, unless the file is named below WITH the reason. An exemption is a deliberate, reviewed act, never a second spelling.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => {
  for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); }
  return out;
};
const TYPES = /'(job-start|job-end|plan-accepted|plan-executed)'/;
const SCAN = /(\.find\(|\.findLast\(|\.filter\(|\.some\(|\.findIndex\(|\blast\()/;
const WALL = /(Date\.parse|parseTs|stampMs)\(\s*(String\()?[\w.?]*jobEnd/;

/** @type {Record<string, string>} files that scan records for the four types ON PURPOSE */
export const SCAN_EXEMPT = {
  'src/reuse.js': 'the resume re-entry reads a TRY window (the open try\'s own events, the plan accepted inside it), not a leg',
  'src/learn.js': 'buildCards folds whatever event slice the run-end tally hands it into cards (the goal-bearing job-start, the last job-end of that slice)',
  'src/panel/importrun.js': 'spineStartedAt: the first job-start with a readable stamp, for an imported run\'s start time (named out of scope in the addendum)',
};
/** @type {Record<string, string>} files that compute a stamp difference from a job-end ON PURPOSE */
export const WALL_EXEMPT = {
  'src/replay.js': 'a PART\'s own window (the run part, the audit window), never the leg\'s working time',
  'src/reuse.js': 'when the dead leg stopped (the resume reader\'s fold input), not a view\'s wall',
};

/**
 * @param {string} text one source file
 * @returns {{scan: string[], wall: string[]}} the offending lines, `<n>: <text>`
 */
export function offendersOf(text) {
  /** @type {string[]} */ const scan = [];
  /** @type {string[]} */ const wall = [];
  text.split('\n').forEach((line, i) => {
    const t = line.trim();
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || /\bemit\(/.test(line)) return;
    if (TYPES.test(line) && SCAN.test(line)) scan.push(`${i + 1}: ${t.slice(0, 110)}`);
    if (WALL.test(line)) wall.push(`${i + 1}: ${t.slice(0, 110)}`);
  });
  return { scan, wall };
}

test('no src file other than legs.js reads job-start / job-end / plan-accepted / plan-executed records or a leg wall on its own', () => {
  const problems = [];
  for (const file of walk(join(ROOT, 'src'))) {
    const rel = relative(ROOT, file);
    if (rel === 'src/legs.js') continue;
    const { scan, wall } = offendersOf(readFileSync(file, 'utf8'));
    if (scan.length > 0 && !(rel in SCAN_EXEMPT)) problems.push(`${rel}: scans records for a leg fact (ask legsOf / latestJobStart / firstJobStart)\n    ${scan.join('\n    ')}`);
    if (wall.length > 0 && !(rel in WALL_EXEMPT)) problems.push(`${rel}: computes a wall from a job-end stamp (ask legsWallMs)\n    ${wall.join('\n    ')}`);
  }
  for (const rel of Object.keys(SCAN_EXEMPT)) if (offendersOf(readFileSync(join(ROOT, rel), 'utf8')).scan.length === 0) problems.push(`${rel}: exempt but nothing left to exempt - remove it`);
  for (const rel of Object.keys(WALL_EXEMPT)) if (offendersOf(readFileSync(join(ROOT, rel), 'utf8')).wall.length === 0) problems.push(`${rel}: wall-exempt but nothing left to exempt - remove it`);
  assert.deepEqual(problems, [], problems.join('\n'));
});

test('the guard goes red on a planted copy of each kind', () => {
  assert.equal(offendersOf("const s = records.find((r) => r && r.type === 'job-start');").scan.length, 1);
  assert.equal(offendersOf("const e = records.findLast((r) => r.type === 'job-end');").scan.length, 1);
  assert.equal(offendersOf("const p = records.findLast((r) => r.type === 'plan-accepted')?.plan;").scan.length, 1);
  assert.equal(offendersOf("const p = records.filter((r) => r.type === 'plan-executed');").scan.length, 1);
  assert.equal(offendersOf("const b = Date.parse(jobEnd.ts) - Date.parse(jobStart.ts);").wall.length, 1);
  assert.equal(offendersOf("const x = Date.parse(String(leg.jobEnd?.ts));").wall.length, 1);
  // what is not a read stays quiet: an emit, a comment, the owner's own helpers
  assert.deepEqual(offendersOf("emit('job-end', { outcome });\n// find(job-start)\nconst s = latestJobStart(records);"), { scan: [], wall: [] });
});
