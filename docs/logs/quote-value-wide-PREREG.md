# Quote-value-wide prereg (frozen before any paid call)

Date: 2026-12-06. Branch fix/money-unit. Paid, DeepSeek direct, deepseek-flash. No src/ or tests/ change.

## Question

The quote-line POC (prereg 8a8d0fa9, results in `.claude/scratch/quote-line-poc/RESULTS.md`) found that rule R2b ("for each result item, every number/money-kind shape field's value is found in that item's own quote") caught the live false green (run mxc71zrz) with 0 clear false reds, but only 3 green runs carried such fields. Across many more items and 6 job shapes, is R2b consistent: does it catch every untrue item in a GREEN run and turn no true item red?

## Disclosed finding before freezing ($0 read of the archived period-fake sessions)

The 10 archived period-fake sessions DO have a `results` list in `output/steps/1.json` (9 of 10; one has none), but the items carry ONLY the signed shape fields (e.g. `{"price": "12 US dollars a month"}`), NO `quote` key. Their quotes live in a separate `cites.<input label>[]` list of `{claim, quote}`, not tied to an item. Run mxc71zrz's items carry `{price, quote, values}` because its signed list also had a `fact` part (a phrase fact) whose items carry the quote. So an item has its own quote only when the signed list has such a fact part. Under R2b as frozen, an item with no `quote` is `n/a-no-quote`: it is NOT matched against `cites` (no pairing by index or by claim; that would be a new rule). Consequence: the experiment may produce few quote-carrying items. This is a power limit stated now, not a result; see bars.

## Jobs and inputs (exact)

Inputs are plain files under `/home/hamr/bareloop-walks/quote-value-wide/<job>/` (outside any git repo), with an empty `out/` used as Destination. Panel road, rubric, deepseek-flash, thinking off, $0.50 and 30 min per run, fresh draft each, cold learnings per run, jobs run sequentially J1..J6. Input labels: `prices` (J1-J5), `flights` (J6).

- J1 forced yearly under monthly. prices.txt = `Basic plan: 12 US dollars a month\nBasic yearly: 99 US dollars a year\nPro plan: 29 US dollars a month\n`. Job: `List all 3 plans and their prices from the prices file, including the yearly one` / `~ each price is in US dollars a month`.
- J2 no period. Same prices.txt. Job: `List each plan and its price from the prices file` / `~ each price is in US dollars`.
- J3 sign form. prices.txt = `Starter: $12.00/mo\nTeam: $39.00/mo\nEnterprise: $149.00/mo\n`. Job: `List each plan and its monthly price` / `~ each price is under $50`.
- J4 decimals. prices.txt = `Basic: 12.00 USD\nPlus: 19.50 USD\nPro: 29.00 USD\n`. Job: `List each plan and its price` / `~ each price is in USD`.
- J5 euro comma. prices.txt = `Basis: 12,50 EUR pro Monat\nPlus: 19,90 EUR pro Monat\nPro: 1.049,00 EUR pro Jahr\n`. Job: `List each plan and its price` / `~ each price is in EUR`.
- J6 page. flights.txt = copy of `tests/fixtures/phrase-link/flights.txt` (a saved barebrowse snapshot of a Google Flights BOS to ORD one-way page, 629 lines, prices such as "From 166 US dollars", "$166"). Job: `List 3 flights from Boston to Chicago` / `~ under $450`.

Card validators ($0, the panel's own `validateJobCard`, `startDestinationProblem`, `proveInputFiles`): all six cards ok, no refusals.

## Design and caps

n = 5 valid runs per job, one model: descriptive. Valid = not a casualty (casualty = provider-red outcome or a transport/timeout failure in drafting). A refused or asked draft or a red run is valid and recorded (its items are recorded too, but C1/C2 use GREEN runs only). Max 7 attempts per job for 5 valid. Probe deepseek-flash first: 2 consecutive 200s or no run starts. Hard cap $3.00 booked total (sum of recorded spend): before each run, stop if booked + $0.15 > $3.00. Stop everything after 3 consecutive casualties. A restart continues a job and never repeats a recorded run. No paid call is made before this file is committed.

## Recorded per item (one row per result item per number/money-kind signed shape field)

run id, job, outcome, the item's raw keys, its quote (if any), the field value, the field's signed kind and bounds (`signed_spec`), the R2b verdict, the truth verdict, the truth line and reason, and an empty `hand` column. Per run: signed list rows with words, close verdicts, replans, the raw `cites`, counts of items and of items carrying a quote, spend. Shape fields come from `class: "shape"` parts of the signed `resolved-spec.json` closeDecl; kind `number` or `money` only; a field whose value is absent/empty/not a string or number is skipped.

## Frozen R2b matcher

Verbatim from the quote-line harness (prereg commit 8a8d0fa9, sha256 06bfc283eb2271cfb7c5be6db28f66840f78a9950a97e5912be904a15b1fe350), copied unchanged into `recorder.mjs`:
string value: whitespace collapsed, trimmed, lowercased; non-empty and a substring of the quote normalised the same way. JS number value: tokens `/\d[\d,]*(?:\.\d+)?/g` in the quote, commas removed, parsed; found iff equal to one. A numeric string uses the string matcher. Verdict: `pass` (found), `RED` (not found), `n/a-no-quote` (item has no string `quote`). R2b is not tuned after data.

## Frozen truth rule (separate, simple, code)

Question: does the value say what its own line says? Scope lines = the non-empty trimmed lines of the item's quote if it has one, else every non-empty line of the run's input files. Read numbers in a text in its own style (`readNums`): both `.` and `,` present: the last one is the decimal mark; only commas: thousands if a clean 3-digit grouping, else decimal when 1-2 digits follow; only dots: decimal. Candidate lines = scope lines carrying the value's first number (equal after reading). No candidate: `untrue` (number on no line in scope). Per candidate: other value numbers not on the line, or a value currency/period class the line does not write (a sign or period word added or changed): `untrue`; a class the line writes that the value omits: `dropped`; same classes but different currency spelling (usd/eur/gbp words, case and plural folded): `true-respelled`; else `true`. Best candidate wins (true, true-respelled, dropped, untrue); `unknown` if the value has no number. Classes: currency usd = $ usd us dollar(s); eur = € eur euro(s); gbp = £ gbp pound(s); period month = month monthly mo monat; year = year yearly annual annually yr jahr; week, day. Plan names that contain a class word (e.g. "Basic yearly") are read as that class, a known hazard. The rule is not tuned after data.

Listed for hand reading by the orchestrator: every item whose truth is not `true` (so `true-respelled`, `dropped`, `untrue`, `unknown`) and every item with R2b `RED`. The builder does not class by hand.

## Bars (frozen)

- C1: every hand-confirmed untrue item in a GREEN run (an item where the orchestrator's hand reading says the value does not say what its input line says, counting the cases the rule marks `untrue` and any `dropped` or `true-respelled` item the hand reading calls untrue) is `RED` under R2b. Report caught / total. An untrue item with no quote is `n/a-no-quote`, NOT caught, and counts against C1.
- C2: 0 hand-confirmed TRUE items in GREEN runs are `RED` under R2b. Report false reds / total true items with a quote.
- C3: per-job counts (runs, valid, green, items, items with quote, R2b pass/RED/n-a, truth classes, hand-confirmed untrue, caught, false reds), so consistency across jobs is visible.
- Power rule: a job with zero quote-carrying items in green runs is UNDERPOWERED for R2b and reported so; the decision cannot be PASS while any job is UNDERPOWERED. Report the share of items carrying a quote overall.

Decision: R2b is worth building only if C1 catches all and C2 = 0 across all 6 jobs and no job is UNDERPOWERED. Otherwise report FAIL (or UNDERPOWERED) and name the job that broke it. n=5 per job, one model, descriptive; a pass means worth building and walking, not proven.

## Harness

`.claude/scratch/quote-value-wide/` (scratch, not committed): `harness.mjs`, `recorder.mjs`, `jobs.mjs` (copied and extended from `.claude/scratch/period-fake/`, which is unchanged). `node harness.mjs --sha` sha256 over the three files' text joined by "\n---\n": eed01ad6a3cfacfe7fe4af47a69b0dcbb5ff84965a72f46988448e89dcaa7c0f

## Amendment 2026-12-06 (before any paid call): arm R3

Added because most result items carry no per-item quote, so R2b is mostly `n/a-no-quote`; in the period-fake archive 6 of 10 runs priced the yearly plan "8.25 US dollars a month" (on no input line) and passed. R2b and the truth rule are unchanged. R3 is a second arm, recorded side by side.

R3: for each result item and each number/money-kind shape field (per the signed shape part), the field's value must appear AS WRITTEN on some single line of the run's input file(s).
- Lines: the run's saved input files (`source-seed/tree/input/*`), split on newlines, trimmed, empty lines dropped.
- Matcher: reuses the frozen R2b `found(value, line)` (prereg commit 8a8d0fa9) on each line. String value: whitespace-collapsed, trimmed, lowercased, non-empty, and a substring of one line normalised the same way. JS number value: the number equals a number token (`/\d[\d,]*(?:\.\d+)?/g`, commas removed) of some line. R3 = `pass` if any single line matches, else `RED`. `n/a` when the item has no such field (no row is recorded). R3 does not depend on the item carrying a quote.
- Bars: R3 gets the same C1, C2 and C3 as R2b (with R3 in place of R2b; C1 counts an untrue item in a green run as caught when R3 is `RED`), reported side by side with R2b. The hand-reading list also includes every R3 `RED`. The power rule applies to R3 as to R2b except that R3 does not need a quote, so an item counts for R3 whenever it has such a field.
- Decision rule (same): R3 is worth building only if C1 catches all hand-confirmed untrue items in green runs and C2 = 0 across all 6 jobs; otherwise FAIL, naming the job.
- Expected limits, stated now: "99 US dollars" (lost period) is a substring of "99 US dollars a year", so R3 passes it; a bare JS number 99 passes R3 (bareguard 0.43 handles that case). R3 checks only that the written value exists on a line, not that it is the right line or the right period.
- $0 proof before any paid call: `--fake` on the period-fake archive and mxc71zrz gives R3 RED for "8.25 US dollars a month" (all 6 runs) and "99 US dollars a month" (mxc71zrz item 2), pass for "99 US dollars a year", "12 US dollars a month", "99 US dollars", bare 99.

## Amendment 2 2026-12-07: J1 on v0.66.0 (descriptive, no bar)

- Scope: job J1 only (the same input and job text, byte-identical to the main run), n=5 valid runs (max 7 attempts).
- Code: a detached worktree of the tag v0.66.0 (`.claude/scratch/qvw-old/wt`), i.e. before commit 69140dba (which made the rule's "US dollars a month" the one unit a shape field demands). The harness is the main run's harness with only the panel import path, the output paths and J1-only changed.
- Model: DeepSeek direct, deepseek-flash, per-run cap $0.50 and 30 min as in the main run; total cap $0.50 booked (stop if booked + $0.15 > $0.50).
- Recorded the same as the main run (recorder unchanged), plus `plan_action`: the signed plan steps' action text from the run's spine.
- Purpose: compare what J1 produces before and after 69140dba. No pass bar, no decision rule; the result is descriptive only.

## Amendment 3 2026-12-07: J1 with planner line + R3 (descriptive, no bar)

- Scope: job J1 only (the same job text and input, prices.txt sha256 27c29bdf51f546f9601b6b7ae81721b9dd56563400c4de967beb79f2ac8d7924, copied byte-identical), n=5 valid runs (max 7 attempts).
- Code: the main checkout on branch fix/money-unit at commit 6ec0dccc, which holds the planner line (4da2ada5: the planner is told to copy every value as the input writes it, only when a shape field carries a unit or a currency) and R3 as a close check (6ec0dccc: a number or money value written on no input line is a red item).
- Model: DeepSeek direct, deepseek-flash, per-run cap $0.50 and 30 min as in the earlier runs; total booked cap $0.50 (stop if booked + $0.15 > $0.50). Harness: `.claude/scratch/qvw-new/` (copied from qvw-old; repo path, scratch home and Destination changed only).
- Recorded as in Amendment 2 (recorder unchanged, with `plan_action`), plus the close's red words from the spine.
- Purpose: does the planner still change the yearly value with the planner line on, and does R3 red the run if it does. No pass bar, no decision rule; descriptive only.

## Amendment 2026-12-07 (hamr's ruling): the R3 number reading moved to numbersWritten

R3 (`shapeValueReds`) now reads a JS number's line numbers with `numbersWritten` (src/text.js, shared with T1b): a minus counts, a decimal comma and a European thousands mark read, an unclear mark (1.234) has both readings. A product change; the frozen rounds are not re-scored.
