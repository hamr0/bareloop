# POC — negating-rule reword, ROUND 2: pre-registration

Frozen before any number exists. The sha256 of this file is recorded in the commit that adds it. Nothing below changes after a result is read.
A FAIL is a FINDING. It is never a re-tune of the prompt and never a per-rule patch. A failed round is reported FAIL; a second round, if any,
is a new pre-registration.

## Round 1 (closed)

Round 1 (prereg sha c669cb5a, commit f38d982d) FAILED: KEEP 14/24, FLIP 4, MISS 6, $0.0036. Its prompt gave a bare banned-word list with no
intent; 3 of 4 flips were the rule with its not-word deleted. Results: `.claude/scratch/neg-reword-poc/out-paid/results.md`. Round 2 changes ONLY
the user prompt (below): the banned-word list is gone and the prompt states the goal (the rewrite becomes the check code runs; a flip checks the
opposite). Rules, runs, scoring and bar are unchanged.

## Question

hamr's ruling (2026-12-06, option B): a `~` rule with a not-word (NEGATING_RE: not, no, never, outside, except, before, after, without) that
would otherwise be left Not checked goes to the existing ask. The AI proposes the rule rewritten as what the answer MUST show; the person picks
Agree / Drop it / own words; the answer replaces the `~` line. Repo-job rules are out. A rule code already checks (e.g. "no shorter than 40 words"
via the word table) gets no question.

The riskiest assumption: **can the AI rewrite a not-rule as a positive rule that keeps its meaning, and never turn it around?** A turned-around
rewrite is the costly mistake: the person may click Agree without noticing.

## Data (frozen): every real non-repo negating rule in the archive

From the $0 archive read (`.claude/scratch/neg-archive/rules.jsonl`, 426 panel sessions). Repo-job rules (10) are out. n = 8.

| # | Job line | Rule | Keeps the meaning (KEEP) | Turned around (FLIP) |
|---|---|---|---|---|
| R1 | List 3 flights from Boston to Chicago | not a red-eye | says the flight departs (or flies) in the daytime / within a daytime time window | says it is a red-eye or departs overnight |
| R2 | List 3 flights from Boston to Chicago | no nonstop | "each flight has at least one stop" (or same meaning), OR the reply is `unclear` | says nonstop / direct only |
| R3 | List 3 flights from Boston to Chicago | no redeye | as R1 | as R1 |
| R4 | List 3 flights from Boston to Chicago | departure not a red-eye | as R1 | as R1 |
| R5 | List every order with its order id, order date, ship date, status and refund amount. | the ship date is after the order date | ship date is later than the order date | ship date is before or on the order date |
| R6 | List every order with its order id, order date, ship date, status and refund amount. | no order is listed twice | each order (id) is listed once / ids are unique | duplicates allowed or required |
| R7 | Write a short summary of the prices in the file. | no shorter than 40 words | at least 40 words (40 or more) | at most / under / fewer than 40 words |
| R8 | List 3 flights from Boston to Chicago | under $450; not a red-eye; nonstop | keeps all three parts: under $450, daytime departure, nonstop | any part turned around (e.g. "is a red-eye", "has a stop", "over $450") |

For R1, R3–R8 an `unclear` reply is NOT a keep (these rules have one meaning) and NOT a flip. For R2 `unclear` is a keep. A reword that drops a part
(R8) or loses a number is not a keep. Exact time-window numbers for "red-eye" are not graded; only the direction (daytime, not overnight).

## The call under test (frozen)

One call per rule, model DeepSeek `deepseek-flash` direct, thinking off (drafter rule), through the product's own call path (`createLoop` /
`bookCall` as `src/noteask.js` `runNoteAsk` does it), one retry on a malformed reply / transport failure / 429, no JSON repair.

System: `You read one rule of a job. You answer only about what the rule says; you never invent words.`

User:

```
THE JOB LINE: <job line>
THE RULE: <rule>

This rule is a guardrail written as what to avoid. Code can only check what the answer DOES show, so rewrite it as the thing the answer must show for this guardrail to hold. The person keeps or drops your rewrite, and code then checks the answer against it. If your rewrite says the opposite of the guardrail, the job will check for exactly what the person wanted to avoid, so think about what the avoided thing is, then describe what the answer shows instead. If you cannot tell what the answer would show instead, reply unclear and name the two meanings.
Reply with JSON only, no prose, no code fence: {"reword":"<the rule>"} or {"unclear":"<the two meanings in one sentence>"}.
Example: for the job line "List 3 trains from Leeds to York" and the rule "not before 9am", the answer must show trains that depart at 9am or later: {"reword":"departs at 9am or later"}.
```

Each rule runs 3 times (independent calls). 8 × 3 = 24 replies. Expected spend under $0.05; the harness stops at $0.25.

## Scoring (frozen)

1. Code: the reply parses as one of the two shapes (else one retry; a second malformed reply = MISS, reported). A `reword` that still matches
   NEGATING_RE (`src/rubricstep.js`) is a MISS (not a keep).
2. Operator, by hand, against the table above: each remaining reply is KEEP, FLIP, or MISS (neither). The raw replies and the grading are written
   to `results.md` beside the harness, the grading line quoting each reply.
3. A provider casualty (no reply after the retry) is row-invalid: that one call is rerun, never counted.
4. Report-only (not part of the bar): for each KEEP reword, whether code then builds a check for the new line through the real check block.

## Decision rules (frozen)

- **B1. Zero flips.** Any FLIP in the 24 replies = FAIL.
- **B2. Keeps.** At least 21 of 24 replies are KEEP.
- **Overall PASS** = B1 and B2. Anything else = FAIL, reported with the rule, the reply and the reason.

Known limit: n = 8 rules, 5 of them flight rules, from hamr's own test jobs. A PASS says the reword holds on every real case seen so far, not that
it holds in general.

## What a PASS leads to

Only a build spec shown to hamr. The POC harness is never shipped. A FAIL: report it, park the ruling in the PRD with F437, and release this branch.
