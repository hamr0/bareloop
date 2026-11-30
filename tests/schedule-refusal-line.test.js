// A scheduled start whose child refuses at once says it in the table's plain words, never by quoting the child's run.log raw.
// Real door, real starter; the child is a recorded spawn that exits 1 after run-u's REFUSED line (built from the table row) is in the log.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createStarter } from '../src/panel/schedulestart.js';
import { getStartFrom } from '../src/panel/server.js';
import { keysForDoor, keysHome as kHome } from '../src/keysfile.js';
import { rowsForHome } from '../src/providerrows.js';
import { refusalWords } from '../src/refusalwords.js';
import { fireWorld, recordingSpawn, tmp, CLOCK } from './trigger-world.mjs';

/** a world whose children refuse at once with `logText` in their run.log */
async function refusedWorld(logText) {
  const w = await fireWorld({});
  const spawnFn = recordingSpawn({ exitWith: 1 });
  const startSession = async (card, reuse, inputs, o) => {
    const r = await w.startSession(card, reuse, inputs, o);
    writeFileSync(join(r.session.state.outDir, 'run.log'), logText);
    return r;
  };
  const envNow = () => keysForDoor({ env: {}, keysHome: w.home }).env;
  w.door.attachStarter(createStarter({
    door: w.door, startSession, envNow, spawnFn, bareloopBin: '/x/bareloop.mjs', sessionsRoot: tmp('srl-root-'), home: w.home, childGraceMs: 40,
    rowsFor: () => rowsForHome(kHome(w.home), envNow()), startFrom: (runid) => getStartFrom(runid, { home: w.home }),
  }));
  return w;
}
const whyOf = (w) => w.rows().filter((x) => x.kind === 'refused').at(-1).why;

test('the REFUSED line run-u writes for a mismatched --approve reaches the person as the plain "copy changed" sentence', async () => {
  const w = await refusedWorld(`${refusalWords('approve-refused', 'mismatch', { approve: 'abc123' })}\n`);
  const r = await w.door.fire('sched-job', CLOCK());
  assert.equal(r.outcome, 'refused', JSON.stringify(r));
  const why = whyOf(w);
  assert.ok(why.startsWith(refusalWords('start-refused', 'copy-changed', {})), why);
  assert.doesNotMatch(why, /--approve|spec version|REFUSED/);
});

test('a REFUSED line the table did not write is never quoted', async () => {
  const w = await refusedWorld('REFUSED: some developer text --flag nobody owns\n');
  const r = await w.door.fire('sched-job', CLOCK());
  assert.equal(r.outcome, 'refused', JSON.stringify(r));
  const why = whyOf(w);
  assert.doesNotMatch(why, /developer|--flag|REFUSED/);
  assert.match(why, /refused as it started/);
});
