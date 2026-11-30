// The upstream ledger (module 4) — reactive lib/primitive incident monitoring.
// Design record: docs/logs/2026-07-11-upstream-ledger-design.md (adaptlearn
// POC'd spec) + its 2026-07-13 addendum: the bareloop event mapping. One
// append-only JSONL both the consumer (the panel, N6) and the maintainer read;
// the A1/A2/A3 upstream-ask flow, mechanized — evidence in, human judgment out.
//
// Doctrine this encodes:
// - Spines stay ground truth; the ledger is DERIVED and reconstructible
//   (delete it, re-run the collector over the corpus: same fold). Current
//   state is a fold, never a mutation — occurrence rows are cumulative deltas.
// - Idempotence is the collector contract: pass the FULL spine corpus each
//   time; counts are totals computed from what you pass, and a row appends
//   only when a key is new or its count grew.
// - suggestedAsk is a template seed for UPSTREAM-ASKS, never auto-filed —
//   filing stays human (the arbiter line, maintainer form). Status rows
//   (open → filed → fixed → consumed) are human-appended; this module only
//   folds them.
// - capability-gap (cap-halt + request-red in one spine) ships but is dormant
//   in N2: a request-red is a job-validation red today, so the job never runs.
//   It goes live when in-loop admission lands (2b deferral).

import { appendFileSync, existsSync } from 'node:fs';
import { basename } from 'node:path';
import { createHash } from 'node:crypto';
import { HITL_PAUSE, HITL_DECISION_RED } from './declaredclose.js';
import { legsOf, legsWallMs, readJsonl, isResumedLeg } from './legs.js';

/** severity order, worst-first (the fold's display order; frequency ranks within) */
export const LEDGER_CLASSES = Object.freeze([
  'silent-degradation', // A3: a degraded primitive throws nothing — only the known-answer smoke reds it
  'runtime-red',        // a store/verb threw at runtime
  'provider-red',       // the provider path failed (bare-agent territory)
  'pricing-red',        // F6: a result carried no priced cost — the cap went blind
  'capability-gap',     // a locked verb was requested AND the run cap-halted
  'broken-close',       // consumer-attributed: the arbiter itself cannot run
  'request-red',        // admission demand for a locked-but-listed verb
  'retention-red',      // litectx retention failed on-green (green stands, mints nothing)
  'config-red',         // drafting friction — bareloop's own schema/prompt indicted
]);

/** @typedef {{spine: string, seq: number}} Sample */
/** @typedef {{key: string, class: string, lib: string, verb: string, sig: string, detail: string, sample: Sample}} Occurrence */
/** @typedef {{key: string, lib: string, verb: string, class: string, sig: string, detail: string, occurrences: number, samples: Sample[], suggestedAsk: string, status: string, ref?: string}} FoldEntry */

const DETAIL_MAX = 300;
/** paths and numbers are run-local noise: normalize them so the same bug
 * across runs dedupes and distinct bugs in one verb don't merge */
const normalizeDetail = (/** @type {unknown} */ s) => String(s ?? '')
  .replace(/(?:~|\.{1,2})?\/[^\s"'`):,]+/g, '<path>')
  .replace(/\d+(?:\.\d+)?/g, '#')
  .slice(0, DETAIL_MAX);
const sigOf = (/** @type {string} */ normalized) => createHash('sha256').update(normalized).digest('hex').slice(0, 8);

// The prose fallback for attributing a store failure to a verb. This list came
// from config-v1's hook vocabulary, which was deleted with that path (PRD
// v1.32); it is relocated here VERBATIM rather than re-derived, so classification
// behaviour is byte-identical across the deletion. Re-aiming it at litectx's own
// verb names would be a behavioural change and belongs in its own commit — two
// levers in one diff make the delta unattributable to either.
const SNIFF_VERBS = Object.freeze(['recall', 'compress', 'stash', 'remember']);
const VERB_RE = new RegExp(`\\b(${SNIFF_VERBS.join('|')})\\b`);
const QUOTED_VERB_RE = /"([a-z0-9-]+)"/;

/** The deliberate escalation exclusions as a RUNTIME set, not prose: anything
 * outside {classified} ∪ {this} is an unmapped class and gets counted (see the
 * escalation branch). Kept beside the doc comment on classifyIncidents, which
 * explains WHY each one classifies to nothing. */
const EXCLUDED_ESCALATIONS = new Set([
  'cap-halt',           // a budget story, not a lib bug
  'wall-halt',          // the TIME budget's version of the same story (T, PRD v1.27)
  'stopped',            // the PERSON's stop (P5 item 5) — a checkpoint, never a lib bug
  // A stall is the ABSENCE of beats, not an observed provider failure: nothing
  // saw the transport fail, so the typed-lib route rendered a live ask reading
  // "bare-agent: the provider path failed — worker stalled…" and aimed a bug at
  // the wrong package. Excluded on the wall-halt shape (operator ruling
  // 2026-07-31): the F66 fuse firing is OUR governance working, and the stall
  // evidence still rides the spine's own escalation event, which is where a
  // real upstream ask would be sourced from anyway.
  'step-stalled',
  'step-variance',      // A's replan trigger: a planning story, never a lib bug
  // Governance working as intended — and no longer minted anywhere in this tree
  // (a denial streak is a bounded attempt, not a terminal). Kept listed because
  // this set is the EXECUTABLE excluded-set: dropping a name does not delete the
  // category, it re-files any future emission of it as a counted capability gap.
  'gate-red',
  'smoke-red',          // already counted via primitive-smoke
  'hitl-close',         // by design: a human is the close
  // N4 slice 1 — the hitl class's own terminals, and each is here for its own
  // reason rather than by family resemblance. `hitl-pause` is a CHECKPOINT (the
  // cap-halt story with a person instead of a budget: the run stopped because it
  // reached the one stage a machine cannot render). `hitl-decision-red` is an
  // honest refusal of the OPERATOR's own input, exactly like `close-unsupported`
  // below, and the one direction that would be wrong is filing either of them as
  // a capability gap against a library that did nothing.
  //
  // MINTED, never borrowed: the legacy `hitl-close` above is the deleted path's
  // close TYPE and keeps its own meaning. Reusing that name would have made two
  // different facts one number (the `step-stalled` lesson).
  HITL_PAUSE,
  HITL_DECISION_RED,
  // LEGACY, read-only, and a bare STRING on purpose (the `gate-red` precedent
  // above): `hitl-cancel` was the third door's terminal until 2026-08-17, when
  // cancel was deleted in favour of a pause that can resume. Nothing in this tree
  // mints it any more — there is no constant left to import — but this set is the
  // EXECUTABLE excluded-set, and dropping a name does not delete the category: it
  // re-files any spine that still CARRIES one as a counted capability gap against
  // a library that did nothing. A reader must keep recognising what a writer can
  // no longer write.
  'hitl-cancel',
  'close-unsupported',  // honest refusal, by design
  // Close authoring (M4, D13) — the interview refusing a job we cannot close: a
  // genre we do not run, a job with no seed to measure against, a locked kind.
  // Honest refusal, exactly like `close-unsupported` above, and excluded for a
  // SECOND reason that matters more: the demand is already counted once, as the
  // `request-red` the same refusal emits with `lib: 'bareloop'` stamped at its
  // emit site. Counting the escalation too would double every refusal in the one
  // number the admission path exists to measure.
  'close-unauthorable',
  // Layer 3 (D2 split): the bridge load gate refused a wrong-KIND recipe at the door.
  // That is the mechanism WORKING — every recipe from a different day is a candidate for
  // refusal, and the run stopped having spent nothing. Filing it upstream would aim a bug
  // report at a library for our own gate doing its job (the step-stalled lesson).
  'recipe-stale',
  // Layer 3 (D7/D3) — the reuse runner's own three stops. Each is the ENVELOPE or the
  // OPERATOR speaking, never a library failing: `reuse-exhausted` is the pre-authorized
  // number of tries being spent (the money/time story, exactly like cap-halt);
  // `selection-refused` is the model declining a pinned workflow, which D3 requires it to
  // be able to do; `selection-red` is a model answer that was not the one JSON object it
  // was asked for — a behaviour, not a transport fault (a real transport fault out of the
  // selection call is classified as `provider-red` and is NOT excluded).
  'reuse-exhausted',
  'selection-refused',
  'selection-red',
  // Layer 3 (module C) — a RESUME that refuses to continue: the seed was signed under a
  // different envelope, or the workflow the killed run was part-way through is no longer
  // in the registry. Both are the operator's own state speaking (a stale signature, an
  // edited registry), and both stop having run nothing.
  'resume-red',
  // v1.57 §3 — the work branch could not be created: the patient is not a git checkout,
  // or its branch namespace is too crowded to find a free name. The operator's own state
  // speaking, exactly like `registry-red` below, and the run stopped having spent nothing.
  // Filing it upstream would aim a bug report at a library for a patient nobody prepared.
  'branch-red',
  'registry-red',       // the operator-supplied registry path does not exist — a typo, not a bug
  'envelope-red',       // the envelope does not compose with the signed spec — operator input
  // the reuse runner also STOPS on the three answers no further try could change, and
  // escalates each under its own name. Both are operator-input stories: an unsigned spec
  // version and a spec that will not validate. (`smoke-red` is already excluded above.)
  'unapproved-spec',
  'job-red',
  'close-timeout',      // close-verdict reds: the arbiter's own named terminals
  'close-killed',       // (F17) — operator/environment stories, never a suite lib
  'close-crashed',
]);

/** suggestedAsk templates — seeds for UPSTREAM-ASKS entries, never auto-filed */
const ASKS = /** @type {Record<string, (o: {lib: string, verb: string, detail: string}) => string>} */ ({
  'silent-degradation': (o) => `${o.lib}: \`${o.verb}\` failed its known-answer smoke — ${o.detail}`,
  'runtime-red': (o) => `${o.lib}: \`${o.verb}\` threw at runtime — ${o.detail}`,
  'provider-red': (o) => `bare-agent: the provider path failed — ${o.detail}`,
  'pricing-red': (o) => `bare-agent: a provider result carried no priced cost (unpriced is never free, F6) — ${o.detail}`,
  // same rule as request-red below (capability-gap is its cap-halted form): the
  // ask is seeded at the STAMPED target, so a bareloop-catalogue refusal cannot
  // render as "bare-agent: …" — fixing the occurrence's lib alone would leave the
  // misattribution intact in the one field a human actually files from
  'capability-gap': (o) => `${o.lib}: locked \`${o.verb}\` was requested and the run cap-halted — admission candidate`,
  'broken-close': (o) => `job owner: the close itself cannot run — ${o.detail}`,
  // the target is the STAMPED lib, never a hardcoded package: a bareloop-catalogue
  // refusal (a locked verdict type) must not seed an ask that reads "bare-agent: …"
  'request-red': (o) => `${o.lib}: admission — locked \`${o.verb}\` requested by a job spec — demand evidence, never a grant`,
  'retention-red': (o) => `litectx: on-green retention failed — ${o.detail}`,
  'config-red': (o) => `bareloop: drafting friction at ${o.verb} — ${o.detail}`,
});

/**
 * Classify one spine's events into incident occurrences (the design table in
 * bareloop vocabulary). Deliberate exclusions — bare cap-halt (a budget story),
 * close-verdict reds and artifact-red (worker stories, the §5b line), gate-red
 * (governance working as intended), pr-red (operator environment, not a suite
 * lib), smoke-red escalations (already counted via primitive-smoke), step-stalled
 * (our own fuse firing on an ABSENCE of beats — no observed lib failure to file),
 * hitl-close
 * and close-unsupported (by design) — classify to nothing.
 * @param {any[]} events one spine's parsed events, in seq order
 * @param {{spine?: string}} [opts] spine id stamped into samples
 * @returns {Occurrence[]}
 */
export function classifyIncidents(events, { spine = 'spine' } = {}) {
  /** @type {Occurrence[]} */
  const occs = [];
  let capHalted = false;
  /** @type {(ev: any, cls: string, lib: string, verb: string, rawDetail: unknown) => void} */
  const add = (ev, cls, lib, verb, rawDetail) => {
    const detail = normalizeDetail(rawDetail);
    const sig = sigOf(detail);
    occs.push({ key: `${lib}:${verb}:${cls}:${sig}`, class: cls, lib, verb, sig, detail, sample: { spine, seq: ev.seq } });
  };

  for (const ev of events) {
    if (ev.type === 'primitive-smoke' && ev.ok === false) {
      add(ev, 'silent-degradation', ev.primitive ?? 'unknown', 'smoke', ev.detail);
    } else if (ev.type === 'retention-red') {
      add(ev, 'retention-red', 'litectx', 'remember', ev.detail);
    } else if (ev.type === 'cap-halt') {
      capHalted = true; // not an incident alone — see capability-gap below
    } else if (ev.type === 'config-red') {
      // in bareloop the config is model-drafted against OUR schema description:
      // a repeated signature indicts the drafting prompt/schema, i.e. bareloop
      add(ev, 'config-red', 'bareloop', String(ev.path ?? 'config').split('.')[0] || 'config', `${ev.code} at ${ev.path}: ${ev.detail ?? ''}`);
    } else if (ev.type === 'job-red' && ev.code === 'request-red') {
      // the structured fields win; the prose-quoted verb stays as the fallback
      // for spines written before the field existed, and the hardcoded
      // 'bare-agent' lib stays as the fallback for the same reason — it was the
      // only territory `request-red` had when the field did not exist.
      //
      // One code, TWO territories: a locked TOOL verb is demand against the
      // worker-surface package; a locked VERDICT type (and, when D13 lands, a
      // genre refusal) is demand against bareloop's OWN catalogue and must never
      // seed an upstream ask. The lib is stamped at the emit site (src/job.js)
      // per the typed-lib rule — deriving it here from the code or the path is
      // exactly the BA-2 misattribution class. A new bareloop-territory
      // request-red therefore routes correctly by stamping its own lib, with no
      // change to this branch.
      add(ev, 'request-red', ev.lib ?? 'bare-agent', ev.verb ?? (String(ev.detail ?? '').match(QUOTED_VERB_RE) ?? [])[1] ?? 'unknown', ev.detail);
    } else if (ev.type === 'escalation') {
      if (ev.category === 'broken-close') {
        add(ev, 'broken-close', 'consumer', 'close', ev.detail);
      } else if (ev.category === 'provider-red') {
        // the runner's transport-throw seam (design table: retry-exhausted seam)
        add(ev, 'provider-red', 'bare-agent', 'provider', ev.detail ?? ev.decision);
      } else if (ev.category === 'pricing-red') {
        add(ev, 'pricing-red', 'bare-agent', 'pricing', ev.decision ?? ev.detail);
      } else if (ev.category === 'interpreter-red') {
        // `step-stalled` (the F66 stall fuse) used to ride this branch on a
        // typed-lib argument. It is now a named EXCLUSION: StallError stamps
        // `lib:'bare-agent'` at the throw site, so the ask rendered as
        // "bare-agent: the provider path failed — worker stalled…" — but a stall
        // is the ABSENCE of beats; nothing observed the provider path fail, and
        // the upstream package got aimed at for our own governance firing.
        //
        // the design split: a store verb in the detail → runtime-red (verb→lib
        // map); a worker-loop/provider failure → provider-red; neither is
        // still counted (runtime-red, lib unknown) — never silently dropped
        const detail = String(ev.detail ?? '');
        // The STRUCTURED field wins, prose stays the fallback for spines written
        // before it existed (the request-red contract above). Prose alone
        // misfiled deterministically: interpret.js prefixes every worker-loop
        // error with "worker loop:", and the verb sniff ran first, so a
        // bare-agent transport failure whose text merely said "recall" was
        // billed to litectx — wrong upstream asked, real regression hidden.
        if (ev.lib === 'bare-agent') add(ev, 'provider-red', 'bare-agent', 'provider', detail);
        else if (ev.lib === 'litectx') add(ev, 'runtime-red', 'litectx', (detail.match(VERB_RE) ?? [])[1] ?? 'store', detail);
        else {
          const verb = (detail.match(VERB_RE) ?? [])[1];
          if (verb || /\blitectx\b/.test(detail)) add(ev, 'runtime-red', 'litectx', verb ?? 'store', detail);
          else if (/worker loop|provider/i.test(detail)) add(ev, 'provider-red', 'bare-agent', 'provider', detail);
          else add(ev, 'runtime-red', 'unknown', 'middle', detail);
        }
      } else if (!EXCLUDED_ESCALATIONS.has(String(ev.category))) {
        // The exclusions above are DELIBERATE and now executable (see the set):
        // a category that is neither classified nor named there is a NEW or
        // renamed failure class, and the four-way chain used to drop it into
        // exactly the same silence as a deliberate skip — a whole class could
        // leave the ledger with no red, no count, nothing to notice. Counted
        // against bareloop: a stale emit→classify mapping is OUR bug.
        add(ev, 'runtime-red', 'bareloop', 'escalation', `unclassified escalation category "${ev.category}": ${ev.detail ?? ev.decision ?? ''}`);
      }
    }
  }

  if (capHalted) {
    // capability-gap: the run hit its cap in a spine that also asked for a
    // locked verb — the strongest admission evidence there is (design table).
    // STILL DORMANT, exactly as the module header says: a request-red is a
    // job-validation red, validateJob returns not-ok on any red and run.js
    // returns on a validation red, so a request-red and a cap-halt cannot share
    // one spine today. What follows is a latent-consistency fix at a documented
    // dormant seam, not a live bug fix.
    //
    // The territory comes from the OCCURRENCE, never from a hardcoded package.
    // capability-gap inherits request-red's two territories: a locked TOOL verb
    // is demand against the worker-surface package, a locked VERDICT type is
    // demand against bareloop's OWN catalogue. The request-red rows above
    // already carry the lib stamped at their emit site (src/job.js), so reading
    // it here is the typed-lib rule; re-hardcoding 'bare-agent' would seed an
    // upstream ask for our own refusal — the BA-2 misattribution class. The
    // sibling request-red site was fixed on this branch and this one was missed;
    // a fix landing at one of two identical sites is the class already paid for
    // once here (the ripgrep install that landed in ci.yml but not publish.yml).
    //
    // The dedup key is (verb, lib), not verb alone. The ledger's own occurrence
    // key already carries lib, so folding on the verb would merge two
    // territories into one row and attribute it to whichever lib the Set
    // happened to hold first — an arbitrary target, which IS the defect. One
    // gap per (territory, verb) costs nothing and each carries an honest one.
    // The key is JSON, not a joined string: a delimiter that can appear in
    // either half makes ("a-b","c") and ("a","b-c") the same key, and picking
    // an "impossible" delimiter is a guess about names neither of these two
    // vocabularies has promised to keep.
    const halt = events.find((e) => e.type === 'cap-halt');
    const seen = new Set();
    // .filter() snapshots before add() appends, so the loop cannot feed itself
    for (const o of occs.filter((x) => x.class === 'request-red')) {
      const dedup = JSON.stringify([o.lib, o.verb]);
      if (seen.has(dedup)) continue;
      seen.add(dedup);
      add(halt, 'capability-gap', o.lib, o.verb, `locked "${o.verb}" requested and the run cap-halted`);
    }
  }
  return occs;
}

/**
 * Fold ledger rows to current state — latest cumulative count per key, latest
 * human-appended status riding on top (default 'open'). A status row for a key
 * with no incident row still folds (occurrences 0): a human note must never
 * silently vanish.
 * @param {any[]} rows parsed ledger rows, in seq order
 * @returns {Record<string, FoldEntry>}
 */
export function foldLedger(rows) {
  /** @type {Record<string, FoldEntry>} */
  const fold = {};
  for (const row of rows) {
    if (row.type === 'lib-incident') {
      const prev = fold[row.key];
      const { seq: _seq, ts: _ts, type: _type, ...fields } = row;
      // incident fields refresh; a human-appended status must ride on top
      fold[row.key] = { ...fields, status: prev?.status ?? 'open', ...(prev?.ref !== undefined ? { ref: prev.ref } : {}) };
    } else if (row.type === 'lib-incident-status') {
      /** @type {FoldEntry} */
      const prev = fold[row.key] ?? { key: row.key, lib: 'unknown', verb: 'unknown', class: 'unknown', sig: '', detail: '', occurrences: 0, samples: [], suggestedAsk: '', status: 'open' };
      fold[row.key] = { ...prev, status: row.status, ref: row.ref };
    }
  }
  return fold;
}

const SAMPLES_MAX = 5;

/**
 * Compute the append-only delta rows: group occurrences by key; a row is due
 * only when the key is new or its corpus total grew past the folded count.
 * detail is first-seen (the fold's wins); samples are the corpus's first few.
 * @param {Record<string, FoldEntry>} fold current ledger state
 * @param {Occurrence[]} occurrences the FULL corpus's occurrences
 * @returns {object[]} lib-incident rows, unstamped (no seq/ts)
 */
export function ledgerDeltas(fold, occurrences) {
  /** @type {Map<string, Occurrence[]>} */
  const byKey = new Map();
  for (const o of occurrences) {
    const group = byKey.get(o.key) ?? [];
    group.push(o);
    byKey.set(o.key, group);
  }
  const rows = [];
  for (const [key, group] of byKey) {
    const prev = fold[key];
    if (prev && group.length <= prev.occurrences) continue;
    const first = group[0];
    const detail = prev?.detail || first.detail;
    rows.push({
      type: 'lib-incident', key, lib: first.lib, verb: first.verb, class: first.class, sig: first.sig,
      detail, occurrences: group.length, samples: group.slice(0, SAMPLES_MAX).map((o) => o.sample),
      suggestedAsk: ASKS[first.class]({ lib: first.lib, verb: first.verb, detail }),
    });
  }
  return rows;
}

/**
 * The collector: read the ledger, classify the FULL spine corpus, append the
 * deltas (spine conventions: type first, ts stamped last, seq continuing
 * monotonically across appends). Idempotent over the same corpus; the CLI
 * wrapping this lands at N5, the panel reads the same file at N6.
 * @param {{ledgerFile: string, spineFiles: string[]}} o spineFiles: the corpus
 *   (pass ALL of it each time — counts are totals, not increments)
 * @returns {{appended: object[], fold: Record<string, FoldEntry>}}
 */
export function updateLedger({ ledgerFile, spineFiles }) {
  const rows = existsSync(ledgerFile) ? readJsonl(ledgerFile, 'throw').records : [];
  const occurrences = spineFiles.flatMap((f) => classifyIncidents(readJsonl(f, 'throw').records, { spine: basename(f).replace(/\.jsonl$/, '') }));
  const deltas = ledgerDeltas(foldLedger(rows), occurrences);
  let seq = rows.reduce((m, r) => Math.max(m, r.seq ?? 0), 0);
  const appended = deltas.map((row) => {
    /** @type {Record<string, unknown>} */
    const stamped = { ...row, seq: ++seq };
    stamped.ts = new Date().toISOString();
    appendFileSync(ledgerFile, JSON.stringify(stamped) + '\n');
    return stamped;
  });
  return { appended, fold: foldLedger(rows.concat(appended)) };
}

// ── BA-21 pricing provenance: the READ side (REPORTING ONLY) ─────────────────
// bare-agent >=0.37 rides `rateSource` beside `pricing` on every metering payload,
// and the plan flow forwards it verbatim onto `worker-round`/`judge-round`/`worker-turn`
// (`rateSourceFields`, src/text.js — the write side).
//
// `judge-round`'s payload (src/kinds.js's `onJudgeCost({...})`) forwards `rateSource` from the
// judge Loop's per-call metering (`defaultJudgeLoop`, src/judged.js); a judge round whose loop
// carried none — and every judge round archived before this — reads UNKNOWN, by the archive rule.
//
// `pricing` is UNCHANGED and still strictly two-valued ('priced'|'unpriced'). Nothing
// below reads it, nothing below decides anything, and no new escalation category exists:
// the `pricing-red` halt in src/run.js keys on cost alone and stays the ONLY pricing
// signal with teeth. This is a READOUT — how much of a run's spend was priced by a rate
// nobody vouched for — and coupling it to run control would be a new refusal, which is
// arbiter territory.

/**
 * The two rate sources somebody VOUCHED for: `'provider'` (the provider reported its own
 * authoritative cost, e.g. the claude CLI's `total_cost_usd`) and `'caller'` (we passed
 * the rate in ourselves). Everything else bare-agent can report is a built-in guess.
 *
 * An ALLOW-LIST of vouched values, never a deny-list of guessed ones — this is the
 * load-bearing line of the whole signal, for two reasons.
 *
 * First: BOTH of bareloop's production models resolve to `'tier'`, not to `'default'`
 * (`claude-sonnet-5` and `claude-haiku-4-5-…` each match a recognized Claude tier by
 * model-id substring, so bare-agent prices them off a hardcoded tier rate that could
 * have drifted from Anthropic's). A "is this a guess?" test spelled
 * `rateSource === 'default'` would therefore read EVERY normal bareloop round as
 * confidently priced and see none of the population it exists to measure — this repo's
 * blind-instrument class, seven recorded instances, and not becoming the eighth.
 *
 * Second: written this way, any value bare-agent adds later that we do not recognise
 * reads as a GUESS rather than as vouched. The fail-safe direction, by construction.
 */
export const VOUCHED_RATE_SOURCES = Object.freeze(['provider', 'caller']);

/**
 * Read one spend record's rate PROVENANCE. Four-way, and the two absent-ish cases are
 * deliberately distinct facts:
 * - `'vouched'`  — a `VOUCHED_RATE_SOURCES` value: somebody stands behind the rate.
 * - `'guessed'`  — a rate was used and nobody vouched for it (`'tier'`, `'default'`, or
 *                  any future value we do not recognise).
 * - `'unpriced'` — `rateSource: null`: nothing was priced, so there was no rate to have
 *                  guessed. Upstream said so; we are not inferring it.
 * - `'unknown'`  — the record carries no `rateSource` at all. Every round archived before
 *                  this signal existed lands here and is NEVER backfilled: an absent label
 *                  is reported as unknown, never reconstructed, and never rounded up to
 *                  vouched (F6's unknown-is-never-zero, applied to provenance).
 * @param {any} record a `worker-round` / `judge-round` / `worker-turn` spine record
 * @returns {'vouched'|'guessed'|'unpriced'|'unknown'}
 */
export function rateProvenance(record) {
  if (!record || typeof record !== 'object' || !('rateSource' in record)) return 'unknown';
  const source = /** @type {any} */ (record).rateSource;
  if (source === undefined) return 'unknown'; // a key carrying no value taught us nothing
  if (source === null) return 'unpriced';
  return VOUCHED_RATE_SOURCES.includes(source) ? 'vouched' : 'guessed';
}

/**
 * THE ROUND RECORDS THE ONE LEDGER SUMS — as data, because two of them now exist
 * and a hand-spelled condition per record is how a paid call comes to be free.
 *
 * `worker-round` is the attempt's own spend, metered per ROUND rather than per
 * attempt-return (F12: a halted attempt's spend was invisible by 300×).
 * `judge-round` is the CLOSE's, and it is the first spend a close has ever had:
 * the judged floor (softgreen) buys a pinned locate call per artifact, and the
 * budget-identity rule is that a budget funds the attempt PLUS its close. Both
 * carry the honest `costUsd` — a null lands as `unpriced` and halts, never as $0.
 *
 * What is deliberately NOT here: `worker-result` / `worker-plan`, which are
 * attempt TOTALS of the same rounds and would double-count.
 */
export const ACCOUNTED_ROUND_TYPES = Object.freeze(['worker-round', 'judge-round']);

/** Record types that CARRY SPEND: the accounted rounds (`ACCOUNTED_ROUND_TYPES`, the ledger that
 * enforces the budget, F12) plus `worker-turn`. `judge-round` is the softgreen rung's judged floor: the first
 * spend a CLOSE has ever had, and a provenance readout that skipped it would be blind to the
 * one seam whose rate nobody has audited. `worker-turn` is the native surface's per-turn
 * attribution — unpriced by design (its cost is null; the one `worker-round` of kind `session` carries the real cost),
 * included so the readout covers every metering row the plan flow writes rather than only the ones carrying money.
 * The attempt-level totals (`worker-result`, `worker-plan`) are ECHOES of these same rounds and are excluded, for
 * the same reason the ledger excludes them: counting them double-counts.
 *
 * Built from the accounted list, not re-spelled — a spend-slicing instrument that misses a writer is the F45 class this
 * list exists to avoid, and `tests/ledger.test.js` still asserts the two agree. */
export const SPEND_RECORD_TYPES = Object.freeze([...ACCOUNTED_ROUND_TYPES, 'worker-turn']);

/**
 * The ONE spelling of "the model calls inside a window": the spend records whose `seq` falls in `(lo, hi]` (the open-closed interval every try
 * window, Audit rounds page and part list uses). In file order; a caller that needs them sorted sorts.
 * @param {any[]} records one spine's parsed records
 * @param {number} lo @param {number} hi
 * @returns {any[]}
 */
export function spendRoundsIn(records, lo, hi) {
  return records.filter((r) => r && SPEND_RECORD_TYPES.includes(r.type) && typeof r.seq === 'number' && r.seq > lo && r.seq <= hi);
}

/** @typedef {{rounds: number, usd: number, unpricedRounds: number}} ProvenanceBucket */

/**
 * How much of a run's spend was priced by a guess. Pure fold over one spine's events,
 * REPORTING ONLY — it mints nothing, halts nothing and refuses nothing.
 *
 * `usd` sums only FINITE costs; a round whose cost is not a finite number is counted in
 * `unpricedRounds` instead of being summed as $0 (F6 — unpriced is never free), so a
 * bucket's `usd` is a FLOOR whenever its `unpricedRounds` is non-zero.
 * @param {any[]} events one spine's parsed events
 * @returns {{vouched: ProvenanceBucket, guessed: ProvenanceBucket, unpriced: ProvenanceBucket, unknown: ProvenanceBucket}}
 */
export function spendProvenance(events) {
  /** @returns {ProvenanceBucket} */
  const bucket = () => ({ rounds: 0, usd: 0, unpricedRounds: 0 });
  const out = { vouched: bucket(), guessed: bucket(), unpriced: bucket(), unknown: bucket() };
  for (const ev of events ?? []) {
    if (!ev || !SPEND_RECORD_TYPES.includes(ev.type)) continue;
    const b = out[rateProvenance(ev)];
    b.rounds += 1;
    if (typeof ev.costUsd === 'number' && Number.isFinite(ev.costUsd)) b.usd += ev.costUsd;
    else b.unpricedRounds += 1;
  }
  return out;
}

/**
 * The priced-rounds spend floor + the working-time wall floor ({@link legsWallMs}),
 * derived straight off the spine's raw records — the same derivation a
 * died run's "at least …" figures use, factored out so build item 6
 * (2026-09-28) can hand a genuinely-still-running spine the identical
 * floor instead of "unknown" on the Run tab, without a second copy of this
 * math.
 * @param {any[]} records raw parsed spine records
 * @returns {{spendFloorUsd: number|null, wallFloorMs: number|null}}
 */
export function floorsFromRecords(records) {
  let spendSum = 0;
  let pricedCount = 0;
  for (const r of records) {
    if (!r || typeof r !== 'object' || !SPEND_RECORD_TYPES.includes(r.type)) continue; // worker-result echoes excluded by construction — not a spend type
    if (typeof r.costUsd === 'number' && Number.isFinite(r.costUsd)) { spendSum += r.costUsd; pricedCount += 1; }
  }
  const spendFloorUsd = pricedCount > 0 ? spendSum : null;

  // P5-R: a resumed run is one spine of several legs - the wall floor is the sum of each leg's own working window, the quiet time between
  // legs excluded (hamr 2026-10-02, 2A). The one wall reader is `legsWallMs` (src/legs.js): no second spelling of it here.
  const wallFloorMs = legsWallMs(legsOf(records.filter((r) => r && typeof r === 'object'))).ms;
  return { spendFloorUsd, wallFloorMs };
}

/**
 * One run's own spend, off its spine records: this LEG's figure (never the chain fold),
 * plus the drafting spend the run was signed with (counted once — on the first leg only).
 * @param {any[]} records ONE leg's records
 * @param {{ withDraft?: boolean }} [o] `withDraft: false` leaves the drafting spend out (a caller folding the CHAIN's own spend, which never held it)
 * @returns {{ usd: number, complete: boolean }}
 */
export function legSpend(records, { withDraft = true } = {}) {
  // every caller hands ONE leg's records: the leg's own job-start and job-end are what `legsOf` already read
  const own = legsOf(records)[0];
  const jobStart = own?.jobStart ?? null;
  const jobEnd = own?.jobEnd ?? null;
  const rounds = records.filter((r) => r && SPEND_RECORD_TYPES.includes(r.type));
  const pricedSum = rounds.reduce((a, r) => (typeof r.costUsd === 'number' && Number.isFinite(r.costUsd) ? a + r.costUsd : a), 0);
  const unpriced = rounds.filter((r) => !(typeof r.costUsd === 'number' && Number.isFinite(r.costUsd))).length;
  let usd = pricedSum;
  let complete = false;
  if (jobEnd) {
    const eng = jobEnd.engagementSpentUsd;
    usd = typeof eng === 'number' && Number.isFinite(eng) ? eng : pricedSum;
    complete = jobEnd.spendComplete === true && unpriced === 0;
  }
  // drafting spend: a RESUMED / door-rerun leg carries the flag again but the first leg already counted it. A resumed leg is the one that
  // begins with a `leg-resume` marker (`isResumedLeg`): `priorSpentUsd` is written only when the fold is above zero, so a resume after a $0
  // first leg has no such key and used to count the drafting a second time. The key still marks a door rerun (a new spine that inherits a fold).
  const resumed = isResumedLeg(records) || (!!jobStart && 'priorSpentUsd' in jobStart);
  if (withDraft && jobStart && !resumed && typeof jobStart.draftSpentUsd === 'number' && Number.isFinite(jobStart.draftSpentUsd) && jobStart.draftSpentUsd > 0) {
    usd += jobStart.draftSpentUsd;
    if (jobStart.draftSpendComplete === false) complete = false;
  }
  return { usd, complete };
}

/**
 * A WHOLE RUN's own spend (P5-R: a resumed run is one spine of several legs): the sum of each leg's own
 * figure ({@link legSpend}), never the declared chain fold. ONE basis — every leg's own rounds — so a leg is
 * counted once: the last leg's `job-end.spentUsd` also carries the earlier legs, and adding it to the
 * earlier legs' own figures would count them twice. A leg with no terminal (it died) is a floor, so the run
 * is `complete: false`. A spine with no marker is one leg and reads exactly as {@link legSpend} always did.
 * @param {any[]} records one spine's records
 * @param {{ withDraft?: boolean }} [o]
 * @returns {{ usd: number, complete: boolean, lastLegUsd: number }} `lastLegUsd`: the latest leg's own share (what a claim still held for it is measured against)
 */
export function runSpend(records, o = {}) {
  const legs = legsOf(records);
  if (legs.length === 0) return { usd: 0, complete: false, lastLegUsd: 0 };
  let usd = 0;
  let complete = true;
  let lastLegUsd = 0;
  for (const l of legs) {
    const s = legSpend(l.records, o);
    usd += s.usd;
    if (!s.complete) complete = false;
    lastLegUsd = s.usd;
  }
  return { usd, complete, lastLegUsd };
}

/**
 * What a FINISHED run's whole chain spent, for a caller that folds it forward (the review door's rerun opens a
 * new run under the same signed ceiling). One basis per shape: a spine of ONE leg is read by its terminal's own
 * chain total (`job-end.spentUsd`, which already carries whatever fold that leg inherited — what every door has
 * always read); a resumed run's several legs are the first leg's own inherited fold (spend the file does not
 * hold) plus each leg's OWN spend, so a later leg's terminal total — which also carries the earlier legs — is
 * never added on top of them. Not finite / no terminal = `usd: 0, complete: false` (never an exact-looking 0).
 * @param {any[]} records one spine's records
 * @returns {{ usd: number, complete: boolean }}
 */
export function chainSpend(records) {
  const legs = legsOf(records);
  const num = (/** @type {unknown} */ v) => typeof v === 'number' && Number.isFinite(v);
  if (legs.length <= 1) {
    const je = legs[0]?.jobEnd ?? null;
    const known = num(je?.spentUsd);
    return { usd: known ? je.spentUsd : 0, complete: known && je?.spendComplete !== false };
  }
  const head = legs[0].jobStart;
  let usd = num(head?.priorSpentUsd) && head.priorSpentUsd > 0 ? head.priorSpentUsd : 0;
  let complete = head?.priorSpendComplete !== false;
  for (const l of legs) {
    const s = legSpend(l.records, { withDraft: false });
    usd += s.usd;
    if (!s.complete) complete = false;
  }
  return { usd, complete };
}

