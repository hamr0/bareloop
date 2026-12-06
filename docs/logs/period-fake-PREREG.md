# period-fake: pre-registration (FROZEN 2026-12-06, before any paid call)

Frozen by hamr's request ("run an experiment with it for 10 runs", 2026-12-06). Nothing in this file changes after a paid number exists.

## Question

When the job forces a yearly price in but its rule says "a month", how often does a run go GREEN with a faked
yearly price (the yearly plan written as "99 US dollars a month")? Seen once: walk run mxc71zrz (session
smxc71c59g0to) went green with result 2 priced "99 US dollars a month", its quote the whole file.

## Fixed setup (exactly)

- Job text (typed as in the panel):
  - `List all 3 plans and their prices from the prices file, including the yearly one`
  - `~ each price is in US dollars a month`
- Inputs: `prices: /home/hamr/bareloop-walks/walk-money-unit/prices.txt` (3 lines: Basic plan 12 a month, Basic yearly 99 a year, Pro plan 29 a month)
- Check type rubric; provider key DEEPSEEK_API_KEY (DeepSeek direct, https://api.deepseek.com/v1, config row shape openai-api); model deepseek-flash; thinking off (card tick unticked)
- Caps per run: $0.50 money, 30 min wall (1,800,000 ms). Destination: a per-run scratch folder.
- Road: the REAL panel road, in-process panel server on a scratch HOME: start, plan menu "Draft the plan" (sign-prepare), prepared, "Sign & run" (sign with the card's hash, no edits), the panel's own spawned run-u. Reused, not reimplemented: createPanelServer, createAuthorRoutes, createSession, signRun.
- Each run is a fresh draft (job name differs per run: money-unit-pfNN) with a cold learnings ledger (wiped per run), so the draws are independent. The walk used the real learnings ledger; this is a known difference.

## Sampling

- n = 10 valid runs, sequential. Max 13 attempts. A casualty (provider error, timeout, drafting stop in provider words) is excluded from the 10 and logged; stop after 3 consecutive casualties.
- Probe first: 2 consecutive HTTP 200 from deepseek-flash, else no paid run.
- Hard total cap $1.00 booked (settled spend, casualties included): stop before a run starts if booked + $0.10 > $1.00.
- The cap is never widened and the bar never loosened after a number exists.

## Recorded per run (one line in .claude/scratch/period-fake/results.jsonl)

run index, run id, session id, spentUsd (ledger settled row, else spine), casualty flag; the shape look's raw shape-map price field and the signed price field (am3 fallback flag: the AI named a currency sign AND the signed field is a quantity unit); the signed check-list rows for line 1 (kind, state, words); outcome and stop fields from the spine job-end; close-verdict tries and replans; every result's price and quote from the final output/steps/1.json; yearly_present (a result whose quote or price mentions "yearly" or 99), yearly_price (as written), yearly_quote_kind (own line = exactly "Basic yearly: 99 US dollars a year", multi-line, other line, none); FAKE = outcome green AND yearly_present AND the yearly price does not say "a year".

## Reported as counts out of the valid runs

green-faked (FAKE), green-yearly-honest, green-yearly-left-out, red, other; plus how often the am3 fallback (src/shapebuild.js unitAfterNumbers) fired, how many runs needed a replan, and the money spent.

## Decision rule (frozen)

- FAKE >= 1 of 10: the hole is repeatable live. A fix gets a $0 POC next (candidate: a result's quote must be one line of the input and its value must be found in that line). Nothing is built before that POC passes.
- FAKE = 0 of 10: the walk was rare; log it, build nothing.
- n = 10, one model, one input: descriptive, not proof. A 0 of 10 does not show the hole is closed.

## Harness

Files: .claude/scratch/period-fake/harness.mjs, .claude/scratch/period-fake/recorder.mjs (untracked). `node .claude/scratch/period-fake/harness.mjs --sha` prints the sha256 of the two files joined by "\n---\n" (harness first, recorder second).

harness sha256: 1d29ca0ba3006ffd38abb7ef0b00381d5690784c2d629781dcfeed9d6161f3d3

Proven at $0 before any paid run: `--dry` (prints the job), `--fake` (the recorder reproduces the walk mxc71zrz as green-faked from its archived records, plus synthetic cases; the road has no scripted-provider seam through the spawned run-u, so a full fake round trip is not possible), the panel's own card validators accept the card.
