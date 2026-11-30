// B1 (2026-11-30 cleanup): ONE reader of a spine file (`readSpine`) and ONE of every other append-only JSONL
// book (`readJsonl`), the bad-line policy stated by the caller. The identity proof compares the owners with the
// readers they replace over a list of texts written here (blank lines, whitespace, torn tail, torn middle).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseJsonl } from '../src/replayio.js';
import { readSpine, readJsonl, parseSpineText } from '../src/legs.js';
import { refusalWords } from '../src/refusalwords.js';

const dir = mkdtempSync(join(tmpdir(), 'jsonl-owner-'));
let n = 0;
/** @param {string} text @returns {string} a file holding `text` */
const put = (text) => { const f = join(dir, `f${n++}.jsonl`); writeFileSync(f, text); return f; };
/** the reader parseJsonl was before B1 (a copy, the oracle) @param {string} text */
function oldParse(text) {
  const records = []; let skipped = 0;
  for (const line of text.split('\n').filter((l) => l.trim() !== '')) { try { records.push(JSON.parse(line)); } catch { skipped += 1; } }
  return { records, skipped };
}
const A = '{"type":"job-start","ts":"2026-01-01T00:00:00.000Z"}';
const B = '{"type":"job-end","ts":"2026-01-01T00:01:00.000Z"}';
const TEXTS = {
  empty: '', blank: '\n\n', one: `${A}\n`, noNewline: `${A}\n${B}`, whitespace: `${A}\n   \n${B}\n`,
  tornTail: `${A}\n${B}\n{"type":"wor`, tornMiddle: `${A}\n{"type":"x\n${B}\n${B}\n${B}\n`, tornTwo: `${A}\n{bad\n{bad2\n${B}\n${B}\n`,
  nullLine: `${A}\nnull\n${B}\n${B}\n${B}\n`, crlf: `${A}\r\n${B}\r\n`, literalOnly: '12\n"s"\n[]\n',
  beforeMarker: `${A}\n{"type":"wor\n{"type":"leg-resume","leg":2}\n${B}\n`,
};

test('B1 parseJsonl and readJsonl(skip) read every text exactly as the old parseJsonl did', () => {
  for (const [name, text] of Object.entries(TEXTS)) {
    const f = put(text);
    assert.deepEqual(parseJsonl(f), oldParse(text), name);
    assert.deepEqual(readJsonl(f, 'skip'), oldParse(text), name);
  }
});

test('B1 readSpine(view) gives the same records as the old parseJsonl for every text, and counts every unreadable line', () => {
  for (const [name, text] of Object.entries(TEXTS)) {
    const f = put(text);
    const view = readSpine(f, 'view');
    assert.deepEqual(view.records, oldParse(text).records, name);
    assert.equal(view.skipped, oldParse(text).skipped, name);
    assert.deepEqual(view, { ...parseSpineText(text) }, name);
  }
});

test('B1 readJsonl(throw): a damaged line anywhere stops the read, naming the file and the line; a good file reads the same as skip', () => {
  const good = put(`${A}\n${B}\n`);
  assert.deepEqual(readJsonl(good, 'throw'), readJsonl(good, 'skip'));
  const bad = put(`${A}\n{bad\n${B}\n`);
  assert.throws(() => readJsonl(bad, 'throw'), (e) => e.message.includes(bad) && e.message.includes('line 2') && e.message === refusalWords('jsonl-read', 'corrupt-line', { file: bad, line: 2, message: e.message.match(/\((.*)\)\./)?.[1] }));
});

test('B1 readSpine(throw): a torn tail and a torn line before a leg-resume are tolerated; a torn middle line throws with its line', () => {
  assert.doesNotThrow(() => readSpine(put(TEXTS.tornTail), 'throw'));
  assert.doesNotThrow(() => readSpine(put(TEXTS.beforeMarker), 'throw'));
  const f = put(TEXTS.tornMiddle);
  assert.throws(() => readSpine(f, 'throw'), (e) => e.message.includes(f) && e.message.includes('line 2'));
  assert.equal(readSpine(f, 'view').corrupt?.line, 2);
});

test('B1 guard: no file in src/ reads a spine through parseJsonl; a spine is read by readSpine', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const walk = (/** @type {string} */ d, /** @type {string[]} */ out = []) => { for (const e of readdirSync(d)) { const p = join(d, e); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; };
  const hits = walk(join(root, 'src')).flatMap((f) => readFileSync(f, 'utf8').split('\n').map((l, i) => ({ f: relative(root, f), l, n: i + 1 }))
    .filter(({ l }) => /parseJsonl\([^)]*spine/i.test(l) && !l.trim().startsWith('//') && !l.trim().startsWith('*')).map(({ f: ff, n: nn }) => `${ff}:${nn}`));
  assert.deepEqual(hits, []);
});

test.after(() => rmSync(dir, { recursive: true, force: true }));
