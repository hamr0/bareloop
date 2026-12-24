```
                    ╭──────────────────────────────────────╮
                    │  ╔╗ ╔═╗╦═╗╔═╗╦  ╔═╗╔═╗╔═╗            │
                    │  ╠╩╗╠═╣╠╦╝╠╣ ║  ║ ║║ ║╠═╝            │
                    │  ╚═╝╩ ╩╩╚═╚═╝╩═╝╚═╝╚═╝╩              │
                    │    run ──→ verdict ──→ inherit       │
                    │     ↑                     │          │
                    │     └─────────────────────┘          │
                    ╰──╮───────────────────────────────────╯
                       ╰── workflows that earn their own design
```

<p align="center">
  <img src="https://img.shields.io/github/package-json/v/hamr0/bareloop?label=version&color=2a4f8c" alt="version (auto from package.json)">
  <img src="https://img.shields.io/badge/license-Apache%202.0-2a4f8c" alt="license: Apache 2.0">
  <img src="https://img.shields.io/badge/status-WIP-orange" alt="status: WIP">
</p>

**"Automate this job — I don't know the best workflow."**

Hire an agent for a job, not a task. You sign the scope, it works inside a hard budget and time, and code checks the result before you accept it.

The best workflow is the shortest proven path that gets the job done, and that heals itself when a different model works a different way.

bareloop finds that path for you. Write your problem in plain language, as steps. Under each step, say what counts as success and what it must never do. The agent builds the bridge it will walk on, and the run is green only when the output passes checks the agent never touches.

A local panel you run on your own machine: write the job, watch it run, Accept the result, schedule it once it's green. It runs as you, with your permissions, so give it a repo you'd let an agent touch.

<p align="center">
  <img src="https://raw.githubusercontent.com/hamr0/bareloop/main/docs/media/panel-walkthrough.gif" alt="The bareloop panel: write a job, the runs list, a rubric run with a fixed try, its Result, the Audit checks fold and the signed Job with its check rows, then a repo run ready to merge" width="900">
</p>

## The factory that builds the factory

Software factories run a flow someone wrote in advance. bareloop builds the flow for each job, then lets a gauge it can't touch decide if the work is good. Trust needs four things. Miss one and trust is zero. bareloop has all four.

- **Intent.** You write the job as plain numbered steps, and a `~` line under each says what success means and what it must never do. Every step gets a check or a written reason why not. You sign before a dollar is spent.
- **Guide rails, not just guardrails.** Guardrails stop the agent going off the road: a money cap, a time cap, and a read/write fence it can't move. Guide rails keep it on the road: each new worker hears what earlier tries read, searched and changed, diffs included; two misses redraw the plan; past lessons go to the planner; an unclear job gets up to 3 questions, not a guess.
- **Verification.** The check sits outside the agent's loop: code decides, not an AI judge. Anything code can't check is listed as Not checked, and you judge it at Accept. A red goes back with the real error to be fixed, until it's green or out of budget. At the end you Accept it, rerun it with your feedback, or pause it for another day; your answer never changes the run's own verdict.
- **Evidence.** Every call, every allowed or blocked read and write, every check result and every cent is recorded. You can audit it in the panel and replay it at $0. Research facts are quoted from saved sources.

*Memory, in the usual three kinds:* **procedural** (how to do it) is the signed plan, reused after a green; **semantic** (the facts) is the scout's notes and the code index; **episodic** (what happened) is the carry memo inside a run and the lessons ledger across runs.

## Two kinds of jobs

**Deterministic (code)**: change code, or review it. A change job edits the repo, and code decides: tests pass, the linter is quiet, the build exits clean. A review job changes nothing: it reads a branch's diff against main and hands you a report, checked by the same rules as a rubric job. The agent picks its checks from a fixed set of check types it can't extend; whatever none of them can check is listed as Not checked.
> *"Fix the lint errors."* · *"Split this 3,000-line file without breaking a test."* · *"Review this branch against main."*

```
Job
1 Fix the lint errors in src/
~ npm run lint exits clean
~ every test still passes
2 Add a doc comment to every exported function
~ never change what a function does

Inputs
1 repo: /home/you/projects/my-app
Destination: src/
```

**Rubric (research, sheets and lists)**: it reads the pages, files and sheets you give it and hands you a report. Every fact is quoted from its saved source, and code works out sheet totals and checks each list item's form, like a Pydantic model: the right fields and types, not whether they are true. An AI only points; code decides. What code can't check is listed as Not checked, for you at Accept.
> *"Find flights LAX→SFO under $400, nonstop, no red-eye."* · *"Total the expenses over $500 in this sheet."* · *"List every item in this tracker: a title, a status, a summary under 200 characters."*

```
Job
1 Find flights LAX to SFO on the page
~ under $400
~ nonstop only
~ no red-eye
2 Write a short report of the best three
~ at most 3 flights

Inputs
1 flights: https://www.example.com/flights?from=LAX&to=SFO
Destination: ~/reports/
```

A numbered line is a step. A `~` line under it is your rule for that step. Every rule gets a code check, or is listed as Not checked for you to judge at Accept.

## What a green means

A green means every check you signed passed. Code decided, not an AI, and the agent could not change which checks run, or the caps, once you signed.

It does not mean:

- **No bugs.** A check tries cases, it doesn't prove all of them. A code job is only as good as your tests.
- **The Not checked lines are right.** Those are yours to judge at Accept.
- **Every quote fits its claim.** Code checks that the quote is really in the source. A real quote can still be the wrong one.

What you trust: your own tests and rules, and your own machine. bareloop is not a sandbox; the agent runs with your permissions.

Known holes: your tests run code the agent wrote, so sneaky code could try to fool them. If your tests are inside Destination, the agent can edit them too. Keep them outside it. The money cap is checked between AI calls, so it can go over by one call.

## Install

Quick start: `npm install -g bareloop`, then `bareloop` — a menu to start the panel, stop it, see its status, and set up `~/.config/bareloop/`.

**Integrating an agent?** Install it as a library with `npm install bareloop` and point the agent at the contract, not this file:

```
Read bareloop.context.md from node_modules/bareloop/bareloop.context.md
```

That single file is the complete adopter contract: the API, the boundary, the refusals, the
constraints. The README is the pitch. (Suite-wide pattern: every bare package ships its
`*.context.md`.)

## bare suite

- **Hands** · [barebrowse](https://github.com/hamr0/barebrowse) · [baremobile](https://github.com/hamr0/baremobile) · [beeperbox](https://github.com/hamr0/beeperbox)
- **Rails** · [bareagent](https://github.com/hamr0/bareagent) · [bareguard](https://github.com/hamr0/bareguard) · [barebox](https://github.com/hamr0/barebox) · [litectx](https://github.com/hamr0/litectx)
- **Apps** · [fwdloop](https://github.com/hamr0/fwdloop) · **bareloop**

Built from [bareagent](https://github.com/hamr0/bareagent), [barebrowse](https://github.com/hamr0/barebrowse), [bareguard](https://github.com/hamr0/bareguard) and [litectx](https://github.com/hamr0/litectx). → [The whole suite](https://github.com/hamr0)

## License

Apache License, Version 2.0 — see [LICENSE](LICENSE) and [NOTICE](NOTICE).
