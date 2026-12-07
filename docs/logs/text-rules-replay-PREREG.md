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

## Round 2 (2026-12-07), frozen before any round-2 number

Round 1 is reported FAIL as frozen (16 T1 reds, 8 of them honest). Round 2 is a new frozen rule, not a re-tune of round 1's verdict.

Harness: `.claude/scratch/text-rules-replay/harness-r2.mjs`, sha256 `8c86a616c3ba388e81381fb3a43f4a92abc0c271c9bdf765fd673bdb92a714f2`. Frozen; writes `RESULTS-r2.json`. T2 is not part of round 2.

T1b = T1 (same `readNums`, same input lines) with exactly three changes:
1. A number in `text` also passes when its read value equals a number read in the job's own text (the session's card.json `jobText`, all lines, including `~` rules).
2. List numbering is ignored: on each line of `text`, a number at the very start of the line (after optional whitespace and optional markdown `#`/`-`/`*` marks) directly followed by `.` or `)` and then whitespace is not read.
3. Runs whose inputs include a CSV sheet are OUT of scope for T1b (reported separately as n/a-sheet; sheet totals are code's job, a separate question).

Corpus: the same as round 1, read the same way.

Pass bar (frozen): T1b reds every run whose text carries a number on no input line and not in the job text (the 8 faked runs mxcdhsc7, mxd0phvf, mxd0q7aa, mxd2cdoh, mxc91w31, mxc92pqh, mxc98eae, mxc99mdz must be red), and reds 0 runs the orchestrator reads as honest. The orchestrator reads every red by hand.

Stated limit (frozen): round 2 runs on the SAME corpus round 1 was read on, so a pass is a fit check, not evidence; evidence needs runs it was not shaped on.

## Amendment 2026-12-07 (hamr's ruling): the T1b reading moved to numbersWritten

The T1b number reading is now `numbersWritten` / `numberTokens` in src/text.js, the one owner shared with R3: a minus before a number counts (a signed token reads as both -n and n), and an unclear mark (exactly one mark then exactly three digits: 1.234, 1,234) has both readings, never a guess. This is a product change after round 2; round 2 itself is not re-scored and its verdict stands as frozen.
