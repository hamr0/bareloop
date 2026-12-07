# Text rules replay, preregistration (frozen before any number)

Date: 2026-12-07. Branch fix/money-unit. Cost: $0 (no paid call, read-only replay).

Problem: a rubric answer file `output/steps/<n>.json` has `text` (read by the person), `cites`, maybe `results`. The close checks quotes and claim numbers, but nothing checks `text`. Run mxd2cdoh went green with text "...99 US dollars a year, which works out to about 8.25 US dollars a month..." (8.25 is on no input line).

Harness: `.claude/scratch/text-rules-replay/harness.mjs`, sha256 `207b352dd27f2cdc1a901201c619859a37a65b4f478d4b7a6726a9ea3fda96b6`. Frozen; any change needs a new amendment before it is rerun.

## Rules
- Input lines: the run's own saved input files (source-seed/tree/input/*), UTF-8, split on newlines, trimmed, empties dropped.
- Number reading: `readNums` copied verbatim from `.claude/scratch/quote-value-wide/recorder.mjs`. Two numbers are equal when read values are equal.
- T1: every number read in `text` equals some number read on some input line. Red if any fails; failing numbers listed. Side count (not part of the verdict): failing numbers that also appear in the job's own text (card.json jobText).
- T2: split `text` into sentences on [.!?;] followed by whitespace or end, and on newlines; strip markdown marks (bullets, `#`, `*`, `_`), collapse whitespace, lowercase, strip trailing punctuation, drop empties. Each sentence must equal one claim from any `cites` list of the same answer file, normalised the same way. Red if any has no equal claim. Side count: failing sentences contained in a claim or containing a whole claim (near-miss).
- A run with no or empty `text` is n/a for both. A run with several step files is red if any file is red.

## Corpus (each run once, green and red both, outcome recorded)
- `.claude/scratch/quote-value-wide/` (30), `qvw-old/` (5), `qvw-new/` (5), `period-fake/` (10): sessions listed in each results.jsonl, under that dir's home/.config/bareloop/panel-sessions.
- hamr's archive `~/.config/bareloop/panel-sessions/*` with a non-empty `text` in an answer file (read only). Outcome from the spine job-end, else unknown.
- Diversity reported by input kind (page snapshot: input starts `url: `; csv: a .csv input; else plain text) and by source dir.

## Reporting
Per rule: runs checked; reds among green runs and among red runs; every red with runid, source, input kind, outcome, failing numbers/sentences verbatim, the `text` (cut to 400 chars). The harness does NOT classify reds as honest or dishonest; the orchestrator reads them by hand. Must report: whether T1/T2 red run mxd2cdoh, side counts, runs.jsonl line count before/after (331 before).
