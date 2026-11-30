// B1 (2026-11-30 cleanup, ruling A): the run's own end-of-leg readout reads the spine the way a resume or a door does
// (`parseSpineText`): a damaged line in the MIDDLE stops the readout with the file and the line, where it was dropped
// before and the run settled on what was left. Driven through the real engine (`startRun`, in-process) with a scripted
// provider that damages the spine while the run is writing it, and a scratch home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { jobSpecHash } from '../src/job.js';
import { hashCloseScriptBytes } from '../src/close-integrity.js';
import { startRun } from '../src/userrun.js';
import { readRunList } from '../src/runlist.js';
import { reply } from './helpers.js';

const git = (/** @type {string} */ cwd, /** @type {string[]} */ args) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
const PLAN = { schema: 'plan-v1', steps: [{ id: 'one', action: 'Write src/a.mjs.', tools: ['write'], rounds: 4, target: 'src/a.mjs', exit: [{ type: 'tree-changed', scope: 'src/**' }] }] };

/** one run whose spine takes a damaged line at the provider's `damageAt`-th call (0 = never) @returns {Promise<{code: any, out: string, home: string}>} */
async function run(/** @type {import('node:test').TestContext} */ t, /** @type {number} */ damageAt, /** @type {Record<string, any>} */ extra = {}) {
  const d = mkdtempSync(join(tmpdir(), 'spine-corrupt-'));
  t.after(() => rmSync(d, { recursive: true, force: true }));
  const home = join(d, 'home'); mkdirSync(home);
  const workdir = join(d, 'patient');
  mkdirSync(join(workdir, 'src'), { recursive: true });
  writeFileSync(join(workdir, 'src', 'mod.mjs'), 'export const x = 1;\n');
  git(workdir, ['init', '-q']); git(workdir, ['config', 'user.email', 'b1@example.com']); git(workdir, ['config', 'user.name', 'b1']);
  git(workdir, ['add', '.']); git(workdir, ['commit', '-q', '-m', 'seed']);
  const seed = git(workdir, ['rev-parse', 'HEAD']);
  const closeSource = `import { existsSync } from 'node:fs';\nconst ok = existsSync(${JSON.stringify(join(workdir, 'src', 'a.mjs'))});\nconsole.log(ok ? 'ok' : 'FAILED: src/a.mjs is missing');\nprocess.exit(ok ? 0 : 1);\n`;
  const closePath = join(d, 'close.mjs');
  writeFileSync(closePath, closeSource);
  const spec = {
    schema: 'job-v1', job: 'b1-corrupt-fixture', description: 'B1 corrupt-line fixture.', provider: 'anthropic-api', cadence: { unit: 'day', every: 1 },
    budgetUsd: 2, maxWallMs: 1_800_000, writeScope: ['src/**'], goal: 'Write src/a.mjs.', verdictType: 'green',
    close: [{ name: 'has-a', cmd: `node ${closePath}`, expect: 0, sha256: hashCloseScriptBytes(closeSource) }],
    tools: ['read', 'grep', 'write', 'edit', 'recall', 'get'], escalation: { mode: 'decision-ready' },
  };
  const queue = [{ text: 'scout: nothing' }, { text: JSON.stringify(PLAN) }, { toolCalls: [{ id: 'w1', name: 'shell_write', arguments: { path: join(workdir, 'src', 'a.mjs'), content: 'export const a = 1;\n' } }] }, { text: 'step done' }];
  let n = 0;
  const provider = {
    name: 'queue',
    async generate() {
      n += 1;
      if (n === damageAt) appendFileSync(readRunList({ home }).rows[0].spine, '{"type":"torn-in-the-middle\n');
      return reply(queue[Math.min(n - 1, queue.length - 1)]);
    },
  };
  /** @type {string[]} */ const outs = [];
  const code = await startRun(spec, { workdir, seed, spineName: 'b1-corrupt-fixture-bareloop', approve: jobSpecHash(spec), ...extra, deps: { provider, env: {}, out: (s) => outs.push(s), err: (s) => outs.push(s), runlistHome: home } });
  return { code, out: outs.join('\n'), home };
}

test('B1 control: an undamaged spine reads as before (the run ends without the damaged-line stop)', async (t) => {
  const r = await run(t, 0);
  assert.doesNotMatch(r.out, /is damaged at line/);
});

test('B1 a damaged line in the middle of the spine stops the end-of-leg readout, naming the file and the line', async (t) => {
  const r = await run(t, 3);
  assert.match(r.out, /is damaged at line \d+ \(/, r.out.slice(-600));
  assert.match(r.out, /bareloop stops here because it would count less than was recorded/);
  assert.equal(r.code, 2);
});

test('B2 the run screen writes a person-facing money line with two decimals (panelMoney2), not four', async (t) => {
  const r = await run(t, 0, { draftSpentUsd: '0.8123' });
  assert.match(r.out, /drafting spent \$0\.81 — this run's own enforced cap is \$1\.19 of the signed \$2/, r.out);
});
