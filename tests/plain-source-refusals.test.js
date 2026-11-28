// Every refusal detail in src/source.js is shown to the person, so it must be plain words:
// no internal jargon. The scanner reads the source text and checks each `refuse('<code>', <detail>)`.
// BARELOOP_SOURCE_FILE points the scan at another copy (used once to show the test goes red on old text).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = process.env.BARELOOP_SOURCE_FILE ?? fileURLToPath(new URL('../src/source.js', import.meta.url));
const text = readFileSync(file, 'utf8');
const BANNED = ['source door', 'frozen', 'seed commit', 'manifest', 'hard line', 'H7', 'writeScope', 'milestone', 'worktree rule', 'ceiling'];

/** @param {string} s @param {number} start index of the opening quote @returns {number} index after the closing quote */
function endOfString(s, start) {
  const q = s[start];
  let i = start + 1;
  while (i < s.length) {
    if (s[i] === '\\') { i += 2; continue; }
    if (q === '`' && s.startsWith('${', i)) {
      let depth = 1;
      i += 2;
      while (depth > 0 && i < s.length) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; i++; }
      continue;
    }
    if (s[i] === q) return i + 1;
    i++;
  }
  return i;
}

/** @returns {{code: string, detail: string}[]} */
function details() {
  const out = [];
  const re = /refuse\('([a-z-]+)', /g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const start = m.index + m[0].length;
    out.push({ code: m[1], detail: text.slice(start, endOfString(text, start)) });
  }
  return out;
}

test('the scan finds the refusals (a scan that finds none proves nothing)', () => {
  assert.ok(details().length >= 60, `found ${details().length}`);
});

test('no refusal detail in src/source.js carries internal jargon', () => {
  const bad = [];
  for (const { code, detail } of details()) {
    const shown = detail.replace(/\$\{[^}]*\}/g, ''); // only the words the person reads, not variable names
    for (const w of BANNED) if (shown.toLowerCase().includes(w.toLowerCase())) bad.push(`${code}: "${w}" in ${detail.slice(0, 90)}`);
  }
  assert.deepEqual(bad, []);
});

// The same promise for refusal/stop/reason text outside src/source.js. These files mix such text with code
// and comments, so each phrase below is one that used to reach the person; comment lines are skipped.
// BARELOOP_OLD_SRC_DIR points the scan at a folder of older copies (used to show the test goes red).
const OTHER_FILES = ['kinds', 'sheetrun', 'rubricstep', 'reuse', 'trend', 'userrun', 'planrun', 'u-readout', 'shell', 'detectlang', 'authorflow',
  'checksuggest', 'fencepointcall', 'checklist', 'destpoint', 'noteask', 'reviewpick', 'sheetlook', 'shapelook', 'pagemap', 'authorscout'];
const OLD_PHRASES = ['source door', 'frozen at the', 'frozen seed', 'the seed commit "', 'carries no seed commit', 'spend ceiling', '} ceiling was already spent',
  'the ceiling could not be enforced', "preflight's own ceiling", "preflight\\'s own ceiling", 'cost ceiling', 'B ceiling', "language's manifest", "language\\'s manifest",
  'nearest manifest', 'folds into the ceiling', 'frozen close output', "RUN's (PRD", 'replan ceiling', 'enforced ceiling', "bundle's ceiling", 'under the signed ceiling'];

test('refusal text outside src/source.js carries none of the old jargon phrases', () => {
  const dir = process.env.BARELOOP_OLD_SRC_DIR ?? fileURLToPath(new URL('../src/', import.meta.url));
  const bad = [];
  for (const name of OTHER_FILES) {
    const lines = readFileSync(`${dir}/${name}.js`, 'utf8').split('\n');
    lines.forEach((line, i) => {
      if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
      for (const p of OLD_PHRASES) if (line.includes(p)) bad.push(`${name}.js:${i + 1} "${p}"`);
    });
  }
  assert.deepEqual(bad, []);
});
