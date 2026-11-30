// One runner (`feat/one-runner`) — `bareloop run <bundle> --repo <path>` is a thin DOOR to
// the same engine `bareloop run-u` drives (`src/userrun.js`), not a second runner. This
// module does only what is bundle-specific and $0: the bundle's own integrity/deps/
// envelope/blessing checks, the fresh git worktree (planned here, CREATED by the engine's
// `prepareTree` hook once its own refusals — keys, monthly limit — have passed), the
// tightened spec and its hash, and, after the engine returns, the bundle's history row,
// its first-green blessing and the merge hints. Providers, keys, judge, monthly limit,
// watchdog, readout and run list are the engine's — nothing here talks to a model.
//
// The signature the engine checks is `approve === jobSpecHash(spec)`. A bundle's human
// signature is its `bundleHash` (checked here, step 3); the executed spec is the tightened,
// `$BARELOOP_BUNDLE`-resolved one, so the door hands the engine the hash of exactly that
// spec — the equality stays a real check (the spec the engine sees is the spec hashed).
// `bundleHash` never changes when the runner tightens; `history.jsonl` records both hashes.

import { hostname, userInfo } from 'node:os';
import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import {
  readBundle, resolveBundleSpec, checkEnvelope, capRaises, bless, verifyBlessing, appendHistory, checkBundleDeps,
} from './bundle.js';
import { askRequired, isQuit } from './prompts.js';
import { askBundle, resolveBundleRef } from './bundleref.js';
import { rowsForHome, chatLines } from './providerrows.js';
import { jobSpecHash, oldJobWords } from './job.js';
import { addWorktree, worktreePath, commitWork } from './worktree.js';
import { legsOf, readSpine } from './legs.js';
import { isReusableGreen } from './panel/status.js';
import { startRun, resumeRun } from './userrun.js';
import { refusalWords } from './refusalwords.js';

/** the plain sentences for a raised cap (ONE spelling: the prompt, the refusal and the record's reader all read them) */
const raiseWords = (/** @type {{ field: string, old: number, new: number }} */ r) => (r.field === 'budgetUsd'
  ? refusalWords('bundle-run', 'raise-budget', { old: r.old, new: r.new })
  : refusalWords('bundle-run', 'raise-wall', { old: r.old / 60_000, new: r.new / 60_000 }));

/**
 * `bareloop run <bundle> --repo <path> [--model <id>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]`
 * `bareloop run <bundle> --resume <runid> [--repo <path>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]`
 * `<bundle>` is a bundle folder or the run name it was exported under (`job (run-N)`). A missing bundle, repo or model is asked for
 * (when there is something to ask: `canAsk`); a required answer left empty twice ends the command cleanly (exit 0, nothing run).
 * A cap typed ABOVE the signed one is shown back and needs `yes` (or `--yes`); the approval is recorded in the run's own folder.
 * @param {string[]} args
 * @param {{
 *   out: (s: string) => void, err: (s: string) => void, cwd: string,
 *   env: Record<string,string|undefined>, now: () => number, deps: any, keysHome?: string,
 *   ask?: (q: string) => Promise<string>, canAsk?: boolean, guided?: boolean,
 *   parseFlags: (a: string[]) => { positional: string[], flags: Record<string, string|true> },
 *   printReds: (reds: import('./bundle.js').Red[], err: (s: string) => void) => void,
 * }} ctx
 * @returns {Promise<number>}
 */
export async function bundleMain(args, {
  out, err, cwd, env, now, deps, keysHome, ask, canAsk = false, guided: guidedIn = false, parseFlags, printReds,
}) {
  const { positional, flags } = parseFlags(args);
  const askable = canAsk && typeof ask === 'function';
  const home = deps?.runlistHome;
  /** @type {string|undefined} */
  let bundleDirArg = positional[0];
  /** @type {string|undefined} */
  let repoArg = typeof flags.repo === 'string' ? flags.repo : undefined;
  const resumeArg = typeof flags.resume === 'string' ? flags.resume : undefined;
  const usage = () => {
    err('usage: bareloop run <bundle> --repo <path> [--model <id>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]\n'
      + '       bareloop run <bundle> --resume <runid> [--repo <path>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]\n'
      + '       <bundle> is a bundle folder or the name you exported it under, e.g. "my-job (run-3)"');
    return 1;
  };
  if (flags.resume === true) return usage();
  /** set once any required value had to be asked: the guided run also offers the optional caps */
  let guided = guidedIn;
  if (bundleDirArg === undefined) {
    if (!askable || !ask) return usage();
    const r = await askBundle({ ask, out, ...(home === undefined ? {} : { home }), none: refusalWords('bundle-run', 'no-bundles', {}), cancelled: refusalWords('bundle-run', 'no-bundle-chosen', {}) });
    if ('end' in r) return 0;
    bundleDirArg = r.ref;
    guided = true;
  }
  const found = resolveBundleRef(bundleDirArg, { ...(home === undefined ? {} : { home }), cwd });
  if (!found.ok) { err(found.why); return 1; }
  const bundleDir = found.dir;
  if (resumeArg === undefined && repoArg === undefined) {
    if (!askable || !ask) return usage();
    const r = await askRequired(ask, 'Repo (a folder that is a git repo with at least one commit): ');
    if (r === null) { out(refusalWords('bundle-run', 'no-repo-chosen', {})); return 0; }
    repoArg = r;
    guided = true;
  }

  // 1. readBundle — this must complete, clean, before anything else touches the bundle or
  // the repo. Any red (incl. bundle-tampered) stops here.
  const bundle = readBundle(bundleDir);
  if (!bundle.ok) { printReds(bundle.reds, err); return 1; }
  // hamr 2026-11-14 (piece 6): a bundle of a job made with PASS/FAIL examples or the old judge does not run; old runs are not repaired
  const oldJob = oldJobWords(bundle.spec);
  if (oldJob !== null) { err(oldJob); return 1; }

  // 1b. F128 — the bundle's OWN node_modules must carry `bareloop` before anything else
  // runs. Left unchecked, the close crashes deep inside runJob's close-first precheck with
  // a bare ERR_MODULE_NOT_FOUND, reported as an unhelpful generic close-red with no cure.
  const depsCheck = checkBundleDeps(bundleDir);
  if (!depsCheck.ok) { printReds(depsCheck.reds, err); return 1; }

  // 2. the caps. Lowering needs nothing; a cap typed ABOVE the signed one is shown back and signed by `yes` (hamr 2026-10-25).
  /** @type {{ budgetUsd?: number, maxWallMs?: number }} */
  const envelope = {};
  if (guided && askable && ask) {
    // a guided run offers the caps; Enter keeps the signed value
    const budgetAns = (await ask(`$ cap (Enter keeps $${bundle.spec.budgetUsd}${resumeArg === undefined ? '' : '; a higher number adds money'}): `)).trim();
    if (isQuit(budgetAns)) { out(refusalWords('bundle-run', 'nothing-chosen', {})); return 0; }
    if (budgetAns !== '') flags.budget = budgetAns;
    if (typeof bundle.spec.maxWallMs === 'number') {
      const wallAns = (await ask(`Time cap in minutes (Enter keeps ${bundle.spec.maxWallMs / 60_000}${resumeArg === undefined ? '' : '; a higher number adds time'}): `)).trim();
      if (isQuit(wallAns)) { out(refusalWords('bundle-run', 'nothing-chosen', {})); return 0; }
      if (wallAns !== '') flags.wall = wallAns;
    }
  }
  if (flags.budget !== undefined) {
    const n = Number(flags.budget);
    if (!Number.isFinite(n)) { err(refusalWords('bundle-run', 'bad-budget', { got: JSON.stringify(flags.budget) })); return 1; }
    envelope.budgetUsd = n;
  }
  if (flags.wall !== undefined) {
    const n = Number(flags.wall);
    if (!Number.isFinite(n)) { err(refusalWords('bundle-run', 'bad-wall', { got: JSON.stringify(flags.wall) })); return 1; }
    envelope.maxWallMs = n * 60_000;
  }
  const raises = capRaises(bundle.spec, envelope);
  const tighten = { ...envelope };
  for (const r of raises) delete tighten[r.field];
  const envCheck = checkEnvelope(bundle.spec, tighten);
  if (!envCheck.ok) { printReds(envCheck.reds, err); return 1; }
  /** the raises the person signed, recorded in the run's own folder once the engine has accepted the run */
  /** @type {{ field: string, old: number, new: number }[]} */
  let signedRaises = [];
  if (raises.length > 0) {
    for (const r of raises) out(raiseWords(r));
    if (flags.yes !== undefined) signedRaises = raises;
    else if (askable && ask) {
      const a = (await ask('Type yes to sign it: ')).trim().toLowerCase();
      if (isQuit(a)) { out(refusalWords('bundle-run', 'not-signed-quit', {})); return 0; }
      if (a !== 'yes') { err(refusalWords('bundle-run', 'raise-not-signed', {})); return 1; }
      signedRaises = raises;
    } else {
      printReds(raises.map((r) => ({ code: 'envelope-widen', path: r.field, detail: refusalWords('bundle-red', 'cap-raise', { value: r.new, field: r.field, signed: r.old }) })), err);
      return 1;
    }
  }

  // 3. blessing — BEFORE any key is read (the engine reads the key last).
  let signedBundle = false;
  const { manifest } = bundle;
  if (!bundle.blessing) {
    // The runid that ACTUALLY minted this bundle's own signed spec — the bridge VERSION
    // (base or shape fork; both ship into bridges/) whose recorded specHash equals the
    // resolved bundle spec's jobSpecHash. NOT the bridge's first history row: a job can be
    // re-exported/rebased many times, and only the version at THIS exact hash proves
    // anything for THIS bundle.
    const { approveHash: mintMatchHash } = resolveBundleSpec(bundle, bundleDir);
    let mintRunid = null;
    for (const b of bundle.bridges) {
      const versions = Array.isArray(b.versions) ? b.versions : [];
      const v = versions.find((/** @type {any} */ ver) => ver.specHash === mintMatchHash);
      if (v) { mintRunid = v.runid; break; }
    }
    // the bundle's own README (the operator questions) belongs on this first-run screen:
    // the engine, not this door, now refuses a missing key.
    let readme = null;
    try { readme = readFileSync(join(bundleDir, 'README.md'), 'utf8'); } catch { /* the hash alone */ }
    if (readme) out(readme);
    out('first run — this bundle has never been blessed on this machine.');
    out(mintRunid ? `minting run: ${mintRunid} (spine not bundled in v1)` : 'no version at this hash');
    out(`bundleHash: ${manifest.bundleHash}`);
    if (flags.approve !== manifest.bundleHash) {
      // typed at a terminal (the menu): show the hash and sign it with a typed yes, the cap raise's own confirm style (hamr 2026-10-25).
      // Flags only: `--approve <hash>` is still the way (`--yes` signs caps, not a bundle).
      if (askable && ask && flags.approve === undefined) {
        const a = (await ask('Type yes to sign it: ')).trim().toLowerCase();
        if (isQuit(a)) { out(refusalWords('bundle-run', 'not-signed-quit', {})); return 0; }
        if (a !== 'yes') { err(refusalWords('bundle-run', 'bundle-not-signed', {})); return 1; }
        signedBundle = true;
      } else {
        err(refusalWords('bundle-run', 'approve-required', { hash: manifest.bundleHash }));
        return 1;
      }
    }
  } else {
    const vb = verifyBlessing(bundle);
    if (!vb.ok) { printReds(vb.reds, err); return 1; }
    if (flags.approve) out(refusalWords('bundle-run', 'approve-ignored', {}));
  }

  // 4. the tree — refuse a non-repo, a repo with no commit, or a collision; ALWAYS fresh,
  // never reused (a reused worktree reads last run's edits as "already-green" — the
  // negative POC's exact finding). Only PLANNED here: the engine creates it (prepareTree)
  // after its own $0 refusals, so a refusal leaves no worktree behind. A RESUME is the one
  // exception: it re-enters the SAME worktree its halted run left (recorded in that run's
  // `run.json`), and a gone tree is a stop, never a silent fresh start.
  // P5-R (hamr 2026-10-02: one run, one id, one file): a RESUME is the same run — same runid, same run dir, same
  // spine; the engine appends the new leg to it. Only a fresh run mints an id.
  const runid = resumeArg !== undefined ? resumeArg : now().toString(36);
  /** @type {string} */
  let repo;
  /** @type {string} */
  let seed;
  /** @type {string} */
  let worktree;
  /** @type {string|null} */
  let deadSpine = null;
  /** the run's own first-leg stamp, kept when a later leg rewrites `run.json` (it is the run's start, not the leg's) @type {string|null} */
  let firstAt = null;
  if (resumeArg !== undefined) {
    if (!/^[a-z0-9]+$/.test(resumeArg)) { err(refusalWords('bundle-run', 'resume-bad-id', { id: JSON.stringify(resumeArg) })); return 1; }
    const deadRunJson = join(bundleDir, 'runs', resumeArg, 'run.json');
    /** @type {any} */
    let rec;
    try { rec = JSON.parse(readFileSync(deadRunJson, 'utf8')); } catch {
      err(refusalWords('bundle-run', 'resume-no-record', { id: resumeArg, file: deadRunJson }));
      return 1;
    }
    if (typeof rec?.worktree !== 'string' || typeof rec?.seed !== 'string' || typeof rec?.repo !== 'string') {
      err(refusalWords('bundle-run', 'resume-no-tree', { id: resumeArg, file: deadRunJson }));
      return 1;
    }
    if (repoArg !== undefined && resolve(cwd, repoArg) !== rec.repo) {
      err(refusalWords('bundle-run', 'resume-other-repo', { repo: repoArg, id: resumeArg, used: rec.repo }));
      return 1;
    }
    if (!existsSync(rec.worktree)) {
      err(refusalWords('bundle-run', 'resume-tree-gone', { id: resumeArg, tree: rec.worktree }));
      return 1;
    }
    repo = rec.repo;
    seed = rec.seed;
    worktree = rec.worktree;
    if (typeof rec.at === 'string') firstAt = rec.at;
    deadSpine = join(bundleDir, 'runs', resumeArg, 'spine.jsonl');
  } else {
    repo = resolve(cwd, /** @type {string} */ (repoArg));
    try {
      seed = execFileSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    } catch (e) {
      err(refusalWords('bundle-run', 'repo-not-git', { repo: repoArg, message: /** @type {Error} */ (e).message }));
      return 1;
    }
    worktree = worktreePath(repo, runid);
    if (existsSync(worktree)) { err(refusalWords('bundle-run', 'worktree-exists', { tree: worktree })); return 1; }
  }

  // 5. resolve (in-memory $BARELOOP_BUNDLE substitution) + tighten. The envelope tightens
  // the ACTUAL spec that runs (budgetUsd/maxWallMs have no separate override — the library
  // reads them off the spec itself), so the hash is computed AFTER tightening: the door
  // mints its own approval over the exact spec it hands the engine, never over the
  // untightened one. The bundleHash a human approved never changes.
  const runSpec = resolveBundleSpec(bundle, bundleDir).spec;
  if (envelope.budgetUsd !== undefined) runSpec.budgetUsd = envelope.budgetUsd;
  if (envelope.maxWallMs !== undefined) runSpec.maxWallMs = envelope.maxWallMs;
  const approveHash = jobSpecHash(runSpec);

  const runDir = join(bundleDir, 'runs', runid);
  const spineFile = join(runDir, 'spine.jsonl');
  // `run.json` is written by EVERY leg (a resume leg's points at the SAME worktree/seed): it is
  // the bundle-local, always-present record of where the tree is — history.jsonl is written only
  // at job-end (a killed run has none) and the run list is machine-global.
  const prepareTree = () => {
    if (deadSpine === null) {
      addWorktree(repo, worktree);
    }
    mkdirSync(runDir, { recursive: true });
    // a raised cap the person signed: who, old, new, at — appended beside the run's own records (never rewritten)
    if (signedBundle) {
      appendFileSync(join(runDir, 'approvals.jsonl'), `${JSON.stringify({
        type: 'bundle-approve', who: userInfo().username, bundleHash: manifest.bundleHash, at: new Date(now()).toISOString(),
      })}\n`);
    }
    for (const r of signedRaises) {
      appendFileSync(join(runDir, 'approvals.jsonl'), `${JSON.stringify({
        type: 'cap-raise', who: userInfo().username, field: r.field, old: r.old, new: r.new, at: new Date(now()).toISOString(), bundleHash: manifest.bundleHash, approveHash,
      })}\n`);
    }
    writeFileSync(join(runDir, 'run.json'), `${JSON.stringify({
      runid, worktree, seed, repo, at: firstAt ?? new Date(now()).toISOString(),
    }, null, 2)}\n`);
  };

  // 5b. the model: the one the bundle's spec names. A spec that names none takes the one the person picks from the Settings lines.
  if (!bundle.spec.model && typeof flags.model !== 'string' && askable && ask) {
    const lines = chatLines(rowsForHome(keysHome, env));
    if (lines.length > 0) {
      out('This bundle names no model. Models ticked in Settings:');
      lines.forEach((l, i) => out(`  ${i + 1}  ${l.label}`));
      const pick = await askRequired(ask, 'Model (a number): ');
      if (pick === null) { out(refusalWords('bundle-run', 'no-model-chosen', {})); return 0; }
      const hit = /^\d+$/.test(pick) ? lines[Number(pick) - 1] : undefined;
      if (!hit) { err(refusalWords('bundle-run', 'not-a-number', { pick })); return 1; }
      flags.model = hit.model;
      flags.provider = hit.slot;
    }
  }

  // 6. the engine. `deps` passes through exactly as `bareloop run-u` passes it, so every
  // test seam (provider/providerFor/judgeProvider/runlistHome/keysHome) is the same one.
  let engineCode;
  try {
    /** @type {import('./userrun.js').RunOpts} */
    const opts = {
      workdir: worktree,
      seed,
      approve: approveHash,
      // an exported bundle follows the run-u rule: a spec that names no model takes `--model <id>` (+ `--provider <KEY>` when two keys tick it)
      ...(typeof flags.model === 'string' ? { model: flags.model } : {}),
      ...(typeof flags.provider === 'string' ? { providerKey: flags.provider } : {}),
      deps: { ...deps, env, out, err, ...(keysHome === undefined ? {} : { keysHome }) },
      bundle: {
        runid,
        runDir,
        // the bare re-invocation prefix; the leg's OWN tightened ceilings (only those the person passed) ride as
        // DATA so the engine, which knows the halt kind and the spend, spells the printed line. Text only.
        invoke: `bareloop run ${bundleDirArg} --repo ${repo}${typeof flags.model === 'string' ? ` --model ${flags.model}` : ''}${typeof flags.provider === 'string' ? ` --provider ${flags.provider}` : ''}`,
        tightened: {
          ...(envelope.budgetUsd === undefined ? {} : { budgetUsd: envelope.budgetUsd }),
          ...(flags.wall === undefined ? {} : { wallMin: Number(flags.wall) }),
        },
        signedBudgetUsd: bundle.spec.budgetUsd,
        printApprove: manifest.bundleHash,
        prepareTree,
      },
    };
    engineCode = deadSpine === null ? await startRun(runSpec, opts) : await resumeRun(deadSpine, { ...opts, spec: runSpec });
  } catch (e) {
    err(`${/** @type {Error} */ (e).message}`);
    return 1;
  }

  // 7. history + (on a first green) the blessing — off THIS run's own spine, tolerant of
  // a torn line. No job-end (a $0 refusal, a crash) means no history row, as ever.
  /** @type {any[]} */
  let events = [];
  // the outcome, spend and blessing below are read from this spine: a damaged line stops here rather than record less than happened
  try { events = existsSync(spineFile) ? readSpine(spineFile, 'throw').records : []; } catch (/** @type {any} */ e) { err(e.message); return 1; }
  // the LATEST leg's terminal: an earlier leg's job-end on the same file is a row already written for it
  const legs = legsOf(events);
  const je = legs.at(-1)?.jobEnd ?? null;
  if (!je) return engineCode;
  const outcome = je.outcome;
  const spentUsd = je.spentUsd ?? null;
  const spendComplete = je.spendComplete ?? null;
  // a green's work is committed on its work branch, like the panel does (the folder is kept; the merge stays yours)
  let commitLine = null;
  let commitFailed = false;
  if (isReusableGreen(outcome)) {
    try {
      const fin = commitWork(worktree, `bareloop: ${runSpec.job} (run ${runid})`);
      commitLine = fin.committed ? `final commit ${fin.sha}` : 'nothing left to commit';
    } catch (e) {
      commitFailed = true;
      commitLine = refusalWords('bundle-run', 'commit-failed', { message: String(/** @type {Error} */ (e).message).split('\n')[0] });
    }
  }
  let branch = null;
  try { branch = execFileSync('git', ['-C', worktree, 'rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim(); } catch { /* leave null — reported honestly below */ }
  appendHistory(bundleDir, {
    runid,
    at: new Date(now()).toISOString(),
    outcome,
    spentUsd,
    spendComplete,
    budgetUsd: runSpec.budgetUsd,
    maxWallMs: runSpec.maxWallMs ?? null,
    worktree,
    branch,
    bundleHash: manifest.bundleHash,
    approveHash,
    ...(signedRaises.length > 0 ? { capsRaised: signedRaises } : {}),
    // one row per LEG of the one run; the first leg's row keeps the shape it always had
    ...(legs.length > 1 ? { leg: legs.length } : {}),
  });
  // minted green ONLY on purpose: signing a bundle is arbiter territory, and an already-green proves nothing about the bundle's own work (guard: tests/already-green-delivers.test.js (e))
  if (outcome === 'green' && !bundle.blessing) {
    bless(bundleDir, {
      bundleHash: manifest.bundleHash, blessedAt: new Date(now()).toISOString(), runid, outcome, host: hostname(),
    });
  }

  // 8. the merge hints (the engine printed the outcome/spend readout).
  out(`branch    ${branch ?? refusalWords('bundle-run', 'branch-unknown', {})}`);
  out(`worktree  ${worktree}`);
  if (commitLine) out(`commit    ${commitLine}`);
  if (branch) out(`merge     git merge ${branch}   (merge stays human — this CLI never merges)`);
  out(`the worktree is kept until you remove it: git worktree remove ${worktree}`);
  // exit 0 ONLY for a real green — every other outcome exits 1 so a caller scripting
  // `bareloop run` off its exit code cannot mistake a red for a success. The engine's own
  // 2 (refusal) / 3 (spine leak) are preserved.
  if (commitFailed) return engineCode || 1;
  return engineCode || (isReusableGreen(outcome) ? 0 : 1);
}
