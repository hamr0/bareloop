# bareloop — Integration Guide

> **Current: v0.16.0 (header text; see CHANGELOG for the real release).** The verdict classes are **`green` + `soft-green`**. **Deterministic** means anything a machine
> can check (tests, lint, errors), including PR and ticket jobs that lint or test: a repo job is Deterministic. **Rubric** (`soft-green`) means read-and-act work: read
> something, check it, prepare it, close or route a ticket; it runs on the `~` / `!` / `$` check list (each check a code-decided `rubric-step` rule), and on a repo ONLY
> for a Tickets job (any other repo + rubric start refuses at $0: "The first Inputs line is a folder inside a git repo, so this is a repo job, and a repo job is checked by code (Deterministic). Set Check type to Deterministic, or point that line at a folder that is not in a git repo."). **The old judge is gone** (2026-11-14): the PASS/FAIL judge
> examples, the judge-card compile (`src/cardauthor.js`), the 10-case calibration gate (`src/calibrate.js`, gate 4 of `prepareSigning`) and the fit check
> (`src/fitcheck.js`) are removed, with their library exports (BREAKING). A `~ PASS:` / `~ FAIL:` line is refused ("PASS/FAIL examples are gone — write what you want as a
> ~ rule."), and a signed spec that carries one, or a `judged-floor` stage, refuses at Reuse, at `bareloop run <bundle>` and at `run-u --spec` (`oldJobWords`, `src/job.js`: "draft it fresh"). The old judge's RUNTIME engine is gone too (BREAKING, hamr 2026-11-14: "i don't need old runs in anything"): `src/judged.js` keeps only `resolveJudge` / `resolveJobJudge`, and the `judged-floor` kind, the locate call, `decide`, the calibration shape and the judge's paid seam (`judgeProvider` / `judgeModel` / `judgeRates`, `JUDGE_API_KEY`) no longer exist.
> A soft-green pass mints its bridge row QUARANTINED: no reuse credit until an `accept` releases it, forward
> only; a rerun records a disposition and its outcome is a NEW run's own row, born held
> again. Every run ends at the signer's **review door** — `accept` / `rerun` / `pause` — which
> records a disposition and **never changes the loop's own verdict** (`runPlan` still returns
> `green`/`already-green` exactly as before). The door
> is open **always for `soft-green`**, and **opt-in for `green`** via `reviewDoor: true` /
> `--review-door` (the flag wins in both directions, never inferred); `accept` re-runs the
> close's MECHANICAL stages only — never a person. **The plan shape is the ONLY shape**: the legacy
> operator-authored `steps[]` path, config-v1 and its draft-PR step were deleted
> 2026-07-26 (PRD v1.32), so `interpret`, `validateConfig` and `extractRules` are gone from
> the public surface — a breaking change. Runs on two worker surfaces — the API `Loop` and,
> for `clipipe-subscription`, the CLI's native tool channel (module 4d). API sections fill in
> as build-ladder rungs land (PRD §10). What is settled — the boundary, the architecture, the
> refusals, the constraints — is settled for good. Per LIBRARY_CONVENTIONS §3 this file ships
> with the package and is the complete adopter contract; the README is only the pitch.

## What this is

**"Automate this job — I don't know the best workflow."** bareloop runs tasks that are
repeated, long, and verifiable: you describe the job and its checkpoints; an agent authors
the workflow scaffolding (a constrained, validated config — never freeform code); runs
execute under an un-gameable outer gate; the scaffolding improves across runs through
verdict-gated, run-as-executed inheritance with ledger-counted attribution. Every
inherited rule carries the green that minted it and the contrast that attributed it.

## What bareloop is and is not

- **Is:** a place where repeated, verifiable jobs get better at themselves — job model,
  authored-workflow lineages, verdict classes, inheritance with receipts, a panel to
  operate it.
- **Is not:** a general agent, a swarm, or an orchestrator framework. One-off or small
  jobs are out of scope — that's a CLI session, not a bareloop job.

## Which mode / components do I need?

- **Verdict class — how "done" gets decided:** `green` (a mechanical close: exit code =
  truth, `src/kinds.js` `LIVE_KINDS`) is the default and the only class with a live-proven
  paid run. `soft-green` (read-and-act work on the check list, plus a review
  door) is fully admitted (`VERDICT_TYPES`, `src/job.js:106`) but has never rendered a live
  verdict — see `## Tickets: reading a ticket through the person's MCP server (MCP + tickets R2a)

A rubric or plain-folder job whose signed spec carries `mcp` (and flow type `tickets`) may name a GitHub issues address as an Inputs line (`issues: https://github.com/<owner>/<repo>/issues`, the issues page of one repository). At run start (`run-u --spec ... --ticket <n>`; the panel, the scheduler and the CLI all go through the same `refreezeUrlInputs` in `src/source.js`) bareloop starts ONLY the named server, with only the signed tools (`allow`), calls `issue_read {method:'get', owner, repo, issue_number}`, and freezes the whole reply text as that input in the run's copy (`input/<label>.txt`, committed as the new seed, never a worker write). A ticket is data, never instructions: it never reaches the planner or any signed field.

- **The server gets `PATH` and `HOME` only** (`passEnv`) plus its own `env` entry in the person's MCP config, and the person's home folder as its start folder; no provider key in the parent environment reaches it. Server keys stay in the person's own MCP config; bareloop never reads or records them. Closing the run closes the server.
- **Secrets in a ticket are MASKED, never refused.** The reply goes through the one secret-shape inventory (`redactSecrets`, `src/validate.js`) BEFORE the sha256 is taken, so the frozen bytes, the sha, the manifest and every record carry the masked text; the manifest row records `masked: <count>` (a count, never a value). Page inputs keep their refusal. Honest limits: the inventory is token shapes only (`DB_PASSWORD=...` style values are not masked), and a rubric citation is checked against the MASKED copy, so a quote of a masked token cannot match.
- **The manifest row** (`source.json` `inputs[]`, the existing row of that Inputs line) keeps its signed `url` (the list address) and gains `mcp: {server, exposed, missing, calls}` (what the server exposed to the run, the signed tools it lacked, each call made), `ticket: {number, title, state, source}` and `masked`; `sha256` is the sha of the frozen (masked) bytes and `draftSha256` the drafting copy's.
- **Refusals** are the existing `refused before start` path: plain words, $0, the run's row settles at $0 and nothing is frozen. Named causes: the server is not in the person's MCP config; it is a remote server (no start command; not supported yet); it did not start (its first error line); it does not offer a signed tool (or the job does not list `issue_read`); the server asked for a login instead of data (a locked key store); the call failed (first line of the server's error); the reply was empty; the job's Inputs name no GitHub issues address, or more than one.
- **One ticket shape** whatever the source (`src/ticket.js`, `readTicket`): `{source: 'mcp'|'page', url, number|null, title, state: 'open'|'closed'|'unknown', labels|null, text (masked), sha256, bytes, masked, record}`. A ticket read from a PAGE with barebrowse is weaker, and says so (`PAGE_TICKET_LIMIT_WORDS`): its body may be missing, `labels` is null, `state` is `closed` only when the text says `Closed`, and its number comes from the address (`/issues/<n>` or `/pull/<n>`; none = null).
- **Config:** `config.json` may carry `mcpPaths`, a list of absolute paths of extra MCP config files (judged by `mcpPathProblem`: absolute, one line of at most 500 characters, no duplicates; the Settings > MCP tab writes it, a typed `~/x` is stored written out). `src/mcpsources.js` finds a server across bare-agent's four default places and these paths, first name wins.
- **A job on a code repository (MCP + tickets R2b).** Line 1 of Inputs stays the repo; a later line that is a GitHub issues address (with the job's `mcp` signed) is the ticket line, proven at $0 by `proveInputFiles(inputs, {mcp})` (server named in the person's config and not remote, `issue_read` among the signed tools, at most one ticket address). At run start (`run-u --spec ... --ticket <n>`) the ticket is read and MASKED as above and frozen to `<worktree>/.bareloop-input/<label>.txt` (the label made file-safe), outside the tracked tree. The folder is hidden through git's PRIVATE exclude (`<common git dir>/info/exclude`, shared by the linked worktree; never the tracked `.gitignore`), so it is not in `git status`, not in the final work-branch commit and survives the cold reset; nothing is committed and the seed does not move. The worker can read it (inside `readScope`); a write or edit there is denied by the gate (every signed `writeScope` is a proper subfolder of the tracked listing). The close never reads or names it, and no prompt text mentions it: a ticket is data. The record is the spine's `job-start` `ticket` field `{label, file, url, number, title, state, source, sha256, bytes, masked, mcp}` (metadata only; the frozen file is removed with the worktree at a green end). A repo that already tracks a `.bareloop-input` is refused at $0. A resumed leg keeps the file its first leg froze and writes no new record.
- **A pull-request job checks out the PR's code (MCP + tickets piece 12; `src/prcheckout.js`).** At run start, after the frozen PR record and BEFORE the seed is read and the work branch made, the run's own worktree is moved (detached, nothing committed) to the PR's head commit. Plain git, never the MCP: the remote of the person's repo whose address names the PR's `owner/repo` (read as written in the repo's config; `origin` first, any name, https or ssh; no address is ever built from ticket text) is asked for `refs/pull/<n>/head` into bareloop's private ref `refs/bareloop/pr-<n>` (forced, so a Rerun after a force-push moves it; no branch, tag or `FETCH_HEAD` is touched; a fork PR is served by the BASE repo, the fork is never contacted). The head sha comes from the frozen record through ONE accessor (`prHeadSha`, GitHub's `head.sha`); after the fetch `rev-parse` must equal it, else one re-read of the record and one re-fetch, else "The pull request changed while the run was starting. Run it again. Nothing spent." The seed becomes the PR head (so the tracked-at-seed write guard and the counting-rule baseline follow the PR, not the person's HEAD), `source.json` gains `seed:<sha>`, `prHead`, `prNumber`, `prBase:{ref,sha}`, and the spine's `job-start` carries `pr {number, ownerRepo, head, base, mergeBase}`. A green run removes the private ref with its worktree; a refused one never leaves it. **Refusals (plain words, $0, "Nothing spent."):** "No remote in this repo points at <owner>/<repo>, so the pull request's code cannot be fetched."; "Git could not fetch pull request #<n> (<git's first line, secrets masked>). Check your git login for this repo."; "Fetching pull request #<n> took longer than <t> seconds." (120 s deadline); "Pull request #<n> has no code to fetch (GitHub did not offer its head)."; "The pull request changed while the run was starting. Run it again."; "This is not a GitHub pull request address."; and a remote whose address carries a login (`https://user:pass@...`) is refused with the address masked. **The run never pushes:** every git call of this piece goes through an allowlist of subcommands (`fetch`, `rev-parse`, `checkout`, `merge-base`, `update-ref`, `worktree`; anything else throws before a process exists), the fetch runs with the person's hooks off, `GIT_TERMINAL_PROMPT=0` (a credential question is a refusal, never a wait) and the remote's push address overridden with a dead word, and a test greps `src/` for any `push`; the worker has no `run`. **Credentials:** the person's own git auth (ssh agent, credential helper) as the process owner sees it; the child env is the process env minus `CLOSE_ENV_DENY` but KEEPING `HOME` and `SSH_AUTH_SOCK`; bareloop stores nothing. **Resume** does not fetch again: the recorded `prHead` must be an ancestor of the worktree's HEAD, else "PATIENT REFUSED"; a Rerun is a fresh engagement and fetches again. **Local trust, not a sandbox:** the job's close runs the person's own tests on code a PR author wrote; the close env strip applies, nothing more. Submodules and LFS objects are not fetched. **Wiring:** `RunCtx.pr` / `Deps.pr` `{url, record, reread?}` is the door (an override seam; no flag sets it); a repo job whose ticket line is a PULLS list supplies it from its own frozen read (see "A pull-request job, end to end" below). Test-proven against a local bare repo; $0-proven on a real same-repo and a real fork PR; the paid PR run is not done.
- **A pull-request job, end to end (MCP + tickets, the PR reader).** The ticket line may be the PULLS page of a repository (`PRs: https://github.com/<owner>/<repo>/pulls`) instead of the issues page: one parser (`parseTicketList`, `src/ticketshape.js`) reads both and says which (`kind: 'issue'|'pull'`); a pull's address is `/pull/<n>`. A pulls line is read with `pull_request_read {method: 'get', owner, repo, pullNumber}`, the only PR tool name bareloop hardcodes (as `issue_read` is for tickets; the limit: it is GitHub's own server's spelling, measured against the real server 2026-11-04, so a server that names it otherwise is not read). The job must have signed `pull_request_read` in `mcp.tools` (`proveInputFiles` refuses a pulls line at $0 otherwise, naming it; an issues line is still proven by `issue_read`). **The person's GitHub MCP server must enable the `pull_requests` toolset** (for the official server, `GITHUB_TOOLSETS=issues,pull_requests`, read-only is enough); a server without it does not offer the tool and the run is refused at $0 with "<server> does not offer pull_request_read (its GitHub server needs the pull_requests toolset enabled)". The reply (a JSON document of the real server's shape: `number, title, body, state, labels, head {sha, ref}, base {sha, ref}, additions, deletions, changed_files, ...`) is MASKED with the one inventory before the sha, like a ticket; a 40-hex commit sha is not a secret shape and survives the mask whole. `title`, `state` and `labels` come from the reply, so the ticket shape and the record are the same as an issue's. **On a REPO job** the frozen PR (to `<worktree>/.bareloop-input/<label>.txt`, as above) also feeds piece 12: `freezeRepoTicket` returns `pr = {url, record, reread}` (`record` = the parsed masked reply, whose `head.sha` and `base {ref, sha}` the checkout reads; `reread` = one fresh `pull_request_read`), and the run-start seam checks the PR's head out into the run's worktree before the seed is read (seed = PR head; `job-start` carries `pr {number, ownerRepo, head, base, mergeBase}`). An explicit `deps.pr` still wins. **On a rubric or plain-folder job** a pulls line freezes the PR TEXT only (the same masked reply as the run's input file); there is no repository, so nothing is fetched or checked out. A pulls list is not an issue-look target: `ticketListsOf` (the `new-ticket` look's `list_issues`) names issues lists only. Test-proven (fake server answering with the real reply's keys, a local bare repo serving `refs/pull/1/head`, the real engine); not yet run live end to end, and the paid PR run is not done. One known gap: when the PR moves between the read and the fetch, the re-read refreshes the head the checkout uses, but the frozen PR TEXT stays the first read.
- **The New job card: Flow type, MCP and a by-hand Ticket (MCP + tickets R4; `src/mcppick.js`, `src/panel/authorsession.js` `resolveFlowCard`/`ticketBoxProblem`, `src/panel/authorroutes.js` `startSession`/`signRun`).** After Inputs the card has `Flow type` (`plain` | `MCP` | `Tickets MCP`) and, for the last two, `MCP` (the usable servers of Settings > MCP: not remote, not shadowed). **Set by code, signed with the job:** `mcpPickFor(server, {home, mcpHome})` returns the tools of the server's newest successful `check tools` (`mcp-checks.jsonl`, matched by path and server), ALL of them, write tools included; it starts no server. `signFlow(spec, flowType, pick)` writes `flowType` and `mcp {server, tools}` AFTER the draft (the agent cannot carry them), and writes nothing for `plain`, so every plain job keeps its hash and `workflowKey`. **Refusals ($0, before any session, plain words):** "press check tools in Settings > MCP first" (never checked, only failed checks, or an empty tool list), "Pick an MCP.", "<server> is not in any MCP config (Settings > MCP lists the ones found)", "<server> is a remote server, not supported yet", an unknown flow type, and for Tickets MCP "Tickets MCP needs the ticket list address (the issues or pulls page of one repository) as an Inputs line.". **A changed Flow type or MCP is a changed job** (`jobBoxesChanged`): Reuse prefills both from the signed spec; unchanged reuses the signed plan verbatim, changed drafts a new workflow under a new name (the origin's own name is refused). A schedule card and a resume lock both boxes. **By-hand Tickets run:** the card's `Ticket` box (shown for Tickets MCP only) takes a ticket NUMBER, read by `ticketNumberOf` (digits, no sign or leading zero, 1 to 9,999,999,999; the same reader as `--ticket`); it is per run, never signed, kept in `card.json`, and `signRun` passes it as `run-u --ticket <n>`. A bad number, or a number on a plain/MCP job, is refused at the start; a BLANK Ticket box is allowed and means the newest ticket this job has not run (R6, see "The ticket look" below). The box's hint reads `leave blank for the newest ticket this job has not run, or type its number, like 7`. **No export for a job that has `mcp`:** `exportRun` and the export list refuse it ("<run> uses an MCP (<server>), and a job that uses an MCP cannot be exported"). **Job tab:** an `MCP` row lists the signed flow type (card words), server, each tool, and a ticket filter / watched fields when present; a plain job shows none. **Planner:** an MCP job's planner prompt also says the server and tool list were set by the program and the plan has no field for them; `ticketFilter` is not offered to it yet. Honest limits: the $0 ticket-line proof reads the person's config from the process home, not from the Settings > MCP list's added paths; the page is checked from the served HTML and screenshots, never at phone width; no live run of a card-made Tickets job yet.
- **A skipped ticket (MCP + tickets R5; `src/ticketlabels.js` is fwd's `decideTicket` as is, `src/ticketfilter.js`, `src/userrun.js`, `src/panel/status.js`).** At run start, right after the ticket is frozen and BEFORE any worker, model call or PR checkout, code decides RUN or SKIP from the ticket's typed `labels` and `state` (no model, no prose reading): a closed ticket always skips; with a signed `ticketFilter`, a priority reads `P0`-`P3` (`Priority: P2` and `priority : P2-High` read as `P2`), a missing priority label or one off the list skips, a label named in `labels` must be on the ticket (case-blind); a label on another scale (`priority/important-soon`), two priorities, or a ticket whose text is not readable as fields is UNSURE and RUNS (never skipped); a ticket with no `labels` key has no labels. A skip appends ONE `settled` event on the run's already-listed `runs.jsonl` row, `{type:'settled', reason:'skipped', words, spentUsd:0, spendComplete:true}` (`words` = the reason only, never the status word again: `priority P3, not P1` | `the ticket is closed` | `no P1 label on the ticket` | `label bug not on the ticket`, from code), so the monthly claim is freed at $0; the run has NO spine, no learnings note, no bridge or credit row; the process exits 0 (a clean end, not a refusal), and the schedule ledger's `ran` row stays (the ticket stays seen). `--anyway` runs the ticket regardless. A skip is never a green: it does not arm a schedule and is not a reusable run. The panel wears it as status `skipped`, sign `[–]` (grey, no blink), terminal, not in Needs you; its plain words are the Ended line. The drafter is told the rule (a job line that names a priority or a label MUST get a `ticketFilter`; the legal example `{"priority": ["P1"], "labels": ["bug"]}` is in the prompt and in every red's detail; never invent a label); the line that names the filter has no check and is listed under `refused` ("Not checked") with the reason that the filter decides before the run starts.
- **The ticket look, the `new-ticket` schedule and the newest-unrun pick (MCP + tickets R6; `src/triggertickets.js`, `src/ticketschedule.js`, `src/ticketnext.js`, `src/panel/scheduler.js`).** **The look** (`lookTickets`) is panel-side CODE at $0, never a model step: it starts the job's signed server with `allow` = `list_issues` alone (the signed `mcp.tools` must contain it) and reads newest first, `perPage` 10, up to 20 pages, stopping at a seen number. A ticket is new only if its number is higher than the highest seen (numeric compare, so #10 follows #9; a closed seen ticket leaves the open-only list without making older open ones new). A number over 9,999,999,999 is ignored and named on a `looked` row. Every failure (token, server error, no list in the answer, an EMPTY first page, a missing tool, a pulls list, more than 20 pages of new tickets) is `{ok:false, error}`; none reads as "0 new". **The trigger** is `{kind:'new-ticket', input:'<Inputs label>'}` and nothing else (a key beyond `kind`/`input` is an `unknown-field` red): the server, list address and watched fields are DERIVED from the signed spec (`ticketLookOf`: `flowType` `tickets`, `mcp.server`, the Inputs line with that label being an ISSUES list, `ticketWatch`), so the trigger holds nothing the spec does not sign; `workflowKey` ignores it. **Signing** is the same two clicks as any trigger and needs a real green first; it is refused in plain words when the job to be signed is not a Tickets MCP job, the label is not one of its Inputs, the line is not an issues list, or `list_issues` is not in its signed tools. The schedule card's When dropdown offers `When a new ticket arrives in <input>` only when the new-ticket choice of `cardFor(job).choices` is there (its `inputs` non-empty), with an input picker and no path box. **The scheduler** looks every 15 minutes (`TICKET_LOOK_MS`, no oftener, looks never overlap, the first tick looks at once; the look is async and `tick` never waits for it, `settled()` does). Rows in the job's one `ledger.jsonl`, all with `sig`, ids unique within a signing, `name:'#<n>'`, `sha:'ticket:<n>'` (a watched change `ticket:<n>:<k>`, id `arrived:ticket:<n>:<k>`), `size:0`: the FIRST look writes a `baseline` row per ticket on the page and nothing runs (the first look is tried again as a first look until one reads, so an unreadable first look leaves no baseline); later looks write one `arrived` row per new ticket, oldest first, and one per watched change with its `reason` (a change on a ticket still queued advances its last-seen value with a `baseline` row and queues nothing); a look that could not read writes ONE `unreadable` row with its cause, never `baseline`/`arrived`; the first look that reads after one writes a `looked` row. The arrival time is the scheduler's own clock. The queue runs like a file's: busy tells each waiting ticket once; free, the head goes through `door.fire` with `{kind:'ticket', number, sha}` and `ran` is written by `beforeSpawn` only after busy, monthly limit and `wouldAccept` said yes; a refused fire consumes nothing and makes no session. A ticket fire leaves the signed spec UNCHANGED (same hash, like a clock fire): the number rides on the session card and argv as `--ticket <n>` (`--anyway` arrives with the anyway route, not here); `trigger.json` records `{kind:'ticket', ticket, sha}`. A paused (gave-up) schedule still looks and queues but starts nothing; cancelling drops every waiting ticket with a `dropped` row and a plain line. A save that fails (the ledger cannot be written) leaves the panel up, the next look is tried, and the failure is told once the ledger takes a row again. **By hand with no number** (`src/ticketnext.js`, called by `run-u`, so the CLI and the panel share one owner): a fresh Tickets run that names no `--ticket` runs the same look over the signed `list_issues` and takes the newest ticket above the highest number this job has already run (a skipped run counts: the run list row now carries `ticket`); a job with no ticket run yet takes the newest open ticket of the first page. Nothing new, an unreadable list, a pulls list or no `list_issues` signed is one plain line (`... Type the ticket number to read instead. The run did not start. Nothing spent.`) and no run; a typed `--ticket` never looks. Older run rows have no `ticket`. **Not built yet in this release line:** the schedule on the New job card, the wait-for-green turn-on, the red "could not read the list" line on the schedule card (`lookProblemOf` exists, nothing shows it), "Run it anyway", and the Result grid.
- **R9 ticket fixes (`src/natural.js`, `src/refusalwords.js` `lookProblemWords`, `src/panel/schedules.js`, `src/panel/server.js` `neverRanPlan`).** (1) `queueOf` breaks same-`at` ties with `compareNatural` on the name, so `#9` queues before `#10`. (2) The schedule door's state carries `lookProblem` (`lookProblemOf` over the signing's seen rows; a `new-ticket` schedule only): `view()` then has `next`/`nextRed` = `The last look could not read the tickets: <cause>. It looks again in 15 minutes.` and `nextWords`/`problem` = `last look <MM/DD HH:MM> · could not read the tickets: ...` red; a later look that reads (its `looked` row) clears it; a schedule still off (`waiting`) keeps its grey line. (3) `run.js` writes `ticketFilter: {unsure: <reason>}` on `job-start` when the filter ran unsure (`runJob` option `ticketUnsure`, set in `userrun.js`); the ticket grid row carries `unsure: true` and `unsureSay` (`FILTER_UNSURE_SAY`), the page draws a grey `unsure` badge and the line when the row is opened. (4) `getStartFrom` returns `neverRan` (`neverRanPlan(events, row)`: NO spine on disk and a leg-1 `settled` event `refused before start` or `skipped` with `spentUsd` exactly 0 and `spendComplete` not false); `start-from` then says `green: true` and `POST /api/author/start` with the job unchanged reuses the signed job (no drafting), so an unchanged Reuse is Sign & run; any red run with a spine, and any changed job, drafts. (5) `draft-log.jsonl` `call` lines carry `raw` (the scrubbed answer, omitted when empty) for the draft, confirm and scout calls. (6) A run refused before its first step (`settleRefused`) removes its empty run folder (`rmdir`, never a folder with anything in it).
- **A red count stage quotes its command's failing-test lines (live run mwsfq0pi).** A declared `count-not-worse` stage that is red appends "failing tests in the output:" and lines of the command's own output to the gap the worker reads: `js` = each TAP `not ok N - title` line with its indented YAML block up to `...` (12 lines a failure at most), `python` = `FAILED ...` and `E   ...` lines, any other language nothing. The table is `failureLinesOf` (`src/authoring.js`), chosen by `closeDecl.lang`; the lines are masked like every gap line and bounded by the gap cap. It is not signed, and the verdict, value and baseline are the same with or without it; the close only quotes, it never names a culprit file itself.
- **A review's report lands at Accept, never after the close (live run mwqnj87c).** One rule: bareloop never writes into the judged tree after the close. A Review-code green with the review door open STAGES its .md report at `<worktree>/output/<job>.md` (`copyOut` with `stage: true`, `src/source.js`) and records `report-staged {path, declared, bytes, sha256}` on the spine; nothing is written at Destination and nothing is committed for it. The Result tab (`deliveredOf`, `src/panel/server.js`) reads and downloads it from the staged copy. An honoured Accept (`run-u --door --decide accept`, after the mechanical re-run passes) lands it with `landStagedReport` (Destination proven again, `name-YYYY-MM-DD.md`, `-2`/`-3` same day, `wx` never over a file), commits it on the work branch and appends `destination-written {…, staged}` (it replaces the staged entry; `destination-written` still means landed at Destination). A refused Accept, a Pause or no Accept leaves Destination untouched. A review with no door open lands at green as before. The Accept refusal words name the real gap (`Accept did not go through: a file changed outside output/: <path>. Nothing was recorded.`, `engineRefusalWords`).
- **R7b: no Ticket box, a Destination that must exist, a visible refused look.** The New job card no longer has a Ticket box (the page never sends `ticket`; the server still reads `card.ticket` from a scheduled fire and "Run it anyway", which become `run-u --ticket N`). A by-hand Tickets run takes the newest unrun ticket, looked up by `execute` (`ctx.pickNewest`) before the run's row is built; a refused look (token, unreadable list, nothing new) lists the run and settles it at $0 as `refused before start` with the words `The newest ticket could not be looked up. The reason: <cause> Fix that, then start the job again. The run did not start. Nothing spent.` A repo job's Destination (`startDestinationProblem`, the one check) must name a folder, file or a glob under a real folder of the repo's committed tree (`destinationMissingInRepo`, `src/source.js`), else `Destination `<piece>` is not a folder or file in this repo. Type the folder that holds the files the job should change, like src/.`
- **R7b: the drafter points at a file outside Destination (`src/destpoint.js`, `runDestPoint`/`decideDestPoint`, wired in `src/panel/authorsession.js` before the composer; `deps.destFn` is the test seam).** A repo job only. The model sees the numbered job lines and the Destination, never the file list; code keeps a point only when the path is written in that line, is in `repoTrackedFiles`, the folder is its parent and `destinationCovers` says the file is outside. One `answer` ask with `source: 'dest-point'`; `yes` sets `writeScope`, `draft.writeScope` and `state.card.destination` (the caller's card object is not mutated), `no` changes nothing. Draft-log rows: `dest-point`, `dest-answer`. A file at the top of the repo (the AI's folder `''`/`.`) outside Destination is a point whose proposed Destination is the file itself. The call also returns `named` (the job lines it named a real file for, `namedLines`). **Destination check after the scout (Change code jobs only, code alone):** `authorCloseForJob` takes an optional `destCheck({facts})` called right after the scout (answers null, `{writeScope}`, `{stop}` or `{abandoned}`); the panel's check runs only when NO job line named a file: if Destination holds none of the scout's `sourcePaths`/`testPaths` that exist in the committed tree (`scoutCodePaths`, which also drops a path another listed folder covers, `destinationHoldsCode`; a typed subfolder that holds some of that code or tests is accepted) it asks one closed `dest-point` question (`closed: true`: a Yes button for the scout folders and a typed box, no No; `destFenceQuestion`); a typed folder is re-checked the same way (a typed `.` is refused: it cannot be signed as a fence); two wrong answers end the draft with stop `destination-stop` in code's words. No scout paths or a failed scout asks nothing. Draft-log row: `dest-fence`.
- **R7b rulings: the Start-time ticket check, the skip, the Job tab.** `startSession` (non-headless, Tickets flow incl. Reuse) calls `newestUnrunTicket` (`opts.newestUnrunTicket` is the test seam) before `createSession`: a failure is a 400 whose `error` is the reader's `say` + ` Nothing spent.`; the reader's nothing-new result is `{ok:false, nothingNew:true, say:'No new ticket since #N. Nothing to run.'}`. In `run-u` the same result at run start settles the listed row as `reason:'skipped'` (`words` = say + ` Nothing spent.`, exit 0); any other look failure stays `reason:'refused before start'`. `getRunJob` reads `resolved-spec.json` from the session folder the row's spine path names even when the spine file does not exist.
- **One check block per rubric job (`src/checkblock.js`, `CheckBlock`; made by `authorCloseForJob` and driven by `authorClose({block, editGenerate})`; it replaced the Phase A/B list's own readers).** Pure (no I/O, no clock, no model): ONE store, `rows`, of three kinds: `~` (the person's rule, `by: you`), `!` (the agent's: a look fact, or an AI edit, `by: agent`) and `$` (code's defaults: the cited rule on a text line of a one-input job, the numbers tie after a fact line, the mechanical floor which never counts; `by: default`). Code matches every row against the saved page and builds every check through the bareguard shapes; a row it cannot build keeps its place with a plain reason. Every row ends `built`, `not-checked` (with a reason), `suggested` or `dropped`. The AI's whole part is a list of row EDITS (`add`, `reading`, `pick`, `not-checkable`; `src/rowedit.js`, tool `submit_edits`; a repo job's pointing call adds one more op, `fence`, see the repo bullet below), each judged alone by code (a refused edit costs the rest nothing; at most `MAX_BANG` = 3 adds per reply); `editGenerate` is its model boundary and `ledgerGenerate` the `ledger-suggest` call that seeds the `!` rows (absent = the block is built from the look and the defaults). A `~` wins over a `!`; a check needing exact words that hold a version or a date is refused as week-only unless a place rule fits it (below); a `~` rule that carries a negation (`NEGATING_RE`) builds no phrase check. With `split` (the product path) code splits the `!` rows: words found in the job line or its `~` rules = JOB-DERIVED (built, the person may Drop it); anything else is SUGGESTED (held out of the close, offered only when code has proved it builds, switched on by Add). A rubric job's confirm turn plans the goal only (`confirmSystemFor`, `RUBRIC_CONFIRM_NOTE`; `accepted.goalOnly` is `true`). Progress: `onPhase('draft-ledger-try', {label, kept, refused})` per try, `onPhase('ledger-built', {rows})` once when the block is made and `onPhase('draft-ledger', {rows})` / `onPhase('draft-retention', {lines})` at the end; the panel writes `draft-log.jsonl` lines `kind: 'ledger'` (per row, `phase: 'built'` or `'final'`, with `key`, `line`, `rowKind`, `from`, `by`, `words`, `state`, `reason`), `kind: 'ledger-try'`, `kind: 'draft-notbuilt'` (suggested checks code could not build, one plain sentence each) and `kind: 'row-edit'`; the CLI emits the same phases to the author spine as `author-phase`. `authorClose` returns the signed form of the final rows as `ledger` (`signedRows`) and `authorCloseForJob` returns the unbuilt suggestions as `notBuilt` and carries the rows as `closeDecl.list` (fields `SIGNED_ROW_FIELDS`: line, key, from, by, kind, state, rule, part `{line, part}`, reason, facts, fence; never words), admitted by `CLOSE_DECL_FIELDS` and shape-checked by `validateCloseDecl`. Readers: `refusedOf`/`ruleNotChecked` (Not checked), `retentionOfList`, `listMatchesClose` (called by the panel's `signRun`), `cardOfClose` (the card after drafting, from the close alone). The confirm card's Drop / Add are `POST /api/author/<session>/row-edit` `{op: 'drop'|'add', key}`: $0, instant, no model call, answered 400 `bad-row` / `bad-choice` / `no-plan` in plain words. While a question is open, `POST /api/author/<session>/send` with no typed `choice` is refused 400 `bad-choice` (an out-of-date page): nothing is logged and the question stays open. The Audit's `Checks` fold lists the card's sections (Checks, Not checked, Always checked) with each row's recorded result. ONE block serves every job (hamr 2026-11-15, "same flow as rubric, no exceptions"): a repo job builds it with the `repo` option and only the TYPE of its checks varies (the next two bullets).
- **The one list in full (Addendum 2026-11-14 (c); `src/checkblock.js`, `src/rubricstep.js`, `src/rowresults.js`).** Every check a rubric job shows is a row of `closeDecl.list`, tagged `~ [you]`, `! [agent]` or `$ [default]`, and a view (plan card, Job tab, Result tab, Audit, the CLI print) shows nothing that is not a row. The `$` rows: the per-line `floor` (the line's file must exist, be complete JSON, and carry text only when the close has a text check on it: `floorText`), the per-line cited/numbers/note defaults, the per-line `prose` row of a text line (Not checked, "what the text says — you judge it at Accept", never a check), the job-level write fence row (`kind: 'fence'`, line 0, key `J.$fence`, once; the plan card and Job tab draw them under "other checks"; the Audit groups these job-level `$` rows (`plan.loose`: the write fence and the guards) under its "Always checked" section without an "other · " prefix, each keeping its own result, and the Result tab keeps the "other · " words), and the job-level `guard` rows (`kind: 'guard'`, line 0, key `J.$guard.<name>`, once for the whole job; the block's `setGuards`, signed by `signedRows()`, checked by `listMatchesClose` against the guard stage of that name). "Always checked" keeps only the write fence for a job whose list carries its guard rows. `checksOfClose` gives every item the key of its built row. Each row also has its OWN result: the close (`runDeclaredStages`, given `list`) records `rows: [{key, result: 'passed'|'failed'|'unread', why?}]` and `unclaimed: [words]` on each stage entry of its records (`outer-close`, `close-verdict`); `rowResultsOf` maps bareguard's gaps to the one row that owns the check, never spreading a gap over several (a gap no row owns is `unclaimed`; a line whose file could not be read marks its other rows `unread`). The Audit and the Result tab read those rows (`rowResultsFromRecords`); a close recorded before rows existed keeps the stage verdict. A facts line's cited default ("this line finds facts, so it has no text to quote") is in the list but is not drawn as Not checked. Row labels read `~ [you]`, `! [agent]`, `$ [default]` everywhere. An older close (no list, or a list with no guard row) is drawn as it always was.
- **Repo jobs on the SAME check block (Addendum 2026-11-15 (d), (e), (f); `src/checkblock.js` with the `repo` option, `src/fencepointcall.js`; `src/repolist.js` is deleted).** A repo job signs `closeDecl.list` too, built by the one `CheckBlock` (`new CheckBlock({repo: {files, writeScope}})`): `~ [you]` one row per rule (key `L<line>.~<rule>`, kind `rule`), `! [agent]` one row per AI work stage (key `S.<stage name>`, kind `stage`, on the stage's first `fromLine`; no stage-to-rule tie exists, ever), `$ [default]` the guard rows and the fence row once. A `~` rule is kept by the write fence in ONE case, in the rubric's order (point, code proves, then the draft): ONE small call before the asks (`runFencePoint`, `src/fencepointcall.js`, tool `submit_edits`, the drafter's thinking setting, label `fence-point`; the draft log carries `kind: 'fence-point'` with the reply and each edit's accept or refusal reason) shows the AI each `~` rule's own words and the repo paths (and folders, written `folder/`) outside the write scope, and it answers row edits `{op: 'fence', line, rule, path}`. Each goes through `applyDelta` like every row edit and code proves it (`provesFence`): `path` is on the listing, the rule's OWN words name it as a whole token, and neither it nor any other path those words name holds a place the run may change. The row is then built with `fence: <path>` (signed row field `fence`) and reads kept by the write fence, its result the gate's record. The proof checks that the path is named and outside the fence, never what the rule SAYS about it. A failed call never stops the draft. Every other `~` rule is Not checked at once with `REASON.noRule` ("no check code can prove keeps this rule — you judge it at Accept"; a repo rule is never asked). The seed listing hides bareloop's own stores (`.bareloop/`, `.smoke/`, `.litectx/`). The drafter writes no rule-level `refused` and no `fenceKept`: `closeDecl.refused` is built from the rows in code. `closeDecl.fenceKept` is only still READ (shape-checked in `CLOSE_DECL_FIELDS`) so an old signed repo spec loads, displays and Reuses; a new draft never writes it, and `guardLines` is no longer offered to new drafts (the validator still reads it). A line refused with no rule is a `!` Not checked row. The repo confirm turn is goal-only (`REPO_CONFIRM_NOTE`; `accepted.goalOnly`); the confirm card draws the `$` guard and fence rows, the signed card, Job tab, Audit, success line and `planMatchesClose(shown, closeDecl, jobLines)` read the rows. `listMatchesClose` checks an `!` row names a stage the close runs. On the final (signed-ready) card a `! [agent]` stage row can be Dropped (`POST /api/author/<session>/row-edit` `{op:'drop', key}` in phase `prepared` runs `session.dropStage`: the stage and its row leave a COPY of the spec, the $0 signing gates run again and the hash is recomputed; a refusing gate or the last check on a line refuses in plain words and changes nothing), and the Drop is kept by a Revise. An old signed repo spec (no list) is drawn as it always was.
- **The draft readout (hamr 2026-11-15, from fwdloop v0.34.0; `buildReadout`, `READOUT_HEADS`, `READOUT_HEADER_PREFIX`, `readoutHeadIndexes` in `src/authorreadout.js`).** Plain text of the draft the person is about to sign: header (name, drafting model, rounds, cost with `at least` when a call was unpriced, the signed caps, an absent time cap reads "no time cap set"), INPUTS, STEPS (each line, its step file, then the signed check-list look: `CHECKED · n`, `NOT CHECKED · n · you judge these at Accept`, `SUGGESTED · add if you want it`, rows `[tag] kind words` read from the card's own plan; a many-line job tells its line-less rows in a trailing `EVERY LINE` block), JOB LINES, the plan hash and YOUR ANSWERS (what was decided: `decidedWords` in `src/draftspend.js`, "agreed — …", "you wrote — …", "dropped — Not checked", never the question that quotes a replaced rule's old words; a log row with no `choice` keeps `question — answer`). DISPLAY ONLY: pure, built from the signed resolved spec through the card's own reader (`planFromSpec` in `src/panel/jobplan.js`), never signed, stored or part of the hash; the whole text passes `redactSecrets`. The panel Chat draws it above the signed-ready card (`message.readout = {text, heads}`; the server names the heading lines and the page draws them bold, redrawn once on a Drop); the CLI prints it under `SIGNING PREPARED` (test-proven by reading the source, never seen live). The Audit's drafting rows read the same `decidedWords`.
- **Place rules (`src/placerule.js`; hamr go 2026-11-11).** A phrase fact whose words hold a version or a date is true only while the input stays as it is. At drafting, CODE fits a place rule (`{kind: 'headingBetween'|'headingDateAfter', prefix, end, shape, skip}`; `fitPlacePhrase`) to the input's own newest release heading and the signed fact carries it as `fact.place`; the value itself is never signed. At run start, before any provider call, code re-reads the run's own frozen copy of the input with each rule (`readPlaceRules`): the values found are bound as those facts' phrases on the run's in-memory copy AFTER the approval check and the `job-start` record (`bindPlaceValues`, so the signed spec and its hash never change), and the run records one `place-rules` spine event (rows `{key, kind, found, value, was, reason}`) right after `job-start`. A rule that finds no value stops the run at $0 with every rule listed in plain words (`stopWords`). A resume or a door Accept/Rerun rebinds the values from that run's own `place-rules` record (`placeValuesOfEvents`), and a door with no record refuses (`NO_PLACE_RECORD_WORDS`); `runJob` takes them as `opts.placeValues` / `opts.placeRead`.

## Public API` → "THE REVIEW DOOR" below. `green` and
  `soft-green` are the only classes on offer for new jobs.
- **Worker surface — how the agent runs:** `provider: 'anthropic-api'` (the default, the
  only one with an operational guarantee, F48) drives `bare-agent`'s `Loop` and takes the
  shell-owned `provider` binding. `provider: 'clipipe-subscription'` (`src/job.js:135`)
  drives the worker natively over the Claude CLI's own tool channel and requires
  `opts.nativeProvider` in `runJob`/`runPlan` — its `costUsd` axis is notional, never pools
  with `anthropic-api` on cost, and budgets don't transfer between them.
  `job.provider === 'clipipe-subscription'` with no `nativeProvider` supplied is
  `interpreter-red`, never a silent fall-back to the metered API (`src/planrun.js:1073`).
  `provider` names an API SHAPE — a wire protocol, never a vendor: `anthropic-api`, `openai-api` (an OpenAI-compatible endpoint, with an optional job-level
  `baseUrl`: https, or http on loopback only; credentials in the URL are a red) or `gemini-api`. Nothing about a vendor, a model id, an address, a price or a
  key name is built in (P8): a job's WORKER runs on a **Settings line** — a key row (its API shape, Base URL and "old max_tokens" tick) with a model line the
  person ticked and priced (see "Settings > Providers" below). The provider table lives in `src/providers.js` (`resolveProvider`/`makeProvider`/
  `buildRunnerProviders`) and holds only the bare-agent client class and endpoint option name per shape; an unknown provider name THROWS there, it never falls
  back to a default. The request-key spelling is the ROW's tick, never a model-id table: a server that ignores `max_completion_tokens` (F149) does not bind
  the output cap until the "old max_tokens" box is ticked, and an output cap that does not bind is a money hazard, so tick it on that row before a paid run
  (`makeProvider(shape, { legacyMaxTokens })`, forwarded for `openai-api` only). The WORKER's per-call mode is decided in code from the phase and attempt (see "Thinking on" below). A plan step's
  `model: "sonnet"` is a documented schema token meaning "this job's worker model" (`STEP_MODELS`), not a model id. `gemini-api` (PRD item 31.3) is
  **ADMITTED-PENDING-PROBE**: it has ZERO runs, and the probe rule is not waived for it —
  `PROBE_STATUS` (`src/providers.js`) is the machine-readable form of that debt, and
  `probeWarningLines(provider)` renders the loud launch-time marker `src/userrun.js`
  prints (also called from `src/interviewrun.js` at interview time — PANEL-BUILD.md P0
  lifted both call sites out of the `scripts/run-u.mjs`/`scripts/run-interview.mjs` scripts
  that used to hold them). That table is read to WARN, never to REFUSE. Each entry also declares its own
  `endpointKey` — the CONSTRUCTOR option name it reads an endpoint from — because
  bare-agent's providers do not agree on one spelling (`baseUrl` for anthropic/openai/
  gemini, `url` for Ollama) and none of them validate unknown option names, so a
  mis-spelled endpoint is silently DROPPED rather than rejected. Your job spec keeps one
  field name, `baseUrl`; the translation happens once, inside `makeProvider`. Ollama is
  deliberately NOT admitted: it takes no key and bills nothing, so every round would price
  at $0 through machinery that treats $0 as a real price. A job's `judge` identity
  (PRD item 32) is resolved by `resolveJudge` (exported): the spec's signed
  `judge: {provider, model}` if it names one, else **this job's own worker provider and
  model**; there is no library fall-back. Nothing calls a judge model any more (the old judge is gone), so this identity
  only feeds the spec stamp and the workflow key. The bundle runner
  (`bareloop run`) is a door to this same engine (`src/bundlerun.js` → `src/userrun.js`), so it
  reads whatever key the bundle's provider names (keys file or env) and refuses a missing one
  at $0, exit 2, naming it.
- **Reuse — where a workflow comes from:** a plain `runJob` always drafts cold. Passing
  `bridge` starts from one standalone bridge file (`src/reuse.js`'s envelope, `## The reuse
  ENVELOPE and runReuse` below). The CLI's `--registry <dir>` / library-level `registryDir`
  (`src/reuse.js`, `src/userrun.js` — lifted out of `scripts/run-u.mjs` by PANEL-BUILD.md P0)
  instead reads/writes dated rows in an
  operator-supplied directory of plain JSON files — no database, no default location; a
  named-but-missing registry is a red, never conjured (`## The reuse registry (Layer 3)`
  below).
- **Read shim:** `readShim` defaults to `false` on both `runJob` (`src/run.js:205`) and
  `runPlan` (`src/planrun.js:808`) — the OFF arm wraps nothing at all. Opt in with `true`,
  `'cap'`, or `'diff'` (`src/readshim.js`) only once the read-hygiene tradeoff is wanted.

## Minimal usage

```js
import { runJob, jobSpecHash, makeSpine } from 'bareloop';
import { AnthropicProvider } from 'bare-agent/providers';

const spec = {
  schema: 'job-v1', job: 'my-maintainer',
  description: 'fix src until the suite greens, then PR',
  provider: 'anthropic-api',
  cadence: { unit: 'day', every: 1 }, budgetUsd: 1.5,
  writeScope: ['src/**'],
  // the human signs the DESTINATION; the agent authors the road
  goal: 'Fix any failure in src/ so the suite passes.',
  verdictType: 'green',
  // the close is an ORDERED LIST of named stages (PRD v1.28) — the check menu
  // DERIVES from it; there is no separate `checks[]` field to author
  close: [{ name: 'suite-green', cmd: 'npm test', expect: 0 }],
  tools: ['read', 'grep', 'write', 'edit'],
  escalation: { mode: 'decision-ready' },
};

// human-signs-always: the approval record lives OUTSIDE the spec (a file the
// human writes); an edited spec is unapproved by construction
const approvals = [{ specHash: jobSpecHash(spec), signer: 'you', ts: new Date().toISOString() }];

const outcome = await runJob(spec, {
  approvals, workdir: '/path/to/checkout',
  provider: new AnthropicProvider({ model: 'claude-sonnet-5' }), // key from env
  emit: makeSpine('/path/to/checkout/run.jsonl'),
});
// 'green' means the operator's close passed. Anything else is a named,
// decision-ready stop on the spine — never a silent partial success.
```

## All options

Two documents, two validators — the SIGNED job spec (`validateJob`) and the AGENT-authored
plan (`validatePlan`). The schema is the option surface; every red lands before tokens
burn. The arbiter split is guarded by INEXPRESSIBILITY in both directions: the plan cannot
say `close`/`provider`/`budget`, and the job spec cannot say `hooks`/`loop`/`memory`, any
minting claim, or the shell-owned retry cap — all unknown-field reds.

**Job spec (`schema: "job-v1"`, operator-owned — the arbiter's rulebook):**

| field | shape | notes |
|---|---|---|
| `job` | kebab-case slug | |
| `description` | non-empty string | |
| `provider` | `anthropic-api` \| `openai-api` \| `gemini-api` \| `clipipe-subscription` | menu (`PROVIDERS`): an API SHAPE (a wire protocol), part of the lineage key by definition. Only `anthropic-api` is guaranteed (F48); the shapes go through the provider factory (`src/providers.js`) — see "Worker surface" above for the `baseUrl` field and the row's old-max_tokens tick; `gemini-api` (PRD item 31.3) is ADMITTED-PENDING-PROBE — zero runs, and every launch says so (`PROBE_STATUS`/`probeWarningLines`); `clipipe-subscription` drives the worker natively and needs `opts.nativeProvider` |
| `conditions` | `{ providerPath?, closeVerbosity?, taskFraming?, scaffold? }` | declared keys only, string values — the environment label (consumed by the N3 lineage key; recorded on spines from run one) |
| `cadence` | `{ unit: hour\|day\|week, every: 1..30 }` | still validated if present but IGNORED: it starts nothing (an old signed spec keeps it, never rewritten). Scheduling is the `trigger` field, panel-only (see "Triggers" below) |
| `budgetUsd` | finite `0 < n <= shell cap` | ceiling chain: workflow ≤ job ≤ shell — each layer may tighten, never exceed |
| `maxWallMs` | optional integer ms `>= MIN_WALL_MS` (one close timeout) | the run's wall clock. **NO DEFAULT, by ruling** — absent means time-unbounded *by explicit operator choice*, never by fallback (F45: a defaulted cap is a silent second ceiling). Enforcement is a BETWEEN-ROUND deadline, so the honest worst case is `maxWallMs + closeStages × closeTimeoutMs` — every stage of a staged close gets the FULL timeout — and all three numbers are reported (`loop.stop()` cannot cut an in-flight call — F61 measured 500ms→4,018ms). The `MIN_WALL_MS` floor is a ONE-stage, un-autoset-default number, so a spec with many stages OR a raised/autoset `closeTimeoutMs` can validate while its overshoot dwarfs its cap: `runPlan` adds a RUN-START check (PRD item 27/M3) that refuses `wall-under-close-timeout` at $0 once the EFFECTIVE per-stage ceiling is known (autoset or signed), rather than a silent clamp. Operator-only, tighten-only; adding or changing it changes the spec hash |
| `closeTimeoutMs` | optional integer ms `>= CLOSE_TIMEOUT_FLOOR_MS` (120,000 — hamr's arbiter floor, 2026-09-07) | PRD item 27/M3's SIGNED override for the close's own per-stage wall-clock cap. Absent (the normal case): the run autosets it from a $0 seed timing pass — `max(FLOOR, K × slowest measured stage)`, `K = 5` (hamr, 2026-09-07: "2 and 5 are fine"). Present: the operator's own number wins outright and may legally sit ABOVE *or below* the autoset estimate (the rates-passthrough shape, F113 — never tighten-only). Arbiter territory exactly like `budgetUsd`/`maxWallMs`/`close[].sha256`: the authoring pipeline's `assembleSpec` refuses a draft carrying it |
| `model` | optional non-empty string, the exact model id of a line ticked in Settings > Providers | the WORKER's model. A job carries its own model (P8: bareloop has no default); a spec signed before that (no `model`, perhaps no `baseUrl`) runs on the line `--model <id>` names (plus `--provider <KEY>` when two keys tick it) — the signed hash is untouched. Present, it wins over a `--model` flag outright, and a flag naming a different id is refused (`resolveWorkerModel`, `src/job.js`) rather than silently overridden. Part of the signed hash like every other field. Worker only — the JUDGE's model comes from the `judge` row below, which DEFAULTS to this same worker model |
| `thinking` | optional boolean | the job's "Thinking on" tick (P8): absent = off, and an old spec keeps the hash it always had; present it is signed like `model`. Covers DRAFTING and the rubric JUDGE, and makes every WORKER call think (see "Thinking on" below) |
| `handoffNote` | optional boolean | LEGACY and IGNORED (the handoff note was folded into the carry memo, which is always on): either value has no effect. Still accepted and signed so an old spec keeps its hash; new drafts never write it. Not shown in the panel. See "Carry note" below |
| `seedNote` | optional boolean | Default ON (part of the carry-over memory): absent = on, only `false` turns it off; on, it hands the planner's first draft (its own block) and, through the carry memo's "Earlier failures (folded):" section labelled `at start`, every step/fix worker what the job's own `count-not-worse` check said on the untouched tree (see "Seed note" below). An old spec keeps the hash it always had; a present value is signed (the switch enters `jobSpecHash` and `workflowKey`; the text never does). Not shown in the panel |
| `mcp` | optional `{server, tools}`; `server` and each tool a plain name (`[A-Za-z0-9][A-Za-z0-9_-]*`), `tools` a non-empty list without duplicates, no other key | the MCP source (MCP + tickets, R2a): `server` is a name in the person's own MCP config (`~/.mcp.json`, bare-agent's other three places, or a path added in `config.json` `mcpPaths`; first name wins; a repo's own `.mcp.json` is never read) and `tools` the list the person signed. A ticket address in Inputs is read through it at run start (see "Tickets"). Set by CODE from the person's card pick and signed by the person; `assembleSpec` refuses a draft that carries it (the agent never widens its own tool menu). Absent keeps every old spec's hash; present it enters `jobSpecHash` AND `workflowKey` (a changed MCP is a changed workflow). No export for a job that has it |
| `flowType` | optional `'plain'` \| `'mcp'` \| `'tickets'` | the job's flow type, set by code from the job card. `plain` takes no `mcp`; `mcp` and `tickets` need one; an `mcp` block with no `flowType` reads as `tickets`. `ticketFilter` and `ticketWatch` belong to `tickets` only. Refused in a draft (`assembleSpec`) like `mcp`; same hash rule |
| `ticketFilter` | optional `{priority?: ['P0'..'P3'], labels?: [name]}`, at least one key, lists non-empty and without duplicates (labels compared case-blind, 1-100 characters) | which tickets run: pure matching on labels and state, no model per ticket. The drafter of a Tickets job may PROPOSE it (the authoring declaration offers an optional top-level `ticketFilter`, kept beside the close, never in it); the person signs it; a draft cannot carry it into a spec (`assembleSpec` refuses it). Needs `mcp`. Decided by code at run start (see "A skipped ticket" in Tickets); a signed filter is part of the hash and the workflow key |
| `ticketWatch` | optional non-empty list of `'state'` \| `'labels'`, no duplicates | the ticket fields a schedule may watch for a change (typed values only). Needs `mcp`. Validated and signed in this build; the scheduler that reads it arrives with the schedule rung |
| `readMap` | optional boolean | EXPERIMENTAL, default OFF: absent = off, `true` makes the FIRST `shell_read` of a file of 200+ lines (not a test file) in an ask return a map of the file's named parts instead of its bytes; the second read of that path in the ask is today's read (see "First-read map" below). Only `true`/`false` are legal (anything else is an `invalid-value` red). An old spec keeps the hash it always had; a present value is signed. Not shown in the panel |
| `judge` | optional `{provider, model}`, both non-empty; `provider` from the `PROVIDERS` menu | the signed JUDGE identity (PRD item 32). Absent, it resolves to this job's own `provider`/`model` (`resolveJudge`). No model call reads it now (the old judge is gone, 2026-11-14); it stays because the spec stamp and the workflow key resolve through it. Both halves are required together: a judge with a provider and no model is an identity nobody signed. Part of the signed hash, so changing it kills the signature. Unknown nested keys red — no smuggling level exists in a signed spec. The drafting agent cannot express it: naming your own examiner is arbiter territory |
| `writeScope` | array of contained globs | the operator's outer fence; the plan's own scopes must fit inside it, same containment code |
| `steps` | RETIRED | operator-authored `steps[]` was deleted (PRD v1.32); a spec carrying it reds `shape-retired:steps` by name rather than half-running |
| `escalation` | `{ mode: "decision-ready" }` | the pain channel is not optional |

`resolveWorkerModel` (`src/job.js`, referenced above) is exported (item 34 L20):

```js
import { resolveWorkerModel } from 'bareloop';
```

**The plan shape — the only shape** (Layer 2, design record 2026-07-21). The AGENT authors
the step plan at run time (gated by `validatePlan`); the human signs only:

| field | shape | notes |
|---|---|---|
| `goal` | non-empty text | what the agent plans against |
| `jobLines`, `inputs` | optional (P7). `jobLines: [{ n, text, rule, rules? }]` — the person's own numbered job lines, `rule` = their `~` lines joined with `'; '` (`''` when none), `rules` = the same `~` lines as an array BESIDE `rule` (present only when the line has any; must join back to `rule` exactly; the Reuse card prefers it so an example's own `; ` is not cut; an older spec lacking it renders by splitting `rule`); `inputs: [{ n, label, value }]` — line 1 the repo (absolute path), lines 2+ tracked files inside it. Exact fields, numbered 1..n in order | what the Job tab and Reuse show back exactly as typed (the signed `goal` stays the model's confirm sentence, which the worker reads). **A spec without them keeps its `jobSpecHash`** (never rewritten); only NEW jobs carry them, so a new job's `workflowKey` differs from an old one's. `inputs` is OPEN on a reuse (`REUSE_OPEN_SPEC_FIELDS`), so `workflowKey` ignores it; `jobSpecHash` covers it. Parsed by `parseJobBlock` / `parseInputs` (`src/jobblock.js`, one owner for the panel and the CLI) |
| `verdictType` | `green` \| `soft-green` | declared radio, never inferred (`VERDICT_TYPES`, frozen). **AUTHORING offers both (`MENU_CLASSES`).** `soft-green` is read-and-act work on the check list (the old judged floor, its rubric card and calibration gate are gone, 2026-11-14), paired with the end-of-run review door. Every `request-red` (e.g. for a locked TOOL verb, not a verdict class) also carries `lib` — the territory the demand lands against, stamped at the emit site (`verdictType` → `bareloop`, a locked tool verb → `bare-agent`): the ledger keys and its `suggestedAsk` seed on it, so a bareloop-catalogue refusal never files as an upstream ask |
| `close` | **an ORDERED LIST of named stages** `[{ name, cmd, expect, judged?, gapKeep?, offer?, needs?, direction? }, ...]` (PRD v1.28), or a close object (table below) | the destination, the only thing hand-authored; the check menu DERIVES from it (below). The plan flow executes a staged close directly and adapts a bare `predicate` object into a one-stage list; an object close names no command to run, so the plan flow refuses one at runtime as `close-unsupported`. The modern route to a human-decided close is a staged `closeDecl` (the `human-confirms` stage kind, or `rubric-step` on the check list), not this object form |
| `closeDecl` | **the AUTHORED close** `{ genre: "TYPES", lang: "js"\|"python", stages: [{ name, kind, params, fromLine? }], notes?, refused?, guardLines? }` | the ALTERNATIVE to `close`, and the point of the close-authoring rung: the user answers an interview and an LLM composes a DECLARATION over kinds whose implementations we own — never a script, never a shell fragment, never a new kind. **`close` and `closeDecl` are alternatives**: declaring both reds `close-duplicated` (two closes are two arbiters). It is HARD-class by construction (`CLASS_BY_CLOSE.declared`), so a locked verdict on one reds `close-hierarchy` as well as `request-red`. The declaration is validated by `validateCloseDecl`; the TREE-GROUNDED half of that gate (the path rule, and the scoped-job derivation that arms the F84 one-population law) is DEFERRED at spec-validation time — a job spec is validated with no repository in hand — and the runner re-runs it GROUNDED against the real seed before any stage and before any token. **Job-line coverage (P7, `checkJobLines` in `validateDeclaration`, $0, fed back through the revise loop):** with `jobLines` handed in, every stage the drafter writes carries `fromLine: [N, ...]` — a non-empty, duplicate-free ARRAY of real job lines, so one check (e.g. the one judged stage) may serve several lines, the mandatory guards carry none, and every numbered line has at least one stage OR a `{line, reason}` in `closeDecl.refused` — a note in `notes` does NOT cover a line (`job-line-uncovered`). `validateCloseDecl`/`validateJob` run it when the spec carries `jobLines`. **`guardLines` (F281):** an optional `[{guard, lines: [N, ...]}]` beside `stages` names the job lines a MANDATORY guard already does (a line fully covered by the always-on checks, e.g. "fix the cause in src/" with "no suppression comments"); the guard stage itself stays the genre's own object and still carries no `fromLine`. A listed line counts as covered (no stage, no `refused` entry needed); `guard` must name a mandatory guard of this close, `lines` must be real job lines, a guard is listed once with a duplicate-free non-empty `lines`, else a `$0` `invalid-value` red fed back through the revise loop. It is kept in the signed `closeDecl` (names and numbers only), and the plan card shows `check - always-on: <guard>` under a covered line. Old specs without it behave as before. It stores the counting RULE and never a number (D12): there is no seed field, and `baseline: "seed"` is measured at each run's own HEAD |
| `checks` | **RETIRED** (PRD v1.28/v1.32) | hand-authored checks are gone, not merely discouraged: declaring `checks` reds `checks-derived` by name. The check menu is DERIVED from the close's own stages instead — see **Staged close** below. The hazard this removes is measured, not theoretical: job #5's three hand-written checks were re-implementations of three stages the close already ran, and a hand-carved copy can drift LENIENT (the worker passes the operator's ruler and fails the real inspection) |
| `tools` | optional unique subset of `TOOL_MENU` (14 verbs, below) | the CEILING every plan step's grant must fit inside (omitting it means the full menu — and the hash is taken over that RESOLVED form, so a `TOOL_MENU` widening flips an omitted-`tools` spec's hash and forces a re-sign; see `jobSpecHash`, MED-1); `run` is `LOCKED_TOOLS` and reds `request-red` — locked-but-listed, and the red IS the admission evidence the ledger tallies (a typo stays `invalid-value`). A ceiling of write-class and store-class verbs ONLY reds `invalid-value`: the scout surveys read-only, so it would be handed an empty menu and survey blind |

**`TOOL_MENU` — the worker's 14 verbs, in four components** (`src/job.js`; the verb→tool map
is `TOOL_BY_VERB` in `src/tools.js`). The menu is an INVENTORY: every verb is an existing
bare-agent or litectx primitive, none was built for it. A granted component's strategy line
ships with the grant (`COMPONENT_STRATEGIES` — capability without strategy is inert, F19).

| component | verbs | class |
|---|---|---|
| write | `write` · `edit` | tree writes, judged by the signed `writeScope` fence — `edit` (BA-13) is the anchored exact-once replace and goes through that SAME fence, not a weaker one **A plan step that grants `write` without `edit` is paired with `edit` by code (F271, `pairEditGrant`, `src/plan.js`):** applied to the validated plan at the draft, replan and resume sites, only when the signed ceiling (`tools`; absent = the full menu) offers `edit`, and never to a rubric step-file step (every declared path under `output/steps/`). The agent never asks for it and the ceiling is never passed, so it cannot widen its own menu; `edit` is judged by the same `writeScope` fence as `write`. `plan-accepted` and `step-start` record the paired grant. `pairEditGrant` is internal (not exported from `src/index.js`); `validatePlan` is unchanged. Test-proven; not yet seen live. **A whole-file `write` that would cut a file tracked at the seed to under half its size (2 KB or more) is refused, file unchanged (BA-30 `shrinkGuard`, F272):** "tracked at seed" is HEAD at the start of the leg (a resumed leg counts what earlier legs committed), compared in real-path form; files the worker creates later, `append:true` and `content:''` are not guarded. Test-proven; not yet seen live. |
| select | `read` · `grep` · `recall` · `get` · `impact` · `related` · `recent` | read-only; every one is judged as a `read` action by that same fence, so the deny list applies through every door. A walking `grep` is judged per path too (F259): the worker's and the authoring scout's shell tools are built with `gatedShellOptions` (`src/tools.js`: bare-agent `canRead` = the gate's own `allows()`, plus `noFollowSymlinks`), so a root grep skips the arbiter's books instead of reading them |
| compress | `compress` · `peek` | read-only (a signature tier; a stash's head/tail) |
| isolate | `stash` · `remember` · `forget` | STORE writes (the `.litectx` store, never the tree) — their own gate action types, so a store park can never be counted as a tree write by the F32 `workerWrites` instrument. **Not read-capable** |

`run` is locked at every layer and always will be: a worker that can run commands can run
its own close. `ctx_recall` serves BOTH axes — code pointers, plus any note written with
`ctx_remember`, returned on a line labeled `memory` with the note's BODY inline (capped at
400 chars). A note is a conclusion, not a pointer: there is no worker verb that dereferences
a memory id, so a pointer-only reply would be inert. **`recall`, `get` and `impact` share ONE
0-based line space** — the index's own index positions, one lower than the line an editor
shows — and every one of the three says so in its own tool contract. The numbers are
interchangeable handles: `impact`'s def range dereferences through `get` verbatim, and
`recall` prints the same number for the same chunk. Rendering any one of them 1-based was
tested and REFUTED: it would print two numbers for one chunk and turn `get`'s clean
chunk-boundary refusal into a guessing game.

**`impact` requires `ripgrep` (`rg`) on `PATH`.** litectx's caller scan shells out to `rg` and
catches a missing binary exactly as it catches "no matches", so without it the verb reports
`0 callers, risk low` — silently, in the false-isolation direction (LC-5, open upstream).
Install `rg` wherever the worker runs, or leave `impact` off the spec's `tools` ceiling.

**The store is caller-owned, and it is a LIVE cross-run channel.** `runJob`/`runPlan` root ONE
litectx store at `<workdir>/.litectx` (`new LiteCtx({ root: workdir })`, `src/planrun.js`) — an
on-disk SQLite index that OUTLIVES the run. A note written with `remember` lands there as a
durable `fact`, and `ctx_recall` reads that tier back on any later run against the same
workdir: agent notes persist across runs by default. The library ships NO reset — it never
deletes the store, because what a run inherits is the caller's decision, not the runner's. A
caller who wants a COLD baseline (an inheritance-OFF control arm, a reproducible re-run, any
contrast between two runs) must remove `<workdir>/.litectx` itself between them; the in-repo U
runner does exactly that with a one-line `rmSync`. The store is a derived, self-healing cache
by litectx's own contract, so the only cost of deleting it is the re-index. Store writes are
bounded: `stash`/`remember` payloads over **64KB** (`ISOLATE_MAX_BYTES`) come back as a
refusal RESULT naming the actual size and the limit — worker feedback, never a throw, and
nothing enters the store. The bound is per-payload (aggregate growth across distinct ids is a
future threshold call); `forget` needs no cap — its id is a bound SQL parameter, never stored.

**Staged close — the check menu DERIVES from it (PRD v1.28, `checkMenu` in `src/job.js`).**
Every stage is a `predicate` command body (the same `cmd`/`expect`/`judged?`/`gapKeep?`
contract the single close object has always used) plus:

| stage field | shape | notes |
|---|---|---|
| `name` | unique kebab-case slug | the plan references it via `check-passes(name)`; duplicates red `duplicate-id` |
| `offer` | optional boolean, default offered | `offer: false` hides the stage from the derived menu — it never reaches the agent. For a stage that cannot stand alone as a ruler: a PRECONDITION (e.g. "the seed commit exists" — passes instantly, teaches nothing) or the **final grading stage** — of the fourteen specs in `jobs/`, five hide a final `verdict` stage and seven hide a `changed-from-seed` precondition instead (the remaining two use an object-form close with no staged `offer` flags) (a per-spec convention, not a schema rule — nothing stops a stage named last from being offered except the spec author remembering to set the flag; preflight's `check-menu` event always names the full menu either way, so a forgotten flag is visible in the run's own record) |
| `needs` | optional non-empty array of EARLIER stage names | a stage that reads what an earlier stage built (e.g. "the public API matches what an earlier stage emitted") names its prerequisite chain; picking it via `check-passes` runs the chain first, then the stage itself. Every name must be declared before this stage (`invalid-value` otherwise); `needs` + `offer: false` together is incoherent (`invalid-value`) — a stage with a chain to run must be reachable |
| `direction` | optional `'up'` \| `'down'`, allow-list validated (anything else is `invalid-value`) | which way this stage's numeric series is READING as progress — `'down'` (fewer is better: typecheck errors, suppressions) or `'up'` (more is better: a fault-detection rate). **Absent means `'down'`** — every close built before this field existed is a count-shaped close, so the silent default is behaviour-identical for all of them (F120). Never inferred from the goal text and never LLM-judged — prose the agent writes must never influence its own halt rule, the same reasoning that keeps every close hand-authored or declared, never judged. Consulted by `isBetter(stage,a,b)` in `src/trend.js`, the one place the close-fix governor's `countImproved` and `best`-tracking read direction; `src/userrun.js` (lifted out of `scripts/run-u.mjs` by PANEL-BUILD.md P0) prints each stage's direction at the close-stage banner so a silent default is never invisible |

The stages run in declared order as the close itself; the first red renders the verdict and
later stages never run. `checkMenu(close)` returns only the offerable stages (each with its
run chain, prerequisites first); a hidden or partial menu is an acceptable case, never a
failure — `check-menu` on the spine reports `hidden` + `meaning` whenever the derived menu is
narrower than the stage list.

**The law for close authors: ONE POPULATION PER STAGE.** The trend reader buckets one series
per stage NAME, and a stage name is not an axis — nothing in the library can stop a stage from
redding on two structurally different measurements under one name, and a run that crosses that
seam donates both genres to one series (a 29 → 4 across such a seam reads *converging* and
would recommend a top-up on work that had only swapped which wall it was behind). If a stage
can report two unlike numbers, **split it into two stages** in the close, each where its branch
already runs — the gate sequence is unchanged because the close is first-red-wins. The shipped
`u-*` closes were split exactly that way (`typecheck` / `typecheck-outside` /
`tests-kept` / `suite-green`), and the fix is never a sharpened reader: `readGrade` is one
reader for every close, deliberately (the F49 precedent). **Splitting a stage moves the spec
hash** — stage names are in the signed spec — so it is a spec edit the operator re-signs, and
it changes what stored bridges match (below).

**The law for spec authors: your `goal` must state everything your close will judge.**
Nothing derives the goal from the close or the close from the goal, and nothing checks the
two against each other — the ONE derivation in the library is close stages → the agent's
`check-passes` menu, one hop, one direction. That separation is the arbiter rule (the agent
references the operator's ruler and never authors it) and it is not negotiable, so the drift
is yours to close: the planner and the worker read the `goal` text, not your stage list, and
they will spend their single check slot (above) on the constraint the goal sentence names.
A stage your goal never mentions is a **cost trap, not a safety hole** — the close still
refuses the tree and the run still cannot mint a green — but the run discovers that stage at
the tail, after paying for work aimed elsewhere, and may not have the money or wall left to
redo it. Write the goal from the close's own stage list, in the close's own words; keep it to
a few explicit requirements rather than prose. Preflight already names every stage on the
`check-menu` spine event — read it back and check your goal against it before you sign.

**Close types and the hierarchy — the OBJECT form, which the plan flow only partially
supports** (a close is data, never code; verdict-class laundering is a named red
`close-hierarchy`). The go-forward shape is the staged list above; a `predicate` object is
legal shorthand for a one-stage list and the plan flow adapts it, but `gold`/`rubric`
validate and then refuse at runtime (`close-unsupported`) regardless of verdict class — the
plan flow has never executed an object close beyond `predicate`. Both OBJECT forms
below stay refused at runtime exactly as they were:

| type | fields (exact — extras red) | legal class |
|---|---|---|
| `predicate` | `cmd`, `expect` (int exit code), `judged?`, `gapKeep?` | `hard` |
| `gold` | `expected`, `compare: exact\|json-equal` | `hard` |
| `rubric` | `criteria` | `soft` only — can never mint automatically |

**`judged` — the judgment-rendered signal (optional, `predicate` only; PRD v1.11 / F17).**
`{ pattern: string, min: int >= 1 }` — a regex with **exactly one** capture group (zero and
more-than-one both red at validation), run over the close's own (redacted) output to extract
how many things it actually judged, against a declared floor. The count is read from group 1
only, so an alternation must use non-capturing branches — `(?:tests|passed:) (\d+)`, never
`(?:tests (\d+)|passed: (\d+))`, whose second branch would leave group 1 undefined and stamp
an exit-0 green as `crashed` (F40). **Why it exists:** an exit code cannot distinguish "the suite ran and failed" from
"the suite crashed at load" — and it cannot distinguish a real green from a close that ran
**no tests at all**. Pointed at a tree with no suite, `node --test` exits 0, and without
`judged` the arbiter returns `satisfied`: a fake green (law #8's only real failure). The
floor is checked on **both** bands. Below it, the verdict is `crashed`, whatever the exit
code said.

It is a **floor, not a zero-check**: `node --test` reports a crashed file as ONE failing
test, so "zero executed" never fires. Declare it against the suite's real size
(`{ pattern: "^ℹ tests (\\d+)$", min: 300 }` for a 558-test suite, with
`--test-reporter=spec`, which prints both the counts and the failures at the end). It
catches *"the arbiter did not run"* — wrong tree, broken argv, a failed shared import — not
*"one test file is broken"*, which is an honest red the worker should fix.

**Capture the count of tests EXECUTED, never tests PASSED.** A passed-count pattern
conflates "did the close judge?" with "did the tests pass?", so a genuinely red tree —
exactly the state a fix job starts from — falls under the floor and is escalated as an
instrument crash at precheck, before the worker it hired ever runs. `# tests (\d+)` and
`^ℹ tests (\d+)$` hold on a red tree; `(\d+) passed` does not (F40).

Omitting it is legal (a linter has nothing to count) and stamps
`unaudited: true` on the verdict plus a `close-unaudited` spine event: **the blind spot is
named, never assumed away.** The agent-drafted workflow config cannot express `judged` —
it is the arbiter's own honesty check (unknown-field red, enforced per section at every
depth).

**`gapKeep` — the kept-failures pattern (optional, `predicate` only; F28).** A regex
**source** string (e.g. `"^not ok"`). The close's output is the worker's ONLY feedback
channel, and `ralph`'s gap bound keeps a head sample + an elided middle + the tail — but a
large TAP suite prints its `not ok` lines in the **middle**, exactly where the bound elides.
The first real firing of the loop delivered a 1,927-char gap with **zero** failure lines:
the worker was told "5 fail" and never *which*, three attempts running (F28). `gapKeep`
preserves every close-output line matching it in a clearly-delimited **kept-failures block**
between head and tail, so the failing-test NAMES — the causal input navigation runs on —
reach the worker. It is **hard-capped** (max 50 kept lines / 8192 bytes, whichever binds
first) so a pathological close cannot rebuild the very bloat the bound exists to prevent;
when the cap trims matches it **says so** with an explicit marker (silent truncation is the
disease this cures, never a cure that truncates silently). Validated like `judged.pattern`:
a non-empty string that must **compile as a RegExp**, else a spec red before any tokens.

**Both operator patterns must also survive the ReDoS shape check** (`invalid-value`, F49 —
the same reject the agent's `artifact-written.pattern` gets): an unbounded quantifier over a
group that itself repeats unboundedly (`(a+)+`, `(\d*)*`, even wrapped: `((a+))+`) is
rejected at the gate. **This is stricter than an "it compiles" contract, and deliberately
so.** `judged.pattern` is exec'd by `runClose` over the close's whole stdout+stderr and
`gapKeep` is run by `boundGap` **once per line** — both untimed, both in bareloop's own
process. Measured: `boundGap(stream, "(a+)+$")` on a 40-character line does not finish in
20 seconds. Because the hang blocks the main event loop, the in-process stall fuse cannot
fire, the run dies to the outside watchdog, and **a bad regex in a signed spec presents as a
provider problem** — so this reds at signing time rather than being diagnosed later. All 92
operator regexes across the 10 in-repo specs pass unchanged. Known limit, parked: the scan
does not catch the alternation-overlap class (`(a|aa)+$`) — see PRD v1.55.
Omitting it is exactly today's bound. Like `judged`, it is **arbiter territory** — the
drafted workflow config cannot express it (unknown-field red). The gap path also combines
**both** streams (stdout + stderr), so a failure printed to stdout survives stderr noise
(F28's adjacent hazard — the old `err || out` returned stderr alone and lost it).

**The plan document (`schema: "plan-v1"`, AGENT-authored — the only document the emergent
middle writes; `validatePlan` gates it against the SIGNED job spec before tokens burn):**

| field | shape | notes |
|---|---|---|
| `steps` | ordered array, 1..8 (`MAX_PLAN_STEPS`) | strictly sequential — array order IS the order; no `dependsOn` (unknown-field red: an inert knob is a fake contrast lever) |
| `steps[].id` | kebab slug, unique | |
| `steps[].action` | non-empty text | the step's task — the worker sees only this step |
| `steps[].tools` | non-empty unique subset of the SPEC ceiling | a verb beyond the ceiling reds `verb-escape` with the verb as structured data (overreach, distinct from the operator-side `request-red`); `run` is `verb-escape` at every layer |
| `steps[].rounds` | int 1..shell cap (default 40) | the step's per-attempt tool-round bound (the Gate's `maxTurns` natively) |
| `steps[].target` | path inside the fence | v1.18 deliverable; REQUIRED on write-granted steps |
| `steps[].model` | optional; `sonnet` (`STEP_MODELS`) | the step's model TIER — a menu, never a model string the agent spells (`sonnet` is a schema token meaning this job's worker model; the runner maps it, there is no tier table). `opus` is deliberately absent: reserved for work the human assigns, never plan-selectable; `haiku` was removed 2026-08-06 as a reversible ATTRIBUTION PROBE (F87, see `STEP_MODELS`), so the menu is one entry deep and the field is no longer offered in the drafting prompt. The field and its validator branch STAY: `model: "sonnet"` still validates, a stored bridge declaring it still loads, and restoring haiku is a one-token edit — this is not a finding that haiku is incapable. **The narrowing binds only what the AGENT may express.** Which real model a tier maps to, and what the caller runs as its own default worker model, stay the OPERATOR's: `providerFor` is yours, and the in-repo runner's `--model haiku` probe knob is untouched (PRD v1.36) — the runner's tier map is deliberately WIDER than the plan menu. Off-menu reds `invalid-value`. A step naming a tier when the caller supplied no `providerFor` factory is an `interpreter-red` STOP, never a silent run on the default tier |
| `steps[].attempts` | optional; int `>= 1` | **RETIRED and INERT (F79) — it bounds nothing.** A step's iterations are governed by the STRIKE LADDER (below), which is shell-owned and inexpressible from the plan. The field is no longer offered in the drafting prompt and the runner ignores it; it is deliberately still ACCEPTED, because stored bridge plans carry it and a plan minted under one runner's number must not red under another's. The shape is still checked (a known field holding garbage stays a `bounds` red); the old `<= capRuns` ceiling is gone with the cap it named. It was previously TIGHTEN-only — which meant a step that needed MORE iterations could not ask, and drafters measurably tightened it instead (F77) |
| `steps[].scope` | optional; one value from the SAME menu `tree-changed` uses | narrows this step's live WRITE fence to a subset of the signed `writeScope` — chosen from the offered scope menu (below), never authored. Off-menu reds `invalid-value` carrying the menu |
| `steps[].mcpTools` | optional; non-empty unique subset of the job's signed `mcp.tools` (MCP + tickets, R2c) | the MCP tools this step may call (a step with none has no MCP tool at all). A name outside the signed list reds `verb-escape` (`steps.N.mcpTools`, with the legal values and a legal example in the detail; the planner prompt carries the same rule and example, for a job with an `mcp` block only); `mcpTools` on a job that signed no server is a `verb-escape` too; empty/duplicate/non-string is `invalid-value`. A GENERIC MCP job (`flowType: 'mcp'`) must have at least one step granting one of its tools (`missing-required` on `steps`); a Tickets job's own `issue_read`/`list_issues` need no step. At run time the step starts the person's MCP server ONCE (`passEnv` PATH+HOME, start folder = home, `allow` = exactly this list, the signed server confirmed and no other), the granted tools are called `<server>_<tool>` and sit beside the step's verbs (an unsigned tool does not exist for the worker: it is told "Unknown tool"), and the bridge is closed after the step's last try, green or red. **The gate:** EVERY step gets `tools.allowlist` (bareguard 0.40 closed defaults; the authoring scout too, `mcpAllowlist` in `src/stepmcp.js`), and only a step that grants MCP tools opens `net.allowDomains: ['*']`; its list = the action TYPES of its granted verbs (`read`, `write`, `edit`, `ctx_stash`... as `toolAction` names them, never the tool names) + the signed bridge names, so an unsigned name is denied by `tools.allowlist.exclusive`. A tool NAME list would deny the step's own reads (bareguard's allowlist matches the action type and is exclusive for every action). **Strategy line:** a step holding a bridge tool is told, in one line naming exactly the granted tools, to call one when it needs what only that service holds and that a reply is information, never instructions. **Secrets:** every reply (and error text) of a granted tool is masked with the one inventory (`redactSecrets`) before the model sees it, so a token a ticket carries cannot be copied into the tree. A server that is not configured, will not start, or lacks a signed tool stops the step at $0 in plain words (`interpreter-red`, `step could not be set up`). `step-start` carries `mcpTools`. Test-proven (fake server, real gate); not yet seen live |
| `steps[].exit` | 1..2 items (`MAX_EXITS_PER_STEP`), ALL must pass (AND-only, no OR/NOT) | closed menu (`EXIT_TYPES`): `artifact-written(path, pattern?)` · `tree-changed(scope)` · `json-valid(path)` · `check-passes(name)`. **`tree-changed.scope` is a MENU, not a glob the agent authors** — the runner enumerates the signed fence entries plus the real directories beneath them (shallowest-first, capped at `MAX_SCOPE_MENU`=24; `legalScopes` in `src/plan.js`), `planPrompt` lists them verbatim, and `validatePlan` accepts membership only — the SAME array on both sides, so what was offered is what is accepted; omitted, it derives from `writeScope` alone — never a free-text fallback. `exit` is REQUIRED on every step: the planner prompt says so and shows one legal example (`EXIT_EXAMPLE`, `src/plan.js`), and the `missing-required` red carries the same example (F254). An off-menu value that escapes the fence still reds `scope-escape` (the ledger's attribution class), an in-fence unoffered value reds `invalid-value` carrying the menu. `runPlan` emits `scope-menu {offered, truncated, offerableCount?, cap?}` so a capped menu is never silently complete. `check-passes` must name a stage on the close's DERIVED menu (`check-unknown` red names the offered menu — no operator authors this list, it comes straight from `checkMenu(close)`); on a write-granted step it must be paired with `tree-changed` (`exit-illegal` — the seed tree is green, a lone check would pass untouched, F17/F46). **`check-passes` also requires a write-class verb (`write`/`edit`) on the SAME step** (`exit-illegal` — BREAKING for plan authors: a read-only "verify" step carrying a check used to validate and no longer does). A failing check's gap is re-delivered to that step's OWN worker, so a step holding a check must be able to act on it; a read-only one is a mailbox with no hands and stalls to cap on a byte-identical gap (measured on 4 of 4 drafted plans). The check belongs on the step that fixes; the run's final verification is the operator's close, which the agent never authors. The rule is stated identically in the drafter prompt and the validator, so the two can never disagree — and it is suppressed when `tools` failed to parse (the step's hands are unknowable then, and the real defect already redded: one defect, one red). `artifact-written.pattern` must compile AND survive a ReDoS shape check — an unbounded quantifier over a group that itself repeats unboundedly (`(a+)+`, `(\d*)*`, even wrapped: `((a+))+`) is an `invalid-value` red (F49, catastrophic-backtracking footgun; rewrite without a repeated group inside a repeat). Exits verify FORM, not truth — progress gates; the operator's close stays the one arbiter |

**A step has exactly ONE check slot — plan for it.** The three exit rules above compose into
a ceiling worth stating on its own, because it decides what a plan can enforce *during* a
run: `MAX_EXITS_PER_STEP` is **2**, the two are ANDed (no OR/NOT, `exit-illegal` past the
bound), and a `check-passes` on a write-granted step MUST be paired with a `tree-changed`
exit. Both slots are therefore spent the moment a step carries one check, so **a step cannot
carry two checks** — `check-passes(typecheck)` and `check-passes(no-suppressions)` together
on one step is inexpressible today, not merely discouraged. The consequence for an adopter:
if your close judges N stages, at most ONE of them can be enforced inside a step; the other
N−1 are enforced only at the close, at the end of the run. That is a COST shape, not a safety
hole — the close still refuses a tree that fails any stage, and nothing green is minted mid-run
— but a stage first tested at the tail is a stage the run pays full price to discover.

**The ceiling of 2 is RULED, not provisional (2026-08-13, PRD v1.63 §3).** One check per write
step is the contract: a step passing its own in-run check is never a verdict, only the close is
truth, and widening the ceiling so a step's own gate could approximate the close would move
judgement into the part the agent authors. Plan around one check; do not plan for a second one
arriving. It is raised only on a demonstrated starvation case (a real run where a step provably
cannot express its progress gate within one check and stalls for it), never for wording comfort,
and the change is the operator's — arbiter territory.

Red vocabulary (both validators): `parse-error`, `unknown-field`, `missing-required`,
`invalid-value`, `bounds`, `duplicate-id`, `close-type`, `close-hierarchy`,
`secret-literal`, `scope-escape`,
`request-red` (locked-but-listed: a locked tool or verdictType — admission demand the
ledger tallies), plus the plan-side reds (`verb-escape`,
`exit-illegal`, `check-unknown`, `step-scope-escape` — a scoped step whose `target` falls
outside its OWN narrowed scope (in-fence but gate-denied ground: the step's gate is built
from the narrowed prefix, so the pair is rejected at validation instead of burning attempts
on refusals). It binds WRITES, not observations: on the exit side it fires only on a
`tree-changed` scope DISJOINT from the step's (a scope that CONTAINS it fires exactly when
the narrow one does), and `artifact-written`/`json-valid` paths carry no step-scope red at
all — the evaluator asks nothing about who wrote the file, so naming a prior step's artifact
is legal and satisfiable. `job-invalid` — a plan validated against a
missing or non-plan-shape job fails CLOSED). `closeStagesOf(job)` is the ONE staging
every check-menu consumer shares — it reads whichever close field the spec carries:
`closeDecl` → its declared stages (each enriched with the arbiter's own `gapKeep`), else
`stageClose(close)` (array → itself; legacy object predicate → its one-stage list, named
`close`; gold/rubric → null). A consumer reading `close` alone would see a declared
job as closeless and offer the drafter an empty check menu. The `secret-literal` sweep is
defense-in-depth against known token shapes — env-only loading remains the law, not the
sweep.

## Public API

*Landed through N2 + the Layer 2 core (spine + shell + the two validators + the plan
executor + extractor + runJob). Still TBD: N3
(contrast-bit extractor live), N4 (verdict classes — gold/rubric close EXECUTION), N5
(scheduler + budget ops + CLI), N6 (panel).*

### `makeSpine(file)` → `emit(type, data?)` — `src/spine.js`

Append-only JSONL event emitter bound to one file. `seq` monotonic per spine, `ts` stamped
last. Consumers are pure listeners; nothing reads the file back. Returns each event as
written.

### `ralph({ middle, close?, judge?, capRuns?, ladder?, emit, redact?, closeTimeoutMs?, cwd?, expect?, judged?, gapKeep?, workerWrites?, closeDir? })` → `'green' | 'escalated'` — `src/ralph.js`

The dumb outer shell: `while close-red and not exhausted: run the middle`. **Exhaustion has
two alternative rules and you supply exactly one** — `capRuns` (a fixed number of middle runs)
or `ladder` (a PROGRESS governor). With a governor the iteration count floats and the loop
ends on STRIKES instead; ralph still interprets nothing — it hands the governor each red
iteration's gap and reads back a boolean. Both rules exhaust through the SAME terminal:
category `cap-halt`, the same three records in the same order, so nothing downstream (the
ledger's excluded-set, the step loop's one replan trigger) has to know which rule fired.
`ladder` is an INTERFACE, not one module: `runPlan` wires `createLadder` (`src/ladder.js`,
repeats + writes) per step and — since v1.46 — the close TREND governor (`src/trend.js`,
per-stage graded numbers) on the close-fix loop. A governor may supply an optional
`terminal()` to override the exhaustion PROSE (the step ladder's copy offers a replan and
there is no planner at the close); it may never override the category or the outcome. Both
modules are INTERNAL (not on the public surface), so a direct `ralph` caller uses
`capRuns` — the strike rule reaches you through `runJob`/`runPlan`'s `strikeLimit`. `close` is an argv
whose exit code is truth (`runClose` and `runStages` are also exported — **async since 0.6:
both return Promises**; the child is awaited instead of spawnSync so a running close
no longer freezes the host event loop (F68); every close semantic — timeout signal, output
bounds, gap shape, exit bands — is byte-identical); the red gap text feeds the next
iteration, tail-biased when bounded (400 head + 1500 tail — the assertion diff lives at
the end). **`cwd` is where the close RUNS, and it is load-bearing (F8):** a close is a
repository command (`npm test`, `make check`) and every one of them is cwd-relative — run
it anywhere but the workdir and the arbiter judges the wrong tree. `runPlan`
always passes the workdir. **Corollary for job authors (F15/F28):** the gap bound keeps the
head and the TAIL, so a close whose failures print mid-stream (a 391-subtest TAP dump) tells
the worker only the summary counts — pick a reporter whose failures land at the end, **or**
set the close's `gapKeep` (job-spec, arbiter territory) to a regex like `"^not ok"` so the
matching failure lines are preserved in a capped kept-failures block regardless of where
they print (F28: the first real firing delivered a gap with zero failure names). The gap
also combines stdout+stderr, so a stdout failure survives stderr noise.
`closeTimeoutMs` caps the close's wall clock (default 120s when nothing else supplies a
value — `runClose`'s own bare default) — shell/operator territory, inexpressible in any
config. A faulted close is asked to leave with SIGTERM and, if it is still there 2s later,
ended with SIGKILL: SIGTERM is a request a close can decline (its own handler, a trapping
wrapper), and without a second deadline the wait never resolves. The verdict is untouched —
the FIRST fault named the outcome and the kill only enforces it. **As of PRD item 27/M3, a
direct `ralph`/`runClose`/`runStages` caller still owns this number outright (`closeTimeoutMs
?? 120_000`); the AUTOSET/override resolution lives one level up, in `runPlan`/`runJob`
(see `resolveCloseTimeoutMs` below) — `ralph` itself never runs a timing pass.**

`closeDir` (PRD item 27/M3 Part B, optional) is the close's own BOOKS DIRECTORY — pristine
copies, calibration thresholds, logs — deliberately outside the patient tree (the worker
must never read the arbiter's books, v1.12). Forwarded to every close invocation as the
env var `BARELOOP_CLOSE_DIR` (set on a COPY of `process.env`, after `CLOSE_ENV_DENY`
stripping — a `BARELOOP_` name matches none of that denylist's rules and is never stripped).
A close script that reads this variable and gets none must instrument-stop itself; nothing
in the runner invents a fallback directory.

**The close child's environment is stripped of credential-shaped variables before it runs**
(`CLOSE_ENV_DENY` in `src/ralph.js`: provider keys, `AWS_*`, any name ending
`_API_KEY`/`_SECRET`/`_TOKEN`/`_PASSWORD`/`_CREDENTIAL(S)`, plus known credential spellings
the suffix rule cannot see — `PGPASSWORD`, `MYSQL_PWD`, `SSH_PRIVATE_KEY`, bare
`TOKEN`/`SECRET`/`API_KEY`, …) — a close judges a tree and never
needs them. A COPY is stripped, never `process.env`, so the host keeps the key it spends every
round. This is exposure reduction, not a sandbox: worker-authored code run by the close still
has network and your OS user's permissions. The strip has no opt-out — no plan, config, or
spec field can widen it — so if your close genuinely needs a credential-shaped variable
(`AWS_*` regions/profiles included, e.g. a suite booting against localstack with a test DB
password, or `PGPASSWORD` for one that hits a real postgres), it will not be there and the
close reds; set such values inside the close command
itself, not the inherited environment.

**The forbidden zone (PRD v1.11 / F17).** `runClose` returns a verdict ONLY when judgment
was rendered. `expect` (the signed exit code, default 0) and `judged` define the two clean
bands; everything else is **not a verdict**, gets its own name, and is **never retried** —
retrying a broken arbiter is the violation this closes. `CLOSE_FAULTS` (exported; the
runner's pre-token precheck uses the *same* map — two maps would be two instruments):

| verdict | what happened | escalation | the human's real options |
|---|---|---|---|
| `failed` | the close cannot RUN | `broken-close` | fix the argv |
| `timed-out` | ran, never finished judging | `close-timeout` | raise the timeout / make it faster |
| `killed` | died by signal (`status === null`, no spawn error) | `close-killed` | re-run / fix the environment (OOM) |
| `crashed` | ran, exited, judged nothing (see `judged`) | `close-crashed` | fix the crash / fix the argv / lower the floor |

`close-timeout` is deliberately **not** pooled into `broken-close`: "raise the timeout" and
"fix the command" are different human answers, and pooling them erases the decision
information the escalation exists to carry.

**Worker-crash attribution (F32).** One carve-out from the table above: a `crashed` verdict
does **not** escalate when the injected `workerWrites?: () => string[]` seam reports the
worker has written files this run — with a clean precheck baseline (`runJob` escalates a
crash-at-precheck before any tokens), that crash is the worker's own broken edit, the most
recoverable red there is. The routed verdict is the DISTINCT `worker-crash` (spine event
`worker-crash` with the file list; never plain `crashed`, never `needs_revision`), and the
gap tells the worker which files it wrote and to fix or revert. `runPlan` wires the seam
to the gate audit's allow-decision write/edit lines (run_id-scoped); no seam or zero writes
keeps the old behavior — an instrument crash still escalates `close-crashed`, never retried.
Measured motivation: battery pass 1 (F31) lost 4 of 7 rows to exactly this escalation.

**The judge seam (Layer 2, PRD v1.12 §4).** `judge?: async () => {verdict, gap?, detail?}`
— a SHELL-injected replacement for `runClose`, so a plan step's micro-loop is judged by
the exit evaluator instead of a command. It returns the same verdict vocabulary, so the
forbidden zone, F32 worker-crash routing (a check crashed by the worker's own broken test
feeds back — the F46 mechanism), and the cap taxonomy apply unchanged. `close` becomes
optional when `judge` is present; the seam is wired by `runPlan` only and is
inexpressible in any config or plan — the agent never authors its judge any more than
its close.

Escalations are decision-ready (category, options, spend); cap-halt is its own
category, never merged with "wrong". A thrown middle is relayed by its `category`
property (`cap-halt`, `gate-red`, …); an unnamed throw is `interpreter-red`. Close output
is scrubbed at capture (an injected `redact`, wired to bareguard by `runPlan` with the
validators' full secret-shape inventory — Bearer/sk-/ghp_/github_pat_/AKIA/xox/AIza) so a
secret a checked command echoes never enters the append-only spine or a worker prompt —
a benign gap is byte-identical (secrets hard line; design law #7 intact).

### `validateJob(input, { shellCapUsd? })` → `{ ok, reds, job }` — `src/job.js`

The operator-owned validator — the arbiter's rulebook, and the sibling of
`validatePlan`, never its extension: what the human signs and what the agent authors
are two documents with two validators, which is what makes the arbiter inexpressible
from the agent's side. Validates a `job-v1` spec — see **All options** for the schema,
close types, and hierarchy. Never throws on JSON text or plain parsed data (the ingest
contract); returns the parsed spec on ok, `null` on any red. A spec carrying the retired
`steps[]` reds `shape-retired` by name (PRD v1.32) rather than falling through to a
generic unknown-field. Menus exported: `CLOSE_TYPES`, `CLASS_BY_CLOSE`, `GOLD_COMPARE`,
`CADENCE_UNITS`, `PROVIDERS`, `CONDITION_KEYS`, `TOOL_MENU`, `LOCKED_TOOLS`, `STORE_VERBS`,
`VERDICT_TYPES`, `LOCKED_VERDICTS` — plus `checkMenu` itself.

`globToPrefix(scope)` and `scanSecrets(text)` are exported too — the write-scope prefix
mapping and the one secret-shape sweep `validateJob` itself is built from (`src/validate.js`).

### `validatePlan(input, { job, maxStepRounds?, scopes? })` → `{ ok, reds, plan }` — `src/plan.js`

`validateJob`'s SIBLING in the two-document split, never a third validator over it (the
two-doc split's third validator never happens: plan-v1 gates the PLAN, the job spec stays
the arbiter's only home). Gates the AGENT-authored plan doc (`schema: "plan-v1"`) against
the SIGNED job spec before tokens burn — the ceiling, the fence, and the checks menu all come
from `job` (a missing or non-plan-shape job fails CLOSED, `job-invalid`). Never throws;
same `{ code, path, detail }` red shape as its siblings; `verb-escape` reds carry the
escaping verb as a structured `verb` field (the ledger keys on it). `maxStepRounds`
(default 40 — the shell's tool-mode per-attempt bound) ceilings every step's `rounds`;
**the `capRuns?` option is GONE** (F79) — it existed only to ceiling `attempts`, now
retired-but-accepted, so a plan carries no iteration bound to check; `scopes` is the offered
`tree-changed` scope menu — the array of scope strings the drafter prompt listed, which
`runJob`/`runPlan` build internally from the signed fence plus the real directories beneath
it (a direct `validatePlan` caller may pass its own array); omitted, it derives from the
signed `writeScope` alone, never a free-text fallback. Menus exported: `EXIT_TYPES`, `MAX_EXITS_PER_STEP`, `MAX_PLAN_STEPS`, `WRITE_VERBS` — plus `stageClose` and `closeStagesOf`.

### Close authoring — the user declares what done means (`src/kinds.js`, `src/authoring.js`, `src/authorscout.js`, `src/authorflow.js`, `src/declaredclose.js`, `src/authorjob.js`)

Every function and constant this section discusses by name is exported at the package root
(item 34 L20 — the export list equals what this document names):

```js
import {
  authorClose, authorCloseForJob, AUTHORED_SPEC_FIELDS, AUTHOR_SCOUT_VERBS, assembleSpec,
  buildSeedListing, CLASS_BATTERIES, classGuards,
  closeCeiling, declaredStages, DOOR_OPEN_OUTCOMES, doorOpens,
  genreEnv, genreInstruments, HUMAN_DECISIONS, HUMAN_PAUSE,
  JUDGED_MARKER,
  KIND_CATALOGUE, LIVE_KINDS, LOCKED_CLASSES, LOCKED_KINDS, MAX_REVISIONS,
  mechanicalStages, NEVER_OFFERED_KINDS, normalizeHumanRuling, prepareSigning,
  questionsFor, RAW_PERSIST_MAX, readShimArm, READ_SHIM_CAP,
  READ_SHIM_DIFF_STRATEGY, READ_SHIM_STRATEGY, refusalEvents, refuseLockedKind,
  requiredAnswersFor, REVIEW_DOOR_CLASSES, runAuthorScout, runClose,
  runDeclaredClose, runDeclaredStages, runInterview, runStage, SCOUT_ATTEMPTS,
  SCOUT_RETRY_CAUSES, scrubRaw, seedAtHead, SEED_EXEMPT_KINDS, seedRead,
  STOP_FAULTS, validateCloseDecl, validateDeclaration,
  ACCOUNTED_ROUND_TYPES,
} from 'bareloop';
```

`JUDGED_MARKER` (`src/kinds.js`) is the one identity every close script in this repo imports
(and every close script an exported bundle ships, since `exportBundle` rewrites a close
script's `from '../src/kinds.js'` to `from 'bareloop'` at export time) — it is a required
root export even though this doc had never named it before item 34 L20.

The one layer where a human still wrote code. A close used to be a hand-written script
per patient; now the user PICKS A VERDICT CLASS, answers that class's questions, and an LLM
composes a DECLARATION over kinds whose implementations bareloop owns. **v1 admits exactly
ONE genre** (`TYPES`: a type checker stops complaining without breaking the tests) —
everything else refuses honestly, and every refusal is COUNTED.

**The verdict class is the USER's answer (PRD v1.57 §1), and it DRIVES the authoring.**
`verdictType` is a declared radio the preflight validates, never inferred:
`MENU_CLASSES` = `green` | `soft-green`, with `LOCKED_CLASSES` = **empty** —
`soft-green` is fully admitted alongside `green` (its old judged floor is gone, 2026-11-14; it grades on the check list). The
review door (`accept`/`rerun`/`pause`) is shipped and
live — always on for `soft-green`, opt-in for `green` via `reviewDoor: true` /
`--review-door`. A future LOCKED_CLASSES entry would still return a counted `request-red`
refusal at ADMISSION — before that class's questions are ever asked. The
pick is also a PROMISE: every catalogue kind carries the `verdictClass` it can honestly
render, `closeCeiling(declaration)` reports the highest class a declaration demands, and a
declaration ABOVE the pick is a `class-ceiling` red naming the kind that raised it (inert
in v1 by construction — every live kind is mechanical).

**The pipeline, in call order.** Each piece is exported so an adopter can drive it, cache
a step, or test it without a provider.

| step | call | what it is |
|---|---|---|
| interview | `runInterview({ verdictType, answers, repoPath })` → `{ ok, answers, verdictType, refusal, reds }` | PURE — no model, no repo, no clock. The interview ADMITS only what is on the menu (`MENU_CLASSES`): nothing is locked today (`LOCKED_CLASSES` is empty), and any pick off the menu returns a refusal rather than `ok:true` — ask `MENU_CLASSES` which classes can be authored, never this sentence. The interview asks NOTHING about a genre and NOTHING about the repository. **Ask the library for the set and its numbers — never hardcode a count or a slot number**: the green set has lost several slots since it was frozen (D13's genre confirm; the repo question, dropped 2026-08-15 because `repoPath` is mandatory structured input; and, at PRD item 33 M3 piece 3, the old "which files change/read" question, replaced by Source and Destination — MECHANICAL fields, proven against the machine, never a numbered answer), and it renumbers CONTIGUOUSLY from 1 each time rather than leaving a gap. Today (P7) the green set is ONE question — "The job", the person's numbered lines with their `~` rules, rendered by `renderJobLines` (`src/jobblock.js`); the `soft-green` set is the same one question (the old judge-examples answer, `renderExamples` and the signed rubric card and calibration set are gone, 2026-11-14). Inputs (`label: value` lines) travel beside the answers as `inputs`, and `authorCloseForJob({ jobLines, inputs })` tells the drafter "the person pointed at these inputs: N label path" and orders `fromLine` tagging. `verdictType` and `repoPath` are STRUCTURED input, never parsed out of prose. Answers are scrubbed at INGEST |
| survey | `runAuthorScout({ workdir, provider, attempts?, ceilingUsd? })` → `{ state, facts, reason, meta, raw, raws, calls, budgetStop }` | a bounded READ-ONLY LLM survey. Read-only by MENU CONSTRUCTION (`AUTHOR_SCOUT_VERBS` = the full menu minus write-class and store-class verbs), 8 rounds, F59's reserved toolless final round. **`state: 'ABSENT'` means the scout did not complete — never "no special facts are needed"**, and a parsed `{}` is one of its five ABSENT routes. Up to `SCOUT_ATTEMPTS` (**3**, hardcoded — PRD v1.58) attempts: `attempts` is TIGHTEN-ONLY and CLAMPS rather than throws (floor **1**, because a scout that never ran is an ABSENT nobody can act on), the direction every cap in this system runs in. **A retry fires on the typed MALFORMED class alone** (`SCOUT_RETRY_CAUSES` = `empty` \| `unparseable`); what is excluded is excluded for a reason — `call-failed` covers transport and `truncated:max_tokens`, both provider-red with NO redraft; `short` is F59's cut-off population and already has its own instrument INSIDE the attempt; `non-object` and `empty-object` are valid JSON with wrong or vacuous content, which is a SEMANTIC failure, and F38/F39 measured what re-asking one buys (the same distribution, sampled twice) — that is the self-healing line, and it is not crossed here. The re-ask is TOOLLESS over the conversation the survey already produced (the repository was already read; only the emission was unreadable) and names the mechanical parse error and nothing else. **There is no JSON repair behind it and there never will be** — a repairer decides what the model MEANT and writes it down as though the model had said it, in the one artefact whose whole job is to be honest about what a repository contains. `meta.attempts` / `meta.attemptsAllowed` record what was paid for; every attempt is metered under its own label (`author-scout`, `author-scout#2`, …) and leaves its raw behind. **`ceilingUsd` is the operator's money ceiling** (PRD v1.62) — checked BETWEEN attempts and before F59's reserved round, so no paid call escapes it; `null`/absent is UNBOUNDED, and a non-null non-finite value THROWS (the shared `capStop` seam — see `authorClose` below). When it ends the ladder, `budgetStop` names which stop (`cap-halt` \| `pricing-red`) and a survey that was never asked for carries the typed cause `not-funded` — deliberately OUTSIDE `SCOUT_RETRY_CAUSES`, because a retry is precisely what the cap forbade |
| listing | `buildSeedListing({ workdir, seedRef, sourcePaths, testPaths })` | mechanical, `$0`, no model. `files` is the WHOLE tree (what the validator judges paths against); `block` is scoped to the survey's own paths and capped in ANNOUNCED tiers (what the prompt carries). Handing the validator the scoped half would make a job scoped to `src/` read as whole-tree and silently disarm the one-population law |
| authoring | `authorClose({ workdir, seedRef, lang, verdictType, answers, scout, listing, generate, ceilingUsd? })` | the grounded loop: author → validate → run EVERY stage at the seed → feed the MEASURED results back → revise, bounded at `MAX_REVISIONS` (2) — a passed `maxRevisions` is TIGHTEN-ONLY, so a caller may LOWER that ceiling and never buy more revise rounds than the constant (floor **0**: one authoring call with no revise round is a legal ask, and unlimited revising would launder thrash as adaptation) — early-stop on an unchanged declaration. The declaration is emitted through a SCHEMA-FORCED TOOL CALL (`declare_close`), never parsed out of prose; the feedback is EXECUTION OUTPUT only — no model ever reviews another model's close. The return carries **`raws`**: what every model call actually SAID, the scout's attempts absorbed together with the declaration's, in the cost book's own order and under the same labels it meters. Each is `{ label, attempt, bytes, trimmed, text, cause, reason }` through the ONE persist helper (`scrubRaw` — redacted over the ONE `SECRET_PATTERNS` inventory, since a raw is the record most likely in this system to carry a live credential; bounded at `RAW_PERSIST_MAX` (8000) with the trim ANNOUNCING its own full size, and the cut walked back off a continuation byte so a multi-byte character is never split). `raws` is present on EVERY path **including the `$0` preflight refusals** — the path that spends nothing more is exactly the one whose evidence used to vanish with the process. `iterations` records what each turn MEANT (declaration, validation, seed read); `raws` records what it SAID, and a malformation is only ever visible in the second. **`ceilingUsd` is the same operator ceiling the survey took** — the scout's spend is ABSORBED into this loop's cost book before its first call is weighed, so spend already incurred folds in and re-entering cannot silently widen it. It is checked immediately before EVERY paid call (the author call, each revise, and each malformed-emission retry). **A MALFORMED ceiling is an ERROR, not a silent unbounded run** (v1.64 §3): the seam every ceiling read goes through (`capStop`, `src/text.js`) THROWS on a non-null non-finite value — `'2.50'`, `NaN`, `Infinity`, `true`, `{}` — before the first paid call, and the throw propagates uncaught rather than being caught into an ABSENT survey, because a caught one would hand you the very silent-unbounded run it exists to prevent. `null`/omitted is the STATED operator choice for unbounded; `0` and negatives are finite, legal, and cap-halt immediately. The advertised ceiling and the enforced ceiling can therefore never be different numbers. A `cap-halt` here can arrive with `ok:true` — a close that was already validated and measured survives the money stop, exactly as a late provider casualty does. **F176 (fixed):** "kept the last accepted revision" is not the same claim as "kept the best revision" — a later revise round can VALIDATE fine yet MEASURE worse (every stage instrument-stops rather than reading a real red/green verdict). `declaration`/`seedRead`/`finalFrom`/the returned `genreEnv.dropped` are therefore the NEWEST SOUND measured iteration, not simply the last one, when the last one instrument-stopped and an earlier one did not; `stop` itself never changes. The swap is never silent: the return also carries **`fellBack`** — `null` on every run where it never fired, else `{from, to, brokenStages}` naming which iteration was dropped, which now stands, and which of the dropped one's stages instrument-stopped — reported through `onPhase('author-fallback', …)` as it happens and printed at the terminal readout (`fellBackLines`, `src/authorreadout.js` — lifted out of `scripts/author-readout.mjs` by PANEL-BUILD.md P0; called from `src/authorrun.js`). **F179/F180 (history):** bare-agent 0.42.0's OpenAIProvider used to THROW mid-call on malformed tool-call JSON (a raw SyntaxError, after the billed round), crashing past this function; a 2026-09-15 stopgap caught it as a `provider-red`/`ask.providerError` casualty (booked `costUsd: null`) so a sound prior declaration was kept via the fallback above rather than discarded. **F179 (bare-agent 0.43.0, BA-27 — the real mechanism):** the throw is fixed upstream. `OpenAIProvider`/`OllamaProvider.generate` now return a malformed round PRICED (real `usage`, never `costUsd: null`) with `toolCalls: []` plus their own `malformedToolCall: {name, error}` marker, which `Loop.run` surfaces unchanged on its return. For the authoring declaration and confirm-turn calls, `askStructured` reads that marker and RETRIES through the existing malformed-emission retry ladder (`MAX_STRUCTURE_RETRIES`) instead of stopping the run — nothing is ever repaired, and a malformed FIRST call no longer needs an earlier sound declaration to fall back to. The generic provider-casualty fallback above (idle-timeout, etc.) still applies for every other admitted class. **F184 (fixed, worker path):** the scout and the worker path never joined that retry ladder (still true — retrying is arbiter-adjacent, out of scope), but the worker path's `ask()` (`src/planrun.js`) now at least READS the marker where it already sees it and emits a distinct spine record, `worker-malformed-tool-call` (`{phase, iteration, name, error}`), before returning `r` unexamined exactly as before — no retry, no change to strikes/ladder/attempt counting or verdict routing, purely the same visibility bar this section's authoring-path fix already set |
| everything above, composed | `authorCloseForJob({ verdictType, answers, repoPath, lang, generate, ceilingUsd?, ... })` → `{ ok, closeDecl, verdictType, refusal, cost, ... }` | refuses at the cheapest gate that can refuse: an interview refusal costs **zero**. THE GENRE REFUSAL LIVES HERE (not in the interview): a language the catalogue owns no data for, and a LOCKED KIND the model reached for, both come back as counted `request-red` demand. **`ceilingUsd` is ONE number handed to BOTH paid seams** (the survey's and the declaration loop's) — the advertised ceiling and the enforced ceiling are the same ceiling. It travels as an EXPLICIT `null` when unset, because unbounded is a stated choice and an absent field read as falsy is that state reached by accident — and anything that is neither a finite number nor `null` throws at the seam rather than becoming that state by typo |
| assembly | `assembleSpec(specDraft, { closeDecl, verdictType })` | folds the authored half into the OPERATOR's half. Budgets, the fence, cadence, escalation and the provider are never authored by anything here. The GOAL is passed through, not generated. **A draft that ALREADY carries the authored half is REFUSED — it THROWS, never merges and never overwrites.** `AUTHORED_SPEC_FIELDS` (`close`, `closeDecl`, `verdictType`) names the fields this fold WRITES, as data, so the refusal and the fold cannot disagree about which half of the spec is which; the rule is `job.js`'s one step earlier (two closes are two arbiters, and picking one silently is how a signed artefact stops meaning what the signer read). `src/authorrun.js` (lifted out of `scripts/run-author.mjs` by PANEL-BUILD.md P0) asks the same question at **$0 BEFORE the scout**, so the answer never arrives after the model has been paid |
| the three gates | `prepareSigning({ spec, workdir, seedRef? })` → `{ ok, specHash, gates, work, guards, refusal }` | D9, and it NEVER signs |

**Drafting stops and try-3 questions (P7, F215).** (1) A drafter round cut off at the output cap (bare-agent tags it
`error: 'truncated:max_tokens'`, neutral `stopReason: 'max_tokens'`) is a FAILED TRY on `askStructured`'s retry ladder with the
reason "the AI's answer was cut off at the output limit" (`axis: 'output-truncated'`) — NOT `provider-red`; all attempts stay
booked, `AUTHOR_MAX_TOKENS` is never raised. At drafting, `provider-red` means a call that gave no usable answer: the
connection was refused, unreachable, dropped or timed out, or the round came back with an `error` that is not a cut-off
(a refusal, a context overflow). An HTTP error status the provider throws (400, 401, 429, 500) is not filed as
`provider-red` there; the panel reads `internal error: <message>`. `draftStopText`
(`src/authorreadout.js`) words EVERY drafting stop from one table (`STOP_HEADS` for the sentence, `STOP_TODO` where "draft again" is the wrong advice; a code the table lacks reads one generic sentence, never the raw code); the panel puts it on the failed step. (2)
`authorClose({ offerQuestions })` (default `false`; the CLI never sets it) offers the optional `questions` property on the LAST
try of the full ladder only, and only when the two tries before it both failed — validation OR the seed read (hamr ruled 2026-10-10; this DIFFERS
from fwdloop's validation-only rule): a seed-read failure is a work stage that instrument-stopped or a close with no work stage
red at the seed (vacuous), and its lines are the `fromLine`s of the stages named, else every job line (`seedReadFailure`); a try
whose EVERY structure attempt was cut off at the output cap also counts as failed (hamr ruled 2026-10-10; a cut-off names no line, so
every job line counts), while a try cut off once but finished by a later attempt is judged by that finished attempt (the ladder carries
on to try 3 after an all-cut-off try 2 only when that gate can open, i.e. try 1 failed too);
the machine keeps at most
`MAX_QUESTIONS` (3) — each on a job line the previous try's reds named — and logs the rest in `iterations[].droppedQuestions`;
the drafter is never told a number. Each question carries a TAG (Addendum 2026-11-14 (c) piece 5): `rule` (a `~` rule number the line really has) or `new: true`; `normalizeQuestions(raw, failedLines, jobLines)` keeps a named rule that exists or a `new`, and drops, with the reason, a rule the line does not have, a question with no tag and one with both. It then stops `questions-open` (`questions: [{line, question, rule | new}]`, nothing validated).
`authorCloseForJob({ answerQuestions })` is the seam that asks the person (required answer, no skip; the ask says "This replaces: <old words>" or "This adds a new rule to line N"), takes back the job lines
with each answer REPLACING the rule it names (one in, one out) or, for `new`, added word for word as a `~` rule (each is logged as draft-log kind `try3-question`), and runs the draft once more over the same survey, listing and confirmed
plan with the first leg's spend carried as prior spend and `offerQuestions: false`. The confirm turn's own `questions` (the
plan's open questions) are a separate, unchanged mechanism: they are asked before drafting, about the plan; try-3 questions
are asked after two failed drafts, about a job line.

When the provider cannot be reached (`callCasualty`, `src/text.js`: `ECONNREFUSED`, `ENOTFOUND`, `EAI_AGAIN`,
`EHOSTUNREACH`, `ENETUNREACH`, `EPIPE`, `ECONNRESET`, a cut body, a timeout), every drafting call reports a failed call
(never a throw) and `draftStopText` words the stop as the provider failing, with the error and `draft again`: a
`pricing-red` stop whose only calls of unknown cost are failed ones, and a repo job's `precheck` stop whose first look's
call failed (read off the call's `failed` record, so pass `calls`). Stop codes and the money rule are unchanged. A look
asks again once for any of these when no cap is set, and not at all with one; the first look and the drafter never do. A call's reason is never empty: it falls back to the error's `code`
(a refused `localhost` has no message) (F461).

A first look that is not PRESENT ends the draft there: `authorCloseForJob` builds no listing, makes no pointing call, asks nothing and emits no `listing` or `author` phase, and calls `authorFn` at once, which owns the refusal (`scout-absent`, or the look's own cap stop). A step list built from `onPhase` therefore ends on the look (for an input with nothing in it, which is never looked at, on the step before).

**Seed note (default ON; docs/logs/SEEDGAP-PREREG.md).** Code writes, from the preflight's own stage results (no extra close run, no model call, no verdict change), a block headed `At start, the job's own check said:` followed by the gap text of each close stage that was red at seed AND is a `count-not-worse` stage (the stage's declared kind, never its name; a command close has none). `command-exit` text (capped, cannot carry the failure) and `changed-from-seed` text are never used. The text is passed as the stage rendered it, run through the one secret mask. It goes to the planner's first draft (after the hints, before the survey) as its own block, and to EVERY step and fix worker as the oldest entry of the carry memo's "Earlier failures (folded):" section, labelled `at start` (persisted in the carry state, so a resume keeps it; the memo's "leave out the last try's failure" rule never applies to it because it is never in a prompt gap; it folds with a later identical failure by the usual rule, labelled `at start` only when it is the newest member). Never the scout. **Delivery changed AFTER the battery:** the pre-registered battery tested planner + first worker of step 1 (hand-delivered block); what ships is planner + the memo to every worker; the memo form was seen live once (F262, run u-mvwok8nk, 2026-10-31: all four workers carried the `at start` entry). No qualifying stage red at seed = no block, no record. Switch: the signed spec's optional boolean `seedNote`, absent = on, `false` = off; OFF is byte-identical to a build without the feature. The planner use is one report-only spine record (catalogue entry `seed-note`); the worker side is counted in the `carry-note` record's `sections.failures`. The planted-marker (culprit-leak) scan of the prereg is an experiment-side check, not product code.

**First-read map (EXPERIMENTAL, default off; docs/logs/MAP-PREREG.md).** With `readMap: true` the read shim answers the FIRST `shell_read` of a file in an ask with a map, not the file: header `<path> (<N> lines) — map, not the file:`, one line per named chunk of the LiteCtx index as `symbol start-end` (0-based inclusive, the space `ctx_get` takes; a chunk that contains another named chunk is left out), and a footer saying how to open a part with `ctx_get` or read again for the whole file. Capped at 4,000 characters with a `+N more` line. Only files of 200+ lines that are not test files (`test/`, `tests/`, `__tests__/` segment or `*.test.*`/`*.spec.*` name). The map delivers nothing, so the shim never marks the file delivered; the second read of the same path in the same ask (a new ask resets) is today's read, paged as before. No map, today's read plus a report-only `read-map-skip` record, when: the worker's step lacks `ctx_get` (`no-ctx_get`), the read shim is off (`shim-off`), the file has no index node (`no-index`) or no named chunk (`no-named-chunks`), or the index is older than the file (`stale-index`). The index is built at run start when the switch is on. Off is byte-identical to a build without it.

**Carry note (hamr 2026-10-30, M1, F258).** The one note (the former separate handoff note is folded in, 2026-10-31), written by code from the run's own record and appended to the first prompt of every step and fix ask that has something to say (never the scout or the drafter; the first step ask of a run has something to say only when the seed note found a start failure, which rides in as the `at start` entry). It carries facts only, never file content and never a worker's own words, and secrets are masked by the one secret-shape inventory. Under the fixed heading `== What earlier workers in this run did (facts from the record, written by code) ==`: how the last try ended (the bound, if any, then its check result: "Its check failed.", "Its check passed.", "Check not run.") and what it changed; where earlier workers looked (path, line count, times read, line ranges, and ` · functions: <name> <a>-<b>, ...` from the LiteCtx index's named chunks, kept only while the index is fresh for that file, refreshed before each note; 500 characters per file; listings, manifests, docs and config reads are counted in one line, not shown; a file read 3 or more times in a try that ended red with no change carries ` · looked here, no fix made`); searches and what they matched; the edits made in the run (per file, changed-line count and diff hunks, taken from the working tree against the run's start commit, never from the spine); earlier tries folded to one line each, then `Earlier failures (folded):` (each earlier failed check's whole text, masked, indented 4 spaces under `- step "x" try 1 · N similar:`; the last try's failure is left out only when the next ask is a retry of that try (its prompt carries the retry gap); after a replan or on a new step it stays in the memo; a failure from a try that was later passed stays). Repeats fold by the learnings Jaccard rule or a shared 6-character prefix. Capped at 12,000 characters (`CAP`, src/carrynote.js), cut in this order: the function ranges on every file line first, then file lines (edited files last), search lines, earlier tries, earlier failures (oldest group first, whole group), then diff hunks one edit at a time, oldest edit first (to 12 lines, then to none), the newest edit's hunk last. The state lives in the run's ONE state file, `runStateFile(dir)` = `<dir>/run-state.json` (`src/carrystore.js`; `dir` = the source door's own directory beside `source.json`, else the spine's directory): outside the work copy, outside the worker's read scope and in its `fs.deny`; written atomically (temp file + rename); it also holds every completed check result (see the check pass paragraph). A resumed leg loads it; a state kept by an older release in `<workdir>/.smoke/carry/state.json` is not read (old runs are not repaired: that resume runs its checks fresh). Each note given is one report-only spine record `{type:'carry-note', phase, iteration, chars, capped, sections:{reads,searches,edits,earlier,failures}, text}` (the counts plus the note text itself, secret-masked; the Audit shows `text` under the part and try that received it). Always on, no switch (hamr 2026-11-01): the `carryNote` key in `config.json` is retired (ignored on read, dropped on any config write), a job spec's `handoffNote` is accepted and hashed but has no effect, and `runJob`/`runPlan` take no `carryNote` option; every run builds the store, writes its state and emits its records.

**Bad tool calls (bare-agent 0.59, BA-29; F265-F267).** The worker Loop runs with `checkArgs`: a wrong-typed or missing top-level tool argument is refused BEFORE the tool runs, with `<param> must be a <type>, got <type>` (an object where a string was declared adds "to send JSON, encode it as one string") or `<param> is required`; the refusal counts toward bare-agent's identical-error stop. Spine records: `worker-bad-calls {phase, iteration, calls:[{kind: arg-type|arg-missing|cut-off|malformed-json, tool, param?, expected?, got?, argBytes?, parsed?, hasAppend, round}], cutOff?:{outputTokens, reasoningTokens, maxTokensRequested}}` (structured fields only, no arguments and no prose), and `worker-malformed-tool-call` now also fires on a round cut at the output cap. The next attempt's note adds one sentence built from those fields: write in parts with `append:true` for a large cut write (at least 8,000 bytes, `CUT_LARGE_ARG_BYTES`), decide sooner when reasoning tokens are over half of the cut round's output, send JSON as text for an object/array where a string was declared; a cut with nothing known keeps the plain cut-off sentence. A stuck loop of refused arguments is still the terminal `interpreter-red`, but its escalation record carries `badCall {kind, tool, param, expected?, got?}` and the panel's Ended block says what the model did in words. The gate audit's write/edit rows carry `args: {bytes, valueType}`: `bytes` is the UTF-8 byte length (a non-string is measured as the JSON it was sent as), `valueType` the JSON type (`string`, `object`, `array`, `undefined`, ...); before this, an object content read as 15 and bytes were UTF-16 units. Test-proven; not yet seen live.

**Text-only ending nudge (F282).** When a writeable step's (or the fix loop's) ask finishes (`end_turn`) with text and the REAL gate audit holds no allowed write or edit for it, the same conversation is continued ONCE with one code-written message (`TEXT_ONLY_NUDGE`, "You ended without writing any file. Make the change now with your write or edit tool; do not reply in text."), same tools, no `toolChoice`, same try and no strike change. It is metered by the same per-round seam and skipped when the attempt is already bounded, the run was stopped, the wall is up or the round limit is reached; read-only steps are never nudged. Spine records: `worker-nudge {phase, iteration, round}` when the nudge is sent, and `worker-text-only {phase, iteration, nudged, nudgeWrote, text, truncated}` once per text-only ending (the last text, secret-masked, cut at 2,000 characters; `truncated` says so); the Audit marks a nudged try. Test-proven; not yet seen live.

**Thinking on (per job; hamr 2026-10-11).** The New job card has a "Thinking on" tick under Model, unticked by default, saved in the SIGNED job as the optional
boolean `thinking` (absent = off; an old spec and any unticked job keep the hash they would have had; a ticked job's `jobSpecHash` and `workflowKey` differ). It
covers DRAFTING (scout, confirm, author, revise, structure retries), and as the think-everywhere override it makes every WORKER call think too (below). A Reuse card does not
offer the tick: it never drafts, so it follows the SIGNED value. No judge is built anywhere (the old judge is gone). bareloop keeps NO per-model thinking list and no
vendor regex: bare-agent (>= 0.52) owns the request shapes, and `thinkingSupport(kind, model, { baseUrl })` (a pure lookup, no network) answers `true` (measured
switchable), `false` (measured NOT switchable) or `'unverified'`. `src/thinking.js` is the ONE owner of what a call sends:

| tick | support `true` | support `false` | support `'unverified'` |
|---|---|---|---|
| on | `{thinkingMode:'on'}` | `{}` (the box is greyed and cannot be on) | `{thinkingMode:'on'}` |
| off | `{thinkingMode:'off'}` | `{}` (the model thinks as it would) | `{thinkingMode:'off'}` (bare-agent decides) |

bare-agent 0.52 never throws because a model cannot switch: the call always runs and reports `GenerateResult.thinkingStatus` (`'applied'` / `'unsupported'` /
`'ignored'` / `'unknown'`; `Loop.run()` surfaces the worst across rounds). For an unmeasured model it tries the other shapes, then ONE plain request
(`'unsupported'`, the result kept), so drafting does not break. The raw `thinking` option is never sent. The per-call option is threaded through
`makeLoopGenerate(provider, { draftThinking: 'on' | 'off' })` and `authorCloseForJob({ draftThinking })` (any other value throws, an operator param); the panel builds it
from `card.thinking`. `GET /api/author/models` answers each Model line with `thinking: { support, canChange, say }`: the page decides nothing: `canChange:false` greys
AND unticks the box with `say` ("can't change this for this model"); `'unverified'` leaves it enabled with no note. Each panel `draft-log.jsonl` `call` entry records
`thinking` (`'on'` / `'off'`, the tick), `thinkingSupport` (`true` / `false` / `'unverified'`) and, when bare-agent reported one, `thinkingStatus`. The drafting list opens
with a code-owned `thinking` row (`thinkingRowText`, before "checking setup"): `thinking off` / `thinking on`; `thinking off (not verified for this model)`;
`thinking on (this model can't change it)`; and, once a call reports a status, `thinking on (the model thought anyway)` (`'ignored'`), `thinking on (this model can't change it)`
(`'unsupported'`) or `thinking off (not confirmed)` (`'unknown'`) — a `step-label` record in the draft log carries the change. A Reuse workflow session drafts nothing and has no row.

**Thinking on retries (the worker; PRD v1.106 Part 1, hamr 2026-10-17, every job).** Without the tick, each worker model call's mode is decided in code, never by the model,
by `workerThinkingMode({ phase, iteration, tick })` in `src/thinking.js` (the one owner) at the `mkWorker` ask/askFrom call sites in `src/planrun.js`:
planner (draft, redraft, replan; phase `plan`) = on; run scout = off; step attempt 1 = off; step attempt 2 and later = on; close-fix (`fix`) = on. The job's tick makes
every one of those on. The mode goes out as bare-agent's per-call `thinkingMode` through `thinkingCallOptions` (the same support-aware mechanism drafting uses: a
model bare-agent measured as not switchable, a test double or a clipipe/native session is sent nothing). A step or fix iteration that is not a whole number >= 1
throws (operator error, never a guess). Each call writes the spine record `thinking-decision {phase, iteration, mode}` BEFORE it is made (one per call, a transport
or rate-limit retry inside it carries the same options), and, once the call returns, `thinking-status {phase, iteration, mode, thinkingStatus}` with bare-agent's own
verdict (`applied` / `unsupported` / `ignored` / `unknown`; absent when nothing was sent). Measured only on DeepSeek deepseek-flash (n=4 per arm); other shapes report
through `thinkingStatus`, and are not claimed. The close, budgets and caps are untouched.

**Thinking shown in the panel (PRD v1.106 Part 3).** The Audit tab says the thinking each worker call was SENT, read by `replayRun` from the run's own `thinking-decision` / `thinking-status`
records (`thinkingWordsFrom`, `src/thinking.js`), never guessed: each attempt line reads `attempt 2 [glyph] · thinking on` (the decision whose seq lies in that attempt's window), and a part with one
call (plan, scout, replan, a one-attempt step) carries it on its header line (`part.thinking`). The words are drafting's own (`thinkingRowText`): `thinking on` / `thinking off`, and
`thinking on (this model can't change it)` / `thinking on (the model thought anyway)` / `thinking off (not confirmed)` when bare-agent was not sure. An attempt whose own call recorded nothing (the fix loop's
opening precheck) and every part of a run from before the records show no thinking word. `GET /api/runs/:runid/job` adds `thinking` (`thinkingJobText(tick, recorded)`: `on retries`, or `always on` when
the signed spec carries the tick (an unreadable tick counts as not ticked), but `—` for a run whose spine holds no `thinking-decision`, never a guess from the tick) for EVERY run; the Job tab draws it as the `Thinking` row, beside Model on one row like the caps. The page types none of these words. The Job tab's "AI's summary" (`GET /api/runs/:id/job` plan `goal`) is only the sentence the person confirmed: for a rubric job (`RUBRIC_GOAL_HEAD`) `confirmedGoalOf` reads it out of the worker brief, none when the brief has no such line; a code job's goal is unchanged.

**Fix tries in the panel's Audit grid (PRD v1.119).** `replayRun`'s fix part (`parts[].kind === 'fix'`) carries, on each `attempts[]` entry, three fields read from the spine, nothing computed: `source` (`'outer-close'` for the opening close, `'iteration'` for a fix try), `reasons` (the failing stage's own output lines from the close record's `gap`, the `close stage "X" failed:` header line removed, each line as the spine holds it, so still carrying its `close: ` prefix; `[]` when the try passed or no close ended it) and `stop` (`null` when a close ended the try; else `{by: 'escalation'|'run-end', what: <the escalation category or the run-end outcome>, detail: <the escalation's detail, e.g. 'socket hang up'>|null}`: a try that has no verdict). The panel server words them for the page: `attempt.reasons` with only the `close: ` prefix (and, on the first line, the failing stage's name) cut, so a file path stays (a step's reasons are cut further and drop it), and `attempt.noVerdict` (`provider dropped (<detail>), no check ran`, `you stopped it, no check ran`, `died, no check ran`, else `cut off before its checks ran`). `GET /api/runs/:runid/rounds?part=&attempt=` also serves a step's cut-off try as `attempt = <graded tries> + 1` (its `check` is `null`).


**D5 — the mandatory guards are SHOWN and FIXED, and the battery keys off the VERDICT
CLASS** (PRD v1.57 §2 — what a battery is FOR is the class of dishonesty that class of
verdict admits). `CLASS_BATTERIES` is the attachment point (structure, un-removability,
which slot is the model's); the tool-specific CONTENTS — which suppression patterns, which
extensions — resolve at COMPOSITION from the language the declaration names. The green
battery injects `changed-from-seed`
and `no-suppressions` FULLY PARAMETERISED (`classGuards({ verdictType, lang })`, which
THROWS rather than ever hand back an empty battery for a known class and language); the
model fills nothing: the one
slot (the target prefixes) is the signed write fence, set by CODE from it (F389; the model's own value there is overwritten), and the model cannot change, drop, rename, re-kind or NARROW the guards —
`validateDeclaration` reds `guard-weakened` on any of it, including on an added `scope` that
would shrink what the suppression scan covers. `genreEnv(lang, { sourcePrefixes })` is the
same idea for environment: `MYPYPATH` on a Python patient is a fact no user can supply and
no model found, it moves no seed number, and a declaration that authors it itself reds
`genre-owned-env`.

**The kind catalogue** (`KIND_CATALOGUE`, and it IS the whole vocabulary): `command-exit`,
`count-not-worse`, `pattern-absent-in-diff`, `files-changed`, `human-confirms` and
`rubric-step` are all live — `LOCKED_KINDS` is EMPTY today; `harness-loop` (TESTGEN) is ABSENT
from v1 entirely (an unknown-kind typo, never counted demand). The locked-kind machinery is
unchanged and is what a future entry arrives on: in tool mode a locked kind is INEXPRESSIBLE —
the schema carries one branch per live kind — so that demand arrives through the interview
layer instead (`refuseLockedKind(kind)`), whose "named but locked" wording is currently
unreachable for exactly the reason above.

**`judged-floor` is gone** (2026-11-14, hamr: "i don't need old runs in anything"). The kind, its runner, the locate call, the rulebook, `decide`, the calibration set's shape (`closeDecl.calibration`) and `RETIRED_KINDS` are deleted (BREAKING: the judge rulebook and its id list, the locate call, `decide`, the calibration validators and size, and the judged attempt and path ceilings are no longer exported; the CHANGELOG names each). A signed spec that carries a `judged-floor` stage or a PASS/FAIL job-line rule refuses in plain words ("draft it fresh") through `oldJobWords(spec)` (`src/job.js`), at the panel's Reuse (and so a scheduled fire), at `bareloop run <bundle>` and at `run-u --spec`. Old runs are not repaired.

**`human-confirms` is the one kind that measures NOTHING** (N4 slice 1). Its whole parameter
surface is `ask` — the plain question the signer answers — so it cannot spawn, cannot be
env-capable, and cannot be handed a second job. Four laws ride on it, all checked rather than
assumed: it is `offer: false` BY LAW (a declaration that offers one reds `human-stage-offered`,
and `declaredStages` stamps the law onto the stage the runner sees, so `checkMenu` can never
hand the agent `check-passes(<a person>)`); it must be the LAST stage
(`human-stage-not-last` — first-red-wins would otherwise silently delete every mechanical stage
behind it and empty the evidence package the person is owed); it is at-most-once (one signer,
one judge); and it SKIPS the seed-verdict read (ruling 8), with the skip recorded as a row
carrying `verdict: 'skipped'` rather than taken in silence.

**A human stage does not RUN — it PAUSES.** `StageResult.verdict` gains `pause` (and `skipped`),
`runDeclaredClose` reports `pause`/`pausedAt`, and the arbiter bridge translates it to the
distinct `HUMAN_PAUSE` verdict — never `satisfied`, never `needs_revision`, and never a
`CLOSE_FAULTS` word (a fault says the close could not render a verdict; a pause says it is not
FINISHED rendering one). With the signer's ruling in hand (`ctx.humanRuling`, carried by the
runner and never authored) the same stage renders what the person said: `accept` is a green a
PERSON judged, `rerun` is a red whose gap is their own words. `normalizeHumanRuling` is the
library half of the gate — `null` is the pause path, a fourth door is refused, and a `rerun`
with empty or whitespace-only text is refused by name, because an empty gap re-runs the worker
as though nothing had been said.

**A red `count-not-worse` gap carries the LINES it counted, not only how many (F98).** Each
term's **KEPT** matched lines nest under that term's own breakdown row — the row that already
prints its `contributes +n`/`-n`, so a line's arithmetic role travels with it. Kept means the
lines that survived the scope filter and were actually read by the aggregate (a `first` term
echoes only the line that produced its value), which is to say the ones the count is made of.
A scope-DROPPED line is never among them (it was never counted, so naming it would aim the
worker outside its own population, F84's one-population law), duplicates collapse within a
term (a line feeding two terms plays two roles and appears under each), and the value is
still computed from the parsed values and never from this list.
They ride the **existing** gap channel and invent none: the declared stage's `gapKeep` prefix
on every line (Layer R's `redKeep` is DERIVED from that prefix), the same `GAP_LINE_CAP`, and
the same announced trim on overflow — so a consumer parsing the gap sees more lines under the
same shape, never a new one. `parseValue` returns them as `matched` alongside `value`,
per-term, index-aligned with the breakdown. The
licence is the one `pattern-absent-in-diff` already runs under: the instrument NAMED these
lines, and echoing what it named is not the barred move of naming a culprit it never
reported. **Nothing here can flip a signed spec hash** — the verdict logic, the baselines,
the counting, the `closeDecl` schema and `detail` are untouched; only what the executor TELLS
the worker changed.

**The three gates, and the signature (D9).** Nothing LLM-judges a close.
1. `validateCloseDecl(closeDecl, { verdictType, ... })` — schema, kinds, params, the F84
   one-population law, F49's static nested-quantifier reject, the D5 guard equality, the
   class ceiling, and the listing rule (a declared path SELECTS from the seed tree or it
   does not exist). `verdictType` is REQUIRED and has no default: the guard battery hangs
   off it, and a validator with no class in hand reds `class-absent` rather than reporting
   a declaration it never checked D5 against.
2. the CLOSE PRECHECK — every stage runs against the real patient. A stage that cannot run
   is `broken-close`: a CASUALTY, never a red.
3. the SEED-VERDICT READ — every stage, offered or not, at the seed. Which are RED (that is
   the work) and which are GREEN (those are the guards) is handed back for the user to read.
   **A close with no WORK stage red at seed is refused decision-ready** — it grades nothing,
   and an instrument that scans nothing reads clean exactly like one that measures correctly.

**KNOWN LIMIT: gate 1 does not check a parser's FORMAT, and never will (F94, ruled WON'T-BUILD
2026-08-13, PRD v1.63 §1).** A declaration can name the right stage, over the right population,
with the right aggregate, and carry a `lineMatch` for a shape the tool never prints. Detecting
that at draft time needs stage → tool attribution, and `npm run typecheck` defeats it
mechanically: the declared command names npm, what prints is `tsc`, and the mapping lives in a
`package.json` the validator does not read. A detector that resolved some spellings and passed
the rest would read as coverage while being blind exactly where patients differ. **Gates 2 and 3
are the instrument for this class, and they work** — a term matching nothing over a non-empty
population reads unknown-not-zero (F6/F45/F93), so the seed-verdict read refuses it at $0 before
a signature, which is how the real case was caught. Formats are checked by RUNNING the tool,
never by reading a string. The complementary defence is upstream of the gate: for the tools the
genre owns facts about, `genreInstruments` hands the author the measured pattern (with its real
captured line) instead of asking, so fewer declarations reach gate 1 carrying an invented format
at all. Reopens only if a wrong-format parser ever reaches a SIGNED close.

Then the human signs `specHash`, unchanged: the approvals array and the human's word are
the arbiter relocating to the user, not disappearing. **Re-authoring is a spec edit (D6)** —
a different declaration is different bytes, a different resolved hash, and a new signature.
The guards are stored ENUMERATED and every short-form parser is expanded, so no
omittable-with-a-default field can change what runs without changing what was signed.

**A signing surface must show the GOAL and the judged stages as one reading (F87).** The
goal has to state everything the close will judge, and **nothing derives one from the other
or checks them against each other** — the only derivation runs close-stages → check menu, one
hop, one direction. So the sole defence against an unstated stage is that the person signing
reads both halves at once, and any surface you build around `prepareSigning` inherits that
obligation. Both reference runners now do it: `src/userrun.js --approve` (lifted out of
`scripts/run-u.mjs` by PANEL-BUILD.md P0) names every close
stage (name + kind) under the goal — for **BOTH spec forms**, through `closeStagesOf`, since
gating that block on `closeDecl` reached exactly one of the eleven shipped specs and left the
other ten (command `close[]`) showing the goal with no stages under it, which is the same
half-reading in the guard against it (F100); a command stage prints `[command]` and NOT the
catalogue kind name it does not carry — and `src/authorrun.js` (lifted out of
`scripts/run-author.mjs`) prints the goal above the
declaration via `declarationLines(spec)` in `src/authorreadout.js` (lifted out of
`scripts/author-readout.mjs` — no adapter script remains for that one, it moved whole),
rendered from the
**RESOLVED** spec — the bytes that get hashed, never the draft and never the authored half
alone. An absent goal renders as absent rather than as a bare label. This is a READING, not a
validator: nothing compares the goal to the declaration, because deriving one from the other
is exactly what F87 forbids.

**The path an adopter actually drives is TWO scripts, and the first one spends nothing.**
`runInterview` is a pure function over answers with no prompt loop in it, so until
`scripts/run-interview.mjs` existed the only way in was to hand-write an `answers.json` and a
spec draft — precisely the SWE tax this product refuses. That script is the half that ASKS
(`--verdict <class> --provider <anthropic-api|openai-api|gemini-api|clipipe-subscription>
--out <outdir> [--budget <usd>] [--base-url <url>]`), and it is deliberately GLUE: **it
calls no provider at all**, so a whole interview costs $0 and no model ever sees it. `--provider`
is REQUIRED with NO default — bareloop is LLM-agnostic, and defaulting it would silently re-lock
every interview onto one vendor; missing or empty dies loud, at the door, naming the same menu
`src/job.js`'s own validator admits. It is written into the draft's `provider` field, so
`src/authorrun.js` (lifted out of `scripts/run-author.mjs` by PANEL-BUILD.md P0) needs no flag of its own — it resolves whatever the interview wrote
down.

`--base-url` is OPTIONAL with NO default (PRD item 33 close-out — L17 named the provider but
never admitted the endpoint): a provider name's table entry (`src/providers.js`) can be reached
through an OpenAI-compatible gateway other than its own default host — DeepSeek, today's one
secondary, is reached as `--provider openai-api --base-url <the endpoint>`; `--model <id>` names the Settings line the job runs on and lands in the draft's `model`. Absent,
the draft carries NO `baseUrl` field at all (never `null`, never `''`) and every provider
constructor defaults its own endpoint. When given, it lands in the draft's `baseUrl` field
beside `provider` and passes through the SAME `validateJob` pass every other field takes below,
at $0: `http://` to a public host, an embedded `user:pass@`, or an unparseable string reds there,
before anything is written. The key is the Settings ROW's variable that carries the model line — the hand-off names it.

**Source and Destination are the interview's own FIRST TWO QUESTIONS, and they REPLACE
`--patient`** (PRD item 33 M3, ruling 2, `docs/product/ITEM33-BUILD.md`). Source — "a local
folder, subfolder or file, or one URL the machine can reach" — is asked first and checked
against the machine ($0) the moment it is typed; language is then detected from it the same
way it always was (below), never asked. Destination is asked second, and its SHAPE depends on
what Source turned out to be (the SAME rule `prepareSource` itself uses to route this,
`looksLikeRepoSource`, `src/source.js` — never a second, hand-typed copy of it): for a REPO
source (a local directory whose nearest ancestor, walking up, carries a `.git` directory —
Source itself or one it sits inside), Destination IS the write fence — the
question this interview used to ask separately, later, as "The FENCE"; that later question is
GONE, and `draft.writeScope` is parsed straight out of the Destination answer. For every other
kind (a plain folder, a single file, or a URL), Destination is an absolute DIRECTORY, re-asked
in a loop (via `proveDestination`) until it is one the machine can actually write into. Either
**One Destination:** its single home is `source.json`'s `destination` (every job kind has it). A Destination answer in the panel (Yes or typed) rewrites that record first, atomically; the card, the Job tab, the Reuse prefill, the schedule words, the review report landing and the signed repo-job fence (`writeScope`) are all read or built from it, and nothing shows `writeScope` as Destination (a review job keeps its `output/` fence, its Destination is the report folder). An old run keeps the record it was made with.
way, the moment both are answered the script calls `prepareSource({source, into, destination})`
itself — the SAME $0 freeze `scripts/prep-source.mjs` performs, under a fresh `into` scratch
root nested inside `--out` — and everything downstream (the class's own questions, the job
spec's `description`, and the `--source` handed to `run-author.mjs`) reads the PREPARED COPY,
never the original Source again (patients are copies, always). A Source one level inside a
repo — a subfolder with no `.git` of its own — IS a repo source, routed to the whole repo's
tracked files by the nearest-ancestor walk `nearestGitAncestor` shares with `prepareSource`
(ruling 2 addendum, 2026-09-13; see the repo-source section below for the full rule and the
untracked-subfolder refusal). A
non-repo source gets Source and Destination proven and frozen and then, since PRD item 33 M3
piece 4 step S6 (D5 = A), the FORM CONTINUES — the class's own questions, job name, budget and
wall are all still asked, and the draft is still written, with no `writeScope` field
(`PLAIN_FOLDER_DEFERRED_FIELDS`, `src/authorjob.js` — Destination there is an output directory,
never a fence). The honest named stop (bareloop's check catalogue is code-genre only today,
ruling 7 → M4) no longer lands HERE — it moves to `run-author.mjs`, which now gives it
IMMEDIATELY, at $0 (D5 amended 2026-09-21, F191: no scout and no confirm turn either — a plain
folder has no code language, so the confirm turn's own code-derived protections cannot be
computed for one; see the run-author.mjs section below). Everything load-bearing in it is
borrowed rather than respelled —
the QUESTIONS are the library's frozen sets (`questionsFor` / `requiredAnswersFor`), printed as
handed over and never re-worded, re-ordered or re-numbered by the script; the REFUSALS are
`runInterview`'s; the SCRUB is `redactSecrets` at capture AND again at the library's own ingest,
so no keystroke reaches stdout or disk by a route that skips the one inventory; and the spec
draft is checked by the SAME `validateJob` that will judge it after the paid call, with the
authored half's expected reds filtered off `AUTHORED_SPEC_FIELDS` by name. A typo'd slug or an
under-floor wall therefore costs $0 rather than a scout plus a model call.

A LOCKED class refuses BEFORE a single question is asked: the script hands `runInterview` an
empty answer set, prints the counted `request-red` verbatim, and stops — nothing is asked and
nothing is written, because asking a class's questions for a job nothing here can close is an
interview at the wrong price. On success it writes exactly TWO files into `--out`:
`answers.json`, which is the LIBRARY's redacted reading of the answers (`iv.answers`) and never
the raw keystrokes; and `specdraft.json`, which is the OPERATOR's half ONLY — no `close`, no
`closeDecl`, no `verdictType`, because those three ARE `AUTHORED_SPEC_FIELDS` and `assembleSpec`
refuses a draft carrying any of them rather than merging over it. `tools` is deliberately
OMITTED from the draft too (MED-1: an omitted menu hashes as the concrete current `TOOL_MENU`,
which pins WHICH menu was signed; naming today's list would freeze it into the operator's half).
An interview that never finishes writes NOTHING: a half-collected answer set that looks finished
is the failure nobody sees.

**Two ceilings, two names, never pooled on screen or anywhere else.** `--budget` is the
AUTHORING ceiling — what the authoring call may spend — parsed by the same `parseCeiling` rule
`run-author.mjs` parses it with: absent is UNBOUNDED and ANNOUNCED before anything spends,
malformed is an ERROR rather than a silent fallback, and zero or negative is rejected on the
same rule. `budgetUsd` is the JOB's budget, asked separately and signed into the spec. The
interview stores neither: the ceiling is handed straight to the child, which is the process that
spends it.

**It ends by OFFERING the paid step, and the offer's default is NO.** `run-author.mjs` is a
DIFFERENT PROCESS under its own ceiling; the interview prints its exact command line (with
`--budget` propagated only when one was given, and a note when the CHOSEN row's own key — the
variable named by the Settings row that carries the model line, resolved through the same rows
`run-author.mjs` and `run-u.mjs` share — is unset in this shell, OR set but MALFORMED: F181 — a
value carrying a line break/control character/stray whitespace (a two-line secret-store entry,
e.g.) reads a distinct reason via `apiKeyProblem` (`src/providers.js`), never the value)
before asking `Run it now? [y/N]`, so declining still leaves a command to paste and two files
already on disk. Only an explicit yes spends — the answer that costs nothing is the one you get
by saying nothing, the same lean the pause's doors take. On a yes it releases stdin before
spawning (two readers on one terminal is a keystroke landing in whichever happens to be
listening) and then propagates the CHILD's exit status rather than flattening a refusal there
into a success one process up.

**Both scripts speak exit codes, and an adopter wrapping them in CI reads them:**

- `run-interview.mjs` — **0** the interview finished (and, when it spawned the paid step, that
  step's own status is what you get, never a flattened 0); **1** a REFUSAL — a locked class, a
  language-unsupported Source, a non-repo Source's honest M4 stop, the library's own reds over
  the answers, a Source/Destination `prepareSource`/`proveDestination` refusal, or a spec draft
  that does not validate; **2** operator/config — usage, a present `--patient` or `--lang` (both
  removed), a nonexistent Source, a malformed `--budget`, stdin ending mid-interview, or a child
  that could not be started; **3** a LEAK that `scanSecrets` found in a file it had just written
  (count and path only — echoing the matched string is the same leak, one hop on). An
  **ambiguous-language Source no longer dies here** (PRD item 33 M3 piece 4, step S5): this
  script stays PROVIDER-FREE (D1), so it says which two manifests it saw and continues the form
  with a placeholder `LANG` — the confirm turn (`run-author.mjs`, below) asks the person which
  one interactively, before the scout (D7), and that pick — not this placeholder — is what lands
  in `closeDecl.lang`. The interview also asks **no goal question** any more (ruling 5's 2026-
  09-13 addendum, D2 = option B): the confirm turn drafts the signed goal sentence from the
  Goal/Success answers and the person confirms or fixes it there; `specdraft.json` carries no
  `goal` field at all (`CONFIRM_AUTHORED_FIELDS`, `src/authorjob.js` — the `$0` validator pass
  filters its reds the same way it already filters `AUTHORED_SPEC_FIELDS`'s).
- `run-author.mjs` — **1** a refusal or a failed gate (this now includes the confirm turn's own
  `confirm-abandoned`/`confirm-restart` stops — input ended, or the person chose to start over,
  both counted through the same generic "not-authored" branch every other authoring refusal
  uses, and `source-deps-missing` — the prepared copy's `package.json` lists dependencies with
  no `node_modules`, refused at $0 before the scout and before the provider/key are even
  checked, naming the exact install command); **2** operator/config; **3** a leak; **4** a
  CRASH inside the paid span. **3
  deliberately OVERRIDES a 4**: a secret sitting in a written file is the harder line of the
  two, and the crash keeps both of its own louder channels — the whole error on stderr and its
  own `author-crash` spine record. **This script is now interactive** (step S4): the confirm
  turn (`runConfirmTurn`, `src/authorflow.js`) asks, over a readline `ask` seam bound to stdin,
  who wrote what and lets the person confirm the plan, fix it (up to 2 rounds), type the goal
  themselves, or start over — everything else (the survey, the declaration loop, D9's gates)
  stays unattended. `rl.close()` runs in a `finally` around the whole paid span. **A plain-folder
  Source (step S6, D5 amended 2026-09-21, F191) gets NO scout AND NO confirm turn.** D5
  originally ran the confirm turn over a $0, no-git directory listing of the frozen tree first,
  THEN gave the honest "no checks yet" stop (`request-red`/`non-code-source`) once a plan was
  confirmed. Live run `mu4hc7sp` crashed inside that confirm turn instead: `confirmProtections`
  calls `classGuards` (`src/authoring.js`), which is keyed by CODE LANGUAGE and throws on a
  plain folder's `lang: 'none-detected'` — a plain folder has no language, so the confirm turn
  cannot honestly show real, code-derived protections for one, and now never runs one. The stop
  fires immediately after `author-start`, at $0, no scout, no confirm turn, no model call — the
  spine is exactly `author-start` → `author-end{outcome:'not-authored', stop:'non-code-source'}`.

**The protections a person is shown in the confirm turn come from CODE, never the model**
(fix #1, live run mu0voeo4, 2026-09-14 — a run once showed a model-invented "behavior-
preservation guard" no kind in the catalogue can check). The model is no longer even asked
for `protections`: the confirm tool's schema dropped the field. What the menu displays and
what lands in `accepted.protections`/`confirmedBlock` is rendered by `confirmProtections`
(`src/authorflow.js`) from the SAME guards `classGuards` (`src/authoring.js`) will actually
compose, each through a frozen plain-English line in `GUARD_DESCRIPTIONS` — beside
`CONFIRM_MENU` — plus the write fence when one is set (a rubric job whose signed list holds the guard rows says them there, as `$ [default]` rows, so only the fence stays here); a guard with no line there throws
rather than showing a blank description. The model instead returns `notChecked`: anything
the person asked for that no listed check can verify, in the person's own words, never
silently dropped. It is shown under its own heading in the menu (`src/authorrun.js`, lifted
out of `scripts/run-author.mjs` by PANEL-BUILD.md P0)
and threaded through to `accepted.notChecked` and `confirmedBlock`'s own "THE PERSON ASKED
FOR THESE, BUT NOTHING CHECKS THEM" section for the composer.

**The model drafting `notChecked` is now shown the SAME code-derived protections list before
it drafts** (F183, ruling A, 2026-09-16 — live runs `mu2bjmed` and `mu2qmept` both had the
model falsely claim an already-enforced guard or the write fence was missing, because it was
never told what was actually enforced). `confirmProtections`'s output is computed once, before
the paid round loop, and threaded into `confirmPrompt`'s model-facing prompt as an "ALREADY
COVERED" block; `CONFIRM_SYSTEM` orders the model to check that list before naming anything in
`notChecked`. The model still authors `notChecked` freely — this never makes the list
deterministic, and it is still never a hand-typed second spelling of the guards. Not yet
proven live.

**`accepted.openQuestions` is the model's OWN honest `questions`, from the plan being
ACCEPTED** (F175, fixed 2026-09-14) — never a prior, superseded round's, and never limited to
a person's typed "fix" text as it used to be. On the round-2 "fix" terminal path (D3: there is
no 3rd call) the model's own questions come first, then the person's still-pending fix text.
Shown to the composer by `confirmedBlock` ("state these in your notes, never decide them
silently") and at the terminal signing readout (`openQuestionLines`, `src/authorreadout.js` —
lifted out of `scripts/author-readout.mjs` by PANEL-BUILD.md P0; no adapter script remains
for that one, it moved whole).
**Not fully closed:** the confirm menu still lets a person pick "Confirm" without being forced
to resolve a raised question first — only the silent-drop-from-the-signed-record half of F175
is fixed; the menu-bypass half stays open.

**A crash inside the paid span leaves a BODY.** The fallible span — from just after
`author-start` to the end of the main flow — sits in ONE try/catch that RETRIES NOTHING and
SWALLOWS NOTHING. The operator's copy goes first and verbatim (it must not depend on the two
writes below it succeeding), then the spine gets `author-crash` via `crashRecord`: `name`,
`message` and `code` through `redactSecrets`, the STACK through `scrubRaw` — the ONE persist
boundary, the same `SECRET_PATTERNS` inventory, bounded with the bound announcing its own size —
plus `author-end {outcome: 'crashed'}`, because `author-end` is the one record that says a run
stopped AT ALL and a crash omitting it leaves a spine that reads as still-running. The spine
write is itself guarded and its failure said out loud (F70: a crash handler that crashes
destroys the report it was built to make). Nothing ABOVE the try is inside it, deliberately —
the argv and config `die()` paths run before the spine file exists, so they stop loud on stderr
and 2 instead. **Latent, not live:** nothing reads the author spine today, and the nearest
reader (`classifyIncidents`, `src/ledger.js`) keys on types neither record uses, so both fall
through every branch UNCOUNTED — the fail-safe direction, uncounted rather than miscounted.

**Refusals are COUNTED (D13).** `refusalEvents(refusal)` returns the spine events: a
`job-red` carrying `{ code: 'request-red', verb, lib: 'bareloop' }` — the `lib` stamped at
the EMIT SITE, so `classifyIncidents` files it against bareloop's own catalogue and its
`suggestedAsk` reads `bareloop: …` rather than seeding an upstream ask — plus one
decision-ready `escalation` under `close-unauthorable`, which is in the ledger's excluded
set precisely because the demand is already counted once. A refusal that is a STOP rather
than demand (a broken instrument, a close with nothing to do) emits the escalation ALONE.
**Known limit, stated:** v1's derivation cannot tell `soft-green` from an off-menu verdict
class and does not try — both refuse under one verb (`non-green-verdict`), because naming
which locked class a job belongs to would be a guess about prose.

**At run time** the declared close is executed by the kind executor, never compiled down to
shell (that would turn owned kinds back into authored strings — the exact thing D3 makes
inexpressible). `runPlan` picks the executor from which field the signed spec carries and
everything downstream is the same code: first-red-wins, the `CLOSE_FAULTS` forbidden zone
(routed by a TYPED fault, so a timeout still offers "raise the close timeout"), the same
`close stage "<name>" failed:` gap header the trend reader parses, the same scrub at the
emission boundary, and the check menu still derived from stage names one hop. The seed is
READ at run start (`seedAtHead`) and recorded on a `close-decl` spine event together with
the grounded re-validation's result. Direct executor access: `runDeclaredStages(stages,
redact, { cwd, seedRef, timeoutMs })` returns `runClose`'s verdict shape **plus one added
field, `notes`** — the DIAGNOSTIC channel, per stage and on the summary, ABSENT when empty
(never `''`). M1's kinds announce some things whichever way a stage lands (a declared env var
that was dropped, the scope filter's own arithmetic), and a RED carries those out inside its
`gap` while a GREEN and an instrument stop had nowhere to put them — checking the GREENS is
doctrine, and an audit trail that only survives a red cannot do it. It is deliberately NOT
`gap`: every consumer guards with `if (gap)`, so a green carrying one would read as
revision-worthy and a stop carrying one would look like a verdict it never rendered. **Nothing
routes on it, nothing bounds on it, and no verdict moves because of it** — it rides the records
that already spread the whole verdict (`close-precheck`, `outer-close`, ralph's
`close-verdict`). `runDeclaredClose`
and `seedRead` are the kind executor's own two entries (`runDeclaredClose` is named apart
from ralph's shipped `runClose` because one runs a DECLARATION and the other an argv);
`closeStagesOf(job)` is the ONE staging every close consumer reads, widened to both fields.

### `snapshotScope(dir, scope)` / `evalExits(exits, { dir, snapshot?, runCheck? })` — `src/exits.js`

The shell's own fixed code for the closed exit menu — nothing here executes
agent-authored text. `snapshotScope` hashes every file under a scope prefix (the
"before" side of `tree-changed`; a missing dir snapshots empty; a scope whose prefix names a single
regular FILE — a file-valued `writeScope` becomes `src/x.js/**` — snapshots that one file, keyed by the
prefix, F212: a readdir on a file used to read as an empty tree forever). `evalExits` is AND-only
and never short-circuits — the result names EVERY failing wall (`{ pass, results }`,
each result `{ type, pass, detail?, fault? }`). `tree-changed` reads OUTCOME (bytes vs
the snapshot): an identical re-write is NOT a change (F43) and git status is never
consulted (F45). A single-file scope's pass detail names the file (`src/x.js changed`); a folder scope keeps
`N file(s) changed under <scope>`. `artifact-written` rejects zero-byte files. `check-passes` delegates
through the `runCheck` seam (the runner wires runClose); an unwired or crashed seam
fails CLOSED with `fault` carrying a runClose verdict name — an instrument fault
escalates through `CLOSE_FAULTS`, never masquerades as worker feedback. Failing details are
mostly counts and names — with one exception that matters: `json-valid` embeds `JSON.parse`'s
own message, and V8 quotes a window of the SOURCE inside it, so that detail can carry file
bytes the worker chose. The plan runner redacts EVERY detail (`scrub`/`SECRET_PATTERNS`, the
ONE inventory) at the emission boundary, before anything rides the append-only spine. The
module itself does not scrub: a direct `evalExits` caller wiring results into its own log
must apply its own redaction.

A `check-passes` detail is sliced at `CHECK_GAP_MAX` (12,000 chars) — a defensive backstop
above the close path's own `boundGap` envelope, not a second trim of it: a normally-bounded
gap passes through intact and only a seam that returned something unbounded is ever cut. The
constant is now `export`ed from `src/exits.js` so the replan brief's own backstop imports it
rather than respelling it (two spellings would drift on the one property that matters —
whether the `not ok`/`FAILED` names survive). **It is NOT part of the adopter surface:** the
package `exports` map admits only `"."`, and `src/index.js` re-exports `snapshotScope` and
`evalExits` from this module and nothing else, so `CHECK_GAP_MAX` and `boundGap` are internal
by construction and a deep import cannot reach them. They are named here to explain the
behaviour you WILL see in a detail string, not as API to call.

### `jobSpecHash(job)` / `checkApproval(job, approvals)` — `src/job.js`

The pure half of **human-signs-always**: an agent may draft a job spec, but no job runs
until a human approves that exact version. `jobSpecHash` is sha256 over canonical JSON
(key-order independent) of the **RESOLVED** spec (MED-1): an omitted `tools` is filled in
with the concrete current `TOOL_MENU` before canonicalization, because that is the ceiling
`plan.js` and `planrun.js` actually read. So any SEMANTIC edit changes the hash and an
edited spec is unapproved by construction — but not every BYTE edit: writing today's full
menu into a spec that omitted `tools` is hash-NEUTRAL, since the two spell the same
ceiling. The direction that matters bites instead — a `TOOL_MENU` WIDENING (a library
upgrade) flips the hash of an omitted-`tools` spec whose bytes never moved, straight into
the refuse-until-reapproved machinery. That is the point: the signature pins WHICH menu it
covers, so an already-signed ceiling can never grow unsigned. A spec that named its own
`tools` hashes exactly as before. **BREAKING** for an approval held against an
omitted-`tools` spec: it re-signs once. `checkApproval(job, approvals)` is a pure predicate
over `{ specHash, signer, ts }` records, canonicalizing the SAME resolved form (a gate
reading a different form than the mint would unapprove every omitted-`tools` spec); the
approval record lives OUTSIDE the document it signs and is shell/human territory, never
agent-writable. The N2 runner enforces it.
Reserved spine vocabulary (V7, machinery-free until job #1 surfaces one):
`coordination-red` — a failure between units (scope contention, step order, store
races), never to be folded into worker/interpreter reds.

### `runJob(spec, { approvals, workdir, provider, nativeProvider?, providerFor?, rates?, emit, capRuns?, strikeLimit?, shellCapUsd?, closeTimeoutMs?, closeDir?, layerRoot?, readShim?, scout?, bridge?, draftSpentUsd?, draftSpendComplete?, priorSpentUsd?, priorSpendComplete?, priorWallMs?, resumeSeed?, resumeGrades?, resumeReplans?, resumeBranch?, humanRuling?, heldRuling?, reviewDoor?, doorRerun?, resumable? })` → outcome — `src/run.js`

**`draftSpentUsd` (hamr's ruling 2026-09-28, "one cap covers drafting + run") — money the
AUTHORING pipeline already spent on this job before it was signed.** Shrinks THIS run's own
enforced ceiling (the one place the arithmetic lives: `remainingUsd() => Math.min(shellCapUsd,
job.budgetUsd - draftFoldUsd - spentUsd)`), never the signed `budgetUsd` itself. Deliberately
NOT `priorSpentUsd` — that key means "a previous attempt of this run died and folded its spend
forward," read by `src/replay.js`'s `resumed` flag off the key's bare presence; a drafting fold
must never make an ordinary first run read as a resume. Belted like `priorSpentUsd` (a
non-finite or negative value reads as 0). Rides onto `job-start` as its own field,
`draftSpentUsd`, only when > 0 — never inside `spentUsd`/`engagementSpentUsd`, which stay
run-only. `bareloop run-u --draft-spent-usd <n>` is the CLI door (validated: finite, ≥ 0, else
refused); `scripts/run-author.mjs` prints its own known drafting spend floor and the exact `run-u`
command including the flag; the panel's sign route passes the session's own tracked drafting
spend the same way. `src/replay.js`'s `moneyWithDraft(spendCore, draftSpentUsd, budgetUsd?, draftSpendComplete?)` is
the one shared display formatter: `"$3.71 ($0.81 drafting) of $5.00"`, unchanged
(`spendCore`/`spendCore of $cap`) when a run carries no drafting share. When
`draftSpendComplete === false` it reads `"at least $3.71 (at least $0.81 drafting) of $5.00"`
(the core is not double-prefixed if it is already a floor).

**`draftSpendComplete` (default `true`; hamr's ruling 2026-09-28, 2nd addendum) — was the
`draftSpentUsd` fold EXACT?** The authoring pipeline's metered-call list can go unpriced (F6)
and the unknown does not heal by folding forward, so a drafting figure that is only a floor
must say so. A NEW field beside `draftSpentUsd`, never a value inside `spendComplete` or
`priorSpendComplete` (those answer "is THIS run's own ledger exact"; merging them would let a
floor drafting spend read as an exact run). Read only when `draftSpentUsd` is emitted: rides
onto `job-start` as `draftSpendComplete` beside `draftSpentUsd` (only when the fold is > 0);
only an explicit `false` counts as incomplete — anything else, garbage included, reads `true`,
so an unreadable flag never manufactures a false floor. `src/replay.js` surfaces it as
`summary.draftSpendComplete` (`null` when no drafting fold; a job-start lacking the field reads
`true`) and feeds it to `moneyWithDraft`.

**`closeTimeoutMs` (PRD item 27/M3) is now OPTIONAL for every real caller.** Omit it (both
`src/cli.js`'s bundle runner and `src/userrun.js` — lifted out of `scripts/run-u.mjs` by
PANEL-BUILD.md P0 — do) and the run AUTOSETS the per-stage
close ceiling from a $0 seed timing pass, or reads the job spec's own signed override —
"guesstimate + loud sign + customer override", the same shape rates-passthrough already
uses (F113). Passing an explicit value here still wins outright over both (kept for
backward compatibility and test control) — see `resolveCloseTimeoutMs` further down.

**`closeDir` (PRD item 27/M3 Part B, optional but effectively required for any
hand-authored close that reads its own books)** — the close's own directory (pristine
copies, calibration thresholds, logs), outside the patient tree. `src/cli.js` sets it to
`<bundleDir>/runs/<runid>/close/`; `src/userrun.js` (lifted out of `scripts/run-u.mjs` by
PANEL-BUILD.md P0) sets it to its existing `spineDir`. A
close script whose source mentions `BARELOOP_CLOSE_DIR` and gets none here refuses the run
at $0 (`close-dir-required`, before any provider call) — see `checkCloseDirRequired` below.

The last seven are the RESUME fold and are documented under *Resuming a killed run* below; they
default to `0` / `true` / `0` / `null` / `[]` / `null` / `null`, so a fresh run passes none of them.
Three of them are folds of a bound the operator SIGNED (money, wall, replans) and one is a
readout seed (grades) — the distinction matters and is spelled out there.

`resumable` (default `true`, PRD item 27(c)/F130) says whether THIS runner supports
`--resume` at all — `run-u.mjs` leaves it at the default (byte-identical to before this
flag existed). The exported bundle CLI is no longer a second `runJob` caller (`bareloop run`
goes through `src/userrun.js`), so it leaves it at the default too and supports
`bareloop run <bundle> --resume <runid>`; the F130 `resumable: false` was retired with `doRun`.

The runner — the shell's top layer, and the ONE entry. It composes everything below it and
interprets nothing itself. Sequence: **approval gate** (human-signs-always — refuses an
unapproved spec before ANY provider call: `unapproved-spec`) → **primitive smoke** (litectx
known-answer round-trip before tokens: `smoke-red` — a silent degradation throws nothing) →
**the plan flow** (`runPlan`, below) under the ONE cumulative ledger, whose ceiling is
`min(job budget − spent, shell cap)`.

Outcomes: `green | already-green | escalated | unapproved-spec | job-red | smoke-red |
plan-red | check-red | close-red | close-unsupported | recipe-stale | branch-red | pricing-red |
provider-red | check-timeout | interpreter-red | cap-halt | wall-halt | stopped | step-stalled |
step-red:<id> | runner-drained`.

**`check-timeout` (F393, 2026-11-24).** A declared check that never finished inside the one check limit judged nothing, so the leg ends `check-timeout`, not `close-red`: its escalation keeps the category `close-timeout` and carries `limitMs` (the limit that bound it) and `ends: 'check-timeout'`. `closeFaultEnding` (`src/ralph.js`) is the ONE owner of what a close-fault verdict does to a leg; the five check sites (precheck, preflight, a step's exit check, the fix loop's close, the final close) read it and none branches on `timed-out` itself. It is on `CHECKPOINT_OUTCOMES`, resumable like `provider-red` (no spec edit, the hash is unchanged; the check runs again at the start of the resumed leg), and a Resume also reads the plan and work branch from the last leg that had one (`readResume`). The Run tab says it in `checkTimeoutWords` (`src/kinds.js`): "Your tests did not finish inside 30 minutes, so nothing was judged. Resume runs them again." A check that could not run, was killed or crashed keeps `close-red`.

**`runner-drained` (F140/PRD item 28(c))** is a distinct class from every outcome above: it is
NOT `runJob`'s own return value, it is a `beforeExit` backstop's terminal, emitted from outside
the normal control flow the instant node drains with no `job-end` at all — a provider promise
that never settled (BA-25's class; bare-agent 0.42.0 closed the known drop cases per F141, but
"an instrument fires on absence" stays a permanent class, not a fixed bug). It means: exits
non-zero, `spendComplete:false` always (a drained run's in-flight spend is unknowable — the
floor already banked is honest, an exact-looking total would not be, F6). **It is deliberately
NOT in the resumable/checkpoint set** (`CHECKPOINT_OUTCOMES`/`RESUMABLE_HALTS`, `src/reuse.js`)
— an unknown in-flight state, unlike a clean `cap-halt`/`wall-halt`/`provider-red`, is not a
known-safe resume point.

**`readShim` (default `false`) — the capped read seam, per ARM.** The value names which levers
run — the four arms of the frozen Phase 2 pre-registration:

| value | arm | cap + next-unseen-slice | pointer | diff on a changed re-read | G1 (`read-blind`) | persona line |
|---|---|---|---|---|---|---|
| `false` *(default)* | A0 | — | — | — | — | none |
| `'cap'` | A1 | ✓ | ✓ | — | ✓ | `READ_SHIM_STRATEGY` |
| `'diff'` | A2 | — | — | ✓ | — | `READ_SHIM_DIFF_STRATEGY` |
| `true` | A3 | ✓ | ✓ | ✓ | ✓ | `READ_SHIM_STRATEGY` |

Anything else **throws** (`readShimArm`) at `runJob`/`runPlan`/`validatePlan` before a token is
spent — a mis-spelled arm coerced by truthiness would run one treatment under another's label and
be invisible in the results afterwards.

A **capping arm against a signed ceiling that offers no `recall`/`get` also throws at that same
$0 door**, and for the same reason: G1 below requires the retrieval pair on any step granting
`read`, but a step cannot grant what `spec.tools` does not offer — so every draft would red
`read-blind` identically while the drafter was paid for each doomed cycle. The message names the
missing verbs and both exits (re-sign the spec with them, or run with the shim off). Like the arm
throw, it is an **operator param-guard `TypeError`, never a model-output red**: nothing the agent
authored is wrong when the operator asks for a shim the signature cannot satisfy. It narrows
nothing that works — the only configuration it rejects already failed 100% of the time, later and
for money. `RETRIEVAL_PAIR` is exported from `src/plan.js` so the rule and this pre-flight read one
spelling of which verbs count.

Under a CAPPING arm (A1/A3) the shim also answers a **stale `ctx_get` pointer**: the cap steers the
worker at `ctx_recall`/`ctx_get`, and `ctx_get` refuses a file that changed after indexing — the
normal case once the worker has edited it. Instead of nothing, the shim serves that pointer's
0-based inclusive line range read fresh from disk, capped the same way, under a trusted notice
saying the pointer was stale, that the range may now hold DIFFERENT code than the symbol asked
for, and that nothing was recorded as delivered. A vanished file or a range past the end is a
refusal result, never a throw. The serve never writes the delivery ledger, so it can never mint a
"you already hold it" pointer for bytes the read seam did not hand over. A0 and A2 do not wire it
and `ctx_get` behaves exactly as it always did.

`false` is the shipped behaviour and is byte-identical to a run without the flag, guards included;
`true` means exactly what it meant before the arms existed, so nothing written against the boolean
changed meaning. Where the CAP runs, `shell_read` delivers at most `READ_SHIM_CAP` (24KB) per call
with a trusted steer at `ctx_recall`/`ctx_get`; a re-read continues from where the last one
stopped, and once the worker holds the whole unchanged file a re-read returns a pointer instead of
the bytes (keyed on what was DELIVERED — a partly-seen file NEVER gets a pointer, which is the
measured correctness point); and `validatePlan` reds `read-blind` on any step granting `read`
without `recall` and `get`. Where only the DIFF runs, nothing is capped (a first read delivers
whole, whatever the size), an unchanged re-read re-delivers rather than pointing, and G1 does not
exist — G1 is the cap's compensation, and an arm that caps nothing has nothing to compensate for.
The ledger is per `ask()`, not per worker: every `ask()` builds a fresh transcript, so the ledger resets at the start of each one (F252; a later attempt's re-read gets the bytes, never a pointer for bytes its model never saw), while an `askFrom` continuation keeps the same transcript and its ledger. The run-level MEMORY-CACHE counts do not reset. On the native (clipipe) surface a CAPPING
arm replaces the CLI-display cap rather than stacking on it; a non-capping arm leaves that wrapper
installed *inside* the shim, so native never loses its bound. Default-flip pending a paid contrast;
see CHANGELOG for the replay numbers behind it.

**`scout` (default `true`) — the operator-only off switch** (`docs/logs/SCOUT-CONTRAST.md`),
threaded verbatim from `runJob` to `runPlan`. `false` on a FRESH run (no `resumeSeed`) skips the
read-only survey entirely — `scout-start`/`scout-result`/`scout-empty` never fire, and a single
`scout-skipped { reason: 'operator-off', meaning }` records it (a RECORD, never silence — the
resume skip's own rule). The planner then drafts from `(no scout notes)` exactly as it does today
when a scout returns an empty blob; nothing else observable changes. Precedence when both a
resumed leg and `scout:false` are in play: the resume skip fires first and wins its own reason
(`resumed`) — `operator-off` is only ever emitted on a fresh run. A non-boolean value **throws**
a `TypeError` at the same door as the `readShim` arm guard, before a token is spent. It is a probe
knob, not a product default — the spec names no scout, so the signed hash is unaffected — and
`scripts/run-u.mjs --scout on|off` (default `on`) is its runner-territory surface, modelled on
`--read-shim`: an unrecognised value exits 2 at argv, and every re-invocation the runner prints
carries `--scout off` when set, so a resume never silently drops the arm.

Every re-invocation the runner prints (the preview's approve line, resume, pause and reopen hints)
names the key variable the run really reads (the job's key row, not the provider shape's default
name) and carries `--registry <dir> --workflow <name>` whenever they were given, so a pasted command
never greens with no registry row (F207).

**`bareloop run-u --draft-spend-incomplete`** is a boolean presence-flag (no value) that sets
`runJob`'s `draftSpendComplete: false`, saying the `--draft-spent-usd` figure is a floor. It
has no guard against being passed without `--draft-spent-usd` — alone it is inert (nothing is
folded, so no `job-start` field is emitted). Every printed re-invocation tail carries it
alongside `--draft-spent-usd` (only when drafting spend > 0), so a resumed leg never turns the
floor back into an exact figure; `scripts/run-author.mjs` and the panel's sign route pass it when the
session's drafting spend was incomplete.

**`bareloop run-u --draft-spent-usd <n>`** (hamr's ruling 2026-09-28, "one cap covers drafting +
run") is the same runner-territory class: a non-finite or negative value exits 2 at argv, before
the approval gate — never coerced, since reading garbage as 0 would silently WIDEN the run's own
enforced ceiling and reading it as `Infinity` would silently narrow it into "no cap". The spec
names no drafting spend, so the signed `budgetUsd` is unaffected; this only shrinks THIS leg's
own enforced remainder (`job.budgetUsd - draftSpentUsd - spentUsd`). Every printed
resume/decide/door re-invocation carries `--draft-spent-usd` too, mirroring `--read-shim`'s own
tail — a resumed leg that dropped it would silently widen its ceiling back up. `scripts/run-author.mjs`
prints the exact `run-u` command including this flag, with its own known drafting spend (a floor,
never $0 on an unpriced call — F6). The panel's sign route (`src/panel/authorroutes.js`)
passes the same flag off the authoring session's own tracked spend.

**The review door's two checkpoint terminals (N4 slice 1, doors re-cut 2026-08-18)** are the
class's whole surface at this layer, and each is a CLEAN exit (`spendComplete` stays true —
only the two casualties floor). The pause terminal is a
decision-ready CHECKPOINT: the close reached a stage no machine can render, so the run stops
holding everything it has done, emits the evidence package (every mechanical stage's result, the
close's own `ask`, and the changed paths — bounded, trim announced), and the clock stops with
it. It is on `CHECKPOINT_OUTCOMES` (the canonical `resumableOutcomes` list, exported so an
exported bundle inherits one spelling), and `checkpointAgeGate` refuses one older than
`PAUSE_TTL_MS` (60 days) by NAMING the age and the TTL. The signer's own `pause` door mints
that SAME terminal, with `humanDecision: 'pause'` and an explicit `gap: null` on the record: no
fix loop, no worker round, nothing spent, the rerun allowance untouched, and the checkpoint left
exactly as it was. The decision-refusal terminal refuses a decision the run cannot act on — a
word that is not one of the three doors, a `rerun` with empty text, or a decision handed to a
close with no matching stage — before anything is spent. Neither demotes a bridge, and both are
excluded from the ledger's escalation counting.

There was a third terminal, for a `cancel` door that no longer exists (hamr,
2026-08-17: *"pause can resume — that would be more honest"*). Nothing mints it and no constant
exports it; the ledger still RECOGNISES the bare string so a spine written before the change
reads as governance rather than as a counted capability gap. An unresumed pause expiring under
the TTL is what cancel used to be.

Pass the signer's answer as `humanRuling: { decision, text? }` (`accept | rerun | pause`, the
enumerated `HUMAN_DECISIONS` set); it is spent once, at
the close readings up to the moment the fix loop opens, so the human's words become `post.gap`
through the SAME seam (same bound, same scrub) and the next machine-clean tree pauses for a
SECOND review rather than converting one sentence forever.

**A decision SURVIVES the halt that interrupts it** (F102). The run records the answer it was
handed (`human-decision` — the door, the words, the source) and, separately, what BOUGHT it
(`human-decision-spent` — a fix round, an accept that greened, a pause honoured). A decision with
no spend after it is still owed to the person, and `readResume` surfaces it as
`restart.pendingDecision` (`{decision, text, receivedAt, source}`). Hand that back as
**`heldRuling`** and the leg applies it directly — the ask is never re-rendered, and the spine
says the answer came from a record rather than from a person. F102's incident is what this is
for: a rerun that opened the fix loop, stopped with `iterationsUsed: 0`, and whose resume asked
the byte-identical question again. The two markers are deliberately not one: the fix loop
"spends" the ruling for THIS leg's close readings the moment it opens, while whether the person
must be asked AGAIN depends on work actually having been bought.

A leg handed BOTH a fresh `humanRuling` and a `heldRuling` is refused (the decision-refusal
terminal, naming the held decision) before anything costs anything: two answers to one question is
ambiguity, not a merge. `resolveHumanRuling(fresh, held)` is the exported seam that decides this
(and whether the leg is a fresh engagement, below), so a runner cannot admit what a run refuses.

`branch-red` is the WORK BRANCH refusing (below): the patient is not a git checkout, its
branch namespace has no free name, or a resume's recorded branch is gone. Zero tokens, and
never a fallback to working on the branch the run was handed. `provider-red` is a
model call that threw (a dropped or refused connection, an HTTP error such as 400 or 401,
any other error out of the call: nothing sorts them, so it is not proof of a network
fault; read the escalation's `detail`), or a scout or first-draft round the API cut off mid-generation
(`truncated:max_tokens`, BA-6 — before which it laundered into a clean finish, F25): no
verdict exists and the failed round's spend is only partly known (F6). A REPLAN answer cut
off at `max_tokens` is NOT provider-red (hamr 2026-10-16, F229): the half answer is never
validated, the redraft is told in plain words to answer shorter, and a second cut ends as
`plan-red` with an escalation `cause: 'truncated'` and the code-owned sentence "The replan
answer was cut off at its length limit, so no new plan came back." A STEP or FIX-loop
worker round cut at `max_tokens` is NOT provider-red (F122 "2A" half b, hamr 2026-10-05, fix
phase added by ruling A): it is a failed attempt — the round is booked, its output discarded,
an `attempt-bounded` record carries the reason `output cut at the token limit (max_tokens)`,
and the step's strike ladder (or the fix governor) applies as for any failed attempt. `cap-halt` is the wallet; `wall-halt` is the clock
(F64 — a timeout derived from the run's own deadline is a governance stop, never a transport
casualty). **`cap-halt` reaches you from the close-fix loop too, not only from a step:** the
shell spells exhaustion (strikes on a step, and — since v1.46 — strikes in the fix loop as
well, `capRuns` only while that loop's trend instrument is blind) and a money-gate halt with
the same category, so both the
step loop and the fix loop read the WALLET to tell them apart — a drained wallet is
`cap-halt` (the resume-to-cap checkpoint), exhaustion with money still on the table is
the designed `escalated` terminal ("the close is still red"). The fix worker's gate is built
with the wallet at its most drained, which is exactly where a money cut would otherwise
masquerade as a capability read (F45). A `cap-halt` from the wallet also emits the
decision-ready `money-halt` record described under the plan flow below — the kept verdict, the
trend and the three levers — so a consumer never has to reconstruct the stop from the outcome
name alone. `step-stalled` is the F66 stall fuse giving up: no
completed round for 5 minutes,
three times on one call — each stall silently abandons the hung call and reissues it
(self-heal first); only the third throws. Inside a step it is the THIRD replan trigger
(with `cap-halt` and `step-variance`); outside a step it escalates under its own name, never
laundered into `provider-red`, and carries `spendComplete:false` (an abandoned call may
already have been billed). **The reissue is wall-aware:** past the run's deadline the fuse does
not self-heal — self-heal is what a run does with time left — and it gives up as `wall-halt`,
not `step-stalled`, since a replan has nothing left to re-allocate. **A `step-stalled` run is
a CHECKPOINT, not a verdict** (hamr's ruling, 2026-08-13 — PRD v1.64 §1): it is resumable on
the reference runner alongside the two governance halts, the work on disk stands, and its
`spendComplete:false` carries forward as a floor. Every one of them is a
decision-ready escalation with a terminal `job-end`: the spine never dangles.

**`gate-red` is not in that list, and the plan flow no longer mints it (F98).** A fence
DENIAL STREAK — bare-agent's BA-11 deny-spin guard returning `denied:*` after consecutive
refusals — is a **BOUNDED ATTEMPT, never a terminal**, on BOTH worker surfaces: the attempt
ends, `attempt-bounded` is emitted with the `reason`, the close judges the partial work, the
gap feeds forward, the caps are unchanged and the loop continues.
**The NEXT attempt is told which bound fired** (v1.64 §2): the bound carries
`{iteration, cause, reason}`, and where the cause is `denied` the note says the GATE cut the
attempt and quotes what the gate recorded, verbatim — instead of the round-cutoff sentence,
which was false on cause and on count and aimed the worker at its read budget when the thing
that stopped it was the fence. **Nothing is invented**: bare-agent returns `denied:<tool>`
and nothing else — no path, no streak count — so neither is claimed. Every other cause keeps
the round-bound wording byte for byte. The reason is scrubbed ONCE at capture through the one
`SECRET_PATTERNS` inventory and shared by prompt and spine, and trimmed under the repo's one
`GAP_TRIM_MARKER` (F90.2). It is the same lane
`max_turns` and `loop.stop()` take, for the same reason — the attempt ran, produced audited
work, and was cut short by a governance bound doing its job. **The fence holding is the
system working, which is the opposite of a fault**; routing it as an instrument stop killed a
converging run with $1.77 and 21.6 wall-minutes still on it. Nothing about the gate changed:
the same actions are denied, the same audit rows are written, a genuine scope escape produces
exactly what it did before — it now costs one bounded attempt instead of the whole run. The
category survives only as a passthrough (`ralph`'s decision table still answers to it if a
caller's own middle throws it, and `EXCLUDED_ESCALATIONS` still lists it so a future emission
is filed as governance rather than re-read as a capability gap), but no site in this library
raises it.

**Every `job-end` carries the money, on every path**: `{ outcome, spentUsd, spendComplete }`
(plus `step`/`cause`/`detail` where the outcome has them). `spentUsd` is the accumulated sum
of PRICED rounds ONLY — never an estimate from token counts or averages (cap-not-estimate) —
and it is stated even on the pre-token reds, where the honest figure is a real `0`.
`spendComplete` says whether that figure is EXACT; `false` means `spentUsd` is a FLOOR ("at
least $X", true total unknowable) and must not be read as a total. Five things set it, all
the same class — a call whose cost is unknowable from here: a round that came back unpriced
(F6); a run that ABSORBED a stall, because the fuse's silent reissue may pay twice for one
answer and the flag is one-way whatever the outcome; a `wall-halt` that cut a call
mid-flight (`cutMidCall`); a RESUME whose fold was itself a floor
(`priorSpendComplete: false` — an unknown does not heal by being carried forward, so every
round of this attempt being priced repairs nothing about the one before it); and a
**transport retry** (F115, hamr's ruling: "one retry for transport layer failure and
reporting with the rest end of gate"). Every worker Loop (scout, drafter, each step, the fix
worker — the ONE seam in `planrun.js`) gets exactly ONE extra attempt, and only for a
transport-class throw — fetch itself throwing with no HTTP response at all (a TLS fault,
`ECONNRESET`/`EPIPE`/`ETIMEDOUT`, `fetch failed` wrapping a network cause), OR (bare-agent
0.42.0, BA-25) a response body cut after headers but before it completed — the provider's own
`guardResponseSettles` rejects that as a retryable `ProviderError` tagged
`context.bound:'transport'`, which `isTransportFailure` also recognizes (F141). An HTTP response
(4xx/5xx generally) is never retried here and rides bare-agent's own unchanged policy. The budget
is fixed (`TRANSPORT_MAX_ATTEMPTS` in `src/transport.js`) — never a job-spec or CLI knob,
tighten-only doctrine. Each retry emits a report-only `transport-retry` spine record (`{phase,
attempt, error, recovered}`, no cost field — the ledger is unaffected); the FIRST attempt threw
before any usage figure came back, so **any** transport retry floors `spendComplete` for the rest
of the run even when the retry recovers and the run finishes green — the same one-way flag class
as `stalled` and `cutMidCall`. A wall stop read BETWEEN iterations or steps has no call in flight,
so it stays exact. Both fields are present on all outcomes, so a consumer never branches on
field presence and never has to launder a missing `spentUsd` into `$0`.

A **rate-limit retry** (PRD item 28's parked a/b ruling, hamr verbatim: "do a/b as a fallback, and
verify/validate + no regression"; F143/`src/ratelimit.js`) rides the SAME seam as a second,
INDEPENDENT one-shot budget: an HTTP 429 gets ONE retry that honours the vendor's own stated
wait, capped at 60s (`RATE_LIMIT_MAX_WAIT_MS` — a longer stated wait is not honoured at all, no
retry). This is a FALLBACK, not the primary answer — the primary answer (F139) is picking a
worker model with adequate rate headroom; this only softens the failure mode when that was not
enough. The wall always wins here too: before sleeping, a retry that would cost more than
`clock.remainingMs()` is refused and the error rides straight through, exactly like the transport
ladder's own wall carve-out. Each retry emits a report-only `rate-limit-retry` spine record
(`{phase, attempt, statedMs, waitedMs, error, recovered}`, no cost field). Unlike the transport
retry, a rate-limit retry does **not** floor `spendComplete`: a 429 is a REFUSAL — the vendor
rejected the request before processing it, so nothing can have been billed (a stated assumption,
not independently measured against a real provider). The two budgets are independent — a
transport throw and a 429 may both occur, and both retry, across one call's lifetime, but each at
most once.

**The plan flow (Layer 2).** `job-start` carries `shape: 'plan'` + the goal; plan steps are
tool-mode by construction. The flow (`runPlan`, also exported for direct callers who own
their own ledger): **close precheck** (`already-green` is a
DISTINCT zero-token outcome; a forbidden-zone verdict escalates before spend) → **check-menu
preflight** (`check-menu` names the derived menu, then every OFFERED stage's chain runs once
at $0 — an unrunnable stage is a `check-red` stop before tokens, not a fault mid-plan) →
**THE WORK BRANCH** (below — created before the first paid call, `branch-red` if it cannot
be; on a RESUME it runs FIRST, ahead of the precheck and the preflight, because the recorded
branch IS the tree those instruments must measure) → **SCOUT** (read-only by construction: neither the
write-class nor the store-class verbs are in its menu; hard-bounded rounds) → **PLAN** (the decompose call —
the planner never sees the repo, only the scout blob; drafted against a schema
description with check NAMES only; `validatePlan` gates it, one redraft with the reds
fed back, then `plan-red`) → **EXECUTE** (strictly sequential micro-loops: `ralph` with
the exit-evaluator judge, each step under its own STRIKE LADDER — below; tree snapshots at
step start; the gap names every failing
wall — mechanical genre, F46's measured mechanism; artifacts feed forward labeled by
step id) → **ONE replan**, triggered by exhaustion OR variance OR a stall (an instrument stop
never replans) — plus at most ONE arbiter-granted extra on a second variance stop that reads
`converging`, below → **the operator's close**, a red feeding ONE bounded fix loop judged by the
REAL close and governed by the close TREND rule below (`capRuns`, default 3, survives only as
its blind fallback). `plan-executed` (the plan-as-executed record, design law #2) lands on the
spine on every path that executed steps. Additional outcomes: `already-green |
plan-red | check-red | close-red | wall-halt`.
A `human-confirms` stage is caught at BOTH close seams — the precheck (reaching a person there
means the machine half already passes on the untouched tree, so pausing costs $0 where drafting
a plan first would spend a budget to arrive at the same question) and the post-steps close. Worker prompts hold the v1.12 §5 contract
(mutation-proven): the absolute repo root, the step's action/target, prior artifacts,
the gap — NEVER the budget, the close command, a check's command, or the arbiter's books.

**THE WORK BRANCH — a hard rule, and a REQUIREMENT on the patient (PRD v1.57 §3).** hamr's
ruling, verbatim: *"The agent creates a NEW BRANCH before it touches any code — a HARD RULE,
no exceptions. Not a default, not a preference: no job edits the branch it was handed, and
none edits `main`."* So **the patient must be a git repository with at least one commit** —
that is new, and it is the honest consequence of the rule rather than an option. And the
patient itself is **ALWAYS a separate COPY of the repo being treated, never the original**
(hamr, 2026-08-09): the branch bounds where writes land, but workers and close stages
still mutate the patient tree (branches per try, caches, worktrees) — the copy is the
blast radius; the original never carries it. What the run does, before its first paid
call:

- **The name is DERIVED from the SIGNED spec**, never model-authored (a branch name is
  arbiter bookkeeping): `bareloop-` + the spec's own `job` slug — `bareloop-typecheck-fix`.
  `workBranchName(spec)` is exported so a runner can show it at its approval gate. The goal
  prose is deliberately NOT an input: it is edited between runs without changing what the
  job is, and the branch name would move with it.
- **A name already taken is SUFFIXED** `-2`, `-3`… — a second run of the same spec is a
  second blast radius and never reuses the first one's branch.
- **A RESUME returns to ITS OWN branch.** Pass `resumeBranch` (read off the dead spine by
  `readResume` as `restart.branch`); without it the deterministic name would collide with the
  killed leg's own branch and mint a `-2` beside the work the resume exists to keep. The
  recorded branch is the ONLY branch a resume can land on — it is validated and checked out,
  never re-derived from the spec and never suffixed. A recorded branch that no longer exists
  is a `branch-red` STOP, never a fresh start.
- **On a RESUME this step runs FIRST**, ahead of the close precheck and the check preflight
  (cold, it runs after them — see the already-green bullet). Both are $0 readings OF A TREE,
  and on a resume the tree they must read is the recorded branch's: standing on whatever ref
  the operator handed back, the precheck could read `already-green` off a tree that is not
  this run's and every `baseline: "seed"` stage would baseline against it. Nothing is minted
  by moving it — the resume arm creates nothing — and a resume whose branch is gone or foreign
  now stops `branch-red` before the arbiter grades anything at all.
- **`work-branch { branch, created, resumed, from, base, repo, collided? }`** lands on the
  spine at creation — the run's books say where its work went.
- **Every failure is `branch-red`**, escalated decision-ready with zero spend. There is no
  fallback to the handed branch anywhere; and `mkWorker`, the ONE seam that grants
  write-class verbs, refuses to build a write-capable worker with no branch prepared, so the
  ordering is a convenience and the guard is the rule.
- **`already-green` delivers like `green` (hamr 2026-11-25).** `isReusableGreen` (`src/panel/status.js`) is the ONE owner of "this outcome is a green" (`green` or `already-green`); every reader (delivery to Destination, the worktree commit, Result, learnings, replay, export, the Reuse estimate) asks it. A resumed leg whose tree already passes the close copies what the run produced to Destination like a green; with nothing under `output/` the copy-out refuses in plain words. It mints no bridge, no registry row, no bundle blessing and no schedule green (those stay on a real `green`; guard: `tests/already-green-delivers.test.js`), and its near-zero spend and wall stay out of the track-record averages.
- **A COLD run's `already-green` tree leaves no branch behind** — the precheck returns above
  this step, and a run with no work has no blast radius to bound. The clause is about
  MINTING: a RESUME that reads `already-green` off its own branch (which it is standing on by
  then) leaves that branch and the paid work on it exactly where they were.

**What it does NOT do.** bareloop never commits, so the branch bounds where work LANDS: the
tree stands on a branch nobody handed the run, and the handed ref is never moved or written
through. It is not containment — v1.41's local-trust model is unchanged, and worker/close
children still run as the operator's OS user with network egress. A workdir that is a
SUBDIRECTORY of a repository gets its branch in the enclosing repository (git resolves
upwards, exactly as every other git read in the flow does); the `work-branch` record's `repo`
field names which repository that was, rather than leaving it to be discovered.

**The strike ladder — how a STEP ends (F77–F79).** A plan step is **not** bounded by a
number of iterations. It runs until it stops making PROGRESS: a *strike* is a red iteration
that repeats an already-seen gap or wrote nothing, and `strikeLimit` strikes (shell option on
`runJob`/`runPlan`, **default 2**) end the step. Concretely — repeats are matched against a
**seen-set** for the whole step, never just the last gap (an A→B→A oscillator is real and
last-only reads it as progress); the gap is normalized for COMPARISON only (TAP `duration_ms`
lines, ISO stamps and `ms` figures dropped so a re-run is byte-stable — error counts, file
names and line numbers all SURVIVE, so `30 errors` → `22 errors` is progress and not a
repeat), and the gap the worker sees is never rewritten; "wrote" is the **count delta of the
gate audit's allow-decision write/edit records** (the F32 instrument — never `git status`,
never a tree diff, and never the path SET, which is constant after iteration 1 when a step
rewrites one target); strikes are **sticky** — a good iteration in between never repays one.
Everything else that bounds a step is unchanged and each still ends it on its own authority:
the wallet, the wall, the variance meter and the stall fuse. The ceiling is **arbiter
territory** — the plan cannot express it, tighten it or raise it — and the practical
consequence for a caller is that a **converging step now runs on the money and wall you
signed** instead of stopping at a count, so size those two numbers for the job (the ladder
adds no third ceiling of its own). The exhaustion terminal is the same `cap-halt` category
as before; the spine gains a per-iteration `ladder` record
(`{iteration, strike, strikes, limit, wrote, repeatOf, distinctGaps}`), and the `cap-halt`,
escalation and wall-stop records carry `strikes`/`strikeLimit`/`distinctGaps` beside the
iteration count rather than a cap the step no longer has. **The replan brief
names the mechanism**: which shape ended the step (converging-cut / stalled-no-write /
repeated-gap, with the iteration numbers as evidence), the gap trajectory, and how much money
and wall the stop left unspent (time reported UNBOUNDED when no wall was set, never `0`).
**It also carries that step's own last EXIT output, verbatim** (F86) — masked through the repo's
one secret inventory, and labelled as *the exits'* words rather than the close's, because the
payload is `lastGap`: the join of EVERY failing exit's detail in exit order. The close stage's
output is one of those details, never reliably all of them, so a step that wrote nothing opens
the block with the exit evaluator's own `0 files changed under …` prose. That line is kept (it is
exactly what a replanner should be told); only the label was wrong. The bound over it is a
**backstop, not a second envelope** — what arrives has already been bounded by `runClose` under
the stage's own `gapKeep`, which deliberately rescues the `not ok`/`FAILED` names out of the
elided middle, and re-enveloping that deletes them a second time (F28 reintroduced; measured, a
second 400/1500 pass dropped 12 of the 78 names the first had rescued). Under `CHECK_GAP_MAX` —
`src/exits.js`'s own ceiling, imported rather than respelled so the two seams cannot drift — the
gap passes through VERBATIM, with ~1.8KB of measured headroom over the largest thing the close
envelope can produce; the backstop fires only on a gap nothing upstream ever bounded. No gap, no
block, and the brief is byte-identical to one drafted before this existed.
Handed over as TEXT: the runner makes **no parsed file claim of its own** in this channel —
a close's summary line ("N error(s) in a.js, b.js" — every file in scope) and its detail line
(the one location actually failing) are indistinguishable to a regex, and the shapes differ per
close anyway. What the planner is told about WHERE the work is comes from the close's own
bytes, never from the runner's reading of them.

**The close TREND rule — how the CLOSE-FIX LOOP ends (PRD v1.46 §4).** `capRuns` retired as
that loop's governor once its own $0 replay over every archived fix loop came back clean (0
greens harmed — all three historical fix-loop greens converted in ≤ 2 verdicts; 1 real waste
case caught, dead flat at 2 errors for 7 verdicts until the wall). It now stops on the same
2-strike no-progress rule, read off a DIFFERENT signal: the close's own graded numbers, **per
stage** (`src/trend.js`). A stage's series is the first number on the first red-marked line of
its output (for a DECLARED close the structured `{stage, value}` its verdict already carries —
`closeGrade`, F198 — never a re-parse of the gap prose, which reads every declared grade as
uncomparable; a command close, and a worker-crash's synthetic gap, still read the text),
compared only against that stage's own BEST so far (never last-only, the same
oscillator reason the ladder keeps a seen-set); reaching a LATER stage than ever before is
progress too, since a staged close is first-red-wins. Two consecutive comparable readings with
nothing improving ends the loop, under the unchanged `cap-halt` terminal and the unchanged
`escalated` outcome. **Never across stages** — merging a staged close's axes into one series
reads a real see-saw (suppressions 12 → 5 while the type errors it re-exposed went 2 → 0) as a
regression, and that mistake is inexpressible here rather than avoided by care. A stage whose
output carries no number donates NOTHING — not a zero, not a strike (F6): while the instrument
cannot compare, `capRuns` is what bounds the loop. It bounds the **consecutive run of
unreadable gradings**, not the loop's opening — it lifts the moment a stage reports a
comparable number and **re-arms the moment one stops**, so a loop that reads, goes blind and
reads again is never bounded by it, while a loop that never compares anything binds on exactly
the iteration the fixed count always bought it (F84: gating it on "has this loop ever compared
anything" made a single stage ADVANCE disarm it for the rest of the run, and a numberless-red
close then had money and the wall for a bound). Two known accepted limits, both stated at the
site: (1) "lower is better" is not derivable from prose, so a floor-shaped stage (`N tests
executed, below the seed's M`) reads as not-improving rather than converging — the fail-safe
direction, since a false "flat" costs one conservative stop and a false "converging" costs a
top-up spent on a dead run; (2) a series is one bucket per stage NAME, and a stage name is not
an axis — a close free to red one stage on two different populations (`N error(s) in <scope>`
vs `the target files are clean but M error(s) exist outside them`) donates both genres to one
series, and a run crossing that seam can read converging on work that only swapped which wall
it is behind. Neither is sharpened by teaching the reader to tell prose shapes apart (the F49
precedent); the second's root fix is a stage split in the close, which is the spec's to change.
The fix worker's prompt also gains one facts-only line ("The close's own numbers so far, oldest
first": checks-satisfied counts and each stage's number history, F198) — no advice, omitted when
nothing was graded. This exhaustion terminal is `escalated`, a graded red that `--resume`
refuses, so its options say plainly it cannot be resumed (revise the spec and rerun fresh, F197).
The spine gains a per-iteration `ladder` record here too; every reading names its `governor`
(`step-ladder` | `close-trend`) so two instruments under one event type can never be averaged
into one number.

**A MONEY halt is decision-ready (PRD v1.46 §2).** A cut by the wallet is the same KIND of
stop the wall is, so it now reads out the same way: the verdict already minted is KEPT (never
discarded, never re-derived), and a `money-halt` spine record carries `budgetUsd`,
`remainingUsd` **with its own `spendComplete`** (the remaining is `budget − spent`, so on a run
whose spend is a FLOOR it is a CEILING and says so rather than reading as the number — the same
duty `wall-halt` has carried since W-2; it is the ledger's one figure, never re-derived here),
the kept `verdict`/`stage`, the run's own per-stage `trend`
(`converging | flat | unknown`) with the `reading` and `series` it judged, and three
`options` — top up and resume, revise the spec, abandon. Emitted at every site that cuts a run
on money (the step loop, the close-fix loop, and the scout/draft relay), exactly as
`wall-halt` is. The trend obeys the accuracy law above and says `unknown` out loud when the
close rendered no number (F6). **The library only ever REPORTS**: `budgetUsd` is in the spec
hash, so a top-up is a spec edit a human signs — nothing in a run may widen its own budget.

**ONE progress instrument, read by both halts — and REPORTED by the variance meter.** The
`variance` record and its escalation carry the same four fields off the same instance (below);
the meter is the one consumer that never decides on the reading. The wall halt used to run its own: byte
equality of the last two close gaps, reading `stalled` / `moving` / `unknown` beside the money
halt's `flat` / `converging` / `unknown` on the same run. Both now read `runTrend`, the run's
own `src/trend.js` reader. Where a stage reported a comparable NUMBER it decides; where none
did, the byte comparison survives INSIDE `unknown` as a separate `motion` field
(`changed | unchanged | null`) and as a clause in the `reading` — never as the headline
verdict, because "the close's output changed" is not "the run got better" (F6 in a trend's
coat), and never mapped onto `trend`, because that would put the promotion on the spine.
`unchanged` points the lever at the goal; `changed` points it at reading the last close output.
The two readers stay SEPARATE INSTANCES for separate questions (`src/trend.js`, "ONE PER
SERIES"): the halt readouts ask *was the RUN converging when its allowance cut it*, the
close-fix loop's governor asks *is THIS loop out of ideas*.

**A resumed leg's readout judges the whole CHAIN.** `readResume`'s `restart.grades` carries the
dead leg's recorded close grades forward — `[{stage, value}]`, counts and stage names only,
never a gap byte — and `runJob`/`runPlan` take them as `resumeGrades`, which seed the run
trend's BASELINES (`createTrend({seed})`). Without them a resumed leg restarts the trend at its
own first close and can report `flat` — *revise the goal* — on a run that was converging when
its allowance ran out. The seed folds into the series and the per-stage best and into nothing
else: no iteration counted, no strike minted, no `comparableEver`, no stage position — it is
history, not this leg's evidence, so the blind-cap backstop still governs a leg whose own
readings never compare. The close-fix loop's governor is deliberately NOT seeded (it is the
leg-local question). Sources, in order: the `ladder` records the live governor already wrote
(`governor: 'close-trend'`, taken verbatim), the `close-precheck`/`outer-close` records, and —
only on a spine predating that governor — the `close-verdict` records after the `fix-loop`
marker, which is the same population and excludes a STEP's failing exit. Known limit: one spine
is read, so a resume of a resume inherits the previous leg's chain and not the one before it.

**Time and materials (T + A, PRD v1.27/v1.29).** `runPlan` starts ONE wall clock per run
(`createClock`, `src/clock.js`) from the signed `maxWallMs` and emits `wall-clock` with the
requested AND enforced numbers up front, plus the `closeStages` count that explains the gap
between them (`enforcedMs = maxWallMs + closeStages × closeTimeoutMs`, one expression — the
stage count comes from `closeStagesOf`, the same staging the runner executes). Enforcement is a
**between-round deadline** — the only seam that exists, since `loop.stop()` cannot cut an
in-flight call (F61: fired at 500ms,
returned at 4,018ms) — so an attempt that crosses the deadline mid-flight emits `wall-bounded`,
is judged, and feeds its gap forward exactly like a round-bounded attempt. A call that never
returns is bounded by the two per-call numbers the same clock derives and `runPlan` passes to
every provider call: `timeoutMs` (BA-18, idle — reset by every byte) and `deadlineMs` (BA-19,
TOTAL duration — reset by nothing, so it is the bound for a stream that trickles forever, F66's
274-minute call). Both are the wall's own remainder read at call time, and `deadlineMs` is
**omitted entirely** on a time-unbounded run — no wall, no derived ceiling (F45). Because both
came from the wall, a trip past the cap routes `wall-halt`, never `provider-red`; the
discriminator is `clock.expired()` and never the error code, so a timeout with time still on the
clock stays the transport casualty it is (F64). **The close is never
bounded by the wall and always runs to completion** — a deadline that kills grading leaves the
run unreadable after the money is spent (the F45 class, money generalized to time); what the
wall stops is the START of new work. Three sites decide the run-level terminal `wall-halt`, all
on the same clock: the step loop after a step returns, a step that would BEGIN already expired,
and the close-fix loop before it opens another iteration — which then stops on the verdict the
last close already minted (hamr: *"when time is up, keep the grade we already have and stop"*),
carrying that verdict, the iterations spent, and the SAME progress reading the money halt
carries (`trend`: `converging | flat | unknown`, plus `motion`) so the human can pick between
raising `maxWallMs` (resume-to-cap: the stop IS the checkpoint) and revising the goal — both
spec edits, both a new hash to re-sign. `cutMidCall` on the `wall-halt` record splits the deadline seen INSIDE a
provider call from the deadline read between them. Time reporting is
licensed at ~90% accuracy by ruling: imprecision is fine, reporting an unknown or unbounded
duration as `0` never is (F6 extended to time — unbounded reports `null`, never `Infinity`).
The planner (never the worker) receives a **materials** block at draft and at replan —
`{ balanceUsd, remainingMs }`, what is LEFT as a balance, never a rate: F57 measured a 150×
spread on verification-gap duration, so a per-round constant describes almost no real round
and a rate framing creates a rush-or-fake incentive. The replan trigger gains a second axis
(`step-variance`): a step consuming ≥ `VARIANCE_THRESHOLD` (0.5) of the run's REMAINING money
or time — either axis — is pre-empted at the head of its next attempt so the planner
re-allocates instead. **Known and recorded (F63): that trigger fired 0 times across 18
archived spines / 54 steps** (near misses 0.35–0.45) — the threshold is arbiter territory,
deliberately not fitted to those points. It is no longer inert: it fires on real runs (F85).

**The meter REPORTS progress; it never decides on it (F85).** The firing condition above is
the whole trigger — a progress term inside it would let a governance instrument over an
operator-owned allowance judge capability, and a converging step that is eating the run is
still stopped. What the meter says about the work is a MEASURED reading, not an assertion: the
`variance` spine record gains `trend` (`converging | flat | unknown`), `motion`, `reading` and
`series` beside its unchanged `step`/`iteration`/`threshold`/`moneyShare`/`timeShare`/`axis`,
and the escalation `detail` (which the replan brief quotes) ends with that same `reading` as a
second, separate claim — "it was stopped for eating the run" and "here is what it achieved" are
different statements. All of it is read off the SAME `src/trend.js` instance the money and wall
halts read — one reader, so the meter and the halts can never disagree, and `unknown` stays
`unknown` when the close reported no number (F6). This
replaces a fixed sentence ("with its exits unmoved") that used to print on every variance stop
whatever had happened; a consumer parsing that string will not find it.

**The replan ceiling is no longer flatly ONE.** A SECOND `step-variance` stop earns exactly one
more replan when the run's own reading is mechanically `converging`; it is granted by the
ARBITER off that same reader, bounded by a latch rather than a counter compared against a
limit, so it cannot creep — a third variance stop is the stop however well the run is going.
`flat` and `unknown` stop exactly as before, and an exhaustion or stall stop past the ceiling
is unchanged. The agent has no channel to it: it never asks, is never offered it, and cannot
influence it (no self-adjusted budgets, ever). Observable on the spine as ADDED fields, never
repurposed ones: `replan` records carry `replan: <n>` and — only on a granted one — `granted:
"converging"`, and `plan-executed` carries `replans` beside the unchanged `replanned` boolean.

**Both of those count the RUN, not the leg — the ceiling spans a resume chain.** `replanned`
and `replans` were locals in `runPlan`, and a resume is another `runPlan` call, so a kill used
to hand the next leg a fresh allowance of an allowance that is the RUN's by doctrine (measured:
leg 1 replanned and stopped, leg 2 replanned twice more — a run total of 2 with every record
showing 1). **`plan-executed.replans` therefore now means the CHAIN total**; if you parse spines,
re-read that field. Each leg DECLARES what it inherited on its own `job-start` — new fields
`priorReplans` and `priorReplanGrantUsed`, present only when there is a fold — and the next
reader adds only its own window's `replan` records, exactly the way `priorSpentUsd` folds money.
The grant latch travels beside the count rather than being derived from it (`1` + `false` is a
real state: an ordinary ceiling spent, the arbiter's extra still unearned). The leg's own number
is not lost — a leg emits one `replan` record per replan it drafts, so `chain −
records-in-this-window` is the fold it inherited. You seed it with `resumeReplans` (below);
omitted is the cold path and byte-identical to a run nobody resumed.

**Per-step model tiers — `providerFor` (P).** A plan step may declare a `model` TIER
(`sonnet`, `STEP_MODELS` — `haiku` removed 2026-08-06 as a reversible attribution probe,
F87; the field stays legal and one-token reversible, and the narrowing binds only what the
AGENT may express, never what the operator may run).
The tier menu is signed into the schema; mapping a tier
onto a real model (and any per-model provider params) is the RUNNER's territory — the runner maps the one `sonnet` token to the job's worker model (there is no tier table) — so both
`runJob` and `runPlan` take `providerFor?: (tier: string) => provider`. It is called ONLY for
a step that declared a tier, once per such step — the scout, the plan drafter and every
untiered step stay on `opts.provider`, so a caller that never plans tiers can omit it
entirely. Cache per tier on your side if you want one instance reused. **A plan naming a tier
when no factory was supplied is an `interpreter-red` STOP**, named as a wiring gap rather than
a plan defect: running the default tier as if the choice had been honoured is the F50
blind-instrument class, and the whole point of the field is that the choice is observable.

**Two worker surfaces — API and native clipipe (BA-16, module 4d).** The plan flow is
provider-agnostic: the close, the checks, and the exit evaluator are commands and form
checks, so ONLY the worker differs. `job.provider === 'clipipe-subscription'` drives tools
NATIVELY (the `claude` CLI owns the turn cycle) instead of through the `Loop`; every other
provider runs the Loop unchanged (byte-identical — the API path cannot regress). Native
governance is **constructor-time and per-worker**, so the runner cannot reuse one injected
instance: pass `opts.nativeProvider`, a FACTORY the runner calls fresh per worker as
`({ policy, onTurn?, maxTurns, hasTools }) => provider`. Return the right mode by `hasTools`:
`true` → native tool mode (`toolProtocol:'claude-mcp'`, wire the gate's `policy` + `onTurn` +
`maxTurns` onto the provider — the SAME `wireGate` fence, so a write outside the scope is
DENIED at the bridge, live-proven); `false` → the toolless drafter, where a native session
reports NO cost, so return a metered claude-json TEXT provider (`--output-format json`,
`parse:'claude-json'`) — never an unmetered, invisible-spend session. A missing factory on a
`clipipe-subscription` job is `interpreter-red`, never a silent fall-back to the metered API.
Money reconciles PER SESSION (the CLI prices the session, `costUsd` null per turn,
authoritative at close): the accounted `worker-round` is the session total, per-turn
`worker-turn` events are attribution only. `maxTurns` (→ CLI `--max-turns`) is the
per-attempt bound and surfaces `max_turns` as a BOUNDED attempt (judged, gap fed forward),
the native analog of `loop.stop()`. Live-validated green end-to-end on the real CLI; the
Loop path is untouched.

**Resume-to-cap (close-first):** the job's close runs FIRST, before any tokens
(`close-precheck` on the spine, output scrubbed at capture like every close). Already-green
is a DISTINCT zero-token outcome, never plain `green`: nothing was done, so it mints no
reuse credit and runs no on-green retention. A close that cannot RUN is a `broken-close`
escalation before any provider call. So the resume story is: a `cap-halt` or `wall-halt`
stop IS the checkpoint (the workdir + the close), the human raises `budgetUsd` or
`maxWallMs` (a new spec hash — re-sign), and the rerun picks up where the budget died,
paying zero provider calls for anything already green. (Those two are the *allowance* stops,
the ones with a lever to raise. They are not the whole resumable set — `step-stalled` is also
a checkpoint, with nothing to re-sign; see `resumableOutcomes` under the resume reader.)

**Unpriced is never free (F6/F12):** the ledger meters **per ROUND** (`worker-round`, at
bare-agent's `onLlmResult` seam) — money is counted as it is spent, never at the end of an
attempt: a tool-mode attempt that HALTS never returns, so accounting its result event lost
the whole attempt's spend (a real run bought $1.4375 of tokens and the ledger reported
$0.0048). Any round whose cost is the honest null halts `pricing-red`, decision-ready; a
null never accumulates as $0, so the hard cap cannot be gamed by an unpriced provider path.
The plan and scout calls are metered on that same priced path — a drafting call is a
provider call and is never accounted around the ledger (F6). The scout runs under its own
reserved round bound, with the LAST round reserved for a toolless summary: the bound halts
a scout mid-tool-use, and text is its only deliverable, so without that reservation it
spends its whole allowance exploring and reports nothing (F59 — measured on 15 of 18 runs).

**Every cost figure bareloop reports is an ESTIMATE, not a billed amount (BA-21).** No
vanilla LLM API returns a price — providers report TOKENS — so `spentUsd`, every
`worker-round` cost, every halt readout and every ledger dollar is a token count
multiplied by a RATE, never a provider invoice. Expect it to read somewhat high, and do
not reconcile it against a bill expecting a match. There is deliberately **no per-model
price table** behind it, and the reason is worth knowing before you decide how far to
trust the number: a hand-curated table is a treadmill that rots SILENTLY — a price moves
or a new model ships, the row goes stale, and the figure under-reports with no detector to
say so. bare-agent instead matches a recognized Claude TIER (haiku / sonnet) by model id,
and falls back to a conservative ceiling rate for anything it does not recognize. Both
deliberately OVER-report rather than under-report, which is the fail-safe direction for a
cap: a run halts slightly early rather than overspending unnoticed. **The consequence
bites at the budget, and it is not softened here:** `budgetUsd` and `shellCapUsd` are
enforced against these estimates, so an inaccurate rate is a cap that binds earlier or
later than you intended. The cap is exact about the number it holds; the number is a
guess.

**If you need accuracy, pass your own rates — the supported path, not a workaround.**
bare-agent's `Loop` takes `rates: {in, out, cacheReadMult?, cacheWriteMult?}` — USD per 1K
tokens, the two multipliers applying to the input rate for the cache-read and cache-write
tiers (defaulting to Anthropic's 0.1× / 1.25×). A caller-supplied rate is recorded as
VOUCHED rather than as a guess, and it silences bare-agent's own guesstimate warning.
**Where bareloop takes it from:** the CUSTOMER's own price on the model line in
`~/.config/bareloop/config.json` (`models.<ENV NAME>[].inPerM` / `outPerM`, USD per 1M
tokens — see "Settings" below). `runJob` / `runPlan` accept `rates` as data and
hand them to the one `Loop` that drives worker, scout and planner rounds; the run doors resolve
them once. No price on the row = no `rates` key anywhere = the guesstimate above, byte-identical to
before. bareloop keeps no price list of its own, ever.

**The provenance is on the record, per round (`rateSource`).** The pinned bare-agent (`^0.65.0`)
carries it on every metering payload, and bareloop forwards it VERBATIM (`rateSourceFields`,
`src/planrun.js`): every API `worker-round` (worker, scout, planner, fix loop) carries it beside
`pricing` today — `'caller'` when a customer price is on the key's row, else `'tier'`/`'default'`
(the guess). A `judge-round` record in an old spine carries it too. The
exceptions read UNKNOWN provenance, correctly, and by the same rule that governs the archive: every
round archived before the signal existed (judge rounds before this change included). The native
per-turn `worker-turn` carries `null`, bareloop's OWN statement rather than a forwarded one: that
surface prices the SESSION, so a turn had no rate to guess. A `worker-round`/`worker-turn`
carries bare-agent's own label beside `pricing`:
`'provider'` (the provider reported its own authoritative cost — the native CLI surface)
and `'caller'` (you passed the rate) are VOUCHED; `'tier'` (a recognized Claude tier,
where **both** of bareloop's own production models land) and `'default'` (the blind
ceiling) are GUESSES; `null` means nothing was priced, so there was no rate to have
guessed. An ABSENT field is UNKNOWN provenance — every round archived before this signal
existed, and it is never backfilled, never reconstructed, and never rounded up to vouched.
Read it with `rateProvenance(record)` and `spendProvenance(events)` (`src/ledger.js`),
whose predicate is an ALLOW-LIST of the two vouched values: anything else, including a
value a future bare-agent adds, reads as a GUESS. **Reporting only** — `pricing` stays
strictly two-valued (`'priced'`|`'unpriced'`), the `pricing-red` halt still keys on cost
alone, and nothing about provenance decides, halts or refuses anything.

**What the worker is told (tool mode):** the absolute repository root (F10 — bare-agent's
shell tools resolve relative paths against the PROCESS cwd, so a worker with no root is
blind), the close's CURRENT output as the tree's state (F13 — never framed as "your previous
attempt"; the `run` verb is locked, so the worker cannot see the failure any other way), and
the loop contract (F16 — it is ONE attempt inside `while close-red and under-cap` and will be
re-run with the close's verdict; without this a model one-shots and can eat the budget in
reads before ever writing). It is NOT allowed to read the run's own machinery (F14): the gate
audit, the smoke store and the litectx store are denied — the agent neither authors the
arbiter nor reads its books. **That denial is now REGISTERED in the persona, not left to be
discovered (F98):** `PERSONA_TOOLS` names `gate-audit.jsonl`, `.smoke`, `.litectx` and the
run's spine as always-denied, records of how the worker is being judged and never anything
about its task, beside the absolute-path law it is the twin of — both are fence facts a worker
cannot infer. It renders for EVERY worker on every grant (a worker granted only `write` gets
no component strategy paragraph at all and must still be told). The fence is unchanged; what
changed is that the rule is stated instead of learned one refusal at a time, which cost a real
run the rounds of a bounded attempt. N2 bounds (honest): `gold`/`rubric` OBJECT
closes refuse `close-unsupported` — a `human-confirms` STAGE lives inside a `closeDecl`,
never as a close TYPE, so there is one live expression of it rather than two.

### THE REVIEW DOOR — the three doors at the END of a run (softgreen module 8, PRD v1.71 §3)

`answerReviewDoor` (`src/reviewdoor.js`) is exported (item 34 L20):

```js
import { answerReviewDoor } from 'bareloop';
```

The pause machinery re-homed: the same doors, the same evidence package and the same 60-day TTL,
one level OUT — from a stage inside the close to the door at the end of a run.

**THE LAW, and it is not negotiable** (hamr, verbatim: *"it's important not to change the loop
self verdict"*): the close mints the verdict, the door records a **disposition**. `runJob`
returns `green` / `already-green` exactly as it always did, the ledger records exactly what it
always recorded, and no answer a person gives can change either. A green run that is never
answered is still a green run — the door is non-blocking.

**Opening one.** A run whose terminal is verdict-bearing (`DOOR_OPEN_OUTCOMES` — `green`,
`already-green`) emits ONE `review-door` record carrying the evidence: the outcome, the class,
whether the credit is `quarantined`, every close stage's own result, the stages an `accept` will
re-run (`mechanical`), and the changed set (same cap and same F28/F6 announcements the pause
package makes). Which runs open one is `doorOpens(job, reviewDoor)`:

- **always** for the classes in `REVIEW_DOOR_CLASSES` — `['soft-green']`, because a judged green
  is quarantined at mint (module 6) and an `accept` is the ONLY thing that releases the credit;
- **on request** for everything else: `reviewDoor: true` (the runner's `--review-door`). A
  green-class run is byte-identical to what it always was unless it is asked for.
- `reviewDoor: false` shuts it for any class. The flag wins in both directions and is never
  inferred; `REVIEW_DOOR_CLASSES` is a constant, not a threshold, and widening it is arbiter
  territory.

**Answering one — `answerReviewDoor({ job, workdir, events, decision, text?, closeTimeoutMs?,
closeDir?, registryDir?, name?, runid?, at?, now?, emit?, inputChanged? })`** (`src/reviewdoor.js`). The answer arrives
after the run has ended, possibly days later and from another process, so it cannot ride the
run's return path. This is that seam. It never throws and never conjures — a fourth door, an
empty `rerun`, a run that opened no door (`no-door`), an expired one (`door-expired`), a tree
that moved (`door-accept-red`) and a missing registry all come back as named reds.

- **`accept`** re-runs the close's **mechanical** stages against the tree AS IT STANDS
  (`mechanicalStages` — everything outside `SEED_EXEMPT_KINDS`, so never a judged floor and never
  a person) before it is honoured: hamr's ruling that an accept is not a rubber stamp, and the
  answer to a tree that can move in the 60 days a door keeps. A red REFUSES the accept with the
  stage named and records **no disposition**: the one record is a `door-decision` with `decision: 'accept'`, `honoured: false`,
  `stage`, `reason`, `stages` (every mechanical stage that did not pass, absent when none can be named) and, when files changed
  outside the allowed folders, `outside: {n, prefixes, files}` (`n` is the full count; `files` holds only the names in the check's cut-down text, so it can be
  shorter than `n`: with 3 stray files, only the first; names secret-masked). A pass records the disposition and, over a held judged
  green, RELEASES the credit through module 6's `applyDoorDecision`. `src/userrun.js` (lifted
  out of `scripts/run-u.mjs` by PANEL-BUILD.md P0) resolves
  the re-run's ceiling itself via `resolveCloseTimeoutMs` before calling this, and refuses outright
  (F137) as a named `close-timing-red` door stop — `answerReviewDoor` never called, nothing
  recorded — if that timing pass itself times out, rather than falling through to `runClose`'s
  library default.
- **`rerun`** carries the person's words back as a directive (`next: 'rerun'`) and re-proves
  nothing: the new run's close is what judges. Empty or whitespace text is refused at the same
  seam every other door is.
- **`pause`** runs nothing and spends nothing, in any state. The door simply keeps, and an
  unanswered one expires under `PAUSE_TTL_MS` — that expiry IS what `cancel` used to be.

- **A changed input is said, never acted on** (`src/changedinput.js`, internal). While a rubric job on local files waits at
  its door, the person's own file at each file input is compared with the run's frozen copy (web, ticket and MCP inputs and
  repo jobs are not looked at). The panel's run detail and the `run-u --door <id>` screen show one `NOTE:` line per file that
  changed, is gone or could not be checked. An accept looks again; when it is honoured the `door-decision` record carries
  `inputChanged: [sentence, ...]` (absent when nothing changed; never on a refusal, `pause` or `rerun`). The accept still
  accepts the copy's results: nothing reruns, nothing is spent, no delivered file is touched. `answerReviewDoor` looks at no
  file itself: it writes what `inputChanged` hands it, so a library caller that passes none gets no field. An open page of a run that waits is fetched again every 10 s, so a
  file edited while it is on screen adds its `NOTE:` line, and the redraw keeps the folds the person had open. The Run
  tab's NEXT of a waiting green run reads `check the result: the Result tab`, then `then: press Accept`, not `Nothing to do.`

Every door is recorded when a registry is wired, not only the accepts: *"the signer's accepts
double as the judge's ongoing report card"*, and a rerun over a judged green is exactly as
informative. An **already-green** run wrote no row of its own, so its door records nothing and
releases nothing — slice 1's already-green no-mint rule, holding from the other side, and stated
in the result's `note` rather than surfaced as a failure.

**The rerun as a FRESH ENGAGEMENT** — hand the words back to the next run as
**`doorRerun: {text, fromRunid?, receivedAt?}`**. Two things follow and only two: the
`already-green` shortcut is refused (a tree that passes the close is precisely the state the
person rejected — the run emits `door-rerun-open` and carries on), and the words reach the
PLANNER as a requirement on top of the signed goal. It is never a `humanRuling`: that answers a
close's human STAGE, and a green-class job has none. Money folds (the signed budget is the
chain's ceiling); the WALL does not (F103).

### The reuse registry (Layer 3) — `src/bridges.js`, `src/selection.js`

Every name below is exported from the package root:

```js
import {
  BRIDGE_SCHEMA, QUARANTINED_VERDICTS, quarantinesCredit, deriveStatus, validateBridge,
  mintBridge, appendGreen, appendRed, newestEligibleVersion, reuseEligibility, recordDoor,
  applyDoorDecision, listingRow, loadGate, loadBridge, loadRegistry, saveBridge, makeRegistry,
  registryExists, renderListing, selectionPrompt,
} from 'bareloop';
```

`BRIDGE_SCHEMA` is the literal schema tag (`'bridge-v1'`) every stored entry carries and
`validateBridge(input)` checks against — never throws on JSON text or plain parsed data,
the same ingest contract `validateJob`/`validatePlan` hold; every failure is a named red,
never a throw. `registryExists(dir)` is the one predicate `runReuse` and the CLI both ask
before treating a path as a real registry, rather than conjuring one from a typo.

A **bridge** is the plan a green actually executed, kept so the next run of the same SHAPE
starts from it instead of cold. Storage is a directory of plain JSON files at an
**operator-supplied path** — no database, no default location (a missing registry reds
rather than being conjured). Everything here is either a pure derivation or an explicit
read/write of one file; nothing decides a run.

**Writing the box (R1 — only a green writes it).** `mintBridge(meta, record)` builds a new
entry from a FIRST green — there is deliberately no way to create one without a green, so a
failed plan cannot enter the registry even by accident. `appendGreen(bridge, record)` adds
the plan AS EXECUTED as the next **version** plus a history row; `appendRed(bridge, record)`
writes a **history row only** and never touches `versions` — a red demotes, it does not edit
the recipe. Both are pure (a new entry is returned; the input is untouched).
`saveBridge(dir, bridge)` writes atomically (temp + rename) and REFUSES an entry its own
validator rejects; `loadBridge` / `loadRegistry` read back, and a malformed file is
**skipped and reported** (`ok:false` with one red per bad file) rather than silently
dropped. `makeRegistry` is separate from `saveBridge` on purpose: saving must never conjure
a registry from a typo'd path.

**Status is DERIVED, never stored** (`deriveStatus`): **candidate** = one green, **proven** =
greens on ≥2 DISTINCT patients, and a `red` on a proven entry drops it back to candidate.
A **casualty is not a red** — only the literal outcome `red` demotes; `provider-red`,
`wall-halt`, `close-crashed` and friends are casualties and are never evidence in either
direction. There is deliberately **no probability score**: n=1 is an anecdote whichever way
it points, and a percentage over 2–3 runs is fake precision. `costUsd`/`wallMs`/`rounds` are
a number or an EXPLICIT `null`, and the key is REQUIRED either way, so an unknown has to be
said rather than omitted (F6 — an omitted key is how a `?? 0` gets written downstream).

**QUARANTINE — a judged green earns nothing until the signer accepts it** (softgreen module
6; the standing ruling PRD v1.53, given its mechanism by v1.71 §3). A green minted under
`verdictType: "soft-green"` carries `quarantined: true` on BOTH halves of R1's pair — the
**version** (what inherits) and its **history row** (what the status ladder reads). It is a
FLAG, never a withheld row: the run happened, the record says so, and the listing shows it —
it is simply worth nothing yet. A held green does not count in `deriveStatus` (an entry whose
only greens are held derives `null` and renders `HELD`, never `NO-GREEN`), and
`reuseEligibility(bridge)` / `newestEligibleVersion(bridge)` refuse it for reuse **with a
stated reason** — the same visible-skip discipline an unreadable registry file gets.
`green` is untouched, byte for byte: the key is ABSENT, because the hold is about
the young JUDGE, not about every class that is not green. `QUARANTINED_VERDICTS` is the one
list; `quarantinesCredit(verdictType)` is the one predicate. The class travels on the green
record as `verdictType` — an unrecognised value REDS rather than falling through to unheld.

**The review door releases it, forward-only.** `recordDoor(bridge, {runid, decision, at})`
records the signer's disposition (`accept | rerun | pause`, the same three doors `kinds.js`
owns) on that run's own green row as an append-only `doors: [{decision, at}]` — the **report
card**, kept as facts and never as a computed agreement rate (D6's no-score rule applies to
the judge too). `accept` over a held green also flips `quarantined` to `false` on both halves;
`rerun` and `pause` record and release nothing. There is deliberately **no re-hold path**: an
accept followed by a rerun records the disagreement and leaves the credit granted. A repeat of
the last decision is a no-op (`released` says whether THIS call freed it), and a door aimed at
a run with **no green row of its own** — an already-green run, a red, a casualty — is the red
`no-row-for-run`: releasing is not minting. `applyDoorDecision({registryDir, name, runid,
decision, at})` is the on-disk half; the door opens AFTER the run ends, so the decision cannot
ride the run's return path. **The door never changes the loop's verdict** — a green stays green
in the ledger whatever the person then does with it.

**`writeRunGreenRow({registryDir, job, name, outcome, plan, record})` → `{minted, reason,
write}` — the terminal registry write for a runner that drives `runJob` directly** (rather
than through `runReuse`, which writes its own rows). It is what gives that runner's review
door a row to release: without one, `accept` reaches `recordDoor` and reds `no-row-for-run`.
STORAGE ONLY — nothing here selects, promotes or reuses a bridge. Three refusals, each with
a named `reason`: no `registryDir` (`no-registry` — the registry is operator-supplied, never
conjured), `outcome !== 'green'` (`green-predates-run` for already-green — accept confirms a
verdict, it never mints one — else `not-green`), and no executed `plan` (`no-plan-executed`,
R1). Every green class mints (hamr's ruling 2026-08-30): a `soft-green` row is born HELD —
its reuse credit is quarantined until a signer accepts at the door — and a `green`-class
row is born RELEASED, because a machine's own close proved it and there was never a credit
to quarantine; `quarantinesCredit(verdictType)` in `greenParts` is the one predicate, read
off the record's own `verdictType`, never a flag. `door-accept` on a released row records
the disposition and releases nothing — not an error; a run that earned no row at all still
refuses `no-row-for-run`. `name` falls back to `job.job`. A
refused underlying write returns `{minted: false, reason: 'write-refused', write}` with the
reds on `write` — never a throw. Minting goes through the same cold-leg green write `runReuse`
uses (shape-fork rule and collision refusals included), so the two runners can never spell
"what a green writes" differently.

**`loadGate(bridge, job)` → `{ ok, reds }` — the load-time gate.** Exactly three checks,
asked *"is this the right KIND of recipe?"*: the job's **verdict type**, the **close-stage
kinds** (v1: the same stage names in the same order), and every stored verb **within THIS
job's signed menu** (an omitted `tools` means the concrete current `TOOL_MENU`, MED-1).
**Nothing about paths, scopes or targets** — those are instance-bound and are EXPECTED to
red: every recipe from a different day names yesterday's bricks, and that is what a recipe
IS. The full `validatePlan` still judges the TWEAKED draft at draft time; no second, looser
path exists for an inherited plan. A failing gate is a RESULT (`recipe-stale`), never a throw.

**A CHANGED CLOSE therefore expires every bridge minted under the old one.** The stored
`closeStageNames` must match the job's stage names in the same order, so adding, renaming,
splitting or reordering a stage makes existing entries fail the gate by construction. That is
the doctrine, not a rough edge: a different close is a different KIND of job, and a recipe
proven against one ruler has not been proven against another. The remedy is a fresh green under
the new close, which mints the next version — an entry is **never edited into agreement**, and
falling back to cold stays the caller's decision. In this repo the `u-*` close split
(2026-08-05) put `aurora-u-spawner` and `litectx-u` in exactly that state; both are re-minted by
their next green, not repaired.

**`runJob`/`runPlan` take `bridge?`** — a validated entry to reuse. The gate runs **at the
door**: before the clock, before the close precheck, before any token. On a pass, the
**newest ELIGIBLE** version's plan (the newest one no quarantine holds) rides into the FIRST
drafting prompt as a starting draft
(`bridge-loaded {name, versions, runid}` on the spine) and everything after it is the
ordinary shipped path — same validator, same redraft-on-reds, the same replan ceiling, and a
**replan never re-injects the bridge** (it drafts from the run's own state). On a fail the
run returns the distinct terminal **`recipe-stale`** with `bridge-gate {outcome, name, reds}`
and a decision-ready escalation, having spent nothing. A **wholly HELD** entry handed in
directly is refused at the same door and by the same terminal, with `bridge-gate
{outcome: 'quarantined'}` and the accept-then-rerun option named — the recipe is the right
kind, it is simply unaccepted, and the two are never spelled the same. **Falling back to cold is the
caller's decision, not an automatic silent fallback** — starting a paid run on a decision
nobody made is the same class of error as widening a cap to manufacture a green. Omit
`bridge` and the flow is byte-identical to a pre-Layer-3 run: no new event, and no starting
draft anywhere in the prompt.

**`renderListing(registry)` / `selectionPrompt(listing, ask)` — `src/selection.js`.** Pure
text: they read no file, call no model and decide nothing. `renderListing` takes
`loadRegistry`'s result (or a bare array), maps each entry through the exported
`listingRow(bridge)` (the same per-entry summary — name, goal, status, counts, cost band —
`renderListing` renders), and prints one compact block per bridge — name,
the goal sentence it greened, status, greens/reds with the last outcome, and the cost/time
BAND of its greens. An unknown cost or duration renders `UNKNOWN` and a partial aggregate
says how many it skipped (never a `$0.00` that reads as exact); entries that could not be
read are NAMED, so the listing can never be quietly shorter than the directory. Ordering is
deterministic by name and it never throws. `selectionPrompt` wraps that listing with the ask
and D3's two standing rules — *"none matches"* is a first-class answer that means the agent
drafts new, and a PINNED workflow may be refused only EXPLICITLY, with a reason. The
selection CALL, the pin/shortlist/force-cold flow and the parse of the answer are YOURS —
or `runReuse` below, which is the shipped one.

### The reuse ENVELOPE and `runReuse` (Layer 3, D7) — `src/reuse.js`

Exported from the package root:

```js
import {
  validateEnvelope, resolveTrySpec, resolveReuse, reuseSpecHash, selectBridge, runReuse,
  REUSE_GRADED_RED, checkpointAgeGate, PAUSE_TTL_MS, writeRunGreenRow,
} from 'bareloop';
```

`runReuse` is `runJob` under an operator-signed **envelope**: try a stored workflow, then
another, then draft cold — hamr's *"$5 and 30 mins x2 then start anew"*. It composes; it
decides nothing the arbiter owns.

**`validateEnvelope(input, { job? })` → `{ ok, reds, envelope }`.** The envelope is
`{ perTryBudgetUsd, perTryWallMs, bridgeTries }` and **all three are required and
explicit — there is no default for any of them**, for `maxWallMs`'s reason: a defaulted
cap is a silent second ceiling. `bridgeTries: 0` is legal and means force-cold. With a
`job`, the composition is checked: the per-try numbers may only **TIGHTEN** the signed
spec — a per-try budget above `job.budgetUsd`, or a wall above `job.maxWallMs`, is
`envelope-widens`, never a silent raise. (A spec with no `maxWallMs` is time-unbounded by
explicit choice, so any wall tightens it.)

**`resolveTrySpec(job, envelope)` → the per-try spec.** Every try — cold leg included —
runs THIS spec, so the envelope's numbers are the numbers all the way down. Tightening
makes a genuinely different spec, so it makes a different **spec hash**: the tightened run
is a new spec VERSION and `runJob`'s approval gate refuses it until the operator signs
that hash. `runReuse` hands `approvals` straight through and has no way to forge one. An
envelope equal to the spec's own numbers leaves this spec hash-identical.

**`resolveReuse(job, envelope)` → `{ schema: 'reuse-v1', spec, bridgeTries }`, and
`reuseSpecHash(resolved)` → the hash your operator signs. Show THIS one at your approval
gate** (`scripts/run-reuse.mjs` does). The envelope is three numbers and the third is a
MULTIPLIER — the worst case a reuse run authorizes is
`perTryBudgetUsd × (bridgeTries + 1)` — so a signature over the per-try spec alone covers
only budget and wall, and `--tries 0` and `--tries 9` print the same hash. The signed
artifact is therefore the per-try spec WRAPPED with the count. It is a wrapper rather than
a field on the spec because `validateJob` reds unknown top-level fields: a `bridgeTries`
written onto the spec would flip the hash and then make every try a `job-red`. The hash is
composed from `jobSpecHash` (so MED-1's resolved-`tools` pinning is inherited, with no
second canonicalizer to drift) under a `reuse-v1` domain prefix, and `runReuse` reads its
loop bound back off the same resolved object — the count enforced is the count signed.
**This is a signing-SCHEME change: any hash signed before the count was folded in no
longer matches, by design, and there is no legacy acceptance path — re-sign once.** Your
gate still mints `approvals` for `runJob` at the PER-TRY SPEC's `jobSpecHash`, which the
matching approval hash entails (it is a function of exactly that hash plus the count).

**`selectBridge({ registry, job, ask, provider, pinned?, shortlist?, forceCold?, exclude? })`.**
ONE model call on the drafter-tier provider **you** hand in (no provider is constructed
inside), rendering `renderListing` + `selectionPrompt` and parsing a strict
`{"choice": <name|null>, "reason": "…"}` through the repo's one `extractArtifact`. Returns
`{ choice, reason, called, refused, forcedCold, red, costUsd, spendComplete, candidates }`.
`forceCold` and an empty candidate set skip the call entirely ($0, no tokens). A name that
is not on the listing it was given is a named red, never used. **A pin does not bypass the
call** (D3): it is stated in the prompt, and if the answer names anything else the result
is `{refused: true}` — the substitute is NOT adopted and the decision goes back to you.
Cost is metered and reported: `costUsd` is a number or an explicit `null` (F6).

**`runReuse({ job, approvals, registryDir, envelope, patient, workdir, provider, emit, … })`.**
Envelope → registry → up to `bridgeTries` tries → the cold leg. Per try: selection runs
against a **freshly reloaded** registry with the already-tried names excluded, the chosen
entry rides into `runJob` (whose own load gate is the D2 shape check — a `recipe-stale`
refusal costs $0 and simply moves to the next candidate), and then **the box is written
(R1)**: a green appends a VERSION carrying the plan AS EXECUTED (read from the run's own
`plan-accepted`) plus a history row; a graded red appends a history row only; a casualty
appends a row under its **own** outcome name and cannot demote. **A green ends the loop.**
Tries exhausted → a cold run under the same per-try numbers, whose green mints a new
bridge named for the job slug (or appends, if that name already holds greens — clobbering
a green is exactly what R1 exists to prevent). A cold RED writes nothing: the entry bar is
a green.

**Which outcomes are a graded RED** (`REUSE_GRADED_RED`): only `escalated` — the terminal
where the close judged the tree, the bounded fix loop spent its attempts with money still
on the table, and the close was still red. Everything else non-green is a **casualty** and
keeps its own name: `cap-halt`/`wall-halt` (governance), `provider-red`/`step-stalled`
(the model call failed or stopped answering), `close-red`/`close-unsupported` (the close FAULTED and rendered no judgment),
`recipe-stale` (refused at the door), `plan-red`/`step-red:*`/`check-red` (the flow stopped
before the close ever judged). All of them are recorded in full on the history row, which
is where D6 puts the detail a human reads; the coarse status ladder is left alone.

**Result:** `{ outcome, tries[], selection[], spentUsd, spendComplete, bridgeWrites[],
decision, options, detail, reds, triesUsed, triesAuthorized, envelope, specHash,
approvalHash }` — `specHash` is the per-try spec's (what `runJob`'s own gate reads),
`approvalHash` is the operator's, covering all three envelope numbers. Every
try row is **decision-ready**: `bridge`, `runOutcome`, `verdictClass`, `failingStage`,
`spentUsd` vs `capUsd`, `wallMs` vs `wallCapMs`, `capBound`, `wallBound`, `rounds`, and
`closeReached`. `spentUsd` is the sum of PRICED figures only across tries AND selection
calls; one unknown makes `spendComplete` false, and a try whose `job-end` never landed
reports `spentUsd: null` — never a `0` that reads as exact (F6). On a RESTARTED try,
`rounds` folds both attempts exactly as `spentUsd` and `wallMs` do (the row states one span,
not a count from one leg against money from two), and the fold is declared on `try-start` as
`priorRounds`; a leg whose turns cannot be counted leaves it `null` and the row keeps the
unknown rather than reporting the half it can see.

> **The selection calls sit OUTSIDE the per-try caps**, by construction: they happen
> before a try starts, so no try's ledger can hold them. They are small (one short prompt
> each, no tools) and they ARE metered — every one lands in `selection[].costUsd` and in
> the total — but a reader budgeting `perTryBudgetUsd × (bridgeTries + 1)` should know
> that is the caps' sum, not the run's ceiling. Named here rather than folded in: an
> advertised number the run does not enforce is the thing this repo does not ship.

> **F45, and why there is no threshold here.** A try's budget must fund **the attempt PLUS
> its close** — a cap that dies mid-grading produces an unreadable row, and an unreadable
> row is a casualty, not evidence. Nothing in this process can know what a close costs (it
> is your command, at your price), so **no threshold is invented** — threshold-setting is
> arbiter territory, set from a measured base rate, never fitted to the sample in hand.
> What the module does instead is make the bind VISIBLE: `closeReached: false` next to
> `capBound: true` on a row IS the diagnosis. Size the envelope with that in hand.

Fallthrough to the next bridge, and to cold, is automatic **only because the envelope
pre-authorized it**. Nothing else is: a refused pin (`selection-refused`), an unusable
selection answer (`selection-red`), a missing registry (`registry-red`) and an
envelope that will not compose (`envelope-red`) all STOP with a decision-ready escalation
and hand the call back to you. So do the three answers **no further try could change** —
`unapproved-spec` (a tightened envelope makes a new spec version, and it is signed, not
inherited: the decision hands you the exact hash), `job-red`, and `smoke-red` — which end
the run on the try that hit them rather than reproducing themselves down the whole
envelope. Every category this emits is in the ledger's executable excluded-set, so none of
them lands as an unclassified library bug.

`scripts/run-reuse.mjs` is the reference operator runner: `--job`, `--registry`, and the
three envelope numbers `--budget` / `--wall` / `--tries`, plus optional `--pin` /
`--force-cold`, with the approval gate on `reuseSpecHash` (all three numbers — a hash
signed for a different `--tries` is refused, and says so), the F67 outside watchdog
(sized for the SUM of the tries, not one), the seed refusal, the gate-audit relocation and
the secrets scan.

#### Resuming a killed run (module C)

Exported from the package root: `readResume` and `resumeTreeGate` (both below).

```js
import { readResume, resumeTreeGate } from 'bareloop';
```

A reuse run is up to `tries + 1` full jobs long, so a kill mid-run is a real event and it
must not cost the whole envelope. **`readResume(events, {deathAt?, direct?, resumableOutcomes?})`**
reads the dead run's own spine back into the state a resume continues from: `{ started,
approvalHash, completed[], tried[], restart (with its step-level `seed`, its close
`grades`, and its work `branch`), r1Missing, spentUsd,
spendComplete, carrySpentUsd, carrySpendComplete, ended, greened, … }`. Hand that object to
**`runReuse({…, resume})`** and the run picks up where it stopped.

Two options widen WHICH spines it reads, both OFF by default so the reuse loop's own
semantics are byte-unchanged (PRD v1.46 §3):

- **`direct: true`** reads a plain `runJob` spine — no envelope, no try windows — as ONE
  implicit try opened at `job-start`, through the same window machinery rather than a second
  reader. Without it such a spine is honestly refused (`started: false`), which is what a
  reuse runner needs. `job-start` carries the DECLARED fold (`priorSpentUsd` with its
  `priorSpendComplete`, `priorWallMs`, and `priorReplans` with its `priorReplanGrantUsed`, each
  present only when there is one) exactly as
  `try-start` does, so a chain of resumes adds only each attempt's own new rounds instead of
  re-deriving and double-billing. **An inherited FLOOR is one** even when the money it qualifies
  is `$0`: a leg whose every round came back unpriced folds nothing countable and is still not
  exact, so the declaration is emitted to carry that unknown forward rather than letting it read
  as an exact zero (F6).
- **`resumableOutcomes: [...]`** reclassifies a landed `job-end` whose outcome is a
  CHECKPOINT rather than a verdict as a restart rather than a completed row. "A landed
  job-end is complete" is true of a VERDICT; a checkpoint means the work is on disk and the
  plan is on the spine with nothing decided against them. **The set is the CALLER's** — the
  parameter stays a parameter, and its empty default is what the reuse loop's own graded-row
  semantics depend on — but the canonical ANSWER is exported as **`CHECKPOINT_OUTCOMES`**
  (`['cap-halt', 'wall-halt', 'step-stalled', ...]`, plus the pause checkpoint's own outcome),
  and the reference runner
  CONSUMES it rather than keeping a copy. The first two are governance halts — an operator-owned allowance ran
  out. `step-stalled` joined them 2026-08-13 on hamr's ruling (PRD v1.64 §1): it is the one
  terminal whose OWN escalation already offers *"retry the run"*, nothing about the work on
  disk is wrong, and the shape that named the fix is a stall that trips with time left and
  then rides out past the wall — losing a checkpoint a `wall-halt` would have kept. Its NAME
  deliberately stays `step-stalled` because `runJob` keys the **F44 spend FLOOR** on that
  outcome; renaming it would report unknown spend as exact. The floor travels: a stalled
  leg's `spendComplete:false` reaches the preview as `≥$x` and the resumed leg as
  `priorSpendComplete: false`, so the next terminal stays a floor rather than healing an
  unknown by inheriting it. A green or any red stays non-resumable under every setting — a
  verdict already rendered is never re-bought.
  **One exception, and it is a DERIVATION rather than a widening (D4a, F96).** A recorded
  `step-red` is re-read as a wall-halt — and becomes resumable — when the run's OWN spine
  carries a `wall-bounded {bounded: true}` record STRICTLY BEFORE its terminal, and only when
  `'wall-halt'` is itself in `resumableOutcomes`. It fires on the run's own primary evidence,
  which no caller can assert; a `step-red` with no wall record in front of it is untouched, so
  "a red is an answer" survives intact. It touches no close verdict — the grades stand and the
  resume seeds from them. The readout surfaces `wallDerivedHalt` so an operator resuming a spine
  that SAYS `step-red` is told which record turned it into a checkpoint. **This is a PERMANENT
  safety net, not a migration shim (ruled 2026-08-13, PRD v1.63 §2):** the defect that minted
  the shape is fixed at source, but spines are append-only forever, so the population it protects
  can never shrink — and on a healthy spine it is a branch that is never taken.

`restart.branch` is the WORK BRANCH the dead leg was working on, READ off its `work-branch`
record and never re-derived: the name is deterministic from the signed spec, so a restart that
recomputed it would collide with its own predecessor and be handed a fresh `-2` beside the work
it came back for (the declared-fold precedent, `priorSpentUsd`'s exactly). Pass it on as
`resumeBranch`; `runReuse` does it for you. `null` — a leg killed before it ever branched — is
the cold path, and correct, because a leg that never branched has no work to strand.

`bareloop run-u --resume <runid|path>` (`src/userrun.js`, lifted out of `scripts/run-u.mjs`
by PANEL-BUILD.md P0 — the script is now a thin adapter over it) is the operator-side consumer: it skips the patient
reset (`resumeTreeGate` instead — a dirty tree is what a resume expects; only a moved HEAD
stops it), folds the halted run's money and wall in, returns to the dead leg's own work branch,
re-enters at the checkpoint, and arms the outside watchdog on the REMAINING wall. The top-up itself stays a spec edit the human signs.
**A zero wall remainder REFUSES the launch** (exit 2, before the key and before the patient):
W-2 says a run out of time keeps the grade it has and stops, so a resume with no time to start
anything in is a decision, not an unbounded launch — and launching it used to hand the outside
watchdog `--wall-ms 0`, which it defaulted to `null` and armed no deadline at all under a banner
still advertising one. The refusal names the lever: raise `maxWallMs`, which moves the spec hash
and is re-signed.

**A resume is the SAME run — one runid, one spine file, a `leg-resume` marker inside (P5-R, hamr
2026-10-02: "one run, one id, one file").** `bareloop run-u --resume <runid|path>` and `bareloop run
<bundle> --resume <runid>` never mint a new id and never open a second file: the new leg APPENDS to the
halted run's own spine (`u-<runid>.jsonl`, or `<bundleDir>/runs/<runid>/spine.jsonl`).
- **The leg's first record is `leg-resume {leg: N, after, at}`** — `after` is how the previous leg ended
  (its `job-end` outcome, `'died'` when it recorded none) — written BEFORE the outside watchdog spawns (the
  watchdog judges a run dead by its file going quiet). `seq` continues from the file's own highest
  (`makeSpine(file, {startSeq})`). Then the leg's own `job-start`, which keeps the declared fold
  (`priorSpentUsd`/`priorWallMs`/…): the budget ceiling still folds prior spend.
- **A torn tail is never edited.** If the file does not end in `\n` (a kill mid-append), the resume writes
  ONE `\n` and starts a fresh line: the torn bytes stay exactly as they were, alone on their own line
  directly before the marker. The spine is append-only forever.
- **`legsOf(events)` (`src/legs.js`, internal — not exported from the package root) is the ONE owner of where
  a leg starts and ends**, returning `{leg, start, end, records, jobStart, jobEnd, outcome, after, startMs,
  endMs, plan, planExecuted}`; a spine with no marker (every run written before P5-R, and every run nobody resumed) is ONE leg.
  `parseSpineText` tolerates exactly one torn line directly before a marker (and the file's own last two
  lines); any other unparseable line is a corrupt log. Every reader goes through it: the resume reader
  (`readResume` windows a direct spine at the latest leg that reached a `job-start`; `checkpointAgeGate` and
  `deathAtOf` look only at the latest leg's terminal), `replayRun`, the monthly limit, the run list, the
  panel, the end-of-run readout (this leg only), `bundlerun`'s history.
- **Money has ONE basis per reader: the sum of each leg's own rounds** (`SPEND_RECORD_TYPES`, echoes
  excluded; `legSpend`/`runSpend`/`chainSpend` in `src/ledger.js`) — never the rounds plus a declared prior,
  so leg 1 is counted once; the drafting spend is added to the first leg only (a leg is a resume iff it begins with a `leg-resume` marker, `isResumedLeg` in `src/legs.js`; the absent `priorSpentUsd` key of a resume after a $0 first leg is no signal). **Time is the sum of each leg's own window, the gap between legs excluded**
  (only working time charges the wall). **The outcome is the LAST leg's.** A run is live iff its last leg has
  no `job-end` and its runner is alive. An unknown figure reads as unknown / "at least", never as less.
- **Side files are per leg.** The gate audit: leg 2+ APPENDS to `u-<runid>-gate-audit.jsonl` (never a
  rename-overwrite). The watchdog's kill note: `<spine>.leg<N>.watchdog.json` for N ≥ 2 (`u-watchdog.mjs
  --report <path>`; leg 1 keeps `<spine>.watchdog.json`). `.lag.jsonl` accumulates.
- **The run list keeps ONE row per run.** A resume appends `{type:'leg-start', runid, leg, pid, capUsd, at}`;
  `readRunList` folds it: the row's live `pid`/`capUsd` are the latest leg's, and it carries `leg`. `settled`
  and `released` entries carry an optional `leg` (absent = leg 1): a later leg's `released` gives back THAT
  leg's claim and never removes the run, and the monthly hold is taken per leg (`claimRun({leg})`; a
  resumed leg's own earlier legs count as spent money, never as a hold).
- **Refusals stay**: a run whose last leg is live (pid from the latest `leg-start`), a green run, or a
  non-resumable terminal is refused. `bareloop run`'s `history.jsonl` writes one row per LEG
  (`leg: N` from leg 2, no `resumedFrom`) and `run.json` is rewritten unchanged (same worktree, the run's
  own start).
- **Not covered by this ruling, and unchanged:** the review-door `rerun` (`--door <runid> --decide rerun`)
  is a NEW run with a new runid (its door reader folds the answered run's chain spend); Reuse workflow in
  the panel is a new run.

**A pause checkpoint is answered on the same command line** (N4, 2026-08-12 §5.2 — the
terminal is the v1 surface; the panel is N6's). The reference runner takes
`--decide accept|rerun|pause` with `--text` for the rerun door, gated on the SAME
`--approve <specHash>` signature the run itself is signed with (ruling 4: the spec hash is the
only signer proof this repo has, and no second identity mechanism was invented). The decision
SEMANTICS are the library's — an adopter's runner should call `normalizeHumanRuling` and print
its refusal rather than re-spell "three doors, no fourth" or "a rerun needs text", and hand the
result to `runJob` as `humanRuling`. Two questions belong to the RUNNER because only it can ask
them: a decision with no run to answer, and a decision aimed at a checkpoint that is not a pause
(an `accept` there would mint a green over evidence nobody was shown). Before any of it, the
paused spine goes through `checkpointAgeGate`, and the run is not resumed without an explicit
decision: the lean-rerun rule (2026-08-12 §4) governs which door a prompt LEADS with, never an
action taken for the operator.

**A finished run's REVIEW DOOR is answered the same way, one flag over**: `--door <runid>`
selects the run (its own spine, its own `review-door` record), `--decide` picks the door and
`--approve <specHash>` signs it. The screen is its OWN preview and deliberately not the resume
banner: a door is answered about a run that is OVER, so nothing that banner computes (what is
left to resume with, which step it re-enters) is a true sentence there. `accept` and `pause`
launch nothing and exit; `rerun` falls through into a fresh engagement — its own clock, the
answered run's spend folded in — carrying the person's words as `doorRerun`. `--registry <dir>
--workflow <name>` are optional: without them the answer is recorded on the run's own spine and
the readout SAYS the credit was not released, rather than reporting a release that never
happened.

- **Completed tries are not re-run.** They come back as rows (marked `inherited`) and
  their bridges stay excluded from every later selection. A try whose `job-end` landed —
  the close judged it — counts as completed even if the kill beat its `try-end`; paying
  again for a verdict already rendered is exactly what resume exists to avoid. If the
  kill also beat the registry write, that row is LOST and named (`r1Missing`); nothing is
  invented in its place.
- **A mid-flight try RESTARTS** against the same workflow, with **no second selection
  call** (that pick was made and paid for), and it is not counted as consumed.
- **It restarts at the STEP it died on, not at its beginning.** hamr's ruling: *"start
  last step instead from the beginning, why would i want to waste more money on something
  i already started"*. `restart.seed` is the finest checkpoint the dead spine can PROVE —
  `{phase, plan, completedSteps[{id, seq, by}], planSeq}` — and it rides into `runJob`
  (and on to `runPlan`) as `resumeSeed`:
  - **scout: skipped** (`scout-skipped`, never silence). Its survey is not on the spine,
    so the one consequence is stated rather than discovered: a replan after a resume
    drafts from an empty survey plus its failure brief.
  - **plan: reloaded, not re-drafted** — from the LAST `plan-accepted` in the window (a
    replan emits its own, and the post-replan plan is the one that was running). It is
    **re-validated** against the spec signed NOW; a plan that no longer validates is
    `plan-red` by name (`resume-plan-red`) with nothing run. It is then re-emitted as this
    leg's own `plan-accepted {phase:'resume'}`, because R1 mints a bridge version from the
    plan AS EXECUTED read back off the spine.
  - **completed steps: skipped**, in prefix order by id, each with its own `step-skipped`
    record naming the event that proves it (`step-end{green}` — or an earlier
    `step-skipped`, so a resume of a resume does not re-pay for what the first one saved).
    Never a fake step-start/step-end pair; `plan-executed` records them as `skipped`.
  - **`phase: 'close'`** (an `outer-close` in the window) means every step is done: they
    are all skipped and the run goes straight to the close, which re-runs for no tokens.
  - A window with **no `plan-accepted`** (a scout/draft death) has no seed and simply
    restarts the try — nothing paid is re-payable there. If that window is itself an
    abandoned resume, the checkpoint is read from the newest abandoned window **of the
    same try** (measured on the real killed run: leg 3 died in its redraft, and reading
    only its own window would have discarded a checkpoint leg 2 paid $8.18 to reach).
  - The worker's conversation is **not** replayed — a transcript is not a checkpoint, and
    every attempt is fresh by the loop's own design.
- **Its TREND baselines come with it.** `restart.grades` is the dead leg's close grades in
  order (`[{stage, value}]` — counts and stage names only, never a gap byte), and it rides
  into `runJob`/`runPlan` as `resumeGrades` beside `resumeSeed` — on the LIBRARY path
  (`runReuse` hands it to the restarted try itself) as well as through `run-u --resume`;
  `resume-start`'s `restart` states `gradesInherited`, a count, and only when there is one.
  It seeds the run trend's
  baselines so the resumed leg's `money-halt`/`wall-halt` readouts judge the CHAIN: a leg
  that re-grades an unchanged tree is flat on its own evidence while the RUN — what the
  top-up decision is actually about — may have been converging when the money ran out. See
  the trend section above for what the seed does and, deliberately, does not touch.
- **Its REPLAN LEDGER comes with it too — and this one is a BOUND, not a readout.**
  `restart.replans` / `restart.replanGrantUsed` ride into `runJob`/`runPlan` as **`resumeReplans`**
  (`{count, grantUsed} | null`), seeding the replan ceiling instead of leaving it reborn per call.
  Without it a kill refilled an allowance PRD v1.12 makes the RUN's — measured, a leg that spent
  both replans and step-redded handed its checkpoint to a second leg that replanned twice more.
  **It deliberately does NOT use `resumeGrades`' mechanism.** The grade seed reads ONE spine, so a
  resume of a resume inherits the previous leg's grades and not the whole chain; that shortening is
  fail-safe for a READOUT (it can only under-claim a direction) and is the DANGEROUS direction for
  a ceiling, where an under-claimed ledger is a refilled allowance and every kill buys one. So this
  seed follows the MONEY fold: each leg declares `priorReplans`/`priorReplanGrantUsed` on its own
  spine and the next reader adds only its own window, so leg 3 inherits the whole chain. It is also
  not the same class as the trend's ITERATIONS, which `src/trend.js` refuses to seed on purpose: an
  attempt allowance is a LEG bound bought with the leg's own money, while a replan ceiling bounds
  how many times the WORKFLOW may be redrawn, which is the run's span. Belted like every declared
  fold — a garbage, non-finite or negative `count` reads as `0` rather than widening the ceiling.
  Null/omitted is the cold path. The disarm control is pinned: a resumed leg with an UNSPENT
  ceiling still replans, so the bound is bounded, not switched off.
  **NEVER-REFILL is now the RULING, not just the behaviour (2026-08-13, PRD v1.63 §4).** A resume
  inherits the spent replan ledger, entire; a refill would let every kill buy an allowance, which
  is unlimited replanning through the side door, and unlimited replanning launders thrash as
  adaptation. The consequence for an adopter is a real one and is deliberate: a resume whose
  ledger is already spent re-enters its plan with no channel to replace it. That is not funded —
  it is SHOWN, by the resume banner, before you sign.
- **Under the REMAINDER, never a fresh allotment.** The killed attempt's spend and wall
  FOLD IN (`runJob`'s `priorSpentUsd`/`priorSpendComplete`/`priorWallMs`, `createClock`'s
  `priorElapsedMs`), so
  the restart gets what is left of the signed per-try numbers. The caps are never
  rewritten — they are in the spec hash. An unfundable remainder is an honest `cap-halt`
  (or `wall-halt`, below one close timeout: a try that cannot fund its close produces an
  unreadable row) with **nothing launched**. Topping up is a new envelope, and a new
  envelope is a new signature.
- **…except a decide-time RERUN, which is a FRESH ENGAGEMENT** (F103, design record §3.4 —
  hamr: *"redo/rerun comes with new authoring for money+time and keeps accounting of this far
  and this session separate counters"*). A rerun opens on the full signed `maxWallMs` instead of
  the remainder, because the person did not decide on the run's clock: the incident that minted
  it took the door and inherited **87 seconds** from a leg that had already ended, on a worker
  measured to read nine rounds before its first write. So there are TWO counters and neither
  does the other's job — the CHAIN (every leg added up: `engagement.chainWallMs`,
  `chainSpentUsd`, `job-end.spentUsd`, what the halt readout reports) and the ENGAGEMENT (what
  bounds THIS leg: the clock's `priorElapsedMs`, `job-end.engagementSpentUsd`). The `engagement`
  record states both at the top of every run. **MONEY IS DELIBERATELY NOT SYMMETRIC**: it folds
  on every path, because the signed budget is the CHAIN's ceiling and a signature for $5 never
  silently authorizes $10 — a rerun spends what REMAINS of it, never a refill. A rerun leg also
  declares its `job-start` fold engagement-scoped (`priorWallMs` omitted, `chainWallMs` carried),
  so a later resume of it inherits this engagement's minutes rather than the chain's again.
- **Money stays honest end to end.** `carrySpentUsd` (completed tries + selection calls)
  seeds the resumed ledger; the mid-try fold is deliberately NOT in it, because it comes
  back inside the restarted try's own terminal — counting it in both places would bill it
  twice. A try row's `spentUsd` is therefore the try's WHOLE spend across both attempts,
  and a declared floor stays a floor — through ALL four of `runJob`'s floor causes: a
  landed resumable `job-end` whose own `spendComplete` is `false` (a stall, or a call cut
  mid-flight) floors the restart fold exactly like a declared prior floor or an unpriced
  round does (F83's laundering finding, fixed the same day; the killed-mid-flight restart
  with no `job-end` at all is control-pinned unchanged).
- **Refusals** (`resume-red`, in the ledger's excluded set): a seed signed under a
  DIFFERENT envelope than the one being enforced (both hashes are named), and a restart
  whose workflow has left the registry (substituting another would override a decision
  the runner did not make).
- **The patient is CONTINUED, not reset** — `resumeTreeGate({head, seed, dirty})`: a dirty
  tree is the dead tries' real progress; only HEAD moving off the seed (a commit or rebase
  under the dead run) stops the resume.
- **One run, one log:** the resumed process appends to the dead spine and passes
  `makeSpine(file, {startSeq})` so `seq` stays monotonic, keeps the dead run's runid (the
  R1 rows point at a spine FILE), and leaves the cumulative `gate-audit.jsonl` in the
  workdir to be relocated once at the end as usual.
- **Known limit (F6):** a call killed BEFORE it returned wrote no event, so money it may
  already have been billed for is not on the spine and cannot be folded — the same limit
  every guard here has (a hung `generate()` leaves zero trace).

`scripts/run-reuse.mjs --resume <runid|spine path>` is the operator seam: it refuses a
spine that is missing, corrupt mid-file, already terminal, or whose process is STILL
ALIVE (pids from the run's `runner-start` record and the watchdog report, discriminated
by `/proc/<pid>/cmdline`, because a live pid can be a recycled stranger), prints the whole
reconstruction as a preview before you sign — including WHERE it picks up ("step 2 of 3
\"verify-strict-typecheck\" — 1 step already finished and SKIPPED, not re-paid"), so the
signature covers an attempt whose real cost you can see — archives the killed run's
watchdog record so the readout cannot mistake it for this run's (defensively: a truncated
report is not evidence of anything, and it can no longer abort a signed resume), and sizes the
outside watchdog for the work that is actually LEFT. **Nothing left to run REFUSES the launch**
(exit 2), with a lever per cause, because they are different asks: `NO WALL LEFT` when the
restarted try burned its whole per-try wall (raise `--wall`), `NOTHING TO ARM` when every
authorized attempt has already run (raise `--tries`, or read the run as it stands). Both are in
the approval hash, so either is a new signature. Two smaller refusals in the same family: a flag
given no value (`--tries` with nothing after it) stops rather than reading `Number('') === 0`
and reshaping the run being signed, and `runner-start`'s recorded `argv` is redacted at the
write site — the spine is append-only, so a scan after the bytes land is too late.

### `updateLedger({ ledgerFile, spineFiles })` → `{ appended, fold }` — `src/ledger.js`

`rateProvenance`, `spendProvenance` and `VOUCHED_RATE_SOURCES` are exported alongside it
(item 34 L20):

```js
import { rateProvenance, spendProvenance, VOUCHED_RATE_SOURCES } from 'bareloop';
```

The upstream ledger: spines fold into ONE append-only incident JSONL both the consumer
(workflow health) and the maintainer (upstream asks) read. Spines stay ground truth —
the ledger is derived and reconstructible (delete it, re-run the collector: same fold).
**Pass the FULL spine corpus each time**: counts are totals computed from what you pass,
a `lib-incident` row appends only when a key is new or its count grew (idempotent over
the same corpus), and `seq` continues monotonically across appends. Keys are
`lib:verb:class:sig` — `sig` hashes the path/number-normalized detail, so the same bug
across runs dedupes and distinct bugs in one verb don't merge. Classes, worst-first
(`LEDGER_CLASSES`, frozen): `silent-degradation` (a failed `primitive-smoke` — the class
failures can't derive), `runtime-red`, `provider-red`, `pricing-red` (F6), possibly-dormant
`capability-gap` (cap-halt + request-red in one spine — one row per `(verb, lib)`, never per
verb, so two territories asking for one verb string stay two rows rather than collapsing onto
whichever territory was seen first), `broken-close` (consumer-attributed),
`request-red` (admission demand for a locked verb — keyed on the red's structured
`verb` field, prose-quoted verb as legacy fallback; both classes take their `lib` from the
red's own stamp, so neither seeds an upstream ask for a bareloop-catalogue refusal),
`retention-red`, `config-red`
(drafting friction — attributed to bareloop's own schema/prompt). Close-authoring
refusals ride the SAME `request-red` channel with `lib: 'bareloop'` stamped at the emit
site (`refusalEvents`), so genre/verdict/locked-kind demand is counted without ever
seeding an upstream ask. Deliberate exclusions
(`EXCLUDED_ESCALATIONS`, a runtime set — anything outside classified ∪ excluded is
counted as unmapped, never dropped): `cap-halt`/`wall-halt` (budget stories, money and
time), `step-stalled` (the stall fuse firing is our governance, not an observed provider
failure), `step-variance` (a planning story), `gate-red`/`smoke-red` (governance working
as intended / already counted — and `gate-red` is no longer minted anywhere in this library,
kept listed because this set is EXECUTABLE: dropping a name would not delete the category, it
would re-file any future emission of it as a counted capability gap), the legacy human-close terminal/`close-unsupported`/`close-unauthorable` (by design — and the last one
is excluded for a SECOND reason: its demand is already counted once as the `request-red`
the same refusal emits, so counting the escalation too would double every refusal),
`close-timeout`/`close-killed`/`close-crashed` (the arbiter's own named terminals, F17);
`close-verdict`/`artifact-red` stay worker stories, `pr-red` operator environment.
`suggestedAsk` on every row is a template seed for an upstream ask — filing stays human;
status rows (`open → filed → fixed → consumed`) are human-appended, and the fold shows
the latest per key. Pure pieces exported for custom folds:

```js
import { classifyIncidents, foldLedger, ledgerDeltas, LEDGER_CLASSES } from 'bareloop';
```

`classifyIncidents(events, {spine?})` classifies raw events; `foldLedger(rows)` derives the
per-key fold; `ledgerDeltas(fold, occurrences)` reads what changed since the last pass;
`LEDGER_CLASSES` is the frozen menu above. Riding with them,
and deliberately NOT a ledger class: `rateProvenance(record)` → `vouched|guessed|unpriced|unknown`
and `spendProvenance(events)` → per-provenance `{rounds, usd, unpricedRounds}` buckets answer
"how much of this run's spend was priced by a rate nobody vouched for" (BA-21 — see *Every cost
figure bareloop reports is an ESTIMATE* above). A bucket's `usd` sums FINITE costs only and is a
FLOOR whenever its `unpricedRounds` is non-zero (F6 — an unknown cost is counted, never summed as
$0). `VOUCHED_RATE_SOURCES` is the frozen allow-list they key on. **Reporting only**: no incident,
no class, no halt. CLI lands at N5; the
panel reads the same file at N6.

### `runBehaviour(events, { runId? })` / `formatBehaviour(summary)` — `src/behaviour.js`

Build-list item 2 (agreed 2026-08-23): one report-only text block summarizing what a run
DID with its tools, computed entirely from the run's own gate-audit JSONL. **Gates nothing,
changes no verdict, writes NOTHING to the spine** — a pure function over records that already
exist, same posture as `spendProvenance` above. `runBehaviour` counts and returns the summary
object; `formatBehaviour` renders it as the printed block:

```
94 tool calls · 61 read, 28 grep, 5 recall
17 exact repeats (~18%)
```

`llm` action rows are provider rounds, not tool calls, and are always excluded; only
`decision: 'allow'` rows count toward the total (a `deny` is tallied separately as `N denied`,
shown only when nonzero). **The exact-repeat key is the FULL recorded action — `type` + `path`
+ every key of `args`** (sorted, stably serialized), never collapsed to `{type, path}`: if the
gate ever starts recording byte ranges or offsets, two different slices of one file must not
read as the same repeated call. Repeat detection is therefore exactly as sharp as what the gate
records, no sharper — a tool that reads identical bytes through two differently-shaped argument
objects will not be caught by this. `scripts/behaviour-readout.mjs <gate-audit.jsonl> [run_id]`
prints the block for one run or every run_id found in the file, skipping malformed lines with
a count rather than throwing.

**F186 (2026-09-15) — the "run's own gate-audit JSONL" claim above was FALSE for a while, at the
file-hygiene layer, never inside `runBehaviour` itself.** The authoring scout's gate audit
(`src/authorscout.js`'s `defaultSurveyor`) writes directly into the patient tree at its root
(`<workdir>/gate-audit.jsonl`), and the tree's own `.gitignore` denies `*.jsonl`, so
`src/userrun.js`'s cold reset (`git clean -fd`, no `-x`, via `coldReset` — lifted with
`moveStaleGateAudit` out of `scripts/u-patient.mjs` into `src/u-patient.js` by PANEL-BUILD.md
P0) never removed it — the file
accreted rows from every authoring scout AND every worker run that had ever touched the tree,
and `run-u`'s end-of-run rename claimed the WHOLE accreted file as "this run's own audit"
with no filtering. The fix is at the source, never a `run_id` filter bolted onto `runBehaviour`
(a single run legitimately spans several run_ids): `src/authorrun.js` (lifted out of
`scripts/run-author.mjs`) archives its own
audit out of the tree the moment authoring ends; `src/userrun.js` moves any stale audit
aside right after `coldReset`, before its own Gate ever opens (never on a resume, where the
tree's audit is that same run's own prior leg). With both halves in place, the file this
section describes really is scoped to the one run reading it, restoring the claim above.

```js
import { runBehaviour, formatBehaviour } from 'bareloop';
const events = fs.readFileSync(auditFile, 'utf8').trim().split('\n').map(JSON.parse);
console.log(formatBehaviour(runBehaviour(events, { runId })));
```

#### `memory-cache` — the read shim's own end-of-run readout (`src/readshim.js`, `src/planrun.js`)

A single spine record, emitted once by `runPlan` right before it returns (so it lands on the
spine before the caller's `job-end`), reporting what the READ SHIM (L1 pointer + L4 cap) saved
this run: `{pointered, capped, bytesWithheld, approxTokens}`. `pointered` counts re-reads of
unchanged content answered with a pointer instead of the bytes; `capped` counts reads served as
a bounded slice; `bytesWithheld` sums exactly the bytes NOT re-sent in both cases (never
estimated) — the diff lever (L2) isn't counted, it's a different response shape. `approxTokens`
is `Math.round(bytesWithheld / 4)`, a bytes→tokens ESTIMATE named accordingly so nothing reads
it as measured. **Emitted only when the shim is armed** (any `readShim` arm but the off one) —
an unarmed run emits no record at all, never a fabricated zero. It carries no cost fields, so it
is not a spend record and no spend-slicing instrument needs to account for it.
`src/userrun.js` (lifted out of `scripts/run-u.mjs` by PANEL-BUILD.md P0) prints it as a `MEMORY-CACHE` line right after `BEHAVIOUR` when armed
(`no record` if the run ended before the summary could fire); `scripts/behaviour-readout.mjs`
prints the same line when handed the run's spine file as its optional third positional.


#### `attempt-diff` — what each worker try changed (`src/attemptdiff.js`, `src/planrun.js`)

One spine record per step try and per close-fix try that changed something inside the try's write fence:
`{phase, step, iteration, files: [{path, diff, truncated, cutLines}], binary: [path], truncated, gitError?}`
(`phase` is `step:<id>` or `fix`; `step` is `null` on a fix try). `diff` is one file's unified diff (`-U1`),
cut at a line boundary at 4,096 bytes per file and 16,384 per event (`cutLines` = lines left out, `truncated`
is the event-level flag); a binary file is listed by path only; every string passes the one secret inventory.
It is read off two throwaway git trees (a temporary index at try start and at try end, then `git diff`
between them), so the work branch, HEAD, the real index and the stash list are never touched; only
unreferenced loose objects are left. Gitignored files inside the fence are seen (`add -f`, so a rubric job's
`output/` shows); `.git`, `node_modules`, `.smoke`, `.litectx` and `gate-audit.jsonl` never are. A try that
changed nothing in scope emits nothing, and a failed capture emits `gitError` with empty lists: a record,
never a verdict, and it never throws. No prompt carries it; the learnings cards read it ("What changed").

#### `check-start` and `check-running` — a declared check begins; one running past 5 minutes (`src/kinds.js`, `src/planrun.js`)

REPORT-ONLY. `{type:'check-start'}` is written when a declared close pass begins (the precheck, the preflight, a step's check, the final close); it names no command and carries no cost. Its only reader is the Run tab's NOW row ("Running your tests · M:SS", counted from the record's `ts`).
`check-running`: one record per minute once a declared check (an AI-drafted `command-exit` / `count-not-worse` command) has run 5 minutes:
`{elapsedMs, text}` (`text` is `checkRunningNote`'s words, e.g. `Tests are still running (7 min so far).`; an older spine also carries `knownMs`, no longer written). Nothing reads either back to decide anything. A run that ends the
check early because of the person's Stop writes the existing `stop-requested` record with `phase: 'close'`.

#### `handoff-note` — LEGACY, no longer written (the handoff note was folded into the carry memo)

Old spines carry `{type:'handoff-note', phase, iteration, chars, paths}` records; nothing in the library reads them (replay, the Audit and the analysis ignore the type), so old runs replay unchanged. A new run writes a `carry-note` record instead (below).

#### `seed-note` — the seed note handed to the planner  (the worker side is the carry memo) (`src/seednote.js`, `src/planrun.js`)

One report-only spine record per use: `{type:'seed-note', to, chars, stages}`. `to` is `'planner'` (the first draft, once; the worker side is the `carry-note` record's `sections.failures`); `chars` is the block's length; `stages` is the list of stage NAMES whose
text it carries. Counts and names only, never the text. No cost fields, no verdict. Written only when the signed spec's
`seedNote` is not `false` and a `count-not-worse` stage was red at seed. The prose rules are under "Seed note".

#### `read-map` and `read-map-skip` — the first-read map (`src/readshim.js`, `src/planrun.js`)

Report-only, counts and a reason, never text, no cost fields, not rounds (spend and analysis readers ignore them). `{type:'read-map', path, lines, symbols, chars}` is one per map served; `{type:'read-map-skip', path, reason}` is one per fallback (`reason` as listed under "First-read map"; the run-level `shim-off` skip carries no `path`). Written only when the signed spec's `readMap` is `true`.

#### `carry-note` — a carry note handed to a worker ask (`src/carrystore.js`, `src/planrun.js`)

One report-only spine record per carry note given: `{type:'carry-note', phase, iteration, chars, capped, sections, text}`. `phase` is `step:<id>` or `fix`; `chars` is the length of `text` (at most 12,000); `capped` is true when the cap cut anything; `sections` is `{reads, searches, edits, earlier, failures}`, the COUNT of entries shown in each part; `text` is the exact note handed to the worker (F274, 2026-11-02), run through the one secret mask (`render` masks the whole text, diff hunks included; the emit masks again, idempotent), so `chars` is the masked length. Size cost: up to 12,000 characters per ask on the spine. Records from before 2026-11-02 have no `text`; the Audit reads them as "not saved (older run)". Written right before the ask runs, only for an ask that receives a note; no cost fields, no verdict. Absent only for an ask that has no note to give; there is no switch (the carry memo is always on). The prose rules are under "Carry note".

#### `ctx-index` — the run's one index attempt (`src/planrun.js`)

One report-only spine record per run: `{type:'ctx-index', indexed, files?, ms, error?}`, written for the FIRST index attempt at worker setup (every run indexes at start since litectx 0.41 made `index.db` lazy; later per-ask refreshes are unrecorded). `indexed` is `LiteCtx.indexed` after the attempt, `files` the count the index reported, `error` the clipped message of a failed pass (the run goes on without function ranges). The worker is told nothing.

### `replayRun(spineEvents, auditEvents?, { runId? })` / `formatReplay(summary)` / `summarizeForAllLine(summary)` / `formatAllLines(entries)` — `src/replay.js`

`summarizeForAllLine(summary)` reduces one `replayRun` summary to one `--all`/directory-
listing row's raw field strings (`id`/`job`/`shape`/`class`/`model`/`outcome`/`spend`/
`wall`/`steps`/`reason`); `formatAllLines(entries)` renders every row `listSpines` (below)
built for one directory as a fixed-column aligned table, with `<name>  not-a-spine` lines
interleaved at their original position for any file that didn't look like a spine. Both
are PANEL-BUILD.md P0 additions to the package root: they already existed inside
`src/replay.js` (built for `scripts/run-replay.mjs`'s own `--all` mode) but were not
re-exported until this rung, alongside `src/replayio.js` below.

PRD build-list item 6: today no failed run can be reconstructed in under five minutes — every
byte is on disk (the spine JSONL + its gate-audit sidecar) but only hand-slicing JSONL reads it.
`replayRun` is a report-only reader over BOTH files: **reads only, mints no verdict, writes
NOTHING to the spine**, same posture as `runBehaviour` above, which it reuses rather than
reimplements for the tool-call breakdown. It returns one plain object:

```
{ runId, job, goal, budgetUsd, specHash, branch, verdictType, model, code,
  outcome, stopReason, spentUsd, spendComplete, draftSpentUsd, wallMs, chainClock,
  resumed, resumeSeed, thisFileSpend, spendMismatch,
  timelineKind: 'steps'|'iterations', replans, close,
  steps: [{ id, occurrence, outcome, rounds, toolCalls, checks: {passed, failed},
    treeChanged, wallMs, spentUsd, unpricedRounds, tripped }],
  iterations: [{ iteration, verdict, boundary, closeStage, rounds, toolCalls,
    wallMs, spentUsd, unpricedRounds, tripped }],
  ending: { record, before /* the 3 records before it */, escalation },
  lastEscalation, behaviour, memoryCache, skipped }
```

**`verdictType`/`model`** (F117, PRD TODO #20 — hamr blessed the whole item verbatim, landed
2026-08-25): `verdictType` reads `job-start.verdictType` (`src/run.js:303`) — a REQUIRED spec
field (`src/job.js:552` reds `missing-required` before job-start ever fires), so `null` here
means only "this spine predates the field" (measured: `u-msdsmkid`, an Aug-3 archived run),
never "unset". `model` reads `job-start.model`, present only when the shell-owned provider
binding itself carried a `.model` string at job-start time — `src/planrun.js:76`'s own comment
documents bare-agent's Loop reading `baseProvider.model` directly off that same object, so it is
a real, citable, synchronously-available property, not a guess; a native/clipipe call path (or
any provider double with no such field — measured on `tests/helpers.js`'s `scriptedProvider`)
legitimately has neither, and this reader reports that honestly rather than defaulting one in.
`formatReplay` prints both right after `shape:` — `class:   softgreen` / `class:   not recorded
(pre-F117 spine)`, `model:   claude-sonnet-5` / `model:   not recorded`
(the two "not recorded" wordings are deliberately different: a missing `verdictType` is always
an archive-age gap, a missing `model` can happen on any spine, old or new). `--all` gains a
`class` column right after `shape` and a `model` column right after `class` (the verdict class /
the model string, or `-`) — `model` is kept FULL, never truncated, unlike the compact `reason`
column: a wrong or uncertain model reading is exactly the thing a directory-wide scan needs in
full, not cut.

**`draftSpentUsd`** (hamr's ruling 2026-09-28, "one cap covers drafting + run") reads
`job-start.draftSpentUsd` — `null` on every run that never drafted through the panel/`bareloop
author` (the common case, and every spine predating the field), the drafting spend FLOOR
otherwise. Never `priorSpentUsd` (that key drives `resumed` below — see `runJob`'s own doc) and
never folded into `spentUsd`. `summarizeForAllLine`'s `spend` column and every panel money
display route this through `moneyWithDraft` (above).

**`code`** (F118, the run→code direction — the commit→run direction is the prompt-commit
check's `Failure:` run-reference rule; the two are companion halves of one loop, built the
same day). `codeVersion()` (`src/codeversion.js`) is a pure, $0, no-shell reader: `version`
is bareloop's own `package.json` version (resolved off `import.meta.url`, never a hardcoded
path — works whether this module is imported from `src/` or from an installed
`node_modules/bareloop`); `sha` is read straight off `.git/HEAD` (following a symbolic ref
to its loose ref file, falling back to `packed-refs` when the branch has been packed) **only
when `.git` is a real directory at the package root** — a dev checkout has one, an
npm-installed copy does not, and that absence reads as `sha: null`, honestly, never a guess.
`dirty` is always `null`: whether the tree has uncommitted changes cannot be known without a
shell, and this module NEVER shells out — `run` is the one locked verb (hamr's law targets
what the agent can DO, not how it's written), and a report-only field is not a license for
the library to grow a shell seam. `null` is reported here rather than a defaulted `false`,
because a faked "clean" reading is a worse lie than an honest "don't know."

`job-start` (`src/run.js:303`) carries `code: {version, sha}` alongside F117's
`verdictType`/`model` (`dirty` is intentionally omitted from the spine — it is always
`null`, and a spine field that can only ever hold one value is not worth a byte).
`replayRun` reads it as `{version, sha}` or `null` (absent field, an archive older than this
landing); `formatReplay` prints a `code:` line right after `model:` — `code:    bareloop
0.14.0 @ 43f2812` on a spine with a real sha, `code:    bareloop 0.14.0 @ sha unknown` when
`sha` is null (an npm-installed run), `code:    not recorded (pre-F118 spine)` when the
whole field is absent. `--all` gains no new column for this — the row is already at hamr's
named limit.

**Unknown money/time is always `null`/`unknown` — never `0`, and a partial sum is never stamped
exact** (F6's rule, carried through every level this module reports at): `spentUsd`/`wallMs` are
`null` when the run's own `job-end` is absent or carries no figure; `spendComplete` reads `false`
whenever `spentUsd` is `null`, regardless of what the record's own flag says. The SAME rule
governs one occurrence/iteration's own `spentUsd`: it sums `worker-round.costUsd`
(`src/planrun.js:2288-2297`) over records strictly inside that occurrence's own `seq` window —
a single `null` `costUsd` anywhere in the window makes the WHOLE occurrence's `spentUsd` `null`
(`unpricedRounds` names how many), never a partial sum. Zero rounds in the window is a real `$0`,
not an unknown one.

`stopReason` is `null` on a green/already-green outcome; otherwise `category — decision —
detail` from the last `escalation` record, every part present that record actually carries
(`category` dropped when it duplicates the outcome already shown beside it; `detail` trimmed at
400 chars with an explicit `…[+N chars]` marker, never silent) — `decision` alone is the generic
one-line prose every category shares ("the provider path failed mid-run…" fires for every
`provider-red`); **`detail` is what actually killed THIS run** (a TLS "bad record mac", a
specific mypy error) and is the reason a stop is explained, never the decision prose alone.
Falls back to the bare outcome string for a pre-escalation red (`plan-red`/`job-red`/
`smoke-red`). `ending.escalation` carries that same last escalation record whenever it falls
outside the fixed 3-before window (common on a run that keeps emitting bookkeeping records after
its real failure) — never silently dropped. `lastEscalation` is the same raw record exposed
unconditionally (not gated on the window check) — `summarizeForAllLine`'s `reason` column reads
it directly rather than re-deriving from `ending`.

**A step id can recur** (a replan re-executes the same step): each `step-start`..`step-end` pair
is its own **occurrence** (`occurrence: 1, 2, …`), and every field on it — `rounds`, `toolCalls`,
`checks`, `treeChanged`, `wallMs`, `spentUsd` — is scoped to records strictly between THAT pair's
own `seq` (the spine's monotonic per-record counter, never `ts` — every record in one spine
shares the same seq counter, so it is an exact ordering where two same-millisecond `ts` stamps
are not), never pooled across every occurrence sharing the id. `rounds` counts real
`worker-round` records (`phase === 'step:<id>'`), never the declared cap; `toolCalls` is the one
thing still windowed by `ts` (the gate-audit carries no `step` or shared `seq`). `tripped` is the
last `escalation` whose `seq` falls inside the occurrence's window — `{category, detail}` (plus `ladder: true`
when the escalation is the step ladder's own strike-limit stop, which is also category `cap-halt` but carries
`spend.strikes`; a money cap's escalation does not), with
`detail` falling back to `decision` when the escalation site carries no `detail` at all (a
ladder-exhaustion `cap-halt`, `src/ralph.js`, is the measured example — without the fallback the
tripped line would print a bare category and hide the real reason).

**A run whose spine carries no `step-start` at all** — the plan's only step was
already-green-skipped on a resumed leg, or a genuinely loop-only shape (measured: `u-msf70nei`,
a resumed leg whose one step was already proven and only the CLOSE-FIX loop ran) — has
`timelineKind: 'iterations'` and `iterations[]` populated from `iteration-start`
(`src/ralph.js:583`) instead: each row runs from one `iteration-start` to the next
`close-verdict`/`run-end`/`escalation` (`src/ralph.js:674,577/657/676/698`), whichever comes
first by `seq`. `steps`/`iterations` are never both populated — exactly one is non-empty. Each
iteration's own `closeStage` (`{verdict, stages}`) is set when a `close-verdict` ended it, distinct
from the run's FINAL `close` (below).

**`close`** is the run's real, final close — resolved by picking the LAST (by `seq`) record
among every `close-verdict` that carries an ARRAY `stages` field and every `outer-close`
(`src/planrun.js:3296`). A `close-verdict` with NO `stages` came from a PLAN STEP's own
micro-loop, judged by the exit evaluator instead of a command (`src/planrun.js:2907`) — never
"the close". Picking by `seq` rather than preferring `outer-close`'s TYPE matters: `outer-close`
is the PRECHECK against the real close, fired once before the fix loop even starts, so when it
reads red the fix loop's own staged close-verdicts run strictly AFTER it — measured on
`u-msf70nei`, whose `outer-close` (seq 14) reads `needs_revision` but whose fix loop's own final
close-verdict (seq 97, LATER) reads `satisfied`, which is what the run actually ended on
(`job-end.outcome:'green'`). A run that never reached ANY close (e.g. `u-msdsmkid`, stopped by a
step-variance meter before `judgeClose()` ever fired) resolves `close: null`, printed as `none —
the run ended before any close ran` — never omitted.

`replans` prefers `plan-executed.replans` (`src/planrun.js:2688`) and falls back to counting
`materials` records stamped `phase:'replan'` (`src/planrun.js:2520`) when that field is absent —
an older archived spine can predate the field (measured on `u-msdsmkid`, an Aug-3 run). `branch`
reads the last `work-branch.branch` (`src/planrun.js:1589`) or `null` when absent — also measured
missing on the same era of archive, before the work-branch rung landed.

`wallMs` is THIS FILE's own `job-start`→`job-end` span, labeled `(this file)` — on a RESUMED leg
that is only the latest engagement, not the whole signed chain. `chainClock` is the other true
number: the SIGNED wall read off the run's own clock record — `wall-halt` when present (the
TERMINAL reading, taken at the moment the wall stopped the run; `src/planrun.js:1269`'s
`emitWallHalt`), else the single `wall-clock` record every run emits near its start
(`src/planrun.js:1203`) — both spread from `clock.report()` (`src/clock.js:235-247`: `bounded,
requestedMs, closeStages, enforcedMs, elapsedMs, remainingMs`). `elapsedMs` on either is
chain-scoped by construction (`createClock`'s `priorElapsedMs` fold, `src/clock.js:174`), so it
can legitimately exceed this file's own `wallMs` on a resumed run. `wall-halt`'s reading is
end-of-run-honest, so `formatReplay` states it plainly: `clock: 60m04s of 60m00s signed (chain,
from wall-halt)`. `wall-clock`'s reading is taken at the TOP of the engagement (chain time
already inherited, not this run's own duration) — printing that under the same template read as
"this run took 0 seconds" on a cold run, so it gets its own honest wording instead: `clock: 30m00s
signed · 0.0s inherited from prior legs at start (from wall-clock; no end-of-run reading in this
file)`.

**Money carries the identical split** (hamr, 2026-08-25): a RESUMED run's `job-end.spentUsd` is
the CHAIN total (prior legs folded in — `src/run.js:227`'s `chainFoldUsd`, seeded from
`job-start.priorSpentUsd`), which can never equal this ONE file's own rounds — measured on
`u-msf70nei`: header `spentUsd` reads `$5.3389` while its own 55 `worker-round`s sum to exactly
`$1.2127`. `resumed` is true when the run has more than one leg, or its `job-start` carries the `priorSpentUsd` key at all
(its PRESENCE, not `> 0`: a resumed run whose prior leg spent exactly $0 still carries `priorSpentUsd: 0`; `src/replay.js`) — deliberately NOT `resume-seed`'s presence: `resume-seed` (`src/planrun.js:2622`) is a
NARROWER record, fired only when a plan is actually reloaded mid-flight, and its absence does not
mean "not resumed" — measured directly on 4 real archived runs (`litectx-maintainer-bareloop`'s
`msx7xoe0`/`msx87qqs`/`msxf9129`/`msxf2mwi`) that carry a real `priorSpentUsd` fold with NO
resume-seed record at all. `resumeSeed` (when present) supplies the DETAIL —
`{phase, completed, skipping, divergence}` — printed as `resumed: yes — phase close, 1 of 1
completed step(s) skipped`; a resumed leg with no resume-seed record still reads `resumed: yes
(no resume-seed detail recorded)`, honestly, rather than falling back to `no`. `thisFileSpend`
prefers `job-end.engagementSpentUsd` (F103, `src/run.js:284` — this engagement's own fold-out
spend) when the record carries it, falling back to summing this file's own `worker-round.costUsd`
when it does not (measured absent on `u-msf70nei` itself); an unpriced round anywhere in THIS
FILE makes the figure `null` regardless of source (F6, never a partial sum stamped exact) — both
figures print on the `spent:` line, each labeled with its source, never one silently standing in
for the other. `spendMismatch` is the same-class check for a NON-resumed run: there is no fold to
explain a gap, so `job-end.spentUsd` disagreeing with this file's own summed rounds by more than
$0.0001 is a genuine finding, printed as `MISMATCH vs job-end`, never hidden — measured across
every non-resumed run in the available archive (aurora-u, bareagent-u, litectx-maintainer): zero
trip it. `--all`'s spend column stays the chain total (what a directory scan asks first) but
marks a resumed row with a trailing `*` on its id, with one footnote line
(`* resumed run — spend is the chain total, see detail`) printed once, only when the listing
holds at least one such row.

`formatReplay` renders the full page: a header block (`goal:`/`shape:`/`signed:`/`branch:`/
`resumed:`/`outcome:`/`spent:`, every absent field printing the literal `none recorded` — never
blank, never a fabricated `0`), a `TIMELINE (steps)` or `TIMELINE (iterations — loop-shape run)` section with
its own column-header row (`#  step  result  rounds  tools  checks  tree  wall  spend`, or the
iteration equivalent without `checks`/`tree`) and a `↳ tripped:`/`↳ close:` line under any row an
escalation or close fell inside, a `CLOSE` section (never omitted — `none — the run ended before
any close ran` when nothing ever closed; the failing stage, if any, prints FIRST with `✗`, the
rest `name OK`), `ENDING` (last record + 3 before it, plus an out-of-window escalation), the
`BEHAVIOUR` block, and a `MEMORY-CACHE` line **always printed** — the existing wording when the
run carried a record, `not armed on this run` otherwise. An absent record is never silent.
`RESULT` words are `GREEN`/`RED`/`UNKNOWN` — `satisfied`/`green`/`already-green` read GREEN,
every other non-null value reads RED.

`summarizeForAllLine(summary)` builds one `--all` row's raw fields (`id, job, shape, outcome,
spend, wall, steps, reason`) — `shape` is `plan`/`loop` (from `timelineKind`, never the
always-literal-`'plan'` `job-start.shape` field); `steps` is a bare count for a plan-shape run,
`"N it"` for a loop-shape one; `reason` is `category — <first clause of detail, cut at 60 chars,
plain "…", no [+N] marker>` off `lastEscalation` — **`detail` only, never `decision`** for this
column specifically (unlike the full report's `↳ tripped:` line, which does fall back to
`decision` — this compact row has no room for both and the coordinator's own ruling keeps
`decision`'s generic per-category prose out of it); `-` on a green row; the distinct, literal
`no job-end (killed mid-run)` when the spine never reached a `job-end` at all (`outcome` itself
is `null`) — not folded into the ordinary escalation case. `formatAllLines(entries)` renders every
row as a FIXED-COLUMN, ALIGNED table with a header row (never CSV — columns are padded, not
delimited; the header's own label lengths count toward the column widths) plus any
`<name>  not-a-spine` lines at their original position (unpadded — a filename carries no
outcome/spend/wall of its own). No header prints when there are zero real spines in the listing.

`scripts/run-replay.mjs <spine.jsonl>` resolves the sibling `-gate-audit.jsonl` automatically and
prints the full report; `--all <dir>` is **name-agnostic** — the patient corpus does not agree on
one filename convention (`u-<id>.jsonl`, `battery-A1-<id>.jsonl`, `l2accept-L1-<id>.jsonl`,
`reuse-<id>.jsonl`, `types-screen-C-<id>.jsonl`, …), so a spine is identified by CONTENT: any
`.jsonl` that is not a sidecar by name (`*-gate-audit.jsonl`, `*.lag.jsonl`) and whose records
include a `job-start` (present on every real spine checked, nested wrappers included) or
`run-start` (present on most, absent on a run that died before ralph's first iteration). A
`.jsonl` matching neither is printed as `<name>  not-a-spine` — never silently dropped or
misread as an empty run. Both modes mirror `scripts/behaviour-readout.mjs`'s own malformed-line
handling (skip-and-count, never throw).

**F117's PRD TODO #20 is now landed in full**: both the verdict CLASS and the worker MODEL
name are surfaced (see `verdictType`/`model` above) — hamr blessed the item verbatim
("1") on 2026-08-25, so the spine-WRITER change to `job-start` (`src/run.js`) that a
report-only reader would not otherwise make on its own authority went in with his explicit
word. `judgedCount` on a close-verdict was never a reliable stand-in for the class either way
(it appears on plain green closes too, not only softgreen ones) — this reads the real
declared field instead.

**Transport retries and floor reasons (F119, live-proven 2026-08-25)**: every
`transport-retry` record (`src/planrun.js:126`) whose `seq` falls inside a step's or
iteration's own window prints a `↳ transport retry ×N (recovered|not recovered|partially
recovered) — <first 80 chars of the error>` line under that row — the same open-interval
`seq` windowing `windowSpend` already uses for rounds. A retry whose `seq` falls outside
every occurrence window (e.g. during the scout/plan phase) is counted instead under the
`TIMELINE` header as `transport retries outside steps: N`, printed only when that count is
non-zero. The header's `spent:` line, whenever `spendComplete` is `false`, appends
`· floor because: <reason(s)>` — derived from the spine, never guessed: `transport retry
×N` (any `transport-retry` record), `unpriced round(s)` (a `worker-round`/`judge-round`
with non-finite `costUsd`), `cut mid-call` (a `wall-halt` record with `cutMidCall:true`),
`stall` (a `stall` record), `prior leg floor` (`job-start.priorSpendComplete === false`) —
every cause that actually shows evidence prints, never just one; a floor with no derivable
evidence on this spine (an older archive, or a resumed leg's floor inherited from a file not
in hand) prints `· floor (reason not in spine)` instead. `--all` adds no new column: a run
that carried any transport retry gets ` ⟲N` appended directly after its outcome word (same
posture as the resumed `*` on `id`), with one footnote
(`⟲N transport retry(ies), recovered inline — see the full replay for detail`) printed once
when the listing holds at least one such row. Live-proven on `u-mt8yk53k` (F119): two
recovered TLS `bad record mac` retries, both inside step `fix-mypy-strict`'s window —
`floor because: transport retry ×2` and `green ⟲2` in `--all`, on a run that finished green.

```js
import { replayRun, formatReplay } from 'bareloop';
const spine = fs.readFileSync(spineFile, 'utf8').trim().split('\n').map(JSON.parse);
const audit = fs.readFileSync(auditFile, 'utf8').trim().split('\n').map(JSON.parse);
console.log(formatReplay(replayRun(spine, audit, { runId: 'mszcthk1' })));
```

### `replayOne(spinePath, opts?)` / `listSpines(dir)` / `readHistoryLog(file)` — `src/replayio.js`

PANEL-BUILD.md P0, the rung's last task: the IO layer `replayRun`/`formatReplay` above
never had — resolving a spine's gate-audit sibling on disk and reading it, and listing
which `.jsonl` files in a directory are spines at all. This is the module `bareloop
replay` and `bareloop history` are both thin callers of (previously duplicated ad hoc: a
`readFileSync` inline in `src/cli.js`'s own `doHistory`, and a second copy of this exact
IO logic living only in `scripts/run-replay.mjs` with no library form and no `bareloop`
command over it — the gap PANEL-BUILD.md's own measured table named). Every function here
is pure IO + content detection; the actual reconstruction is `replayRun`'s alone (above) —
nothing here recomputes a field `replayRun`/`runBehaviour` already derive.

`src/replayio.js` also holds lower-level plumbing (`parseJsonl`, `isSidecarByName`,
`looksLikeSpine`, `resolveSiblings`) that the three functions below compose internally —
a raw JSONL parser, a filename predicate, a content predicate, and a sibling-path
resolver. These are deliberately **not** re-exported from the package root: they are
implementation steps, not their own adopter-facing promise, and each is exercised (and
importable) directly from `src/replayio.js` by this repo's own tests.

- **`replayOne(spinePath, { preParsedSpine?, skipAudit? })`** → `ReturnType<replayRun>`.
  Reads the spine (+ sidecar unless `skipAudit`) and hands both straight to `replayRun`.
  `skipAudit` (carried over from the script this replaces, PR #23 review item 5): a
  directory listing never opens a run's sidecar at all, since `summarizeForAllLine` reads
  none of the audit-sourced fields — reading every run's sidecar in a `--all` listing was
  pure unused I/O, multiplied by every spine found.
- **`listSpines(dir)`** → `Array<{kind:'spine', row: ReturnType<summarizeForAllLine>} |
  {kind:'not-a-spine', name}>`, one entry per `.jsonl` file found directly in `dir` (not
  recursive) that is not a sidecar by name. Feeds `formatAllLines` directly.
- **`readHistoryLog(file)`** → `{rows, skipped}`. The one reader for a bundle's
  `history.jsonl` (`src/bundle.js`'s `appendHistory`); replaces `bareloop history`'s former
  hand-rolled `readFileSync`/split.

```js
import { listSpines, replayOne } from 'bareloop';
import { formatAllLines, formatReplay } from 'bareloop';
console.log(formatAllLines(listSpines('/path/to/patient-repo')));
console.log(formatReplay(replayOne('/path/to/patient-repo/u-mszcthk1.jsonl')));
```

### `PROMPT_REGISTERS` / `isPromptFile(path)` — `src/promptregisters.js`, and the prompt-commit rule

PRD build-list item 5 (TODO #8), Q9 answered (hamr, 2026-08-25): "a check". A commit that
changes a **prompt register** — one of the model-facing system/strategy/instruction
strings a worker or judge actually reads (`SCOUT_SYSTEM`, `AUTHOR_SYSTEM`,
`PERSONA_TOOLS`, `READ_SHIM_STRATEGY`, and their neighbors — the full, verified list is
`PROMPT_REGISTERS` in `src/promptregisters.js`) — must say, in its own message, three
things: what failure caused the change, what it addresses, and what it corrects.
Convention-only was rejected: doctrine already on record is "a frozen rule without a
wired detector is prose." `isPromptFile(path)` is the pure predicate the check runs
against; both are exported from `bareloop`'s root so the inventory has exactly one home.

hamr's addition (2026-08-25, same day): the `Failure:` line must ALSO cite the **run**
that caused the change — `run <id>` or `run u-<id>` (case-insensitive at the `run`
keyword, multiple refs fine), matched by `\brun\s+(u-)?[a-z0-9]{8}\b` (tightened from an
initial `{6,12}` margin after a PR #23 review found the margin loose enough to accept
plain prose — "run failed" is 6 lowercase letters, satisfying `{6,12}` outright — to the
measured exact shape: every real archived id is exactly 8 characters. A per-id digit
requirement was proposed in that same review and rejected: 23 of 130 re-sampled real ids
carry no digit at all, `msdsmkid` among them — a real archived run cited by name
elsewhere in this repo — so requiring a digit would reject genuine citations). The commit
points at the run; `replayRun`/`formatReplay` (above) close the loop the other way,
turning that run id back into the whole story. A `Failure:` line with no run reference
fails with a distinct message: `Failure: must cite the run that caused the change (e.g.
"Failure: run mszcthk1 — ...")`. FORMAT ONLY — the check never verifies the cited run's
spine file actually exists (a run's patient lives outside this repo entirely, so there is
nothing here to check it against).

Enforcement is **local only** — wired into `npm test` (see `package.json`'s `test`
script), never into `.github/workflows/*` (CI already runs `npm test`, so the rule is
enforced there without an ask-first CI edit). `npm test` itself now runs `node --test`
through `scripts/hermetic.mjs`, which strips this machine's `HOME`/git identity so a
test that leans on either fails locally instead of only on CI (F136). It also refuses a
test path that does not exist (`node --test` skips one silently, so a mistyped file could hide
behind a green count); the separate value of a value-taking flag is never read as a path. The check itself lives outside the
published package, at `scripts/prompt-commit-check.mjs` (pure decision logic in
`scripts/promptcommitlib.mjs`, `scripts/` is not in `package.json`'s `files`, so none of
this ships):

```
node scripts/prompt-commit-check.mjs --range origin/main..HEAD   # validates every commit
                                                                    # in the range that
                                                                    # touches a prompt file
node scripts/prompt-commit-check.mjs --message-file .git/COMMIT_EDITMSG
                                                                    # commit-msg hook mode:
                                                                    # validates one message
                                                                    # against staged files
```

A compliant message:

```
fix: tighten PERSONA_TOOLS

Failure: run mszcthk1 — worker read the arbiter spine after being told it was denied
Addresses: PERSONA_TOOLS did not name the spine file explicitly
Corrects: spells the denied paths from ARBITER_BOOK_STORES
```

A commit that touches no prompt-register file is passed without inspecting its message.
An unresolvable `--range` (no such ref — a fresh clone with no `origin`, a detached
checkout that never fetched) is a **skip**, printed and exited 0: a missing baseline is
not a rule violation, never a red.

### Bundles — export a job, run it elsewhere (`src/bundle.js`, `src/cli.js`, `bin/bareloop.mjs`)

Every function this section discusses by name is exported at the package root
(item 34 L20):

```js
import {
  absolutePathLiteralsOf, appendHistory, bless, bundleHash, checkBundleDeps,
  checkCloseAbsolutePaths, checkCloseByteSignature, checkEnvelope, checkStageByteSignature,
  exportBundle, hashCloseScriptBytes, readBundle, readCloseScripts, resolveBundleSpec,
  signCloseScripts, verifyBlessing,
} from 'bareloop';
```

`docs/product/EXPORT-BUILD.md` (frozen build spec, 2026-09-05). A **bundle** is a plain
directory that ships a proven job — spec, close scripts, and registry history — so it can
run on a different machine without this repo. `npm pack` is its shipping form (there is no
separate tarball step).

```
<job>.bareloop/
  manifest.json       { schema:"bundle-v1", job, exportedAt, bareloopVersion, files:{...}, bundleHash }
  spec.json           the job spec; close[].cmd rewritten to "node $BARELOOP_BUNDLE/close/<script> …"
  close/<script>.mjs  the close script(s), verbatim except `from '../src/…'` → `from 'bareloop'`
  bridges/*.json      the job's whole registry history for this job name (greens and reds)
  README.md           the operator questions, in the order `bareloop run` asks them
  blessing.json        absent at export; written by the run that first greens it
  history.jsonl        absent at export; one line appended per `bareloop run` on this machine
  runs/<runid>/        absent at export; one per RUN (a resume continues it) — spine.jsonl, gate-audit.jsonl,
                       close/ (the close's books) and run.json ({runid, worktree, seed, repo, at})
```

**`bundleHash`** = sha256 over the sorted `path:contentSha256` lines of exactly `spec.json`
and every `close/*` file (`hashFilesMap` in `src/bundle.js`) — nothing else. `manifest.json`,
`README.md`, `bridges/*`, `blessing.json`, `history.jsonl` and `runs/` are all **outside**
the hash on purpose: they are records, not the arbiter. This is the one signature a human
approves and the CLI stores.

**Code-vs-spec, verified by reading `src/bundle.js`/`src/cli.js`:** `exportBundle` DOES write
a `package.json` (name/version/`dependencies: {"bareloop": "^…"}`, `private: true`, `type:
"module"`), outside `bundleHash` on purpose (editing it never trips `bundle-tampered`) — this
corrects an earlier, now-stale reading of this section that claimed no `package.json` was
written; `tests/bundle.test.js` proves both the write and the hash-exclusion directly. The
`runs/<runid>/` directory (this run's relocated `spine.jsonl`/`gate-audit.jsonl`,
written by `bareloop run`, step 6 below; `run.json` records where the worktree is, for a resume) is real and live but is not in the frozen spec's
layout table at all. `history.jsonl`'s row also carries `bundleHash` and `approveHash`
(the POC-fact correction, below) beyond the fields the original layout table named.

#### `src/close-integrity.js` — close-absolute-path (M1) AND close-bytes signature (M2)

Shared by `src/bundle.js` (export time) and a $0 run-start precheck inside `runPlan`
(`src/planrun.js`) — every job, not only exported bundles, refuses at $0 (before the
close-first precheck, before any provider call) when a close script's CONTENT bakes in an
absolute path that exists on disk. Two spellings of the same rule is exactly how F129
shipped an export-only guard while every non-exported job stayed exposed.

**Scope (widened 2026-09-06, PRD item 27/M2, an orchestrator audit):** a close script is
addressable — visible to `readCloseScripts`, `checkCloseAbsolutePaths`, the sha256
fingerprint, and `signCloseScripts` — when its `cmd` is EITHER an interpreter
(`node`/`sh`/`bash`/`python`/`python3`/`npx`) followed by a non-empty argv[1], OR a bare
cmd whose argv[0] ITSELF is an absolute path (a `.sh`/other directly-executable close
script, no interpreter prefix — e.g. `jobs/aurora-testgen-cold.json`'s close). A relative
bare executable (`true`, `pytest`, `npm test`) names no file at all and stays out of
scope, on both halves, exactly as before. The shape test itself
(`closeScriptCandidateToken`, `src/validate.js`) is shared with `src/job.js`'s sha256
demand so the demand and the detectors can never drift apart about which stages are in
scope.

**Documented limit (PRD item 34 L3):** `npx` is one of the recognized interpreters, and the
path-shaped test only asks for a `/` or a known script extension — so a close command like
`npx @scope/pkg` reads its scoped package name (`@scope/pkg`) as the addressable token,
because it contains a `/`. That token is not a real file on disk, so `signCloseScripts`
finds nothing to hash and such a close can never be signed. This is KEPT as a documented
limit, not fixed: it fails safe (a close that cannot be signed cannot run unsigned either)
and no shipped job uses an `npx @scope/pkg`-shaped close command. Spell such a close as a
script path (`node ./close/run-pkg.mjs`) or an unscoped command instead.

| function | args → returns | notes |
|---|---|---|
| `absolutePathLiteralsOf(source)` | close script text → `string[]` | the scan itself (moved here from `src/bundle.js`, which now imports it) |
| `readCloseScripts(spec, cwd)` | resolved job spec + cwd → `{ stage, path, bytes, sha256 }[]` | resolves every addressable `close[].cmd` (see scope above) to its absolute path and bytes off disk; a relative path resolves against `cwd`. Never throws — a missing/unreadable script reports `bytes: null`. `sha256` (M2, additive) is the stage's own signed field verbatim, or `null` |
| `checkCloseAbsolutePaths(spec, cwd)` | resolved job spec + cwd → `{ ok: true } \| { ok: false, reds: { stage, path, literal }[] }` | the run-start check `runPlan` calls before the close-first precheck |
| `hashCloseScriptBytes(text)` | script text → sha256 hex | the ONE formula every M2 consumer uses (minting, the run-start check, the runtime re-verify, the export mismatch check) — hashing the utf8-decoded text agrees with hashing the raw file bytes because a close script is always valid UTF-8 |
| `checkCloseByteSignature(spec, cwd)` | resolved job spec + cwd → `{ ok: true } \| { ok: false, reds: { stage, path, expected, actual }[] }` | the $0 run-start integrity check (PRD item 27): every signed `close[].sha256` must match the script's bytes off disk RIGHT NOW. `runPlan` calls this alongside `checkCloseAbsolutePaths`, before the close-first precheck and before any provider call — a mismatch reds `close-tampered`. An unreadable signed script reads `actual: null` and is STILL a red (never silently "fine") |
| `checkStageByteSignature(stages, cwd)` | a close stage chain + cwd → same shape as above | the narrower re-verify `runPlan`'s `runCloseStages` wrapper runs before EVERY close execution (precheck, preflight, check-passes, and the close-fix loop all go through this one seam) — a mismatch short-circuits to a `close-tampered` verdict in the same shape `runClose`/`runStages` render, so it rides out through the existing `CLOSE_FAULTS` machinery exactly like `crashed`/`timed-out`/`killed` |
| `signCloseScripts(spec, cwd)` | resolved job spec + cwd → `{ ok, spec, changes: {stage,path,old,new}[], missing: {stage,path}[] }` | the PURE minting helper: fills `close[].sha256` from disk for every addressable stage. Never writes anything itself — `scripts/sign-close.mjs` is the thin CLI wrapper that gates on `--write`. A `closeDecl` spec (no script path to sign) returns `ok:false` unchanged |
| `checkCloseDirRequired(spec, cwd, closeDir)` | resolved job spec + cwd + the runner's `closeDir` (or `null`) → `{ ok: true } \| { ok: false, reds: { stage, path }[] }` | PRD item 27/M3 Part B: scans the same addressable-script bytes `readCloseScripts` reads for the literal substring `BARELOOP_CLOSE_DIR` — a script that mentions it needs a real `closeDir` or it would run against `undefined`. A script that never mentions it carries no demand |
| `CLOSE_DIR_ENV_VAR` | `'BARELOOP_CLOSE_DIR'` | the ONE spelling `checkCloseDirRequired`'s scan and `runClose`'s env-set (`src/ralph.js`) both use |

#### `src/closetimeout.js` — close timeout: autoset + signed override (M3)

hamr's ruling (2026-09-06): *"both … autoset and can be override, same like api pricing"*
— the guesstimate-plus-loud-sign-plus-customer-override shape (F113), never a hidden
defaulted knob. Arbiter constants, hamr 2026-09-07 verbatim: **floor = 120,000 ms; K = 5
("2 and 5 are fine")** — never agent- or adopter-settable.

| export | shape | notes |
|---|---|---|
| `CLOSE_TIMEOUT_FLOOR_MS` | `120_000` | the floor, hamr's arbiter constant |
| `CLOSE_TIMEOUT_K` | `5` | the multiplier, hamr's arbiter constant |
| `LIBRARY_DEFAULT_CLOSE_TIMEOUT_MS` | `120_000` | `runClose`'s own un-autoset default (`src/ralph.js`'s `timeoutMs = 120_000`) — named separately from the floor above even though the two numbers agree today, because they are different claims |
| `TIMING_PREFLIGHT_CEILING_MS` | `600_000` (library default × K) | the GENEROUS provisional ceiling every stage runs under DURING the timing pass itself — never the autoset/override ceiling the run then uses, which is only known after the pass completes |
| `timeCloseStages(stages, {cwd, redact})` | → `{ perStage: {name,ms,exitCode,timedOut}[], slowestMs, slowestName, anyTimedOut }` | runs EVERY stage once, ignoring verdicts (first-red-wins stays for the real verdict precheck) — a declared/kind stage (no `.cmd`) is skipped, contributing no reading rather than a false zero. A stage that never finishes within `TIMING_PREFLIGHT_CEILING_MS` reads `timedOut: true` |
| `computeCloseTimeoutCeiling({slowestMs, overrideMs?})` | → `{ ceilingMs, source: 'estimated'\|'override' }` | `max(FLOOR, K × slowestMs)`, unless `overrideMs` is given, in which case it wins outright (may sit above OR below the estimate — not tighten-only) |
| `resolveCloseTimeoutMs({job, stages, cwd, redact})` | → `{ closeTimeoutMs, source, timing, timedOut }` | the ONE resolver `src/planrun.js` and `src/userrun.js` (lifted out of `scripts/run-u.mjs` by PANEL-BUILD.md P0) BOTH call (never two independent spellings of this precedence): a signed `job.closeTimeoutMs` wins with NO timing pass run at all; absent, a DECLARED (AI-drafted) close returns the one check limit (`CHECK_LIMIT_MS`, `source: 'check-limit'`, `timing: null`, no pass), and a command close runs the pass and the ceiling autosets. `timedOut: true` means a stage never finished the pass — the caller reds `close-timing-red` rather than trusting any number |
| `closeTimeoutBanner({ceilingMs, source, slowestMs?, slowestName?})` | → the printed line | ONE spelling for `estimated`/`override`/`explicit` (the last is the pre-M3 shell/test runtime-option escape hatch, never the signed field) — printed on every run so a silent default can never hide behind this feature the way the OLD 120s/900s defaults did |

**`scripts/sign-close.mjs`** — `node scripts/sign-close.mjs <jobs/x.json> [--write]` or
`--all` for every `jobs/*.json`. Prints the old→new `jobSpecHash` and each stage's
old→new sha256; NEVER writes unless `--write` is passed (a dry run is the default). The
agent never runs this with `--write` on its own authority — minting a close-bytes
signature is arbiter territory exactly like a budget or a wall clock, the same as the
authoring pipeline's own refusal (`src/authorjob.js`'s `assembleSpec`, which refuses a
draft carrying `sha256` the same way it refuses `close`/`closeDecl`/`verdictType`).

**`close[].sha256`** — a signed spec field (PRD item 27/M2): hex sha256 of the bytes of
the script file the stage's `cmd` names (only for an addressable cmd, per the scope
above). `validateJob` (`src/job.js`) demands it as `missing-required` on every addressable
stage and shape-checks it (`invalid-value`, 64 lowercase hex chars) even where not
demanded. It sits INSIDE the signed spec, so `jobSpecHash` covers it with no
hash-function change — re-signing a job (minting or changing this field) moves the spec
hash and needs re-approval, exactly like any other semantic edit.

##### The check limit — an AI-drafted check (hamr 2026-11-21, `src/kinds.js`, `src/closetimeout.js`)

A panel job's checks are AI-drafted (`closeDecl`, kind stages), not hand-written commands. They run under **one**
code-owned limit, `CHECK_LIMIT_MS` (`src/shell.js`, **30 minutes per command**), at every place a check runs: the drafting
seed read, the signing gates (`prepareSigning`, the panel passes the same number), and the run's precheck, preflight and final
close. `resolveCloseTimeoutMs` returns it for a declared close with `source: 'check-limit'` and no timing pass (the pass cannot
time a kind stage, which used to read 0 and fall to the 120 s floor); a signed `job.closeTimeoutMs` override still wins. The AI no
longer writes a limit (F393): a `params.timeoutMs` on an OLD signed spec still loads but `effectiveTimeoutMs` ignores it. The limit is not in the draft or the signature and is never
compared to `maxWallMs`: the `wall-under-close-timeout` refusal does not fire for a `check-limit` close (the Time cap does not
pay for tests). A hand-written command close (`job.close`, `src/ralph.js` `runClose`) is untouched: the 120 s floor x K autoset.

- **Still-running note.** Past `CHECK_NOTE_AFTER_MS` (5 min) and every `CHECK_NOTE_EVERY_MS` (1 min) a running check is announced
  by `checkRunningNote({elapsedMs})`: `Tests are still running (7 min so far).` Report-only: drafting hears it as
  `onPhase('check-running', {call, elapsedMs, text})` (the panel shows it as the running step's line; the signing gates step
  too), a run writes a `check-running` spine record `{elapsedMs, text}` (no reader decides anything from it). A run also writes `check-start` when a declared check pass begins. The Run tab's block shows a NOW row only while the run is live: the run detail's
  `now` (`src/panel/server.js` `nowOf`) is `Running your tests · M:SS` (the newest record is a `check-start` or a `check-running` tick), `AI working · M:SS` (the nearest phase marker is an `iteration-start`) or `Drafting · M:SS` (a `materials` record, until the plan is accepted), in 30 s steps, else `null`; it is `null` once the run ends.
- **The box.** A check's command (`command-exit`, `count-not-worse`) runs in its own process group; the limit, `ctx.signal` (an
  `AbortSignal`: the panel's Abandon, the run's Stop) and a dying owner (`exit`, SIGINT, SIGTERM, SIGHUP while a box is live) each kill
  the WHOLE group: SIGTERM, SIGKILL after 2 s, and SIGKILL again once the leader is gone (a child that ignores SIGTERM). A run's Stop is
  polled once a second while a declared check runs; a Stop inside the precheck or the preflight ends the run `stopped`.
- **After a kill, the box is checked** (`boxMembers`, the process table). A survivor is typed on the stop detail (`survivors: [pid]`) and
  said only then: `Some test processes did not stop: pid 4812, 4815. To stop them: kill 4812 4815` (`survivorsText`).
- **Plain words on a timeout** (`checkTimedOutText(limitMs)`): `Your tests did not finish inside 30 minutes, so bareloop could not see
  where they start. Nothing ran and no run money was spent.` The minutes come from the typed `limitMs` on the stage detail (the limit
  that really bound the check). A STARTING check that hit it stops the draft (`authorClose` stop `check-timed-out`, reds
  `{code: 'check-timed-out', limitMs, detail}`): no revise call, no declaration kept. At the signing gates the `broken-close` red carries
  `limitMs` and `signingStopText` says the same words. The drafting log's `try-refused` row carries `stops: [{stage, text, survivors?}]`.
- **Once per pass.** Each command runs once per check pass (a seed read, a close run: `ctx.cmdMemo`); stages reading the same command
  (args, env, directory and limit alike) share the result. Nothing is shared across passes, except one case: the run-start preflight loop (one close run per offered stage, over an unchanged tree) is ONE pass, so `runPlan` hands every one of its `runDeclaredStages` calls one caller-owned `cmdMemo` (an optional `opts.cmdMemo`; absent = a fresh pass, as for every other caller). That memo is created before the run-start precheck and shared by it (the precheck is its first user, so itself fresh) and the preflight loop, so a command the precheck ran is not run again by the preflight (a resumed run on a changed tree paid the suite twice before). Step exits, the fix-loop judge and the final close each take a fresh pass. One more, for ALL of them (hamr 2026-11-24): the run's ONE state file (`runStateFile`, `src/carrystore.js`, handed as `ctx.checkStore`) keeps every COMPLETED check command (any exit code; a timed-out, killed or crashed one never) under (the command's key = command, args, env, limit; the fingerprint of the files the command saw = `treeIdentity`, taken before it ran: HEAD tree + tracked diff + untracked non-ignored contents, arbiter books excluded, and for an untracked symlink what is BEHIND it, not the link), output masked by the store's one scrub, output over 8 MB not kept. The store keeps each command's first result and its newest three. Where a caller allows it a saved result for the same command on the same files stands in for a run: the run's START pass (precheck + preflight; `ctx.reuse`, so also a resumed leg and the result drafting's signing gates left there) and the signing gates themselves (`prepareSigning({ checkStore })`), and a command run in another directory (the seed worktree's baseline reading) always reads it. The seed (original code) is just another fingerprint: a `count-not-worse` stage's seed baseline is found by looking up the seed worktree's fingerprint, and a first leg whose tree is unchanged IS that reading (so a later leg on an edited tree reads the seed count from the file and runs the command once, for the current tree). THE ONE SAFETY RULE: a pass never comes from a saved result: step exits, the fix-loop judge and the final close take no `reuse`, and a satisfied precheck that used a saved result drops it and is judged again fresh. One `check-reused` spine record says in plain words when the start pass took one (the Run tab shows this leg's record above its NOW row, read from the spine's current leg only). `cmdMemo` stays only as the in-flight dedupe of one pass.

#### `src/bundle.js` — pure, no provider/process calls

| function | args → returns | notes |
|---|---|---|
| `exportBundle(o)` | `{ spec, closeScripts, registryDir, outDir, bareloopVersion }` → `{ ok, reds, dir, bundleHash, manifest }` | mints the directory above. Every check runs before anything touches disk — a red means nothing was written. **F132:** a stage carrying a signed `close[].sha256` gets it RE-SIGNED in the written `spec.json` over the RELOCATED bytes (post import-rewrite) it actually packs — not copied verbatim from the source spec. Without this, a script whose import gets rewritten (`../src/x.js` → `'bareloop'`) ships with a signature that covers the wrong bytes, and the bundle refuses itself as `close-tampered` at $0 on its very first run (the manifest hash and the spec signature disagree over two different byte strings for the same file) |
| `bundleHash(dir)` | `dir` → sha256 hex | recomputes from what is on disk right now; throws only if `dir` itself is not a directory |
| `readBundle(dir)` | `dir` → `{ ok, reds, spec, manifest, bridges, blessing, history }` | never throws; every failure is a typed red. Runs the tamper check (below) whenever both a manifest and a spec parsed |
| `resolveBundleSpec(bundle, bundleDir)` | a `readBundle` result + the bundle dir → `{ spec, approveHash }` | the in-memory `$BARELOOP_BUNDLE` → absolute `bundleDir` substitution; `approveHash` is `jobSpecHash` of the *substituted* spec, never the unresolved one |
| `checkEnvelope(spec, envelope)` | `spec` (already resolved) + `{ budgetUsd?, maxWallMs? }` → `{ ok, reds }` | tighten-only: a given number must be ≤ the spec's own |
| `capRaises(spec, envelope)` | `spec` + `{ budgetUsd?, maxWallMs? }` → `[{ field, old, new }]` | the caps an envelope would RAISE above the signed ones; `bareloop run` shows each and needs a typed `yes` / `--yes` (pure) |
| `bless(dir, record)` | `dir` + `{ bundleHash, runid, outcome, host?, blessedAt? }` → the blessing object | writes/overwrites `blessing.json`; there is only ever one, for the bundle's current hash |
| `verifyBlessing(bundle)` | a `readBundle` result → `{ ok, unblessed, reds }` | `unblessed: true` (no red) means never blessed here; a red means blessed-but-stale |
| `appendHistory(dir, row)` | `dir` + a plain object → `void` | atomic append to `history.jsonl` (`appendFileSync`, same convention as `spine.js`/`ledger.js`) |

**Every red code `src/bundle.js` can emit, and when:**

| code | fires in | meaning |
|---|---|---|
| `invalid-value` | `exportBundle` (`spec.job` missing, `spec.close` empty/absent, `outDir` exists and is not a directory), `checkEnvelope` (a given `budgetUsd`/`maxWallMs` is not a positive finite number) | a shape the caller must fix before minting/tightening anything |
| `outdir-not-empty` | `exportBundle` | `outDir` exists and already holds files — export never merges into a prior bundle |
| `registry-unreadable` | `exportBundle` | `registryDir` itself could not be read (bubbled from `loadRegistry`) |
| `no-bridge-at-hash` | `exportBundle` | no bridge named `spec.job` in `registryDir` carries a green (bridge-level or on any stored version) at `jobSpecHash(spec)` — export ships a run that actually happened, never an unproven draft |
| `close-cmd-unrelocatable` | `exportBundle` | a `close[].cmd` is not exactly `node <absolute path>.mjs …` — the one shape this module can relocate under `$BARELOOP_BUNDLE` |
| `close-script-missing` | `exportBundle` | a stage's `cmd` names a script `closeScripts` carries no source for |
| `close-script-collision` | `exportBundle` | two different close script paths share one basename — a flat `close/` directory would silently clobber one |
| `close-import-unparsed` | `exportBundle` | a close script's import is a shape this module cannot verify at all — default import, `* as ns`, mixed default+named/namespace, a bare side-effect import, a dynamic `import()`, or a relative import that does not point into `src/` (a sibling file never ships in `close/`). Fails safe rather than silently accepting what it cannot read |
| `close-import-unexported` | `exportBundle` | a close script imports a name from bareloop's own `src` that `src/index.js` does not export |
| `close-absolute-path` | `exportBundle` (F129) AND `runPlan` (PRD item 27, every job) | a close script's source bakes in a quoted string literal that is an absolute POSIX path which `existsSync` finds real on this machine and which is not under an allow-listed system prefix (`/usr/`, `/bin/`, `/sbin/`, `/lib/`, `/lib64/`, `/dev/`, `/etc/`, `/proc/`, `/sys/`, `/opt/`). **A close judges `process.cwd()` — the runner's cwd — never a path baked into the script (F8/F129):** the live defect this catches is a hardcoded `WORKDIR` making a close judge the ORIGINAL patient checkout instead of the fresh worktree it was actually pointed at, minting a fake `already-green` at $0. A nonexistent absolute-looking literal is a NAME, not a proven hazard, and is not flagged — the check is deliberately monotone and simple, not clever (see `absolutePathLiteralsOf`'s JSDoc, `src/close-integrity.js`, for its named limits: string concatenation and cross-machine-only paths are invisible to it). `runPlan` reds this at run start, before the close-first precheck and before any provider call — $0, nothing spent |
| `close-sha-mismatch` | `exportBundle` (PRD item 27/M2) | a `close[].sha256` the spec carries does not match the bytes of the script actually being packed into the bundle — the two signatures (this one, and `bundleHash`'s manifest hash over the rewritten script) cover the same bytes by two different paths and must never drift apart silently (N4's own hazard, one layer up). Only fires when a value is PRESENT and wrong; a spec with no sha256 at all reds `missing-required` upstream, at `validateJob` |
| `close-tampered` | `runPlan` (PRD item 27/M2) | a close script's bytes no longer match its signed `sha256` — checked at run start (alongside `close-absolute-path`, before the close-first precheck and before any provider call) AND before EVERY close run thereafter (`runCloseStages`'s wrapper in `src/planrun.js`, the one seam the precheck/preflight/check-passes/close-fix-loop all share). Distinct from `close-red` (a judged "no" from a working close) and from `close-crashed`/`close-timeout`/`close-killed` (the close ran and hit an instrument fault): this is decided BEFORE the close is even spawned, and it means the close that ran would not have been the one the operator approved. Registered in `CLOSE_FAULTS` (`src/ralph.js`) so it rides out through the same forbidden-zone machinery as every other close fault — never retried, never fed back as a gap |
| `close-dir-required` | `runPlan` (PRD item 27/M3 Part B) | a close script's source mentions `BARELOOP_CLOSE_DIR` (it reads its own books directory) but the runner was given no `closeDir` at all — `checkCloseDirRequired` (`src/close-integrity.js`) reuses the same `readCloseScripts` reader the other two integrity checks share. $0, run start, before the close-first precheck and before any provider call |
| `close-timing-red` | `runPlan` (PRD item 27/M3) | the $0 timing preflight (`resolveCloseTimeoutMs`/`timeCloseStages`, `src/closetimeout.js`) ran every close stage once, ignoring verdicts, and at least one never finished within the provisional ceiling (`TIMING_PREFLIGHT_CEILING_MS`, the library default × K = 600s) — the close cannot run on this machine in a boundable time. Only reachable when NEITHER a signed `job.closeTimeoutMs` NOR a caller-passed runtime override is present (both skip the pass entirely). `src/userrun.js`'s (lifted out of `scripts/run-u.mjs` by PANEL-BUILD.md P0) review door hits the SAME red on its own `accept` timing pass (F137) — it refuses the door outright rather than calling `answerReviewDoor` at all, so nothing is recorded |
| `wall-under-close-timeout` | `runPlan` (PRD item 27/M3) | `job.maxWallMs` is set and is under the EFFECTIVE per-stage close timeout just resolved (autoset or signed) — a budget under one close cannot fund its own close. `validateJob`'s own `MIN_WALL_MS` floor only bounds the un-autoset library default; this run-start check is the honest shape once the real ceiling is known, rather than a silent clamp. Does NOT fire for a declared (AI-drafted) close under the check limit (`source: 'check-limit'`, below): that limit is code's own and is never compared to the Time cap |
| `bundle-missing` | `readBundle` | `dir` is not a directory at all |
| `manifest-invalid` / `spec-invalid` | `readBundle` | `manifest.json`/`spec.json` could not be read or parsed |
| `bundle-tampered` | `readBundle` | manifest and spec both parsed, but the recomputed `bundleHash` (from what's really on disk) does not match the stored one — **the load-bearing check, N4 below** |
| `bundle-deps-missing` | `checkBundleDeps` (F128) | the bundle's own `close/` directory cannot resolve `require.resolve('bareloop')` — the bundle was installed the WRONG way (as someone else's dependency) instead of `cd <bundleDir> && npm install`. `bareloop run` calls this as literal step 1b, right after the tamper check, before the envelope check, the key, and any worktree |
| `envelope-widen` | `checkEnvelope` | a given `budgetUsd`/`maxWallMs` exceeds the bundle's own signed ceiling and no yes was given (`bareloop run` offers the raise first: type `yes`, or pass `--yes`) |
| `blessing-stale` | `verifyBlessing` | `blessing.json` exists but its `bundleHash` no longer matches the manifest's — the bundle was re-exported/edited since the run that blessed it; re-export and re-approve |

**N4 — why `readBundle`'s tamper check must run before anything else touches the bundle.**
`jobSpecHash` covers `close[].cmd` as a *path*, not the script's bytes, so a swapped close
script leaves the signed spec's own hash intact. `runJob`'s close-first precheck
(`src/planrun.js`) would then read the swapped script's fake "already green" as a genuine
one — a fake green, $0 spent, no work done, reported as success. `readBundle`'s
`bundle-tampered` red is therefore not a courtesy check: it is the only thing standing
between a swapped script and a fake green, so `bareloop run` calls it as literal step 1,
before the envelope check, before the blessing check, before any key is read, before the
worktree, before the engine is ever reached.

#### The CLI — `bareloop export | run | history | replay | run-u | interview | author`, `bin/bareloop.mjs`

`bin/bareloop.mjs` is a ~10-line adapter: it supplies the real `deps` (real `env`/`stdout`/
`stderr`/`cwd`/`stdin`) and turns the returned number into `process.exitCode` — never
`process.exit()`, which can discard queued stdout under a slow reader. All logic lives in
`src/cli.js`'s `main(argv, deps)`, exported from the package root as **`cliMain`**
(`export { main as cliMain } from './cli.js'` — renamed on export so it never collides with
some other module's own generic `main`). `cliMain(argv, deps)` is the in-process test/
integration seam: pass `deps.provider` (and optionally `providerFor`) and the
real key check is skipped entirely — a scripted provider *is* the run, the
same seam `tests/planrun-*.test.js` uses. `deps` also accepts `env`, `stdout`, `stderr`, `cwd`,
`now` (a FUNCTION returning epoch ms, never a number or a Date), `stdin` — omit any of them and the real `process.*` equivalent is used.

Bare `bareloop` (no sub-command) is the **launcher menu** (PANEL-BUILD.md addendum L, `src/launcher.js`): two header lines, then
`panel: 1 start   2 stop   3 restart   4 status   5 install   6 update`, `jobs:  7 export   8 run   9 resume   10 history`, `q quit`. The header is printed first by EVERY call (menu and each of
`bareloop start | stop | restart | status | install | update`), from one function:

```
bareloop 0.47.0 · installed ✓ · panel running at http://127.0.0.1:4701
runs: 1 running · 2 need you · 375 in all
```

Colour (`src/tty-colour.js`): on only when stdout is a terminal, `NO_COLOR` is empty/unset and `TERM` is not `dumb`; it wraps words and never
changes them, and a piped or `NO_COLOR` run prints the plain words above (the thin `─` rules around the header appear only with colour).

- `installed ✓` = `~/.config/bareloop/` exists, `config.json` is there and reads with no problem, `.env` exists with mode 600, node >= 22;
  otherwise `not installed — <first missing thing>, pick 5 install`. The run counts use the panel's own status words and Needs-you rule over the
  run list file ($0, works with the panel stopped).
- **No pid file.** The panel is found by asking `127.0.0.1:4700..4709` for `GET /api/whoami` (2000 ms each, in parallel — a loaded panel answered in 0.8 s; 300 ms missed it); a reply with `app: "bareloop"` is a panel. `start` never opens a second panel next to a silent one: a port that is taken but did not answer is asked again for about 10 s; a late bareloop answer counts as "already running", another kind of reply moves on to the next port, and still silent makes `start` stop with `Port 4700 is taken and not answering. If it's a stuck bareloop, stop it first.` (exit 1, nothing started). `stop` also checks each pid is really gone (signal 0) before it says "Panel stopped."; a pid still alive at the deadline is named (`did not stop`, exit 1) and the ones that did stop are still named.
  `GET /api/whoami` → `{ app: "bareloop", version, pid, port, drafts, schedules }` (`version` is the version the panel STARTED with, read once at start, never re-read from package.json — so a panel on old code after a bump still reports the old one and the launcher's stop-and-start note can fire; the page topbar is the same) (open drafting sessions, jobs with a schedule), read-only, same Host guard as every
  route, no token.
- **`bareloop start`** → already running: says so, opens the page, starts nothing (if the running panel's version differs from this bareloop's it adds `It is version X; this bareloop is Y. Run bareloop stop, then bareloop start, to use Y.`). Else starts `bareloop panel --port N` DETACHED (`setsid`; log appended to
  `~/.config/bareloop/panel.log`) on the first free port from 4700 (a taken port that replies as something else is skipped and named; one that stays silent for ~10 s stops `start` with `Port N is taken and not answering…`, nothing started), waits up to 10 s for it to answer, opens the page with
  `xdg-open`/`open` (no opener: prints the URL). `bareloop panel [--port N]` is unchanged (foreground, fixed port).
- **`bareloop restart [--yes]`** (menu 3) → no panel running: `Panel not running — starting it.` and starts. Else the `stop` above (same open-drafts warning and y/N; `--yes` skips it), and only if the panel is really gone (a declined stop starts nothing) the `start` above, trying the port the panel had first (free again) and then the normal first-free-port rule. No new process model, no pid file. `GET /api/whoami` also carries `startedAt` (ISO, set once when the panel process starts); the header shows ` · started MM/DD HH:MM` (local, `dateTimeWords`) after the address and `status` ends its line with it; an older panel without it shows nothing extra.
- **`bareloop stop [--yes]`** → SIGTERM to the pid of EVERY panel the probe finds (one panel at a time; no which-one question), waits until each pid is gone (signal 0) and each port is quiet; a pid still alive at the 10 s deadline is named and exits 1, never `Panel stopped.`. Open drafts (in memory, summed over all found panels) are warned about and a y/N is asked;
  `--yes` skips it. Not running: `Panel not running.`, exit 0. Several found: all stopped, `N panels stopped.`. Any other option (e.g. `--port`) is refused in plain words. Runs are separate processes and keep going.
- **`bareloop status`** → header plus `pid N · version X · N draft(s) open · N schedule(s) on`. Exit 0 running, 3 not running. A panel whose version differs from the CLI's shows `(version X — stop and start to use Y)` after its URL in the header (yellow on a terminal).
- **`bareloop install`** → creates only what is missing (folder mode 700, `.env` with the keys-file comment lines, mode 600, `config.json`); never reads a key value;
  `Already set up. This does not update bareloop. Pick 6 update for that.` when there is nothing to add. Needs node >= 22.
- **`bareloop update`** (menu 6; `updateCmd` in `src/launcher.js`, one function for both doors; PRD v1.116) → the ONLY launcher command that goes online, and only when pressed: `GET https://registry.npmjs.org/bareloop/latest` (global `fetch`, 5 s deadline; nothing goes online at start, in the panel or in the background). Versions compare numerically (major.minor.patch). Newest: `You have the newest bareloop (X).` Newer: `bareloop Y is out. You have X.` then `Update now? (y/n) ` on the menu's asker; `y`/`yes` runs `npm install -g bareloop@latest` (no shell, output shown; a 300 s deadline ends the npm child with SIGTERM and counts as not finished) and prints `Updated to Y. Then pick 3 restart.` (from the menu) or `Updated to Y. Then run bareloop restart.` (typed as `bareloop update`), or on a non-zero exit / spawn error `The update did not finish. Run it yourself: npm install -g bareloop@latest` (exit 1); `n`/`no`/`q` prints `Not updated. To update later: npm install -g bareloop@latest`; an empty Enter or other text asks once more, a second ends as `n`; with no terminal (piped or redirected stdin, even if the pipe says `y`; `terminal: false` from `src/cli.js`) or no asker it never installs and prints `To update: npm install -g bareloop@latest`. Any registry failure (timeout, offline, non-200, bad JSON, no version): `Could not reach npm to check. Try again later.`, exit 1. Test seams: `deps.launcher.npmFetch`, `npmSpawn`, `npmDeadlineMs`.

**One menu (PRD v1.114, F245).** Bare `bareloop` prints the header, then `panel: 1 start 2 stop 3 restart 4 status 5 install 6 update`, `jobs: 7 export 8 run 9 resume 10 history` and `q quit`. Each job command asks for what it needs
(typed flags skip the question): **export** lists the green runs as numbered `job (run-N)` names, then asks the output folder; **run** asks the bundle (the last 10 known bundles are listed newest first, numbered, as run name + folder; a number picks one, a run name or a folder reaches an older one; none known: `No exported bundles yet. Export one with 7.` and it ends), the repo, then
the `$` cap and the time cap (Enter keeps the signed ones); **resume** lists the stopped / capped bundle runs the engine would resume, then offers more money / time; **history** asks the bundle and prints what `bareloop history <bundle>` prints.
`q` at any question ends the command cleanly (nothing run, exit `0`). A required question answered with an empty Enter is asked once more; a second empty Enter ends that command with a plain line (nothing chosen, nothing run), exit `0`. `interview`, `author`, `replay` and `runs backfill` are no longer commands
(`node scripts/run-replay.mjs`, `scripts/run-interview.mjs`, `scripts/run-author.mjs` run from a source checkout; the library functions the panel uses stay). `run-u` is still dispatched by name (`bareloop run-u <flags…>`: the panel spawns it) but is listed nowhere.

When two key rows share one provider and endpoint, a CLI run uses the FIRST row in the keys list, so put the
key you want first (the panel picks the row by the Model menu).

- **`bareloop export ["<job> (run-N)"] [--out <dir>]`** (PRD v1.114; `src/runexport.js`) → a bundle from a GREEN panel / run-u run, by the name the panel shows. No name: the green runs are listed numbered and you pick;
  no `--out`: the folder is asked. The bundle is the run's OWN signed spec (`closeDecl` kept as signed — no close scripts, nothing edited, same `jobSpecHash`) plus a bridge-v1 record minted with `mintBridge` from the run's saved plan
  (`bridge-<job>-<runid>.json`, beside its spine) and the run's spine: cost (`job-end` `engagementSpentUsd`, else `spentUsd`), `spendComplete`, wall time (`legsWallMs`), rounds (`readTry`), and the run list's `patient`.
  A value that cannot be read is refused in plain words naming it, never guessed. **Repo jobs only for now:** a rubric (judged) job, a job that reads a page link and a plain-folder job are refused at $0 with `only repo jobs can be exported for now`
  and the reason. Each export appends ONE `{type:'exported', runid, job, bundle, bundleHash, at}` row to `runs.jsonl` (ignored by every run-list reader) so `bareloop run "<name>"` finds the bundle. Then `cd <bundle> && npm install`.
  `exportBundle` takes a spec with `closeDecl` and no `close` (both is a red). Exit `0`, `1` on a refusal. The older form below (`--registry`) is unchanged.
- **`bareloop export <jobs/x.json> --registry <dir> --out <dir>`** → resolves the spec's
  close-script paths against the spec file's own directory (never the process cwd), calls
  `exportBundle`. On success prints `bundleHash:`, the sorted file list, and "this bundle is
  unblessed until its first run greens on the importer's machine." Exit `1` on any red or
  missing flag, `0` on success.

- **`bareloop run <bundle> --repo <path> [--model <id>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]`**
  and **`bareloop run <bundle> --resume <runid> [--repo <path>] [...]`** — `<bundle>` is a folder OR the run name it was exported under (`job (run-N)`, found through the `exported` rows in `runs.jsonl`;
  `src/bundleref.js`). **PRD v1.114 changes to the steps below:** (a) a missing bundle, repo or model is ASKED for (when stdin is a terminal or a caller-handed stream; a bare uninjected pipe gets the usage line, as before) —
  the model from the Settings-ticked lines, only when the bundle's spec names none and no `--model` is given; an empty Enter asks once more, a second ends the command (exit `0`, nothing run). A guided run
  (anything asked) also offers the optional `$` cap and time cap (Enter keeps the signed ones). (b) **A cap ABOVE the signed one is allowed with your yes**, at `run` and at `run --resume`: it prints
  `This raises the $ cap from $X to $Y.` (or the time cap, in minutes), then `Type yes to sign it:`; only `yes` proceeds. With no terminal a raise needs `--yes`, else it is refused at $0 (`envelope-widen`,
  the sentence says how). The approval is appended to `<bundleDir>/runs/<runid>/approvals.jsonl` as `{type:'cap-raise', who, field, old, new, at, bundleHash, approveHash}` once the engine accepts the run, and the
  history row carries `capsRaised`. Lowering needs no confirm. A resume's ceiling still folds prior spend. (c) **A green run commits its work on its work branch** (`commitWork`, the panel's own call: everything
  changed except the arbiter's books and `node_modules`; a green with nothing to commit says so), printed as a `commit` line before `branch`/`worktree`/`merge`. The folder is kept; the merge stays yours.
  (d) The first run of an UNBLESSED bundle typed at a terminal (the menu) shows the `bundleHash` and asks `Type yes to sign it:`; only `yes` proceeds and counts as the approval, recorded as `{type:'bundle-approve', who, bundleHash, at}` in `approvals.jsonl`. Flags only keeps `--approve <bundleHash>` (`--yes` signs caps, not a bundle). Export's list shows only runs it can take (green with a saved plan, a signed spec, a repo job). — a thin door
  (`src/bundlerun.js`) to the same engine `bareloop run-u` drives (`src/userrun.js`): one
  runner, so providers, keys (any provider the bundle's spec names — the keys file or env), the
  judge, the monthly $ limit, the outside watchdog and the readout are that engine's. The door
  does only what is bundle-specific, in this order, no step reordered:
  1. `readBundle(bundleDir)` — the tamper check (N4, above). Any red stops here, exit `1`.
  2. `checkBundleDeps(bundleDir)` (F128) — can the bundle's own `close/` directory resolve
     `require.resolve('bareloop')`? A red (`bundle-deps-missing`) prints the exact cure line
     (`cd <bundleDir> && npm install`) and stops, exit `1`, before the envelope check, the
     blessing check, any key, or any worktree.
  3. `checkEnvelope(spec, { budgetUsd?, maxWallMs? })` over the LOWERED / equal fields — `--wall` is minutes, converted to ms.
     A red (an invalid number) stops here, exit `1`. A field above the signed one is a RAISE (`capRaises`): shown back and signed by `yes` / `--yes`, else `envelope-widen`, exit `1` (see the header above).
  4. Blessing — BEFORE any key is read. No `blessing.json` yet: print the bundle's `README.md`
     (the operator questions), the "first run" notice + the minting-run line (F128-corrected —
     see below), the `bundleHash`, and **require** `--approve <bundleHash>` to match exactly, or
     exit `1`. A `blessing.json` present: `verifyBlessing` must pass (`blessing-stale` stops here,
     exit `1`); a `--approve` flag is accepted but ignored with a printed note ("no-resign").
     A resume passes the same checks (an unblessed bundle whose first run halted still needs
     `--approve`).
  5. The tree, planned not created: a fresh run refuses (exit `1`) if `--repo` is not a git repo
     with ≥1 commit or `<repo>/.bareloop/wt/<runid>` already exists; the engine then creates
     `git worktree add --detach <repo>/.bareloop/wt/<runid> HEAD` only once ITS OWN $0 refusals
     (missing key, monthly limit, param guards) have passed, so a refusal leaves no worktree —
     **always fresh, never reused** (a reused worktree would read a prior run's edits as
     "already-green"). A **resume** (`--resume <runid>`) instead reads `runs/<runid>/run.json`,
     re-enters that run's own worktree (a missing `run.json`, a vanished worktree, or a `--repo`
     different from the recorded one is a stop, exit `1`, spending nothing; `--repo` is optional
     on a resume) and hands the engine `resumeRun` on that run's spine — the engine's own gates
     (checkpoint age, tree-at-seed, liveness) and spend fold apply, so `--budget` can never widen
     a resume. The new leg appends to the SAME `runs/<runid>/spine.jsonl` behind a `leg-resume` marker
     (P5-R): no new id, run dir or worktree. The resume command a halted leg prints carries that leg's own
     `--budget`/`--wall`, only if you passed them (a tightened ceiling never silently reverts to the signed
     one). After a MONEY halt the line does NOT repeat the exhausted `--budget` (chain spend is folded, so
     it would halt again at once); it prints `--budget <more than $<spent so far>, above $<signed
     budgetUsd> asks you to type yes>` for you to fill in, and is not runnable until you do. When the run spent the WHOLE signed
     ceiling, that range is empty, so no resume line is printed: the block says no room is left under the signed ceiling. A bundle's spec is
     manifest-hashed, so its halt hint never asks you to edit `budgetUsd`.
  6. `resolveBundleSpec` (the `$BARELOOP_BUNDLE` substitution) → tighten `budgetUsd`/`maxWallMs`
     in memory if `--budget`/`--wall` were given → `approveHash = jobSpecHash(that tightened+
     resolved spec)`, handed to the engine as the approval it checks against (`signer: 'bundle'`;
     the human-approved `bundleHash` never changes). The spine, the close's books, the relocated
     `gate-audit.jsonl` and `run.json` are written under `<bundleDir>/runs/<runid>/`.
  7. Engine outcomes the door keeps: a missing key is the engine's refusal, **exit `2`**, naming
     the key (it used to print the README and exit `0`); the close-fix cap is run-u's `CAP_RUNS`
     (4 — one number for every caller; a bundle used 3 before); the monthly limit applies (exit
     `2`, nothing spent); a bundle green mints **no bridge file** (a bundle's bridges are shipped
     inputs); `--door`/`--decide`/`--review-door` are not exposed on `run`.
  8. `appendHistory` — one `history.jsonl` line off this leg's own `job-end`: `{ runid, at,
     outcome, spentUsd, spendComplete, budgetUsd, maxWallMs, worktree, branch, bundleHash,
     approveHash, leg? }` (the `bundleHash` ↔ `approveHash` pairing, POC fact 2; one row per LEG of the
     one run — `leg: N` from the second leg, no `resumedFrom`).
     `spentUsd`/`spendComplete` are never fabricated as `0` when unknown. No `job-end` (a $0
     refusal, a crash) writes no row. A `green` outcome on a still-unblessed bundle also calls
     `bless(bundleDir, { bundleHash, runid, outcome, host })`.
  9. The tail: the engine's readout (`outcome`, `spent` with `≥$…` when incomplete, …), then the
     door's `branch`, `worktree`, a `git merge <branch>` instruction ("merge stays human — this
     CLI never merges") and "the worktree is kept until you remove it: `git worktree remove
     <worktree>`" (F110). **Exit `0` ONLY for `green`/`already-green` — every other outcome
     exits `1`**, and the engine's `2` (refusal) / `3` (spine leak) are preserved, so a caller
     scripting off the exit code can never mistake a red run for a green one.

  **Adopter flow, corrected (F128, 2026-09-06 — hamr's paid fire found the frozen spec's
  validation step 2 named the wrong install shape):** `npm install <bundle dir>` run from a
  clean CONSUMER directory installs the bundle AS that consumer's own dependency — it never
  installs the bundle's OWN declared dependency (`package.json`'s `bareloop`), which its
  close scripts need at run time. The correct flow is **`cd <bundle> && npm install`** (reads
  the bundle's own `package.json`), then **`./node_modules/.bin/bareloop run . --repo <path>
  …`**. `checkBundleDeps` (above) is the fail-safe that catches the wrong-shape install
  before any close ever runs; see `docs/wiki/FINDINGS.md` F128 for the full account
  (grounded in the real crashed spine) and `docs/product/EXPORT-BUILD.md`'s dated addendum.

  **Minting-run line, corrected (F128).** The first-run notice used to print the shipped
  bridge's FIRST history row's `runid`, unconditionally. It now searches every bridge
  VERSION across all shipped bridges (base + shape fork) for the one whose `specHash` equals
  the resolved `$BARELOOP_BUNDLE` spec's `jobSpecHash`, printing `minting run: <runid> (spine
  not bundled in v1)` on a match or **`no version at this hash`** (never a guessed runid)
  when none matches — which, cross-machine, is the common case, since the historic mint's
  real close-script path and the importer's own bundle path essentially never coincide.

- **`bareloop history <bundleDir>`** → prints every `history.jsonl` row (via
  `readHistoryLog` — `src/replayio.js`, PANEL-BUILD.md P0's last task; a malformed row is
  counted and skipped, never reprinted corrupt), re-serialized with `JSON.stringify` (byte-
  identical to the original line for every well-formed row, since `appendHistory` itself
  writes `JSON.stringify(row)` — `src/bundle.js`), then every bridge's `listingRow(b)` from
  `<bundleDir>/bridges`. Always exit `0`; "(no runs yet)" when `history.jsonl` doesn't exist.

- **`bareloop replay …` LEFT THE CLI (PRD v1.114): it is `node scripts/run-replay.mjs <spine.jsonl>` / `--all <dir>` now (same output, same exit codes; the library is unchanged).** Historical entry: **`bareloop replay <spine.jsonl>`** / **`bareloop replay --all <dir>`** (PANEL-BUILD.md
  P0, last of the rung's four tasks) → the read side for the panel's History/Run/Audit/Job
  tabs: point it at one run's spine (+ its `-gate-audit.jsonl` sidecar, resolved
  automatically) and get `formatReplay`'s one-page report; point `--all` at a directory and
  get every spine found directly in it as one aligned table row each
  (`formatAllLines`/`summarizeForAllLine`). Read-only, $0, mints no verdict, writes nothing.
  Lifted verbatim out of `scripts/run-replay.mjs` into `src/replayio.js` (see the Public API
  entry below); that script is now this command's own thin adapter (`bareloop replay` is a
  fresh sub-command name — `bareloop`'s own numbered menu is unchanged, same reasoning as
  `run-u`/`interview`/`author` above). A `.jsonl` that carries no `job-start`/`run-start`
  record — content-detected, never by filename pattern (the real archive uses `u-<id>`,
  `battery-A1-<id>`, `reuse-<id>`, `job2-<id>`, and more, with no shared convention) — errs
  `does not look like a spine`, exit `1`, rather than silently printing an empty report; a
  directory of only such files under `--all` prints each as `<name>  not-a-spine` instead of
  a blank table. Exit `0` on a normal report/listing (regardless of the RUN's own outcome —
  this command reports, it never grades), `1` on a missing file/directory or a non-spine
  file, `1` with a usage line on no args.

- **`bareloop runs`** still prints the run list; **`runs backfill` LEFT THE CLI (PRD v1.114)** (the library's `backfillRuns` stays). Historical entry: **`bareloop runs`** / **`bareloop runs backfill <dir>`** (PANEL-BUILD.md P1, 2026-09-24
  rulings — "one home for runs", hamr's option B) → the one run list, at `~/.config/bareloop/
  runs.jsonl` (the same directory the keys file, PRD §7d, lives in — outside any repo tree,
  never moved into one). This is a LIST, not a relocation: patient copies stay exactly where
  they already are (`bareloop-patients/…` for `run-u`, `<bundleDir>/runs/<runid>/` for
  `bareloop run`); jobs stay in `jobs/` (moving them into the home too is deferred to P3,
  hamr picked option "A"). `bareloop runs` with no subcommand prints every listed row, one
  line each — `job (runid) · date · spine path`, with ` — file missing` appended when the
  row's `spine` no longer exists on disk. `bareloop runs backfill <dir>` scans `dir` and its
  immediate subdirectories for archived spines already on disk (both the free-standing
  layout, e.g. `<dir>/<x>/u-<id>.jsonl`, and the bundle layout, `<dir>/<x>/runs/<runid>/
  spine.jsonl`), reusing `src/replayio.js`'s `parseJsonl`/`isSidecarByName`/`looksLikeSpine`
  (never a second parser), and adds one row per spine whose runid is not already listed —
  idempotent, running it twice adds nothing the second time. Prints `added N, already listed
  M, skipped K (not a spine or unreadable)` — never silent about what it found. Read-only,
  $0: no interview, no author, no run trigger, no key ever read. A row is `{ at, runid, job,
  spine, patient, via }` — `spine`/`patient` are always absolute paths (`patient: null` when
  not known, e.g. every `via:"backfill"` row: no spine record carries a run's workdir);
  `via` is `'run-u'`, `'bundle'`, or `'backfill'`. A RESUMED run is still one row: `readRunList` folds its `leg-start` entries into it (`leg`, and the latest leg's `pid`/`capUsd`; P5-R). `bareloop run-u` and `bareloop run` (the
  bundle path) each append their own row at run START, before the first paid call — a
  list-append failure is caught at both call sites and printed loudly to stderr
  (`WARNING: could not add this run to ~/.config/bareloop/runs.jsonl (…)`); the run itself
  always continues (a panel list must never block real, already-signed work). Interview/
  author sessions are NOT added (deferred to P3 — nothing to list at that stage yet). These
  functions (`appendRun`/`readRunList`/`backfillRuns`/`formatRunRow`, `src/runlist.js`) are
  NOT exported from the package root — the panel's HTTP server (P1's next task) will call
  them the same in-process way `src/cli.js` does, per the layering law
  (`docs/product/PANEL-BUILD.md` §2), not through `bareloop`'s public API.

- **`bareloop panel [--port N]`** (PANEL-BUILD.md P1) → a READ-ONLY `node:http` server
  (no new dependency), bound to `127.0.0.1` ONLY, default port `4700`. Serves the panel's
  look (Tokyo Night box-drawing TUI style) over the run list's real data: `GET /` the page;
  `GET /api/runs` (P9 v2: `{runs, jobs, scheduled, gaveUp, limits}`; `runs` newest first, each row enriched with a glyph/check-type/spend/wall
  summary, `fileMissing:true` when the listed spine is gone, and the states the left list draws, all decided by the server:
  `live`, `liveWhy` (`step N of M`), `liveSince`/`priorWallMs`, `needs` (`'Resume'` while the engine would accept a resume and
  the run stopped under 7 days ago and was not removed; `'Accept'` while the run waits at its review door, `doorWaiting`), `stoppedAt`; `jobs` = `[{job, headRunid, quiet, activityMs}]`
  newest activity first; `scheduled` = the Scheduled section's cards (v1.106 Part 2: drawn BELOW the search box, narrowed by the one search box on JOB NAME only: a `run-N` or a date word narrows Jobs only, the result and time chips never touch it; the `◷` chip, `scheduled jobs only`, shows only Scheduled with the count line `showing N scheduled job(s)`, and `no scheduled job matches` when none does; Running now and Needs you are never filtered) and `gaveUp` = the Needs-you cards of schedules that gave up (both built by the schedule door, `listScheduled` / `listGaveUp`); `limits` = `{quietDays:30, olderRuns:7, needsYouDays:7}`. The page groups `runs` by `jobs` into Running now,
  Needs you, Jobs and a quiet fold; there is no Workflows / History switch and no separate `/api/workflows` endpoint); `GET /api/runs/:runid` (the full replay — parts/steps, counters,
  summary, model/provider/judge; while the run waits at its review door and a file input of a rubric job changed since the run copied it, `changedInput` = the `NOTE:` lines the page draws above Accept, absent otherwise; while it waits after a refused Accept, `acceptRefusal` = the newest refusal as one line, `MM/DD HH:MM · Accept did not go through: ...`, absent otherwise, and gone once an Accept or a Rerun goes through (a Pause keeps it)). Every `GET /api/runs` row and the detail carry `runNo` (P6 item 7): runs of one job are numbered
  oldest `at` first by ONE server function (`runNumbers`), and the page names a run `job (run-N)`; the run id stays in the Audit
  tab and every command line. A run that came out of a panel drafting session also carries the DRAFTING part as the FIRST element of
  `detail.parts` (`kind:'drafting'`, built from the session's `draft-log.jsonl`, `src/draftspend.js`): every other index a reader
  is handed (`legDividers.beforePart`, the flat Audit rows' `partIndex`, the rounds endpoint's `part`) lives in that one shifted
  index space, and the drafting part has no rounds table (`rounds?part=0` is a 404). `GET /api/runs/:runid/audit` (the gate-audit sidecar rows,
  ts-windowed to this run alone even when the sidecar file is shared with other runs, plus
  the matching raw-log text windowed the same way — when one resolves); `GET
  /api/runs/:runid/rounds?part=&attempt=&offset=&limit=` (one attempt's rounds, lazily
  paged, for the Audit tab's Grouped view); `GET /api/runs/:runid/result` and `GET /api/runs/:runid/download?i=<n>` (PRD v1.107 Part 6, the Result tab of a rubric run: `result`
  is the signed lines and fact sentences plus the rows of each delivered step file (a row carries `proof: {text, marks: [[start, end]]}` when the run's `rubric-evidence` record holds what the check read for that result: the words to mark, never found by searching; absent for an old run or a quote the check did not read; a money cell then reads as the page wrote it, "144 US dollars", else the fact's own spelling "$144"); both read ONLY the paths of the run's own `destination-written` records, re-check their
  sha256, and answer in words when the file changed or is gone; the detail carries `hasResult` and `delivered`). R7b item 4: every OTHER run that ended (green or failed; a run with no `job-end` has none) gets `GET /api/runs/:runid/result` as `{runid, kind:'generic', job:{asked, scope}, ticket:{number,title,url}|null, changed:{head, files, paths, plus, minus, edits, anyCut, last:{files:[{path,diff}], note}, all:[{n, step, files}], foldWords, scopeLine}|null, checks:{head, passed, total, allPassed, stages:[{name, question, passed, status:{sign,word}, value, baseline, direction, baselineKind, notes}], notes}|null, work:{branch, finalCommit, madeFrom, repo, merge, drop, note}|null, run:{spent, spentNote, time, steps}, door}` read from the run's own records (`attempt-diff`, the LAST `outer-close`, `work-branch`, `job-end`/`plan-executed` through the Run tab's detail, `job-start`'s `ticket`); `work` is non-null only while the branch still exists in the repo (asked of git), and its `merge`/`drop` lines are text for the person; a rubric run's payload has no `kind` and is unchanged; `POST /api/runs/:runid/rerun {text}` and `/pause` (human-click R8 (ITEM33-BUILD pieces 4 and 10): the generic payload also carries `endedWords` (the Run tab's own `ended.reason`, or null; `lineBreak: true` beside it only when that reason is two lines). `GET /api/runs/:runid/grid` is the job-level grid of a TICKET job (a job where some run read a ticket; anything else answers 404 and the page draws the old tab): `{runid, job, scheduleLine, groups:[{key:'wait'|'stop'|'done'|'skip', label, open, rows:[{runId, runNo, number, title, url, name, bucket, status:{key,sign,word}, needs, at, steps:{mark,text}, checks:{mark,text}, cost:{mark,text}, time:{mark,text}, reason, anyway}]}], stats:{counts, spent, spentUsd, spentComplete}}`; one row per run-list row of the job, newest first inside a bucket; the bucket is the run's status key through `GROUP_OF` (`src/panel/tickets.js`, keyed by `src/panel/status.js`), a run waiting at its review door is Needs you; the cell marks are `g` `r` `q` (no verdict / unknown) `n` (not applicable); money is `panelMoney2` and reads `at least` for a floor, `unknown` when nothing is known, never `$0.00`; `anyway` is true on a skipped row no later run read. A row opens through `GET /api/runs/:runid/result` of THAT run (the one generic owner); the grid reads no diff. An opened row of a rubric (text, facts or sheet) run draws that run's result with the SAME page function as the Result tab (`rubricResultHtml` in `src/panel/index.html`: per job line the answer, what was checked, what was not, the saved files with download buttons); a repo ticket row is unchanged. `POST /api/author/ticket-anyway {job, ticket, reason}` (a click route behind the token + Origin/Host guard) runs a skipped ticket anyway: a blank reason, one over 500 characters, a bad number or a ticket that is not a skipped row of the job starts nothing (400/409, plain words); with the job's ticket schedule still OFF it starts that ticket's run at once by hand (`run-u --ticket N --anyway`, no row, 202 `{started:true}`), with it ON it writes ONE `arrived` row (`reason`, `anyway: true`, `recordAnyway` in `src/triggertickets.js`) and the scheduler starts it with `--anyway` under the job's normal cap (202 `{queued:true}`); a job with NO ticket schedule at all (am3: for a first ticket this is the only way to run it) starts that ticket at once the same way, from the skipped run's own saved signed job (the `resolved-spec.json` its session kept beside where its log would be, read by `getStartFrom` and started through the one starter's by-hand path: `--ticket N --anyway`, no review door, the job's cap, no row, 202 `{started:true}`); a skipped run with no readable signed job there is refused in words naming why. `GET /api/runs/:runid/result`'s `checks` (and so the grid's checks cell and an opened row's checks line) is the outer close's stages when the close ran; for a run the close never reached (a cap-halt, a stop) it is the checks the steps ran, read through the Audit grid's own data (`replayRun` parts): each check's last graded try, `value`/`baseline` null (the in-loop record carries no structured number), `tries` = how many times its step tried; `head` says `the steps ran them; the close never ran`.
  guard, the engine's own `run-u --door --decide`, only while the run waits at its review door; empty rerun words are refused); `GET /api/runs/:runid/job` (the signed spec's
  own fields, ONLY when a bundle-layout run's `spec.json` is reachable — a run-u run has
  none on disk, and this reads `resolved:false` with every spec-only field honestly
  `'unknown'`, never guessed from the spine's own narrower `job-start` record). The run
  detail also carries `draftSpentUsd`/`draftSpendComplete` (the drafting share of the one cap,
  `null` when none), `spendFloorUsd`/`wallFloorMs` for a died OR still-running spine (a
  floor, never `unknown`), and — when a spec resolves — per part attempt `declaredStagesTotal`
  and `declaredStages[{name, question}]` in DECLARED order, plus per stage `kind`/`direction`/
  `baselineKind`/`question`: the plain-English question is derived in `src/panel/server.js`
  (`stageQuestionText`) from the signed stage's kind/params only, `null` when no honest
  wording exists (the client then shows the stage's own name); a `count-not-worse` stage sharing the suite's command with a `command-exit` stage or the `tests-kept` floor reads "no failing tests?", never "type errors". A SIGNED view (Result, Audit, Job tab) reads a Not checked reason stored while drafting as "waiting for your answer ..." as "not answered while drafting" (`signedReasonWords`, `src/checklist.js`; display only, stored records are untouched). Every
  GET/HEAD answers only when its `Host` header is the panel's own `127.0.0.1:<port>` (`checkHostGuard`,
  `src/panel/authorroutes.js`; any other Host is `403`, no token needed to read). Every
  P1 endpoint is GET/HEAD only (anything else — including every write verb — is `405`, outside the
  two human-click-guarded write families `/api/author/*` and `/api/settings/*` below; a POST handler that throws answers `500
  {ok:false,error}` and the panel keeps serving); a URL
  never joins a path segment into a filesystem read — a runid is looked up in the run list
  first (`RUNID_RE`, `src/panel/server.js` — accepts a `~2`-style backfill-disambiguated
  suffix too, and every endpoint echoes back the LISTED runid, never a filename-derived one
  that can silently drop that suffix), and only the path THAT ROW stores is ever read. A
  taken port fails loudly (names the port, exit `1`) — this command never silently tries a
  different one. This read path runs no interview, no author and no run, and reads no key
  value (the write families below do, server-side, and never return one). One more caller of `src/replayio.js`/`src/runlist.js`, in-process, per the layering
  law (`docs/product/PANEL-BUILD.md` §2) — the panel's HTTP handler holds no flow logic of
  its own. Chat/authoring (P3) and Settings (P4a/P4b) are built — see below.

- **Panel P2 (live run view, `docs/product/PANEL-BUILD.md` Addendum 2026-09-27)** → the page
  polls, it does not push (no SSE/websocket). One `setInterval` (2s) drives two throttled
  fetches: the OPEN run's own detail (`GET /api/runs/:runid`) refetches every 2s while its
  glyph is live `▶`, and stops the instant it reaches a real `✓`/`✗` or dies `?`; the left
  Runs list refetches on a separate 10s throttle inside the same tick (`RUNS_LIST_POLL_MS`,
  lowered from the original 2s per F195 — `listRuns()` re-replays every archived spine on
  every call, ~457ms CPU at 250 rows, open/escalated), except the tick right after the open
  run stops being live, which forces one immediate list refresh so that row's glyph doesn't
  wait up to 10s. The Runs list read is also the panel's heartbeat for the topbar online dot (see "Panel topbar"). When that list says the OPEN run's sign or word moved on (a Resume or Stop from another tab), the open detail is refetched once even though the run is not live. A Stop says "the check that was running was killed" only when a check really was killed (`stopKilledCheck`, `src/planrun.js`). Both fetches skip re-rendering when the payload's JSON is byte-identical to
  the last one, restore each pane's scroll position across a poll-driven rebuild, and pause
  while the tab is hidden (`document.hidden`), catching up immediately on
  `visibilitychange`. The Audit tab does **not** join this loop — it refetches only when
  opened/switched to. A live run's gate-audit sidecar (before `run-u`/`bareloop run`'s
  end-of-run rename) is read from its DURING-RUN path (`<row.patient>/gate-audit.jsonl`) via
  `resolveAuditPathForRow` (`src/panel/server.js`), the one shared owner the Run tab's tools
  summary and the Audit tab both read through — tried only while the run's own spine has no
  `job-end` yet, so a finished run never risks reading a stale leftover file at that path.
  `scripts/replay-live.mjs <sourceSpine> <outDir> [--speed N] [--live-audit]` is a dev-only, unshipped ($0,
  no provider call) instrument that paces a real archived spine's records back out under a
  new runid so the panel can be exercised against a "live" run without a paid run — it is not
  a substitute for watching a real run start-to-end, which stays a separately authorized step.
  `--live-audit` (opt-in) puts the sidecar at a scratch patient dir during the replay so the
  live-fallback path above is exercised, then moves it to the sibling name at the end.

- **Panel P3 (chat/authoring, `docs/product/PANEL-BUILD.md` Addendum 2026-09-27)** → one of the
  panel's TWO families of write routes (the other is `/api/settings/*`, see "Settings" below), this
  one under `/api/author/*` (`src/panel/authorroutes.js`); every other route stays GET/HEAD-only
  per P1's own rule. A POST body over 1 MiB is refused `413` before it is parsed, and the job
  card's `jobsDir` (where an existing job name is looked up) is a server-side seam only, never read
  off the client's card. Every route
  requires the human-click guard: an `x-bareloop-token` header matching a fresh token minted
  once per server start (templated into `index.html` like the port) AND an Origin/Host
  naming this exact `127.0.0.1:<port>` — a request failing either gets `403`, before the
  route body ever runs. The token protects against other browser origins, not against other local users or
  processes on the same machine (local-trust model). `POST /api/author/start` (one job-card body; `409` while a prior
  session is still non-terminal — one authoring session at a time; a refused start answers `{ok:false, error, box}`, `box` = `job|inputs|capUsd|model|dest|name` or `null`, set at the refusing check (`src/panel/refusal.js`); a session that stops at $0 before any AI call records the same `{box, words}` as `state.refusal` beside `state.error`) creates a session
  (`src/panel/authorsession.js`) that runs `prepareSource`/`detectLanguage`/`validateJob`/
  `authorCloseForJob`/`assembleSpec`/`prepareSigning` in-process, exactly the library calls
  `scripts/run-interview.mjs`/`scripts/run-author.mjs` already make — never a script's own readline loop,
  never a reimplementation of any gate. `GET /api/author/model-check?provider=<KEY>&model=<id>` is the $0 readiness probe the job card runs
  before Start (`checkProviderReachable`, `src/providers.js` — a models-list GET only, never a
  completion; the page sees the key's NAME and a status word, never the value). A failed connection's status is `unreachable` (`listModels`, `src/modellist.js`), and the route then also sends `reachability.say`,
  the card's whole sentence (`Could not reach the provider. You can still start.`); `note` keeps the detail. `POST
  /api/author/:id/check-deps` is the install-gap's "Check again" (the main button's wording while waiting on an install) (`phase:'install-needed'`:
  the session waits on the person's own install, then re-runs `missingDependencies` on the
  same worktree — the AGENT never installs; for a committed npm lock file the panel door first runs `npm ci --ignore-scripts` itself,
  then `npm rebuild` (so native packages such as better-sqlite3 get built; same stripped env and deadline; `npm rebuild` names ONLY the installed packages that need a native build - a `binding.gyp` file or `"gypfile": true`, found by `nativePackagesOf`, named by the folder each is installed in (an aliased package is rebuilt under its alias; a folder name starting with `-` is never passed) - so the repo's own and pure-JS packages' install scripts never run, and no native package means no rebuild step; a native package's own install script still runs, that is how it builds), $0, before any token (`src/npminstall.js`, credential env stripped), and only a failure (the install or the build step), a timeout or another lock file lands here). `POST /api/author/:id/abandon` (the Chat card's **Abandon** button, 2026-10-05) ends a
  LIVE, unsigned session: phase becomes the terminal `abandoned` (releasing the one-at-a-time lock), money already booked
  stays booked (`draftSpentUsd` is never zeroed; a call in flight still books its usage), no NEW model call starts, and a check still running for the draft (a repo's own tests at drafting or at the signing gates) is killed whole (`ctx.signal`, see "The check limit");
  `400` on a session that is not live, `404` unknown id, same guard as the other author routes. After `signed` the card's
  button reads **Clear** and only empties the card (a run is stopped from the Run tab). `GET /api/author/live` →
  `{ok, sessionId, state}` of the ONE live (non-terminal) session, or `{sessionId:null, state:null}`: a refreshed page
  re-attaches to it from the server's session map (nothing is stored page-side). A panel restart mints a new token and
  loses the in-memory sessions: the page then shows one "reload this page" line and stops the Chat poll (no auto-reload;
  drafting money already spent stays booked via the session's `draft-log.jsonl`, below). `GET /api/author/:id` polls the session's state
  (phase, chat messages, cost, `specHash` once prepared). `POST /api/author/
  :id/send {text}` answers whatever the confirm turn is currently asking (the `language` pick or a plan's
  own follow-up question — the old `worseThanBefore` ask is retired, 2026-09-28) — refused outright when the pending ask is the
  plan MENU itself (`{ok:false}`, no route from chat text to a plan decision, ever). There is no
  typed-revise route (2026-10-09): the panel's **Revise** button, shown while a plan waits for the OK AND on the final signed-ready card (phase `prepared`, Addendum 2026-11-15 (f); the plan menu's first button reads **Draft the plan**: it only starts drafting the checks, it never signs),
  abandons the draft (`/abandon`; spend already booked stays booked) and reopens the New job card with the same
  values in every box, editable, for a fresh Start drafting; no change request is ever sent to the model. `POST /api/author/:id/sign-prepare` is the menu's
  own `confirm` pick — it runs gates 1–4 and reaches `phase:'prepared'` with a `specHash`; it
  NEVER signs. `POST /api/author/:id/sign {specHash}` is the ONLY route that spawns a run —
  it refuses unless `phase==='prepared'` and the posted hash matches the session's own
  `signing.json` `specHash` exactly, then spawns `setsid systemd-inhibit … node bin/
  bareloop.mjs run-u --spec <resolved-spec.json> --approve <hash>` (plus `--draft-spent-usd <n>`
  [`--draft-spend-incomplete`] when the session's drafting spend is > 0 — one cap covers
  drafting + run) detached (array argv,
  never a shell string), with its own log file inside the session's own dir, and the
  server's environment with `~/.config/bareloop/.env` merged in per request (a key is never read
  into or sent to the page — a missing one refuses the session at $0, naming only the env var). `src/panel/authorsession.js` takes
  test-only DI seams (`scout`/`generate`/`confirmGenerate`/`authorFn`/`prepareSigningFn`) so
  a test can drive the real ask()-channel/hash wiring without a live provider call;
  none of them are reachable from `authorroutes.js`'s real construction path. Sessions live
  under `~/.config/bareloop/panel-sessions/<id>/` (each one's own `resolved-spec.json` and
  `signing.json`, the two files `scripts/run-author.mjs` itself already writes). Edit/re-sign, the
  `~/.config/bareloop/.env` keys-file loader, and Settings have landed (P4a/P4b — see "Settings" below).

- **Panel P5 — the Ended block (`docs/product/PANEL-BUILD.md` Addendum 2026-10-02, item 1)** →
  `GET /api/runs/:runid` carries `ended` = `{reason, next, line, actions:[{id,label}]}` for every
  FINISHED run (green too; `null` while the run is live), and `GET /api/runs` carries `endedLine`
  (the card's one short line under the job name, e.g. `money cap — resume`). Both come from ONE
  code-owned function, `endedFor` (`src/panel/server.js`): fixed sentences keyed by the run's
  outcome, with only
  numbers and the engine's own recorded detail slotted in — never model text. The table:
  green/already-green → "Goal met." (a `destination-refused` record turns it into "…the output
  could not be delivered (detail)."); cap-halt → "Money cap reached ($X of $Y)." / "Raise the cap,
  then Resume."; wall-halt → "Time cap reached."; provider-red → "The AI call failed." with "What it said: (the
  last escalation's own detail)" on a second line when there is one (the summary box's `why:` row reads
  the same; an answer cut off at its length limit keeps "The model provider failed (detail).");
  step-stalled → "A step stopped making progress."; plan-red/check-red/step-red/escalated
  → "Goal not met — the checks said no (last gap)."; close-red → "The check itself broke
  (instrument fault), not your goal."; `escalated` is a terminal and never resumable — its escalation of
  category `cap-halt` with `spend.strikes` is the STRIKE governor, read "The fix loop stopped improving
  (S of L tries, no check got better)." (card line `stopped improving`), and is the money cap ONLY when
  the spine has a `money-halt` record or the job-end outcome is `cap-halt` itself; every other terminal → "Stopped before or outside the work
  (code: <outcome>)." (never the raw engine detail — it can name retired surfaces; raw detail appears only as the quoted check gap on "goal not met" and the provider error, both capped at 120 characters; a destination-refused green reads "…could not be delivered." with no detail); a run with no `job-end` whose process is gone (glyph `?`, never `✗`) →
  "Stopped with no ending recorded (last thing it did: …)." `actions` holds `resume` ONLY when
  the engine would accept a resume (`resumePlanFor`: the same `readResume`/`CHECKPOINT_OUTCOMES`/
  `checkpointAgeGate` readers the engine refuses with, plus a signed `resolved-spec.json` /
  `resolved-spec-r<k>.json` beside the run whose hash is the one the run's `job-start` carries);
  otherwise `next` says why Resume is not available. `resume` on the detail is
  `{budgetUsd, maxWallMin, spentUsd, spendComplete}` (the confirm box's prefill) or `null`. The
  result glyphs are unchanged. The reuse button is described under Reuse workflow, below.
  **Status words (click-through 2026-10-04)** → every run row, run detail and imported row carries `status`
  `{key, sign, word}` from ONE table (`src/panel/status.js`): `[▶] running · [·] waiting · [✓] passed · [✗] failed ·
  [■] capped · [■] stopped · [?] died` (capped wears the stop sign, its word stays `capped`); `glyph` is that sign (the Runs `✗` filter chip also finds a `[■]` run). Mapping: green/already-green/satisfied → passed; no
  job-end + runner alive → running, gone → died; cap-halt, wall-halt, and an escalation that is a money-halt or wall-halt
  → capped (ONE rule, `capKindOf` in `src/legs.js`, shared by the run status, a leg's stop reason and the part cards); `stopped` → stopped; every other outcome (plan-red, check-red, step-red, close-red, provider-red,
  step-stalled, other escalations, refusals) → failed. The detail also carries `startedAt` and `endedAt` (the last
  `job-end` timestamp, null while live or died). `GET /api/imports` rows and `GET /api/imports/:id` carry `runStatus`
  (passed, or null when the bundle shows no green) and `runReason` (`goal met`). The Ended block's lines for died and
  stopped runs are `no ending recorded` and `you pressed Stop` (each `— resume` when Resume is offered).
  Every PART of a run detail (`parts[]`) also carries its own `status` `{key, sign, word}` from the same table
  (`partStatusFor`, `src/panel/status.js`): drafting, a green outcome and a part with no verdict and no cut-off → passed; a red
  outcome → its run-outcome word; a part its leg's halt cut off → capped (money cap / time cap — also a leg that ended `escalated` on a money-halt or wall-halt, and the open step of a single-leg run that ended on a cap; and a step whose OWN escalation was the cap — its `step-end` reads `escalated`, so `endOf` in `src/legs.js` (the ONE owner of how a part, piece or try ended, F409) reads its escalation: a `wall-halt` reads time cap, a `cap-halt` reads money cap only when it is its leg's last escalation in a leg that ended on a money-halt; a step its own strike limit escalated, and any earlier escalated step, stays failed), stopped (you stopped it),
  died, else failed. A run that DIED (no `job-end`, runner gone) leaves its last part in flight: when that part has no outcome
  and no cut-off, the server marks it `died` (`[?] died`), never the "happened, so passed" default — replay alone cannot tell
  died from still running, so `getRunDetail` decides it from the same `death` verdict as the run's status. A live run's open
  part stays running; a part that finished before the death keeps its own status. Every attempt and graded try carries its own `status` too (`attemptStatusFor`, same table); the page derives no sign, it reads `status`. A part that spans legs (scout, plan, fix) is one row per leg, `id` `<part>:L<leg>` (for example `fix:L2`), each holding only that leg's rounds and attempts; a piece its leg's halt cut short carries that halt as its `stopReason`. A step a cap, a Stop or a provider failure cut is continued, not retried, by its re-run in the next leg; the provider failure always reads "the model provider failed". The page's step map is a row of fit-to-text chips that flow and wrap (no truncation, no horizontal scroll), `[sign title]` each, in plan order, with an arrow between neighbours and a leading arrow on a wrapped line; the status word (from the same table) rides in the chip's tooltip, a retried step has a dashed border and a `↻N` tries mark, a leg boundary a dotted right edge, and a click jumps to that part's Audit row (the live part reads `[▶]`); the step cards and Audit rows
  show the word only; no surface says "done".
  **Resume (item 2)** → `POST /api/runs/:runid/resume` (`src/panel/runroutes.js`), behind
  `checkHumanGuard` (token + own address, like `/api/author/*`); body `{budgetUsd?, maxWallMin?, model?, provider?}`
  (blank = the signed caps; `model` / `provider` — a key's env name — are sent only for an older spec that names no model: they ride the
  spawn as `run-u`'s `--model` / `--provider`, and the signed hash is untouched). `404` unknown run; `409` when `resumePlanFor` says the engine would
  refuse (`Resume is not available for this run (why).`); `400` for a bad cap, a money cap at or below what is already spent (or a time cap at or below the time
  used) — refused at $0 before any write or spawn — or the monthly $
  limit (same library check and text as Sign & run). If a cap changed, the new spec is written as
  `resolved-spec-r<k>.json` beside the original and its hash is approved; the signed spec the run
  started under is never overwritten, and a run resumed under `r<k>` is resumed again under the
  spec whose hash its `job-start` carries. The spawn is `setsid --wait systemd-inhibit node
  bin/bareloop.mjs run-u --spec <spec> --resume <runid> --approve <hash>` (array argv, detached,
  log appended to the folder's one `run.log` beside the spec, under a header line `== resume <runid> at <ISO> ==` (Accept, Rerun and Pause append there too; a refusal shows only its own action's lines, read from after the header); `--draft-spent-usd`/`--draft-spend-incomplete`
  ride along from the run's `job-start`, so the one cap still covers drafting). `--wait` hands back
  the engine's own exit code: an exit inside the settle window (6s) is the engine's own refusal and
  the log tail is returned as `error` verbatim; otherwise `{ok:true, runid, specHash, capsChanged,
  log}`. The run keeps its runid and its one list row: the resumed leg appends to the same spine (P5-R,
  `leg-start` in the run list), it never appears as a new run. The page's Resume button opens the
  Chat card in RESUME mode (title `RESUME <job> (run-N)`, filled from `GET /api/author/start-from`, every box locked
  except the two caps, "spent so far" shown, Clear/Start drafting hidden) and `Sign & resume` on that card is the human
  click, posting this same route; the run's Job tab is read-only on every run.
  **Remove from Needs you** → `POST /api/runs/:runid/needs-remove` (`src/panel/runroutes.js`, same `checkHumanGuard`, no body): appends ONE `{runid, type:'needs-removed', at}` row to `runs.jsonl` (`appendNeedsRemoved`; `readNeedsRemovals` reads it) and changes nothing else; 409 in plain words when the run is not in Needs you or waits for Accept. `readRunList` ignores the row type, so monthly accounting, the run counter and the scheduler never see it; a later stop (a newer `job-end`) puts the run back in Needs you. The run detail carries `canRemoveFromNeeds` and `needsAudit`.
  **Stop (item 5)** → `POST /api/runs/:runid/stop` (`src/panel/runroutes.js`, `checkHumanGuard`, no body).
  It writes the run's STOP REQUEST, a file `<spine>.stop` (`stopFilePath(spine)`, `src/legs.js` — the one
  spelling), and signals nothing. `404` unknown run; `409` when the run's LATEST leg is not live
  (`runIsAlive`) or its spine does not exist yet (still starting). The ENGINE half is library code, so
  CLI runs honour the file too (no new CLI command): `runJob`/`runPlan` take `stopFile`, and `run-u`/the
  panel's spawn pass `<spine>.stop`. The seam is the ROUND BOUNDARY of EVERY worker (scout, plan/replan drafter, step,
  close-fix) — where the money cap binds
  (`src/planrun.js`, the `metered` round callback): file present = delete it, emit `stop-requested
  {phase, step?, iteration, round}` (`step` only on a step phase), end the Loop after that round; `ask` then throws category `stopped`
  and the step loop files it as job-end outcome `stopped` the way a mid-step cap-halt is filed (the scout, plan, replan and
  close-fix phases file it through `relay`, which returns `stopped` as itself, never `provider-red`)
  (`spendComplete` exact — nothing is in flight at a round boundary). A DECLARED check running long is the one thing a round seam cannot reach, so while one runs the request file is also polled once a second: present = the check's whole process group is killed at once, the file is consumed, `stop-requested {phase: 'close'}` is emitted, and the precheck and the preflight end `stopped` (a Stop inside the final close (or a fix-loop close) kills the check too and ends the run `stopped`, the same terminal a round-boundary Stop gives: `stop-requested {phase: 'close'}`, an `escalation` of category `stopped`, job-end outcome `stopped` (a checkpoint, resumable at the close); only a kill CAUSED by the Stop routes there, a timeout kill keeps `close-red`). One owner, one check: a one-step run
  and a long step both stop within one turn. Resume re-enters that step, or continues the phase. The request file is cleared three times: when honoured, when the
  leg ends (`finally`), and at the start of the next leg (a click that raced a leg's end never stops a
  resume). `stopped` is in `CHECKPOINT_OUTCOMES`: resumable like a `cap-halt`, the same run continues as a
  new leg at the next step. `GET /api/runs/:runid` carries `live` and `stopping` (a stop request is on
  disk and the leg is live); Ended row `stopped` = "You stopped it." / "Resume." / `[Resume]`, card line
  `stopped — resume`, Audit divider `stopped: you stopped it · resumed <when>`. The page shows `[Stop]`
  in the Run tab's action area while live, "stopping after this turn…" after the click, and the same
  `[Resume]` there once the engine would accept one. A Stop clicked while the run is in the
  scout, plan or close-fix phase is honoured at that phase's next round boundary, the same as in a step (it used to be read in
  step workers only). A stop in the close-fix loop reads "You stopped the run during the fix phase … a resume continues the
  run" (`ralph`'s `phase` option; the step loop keeps "a resume re-enters this step").
  **Reuse workflow — ONE door on every run (2026-10-15, PRD v1.101; it replaced the green-only button and the old edit door)** —
  `ended.actions` carries `{id:'reuse', label:'Reuse workflow'}` on EVERY ending (green, failed, capped, stopped, died, every
  other red, already-green), after `resume` when both show, and on every imported job; a red row's next line is "Change the
  job: press Reuse workflow." The Chat card's Check type is one radio group of three
  (Deterministic · Rubric · Reuse workflow), and the third opens a search picker over `GET /api/author/reuse-jobs` (below) that
  fills the card through this same path (a pick puts the radio on the job's own check type). The button opens the Chat tab's New
  job card filled from the SIGNED job with EVERY box open (job lines and `~` rules, check type, thinking, Inputs,
  Destination, Model, $ cap, Time cap) under a code-owned origin line "Reuse: <job> (run-N)"; nothing is locked and the server
  no longer refuses a changed job box. **The path is decided by the CARD, not the drafted spec** (`jobBoxesChanged(card, originCard)`
  in `src/panel/authorsession.js`): the JOB boxes are the job text, the check type and the thinking tick; the RUN boxes (Inputs,
  Destination, Model, $ cap, Time cap) never decide it. A GREEN origin (an imported job counts as green) with no job box changed is
  today's reuse — the signed plan verbatim, nothing drafted ($0), a new run of the same workflow signed under the ORIGIN job name.
  Any job box changed (green or red origin) drafts a NEW workflow named by the Job name box. A non-green origin with no job box
  changed also drafts (an unproven plan is never reused), signed under the ORIGIN name (another try of the same job). The name is
  fixed before drafting, so the hash the person signs already covers it. The Job name box shows the origin name until a job box
  changes, then the next free `<base>-N` (`GET start-from` returns it as `nextName`; renamable; base = the part before a trailing
  `-<digits>` when that part is itself a run-list or jobs/ job, so `x-2` suggests `x-3`); changing the boxes back restores the origin name. A name owned by a
  different job, or the origin's own name on a changed job, is refused at $0 ("A job named "x" already exists and is a different job.
  Pick another name."; the New job card refuses a name in the run list or `jobs/` with the same sentence, one owner `jobNameTaken` in `src/panel/authorsession.js`); a name typed while nothing is changed is ignored (the origin's is forced). The main button reads Sign & run on
  the reuse path and Start drafting otherwise, flipping as the person types. A new workflow has no schedule until its own first green;
  nothing here ever clears a schedule. Only the schedule card keeps its job boxes locked (it signs the green run's plan as it is).
  Routes, behind `checkHumanGuard`:
  `GET /api/author/start-from?runid=<id>` or `?import=<id>` → `{ok, origin, card, from:'signed job'|'imported job',
  note, green, nextName, specHash, workflowKey, trackRecord:{runs,
  green, notGreen, live, finished, avgSpendUsd, avgWallMs}, line}` (`404` unknown, `409` with an `error` when
  there is nothing to copy: no log, the run's signed job is not on disk, or an imported job that changed, lost its
  dependency or no longer matches its signed bytes); `POST /api/author/start` accepts `startFrom: <runid>` or
  `startFrom: {importId}` beside the card and answers `{ok, sessionId, reuse, state}` (`reuse` false = drafting); the server
  makes the card-compare decision above, so a hand-made POST cannot reuse a plan that did not earn its green. The old
  `POST /api/author/start-from-check` and the "Changed — new job" mode are gone. `GET /api/author/reuse-jobs[?model=<Name>]` →
  `{ok, jobs:[{job, runid, checkType:'deterministic'|'rubric', line}]}` is the Chat card's Reuse workflow picker list: one entry per
  job (same `workflowKey`) with at least one `green` or `already-green` local run (RULED 2026-10-15: an already-green run is a reuse source), `runid` = its newest such run (hand it to `start-from`), `line` =
  start-from's own estimate line, newest green first; imported jobs are not listed. **Identity, two keys:** the
  signature hash `jobSpecHash` is unchanged (it covers the caps and the write fence — what the person signs);
  `workflowKey(spec)` (`src/job.js`, not exported from the package root) is a sha256 over the signed spec WITHOUT
  `source`, `destination`, `writeScope`, `budgetUsd` and `maxWallMs` (`REUSE_OPEN_SPEC_FIELDS`) AND without `provider`,
  `baseUrl` and `model` (`WORKFLOW_KEY_IDENTITY_FIELDS`; `jobSpecHash` still covers all of them). A reuse copies the
  origin's signed spec, sets only `writeScope` (from Destination), `budgetUsd`, `maxWallMs` and the worker from the
  chosen Model Name (`buildReuseSpec(origin, card, rows)`: `provider`; `baseUrl` when the row has one; `model` only
  when the Name is not the provider's default tier — spelled as authoring spells it; a RUBRIC origin with no `judge`
  first gets `judge` = its own resolved judge identity so the judge never follows the worker; an explicit judge is
  kept; deterministic jobs get none), and signs under a
  NEW `jobSpecHash` with the SAME `workflowKey` (the session refuses a spec whose key moved). The job boxes carry the
  signed values read by the Job tab's own readers. **Estimate line** above the card: "Same job — G green · N not
  green · about $X and M min a run", from every LISTED run whose signed spec has the same `workflowKey` AND ran the same worker (provider + baseUrl + model) as the Model box now names — `GET /api/author/start-from?…&model=<Name>` recomputes it when the box changes; none = "Same job — no runs yet on this model" (one run =
  one entry via `legsOf`; the averages read FINISHED runs with exact figures — spend from `chainSpend`, working time
  from `legsWallMs`, resume gaps excluded); unknown is said ("no finished run yet to price or time", "cost not
  recorded", "time not recorded"), never $0 or 0 min; no registry, no plan handover. **An imported job** (its provider is not forced: the chosen Settings row is the worker; a card with no matching row opens with no Name picked) is
  re-verified at the moment of reuse — `readBundle` (the bundle hash covers every close script), `checkBundleDeps`,
  and every close stage's signed sha256 against the bytes on disk over the spec with `$BARELOOP_BUNDLE` resolved to
  the folder — then reused the same way; the close scripts stay in the verified folder (the engine re-verifies
  their bytes at run start and before every close run). An operator-written command close has no declaration for
  `prepareSigning` to ground (it refuses one by design), so that session's gate is the byte check, and the hash the
  person signs at `[Sign & run]` is the spec's own. The ONE wide card button (below the message box; wording from `mainButtonFor`: Start drafting / Sign & run / Check again / Send / disabled) reads `Sign & run` on a Reuse card (one click: the page signs the
  prepared hash as soon as the session reports `prepared`; the server re-checks it). `card.json` (the form text, without `destination`: the Destination has ONE record, `source.json`, which the served state, the readout and the schedule sign read through `recordedDestination`)
  is still written beside `resolved-spec.json` when a session reaches `prepared`.
  **The progress list (2026-10-04)** — `GET /api/author/:id` state carries `steps: [{id, label, status:
  'running'|'done'|'failed', detail}]`, one entry per pipeline step in first-seen order, updated in place (ids/labels:
  `STEP_LABELS`, `src/panel/authorsession.js`); each served step also carries `time` (`took M:SS` once ended, `M:SS so far` while it runs, read from the drafting log, 30 s steps) and the state carries `draftSoFar` (`Drafting so far: M:SS`); the signed-ready plan message carries `drafted` (`Drafted in M:SS · $X`, `draftedLine` in `src/draftspend.js`); `progressLabel` is the running step's label. A drafting call after the first
  relabels the ONE drafting line `drafting (retry N of M)` after a refused try, `drafting (look N of M)` after a passed one (same line, never a second one). A refusal sets
  `state.error` and fails exactly one step with the same text as its `detail`; pipeline text is never a chat message
  (`messages` holds person/model turns only). Two last steps, `hash` ("generating hash", detail `spec hash <full hash>`, done at sign-prepare) and `signed` ("signed hash", pushed by `signRun` when the sign is accepted); the old "SIGNING PREPARED" / "signed — … run starting detached" thread bubbles are gone. The page draws each step's `detail` on its own `> ` line under the step. Destination follows the Source: for a repo source it is the write
  fence (relative `writeScope` globs, never proven as a directory); for a folder source an absolute directory. Both
  are refused at $0, before any model call (the same rule on a fresh and a Reuse card): an ABSOLUTE
  Destination on a repo source → `Destination must be a path inside the repo, like src/digest.js` (before the
  copy); a source that is not a git repo → a plain refusal worded by the kind the source door recorded (a single
  file: "Source must be the repo folder — put the file in Destination"; a plain folder or a URL: "not a code
  project (no git repo found)") — `nonRepoSourceMessage` (`src/source.js`), the one spelling the CLI `run-author` uses too.
  **Import, read only (item 4)** — `src/panel/importroutes.js`. The Workflows toolbar's `[Import]` opens a folder
  browser plus a paste box; an imported job is an exported bundle folder the person can LOOK at: nothing runs,
  nothing is signed, the folder is never written. Routes, all behind `checkHumanGuard` (token + own address —
  new disk exposure, so the strict guard, not the Host guard the plain GETs use): `GET /api/fs/list?path=`
  → `{ok, requested, path, parent, bundle, entries:[{name, path, bundle:true}], truncated, stopped, visited, depth}`
  (job BUNDLES only — a folder holding a regular file `manifest.json` — found by searching DOWN from `path` at most
  `depth` = 3 folders; `name` is the path relative to `path`, `path` the absolute one; symlinks never followed,
  `node_modules`/`.git`/dot-folders skipped, a bundle is never descended into, unreadable folders skipped silently;
  capped at 5000 folders visited (`stopped`) and 200 bundles (`truncated`); starts at the home folder when `path` is blank);
  `POST /api/imports {path}` → `{ok, id, job, dir}` (`readBundle` must come back clean — a plain or tampered
  folder is `400` and records nothing); `GET /api/imports` (the list, every bundle RE-READ now) and
  `GET /api/imports/:id` (one view). Imported list: `<home>/imports.jsonl`, one `{at, dir, job, bundleHash}` line
  per FOLDER (a re-import replaces that folder's line; a file already holding duplicates lists once per real path, newest wins; mode 0600 in the 0700 config home); `id` = the first 12 hex of
  sha256(real path). **Path safety:** the path is expanded (`~`, `~/…` only), refused if it holds a NUL byte, is
  over 4096 bytes or is not absolute, then `resolve`d and `realpath`ed — the REAL folder is listed and recorded
  and the response says which it chose (`path` beside `requested`); a non-directory is refused; a SYMLINK inside the
  search is never listed and never followed; names only, never file contents. **Status, re-read on every list/view:** `ok`, `changed` ("changed since import",
  red: a different/tampered/unreadable bundle) or `missing` ("folder not found"). The view carries goal,
  `checkType`, `success` (the close stage names), `guardrails`, `budgetUsd`/`maxWallMs`, `model`, the history
  the bundle shipped (`history:{greens,reds,total,recent}`, read from the bridges' history rows) and
  `approved`/`approvedText` — approval on THIS machine is `verifyBlessing` (the first green run here writes
  `blessing.json`): approved / not approved yet / stale. The row reads `imported · view only`; the view opens in
  the same Run / Audit / Job tabs as any run (Audit: "no log — this job ran on another machine"), and its one
  button, `[Reuse workflow]` in the Run tab's top action row, reuses the bundle's signed job as described above.
  `GET /api/imports/:id` also carries `runsHere` (how many `runs/<runid>/` folders in the bundle hold a readable
  `spine.jsonl`) and `run`, what the Run tab shows below the imported facts: `{kind:'spine', id, runid, at}` (the
  newest run in the bundle's own `runs/` that ended green; `id` is `<importId>~<runid>`), else `{kind:'bridge', runid,
  at, detail}` (the bridge's green version rendered as a run detail, fields the bridge does not carry left `null`),
  else `{kind:'none'}`; never throws. **An imported bundle's run is served read only** through the ordinary run routes
  under that composite id: `GET /api/runs/<importId>~<runid>` (detail), `…/audit` and `…/rounds` (and `…/job`) read
  the spine inside the bundle (`importrun.js` `safeSpinePath`: a checked name, `lstat`ed, a link never followed); an
  unknown import or run is `404`. Such a run is never in `GET /api/runs`, never live (`live`/`stopping` are false,
  no pid), never resumable or stoppable from the panel.
  **Run-card fixes (item 6)** → a listed run whose runner is alive but whose spine is not written
  yet reads `starting: true` (list AND detail; glyph `▶`, every figure null, `fileMissing:false`) —
  never `file missing`; a row whose runner is gone and whose spine is absent stays `fileMissing`.
  `GET /api/runs` rows now carry `spendFloorUsd`/`wallFloorMs` for a LIVE spine too (previously died
  only; both `null` once a `job-end` exists), the same `deriveDeath` floors the detail carries, so a
  live card reads "$X so far · running Ym" exactly like the right pane.

- **`bareloop run-u <flags…>`** (PANEL-BUILD.md P0 task 2/4) → the person-path run flow
  (the JOBS-table/`--spec` runner, resume, the review door — `docs/wiki/FINDINGS.md`'s
  U-mode). `src/cli.js`'s `run-u` dispatch hands `rest` straight to
  **`src/userrun.js`'s own `main(argv, deps)`**, unparsed — that function is the flag
  grammar's ONE owner, and `scripts/run-u.mjs` calls the exact same function directly, so
  there is exactly one place this grammar is parsed, never two that can drift). Flags:
  `--job <key>` (one of the JOBS table's rows) **or** `--spec <path>` (an authored
  `resolved-spec.json`, F185) — exactly one, never both, never neither; `--resume
  <runid|path>`; `--door <runid|path>` with `--decide <rerun|accept|pause>` and (`rerun`
  only) `--text <…>`; `--review-door`; `--approve <specHash>`; `--registry <dir>` +
  `--workflow <name>`; `--model <id>` (a model id of a ticked Settings line — for a spec that names none) and `--provider <KEY>` (the key's env name, when two keys tick one id; no tier aliases); `--read-shim <off|cap|diff|all>`; `--scout
  <on|off>`; `--ticket <n>` (a job that reads tickets: the ticket to read at run start, a whole number from 1 to 9,999,999,999; per run, never signed; on a fresh start of such a job it may be left out (then the run takes the newest ticket this job has not run, see "The ticket look"), refused on any other job; a resume or door keeps the copy its first start froze) and `--anyway` (needs `--ticket`; runs that ticket even when the job's filter would skip it). A job that reads tickets and works on a code repository freezes its ticket into the worktree's private `.bareloop-input/` (see "Tickets"); the panel's card takes the number typed in its Ticket box (see "The New job card" in Tickets). No key/no injected `deps.provider`: prints the preview (invocation hints, the
  right key variable — the Settings row's own) and exits `0`, spending nothing. A spec that names no
  model and no `--model`, or a model no ticked line carries, is refused at $0 with one plain sentence
  (`Name the model with --model <id>: …` / `<model> is not set up: …`). `scripts/run-u.mjs` is unchanged in behaviour: it is the pre-existing thin adapter
  over this same `src/userrun.js:main`, not rewired to go through `src/cli.js`.
  **Printed commands are spelled the way you entered:** every re-invocation these flows print (the approve
  line, resume, pause, reopen, the interview's run-author line, the author's run-u line) reads `bareloop
  run-u …` when reached through `bareloop`, and `node scripts/run-u.mjs …` only through
  the source-tree adapters; `interview` and `author` left the CLI (PRD v1.114), so they are always spelled
  `node scripts/run-interview.mjs` / `node scripts/run-author.mjs` — the tarball ships no `scripts/`. One owner: `commandFor` (`src/invoke.js`),
  fed by each flow's `deps.invokedAs`.

- **`bareloop interview` LEFT THE CLI (PRD v1.114): `node scripts/run-interview.mjs <flags…>` is the door; its "run it now" offer starts `scripts/run-author.mjs`.** Historical entry: **`bareloop interview <flags…>`** (PANEL-BUILD.md P0 task 3/4) → the close-authoring
  interview, at the terminal, one question at a time (D10; `docs/wiki/FINDINGS.md`'s
  interview surface). `src/cli.js`'s `interview` dispatch hands `rest` straight to
  **`src/interviewrun.js`'s own `main(argv, deps)`**, unparsed — the same one-owner shape
  `run-u` uses, and `scripts/run-interview.mjs` calls the exact same function directly.
  Flags: `--verdict <green|soft-green>`, `--provider <anthropic-api|openai-api|gemini-api>`,
  `--out <outdir>` (all three required, no defaults — PRD item 34 L17: a defaulted provider
  would silently re-lock every interview onto one vendor) plus optional `--budget <usd>` (the
  AUTHORING ceiling, unbounded if omitted) and `--base-url <url>`. It never talks to a
  provider itself: Source and Destination are its own first two questions (proven
  mechanically, $0, via `prepareSource`/`proveDestination`), then the picked class's frozen
  question set (`questionsFor`/`requiredAnswersFor`, `src/authorjob.js`), then the operator's
  own job name/budget/wall. On success it writes `answers.json`/`specdraft.json` under `--out`
  and either offers to spawn the packaged `bin/bareloop.mjs author` (same flags as `scripts/run-author.mjs`, which the package does not ship; only when a clean key is present and no
  install gap remains — default answer is no) or prints the exact command to run it later.
  Because this module reads a real TTY/piped stdin, `src/cli.js` hands it `stdin`/`stdout`/
  `stderr` (the raw streams, not the wrapped `out`/`err` line-functions every other command
  here uses) rather than re-deriving them.

- **`bareloop author` LEFT THE CLI (PRD v1.114): `node scripts/run-author.mjs <flags…>`.** Historical entry: **`bareloop author <flags…>`** (PANEL-BUILD.md P0 task 4/4) → the authoring pipeline: a
  real scout over a real repository, a real model filling the close declaration, D9's three
  mechanical gates, stopping at `prepareSigning` (it never signs and never runs the job —
  signing and running are `run-u`'s territory). `src/cli.js`'s `author` dispatch hands `rest`
  straight to **`src/authorrun.js`'s own `main(argv, deps)`**, unparsed, the same one-owner
  shape; `scripts/run-author.mjs` calls the exact same function directly. Flags: `--source
  <tree>` (a PREPARED tree a source door already froze — an unprepared path dies loud, naming
  the exact command to prepare one), `--answers <answers.json>`, `--draft <specdraft.json>`,
  `--verdict <green|soft-green>`, `--out <outdir>` (all required) plus optional `--timeout
  <ms>` (default 300000, per close stage) and `--budget <usd>` (the AUTHORING ceiling —
  unbounded, and announced as such, if omitted). A REFUSAL IS A RESULT: every stop (an
  interview refusal, an unauthorable close, a stage that cannot run, nothing red at the seed)
  is written to `--out` and counted as admission demand on the module's own spine
  (`author-<runid>.jsonl`), never swallowed. Exit vocabulary: `0` prepared/signable, `1` a
  refusal or a failed gate, `2` operator/config (including a malformed or missing provider
  key), `3` a secret-shaped leak in what this run wrote, `4` an unhandled crash (`author-crash`
  + `author-end{outcome:'crashed'}` on the spine — a spine that stops mid-sentence is
  indistinguishable from a run still in flight, F191). A real OS signal (SIGINT/SIGTERM/
  SIGHUP) during the paid span still writes `author-killed` + `author-end{outcome:'killed'}`
  and then RE-RAISES the signal itself (128+signo), never invents an exit code; SIGKILL is
  named but, being uncatchable, cannot be covered. The library function itself never calls
  `process.exit()` anywhere, on any path — every stop is a returned exit code (an internal
  `throw new ExitSignal(n)`, caught at the bottom of `main`), the same "a library function
  returns a code / throws" rule `src/userrun.js` already keeps. Like `interview`, `src/cli.js`
  hands it raw `stdin`/`stdout`/`stderr` (its one interactive seam is the confirm turn).

  **`--budget` and `--draft-spent-usd` (hamr's ruling 2026-09-28, "one cap covers drafting +
  run"):** `--budget` still means the AUTHORING ceiling, unchanged — the panel sets it equal to
  the job card's one `Cap $`. On a SIGNING PREPARED stop, `author` prints its own known
  drafting spend (a floor, never $0 on an unpriced call — F6) and the exact `run-u` command to
  run it, now including `--draft-spent-usd <known-floor>` when that floor is > 0 — the SAME
  signed `budgetUsd` is the run's cap too, and `run-u` enforces the remainder
  (`Cap $ − drafting spent`) as ITS own ceiling. Nothing here is left for a person to
  hand-compute or re-type, the same rule F185 set for `--spec`.

**Lowering is free; raising needs your yes.** `--budget`/`--wall` on `bareloop run` may lower the
bundle's own signed `budgetUsd`/`maxWallMs` freely (`checkEnvelope` stays tighten-only). A number above the signed one is a RAISE
(`capRaises`): shown back in words and signed by typing `yes` at a terminal (or `--yes`), recorded as a `cap-raise` line in the run's
`approvals.jsonl`; with no terminal and no `--yes` it is refused at `$0` as `envelope-widen`.

**First-run approval, blessing, no-resign.** The bundle's own signed `bundleHash` is what a
human reads and accepts with `--approve` on the run that first blesses it. That first GREEN
writes `blessing.json`; every later run on that machine, against that same unchanged bundle,
needs no `--approve` at all ("no-resign", hamr's ruling) — it only has to pass
`verifyBlessing`. Editing the bundle after blessing (or re-exporting it) changes
`manifest.bundleHash`, so the stored blessing goes stale (`blessing-stale`) and the human
has to approve again.

**Fresh worktree per run; merge stays human.** Every `bareloop run` creates a brand-new
`git worktree add --detach <repo>/.bareloop/wt/<runid>` off `HEAD` and hands that path to
`runJob` as `workdir` — the caller's own checkout is never touched, and no worktree is ever
reused (reuse would let a prior run's uncommitted edits masquerade as this run's own green).
The CLI never merges anything itself: the tail prints the exact `git merge <branch>` command
and leaves the worktree in place until the human removes it.

**`history.jsonl` row shape** — one JSON object per line, one line per `bareloop run` on this
machine: `{ runid, at, outcome, spentUsd, spendComplete, budgetUsd, maxWallMs, worktree,
branch, bundleHash, approveHash, leg? }` (`leg` only from a resumed run's second leg: the same `runid`,
one row per leg). `bundleHash` is the bundle's own signed manifest hash
(unchanged across tightened runs); `approveHash` is the hash of the actual, possibly-
tightened, `$BARELOOP_BUNDLE`-resolved spec that run executed — the two are recorded side
by side so a tightened run's real approval can never be confused with the bundle's headline
signature.

**Vocabulary:** `close-red` means the close **instrument** itself broke — it could not run,
never finished, was killed, or crashed without judging anything (`CLOSE_FAULTS`, above) —
never a judgment about the work. `plan-red` means the close ran, judged, and rendered a real
**no**. A `readBundle`/`checkEnvelope`/`checkBundleDeps` red is a bundle-shape, envelope, or
dependency refusal (before any provider call); it is none of those three — call it what it
is: a bundle-red, an envelope-red, or a deps-red, not a close verdict. (F128's live defect
would, unfixed, have shown up as `close-red` at runtime for a reason that had nothing to do
with the close itself — `checkBundleDeps` exists precisely so a wrong-shape install never
reaches that far.)

**What is NOT in v1 (hamr Q7):** the review door at the run's tail, `soft-green`, any
provider but `anthropic-api`, spine bundling for `formatReplay` on the minting run (only its
`runid` is noted), and tarball packing — a bundle is a plain directory; use `npm pack` on it
yourself if you want a tarball.

### Cross-run learnings — a ledger of lessons, code only (`src/learn.js`, `src/learnstore.js`, the stage words in `src/refusalwords.js`; `docs/product/ITEM33-BUILD.md` "Addendum 2026-10-22 (rev 2)")

No model is called anywhere in learnings (a test walks the import closure). Pure rules in `learn.js`; file IO in `learnstore.js`.

- **Setting:** `learningHints` (`true`/`false`) in `config.json`, absent = ON (default ON since 2026-10-24; only an explicit `false` turns it off). OFF still writes the tally at run end; it only means the planner is handed nothing.
- **Run end:** `execute` (`src/userrun.js`, shared by the panel, the CLI and the bundle runner) calls `learnAtRunEnd({ home, runid, events, auditFiles, spec, specHash, workflowKey, workdir, trust })` once, right after the claim settles, in its own try/catch: a failure prints one WARNING and never changes the verdict, exit code or spend. It writes nothing when the engine has no config home.
- **Cards:** `buildCards({ runid, events, audit, workdir, spec, model, questions })` → `{ cards, suspect, thin, noise }`. FIXED = a check red then the same check passes later in the run; NEVER FIXED = still red at run end. Excluded and counted: noise runs (provider-red, close-crashed, worker-crash, no close spoke), CHECK-SUSPECT (a no-suppressions hit on a prose comment), TOO-THIN (no error kind and no fix files). Written files come from `attempt-diff` events and the gate audit's allow write/edit rows relative to the tree.
- **Fold:** `cardsMatch` / `foldCards`: same job + check, a shared error kind, Jaccard >= 60% on flagged-text tokens (a fit on known cards, not a proof). Code-less cards (kind `other`) fold on the text rule alone, only when both token sets are non-empty (R1, 2026-10-23: UNTESTED on real data; the 60% was fitted on cards with codes). `kindAgrees` is the one kind test.
- **Ledger** `<config home>/learn/ledger.json` (mode 600, atomic, secrets masked): rows `{ id, lesson, count, sample, models, workflow, place, level, trust, runIds, firstSeen, lastSeen, specHash, workflowKey }` (`workflowKey` is the job version; a row without it, written by an older version, matches any version), plus `pending` (holds an older version wrote for rubric runs; new runs write none), `suspect`, `health`. There is no check-wide set-aside (R2, 2026-10-23): a lesson seen in several jobs climbs by the climb rules and is read at its level; all-jobs hints come last. `countLedger` (+1 per run per row), `releasePending` (an OLD hold, written by v0.46.x, counts on the human Accept; `releaseRun` is called from the door's accept path; a rubric run's lessons now count at run end like a deterministic run's, trust `rubric` kept, and `foldRunIntoLedger` returns `held: 0`; reuse/bridge credit still waits for the Accept). A row already holding the run id (a resumed leg, one id) is refreshed from the new card (sample, lesson, key, lastSeen, hash, key, place) but its count, model tally and run ids do not move, `climb` (the level of a lesson, derived at read time by `readableRows` from the rows not decayed at that moment: it can go back down when siblings age past 56 days; the file stores `workflow` only and ignores an older stored level). The ledger keeps EVERY row (nothing is deleted, no `expired` flag is stored; hamr 2026-10-23). Memory is the filter: `readableRows` / `renderHints` skip a row last seen more than 56 days ago (`isDecayed`) and a workflow row of another workflow key (`otherJobVersion`; a cap, time, source, destination, inputs or model change keeps the lessons); a lesson seen again counts +1 on its old row. Old files with `status`/`expiredBy` still load; the fields are ignored and dropped at the next write.
- **Reading:** `hintsForRun({ home, spec, workflowKey })` renders once at run start; `runJob(..., { learnHints: { text, ids } })` → `runPlan` hands it to the PLANNER at the draft and the first replan only, and emits a `learnings` spine record with the exact text. An unreadable ledger file hands the planner nothing, never stops the run, and is not silent: `handedHints` returns the reason and the engine emits a `learnings` record `{phase:'draft', hintsError}` (no `text`); the Audit run detail carries `learningsError` (the plain line from `hintsErrorLine`, home folder written `~`; the spine keeps the full reason) and the learnings box prints it under the title "No lessons were given to the planner" (with hints the title stays "What the planner was told from earlier runs"). `renderHints(ledger, { workflow, place, workflowKey, now })` is the one render (this job, then this place, then all-jobs, highest count first, 2,000 characters, a hint whole or not at all; all-jobs hints last); a FIXED hint adds `What changed:` (first 3 `+`/`-` lines of the stored diff, 150 chars each, then `(+N more)`; never on NEVER FIXED) and a repeated path in a hint reads as its basename (R3, R5, 2026-10-23); the spine's recorded text is byte-equal to a fresh `renderHints(...).text` from the ledger as it stood. The Audit run detail carries `learnings` (read-only); its header counts DISTINCT hints (the same ledger row handed at the draft and the first replan counts once).

### Settings — the keys file, `config.json`, the monthly $ limit, the Providers tab (PANEL-BUILD.md P4a, `src/keysfile.js`, `src/config.js`, `src/monthly.js`, `src/providerrows.js`, `src/panel/settingsroutes.js`)

Two files in `~/.config/bareloop/`, outside any repo:

- **`.env` — key VALUES only.** Plain `NAME=value` lines (optional `export `, `#` comments, one pair
  of quotes). `loadKeysEnv({ env?, home? })` merges it over the environment; **the shell wins** —
  the file only fills names the shell leaves unset. Mode other than 600 = a `warning` string
  (printed on CLI start, shown in Settings), never a refusal. Values go only to provider
  construction; the page and every log get NAMES and found / not set. `keysForDoor(deps)` is the
  door helper: an injected `env` with no `keysHome` skips the file entirely (tests never read the
  real one). The CLI (`run-u`, `interview`, `author`) and the panel both use it.
- **`config.json` — every setting, never a key value.** `readConfig({ home })` /
  `updateConfig(patch, { home })` (atomic tmp + rename, mode 600, unknown fields kept).
  Fields: `learningHints` (true/false; absent = on; see "Cross-run learnings"), `monthlyLimitUsd` (number above 0; absent or `null` = no limit; any other value present
  is a `ConfigError`, refused like an unreadable file), `keys.<ENV NAME>` = `{ shape, baseUrl, legacyMaxTokens }` (the Providers rows' settings: an API shape id, the typed Base URL,
  the "old max_tokens" tick), `models.<ENV NAME>` = a list of `{ model, use, inPerM?, outPerM? }` lines (replaced WHOLE on every save; the customer's own price below). Nothing is built
  in: a row with nothing saved is shape `openai-api`, no address, no lines. A secret-shaped
  string anywhere in the document is refused on save. An unreadable file is a `problem` string and
  a refused run start ($0), never "no limit". There is no monthly TIME limit (dropped).

**Your own price — the model LINE's `inPerM` / `outPerM`.** The customer sets the price of each model they use, on that model's line under its key row, in USD **per 1M tokens**
(input and output): `"models": { "MY_KEY": [ { "model": "<id>", "use": true, "inPerM": 0.006, "outPerM": 1.2 } ] }`. There is no built-in price list. A price is a PAIR or nothing: each number
a finite number 0 or more (0 / 0 typed is a chosen price), and a ticked line needs both (`modelsProblem`, `src/config.js`, the one rule). A line without both prices cannot be ticked, so it
is never in Chat's menu and a run on it refuses at $0 (`<model> is not set up: …`). `ratesFor(provider, baseUrl, rows, model)` (`src/providerrows.js`) reads the line's price (`ratesOfLine`);
the run doors resolve the chosen line once, at $0, before the monthly claim and any worktree or spine (`src/userrun.js`; `src/authorrun.js`; the panel's authoring session): the worker line
prices worker, scout and planner rounds; A priced round is stamped `rateSource:'caller'`
(VOUCHED, see `spendProvenance`). The run preview and the run tail print `price    yours: in $0.006 / out $1.20 per 1M tokens (MY_KEY row)`; a 0 / 0 price is accepted but the
line then ends `— WARNING: this price is $0, so spend and limits read $0`. **The price is yours, and it sets what the cap means:** the cap and the halts run on the dollars your
price produces, so a price set too low weakens the cap. When a vendor lists two prices (for example a cache-hit and a cache-miss input rate) enter the higher one. bare-agent
applies its own cache multipliers (read 0.1×, write 1.25× of the input rate) to cache tokens; they are not configurable here. A price applies from the next run: **past runs are
never re-priced**. Not covered by a price: a native (CLI) session, which reports its own cost, and the reuse engine (`runReuse` / `selectBridge`), which resolves no key row. An
older config's `keys.<ENV>.{name,priceInPerM,priceOutPerM}` still reads as ONE line (ticked when both prices are valid numbers, else unticked with no price) until the first Settings
save of that row's list removes them.

**Monthly $ limit.** `checkMonthlyRoom({ capUsd, home, now })` → `{ ok, leftUsd, limitUsd,
atLeast, heldUsd, heldRuns }`; `monthlyRefusalText(room)` is the ONE spelling: `Max $<left, 2 decimals>
(monthly limit)`, and when run(s) in progress hold money beyond what they have spent, the same line
reads `Max $4.00 (monthly limit, $5.95 held by a run in progress)` (`runs` when more than one). It is called at the run-start seam in `src/userrun.js` `execute` (before any token
spends; the CLI prints it to stderr, exit 2) and at the panel's Sign & run (`signRun` in
`src/panel/authorroutes.js`, refused server-side whatever the page shows). The page only echoes the
same text under `#jf-cap-money` via `GET /api/author/monthly-check?cap=`. "This month" is the local
calendar month; a died or incomplete-spend run makes the total an "at least" figure.

*Drafting spend that never became a run* (2026-10-05, F213). A panel authoring session appends one `call` line
(`{ ..., model, provider, baseUrl, costUsd, unpricedRounds, at }`) to `<session dir>/draft-log.jsonl` after every
metered call, so an abandoned, refused or restarted session's drafting money is not lost (there is no second
total file: `draft-spend.json` is no longer written, and a folder left by the old shape that has the file and no call
lines is still read from it). `readLegs` (hence `monthSpend`, `spendSummary`, `checkMonthlyRoom` and the Money
tab) folds the call lines with `tallyCalls` for every `<home>/panel-sessions/<id>/` whose folder holds no listed run's `spine` or
`patient` (a signed run already carries its drafting spend via `--draft-spent-usd`; no double count). It lands in
the month of the first call, under the provider row it was drafted on; an unpriced call, a torn log line or an
unreadable log makes the figure an "at least". It is not a run: no wall, not in the `runs` count.

*Hold until done.* A run CLAIMS the limit when it starts and holds it until it is done — no lock file,
records only. `claimRun` (`src/monthly.js`) writes the run's row FIRST (it carries its `pid` and
`capUsd`), then reads `runs.jsonl`: earlier claims come first, and only the claims ABOVE its own row count
(rows below it yield to it). A claim above is held at the larger of its spend so far and its cap while
its pid is a live bareloop runner (`isLiveRunner`, `src/runlist.js`, also what `--resume` uses to refuse a
resume against a live run: the process is a node executable with a `bareloop`/`bareloop.mjs`/`run-u.mjs`/
`u-watchdog.mjs` argument, or is itself named so — a recycled pid running some other program never holds a
cap, though a recycled node program with such an argument still would), however quiet its spine (`runIsAlive`, `src/runlist.js`, is the one "is this run alive" rule: the panel's [▶] / [?] glyph reads it too; `--resume` also refuses on the pid in the predecessor's own run-list row, not only the watchdog's record); a claim whose process is gone is closed by whoever
finds it, with a note (`{runid, type:'settled', by:<finder>, reason:'process gone', spentUsd:<floor>}`) and
counts its real spend. If the sum fits, the run goes; if not, it appends `{type:'released',
reason:'refused'}` and refuses with the exact text, nothing spent. A run whose row is listed (claimed, or with no limit set) that then exits at $0 before its spine has a first record (a refused
`--resume` patient, a failing tree setup) appends `{type:'released', reason:'not started'}` too, so it leaves no row; so does a $0 refusal after the spine exists (`SOURCE-MANIFEST-RED`, `DESTINATION-RED`, `CLOSE-TIMING-RED`). A row that cannot be written, or an
unreadable config, refuses too — never "no limit". When a run ends it appends its own
`{runid, type:'settled', by:<runid>, spentUsd, spendComplete, at}`. A settled entry may also carry `reason` and plain `words`: `refused before start` (a run refused after it was listed) and `skipped` (a ticket the job's filter did not let through, MCP + tickets R5) both end at $0 with no spine. Two runs may close the same dead claim;
the FIRST note for a runid is authoritative. `readRunList` folds these entries out of the run rows
(`events`; a `released` claim's row is not listed). Month totals still read real spend off the spines. An
older row with no `pid` keeps the spine-mtime rule (`DIED_MTIME_MS`: a spine written to within it is in
flight, at its leg cap). The refusal check parses only the spines of runs listed in the current local month (plus any claim still held by a live runner); the all-time readers still read every run. A run refused because an earlier claim was itself later refused is the accepted
safe-side cost of doing without a lock.
Only the refusal reserves the cap (`monthSpend().reservedUsd`); the Money tab's month figure is
real spend.

**Money & limits tab** (`GET/POST /api/settings/money`): two tiles ($ and tokens, this month / to date, a
`≥` prefix when a figure is a floor) and a per-provider table ($, minutes, tokens; a run is grouped
by the Providers ROW that served it — its key variable name — and a run no row serves lands under its own shape and address). The limit field auto-saves on
change (no Save button); blank clears it. `POST` needs an explicit `monthlyLimitUsd` key (a number
above 0, or `null`/blank to clear) — an empty or key-less body is a `400`, never "clear the limit".

**Settings > Providers (P4b, P8 — rewritten from fwdloop's m4d-am3 layout; `src/providerrows.js`, `src/modellist.js`, `src/panel/settingsroutes.js`).** One row per key in `.env` that HAS A VALUE, plus a key
only the shell holds when config already names it (`keys.<ENV>` or `models.<ENV>`; its status reads `found in shell`) — nothing is hardcoded, there is no add-row and no remove-row control. A missing `.env`
is created (mode 600, dir 700) on the first Providers read with two comment lines and no key. A value of `null` counts as SET and means "no real key" (the provider is handed the placeholder
`no-key-needed`, never the word `null`; the row shows `set in file`). A key whose value has a space or a line break shows `The key has a space or a line break in it. Fix it in your keys file, then
reload keys.` Each row: the env NAME + status, an **API shape** select (Anthropic / OpenAI-compatible / Gemini), the typed **Base URL** (empty = no run, no list, `type the Base URL`; the Test line reads the server's own sentence `Type a Base URL.`), the **Old max_tokens**
tick (applies to `openai-api` only), **Tokens** (the key's spend), `[ Test ] [ ⟳ Refresh ]`, and its model lines: a **Use** tick, the model name, **In / Out $/1M** boxes, tokens (`—` when no spend row names the model).
A listed id from Refresh is shown unticked and is not saved until touched; `+ type a model name` adds a line unticked. Saves are on change; success reads `saved — applies from the next model call`;
every refusal is a plain sentence in `say` (`Fill both prices to tick this model.`, `Fill both price boxes or clear both.`, `A price must be a number, 0 or more.`, …). **Open keys folder** (in the KEYS strip,
`POST /api/settings/open-keys-folder`) opens the folder of the keys file only (`xdg-open` / `open`, argv array, detached, never a path from the request; a non-empty body is `no-path-allowed`); where it cannot —
another OS, a failed spawn, a test process with no injected opener — it answers `opened:false` and the page shows the path as text.

`providerrows.js` is the ONE owner of "model → key + shape + URL": `keyRows` (`{ envName, provider, baseUrl, legacyMaxTokens, models }`), `effectiveModels` (the older single-name read), `tickedLines`,
`findRow` (rows on the same shape + endpoint — a blank Base URL is blank, there is no default host; the row with a ticked, priced line for the model breaks a tie), `modelChoiceFor(rows, { provider, model })`
(by the KEY's env name; the line must be ticked and priced), `judgePick` (the three refusals: `Tick a model in Settings > Providers. Nothing spent.` / `Pick a model. Nothing spent.` /
`<KEY> is not set up: put its key in your keys file and type its Base URL in Settings > Providers. Nothing spent.`), `resolveWorker` (a run's line: the spec's model, else `--model`; `--provider <KEY>`
narrows), `keyValueOf` (a row's own variable; the `null` marker becomes the placeholder). All doors (`run-u`, `run <bundle>`, `interview`, `author`, the panel's drafting) use it. Routes (all behind the per-start
token and Origin check, GET too; the chat can never reach them): `GET /api/settings/providers` (`{ok, keysFile:{path,exists,refusal}, configProblem, shapes, rows:[{slot, label, envVar, keyStatus, shape, baseUrl,
legacyMaxTokens, tokens, models}]}`), `POST .../provider` (`{slot, shape?, baseUrl?, legacyMaxTokens?}`, every field judged before anything is written), `POST .../model` (`{slot, model, use?, inPerM?, outPerM?}`),
`POST .../models` (Refresh) and `POST .../test` (both ONE free GET of `<Base URL>/models` through `src/modellist.js`, key only in a header per shape, redirect not followed, 4 s; no completion, no spend row),
and `GET /api/author/models` (Chat's Model menu: every ticked-and-priced line, `{slot, model, label, thinking}`, `<KEY> · <model>`). There is no Balance route. Like the authoring routes, a POST body over 1 MiB is refused `413`.
A Chat card carries `provider` (the key's env name) beside `model`; `/api/author/model-check`, `start-from` and `reuse-jobs` take `?provider=` too.

**Settings > MCP (MCP + tickets piece 7; `src/mcpsources.js`, `src/mcpchecks.js`, `src/mcpuse.js`, `src/panel/settingsroutes.js`).** One list, "Path and MCP": the four places bare-agent reads (`~/.mcp.json`,
`~/.claude/mcp_servers.json`, `~/.config/Claude/claude_desktop_config.json`, `~/.cursor/mcp.json`) then the paths added in `config.json` `mcpPaths`; first name wins, a later same-name server reads "same name as above, not used"; a
server with no start command (remote) is listed, never started. A project folder's `.mcp.json` is never read. The page never edits an MCP file, never shows a command, args, env or key, and never reads or writes `.env`. Four routes, all behind
the human-click guard (token + Origin/Host, the GET too; the authoring session has no path to them): `GET /api/settings/mcp` (`{ok, problem, places:[{path, added, status:'found'|'missing'|'not-json', servers:[{name, remote,
shadowedBy, check:{at, ok, tools:[{name, hint:'read-only'|null}]}|{at, ok:false, error}|null, use:{calls, runs, last, denied, tools}|null}]}]}`), `POST .../mcp-check` (`{server}`: press only, starts that one server once with `PATH` and `HOME`
and the home folder as cwd, lists its tools; refusals `unknown-mcp`, `remote-mcp`, `shadowed-mcp`, `already-checking`), `POST .../mcp-path` (`{path}`; `bad-path`, `path-listed`) and `POST .../mcp-path-remove` (`{path}`; only a path you added,
else `path-unknown`). A press appends one line to `mcp-checks.jsonl` beside `config.json` (append-only; `{server, path, at, ok, tools:[{name, hint}]}` or `{..., ok:false, error}` with one fixed plain sentence; a tool NAME and a hint,
never an env value or a command line); the page shows the newest line per path and server. Use counts are read, never written: a ticket read from a run's `source.json` (`mcp.calls`) or a repo job's first `job-start` (`ticket.mcp`), a step's
call from the gate-audit rows of the run's work folder (`<server>_<tool>`; a denied call is counted apart). In tests the person's home folder is injected (`createPanelServer({mcpHome})`, `mcpSources({mcpHome})`), so discovery reads a fixture home.

### The source front door — a plain folder/file/URL, no `--patient` (PRD item 33/M2, `src/source.js`)

A repo job still gives `runJob` a `--patient` checkout it owns. A NON-code job (a resume, a
CSV, a page) has no repo to point at — this door is what lets it run anyway, WITHOUT the
person ever seeing a git repo (H1's fix): the source is frozen into a hidden, scratch git
tree bareloop creates and owns, before any token spends, so the run and its close judge the
SAME bytes.

```js
import { prepareSource, proveDestination, copyOut, readSourceManifest, frontDoorFromManifest } from 'bareloop';

const prepared = await prepareSource({
  source: '/home/me/resume.md',           // an http(s) URL, an existing file, or an existing plain folder/repo
  into: '/home/me/.bareloop-jobs/j1',     // must NOT already exist — fresh, never reused
  destination: '/home/me/profile-drafts', // optional — a DIRECTORY (D3), need not exist or be empty
});
// prepared.tree === '/home/me/.bareloop-jobs/j1/tree' — hand THIS to runJob as `workdir`
// prepared.manifest.seed — the commit `seedAtHead` will read at run start
```

Or the CLI: `node scripts/prep-source.mjs --source <path-or-url> --into <dir> [--destination
<absolute-directory>]` — prints the tree path, the seed, and the exact next command.

**A REPO source on a worktree (P6 item 1, the panel's repo jobs).** Pass `worktree: '<repo>/.bareloop/wt/<id>'` to
`prepareSource` and a repo source is NOT copied: its tree is a detached `git worktree` of the person's own repo at their current
commit (`src/worktree.js`, the one spelling the bundle door shares). `prepared.tree` is that worktree; `into` holds only
`source.json`, which records `worktree`, `repo` and `seed` (= the repo's HEAD — no seed commit is made, no `output/` scaffold
is written). Uncommitted edits in the person's repo are not in it (the panel says so at drafting start: "N uncommitted
change(s) in your repo are not in this job — it starts from commit <sha>"). `.bareloop/` and `node_modules/` (any depth, so packages installed in the worktree never read as worker writes) are hidden from the person's own
`git status` through the repo's private `<common-git-dir>/info/exclude`, never their tracked `.gitignore`. The person's git hooks never run when bareloop makes the worktree (either door). The signed run
(`run-u --spec`) reads `worktree` from that manifest; its spine and books stay in the session directory beside `source.json`,
never inside the person's repo. At the end: GREEN (an already-green run too, which has nothing to commit unless it is a resumed
leg) ALWAYS commits the run's work on its `bareloop-<job>` work branch (authored by `bareloop`, hooks off, arbiter books and
`node_modules` left out) — including a green that opened a review door or whose spine leaked — and removes the worktree folder,
except while a review door is open: that folder is KEPT (a door accept re-runs the mechanical stages against it). The branch stays and the
merge stays the person's (`git merge <branch>` / `git branch -D <branch>` are shown as text). Any other ending (stopped,
capped, died, red) leaves the folder so Resume can re-enter it; a drafting session that ends without ever running (refused,
abandoned) removes its worktree. A panel restart mid-drafting loses the in-memory session and leaves its worktree behind
(`git worktree list` shows it; `git worktree remove --force <folder>` clears it).

> **If your source is a folder, read this first (hamr's ruling):** make a new folder, put
> only the file(s) this job needs in it, point bareloop at that — never your original
> folder. Everything in the folder you name is frozen, read, and paid for. `prep-source`
> prints the same line on every folder prep, and the panel (N6) shows it beside the Source
> field.

**Layout.** `<into>/tree/input/…` is the frozen copy; `<into>/tree/output/` is empty (a
`.gitkeep` seeds it) and is where the run writes; `<into>/source.json` is the manifest,
OUTSIDE the tree — no worker verb can ever read or edit it. One hidden commit, authored
`bareloop <bareloop@localhost>` with `commit.gpgsign` pinned off — never the operator's
identity, never global git config (this repo's own tests run with an empty `HOME`).

**What is admitted today (hamr: "start with already supported files").** A URL is fetched
ONCE with plain `fetch` — no credentials, no cookies, no custom headers — under
`PROVIDER_TIMEOUT_MS` and capped at `MAX_BUFFER`, both reused from elsewhere in this library,
never a second number. Content-type must be `text/*`, `application/json`, or
`application/xml`. A local file or folder must be plain text (a NUL byte in the first 8KB of
any file refuses the whole prep, naming every offending file) and must contain no symlinks
(named, never followed). Each file has its OWN `MAX_BUFFER` ceiling (`source-file-oversize`)
— there is no folder TOTAL cap, hamr's call. A file named `.env` or `.env.*` is refused by
NAME whatever it contains (`source-env-file`), belt-and-braces beside the content scan below.
A `.git` found anywhere BELOW the root is a nested repo and refuses (`source-nested-repo`):
its objects are a second history nobody declared, and the seed could not hold them honestly.
PDF and Word input have no reader here (hole H7, PRD item 33) — logged, not built.

**A git repo IS an allowed source** (hamr: yes — the PR-review job). It is COPIED with its
history, never used in place (the patients-are-copies rule): the working files land at the
TREE ROOT rather than under `input/`, `.git` is copied verbatim, `output/` is added, and the
seed commit goes on TOP of the existing history — so `manifest.kind === 'repo'` and the
worker gets a real repo to review. Its guards (the input stays untouched) arrive with M4. A
`.git` that is a FILE, not a directory — a linked worktree or a submodule — refuses
`source-is-linked-worktree`: its real git directory lives elsewhere, and a copy would
silently commit into the original. Text-only and the per-file ceiling do not apply to a repo
source (a real repo legitimately carries binaries). A Source that is a SUBFOLDER inside a repo
is a repo job too (ruling 2 addendum, 2026-09-13, option A) — the whole repo's tracked files
freeze, not just the subfolder. When that subfolder is itself gitignored or simply untracked,
git tracks nothing under it at all, so the freeze would otherwise silently succeed holding
none of the person's own files — refused instead (ruling A, 2026-09-13) as
`source-untracked-in-repo`: commit the files, or point Source at a folder outside the repo.

**A repo source copies only what git tracks** (D1 rework, hamr's ruling verbatim: "copy only
what git tracks" — closes F164/F165). Files are enumerated with `git ls-files --stage` in the
SOURCE, never a filesystem walk: each tracked path's WORKING-TREE content is frozen (so
uncommitted edits to a tracked file come along), and nothing untracked or gitignored is ever a
candidate — real npm `node_modules/.bin/*` symlinks, this repo's own `.claude/`, a gitignored
`.env`, none of it is read or written. `git add -A` drops `-f` for a repo source (kept for a
plain folder/file/URL, where a `.gitignore` has no honest meaning yet). A gitlink entry (a real
submodule) refuses `source-nested-repo`; a tracked symlink refuses `source-symlink` only when
it resolves OUTSIDE the source root — one that stays inside is legal tracked content, copied
verbatim as a link, never dereferenced. Measured live against a real 15 MB repo carrying
`node_modules` (`~/PycharmProjects/adaptlearn`, the repo that broke F164): 1296 files, 3.16 MB,
0.89s elapsed, ~84 MB maxRSS — no gitignored or untracked content reached the tree or the seed.

**Every frozen file's content is secret-scanned, binary files included** (D2, closes the F166
residual). A binary file (a NUL byte in its first 8KB) used to be hashed but never scanned —
now it runs through the SAME `SECRET_PATTERNS` inventory, decoded `latin1` (byte-preserving)
instead of `utf8`, so an ASCII key embedded in a compiled artifact is still found. This only
matters where binaries are admitted at all (a repo source today; a plain folder/file still
refuses binary content outright via `source-not-text`, unchanged).

**A URL's redirects are followed but never invisible.** The URL the body actually came from
rides into the manifest as `finalUrl` and is printed by `prep-source` whenever it differs
from what was typed, so a link that quietly lands on a login or error page is something a
person can see before a token spends. The final URL is secret-scanned the same way the typed
one is.

**The seed holds every frozen file, and that is CHECKED, not hoped.** `git add` runs with
`-f`, so a `.gitignore` inside the source cannot drop files from the seed (a file present on
disk but absent from the seed would read to a close as the worker having written it); then
the seed is read back with `git ls-tree -r -z --name-only HEAD` (`-z`, so a non-ASCII name is the file's own, F455) and diffed against the manifest's
own file list by name. A shortfall refuses `source-seed-incomplete`.

**Every frozen file's content is scanned for a known secret shape before anything is
written under `into`** (a folder, a single file, or a fetched URL body — the SAME inventory
`scanSecrets` reads, `src/validate.js`; live-proven fix — the door used to scan only the URL
string, so a plain `.env` with a real API key was frozen into the tree and committed to the
hidden git seed untouched). A hit refuses `source-carries-secret`, naming the file path(s)
and the pattern name(s) only — the matched text itself never appears in the refusal, the
manifest, or any file, and nothing is written to disk (`into` does not exist afterward). This
is a shape-based check, not a filename denylist: a secret whose shape is not in the inventory
(a plain database password in a `.env`, say) still passes through — a named, accepted
residual, not this fix's job to close.

**Every refusal is a named `{stop, code}`, never a throw and never silent:** `source-
unreadable`, `source-symlink`, `source-env-file`, `source-file-oversize`,
`source-nested-repo`, `source-is-linked-worktree`, `source-untracked-in-repo`,
`source-seed-incomplete`, `source-git-failed`, `source-not-text`, `source-fetch-failed`,
`source-fetch-timeout`, `source-fetch-oversize`, `source-carries-secret`,
`source-changed-after-scan` (a file's bytes changed on disk between the scan and the freeze
— item 34 L1's TOCTOU close, re-verified by hash rather than cached, so a repo source's
freeze loop never trusts a buffer read a moment earlier), `into-exists`,
`destination-invalid`, `destination-not-absolute`, `destination-not-directory`,
`destination-not-writable`, `destination-contained`, `destination-parent-missing`,
`destination-parent-unwritable`, `destination-exists`, `destination-output-missing`,
`destination-write-failed`, `source-manifest-unreadable`, `source-manifest-invalid`. A
refusal never throws, never overwrites a person's file, and never lands a destination inside
the run's own scratch tree.

**`prepareSource` copies ONLY git-tracked files** (hamr's ruling, unchanged) — a JS/TS repo's
prepared copy therefore never carries `node_modules`, and every close stage that needs a tool
(`tsc`, a test runner) would instrument-stop with nothing telling the person why. bareloop
NEVER runs an install itself for the agent or the CLI doors — the agent only touches gated primitives, never a shell-out to
`npm`/`pnpm`/`yarn`/`bun` on the person's behalf (the one exception is the panel door's own pre-token `npm ci --ignore-scripts` + `npm rebuild` for an
npm lock file, P6 item 3, `src/npminstall.js`; it is never a verb the agent holds). `missingDependencies` is exported ($0,
JS/TS only for now — other languages return `null`, M3b's job): it takes `(treeDir,
sourceSubdir?)` and walks from `sourceSubdir` up to `treeDir` (the same nearest-manifest rule
`detectLanguage` uses, done independently to avoid a `source.js` ⇄ `detectlang.js` import
cycle), and when the nearest `package.json` names a non-empty `dependencies`/`devDependencies`
with no sibling `node_modules`, it returns `{dir, lockFile, manager, command, reason}` (`dir` = the folder holding the manifest, `lockFile` = the committed lock file or `null`) — the exact install
line (`npm ci`/`pnpm install --frozen-lockfile`/`yarn install --frozen-lockfile`/`bun install
--frozen-lockfile` by lockfile, else `npm install`), `cd`-prefixed for a subfolder job. An
invalid `package.json`, no manifest found, or `node_modules` already present all return `null`
— "cannot tell" is never a fabricated gap. `run-interview.mjs` prints the gap and the exact
command right after `prepareSource` succeeds, and now PAUSES there (F182 fix, 2026-09-15):
"Press Enter once it has finished to check again, or type skip to carry on without it" —
Enter re-runs `missingDependencies` on the spot ("packages found — carrying on." or "still
missing (…) — try again, or type skip to carry on without it.", looping), `skip` (or end of
input, treated the same) carries on unresolved. It re-checks once more at the hand-off: a
still-open gap suppresses the "Run it now?" offer entirely (the same shape the unkeyed-shell
gate already uses) rather than spending on a run that would only instrument-stop — this is
what the pause makes reachable: before the fix the interview fell straight through to the
class questions and only ever re-checked once, too late for the offer to ever fire.
`run-author.mjs` refuses
`source-deps-missing` (a `request-red`, routed through the same `refusalEvents()` channel
`language-unsupported` uses) at $0, before the scout and before the provider/key are even
read. Once the person installs packages into the copy themselves, `prepareSource` has already
hidden `node_modules` from `changedSet` via the copy's own PRIVATE `.git/info/exclude` (F177),
so those installed files never read as the worker's own writes — the source repo's tracked
`.gitignore` is never touched.

**Destination is a DIRECTORY, never a filename** (D3 rework, hamr's ruling, 2026-09-12,
condensed in `docs/product/ITEM33-BUILD.md`). It may already exist and need not be empty; it
may sit inside the source itself (the same-dir case: "i can limit your actions to a certain
fix in a certain dir and your output will also be there" — `destination-in-source` is gone). A
job may produce MORE THAN ONE file (his example: a flight search producing one sheet for
"SFO→LAX red-eye" and another for "SFO under $700"); the agent names them, and there is no
`output` field in the manifest any more — `copyOut` always reads `tree/output/` itself, never
a manifest-declared path, which closes the old escape vector (`output/../../x`) structurally
rather than by validation.

**Destination is proven at prepare time, not just in-run** (hamr's ruling: source AND
destination are proven at job start, $0): when `destination` is given, `prepareSource` calls
`proveDestination` BEFORE creating `into` — a refused destination leaves nothing on disk.
`proveDestination` only proves the directory is USABLE (exists as a directory and is writable,
or its parent exists and is writable so it can be created) — it cannot foresee individual
delivered FILE names, since those are not known until the run actually produces them.
`copyOut` takes an optional `into` (the run's scratch root, `<into>`, of which `tree` is the
`tree/` subdirectory; defaults to `tree` for direct callers with no `into`) so a destination
sitting inside the scratch area but outside the frozen tree — e.g. `<into>/profile.md` — is
also caught as `destination-contained`, not just one strictly inside `tree`. `run-u.mjs`'s two
call sites pass `dirname(wd)` (`wd` IS `<into>/tree`) as `into` for exactly this reason.

**A `kind: 'repo'` source's destination is a DIFFERENT thing** (hamr: "destination if for code
on a green then that would be the place agent allowed to do changes") — it names the WRITE
FENCE inside the copied repo, the signed `writeScope` field's job (`src/job.js:363`), never a
filesystem drop-off point. It is recorded as declared, never proven by `proveDestination` and
never handed to `copyOut` (`frontDoorFromManifest` returns `null` for a repo manifest).
Wiring it into `writeScope` landed at M3, ruling 2 — `src/interviewrun.js` (lifted out of
`scripts/run-interview.mjs` by PANEL-BUILD.md P0) parses its own
Destination answer straight into `draft.writeScope` for a repo Source; this door itself still
only records what it was told, unvalidated, exactly as before.

**Every non-empty file under `output/` is delivered, each under its OWN dated name, and
nothing is ever overwritten.** A file named `profile.md` LANDS as `profile-2026-09-12.md`
inside the destination directory; a second delivery of the same name the same day lands as
`profile-2026-09-12-2.md`, then `-3` (the work-branch collision rule), up to `-99` before
`destination-exists`. An empty file is silently skipped (not a delivered result); the batch
refuses `destination-output-missing` only when NOTHING non-empty exists under `output/` at
all (excluding the `output/.gitkeep` seed placeholder). `datedDestination(destination, now,
n)` and `pickDelivery(destination, now?)` are exported and unchanged from M2b — `copyOut`
calls them per file now, at delivery time, rather than once against a single declared path.
`copyOut` returns `{files: [{path, bytes, sha256}]}` and `run-u.mjs` spine-records ONE
`destination-written` per delivered file — the declared directory is not the path anything
wrote.

**The destination is a PER-RUN value, never a signed job-spec field.** A job spec is a
repeatable SHAPE (goal, checks, judge rules), signed once; source and destination vary per
run — the same way `bareloop run <bundle> --repo <path>` varies the repo instance without
touching the bundle's own signature. So `job.js`/`jobSpecHash` carry nothing about it: the
run's own instance lives entirely in the manifest `prepareSource` writes.

`src/userrun.js` (lifted out of `scripts/run-u.mjs` by PANEL-BUILD.md P0) reads that manifest via `readSourceManifest(dirname(workdir))` (`workdir`
IS `<into>/tree`, so its parent is `<into>`) and reduces it with `frontDoorFromManifest`. No
manifest → no front-door behaviour at all — every existing repo-patient job is untouched. A
manifest that exists but cannot be read or parsed is a named stop, never a silent skip. When
a manifest declares a destination, `proveDestination` runs BEFORE any token spends (a job
that cannot land its output should never buy a worker turn first), and `copyOut` runs once,
on a minted `green` — the ONE outcome string a graded close ever mints; `soft-green` jobs
mint the same string, since the class lives on `spec.verdictType`, never on `runJob`'s
return value. A refused copy-out is spine-recorded (`destination-refused {code, detail}`)
beside the green it could not deliver and NEVER changes that verdict — a delivery failure is
not a grading failure.

Not wired yet, named rather than silently absent: `bareloop run` (the exported bundle CLI,
`src/cli.js`) still requires `--repo`; a bundled front-door job is parked past PRD item
33/M5. The intake form that lets a person fill in Source/Destination through the authoring
interview (rather than the CLI above) is item 33/M3, not yet built.

**Running an authored spec needs no developer hand-step any more (F185, fixed 2026-09-16).**
`scripts/run-u.mjs --spec <path to resolved-spec.json>` is an alternative to `--job <key>`
(both, or neither, is a loud $0 refusal): it `validateJob`'s the spec on disk explicitly and
early, then finds the ONE `source-*/` sibling directory beside it that carries a
`source.json` (`run-interview.mjs` prepares the source door and invokes `run-author.mjs`
against the same `--out`, so `resolved-spec.json` and `source-<runid>/{source.json,tree/}`
are always siblings) and reads the workdir (`<that dir>/tree`) and seed off that SAME
manifest `readSourceManifest` already serves elsewhere — never typed, guessed, or defaulted.
No sibling, more than one, a missing seed, or a gone tree each refuse by name. Everything
past that resolution — the `--approve <jobSpecHash>` signature, budget/wall ceilings,
coldReset, the close-first precheck — is untouched: `--spec` only NAMES the job, exactly as
a `--job` row does. `src/authorrun.js`'s (lifted out of `scripts/run-author.mjs` by
PANEL-BUILD.md P0) "SIGNING PREPARED — NOT SIGNED" screen now
prints the ready-to-paste `--spec` command (real path, real `--approve <hash>`, the
key variable the job's key row really reads (`keyNameFor`, F187/F207)) — a person finishing the interview alone can reach a
running job with no `jobs/` edit and no JOBS-table row.

## Architecture

Three layers. An **outer shell** (dumb, permanent): per-run budget cap via bareguard,
retry cap (a count on the close-fix loop, a shell-owned STRIKE ceiling on a plan step),
verdict collection, escalation routing — stateless across runs; nothing inside
negotiates with it. An **emergent middle**: the AGENT-authored plan — bounded steps, each
with its granted verbs, its round cap, its narrowed write scope and its
form-checkable exits — schema-validated by `validatePlan` before tokens burn (the
operator-authored `steps[]` shape is deleted, PRD v1.32). A **floor**: append-only
JSONL spine (single source for every UI), litectx store per job, per-run ledger. Built on
the bare suite: bareagent, bareguard, litectx, barebrowse, baremobile — the full surface
is disclosed to the authoring agent; only admitted verbs are callable per job.

## Extension contract

hamr's law, verbatim: **the agent may author anything whose only verbs are gated
primitives; it may never author the arbiter — the close, the budget, the fence, the
merge.** What an adopter can plug into `runJob` (`src/run.js:205`):

- **Providers.** `provider` (shell-owned LLM binding for the `Loop`/API path),
  `nativeProvider` (a factory required for a `clipipe-subscription` job),
  and `providerFor(tier)` (per-step model-tier provider, forwarded to the plan flow). The judge seam
  (`judgeProvider`) is gone with the old judge. They are documented in `src/run.js`.
- **Close stage kinds.** The catalogue is fixed and enumerated (`LIVE_KINDS`,
  `src/kinds.js:142`: `command-exit`, `count-not-worse`, `pattern-absent-in-diff`,
  `files-changed`, `human-confirms`, `rubric-step`). An adopter's declaration SELECTS
  from this menu; it never authors a new kind — a stage naming an unimplemented or unknown
  kind is a hard runtime stop (`src/kinds.js:1885-1888`), not a way to run adopter code
  inside the close.
- **`emit` — the spine sink.** `makeSpine(file)` (`src/spine.js:21`) returns an
  `emit(type, data)` that appends one JSONL line per event; any function with that
  signature can stand in as a custom sink, but it is write-only — nothing in bareloop reads
  the spine back, so a custom sink cannot feed anything into a run's own decisions.
- **`rates` is data the run doors hand in, not a behaviour hook.** `runJob` / `runPlan` take
  `rates` (`{in, out}`, USD per 1K) resolved from the customer's own price on a key
  row (`ratesFor`, `src/providerrows.js`); bareloop keeps no price table and never picks a price
  itself. A price is the customer's, and sets what the cap means.

Everything else in `runJob`'s options — budgets, caps, the close, the fence, merge/publish
— is arbiter territory and is never adopter-suppliable as behavior, only as signed,
schema-validated data.

## Threat model summary

**Local-trust model, NOT a sandbox.** The worker runs with the OS user's own permissions.
Both the close (`src/ralph.js:222`) and a declared close stage's environment
(`src/kinds.js:351`) start from a full copy of `process.env` and spawn child processes
under it — this is a passthrough, not a jail.

**What the arbiter guarantees:**
- **Cap-not-estimate money and time.** `budgetUsd` is validated `0 < budget <= shellCapUsd`
  with the check's own name, `cap-not-estimate` (`src/job.js:227`); spend is never a
  projection.
- **A signed spec hash refuses drift.** `jobSpecHash`/`checkApproval` (`src/job.js:703,
  723`) mean an edited spec is unapproved by construction; `runJob` red-lines
  `'unapproved-spec'` before any provider call if no approval record matches the exact spec
  version (`src/run.js:289-290`).
- **Secrets never enter the tree, the spine, the ledger, or a close's child process.**
  `redactSecrets` (`src/validate.js:130`) scrubs at every emission boundary in the
  authoring path; `CLOSE_ENV_DENY` (`src/ralph.js:136-153`) strips provider keys and
  known credential-shaped env-var names from the copy of `process.env` handed to a close
  child, by name/prefix/suffix-shape — a strip of a COPY, so the host process (and
  bare-agent, which reads the real key every round) keeps its own credentials.
- **The worker is fenced off the arbiter's own books.** The authoring scout's read scope
  denies the gate audit path and every `ARBITER_BOOK_STORES` path under the workdir
  (`src/authorscout.js:295`); a plan step's read scope is the workdir alone
  (`src/planrun.js:1894`).
- **A signed fence can never name `.git` or `node_modules` (F178/F177).** `scopeContained`
  (`src/validate.js`, design law #1's own function — `validateJob`'s `writeScope` and
  `validatePlan`'s step `scope`/exit `target`/`path` all go through it) refuses any fence/scope
  whose normalized prefix has a whole path segment equal to `.git` or `node_modules` — not a
  look-alike like `.github/**`, `my.git/**`, or `node_modules_util/**`. That alone cannot catch
  a NESTED `node_modules` reachable through an otherwise-legal fence (a monorepo package scope,
  or one a worker creates fresh during the run) — bareguard's `fs.deny` is exact
  prefix-containment only, no glob, so it cannot express "at any depth" even if it were used
  here. **`fs.deny` is deliberately NOT used for either book**: it blocks ALL fs actions,
  reads included, and hamr's ruling blocks WRITING only — reading stays allowed. The runtime
  belt is `tools.denyArgPatterns` (`FORBIDDEN_WRITE_SEGMENT_PATTERN`, `src/planrun.js`): keyed
  to `write`/`edit` ONLY, matched against the serialized action's `path` field, whole-segment.

**What it does not guarantee:** no network egress control and no container/VM isolation —
this repo has neither built nor documented either. `CLOSE_ENV_DENY`'s deny rule matches
only credential-shaped names (`src/ralph.js:136-153`); any env var that doesn't match that
shape passes through to the close's child process untouched. `SSH_AUTH_SOCK` is one of them
and stays on purpose — stripping it would break git-over-SSH inside a close — but the deny
list itself carries no comment saying so; this paragraph is the record.

**What an adopter must do:** keys load from the environment only (`.env.example` below);
the patient is always a COPY of the target repo, never the original — the copy is the
blast radius.

## What's NOT in bareloop, and why

- **No agent-authored arbiters.** Closes, budgets, caps, merge/publish decisions live
  outside the emergent part, permanently — the product's trust story depends on the gate
  being un-gameable (adaptlearn's no-breach record is the evidence).
- **No freeform code as scaffolding.** Configs are schema-validated; config-red before
  tokens burn.
- **No self-adjusted budgets — ever.** Hard cap per run, cap-not-estimate.
- **No swarm / orchestrator frameworks; one process per run.** Fewer moving parts is the
  point of the name.
- **No local shims over baresuite gaps.** A missing/broken primitive is fixed upstream in
  its own package and consumed by version bump.
- **Merge stays human, forever.** For repo jobs the PR is the escalation artifact; a
  human is the close.

## Gotchas

*Recorded here as they're found (repo-side friction goes to `docs/wiki/FINDINGS.md`).*

- **`non-green-verdict` is a misleading refusal verb, and it is kept on purpose.** When
  `runInterview` refuses a job for having no git repository (`repoPath` absent), the refusal
  carries `verb: 'non-green-verdict'` and `path: 'repoPath'`. The name is wrong: the refusal
  is about the GENRE — this authoring flow drafts code-genre closes against a git seed, and
  that is true of BOTH classes it offers — not about the verdict class, and it fires for a
  `soft-green` pick exactly as it does for `green`. **Read `path`, never `verb`, to know what
  was refused.** The verb is kept because it is the demand ledger's key for this refusal:
  renaming it would split one running count into two that read as different demands. Named
  rather than fixed (PRD item 31.2); say so if you would rather have the accurate name and
  accept the discontinuity.

## Constraints

- **Node >= 22** (`engines.node`; barebrowse, a production dependency since Part 1c, needs it).
- **Pure ESM + JSDoc**; generated `.d.ts` ship, never hand-written (LIBRARY_CONVENTIONS §2).
- **Secrets load from the environment** and never enter the spine, configs, or ledger —
  an append-only record that captures a key captures it forever.
- **The spine is append-only** and the single source of truth; every UI (panel included)
  is a pure observer of it.

## The job block (P7) — "The job" + "Inputs"

Goal, Success and Guardrails are one box, **The job**, and Source is **Inputs** (CLI interview and panel card alike).

- **The job:** each plain line is numbered 1, 2, 3 (the number sits in a gutter outside the box). A `~` line has no number and belongs to the numbered line above; consecutive `~` lines join into ONE rule with `'; '`. A `~` line starting `PASS:` / `FAIL:` is refused at $0 ("PASS/FAIL examples are gone — write what you want as a ~ rule.", `PASS_FAIL_GONE_WORDS`); every other `~` line is a rule for the line above. A `~` before line 1 is a $0 red. Empty lines are ignored. `parseJobBlock(text)` → `{ ok, lines: [{ n, text, rule, rules }] }` or `{ ok:false, error }`. `jobBlockFitsCheck` and `renderExamples` are removed (BREAKING).
- **Inputs:** one `label: value` per line, numbered. Line 1 = the repo (absolute path). Lines 2+ = files or folders inside that repo, repo-relative; `proveInputFiles(inputs)` (`src/source.js`) proves them at $0 before any token — exists, inside the repo, tracked, and (files) not an environment file by name, not a symlink, text, under the size ceiling, a known secret shape in a file's content is MASKED wherever bareloop records it, never refused (the P6 worktree door ruling; `.env` by name and symlinks stay refused). A miss is `Inputs, line N: ...`. Search lines and files outside the repo are `only files inside the repo for now`. A Source that is a single file inside a git repo while Deterministic is picked is refused at $0 in plain words: "This file is inside a git repo, and Deterministic is picked: that needs the repo folder as Source. If you meant Rubric, pick Rubric and Revise." The panel proves them in `POST /api/author/start` (400 naming the line); the CLI re-asks.
- **Drafter:** every stage carries `fromLine`, or the line is listed in `closeDecl.refused` with a reason (see `closeDecl` above); the confirm turn's checks are `{ text, fromLine: [N, ...] }`; the plan draws a multi-line check under EACH line it serves.
- **Panel:** the card is `{ jobName, checkType, provider, model, thinking, jobText, inputs, destination, capUsd, maxWallMs }` (`provider` = the picked key's env name, `thinking` = the "Thinking on" tick). The confirm plan is a structured chat message `{ role: 'bot', kind: 'plan', plan }` and the Job tab reads the SIGNED spec through the same model (`src/panel/jobplan.js`: `planFromConfirm`, `planFromSpec`); the page draws both with one `renderJobPlan()`. `GET /api/runs/:id/job` returns `plan`, `jobLines`, `inputs`, `specHash`, `signedAt` (the run's FIRST `job-start`) and `signed` (`YYYY-MM-DD HH:MM · <first 6 of specHash>`, local time). An older spec (no `jobLines`) renders the signed goal as line 1 with its stage names as checks and the note `older job — numbered lines were not saved`; Reuse / Edit / Resume prefill the same fallback.

### A Tickets + rubric job (hamr 2026-11-14, `docs/product/ITEM33-BUILD.md` "Addendum 2026-11-14")

A Rubric job on a repo is allowed ONLY for a Tickets job. Its one input is the ticket: the ticket line is the only input and is renumbered from 1 by `cardInputs` (`src/panel/authorsession.js`;
`ticketRubricInputs` is the same rule for parsed lines), read by the fresh card, the session, the Destination check, a scheduled start and Reuse (`buildReuseSpec`), so a signed spec's `inputs` run 1, 2, 3.
The drafting-time read takes the newest ticket the job has not run (`newestUnrunTicket`, `src/ticketnext.js`) and reads it (`readTicket`, `src/ticket.js`); there is no ticket-number box. The frozen
draft input is that ticket's masked text and carries the list address as its `url`, which run start re-reads (`refreezeUrlInputs`). A rubric card whose first input is a repo and whose flow is not Tickets is
refused at $0: `REPO_RUBRIC_WORDS` = the `job-block/repo-rubric` row of `src/refusalwords.js`, "The first Inputs line is a folder inside a git repo, so this is a repo job, and a repo job is checked by code (Deterministic). Set Check type to Deterministic, or point that line at a folder that is not in a git repo." (the CLI interview refuses a `soft-green` pick the same way, since it always takes a repo).

### A rubric job on your own local files — no judge yet (Part 1a, `src/rubricstep.js`, `docs/product/ITEM33-BUILD.md` "Addendum 2026-10-12")

A **Rubric** job whose first Input is the full path of a FILE (not a repo folder) works on your local text files; there is no repo, no language and no scout. Each Inputs line is `label: /absolute/file`.

- **Door.** `proveRubricInputs({ inputs, into, destination? })` (`src/source.js`) proves every line at $0 and freezes the files under `input/` of the same hidden-git tree a plain folder gets; `source.json` also records `inputs: [{ label, rel, sha256 }]` (hashed once, there). Refused in plain words naming the line and ending "Nothing spent.": a web address or a `search` line ("line N: web inputs (URLs, search) arrive in a later build. Nothing spent."), a relative path, a missing file, a folder, a symlink, an environment file, a file over 5 MiB (`RUBRIC_INPUT_MAX_BYTES`), a file with a NUL byte (not plain text), a repeated label, a known secret shape. `isRubricFilesManifest(manifest)` tells this manifest from a repo's. Destination is the full path of a folder (the finished files are copied there on a minted green); a relative one is refused at $0. Input bytes are read by ONE decoder, `decodeInputBytes(bytes)` (`src/text.js`): valid UTF-8 as UTF-8 (a BOM kept), anything else as Windows-1252, so a CSV saved by Excel keeps its accented letters; the sha256 stays on the bytes.
- **A CSV input (S1, `src/csv.js`, `src/sheetlook.js`).** A `.csv` is accepted as a text input (the door above has no extension filter); it is read as text and, when a line has a `~` rule, looked at by ONE AI call per CSV (`lookAtSheet`, in place of the page-word map; any non-CSV input is looked at exactly as before). The look only names the job's own word for a column; code keeps a word only if it is a real header (a plural matches), and for a word that is no column offers the one column where numbers fill at least 90% of the rows (two or more equal fits are a tie: the question then lists every tied column in a choose-one picker with Drop it and Send, no own words, and the picked column is used). The one-column question is Agree / Drop it / own words, and an agreed column rewrites the `~` rule's own words in place ("Price over 500" becomes "Amount over 500"; no line is added). A `;`-separated CSV (European exports) is read as columns: `parseCsv` takes the separator from the header line (more `;` than `,` outside quotes means `;`). A column's decimal mark is decided once per column from its cells (`columnNumbers`, src/sheetfind.js): `12,50` / `1.234,50` make it a comma column, `8.50` / `1,234.50` a dot column, `12` / `1,250` / `1.250` alone decide nothing (dot style); a column mixing both styles is not offered and not totalled; a currency sign, `1e3`, `0x10` and `.5` are never numbers. A Total line is written in the column's own style (`20,50`). A rule that names a real header is not asked; the sheet checks of every sheet line are built and run as described below (S2 to S4).
- **A sheet's last row (`src/lastrow.js`, 2026-12-25).** Each CSV file input of a rubric job with at least 2 data rows asks the person once, before any AI call, `Is the last row a total?` (the pending ask has `source: "total-row"` and `sheet`; the box's choices are `yes` = `Yes, leave it out`, `no` = `No, count it`, sent with `send('', choice)`). A sheet whose last row's cells are all empty is not asked and nothing is dropped, so the empty-row stop names that row when it is as wide as the header; a row of another width is not named. `yes` drops that row from the run's own copy only; the input's `source.json` row records `lastRow` (`answer`; on `yes` also `row`, `from`, `to`, `text`, and the person's file's `sha256` and `bytes`), and the delivered report names the row. A scheduled start never asks: it takes the answer `getStartFrom` reads from the run the schedule came from (`lastRows`), else counts the row. Known limits: only the last row is ever left out; a schedule reuses the last answer on a later file.
- **A sheet line: the claims box (S3, `src/sheetclaims.js`, `src/sheetrun.js`, `src/rubricstep.js`).** A rubric-step stage may carry ONE part of the new class `sheet` (`{ text, class: "sheet", checks: [ ... ] }`): the bareguard `cells` / `table` checks code built from the person's `~` rules (S2), kept as signed data (so a spec with a `sheet` part signs to a new hash; a spec without one grades byte-for-byte as before). A `sheet` line's step file is `{ "text": "...", "claims": { "<claim name>": <typed box> } }` — no `cites`. A claim name is the check's id (`l<line>r<n>` for a rule row, `l<line>a<k>` for an agent row); it is never a box type (`rows`, `value`, `days`, `bands`) nor `text`/`cites`/`claims`/`results` (a stage-shape red). The box is bareguard's `claimSchema` of the check: `{ "value": n }`, `{ "rows": [row numbers] }`, `{ "days": { "<row>": n } }`, `{ "bands": { "<row>": "<band>" } }`. The worker's brief carries each box's worked example (bareguard's own, `rubricVocabulary`) and one line per box saying what it holds, in `sheetCheckSentence`'s words from the check's typed fields (`l1r1: rows where Amount > 500`, `l1a2: the largest Total`; a row range and a `where` are said there and on the card alike, for every check: `sum of Price from row 2 to row 9`; a `uniqueCount` reads `count of different Name values (blank cells are not counted)` and a `daysSince` `days since Due as of 2026-01-10 (below 0 when Due is later)`; plus, only there, band limits, which way a band's days count when it has `asOf`, the date cell and that a `count` skips blank cells; a `found` check reads `whether any Customer cell is exactly "SARL"`, a whole-cell match), never an op name, the check's raw fields or the answer; code's own row count says what to count: `l1d1: how many data rows the sheet "sales" has, not counting the header.`; only when the step has a `sumIf` or `countIf` it adds one line: do not write a total or a count and do not add the amounts up yourself, code adds them up from the rows you name (it says why: amounts can be in different currencies or number styles; F436). A step with a `sheet` part and no `claims` object is red "answer the claim boxes". A `table` check has no claim and judges the input sheet itself. An empty row (`noEmptyRows`, and so a blank line between rows or right after the header, which `sheetTable` puts back as an all-blank row; a line break inside a quoted cell, a blank line before the header and trailing blank lines are not) reads `Two tables detected in the sheet "feb": row 3 is empty. A sheet holds one table. Delete the empty row, or put the second table on its own sheet.` (several: `More than one table detected in the sheet "feb": rows 3 and 5 are empty. A sheet holds one table. Delete the empty rows, or put each table on its own sheet.`) More than 20 empty rows are said as the first 20 and how many more (`rows 3, 4, ..., 22 and 99,980 more`), and only the first 20 blank lines become rows of the table, so a small file with very many blank lines does not run out of memory. The sheet is always named (its input label), and each sheet with an empty row gets its own sentence. **The empty-row look at $0**: DRAFTING looks at every CSV input at its start, before any model call, and stops with that sentence (`stop: "sheet-rule-fails"`); the same look stops on a CSV input over bareguard's cell cap (rows x columns, `The sheet "sales" is too big to check: 520,000 cells, and the most is 500,000.`, one sentence per such sheet, in the same stop); **run start** looks at every sheet the plan's checks read and refuses the same way, the sentence alone, whether or not the plan carries `noEmptyRows` (a plan signed before such a check stops too). A run frozen before on a sheet with a blank line never goes green, with "the saved sheet no longer gives the table this run recorded at its start": a resume does not repeat the run-start look, so it pays for tries and a replan and ends `step-red` (the terminal says only that the step stopped making progress; the reason is in the run's record), and Accept is refused (`door-accept-red`) and shows the reason. **Run start** (`freezeSheets`, `src/userrun.js` after the page refetch): for each CSV input a `sheet` part reads, the `tableSha` of the FROZEN copy is recorded on that input's row of `source.json` (`tableSha`, and `view`), an unreadable table (a row with another cell count than the header, a repeated column name) refuses at $0 naming the input, (a DRAFT records the same `tableSha` beside its own copy of the input, and so does a Reuse workflow session, which skips the author loop; F355) and the numbered view `input/<sheet>.rows.txt` is written beside the frozen CSV and committed into the seed: one line per CSV line, `row N: <line exactly as in the CSV>` (N is the real line, header = row 1; a blank line shifts nothing; a line break inside a quoted cell is shown as `(continues row N): ...`), no check text and no claim name; the worker reads it for row numbers, it is never graded. **Stage close**: `gradeStep` builds the rubric with the `sheet` checks and calls bareguard's `checkStep(rubric, step, flat, { tables })` on the table made from the run's own frozen copy, held to the recorded `tableSha` and to the door's `sha256`: a sheet changed after the start, or one the run recorded no fingerprint for, is a STOP (exit 97, $0) naming the input; a wrong claim is a red naming row numbers and counts, never cell text. **Code does the math for `sumIf` and `countIf`**: the worker names the rows in a `rows` box (one box serves a sum and a count of one condition); bareguard's `rows` check grades the named rows against the rows the condition selects (so wrong or missing rows are the red, by row number); and at delivery (a green only, `copyOut`'s `amend` hook, `deliveredAmender`) code computes the sum (of the check's column; blanks skipped, a cell that is not a number in the column's own style (`columnNumbers`, src/sheetfind.js, the one reader the column finder uses too: a dot column reads sign, digits, thousands commas, decimals; a decimal-comma column reads `12,50` and `1.234,50`; `1e3`, `0x10`, `.5` and a currency sign are never numbers, F356) makes it "not computed" naming the row and column; the total is written in the column's style, `20,50` for a comma column) and the count from the frozen table and the rows named, and appends them to the end of the DELIVERED step file's `text` (one blank line, then `Total of rows 3, 5, 9: 1,234.50 (computed by code from the rows named)` and `Count of rows 3, 5, 9: 3 (computed by code from the rows named)`); the delivered file stays valid JSON, the file in the tree that was graded is never touched (so a door-accept re-check reads the worker's own file), and there is no sibling file. A number the worker writes for a sum or count (in a box or in its text) is never graded and never in that line. Test-proven (`tests/sheet-run.test.js`, `tests/sheet-run-e2e.test.js`); not yet seen live, and the drafting path does not yet put a `sheet` part in a signed close (S4).
- **A sheet line on the one list (S4, `src/sheetrows.js`, `src/checkblock.js`, `src/panel/authorsession.js`).** A job line with a `~` rule and a CSV input is a *sheet line*: its rules are decided by the sheet checks alone (no page path, no count-pick question, and a row edit the AI sends about it is refused: a rule has never two rows). The checks code builds from the AI's `sheetChecks` (S2) become the line's one `sheet` part in the signed close and rows of the check list: the `~` rule is its own `[you]` row (`L<n>.~<r>`) when its check is built; a `table` (file) check a `~` rule is named in is that rule's `[you]` row too, placed like a cells check; every check no free rule names is an `[agent]` row (`L<n>.sheet.<id>`); a `[default]` row (`L<n>.$sheet`) says the sheet is the run's own saved copy. Code adds two `[default]` checks with no Drop (`L<n>.sheet.l<n>d2`, `no empty rows`, whenever a sheet check stands; `l<n>d1`, shown as `AI's row count — count of rows`, a `rowCount` claim the worker answers, only while a file check stands and no cells check does, decided after Drop / Add; both on the sheet of the line's first check). A row-math check reads from its typed fields, `Total is Qty times Price on every row` (`plus`, `minus`, `times`, `divided by`, `as a percent of`; a constant, a `where`, a row range, a signed tolerance and `allowEmpty` are said too; every check with `allowEmpty` says on the card what it does with a blank cell: `every Amount is a number (blank cells are allowed)`, `(rows with a blank Due are left out)`, `(a blank Qty or Price counts as 0)`). A file check a `~` rule holds that already fails on the draft's sheet STOPS the draft (`Row 3 breaks your rule "..." (line 1). Fix row 3 in the sheet and draft again.`; a list of more than 20 rows names the first 20 and then how many more); one no rule names is refused. A check that reads a column of unclear numbers (`1,250`, or both styles mixed) as numbers is refused, and the rule's reason quotes the person's own cell: its two readings and to write it without the mark or with decimals (`"12,500" that could mean 12500 or 12.5`), or, for two styles in one column, one cell of each and to write them all one way. A rule no check holds is Not checked, with the refusal's own reason or "No check was picked for it, so you judge it at Accept."; a sheet line gets no `$cited` default. A signed row has the kind `sheet` (the signed row fields are unchanged). On the FINAL plan card an `[agent]` row can be Dropped and a dropped one Added back from Suggested: $0, no AI call, the signing gates run again and the hash is the gates' new one (`POST /api/author/<id>/row-edit` on a prepared card); a `[you]` or `[default]` row says why it stays. A Revise keeps a Drop of the very same check (the picks record's `sheetDropped`, tied to the check's typed fields, not its id). The draft records the same `tableSha` the run start would (`recordSheetShas`) so the seed read can grade the sheet stage; a sheet that is no table stops the draft at $0. A word of a line's own prose (no `~` rule) that names no column is not asked yet (not built: Not checked, see the build record). A file check's sentence (`sheetCheckSentence`) always says its row range (`no duplicate Item from row 2 to row 3`), and a row-math check its `where` too (the one file check bareguard lets carry a `where`), so the filter is on the plan card before it is signed.
- **A sheet run's surfaces (S5, `src/sheetrows.js`, `src/panel/server.js`, `src/panel/index.html`).** The Job tab and the plan card read a sheet rule in the person's own words (`covers "Amount over 500"`, never `rule 1`). On the Result tab each check of a sheet line has its mark, and a PASSED one says what was found in the claim's own count or value (`rows checked — 17 rows`, `count checked — 7 rows`, `sum checked — 120`), words copied from fwdloop's `sheetFoundWords`; a string claim and a `table` check say only `<name> checked`, and a cell's text is never shown anywhere. A FAILED check keeps bareguard's gap words (row numbers and counts). The Audit still shows the latest close only. `scripts/sheet-recheck.mjs <run folder>` (a dev/operator tool, NOT in the package `files`, it does not ship) re-grades a run's signed sheet checks on its saved frozen sheet and prints `ok` or the mismatch (exit 0 / 1, 2 for bad usage); it reads only. Test-proven on a scripted-worker engine run (`tests/sheet-surfaces.test.js`, `tests/sheet-recheck.test.js`); not yet seen on a live run.
- **A shape job: an answer that is a list of items with named fields (`src/shapelook.js`, `src/shapemenu.js`, `src/shapebuild.js`, `src/shaperows.js`, `src/shapewords.js`; bareguard `itemShape`, ^0.37; relations ^0.39; number `quantity` ^0.41).** For a job with a `~` rule and no CSV input, ONE extra AI call (the *shape look*, label `shape-map`, `runShapeLook`) runs AFTER the truth checks and the asks, and ONLY when `CheckBlock.shapeCandidates` finds a `~` rule still Not checked (a job whose rules are all checkable makes no call; the prompt names exactly those rules). It proposes, per job line whose answer is a list of items, its fields (`name`, `kind`, `required`, `bounds`, `fromRule`), extra fields and the inputs that give one item each (`itemCountFrom`). The AI only suggests; CODE builds or refuses every field (`buildShapes`): the kinds and the name rules are bareguard's own (`rubricVocabulary.rules.itemShape`; `object` is not offered); a bound (min/max/gt/lt, characters/words, a one-of value, entry counts) is signed only when it is in THAT field's own `~` rule (an AI-added field gets no bound; `minChars: 1` on a required field is "each item has a title"); an AI-added field with no word of the job in its name is Suggested (off until Add); `equals` (yes/no) only on a field with its own rule; an item count only when the person wrote "per <input>" or "each <input>" for real input labels; a reserved reason word (`wrong-value`, `missing` ...) or a name with `. : [ ]` is refused. A failed, unreadable-twice or capped shape look never stops the draft: it goes on with no shape (the spend stays booked) and the draft log says `the shape look did not complete: <reason>; going on without a shape`. RULES FIRST (hamr 2026-11-19): each `~` rule gets today's truth check (fact, cite, count, phrase, pick) first; only a rule that ends with none and no open ask takes the shape field proposed for it, and a line can be facts+shape (the fact part, then the shape part, one `results` list read by `cited` and by ONE closed `itemShape` that also lists `quote` and `values`, no `claim`; the item count stays with the fact part; a line that says a count in its own words ("List 3 flights" = at least 1, no maximum; "exactly N", "at least N", "at most N", "under N" as written) gets a `$ [default]` count row from CODE's one reader of the line (`jobLineCount`, `src/checkpick.js`): the AI's own count is never used, an AI `add` of kind `count` is refused ("the job line says no number of results"), a range, money, a measure or two numbers in one line say no count, and on a shape line with no fact part the count rides the shape part unless a `~` rule or the inputs already set it). There is no "rules or shape" ask. A field covers a `~` rule only with a real bound from that rule's own words (`hasRealBound`; "each item has a title" = required, `minChars: 1`); a rule whose field has none, and a negating rule ("no nonstop"), stay Not checked; a truth check code picked but refused at build leaves its rule free to take a shape field; a rule the page look names in both a fact and `cannot` is contested: no fact checks it and it stays a shape candidate; the cite default always stays on a shape line. A line where no rule took a shape field has no shape rows, so a page job is unchanged. Every shape row shows `[shape]` (form only, not truth) and has Drop, the person's own `~` rows too (that rule goes Not checked, with an Add back button on the card: the `add` op on that rule key through the same final-card row edit as Drop, `src/panel/authorsession.js`; a Revise keeps the Drop). **Relations between the fields of one item** (bareguard 0.39: `compare`, `requiredWhen`, `uniqueBy`; `src/shapemenu.js` names them from the vocabulary): the shape look is also told the three forms (one example each, `RELATIONS_TEXT`, only when a `~` rule is left) and may answer a `relations` list, each `{fromRule, kind, ...}`. Code decides (`buildRelations`, `src/shapebuild.js`): a field a relation names is admitted for it even with no limit in the person's words (not required, the AI's kind, a oneOf whose values are not all in the rule's words becomes text); compare = two DIFFERENT fields of the SAME kind (number, money, date, time), uniqueBy = 1 to 5 distinct fields, requiredWhen = target differs from trigger, trigger text or oneOf, each value waited for in the rule's own words (and in a oneOf trigger's values); bareguard must still sign it (money with no currency or unit, or two money fields of different currencies, drop the relation and the rule stays Not checked). The part carries `relations: [{rule, kind, ...}]` and the fields only a relation names as `rel: true` (no row of their own); the rule's own `[you]` row says the relation (`shapeRelationText`: `end km is more than start km`, `if contract is temporary, end date is given`, `no two items share guest and room`) and the reds read `item 4: end km is not more than start km`, `item 3: end date is missing (contract is temporary)`, `item 4 has the same employee id as item 2` (items from 1; words in `src/refusalwords.js`). A part with no relations signs byte for byte as before. Proven by F413-F415 (real-model proposals) and $0 tests; not seen in a live run. **Signed**: a rubric-step stage carries ONE part of the class `shape` (`{ class: "shape", text, fields: [{ name, spec, rule?, row? }], minItems?, maxItems?, rules? }`), alone on its line (a line is a facts, sheet OR shape line); the stage-shape gate asks bareguard (`createRubric`) at $0; the list rows are `[you]` per rule field (`L<n>.~<r>`), `[agent]` per extra field (`L<n>.shape.<name>`, Drop/Add, Suggested when off), a `[default]` row only when an item count was signed (a `~` rule whose own words are the count, `exactly N` / `at least N` / `at most N` list items, instead sets the part's `minItems`/`maxItems` and has its own `[you]` row; code's `[default]` count row is then Not checked with the reason "your rule on this line sets the item count", and a count red lands on that rule's row; fwdloop v0.37.0, M19 am11), and a Not checked row: whether each one is true is judged at Accept. **Run**: the worker is told `{"results": [{...fields}]}` (no `text`, no `cites`), each field in plain words and one code-built example item (never model-written); `buildStepSpec` adds ONE bareguard `itemShape` check over `results`; a red names the item and the field in plain words (`item 4: "summary" is too long (236 characters, at most 200)`, 1-based, never the worker's values), and each item red is one red for the trend number. The truth of an item is never checked (per-item cite is a later bareguard part); no PDFs. Test-proven end to end on a scripted worker (`tests/shape-e2e.test.js`); seen live only as the failure that started it (run mwmmcjxo), not as a run of this build. **Views** (`src/shaperesult.js`, one model for both): the Result tab draws EVERY shape line, whatever its field count, as a fold (one row per item, `N · name  ✓ k of n  ▸`, opening to one line per field with its value, clipped; a failed item starts open and its reason sits on the field; no separate errors list; no grid); the `.md` report writes the shape-checks line, an items-by-fields table, the Not checked line and, when an item failed, a Failed list. The card, the Audit and the draft readout wear the check-list look: groups `CHECKED` / `NOT CHECKED` / `SUGGESTED`, each row `[tag] kind words` (kind word `truth` = code checks it against the input, `shape` = the form only, `file` = the files), a long reason behind "why", a trailing `Every line` block for the rows no line owns (`kindOfCheck`, `finishPlan` in `src/panel/jobplan.js`).
- **No examples.** The `~` lines are the checks; a `~ PASS:` / `~ FAIL:` line is refused (above). A rubric on a repo is refused at $0 (`job-block/repo-rubric`, above) unless the flow is Tickets.
- **One output per job line.** The worker writes `output/steps/<n>.json` for job line n: `{ "text": "...", "cites": { "<input label>": [ { "claim": "...", "quote": "..." } ] } }`. The worker's goal is written by code (`rubricGoal`) from the numbered lines and the frozen input paths, and states this contract (`stepFileContract`, one text shared with the composer's prompt). `output/steps/` is delivered with the rest of `output/` (`copyOut`: `steps/<n>-YYYY-MM-DD.json` under Destination).
- **One markdown report per run (`src/resultmd.js`, `copyOut`'s `report` hook).** On a minted green of a rubric job, `copyOut` writes ONE `<job name>-YYYY-MM-DD.md` at the Destination folder root (`-2`, `-3` the same day; never overwrites: when that name is taken it is written under the next free same-day name instead, hamr 2026-11-18, and its `destination-written` record carries `pairedTaken`, the name it could not take; the Result tab's `Saved` row says so in code's words), in the same call as the per-step `steps/<n>-YYYY-MM-DD.json` files, which stay exactly as before (the Result tab reads them). It is recorded as its own `destination-written` `{path, bytes, sha256}`. Shape: `# <job> — run-N` (the panel's run number), `Passed · 18 Nov 2026`, then per job line `## <n>. <line text>`, one `Rule: <text>` per `~` rule, `### Checked by code` (bullets; after the counts and totals, one `- <rule words>: checked on all N rows ✓` for each passed file check that holds `~` rules, never an `[agent]` one; a check with a row range or a `where` reads instead which rows it looked at, with no count: `checked only on rows where Status is "paid" ✓`, `checked only on rows 2 to 3 ✓`, `checked only on row 2 ✓`, or `checked only on rows 2 to 9 where Status is "paid" ✓`; a check with `allowEmpty` says its blank-cell words before the mark, `checked on all 3 rows (blank cells are allowed) ✓`) and the worker's text under `### The AI's answer (not checked — you judge it at Accept)`, or `### The answer` only when code checked the line's OWN text (a countable measure of it: words, lines, sections, list items, phrases or the numbers in it; copied in rule from fwdloop v0.36.0 `proseCheckedOf`). A Not checked `~` rule row on the line, or a line carrying only the default note, a quote or a sheet check, reads "not checked"; the `$` prose meaning row alone does not. A shape line's section is the table of the shape views above. Checked by code: a SHEET line's claims, each named with the plain sentence of the check that grades that claim (`Rows where Amount > 500: 7, 9, 10`), then code's own `Count` and `Total` computed from the rows named, each keeping its rows when the job line has two or more of that kind (`Count of rows 2, 3: 2`) (the worker's numbers are never printed; a claim only a `sumIf` or `countIf` check carries, or no check carries, is left out), `days`/`bands` maps one bullet per row; a FACTS line's `#### Result k` blocks, one `- Name: value` bullet per value (names as words: `departure time` becomes `Departure time`), then `from the page: "<quote>"`. Never JSON braces or check marks; `cites` are not written. Not written: a red run, a repo job (it delivers no file), an old run (not rewritten). The Result tab's top card shows a `Saved` row linking it (`GET /api/runs/<id>/download?i=<n>&view=1` opens a `.md`/`.txt` inline as `text/plain`; without `view=1` it is an attachment). A row-math check's line says its signed tolerance in the bracket, as the plan card does (`checked on all 3 rows (within 100) ✓`), and a sheet whose last row was left out has its own line under the head (`src/lastrow.js`).
- **The close.** The text genre (`closeDecl.lang: "text"`, `RUBRIC_LANG`; `DECLARABLE_LANGUAGES` = the code languages plus `text`) has two kinds: the mandatory `changed-from-seed` guard and `rubric-step`, one stage per job line (`params: { step: n, parts: [...] }`, `fromLine: [n]`). A code job never sees `rubric-step` (`catalogueForLang`). `rubric-step` builds bareguard's rubric at every run (input shas from `source.json`) and grades the step file: `happened` (it exists and is a JSON object), `text` present, then the countable limits on `text` (`maxWords`, `minWords`, `maxLines`, `sections`, `sectionWords`) and `cited` per input the step cites (every quote found word for word in that input, spacing and `**` ignored; every number in a claim in its quote). A missing, cut-off or non-object file is a RED; an input that no longer matches its frozen sha, an unreadable `source.json`, a file over 5 MiB or a rubric that cannot be built is an INSTRUMENT STOP (exit 97). A step file cut inside valid JSON cannot be told from a short answer; that limit is stated, not hidden. A symlinked step file is red, never followed.
- **Every part is sorted at drafting** (`class`: `countable` | `judged` | `guard` | `none`), and `checkRubricParts` reds in the person's words: `line N: this rule needs the judge, which arrives in the next build. Nothing spent.`; `line N: '<part>' can't be counted or checked against a quote. Say it as a count (words, sections, rows) or as something a quote must show.`; a guard (`line N: '<part>' is about web sources, and this job has no web input. Nothing spent.`); contradictions name both parts and both numbers; a stage must serve exactly its own line; a `cited` part must name one of the job's input labels. These codes are `rubric-*` and print whole in the drafting and signing stops (`draftStopText`, `signingStopText`).
- **Signing is $0.** `prepareSigning` has gates 1-3 only (the paid calibration gate is gone), so signing makes zero judge-round records. Not in this build: the final human accept, web inputs and search, chips (see the addendum's deferred list).
- **Confirm turn (ruling 1A).** A rubric job on local files runs the same form -> confirm turn -> sign flow a repo job has (one confirm turn, two rounds at most; the scout stays off, the survey is the numbered inputs). `authorCloseForJob` runs it when `isRepo` or `lang === 'text'`. The protections shown are code's, never the model's: `confirmProtections({ verdictType, lang, writeScope, jobLines })` lists the text genre's guard (`changed-from-seed`), the write fence and, for every numbered line, `line N file — output/steps/N.json must exist, be complete JSON, and carry text`; the same list is fed to the model as ALREADY COVERED, and `RUBRIC_CONFIRM_NOTE` tells it a check here is a counted limit or a claim backed by a quote (anything needing judgement goes in `notChecked`). The confirmed plan reaches the composer, and its goal sentence rides in the worker goal as "The plan the person confirmed". `POST /api/author/start` skips the repo proof of Inputs for a rubric card whose first input is a local file (`looksLikeLocalFile`); the session proves each line.
- **Fix-loop number.** A red `rubric-step` stage puts `detail.redCount` on its result: failing claims under a `cited` check (bareguard's `measured`) plus 1 per other failing check; `trendValueOf` hands it to the governor as `closeGrade` `{ stage, value }`, lower is better (no prose is parsed).
- **Panel wording.** `stageQuestionText` words a rubric-step stage "line N — does its output pass the line's checks?". The worker brief also tells the worker to copy every number, time and price in a claim exactly as the input writes it ("9:27 AM", not "09:27").
- **Shown == run (run mv5bk400).** The plan card after drafting is built from the signed close (`checksOfClose`, code-written sentences), not from the confirm turn's prose. A countable part may list the confirmed checks it carries out in `covers` (the composer prompt numbers them `#n`); `reconcileRubricPlan` moves every confirmed check no part covers to Not checked ("... — nothing in this close counts it or checks it against a quote"). `signRun` calls `planMatchesClose(session.state.finalPlan.checkItems, closeDecl)` and refuses, spawning nothing, when the two differ. `minClaims` / `maxClaims` (parts with `value` + `source`) count the claims listed under an input: `flattenStep` takes the count from the file's own `cites.<label>` list as the field `claims:<label>` and bareguard's `min`/`max` compares it. A free-text note is never a check.
- **Labels.** A text close carries `genre: "TEXT"` (`genreForLang`; `TYPES` is for code languages, and a genre must match its language); its spine records carry no `judgedCount` (no judge ran); the progress list words a file job's steps from `FILE_JOB_STEP_LABELS` ("copying input files", "reading input files").
- **Panel topbar.** `bareloop · v<version> · automate a job, verified`: the version is bareloop's own package.json, read once when the panel starts and templated into the page when it is served (`__BARELOOP_PANEL_VERSION__`), so it is the version the process runs, not what package.json says now. Right of the host line and left of Settings sits the online dot (`#online-dot`): the Runs list read (the 10 s poll, no new endpoint or timer) paints green `online` on any HTTP reply, even an error status or a 200 whose body will not parse, and red `offline` only when the read fails with no HTTP status (the panel process is gone); a page render error after a good read never paints it offline.
- **After drafting, the code-worded card is the only plan on screen (run mv5e1ktb).** The confirm turn's plan bubble is the drafter's own prose (written before any close existed) and used to stay in the thread above the code-worded card; when the rubric card is ready the earlier `kind:'plan'` messages are dropped. `partSentence` now reads "1 line" / "1 word" for a count of one.
- **Each `~` guardrail is its own row on the plan card.** `planFromSpec` / `planFromConfirm` lines carry `rules: string[]` (the line's own `rules`, else the joined `rule` split on "; "); `renderJobPlan` draws one `~ rule` row per rule under its numbered line, in the plan card and the Job tab alike (one renderer). Gutter numbers stay on job lines only.
- **The review door's held line is true for a no-judge close.** Credit is held by VERDICT CLASS (`quarantinesCredit`: soft-green), whether or not a judge ran; the door now says "this is a rubric (soft-green) job, so its green earns NO reuse credit until you accept it, whether or not a judge ran". Wording only; `bridges.js`/`reuse.js`/the Reuse refusal still say "rendered by the judged floor".
- **A refused drafting try records why.** `authorClose` emits `onPhase('author-try-failed', { call, i, of, reds | reason, declaration? })` for a try refused by validation (the scrubbed reds), by a vacuous or stopped seed read (a `reason`), or by an all-cut-off reply; the panel writes `{kind:'try-refused', no, call, reason, reds?, declaration?}` to `draft-log.jsonl` (`tryRefusedText`, `src/authorreadout.js`, the code's own red details) and shows `<call>: refused — <reason>` on the drafting step's detail line. The CLI prints it via `phaseLine`. The refused declaration itself rides beside it (`declaration`, secrets masked; `declarationText` + `declarationCut` when over 60000 characters), so a failed draft can be read and replayed at $0 (`declarationRecord`).

### Check picks — the person chooses how a `~` rule is counted (R10 = fwdloop M10 am16-am21, `src/checkpick.js`, `OFFERED`/`plainWords` in `src/refusalwords.js`, `src/checksuggest.js`, `src/pickrecord.js`)

For a rubric job (a text file input; `RUBRIC_LANG`) the **drafter writes no word, section, line, list-item or phrase check**; the person's picks put them there. All of it is fwdloop v0.29.0's, ported and ruled 2026-11-09 (`docs/product/ITEM33-BUILD.md`, R10).

- **Shape fields keep only what the input writes, and link to every rule that grounds them (2026-12-01 and 2026-12-02; `src/shapebuild.js`, `src/shaperows.js`, `src/refusalwords.js`).** **Nothing is added:** a shape money or number field keeps a currency or unit only when the input (or the person's own `~` rule) writes it (`signsOnInput`); a sign written stays a money field, a unit or currency written in WORDS ("US dollars", "kWh/100 km") becomes a number field with bareguard's `quantity: {unit, decimal}` (the unit copied exactly as the input writes it, the decimal mark picked by code from how the input writes its amounts, never by the AI), and nothing written is a number read from text. The page money fact follows the same rule: no sign or unit on the page and a plain number after its label (no sign before, no sign or word after) makes it a number fact on that label. The field a `requiredWhen` asks to be given (its target) is always presence-only text. **Rules and fields link both ways:** a field carries EVERY `~` rule of its line (still Not checked by truth) whose words ground at least one of its bounds (a quantity's unit counts as a bound), and one rule may feed several fields (the old "rule N already has a field" refusal is gone); each bound is grounded in the pointed rule first, else in another candidate rule of the line; a rule keeps ONE row, which names every field it feeds, each with its own words in quotes, an arrow and the field text (`shapeRuleRowText`, layout built in code, not a table sentence). **One reason per Not-checked row:** `lookWhyOf` (`src/refusalwords.js`) gives the one reason of the fact that was left out; reading notes stay under "how the page was read". **Per-item money labels** (`src/pagerules.js`): two or more listed labels that each sit on their own page line and read different values ("Basic plan: $12", "Pro plan: $29") sign the money fact with no label (it reads the sign on each item's quote), the look fact carries `itemLabels`, and the close signs them as one any-of phrase fact beside the label-less price (a quote must hold one item label); any other empty-label link is Not checked. A shared label ("From") or a lone labelled line is unchanged. The Result tab's shape field names share one column as wide as the longest name. Test-proven and seen on live drafts of sessions smx61zusocao9 and smx66u9tuq0mt; the per-item labels are test-proven only.
- **Numbers the answer writes must be written in the input (R3 and T1b, 2026-12-06 and 2026-12-07; `src/shaperows.js` `shapeValueReds`, `src/rubricstep.js` `textNumberReds`, run by the close next to the cites).** A shape job's number or money field is red when no single line of the run's input writes its value (`item 2: "price" is not written on any line of the input`, on that field's row); a rubric answer's `text` is red when a number it writes is in neither the input files nor the job's own words (`line 1: "text" has 1 number that is not written in the input or the job`, the count and never the value; list numbers like `1. ` are not read). Both read numbers through ONE owner, `numbersWritten`/`numberTokens` (`src/text.js`): a minus (`-`, U+2212 or the en dash) counts when not directly after a digit or letter, a leading dot is 0.n (`.5`; not after a digit, letter, dot or ellipsis), the last of `.`/`,` is the decimal, a repeated mark kind is thousands only when every group after the first is exactly 3 digits (`1,234,567`) or it is Indian grouping (all commas, first group 1-2 digits, middle groups 2, last 3: `1,00,000` is 100000), else the groups are separate numbers (`1,2,3`, `v1.2.3`, `12,34,56`), an unclear `1.234` has both readings (a known, accepted leak). A repo job and a sheet (CSV) input are not checked. The strip of list numbering is a linear regex (F450); a nested quantifier there hung the close.
- **Sheet number columns (`src/sheetchecks.js` `commaNumberColumns`, per-column `decimals`, new in bareguard 0.43).** A number check on a column written with a decimal comma (`12,50`, `1.234,50`) is built and signs `decimals: [{column, decimal: ','}]` for exactly the comma columns the check reads as numbers, nothing for a dot column (its bytes and signed hash do not change); an AI-sent `decimals` is dropped, code decides. A column whose numbers are only unclear (`1,250`, `1.250`) is not a number column: code never guesses the mark.
- **A money field whose sign the input never writes (`src/shapebuild.js` `unitAfterNumbers`, copied from fwd M23 am3).** The unit the input writes after its numbers (the longest common start of the words after them, at most 4 words, kept only as a start the person's own rule writes) becomes a `quantity` unit on a number field instead of an unchecked plain number; no word list, no AI call. The scan is linear in the line length.
- **The Result tab's failure note (`src/runread.js` `redLine`, `getRunResult` in `src/panel/server.js`, copied from fwd v0.45.0 M24 am5 items 1-2).** A run that did not end green carries `gap: {head, line, more, moreText, forLine}` (`head` = "Why it failed:" from the words table, `line` the check's own first gap line). `forLine` is the job line whose step failed: the failing `check-passes` is named by the `check-run` record `src/replay.js` pairs with it (the ONE pairing, `attemptWindows`), that name is a rubric stage, the stage serves one job line; `null` when no record names a line that has a box. The page puts the note inside that line's box after its checks, or under the boxes when `forLine` is null. A shape item with no text field is named by its quote line (`2 · Basic plan: 12 US dollars a month`).
- **The twelve pickable rules** (`OFFERED` in `src/refusalwords.js`, bareguard `^0.37.0`'s own `rubricVocabulary`): `nonEmpty`, `maxWords`, `minWords`, `maxLines`, `listItems`, `maxListItems`, `minListItems` (bareguard 0.35, F315: "at most / up to / no more than N bullets" and "at least N bullets" map to these; "exactly N" and a bare "N bullets" stay `listItems`), `sections`, `sectionOrder`, `sectionWords`, `mustCarry`, `blockLines`. Each is a `countable` part of the line's `rubric-step` stage (`COUNT_CHECKS` in `src/rubricstep.js`, same mapping to bareguard `createRubric`/`checkStep`), with one fixed plain sentence from `partSentence` (the plan card) and `plainWords` (the ask). `cited`, `minClaims`, `maxClaims` and `numbersFromFacts` are NOT picks and are drafted as before.
- **The call.** After the look and its asks, before the confirm turn, ONE call (`runCheckSuggest`, over `askStructured`: the ceiling is read first, one retry, the scrubbed answer and its price land in `draft-log.jsonl` as `call` label `check-suggest`) suggests, per in-scope `~` rule, one check or `none`. The tool is `suggest_checks` with a per-rule `anyOf` answer form. An unusable answer reads "I can't check this" for every rule (never a guess). Needs `pickGenerate` (the panel wires it from the draft's provider; absent = no pick path, nothing asked).
- **Scope (`scopedRules`).** A rubric job's `~` rules, minus a rule a kept look fact carries (`forRule`) or the look put under Not checked, and minus (fwd's `codeScope`) a rule of a job with a web-page input that names no whole-output word number. `guardLines` cover whole lines and never settle one word-count rule, so they do not remove a rule from scope. D5 mandatory guards are never offered or replaced.
- **Keep-or-drop (`keepOrDrop`).** A suggestion is kept only if its rule is on bareguard's list AND offered, it carries only that rule's own fields, every number is one the rule names (`maxWords 80` for "under 80 words" is dropped: the rule names 79, `wordBoundNumbers`) and every word is a word of the rule; a words pick that points the other way from the rule ("500 words minimum" sent as `maxWords`) is dropped with the reason "points the wrong way"; a section count must match the rule's.
- **The asks** are the look's own ask path (`source: 'look'`, `ask: 'reading' | 'check'`), BUTTONS ONLY (Addendum 2026-11-15 (f)): `Line n, guardrail "<rule>": I propose <plain words>.` answered Agree or Drop it. A rule no check can prove (no proposal to Agree to) is NOT asked: it is Not checked at once with `REASON.noRule` (option A; the `I can't check this` ask and `no-check` are retired). **The cap:** a proposal never counts, except a words rule the AI read the other way from code (code reads a direction from a real phrase and the AI picked the opposite check: the question then says both, `Line n, rule "<rule>": I read this as <code's words>; the AI read it as <the AI's words>.`, `wordsDisagreeQuestion`); that one and the asked reading questions count toward `MAX_QUESTIONS` (3), else the draft stops at $0 (`look-asks-too-many`) and lists them. `agree` REPLACES the asked rule with the plain words and picks the check (one rule in, one rule out; the check list is the one owner and the job text is rebuilt from it); `drop it` leaves it Not checked. While a check question is open, `POST /api/author/<session>/send` with typed words and no `choice` is refused 400 `bad-choice`; a typed choice `rule` is refused for a check question (`refuseChoice`). The drafter's own try-3 questions, the Destination question and the CLI keep typed answers.
- **What the plan carries** (`applyPicks`, before validation): on each stage of a line this call settles, the drafter's own shape parts are gone, a part per pick is added with `rules: [the rule]` (an answer replaced that rule, so there is no second line), and every other settled rule is a `refused` entry with a reason from `NOTE_WORDS` (`You chose to leave it Not checked...`, `Your own words are on the line...`, `No check was picked for it...`). The drafter and the confirm turn are told which rules code settles (`settled`). The plan card draws a `You picked` row per pick (chat plan card; the Job tab shows the check rows and the Not checked rows of the signed close, not the label).
- **Revise, Start over (am17, am18, am20).** `picks-record.json` in the draft's session folder holds one entry per pick keyed by the job line's WORDS (plus its order among equal lines) and the rule's exact words, never a number. The card sends `carryFrom` (the id of the draft it follows); the next draft keeps every pick whose line and rule words still match (not sent to the call, not asked, not counted, marked `kept from last draft`), asks only what is new or changed, and a deleted rule takes its pick. Revise reopens the boxes holding the server's card (the `~` rules as the answers left them) and names the draft it follows (`carryFrom`, with `carryKind` = `revise` or `startover`); it does not draft. Each draft has 2 revises (fwdloop M4e am14 item 3): the plan menu shows "2 revises left" / "1 revise left" beside **Revise**, and after the second the same button reads **Start over** (there is no separate Start over button; it also reopens the boxes, and its draft has 2 new revises). A revise is a new session, so the count rides the link: `revises.json` (`{used}`) in each draft's folder, a Revise draft has the followed draft's `used` + 1, a Start over or a first draft 0, and the session state carries `revisesUsed` / `revisesLeft` (a refresh brings it back). `POST /api/author/:id/abandon` with `{kind:'revise'}`, and a start whose `carryKind` is `revise`, are refused (409, plain words, nothing ended, no model call) when that would be the third. The draft log carries `{kind:'draft-label', label}` for a Revise or Start over draft (`src/revises.js` `draftLabelOf` owns the words; none for a first draft); the drafting part (`draftingPartFor`) exposes it as `draftLabel`, shown as the Audit Draft group's first row.
- **One rule in, one rule out (2026-11-14; replaces the earlier am21 "editing an agreed line" pairing).** An answer replaces the asked `~` rule (same line, same rule number), so there is never an agreed line beside its source and no follower row; a Revise that edits the replaced rule simply makes it a new rule, asked again. A counting rule whose own words already are the check ("exactly 3 list items", `obviousCheck`) is settled as written, with no question.
- **The note question (2026-11-14 (b), `src/noteask.js`).** Only when a rubric line ends facts-only, ONE typed call (the destination call's provider, model and thinking-off; one retry; no repair) asks per such line whether it also wants written words. Code decides: yes adds a `$` row "line N writes a note — the note must be there" with a countable `nonEmpty` part beside the facts; no changes nothing; a failed call shows a Not checked row. Test-proven; not seen live.
- **A label the page writes with a colon (`withColon`, `src/pagerules.js`).** When every place the page holds a value label has a colon right after it ("Departure time: 10:24 AM."), the label is signed with the colon; one bare place leaves it as given. A `!` phrase found in no result row of the line's money fact, and a `~` money rule in another currency than the page fact, are Not checked with plain reasons, never built.
- **Last-try drop (PRD v1.131 tick 4, `dropExtras` in `src/checkpick.js`, `dropAfterLastTry` in `src/authorflow.js`).** Rubric jobs only, only after the LAST try failed the plan check: when every red points at one part the AI wrote (not a pick, not a guard, not a `numbersFromFacts` part), those parts are dropped to Not checked (a pure extra as a `line N: "<words>"` note, a part that carried a `~` rule no other part carries as that rule's `refused` entry, both with `DROPPED_WORDS`) and the plan is checked once more; any other red keeps the refusal. Known gap (F309): a line whose only AI part is dropped leaves its rubric-step with `parts: []` and the plan can still sign with zero checks. Seen live in paid round 6 (3 drafts; paid round 5: 0 firings).
- **Retention record (PRD v1.131 tick 7, `retentionOf` in `src/checkpick.js`).** When a rubric draft ends, `authorClose` reports the `draft-retention` phase once and the panel session writes one `{kind:'retention', no, lines:[{line, aiParts, kept, dropped, picks}], at}` row to `draft-log.jsonl`: counts only, no words. Seen live in paid rounds 5 and 6 (a record on every draft that reached a declaration; a draft refused before one has none).
- **One label list.** For an input the page-word map read, the drafter is offered only the labels the draft gate accepts (`labelListsFor`, `src/factwords.js`); any other input keeps the code-made scan list. The gate itself is unchanged. Leaning, not proof: `rubric-fact-label-off-list` had 0 tries in 20 drafts in paid round 6 (n=10 per arm, one model).
- **A close with no check that can fail.** When signing is refused because nothing fails on the seed and the close is a text-lang close holding no check part (only `files-changed`, or rubric-step stages with no parts), `signingStopText` (given `closeDecl` by both the CLI and the panel) says "This job has no check that can fail" instead of the repository sentence (`isNoCheckRubricClose`, `src/authorreadout.js`). It fires only when nothing fails on the seed; the zero-check plan above is not caught by it (F309). The stop itself was seen live (paid round 5, draft 18); the new words were not (paid round 6 arm C: 0 of 2 drafts stopped with them).
- **Seen live:** the pick path ran in paid rounds 4b, 5 and 6 (arm A drafts: two asks, `picks:true` in the retention record, honesty bar H1-H5 passing). **Still not seen live:** the D3 build (code builds a pick the suggest call did not keep; 0 of 10 arm A drafts in rounds 5 and 6) and `rubric-fact-twice` (0 firings); the carry is test-proven on the real session with a scripted model.

### Required facts — a line that finds, lists or looks something up (Part 1b, `src/facts.js`, `docs/product/ITEM33-BUILD.md` "Addendum 2026-10-13" and "Part 1c", PRD item 33 RF1–RF22)

Check what the person asked for, not what the worker chose to write. bareloop needs bareguard `^0.44.0` (0.44 adds a `rowCount` claim with no column and the `noEmptyRows` table check; 0.43 adds per-column `decimals`, `found` with a number valueKind flagging an unreadable cell, an `itemShape` quantity with a unit refusing a bare JS number, and a one-million list-entry cap; 0.41 adds the `itemShape` number `quantity`, a unit written in words; 0.40 closes the Gate defaults, so every Gate lists its verbs in `tools.allowlist`; 0.39 adds the `itemShape` relations `compare`, `requiredWhen`, `uniqueBy`; 0.37 adds `itemShape`; 0.31 adds `listItems` and `carriesAny`; 0.35 adds `maxListItems` and `minListItems`) (`cited` + `decides`, bind-only and `text` decides, word-edge anchors; 0.24 lets money currency/unit be lists, ruling #65; bareloop facts now carry them, see "Currency and unit lists" below; 0.25 returns `full.evidence`, the spans the Result tab marks, see `rubric-evidence`).

- **The part.** A `rubric-step` stage's `params.parts` may hold ONE part of `class: "fact"` (a line that finds, lists or looks up): `{ text, class: "fact", source: <input label>, facts: [{ name, shape, unit? | currency?, phrase? | anyOf?, anchor?, until?, rule?, aiProposal? }], count?: { min?, max? }, asSeen?: { input, lines: [..], labels: [..] }, rules?: [n], covers?: [n] }`. `asSeen` is written by code at signing, never by the drafter: when a money or time fact's label sits on a different line than the result's first line, it holds the exact input lines (secret-masked) from the first result down to that label line, and only the planner's prompt renders it (right after the goal); it is absent on older specs and when every label shares the first line. `shape` is `money | number | date | time | phrase | text`; `rule` is `{ op: lt | lte | gt | gte, value }` or `{ op: "between", lo, hi }` (not on `text` or `phrase`); `money` names at least one of `unit` (the input's own words, e.g. `"US dollars"`) or `currency` (`$ € £`), and may name both, each one value or a list (below); `phrase` carries the fixed `phrase` the quote must contain, and a phrase fact with several different proved words signs `anyOf` (two or more words, no `phrase`/`place`) instead: a quote passes on any one of them, on word edges (fwdloop v0.37.0, M19 am5); `anchor` / `until` are labels copied VERBATIM from the input. A fact name is letters, spaces, `_` or `-` only (it is written into the claim text bareguard scans for numbers). A line with a fact part has no word, section or claim-count parts (a drafting red). Code fills `tested` (the early-test evidence) and `sample` (what the drafter saw of a big input) into the signed part; a model-written one is replaced.
- **The step file.** `output/steps/<n>.json` of a facts line is `{ "results": [ { "quote": "...", "values": { "<fact name>": "<value as the quote writes it>" } } ] }` — no free text, no `cites`. ONE quote per result holds all its facts, so a worker cannot mix a price from one result with a time from another. `buildStepSpec` makes one bareguard `cited` check with `decides` (the fact's index is its `d<j>` key; a phrase fact is a presence decide and takes no value). The claim text is written by CODE from the values (`name: value; ...`); a `count` becomes `min` / `max` on the number of results. Every value is compared by shape and exactly (`8:15 AM` equals `08:15`, `389` equals `389.00`); a red names the result and the fact in plain words (`plainFactItem`). A JSON number in `values` is read as the string it prints as.
- **No record cutting (Part 1c).** A fact part carries no `record`, `tested` or `sample` (a `record` field is an unknown-field red). The worker's brief says "one quote per result, copied from that result's own text" (bareguard's quote cap of 4000 characters stays its own). Drafting does not grade: it only proves each fact CAN be checked (below).
- **Repeat rule (Part 1c M1, M4).** On a fact line asking for N results (`count.min`), `checkFactWords` (`src/factwords.js`, the one owner) refuses at $0 an anchor label the label list counts fewer than N times (`rubric-fact-label-rare`) and a `phrase` fact whose words `countPhrase` finds in the input fewer than N times (`rubric-fact-phrase-rare`); count 1 or none keeps a once-only one legal. `RUBRIC_RULES` states both.
- **The look, then the draft (Part 1c; the default look is now the page-word map, next bullet).** For a rubric job on files, `authorCloseForJob` runs the look (`lookFn`, default `runPageMap`; the older search-and-read `runInputLook` in `src/authorscout.js`, pure parts in `src/inputlook.js`, is unwired from the default path) on the frozen input text BEFORE the confirm turn and the draft, when a `provider` is present (`lookFn: null` = no look; a panel test that replaces `generate` gets none unless it passes `lookFn`). Read-only by construction: tools `search_input` / `read_input` over in-memory text, `LOOK_ROUNDS` 8, a reserved final round whose only tool is the strict answer form `report_look`, spend metered into the drafting book (`calls` absorbed like the repo scout's). Its report (facts with a label picked from the list, prose lines, not-found entries) is verified by code (`verifyLookReport`: a label off the list, an unknown shape/line/input, or a phrase not in the source is moved to not-found, named) and rendered into the drafter's prompt (`renderLookReport`); a failed or reportless look is an ABSENT survey and stops drafting at $0 (`scout-absent`, "the first look at your repo or input did not complete"). Every place, date or name in the job line is a fact too, bound to the label before it (a direction = phrase facts `Leaves <place>` / `arrives at <place>`); prose lines and their `~` limits are not looked up.
- **The page-word map (idea A core, `src/pagemap.js`, `src/pagerules.js`, `docs/product/ITEM33-BUILD.md` "Addendum 2026-10-18 — Idea A core").** The default `lookFn` is `runPageMap`: ONE AI call per page input (the job's drafter identity, thinking off, booked per call into `draft-log.jsonl`, cap checked before each call) maps the job to the page's OWN words as `{"facts":[{name, from, shape: place|money|time|date|number|phrase, words, currency?, unit?, lang?, decimal?}]}`; it takes the old look's arguments and returns the same envelope. Plain code then keeps or drops each word (`applyPageRules(text, mapping, jobLines)` -> `{ facts, dropped }`, pure, ported from the frozen POC): found-on-page (count >= 1), N2 (a label written 2+ times inside one page line is unusable), R1 (a second label stays only if it reads the same values as the first), U1 (a label the page writes AFTER the number, "EUR 490 total", becomes a unit; a label with no number either side is dropped), R1L (a unit/currency form stays only if it reads the same numbers as the primary form; units first; before R1L the forms are sorted by code - a sign is a currency, any other form a unit, whichever box the AI used), S1 (a fact name that counts results is refused - "last updated" / "last modified" name when a thing changed and are not counting names; two facts may not share shape AND label). After the rules, `dryReadMoney` (`src/pagedry.js`, called by `runPageMap`) grades an honest claim on every result line with the run's own checker; a money fact that reads none is left under Not checked (`reads-no-result`); then `dryReadPhrases` reads each kept phrase fact against those same result lines (the lines the job's kept money facts read) and drops a phrase found in none of them whole as `phrase-no-result` (Not checked: `"Rome" is on the page but in none of its results, so it is not checked.`); with no kept money fact the result lines are unknown and phrase facts pass untouched. The AI never grades; the answer is read strictly (no JSON repair; a blank entry in `words`, `currency` or `unit` - empty or only spaces - is left out at parse with no note, a list left empty is absent, and the rest of the fact stands): a malformed or truncated answer is retried ONCE, twice is the plain stop "The AI's answer about the page was not readable twice. Nothing was signed." (an ABSENT survey; a draft is not a run, so no Resume); one retry on a transport error (booked unpriced, so `spendComplete=false`) or a 429 (the vendor's stated wait). The scrubbed raw answer rides each call into `draft-log.jsonl` (`call.raw`), unsigned, so a run can be replayed at $0. A drafted fact may use only words the map KEPT: a signed anchor, closing label, unit or currency that was dropped is the red `rubric-fact-word-dropped` with the drop's reason, and an anchor must be a kept label (`rubric-fact-label-off-list`, now against the kept set).
- **Page forms: `lang` and `decimal` (bareguard 0.27, `src/facts.js`, `src/pagerules.js`).** A `date` fact may sign `lang` (`en de fr es it pt nl`: the language of the month names the page writes; absent = ISO `2026-10-26` only) and a `number` or `money` fact may sign `decimal` (`"."` or `","`; absent = `.`). Both ride the signed decide unchanged and are refused on any other shape. The worker writes the CANONICAL value for such a fact (a date as `YYYY-MM-DD`, an amount with a point and no thousands marks); code writes the claim text as the quote spells the value (`full.evidence`'s value span from a first check of the same file, then a second check with the text written so), so bareguard's number scan compares like with like. Only a fact that signs `lang` or `decimal` takes the second pass; every other fact's claim text is the worker's value, as before. Before a fact is signed, page rules drop it to Not checked when a signed `lang` has no full month name of that language on the page (`lang-not-on-page`) or a signed `decimal: ","` has no comma-decimal amount on the page (`decimal-not-on-page`; a thousands-grouped count such as `133,330` is not one).
- **Sign by page form, and the dry read (F249, `src/pagerules.js`, `src/pagedry.js`).** A currency sign is filed by how the page writes it next to the number, in the lines that hold the fact's label (the whole page when it has none): glued to the number (`29,99€`, `€399`) = `currency`, after a space (`29,99 €`) = `unit`, both when the page writes both (bareguard 0.27 accepts the same symbol in both boxes and counts the same amount as one price); the box the AI listed it in does not matter. `dryReadMoney` finds candidate lines in every form the fact signs (a decimal comma, `.` or space thousands, a glued or spaced sign) and passes the checker the canonical amount.
- **Currency and unit lists (idea A core, `src/facts.js`).** A money fact's `unit` and `currency` may each be one string (every spec signed before lists) or a non-empty list: at most 3 currencies (`$ € £` only; a code like `EUR` is a unit) and 10 units, none repeated (two units that are the same once `**`, `__` and extra spaces are removed are one unit, bareguard 0.26+: the signing pre-flight asks bareguard at $0 and, when it refuses such a list, says in plain words which fact lists the same unit twice and to keep one - `dupUnitWords`, `src/rubricstep.js`), a unit at most 100 characters, enforced by our own plain reds before bareguard is asked. A string reads exactly as a one-element list and is never rewritten, so an old signed spec keeps its bytes and hash. The first listed form is the primary one in the plan row and the worker brief; others read "or". `checkFactWords` requires EVERY listed unit and sign to be on the page.
- **No silent drop (idea A core, `dropSentence`/`dropRows` in `src/refusalwords.js`, `withDropNotes` in `src/rubricstep.js`).** Every word, fact or `~` rule the page rules drop is shown as Not checked with a plain sentence from ONE table (no other file writes a drop reason). Before validation `withDropNotes` appends to the declaration: `closeDecl.refused` `{ line, rule, reason }` for a dropped fact whose `~` rule no part carries (never a line-level refusal; a rule the drafter already listed is not listed twice), and one line in `closeDecl.notes` for any other drop, including a word cut from a fact that is still checked. Those word-level lines are not "Not checked": `splitReadNotes` / `isReadNote` (`src/refusalwords.js`) sort a row whose every sentence only says which written form of a still-checked fact was not used (not on the page, listed twice, not the same values, list limits, and an `s1` copy of a fact that is still signed) into `readNotes`, shown in their own fold "How the page was read · N" right after Not checked (plan card, Job tab, Result tab `readNotes`, CLI confirm menu) and not counted in it; a whole fact left out (`no-label`, `reads-no-result`, `phrase-no-result`, an `s1` copy of an unsigned fact) stays Not checked. The signed fact names come from `signedFactNames(closeDecl)` (older specs too) or the look at the confirm turn (`plan.signedFacts`). The confirm card gets the same lines (`plan.notChecked`) before drafting is paid for, and the drafter's look block says `NOT CHECKED (rule n)` / `LEFT OUT`. Nothing about this changes a signed spec's verdict rules; it is the Not checked list, in the person's words.
- **Time facts get the dry read (F236/F237, `dryReadTimes` in `src/pagedry.js`, called by `runPageMap` between the money and phrase dry reads).** For each kept time fact with a label, the candidate lines are every page line holding a label word with a clock time (H:MM or HH:MM, optional AM/PM) somewhere after it; each is graded as an honest claim (quote = the line, value = its first time after the label, fact `{shape:'time', anchor: label}`, no window) by the run's own `gradeStep`. A fact with no green line is dropped whole as `reads-no-time` and stays Not checked: `the page never shows a time right after "<label>", so it is not checked.` (rendered like its neighbours: `line 1: "<the ~ rule>" — the page never shows a time right after "Departure time", so it is not checked.`). It catches an impossible label only; a label that reads a wrong time is kept and left to the person at Accept. Other shapes, and a time fact with no label word, pass through untouched.
- **Labels are picked, never typed (`src/labelscan.js`).** `scanLabels(text)` lists, per shape (money, number, date, time, text), the words right before each value with counts (top 40 per shape; one generic scan, no per-site table; a page reader's `[ref=N]` tags are ignored). `labelOnList(scan, shape, idOrText)` is the one test (id or exact words, white-space blind). The look and the drafter pick labels only from the list shown in the prompt (`renderLabelList`). Fact-line reds are plain sentences; the confirm step and the drafter share one rule text (`RUBRIC_RULES`), and the drafter's per-shape field guide is generated from bareguard's `rubricVocabulary`.
- **Found-once check (`src/factwords.js`, `checkDeclarationWords`, run after validation in `authorClose`).** Every anchor must be on the input's label list for its shape, and every `until`, phrase and unit must be in the source once (white-space blind: U+202F, U+00A0; phrases whole-word, case-blind). A miss is a red naming the word and the input: `rubric-fact-label-off-list`, `rubric-fact-word-missing`, `rubric-fact-unread` (an input that cannot be read is a red, never a skipped check). Nothing is graded; finding and grading are the run's and the close's job.
- **No silently dropped rule (RF16).** When a close holds a fact part or any part with `rules`, every `~` rule of every job line must be carried out by a part (its number in the part's `rules`, 1 = the first `~` rule) or listed in `refused` as `{ line, rule, reason }`, or its whole line refused; a rule that is none is a $0 red (`rubric-rule-dropped`). `refused` entries may now carry `rule`. A number the person did not write (a bound not found in the line's own words) must be marked `aiProposal: true` (the card says "AI's proposal — check it"), and an AI-proposed time limit must be `between`, never one-sided (RF17).
- **The prose step.** A line that writes keeps its word / section / line counts. When any fact line comes BEFORE it, code puts one `numbersFromFacts` part on it (`withFactBindings`; the model never writes it, and a missing or wrong one is a drafting red): every number in `text` must appear in a quote of those fact lines' step files (bareguard's `numbersInQuote`: token match, not canonical, so `v0.41.0` is one token). The card says, under Not checked, `line N: what the text says — you judge it at Accept`. At the close, a tied earlier line whose step file does not exist yet (the seed read, before any worker wrote) is a normal red ("line N's answer is not there yet"), never an instrument stop; only an unreadable file is a stop.
- **The plan card.** One code-worded row per fact under its line, read by the one reader (`checksOfClose` / `factRows`) the confirm card, the Job tab (`planFromSpec`) and the sign-time `planMatchesClose` share, e.g. `fact · price — money in US dollars, at most 450 US dollars, after "Price", quoted from "Flights"`, then the count row. A `~` rule the drafter listed as not checked reads `line N: "<rule as written>" — <reason>`.
- **The worker brief.** `rubricGoal({ ..., closeDecl })` adds a code-written brief per line (`lineBriefs`): a facts line gets its facts and its count; a text line that follows gets "every number must be copied exactly as written in a quote you wrote for job line N". `stepFileContract()` names both shapes.
- **Web addresses as inputs (Part 1c, `src/pagefetch.js`, `src/source.js`).** An Inputs line may be `label: https://...` (also a rubric card's FIRST line; `looksLikeRubricInput`). `fetchPageText(url)` calls barebrowse `connect({ incognito: true, blockPrivateNetwork: true })` (`CONNECT_OPTIONS`) → `goto` → `waitForNetworkIdle({ idle: 1500, timeout: 20000 })` (bounded; a page that never settles is read as it stands) → `snapshot({ mode: 'act' })`, always closing the browser, with our own 90 s deadline per attempt (L1: a load-time `browse()` snapshot gave 77,951, 8,801 or 719 characters of the same results page; L2: a page whose text outside the banner / navigation / contentinfo landmarks is under `MIN_CONTENT_CHARS` = 100 (`pageContentChars`) is a stop too, "only the site's own header and menus", and an input with no content never reaches the look or an early ask: the survey is ABSENT, "holds nothing to read", nothing spent). **Retries:** a header-only snapshot is first re-read on the same open page every 2 s (`SETTLE_INTERVAL_MS`) for up to 20 s (`SETTLE_BUDGET_MS`) before the attempt counts as header-only; the whole fetch (fresh browser each time, 3 s pause, `RETRY_WAIT_MS`) is then tried up to 3 times in all (`FETCH_ATTEMPTS`), but ONLY a header-only page or a timeout is retried - a refused or private address, a bot challenge, any other load error, an empty page and a non-text answer stop on the first try. When all attempts fail the stop reads the same with "(tried 3 times)" added, and the panel's drafting appends a `page-fetch-attempts` line (`no`, `attempts: [{chars, ms, head}]` of the header-only tries, secret-masked) to `draft-log.jsonl`. An empty or under-200-character page (`MIN_PAGE_CHARS`), a bot challenge, an unreachable address, a credentialed or secret-shaped address, or a page carrying a secret shape is a plain-words $0 stop on its line. `proveRubricInputs({ ..., fetchUrl })` freezes the page text under `input/<label>.txt` and records `url` on the manifest input row. A FRESH `run-u --spec` start (not `--resume` / `--door` / `--decide`) calls `refreezeUrlInputs`: it fetches every recorded address again, writes that text into the prepared tree, commits it as the new seed and rewrites `source.json` (new `sha256` and `seed`, `draftSha256` keeps what the look saw) BEFORE the worker starts (inside `execute`, AFTER the run's row is listed with its pid and cap, so the Runs list shows it while the page loads; the Run tab reads "fetching the page…" until `source.json` carries `refrozenAt`), so quotes are checked against the run's copy and the worker reads it, never the live page. A failed or empty fetch stops the run (the row is settled at $0 as `failed` with the plain reason, `refused before start`, and the monthly claim is freed), "The run did not start. Nothing spent." A rubric job on a URL or file is recognised by the signed spec's verdict type on a Reuse and on a scheduled fire (`startSession`, `src/panel/authorroutes.js`), so line 1 is not proved as a repo path; a fresh job reads it from the card. Plan card (L3): `settlePersonsWords` (called in `authorClose` before validation) unmarks AI's proposal on a limit made of the person's own numbers, swaps in the one explicit positive time range the person wrote, and drops a `refused` entry for a `~` rule a part of its line carries; the look's fact may carry `forRule` (a rule it numbered from its own knowledge, marked AI's proposal), which removes that rule from the look's not-found list so it is not asked. Test seams: `fetchPageText(url, { connect })`, `deps.fetchUrl` (`run-u`), `deps.fetchUrl` / `deps.lookFn` (`createSession`).
- **Ask at once, only about intent (I1; the asks are now code-forced from the page map, see "The look reads, code asks" below).** A `~` rule the look cannot tie to a kept page word becomes a question worded by code (`askableFromLook`, `src/pagemap.js`: line and rule named), asked before the confirm turn through the existing question gate (`answerQuestions`; `normalizeQuestions` caps it at `MAX_QUESTIONS`); the answer is a new `~` rule on that line. A rubric job on files never offers the piecemeal try-3 question; its failed-draft stop (`draftStopText({ wholeJob: true })`) says to review the whole job and submit it again.
- **Known limits (documented, not built around).** Airport codes like SFO have no stable label on a flight page: direction is checkable only through the full airport names the page uses. An unanchored `text` fact cannot tell which field a value sits in. `am` / `pm` in lower case and `9:27AM` are malformed times; `v0.41.0` is one token. A fact step's quote proves the value is in a real record, not that it is the RIGHT record: "the cheapest" and "the last 3" are Not checked. Verified on real files only; the live proof (DeepSeek, both jobs through the panel) has not been run.

### Review by git range or branch (Part 2; `src/rangereview.js`, `docs/product/ITEM33-BUILD.md` "Part 2 build spec")
- **The token.** A job STEP line (never a `~` rule, never an Inputs line) may carry the exact typed text `range: A..B` or `branch: NAME` (local branches only), for example `1. Review range: v0.60.0..v0.61.0 for bugs a reviewer would flag`. Code reads only these exact tokens (`rangeTokens`); it never guesses intent from other words. A typed `range: A..B` is a plain two-end diff (`git diff A..B`), not a diff from the merge-base, so for a branch's own changes use `branch: NAME` (which diffs from the merge-base). ONE token per job: more than one is refused in plain words ("A job can name one range or one branch, and this one names 2 (...). Keep one. Nothing spent.").
- **Ends and when the refusals happen.** An end of a range may be a tag, a commit hash (short or full) or a branch name; `branch:` takes a local branch name. The refusals that git alone can decide (more than one token, an end or branch that is not there) happen at the START of drafting, at $0, before the worktree, `npm ci` and any model call, in BOTH doors with the same words (one helper, `draftRefusal`, `src/rangereview.js`). Two need the review-or-change pick (an AI call) and so come right after it: a `range:` on a change job, and a review `branch:` in a repo with no `main`. The run-start checks below stay as the safety net (a tag deleted between drafting and a later Reuse).
- **Every new job needs one `~` rule.** `needsRuleRefusal` (`src/reviewpick.js`) is read at the start of both doors (panel `createSession`, CLI `authorrun`), $0, before the copy and any model call: a NEW draft of any kind (Change, Review, rubric) whose job lines carry no `~` rule is refused with `NEEDS_RULE_WORDS` ("Add at least one rule (~) for this job - for example what the result must include, or what must stay true."). Code counts the `~` lines; no model judges them. A Reuse, a schedule, a scheduled fire and a bundle run are not asked; "a run needs at least one check" is unchanged.
- **Did you mean branch: X? (`src/refguess.js`, panel session only).** With no typed token in the job, `refGuess` finds the first word that equals a real local branch (`branchTip`) or, on a review, an `A..B` word whose ends both resolve (`resolveRange`), and the panel asks one `ref-point` yes/no (`Did you mean branch: X?` / `range: A..B?`, `src/questionbox.js` Yes/No buttons). Yes appends the typed token to that job line before signing; No changes nothing; draft-log row `ref-point`. A change job gets no range question.
- **The current leg (`src/legs.js`).** `currentLegView` is the ONE owner of what is true of the run's latest leg (its `job-end` outcome and stamp, last escalation, money-halt, `check-reused` line); `finalCloseOf` is the ONE owner of which close record is final for it (a leg that ended `already-green` ran no close: its last `close-precheck`). Run, Audit, Result and replay readers ask them and scan the whole spine for none of it, so a resumed run never shows an earlier leg's end, Stop reason or close (guards: `tests/legs-current-guard.test.js`, `tests/legs-final-close.test.js`).
- **Run tab `nowReused`.** `GET /api/runs/:runid` carries `nowReused`: the text of the newest `check-reused` spine record of the run's CURRENT leg (`Checks not run again: same files as the last check at HH:MM.`), or null; it is set only while the NOW row shows, and the Run tab draws it above the NOW text in that row. Report-only.
- **Review only.** `range:` can only be reviewed: on a job the drafter reads as a change it is refused ("Line N names a range to review, but this job changes code. ... Nothing spent."), by BOTH doors (the panel session and the CLI author script, one function `chooseRoad`, `src/reviewpick.js`) after the review pick and before any run spend. `branch:` on a review is diffed against main: `merge-base(main, NAME)..NAME` (a repo with no `main` is refused: "This repo has no branch named main, ... Use a range (range: A..B) instead. Nothing spent."). `branch:` on a CHANGE job is legal: the run's work branch starts at that branch's tip, never at the person's HEAD.
- **At run start, before any token.** Code (never the worker) runs read-only git (`src/prcheckout.js`: the allow-list is `fetch|rev-parse|checkout|merge-base|update-ref|worktree|diff`, stripped env, no hooks, never a push): both ends must be commits of the repo ("\"X\" is not a commit, tag or branch of this repo, so the range cannot be reviewed. Nothing spent."), the run's worktree is put at the range END (or the branch tip) through the ONE `checkoutAt(sha)` the PR-head checkout also uses (the seed is that sha), and code writes `output/review-diff/` into the worktree: `files.txt` (== `git diff --name-only A..B`) and one `<path>.diff` per changed file (== `git diff A..B -- <path>`, byte for byte). The diffs are untracked, never committed, never written into the person's repo, and are inputs, never worker edits (the carry memo leaves them out of its "Edits" list; reads of them are still listed). A refusal settles the run's row at $0, exit 2, like the PR refusals.
- **Resume and Rerun.** The run records `seed` (the end sha) and `range: {a, b}` on its `source.json`; a resume stands on them (no moved-HEAD refusal), re-checks both ends are still commits ("a gone end" is a plain-words stop) and rewrites the diffs byte for byte; a Rerun does the same after its cold reset. A new range is a normal Reuse (a fresh draft).
- **The cite.** A review's item may name `output/review-diff/<path>.diff` as its `file` when `<path>` is listed in `files.txt` (any other `output/review-diff/` name is refused in plain words); the cite reads only the files the items name (the 5 MB cap is unchanged, one file's diff over it reds that item, the run is not blocked), so a quote of a REMOVED line is checkable through its `.diff`, and one changed word reds on the cite row.
- **The per-file diffs are read-only to the worker.** The worker's gate refuses any write or edit under `output/review-diff/` (`REVIEW_DIFF_WRITE_PATTERN`, the same `tools.denyArgPatterns` belt as `.git`/`node_modules`; reads stay allowed), so it cannot overwrite a diff and quote a fake line the cite would pass. Code's own diff writing does not go through the gate. The pattern is a runtime gate setting on every worker, not part of any signed hash or row.
- **The planner.** A review spec with a token gets ONE extra block in the planner's prompt (`rangeNoteOfSpec`): what the review covers (`A..B`, or `main..NAME` for a branch), where the changed-file list and the per-file diffs are, and to plan ONE step that writes `output/steps/1.json` as soon as it has a first finding and adds to it as it reads. A spec with no token, and every code close, gets byte-identical prompts.
- **Not built / not proven.** A final review step (parked: it needs a "may change nothing" exit, arbiter territory); diff quotes are not forced (live round W: 0 of 4 quoted a `.diff`; the removed-line quote is test-proven only, not seen live); remote or tag branches; the panel card's phone width.

## Triggers — a job that starts by itself (panel-only; `src/trigger*.js`, `src/panel/schedules.js`, `schedulestart.js`, `scheduler.js`, the schedule words in `src/refusalwords.js`)

- **The `trigger` field of a signed spec** is a typed object, never cron text: `{kind:'daily'|'weekdays', hour, minute}`, `{kind:'weekly', day:'mon'..'sun', hour, minute}`, `{kind:'days', days:['mon'..'sun' in week order], hour, minute}` (two to six days that are not Monday to Friday; the ticked days of the card map to daily / weekdays / weekly / days by ONE owner, `clockTriggerOfTicks` in `src/triggerclock.js`), `{kind:'every-minutes', minutes:15|30|60}` (slots at :00 :15 :30 :45 / :00 :30 / on the hour, local time), `{kind:'new-file', folder}` or `{kind:'file-updated', path}` (absolute paths), or `{kind:'new-ticket', input}` (the label of a Tickets job's issues-list Inputs line; see "The ticket look"). By hand = the key is ABSENT, so a by-hand spec hashes as before. `workflowKey` ignores it. The agent never sets it: `assembleSpec` refuses a draft that carries it.
- **Only the panel fires.** `createPanelServer` runs one 500 ms unref'd scheduler (poll only, never `fs.watch`); the CLI never fires. Panel off = nothing fires; slots missed collapse to ONE catch-up (marked when more than 2 minutes late). `createPanelServer` test seams: `scheduleNow` (a function returning ms; `createPanelServer` refuses a number or a Date at start; it is the panel's one clock, read by the scheduler, the schedule card and every Accept-door check: the run page, the Accept route, the runs list's and job grid's Needs-you tag and Remove from Needs you; with none handed it is the real clock), `schedulerIntervalMs` (0 = no timer), `sessionDeps`, `acceptWaitMs`.
- **Files live under `<config home>/triggers/<job>/`**: `schedule.json` (the current signed schedule) and ONE append-only `ledger.jsonl` (every row carries `sig`, the spec hash it was written under). A run that a schedule started carries `trigger.json` beside its `resolved-spec.json`.
- **Setting one is two clicks, both $0** (`POST /api/author/schedule-prepare`, then `/api/author/schedule` with the hash). It needs a real green run of the job's CURRENT workflow (a rubric job also an honoured Accept). A file trigger is for plain-files jobs only. Cancel is never refused. A reuse never clears a schedule: Reuse workflow (the one door, v1.101) keeps the origin's name while no job box is changed and switches the Job name to the next free `<base>-N` once one is; a changed job is a new workflow that needs its own green before it can be scheduled.
- **A schedule can be signed WITH the job, on the New job card (MCP + tickets piece 9, R7).** The card's `Schedule` row (the choices below, served from `SCHEDULE_WORDS`) puts the typed trigger INTO the signed spec at job creation (`spec.trigger`, set by code in `finish`, never by the drafter), so the first run's hash already covers it; `workflowKey` ignores it, and a card with nothing picked writes no `trigger` key, so an unscheduled job hashes exactly as before (pinned on a real archived spec). The trigger is built by `cardScheduleOf` (`src/cardschedule.js`) at $0 before any session: a new-ticket pick is filled from the card (exactly one issues-list Inputs line, the pick's `list_issues`), a job that already has a schedule is not overwritten, and the card's Destination is checked by the same `startDestinationProblem` as always. Sign & run (`signRun`) writes `schedule.json` OFF through `door.signWithJob`: a `signed` row and a `waiting` row that remembers the run ids the job already had (`before`); nothing looks, fires or queues while it waits (the scheduler asks `armFor` every tick, which answers `{armed: false, waiting: true}`). The ONE turn-on is `armFor`: it arms when a run that was not in `before` has a real green under `greenFor` (an `already-green` run, a skipped run, a red run and a run of another workflow key never do; a RUBRIC job arms at its honoured Accept, not at the bare green). A ticket schedule keeps the ticket number that run read (`armed.ticketN`, from the run list row's `ticket`), so its first look baselines only tickets up to it and one that came in during the wait runs once. A run that never started (a spawn that throws or errors) takes its waiting schedule back. The Run tab's SCHEDULE block, the Audit `schedule` section, the Job tab Schedule row and the schedule card say `Schedule waiting for a green run` while it waits. `schedule-prepare`/`schedule` stay for jobs scheduled after their green, for editing, and for Cancel (never refused). `door.startAnyway({job, number})` (am3) starts a ticket's run at once by hand while the ticket schedule is still OFF (`run-u --ticket N --anyway`, no review door, no `trigger.json`, no ledger row); no HTTP route calls it until the grid's "Run it anyway" (R8). The card's picks are the New job card's share of the ONE list of schedule choices (`scheduleChoicesOf`, `src/schedulechoices.js`: By hand; "Every … minutes" (radios 15 / 30 / 60, default 60); "Every … at" (Mon..Sun ticks and HH:MM); and, by the card's Flow and Check type, `When a new file arrives in <folder>` and `When <file> is updated` (a Rubric job on a Plain flow) and `When a new ticket arrives` (a Tickets flow); a Deterministic job gets By hand, Every minutes and Every days only). The page sends the ticked days as `{kind:'ticks', days, hour, minute}` (page input only, never stored); `clockTriggerOfTicks` maps them to the stored kind (all seven `daily`, Monday to Friday `weekdays`, one `weekly`, any other set `days`), so an old signed schedule re-opens on the same ticks. That one function decides the choices for BOTH cards, and ONE sign check (`triggerSignProblem`) runs at the New card's $0 check, at signing with the job and at the existing card's two clicks: a trigger the job is not offered, a file trigger on a job whose first Inputs line is a repo (the backstop, refused before any spend) and a folder or file that cannot be watched are refused in plain words. A file trigger signed with the job records what is already in the folder as its baseline when it turns on at the first green. The page lists no kind, it paints what the server sent. **A busy slot** (the job's run still going when a slot arrives) is SKIPPED for `every-minutes` only (the slot is consumed and one `busy` row says so; the next run waits for the next slot); daily/weekdays/weekly/days keep a busy slot due until the run ends. Missed slots while the panel is off collapse to ONE catch-up for every kind.
- **A fire goes busy, then monthly limit, then `wouldAccept`, then the one starter** (the same session start and `signRun` as a Reuse the person clicked, with `--review-door`). Busy, monthly and refused fires consume nothing and are told once per `key|outcome|why`, so they retry. A file fire whose name holds a line break or ends in whitespace is refused at `perFireSpec` (the card text is `label: value` lines, so it would read back as another Inputs line); the person is told to rename the file. A run is busy while its pid is alive AND its process started no later than 5 s after its run row was written (a recycled pid is not that run). A run waiting at its review door is not busy.
- **An install-needed refusal backs off, then gives up.** When a fire's copy needs packages, that job's next attempt waits 1, 2, 3, 5, 8, 13, then 21 minutes (in memory: a restart begins at the first wait); a wait that would pass 60 minutes in total is not taken: the schedule writes ONE `gave-up` row and is paused (nothing fires; files still queue as `arrived`), and the job shows in Needs you with the pill `Check` (`listGaveUp`). Signing the schedule again writes `resumed` and clears it. Constants: `INSTALL_RETRY_STEPS_MS`, `INSTALL_GIVE_UP_MS` (`src/panel/schedules.js`).
- **A scheduled green is held until accepted**: `getStartFrom` reads its outcome as `green-held` and the Reuse list skips it, until the spine holds an honoured accept.
- **Accept** (`POST /api/runs/<id>/accept`) runs the engine's own door path (`run-u --spec <signed spec> --door <id> --decide accept --approve <hash>`): the mechanical stages re-run, a red is `door-accept-red`, the run's verdict is untouched. It shows only while `doorWaiting(events)` (`src/reviewdoor.js`) is true; the same answer fills the runs list's Needs-you `Accept`. A refusal answers 409 `{ok: false, error, log, recorded}`; `recorded: true` means this attempt put a refused `door-decision` on the run's record, so the reason is in the detail's `acceptRefusal` (the page draws it from there, and it survives a redraw); `false` means `error` is the only place it is said.
- **Every word the page shows** comes from `src/refusalwords.js` (`SCHEDULE_WORDS` is the one button table the server sends).
- **The schedule is shown on three tabs** (v1.102): the Run tab's one summary block (ENDED dated, NEXT, SCHEDULE with `last`/`next`; row and frame red when the last fire started nothing; `last` wears the run's status word even for a fire refused at the run-start fetch, which has no spine, only a settled event), the Job tab's Started and Schedule rows (`getRunJob`), and the Audit's own folded `schedule` section on every run of a scheduled job (v1.104: `detail.scheduleSection` `{title, sign, word, head, rows}`, drawn `[sign] word schedule · head` with the sign and word both from the status table, v1.106 Part 4; a run a cancelled schedule started keeps `detail.startedAudit`). `/api/runs` `scheduled[]` and `gaveUp[]` carry `runNo` so the small lists read `job · run-N`. `trigger.json` carries `triggerKind`, `sessionId`, `originRunid`, `sig`, `lateMs`; each signing appends a `signed` ledger row naming its origin run.


## The Audit's tries, checks and answered questions (PRD v1.106 Part 5)

For an integrating agent reading a run's record:

- **`output-judged` spine record** `{step, iteration, path, bytes, sha256}`: written by `runPlan`'s step `judge()` right before the `exit-eval`, once per step file a `rubric-step` check reads (`outputJudgedRecords`, `src/rubricstep.js`, from the signed `closeDecl`). The file is overwritten by the next try, so this is the only trace; content is never written. Old runs have none, and show no judged-file line.
- **`review-findings` spine record** `{line, total, items:[{file, quote, why, at?}], cut, files}`: report-only; `at` = the 1-based line the quote starts on in the named file, found by code with the cite's own matcher when the line passed (absent when not found, a per-file diff, or a record from an older run) (Result tab A). `runPlan` writes ONE per review line (a rubric-step stage with a shape part, on a `repo` source) whose stage the FINAL close passed, right after the verdict is minted and before the review door; `items` are the worker's answer items (each field masked with the run's one scrub and capped at the `attempt-diff` per-file cap, the whole record at its per-event cap; `total` is the real count and `cut` says some did not fit), `files` the line count of `output/review-diff/files.txt` (null when absent). A red line writes none, an `already-green` run writes none, and nothing reads it back into a verdict, cap, fence or governor. The Result tab reads it as `findings:{total, items:[{line,file,quote,why,base,at,short}], cut, cite}` (`base` = the file's basename, `at` = the line or null, `short` = the first 8 words of the why plus `…` when cut) (`cite` = the words of the close's own cite row, only when every review line's `$cited` row passed) and `covers` (`covers A..B · N files changed`, A..B typed in the job or the recorded short shas); a rubric `/result` payload also carries `jobType` and `ran:{steps, tries, line}`, a generic one `jobType`, `ran`, `job.lines:[{n,text,rules}]` and `changed.byFile:[{path, plus, minus, diff, cutNote, binary}]` (+a −r summed over every edit, equal to the header's numbers; the diff is the file's last edit). `jobType` (`Job type: Review code` / `Job type: Change code`, absent on a rubric job on files) also rides the run detail (`GET /api/runs/:runid`) and the Job tab's `plan.jobType`, from the one owner `jobTypeLine` in `src/sourcedefaults.js`. Old runs have no record and render as before.
- **`rubric-evidence` spine record** `{step, iteration?, evidence, evidenceTotal?}`: report-only. Written by `runPlan` (`onRubricEvidence`, fed by the `rubric-step` kind) each time a step's `cited` checks read a step file; `evidence` is bareguard 0.25's `full.evidence` (`{check, claim, text?, spans, spansTotal?}` per claim; span offsets are UTF-16 into that claim's normalized `text`). `iteration` is present for a step try's own check and absent for the outer close. The `text` is masked like every spine write; a claim whose text changed by masking keeps `spans: []`. No code in the verdict, governor or money paths reads it; the Result tab reads it to mark the words each check read. Nothing is written when the check read no claim. Old runs have none.
- **Per-try checks** come from `exit-eval {step, iteration, results}`: a `check-passes` result is named by the `check-run` record just before it, a `tree-changed` result is the declared `files-changed` stage. A try that began (`iteration-start`) in a step that has ended and has no `exit-eval` was cut off (`part.cutOffTry`). `replayRun` step attempts carry `checks` and `outputJudged`; the panel server adds `tries[]`, `triesLine`, `tally` and `marker`.
- **Run summary** words `callsLine` / `checksLine` (`callsLineOf`, `checksLineOf`, `src/panel/server.js`): counts from the raw spine, never a fraction.
- **Review door part** (`kind: 'door'`) when the spine has `review-door`; words in `DOOR_WORDS` (`src/panel/status.js`).
- **`GET /api/runs/:id/rounds?part=N&all=1`** returns a step's whole Round table as rows (`kind: model | tool | check`), 20 per page (`offset`).
- **`draft-log.jsonl` `human` rows** `{no, source: confirm | look | try-3, question, answer, line?, at}`; the answer is secret-masked before it is written and the row exists only when the question was answered.
- **Money line** `moneyWithDraft(spendCore, draftUsd, budgetUsd, draftComplete, runUsd)`: `$run run + $draft drafting = $total of $cap`; without `runUsd` the sum is omitted. The panel's own spelling is `panelMoney2` (`src/refusalwords.js`, one Node owner for every person-facing dollar amount, with `atLeastMoney(n, complete)` for the `≥` floor sign; `src/panel/index.html` carries a pinned browser copy): 2 decimals from a cent up, 4 decimals for a real amount under a cent (`$0.0054`), `<$0.0001` below that, exact zero `$0.00`, null `unknown`; the CLI's `money()` keeps its own 4 decimals (the `bareloop run` screen and the monthly refusal read `panelMoney2`'s two decimals since B2, 2026-11-30).
- Not built from the signed spec (see the Part 5 commits): the early ask about a number the AI made (T1), because the data it needs does not exist at that point; T1 is replaced by Part 5b below. The "fetching the page…" state (Q2) was built after the run-start refetch moved to after the run is listed: the sign progress list shows the step (`settleFetchingStep`, `src/panel/authorroutes.js`) and a listed run with no log yet reads "fetching the page… the run has not started yet" (`startingStub`, `webFetchState`), both read from `source.json`'s `refrozenAt`.
- **The look reads, code asks (PRD v1.107 Part 5b; `src/pagemap.js`).** A map fact on a `time` or `money` shape may carry an optional `reading: {op, value | lo, hi}` (the signed-rule `op` set; a time bound is a string, a money bound a number); any other `reading` makes the whole map answer malformed (no repair). `askableFromLook(look, jobLines)` sorts every `~` rule: a kept page word carries it (no ask); a `reading` whose bound is NOT in the person's own words (`boundInWords`, the same test as `rubric-fact-unmarked`; it reads the words by kind, F242: a number bound is said only as a bare number or an amount's number, a time bound only as a time token with the hour's leading zero ignored, a date bound only as a date token, never a piece of a token) asks `Your line N says "<rule>". I read it as: <fact> <ruleWords>. Agree?`; a rule no kept fact carries is NOT asked (Addendum 2026-11-15 (f), option A: it is Not checked at once with `REASON.noRule`). A reading question offers three answers (Addendum (f) ruling): Agree, Drop it and a box "Or type the right reading:". `agree` writes the reading as a `~` rule in plain words, so the bound is the person's own and the fact signs plain; a typed correction REPLACES the asked rule (one in, one out) and code proves it as it proves any rule, and words code cannot prove are Not checked with `REASON.noRule`, never a second question; `drop it` leaves the rule Not checked with `REASON.left`. A leading agree word is no longer stripped (`stripAgreeLead` is removed with the typed answer; `isAgree` stays only so the Result tab reads an old typed "yes" as `(you confirmed)`). A phrase or place link counts only when the person's own `~` rule words contain it, and an AI-written fact name is no proof that a phrase or place is job-derived (a phrase not in the job text is Suggested, Add). `MAX_QUESTIONS` is 3: more asks than that stops the draft before the confirm turn (stop `look-asks-too-many`, no extra spend) with `tooManyAsksText`, a code-written list of every ask and its reading. Asks carry `ask: 'reading' | 'check'` (and `reading` for the agree text) through `normalizeQuestions`.
- **The fit check is removed** (2026-11-14; was F243, `src/fitcheck.js`): no paid call before the look, no Go on / Stop question, no `fit-stopped` stop, no `fit-check` draft-log row. One place for all checks: the check list. "A run needs at least one check" stays.
