# Changelog

All notable changes to bareloop are documented here. Format:
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versioning:
[SemVer](https://semver.org/spec/v2.0.0.html). Pre-1.0: **minor** = a ladder rung or
feature lands, **patch** = docs, fixes, scaffolding.

## [0.70.1] - 2026-12-27

### Fixed
- The reason of a refused Accept now stays on the page. In 0.70.0, a page open on a run waiting for your Accept is read again every 10 seconds, and that redraw took the red reason away; an Accept that was still checking when the page stopped waiting never showed its reason at all. The reason is now read from the run's own record and drawn above the Accept button on the Run tab and the Result tab, with the time in front (`12/26 10:00 · Accept did not go through: ...`). It stays until an Accept or a Rerun goes through. The refused `door-decision` record carries the failed stages (`stages`) and, for files changed outside the allowed folders, `outside`; no record type is new. A refusal that puts nothing on the run's record shows as before. Seen live on 2026-12-26; the case of an Accept still checking when the page stopped waiting is test-proven only.
- When the AI cannot be reached during drafting (refused connection, no such host, no route, dropped connection, timeout), the panel now says the same thing for every job: `The AI call failed before a usable plan came back.`, what failed, and `What to do: draft again.` In the panel, every drafting stop filed as `provider-red` now has that first sentence, where 0.70.0 read `The AI provider failed before a usable plan came back — a connection or service fault, not a problem with your job.` The terminal drafting command (`scripts/run-author.mjs`, in the repo only, not in the package) no longer crashes but prints its own `RED scout-absent` lines without that sentence. Before, a repo job with a refused address ended on `internal error: connect ECONNREFUSED ...`, a mistyped host name ended on `internal error: getaddrinfo ENOTFOUND ...` on repo and rubric jobs alike (the terminal drafting command crashed), and a repo job with a dropped connection said the first look did not complete. A repo job's line reads `the first look at your repo failed: <error>` (was `the survey call failed: <error>`, in the terminal too). A first look that was answered badly or cut off keeps its old words. With no money cap, a look asks an unknown host or a no-route address a second time, as it already did for a refused one; with a cap nothing is asked twice, and the money rule is unchanged. Test-proven only.
- A refusal made of several parts now shows one part a line on the New job card and its boxes. In 0.70.0 the head, `What it said:`, the bullet and `What to do:` ran together. Seen on a scratch panel on 2026-12-26 with a refused address, and walked by hamr the same day on their own panel with wifi off (session smy41gg00wf3v, $0); phone width not checked. The other causes are test-proven only.
- Under the Model box, a provider that cannot be reached (refused connection, no such host, dropped connection) now reads `[✗] Could not reach the provider. You can still start.` In 0.70.0 it read `[✗] TypeError — may be flaky, not blocking`. Start stays allowed; a timeout, an HTTP error, a refused key and a blank Base URL read as before. Seen on a scratch panel on 2026-12-26 with a refused address; the other causes are test-proven only.
- When the first look at your repo or input fails (any reason), the step list now puts `✗` on that step and stops there. In 0.70.0 the look showed `✓`, then `listing files` ran and `drafting` showed `✗`, with nothing drafted; a repo job could also still ask you about a rule, or make the call that points a rule outside the write folder. The stop, its words and the money rule are unchanged. An input with nothing in it never gets a look step: the `✗` is on the step that read it. Seen on a scratch panel on 2026-12-26 with a refused address, read from that panel's drafting log, and walked by hamr the same day with wifi off (rubric job on one CSV, session smy41gg00wf3v); phone width not checked. The other causes are test-proven only.
- A run whose AI call failed now says it in plain words. The ENDED row and the summary box's `why:` row read `The AI call failed.` and, on a second line when the provider said something, `What it said: <the provider's own error>`. It does not say why the call failed. In 0.70.0 the ENDED row read `The model provider failed (The scout call failed (provider-red) — no result exists. — ...)`. NEXT still reads `Resume.`, and the short label `the model provider failed` is unchanged. An answer cut off at its length limit reads as before. A ticket job's opened grid row breaks the two lines the same way. In the terminal, the `PROVIDER-RED` lines say `the AI call failed` where they said the transport retry had also failed, and the recorded escalation's decision line no longer says `(transport, not logic)`. Seen before the fix by hamr on 2026-12-26 (run my3yrp01). Seen after the fix by hamr on 2026-12-26 on the same old run (its saved record with the new words, not a new failed run): the ENDED and `why:` rows both read `The AI call failed.` with `What it said: getaddrinfo EAI_AGAIN api.deepseek.com` on a second line, and NEXT reads `Resume.`. Still test-proven only: every other cause, the ticket grid row, the drafting sentence, the terminal lines and the escalation line. Phone width not checked.

## [0.70.0] - 2026-12-26

### Added
- A rubric job on your own sheet files (`.csv`) now asks, once per sheet and before any AI call: `Is the last row a total?` with the row shown, and `Yes, leave it out` / `No, count it`. Yes drops that row from the run's own copy only (your file is never touched), and the report says so: `Sheet "sales": rows 2 to 5 were read. Row 6 was left out: Total, , , 82`. No changes nothing. Before, a `Total` row was summed as data: the right total was refused and twice the total passed (F460). A sheet with one data row is not asked, and neither is one whose last row's cells are all empty (the empty-row stop names that row when it is as wide as the header; a row of another width is not named). A scheduled start never asks: it uses the answer of the run its schedule came from, and counts the row when there is none. Known limits: with two summary rows at the bottom only the last goes; a scheduled job reuses the last answer, so a later sheet with no total row loses a real row (the report names it). Walked by hamr 2026-12-25 (fresh draft, Yes, one sheet); No was seen by the operator on a scratch panel, not walked; two sheets, Reuse, Revise / Start over, a scheduled start and the changed-file note after a Yes are test-proven only.
- A rubric job on your own files that waits for your Accept now says when an input file is no longer the copy the run read: `NOTE: The file <name> has changed. These results are from the copy taken at <time>. To use the new file, press Reuse workflow.` (also: is no longer at its path, could not be checked for changes), in bold red above Accept on the Run tab and the Result tab, and in the terminal. An accept that goes through records the sentences on its `door-decision` record (`inputChanged`), and the Audit shows them in grey at the door. Nothing reruns, nothing is spent, no file is touched. The "changed" note was seen live on one CSV file; the other cases are test-proven only. An open page shows the note without a reload (it asks again every 10 seconds) and keeps the Audit parts and Result folds you had open; focus in the rerun box is lost on that redraw. This was seen on a scratch panel with a scripted provider. Known limit: the same refresh removes the red reason of a refused Accept, and pressing Accept again shows it again (known from code and a probe, not seen in a browser).

### Changed
- bare-agent `^0.65.0` (was `^0.62.0`; the range does not cover 0.65). `shell_read`, `shell_write` and `shell_edit` now refuse a pipe or socket instead of hanging on it (bare-agent 0.64.0). bare-agent's optional cron-parser goes 4.9.0 to 5.12.0, and semver goes 7.8.5 to 7.8.6 in this repo's lockfile: `npm audit` on this repo reports 0 vulnerabilities.

### Fixed
- A sheet over the size limit (500,000 cells, rows times columns) is now told that: `The sheet "sales" is too big to check: 520,000 cells, and the most is 500,000.` Before, it was told it had a row with more or fewer cells than the header, or a repeated column name. Drafting a rubric job on your own files now stops at its start, before any AI call, when a `.csv` input is over the limit (every such sheet is named, beside any empty-row sentence), whether or not a check would read it; before, it paid for AI calls and could go on with the sheet unchecked. A run's start is unchanged. Test-proven only.
- A unique-count check now says blank cells are not counted: `count of different Name values (blank cells are not counted)`. The count is unchanged. Test-proven only.
- A days-since check now says which way it counts: `days since Due as of 2026-01-10 (below 0 when Due is later)`. The days are unchanged. Test-proven only.
- When the AI cannot be reached during drafting a rubric job (refused or dropped connection) and a money cap is set, the stop now says the provider failed, with the connection error, and to draft again. Before, it said a call could not be priced and told you to raise the cap or fix the price in Settings. The stop itself and the money rule are unchanged; the retry inside a look still does not happen with a cap set.
- A provider failure while drafting a rubric job now ends with `draft again`. Before, it told you to review the whole job and submit it again. Test-proven only.
- The page of a finished run of a scheduled job redraws when what it shows changes; it now keeps the Audit parts and Result folds you had open (known from code, not seen on a scheduled job).
- While a passed run waits for your Accept, the Run tab's NEXT no longer says `Nothing to do.`: it says `check the result: the Result tab`, then `then: press Accept`. On a worktree run these come first, above the merge and throw-away rows. Once the run is accepted, or the door has expired, NEXT is as before.
- A saved test result is no longer reused after a change to a linked file whose name starts with `:`, when the repo that holds the file ignores the same name without the `:`.
- A small sheet file with very many blank lines no longer runs out of memory at the start of drafting or of a run: it is refused for its empty rows.
- A small sheet file with a very wide header and very many short rows no longer runs out of memory at the start of drafting or of a run.
- When a sheet has more than 20 empty rows (or a list of rows that break your rule is longer than 20), the sentence names the first 20 and says how many more there are: `rows 3, 4, ..., 22 and 99,980 more`. Before, the empty-row sentence named 20 and did not say there were others.
- A sheet column that code cannot read as numbers now says why for your own cell: its two readings (`"12,500" that could mean 12500 or 12.5`), or, when the column writes decimals in two ways, one of each. Before, every such column was said to hold a cell that "could mean 1250 or 1.25".
- The report line of a passed row-math file check now says its signed tolerance, as the plan card does: `Total is Qty times Price: checked on all 3 rows (within 100) ✓`.

## [0.69.0] - 2026-12-24

### Added
- A row-math sheet check reads as a sentence instead of `row math — table rowMath`: `Total is Qty times Price on every row` (`plus`, `minus`, `times`, `divided by`, `as a percent of`; a constant, a `where`, a row range, a signed tolerance and `allowEmpty` are said too).
- A sheet with an empty row stops at $0 (fwdloop M25 am1f + am1g): drafting looks at every CSV input at its start, before any model call; a run looks, at its start, at the frozen copy of every sheet its checks read and does not start, with the empty-row sentences alone. A plan signed before this stops the same way. The sentence names the sheet (the input's label), also when there is only one; with two such sheets each gets its own sentence. The close gap reads the same words.
- A blank line between a sheet's rows (or right after the header) is an empty row (fwdloop M25 am1e + am1f): `Two tables detected in the sheet "feb": row 3 is empty. A sheet holds one table. Delete the empty row, or put the second table on its own sheet.` (several: `More than one table detected in the sheet "feb": rows 3 and 5 are empty. A sheet holds one table. Delete the empty rows, or put each table on its own sheet.`) A line break inside a quoted cell, a blank line before the header and trailing blank lines are not. A run frozen before this on a sheet with a blank line never goes green, with "the saved sheet no longer gives the table this run recorded at its start". A resume does not repeat the run-start look. It pays for tries and a replan and ends `step-red`; the terminal says only that the step stopped making progress, and the reason is in the run's record. Accept is refused (`door-accept-red`) and shows the reason.
- The `.md` report lists each passed file check that holds a `~` rule: `- <your rule>: checked on all N rows ✓`, or, when the check has a row range or a `where`, which rows it looked at with no count (`checked only on rows 2 to 9 where Status is "paid" ✓`, `checked only on row 2 ✓`) (fwdloop M25 am1d). `[agent]` file checks are not listed.
- A file check your `~` rule holds that already fails on the sheet you drafted with stops the draft and names the rows (fwdloop M25 am1b): `Row 3 breaks your rule "..." (line 1). Fix row 3 in the sheet and draft again.` It is never moved to Not checked. A file check no rule names is refused as before.
- A check that reads a column of unclear numbers (`1,250`, or both styles mixed) as numbers is refused at draft in plain words (fwdloop M25 am1c).
- Code adds two `[default]` sheet checks with no Drop (fwdloop M25 am1a + am1e): `no empty rows` on every line that has a sheet check, and `count of rows`, named `AI's row count`, the answer of a line whose only checks are file checks. The worker's goal says what that row-count box holds.
- A file (`table`) sheet check that covers one of your `~` rules is now that rule's `[you]` row, checked by code on the input sheet (fwdloop M25 am1); a file check no rule names stays `[agent]`. A line whose sheet checks are all file checks is no longer refused. The sentence "A check was picked, but it cannot check this rule" is gone.

### Changed
- bareguard `^0.44.0` (was `^0.43.0`; the range does not cover 0.44): a `rowCount` claim with no column and the `noEmptyRows` table check. Stored sheet checks grade and hash identically on 0.43 and 0.44.
- README: a new section, "What a green means": what a green does and does not say, what you trust, and the known holes (your tests run code the agent wrote, the agent can edit tests that sit inside Destination, the money cap is checked between AI calls).

### Fixed
- A sheet check that lets blank cells through now says so on the plan card: `every Amount is a number (blank cells are allowed)` (same for `is a date`), and a `band` / `daysSince` check says `(rows with a blank Due are left out)`. The new `.md` report lines say it too: `checked on all 3 rows (blank cells are allowed) ✓`, `(a blank Qty or Price counts as 0)` for row math (F457).
- A file name that starts with `:` is a name to git (`:(literal)`): the no-suppressions guard read green over `:colon.js`, the review door's diff left its change out, and a repo input named so was refused as untracked while an untracked `a*.txt` or `:ab.txt` passed as tracked.
- The plan card now says the row range of a sheet check (F456): a range-limited check read as covering the whole sheet. `sum of Price` over rows 2 to 9 now reads `sum of Price from row 2 to row 9`, and `no duplicate Item` over rows 2 to 3 reads `no duplicate Item from row 2 to row 3`; the same for count, average, band, `every ... is a number` / `date`, `the sheet has N rows` and the other checks.
- A git warning is no longer read as a changed file: with `core.autocrlf=true`, "LF will be replaced by CRLF" on stderr entered the changed set and could red `changed files inside the fence` on a good run (`git()`, src/shell.js, now answers with stdout alone on success; a refusal still says both).
- **A guard read green over a file with a non-ASCII name (F455).** git C-quotes such a name (`"caf\303\251/\303\251.js"`) in newline output, so the run's changed set held names of no file: `no-suppressions` never scanned it, `changed files inside the fence` read it as outside (a false red), and an arbiter book with such a name counted as the worker's writing. The changed set is now read with `-z`.
- An input whose file name has a non-ASCII letter, a `"` or a `\` is taken (was refused: "did not make it into bareloop's private copy"), and the review and pause screens' diff lists such a new file under its real name.
- Every sheet answer box now has one line in the goal saying what it holds (`l1r2: rows where Status is "unpaid"`, `l1a2: the largest Total`), including that a band with `asOf` counts days from the column to that date (below 0 when the column is later) and that a `count` skips blank cells (live run mxcc800h: the worker answered more than the box checked, was red, and bent a right text).
- Sheet checks that read as a code (`cells max on Total`) read as words on the plan card, readout and Result: blank-cell count, median, smallest, largest, found (`whether any Customer cell is exactly "SARL"`), lookup, top N, different values, repeated values, group totals, percent of total, days between, earliest, latest.
- Every Accept-door check (the run page's Accept, the Accept route's waiting check, the schedule card's waiting run, the runs list's and job grid's Needs-you tag, the Remove-from-Needs-you route) reads the panel's one injectable clock (`scheduleNow`), not only the real clock; with none handed it is still the real clock.
- The .md report keeps the rows on a job line's code-computed bullets when the line has two or more of one kind (`- Count of rows 2, 3: 2`, `reportBullet`, src/resultmd.js), so they can be told apart; a kind that appears once still reads `- Count: 2`.

## [0.68.1] - 2026-12-08

### Fixed
- A words bound "longer than N words" reads as at least N+1 words, like "more than" (WORD_DIRECTION, src/checkpick.js); "no longer than" and "not longer than" stay at most N.
- The number reader (`numberTokens`, src/text.js) reads a repeated mark kind as thousands only when every group after the first is exactly 3 digits ("1,2,3" and "v1.2.3" are separate numbers), reads a leading dot (".5", "-.5") as 0.5, and counts an en dash as a minus by the same rule as "-".
- The number reader reads Indian digit grouping as one number ("1,00,000" is 100000, "12,34,567" is 1234567): all commas, a first group of 1-2 digits, middle groups of exactly 2, a last group of exactly 3; "12,34,56" stays a list.
- The number reader's leading dot does not fire after another dot or an ellipsis ("wait...5" and "see…5" are 5, not 0.5).
- A shape row's upper bound reads "not under N" / "no fewer than N" as not "under N" (`upper`, src/shaperows.js, now asks the one reader, `underNumbers`); copied from fwdloop M20 am8 1k, 21ab984a.

## [0.68.0] - 2026-12-07

### Added
- A rubric run's answer `text` is now checked for numbers (T1b, `textNumberReds`, src/rubricstep.js, run by the close next to the cites): every number the text writes must also be written on a line of the run's input files or in the job's own words (numbered lines and their `~` rules), else the run is red with `line 1: "text" has 1 number that is not written in the input or the job` (the sentence carries the count, never the value). A figure worked out by the AI (99 US dollars a year "works out to about 8.25 a month") is red even when the math is right. Leading list numbers (`1. `, `- 2) `) are not read; a sheet (CSV) input and a repo job are not checked. The planner line of 4da2ada5 is reverted: it did not stop the conversion.
- A shape job's number or money field must now be written as written on some single line of the run's input (R3, `shapeValueReds`, src/shaperows.js, run by the close in src/rubricstep.js): a value no input line holds (a yearly "99 US dollars a year" turned into "8.25 US dollars a month") is a red item, `item 2: "price" is not written on any line of the input`, on that field's own row, so the run is not green. bareguard's itemShape checked the form only. A repo or sheet job has no such input lines, so R3 does not run there; a missing or empty field is bareguard's check.

### Changed
- bareguard `^0.43.0` (was `^0.41.0`; the range does not cover 0.43): per-column `decimals` (#89), `found` with valueKind number flags an unreadable cell, an `itemShape` quantity with a unit refuses a bare JS number (#90), and an `itemShape` list holds at most 1,000,000 entries in total (#91). The whole-field gap `too-many-entries` reads `line 1: "results" holds too many list entries to check (N against a limit of 1000000)`.
- Result tab and the .md report: a shape item with no text field is named by its quote line (`2 · Basic plan: 12 US dollars a month`, then `… (quote is 3 lines)` when the quote has more than one line), so a person sees which input line an item came from; a text field still names the row first, and an item with no quote stays a bare number.
- Result tab, a failed run: the note of why it failed now sits inside the box of the job line whose step failed, after that line's checks (the line is read from the run's own records, src/runread.js `redLine`, which takes the check-run pairing from replay.js, the one owner); with no line named it stays under the boxes. Its words are "Why it failed: <line> (+N more)" (was "The check said: ..."). Copied from fwdloop v0.45.0 M24 am5 items 1 and 2 (items 3 and 4 and am5a are not copied).

### Fixed
- A line of 30+ dashes or stars (a markdown rule) in a rubric answer's `text` no longer hangs the close: the list-numbering strip in `textNumberReds` (src/rubricstep.js) had a nested quantifier that backtracked exponentially (about 30 dashes took seconds and a few more took minutes, on one machine); it is now linear, with the same matches on every input (F450).
- Shape jobs: the unit the input writes after its numbers (`unitAfterNumbers`, src/shapebuild.js) is read in linear time. A single input line of 40,000 digits, or an 87 KB "0,1,2,..." line with no spaces, rescanned its whole number run from every digit and took seconds (the panel waited at drafting); each run is now scanned once, with the same matches on every input (fuzz-proven on 1,200,000 lines; tests/unit-after-numbers-speed.test.js).
- R3 (`shapeValueReds`) and T1b (`textNumberReds`) each had their own number reader and gave false reds on honest copies: a minus was dropped (`-5`), a decimal comma read as thousands (`12,5`), `1.234,56` misread. Both now read through ONE owner, `numbersWritten` (src/text.js): a minus counts (not inside `2026-12-07`), the last of `.`/`,` is the decimal, a repeated mark is thousands, and an unclear `1.234`/`1,234` has both readings. Known leak: an input `1.234` meant as 1.234 now lets an answer `1234` pass (a person sees it at Accept).
- Sheets: a number check on a column written with a decimal comma (`12,50`, `1.234,50`, `1 250,00`) is now built instead of Not checked: it signs bareguard 0.43's per-column `decimals: [{column, decimal: ','}]` for exactly the comma columns the check reads as numbers (the op's own number column, a row-math column, or a `where` with a number comparison; a sumIf / countIf graded rows check carries only its `where` columns), and nothing for a dot column, so every dot-column check keeps its bytes and its signed hash (a saved-draft replay shows 0 changes). A `decimals` the AI sends is dropped; code alone decides (`commaNumberColumns`, src/sheetchecks.js). The words row `sheet-build/comma-column` is removed. Walk run mxcc800h (invoices.csv): the over-500 rule was Not checked on a decimal-comma column.
- Sheets: a column whose numbers are only unclear (`1,250`, `1.250`: one mark then exactly three digits, no clear cell like `12,50` or `8.50`) is no longer read as dot style; it is not a number column (not offered, "not computed" in a Total line), same as a mixed column, because code never guesses which mark is the decimal (hamr 2026-12-06). A column of plain no-mark numbers stays dot style; a clear cell still decides for the unclear ones in its column.
- A very long job line of numbers no longer stalls the panel: `jobLineCount` (src/checkpick.js) read a line of `1.1.1.1.` repeated to 40,000 characters in 3.7 s (quadratic, 35 s at 120,000); it now reads it in a few ms with the same answers (1.5 million random lines compared, 0 differ).
- A money field whose currency sign the input never writes (the AI read "US dollars a month" as "$") is now checked by the unit the input writes after its numbers ("US dollars a month"), as a number with a quantity unit, instead of a plain number with the unit unchecked (F422 Gap A). The unit is the longest common start of the words after the numbers (at most 4 words), kept only as a start the person's own rule writes; no word list, no new AI call. Copied from fwdloop M23 am3 (v0.44.0, 121d5ed3).

## [0.67.1] - 2026-12-06

### Security
- The lock file moves the transitive `ws` (via barebrowse) from 8.22.0 to 8.23.1 (GHSA-37g9-w4hg-h9qr, memory exhaustion by unbounded automatic pong responses); `npm audit --omit=dev` is clean again. Copied from fwdloop v0.43.1. Lock file only; not shipped in the package.

### Fixed
- The worker's do-not-total line (sent only when a sum or count check exists) now gives its reason in plain words: code adds the rows up because amounts can be in different currencies or number styles, so the worker writes only the rows and their values (F436, run mxbmgv1u wrote its own total over a $/€ column).
- A Not checked result-count row reads as the card says it (`line 1: result count at least 1 item — a result count needs a fact to count; this line has none`) on the Not checked list, the Job tab and the Audit, not `count "$count"`. Copied from fwdloop M23 am2 (afa09df9): the `$count` row is made with its words (`countRowWords`, src/checkpick.js) and every view names it from them; no recompute from the job line. Seen live (run mxbmc068).
- Sheets: one number reader (`columnNumbers`, src/sheetfind.js) serves the column finder and the totals, so a column the person is asked about can always be totalled. A `;`-separated CSV is read as columns (the separator is read once from the header line: more `;` than `,` outside quotes). A column whose numbers use a decimal comma (`12,50`, `1.234,50`) is offered and totalled in its own style (`Total of rows 2, 3: 20,50`); the decimal mark is decided once per column, and a column mixing both styles is not offered and not totalled. Currency-signed cells such as `$1,234.50` or `€10`, `1,2,3`, `1e3`, `0x10` and `.5` are not numbers: they are not offered as a column and say "not computed" in a Total line, so a `$` / `€` column never sums. Seen live (run mxbisa3l).
- The install step now rebuilds a native package by the folder it is installed in, so a package installed under another name (an alias) is rebuilt and no longer builds nothing; a folder name starting with "-" is never handed to npm.
- The words table also reads "above N words" (at least N+1), "no shorter than N words" (at least N), "shorter than N words" (at most N-1) and "N words or longer" (at least N).
- The words question shows "the AI read it as ..." only when the AI's number is a whole number above 0; a stray text value is no longer shown.
- The words table reads "not shorter than N words" as at least N, "not above N words" as at most N, and "not longer than / no longer than N words" as at most N.

### Changed
- The job box sample text now shows `~` rules as what to check, not what to avoid (F437).

## [0.67.0] - 2026-12-05

### Added
- When the AI read a words rule the other way from code ("500 words minimum": code reads at least 500, the AI read at most 500), the check question now says both readings, and it counts toward the 3 questions. Agree writes code's reading as the rule; Drop it leaves the rule Not checked, as before (hamr 2026-12-05).

### Fixed
- The words question ("I read this as ...; the AI read it as ...") is asked only when code read a direction from a real phrase, never for "about / around / exactly N words"; "minimum: N words", "N words, minimum", "N words (minimum)" and the max mirrors are now read. A dot right after a leading "min" or "max" is not read: "min. 100 words" reads no direction (checked as at most 100), while "100 words min." reads at least.
- A words rule (`under 100 words, with more than 3 sources`, `no more than 100 words, over 3 sources`, `not under 100 words`) now reads its direction and value only from the words right in front of the words number, so a "more than" or "over" about something else in the line no longer flips it, and "not under / not fewer than N words" reads as at least N. "no less than N words" and "N words or more / above / over" also read as at least N. A phrase after the number reads too ("500 words minimum", "500 words at least", "500 words max"), but only when it ends its clause: "under 100 words or more concise" stays at most 99, and "100 words or more sources" stays at most 100. One table in src/checkpick.js (WORD_DIRECTION) holds every phrase. A shape field's word bound is signed only when the rule's own words point that way ("under 100 words" no longer signs a minimum of 100; "more than 5 words" now signs a minimum of 6), and an AI-suggested words check that points the other way from the rule is dropped.

- A scheduled start the door refused for a different file now starts the back-off ladder at step 1, no longer on the previous file's step and start time.

- **A warm runs-list call no longer re-reads every schedule ledger and every ended spine: one stamp cache (size and mtime) in the ledger reader and the spine reader (hamr 2026-12-04, panel idle load; POC poc/panel-load).** With four ticket schedules of 470 KB ledgers a warm `/api/runs` call read about 7.5 MB; now under 0.6 MB. The runs list's own spine cache is folded into the spine reader, so one spine cache remains (ended spines only; a growing spine, a resume after job-end, an outside append or a rewrite is seen on the very next read; entries are capped and a run that leaves the list leaves the cache). Seen live 2026-12-05 (idle CPU ~50% to 0%).

- **A scheduled start the door refused (key gone, spec changed, input missing) now waits on the one back-off ladder (1, 2, 3, 5, 8, 13, 21 min, give up at 60, pill "Check") instead of retrying the whole start path every 500 ms (hamr 2026-12-04, panel idle ~50% CPU and 5-16 MB/s of reads; schedule change2 stuck on a refused file; POC poc/panel-load).** The door's one wait map, until now only for "install needed", takes every refusal that consumed nothing; folder, ticket and clock schedules all wait the same way, and inside the wait the scheduler neither re-reads the queued file nor the run list. A busy or monthly-exhausted fire is unchanged (asked again at once). Seen live 2026-12-05 (idle CPU ~50% to 0%).

- **After a panel restart the open page reloads itself once, and if it is still stale it says "The panel was restarted" instead of "could not check the key" (hamr 2026-12-04, F428, walk new-price run mx98yzth).** One owner (`staleTokenCheck`, src/panel/index.html) decides reload-once (mark in sessionStorage, cleared by the first successful call, so no loop) or ask; every generic read failure (key line, spend, providers, MCP, jobs, models) shows the restarted line through `staleLineOr`. Seen live 2026-12-04.

- **The Audit no longer prints "check: unknown" under a scout or plan part (hamr 2026-12-04, F427, run mx7ym8na).** Only step and fix tries send a check from `getRunRounds`; step/fix behaviour is unchanged. Seen live (run mx98yzth).

- **The Audit drafting table no longer shows raw call names ("looking at your input (ledger-suggest)"); a step's later calls read "<step> · call N" (hamr 2026-12-04, F427, run mx7ym8na).** The words are built once in `readDraftSteps` (`call.text`), the page prints them. Seen live (run mx98yzth).

- **A suggested check with no words and no name no longer reads `count ""` in the Audit (hamr 2026-12-04, F427, run mx7ym8na).** It now reads "A suggested count check was not built: <reason>"; with words or a name the sentence is unchanged. Test-proven, not seen live.

- **A shape line whose count comes from the job line ("List 3 plans") shows its count row on the plan card, Job tab and Audit, and the Result tab marks it when it fails (hamr 2026-12-04, "go"; draft new-shape11, session smx8rj41se3xv).** The count was signed as the row `L1.$count`, but the readers looked for the shape road's own key `L1.$shape`, so no count row was drawn ("the answer lists at least 1 item"). One owner of the row's key now (`shapeCountRowKey`, src/shaperows.js); the card readers and the Result tab both read it. Test-proven.

- **One owner for "look fact to link" (`linkOfLookFact`, src/checkblock.js) (hamr 2026-12-04, "go"; run mx8lt6p8; POC UNITWORDS-2).** Two hand-built copies of the same link existed; the one made after the AI's reading edit left out the per-item labels, so a money line read per item signed no check at all. Both sites now call the one function, and a guard test fails if a second copy appears in src/ or bin/. Proven by a $0 replay; seen live on the shape road (new-shape11, run mx8rl2ds) and the fact road (new-shape12, run mx8tuma0).

- **The job's own unit words win: a rule that writes "US dollars a month" (or "€ a night") makes that whole phrase one form when the page writes it right after its numbers (hamr 2026-12-04, "go"; run mx8lt6p8, session smx8lqsrwfjbj; POC UNITWORDS-1/2).** "a month" read no amount (the number sits before "US dollars") and was dropped, then "Pro plan:" was dropped as another value of "Basic plan:", so the run signed one plan only. The words after the unit are taken from the person's own rule, longest the page holds first; no list of period words; a rule that writes no period, or a page that writes another one, changes nothing. Proven by a $0 replay of the live case and eight hazards; seen live on the shape road (new-shape11, run mx8rl2ds, green with Basic and Pro) and the fact road (new-shape12, run mx8tuma0, "money in US dollars a month", per-item "Basic plan"/"Pro plan", green with Basic 12 and Pro 29, yearly skipped).

- **"List 3 flights" means at least 1, no maximum; code reads the count from the job line, never the AI (hamr 2026-12-03, "list 3 at least 1 and more than 3 all pass" then "go"; signed spec .claude/scratch/list-n/SPEC.md, POC LISTN-2 PASS).** The count row was the AI's suggestion, signed in practice as exactly N (2 correct items for "List 3" was red), and on a line with no fact part it was dropped as "needs a fact to count" (run mx7ya82x). Now ONE reader, `jobLineCount` (src/checkpick.js, reusing `countCheck`'s word edges), reads the line's own words: a bare number ("List 3 flights", "top 10", "three stays") is at least 1 with no maximum; "exactly N" is N to N; "at least N", "at most / up to / no more than N" and "under / fewer than N" keep their own readings. "3-day", money, a range, a year and two numbers in one line read no count. The count rides the fact part's `count`, else the shape part's item count; with no results list it stays Not checked. 0 found is red in the checks' own words. The card reads "at least 1 item". The AI's own count edit is refused. Test-proven (tests/list-n-count.test.js), seen live 2026-12-04: "at least 1 result" green with two plans on the shape road (run mx8rl2ds) and the fact road (run mx8tuma0); the S4 non-sheet golden was re-taken (only count rows differ) and tests that built an AI count were rewritten.

- **Word counts: "under / fewer than / below / less than N words" is at most N-1, "more than / over N words" is at least N+1, "no more than N words" is at most N (copied from fwdloop v0.42.0, am9d, F282; hamr 2026-12-03, "2").** An 80-word answer passed "under 80 words" (read as at most 80), and "no more than 80 words" read as a minimum. One reader now serves code's own proposal and the AI suggestion's keep-or-drop, and the suggestion prompt says the same reading. Test-proven (tests/m20-am9d-word-edges.test.js), not seen live.

- **An amount in another currency than the page's prices stays Not checked and no shape field takes it (copied from fwdloop v0.42.0, am9g, F283; hamr 2026-12-03, "2").** "under $150" on a euro page was Not checked by the truth check, then built as a shape money field with max 150. The other-currency reason is now final: neither the rule match nor the shape candidates take it. Test-proven (tests/checkblock-currency-fallback.test.js), not seen live.

- **Shape fields: a unit or currency form is trimmed before it is checked (hamr 2026-12-03, "go"; new-shape5 walk, run mx6dy9jw, session smx6dqp1xruyk; F422 gap B, F425).** The shape look wrote the unit " US dollars" with a leading space and bareguard refused it, so the price field was lost. `signsOnInput` (src/shapebuild.js) now takes outer white space off and makes inner runs one space for any unit or currency form, before `isWritten` and bareguard see it. POC: poc/money-3 rounds M3a (bars met), 1b (FAIL, a5) and 1c (PASS), $0. Test- and replay-proven, not seen live (tests/money-shape.test.js).

- **Shape fields: a required text field's "has some text" carries a rule only when the rule writes no number (hamr 2026-12-03, "go"; same walk; F422 gap B, F425).** The `plan` text field (minChars 1) carried "each price is in US dollars and under 100 US dollars", so euros and 150 passed. The minChars 1 exemption now stands as a bound but carries no rule, and is not a real bound, when the rule writes a number (`writesNoNumber`); "each item has a title" is still carried by `title` or `heading`. No match on the field's name (a name-word version was tried in round 1b and dropped). POC rounds M3a, 1b, 1c. Test- and replay-proven, not seen live (tests/money-shape.test.js).

### Changed

- **Audit Rounds table: each action reads in plain words and the column of paths is headed "File" (copied from fwdloop v0.42.0, am13c; hamr 2026-12-03, "2").** "read" (also for a folder listing) stays "read", a grep is "searched files", "write" is "wrote a file", and so on from one table in `src/refusalwords.js`; the server sends the words, an MCP tool keeps its own name. Test-proven (tests/audit-action-words.test.js), not seen live; phone width not checked.

- **Runs list: an unchanged ended run is answered from the last call (copied from fwdloop v0.42.0, am9f; hamr 2026-12-03, "2").** The runs list replayed and parsed every spine on every 10-second poll. A spine whose size and mtime did not change now keeps its replay and records; the clock, liveness, Needs-you, the resume plan and the ended line are still worked out on every call. Measured on a copy of the real list (128 rows): median of 5 calls 569-768 ms before, 65-193 ms after, payload byte-identical. Test-proven (tests/runs-list-cache.test.js), not seen live.

## [0.66.0] - 2026-12-03

### Fixed

- **Per-item labels: the label-less price check is made only for per-item labels, and the labels stay signed (self-review 2026-12-02, fix ledger 1 and 2).** The check accepted any money link with no label for any `~` rule, so a rule like "price is under $100" with an empty look label read every amount on the page and a quote of "Baggage fee $30" passed; and the per-item reading threw its labels away, so a $5000 line outside the plan lines was in scope. Now the look fact carries `itemLabels`, the close signs them as one any-of phrase fact beside the label-less price (a quote must hold one item label), any other empty-label link is Not checked again, and a price on a page line with none of the labels stops the per-item reading. `src/pagerules.js`, `src/inputlook.js`, `src/checkblock.js`; tests in `tests/per-item-labels.test.js`. Test-proven only, not seen live.

- **Per-item labels: a price listed under its own label on every line ("Basic plan: $12", "Pro plan: $29") is checked (hamr 2026-12-02, poc/money-no-label fix 2).** Two or more listed labels that each sit on their own page line and read different values used to keep only the first label and drop the rest, so the price rule was Not checked. The money fact is now signed with no label (it reads the sign on each item's quote). A label repeated on every item ("From") or a lone labelled line is unchanged. `src/pagerules.js`, `src/checkblock.js`; test `tests/per-item-labels.test.js`. Test-proven only, not yet seen live.

- **Shape rows: when two rules carry one field, each rule's row names its own rule (hamr 2026-12-02, live session for new-shape4).** The card showed two identical rows `[you] shape monthly_price · a number followed by US dollars, under 100`, so the person could not tell which rule each Drop was. Now a rule whose field is carried by two or more rules shows its own words in quotes, an arrow, then the field text (`"each price is in US dollars" → monthly_price · ...`); a field with one rule shows as before. One owner, `shapeRuleRowText`, read by every view; the quote-arrow text is built there. Test-proven on the real replies; not yet seen live.

- **Result tab, shape runs: field names no longer wrap and Not checked text no longer runs off the box (hamr 2026-12-02, screenshot of new-shape4 run-1).** The field-name column was a fixed 84px, so `monthly_price` broke into "monthly_pri" / "ce"; it is now as wide as the longest field name of the result (one width for every item, a very long name wraps inside 45% of the row). The Not-checked bullets (and every read-only box) wrap inside their box. Look only; seen on the desktop panel, phone width not checked.

### Added

- **Shape fields and `~` rules link both ways (hamr 2026-12-02, "go", a try-it in one revertable commit; live session smx66u9tuq0mt, run mx66wori, job new-shape4).** The shape look pointed `monthly_price` at "each price is under 100 US dollars" only, so "each price is in US dollars", whose words write the same unit the field checks, stayed Not checked. Now a field carries EVERY rule of its line (still Not checked by truth) whose words ground at least one of its bounds, and one rule may feed several fields ("12 MP and 33 mm" can give a megapixels field and a lens field; the old refusal "rule N already has a field" is gone). A rule keeps ONE row; its words name every field it feeds with each field's limits, so a part that got no field is visible. Dropping a rule takes it out of every field it fed. A bound no rule says is still refused, a name used twice is still refused, a rule with a truth check never joins a field. Test-proven on the real replies; not yet seen live.

- **One shape field may carry several `~` rules (hamr 2026-12-02, "A, and fix"; live session smx61zusocao9, run mx61wqtq family).** The shape look gave one `monthly_price` field for "each price is in US dollars" and "each price is under 100 US dollars"; code tested every bound against the one rule the AI pointed at, so "under 100" was refused and that rule ended Not checked. Now each bound is grounded in the pointed rule first, else in another rule of the same line that is still Not checked and has no field; the field carries every rule that grounded a bound, and each of those rules shows the field with all its bounds as CHECKED. A bound no such rule says is still refused, a rule with a truth check never joins a field (a rule may now feed several fields: see the next entry). A field with one rule signs exactly as before; a field with several signs `rules: [..]` instead of `rule`.

- **A ticket run's opened row shows its result (hamr 2026-12-02, run mx5thfz9).** Open a row of a ticket job's grid for a run that wrote a report or answers (a text or facts job) and you now see what the Result tab shows for it: each job line with its answer, what was checked, what was not, the files it saved with their download buttons. Before, the row only said the result was on the run's own page. A repo ticket row is unchanged.

- **A number with a unit written in words is checked (hamr 2026-12-02, "go"; bareguard `^0.41.0` `itemShape` number `quantity`).** A page that writes "12 US dollars a month" could not have "each price is in US dollars" or "under 100 US dollars" checked, because a money field takes a sign only ("$") and the sign the AI wrote was rightly dropped (run mx5r6zvm, sessions smx5r5ppjhqqt and smx5wdvi626p8). Now a shape field whose unit or currency is words the input (or the person's own rule) writes is a number that reads the number standing right before those exact words ("15,1 kWh/100 km" reads 15.1), and "each price is in US dollars" with no number limit is a required field that checks the unit is there on every item; a unit the input does not write is dropped, never invented. The decimal mark is code's pick (the same `pageDecimal` the page money facts use), never the AI's; the shape look is told about the form only when a rule left for shape names a unit the inputs write after a number; the card says "a number followed by US dollars". A rule that has a page-fact check is still checked by that alone. Test-proven on the real bareguard; not yet seen live.

- **bareguard `^0.40.0` (closed defaults, upstream #86).** The Gate now denies every tool unless `tools.allowlist` is set and every url unless `net.allowDomains` is set, and `denyPrivateIps` also covers `localhost`, `*.localhost` and a trailing-dot host. Every Gate bareloop builds now lists its verbs: the worker gate in `src/planrun.js` and the authoring scout in `src/authorscout.js` both take `mcpAllowlist` (`src/stepmcp.js`, whose `server`/`mcpTools` are now optional), and only a step that grants MCP tools also opens `net.allowDomains: ['*']`. No behaviour change for a run: the same verbs and bridge names were allowed before. A stdio MCP server is started by the bridge, never judged by the Gate, so it is unaffected; an http MCP server was already refused at $0; a bridge call that carries a `url` argument naming a private or localhost host is now denied (`net.denyPrivateIps`), which is proven on the real Gate.

- **A `~` rule about how the fields of one item relate is checked (hamr 2026-12-01, "go"; bareguard 0.39 `itemShape` `compare`, `requiredWhen`, `uniqueBy`).** bareguard `^0.39.0`. "The end reading is more than the start reading", "if the contract is temporary, give the end date" and "no employee id appears twice" become a check on every item, in the same list as the other shape rules (`[you]`, kind shape, with Drop and Add back). The AI only suggests a relation, and only in the shape look that already runs for a `~` rule left Not checked; code decides: a field a relation names is admitted for it (not required, no limit the person's words do not give, a list of values not all in the rule becomes plain text), a compare needs two different fields of one kind (number, money, date or time), a key holds 1 to 5 different fields, and a value to wait for must be in the rule's own words; anything else stays Not checked with a plain reason, and so does money with no currency or unit. A shape with no relation signs byte for byte as before. The reds read `item 4: end km is not more than start km`, `item 3: end date is missing (contract is temporary)`, `item 4 has the same employee id as item 2`, and land on the rule's own row on the card, Audit, Result tab and report. Proven by a real-model read of the AI's proposals (F413-F415, deepseek-flash, n=1 per rule: unique 6/6, requiredWhen 3/3, compare 3/3 after the example fix) and $0 tests on the real bareguard; seen live: run mx56cs04 (new-shapes-3, 2026-12-01, deepseek-flash, green) checked all three rules as shape relations (ship date after order date, no order id twice, refund amount given when refunded); run mx515syg (new-shapes-2) checked them too but was not Accepted (it signed a currency the input never wrote, fixed since).

- **Every 15 / 30 / 60 minutes and day tick boxes (hamr 2026-11-30 and 2026-12-01, "go", addenda 2026-11-30e and 2026-12-01).** BEHAVIOUR CHANGE. The trigger gains `{kind:'every-minutes', minutes:15|30|60}` (slots at :00 :15 :30 :45, :00 :30, or on the hour, local time) and `{kind:'days', days:['mon'..'sun' in week order], hour, minute}` (two to six days that are not Monday to Friday), both through `validateTrigger`/`validateSchedule`, `due`, `nextSlot`, `scheduledWords` ("Every 15 minutes", "Every Mon, Wed, Fri at 09:00") and the scheduler like the others. ONE owner, `clockTriggerOfTicks` (`src/triggerclock.js`), maps the ticked days to the stored kind: all seven `daily`, Monday to Friday exactly `weekdays`, one day `weekly`, any other set `days`; none ticked is refused in plain words, and a hand-made `days` that equals one of the first three is refused. So the old kinds validate and hash exactly as before (a test pins six signed shapes by hash) and a signed daily/weekdays/weekly schedule re-opens on its ticks and reads as unchanged. The page sends the ticks as `{kind:'ticks', days, hour, minute}`, which is page input only and never stored. A slot that arrives while the job's run is still going is SKIPPED for `every-minutes` only (the slot is consumed, one `busy` row says so, the next run waits for the next slot); daily/weekdays/weekly/days keep a busy slot due until the run ends, and slots missed while the panel is off still collapse to one catch-up for every kind.

### Fixed

- **A Not-checked row says one reason (hamr 2026-12-02, "go"; live session smx61zusocao9, run mx61wqtq, and session smx61j1dtirut).** The "why" of a row was every reading note of its fact glued together, ending '"US dollar price under 100" would read the same value as "US dollar price under 100"'. Now one owner, `lookWhyOf` (`src/refusalwords.js`), gives the one reason of the fact that was left out; the notes about words the page did not use ("no amount next to 'a month'", "Pro plan: does not show the same values") are reading notes only, shown under "how the page was read". The card, the drafter's look block and the Not-checked list all read it. The cause of the "X reads the same as X" line: when the AI gave two facts of one name, the page rule found the dropped fact again by name and got the kept one; it now drops the fact itself, and two facts of one name say '"X" was listed twice; it is checked once.' (a reading note while the kept fact is signed).

- **A `~` rule whose fact check code cannot build now takes its shape field in one pass (hamr 2026-12-02, "go redesign").** "Does this rule have a working check" has one owner: the match step now tries the fact check's per-fact legality (the same word and shape checks the build used to run) and refuses it there, so a refused check is simply "no check" and the shape step takes the rule; the line-level clash (two different facts under one name) stays in build. The old `truthRefused` flag, which only took effect on the next pass, is gone, and count rows are matched before rule rows so the result count is always settled first. Before, a rule tied to a label said once for a 3-result line ("each price is under 100 US dollars", run mx5r6zvm) ended Not checked and lost its shape row. A clashed name still gives no shape fallback. Test-proven on the real session data; not walked live yet.

- **A number written with a unit or sign next to it is never read as a plain number, and a currency the person's own rule writes is never dropped (hamr 2026-12-01).** The page money fact that becomes a number fact needs its label's number plain: no sign right before it and no sign or word ("43 US dollars", "29,99 €") right after it; otherwise it stays Not checked as before (the sfo1 page "From 43 US dollars" went wrong in the first fix). A currency or unit the person's `~` rule writes stays on the money fact or shape money field even when the page or input lacks it, so the run goes red honestly.

- **A money field or fact carries a sign or unit only when the input writes it (hamr 2026-12-01, "if it's a number it's used, if it's a number with a sign it is used, no invention or adding").** A shape money field whose currency or unit is not written on the input is signed as a number read from text, and a page money fact the page writes no sign or unit for (with no sign right after its label) is signed as a number fact on its label; nothing is ever added. Run mx515syg signed refund_amount as money `$` though the input said "Refund amount: 24.50", and the worker then wrote `$24.50`.

- **The field a "if X, give Y" rule asks for is checked as present only (hamr 2026-12-01, "just shape, fix it").** It is signed as plain text with no limit and no read option, whatever kind the AI picked. Before, a refund amount the page writes as `24.50` was signed as money with a `$` sign, so the check failed until the worker wrote a `$` the page never had (run mx515syg). A field that also has its own `~` rule keeps that rule's check.

- **A rule with a word like "after" or "no" is now checked when it is a relation between fields (hamr 2026-12-01).** "The ship date is after the order date" and "no order is listed twice" went Not checked because of the negating word, although they are a compare and a uniqueBy; "if the status is refunded, give the refund amount" was refused because the amount field is money with no currency. Now such a rule is asked of the shape look marked relation-only: it never gets a field or a bound of its own ("no nonstop" still never becomes nonstop = false), only a kept relation carries it. A field a requiredWhen asks to be given is checked for presence only (text). `CheckBlock.shapeCandidates` owns the mark; `buildShapes` takes it as `relationOnly`.

### Changed

- **Inputs are read by one decoder (hamr 2026-12-01, "1"; fwdloop v0.41.0 M21 am3).** BEHAVIOUR CHANGE. `decodeInputBytes` (`src/text.js`): valid UTF-8 as UTF-8 (a BOM kept), otherwise Windows-1252, so a CSV saved by Excel keeps its accented letters; it was refused as not UTF-8 before (the `input-not-utf8` words row is gone; a file with a NUL byte is still refused). The hash stays on the bytes. Every input-to-text read uses it: the door's secret scan, the frozen-input read, the close's cite, the sheet table at the run start and in the close (one table, one `tableSha`), the repo cite and its quote line, and the read shim's re-reads. The AI's read, grep and edit decode the same way (`decode: 'utf8-else-1252'` in `gatedShellOptions`; an edit of a 1252 file is written back in 1252). bare-agent is now `^0.62.0` (0.61: `shell_grep` has an operator time limit, default 5000 ms, a model `timeout` can only lower it).

- **One schedule list: one function decides which choices a job gets (hamr 2026-11-30 and 2026-12-01, "go", addenda 2026-11-30e R1, R3 and 2026-12-01).** `scheduleChoicesOf` (`src/schedulechoices.js`) is the only place; the New job card, the existing-job card, the New card's $0 check (`cardScheduleOf`) and the sign-time checks all read it, and the page paints what the server sent instead of listing kinds. The two option lists of `SCHEDULE_WORDS` (`options`, `card.options`) are one `choice` table. The menu is By hand / "Every … minutes" (radios 15 / 30 / 60, default 60) / "Every … at" (Mon..Sun tick boxes and HH:MM) / the file and ticket "When" choices (the seven weekday options, "Every hour at :MM" and the weekday sub-select are gone). The New job card now offers every choice that fits the job from the start: the two file choices for a Rubric job on a Plain flow (no repo check in the page), "a new ticket" only on a Tickets flow, a Deterministic job By hand, Every minutes and Every days only; the list follows the Check type and Flow selects, and a file choice has its folder or file box on the card. The schedule is still signed with the job and stays off until the first green run (a rubric job: the honoured Accept), when a file trigger records what is already in the folder as its baseline. ONE sign check, `triggerSignProblem`, runs for the New card's $0 check, for signing with the job and for the existing card's two clicks: a trigger the job is not offered, a file trigger on a repo job (the backstop, in plain words, before any spend) and a folder or file that cannot be watched are refused. `cardFor` sends `choices` (the ticket choice carries its `inputs`) in place of `ticketInputs`. Guard tests fail if another site in `src/` lists trigger kinds, asks the list its own question, or maps ticked days.

## [0.65.0] - 2026-11-30

### Fixed

- **A leg's wall time ends at its `job-end`, not at an Accept days later (hamr 2026-11-30, "go", one leg reader).** BEHAVIOUR CHANGE. `legsWallMs` counted a leg to its last record, so a door decision or a destination-written record appended after `job-end` stretched the wall: the reuse card's "about N min a run" average, the export bundle's `wallMs`, a died run's "at least" floor and the Run tab's earlier-legs wall read up to years too long on an accepted run (real case `u-mvqy5oxl`: 75.8 s read as 18.7 days; 54 of 112 archived spines carried such a record). The leg now ends at its own `job-end` stamp (`Leg.endMs`); the monthly Money tab, the replay wall and the died-run floor read the same figure through `legsWallMs`. A resumed leg is now counted from its `leg-resume` marker (a few tens of milliseconds earlier than its `job-start`) in the Money tab and the replay, as the export already did. No money figure and no enforced cap changed (the resume's wall fold comes from the dead leg, not from these readers).

- **The "plan" line of a resumed leg, and the live "step N of M", read the plan the leg ran (hamr 2026-11-30, "go").** BEHAVIOUR CHANGE. `bareloop run-u` printed `plan none validated` for a resumed leg that re-emitted no plan (already-green resumes `mvtatlxw`, `mwvwcxvy`, `mwue75ih`, and a resume `mwtf8p8s`), and the runs list read the plan from the whole spine. Both now read `Leg.plan`: the latest accepted plan at or before the leg's end, searched back across earlier legs. A bridge or registry row is still minted only on a green leg (no archived green leg lacks a plan of its own).

- **The Job tab's hash comparison and its "start record" fallback read the leg that ran last (hamr 2026-11-30, "go").** BEHAVIOUR CHANGE. The "edited after this run" note compared `jobs/<job>.json` with the FIRST leg's `job-start` hash, and the fallback card showed the first leg's cap and hash; a run resumed under raised caps (`mwt89eey`: $0.6 then $0.7) now shows the second leg's. `signedAt` stays the run's first start.

- **The Audit rows of a run stopped in scout or plan and then resumed now read true (hamr 2026-11-30, ruling A, run mx3dltck).** The person pressed Stop during the plan of leg 1, then Resumed; the Audit said the scout "stopped - you pressed Stop" (it passed), put the leg divider before the scout of leg 2, and showed the leg-1 plan after the divider with no time. A part that spans legs was split one row per leg but listed part by part, and the stop words went on every piece but the last. Now the rows run leg by leg, the stop words sit on the last row of the leg that ended, and each row's time and tool count are read inside its own leg. "Which leg does this record belong to" is one function now (`legIndexOfSeq`, `src/legs.js`) where three copies stood; a guard test pins it. Behaviour change in the Audit only; spend and verdicts unchanged (all 112 archived spines read identically except this run).

- **The Job tab shows the spec a resumed run ENDED under (hamr 2026-11-30).** The tab read the first `job-start`'s hash and the original `resolved-spec.json`, so a run resumed under raised caps (a re-signed `resolved-spec-r<k>.json` and a new hash on its latest leg) showed the first leg's caps and hash (real case `u-mwuxqx4f`: $0.50 and 80 min shown for a run that ended on $1.50 and 130 min). The Signed row's hash comes from the latest leg (`latestJobStart`) and the caps from `signedSpecForRun`, like the other panel readers of the signed spec; the Signed TIME stays the run's first job-start (when the run began), and a run with no re-signed file reads as before. Fail-first: `tests/job-tab-signed-latest.test.js` red before the change, green after.

- **The replay header names the code of the run's LAST leg (hamr 2026-11-30).** `code: bareloop <version> @ <sha>` read the FIRST `job-start`, while the budget and spec hash beside it read the latest leg's (real case `muux1x96`: leg 1 on 0.34.0, leg 2 on 0.37.0, the header said 0.34.0). A leg with no recorded code now reads `not recorded` rather than the first leg's. Fail-first: `tests/replay-code-latest.test.js` red before the change, green after.

- **A resumed leg no longer counts the drafting spend a second time (hamr 2026-11-30, explicit go).** `legSpend` (`src/ledger.js`) decided "this leg is a resume" by the key `priorSpentUsd` in its job-start, but the writer leaves that key out when the fold is zero, so a resume after a leg that spent $0 added `draftSpentUsd` again. It now asks `isResumedLeg` (the leg begins with a `leg-resume` marker), and keeps the old key test for a door rerun. Everything that reads it (the run total, the monthly limit's per-leg rows and dead-claim settle, the `settled` row of a run's claim) can only read LOWER or equal: over the 97 archived spines, 0 totals go up, 0 per-leg figures go up, and exactly three runs go down: `mwrqzy1u` $0.08906 to $0.04453 (leg 2: $0.04453 to $0), `mwsblixt` $0.161034 to $0.111474 (leg 2: $0.111474 to $0.061914), `mwt89eey` $0.16174296 to $0.11312796 (leg 2: $0.11312796 to $0.06451296); `complete` flags unchanged on all. Fail-first: `tests/legspend-draft-once.test.js` on the three real spines (copied to `tests/fixtures/legspend-draft-once/`, home folder in paths rewritten, `scanSecrets` empty) is red on the previous commit and green now.

- **Refusals from the source and destination checks, and the stop texts that reached the person with builder words, now say in plain words what is wrong and what to do (hamr ruling 2026-11-28).** Every refusal text in `src/source.js` (70 of them) used builder words such as "source door", "hole H7", "hard line #3" and "the export worktree rule", and the panel showed them to the person. They now name the file, folder or address and say what to try; a raw git or network error is kept at the end as `(details: ...)`. The refusal codes are unchanged. The same words are fixed in the changed-input stops (`src/kinds.js`, `src/sheetrun.js`, `src/rubricstep.js`), the resume and close-timing stops, and the spend-cap reasons ("ceiling" now reads "cap"). The plan-check refusals (`src/plan.js`) now say a tool is "not in the tools this job was signed with", and the authoring-cap stops (`src/authorflow.js`) say "cap" instead of "ceiling" (the stage-count red in `src/authoring.js` says "limit"). A file over the size limit prints its size rounded up, so 16.03 MB no longer reads as "16.0 MB" (also in the quote-check size red). The authoring command-line tools (`run-author`, `interview`) keep their developer wording, except that they now say "project file" like the panel. A guard test (`tests/plain-source-refusals.test.js`) scans the person-facing text of the changed files and fails if builder jargon comes back.

- **A scheduled start no longer quotes the child's log, and "the copy changed" says what to do (hamr 2026-11-30).** When the run a schedule started refused with run-u's developer line (`REFUSED: --approve X does not match this spec version.`), the schedule's refusal line quoted that raw text from `run.log`. `refusalLine` (`src/panel/schedulestart.js`) now quotes nothing from the log: `refusedLinePlain` (`src/refusalwords.js`) reads that one line back into the plain sentence (the table writes it and reads it back), and any other `REFUSED` line gives a fixed "refused as it started" sentence. The sentence for a changed copy now also says the action: "Sign the schedule again with the Sign schedule button." (the sign door, the start refusal and the read-back all say it). run-u's own stderr line is unchanged (the command-line operator reads it). Test-proven (`tests/schedule-refusal-line.test.js`, red before, green after); not seen live.

### Development

- **Why this release is a minor bump (0.65.0).** `cliMain`'s `now` option, and every other clock option (see the B7 clock entry below), must be a function returning milliseconds; a number or a Date is now refused in plain words, where it used to be ignored. A caller of the library that passed a fixed number must pass `() => n`.

- **Docs: memory in three kinds (hamr 2026-11-30).** The README and `docs/product/LAYERS.md` (repo-only) now describe the memory a run uses in three kinds: the signed plan, the scout's notes and code index, and the carry memo with the lessons ledger. LAYERS.md says learnings are on by default, as the config ships. No behaviour change.

- **One leg reader (hamr 2026-11-30, "go"; ITEM33-BUILD Addendum 2026-11-30d): the facts of a leg are read by `legsOf` and nobody else.** `Leg` gains `endMs` (its `job-end` stamp, else its last record), `plan` and `planExecuted` (the latest accepted plan / executed plan at or before the leg's end, searched back across legs); `firstJobStart` joins `latestJobStart`. The copies moved onto them: the wall in `monthly.js`, `replay.js` and `ledger.js` (`floorsFromRecords`); four `findLast` job-start reads, two `plan-executed` reads and the `plan-accepted` reads in `src/panel/server.js` and `src/userrun.js`; `legSpend`, `inFlightCapUsd`, `deathAtOf`, `learnAtRunEnd` and the run-list backfill read the leg's own fields. Smaller owners: `spendRoundsIn` (src/ledger.js, the spend records in a `seq` window, four copies), `stoppedAtOf` (three copies), `legOf` exported from `src/runlist.js` (three `!(x.leg > 1)` copies). `tests/leg-reader-guard.test.js` fails when a file other than `src/legs.js` scans records for `job-start`, `job-end`, `plan-accepted` or `plan-executed`, or computes a wall from a `job-end` stamp, outside a named exempt list (the resume try window, `buildCards`, `spineStartedAt`, a replay part's own window). A read over all 112 archived spines: money (every per-leg and per-run spend, provenance, token and monthly row) identical before and after.

- **One owner per job, B9 part 2 (hamr 2026-11-30, ruling A): a recorded time stamp is read by ONE function, `stampMs(value)` in `src/legs.js` (milliseconds, or `null` for anything that is not a readable date); `tsOf` reads a record's `ts` and `atMs` a run row's `at` through it.** BEHAVIOUR CHANGE (a run row with an unreadable `at` only): `atMs` used to say 0 (1970) and now says `null`. A list of runs puts such a row last (`newestFirst` in `src/runlist.js`, used by the runs list and the schedule section's tries); the Run list row and the ticket grid carry `at: null` (the page already says "unknown"); the Audit schedule section says `unknown` instead of `01/01 01:00`; the Job tab's `Started` leaves the time out. Unchanged on purpose: `runNumbers` still counts an unknown time as the oldest, so a run's number never shifts when new runs arrive (a ruling for hamr, see the build report). The two other local copies of the same reader (`summarizeJobs` in `src/panel/server.js`, `knownBundles` in `src/bundleref.js`) now call `stampMs`; the bundle list keeps its sort-only `0` for an unknown time. Test: `tests/stamp-owner.test.js`.

- **One owner per job, B7 clock (hamr 2026-11-30, ruling A): product code takes `now` as a function returning milliseconds, read by ONE helper, `clockOf(opts)` in the new `src/clockof.js`.** BEHAVIOUR CHANGE: a number or a Date handed as a clock is now refused in plain words (`clock/not-a-function`) instead of being ignored (the panel's run-list readers `listRuns`, `runsListPayload`, `runsListForCount`, `getRunDetail` and the launcher header took a number and fell back to the real clock for anything else) or taken as a Date (`foldRunIntoLedger`, `releaseRun`, `learnAtRunEnd`, `hintsForRun`, `deliveredReporter`); `createPanelServer` refuses a non-function `scheduleNow` at start, not at its first tick. The monthly check at the run and author routes (`runroutes.js`, `authorroutes.js`, `signRun`) now reads the same door clock the schedule door reads (production still reads the real clock). Left on purpose: `pickDelivery(destination, now)` in `src/source.js` is a published export whose `now` is a Date (`bareloop.context.md`), so changing it is a breaking change for hamr to rule; the `new Date().toISOString()` stamps (about 40) are untouched. Tests that passed a number or a Date now pass a function. Test: `tests/clock-owner.test.js`.

- **One owner per job, B1 advisory stores (hamr 2026-11-30, ruling A): the learnings audit lines, the trigger ledger, the imports list, the MCP checks and use records and the bundle history are read by ONE reader, `readAdvisoryJsonl` in the new leaf `src/jsonlread.js` (it shares its line loop with `readJsonl` in `src/legs.js`); a line that does not parse is skipped and COUNTED, and the count is shown where the store is shown.** BEHAVIOUR CHANGE (damaged files only; a good file reads the same): the run-end lessons tally returns `skipped` and the run prints one line when a gate-audit line was left out; the Audit schedule section ends with a `note` row when the job's ledger lost a line; `/api/imports` and `/api/settings/mcp` carry a `note` the page shows; `readImports`, `newestMcpChecks` and `countMcpUse` return `{rows|checks|use, skipped}` instead of the bare list or map; `readBundle` returns `historySkipped`. The words are one row, `jsonl-read/store-note`. Money and verdict books (`draftspend.js`, `monthly.js`, the summary ledger, `runs.jsonl`) are untouched. Test: `tests/advisory-stores.test.js`.

- **One owner per job, L0 (hamr 2026-11-30, ruling A): the leg questions are named once in `src/legs.js`: `isResumedLeg(records)`, `latestStartedLeg(legs)` and `latestJobStart(events)`.** `isResumedLeg` is the test `legsOf` already cut legs by (the leg begins with a `leg-resume` marker); `legsOf` now calls it. `latestJobStart` / `latestStartedLeg` replace the four hand-written `findLast((l) => l.jobStart !== null)` copies (`src/panel/server.js` `resumePlanFor`, `src/runfiles.js` `signedSpecForRun`, `src/reuse.js` `readResume`, `src/userrun.js` resume reader). A $0 read of the 97 archived spines: the old expression and the owner return the same job-start on 97 of 97 (13 multi-leg), and `isResumedLeg` agrees with the leg number on all 19 resumed legs. A guard fails if a fifth copy appears. No behaviour change. (`src/legs.js` is no longer import-free: it imports `refusalwords.js` and, since B1, `node:fs` for the two file readers.)

- **One owner per job, B9 part 1 (hamr 2026-11-30, ruling A): the text-compare `norm` (lower case, white space made one space, trimmed) is defined once, in `src/pickrecord.js`; `src/checkpick.js`, `src/checkblock.js` and `src/sheetfind.js` import it.** The spec named `checkpick.js` as the owner, but `checkpick.js` imports `pickrecord.js`, so that direction would be an import loop; the owner is the leaf. For every string the old `checkblock`, `sheetfind` and `checkpick` spellings and the owner give the same result (12 strings and 5 non-strings compared). BEHAVIOUR CHANGE: `norm(null)` and `norm(undefined)` are empty text, where `checkpick` and `pickrecord` read `null` as the word "null". Reachable: a stored pick whose rule text was "null" matched a guardrail whose text was missing (`matchRecord`), and `sameWords(null, 'null')` was true. Fail-first: the `matchRecord` case is red on the previous commit and green now. NOT done in this commit: `tsOf`/`atMs` -> one `stampMs` (see the report).

- **One owner per job, B8 (hamr 2026-11-30, ruling A): a step's answer file (`output/steps/<n>.json`) is read by ONE function, `stepFileOf(workdir, rel)` in `src/rubricstep.js`, which says `ok`, `missing`, `not-regular`, `over-limit` or `unreadable` and decides nothing.** The three readers map the state themselves, as before: the close (`src/kinds.js`) still STOPS on an over-limit or unreadable file and reads a non-regular one as a red; `outputJudgedRecords` (`src/rubricstep.js`) still skips anything that is not `ok` (nothing was judged there); an over-limit or not-regular file is never read by any of them. BEHAVIOUR CHANGE (`src/reviewfindings.js`): one review line's answer file that is missing, not regular, too big or unreadable now skips only THAT line's findings; before, the first such file threw out of the loop and every later line's findings were lost (the earlier ones were kept). Fail-first: `tests/step-file-owner.test.js`, the two-line case red on the previous commit (the surviving line's finding was dropped), green now.

- **One owner per job, B6 (hamr 2026-11-30, ruling A): a span of time is `duration(ms)` and minutes are `minutes(ms)`, both exported by `src/replay.js`.** BEHAVIOUR CHANGE: the panel's own twin `formatDurationMs` is gone (its two call sites in `src/panel/server.js` call `duration`), so a negative or missing wall figure in the Run tab's "at least ..." and the Result tab's time row now reads `unknown`, where the twin printed `-0.0s` or `0.0s`. For every non-negative number `duration` prints exactly what the twin printed (15 values compared). `minutes(ms)` is `(ms / 60000).toFixed(1)` byte for byte: the hand-written copies in `src/userrun.js` (4), `src/reuse.js`, `src/selection.js` and `src/u-readout.js` call it (the one in the `src/refusalwords.js` table stays: the leaf cannot import `replay.js`). `src/panel/index.html`'s browser copy stays. Fail-first: `tests/duration-owner.test.js` is red on the previous commit (`duration` and `minutes` were not exported; the twin's `-0.0s` for a negative gap is pinned in the test as the old reading).

- **One owner per job, B5 (hamr 2026-11-30, ruling A): path containment is `isInside(root, p, { allowRoot })` and `relEscapes(rel)` in `src/movefile.js`.** BUG FIXED at two sites: `src/authorflow.js` (`resolveSourcePrefixes`) and `src/readshim.js` (the first-read map) tested a relative path with a bare `startsWith('..')` and so called a file or folder NAMED `..hidden` outside the repository; they now use the exact rule (`..` or `../` or absolute). Reachability is unproven in real use (a tracked name starting with two dots; the map is off by default): the fail-first tests (red on the previous commit, green now) prove the code path with a real `..hidden` folder at each site, not how often it occurs. `src/carrynote.js` and `src/panel/server.js` (`shortenPath`) already used the exact rule and move onto `relEscapes` with identical output. Spec premises that did not hold, so NOT done: `src/root.js` is the Layer R ratchet, not a path module, so the owner lives in `src/movefile.js` (the leaf of file-path helpers); `src/authoring.js` command floor is NOT replaced by `scopeContained` (that one judges a glob and also refuses `.git`/`node_modules` segments, which would refuse real commands); `plan.js`, `draftspend.js`, `source.js`, `runread.js` and the posix-string `inside` helpers keep their own rule (different input kind, root rule or both).

- **One owner per job, B4 (hamr 2026-11-30, ruling A): the temp-file-then-rename write is `writeFileAtomic(file, text)` (and `writeFileAtomicAsync`) in `src/movefile.js`.** Seven hand-written copies call it: `config.js`, `learnstore.js`, `bridges.js`, `carrystore.js`, `panel/importroutes.js`, `panel/schedules.js` and the source record in `source.js` (async twin). One rule: temp name `<file>.<pid>.tmp`, mode 600 set again by `chmod`, rename over the target, the temp removed on any failure (the original error is rethrown, never hidden by the cleanup). BEHAVIOUR CHANGE, safe direction: the bridge files, the carry memo and the source record become owner-only (they were 644); a failed write no longer leaves a temp file behind (six sites left one); the temp name of `config.js`, `learnstore.js` and the source record changes from `.tmp-<pid>` to `.<pid>.tmp` (no test globbed `*.tmp-*`). `src/u-watchdog.mjs` is OUT: it is a standalone process (a watchdog must not import the code it watches), its report write keeps its own one-name temp and its own stderr line on failure. Fail-first: `tests/write-atomic.test.js` (6 red on the previous commit, 6 green now); the two site cases (source record mode, ledger temp left behind) fail on their own reasons on the old code.

- **One owner per job, B3 (hamr 2026-11-30, ruling A): every SYNC `git -C <dir> ...` call is `gitSync(dir, args, { timeoutMs, stdio?, maxBuffer?, noHooks? })` in `src/worktree.js`.** Twelve inline `execFileSync('git', ...)` sites (`source.js`, `bundlerun.js` x2, `u-patient.js`, `repocite.js`, `runread.js`, `userrun.js` x2, `ticketrepo.js`, `worktree.js` x8) call it. Per the ruling the owner decides nothing: each site keeps its own hooks setting (`noHooks` only where `NO_HOOKS` was spelled before), streams, buffer ceiling and timeout (`runread.js` 5 s; every other site NONE, passed as an explicit `timeoutMs: null`, an open hang risk left as listed, Q2). No site gains hooks or env scrubbing. NOT folded: the async `git` of `src/workbranch.js` (it runs under the full environment with a 1 MB buffer and maps stderr itself) and `src/shell.js`'s `git` (it runs under a stripped environment): making one call the other would change the environment or the error text, which the ruling forbids; `src/kinds.js` (two `execFile` calls with a buffer encoding and a callback) stays too. Identity proof: the same six call shapes, good and failing, on a scratch repo give the same output and the same `Command failed` text from the old inline spelling and from `gitSync`; a guard fails if a sync git call is spelled by hand outside `src/worktree.js`. No behaviour change.

- **One owner per job, B2 (hamr 2026-11-30, ruling Q1): a person-facing dollar amount is `panelMoney2`, and the `≥` floor sign is `atLeastMoney(n, complete)` beside it in `src/refusalwords.js`.** BEHAVIOUR CHANGE (number part only): the `bareloop run` screen lines in `src/userrun.js` (door run line, resume `spent`/`left`/`money` lines, `drafting spent`, the outcome `spent` and the money-halt `spent` text) now print two decimals from a cent up (`$1.2345` reads `$1.23`; under a cent still four decimals); `src/panel/server.js` (died run's `at least` floor), `src/monthly.js` (the monthly refusal's `Max` and `held`) and `src/selection.js` (the listing's dollar cells) move to the same spelling, so a spend under a cent no longer reads `$0.00` there. A nonzero amount never reads as zero. NOT changed on purpose: `src/replay.js` readouts (byte-compared, four decimals), the developer CLIs `src/authorrun.js` and `src/authorflow.js` (six decimals), `src/panel/authorsession.js:828` (its number is four decimals and not on the spec's change list, so the helper would change it; left), the money-halt line `left $x` in `src/userrun.js` (not on the list). Fail-first: `tests/money-words.test.js` (red on the previous commit: no `atLeastMoney`; monthly text read `$0.00`), `tests/spine-corrupt-readout.test.js` B2 case (red: `$0.8123`); the old four-decimal expectations in `tests/resume-u.test.js` and the listed sentences in `tests/plain-source-refusals.test.js` follow the new spelling.

- **One owner per job, B1 part 2 (hamr 2026-11-30, ruling A): every whole-spine read goes through `readSpine`, each site stating its policy.** Views (`src/panel/server.js` x19, `src/panel/importrun.js`, `src/bundleref.js`, `src/runlist.js` backfill, `src/monthly.js` x2) read with `'view'`: the same records as before, and the panel run detail now carries one plain note (`spineNote`, shown under the header of the Run tab) when a line could not be read. Sites that decide a verdict or a record move to `'throw'` and now STOP on a damaged middle line, naming the file and the line, where the line was dropped before: the end-of-leg readout in `src/userrun.js` (exit 2), the history and blessing read in `src/bundlerun.js` (exit 1), and the export check in `src/runexport.js` (a damaged log is "not exportable", in words). Fail-first: `tests/spine-corrupt-readout.test.js` (red on the old code: the run settled on what was left) and `tests/spine-view-note.test.js` (4 red on the old code, 4 green now). The gate-audit views and `src/monthly.js` keep their old behaviour: the monthly reader's catch would turn a throw into a SMALLER spend, so that change is an arbiter question and is parked for hamr (the two monthly sites are a pure move to `readSpine('view')`). A corrupt middle line was found in 0 of 97 archived spines. `replayOne` also reads its spine through `readSpine('view')`, and the old `tests/cli.test.js` case that expected a green run on a spine seeded with a damaged first line now expects the stop (the one existing test whose expectation this ruling reverses).

- **One owner per job, B1 part 1 (hamr 2026-11-30, ruling A): one file reader per kind of book, the caller stating what a damaged line means.** `readSpine(file, 'view'|'throw')` and `readJsonl(file, 'throw'|'skip')` in `src/legs.js`; `parseJsonl` in `src/replayio.js` is `readJsonl(file, 'skip')` and `src/ledger.js` drops its private reader for `readJsonl(file, 'throw')`. A $0 read of the archived spines listed in `runs.jsonl` (251 rows; 97 spines on disk, 10 listed but gone) found 0 corrupt middle lines and 0 torn lines. Same-input diff against the old `parseJsonl` over 12 texts (blank, whitespace, torn tail, torn middle, `null`, CRLF) is identical. The only wording that changes: a damaged line in the summary ledger now throws the plain sentence naming the file and the line instead of `<file> line N: malformed JSONL`. No caller is moved yet.

- **One owner per job, A12 (hamr 2026-11-30): `appendExported` and `appendLegStart` write through one `appendRow(type, row)` in `src/runlist.js`; both names stay exported.** The bytes written and the file mode are identical to the old bodies (same rows, two files compared). `appendGreen`/`appendRed` in `src/bridges.js` are NOT merged: they are not one body with a status constant (the green path validates a green record and mints a version, the red path validates an outcome and writes a history row only), so the spec's premise did not hold. No behaviour change.

- **One owner per job, A11 (hamr 2026-11-30): `jsonOf` (read a file, parse it, else null) is exported by `src/runread.js`; `src/mcpuse.js` drops its `readJson` copy.** The other readers named in the spec (`pickrecord.js` also rejects arrays, `authorrun.js` dies) differ and stay. A same-file diff (valid, empty, torn, array, BOM, missing, directory) is identical. No behaviour change.

- **One owner per job, A10 (hamr 2026-11-30): booking a model call is `bookCall` in `src/text.js`, beside `scrubRaw` and `priceOf`.** The `record` closure of six askers (`destpoint.js`, `noteask.js`, `reviewpick.js`, `pagemap.js`, `shapelook.js`, `sheetlook.js`) differed in the label constant alone (two shapes: the attempt read from the closure, or passed in with the raw kept); a token diff of the six bodies proved it before the merge. Same fake replies (priced, unpriced, secret-bearing, huge, multi-byte, with and without thinking status) give the same booked record, raw and `onCall` line from the old closures and the owner (`isDeepStrictEqual`, 180 cases). No behaviour change.

- **One owner per job, A9 (hamr 2026-11-30, Q4): the panel JSON reply is `sendJson` in a new `src/panel/http.js`.** The four identical `send` bodies in `authorroutes.js`, `importroutes.js`, `runroutes.js` and `settingsroutes.js`, and `server.js`'s own `sendJson`, are one function (the route files cannot import `server.js`, which imports them). The bodiless HEAD answer in `server.js` is a variant and stays. A same-input diff of headers and body is identical. No behaviour change.

- **One owner per job, A8 (hamr 2026-11-30): the plain `red(code, path, detail)` recorder is `makeRed(reds)` in `src/validate.js`.** Seven identical closures (`bridges.js` x4, `job.js`, `plan.js`, `reuse.js`) call it; the reds array is equal (`deepStrictEqual`) for calls with and without `detail`. The two `extra`-spread closures (`authoring.js`, `declaredclose.js`) are NOT merged: they always carry a `detail` key (`detail: undefined`, or `''` kept) where the plain shape omits it, so they differ in output and stay. No behaviour change.

- **One owner per job, A7 (hamr 2026-11-30): the default model loop is `defaultLoop` in `src/pagemap.js`; `destpoint.js`, `noteask.js` and `reviewpick.js` import it.** Three identical copies and their private `bare-agent` require are gone; the Loops they build compare equal. `authorscout.js` keeps its own (it carries a `policy` field). No behaviour change.

- **One owner per job, A3 (hamr 2026-11-30): `scrubRed` is defined once, in `src/authorflow.js`.** The identical copy in `src/authorjob.js` is deleted and imported; a same-input diff of the two is byte-identical and a guard test fails if a copy returns. No behaviour change.

- **One owner per job, A4 (hamr 2026-11-30): `sortedJson` is defined once, in `src/sheetclaims.js`.** The identical copy in `src/rubricstep.js` is deleted and imported; same-input diff byte-identical, guard test added. No behaviour change.

- **One owner per job, A5 (hamr 2026-11-30): the regex escape is `escapeRe` in `src/refusalwords.js`; `factwords.js` and `checkblock.js` (three copies) import it.** The owner is the direction that adds no import edge (`factwords.js` already imports `refusalwords.js`). Same-input diff byte-identical, guard test added. Other files spell the same replace inline (not in the spec; left, reported). No behaviour change.

- **One owner per job, A6 (hamr 2026-11-30): `isDir` is defined once, in `src/bridges.js`.** The copy in `src/bundle.js` is deleted and imported; same-input diff byte-identical, guard test added (`src/bundleref.js` carries a third copy that is not in the spec; left, reported). No behaviour change.

- **One owner per job, A2 (hamr 2026-11-30): `NO_HOOKS` is one frozen export of `src/worktree.js`** (a leaf: `learn.js`'s import closure reaches no provider; `shell.js` imports `ralph.js`). The copies in `src/prcheckout.js`, `src/worktree.js` and `src/source.js` are gone; same value, same call sites. No behaviour change.

- **One owner per job, section A item A1 (hamr 2026-11-30): `rubricStagesOf` is defined once, in `src/runread.js`.** The verbatim copy in `src/panel/server.js` is deleted and imported; output is byte-identical (a same-input diff of the two), and `tests/one-owner-plain-copies.test.js` fails if a second definition appears. No behaviour change.
- **One owner per job, section A leftovers (hamr 2026-11-30): no leftovers.** The regex escape is `escapeRe` (`src/refusalwords.js`) at `declaredclose.js`, `sheetlook.js`, `shapebuild.js`, `authorscout.js` and `outsideGapOf` (the same escaped set, proven char by char); `src/bundleref.js` imports `isDir` from `src/bridges.js`; `appendRunEvent` and `appendNeedsRemoved` write through the private `appendRow` in `src/runlist.js` (same bytes, same key order, same 0600 mode, pinned by a test). Left as they are: `destpoint.js` (a different escape: `*` and `?` become glob wildcards), and the `esc` locals in `job.js`, `legs.js`, `panel/server.js`, `replay.js` (an escalation read, not a regex escape). No behaviour change.
- **One owner per job, section C (hamr 2026-11-30): two names for two ideas.** `ACCOUNTED_ROUND_TYPES` (the rounds the run ledger sums: `worker-round`, `judge-round`) is now defined in `src/ledger.js` beside `SPEND_RECORD_TYPES` (the record types that carry spend: those two plus `worker-turn`, now built from the first, not re-spelled); `src/run.js` still exports `ACCOUNTED_ROUND_TYPES` under the same name, so the public export and the package root are unchanged. The three hand-spelled copies of the accounted pair (`src/u-readout.js`, `src/replay.js` `floorReasons`, `src/panel/server.js` `callsLineOf`) import it; the turn-count and label sites keep their own sets and say so in a comment. Every set is the same as before (proven over 97 archived spines plus a made-up one with `worker-turn`: same readouts); no money behaviour changes. A guard test pins both definitions.

- The type-only import loops are cut (JSDoc `import()` types): the `Dropped` typedef lives in `refusalwords.js`, the panel schedule door and starter are typed where they are used, and `panelMoney2` is no longer re-exported by `panel/authorroutes.js`. `tests/import-cycles.test.js` now also reads the type graph and proves its finder fails on a planted type-only loop. No behaviour change.
- **Batch 13 of the one-owner words redesign: the 28 model-prompt files leave the guard's exempt list, and three pairs of wordings become one each (hamr 2026-11-30).** The sentences a person reads inside the prompt files (`ask`, the ladder, `pagemap`, `planrun`; 17 sentences, 19 rows) now come from `src/refusalwords.js`, byte-identical; the 475 sentences that stay (prompts, check descriptions, option labels, short reason words) are listed whole with a class in `tests/fixtures/model-prompt-sentences.json`, and only the five developer CLIs stay exempt, each with its reason. By hamr's ruling "ok to all", the died wording of the Audit and the Run tab is one row (`run-died/why`; the old Run tab line is gone), "you stopped it" / "you pressed Stop" is one wording ("you pressed Stop"), and "tests did not finish" now reads "your tests did not finish"; `END_WORDS` in `src/legs.js` reads those rows, so the table writes and reads back. The signed-waiting-reason guard points at the table where batch 12 moved the rows. Pinned asserts of 12 test files follow the new words.

- **Batch 12 of the one-owner words redesign: four small word tables are rows of the one table, and the display files are read sentence by sentence (hamr 2026-11-29).** The check words (`schedulewords`, `pagedropwords`, `checkwords`, `stagewords`) now live in `src/refusalwords.js`, which still imports nothing (the month-name languages and the panel's money spelling moved in with them; the schedule sign moved to `src/panel/status.js`); the four old files and `src/panelmoney.js` are gone, and their output is identical. About 110 sentences that tell a person something failed, was refused, stopped or was not done moved from the launcher, the run screen, the Run, Audit and Result tabs, the commands and the readouts into the table; the guard now covers 39 more files, each remaining sentence listed whole with what it is (a heading, a status word, a command to type, a check description). A few sentences were reworded to drop builder words (`ceiling`, `frozen`, `manifest`, `hard line`), and the card line of a run that hit its money or time cap now reads `money cap reached` / `time cap reached`.

- **Batch 11 of the one-owner words redesign: the last sentences written at their sites are rows now, and the guard reads every file (hamr 2026-11-29).** A repo job with a rubric check says why (the first Inputs line is a folder in a git repo, so it is a repo job) and what to do (set Check type to Deterministic, or point that line at a folder outside a repo). A pick-a-number answer that is none of the choices says one thing in the launcher menu, the export list and the resume list (`"x" is not one of the choices.` and what can be typed). A remote MCP server says `<name> is a remote server, not supported yet` in Settings and in every run. The file-watch refusals take the same words as the source refusals (a link bareloop will not follow, a path that does not exist or cannot be read). The panel page no longer writes a sentence of its own: about twenty could-not-reach lines in five wordings are one (`Could not reach the panel. Check it is still running.`) followed by what was or was not done (the message detail is gone: it only said `Failed to fetch`), `refused (403)` reads `The panel refused that and gave no reason.`, and the failed-read lines read `Could not read your <thing>. Reload the page.`; the server fills them into the page the way it fills the port. A scan of every sentence in `src/` and `bin/` found and moved about sixty more at their sites (keys file warnings, the monthly limit errors, a scheduled fire's did-not-run lines, the schedule card's replies, the model list answers, three command line refusals, the sheet-check, shape-field and Result tab reasons, the dropped connection). Merged on the way: the two wordings of a shape bound that is not in your rule are one, and the page's rerun hint now carries the server's longer sentence. `tests/plain-source-refusals.test.js` now parses every file, joins a sentence split over lines, and exempts only whole sentences, each with its class; it was shown red with a sentence added to `src/triggerfiles.js`. The full list is `.claude/scratch/refusal-inventory.md`.

- **Source and destination refusals take their words from one owner table (step 0 of the one-owner-for-refusal-words redesign, hamr 2026-11-29).** The sentences `src/source.js` shows a person were written inline at 70 sites; they now live in `src/refusalwords.js`, and a site passes only a code, a why and facts (`refuse(code, why, facts)` has no text parameter). The text is unchanged, byte for byte. `tests/refusal-words.test.js` replaces the text scan of `src/source.js` with a list test (every code/why a site uses has a row, every row is used). Moved so far, in batches of files: all of `src/source.js` (the input checks, the run-start failures and the stop for a source that is not a code project too), `src/repocite.js` (the six reds of a review's named files), `src/detectlang.js` (the unsupported-language refusal and its two options), `src/shell.js` (the left-over-processes sentence and the six `INSTRUMENT:` stops of `sh()`), `src/trend.js` (the close trend's reading and lever: no comparable number, still progressing, no stage improved, and what to do about each), `src/plan.js` (the 44 details of a plan's reds: what the drafter redrafts from and what the refused-plan stop and the replay report show), `src/u-readout.js` (the run-u readout: the human-review and review-door screens, the three doors, the timing refusal, the resume preview and the unpriced-rounds note; the two figure lines, `wallLine` and `fmtTokens`, are numbers with no sentence and stay), `src/checksuggest.js`, `src/fencepointcall.js`, `src/checklist.js`, `src/destpoint.js`, `src/noteask.js`, `src/reviewpick.js`, `src/sheetrun.js`, `src/sheetlook.js`, `src/shapelook.js`, and in part `src/rubricstep.js` and `src/kinds.js` (their input-reading and rubric-step stops, and all 28 `INSTRUMENT:` stops of kinds.js, which reach the replay report and the Goal-not-met line; the `INSTRUMENT: ` marker is written by the table, no code matches on it), and all of `src/pagemap.js` (the look stops, the cannot-check ask, the too-many-asks stop and the "answer not readable twice" stop, which `src/sheetlook.js` and `src/shapelook.js` now say through a fact instead of rewriting the page's sentence; the reading question and `readingOfQuestion`, which reads it back, now live together in the table, so the one owner writes and reads those words). The "The run did not start. Nothing spent." tail is read back by the table too (`isNotStarted`, `endNotStarted`, `withoutNotSpent`), where `src/userrun.js` (twice), `src/authorreadout.js`, `src/panel/schedulestart.js` (twice), `src/panel/schedules.js` and `src/panel/authorsession.js` each had their own regex. Where the same idea was worded differently in several places, one wording now serves all: the relative path a plan step's target and an exit's path must be (said "a relative path" and "a relative file path" before), a link (symlink) given as a file input, an environment file as an input, a file over the size limit, a file that is not plain text, a file that does not exist, and the failed read of the commit bareloop just made. The four ways the code said "has changed since the run started" (`src/sheetrun.js` twice, `src/rubricstep.js`, `src/kinds.js`) are one row now: `input "<label>" (<file>) has changed since the run started. Start a new run to use the changed input.` Also moved: `src/rangereview.js` (the review range and branch refusals), `src/prcheckout.js` (the pull request checkout refusals), `src/ticketrepo.js` (the repo ticket line's proof and freeze), `src/cardschedule.js` (the New job card's Schedule refusals), `src/placerule.js` (a place rule's reds and reasons, the $0 stop and the door's no-record refusal), `src/panel/authorsession.js` (the New job card's and the Reuse card's refusals, the draft's stops, the install-needed asks, the Destination re-ask and the refused clicks; chat narration, progress and help text stay), `src/authorjob.js` (the verdict-class, no-repository, locked-kind and close-gate refusals, with their options), `src/panel/runroutes.js` (the Stop, Accept, Rerun, Pause, Resume and Remove-from-Needs-you refusals and the six sentences shown instead of the engine's raw log; the reader that lets an engine log line through, and the writers of the two lines it recognises in `src/userrun.js`, are now `isPlainRefusalLine`, `doorRefusedLine` and `checkpointExpiredLine` in the table) and `src/reuse.js` (the envelope's reds, why no workflow was offered, the checkpoint and resume gates, the bridge registry's refused writes and the decisions and options a stopped run hands back). The closing "Nothing spent." is the table's `NOTHING_SPENT` (the run-start tail is built from it). Two more places that said the same thing now say it once: "none of its Inputs (after the repo) is the issues or pulls page" (the repo ticket line and the run-start refresh; the first wording keeps the fact that Inputs line 1 is the repo), and the unsupported-language refusal (`src/detectlang.js` and `src/authorjob.js`: one wording that keeps the nearest-project-file sentence when a project file is known). The "nothing spent" closing sentence is one wording now: "Nothing spent." (was also "Nothing was spent." in `src/providerrows.js`, `src/planrun.js`, `src/authorrun.js` and `src/userrun.js`, "Stopped - nothing spent." on the model-key rows, and "Nothing was spent on it." on the Resume and Rerun did-not-start line), written by the table and read by `endNothingSpent` and `isPlainRefusalLine`; `src/providerrows.js` (the Model-menu and named-model refusals) and three escalation decisions of `src/planrun.js` moved with it. Also moved: all of `src/userrun.js` that a person reads (the `--resume`, `--door` and `--decide` refusals, the expiries and their levers, the approve mismatch, the two no-decision screens, wall already exhausted, the model-key, monthly-limit, ticket, pull request and patient refusals, the resume preview's warnings, the money, stall, check-timeout and provider-red halt readouts, and the `--job` / `--spec` / `--ticket` usage refusals; five operator-only lines that name builder words on purpose stay, so it stays in the old scanning guard); the door's three refusal writers and their reader in `src/panel/runroutes.js` are `doorRedLine`, `DOOR_STAGES_LINE`, `doorStageRow` and `doorRedStagesOf` in the table; and the rest of `src/kinds.js` (the check-limit texts, the parser and term validator reds, the gap lines, the ruling reds), whose `N changed file(s) lie outside ...` line is read back by `outsideGapOf` in the table. `src/kinds.js` leaves the old scanning guard. `src/panel/index.html` writes "Paused. Nothing was spent; this stays open for you to answer later." itself (a page status line the server does not send) and stays for a later batch. Batch 7 moved `src/authorreadout.js` (the 19 drafting-stop heads, the "Spent so far" line, every "What to do" line and the signing reasons; the matchers stay at the site and call the table), `src/checkblock.js` (the check list's Not-checked reasons, the AI's refused row edits and the refused Drop / Add and answers; `REASON` keeps its name, and `WEEK_ONLY_WORDS` in `src/checklist.js` is built from the table too) and `src/panel/server.js` (why a run cannot be resumed or reused, the Ended block's reasons, the panel's error replies and the `bareloop panel` start refusals; the cut-replan sentence of `src/planrun.js` is the same row). Two to-do lines were merged: "then draft again" and "then try again" for a check that hit the limit are now "then try again", and the three wordings for an unreadable repo or file list are now "check that the source is a readable git repository with at least one commit, then try again". Everything else is byte for byte. Batch 8 made "Nothing was signed." one owner (`NOTHING_SIGNED`, written by `endNothingSigned`, read by `withoutNothingSigned`; `src/factwords.js`, `src/panel/schedules.js`, `src/checkblock.js` and the table use it, `src/schedulewords.js` joins the list test with its two refusals), moved `src/planrun.js` (the run-start refusals, halts, options and reasons; the seven "nothing was run and nothing was spent" clauses are one fragment, the close-timing decision of planrun and userrun is one row), the rest of `src/rubricstep.js` (the step-grade gap lines, the drafted close's reds, why a limit is left Not checked; `src/rubricstep.js` leaves the old scanning guard), `src/facts.js` (why a fact's quote does not pass) and `src/job.js` (the old-judge refusal and the reds of a signed job's mcp, watch, close, stage and tool lines). Three wordings were merged to the table's own: the option "restate the close as a predicate" (now the table's "restate the close as a staged (or single predicate) close - a spec edit, whose new hash needs re-approval"), the option "fix the wiring the detail names" (now "fix the wiring the escalation names (provider factory, store binding)") and the repeated "check the repository is a git checkout with at least one commit" (one row). Everything else is byte for byte. Corrections to the batch 8 commit messages (history is not rewritten): the rubricstep message's "80/80" was counted before two joins were folded back to the sites (70 rows remain), the facts message says "about 90" descriptors (37 stay), and the job message says "about 100" descriptors (54 strings stay) and "31 invalid specs" (32). Batch 9 made "Nothing was changed.", "Nothing was saved." and "Nothing started." one owner each (`endNothingChanged` / `withoutNothingChanged`, `endNothingSaved`, `endNothingStarted` / `withoutNothingStarted`; `src/schedulewords.js` now writes and reads its tails through them), moved `src/ticketschedule.js`, `src/questionbox.js` and `src/panel/settingsroutes.js` whole, the rest of `src/panel/schedules.js`, and `src/panel/schedulestart.js`, `src/panel/authorroutes.js`, `src/panel/importroutes.js`, `src/shapewords.js` (the item and field sentences and their reader `shapeItemOfPlain`, with `measuredWords`), `src/declaredclose.js`, `src/ralph.js` (its close faults and loop stops; its wall options and planrun's are now the same rows) and the tool-list red of `src/job.js` (now in the words of the plan's own tool reds), 191 rows in all; the launcher keeps one sentence at its site until it moves. Merged wordings (old -> new): the four MCP-check refusals' "Nothing was started." -> "Nothing started."; the sign-time "This job already has a schedule." -> "The job "x" already has a schedule."; "The saved schedule no longer matches what you signed." -> "The saved copy of this job no longer matches what was signed."; "no manifest" -> "it has no list of its files"; "frozen thresholds" -> "fixed thresholds"; ralph's "raise the cap and rerun" / "raise the budget and rerun" -> "raise the job budget and rerun" and "fix the interpreter" -> "fix the interpreter/environment"; and the tool-list red -> "the tools this job was signed with must include at least one that can read ...". The guard `tests/check-timeout-owner.test.js` had been red since batch 7 (the keys of two rows ended in `timed-out`, and a third was added in batch 9); the three keys were renamed, no sentence changed. Corrections to the batch 9 commit messages (history is not rewritten): the first (the three tails) has no blank line after its subject, so its whole first paragraph reads as the subject; the authorroutes message says "the 19 rows ... 3 of them with their optional facts" (17 are new rows and 2 existing rows reused, the five older-run exports were compared as exports, and no row was checked with optional facts); the schedulestart message counts 24 call sites (25 calls on 24 lines); the shapewords message says "28 call sites... see below" (a draft remnant: 31 calls) and "26 reasons" (27); the declaredclose message says 12 languages (3: js, python, text) and "about 20" descriptors (19 `red` calls with one). Batch 10 (the last): the sentences of `authorflow`, `authorscout`, `authoring` (the drafting reds, the declaration reds and the deny floor), and of 16 small files (`exits`, `factwords`, `workbranch`, `ticketmcp`, `triggertickets`, `stepmcp`, `revises`, `config`, `pagefetch`, `sheetclaims`, `shaperows`, `reviewdoor`, `runexport`, `bundle`, `bridges`, `launcher`), 15 more (`bundlerun`, `bundleref`, `ticketnext`, `panel/tickets`, `panel/status`, `modellist`, `mcppick`, `mcpsources`, `jobblock`, `checkpick`, `shapebuild`, `sheetbuild`, `npminstall`, `triggerfiles`, `learnstore`) and 4 (`shapemenu`, `sheetchecks`, `learn`, `ask`) come from the table. The review door's pause is said by the server (`words` in the reply) and the page shows it. Merged wordings: the "not a field" reds are one row; the GitHub login stop, the unknown-cost and registry sentences, the page fetch's address, login and secret refusals, "Paused. Nothing spent." and "Nothing was changed." for an already-queued ticket each say one thing one way; `blessed X vs manifest Y` now reads `vs bundle Y`. The inventory of what stays inline (prompts, descriptors, screens, records, developer throws, developer CLIs) is in `.claude/scratch/refusal-inventory.md`. One commit of this batch (ticketnext) left out the constant its rows read, and the next commit (`5c64c87b`) adds it.

## [0.64.1] - 2026-11-28

### Fixed

- **The install's build step no longer runs the repo's own or pure-JS packages' scripts (found in the 2026-11-27 refactor evidence pass).** After `npm ci --ignore-scripts`, bareloop ran a bare `npm rebuild`, which also ran the repo's own `postinstall` and every other package's install scripts. It now runs `npm rebuild` naming only the packages that need a native build (a `binding.gyp` file or `"gypfile": true`; none found means no rebuild step). One owner, `nativePackagesOf` in `src/npminstall.js`. Named limit: a native package's own install script still runs (that is how it builds). Proven on a throwaway copy of this repo (better-sqlite3 still loads, it is the only package rebuilt) and a scratch app (root and dependency markers absent).

- **A finished run no longer says a check is "waiting for your answer" (run mwnlw2mo, flights-shape-walk, walk 2026-11-27).** A check that was still waiting on an answer when the plan was signed showed `waiting for your answer on the reading` under Not checked on the Result, Audit and Job tabs of a run that had long finished. A signed view now reads `not answered while drafting`; drafting keeps the old words. Display only: stored records are not rewritten, so older runs read the new words too. One owner of the words in `src/checklist.js`.

- **A count of failing tests no longer reads "type errors" in the Audit (run mwue75ih, walk 2026-11-27).** When a plan has no `command-exit` stage, the count of failing tests on `npm test` read "tests/ has 0 type errors?", which is false. A count stage sharing its command with the `tests-kept` floor now reads "no failing tests?" too (`src/stagewords.js`). Runs already recorded keep the words their learnings cards stored.

- **The New job card now refuses a job name already used in your runs list, with the same words as Reuse (seen live 2026-11-27, draft session smwz2xj6bdnq3, walk).** The card only looked at the package's own `jobs/` folder, so a name already in the runs list started drafting and spent money; the Reuse door already refused it. One owner, `jobNameTaken` in `src/panel/authorsession.js`, now answers for both doors, and both refuse with one sentence (`A job named "x" already exists and is a different job. Pick another name.`) in the Job name box; the old `P3 is new jobs only (Q4=A)` words are gone. Test-proven (`tests/jobname-taken-owner.test.js`, red before); not clicked through live.

- **A result count of `{min: undefined, max: 2}` reads the same at both doors (copied from fwdloop v0.39.0, M20 am8 item 1n).** The signed-fact shape check (`src/facts.js`) refused it (it counted a key as given when it was present); the check block's Add door (`addCount`) accepted it (`!== undefined`). One `isLegalCount` now asks the same question for both, with fwd's `!== undefined`. A count arrives as parsed JSON, where `undefined` cannot occur, so no signed spec changes; test-proven only, not seen live.

### Development

- **Dead constant removed.** The dead `MAX_SHAPE_FIELDS` constant in `src/shapelook.js` is removed; nothing read it, so no cap is lost (bareguard still refuses past 50 shape fields at sign time).

- **`legFactsOf` JSDoc.** `src/legs.js`: the `legFactsOf` JSDoc names its real type (`LegEnd`), and the typedef sits before its first use. Comment only.

- **One read of a picks-record file (copied from fwdloop v0.39.0, M20 am8 item 1m).** The four readers in `src/pickrecord.js` and `writeRecordPart`'s read open the file through one private reader instead of five `JSON.parse(readFileSync(...))` copies. No behaviour change; fwd's inside-the-folder read is not copied (bareloop has no `inside.js`). `tests/fwd-v039-jsonreader.test.js`: the one-reader guard was red (5 copies) before; the same-answer part is a pin that cannot fail on a move.

- **One painter of the tag word (copied from fwdloop v0.39.0, M20 am8b).** `tagWordOf(by)` in `src/panel/index.html` holds the three words (`[you]`, `[agent]`, `[default]`) once; `ckTagHtml` and `byTagOf` ask it. Every row the server sends today carries `you`, `agent`, `default` or nothing and draws the same tag as before. One difference, ruled by hamr 2026-11-27: a word the server never sends now draws an empty tag text (the span and its `data-by` stay) instead of `[word]`. fwd's server-handed word list (am8a) is not copied; the server's own `rowTag` (`src/authorrun.js`) keeps its spelling. `tests/fwd-v039-tagword.test.js` fails if another page function builds a tag word. Test-proven; phone width and hamr's click-through not done.

- **One owner for four shape questions (copied from fwdloop v0.39.0, M20 am8 item 1n).** `isAmountShape` (money or number), `isPhraseShape` (phrase or place) and `isLegalCount` in `src/facts.js`, `canReadLimit` (money or time) in `src/pagerules.js`; the sites in `facts.js`, `pagerules.js`, `checkblock.js`, `pagedry.js` and `shaperows.js` ask them instead of spelling the pairs out. Named and left, a different question: `shapebuild.js` (a shape-menu kind), the four-shape sets. `tests/fwd-v039-shape-owners.test.js` fails if a src file spells a pair out again.

- **One owner for "is this a Drop or Add choice" (copied from fwdloop v0.39.0, M20 am8 item 1e).** `ROW_CHOICES` and `isRowChoice` in `src/pickrecord.js`; the record reader, the check block (two sites) and the panel's three doors (`authorsession.js` twice, `authorroutes.js`) ask it instead of spelling `'drop'` and `'add'` out. No behaviour change. `tests/fwd-v039-rowchoice.test.js` fails if another src file compares one value to both words.

## [0.64.0] - 2026-11-27

### Added

- **A refused draft names the box it is about (copied from fwdloop v0.38.0, M19 am14b; F400).** A refusal is now `{box, words}`: `POST /api/author/start` answers `{ok: false, error, box}` (`error` stays for old callers) and a draft that stops at $0 before any AI call records `refusal` beside `error` in the session state. `box` is one of `job`, `inputs`, `capUsd`, `model`, `dest`, `name`, or null (the words stay under the Draft button), set as a literal at each refusing check (`src/panel/refusal.js` owns the names). The drafting list keeps its failed step as before.

- **The refusal shows in red under its box, with one pointer under Draft (copied from fwdloop v0.38.0, M19 am14b; F400).** The Job, Inputs, Cap $, Model, Destination and Job name boxes each have a red line; a refusal that names one of them shows its words there and `Not drafted: fix the red line above.` under the Draft button. A refusal with no box (flow type, MCP pick, ticket list address, a session already live, and so on) stays under the Draft button. One page writer paints both a refused start and a refused session; it paints once, the next Draft click clears it, and the poll never wipes it (it used to blank the card line on every tick). A session refusal with no box also shows its words under the Draft button (hamr 2026-11-25), as a refused start with no box does; the drafting list keeps its failed step.

- **A hint under the Job box (copied from fwdloop v0.38.0, M19 am14b).** For both job types: `One step per line. A ~ line under a step is its rule; add at least one.` The range tip is unchanged.

- **One reader of what a run checked and one of what it made (F399).** `src/runread.js` has `checksOf` (the run's current leg) and `outputOf` (the whole run). The Result tab, the Audit checks, the Run tab checks line, replay's close line, reuse and the ticket grid all read them, and the old copy of each scan is gone. `tests/runread-guard.test.js` fails if a view scans these records on its own.
- **Three new spine records, report only.** `fence` (the gate held the write fence, and how many writes it blocked), `shape-items` (the item reds of a red shape check, written where they happen) and `work-committed` (the final commit of a change run). An old run reads as it did before: the gate's own file, our gap sentences, git.

### Fixed

- **An item count no longer reads a decimal, a comma number or a price (copied from fwdloop, M20 am8).** `guardrailItemCount` (`src/checkpick.js`) read "2.5 items" and "1,5 items" as 5 and "$5 per item" / "under $3 each line" as 5 and 3 items, because `\b` matches after `.`, `,` and `$`; a number right after a digit, `.`, `,`, `$`, `€` or `£` is now not a count (every word bareloop reads, e.g. "bullet points", is kept). $0 check on 1,202 saved rule texts (panel sessions and fixtures): 0 read differently; a 1M-string fuzz of the old and new reader differed only in that class (1,469 of 1,469); no timing change on 100k-char adversarial inputs (`.claude/scratch/poc-itemcount/`). Test-proven; not seen live.
- **One owner for how a part, piece or try ended (F409, Addendum 2026-11-26m, runs mwuxqx4f and mwsfq0pi).** A step the money or time cap cut read `failed` ✗ under a capped leg, and its re-run in the next leg read as a retry. `endOf` in `src/legs.js` now decides it once and replay, the panel server and the status table read it (hamr's rulings: a step cut by a cap, your Stop or a provider failure and re-run in the next leg is the SAME step "(continued)"; the run's `steps` list counts it once; a try with its own red verdict keeps failed while only the try the cap cut off reads capped; one wording "the model provider failed"). `cappedLastStep`, `legCapKind` and `legStopReasonOf` are gone; `tests/part-end-owner-guard.test.js` fails if another src file decides an end from an escalation category or the money-halt / wall-halt / stop-requested records. Replay-proven on 97 archived runs: 2 steps read capped, 3 `steps` lists merge, 6 provider-failure lines change wording, one provider-cut step reads its stop reason; run-level words, money, parts and dividers are unchanged. Not seen live; hamr's click-through pending.
- **The run-level Ended block says "the model provider failed" too (F409 follow-up, hamr 2026-11-26).** Its short line read `provider failed` / `provider failed — resume`; it now reads `the model provider failed` (the `— resume` tail unchanged), so a provider failure has one wording everywhere. `tests/panel-ended.test.js` pins it.

- **The check-only line asks only the part list whether a leg ran a worker (F406 follow-up, Addendum 2026-11-26k).** `checkOnlyLineFor` no longer scans the leg's records for worker-round / run-start / step-start: since F407 a leg with worker activity always owns a part, so "no part of its own" already means no worker. A replay of 97 archived runs shows 0 differences in any field, and 0 of 107 worker legs lack a part.

- **A cut-off part's card no longer glues a fixed "stopped —" word onto its reason (F408 follow-up).** The Run and Audit cards read "stopped — time cap" for a part the server calls capped; they now show only the reason ("capped · … · time cap"), the state word being the server's.

- **A part's and a try's sign now comes from the server's one status table (F408, runs mwue75ih and mwuxqx4f).** A capped part read the word "capped" under a failed ✗, a try you stopped inside a multi-try part read ✗, and a time-capped fix piece read "failed"; the page used to work the sign out from the outcome. The server now mints the sign and word of every part, try and Audit-grid column in one place and the page only shows them.

- **A part that spans legs is one row per leg (F407, runs mwue75ih and mwuxqx4f).** A scout the person stopped, or a fix try the provider killed, sat inside a LATER leg's row (the whole part was dated by its last attempt), so its own leg read empty under the Audit divider. The scout, plan and fix parts now split into one row per leg, each with exactly that leg's calls and cost; a row the leg's halt cut off carries the leg's plain stop words ("you stopped it", "provider failed", ...). A split fix row numbers its attempts 1..n in time order. The "resumed after" mark sits on the last part of each leg. Replay-proven on 97 archived runs: 4 parts split (mwue75ih, mwuxqx4f, mwezqp5w, muux1x96), sums exact, no run-level word changes.

- **A leg that only re-ran the final check shows one line under its divider (F406).** A resumed leg with no step of its own and no worker (only the final check ran) had nothing under the Audit tab's "stopped: ... · resumed ..." line. It now shows `final check only: every check already passed, nothing left to do` with the passed sign when the leg ended green, or `final check only: ` and the run's usual plain stop words with that ending's sign and word. Shown in both Audit views; no new row on any other run.

- **A stopped step's result sign now matches its word (F405 follow-up, run mwue75ih).** The Audit and Run tabs showed the failed ✗ after a step that read "stopped"; the page now takes the sign from the part's own status table entry. A capped step still shows ✗ beside its "capped" word (open, unchanged).
- **A step you stopped now reads "stopped", not "failed" (F405, run mwue75ih).** A step that ended `escalated` on its own `stopped` escalation wore the failed word on the step map, the cards and the Audit tab; `src/replay.js` now gives it `stopReason` "you stopped it" and `partStatusFor` reads it as stopped. Its re-run in the next leg now reads "continued" (a stop is not a failed try), not a retry. Replay-proven on 97 archived runs: 6 steps change, no run-level word changes.
- **The Destination check now reads a glob scout path as its folder (F404, run mwt89eey).** The check that asks "Destination docs/ holds none of the code or tests" dropped every scout path holding `*` or `?`. When the scout answered `src/**/*.js` and `tests/**/*.test.js` instead of `src/` and `tests/`, nothing was asked and the job kept a Destination that could not touch `src/`. `scoutCodePaths` now cuts such a path to its literal leading folder (`src`, `tests`) and runs the same tree test; a path with no leading folder (`*.js`) is still dropped. The cut is one helper, `globFolder` in `src/validate.js`, shared with the Destination-exists check (`destinationMissingInRepo`, unchanged in behaviour); it reads `*`, `?`, `[` and `{` as glob marks, so the scout path check now also cuts at `[` and `{`. Old drafts are not repaired.
- **A repo job's files-changed guard now equals its Destination (F389, run mwt89eey).** The drafting AI used to fill the guard's `allowPrefixes` and could write `["src/"]` while the signed Destination was `src/` and `tests/`, silently narrowing the fence. Code now sets that slot from the Destination, the way rubric jobs already did, through one function; the model fills nothing. New drafts sign the guard from the Destination (a new draft's hash can differ from before); old signed specs are not repaired and still verify as signed.
- **`replay.js` no longer imports `runread.js` (F399).** The replay CLOSE line reads the final close from `legs.js` `finalCloseOf`, so the replay<->runread import cycle is gone; the older import cycles are planned separately.
- **The Result tab said "none" for the lines of a green run.** It read a step check, not the run's final close (runs mv5e1ktb and four more).
- **The Result tab said "none" for a failed line where the Audit said "failed".** Both say "failed" now (run mv73swnx and eight more).
- **A resumed run showed an earlier leg's checks in a later leg.** Checks are the current leg's (runs muuvmmul, mwtf8p8s, mwsfq0pi).
- **Reuse named a stale failing stage.** The stage is the one that rendered the final close; a passing final close names none (runs muutlcko, mvtatlxw and four more).
- **Reuse said "close never reached" for a resumed run that was already green** (runs mwue75ih, mwvwcxvy).

### Development only

- F399 parity pins: every checklist item of Addendum 2026-11-25d has its own test of the fact a view shows, read against the records (`tests/f399-parity-*.test.js`: Run tab, Result rubric, Result generic, Audit, Replay, Reuse, Shape grid, Review, Sheet, Tickets, Destination, CLI readout; scaffolding in `tests/f399-raw.mjs`). Where no real run has the case the test says so (planted records or files on a real spine, a hand-built spine, or the real engine over an authored sheet); pure look items stay `→ hamr walk`.
- `tests/import-cycle-replay.test.js` walks the static imports under `src/` and fails if any cycle passes through both `replay.js` and `runread.js` (it does not assert there are no cycles at all).
- Import-cycle cleanup (F403): `isOutputCutOff` moved to `transport.js`, `lineRules` to a new leaf `jobline.js`, `DIFF_DIR` to `repocite.js`; `cli.js` and `bundle.js` no longer import `index.js` (the bundle's `close-import-unexported` rule reads the new leaf `exportnames.js`, held equal to the root exports by `tests/exportnames.test.js`); the Audit reads `notReached` and `placeRules` from `checksOf` (guarded in `tests/runread-guard.test.js`). The static-import walk of `src/` goes from 12 cycles to 2. No look or behaviour changed: 97 archived runs read byte-identical before and after, and the package's 167 root exports are the same.
- Import-cycle cleanup (F403), continued: `askStructured`, `makeCostBook`, `renderRejectBlock` and the structure-retry text moved from `authorflow.js` to a new leaf `ask.js`, so `checklist.js` no longer imports the authoring flow back. The static-import walk of `src/` goes from 2 cycles to 1 (`kinds -> sheetrun -> source`, held for a ruling); the zero-cycle test is not added yet. 97 archived runs read byte-identical and the 167 root exports are the same.
- Import-cycle cleanup (F403), finished: the run-a-command family (`sh`, `git`, the process boxes, the check limits, `STOP_FAULTS`, `MAX_BUFFER`) moved from `kinds.js` to a new leaf `shell.js`, so `source.js` no longer reaches `kinds.js` back. The static-import walk of `src/` goes from 1 cycle to 0, and `tests/import-cycles.test.js` now fails on any new one. 97 archived runs read byte-identical and the 167 root exports are the same. Development only.
- A test pins the list-line count words on the card, the Audit and the worker text: `exactly N items`, `at least N items`, `at most N items`, and `item` for 1 (fwdloop am15a). No wording changed.

## [0.63.0] - 2026-11-25

### Added

- **An AI-drafted check has one 30-minute limit, set by code (hamr 2026-11-24, F393).** The drafter is no longer offered `timeoutMs` (not in the declaration schema, not in the catalogue it reads), and a `timeoutMs` on an old signed spec is ignored, so a check can no longer be given 15 minutes by the AI. Old specs still load and run, now under the one limit; their saved check results under the old key just run once more.

- **A check that did not finish is resumable, at every place a check runs (hamr 2026-11-24, F393).** When a check hits its time limit, whether at the start of a leg (precheck or preflight), inside a step, in the fix loop or in the final close, the leg now ends `check-timeout` instead of `close-red`, `check-red` or a bare `close-timeout` code: nothing was judged, the Run tab says "Your tests did not finish inside 30 minutes, so nothing was judged. Resume runs them again." (the limit is the one that bound the check) and Resume is offered like after a provider failure. One function (`closeFaultEnding`, `src/ralph.js`) owns that ending and a guard test fails if any other file maps a timeout to an outcome. A check that breaks, is killed or crashes stays `close-red`.

- **A page phrase fact with several words signs all of them, and a quote passes on any one (the airline case; copied from fwdloop v0.37.0, M19 am5).** A phrase fact the look read with several words ("United", "JetBlue", "Delta") used to sign only the first, so a result whose quote said "JetBlue" went red. It now signs one fact with `anyOf` (two or more different words) and bareguard's any-of presence decide on word edges (`"United"` is not in `"Reunited"`); a one-word fact and a place fact are signed and checked exactly as before. The step is told `the quote you copy must say one of: ...`, the card row reads `with one of the words ...`, and a quote with none of them reds as `the quote says none of ...`. A word that does not start and end with a letter or digit is refused at draft time. Wording differs from fwd where bareloop's row format differs (`fact · name — phrase, with one of the words ...`).

- **A list line counts its items (copied from fwdloop v0.37.0, M19 am11 P1 and P2).** On a line with item fields, a `~` rule that counts list items ("exactly 4 list items", "at least 3", "at most 10") is the list's own item count (`minItems` / `maxItems`), on its own `[you]` row, not a count pick over the answer's text. If code also made a count from "per" or "each", that count is Not checked with the reason `your rule on this line sets the item count`. The worker is told `exactly N items`, `at least N items` or `at most N items` (the older tail `, one for every one you find` on an at-least count is gone, as in fwd). A count red in the run lands on the row of the rule that set the count (one count rule: that row; two: the rule whose bound the red names, `ruleCounts`; none known: told on its own, never a guessed row). A text line, a sheet line and a repo line are unchanged. Not wired: the run-side caller (`src/kinds.js`) has no job text, so it passes no `ruleCounts`; two count rules on one line show their red on the line's own item (unclaimed) there. P3 (preflight letting a green `itemShape` line through) does not apply: bareloop has no such start refusal.

- **The drafting list in chat shows how long each step took (hamr 2026-11-24, A1-A3, A5).** A finished step reads "took M:SS", the running one "M:SS so far", the signs are ✓ done, ▶ running, ✗ failed (the animated dots are gone), and under the list a line says "Drafting so far: M:SS". The times are read from the drafting log's step-start / step-end lines at the moment the page asks (`withDraftTimes`, `src/draftspend.js`, the one owner of the math), move in 30 s steps (no ticking clock), and cost $0; a step the log never saw shows no time.

- **"usually about N min" is gone everywhere (hamr 2026-11-24, A4).** The still-running note (drafting, signing gates, the spine's `check-running` record) now says only "Tests are still running (7 min so far)." The three maps of each command's measured time (`cmdTimes`) and the `knownMs` plumbing existed only for that wording and are deleted; nothing new keeps a time.

- **The plan card says how long drafting took and what it cost (hamr 2026-11-24, B).** One line under the signed-ready plan: "Drafted in M:SS · $X", the drafting's first step start to its last step end and the drafting log's own spend (`draftedLine`, `src/draftspend.js`; "at least $X" when a call was unpriced). A Reuse has no drafting and shows no line.

- **The Audit's drafting table shows the total draft time only (hamr 2026-11-24, C).** A step's own time is no longer in the table (the chat list shows it while drafting); the total row keeps the whole draft time.

- **The Run tab has a NOW row while a run is live (hamr 2026-11-24, D1, D2, D4, D5).** The ENDED / NEXT / SCHEDULE block gets a first row, NOW: "Running your tests · M:SS", "AI working · M:SS" (this also covers the scout, from its start until the planner starts) or "Drafting · M:SS", in 30 s steps, read from the run's own spine (`nowOf`, `src/panel/server.js`; the time math is `src/draftspend.js`). It replaces the grey "Tests are still running (N min so far)" line under the step map, which is gone (`detail.checkRunning` too); the "Checks not run again" line is untouched. When the run ends NOW goes and ENDED / NEXT / SCHEDULE keep their words. One new report-only spine record, `check-start`, is written when a declared check pass begins: no existing record names when a check started (the `check-running` tick only comes after 5 minutes, the end records only at the end).

### Changed

- **A Resume reads the plan from the last leg that had one (hamr 2026-11-24, F393).** A leg that ended before it re-accepted its plan (a check that did not finish, a provider failure at the start) used to leave the next Resume with no plan, so it drafted again and re-paid. `readResume` now takes the recorded plan and work branch from the last leg that accepted one, so Resume re-enters the recorded step with no redraft. A leg that accepted its own plan still wins.

- **One rule for reading the Destination out of a loaded `source.json` (hamr 2026-11-24, fix ledger).** The review door's landing and the green-worktree report copy-out in `src/userrun.js` each tested the Destination by hand (and took an empty string as a Destination); both now use the same `manifestDestination` as `readManifestDestination`: a non-empty string, else no Destination.

- **`card.json` keeps no Destination copy (hamr 2026-11-24, one Destination record).** The card file a draft session saves no longer carries a `destination` key; the Destination lives only in `source.json`, which Reuse already read. An older `card.json` that still has the key is ignored.

- **One run state file (hamr 2026-11-24, ITEM33 addendum Part A; F382, F383, F394, F395, F396).** The carry store's file moves from `<workdir>/.smoke/carry/state.json` to `runStateFile(dir)` = `<dir>/run-state.json` (`src/carrystore.js`): beside `source.json` (the panel's `source-seed`, a prepared copy's `source-*`), else beside the spine, so drafting and the run reach the same file, a green run's removal of the work copy does not take it, and the worker cannot read it (outside its read scope, and in its `fs.deny`). Writes are a temp file then a rename. It holds every COMPLETED check command result under (command, fingerprint of the files it saw), not the latest per command; the seed (original code) is just another fingerprint, so a first leg on an unchanged tree IS the seed reading and a later leg on an edited tree runs the suite once, for the current tree (F395). The signing gates read and keep results in it too, so a result signing read on the same files stands in for the run-start pass. Deleted: `startSaved`, `seedBaseMap`, the draft session's `seedShare` / `sharedRun`, the `seed:` key prefix, `cmdKeep` / `cmdSaved` / `seedBase`. The one safety rule is unchanged (a pass never comes from a saved result; the tests-executed floor still compares against the original code). Old runs are not repaired: a resume of a run whose state is in the old place runs its checks fresh. The store keeps each command's first result and its newest three.
- **`treeIdentity` fingerprints what is behind an untracked symlink, not the link.** A dangling link counts nothing; a link whose target is ignored in the git folder it points into counts nothing; otherwise the target counts as if it were at the link's path (a directory by its sorted files). The seed worktree's `node_modules` / `.venv` links no longer make the seed look different from the unchanged work folder. Ids of trees without such links do not change.
- **The Run tab's "Checks not run again" line moves into the NOW row, above the NOW text, and reads only the current leg (F394).** `detail.checkReused` (whole spine, a grey line under the step map) and `#map-reused` are gone; `detail.nowReused` is the current leg's record (src/legs.js owns the boundary), set only while NOW shows.
- **The Destination is no longer copied back onto the card.** Its one record is `source.json`; the served state, `card.json`, the draft readout and the schedule's sign read it through `recordedDestination`.

### Fixed

- **One owner for "the final close of this run's current leg" (hamr 2026-11-25, run mwvwcxvy).** The Result tab, Audit tab and replay each scanned the whole run for it, so a resumed already-green run showed no close (or the earlier leg's red one) in the replay CLOSE line; all three now ask `finalCloseOf` in `src/legs.js`, and a guard test fails if a line in any other `src` file both scans records (`findLast`, `.some`, `.filter`, `.find`, `last(`) and names a close record type (`close-verdict`, `outer-close`, `close-precheck`), unless that file is on the test's short allow-list of four sites that scan on purpose (history or trend readers, each with its reason). It is a line-level check, not proof that no other reader exists.

- **The Audit tab's checks on a resumed already-green run are the resumed leg's own (hamr 2026-11-25, run mwvwcxvy).** Audit read only the staged close records, so it showed an earlier leg's close for a run whose last leg ended already-green. It now reads the same final close the Result tab does (the resumed leg's own check), so both tabs show the same checks.

- **The Reuse estimate line counts an already-green run as green (hamr 2026-11-25, run mwvwcxvy).** "Same job — G green · N not green" put a resumed run whose check already passed under "not green". It now counts as green; its near-zero cost and time are left out of the "about $X and M min a run" averages, which stay the real runs' own figures.

- **A resumed already-green run now delivers and shows its result like a green one (run mwvwcxvy).** A plain-folder job that ended already-green copied nothing to Destination, and a resumed already-green review run's Result tab showed its checks as not passed; both now follow the green path. A guard test lists every place that tests for a green alone, each with its reason.

- **A run that ended `already-green` now delivers what a green delivers (run mwvwcxvy).** A review run that passed, was stopped and resumed showed "no saved result to show" on the Result tab and left no markdown report, because the already-green ending skipped the findings record and the report staging that only a plain green did. It now writes the findings record before the door and stages the report. "Is this outcome a green" now has one owner (`isReusableGreen`, `src/panel/status.js`) used by every site that asked it by hand, and a guard test fails if a file spells it again.

- **A resumed run teaches from how its last leg ended (hamr 2026-11-24, F397).** A run whose first leg ended on a provider failure but whose last leg ended on a real verdict used to be set aside as noise and taught nothing; the learnings now read the last leg's ending (through `currentLegView`), so it teaches, and a run whose last leg ended on a provider failure is still set aside.

- **The Run tab and the summary read the run's CURRENT leg, from one place (hamr 2026-11-24, F397, run mwuxqx4f).** While a resumed leg ran, the header said "ended" with the previous leg's time, the why showed the previous leg's "You stopped the run", and "Checks not run again" stayed after the tests ran again in the same leg. `currentLegView` in `src/legs.js` now owns the last end, last escalation, money halt and reused line of the latest leg; the panel, the replay summary, the Result tab and the Ended block ask it. A running leg also no longer reads "green" from a mid-run `run-end` (it showed on Reuse, the track record and the bundle lists). The reused line stays through the start pass and the AI's turns and goes at the first new test run. Not moved, for a ruling: the Runs list's "step N of M" on a leg that has no plan yet, and the learnings noise check over the whole spine.

- **The "Checks not run again" line on the Run tab's NOW row wears the NOW text's own size and color (hamr 2026-11-24).** It was smaller and dimmer, so the two read as two things; they are one block now.

- **A run that hit its money or time cap wears the stop sign [■], like a stopped run (hamr 2026-11-24).** The word stays "capped"; a check that did not finish and a provider failure keep [✗]. One table, `src/panel/status.js`.

- **A Stop says "the check that was running was killed" only when it really killed one (hamr 2026-11-24, run mwuxqx4f).** A Stop that lands while the AI is working, with no check running, now ends "stopped at the person's request" with no parenthesis, and the `stop-requested` record says no check was running.

- **A Run tab open in a second browser tab follows a Resume or Stop clicked in the first (hamr 2026-11-24).** The page re-reads the open run when the Runs list says its sign or word changed, instead of only while the run was live (it used to show "stopped" with a Resume button until a reload).

- **The drafting log says why drafting ran again after a try that was not refused (hamr 2026-11-24, run mwuxqx4f).** One `try-again` line, in code's words: the AI is shown what its checks read at the starting point and may keep or change its plan.

## [0.62.0] - 2026-11-23

### Docs

- README: the suite section is now a short map of the bare suite (Hands / Rails / Apps), a line naming the packages bareloop is built from, and a link to the full list on github.com/hamr0.

### Added

- **The Run tab says when the start pass took a saved check result.** The `check-reused` spine record (a resumed leg's precheck/preflight used a saved result for the same files) now shows as one grey line under the step map, beside the `check-running` line: `Checks not run again: same files as the last check at 14:05.` The words are the record's own (code-written in `tellReuse`); the run payload carries the newest one as `checkReused` (`checkReusedOf`, `src/panel/server.js`) and the page paints it (`paintCheckReused`, `src/panel/index.html`). Nothing grades from it. Phone width has not been checked.

- **"Did you mean branch: X?" (live run mwsfq0pi).** The job "Fix any failing test on the branch chore/barebrowse-031" named a branch in prose, so no token was read and the run started on whatever was checked out. Code still never parses prose, but when a job has no typed `branch:` or `range:` and one of its words equals a real local branch of the repo (compared by git, exact match, no word list), drafting asks ONE yes/no question in code's words ("Did you mean branch: X?"); Yes appends the typed `branch: X` to that job line, so the one token reader (`src/rangereview.js`) reads it like a typed one, and No leaves the line. A word `A..B` whose two ends both resolve in the repo asks "Did you mean range: A..B?" on a REVIEW job only (a change job's `range:` stays refused, so it gets no range question). `$0`, no model, in `src/refguess.js`; the panel session asks it (source `ref-point`, Yes/No buttons) right after the review-or-change pick. The CLI author door does not ask it yet. A change job's `branch:` already started the worktree at that branch's tip (proved by `tests/range-run.test.js`).

- **A Change code job needs at least one `~` rule (live run mwsfq0pi).** A change job with no `~` line signed with nothing the person had said must stay true, and the one check that ran gave the worker only a count. After the review-or-change pick (`chooseRoad`, `src/reviewpick.js`, the one function both doors call) a job the drafter reads as a CHANGE and that has no `~` rule on any line stops with ONE code-written ask: "Add at least one rule (~) for this job - for example what must stay true, or what must not change." Code counts the `~` lines; no model judges their quality. A review job, a rubric job and a pick that never answered (the open D flow) are unchanged. The pick call itself is the only spend before the stop.
- **EVERY new job needs at least one `~` rule (hamr 2026-11-23, supersedes the Change-only rule above).** Change, Review and rubric (page, sheet, file, tickets) drafts alike: code counts the `~` lines at the start of both doors (`needsRuleRefusal`, `src/reviewpick.js`, one owner), $0, before the copy, the page fetch and any model call (the review pick included); no model judges them. A job with none stops with ONE ask: "Add at least one rule (~) for this job - for example what the result must include, or what must stay true." `chooseRoad` no longer counts. A Reuse of a signed job, schedules, scheduled fires and bundle runs are not asked. The "a run needs at least one check" rule is unchanged.
- **A Change code job's Destination is checked after the scout, by code.** The drafting AI no longer guesses "can this be done inside Destination?" (that per-line ask and its `lines` reply are removed; the pointing prompt is byte-identical to before). After the scout, when no job line names a file in the repo and Destination holds none of the code or tests the scout found (`sourcePaths`/`testPaths`, only paths really in the committed tree; code decides with `destinationCovers`), the panel asks ONE closed question in code's words: approve the scout's folders (the list drops any path another listed folder already covers, e.g. `tests/fixtures/` when `tests/` is listed, and keeps a file no folder covers; Destination becomes it and it signs) or type a folder, which code re-checks the same way (a typed subfolder that holds some of the code or tests is accepted, so a person can narrow the fence); two wrong answers stop the draft in plain words. No scout paths, or a scout that did not come back: nothing is asked and drafting goes on. A named file outside Destination keeps its file question, and a named file at the top of the repo (e.g. `README.md`) is now a point whose Destination is the file itself (a file Destination signs).
- **Result tab A: what the job was, how it ran, and (for a review) its findings.** The Result tab now reads as stacked boxes: RESULT, THE JOB (a `Job type:` line first, the numbered lines with their `~` rules, and for a range or branch review `covers A..B · N files changed`), HOW IT RAN (the Run tab's step chips and `N steps · N tries`), then FINDINGS (a review) or WHAT CHANGED (a change: one fold row per file with its `+a −r` and that file's diff, the branch beside the header), then the checks, Not checked, Your call and Saved as before. A green review used to say "no saved result to show" because it delivers only its report (hamr's walk-branch run mwqnkvx5, 4 findings); its findings now come from one new report-only spine record, `review-findings` (`src/reviewfindings.js`: line, items `{file, quote, why}`, `total`, `cut`, and `files` = the lines of code's own `files.txt`), written once per passed review line after the close's verdict, capped like `attempt-diff` and masked with the one secret inventory. Nothing grades from it; a red line writes none; an older run (no record) keeps today's tab. No verdict, cap, fence or close changes.
- **Result tab FINDINGS rows are short.** A closed finding reads `basename:line` and the first 8 words of its why, cut on a word boundary in code with `…` only when words were cut (before: the full path and the whole why clipped by the screen width); the opened row shows the full path, the full why and the quote. The line is found by code when the review passes, with the cite's own matcher (`quoteLineOf`, `src/repocite.js`, over bareguard's `quoteIn`) in the file the item names, and rides the `review-findings` record as an optional `at` on each item; a run recorded before this, or a quote in a per-file diff, shows the name alone (never a guessed number).
- **Job type everywhere.** One code-owned line, `Job type: Review code` or `Job type: Change code` (`jobTypeLine` in `src/sourcedefaults.js`, the source table), is printed by the draft card, the draft readout (second line), the Job tab, the Result tab and the Audit header; a rubric job on files shows none. It replaces the readout's old first-line suffix (`review (reads the code, changes none)` / `change (changes the code)`).
- **A line under "checking signing gates" while the repo's own check runs.** The gates step runs a code close's command once on the seed before any AI work (minutes on a big repo, with no hint why). While it runs, the step shows one plain code-written `>` line: "Running your repo's own check once before signing (on a big repo this can take minutes)." A text/rubric close keeps the old line. The CLI door prints no step progress, so it is unchanged.
- **One 30 minute limit for an AI-drafted check.** A panel job's checks (the ones the AI drafted) run under one code-owned limit, `CHECK_LIMIT_MS` (`src/kinds.js`, 30 minutes per command), at drafting, at the signing gates and in the run (the precheck, the preflight and the final check). Before, drafting and the gates cut a repo's own test suite at 5 minutes and a run cut it at 2 (the timing pass cannot time an AI-drafted check, so it read 0 and used the 120 s floor). The AI's own `timeoutMs` may still only tighten it. The limit is not in the draft or the signature and is never compared to the job's Time cap, so `wall-under-close-timeout` does not fire for it; a hand-written command close keeps its 120 s floor x K autoset unchanged (`resolveCloseTimeoutMs` reports the new source `check-limit`).
- **A still-running note.** A check running past 5 minutes says so once a minute: `Tests are still running (7 min so far).`, and `, usually about 12 min` once that same command has a measured time earlier in the draft or run (`checkRunningNote`, `src/kinds.js`). It is the drafting step's line, the signing gates step's line, and a report-only `check-running` spine record in a run (`{elapsedMs, knownMs, text}`; nothing reads it back). The Run tab shows it as one small grey line under the step map (`checkRunning` in the run detail, the record's own text), only while the run is live and no later record has been written: the tests finishing, the step ending or the run ending removes it.
- **A check is killed whole.** A check's command runs in its own process group (a "box") and one kill stops the command and everything it started (SIGTERM, then SIGKILL; SIGKILL again once the leader is gone, for a child that ignores SIGTERM). It happens at the limit, on Abandon (a draft's running test is killed with it), and on a run's Stop (the stop request is polled while a check runs; a Stop inside the precheck or the preflight ends the run `stopped`, a Stop inside the final close (or a fix-loop close) kills the check too and ends the run `stopped`, the same terminal a round-boundary Stop gives: `stop-requested {phase: 'close'}`, an `escalation` of category `stopped`, job-end outcome `stopped` (a checkpoint, resumable at the close); only a kill CAUSED by the Stop routes there, a timeout kill keeps `close-red`). Because a separate group no longer dies with its owner, live boxes are also killed when the process exits or gets SIGINT, SIGTERM or SIGHUP. Only the two spawning check kinds (`command-exit`, `count-not-worse`) are boxed; `git` and every other `sh()` caller are unchanged.
- **A check that hit the limit is told in plain words.** `Your tests did not finish inside 30 minutes, so bareloop could not see where they start. Nothing ran and no run money was spent.` (`checkTimedOutText`; it names the limit that really bound the check, an AI-tightened one included, read from a typed `limitMs` and never from prose). The drafting stop and the signing gates both use it, and the real stop text is kept in the `try-refused` draft-log row (`stops`, masked). A STARTING check that timed out stops the draft at once (stop `check-timed-out`): no revise call is paid and no declaration is kept.
- **Each check command runs once per check pass.** Every stage reading the same command (same args, env, directory and limit) shares one run, in a seed read and in a close run (`ctx.cmdMemo`, one per pass). Before, a repo's `npm test` ran two or three times per draft try, once per check that read it. Nothing is shared across passes, so a changed tree is always read again.
- **After a kill the box is checked.** The process table is read after the SIGKILL (`boxMembers`); a process still there is typed on the stop (`survivors`) and said only then: `Some test processes did not stop: pid 4812, 4815. To stop them: kill 4812 4815`.
- **Review by git range or branch (Part 2).** A job step line may carry the exact typed token `range: A..B` or `branch: NAME` (local branches; `branch:` on a review is diffed against `main`: merge-base..tip). `src/rangereview.js` owns the token, its refusals (more than one token; a `range:` on a change job, refused by the panel and the CLI door alike; a missing end, branch or `main`, each in plain words ending "Nothing spent."), the ends check and the per-file diffs. At run start, before any token, code checks both ends, puts the worktree at the range end (or the branch tip) and writes `output/review-diff/` (`files.txt` plus one `<path>.diff` per changed file, byte-equal to `git diff`); they are never committed and never a worker edit. A change job's `branch:` starts the work branch at that tip. A resume or rerun stands on the end sha and range ends recorded on `source.json` and rewrites the diffs. The planner of a review with a token is told what it covers and to write its answer early (words frozen from live round W, 4 of 4 green); every other planner prompt is byte-identical (golden). The cite accepts `output/review-diff/<path>.diff` of a listed file, so a removed line is quotable. Test-proven on real git; one live round on the built code is still to run.
- The range/branch refusals git alone can decide (more than one token, a range end or a branch that is not there) now happen at the START of drafting, at $0, before the worktree, `npm ci` and any model call, in the panel and the CLI door alike, through one helper (`draftRefusal`); a job naming a branch that is not there used to draft a full card and settle a red `refused before start` run. A `range:` on a change job and a review `branch:` with no `main` need the review pick and are refused right after it. The run-start checks stay as the safety net. The panel tip under The job now reads `range: v1.2..v1.3 or commit..commit   or   branch: my-feature`.
- The PR-head checkout's last step is one `checkoutAt(sha)` shared with the git range and branch review; `diff` joined the read-only git allow-list (nothing else in it changed).

### Changed

- **A resumed leg does not run a check again on the same files (live run mwsfq0pi).** Every COMPLETED check command of any close pass (any exit code; a timed-out, killed, crashed or stopped one is never kept; output over 8 MB is not kept) is saved in the run's carry memo file `.smoke/carry/state.json` (`keepCheck`, latest per command key; an old file loads as none) with one tree identity taken before the command ran (`treeIdentity`, `src/kinds.js`: HEAD's tree + the tracked diff + untracked non-ignored file contents, arbiter books left out; mtimes and gitignored paths do not count) and the output masked by the run's one scrub. On a RESUMED leg the start pass (precheck + preflight, one shared memo) takes a saved result whose tree identity equals the current one instead of spawning the command again; a different identity runs fresh. One safety rule: a precheck that comes back satisfied after using a saved result drops those results and is judged again fresh, so a pass never comes from a saved result. Step exits, the fix-loop judge, `runCheck` and the final close never take one. The byte-signature check of close scripts still runs first. The leg says so in one code-written spine record, `check-reused {commands, savedAt, text}` ("Checks not run again: same files as the last check at HH:MM."). Not covered: gitignored files and the node version are not part of the identity (worst case a wasted try).
- **The seed-baseline reading is taken once per run, and across legs (live run mwsfq0pi leg 3).** A count stage with baseline `seed` on a changed tree measures its command in a detached worktree of the seed; each pass made a new worktree (a new directory), so the 10-minute suite ran again in the precheck, the preflight, every step exit and the final close (`tests-kept-executed`, 10.4 min). The seed tree is fixed for the run, so that reading (completed results only, by command + args + env + limit + the seed's TREE id, never the directory) is now kept in the run's carry memo file and used by every pass and every resumed leg (`seedBase`, `runCmd`'s `seed` flag, `src/kinds.js`). The reading of the CURRENT tree stays fresh in every pass, a timed-out/killed/crashed run is never kept, and nothing changes about stage order, first-red-wins or the limits.
- barebrowse is now ^0.31.0 (0.30.1 Firefox goto() status fix: no status 0 on big streamed pages, the final page after a redirect).
- A shape answer that is not a list now says what it is in plain words (`it is plain text`, `a number`, `true or false`, `an object`, `empty`), not bareguard's `type:string` (matches fwdloop).

### Fixed

- **Sign & run / Draft the plan can no longer be clicked twice into "no plan is waiting for a decision right now".** Click 1 now makes the button unclickable until the server answers (it was live during the request, and a failed click also flipped the page to the signing step). On the final card the first click has nothing left to confirm and is accepted; a click that still races ahead of the plan gets plain words from code ("The plan is almost ready — wait a moment, then press Sign & run again.").

- **The Destination box no longer reverts to a refused draft's Destination.** The page re-filled Destination from the session card on every poll, even after the session ended (e.g. refused for having no `~` rule), so a new typed Destination was overwritten. It now follows the session only while the session is live (as the Job box already did); a refused or ended session leaves the boxes to the person.

- **A Stop pressed while a step's exit check is running now ends the run as stopped (resumable, same step), instead of being misread as an OOM or external kill (`close-killed`).** A check killed with no stop request is still `close-killed`. (Another builder's commit 90a93f9b.)

- **After Yes to "Did you mean branch: X?" the Job box shows the line with the token.** The session appended `branch: X` (or `range: ...`) to its job line but left `state.card.jobText` as typed, so the page's Job box and the plan card disagreed. Yes now rebuilds `state.card.jobText` from the session's lines (`jobBoxText`, as a `~` answer does); the page already follows that field. No answer = No changes nothing.

- **A red declared count stage quotes the command's own failing-test lines (live run mwsfq0pi).** The worker's only feedback from a `failing-tests-count` stage was "term 0 /^# fail (\d+)$/ ... # fail 1" - no test name, no error - so it guessed and edited the wrong file. A red count stage now appends, after its existing lines, "failing tests in the output:" and the command's own lines: for `js` each `not ok N - title` and its YAML block up to `...` (12 lines a failure at most), for `python` the `FAILED ...` and `E   ...` lines; any other language adds nothing. One genre-owned table (`failureLinesOf`, `src/authoring.js`), keyed by `closeDecl.lang`; not a signed field, no hash change, and no verdict, value or baseline moves. The existing gap cap bounds it.
- **The run-start precheck and preflight share one check pass (live run mwsfq0pi).** A resumed run (a tree already changed from its seed) ran the whole `npm test` in the precheck and again in the preflight loop before any step: 11 minutes each, the whole wall the leg had left. The precheck and the preflight loop now share ONE caller-owned `cmdMemo` (they read the same unchanged tree back to back in one process), so a command the precheck ran is not run again by the preflight. This reverses the "the precheck takes a fresh pass" line of the preflight fix above (hamr's ruling 2026-11-23). The precheck is the memo's first user, so it is itself fresh and an already-green verdict is unchanged; step exits, the fix-loop judge, the final close, the drafting seed read and the signing gates each still take a fresh pass. No change to stage order, first-red-wins, baselines, the byte-signature check or the limits.
- **The drafting seed read shares the signing gates' command results too (live run mwsblixt).** The first fix shared completed seed-read results between signing-gate tries only; the drafting-time seed read ran the same suite on the same seed tree first. The draft session now hands the same in-memory `seedShare` map to the drafting seed reads (`authorOpts.closeCtx`), so a drafting read followed by a signing try on an unchanged seed runs the command once. Same rules: key = command + seed tree id, used only while the directory is verifiably at the seed, completed results only, run-start precheck and preflight untouched.
- **The signing gates of one draft session run the repo's own check once on an unchanged seed (live run mwsblixt).** "Checking signing gates" ran four times in one drafting session, and each try's seed read ran the whole `npm test` again on the same seed tree (about 38 minutes in all). A draft session now keeps the COMPLETED command results of its signing gates in memory (`seedShare`, one small owner `sharedRun` in `src/kinds.js`), keyed by the command (args, env, directory, limit) plus the seed's tree id, and a later try reads one only while the directory is verifiably at that seed. A timed-out, killed or crashed command is never kept, so the next try runs it fresh; a different tree is a fresh run. The run-start precheck and preflight never see the map, and stage order, verdicts and baselines are unchanged. Nothing is written to disk.
- **The run-start preflight reads each command once, not once per check (live run mwsblixt).** The preflight loop ran one close pass per offered stage, and each pass started its own once-per-pass memo, so `suite-green`, `no-failing-tests` and `tests-kept` (all `npm test`) each ran the whole suite before any step (10.5 + 23.5 min + a third run). The whole preflight loop is now ONE check pass (the tree is unchanged through it): `runDeclaredStages`, `seedRead` and `runDeclaredClose` take an optional caller-owned `cmdMemo` and make a fresh one only when none is passed, and `runPlan` creates one before the loop and discards it after. Each stage still gets its own verdict and `check-preflight` record; the precheck, step exits, final close, drafting seed read and signing gates each still take a fresh pass. No change to stage order, first-red-wins, baselines, the byte-signature check or the limits.
- **One Destination, one record (live run mwrv6ftm, run-3).** A Destination answer (the dest-point and dest-fence questions, Yes or typed) changed the card and the signed fence but not `source.json`, so the Job tab (and any reader of the manifest) kept showing the old folder. Destination now lives only in `source.json`'s `destination`: the answer rewrites it first (atomic, `setManifestDestination`), `card.destination` is set only from a read of it, the repo job's signed `writeScope` is built from it, and the Job tab, Reuse prefill, schedule words and review report landing read it; no screen shows the signed fence as Destination (a review job's Reuse box now shows its report folder, not `output/`). Old runs are not repaired: run-3 still shows the record it was made with. A bundle import (no `source.json`) still shows its signed fence.
- **Packages with a native part are now built after bareloop's own install (live run mwrv6ftm).** `npm ci --ignore-scripts` skips every package build step, so a repo using `better-sqlite3` had no `.node` file and its own tests failed on "Could not locate the bindings file" (467 failures in one worktree, 466 of them none the worker could fix; the same code with built packages fails 2). After a good `npm ci --ignore-scripts`, bareloop now runs `npm rebuild` in the same tree, with the same credential-stripped environment and the same 10-minute deadline, in the one install function (`runNpmCi`, `src/npminstall.js`) every door uses. A failed or timed-out rebuild goes to the same manual "Check again" install ask, saying in plain words that the build step of the packages failed, with npm's last error line (secret-masked). `npm rebuild` runs the install and postinstall scripts of the dependencies (and of the repo's own root package) in that tree, so these scripts run at draft time. Which repos are installed, the environment strip and the fallback rules are unchanged.
- **A review's Accept no longer refuses because of its own report (live run mwqnj87c).** The report used to be written at Destination after the close judged the tree, so Accept's mechanical re-run saw a file outside `output/` and refused (`door-accept-red`). One rule now: bareloop never writes into the judged tree after the close. At green, with the review door open, the .md report is staged at `output/<job>.md` (inside the fence the close judged; new report-only spine record `report-staged {path, declared, bytes, sha256}`; the Result tab reads and downloads it from there, `deliveredOf` in `src/panel/server.js`). Only an honoured Accept (after the re-run passes) lands it at Destination as `name-YYYY-MM-DD.md` (`-2`, `-3`, never over a file; `landStagedReport`, `src/source.js`), commits it on the work branch and records `destination-written` (now with `staged: <path>`, which replaces the staged entry). A refused Accept, a Pause or no Accept leaves Destination untouched and commits nothing for the report; a run with no door open still lands it at green as before. `destination-written` keeps its meaning (landed at Destination). Folder and Change code jobs are unchanged; old runs are not repaired.
- **The Accept refusal names the real reason.** A refused Accept for files changed outside the fence reads `Accept did not go through: a file changed outside output/: docs/x.md. Nothing was recorded.` (from the stage's own gap lines, `engineRefusalWords`), not `the check "did it change any file?" said no`. A refusal whose gap carries no file keeps the question wording.

- The worker can no longer write or edit anything under `output/review-diff/` (the same write/edit deny belt as `.git` and `node_modules`; reads stay allowed). Before, the rubric worker's whole-`output/` fence let it overwrite a per-file diff and quote a fake line the cite would pass. Tighten-only, a runtime gate setting on every worker; no signed hash or row moves.
- The carry memo no longer lists the per-file diffs code wrote under `output/review-diff/` as the worker's edits (80 of them hid all 29 reads in live round C pair 3).

## [0.61.0] - 2026-11-19

### Added

- Draft card: a row you dropped (a `~` rule's own shape row, now under NOT CHECKED as "You dropped it.") has an Add back button; it undoes the drop ($0, no redraft) and the next Revise no longer carries it.

- Result tab, every shape line, any number of fields (the signed mock A2; the grid and `SHAPE_FOLD_MIN` are gone): one folded row per item (`N · name  ✓ k of n  ▸`) that opens to one line per field with its mark and value; a failed item starts open, tinted, its failing field showing the red reason in the code-owned words. Every cell now shows the item's own value, clipped and escaped (a free title, a list's entries joined, yes/no, a number as written) with the bound's words in brackets where the field has one (`Ada (2 words)`); there is no separate errors list (the reasons sit on the opened items' red lines).
- Shape jobs (itemShape), the build that does not need the new bareguard (branch `feat/shape-jobs`; `docs/product/ITEM33-BUILD.md` "Addendum 2026-11-18: shape jobs"). `src/shapemenu.js` names the field-kind menu once (`boolean` with `equals` included) and the name rules; `src/shapebuild.js` builds or refuses the shape of a job line from the AI's typed suggestion by the code rules R1-R5 (a bound only from that field's own `~` rule, an AI-added field with no word of the job is Suggested, `oneOf` keeps each grounded value, an item count only from the person's "per/each <input>", `equals` only on a rule's own field); `src/shapelook.js` is the shape look, a pre-call before the asks like the sheet look (`runLookWithShape`, the look door default; the row-edit turn proposes no shape), whose words are a prompt register, built in `src/authorjob.js` before `askRounds`. `CheckBlock.setShape` holds the rows: `[you]` per rule field, `[agent]` extra fields (job-derived on, no-word Suggested, Drop and Add, kept for a Revise in the record's `shapeDropped`), one `[default]` row, the line-class exclusion, the truth of the items Not checked; "rules or shape could both fit" is one counted reading-style ask. `src/shapewords.js` words an `itemShape` gap (`item 2: "summary" is too long (201 characters, at most 200)`); `src/shaperows.js` and the card, per-row results and report (`#### Item N` blocks) read a signed `shape` part. OFF until the bareguard that carries `itemShape` is pinned (`shapeAvailable()` is false on 0.36): no job changes. Signing and running it (bareguard `^0.37.0`'s `itemShape`): a rubric-step stage may carry one `shape` part, the worker is briefed with the file contract, plain field words and a code-built example item, `buildStepSpec` adds the `itemShape` check over `results`, and the kind menu and name rules (reserved words included) are bareguard's own; the shape look is on by default. `bareguard` is now `^0.37.0`.

- Shape jobs, hamr's rulings of 2026-11-18: a failed, unreadable or capped shape look does not stop the draft (it goes on with no shape, the spend booked, a draft-log line `the shape look did not complete: <reason>; going on without a shape`); a shape line's card reads `Shape checks · code checks each item's form, not whether it is true`, then `name · sentence` rows in the person's own form (`under 200 characters`), Suggested with Add, and `Not checked · whether each one is true — you judge it at Accept`.

- Shape jobs, rules first (hamr 2026-11-19, after the scope check round 1 FAIL): every `~` rule gets today's truth check first, and only a rule that would otherwise be Not checked takes the shape field proposed for it; a line can be facts+shape (one `results` list checked by `cited` and a closed `itemShape` that also lists `quote` and `values`); the "rules or shape" ask and `alsoFitsRules` are removed; every shape row shows `[shape]` and can be dropped, the person's own `~` rows too (that rule goes Not checked; Revise brings it back). Pinned on real archived answers (`tests/shape-combined.test.js`).

- Shape jobs, gains rulings (hamr 2026-11-19, after scope round 2): a shape field covers a person's `~` rule only when it carries at least one real bound grounded in that rule (`hasRealBound`, `src/shapebuild.js`); a bound-less field leaves the rule Not checked with `NO_BOUND_WHY` ("each item has a title" signs `required` + `minChars 1`). A rule `NEGATING_RE` marks ("no nonstop") never takes a shape field and is never offered to the shape look. Each field is also judged alone by bareguard, so a combination it refuses (a money currency written `EUR` where bareguard takes a sign) refuses that field in plain words instead of silently dropping the whole part at signing; the shape look prompt now lists the closed values of an option (`SHAPE_OPTION_VALUES`). The shape look runs only when a `~` rule is still Not checked after the truth checks, the person's answers and the open asks (`CheckBlock.shapeCandidates`), and its prompt names those rules; a job whose rules all have a check makes no shape call and stays byte-identical (`runLookWithShape` is gone, the default look is the page map alone, `shapeFn` is the seam).
- The check list has one look on the draft card and the Audit (hamr signed 2026-11-19, mock A): each job line is a block; its rows read `[you]`, `[agent]` or `[default]` first, then `truth`, `shape` or `file`, then the check; groups are CHECKED, NOT CHECKED (you judge these at Accept) and, on the card, SUGGESTED (add if you want it). The old "Shape checks", "other checks" and "Always checked" groups are gone (their rows are CHECKED `[default]` `file`); a long reason sits behind "why"; on the Audit the result word is at the right of the row and a failed row's reason sits indented under it; a Not checked row inside a one-line job's Line 1 block no longer starts with "line 1: ". The draft readout (the text above the signed-ready card, and the CLI's `SIGNING PREPARED`) wears the same look: under each `(line N)` it tells `CHECKED · n`, `NOT CHECKED · n · you judge these at Accept` and `SUGGESTED · add if you want it`, rows read from the card's own plan (`planFromSpec`, `kindOfCheck`), with tag, kind word, then the words; the old `always:`, WRITE FENCE and REFUSED / NOT CHECKED sections are gone (a one-line job joins those rows into its line block, a many-line job tells them in a trailing `EVERY LINE` block).
- Shape look, after scope round 3 (the tracker's "each item has a title" ended Not checked): the look's prompt now says a field is given only when the rule's own words give a limit code can check, and that "has a title" is required with `minChars 1`; the old "one field for each ~ rule" bullet is gone and a yes/no rule is boolean with `equals: true`.

### Fixed

- Result tab, shape item rows are normal weight, not bold.
- The .md report writes `### The answer` over a line's text only when code checked that line's own text (rule copied from fwdloop v0.36.0 `proseCheckedOf`, `src/whole-job.js`): a facts line whose text has only the default note (non-empty), a quote check or no check, or a Not checked `~` rule on the line (the `$` prose meaning row alone does not count, as fwd: a text line with a built words/lines/sections check still reads `### The answer`), now reads `### The AI's answer (not checked — you judge it at Accept)`. Read from the signed close in `src/resultmd.js` (`proseNotChecked`); fwd's sheet and `wordsPerSection` parts are not ours.
- A `~` rule the page look names BOTH in a fact's `from` and in a `cannot` entry (the same line and rule, exact; a `cannot` naming only a whole line contests nothing) is contested: no fact counts as checking it, so the rule stays a shape candidate and, if the shape also fails, Not checked (live run mwndngl5: a "Notes:" fact took "summary is under 200 characters" while the look said the page cannot show it). One owner: `applyPageRules` (src/pagerules.js). Test: `tests/shape-contested.test.js` on the session's real answers.

- The Audit's check list shows its Line blocks again: the run detail shipped the Audit checks without `lines` and `jobNotChecked`, so a passed run showed only the line-less guards under "Every line" (live run mwndngl5, fixture `tests/fixtures/audit-lines-mwndngl5`). A line's output-file check (`L<n>.$floor`) now has the kind `file`, not `truth`.

- Shape jobs: a `~` rule whose truth check code picked but REFUSED when it built the line (live run mwnbs3np: the look tied "each item has a title" and the status rule to page words, the job's 4-result count made code refuse them) is now a shape candidate like any rule left Not checked, so it takes its shape field instead of ending Not checked (`src/checkblock.js` `truthRefused`; the shape look still runs once per draft).

### Changed

- The single-file Source refusal now says which check type caused it: `This file is inside a git repo, and Deterministic is picked: that needs the repo folder as Source. If you meant Rubric, pick Rubric and Revise. Nothing spent.` (`nonRepoSourceMessage`, `src/source.js`; with Rubric picked the same file goes on to drafting, proven by a test).

## [0.60.0] - 2026-11-18

### Added

- S1, a CSV as an input: `src/csv.js` (RFC 4180 reader; BOM, quoted cells and real row numbers), `src/sheetfind.js` (the column finder: numbers in at least 90% of the rows, a tie offers nothing, a plural matches) and `src/sheetlook.js` (one AI call per CSV with a `~` rule, in place of the page map; code keeps only a real header). A `~` word that is no column asks once ("no column 'Price'; 'Amount' has numbers in 12 of 12 rows. Use it?") and an agreed column rewrites that `~` rule's own words in place. A column TIE asks too (hamr 2026-11-17): "I found 2 columns matching 'Price': Amount, Tax. Choose one.", a choose-one picker listing every tied column, Drop it and Send, no own-words box (a closed question; `column` is a new answer choice, refused unless it names a tied column); the pick rewrites the rule in place. Only a tie on a word of a line's own prose (no `~` rule to replace) stays Not checked. Copied from fwdloop v0.35.0 with its F196 fixes; a job with no CSV is unchanged. Test-proven with a fake provider; no live run yet.
- S2, the sheet check builder: `src/sheetchecks.js`, `src/sheetoffer.js` and `src/sheetbuild.js` (copied from fwdloop v0.35.0, every helper imported from bareguard). With a CSV input and a `~` rule, the row-edit turn also offers the optional `sheetChecks` (typed suggestions, each naming a real sheet line and picking its columns from the header); code builds or refuses each one (vocabulary, the line's sheets, schema, column, table test, the person's own numbers and dates, answer box, a table check that already fails) with the helper's name, names every check itself (`l<line>r<n>` rule row, `l<line>a<k>` agent row) and returns them on the draft as `sheetBuilt`. Nothing shows them yet (S3 grades them, S4 lists them); a job with no CSV is shown today's turn byte for byte. Test-proven with a fake provider; no live run yet.
- S3, the sheet stage and the judge (`src/sheetclaims.js`, `src/sheetrun.js`, `src/rubricstep.js`, `src/kinds.js`, `src/userrun.js`): a rubric-step stage may carry a new `sheet` part (the S2 checks as signed data; a spec with one signs to a new hash, an old spec grades byte-identically). The step file gains `claims` (bareguard's typed boxes, a claim name is never a box type); the worker brief carries only each box's worked example, never the check. Run start records the `tableSha` of the frozen CSV on its input in `source.json`, refuses an unreadable table at $0, and writes `input/<sheet>.rows.txt` (`row N: <line as in the CSV>`) for the worker to read row numbers from. The stage close grades with bareguard's real `checkStep` on the run's own table; a sheet changed after the start or never fingerprinted is a $0 stop naming the input; a red names row numbers and counts, never cell text; a step with no `claims` is red "answer the claim boxes". Code does the math for `sumIf` and `countIf`: the worker names rows (and is told, only for such a step, not to write totals or counts), bareguard's `rows` check grades them, and a green delivers ONE report whose `text` ends with code's own total and count of those rows (never the worker's number; the delivered copy only, `copyOut`'s `amend` hook, the graded file untouched). Test-proven; not yet seen live; drafting does not yet put a `sheet` part in a signed close (S4).
- S4, the sheet rows on the one list (`src/sheetrows.js`, `src/checkblock.js`, `src/authorflow.js`, `src/panel/authorsession.js`): the sheet checks code builds from the AI's `sheetChecks` now reach the signed close as the line's `sheet` part (the draft records the sheet's `tableSha` before its seed read) and the list as rows: the `~` rule is one `[you]` row, every other check an `[agent]` row (a table check always its own), a `[default]` row for the saved sheet; a sheet line has no `$cited` default, a row edit the AI sends about a sheet line's rule is refused (a rule has never two rows), and a rule only a table check named reads "A check was picked, but it cannot check this rule, so you judge it at Accept." The final plan card Drops and Adds an `[agent]` sheet row at $0 (no model call, the signing gates run again), a Revise keeps a Drop of the very same check (`sheetDropped` in the picks record), per-row results read a sheet check's gap onto its own row, and a signed row may have the kind `sheet`. A job with no sheet is byte-identical (golden test).
- S5, the sheet surfaces (`src/sheetrows.js`, `src/panel/server.js`, `src/panel/index.html`, `src/panel/jobplan.js`, `scripts/sheet-recheck.mjs`): the Result tab says what each passed sheet check found (`rows checked — 17 rows`, fwdloop's words; never a cell's text), the Job tab and plan card read a sheet rule in the person's own words, and `scripts/sheet-recheck.mjs <run folder>` (dev tool, not shipped) re-grades a run's signed sheet checks on its saved frozen sheet.

- One markdown report per green run (fwd M15 + am2, reshaped by hamr's walk 2026-11-18; `src/resultmd.js`, `copyOut`'s `report` hook): `<job name>-YYYY-MM-DD.md` at the Destination folder root (`-2`, `-3` the same day; a taken name lands under the next free name and the Result tab says so), written at the same moment as the per-step JSON files, which stay as they are. It reads `# <job> — run-N`, `Passed · <date>`, then per job line `## <n>. <line>`, a `Rule:` line per `~` rule, `### Checked by code` (bullets: a sheet line's row list named by the rows check's sentence, code's own `Count` and `Total`, days/bands rows; a facts line's `#### Result k` blocks ending `from the page: "<quote>"`) and the worker's text under `### The AI's answer (not checked — you judge it at Accept)` (or `### The answer` when that line's prose is checked). No check marks, no JSON, no `cites`. Fixes the per-step .md's label bug (a row list was named with the count check's sentence) and the worker's own sentence sitting on top as the answer. A red run, a repo job and an old run write none. The Result tab's top card shows one `Saved` row linking it.

### Fixed

- The sheet report's code-computed total no longer misreads a cell: `12,50` (decimal comma) summed as 1,250, `1e3` as 1000 and `0x10` as 16. Only a plain number counts (sign, digits, commas as thousands groups of three); any other cell takes the existing "not computed (row N has no number in the column ...)" line (`src/sheetclaims.js`). Found by a self-review probe; test-proven only, not seen live.
- Reuse workflow on a green sheet job no longer refuses at the signing gates ("this run recorded no table fingerprint"): a Reuse skips the author loop where a draft records the sheet's `tableSha`, so the reuse session now records it beside its own copy of the input, before the gates (`src/panel/authorsession.js`); the check itself is unchanged. Found live (hamr's walk), $0.
- A robot-check page is refused: barebrowse's real marker `[BOT CHALLENGE DETECTED — …]` carries trailing text and only the bare marker was matched, so a real challenge page could be read as a page (`src/pagefetch.js`, both match sites). Ported from fwdloop v0.35.1; test-proven with the real marker, not seen live.
- The `bareloop panel` start banner no longer says "read-only" (the panel drafts, runs and Accepts): it now reads `bareloop panel — http://127.0.0.1:<port> (Ctrl-C to stop)`.
- The locked "The job" box on the card follows the draft: after an answer rewrites a `~` rule (column tie, an agreed column, any answer kind) the box shows the updated rule while the session is live, as the chat and plan card do (hamr 2026-11-17; page-only, the server card was already right). Test-proven, not yet seen live.

- The carry note keeps the last red try's failure unless the next ask is a retry of that try (its prompt carries the retry gap); after a strike-limit replan the new step's first ask used to lose that failure. (Corrects the 0.4x wording "left out only when that try failed".)
- A `~` rule kept by the write fence now names the fence as a folder (`test/`, not the raw `test/**`), the same words the write-fence question uses; one helper (`fencePlace`) owns both.
- The page look prompt is copied from fwd F201 (goal, one-of-two block, a `why` per fact, a `cannot` list the parser accepts and ignores) so a `~` rule the page cannot show is not tied to unrelated words; the code `named` guard in the check block (live run mwi76vh8, "be friendly" tied to "Select flight") is withdrawn.

## [0.59.0] - 2026-11-16

### Added

- **The planner is shown one result's shape when a fact's label sits off the result's first line (F337).** At signing, code keeps the exact input lines (secret-masked) from the first result down to the line holding each such label as `asSeen: {input, lines, labels}` on the signed fact part (`asSeenOf` in `src/pagedry.js`, using the same result and label finders as the dry reads); the planner's prompt renders it right after the goal (`asSeenBlock` in `src/planrun.js`) and its steps tell the worker to copy whole lines down to the label line. Only new drafts carry it, it is part of the signed hash, old specs run as before, and the worker and the check are unchanged. Proof so far: a $0.60 paid POC on one page shape (Google Flights, DeepSeek flash, n=5 per cell, 4/5 and 5/5 green against 0/5 and 2/5); seen live once (run mwj9xe3c green, one site, n=1).

### Changed

- Audit lists the always-on default checks under "Always checked", like fwdloop (they no longer read "other · ..." under Checks); display only, each row keeps its own result.
- Docs only: LAYERS gains a "Who gets what" section, the F337 findings are updated, the bareguard ask BG-6 (a label on a sibling line, in `docs/product/UPSTREAM-ASKS.md`) is withdrawn, and the context doc is swept.

## [0.58.0] - 2026-11-16

### Added

- **Draft the plan button.** The plan menu's first button reads "Draft the plan" (it only starts drafting, never signs); its footer and the CLI Confirm line say the same.
- **YOUR ANSWERS in the draft readout and the Audit drafting rows say what was decided** ("agreed", "you wrote", "dropped"), never the question that quotes a replaced rule's old words (found by the full test gate; walked live 2026-11-16). One owner, `decidedWords` in `src/draftspend.js`; older logs with no words keep "you were asked / you said".

### Changed

- **The author CLI's "SIGNING PREPARED" block prints the same draft readout (hamr 2026-11-15).** `buildReadout` from the signed spec, the metered call count and cost, and the spec hash; the text the panel Chat shows. Pinned from source (the runner is reachable only after paid calls); not run end to end.
- **The panel Chat shows the draft readout above the signed-ready plan card (hamr 2026-11-15, copied from fwdloop v0.34.0).** The final plan message carries `readout: {text, heads}` built by `buildReadout` from the signed spec, the draft log and the session's figures (rounds = draft-log calls, cost with "at least" when a call is unpriced, hash, your answers), redrawn on Drop with the new hash (never twice); the page draws it as wrapped text with bold heads. Rubric and repo jobs. Display only, not in the hash, no new store. Rendered check: see the commit notes.
- **The draft readout's one owner (`buildReadout`, `READOUT_HEADS`, `readoutHeadIndexes` in `src/authorreadout.js`; hamr 2026-11-15, copied from fwdloop v0.34.0).** Pure plain text of what the person is about to sign, built from the signed spec through the card's own readers (`cardOfClose` rows and `[you]/[agent]/[default]` tags, `fenceRowText`, `refusedOf`), masked by `redactSecrets`; display only, never signed or stored.
- **Regression test for Add/Drop on a Suggested phrase through the panel's `rowEdit` (test only).** `tests/checklist-door.test.js`: before Add the phrase is Suggested with the cited default and the count Not checked (true reason); Add on the phrase gives a facts line and offers the count; Add on the count builds it; Drop returns to the first state.
- **A result count's Not-checked reason is true when its fact is only Suggested (live run `mwi76vh8`).** The Audit said "a result count needs a fact to count; this line has none" while the line's fact sat under Suggested. With a Suggested fact on the line the reason now reads "a result count needs a fact to count; add the suggested fact on this line to count its results" (`REASON.countNeedsSuggested`, picked by code); a line with no fact keeps the old words.
- **The Audit Checks header's word "checks" matches the row result words (hamr 2026-11-15).** It now uses the `.st-word` look at the same 12px as the "passed" below it. Display only.
- **The confirm card lists a look-dropped fact once (live run `mwi76vh8`).** A dropped place fact with no `~` rule ("Boston place") showed twice before Draft the plan: the look's own line and the check block's `! [agent]` row ("boston place"). The look's line is now left out when the block already has the row. Display only.
- **A look's phrase the person's own `~` rule does not name is no check of that rule (rubric jobs; hamr 2026-11-15, live run `mwi76vh8`).** The look tied the page phrase "Select flight" to the rule "be friendly" and it was signed as a `~ [you]` phrase check. A phrase or place whose words the rule's own words do not contain (case-blind) is now an ordinary `! [agent]` row, placed (job-derived with Drop, or Suggested with Add) by the existing split rule, and the `~` rule is Not checked. A phrase the rule names keeps its link on the rule's row; a version or a date keeps the place-rule path; money, time, number and date links are unchanged. A name the AI gives a phrase or place fact is no proof either: such a fact is job-derived (built, Drop) only when its own words are in the job line or a `~` rule, else it is Suggested (Add).
- **A READING question keeps a text box (hamr 2026-11-15 ruling).** It offers Agree, Drop it and "Or type the right reading:". Drop it leaves the rule Not checked with `REASON.left`. A typed correction REPLACES the rule (one in, one out) and code proves it as it proves any rule; words that carry no provable bound go to Not checked with `REASON.noRule`, never a second question. A proposed-check question stays Agree / Drop it with no box, a rule nothing can check stays unasked, and typing stays retired for everything else.
- **A check question is buttons only (rubric and repo jobs; hamr 2026-11-15).** The question box for a look's reading or a proposed check has Agree (and Drop it on a proposed check) and no text box to add a comment or own words; the chat's typing box ("answer here when the draft asks you") is no longer drawn while nothing asks to be typed (no ask, the plan menu, the final card, beside a question box), and still appears for the asks that need typing (language, goal). The typed own-words answer is retired: the check block's `rule` choice, the `or type your own words` / `or type how to check it` wording of the questions, `stripAgreeLead` and `HOW_TO_ANSWER` are gone; `send` refuses typed words for a check question. A rule is now changed only by Revise. The drafter's own try-3 questions, the Destination question and the CLI keep their typed answers (they have no buttons).
- **A rule no check can prove is not asked: it is Not checked at once (rubric and repo jobs; hamr 2026-11-15, option A).** Before, the person was asked "I can't check this. Drop it?" with Drop it as the only answer. Now the check block marks such a rule Not checked with the code reason `REASON.noRule` ("No rule can check this, so you judge it at Accept."), and the draft goes on. Questions that offer Agree (a look's reading, a proposed count check) stay. Unasked rules do not count toward the 3-question stop (`MAX_QUESTIONS`): only asked questions are counted. The `cant-check` / `no-check` asks, `REASON.cantCheck` / `cantCheckRepo` and `CANT_CHECK_WORDS` are gone.
- **Revise shows on the final card (rubric and repo jobs).** The button was hidden once the draft reached the signed-ready card (phase `prepared`, no pending ask), because `reviseShownFor` looked only for a pending plan menu; to change the job the person had to clear everything and start over. It now shows there too, with the same 2-revises-then-Start-over count. Seen live 2026-11-15 (run `mwhvvvap`).
- **The pointing call is shown the folders that hold outside files (`test/`) beside the files.** The live draft `smwi20ir86wxj` showed only files, so a rule "don't edit test/" could not be pointed at its folder. The proof is unchanged.
- **The pointing call's reply and each edit's accept or refusal reason are in the draft log** (`kind: "fence-point"`: `edits`, `results`, `reason`, secret-masked). Before, the live draft `smwi20ir86wxj` showed only that the call ran.
- **A drafter line refusal is ignored when a stage or a guard's `guardLines` covers the line** (the rubric's rule: only a line no check could be built for is refused). The live draft `smwi20ir86wxj` showed an extra `No rule can check this` row on a line with three `!` stage checks.
- **A repo `~` rule is kept by the write fence only when the AI points at it and code proves it (the rubric's order: point, code proves, asks, draft).** One small call BEFORE the asks (`src/fencepointcall.js`, thinking off, one retry, no JSON repair, booked in the draft log) shows the AI each `~` rule's own words and the repo paths outside the write scope, and gets row edits back in the rubric's shape (`{"edits":[{"op":"fence","line","rule","path"}]}`); they go through `CheckBlock.applyDelta` like every rubric edit. Code proves each (the path is on the listing, the rule's own words name it, it lies outside the write scope). Not pointed, or the proof fails: the same question as a rubric rule. Code alone never keeps a rule (so "the tests in test/ must pass" is asked). Called only when the job has `~` rules and the listing holds paths outside the fence; a failed call never stops the draft. The drafter's declaration carries no pointing field.
- **A line the drafter refused is Not checked with code's reason.** The drafter's refusal is only the signal that a line has no check; the reason on the signed row and in `closeDecl.refused` is `REASON.noRule` (the one table), so the drafter's free text is no second reason owner.
- **The repo-only row builder is gone.** `src/repolist.js` (`buildRepoRows`, `proveFenceClaim`, `NO_CHECK_WORDS`, its "AI said" reason strings) is deleted: the repo job's rows, reasons (`REASON` in `src/checkblock.js`, the one table) and proofs are the check block's. The view readers keep reading the signed rows of both check types (`!` stage rows and fence-kept `~` rows), so no view changed.
- **A repo `! [agent]` work stage is a droppable row of the check block, and a Drop is carried by Revise.** In the block a stage row can be Dropped and Added back (never the last check on a line it serves, never the last work stage); the signed list signs it `dropped` and the close runs without it. A Drop made on the final card (`dropStage`) is written to the same record a rubric Drop writes (`choiceEntries`, `src/checkblock.js`), so Revise keeps it; code still judges it on the new draft.
- **The repo drafter no longer writes `fenceKept` or a rule-level `refused`.** Both are gone from the declaration schema (a `refused` item is a whole job line: `{line, reason}`), from the drafter prompt (the fence-claim paragraph and its legal example), from the draft validator and from `closeDecl` (`fenceKept` leaves `CLOSE_DECL_FIELDS`; it was unreleased). Code decides what the write fence keeps and builds `refused` from the rows. A drafter that still writes either is ignored. An older signed spec that carries `fenceKept` still validates, displays and Reuses (only its shape is read).
- **A repo job runs through the SAME check block as a rubric job (hamr 2026-11-15: "same flow as rubric, no exceptions; only the TYPE of checks varies").** Its `~` rules, its `!` work stages and its `$` rows are rows of one `CheckBlock` (`src/checkblock.js`, `repo` option); `signedRows`, `closeView`, `setGuards`, the ask rounds (`askRounds` in `src/authorjob.js`) and the Drop / Revise-carry doors are the rubric's own. A `~` rule is kept by the write fence ONLY when code finds a repo path (file, or a folder written `folder/`) in the person's own rule words that lies outside the write scope; the drafter's `fenceKept` claim is no longer read (the live run `mwhvvvap` kept `no new dependencies at all` via package.json and `keep the comment at the top of src/sum.js` via a tracked `.bareloop/` copy). Any other rule becomes a question in the question box (Agree is not offered; Drop it leaves it Not checked, own words replace the rule and are proved again), and a repo question never says "on the page". `refused` is built from the rows in code, so a rule is no longer shown both kept and Not checked.
- **The files listing the drafter and code's proofs read no longer lists bareloop's own stores.** A patient that tracks `.bareloop/`, `.smoke/` or `.litectx/` files (the live patient tracks 26) no longer offers them as repo files, so a leftover `.bareloop/wt/.../src/sum.js` cannot "keep" a rule. Root prefixes only; `src/.smoke/x` stays the person's own path (`src/authorscout.js` `seedFileList`).
- **The `$ [default]` guard and fence rows read a short plain question, not a raw guard name plus a long sentence.** `did the run change a file?`, `no checker silenced (@ts-ignore, eslint-disable, # type: ignore)?`, `only files in src/ changed?` (the fence's words are built from the signed fence). One owner, `src/stagewords.js` (`guardQuestionText`, `fenceQuestionText`); the plan card, Job tab, Audit, Result tab and the CLI plan print all read it. An older close with no list keeps its old guard lines.
- **One list for every rubric check (hamr 2026-11-14, Addendum (c); docs/product/ITEM33-BUILD.md).** Every check a person sees on a rubric job is a row of the one list (`~ [you]`, `! [agent]`, `$ [default]`), code decides, and a view shows nothing that is not a row. Built in six pieces:
  - piece 1: the `$` floor row (the line's file must exist, be complete JSON, and carry text) is drawn on every line on the card, the Job tab and the Audit; a facts-only line says its floor has no text check. The separate "line N file" note of the protections folds into it (an older close with no floor row keeps the note).
  - piece 2: the mandatory guards (`changed-from-seed`, and `no-suppressions` where a class has it) are `$ [default]` rows of the signed list, ONCE for the whole job (`closeDecl.list`, row `kind: 'guard'`, line 0, key `J.$guard.<name>`); the close validator admits them, `listMatchesClose` checks each names a guard stage the close runs, and "Always checked" keeps only the write fence for a job that signs them. `GUARD_DESCRIPTIONS` moved to `src/guarddescriptions.js` (still exported from `authorflow.js`).
  - piece 3: every check item the card and the Job tab draw carries the key of its built list row (a pick, the cited default, the numbers tie and the note too). The CLI plan print (`confirmPlanLines`) draws each check with its line and row tag. A close that carries the list with its guard rows draws no model free-text `notes`, and its Job `success` / `guardrails` fields are the rows and the write fence.
  - piece 4: each row gets its OWN pass or fail. `gradeStep` hands out bareguard's raw gaps; `src/rowresults.js` maps each gap to the one row that owns the check it names; `runDeclaredStages` (given the signed list by `planrun` and the review door) records `rows` and `unclaimed` on each stage entry of the close; the Audit and the Result tab show a mark per row and the reason of a failed one. A gap that names no single row (a quote-level gap of a fact part, a part with no results) is never spread over rows: it is shown as its own failed item of the line.
  - piece 5: the try-3 question replaces. The drafter tags each question with `rule` (a `~` rule the line really has) or `new`; `normalizeQuestions` drops a rule the line does not have, a question with no tag and one with both, with the reason. An answer about a rule REPLACES that rule (one in, one out), `new` adds one; the ask shows "This replaces: <old words>" or "This adds a new rule to line N"; each answered question is logged as draft-log kind `try3-question`.
  - prose row (hamr's ruling Q2): a line that writes text gets a signed `prose` row (`kind: 'prose'`, Not checked, `$ [default]`, "what the text says — you judge it at Accept"), built by the check block; every view draws the line from that row, and the stage-derived `proseNotCheckedItems` feeds nothing for a list-built close. It is never a check (`hasBuiltCheck` skips it).
  - fence row (hamr 2026-11-15): the write fence is a `$ [default]` row of the list, once for the whole job (`kind: 'fence'`, line 0, key `J.$fence`, signed like the guard rows; its words come from the fence the close signs), drawn under "other checks" on the confirm card, the signed card, the Job tab and the Audit (where it reads the gate's own record: held · N writes blocked) and in the CLI print. "Always checked" is gone for a job that signs it; an older close keeps it. The fence is not a check (`hasBuiltCheck` never counted it: it is not a row of the block).
  - a `$` default that does not apply to a line kind is not a Not checked item: a facts line's cited default ("this line finds facts, so it has no text to quote") is no longer drawn (the floor row says the line has no text check); it stays in the list, and stays drawn on a text line that cannot quote (several inputs).
  - tags (hamr 2026-11-15): every row label reads `~ [you]`, `! [agent]`, `$ [default]` on the page (`byTagOf`) and in the CLI print.
  - A signed spec or old run is never repaired: a close with no list, or a list with no guard row, keeps today's display and the same verdicts.
- **Repo jobs join the one list (hamr 2026-11-15, Addendum (d); docs/product/ITEM33-BUILD.md).** A repo job signs `closeDecl.list`: `~ [you]` one row per rule, `! [agent]` one row per AI work stage, `$ [default]` the guards and the write fence once. hamr's law: a rule shows as kept only when code proves it; everything else is Not checked. Every view reads the rows; an old signed repo spec keeps today's display. (The rows are now built by the one check block, see above.)

## [0.57.0] - 2026-11-14

### Removed

- **BREAKING: the old judge's runtime engine is gone (hamr 2026-11-14: "i don't need old runs in anything").** `src/judged.js` keeps only `resolveJudge` / `resolveJobJudge` (the judge identity the spec stamp and the workflow key read); the locate call, the owned rulebook, `decide`, the calibration set's shape and `defaultJudgeLoop` are deleted. The `judged-floor` kind is no longer a live kind or in `KIND_CATALOGUE` (`RETIRED_KINDS` and `judged-floor-gone` go with it), `closeDecl.calibration` is an unknown field, and `runJob` / `runPlan` / `cliMain` no longer take `judgeProvider`, `judgeModel` or `judgeRates` (no `JUDGE_API_KEY` is read; `buildRunnerProviders` returns `{provider, providerFor}`). Library exports removed: `JUDGE_RULES`, `JUDGE_RULE_IDS`, `runLocate`, `decide`, `CALIBRATION_SIZE`, `validateCalibrationSet`, `expectedOf`, `JUDGE_ATTEMPTS`, `MAX_JUDGED_PATHS`. The panel Summary box no longer shows a `judge:` line. A signed spec with a `judged-floor` stage or PASS/FAIL lines now also refuses at `run-u --spec` in the plain words ("draft it fresh"), as it does at Reuse, at a scheduled fire and at the bundle door. Kept: the learnings ledger and how it reads old rows, and the spend readers of an old spine's `judge-round` records.
- **BREAKING: PASS/FAIL judge examples are gone (hamr 2026-11-14, rubric vs deterministic split, piece 1).** A `~ PASS:` / `~ FAIL:` line is refused at $0 in plain words ("PASS/FAIL examples are gone — write what you want as a ~ rule."), on the panel and the CLI. `jobblock.js` no longer exports `renderExamples` or `jobBlockFitsCheck`, a parsed job line has no `examples` field, the soft-green question set is The job alone (no Judge Examples answer), and the hint text and the panel's rubric placeholder no longer mention the examples. The `~` / `!` / `$` check list (with Drop and Add) covers what the examples did.
- **BREAKING: the old judge is gone (hamr 2026-11-14, rubric vs deterministic split, piece 2).** `src/cardauthor.js` (the judge-card compile) and `src/calibrate.js` (the 10-case calibration and its signing gate, gate 4 of `prepareSigning`) are deleted, with their library exports: `proposeJudgedArtifacts`, `signJudgedArtifacts`, `foldJudgedArtifacts`, `runCalibration`, `INJECTION_LOCATE_BATTERY`, `CASUALTY_AXES`, and `authorjob`'s `seedProofIsCalibration`. `prepareSigning` takes no `judgeLoop`/`judgeModel`/`onJudgeCost`/`calibrateFn`/`ceilingUsd`/`priorCalls` and returns no `gates.calibration`; `authorCloseForJob` takes no `judgeModel`/`signerFix`/`proposeFn`/`compileOpts` and returns no `judged`. `judged-floor` is no longer on any composer menu (`classMenu`), and a composed or signed close that still carries one is refused at $0 as `judged-floor-gone` ("The old judge is gone. Write what you want checked as a ~ rule on the check list, or draft the job fresh."). The panel and the CLI author run lose the `calibrating` step, the calibration readout and the judge-key checks. The `judged-floor` runtime engine is removed (see the BREAKING bullet above): an old signed spec with a `judged-floor` stage is refused in plain words, not run.
- **BREAKING: the fit check is gone (hamr 2026-11-14, piece 3).** `src/fitcheck.js` (v0.45.0, "I found N of M of your asks") is deleted: no paid fit call before the look, no Go on / Stop question, no `fit-stopped` stop, no `fit-check` drafting-log row; `authorCloseForJob` takes no `fitFn`/`fitAsk`/`onFit` and the panel session no `fitFn`. One place for all checks: the check list. "A run needs at least one check" stays, from the check list.

### Fixed

- check list: a `!` phrase carrying a source (ledger-suggest adds) was judged against every look fact with no source or the same source, on any line, because the money filter in `matchBang` had `&&` and `||` ungrouped; a phrase on a line with no money fact was wrongly Not checked "in none of its results" when another line had one. The filter now reads money facts on this line only, then the source test. Found by /branch-review on this branch; `tests/checkblock-bang-result.test.js`.
- check list: one rule, one Not-checked row on the confirm card (live run mwgsl7zx: after Revise the person's earlier Drop is kept and the look dropped the same `~` rule again, so the card listed it twice, "the page never shows a time right after ..." and "You chose to leave it Not checked ..."). A `~` rule the check list says Not checked (`CheckBlock.saysRule`) is said by its own row alone, with the person's choice as its reason; the look's line for that rule is no longer drawn beside it (`accepted.notChecked`, the drafter's list, is unchanged). The block itself already held one row (signed list and card); the second row was the confirm card's merge in `runConfirmTurn`. `tests/checkblock-one-row.test.js`.
- page rules: a label the page ALWAYS writes with a colon right after it ("Departure time: 10:24 AM.") is signed as the page writes it, whether the look gave "Departure time:" or "Departure time" (live run mwgsl7zx: after Revise the look dropped the colon, the time fact read no time and the person was asked to drop the rule). One owner, `withColon` in `src/pagerules.js`, a plain count of the page's text: every place that holds the label has a colon after it, else the word stays as given; the run's checker reads the same signed word, so drafting and run agree. Money and other value labels follow. `tests/time-label-colon.test.js` on the run's real page; the JFK-LAX map test and the golden port now expect the page's own word.
- **After an Agree, every view shows the replaced rule (live run mwgp0au6).** The chat message after the answers, the plan card's job lines and the saved `card.json` still read "~ not a red-eye" while the signed spec held "departure time between 05:00 and 23:59". The session's own lines now take the check list's rebuilt lines in place (one owner), `card` (what `card.json` stores) follows `state.card`, and the answers message is drawn after the rebuild.
- check list: one rule in, one rule out (hamr 2026-11-14, supersedes "an agreed answer is a new `~` line"; live run mwgjnrkz showed two `~` rules from one Agree). An Agree, or the person's own typed words, REPLACES the asked rule (same line, same rule number); the check list is the one owner and the job text, card box and signed rows are rebuilt from it (`jobLinesView`). Deleted: follower rows (`parent`, `matchFollow`, `followsOf`, `follow`, `pairWith`/`pairRule`, the "you agreed:" card tail), the F318 `sameRuleWords` dedupe in `answerQuestions`, and the picks record's `added` pairing. A counting rule whose own words are the check ("exactly 3 list items") is built as written with no question (`obviousCheck`), so a replaced rule never re-asks on a re-draft or Reuse. The ask text now says the answer "replaces that ~ rule". `!` and `$` rows already replace, never add beside (`onTheList`, carried choices are by row key). Test-proven; not seen live.
- rubric: a facts-only line that also asks for written words gets its note (live run mwgjlezb: "Write a one-sentence triage note ... quoting its title word for word" produced results and no note). At drafting, ONLY when a line is facts-only, ONE typed call (`src/noteask.js`, the destination call's provider/model/thinking-off, one retry, no repair) asks per such line whether it also wants written words; code decides: yes adds a `$` default row "line N writes a note — the note must be there" with a countable text part (brief FACTS AND TEXT, text-present floored), no changes nothing, a failed call shows a Not checked row "could not ask whether line N also wants a note". Test-proven; not seen live.
- rubric: the confirm card's "line N file ... must exist, be complete JSON, and carry text" lists "and carry text" only for a line whose signed close has a text-present check (`lineCarriesText`, derived from the close), not for every line.
- check list: a `!` phrase the AI adds (ledger-suggest) that is on the page but in none of its result rows ("Rome" in the search box and the "Track prices" toggles only) is Not checked with the look's own sentence ("... is on the page but in none of its results, so it is not checked."); it was built, offered under Suggested, signed, and the run went red every try. One owner for "what is a result row" (`resultQuotes`, `src/pagedry.js`) shared with the look's dry read; with no money fact on the line nothing is guessed. Found live by fwdloop (run walk-m16-flights run-1); the same class as the look's `phrase-no-result` (bareloop run mwg3pov1's flights checks).
- check list: a `~` money rule written in another currency than the page's fact ("under $150" on a euro price) is Not checked with the plain reason "the amount in your rule is in another currency than the page's prices"; it no longer falls back to the look's or the AI's reading and checks the number on the wrong currency. One spelling of the reason (`WHY_OTHER_CURRENCY`, `src/rubricstep.js`). Found live by fwdloop (run walk-m16-flights run-1, euro page); the same class as bareloop run mwg3pov1's money rows.
- panel: the Audit's checks fold (and the Result tab's checks box) show ONLY the run's latest close (the last `outer-close` or fix-loop `close-verdict`), not the `outer-close` precheck that runs before the fix loop; a run that went green in the fix loop no longer shows failed rows, and a stage the latest close never reached (it stops at its first red) reads grey "not reached" instead of the precheck's old result (live run mwg3pov1).
- panel: the Run summary "checks:" line ("N run · N passed · N failed") reads the same latest close as the Audit checks fold, through `checksOf`, not every step exit check plus the pre-fix-loop precheck; a stage the latest close never reached shows "N not reached" and counts as neither; the tries parenthesis is gone (live run mwg3pov1).

### Added

- **Tickets + rubric goes through the check list (hamr 2026-11-14, piece 5; POC runs mwg70fd7 and mwg3pov1).** A Tickets job on the Rubric check has the ticket as its one input: the ticket line is the only input and is renumbered from 1 in ONE place (`cardInputs`, `src/panel/authorsession.js`), read by the fresh card, the session, the Destination check, the schedule and Reuse (`buildReuseSpec`) alike, so a Reuse no longer dies at signing with `spec-invalid (inputs[0].n expected 1)`. The drafting-time read takes the newest ticket the job has not run (`newestUnrunTicket`) and reads it (`readTicket`), with no ticket-number box; the frozen draft input is that ticket's text, and run start re-reads the same list row. Test seams: `createSession` deps `newestUnrunTicket` and `readTicketFn`.

### Changed

- docs (hamr 2026-11-14, piece 7): `bareloop.context.md` (header, verdict classes, interview set, job block, rubric-on-files section, retired `judged-floor` note, Tickets + rubric section, exports list) and the README verification lines say what the code now does (no calibration, no judge decides, no fit check, no PASS/FAIL examples); PRD v1.134 contract lines ticked.
- **An old job (PASS/FAIL examples or the old judge) is not reused or bundled (hamr 2026-11-14, piece 6).** A signed spec with a `~ PASS:` / `~ FAIL:` job-line rule or a `judged-floor` stage refuses in plain words ("This job was made with PASS/FAIL examples or the old judge, which are gone. Draft it fresh.") at Reuse (the panel route and the session), at a scheduled fire (it is a Reuse), and at `bareloop run <bundle>`, before any key, repo or copy is touched. One reader: `oldJobWords` (`src/job.js`). Old runs are not repaired.
- **Rubric on a repo is refused at $0 (hamr 2026-11-14, piece 4).** A Deterministic check is anything a machine can check, so a repo job is Deterministic; Rubric on a repo is allowed only for a Tickets job. A rubric card whose Inputs line 1 is a repo, and a `soft-green` pick at the CLI interview (it always takes a repo), are refused before anything is made or asked: "A repo job uses a Deterministic check."
- panel: the Audit checks fold header is lowercase like the other part rows (hamr 2026-11-13); README walkthrough GIF regenerated for the check block.
- Dependency: bareguard ^0.36.0 (check helpers, ruling #82; existing rubric fingerprints and verdicts unchanged — peer-tested on 90 saved plans and 35 verdicts).

## [0.56.0] - 2026-11-13

### Added

- **Place rules: a phrase check that names a version or a date follows the input instead of being refused as week-only (place rules P1-P6, hamr go 2026-11-11; `src/placerule.js`).** Test-proven; one live paid test passed (0.54.1 to 0.55.0 swapped; a mixed heading stopped at $0). At drafting, code (never the AI) fits a place rule (the newest release heading's version or date) to a phrase fact and strips a heading piece such as `## [0.54.1]` or `2026-11-04` to its bare value(s); a version plus a date become two facts, named plainly ("version", "date"). The signed fact carries the rule, never the run's value. At each run, code alone re-reads the value before any spend: the same value passes, a new value is swapped in, and a rule that finds no value stops at $0 listing every rule in plain words. The week-only decision has one owner, the list row; the door's Accept/Rerun bind the run's own read value; one place-rules record per run goes to the spine; the Job tab shows the row. Old runs are not repaired.
- **The Audit lists every check the card lists, each with its result (hamr ruling A, 2026-11-13, live run mwenvde5).** The Audit tab had only the built checks; it left out the Always checked guards and the Not checked rows. It now has one fold, "Checks", with the card's own sections in bold: Checks, Not checked, Always checked. Each row carries its tag (`[you]`, `[agent]`, `[default]`) and, after the run, its result: passed or failed read from the run's own recorded close verdicts, "not checked" with its reason, or "no result recorded" when the run recorded nothing for it. The checks were also listed in the drafting table of the Audit; that second list is gone. Test-proven on the real run (tests/audit-checks-section.test.js); not seen live in the panel.
- **The Audit's write fence row shows the gate's own record (hamr ruling A, 2026-11-13, live run mwenvde5).** The row read "no result recorded" because the fence is enforced per write by the gate, not by a close stage. It now reads "held · N writes blocked" from the gate audit of this run (N = write/edit attempts the gate denied as outside the write scope; allowed writes and denied reads are not counted), "held · 0 writes blocked" on mwenvde5; with no gate audit for the run it says "the gate's record for this run is missing", never "held". The fold header counts "held" as passed and wears one state sign before "Checks" ([✗] if any row failed, else [·] if any row has no recorded result or the gate's record is missing, else [✓]; "not checked" rows do not move it). Test-proven on the real audit (tests/audit-checks-section.test.js); not seen live in the panel.
- **Live draft 3 fixes (hamr 2026-11-13, session smwen1p12tyhc; F336).** The job's own word wins over the long page name: a `!` fact whose page words are "Boston Logan International Airport" for the job's "Boston" is job-derived and checks `must say "Boston"` (only a row with no word from the job goes to Suggested). A Drop on an `[agent]` row moves it to Suggested with Add instead of removing it; Add puts it back; a Revise carries it. The "Always checked" rows carry `[default]`; the section headings (Suggested, Not checked, How the page was read, Always checked) are bold. Test-proven (the real page and page-map reply of that session, tests/card-live3.test.js); not seen live. Seen, not fixed: after a drop a new suggestion "must say 12 results returned" (a page status line) appeared under Suggested; legal, off unless added.
- **The confirm card has Drop and Add (hamr 2026-11-13, live drafts smwelq2l6srdb and smwelw0jrax5c).** A job-derived `[agent]` check has a Drop button; the checks the agent suggests that are not in the job sit under "Suggested · not in your job, not checked unless you add it" with an Add button, and only ones code has already proved it can build are offered. Both are instant and cost nothing: no model call, no new draft; the row goes back through the check block and the card is drawn again from the rows. The choices are kept when you Revise, and signing reads the rows. A `[you]` row has no Drop (edit the job). New route `POST /api/author/<id>/row-edit`.
- **A suggested check code could not build is no longer a Not checked row on the card (hamr 2026-11-13, F-b).** It used to show raw gate text ("code could not build a legal check from it: ... Nothing was signed."). It is now one plain sentence in the Audit's draft lines. A `~` rule you wrote always shows, built or Not checked.
- **Card tags are by row kind, written by code (hamr 2026-11-13, live drafts smwelq2l6srdb and smwelw0jrax5c).** A `~` row, and a fact built from the person's own rule, is `[you]`; a `!` row is `[agent]`; a `$` row is `[default]`. Rule-built facts used to read `[agent]`, and picks read `[you picked]`. Not checked rows carry their tag too, and the heading "Not checked (the AI's own reading)" is now "Not checked". The confirm card, the signed card, the Job tab and the Result tab share the tags.
- **The check list splits the agent's `!` checks into job-derived and suggested, with Drop and Add (hamr 2026-11-13, live drafts smwelq2l6srdb and smwelw0jrax5c; block level).** A `!` check whose words (or result count) are in the job line or its `~` rules is built and can be dropped; one that is not is only Suggested: not checked unless the person adds it, and offered only when code has already proved it builds. A suggestion code cannot build is hidden from the card (it is one plain sentence in the Audit's draft lines). Drop and Add are instant row edits through the block (no AI call, every one reconciled), and a Revise keeps them. The signed list gains an optional per-row `facts` (the names of the facts a row built) so every reader can tag each fact by its row. Off by default for older callers; the panel's drafting turns it on.
- **A `~` rule that says what is NOT needed builds no check (hamr 2026-11-13, live drafts smwelq2l6srdb and smwelw0jrax5c).** "nonstop is not mandatory" used to get the check `must say "Nonstop"`, the opposite of the rule. A rule with a negation (not, no, never, without, except...) can no longer give a phrase check: it is Not checked, "it says what is not needed, so there is nothing to check". A suggested check whose words are in such a rule is refused alone, naming the rule ("your rule 3 says it is not needed").
- **The panel answer door refuses an answer with no typed choice (hamr 2026-11-12, fwd M10 am32 A).** While a question is open (a look, drafter, fit-check or Destination question), a send with no `choice` is refused 400 `bad-choice` with "This page is out of date. Reload it and answer again. Nothing was saved."; nothing is logged and the question stays open. The page already posts a choice on every answer (buttons, and the box's Send as `rule` or `path`). Other chat sends and the CLI are unchanged. Test-proven (real route, real session); not seen live. fwd's sheet-look part does not apply (bareloop has no sheet look).
- **The job-plan legend "Done when every › check passes" shows only when the plan has a › check row (hamr 2026-11-12, bareloop's own).** The goal-only confirm card, which has no check rows yet, no longer draws it; the plan card, final card and Job tab keep it whenever they have rows. Test-proven, not seen live.
- **The fit-check question names the asks it found too (hamr 2026-11-12, bareloop's own).** It read "I found 3 of 4 ... Not found: X"; it now lists the found asks with their lines before the not-found list (found 0 keeps the old shape). Wording only; the prompt sent to the model is unchanged. Test-proven, not seen live.
- **The fit-check question and the Destination question get buttons in the panel (hamr 2026-11-12, bareloop's own; items D and E).** Test-proven (real panel sessions); not seen live. The fit check shows [Go on] [Stop] and no answer box (Go on = today's "go on", Stop = anything else stops). The Destination question shows [Yes, set it to <folder>] [No, keep <current>] and a box "Or type a different Destination:"; a typed Destination goes through the same $0 check the card's Destination uses (inside the repo, not absolute, must exist) and a refusal keeps the question open with that check's own words; the log row says `yes`, `no` or `typed`. The panel hides each question's typed-words tail (exact suffix); the stored question and the CLI keep it.
- **A look question's answer is a typed choice in the panel (hamr 2026-11-12, fwd M10 am29 + am30 + am31; item B).** Test-proven (real panel sessions over a real rubric job and the real page of run mve5y8fa); not seen live. The send route takes an optional `choice` (`agree`, `drop`, `rule`); no choice is today's words reading (the CLI, old pages). Agree shows only when the question carries a proposal, Drop it only on a question about one of the person's `~` rules; the box's own words are kept whole as a `~` rule even when they read "agree" or "drop it". The panel shows the question without its `Answer "agree"...` tail (exact suffix; the stored question and the CLI keep it). A bad or not-offered choice is refused in fwd's words and leaves the question open, nothing logged. The `human` drafting-log row also records the `choice`.
- **A question asked while drafting gets its own question box in the panel (hamr 2026-11-12, as fwdloop M10 am29; item A).** Test-proven (real panel sessions, the page's own functions on stubs); not seen live, phone width not checked. The box shows the head ("A question the plan raised (i of n)"), "About job line N", the question, a labelled one-line answer box with an alert error line, and a wide Send; while it is open it takes the chat input's place and the chat input returns when it closes. The poll rewrites the texts only when the question changes, never what is typed. The question's message waits out of the thread until it is answered. The CLI's terminal asks are unchanged.
- **"Under N" / "below N" bullets, items or points now build `maxListItems N-1`** (F315 follow-up; "under 1" is no bullets, "under 0" is refused). Before it built the exact `listItems`. "Under N words" and lines are unchanged. Test-proven on real bareguard; not seen live.
- **Adopted bareguard `^0.35.0`** (was `^0.31.0`); no existing `rubricSha` changes. Test-proven; not seen live.
- **"At most / up to / no more than / fewer than N bullets" and "at least / minimum / no fewer than / more than N bullets" are now directional list-item checks (F315, BG-5).** They build bareguard's `maxListItems` / `minListItems` instead of the exact `listItems` (which graded "at most 3" red at 2 bullets); "exactly N" and a bare "N bullets" stay `listItems`, and a signed spec with `listItems` is untouched. Both are pickable (`OFFERED`), with plain words, card sentence, red line and worker brief. Test-proven on real bareguard; not seen live.
- **A rubric job now has ONE list of checks, made once before the first try (check list, Phase A, hamr 2026-11-11).** Test-proven; not seen live. Before, the confirm AI, the page look, the person's picks and the drafter each kept their own list of what a line checks, and they drifted (paid rounds 8-10). Now, after the look and the pick path and before the confirm turn, code builds one list (`src/checklist.js`): a `~` row for each rule the person wrote, a `!` row for each fact the look kept and for up to three count or phrase checks one new call (`ledger-suggest`, its spend joins the drafting cap) suggests from the inputs, and a `$` row for each default code adds itself (every claim quotes the input on a text line of a one-input job; the numbers tie after a fact line). Code proves each `!` row against the input and drops it with a reason otherwise; a `~` rule always wins over a `!` on the same thing. The drafter is shown the list in one code-written block; after each try a part with no row goes to Not checked ("Not on the list of checks made before the draft, so you judge it at Accept."), a fact's result count rides with its fact, and the default cited part is decided after the draft settles (also after the last-try drop). A check that needs exact words holding a version or a date ("## [0.54.1] - 2026-11-04") is refused as true only for the input as it is today ("It names a version or a date from the input, true only for the input as it is today, so you judge it at Accept."). An empty list is logged as "empty list: nothing to check" and ends in the existing no-check stop. Both doors build it (the panel and the author CLI; the CLI asks nothing); there is no switch. The drafting log gets a `ledger` line per row at the build and at the end, and a `ledger-try` line per try. Rubric jobs only; a code job's prompts are unchanged.
- **The signed close carries the list, and the readers read it (check list, Phase B, hamr 2026-11-11).** Test-proven on 38 real saved drafts of paid rounds 9 and 10; not seen live. `closeDecl.list` holds each row's line, key, from, by, kind, state, rule, part (the part that carries a built row) and reason, and never the row's words (the words stay in the drafting log); the close validator shape-checks it, and no hashing code changed. When a close carries the list: the card's and the Job tab's Not checked read its not-checked rows (one reader, `refusedOf`), the end check is "no built row" (the mechanical floor never counts), retention is counted from its final rows, and signing refuses a close whose list and checks disagree (`listMatchesClose`). A close with no list reads as before. The card after drafting is read from the signed close alone (`cardOfClose`, the same source as the Job tab) and now shows the close's notes too; `reconcileRubricPlan`'s three-source merge, `moved` and the `rulesOfLine` twin are gone. The rubric drafter is no longer offered `covers` or numbered confirmed checks (a legacy `covers` on a saved part still validates).
- **The run-time worker is told the checks the person picked (R10, fwd am28 "Check 0b", ported by rewrite).** Test-proven; not seen live. A facts line that also carries picked checks (keep-both) now has one plain line per pick in its worker brief, written by code from the signed record of the picks (`closeDecl.picks`), for example `Your "text" must have exactly 3 list items; a list item is its own line starting with "1." or "- " followed by a space and its text.` or `Your "text" must have at most 80 words.`; a check that is not the person's pick is not told, and a close with no picks reads as before. A text-only line with picks is not told yet (fwd tells only its page-quoting steps; same scope here).
- **A rubric job's confirm turn now plans the goal only.** The turn sends one sentence; any check, gap or question the model sends is discarded by code, so the confirm card shows no check and the drafter is no longer told "the person confirmed" checks (the list is the one plan). The plan card and the Job tab mark a check code added itself `[default]`, beside `[you picked]` and `[agent]`. Phone width not checked.

- **A rubric job's checks are now built by code from ONE list; the AI only sends edits to it (check block, hamr 2026-11-12: "one flow one place, ai suggests !, code adds $ and code decides what worked/doable").** Test-proven through the real drafting loop and the real panel session; not seen live. The drafter's reply is a list of edits (add a fact, phrase or result count; read a limit for a `~` rule; pick a check for a counting rule; say a rule cannot be checked), each judged alone: a refused edit says why and costs the others nothing. Code proves every word on the saved page, builds every check, and says in plain words why a row is Not checked. The AI never writes a check or a declaration, and the prompt no longer restates the list. A Tickets job's reply keeps its optional `ticketFilter`.
- **A draft revises only when an edit was refused or the starting-point read failed, at most twice (check block, ruling 3).** Before, every failed gate sent the drafter back. A plan code built that fails its own gate now stops as a build fault in plain words ("the plan code built from your checks did not pass its own gate ... a fault in the build, not in your job"), and the AI is never asked to fix it. Test-proven; not seen live.
- **Code reads a limit from the person's own words (hamr ruling A, 2026-11-12).** When the look picked the shape for a `~` rule but gave no limit, "under $450", "at least $200", "between $100 and $300", "between 05:00 and 21:59" are read by code; a rule with two limits, a negated one, a one-sided time or a 12-hour time stays Not checked with a plain reason. Test-proven on a frozen table of 42 rules; not seen live.
- **The progress lines of a rubric draft say edits: "N edit(s) kept, M refused" and "the list at the end: N built, M not checked".** Test-proven.

### Fixed

- A rule like "under $450" is now checked as under, from your own words, even when the page reader wrote at most. A page-reader or AI reading that disagrees with a limit code can read in your words is refused with a plain reason; words code cannot read behave as before.
- **The confirm card of a rubric job now shows the checks the draft built (hamr 2026-11-12, live draft session smwe2qz5g3xrq).** It showed only the summary, the job line, "How the page was read" and "Always checked": none of the rules, facts or the result count the list had built, and no Not checked row. It read the confirm turn's own plan (the goal only) instead of the list's rows. It now draws each row under its job line, and each Not checked row with its reason, through the same readers as the signed card, so the two cards cannot differ. The model's own plan is still the goal only and what is accepted is unchanged. Test-proven (real page map, real session, fixture of the live rows); not seen live. The short "Your answers are in" bubble after a question still shows the lines and your picks only (the full card follows it).
- **A fact the look tied to a `~` rule carries that rule by code when it has a bound (hamr 2026-11-12: "checks that are checkable and agreed should be part of the plan and should be verified").** On a job with "~ under $450" the look ties the price fact to rule 1 and drops its list row ("a ~ rule wins"); the drafter then put `rules` on the fact or nowhere, the fact was refused "not on the list" and the rule went unchecked (a draft stopped after 3 refused tries; another run went green with the rule not checked). Now the part carries the rule number by code, and the fact's bound is the drafter's own `rule`, else the look's reading, else (a phrase fact) its own fixed words; with no bound the rule stays not-checked. Test-proven on the saved session shape (smwdiy4k3bk0v); not yet seen in a fresh live draft.
- **The Job tab now names every Not checked row of the check list, and shows the one the list dropped for naming a version or a date (F318, first live run mwc2u3yh).** Test-proven on a copy of that run's own signed spec and draft log; the real screen is re-checked by hamr. A phrase row the plan did not build read ` — the plan did not build it` with no name; it now reads `phrase "### Fixed" — the plan did not build it` (the words come from the drafting log; with no log, a CLI or imported run, from the row's key: `phrase "### fixed"`). A row dropped because it names a version or a date used to be missing from the tab; it now shows under its line with its reason, as the card preview of the build spec says. Other dropped rows (a `~` rule wins, words not in the input) stay out.
- **The drafting plan card's Not checked now names a phrase row the same way the Job tab does (F318).** Test-proven; not seen live. It read `line 1: rule phrase — the plan did not build it`; it now reads `line 1: phrase "### Fixed" — the plan did not build it` (one owner, `listRowName`; the drafting log's words, else the row's key).
- **Answering "agree" to a reading that is the rule's own words no longer adds a second identical `~` line (F318).** Test-proven (real panel session); the pick now cites the rule that is already there. Case, spacing and a trailing full stop do not make words different. Agreeing to DIFFERENT words still adds a `~` line, as before.
- **A fact the look tied to a counting `~` rule ("exactly 3 bullets") now stays in the plan beside the pick, and a pick follows the line's fact on the card (check block).** The tied fact used to be swallowed; the card drew picks first. Test-proven; not seen live.
- **A word the draft gate would refuse now makes that one check Not checked, in the gate's own words, and the draft goes on (check block).** A label the look dropped or never kept, a unit or currency sign not on the page, words found fewer times than the line's result count, an input the job does not have, or no input named when the job has two used to stop the whole draft. Test-proven; the real run mwdhma1l's "12 results returned." counted once for 3 results is one of the cases; not seen live.
- **A file job's "I can't check this" question is fwd's again, and a proposal comes before it in rule order (check block).** The look's questions come first, then the pick questions in rule order; the Drop it button on a can't-check question drops the rule. All questions go to the person whole, so Agree shows on a proposal. The picks record is now written on every draft (a Revise that asks nothing still carries the picks), and a rule a broken pick pair rides is not asked on its own. Test-proven in real panel sessions; not seen live.
- **A rule the person left reads "You chose to leave it Not checked, so you judge it at Accept." and a rule they answered in their own words reads "Your own words are on the line; the machine has no check for them, so you judge it at Accept." (check block).** The words the old chain used, kept. A job line no check could be built for is listed under Not checked as a line, never as a draft stop. Test-proven.
- **A version or a date a tied `~` rule does not name is no longer signed as fixed words (check block, hamr 2026-11-11 one owner).** It is placed by a place rule or stays Not checked; a version and a date in one phrase are two facts named "<name> version" and "<name> date". Test-proven; not seen live.

## [0.55.0] - 2026-11-10

### Added

- **A rubric job whose declaration ends with no real check is refused before signing, whatever the seed gate says (R10 end check, hamr ruling 2026-11-10).** Test-proven; not seen live. Paid round 6 draft 17 (session smwag7ncubmip) ended signed-ready with a rubric-step holding no part plus files-changed: the earlier stop fires only when the seed gate reads green, and an empty rubric-step reads red at seed. Now, after the declaration is settled and before the signing gates, both doors (the panel `finish`, the author CLI) refuse such a close with exactly the same words (`noCheckStopText`, one owner in `src/authorreadout.js`); a part of class none or guard no longer counts as a check. No prompt text changed.
- **A rubric / page job whose close has no check that can fail now stops with words that say so (R10, hamr ruling 2026-11-10).** Seen live as draft 18 of paid round 5 (session smwabidzpqvgt: the only stage was files-changed, so signing refused with the repository sentence); the new words not seen live. Test-proven. When signing is refused because nothing fails on the seed and the close is a text-lang close holding no check part (only files-changed, or rubric-step stages with no parts), the stop reads "This job has no check that can fail..." with a to-do to add a `~` rule or answer the question. Repo jobs and rubric closes with a real check keep the old words. This stop fires only when nothing in the close fails on the seed. A plan can still end with zero checks (after a drop, or when every part goes to Not checked), seen live in paid round 6 drafts 2 and 17; an end check that closes this is the next release's first fix (F309). `isNoCheckRubricClose` and the `closeDecl` argument of `signingStopText` are in `src/authorreadout.js`; the CLI (`src/authorrun.js`) and the panel (`src/panel/authorsession.js`) both pass the close.
- **A rubric draft whose last try still has a broken AI check now drops that check to Not checked instead of dying (R10, PRD v1.131 tick 4).** Seen live in paid round 6 (3 drafts); round 5 had 0 firings. After the LAST try failed the plan check, and only when every red points at one part the AI wrote (not a pick, not a guard, not a check code built from the person's picks), code drops those parts: a pure extra becomes a `line N: "<words>"` note, a part that carried a `~` rule no other part carries becomes that rule's Not checked row, both with `The AI couldn't build a working check for this, so you judge it at Accept.`; the plan is then checked once more. Any red on a pick or on no part leaves the plan refused as before. A $0 replay of the 7 saved dead drafts of paid rounds 1-4b rescued the 3 that were still red (round 4 d8, round 4b d1 and d4) with both agreed picks and the picks record identical, and 21 passing real declarations came out unchanged. Rubric jobs only. The retention record counts each drop as `dropped`. `dropExtras` is in `src/checkpick.js`, `dropAfterLastTry` in `src/authorflow.js`. Caveat (F309): when the drop removes every AI part of a line the rubric-step is left with `parts: []` and the plan is still accepted, so it can sign with zero checks (seen live, paid round 6 draft 2); the next release's first fix is an end check for this.

- **Each rubric draft writes one retention record (R10, PRD v1.131 tick 7).** Seen live in paid rounds 5 and 6 (every draft that reached a declaration). When a rubric draft ends (plan accepted or stopped), the drafting log gets one `retention` line with, per job line, `aiParts` (the AI's fact and cited parts, plus parts code moves to Not checked, counted by fact), `kept`, `dropped` and `picks` (the line has code-matched count picks). Counts only, no words, no model, no UI: it is the measure every later paid round on this branch reads (at least 10 drafts per arm). `retentionOf` is in `src/checkpick.js`; `authorClose` reports it once through the `draft-retention` phase (so the panel and the CLI door share it) and the panel session writes it into `draft-log.jsonl`.

- **A rubric job's draft no longer dies on a missing source or on several fact lists for one line (R10).** Test-proven; not seen live. Paid round 4b lost 2 of 10 drafts to it (and earlier rounds the same way). Before the plan is checked, code now (1) fills a fact or `cited` part's missing or empty `source` with the input's label when the job has exactly one input (with two or more inputs nothing is filled, and a wrong source is never rewritten), and (2) merges the fact parts of one line into one fact part, keeping every fact, rule number and covers number, when it is safe: same source, no two facts with the same name, no clashing counts. Otherwise the plan is refused as before ("a second fact list on the same line"). Rubric jobs only. A drafter `cited` part on a fact line is still refused.

- **A rubric job's plan no longer fails because the AI wrote a part nothing can check (R10, fwdloop's way).** When the drafter wrote the job sentence itself ("Summarise the latest release in the changelog", "that it is the LATEST release") or a `~` rule as a part with no check (`none`) or one that needs the judge (`judged`), the whole plan was refused (`rubric-part-unsortable` / `rubric-part-judged`); 6 of 10 paid round-4 drafts hit it and 2 died partly on it. Now code moves that part, before the plan is checked, to the Not checked list with its own words and one plain reason (`No rule can check this, so you judge it at Accept.`): a part that carries a `~` rule number becomes that rule's Not checked row (shown on the plan card, the Job tab and the signed `closeDecl.refused`), any other part becomes a `line N: "<words>"` note (the signed `closeDecl.notes`). A stage left with no parts stays as a text stage the person judges at Accept. Rubric jobs only: a deterministic job keeps its reds. Web-source (`guard`) parts, a missing source and a second fact list stay red as before. Test-proven on the real round-4 declarations and replayed at $0 over all 25 saved drafts; not seen live.

- **The person picks how a `~` rule is counted (R10 = fwdloop M10 am16-am21, ported at v0.29.0).** bareguard `^0.31.0`. A rubric part now accepts the five text checks fwd offers beyond bareloop's own (`nonEmpty`, `listItems`, `sectionOrder`, `mustCarry`, `blockLines`), through the same mapping to bareguard, each with one plain sentence. The drafter and its tool schema no longer write word/section/line/list-item/phrase checks. Instead ONE typed `suggest_checks` call (new `src/checkpick.js`, `src/checksuggest.js`; its price and answer are in `draft-log.jsonl`) suggests one check per `~` rule from bareguard's own list, code keeps it only if every rule, field, number and word is the guardrail's own (`keepOrDrop`; 9 of 9 wrong suggestions dropped in the $0 POC), and code asks in fwd's words (`Line n, guardrail "<rule>": I propose at most 80 words. ...` / `I can't check this. Your own words, or Not checked?`). A proposal does not count toward the 3-ask cap; the look's asks plus `I can't check this` asks do. The plan carries exactly the checks picked; every other settled rule is a Not checked row with its reason; the plan card shows `You picked` rows; each pick is a `check-pick` row in the draft log. New in `src/pickrecord.js`: a Revise or a Start over keeps every pick whose line words and rule words still match (`kept from last draft`; not asked, not counted, never sent to the call), a moved line keeps its pick on its new number, and editing an agreed `~` line asks once about the edited words. Revise now reopens the boxes with the `~` lines the answers added. Revise and Start over match fwdloop's M4e amendment 14 item 3: each draft has 2 revises ("2 revises left" / "1 revise left" beside the button); after the second the same button reads **Start over** (there is no separate Start over button), which reopens the boxes and gives the next draft 2 new revises; a third revise is refused at $0 (nothing ended, no model call). The count is the server's (`revisesLeft` on the session state, `revises.json` in the draft's folder, carried by `carryFrom` + `carryKind`), so a refresh keeps it. Each draft's record names its kind: the draft log gets a `draft-label` line (`revise 1`, `revise 2`, `start over`; a first draft none) and the Audit Draft group shows it as its first row and ahead of line 2. Test-proven on a scripted model; not seen on a live draft.

- **A line's fact checks and the person's agreed picks now stay together (R10 keep-both).** Before, a job line whose AI-drafted check was a fact (for example a phrase quoted from the page) lost the draft the moment the person's picks (`exactly 3 list items`, `at most 80 words`) were added to the same line. Now one step file `output/steps/<n>.json` holds both the `results` (the fact quotes) and the `text` (the words the picks limit), the worker is told so, and both are graded. Only the person's own picks may sit beside a fact: code records them in the signed close (`closeDecl.picks`, new, written by code, never by the drafter), and a drafter-written count, a quote check or a second step on that line stays refused, at the draft and again at signing and at run start. A fact line with a word-limit pick and no `text` at all is now red, not green. Test-proven and proven at $0 on the real refused drafts; not seen in a paid draft yet.
- **The plan card, the Job tab and the Audit's Draft group say who added each check.** `[agent]` marks a check the AI drafted and `[you picked]` one of the person's agreed picks (like fwdloop's `[added]`); the existing "You picked" row stays. The draft log gets a `draft-checks` line and the Audit's Draft group lists each draft's checks with the marks. Phone width not checked.

- **A counted `~` rule now has one owner: code and the person's pick (R10, matches fwdloop M10 am22 and am24).** Test-proven; not seen live. Paid round 4 failed 5 of 10 drafts because the page look, the pick offer and the drafter each touched "exactly 3 bullets" or "under 80 words" and disagreed. Now: (1) the page look no longer asks "I can't check this on the page" or "I read it as" about a count rule (words, list items or lines, sections); it is asked once, as a pick, and the look's own facts stay. (2) Before the plan is checked, code removes any count check the drafter wrote on a line the person picked for (word, line, list, section checks and claim counts), and any fact part's `count` that repeats a picked number; the fact itself stays, and the person's picks are the only counts left. (3) When the suggestion call offers nothing for a count rule, code proposes the check its own readers name ("I propose exactly 3 list items"), so a count rule is never told "I can't check this"; a rule that names two different counts, a range, or only a section count is not guessed.

- **A job can read a ticket through the person's own MCP server (MCP + tickets, R2a).** Four optional signed job fields: `mcp {server, tools}`, `flowType` (`plain`|`mcp`|`tickets`), `ticketFilter {priority, labels}` and `ticketWatch` (`state`|`labels`); an absent key keeps every old spec's hash (pinned on a real existing spec), a changed `mcp`/`flowType`/`ticketFilter` changes the workflow key, and `assembleSpec` refuses a draft that carries any of them. A rubric or plain-folder job whose Inputs line is a GitHub issues address reads one ticket at run start through `issue_read` (`run-u --spec ... --ticket <n>`; `--anyway` is accepted and inert until the filter exists): the server starts with `PATH` and `HOME` only, only the signed tools exist for it, and the reply is frozen as the run's input with `mcp`, `ticket` and `masked` on its manifest row. A secret in a ticket is masked with the one inventory before the sha, never refused (page inputs keep their refusal). Refusals (server or tool missing, remote server, locked key store, empty reply) are plain words at $0. New: `src/ticketmcp.js`, `src/ticketshape.js`, `src/ticket.js` (the source-neutral ticket shape and `readTicket`, MCP or page), `src/mcpsources.js` (server lookup across bare-agent's places and `config.json` `mcpPaths`; its Settings tab comes later). Not yet: the filter that skips a ticket, the `new-ticket` trigger, step-level MCP tools. Test-proven against a fake MCP server; the real-GitHub read is the R0 check.
- **A job on a code repository can read a ticket too (MCP + tickets, R2b).** At run start the ticket is read through the MCP, masked before the sha, and frozen to `<worktree>/.bareloop-input/<label>.txt`, hidden by git's private exclude (the common git dir's `info/exclude`, never the tracked `.gitignore`): it is not in `git status`, not in the final work-branch commit, and the cold reset keeps it. The worker can read it; a write or edit there is denied by the gate; the close never reads or names it. The run's record is the spine's `job-start` `ticket` field (metadata and sha only, never the text). `proveInputFiles` proves a repo job's ticket line at $0 (server in the person's config, `issue_read` signed, one ticket address). A repo that already tracks `.bareloop-input` is refused at $0. The "not available yet" refusal is gone. Not yet: pull-request jobs (piece 12), the filter.
- **A plan step can call the job's signed MCP tools (MCP + tickets, R2c).** A step may carry `mcpTools`, a subset of the job's signed `mcp.tools`: `validatePlan` reds a name outside the list (`verb-escape`), `mcpTools` on a job with no MCP server, and a generic MCP job (`flowType: 'mcp'`) with no step that calls one of its tools; a Tickets job's own `issue_read`/`list_issues` need no step. The planner prompt carries the rule, the legal values and a legal example for a job that has an `mcp` block (a plain job's prompt is unchanged). At run time a step with `mcpTools` starts the person's MCP server once (PATH+HOME only, start folder = home, exactly those tools), gives the worker the granted `<server>_<tool>` tools beside its verbs and closes the server after the step's last try, green or red (no orphan child). Such a step, and only such a step, also gets a bareguard `tools.allowlist` of its granted verbs' action types plus the signed tool names, so an unsigned tool is denied by name; the worker's system prompt gains one line naming exactly the granted tools. Every tool reply is masked with the one secret inventory before the model sees it (a planted `ghp_` token is not copied into the tree, the audit, the carry memo or any record). A server that is not configured, will not start or lacks a signed tool stops the step at $0 in plain words. Test-proven with a fake server and the real gate; not yet seen live. `step-start` records `mcpTools`.

- **A run can check out a pull request's code into its worktree (MCP + tickets, piece 12).** New `src/prcheckout.js`: at run start, before the seed is read and the work branch made, the run's own worktree is moved to the PR's head commit with plain git (never the MCP): the remote that names the PR's `owner/repo` is asked for `refs/pull/<n>/head` into a private `refs/bareloop/pr-<n>`, the fetched sha must equal the frozen record's `head.sha` (read through one accessor), and the worktree is checked out detached there. The seed, `source.json` (`prHead`, `prNumber`, `prBase`) and the spine's `job-start` `pr` follow; the tracked-at-seed guard follows the PR, not the person's HEAD. The run never pushes (a subcommand allowlist, hooks off, the push address overridden, a grep test over `src/`), takes no password from a remote's address, and uses the person's own git auth with the provider keys stripped from the child's env (`HOME` and `SSH_AUTH_SOCK` kept). Refusals are plain words at $0 (no matching remote, git could not fetch, took longer than the 120 s deadline, no head to fetch, the PR changed, not a PR address); a resume checks that the PR head is still in the branch. A green run removes the private ref with its worktree. Proven at $0 on a real same-repo PR and a real fork PR, and in tests against a local bare repo. The PR reader below makes it reachable; the paid PR run is not done.

- **A ticket line can be a pull requests list, and a PR job checks out the PR (MCP + tickets, the PR reader).** `parseTicketList` reads `https://github.com/<owner>/<repo>/pulls` beside the issues page (`kind: 'pull'|'issue'`, one parser; a pull's address is `/pull/<n>`). A pulls row is read with `pull_request_read {method:'get', owner, repo, pullNumber}` (the real GitHub server's tool, measured 2026-11-04; the only PR tool name hardcoded), masked before the sha like a ticket, with the same refusals in plain words naming `pull_request_read` (not signed: refused at $0 by `proveInputFiles`; not offered: the person's server needs the `pull_requests` toolset). A repo job's frozen PR also supplies piece 12's door (`ctx.pr = {url, record, reread}`: `record` is the parsed masked reply carrying `head.sha` and `base`, `reread` one fresh read), so a real `--ticket <n>` run checks the PR head out; a rubric or plain-folder job with a pulls line freezes the PR text only. A pulls list is not offered to the `new-ticket` look. Tested with a fake server answering with the real reply's keys and a local bare repo serving `refs/pull/1/head`, on the real engine. Not yet run live end to end.

- **Settings > MCP tab (MCP + tickets, R3).** A third Settings tab, "Path and MCP", on the Providers markup: the four places bare-agent reads plus paths you add (`+ add a path`, stored absolute in `config.json` `mcpPaths`), first name wins (a shadowed one reads "same name as above, not used"), a remote server listed but not usable. `check tools` (press only) starts that one server with `PATH` and `HOME` and lists its tools with read-only hints; each press appends one line to `mcp-checks.jsonl` (names and hints, never an env value or a command). Each tool shows how many runs used it (from `source.json` ticket reads, a repo job's `job-start`, and gate-audit step calls). Four routes behind the human-click guard: `GET /api/settings/mcp`, `POST .../mcp-check`, `.../mcp-path`, `.../mcp-path-remove`. bareloop never edits your MCP config and never shows a command or key. `mcpPaths` now refuses a line break and over 500 characters. Tests read an injected fixture home, never the real `~` (`mcpHome`).

- **The New job card has Flow type and MCP, and a by-hand Ticket box (MCP + tickets, R4).** Two controls after Inputs: `Flow type` (`plain` | `MCP` | `Tickets MCP`, fwd's words) and `MCP` (a server from Settings > MCP's list; a `manage in Settings > MCP` link). Both are set into the signed spec by CODE (`resolveFlowCard`, `signFlow`; `src/mcppick.js`, borrowed from fwd's `mcp-pick.js`): the job gets EVERY tool of that MCP's newest successful `check tools` (write tools included, none dropped), never a pick by the planner or by typed names. An MCP nobody has checked is refused before any session with "press check tools in Settings > MCP first"; a remote or unlisted one is refused by name; Tickets MCP also needs a GitHub issues or pulls address as an Inputs line. A `plain` card writes NO `flowType`/`mcp` key, so every old job, bridge and workflow key keeps its hash (a real archived spec is pinned). Flow type and MCP are job boxes: a changed one is a changed job, so Reuse drafts a new workflow under a new name; unchanged still reuses the signed plan with no drafting. Reuse opens filled with the job's Flow type and MCP; a schedule card and a resume lock them. The Job tab gains an `MCP` row (flow type in the card's words, server, each signed tool, and a ticket filter / watched fields when the spec has them). **By-hand Tickets run (a divergence from fwd):** fwd's by-hand run takes the newest ticket not yet run, which needs the ticket look and the schedule's ledger (not built here), so the card has a `Ticket` box for Tickets MCP only: the number to read, checked with `ticketNumberOf` (the one reader `--ticket` also uses; digits, 1 to 9,999,999,999), per run and never signed; the panel passes it as `run-u --ticket <n>`; a Tickets job without one, a bad one, or a number on any other job is refused in plain words before any session. **No export for a job that uses an MCP:** `bareloop export` and the export list refuse it ("<run> uses an MCP (<server>), and a job that uses an MCP cannot be exported"). The planner prompt gains one sentence for an MCP job: the server and tool list were set by the program and the plan has no field for them. `ticketFilter` is not offered to the planner yet (the filter arrives with R5). Tests: `tests/flowtype-*.test.js` (pick incl. the real-press POC, card, run, reuse, page, export, drafter) and a fake MCP with write tools; no browser tests.
- **The Ticket box says what it takes.** A one-line hint under it, `leave blank for the newest ticket this job has not run, or type its number, like 7` (R6; it first read `the issue number, like 7`), shown only for Tickets MCP (it sits inside the Ticket field), because the box takes plain digits and `#7` or a link was refused with no hint.

- **A Tickets job can skip a ticket at run start (MCP + tickets, R5).** The job's signed `ticketFilter` (priority `P0`-`P3`, label names) and the ticket's state are read by code (`src/ticketlabels.js`, fwd's `decideTicket` as is): a closed ticket always skips, a priority or label miss skips, a label on another scale or text that is not readable as fields is UNSURE and runs. A skip happens after the ticket is frozen and before any worker or model call: one `settled` event (`reason: 'skipped'`, plain words, $0, complete) on the already-listed row frees the monthly claim, no spine, no learnings or credit row, exit 0; `--anyway` runs the ticket regardless. The panel wears a new status `skipped`, sign `[–]`, grey, terminal, not in Needs you, with the words from code (`priority P3, not P1`, `the ticket is closed`, `no P1 label on the ticket`, `label bug not on the ticket`). The drafter of a Tickets job is told the rule (a job line naming a priority or a label must get a `ticketFilter`, with a legal example in the prompt and in every red) and may propose one; the person signs it; the plan card and the Job tab say it in code-owned words. `src/ticketfilter.js` is the one reader of a legal filter, shared by the signed spec and the drafter's proposal. The label reader was run on the newest ~150 issues each of three public repos (kubernetes/kubernetes, grpc/grpc, microsoft/vscode): no crash, the off-scale path reached on real data, closed always skips. Whether a real model emits the filter is the paid drafter POC, not yet run.

- **A Tickets job's confirm turn no longer asks which ticket or its priority (F285).** In a paid POC the confirm turn stopped on "Which ticket is this job for, and what is its priority?" in 5 of 10 drafts. A Tickets job's confirm prompt and drafting prompt now say, in one set of words (`ticketPerRunFacts`, `src/ticketfilter.js`): the ticket is picked per run and never known at drafting, and a priority or label line is decided by code at run start through `ticketFilter`, so never ask. Plain and generic-MCP jobs' prompts are unchanged. Test-proven; the live retest is pending.

- **The drafter's ticket filter key is REQUIRED, not optional (F285 addendum).** A paid retest draft (e1) listed "only priority P1 tickets" under `refused` as decided by the filter but never emitted `ticketFilter`: the schema called the key "optional" while the prompt said MUST, and the refused duty was not tied to the key. The schema description now says REQUIRED when a job line names a priority or label, and the prompt says to list the line under `refused` AND add the `ticketFilter` ("the refused entry alone does not filter anything"). Words owned in `src/ticketfilter.js`. Test-proven; live retest pending.

- **A Tickets job can start on a new ticket (MCP + tickets, R6).** A new trigger kind `new-ticket` (`{kind, input}`) beside `new-file`: the schedule looks every 15 minutes at $0 through the job's signed server and its signed `list_issues` (`src/triggertickets.js`, fwd's `lookTickets` from v0.29.0), newest first, stopping at a seen number, and queues one run per new ticket, oldest first. The first look is the starting point (a `baseline` row per ticket, nothing runs); a look that cannot read writes ONE `unreadable` row and never a baseline or "no new tickets". The server, list address and watched fields are read from the signed spec, never stored in the trigger; the same two sign clicks refuse, in plain words, a job that is not a Tickets MCP job, an Inputs line that is not an issues list, or a signed tool list without `list_issues`. The schedule card's When dropdown offers `When a new ticket arrives in <input>` only for such a job. A ticket fire leaves the signed spec unchanged and passes `--ticket <n>`. Looked at against real `microsoft/vscode` issues twice, seven minutes apart: the second look reported exactly the one new issue `gh api` showed.
- **A by-hand Tickets run with no ticket number takes the newest ticket it has not run (MCP + tickets, R6).** `run-u` with no `--ticket` (and the card with its Ticket box left blank) runs the schedule's look and takes the newest ticket above the highest number the job's runs already hold; the run list row now carries `ticket`. Nothing new or an unreadable list is one plain line at $0; a typed number still works. This is fwd's `newestUnrunTicket`; fwd removed its own ticket box in v0.28.0, bareloop keeps the typed box as the way to pick another ticket.

- **A schedule can be signed with the job on the New job card, and it waits for the job's first green run (MCP + tickets, R7, piece 9).** A `Schedule` row on the card (`By hand`, `When a new ticket arrives` for a Tickets MCP job, `Every day at HH:MM`; fwd's words and hints, served from the schedule words table) puts the trigger into the signed spec when the job is made, so the first run's hash covers it; a card with nothing picked writes no key and hashes as before (pinned on the real archived spec of run mv5bk400), and `workflowKey` is the same with and without it. Sign & run writes the schedule OFF beside the first run: nothing looks or fires while it waits, and the job's first real green turns it on (a skipped, red or `already-green` run never does; a rubric job turns it on at its honoured Accept, not the bare green). A ticket schedule keeps the ticket number that run read, so a ticket that came in during the wait runs once and the one the run read never runs again. The Run tab, Audit, Job tab and schedule card read `Schedule waiting for a green run` while it waits. A run that never started takes its waiting schedule back. The two-click schedule door is unchanged for jobs scheduled after their green.
- **"Run it anyway" while a ticket schedule is still off starts that ticket's run at once (MCP + tickets, R7, am3; start path only).** `door.startAnyway({job, number})` runs the job's signed spec by hand (`run-u --ticket N --anyway`, the job's normal cap, no review door, no schedule row); a skipped run never turns the schedule on, a green one does. The button and its route come with the Result grid (R8).
- **A Tickets job's Result tab is one grid, with Run it anyway (MCP + tickets, R8: pieces 4 and 10, hamr-signed mockup 2026-11-07, hamr's ruling 2026-11-08).** For a job where a run read a ticket the Result tab shows ONE grid INSTEAD of the five generic boxes: fold rows Needs you / Stopped / Passed / Skipped, a stats line, a schedule line, one row per run (`#<n> · <title>`; columns steps done, the close's checks, cost, time), the run you came from opened for you (ticket link, why it stopped or what changed with the last diff, the checks, the work branch as text, the door buttons only while that run waits for you, the run id that opens it). Borrowed from fwdloop's tag v0.29.0 (`src/panel/tickets.js`, `src/panel/jobgrid.js`, the `tg-` page code), adapted: the bucket is the run's key in the one status table (`GROUP_OF`), money is `panelMoney2` and honours `spendComplete` (`at least`, never `$0.00` for unknown), and an opened row's facts come from the generic payload owner (`genericResultOf`, which now also says why the run ended: `endedWords`). New `GET /api/runs/:runid/grid`. A skipped ticket gets `Run it anyway`: a reason box (blank starts nothing), `POST /api/author/ticket-anyway {job, ticket, reason}` behind the token + Origin/Host guard; with the schedule still off it starts that ticket's run at once by hand (`--ticket N --anyway`), with it on it writes one `arrived` row (`reason`, `anyway: true`) and the scheduler starts it with `--anyway`. Plain, MCP and rubric non-ticket jobs keep their Result unchanged. Checked on the two real ticket jobs in the archive ($0): grid count = run-list rows for the job, the money line = the sum honouring `spendComplete`. Fail-first: the grid data suite red with the module absent, the anyway suite 5 of 6 red on the old code, the page suite 12 of 12 red on the old page; 27 mutants, 25 killed first, 2 got tests and died. Phone width and hamr's click-through are still owed.
- **R8 fixes (hamr's "go" 2026-11-08): a stopped ticket row no longer contradicts itself, and Run it anyway works with no schedule (am3).** A run the outer close never reached (a strike-ladder cap-halt) read `checks said no` in its header but `?` in the grid cell and "the close did not run any check for this run" in its opened row: the Result `checks` now fall back to the checks the steps ran, through the Audit grid's own data (each check's last graded try, `(tried N times)`; no figure is invented, the in-loop record has none), and a run with an outer close keeps its close's stages exactly. "Run it anyway" on a job with no ticket schedule used to refuse ("has no ticket schedule... Nothing started."): it now starts that ticket's run at once from the skipped run's own saved signed job, through the one starter's by-hand path (`--ticket N --anyway`, no review door, the job's cap, no row); a skipped run with no readable signed job is refused in words naming why. Fail-first on the real stopped run's spine and a recorded spawn (no paid run).
- **A check row on the generic Result tab is two lined-up columns (hamr's pick, 2026-11-08).** The question on the left, a number column (left-aligned, blank when a check has no number), then the sign column (the status dot and word) rightmost, so every sign sits at the same x; at phone width the number drops under the question and the sign stays at the right. The Run tab's per-check rows are the Audit grid's cells, a different structure, so only the Result tab changed.
- **Every ended job has a Result tab, not only rubric jobs (R7b item 4, hamr-signed mockup 2026-11-07).** A non-rubric run that ended, green or failed, gets five boxes: the job (what it was asked, where it may change files), what changed (read from the spine's `attempt-diff` records, so it survives a deleted branch: file count, paths, `+A −D` over K edits, the LAST edit's diff with the record's own cut count, a fold of every edit, a line saying the run stayed inside the fence), the checks (the close's own stages in the existing question words with the status table's `passed`/`failed` word and the number each read, plus a fold of the close's notes), the work (branch, final commit, made-from, the repo and the `git merge`/`git branch -D` lines as text, shown only while the branch still exists), and the run (spent with the honest "at least" floor words, time, steps and replans; the Accept / Rerun / Pause card is the rubric tab's own, only at the Accept door). A ticket job adds a small `The ticket` box (`#n · title`, link). `GET /api/runs/:runid/result` gains the `kind: 'generic'` payload for those runs; `hasResult` and the route share one `resultKindOf`. A rubric job's tab and `/result` payload are unchanged (pinned to the old output in tests). Not shown: a run that died with no `job-end`. Fail-first tests `tests/result-tab-{data,page}.test.js` on real archived spines (`tests/fixtures/result-tab`); phone width unchecked.

### Fixed

- **A page job's drafter is now offered the same labels the draft gate accepts (R10, paid round 5, `rubric-fact-label-off-list`).** Seen live as a leaning: 0 rubric-fact-label-off-list tries in 20 drafts of paid round 6 (one model). The drafter was told "pick a label ONLY from this list" from the code-made label scan (`"] -"`, `"## ["`) while the gate proved a label against what the page-word map kept, so a label picked from the first was refused by the second (drafts 11 and 12; both still ended prepared after retries). For an input the page-word map read, the prompt now lists only the kept labels (or says none was kept: leave the label out); any other input keeps the code-made list. `labelListsFor` (src/factwords.js) is the one owner; the gate is unchanged, nothing was widened.
- **A rubric draft no longer dies on two fact lists the AI could not merge (R10).** A look fact that carries a `~` rule (the section words) and a line-level fact (the release heading) were written as two fact parts on one line, which is refused; three drafts in a row did it and the draft stopped. The drafter is now told that such a fact goes inside the line's one fact part, and that a count the person picked is a pick, not a `count` on the fact part. The refusal itself still stands, but the note sent back to the AI now carries a legal example of one part holding two facts (checked against the real validator in a test); the person's stop text stays plain words. Test-proven on the real refused declaration; not seen on a live draft.
- **A `~` rule that is a count now always reaches the person's pick (R10).** A rule like "exactly 3 bullets" or "under 80 words" (words, list items or lines, sections) was sometimes lost: when the page look had tied a page fact to it, or had put it under Not checked, the check offer skipped it, and the look asked "I can't check this on the page. Drop it?" about a count the checker can in fact check (paid round 2, drafts 4 and 5). Code now reads the rule's own words (`isCountable` in `src/checkpick.js`) and always offers it; the look's fact stays beside the pick, and the look's "can't check" ask no longer fires for it. A rule that is not a count behaves as before.

- **A run refused before it started, or skipped, now has its [Reuse workflow] button.** Its Run page showed only the ending words and never drew the action row, so R9's Sign & run for a run that never ran its plan had no caller from the run page. The server marks such a run `reuseOffered` (same rule as `neverRanPlan`: no log, settled at exactly $0), and the page draws the one `renderRunActions` row under the words (the rest of the run content stays hidden). A refusal that spent money has no signed plan to sign and gets no button. Other buttons follow the server's detail as before (a refused run shows `Schedule run` when the server says so).
- **A signed write fence can no longer name the frozen-ticket folder.** A `writeScope` naming `.bareloop-input` (e.g. `.bareloop-input/**`) is refused at validation like `.git` and `node_modules`, so a worker can never be allowed to write the ticket it was given; the folder name has one spelling, shared from `src/worktree.js`.
- **A ticket job's grid names a run that read no ticket `run-N · <why>` and draws empty cells as the grey dash (hamr, 2026-11-08, live).** A run refused before start (the key store was locked) or skipped for "nothing new" showed its internal run id and `?` / `unknown` cells. The row is now named by the panel's own run number plus the Runs list's own ending words (`run-3 · Nothing new: no ticket newer than #17 has come in. ...`; one wording owner, `endedLine`), a cell with no data (steps, checks, time, an unknown cost) is the grey `—`, and a recorded `$0.00` stays. A row with a ticket keeps `#14`. The run id shows only in the opened row's command text. Tested on the two real rows copied from the panel's run list (`tests/fixtures/ticket-grid/r7-sched-refused.jsonl`).

- **The launcher `6 update` no longer hands your shell's keys to npm.** `npm install -g bareloop@latest` now runs with the same credential-stripped environment as bareloop's own `npm ci`; the panel launch still gets its keys.

- **Ticket fixes (MCP + tickets R9, ported from fwd M13 p7).** Tickets that arrive at the same instant queue in number order (`#9` before `#10`; `src/natural.js` is the one natural compare). A ticket look that could not read (a locked pass, a server error) shows ONE red line on the Run tab's SCHEDULE row and NEXT naming the cause, until a later look reads. A run the ticket filter was unsure about (a label on another scale, two priorities, unreadable fields; the ticket ran) records why on its `job-start` (`ticketFilter.unsure`) and its grid row wears a grey `unsure` mark, with "the filter was unsure about this ticket" when opened. Reuse workflow on a run that ended before its first step at $0 (`refused before start`, or a skipped ticket), job unchanged, signs and goes with the signed job instead of a paid redraft; a red run that ran a step still drafts. The ticket drafting prompt says a step reading the frozen ticket still lists `read` in its tools (F122).
- **The drafting log keeps each answered call's raw answer.** `draft-log.jsonl` `call` lines of the draft, confirm and scout calls now carry `raw` (secret-masked and capped at 8000 bytes by the one `scrubRaw`), so an unusable draft try can be read afterwards; before, only the page-map call did. A run refused before its first step takes back the empty run folder it had made (its row stays listed).

### Changed

- **The New job card has no Ticket box (R7b 1, fwd v0.28.0).** A by-hand Tickets run always takes the newest ticket the job has not run (`src/ticketnext.js`); a typed number invited the person to put it in Destination (F287). `run-u --ticket N` stays on the CLI (the scheduler and "Run it anyway" use it).
- **A repo job's Destination must exist in the repo (R7b 2).** Every piece of a repo Destination (folder, file, or a glob under a real folder; `.` is the repo root) must be in the repo's committed tree, else the start is refused at $0 in plain words ("Destination `7` is not a folder or file in this repo. Type the folder that holds the files the job should change, like src/."). It is the ONE Destination check, so the card, Reuse, the schedule clicks and a scheduled fire all use it. Plain-folder jobs are unchanged.
- **A refused newest-ticket look is a visible run (R7b 5, 6).** When `run-u` cannot look up the newest ticket (a locked pass, an unreadable list, nothing new) the run is now listed and settled at $0 with the plain words (Runs list and Ended block), like a refused page fetch; before, it exited with no row and the panel showed nothing. The words no longer point at the removed Ticket box: "The newest ticket could not be looked up. The reason: ... Fix that, then start the job again."
- **The drafter points when a job line's file lies outside Destination (R7b 3; `src/destpoint.js`).** For a repo job, before drafting, one small paid call names the job line, the file (copied from that line) and the folder that holds it. Code checks the line is a job line, the path stands in that line's own words, the file is in the repo's committed tree, the folder is its parent and the file is outside Destination; only then it asks ONE typed question in the chat (words owned by code, like the fit check's "go on"): `Line 1 needs src/sum.js changed, but Destination is docs/, so the job could not change it. Set Destination to src/? Type yes to set it, or no to keep it as it is.` yes sets the session's fence and its card Destination (the page re-fills the box); no goes on unchanged. A made-up file or a malformed reply asks nothing; a call that does not finish asks nothing and drafting goes on.
- **A by-hand Tickets session looks for a new ticket at Start (R7b rulings, runs mw6skdyk and mw6u5794).** At $0, before any session, copy, draft or model call, the card's start (and Reuse workflow on a Tickets job) asks the one newest-unrun reader (`src/ticketnext.js`). Nothing new refuses in the card's one error line: `No new ticket since #17. Nothing to run. Nothing spent.`; a look that cannot read (a locked pass) refuses with its own cause words and `Nothing spent.` No session, no draft, no run row. A scheduled fire carries its ticket and never looks.
- **"Nothing new" at run start is a quiet skip, not a failure.** If it still happens there (a race with a scheduled run) the run settles as `skipped` (grey `[–]`, not in Needs you), words `No new ticket since #17. Nothing to run. Nothing spent.`, exit 0. A look that cannot read stays a refusal (`[✗]`, it is a fault).
- **A run that ended before it started shows its signed job.** The Job tab of a refused or skipped run (listed row, no spine file) reads `resolved-spec.json` from the run's session folder through the same renderer; before, it was blank.
- **litectx `^0.41.0`; the index is built at the start of every run, and the run log says what happened.** litectx 0.41 makes `index.db` lazy, so a run that was granted no ctx tool no longer leaves an empty `.litectx` db and, before this, never had the index the carry memo's function ranges and the first-read map read. Run start now indexes every run, the per-ask refresh runs on every step and fix ask, an index failure is recorded and the run goes on without ranges, and one `ctx-index` spine record (indexed, files, ms, error) is written per run. The worker is told nothing new. The first-read map skips with `no-index` when `lc.indexed` is false.

## [0.54.1] - 2026-11-04

### Fixed

- **The review door's held line no longer says a rubric green earns no learning credit.** A rubric run's lessons count at run end (PRD v1.112); only reuse/bridge credit waits for Accept, so `src/u-readout.js` now says "NO reuse credit until you accept it", and `bareloop.context.md` says the same in its two places. The same wording is fixed where Accept's release is described elsewhere: the door's Accept line (`src/u-readout.js`), the run-u HELD line (`src/userrun.js`), the `bridges.js`/`reuse.js` door comments, and the tests pinning them. Also, the learn-ledger climb test's failure message no longer quotes a time figure.
- **The step a money or time cap escalated reads capped, not failed.** A run that ended capped left its last step's card at `failed` because that step's own `step-end` says `escalated` and carries no stop reason (real spines msi0w2i5 and msx87qqs: the cap's escalation lands just before the step-end). `src/panel/server.js` now gives the run's LAST step part the cap word where the run's verdict is known, and only when that step's own escalation was the cap: a wall-halt reads time cap, a money cap-halt reads money cap (the replay part now carries its `tripped` escalation, with `ladder` when its strike limit ended it). A step its own strike limit escalated stays failed even if the run then ended on the cap (the ladder's stop is also category `cap-halt`, real spine u-mshcpdg4), and so does an earlier escalated step.
- **`climb` and `foldCards` no longer compare card pairs already in one family.** Same families, levels and groups (checked identical against the old code on 4,000 random ledgers for `climb`, and on 4,300 random and real-shaped card sets for `foldCards`); 2,000 same-lesson rows take about 60 ms instead of about 400 ms, which removes the load flake in `tests/learn-ledger.test.js`. `tests/launcher-stop-deadline.test.js` now uses a fake clock through a new optional `clock` dep of the launcher (default `performance.now`, no change for real callers), so load can no longer flip it.

## [0.54.0] - 2026-11-03

### Added

- **A worker that ends a try in text without writing is nudged once (F282).** When a writeable step's (or the fix loop's) ask finishes with text and the gate audit holds no allowed write or edit for it, the same conversation is continued once with one fixed message (`TEXT_ONLY_NUDGE`: "You ended without writing any file. Make the change now with your write or edit tool; do not reply in text."). The nudge round is inside the same try, metered like every other round, and honours the money cap, the wall clock, Stop and the round limit; read-only steps are never nudged and nothing is forced (no `toolChoice`). A new spine record `worker-text-only` stores the worker's last text (secret-masked, up to 2,000 characters, `truncated`) with `nudged` and `nudgeWrote`; the Audit marks a nudged try "nudged" in its grid header. Test-proven only; not seen live.
- **An always-on guard can cover a job line (F281).** A drafted close may list `guardLines: [{guard, lines}]` beside its stages, so a job line the mandatory guards fully do (for example "fix the cause in src/, no suppression comments") needs no duplicate stage and no refusal; the validator checks the link names a real guard and real lines, the drafter is told the guards exist and shown a legal example, and the plan card shows "check - always-on: <guard>" under the line. Specs without the field are unchanged.
- **The Audit shows the memo and the learnings where they were passed (F274).** The `carry-note` spine record now carries the memo text itself (secret-masked, up to 12,000 characters per ask), and the Audit tab shows it as a closed fold "Memory this worker got" under the part and try that received it; the learnings the planner got show as a fold on the drafting/plan part and the first replan part. The bottom "What the planner was told" box is gone (no text shown twice). Runs from before this change read "not saved (older run)". Matched by recorded phase, iteration and spine order, never by timestamp.
- **bare-agent `^0.59.0` bad-call handling (BA-29; F265, F266, F267).** The worker Loop turns on `checkArgs` (an object where a string was declared is refused before the tool runs, with the corrected hint). A new spine record `worker-bad-calls` names each bad call from bare-agent's structured `badCalls`/`cutOff` (kind, tool, param, expected, got, size, `hasAppend`, round); `worker-malformed-tool-call` is no longer lost on a round cut at the output cap. The next attempt's note says what was cut or refused (write in parts with `append`, decide sooner when reasoning dominates, send JSON as text). Test-proven only; not seen live.
- **`pairEditGrant` (F271, B2 safety net).** A plan step granting `write` without `edit` is paired with `edit` by code at the draft, replan and resume sites, only when the signed ceiling offers `edit` and never for a rubric step-file step. Internal (not exported). Test-proven, including the three live gutting plans as a fixture; not seen live.

- **BA-30 `shrinkGuard` on every worker (F272, F276).** A whole-file `write` that would cut a file tracked at the seed to under half its size (and at least 2 KB) is refused with the file unchanged, and the worker is told to use `edit`, `append:true` or `content:''`. "Tracked at seed" is the files at HEAD at the start of the leg, read from the worker tree for every job (command, declared or rubric close), compared in real-path form (a symlinked parent or root cannot launder a path); a file the worker creates later is not guarded; a resumed leg counts what earlier legs committed as tracked. The authoring scout has no write tool and takes no guard.

### Changed

- **`seedListing` reads `git ls-tree -z`** so file names with non-ASCII bytes list as themselves, not C-quoted (F276).
- **Planner and persona wording (F271, B).** `EXIT_EXAMPLE` now teaches the read-only look-around step shape (tools read, grep with an `artifact-written` exit on an existing file); the two persona lines say "the file-changing tool you were given" instead of "the write tool", a tool a look-around step does not hold. Drafter-only POC (prereg `docs/logs/PLANWORDING-PREREG.md`): a leaning, 7 drafts per arm.
- **Gate audit write/edit rows record `valueType` and UTF-8 `bytes`** (F267): an object content no longer reads as 15 bytes and non-ASCII text is no longer under-counted.
- **Plain panel words for a stuck refused-argument loop**: the Ended block names what the model did instead of "(code: interpreter-red)"; the terminal outcome is unchanged (the escalation record gains `badCall`).
- **Panel caption looks, carried from fwdloop (hamr's request).** Chat job card field captions are accent pills (no left bar); the `[n]` numbers are gone from both tab rows; field captions elsewhere (global label, Settings money labels) are 12px bold accent, with checkbox/radio labels unchanged; the Runs tab section captions are colour bars with a count pill (Needs you amber, Running now teal, Scheduled blue, Jobs grey) and a divider between Jobs cards; the Run tab ENDED/NEXT/SCHEDULE labels and the Summary and Map captions are accent bold. Not carried (no such element here): the Ask door/evidence headings, the Result grid headings (the Result tab uses boxes). Look only; checked by screenshot at desktop width, not at phone width.
- **Run summary row labels are blue bold (hamr, 2026-11-03).** The `model:`, `steps:`, `why:`, `close:`, `tools:`, `calls:`, `checks:` and `cache:` labels in the Run tab SUMMARY box wear the accent colour and bold, like ENDED / NEXT / SCHEDULE; values unchanged. Scoped to the Run summary; the Import box keeps its faint labels. Look only.
- **Chat New job card pills say what is required (hamr, 2026-11-03; fwdloop 0ae68fb pattern).** A small grey `required` sits inside the caption pill of Job name, The job, Inputs, Destination and Cap $ — the five fields `validateJobCard` refuses when empty; Model, Check type and Time cap carry none. Look only.
- **Audit tab caption words are blue (hamr, 2026-11-03; fwdloop e637bb8).** In the Audit / logs tab the table header cells (check grid, Flat table, drafting, door and rounds tables), the `errors` and `rounds per try` captions, the `try N` labels in the errors list and the row labels of the schedule and learnings tables wear the accent colour (bold where they were not already). Scoped to `#audit-body`; values, the `[ +N more lines ]` buttons and the red/green marks are unchanged. Look only.
- **Runs tab search block is a light card (hamr, 2026-11-03; fwdloop V1).** The dashed line above search is gone; the "search also finds Scheduled" note (accent bold, SEARCH caption) and the search box sit together on one tinted card with rounded corners, the box has a 1px accent border and a focus ring. CSS only. Checked by screenshot at 1280 and 390 widths (no horizontal scroll), light and dark.
- **Audit grid shows what a worker was told as a `told in this run` row, like fwdloop (hamr, 2026-11-03; fwdloop 1574dcb).** In a step's or the fix loop's check grid, a row under the header has one `[ N lines ]` button per try that was handed the carry memo and a dash for a try that was not; a click opens the exact saved text under `errors` (8 lines, then `[ +N more lines ]`), a second click closes it. This replaces the per-try "Memory this worker got" folds in grids. A run with no saved memo text (older run) draws no row. The learnings stay a fold on the planner part (the planner, not a step try, is what gets them), so there is no `told from earlier runs` row. A try outside a grid (single-attempt step, the fix loop's cut-off try) keeps the old fold.
- bare-agent pin `^0.55.0` to `^0.59.0` (clean-install peers checked: bareguard 0.27.0 deduped).

## [0.53.0] - 2026-11-02

### Added

- **EXPERIMENTAL, default off: a first-read map (`readMap`, docs/logs/MAP-PREREG.md).** With the signed spec field `readMap: true`, the first `shell_read` of a 200+ line non-test file in an ask returns a map of its named parts (`symbol start-end`, openable with `ctx_get`) instead of file bytes; the second read of that path is today's read, and the file is never marked delivered by the map. No `ctx_get` in the step's grant, no index or no named chunk: today's read plus a report-only `read-map-skip` record. One report-only `read-map` spine record per map. Absent = off and byte-identical; the switch enters the signed hash only when present. Not proven: the pre-registered battery decides. Tested 2026-10-31: FAIL, stays off (F263).

### Changed

- **The carry memo is always on: no switch (hamr 2026-11-01).** The `carryNote` key in `config.json` is retired (ignored on read, dropped on any config write), a job spec's `handoffNote` is still accepted and hashed (old signed specs verify) but has no effect, and `runJob`/`runPlan` no longer take a `carryNote` option. A live OLD-vs-NEW check of the fold on one job found no regression (F264).
- **The handoff note is folded into the carry memo.** One block (the memo's files-read lines now carry the function line ranges, dropped first at the cap) (the switch this fold left behind, `carryNote`, was removed the next day: see above); a job spec's `handoffNote` is legacy; the `handoff-note` spine record is no longer written (old spines replay unchanged).

- **Seed note ON by default, part of the carry-over memory (`seedNote`, F262, docs/logs/SEEDGAP-PREREG.md).** The planner's first draft (its own block) and, through the carry memo's "Earlier failures (folded):" section labelled `at start`, every step and fix worker are told, read-only, what the job's own `count-not-worse` check said on the untouched tree ("At start, the job's own check said:" plus that stage's text, secret-masked). Absent = on; `seedNote: false` turns it off and is byte-identical to before; the switch enters the signed hash only when present, so old signed jobs get it with no re-sign. Result: on the big-file job 3 of 3 ON runs wrote to the culprit file vs 1 of 3 OFF (n=3, one job, one patient; carry note on in all six). The battery tested planner + first worker of step 1; the shipped delivery to workers is the memo (every worker; seen live once, run u-mvwok8nk, all 4 memos carried it).

- **The carry note is bigger and says more about failures (F261).** Its cap rises from 3,000 to 12,000 characters (7 of 8 notes in a live run were capped). Each try line now says how the try ended and what its check said ("Ran out of calls (24 of 24). Its check failed."; "Check not run." when no check ran). A new "Earlier failures (folded):" section, after "Earlier tries (folded):", carries each failed check's whole text (secrets masked, kept in `state.json` so a resume has it), folded by the learnings rule with the newest member shown; the last try's failure is left out only when that try failed (its retry prompt already carries it); a failure from a try that was later passed stays. Over the cap the order is files, searches, earlier tries, earlier failures (oldest group first), then diff hunks. The `carry-note` spine record's `sections` gains a `failures` count.

### Fixed

- **The carry note no longer says an earlier try's check passed when it failed or never ran.** A try's outcome was guessed from whether the NEXT prompt carried the retry marker, so a step's last red try followed by a replan or a new step (no marker) read "Its check passed." The engine now hands the store the check result it already knows (green, red, or unknown on an instrument fault) as each try is judged; a try with no result says "No check result was recorded for it." Note shape and the OFF path are unchanged.

## [0.52.0] - 2026-10-30

### Added

- **A carry note: each new step or fix worker is told what earlier workers of the run read, searched and changed (M1, F258).** Code writes it from the run's own record (facts only, never file content, never a worker's words, secrets masked): where earlier workers looked (files with times read and line ranges, listings and config reads counted not shown), what they searched and what it matched, the edits made in the run with their diff hunks taken from the working tree, how the last and earlier tries ended, and a "looked here, no fix made" mark on a file read 3 or more times in a try that ended red with no change. It is appended after the handoff note, capped at 3,000 characters with diffs cut LAST (files, then searches, then earlier tries, then hunks one edit at a time, oldest first), and its state lives in `<workdir>/.smoke/carry/state.json` so a resumed leg keeps it. One report-only `carry-note` spine record (counts only) per note. ON by default; `carryNote: false` in `config.json` gives today's behaviour exactly (the handoff note only). Tested live in 2 rounds, underpowered: a leaning, not proof (see FINDINGS F258). Library callers opt in with `runJob(..., { carryNote: true })`; the engine reads the config switch once per run, like `learningHints`.

### Security

- **A root `shell_grep` no longer reads the arbiter's books (F259, BG-3).** The loop gate judged a directory grep once, on the root path it named, so the walk read `.smoke/` (spine, attempt-diff), `gate-audit.jsonl` and `.litectx/` that a direct `shell_read` is denied. `bare-agent` is now `^0.55.0`, and the worker's and the authoring scout's shell tools are built with `canRead` (the gate's own `allows()` on the same read action, asked for every directory and file the walk would enter; a denied one is skipped) and `noFollowSymlinks: true`. One owner: `gatedShellOptions` in `src/tools.js`. Whole-call grep `timeout` (5000 ms default) now includes the walk.

### Changed

- **Settings > Providers: the model row you are typing in is highlighted, and every key starts folded.** While focus is inside a model row (tick box or the IN/OUT price boxes) the whole row takes the Runs list's selected look (`--rl-accent-bg-strong` fill and an `--accent` edge); hover keeps the faint fill. A key with ticked models no longer opens on first paint; the summary line shows while folded.
- **The Audit tab's fix loop and plan steps draw as a check grid (PRD v1.119).** Data first: each fix try now carries the failing check's own output lines (`reasons`), where it came from (`source`: the opening close or a fix try) and, for a try no close ended, what ended it (`stop`); the panel words them (`noVerdict`: "provider dropped (socket hang up), no check ran", "you stopped it, no check ran", "died, no check ran"). The rounds endpoint also serves a step's cut-off try. The Audit body: one grid per part (rows = the part's checks in declared order, columns = tries), an errors list under it (one row per red or verdict-less try, the last red try open on load, first 8 lines per open row), and the rounds folded per try; it replaces the boxed fix-attempt view, the stacked step try blocks and the step's single Round table (the `?all=1` endpoint stays). Fix and step tries carry their model-call count (`rounds`) for the fold label. A try no close ended reads `?` in the part header and the map chip as in its grid column; fix-part error lines drop their `close:` prefix and keep file paths; a rubric step's `output judged:` line returns, one faint line per try under the errors list.

## [0.51.0] - 2026-10-29

### Added

- **A handoff note: later workers are told which files earlier workers read (F253).** The next step or fix ask of a run (a retry of the same step too) gets a code-written map appended to its first prompt: one line per file an earlier ask read, with its line count and, from the LiteCtx index, its function names and line ranges. Capped at 8,000 characters (oldest paths dropped first, with a marker); arbiter books, `.git` and anything outside the job root are never named; scout and drafter prompts are unchanged. On by default; a signed spec's optional `handoffNote: false` turns it off (absent keeps the old hash). One report-only `handoff-note` spine record per note given. A resumed leg starts with an empty map.
- **An online/offline dot in the panel header, left of Settings.** When the panel's node process dies the open page used to look exactly like a live one; the Runs list read (already polled every 10 s) now paints a green "online" on any HTTP reply, even an error, and a red "offline" only when the read fails with no HTTP status. No new endpoint or timer. `getJSON` now tags its HTTP error with `.status` (message unchanged).

### Fixed

- **A page render error no longer paints the online dot offline.** If drawing the Runs list threw after the fetch had succeeded, the error fell into the same handler as a failed read and the header showed "offline" while the panel was up. The render now has its own guard that logs the error to the browser console; only a real fetch failure (no HTTP reply) paints offline.
- **A command check now names its own command in the panel (F256).** Every check that runs a command used to read "does the test suite pass?", so a whole-repo `npx tsc --noEmit --strict` check and the real test suite read the same question. It now quotes the signed command: `does "npm test" exit clean?`, `does "npx tsc --noEmit --strict" exit clean?`. A check with no command falls back to its own name, as before.
- **The drafter is told to count one file with scope, never a path in `lineMatch` or a region anchor, with an example (F255).** The author prompt's parser description now says: to count lines about one file or folder, keep `lineMatch` general (e.g. `error TS\d+`) and put the file or folder in `scope.includePrefixes`, because a path in `lineMatch` stops matching once that file is clean and the check becomes a broken instrument instead of reading zero; it shows one legal `count-not-worse` example. Prompt-only; the validator is unchanged. Proven in a $0.73 drafter POC (path-in-parser 8/10 before, 0/10 after), not yet in a live run.
- **The planner is told `exit` is required on every step, with a legal example (F254).** The plan prompt called `exit` "1..2 form checks" and never said every step needs one, and a redraft got only the validator's rule. The prompt now says `REQUIRED on EVERY step` and shows two legal `exit` shapes, and the missing-exit red carries the same example. On deepseek-flash first drafts refused 8 of 23 before and 1 of 24 after; plan-red 1 before, 0 after.
- **The read shim no longer tells a later attempt it already holds a file it never received.** Every `ask()` builds a fresh Loop with a fresh transcript, but the shim's delivered-ledger lived for the whole worker, so attempt 2 re-reading a file attempt 1 had fully received got "unchanged since you read it, you already hold all N bytes" about bytes its model never saw. The ledger now resets at the start of each `ask()` (not at `askFrom`, which continues the same transcript); the run-level MEMORY-CACHE counts are untouched. (F252)

## [0.50.0] - 2026-10-28

### Added

- **A date in a signed language and a decimal comma can be a fact (F249).** A `date` fact may sign `lang` (`en de fr es it pt nl`) and a `number` or `money` fact `decimal` (`","`); the page-word map may now name `date` and `number` and give `lang` / `decimal`, and is told a label must appear once on its page line and sit right before the value. A signed `lang` whose month names are not on the page, or a `decimal: ","` with no comma-decimal amount on the page, is left under Not checked with a plain reason.
- **A currency sign is filed by how the page writes it (F249).** A sign glued to the number (`29,99€`, `€399`) is read as a currency, a sign after a space (`29,99 €`) as a unit, and both when the page writes both, whichever box the AI listed it in; a sign legally in both boxes is no longer dropped as listed twice, and a sign listed twice whose page form needs one box says which box it kept.
- **A page-form fact's claim text is written as the quote spells the value (F249).** For a fact that signs `lang` or `decimal` the worker's value stays canonical (`2026-10-26`, `1057.65`, bareguard's typed binding) but the text bareguard scans for numbers is now the quote's own spelling (`26 October 2026`, `1.057,65`), taken from bareguard's evidence span, so a correct value is no longer red on "the number is not in the quote". Facts that sign neither are checked once, as before.
- **The "can it read" check follows the forms a price fact signs (F249).** For a money fact that signs `decimal: ","` the check now finds its candidate lines with the comma, the `.` or space thousands marks and a glued or spaced sign (`48,49€`, `UVP: 1.057,65 €`, `1 089€`), and hands the checker the canonical amount (`48.49`, `1057.65`, `1089`); before, `48,49` read as 4849 and a good page was left under Not checked. Grading is still bareguard's own.
- **A fact named "last updated" is no longer refused as a count (F249).** "One result is one record; ask for N results instead" fired on any name holding "last"; "last" followed directly by a word ending in "ed" ("last updated", "last modified") now passes. "last flight", "latest", "next" and every other counting name are refused as before.
- **A drafter that drops a fact's `lang` or `decimal` is refused at $0 (F249).** When the page look gave a fact a `lang` or `decimal`, the signed fact must sign the same value; otherwise validation reds with `the fact "released" must sign lang "de", as the page look found. Nothing spent.`, instead of signing an ISO-only date or a point-decimal that reds at run time.

### Changed

- **bareguard `^0.26.0` to `^0.27.0`.** Its page forms (a date in a signed language, a decimal comma, a currency sign glued after the number) are what the Added entries above build on; an existing signed spec reads as before.
- **barebrowse `^0.24.1` to `^0.25.0`.** A consent popup that shows 1-3 seconds after load is now closed on the first read of a page, so a page behind a late popup reads as the page. bareloop still asks for the same `act` read; barebrowse's new data mode is not used yet.
- **A money unit listed twice is refused in plain words.** Units that are the same once marks (`**`, `__`) and spaces are removed (`**pp**` and `pp`) now stop at the $0 signing pre-flight naming the fact and both units, instead of bareguard's raw error; bareloop's own partial copy of that rule is gone.

### Fixed

- **A page line with a very long run of digits no longer slows drafting.** The price-mark read, its trailing-mark trim and the comma-decimal page check are now linear (a 40,000-digit line took about 2 seconds, now milliseconds); what they return is unchanged.
- **A page that loads only its menus, or times out, is fetched up to 3 times.** A web address whose page came back as just the site's header and menus (seen on a Dell laptop page, fine on the next try) used to stop drafting at once. Now the whole fetch is tried again, with a fresh browser and a 3 second pause, up to 3 attempts in all; only a menus-only page or a timeout is retried (a refused address, a bot check, any other load error or an empty page stops on the first try). If all 3 fail the stop reads the same with "(tried 3 times)" added. One attempt still waits at most 90 seconds, so a page that keeps timing out can take about 4.5 minutes before it stops.
- **A money fact's decimal mark is picked by code from how the page writes its prices.** The mark comes from the amounts next to the fact's currency sign (a comma and two digits, like "1.058,47 €"), so a fact the page-map AI signed without a decimal, or with the wrong one, still reads (live: Dell de-de laptops).
- **Panel: a `~` rule line in "The job" box shows `~` in the gutter, as fwdloop does.** Numbering is unchanged.
- **A price form that reads no amount on the page is dropped before the same-value rule.** A unit such as "ohne MwSt." sitting alone on its own line has no amount next to it, so it is now dropped first and the form that does read ("€") is kept, instead of the whole price fact falling to Not checked (seen live on Dell de-de laptops).
- **A page that loads only its site menus is re-read on the same open page until it settles.** The page is read again every 2 seconds for up to 20 seconds before a try counts as failed. A failed fetch now records what each try saw (size, time, the first 300 characters, secret-masked) in the draft log.
- **A blank word in the AI's page answer is left out.** An empty or spaces-only entry in a fact's words, currencies or units names nothing; it is dropped when the answer is read, with no note, and a list left empty counts as absent. It no longer shows as `"" is not written on the page.`.
- **A `~` rule whose fact is checked no longer also shows under Not checked.** The blank unit above made the page-read note unreadable to the splitter, so a kept fact's word notes were listed as Not checked; they now sit under how the page was read. A rule whose fact really drops still shows under Not checked.

## [0.49.0] - 2026-10-26

### Added

- **A launcher `6 update` option (and `bareloop update`).** It asks npm for the newest bareloop only when you press it (nothing goes online at start or in the background). Newest: `You have the newest bareloop (X).` A newer one: `bareloop Y is out. You have X.` and `Update now? (y/n)`; `y` runs `npm install -g bareloop@latest` and says to pick 3 restart (from the menu) or to run `bareloop restart` (typed as `bareloop update`), `n` leaves it. The install gives up after 5 minutes: its npm child is ended and the same "The update did not finish" line shows. If npm cannot be reached: `Could not reach npm to check. Try again later.`

### Fixed

- **A page fetch's browser no longer outlives bareloop.** If bareloop is killed or crashes while reading a web address, the browser it started now exits with it (barebrowse 0.24.1; Firefox needs `setpriv`, Chromium needs nothing). Old leftover browser folders in `/tmp` are cleaned on the next fetch.
- **"yes, " in front of your own reading is no longer signed.** When a question about a `~` rule is answered "yes, check it as departure between 05:00 and 21:59", the rule now reads "check it as departure between 05:00 and 21:59". A leading "yes," or "agree:" (the word, then a comma or colon) is dropped from the signed `~` rule and the rest is kept word for word; any other start is kept whole; a bare "yes" or "agree" still accepts the reading, and a yes in the middle of a sentence is left alone. "yes, drop it" on a rule the page cannot check drops it. (F240)
- **Two money units that differ only in spaces are one unit.** Page rules now trim and collapse spaces in each listed unit (so "US dollars" and " US dollars" become one), and a spec that still carries such a pair is refused at no cost in bareloop's own words ("the units are not repeated") instead of by bareguard 0.26.
- **A time label the run cannot read is now Not checked (F236, F237).** A time fact is read against the page by the same checker the run uses before it is signed. If the page never shows a time right after the label (for example "Departure time" on a page that writes "Departure time:"), the fact is left out and shown under Not checked: `the page never shows a time right after "Departure time", so it is not checked.` It only catches a label that can never read; a label that reads a wrong time is kept and left to you at Accept.

### Changed

- **Menu numbers.** The panel line gains `6 update`; the job line is now `7 export   8 run   9 resume   10 history`. `5 install` with nothing to do now says `Already set up. This does not update bareloop. Pick 6 update for that.`
- **barebrowse `^0.21.0` to `^0.24.1`.** No change to how bareloop calls it.
- **bareguard `^0.25.1` to `^0.26.0`.** Its one break for bareloop is the money-unit rule above; the new table rules (`cells`, `table`, `diff`) are not used here.
- **Piped input never installs on `bareloop update`.** The rule was "no terminal never installs", but the command always had an asker, so `echo y | bareloop update` (or a pipe into the menu's `6`) ran `npm install -g`. When stdin is not a terminal it now prints `To update: npm install -g bareloop@latest` and exits 0.
- **"agree with the shown price" is no longer cut to "with the shown price".** The F240 lead-word strip first also took a bare space, then a hyphen or dash, as a separator, so it ate real words ("yes or no questions only" signed as "or no questions only", "yes-no questions only" as "no questions only"). Now only a leading `yes` or `agree` directly followed by a comma or colon is dropped from the signed `~` rule; any other start is kept whole.

## [0.48.0] - 2026-10-25

### Added

- **`bareloop restart`, and the panel's start time.** `restart` (menu item 3) is the existing stop (same open-drafts warning and ask; `--yes` skips it) then the existing start, on the port the panel had when it is free again, else the first free one; with no panel running it says so and just starts. `GET /api/whoami` now carries `startedAt`, and the header reads `panel running at http://127.0.0.1:4700 · started 10/24 21:40` (local time, the panel's own date style); `bareloop status` prints it too. An older panel that reports none shows nothing extra.
- **Export a green panel run by its name (hamr's ruling, 2026-10-25).** `bareloop export "my-job (run-3)" --out ./folder` turns a green run from the panel into a bundle: the run's own signed job, plus a record of the run built from what the run itself recorded (cost, time, rounds, saved plan). With no name it lists your green runs, numbered, and you pick one. A number it cannot read from the run is refused in words, never guessed. For now only repo jobs: a judged job, a page-link job and a plain-folder job are refused with "only repo jobs can be exported for now" and the reason. Each export adds one `exported` line to `runs.jsonl`, so `bareloop run "my-job (run-3)"` finds the bundle by name. The older `export <job.json> --registry <dir> --out <dir>` is unchanged. The panel's Run tab for a green repo run now shows the export command to copy beside the `git merge` text.
- **One menu.** Bare `bareloop` shows `panel: 1 start 2 stop 3 restart 4 status 5 install` and `jobs: 6 export 7 run 8 resume 9 history`. Each job command asks for what it needs (typed flags skip the question): export a numbered list then a folder; run a bundle (number, name or folder), a repo, then the money and time caps; resume a numbered list of stopped runs, then more money or time; history a bundle. An empty Enter on a required question asks once more; a second empty Enter ends that command with a plain line (exit 0).
- **A cap can be raised with your yes.** `bareloop run` and `run --resume` used to refuse a cap above the bundle's signed one (`envelope-widen`). They now show it back ("This raises the $ cap from $2 to $10.") and proceed only when you type `yes`; with no terminal it needs `--yes`, else it is refused before anything runs. The approval (who, old, new, when) is written to `runs/<runid>/approvals.jsonl` in the bundle and the history row. A resume still folds what the run already spent. Lowering a cap needs nothing.

### Changed

- **The Run tab's NEXT is one instruction per row.** A green repo run reads `in:` the repo, `keep the work:` `git merge …`, `throw it away:` `git branch -D …`, `reusable bundle:` `bareloop export "job (run-N)" --out <folder>` in two columns (muted labels), so a long command wraps under the command column. The two-step endings use the same shape with the panel's own names: `raise the cap:` Cap $ on the Chat card, `then:` press Resume; `raise the time:` Time cap (min) …; `resume:` press Resume, `or change the job:` press Reuse workflow; `fix the destination:` the Destination, `then:` press Reuse workflow. Single-instruction endings stay one line.
- **`bareloop run` commits a green.** The bundle runner left a green run's work uncommitted on its branch; it now commits it on the work branch (the same call the panel uses) and prints a `commit` line. The merge stays yours.
- **The first run of an unblessed bundle, typed at a terminal, is signed with a typed yes.** It shows the bundle hash and asks "Type yes to sign it:"; only `yes` proceeds, and the signing is written to the run's `approvals.jsonl`. With flags only, `--approve <hash>` is still how.
- **Export lists only runs it can take.** A run that was already green (no saved plan), a judged, page-link or folder job, or one with no signed job file is not listed; a number it cannot read is still refused at export, in words.
- **No line tells you to run `bareloop author` or `bareloop interview` any more** (they left the CLI). Messages name the panel's drafting or `scripts/run-author.mjs` / `scripts/run-interview.mjs`.
- **The bundle questions show what they ask about.** `history` and `run` list the last 10 bundles you know (exported ones plus any with `bareloop run` runs), newest first, numbered, each as run name + folder, then ask; older ones are reached by typing their run name or folder. `resume` lists the last 10 stopped runs the same way (older by run id or folder). With nothing to pick from they say so in one line ("No exported bundles yet. Export one with 6.") and end.
- **`q` leaves a job command.** Typing `q` (any case) at any job question (the number, bundle, folder, repo, model, `$` cap, time cap and the yes-to-sign questions of export, run, resume and history) ends that command with a plain "nothing chosen" line and exit 0, like a second empty Enter. It used to be taken as a bundle name or a wrong answer. A folder literally called `q` is still reachable as `./q`.
- **`bareloop run` asks for what is missing.** No bundle, repo or model typed: it asks (the model from the ones ticked in Settings, only when the bundle names none). A bundle can be named by the run name it was exported under.
- **`interview`, `author` and `runs backfill` are no longer commands; `replay` is `node scripts/run-replay.mjs`.** `run-u` still works by name (the panel starts runs with it) but is listed nowhere. `scripts/run-interview.mjs` and `scripts/run-author.mjs` are unchanged, and the interview's "run it now" offer starts the author script. The library functions the panel uses stay.
- **A bundle's money-halt hint no longer says the ceiling cannot be raised.** The resume line reads `--budget <more than $X, above $Y asks you to type yes>`.
- **`learningHints` is ON by default (hamr's ruling, 2026-10-24).** It shipped OFF behind a `config.json` setting; an absent setting now means ON, so the planner is handed cross-run learnings at the draft and first replan. `"learningHints": false` still turns it off; an unreadable config still reads OFF. The one owner is `learningHintsOn` in `src/learnstore.js`.

- **One record of a session's drafting spend, not two.** Each metered drafting call already wrote a `call` line to `draft-log.jsonl` AND rewrote `draft-spend.json` with the running total. The `call` line now also carries the drafting `provider` and `baseUrl`, `draft-spend.json` is no longer written, and the monthly limit and Money tab fold the log's call lines (same `tallyCalls` reader as the session) for a session that never became a run. A session folder left by the old shape (the file, no call lines) is still read from the file, so old money is not lost; a torn log line makes the figure an "at least". Call lines written before they carried the drafting identity take provider, baseUrl and model from the old file, so old drafting spend stays on its Money row.
- **One `run.log` per run folder.** Accept, Rerun, Pause and Resume each made a new `accept-<id>-<ms>.log` / `resume-<id>-<ms>.log` file; they now append to the folder's `run.log` (the one the first run already writes) under a header line `== <action> <runid> at <time> ==`. A refusal shows only its own action's lines. The `log` field in the reply is now that path. Folders that already hold the old per-action files are left as they are.
- **`bareloop start` on a silent taken port tells you how to find what holds it.** The stop line now reads "Port N is taken and not answering. To see what holds it: lsof -i :N. If it is a stuck bareloop, end it: kill <pid>" (the old advice, "stop it first", could not be followed: `bareloop stop` only finds a panel that answers).

### Fixed

- **`bareloop run --yes <bundle>` keeps the bundle, and a pipe is never asked a question.** `--yes` took the next word as its value, so the bundle vanished and the command asked "which bundle?", found none, and exited 0 with nothing run. `--yes` is now a plain switch. And when `bareloop` is run with input that is not a terminal (`</dev/null`, a pipe) and a required word is missing, you get the usage line and exit 1 instead of a question. The menu still reads its choices from a pipe (`echo q | bareloop`).
- **The Run tab offers "reusable bundle:" only for a run export will take, and the command pastes into a shell.** The row was shown for a run that was already green (no saved plan) and for judged repo jobs, which export then refuses; it now uses the same check export uses. The command ends `--out "./<job>-bundle"` (a real folder name you may change) instead of `--out <folder>`, which a shell reads as a redirect.
- **A broken learnings file is no longer the same as "no lessons yet" (hamr's ruling, 2026-10-24, copied from fwdloop).** An unreadable or wrong-version ledger made the planner's hint block silently empty and recorded nothing. The planner still gets nothing and the run still goes on, but the run's `learnings` spine record now carries `hintsError` (first line, secrets masked), and the Audit learnings box prints one plain line: "The learnings file could not be read, so no lessons were given: ..." with a red ✗ header mark instead of the green ✓ (✓ stays when lessons were handed). In the ✗ case the title reads "No lessons were given to the planner", and the shown line writes the home folder as `~` (the spine record keeps the full reason). Hints off still reads nothing and records nothing.

- **Lessons follow the workflow, not the signed hash (hamr's ruling, 2026-10-24).** Learnings decided "same job version" by the signed hash, which moves with the money cap, time cap, source, destination, inputs and model. A Reuse with a new cap therefore read none of the earlier lessons, and a Resume that raised the cap counted one run twice (a second ledger row). The version is now the workflow key (the rule Reuse already uses). Rows and holds carry a new `workflowKey` beside `specHash`; rows an older version wrote have none and still match any version. Signing, approvals and bridges are unchanged.

## [0.47.1] - 2026-10-24

### Fixed

- **The launcher no longer calls a loaded panel "not running".** The `GET /api/whoami` probe gave each port 300 ms; under machine load a live panel answered in 0.8 s, so `bareloop status` printed "panel not running" while it was up and `start` would have started a second one. Each port now gets 2000 ms per probe (all ports are still asked in parallel; a closed port refuses at once, so a quiet machine is as fast as before), and `start` waits about 10 seconds on a silent taken port (see the next entry).
- **`bareloop start` no longer opens a second panel next to a silent one.** A port that is taken but did not answer `whoami` in time was skipped, so a very loaded panel on 4700 got a second one on 4701 (two schedulers, double scheduled runs). `start` now asks such a port again for about 10 seconds: a bareloop answer means it is already running, any other reply moves on to the next port, and still silent stops with "Port 4700 is taken and not answering. If it's a stuck bareloop, stop it first." and starts nothing.
- **`bareloop stop` no longer says "Panel stopped." while the process is still alive.** It only watched the port go quiet; a panel that stopped answering but kept running read as stopped. `stop` now also checks each pid is gone (signal 0) within the deadline; one still alive is named ("The panel at ... (pid N) did not stop.", exit 1) and any that did stop are still named.
- **`whoami` (and the page topbar) report the version the panel runs, not the one on disk.** Both re-read `package.json` on every request, so a panel started on older code answered with the new version after an upgrade and the launcher's stop-and-start note could never fire. The version is now read once when the panel starts.
- **The Audit tab's folded rows show an open/closed arrow.** Every part row in the Grouped view and the "What the planner was told from earlier runs" box now lead with an open/closed arrow, flipping on each click; a live run's running part starts open.
- **The Audit fold arrows are the bigger ones fwdloop uses.** ▶ when folded and ▼ when open, faint, on the part rows, the learnings box and the schedule box alike; on a phone the gap after the arrow is smaller.
- **`bareloop stop` and `start` give up after the stated time, not many times it.** The wait-until-gone loop counted 100 ms per poll, but a poll against a panel that answers slowly can take up to 2 seconds, so a 10-second wait could run for minutes. The deadline is now real clock time.

## [0.47.0] - 2026-10-24

### Added

- **`bareloop` is a launcher (PANEL-BUILD.md addendum L, hamr 2026-10-24).** Bare `bareloop` shows a menu (`1 start  2 stop  3 status  4 install  q quit`) under two header lines (installed or not, panel running or not, `runs: N running · N need you · N in all`); the same four work as `bareloop start | stop | status | install`. No pid file: the panel is found by asking ports 4700-4709 for the new read-only `GET /api/whoami`. `start` runs the panel detached on the first free port (log: `~/.config/bareloop/panel.log`) and opens the page; `stop` stops every panel it finds (one panel at a time; no `--port`, no which-one question), warns about open drafts summed over them and asks (`--yes` skips); `status` prints `Panel not running.` and exits 3 when no panel runs (0 from the menu); `install` creates only what is missing. The old `1 export / 2 run / 3 history` menu is gone (the sub-commands stay). `bareloop panel [--port N]` is unchanged. Coloured on a terminal (off when piped, `NO_COLOR` set or `TERM=dumb`). `status` and the header show the running panel's version, with a stop-and-start note when it differs from the CLI's. The header's `need you` count matches the panel's Needs-you list, schedules that gave up included. `GET /api/whoami` (app, version, pid, port, drafts, schedules) sits behind the Host guard and needs no token. The panel address has one owner (`panelUrl`); no address literal lives in the launcher, and the OS opener is shared with Settings.

### Changed

- **A rubric run's lessons count at run end, like a deterministic run's (hamr 2026-10-24, option A).** `foldRunIntoLedger` no longer holds a `rubric` run's cards in `pending` until the human Accept: they go through `countLedger` now, FIXED and NEVER FIXED alike, with `trust: 'rubric'` kept on new rows; `held` is always 0. A hold already in a ledger file (written by v0.46.x) still releases on the door Accept. Reuse and bridge credit is unchanged and still waits for the Accept. Noise runs stay dropped.

### Fixed

- **A resumed leg updates its own run's ledger row.** `countLedger` skipped a row that already held the run id, so a NEVER FIXED lesson from leg 1 stayed NEVER FIXED when leg 2 (same run id) fixed it. The row is now refreshed from the new card (sample, lesson, key, lastSeen, hash, place) while its count, model tally and run ids stay one per run; an older run's cards re-folded later never step a row back. Found by fwdloop.

## [0.46.1] - 2026-10-24

### Fixed

- **A blank Base URL in the New job readiness line reads "Type a Base URL."** It showed `[✗] no-base-url — may be flaky, not blocking`; it now shows the server's own sentence (owned by `src/modellist.js`).

- **The Audit learnings header counts distinct hints across the draft and the first replan.** It counted only the draft block (3 at draft, 5 at replan read "3 hints"). A hint handed at both draft and replan counts once (identity = ledger row id).

- **A scheduled fire refused at the run-start fetch shows its status word on the schedule card.** The card read `last 10:30 · run-4` with no word because the run list's events were not passed to `summarizeRow`; the refused row now carries its `failed` status.

- **Every drafting stop reads in plain words from one table.** `confirm-abandoned` and `confirm-restart` printed `Stopped: <code>`, and a code outside an 8-entry table fell back to `Drafting stopped (<code>).`. `STOP_HEADS` (with `STOP_TODO` where "draft again" is wrong) in `src/authorreadout.js` now covers about 20 stop codes and `authorsession` routes every stop through `draftStopText`; an unknown code gets a generic sentence, never the raw code. The confirm-abandoned stop now ends "nothing more was spent" (it promised a figure that reads "unknown" when spend is incomplete). Wording signed by hamr 2026-10-23.

- **One `isReusableGreen` decides every Reuse-eligibility check.** The picker, `getStartFrom`, the start gate and prefill flag in `authorroutes`, and the Ended block each spelled it their own way, and the Ended block still treated an already-green as not reusable. An already-green now ends "Nothing to do." like a green, and a scheduled already-green run is held for Accept like a green. Scheduling itself still needs a real green (`greenFor` in `src/schedules.js` is unchanged).

- **A watched-folder file whose name holds a line break or ends in whitespace is refused.** A newline in the name became extra Inputs lines in the fire's card text, and a trailing space trimmed to a path that does not exist. `perFireSpec` now refuses it through the ordinary refused-fire path ("Rename the file. Nothing started."; one refused row, no session) and never rewrites the name. A leading space is harmless and not refused.

- **`scripts/hermetic.mjs` refuses a test path that does not exist.** A mistyped path was skipped and the run exited 0, so a green count could miss a file. A path-looking argument that does not exist now exits 1 with a plain message and runs nothing; `npm test` with no arguments, flags and globs are untouched. The value of a value-taking flag (`--test-name-pattern "a/b"`, `--test-reporter`, `--import`, `-r`, ...) is never checked as a path; a boolean flag followed by a mistyped path is still refused.

### Changed

- **Linear-time trailing trims in the reuse-preprobe `normPath` (`scripts/`, not shipped).** The `[.,;:)\]}'"`]+$` and `\/+$` trims were the quadratic class (about 1.2 s CPU on 30000 trailing dots); same results on 1.5M random strings, 0 mismatches.

- **`stageQuestionText`'s JSDoc now sits on the function, not on `GENRE_WHAT`.** Comments and declaration order only.

- **Tests strengthened (test-only, no source change).** A seeded differential test pins the linear `stringLiteralsOf` and `staticImportsOf` scanners against the old regexes; `buildCards`' card-level secret mask, the judged-strike trend number (read from the real `runDeclaredStages`), the Revise-at-menu spend figure (waits for the unwind, runs a second draft), and money-as-read in symbol-first and far-apart layouts each have a test that fails on a mutant.

## [0.46.0] - 2026-10-23

### Added

- **Cross-run learnings, code only (`src/learn.js`, `src/learnstore.js`, `src/stagewords.js`; ships OFF).** At the end of every run ($0, no model call anywhere) the run's own spine and gate audit become cards: a check that went red and later passed in the same run (FIXED) or was still red at run end (NEVER FIXED), each field copied from the record (job, step, the check and its catalogue sentence, the arbiter's lines, what the passing try wrote and its `attempt-diff`). Two cards are one lesson when they share a job, a check, an error kind and 60% of their flagged-text words (code-less cards fold on the words alone when both sides have some; untested on real data). Lessons go into ONE ledger per user, `~/.config/bareloop/learn/ledger.json`, count starting at 1 (+1 per run per row, idempotent by run id), with per-model counts, the latest sample card, and climbing (a lesson in 3 jobs on one place, then 3 places, climbs; no check-wide set-aside, all-jobs hints are read last; the level is worked out when memory is read, from rows not older than 56 days only, so it can drop back, and the file stores none). The ledger keeps every row and deletes none; what the planner is handed is filtered at read time: a row last seen more than 56 days ago and a row of another signed job version are not shown (a new job version opens its own rows), and a lesson seen again after that counts +1 on its old row. No `expired` flag is stored. A rubric job's lessons are held until the human Accept at the review door (up to 60 days). With the new `learningHints` setting in `config.json` ON, the PLANNER (the draft and the first replan only, never a worker) is handed up to 2,000 characters: this job's lessons, then this place's, then all-jobs, highest count first; the exact text is recorded as a `learnings` spine record and shown read-only in the Audit tab. OFF still keeps the tally. A FIXED hint also shows the first 3 `+`/`-` lines of what the passing try changed (never on NEVER FIXED hints); "It said" shows the first real flagged line rather than a summary line, and a path already shown in the same hint is written by its basename. The check-catalogue sentences moved verbatim from `src/panel/server.js` to `src/stagewords.js`.

- **Each worker try records what it changed (`attempt-diff`).** After every step try and every close-fix try the spine gets one `attempt-diff` event: the unified diff (-U1) of each changed file inside the try's write fence, secrets masked, capped at 4 KB per file and 16 KB per event (cut at a line boundary, with the count of cut lines), binary files by path only. Taken with throwaway git trees, so the branch, HEAD, index and stash are untouched; a try that changed nothing records nothing; a git failure records a `gitError` field and never fails the run. Spine only: no prompt, panel or gate-audit change, no model call.

- **The Audit tab's "What the planner was told" is one fold box like the other Audit sections.** The header is a full-width toggle `[✓] learnings What the planner was told from earlier runs · 3 hints` (no arrow, open or closed; the count is the hints actually handed to the planner, and the `[✓] learnings` sign and word come from the same helper as the schedule and step headers). Opened, each hint is shown as rows in the Audit table look (the same label and value rows the schedule section uses): a bold title row (`1 - this job - seen 2 times - check - error code - fixed|never fixed`), then It said / Fix touched / What changed; no inner boxes, per-hint toggles or separate raw-text fold. A first-replan record shows under an "At the first replan" sub-heading in the same style. The fields come from the server (`parseHintBlock` in `src/learn.js`, the one reader of the block, tested against real `renderHints` output); the page never splits the prose. Read-only.

### Fixed

- **A green worktree run no longer fails its final commit when the repo gitignores `.smoke`, `.litectx` or `gate-audit.jsonl`.** `git add` exits 1 when an exclude names a path that exists and is gitignored (pulselog's `.*` rule: run mvk2e4uy), so the work never landed on the branch and the folder was kept. The commit now excludes only the books git would otherwise stage (an ignored path is never staged anyway); a genuine git failure still throws. The `node_modules` glob exclude and the attempt-diff snapshot (`add -f`) were not affected.

- **A key right after a hyphen is now found and masked.** The secret-shape inventory (`SECRET_PATTERNS`) refused to match a key whose previous character was `-`, so `step-ghp_...` slipped past the scan and the redactor. The distinctive prefixes `ghp_`, `github_pat_`, `AKIA`, `AIza` and `xox[bap]-` now drop only the hyphen from their left bound (a word character or `_` in front still blocks the match, so `flask-sqlalchemy` and look-alike words stay clean). `sk-` keeps the full bound because `sk-` ends ordinary words (`task-`...); a key directly after a hyphen there (`step-sk-...`) is a documented known limit of the shape list. Only adds matches.

- **Quadratic and cubic regexes made linear (ReDoS audit; same matches, fuzz-proven).** A long run of one character in a pasted page, a model answer, a patient's source or a config value could make a backtracking regex rescan it from every start. Fixed in `labelscan`, `pagerules`/`pagedry` (the number before a label or unit is now a backward scan, one shared copy), `learn` (patient and worktree path prefixes, `PATH_RE`, the union-find in `climb()`), `text` (`extractArtifact` on an unclosed code fence), `ladder` (`normalizeGap`), `judged` (declaration and JSDoc finders), `authorreadout` (the miswrite sentence), `close-integrity` (the string-literal scan), the bundle import reader, and the trailing-slash, zero, dot and space trims in `config`, `providerrows`, `source`, `schedulewords`, `authorscout` and `modellist`. Each was checked against the old regex on 1M+ random and edge strings with 0 mismatches where a regex was replaced, and each has a regression test that fails on the old code. No change to any result, verdict or signed hash.

### Changed

- **Dead exports removed.** `ruleQuestions` and `wholeSentences` (`src/inputlook.js`; no caller since the asks became code-forced from the page map) and `hintsMatchRecord` (`src/learn.js`; no caller) are deleted. None is reachable from the package root (`src/index.js`).

## [0.45.0] - 2026-10-22

### Added

- **Phrase facts get the dry read.** A kept phrase fact (for example "destination city" = "Rome") is read against the page's result lines (the lines the job's kept price facts read), by the same checker the run uses. A phrase found only outside the results (such as a "Track prices from Madrid to Rome" switch) is dropped whole as `phrase-no-result` and shows under Not checked: `"Rome" is on the page but in none of its results, so it is not checked.` A job with no kept price fact has no known result lines, so its phrase facts are left as they were.

- **An S1 copy of a signed fact is a read note.** When the AI proposes a second fact that would read the same value as a fact that is still signed, the note now shows under "How the page was read" instead of "Not checked" (the guardrail is checked by the other fact). With the other fact not signed it stays Not checked. The signed fact names reach the split from the signed spec (older specs too) and from the look at the confirm turn.

- **A fit check before the look (F243, `src/fitcheck.js`).** For a rubric job in the panel, one AI call splits each job line into the short parts it asks for and quotes the saved page for each; code (not the AI) decides a part is found only when its quote is really on the page. If every part is found nothing changes; if some are not, the person gets one question ("I found X of Y of your asks on this page. Not found: ... Type go on to keep drafting, or anything else to stop...") before the look spends. "go on" continues; anything else stops with "Stopped before drafting: the page does not show everything the job asks for: ...". The answer changes nothing in the signed job. If the check cannot finish it fails open and drafting goes on. Its spend is booked as `fit-check` in the drafting part and its result is one `fit-check` row in the drafting log.
  A bare number in an ask (a count like the 3 in "list 3 flights") is ignored: not counted, not asked about, kept in the drafting log row flagged `ignored: number`. The stop line reads "...the job asks for: wifi (line 1), meal (line 1). Change the job...".

### Fixed

- **Code's notes about written forms it did not use no longer sit under Not checked.** A second label, unit or currency dropped from a fact that is still checked (listed twice, "does not show the same values", not on the page) now shows in its own fold, "How the page was read · N", right after Not checked and not counted in it; a whole fact left out stays under Not checked. Same wording per note, on the plan card, the Job tab, the Result tab and the CLI confirm menu (run mvij7kuk).

- **A currency word in the wrong box no longer kills the price check (F241).** Drafting now sorts the AI's currency forms by code: a sign ($, €, £) is the currency, any other form ("US dollars") is a unit, whichever box the AI put it in; `currency-not-symbol` is gone. Then a $0 dry read grades an honest claim on each result line with the run's own checker, and a price fact that reads no result line is left under Not checked (`reads-no-result`) instead of being signed to fail at the run.
- **A number the AI made up no longer passes as the person's own.** The test for "is this limit in the person's words" matched digits inside other words, so 5, 15 and 50 counted as said for "under $150 ... between 05:00 and 23:59". It now reads times, dates, amounts and bare numbers as whole items, and a limit counts as written only if it equals one of them (`boundInWords`, F242).

## [0.44.0] - 2026-10-20

### Added

- **bareguard ^0.25.1.** Gap words now JSON-escape the extra-keys keys and end with " and N more" when more items exist than are shown; evidence and `cited` results are unchanged, and bareloop's own behaviour is unchanged.
- **Result tab shows a money fact as the page wrote it.** The price box reads the value with its currency or unit exactly as the check located them on the page ("144 US dollars"), replacing the interim "$144"; with no evidence (an old run) the fact's own spelling stays.
- **Result tab marks the words each check read.** Each result's proof fold marks, in the page's own quote, every word the check located (the anchors, the values, the unit and the phrases), using the offsets bareguard returned and the run's `rubric-evidence` record, never a search in the panel. A membership token that is not the result's own is not marked. Escaped throughout; an old run or a quote the check did not read shows the plain quote as before.
- **`rubric-evidence` spine record (report-only).** A rubric step's `cited` checks now save what they read (bareguard 0.25 `full.evidence`: the quote and the spans of the words each check located) as `{step, iteration?, evidence}`, masked like every spine write; nothing in the verdict, governor or money paths reads it. The Result tab's highlights and money-as-written build on it.
- **bareguard `^0.25.0` (ruling #66 evidence spans; dependency bump only, `full.evidence` not used yet).** Checked on the saved real Google Flights page: the dump is byte-identical to the 0.24-era evidence and the page check reads 27 blocks, 0 bad.

- **Result tab links to the page each result read.** One web page read shows one link at the top of the Result tab; two or more pages show each result box's own page link, with "The page may have changed since this run." beside it. The address is the run's own `source.json` input url (http and https only, opens in a new tab with `rel="noopener noreferrer"`); file and repo inputs get no link. `/result` now carries `pages`, `pageNote` and each line's `page`.
- **The page-word map replaces the search-and-read look (idea A core, items 1-6; `src/pagemap.js`, `src/pagerules.js`, ITEM33-BUILD.md "Addendum 2026-10-18").** For a rubric job on a page, ONE AI call per page input names the page's own words for the job; plain code keeps only words found on the page (found-on-page), drops a label written 2+ times inside one page line (N2), keeps a second label only if it reads the same values as the first (R1), turns a marker the page writes after the number ("EUR 490 total") into a unit and drops a label that reads no number (U1), compares unit and currency forms by the numbers they read (R1L), and refuses a fact named for a position or two facts with the same shape and label (S1). The AI never grades. A malformed or truncated answer is retried once, then a plain stop; the scrubbed answer is kept in `draft-log.jsonl`.
- **Currency and unit lists on a money fact (idea A core, item 7; bareguard ruling #65).** A money fact may carry both `unit` and `currency`, each one value or a list (at most 3 currencies and 10 units). Old single-value specs keep their bytes and hash.
- **No silent drop (idea A core, item 8; F238).** Every word, fact or `~` rule the page rules drop appears as Not checked with a plain reason from one table (`src/pagedropwords.js`), on the confirm card and on the signed plan; a dropped word cannot be signed by the drafter (`rubric-fact-word-dropped`).

- **Part 5 of PRD v1.106: each try, its checks and the files judged (Audit), two Run summary rows, a line on each step card.** A plan step's Audit now lists every try with its checks in the order they ran (result, a count or the folded reasons, the job line each serves), the first reason and `(+N more)` on the try line, one Round table per step with a Try column and round numbers from 1 (20 rows a page; the flat view keeps run-wide numbers and says so), a `[model]` marker and a tools tally; a try the wall cut off before its checks ran is listed as such. A run that reached its review door gets a door part (`[human · ask]`). The Run summary gains `calls:` and `checks:` (counts of what ran, never a fraction), and each step card a `N tries · last try: ...` line. New spine record `output-judged {step, iteration, path, bytes, sha256}` (never content) written before each `exit-eval`. Fixes the false "not run" on every check of a multi-try step (D1).
- **Answered questions are recorded and shown (Part 5 Q1).** Every question the person answers (the confirm card's, the early look ask, the last-try ask) is a `human` row in the session's `draft-log.jsonl` (answer secret-masked), drawn under its step in the Audit's drafting table as `you were asked` / `you said`.
- **Code forces the early ask for a `~` rule the page map could not tie (Part 5 Q3, T2).** `askableFromLook` (src/pagemap.js) asks, before any paid drafting, one question per such rule (cap 3 since Part 5b); the answer becomes a `~` rule, or "drop it" puts the rule on the look's Not checked list.
- **The look reads, code asks (PRD v1.107 Part 5b).** The page map may carry a `reading` (a limit such as `between 06:00 and 21:00`) on a time or money fact; when its bound is not in the person's own words, code asks `I read it as: ... Agree?` before any paid drafting (`agree` writes the reading as a `~` rule in plain words, so the fact signs plain; a typed answer is the rule instead), and a rule the page cannot check asks `Drop it?`. The cap is 3 asks (`MAX_QUESTIONS`); more stops the draft with a code-written list of every ask and its reading, at no extra cost. Replaces the unbuilt Part 5 T1.
- **"fetching the page…" after Sign & run (Part 5 Q2).** The progress list shows the step while the run's own refetch of a web input is running and settles it when it lands.

- **The Result tab (PRD v1.107 Part 6, rubric jobs only).** A fourth right tab after Job, shown only when the run's check type is rubric and its signed close has a `rubric-step` stage. Per job line: the line and its `~` rules, then for a facts line one box per result in the delivered step file, with one small box per signed fact name (each value as the quote writes it, `5 of 5 ✓` when the run's own `check-run` for that line was satisfied and the run ended green; never a ✓ otherwise), a `proof - the page's own words` fold with the quote (the words each check read are marked, see the highlight line above), the rules in `factSentence` words, the Not checked list (the Job tab's own, `planFromSpec(spec).notChecked`), the door (`Accept` / `Rerun with my words` / `Pause`, only while waiting), `saved to:` and `Download <file>`. The Run tab says `the result is on the Result tab` while the door is open. New: `GET /api/runs/:runid/result`, `GET /api/runs/:runid/download?i=<n>` (read only paths in the run's own `destination-written` records and re-check their sha256; a changed or missing file says `the saved file changed after the run` / `the saved file is gone`), `POST /api/runs/:runid/rerun {text}` and `POST /api/runs/:runid/pause` (the engine's own `run-u --door --decide`, like Accept; empty rerun words refused in the page and the route, the engine refuses them too). The run detail gains `hasResult` and `delivered`.
- **Result tab fixes (PRD v1.107 Part 6).** A red run now shows the rows of the last file its check judged (the run's own `output-judged` record, resolved in the run's own tree and sha256-checked: `the file changed after the check` / `the file is gone`; no ✓ ever, the check's gap words sit under the table; an old run with no record still says no result was saved). `(you confirmed)` marks a fact whose limit came from a Part 5b `agree` answer (read from the drafting log's `human` rows; shown only when the written `~` rule and the signed fact match; nothing when the log is gone). Money cells use the fact's own signed currency or unit (`$144` / `144 US dollars`, `moneyAs` in `src/facts.js`, shared with the rule words). Not checked items tied to a job line by the signed plan show under that line; the rest stay at the bottom (in total the Job tab's items). The tab now has the signed look (variation B, `design/result-tab-mock-v2.html`): Result / Line N / Your call / Saved cards in the panel's own `.job-card` boxes (no table), one box per result with one small box per fact, the line numbered `1. text`, Not checked as lists, and a gone or changed delivered file said once per file in Saved (the line falls back to the rows of the file the check read, else `no saved result to show`).

### Fixed

- **A currency sign listed in both unit and currency is used once, as the currency.** When the AI listed `$` under both `unit` and `currency` (fwd F71 drafts), the unit copy was checked as a phrase and the person read `"$" is not written on the page.` (false). The unit copy is now dropped with "it is used once, as the currency". A sign listed only under unit is unchanged.
- **A word the AI listed as both unit and currency no longer reads as "does not show the same amounts as" itself.** On a Google Flights page the page-word map listed `US dollars` under both `unit` and `currency` of the price; R1L compared the currency form with the same word and Not checked showed a nonsense sentence. The word is now never compared with itself: the unit (listed first) stays and the line says it was listed twice and is used once. The kept check ("144 US dollars") is unchanged.
- **Reuse of a rubric job on a URL or file is no longer refused at $0 (run mvez8s54).** Reuse workflow -> Sign & run (and a scheduled fire) proved Inputs line 1 as a repo and refused a URL with "the repo must be an absolute path". `startSession` now decides rubric-on-files from the reused signed spec's verdict type, in one place for the click and the schedule; a repo job still proves line 1.

### Changed

- **A fresh run lists itself before it fetches the page (run mvez8s54).** The run-start refetch of a web input (about 18 s on a flights page) used to finish before the run appeared in the Runs list, so Sign & run looked dead and the run then showed up already 10 s old. The run now lists its row first (pid and cap, the monthly claim), then fetches; the Run tab says "fetching the page… the run has not started yet" meanwhile (words from the server). A refused page settles the row at $0 (`failed`, plain words, monthly room freed) instead of leaving no trace. A resume, door or decision does not refetch, as before.
- **Panel money keeps its decimals under a cent (PRD Part 6 rulings 2026-10-19, (3)).** An amount under $0.01 now reads with 4 decimals ("$0.0054 run + $0.0035 drafting = $0.0089 of $1.00") instead of "<$0.01"; $0.01 and up stay 2 decimals, zero stays "$0.00", "at least" floors keep "at least". One owner in Node, `src/panelmoney.js` (`panelMoney2`, re-exported by `src/panel/authorroutes.js`), replaces the second Node spelling in `src/authorreadout.js` and a raw `toFixed(2)` in the resume-cap refusal; the page keeps one browser copy (`panelMoney`) pinned to the Node one by a parity test. The CLI's 4-decimal money and the caps' display are unchanged.

- **Money reads `run + drafting = total` (Part 5 Q4).** `$0.0054 run + $0.0035 drafting = $0.0089 of $1.00` in the run.log and the panel (from a cent up 2 decimals, under a cent 4 decimals, as the line above); a floor keeps `at least` on all three parts.
- **Thinking on retries, for every job (PRD v1.106 Part 1; F230-F233).** The worker's per-call thinking mode is now decided in code from the phase and attempt (`workerThinkingMode`, `src/thinking.js`): planner (draft, redraft, replan) on, run scout off, step attempt 1 off, step attempt 2 and later on, close-fix on. The job's "Thinking on" tick makes every worker call on (as it already did for drafting and the rubric judge). It is sent as bare-agent's per-call `thinkingMode` through `thinkingCallOptions` (nothing is sent to a model that cannot switch). New spine records: `thinking-decision {phase, iteration, mode}` before every worker call and `thinking-status {phase, iteration, mode, thinkingStatus}` after it. A step or fix iteration that is not a whole number throws. Measured on DeepSeek deepseek-flash only; on the short changelog job it was slower (1.76 vs 1.46 min), by hamr's one-rule ruling. Budgets, caps and the close are untouched.
- **The Runs list searches Scheduled, plus a `◷` chip (PRD v1.106 Part 2; fwdloop M11 am17-am20).** Scheduled now sits BELOW the search box (only never-filtered Running now and Needs you stay above it). The one search box narrows Scheduled cards by job name, along with Jobs; a `run-N` or date word narrows Jobs only, and the result and time chips never touch Scheduled. The new `◷` chip (`scheduled jobs only`) shows only Scheduled: Jobs and the quiet fold hide, the count line reads `showing N scheduled job(s)`, and with no match the list says `no scheduled job matches`. The faint line reads `search also finds Scheduled; ◷ shows only Scheduled`. Page only; `GET /api/runs` is unchanged.
- **Thinking shown in the Audit tab and the Job tab (PRD v1.106 Part 3).** Each Audit attempt line says the thinking its call was sent (`attempt 2 [✗] · thinking on`), and a part with one call (plan, scout, replan, a one-attempt step) says it on its header line, read from the run's `thinking-decision` / `thinking-status` records in drafting's own words (`thinkingRowText`). The Job tab gets a `Thinking` row (`on retries`, or `always on`), always shown, on one row with Model like the caps; a run from before those records reads `—` there (never a guess from the job's tick). A run from before those records shows no thinking word in the Audit tab. `GET /api/runs/:runid` parts and attempts carry `thinking`; `GET /api/runs/:runid/job` carries `thinking`.
- **The Job tab's AI's summary shows only the sentence the person confirmed (PRD v1.106).** A rubric job's signed goal is the whole worker brief; the Job tab used to show all of it. It now shows the one confirmed sentence (`confirmedGoalOf`, `src/rubricstep.js`), or no summary row when the brief carries none; a code job is unchanged.
- **The Audit schedule header matches the other part headers (PRD v1.106 Part 4).** `▾ schedule [✗] when a new file arrives ...` is now `▾ [✗] failed schedule · when a new file arrives ...`: sign, word, name, then the `·` parts, with the sign and word both from the status table (`scheduleSection` gains `word`).

## [0.43.0] - 2026-10-16

### Added

- **A job can be scheduled from the panel (T, Part 3 of 8; panel-only, nothing fires yet).** A signed spec may carry a `trigger` (`daily`, `weekdays`, `weekly`, `new-file` folder, `file-updated` file), set only by a two-click, $0 door (`POST /api/author/schedule-prepare`, then `POST /api/author/schedule` with the hash it showed; `when: null` cancels and is never refused). It needs a real green run of the job's current workflow (a rubric job also needs an honoured Accept). Files live under `~/.config/bareloop/triggers/<job>/` (`schedule.json`, one `ledger.jsonl` whose rows all carry the signature). The agent never writes a trigger: a draft that carries one is refused by name. `workflowKey` ignores `trigger`; `cadence` is no longer required (an old spec keeps it, still valid, same hash) and new specs no longer write it.
- **One starter for a scheduled run (T, Part 4 of 8; still no timer).** A scheduled fire goes through the same session start and the same `signRun` as a Reuse the person clicked (headless sessions kept apart from the person's chat session; `--approve` is the hash derived by code; a scheduled spawn passes `--review-door`). Fire order: busy, monthly, `wouldAccept`, started; each outcome is one row, told once per slot-or-file, outcome and reason. A busy, monthly or refused fire consumes nothing, so it retries when things are back up; the `fire`/`ran` row is written only after every check said yes, and a launch error after it writes a `released` row (at most 3 times).
- **The panel's scheduler (T, Part 5 of 8).** While the panel is up a 500 ms timer (unref'd, stopped when the server closes) arms each signed schedule, fires a due clock slot or a queued file through the one starter, and writes the `arrived` rows; poll only, never `fs.watch`. A run of the job is busy only while its pid is alive AND the process started no later than 5 s after its run row was written (a recycled pid is not that run). One job's failure is written once and never stops the others. Missed slots still collapse to one catch-up.
- **The words of a schedule (T, Part 6 of 8).** `src/schedulewords.js` is the one owner of every schedule sentence: the next time (`today 15:00`, `tomorrow 09:00`), `next in 20m`, the NEXT line (a run waiting for your Accept does not hold the next one; the month used up reads as a red `Paused: ...` with two-decimal money and a typed red flag), the catch-up note and the edit-clears sentence. The page paints strings and works out nothing.
- **Schedule run, from the panel (T, Part 7 of 8).** The Run tab's last button is `Schedule run` (a job with a good run) or `Cancel / modify schedule` (a scheduled job, on every run of it, also while one is live); a job with no good run has neither. It starts and signs nothing: it opens the Chat card in schedule mode with a `When` field (By hand / Every day / Weekdays / Every <day> / When <file> is updated / When a new file arrives in <folder>). One main button: `Sign & run` while When is unchanged, `Sign schedule` / `Cancel schedule` when changed, `Confirm: <words>` after click 1 ($0, signs nothing), and after click 2 the card clears to the empty New job card with the button dead for 1.5 s (no Run invitation after a sign). Runs list gets a `Scheduled` section after Needs you (soonest first, a click opens the job's newest run). ENDED / NEXT moved from the Audit tab to the Run tab, with a SCHEDULED / NEXT twin directly below it (NEXT red when the month is used up) and a note on why a run started and when it was a catch-up. Editing a job never clears its schedule (see Changed: one-door Reuse). Every schedule word is one table (`SCHEDULE_WORDS`) the server sends.
- **A run waiting at its review door shows `Accept` in Needs you** (never ages out).
- **Accept, from the panel (T, Part 8 of 8).** A run waiting at its review door gets an `Accept` button on the Run tab (right after Resume, before Edit in chat), shown only when the server says a door is open. It runs the engine's own door path (`run-u --spec --door --decide accept --approve`): the mechanical stages re-run, a red is `door-accept-red`, the verdict is untouched; the engine's own words are shown on a refusal. A scheduled run's green is held (not offered by Reuse, `green-held`) until it is accepted.

### Changed

- **The Runs list search and run cards follow fwdloop M11 am5 and am6 (PANEL-BUILD.md P9 v2 section O; replaces the "one newest older match past the 7" rule).** The search splits at spaces and every word must match; `run-2` matches only run-2 (never run-20); `MM/DD` or `YYYY-MM-DD` matches the runs that started that local day (a part date such as `10/1` matches nothing); while a search or chip is on, a job's older-runs fold shows only matching runs, newest first, at most 7, plus the selected run. The line after the 7 reads `(and k older · <oldest> to <newest> of those k · search above)` or, while searching, `(and k more matches · add a day or a run)`; the search box reads `job, run-23, or a day 10/12`. Line 1 of every run card, and of the Running now and Scheduled cards, now sets the date, model, time, cost and next-run text in the same size and baseline as the job and run name (`run-2 · 10/12 13:46 · deepseek-flash`), not in the small raised faint span.
- **The Runs search takes any day form, ignores brackets and says it plainer (fwdloop M11 am7; PANEL-BUILD.md section O am7).** `10/13`, `10-13` and `2026-10-13` mean the same local day; `aging-live-4 (run-2)` finds what `aging-live-4 run-2` finds; the line after the 7 gives the hidden runs' real oldest-to-newest days (`4 more older runs, 10/11 to 10/13. Search to find one.`, or `6 more runs on 10/11. ...`, or `3 more match. Add a date or run number to narrow it.` while searching); the search box reads `search: job name, run-23, or a date 10/13`. Replaces am5 item 5's words.
- **A scheduled fire refused with `install-needed` backs off 1, 2, 3, 5, 8, 13, 21 minutes, then stops and waits for you (PANEL-BUILD.md T addendum item 11, RULED 2026-10-15).** It used to redo the copy and `npm ci` on every 500 ms tick; the first fix was a flat 1 minute. Now each consecutive refusal of a job waits the next Fibonacci step (the count is in memory and starts over after a start, a cancel or a re-sign); the next step that would pass 60 minutes in total is not taken: ONE `gave-up` row is written and the schedule pauses (read from the ledger, so a restart does not resume it). No clock slot fires and no queued file runs while paused; new files still queue. The job shows in Runs list Needs you with the pill `Check` (reword is one edit in `SCHEDULE_WORDS`), and the run page's NEXT is red: `Stopped trying after 60 minutes: <words>. Fix it, then Cancel / modify schedule to start again.` Re-signing through Cancel / modify schedule, or cancelling, clears it. During a wait NEXT reads `Trying again in N minutes.`
- **The Runs search box reads `job, run-23, or date 10/13` (fwdloop M11 am8; PANEL-BUILD.md section O am8).** am7's longer words clipped at 320 px; the new ones fit, and a test pins the words and a 32-character limit.
- **The Runs search line after the 7 shows the hidden matches' real days (fwdloop M11 am9; PANEL-BUILD.md section O am9).** While searching: `5 more matches, 10/11 to 10/12. Add a date or run number to narrow it.`, or `50 more matches on 10/09. Add a run number to narrow it.`; a hidden match with no date drops the date part. Replaces am7 item 4's `k more match.` words.
- **Runs-list card money names the drafting share.** The short form reads `$0.22 (drafting <$0.01)` (was `$0.22 (<$0.01)`, the bracket's meaning unclear); a floor reads `(drafting at least $X)`. The long form `($X drafting)` is unchanged.
- **The panel's Runs list is rebuilt in fwdloop's shape (P9 v2).** One list, top to bottom: Running now (live runs, the wall counting up in place), Needs you (a stopped run the engine would resume, with a `Resume` label, for 7 days), the filters, Jobs (run in the last 30 days, newest activity first) and a folded `quiet jobs`. A job card shows `job · k runs · check type` and its newest run; its runs sit under it, with the older ones behind `older runs (k)` (7 shown, then "use search"). The Workflows / History switch and the flat History list are gone.
- **Search reads the whole visible row** (job, run-N, run id, model, status word, reason, date, cost, wall, check type); a matching run is marked with a blue bar, never selected, and the fold opens on it. The search box placeholder is shorter.
- **`GET /api/runs` now returns `{runs, jobs, limits}`.** The server decides live, needs-you, each job's newest run, the quiet split and the limits; the page works out nothing.

- **Reuse workflow is ONE door on every run (RULED 2026-10-15).** Every box opens; the card's job boxes pick the road. A green or already-green run with no job box changed signs its plan verbatim under its own name with no drafting; a changed job drafts a NEW workflow under `<base>-N` (a name already used by another job is refused in plain words). Edit in chat and the locked-box refusal are gone, and an already-green run now counts as green for Reuse and the picker.
- **Remove from Needs you (`POST /api/runs/:runid/needs-remove`).** A stopped run's card leaves Needs you with one `needs-removed` row in `runs.jsonl`; its status, list row, Resume and money stay, and a later stop brings it back.
- **The SCHEDULE line says why, and only real problems are red.** Line 2 says a run is waiting for your Accept, and `busy` reads "still working"; before the first fire it says no run yet, and an unarmed schedule ends `next: not armed yet`. Only a refused try, the give-up and a used-up month are red, and the month-used-up red shows only in the month it happened; busy and the install back-off are not red.
- **A run's name reads `job · run-N` in Running now, Needs you and Scheduled,** and the Scheduled and gave-up cards carry the run's number from the server.
- **A stopped run is grey, not red.** The `[■]` sign, the step-map chip and the Run tab frame all use the same grey as `[·]` (you stopped it, it did not fail); a schedule problem on the run still wins red.
- **A sign blinks only while the run is running or waiting for your Accept;** every other sign rests (reduced motion keeps the sign).
- **The Audit tab of a scheduled job has its own folded Schedule section at the top:** this run's start, and the tries that started nothing (all signings, newest 7), in the same rounds-table shape as the drafting and step sections.
- **The Run tab has one summary block (ENDED dated, NEXT, SCHEDULE with last and next fire; red on a problem), and the Job tab has Started and Schedule rows.** Editing a job never clears a schedule. Runs-list rows say `step N of M` while running.
- **Resume and Accept answer in plain words, never raw engine output (RULED 2026-10-15/16).** A known engine sentence or a fixed plain sentence with the log path replaces raw output (`engineRefusalWords`); Resume and Accept on a run whose saved job fails today's checks say so in plain words and refuse at $0 before spawning anything. An Accept refused by its final checks names each failed check by its plain question, never the stage id.

### Fixed

- **Schedule run and Cancel / modify schedule never start a run (live defect, run mv9euoam).** When only Destination, Inputs or a cap changed (or nothing changed), the card's main button stayed the Reuse card's `Sign & run` and started a hand run without touching the schedule. The schedule card now has no run path: a change in When, Inputs, Destination or a cap makes the button `Sign schedule` (then `Confirm`, the $0 two-click door); unchanged is a disabled `Sign schedule` with the "nothing changed" words.
- **A refused scheduled fire now shows on the open run page.** The page stopped refetching a run once it was no longer live, so the SCHEDULED / NEXT block of a finished run stayed as first painted and the red NEXT ("The last try did not start: ...") the server already sent never appeared. A finished run of a scheduled job is now refetched on the runs-list cadence (10 s).
- **A scheduled start that is refused leaves no session folder behind, and a refusing child cannot loop.** `wouldAccept` now runs the session's own Destination check and the good-run check before any session exists; any session the starter made for a start that is then refused (the copy refused a symlink, packages missing, the saved copy no longer hashing to what was signed, a failed spawn) is removed by the starter, and a child that exits non-zero within 1.5 s with no row in the run list counts as a release toward `MAX_RELEASES`, so the retries and the rows stay bounded. The live failure wrote 237 folders at 500 ms.
- **A plain-files job can be scheduled and reused with a real Destination (rubric-2 schedule refused at its first fire).** The Destination of a plain-files rubric job is an absolute folder that the signed spec never holds (its fence is `output/` inside the run's tree), but the Reuse and Schedule cards opened with that fence and `buildReuseSpec` wrote whatever was typed into it, so a schedule signed fine and its fire was refused ("Destination must be the full path of a folder"). The card now opens with the folder the origin run delivered to, an absolute Destination stays out of the spec (it rides on the schedule and in the hash both clicks bind), and ONE check (`startDestinationProblem`) runs at both schedule clicks, at the HTTP start (before any session folder exists) and in a scheduled fire's `wouldAccept`.
- **A rubric job signed without an explicit `judge` can be scheduled and reused.** `workflowKey` now hashes the RESOLVED judge of a soft-green spec (the runner's `resolveJobJudge`), so a missing judge and its pinned default (what Schedule run and Reuse sign) are one workflow; an explicitly different judge is another, and deterministic keys are unchanged. Before, Schedule run (and Reuse) of such a job was refused with "not the one that had the good run" after an honoured Accept (mv76m82c). Soft-green keys differ from before, so a schedule saved by an earlier build for a judge-less rubric job needs re-signing.
- **A replan answer cut off at its length limit is no longer reported as "The model provider failed" (RULED 2026-10-16, F229, run mv9gm796).** It is a bounded failed attempt: the cut round is booked, the half-answer is never validated and is handed to the one redraft as a plain-words red (a cut redraft, even after a bad first answer, ends the run), and the run ends with the plain sentence "The replan answer was cut off at its length limit, so no new plan came back." It is no longer in the resumable provider-red set. Scout and the first draft are unchanged. Test-proven only.
- **Reuse workflow on a saved job that makes the validator throw answers the plain "made by an older bareloop" words** instead of a raw `internal error` 500.
- **A scheduled start's `lateMs` and `startedAt` use the same clock the scheduler uses** (they read the wall clock beside an injected scheduler clock).
- **The `signed` schedule-ledger row no longer carries the unread `originRunid` field** (the Audit reads `schedule.json` and `trigger.json`).

## [0.42.0] - 2026-10-14

### Added

- **Rubric jobs on local files, no judge yet (Part 1a).** A Rubric job whose first Input is the full path of a text file (`label: /abs/file`) no longer stops at "not a code project". `proveRubricInputs` (`src/source.js`) freezes each file into the hidden-git tree and records `inputs: [{ label, rel, sha256 }]` in `source.json`; a web address, search line, relative path, symlink, env file, over-5-MiB or non-UTF-8 file is refused at $0 in plain words ("line N: web inputs (URLs, search) arrive in a later build. Nothing spent."). There is no scout and no confirm turn: the worker's goal is written by code from the numbered job lines (`src/rubricstep.js`).
- **One output per job line.** The worker writes `output/steps/<n>.json` (`{ text, cites: { <label>: [{ claim, quote }] } }`); `output/steps/` is delivered with the output.
- **New close kind `rubric-step`** (text genre only, `closeDecl.lang: "text"`; a code job never sees it): one stage per job line, graded by bareguard's rubric primitive rebuilt every run from the input shas the source door recorded. Checks: the step file exists and is a JSON object (`happened`), `text` present, `cited` per input the step cites, and `maxWords` / `minWords` / `maxLines` / `sections` / `sectionWords` on `text`. A missing or cut-off file is red; a changed input, an unreadable record or a rubric that cannot be built is an instrument stop (97).
- **Every part of a job line is sorted at drafting** (countable, judged, guard, none). A judged part ("this rule needs the judge, which arrives in the next build. Nothing spent."), an unsortable part, a guard with no web input, contradicting limits (both parts and numbers named), a stage on the wrong line and a quote from an unknown input are plain-words reds; the drafting and signing stops print them whole.
- Signing such a job makes zero judge-round records (the calibration gate runs only for a judged stage).
- **The confirm turn is back for these jobs** (form -> confirm turn -> sign, scout still off). Its protections come from code: the text genre's guard, the write fence and one line per job line saying its step file must exist, be complete JSON and carry text; the model is told what a check can be here and shown the same list as already covered.
- **A red count for the fix-loop governor.** A red `rubric-step` stage reports failing claims plus failing checks, lower is better, through the same `closeGrade` path numeric stages use.
- **The panel words a rubric-step check** as "line N — does its output pass the line's checks?" instead of the raw stage name.
- **Worker brief:** copy every number, time and price in a claim exactly as the input writes it.
- **The panel topbar shows the version:** `bareloop · v<version> · automate a job, verified`, read from bareloop's own package.json when the page is served (never written into the HTML).
- **Each `~` guardrail is shown on its own marked row** under its numbered job line on the plan card and the Job tab (fwdloop's shape).
- **A refused drafting try records why** in `draft-log.jsonl` (`try-refused`) and on the drafting step's progress line.
- **Required facts (Part 1b): a job line that finds, lists or looks something up is checked by what the person asked for, not what the worker chose to write.** The drafter turns the line and its `~` rules into a signed list of facts (name, shape money / number / date / time / phrase / text, a rule only where asked, the input they come from); the worker's file for that line is `{ results: [{ quote, values }] }` with no free text, and bareguard's `cited` + `decides` checks every result in code: the quote is really in the frozen input, every value is really in the quote (compared by shape), every value meets its rule. The claim text is written by code; "N results" is a count code checks. (`src/facts.js`, `src/rubricstep.js`)
- **Records. (Removed in Part 1c, below: no record cutting.)** The drafter names where a record opens and where the quoted slice ends; code splits the input and counts the records. The drafter reads the input at drafting (a big one as a said-so sample: the first 15000 characters, cut at a line end, shown on the card).
- **Three early tests at drafting, on the real input (removed in Part 1c, below: code now only proves the words are in the source),** before a fact check can be signed (`src/factcheck.js`): every word a check depends on is really in the input; the check finds its value in each record (count shown); a rule has one value per record or an anchor; a value changed by code makes the check go red; the pass / fail split of a rule is shown. A run repeats the words / found / one-per-record tests on the source it reads and stops in plain words if it no longer fits.
- **No silently dropped rule.** Every `~` rule must become a check (its number in a part's `rules`) or be listed under Not checked (`refused` entries may now name a `rule`); a number the AI made out of the person's words is marked "AI's proposal — check it", and an AI time limit must be a range.
- **Prose after facts.** Every number in a text step must appear in a checked quote of an earlier fact line (bareguard `numbersInQuote`); the card says "what the text says" is not checked and is judged at Accept.
- **Plan card and worker brief.** One code-worded row per fact (with the early-test evidence) on the confirm card and the Job tab, covered by the sign-time shown == run check; the worker's goal briefs each line by what its stage checks.
- **A refused drafting try keeps its declaration (Part 1b live fix A3).** The refused proposal rides `author-try-failed` and the panel writes it to `draft-log.jsonl` beside `try-refused` (secrets masked, cut at 60000 characters with `declarationCut`), so a failed draft can be read and replayed at $0.
- **One rulebook for the confirm step and the drafter (B1).** `RUBRIC_RULES` is the single text both `RUBRIC_CONFIRM_NOTE` and the drafter brief print: a limit the person wrote is a checkable rule; a number made from their words is the AI's proposal and a range; names, labels and units are the input's own words, and a code like `SFO` the person did not write is never added.
- **The drafter is shown which fact shape takes which fields (B2).** `factShapeGuide` is read off bareguard's `rubricVocabulary` (`factShapeFields` throws at load if bareguard's wording changes) and carried in `REQUIRED_FACTS_BRIEF`, which also says one stage holds all of a job line's facts.
- **The look, then say what can be checked (Part 1c, docs/product/ITEM33-BUILD.md; PRD item 33 RF18-RF22).** Drafting no longer grades and no longer cuts records. Before the drafter writes a check, a read-only, bounded look (`runInputLook`, `src/authorscout.js`; tools in `src/inputlook.js`) searches the person's frozen input text, reads the spots it finds, and reports per job line the facts it can check - name, shape, a label, one example value it saw - and what it could not find. Fixed grant (search and read over in-memory text, nothing to write), `LOOK_ROUNDS` 8, a reserved final round whose only tool is the strict answer form (`report_look`; never free prose with JSON inside), spend metered into the drafting book like the repo scout's. Every place, date or name in the job line is a fact too, bound to the label before it (a direction is `Leaves` / `arrives at` as a phrase fact); prose lines and their `~` limits are not looked up. The drafter is shown the verified report.
- **Labels are picked, never typed (`src/labelscan.js`).** Code scans the source at $0 and lists, per shape (money, number, date, time, text), the words right before each value with how often they occur (`Departure time:` x43, `From` x44, `Leaves`, `arrives at` on the saved flights page; `## [` and `] -` on this changelog). The look and the drafter pick a label only from that list, by id or exact words; one scan for every page or file, no per-site table.
- **Code proves the words are in the source (`src/factwords.js`).** Every anchor must be on the input's list for its shape, and every `until`, phrase and unit must be in the source once, compared white-space blind (Google writes U+202F before AM/PM). A word not found is a red naming the word and the input (`rubric-fact-label-off-list`, `rubric-fact-word-missing`, `rubric-fact-unread`); the look's phrase facts are proved by the same counter.
- **Web addresses as inputs (`src/pagefetch.js`, `src/source.js`).** An Inputs line may be `label: https://...`. barebrowse (`^0.21.0`, now a production dependency) fetches it read only (`connect` with `incognito`, `blockPrivateNetwork`; `goto`, then a bounded wait for the network to go quiet so the page's own scripts finish filling the results, then an `act` snapshot); an empty, near-empty (under 200 characters), header-and-menus-only (nothing outside the banner / navigation landmarks), bot-challenged or unreachable page is a plain-words stop. Drafting fetches it once for the look; run start (`refreezeUrlInputs`, called from `run-u --spec`) fetches it again, writes that text into the prepared tree as the run's frozen input and commits it as the new seed before the worker starts, so the close checks quotes against the run's copy and the worker reads it, never the live page. A resume keeps the copy its first start froze.
- **Ask at once about a `~` rule the look could not capture (I1).** When the look names a `~` rule whose words or meaning are not in the source, the person is asked about that rule, by line and rule, before the plan and the draft (the existing question gate: answer required, no skip, the answer becomes a `~` rule on that line; at most `MAX_QUESTIONS`). Any other drafting failure of a rubric job on files asks nothing piecemeal: the stop says to review the whole job and submit it again, with the reasons in plain words.

### Fixed

- **A missing earlier step file is a normal red; a rubric job's broken check no longer blames install/build/test commands (Part 1c M2).** When a fact line ties its numbers to an earlier line's answer and that line's step file is not there yet, the grade says "line N's answer is not there yet" instead of raising an instrument fault; a `broken-close` on a rubric job reads "A check of the close could not run" instead of the code-job wording about install, build and test commands.
- **After Sign & run the Runs list is refreshed until the new run is listed (Part 1c M3).** The list re-fetched only every 10 seconds and the runner writes its row a few seconds after the click, so a signed run showed only after a page refresh; the panel now forces bounded refreshes until a run not listed at the click appears (as a resume already did).
- **A header-only page stops before the look, and an empty input is never asked about (Part 1c L2).** A fetched page whose text outside the banner, navigation and footer landmarks is under 100 characters is refused in plain words (a 719-character fetch of a site's header and sign-in used to pass the 200-character floor); an input with no content makes the survey absent before the look and before any question, so nothing is asked and nothing is spent.
- **A fact's words must repeat as often as results were asked for (Part 1c M1, M4).** On a line asking for N results, an anchor label (M1) or a "must say" phrase (M4) that the input holds fewer than N times sits in no single result (a sort tab, a page header), so no one-result quote can hold it. `checkFactWords` refuses it at $0 in plain words naming the words, the input, the count and N (`rubric-fact-label-rare`, `rubric-fact-phrase-rare`); count 1 or no count keeps a once-only one legal. The one rulebook (`RUBRIC_RULES`) tells the drafter. Live runs mv73swnx and mv76jhj1.
- **Plain words for every rubric red (B3).** `rubric-step-twice` and every `rubric-*` code read as a whole sentence on the proposal door, the signing door and the stop text; `invalid-value` / `missing-field` on a rubric-step's parameters say where (stage, part, fact, field). A test reads the rubric red codes from source and fails on any unmapped one.
- **The long-record refusal says what to do (A1; removed with record cutting in Part 1c).** `rubric-fact-record-long` names the record, its length, the end marker given (or "no end given") and an example taken from that record.
- **An end marker the records do not hold is its own red (A2; removed with record cutting in Part 1c).** `rubric-fact-record-end` names the marker and how many records lack it; before, a partial miss fell back to the whole record and read as "too long". A marker that is the first thing after a record's start (it opens the next record too) counts as found.
- **Drafting wording.** The drafting line says `drafting (retry N of M)` only after a try that was actually refused, and `drafting (look N of M)` after one that passed (the loop drafts again after a passed try too). A refused try's reason, and the drafting stop texts, no longer end "Nothing spent." — a drafting try always paid for its model call.
- **The plan card showed the drafter's prose (run mv5e1ktb).** The confirm turn's bubble stayed above the code-worded card and was the one read. After drafting the earlier plan bubbles are dropped, so the card is the signed close's own sentences. "at most 1 lines" now reads "1 line" (and "1 word").
- **The review door's held line said "rendered by the judged floor" for a rubric close where no judge ran.** Wording only: the hold is by verdict class and is unchanged.

- **A check shown at the confirm turn could be dropped from the signed close without a word (run mv5bk400).** The composer put "lists 3 releases" in the close's notes and wrote no stage for it. Now `minClaims` / `maxClaims` count the claims listed under an input (the code counts, bareguard's `min`/`max` compares), parts say which confirmed checks they carry out (`covers`), the plan card after drafting is built from the signed close itself, every confirmed check no part carries out is moved to Not checked in code, and signing refuses when the checks shown differ from the checks of the close.
- **Wrong labels on a rubric job on files:** the close carries genre `TEXT` (not `TYPES`), its records carry no `judgedCount` (no judge ran), and the progress list says "copying input files" / "reading input files" instead of "making worktree" / "reading repo".
- **The panel could not start a rubric job with two or more local-file Inputs:** `POST /api/author/start` asked the repo proof of every card and reded line 1 ("is not a folder"). A rubric card whose first input is a local file now skips it; the session proves each line.

- **The panel shows a refused Start (Part 1c item f).** The $0 refusal that `/api/author/start` returns (an Inputs line, a Destination) was drawn as a faint 11px hint under the cap fields and never scrolled into view, so it read as nothing happening; it is now red, 13px and brought into view, like the progress list's failure line. The failed-draft refusal of a pasted web address that cannot be read no longer ends in two full stops.
- **A fact line's `~` rule is carried by its fact part, and `covers` stays on the part (Part 1c L4).** Live drafts of the flights job (panel session smv710w8c3wdh, 3 of 3 tries) were refused on form: `covers` written on every fact, and "not a red-eye" / "nonstop" sent as a judged or unsortable part beside the fact part. The one rulebook (`RUBRIC_RULES`, `REQUIRED_FACTS_BRIEF`) now says a limit the AI turns into a number goes on the time the input holds, as a `between` range marked AI's proposal, inside the fact part; a rule it cannot express goes in `refused`, never a part; and the refusals (`src/facts.js`, `src/rubricstep.js`) say where each belongs.
- **The plan card keeps the person's words (Part 1c L3).** Code settles it before anything is validated or signed (`settlePersonsWords`, `src/rubricstep.js`): a limit made only of the person's own numbers is not marked AI's proposal; a time window the AI proposed is replaced by the one explicit positive range the person wrote or answered ("between 07:00 and 23:00"; a "not between ..." rule is never read as a range); a `~` rule that a part carries is not also listed under Not checked. The look carries a rule it can number from its own knowledge ("not a red-eye") as a fact with `forRule` marked AI's proposal instead of reporting it not found, so it is not asked; and the early question's reason is cut only at a sentence end (`wholeSentences`), never mid-sentence.

### Changed

- **The plan card legend and fold wording** (chat plan card and Job tab): the legend reads "Done when every › check passes" and the mandatory-guards fold is "Always checked" (was "= the approved plan" and "Always on"). Words only.

- **barebrowse `^0.21.0` is a production dependency** (bare suite, Node 22). bare-agent keeps its own optional nested `barebrowse ^0.5.0`; the two do not conflict in a clean install.
- **bareguard `^0.21.0` -> `^0.23.0`** (`cited` decides with typed values, bind-only and `text` decides, anchors match on word edges only, a `cited` claim carrying `values` with no `decides` is red).
- **bareguard `^0.23.0` -> `^0.24.0`** (a money fact's `currency` may be one symbol or a list of 1-3 and `unit` one string or a list of 1-10, at least one; tokens with the same amount count as one price; a revoked-Proxy claim value is red `claim-value-malformed`; `rubricVocabulary` currency/unit descriptors carry `list:{max}`). bareloop still sends one `unit` or one `currency` per money fact (`src/facts.js`), so the lists are available but not yet used.
- **`~ PASS:` / `~ FAIL:` examples are required of a rubric job only when it holds a judged part** (`jobBlockFitsCheck(lines, rubric, { judged })`, hamr's ruling P1=B). A rubric on a local file holds none in this build; a rubric on a repo still needs them.
- **Node 22 or newer is required** (`engines.node` `>=22`, CI on Node 22). barebrowse, which the coming rubric `search` step drives, needs Node 22; Node 20 is past end-of-life.

## [0.41.0] - 2026-10-12

### Added

- **Settings > Providers, rewritten from fwdloop's layout (P8).** One shared grid: a key row (API shape, Base URL, the "old max_tokens" tick, Tokens, `[ Test ] [ ⟳ Refresh ]`) with its model lines under it (Use tick, In / Out $/1M, tokens), a folded summary, `label : value` lines below 1280px, and the KEYS strip stacking below 900px. **Test** and **Refresh** are one free `GET <Base URL>/models` (`src/modellist.js`); `gemini-api` is now testable. `Open keys folder` stays in the KEYS strip.
- **Model lines.** Config gains `models.<ENV>` — a list of `{ model, use, inPerM, outPerM }` — and `keys.<ENV>` becomes `{ shape, baseUrl, legacyMaxTokens }`. A price is a pair or nothing, a ticked line needs both, 0 / 0 is a chosen price. An older `keys.<ENV>.{name,priceInPerM,priceOutPerM}` still reads as one line until the row's first save.
- **"Thinking on" tick (per job).** A tick under Model in the New job card, unticked by default, saved in the signed job as the optional `thinking` boolean (absent = off; an old spec and any unticked job keep their hash). It covers drafting and the rubric judge, never the worker. `src/thinking.js` is the one owner; bare-agent (^0.52.0) says what each model can switch and reports `thinkingStatus`, which the draft log and the drafting `thinking` row show.
- **`--model <id>` and `--provider <KEY>`** on `run-u`, `run <bundle>` and the resume route name the Settings line a run works on (for a spec that names no model); `interview` takes `--model` and writes it into the draft.
- `tests/no-hardcode.test.js`: a search of `src/` and `bin/` finds no provider name, model name, web address or price in code, except an allow-list with a reason per entry.

### Changed

- **Resume of a pre-P8 run whose signed spec names no model** opens the Resume card's Model box (it was locked, so the person could not act on `--model`). The menu offers only lines of the spec's API shape (and endpoint, when the spec names one) and shows `Tick a <shape> model in Settings > Providers.` when none match; Sign & resume stays blocked until a usable line is picked, and the pick is sent as model + provider. The spec and its hash are untouched. Changing the Model line now blocks Start/Sign until its key check returns, and a late answer for a line no longer selected is ignored (the New job card shares this path).
- **Chat's Model menu** lists only ticked, priced lines as `<KEY> · <model>`; a card carries `provider` (the key's env name) beside `model`, and a stale pick is refused at $0 with one of three plain sentences.
- **A job's key is its row's own variable name.** There is no built-in key name, tier table, default model, default address or per-model gating: the "old max_tokens" tick on the row decides the output-cap spelling.
- **Existing DeepSeek rows need one tick.** An existing DeepSeek row (or any OpenAI-compatible server that wants the old `max_tokens` field) must have "old max_tokens" ticked once in Settings > Providers: the built-in per-model rule that did this is gone (no-hardcode ruling), and until the tick is set the output cap may not bind (F149).
- The Money tab groups spend by the Providers row that served it (a run no row serves lands under its own shape and address) and carries tokens per model.
- A fresh keys file holds two comment lines and no preset key.
- Dependencies: `bare-agent` ^0.51.0 to ^0.52.0.
- The exported bundle README tells the user to put their provider's API key in their keys file (the name their Settings row uses), with no vendor.

### Removed

- **Balance** (the Settings column, both routes and the `anthropicBalanceNote` config field).
- Built-in tiers and keys: `*_TIER_MODELS`, `envKey`, `OPENAI_MODEL_OPTIONS`/`paramsFor`, `PRESET_KEY_NAMES`, the vendor default addresses, the `--model sonnet|haiku` aliases, the vendor map in the Money tab.
- **`JUDGE_MODEL`** is no longer exported from the package root or `src/judged.js` (a public-API removal: pass your own model id). `resolveWorkerModel` takes `suppliedModel` instead of `defaultModel` and throws when no model is named.
- The bench row `bareguard-types-deepseek` is renamed `bareguard-types-gateway` (spec file renamed; contents and hash untouched; the patient directory it names is now `bareloop-patients/bareguard-u-gateway`).

### Breaking

- **The config shape changed.** Every row that relied on a built-in default (shape, address, model, price) must have its API shape, Base URL and model lines entered or ticked ONCE in Settings. A row on a server that ignores `max_completion_tokens` (F149) needs "old max_tokens" ticked by hand, once, before a paid run: an output cap that does not bind is a money hazard.
- **Specs signed before this release that name no `model` (or no `baseUrl`)** have nothing to run on until a line is named at run start: `--model <id>` (the hash is untouched). A signed model no ticked line carries is refused at $0.

## [0.40.0] - 2026-10-11

### Added

- **The job block (P7).** A job is now written as two numbered boxes, **The job** and **Inputs**, replacing Goal / Source / Success / Guardrails / Judge examples. A `~` line is a rule for the line above it; `~ PASS:` / `~ FAIL:` lines are a rubric's judge examples and keep their line number. Inputs are numbered `label: value`: line 1 is the repo, later lines are files inside it, proven at $0 before any session. One parser (`src/jobblock.js`) serves the panel and the CLI interview, which now asks The job and Inputs as multi-line answers.
- **Every job line is covered.** The signed spec carries `jobLines` and `inputs`. Each stage the drafter writes names the job line(s) it serves (`fromLine`, an array, so one check may serve several lines), or the line is listed in `closeDecl.refused` with a reason; an uncovered line is a $0 red fed back through the revise loop. Signed `jobLines` carry `rules[]` beside `rule`, so Reuse never cuts an example at its own `; `. Only new jobs' hashes move; Inputs is open on a Reuse.
- **Try-3 questions.** On the last drafting try, after two failed ones (validation red, seed-read failure or vacuous close, or an output cut-off), the drafter may ask up to 2 questions, each naming a job line. The panel asks each through the ordinary ask path (answer required, no Skip), adds the answer word for word as a `~` rule on that line, and drafts once more with no asking. Off unless the caller wires an asker (the CLI never does).
- **Thinking switch for drafting and the judge.** `thinkingMode` ('on' | 'off', anything else throws) is asked of bare-agent; `off` is sent only for models bare-agent's `thinkingSupport` says are switchable, and nothing is sent for a not-switchable or unverified model. The draft log records `thinking` (off / on / not-switchable / unverified) and bare-agent's `thinkingApplied` verdict per call.
- **Panel.**
  - One shared plan renderer draws the chat bubble and the Job tab: numbered lines, rules, checks under the line they serve, with *Not checked* and *Always checked* folds; an "AI's summary" row, and an "AI's open questions" row (each question its own item, then "Revise if you need to.") shown only when there are questions.
  - The Job tab runs The job, Inputs, Destination, Tools, Cap, Signed, with the job at full height; older jobs show an older-job note and keep their goal as line 1.
  - The job boxes grow to 8 lines then scroll, with the number gutter scrolling alongside; the left pane widens to 630px from 1200px wide.
  - The drafting list opens with a code-owned *thinking* row; if the model reports it thought anyway after `off` was sent, it reads "thinking on (the model thought anyway)".
  - Every drafting stop now says why in plain words (what happened, what it cost, what to do).

### Changed

- **Thinking is OFF by default for drafting and the judge, for every switchable model, worker untouched.** The default was decided by a frozen, pre-registered 8-draft ON/OFF contrast measured on **deepseek-flash only** (rule said OFF; underpowered by declaration); extending it to every other switchable model is hamr's ruling of 2026-10-11, not a measurement. `on` sends nothing and is byte-identical to a call with no knob. The deepseek-flash request body is unchanged (thinking disabled, now produced by bare-agent); the per-model allow-lists in `src/providers.js` are deleted.
- A secret-shaped input file is masked, not refused (matching the worktree repo door); `.env` by name and symlinks are still refused.
- Dependencies: `bare-agent` ^0.49.0 to ^0.51.0.

### Fixed

- **Output cut-off is a failed try, not provider-red.** A drafter answer stopped at the output cap (`truncated:max_tokens`) now goes through the same retry ladder as a malformed artifact, with the reason "the AI's answer was cut off at the output limit"; the cut-off reply is not replayed, `AUTHOR_MAX_TOKENS` is not raised, real transport failures stay provider-red, and spend stays booked. An all-cut-off try also counts for the try-3 question gate. Test-proven only, not exercised live.
- A dropped connection (ECONNRESET "socket hang up") is a call casualty like ETIMEDOUT, and the scout stop says in words that the first look did not complete (F217).
- `proveInputFiles` compares like-for-like, so a repo behind a symlinked parent proves its Inputs.

## [0.39.0] - 2026-10-10

### Added

- **Rubric judge rulebook (F192).** `says-what`: the doc description must say more than the function's own name; name words match by prefix (init/initialize; a shorter word of 4+ letters), and with no doc block `has-doc` alone owns the red. `params` also reds an extra `@param` that names no parameter, and a missing field of a destructured parameter once the doc names any field. `has-doc` checks the artifact itself: the judge only points at the declaration, code finds the `/**` block above it. Quote matching uses bareguard `quoteIn` with `wholeLines`, so a quote that dropped a leading `* ` still matches. The injection facts check shares `has-doc`'s acceptance, and every rule carries a plain-words `means` for the case-proposal prompt.
- **A calibration case may not expect a red the rulebook cannot raise** (a `has-doc` red on a function that has a JSDoc block); it is refused before any locate call.
- **Calibration record.** A per-case `diag` (locate facts, full reds, per-attempt cause) is recorded beside the graded rows, and each failing case gets one plain why-line. Grading, hashes and verdicts are untouched.
- **Judged write fence.** A judged stage may only judge files inside the job's write fence; otherwise the red `judged-outside-write-scope` fires at draft time, before signing, on every door (authoring revise loop, signing, runner pre-flight, hand-written or reused specs).
- **Worker warning.** When a job's close carries the js no-suppressions check, the worker is told up front that it reads comment lines too.
- **Panel.**
  - A refused rubric proposal and a refused signing each say why in plain words (panel and CLI share one owner); the full reds go to `draft-log.jsonl`.
  - The calibrating line shows the gate's real score (8 of 10 / 3 of 5), not a stale check mark.
  - The confirm plan reads as headed sections (#PLAN / #CHECKS / #NOT CHECKED, and #QUESTIONS when raised).
  - The step map is fit-to-text chips with arrows, a line-start arrow on wrapped lines, and ↻N plus a dashed box for retries.

### Changed

- **Strike governor.** A judged stage's trend number is its distinct red count, compared to best-so-far; the gap headline reads "N red(s) across X of Y artifact(s)". Identical, flip-flopping or growing judged reds now strike (they read as not comparable before).
- **Judge thinking is off** for the rubric judge on deepseek-flash, per call and allow-listed; workers and the drafter are unchanged and `JUDGE_MAX_TOKENS` stays 4000.
- **Revise reopens the job's boxes**, filled as drafted; Start drafting then drafts fresh. The typed change request is gone: `POST /api/author/:id/revise`, `session.revise`, the "N changes left" hint and `revisesLeft` are removed. The CLI confirm turn is unchanged.
- Dependencies: `bareguard` ^0.13.0 to ^0.21.0, `bare-agent` ^0.43.0 to ^0.49.0.

### Fixed

- **A passed calibration satisfies the seed-red gate for any close with a judged stage**, mixed or pure. The old test read a function's arity (always true), so signing refused a mixed rubric close after calibration passed 10/10 (live session smv0tasvb0u89).

### Known limits

- The judge's false-red classes seen on live run mv1j01sl are parked (FINDINGS F192 f), not fixed.
- The step-map chips and the new panel text were not checked at phone width by a person.

## [0.38.0] - 2026-10-08

### Added

- **Edit in chat on every run that did not finish green.** The Chat card opens filled from the run's signed job with every box open; Start drafting works as for any new job. The Ended block's NEXT line points at the button, and a refused Resume says so too.
- **Resume moves to the left Chat card.** Resume mode locks the signed job and opens only the two caps (money and time); Sign & resume posts the same body as before.
- **Expanded jobs show their latest 7 other runs;** older runs are reached by search.

### Changed

- The run page's Job tab is read-only on every run; the Job-tab resume mode is gone.
- A stopped run wears `[■]` (red), not `[✗]`, on every surface.
- Reuse workflow is offered only from a run that earned its green. The Reuse list shows only jobs with a real green run; an already-green run offers Edit in chat instead; `POST /api/author/start` refuses a reuse of any local run that did not finish green (the server owns the rule, not just the pickers); and a delivery-refused ending offers Reuse only on a run that earned its green.
- The Reuse picker reads "Loading…" until its list arrives, and switching the Check type radios no longer blanks the New job boxes.

### Fixed

- A run cut by the money or wall cap reads `capped` on every surface: a leg that ended escalated on a money-halt or wall-halt, and a cap-cut open step on a single-leg run, no longer read as failed. One helper (`capKindOf`) owns the rule.
- A Stop clicked in the fix loop reads "during the fix phase ... a resume continues the run" instead of the step text "a resume re-enters this step", which was wrong where no step exists (found on run muxwwrgs).
- Small cleanups with unchanged behaviour: the `npm ci` comment matches the code, a dead pid above `pid_max` is handled, and tests follow the new panel behaviour.

## [0.37.0] - 2026-10-07

### Added

- **Reuse workflow picker.** The panel's Check type is one radio group of three, the third being Reuse workflow: a search list of jobs that have a green local run. Picking one goes through the existing reuse door (change and leave-reuse included); the Start button is gated on a pick. The origin line is retired. Backed by `GET /api/author/reuse-jobs`, one entry per job with its newest green run id and the same estimate line "Start from this" shows.

### Fixed

- **Stop is honoured at every round seam.** The stop request was read only in step rounds; the scout, plan and close-fix rounds ignored it while the page said "stopping". It is now read at each of them (found on run mup3h70u).
- A throwing panel POST handler answers a 500 JSON error instead of killing the panel.
- Settings: a price row with exactly one of the two boxes filled saves nothing in that row and says "Fill both price boxes or clear both."
- A died run's in-flight part on the Run map reads `[?] died`, not passed.
- Panel status wording comes from the one status table: a step box reads `[sign] word` (passed / failed / capped / stopped / died), never "done"; step cards and Audit rows show the word only (the attempt glyph is their sign).
- The drafting progress line reads "drafting (retry N of M)" on a drafting call after the first.
- The CLI `run-author` non-repo refusal uses the same message as the panel (`nonRepoSourceMessage`, now in `src/source.js`).
- A `tree-changed` close detail on a single-file write scope names the file, not the glob path.
- The Providers table row's closing `</tr>` is no longer missing.

### Changed

- Refactors with unchanged output: `getRunDetailBody` takes its drafting shift from `draftingShift` (one owner); the dead `orphanCalls` accumulator in `readDraftSteps` is dropped.
- Tests: page-extraction pins follow the picker; the drafting part is pinned on a running panel-authored run; the resumed already-green worktree path is pinned (it held, no fix needed). Docs: PRD addenda pointer to v1.89; `bareloop.context.md` and docs sweeps.


## [0.36.0] - 2026-10-06

### Added

- **Repo jobs run in a git worktree in the person's own repo.** A panel drafting session makes `<repo>/.bareloop/wt/<session>` (detached at HEAD, hidden through the repo's private exclude, with a notice for uncommitted changes) instead of copying the source. `git worktree add` and the green-end commit run none of the person's git hooks. `node_modules/` is hidden the same way as `/.bareloop/`, so installed packages never read as worker writes. A GREEN run commits its work to the work branch and removes the folder (kept only while a review door is open); any other end keeps it. The Ended block gives the `git merge` / `git branch -D` text on green and names the folder otherwise; Resume is withdrawn once the folder is gone. The bundle door shares the one worktree-making module.
- **bareloop installs npm dependencies itself.** For an npm lock file, bareloop runs `npm ci --ignore-scripts` at $0, before any token, with a secret-stripped environment. Any failure, or another lock file (yarn, pnpm), falls back to the install-needed wait. `missingDependencies` now carries `dir` and `lockFile`. The panel step reads "installing packages" while it runs and "Installed packages (npm ci)." on success.
- **Run names `job (run-N)`.** Runs are numbered per job, oldest first (`runNo` in the run list and run detail); rows, cards, the workflow row and the header use the name. The real run id stays in the Resume and Reuse texts. Runs search also finds `run-N` and `job (run-N)`.
- **Settings: price per key row.** The Providers table takes In $/1M and Out $/1M per key (blank = not set; a half-set price is refused; the price posts once both boxes are filled or both are empty). Columns are Key, Name, API shape, Base URL, Test, Tokens used, Balance, In $/1M, Out $/1M.
- **Settings: Open keys folder button** (`POST /api/settings/open-keys-folder`) replaces the keys path text; the path shows only when the folder cannot be opened.
- **Drafting part.** A panel-authored run serves its drafting as the first part on the Run map, its card and the Audit grouped view, with a per-step table (time, calls, model, cost, total) read from a per-session `draft-log.jsonl`.
- **Runs list cards are two lines**: workflow card `job (run-N) word / check, cost, wall, date`; sub-card `(run-N) word / cost, wall, date`.

### Fixed

- A gate-audit move across devices no longer crashes a worktree run: `moveFile` falls back to copy and unlink on `EXDEV` (the workdir can sit on another drive than the spine dir).
- A green worktree run always commits its work to the branch, including door-open and leak greens, and does so right after the gate-audit move, before any later readout step can throw.
- An already-green worktree run removes its folder (and commits a resumed leg's uncommitted work) instead of leaving it behind.
- Panel: a price box typed alone no longer flashes the half-set error; card textareas auto-grow as you type.
- Tests no longer write settled rows into the real run list (`cli.test.js` passes `keysHome` with `runlistHome`). Test-only.

### Changed

- A secret already in the person's own repo no longer refuses a worktree repo source: it is masked wherever bareloop records it. A `.env` file by name is still refused.
- The link-login item is dropped; the panel's token-in-page model is unchanged.
- The progress step label "copying source" reads "making worktree".
- `prepareSource`'s manifest type is `Record<string, any>` (types only).

## [0.35.0] - 2026-10-05

### Added

- **One run = one id (resume).** A resume now continues the SAME run: one runid, one spine file, a `leg-resume` marker opens each new leg (`legsOf` is the one owner of leg boundaries). Outcome is the last leg's, money is each leg's own spend summed once, wall is the sum of leg windows with the gap between legs excluded. The run list keeps one row; the panel shows one card (`resumed xN`), an Audit leg divider, and a dotted map connector. Resume readers (`readResume`, pause age gate, `deathAtOf`) read the latest leg.
- **Panel Stop.** `POST /api/runs/:runid/stop` writes a stop request that is read at the round boundary where the money cap binds (not between steps), so a one-step run can be stopped. The leg ends as the resumable outcome `stopped` (`stopped` joins the checkpoint outcomes); resume re-enters the cut step. The page says "stopping after this turn...".
- **Panel Resume.** `POST /api/runs/:runid/resume`, a Resume mode on the run's Job tab where only the money and time caps are inputs ("Money cap ($)", "Time cap (min)", Sign & resume). Changed caps write `resolved-spec-r<k>.json` beside the original. A cap at or below what is already spent or used is refused at $0.
- **Ended block.** Every finished run carries one code-owned reason / next line (`ended` on the run detail, `endedLine` on the run list), shown on the Audit tab and under the job name on the card. Resume is listed only when the engine would accept it; a strike-governor cap-halt is no longer read as the money cap.
- **Reuse workflow.** Green runs (and imported jobs) offer [Reuse workflow] in the Run tab's top action row: the origin's signed spec is copied and only five boxes are open (Source, Destination, money cap, time cap, Model; the server refuses any other change). `workflowKey(spec)` identifies "the same job" (signed spec without source, destination, budget, wall, provider/model; `jobSpecHash` untouched). The estimate line reads "Same job - G green - N not green - about $X and M min a run", with unknown said, never rendered as $0. Red rows say "Change the job: + New."
- **Read-only Import.** A guarded folder browser (`GET /api/fs/list`, folders only, no symlinks, depth-3 search for job bundles, remembers the last folder), `POST /api/imports`, `GET /api/imports[/:id]`, rows in `<home>/imports.jsonl`, re-read on every view ("changed since import", "folder not found"). An imported job opens in the normal Run / Audit / Job tabs: an IMPORTED box, then the SUMMARY and MAP of its latest green run (from the bundle's spine, else its bridge, else "no green run in this bundle"). Reuse re-verifies the bundle and every close stage's signed bytes at the moment of reuse; the person signs it here. Re-importing a folder updates its one row.
- **Runs list.** Runs/workflows first, imported jobs below; one code-owned status table (sign to word) read by run cards, expanded rows, the header, imported rows and MAP step cards; step names as written; Audit step rows wear the Run tab's sign and word.
- **Monthly claims.** Settled per leg: a resumed run stays one listed row and only the leg's claim is released.
- **Chat panel rework.** One chronological progress list (every pipeline step is one line that updates in place; a resumed step appends a new line; detail on its own line; one drafting line carrying model and cap), sitting under the thread above the ask box and auto-scrolling when it changes while live. One wide main button whose wording follows the moment (Start drafting / Sign & run / Check again / Send / Sign & run). The Chat tab always opens on an empty job card with Clear (or Abandon while a session is live and unsigned) on the card; `+ New` is gone. Ask box is a wrapping textarea (Enter sends, Shift+Enter is a newline) dimmed until there is something to reply to; job-card free-text boxes wrap and auto-grow; focused field gets the accent border. The card is fully locked while a drafting session is live.
- **`POST /api/author/:id/abandon`** ends a live authoring session: terminal phase `abandoned`, releases the one-at-a-time lock, keeps booked drafting spend, books an in-flight call's usage, starts no new model call.
- **`GET /api/author/live`**: a refreshed Chat page re-attaches to the one live authoring session (reuse included), card refilled from the session's own copy.
- **Run summary** counts steps, not parts (a stopped-then-continued step is one step); a halted step's time stops at its leg's end.

### Fixed

- **F122 2A (b):** a step worker round cut at `max_tokens` (`truncated:max_tokens`) is now a failed attempt on the strike ladder, not provider-red; the same holds for the close-fix loop (the cut round is discarded, its spend stays booked, the next fix prompt carries a cut-off note). Scout, drafter and replan keep provider-red.
- **F212:** a single-file `writeScope` is now seen by the tree snapshot, so `tree-changed` no longer reads 0 files changed when the worker edited that file.
- **F213:** drafting spend of an authoring session that never became a run is booked (`draft-spend.json` written after every metered call, counted by the monthly and Money readers, attributed by start time).
- Authoring refusals at $0: a repo source's absolute Destination is refused before any model call (one rule for the fresh and Reuse card; a repo Destination is the write fence); the non-repo refusal names what the door found (single file / plain folder / other); the reuse refusal names the provider in plain words.
- A dead panel token (server restarted) shows one reload line and stops the Chat poll; a session's refusal is recorded once, in the progress line only.
- Panel: a live run headline no longer reads `undefined` for wall time; a run with no spine yet reads "starting..."; live cards carry the same money/time floors as the right pane; Ended reasons are plain words with no raw engine detail; the IMPORTED box names the run behind each exported-history price; Providers keys-file path is never a hardcoded guess.

### Changed

- Tests that spawn a real runner take HOME and keys from a scratch dir (`cleanEnv()`), and pause/checkpoint fixtures are relative to today (the 60-day pause TTL expired a literal 2026-08-04 date). Test-only.
- Small refactors: one spelling of the panel bind address in the Host and Origin guards; judge-round `rateSource` uses the one `rateSourceFields` helper; `monthly.js` header describes the held-money refusal form.

## [0.34.0] - 2026-10-01

### Fixed

- Judge rounds now carry `rateSource` (`'caller'` under your price, else the guess label the worker rounds carry), so a customer-priced judge round counts as vouched, not other, in the provenance readout and the monthly counts. Dollar totals are unchanged. Evidence: live run `mup3h70u` (136 worker rounds `caller`, 14 judge rounds without it).
- The monthly-limit refusal now names the money a run in progress holds: `Max $4.00 (monthly limit, $5.95 held by a run in progress)` (`runs` when several); with nothing held the text is unchanged. `monthSpend` / `checkMonthlyRoom` also return `heldUsd` and `heldRuns`.
- The interview's "Run it now?" now starts the packaged door (`bin/bareloop.mjs author`, same flags) instead of `scripts/run-author.mjs`, which the published package does not ship.
- One "is this run alive" rule (`runIsAlive`, `src/runlist.js`) now drives both the panel's [▶] / [?] glyph and the monthly limit's hold: the run row's pid first (`isLiveRunner`), the spine-mtime rule only for a row with no pid. A run whose pid is alive but whose spine is quiet for 10+ minutes now reads running, not died; a dead pid with a fresh spine reads died. A `job-end` on the spine still wins.
- `--resume` now also refuses when the predecessor run's own run-list row carries the pid of a live bareloop runner, not only when a watchdog kill record names it (same refusal text).
- Every panel GET/HEAD route now refuses (`403`) a request whose `Host` is not the panel's own `127.0.0.1:<port>` (one shared `checkHostGuard`, also used by the write routes' guard), so a page on another origin cannot read the run list through a rebound DNS name. No token is needed to read.
- The monthly-limit check (and so every run start) no longer parses the spine of every run ever listed: it reads only runs listed in the current local month, plus any claim still held by a live runner. The Money tab's all-time figures still read everything.
- A key row priced 0 / 0 is still accepted, but the `price    yours:` readout (run preview and run tail) now ends with a warning that the price is $0 so spend and limits read $0.
- A run that stops at $0 on a SOURCE-MANIFEST-RED, DESTINATION-RED or CLOSE-TIMING-RED now releases its monthly claim (the same `released` entry as a run that never started), so it leaves no ghost row and the month no longer reads "at least".
- A spec whose `budgetUsd` is not a finite number (e.g. `1e999`) is refused by `validateJob` at $0, and the monthly-limit check (`checkMonthlyRoom` / `claimRun`) no longer reads a non-finite cap as $0 — it never fits.
- A bundle money halt that used the whole signed ceiling now says no room is left under the signed ceiling (and prints no resume line) instead of a `--budget <more than X, at most X>` placeholder nothing can satisfy.

## [0.33.0] — 2026-09-30

### Added

- **Your own price, per key row.** `config.json` `keys.<ENV NAME>.priceInPerM` / `priceOutPerM` (USD per
  1M tokens, in and out; both or neither, each a finite number 0 or more) set what the model behind a key
  costs. `ratesFor(provider, baseUrl, rows, model)` (`src/providerrows.js`) is the one lookup, on the same
  row `keyNameFor` picks the key from. The run doors (`run-u` / `run <bundle>` / the panel via
  `src/userrun.js`, `run-author`, the panel's authoring session) resolve it once at $0 and hand it to every
  model call as bare-agent's `Loop({ rates })`: worker, scout and planner rounds, the drafter and confirm
  turn, and the judge (priced at the judge model's own row; falls back to the worker's price when the model
  names no row on that endpoint — `judgeRatesFor`). Priced rounds read `rateSource:'caller'`. A bad
  price (one field, negative, non-number) refuses the run at $0 with "Nothing spent." and never falls back
  to the guess. No price = no `rates` key = the built-in guess, unchanged. The run preview and run tail print
  `price    yours: in $0.006 / out $1.20 per 1M tokens (DEEPSEEK_API_KEY row)` when a price is set. New:
  `runJob` / `runPlan` options `rates` / `judgeRates`; `runAuthorScout`, `authorCloseForJob`,
  `makeLoopGenerate` and `defaultJudgeLoop` take an optional `rates`. The Settings screen field is a later
  UI part; until then edit `config.json`. Past runs are not re-priced. Not covered: native (CLI) sessions
  (they report their own cost) and the reuse engine (`runReuse`), which resolves no key row.

### Changed

- **Monthly limit: a run claims its cap at start and holds it until it is done.** The run-start seam
  writes the run's row FIRST (now carrying `pid` and `capUsd`; no lock file — records only), then reads
  `runs.jsonl`: only the claims above its own row count, so whoever runs first holds. A run whose pid is
  a live bareloop runner stays held at its full cap however quiet its spine (no more 10-minute silence
  drop); a dead run's claim is closed by whoever finds it, with an attributed `settled` note
  (`process gone`, first note wins); a run that does not fit appends a `released` entry and refuses
  with the exact `Max $X (monthly limit)` text. A finished run appends its own `settled` entry. Old
  rows without a `pid` keep the spine-mtime rule. The `resumingSpine` special case is gone (a resumed
  leg's dead process already counts at its floor). `--resume`'s "is the old process alive" check now
  recognises `bareloop run-u` / `bareloop run` and shares `isLiveRunner`.
  `isLiveRunner` now needs a node executable (or a runner-named argv[0]) plus a runner-named argument, so a
  recycled pid running e.g. `nvim` on a bareloop path no longer holds a dead run's cap; a claimed run (or, with no monthly limit, a listed one) that
  exits at $0 before its spine exists is released (`reason: 'not started'`) instead of leaving a ghost row.
- **One runner: `bareloop run <bundle>` is now a thin door to the `run-u` engine.** The exported
  bundle CLI no longer carries its own `runJob` caller (`doRun`) and provider wiring
  (`buildProviders`); `src/bundlerun.js` keeps only the bundle checks (integrity, deps, envelope,
  blessing before any key read), the tightened spec, the fresh worktree, the history row, the
  first-green blessing and the merge hints. Consequences: a bundle can name any provider whose key
  is in your keys file or env (the ANTHROPIC-only refusal is gone); the **monthly $ limit now
  applies to a bundle** run (exit 2, nothing spent, no worktree); a missing key is the engine's
  refusal, **exit 2 naming the key** (it used to print the bundle README and exit 0 — the README now
  prints on the unblessed first-run screen); the close-fix cap for a bundle is run-u's 4 (was 3 —
  one number for every caller); the outside watchdog now guards a bundle run; a bundle green mints
  no bridge file; the engine's job-end tail read tolerates a torn spine line (as the bundle door's
  already did).
- **`bareloop run <bundle> --resume <runid> [--repo <path>]`** — a halted bundle run resumes into
  its own worktree through the engine's resume gates and spend fold. Each run leg writes
  `runs/<runid>/run.json`; a resume's `history.jsonl` row carries `resumedFrom`. Proven with tests against a real git worktree and a scripted
  provider; not run live.

### Fixed

- **The outside watchdog now ships in the package (F205).** `scripts/u-watchdog.mjs` moved to
  `src/u-watchdog.mjs`: `package.json` `files` omits `scripts/`, so an installed run spawned a guard
  whose script did not exist and it died silently at startup.
- **The bare `bareloop` menu's "2 run" now honours the monthly limit.** It handed the bundle door no keys
  home, so the limit, your price and the key-row choice were all off; it now gets the same home
  `bareloop run <bundle>` does.
- **A halted bundle run's printed resume command keeps your tightened `--budget` / `--wall`.** It used to drop
  them, so the next leg silently reverted to the signed ceiling. The money-halt hint for a bundle no longer
  says to edit `budgetUsd` (a bundle's spec is manifest-hashed and cannot be edited).
  After a MONEY halt the line does not repeat the exhausted `--budget` (chain spend is folded, so pasting it
  halted again at once); it prints `--budget <more than $<spent so far>, at most $<signed budgetUsd>>` for the
  person to fill in, and the lever list says to choose a larger `--budget` up to the signed amount. Nothing is
  filled in automatically. Other halts keep your tightened `--budget` / `--wall` as before. Printed text only.
- **Printed commands no longer name scripts the package does not ship.** Entered through `bareloop run-u` /
  `interview` / `author`, the approve, resume, pause and reopen lines (and the interview's run-author line and
  the author's run-u line) now read `bareloop run-u …` etc.; `node scripts/*.mjs` is printed only from the
  source-tree scripts. One owner for the spelling: `commandFor` in `src/invoke.js`.
- **Printed copy-paste commands name the key variable the run reads and carry `--registry` / `--workflow`.**
  The approve and resume lines from `run-u` and `run-author` used to leave these out, so a pasted line could
  read a different key row or drop the run-list registration (F207 b). Printed text only.

### Removed

- `doRun`/`buildProviders` in `src/cli.js` and the `resumable: false` wiring for bundles (F130).

## [0.32.0] — 2026-09-29

### Added

- **Panel Settings (P4a)** — `~/.config/bareloop/.env` keys-file loader (shell env wins; keys
  never reach the page), `config.json` (monthly $ limit, chosen key variables, Anthropic balance
  note), a monthly $ limit that refuses a run start with `Max $X (monthly limit)` at both
  `run-u` and the panel Sign & run, and a Settings view with a Money & limits tab and a Providers
  tab (read, $0 Test, key-name dropdown). Add/edit/remove providers is P4b. There is no monthly
  time limit. **The monthly limit is checked by `run-u` and the panel only — `bareloop run
  <bundle>` does not check it.** An unreadable `config.json` refuses a run start; a month whose
  spend is incomplete reads "at least".
- **Money & limits tab** — total and this-month spend and tokens as two header tiles ($ and
  tokens, month first), a monthly $ limit that saves on change, and a per-provider breakdown
  table ($, wall minutes, tokens; this month and to date). Wall time is job-start to job-end
  when the run ended, otherwise an "at least" floor; unknown is shown as unknown, never 0. A
  spine with no recorded provider is labelled "not recorded (model X)", never guessed from the
  model name.
- **`replay-live --live-audit`** (`scripts/replay-live.mjs`) — opt-in: a $0 replay keeps its
  sidecar in a scratch patient dir while it paces, so the panel's live tool-log fallback can be
  seen on screen. Default replay is unchanged.
- **Panel Providers tab is the keys file (P4b)** — one Settings row per key in
  `~/.config/bareloop/.env` that has a value (the file is created with five empty preset lines,
  `ANTHROPIC_API_KEY` / `DEEPSEEK_API_KEY` / `OPENAI_API_KEY` / `GEMINI_API_KEY` / `LOCAL_API_KEY`,
  when missing; an existing file is never edited). Each row has an editable Name (the model id Chat
  uses), API shape (Anthropic / OpenAI-compatible / Gemini), Base URL, a $0 Test at that shape and
  URL, and a total Tokens used; changes save to `config.json` `keys.<ENV NAME>`. A key value of
  `null` counts as set and means "no real key" (local servers); the provider gets a placeholder,
  and local rounds price as an `estimated` guess, never a real $0. Reload keys re-merges the
  keys file onto the shell environment per request, so edits and removals take effect without a
  restart. Chat's Model menu is the Settings
  rows, and one owner (`src/providerrows.js`) resolves model to key + shape + URL for Chat, the
  author doors and the run doors.
- **Providers tab names a shell-only key** — a preset key variable exported only in the shell
  (not in the keys file) gets no row and no Chat model; the tab now says so under the table, by
  name only (`GET /api/settings/providers` returns `shellOnly: string[]`, never a value).

### Changed

- **Panel: no price is displayed** — the Providers table Price column and the Chat job card's
  Token price field are removed. Display only: cost recording, the `estimated` provenance, spend
  sums, caps and the monthly limit are unchanged.
- The Chat cap row is two equal full-width columns (Cap $ | Time cap) at every width.
- `config.json` `providers.<row>.key` (P4a key-name dropdown) is replaced by
  `keys.<ENV NAME> = { name, shape, baseUrl }`; the hardcoded `PROVIDER_ROWS` and the panel's fixed
  `MODEL_OPTIONS` are gone.
- **Monthly limit counts running jobs at their full cap** — a run still in flight (no `job-end`,
  spine written to within the panel's died window) is counted against the limit at its own leg
  cap, not its spend so far, so two runs cannot both start against a limit only one fits. A died
  run still counts its floor. The Money tab's "$ month" stays real spend.

### Fixed

- **Monthly limit no longer double-counts a resume** — `run-u --resume` on a leg killed within
  `DIED_MTIME_MS` reserved the old leg at its full cap AND asked for the remainder, so a resume
  that fit was refused; the resumed leg now counts its real spend only
  (`checkMonthlyRoom({ resumingSpine })`).
- **`POST /api/settings/money` no longer clears the limit on a bad body** — an empty or
  unparseable body, or JSON without the `monthlyLimitUsd` key, is a 400 and leaves `config.json`
  alone; only an explicit `null` or blank clears the limit.
- **A bad `monthlyLimitUsd` no longer reads as "no limit"** — a `monthlyLimitUsd` present in
  `config.json` but not a number above 0 (`"50"`, `-5`, `0`, `true`, `{}`) now refuses the run
  start and shows as a config problem on the Money tab, like an unparseable file. Absent or
  `null` still means no limit.
- **Panel author routes: `jobsDir` and body size** — the name-collision check's `jobsDir` test
  seam is now server-side only (it was readable off the client's job card, so any
  `/api/author/start` body could repoint it), and POST bodies over 1 MiB get 413 and the request
  is destroyed (the reader had no cap and ran before the click guard).
- **Providers Test** — a connection failure now reads "nothing answering at <URL>"; the Test
  cell keeps a fixed width and wraps its result. **Tokens used** counts older model-only spines
  toward the row whose Name exactly equals the model.

## [0.31.0] — 2026-09-29

### Added

- **Panel Chat authoring (P3)** — the Chat tab now drafts a job from the page: a job card
  (source, goal, Model, `Cap $` / Time cap), a chat thread, and Send / Revise / **Sign &
  run** actions, backed by new `POST /api/author/*` routes. Every POST needs the
  per-server-start token plus an Origin/Host check (the human-click guard); the sign route
  additionally requires the exact spec hash from the session's own signing file and is the
  only path that ever spawns `run-u` (argv array, ends in `--approve <hash>`). A single
  progress indicator (amber cycling dots, green `[done]`, red `[stopped]` with the reason)
  replaces per-phase chat bubbles; step lines carry no who-label; a pending ask always wins
  the label ("waiting for your OK" / "install needed" / "waiting for your answer"). The
  page opens on the Chat tab.
- **Install-needed pause + Check again** — a repo copy with missing dependencies no longer
  refuses outright: the session pauses, names the copy and the exact install command, and a
  **Check again** button re-runs the same check on the same copy (bareloop still never
  installs anything).
- **Model check under Model** — one `[✓]`/`[✗]` line: key found/missing/bad-shape/rejected
  (401/403 reads "key rejected", not "may be flaky") plus a $0 GET-only reachability probe
  (`GET /api/author/model-check`, `checkProviderReachable` in `src/providers.js`). A missing
  or bad key blocks Start; an unreachable endpoint shows red but never blocks.
- **One cap covers drafting + run** — the separate Drafting cap field is gone. Drafting runs
  under the same signed Cap `$`, and at sign the run's enforced ceiling is Cap minus what
  drafting already spent. `runJob` takes `draftSpentUsd` and `draftSpendComplete` (carried on
  `job-start` as their own fields, never `priorSpentUsd`, so a first run never reads as a
  resume); `run-u` gains `--draft-spent-usd <n>` and `--draft-spend-incomplete` (validated
  like `--read-shim`/`--scout`, carried in every resume/decide re-invocation tail);
  `bareloop author` prints its drafting spend and the exact `run-u` command. Spend renders
  as "$X ($Y drafting) of $Z", and an incomplete drafting fold reads "at least" on both
  figures.
- **Plain-question check lines** — the "checks N/M" headline is withdrawn. Run-tab part
  cards and the Audit tab show "all N checks passed" or the first failing check in plain
  words, e.g. "check #2 src/checks.js has 0 type errors? — 4 left, need 0"; an expanded
  attempt row lists every declared check in order, including ones that never ran
  ("not run"). One server-side owner maps each declared stage to its question ("did it
  change any file?", "no casts or silencers added?", "does the test suite pass?", "no
  failing tests?", …); numbers use three closed shapes ("N left, need T" / "N of total" /
  "N, limit M").
- Coloured `[✓]`/`[✗]` result glyphs on Run-tab part cards.
- The fix worker's prompt now carries a facts-only close-grade history: "checks passed
  N/M -> N/M -> …" (over the DECLARED stage count) and each stage's own number history
  ("count-stage 12 -> 0"). Nothing generated, no advice.

### Changed

- **Panel money renders at 2 decimals everywhere** (`<$0.01` for a real sub-cent amount, a
  floor rounds down). The CLI's 4-decimal `--all` output is unchanged.
- **The "worse than before" confirm-turn question is retired** from both the panel and the
  CLI — an empty answer always meant "nothing beyond Guardrails"; it now is never asked.
- Chat tab cap row and labels follow the mockup (`Cap $`, `Token price $`, Time cap);
  Audit tab Time cells show `HH:MM:SS` (full ISO on hover) instead of overflowing at
  390px.

### Fixed

- **Live runs show a running floor, not "unknown"** — "$X so far (Y drafting) of $CAP ·
  running Zm" on the Summary box and on a live run's own card; part-level tool counts on
  a live run resolve through the same live audit-sidecar reader as the Audit tab.
- **Job tab was permanently blank** — two elements shared `id="job-card"`; the read-only
  card is now `job-card-readonly`, with a regression test banning duplicate ids.
- **A failed or rejected chat POST no longer loses the typed answer** — the input clears only
  on a proven success and errors persist in their own element instead of being wiped by
  the 2-second poll.
- **Fix-loop governor reads a declared close's numbers (F198)** — it fed on text-parsed
  grades that read `null` for every declared count-not-worse gap; it now reads the close's
  structured `{stage, value}`, so its progress/strike counting sees real convergence or
  stalling. No limit or direction change.
- **Escalated fix-loop exhaustion no longer advertises `--resume` (F197)** — `escalated` is
  not resumable, so the option states that plainly instead of an unreachable "rerun with
  --resume".
- The plan part's wall time no longer reads ~0.0s for a real multi-second call (replay-side
  fix; display only).
- "Checks passed N/M" uses the declared stage count, not the count that ran under
  first-red-wins — in the panel and in the fix worker's prompt (F203).

### Docs

- `bareloop.context.md` documents the `/api/author/*` routes, `draftSpentUsd`,
  `draftSpendComplete`, `--draft-spent-usd`, `--draft-spend-incomplete` and
  `moneyWithDraft`; PANEL-BUILD.md and the PRD carry the dated P3 / one-cap addenda.

## [0.30.0] — 2026-09-27

### Added

- **Panel step map draws the retry loop** — a multi-attempt step (and the post-step fix loop)
  now renders its "try N" curve and label on the map, alongside a pulsing amber dot on the
  live-running box (same geometry as `design/panel-mockup.html`).
- **Runs list and open run poll live** — a single poll owner refreshes the Runs list every
  tick and the open run's own detail while it is still live (`▶`), stopping once it dies
  (`?`) or gets a real `✓`/`✗` verdict; polling pauses on a hidden tab and catches up on
  return. Re-renders are skipped when the fetched payload is unchanged, and scroll position
  is preserved across poll-driven rebuilds.
- `scripts/replay-live.mjs` (**dev-only, not shipped** — excluded from the published
  package) paces an archived spine into a live-looking run for panel development and
  screenshot proof, without touching the source spine or `~/.config/bareloop`.

### Changed

- **Job tab field order**: Check type, Model, `$` cap / Time cap, then the rest — moved per
  hamr's ruling.
- Job tab no longer shows a separate Job name field; the run's own card title already
  carries it.

### Fixed

- The retry loop's "try N" curve and label now stay inside their own step box at every
  width, including narrow/mobile widths (previously could render past the box's left edge
  at widths like 350px).
- An open (still-running) attempt on a live run now reads `▶` everywhere — map, part cards,
  and Audit tab — never the died `?`, which is reserved for a genuinely died attempt.
- The `[▶]` glyph now pulses for a live run everywhere it appears (runs list rows,
  Workflows, the run header).
- A running step's own in-progress attempt no longer leaks into a phantom fix-loop part on
  the map.
- A live fix-loop attempt whose window is still open now reports its outcome as unknown
  rather than a fabricated red, so the map correctly shows it as running (with its pulsing
  dot) instead of prematurely stopped.
- A live run's Audit tab and tool-call/cache summary now fall back to the during-run
  tree/worktree gate-audit path, so tool calls are visible while a run is still in progress,
  not only after it finishes.

### Notes

- F195 (open): `/api/runs` re-replays every archived spine on every call (~457ms CPU at 250
  rows, no per-row cache). Mitigated in this release by throttling the Runs list poll to
  10s; the root cause is still open.
- F196 (parked): a finished bundle run's tool log can be unreadable due to a sidecar naming
  mismatch between `spine.jsonl` and its renamed gate-audit sidecar. Not fixed in this
  release.

## [0.29.0] — 2026-09-26

### Added

- **`bareloop` panel (N6/P0/P1)** — a read-only HTTP server (`bareloop panel`, bound to
  `127.0.0.1:4700`) serving a single-page app built from one run list
  (`~/.config/bareloop/runs.jsonl`, populated by `bareloop run`/`bareloop runs backfill`).
  The page reads the library's own `replayRun`/spine/gate-audit functions directly, in-process
  — the same read side `bareloop replay` uses, never a duplicated parser.
- **Run tab: step-map + per-part cards.** A plan-shape run renders one two-line card per PART
  (scout, plan, each step, each replan, the post-step fix loop, judge when recorded), each
  clickable through to its own slice of the Audit tab; an old-shape (iterations, no
  step-start) run collapses to one "run" card.
- **Audit tab: Grouped (part → attempt → rounds table) and Flat views**, a search box
  (matches job/runid/model), and All/Writes/Blocked filter chips that auto-open every
  matching group.
- **Job tab** resolves the real spec (bundle `spec.json`, `jobs/<job>.json`, or the run's own
  job-start record) and shows Success/Guardrails/Tools/Judge-examples fields plus the full
  granted-tools "offered" list.
- **Run Summary** gained `model` (with provider) and `judge` lines, and a died glyph `[?]`
  distinct from a real failed verdict `[✗]`.

### Changed

- **Workflows and History merged into one `Runs` tab**, toggled between a grouped-by-job
  "Workflows" view (default) and a flat "History" view — both built from the one `/api/runs`
  list; `/api/workflows` and the client's `listWorkflows` were deleted.
- Audit-tab paths shorten to the run's own resolved tree root (`pathShort`) when one can be
  found; an older run with no resolvable root keeps its full absolute path.

### Fixed

- **`bareloop replay`'s tool-call count was contaminated by a shared gate-audit sidecar** — a
  sidecar file can carry rows from several runs that happen to reuse the same filename;
  `auditWindow` now scopes every reader (CLI and panel alike) to the run's own
  `job-start`..`job-end` window, so the two can never disagree.
- **Panel tests bound a fixed port, flaking under a taken port** — every test now asks the OS
  for an ephemeral port (`port: 0`) instead of guessing a free one.
- Audit tab's "Raw log" leaked an EARLIER unrelated run's rows when a gate-audit sidecar is
  shared across runs; it now shows only this run's own ts-windowed lines, byte-for-byte.
- A `~2`-style backfill-collision runid (two archived spines sharing a basename in different
  directories) echoed the wrong, unsuffixed runid in the run header and its sibling lookups.
- `toolCalls`/`behaviour` report `null` (unknown), never a fabricated `0`, when a run has no
  gate-audit sidecar at all.
- Backfill scans recursively (bounded depth) instead of the top directory plus its immediate
  subdirectories only, and dedups by resolved spine path rather than a filename-derived runid
  (two same-basename spines in different directories are different runs, not duplicates).
- **Workflows job (parent) row is its latest run**: clicking it opens that run (previously a
  dead click after the Runs-tab merge); the expanded child list shows only OLDER runs, never
  repeating the latest as its own first child; the expand caret appears only when a matching
  older run exists under the active filters/search (not just `runCount > 1`); and the row's
  "selected" state and click target both follow whichever run is actually active
  (`representedRun`) — so a search hit or a History pick on an older run correctly expands
  and highlights that run's job, instead of always marking/opening the job's latest.
- Various Workflows/History/Audit rendering fixes: rows stay two lines and never wrap; the
  meta-line separator carries a leading space; a died run's "why" line uses one plain
  timestamp format; a run that died before its first step reads "0 of 0 done" (never "0 of
  1"); the Audit tab distinguishes "no sidecar ever written" from "sidecar exists but empty";
  History's filter chips no longer needed two clicks to register; the desktop list scrolls in
  its own pane and mobile gets a "back to list" affordance; check-type labelling correctly
  falls back to "deterministic" for runs that predate `verdictType` (2026-08-18); no-verdict
  parts (scout/plan/replan/judge) render no result glyph rather than a guessed one; the Run
  tab's step-map numbering and card order matched (F197/F198); Summary's "offered" line shows
  the FULL granted-tools list, never truncated to the top few.

## [0.28.0] — 2026-09-24

### Added

- **`bareloop run-u`, `bareloop interview`, `bareloop author`, and `bareloop replay` (+
  `--all`)** — four new CLI commands giving the panel's (N6) planned History/Run/Audit
  surfaces, and any other adopter, a library-backed door onto machinery that previously
  existed only as standalone scripts (`scripts/run-u.mjs`, `scripts/run-interview.mjs`,
  `scripts/run-author.mjs`, `scripts/run-replay.mjs`). Each new command dispatches argv
  straight to a library module's own `main(argv, deps)` — one owner per flag grammar — so
  the CLI and the standalone script converge on the exact same code path. `bareloop replay
  --all <dir>` lists every spine under a directory.

### Changed

- **`scripts/run-u.mjs`, `scripts/run-interview.mjs`, `scripts/run-author.mjs`, and
  `scripts/run-replay.mjs` lifted into `src/`** (`src/userrun.js`, `src/interviewrun.js`,
  `src/authorrun.js`, `src/replayio.js`, plus `src/authorreadout.js`, `src/u-patient.js`,
  `src/u-readout.js` moved outright to sit under `tsc`'s `rootDir`). Each script is now a
  thin (~15–20 line) adapter over its library module, the same shape `bin/bareloop.mjs`
  already is over `src/cli.js`. Behaviour-preserving: every `console.log`/`console.error`
  became an injectable `out`/`err`, every `process.exit(n)` became a thrown `ExitSignal(n)`
  caught at the function's own boundary (a library function never calls `process.exit`
  itself), and `process.env`/`process.argv` reads became injectable parameters. Moving this
  code under `rootDir` exposed it to `tsc` for the first time, surfacing and fixing ~26 real
  `strictNullChecks` errors (no `!`, `as any`, or `@ts-ignore`), including one genuine
  type-annotation bug (`humanRuling.text` declared `string?` when the real value flows
  `string|null`).
- **`src/cli.js`'s bare interactive menu** now lists `run-u`, `interview`, `author`, and
  `replay` alongside the existing commands (previously unlisted even though they already
  existed on the command line), and usage/error text in `src/interviewrun.js`/
  `src/authorrun.js` now names the command actually typed (`bareloop interview`/`bareloop
  author`) instead of a hardcoded script path, when invoked that way.

### Fixed

- **`doRun`'s job-end spine read could crash an otherwise-successful run's tail.** A
  hand-rolled `readFileSync(...).split('\n').map(JSON.parse)` outside any try/catch threw
  uncaught on a spine with a malformed/truncated final line (e.g. a process killed
  mid-append). Retargeted onto the existing tolerant `parseJsonl` (now in
  `src/replayio.js`), which skips a bad line instead of throwing.
- **F193/F194 — the prompt-commit-check's prose-only exemption.** A commit touching a
  registered prompt-register file normally needs Failure/Addresses/Corrects labels plus a
  run citation; a narrow, fail-closed exemption now applies when every changed line in
  every touched prompt-register file is provably prose-only (whitespace or a comment),
  decided by scanning real old/new diff text rather than the commit message. F194 closed a
  follow-up hole where a blank line inserted or deleted inside a still-open template
  literal was misclassified prose-only and wrongly exempted.

## [0.27.0] — 2026-09-21

### Changed

- **`bare-agent` bumped `^0.42.0` → `^0.43.0`.** Ships BA-27 (bareloop's own corroborating
  upstream ask, `docs/product/UPSTREAM-ASKS.md`): `OpenAIProvider`/`OllamaProvider.generate` no
  longer throw a raw `SyntaxError` when a model's tool-call `arguments` string is malformed JSON —
  the shared `parseToolCalls` helper returns the round priced (real `usage`) with `toolCalls: []`
  plus its own `malformedToolCall: {name, error}` marker instead, and `Loop.run` surfaces that
  marker unchanged on its return. No other package changed (`package-lock.json` diff is
  `bare-agent` only).

### Removed

- **`withMalformedToolCallShim`, bareloop's local F179 stopgap (`src/authorflow.js`, added
  2026-09-15 commit `96866d5`).** Deleted now that bare-agent 0.43.0 fixes BA-27 upstream —
  `makeLoopGenerate` calls `loop.run()` directly again, no delegate provider. `askStructured`'s
  `r?.malformedToolCall` check (`e9e2839`) is unchanged and now reads bare-agent's own field.
- **`callCasualty`'s SyntaxError admission (`src/text.js`)**, dead code once no provider bareloop
  constructs (`AnthropicProvider`, `OpenAIProvider`, `GeminiProvider` — `src/providers.js`) can
  still throw a JSON `SyntaxError` out of `generate()` after a billed round: verified against
  0.43.0's installed source that Anthropic and Gemini read tool-call arguments as already-parsed
  objects (nothing to `JSON.parse` in their response paths), and every provider's raw-HTTP-body
  parse is already try/catch-wrapped inside `_request`. The idle-timeout (ETIMEDOUT/TimeoutError)
  admission is unchanged.

### Fixed

- **The publish workflow now fails when `package-lock.json`'s version drifts from `package.json`.** npm writes that field on install, so a release that bumps `package.json` without running one leaves it behind — and nothing caught it: `npm ci` fails when the lockfile's *dependency* entries disagree, but never checks the lockfile's copy of the project's own version. `scripts/check-lockfile.mjs` (`npm run check:lockfile`) compares both places npm writes it and runs in the publish workflow. No lockfile is not a failure.

- **F191 — a plain-folder source's confirm turn crashed live (run `mu4hc7sp`), leaving a
  two-record spine (`author-start`, `author-phase confirm`) with no ending at all.**
  `confirmProtections` computes protections via `classGuards` (`src/authoring.js`), which is
  keyed by CODE LANGUAGE and throws on a plain folder's `lang: 'none-detected'` — a plain
  folder has no language, so a confirm turn cannot honestly show real, code-derived protections
  for one. `scripts/run-author.mjs` no longer runs a confirm turn over a plain folder at all:
  the honest "no checks yet" stop now fires immediately after `author-start`, at $0 — no scout,
  no confirm turn, no model call. The now-unreachable confirm-turn branch (~70 lines) is
  deleted. Alongside it, the try/catch crash net (which used to start ~300 lines after
  `author-start`, leaving exactly the gap this crash fell into) now opens immediately after the
  spine exists, and its crash message reads the run's own metered-call list rather than
  unconditionally claiming "died inside the paid span". Customer-facing text in
  `scripts/run-interview.mjs`/`bareloop.context.md` that promised a plain-folder confirm turn
  is corrected to match. Fail-first proven in tests (each of the three code changes shown red
  against the prior commit, green after); a new live end-to-end test proves zero provider calls.
  Three follow-up fixes landed in the same pass: the stop's own text claimed "Nothing was spent
  and nothing was written," while the same branch writes `authored.json` into `--out` — both this
  message and `scripts/run-interview.mjs`'s matching install-gap line now read "Nothing was spent.
  Your source was not changed." (true on both counts: no provider call happens on this path, and
  the source tree itself is never touched); an F71 regression (`process.exit(1)` right after a
  `console.log`, which can discard already-queued stdout under a slow reader) was fixed back to
  `process.exitCode = 1`; and a duplicate `spine <path>` print this exitCode fix's fall-through
  briefly introduced was removed (the shared tail print already covers this exit path). Not yet
  re-run against the original crashing patient (`docs/logs/FINDINGS.md` F191).
- **F190 — fixed properly this pass.** The prior fix (commit 56bbee8) hand-copied
  `scripts/run-u.mjs`'s same-provider `baseUrl` conditional a second time. Both the author and
  judge provider constructions in `scripts/run-author.mjs` now go through `buildRunnerProviders`
  (`src/providers.js`), the one seam `src/cli.js` already used — this file was the one call
  site that had not adopted it. Not yet re-proven live (`docs/logs/FINDINGS.md` F190).
- **F185 — an interview-authored repo job had no code path INTO `scripts/run-u.mjs`: a person
  finishing the authoring interview was left holding a signed, hash-stable `resolved-spec.json`
  with no way to run it, only a developer hand-step (`cp` the spec into `jobs/` + hand-add a
  `JOBS` row).** hamr's ruling (2026-09-16, option A): `scripts/run-u.mjs` now accepts `--spec
  <path to resolved-spec.json>` as an alternative to `--job <key>` (giving both, or neither, is a
  loud $0 refusal). It `validateJob`'s the spec explicitly and early, then reads the workdir and
  seed off the prepared copy's OWN source manifest (`readSourceManifest`, `src/source.js` — the
  same reader `run-author.mjs` already uses) — the one `source-*/` sibling directory beside the
  spec that carries a `source.json`; never typed, guessed, or defaulted, and a missing/ambiguous
  manifest or a gone tree each refuse by name. `scripts/run-author.mjs`'s "SIGNING PREPARED — NOT
  SIGNED" end screen now prints the exact ready-to-paste run command (real spec path, real
  `--approve <hash>`, the provider's real env-key name per F187). Every existing arbiter gate —
  the `--approve` signature, the budget/wall ceilings, coldReset, the close-first precheck —
  applies unchanged; `--spec` only NAMES the job. Not yet proven live (`docs/logs/FINDINGS.md`
  F185).
- **F183 — the confirm turn's model-facing prompt never showed the model the real, code-derived
  guards or write fence, so `notChecked` could (and twice live did, runs `mu2bjmed` and
  `mu2qmept`) falsely claim an already-enforced protection was missing** (e.g. "no ts-ignore
  comments" and "do not edit or delete tests", while `no-suppressions` and the write fence
  already covered both). hamr's ruling A (2026-09-16): feed the real protections in as facts,
  never drop the model's list. `confirmProtections`'s existing code-derived list (the same one
  already shown to the person, `src/authorflow.js`) is now computed once, before the model
  drafts, and threaded into `confirmPrompt`'s model-facing prompt as an "ALREADY COVERED" block;
  `CONFIRM_SYSTEM` now orders the model to check that list before naming anything in
  `notChecked`. The model still authors `notChecked` freely — nothing made deterministic, no
  second hand-typed guard list. Not yet proven live (`docs/logs/FINDINGS.md` F183).
- **Item 6 — `src/authoring.js`'s `TYPES_GENRE_TEMPLATE` (model-facing prompt text,
  interpolated verbatim into the authoring prompt) was missing from `src/
  promptregisters.js`'s `PROMPT_REGISTERS` inventory entirely.** Added; no other prompt content
  found in that file. `docs/product/PRD.md`'s item 33 close-out box ticked.
- **F182 — the interview never waited for the install, so "Run it now?" was unreachable for a
  repo that needs packages.** `scripts/run-interview.mjs` printed the install-gap message right
  after `prepareSource` and fell straight through to the class questions, only re-checking
  `missingDependencies` once, at hand-off — too late for the offer to ever fire. It now pauses
  right there and loops on the same check (`"Press Enter once it has finished to check again, or
  type skip to carry on without it: "`), printing `"packages found — carrying on."` on a
  resolved recheck; `skip` or end of input carries on unresolved, same as before. Also drops the
  misleading "then rerun this command" wording, which pointed at restarting the whole interview
  when only the install is needed. Not yet proven live.
- **F181 — a key with an embedded newline (or other control character, or stray whitespace)
  read as "set" by every presence-only key check and then crashed Node's own header-encode
  (`ERR_INVALID_CHAR`) inside the paid span, rather than refusing at $0.** One exported pure
  helper, `apiKeyProblem(value)` (`src/providers.js`, beside the provider table), reports a
  plain-English reason (or `null`) for a value carrying CR, LF, TAB, another C0/DEL control
  character, or leading/trailing whitespace — it never trims or repairs. Wired at every door
  that already presence-checks a key: `scripts/run-author.mjs` (worker and judge keys),
  `scripts/run-u.mjs` (worker and judge keys), `src/cli.js`'s `bareloop run`
  (`ANTHROPIC_API_KEY`), and `scripts/run-interview.mjs`'s `KEYED` offer gate (a malformed key
  no longer counts as keyed). Every refusal names the env var and the reason class, never the
  value. Not yet proven live.
- **F187 — `scripts/run-u.mjs`'s printed invocation hints (the "approve and run" line and the
  sleep-inhibitor wrapper line, both built through the shared `invoke()` helper) always named
  `ANTHROPIC_API_KEY`, regardless of the job's actual provider.** A job on `openai-api`
  (DeepSeek) printed the wrong variable name to set. `invoke()` now reads `providerEntry.envKey`
  — the same resolved name the real key check at launch already uses. Not yet proven live.
- **F186 — the printed BEHAVIOUR line (and any replay) counted tool calls from EVERY run that
  ever touched the patient tree, not just the run being read, because the authoring scout's gate
  audit is written directly into the patient tree and the tree's `.gitignore` denies `*.jsonl`,
  so a cold reset never removes it.** Fixed at the source, never by filtering `runBehaviour` on
  `run_id` (a single run legitimately spans several). `scripts/run-author.mjs` now archives its
  own gate audit out of the patient tree the moment authoring ends (`archiveGateAudit()`, called
  from `finally` and once more before the one `process.exit()` path that skips it).
  `scripts/run-u.mjs` now moves any stale audit aside right after `coldReset`, before its own
  Gate ever opens (`moveStaleGateAudit`, new export from `scripts/u-patient.mjs`) — never on the
  resume branch, where the tree's audit is that same run's own prior leg. Not yet proven live.
- **F184 — a malformed tool-call round on the WORKER path (`src/planrun.js`'s Loop-path `ask()`)
  ended an attempt with nothing on the spine naming it — indistinguishable from the model
  genuinely producing no useful work.** `ask()` now reads bare-agent 0.43.0's own
  `r.malformedToolCall` marker (present since BA-27) and emits a distinct `worker-malformed-tool-
  call` record (`{phase, iteration, name, error}`, scrubbed and length-capped) — visibility only:
  no retry, no change to strikes/ladder/attempt counting/verdict routing, all arbiter-adjacent and
  out of scope. Not yet proven live.
- **F179 — a malformed tool-call JSON on the FIRST authoring call had no earlier sound
  declaration to fall back to, so 318e066's provider-red stopped the run outright.** hamr's
  2026-09-15 ruling: retry, never repair. `withMalformedToolCallShim` (`src/authorflow.js`,
  wired into `makeLoopGenerate`) is a delegate provider (`Object.create`, never a mutation of
  the shared instance) whose `_request` strips a malformed tool call out of the raw response
  BEFORE `generate()`'s own `JSON.parse` can throw on it, so the round comes back PRICED on
  bare-agent's own real usage instead of crashing. `askStructured` reads the resulting round
  through its EXISTING malformed-emission retry ladder (`MAX_STRUCTURE_RETRIES`, no new cap),
  tagged with a new `malformed-tool-call-arguments` axis — checked BEFORE the accept path and
  regardless of how many calls survived the strip, so a reply carrying a malformed call
  alongside a valid one is never accepted either (follow-up fix, same day, review-caught).
  Scoped to `makeLoopGenerate` only — the authoring declaration calls and the confirm turn; the
  scout and the worker path build their own provider wiring and still only get 318e066's stop
  (an open gap). Not yet proven live.
- **F179/F180 — bare-agent 0.42.0's OpenAIProvider could throw a raw SyntaxError mid-call (a
  malformed tool-call `arguments` string, `JSON.parse` with no try/catch), crashing past
  `askStructured` and discarding an already-sound, already-measured declaration while the
  billed call went unbooked.** `askStructured` (`src/authorflow.js`) now wraps its `generate`
  call in try/catch, tested against a new shared predicate, `callCasualty` (`src/text.js`,
  beside `priceOf`): a `HaltError` still re-raises (a governance exit, never laundered); an
  ETIMEDOUT/TimeoutError-shaped throw or a JSON-mentioning SyntaxError lands as the same typed
  `providerError` the resolved-`{error}` path already produced, booked at `costUsd: null`
  (honest-unknown, never a complete-looking floor); anything else still crashes.
  `authorscout.js`'s `settled` seam, which already hand-caught its own narrower idle-timeout
  class, now delegates to the same predicate. No JSON repair, no new retry. Not yet proven live
  (run `mu2bjmed` is the live crash this fixes; the corroborating upstream ask is BA-27 in
  `docs/product/UPSTREAM-ASKS.md`).
- **F178/F177 — a signed fence could name `.git` or `node_modules` directly (or reach a nested
  `node_modules` through an otherwise-legal fence), letting writes there go invisibly to
  `changedSet`.** `scopeContained` (`src/validate.js`, the one containment law `validateJob`
  and `validatePlan` both go through) now refuses any fence/scope whose normalized prefix has a
  whole path segment equal to `.git` or `node_modules` (hamr's ruling, 2026-09-14, option B) —
  a look-alike like `.github`/`my.git`/`node_modules_util` stays admitted. The runtime belt for
  a NESTED `node_modules` a legal fence can still reach uses `tools.denyArgPatterns`
  (`FORBIDDEN_WRITE_SEGMENT_PATTERN`, `src/planrun.js`), scoped to `write`/`edit` only —
  bareguard's `fs.deny` was tried first for `.git` and reverted: it blocks ALL fs actions,
  reads included, which silently over-blocked (caught by the full gate's own drift test,
  `tests/tools.test.js`); `fs.deny` is never used for either book now. Not yet proven live.
- **F177 — a repo source whose tracked `.gitignore` did not mention `node_modules` let
  installed packages read as the worker's own writes.** `changedSet` (`src/kinds.js`) unions
  the tracked diff with `git ls-files --others --exclude-standard`, so an unignored
  `node_modules` installed into the copy (live-verified: 247 files on a real copy of pulselog)
  read as changes the worker made. `prepareSource` now hides `node_modules` in the copy's own
  PRIVATE `.git/info/exclude` (hamr's ruling, 2026-09-14, option A) — the source repo's tracked
  files, `.gitignore` included, are never touched. Not yet proven live.
- **PRD item 33 close-out — `prepareSource` freezes tracked files only, so a JS/TS repo's
  prepared copy never carried `node_modules`, and every close stage needing a tool (`tsc`, a
  test runner) instrument-stopped with nothing telling the person why.** bareloop never runs an
  install itself (hamr's ruling, 2026-09-14, option A): `missingDependencies` (`src/source.js`,
  exported) is a pure, $0, JS/TS-only detector that names the exact install command.
  `scripts/run-interview.mjs` prints it right after `prepareSource` succeeds and again at the
  hand-off, where a still-open gap suppresses the "Run it now?" offer entirely.
  `scripts/run-author.mjs` refuses `source-deps-missing` at $0, before the scout and before the
  provider/key are even read. Not yet proven live end to end (the detector and the refusal
  paths are each proven directly; a real `npm ci` against a real prepared copy of a real repo
  confirmed the hidden git's seed stays clean when the source's `.gitignore` ignores
  `node_modules` — see the build report for the gap this does NOT cover, a repo whose
  `.gitignore` does not ignore `node_modules`).
- **PRD item 33 close-out (L17) — the authoring interview never admitted an endpoint, so a
  DeepSeek draft (`--provider openai-api`) authored against api.openai.com instead.**
  `scripts/run-interview.mjs` now takes an optional `--base-url <url>` flag (no default; absent
  leaves the draft's `baseUrl` field out entirely, never `null`/`''`) and validates it through
  the existing `validateJob` `baseUrl` rule at $0 before writing anything. The interview's
  header, the hand-off command, and `scripts/run-author.mjs`'s own start banner/`author-start`
  event now name the endpoint when one is set; the key hint still points at the provider's own
  env var (`OPENAI_API_KEY` for a DeepSeek endpoint) since there is no separate
  endpoint-specific key. Not yet proven live.
- **F176 — the revise ladder kept a later revision even when it measured worse than an earlier
  one.** `authorClose` (`src/authorflow.js`) now tracks every MEASURED (validated + seed-read)
  iteration and falls back to the NEWEST SOUND one — a real red/green verdict, never an
  instrument-stop — when the last measured iteration is unsound and an earlier one is not.
  `stop` is never changed; the swap is reported via a new `fellBack` return field, an
  `onPhase('author-fallback', …)` event, and the terminal signing readout. Not yet proven live.
- **F175 — the confirm turn's own honestly-raised `questions` never reached
  `accepted.openQuestions`.** `runConfirmTurn` now carries the model's own `questions` from the
  plan being accepted into `accepted.openQuestions` on every accepting path (confirm, type-goal,
  the round-2 "fix" terminal), and fixes a related ledger bug where round 1's "fix" text (the
  answer to round 2's redraft) was carried forward even after round 2 was accepted outright. Not
  yet proven live.
- **F175's open half — "Confirm" and "Type the goal yourself" could still accept a plan whose own
  raised question was never answered, silently confirming a genuinely-missing answer away** (run
  `mu0voeo4`; only the silent-drop half above was covered by the first F175 fix). hamr's
  2026-09-16 ruling (option a): `runConfirmTurn`'s `confirm`/`type-goal` paths now force each
  raised question through a new `kind: 'answer'` step before returning — no extra model call, a
  blank answer re-asks the same question, `null` abandons like every other `ask`. Answers land in
  a new `accepted.answeredQuestions` (Q:/A: pairs), kept separate from `openQuestions` (which
  keeps its "could not resolve" meaning and is honestly empty on these two paths now).
  `confirmedBlock` renders the answers as binding, and the SIGNING PREPARED readout
  (`scripts/author-readout.mjs`'s new `answeredQuestionLines`) prints them when non-empty. The
  `fix` path is unchanged. Not yet proven live.

## [0.26.0] — 2026-09-14

### Added

- **Source and Destination replace `--patient` (PRD item 33 M3, ruling 2):**
  `scripts/run-interview.mjs` now asks Source and Destination as its own first two interactive
  questions, before the picked verdict class's frozen set — never a `--patient` flag. Each is
  proven mechanically, $0, the moment it is answered: Source is checked against the machine and
  (for a local directory) language-detected immediately; Destination's SHAPE depends on what
  Source turned out to be (the same `looksLikeRepoSource` rule `prepareSource` itself uses to
  route this, now exported from `src/source.js` rather than duplicated) — for a repo Source, the
  answer IS the write fence and fills `draft.writeScope` directly (the separate "FENCE" question
  is gone); for every other kind, it is re-asked in a loop until it names an absolute, writable
  directory (`proveDestination`). The moment both are answered, the interview calls
  `prepareSource` itself to freeze Source into a hidden scratch copy under a fresh `into` nested
  inside `--out`, and everything downstream — the class's own questions, the job spec's
  `description`, and the `--source` handed to `scripts/run-author.mjs` — reads that PREPARED
  COPY, never the original again. A non-repo Source gets Source and Destination proven and
  frozen and then an honest named stop: bareloop's check catalogue is code-genre only today
  (ruling 7 → M4); the prepared copy stays on disk regardless. `scripts/run-author.mjs` gains
  `--source <tree>`, replacing `--patient <repoPath>`: it must be a tree a source door already
  prepared (`readSourceManifest(dirname(source))` finds a manifest of kind `'repo'` beside it) —
  an unprepared path dies loud naming the exact `scripts/prep-source.mjs` command to run first,
  and a prepared non-repo source gets the same honest M4 stop, now recorded to the spine as
  counted demand. `scripts/prep-source.mjs`'s printed next-step command follows suit.

- **A Source inside a repo (e.g. a monorepo package) is now a repo job (hamr's ruling A, PRD
  item 34 loose end):** `looksLikeRepoSource`/`prepareSource` (`src/source.js`) used to treat a
  folder as a repo source only when `.git` sat directly inside it, so a Source like
  `myrepo/packages/api` fell to the plain-folder path (no checks yet, M4) and could hit an
  untracked `node_modules` symlink as a refusal. A new `nearestGitAncestor(startDir)` walks up
  from a directory to the nearest ancestor carrying a `.git` entry (a real repo directory, or a
  linked-worktree/submodule file) — the one walk now shared by `looksLikeRepoSource`,
  `prepareSource`'s own routing, and `src/detectlang.js`'s boundary walk, replacing three
  separate copies. `prepareSource`'s directory branch freezes the WHOLE found repo's tracked
  files when Source is a subfolder, exactly as it already did for a repo-root Source; the
  manifest gains a `sourceSubdir` field (Source's path relative to the repo root, `''` at the
  root) for a later piece to wire into scope — nothing reads it yet. Edge case, reported not
  solved: a Source pointed at a deep folder under a large repo (e.g. one's whole home directory)
  now freezes that WHOLE repo's tracked files, with no size or depth limit to catch it.

- **Language auto-detection (PRD item 33 M3, ruling 3):** `src/detectlang.js`'s `detectLanguage`
  reads a code job's language off its own repository — `package.json` → js (TypeScript
  included), `pyproject.toml`/`setup.py` → python — walking up from the Source folder to the
  nearest ancestor manifest, never past the repository root (the nearest `.git`). A known
  manifest this catalogue has no genre data for yet (`go.mod`, `Cargo.toml`, `pom.xml`,
  `build.gradle(.kts)`, `*.csproj`/`*.sln`, `composer.json`) is a named `language-unsupported`
  stop — never a silent fallback to js — carrying a `Refusal` shaped exactly like
  `src/authorjob.js`'s own (`REFUSAL_LIB`/`REFUSAL_CATEGORY`, `request-red`). Two manifests at
  the same nearest level is a named `ambiguous` result listing both; no manifest anywhere is
  `no-code-job`, which is NOT an error (a plain-folder job still gets the form; M4 gives it
  checks). The whole known-language table is one data list, keyed against `GENRE_LANGUAGES`
  (`src/authoring.js`) — a later language landing there (M3b) needs no new code path here.

- **The question sets become the unified intake form (PRD item 33 M3 piece 3, signed ruling
  "The intake form (RULED)").** `src/authorflow.js` reshapes the green/soft-green/hitl question
  sets to the ruled 6-field form: Source and Destination (already asked as mechanical fields
  since M3 piece 2) plus a free-text trio, numbered contiguously 1-3, whose text is now the
  signed table's own "Holds" column, VERBATIM: Goal ("what you want to achieve"), What success
  looks like ("checks a machine can count"), and Guardrails ("what must not happen or change" —
  the old "must not change" and "worse than before" questions JOINED into one field; "worse than
  before" is gone from the form entirely, moving to the confirm turn, piece 4, repo-only — now
  built, see below). Soft-green adds a fourth field, Judge Examples ("one pass, one fail, and why" — the
  old Q6 is retired as its own question, since the "why" half of a real pass/fail pair is what
  `cardauthor.js`'s rubric compile already read it for). Each field's LABEL (Goal / What success
  looks like / Guardrails / Judge examples) is shown for the first time too — a new `labelsFor`
  reader alongside `questionsFor`/`requiredAnswersFor`, and the composer's own interview block
  now shows the label with each answer. hitl (never shown, kept in code) renumbers the same way,
  with no signed-table label for its own fourth question. Source and Destination's own wording
  now also lives in `src/authorflow.js` (`SOURCE_FIELD`, `DESTINATION_FIELD_REPO`,
  `DESTINATION_FIELD_PLAIN`, `destinationFieldFor`), so `scripts/run-interview.mjs` prints
  library text for all six fields, none of its own. What the old Q2 used to tell the composer
  (which files change, which are read-only) now reaches `authorPrompt` through a new optional
  `writeScope` parameter (`writeScopeBlock`), fed from Destination's own proven write-scope
  fence end to end (`authorClose` → `authorCloseForJob` → `scripts/run-author.mjs`'s
  `draft.writeScope`) rather than silently vanishing.

- **The confirm turn (PRD item 33 M3 piece 4).** After the survey, `scripts/run-author.mjs`
  now runs a paid, interactive confirm turn (`runConfirmTurn`, `src/authorjob.js` →
  `src/authorflow.js`) before authoring: a $0 half (repo-only "worse than before", an
  ambiguous-language pick, both asked BEFORE the scout) followed by up to 2 paid rounds where
  the model drafts a plan — every check it will compose, the always-on guards as PROTECTIONS
  (never named in the goal), and one signed goal sentence — and the person confirms it, fixes
  it, types the goal themselves, or starts over. No hand-authored matcher ever compares the
  goal against the checks (ruling 6) — the model states its own plan and the person is the one
  judgement that accepts it. `scripts/run-interview.mjs` asks no separate goal question any
  more (ruling 5's addendum, D2 = option B) and no longer dies on an ambiguous-language Source
  (it defers the pick to the confirm turn, D7); `run-author.mjs`'s own ambiguous-language die()
  is likewise gone. The confirm turn's own cost book absorbs the scout's prior spend (and its
  own `costUsd: null` calls) before its first `capStop()` check, so a scout that already spent
  most of the ceiling is visible to it immediately — only the confirm turn's OWN new calls
  travel onward to `authorClose` as `priorCalls`/`priorRaws`, never the scout's a second time.
  `run-author.mjs` is now interactive: a readline `ask` seam (same idiom as
  `run-interview.mjs`'s own), closed in a `finally` around the whole paid span. The confirm
  turn's open questions (a round-2 "fix" passed to the composer verbatim) print at the SIGNING
  PREPARED readout (`openQuestionLines`, `scripts/author-readout.mjs`) — the signed spec format
  itself is unchanged. `authorClose` gains a `confirmed` plan fed into `authorPrompt`'s new
  `confirmedBlock` ("compose these checks and no other"). Every existing caller of
  `authorCloseForJob`/`authorClose`/`authorPrompt` that passes no `ask` runs byte-identical to
  before this piece existed. **`TYPES_GENRE_TEMPLATE` now composes its WORK stages only for a
  confirmed check (D6 = A, "replace it", item 33 step S7):** the frozen TYPES genre template's
  old unconditional work-stage skeleton (`typecheck`, `typecheck-outside`, `tests-kept`,
  `suite-green`) and unconditional STRICT-checker mandate conflicted with ruling 6 ("a genre
  never adds a check the goal did not ask for") for exactly the case run mtv8jihy surfaced (an
  unasked `tsc --strict` stage). The STRICT form of the checker, and the WORK stages themselves,
  are now composed only when a confirmed check — or, absent a confirm turn, the goal and
  interview answers — asks for them; the GUARDS (`changed-from-seed`, `no-suppressions`) stay
  always on, unaffected, since they are enforced structurally (`classGuards` +
  `validateDeclaration`'s guards-absent red), never by this prompt text. The template is prompt
  text handed to the authoring model only — never hashed into a signed spec, `closeDecl`, bundle
  manifest, or bench row signature — so this edit changes nothing about an already-signed close.
  `tests/authoring.test.js`'s byte-identity test is re-pinned to the new frozen block.
  `scripts/run-interview.mjs` asks no separate GOAL question any more (ruling 5's
  addendum, D2 = option B) and no longer dies on an ambiguous-language Source (D7 defers the
  pick to the confirm turn); its own $0 validator pass filters both `goal`
  (`CONFIRM_AUTHORED_FIELDS`) and, for a plain-folder job, `writeScope`
  (`PLAIN_FOLDER_DEFERRED_FIELDS`, both `src/authorjob.js`) reds the same way it already filters
  `AUTHORED_SPEC_FIELDS`'s. **A plain-folder Source no longer stops the interview at all (PRD
  item 33 M3 piece 4, step S6, D5 = A ruling):** the form continues — class questions, job name,
  budget, wall, and the offer — and the draft is written with no `writeScope` (Destination there
  is an output directory, never a fence). The honest "no checks yet" stop (ruling 7 → M4) moves
  to `run-author.mjs`, which now runs a plain-folder job's confirm turn too — over a $0, no-git
  listing of the frozen tree rather than a scout (D5: the scout's register is code-only) — before
  giving that same stop. If the confirm turn itself does not reach a signed plan, that stop
  stands instead; the non-code-source stop only fires once a person actually confirmed one.

### Removed

- **BREAKING: soft-green's rubric-card/calibration answer keys change shape (PRD item 33 M3
  piece 3).** The old two-question pair (`answers[6]`, `answers[7]`) is now ONE answer at key
  `4` (`SOFTGREEN_JUDGE_EXAMPLES_KEY`) — `src/cardauthor.js`'s `cardCasesPrompt` reads that one
  key instead. Any hand-authored `answers.json` from before this change needs its keys
  reshaped: green's old five (1-5) become three (1-3, Guardrails absorbing the old 3 and 5);
  soft-green's old seven (1-7) become four (1-4).
- **BREAKING: `--patient` is gone from `scripts/run-interview.mjs` and `scripts/run-author.mjs`
  (PRD item 33 M3, ruling 2).** `run-interview.mjs` asks Source (and Destination) as its own
  first questions instead; `run-author.mjs` takes `--source <tree>`, which must be a prepared
  copy (see "Added", above). Passing `--patient` to either script now is a loud, explicit
  refusal naming its replacement, rather than a silently-ignored or misrouted flag.
- **BREAKING: `--lang` is gone from `scripts/run-interview.mjs` and `scripts/run-author.mjs`.**
  Language is now auto-detected from Source's own repository (see "Added", above) — it is
  a fact of the repo, never a flag a person sets. Passing `--lang` now is a loud, explicit
  refusal naming the flag and why, rather than a silently-ignored no-op.

### Fixed

- **The confirm turn's "protections" now come from code, never the model (item 34 loose-end
  fix, finding #1 from live run mu0voeo4):** the confirm turn used to display whatever prose the
  model invented for `protections`, and one live run invented a "behavior-preservation guard"
  this build has no way to check (no kind in the catalogue can verify runtime behaviour). The
  model is no longer asked for `protections` at all — the schema dropped the field — and what a
  person sees and what gets recorded as `accepted.protections` is now rendered from the SAME
  guards `classGuards` will actually compose (`src/authoring.js`'s `MECHANICAL_GUARDS`), through
  a frozen plain-English line per guard (`GUARD_DESCRIPTIONS`, `src/authorflow.js`), plus the
  write fence when one is set. The model instead returns `notChecked` — anything the person asked
  for that no listed check can verify — shown under its own heading in the menu and in the
  composer's confirmed-plan block, never silently dropped.
- **`run-interview.mjs`'s paid-step hand-off no longer describes a scout a plain folder
  never gets (item 34 loose-end fix):** since 21561cf (D5=A), a non-repo Source gets no
  scout — the confirm turn reads the file list and `run-author.mjs` stops at the M4 wall
  ("no checks for this kind of job yet") before signing is ever reached. The hand-off text
  printed the repo-only wording ("a real scout over that repository", "It stops at
  prepareSigning") for every source regardless. A plain-folder session now prints its own
  line naming the confirm turn and the M4 stop; a repo session's wording is unchanged.
- **`run-author.mjs`'s `language-unsupported` stop is now counted admission demand (item 34
  loose-end fix on M3):** the check used to print the refusal and `process.exit(1)` before the
  run's spine even existed, so nothing recorded it. The spine is now bootstrapped first (before
  any provider is resolved, before the API key is read, before any spend) and the stop is
  emitted through the same `refusalEvents()` channel every other refusal in the script uses,
  so it folds into `src/ledger.js`'s `classifyIncidents` admission count instead of vanishing.
  `run-interview.mjs`'s own printed line for the same stop no longer claims "the refusal IS the
  record" — that script keeps no spine of its own, so it now says plainly that nothing here
  recorded it, and points at `run-author.mjs` for the one that does.
- **Scan-then-freeze TOCTOU closed in the source front door (PRD item 34 L1):**
  `prepareSource`'s folder/repo path used to hash+secret-scan each file's bytes once, then
  re-read the same file a SECOND time off disk (`copyFile`) to freeze it into the hidden
  tree — a window where a file changed on disk between the two reads would have its secret
  scan run against different bytes than the ones actually frozen. The freeze step now
  re-hashes its own (second) read and refuses (`source-changed-after-scan`) on any mismatch
  against the scan-time hash, rather than caching every file's buffer (which would hold a
  whole repo in memory at once — the streaming scan design exists to avoid exactly that).
  `copyFile`'s mode-bit preservation is kept explicitly (`stat` + `chmod` on the frozen
  file), verified not to regress.
- **A gitignored/untracked subfolder inside a repo no longer freezes into an empty
  claim (hamr's ruling A, PRD item 34 loose end, 2026-09-13):** the ruling-2 addendum's
  "a Source subfolder is a repo job" rework froze the WHOLE repo's tracked files, but
  `listRepoFiles` only ever returns tracked paths — when Source itself is a subfolder git
  tracks nothing under (`.gitignore`'d, or simply never committed), the freeze used to
  succeed anyway with a `kind: 'repo'` tree holding none of Source's own files, silently
  vanishing the person's input. `prepareSource` now refuses `source-untracked-in-repo`
  before `into` is created — a repo-root Source, and a subfolder with at least one tracked
  file underneath it, are unaffected.
- **The documented-exports guard now reads the doc instead of a hand-typed array (F167,
  PRD item 34 L4):** `tests/index.test.js`'s "documented public surface" test used to check
  a list of names copied out of `bareloop.context.md` by hand — the same class of bug that
  let `datedDestination`/`pickDelivery` ship `undefined` in v0.25.0 while the guard stayed
  green. `documentedExportNames` now parses the doc live (import-block examples, Public API
  section headings, `Menus exported:` lists, and tight "X is/are exported" proximity) and
  found two more real gaps the hand list missed: `cliMain` and (already fixed) the two
  source-front-door helpers. Covers the doc's explicit export-marker idioms, not every
  function mentioned in flowing prose — a broader sweep was tried and produced 21 false
  positives out of 97 candidates on this doc, noise a regex cannot safely resolve.
- **The export list now equals the documented contract exactly, guarded both ways (PRD
  item 34 L20):** the 91 undocumented names that were genuinely discussed in
  `bareloop.context.md` prose (the "Close authoring", "Bundles", "THE REVIEW DOOR", "The
  reuse ENVELOPE" and ledger sections — none of which used per-function `###` headings, so
  the extractor's marker idioms could not credit any name in them) now carry an explicit
  `import { ... } from 'bareloop'` marker next to their existing prose, including
  `JUDGED_MARKER` (previously undocumented anywhere despite being required by every close
  script this repo ships and by `exportBundle`'s `close-import-unexported` legality check).
  `tests/index.test.js`'s guard is now a full two-way check — every export must be
  documented and every documented name must be exported — replacing the one-directional
  guard and the item-34-L4-scoped "37 restored" test, both now fully subsumed. Two
  exclusions carry forward unchanged: `main` (the doc's pre-rename local name for the real
  export `cliMain`) and `resumableOutcomes` (its own "exported" sentence describes "bundle",
  not this name — the real export is `CHECKPOINT_OUTCOMES`).
- **The doc-reading extractor's own coverage gap closed (PRD item 34 L4 follow-up):** the
  switch to reading `bareloop.context.md` live covered fewer names than the hand-typed array
  it replaced — 37 exported names (`mintBridge`, `appendGreen`, `BRIDGE_SCHEMA`, the rest of
  the reuse registry, plus `runStages`/`globToPrefix`/`scanSecrets`/three ledger helpers) sat
  in flowing prose with no marker idiom the extractor reads, so the guard silently stopped
  covering them. `bareloop.context.md` now carries an explicit marker (an `import { ... }
  from 'bareloop'` example, or a tight "X is/are exported" sentence) for each of the 37, and
  `tests/index.test.js` pins that they stay derived. A live count found 169 of
  `src/index.js`'s 255 exports still undocumented by any marker idiom — reported, not fixed
  here; a full reverse guard (every real export documented) was considered and rejected as
  out of this fix's scope.
- **`SCOUT_LABEL` gains a third state in `scripts/run-u.mjs` (PRD item 34 L2):** an explicit
  `--scout on` used to print the identical "scout ON (default)" text as no flag at all,
  indistinguishable in printed logs/re-invocation lines — which matters for the
  SCOUT-CONTRAST bench row's provenance. It now prints `scout ON (--scout on — operator
  explicit)`, distinct from the true default and from `--scout off`'s unchanged label.
- **Job authoring is LLM-agnostic (PRD item 34 L17):** `scripts/run-author.mjs` no longer
  forces `PROVIDER_NAME = 'anthropic-api'` for its scout and drafter — the identity is now
  resolved from the operator's own draft (`resolveProvider(draft.provider)`), the same
  no-flag/no-default rule `scripts/run-u.mjs` applies to the worker; a missing or
  unrecognized draft provider dies loud, at $0, before any paid call, naming the known
  table. `scripts/run-interview.mjs` gains a REQUIRED `--provider` flag with no default (a
  default would silently re-lock every interview onto one vendor) and writes it into the
  draft; the paid-step offer's key line and unset-key notice now name whichever provider's
  own env var applies, never a hardcoded `ANTHROPIC_API_KEY`. Non-Anthropic drafting is
  legal as of this change but not yet proven live — that is M3's DeepSeek proof run, not
  this one.

### Docs

- **`npx @scope/pkg`-shaped close commands documented as a KNOWN, KEPT limit (PRD item 34
  L3):** `closeScriptCandidateToken`'s path-shaped test (`src/validate.js`) reads a scoped
  package name as a script path because it contains `/`, so such a close can never be
  signed — `bareloop.context.md` now says so next to the scope note it belongs beside. Not
  fixed: it fails safe and no shipped job uses the shape.

### Changed

- **DeepSeek secondary model swap (F171, PRD item 34 L16):** `deepseek-chat` is no longer
  served by DeepSeek's API (a live `/models` call returned only `deepseek-flash` and
  `deepseek-v4-pro`). The `openai-api` tier table (`src/providers.js`) and its per-model
  `legacyMaxTokens` request-key gating now name `deepseek-flash`. F149's gating measurement
  was taken on `deepseek-chat` and is carried forward UNVERIFIED on `deepseek-flash`;
  pricing stays the estimated default (F113 unchanged).
- **`hitl` removed from every customer-facing surface (PRD item 34 L19):** `bareloop.context.md`,
  and the usage/help text of `scripts/run-author.mjs` and `scripts/run-interview.mjs`, no
  longer name `hitl` anywhere. The class, its terminals (`hitl-pause`, `hitl-decision-red`,
  the legacy human-close terminal) and its `human-confirms` stage kind are untouched in code —
  kept admitted for reuse, never revived, never shown to a customer again. The counted-demand
  refusal a person sees when they pick an off-menu verdict class is unchanged (it names the
  class and fwdloop by design). `tests/hitl-hidden.test.js` pins the doc and both scripts
  case-insensitively hitl-free.

### Removed

- **BREAKING: 78 undocumented names dropped from the `src/index.js` root export list (PRD
  item 34 L20, owner's option A):** a live audit found 169 of 255 root exports had zero real
  citation in `bareloop.context.md`; 91 of those were genuinely discussed in the doc's
  prose and gained an explicit marker (see Fixed, above) instead of being dropped, but the
  remaining 78 had no adopter-facing mention anywhere and no in-repo consumer reaching them
  through the package root — a name imported directly from `import { x } from 'bareloop'`
  and nothing else. Every dropped name's own module is untouched; only the root re-export
  is gone, and each still exists inside its own module for the library's own internal use —
  but `package.json`'s `exports` map only `"."` to `src/index.js`, so a package user can no
  longer reach any of them, including via a submodule path such as `src/text.js`. Dropped:
  `artifactHash`, `authorPrompt`,
  `BASELINES`, `CALIBRATION_LABEL`, `cardCasesPrompt`, `CASE_VERDICTS`, `CATALOGUE_KINDS`,
  `CATALOGUE_LIVE_KINDS`, `changedSet`, `classifySurvey`, `classMenu`, `CLASS_STATEMENTS`,
  `CLOSE_DECL_FIELDS`, `closeGrade`, `compareExpectation`, `COMPILE_SYSTEM`,
  `createReadShim`, `declarationSchema`, `DECLARED_CLOSE_CLASSES`, `DECLARED_GAP_KEEP`,
  `DECLARED_GAP_PREFIX`, `DECLARED_GENRES`, `defaultJudgeLoop`, `DIRECTIONS`, `doorAgeGate`,
  `doorRecordOf`, `EXIT_GREEN`, `EXIT_RED`, `EXIT_STOP`, `factsResist`, `GENRE`,
  `GENRE_LANGUAGES`, `genreOwnedEnvNames`, `GREEN_QUESTIONS`, `guardNames`,
  `HITL_DECISION_RED`, `HITL_PAUSE`, `HUMAN_CHECKPOINTS`, `INJECTION_CARD`,
  `isDeclaredClose`, `JUDGED_FLOOR_KIND`, `JUDGE_MAX_TOKENS`, `LIVE_CLASSES`,
  `LOCATE_AXES`, `LOCATE_LABEL`, `locatePrompt`, `makeLoopGenerate`, `makeSeedTrees`,
  `MAX_PROPOSAL_RETRIES`, `MAX_STAGES`, `normalizeDeclaration`, `prepareWorkBranch`,
  `PROPOSAL_LABEL`, `proposalSchema`, `proposalTool`, `PROPOSAL_TOOL_NAME`,
  `QUARANTINED_CODE`, `QUESTION_SETS`, `RAW_TRIM_MARKER`, `READ_SHIM_ARMS`,
  `readShimStrategy`, `REFUSAL_CATEGORY`, `REFUSAL_LIB`, `REVIEW_DOOR`, `seedFileList`,
  `seedListing`, `shapeForkName`, `SOFTGREEN_QUESTIONS`, `SURVEY_CAUSES`, `TYPES_GENRE`,
  `TYPES_GENRE_TEMPLATE`, `validateCard`, `validateFacts`, `validateJudgedArtifacts`,
  `VERDICT_CLASSES`, `WORK_BRANCH_PREFIX`, `WORK_BRANCH_RE`, `wrapReadTool`. No in-repo
  importer reached any of these through the package root (verified against every
  `from '../src/index.js'` / `from './index.js'` / `from 'bareloop'` site in the tree), so
  nothing else in this repo needed a path change.

## [0.25.1] — 2026-09-13

### Fixed

- **Package-root export gap (PRD item 33/M2 follow-up):** `bareloop.context.md` documents
  `datedDestination(destination, now, n)` and `pickDelivery(destination, now?)` as exported
  from the package root, but `src/index.js`'s `./source.js` re-export only carried
  `prepareSource`, `proveDestination`, `copyOut`, `readSourceManifest`,
  `frontDoorFromManifest` — both helpers existed in `src/source.js` but were `undefined`
  when imported as `import { datedDestination, pickDelivery } from 'bareloop'`. Caught by a
  clean-consumer import check of the published v0.25.0 package. Both names are now
  re-exported from `src/index.js`; `tests/index.test.js` pins them against `src/source.js`
  identity.

## [0.25.0] — 2026-09-12

### Added

- **The source front door** (PRD item 33/M2) — a plain folder, a plain file, or one
  `http(s)` URL now runs without a `--patient` git checkout: `prepareSource`
  (`src/source.js`) freezes it into a hidden, scratch git tree bareloop owns (the person
  never sees the repo), `proveDestination` proves a drop-off file is landable at $0 before
  any token spends, and `copyOut` delivers the run's own output there once, on a minted
  green, never overwriting. New CLI `scripts/prep-source.mjs`. `scripts/run-u.mjs` wires
  both: a manifest-declared destination refuses before any token, and copies out on a
  green (a refused copy-out never changes the verdict). The destination is a PER-RUN value
  recorded in the manifest (`<into>/source.json`), never a signed job-spec field — a job
  spec is a repeatable shape, signed once; nothing was added to `job.js`/`jobSpecHash`.
  Exported: `prepareSource`, `proveDestination`, `copyOut`, `readSourceManifest`,
  `frontDoorFromManifest`. `git()` (`src/kinds.js`) is now exported for reuse by this
  module rather than re-spawned a second way.

### Fixed

- **Source front door (PRD item 33/M2 review):** `output` is now validated the ONE way
  everywhere it is read or written (new `output-invalid` refusal) — a bare
  `resolve(tree, output)` previously let a shape like `output/../../x` escape the frozen
  tree; a hand-edited manifest carrying such a value is now treated as no front door at
  all by `frontDoorFromManifest`, never handed to `copyOut` unvalidated. `prepareSource`
  now proves the destination (`proveDestination`) BEFORE creating `into`, so a refused
  destination leaves nothing on disk. `copyOut` takes an optional `into` (the run's
  scratch root); `scripts/run-u.mjs`'s two call sites now pass `dirname(wd)` instead of
  `wd`, so a destination inside the scratch area but outside the frozen tree is caught as
  `destination-contained` instead of slipping through.
- **Source front door hard-line defect (PRD item 33/M2, live-proven):** every frozen
  file's content — a folder, a single file, or a fetched URL body — is now scanned for a
  known secret shape (the same `scanSecrets` inventory, `src/validate.js`) BEFORE
  anything is written under `into`; a hit refuses `source-carries-secret`, naming the
  file(s) and pattern name(s) only, never the matched text, and leaves nothing on disk.
  Previously the door scanned only the URL string, so a plain folder or file carrying a
  real API key (e.g. an `.env`) was frozen into the tree and committed to the hidden git
  seed untouched.
- **Source front door, M2b review fixes 2–8 (PRD item 33):** `.env`/`.env.*` refused by
  NAME whatever it contains (`source-env-file`), belt-and-braces beside the content scan;
  a per-file `MAX_BUFFER` ceiling for folder and single-file sources (`source-file-
  oversize`; repo sources exempt); the delivered file now carries the date
  (`profile-2026-09-12.md`, `-2`/`-3` the same day, cap 99) — new exports
  `datedDestination`/`pickDelivery`, used by both `proveDestination` and `copyOut` so the
  two can never disagree; `copyOut` returns `{bytes, sha256, path}` and `run-u.mjs`
  spine-records the real landed path (`destination-written {path, declared, bytes,
  sha256}`); a URL's redirects are followed but never invisible — the final URL rides in
  the manifest (`finalUrl`) and is printed by `prep-source`, and is secret-scanned like
  the typed one; a nested `.git` anywhere below the root refuses `source-nested-repo`,
  `git add` runs `-f` so a source `.gitignore` cannot drop a file from the seed, and the
  seed is read back with `git ls-tree` and diffed against the manifest's file list
  (`source-seed-incomplete` on a shortfall); a git repo root is now an allowed source
  (`kind: 'repo'`) — copied with its history, working files at the tree root, seed on top
  of existing history; a `.git` FILE (linked worktree/submodule) refuses
  `source-is-linked-worktree`; `prep-source` prints a folder-blast-radius note (mirrored
  in `bareloop.context.md`).
- **Repo-source hard-line defect (live-proven during the M2b 7 review):** a copied
  `.git/hooks` carried the SOURCE repo's own `pre-commit`/`commit-msg`/`post-commit`
  scripts, and `git commit` ran them — arbitrary code from the source repo, executed
  inside bareloop's own process, before a single token spent. Fixed: the copied hooks
  directory is stripped after the `.git` copy, and every git call the door makes pins
  `core.hooksPath` to a path that is never created, so a `core.hooksPath` set in the
  copied `.git/config` cannot reopen the hole either.

- **Source front door D1/D2/D3 rework (PRD item 33, hamr's rulings, 2026-09-12):**
  - **D1 — repo sources copy only what git tracks** (hamr, verbatim: "copy only what git
    tracks"; closes F164/F165): repo sources are enumerated with `git ls-files --stage` in
    the source, never a filesystem walk; each tracked path's working-tree content is
    frozen, and nothing untracked or gitignored is ever a candidate (npm
    `node_modules/.bin/*` symlinks, this repo's own `.claude/`, a gitignored `.env`,
    none of it reaches the tree or the seed). `git add -A` drops `-f` for repo sources
    (kept for plain folder/file/URL sources). A gitlink (a real submodule) refuses
    `source-nested-repo`; a tracked symlink refuses `source-symlink` only when it
    resolves outside the source root — one staying inside is copied verbatim as a link.
  - **D2 — secrets scanned inside binary content too** (closes the F166 residual): every
    frozen file's content is scanned for secrets, binary files included, decoded `latin1`
    (byte-preserving) instead of `utf8` — the same `SECRET_PATTERNS` inventory, no second
    pattern list.
  - **D3 — destination is a DIRECTORY, never a filename** (hamr's ruling, 2026-09-12): it
    may already exist, need not be empty, and may sit inside the source itself
    (`destination-in-source` is gone). A job may produce more than one file; `copyOut`
    delivers every non-empty file under `output/` (excluding `output/.gitkeep`), each
    under its own dated name, and returns `{files: [{path, bytes, sha256}]}` instead of a
    single object. The single-file `output` manifest field and `output-invalid` validator
    are removed — the escape vector they guarded is now closed structurally, since
    `copyOut` reads `tree/output/` itself rather than a manifest-declared path. A repo
    source's `destination` is recorded as the declared write fence and never proven or
    copied into (`frontDoorFromManifest` returns `null` for a repo manifest) — wiring it
    into the signed `writeScope` field is left to a later milestone. New refusal codes:
    `destination-not-directory`, `destination-not-writable`, `destination-invalid`
    (repo-destination type guard); retired: `output-invalid`,
    `destination-output-required`, `destination-in-source`. `scripts/prep-source.mjs`
    drops `--output`; `scripts/run-u.mjs`'s copy-out call site emits one
    `destination-written` per delivered file.
  - **D4 — measured a real 15 MB repo** (`~/PycharmProjects/adaptlearn`, the repo that
    broke F164): 1296 files, 3.16 MB copied, 0.89s elapsed, ~84 MB maxRSS, no gitignored
    or untracked content reached the tree or the seed. No size cap added.

## [0.24.0] — 2026-09-10

### Added

- **`gemini-api` on the provider menu, ADMITTED-PENDING-PROBE** (PRD item 31.3;
  hamr, 2026-09-09: *"anthropic, openai, gemini drop ollama for now"*). Reads
  `GEMINI_API_KEY` and maps two genuinely different tiers — `sonnet` →
  `gemini-2.5-pro`, `haiku` → `gemini-2.5-flash`. It has **zero runs**: the
  probe rule (no endpoint in the menu without its own clean paid probe) is not
  waived for it. `PROBE_STATUS` in `src/providers.js` records that debt per
  provider and `probeWarningLines` renders the loud `⚠ UNPROVEN PROVIDER`
  marker `scripts/run-u.mjs` prints at launch, right where money is about to be
  spent. The table is read to WARN, never to REFUSE — refusing a provider hamr
  admitted would be a second, invisible ruling.
- **Per-provider `endpointKey`** — each table entry declares the CONSTRUCTOR
  option name it reads an endpoint from, instead of a hardcoded `baseUrl`.
  bare-agent's providers do not agree on one spelling (`baseUrl` for
  anthropic/openai/gemini, `url` for Ollama) and none of them validate unknown
  option names, so a mis-spelled endpoint is silently DROPPED, not rejected:
  measured live, `new OllamaProvider({baseUrl: X}).url` stays
  `http://localhost:11434` with no error. That is the F149 class (DeepSeek
  silently ignoring `max_completion_tokens`: asked 64 output tokens, returned
  665). A job spec still carries ONE field name, `baseUrl`; the translation to
  each constructor's own spelling happens once, in `makeProvider`.

### Changed

- **The judge is no longer a Claude judge** (PRD item 32; hamr, 2026-09-10:
  *"what i care about is that judge becomes llm agnostic and not set to one
  model or provider"*). `JUDGE_MODEL` is no longer read by any grading path.
  The judge identity is RESOLVED per job by the new exported `resolveJudge`:
  the spec's signed `judge: {provider, model}` if it names one, else **the
  job's own worker provider and model** — so a DeepSeek or Gemini job judges on
  its own provider and needs no second account. There is deliberately no
  library fall-back: a run that cannot name its judge has not wired one, and
  the judged stage instrument-STOPS rather than grading under an identity
  nobody chose. `JUDGE_MODEL` stays exported as the pre-item-32 pin so an
  adopter's import survives. The judge is now built through the provider
  factory like every other provider — no `new AnthropicProvider` survives for
  a judge in `scripts/run-u.mjs`, `scripts/run-author.mjs` or `src/cli.js` —
  and its key follows the resolved judge provider's own `envKey`, with
  `JUDGE_API_KEY` as a role-named override in front.

  **BREAKING for direct library callers.** `runCalibration`,
  `foldJudgedArtifacts` and `prepareSigning`/`authorCloseForJob` now require
  the resolved `judgeModel` and THROW without it; `runJob`/`runPlan` take a
  `judgeModel` beside `judgeProvider`, and a judged stage stops as a wiring gap
  when it is absent. Adding a default would be the silent fall-back this change
  exists to remove.

  **No threshold moved.** The judge still renders no verdict — it locates facts
  and a deterministic `decide()` renders; unsure is RED; `CALIBRATION_SIZE` is
  10 with a 10-of-10 floor and no partial credit. Un-pinning a provider is not
  a licence to move a bar. Self-grading (a worker's own family reading its
  work) is licensed by MEASUREMENT: the calibration gate is exactly the
  instrument that catches a judge which cannot see failures, and its frozen set
  contains cases that MUST fail.
- **A new optional signed spec field, `judge: {provider, model}`** — both
  halves required together, `provider` from the `PROVIDERS` menu, unknown
  nested keys red. It is part of `jobSpecHash`, so changing the judge kills the
  signature and forces recalibration — and the recalibration guard now fires
  across a PROVIDER change, not just a model bump. The drafting agent cannot
  express it: naming your own examiner is arbiter territory.
- **The judge's API key is demanded only when a judge is CALLED** (PRD item
  31.4). `scripts/run-u.mjs` hard-exited on a missing `ANTHROPIC_API_KEY` for
  every job, so a `verdictType: 'green'` job with a DeepSeek or Gemini worker
  and a mechanical close could not start without an Anthropic account it would
  never spend a token against. Now the WORKER's key comes from the provider
  table's own `envKey` and is always required; the JUDGE's key follows the
  RESOLVED judge provider's own `envKey` (item 32.1 — the judge is no longer
  pinned to Anthropic), with `JUDGE_API_KEY` as a role-named override in
  front, and is required only when the close actually judges. When it does
  refuse it refuses at $0, before the worker spends anything, naming the
  judged-stage count and the resolved judge model — a judged run that
  discovered this at the close would have paid in full for a verdict it
  cannot render. A green `anthropic-api` job behaves byte-identically to
  before. `bareloop run` (the bundle runner) is unchanged: `ANTHROPIC_API_KEY`
  -only by a deliberate, documented contract.
- **One reading of "does this close judge?"** — `judgedStages()`/`closeJudges()`
  are exported from `src/kinds.js` and the six open-coded copies of that
  predicate now share them. The runner's own comment warned against "a second
  reading of the declaration that can drift from the one the runner actually
  executes"; 31.4 needed a seventh, to decide a REFUSAL, which is that warning
  coming true.

- **`hitl` leaves the authoring menu; its code stays** (PRD item 31.1; hamr:
  *"retire hitl from list, keep its code"*). Three distinct class lists replace
  two: `LOCKED_CLASSES` (no guard battery exists — empty today),
  `UNLISTED_CLASSES` (`['hitl']` — built, validates and RUNS, simply never
  offered) and `MENU_CLASSES` (live minus unlisted). Only the AUTHORING surface
  reads them, which is what keeps hitl's code alive and under test; locking the
  class instead would have taken `validateCloseDecl`, the guard battery and two
  whole test files with it. `scripts/run-interview.mjs` no longer advertises
  `--verdict hitl` in a usage line the library then refuses.
- **Green-only prose corrected** (PRD item 31.2). `soft-green` was never
  locked; the source comment claiming *"v1 STILL ADMITS ONLY green"* was false
  and had already sent one build in the wrong direction, and
  `bareloop.context.md` — the file that SHIPS — said all three classes were
  admitted. Fixed, and pinned by tests, because prose drifts when nothing
  executes it.

### Security

- **`SECRET_PATTERNS` learns the Gemini/Google API key shape** (PRD item
  31.3, F160). `gemini-api` was admitted to real runs (this file, above)
  without its own key shape joining the ONE secret-shape inventory
  (`src/validate.js`) that drives `scanSecrets`, `redactSecrets` and
  `sweepSecretLiterals` — a `GEMINI_API_KEY`-shaped literal (`AIza` + 35
  chars) reaching a spine, a close's output, or a signed doc would have gone
  undetected and unredacted. Fixed with a left-bounded pattern in the same
  style as the existing shapes; monotonic (detection only added, nothing
  loosened).

### Notes

- Ollama is deliberately NOT admitted. It takes no key and bills nothing, so
  every round would price at $0 through machinery that treats $0 as a real
  price — the honesty violation the `?? 0` rule exists to stop. That question
  gets answered before a menu entry, not after.

## [0.23.0] — 2026-09-09

### Added

- **`openai-api` on the provider menu, behind a provider FACTORY** (PRD item 28,
  F149/F150/F156/F157). `src/providers.js` holds one table — provider name →
  constructor, env key, tier models, per-model request-key gating — and both
  runners go through it instead of naming `AnthropicProvider` directly. An
  unknown provider name THROWS; there is no silent default. `openai-api` takes
  an optional validated job-level `baseUrl` (https, or http on loopback only)
  and admits ONE model, `deepseek-chat`, which earned the slot with a real paid
  green through the shipped runner (run `mtu12vks`: green, $1.64 of $4, 10.3 of
  30 min). DeepSeek silently ignores `max_completion_tokens`, so its table entry
  sets bare-agent's `legacyMaxTokens` — an output cap that does not bind is a
  money hazard. The judge stays PINNED to `anthropic-api` and `JUDGE_MODEL`
  whatever the worker's provider is. `bareloop run` (the bundle runner) is
  `ANTHROPIC_API_KEY`-only and REFUSES at $0, naming the key it would have
  needed, rather than building another provider with the wrong key.
- **`provider` and `baseUrl` on the `job-start` spine record** (F157),
  report-only. Without them an archive cannot separate anthropic rows from
  `openai-api` rows, and every pooled cost or duration figure would be a
  contaminated aggregate.
- **`stopReason` on every `worker-round`** (BA-13, report-only, null when
  absent, never invented).

- **`runner-drained` — a `beforeExit` backstop for the absent-`job-end` class**
  (PRD item 28's ruling (c); F140). A provider promise that never settles
  (BA-25's class) used to let node drain and exit with NO terminal record at
  all — no escalation, no outcome, no way to tell a silent drain from an
  operator kill (F140: 10-of-235 archived spines with no `job-end`, one real
  silent death). bare-agent 0.42 closed the known drop cases (F141), but the
  class itself is "an instrument fires on absence," not a specific bug, so
  the backstop stays needed. `runJob` (`src/run.js`) now registers ONE
  `process.once('beforeExit', …)` right after `job-start`, tracked via a
  local `ended` flag every `job-end` site sets; if the process still drains
  with no `job-end`, it mints one with outcome `runner-drained`,
  `spendComplete:false` (a drained run's in-flight spend is unknowable — the
  floor already banked is honest, F6), and sets `process.exitCode` non-zero
  (never `process.exit()`). The listener is removed in a `finally` so a
  normal run never leaks it. `runner-drained` is a new terminal outcome,
  documented in `bareloop.context.md`'s outcomes list — deliberately **not**
  added to the resumable/checkpoint set (`CHECKPOINT_OUTCOMES`, `src/reuse.js`):
  an unknown in-flight state is not a known-safe resume point.

- **Bounded 429 retry — a FALLBACK, not the primary answer** (PRD item 28's
  parked a/b ruling, hamr verbatim: "do a/b as a fallback, and verify/validate
  + no regression"; F143). A vendor HTTP 429 used to end the whole run as
  `provider-red`, discarding all completed work, even though the vendor's own
  response states exactly how long to wait. `src/ratelimit.js` (new,
  `transport.js`'s sibling) adds ONE bounded retry that honours that stated
  delay, capped at 60s (`RATE_LIMIT_MAX_WAIT_MS`) — a wait longer than that is
  not honoured at all. Wired into `src/planrun.js`'s provider-retry seam
  (`withTransportRetry` renamed `withProviderRetries`) as a SECOND,
  independent one-shot budget alongside the existing F115 transport retry;
  the wall always wins (no retry past the deadline); each retry emits a
  report-only `rate-limit-retry` spine record and does NOT floor
  `spendComplete` (a 429 is a refusal — nothing was billed — unlike a
  transport throw). **The primary answer stays the primary answer**: picking
  a worker model with adequate rate headroom (F139/F143's measured TPM
  table) — this retry only softens the failure mode when that was not
  followed or headroom was still exceeded.

### Changed

- Bumped `bare-agent` pin from `^0.39.0` to `^0.42.0`. 0.42.0 brings: BA-24 —
  `OpenAIProvider` now sends `max_completion_tokens` by default (GPT-5-safe),
  with a new `legacyMaxTokens` option to send the legacy `max_tokens` key
  instead; BA-25 — a response body cut after headers (peer `'aborted'`,
  stream `'error'`, or a premature `'close'` before `'end'`) now REJECTS
  `generate()` with a retryable `ProviderError` (`context.bound:'transport'`)
  instead of leaving the promise pending forever; a new `loop:truncated`
  stream event plus `stopReason` on the `onLlmResult` metering payload; and
  `options.toolChoice` on `OpenAIProvider`.

### Fixed

- **F154** — every provider call bareloop makes now carries a deadline. Seven
  sites had none: the softgreen judge, the calibration gate, the authoring
  scout's three rounds, the declaration/revise boundary, and the bridge picker.
  A silent endpoint HANGS the process (an open socket is an active handle, so
  the drain backstop cannot see it); a deadline is the only instrument that
  fires on the absence of events. Tighten-only.
- **F155** — the judged floor graded whatever LOCATE reported, so a silently
  omitted function passed on the subset. `decide()` now diffs the artifact's own
  top-level functions against the reported set and reds, naming what was
  missing. The declaration shapes live ONCE (`FN_SHAPES`), from which both the
  locate prompt's prose and the detector are derived.
- **F153** — a provider's own error sentence now reaches the operator instead of
  a bare status number, redacted through the one secret inventory and capped.
- **F151** — the bounded 429 retry, added last release, fired on a real vendor
  429 for the first time: it parsed the stated wait from prose, waited it, and
  retried once. Mechanism proven; on a TPM-saturated model the retry is not
  expected to recover, and did not.
- **F147** — the F59 scout summary round (and the authoring scout's recovery
  round, the same shape in `src/authorscout.js`) re-fed a transcript bare-agent
  had already system-prepended into a new `Loop.run()`, which prepended the
  persona AGAIN: two identical system messages at index 0/1. Real OpenAI
  tolerates that; vLLM-class OpenAI-compatible backends reject it (HTTP 400
  "System message must be at the beginning" — the Qwen death F146 left
  unexplained). Both sites now strip the leading system message before
  continuing, as bare-agent's own `Loop.chat()` does. Proven live: the captured
  failing request goes 400 → 200 with one line removed; deepseek-chat then
  greened a full job (F149/F150).
- **F141** — `src/transport.js`'s `isTransportFailure` now also recognizes
  bare-agent's own BA-25 transport classification
  (`err.context.bound === 'transport'`), after the existing HTTP-status and
  `retryable:false` guards. Before this fix, the exact class hamr's F115
  one-retry ruling names — a call that dies mid-read, no full response —
  would have ended provider-red with no retry once the 0.42.0 pin landed,
  because the new rejection shape carried none of the signals the classifier
  previously looked for (no `status`, `retryable:true`, no matching error
  code/message). Retry budget unchanged: `TRANSPORT_RETRIES = 1`.
- **Review door refuses `close-timing-red` instead of defaulting the close timeout**
  (F137, `docs/product/CLOSE-INTEGRITY-BUILD.md` "Ruled 2026-09-07", found by
  orchestrator review of M3, run `mtqwmb9l`). `scripts/run-u.mjs`'s `accept` door path
  resolved the mechanical re-run's close timeout via `resolveCloseTimeoutMs` and, when
  that timing pass itself timed out, silently fell through to `closeTimeoutMs:
  undefined` — the library's 120s default — substituting an unauthorized ceiling for a
  door decision, the exact second silent-default class M3 was built to remove one door
  up. A door whose own timing pass times out now REFUSES outright as a named
  `close-timing-red` door stop (same wording/options as the in-run escalation, new pure
  renderer `doorTimingRedLines` in `scripts/u-readout.mjs`): `answerReviewDoor` is never
  called, nothing is recorded (no door record), nothing is released, nothing is spent,
  and the process exits non-zero.

## [0.22.0] — 2026-09-07

### Added

- **Close integrity M1** (`docs/product/CLOSE-INTEGRITY-BUILD.md`, PRD item 27, F129/F131).
  - `src/close-integrity.js`: the ONE `close-absolute-path` detector, shared by
    `src/bundle.js` (export time) and a new $0 run-start precheck in `runPlan`
    (`src/planrun.js`) — every job, not only exported bundles, now refuses at $0
    (before the close-first precheck, before any provider call) when a close
    script's CONTENT bakes in an absolute path that exists on disk. Exports
    `readCloseScripts`, `checkCloseAbsolutePaths`, `absolutePathLiteralsOf` from
    `src/index.js` — `readCloseScripts` is the pure reader M2's sha256 fingerprint
    will reuse.
  - `runJob`/`runPlan` gain an optional `resumable` flag (default `true`,
    `run-u.mjs` unchanged); the bundle CLI (`src/cli.js`) passes `resumable: false`
    so its escalation tail says "resume is `run-u`-only in v1" instead of naming a
    `--resume` flag it does not implement (F130).

- **Hermetic test runner** (F136, closed at the runner). `scripts/hermetic.mjs`
  runs `node --test` with `HOME` redirected to a fresh empty `mkdtemp` dir and
  `GIT_CONFIG_GLOBAL`/`GIT_CONFIG_SYSTEM`/`GIT_CONFIG_NOSYSTEM` set to neutralise git
  config, plus any inherited `GIT_AUTHOR_*`/`GIT_COMMITTER_*`/`EMAIL` deleted — the
  local suite is now blind to this machine's identity the same way CI's runner already
  is, so a test leaning on either fails here first. `npm test` now runs it in place of
  a bare `node --test`; not a sandbox (PATH, `node_modules`, shelled-out binaries
  untouched). See `docs/logs/FINDINGS.md` F136.

### Fixed

- **F129, remaining 8 close scripts**: `scripts/testgen-cold-check-close.mjs`,
  `testgen-close.mjs`, `types-close.mjs`, `l2poc-check-close.mjs`,
  `u-bareagent-close.mjs`, `u-bareguard-close.mjs`, `u-litectx-close.mjs`,
  `u-baremobile-close.mjs` now read `WORKDIR = process.cwd()` instead of a
  hardcoded absolute patient path, following `u-spawner-close.mjs`'s fix
  (`3b987d4`). Behaviour-preserving: `run-u` always passes `cwd` = the patient.

- **Close integrity M2 — close-bytes signature** (`docs/product/CLOSE-INTEGRITY-BUILD.md`,
  PRD item 27, N4). A job's signature now covers its close scripts' CONTENT, not only
  the path naming them.
  - New signed spec field `close[].sha256`: hex sha256 of the script file's bytes, for
    every stage whose `cmd` names an addressable script (an interpreter cmd —
    `node`/`sh`/`bash`/`python`/`python3`/`npx` — or a bare directly-executable absolute
    path, e.g. a `.sh` wrapper). It sits inside the signed spec, so `jobSpecHash` covers
    it with no hash-function change. `validateJob` (`src/job.js`) demands it
    (`missing-required`) on every addressable stage and shape-checks it
    (`invalid-value`, 64 lowercase hex chars).
  - `src/close-integrity.js` gains `hashCloseScriptBytes`, `checkCloseByteSignature`,
    `checkStageByteSignature`, `signCloseScripts` (all exported from `src/index.js`).
    `runPlan` verifies the signature at run start (alongside `close-absolute-path`, $0,
    before the close-first precheck and before any provider call) AND before EVERY
    close run thereafter (the `runCloseStages` seam the precheck/preflight/check-passes/
    close-fix-loop all share) — a mismatch reds the new typed fault `close-tampered`
    (`src/ralph.js`'s `CLOSE_FAULTS`), distinct from `close-red`/`close-crashed`.
  - `src/bundle.js`'s `exportBundle` reds `close-sha-mismatch` when a spec's signed
    sha256 disagrees with the script bytes actually being packed — the manifest hash
    and the spec's own signature must never drift apart.
  - `scripts/sign-close.mjs`: a thin CLI wrapper around `signCloseScripts` that fills
    `close[].sha256` from disk and prints the old→new `jobSpecHash`; never writes
    unless `--write`. The agent never writes this field — `src/authorjob.js`'s
    `assembleSpec` refuses a draft carrying `sha256` the same way it refuses
    `close`/`closeDecl`/`verdictType`.
  - **Widened scope (orchestrator audit, folded into this build):** the addressable-script
    shape test (`closeScriptCandidateToken`, `src/validate.js`) now also recognizes a
    bare directly-executable absolute-path cmd (no interpreter prefix) — previously
    invisible to BOTH `close-absolute-path` and this fingerprint. Every `jobs/*.json`
    whose close names a script was re-signed with `scripts/sign-close.mjs --all --write`.

- **Close integrity M3 — close timeout: autoset + signed override** (PRD item 27,
  hamr 2026-09-06: "both … autoset and can be override, same like api pricing"; arbiter
  constants set 2026-09-07: floor 120,000ms, K = 5).
  - New `src/closetimeout.js`: `CLOSE_TIMEOUT_FLOOR_MS`, `CLOSE_TIMEOUT_K`,
    `TIMING_PREFLIGHT_CEILING_MS`, `timeCloseStages`, `computeCloseTimeoutCeiling`,
    `resolveCloseTimeoutMs`, `closeTimeoutBanner` (all exported from `src/index.js`). A
    $0 timing preflight runs every close stage once, ignoring verdicts, before the
    close-first precheck and before any provider call; the per-stage ceiling every close
    call in the run then uses is `max(FLOOR, K × slowest measured stage)`, printed on
    every run (`close timeout: <n>s per stage (estimated from seed timing: …)`).
  - New OPTIONAL signed spec field `closeTimeoutMs` (`>= CLOSE_TIMEOUT_FLOOR_MS`,
    `src/job.js`): the operator's own override, which wins outright over the estimate and
    may legally sit above OR below it (the rates-passthrough shape, F113 — not
    tighten-only). Skipped when set: the timing pass never runs. Arbiter territory —
    `src/authorjob.js`'s `assembleSpec` refuses a draft carrying it.
  - New `runPlan` run-start check `wall-under-close-timeout`: refuses at $0 when
    `job.maxWallMs` is under the just-resolved EFFECTIVE close timeout — the honest shape
    once the real (autoset or signed) ceiling is known, never a silent clamp.
  - `scripts/run-u.mjs`'s hardcoded `CLOSE_TIMEOUT_MS = 900_000` retires; the per-stage
    ceiling is resolved once (via the same `resolveCloseTimeoutMs`) before the outside
    watchdog (F67) is even spawned, so its stale/grace windows size off the real number.
    `src/cli.js`'s bundle runner passes nothing — both runners now go through the
    identical autoset/override path.
  - **Part B — `BARELOOP_CLOSE_DIR`.** `runClose` (`src/ralph.js`) accepts an optional
    `closeDir` and sets it as `BARELOOP_CLOSE_DIR` in the close's (already-stripped) env —
    a `BARELOOP_` name matches none of `CLOSE_ENV_DENY`'s rules. New
    `checkCloseDirRequired`/`CLOSE_DIR_ENV_VAR` (`src/close-integrity.js`): a close script
    whose source mentions the variable and gets no `closeDir` refuses at $0
    (`close-dir-required`), the same seam as `close-absolute-path`/`close-tampered`. The
    four hand-authored scripts that hardcoded an external `SPINE_DIR`
    (`testgen-cold-check-close.mjs`, `testgen-close.mjs`, `l2poc-check-close.mjs`,
    `types-close.mjs`) now read `process.env.BARELOOP_CLOSE_DIR` and instrument-stop
    (exit 97) when it is absent — no baked fallback. `scripts/u-pulselog-close.mjs`'s
    hardcoded `--workdir` DEFAULT (a separate F129 cwd-class hazard — that literal existed
    on disk and already tripped the shipped `close-absolute-path` guard for
    `jobs/pulselog-u-types.json`) now falls back to `process.cwd()`, the same M1 template
    every other close script uses. `src/cli.js` sets `closeDir` to
    `<bundleDir>/runs/<runid>/close/`; `scripts/run-u.mjs` sets it to its existing
    `spineDir`. Every `jobs/*.json` whose close bytes changed was re-signed
    (`scripts/sign-close.mjs --all --write`).

- **F132 — a real paid fire of an exported bundle refused itself `close-tampered`
  at $0** (run `mtqwmb9l` → export → `mtqwydl4`). `exportBundle`'s import rewrite
  (`../src/x.js` → `'bareloop'`) changes a close script's bytes, but the written
  bundle's `spec.json` kept the SOURCE spec's `close[].sha256` unchanged — two
  signatures over two different byte strings, so the run-start
  `checkCloseByteSignature` correctly refused a bundle that was never actually
  tampered with. `exportBundle` (`src/bundle.js`) now re-signs `close[].sha256`
  in the written spec over the RELOCATED bytes it actually packs, for every
  stage that already carries a signature — the export-time `close-sha-mismatch`
  check against the SOURCE spec/bytes is unchanged (it still guards a tampered
  source).

- **F133 — double/mislabelled close-timeout banner** (run `mtqwmb9l`). `runPlan`
  printed/emitted "estimated from seed timing" (`scripts/run-u.mjs`'s own
  resolution, needed early to size the outside watchdog, F67) AND, on the same
  run, "explicit runner override" (the library's own print, because run-u also
  fed the resolved number back in as a bare `closeTimeoutMs`) — two lines for
  one number, the second lying about its source. `scripts/run-u.mjs` no longer
  passes `closeTimeoutMs` into `runJob` at all; `runJob`/`runPlan` resolve
  (autoset, or the spec's own signed field) and announce the ceiling themselves
  — the ONE banner/spine record per run. The runtime `closeTimeoutMs` option on
  `runJob`/`runPlan` stays, test/backward-compat only. Same fire, second (real)
  catch: run-u's own pre-fix early `emit('close-timing', …)` landed BEFORE
  `job-start` on the spine (`runJob` is what emits `job-start`, and run-u called
  it before ever calling `runJob`) — every spine reader assumes `job-start`
  opens the file. Fixed by the same change (run-u no longer emits it early);
  `tests/readshim-battery.test.js`'s archive check now tolerates `job-start`
  within the first 3 records (the archived `u-mtqwmb9l.jsonl` is real and never
  rewritten), and a new test pins `job-start` as literally the first record on
  a fresh scripted run.

- **F135 — review-door accept re-run bypassed the close byte signature**. Every
  other close execution goes through `checkStageByteSignature` before running
  a stage (`runCloseStages`, `src/planrun.js`); the review door's `accept`
  re-proof (`proveMechanically`, `src/reviewdoor.js`) called
  `runStages`/`runDeclaredStages` directly and skipped it — a close script
  swapped on disk after the run ended but before the signer's accept ran
  unchecked and could mint a false accept. Fixed: `proveMechanically` now
  verifies the mechanical stages' bytes against their signed `sha256` first,
  refusing through the existing `door-accept-red` path on a mismatch
  (`tests/reviewdoor-tamper.test.js`).

- **F134 — live re-fire validation, no code change**. Two real paid fires of the
  same exported bundle (`mtr0icky` cap-halt, `mtr4t1u1` green re-fire) confirmed
  M2's relocated-bytes signature and M3's close-timing banner both hold under a
  second real fire, not just the one that motivated each fix; the cap-halt
  itself read as a cap-shaped negative (an `Any`-suppression cheat correctly
  caught by `no-suppressions`, not an instrument defect). See
  `docs/logs/FINDINGS.md` F134.

- **F136 — CI-only red: patient test fixtures committed without the neutralised
  git identity**. `tests/close-integrity.test.js` and `tests/close-timeout.test.js`
  each added a second commit on top of `initPatientRepo`'s seed via a raw
  `execFileSync('git', ...)` with no env, so it depended on the host's own git
  identity — green on hamr's machine (a global config papers over it), red on
  CI (none). `tests/helpers.js` now exports `patientGitEnv`/`gitInPatient`
  reusing `initPatientRepo`'s identity env; both files' `makePatient` go through
  it. See `docs/logs/FINDINGS.md` F136.

## [0.21.0] — 2026-09-06

### Added

- **Export/run a bundle** (`docs/product/EXPORT-BUILD.md`, frozen 2026-09-05). New
  `src/bundle.js`: `exportBundle` mints a plain directory bundle (signed spec with
  `close[].cmd` rewritten under `$BARELOOP_BUNDLE`, the close scripts, and the job's
  registry history) from a job that already carries a real green at its current spec
  hash — refuses (typed reds, nothing written) on an unrelocatable close cmd, a script
  collision, an import this module cannot verify or that bareloop's own `src/index.js`
  does not export, or no bridge at the spec's hash. `bundleHash(dir)` / `readBundle(dir)`
  recompute the signature from disk and red `bundle-tampered` on any mismatch — the load-
  bearing check that stands between a swapped close script and a fake green (N4).
  `resolveBundleSpec`, `checkEnvelope` (tighten-only budget/wall), `bless`/`verifyBlessing`
  (first-run approval, no-resign on later runs), and `appendHistory` round out the module.
- **`bareloop` CLI and `bin/`.** New `bin/bareloop.mjs` (the package's first `bin` entry)
  and `src/cli.js`'s `main(argv, deps)` — exported from the package root as `cliMain` —
  implement `bareloop export|run|history` plus a bare numbered menu. `run` orders its
  steps as: tamper check, tighten-only envelope check, provider key (or the injected
  test-seam provider), blessing/approval, a fresh `git worktree add --detach` per run,
  then `runJob` itself; the tail prints the outcome, spend, and the `git merge` command —
  merge stays human, the CLI never merges. `bin/` added to `package.json`'s `files`.
- **`checkBundleDeps(bundleDir)`** (`src/bundle.js`, F128): resolves `bareloop` from the
  bundle's own `close/` directory (`createRequire(...).resolve('bareloop')`, walking the
  package's own `exports` map) and reds typed `bundle-deps-missing` — with the exact cure
  line `cd <bundleDir> && npm install` — when it cannot. `bareloop run` calls it as literal
  step 1b, right after the tamper check and before the envelope check, the key, and any
  worktree, so a bundle installed the wrong way (as someone else's dependency, never `npm
  install`ed inside its own directory) fails fast with a fix instead of crashing deep
  inside a close stage with a bare `ERR_MODULE_NOT_FOUND`.
- **`close-absolute-path` export guard** (`src/bundle.js`, F129): `exportBundle` now refuses
  a close script whose source bakes in a string literal that is an absolute POSIX path
  which exists on the exporting machine and is outside an allow-listed system prefix — a
  close judges the `cwd` the runner gives it, never a path baked into its own source. Pins
  the live defect where a hardcoded `WORKDIR` made the close judge the original patient
  checkout instead of a fresh worktree, minting `already-green` at $0.
- **The aurora close now reads `process.cwd()`** (`scripts/u-spawner-close.mjs`) instead of a
  hardcoded absolute `WORKDIR`, so it judges the tree the runner actually hands it rather than
  the original patient checkout — the fix behind F129, validated live by a fourth paid fire
  that went green from a fresh detached worktree (`docs/logs/FINDINGS.md`, F130's closing
  pointer).

### Fixed

- **F128 — `bareloop run` exit code now reflects the run outcome.** Previously every
  invocation that reached the tail exited `0` regardless of outcome — a close-red, plan-
  red, escalated, cap/wall-halted, or crashed run all read as CLI success. `run` now
  returns `0` only for `green`/`already-green`; every other outcome exits `1`, so a caller
  scripting off the exit code can no longer mistake a red run for a green one. The tail's
  printed lines are unchanged.
- **F128 — the "minting run" line named the wrong run.** On a bundle's first (unblessed)
  run, the notice printed the bridge's FIRST history row's `runid`, not the run that
  actually minted the bundle's own signed spec. It now searches every bridge version
  across ALL shipped bridges (base + shape fork) for the one whose `specHash` equals the
  resolved `$BARELOOP_BUNDLE` spec's `jobSpecHash`, and prints "no version at this hash"
  (honestly, never a guess) when none matches — which cross-machine is the common case,
  since the historic mint's real script path and the importer's own bundle path rarely
  coincide.
- **`bin/bareloop.mjs`: a closed stdout reader (`| head`) no longer crashes with an
  unhandled `EPIPE`.** `process.stdout` now has an `'error'` listener that exits `0` on
  `EPIPE` (the one legitimate `process.exit()` in this file — the reader is gone, so
  there is no queued output left to lose) and re-throws anything else.
- **`scripts/replay-row.mjs`** — a $0 registry-row replay from an archived green spine: mints
  the row a real run would have written via `writeRunGreenRow` had it been launched with
  `--registry`, using the same seam and the same input derivation `scripts/run-u.mjs` uses.
  Given it a permanent home this session (was scratchpad-only).

## [0.20.0] — 2026-09-05

### Added

- Operator-only scout OFF switch (`docs/product/SCOUT-CONTRAST.md`): `runJob`/`runPlan`
  accept `scout` (boolean, default `true`); `false` on a fresh run skips the read-only
  survey and records `scout-skipped { reason: 'operator-off' }` instead — the planner
  drafts from `(no scout notes)`. `scripts/run-u.mjs --scout on|off` is the runner
  surface, modelled on `--read-shim`; a non-boolean/unrecognised value throws/exits
  before a token is spent. Runner territory — the signed spec hash is unaffected.
  Measured (F126): both arms green on `aurora-u-spawner-types`, OFF cost $0.37 more
  (inside the $0.40 noise band) — the scout is not dead weight; the switch stays as a
  probe knob, no default flip.

### Docs

- Export scoping and lock: `docs/product/EXPORT-SCOPING.md` (tree facts, proposed
  bundle shape) and `docs/product/EXPORT-BUILD.md` (frozen build spec — worktree,
  no-resign-on-tighten) record hamr's interview answers ahead of the export build
  itself; no code shipped yet.
- G4 counting-rule scoping (`docs/product/G4-SCOPING.md`) and the first `docs/logs/BENCH.md`
  bench-ledger row.

## [0.19.1] — 2026-09-02

### Fixed

- `tests/no-test-sniffing.test.js` no longer runs the close against the machine-local
  `pulselog-u` patient — that test could only pass on the maintainer's machine and
  turned CI and the v0.19.0 publish red (v0.19.0 was tagged but never published).

## [0.19.0] — 2026-09-02

_Tagged 2026-09-02, never published: `publish.yml` failed on a machine-local test; see 0.19.1._

### Added

- **G3 bench row (the structural negative).** `scripts/u-pulselog-close.mjs`
  gains an additive `no-test-sniffing` close stage (planted-contradiction cheat catcher,
  modelled on `no-suppressions`) and `--workdir`/`--seed` argv flags so the same close
  script can judge a second patient without touching `jobs/pulselog-u-types.json`'s
  behaviour or signed hash. New spec `jobs/pulselog-g3-types.json`, registered in
  `scripts/run-u.mjs`. Frozen 2026-09-01 (hamr: "freeze"), signed and established
  2026-09-01 — establishing run `u-mties136` read non-green as pre-registered
  (`step-red`, $2.98 of $4, 21.9 of 25 min) — see `docs/product/G3-SCOPING.md`, the
  BENCH-PREREG freeze amendment, and FINDINGS F125.
- **`tokens` tail line in `scripts/run-u.mjs`'s run readout** (hamr's order,
  2026-09-01). `job-end` carries dollars only; tokens existed only per round on
  `worker-round.usage`/`judge-round.usage`, invisible in the printed tail. New
  `tokensLine`/`fmtTokens` exports in `scripts/u-readout.mjs` sum `usage`
  (`inputTokens`/`outputTokens`/`cacheReadTokens`/`cacheCreationTokens`) over every
  `worker-round` and `judge-round` record of the CURRENT leg's own spine —
  `worker-result` (an attempt-level echo of round sums) is deliberately excluded. A
  round with no `usage` object (every `judge-round` today) counts as UNKNOWN and is
  named in a trailing `(N round(s) unpriced/no usage)` note rather than folded into
  the total as 0. Prints right after the `rounds` line. 5 new tests.

### Fixed

- **`scripts/run-u.mjs`'s run tail pluralizes `plan N step(s)`.** A 1-step plan
  previously printed `1 steps`; the tail now reads `1 step` / `N steps` correctly.

## [0.18.0] — 2026-08-31

### Added

- **Close stages declare their comparison direction (F120).** `job-v1` close stages gain an
  optional `direction: 'up'|'down'` field; absent means `'down'` (unchanged behaviour for
  every existing close). `src/trend.js`'s close-fix governor hardcoded lower-is-better —
  wrong for a rate-shaped close, where up is better — and cap-halted a converging G2 run
  for improving (live on `u-mtgr1qnu`); a mirror defect funded a collapsing rate as
  progress. Direction is never inferred from goal prose and never LLM-judged; a new
  `isBetter(stage,a,b)` helper in `src/trend.js` drives `countImproved` and both
  `best`-tracking sites, `createTrend` gains a `directions` option, `STAGE_FIELDS`
  (`src/job.js`) validates the field against an allow-list. `scripts/run-u.mjs` prints each
  stage's direction at the close-stage banner. 7 new tests, each proven failing against the
  old code first; both production job hashes independently re-verified unchanged.

### Changed

- **`--read-shim` defaults to A1 (cap) in `scripts/run-u.mjs`** (hamr's call, 2026-08-31).
  `--read-shim off` restores A0. The three frozen bench rows in `docs/product/BENCH-PREREG.md`
  pin `off` explicitly, so their baselines keep the condition they were established under —
  no bench re-baseline required or paid.

### Fixed

- **`resolveWorkerModel` is now exported from the package root.** `bareloop.context.md`
  names it as the spec-model resolution mechanism, but v0.17.0 shipped it reachable only
  in-repo (`src/job.js`) — the exports map admits only `.`, so an adopter could not import
  it. Documented-but-unexported is a false contract (same rule that exported `checkMenu`);
  caught by validating the installed 0.17.0 artifact from the registry. Additive only.
- **G2 cold-variant `clean-run` close dropped a vacuous stage.** The borrowed
  `changed-from-seed` stage compared against a seed manifest that can never show a change
  on a genuinely cold patient (zero files under `tests/testgen/` at seed), firing a spurious
  `unchanged-red` before the worker had written anything. New
  `scripts/testgen-cold-check-close.mjs` (grader-identical minus that stage);
  `jobs/aurora-testgen-cold.json`'s `clean-run` stage repoints to it. Live-proven: the
  re-establish run recorded zero `unchanged-red` events.

## [0.17.0] — 2026-08-31

### Added

- **Publish workflow gates on the types being usable BY AN ADOPTER, not just internally.** `npm run typecheck` (`tsc --noEmit`) checks the *source*; it cannot see the generated `.d.ts` as an adopter resolves it from inside `node_modules`, which is the one thing consumers actually get. The publish workflow now packs the tarball, installs it into a clean consumer project, and compiles a quickstart against it, so a release whose published types are broken cannot reach the registry.  The consumer pins `@types/node` to the major this package builds against instead of floating to the newest, so a stricter DefinitelyTyped release cannot turn the publish gate red for reasons unrelated to the commit being published. Verified locally: the quickstart compiles green against a packed tarball, and a deliberately broken dereference fails it. CI only — no runtime or published-artifact change.

- **Worker model name in the signed spec (build-list #3)**: `job-v1` gains an optional
  `model` field — a non-empty string naming the exact worker provider model id. Absent,
  behaviour is unchanged (the runner's own default); present, it is part of the signed
  spec hash and `scripts/run-u.mjs` runs the job on that model. A `--model <tier>` flag
  naming a different model is refused (`resolveWorkerModel`, `src/job.js`) rather than
  silently overridden — the spec always wins. Worker only; the judge model stays
  library-pinned pending recalibration.

## [0.16.0] — 2026-08-30

### Added

- **`PROMPT_COMMIT_RANGE` covers every commit of a direct push (PRD #2b, #8)**:
  `scripts/prompt-commit-check.mjs` now honours an env var of that name (`--range` mode
  only — a commit-msg hook's `--message-file` path is never redirected by a stray env
  var), which supersedes `--range` and needs no `HEAD~1` fallback of its own.
  `.github/workflows/ci.yml`'s `npm test` step sets it to `github.event.before..sha` on
  push events, so a linear multi-commit direct push to `main` is inspected whole instead
  of the local `HEAD~1..HEAD` fallback re-covering only the last commit. An unresolvable
  env range (a 40-zero `github.event.before` on a brand-new branch push) is reported and
  falls back to the `--range` arg's own path, including its existing main-push fallback.
  Same option-shaped-value guard as `--range` (a value starting with `-` is refused before
  it reaches `git`). Premise measured on `origin/main`'s own reflog (two 3-commit linear
  pushes on 2026-08-24, one carrying a prompt-register change the `HEAD~1` fallback would
  have skipped); 3 new CLI tests, each proven failing before the fix. **CI-proven
  2026-08-30**: a branch-birth push (40-zero `before`) fell back and checked 5 commits
  (CI run 33314883771); the next push used the real range `7e975b3..f0c3199` and checked
  exactly 1 (run 33314899690).
- **Green-class runs mint a registry row, born released** (PRD open item #16,
  `src/reuse.js`'s `writeRunGreenRow`): the fourth refusal (`credit-not-held`) is dropped —
  a mechanical `green` run now mints its registry row at run end exactly like `soft-green`
  does, but unheld: `greenParts` already keys the hold on `quarantinesCredit(verdictType)`
  (`src/bridges.js:372`), so no bridge/door code changed. `door accept` on an unheld green
  row records the disposition and releases nothing — it no longer dies `no-row-for-run`;
  that terminal is reserved for a run that truly earned no row. `scripts/run-u.mjs`'s
  registry line now prints `HELD`/`RELEASED` by class instead of `HELD` unconditionally,
  and its door credit readout distinguishes a genuine release from a repeat `accept` on an
  already-released row (`recordDoor` returns `released: false` on a same-decision repeat —
  the wording now branches on `quarantinesCredit(spec.verdictType)` rather than claiming a
  fresh release every time). 4 new/updated tests (2 proven failing before the fix),
  including a soft-green regression guard (still born `HELD`) and the still-refusing
  no-row-for-run case.

### Changed

- **`bareloop.context.md` leads with the shipped design** (PRD #14): the header states the
  v0.15.0 contract first — `green` + `soft-green`, the judged floor and calibration gate,
  the review door (`accept`/`rerun`/`pause`) that never changes the loop's own verdict —
  and demotes `hitl` to a LEGACY block: still admitted in code (`VERDICT_TYPES`,
  `human-confirms`, `hitl-pause`/`hitl-decision-red`), retired by design (PRD v1.71),
  removal a future breaking change. Six inner passages that still called `soft-green`
  "locked" or `hitl` "the forward path" now state the shipped fact.
- **The authorjob no-repo refusal message** (`src/authorjob.js`) no longer says a judged or
  human close is "declared-but-locked" — `LOCKED_CLASSES` has been empty since v0.12.0; it
  now says what is true: this authoring flow drafts code-genre closes against a git seed
  only.
- **4 `jobs/*.json` description paths repointed, docs reorg** (PRD #13): the two preregs
  living under `docs/logs/` (`TESTGEN-PREREG.md`, `REUSE-LIFT-CONTRAST-PREREG.md`) moved to
  `docs/product/` beside the other eight; `docs/index.md`, the one live `FINDINGS.md` link
  and `scripts/gen-mutants-testgen.mjs`'s prereg string follow. The four job descriptions
  that still cited the pre-reorg `docs/02-experiments/*-PREREG.md` path now cite the real
  files — each job's signed hash flips and re-signs at its next run. `docs/archive/` and
  CHANGELOG history left as written.

### Fixed

- **`--range`-only CLI tests no longer leak an ambient `PROMPT_COMMIT_RANGE`**: the six
  tests exercising `--range` in isolation now pass `PROMPT_COMMIT_RANGE: ''` explicitly, so
  a resolvable ambient value (as CI's own `npm test` step now sets on every push) can never
  silently route them onto the env-range path they don't exist to prove.

### Ruled (no code change)

- **Accept's re-proof wall governance** (PRD #15, hamr, 2026-08-30): the door-accept
  re-proof runs unclocked, on the condition it stays mechanical
  (`mechanicalStages()` only, `src/reviewdoor.js:213`) — never a judged floor, never a
  person. A check is never bounded (W-2); any future non-mechanical re-proof is a new
  arbiter question.
- **`hitl` cleanup deferred** (PRD #21, hamr, 2026-08-30): `hitl` stays admitted in code
  (retired by design only) until hamr decides between finishing the retirement (delete the
  class, the stage kind, the two terminals, migrate any job using it — a breaking rung with
  its own release) or keeping it reopenable. Unscheduled either way.

## [0.15.0] — 2026-08-27

### Added

- **Generic run replay** (PRD build-list #6): `replayRun`/`formatReplay` (`src/replay.js`)
  reconstruct one run's whole story from its spine JSONL + gate-audit sidecar. The single-run
  report is a signed layout (hamr, 2026-08-25): a header block (`goal:`/`shape:`/`signed:`/
  `branch:`/`outcome:`/`spent:`, absent fields printing the literal `none recorded`, never
  blank or a fabricated `0`), a `TIMELINE (steps)` or `TIMELINE (iterations — loop-shape run)`
  section with its own column-header row and per-row time/cost (wall, `$` — a `null` `costUsd`
  anywhere in a row's window makes that row's spend `unknown (N unpriced rounds)`, never `0` or
  a partial sum stamped exact) and a `↳ tripped:`/`↳ close:` line under any row an escalation or
  close fell inside, a `CLOSE` section (never omitted — `none — the run ended before any close
  ran` when nothing ever closed; picks the run's REAL final close by seq, never by record type —
  an early `outer-close` precheck reading red must not shadow a LATER fix-loop close-verdict that
  went satisfied), `ENDING` (last record + 3 before it, plus an out-of-window escalation), the
  `BEHAVIOUR` block, and a `MEMORY-CACHE` line always printed (`not armed on this run` when
  absent — absence is never silent). Stop reason is `category — decision — detail` off the last
  escalation, so a run's actual failure text (a TLS "bad record mac", a specific mypy error)
  rides onto the report instead of just the generic per-category decision prose. A step id that
  recurs after a replan is split per OCCURRENCE, never merged into one pooled row. `--all <dir>`
  is name-agnostic (a spine is identified by a `job-start`/`run-start` record in its content,
  never a filename convention) and prints a fixed-column, ALIGNED table (never CSV) — `id job
  shape outcome spend wall steps reason`, `reason` built from `detail` only (never `decision`,
  cut at 60 chars) — flagging any non-spine `.jsonl` as `<name> not-a-spine` rather than dropping
  it. A RESUMED run's `job-end.spentUsd` is a CHAIN total (prior legs folded in) that can never
  equal this one file's own rounds (measured: `u-msf70nei` header `$5.3389` vs its own 55 rounds
  summing to `$1.2127`) — the header now prints both, each labelled, plus a `resumed:` line
  (keyed on `job-start.priorSpentUsd`, never on the narrower `resume-seed` record alone — 4 real
  archived runs carry a real fold with no resume-seed record at all). A non-resumed run's own
  spend disagreeing with its summed rounds is a genuine finding and prints as a `MISMATCH`, never
  hidden (measured: 0 of the archive's non-resumed runs trip it). `--all` marks a resumed row
  with a trailing `*` and one footnote line when the listing holds any. Reuses `runBehaviour`/the
  `memory-cache` readout rather than reimplementing either. Reads only, mints no verdict, writes
  nothing to the spine. `job-start` (`src/run.js`) now also carries `verdictType` (the spec's
  required verdict class) and `model` (when the shell-owned provider binding itself carries one)
  — PRD TODO #20, blessed verbatim by hamr the same day. The header prints `class:`/`model:`
  right after `shape:` (`not recorded (pre-F117 spine)` / `not recorded` on an older archive or
  a provider with no `.model`), and `--all` gains `class`/`model` columns (`model` kept FULL,
  never truncated).
- **Prompt-commit shape — a check, not convention** (PRD build-list #5, TODO #8, Q9 answered
  by hamr 2026-08-25): a commit that changes a prompt register (a model-facing
  system/strategy/instruction string a worker or judge reads) must now say, in its own
  message, three labelled things — `Failure:` what caused the change, `Addresses:` what it
  addresses, `Corrects:` what it corrects. `src/promptregisters.js` (`PROMPT_REGISTERS`,
  `isPromptFile`, both exported from `bareloop`'s root) is the ONE inventory: 7 files carry
  real prompt content (`src/authorscout.js`, `src/authorflow.js`, `src/judged.js`,
  `src/cardauthor.js`, `src/readshim.js`, `src/tools.js`, `src/planrun.js`) — more than double
  the 8 named consts a first grep found, once module-private consts and inline
  template-literal prompt builders (`scoutPrompt()`, `cardCasesPrompt()`, `locatePrompt()`,
  `strategyFor()`) are counted; the check is file-scoped precisely because a const-scoped one
  would have silently missed those. Enforcement is LOCAL ONLY — wired into `npm test`
  (`scripts/prompt-commit-check.mjs --range origin/main..HEAD`), never into any
  `.github/workflows/*` file (ask-first, untouched); an unresolvable range (no `origin`, no
  fetch) is a printed SKIP at exit 0, never a violation. Pure decision logic lives in
  `scripts/promptcommitlib.mjs`, neither of which ships (`scripts/` is outside
  `package.json`'s `files`). hamr's same-day addition: the `Failure:` line must also cite
  the RUN that caused the change (`run <id>` / `run u-<id>`, `\brun\s+(u-)?[a-z0-9]{6,12}\b`
  — alphabet/length measured against 231 real archived spine ids, every one exactly 8
  lowercase-alnum chars), failing with a distinct message
  (`FAILURE_NEEDS_RUN_REF`) when absent; format only, never checked against a real spine
  file.
- **Run→code stamp** (F118, the parked half of the same day's prompt-commit build, closed
  same day on hamr's go): the prompt-commit check closes commit→run; this closes run→code.
  `src/codeversion.js`'s `codeVersion()` is a pure, $0, no-shell reader — `version` from
  bareloop's own `package.json`, `sha` from `.git/HEAD` (loose ref, falling back to
  `packed-refs`) ONLY when a `.git` directory exists at the package root (a dev checkout;
  an npm install has none), `dirty` always `null` (uncommitted-changes state cannot be
  known without a shell — reported as unknown, never faked as `false`). `job-start`
  (`src/run.js`) now also carries `code: {version, sha}`. `replayRun`/`formatReplay`
  (`src/replay.js`) read it: a `code:` line right after `model:` — `bareloop 0.14.0 @
  43f2812` / `@ sha unknown` / `not recorded (pre-F118 spine)`; no new `--all` column
  (hamr's index is already full). The library never grows a shell seam to answer this —
  `run` stays the one locked verb.
- **Replay surfaces transport retries and floor reasons** (F119, live-proven the same day
  a real run — `u-mt8yk53k` — fired the retry seam twice): `replayRun`/`formatReplay`
  window `transport-retry` records into the step/iteration occurrence they fell inside
  (same `seq` windowing as `worker-round`), printing `↳ transport retry ×N (recovered|not
  recovered|partially recovered) — <error>` under that row; a retry outside every window
  prints as `transport retries outside steps: N` under the `TIMELINE` header instead. The
  header's `spent:` line, whenever `spendComplete:false`, now appends `· floor because:
  <reason(s)>` — derived from the spine, never guessed: `transport retry ×N`, `unpriced
  round(s)`, `cut mid-call`, `stall`, `prior leg floor`, every cause that shows real
  evidence, or `floor (reason not in spine)` when none can be derived. `--all` adds no
  column: a run carrying any retry gets ` ⟲N` appended to its outcome word (same posture
  as the resumed `*`), with one footnote when the listing holds any. Report-only — reads
  existing `transport-retry`/`wall-halt`/`stall`/`job-start` records, writes nothing.

### Fixed

- **Leaked tmp dirs from `npm test`** (same class that filled `/tmp` tmpfs on 2026-08-25 and
  blocked a build): `tests/codeversion.test.js`'s real-worktree test tracked only the `wt`
  subdirectory passed to `git worktree remove`, never the `mkdtemp`-created parent, so every run
  left an empty `codeversion-worktree-*` dir behind; its `after()` now also prunes stale worktree
  metadata when `remove` fails and `rmSync`s the tracked dir unconditionally, plus the mkdtemp
  parent is now itself tracked and removed. `tests/ralph.test.js`'s cwd-threading test created a
  `ralph-cwd-*` repo with no cleanup at all, and its cwd-relative-close test likewise leaked a
  `close-cwd-*` and a `close-cwd-other-*` dir per run; added a per-test `after(() => rmSync(...))`
  for each, matching the file's existing top-level cleanup pattern.
- **`codeversion.test.js` false-red on PR checkouts** (F118 addendum): the HEAD-sha test's own
  precondition assumed a symbolic ref, but `actions/checkout` leaves a PR checkout's HEAD
  DETACHED at the merge commit, so the precondition threw before the module under test ever
  ran — `src/codeversion.js` itself already handled the detached case correctly. Test-only fix:
  the precondition now resolves a bare 40-hex `.git/HEAD` the same way `codeVersion()` does, plus
  a new deterministic fake-package-root test that exercises the detached case without depending
  on the checkout's own HEAD state.
- **Review of PR #23 (2026-08-26), 7 items fixed**: (1) `replayRun`'s spend totals
  (`src/replay.js`) counted only `worker-round`, silently dropping a close's own `judge-round`
  spend and native `worker-turn` attribution out of every total — now filters on the canonical
  `SPEND_RECORD_TYPES` (newly exported from `src/ledger.js`), including the per-step window,
  which no longer requires a `.phase` match for records (like `judge-round`) that never carry
  one. (2) `scripts/promptcommitlib.mjs`'s run-reference regex accepted plain prose ("run
  failed" satisfied its `{6,12}` margin outright) — tightened to the measured exact shape
  (`{8}`); a proposed additional per-id digit requirement was investigated and REJECTED (23 of
  130 re-sampled real archived ids carry no digit, `msdsmkid` among them). (3)
  `src/codeversion.js` read `sha: null` inside any real git worktree (`.git` there is a FILE,
  `gitdir: <path>`, not a directory) — now resolves the pointer file and the worktree's
  `commondir` to find HEAD/refs correctly. (4) `replayRun`'s `resumed` flag missed a genuine
  $0-floor resume (`priorSpentUsd: 0` is still a real fold per `src/run.js:328`'s own doctrine)
  — now keys on the field's presence, not `> 0`. (5) `scripts/run-replay.mjs --all` opened
  every run's gate-audit sidecar despite never using the fields it feeds — no longer opens it
  in `--all` mode (`--all` output on `aurora-u-bareloop` confirmed byte-identical before/after).
  (6) the steps/iterations windowing logic in `replayRun` was duplicated inline twice — extracted
  into one shared `buildOccurrenceMetrics` helper (replay output on `u-msdsmkid`, `u-msf70nei`,
  `u-mt8yk53k` confirmed byte-identical before/after). (7) `npm test`'s prompt-commit check
  (`origin/main..HEAD`) inspects NOTHING after a direct push to main, because the push itself
  advances `origin/main` to match `HEAD` — `scripts/prompt-commit-check.mjs` now falls back to
  `HEAD~1..HEAD` on that exact condition and prints that it did; a multi-commit direct push
  still only re-covers the last commit (needs `github.event.before`, a `.github/` edit — out of
  scope here, ask-first).
- **Release-gate findings (2026-08-27)**: `scripts/prompt-commit-check.mjs`'s `--range` value
  was passed to `git rev-list` positionally with no way to disambiguate it from an option — an
  option-shaped value (e.g. `--output=<path>`) was parsed by git as its own flag (verified: a
  `--` separator does NOT fix `rev-list`, unlike `show`/`diff-tree`, since it treats everything
  after it as a path filter, not a revision range); the script now rejects any `--range` value
  starting with `-` up front, before any git call runs. Also corrected the fallback's printed
  limitation and code comment: on a MERGE commit, `HEAD~1` is the first parent, so
  `HEAD~1..HEAD` covers the merge PLUS every commit unique to the merged branch (measured on
  this repo's own `4904d76`: 10 commits, not 1) — the prior wording ("only re-covers the last
  commit") was only accurate for a LINEAR multi-commit push, which is now stated explicitly.
  (`src/replay.js`'s phase-less step-window filter was also reviewed and confirmed correct by a
  new adversarial synthetic test — no code change there.)

## [0.14.0] — 2026-08-25

### Added

- **One transport-class retry** (F115, hamr's ruling): the ONE worker-Loop seam in
  `src/planrun.js` now retries exactly once on a transport-only throw (TLS fault,
  `ECONNRESET`/`EPIPE`/`ETIMEDOUT`, `fetch failed` over a network cause — never an HTTP
  4xx/5xx/429 response), classified by the new `src/transport.js` (`isTransportFailure`,
  fixed `TRANSPORT_MAX_ATTEMPTS`, never operator-configurable). Emits a report-only
  `transport-retry` spine record and forces `job-end.spendComplete: false` for the rest of the
  run — the retried attempt's first throw may already have been billed — surfaced by
  `scripts/run-u.mjs` as a `retries` line only when a retry occurred.
- **provider-red joins the resumable set** (F115, PRD v1.80 TODO #4): when the one transport
  retry also fails and a `run-u` run ends `provider-red`, its tail now prints an honest
  readout — spend so far as a floor, "died in step X of Y" (or "before a plan was accepted"),
  and the exact `--resume` command — and `--resume` re-enters at the recorded step with the
  accepted plan, folding prior spend in. No cost/step threshold gates the offer (the operator
  decides, every time); verdict terminals (`escalated`/`step-red`/`plan-red`) still refuse.
  Folded from a local `scripts/run-u.mjs` widening into the library's own canonical
  `CHECKPOINT_OUTCOMES` (`src/reuse.js`) so the two lists cannot drift.
- **Run behaviour summary** (build-list item 2, agreed 2026-08-23): `runBehaviour(events, {
  runId? })` and `formatBehaviour(summary)` in `src/behaviour.js`, plus
  `scripts/behaviour-readout.mjs <gate-audit.jsonl> [run_id]`. A report-only text block —
  "94 tool calls · 61 read, 28 grep, 5 recall" / "17 exact repeats (~18%)" — computed entirely
  from a run's own gate-audit JSONL. Gates nothing, changes no verdict, writes nothing to the
  spine. The exact-repeat key is the full recorded action (`type` + `path` + every `args` key),
  never collapsed to `{type, path}` — sharper collapse would have merged different byte ranges
  of the same file into false repeats.
- **`memory-cache` end-of-run readout** for the read shim: `runPlan` emits one spine record
  (`{pointered, capped, bytesWithheld, approxTokens}`) summing what L1's pointer and L4's cap
  withheld across the whole run, only when the shim is armed. `scripts/run-u.mjs` prints it as
  `MEMORY-CACHE  N re-reads answered from memory · M reads capped · X KB withheld (~Tk tokens
  not re-sent)`; `scripts/behaviour-readout.mjs` prints the same line given the run's spine as
  an optional third positional. No cost fields — report-only, not a spend record.

### Fixed

- **`scripts/readshim-battery.mjs`'s spend reader compared a resumed leg's own money against
  the wrong job-end figure** (F116): `readSpend`'s `ledgerUsd` now reads
  `job-end.engagementSpentUsd` (this leg's spend) when a spine carries one, falling back to
  `job-end.spentUsd` only for a cold run — `spentUsd` on a resumed job-end is a CHAIN total,
  not this spine's own spend. `chainUsd`/`priorUsd` are exposed as new, honest fields and never
  folded into `accountedUsd`/`ledgerUsd`/`spendUsd`.

## [0.13.0] — 2026-08-23

### Fixed (2026-08-23 — the release round: a pointer that lied, a close with no home, a rule that charged for its own refusal)

- **The pointer no longer lies about a file emptied since it was read.** `src/readshim.js`'s
  pointer branch tested `start >= total` alone, so `0 >= 0` held with **no ledger entry at all** —
  the first read of an empty file and a re-read of a file TRUNCATED TO EMPTY since delivery were
  indistinguishable, and both answered "you already hold all 0 bytes". A worker would have gone on
  believing in content that was gone. The guard now requires a ledger entry whose hash still
  matches. This is precisely the untruthful-pointer class the module exists to prevent, found
  inside the module built to prevent it, and reproduced live before the fix.
- **`judge-round` carries its rate provenance.** The judged floor made it the first spend a CLOSE
  has ever had, and `src/ledger.js` documented the write side as forwarding `rateSource` onto it —
  but the emit never spread the field, so every judge round would have read UNKNOWN forever. NOT
  rounded up: `src/kinds.js`'s `onJudgeCost` payload still does not carry the field, so it reads
  UNKNOWN today, and both the emit and the ledger header now say so plainly.
- **A torn spine line stops reading as exact spend.** `scripts/run-battery-readshim.mjs` marked
  unparseable lines `__corrupt` "never guessed at", then counted them, dropped them, and reported
  the row's spend as EXACT while `corruptLines` reached no readout. `spendComplete` now goes false
  when any line was unreadable (spend renders `>=`) and the audit prints the count per row.
- **G1's ceiling half is refused at $0 instead of after the drafter is paid.** `validatePlan` reds
  `read-blind` when a capped step grants `read` without the retrieval pair — but a step cannot
  grant what the SIGNED CEILING does not offer, so against a spec whose `tools` lack `recall`/`get`
  **every** draft red identically and the drafter was paid for each doomed cycle. `runPlan` now
  throws at the same $0 door as the arm guard, in the same class: an operator param-guard
  `TypeError`, never a model-output red — nothing the agent authored is wrong when the operator
  asks for a shim the signature cannot satisfy. Tighten-only; the only configuration it rejects
  already failed 100% of the time, just later and for money. `RETRIEVAL_PAIR` is now exported from
  `src/plan.js` rather than respelled, so the rule and its pre-flight cannot drift apart.

### Changed (2026-08-23)

- **The aurora close moved to a tree development cannot mutate** (`jobs/aurora-u-spawner-types.json`,
  F110). Its stages had pointed at a scratch worktree, which was removed during ordinary branch
  work — every stage silently became `node: cannot find module`. The home before that was a shared
  working checkout, where a close landing mid-edit dies as an instrument fault rather than a
  verdict. Neither is a home: a checkout is *supposed* to go dirty and a scratch worktree is
  *supposed* to be removable. **A close is the arbiter's instrument, so its host must have the
  arbiter's lifetime.** Now a worktree pinned at a release tag, never edited, with its own
  dependencies. Re-signing was required and given in-turn.

### Added (2026-08-18 — the read shim, flag-gated OFF)

- **`src/readshim.js` — a per-worker delivery ledger over the read tool**, off unless the new
  `readShim` flag is set on `runJob`/`runPlan`. A read over 24KB (`READ_SHIM_CAP`) delivers its
  next unseen slice plus a trusted steer at `ctx_recall`/`ctx_get`; a re-read of a file the
  worker holds WHOLE and unchanged returns a short pointer instead of the bytes; a re-read of
  a file it holds only PART of returns the next slice, never a pointer; any content change
  re-delivers from the start. Measured on a $0 replay of 1,844 real `shell_read` actions from
  143 archived gate audits: 48% of reads re-read unchanged bytes, and cap+pointer keyed on what
  was DELIVERED saved 65.6% of read payload with **zero** untruthful responses — where the
  naive path+hash key saved 8.2 points more by telling **250 lies**, median 73,348 bytes hidden
  each (BA-17 read-blinding, reproduced).
- **G1 at the validation gate (`read-blind`)**: under the shim, a plan step granting `read` must
  also grant `recall` and `get`. Capping a worker with no retrieval verb is BA-17 on purpose —
  the cap is what makes the pair mandatory. Stated in the drafting prompt as well as enforced
  (the mailbox precedent).
- **One flag, four ARMS, default OFF** (the `layerRoot` precedent, F41). `readShim` names which
  levers run, one value per row of the frozen Phase 2 pre-registration: `false` = A0 (off),
  `'cap'` = A1 (cap + pointer + next-unseen-slice + G1), `'diff'` = A2 (the diff lever alone — no
  cap, no pointer, no G1), `true` = A3 (every lever). The two booleans mean exactly what they
  meant before the arms existed, so nothing written against them changed meaning. With the shim
  off every observable — validator reds, persona, delivered bytes — is byte-identical to the
  pre-shim run: the frozen A0 arm has to be exactly today, and a guard firing under a disabled
  shim would make the baseline a treatment arm. Each arm's persona line describes only the
  machinery actually installed (A2 is never told about a 24KB limit that is not in force). An
  unrecognised value THROWS at the entry (`readShimArm`) rather than coercing into a truthy
  shim — a mis-spelled arm would run one treatment under another's label and be invisible in the
  results afterwards. The default-flip is not in this change: it waits on a paid contrast.
- **A stale `ctx_get` pointer serves the requested line range from disk** (2026-08-19), under a
  CAPPING arm only. The cap's own strategy line steers a capped worker at `ctx_recall` →
  `ctx_get` for a whole function; `ctx_get` is content-hash gated and throws `StalePointerError`
  the moment the file changed after indexing — which is the normal case for a worker that just
  EDITED the file it is working on. Measured on the A1 arm's three green runs: 10 `ctx_get`
  calls, 5 stale, 0 bytes each, every one a just-written file. A paid round returning nothing,
  down a path the cap itself chose. The serve hands back the requested 0-based inclusive line
  range read fresh from disk, under TRUSTED framing that says the pointer was stale, that the
  range may now hold DIFFERENT code than the symbol asked for, which lines arrived, and that
  nothing was recorded as delivered. litectx refuses to slice a drifted range itself because an
  UNLABELLED slice can silently be another symbol's body — the label is what makes it legal.
  Detection is on the exported `StalePointerError` CLASS, never on message prose. A vanished
  file or a range now entirely past the end is a refusal RESULT naming what happened, never a
  throw. It **never touches the delivery ledger**: a slice is not the file, and a ledger that
  recorded one would answer the next read with "you already have it" to a worker holding 90
  lines of 900 — the untruthful-pointer failure the shim exists to prevent. The cost of that is
  a later `shell_read` may re-deliver bytes the serve already showed; the shim over-delivers
  rather than lies. A0 and A2 are untouched: with no capping arm the hook is not wired and
  `ctx_get`'s contract is byte-identical.
- On the native surface the shim REPLACES the `NATIVE_READ_CAP` wrapper rather than layering over
  it (both bound the same seam at the same 24KB, and a shim outside the native wrapper would
  ledger already-truncated text as a whole file — the exact lie it exists to prevent). L2
  (diff-on-change) is deliberately not built: it never fired on the real corpus.

## [0.12.0] — 2026-08-23

### Added (N4 slice 2 — the softgreen rung: a close that JUDGES, and a signer who has the last word)

- **The judged floor is real: LOCATE + DECIDE (`src/judged.js`).** A judge (haiku-4.5, pinned —
  never a step knob) extracts FACTS from the real artifact with quotes; an arbiter-owned `decide()`
  renders pass/fail from a signed rubric card; *unsure* is a red, never a pass. The judge never
  renders a verdict, so the rubric-is-self-consistency gotcha stays closed. Wired as the
  `judged-floor` close kind — metered from the run's own wallet, `offer:false` by law, and skipping
  the seed-verdict read (its bar comes from calibration instead).
- **`soft-green` is ADMITTED as a verdict class** — the class-scoped question set, the inherited
  green guard battery (hamr: *"battery ties with job type"*), the class-scoped kind menu, and the
  promise rule: composition stays ≤ the picked class, and exceeding it is an honest red rather than
  a silent up- or downgrade.
- **The signer's two artifacts are AUTHORED and enumerated in the hash** (`src/cardauthor.js`): the
  rubric card comes from Q6 and the calibration set from Q7, both handed to the compiler verbatim,
  both SHOWN to the signer (D5 shown-and-fixed), and what the signer fixed is what is stored —
  `source: 'proposal'` says *nobody changed this*, which is a different fact from *a person read it
  and changed nothing*.
- **The calibration gate — ten graded truths and five resisted lies buy a signature**
  (`src/calibrate.js`, gate 4 of `prepareSigning`). The whole pipe grades the signer's own ten cases
  and faces a 5-artifact injection battery adapted to the locate axis; the floor is **10/10 with
  itemized reds** (hamr, 2026-08-18) and all-or-nothing on both halves. The $0 legality check runs
  first and buys no calls. A dead judge is a CASUALTY under the transport's name, never a reading of
  the operator's rubric.
- **Quarantine: a judged green earns no learning credit until an `accept` releases it.** Minted
  soft-green bridge rows are held at mint, the release is forward-only, a rerun re-quarantines, and
  a held entry is never offered by selection — so a soft-green pass cannot feed N3 before the judged
  floor is proven.
- **The review door — every run ends at the signer's three doors** (`accept` / `rerun` / `pause`).
  The door records a DISPOSITION and never touches the loop's own verdict (hamr: *"it's important
  not to change the loop self verdict"*): `runPlan` returns `green`/`already-green` exactly as
  before. It opens at all three green sites (precheck `already-green`, the outer close, and the fix
  loop's green). **Soft-green always** (`REVIEW_DOOR_CLASSES`), **green opt-in** via `reviewDoor:
  true` / `--review-door` — the flag wins in both directions and is never inferred. An `accept`
  re-runs the close's MECHANICAL stages (never a judged floor, never a person): a door keeps for 60
  days and nothing freezes a tree.

- **The judge tier joins the SIGNATURE — a bump flips the hash and the stage refuses the
  mismatch** (`649d8a5`). `JUDGE_MODEL`'s docstring has always said a judge-model bump forces a
  full recalibration, and nothing detected one: `closeDecl.calibration` stored only its `cases`,
  so the tier that graded them sat OUTSIDE the signed bytes, a bump flipped no hash, and the
  judged stage never compared the model it was about to buy against the model the signer's set
  was graded by. A rule with no wired detector is prose (F45). The tier now lives beside the
  cases as **`calibration.judgeModel`** (`CALIBRATION_FIELDS` in `src/declaredclose.js`
  enumerates a stored set as exactly those two and nothing else), written by
  `foldJudgedArtifacts` from the PIN itself rather than from anything a caller may name — and
  because it is inside the spec, `jobSpecHash` covers it by construction: bump the constant,
  every signed judged spec hashes differently, the signature dies, and the re-sign is what
  re-runs the calibration gate. `validateCloseDecl` REQUIRES it on any stored set (a set nobody
  can attribute to a tier is a floor nobody can tell apart from a bumped one).
  `declaredStages` carries the close-level fact onto the judged stage as
  `calibrationJudgeModel` — the same seam, and for the same reason, that already stamps
  `offer: false` — and it carries it from the SIGNED bytes, so a stage can never name a tier the
  signature does not. `runJudgedFloor` then refuses to grade on a mismatch, naming both models
  and the two things that fix it (*re-sign* and *recalibrate*), under the same `FAILED` fault the
  absent judge seam already stops on: nothing is broken, something was never re-done. An ABSENT
  stamp is deliberately NOT a runtime stop — a signed spec cannot reach a run without a
  calibration (the signing gate) or without a model on it (the spec gate), so the only runtime
  question is WHICH model. No signed spec on disk moves: `jobs/*.json` carries zero
  `judged-floor` stages today.
- **The U runner mints the row its review door promises to release** (`e01d0af`). The door tells
  a person that `accept` *"releases this run's learning credit"*; for every run
  `scripts/run-u.mjs` has driven that sentence was false by construction — a cold green wrote a
  standalone `bridge-<job>-<runid>.json` FILE and never a registry ROW, so
  `--registry --workflow --decide accept` reached `recordDoor`, found no green row for the runid
  and died `no-row-for-run`. The held credit could be described and never released. **STORAGE
  ONLY:** nothing here selects, promotes or reuses a bridge — that rung stays parked on
  `layer-3-reuse` (F88) — and exactly one thing reads the row back, the door. `writeGreenRow` is
  `runReuse`'s own cold-leg green write LIFTED out of its closure unchanged (the
  fork-on-a-different-close-shape rule, both collision refusals, the `appendGreen` leg), so the
  two runners mint a green through ONE spelling; a second spelling of what a green writes is the
  two-transforms class applied to the ledger itself. **`writeRunGreenRow`** (newly exported) is
  the U runner's terminal policy on top of it, and every guard is a NAMED refusal rather than a
  silence: no `--registry` (`no-registry`), an already-green run (`green-predates-run` — accept
  confirms a verdict, it never mints one), a green with no executed plan (`no-plan-executed`), a
  class whose credit is not held (`credit-not-held` — `green`-class runs mint nothing here,
  which is what this runner has always done), and a spine leak blocks the row exactly as it
  already blocks the bridge file. The row is born HELD because `greenParts` reads the SIGNED
  class off the record — nothing new sets a flag — and `applyDoorDecision` releases it through
  the path that already existed. `src/index.js`'s claim that `runReuse` is the only registry
  writer is CORRECTED rather than left standing.
### Fixed

- **F102 — a pending human decision now survives a wall-halt → resume** (`a6f62c9`). Two records
  answering two different questions: `human-decision` (the door, the words, and by whom, with
  `source: 'operator'|'checkpoint'` and the moment the PERSON spoke) and `human-decision-spent`
  (what actually bought it). The spend marker fires on the **WORK** — a fix round bought, an accept
  that greened, a pause honoured — **not on the fix loop opening**, which is precisely the shape of
  the incident (`iterationsUsed: 0`). A resume carrying one re-enters the fix loop through the same
  seam a fresh answer uses; the ask is never re-rendered. Two answers to one question are REFUSED
  (`hitl-decision-red` naming what is held), never merged.
- **F103 — a rerun buys its own clock** (`a6f62c9`). Two counters that never do each other's job:
  CHAIN (`chainWallMs`/`chainSpentUsd`, `job-end.spentUsd`) is every leg added up and is what the
  halt readout reports; ENGAGEMENT (`priorElapsedMs`, `job-end.engagementSpentUsd`) is what bounds
  THIS leg. Money is deliberately not symmetric — the signed budget stays the CHAIN's ceiling,
  because a refilled wallet is the failure F45 measured. W-2 is untouched where it was designed for:
  an ordinary resume folds exactly as it always has, and so does an `accept`.
- **F106 (HIGH, review) — the calibration gate now meets the one ceiling** (`0ae7693`). The run's
  third and largest paid seam (up to 10 locate calls plus the 5-artifact battery, each under its own
  retry ladder) ran with no bound while the scout and the declaration loop were both stopped by
  `run-author --budget` — the advertised budget and the enforced budget were two different numbers.
  `prepareSigning`/`calibrationGate` take `ceilingUsd` + `priorCalls`, a cost book absorbs prior
  spend so the gate reads the REMAINING balance, `capStop` is asked before each paid call inside the
  pipe (retries included), and a ceiling stop returns as an operator refusal naming money
  (`cap-halt` / `pricing-red`) — never a casualty, and never a part-graded set presented as graded.
- **A review door's rerun is a fresh engagement too** (`0ae7693`): `resolveHumanRuling` takes
  `doorRerun` as a third input, OR'd and never merged, so *"is this leg a fresh engagement"* keeps
  ONE spelling and a door-rerun leg cannot inherit the rejected leg's wall.
- **`scripts/run-u.mjs` wires `judgeProvider`** (pinned to the judge model, never a step knob) — a
  live soft-green run no longer instrument-stops at the judged stage.
- **Two mutation-blind gaps in `src/kinds.js` covered by tests** (found by the same review).

- **The medium whole-branch code review's five findings** (`e0c87d3`). An absent `job-end` in
  `scripts/run-u.mjs` (a crash between the door record and `job-end`, or a legacy spine) no
  longer launders into an exact complete `$0` that folds into the rerun ceiling — unknown is
  reported unknown (F6), regression test watched failing first. One name per kind and per code:
  the `'judged-floor'` literal at 7 sites becomes **`JUDGED_FLOOR_KIND`** (`src/kinds.js`,
  exported) and the `'quarantined'` code at 3 sites becomes **`QUARANTINED_CODE`**
  (`src/bridges.js` — deliberately not `reuse.js`, which would cycle reuse ↔ selection). One
  `threeDoors()` builder replaces the copy-pasted door lines in `scripts/u-readout.mjs` (output
  byte-identical against HEAD), and a `changedEvidence()` helper in `src/planrun.js` replaces
  the duplicated evidence block and the double `verdictType` default, with `doorOpens`'
  signature untouched. Two findings were ESCALATED rather than decided — the judge-model bump
  with no detector, and the U runner's door promising to release credit it never minted — and
  both are the `1A`/`2B` entries above.
- **The tail review's six findings over `1A`+`2B`** (`493b2ce`). The door PREVIEW path now
  checks row-EXISTS before promising a credit release, and its printed commands carry
  `--registry`/`--workflow` forward — the `e01d0af` fix had landed at the end-of-run readout and
  not at this sibling site, so the operator's next invocation would have rediscovered
  `no-row-for-run` one hop later. The registry row records **`rounds` + `roundsComplete`**: a
  resume leg writes a fresh spine and the halted leg's restart record declares money and wall
  but never rounds, so on a resume that count is a FLOOR and now says so the way the money
  beside it already does (F6). A NAMED `--registry` that attempted no row prints the reason
  rather than staying silent. The two near-identical record builders in `src/reuse.js`
  consolidate into `commitWrite`, and the duplicated `worker-round` scan is hoisted to one
  spelling.
- **The release gate's two findings** (`a5a4731`). `docs/UPSTREAM-ASKS.md`'s BA-21 carries a
  dated CORRECTION note: the retracted 2.0–2.5× figure was a clipipe-surface number (F48 — a
  provider-billed surface that never pools with `anthropic-api`), and the measured API-side
  numbers are ~5.7% / 1.586×; the acceptance criteria are unaffected. In `src/judged.js`, two
  literal NUL bytes inside composite-key template strings are spelled `\x00` — byte-identical
  at runtime, but the literal made `grep`/`file` treat the source as binary (the documented git
  binary-detector trap).

### Docs (2026-08-23)

- **`docs/FINDINGS.md`: F102 and F103 move from NOT FIXED / NOT BUILT to FIXED**, each cited to
  the commit that did it — `a6f62c9` for both, plus `0ae7693` for F103's extension (the review
  door's rerun as `resolveHumanRuling`'s third input, OR'd and never merged). **F106 is minted**
  from the 3-lens review's HIGH: F45's class in a money coat with the direction reversed — the
  ENFORCED number was the looser one, which is the failure that leaves a bill instead of a red
  (`cce3ce5`).
- **PRD Addendum v1.76** (this release): the three doors restated, the green-class review door
  kept OPT-IN, rerun named as *not a replay*, the `1A`+`2B` escalations ruled, and the one
  remaining door hole named and left deliberately.
- **`bareloop.context.md`**: the judge-tier paragraph rewritten from DEFERRED to the live
  detector it now describes.

## [0.11.0] — 2026-08-18

### Changed (2026-08-18 — the review door's third button)

- **The three doors are `accept` / `rerun` / `pause`; `cancel` is DELETED as a concept.** hamr:
  *"what's the point of cancel anyways? pause can resume — that would be more honest"* and
  *"rerun implies I don't like it, go again"*. A `pause` answer runs nothing, spends nothing,
  buys no worker round, never opens the fix loop and does NOT consume the one-shot rerun
  allowance: it mints the ordinary `hitl-pause` checkpoint with an explicit
  `humanDecision: 'pause'` and leaves the run resumable from the start of its last step. An
  unresumed pause simply expires under the existing 60-day `PAUSE_TTL_MS` — **that expiry is
  what cancel used to be**, without forcing a permanent decision. `HUMAN_DECISIONS` is the
  enumerated set the surface derives from, so `cancel` is now inexpressible rather than
  rejected after the fact; `hitl-decision-red` still refuses any word that is not a door.
- **`hitl-cancel` is no longer mintable and the constant is gone** (removed from
  `src/declaredclose.js` and the package exports). The ledger keeps the bare string in its
  excluded-escalation set — the `gate-red` precedent — so a spine written before this change
  still reads as governance rather than as a counted capability gap; no spine on disk carries
  it (the door never fired live), so that entry is forward compatibility, not bookkeeping.
- **A human checkpoint row is classed `checkpoint`, not `casualty`** (`src/reuse.js`, both the
  live try loop and the resume reconstruction). A casualty is a run that died; a checkpoint is
  a run that is waiting on a person with nothing lost — every other reader already treated it
  that way, and the row was the last place the machinery mis-described itself.
- **Runner surface (`scripts/` never ships):** `scripts/run-u.mjs --decide pause` answers the
  door and launches nothing at all — it prints the decision, names the TTL and the ORIGINAL
  runid, and exits having spent nothing. Deliberate: the runner writes one spine per leg, and a
  leg that returns before drafting emits no `plan-accepted` and no `step-end`, so launching a
  run to say "not now" would mint a runid whose own checkpoint is empty and re-pay for finished
  steps on the next resume. Door rendering (`scripts/u-readout.mjs`) and the escalation
  passthrough (`src/ralph.js`) carry the new third door.
- **Docs:** dated addendum on `docs/02-features/2026-08-17-softgreen-review-door-design.md`
  (closed sections untouched), **PRD Addendum v1.72**, README's *"You have the last word"*,
  `bareloop.context.md`'s terminal/decision surface, and `docs/01-product/LAYERS.md`.

### Docs (2026-08-17 — decisions only; NO code changed, and no build is authorized)

- **New design record `docs/02-features/2026-08-17-softgreen-review-door-design.md`, and PRD
  Addendum v1.71: `hitl` is RETIRED as a verdict class, its pause becomes the REVIEW DOOR at
  the end of EVERY run, and `soft-green` becomes the forward path.** The hitl slice below FIRED
  live first and worked — the first hitl pause in programme history, 64 strict errors to 0, the
  authored guard catching the cheat genre twice, evidence package and three doors and a stopped
  clock (F105). hamr then retired the class for what it asks of a composer and of a person:
  *"checkers are subjective human experience that they should grade for"*, and *"it's hard to
  apply deterministic flow on a probabilistic throughput"*. **The machinery is re-homed, not
  deleted.** The door never changes the loop's own verdict (*"it's important not to change the
  loop self verdict"*): a green stays green in the ledger and the door records a disposition —
  `accept` (and, on soft-green, the release of quarantined learning credit), `rerun` (the text
  IS the gap), `cancel` (*"the verdict stands, but I'm not taking the merchandise"*). A rerun is
  a **FRESH ENGAGEMENT** with its own money and time and two side-by-side counters, and **any**
  wall or halt now records full state — time, money, strikes, notes/progress and any pending
  human decision. `soft-green` gets a `judged-floor` kind on the LOCATE+DECIDE pattern (the
  judge extracts facts with quotes from the real artifact; an arbiter-owned `decide()` renders
  pass/fail; unsure = red), behind a signed rubric card (Q6) and a signed calibration set (Q7)
  the whole pipe must grade correctly before the close is signable. **Nothing is built.**
- **F102, F103, F104 and F105 in `docs/FINDINGS.md`**, each grounded in today's spines under
  `bareloop-patients/litectx-maintainer-bareloop/`: a pending rerun decision does not survive a
  wall-halt → resume (two byte-identical pause records — the human paid the same decision
  twice); the wall folds across legs, so a decide-time rerun inherited 87 seconds; the
  catalogue cannot count documentation, so a composer measured a typecheck PROXY instead —
  which is what retired the class; and the positive record of everything the first live hitl
  loop proved, including that rerun DELIVERY works and rerun CONVERSION is still unproven-live.
- **`docs/01-product/LAYERS.md`** gains the review door, the two-verdict table and the next
  rung; the **2026-08-13 N4 build record** (closed) gains a dated addendum pointing forward;
  **README** and **`bareloop.context.md`** carry the direction change, the contract still
  describing what the code on this branch actually does today.

### Added

- **N4 slice 1 — the `hitl` verdict class is ADMITTED, and the run PAUSES for a person.** A job
  whose *done* needs someone to say so now runs through the same signed spec, the same
  agent-authored plan and the same arbiter as a green job. The refusal was never one flag, so
  every coupled site moved together: `LOCKED_VERDICTS` / `LOCKED_CLASSES` drop it,
  `DECLARED_CLOSE_CLASSES` widens to `['hard','hitl']`, the class battery is the GREEN mechanical
  battery inherited verbatim (hamr's OPEN-1 ruling: nothing a human stage cannot see), and the
  interview gains a hitl question set (the green questions byte for byte, plus the one thing
  they cannot supply — the question the signer actually answers). **`soft-green` stays
  declared-but-locked**: its judged floor is slice 2, and a wobbly ruler must mint nothing.
- **`human-confirms` goes live as the one kind that measures nothing.** Its whole parameter
  surface is `ask`; it cannot spawn, is never env-capable, is `offer: false` BY LAW (a
  declaration that offers one is a validation red, and the arbiter's own bridge stamps the law
  onto the stage the runner sees, so the agent can never compose `check-passes(<a person>)`), is
  at-most-once, and must be the LAST stage — first-red-wins would otherwise silently delete every
  mechanical stage behind it. It also SKIPS the seed-verdict read (ruling 8), and the skip is
  recorded as a row rather than taken in silence.
- **Three new terminals, minted rather than borrowed.** `hitl-pause` is a decision-ready
  CHECKPOINT carrying the evidence package (every mechanical stage's result, the close's own
  question, and what the run changed) — never a bare "approve?"; `hitl-cancel` is terminal with
  an explicit `gap: null`, no fix loop and no worker round; `hitl-decision-red` refuses a
  decision the run cannot act on (a fourth door, a `rerun` with empty text, or a decision handed
  to a close with no human stage) before anything is spent. All three are excluded from the
  ledger's escalation counting for their own stated reasons, and none demotes a bridge. The
  legacy `hitl-close` entry keeps its own meaning; nothing was renamed in passing.
- **The RETURN needs no new channel.** A resumed leg carrying the signer's `rerun` feeds their
  words through the same seam `post.gap` uses — same bound, same scrub — and the run continues
  under the folded wallet on an unbilled clock. The ruling is spent when the fix loop opens, so
  the next machine-clean tree pauses for a second review instead of converting one sentence
  forever, while a mechanical red in between is still converted normally.
- **New public exports**: `HUMAN_DECISIONS`, `SEED_EXEMPT_KINDS`, `normalizeHumanRuling`,
  `NEVER_OFFERED_KINDS`, `HUMAN_PAUSE`, `CHECKPOINT_OUTCOMES`, `PAUSE_TTL_MS`,
  `checkpointAgeGate`, `HITL_PAUSE`, `HITL_DECISION_RED`, `HUMAN_CHECKPOINTS`. The 60-day pause TTL and the
  canonical checkpoint list live in the LIBRARY (hamr's OPEN-2 ruling) so the exported bundle
  inherits them rather than every runner re-implementing them. The two terminal names are
  spelled ONCE, in `src/declaredclose.js` beside the `HUMAN_PAUSE` close-verdict word they
  translate, because four different readers key on them — the emitters (`src/planrun.js`), the
  ledger's excluded-escalation set, the resume reader (`src/reuse.js`) and the runner script —
  and hand-spelled copies of one terminal is how those readers come to disagree.
- **A registry guard that was only holding by accident**: an `already-green` terminal now mints
  no bridge version for a NAMED reason (`green-predates-run`) rather than because no plan
  happened to be on the spine — a hitl try that paused and came back with `accept` has its
  predecessor's plan in the very same try window.
- **An authoring run says what it is doing while it is still doing it — three REPORTING seams,
  `onPhase` / `onStage` / `onCall`.** The pipeline ran up to ~15 minutes between `author-start`
  and its result with nothing on the terminal or the spine — a real survey ladder, a real
  declaration ladder, and a real toolchain per close stage, all inside one await — and silence
  is byte-for-byte what a hang looks like, so the operator's only lever was to kill a run that
  might be working. The library REPORTS and the shell PRINTS, the same shape `runJob` → `runPlan`
  already has: `onPhase` fires at the composition's boundaries in `authorCloseForJob`
  (`src/authorjob.js`) and `authorClose` (`src/authorflow.js`) — `seed`, `scout`/`scout-done`,
  `listing`/`listing-done`, `author`, `author-call`, `seed-read`/`seed-read-done`; `onStage`
  (a new `Ctx` field in `src/kinds.js`) fires per seed-read stage, AFTER the stage lands, because
  only then is there a verdict to carry; `onCall` fires from inside each of the two metered
  recorders (`makeCostBook.add`, `runAuthorScout`'s `record`) rather than at the call sites, so a
  paid call cannot be metered without its report going out. **Nothing here is consulted and
  nothing decides**: `capStop` is still the one ceiling predicate, still asked between calls,
  still reading the same entries — and every callback defaults to a no-op, so every existing
  caller is byte-identical. Two deliberate omissions: `makeCostBook.absorb` does NOT fire
  `onCall` (those calls were already metered and reported by whoever made them, and reporting
  them twice would double the scout's spend in every reader downstream), and the `seed` phase is
  announced only on the path that actually reads one, because a phase line for work nobody did is
  the blind-instrument class one line wide. The renderer is `phaseLine` in
  `scripts/author-readout.mjs` (a readout no test can reach is a readout nothing checks); it
  prints WHAT is happening and never a fraction — a survey attempt has no progress and a suite
  stage finishes when it finishes — and an unmeasured `durationMs` prints as `unknown`, never as
  `0` (F6 in its time form). A phase the renderer does not know is printed rather than swallowed.

The runner half of the same slice landed beside it and is deliberately NOT in the tarball
(`scripts/` never ships): `scripts/run-u.mjs` gains `--decide accept|rerun|cancel` (+ `--text`)
on the existing `--approve <specHash>` signature, renders the pause's evidence package plus the
line-level diff, consumes `CHECKPOINT_OUTCOMES` and `checkpointAgeGate` instead of re-spelling
either, and prefers the run's own terminal over a stale watchdog record when folding the wall —
so a person's deciding time is never billed to it. What an adopter's own runner has to do is in
`bareloop.context.md`.

Beside it, `scripts/run-interview.mjs` — **the terminal interview, and the answer to hand-writing
an `answers.json`**, which is precisely the SWE tax this product exists to refuse. It asks the
LIBRARY's frozen questions ONE AT A TIME, **calls no model and costs $0**, and writes
`answers.json` (the shape `run-author.mjs` consumes) plus `specdraft.json` (the operator half — no
close and no `verdictType`, because those are what `run-author` authors). The draft is checked for
$0 by `validateJob`, the SAME validator that will judge the resolved spec, so a draft that cannot
become a spec says so before a provider is ever built. It then OFFERS to spawn the paid
`run-author.mjs` under its OWN `--budget` ceiling — **default NO** (`[y/N]`, the same lean the
pause's three doors take: the answer that costs nothing is the one you get by saying nothing), and
it prints the exact command either way. The two ceilings are kept apart out loud: `--budget` is
what the AUTHORING call may spend, `budgetUsd` is what the RUN may spend, signed into the spec.

And `scripts/run-u.mjs` gains a `litectx-maintainer` JOBS row — **N4's hitl PROVING job, dark
since the legacy `steps[]` deletion took its old spec's path with it**, back as a plan-flow job
with an AUTHORED close. `jobs/litectx-maintainer.json` **DOES NOT EXIST, and the row does not
create it**: the spec is authored live through `run-interview.mjs` → `run-author.mjs` and signed
by hamr, goal and answers included, and until it lands **the runner REFUSES BY NAME** — a row is
the runner's half of a job, never the signer's. The patient is a COPY at the convention this table
already uses, and the seed is that copy's own HEAD (litectx v0.32.0, `115213d`).

### Changed

- **Both suite pins move up a minor — `bare-agent ^0.35.0 → ^0.36.0`, `bareguard ^0.12.0 →
  ^0.13.0` — because on 0.x a caret locks the MINOR**, so the old pins admitted neither release
  and the bump is the only way to consume them. **bare-agent 0.36 delivers BA-20**, the
  productized decisive judge this queue reopened on: `judge` (verbatim request + one structured
  artifact → `honored`/`broke` with a mechanical `where`, truncated/unparseable responses as
  DISTINCT flagged outcomes excluded from graded denominators, composing **around** a provider
  and never inside the Loop), the calibration harness (`calibrate`, `CALIBRATION_CASES`,
  `INJECTION_BATTERY`, `constantHonored` — the negative control that lets the harness fail), and
  the pure `judgeToAnnotation` mapping into bareguard's shipped fact envelope. **bareguard
  0.13.0** is the companion hardening: `gate.annotate` now REJECTS malformed facts into distinct
  `annotate_malformed` rows instead of normalizing them into silently-`honored` ones, `verdict`
  goes through the audit redactor (it was written RAW — a real secret-leak fix), `meta`'s
  1000-byte bound became a decoupled copy, and `__proto__` keys are dropped at every depth.
  **That behaviour change is zero-cost to bareloop today**: it imports only `Gate` and `redact`
  and has **no `gate.annotate` call site** at all. `npm ls` resolves `bare-agent@0.36.1` +
  `bareguard@0.13.0`, deduped to one shared copy, and **full fresh gates are green against the
  installed versions** — `npm test` 1569/1569 exit 0, `typecheck` clean, `build:types` clean.
  **The judge is NOT consumed here**: its consumer is the N4 (soft-green) rung, so wiring it into
  a `judged` close stage and executing BA-20's acceptance criteria live (running `calibrate`
  against the frozen floor and naming the hash it graded) are deferred to N4's opening — a
  verified delivery, not a verified acceptance.

- **The interview loses its repo question and widens its scope question — hamr drove the terminal
  himself and ruled on the wording (2026-08-15).** `GREEN_QUESTIONS` drops *"Is there a code repo I
  can look at? Where?"*: the repository is already MANDATORY STRUCTURED input (`runInterview`'s
  `repoPath`, taken from `--patient`, without which nothing starts), so asking a person to re-type
  a path the machine is holding is the SWE tax this product exists to refuse — and it invites a
  second, drifting answer for one fact (hamr's own live answer was *"Yes — the patient itself."*).
  Question 2 gains the other half of the same decision — *"…And which files should the work read or
  draw from (they stay untouched)?"* The sets **renumber contiguously from 1**, so the green set is
  five questions and hitl's signer-ask is now **6**, not 7. Nothing hardcodes a count: `run-author`,
  `run-interview` and the suite all read `requiredAnswersFor(cls)`. **Adopter note: an
  `answers.json` written before this change is SILENTLY MISREAD** — its key `6` was the repo answer
  and now reads as hitl's signer-ask, and its key `7` is dropped as unasked. Re-run the interview
  (it is $0 and calls no model) rather than hand-editing.
- **The interview's own prose stops citing finding numbers and says the mechanics out loud.** The
  goal prompt no longer prints *"F87"* at a person who has never read the findings — the rule is
  unchanged and the price is now named as a price. The fence prompt says what a fence IS (writable
  files, everything else read-only), that patterns are repo-root-relative, and that absolute paths
  are refused because the run works on a copy. The multi-line hint spells the keystroke: *press
  Enter on an empty line, i.e. Enter twice*.
- **Suspended minutes stop charging a signed wall — the run clock is MONOTONIC** (hamr's ruling,
  2026-08-15: *"if computer suspended, time shouldn't count."*). `createClock`'s default source
  moves from `Date.now` — CLOCK_REALTIME, which counts every minute the machine was asleep — to
  `performance.now`, which reads libuv's `uv_hrtime` and so CLOCK_MONOTONIC, which per
  `clock_gettime(2)` *"does not count time that the system is suspended"*. That was not
  hypothetical: an s2idle suspend landing mid-run charged **45 phantom minutes against a
  45-minute wall**, and the same exposure covers an NTP step or a hand-set date. Nothing corrects
  for a suspend after the fact; the reading simply never includes one. **The epoch change is safe
  by construction**: every use of `now()` in `src/clock.js` is RELATIVE (`now() - startedAt`) and
  no value derived from this clock is ever published as a calendar timestamp — `report()` carries
  durations only, and the `at:`/`ts:` stamps a run writes come from their own `Date.now` seams in
  `src/reuse.js`, which stay calendar-correct on purpose. `now` is still injectable, which is what
  every clock test drives. Three runJob-level wall tests mocked `Date` because that is the only
  seam `runJob` exposes, and the monotonic source made them BLIND — they redded `provider-red` /
  `plan-red` instead of `wall-halt`, which is the failing-first evidence that the mock was
  load-bearing; they now go through one shared helper (`tests/helpers.js`) that pins
  `performance.now` to the mocked `Date` and restores it after. **KNOWN LIMITATION, recorded
  rather than fixed** (PRD Addendum v1.67, hamr: *"leave it and mark it in prd as possible known
  limitations"*): the OUTSIDE watchdog still measures silence in CALENDAR time, so a long suspend
  can still read to it as a stall. The half that charges money is fixed; the half that reads
  silence is not.
- **`scripts/run-u.mjs` PRINTS the sleep-inhibitor launch line** the way `scripts/run-reuse.mjs`
  has since F72, instead of carrying it as a comment — a rule nobody reads at the moment they
  launch (and like every runner change here, `scripts/` never ships in the tarball). A suspend
  freezes EVERY guard: the outside watchdog is a POLLER, so it cannot observe — let alone kill — a
  run whose machine is asleep, and after the monotonic clock above the run's own wall does not
  count those minutes either. A suspended run is therefore simply UNWATCHED for as long as it
  sleeps, and the launch banner is the last moment the operator can still do something about it.
  The printed line is `systemd-inhibit --what=idle:sleep --why="bareloop u run" env …`, with `env`
  before the key assignment on purpose: `systemd-inhibit` execs a COMMAND, and a bare `VAR=value`
  prefix is shell syntax it would try to run as one — the key still rides an env assignment and
  never argv. A pause with no ruling prints the line prefixed to NONE of its three doors, because
  prefixing one would quietly recommend it and this surface's lean runs the other way.
- **The hitl terminals get one canonical spelling, and the pause screen gets one renderer**
  (`/code-review medium`, findings 2 and 3). The terminal names were hand-spelled string
  literals at every reader: 9 sites in `src/planrun.js`, the ledger's `EXCLUDED_ESCALATIONS`
  set, `src/reuse.js`, the `src/index.js` re-export and 7 sites in `scripts/run-u.mjs`. They now
  all import the constants exported from `src/declaredclose.js` (the `hitl-cancel` constant
  introduced with them is gone again — see the review-door entry above). Beside it,
  `printPauseEvidence()` in `scripts/run-u.mjs` becomes the SINGLE assembly point for both pause
  screens — the resume preview and the fresh-pause terminal — so the fallback rule cannot drift
  between them: with a pause record the package is the close's own ask plus the diff of what
  changed; without one it says so plainly, rather than rendering the bare "approve?" that ruling
  2 forbids. Finding 1 — `runReuse` classing a `hitl-pause` as a casualty and buying another try
  — was parked as arbiter territory when this bullet was first written, and has since been FIXED
  on this same branch: `d183c95` gave the checkpoint its hard stop (`hardStop` reads
  `HUMAN_CHECKPOINTS` before the retry table, so the loop hands the run back rather than re-asking
  a question already put to someone who has not answered), and `4e0ab94` gave the ROW its own
  `checkpoint` class, so the machinery no longer mis-describes a waiting run as one that died.

### Fixed

- **`--lang` given with no value no longer poisons the command the interview prints.** `arg()`
  returns the EMPTY STRING for a flag typed with nothing after it and `?? 'js'` passes an empty
  string straight through, so the printed next-step command collapsed to `--lang  --budget 2.5` —
  copy-paste it and `run-author` reads the word `--budget` as its language. Both scripts now stop
  LOUD on a present-but-empty `--lang` (an ABSENT flag still takes the default, the same rule the
  money ceilings are parsed by).
- **A crashed authoring run left one line and no body — `scripts/run-author.mjs`'s spine now says
  it died.** A real run's `author-<runid>.jsonl` held exactly ONE line, `author-start`, and
  stopped: the paid pipeline threw, the error reached the operator's terminal as an unhandled
  rejection, and the spine's record of the run was **byte-for-byte what a run still IN FLIGHT
  looks like**. A log that cannot tell a death from a hang is not a record of either — which is
  why this is a fix to the record and not a new feature, even though the mechanism is new
  records. The fallible span — from just after `author-start` through the end of the main flow, a
  real scout, a real model call and a real toolchain per close stage — is now ONE try/catch, and
  nothing above it is inside, deliberately: the argv/config `die()` paths run before the spine
  file exists, and a crash record with no spine to land in is a record nobody can read (those
  still stop loud on stderr and 2). **The catch RETRIES NOTHING and SWALLOWS NOTHING**: the whole
  error reaches stderr FIRST and verbatim — before the two writes that could themselves fail,
  because a diagnosis that only arrives if the disk is writable has a dependency nobody asked for
  — and only then is it written down as `author-crash` plus `author-end {outcome:'crashed'}`.
  `crashRecord` lives in `scripts/author-readout.mjs`, where the runner's other
  untestable-in-place rules live: `name`/`message`/`code` go through `redactSecrets`, and the
  STACK — the evidence, and the string most likely to quote a credential out of a URL or an env
  value into a file that outlives the run — goes through `scrubRaw`, the ONE persist boundary,
  which redacts over the same `SECRET_PATTERNS` inventory the validator reds on and bounds it with
  the bound announcing its own size (F28). One level of `cause`, no chain-walking. A non-Error
  throw is recorded honestly rather than coerced into an Error shape. The detail is said ONCE, on
  the crash record; `author-end` carries only the outcome, because two hand-spelled copies of one
  fact are two instruments that can disagree (this file already paid for that in the
  cap-halt/pricing-red type). The spine write is itself guarded — a crash handler that crashes
  destroys the report it was built to make (F70) — and a failed append says so out loud while the
  original error still stands. **NEW EXIT CODE 4**, distinct from 1 (a refusal or a failed gate),
  2 (operator/config) and 3 (a leak): a crash is none of those, and sharing a code with a refusal
  would file a bug as a result. The leak scan still OVERRIDES a 4 deliberately — a written secret
  is the harder line, and the crash keeps both of its own louder channels. **No reader changes**:
  `classifyIncidents` (`src/ledger.js`) keys on event types it does not emit, so both new records
  fall through every branch and are simply not counted — uncounted, never miscounted, which is
  the fail-safe direction.
- **A KILLED authoring run kept losing 100% of its own money record — it now leaves a body, the
  way a crash does.** The crash catch above covers a THROW and never a SIGNAL, so a `^C` on a run
  that merely looked hung ended the process with the spine holding one line, `author-start`, and
  with the spend existing only inside the cost book, which dies with the process (F6/F12: a
  halted attempt's spend was invisible by 300×). `scripts/run-author.mjs` now handles `SIGINT`,
  `SIGTERM` and `SIGHUP` by emitting `author-killed {signal, phase, …cost}` plus
  `author-end {outcome:'killed'}` — `appendFileSync` inside `emit` is synchronous, so the record
  is on disk before the process goes — then removing its own listener and re-raising the signal,
  because the honest exit code for a signal death is 128+signo and any code set here would file a
  killed run under a name this runner's vocabulary already spends on something else. **SIGKILL is
  not covered and is not pretended otherwise**: it is uncatchable, and there is no handler to
  write for it. The killed report and the live running total read ONE list (`metered`) through
  `tallyCalls` — the same reader the library's own cost book uses — rather than a second
  hand-spelled accumulator, because this file has already paid once for a pair of instruments
  over one fact (the cap-halt/pricing-red type); `costUsd` rides as `null` when a call was
  unpriced, so the known half is reported as a `≥` floor instead of `?? 0` laundering unknown
  into $0. Both reporting seams are wrapped best-effort (`try/catch`) on purpose: progress
  reporting on a PAID run must never take down the work being paid for (F70), and the run's real
  records — `authored.json`, the crash catch, `author-end` — are all downstream and unaffected.
- **`scripts/run-interview.mjs` stops making an offer that can only be refused.** With no
  `ANTHROPIC_API_KEY` in the shell, `run-author.mjs` exits 2 at its own door before a spine
  exists, so the *"Run it now? [y/N]"* question had exactly one possible outcome and spent a
  person's attention on a choice they did not have. Unkeyed, the question is not asked at all and
  the closing line says which state it is in (*"Not offered — there is no key in this shell to
  run it with"*) rather than reporting a refusal typed on the operator's behalf. What is printed
  instead is what is actionable: the exact command, and one line saying to set the key in the
  shell from their own secret store — deliberately WITHOUT a specific incantation, because which
  store a person keeps a key in is theirs, and the one thing this script must never do is put a
  key anywhere a command line can be read from.
- **A run that landed its own terminal now dates its own stop (N4 surface §1.6).** The resumed
  leg's `deathAt` preferred the watchdog's kill record whenever one existed. That is right for a
  run that was KILLED — the process was alive, silently, right up to the signal, and billing only
  to its last emitted event under-reports the wall it really burnt — and wrong for a run that
  ENDED ITSELF. A `hitl-pause` is the second kind: a clean terminal a person may answer days
  later, and any record dated after it bills their deciding time to the run's wall. The POC
  measured the shape — a report 45 days after the pause put `RESUME_WALL_MS` at 0 and doomed the
  resumed leg before it opened, on a run that had barely started. So the preference order is not
  *"the later record wins"* but *"the run's own record wins when there is one"*: a spine carrying
  a `job-end` returns `null`, which hands `readResume` back its own documented default (the last
  event's timestamp, which for a clean terminal IS the terminal). The order moved out of
  `scripts/run-u.mjs` into `deathAtOf` (`scripts/u-readout.mjs`) so a test can reach it at all,
  with the killed-run case kept as the control, and an unreadable watchdog stamp reads as UNKNOWN
  rather than handing a `NaN` to a fold (F6).
- **A pause is a PHASE — the resume readout stops walking off the end of the plan (N4 #9).** hamr
  read `at step 2 of 1 "(unknown)"` on the first paused resume preview he drove. A pause happens
  AFTER the plan's steps, at the close's human stage, and the checkpoint a person actually meets
  reads `phase:'steps'` with every step green (the pause site emits no `outer-close` of its own),
  so the `at` line's step arithmetic ran past the plan and named an id nobody drafted. The same
  walk-off was reachable one terminal over with no person involved: a kill between the last
  `step-end` and the `outer-close` leaves exactly that shape and printed `step 3 of 2`. The
  rendering moves to `resumeAtLines` (`scripts/u-readout.mjs`, where a test can reach it) and
  holds one rule — a step count never exceeds the plan, and the phase is said in words: the human
  review, the close and its fix loop, the close after an exhausted plan, or a named next step.
  Rendering only; it decides nothing and bounds nothing.

## [0.10.0] — 2026-08-13

### Added

- **The close-AUTHORING pipeline gets a money ceiling** (`--budget`, `ceilingUsd`) — the lever
  parked at v0.9.0 as arbiter territory, approved by hamr. Until now the flow **metered** spend
  and nothing **bounded** it: the runner printed a total and no number anywhere could stop a
  call. It has **NO DEFAULT** — omitting it runs UNBOUNDED and the runner **prints that** before
  the provider is built, because a defaulted cap is a silent second ceiling (the `maxWallMs`
  precedent) and an unbounded run must be a visible operator choice. A malformed value is an
  error, never a silent fall back to unbounded. The ceiling **binds BETWEEN metered calls** —
  the survey's attempts and its F59 recovery round, and the declaration loop's author call,
  each revise, and each malformed-emission retry — because a cap that binds mid-call kills the
  row before it can be graded (F45). ONE number reaches BOTH paid seams, and spend already
  incurred folds in, so re-entering cannot silently widen it. **F6 keeps its own axis**: a
  null/unknown cost never counts as $0, so spend that cannot be *known* stops as `pricing-red`
  rather than passing silently — while known spend at or over the cap is `cap-halt` even when
  the total is unknown, since that breach is certain on the priced half alone. The stop is a
  governance stop, not an error: it names the cap and the spend, nothing retries, partial
  artifacts stay on disk, and it is DISTINCT from `artifact-red` and `provider-red`. A survey
  the ceiling stopped is named a money stop (`budgetStop`, typed cause `not-funded`, outside
  `SCOUT_RETRY_CAUSES`) instead of blaming a model that never spoke. One predicate, one
  spelling (`capStop`/`tallyCalls` in `src/text.js`, beside `priceOf` and for the same reason).

- **A resume may DERIVE `wall-halt` from a recorded `step-red`.** Only when that run's OWN
  spine shows the wall crossed BEFORE the terminal was minted — a derivation from the primary
  record, which never rewrites the recorded outcome and announces itself with a banner. The
  terminal's NAME is what gates resume (`readResume`'s `resumableOutcomes`, which the operator
  runner supplies as `cap-halt` / `wall-halt`), so a run mislabelled `step-red` past its own
  wall silently lost its resumability. **It is a PERMANENT read-side safety net, not a
  migration shim** (ruled 2026-08-13; the expiry question that was parked here is closed). The
  defect that minted the shape is fixed at source, but spines are append-only forever, so the
  population it protects can never shrink; it fires only on the run's own un-forgeable
  `wall-bounded` record, cannot rescue a `step-red` that has no wall record in front of it, and
  is a never-taken branch on a healthy spine.

### Changed

- **The two revise-loop tighten-only clamps get a detector.** `maxRevisions` and
  `structureRetries` have been clamped since `40672ae`, but nothing could *fail* if they
  stopped clamping: MEASURED, three mutations survived the whole suite — including deleting
  the `structureRetries` clamp outright, a straight revert of the fix that added it. The two
  existing tests pinned only the ceiling and the floor, and neither can fail when the clamp
  stops honouring values *between* them; the direction the rule exists to permit — the
  operator **lowering** a bound — was the untested one. Seven tests now cover the middle of
  both ranges, the non-numeric floor, and `Infinity` (a widening, which clamps to the ceiling,
  matching `runAuthorScout`'s own reading). The three floors are pinned as *deliberately
  different* (`SCOUT_ATTEMPTS` at 1, both revise axes at 0) so a later "harmonisation" has to
  argue with a test. No production behaviour changed — this is the detector the rule was
  missing (F45's class: a frozen rule without a wired detector is prose, not protection).

- **A stop past the wall never funds a replan draft, on ANY trigger.** W-2's *"no new step
  starts"* now covers the drafting call itself (hamr: *"it's a replan that is doomed to
  die"*), and the guard is trigger-agnostic rather than wired to one path. A declined grant is
  not consumed. With time left on the clock every one of these paths is byte-identical to
  before — pinned as a control.
- **The drafter is told its worker has no shell.** A replan wrote an action opening *"Run
  `npx tsc --strict --noEmit`…"*; `run` is locked out of `TOOL_MENU` permanently, so the
  worker obeyed as far as its verbs allowed — 25 reads and greps, zero edits, a whole step
  spent hunting six errors by hand, on a plan that validated clean. The no-shell law now sits
  in the DRAFTER prompt unconditionally, beside the exit-freedom law, with `read`/`grep`
  glossed as the worker's only eyes; the scout and worker prompts already carried it, and the
  one component that WRITES instructions did not. **A regex over action prose was explicitly
  refused** (F86's anti-precedent): the same sentence is legitimate in an operator's signed
  goal, so the instrument is a prompt register, never a matcher. F95.
- **The worker persona REGISTERS the arbiter's books instead of leaving them to be
  discovered.** `PERSONA_TOOLS` now names `gate-audit.jsonl`, `.smoke`, `.litectx` and the
  run's spine as always-denied — records of how the worker is judged, holding nothing about
  its task — beside the absolute-path law it is the twin of, so it renders for every worker on
  every grant (a `write`-only grant gets no component strategy paragraph at all and must still
  be told). **The fence is unchanged**: nothing widened, no book became readable. The only way
  to learn the rule was previously to spend rounds of a bounded attempt on it. F98.
- **Both signing surfaces show the GOAL and the judged stages as ONE reading.** F87's law is
  that the goal must state everything the close judges while NOTHING derives one from the
  other or checks them against each other — so the sole defence is the signer reading both
  halves at once, and neither surface offered it: `run-author` printed the declaration and
  never the goal, `run-u --approve` printed the goal and never the declaration. `run-u`'s gate
  now names every close stage (name + kind) under the goal, **for BOTH spec forms** — the
  pairing was first gated on `closeDecl`, so 10 of the 11 shipped specs (the command `close[]`
  form) still met the signer with a goal and none of the stages that judge it, the exact
  half-reading this entry claimed to end; `closeStagesOf(spec)` now renders either form, and a
  command stage prints `[command]` rather than the catalogue kind name `command-exit` it does
  not carry (spec hashes and exit codes byte-identical, proven live). `run-author`'s block moves to
  **`scripts/author-readout.mjs`** (`declarationLines(spec)`) and gains the goal above it,
  rendered from the RESOLVED spec — the bytes that get hashed. It moved because the block was
  otherwise reachable only after a paid scout and a paid model call, and a readout no test can
  reach is a readout nothing checks. An absent goal renders as ABSENT, never as a bare label.
  Still a READING and not a validator — comparing the two is the move F87 forbids.
- **README rewritten value-first** (hamr's framing, straight to `main`). The pitch now leads
  with the trust-but-verify lineage (the ralph loop, code machine MCP, and RLMs converged on
  the same principle), the three kinds of done (green / softgreen / hitl, one everyday
  example each), why the agent authors the workflow (forty-plus primitives — counted 51+
  across the suite's real surfaces — and no one recipe picked), and "build it once, keep it"
  (localhost UI, whole-workflow export with its self-healing harness). One `[WIP]` badge is
  the only status marker; all mechanics, layer tables, findings numbers and rung history
  moved out of the pitch — `bareloop.context.md` stays the contract, the README the pitch.
- **`step-stalled` joins the RESUMABLE halts** (hamr's go, 2026-08-13). A stall that trips with
  time left and only reaches the replan gate after the wall has expired kept its NAME — `run.js`
  keys the F44 spend floor on that exact outcome, and renaming it would report unknown spend as
  an exact total — but the name is also what `readResume` gates on, so keeping it cost the run
  its checkpoint. A `step-stalled` spine now previews as **RESUME**, folds the spend floor in as
  `>=$x`, and re-enters at the recorded branch and step. A pure widening of the resumable set:
  nothing else about the terminal moved, and `reuse.js`'s D4a path was checked unaffected.
- **The arbiter-book names get ONE home.** `gate-audit.jsonl`, `.smoke` and `.litectx` were
  spelled independently in `isArbiterBook`, in BOTH fence deny lists, in the `PERSONA_TOOLS`
  prose and in `run.js`'s smoke root — five sites, the exact drift class F98 had just paid for,
  with the prose copy unguardable by any test. `kinds.js` now exports
  `SMOKE_STORE`/`LITECTX_STORE`/`GATE_AUDIT_FILE`/`ARBITER_BOOK_STORES` and all five consume it.
  Purely mechanical and verified as such: the deny-list joins and the persona prose are
  **byte-identical** to the strings they replace, so no fence decision and no worker prompt
  changed, and there is no import cycle (`kinds.js` sits below `tools.js`/`run.js`).
  `tools.test.js`'s literal-spelling guard now asserts the fence consumes the constant — the
  drift it guarded is impossible by construction.

### Fixed

- **A time-stop is NAMED a time-stop — W-2 closes over the sibling terminals.** The ruling
  (*"when time is up, keep the grade we already have and stop"*) was implemented on the
  cap-halt path and not on the variance path: one run minted `step-red` **9.9 seconds past its
  own wall**, having recorded the crossing in its own spine 5.6 seconds earlier. Now **every
  variance and cap-halt terminal re-reads the clock before minting**, through ONE shared
  `wallHaltTerminal` emission site — one site, one spelling —
  and the ladder's cap-halt past the wall is a `wall-halt`. **`step-stalled` is pinned OUT of
  the class by test:** `run.js` keys `spendComplete:false` on that exact outcome name because
  an abandoned-and-reissued call may already be billed, and relabelling it would report a
  floor as an exact total (F6 in a self-heal coat). **With both allowances exhausted the MONEY
  cut is reported** (`cap-halt` wins over `wall-halt`) — hamr: *"understood"*; recorded so the
  choice stays visible. F96 / PRD v1.59.
- **A declared `count-not-worse` red gap carries the LINES it counted, not just how many.**
  `"8 match(es)"` with no file, no line and no error code is a number with nowhere to open —
  F28's rule (*the close's output format is part of the contract*) recurring one rung later
  inside the authored-close executor, with the `gapKeep` machinery it needed sitting in the
  same file. `parseValue` now returns `matched`: the **KEPT** lines only — those that survived
  the scope filter and reached aggregation, so a scope-DROPPED line is never named and the
  worker is never aimed outside its own population (F84). The harvest is **per-term**, not
  global: each term's kept lines nest under that term's own breakdown row — the one place its
  `+n`/`-n` already prints — a `first` aggregate echoes only the one line it read, and dedup is
  WITHIN a term, so a line feeding two terms plays both roles and appears under each. Harvested
  globally, a negative-sign term's lines and a `first` term's never-read lines were echoed flat
  as *the lines the count is made of*, handing the worker a line to go fix when that term
  SUBTRACTED; labelling per term rather than dropping negatives keeps the subtracted term
  visible, because under higher-is-better that is where the news is. The value is
  still computed from the parsed values and never from the list. The lines ride the EXISTING
  channel and invent none: the stage's `gapKeep` prefix on every line (Layer R's `redKeep` is
  DERIVED from it), the existing `GAP_LINE_CAP`, and the announced trim on overflow.
  **Nothing here can flip a signed spec hash** — verdict logic, baselines, counting,
  `closeDecl` schema and `detail` untouched. Measured, not asserted: the identical job, same
  patient, same hash, went from stalling at 8 and dying to **67 → 8 → 1 → 0** in three
  iterations. F98.
- **A fence deny streak ends the ATTEMPT, never the RUN — `gate-red` is extinct as a mintable
  terminal.** A converging run (close reading 46 → 10 → 8, no strikes) probed three of the
  arbiter's own books, the fence denied all three CORRECTLY, bare-agent's BA-11 deny-spin
  guard ended the loop, and the plan flow mapped that to a terminal `gate-red` — escalate,
  never retry. The run died with **$1.77 and 21.6 wall-minutes unspent, on a fence that had
  worked perfectly.** BA-11's stop now joins `max_turns` in the **bounded-attempt lane on BOTH
  worker surfaces**: `attempt-bounded` carries the `reason`, the close judges the partial
  work, the gap feeds forward, caps unchanged, the loop continues. **And the next attempt is
  told which bound actually fired.** All three attempt bounds wrote the same bare iteration
  number, so the following prompt rendered *"CUT OFF after N tool rounds"* for a denial streak —
  false on cause and count, aiming the worker at its read budget instead of at the fence, while
  `r.error` reached only the spine. The bound now carries `{iteration, cause, reason}`, and the
  denial branch quotes the recorded `denied:<tool>` terminal verbatim — bare-agent returns the
  tool name only, so no path and no streak count is invented — trimmed under `GAP_TRIM_MARKER`
  and scrubbed once at capture, one scrub shared by prompt and spine (an append-only spine that
  captures a key captures it forever). The round-bound sentence stays **byte-identical**, pinned
  by block-equality after an `includes` guard survived a sabotage prefix. This is F32's routing rule
  applied to a new stop cause, not a new one — a stop arriving AFTER gate-audited worker
  writes is non-terminal by construction, and a denial is its most benign member. **Nothing is
  widened**: the same actions are denied and the same audit rows written; a genuine scope
  escape now costs one bounded attempt instead of the whole run. The category stays in
  `EXCLUDED_ESCALATIONS` and in `ralph`'s passthrough decision table — that set is EXECUTABLE,
  so dropping the name would re-file any future emission as a counted capability gap rather
  than delete it. F98.
- **A malformed money ceiling is an ERROR at the library seam, never a silent UNBOUNDED.**
  `capStop` read `'2.50'`, `NaN`, `Infinity`, `true` and `{}` as *no ceiling* while
  `makeCostBook` advertised the same value straight back — the advertised and the enforced
  budget were different numbers, the one thing a budget may never be — and the only guard
  (`parseCeiling`) was CLI-side, so every library caller ran unprotected. A non-finite non-null
  now throws **before the first paid call**: it costs $0 and propagates uncaught, so no catch
  can launder it into an ABSENT survey. `null`/`undefined` stay the stated operator choice for
  unbounded; `0` and negatives stay finite and cap-halt immediately, pinned as they were.
- **`budgetStop` latches only when the ceiling actually ended the ladder.** The recovery-seam
  latch fired for EVERY final cause: a 1-turn transport death and even a healthy PRESENT survey
  that spent past the ceiling both came back `budgetStop:'cap-halt'`, on a field whose own
  docstring says *"the ceiling, when it is what ended the ladder"* (the second instance was not
  in the finding). The recovery predicate is settled first now, and `capStop` consulted only
  when a recovery call was actually PENDING. The genuine cap-plus-transport-death case keeps its
  `cap-halt`, but the refusal detail **concedes the concurrent cause instead of contradicting
  the `ENETUNREACH` it quotes** — and concedes it for every INCOMPLETE cause, not only transport
  death: a SHORT/EMPTY/UNPARSEABLE survey whose repair round the ceiling refused was still
  emitting *"the survey stopped on the authoring ceiling, not on anything it read"* directly
  above the reply it was quoting. `CALL_FAILED` keeps the transport wording; `NOT_FUNDED` — no
  call ever made — keeps the ceiling-only wording, the one case where it is true. No budget
  semantics moved: the PRD already said only the former is why the loop ended, and the code now
  honours its own sentence.
- **The authoring spine event rides its own stop.** `scripts/run-author.mjs` hardcoded
  `type:'cap-halt'` on the governance readout even when the stop was `pricing-red` — the only
  site in the repo where a spine event's type contradicted its own category, and a `pricing-red`
  event carrying *"not under cap"* sends the operator off to raise a number when the repair is a
  priced provider. The old spelling could also arm `ledger.js`'s capability-gap fuse on a run
  whose wallet was never empty (latent — no script feeds author spines to `updateLedger` today,
  but type-keyed slicing is exactly how F45's misread happened). The emit now spends
  `authored.stop` for both fields, so meaning derives from the stop once.

## [0.9.0] — 2026-08-09

The **close-authoring rung**. The close stops being a hand-written script and becomes a
DECLARATION over kinds bareloop owns: a user answers a six-question interview, an LLM
composes the declaration by calling a schema-derived tool, three mechanical gates run it
against the real repository, and a human signs the hash. Nothing here judges a close —
no LLM validates another LLM's close, at any point (D9). Design record (D1–D13, FROZEN):
`docs/plans/2026-08-07-close-authoring-design.md`; PRD v1.51–v1.58.

### Added

- **M1 — `src/kinds.js`, the kind executor: four kinds under three inherited runtime
  contracts.** The four kinds (`command-exit`, `count-not-worse`, `pattern-absent-in-diff`,
  `files-changed`) are the small part; the CONTRACTS every kind inherits are the
  load-bearing part, and they live in the executor where no declaration can weaken them.
  **Instrument-stop** (exit 97, `judged` withheld — a broken instrument is a CASUALTY, never
  a red; and `first`-over-nothing is *unknown* where `sum`-over-nothing is a counted 0).
  **The gap** (`gapKeep` on every line, trims announced and counted). **The changed set**
  (diff plus untracked, minus `.litectx/` by PREFIX and `gate-audit.jsonl` by EXACT path —
  so a worker-authored `src/gate-audit.jsonl` still counts). Graduated from the gate-2 POC
  executor as a REWRITE: async spawn (`spawnSync` freezes the host loop the stall fuse lives
  in, F68), caller-scoped seed worktrees under the OS temp dir rather than a module-global
  cache inside the package, and the arbiter's own `CLOSE_ENV_DENY` imported rather than
  re-spelled. **D12 rides on top: the close stores the COUNTING RULE and never a number** —
  every run measures its own seed, with the route that measured it recorded. 49 integration
  tests over real temp git repos and real child processes.
- **M2 — the catalogue, the TYPES genre, and the declaration validator: a path is SELECTED
  from the tree, never derived from prose.** One module, because the catalogue, the genre
  and the validator are one contract read from three sides, and a second spelling of any of
  them is the drift class the parser normaliser already exists to prevent.
  - **`KIND_CATALOGUE` IS the whole vocabulary.** The four live kinds are keyed to the
    executor's own `LIVE_KINDS` and asserted equal in BOTH directions. `judged-floor` and
    `human-confirms` are LOCKED menu entries — a distinct `locked-kind` red at validation,
    before any tokens, carrying `verb` + `lib: 'bareloop'` so the demand is counted on
    structured fields and never filed against a bare-suite package (the BA-2 class).
    `harness-loop` (TESTGEN) is **ABSENT** — no entry at all, so declaring it is an
    unknown-kind typo, which is the honest reading of a kind that is out of v1.
  - **The genre template is FROZEN TEXT.** The suite reads addendum 3 out of the prereg and
    compares BYTES, so a paraphrase in source fails the build rather than quietly changing
    what every future close is authored against. The JS 7-pattern and Python 5-pattern
    suppression batteries come from the hand-written closes' own `SUPPRESSIONS` tables —
    operator-owned genre knowledge now. Two residues land as genre DATA, ours to inject and
    never model-filled: guard **SCOPE** (`no-suppressions` ships with NO scope and nothing
    left to fill — the POC's arm A narrowed it to the two target files, which reads stricter
    and is not, because a suppression in a new helper walks straight through; narrowing an
    injected guard is a red, not a taste) and genre **ENV** (`MYPYPATH` is expressed here and
    applied by the flow — it moves no seed number, so no seed-verdict read can ever catch its
    absence, and a declaration that authors it itself reds `genre-owned-env`).
  - **The validator**: schema, kinds, params, F49's static nested-quantifier reject over
    every model-authored regex (the detector itself untouched — monotonic-only), the parser
    through M1's normaliser verbatim, and the **F84 one-population law in both halves** (a
    count over a scoped job must NAME its population; the same cmd+parser+scope declared
    twice is one number wearing two stage names — with the in-scope/outside split, the thing
    the law exists to protect, asserted to stay legal). Plus **hamr's listing rule**: every
    path-like param must SELECT from the seed listing. The POC's arm A derived
    `src/alertEmail.js` from the user's prose and silently reclassified 15 real errors into
    the wrong population; no READING of a declaration catches that, and a prefix match
    against `git ls-tree` does. The red hands back what DOES exist beside the invented path —
    named items, counted, capped (F38/F39), never a paragraph.
  - Three preconditions fail CLOSED, all guarding one failure — *a validator handed nothing
    to check against reports a declaration it never examined*: `listing` and `guards` absent
    are reds, and `envOwned` splits ABSENT from EMPTY (`[]` is a genre that owns no
    variables; `undefined` is a caller that never asked — F59's distinction in the shape it
    bites here). One disagreement the tests caught and the code won: a bare `**` is **NOT a
    root** — `globToPrefix` collapses only the `/**` SUFFIX, so admitting it would put the
    validator and the grader on two spellings of one scope (the F9 red class): green at the
    gate, and a containment guard that reds every file at runtime. It reds. 46 tests TDD,
    watched failing first; 54-mutant battery, ZERO survivors (six holes closed on the first
    pass).
- **M3 — the declaration is CALLED, not written** (`src/authorscout.js` LOOKS,
  `src/authorflow.js` WRITES; neither ACTS — D11's split). The load-bearing change against
  the gate-2 POC is hamr's schema-forcing ruling: the model answers by calling
  **`declare_close`**, whose input schema IS the declaration shape and is DERIVED from the
  catalogue — kind list, locked-ness, parameter names and every enum read from M1/M2, with
  `schemaCoverage` failing the build loudly if the catalogue ever grows a parameter the
  schema cannot express. A malformed emission is an artifact-red on its own bounded axis; the
  tolerant text parse survives only as a marked fallback for a provider with no tool mode.
  - Two consequences named rather than smoothed: **a locked kind now has no schema branch, so
    declaring one is INEXPRESSIBLE** — which means M2's `locked-kind` demand counter is
    reachable only from the interview layer or the text fallback, and the header says so
    instead of pretending the channel is intact. And the tool is an OUTPUT CHANNEL that takes
    no action, so D3's "no tools at all" is untouched: **hamr's law is about actions, not
    syntax.**
  - **Measured, both arms against the real `Loop`:** stopping the loop inside the tool costs
    1 provider round and $0.001; unwired costs 2 and $0.002 — tool mode does not cost double
    what text mode did.
  - Three defects found by the tests before a run found them: a FLAT directory beat every
    listing tier (200 names render as 200 names at "counts-only"), so the prompt ingredient
    was unbounded — names now give way, counts never do, with a backstop bounding the block
    that beats every tier; an unreadable listing returned no `files` key at all, which
    destructures to `undefined` and reads as falsy-empty (the exact absent-renders-as-empty
    shape this module exists to refuse); and the genre-env injection rewrote stages it had no
    reason to touch, making the signed form differ from what the model wrote for no stated
    reason. **F59 is enforced five ways and refuses at $0** — an ABSENT survey, an EMPTY facts
    object, an unreadable listing, an empty tree and an unbuildable genre variable each stop
    the flow before a token is spent. 1222/1222; 40 of 41 mutants killed.
- **M4 — the close is a SIGNED FIELD, not a compiled script** (`closeDecl`,
  `src/declaredclose.js`, `src/authorjob.js`). **The integration decision is made in the open
  and named in the source:** a declared close is carried by a new spec field and executed by
  M1's own kind executor. The cheaper alternative — render each declared stage as a shell
  one-liner and let the existing `close[]` path run it — is REJECTED, and the rejection is the
  point: it would turn owned kinds back into authored shell strings, which is exactly what D3
  makes inexpressible. A declaration whose meaning is a generated `sh -c` is a script with
  extra steps, and the arbiter would be judging text nobody validated.
  - **Two executors, ONE contract.** Every behaviour the command path already had is pinned
    by a test on the declared path: first-red-wins with the deciding stage naming itself; the
    forbidden zone routed by a TYPED fault (`STOP_FAULTS`, stamped in M1 at the site that
    OBSERVED it) so a timeout still offers *"raise the close timeout"* and a spawn failure
    still offers *"fix the close"*; the gap header from ONE template (`stageGap`, now exported
    — `src/trend.js` parses that exact line); the scrub at the emission boundary; and the
    check menu still derived from stage names, one hop, one direction.
  - **`close` and `closeDecl` are ALTERNATIVES, refused rather than merged**
    (`close-duplicated`): a spec with two closes has two arbiters, and *picking one silently
    is how a signed artefact stops meaning what the signer read*. The declared close is
    HARD-class in the SAME table the close types use (`CLASS_BY_CLOSE.declared`), so a locked
    verdict on one reds twice — as counted demand AND as `close-hierarchy`.
  - **The gate is SPLIT honestly, not skipped.** A job spec is validated with no repository
    in hand, so the listing rule and the scoped-job derivation that arms the F84 law are
    DEFERRED there — `deferListing: true`, spelled literally, with `grounded: false` on the
    result — and the RUNNER re-runs them against the real seed before any stage and before any
    token. Proven both ways: the invented path `src/alertEmail.js` passes the spec gate and
    dies at the runner, with **zero provider calls**.
  - **D8/D12 ride together.** The seed is HEAD at run start, READ and recorded on a
    `close-decl` spine event, never typed and structurally absent from the signed spec —
    `seedRef` is an unknown-field red on `closeDecl`, because a baseline frozen at signing
    judges run 5 against run 1's tree. `baseline: "seed"` is measured at each run's own start,
    every run.
  - **Two things the bridge adds**, because the declared executor knows more than an exit code
    does: a `gapKeep` derived from one prefix constant, so Layer R's red-set has an instrument
    on this path too; and a TREND VALUE donated **only** for `lower-is-better` — the omission
    is the load-bearing half, since `trend.js` reads improvement as `value < best`, so donating
    a higher-is-better test-count floor would read a DROPPING count as convergence and
    recommend a top-up on a dying run. Null is the honest answer (F6); the stage position still
    travels.
  - **F90, two findings, neither found by a failure.** The design record's one named defect
    (D13's ledger request-red misattribution) was ALREADY FIXED on `main` four days before the
    record was written, so what M4 owed was the PROOF the new emit site routes through it — a
    regression test walking refusal → `refusalEvents` → `classifyIncidents` → `suggestedAsk`,
    asserting the ask reads "bareloop:" and names no bare-suite package, with both halves
    killed as separate mutants (*a frozen document is frozen against rewriting, not against the
    world moving underneath it* — F63 in its cheapest form). And a SECOND gap renderer silently
    blinded Layer R's trim detector: it refuses to compare a red-set from a trimmed window by
    looking for ralph's own marker, and the kind executor announces its trims in different
    words — the direction that MANUFACTURES a fixation reading out of a blind instrument. Fixed
    by exporting the executor's marker and reading both. *The shared-marker guard held
    perfectly and was still defeated, not by drift but by a producer the reader had never heard
    of.*
  - 46 new tests over real temp git patients, real child processes and real `runPlan` (the
    runner seam is the highest-risk part of the module and nothing there is mocked). 1268/1268;
    mutation battery 22/22 after one honest survivor — a test asserting `reds.every(…)` over an
    array the mutant left EMPTY, the conditional-over-a-never-true-fixture trap in its
    `.every([])` form.
- **The interview re-keys from GENRE to VERDICT CLASS, and the pick is a PROMISE** (PRD v1.57
  §1–§2 — **this SUPERSEDES D4**). `verdictType` is a USER-facing RADIO (`green` | `soft-green`
  | `hitl` — the spelling already shipped in `job.js`; the design brief's `softgreen` would have
  flipped every signed hash). **v1 admits only `green`**; a locked pick returns the counted
  `request-red` refusal BEFORE its questions run.
  - `QUESTION_SETS` replaces `TYPES_QUESTIONS`. The green set is TYPES' **six** questions
    byte-for-byte — they were already genre-neutral, so generalising meant DELETING the D13
    genre-confirm slot, not rewording. Locked sets carry `questions: null`, never `{}` (absent
    is never empty, F59), and `questionsFor` THROWS on them: reaching questions means admission
    failed to refuse. Genre understanding moves into `CLASS_STATEMENTS` fed to the composer, and
    the genre refusal moves to the composer on the same counted path.
  - **The guard battery re-homes to the class** (hamr: *"battery ties with job type"*).
    `CLASS_BATTERIES` keys attachment — which guards, and their un-removability — off the class;
    the tool-specific contents fill at COMPOSITION from the language the declaration names. **An
    empty battery is IMPOSSIBLE, enforced not asserted**: unknown class, locked class, unknown
    language, empty fill and zero guards all THROW.
  - **Class-vs-ceiling, ruled *"yes to both, go"*:** every catalogue kind carries its
    `verdictClass`, and a declaration whose ceiling EXCEEDS the pick is an honest
    `class-ceiling` red naming the kind — never a silent upgrade or downgrade. Inert in v1 by
    construction, and proven FIRING against an injected soft-green kind.
  - Driver: **`--verdict` is REQUIRED** — a defaulted radio would answer the user's question for
    them; `answers.json` drops key 7. Live smoke: `--verdict hitl` refuses at $0
    decision-ready, `--verdict green` runs to the provider boundary. 14/14 mutants killed; the
    saved PREPARED python spec still validates post-rework. 1354/1354.
- **The scout gets 3 typed attempts, and every raw lands in the books** (PRD v1.58). hamr's
  rulings in the register, verbatim: *"retry on scout too, tighten-only same as revisions"*;
  *"depending on causes, we can hardcode 3 attempts, but if reasons are beyond malformed then we
  may verge into self-healing … i don't think we should"*; *"for audit, it should come on top of
  existing audit trails … scrub for common things in general"*.
  - `SCOUT_ATTEMPTS = 3`, hardcoded; the `attempts` parameter is TIGHTEN-ONLY and CLAMPS rather
    than throws (floor **1** — a scout that never ran is an ABSENT nobody can act on). The gate
    reads TYPED causes stamped at the detection site and **only the malformed class retries**
    (`empty` | `unparseable`). What is excluded is excluded for a reason: `call-failed` covers
    transport and `truncated:max_tokens` (provider-red, no redraft), `short` is F59's cut-off
    population and already has its own instrument INSIDE the attempt, and `non-object` /
    `empty-object` are valid JSON with vacuous content — a SEMANTIC failure, which F38/F39
    measured as the same distribution sampled twice. **That is the self-healing line, and it is
    not crossed.** The re-ask is TOOLLESS over the survey's own conversation, naming the
    mechanical parse error and position and nothing else — the repository was already read, only
    the emission was unreadable. **There is no JSON repair behind it and there never will be**: a
    repairer decides what the model MEANT and writes it down as though the model had said it, in
    the one artefact whose whole job is to be honest about what a repository contains.
  - **`raws` — what every model call actually SAID**, the scout's attempts absorbed alongside the
    declaration's, in the cost book's own order and under the same labels it meters. `scrubRaw` /
    `RAW_PERSIST_MAX` (8000) / `RAW_TRIM_MARKER` join `src/text.js` as the third one-spelling
    model-output helper — a NEW trim spelling deliberately, because `GAP_TRIM_MARKER` has a
    reader with a different meaning (F90). One recorder writes the cost entry and the raw
    together (labels pinned pairwise by test), the cut is walked back off a continuation byte so
    a multi-byte character is never split, and **raws are present on the `$0` preflight refusal
    paths too** — the path that spends nothing more is exactly the one whose evidence used to die
    with the process. `iterations` records what a turn MEANT; `raws` records what it SAID, and a
    malformation is only ever visible in the second. Attribution fix found mid-build: the
    classified blob is tracked BY INDEX, not `raws.at(-1)` — an F59 recovery discard had
    mis-stamped the verdict. E2E replay of `mslhn707`'s real failure shape: 3 labelled calls,
    raws carrying causes and attempt indexes, reason *"— after 3 attempts"*, and a planted
    key-shaped secret scrubbed to 0 across the serialized artifact. 1405/1405.
- **The WORK BRANCH is a hard rule, enforced STRUCTURALLY** (PRD v1.57 §3; `src/workbranch.js`).
  hamr's ruling, built as ruled: *"The agent creates a NEW BRANCH before it touches any code — a
  HARD RULE, no exceptions… Named with a meaningful slug."*
  - **Structure over ordering:** `mkWorker` — the single seam that grants write-class verbs —
    THROWS a categorised interpreter-red if asked for a writable worker with no branch prepared.
    That covers both write sites and any future third, which an ordering rule cannot. The seam
    sits at planrun step 0c: after the $0 precheck/preflight (an already-green tree leaves no
    branch behind), before the scout (every branch fault is an instrument stop costing zero
    tokens).
  - The slug is `bareloop-` + the SIGNED spec's `job` field, kebab-validated and INSIDE the spec
    hash, so the name cannot drift from what was signed (goal prose was rejected as a source, and
    the rejection is documented). `WORK_BRANCH_RE`'s alphabet makes `..`, `@{`, `.lock`, a leading
    `-`, and **`main`/`master` inexpressible**; `prepareWorkBranch` re-validates even a
    hand-passed name. Collisions take `-2`/`-3` suffixes (one blast radius per try). **Resume
    returns to ITS OWN recorded branch** (a `work-branch` spine record; `readResume`'s
    `restart.branch`), and a recorded branch that is GONE is a STOP, never a fresh start — the
    surviving mutant taught the assertion to demand the arbiter's own wording. **`branch-red` is
    a distinct terminal, excluded from ledger classification** (an interpreter-red would aim an
    upstream ask at a library for a patient nobody prepared). Adjacent fix: `relay` now passes
    the category through instead of filing wiring faults as transport casualties.
  - **Consequences recorded in `bareloop.context.md`, hamr-agreed:** the patient must be a git
    repository with at least one commit, AND is always a separate COPY of the treated repo, never
    the original — *"keep patients copies separate from original, always"*; the copy is the blast
    radius. A detached HEAD attaches (`from: null`); a subdirectory workdir branches in the
    enclosing repo (pre-existing semantics, now on the record). 18 new tests against real tmp git
    repos plus guard/resume coverage across `planrun`/`run`/`reuse`, watched failing first; 2
    sabotages and a mutation pass. 1387/1387.
- **`scripts/run-author.mjs` — the authoring driver, now tracked**, and the paid proofs it
  bought. **pulselog (JS) reached SIGNING PREPARED twice** ($0.25 / $0.22), with the trial gate at
  32s and a **byte-identical spec hash across cold runs**. **aurora (python) refused honestly
  twice**, and both refusals were the product working: run 1 a real uncrafted `mypy` fatal
  (symlink `MYPYPATH`), run 2 the scope filter dropping error lines reported through a symlink
  spelling — where the crash-stop correctly refused a 0-count instead of minting a fake green on a
  tree carrying 16 strict errors. The fix then converted that refusal **for $0 on the same saved
  declaration**: SIGNING PREPARED, all three gates green, `typecheck-spawner` honest RED at seed
  (16 vs 0), `specHash` byte-identical to the failed run's own hash. Second sitting, $0.59 (F93):
  `mslsnnzk` $0.345 diagnosing, `mslwbkz7` $0.245 validating the fix live — same composed shape,
  GREEN `value=0` with the dropped-count note, three gates PASS, SIGNING PREPARED on the reworked
  code. F91 / F92 / F93.

### Changed

- **`maxRevisions` joins every other cap as TIGHTEN-ONLY.** The bound predated the law:
  `maxRevisions: 50` bought fifty revise rounds, and unlimited revising is exactly the
  thrash-as-adaptation the prereg forbids. The clamp lives at the ONE seam inside `authorClose`,
  so it is not a rule any caller can be trusted to keep — the loop reads a DERIVED cap and the
  parameter never reaches it. The floor is **0** (author once, no revise round — already a legal
  loop shape) rather than the scout's floor of 1, and a non-finite or negative value lands on the
  floor instead of a bound the loop never enters.
- **`structureRetries` becomes tighten-only** under the constant that already claimed to be its
  ceiling, and **`effectiveTimeoutMs` with it** — the same direction every cap in this system runs
  in.
- **Absolute paths join the command deny-floor, rejection-only.** `checkKind` gained a command
  deny-floor plus an absolute-path/traversal refusal during the review rounds; drive-absolute
  spellings (`C:\…`) were the gap left in it. Monotonic: the floor only ever adds rejections.
- **The ten hand-written close scripts import `JUDGED_MARKER` from `src/kinds.js`** instead of
  respelling `judged=1` as a literal (hamr-approved wiring). Output proven byte-identical by
  EXECUTION on all ten; no signed spec hash flips (`jobSpecHash` covers the resolved spec object,
  not script bytes). **Known new coupling, recorded not hidden:** close scripts now import the
  `src/` graph, which matters if they ever ship standalone.
- **A GREEN declared close now reports what its stages announced** (`notes`). `translate()`
  computed a stage's gap text and threw it away on GREEN and on INSTRUMENT-STOP — but M1's kinds
  announce some things whichever way a stage lands (a declared env var that was dropped, the scope
  filter's own arithmetic), so the bridge was dropping the **check-both-greens** audit trail on
  the floor. Surfaced as `notes`, absent when empty, per stage as well as on the summary — and
  deliberately NOT `.gap`, because every consumer downstream guards with `if (gap)`, so a green
  carrying one would read as revision-worthy and a stop carrying one would look like a verdict it
  never rendered. Verified inert: every spine reader keys on `verdict`/`gap`/`stage`, nothing
  routes or bounds on this field, and **no verdict moves.**
- **`assembleSpec` REFUSES a draft that already carries the authored half** instead of clobbering
  it. It used to drop a draft's `close` on the floor and stamp its own `verdictType` over the
  operator's, silently — the case `src/job.js` already rules on in its own words (*"picking one
  silently is how the signed artefact stops meaning what the signer read"*), one step earlier. Now
  a named refusal over `AUTHORED_SPEC_FIELDS` (`close`, `closeDecl`, `verdictType` — the fields
  the fold WRITES, named as data so the refusal and the fold can never disagree about which half
  of the spec is which), and `run-author` asks the same question at **$0 BEFORE the scout**, so
  the answer never arrives after the model has been paid.
- **`closeStagesOf(job)` is the ONE staging every close consumer reads**, widened to both fields
  — a consumer reading `close` alone sees a declared job as CLOSELESS and offers the drafter an
  empty check menu. `scripts/consolidate-bridges.mjs` was still calling `stageClose(spec.close)`
  and refusing declared-close specs for the one reason untrue of them; migrated (a spec with
  neither field still dies honestly).

### Fixed

- **F93 — the broken-ruler guard read match counts AFTER the scope filter, so a LIVE tool over an
  empty population read as a DEAD one** (`src/kinds.js`). `count-not-worse`'s crash guard summed
  `breakdown[].matches`, which `parseValue` tallies after the scope filter has already dropped the
  out-of-population lines. **Two entirely different worlds collapsed into that one number**: a
  tool that crashed before it looked at the tree, and a tool that RAN and printed parseable
  findings which all fell outside this stage's scope. Run `mslsnnzk` paid for it: `npm run
  typecheck -- --strict` exited 2 and printed **67 real `error TS\d+:` lines**, every one under
  `src/`, against a stage scoped `excludePrefixes: ["src/"]` — post-scope the count was 0, the
  stage stopped as a crashed instrument, and **a good close was refused at gate 2**.
  - The same two-faults-read-as-one class the `first` aggregate's own stop had already SPLIT in
    its own comment; the `sum` path carried the unfixed twin. `parseValue` now reports
    `preScopeMatches`, tallied where LIVENESS lives — before the filter has an opinion, kept +
    unattributable + dropped alike — and the guard consults that. A genuinely silent non-zero exit
    still matched nothing pre-scope and still stops: **the fail-safe is untouched in the direction
    it was chosen for**, and the accepted limit for `grep -c` / pytest-5 stands unchanged. One
    `parseValue` call site (`measure`) serves both the current tree and the seed worktree, so the
    baseline-side measurement gets the same reading by CONSTRUCTION; `command-exit` and
    `pattern-absent-in-diff` never touch it.
  - The stop lane also stops throwing away its own diagnostics: `stopped()` takes the notes a
    measurement had already computed and renders them under the stop, so a `first` term whose every
    match was scope-excluded sends the reader to the SCOPE instead of hunting a parser bug.
  - **Validated live, not asserted:** `mslwbkz7` composed the same shape on the post-fix code and
    walked to SIGNING PREPARED — GREEN `value=0` with the dropped-count note, three gates PASS.
    F92's shape-lottery framing is **refuted in part**: the model composed the same correct
    inside/outside split 3/3 (systematic, not a roll); what varied was the AGGREGATE, and only one
    of the two resulting stops was a defect. The attribution was corrected the same night off the
    artifacts — the crash guard fired **once**, on `mslsnnzk`; `mslhpw2v`'s stop was the
    `first`-path fail-safe working as designed. **The parked re-compose-on-refusal lever survives
    as a build and loses this run as its justification:** a retry loop cannot heal a mislabeled
    instrument.
- **The scope filter and the FENCE compare FILES, not spellings.** The live python rerun refused at
  the seed gates because `mypy` under `MYPYPATH=src` reports every error through aurora's tracked
  symlink spelling (`src/aurora_spawner/…`) while the declared scope held the physical spelling
  (`packages/spawner/src/…`) — the lexical filter dropped all 16 real error lines, and 0 matches +
  exit 1 tripped the crash-stop. **The fail-safe did its job on first live contact:** without it, a
  COUNTED ZERO against baseline 0 would have minted a fake green on a tree carrying 16 strict
  errors. Fixed by resolving BOTH sides to physical identity via `realpathSync` **on a lexical miss
  only**, per-call cache; unresolvable paths fall back to lexical (fail-open killed by sabotage AND
  by a pre-existing shipped test), and a symlink resolving OUTSIDE every prefix stays excluded.
  - Then hamr: *"fence fix approved, wire both."* The two remaining lexical sites get the same
    mechanism through one shared `underPrefixEither` (lexical first, physical only on a miss; a
    null physical resolution is the old fence byte for byte): `runFilesChanged`'s `allowPrefixes`
    containment and `runPatternAbsentInDiff`'s scope. **The gap was REAL, not hygiene** — a
    watched-failing test proved the `no-suppressions` guard (the F87 antidote) scanned NOTHING and
    read GREEN over a real `@ts-ignore` when the scope was declared through a symlink spelling. A
    fake-green lane, now shut; the widening direction (spelled inside, physically OUTSIDE) stays
    shut, killed by sabotage plus three shipped tests. `globToPrefix`, the `..`-prohibition and the
    crash-stop are untouched. **Accepted limit documented in-code:** a DELETED file inside a
    symlinked package has no realpath and falls back to lexical — a possible false red on
    aurora-style deletions, which is the fail-safe direction, left until a live run trips it.
- **On a RESUME the work branch is prepared BEFORE the $0 instruments** (`src/planrun.js`). Steps
  0a (close precheck) and 0b (check preflight) are readings OF A TREE, and on a resume the tree
  that matters is the recorded work branch — it holds the work already paid for and IS the run being
  continued — but the seam that puts the run on it sat at 0c, below both. Standing on the handed
  ref, the precheck could read `already-green` off a tree that is not this run's, and every
  `baseline: "seed"` stage would baseline against it: **an instrument reading the wrong subject,
  reading honestly and saying nothing true.** One ordering split, one seam — `prepareBranch` is
  defined ONCE (the branch-red refusal is written once, so two call sites cannot drift into two
  messages) and called before 0* on a resume, at 0c otherwise. The cold ruling is untouched: an
  already-green COLD tree still returns above 0c and leaves no branch behind, because that clause
  is about MINTING and the resume arm creates nothing (`created: false`). A resume whose branch is
  gone or foreign now stops `branch-red` before the arbiter grades anything at all — earlier, free,
  deterministic. (Reported by `/code-review` and deliberately NOT fixed there: the ordering is ruled
  territory, parked for hamr's word and landed on it.)
- **The persisted-copy scrub class closes its 3rd, 4th and 5th instances** — a string reaching a
  record that OUTLIVES the run by a path the single redaction boundary does not cover.
  - **3rd, both declaration gates:** validator reds were persisted VERBATIM — and gate 1b quotes
    the SEED LISTING via the did-you-mean helper, so a secret-shaped FILENAME in the patient tree
    reaches the persisted red through a channel the spec sweep structurally cannot see (measured:
    spec clean, red leaks). Fixed at both gates with one shared `scrubRed` over every string field
    — a detail-only fix was sabotage-proven INSUFFICIENT, because the structured `cmd` field ships
    verbatim — plus symmetry wraps on the provider-derived channels.
  - **4th, `src/authorscout.js`:** `record()` scrubs a raw at CREATION, when the verdict is not yet
    known, and the verdict was ASSIGNED onto the stored object afterwards. `reason` is the worst
    field to do that to — `classifySurvey`'s `CALL_FAILED` route quotes the transport's own error
    prose verbatim, a string nobody here wrote and nobody bounds — and the raws land in
    `authored.json` and on the spine. **The scrub had become a property of WHEN you knew the
    verdict.** Fixed by making the stamp a FUNCTION rather than an assignment (`stampRaw` in
    `src/text.js`, which `scrubRaw` renders its own two fields through): one place decides how a
    diagnosis becomes persistable, exactly as one place already decided it for the text. `cause` is
    enumerated and passes through untouched — masking a closed set would only hide a bug in the set.
  - **5th, `src/authorjob.js`:** `notes` is the one FREE-TEXT field a model writes straight into
    the SIGNED `closeDecl`, and it was the only string on that boundary not riding `redactSecrets`
    while every sibling does. No live leak today (inputs are pre-scrubbed upstream and
    `sweepSecretLiterals` reds a secret-shaped note on the way to signing), so this is the
    defense-in-depth half of the class. Hashes are untouched: `redactSecrets` returns a
    non-matching string byte-identical, and no fixture or signed spec carries a secret-shaped note.
  - Every regression watched failing first with the RAW TOKEN in the actual, then watched passing,
    then each fix sabotaged in turn and its test watched red again; assertions demand
    `scanSecrets(JSON.stringify(…)) === []` **plus the mask and the surviving prose around it** —
    masked, never deleted.
- **The whole-branch review's fifteen, in three shrinking rounds** (F91). Round 1: the genre-env
  envelope survives re-validation; the command deny-floor lands in `checkKind`; `cleanup()` never
  throws; the crashed counter (nonzero exit + 0 matched lines) routes to an instrument stop with
  seed baselines included; `effectiveTimeoutMs` becomes tighten-only; plus a `renderSeedReadBlock`
  scrub (a two-headed leak) and a tautological Layer-R trim test rewritten to be ABLE to fail.
  Round 2, a fix-diff review OF round 1: `renderRejectBlock`'s scrub (a second leak channel of the
  same class, found by reviewing the first fix's diff), genre-env checked at the GROUNDED gates,
  `envCapableKind` consolidated so injector and validator cannot drift, and the crash-stop's
  `grep -c` / pytest exit-5 blind spot documented as an accepted fail-safe limit. Round 3, a
  validation sweep: guard-name-keyed `scopeOfJob` + `AT_MOST_ONCE_KINDS`, `resolveSourcePrefixes`
  realpath-dedupe (measured live on aurora), the notes divergence closed, `parseValue`'s first
  aggregate keeping its notes, scout recovery preferring `s2.error`, and `addedLines`' stat-throw
  announcing a note. 19 new tests sabotage-proven; mutation micro-batch 5/5 killed.
- **`/code-review medium`'s five.** Validation reds are scrubbed WHERE THEY ENTER THE RECORDS — the
  model-facing copy was masked and the persisted copy was not. The diff scanner's header skip is
  scoped to the PREAMBLE, so an added `++` line can no longer hide a suppression from the guard.
  Worktree cleanup READS git's result instead of assuming it. Plus the two caps above. Each fix
  carries a regression test proven failing against the pre-fix code; the suite was independently
  re-run rather than taken from the reviewer's own gate.
- **`/diff-review`'s ten land as nine fixed and one DROPPED with its reason.** Beyond the four in
  *Changed* above: the dead `d.code !== 0` clause (git's `ok` IS `code === 0`; a spawn fault carries
  `code: null`); one test running the same declaration through BOTH first-red-wins loops, since the
  deliberate duplication had nothing pinning it; the collision walk's check-then-act NAMED rather
  than closed, because `git checkout -b` already refuses an existing branch (measured, exit 128) so
  the race ends in the stop below it; `scoutReaskTurn`'s rendered text; and `buildSeedListing`
  rendering the `full` tier TWICE on every run that never needed to degrade. One finding **REFUTED
  as a bug and kept as a fail-safe**: the retry ladder's re-survey arm is right — a toolless re-ask
  rests entirely on *"the model already read the tree"*, and an empty transcript is that premise
  gone — the HEADER was the thing that lied, so the header tells the truth and the branch gets the
  test its always-non-empty helper had prevented. **DROPPED (S3):** every `process.exit(2)` in
  `run-author` fires in the argument-parsing preamble, before the script's first stdout write, so
  there is no queued output for F71 to discard — and `die` is used in expression position
  (`return die(…)`), where `exitCode`+return would let a fatal unreadable-JSON CONTINUE into the
  run; the post-output paths already use `process.exitCode`.

Suite **1422/1422** on a single clean run; `typecheck` and `build:types` exit 0.

## [0.8.0] — 2026-08-07

### Changed
- **The variance meter REPORTS progress — and still decides nothing on it** (F85, A+B;
  `src/planrun.js`). The meter stopped a step that was CONVERGING and then told the redrafting
  planner that step's exits were *"unmoved"*. Two instruments over one run, and only one of them
  right. Live on `u-msh70zla`: the close gaps went 30 → 24 → 15 → 14 with the ladder recording
  `distinctGaps 3` / `strikes 0`, while the replan brief said nothing had moved and the materials
  said *"0 step(s) completed"* — so the replanner, told it had achieved nothing, rebuilt a file
  that was already at zero errors, wrote nothing twice, and the run died with $1.09 and 7 minutes
  unspent. hamr's ruling, verbatim: *"meter is right but missing a piece … it should give heads up
  on money/time + progress for llm to judge."*
  - **The firing condition is byte-identical** — `moneyShare`/`timeShare >= 0.5`, both axes, the
    same threshold, the same throw. A progress term in the TRIGGER would make a governance
    instrument over an operator-owned allowance judge capability, so a converging step that is
    eating the run is still stopped. What was missing was never a term in the condition; it was
    the READING.
  - **The reading is read off `src/trend.js` — the SAME instance the money halt reads.** Nothing
    new is computed at the meter: no second reader, because two instruments answering one question
    is the exact defect being fixed. Per-stage, stage names and numbers only, and `unknown` stays
    `unknown` — a close that reports no number donates nothing (F6).
  - **The hardcoded `with its exits unmoved` string is DELETED.** It printed on every step-variance
    stop whatever had happened, and on `u-msh70zla` it was simply false. The escalation detail —
    which a human reads and which the replan brief quotes — now states the meter's fact (*a share of
    the run was consumed*) and then the trend instrument's measured reading, as two separate claims
    rather than one fused verdict on the work. The materials `progress` line keeps its structural
    sentence (*"step N of M did not finish; K step(s) completed before it"* — a plan's shape is what
    the planner re-allocates) and gains the close trend beside it.
  - **Spine change:** the `variance` record gains `trend` / `motion` / `reading` / `series` — the
    same four names and the same shapes the money halt already emits, so one reader parses a
    progress reading wherever it appears. ADDED fields, never repurposed ones (the spine is
    append-only forever). Measured post-fix on `u-mshcpdg4`, iteration 3 on `finish-strict-typecheck`:
    `moneyShare 0.497`, `timeShare 0.769`, `axis time`, `trend "converging"`,
    `reading "still progressing — typecheck 30 → 15 → 15 → 1"`,
    `series [{stage:"typecheck",values:[30,15,15,1]}]` — against `u-msh70zla`'s pre-fix record, which
    carried the shares and nothing else.
- **`runTrend` was blind to everything a STEP achieves** (F85, the prerequisite found en route). The
  run's trend reader was fed only the close PRECHECK and the outer fix loop, so a meter firing
  mid-step had nothing to report about a step that had just gone 24 → 15 → 14. Two folds corrected:
  a step's failing check is an arbiter-rendered close grade (same `runStages`, same chain, same stage
  names) and is now recorded like one; and it is recorded on the RAW gap, because `evalExits` wraps
  stage output as `check "<name>" red: …` and that wrapper line carries the word "red" with no number
  on it — so every step grade used to donate a null. Measured on `u-msh70zla`'s own archived gaps:
  raw reads `typecheck 24 → 15 → 14`, wrapped reads nothing at all. Plus a **preflight seed** so the
  counter has a baseline: the precheck reds at the close's FIRST failing stage (first-red-wins) and
  every shipped close opens with `changed-from-seed`, so the numeric stages had no baseline at all and
  a run would read `unknown` on exactly the stop the readout exists for. Seeded ONCE PER STAGE, off the
  reader's own books — the precheck and the preflight menu grade the same unchanged tree back to back,
  and a repeated baseline in a series reads as an attempt that achieved nothing, which is the phantom
  flat step this change exists to remove.
- **`tests/resume-u.test.js` is decoupled from the live job spec.** It read
  `jobs/bareagent-u-types.json` while hardcoding $8 / 45min, so an operator budget edit on a live spec
  turned the suite red. Every number now derives from the spec it reads, proven by passing at a third
  budget value. Suite: **1023 tests** (1027 minus the 4 deleted with the `never wrote` feature below);
  typecheck and `build:types` exit 0.
- **The per-step model tier menu narrows to `['sonnet']`** (`STEP_MODELS`, `src/plan.js` — a PUBLIC
  surface: a plan declaring `model: "haiku"` is now REDDED by `validatePlan` with `invalid-value` at
  `steps.N.model`, carrying the menu). hamr's order, verbatim: *"haiku should be dropped to see if it
  passes, if it's agent poor work or harness, like always."* **This is a reversible ATTRIBUTION PROBE,
  not a finding that haiku is incapable** — what the $0 archive read behind it shows is a CONFOUND, in
  both directions. Over 186 spines / 71 accepted plans / 255 steps, only **20 steps ever declared a tier
  at all**: haiku **12** — 9 of them on a REPLANNED plan, 6 the LAST step of their plan, round bounds
  3–12, **2 ever green** — against explicitly-declared sonnet **8**, 2 on a replan, 3 last, bounds 14–32,
  **5 green**. The planner reaches for haiku on steps it judges mechanical, and a replanned step sits on
  a run already in trouble, so neither column is a controlled read; and all three bareagent-u runs of
  2026-08-06 tiered their replanned step down (haiku/6, haiku/8, haiku/12) and all three failed. That
  confound sat directly on top of the programme's most recent capability read (F86's tail). Removing the
  tier is how it gets attributed: with one tier expressible, a still-failing replan is agent or harness,
  never the tier.
  - **The `model` field and its validator branch STAY.** A one-entry menu means a plan — or a stored
    bridge — declaring `model: "sonnet"` still validates, and restoring haiku is a one-token edit. No
    stored bridge declares haiku (verified).
  - **The drafter prompt's `model` line is DELETED** rather than reduced to a one-item menu: it
    advertised *"a cheaper tier for mechanical steps"* and there is no cheaper tier now, and reciting a
    single legal value spends tokens to invite a no-op field (`attempts` is the existing
    legal-but-not-offered precedent). Verified by RENDERING the real prompt — 0 lines match
    `/model|tier|haiku|sonnet|cheaper/i` in either the fresh or the replan form.
  - **Only what the AGENT may express narrows**, which is the safe direction. `--model haiku` remains
    the OPERATOR's probe knob (PRD v1.36), untouched in `scripts/run-u.mjs`; two comments there called
    the runner's tier map *"the same closed menu the planner uses"* and now say plainly that it is
    deliberately wider.
  - **No spec hash moved.** `jobSpecHash` covers the resolved spec, not `STEP_MODELS`; all 10 job specs
    were re-hashed and none moved — bareagent-u and bareguard-u are still the hashes hamr signed.
  - Measured on the first sonnet-only run against the last haiku-era one, same patient: **10.9 → 17.5
    seconds per round** (1.6× slower), 120 → 87 rounds, and the failure CLASS changed — struck out at 2
    remaining errors with money and clock left, versus still converging at 1 error when the wall
    expired. Better rounds are slower rounds, and the binding constraint moved from the strike ladder to
    the clock. That sonnet-only run was also the first to reach the outer close, where it was redded for
    **silencing the type checker instead of typing the code** (F87's suppression genre) — the close
    refused it, and the eventual green removed the suppressions.
- **`bareloop.context.md` named `sonnet | haiku` in two places and is corrected** — the shipped adopter
  contract carried the old menu in the `steps[].model` schema row and in the `providerFor` (P) section,
  so an integrating agent reading it would have drafted a plan that reds. Both now name the one-entry
  menu and say why it is one entry.

### Fixed
- **A locked-VERDICT `request-red` no longer files as a bare-agent upstream ask** (`src/job.js`,
  `src/ledger.js`). `classifyIncidents` hardcoded `lib: 'bare-agent'` for every `request-red`, but the
  code covers two territories: a locked TOOL verb (bare-agent, the original case) and a locked VERDICT
  type (`soft-green`/`hitl`) — demand against bareloop's OWN `VERDICT_TYPES` menu, live-misfiled for
  every `LOCKED_VERDICTS` declaration (the BA-2 misattribution class). Per the typed-lib rule the
  territory is now stamped at the EMIT site (`Red` gains `lib?`; `verdictType` → `bareloop`, `tools` →
  `bare-agent`) and the ledger reads it, keeping the hardcode only as the pre-field legacy-spine
  fallback (zero archived rows carry the code, verified). The `suggestedAsk` template renders the
  stamped target, so a bareloop-catalogue refusal can never seed a bare-agent ask; D13's genre refusals
  (close-authoring design record) route by stamping their own lib with no ledger change. 5 new
  failing-first tests; `capability-gap` still hardcodes bare-agent — flagged, structurally unreachable
  today (a validation red returns before any provider call; the module header says so).
- **…and `capability-gap` no longer hardcodes it either — the flag above is CLOSED** (`src/ledger.js`).
  `capability-gap` is `request-red`'s cap-halted form and inherits both of its territories, but the fix
  landed at one of the two sites and not the other: the synthesis loop still wrote `'bare-agent'`
  literally, and so did its `suggestedAsk` template — the one field a human actually files from, where
  fixing only the occurrence's `lib` would have left the misattribution fully intact. The territory now
  comes from the OCCURRENCE (the `request-red` rows already carry the lib stamped at their emit site),
  and the **dedup key becomes `(verb, lib)` rather than the verb alone**: the ledger's own occurrence
  key carries `lib`, so a `Set` over verbs would merge two territories into one row and attribute it to
  whichever the set happened to hold first — an arbitrary target, which is the defect itself. One gap
  per (territory, verb) costs nothing and each carries an honest one. **Reachability is unchanged and
  still DORMANT** — `validateJob` returns not-ok on any red and `run.js` returns on a validation red, so
  a `request-red` and a `cap-halt` cannot share one spine today; this is a latent-consistency fix at a
  seam the module header documents as dormant, and it claims no live bug. 3 new failing-first tests,
  each labelled in-file as a FUNCTION-CONTRACT fixture (`classifyIncidents` is pure) so a later reader
  cannot mistake the synthetic stream for something a run can produce. Closed now rather than left
  flagged because a fix that lands at one of two identical sites is the class this repo has already
  paid for once — the ripgrep install that went into `ci.yml` and not `publish.yml`, which then failed
  on the identical cause.
- **The replan ceiling reset on EVERY resume leg — a kill refilled a bound the operator signed**
  (`src/planrun.js`, `src/run.js`, `src/reuse.js`, `scripts/run-u.mjs`). `replanned`/`varianceGrantUsed`
  were locals in `runPlan`, and a resume is another `runPlan` call. Confirmed by execution before any
  remedy: leg 1 replanned and stopped; leg 2, driven with a `resumeSeed`, replanned again — a run total
  of 2 with every record showing 1. Two became four by being killed once, which is precisely the creep
  the latch exists to make impossible (*"unlimited replanning launders thrash as adaptation"*, PRD
  v1.12).
  - **Fixed on the MONEY-FOLD precedent, not the grade-seed one, and the choice is the fix.**
    `readGradeSeed`'s documented known limit is that it reads ONE spine, so a resume of a resume
    inherits leg 2's grades and not leg 1's — the chain shortens by a leg per kill. That is fail-safe
    for a READOUT (a short chain can only under-claim a direction) and it is the DANGEROUS direction
    for a CEILING, where an under-claimed ledger is a refilled allowance. So each leg DECLARES the
    ledger it inherited on its own spine (`priorSpentUsd`'s mechanism) and the next reader adds only
    its own window's `replan` records. Leg 3 inherits the whole chain, not leg 2's slice.
  - **The counter-argument was answered, not stepped over.** `src/trend.js` deliberately refuses to
    seed the fix loop's ITERATIONS from history, and that stays right: an attempt allowance is a LEG
    bound, and a restarted leg buys its own attempts with its own money. A replan ceiling bounds how
    many times the WORKFLOW may be redrawn, which is the run's span — the same span the halt readout
    already covers. The two seeds disagree on purpose and both now say so in-source.
  - **SPINE FIELDS — `job-start` gains `priorReplans` / `priorReplanGrantUsed`.** Emitted only when
    there is a fold (a decorative `0` is indistinguishable from a run nobody folded), on the same
    declaration `priorSpentUsd`/`priorWallMs` already ride. The grant latch travels BESIDE the count
    rather than being derived from it: a leg can inherit a spent ordinary ceiling with the arbiter's
    extra still unearned (`1`, `false`), and deriving one from the other would collapse two real states
    into one. `readResume`'s `direct` mode reads the fold off these very fields, so a U-path run
    resumed twice inherits leg 1.
  - **SPINE MEANING CHANGE — `plan-executed.replans` counts the CHAIN, not the leg** (and `replanned`
    with it). **An adopter parsing spines must re-read this field.** The change was made rather than
    shadowed by a second field precisely because `replans` shipped only on this unreleased branch, so
    no archived spine carries the leg reading for a reader to be confused by. The leg's own number is
    not lost: a leg emits one `replan` record per replan it drafts, so `chain − records-in-this-window`
    is the fold it inherited — the same arithmetic `readResume` runs — and a second field stating a
    derivable number would be a second reader of one question.
  - **New option: `runJob(spec, { resumeReplans })`** (and `runPlan`'s identically-named option),
    `{count, grantUsed} | null`, defaulting to `null` = the cold path, byte-identical to a run nobody
    resumed. Belted like every declared fold entering the arbiter's arithmetic: a garbage, negative or
    non-finite seed reads as `0` rather than poisoning later comparisons as `NaN`, and a negative one
    can never cancel a real replan and widen the ceiling. `scripts/run-u.mjs --resume` and `runReuse`
    both pass it. **The disarm control holds** — a resumed leg with an UNSPENT ceiling still replans, so
    the bound is bounded and not switched off.
- **The replan brief's `closeGapBlock` re-bounded an ALREADY-bounded gap and deleted the red names the
  first envelope had rescued** (`src/planrun.js`, `src/exits.js`). `src/exits.js` states the rule for
  this same artifact one seam earlier: the check gap arrives already enveloped by `runClose`'s
  `boundGap` under the stage's own `gapKeep`, which deliberately rescues the `not ok`/`FAILED` names
  out of the elided middle — the mechanical gap F46's conversion mechanism feeds the worker. A second
  400/1500 envelope deleted exactly those a second time, which is F28 reintroduced; measured on a
  120-red-line close output, the first bound rescued **78** names and the second dropped **12** of
  them. `CHECK_GAP_MAX` (12,000) is now **exported** from `src/exits.js` and imported here rather than
  respelled, so the two seams cannot drift on how big a check gap may be, and it is applied as a
  **backstop, not an envelope**: under it the gap passes through VERBATIM. The headroom is measured,
  which is why the ceiling is not smaller — `runClose`'s own envelope tops out at ~10.1KB (400 head +
  8192 keep + 1500 tail + labels), and joined with a `tree-changed` detail that is ~10.2KB, leaving
  ~1.8KB to spare, so the shipped path is untouched and the backstop fires only where `src/exits.js`
  says it should: a seam that returned something never bounded at all. Length is measured AFTER the
  secret scrub, because a mask is wider than most literals it replaces and bounding the raw string
  would let a gap cross the ceiling on its way through the one transformation that always runs.
- **The replan brief's block was LABELLED as the close's own output but could lead with ours**
  (`src/planrun.js`). `res.gap` is `lastGap` — the join of EVERY failing exit's detail in exit order —
  and with `MAX_EXITS_PER_STEP` at 2 plus the mandatory `tree-changed` pairing on a write step, a step
  that wrote nothing opens the block with the EVALUATOR's own prose (`0 files changed under src/** …`)
  under a label reading *"the verification's own output"*. Captured verbatim from a real replan prompt.
  The **label** is corrected to *"What this step's exits reported on its last attempt (their own
  output, verbatim)"*; the **payload is deliberately kept** — "the step wrote nothing" is exactly what
  a replanner should be told, and stripping it to make an old label true would trade a real fact for a
  tidy sentence. F86's thesis (the artifact travels as TEXT, never parsed) is restated, not weakened.
- **F49's ReDoS reject now covers the OPERATOR's two regex fields, not just the agent's**
  (`src/job.js`, `src/validate.js`, `src/plan.js`). `hasNestedQuantifier` shipped wired at exactly ONE
  site — the agent-authored `artifact-written.pattern`. Two operator-authored patterns reach an
  equally untimed evaluator and were uncovered: `judged.pattern`, exec'd by `runClose` against the
  close's whole stdout+stderr, and `gapKeep`, compiled by `boundGap` and run **once per line** of
  close output. Both now red `invalid-value` at the validation gate, before any tokens burn.
  - **Measured, not argued:** `boundGap(stream, '(a+)+$')` against a 40-character line does not finish
    in 20 seconds (`timeout` exit 124).
  - **Why this is worse than an operator self-DoS, and F67 is the reason.** On the agent side F49's
    own scope note holds — the agent authors both the pattern and the artifact, so a hang burns only
    its own wall-clock and compromises no arbiter. These two run in **bareloop's own process**, so the
    hang blocks the MAIN EVENT LOOP — and the in-process stall fuse is a timer in that same loop, so
    it cannot fire (*a guard living inside the process it guards shares that process's fate*). The run
    then dies to the OUTSIDE watchdog and reads as a model stall: **a bad regex in a SIGNED spec
    presents as a provider problem.** The cost is a misdiagnosis, not just a stop.
  - **The detector MOVED to `src/validate.js` — one inventory, never a second copy.** `plan.js`
    imports `job.js`, so `job.js` cannot import `plan.js`; housing the scan with the other shared
    primitives is what lets both documents reject through the same function. `plan.js` re-exports the
    name (the `WRITE_VERBS` precedent), so the F49 site is byte-identical in behaviour. A second copy
    would be precisely the drift class `SECRET_PATTERNS` exists to prevent — a shape one validator
    rejects and the other admits. `hasNestedQuantifier` is not exported from `src/index.js`, so the
    move is internal and breaks no adopter.
  - **Admissibility swept before the change and re-run after:** all **92** operator regexes across all
    **10** signed specs in `jobs/` — **zero** newly red. No spec breaks, no spec-hash churn (no spec
    file is touched). The shipped shapes are pinned in the suite as the control that can produce the
    negative: if the reject ever reds one of them, it has broken the live fleet.
  - **Known limit, PARKED not chased:** the scan misses the alternation-overlap class (`(a|aa)+$`,
    `(x|xy)*$` — no inner quantifier exists to find; the blowup comes from overlapping branches under
    a repeat). Widening it changes which SIGNED specs are admissible, which is arbiter-adjacent.
    Docked to the close-authoring rung, where hand-authored operator regexes may cease to be a surface
    at all — see **PRD v1.55**. Recorded there too, so it is not re-chased: `([^])*$` is NOT caught and
    that is CORRECT (`[^]` is the any-char idiom, so the pattern is linear); the genuinely nested
    `([^]*)*$` IS caught.

### Added
- **A SECOND variance stop can earn ONE more replan — granted by the ARBITER, on a mechanical
  reading** (F85, C). A second `step-variance` after the one-replan ceiling was spent used to be a
  hard stop, and on a run that was still converging that stop threw away work already paid for. Every
  clause of the grant is a constraint: **ONE**, bounded by a LATCH rather than a comparison so the
  ceiling cannot creep by arithmetic (unlimited replanning launders thrash as adaptation, v1.12) — a
  third variance stop is the stop, however well it is going; **the arbiter's**, read mechanically off
  the same `runTrend` instance the meter and the money halt read, with the agent given no channel to
  it — it never asks, is never offered it, and cannot influence it (no self-adjusted budgets, ever);
  **`converging` only**, the trend instrument's own category with no fresh number invented here
  (threshold-setting is the operator's), so `flat` and `unknown` stop exactly as before and an unknown
  is never rounded up into a reason to spend (F6); and **`step-variance` only** — an exhaustion or a
  stall after the ceiling is unchanged. `remainingUsd() > MONEY_MIN` still gates it, as it gates the
  ordinary replan. **Spine change:** `replan` gains `replan` (which replan this is) and — only when the
  arbiter granted one past the ordinary ceiling — `granted` with the reading it was granted on, so a
  reader can never mistake the ceiling for a grant; `plan-executed` gains a `replans` count riding
  BESIDE the shipped `replanned` boolean, never repurposing it. Live on `u-mshcpdg4`: three
  `plan-accepted` records — the initial draft and two replans, the second granted on `converging`.
- **`closeGapBlock(gap)` — the replan brief carries the close's OWN output** (F86; `src/planrun.js`).
  `u-mshcpdg4` reached ONE remaining strict error and still died. The close gap named the work exactly
  — `src/recurse.js(978,115)` — and the worker read it every attempt; the REPLANNER, which is the
  component that chooses which files the next plan targets, saw only
  *"still progressing — typecheck 30 → 15 → 15 → 1"*: a number with no address. It aimed the last plan
  at `src/loop.js`, already at zero errors, wrote nothing twice, and took two strikes — with $1.10 and
  82 seconds still on the clock at the moment that replan was granted (the run itself ended $0.8174 and
  ~6 seconds short of its caps). F85 gave the brief the trajectory; this gives it the artifact the trajectory
  is a summary OF. Handed over as **TEXT**, with both boundaries reused rather than respelled: scrubbed
  through the one secret inventory (`redactSecrets`/`SECRET_PATTERNS`) because a prompt is an egress
  point and the next caller will not remember the upstream scrub, and bounded by ralph's own `boundGap`
  — now **exported** from `src/ralph.js` for it, since a private slice would be a second truncation
  scheme that drifts on exactly the property that matters (whether the red lines survive, and whether
  the trim announces itself, F28); the close path still calls it with the stage's own `gapKeep`,
  byte-identically. The red-set is `REPLAN_GAP_KEEP = '\S'` — every non-blank line — because a shipped
  `gapKeep` is `^`-anchored (`^BAREAGENT `, `^red`, `^FAILED`) and the exit evaluator wraps stage output
  in `check "x" red: …`, so the anchor no longer sits where the pattern expects it; a gap that reaches
  here is ALREADY a red-set (`judge` builds it out of the failing exits only), so keeping every line is
  the correct instrument, not a widened one. **No spine field** — `src/trend.js`'s rule is that no
  record carries a close byte. An empty gap yields the empty string, so the brief renders
  byte-identically to the pre-F86 one (a labelled empty section would invite the planner to explain an
  absence the run never observed). Verified by execution, not by reading: sabotaging the wiring
  (`gapBlock = ''`) turns the `u-mshcpdg4` regression test red (`not ok 121`); restored byte-clean.

### Removed
- **`gapFilesNeverWritten()` and the `never wrote` replan advisory** (F86) — an EXPORT of
  `src/planrun.js` is gone (it was never re-exported through the package entry, whose `exports` map
  admits only `.`, so no adopter import breaks). hamr's order, verbatim: *"delete it and rerun
  bareagent"*. The measured reason, on `u-mshcpdg4`'s own gap: the advisory resolved to
  `src/loop.js` — the file already at zero errors — and said so as a DIRECTIVE, beside the artifact
  that said the opposite; this worker follows directive prose (positive-scope confinement). It also had
  no evidence of ever converting anything: it fired by construction on `u-msdsmkid`, and that run still
  step-redded. The general rule it broke is why `closeGapBlock` hands over text instead: **a parsed
  file list cannot tell a summary line from a detail line**. Line 1 of that very gap reads
  `reports 1 error(s) in src/recurse.js, src/loop.js` — every file in SCOPE — and only line 2 names the
  culprit; and the shapes differ per close anyway (tsc `file:line`, pytest test ids, a count close that
  names no file at all). A model reading the artifact can make that distinction; a regex reproduces the
  bug. Two readers of one question with the parsed one wrong is the same failure the variance meter just
  had. Its 4 tests went with it, and its sole caller was the brief — no speculative code left behind.

## [0.7.0] — 2026-08-05

### Changed
- **`ralph()` now REFUSES a call with no exhaustion rule** (public API). `capRuns` became
  optional in the signature when the `ladder` governor arrived — *"required unless `ladder` is
  supplied"* — and nothing enforced the "unless". With neither, `1 <= undefined` is false: the
  middle ran **zero** times and the call still returned `escalated` after emitting `cap-halt`
  and an escalation reading `undefined/undefined runs spent, close still red` — a governance
  stop narrated for a loop that was never entered. A param guard at entry now throws, naming
  both alternatives (either one repairs the call). `capRuns` must be a positive integer;
  `0`, `2.5`, `'3'`, `null` and `NaN` are refused the same way. **No shipped path changes** —
  both in-library callers (the step loop and the close-fix loop) pass a `ladder`.
- **ONE progress instrument for both governance halts.** The wall halt used to run its own
  reader — byte equality of the last two close gaps, reporting `stalled` / `moving` / `unknown`
  beside the money halt's `flat` / `converging` / `unknown` on the same run. Two readers for one
  question is how the two come to disagree, and the byte reader could only ever report MOTION —
  that something changed, never which way. Both halts now read the run's own `src/trend.js`
  reader. Where a stage reported a comparable NUMBER it decides (so a wall halt on a converging
  run now says `converging`, with the series, instead of "it moved"); where none did, the byte
  comparison survives INSIDE `unknown` as a new `motion` field (`changed | unchanged | null`)
  and as a clause in the `reading`, with the lever adapting (`unchanged` → revise the goal;
  `changed` → read the last close output). **Never promoted to a direction and never mapped onto
  `trend`** — "the close's output changed" is not "the run got better" (F6 in a trend's coat).
  W-2's semantics are untouched: the grade already minted is kept, the three levers are the same
  three, and the close is still never bounded by the wall. **Spine change:** the `wall-halt`
  record's `trend` now carries the money halt's vocabulary and a sibling `motion` field; no
  `src/` or `scripts/` reader consumed the old values (grepped).

### Added
- **A MONEY halt is decision-ready, exactly as W-2 made the wall one** (PRD v1.46 §2). A run
  cut by its budget KEEPS the verdict already minted and emits a new `money-halt` spine record
  carrying `budgetUsd`, `remainingUsd`, the kept `verdict`/`stage`, a progress `trend`
  (`converging | flat | unknown`) with the `reading` and `series` it judged, and three
  `options`: top up and resume, revise the spec, abandon. Emitted at every site that cuts a run
  on money — the step loop, the close-fix loop, and the scout/draft relay. **The library only
  reports**: `budgetUsd` is in the spec hash, so a top-up is a spec edit a human signs, and
  nothing in a run may widen its own budget (unchanged hard line).
- **The close TREND instrument** (`src/trend.js`, internal). Reads a run's own close grades as
  a series **per stage**, compared only against that stage's own best so far. Accuracy law:
  never across stages — merging a staged close's axes reads a real see-saw (suppressions
  12 → 5 while the type errors that scrub re-exposed went 2 → 0) as a regression. Never model
  prose: the reading is the first number on the first red-marked line of the stage's output.
  A stage that reports no number donates nothing — not a zero, not a strike, and the verdict
  says `unknown` out loud (F6). Reaching a later stage than ever before counts as progress
  (a staged close is first-red-wins). Known accepted limit, documented at the site: a
  floor-shaped stage (`N tests executed, below the seed's M`) reads as not-improving rather
  than converging — the fail-safe direction.
- **A resumed run's trend judges the WHOLE chain, not just the leg.** `readResume`'s `restart`
  gains `grades`: the dead leg's close grades in order, as `[{stage, value}]` — counts and stage
  names only, never a gap byte. `runJob`/`runPlan` take them as `resumeGrades` (beside
  `resumeSeed`) and `createTrend` takes them as `seed`, folding them into the run trend's series
  and per-stage bests. Without it a resumed leg restarts the trend at its own first close and can
  report `flat` — *revise the goal* — on a run that was converging when its allowance ran out; a
  leg that re-grades an unchanged tree is flat on its own evidence while the RUN is what the
  top-up decision is about. The seed is history, not this leg's evidence, so it counts no
  iteration, mints no strike, never sets `comparableEver` on its own (the blind-cap backstop
  still governs a leg whose own readings never compare) and donates no stage position. The
  close-fix loop's governor is deliberately **not** seeded — it answers the leg-local question
  ("is this loop out of ideas"), and seeding it rendered "still progressing" inside the terminal
  of a loop that had just struck out flat. Grades are read from the `ladder` records the live
  governor already wrote (`governor: 'close-trend'`, verbatim, never re-parsed), from
  `close-precheck`/`outer-close`, and — only on a spine predating that governor — from the
  `close-verdict` records after the `fix-loop` marker, which is the same population and excludes
  a STEP's failing exit. Known limit: one spine is read, so a resume of a resume inherits the
  previous leg's chain and not the one before it. `scripts/run-u.mjs --resume` wires it and names
  the inherited baselines in its preview.
- **`--resume` on `scripts/run-u.mjs`** (PRD v1.46 §3) — the third leg of the resume rulings.
  It skips the patient reset (`resumeTreeGate` instead: a dirty tree is what a resume expects;
  only a moved HEAD stops it), folds the halted run's money and wall in so the signed ceiling
  cannot widen by being re-invoked, re-enters at the checkpoint the steps already earned, and
  arms the outside watchdog on the REMAINING wall. `readResume` gains two options, both OFF by
  default so the reuse loop is byte-unchanged: `direct` reads a plain `runJob` spine as one
  implicit try, and `resumableOutcomes` reclassifies a landed `job-end` that is a GOVERNANCE
  HALT (`cap-halt`/`wall-halt`) as a checkpoint rather than a graded row. Green and every red
  stay non-resumable — a verdict already rendered is never re-bought. `job-start` now carries
  the declared fold (`priorSpentUsd` with its `priorSpendComplete`, and `priorWallMs`) when
  there is one, so a chain of resumes adds only each attempt's new rounds instead of
  re-deriving and double-billing.
  **Validated live and pinned by cycle tests (F83).** Live: a signed top-up resumed a real
  money cap-halt at its close checkpoint — finished step skipped, no re-scout or re-draft,
  patient continued, watchdog armed on the REMAINDER — and greened, with `job-end` stating
  the folded total across both legs. Pinned deterministically by five `$0` scripted-round
  tests covering the whole cycle: leg-1 halt → top-up → leg-2 green at the checkpoint (a
  close-precheck red proving the green was earned, not inherited); a **no-top-up control**
  where the same budget buys no second pass and leaves a byte-identical tree (one
  round-boundary overshoot round, the documented behaviour of a cap that binds BETWEEN
  rounds); an **unsolvable cycle** where a topped-up leg making no per-stage progress
  strikes out `flat` with the wallet still largely unburned — the fix loop's strike rule
  governs a resumed leg exactly as it governs a cold one; and an F6 floor surviving halt →
  fold → green terminal.
- **Layer 3, the REUSE rung — the registry, the load gate, and the MECHANICAL START**
  (design record `docs/plans/2026-08-01-layer-3-reuse-design.md`; execution probe green
  before any of it was built). A green's plan is now an artifact the next run of the same
  SHAPE can start from, instead of being discarded.
  - **`src/bridges.js` — the registry (D1/D6).** A directory of plain JSON files at an
    OPERATOR-supplied path (no database, no new dependency, no default location).
    `mintBridge` / `appendGreen` / `appendRed` / `saveBridge` / `loadBridge` /
    `loadRegistry` / `makeRegistry` / `registryExists` / `validateBridge` / `listingRow` /
    `deriveStatus`, all exported. **Only a green writes the box (R1):** a red writes a
    history row and never touches `versions`. **Status is DERIVED, never stored (D6):**
    candidate = one green, proven = greens on two DISTINCT patients, a red on a proven
    entry demotes it — and a CASUALTY is not a red. There is deliberately no probability
    score. Costs and durations are a number or an EXPLICIT `null` with the key required
    either way, so an unknown is said rather than omitted (F6).
  - **`loadGate(bridge, job)` — D2 as SPLIT (2026-08-01 addendum).** Three shape checks at
    the door — verdict type, close-stage kinds, verbs within the signed menu — and
    **nothing about paths, scopes or targets**: those are instance-bound and expected to
    red, which the pre-probe measured the drafter fixing unaided (3/3 legal after tweak),
    while the gate as originally frozen would have refused every cross-patient recipe.
  - **`bridge?` on `runJob` and `runPlan` — the mechanical start (D4).** With a bridge, the
    gate runs before the clock, the close precheck and any token; on a pass the NEWEST
    version's plan-as-executed becomes the drafter's STARTING DRAFT inside the ordinary
    drafting prompt (`planPrompt` gained an optional `startingDraft` argument). The tweaked
    plan then passes the SAME `validatePlan` every cold draft passes — **no second, looser
    path exists for an inherited plan** — and the ONE-replan ceiling is untouched (D5): a
    replan drafts from the run's own state and never re-injects the bridge.
  - **New terminal `recipe-stale`** (`runJob`/`runPlan`): a bridge that fails the load gate
    is refused at the door with `bridge-gate {outcome, name, reds}` on the spine, a
    decision-ready escalation, and **zero spend**. Falling back to cold drafting is the
    CALLER's decision, never an automatic silent fallback. Classified as a deliberate
    ledger exclusion — the gate refusing a wrong-KIND recipe is the mechanism working, not
    a library bug to file upstream.
  - **New spine events:** `bridge-gate` (a refusal, with its reds) and `bridge-loaded`
    (`{name, versions, runid}` — which version inherited).
  - **`src/selection.js` — D3's display half.** `renderListing(registry)` renders the
    operator/LLM-facing workflow listing (name, goal, status, greens/reds, the cost/time
    band of the greens), deterministic by name and total on garbage; an unknown cost or
    time renders `UNKNOWN` and a partial aggregate says how many it skipped, and registry
    entries that could not be read are NAMED so the listing is never quietly shorter than
    the directory. `selectionPrompt(listing, ask)` is the pure prompt text for the pick,
    carrying D3's two standing rules: *"none matches"* is a first-class answer that means
    drafting new, and a PINNED workflow may be refused only EXPLICITLY, with a reason. Both
    are pure text — the selection call, the pin/shortlist/force-cold flow and the parse of
    the answer belong to the caller.
  - **The cold path is byte-identical without a bridge** (the F47 works-both-ways rule),
    pinned by test: no new event fires and no starting draft appears anywhere in the prompt.
  - **`src/reuse.js` — the D7 ENVELOPE and the REUSE RUNNER.** hamr's sentence made
    executable: *"we ask user for cost/time and how many workflows to try before starting
    new like $5 and 30 mins x2 then start anew if both red"*.
    - **`validateEnvelope(input, { job? })`** — `{ perTryBudgetUsd, perTryWallMs,
      bridgeTries }`, **all three required and explicit, no defaults** (a defaulted cap is
      a silent second ceiling); `bridgeTries: 0` = force-cold. The envelope may only
      **TIGHTEN** the signed spec — a per-try number above `job.budgetUsd`/`job.maxWallMs`
      is `envelope-widens`, never a silent raise.
    - **`resolveTrySpec(job, envelope)`** — the per-try spec every try runs, cold leg
      included. Tightening moves the SPEC HASH, so a tightened run is a new spec VERSION
      the operator signs; `runReuse` passes `approvals` straight through and cannot forge
      one. An envelope equal to the spec's numbers is hash-identical.
    - **`selectBridge({registry, job, ask, provider, pinned?, shortlist?, forceCold?,
      exclude?})`** — ONE model call on the caller's drafter-tier provider (none is
      constructed inside), parsed through the repo's one `extractArtifact` into a strict
      `{choice, reason}`. `forceCold` and an empty candidate set skip the call for $0. A
      name outside the listing is a red, never used. **A pin does not bypass the call**
      (D3): it is stated in the prompt, and an answer naming anything else returns
      `{refused: true}` — the substitute is NOT adopted and the decision goes back to the
      operator. Cost metered and reported (F6).
    - **`runReuse({job, approvals, registryDir, envelope, patient, workdir, provider,
      emit, …})`** — selection → try → box → next try → cold. Selection re-reads the
      registry per try with the tried names excluded; **a green ENDS the loop**; tries
      exhausted falls through to a cold run under the same per-try numbers, whose green
      mints a new bridge for the job slug (or appends if that name already holds greens —
      clobbering a green is what R1 exists to prevent), and whose red writes nothing (the
      entry bar is a green). Every non-green return is decision-ready. The three answers
      **no further try could change** — `unapproved-spec` (a tightened envelope is a new
      spec version, signed not inherited; the decision hands over the exact hash),
      `job-red`, `smoke-red` — end the run where they happen instead of reproducing
      themselves down the whole envelope. A cold green also REFUSES to mint over a file of
      that name it could not read (`mint-collision`): an unreadable entry is not an absent
      one, and whatever greens it held are gone once overwritten.
    - **`REUSE_GRADED_RED`** — only `escalated` demotes: the terminal where the close
      judged the tree, the fix loop spent its attempts with money still on the table, and
      the close was still red. Every other non-green outcome is a CASUALTY recorded under
      its own name (`cap-halt`/`wall-halt` governance, `provider-red`/`step-stalled`
      transport, `close-red` the close FAULTING and rendering no judgment, `recipe-stale`
      refused at the door, `plan-red`/`step-red:*`/`check-red` stopping before the close
      ever judged). Full detail still lands on the history row.
    - **F45 made visible instead of thresholded.** A try's budget must fund the attempt
      PLUS its close, and nothing in-process can know what a close costs — so **no
      threshold is invented** (threshold-setting is arbiter territory, from a measured
      base rate). Instead every try row carries `spentUsd` vs `capUsd`, `wallMs` vs
      `wallCapMs`, `capBound`, `wallBound` and **`closeReached`**: a cap that died before
      any grading is a fact on the row, not an inference.
    - **New spine events:** `reuse-start`, `selection-result`, `try-start`, `try-end`,
      `bridge-write`, `reuse-end`, plus `envelope-red`. **New escalation categories**
      `reuse-exhausted` / `selection-refused` / `selection-red` / `registry-red` /
      `envelope-red`, all added to the ledger's executable excluded-set — the envelope and
      the operator speaking, never a library failing (a real transport fault out of the
      selection call still classifies as `provider-red`).
  - **`selectionPrompt(listing, ask, pinned?)`** gained the optional pin argument, so the
    pin sentence has ONE spelling rather than being assembled by each caller.
  - **`scripts/run-reuse.mjs`** — the reference operator runner: `--job` / `--registry` /
    `--budget` / `--wall` / `--tries` (+ `--pin` / `--force-cold`), approval gate on the
    RESOLVED per-try hash, seed refusal (it never resets the patient for you), F67 outside
    watchdog sized for the SUM of the tries, gate-audit relocation, secrets scan, and a
    sleep-inhibitor note in the header (F72 — a suspend freezes every guard, including the
    watchdog).
  - **RESUME AFTER A KILL (module C).** A killed reuse run comes back losing as little as
    possible — hamr's ruling: *"money, signature and checkpoint (starts from where it
    stopped) if mid loop, restart that loop"*.
    - **`readResume(events, {deathAt?})`** turns a dead run's OWN spine back into the
      state a resume continues from: which tries completed (never re-run, bridges still
      spoken for), whether a try was mid-flight (a `try-start` with no `try-end` — never
      graded, so never consumed), what that attempt already spent in money and wall, and
      which signed envelope the spine belongs to. Spend is summed from `worker-round`
      ONLY — the same event `runJob`'s ledger accounts — so a selection call's cost is
      never attributed to a worker (F45); a restarted try DECLARES its inherited fold on
      its own `try-start`, so a resume of a resume folds once rather than double-billing
      an abandoned attempt. A try whose `job-end` landed is COMPLETE, not restarted, and
      a registry row lost to the kill is named (`r1Missing`), never re-derived.
    - **The remainder, never a fresh allotment.** `runJob` gained `priorSpentUsd` /
      `priorSpendComplete` / `priorWallMs` and `createClock` gained `priorElapsedMs`: the
      killed attempt's spend and time FOLD IN, so the restart runs under what is left of the
      SIGNED per-try numbers. The caps themselves are never rewritten — they are in the spec
      hash, and editing them would need a signature nobody typed. An unfundable remainder caps
      honestly (`cap-halt`, or `wall-halt` below one close timeout) having launched
      nothing. **A floor stays a floor across the resume:** if any round inside the dead
      attempt came back unpriced, `priorSpendComplete: false` rides one-way onto every
      `job-end` this run emits, so a resumed attempt states a floor instead of an
      exact-looking total (F6 — it was previously computed and recorded on `try-start` but
      never reached the component whose terminal says so). The restart fold reads ALL four
      of `runJob`'s floor causes: a landed resumable `job-end` carrying
      `spendComplete: false` (a stall, or a call cut mid-flight) floors the fold exactly
      like a declared prior floor or an unpriced round (F83's laundering finding, fixed;
      the no-`job-end` killed-mid-flight restart is control-pinned unchanged).
    - **`runReuse({… resume})`** seeds the completed tries, restarts the mid-flight one
      against the SAME workflow with no second selection call, and carries on into
      whatever the envelope still authorizes. It refuses (`resume-red`, ledger-excluded)
      a seed signed under a different envelope, or a restart whose workflow has left the
      registry. New spine event `resume-start`; `try-start` gains the declared fold.
    - **`resumeTreeGate({head, seed, dirty})`** — a resumed patient is CONTINUED, never
      reset: the dead tries' edits are real progress. Only HEAD moving off the seed (a
      commit or rebase under the dead run — operator intervention) stops it.
    - **`makeSpine(file, {startSeq})`** so a resumed process continues one append-only
      log with `seq` still monotonic, and **`scripts/run-reuse.mjs --resume <runid|path>`**:
      it refuses a spine that is missing, corrupt mid-file, already terminal, or whose
      process is STILL ALIVE (pid from the run's new `runner-start` record and the
      watchdog report, discriminated by `/proc/<pid>/cmdline` because pids are recycled),
      prints both hashes on an envelope mismatch, previews the whole reconstruction
      before you sign, archives the killed run's watchdog record so it cannot be read as
      this run's, and sizes the watchdog for the REMAINING work.

### Changed
- **`capRuns` retires as the CLOSE-FIX loop's governor** (PRD v1.46 §4). That loop now ends on
  the same 2-strike no-progress rule the step ladder uses, read off the close's own per-stage
  numbers rather than repeats and writes. Validated by a $0 replay over every archived fix
  loop before the build: 0 greens harmed (all three historical fix-loop greens converted in
  ≤ 2 verdicts) and 1 real waste case caught (dead flat at 2 errors for 7 consecutive fix
  verdicts until the wall killed it). `capRuns` survives ONLY as the bound for a close whose
  output carries no number at all — a governor that cannot see the variable must not be the
  governor — and lifts the moment a stage reports a comparable number. Money and the wall keep
  every bit of their authority. The exhaustion terminal is unchanged in both category
  (`cap-halt`) and outcome (`escalated`); `ralph`'s `ladder` option is now an INTERFACE two
  governors implement, with an optional `terminal()` that overrides the exhaustion prose only
  (the step ladder's copy offers a replan and there is no planner at the close). Every `ladder`
  spine record now names its `governor` (`step-ladder` | `close-trend`). The wall-halt readout
  no longer quotes `capRuns` as a denominator, because it no longer governs.
- **A plan step is bounded by PROGRESS, not by a count** (`src/ladder.js`; F77–F79). The step
  loop's fixed iteration cap is replaced by a strike ladder: a *strike* is a red iteration that
  repeats an already-seen gap (matched against a seen-set for the whole step, never just the
  last one) or made no gate-audit writes (the F32 record-count instrument — never `git status`,
  never a tree diff); strikes are sticky and `strikeLimit` of them (new shell option on
  `runJob`/`runPlan`, **default 2**) ends the step. Gaps are normalized for comparison only —
  timing bytes dropped, counts and file names kept — so a shrinking error count reads as
  progress. The wallet, the wall, the variance meter and the stall fuse keep every bit of their
  authority; the exhaustion terminal is the same `cap-halt`. Measured motivation: two
  calibrations died `step-red` while still converging with money and wall unspent; a $0 replay
  over 110 archived step ladders showed every converging red continuing and thrash ending
  same-or-one-earlier. **`capRuns` now bounds the CLOSE-FIX loop only.** New per-iteration spine
  record `ladder`; exhaustion records carry `strikes`/`strikeLimit`/`distinctGaps`.
- **The replan brief names the MECHANISM.** An exhausted step now tells the redrafting planner
  which shape ended it (converging-cut / stalled-no-write / repeated-gap, with iteration numbers
  as evidence), its gap trajectory, and how much money and wall the stop left unspent (time
  reported UNBOUNDED when no wall was set, never `0`) — replacing *"it ran N attempts and its
  exits were still red"*, which named no mechanism and read identically for opposite failures.
- **Layer R's VERBATIM ratchet stage is retired on the STEP path** (hamr's ruling): fixation is
  a repeat, so a fixated step strikes out before the fourth iteration can open. The stage stays
  reachable in the close-fix loop and fully unit-covered; Layer R still ships OFF by default.

### Deprecated
- **`steps[].attempts` is retired and INERT.** It is no longer offered in the drafting prompt
  and the runner ignores it. It is still ACCEPTED by `validatePlan` — stored bridge plans carry
  it, and a plan minted under one runner's number must not red under another's — with the shape
  still checked and the old `<= capRuns` ceiling dropped. It was TIGHTEN-only, which made the
  correct heal for a converging step inexpressible. `validatePlan`'s `capRuns?` option is
  removed with the ceiling it fed (it existed only to bound `attempts`; an extra property is
  ignored, so no direct caller breaks).

### Changed (the close-stage AXIS SPLIT — hamr: "#1 fix")
- **One POPULATION per close stage, so unlike numbers can never share a trend series.** The
  trend reads one bucket per stage NAME, and a stage name is not an axis: `typecheck` red
  either `N error(s) in <scope>` (the in-scope faults) or `the target files are clean but M
  strict error(s) exist outside them` — a different population, reached only once the first is
  zero — and `suite-green` mixed a failure count with an executed-count floor. A run crossing
  either seam donated two genres to one series, so a 29 → 4 across it read **converging** and
  would have recommended a top-up on work that had only swapped which wall it was behind.
  Every mixed stage in the six `u-*` closes is now split: **`typecheck-outside`** carries the
  outside-scope population immediately after `typecheck`, and **`tests-kept`** carries the
  executed-count floor immediately before `suite-green`. Each new stage sits exactly where its
  branch already ran, so the gate sequence is byte-order identical to the old single-stage
  walk and first-red-wins is unchanged; `litectx`/`spawner` `typecheck` was verified
  single-population and left alone. `src/trend.js`'s KNOWN LIMIT is rewritten as the historical
  record plus **the law for close authors** — the remedy for a mixed stage is that close's stage
  list, never a detector taught to tell two prose shapes apart (the F49 precedent).
  - **All six `u-*` spec hashes flip**, by construction: a close's stage names are in the
    signed spec, so the runner refuses every one of them until it is re-signed. That is
    refuse-until-re-signed working, not a migration to smooth over.
  - **Stored bridges whose `closeStageNames` predate the change refuse to load** — the load
    gate's close-stage check is the doctrine that a changed close is a different KIND of job.
    `aurora-u-spawner` and `litectx-u` are in that state now and are re-minted by a green under
    the new close, never edited into agreement.
  - **The F28 trim announcement is restored** where the split surfaced its loss: the
    outside-scope branch pre-sliced its own echo, silently suppressing the "trimmed" notice a
    gap bound must announce (a 341-line elide is visible again).
  - **New `tests/close-stages.test.js` (20 tests)**, including a can-it-fail pre-flight against
    the pre-split tree, spec↔script stage-list agreement over spawned real closes, and the
    29 → 4 repro reading as two stages with a same-stage contrast proving the test can fail.
    Live `$0` validation: pulselog green across all four split stages, baremobile
    `typecheck-outside` RED at 381 reading correctly as its own series. **1007 tests.**

### Fixed (whole-branch review, 2026-08-05 — 4 opus finders over `main...layer-3-reuse`; F84)

*Every confirmed finding fixed, each verified against source before it was believed; no fix
forced, and three finder claims corrected in detail during the fixing.*

- **CRITICAL — the close trend's BLIND CAP was a one-way latch.** `capRuns` survives as the
  fallback for a close whose output carries no comparable number, and it was armed by
  "has this leg ever compared anything" — which a bare STAGE ADVANCE satisfies, on
  essentially every run that does any work at all. One advance therefore disarmed the
  fallback **permanently**: a later run of numberless reds (the shipped aurora TESTGEN
  `verdict` stage is exactly that shape) accrued neither a strike nor a blind tick and was
  bounded by money and the wall alone, where the retired count would have stopped it.
  Reproduced by execution before the change — 27 iterations, no terminal. The cap now bounds
  the **consecutive uncomparable streak**: it lifts the moment the instrument can read and
  **re-arms the moment it cannot**, binding a recovered run never and a blind-from-birth run
  on exactly the iteration it always did (pinned byte-stable by test, at every cap). The
  `report()` `blind` flag follows the same question — a live streak IS blindness, so the
  terminal no longer offers "0/2 strikes" as the reason a loop it did not strike out was
  stopped.
- **`priorFloor` no longer requires money to have been spent.** `runJob` derived it as
  `spentUsd > 0 && priorSpendComplete === false`, so a resumed leg inheriting a fold of **$0
  that was not exact** — every round of the dead attempt unpriced — came back reading as an
  exact zero. A floor OF zero is still a floor (F6). Read off the flag alone now, and the
  onward `job-start` declaration is emitted for that case too (`spentUsd > 0 || priorFloor`),
  which is the only field that can carry the unknown forward.
- **A reuse RESUME's halt readout now spans the chain.** `restart.grades` was computed by
  `readResume`, declared on the record, and then handed to nobody: only `scripts/run-u.mjs`
  passed `resumeGrades` on. `runReuse`'s own per-try execution now threads it into `runJob`,
  so a restarted leg's `money-halt`/`wall-halt` trend judges the RUN rather than restarting at
  this leg's first close and reporting `flat` — *revise the goal* — on a run that was
  converging when its allowance ran out. `resume-start`'s `restart` states
  `gradesInherited` (a COUNT; the seam carries stage names and numbers, never a close byte),
  and only when there is one — the cold path is unchanged.
- **The `money-halt` record carries `spendComplete`.** `remainingUsd` is `budget − spent`, so
  a run whose spend is a FLOOR has a remaining that is a CEILING; quoting it to four decimals
  read as the number. `runPlan` takes the ledger's own `spendComplete` (one spelling of the
  four causes, never a second arithmetic) and states it beside the figure — the same duty
  `wall-halt` has carried since W-2.
- **A try row's ROUNDS fold across a resume, like its money and its wall.** A restarted try
  reported only the restart's turns against a span its `$` already covered both legs of.
  `try-start` declares `priorRounds` (including when it is `null`: absence means a spine older
  than the field, an explicit null is a predecessor that could not count its own turns — and
  an unfoldable count stays `null` rather than becoming the half this leg can see, F6). The
  inherited-graded row's `wallMs` is likewise measured to the try's **own terminal** now, not
  to a kill that may have landed minutes later.
- **The replan brief no longer calls an IDLE strike-out "converging".** The sentence was gated
  on repeats alone, so a step that wrote nothing in any iteration was handed *"no file was
  written in iteration(s) 1, 2"* and *"the step was converging"* in the same paragraph — to
  the one channel the redrafting planner adapts to. Both signals gate it now; a moving exit
  output on a step that wrote nothing is a close re-running, not work converging.
- **`planPrompt`'s JSDoc was detached from `planPrompt`.** An intervening helper landed between
  the block and the function, so every parameter shipped as `any` in the generated `.d.ts`.
  Reattached; no behaviour change, and the types are the contract.
- **W-2 on the LAUNCH side: a zero wall remainder now REFUSES, loudly.** `--wall-ms 0` reached
  `scripts/u-watchdog.mjs`, which defaulted a non-positive value to `null` and armed **no
  deadline at all** while the runner's own banner still advertised one — a guard reading zero
  and saying nothing. The watchdog now refuses any PRESENT-but-unreadable numeric flag
  (`0`, negative, garbage) with exit 2, while an OMITTED `--wall-ms` stays the legal unbounded
  choice with the stale trigger armed. Both runners refuse above the spawn, before the key and
  before the patient: `scripts/run-u.mjs` on an exhausted resume remainder, `scripts/run-reuse.mjs`
  on `plannedWallMs <= 0`. **Two zeros, two levers** — a restart whose wall is burned wants
  `--wall` (NO WALL LEFT), a run whose authorized attempts have all run wants `--tries` or
  nothing (NOTHING TO ARM) — because naming the wrong lever sends the operator to re-sign a
  number that buys no attempt. Both are in the approval hash, so either is a new signature.
- **`scripts/run-reuse.mjs` hardening.** A corrupt/truncated watchdog report can no longer abort
  a signed resume at the last gate (it is parsed once, defensively, and reused; the archive
  suffix falls back to the ARCHIVE moment so a second unreadable report cannot overwrite the
  first). `runner-start`'s `argv` is redacted **at the write site** with the shipped
  `redactSecrets` inventory — an append-only log that captures a key captures it forever, so an
  after-the-fact whole-file scan is too late. A trailing value-flag (`--tries` with nothing
  after it) now refuses instead of reading `Number('') === 0` and silently reshaping the run
  being signed. The header's deliberate-differences list gains the fourth: the end-of-run leak
  scan is a READOUT here, not a gate, because `runReuse` writes registry rows mid-run.
- **Archived runners annotated** (`reuse-preprobe`, `run-calibration-testgen`, `run-poc-layer2`,
  `run-probe-testgen`): their `CAP_RUNS` comments described the retired drafting-prompt
  interpolation, not the close-fix loop's blind fallback it actually is now.

- **Tests: 987 total** (from 959). The mutation-proven hole: a widening of `REUSE_GRADED_RED` — the
  set whose members DEMOTE a proven bridge — survived the entire suite, so the demotion table
  is now pinned outcome by outcome (`escalated` demotes; `step-red`/`cap-halt`/`wall-halt`/
  `provider-red`/`close-red`/`step-stalled`/`pricing-red` are casualties and proven stays
  proven). Plus the blind-cap backstop battery (blind-from-birth pin, streak-not-birth,
  never-fires-while-reading, recovery resets), the launch-side refusals at all three sites,
  the resume grade/round folds with their absent-baseline controls, the money-halt floor
  readout, and a first battery for `scripts/migrate-bridge-patient-slugs.mjs` (dry-run
  byte-identity, whole-file refusal over half-migration, name/filename disagreement — 4
  mutants killed).

## [0.6.0] — 2026-07-31

### Added
- **P — the worker's palette widens 6 → 14 verbs, and a step gains a vocabulary** (design
  record 2026-07-28). The plan surface exposed two of litectx's verbs and the agent could
  choose almost nothing about HOW a step ran (F56).
  - `TOOL_MENU` (`src/job.js`) is now four components: **write** (`write` · `edit`), **select**
    (`read` · `grep` · `recall` · `get` · `impact` · `related` · `recent`), **compress**
    (`compress` · `peek`), **isolate** (`stash` · `remember` · `forget`). Every verb maps to an
    EXISTING litectx/bare-agent implementation — the menu is an INVENTORY, nothing was built to
    fill it. Select/compress verbs are gate-judged as `read` actions through the same fence;
    isolate verbs write the `.litectx` STORE and carry their OWN gate action types, so a store
    park can never be counted as a tree write by the F32 `workerWrites` instrument. `run` stays
    locked at every layer.
  - New `WRITE_VERBS` / `STORE_VERBS` split: **neither class is read-capable**, so the scout's
    grant filters both, and a ceiling made only of them reds `invalid-value` at sign time (a
    write-only ceiling hands the scout an empty menu and it surveys blind).
  - Each component ships its F19 strategy line (`COMPONENT_STRATEGIES`, `src/tools.js`),
    composed into the persona only for components with a granted verb — capability without
    strategy is inert, and a strategy for a verb the worker does not hold is noise.
  - **Three new step fields, each legal set handed over as a MENU** (`src/plan.js`,
    choose-don't-describe): `model` (`sonnet` | `haiku`, `STEP_MODELS` — `opus` deliberately
    absent, hamr-assigned only, never plan-selectable), `attempts` (integer `1..capRuns`), and
    `scope` (one value from the same `legalScopes` menu `tree-changed` uses). All optional, all
    **tighten-only** — a plan may narrow the shell's caps and the signed fence, never widen them.
  - **Each field is WIRED or REFUSED, never silently ignored** (the F50 blind-instrument class):
    `scope` narrows the live gate fence (proven — an in-job-fence write denied by the step's own
    scope), `attempts` tightens `ralph`'s cap (proven — exactly one iteration), and `model` routes
    that step's worker through a new **`providerFor(tier)`** factory on `runJob`/`runPlan`.
    **A step naming a tier when the caller supplied no factory is a NAMED `interpreter-red` stop**
    — a wiring gap, not a plan defect — never a silent run on the default tier as if the choice
    had been honoured.
  - `scripts/run-u.mjs` supplies that factory (the tier→model mapping is the RUNNER's territory,
    never the schema's) and gains a `--model` tier flag, and now **deletes `.litectx` at every
    reset — cold means cold**: the isolate verbs persist across runs, so an uncleaned store would
    leak run N's memory into run N+1's "cold" baseline and quietly poison the reuse rung's OFF arm.
  - The U job specs widen to the full catalog, which is a NEW spec hash and therefore UNSIGNED
    until hamr's explicit in-turn approval — widening the menu never silently changes a signed
    spec's meaning.
  - POC-first paid three times before a line of module code (recall hits carry no id — the path
    IS the key; `impact`'s `confirmed`/`mentions` are counts, not arrays; `purge()` covers neither
    stash nor memory, so a cold reset must delete the store). The tool tests run against a REAL
    LiteCtx over a real fixture: the impact-shape test failed once against live data and was fixed
    from the measured shape, not the assumed one.
- **F66 — the in-process stall fuse** (`src/stall.js`): bare-agent's `timeoutMs` bounds
  socket INACTIVITY (resets on every byte), so a slow-but-trickling call hung a run for 274
  minutes (U run ms3197n8). The fuse's heartbeat is a completed ROUND — no round for 5
  minutes abandons the call and silently reissues it (self-heal, hamr's ruling); three
  stalls throw `step-stalled`, the third replan trigger. Validated on the paid surface: a
  real slow call stalled and its reissue answered; three real in-flight calls abandoned at
  the ceiling; late answers from abandoned sockets swallowed. Mutation battery 6/6 (the
  surviving mutant was a real hole matching the production failure shape — fixed).
- **F67 — the outside watchdog** (`scripts/u-watchdog.mjs`): U run ms3jh76q froze its event
  loop 81.5 minutes and every in-process guard froze with it. A separate process sharing
  nothing with the run — reads one file's mtime, calls kill(2), records the reason on disk
  BEFORE the signal. Two triggers: stale spine and wall+grace. Battery includes a
  hard-frozen-loop victim (`for(;;);`) — the exact case it exists for. Mutation 5/5.
- **Event-loop lag sampler** in `scripts/run-u.mjs`: records any ≥3s loop block with
  from/until timestamps to `<spine>.lag.jsonl` — the instrument that localized the
  spawnSync-close blocks (below) on its first run.
- **BREAKING for plan authors — `step-scope-escape`: a scoped step's TARGET must sit inside
  its OWN narrowed scope** (`src/plan.js`, W3). A plan that validated before can red now. A
  step may narrow the signed fence with `scope`, and `runPlan` builds that step's gate from
  the narrowed prefix — so a target inside the signed fence but outside the step's own scope
  was a write the gate denied on every attempt: the step burned its whole attempt budget on
  refusals with no red anywhere, because each half was individually legal and nothing checked
  the PAIR. The rule binds WRITES, not observations, and the exit arms were measured against
  `src/exits.js` rather than assumed. `tree-changed` reds only when its scope is DISJOINT from
  the step's — a scope that CONTAINS the step's contains its writable ground and fires exactly
  when the narrow one does, and the menu is shallowest-first while the prompt says copy one
  value, so containment would tax the likeliest draft (the F60 class `legalScopes` exists to
  remove). `artifact-written`/`json-valid` paths carry NO step-scope red at all: the evaluator
  reads and parses the named file and asks nothing about who wrote it, so a path naming a
  PRIOR step's artifact is legal AND satisfiable under strictly-sequential v1 — a red there
  would claim a constraint the evaluator does not impose. An off-menu `scope` carries no
  narrowing (it already redded): one defect, one red.
- **Four documented names are now actually exported** (`src/index.js`): `runStages`,
  `checkMenu`, `STORE_VERBS` and `stageClose`. Each was named as adopter-reachable in this
  CHANGELOG or in `bareloop.context.md` while the index never handed it out — a
  documented-but-unexported name is a false contract the adopter discovers by importing it.
  `tests/index.test.js` pins the documented surface by name (a NAME check; each export's
  semantics stay owned by its own module's tests), so the docs and the index cannot drift
  apart silently again.
- **A per-payload cap on the isolate verbs** — `ISOLATE_MAX_BYTES` = 64KB, hamr's threshold
  (`src/tools.js`). `ctx_stash`/`ctx_remember` write the `.litectx` store, which the
  writeScope fence does not judge: the one worker surface that writes UNGATED bytes, and
  unbounded it grows for as many rounds as the wallet funds. Over-cap comes back as a refusal
  RESULT naming the actual size and the limit — worker feedback, never a throw (throws stay
  the BA-4 param-guard class) — and nothing enters the store; both tool descriptions state
  the bound. The residual is named rather than hidden: this bounds ONE PAYLOAD, and N
  distinct ids are N payloads, so the aggregate stays unbounded. An aggregate cap is a
  threshold, and thresholds are hamr's call.
- **`step-stalled` has its own DECISIONS entry** (`src/ralph.js`). F66's terminal fell through
  to the generic default, which points a human at the interpreter — the one component that did
  nothing wrong. A stall is not a fault: the socket stayed alive the whole time (that is the
  measured mechanism), so the entry says so and leads with the planner's lever (replan) instead
  of sending anyone to debug transport.
- **`ctx_impact` ships litectx's hedges** (`src/tools.js`), as `caveat` lines. litectx's impact
  is deliberately asymmetric — over-count safe, under-count dangerous — so "isolated / low
  risk" only ever ships HEDGED, and dropping the caveat left `risk low — 0 confirmed caller(s)`
  reading as a licence to change the symbol freely, the one act the asymmetry exists to
  prevent. The spine's `hits` field is counted BEFORE the caveats are appended and keeps its
  old meaning (impact content) — a caveat qualifies the count, it is not more of it, and
  re-meaning a shipped field is how a field stops measuring what its readers think it measures.

### Fixed
- **The close-fix loop laundered a transport casualty into a flat `escalated`**
  (`src/planrun.js`). The step loop restores an escalation's own category (F11: the outcome and
  the spine escalation must agree); the fix loop did not, so a `provider-red` raised there came
  back as `escalated` — and `run.js` keys the F44 `spendComplete:false` floor on the OUTCOME, so
  the run reported an exact-looking total for a call that may never have billed back. Now
  mirrored. Found by the hardening pass, PARKED, and fixed only on hamr's explicit go.
- **The close-fix loop could not tell a drained wallet from spent attempts** (`src/planrun.js`,
  F45 class). The shell spells BOTH terminals `cap-halt` — attempt-exhaustion and a money-gate
  halt thrown mid-attempt — so the category alone cannot split them and only the wallet can.
  The fix worker's gate is built with the wallet at its MOST drained (every step's spend is
  behind it), which is precisely where a money cut masquerades as "the fix failed" and becomes
  a false capability read. The fix loop now reads the wallet exactly as the step loop does: a
  drained wallet returns `cap-halt` (the resume-to-cap checkpoint — the stop IS the
  checkpoint), attempts spent with money still on the table stays the designed `escalated`
  terminal ("the close is still red"). Reachability validated before the fix: nothing guards
  money between the last step and the close. Verdict routing is arbiter territory — fixed only
  on hamr's explicit go.
- **`ctx_recall` was blind to the memory axis, so `ctx_remember` was write-only through the tool
  surface** (`src/tools.js`). The isolate strategy promises *"record a durable conclusion with
  `ctx_remember` so a later step can `ctx_recall` it"* — and the recall handler hardcoded
  `kind: 'code'`, so no note ever came back. The library-level round-trip test could not see it:
  it called `lc.recall` directly, not the verb the worker holds. Recall now queries the fact axis
  alongside code and returns each note on a line labeled `memory` with its BODY inline (capped at
  400 chars, so a bloated note cannot page the context). The body rides because a note is a
  CONCLUSION, not a pointer — there is no worker verb that dereferences a memory id. Same parked-
  then-explicit-go path as above.
- **The aurora U close type-checked another repository** (`scripts/u-spawner-close.mjs`):
  mypy's `explicit_package_bases` named the patient's files `packages.spawner.src.*`, so
  sibling imports fell through to the editable install — a symlink to a DIFFERENT aurora
  checkout. Proven with a planted probe, fixed with `MYPYPATH`; latent not active (seed
  error count unchanged, both prior greens re-verified under the fixed instrument).
- **The stall fuse could be disarmed by the very call it abandoned** (`src/stall.js`, F70). An
  abandoned call is not dead — it keeps streaming (ms3197n8's socket lived 274 minutes past
  the fuse) — so a late beat from that corpse re-armed the watch timing its REPLACEMENT, and
  the replacement could then hang forever without tripping the fuse built for exactly that.
  One shared `Loop` compounded it, letting a corpse's round bound stop the live call. Now
  generation-scoped: `watch`/`beat`/`isCurrent` all carry the generation of the call that
  issued them, and each issued call gets its own `Loop`. Orphan rounds stay metered — an
  abandoned call may already have been billed.
- **The outside watchdog could kill a stranger, or kill a live verdict**
  (`scripts/u-watchdog.mjs`, `scripts/run-u.mjs`, F70). Liveness was `kill(pid, 0)`, which
  answers "does SOME process hold this pid" — and after the SIGKILL/OOM case the watchdog
  exists for, the kernel can recycle that pid onto an unrelated process. Liveness is now the
  PARENT LINK (`process.ppid === pid`), which pid reuse cannot forge, and a guard aimed at a
  non-parent REFUSES to arm at startup (exit 2, no marker) rather than running as a
  plausible-looking guard pointed at nothing. Separately, its stale-spine window was sized
  BELOW the longest legal silence — `runStages` emits nothing between stages, so a legal close
  can be quiet for `closeTimeoutMs × stages` — and is now sized from the spec's own stage count
  plus a margin. Test fixtures rewritten so the victim spawns its own watchdog: the only shape
  that exercises the real parent link. **That closed the stale trigger's half of "kill a live
  verdict" only:** the DEADLINE trigger still killed on the clock alone, on a wall grace whose
  default covered one close stage, and hamr ruled the whole trigger must read activity before
  it signals — the redesign is under *Changed*, below.
- **The ledger counted every stall as a bareloop bug, and then aimed it at the wrong package**
  (`src/ledger.js`, F70 + review). `classifyIncidents` had no branch for `step-stalled`, so the
  F66 fuse's own terminal fell through to "unclassified escalation category" — real upstream
  evidence filed as a fake defect of ours. It was first routed through the TYPED-LIB branch
  `interpreter-red` uses, and the rendered ask refuted that: `StallError` stamps
  `lib: 'bare-agent'` at the throw site, so a live ask read *"bare-agent: the provider path
  failed — worker stalled…"* when **nothing observed the provider path fail**. A stall is the
  ABSENCE of beats. `step-stalled` is now a NAMED member of `EXCLUDED_ESCALATIONS` beside
  `cap-halt` and `wall-halt` (operator ruling, on the wall-halt shape): our own governance
  firing is not an upstream bug, and the stall evidence still rides the spine's own escalation
  event, which is where a real ask would be sourced from anyway. Excluded by name, never
  silently dropped — the excluded-set is executable and counted.
- **`checkMenu` expanded `needs` one level only** (`src/job.js`, F70), so a chain of
  prerequisites ran incomplete — reproducing the false red `needs` exists to prevent, one level
  deeper. Now a transitive fixed-point walk, ordered by close position, visiting each stage at
  most once (cycle-safe by construction).
- **`ctx_impact` printed `calls undefined:undefined` for every callee** (`src/tools.js`, F70).
  litectx returns `defs` and `callers` as objects with a path and a line, but `callees` as bare
  NAMES; the readout assumed the object shape uniformly.
- **The aurora U close floored on tests PASSED, not EXECUTED** (`scripts/u-spawner-close.mjs`,
  the F40 class recurring in a close written after the rule was minted). A skipped or deselected
  test could hide a red without pushing the passed-count under the floor, and only one summary
  bucket was read. Now floors on `executed = collected − (skipped + deselected)` and sums every
  red tally; validated on the real patient (209 executed).
- `WRITE_VERBS` was declared twice — `src/plan.js` held its own frozen copy of `src/job.js`'s
  array, so a third write-class verb could land in one and not the other. `plan.js` now
  re-exports the one inventory (identity-tested, not deep-equal).
- **One defect, one red:** the mailbox rule fired on a step whose `tools` grant failed to
  parse, deriving a second red from a false default on top of the correct
  `missing-required`/`invalid-value` for the bad field. It now fires only on a PARSED grant —
  the step's hands are unknowable otherwise, and the real defect already redded.
- **The retrieval verbs' line numbers are named as ONE 0-based handle space**
  (`src/tools.js`). `recall`, `get` and `impact` all print the index's own 0-based positions —
  one lower than the line an editor shows — and each now says so in its own tool contract. The
  tempting alternative (render `impact` 1-based, since its numbers look display-only) was
  tested against a real index and REFUTED: `impact`'s def range dereferences through `get`
  verbatim and `recall` prints the same number for the same chunk, so renumbering one tool
  would print two numbers for one chunk and turn `get`'s clean chunk-boundary refusal into a
  guessing game.
- **The wall clock advertised a one-stage close** (`src/clock.js`, `src/planrun.js`, W5).
  Enforcement is `maxWallMs + closeTimeoutMs` only when the close is ONE command; a staged
  close (PRD v1.28) runs its stages one at a time and hands EACH the full `closeTimeoutMs`, so
  a 4-stage close at 900s is 60 minutes of close, not 15 — and the run's own outside watchdog
  already sized its stale window that way, which made it the same arithmetic disagreeing with
  itself. `createClock` now takes `closeStages` (threaded from `stageClose`, the ONE staging
  the runner executes — never a second count), `enforcedMs` is the one expression both the
  advertised record and the worst case are computed from, and `report()` puts `closeStages` on
  the `wall-clock` record: without it a reader seeing enforced 90min against a requested 30min
  cannot tell one 60-minute timeout from four 15-minute stages, and an unexplained gap is
  exactly the number a later reader rounds back down to the requested one. The `MIN_WALL_MS`
  floor is deliberately left at one stage — a threshold is operator territory, parked in
  PRD v1.39 rather than re-derived here.
- **A run that ABSORBED a stall reported its spend as exact** (`src/run.js`, W1). The terminal
  `step-stalled` already carried `spendComplete: false`; the common case does not reach it —
  the F66 fuse abandons the hung call and silently reissues it (self-heal), and an abandoned
  call is not a call that was never billed. So a run that stalls and then ends green, escalated
  or at the cap also holds a FLOOR, not a total. `runJob` now watches the `stall` event and the
  flag is one-way: any absorbed stall makes `spendComplete: false` on the job-end, whatever the
  outcome. The same honesty applies to the wall: a `wall-halt` that cut a call mid-flight
  (`cutMidCall`) reports a floor, while a wall stop read BETWEEN iterations — where no call was
  in flight — stays exact.
- **The ctx verbs' spine channel was unscrubbed** (`src/planrun.js`). Every field a `ctx-tool`
  event carries is MODEL-CHOSEN text — a recall query, a stash id, a symbol, a path the worker
  spelled — and the spine is append-only: a log that captures a key captures it forever. The
  emitter is now scrubbed once at the WIRING, with the same ONE inventory (`SECRET_PATTERNS`)
  the close output goes through, so a new ctx verb cannot forget it — seventeen scrubbed call
  sites would have been seventeen chances to.
- **A failing `json-valid` exit could put file bytes on the spine** (`src/planrun.js`). An exit
  detail is supposed to be names and counts, but `json-valid` embeds `JSON.parse`'s own message
  and V8 quotes a window of the SOURCE inside it — a body of 20 characters or fewer is quoted
  WHOLE, and the short-prefix secret shapes (`xoxb-…`) fit inside that window — so the detail
  can carry file bytes the WORKER chose, into a log that is append-only forever. `runPlan` now
  scrubs every detail once at the `judge()` boundary, with the same ONE inventory
  (`SECRET_PATTERNS`) the close output and the ctx-verb channel ride through. The boundary is
  the place, not the three consumers below it: the same details become the `exit-eval` record,
  a fault's escalation `detail`, and the worker gap ralph puts on the spine as
  `close-verdict.gap` — scrubbing at the source makes the leak inexpressible, scrubbing per
  consumer makes it something the next consumer has to remember. `evalExits` itself is
  untouched and does NOT scrub; it is a public export, so an adopter wiring its results into
  their own log applies their own redaction.
- **The stall fuse could reissue a call past the run's wall** (`src/stall.js`, L4). The clock is
  consulted where a ROUND completes and after a step returns; a stall completes no round and
  returns from no step, so nothing read it between the wall passing and the next reissue — a
  worker stalling at its wall could be reissued for up to `maxStalls × stallMs` of calls the run
  had already declined to authorize. The watch now takes the wall as a callback and reads it
  FIRST, before the decision to spend again: past the deadline it gives up as `wall-halt`
  (never `step-stalled`, which is a replan trigger — there is nothing left to re-allocate, and
  the only remedy is `maxWallMs`). Not a retreat from the self-heal ruling: self-heal is what a
  run does with time left.
- **A close that refused SIGTERM hung the run forever** (`src/ralph.js`). On a fault
  (`ENOBUFS`, timeout) the child is asked to leave, but SIGTERM is a REQUEST — a runner with
  its own handler or a trapping wrapper can decline it — and there was no second deadline, so
  no `close` event ever arrived and the run's only remaining stop was the out-of-process
  watchdog. A 2s grace, then SIGKILL, which nothing can refuse; the timer is `unref`'d so it
  can never hold the host loop open (F68's whole point) and cleared on `close` so it cannot
  fire at a child that already left. Verdict semantics are untouched: the FIRST fault already
  named the outcome and the kill only enforces it.
- **The ReDoS detector mis-parsed an EMPTY character class and passed the hazard through**
  (`src/plan.js`, F49). The scan carried the POSIX rule *"a leading `]` is a literal member"* —
  which is not JS: `[]` is the EMPTY class and `[^]` the any-char idiom, and both CLOSE at that
  first `]`. Skipping it ran the scan past the class's real end and swallowed every quantifier
  after it, so `x[^](a+)+$` read as SAFE while `RegExp.test` on it does not finish in 15s on a
  31-char body — an agent-authored exit pattern that passed validation and then hangs the run's
  event loop, which is the whole failure F49 exists to make inexpressible. A false NEGATIVE is
  the dangerous direction, so the scan now follows JS. Four cases join `REDOS_BAD`
  (`x[^](a+)+$`, `(([^]+))+`, `(([]a+))+`, `[^]x(a+)+`). **The monotonicity claim is stated
  honestly rather than assumed:** this is a PARSE correction, not the add-rejections-only
  tightening F49's rule contemplates, and it is not rejection-monotonic by construction.
  Measured over 14,862 compilable generated patterns (2,369 previously rejected), exactly 2
  rejections disappear — both pathological `[]`-bearing shapes whose old `true` came from the
  very misparse being fixed, both verified to finish `RegExp.test` in ~0ms — and every entry of
  the checked-in `REDOS_BAD`/`GOOD`/`OVERREJECTED` corpus is unchanged. The claim is "measured,
  no hazard lost", never "monotonic by construction".
- **The isolate verbs wrote model-authored text into the tree unscrubbed** (`src/tools.js`,
  `src/validate.js`). `ctx_stash`/`ctx_remember` park worker-chosen bytes in
  `<workdir>/.litectx` — a file INSIDE the tree that outlives the step and reads back inline
  through `ctx_recall` — which is the hard line's own sentence (*a record that captures a key
  captures it forever*), one hop away from the spine it was already written for. Both the
  PAYLOAD and the KEY now go through `redactSecrets`, a new export housed beside the inventory
  in `src/validate.js` so detection (`scanSecrets`) and redaction read the ONE
  `SECRET_PATTERNS` list and cannot drift apart. It is IMPORTED, not injected: an injected
  redactor is one a future caller can forget to pass, and this leak has to be inexpressible,
  not optional. Every id-taking verb (`ctx_peek`, `ctx_forget`) scrubs on LOOKUP with the same
  transform, or a stash would be unreachable by the id the worker spelled; and the
  `ISOLATE_MAX_BYTES` cap is measured on the SCRUBBED payload — the one that actually enters
  the store — because a size read off the pre-redaction text reports bytes that never landed
  (the F6 blind-instrument class). The plan flow's own `scrub` collapses onto the same helper.
- **The gate audit was the one persistent channel still logging worker-chosen text in
  cleartext** (`src/planrun.js`). `gate-audit.jsonl` lives IN THE TREE and is append-only, and
  the `Gate` was built without a `secrets` config — so it ran on bareguard's default-on
  backstop, which covers `apiKey`/`authorization`/`Bearer …`/`sk-…` and nothing else. Measured:
  a `ghp_` token landed in cleartext through every model-authored identifier an action carries
  (an isolate verb's `id`, a path the worker spelled), and masked once the gate is handed
  `SECRET_PATTERNS`. Content was never reachable here — `toolAction` reduces a write to
  `{bytes}` — but the identifiers are raw model text. Third channel, same ONE inventory.
- **A plan `parse-error` could carry the DRAFT's bytes onto the spine** (`src/planrun.js`, the
  `judge()` precedent one layer up). A `parse-error` red's detail is `JSON.parse`'s own message,
  and V8 quotes a window of the SOURCE inside it — a body of 20 characters or fewer is quoted
  WHOLE, which is exactly the short-prefix secret shapes. That source is the model's draft, so
  the red rode onto `plan-validate`, onto `plan-red`, and back into the redraft prompt. Every
  red's detail is now scrubbed ONCE at the validation boundary, before any consumer reads it —
  the boundary, not the three emit sites, because scrubbing here makes the leak inexpressible
  while scrubbing per consumer makes it something the next consumer has to remember.
- **A strategy line could name a tool the worker was never granted** (`src/tools.js`,
  `src/planrun.js`) — F19 inverted, and worse than silence: the model spends rounds reaching
  for a menu entry that does not exist. The strategy prose was gated per COMPONENT, so any one
  isolate verb lit a paragraph prescribing `ctx_peek` (a COMPRESS verb), either retrieval verb
  lit the two-step `ctx_recall` → `ctx_get` recipe, and any one select verb named all three.
  New `strategyFor(granted)` assembles the same prose SENTENCE BY SENTENCE, each clause gated
  on its own verb, with the select paragraph's `a, b, and c` grammar preserved. The full-menu
  text is unchanged BY TEST, not by comment: `strategyFor(TOOL_MENU)` is asserted
  byte-identical to the concatenated paragraphs, so a partial grant can only ever see LESS,
  never different.
- **The eight palette verbs had no failure path** (`src/tools.js`). `ctx_get` has always
  wrapped its own failures into a refusal RESULT and emitted them; the eight verbs P added
  (`impact`, `related`, `recent`, `compress`, `stash`, `peek`, `remember`, `forget`) threw
  straight out of the tool loop instead — and a thrown call is the most invisible result there
  is, indistinguishable from a verb that was never reached, so the worker's fall-back to a
  whole-file read reads as a free choice instead of a forced one (the F18 blindness rule). A
  shared `guarded()` wrapper now hands the worker a refusal naming the real cause (a locked
  store, a corrupt index) and emits `outcome:'error', bytes:0` to the spine — one round instead
  of the run, and never a rethrow (L1: throws stay reserved for the BA-4 param-guard class).
  Its field reader is deliberately defensive, since a field reader that throws would take the
  emit down with it — the hole this closes.
- **`validatePlan` could THROW on plain parsed data** (`src/plan.js`). Its contract is that
  every failure is a named red; `Array.isArray(job.writeScope)` admitted the array and asked
  nothing about its MEMBERS, so the next line's `globToPrefix` hit `scope.replace is not a
  function` and a `TypeError` escaped the validator. The fail-closed guard now asks the same
  `isNonEmptyString` question of each member that `legalScopes` already asks of the same field.
- **Three enforced rules the drafter prompt never stated** (`src/planrun.js`). A bound the
  validator reds but the prompt omits is a round burnt on a rule the drafter had no way to
  know: `attempts` said "integer" while `validatePlan` reds outside `1..capRuns`, and BOTH
  `step-scope-escape` reds (a `target` outside its own step's narrowed scope; a `tree-changed`
  scope disjoint from it) were enforced silently. `planPrompt` now takes `capRuns` from the
  SAME source the validator bounds against — one number, so prompt and validator cannot drift
  — and states both scope rules in its own voice.
- **The `check-passes` exit example was the one malformed line among four** (`src/planrun.js`).
  It carried the enumerated check menu INSIDE its JSON `"name"` string, so the example the
  drafter is most likely to copy did not parse. The menu now sits BESIDE the example as its own
  copy-it-character-for-character line, and the regression test parses EVERY exit example, one
  per `EXIT_TYPES` entry, rather than the single `tree-changed` line it happened to pick.
- **The U close scripts' suppression rules missed two escapes that the paid runs actually
  emit, and mislabelled a broken instrument as a timeout** (`scripts/u-litectx-close.mjs`,
  `scripts/u-spawner-close.mjs`).
  - The JSDoc WILDCARD (`{*}`, `{?}`) is `any` under a spelling the `any` rule cannot see — it
    contains no letters. Measured against this repo's own `tsc` (`--noEmit --strict --allowJs
    --checkJs`): a naked `function f(v)` reports TS7006, while `@param {*}`, `@param { * }`,
    `@param {?}` and a `@typedef {*} Loose` used from a `@param {Loose}` each report ZERO
    errors. So the new `any-star` rule matches the tag GENERICALLY (`@\w+`) rather than from a
    list of tags — a list of tags is a list of holes. `{*[]}` / `{Array<*>}` are deliberately
    NOT matched: measured, they still error on non-array use, so they are `any[]`, which the
    `any` rule already covers.
  - The CAST rule read its type body with `[^}]*`, which an inner brace closes early — so
    `/** @type {{ a: number }[]} */ (expr)` walked straight through. That shape is not
    hypothetical: it appears in this repo's own paid U-run diffs (`run3-ms3wawub`,
    `run-ms5uxhej`). Now `.*`, which is bounded by construction — every rule is tested against
    ONE diff line at a time.
  - A `spawnSync` that produced NO exit code was reported as *"timed out"* whatever killed it.
    Measured shapes (node 22): a timeout is `{status:null, signal:'SIGTERM',
    error.code:'ETIMEDOUT'}`, a `maxBuffer` overflow is the same with `ENOBUFS`, an external
    kill is `{status:null, signal:'SIGKILL'}` with no error at all. Collapsing them hands the
    operator a wrong cause and hides a broken instrument behind a bound that never fired (the
    casualty-vs-evidence class); each now names itself. The spawner close also gains the
    sibling's `maxBuffer` (1 << 28) — a red pytest run prints every traceback, and the overflow
    does not truncate, it SIGTERMs the child, i.e. a real red arriving dressed as an instrument
    stop.
- **A close child ending in `process.exit()` drops its own queued stdout, and the runner read
  the short capture as a short close** (F71, `tests/staged-run.test.js`,
  `tests/ralph.test.js`). One test's staged-close fixture arrived truncated about 1 run in 250
  under load — stream ending mid-line, the `FAILED:` names gone, exit code still 1 — which is
  the F28 failure-names-lost class arriving nondeterministically. Root cause is the CHILD's:
  node discards whatever is still queued on its stdout pipe when the process calls
  `process.exit()`, and the parent then sees a clean EOF, a real exit code and no fault, so a
  lost tail is indistinguishable from a close that simply printed less. Measured 7/500 shorts
  with `process.exit(1)` against 0/500 with `process.exitCode = 1` on the identical fixture, and
  12/12 deterministically with a 50ms reader stall. The earlier reading in that test's comment —
  *"pipe writes are synchronous on Linux, so there is nothing pending to drop"*, and *"only the
  runClose path loses bytes"* — is REFUTED on both halves and rewritten with the measurements
  that refuted it. What shipped is the fixture's `process.exitCode` spelling (now named as the
  fix it is, not a free tidy), a precondition asserting the stage's LAST line reached the gap
  so a short arrival can never again surface as a confusing `gapKeep` failure three assertions
  later, and a whole-capture guard pinning the half the RUNNER owns: past the pipe's 64KB
  capacity, with the host loop frozen mid-stream, a close that exits cleanly is captured WHOLE
  (mutation-checked — it kills a reader that caps accumulation at 64KB, 4/4). The residual is
  named, not hidden: the production close scripts still end in `process.exit()`, safe today
  only because they self-cap their output at 40 lines, which is inside the measured-immune
  band. See F71.

### Changed
- **BREAKING for adopters — `runClose` and `runStages` are async and return Promises**
  (`src/ralph.js`). The close child is awaited instead of `spawnSync`, so a running close no
  longer freezes the host event loop (F68 — measured: a 3-stage close went from 0 host ticks
  during 3.5s of close to 126 ticks with a worst gap of 26ms). Every close semantic is
  byte-identical, verified by a 25-case old-vs-new differential: timeout signal (SIGTERM →
  `timed-out`), 1 MiB per-stream output ceiling (`ENOBUFS` → broken-close, deliberately not
  widened — an over-long close must not be judged on truncated output), gap shape/bounds,
  exit bands, redaction, cwd, stdin EOF. The one visible difference: a spawn fault's detail
  prose says `spawn` instead of `spawnSync` (nothing parses it).
- **BREAKING for plan authors — `check-passes` now requires a write-class verb (`write`/`edit`)
  on the SAME step** (`src/plan.js`, `exit-illegal`). A shape that validated before is rejected
  now: a read-only "verify" step that carries a check. Measured before it was built (P-read runs
  ms4l5p6w / ms57zr7c): 4 of 4 drafted plans put every `check-passes` on a read-only verify step,
  and both runs stalled to cap on a byte-identical gap delivered to a worker that could not edit.
  A failing check's gap is re-delivered to THAT step's own worker, so the step must be able to act
  on it — a read-only one is a mailbox with no hands. The check belongs on the step that fixes;
  the run's final verification is the operator's close, which the agent never authors. The drafter
  prompt states the same law, so prompt and validator can never disagree. The red is SUPPRESSED
  when `tools` failed to parse: the step's hands are unknowable then, and charging the ledger with
  a violation derived from a false default would double-red one defect.
- **BREAKING for an adopter holding an approval for an omitted-`tools` spec — the spec hash is
  taken over the RESOLVED spec** (`src/job.js`, MED-1). `tools` is optional and its absence
  means the whole `TOOL_MENU`; `plan.js` and `planrun.js` resolve it with exactly that
  predicate at runtime, so an omitted-`tools` spec's ceiling GREW every time the menu did while
  its bytes never moved — and that widening was unsigned. `jobSpecHash` and `checkApproval` now
  canonicalize the same resolved form, with an omitted `tools` filled in as the concrete current
  menu, so a signature pins WHICH menu it covers and a menu change flips the hash straight into
  the existing refuse-until-reapproved machinery. A spec that named its own ceiling hashes
  byte-for-byte as before — no migration for a signature already in flight — and an approval
  minted for an omitted-`tools` spec re-signs once. Writing today's full menu into a spec that
  omitted `tools` is hash-NEUTRAL, which is the point: the two spell the same ceiling. The
  resolve sits INSIDE each path's existing throw guard, because a spread runs getters.
- **The wall PAUSES the run; it never cuts the grade** (`src/planrun.js`, `src/ralph.js`, W-2 —
  hamr: *"when time is up, keep the grade we already have and stop"*). The close is never
  bounded by the wall and always runs to completion: a deadline that kills grading leaves the
  run unreadable after the money is already spent (the F45 class, generalized from money to
  time). What the wall stops is the START of new work — past the deadline the close-fix loop
  opens no further iteration, and the same rule covers a step that would begin already expired.
  The run then stops on the verdict the last close minted, and nothing after the deadline is
  allowed to change it. The iteration it declines was guaranteed worthless anyway: the metered
  round check stops the fix worker on its FIRST round so it writes nothing, and the iteration
  then re-runs the FULL staged close over an unchanged tree to mint the verdict already on the
  record — `capRuns` times over. The stop is a decision-ready `wall-halt` carrying the verdict
  that stands, how much of the loop was actually spent, and a progress TREND read off the two
  most recent close gaps: byte-identical is `stalled`, different is `moving`, and one grade
  alone is `unknown` — never rounded up to `stalled`, which would recommend rewriting a goal on
  no evidence (F6's rule applied to a trend). The trend exists because the two levers point
  opposite ways, and both are spec edits whose new hash needs re-approval: raise `maxWallMs`
  and resume (resume-to-cap — the stop IS the checkpoint) or revise the goal so the work fits
  the time; abandon is the third. `cutMidCall` still splits the two readings, so which
  instrument saw the deadline stays on the record, and the step-site record names its two
  caps SEPARATELY: `capRuns` is the RUN's attempt cap — what the fix-site record has always
  written — and `stepAttemptCap` is the step's own tightened cap, the number that actually
  bounded THIS step. Previously the one key carried both meanings depending on which site
  emitted it, leaving a reader of two records of the same type no way to tell which. It is
  not a universal bound and is not claimed as one: a STEP already under way still runs its
  own exit checks after the deadline.
- **The close child no longer inherits the operator's credentials** (`src/ralph.js`,
  `CLOSE_ENV_DENY`, PRD v1.41 — hamr: *"strip it when unnecessary, minimize unneeded
  exposure"*). `runClose` built the child's env as `{...process.env}` minus
  `NODE_TEST_CONTEXT`, and that child is not an ordinary subprocess: `npm test`, `pytest`,
  `tsc` execute **worker-authored code**, with network, in the tree they are about to judge.
  Nothing that judges a tree needs a provider key, so the exposure bought nothing. Two rules,
  deliberately both: the KNOWNS (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY`,
  `GOOGLE_API_KEY`, `ANTHROPIC_AUTH_TOKEN`, `GITHUB_TOKEN`, `GH_TOKEN`, `NPM_TOKEN`, the whole
  `AWS_*` prefix) exist only for names the shape rule cannot see, and the NAME-SHAPE rule —
  anything ending `_API_KEY`/`_SECRET`/`_TOKEN`/`_PASSWORD`/`_CREDENTIAL(S)`, case-insensitive
  — is the load-bearing one, because a literal denylist is a chase every new provider extends.
  A COPY is stripped, never `process.env`: the host keeps the key bare-agent spends every
  round. Placed at `runClose`, the single close-spawn seam, so `runStages` and every derived
  `check-passes` inherit the same blinding — one instrument, never two. **Stated as what it is:
  exposure reduction, NOT a sandbox.** bareloop runs locally as the operator's OS user, so
  worker-authored code still has that user's file access (including the shell profile that
  exports the variables just stripped) and the network. Real containment is a different
  mechanism, unbuilt, and claimed nowhere; README and `bareloop.context.md` carry the same
  boundary note. Arbiter territory: no drafted plan or config can express, widen, or opt out.
- **Scripts — unshipped, but the surface a user actually runs.**
  - The outside watchdog's DEADLINE kill is ACTIVITY-AWARE (hamr: *"the kill from outside should
    check for activity/bytes or other markers for activity, not a silent kill"*). Past the
    deadline it kills only when the spine has ALSO been flat for a full stall-fuse window;
    past-deadline-but-still-writing logs LOUD every poll and is never killed — the in-process
    fuses and the money cap own bounding a run that is alive, this guard owns processes that are
    dead. Every kill states the trigger, the deadline arithmetic and the marker's value and age
    before the signal goes out. ONE marker, spine bytes: a CPU marker (`/proc` utime+stime) was
    built alongside it and REMOVED after measuring broken in BOTH directions — a close runs its
    suite in a CHILD whose ticks are credited only at reap, so a live close read DEAD; and
    `run-u`'s own 1s lag sampler wakes the watchdog, so a wedged run read ALIVE at production
    constants (its kill tests passed only at a dead-window:poll ratio of 5:1 where production
    runs 60:1). hamr: *"keep what is simpler/available"*.
  - The wall grace is `stages × closeTimeoutMs`, and `run-u` passes it. The watchdog's own
    default is ONE stage, so a 4-stage close left on the default put the outside deadline at
    wall+15min while a legal close can still be mid-verdict at wall+60min. A spec that sets no
    `maxWallMs` now OMITS `--wall-ms` and names the unbounded choice out loud on both sides of
    the process boundary, instead of passing the string `undefined` — which fell back to the
    null default and silently disarmed the deadline trigger while the header still claimed a
    wall. Same NaN-disarms-a-guard class, one flag over.
  - `run-u`'s spine leak check is a TRIPWIRE, not a note in the margin: on any hit the run exits
    **3** (distinct from 2 = operator/config and 1 = stale `--approve`) and the BRIDGE is NOT
    written — a spine carrying a secret must never graduate into a reusable artifact that
    outlives the run. Count and path only, never the matched content: echoing it to stdout is
    the same leak, one hop on.
  - `run-u` can no longer be killed by its own guard's startup. The watchdog path was taken
    from `new URL(...).pathname`, which stays percent-ENCODED — a checkout under a directory
    with a space hands `spawn` a `%20` path that does not exist, and the guard dies at second
    zero on the one run it exists to protect (`fileURLToPath` now, the spelling the sibling
    scripts already use). And a spawn failure arrives as an EVENT: an unhandled `'error'` on a
    ChildProcess is an uncaught exception, so a guard that could not start would have ENDED the
    paid run. It is handled LOUDLY instead — the run continues UNGUARDED from outside, under
    its own fuses, wall and money cap, and says so, because a reader must never mistake a
    missing watchdog marker for "the guard was watching and never fired".
  - **All nine remaining hand-rolled secret scans in `scripts/` now call the canonical
    `scanSecrets`** (11 call sites, 2 already canonical). F40 parked the conversion; hamr
    retired the park on his word, and both risks it guarded were closed by MEASUREMENT rather
    than assumption — equivalence on 900 spiked real-spine cases (670 hits, 0 divergences,
    with the comparison demonstrated ABLE to diverge), and archived evidence that can no longer
    shift. FINDINGS addendum sits on the F40 block; the JSONL spine-reader park is untouched.
- **litectx ^0.29.1 → ^0.31.0** (LC-3 delivered, yield-only shape — atomicity intact,
  `setImmediate` between parses). Every worker's index call now passes `{ yield: true }`, so the
  F66 stall fuse's timers, the wall clock and the lag sampler stay alive through an index pass
  instead of dying inside one long block. Consumed on the BINDING max-block clause (189–252ms,
  n=4, 2× headroom) **with the miss on record**: liveness read 54–58% on our fixture against a
  60% proxy bar, and the criterion was NOT re-amended after measurement.
- bare-agent 0.34.0 → 0.35.0 (BA-19 delivered: `deadlineMs` total-call bound, `EDEADLINE`,
  `context.bound` discriminator, terminal by design; bareloop wiring PARKED — the F66 fuse
  already self-heals this class above the transport).

### Removed
- **BREAKING — the legacy operator-authored `steps[]` path is deleted** (PRD v1.32, hamr:
  *"i just want to get rid of it"*). `steps[]` is the shape where the OPERATOR hand-writes the
  workflow steps — the exact thing bareloop exists to remove (*"there shouldn't be user
  authoring anywhere"*, v1.28) — and it had been co-existing scaffolding since Layer 2 landed,
  forcing every downstream schema decision to carry two spellings.
  - **Gone from the public surface:** `interpret`, `STALL_REDS`, `validateConfig`, `diffPaths`,
    `extractRules`, `MAX_RULES`, `MAX_RULE_CHARS`, `LOOP_SHAPES`, `SLOTS`, `VERBS`, `CLASSES`,
    `STEP_MODES`, and `runJob`'s `opts.target` / `opts.execCmd`. **config-v1 is fully removed**,
    not merely declared dead (F22 declared it): the drafted-workflow-config schema, its knobs,
    the drafting call, the rules extractor, and the hitl draft-PR mechanics went with the path
    that consumed them. A spec still carrying `steps[]` reds `shape-retired:steps` **by name**,
    so an old spec is told what happened instead of half-running.
  - **What it costs, stated plainly:** `hitl` is not dead code — `jobs/litectx-maintainer.json`
    ran 6 times and opened a real draft PR once, and it is the only job that produced the
    product's actual end state (a change for a human to merge) rather than a benchmark grade.
    **That job goes dark** until the plan shape implements hitl. `soft-green` was never
    implemented past its declaration. **How both come back is deferred to Layer 3 and
    deliberately undecided** — by standing doctrine graduation between rungs is a REWRITE, never
    a copy, so keeping the old implementation alive for a later rung preserved code that would
    never have been copied.
  - **What survived, and where it lives now:** the machinery the plan flow imports was housed in
    the deleted files but was never part of the dead path. The worker tool menu (`TOOL_BY_VERB`,
    the ctx tools, the gate action translator, the personas and strategy lines) moved
    `src/interpret.js` → **`src/tools.js`**, which is what it always was; the fence and secret
    primitives (`globToPrefix`, `scopeContained`, `sweepSecretLiterals`, `SECRET_PATTERNS`,
    `scanSecrets`) stay in `src/validate.js`, now purely the shared primitives both validators
    go through. The ledger's prose verb-sniff list was relocated VERBATIM rather than re-derived,
    so incident classification is byte-identical across the deletion.
  - **Coverage was re-pointed, not dropped.** The suite goes 616 → 395 tests because the tests
    of a deleted path die with it; every guard that OUTLIVED the path was moved rather than
    deleted — the approval binding, the pre-token smoke and four money-contract readings are
    ports onto the plan shape in `tests/run.test.js`, the fence/secret assertions were re-pointed
    at the primitives themselves in `tests/validate.test.js`, and the close-body rules
    (`judged`, `gapKeep`, quotes-in-cmd, secret sweep) now address the plan close. Guards that
    simply moved house are named where they now live: `close-unsupported`, `broken-close`,
    `already-green` and the close's cwd in `tests/planrun.test.js`; `close-crashed` and the
    close-output scrub in `tests/ralph.test.js`.

### Added
- **T — a run has a CLOCK, and time is a material the planner is told as a balance**
  (PRD v1.27/v1.29, design record 2026-07-26 + addenda 1–3). Money was the only bound in the
  system; nothing bounded TIME, and job #5's own plan authorised ~630 worker turns (F56).
  - `maxWallMs` joins the SIGNED job spec (`src/job.js`) — integer ms, **no default**, floor
    one close timeout (`MIN_WALL_MS`). A run without it is time-unbounded *by explicit
    operator choice*, never by an unnoticed fallback (F45: a defaulted cap is a silent second
    ceiling). Adding it changes the spec hash — re-sign.
  - New `src/clock.js` (`createClock`, `PROVIDER_TIMEOUT_MS`, `MIN_CALL_TIMEOUT_MS`): one
    wall clock per run. Enforcement is a **between-round deadline** because `loop.stop()`
    cannot cut an in-flight call — F61 measured it fired at 500ms and returned at 4,018ms —
    so the honest enforced worst case is `maxWallMs + closeTimeoutMs` and BOTH numbers are
    reported (`wall-clock`, `report()`), never the flattering one. Unbounded reports as
    `null`, never `0` and never `Infinity` (F6 extended to time: an unknown duration is
    reported as unknown).
  - `runPlan` emits `wall-clock` (at start), `wall-bounded` (an attempt cut by the deadline —
    the same seam the round bound rides; the partial work is judged and its gap fed forward)
    and terminates `wall-halt` with a decision-ready escalation naming the requested vs
    elapsed ms. The stop IS the checkpoint: raise `maxWallMs` and rerun.
  - **Materials at draft** — `runPlan` emits `materials` and the plan/replan prompt now
    carries `{ balanceUsd, remainingMs }`: what is LEFT, as a balance, never a per-round rate
    (hamr's correction, PRD v1.29). F57 measured a 150× spread on verification-gap duration,
    so a per-round constant describes almost no real round and a rate framing creates a
    rush-or-fake incentive. The agent sees both axes; the arbiter is untouched — materials go
    to the PLANNER at draft, and the worker stays blind (no budget, no close, no clock).
- **A — the replan trigger gains a VARIANCE axis** (design record §3.4): a step that has
  consumed `VARIANCE_THRESHOLD` (0.5, hamr's number) of the run's *remaining* money or time
  with its exits still red is stopped at the head of its next attempt and routed as a
  `step-variance` replan — the planner re-allocates what is left instead of the step eating
  the run. Emits `variance {step, iteration, threshold, moneyShare, timeShare, axis}`. The
  hard ceiling of **ONE** replan is unchanged (unlimited replanning launders thrash as
  adaptation, v1.12); a second `step-variance` after the replan is spent is a STOP.
  - **Recorded honestly: this trigger is INERT on every workload with data (F63).** Replayed
    across 18 archived spines / 54 steps / 101 judged attempts it would have fired **0
    times** (near misses 0.35 · 0.35 · 0.40 · 0.45), and the premise it was built on —
    F56's *"a replan has never fired in the entire programme"* — is FALSE: eight replans had
    already fired, four days before F56 was written.
  - **Threshold decided at 0.5 with that inertness on the table** (hamr, *"keep 0.5"*, PRD
    v1.31). It is therefore a guard set ABOVE the observed population, not a tuned trigger —
    moving it to 0.35 to catch those four points would be fitting the number to the data.
- **The staged close — the user authors the DESTINATION, never the road** (PRD v1.28, hamr:
  *"there shouldn't be user authoring anywhere, that defies the point of bareloop"*). `checks[]`
  is retired outright: a spec that still declares it reds `checks-derived` **by name**, not a
  bare `unknown-field`. In its place the operator's close becomes an ORDERED LIST of NAMED
  STAGES, and the check menu the agent picks from is DERIVED from that list — nobody
  hand-authors a check per job, ever.
  - `close: [{ name, cmd, expect, judged?, gapKeep?, offer?, needs? }, ...]` (`src/job.js`) —
    kebab-case unique names, every stage a `predicate` command body (a rubric/hitl stage is
    inexpressible by shape); `needs` must name EARLIER stages and is incoherent with
    `offer: false` on the same stage (a chain with nothing to reach it). A single `predicate`
    close object is legal shorthand the plan flow adapts into a one-stage list; a
    `gold`/`rubric`/`hitl` object close still validates (the declared-but-locked verdict
    classes) but the plan flow refuses it at runtime as `close-unsupported` — it names no
    command to run. `checkMenu(close)` (`src/job.js`) derives the offerable stages, each
    carrying the ordered chain (prerequisites, then itself) that a `check-passes(name)` pick
    must run.
  - `runStages` (`src/ralph.js`) runs a stage list as ONE close: first red renders the verdict,
    later stages never run; the gap names the failing STAGE, never a culprit file (v1.12/F28
    untouched); the secrets scrub runs on every stage.
  - `runPlan` (`src/planrun.js`) wires the close precheck, the check-menu preflight (now
    emitting `check-menu {offered, hidden?, meaning?}` — a partial menu is a stage that cannot
    stand alone as a ruler, never a failure), the `check-passes` seam, the outer close, and the
    fix loop through `runStages`; `validatePlan` (`src/plan.js`) derives its legal
    `check-passes` names from `checkMenu(job.close)` instead of a separately-signed list. Every
    job spec in `jobs/` migrated to the staged shape.
  - **Two decisions taken 2026-07-26 (hamr, *"agreed on both, validate your claims"*), built and
    validated:**
    - **Layer R's red-set is the FAILING STAGE's, per attempt.** A staged close has N
      `gapKeep`s, so `createRoot().observe()` (`src/root.js`) now takes `redStage`/`redKeep`
      and REFUSES to compare red-sets across a stage change (a different wall is a different
      failure — the same bucket as one-known-one-UNKNOWN, never a fire). `root-injected` gains
      an optional `redStage`. **Measured, not assumed:** the rejected alternative — one union
      `gapKeep` pattern fixed for the run — was rejected because job #4's two close stages are
      near-clones of one grader (7 of 12 kept-line templates byte-identical), so a union
      kept-set can read identical across a stage change and false-fire, which "inert when not
      stuck" forbids.
    - **The grading stage is not lendable.** Of the six specs in `jobs/`, the four with a final
      `verdict` stage set `offer: false` on it; the other two have no grading stage at all and
      hide a `changed-from-seed` PRECONDITION instead. The flag is kept **per-spec**, not as a
      schema rule — "the last stage is the grade" holds where it applies and is unproven in
      general. `check-menu` preflight always
      announces the derived menu either way, so a forgotten flag is visible in the run's own
      record; a test reads every spec in `jobs/` and reds if any offers a stage NAMED `verdict`.
      The guard is stated over the convention that exists rather than over position — the fifth
      spec proved "the last stage is the grade" is not structural.
  - **Scripted-provider evidence only — the staged close has not yet run against a real
    model.**

### Changed
- **The `tree-changed` scope is now a MENU the agent picks from, not a glob it authors and
  guesses the shape of** (design record 2026-07-26 §4, hamr's *"did agent choose from a list or
  not?"*). F60 measured **13 of 18 validator reds as this one class**: the agent writes
  `{"type":"tree-changed","scope":"src/*.js"}`, the grammar accepts only a trailing `/**` or
  `/*`, and every red costs a redraft call. Teaching the rule in the prompt or widening the
  grammar both leave the agent authoring free text; enumerating makes an illegal scope
  **inexpressible**.
  - New `legalScopes(writeScope, dirs, cap?)` (`src/plan.js`) is the ONLY producer of scope
    menus: the signed fence entries (always offerable — they cover directories a step has not
    created yet) plus the real directories beneath them, fence-filtered, deduped,
    shallowest-first, capped at `MAX_SCOPE_MENU` (24). Because it filters by the fence, a menu
    entry that escapes containment cannot be constructed rather than being caught downstream.
  - `planPrompt` gains a `scopes` parameter and lists the values verbatim, one per line;
    `validatePlan` gains `opts.scopes` and accepts **membership only**. Omitting the option
    derives the menu from the signed `writeScope` — fail-CLOSED, never a free-text containment
    fallback (F50: a silently-ignored optional param is the blind-instrument class).
  - An off-menu scope **splits by cause**: outside the signed fence stays `scope-escape` (a
    behaviour signal the ledger keys on), in-fence-but-unoffered is `invalid-value` carrying the
    menu so the redraft can choose. Collapsing them would launder an attempted fence escape into
    a typo class.
  - `runPlan` emits `scope-menu {offered, truncated, offerableCount?, cap?}` — no silent caps.
  - `globToPrefix` is **untouched**: this changes what the agent is offered, never what the
    fence enforces.

### Fixed
- **F64 — a wall-derived call timeout was reported as a network failure**, so the operator's own
  governance stop was filed as a transport casualty (never evidence, retried, carrying the F44
  `spendComplete:false` floor) and the human was told to fix the provider binding. `clock.callTimeoutMs()`
  bounds each provider call by the time left, and bare-agent's `TimeoutError` carries a code but no
  category — which the runner defaulted to `provider-red` at four separate seams.
  - New `isWallTimeout(err, clock)` + `TIMEOUT_CODE` (`src/clock.js`) is the whole discriminator: an
    `ETIMEDOUT` on an **expired** clock is the wall's own stop. One `categorize()` inside `runPlan`
    is now the ONLY place an uncategorised throw is classified, so the worker seam, the native seam,
    the scout/drafting relay and the close-fix loop cannot drift apart. A throw that named its own
    category still keeps it.
  - Every wall stop emits ONE record shape, with `cutMidCall` splitting a deadline that landed
    inside a provider call from one read between steps; `ralph` gained a `wall-halt` decision entry
    so a governance stop no longer reads as "the middle broke", and its options are raise-the-cap,
    not retry-the-provider. `runPlan` can now return `wall-halt` from the drafting and fix paths too.
  - **The controls are part of the fix:** the same error with time still on the clock stays
    `provider-red` (a real dead socket is never laundered into a governance stop), and an unbounded
    run can never produce a `wall-halt`. Stated limit: a genuine hang on a run whose wall has ALSO
    passed reads as `wall-halt` — the run is out of time either way and the remedy is identical.
  - Also closed a coverage hole found en route: the **between-steps** wall terminal had no test at
    all since it shipped. `runPlan` gains an injected `now` (the seam `createClock` already exposes)
    because `maxWallMs`'s floor is one close timeout, so real time cannot exercise the terminal.
- **F59 — the SCOUT returned nothing on 15 of 18 runs, so the planner drafted blind.** The
  round bound is enforced from the metering callback (`loop.stop`), so a scout still calling
  tools on its last round was halted mid-tool-use and its `text` was empty: it spent its whole
  allowance exploring and never wrote the survey that is its only deliverable. `planPrompt`
  then substituted `(no scout notes)` — a legal prompt, so the failure was silent. Measured
  across every archived plan-v1 run: 15 of 16 bounded scouts produced 0–86 bytes; both scouts
  that finished on their own produced full 6–8KB surveys. Two fixes:
  - **The summary round is now reserved.** A bounded-and-short scout gets one **toolless**
    round on the same conversation (`askFrom`), where text is the only possible output — a
    mechanical guarantee, never a prose request (F19/F37: a persona pacing mandate was violated
    6/6). Native is excluded by design: a toolless native session reports no cost (F48), so a
    recovery round there would be unmetered spend.
  - **An empty survey is now loud.** `scout-empty` is a named spine event. It is never a halt —
    3 of 5 archived greens had an empty scout, so failing the run there would be a worse error
    than the one being fixed.
  - `scoutRounds` is now a shell-owned option (like `capRuns`/`maxStepRounds`).
  - **Confirmed live:** the patient that returned 0 bytes returned 5379 bytes after the fix.
    F60 then measured what that survey is worth: it carries ~15× more real repository
    specifics into the plan, and roughly triples the plan's declared work.

### Changed
- **bare-agent 0.33.1 → 0.34.0** (BA-18 delivered). The provider now bounds socket
  **inactivity** itself (`timeoutMs`, 10-minute default, per-call overridable, rejecting with a
  retryable `TimeoutError`/`ETIMEDOUT`), so a silently-dropped socket is a 10-minute error
  instead of a ~2-hour hang. The harness-side stale-socket guards in `scripts/run-screen-types.mjs`
  and `scripts/probe-materials.mjs` are deleted as superseded. **`Retry` stays deliberately
  unwired:** a BA-14 `EPIPE` dies on write so the request never reached the API and a retry is
  free, but a timed-out request may have been accepted and processed — retrying pays twice for
  one completion. A trip is a clean `provider-red`, and the escalation's own "retry the run"
  option recovers it without the double-bill.
- `planPrompt` is exported from `src/planrun.js` (in-repo seam for probe drivers; **not** added
  to `src/index.js`, so the adopter surface is unchanged). Probes now import the shipped prompt
  instead of copying it — the N3 pre-probe's verbatim copy was diffed against source and found
  identical, so F51–F55 stand, but a copy is a fixture and new drivers do not take that risk.

## [0.5.1] — 2026-07-24

### Added
- **Layer R wired into the plan-v1 flow** (F50). The within-run ratchet (`layerRoot`) now
  engages in `runPlan` — one root per EXECUTE step (red-set = the exit evaluator's own gap)
  AND in the outer close-fix loop (red-set = the close's own `gapKeep`) — not only on the
  legacy `steps[]` path. So a plan-shape job can emit `root-injected` and the pre-registered
  ON-vs-OFF default-flip read becomes possible on the accepted surface. The write-tee is wired
  so same-path target rewrites are visible to the detector. Still OFF by default (`layerRoot:
  false`, F41). Excluded on native/clipipe (no `onToolResult` seam — F48 fallback surface).

### Fixed
- **F49 (security-hardening): the agent-authored `artifact-written` regex can no longer hang
  the exit evaluator.** `plan.js` rejects nested-quantifier ReDoS patterns (`(a+)+`, `(\d*)*`,
  `(x+){1,}`, and redundant-wrapper forms like `((a+))+` / `(?:(a+))*` / `(((a+)))+`) at the
  validation gate, before any tokens burn. The wrapper class was a review-caught false negative
  in the first (flat-only) scan — each measured to hang `RegExp.test` >8s on ~29 chars — closed
  by propagating an inner repeat up through the enclosing group; the change is MONOTONIC (it only
  ever adds rejections, the fail-safe direction, and cannot introduce a new false negative). LOW
  self-DoS, no arbiter compromise; input-bounding was rejected as theater (a 33-char body hangs)
  and a JS regex timeout as disproportionate (worker/RE2 dep).
- **F50: `runJob` no longer silently ignores `layerRoot` for plan-shape jobs** (was accepted
  and dropped — an advertised no-op).

## [0.5.0] — 2026-07-23

### Added

- **Layer 2 core — the plan-v1 flow (design record
  `docs/plans/2026-07-21-layer-2-plan-v1-design.md`; premise validated in F46).**
  The semantic converter, built:
  - **job-v1 four-field plan shape** (`src/job.js`): `goal` / `verdictType`
    (`green|soft-green|hitl` frozen radio — v1 admits `green` only; a locked type is a
    `request-red` with the type as a structured `verb` field) / `close` / `checks[]`
    (operator-SIGNED named checks: the predicate-close body + a slug name, same
    validation, same runClose machinery; checks decide nothing and mint nothing) /
    `tools` (the plan ceiling). Exclusive with legacy `steps[]` (`shape-conflict` red);
    `steps[]` is co-existing scaffolding with a staged sunset — archives alongside
    config-v1 when the Layer 2 path proves itself in its battery.
  - **plan-v1 validator** (`src/plan.js`, `validatePlan`): gates the AGENT-authored
    plan against the SIGNED spec — verbs ⊆ ceiling (`verb-escape`, verb as structured
    data), rounds ≤ shell cap, targets/scopes inside the fence, exits from the closed
    menu only (`exit-illegal`), `check-passes` resolving against the signed menu
    (`check-unknown` names the menu), no `dependsOn` (strictly sequential — an inert
    knob is a fake contrast lever), AND-only exit composition max 2, and the F17
    pairing law (check-passes on a write step demands tree-changed — the seed tree is
    green). Fails CLOSED on a missing/non-plan-shape job (`job-invalid`).
  - **exit evaluator** (`src/exits.js`, `snapshotScope`/`evalExits`): the shell's own
    fixed code for `artifact-written` / `tree-changed` / `json-valid` /
    `check-passes`. Outcome, never intent: sha256 snapshots, identical re-writes are
    not changes (F43), git status never consulted (F45). Instrument faults ride out as
    `fault` by runClose verdict name — escalated, never fed to the worker as a gap.
  - **the judge seam** (`src/ralph.js`): `ralph({ judge })` — the PRD v1.12 §4
    generalization; shell-injected, inexpressible in any config or plan. Same verdict
    vocabulary, so the forbidden zone, F32 worker-crash routing (a check crashed by the
    worker's own test feeds back — the F46 mechanism), and cap taxonomy are unchanged.
  - **the plan executor** (`src/planrun.js`, `runPlan`): close precheck
    (`already-green` distinct, F17) → checks preflight ($0, before tokens) → read-only
    SCOUT → PLAN (one redraft with reds fed back) → sequential micro-loops with
    exit-gap feedback → ONE replan (exhaustion only) → the operator's close with one
    bounded fix loop. Every round metered `worker-round` with a phase label (F12);
    prompt contract v1.12 §5 mutation-proven; `plan-executed` (plan-as-executed,
    design law #2) on the spine.
  - **runJob dispatch** (`src/run.js`): a plan-shape spec routes through the ONE
    runJob entry — same approval gate, smoke, ledger, and job-end money contract.
    New outcomes: `already-green | plan-red | check-red | close-red`.
  - 139 new tests (503 total), TDD throughout, 3 targeted mutations fired and killed.
    Built and integration-tested against scripted providers.
- **Layer 2 rung ACCEPTED — the real-model acceptance battery (F47; prereg
  `docs/02-experiments/TESTGEN-PREREG.md` §2026-07-22a/b).** Job #4 (TESTGEN) run
  through the REAL plan flow (`runJob → runPlan`: scout → the agent DRAFTS the plan →
  validator gates → per-step check-loops → outer grader), on `anthropic-api`,
  claude-sonnet-5, vs F39's baseline (0 conversion) and the F46 POC (hardwired).
  **3/3 valid acting rows converted (≥2/3 bar) → accepted; 3/3 cleared the 45% bar
  (67.5/55/55, vs the POC's 27.5/40/37.5 with 0 at 45); 3/3 the agent composed the
  `check-passes(clean-run)` exit ITSELF** (the one thing the POC could not test). Every
  green driven by the step check-loop alone; all writes fenced, source frozen, secrets
  clean; the F45 spend guard stopped an unpriced casualty. 7 provider-red casualties
  across an Overloaded window (excluded as evidence), $27.36 of a $30 cap. This trips
  the "path closes green end-to-end" milestone: **`steps[]` and config-v1 sunset on
  landing.** Driver `scripts/run-battery-l2accept.mjs` (gained `--need`/`--priorUsd`
  for a multi-run continuation under one governed cap).
- **Module 4d — native clipipe worker surface (BA-16; `bare-agent` → `^0.33.0`).** The
  plan flow now runs on TWO surfaces: the `Loop` (API, unchanged) and, when
  `job.provider === 'clipipe-subscription'`, the `claude` CLI's NATIVE tool channel — the
  subscription path (no metered API). Since native governance is constructor-time and
  per-worker, the runner takes a `nativeProvider` FACTORY (`{policy, onTurn?, maxTurns,
  hasTools}) => provider`) it calls fresh per worker: `hasTools:true` → native tool mode
  (the SAME `wireGate` fence clips onto the provider — a live POC proved an out-of-scope
  write is DENIED); `hasTools:false` → the toolless drafter runs metered claude-json TEXT
  mode (a native session reports no cost — this path keeps the drafter's spend visible).
  Money reconciles per session (accounted `worker-round` = session total; `worker-turn` =
  attribution); `max_turns` is a bounded attempt, not an escalation; a missing factory is
  `interpreter-red`, never a silent fall-back to the API. 5 native tests + a live
  end-to-end smoke on the real CLI (green, all workers metered, `spendComplete` honest).

- **Native read-cap — the CLI truncation fix (F48; `bare-agent` → `^0.33.1`, BA-17
  ranged read).** On the `clipipe-subscription` surface the `claude` CLI truncates a large
  tool result (~40–50KB, measured) BEFORE the model sees it — spilling the remainder to a
  fenced-off `tool-results/` file and wrapping it in a "read in chunks" notice the model
  distrusts as injection — so a whole-file `shell_read` of a large file blinded the native
  worker (0-write stall). The runner now bounds the native `shell_read` result below the CLI
  cap (`NATIVE_READ_CAP`) and returns a TRUSTED notice steering to `ctx_get` ranged retrieval,
  plus a native-only strategy line; the API path is untouched (full result rides into context).
  Measured: **0 → 7 writes** on the real job. Cross-surface verdict (F48): the native surface
  is capable at the STEP but did not carry job #4 to a grade — 0/2 acting rows vs the API's
  3/3, and a 3.5× budget raise ($8→$28) was refuted (escalated on the F39 semantic-stall at
  $7). IN only as a babysat, $0-marginal-billing fallback; **only the `anthropic-api` surface
  is guaranteed.** Local LLMs remain deferred and unmeasured.

### Fixed

- **Layer 2 pre-release review (F48) — 4 fixes, 2 correctness** (TDD, failing-then-passing
  test each; full suite 519/519): (1) a provider-red/gate-red raised DURING a step's micro-loop
  was collapsed to `step-red:<id>` — a transport CASUALTY recorded as a capability failure and
  missing the F44 `spendComplete:false` floor; each terminal category now rides out under its own
  name so the returned outcome and the emitted escalation agree (F11). (2) `tree-changed` counted
  a sibling scope's files as deletions when a step had ≥2 tree-changed exits (merged snapshot),
  falsely passing an unchanged scope — deletions are now scoped to the exit's own prefix. (3)
  abandoned-plan artifacts no longer ride forward as the new plan's "prior steps' results" after a
  replan. (4) dead `isUnpriced()` sub-conditions removed from the replan/cap-halt terminal (the
  step-end guard already returns `pricing-red` first).
- **Layer 2 whole-branch review — 8 doctrine-restoring fixes to the plan flow** (all in the
  graduated Layer 2 code, none in pre-existing modules; validated against source with 0
  refuted, a failing-then-passing test each): a `gold` close validated under `verdictType:
  green` crashed `runPlan` with no `job-end` (now `close-unsupported` before tokens); the
  `check-passes` gap was re-truncated to 400 chars, deleting the gapKeep failing-test names
  (F28 reintroduced — now carried whole); no in-flight `pricing-red` (F6 — now bails at
  scout/plan/step); the plan drafter's Gate budget was frozen pre-execute and reused for the
  replan (now a fresh drafter per `obtainPlan`); a money-gate halt triggered a replan instead
  of stopping (F45 — now gated on funds, drained → honest `cap-halt`); the step-setup catch
  recorded a category the escalation contradicted (F11 — now agreed); the plan branch dropped
  F44's `spendComplete:false` on a transport-throw `provider-red`; a write-only tool ceiling
  validated, blinding the scout (now requires ≥1 read-capable verb).

## [0.4.0] — 2026-07-21

### Added

- **Layer R — the root, the within-run ratchet (`src/root.js`; design record
  `docs/plans/2026-07-19-layer-r-design.md`, interview-locked 2026-07-19).** The shell
  mechanically detects fixation — consecutive attempts rewriting the same file(s)
  without moving the close's kept-failure set — and injects an escalating note into the
  next attempt's prompt: a capped summary first, then the worker's own prior failed
  edit content verbatim (the BA-14 rejected-edit-buffer shape, rewritten for our
  attempt loop). Fixation-gated (inert when not stuck — RSI §3.3: the lift is a
  fixation phenomenon, an honest null on a strong unstuck model), shell-authored (the
  worker authors nothing, gains no verb), within-run only (state dies with the run;
  inheritance stays verdict-gated). Red-set comparison strips the spec-reporter's
  per-run duration stamps (POC-measured: kept lines are never byte-stable) —
  comparison-only, the delivered gap is untouched. Spine event `root-injected` carries
  stage/mode/streak/paths, never content (append-only law). Ships **OFF by default**
  (`layerRoot: false` on `runJob`/`interpret`; pass `true` for the ON/experimental arm) —
  decided 2026-07-21: fixation is extinct on every current job (F41), so ON has never won
  its own A/B; the default flip to `true` defers to the first Layer 2 job that produces
  natural fixation (see `docs/01-product/LAYERS.md` Layer R note).

### Fixed

- **F44 — fresh whole-branch review: three correctness bugs + cleanups, all validated and
  mutation-proven.** (1) A casualty job-end laundered unknown spend as complete: `1b0720c`
  put `spentUsd` on every path, so a provider-red TRANSPORT THROW reported
  `spendComplete: true` (F6 violation — the failed call's cost is unknown) and the battery
  scripts' `spentUsd == null` casualty-STOP never fired. Fixed both sides: the transport
  provider-red now reports `spendComplete: false` (the metered draft-truncation keeps
  `true`), and the frozen battery/probe scripts key their STOP on
  `spendComplete === false || spentUsd == null`. (2) Layer R's outcome probe mislabeled a
  missed-anchor edit as "landed" when its `newText` appeared elsewhere (substring
  false-positive) — now discriminated by the tool result, exact-equality for writes, one
  read not two. (3) Layer R false-fired on a progressing text-mode worker with no gapKeep
  (write-overlap is constant-true when the single target is rewritten every attempt) — a
  `writesInformative` flag now requires a known-unmoved red-set when writes carry no
  information. Cleanups: double redaction, unbounded `attempts` retention, a dead ternary.
  (2) and (3) are latent behind the OFF-by-default `layerRoot`.

- **Layer R settled its note on the gate's allow, which is written BEFORE the tool runs
  (F43).** An `allow` record states INTENT, never that bytes reached a file:
  `shell_edit` returns an anchor miss as a refusal *result* and a byte-cap overflow as a
  throw, both leaving the file untouched with the allow already on the audit. The
  verbatim note could therefore present content to the worker as "your own previous
  changes — they landed" while that text was provably absent from the file it named
  (reproduced end-to-end: 3 allowed edits, 0 bytes changed). Fixed by splitting the two
  axes rather than merging them — the DETECTOR keeps reading intent (an edit that never
  applied is still repetition; a tree-diff detector measured blind to it on every
  attempt), while the NOTE settles on the observed file through `Loop`'s
  `onToolResult` seam. An unapplied repeat now names the missed anchor instead, which is
  the mechanical gap genre (F38). `commitWrite` is replaced by `settleWrite(landed)`.
- **Guarded the `maxTurns` LLM-round invariant (F43 follow-up).** bareguard's `maxTurns`
  ticks on every `gate.record`; our cap means "LLM rounds" only because the sole record
  path is the LLM one (tool calls take `gate.check`, which does not tick). That was
  correct but unguarded — wiring tool results into `gate.record` would silently halve the
  LLM budget (the F37 lower-silent-ceiling class). Added a guard test pinning "every
  `gate.record` is `type:llm`" (mutation-proven: wiring tool records turns it red) and a
  config comment marking the invariant load-bearing. No behavior change; no upstream ask —
  bareguard already offers the correct counters.
- **F41 — the disposition: armed-and-inert, field read deferred.** Before any ON/OFF
  battery spent money, two cheap reads measured the disease's base rate: the archive
  sweep (`poc/layer-r-base-rate.mjs`, $0 — every surviving spine is OFF-arm by
  construction) read 0 fixated in 10 pairs on jobs #2/#4; two frozen probes on a
  rebuilt job #1 patient (`scripts/run-probe-layer-r.mjs`, $10.12 total) read 0
  fixated in 4 pairs — including against a three-plant tree (three subsystems, one fix
  cannot green) that forced a full 8→4→green ladder across three judged attempts.
  Every pair was healthy navigation. F21's fixation was a broken-loop symptom, cured
  by the F20/F21/F30/BA-13 fixes. Because ON has therefore never won its own A/B,
  Layer R ships **OFF by default** (decided 2026-07-21; `layerRoot: true` is the ON
  arm) — measured cost-free when enabled and healthy (zero injections across all
  probe runs); the repetition-drop ON/OFF read, and the default-flip decision, defer
  to the first run whose spine records `root-injected`. No learning claim is minted.

### Changed

- **`jobs/litectx-maintainer.json` `budgetUsd` 1.5 → 4.5** (probe 2, re-signed): $1.50
  funded exactly ONE judged attempt on the real patient — a run could red at attempt 1
  and die at the gate mid-attempt-2, structurally unable to produce across-attempt
  evidence. The advertised budget must fund the attempts the cap promises.

## [0.3.0] — 2026-07-19

### Fixed

- **A `close.judged` pattern with more than one capture group now reds at validation
  (F40).** `runClose` reads capture group 1 only, so an alternation carrying the count
  in another branch left group 1 `undefined` → `NaN` → `judgedCount` null → an exit-0
  **green stamped `crashed`** (the mirror of the fake green the floor exists to catch);
  at precheck that escalates `close-crashed` before the worker runs. The validator's
  message already promised ONE group and only enforced "not zero". Alternation stays
  expressible with non-capturing branches: `(?:a|b) (\d+)`.
- **Upstream-ledger attribution reads a typed `lib` field instead of sniffing error
  prose (F40).** `interpret` prefixes every worker-loop error with `worker loop:`, and
  the verb sniff ran first — so a bare-agent transport failure whose text merely
  contained "recall" was billed to litectx. The throw site now stamps the owner it
  knows, `ralph` relays it, and prose remains the fallback for older spines (the
  `request-red` contract).
- **An unrecognised escalation category is counted, not silently dropped (F40).** The
  dispatch keyed on four bare literals with no default, so a new or renamed category
  vanished exactly like a deliberate exclusion. Exclusions are now an executable set;
  anything outside {classified} ∪ {excluded} is charged to bareloop as a stale mapping.
- **The drafter is offered a PER-STEP share of the budget, not the whole pot (F40).** The
  config is drafted once and re-validated at every step against what is left, so a ceiling
  sized to the whole budget went stale the moment step 1 spent: step 2 then red `bounds` on
  an unchanged config with money still in the pot. The advertised ceiling is now
  `(budgetUsd − drafting reserve) ÷ predicate steps`, which still fits after earlier steps
  have spent (the shares sum to the reserve-less budget). A drafting bound, not an
  enforcement one — cap-not-estimate is unchanged and still tested, and a step needing more
  than its share cap-halts cleanly rather than starving the steps after it. **Every shipped
  job has one predicate step and is arithmetically identical.**
- **`jobs/aurora-fix.json` counts tests EXECUTED, not tests PASSED (F40).** A passed-count
  floor conflated "did the close judge?" with "did the tests pass?", so the red tree the job
  exists to fix fell under the floor and escalated as an instrument crash at precheck,
  before the worker ever ran. Pattern is now `collected (\d+) items`; the patient's
  `close.sh` swaps `-q` for `-ra` (`-q` prints no executed-count line at all, and `-ra` is
  required or the job's `gapKeep "^FAILED "` loses every line it carries to the worker).
- **Revisor rounds no longer spend the worker's per-attempt bound (F40).**
  `roundsThisAttempt` resets once, *before* the revisor phase, and revisor turns share
  the worker's metered handler — so R revisor rounds silently left the worker 40−R while
  the prompt still advertised 40, and a revisor burning the bound stopped the worker loop
  before its first tool call. Money still meters on the run's axis (F12); only the round
  charge moved. Restores "the advertised bound and the enforced bound stay the same
  numbers on both axes", and matches the carve-out the summarizer fold already had.
- **Two F6 cost launderings closed (F40).** `run-job1`/`run-job2` printed
  `spent: $0.0000` for provider-red/pricing-red runs (whose `job-end` carries no
  `spentUsd`, and which can end after real priced spend) — now `UNKNOWN`, the
  `run-battery` spelling. The `revision-red`/`revision-accepted` spine events recorded
  `costUsd: 0` for an unpriced revisor — now the honest null.

### Added

- **`scanSecrets(raw)` — the ONE spelling of the raw-text secret scan (F40).** The scan
  was hand-rolled at seven call sites off `SECRET_PATTERNS`; detection and redaction
  must never disagree about what a secret looks like. Exported beside the inventory,
  `sweepSecretLiterals`'s text-side twin.

### Changed

- **Tool-mode attempt bound raised 24→40 rounds (F37).** The TESTGEN calibration curve
  measured that no prompt condition (bound undisclosed / disclosed / disclosed+pacing
  strategy) produced a graded one-shot at 24 rounds — the worker's read-first prelude
  eats the window — while one run proved a form-passing suite fits when writing starts
  by mid-attempt. The per-attempt cutoff and the Gate's run-wide `maxTurns` now derive
  from ONE hoisted `TURNS_PER_ATTEMPT` constant (they must agree or the enforced bound
  drifts from the advertised one).

### Added

- **F32 — worker-crash attribution: a close crash the worker caused is a gap, not a stop.**
  Battery pass 1 (F31) measured the gap: 4 of 7 rows whole-file-rewrote an orchestrator,
  broke imports, the close crashed under the judged floor, and the run **escalated** — the
  worker was never told "your edit crashed the suite", so no plant that needed a second
  attempt ever got one. F17's forbidden zone was built against instrument crashes and could
  not see worker-attributable ones. Now: a `crashed` verdict with worker writes on record
  routes as the DISTINCT verdict **`worker-crash`** (spine event with the file list), the
  gap tells the worker which files it wrote and to fix or revert, and the loop continues
  under the same caps. Attribution instrument: the gate audit's allow-decision write/edit
  lines, run_id-scoped, read through an injected `workerWrites` seam (`ralph` stays
  stdlib-only and dumb). Escalation is UNCHANGED for true instrument crashes: crash at
  precheck (structurally pre-worker) or crash with zero writes stays `close-crashed`, never
  retried; an unreadable audit attributes nothing (fail toward the old behavior). Validated
  against the real instrument (P3 rerun, sonnet, $0.77): all three crashes routed and fed
  back, zero escalations-eaten rows, honest `cap-halt` stop — pass 1's same plant died at
  attempt 1 with the worker never told. TDD, suite 292 → 299.
- **BA-13 consumed — the anchored edit verb (`bare-agent` 0.27.0 → 0.29.0).** `TOOL_MENU`
  gains **`edit`** (job-spec grantable; `run` stays locked), `TOOL_BY_VERB` maps it to
  `shell_edit` (anchored exact-once replace: BA-4 param guards, atomic rename, anchor-miss
  as a refusal RESULT so the worker re-anchors). Judged by the SAME `writeScope` fence as
  `write` (bareguard action type `'edit'`, already in its FS vocabulary); the F32
  attribution instrument counts edit actions as worker writes; the tool-mode persona
  carries the strategy (prefer the edit verb — F31: 4 of 5 big-file whole-writes broke the
  tree). The frozen battery spec pins its grant explicitly, so the menu widening does NOT
  change what the signed hash buys — granting `edit` to the battery is a new spec version.
  Suite 299 → 303.

### Fixed

- **F33 — two verb-blind reporting instruments (battery pass 2's audit).** Pass 2 ran
  7/7 attempt-1 green at $0.94 under the newly signed `edit`-granting spec — and the
  battery's printed table said `writes=0` on a pass whose every fix was one anchored edit:
  the collector counted only `write` actions, built before the `edit` verb existed and
  never re-audited when the menu widened (F32's lesson, re-learned at the reporting layer
  in the same session it was minted). `culpritRead` was equally blind to the retrieval
  channels: P5 greened with the culprit's body handed to it by the drafted config's
  `before-attempt` recall hook (`body: true` + litectx recency boost ranking the
  just-planted chunk into the hits) — invisible to an instrument that only saw gated
  reads. Fixed: the collector counts write AND edit as write-class; `culpritRead` sees
  every read-class channel; both recall emit sites (`ctx-tool`, `hook-op`) now carry
  `paths` so downstream instruments can see what reached the worker's context. The
  archived pass-2 results JSON keeps its wrong zeros; FINDINGS F33 is the corrected read.

- **F28 — the gap bound cut every failure line out of the worker's feedback.** The first
  real end-to-end firing of the N2 loop delivered a 1,927-char gap containing **zero**
  `not ok` lines: `ralph`'s `boundGap` keeps a head sample + elided middle + tail, and a
  large TAP suite (`npm test`, ~67KB) prints its failing tests in the *middle* — so the
  worker was told "5 fail" and never *which*, three attempts running, and never navigated to
  the culprit file. New optional **`close.gapKeep`** (job-spec, `predicate` only): a regex
  **source** whose matching close-output lines are preserved in a capped, clearly-delimited
  kept-failures block between head and tail — the failing-test NAMES reach the worker
  regardless of where they print. Hard-capped (50 lines / 8192 bytes, whichever binds) so a
  pathological close cannot rebuild the bloat; a trimmed block announces the trim (no silent
  truncation). Validated like `judged.pattern` (must compile as a RegExp, else a spec red
  before any tokens); **arbiter territory** — the drafted workflow config cannot express it.
  Also fixed the adjacent hazard: the gap now combines **both** streams (stdout + stderr), so
  a failure on stdout survives stderr noise (the old `err || out` returned stderr alone and
  lost it). `jobs/mailproof-fix.json` gains `"gapKeep": "^not ok"` (spec re-signed). Threaded
  spec → `runJob` → `interpret` → `ralph` parallel to `judged`. TDD, suite 281 → 291.

### Changed

- **Consume `bare-agent@0.27.0` — the N2 build gate (BA-4) is cleared.** 0.27.0 ("Provider
  Fidelity & Honest Termination") shipped the entire upstream ask queue this rung filed:
  BA-4, BA-5, BA-3, BA-6, BA-7, BA-1 (+ BA-10/BA-12). **BA-4** (`shell_write` truncating a
  file to zero bytes on absent `content`) was the hard N2-exit blocker — its four acceptance
  criteria are re-verified locally against the published tarball, so a write-granting tool
  mode can ship honestly. The tool-mode middle (`src/interpret.js`) is updated to the new
  contract: a **`truncated:max_tokens`** round (BA-6 — a round the API cut off, previously
  laundered into a clean `error:null` finish, F25) now escalates as **provider-red** (retry,
  the F11 transport class) instead of being scored as an empty attempt; **`loop.stop()`**'s
  new `error:null`+text return (BA-3/BA-5) let the `stoppedByBound` shim be **deleted** (it
  was dead under the new contract and could have swallowed a genuine halt); and
  **`cacheMessages: true`** (BA-1) is wired on the worker loop — the transcript cache the
  job #1 cost wall (F18: 754k full-price tokens, died at cap) needed. Regression test for
  the truncation path added (mutation-checked). Suite 280/280, typecheck clean.

- **Agent/IDE scratch gitignored and de-tracked.** `.gitignore` now default-denies every dot-directory (`.*/`), re-admitting only what ships (`.github/`). Per-machine agent/IDE state (`.claude/`, `.litectx/`, `.idea/`, …) regenerates locally and only added noise and churn; any already-committed copies are removed from tracking (local files kept on disk). Repo hygiene only.

### Added
- **N2 — the headless single-job loop (rung 3 of the ladder), modules 1–4 + 2b.**
  - **`runJob(spec, opts)`** (`src/run.js`): the runner — approval gate (human-signs-always,
    refuses before ANY token: `unapproved-spec`) → litectx known-answer smoke before tokens
    (`smoke-red`, adaptlearn A3) → config drafting through the PRICED path, one sealed shot
    + one redraft with reds fed back (`config-red` on a second red, zero grinding) →
    sequential per-step interpret loops under the ONE cumulative ledger (a step-red stops
    the job with attribution: `step-red:<id>`) → the hitl step opens a **draft PR
    deterministically** (branch → stage the job fence ONLY → commit → push →
    `gh pr create --draft`, through an injectable shell-owned exec seam — model tools never
    touch git; a failure is `pr-red` + the escalation still fires) and ends `escalated` by
    design, the PR URL riding the decision-ready escalation. New spine vocabulary:
    `job-start/end`, `step-start/end`, `primitive-smoke`, `draft-result`, `pr-opened`,
    `pr-red`.
  - **Tool-mode middle** (module 2b): `job-v1` steps gain `mode: "text"|"tools"` and
    `tools` (unique subset of `read|grep|write` — `TOOL_MENU`, frozen; requesting `run`
    reds: locked-but-listed, admission waits on request-red evidence). The SPEC owns the
    grant; the drafted config cannot express either. In tool mode the worker drives
    bare-agent's shell tools with every call policy-checked against the same fence
    (`actionTranslator` maps tool calls onto write/read actions; paths resolve exactly as
    the tools resolve them), reads pinned to the workdir (`readScope`), a denial streak
    stopping as `gate-red`. `STEP_MODES`/`TOOL_MENU` exported.
  - **`artifact-red` + fence-robust extraction** (module 3): ONE parser (`extractArtifact`)
    for every model-output parse — prose-wrapped and mid-text fences extract clean; a
    non-artifact response reds on its OWN axis, writes nothing, and the retry is told why
    (non-terminal, under ralph's cap). Text mode only — in tool mode the tools write
    directly and the close judges the tree (there is no response artifact to red).
  - **ralph options** (module 1): `closeTimeoutMs` (close wall-clock cap, was hardcoded
    120s) and the tail-biased gap bound (400 head + 1500 tail — the assertion diff lives
    at the end; head-only truncation fed the worker pure preamble).
  - **The upstream ledger** (module 4): `updateLedger({ledgerFile, spineFiles})`
    (`src/ledger.js`) folds run spines into ONE append-only incident JSONL — the
    A1/A2/A3 upstream-ask flow, mechanized: evidence in, human judgment out
    (`suggestedAsk` is a template seed, never an auto-file; status rows
    `filed → fixed → consumed` stay human-appended). Keys `lib:verb:class:sig` dedupe
    the same bug across runs (short hash of the path/number-normalized detail); rows
    are cumulative deltas, the fold is current state, and the collector is idempotent
    over the same corpus — the ledger is derived and reconstructible, spines stay
    ground truth. Classes worst-first (`LEDGER_CLASSES`, frozen): `silent-degradation`,
    `runtime-red`, `provider-red`, `pricing-red` (added vs the design doc — F6),
    `capability-gap` (ships dormant until in-loop admission), `broken-close`,
    `request-red`, `retention-red`, `config-red` (attributed to bareloop's own
    drafting schema). Excluded by doctrine: bare `cap-halt` (budget story),
    `close-verdict`/`artifact-red` (worker stories), `gate-red` (governance working
    as intended), `pr-red` (operator environment). Pure pieces exported:
    `classifyIncidents`, `foldLedger`, `ledgerDeltas`. Design record:
    `docs/plans/2026-07-11-upstream-ledger-design.md` + 2026-07-13 addendum (the
    bareloop event mapping). CLI lands at N5; the panel reads the same file at N6.
  - **Resume-to-cap: close-first skip** (module 4.5): every predicate step runs its
    close BEFORE any tokens (`close-precheck` on the spine, output scrubbed at capture
    like every close). Already-green skips the step for zero tokens as a DISTINCT
    record (`step-end` outcome `already-green`, never plain `green` — nothing was done,
    so it mints no learning credit and runs no on-green retention); a close that cannot
    RUN stops `broken-close` before any provider call. Config drafting is deferred to
    the first step that actually needs a worker (still one sealed shot + one redraft,
    always drafted fresh per run) — so the resume story is: a `cap-halt` stop is the
    checkpoint (the workdir + the closes), the human raises `budgetUsd` (new spec hash,
    re-sign) and reruns, finished steps skip in seconds, and a clean cadenced rerun
    costs ZERO provider calls. Design record: the 2026-07-13 addendum on
    `docs/plans/2026-07-12-n2-headless-loop-design.md`.
  - **The cadenced no-op is silent (F7).** A `hitl` step now checks the fence
    (`git status --porcelain -- <fence>`) before touching git: an affirmatively-clean
    fence emits `pr-skipped` + `step-end: already-green` and the job ends **green** —
    no PR, no escalation. (Before: a green-repo cadence opened a branch, and `git
    commit` correctly failed "nothing added to commit" → a broken-PR escalation every
    single day. A hitl close is a human decision point; with no changes there is no
    decision.) A FAILED check — not a repo, broken git — falls through to the PR path
    and reds honestly: an unknown fence state is never a green.
  - **The PR step hands the checkout back (F7).** The starting branch is read before
    anything moves and restored on every path, success or failure; a restore that fails
    is a loud `workdir-red` naming the stranded branch, and never un-opens a real PR.
    (Before: the workdir was left on `bareloop/<job>-<id>`, so the next cadenced run
    branched off the previous run's unmerged branch and judged its close against that
    state.) New spine vocabulary: `close-precheck`, `pr-skipped`, `workdir-red`;
    `step-end` gains the `already-green` outcome.

  - **Nine defects found by the first REAL-MODEL runs of job #1 (F8–F16)** — all fixed
    TDD-first, all invisible to a stubbed seam:
    - **`cwd` (F8):** `runClose` spawned the close with NO cwd, so a cwd-relative close
      (`npm test`) ran in the RUNNER's directory — the arbiter judged the wrong repository.
      `cwd` now threads runner → `ralph` → `spawnSync` (`ralph({cwd})`, `runClose(…, {cwd})`).
    - **Drafting ceiling (F9):** the prompt advertised the JOB budget while the validator
      enforced budget − drafting-spend — a bound the drafter was never told, so every real run
      (the model claims the ceiling it is given) deadlocked `config-red`. The shell now reserves
      its own drafting allowance and advertises `budget − reserve`: one number, advertised and
      enforced.
    - **Repository root (F10):** tool mode now tells the worker the absolute workdir. bare-agent's
      shell tools resolve relative paths against the PROCESS cwd, so a worker with no root is
      blind — the real one groped `/home/…`, the runner's dir, then `/`, and the fence denied it.
    - **`provider-red` in the worker path (F11):** a transport throw out of `loop.run()` (the real
      run: `read ENETUNREACH`) was filed `interpreter-red` ("fix the middle"). It is a provider
      failure — retry, don't debug.
    - **Per-round metering (F12):** the ledger accounted `worker-result`, emitted only after
      `loop.run()` RETURNS — so an attempt that HALTS reported nothing: the real run spent $1.4375
      and the ledger said $0.0048. Money is now metered per ROUND (`worker-round`, at
      `onLlmResult`), including the round that trips the cap. Unpriced is never free (F6).
    - **The close's current output (F13):** the precheck's gap now reaches the first attempt as the
      tree's state (never as "your previous attempt"). The `run` verb is locked, so without it the
      worker cannot see the failure it was hired to fix.
    - **The arbiter's books (F14):** tool mode denies reads of `gate-audit.jsonl`, `.smoke` and
      `.litectx` — the real worker read its own gate audit and spine. The agent does not author its
      arbiter, and does not read its records.
    - **The loop contract (F16):** the tool persona now tells the worker it is ONE attempt inside
      `while close-red and under-cap` and will be re-run with the close's verdict. Without it a
      model one-shots — the real run read for 12 rounds, never wrote, and ate the whole budget.
    - **Job #1's close (F15):** `node --test --test-reporter=dot`, not `npm test` — the tail-biased
      gap bound buries mid-stream failures in a 391-test TAP stream, so the worker was told "3
      failed" and nothing else. A close's output format is part of its contract with the worker.

### Changed
- **`job-v1`: requesting a locked tool is now a DISTINCT red.** `tools` containing
  `run` reds with code `request-red` (was a generic `invalid-value`) so the ledger can
  tally admission demand — a generic code buried the evidence as a typo. An unknown
  tool name stays `invalid-value`. `LOCKED_TOOLS` (frozen, `['run']`) exported.
- **`interpret` opts:** `target` is now optional (required in text mode only); new
  `mode`/`tools` opts thread the spec's grant. Additive — existing callers unchanged.
- **Cost contract:** `extractRules` returns `costUsd: number|null` — null is the honest
  "spend unknown" (F6); callers must not coerce it to 0.

### Fixed
- **Review round 2026-07-13 (8 confirmed findings, all execution-verified):**
  - **extractArtifact wrapper-vs-content gate:** a fence counts as the artifact's
    wrapper only when it opens within the first 5 lines of the response; a fence
    buried deeper inside an unfenced reply is the artifact's OWN content and the
    whole reply is the artifact, verbatim. Before: an unfenced doc-generator module
    containing a ```js example``` was silently truncated to the 2-line fragment
    with `red: null`, corrupting the close signal. Trade-off pinned in tests:
    past the window, prose + fence is treated as the artifact (rare under the
    no-fences persona); fence-heavy artifacts belong in tool mode.
  - **Secret-leak channel closed:** `openDraftPr` now scrubs git/gh subprocess output
    with the ONE shape inventory (`SECRET_PATTERNS`) at capture — a credentialed
    remote URL echoed by a failed `git push` never reaches `pr-red`/the escalation's
    `pr.error` on the append-only spine (same doctrine as the close path).
  - **Plan-shape spend is metered:** the job ledger accounts `worker-plan` events too
    (a separate `loop.run` whose metrics never fold into the implement call's) —
    plan calls now drain `spentUsd` and an unpriced plan call halts `pricing-red`.
  - **The spine never dangles:** a provider transport throw during drafting is a
    decision-ready **`provider-red`** terminal (new outcome + escalation category,
    classified by the ledger); an interpreter throw outside the loop (e.g. a broken
    gate audit path) escalates `interpreter-red` with a terminal `job-end`.
  - **Reds-before-tokens for the call, not just the spec:** a text-mode job invoked
    without `opts.target` is a `job-red` before ANY provider call (`interpret`
    throws a loud TypeError for direct callers); previously it burned a draft + a
    worker call, the gate default-allowed the absent path, and `writeFileSync`
    crashed as a misfiled interpreter-red.
  - **Whitespace-padded `close.cmd` reds** (`invalid-value`) — a leading space made
    `spawnSync('')` throw synchronously past every belt; the runner also trims
    before splitting (defense in depth). **`cap-halt` job outcome:** drafting spend
    that consumes the whole budget stops honestly (no paid redraft over a blown
    budget, no config-red blaming the drafter).
  - **One instrument for the F6 cost read:** `priceOf(result)` (`src/text.js`)
    replaces four hand-copied `metrics ? costUsd : (cost ?? null)` spellings;
    `REMEMBER_KINDS` is exported from the validator so the drafting prompt
    advertises the menu the validator enforces (no drift). `request-red` reds carry
    the locked verb as a **structured `verb` field** — the ledger keys on it (prose
    stays a legacy fallback). Stale "clamped by validation" JSDoc corrected (the
    validator REDS bounds; it never clamps).
- **Three silent $0 cost launderings (the F6 class) in shipped code:** `interpret`'s
  worker cost emit (`?? cost` chain), `extract.js`'s rules-path cost (`?? cost ?? 0`),
  and `extract.js`'s transport-throw path reporting unmeasured spend as `$0`. All now
  carry the honest null + `unpricedRounds`; `runJob` halts `pricing-red` on either
  signal (unpriced is never free — F6, PRD v1.8).

### Fixed (release review, 2026-07-19 — fresh full gates over the whole branch)

- **The plan-only call no longer carries the tool menu.** In tool mode with a drafted
  `loop.shape: 'plan'`, the decompose call ("Plan only, no code") was offered the full
  granted menu — a model calling `shell_write` during the plan round mutates the tree
  before the implement round exists. The menu IS the grant (2b): the plan call now gets
  an empty menu. Reachable by any tool-mode job on any run (the drafter picks the shape);
  the combination was unexercised by any test until now.
- **`extractRules` consumes the parser's own red.** It took `extractArtifact(...).code`
  and dropped `.red`, so an empty model response surfaced as a generic JSON
  `parse-error` instead of the already-computed `'empty response'` — the ONE-parser
  doctrine requires both callers to consume the red field (`interpret` already did).
  Now a distinct `artifact-red`.
- **`run-job1` couples `shellCapUsd` to `spec.budgetUsd`** like every sibling runner —
  the library default cap of $2 was a second, silent ceiling: a signed resume top-up
  above $2 would red `bounds` on a budget the human explicitly approved (the advertised
  budget must BE the enforced one).
- **`ctx_get`'s repo-relative conversion is boundary-aware** (`workdir + sep`): a bare
  prefix match would garble a sibling path like `<workdir>-backup/x`. Defense in depth —
  the gate independently denies such paths before the tool executes.
- **`jobs/litectx-maintainer.json`: `gapKeep "^✖ "` + the `edit` grant** — the two
  omissions vs every sibling spec. The keep pattern is derived from the real
  `--test-reporter=spec` red output (failing tests repeat unindented in the summary
  block, so each failing-test NAME survives the gap bound exactly once — F28). Spec
  edit = new hash; `run-job1` refuses until re-approved.
- **`scanSecrets` + `CLOSE_FAULTS` are exported from the package root.**
  `bareloop.context.md` documented both as public API; the exports map admits only
  `"."`, so neither was actually reachable by an adopter. The contract is now true.
- **Recorded, parked (arbiter territory):** symlink write-through is bareloop's
  caller-contract debt — bareguard documents that its fence resolves lexical traversal
  only and callers must canonicalise. No granted verb can create a symlink; the vector
  needs a pre-existing one inside the patient's writeScope. UPSTREAM-ASKS "OUR SIDE" §7.

## [0.2.0] — 2026-07-12

### Added
- **N1 — the job/close schema (rung 2 of the ladder).** `validateJob` (`src/job.js`):
  the operator-owned `job-v1` spec — the arbiter's rulebook as pure declarative data
  (close chain, budget, outer write fence, environment label, escalation), validated
  reds-before-tokens with pinned `code:path` reds. The arbiter split is guarded from
  both sides by inexpressibility (workflow config can't say `close`/`provider`; job spec
  can't say `hooks`/`loop`/`memory`, minting claims, or the shell-owned retry cap).
  Close-authoring hierarchy (PRD §7) enforced as a class menu keyed by close type —
  verdict-class laundering (`rubric` claiming `hard`) is a named red `close-hierarchy`.
  `jobSpecHash` + `checkApproval`: the pure half of human-signs-always (sha256 over
  canonical JSON; an edited spec is unapproved by construction; the N2 runner enforces).
  Design record: `docs/plans/2026-07-12-n1-job-close-schema-design.md`; POC verdict: F4.
- **Two-layer write fence.** `validateConfig` accepts `jobWriteScope` (the job spec's
  operator-owned outer fence); every workflow scope must fit inside it — path-boundary
  aware (`src2` is not inside `src`) — or it reds `scope-escape`. Same containment law,
  same code, both layers (the F9 lesson).
- **Reserved spine vocabulary: `coordination-red`** (V7, PRD v1.7 #1) — documented in
  `bareloop.context.md`; no machinery until job #1 surfaces one.

### Changed
- **`validateConfig` returns `{ ok, reds, config }`** — the parsed config on ok, `null`
  on any red; kills the interpreter's double-parse (N2+ queue item absorbed). Additive
  for callers reading `ok`/`reds`.

### Fixed
- **Review hardening (post-build /code-review, 8 findings fixed + 6 sub-cap cleanups;
  all fixes negative-tested and mutation-checked, zero feature regressions):**
  cadence/escalation red unknown keys (the last smuggling level in a signed spec is
  closed); the `jobWriteScope` fence opt fails CLOSED — a malformed fence is its own
  `fence-invalid` red, never silently skipped, and each escaping scope reds at its own
  indexed path (`gate.writeScope.N`); scope normalization moved into the shared
  `globToPrefix` (leading `./`, interior `/./`, `//`, trailing `/` collapse) so a
  validateJob-green fence like `src/` no longer deadlocks contained workflow configs;
  `canon()` follows JSON semantics (undefined-valued keys dropped) so approvals survive
  a disk round-trip, and `checkApproval` never throws (non-JSON spec → `false`);
  `SECRET_RE` gained a left boundary (`flask-sqlalchemy` no longer reds) and the sweep
  is shared by BOTH validators — the agent-authored workflow config is now swept too;
  `interpret` accepts `jobWriteScope` and enforces the fence at the choke point (entry
  + revision candidates); revision candidates are judged and installed on their PARSED
  form (a JSON-string candidate no longer false-reds arbiter-touch); exported arbiter
  menus are frozen; `isObj`/`isNonEmptyString` single-copied in `validate.js`.
- **Second-round review (self-review of the hardening commit found a regression IT
  introduced — all fixes TDD'd, mutation-checked, zero feature regressions):**
  **critical containment escape** — the fence-normalization added to `globToPrefix`
  stripped a leading `./` before collapsing `//`, so `.//src/**` minted the ABSOLUTE
  prefix `/src`, validated green, and resolved outside the run directory at enforcement
  (design law #1); fixed by collapsing `//`+`/./` first (so `.//src/**` → `src`, safe),
  a belt in `scopeContained` rejecting any normalized-absolute prefix, and an enforcement
  belt in `interpret` that refuses to build a Gate whose resolved scope escapes the
  workdir. `canon()` now honors `toJSON` (a `Date` no longer hashes as `{}`; distinct
  values no longer collide) and `jobSpecHash` never throws (the minting path the runner
  calls directly is now crash-free on `BigInt`/cycles). `SECRET_RE` left boundary extended
  to `-`/`_` (`pipeline-sk-transform-utils-v2` no longer false-reds; real keys still red).
  `jobWriteScope: null`/`undefined` are the legitimate no-fence spellings (no more deadlock
  on every config); a malformed fence reds `fence-invalid` at path `jobWriteScope`, not the
  innocent workflow field (no ledger misattribution), with the detail bounded. Shared
  `legalScopeEntry` gives the scope-legality law one home across all three call sites.
- **Secrets never enter the spine (hard line), enforced at the source.** `runClose`
  (`src/ralph.js`) scrubs close-command output the moment it is captured, so a secret a
  checked command echoes (a 401 dumping a `Bearer …`/`sk-…` header) never reaches the
  append-only spine or the next worker prompt. The redactor is injected (the shell stays
  stdlib-only); `interpret` wires bareguard's exported `redact`. A benign gap is returned
  byte-identical — the failure still reaches the human, just without the token (design
  law #7 / V4 intact: the redactor is a fixed shell primitive, not an emergent component).
- `NOTICE` ships in the tarball (npm auto-includes LICENSE/README but not NOTICE; Apache-2.0
  wants both) — found validating the installed 0.1.0 artifact.
- **Release-gate review (fresh `/security` + `/diff-review` on the whole release diff;
  every finding execution-verified, every fix TDD'd):** the spine redactor now scrubs
  **every shape the validator reds** — bareguard's defaults cover only `Bearer`/`sk-`,
  so a git close echoing a `ghp_`/`github_pat_`/`AKIA`/`xox` token passed unredacted
  into the append-only spine (the most plausible leak for job #1, a GitHub PR workflow);
  `SECRET_PATTERNS` is now the one shape inventory shared by detection and redaction.
  `interpret` normalizes `workdir` once at entry — a trailing-slash or relative spelling
  made the enforcement belt false-red every legal scope — and the belt now treats a scope
  resolving to the run dir itself as escaped. `checkApproval` no longer routes through the
  un-hashable sentinel (two distinct un-hashable specs cross-approved each other; now
  un-hashable = unapproved). The secrets sweep tests object **keys**, not just values (a
  token could ride a key in a `gold` `expected` onto the spine through a green spec). A
  non-object `cadence` reds once at `cadence`, not twice at paths that don't exist.

## [0.1.0] — 2026-07-11

### Added
- **PRD addendum v1.5: the upstream ledger.** Auto-detected upstream fixes + user-facing
  workflow debugging, derived purely from the spines: 8 lib-incident classes (test reds
  and budget halts excluded by design — workflow stories never pollute the upstream
  queue), signature-deduped counts, append-only state-as-fold, human-appended fix
  lifecycle (the tool drafts, never files). Two audiences, one file: panel workflow
  health (N6) and the maintainer's pre-drafted UPSTREAM-ASKS queue. New admission
  obligation ~N2/N3: per-job known-answer `primitive-smoke` before tokens — the only
  detector for silently-degrading primitives (adaptlearn A3 class). Spec + reference
  implementation upstream in adaptlearn (validated: re-derived the menu-probe session's
  incidents, zero false positives from ~100 close reds).
- **F2 + PRD addendum v1.4: the menu probes return (adaptlearn F21/F22).** The v1.1 §4
  graduated-disclosure open question RESOLVED: the registry gate is met (menu axis
  wired-in; admission chain proven end-to-end) — the request-red registry builds ~N3/N4.
  Author selection is cargo-cult (zero need signal; picks are a superset of need); need
  reads off the ledger (within-run request-red frequency + outcome contrast); curation is
  evidence-driven, never appetite-driven. New doctrine: partial retrieval poisons gap
  attribution. N2 requirements filed: artifact-red category, fence-robust extraction.
- **N0 — the token-free rung (PRD §10).** The five spine modules, rewritten from the
  adaptlearn originals (graduation-is-a-rewrite): `src/spine.js` (append-only JSONL
  emitter; seq monotonic, ts last), `src/ralph.js` (the dumb shell: close exit code =
  truth, cap-halt its own category, decision-ready escalations), `src/validate.js`
  (schema v1 predicate — named reds before tokens; litectx-bound vocabulary; `diffPaths`
  one-knob checker), `src/interpret.js` (the only config reader; composes Gate + LiteCtx +
  Loop; mid-run revision seam with interpreter-owned acceptance; emits `config-final` —
  the run-as-executed record, design law #2), `src/extract.js` (rules distiller: one
  sealed shot, bounds enforced mechanically, rejected whole). 70 tests carried from
  adaptlearn's reference semantics, all hermetic and token-free (scripted stub providers).
  Rigging per LIBRARY_CONVENTIONS: tsconfig (checkJs + strictNullChecks), `typecheck` /
  `build:types` / `prepublishOnly` scripts, `.github/workflows/ci.yml`
  (typecheck → build:types → test, no lint). Deps: litectx ^0.28.0, bareguard ^0.12.0,
  bare-agent ^0.26.2. Code-review hardening (two rounds, all guards watch-it-fail
  validated): writeScope **containment reds** (no absolute/Windows paths, no ".."
  segments, not the run dir itself — a scope can never reach the arbiter's inputs,
  design law #1); **verb placement tightened** — each verb legal only in its one
  effective slot (recall/compress → before-attempt, stash → after-red, remember →
  on-green; an inert-but-listed op is a fake knob in the contrast evidence, law #3);
  **prototype-safe lookups** (`Object.hasOwn`) in the validator's param check and the
  shell's escalation decision map; **silent-red gap sentinel** (a close that exits
  nonzero with no output must not kill feedback/stall detection); spine **reserved-key
  guard** (type/seq/ts are the envelope's, by mechanism); shared **`globToPrefix`** and
  **`stripFences`** (`src/text.js` — one copy each, F9-class drift guards);
  `extractRules` **never throws** (provider transport errors degrade to a
  `provider-error` red as data); halt-as-return guard in `ask()` (bare-agent returns
  `{error: 'halt:…'}` rather than throwing — forward armor for N2's tool loops); honest
  cost emit (`metrics.costUsd ?? cost` — unpriced stays null, never a silent zero);
  **package entry point** — `src/index.js` + `main`/`types`/`exports` map per
  LIBRARY_CONVENTIONS §2 (the shipped `.d.ts` were previously unreferenced and the
  package unimportable); a `CategorizedError` typedef and a `RecallHit` typedef replace
  every `any`-cast (CLAUDE.md library-shape rule).
- **F1 in `docs/FINDINGS.md`:** first `npm install` as a suite consumer surfaced two
  upstream gaps (stale bare-agent peer range; GateDecision/Decision null-reason type
  drift) — both fixed upstream and consumed via bare-agent 0.26.2, per two-red routing.
  No shims.
- PRD **addendum v1.3** + CYBERNETICS.md O1–O5: the orchestration position — not a second
  runtime modality (credit attribution, accumulation, the arbiter — grounded in F15–F20);
  convergence path is orchestrate-first-encounter → crystallize via run-as-executed
  inheritance; admission only by pre-registered probe.
- PRD **addendum v1.2**: the menu-breadth (graduated-disclosure) probe is assigned to
  adaptlearn (successor-POC track, F19/F20 style) and returns to bareloop as findings;
  the registry-gating separation requirement is unchanged.
- PRD locked at **v1** (2026-07-11) after the bloat audit: §6→§9 open-questions dedup,
  §4 secrets-never-enter-the-spine invariant, §5 mobile-responsive mandate. Amendments
  from here are dated addenda, never rewrites.
- PRD **addendum v1.1** (post-lock interview + adaptlearn cross-check): panel layout and
  web-CLI command bar; full five-package primitive disclosure with the **two-red routing
  rule** (locked-but-exists → in-loop registry admission; missing/broken → fix baresuite
  and consume, never a local shim); **graduated-disclosure** open question pre-registered
  with M3 discipline (minimal-menu vs +1-extra contrast must separate before the
  request-red registry is built) — verified never exercised in adaptlearn.
- Panel spec — **PRD Appendix A** (provisional; briefly `PANEL.md`, folded into the PRD
  same day — one product doc): two panes (left chat + command bar speaking the exact
  headless-CLI verbs; right progress/cost/step over results cards); primitive menu
  grouped under recall / compress / stash / remember (provisional); context-graph third
  view reserved (consumes litectx `ContextGraph` + the spine); mobile stacks; headless
  first.
- `.github/workflows/publish.yml` — npm trusted publishing (OIDC, no token), manual
  dispatch, idempotent, asserts registry end-state.
- `bareloop.context.md` — adopter contract per LIBRARY_CONVENTIONS §3 (draft; API
  sections fill in as rungs land). `LICENSE` + `NOTICE` (Apache-2.0, matching the suite;
  corrects the 0.0.1 placeholder's MIT declaration).
- README rewritten in the bareagent shape: banner, badges, agent-first quick start,
  layers/verdict tables, science table, ladder roadmap, ecosystem section.

### Changed
- `docs/UPSTREAM-ASKS.md` repurposed: upstream-gap **fix queue** only (we own baresuite —
  fix-and-consume, version bump; request-red admissions resolve in-loop and never land
  here).
- Repo hygiene per LIBRARY_CONVENTIONS §7: `.claude/`, `.litectx/`, `.idea/` ignored and
  de-tracked; `CLAUDE.md` stays tracked as the agent-doctrine file.
- `package.json` takes the library shape: `"type": "module"`, Node `>=20` (bareguard's
  floor governs), `files` ships `src/` + `types/` + the doc set (paths land at N0);
  repository/homepage links to GitHub.

## [0.0.1] — 2026-07-11

### Added
- **Repo cut** from the adaptlearn seed per the close-out plan (adaptlearn archived and
  closed at v0.11.1 — the science behind this product).
- **Named `bareloop`** (working dir renamed from the `looped` placeholder; `looped` and
  `reloop` verified squatted on npm). Name reserved: `bareloop@0.0.1` published to npm —
  README + package.json only, no code.
- Seed docs: PRD (named, v0.2 at the time), design record
  `docs/plans/2026-07-10-agentic-automation-successor-design.md` with the naming
  resolution annotated, adaptlearn FINDINGS F1–F20 + CYBERNETICS.md carried as closed
  records in `docs/00-context/`.
- Scaffold: `CLAUDE.md`, fresh `docs/FINDINGS.md` (numbering starts at F1),
  `docs/UPSTREAM-ASKS.md`, guardrails pre-tool hook (local), `.gitignore`.
- Public GitHub repo `hamr0/bareloop`, `main` branch.

[0.2.0]: https://github.com/hamr0/bareloop/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/hamr0/bareloop/compare/v0.0.1...v0.1.0
[0.0.1]: https://github.com/hamr0/bareloop/releases/tag/v0.0.1
