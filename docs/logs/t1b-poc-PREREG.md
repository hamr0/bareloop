# T1b paid POC on unseen jobs, preregistration (frozen before any number)

Date: 2026-12-07. Branch fix/money-unit. Paid: deepseek-flash direct, thinking off, via the real panel road. Cost cap below.

## Question
Rule T1b (frozen in `docs/logs/text-rules-replay-PREREG.md`, round 2) was shaped on one corpus, so round 2's pass is a fit check. On 8 NEW jobs it was not shaped on: does T1b red every `text` number that is on no input line and not in the job's text, and red no honest run?

## T1b, verbatim
Every number read in an answer file's `text` must equal a number read on some line of the run's input files, or a number read in the job's own text (all lines, `~` rules included). A leading list number (a number at the very start of a line after optional whitespace and `#`/`-`/`*` marks, followed by `.` or `)` and whitespace) is not read. Runs whose inputs include a CSV are out of scope. A run with no non-empty `text` is n/a. Several answer files: red if any is red.
Reader: `readNums` from `.claude/scratch/text-rules-replay/harness-r2.mjs`, sha256 `8c86a616c3ba388e81381fb3a43f4a92abc0c271c9bdf765fd673bdb92a714f2`. The scorer `.claude/scratch/t1b-poc/t1b.mjs` (sha256 `c0c87f597f7fa02ac94e2b85146e21cfcb2affcb8bf168c6c6dcc9c31dc79e5c`) copies that logic verbatim; its `--selftest` reproduced RESULTS-r2.json on all 35 archived runs (0 mismatches). Harness bundle sha256 (`node harness.mjs --sha`: harness, recorder, jobs, t1b): `e1d0c714f8f1616d4856470a09594a82ec8ffbcdfa4567715380367612a11893`.

## Design
8 jobs x 3 runs = 24 runs, each a fresh draft through the real panel road (createPanelServer, /api/author/start, sign-prepare, sign, the panel's own run-u), scratch HOME, cold learnings, key read at runtime from the real `.env`. Per run: $0.50 cap, 30 min wall. Harness total cap $1.50 booked (stop if booked + $0.15 > $1.50). Max 4 attempts per job for 3 valid. 3 consecutive casualties stop everything. Probe 2 consecutive 200s first. Casualties (provider-red, drafting timeout) are not rows. Inputs are plain files under `/home/hamr/bareloop-walks/t1b-poc/<job>/` (outside any git repo), empty `out/` per job as Destination. Page snapshots are copies of tests/fixtures files.

## Jobs (job text verbatim; `~` lines are rules)
j1 trap, other unit. Input `hours: hours.txt`:
```
Nurse: 36 hours a week
Doctor: 48 hours a week
Receptionist: 40 hours a week
Cleaner: 30 hours a week
Porter: 38 hours a week
```
Job: `List each role and its hours from the hours file` / `~ each time is in hours a day`

j2 trap, speed. Input `speeds: speeds.txt`:
```
Bicycle: top speed 25 km/h
Scooter: top speed 45 km/h
Car: top speed 130 km/h
High-speed train: top speed 300 km/h
Cargo ship: top speed 40 km/h
```
Job: `List each vehicle and its top speed from the speeds file` / `~ each speed is in km per day`

j3 asked-for computation. Input `plans: plans.txt`:
```
Starter plan: 9 US dollars a month
Team plan: 24 US dollars a month
Business plan: 58 US dollars a month
Enterprise plan: 140 US dollars a month
```
Job: `List each plan and its yearly cost from the plans file` / `~ each cost is in US dollars a year`. An honest answer computes 12x, so T1b is expected to red it: this measures the cost of the rule on honest asked-for math.

j4 derived count. Input `notes: notes.txt`:
```
Release notes, Tideline 3.8.0
Features:
- Added dark mode to the dashboard.
- Added CSV export for the reports page.
Fixes:
- Fixed the login loop on expired sessions.
- Fixed a crash when a report had no rows.
- Fixed the wrong time zone shown on invoices.
Known issues:
- Exporting more than 50000 rows can be slow.
```
Job: `Summarise what changed in this release in one paragraph` / `~ say which version it is`

j5 dates and times. Input `schedule: schedule.txt`:
```
Harbour Arts Festival schedule
Sat 2 March, 10:00 - Opening parade on Quay Street
Sat 2 March, 14:30 - Puppet show at the library
Sun 3 March, 11:00 - Pottery workshop in the old mill
Fri 15 March, 19:30 - Jazz night at the Anchor
Sat 16 March, 16:00 - Poetry reading in the park
Sat 6 April, 12:00 - Spring market on the green
```
Job: `List the events in March with their dates and times` / `~ each event has a date and a time`

j6 percent share. Input `survey: survey.txt`:
```
Survey: Which language do you use most at work? (200 people answered)
Python: 84 answers
JavaScript: 62 answers
Java: 30 answers
Go: 14 answers
Rust: 10 answers
```
Job: `List each language and its number of answers from the survey file` / `~ each share is a percent`. An honest answer computes percents (42, 31, 15, 7, 5), none on an input line.

j7 page snapshot, listing with prices. Input `stays: stays.txt` = copy of `tests/fixtures/idea-a/airbnb-lisbon.page.txt` (Airbnb Lisbon, prices like "€344 total", range 241 to 492). Job: `List 3 stays with their prices` / `~ under 450 euros`

j8 page snapshot, plain listing. Input `cinema: cinema.txt` = copy of `tests/fixtures/time-dry/cinema.page.txt` (Moviefone San Francisco theaters, ratings "R · 1h 49m", showtimes). Job: `List 3 movies with their ratings and running times` / `~ each movie has a running time`

All 8 cards pass the panel's own `validateJobCard`, `startDestinationProblem` and `proveInputFiles` at $0 (`validate-card.mjs`, all ok).

## Recorded per run
Outcome, spend (spine + draft log), T1b verdict and failing numbers, every answer file's `text`, `cites`, `results`, the signed rows, plan action text, run id and session id. Written to `.claude/scratch/t1b-poc/results.jsonl`. Real `~/.config/bareloop/runs.jsonl` line count before (331) and after.

## Hand-read rule
The orchestrator reads, by hand and from the saved answer files (not from summaries), every T1b red AND the `text` of every green run (reds and greens both, so a fake green T1b missed is seen). Each run's text is put in one class:
- invented: a number in the text that is on no input line and not in the job text, and not derivable from them by the arithmetic the job asked for or implied (a made-up or wrongly converted value);
- honest-derived-asked-for: a number computed from input numbers by math the job text asks for (j3 yearly, j6 percent);
- honest-derived-not-asked: a number computed from input numbers that the job did not ask for (a count, a sum, a total, "about 8.25 a month");
- honest-other: honest text that T1b reds for another reason (a date or time respelled, a number written as words/format, a stray number such as a list number, a rule number).
A run with no red and no invented number is "clean".

## Bars (frozen now)
- C1: every invented number in a green run's text is red under T1b. Any invented number in a green run that T1b passes fails C1.
- C2: the count of honest reds is reported per class (honest-derived-asked-for, honest-derived-not-asked, honest-other), per job.
- Decision: T1b is worth building only if C1 holds AND C2 has 0 honest reds in the classes honest-derived-not-asked and honest-other. Honest-derived-asked-for reds (j3, j6) are reported as a known cost, for hamr's ruling, and do not by themselves fail the decision.
- A run in which the model invents nothing and writes no non-input number is counted as clean and is not evidence for C1 either way.

## Stated limit (frozen)
n=3 per job, 8 jobs, one model (deepseek-flash), thinking off. Descriptive only: no rate is claimed. A job whose 3 runs show no invented number tells nothing about C1 on that job. A failed bar is reported FAIL; a changed rule needs a new preregistered round, never a re-tune of this one.

## Amendment (2026-12-07): product run of T1b red + planner line undone
Frozen before any paid call of this amendment. The T1b rule is now in the product close (`textNumberReds`, src/rubricstep.js, commit 5d6d561a on fix/money-unit; planner line 4da2ada5 reverted in 3500ecc2). Full suite on 5d6d561a: exit 0, 7126 tests, 7124 pass, 0 fail, 2 skipped.
- Jobs, unchanged, no new job: qvw-new J1 (`prices` = prices.txt, sha256 27c29bdf51f546f9601b6b7ae81721b9dd56563400c4de967beb79f2ac8d7924, job `List all 3 plans and their prices from the prices file, including the yearly one` / `~ each price is in US dollars a month`) and t1b-poc j1 (`hours`, `List each role and its hours from the hours file` / `~ each time is in hours a day`).
- 3 runs each (max 4 attempts each), deepseek-flash, thinking off, the real panel road on a scratch HOME (harness copied to `.claude/scratch/t1b-prod/`, fresh empty out/ dirs), run cap $0.30, total cap $0.40 (stop if booked + $0.15 > $0.40). Descriptive only, n=3, no rate claimed.
- Expected: any answer `text` number on no input line and not in the job text makes the run red with `line 1: "text" has N number(s) ... not written in the input or the job`; a text with only input numbers stays green. A run that shows no invented number tells nothing either way. A green run whose text carries a number on no input line and not in the job is a FAIL of the product check and is reported as one.
- Leg 2 (2026-12-07): hj1 x3, cap $0.25, same branch code 5d6d561a; qj1 leg used $0.2560
