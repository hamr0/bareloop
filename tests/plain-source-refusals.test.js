// Person-facing sentences live in src/refusalwords.js (one owner), not at the site that raises them. This guard reads EVERY file of src/ and bin/
// (the TypeScript parser, so a string split over lines or joined with + is read whole, and a comment or a regex is never read as text) and fails on:
//   A. a banned word of jargon in any sentence of any file but the developer CLIs, unless that exact sentence is listed in NOT_SHOWN;
//   B. a sentence of two or more words written at its site in a file that is not listed in EXEMPT_FILES (a file that holds only prompts, descriptors, a
//      words table, records or display lines), unless the sentence sits in a developer context (a throw or new Error, a red() descriptor, a tool description,
//      a frozen table, a spine record) or that exact sentence is listed in SENTENCE_EXEMPT with a class.
// Exemptions are whole sentences, never a piece of one. The list test (tests/refusal-words.test.js) checks the other direction: every site passes the table's code.
// BARELOOP_OLD_SRC_DIR points the scan at a folder of older copies (used to show the test goes red).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import ts from 'typescript';

const BANNED = ['source door', 'frozen', 'seed commit', 'manifest', 'hard line', 'H7', 'writeScope', 'milestone', 'worktree rule', 'ceiling'];
const ROOT = fileURLToPath(new URL('../', import.meta.url));
const SRC = process.env.BARELOOP_OLD_SRC_DIR ?? join(ROOT, 'src');
const BIN = process.env.BARELOOP_OLD_SRC_DIR ? null : join(ROOT, 'bin');
/** the developer command lines speak to an operator, not to the panel's person: out of scope by ruling, both checks */
const DEV_CLIS = ['src/authorrun.js', 'src/interviewrun.js', 'src/replay.js', 'src/u-watchdog.mjs', 'bin/bareloop.mjs'];
/** files that hold only prompts a model reads, descriptors, one words table, records, or display and screen lines: the class that most of their sentences are */
const EXEMPT_FILES = {
  'src/ladder.js': 'prompt',
  'src/ask.js': 'prompt',
  'src/authorflow.js': 'prompt',
  'src/authorrun.js': 'dev CLI',
  'src/authorscout.js': 'prompt',
  'src/bundle.js': 'other',
  'src/carrynote.js': 'prompt',
  'src/carrystore.js': 'prompt',
  'src/checkpick.js': 'prompt',
  'src/destpoint.js': 'prompt',
  'src/fencepointcall.js': 'prompt',
  'src/guarddescriptions.js': 'descriptor',
  'src/inputlook.js': 'prompt',
  'src/interviewrun.js': 'dev CLI',
  'src/invoke.js': 'dev CLI',
  'src/labelscan.js': 'prompt',
  'src/learn.js': 'prompt',
  'src/legs.js': 'descriptor',
  'src/noteask.js': 'prompt',
  'src/pagemap.js': 'prompt',
  'src/panel/server.js': 'label',
  'src/panel/tickets.js': 'descriptor',
  'src/planrun.js': 'prompt',
  'src/promptregisters.js': 'descriptor',
  'src/rangereview.js': 'prompt',
  'src/readshim.js': 'prompt',
  'src/replay.js': 'dev CLI',
  'src/reviewpick.js': 'prompt',
  'src/root.js': 'prompt',
  'src/rowedit.js': 'prompt',
  'src/rubricstep.js': 'prompt',
  'src/seednote.js': 'prompt',
  'src/selection.js': 'prompt',
  'src/shapelook.js': 'prompt',
  'src/sheetlook.js': 'prompt',
  'src/sheetoffer.js': 'prompt',
  'src/ticketfilter.js': 'prompt',
  'src/tools.js': 'prompt',
  'src/u-watchdog.mjs': 'dev CLI',
  'src/userrun.js': 'label',
};

/** @param {string} dir @param {string[]} out @returns {string[]} the .js and .mjs files below dir */
function walk(dir, out = []) {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out); else if (/\.(js|mjs)$/.test(n)) out.push(p);
  }
  return out;
}

/** where a literal sits: the nearest call, new, throw, property or variable that holds it, as a short key */
function contextOf(/** @type {any} */ node) {
  const parts = [];
  let n = node.parent;
  for (let depth = 0; n && depth < 12; depth++, n = n.parent) {
    if (ts.isNewExpression(n) && ts.isIdentifier(n.expression)) { parts.push(`new:${n.expression.text}`); break; }
    if (ts.isCallExpression(n)) { const e = n.expression; parts.push(`call:${ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : '?'}`); break; }
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name)) { parts.push(`var:${n.name.text}`); break; }
    if (ts.isPropertyAssignment(n)) parts.push(`prop:${ts.isIdentifier(n.name) || ts.isStringLiteral(n.name) ? n.name.text : '?'}`);
    if (ts.isThrowStatement(n)) { parts.push('throw'); break; }
  }
  return parts.join('>');
}

/** a sentence in a developer context: a thrown error, a red() descriptor, a tool or field description, a frozen table, a spine record, a programmer-error marker */
const isDevContext = (/** @type {string} */ ctx, /** @type {string} */ text) => /new:\w*Error|throw|call:red\b|call:freeze|prop:description|prop:instruction|prop:meaning>call:emit|prop:options>call:emit|prop:detail>call:emit/.test(ctx) || /^\[[a-z-]+\]/.test(text) || text.startsWith('unreachable:');

/** @param {string} file absolute @param {string} rel @returns {{rel: string, line: number, ctx: string, text: string}[]} every literal of two or more words, a `+` chain and a template read whole (`${}` for a hole) */
function sentencesOf(file, rel) {
  const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  /** @type {{rel: string, line: number, ctx: string, text: string}[]} */
  const out = [];
  /** @param {any} node @returns {string|null} the text of a string, a template, or a `+` chain of them */
  const textOf = (node) => {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
    if (ts.isTemplateExpression(node)) return node.head.text + node.templateSpans.map((s) => `\${}${s.literal.text}`).join('');
    if (ts.isParenthesizedExpression(node)) return textOf(node.expression);
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      const a = textOf(node.left); const b = textOf(node.right);
      return a !== null && b !== null ? a + b : null;
    }
    return null;
  };
  /** @param {any} node */
  const visit = (node) => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) return;
    const t = textOf(node);
    if (t !== null) {
      if (/[A-Za-z]+ [A-Za-z]+/.test(t)) out.push({ rel, line: sf.getLineAndCharacterOfPosition(node.getStart()).line + 1, ctx: contextOf(node), text: t });
      if (ts.isTemplateExpression(node)) node.templateSpans.forEach((s) => ts.forEachChild(s.expression, visit));
      return;
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out;
}

const files = [...walk(SRC), ...(BIN === null ? [] : walk(BIN))].filter((f) => !f.endsWith('src/refusalwords.js'));
const all = files.flatMap((f) => sentencesOf(f, relative(ROOT, f).startsWith('..') ? `src/${relative(SRC, f)}` : relative(ROOT, f)));

// A. a sentence that is not shown to a person (a model prompt, a developer-only line) and holds a banned word: the WHOLE sentence is listed, with why
const NOT_SHOWN = new Map([
  ["src/authoring.js", "1. The STRICT form of the language's type checker is used only when a confirmed check — or,\n   absent a confirm turn, the goal and interview answers — asks for strict typing; otherwise the\n   checker runs at whatever strictness the repo's own scripts already use.\n2. Tools are invoked so their binaries actually resolve — through the project's own package\n   runner or language module runner, never a bare binary name.\n3. The WORK stages — typecheck (error count IN the target scope, baseline 0, lower-is-better),\n   typecheck-outside (error count OUTSIDE the target scope, baseline measured at seed, a\n   ceiling — required whenever a typecheck stage is scoped to a subset of the tree), tests-kept\n   (a floor on tests that actually EXECUTED, baseline at seed, higher-is-better; a skipped or\n   deselected test did not run and must not count), and suite-green (the suite exits clean AND\n   reports zero failing tests — two assertions) — are composed ONLY for the checks a confirmed\n   plan asked for (or, absent a confirm turn, the goal and interview answers). The GUARDS —\n   changed-from-seed and no-suppressions — are composed always, first-red-wins:\n   changed-from-seed before every WORK stage, no-suppressions last.\n4. One population per stage — two structurally different counts never share a stage.\n5. The checker must judge the PATIENT's own tree: if imports could resolve to an installed or\n   editable copy elsewhere, the environment is set so they resolve inside the patient.\n6. A number the tool did not report is unknown, never zero.", "model prompt"],
  ["src/authorreadout.js", "--budget ${} is not a positive number of dollars — omit the flag entirely to run UNBOUNDED, which is stated on stdout; there is no way to ask for a ceiling and get none by accident", "developer CLI readout (phaseLine and the --budget flag of authorrun)"],
  ["src/authorreadout.js", "budget   $${} ceiling — the pipeline stops BETWEEN metered calls once the spend reaches it", "developer CLI readout (phaseLine and the --budget flag of authorrun)"],
  ["src/authorreadout.js", "· reading the seed commit…", "developer CLI readout (phaseLine and the --budget flag of authorrun)"],
  ["src/authorscout.js", "itself (git ls-tree at the seed commit), not by the surveyor. A source or test path not", "model prompt"],
  ["src/bundle.js", "   Lowering the signed ceiling${} (budgetUsd ${}${}) needs nothing; raising either shows the raise and needs you to type yes", "the bundle README"],
  ["src/planrun.js", "\n  Check(s) RED at seed right now: ${}. A failing check\n  is the goal itself, not a milestone: it may ONLY appear on your plan's FINAL write step.\n  Make that step wide — its action covers the whole goal, free to edit any file it reports,\n  iterating until the check passes. A failing check on any earlier step is rejected.", "model prompt"],
  ["src/ticketfilter.js", "A step that reads the ticket input still lists \"read\" in its tools: the ticket is already frozen at run start, but reading it is a grant, so a step without \"read\" cannot see it.", "model prompt"],
  ["src/userrun.js", "--draft-spent-usd \"${}\" is not a finite number >= 0 — refusing rather than coercing it into $0 (which would widen the ceiling) or letting a NaN poison the ceiling arithmetic", "run-u operator screen"],
  ["src/userrun.js", "\nWATCHDOG FAILED TO START (${}) — this run is UNGUARDED from outside: a frozen event loop will NOT be reaped (F67). The run continues under its own fuses, wall clock and money cap.", "run-u operator screen"],
  ["src/userrun.js", "\nSPINE LEAK: ${} secret-shaped strings in ${} — the hard line is broken; BRIDGE NOT WRITTEN", "run-u operator screen"],
  ["src/userrun.js", "--job ${} and --spec ${} name a job two different ways — give one. --job picks a row from this script's own table; --spec points at an authored resolved-spec.json and reads its prepared copy's own source manifest for the workdir and seed (F185).", "run-u operator screen"],
].map(([f, t, why]) => [`${f}\u0000${t}`, why]));
// B. a sentence a person could read, written at its site and not a developer context: the WHOLE sentence is listed, with its class
const SENTENCE_EXEMPT = new Map([
  ["src/behaviour.js", "unknown (no gate-audit sidecar found for this run)", "label"],
  ["src/behaviour.js", "0 tool calls", "label"],
  ["src/behaviour.js", "${} tool call${} · ${}", "label"],
  ["src/behaviour.js", "${} exact repeat${} (~${}%)", "label"],
  ["src/blockasks.js", "Line ${}, guardrail \"${}\": I propose ${}.", "label"],
  ["src/bundleref.js", "Bundles (the last ${} of ${}; older ones by run name or folder):", "label"],
  ["src/bundleref.js", "Bundle (a number above, a run name, or a folder): ", "label"],
  ["src/closetimeout.js", "check limit: ${} minutes per command (the AI-drafted checks' one limit)", "label"],
  ["src/closetimeout.js", "close timeout: ${}s per stage (signed override)", "label"],
  ["src/closetimeout.js", "close timeout: ${}s per stage (explicit runner override)", "label"],
  ["src/closetimeout.js", "close timeout: ${}s per stage (estimated from seed timing: slowest ${} ${}ms × ${}, floor ${}s)", "label"],
  ["src/draftspend.js", "you wrote — ${}", "label"],
  ["src/draftspend.js", "dropped — Not checked", "label"],
  ["src/draftspend.js", "you were asked: ${}", "label"],
  ["src/draftspend.js", "you said: ${}", "label"],
  ["src/draftspend.js", "${} so far", "label"],
  ["src/draftspend.js", "Drafting so far: ${}", "label"],
  ["src/draftspend.js", "Drafted in ${} · ${}${}", "label"],
  ["src/draftspend.js", "at least ", "label"],
  ["src/factwords.js", "text value", "label"],
  ["src/factwords.js", "closing label", "label"],
  ["src/jobblock.js", "the person pointed at these inputs: ${}", "label"],
  ["src/keysfile.js", "# bareloop keys — type NAME=value by hand; this file is never shown or written by bareloop.\n# One line per provider key, e.g. MY_PROVIDER_API_KEY=... ; each key becomes a row in Settings > Providers.\n", "label"],
  ["src/kinds.js", "gap trimmed:", "label"],
  ["src/kinds.js", "the current tree", "label"],
  ["src/kinds.js", "measured IN PLACE — the working tree is verifiably identical to the seed", "label"],
  ["src/kinds.js", "the seed tree at ${}", "label"],
  ["src/kinds.js", "measured in a detached worktree at ${}", "label"],
  ["src/kinds.js", "  failing tests in the output:", "label"],
  ["src/learnstore.js", "parse error", "label"],
  ["src/monthly.js", "not recorded (model ${})", "label"],
  ["src/monthly.js", "not recorded", "label"],
  ["src/monthly.js", "${} (monthly limit)", "label"],
  ["src/monthly.js", "${} (monthly limit, $${} held by ${} in progress)", "label"],
  ["src/monthly.js", "a run", "label"],
  ["src/monthly.js", "process gone", "label"],
  ["src/npminstall.js", "the build step (npm rebuild) of the packages ", "label"],
  ["src/npminstall.js", "killed by ${}", "label"],
  ["src/npminstall.js", "a signal", "label"],
  ["src/pagedry.js", "dry read", "label"],
  ["src/panel/importrun.js", "not recorded", "label"],
  ["src/panel/jobgrid.js", "at least ", "label"],
  ["src/panel/jobplan.js", "you judge it at Accept", "label"],
  ["src/panel/jobplan.js", "machine check", "label"],
  ["src/panel/jobplan.js", "(no goal recorded)", "label"],
  ["src/panel/jobplan.js", "no result recorded", "label"],
  ["src/panel/jobplan.js", "the gate's record for this run is missing", "label"],
  ["src/panel/jobplan.js", "write fence", "label"],
  ["src/panel/schedules.js", "next: not armed yet", "label"],
  ["src/panel/schedules.js", "next: waiting for a new ticket", "label"],
  ["src/panel/schedules.js", "next: waiting for a new file", "label"],
  ["src/panel/schedules.js", "next: waiting for the file to change", "label"],
  ["src/panel/schedules.js", "last look ${} · ${}", "label"],
  ["src/panel/status.js", "goal met", "label"],
  ["src/pickrecord.js", "kept from last draft", "label"],
  ["src/placerule.js", "place rule", "label"],
  ["src/plan.js", "Legal exit examples: a read-only look-around step (tools read, grep) uses [{\"type\":\"artifact-written\",\"path\":\"<an existing file the step reads>\"}]; a step that changes files and has no check uses [{\"type\":\"artifact-written\",\"path\":\"<its target>\"},{\"type\":\"tree-changed\",\"scope\":\"<an offered scope>\"}]; a step with a check uses [{\"type\":\"tree-changed\",\"scope\":\"<an offered scope>\"},{\"type\":\"check-passes\",\"name\":\"<a check name>\"}].", "label"],
  ["src/prcheckout.js", "no reason given", "label"],
  ["src/prcheckout.js", "this folder is not a git repository", "label"],
  ["src/prcheckout.js", "the fetched ref could not be read", "label"],
  ["src/prcheckout.js", "it could not be checked out: ${}", "label"],
  ["src/providerrows.js", " — WARNING: this price is $0, so spend and limits read $0", "label"],
  ["src/providerrows.js", "yours: in ${} / out ${} per 1M tokens (${} row)${}", "label"],
  ["src/refguess.js", "Did you mean ${}?", "label"],
  ["src/resultmd.js", " (computed by code from the rows named)", "label"],
  ["src/resultmd.js", "from the page: \"${}\"", "label"],
  ["src/resultmd.js", "Count of", "label"],
  ["src/resultmd.js", "### Checked by code", "label"],
  ["src/resultmd.js", "### The AI's answer (not checked — you judge it at Accept)", "label"],
  ["src/resultmd.js", "### The answer", "label"],
  ["src/revises.js", "start over", "label"],
  ["src/runexport.js", "none recorded", "label"],
  ["src/runexport.js", "no ending recorded", "label"],
  ["src/runexport.js", "no class recorded", "label"],
  ["src/runlist.js", "(unknown job)", "label"],
  ["src/runlist.js", "(unknown date)", "label"],
  ["src/runlist.js", " — file missing", "label"],
  ["src/shaperesult.js", "Not checked: ${} (${})", "label"],
  ["src/shaperesult.js", "Checked by code: each quote below is found word for word in the file its item names (${} item${}).", "label"],
  ["src/sheetfind.js", "no column '${}'; '${}' has numbers in ${} of ${} rows. Use it?${}", "label"],
  ["src/sheetfind.js", " (your answer replaces that ~ rule on line ${}).", "label"],
  ["src/sheetfind.js", " (your answer becomes the agent's check on line ${}).", "label"],
  ["src/sheetfind.js", "I found ${} columns matching '${}': ${}. Choose one.${}", "label"],
  ["src/sheetrun.js", "bareloop: run start - the numbered view of each sheet", "other"],
  ["src/source.js", "bareloop: source front door seed", "other"],
  ["src/source.js", "npm install", "other"],
  ["src/source.js", "bareloop: run start - fresh copy of the web inputs", "other"],
  ["src/sourcedefaults.js", "Job type", "label"],
  ["src/sourcedefaults.js", "Change code", "label"],
  ["src/text.js", "empty fenced block", "other"],
  ["src/text.js", "empty response", "other"],
  ["src/text.js", "raw trimmed:", "other"],
  ["src/text.js", "${}\n[${} ${} of ${} bytes withheld — the cap is ${} per raw]", "label"],
  ["src/ticket.js", "A ticket read from a page may lack its body, and its labels and state may be missing.", "label"],
  ["src/ticketlabels.js", "the filter was unsure about this ticket", "label"],
  ["src/ticketlabels.js", "the ticket text is not readable as fields, so no label could be checked", "label"],
  ["src/ticketlabels.js", "a priority label is not on the P0-P3 scale, or two priorities are present", "label"],
  ["src/ticketmcp.js", "no message", "label"],
  ["src/ticketmcp.js", "a pull request", "label"],
  ["src/ticketmcp.js", "a ticket", "label"],
  ["src/trigger.js", "a trigger is an object like {kind, hour, minute}, not text", "API input validation message (the card sends fixed values)"],
  ["src/trigger.js", "trigger kind \"${}\" is not one of ${}", "API input validation message (the card sends fixed values)"],
  ["src/trigger.js", "trigger field \"${}\" is not allowed on a ${} trigger", "API input validation message (the card sends fixed values)"],
  ["src/trigger.js", "trigger field \"${}\" is not allowed on a new-ticket trigger (it takes an input)", "API input validation message (the card sends fixed values)"],
  ["src/trigger.js", "the input must be the name of a ticket list in the job's Inputs, on one line, like issues", "API input validation message (the card sends fixed values)"],
  ["src/trigger.js", "trigger field \"${}\" is not allowed on a ${} trigger (it takes a ${})", "API input validation message (the card sends fixed values)"],
  ["src/trigger.js", "the ${} must be a full path on one line, like /home/you/inbox", "API input validation message (the card sends fixed values)"],
  ["src/u-readout.js", "${}min of ${}", "label"],
  ["src/u-readout.js", "${}min of ${} (this leg ${}min)", "label"],
  ["src/workbranch.js", "not a git repository", "label"],
  ["src/launcher.js", "not running", "status word"],
  ["src/launcher.js", " (version ${} — stop and start to use ${})", "status word"],
  ["src/launcher.js", "${} ${}${}${}${}${} in all", "label"],
  ["src/launcher.js", "${} (only you can open it)", "label"],
  ["src/launcher.js", "${} (the keys file, only you can read it)", "label"],
  ["src/launcher.js", "${} set so only you can read it", "label"],
  ["src/launcher.js", "${} (your settings)", "label"],
  ["src/launcher.js", "Already set up. This does not update bareloop. Pick 6 update for that.", "label"],
  ["src/launcher.js", "Panel not running.", "status line"],
  ["src/launcher.js", "You have the newest bareloop (${}).", "label"],
  ["src/launcher.js", "npm install -g bareloop@latest", "command to type"],
  ["src/launcher.js", "bareloop ${} is out. You have ${}.", "label"],
  ["src/launcher.js", "To update: ${}", "label"],
  ["src/launcher.js", "Update now? (y/n) ", "prompt"],
  ["src/launcher.js", "Updated to ${}. Then ${}.", "label"],
  ["src/launcher.js", "run bareloop restart", "command to type"],
  ["src/launcher.js", "${} — opening the page.", "label"],
  ["src/launcher.js", "${} — open it in your browser.", "label"],
  ["src/launcher.js", "Panel already running at ${}", "label"],
  ["src/launcher.js", "Panel started", "label"],
  ["src/launcher.js", "${} open in the panel and will be lost.", "label"],
  ["src/launcher.js", "1 draft is", "label"],
  ["src/launcher.js", "${} drafts are", "label"],
  ["src/launcher.js", "Runs keep going. Scheduled runs wait until the panel is started again.", "label"],
  ["src/launcher.js", "Stop the panel? [y/N] ", "prompt"],
  ["src/launcher.js", "The panel at ${} (pid ${}) stopped.", "label"],
  ["src/launcher.js", "${} panels stopped.", "label"],
  ["src/launcher.js", "Panel stopped.", "label"],
  ["src/launcher.js", "Panel not running — starting it.", "status line"],
  ["src/panel/importroutes.js", "approved on this machine${}", "label"],
  ["src/panel/importroutes.js", " (first green run ${})", "label"],
  ["src/panel/importroutes.js", "GET only", "API reply"],
  ["src/panel/importroutes.js", "GET or POST only", "API reply"],
  ["src/bridges.js", "a bridge entry is a JSON object", "descriptor"],
  ["src/bridges.js", "a bridge label is an object { name, goal, specHash, closeStageNames, toolsUsed }", "descriptor"],
  ["src/bridges.js", "a door is an object { runid, decision, at } — decision one of ${}", "descriptor"],
  ["src/bridges.js", "the run whose result the person just read", "descriptor"],
  ["src/bridges.js", "one of ${} — there is no fourth door", "descriptor"],
  ["src/bridges.js", "a timestamp string, or an EXPLICIT null", "descriptor"],
  ["src/config.js", "parse error", "descriptor"],
  ["src/config.js", "must be a model id: 1 to 200 characters, no spaces", "descriptor"],
  ["src/config.js", "must be one of ${}", "descriptor"],
  ["src/config.js", "must be true or false", "descriptor"],
  ["src/config.js", "must be empty or an http(s) address", "descriptor"],
  ["src/config.js", "is not a provider field", "descriptor"],
  ["src/job.js", "non-empty string — an https:// URL (http:// admitted only to 127.0.0.1/localhost/::1)", "descriptor"],
  ["src/job.js", "must be a parseable URL", "descriptor"],
  ["src/job.js", "no embedded credentials (user:pass@host) — secrets never enter a signed spec", "descriptor"],
  ["src/job.js", "https:// required (http:// admitted only to 127.0.0.1/localhost/::1)", "descriptor"],
  ["src/job.js", "job spec must be a JSON object", "descriptor"],
  ["src/job.js", "the close reader (runClose)", "descriptor"],
  ["src/job.js", "the gap bound (boundGap), once per line of close output", "descriptor"],
  ["src/validate.js", "sk- prefixed API key", "descriptor"],
  ["src/validate.js", "GitHub personal access token (ghp_)", "descriptor"],
  ["src/validate.js", "GitHub fine-grained PAT (github_pat_)", "descriptor"],
  ["src/validate.js", "AWS access key ID (AKIA)", "descriptor"],
  ["src/validate.js", "Slack token (xox)", "descriptor"],
  ["src/validate.js", "Google/Gemini API key (AIza)", "descriptor"],

  ["src/sheetrows.js", "a check", "descriptor"],
  ["src/sheetrows.js", "the sheet is this run's own saved copy of the input, and the checks stop if it has changed", "descriptor"],
  ["src/authoring.js", "1. The STRICT form of the language's type checker is used only when a confirmed check — or,\n   absent a confirm turn, the goal and interview answers — asks for strict typing; otherwise the\n   checker runs at whatever strictness the repo's own scripts already use.\n2. Tools are invoked so their binaries actually resolve — through the project's own package\n   runner or language module runner, never a bare binary name.\n3. The WORK stages — typecheck (error count IN the target scope, baseline 0, lower-is-better),\n   typecheck-outside (error count OUTSIDE the target scope, baseline measured at seed, a\n   ceiling — required whenever a typecheck stage is scoped to a subset of the tree), tests-kept\n   (a floor on tests that actually EXECUTED, baseline at seed, higher-is-better; a skipped or\n   deselected test did not run and must not count), and suite-green (the suite exits clean AND\n   reports zero failing tests — two assertions) — are composed ONLY for the checks a confirmed\n   plan asked for (or, absent a confirm turn, the goal and interview answers). The GUARDS —\n   changed-from-seed and no-suppressions — are composed always, first-red-wins:\n   changed-from-seed before every WORK stage, no-suppressions last.\n4. One population per stage — two structurally different counts never share a stage.\n5. The checker must judge the PATIENT's own tree: if imports could resolve to an installed or\n   editable copy elsewhere, the environment is set so they resolve inside the patient.\n6. A number the tool did not report is unknown, never zero.", "model prompt"],
  ["src/authoring.js", "\nThe no-suppressions check also reads comments: never write the word any right after a comma, colon, bracket, brace, < or | (e.g. ', any', ': any', '(any'), even in plain English — write 'every', start the clause differently, or put it in backticks.", "model prompt"],
  ["src/authoring.js", "${}.params.parser (region anchor /${}/)", "model prompt"],
  ["src/ticketshape.js", "a whole number from 1 to ${}", "descriptor"],
  ["src/authorjob.js", "not checked", "dev-throw"],


  ["src/checklist.js", "You look at the inputs of a job and name checks the inputs themselves support, beyond the guardrails the person wrote.\nCall ${} once with up to ${} entries, or with an empty list.\n- kind \"count\": how many results the input shows or the job asks for (min and/or max, whole numbers).\n- kind \"phrase\": fixed words copied verbatim from an input (phrase, and source = that input's label).\nUse only what you can see in the inputs. Do not repeat a guardrail the person wrote. If the inputs support none, send an empty list.", "model prompt"],
  ["src/checklist.js", "The job:", "model prompt"],

  ["src/sheetclaims.js", "Answer with one field for each name in \"fields\", in the shape shown for it. Give the values themselves, worked out from the input - never a cell reference and never a formula. The values shown only illustrate the shape; use the real ones from the input and the job line.", "model prompt"],
  ["src/sheetclaims.js", "(continues row ${}): ${}", "label"],
  ["src/sheetclaims.js", "no rows", "label"],
  ["src/sheetclaims.js", "Count of ${}: ${} (computed by code from the rows named)", "label"],
  ["src/sheetclaims.js", "Total of ${}: ${} (computed by code from the rows named)", "label"],
  ["src/thinking.js", "always on", "status word"],
  ["src/thinking.js", "on retries", "status word"],
  ["src/panel/authorroutes.js", "paused from here", "word inside a table sentence"],
  ["src/panel/authorroutes.js", "wrong Host", "internal reason code (the person's words are the guard/host row)"],
  ["src/panel/authorroutes.js", "GET only", "API reply"],
  ["src/panel/authorroutes.js", "not found", "API reply"],
  ["src/panel/authorroutes.js", "POST only", "API reply"],
  ["src/panel/authorroutes.js", "--why=bareloop panel run", "command argument"],
  ["src/panel/authorroutes.js", "drafting spent ${}${} (folds out of the run's own cap)", "label"],
  ["src/panel/authorroutes.js", "at least ", "label"],
  ["src/panel/runroutes.js", "POST only", "API reply"],
  ["src/panel/runroutes.js", "--why=bareloop panel ${}", "command argument"],
  ["src/panel/runroutes.js", "--why=bareloop panel resume", "command argument"],
  ["src/panel/settingsroutes.js", "not set", "status word"],
  ["src/panel/settingsroutes.js", "refused — see above", "status word"],
  ["src/panel/settingsroutes.js", "set in file", "status word"],
  ["src/panel/settingsroutes.js", "found in shell", "status word"],
  ["src/panel/settingsroutes.js", "send {\"monthlyLimitUsd\": <number above 0>} to set the limit, or null to clear it", "API reply"],
  ["src/panel/settingsroutes.js", "GET or POST only", "API reply"],
  ["src/ralph.js", "more elided by the", "trimmed-output marker"],
  ["src/ralph.js", "${}\n…[${} chars truncated]…", "trimmed-output marker"],
  ["src/ralph.js", "kept failures matching /${}/ (${}${})", "trimmed-output marker"],
  ["src/ralph.js", ", ${} ${} ${}-line/${}-byte cap", "spine record"],
  ["src/ralph.js", "${}\n── ${} ──\n${}\n── end kept failures ──\n${}", "trimmed-output marker"],
  ["src/ralph.js", "abandon the task", "option label"],
  ["src/ralph.js", "retry the run", "option label"],
  ["src/ralph.js", "check provider status", "option label"],
  ["src/ralph.js", "Your edit CRASHED the test suite — it can no longer even load and judge (${}). Files you have written this run: ${}${}. Fix or revert your change so the suite can run again — nothing can pass while the suite cannot load.", "worker prompt"],
  ["src/ralph.js", "change approach", "option label"],
  ["src/run.js", "bareloop primitive smoke: the answer is 42", "smoke-test data"],
  ["src/run.js", "bareloop primitive smoke known answer", "smoke-test data"],
  ["src/run.js", "the answer is 42", "smoke-test data"],
  ["src/run.js", "round-trip returned the known answer (${} hit(s))", "smoke-test data"],
  ["src/run.js", "remember→recall round-trip lost the known answer", "smoke-test data"],
  ["src/ledger.js", "${}: `${}` failed its known-answer smoke — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "${}: `${}` threw at runtime — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "bare-agent: the provider path failed — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "bare-agent: a provider result carried no priced cost (unpriced is never free, F6) — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "${}: locked `${}` was requested and the run cap-halted — admission candidate", "spine record (friction ledger)"],
  ["src/ledger.js", "job owner: the close itself cannot run — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "${}: admission — locked `${}` requested by a job spec — demand evidence, never a grant", "spine record (friction ledger)"],
  ["src/ledger.js", "litectx: on-green retention failed — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "bareloop: drafting friction at ${} — ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "unclassified escalation category \"${}\": ${}", "spine record (friction ledger)"],
  ["src/ledger.js", "locked \"${}\" requested and the run cap-halted", "spine record (friction ledger)"],
  ["src/reviewdoor.js", "${} days old, of ${}", "label"],
  ["src/panel/schedulestart.js", "Started by the schedule: ${}${}", "label"],
  ["src/checkblock.js", "fact \"${}\" with one of the words ${}", "check description"],
  ["src/checkblock.js", "the file exists and its text is not empty (code's own floor)", "check description"],
  ["src/checkblock.js", "your words", "label"],
  ["src/checkblock.js", "the checks of line ${} on the sheet", "check description"],
  ["src/checkblock.js", "the items of line ${}", "check description"],
  ["src/checkblock.js", "every number in the text is in a checked quote", "check description"],
  ["src/facts.js", "fact part", "label"],
  ["src/facts.js", "only a phrase fact carries a place rule", "red detail the drafter reads (descriptor)"],
  ["src/facts.js", "at most", "check description"],
  ["src/facts.js", "at least", "check description"],
  ["src/facts.js", "${} in the newest \"${}\" heading (last read ${})", "check description"],
  ["src/facts.js", "with one of the words ${}", "check description"],
  ["src/facts.js", "must say \"${}\"", "check description"],
  ["src/facts.js", "money in ${}", "check description"],
  ["src/facts.js", "month names in ${}", "check description"],
  ["src/facts.js", "decimal comma", "check description"],
  ["src/facts.js", "as the quote writes it", "check description"],
  ["src/facts.js", "the words after \"${}\" up to \"${}\"", "check description"],
  ["src/facts.js", "quoted from \"${}\"", "check description"],
  ["src/facts.js", " — AI's proposal — check it", "check description"],
  ["src/facts.js", "${} — no value to write; the quote you copy must say one of: ${}", "check description"],
  ["src/facts.js", "${} — no value to write; the quote you copy must say \"${}\"", "check description"],
  ["src/facts.js", "an amount in ${}", "check description"],
  ["src/facts.js", "write the date as YYYY-MM-DD (the quote writes it with ${} month names)", "check description"],
  ["src/facts.js", "write the amount with a point before the decimals and no thousands marks, e.g. 1057.65 (the quote writes a comma before the decimals)", "check description"],
  ["src/facts.js", "the words right after \"${}\" up to \"${}\"", "check description"],
  ["src/facts.js", "right after \"${}\"", "check description"],
  ["src/facts.js", "must be ${}", "check description"],
  ["src/facts.js", "fact · results — exactly ${}, each quoted from \"${}\"", "check description"],
  ["src/facts.js", "fact · results — ${} to ${} results, each quoted from \"${}\"", "check description"],
  ["src/facts.js", "fact · results — at least ${}, each quoted from \"${}\"", "check description"],
  ["src/facts.js", "fact · results — at most ${}, each quoted from \"${}\"", "check description"],
  ["src/facts.js", " is not ", "check description"],
  ["src/facts.js", "unit or currency", "check description"],
  ["src/facts.js", "no extra field", "check description"],
  ["src/shaperows.js", "the answer lists exactly ${} item${}", "check description"],
  ["src/shaperows.js", "the answer lists at least ${} item${}", "check description"],
  ["src/shaperows.js", "at least ${}", "check description"],
  ["src/shaperows.js", "at most ${}", "check description"],
  ["src/shaperows.js", "the answer lists ${}", "check description"],
  ["src/shaperows.js", "every item's quote is found word for word in the repo file the item names", "check description"],
  ["src/shaperows.js", "(?:under|fewer than|less than|below)\\s+${}\\b", "pattern"],
  ["src/shaperows.js", "at most ${}${}", "check description"],
  ["src/shaperows.js", "not empty", "check description"],
  ["src/shaperows.js", "at least ${} characters", "check description"],
  ["src/shaperows.js", "at least ${} words", "check description"],
  ["src/shaperows.js", "a number", "check description"],
  ["src/shaperows.js", "an amount of money", "check description"],
  ["src/shaperows.js", "a date", "check description"],
  ["src/shaperows.js", "a time", "check description"],
  ["src/shaperows.js", "a web address", "check description"],
  ["src/shaperows.js", "one of: ${}", "check description"],
  ["src/shaperows.js", "yes or no", "check description"],
  ["src/shaperows.js", "at least ${} entries", "check description"],
  ["src/shaperows.js", "no repeats", "check description"],
  ["src/shaperows.js", "a list of ${}", "check description"],
  ["src/shaperows.js", "a value", "check description"],
  ["src/shaperows.js", "Example text", "check description"],
  ["src/sheetchecks.js", "${} is empty", "check description"],
  ["src/sheetchecks.js", "${} is not empty", "check description"],
  ["src/sheetchecks.js", " as of ${}", "check description"],
  ["src/sheetchecks.js", "count of rows${}", "check description"],
  ["src/sheetchecks.js", "count of ${}", "check description"],
  ["src/sheetchecks.js", "sum of ${}${}", "check description"],
  ["src/sheetchecks.js", "sum of ${}", "check description"],
  ["src/sheetchecks.js", "average of ${}${}", "check description"],
  ["src/sheetchecks.js", "average of ${}", "check description"],
  ["src/sheetchecks.js", "band on ${}${}: ${}${}", "check description"],
  ["src/sheetchecks.js", "days since ${}${}${}", "check description"],
  ["src/sheetchecks.js", "a date cell", "check description"],
  ["src/sheetchecks.js", "no duplicate ${}", "check description"],
  ["src/sheetchecks.js", "no empty ${}", "check description"],
  ["src/sheetchecks.js", "every ${} is a number", "check description"],
  ["src/sheetchecks.js", "every ${} is a date", "check description"],
  ["src/sheetchecks.js", "the sheet has ${} rows", "check description"],
  ["src/questionbox.js", "This replaces: ${}", "question heading or button"],
  ["src/questionbox.js", "This adds a new rule to line ${}", "question heading or button"],
  ["src/questionbox.js", "A question before drafting", "question heading or button"],
  ["src/questionbox.js", "About job line ${}", "question heading or button"],
  ["src/questionbox.js", "Yes, set it to ${}", "question heading or button"],
  ["src/questionbox.js", "Or type a different Destination:", "question heading or button"],
  ["src/questionbox.js", "Drop it", "question heading or button"],
  ["src/questionbox.js", "A question the plan raised (${} of ${})", "question heading or button"],
  ["src/questionbox.js", "Or type the right reading:", "question heading or button"],
  ["src/questionbox.js", "Type your answer:", "question heading or button"],
  ["src/authorreadout.js", "(none — the draft carried no goal, and a close judges against one)", "label"],
  ["src/authorreadout.js", "  (not lendable)", "label"],
  ["src/authorreadout.js", "open questions  (none)", "label"],
  ["src/authorreadout.js", "answered questions  ${} — the plan raised these and the person answered them inline before signing", "label"],
  ["src/authorreadout.js", "--budget ${} is not a positive number of dollars — omit the flag entirely to run UNBOUNDED, which is stated on stdout; there is no way to ask for a ceiling and get none by accident", "developer CLI readout"],
  ["src/authorreadout.js", "budget   UNBOUNDED — no --budget was given, so nothing stops this pipeline spending; spend is reported, never capped", "developer CLI readout"],
  ["src/authorreadout.js", "budget   $${} ceiling — the pipeline stops BETWEEN metered calls once the spend reaches it", "developer CLI readout"],
  ["src/authorreadout.js", "· reading the seed commit…", "progress line"],
  ["src/authorreadout.js", "· scout running (up to ${} attempt(s)) — a real survey over the repository…", "progress line"],
  ["src/authorreadout.js", "· looking at your input — a read-only search for the facts the job asks for…", "progress line"],
  ["src/authorreadout.js", "· look ${} — ${} fact(s) can be checked", "progress line"],
  ["src/authorreadout.js", "· pointing at the files your rules keep as they are…", "progress line"],
  ["src/authorreadout.js", "· ${} of ${} pointer(s) proved by code", "progress line"],
  ["src/authorreadout.js", "· suggesting extra checks from your input…", "progress line"],
  ["src/authorreadout.js", "· the list of checks: ${} row(s), ${} not checked", "progress line"],
  ["src/authorreadout.js", "· the list at the end: ${} built, ${} not checked", "progress line"],
  ["src/authorreadout.js", "· listing the files the declaration may name…", "progress line"],
  ["src/authorreadout.js", "· authoring the close declaration…", "progress line"],
  ["src/authorreadout.js", "· ${} (call ${} of up to ${})…", "progress line"],
  ["src/authorreadout.js", "· measuring ${} stage(s) at the seed — each one runs a real toolchain…", "progress line"],
  ["src/authorreadout.js", "· seed read done (${} stage(s))", "progress line"],
  ["src/authorreadout.js", "at least ", "label"],
  ["src/authorreadout.js", "What it said:", "heading"],
  ["src/authorreadout.js", "What to do: ${}.", "heading"],
  ["src/authorreadout.js", "What was wrong:", "heading"],
  ["src/authorreadout.js", "What to do: ${}${}.", "heading"],
  ["src/authorreadout.js", "DRAFT READOUT — NOT SIGNED — job ", "heading"],
  ["src/authorreadout.js", "     NOT CHECKED · ${} · you judge these at Accept", "heading"],
  ["src/authorreadout.js", "     SUGGESTED · add if you want it", "heading"],
  ["src/authorreadout.js", "no time cap set", "label"],
  ["src/authorreadout.js", "at least ${} (a provider call is unpriced)", "label"],
  ["src/authorreadout.js", "Drafted by: ${} in ${} round(s), cost ${}", "label"],
  ["src/authorreadout.js", "  ticket filter: ${}", "label"],
  ["src/authorreadout.js", "  EVERY LINE", "label"],
  ["src/authorreadout.js", "Plan hash: ${}", "label"],
  ["src/panel/authorsession.js", "Running your repo's own check once before signing (on a big repo this can take minutes).", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Draft the plan to see its checks, or Revise to edit the boxes.", "hint"],
  ["src/panel/authorsession.js", "Type the folder that holds the files the job should change, like src/.", "prompt hint"],
  ["src/panel/authorsession.js", "Which language is this job about?", "question prompt"],
  ["src/panel/authorsession.js", "A question the plan raised (${} of ${})${}: ${}${}", "question heading"],
  ["src/panel/authorsession.js", ", about job line ${}", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Type the goal sentence yourself.", "prompt hint"],
  ["src/panel/authorsession.js", "≥$${} (unpriced calls present)", "label"],
  ["src/panel/authorsession.js", "Installing packages (npm ci)…", "chat narration or progress line"],
  ["src/panel/authorsession.js", "installing packages", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Installed packages (npm ci).", "chat narration or progress line"],
  ["src/panel/authorsession.js", "command close — signed as written; close script bytes verified", "label"],
  ["src/panel/authorsession.js", "spec hash ${}", "label"],
  ["src/panel/authorsession.js", "drafting skipped ($0)", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Destination is now ${}. Drafting.", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Destination stays as it is. Drafting.", "chat narration or progress line"],
  ["src/panel/authorsession.js", "drop it", "button label"],
  ["src/panel/authorsession.js", "own words", "button label"],
  ["src/panel/authorsession.js", "Noted: those stay Not checked. Drafting.", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Your answers are in on those job lines. Drafting again.", "chat narration or progress line"],
  ["src/panel/authorsession.js", "These are the checks the signed close will run, and what it will not check. Sign & run to accept them, or Revise to edit the boxes and draft again.", "footer hint (PLAN_FOOTER)"],
  ["src/panel/authorsession.js", "Dropping that check", "chat narration or progress line"],
  ["src/panel/authorsession.js", "Adding that check back", "chat narration or progress line"],
  ["src/cli.js", "usage: bareloop export <jobs/x.json> --registry <dir> --out <dir>", "usage line"],
  ["src/cli.js", "this bundle is unblessed until its first run greens on the importer's machine.", "info line"],
  ["src/cli.js", "usage: bareloop export \"<job> (run-N)\" --out <dir>", "usage line"],
  ["src/cli.js", "Green runs you can export:", "heading"],
  ["src/cli.js", "Number to export: ", "prompt"],
  ["src/cli.js", "Output folder (new or empty): ", "prompt"],
  ["src/cli.js", "next: cd ${} && npm install", "command to type"],
  ["src/cli.js", "then: bareloop run \"${}\" --repo <your repo>", "command to type"],
  ["src/cli.js", "Stopped runs you can resume (the last ${} of ${}; older ones by run id or folder):", "heading"],
  ["src/cli.js", "Stopped runs you can resume:", "heading"],
  ["src/cli.js", "Number to resume (or a run id, or a bundle folder): ", "prompt"],
  ["src/cli.js", "usage: bareloop history <bundle>", "usage line"],
  ["src/cli.js", "bareloop run-u", "command name"],
  ["src/bundlerun.js", "usage: bareloop run <bundle> --repo <path> [--model <id>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]\n       bareloop run <bundle> --resume <runid> [--repo <path>] [--budget N] [--wall MIN] [--yes] [--approve <bundleHash>]\n       <bundle> is a bundle folder or the name you exported it under, e.g. \"my-job (run-3)\"", "usage line"],
  ["src/bundlerun.js", "Repo (a folder that is a git repo with at least one commit): ", "prompt"],
  ["src/bundlerun.js", "$ cap (Enter keeps $${}${}): ", "prompt"],
  ["src/bundlerun.js", "; a higher number adds money", "label"],
  ["src/bundlerun.js", "Time cap in minutes (Enter keeps ${}${}): ", "label"],
  ["src/bundlerun.js", "; a higher number adds time", "label"],
  ["src/bundlerun.js", "Type yes to sign it: ", "prompt"],
  ["src/bundlerun.js", "first run — this bundle has never been blessed on this machine.", "info line"],
  ["src/bundlerun.js", "minting run: ${} (spine not bundled in v1)", "info line"],
  ["src/bundlerun.js", "no version at this hash", "label"],
  ["src/bundlerun.js", "This bundle names no model. Models ticked in Settings:", "heading"],
  ["src/bundlerun.js", "Model (a number): ", "prompt"],
  ["src/bundlerun.js", "bareloop run ${} --repo ${}${}${}", "command to type"],
  ["src/bundlerun.js", "final commit ${}", "label"],
  ["src/bundlerun.js", "nothing left to commit", "label"],
  ["src/bundlerun.js", "merge     git merge ${}   (merge stays human — this CLI never merges)", "info line (merge stays human)"],
  ["src/bundlerun.js", "the worktree is kept until you remove it: git worktree remove ${}", "info line"],
].map(([f, t, cls]) => [`${f}\u0000${t}`, cls]));

test('the scan reads the whole tree: a hundred and more files, thousands of sentences (a scan that finds nothing is broken)', () => {
  assert.ok(files.some((f) => f.endsWith('bareloop.mjs')) || process.env.BARELOOP_OLD_SRC_DIR, 'bin/ is scanned');
  assert.ok(files.length >= 100, `only ${files.length} files`);
  assert.ok(all.length >= 2000, `only ${all.length} sentences`);
  assert.ok(all.some((s) => s.rel === 'src/authorflow.js') && all.some((s) => s.rel === 'src/panel/server.js'));
});

test('no sentence of any file but the developer CLIs carries internal jargon, unless the whole sentence is listed as not shown', () => {
  const bad = [];
  for (const s of all) {
    if (DEV_CLIS.includes(s.rel)) continue;
    const words = s.text.replace(/\$\{\}/g, '');
    const hit = BANNED.find((w) => words.toLowerCase().includes(w.toLowerCase()));
    if (hit && !NOT_SHOWN.has(`${s.rel}\u0000${s.text}`) && !isDevContext(s.ctx, s.text)) bad.push(`${s.rel}:${s.line} "${hit}" in ${s.text.slice(0, 80)}`);
  }
  assert.deepEqual(bad, []);
});

test('no person-facing sentence is written at its site: it comes from src/refusalwords.js, or it is a listed whole sentence of a developer context or a label', () => {
  const bad = [];
  for (const s of all) {
    if (DEV_CLIS.includes(s.rel) || Object.hasOwn(EXEMPT_FILES, s.rel)) continue;
    if (isDevContext(s.ctx, s.text) || SENTENCE_EXEMPT.has(`${s.rel}\u0000${s.text}`)) continue;
    bad.push(`${s.rel}:${s.line} ${s.text.slice(0, 90)}`);
  }
  assert.deepEqual(bad, [], 'a sentence written at its site: move it to src/refusalwords.js (a row and a refusalWords call), or list the whole sentence in SENTENCE_EXEMPT with its class');
});

test('every exemption still names a sentence that exists (a stale entry would hide a new one)', () => {
  const have = new Set(all.map((s) => `${s.rel}\u0000${s.text}`));
  const stale = [...NOT_SHOWN.keys(), ...SENTENCE_EXEMPT.keys()].filter((k) => !have.has(k)).map((k) => k.replace('\u0000', ' :: ').slice(0, 100));
  assert.deepEqual(stale, []);
  const present = new Set(all.map((s) => s.rel));
  assert.deepEqual(Object.keys(EXEMPT_FILES).filter((f) => !present.has(f)), [], 'an exempt file that no longer holds a sentence');
});
