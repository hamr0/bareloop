// ONE owner of the refusal words (src/refusalwords.js). The list test: every (code, why) a moved file passes
// to the owner has a table row, and every row is used. Sites are read by call SHAPE: src/source.js
// `refuse('<code>', '<why>', { facts })`, every other moved file (and the owner's own helpers)
// `refusalWords('<code>', '<why>', { facts })`. Neither takes a text parameter, so a sentence at a site is
// not a shape this test accepts; and a moved file may not carry a sentence the table already owns.
// BARELOOP_REFUSAL_SRC_DIR points the test at a folder of scratch copies of the moved files and
// refusalwords.js (used to show the test goes red: a row removed, an unknown key at a site, a sentence at a site).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const srcDir = process.env.BARELOOP_REFUSAL_SRC_DIR ?? fileURLToPath(new URL('../src', import.meta.url));
const { REFUSAL_WORDS, refusalKey, refusalWords, isNotStarted, endNotStarted, withoutNotSpent } = await import(pathToFileURL(`${srcDir}/refusalwords.js`).href);
/** the files that use the owner (src/source.js is read by the `refuse` shape, the rest by `refusalWords`); a file only PARTLY moved (planrun, userrun) also stays in tests/plain-source-refusals.test.js until the rest of its sentences move */
const MOVED = ['schedulechoices', 'run', 'thinking', 'providers', 'ticketshape', 'checksuggest', 'fencepointcall', 'checklist', 'destpoint', 'noteask', 'reviewpick', 'sheetrun', 'sheetlook', 'shapelook', 'rubricstep', 'kinds', 'pagemap', 'repocite', 'detectlang', 'shell', 'trend', 'u-readout', 'plan', 'rangereview', 'prcheckout', 'ticketrepo', 'cardschedule', 'placerule', 'panel/authorsession', 'authorjob', 'panel/runroutes', 'reuse', 'providerrows', 'planrun', 'ladder', 'legs', 'userrun', 'authorreadout', 'checkblock', 'panel/server', 'facts', 'job', 'ticketschedule', 'questionbox', 'panel/settingsroutes', 'panel/schedules', 'panel/schedulestart', 'panel/authorroutes', 'panel/importroutes', 'shapewords', 'declaredclose', 'ralph', 'authorflow', 'authorscout', 'authoring', 'exits', 'factwords', 'workbranch', 'ticketmcp', 'triggertickets', 'runexport', 'stepmcp', 'revises', 'config', 'pagefetch', 'sheetclaims', 'shaperows', 'reviewdoor', 'bundle', 'bridges', 'launcher', 'bundleref', 'bundlerun', 'ticketnext', 'panel/tickets', 'panel/status', 'modellist', 'mcppick', 'mcpsources', 'jobblock', 'checkpick', 'shapebuild', 'sheetbuild', 'npminstall', 'triggerfiles', 'learnstore', 'shapemenu', 'sheetchecks', 'learn', 'ask', 'cli', 'validate', 'shaperesult', 'keysfile', 'text', 'monthly', 'panel/scheduler', 'clockof', 'resultmd', 'sheetrows', 'changedinput'];
const read = (/** @type {string} */ name) => readFileSync(`${srcDir}/${name}.js`, 'utf8');
const BANNED = ['source door', 'frozen', 'seed commit', 'manifest', 'hard line', 'H7', 'writeScope', 'milestone', 'worktree rule', 'ceiling'];

/** @param {string} text @param {RegExp} shape @param {string} file @returns {{key: string, line: number, file: string}[]} */
const usesIn = (text, shape, file) => [...text.matchAll(shape)].map((m) => ({ key: refusalKey(m[1], m[2]), line: text.slice(0, m.index).split('\n').length, file }));
/** @param {string} text @param {RegExp} call @returns {number} how many calls, the definition not counted */
const callsIn = (text, call) => [...text.matchAll(call)].filter((m) => !text.slice(0, m.index).endsWith('function ')).length;

const REFUSE_SHAPE = /\brefuse\('([a-z0-9-]+)', (?:'([a-z0-9-]+)', )?\{/g;
const WORDS_SHAPE = /\brefusalWords\('([a-z0-9-]+)', '([a-z-]*)', \{/g;
const source = read('source');
const sites = [
  ...usesIn(source, REFUSE_SHAPE, 'source'),
  ...[...MOVED, 'refusalwords'].flatMap((name) => usesIn(read(name), WORDS_SHAPE, name)),
];

test('every refuse() / refusalWords() call has the shape code, why, facts (no sentence at a site)', () => {
  assert.ok(usesIn(source, REFUSE_SHAPE, 'source').length >= 60);
  assert.equal(callsIn(source, /\brefuse\(/g), usesIn(source, REFUSE_SHAPE, 'source').length, 'a refuse() call with another shape in source.js');
  for (const name of [...MOVED, 'refusalwords']) {
    assert.equal(callsIn(read(name), /\brefusalWords\(/g), usesIn(read(name), WORDS_SHAPE, name).length, `a refusalWords() call with another shape in ${name}.js`);
  }
});

test('every (code, why) a site uses has a row in the words table', () => {
  const missing = sites.filter((s) => !Object.hasOwn(REFUSAL_WORDS, s.key)).map((s) => `${s.key} (${s.file}.js line ${s.line})`);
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
    const fixed = s.replace(/<[A-Za-z]+>/g, '').trim(); // a row that is only a fact (the provider's own message) has no words of ours
    if (fixed !== '' && fixed.length < 10) bad.push(`${key}: too short`);
    for (const w of BANNED) if (fixed.toLowerCase().includes(w.toLowerCase())) bad.push(`${key}: "${w}" in ${s.slice(0, 90)}`); // the words a person reads, not a fact's name
  }
  assert.deepEqual(bad, []);
});

test('no row says why an AI call failed: nothing sorts the error (hamr 2026-12-26)', () => {
  const facts = new Proxy({}, { get: (_t, name) => `<${String(name)}>` });
  const guess = /service fault|connection fault|transport, not logic|transport fault|transport retry|not a problem with your job/;
  assert.deepEqual(Object.entries(REFUSAL_WORDS).filter(([, row]) => guess.test(row(facts))).map(([key]) => key), []);
});

test('an unknown code says honestly it has no plain wording yet, and the raw error rides after a known sentence', () => {
  assert.match(refusalWords('no-such-code', 'x', {}), /no plain wording for this yet/);
  assert.match(refusalWords('source-git-failed', 'list', { dir: '/a', details: 'boom' }), /^bareloop could not list the files in \/a\..* \(details: boom\)$/);
  assert.doesNotMatch(refusalWords('source-fetch-timeout', '', { url: 'u', timeoutMs: 5 }), /details/);
});

test('a moved file carries no sentence the table already owns', () => {
  const facts = new Proxy({}, { get: (_t, name) => `<${String(name)}>` });
  const fragments = Object.values(REFUSAL_WORDS).flatMap((row) => row(facts).split(/<[A-Za-z]+>/)).map((s) => s.replace(/\s*Nothing spent\.$/, '').trim()).filter((s) => s.length >= 20); // the shared closing "Nothing spent." is the owner's tail, not a sentence of the row
  const bad = [];
  for (const name of ['source', ...MOVED]) {
    const text = read(name);
    for (const frag of fragments) if (text.includes(frag)) bad.push(`${name}.js carries "${frag.slice(0, 60)}"`);
  }
  assert.deepEqual(bad, []);
});

test('the "did not start / Nothing spent." words are written and read back by the table (isNotStarted, endNotStarted, withoutNotSpent)', () => {
  assert.equal(isNotStarted('x. The run did not start. Nothing spent.'), true);
  assert.equal(isNotStarted('x. Nothing spent.'), true);
  assert.equal(isNotStarted('the ticket is gone'), false);
  assert.equal(endNotStarted('the ticket is gone'), 'the ticket is gone The run did not start. Nothing spent.');
  assert.equal(endNotStarted('the ticket is gone', '. '), 'the ticket is gone. The run did not start. Nothing spent.');
  assert.equal(endNotStarted('already. Nothing spent.', '. '), 'already. Nothing spent.');
  assert.equal(withoutNotSpent('Destination is wrong. Nothing spent.'), 'Destination is wrong.');
  assert.equal(withoutNotSpent('no tail here'), 'no tail here');
  assert.equal(endNotStarted(withoutNotSpent('a. Nothing spent.')), 'a. The run did not start. Nothing spent.');
});
