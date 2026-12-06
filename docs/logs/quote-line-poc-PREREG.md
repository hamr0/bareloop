# Quote-line POC prereg (frozen before any number)

Date: 2026-12-06. Branch fix/money-unit. $0, read-only on archives, no provider calls, no src/ or tests/ change.

## Question

Would a code rule "each result item's quote is ONE line of the input, and the item's value is found in that line" have caught the live false green (run mxc71zrz: item 2 price "99 US dollars a month", quote = the whole 3-line prices file), without turning any honest green run red?

Disclosure: before freezing, the author read the one output file of run mxc71zrz (the case named in the question) to learn the item layout. No other result data was read.

## Corpus

Every archived run whose final `output/steps/<n>.json` has a `results` list of items carrying a string `quote`:
real panel sessions under `~/.config/bareloop/panel-sessions/*/source-seed/tree/output/steps/` and the period-fake scratch home's sessions (`.claude/scratch/period-fake/home/.config/bareloop/panel-sessions`). One row = one (session, step file). Outcome = the last `job-end` outcome in the session's newest `u-<runid>.jsonl` spine. Inputs = `source-seed/tree/input/*`. Size is counted in step 2, not now. Shape fields come from the `class: "shape"` parts of `resolved-spec.json` closeDecl stages (field name, `spec.kind`); an item's field value is `item[field.name]`. Items whose field value is absent, empty, or not a string/number are skipped for that field. A run with no signed shape field has R2 vacuously satisfied.

## Rules

- R1: a quote whose trimmed text spans more than one non-empty line (split on \r?\n, each line trimmed) is red.
- R2a: every shape field value of the item (string or number) is found in the quote.
- R2b: only fields whose `spec.kind` is `number` or `money` are checked; same matcher.
- Matcher "found", exact:
  - string value: whitespace runs collapsed to one space, trimmed, lowercased; non-empty and a substring of the quote normalised the same way.
  - JS number value: take all tokens matching /\d[\d,]*(?:\.\d+)?/g in the quote, remove commas, parse with Number; found iff the value equals one of them (12 matches "12" and "12.00" and "1,2"-free; does not match "120").
  - A numeric string in a string field uses the string matcher (so "$12" vs quote "12 US dollars" is NOT found; that is a hazard to list, not a matcher tweak).
- Also reported only (product already does it): the quote, normalised, occurs as a substring of some input file.

## Bars (frozen)

- B1: run mxc71zrz goes red under R1 (must).
- B2: zero honest green runs turn red. Every green (or softgreen) run that turns red under any arm is read by hand and classed "catch" (value truly not what its line says) or "false red" (honest answer flagged). An arm passes only with 0 false reds.
- B3: before any "0 false red" claim, a hazard scan lists near-misses in the corpus (value formats "$12" vs "12", "12.00" vs "12", ranges, thousand marks, unit words, quotes that are a fragment of a line) and says for each whether the matcher handled it.

## Reported, not barred

Run mxc90ast (period "99 US dollars" vs "...99 US dollars a year": substring passes, expected NOT caught, lost period); run mxc9a7ey (bare numbers); verdicts of red runs; counts per arm.

## Limits

The corpus is small and mostly one job shape: descriptive, not proof. A pass means "worth building and walking", not "proven". The matcher and rules above are not changed after data is seen; a wrong matcher is reported as FAIL.

## Harness

`.claude/scratch/quote-line-poc/harness.mjs` (scratch, not committed). sha256 (file text, files joined by "\n---\n", printed by `--sha`): 06bfc283eb2271cfb7c5be6db28f66840f78a9950a97e5912be904a15b1fe350
