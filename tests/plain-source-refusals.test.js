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

// The same promise for the text outside src/source.js. These files mix person-facing text with code, so the scan
// reads every quoted string on every non-comment line (the `${...}` parts removed) and checks the same banned words.
// A string that is NOT shown to a person (a model prompt, a developer-only error) is listed in NOT_SHOWN by file and
// a piece of its own words, so a new person-facing string with jargon fails here and has to be reworded.
// BARELOOP_OLD_SRC_DIR points the scan at a folder of older copies (used to show the test goes red).
// The developer-only command lines (authorrun, interviewrun) speak to an operator, not to the panel's person, so they are not scanned.
const SCANNED = ['kinds', 'sheetrun', 'rubricstep', 'reuse', 'trend', 'userrun', 'planrun', 'u-readout', 'shell', 'detectlang', 'authorflow', 'plan',
  'checksuggest', 'fencepointcall', 'checklist', 'destpoint', 'noteask', 'reviewpick', 'sheetlook', 'shapelook', 'pagemap', 'authorscout', 'authoring', 'repocite'];
// ('class-ceiling' is a red's code, not shown text.)
const NOT_SHOWN = {
  authorflow: ['frozen beside CONFIRM_MENU', 'the frozen instruction', 'needs a non-empty writeScope', 'writeScope'],
  authoring: ['class-ceiling'],
  authorscout: ['at the seed commit'],
  detectlang: ['its own manifest list'],
  fencepointcall: ['WRITE SCOPE'],
  planrun: ['readShim: this arm'],
  userrun: ['--draft-spent-usd', 'SOURCE-MANIFEST-RED', 'WATCHDOG FAILED', 'SPINE LEAK', 'source manifest for the workdir'],
};

/** @param {string} s @returns {string} the text with every `${...}` (nested braces too) taken out */
function withoutInterpolations(s) {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (s.startsWith('${', i)) {
      let depth = 1;
      i += 2;
      while (depth > 0 && i < s.length) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; i++; }
      i--;
    } else out += s[i];
  }
  return out;
}

/** @param {string} line @returns {string[]} the words inside each quoted string on one line */
function stringsOf(line) {
  const out = [];
  let i = 0;
  while (i < line.length) {
    if ("'\"`".includes(line[i])) {
      const end = endOfString(line, i);
      out.push(withoutInterpolations(line.slice(i + 1, end - 1)));
      i = end;
    } else i++;
  }
  return out;
}

test('person-facing text outside src/source.js carries no internal jargon', () => {
  const dir = process.env.BARELOOP_OLD_SRC_DIR ?? fileURLToPath(new URL('../src/', import.meta.url));
  const bad = [];
  for (const name of SCANNED) {
    let inBlock = false;
    readFileSync(`${dir}/${name}.js`, 'utf8').split('\n').forEach((line, i) => {
      const t = line.trim();
      if (inBlock) { if (t.includes('*/')) inBlock = false; return; }
      if (t.startsWith('/*')) { if (!t.includes('*/')) inBlock = true; return; }
      if (t.startsWith('//') || t.startsWith('*')) return;
      for (const s of stringsOf(line.replace(/\s\/\/ .*$/, ''))) {
        if ((NOT_SHOWN[/** @type {keyof typeof NOT_SHOWN} */ (name)] ?? []).some((own) => s.includes(own))) continue;
        for (const w of BANNED) if (s.toLowerCase().includes(w.toLowerCase())) bad.push(`${name}.js:${i + 1} "${w}" in ${s.slice(0, 80)}`);
      }
    });
  }
  assert.deepEqual(bad, []);
});
