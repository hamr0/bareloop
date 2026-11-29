// ONE owner of the refusal words (src/refusalwords.js). The list test: every (code, why) a site in
// src/source.js passes to refuse() has a table row, and every row is used by a site. The sites are read by
// call SHAPE (`refuse('<code>', '<why>', { facts })`): refuse() has no text parameter, so a sentence at a
// site is not a shape this test accepts. BARELOOP_REFUSAL_SOURCE / BARELOOP_REFUSAL_WORDS point it at
// scratch copies (used to show the test goes red: a row removed, an unknown why at a site).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const srcFile = process.env.BARELOOP_REFUSAL_SOURCE ?? fileURLToPath(new URL('../src/source.js', import.meta.url));
const wordsFile = process.env.BARELOOP_REFUSAL_WORDS ?? fileURLToPath(new URL('../src/refusalwords.js', import.meta.url));
const { REFUSAL_WORDS, refusalKey, refusalWords } = await import(pathToFileURL(wordsFile).href);
const text = readFileSync(srcFile, 'utf8');
const BANNED = ['source door', 'frozen', 'seed commit', 'manifest', 'hard line', 'H7', 'writeScope', 'milestone', 'worktree rule', 'ceiling'];

const SHAPE = /\brefuse\('([a-z-]+)', (?:'([a-z-]+)', )?\{/g;
const sites = [...text.matchAll(SHAPE)].map((m) => ({ key: refusalKey(m[1], m[2]), line: text.slice(0, m.index).split('\n').length }));
const calls = [...text.matchAll(/\brefuse\(/g)].filter((m) => !text.slice(0, m.index).endsWith('function '));

test('every refuse() call in src/source.js has the shape code, optional why, facts (no sentence at a site)', () => {
  assert.ok(sites.length >= 60, `found ${sites.length}`);
  assert.equal(calls.length, sites.length, 'a refuse() call with another shape (a sentence or a computed code)');
});

test('every (code, why) a site uses has a row in the words table', () => {
  const missing = sites.filter((s) => !Object.hasOwn(REFUSAL_WORDS, s.key)).map((s) => `${s.key} (line ${s.line})`);
  assert.deepEqual(missing, []);
});

test('every row in the words table is used by a site', () => {
  const used = new Set(sites.map((s) => s.key));
  assert.deepEqual(Object.keys(REFUSAL_WORDS).filter((k) => !used.has(k)), []);
});

test('every row renders plain words: no internal jargon, a real sentence', () => {
  const facts = new Proxy({}, { get: (_t, name) => `<${String(name)}>` });
  const bad = [];
  for (const [key, row] of Object.entries(REFUSAL_WORDS)) {
    const s = row(facts);
    if (s.trim().length < 20) bad.push(`${key}: too short`);
    for (const w of BANNED) if (s.toLowerCase().includes(w.toLowerCase())) bad.push(`${key}: "${w}" in ${s.slice(0, 90)}`);
  }
  assert.deepEqual(bad, []);
});

test('an unknown code says honestly it has no plain wording yet, and the raw error rides after a known sentence', () => {
  assert.match(refusalWords('no-such-code', 'x', {}), /no plain wording for this yet/);
  assert.match(refusalWords('source-git-failed', 'list', { dir: '/a', details: 'boom' }), /^bareloop could not list the files in \/a\..* \(details: boom\)$/);
  assert.doesNotMatch(refusalWords('source-fetch-timeout', '', { url: 'u', timeoutMs: 5 }), /details/);
});
