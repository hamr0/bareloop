// ONE owner of the plain words a person reads when bareloop refuses or stops (hamr's ruling
// 2026-11-29, ITEM33-BUILD.md addendum "one owner for refusal words"). A refusal site passes a
// CODE, a WHY (only when one code has several cases) and FACTS (a path, a size, the raw error);
// the sentence is written here and nowhere else. A site cannot pass a sentence: the only text
// parameter of the callers is the code and the why, both short keys the list test checks.
//
// A leaf module on purpose: it imports nothing, so any file can use it without a cycle.
// Step 0 holds the words of src/source.js; the other files move in later steps, one module each.

/** @typedef {Record<string, unknown>} Facts what a site knows: a path, a count, the raw error (`details`) */

/** the one spend-cap idea; every stop that says it says it with these words */
const SPEND_CAP = 'the spend cap was reached';
/** the mark that starts every stop of the close's own instrument; the words after it are the rows `instrument/*` */
const INSTRUMENT = 'INSTRUMENT: ';
/** what a $0 refusal says last: no money went out */
const NOTHING_SPENT = 'Nothing spent.';
/** what a refusal that stops before anything is signed says last: the one wording, written by {@link endNothingSigned} and read back by {@link withoutNothingSigned} */
const NOTHING_SIGNED_WORDS = 'Nothing was signed';
const NOTHING_SIGNED = `${NOTHING_SIGNED_WORDS}.`;
/** what a rubric job's reds say, after the part that says what to do, when the line lists facts (said once; the sorting and judge reds both end with it) */
const FACTS_LIMIT_HINT = ' This line lists facts: a limit you can say as a time, number, date or money fact goes INSIDE its fact part (add the fact, list the rule\'s number in that part\'s "rules"); anything else goes in "refused", never a part of its own.';
/** @param {string} s a refusal sentence @returns {string} the sentence with {@link NOTHING_SIGNED} after it */
export const endNothingSigned = (s) => `${s} ${NOTHING_SIGNED}`;
/** @param {string} s a refusal sentence @returns {string} the sentence without its closing "Nothing was signed." (a caller whose own words say what was or was not signed) */
export const withoutNothingSigned = (s) => s.replace(/\s*Nothing was signed\.\s*$/, '');
/** what a refusal that changed nothing says last (a schedule card's refusals, the settings that cannot be undone, the launcher's stop): the one wording, written by {@link endNothingChanged} and read back by {@link withoutNothingChanged} */
const NOTHING_CHANGED = 'Nothing was changed.';
/** @param {string} s a refusal sentence @returns {string} the sentence with {@link NOTHING_CHANGED} after it */
export const endNothingChanged = (s) => `${s} ${NOTHING_CHANGED}`;
/** @param {string} s a refusal sentence @returns {string} the sentence without its closing "Nothing was changed." (a caller whose own words say what was or was not done) */
export const withoutNothingChanged = (s) => s.replace(/ Nothing was changed\.$/, '');
/** what a refusal of a save says last (a settings page's save, a question's answer): the one wording, written by {@link endNothingSaved} */
const NOTHING_SAVED = 'Nothing was saved.';
/** @param {string} s a refusal sentence @returns {string} the sentence with {@link NOTHING_SAVED} after it */
export const endNothingSaved = (s) => `${s} ${NOTHING_SAVED}`;
/** what a refusal that started nothing says last (a schedule's fire, a ticket run, an MCP check): the one wording, written by {@link endNothingStarted} and read back by {@link withoutNothingStarted} */
const NOTHING_STARTED = 'Nothing started.';
/** @param {string} s a refusal sentence @returns {string} the sentence with {@link NOTHING_STARTED} after it */
export const endNothingStarted = (s) => `${s} ${NOTHING_STARTED}`;
/** @param {unknown} s a refusal's words @returns {string} the words without a closing "Nothing started." or "Nothing spent." (a caller whose own words say what was or was not started) */
export const withoutNothingStarted = (s) => String(s ?? '').replace(/(?<!\s)\s*Nothing (started|spent)\.\s*$/, '');
/** the words a settings page says when config.json cannot be read (said on its own, and with the save refusal's closing words) */
const BROKEN_CONFIG = 'Your settings file (config.json) cannot be read. Fix or remove it, then look again.';
/** a job that has a schedule is not given a second one: its schedule is changed from one of its runs (said by the card and by the sign-time check) @param {unknown} job @returns {string} */
const hasScheduleWords = (job) => `The job "${job}" already has a schedule. Change it with Cancel / modify schedule on one of its runs.`;
/** the saved copy of a signed job no longer hashes to what was signed (said by the sign-time check and by a start) */
const COPY_CHANGED = 'The saved copy of this job no longer matches what was signed. Sign the schedule again with the Sign schedule button.';
/** what a job's Schedule choices do not offer it (ITEM33-BUILD 2026-12-01: a file trigger needs a Rubric job with a Plain Flow; a ticket trigger needs a Tickets flow) */
const CARD_TRIGGERS = 'This job is not offered that way to start. Starting when a file arrives needs Check type Rubric and Flow Plain; starting on a new ticket needs the Tickets MCP flow.';
/** the repo backstop: a file trigger on a job whose first Inputs line is a repo (said at the sign-time checks of both cards) */
const REPO_FILE_TRIGGER = 'A job that works on a repo cannot start when a file arrives. Only a job on your own files can.';
/** a monthly limit that cannot be read is never guessed @param {unknown} message the config error's own words @returns {string} */
const monthlyConfigWords = (message) => `${message} \u2014 refusing rather than guess the monthly limit`;
/** what one field's red says after the field, said for the reasons that name nothing more than the reason (shapewords' `plainShapeItem` writes them; {@link shapeItemOfPlain} reads them back) */
const SHAPE_REASON_WORDS = Object.freeze({
  missing: 'is missing', 'wrong-type': 'is not the kind of value the job asks for', 'not-one-of': 'is not one of the allowed values', 'wrong-value': 'does not have the value the job asks for',
  under: 'is below the lowest value allowed', over: 'is above the highest value allowed', 'not-a-list': 'is not a list', unreadable: 'could not be read', duplicate: 'repeats an earlier entry',
  'bad-number': 'is not a number as written', 'bad-money': 'is not a money amount as written', 'bad-date': 'is not a date as written', 'bad-time': 'is not a time as written', 'bad-url': 'is not a web address as written',
  'not-in-input': 'is not written on any line of the input',
});
/** the kind of value a not-a-list gap's measured value is, in a person's words (bareguard's `type:<kind>`); any other measured value is printed as it came */
export const MEASURED_WORDS = Object.freeze({ 'type:string': 'plain text', 'type:number': 'a number', 'type:boolean': 'true or false', 'type:object': 'an object', 'type:null': 'empty' });
/** the measured value of a `not-a-list` gap in a person's words, or `something else` when none came @param {unknown} measured @returns {string} */
export function measuredWords(measured) {
  if (measured === undefined || measured === null) return 'something else';
  return Object.hasOwn(MEASURED_WORDS, String(measured)) ? MEASURED_WORDS[/** @type {keyof typeof MEASURED_WORDS} */ (String(measured))] : String(measured);
}
/** the unit a too-long / too-short red names (`chars` or `words`), in a person's words */
const SHAPE_UNIT_WORDS = Object.freeze({ chars: 'characters', words: 'words' });
/** how each compare op reads, as [when it holds, when it fails]: numbers and money, and dates and times (`is after`, `is before`). ONE table for the check row, the worker's brief and the red */
const COMPARE_WORDS = Object.freeze({
  '=': ['equals', 'does not equal'], '!=': ['differs from', 'is the same as'], '<': ['is less than', 'is not less than'], '<=': ['is at most', 'is not at most'], '>': ['is more than', 'is not more than'], '>=': ['is at least', 'is not at least'],
});
const COMPARE_WHEN_WORDS = Object.freeze({
  ...COMPARE_WORDS, '<': ['is before', 'is not before'], '<=': ['is on or before', 'is not on or before'], '>': ['is after', 'is not after'], '>=': ['is on or after', 'is not on or after'],
});
/** @param {unknown} op @param {unknown} kind the kind of the compared fields @param {boolean} failed @returns {string} one compare op as words (an op this table does not know is printed as it came) */
const compareWords = (op, kind, failed) => {
  const t = /** @type {Record<string, string[]>} */ (kind === 'date' || kind === 'time' ? COMPARE_WHEN_WORDS : COMPARE_WORDS);
  return Object.hasOwn(t, String(op)) ? t[String(op)][failed ? 1 : 0] : failed ? `does not satisfy "${op}" with` : String(op);
};
/** @param {unknown} name @returns {string} a field's name as a person says it: `end_km` is `end km` */
const fieldWords = (name) => String(name).replace(/[_-]+/g, ' ');
/** @param {unknown} list names or values @param {string} last `and` / `or` @param {(x: unknown) => string} [each] @returns {string} `a`, `a and b`, `a, b and c` (a string is kept as it came) */
const listWords = (list, last, each = String) => {
  if (!Array.isArray(list)) return each(list);
  const xs = list.map(each);
  return xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} ${last} ${xs[xs.length - 1]}`;
};
/** how many of a sheet's row numbers a sentence names; the others are counted */
export const ROWS_NAMED = 20;
/** @param {number} count rows not named @returns {string} the last entry of a shortened row list: `99,980 more` */
export const rowsNotNamed = (count) => `${count.toLocaleString('en-US')} more`;
/** @param {unknown} rows a sheet's row numbers; a long list ends with `rowsNotNamed` (src/sheetchecks.js) @returns {{one: boolean, list: string}} one row or more, and `3`, `3 and 5`, `3, 5 and 7` */
const rowsSaid = (rows) => { const xs = [rows].flat(); return { one: xs.length === 1, list: listWords(xs, 'and') }; };
/** @param {Facts} f `from`, `to` @returns {string} ` from row 2 to row 9`, or nothing when the check has no row range */
const rowRangeSaid = (f) => (f.from === undefined ? '' : ` from row ${f.from} to row ${f.to}`);
/** @param {unknown} tolerance a row-math check's signed tolerance @param {unknown} blank what its blank cells do (src/sheetchecks.js `blankCellWords`), or '' @returns {string} a check's bracket, read by the plan card and the report: ` (within 100; a blank Qty counts as 0)`, or nothing */
const checkNotes = (tolerance, blank) => {
  const notes = [...(tolerance === undefined ? [] : [`within ${tolerance}`]), ...(blank ? [blank] : [])];
  return notes.length ? ` (${notes.join('; ')})` : '';
};
/** a close script that no longer hashes to what was signed (said by the run's start, and by the shell when it checks before a close runs) */
const CLOSE_TAMPERED = "A close script's bytes no longer match its signed sha256 — it would run something other than what was approved";
/** the words every claim-count check names its source with ("at least 2 claim(s) are listed under "in""), said once: the gap line and the card's signed check text read the same words */
const CLAIMS_LISTED = 'claim(s) are listed under';
/** @param {string} bound 'at least' or 'at most' @param {unknown} n @param {unknown} source @returns {string} a claim-count check's own text (the signed part text and the card read it) */
export const claimCountText = (bound, n, source) => `${bound} ${n} ${CLAIMS_LISTED} "${source}"`;
/** what a stop before any work says: nothing was run and nothing was spent (the lower-case clause of a longer sentence, and its sentence form) */
const NOTHING_RUN = 'nothing was run and nothing was spent';
const NOTHING_RUN_SENTENCE = `${NOTHING_RUN[0].toUpperCase()}${NOTHING_RUN.slice(1)}.`;
/** the sentence every refusal of a run that cannot be exported as a repo job starts with */
const EXPORT_REPO_ONLY = 'only repo jobs can be exported for now';

/** what a stop of the newest-ticket look says last: the cause is fixed outside, then the job is started again */
const TICKET_NEXT_AGAIN = 'Fix that, then start the job again.';
/** what a stop the person asked for says first (the words the Run tab and the Ended block read) */
const STOPPED_BY_PERSON = "stopped at the person's request";
/** the last sentence of every refusal at a run's start */
const NOT_STARTED = `The run did not start. ${NOTHING_SPENT}`;
/** @param {unknown} s a refusal sentence @returns {boolean} whether it already says the run did not start / nothing was spent (the reader of {@link NOT_STARTED}'s words) */
export const isNotStarted = (s) => /did not start|Nothing spent\.$/.test(String(s));
/** a refusal made at a run's start says, once, that the run did not start and nothing was spent: the sentence as it is when it says so already, else with {@link NOT_STARTED} after `sep`
 * @param {string} s @param {string} [sep] @returns {string} */
export const endNotStarted = (s, sep = ' ') => (isNotStarted(s) ? s : `${s}${sep}${NOT_STARTED}`);
/** a $0 refusal's sentence without its closing "Nothing spent." (a caller whose own words say what was or was not changed)
 * @param {string} s @returns {string} */
export const withoutNotSpent = (s) => s.replace(/\s*Nothing spent\.$/, '');
/** a $0 refusal's sentence as it is when it already ends "Nothing spent.", else with that closing sentence after it (a door that refuses at $0 whatever the words said)
 * @param {string} s @returns {string} */
export const endNothingSpent = (s) => (/Nothing spent\.$/.test(s) ? s : `${s} ${NOTHING_SPENT}`);
/** a row's reason without its "code could not build a legal check from it: " lead (the Audit's one-line sentence about a suggestion that was not built says the reason alone)
 * @param {string} s @returns {string} */
export const withoutBuildPrefix = (s) => (s.startsWith(BUILD_PREFIX) ? s.slice(BUILD_PREFIX.length) : s);

/** what a row says before the reason code could not build a legal check from it (row `block-reason/legal-check-not-built`); {@link withoutBuildPrefix} reads it back */
const BUILD_PREFIX = 'code could not build a legal check from it: ';

/** the middle of the close's gap line for a files-changed stage that found files outside its allowed folders (row `files-changed/outside`); {@link outsideFilesOf} reads the same words back */
const OUTSIDE_WORDS = ' changed file(s) lie outside ';

/** the sentences said by more than one place (a source file, a repo input line, a rubric input line): one wording each, the rows only add where the sentence is said */
const WORDS = {
  symlink: (/** @type {unknown} */ p) => `${p} is a link to another file or folder. bareloop won't follow links. Use the real path instead.`,
  envFile: (/** @type {unknown} */ p) => `${p} is an environment file (it can hold secrets). bareloop never reads those, whatever is in them. Use a different file.`,
  tooBig: (/** @type {unknown} */ p, /** @type {unknown} */ size, /** @type {unknown} */ max) => `${p} is ${size} MB, more than the ${max} MB a run can read in full. Use a smaller file.`,
  notText: (/** @type {unknown} */ p) => `${p} is not a plain text file. bareloop reads text files only for now (not PDF or Word). Convert it to text, then try again.`,
  missing: (/** @type {unknown} */ p) => `${p} does not exist or cannot be read. Check the path and try again.`,
  pageSecret: (/** @type {unknown} */ url, /** @type {unknown} */ names) => `the page at ${url} carries a known secret shape (${names}) - refused, secrets never enter a job.`,
  readNewCommit: (/** @type {unknown} */ dir) => `bareloop could not read the commit it just made in ${dir}. Check that git works there and try again.`,
};
/** what a rule the page cannot show is called, where `where` is ' on the page' or '' */
const CANT_CHECK = (/** @type {unknown} */ where) => `I can't check this${where}`;
/** what a pick-a-number answer that is none of the choices says first @param {unknown} choice @returns {string} */
const notAChoice = (choice) => `${JSON.stringify(choice)} is not one of the choices.`;
/** what a refusal of a remote MCP server says (a Settings check and every run reader say it the same way) @param {unknown} server @returns {string} */
const remoteServer = (server) => `${server} is a remote server, not supported yet`;
/** what the panel answers (403) when a call fails its guard: the reason with "refused \u2014" before it (the page reads the same line to know its token is dead)
 * @param {string} reason one of the `guard` rows @returns {string} */
export const guardRefusedLine = (reason) => `refused \u2014 ${reason}`;
/** what the page says after "Could not reach the panel", by what was or was not done: the panel answered nothing */
const NOTHING_SENT = 'Nothing was sent.';
const NOTHING_CONFIRMED = 'Nothing is confirmed.';
/**
 * The panel page's own sentences as one JSON object the server writes into the page where it reads `__BARELOOP_PAGE_WORDS__` (the same way it writes the port): no sentence is typed in the page.
 * @returns {string} JSON (`<` escaped so it can sit in a script)
 */
export function pageWordsJson() {
  const noReply = refusalWords('page', 'no-reply', {});
  const words = {
    noReply,
    noReplySigned: endNothingSigned(noReply),
    noReplyChanged: endNothingChanged(noReply),
    noReplySent: `${noReply} ${NOTHING_SENT}`,
    noReplyStarted: endNothingStarted(noReply),
    noReplyUnsure: `${noReply} ${NOTHING_CONFIRMED}`,
    refusedNoReason: refusalWords('page', 'refused-no-reason', {}),
    restarted: refusalWords('page', 'restarted', {}),
    staleTokenRefusal: guardRefusedLine(refusalWords('guard', 'token', {})),
    readProviders: refusalWords('page', 'could-not-read', { what: 'providers' }),
    readMcp: refusalWords('page', 'could-not-read', { what: 'MCP list' }),
    readModels: refusalWords('page', 'could-not-read', { what: 'models' }),
    readJobs: refusalWords('page', 'could-not-read', { what: 'job list' }),
    readSpend: refusalWords('page', 'could-not-read', { what: 'spend' }),
    readModelsRetry: refusalWords('page', 'models-retry', {}),
    couldNotOpenFolder: refusalWords('page', 'could-not-open-folder', {}),
    clearCardFirst: refusalWords('page', 'clear-card-first', {}),
    notDrafted: refusalWords('page', 'not-drafted', {}),
    rerunNeedsWords: refusalWords('run-route', 'rerun-words', {}),
    settingsCannot: refusalWords('settings-refused', 'no-such-route', {}),
  };
  return JSON.stringify(words).replace(/</g, '\\u003c');
}
/** a list fact said as words: the items joined by `sep` (a single value says itself) */
const joined = (/** @type {unknown} */ list, /** @type {string} */ sep) => (Array.isArray(list) ? list.join(sep) : String(list));
/** the end of the red for an item whose `file` is not a tracked file */
const NAME_A_FILE = 'write the path of one tracked file as the repo lists it, for example src/example.js';
/** the start of a repo-job Inputs refusal, and the frame of a rubric-job Inputs refusal */
const inputsAt = (/** @type {Facts} */ f) => `Inputs, line ${f.line}: `;
const rubricAt = (/** @type {Facts} */ f, /** @type {string} */ s) => `line ${f.line}: ${s} Nothing spent.`;

/** the answer words a Destination question ends with (said once, here; the panel's question box cuts them off and has the buttons instead) */
export const DEST_ANSWER = ' Type yes to set it, or no to keep it as it is.';
/** the answer words of the closed question about a line that names no file (the panel's box shows the question without them and has the button and the box instead) */
export const DEST_ANSWER_APPROVE = ' Approve the folders above, or type a folder.';

/**
 * The four stops of one paid pointing call (`src/destpoint.js`, `noteask.js`, `reviewpick.js`): said the same way for each,
 * only the name of the call and "was not made" / "was not asked" differ. The spend-cap words are the shared {@link SPEND_CAP}.
 * @param {string} key @param {string} subject @param {string} notDone @returns {Record<string, (f: Facts) => string>}
 */
const callStops = (key, subject, notDone) => ({
  [`${key}/spend-cap`]: () => `${subject} ${notDone}: ${SPEND_CAP}`,
  [`${key}/call-failed`]: (f) => `${subject} call failed: ${f.error}`,
  [`${key}/cut-off`]: () => `${subject} answer was cut off`,
  [`${key}/unreadable-twice`]: () => `${subject} answer was not readable twice`,
});

/**
 * The three stops of one paid "look" call (`src/sheetlook.js`, `src/shapelook.js`): the cap was spent, spend could not be priced, the call failed.
 * @param {string} key @param {string} subject @returns {Record<string, (f: Facts) => string>}
 */
const lookStops = (key, subject) => ({
  [`${key}/spend-cap`]: (f) => `the AI's look at ${subject} was not made: the $${f.ceilingUsd} cap was already spent`,
  [`${key}/unpriced`]: () => `the AI's look at ${subject} was not made: spend could not be priced, so the cap could not be enforced`,
  [`${key}/call-failed`]: (f) => `the call about ${subject} failed: ${f.error}`,
});

/**
 * code, or code/why, to the sentence. A row reads ONLY the facts its site passes; the raw error
 * of a failed call goes in `facts.details` and is added after the sentence by {@link refusalWords}.
 * @type {Record<string, (f: Facts) => string>}
 */
export const REFUSAL_WORDS = {
  // a paid structured call (src/ask.js askStructured) that gave no answer: why it gave none
  'ask-failed/spend-cap': () => SPEND_CAP,
  'ask-failed/unreadable': () => 'the answer could not be read',
  'ask-failed/raw': (f) => String(f.text),
  // the Destination pointing call (src/destpoint.js): its stops, and the two questions code words from its facts
  ...callStops('folder-check', 'the folder check', 'was not made'),
  // the note question (src/noteask.js)
  ...callStops('note-question', 'the note question', 'was not asked'),
  // the review question (src/reviewpick.js), and the ask a new job with no ~ rule gets
  ...callStops('review-question', 'the review question', 'was not asked'),
  'needs-rule': () => 'Add at least one rule (~) for this job \u2014 for example what the result must include, or what must stay true.',
  'dest-fence-question': (f) => `No line of the job names a file, and Destination ${f.destination} holds none of the code or tests (${f.entries}). Set Destination to ${f.entries}, or type a folder.${DEST_ANSWER_APPROVE}`,
  'dest-point-question': (f) => `Line ${f.line} needs ${f.file} changed, but Destination is ${f.destination}, so the job could not change it. Set Destination to ${f.folder}?${DEST_ANSWER}`,
  'source-git-failed/setup': (f) => `bareloop could not set up git in ${f.dir}. Check that git works there and try again.`,
  'source-git-failed/setup-silent': (f) => `bareloop could not set up git in ${f.dir}. Check that git works there and try again. (details: git gave no answer)`,
  'source-symlink/in-folder': (f) => `${f.path} is a link to another file or folder. bareloop won't follow links. Replace the link with the real file, or remove it, then try again.`,
  'source-nested-repo/repo': (f) => `${f.path} is a git repo inside your source. bareloop can't copy a repo inside a repo. Move it out of the source, or remove it, then try again.`,
  'source-env-file/copy': (f) => `${f.path} is an environment file (it can hold secrets). bareloop never copies those, whatever is in them. Remove it from the source, then try again.`,
  'source-file-oversize/files': (f) => `${f.count} file(s) are bigger than ${f.maxMb} MB, more than a run can read in full: ${f.list}. Remove them from the source, or use smaller files.`,
  'source-not-text/files': (f) => `${f.count} file(s) are not plain text: ${f.list}. bareloop reads text files only for now (not PDF or Word). Convert them to text, or remove them, then try again.`,
  'source-git-failed/list': (f) => `bareloop could not list the files in ${f.dir}. Check that git works there and try again.`,
  'source-nested-repo/submodule': (f) => `${f.path} is a git repo inside your source (a submodule). bareloop can't copy a repo inside a repo. Remove it from the source, then try again.`,
  'source-unreadable/link': (f) => `${f.path} is a link and bareloop could not read it. Replace the link with the real file, or remove it, then try again.`,
  'source-symlink/outside-root': (f) => `${f.path} is a link to a file outside ${f.dir}. bareloop won't follow it. Replace the link with the real file, or remove it, then try again.`,
  'source-fetch-timeout': (f) => `${f.url} did not answer within ${f.timeoutMs} ms. bareloop did not use a partial or saved copy. Check the address and try again later.`,
  'source-fetch-failed/error': (f) => `${f.url} could not be fetched. Check the address and your connection, then try again.`,
  'source-fetch-failed/status': (f) => `${f.url} answered with an error: ${f.status} ${f.statusText}. Check that the address opens in a browser, then try again.`,
  'source-not-text/page': (f) => `${f.url} is not a text page (it says it is "${f.contentType}"). bareloop reads text, JSON or XML pages only. Use a link to one of those.`,
  'source-fetch-failed/empty': (f) => `${f.url} answered with an empty page. Check that the address shows something, then try again.`,
  'source-fetch-oversize': (f) => `${f.url} is bigger than ${f.maxMb} MB, so bareloop got only part of it and won't guess the rest. Use a smaller page.`,
  'into-exists': (f) => `${f.path} already exists. bareloop needs a fresh, empty place to work. Remove it or pick another name, then try again.`,
  'destination-invalid/empty-path': (f) => `The destination is empty. Type the path of the file or folder the job may write to.`,
  'source-unreadable/bad-address': (f) => `${f.source} is not a valid web address. Check it and try again.`,
  'source-unreadable/login-in-link': (f) => `The link has a user name and password in it. bareloop never fetches with those. Remove them from the link, then try again.`,
  'source-unreadable/secret-in-link': (f) => `The link contains something that looks like a secret key. bareloop never copies secrets. Remove it from the link, then try again.`,
  'source-unreadable/secret-in-redirect': (f) => `The page sent bareloop on to a link that contains something that looks like a secret key. bareloop never copies secrets, so it stopped. Use a link without it.`,
  'source-env-file/page': (f) => `${f.url} is an environment file (it can hold secrets). bareloop never reads those. Use a different page.`,
  'source-unreadable/missing': (f) => WORDS.missing(f.source),
  'source-symlink/source': (f) => WORDS.symlink(f.source),
  'source-is-linked-worktree': (f) => `${f.dir}/.git is a file, not a folder, so this is a linked git worktree or a submodule. bareloop can't work from it safely. Point Source at the main copy of the repo instead.`,
  'source-untracked-in-repo': (f) => `${f.source} is inside the git repo at ${f.repo}, but git does not track anything in it, so a repo job would not see its files — commit the files, or point Source at a folder outside the repo`,
  'source-env-file/file': (f) => WORDS.envFile(f.source),
  'source-file-oversize/file': (f) => WORDS.tooBig(f.source, f.sizeMb, f.maxMb),
  'source-not-text/file': (f) => WORDS.notText(f.source),
  'source-unreadable/unknown-kind': (f) => `${f.source} is not a file, a folder or a web address (http or https). Check what you typed.`,
  'source-carries-secret': (f) => `${f.count} file(s) contain something that looks like a secret key, so bareloop copied nothing: ${f.list}. Remove the secret from those files, then try again.`,
  'source-worktree-failed': (f) => `bareloop could not make a separate working copy of the repo in ${f.repo}. The repo needs at least one commit. Check that and try again.`,
  'source-git-failed/read-commit': (f) => `bareloop could not read the current commit in ${f.dir}. Check that git works there and try again.`,
  'source-changed-after-scan': (f) => `${f.path} changed while bareloop was checking it for secrets. bareloop stopped rather than copy a file it did not check. Try again once nothing is changing it.`,
  'source-git-failed/start': (f) => `bareloop could not start its private copy in ${f.dir}. Check that git works there and try again.`,
  'source-git-failed/add': (f) => `bareloop could not add the files to its private copy in ${f.dir}. Check that git works there and try again.`,
  'source-git-failed/save': (f) => `bareloop could not save its private copy in ${f.dir}. Check that git works there and try again.`,
  'source-git-failed/read-new-commit': (f) => WORDS.readNewCommit(f.dir),
  'source-git-failed/list-copy': (f) => `bareloop could not list the files in its private copy in ${f.dir}. Check that git works there and try again.`,
  'source-seed-incomplete': (f) => `${f.count} file(s) did not make it into bareloop's private copy of the source: ${f.list}. Nothing was run. Try again; if it repeats, check that git works.`,
  'destination-exists/every-name': (f) => `${f.destination} already has a file for every name bareloop tries today (up to -${f.maxSameDay}). bareloop never overwrites your files. Move or rename some of them, then try again.`,
  'destination-invalid/empty-folder': (f) => `The destination is empty. Type the full path of a folder, starting with /.`,
  'destination-not-absolute': (f) => `${f.destination} is not a full path. Type the full path of a folder, starting with /.`,
  'destination-contained': (f) => `${f.destination} is inside ${f.into}, where bareloop keeps this run's own working files. Pick a folder outside it.`,
  'destination-not-directory/file': (f) => `${f.destination} is a file, not a folder. Type the path of a folder; bareloop puts the result file inside it.`,
  'destination-not-writable': (f) => `${f.destination} exists but bareloop cannot write to it. Fix its permissions or pick another folder.`,
  'destination-parent-missing/missing': (f) => `${f.path} does not exist. Create it first, or pick a destination whose parent folder exists.`,
  'destination-parent-missing/not-folder': (f) => `${f.path} is not a folder. Pick a destination inside a real folder.`,
  'destination-parent-unwritable': (f) => `${f.path} exists but bareloop cannot write to it. Fix its permissions or pick another folder.`,
  'destination-exists/taken': (f) => `${f.path} already exists. bareloop never overwrites your files. Move or rename it, then try again.`,
  'destination-write-failed/copy': (f) => `bareloop could not copy the result to ${f.path}. Check that the folder can be written to and has room, then try again.`,
  'destination-write-failed/report': (f) => `bareloop could not save the report at ${f.path}. Check that the folder can be written to and has room, then try again.`,
  'destination-output-missing/none': (f) => `The run made no output: there is no non-empty file under ${f.path}. Check what the job was meant to write.`,
  'destination-output-missing/unreadable': (f) => `bareloop could not read the report it prepared at ${f.path}. Try again.`,
  'destination-invalid/review-empty': (f) => `The review has no Destination. Type the folder inside the repo where the report should go, like docs/.`,
  'destination-not-in-repo/absolute': (f) => `${f.path} is not a path inside the repo. A review's report goes in a folder inside the repo, like docs/.`,
  'destination-not-in-repo/outside': (f) => `${f.path} goes outside the repo. A review's report goes in a folder inside the repo, like docs/.`,
  'destination-not-in-repo/reserved': (f) => `${f.path} is a place bareloop keeps for its own use (${f.first}/). Pick a folder of your own, like docs/.`,
  'destination-not-in-repo/link': (f) => `${f.path} reaches outside the repo through a link. A review's report must stay inside the repo. Pick a folder with no link in it.`,
  'destination-not-directory/review-file': (f) => `${f.path} is a file. For a review, Destination is the folder the report goes into, like docs/.`,
  'source-manifest-unreadable': (f) => `bareloop could not read its saved source record ${f.path}. Check that the file can be read, then try again.`,
  'source-manifest-invalid/not-json': (f) => `bareloop's saved source record ${f.path} is damaged (it is not valid JSON). Start the job again.`,
  'source-manifest-invalid/not-object': (f) => `bareloop's saved source record ${f.path} is damaged (it is not a JSON object). Start the job again.`,
  // the repo-job Inputs lines (src/source.js proveInputFiles): each refusal names the line
  'inputs-check/repo-required': () => 'Inputs, line 1: the repo is required',
  'inputs-check/repo-relative': (f) => `${inputsAt(f)}the repo must be an absolute path, like /home/me/myrepo`,
  'inputs-check/repo-missing': (f) => `${inputsAt(f)}${f.repo} does not exist`,
  'inputs-check/repo-not-folder': (f) => `${inputsAt(f)}${f.repo} is not a folder \u2014 line 1 is the repo`,
  'inputs-check/repo-not-in-git': (f) => `${inputsAt(f)}${f.repo} is not inside a git repo, so the other inputs cannot be checked`,
  'inputs-check/second-ticket': (f) => `${inputsAt(f)}only one ticket address per job - a second issues or pulls address is not read`,
  'inputs-check/ticket': (f) => `${inputsAt(f)}${f.error}`,
  'inputs-check/outside-repo': (f) => `${inputsAt(f)}only files inside the repo for now`,
  'inputs-check/not-in-repo': (f) => `${inputsAt(f)}${f.value} does not exist in the repo`,
  'inputs-check/symlink': (f) => `${inputsAt(f)}${WORDS.symlink(f.value)}`,
  'inputs-check/untracked': (f) => `${inputsAt(f)}${f.value} is not tracked by git \u2014 a repo job only sees tracked files; commit it first`,
  'inputs-check/env-file': (f) => `${inputsAt(f)}${WORDS.envFile(f.value)}`,
  'inputs-check/oversize': (f) => `${inputsAt(f)}${WORDS.tooBig(f.value, f.sizeMb, f.maxMb)}`,
  'inputs-check/not-text': (f) => `${inputsAt(f)}${WORDS.notText(f.value)}`,
  // the rubric-job Inputs lines (src/source.js proveRubricInputs): the code is the row's own, every one ends "Nothing spent."
  'inputs-missing': () => 'Inputs is required. Nothing spent.',
  'web-input': (f) => rubricAt(f, 'a search, or an address that is not http or https, is not an input yet.'),
  'label-repeat': (f) => rubricAt(f, `the label "${f.label}" is already used by an earlier line.`),
  'input-url-unreadable': (f) => rubricAt(f, `${f.error}.`),
  'input-url-secret': (f) => rubricAt(f, WORDS.pageSecret(f.url, f.names)),
  'input-not-absolute': (f) => rubricAt(f, `${f.value} must be the full path of a file, like /home/me/notes.md.`),
  'input-missing': (f) => rubricAt(f, WORDS.missing(f.path)),
  'input-symlink': (f) => rubricAt(f, WORDS.symlink(f.path)),
  'input-not-file': (f) => rubricAt(f, `${f.path} is not a file \u2014 each input line is one file.`),
  'input-env-file': (f) => rubricAt(f, WORDS.envFile(f.path)),
  'input-oversize': (f) => rubricAt(f, WORDS.tooBig(f.path, f.sizeMb, f.maxMb)),
  'input-not-text': (f) => rubricAt(f, WORDS.notText(f.path)),
  // the run start's fresh copy of the web inputs (src/source.js refreezeUrlInputs) and of the files the run wrote (commitFrozenFiles)
  'run-start-input/no-ticket-list': () => `This job reads a ticket, but none of its Inputs (after the repo) is the issues or pulls page of a GitHub repository (owner/repo/issues or owner/repo/pulls). ${NOT_STARTED}`,
  'run-start-input/many-ticket-lists': () => `This job reads one ticket, but more than one of its Inputs is a GitHub issues or pulls address. ${NOT_STARTED}`,
  'run-start-input/failed': (f) => `Input "${f.label}": ${f.error}. ${NOT_STARTED}`,
  'run-start-input/secret': (f) => `Input "${f.label}": ${WORDS.pageSecret(f.url, f.names)} ${NOT_STARTED}`,
  'run-start-input/stage': (f) => `the fresh page copy could not be staged: ${f.err}. ${NOT_STARTED}`,
  'run-start-input/commit': (f) => `the fresh page copy could not be committed: ${f.err}. ${NOT_STARTED}`,
  'run-start-input/read-commit': (f) => `${WORDS.readNewCommit(f.dir)} (details: ${f.err}) ${NOT_STARTED}`,
  'run-start-files/stage': (f) => `the files written at the run's start could not be staged: ${f.err}`,
  'run-start-files/commit': (f) => `the files written at the run's start could not be committed: ${f.err}`,
  // the copy has no installed packages (src/source.js missingDependencies), and the stop for a job on a source that is not a code project
  'deps-missing': (f) => `${f.rel === '' ? 'package.json' : `${f.rel}/package.json`} lists dependencies but the copy has no node_modules`,
  'not-a-repo/file': () => 'This file is inside a git repo, and Deterministic is picked: that needs the repo folder as Source. If you meant Rubric, pick Rubric and Revise. Nothing spent.',
  'not-a-repo/folder': () => "Source is a plain folder, not a code project (no git repo found). bareloop can't check this kind of job yet. Nothing spent.",
  'not-a-repo/other': () => "Source is not a code project (no git repo found). bareloop can't check this kind of job yet. Nothing spent.",
  // a sheet check in a run (src/sheetrun.js); the last sentence of a run-start refusal is NOT_STARTED
  'sheet-run/not-started': () => NOT_STARTED,
  'sheet-run/commit-failed': (f) => `${f.error}. ${NOT_STARTED}`,
  'sheet-run/no-record': () => 'This job reads a sheet, but the run has no record of its inputs.',
  'sheet-run/no-input': (f) => `The job reads the sheet "${f.role}", but it has no input with that label.`,
  'sheet-run/unreadable': (f) => `Input "${f.role}" (${f.rel}) could not be read: ${f.message}.`,
  'sheet-run/not-a-table': (f) => `Input "${f.role}": the sheet cannot be read as a table (a row with more or fewer cells than the header, or a repeated column name); fix the sheet.`,
  'sheet-run/step-no-input': (f) => `the step reads the sheet "${f.role}", but the source record has no input with that label`,
  'sheet-run/no-fingerprint': (f) => `input "${f.role}": this run recorded no table fingerprint for it at its start`,
  // shared by the sheet and rubric closes (src/sheetrun.js, src/rubricstep.js, src/kinds.js)
  'input-changed': (f) => `input "${f.label}" (${f.rel}) has changed since the run started. Start a new run to use the changed input.`,
  'source-record/unreadable': (f) => `the source record could not be read: ${f.message}`,
  'input/unreadable-in-run': (f) => `input "${f.role}" (${f.rel}) could not be read: ${f.message}`,
  // the AI's answer about a page, a sheet or the shape of an answer was not readable twice (src/pagemap.js, src/sheetlook.js, src/shapelook.js); no Resume: a draft is not a run
  'map-unreadable': (f) => `The AI's answer about ${f.subject} was not readable twice. ${NOTHING_SIGNED}`,
  // the asks code makes about a ~ rule the page cannot check, and the stop when there are too many (src/pagemap.js)
  'look-ask/cant-check': (f) => `Your line ${f.line} says "${f.rule}". ${CANT_CHECK(f.where)}. Drop it?`,
  'look-asks/too-many': (f) => `Your job has ${f.count} rules I can't check or had to guess. Please rewrite it so each one says what to look for. My readings: ${f.list}.`,
  'look-asks/item-reading': (f) => `line ${f.line} "${f.rule}" → ${f.reading}`,
  'look-asks/item-cant': (f) => `line ${f.line} "${f.rule}" → ${CANT_CHECK(f.where)}`,
  // the AI's look at a sheet (src/sheetlook.js) and at the shape of an answer (src/shapelook.js): same three stops
  ...lookStops('sheet-look', 'the sheet'),
  ...lookStops('shape-look', 'the shape of the answer'),
  ...lookStops('page-look', 'the page'),
  // where a repo review's quotes are checked (src/repocite.js namedFilesText): the plain-words reds
  'repo-cite/no-diff': (f) => `item ${f.item}: "file" names no per-file diff of this review ("${f.shown}"); name ${f.diffDir}/<path>.diff of a file listed in ${f.diffDir}/files.txt, or a tracked file of the repo`,
  'repo-cite/no-file': (f) => `item ${f.item}: "file" names no file of the repo ("${f.shown}"); ${NAME_A_FILE}`,
  'repo-cite/no-file-empty': (f) => `item ${f.item}: "file" names no file of the repo (it is empty); ${NAME_A_FILE}`,
  'repo-cite/not-regular': (f) => `"${f.path}" is not a regular file (a link or a folder), so its quotes cannot be checked`,
  'repo-cite/not-there': (f) => `"${f.path}" is listed by the repo but is not there to read, so its quotes cannot be checked`,
  'repo-cite/too-big': (f) => `the files the items name are ${f.sizeMb} MB together, over the ${f.maxMb} MB the quote check can read; name fewer or smaller files`,
  // a code job whose repository is in a language the catalogue has no data for (src/detectlang.js): the refusal and its two options
  'language-unsupported/detail': (f) => `We can't run this kind of job yet. ${f.manifest === undefined ? '' : `The nearest project file is ${f.manifest}, which names "${f.language}" as this repository's language. `}The catalogue can measure one genre (${f.genre}: a type checker stops complaining without breaking the tests) in ${joined(f.languages, ' and ')}, and "${f.language}" has no guard battery \u2014 a genre with no battery must refuse rather than author a close without the guards it cannot supply.`,
  'language-unsupported/no-data': (f) => `no ${f.genre} genre data for language "${f.language}" \u2014 one of ${joined(f.languages, ', ')}`,
  'language-unsupported/wait': (f) => `wait for a later build to add ${f.language} (PRD item 33 M3b)`,
  'language-unsupported/restate': (f) => `restate the job for ${joined(f.languages, ' or ')}, the languages this catalogue currently measures`,
  // a kill left processes running (src/shell.js survivorsText): who, and the one command that stops them
  'processes-left': (f) => `Some test processes did not stop: pid ${joined(f.pids, ', ')}. To stop them: kill ${joined(f.pids, ' ')}`,
  // the stops of the close's own instrument (src/shell.js sh(), src/kinds.js): what a person reads in the replay report and in the goal-not-met line. The marker is part of the words, written here only.
  'instrument/stopped': (f) => `${INSTRUMENT}"${f.cmd}" was stopped before it finished`,
  'instrument/not-finished': (f) => `${INSTRUMENT}"${f.cmd}" did not finish inside ${f.timeoutMs}ms`,
  'instrument/too-much-output': (f) => `${INSTRUMENT}"${f.cmd}" output was bigger than ${Number(f.maxBuffer) >= 1048576 ? `${Number(f.maxBuffer) / 1048576} MB` : `${f.maxBuffer} bytes`}, so it was cut off and any number read from it is unknown, not zero`,
  'instrument/not-run': (f) => `${INSTRUMENT}"${f.argv}" could not be run (${f.cause})`,
  'instrument/null-exit': (f) => `${INSTRUMENT}"${f.cmd}" returned a null exit code (killed by ${f.signal ?? 'an unknown signal'})`,
  'instrument/unreadable-output': (f) => `${INSTRUMENT}"${f.cmd}" produced unreadable output`,
  'instrument/head-unreadable': (f) => `${INSTRUMENT}could not read HEAD in ${f.workdir}: ${String(f.err).trim()}`,
  'instrument/head-not-sha': (f) => `${INSTRUMENT}git rev-parse HEAD in ${f.workdir} did not return a commit sha`,
  'instrument/ls-tree-failed': (f) => `${INSTRUMENT}git ls-tree -r ${f.seedRef} failed in ${f.workdir}: ${String(f.err).trim()}`,
  'instrument/seed-missing': (f) => `${INSTRUMENT}the starting copy of the work ("${f.seedRef}") is missing from ${f.workdir}, so bareloop cannot compare against it. Start a new run`,
  'instrument/diff-failed': (f) => `${INSTRUMENT}git diff against "${f.seedRef}" failed: ${String(f.err).trim()}`,
  'instrument/untracked-failed': (f) => `${INSTRUMENT}git ls-files --others failed: ${String(f.err).trim()}`,
  'instrument/file-unreadable': (f) => `${INSTRUMENT}${f.rel} could not be read: ${f.message}`,
  'instrument/file-diff-failed': (f) => `${INSTRUMENT}git diff -U0 for ${f.rel} failed: ${String(f.err).trim()}`,
  'instrument/anchor-invalid': (f) => `${INSTRUMENT}term ${f.i} region anchor /${f.anchor}/ is not a valid regex: ${f.message}`,
  'instrument/anchor-unmatched': (f) => `${INSTRUMENT}term ${f.i} region anchor /${f.anchor}/ matched nothing — the region the number lives in could not be located`,
  'instrument/anchor-capture-missing': (f) => `${INSTRUMENT}term ${f.i} region anchor matched but capture group ${f.capture} did not participate`,
  'instrument/linematch-invalid': (f) => `${INSTRUMENT}term ${f.i} lineMatch /${f.lineMatch}/ is not a valid regex: ${f.message}`,
  'instrument/capture-missing': (f) => `${INSTRUMENT}term ${f.i} matched but capture group ${f.capture} did not participate — the number is unknown, not zero`,
  'instrument/capture-not-integer': (f) => `${INSTRUMENT}term ${f.i} captured "${f.raw}", which is not an integer`,
  'instrument/first-excluded': (f) => `${INSTRUMENT}term ${f.i} (/${f.lineMatch}/, aggregate "first") matched ${f.dropped} line(s) and the scope filter excluded every one of them — the number was never reported FOR THIS POPULATION, so it is unknown, not zero`,
  'instrument/first-unmatched': (f) => `${INSTRUMENT}term ${f.i} (/${f.lineMatch}/, aggregate "first") matched nothing — the number was never reported, so it is unknown, not zero`,
  'instrument/seed-worktree': (f) => `${INSTRUMENT}could not create a seed worktree at ${f.seedRef}: ${String(f.err).trim()}`,
  'instrument/parser': (f) => `${INSTRUMENT}${f.stage}'s parser does not normalise: ${Array.isArray(f.reds) ? /** @type {{path: string, detail: string}[]} */ (f.reds).map((r) => `${r.path} \u2014 ${r.detail}`).join('; ') : f.reds}`,
  'instrument/crashed-no-terms': (f) => `${INSTRUMENT}"${f.cmd}" exited ${f.code} and its output matched none of the parser's terms — a crashed tool reporting nothing is unknown, not zero (measuring ${f.where})`,
  'instrument/pattern-invalid': (f) => `${INSTRUMENT}pattern "${f.id}" is not a valid regex: ${f.message}`,
  'instrument/stage': (f) => `${INSTRUMENT}stage "${f.stage}": ${f.words}`,
  'instrument/human-unreadable': (f) => `${INSTRUMENT}stage "${f.stage}" was handed a decision it cannot read — ${f.why}`,
  'instrument/human-decision': (f) => `${INSTRUMENT}stage "${f.stage}" was handed a "${f.decision}" decision, which is the signer ending the run and is never a verdict about the tree — the runner consumes it before the close`,
  'instrument/stage-not-object': () => `${INSTRUMENT}a stage must be an object {name, kind, params}`,
  'instrument/kind-unknown': (f) => `${INSTRUMENT}stage "${f.stage}" declares kind "${f.kind}", which this executor does not implement (locked or unknown) — the live kinds are ${joined(f.kinds, ', ')}`,
  'instrument/no-params': (f) => `${INSTRUMENT}stage "${f.stage}" declares no params object`,
  'instrument/threw': (f) => `${INSTRUMENT}stage "${f.stage}" threw: ${f.stack}`,
  // the close trend's reading and the lever it implies (src/trend.js verdict(): shown in the halt readout, the Needs-you question and the Audit)
  'trend/unknown-reading': (f) => `no stage reported a comparable number twice — nothing the instrument can compare, ${f.advanced ? 'though the close did reach a later stage than it had before' : 'so the direction is unknown rather than assumed'}${f.motion === 'unchanged' ? "; the close's output was byte-identical the last 2 times, so the previous attempt moved nothing the close can see" : f.motion === 'changed' ? "; the close's output was still changing between grades, so something moved that the numbers cannot see" : ''}`,
  'trend/unknown-lever': (f) => (f.motion === 'unchanged'
    ? 'a close output that has not changed strongly suggests the goal, not the allowance: revise the goal/spec first (a spec edit, so the new hash needs re-approval)'
    : 'read the last close output before choosing between a top-up and a different goal'),
  'trend/progressing-reading': (f) => `still progressing — ${f.render}`,
  'trend/progressing-lever': () => 'top up budgetUsd and resume; the work was still converging when the money ran out (a spec edit, so the new hash needs re-approval)',
  'trend/flat-reading': (f) => `no stage improved — ${f.render}`,
  'trend/flat-lever': () => 'more money is unlikely to help; revise the goal/spec first (same re-approval)',
  // the run-u readout (src/u-readout.js): the human-review screen, the review door, the three doors, the timing refusal and the resume preview. The gutter labels ("  ask      ") stay at the site; the words are here.
  'readout/tokens-unpriced': (f) => `(${f.count} round${f.count === 1 ? '' : 's'} unpriced/no usage)`,
  'readout/human-review': () => 'HUMAN REVIEW — this run reached the one stage a machine cannot render, and it is waiting on you.',
  'readout/no-question': () => '(the close declared no question — review the result as it stands)',
  'readout/no-stages': () => "no stage results on the checkpoint — nothing here can say what the machine judged, so read the diff below and the run's own spine",
  'readout/stages': () => 'what the machine judged before it stopped, in the order it judged it:',
  'readout/waiting-on-you': () => '← waiting on you',
  'readout/changed-unreadable': (f) => `UNKNOWN — the run could not read its own changed set: ${f.why}`,
  'readout/changed-none': () => 'no changed files recorded on the checkpoint',
  'readout/changed-some': (f) => `${f.count} file(s) this run touched${typeof f.more === 'number' && f.more > 0 ? `, and ${f.more} more not listed` : ''}:`,
  'readout/diff-unavailable': (f) => `line-level diff UNAVAILABLE — ${f.why}`,
  'readout/diff': () => 'the patient AS IT STANDS NOW, against the seed (it can move while a run is paused — that is why accept re-runs the mechanical stages):',
  'readout/diff-truncated': (f) => `… ${f.count} more diff line(s) not shown — read the patient for the rest`,
  'readout/diff-new-files': (f) => `NEW file(s), which have no diff at all: ${joined(f.files, ', ')}`,
  'readout/diff-same': () => '(the tree matches the seed — nothing to show)',
  'readout/review-door': (f) => `REVIEW DOOR — this run's close minted ${String(f.outcome ?? 'a verdict')} and it STANDS. Nothing you do here changes it.`,
  'readout/held': () => 'this is a rubric (soft-green) job, so its green earns NO reuse credit until you accept it, whether or not a judge ran',
  'readout/three-doors': () => 'THREE DOORS — no fourth, and no decision is taken for you: nothing happens without the flag.',
  'readout/timing-red': (f) => `CLOSE-TIMING-RED (door) — stage(s) never finished the timing preflight: ${f.names}. A close stage did not finish its timing test within the time allowed, so the close cannot be given a time limit on this machine. Nothing was run, nothing was recorded, and nothing was spent.`,
  'readout/timing-investigate': () => 'investigate why the stage hangs (infra/network/resource issue)',
  'readout/timing-override': () => 'sign an explicit closeTimeoutMs override once the real duration is known',
  'readout/timing-abandon': () => 'abandon the task',
  'readout/run-door-rerun': () => '"I don\'t like it, go again" — your words become the requirement a FRESH engagement plans against (its own clock, what is left of the signed budget)',
  'readout/run-door-accept': (f) => `${f.held ? "releases this run's reuse credit" : 'confirms it'} — and the close's MECHANICAL stages re-run first, because the tree can move after a run ends`,
  'readout/run-door-pause': (f) => `not now. Nothing runs and nothing is spent; the door keeps for ${f.ttlDays} days and then expires on its own, which is all that "cancel" ever meant`,
  'readout/door-rerun': () => 'your words BECOME the gap the worker fixes from, and the run continues under what is left of the budget',
  'readout/door-accept': () => 'green — minted on FRESH evidence (the mechanical stages re-run first, since the tree may have moved)',
  'readout/door-pause': () => 'not now. Nothing is run and nothing is spent; the checkpoint keeps and this run resumes from the start of its last step whenever you come back',
  'readout/resume-reloaded': () => "the plan is reloaded from that run's own spine: no re-scout, no re-draft",
  'readout/resume-cold-paused': () => 'the human review — no plan was ever accepted: this run reached its human stage at the close PRECHECK, before it drafted anything',
  'readout/resume-cold-paused-note': () => 'an accept re-runs the mechanical stages for no tokens; a rerun starts the plan from the beginning',
  'readout/resume-cold': () => 'the beginning — it halted before a plan was accepted, so nothing paid is re-payable',
  'readout/resume-paused': (f) => `the human review — all ${f.total} step(s) finished and are SKIPPED; the close reached its human stage, and it re-runs for no tokens (what your answer costs after that is the door you pick)`,
  'readout/resume-close': (f) => `the close and its fix loop — all ${f.total} step(s) are done and are SKIPPED; the close re-runs for no tokens`,
  'readout/resume-before-close': (f) => `the close — all ${f.total} step(s) finished and are SKIPPED, and the run stopped before the close rendered; it runs next, for no tokens`,
  'readout/resume-step': (f) => `step ${f.at} of ${f.total} ${JSON.stringify(f.id)} — ${f.done} already finished and SKIPPED, not re-paid`,
  // the details of a plan's reds (src/plan.js validatePlan): the drafter reads them to redraft, and a person reads them in the refused-plan stop and the replay report
  'plan/job-invalid': () => 'a plan validates only against a validateJob-green plan shape spec (goal/verdictType/close) — validate the job first',
  'plan/not-object': () => 'plan must be a JSON object',
  'plan/unknown-top-field': () => 'the plan vocabulary is steps only — the arbiter (close/budget/fence/checks) is signed, never planned',
  'plan/schema': (f) => `expected "plan-v1", got ${JSON.stringify(f.got)}`,
  'plan/steps-missing': () => 'non-empty ordered array — v1 executes strictly sequentially, array order is the order',
  'plan/steps-too-many': (f) => `max ${f.max} steps — per-step rounds bound the spend, the step count bounds the claim on the wallet`,
  'plan/step-not-object': () => 'step must be an object',
  'plan/step-field-depends-on': () => 'no dependsOn in v1 — strictly sequential, array order is the order (an inert knob is a fake contrast lever)',
  'plan/step-field-unknown': () => 'not a step field — the arbiter is inexpressible here',
  'plan/id-slug': () => 'kebab-case slug',
  'plan/action-missing': () => "the step's task text — a step without one is an unaimed worker",
  'plan/tools-missing': () => 'every step declares its grant — the narrowed menu is the step boundary',
  'plan/tools-invalid': (f) => `non-empty list of different tools, all taken from the tools this job was signed with: [${joined(f.signed, ', ')}]`,
  'plan/tools-unknown': (f) => `unknown tool(s) ${joined(f.unknown, ', ')} — menu: ${joined(f.menu, '|')}`,
  'plan/tool-locked': (f) => `"${f.tool}" is locked at every layer — a worker that can run commands can run its own close`,
  'plan/tool-not-signed': (f) => `"${f.tool}" is not in the tools this job was signed with: [${joined(f.signed, ', ')}]. A plan may use fewer of them, never more`,
  'plan/read-blind': (f) => `a step granting "read" must also grant ${joined(f.pair, ' and ')} — reads are capped at ${f.cap} bytes and the rest of a big file is reachable only through the retrieval verbs; a capped worker without them is blind to it${(Array.isArray(f.short) ? f.short.length > 0 : Boolean(f.short)) ? ` (the tools this job was signed with [${joined(f.signed, ', ')}] do not include ${joined(f.short, '/')}, so this plan cannot follow the rule: sign the job with them, or turn the read limit off)` : ''}`,
  'plan/mcp-tools-invalid': (f) => `non-empty unique list of tool names${f.signed ? ` from [${joined(f.signed, ', ')}], like ${f.example}` : ''}`,
  'plan/mcp-none': () => 'this job signed no MCP server, so a step has no MCP tool to call — drop "mcpTools"',
  'plan/mcp-tool-not-signed': (f) => `"${f.tool}" is not one of the job's signed tools for server "${f.server}" [${joined(f.signed, ', ')}] — a step may narrow to a subset, never reach beyond it, like ${f.example}`,
  'plan/rounds': (f) => `integer 1..${f.max} — the step bound is the Gate's maxTurns, it may tighten the shell cap, never exceed it`,
  'plan/model': (f) => `menu: ${joined(f.models, '|')} — the tier menu is signed; the agent picks a tier, never names a model`,
  'plan/attempts': () => 'integer >= 1 — the field is accepted for stored-plan compatibility and bounds nothing (the step ladder governs iterations)',
  'plan/scope-menu': (f) => `menu: [${joined(f.menu, ', ')}] — a per-step write scope narrows the fence from the same menu tree-changed uses`,
  'plan/target-missing': () => 'a write-granted step declares its deliverable path (v1.18) — an untargeted write step is unattributable',
  'plan/path-relative': () => 'a relative path inside the run dir — no absolute paths, no ".." segments',
  'plan/outside-fence': (f) => `"${f.path}" is outside the signed fence [${joined(f.fence, ', ')}]`,
  'plan/target-outside-step-scope': (f) => `"${f.target}" is inside the signed fence but outside this step's own scope "${f.scope}" — the step's gate is built from that narrowed prefix, so every write to this target would be denied`,
  'plan/mcp-unused': (f) => `this is an MCP job (server "${f.server}") and no step calls one of its tools [${joined(f.tools, ', ')}] — give at least one step ${f.example}`,
  'plan/check-shed': (f) => `the predecessor plan carried check-passes(${joined(f.dropped, ', ')}) and this redraft drops ${Array.isArray(f.dropped) && f.dropped.length === 1 ? 'it' : 'them'} — a replan may move a check, never shed it (the remaining exits verify form only, so a shed green would be unearned)`,
  'plan/exit-missing': (f) => `non-empty array from the closed menu ${joined(f.types, '|')} — ALL listed exits must pass (AND-only); a step without an exit has no progress gate — ${f.example}`,
  'plan/exit-too-many': (f) => `max ${f.max} exits — AND-only conjunction, bounded (decision 8)`,
  'plan/exit-type': (f) => `menu: ${joined(f.types, '|')} — an exit is declarative data the shell evaluates with its own fixed code, never a command`,
  'plan/exit-field': (f) => `not a ${f.type} field (commands and script bodies land here)`,
  'plan/check-name': () => "the signed check's name",
  'plan/check-unknown': (f) => `"${f.name}" is not an offered close stage — the agent references stages of the operator's close, never authors a ruler; offered: [${joined(f.offered, ', ') || 'none'}]`,
  'plan/check-placement': (f) => `"${f.name}" was RED at preflight — a failing check is the goal itself and may only gate the plan's FINAL write step (make that step wide: free to edit any file it reports, iterating until it passes); an earlier step scoped to a slice can never satisfy a whole-goal check`,
  'plan/scope-offered': (f) => `one of the offered scopes: [${joined(f.menu, ', ')}]`,
  'plan/exit-scope-disjoint': (f) => `"${f.scope}" is disjoint from this step's own scope "${f.stepScope}" — the step's gate allows writes only under "${f.stepScope}", and this exit passes only if a file under "${f.scope}" changed, so no write this step can make would ever satisfy it (a scope that contains "${f.stepScope}" is fine)`,
  'plan/pattern-source': () => 'regex source string',
  'plan/pattern-compile': () => 'must compile as a RegExp',
  'plan/pattern-nested': () => 'nested unbounded quantifier (e.g. (a+)+ , (\\d*)* , (x+){1,}) — a catastrophic-backtracking footgun that can hang the exit evaluator (F49); rewrite without a repeated group inside a repeat',
  'plan/check-needs-tree-changed': () => 'check-passes on a write-granted step requires the tree-changed conjunct — the seed tree is green, so a lone check would pass on the untouched repo (F17/F46 already-green trap)',
  'plan/check-mailbox': (f) => `check-passes on a step with no write-class tool (${joined(f.verbs, '|')}) — the check's failure gap comes back to this step's own worker, which cannot edit; attach the check to the step that fixes (the operator's close already verifies the finished run)`,
  // the recorded inputs a rubric step reads at drafting and at run start (src/rubricstep.js readFrozenInputs)
  'recorded-inputs/repo-listing': (f) => `the repo's files could not be listed: ${f.message}`,
  'recorded-inputs/no-input': (f) => `the source record has no input labelled "${f.label}"`,
  'recorded-inputs/unreadable': (f) => `input "${f.label}" could not be read: ${f.message}`,
  // the rubric-step stage's own stops (src/kinds.js runRubricStep)
  'rubric-run/record-unreadable': (f) => `the source record (source.json beside the job's tree) could not be read: ${f.message}`,
  'rubric-run/no-input': (f) => `the step cites "${f.label}", but the source record has no input with that label`,
  'rubric-run/over-limit': (f) => `${f.path} is over the ${f.limit} byte limit the rubric reads`,
  'rubric-run/step-unreadable': (f) => `${f.path} could not be read: ${f.message}`,
  'rubric-run/repo-listing': (f) => `the repo's files could not be listed to check the quotes: ${f.message}`,
  'rubric-run/facts-unreadable': (f) => `the checked facts of line ${f.line} (${f.path}) could not be read for the number tie: ${f.message}`,
  'rubric-run/stopped': (f) => `the rubric stopped: ${f.fault}`,
  'rubric-run/not-regular': (f) => `${f.stage}: line ${f.line}: ${f.path} is not a regular file`,
  // a git range or a branch to review, and the checks git alone can make of it (src/rangereview.js): every one ends "Nothing spent."
  'range-review/many': (f) => `A job can name one range or one branch, and this one names ${f.count} (${f.named}). Keep one. ${NOTHING_SPENT}`,
  'range-review/change-job': (f) => `Line ${f.line} names a ${f.kind} to review, but this job changes code. A ${f.kind} can only be reviewed, not changed. Write it as a review, or take the ${f.kind} out. ${NOTHING_SPENT}`,
  'range-review/not-a-commit': (f) => `"${f.name}" is not a commit, tag or branch of this repo, so the range cannot be reviewed. ${NOTHING_SPENT}`,
  'range-review/no-branch': (f) => `This repo has no branch named "${f.name}". ${NOTHING_SPENT}`,
  'range-review/no-main': (f) => `This repo has no branch named main, so branch "${f.name}" cannot be compared with it. Use a range (range: A..B) instead. ${NOTHING_SPENT}`,
  'range-review/no-shared-history': (f) => `Branch "${f.name}" shares no history with main. ${NOTHING_SPENT}`,
  'range-review/list-failed': (f) => `Git could not list the changed files (${f.reason}). ${NOTHING_SPENT}`,
  'range-review/diff-failed': (f) => `Git could not diff ${f.file} (${f.reason}). ${NOTHING_SPENT}`,
  'range-review/checkout-failed': (f) => `The code could not be checked out (${f.reason}). ${NOTHING_SPENT}`,
  // a pull request's code fetched into the run's worktree at the run's start (src/prcheckout.js): every one ends "Nothing spent."
  'pr-checkout/not-an-address': () => 'This is not a GitHub pull request address.',
  'pr-checkout/no-head': (f) => `Pull request #${f.number} has no code to fetch (GitHub did not offer its head). ${NOTHING_SPENT}`,
  'pr-checkout/fetch-failed': (f) => `Git could not fetch pull request #${f.number} (${f.reason}). Check your git login for this repo. ${NOTHING_SPENT}`,
  'pr-checkout/no-remote': (f) => `No remote in this repo points at ${f.owner}/${f.name}, so the pull request's code cannot be fetched. ${NOTHING_SPENT}`,
  'pr-checkout/remote-login': (f) => `The remote ${f.remote} (${f.url}) has a login in its address, which bareloop will not use; use an ssh address or a git credential helper. ${NOTHING_SPENT}`,
  'pr-checkout/timeout': (f) => `Fetching pull request #${f.number} took longer than ${f.seconds} seconds. ${NOTHING_SPENT}`,
  'pr-checkout/moved': () => `The pull request changed while the run was starting. Run it again. ${NOTHING_SPENT}`,
  // the $0 proof of a repo job's ticket line and its freeze at the run's start (src/ticketrepo.js); the freeze ends with the "Input ...: ..." row `run-start-input/failed`
  'ticket-line/not-in-config': (f) => `${f.server} is not in ~/.mcp.json`,
  'ticket-line/tool-not-signed': (f) => `${f.tool}, the tool that reads ${f.what}, is not among the tools this job signed`,
  'ticket-freeze/git-unread': (f) => `git could not be read in ${f.dir}: ${f.why}`,
  'ticket-freeze/dir-taken': (f) => `${f.dir} is already in this repository, and bareloop keeps the ticket there - rename it, then start the run again`,
  'ticket-freeze/write-failed': (f) => `the ticket could not be written (${f.why})`,
  // the Schedule row of the New job card, checked at $0 before any session (src/cardschedule.js): every one ends "Nothing spent."
  'card-count': (f) => {
    const [lo, hi] = [f.min, f.max].map((v) => (v === undefined ? undefined : Number(v)));
    const items = (/** @type {number} */ n) => `${n} item${n === 1 ? '' : 's'}`;
    if (lo !== undefined && hi !== undefined) return lo === hi ? `exactly ${items(lo)}` : `between ${lo} and ${items(hi)}`;
    return lo !== undefined ? `at least ${items(lo)}` : `at most ${items(Number(hi))}`;
  },
  'card-count/name': () => 'result count',
  'card-schedule/not-signable': () => `The Schedule is not something this card can sign. ${NOTHING_SPENT}`,
  'card-schedule/has-schedule': (f) => `${hasScheduleWords(f.job)} ${NOTHING_SPENT}`,
  'card-schedule/cannot-start-on-ticket': () => 'This job cannot start on a new ticket.',
  'card-schedule/not-a-ticket-job': (f) => `${f.reason} ${NOTHING_SPENT}`,
  'card-schedule/one-ticket-list': () => `When a new ticket arrives needs exactly one ticket list in Inputs. ${NOTHING_SPENT}`,
  'card-schedule/trigger-red': (f) => `${f.say}. ${NOTHING_SPENT}`,
  // the Schedule card's words (SCHEDULE_WORDS below.notGreen / .stale)
  'schedule-card/not-green': () => endNothingChanged('This job has not had a good run yet. Run it by hand and get it right first; then you can set when it runs. A rubric job also needs your Accept once.'),
  'schedule-card/stale': () => `What you were shown is not what is on the card now. ${NOTHING_SIGNED} Look again, then sign.`,
  // a place rule (the version or date a ~ rule reads from a file's heading, src/placerule.js): why a rule is not a legal one, why a read found nothing, the $0 stop and the Audit lines
  'place-rule-red/shape': () => 'a place rule is {kind, prefix, end, shape, skip}',
  'place-rule-red/kind': (f) => `kind is one of ${f.kinds}`,
  'place-rule-red/prefix': () => 'prefix starts with # marks and a space',
  'place-rule-red/end': () => 'end is the mark the value is read up to (or $EOL)',
  'place-rule-red/value-shape': (f) => `shape is one of ${f.shapes}`,
  'place-rule-red/skip': () => 'skip is a list of words',
  'place-reason/mixed-levels': () => 'the file writes its version headings at more than one level',
  'place-reason/no-heading-line': () => 'the file has no heading at the level the rule reads',
  'place-reason/first-heading-mismatch': () => 'the newest heading does not start the way the rule says',
  'place-reason/end-mark-missing': () => 'the newest heading does not have the mark the rule reads up to',
  'place-reason/capture-not-shape': () => 'the newest heading does not carry a version number',
  'place-reason/only-skipped-headings': () => 'the file has only an Unreleased heading and no release after it',
  'place-reason/no-date-on-line': () => 'the newest heading line carries no date',
  'place-reason/no-file': () => 'the input could not be read',
  'place-reason/empty-text': () => 'the input is empty',
  'place-stop/not-found': (f) => `${f.name}: not found (${f.reason})`,
  'place-stop/found': (f) => `${f.name}: found ${f.value}${f.was === null ? '' : ` (was ${f.was})`}`,
  'place-stop/tail': () => `Reuse workflow and adjust the rules, or check the input. ${NOT_STARTED}`,
  'place-stop/no-record': () => 'This run has no record of the values it read, so it cannot be checked again. Use Reuse workflow.',
  // the New job card and the drafting session behind it (src/panel/authorsession.js): what a refused card, a stopped draft and a refused click say
  'job-card/missing': () => 'missing job card',
  'job-card/destination': () => 'Destination is required',
  'job-card/cap': () => '$ cap is required and must be a positive number',
  'job-card/flow-type': (f) => `Flow type must be one of ${f.types}.`,
  'job-card/pick-mcp': () => 'Pick an MCP.',
  'job-card/ticket-list': () => 'Tickets MCP needs the ticket list address (the issues or pulls page of one repository) as an Inputs line.',
  'job-card/ticket-not-needed': () => 'A ticket number is only for a Tickets MCP job. Clear the Ticket box.',
  'job-card/ticket-number': (f) => `The ticket must be ${f.words}, not "${f.typed}".`,
  'job-card/job-name-slug': () => 'Job name must be a kebab-case slug (letters, digits, dashes)',
  'job-card/job-name-taken': (f) => `A job named "${f.name}" already exists and is a different job. Pick another name.`,
  'job-card/check-type': () => 'Check type must be deterministic or rubric',
  'job-card/thinking': () => 'Thinking on must be on or off',
  'job-card/files-destination': () => `Destination must be the full path of a folder, like /home/me/out \u2014 the finished files are delivered there. ${NOTHING_SPENT}`,
  'job-card/destination-missing': (f) => `Destination \`${f.missing}\` is not a folder or file in this repo. ${f.hint}`,
  'job-card/repo-destination': () => 'Destination must be a path inside the repo, like src/digest.js',
  'job-card/not-a-choice': () => 'not one of the choices',
  'pick-model': () => `Pick a model. ${NOTHING_SPENT}`,
  'model-key/not-set': (f) => `${f.name} not set. ${NOTHING_SPENT}`,
  'model-key/problem': (f) => `${f.name} ${f.problem}. ${NOTHING_SPENT}`,
  // the Model menu's picks and a run's named model (src/providerrows.js judgePick / resolveWorker): every one but the model name ends "Nothing spent."
  'model-pick/no-tick': () => `Tick a model in Settings > Providers. ${NOTHING_SPENT}`,
  'model-pick/not-set-up': (f) => `${f.key} is not set up: put its key in your keys file and type its Base URL in Settings > Providers. ${NOTHING_SPENT}`,
  'model-pick/name-model': () => 'Name the model with --model <id>: one ticked in Settings > Providers with both prices.',
  'model-pick/two-keys': (f) => `${f.model} is ticked on more than one key (${joined(f.names, ', ')}): name one with --provider <KEY>. ${NOTHING_SPENT}`,
  // what the run's own escalation says when it stops before any money goes out (src/planrun.js)
  'run-halt/held-workflow': (f) => `The selected workflow${f.name ? ` "${f.name}"` : ''} is HELD: its green was rendered by the judged floor and nobody has accepted it yet, so it has earned no reuse. ${NOTHING_SPENT}`,
  'run-halt/branch-red': () => `The run could not create its own work branch, and no job runs on the branch it was handed (PRD v1.57 \u00a73). ${NOTHING_SPENT}`,
  'run-halt/reauthor-close': () => 're-author the close against this repository (a new declaration is a new spec hash, and needs re-signing)',
  'run-halt/preflight-no-judgment': (f) => `Close stage "${f.name}" rendered no judgment at preflight \u2014 every plan referencing it would fault mid-run. `,
  'run-halt/write-guard-listing': () => `The write guard needs the files tracked at the start of this leg, and they could not be read. ${NOTHING_SPENT}`,
  'old-job-refused': (f) => `${f.words} ${NOTHING_SPENT}`,
  'draft-refused/record-destination': (f) => `could not record the Destination (${f.message})`,
  'draft-refused/close-bytes': (f) => `a close script does not match its signed bytes (${f.stages}) \u2014 refusing to sign`,
  'draft-refused/reused-spec': () => 'the reused spec is not the signed workflow (more than Source, Destination and the caps differ) \u2014 refusing',
  'draft-refused/spec-invalid': (f) => `the spec draft does not validate \u2014 ${f.reds}`,
  'draft-refused/answer-missing': (f) => `the ${f.verdictType} check type needs ${f.count} answers and one is missing (key ${f.key})`,
  'install-needed/still-missing-after-install': () => 'it ran but node_modules is still missing',
  'install-needed/ask': (f) => `${f.failed === null ? '' : `Installing packages (npm ci) failed: ${f.failed}. `}Packages missing in the job's worktree. Run: cd ${f.tree} && ${f.command}`,
  'install-needed/still-missing': (f) => `Still missing (${f.reason}). Install, then Check again. Run: cd ${f.tree} && ${f.command}`,
  'draft-answer/no-skip': () => 'An answer is needed here \u2014 there is no skip. Type it in the box below and press Send.',
  'dest-fence-wrong/root': () => 'The whole repo (.) cannot be the place a job may change files; type a folder.',
  'dest-fence-wrong/holds-none': (f) => `${f.shown === '' ? 'That' : f.shown} holds none of the code or tests (${f.proposal}).`,
  'dest-fence-wrong/reask': (f) => `${f.why} Approve ${f.proposal}, or type a folder that holds some of it.`,
  'dest-fence-wrong/stop': (f) => `Destination ${f.destination} still holds none of the code or tests (${f.proposal}) after two tries, so the draft stopped. Start a new draft with a Destination that holds the code or the tests.`,
  'final-edit/line-uncovered': (f) => `${f.verb} would leave line ${f.line} with no check, so it stays. Use Revise to change the job instead.`,
  'final-edit/no-plan': () => 'no plan is waiting where checks can be dropped or added right now',
  'final-edit/no-plan-drop': () => 'no plan is waiting where checks can be dropped right now',
  'final-edit/only-agent': () => 'only a check the agent added can be dropped',
  'session/nothing-asked': () => 'nothing is being asked right now',
  'session/use-sign-run': () => 'use Sign & run for a plan, never Send \u2014 the chat can never sign or pick a plan action',
  'session/install-first': () => 'install the packages, then click Check again \u2014 nothing to send here',
  'session/not-live': () => 'this session is not live \u2014 nothing to abandon',
  'session/abandoned': () => 'Abandoned by you \u2014 money already spent stays booked.',
  'session/no-install-wait': () => 'not waiting on an install check right now',
  'session/plan-not-ready': () => 'The plan is almost ready \u2014 wait a moment, then press Sign & run again.',
  'draft-note/shape-skipped': (f) => `the shape look did not complete: ${f.reason}; going on without a shape`,
  'draft-note/look-again': (f) => `the last try was not refused, so drafting looks again (${f.n} of ${f.of}): the AI is shown what its checks read at the starting point and may keep or change its plan`,
  'worktree-note/uncommitted': (f) => `${f.count} uncommitted change(s) in your repo are not in this job \u2014 it starts from commit ${f.head}.`,
  // the interview and the close's gates before signing (src/authorjob.js): the refusal of a verdict class, of a job with no repository, of a locked kind; the look that did not run; a close that cannot run or has nothing to do
  'verdict-lever/describe': () => 'describe a job bareloop can close today: one whose done is machine-checkable, on a git repository',
  'verdict-lever/wait': () => 'wait for the verdict-classes rung \u2014 this refusal is the evidence it waits on',
  'verdict-lever/restate': () => 'restate the job for a class bareloop still offers: green (a command decides done) or soft-green (a rubric does)',
  'verdict-lever/fwdloop': () => "take a job that needs a person's sign-off to fwdloop \u2014 that product is built for the human-in-the-loop shape",
  'verdict-class/pick': (f) => `the verdict class, picked by the person whose job this is: ${f.classes} \u2014 is your definition of done machine-checkable, does it need judgment, or does it need a person? A closed set, never inferred from the answers`,
  'verdict-class/unlisted': (f) => `You picked "${f.picked}", and this product no longer offers that class: the menu is ${f.menu} \u2014 a job whose done a command can decide, or one whose done needs judgement against a rubric. A person's sign-off moved to fwdloop, which is built for it. The class itself is not deleted \u2014 an existing spec still validates and still runs \u2014 so picking one is recorded as demand rather than dropped.`,
  'verdict-class/locked': (f) => `You picked "${f.picked}", and v1 cannot close that yet: it admits ${f.menu} only \u2014 a job whose done a command can decide. A class with no guard battery is named in the menu and locked, so picking one is recorded as demand rather than dropped, and this refusal is the evidence the verdict-classes rung waits on.`,
  'interview-answers/missing': () => 'the interview answers, keyed by question number',
  'job-refused/no-repo': () => 'This job has no code repository, so there is no seed to measure against and no changed set to read. This authoring flow drafts CODE-GENRE closes against a git seed only, and that is true of both classes it offers: a green close runs commands over the tree, and a soft-green close judges the artifacts the run changed in it. A job with no repository needs a doc-genre close, which is not built here yet.',
  'locked-kind/named': (f) => `"${f.kind}" is a named but LOCKED stage kind \u2014 declaring it is recorded demand, never an admission; it does not run in v1, and the verdict class it belongs to is locked with it.`,
  'locked-kind/unknown': (f) => `"${f.kind}" is not a stage kind bareloop owns \u2014 the catalogue is ${f.genres}-genre kinds only, and a kind we have not built is a hole in the product, recorded as one.`,
  'look-absent/could-not-start': (f) => `the look at your input could not start: ${f.why}`,
  'look-absent/nothing-to-read': () => "your input holds nothing to read (it is empty, or only the site's own header and menus) - nothing was asked and nothing was spent",
  'close-gates/command-close': () => "prepareSigning runs the authored close's gates \u2014 a spec carrying an operator-written command close has no declaration to ground, and its stages are signed as written",
  'close-gates/no-judgment': (f) => `stage "${f.stage}" rendered no judgment`,
  'close-gates/broken': (f) => `${f.count} stage(s) of this close cannot run against the repository \u2014 a broken instrument is a casualty, never a verdict, so nothing it reported would be trustworthy.`,
  'close-gates/broken-reauthor': () => 're-author the close against this repository',
  'close-gates/broken-fix-repo': () => "fix the repository so the close's tools resolve (a missing toolchain reads as a broken instrument)",
  'close-gates/broken-abandon': () => 'abandon the job',
  'close-gates/nothing-red': () => 'No work stage of this close is RED at the seed, so the close already passes on the untouched repository: there is nothing for a run to do, and an instrument that measures nothing reads clean the same way one that measures correctly does.',
  'close-gates/nothing-red-check': () => 'check the close is measuring the right thing (a tool that scans nothing exits clean)',
  'close-gates/nothing-red-sharper': () => 're-author the close from a sharper description of what is wrong today',
  'close-gates/nothing-red-abandon': () => 'the job may already be done \u2014 abandon it',
  // the run-level write routes of the panel (src/panel/runroutes.js): what Stop, Accept, Rerun, Pause, Resume and Remove from Needs you refuse with, and what the engine's own refusal is shown as
  'run-route/no-such-run': () => 'no such run',
  'run-route/not-running': () => 'This run is not running, so there is nothing to stop.',
  'run-route/still-starting': () => 'The run is still starting \u2014 it has not written its log yet. Try again in a moment.',
  'run-route/stop-write-failed': (f) => `could not write the stop request: ${f.message}`,
  'run-route/still-running': (f) => `This run is still running, so there is nothing to ${f.decide} yet.`,
  'run-route/not-waiting-accept': () => 'This run is not waiting for your Accept (it opened no review door, the door was already answered, or it has expired).',
  'run-route/not-waiting-other': (f) => `This run is not waiting for your answer, so it cannot be ${f.what} (it opened no review door, the door was already answered, or it has expired).`,
  'run-route/rerun-words': () => 'Write what you want done differently, then press Rerun. Your words are what the next attempt is given.',
  'run-route/no-signed-job': () => 'The signed job this run was judged by cannot be found on disk, so its door cannot be answered from here. Nothing was recorded.',
  'run-route/engine-start-failed': (f) => `could not start the engine: ${f.message}`,
  'run-route/waiting-accept': () => 'This run is waiting for your Accept, so it stays in Needs you until you answer it.',
  'run-route/not-in-needs': () => 'This run is not in Needs you, so there is nothing to remove.',
  'run-route/record-failed': (f) => `could not record it: ${f.message}`,
  'run-route/resume-unavailable': (f) => `Resume is not available for this run (${f.why}).`,
  'run-route/money-cap-number': () => 'the money cap must be a number above 0',
  'run-route/time-cap-number': () => 'the time cap must be a number of minutes above 0',
  'run-route/money-cap-low': (f) => `The money cap must be above what is already spent (${f.complete ? '' : 'at least '}${f.spent}) \u2014 raise it, then Resume.`,
  'run-route/time-cap-low': (f) => `The time cap must be above the time already used (${f.minutes} min) \u2014 raise it, then Resume.`,
  'run-route/monthly-config': (f) => monthlyConfigWords(f.message),
  'schedule-fire/monthly-config': (f) => endNothingStarted(`${monthlyConfigWords(f.message)}.`),
  'engine-refusal/outside': (f) => {
    const files = Array.isArray(f.files) ? f.files : [];
    const shown = files.length > 0 ? `: ${files.join(', ')}${Number(f.n) > files.length ? ` and ${Number(f.n) - files.length} more` : ''}` : '';
    return `${f.n === 1 ? 'a file changed' : `${f.n} files changed`} outside ${f.prefixes}${shown}`;
  },
  'engine-refusal/accept-outside': (f) => `Accept did not go through: ${f.outside}. Nothing was recorded.`,
  'engine-refusal/accept-checks': (f) => `Accept did not go through: the check ${f.shown}${f.more} said no. Nothing was recorded.`,
  'engine-refusal/not-started': (f) => `${f.action} did not start. ${NOTHING_SPENT} The details are in ${f.logFile}.`,
  'engine-refusal/pause-failed': (f) => `Pause did not go through. Nothing was recorded. The details are in ${f.logFile}.`,
  'engine-refusal/accept-failed': (f) => `Accept did not go through. Nothing was recorded. The details are in ${f.logFile}.`,
  // the reuse run (src/reuse.js): the envelope's reds, the workflow pick, a checkpoint that cannot be resumed, the resume's tree gate, the decisions a stopped run hands back, and the registry's refused writes
  'reuse-envelope/not-object': () => 'the reuse envelope is an object { perTryBudgetUsd, perTryWallMs, bridgeTries }',
  'reuse-envelope/unknown-field': () => 'fields: perTryBudgetUsd, perTryWallMs, bridgeTries',
  'reuse-envelope/budget-missing': () => 'the per-try money cap, in USD — explicit, never defaulted',
  'reuse-envelope/budget-bounds': () => 'a number greater than 0 (cap-not-estimate)',
  'reuse-envelope/wall-missing': () => 'the per-try wall-clock cap, in ms — explicit, never defaulted',
  'reuse-envelope/wall-bounds': (f) => `integer milliseconds >= ${f.minWallMs} (one close timeout — a try that cannot fund its own close produces an unreadable row, and an unreadable row is a casualty, not evidence: F45)`,
  'reuse-envelope/tries-missing': () => 'how many stored workflows to try before drafting cold — 0 means force-cold',
  'reuse-envelope/tries-bounds': () => 'a non-negative integer (0 = force-cold)',
  'reuse-envelope/budget-widens': (f) => `${f.asked} exceeds the signed budget ${f.signed} — the envelope may only TIGHTEN a signed cap; raising one is a spec edit the operator signs, never a runner's silent raise`,
  'reuse-envelope/wall-widens': (f) => `${f.asked} exceeds the signed wall ${f.signed} — the envelope may only TIGHTEN a signed cap`,
  'reuse-envelope/not-composed': () => 'The reuse envelope does not compose with the signed job spec, so no run was started.',
  'reuse-envelope/option-correct': () => 'correct the envelope (it may only TIGHTEN the signed caps)',
  'reuse-envelope/option-raise-caps': () => "raise the spec's own caps — a spec edit, whose new hash needs re-approval",
  'reuse-selection/forced-cold': () => 'the operator forced a cold draft — no workflow was offered and no selection call was made',
  'reuse-selection/held': (f) => `every workflow this run could have started from is HELD: ${f.list}`,
  'reuse-selection/none-left': () => 'no workflow remains to offer (every candidate was excluded or outside the shortlist)',
  'reuse-selection/empty-registry': () => 'the registry holds no reusable workflow',
  'reuse-selection/no-reason': () => '(no reason given)',
  'reuse-selection/unparseable': (f) => `the answer was not the one JSON object the prompt asks for: ${f.message}`,
  'reuse-selection/not-object': () => 'the answer parsed to something other than a JSON object',
  'reuse-selection/choice-name': () => 'choice must be an exact name from the listing, or null',
  'reuse-selection/off-listing': (f) => `"${f.choice}" is not on the listing it was given — a pick outside the offered set is never used`,
  'reuse-checkpoint/age-unknown': (f) => `this checkpoint does not record when it paused, so its age is unknown — and an unknown age is not a young one (F6). The TTL is ${f.ttlDays} days; start a fresh run rather than resuming a checkpoint nothing can date.`,
  'reuse-checkpoint/too-old': (f) => `this run paused ${f.ageDays} days ago and the pause TTL is ${f.ttlDays} days — the tree, the toolchain and the job itself have had two months to move, so the evidence the signer would be answering about is no longer the evidence the run produced. Start a fresh run.`,
  'reuse-resume-tree/head-moved': (f) => `HEAD is ${f.head}, not the commit the run started from (${f.seed}). Something was committed or rebased after the run stopped. A run never does that itself, so bareloop stops rather than continue on a tree it cannot vouch for. Restore the branch to that commit, or start a new run.`,
  'reuse-resume-tree/working-tree': (f) => `continuing a WORKING tree (${f.paths} changed paths) — the dead tries' progress is kept, never reset`,
  'reuse-registry/missing': () => 'the registry path is operator-supplied and is never conjured',
  'reuse-registry/not-offered': (f) => `The bridge registry ${f.registry} does not exist, so no workflow could be offered and no green could be recorded.`,
  'reuse-registry/option-create': () => 'create the registry directory',
  'reuse-registry/option-point': () => 'point --registry at the right one',
  'reuse-bridge-row/green-predates-run': () => 'the close was already satisfied before this run did anything (already-green) — nothing here earned a version, and a plan on the spine did not produce this green',
  'reuse-bridge-row/no-plan': () => 'the run greened but emitted no accepted plan — nothing to mint (R1: the artifact that inherits is the one that ran)',
  'reuse-bridge-row/paused': (f) => `the run is waiting on a person (${f.outcome}) — nothing has been judged yet, so there is no result to file against this workflow. The row is written by whatever the resumed run finally earns.`,
  'reuse-bridge-row/shape-fork': (f) => `the derived name for close [${f.stages}] is already held by an entry of a different shape — refusing to append this green to a recipe another close greened`,
  'reuse-bridge-row/mint-collision': () => 'a file of this name exists but could not be read as a bridge — refusing to mint over it, because whatever greens it holds are not recoverable once overwritten. Repair or move it, then re-run.',
  'reuse-bridge-row/door-name': () => 'the workflow this run wrote its row against',
  'reuse-stop/person-needed': () => 'The run reached a stage only a person can render, and it is waiting on that answer. Every further try and the cold leg would run the same job to the same question, so the loop stops here rather than buying attempts nobody can grade yet. Nothing is lost: the run kept everything it did, and it resumes from this checkpoint once the decision is in.',
  'reuse-stop/option-read-evidence': () => 'read the evidence package the pause recorded, then answer it and resume this run',
  'reuse-stop/option-leave': () => 'leave it: an unanswered checkpoint expires on its own once the pause TTL is up',
  'reuse-stop/unapproved-spec': (f) => `No approval record matches the per-try spec (hash ${f.hash}). Tightening the caps with an envelope makes a NEW spec version, and a new version is signed, not inherited — nothing was run.`,
  'reuse-stop/option-sign-envelope': (f) => `sign this envelope: --approve ${f.approvalHash} (the approval hash covers all three numbers — per-try budget, per-try wall AND ${f.tries} tries)`,
  'reuse-stop/option-equal-caps': () => "use an envelope equal to the spec's own caps, which leaves the per-try spec hash-identical",
  'reuse-stop/job-red': () => 'The per-try spec did not validate, so no try can run — every further attempt would reproduce this exact refusal.',
  'reuse-stop/option-fix-spec': () => 'fix the job spec',
  'reuse-stop/option-check-envelope': () => 'check the envelope: it writes budgetUsd/maxWallMs onto the spec, and both have bounds',
  'reuse-stop/smoke-red': () => 'The litectx primitive failed its known-answer check. No run verdict is trustworthy on a degraded primitive, and a second try would be judged by the same degraded one.',
  'reuse-stop/option-fix-primitive': () => 'fix the primitive/store',
  'reuse-stop/option-abandon': () => 'abandon the run',
  'reuse-stop/close-unsupported': () => "The plan flow cannot execute this job's close — it runs commands whose exit codes are truth. Nothing was judged, and no workflow can be graded by a close that will not run, so the next try and the cold leg would refuse identically for $0 apiece.",
  'reuse-stop/option-restate-close': () => 'restate the close as a staged (or single predicate) close — a spec edit, whose new hash needs re-approval',
  'reuse-stop/option-wait-rung': () => 'wait for the verdict-classes rung',
  'reuse-stop/branch-red': () => 'The run could not create its own work branch, and no job runs on the branch it was handed (PRD v1.57 §3). That is a property of the PATIENT, not of any stored workflow: every further try and the cold leg would refuse identically, for $0 apiece.',
  'reuse-stop/option-git-checkout': () => 'make the patient a git checkout with at least one commit',
  'reuse-stop/option-free-branch': () => 'free the work-branch name (delete or rename the stale branches this run collided with)',
  'reuse-stop/interpreter-red': () => 'The run stopped on a wiring/interpreter fault — the runner or a primitive it was handed is not correctly bound. That is a property of the RUN, not of any stored workflow: every further try would reproduce it, and so would the cold leg.',
  'reuse-stop/option-fix-wiring': () => 'fix the wiring the escalation names (provider factory, store binding)',
  'reuse-stop/resume-other-envelope': () => 'The run being resumed was signed under a DIFFERENT envelope than this one, so nothing was run — a resume continues one signed run, never any run.',
  'reuse-stop/option-resume-same-envelope': () => 'resume with the envelope the dead run was signed under',
  'reuse-stop/option-fresh-run-envelope': () => "start a fresh run under this envelope (the dead run's tries are then not inherited)",
  'reuse-stop/resume-hashes': (f) => `dead run's approval hash ${f.dead}\nthis envelope's approval hash ${f.now}`,
  'reuse-stop/cap-halt': (f) => `Try ${f.n} was killed with ${f.complete ? '' : 'at least '}$${f.spent} of its $${f.cap} already spent, so no money remains to restart it. Money already spent counts against the cap, so a killed try cannot buy a fresh allowance. The run stops here and keeps everything earned so far.`,
  'reuse-stop/cap-halt-left': (f) => `remaining for try ${f.n}: $${f.left} of $${f.cap}`,
  'reuse-stop/wall-halt': (f) => `Try ${f.n} was killed with ${f.usedMin}min of its ${f.capMin}min already spent, leaving less than one close timeout. A try that cannot fund its own close produces an unreadable row, and an unreadable row is a casualty rather than evidence (F45), so nothing was launched.`,
  'reuse-stop/wall-halt-left': (f) => `remaining for try ${f.n}: ${f.leftMs}ms, below the ${f.floorMs}ms floor (one close timeout)`,
  'reuse-stop/option-raise-envelope-resume': () => 'raise the envelope (a bigger per-try budget/wall) and resume again — that is a NEW envelope, so it needs a new signature (--approve the printed hash)',
  'reuse-stop/option-revise-goal': () => 'revise the goal or the close — a spec edit, whose new hash needs re-approval',
  'reuse-stop/bridge-gone': (f) => `The workflow the killed run was part-way through (${f.bridge}) is no longer in the registry, so try ${f.n} cannot be restarted and nothing was run. Which workflow this run continues from is not the runner's to change.`,
  'reuse-stop/option-restore-bridge': (f) => `restore ${f.bridge} to the registry and resume again`,
  'reuse-stop/option-fresh-run-tries': () => 'start a fresh run (the completed tries are then not inherited)',
  'reuse-stop/pin-refused': (f) => `The workflow you pinned (${f.pinned}) was refused: ${f.reason}. Nothing was run — which workflow this job starts from is your call, not the runner's.`,
  'reuse-stop/option-repin': (f) => `run it anyway by re-pinning ${f.pinned} after reading the reason`,
  'reuse-stop/option-pin-other': () => 'pin a different workflow',
  'reuse-stop/option-run-cold': () => 'run cold (--force-cold)',
  'reuse-stop/selection-unusable': (f) => `The selection call did not produce a usable answer (${f.code}), so no workflow was chosen and no run was started. Falling back to a cold draft would be spending a run's budget on a decision nobody made.`,
  'reuse-stop/option-rerun-selection': () => 'rerun the selection',
  'reuse-stop/option-pin-explicit': () => 'pin a workflow explicitly',
  'reuse-stop/exhausted': (f) => `Every authorized attempt is spent: ${f.bridgeTries} workflow ${f.bridgeTries === 1 ? 'try' : 'tries'} of ${f.allowed}, then a cold draft, and the job's own verification is still not satisfied. The envelope pre-authorized exactly this much and no more.`,
  'reuse-stop/option-raise-envelope-rerun': () => 'raise the envelope (more tries, or a bigger per-try budget/wall) and rerun — resume-to-cap, the stop IS the checkpoint',
  'reuse-stop/try-line': (f) => `try ${f.n} (${f.mode}${f.bridge ? ` "${f.bridge}"` : ''}): ${f.runOutcome}${f.failingStage ? ` at stage "${f.failingStage}"` : ''} — ${f.spentUsd === null ? 'spend UNKNOWN' : `${f.spendComplete ? '' : '≥'}$${Number(f.spentUsd).toFixed(4)}`} of $${f.capUsd}, ${typeof f.wallMs === 'number' && Number.isFinite(f.wallMs) ? `${(Number(f.wallMs) / 60000).toFixed(1)}min of ${(Number(f.wallCapMs) / 60000).toFixed(1)}min` : 'wall UNKNOWN'}, close ${f.closeReached ? 'reached' : 'NEVER REACHED'}`,
  'cli-flag/read-shim': (f) => `unknown --read-shim "${f.value}" — one of: ${f.names}`,
  'cli-flag/scout': (f) => `unknown --scout "${f.value}" — one of: ${f.names}`,
  'cli-flag/door-and-resume': (f) => '--door answers the review door of a run that FINISHED; --resume continues one that HALTED. Those are two '
    + 'different runs in two different states — give one.',
  'cli-flag/decide-needs-pause-or-door': (f) => '--decide answers a PAUSED run (--resume) or a finished run\'s REVIEW DOOR (--door), and there is neither here. '
    + 'A decision is an answer to something that already exists — there is nothing for it to rule on at the start of a fresh run.',
  'cli-flag/text-only-rerun': (f) => `--text is for the rerun door: only a "rerun" carries text (the human's words ARE the gap the worker converts from). ` + `${f.decide === null ? 'No --decide was given at all.' : `This run was handed --decide ${f.decide}, which takes none.`}`,
  'cli-flag/decide-not-a-ruling': (f) => `--decide ${f.decide} is not a ruling this run can act on: ${f.why}`,
  'resume-refused/no-spine': (f) => `--resume: no spine at ${f.file} — a resume continues a run that happened, and this one left no log`,
  'resume-refused/cannot-read': (f) => `--resume: cannot read ${f.file}: ${f.message}`,
  'resume-refused/torn-tail': (f) => `--resume: ignoring a truncated final line in ${f.file} (a kill mid-append — the expected shape)`,
  'resume-refused/torn-line': (f) => `--resume: ignoring a truncated line ${f.line} in ${f.file} (a kill mid-append, left isolated by the next leg's marker)`,
  'jsonl-read/corrupt-line': (f) => `${f.file} is damaged at line ${f.line} (${f.message}). bareloop stops here because it would count less than was recorded. Repair or remove that line, then try again.`,
  'jsonl-read/view-note': (f) => `${f.skipped} line${f.skipped === 1 ? '' : 's'} of this run's record could not be read and ${f.skipped === 1 ? 'is' : 'are'} left out of what is shown here.`,
  'clock/not-a-function': (f) => `A clock is handed over as a function that returns the time in milliseconds, for example now: () => Date.now(); ${f.kind === 'date' ? 'a Date' : `a ${f.kind}`} was given instead.`,
  'jsonl-read/store-note': (f) => {
    const store = /** @type {Record<string, string>} */ ({
      imports: 'the imported list', schedule: "this job's schedule record", mcp: 'the MCP checks and use records', audit: "this run's gate audit (the lessons were counted without them)",
    })[/** @type {string} */ (f.store)] ?? 'a record';
    return `${f.skipped} line${f.skipped === 1 ? '' : 's'} of ${store} could not be read and ${f.skipped === 1 ? 'is' : 'are'} left out.`;
  },
  'resume-refused/corrupt': (f) => `--resume: ${f.file} is corrupt at line ${f.line} (${f.message}) — a reconstruction from a damaged log would invent a history`,
  'resume-refused/still-alive': (f) => `--resume: pid ${f.pid} from ${f.file} is still alive (a bareloop runner). Two processes on one patient is unrecoverable — stop it first.`,
  'resume-refused/no-job-start': (f) => `--resume: ${f.file} carries no job-start — that is not a bareloop run's spine`,
  'resume-refused/other-job': (f) => `--resume: that spine is job "${f.dead}", not "${f.job}" — a resume continues ONE job, and running another job's plan as this one's is a substitution nothing here is allowed to make`,
  'resume-refused/greened': (f) => '--resume: that run already GREENED — there is nothing to resume.',
  'resume-refused/terminal': (f) => `--resume: that run reached its own terminal (${f.outcome}) — only a governance halt (${f.halts}) leaves work to continue. Start a fresh run.`,
  'resume-refused/no-attempt': (f) => `--resume: ${f.file} has no attempt to continue — it never opened one.`,
  'expired/checkpoint-levers-intro': (f) => 'The work is still on the run\'s own branch; what has expired is the DECISION, not the tree. The levers are yours:',
  'expired/lever-fresh-run': (f) => '  - start a fresh run against the current tree (the same hash, nothing to re-sign);',
  'expired/checkpoint-lever-revise': (f) => `  - or revise the goal/spec in ${f.spec} — a spec edit, so the hash changes and you sign the new one;`,
  'expired/checkpoint-lever-abandon': (f) => '  - or abandon it and keep the verdict the paused run already minted.',
  'resume-refused/held-decision': (f) => `${f.held ? `--resume: the held decision on ${f.file}` : `--decide ${f.decision}`}: ${f.why}`,
  'resume-refused/decide-not-at-pause': (f) => `--decide ${f.decision}: that run stopped on ${f.outcome ?? 'an unrecorded terminal'}, not at a human stage. `
    + 'A decision answers a pause — the run has to have asked you something before you can answer it. Resume it without a decision.',
  'door-refused/no-spine': (f) => `--door: no spine at ${f.file} — a door belongs to a run that happened, and this one left no log`,
  'door-refused/cannot-read': (f) => `--door: cannot read ${f.file}: ${f.message}`,
  'door-refused/corrupt': (f) => `--door: ${f.file} is corrupt at line ${f.line} (${f.message}) — a decision made on a damaged record is a decision about a run nobody can read`,
  'door-refused/no-job-start': (f) => `--door: ${f.file} carries no job-start — that is not a bareloop run's spine`,
  'door-refused/other-job': (f) => `--door: that spine is job "${f.start}", not "${f.job}" — a door is answered against the spec that was signed for it`,
  'door-refused/no-door': (f) => `--door ${f.door}: that run opened no review door — its verdict (${f.outcome ?? 'unrecorded'}) stands on its own and there is nothing here to dispose of.\n`
    + '  A soft-green run opens one always; a green-class run opens one only when the run was launched with --review-door.',
  'expired/door': (f) => `DOOR EXPIRED — ${f.detail}`,
  'expired/door-meaning': (f) => 'That expiry IS what "cancel" used to be: the verdict the run minted stands, nothing graduated, and nobody had to decide.',
  'expired/door-lever-revise': (f) => `  - or revise the goal/spec in ${f.spec} — a spec edit, so the hash changes and you sign the new one.`,
  'approve-refused/mismatch': (f) => `\nREFUSED: --approve ${f.approve} does not match this spec version.`,
  'no-decision/door': (f) => 'NO DECISION — this run is standing at its review door and no decision was given.',
  'no-decision/answer-with': (f) => 'Answer it with one of: --decide rerun --text "<your words>" · --decide accept · --decide pause',
  'no-decision/door-read': (f) => '(the same command without --approve prints the evidence package — that is the screen this decision is made on)',
  'no-decision/resume': (f) => 'NO DECISION — this resume continues a run that is waiting on a person, and no decision was given.',
  'no-decision/resume-read': (f) => '(run the same command without --approve to read the evidence package first — that is the screen this decision is made on)',
  'wall-exhausted/head': (f) => `WALL ALREADY EXHAUSTED — the halted run burned ${f.burnedMin}min of the signed ${f.signedMin}min, so this resume starts with no time at all.`,
  'wall-exhausted/lever': (f) => 'Nothing here refills it (a run may never widen its own cap). The lever is yours:',
  'wall-exhausted/lever-raise': (f) => `  - RAISE maxWallMs in ${f.spec} — that is a spec edit, so the hash changes and you sign the new one with --approve;`,
  'wall-exhausted/lever-other': (f) => '  - or revise the goal/spec, or abandon the run and keep the verdict it already minted.',
  'wall-exhausted/paused-note': (f) => '  NOTE: this run is waiting on a DECISION and its wall is gone, so accept and rerun cannot be applied until the wall is.',
  'wall-exhausted/paused-pause-open': (f) => `        --decide pause is still open and always is: it costs nothing in any state, and the checkpoint keeps for ${f.ttlDays} days.`,
  'model-key/env-missing': (f) => `${f.name} not set (secrets load from the environment — never the tree)`,
  'model-key/env-problem': (f) => `${f.name} ${f.problem} — refusing rather than crashing mid-call (never trimmed or repaired; fix the value at its source)`,
  'monthly/unreadable-limit': (f) => `${f.message} — refusing to start rather than guess the monthly limit. Nothing spent.`,
  'monthly/lower-the-cap': (f) => 'Nothing spent. Lower the cap, or raise the monthly limit in Settings.',
  'ticket/quiet-skip': (f) => `${f.say} Nothing spent.`,
  'ticket/skipped': (f) => `${f.selector}: skipped: ${f.words}. Nothing spent.`,
  'ticket/filter-unsure': (f) => `${f.selector}: the ticket filter was unsure (${f.unsure}), so the ticket runs.`,
  'pr-checkout/no-repo': (f) => 'This pull request job has no repository to check the code out of. The run did not start. Nothing spent.',
  'patient-refused/head-moved': (f) => `PATIENT REFUSED — ${f.detail}`,
  'patient-refused/head-moved-lever': (f) => 'This is a decision for you, not the harness: reset and start fresh, or put HEAD back where the halted run left it and resume again.',
  'patient-refused/pr-gone': (f) => `PATIENT REFUSED — the pull request's code (${f.head}) is no longer in this run's branch, so it cannot be resumed.`,
  'patient-refused/pr-gone-lever': (f) => 'This is a decision for you, not the harness: start the pull request again.',
  'run-stop/close-timing': (f) => `CLOSE-TIMING-RED — stage(s) never finished the timing preflight: ${f.names}. See ${f.spine}`,
  'run-stop/close-timing-decision': (f) => `A close stage did not finish its timing test within ${f.ms === undefined ? 'the time allowed' : `${f.ms} ms`}, so the close cannot be given a time limit on this machine. ${NOTHING_RUN_SENTENCE}${f.names === undefined ? '' : ` Stage(s): ${f.names}`}`,
  'run-stop/watchdog-fired': (f) => `\nWATCHDOG   fired: ${f.reason} — the run was stopped from OUTSIDE, not by its own governance`,
  'run-warning/row-add': (f) => `WARNING: could not add this run to ~/.config/bareloop/runs.jsonl (${f.message}) — the run continues; the panel's list will be missing this row.`,
  'run-warning/row-settle': (f) => `WARNING: could not settle this run's claim in ~/.config/bareloop/runs.jsonl (${f.message}) — the next run settles it once this process is gone.`,
  'run-warning/lessons': (f) => `WARNING: could not record this run's lessons in the learnings ledger (${f.message}) — the run itself is unaffected.`,
  'run-warning/lessons-release': (f) => `WARNING: could not release this run's lessons in the learnings ledger (${f.message}).`,
  'resume-note/wall-halt-reread': (f) => '           recorded step-red RE-READ as wall-halt off this run\'s own wall-bounded record — the wall was crossed before it ended',
  'resume-note/nothing-left': (f) => '  ⚠ NOTHING LEFT — this run halted because its allowance ran out, and nothing here refills it:',
  'resume-note/budget-spent': (f) => `            budgetUsd $${f.budget} is already spent (${Number(f.left) < 0 ? `over by $${(-Number(f.left)).toFixed(4)}` : 'exactly'})`,
  'resume-note/wall-burnt': (f) => `            maxWallMs ${f.wallMin}min is already burnt`,
  'resume-note/raise-first': (f) => `            RAISE the number(s) in ${f.spec} first — that is a spec edit, so the hash below changes and you sign the new one. Resuming as-is re-halts immediately for a close precheck's worth of nothing.`,
  'resume-note/same-plan': (f) => '  ⚠ SAME PLAN, NO REPLANS — this resume re-enters the plan that already failed, and cannot redraw it:',
  'resume-note/same-plan-reload': (f) => '            a resume does not re-draft (the spine says scout-skipped {reason:"resumed"}); the plan reloads byte-for-byte,',
  'resume-note/same-plan-limit': (f) => '            and the replan limit shown above is spent, so the one channel that could replace it is gone.',
  'resume-note/same-plan-fine': (f) => '            Fine if the gap is MECHANICAL (a named wall, a count) — doomed by construction if the PLAN is the defect: F97 paid $0.82 to find that out.',
  'resume-note/top-up-hash': (f) => `  NOTE     the halted run was signed under ${f.dead}… and this spec hashes to ${f.now}…`,
  'resume-note/top-up': (f) => '           that is what a TOP-UP looks like: budgetUsd is in the hash, so raising it is a spec edit you sign below. The reloaded plan is re-validated against THIS spec and refused by name if it no longer fits.',
  'door-answer/paused': (f) => `\nPAUSED BY YOU — ${NOTHING_RUN}. The checkpoint stands exactly as it was: the work is on the run's own branch, the plan and the money are where the paused leg left them.`,
  'money-halt/head': (f) => `\nMONEY HALT — the cap cut the run at $${f.left ?? '?'} left of $${f.budget}. The verdict already minted STANDS: ${f.verdict ?? 'unknown'}${f.stage ? ` at stage "${f.stage}"` : ''}.`,
  'money-halt/lever-converging': (f) => 'the work was still converging when the money ran out; more money may finish it',
  'money-halt/lever-flat': (f) => 'more money is unlikely to help; this bundle\'s goal is signed and cannot be revised here',
  'money-halt/lever-other': (f) => 'read the last close output before deciding whether more money is worth it',
  'money-halt/no-room': (f) => `          · no room left under the signed cap: this run spent all of the signed $${f.signed}, and raising a bundle's cap needs your typed yes (--yes)`,
  'money-halt/larger-budget': (f) => `          · choose a larger --budget on the resume line below (the room left is the signed $${f.signed}; going past it asks you to type yes)`,
  'money-halt/type-budget': (f) => '          (type the --budget number yourself — nothing here fills it in, so this line does not run as printed; nothing in the run may widen its own budget)',
  'money-halt/top-up-yours': (f) => '          (the top-up is yours to sign — nothing in the run may widen its own budget)',
  'stall-halt/head': (f) => '\nSTALL HALT — the model stopped producing rounds and reissuing the call did not recover it. The tree, the plan and the steps already finished STAND.',
  'stall-halt/hash-same': (f) => '          (no spec edit, so the hash is unchanged — this re-enters at the stalled step and re-pays for none of the ones before it)',
  'stall-halt/allowance': (f) => '          (if the allowance is what actually ran out underneath the stall, that preview says so and refuses — it is read there, not asserted here)',
  'check-timeout/head': (f) => '\nCHECK TIMEOUT — your tests did not finish inside their limit, so nothing was judged. The tree, the plan and the steps already finished STAND.',
  'check-timeout/hash-same': (f) => '          (no spec edit, so the hash is unchanged — the check runs again at the start of the resumed leg)',
  'provider-red/head': (f) => '\nPROVIDER-RED — the transport retry above also failed; no close ever rendered a verdict. The tree, the plan and the steps already finished STAND.',
  'provider-red/hash-same': (f) => '          (no spec edit, so the hash is unchanged — this re-enters at the recorded step and re-pays for none of the ones before it)',
  'provider-red/allowance': (f) => '          (if the allowance is what actually ran out underneath the transport fault, that preview says so and refuses — it is read there, not asserted here)',
  'sheet-totals/not-added': (f) => `\nSHEET TOTALS  not added to the report - ${f.error}`,
  'run-stop/destination': (f) => `DESTINATION-RED — ${f.stop}. See ${f.spine}`,
  'cli-job/neither': (f) => `give one of --job <key> (one of: ${f.keys}) or --spec <path to resolved-spec.json> `
    + '— a run has to name a job one of the two ways.',
  'cli-job/unknown': (f) => `unknown --job "${f.job}" — one of: ${f.keys}`,
  'cli-job/no-spec': (f) => `--job ${f.job}: there is no spec at ${f.spec}.\n`
    + '  The table row is the runner\'s half of a job (patient, seed, spine); the SPEC is yours — authored through\n'
    + '  the panel\'s drafting (or node scripts/run-interview.mjs and node scripts/run-author.mjs), then signed. Nothing here can stand in for it: a job\n'
    + '  with no spec has no goal, no close, no budget and no hash to approve.',
  'cli-job/spec-not-json': (f) => `--job ${f.job}: ${f.spec} is not readable JSON (${f.message}) — a spec nobody can parse is a spec nobody signed`,
  'cli-spec/missing': (f) => `--spec ${f.spec} does not exist — a run needs the resolved-spec.json an authoring session actually wrote `
    + '(the panel\'s drafting session, or node scripts/run-author.mjs\'s own `out/resolved-spec.json`), never a path nobody authored',
  'cli-spec/cannot-read': (f) => `--spec ${f.spec}: cannot read (${f.message})`,
  'cli-spec/not-json': (f) => `--spec ${f.spec} is not readable JSON (${f.message}) — a spec nobody can parse is a spec nobody signed`,
  'cli-spec/old-job': (f) => `--spec ${f.spec}: ${f.words} Nothing spent.`,
  'cli-spec/fails-validate': (f) => `--spec ${f.spec} fails validateJob \u2014 ${f.count} red(s):\n${f.list}`,
  'cli-spec/cannot-list': (f) => `--spec ${f.spec}: ${f.dir} could not be listed (${f.message}) — cannot find the prepared copy beside it`,
  'cli-spec/no-copy': (f) => `--spec ${f.spec}: no prepared copy beside it — looked for a source-*/ directory carrying source.json in `
    + `${f.dir} and found none. A --spec run reads its workdir and seed off the copy the authoring `
    + `session prepared; it is never typed or guessed. Prepare one first: draft the job in the panel (or node scripts/run-interview.mjs, `
    + 'then node scripts/run-author.mjs against a --source) before running this spec.',
  'cli-spec/many-copies': (f) => `--spec ${f.spec}: ${f.count} prepared copies sit beside it (${f.list}) — `
    + 'a --spec run cannot guess which one this spec was authored against; point --spec at a resolved-spec.json '
    + 'with exactly one source-*/ sibling.',
  'cli-spec/copy-stop': (f) => `--spec ${f.spec}: ${f.code} — ${f.stop}`,
  'cli-spec/no-source-json': (f) => `--spec ${f.spec}: ${f.into} carries no source.json — not a prepared copy this runner can trust`,
  'cli-spec/no-commit': (f) => `--spec ${f.spec}: ${f.into}/source.json has no starting commit recorded, so this is not a copy bareloop prepared and it will not run on it. Prepare the source again`,
  'cli-spec/worktree-gone': (f) => `--spec ${f.spec}: the job's worktree is gone (${f.workdir} has no .git) — nothing to run against; start the job again from the page`,
  'cli-spec/tree-gone': (f) => `--spec ${f.spec}: the prepared copy's tree is gone (${f.workdir} has no .git) — nothing to run against; re-prepare the source`,
  'cli-ticket/anyway-needs-ticket': (f) => '--anyway needs --ticket <number>: it runs that one ticket even when the job\'s filter would skip it.',
  'cli-ticket/takes': (f) => `--ticket takes ${f.words}, not "${f.given}".`,
  'cli-ticket/no-source': (f) => '--ticket is for a job that reads tickets, and this job has no ticket source.',
  // the review screen of a paused run whose pause record is not on the spine (src/userrun.js printPauseEvidence): the lines it prints, one per line of the row
  'pause-record-missing/resume': (f) => 'HUMAN REVIEW \u2014 this run paused for a person, but its `hitl-pause` record is not on the spine, so there is\n'
    + 'no evidence package to show. Read the spine and the patient yourself before answering; nothing here can\n'
    + `stand in for it: ${f.file}`,
  'pause-record-missing/run-end': () => 'HUMAN REVIEW \u2014 the run paused for a person but wrote no `hitl-pause` record; read the spine and the patient\n'
    + 'yourself before answering. Nothing here can stand in for the evidence it did not write.',
  'check-limit/running': (f) => `Tests are still running (${f.minutes} min so far).`,
  'check-limit/not-finished': (f) => `Your tests did not finish inside ${f.span}, so bareloop could not see where they start. Nothing ran and no run money was spent.`,
  'check-limit/run-tab': (f) => `Your tests did not finish inside ${f.span}, so nothing was judged. Resume runs them again.`,
  'gap/trimmed': (f) => `[${f.marker} ${f.withheld} of ${f.total} lines withheld — the cap is ${f.cap}]`,
  'close-scan/stat': (f) => `${f.rel}: could not stat (${f.code}) — NOT scanned`,
  'close-scan/too-big': (f) => `${f.rel}: ${f.size}B exceeds the ${f.max}B scan cap — NOT scanned`,
  'close-scan/binary': (f) => `${f.rel}: binary — NOT scanned`,
  'parser-red/regex-string': (f) => 'a regular expression, as a string',
  'parser-red/regex-invalid': (f) => `/${f.src}/ is not a valid regular expression: ${f.message}`,
  'parser-red/object': (f) => 'a parser object: {terms:[...]} or the short form {lineMatch, capture?}',
  'parser-red/both': (f) => 'a parser declares EITHER terms or the short form lineMatch — never both',
  'parser-red/short-form': (f) => 'the short form takes lineMatch and capture only',
  'parser-red/long-form': (f) => 'the long form takes terms only',
  'parser-red/terms-array': (f) => 'a non-empty array of terms',
  'parser-red/too-many-terms': (f) => `${f.count} terms exceeds the limit of ${f.max}`,
  'parser-red/term-object': (f) => 'a term object',
  'parser-red/term-keys': (f) => 'a term takes lineMatch, capture, sign, aggregate, region',
  'parser-red/capture-index': (f) => 'a non-negative integer capture-group index',
  'parser-red/group-missing': (f) => `group ${f.group} does not exist — /${f.pattern}/ has ${f.count} capture group(s)`,
  'parser-red/region-capture-index': (f) => 'a non-negative integer capture-group index (0 = the whole anchor match)',
  'parser-red/region-keys': (f) => 'a region takes anchor and capture only',
  'parser-red/region': (f) => '"whole-output" or {anchor, capture}',
  'close-scope/dropped': (f) => `term ${f.term}: ${f.count} matching line(s) dropped by the scope filter`,
  'close-scope/unattributable': (f) => `term ${f.term}: ${f.count} matching line(s) named no path, so the scope filter could not judge them — they were KEPT`,
  'close-worktree/remove-refused': (f) => `${f.root}: git worktree remove refused (${f.reason}) — the checkout is gone but its admin entry survives; \`git worktree prune\` in ${f.workdir} clears it`,
  'close-env/dropped': (f) => `${f.stage}: declared env var ${f.name} was DROPPED — the close never hands worker code a credential`,
  'close-trend/worse': (f) => `${f.stage}: ${f.value} against a baseline of ${f.baseline} (${f.direction}) — worse`,
  'close-forbidden/found': (f) => `${f.stage}: ${f.count} forbidden pattern occurrence(s) in lines this run ADDED`,
  'files-changed/empty': (f) => `${f.stage}: nothing changed against the seed — the changed set is empty`,
  'files-changed/outside': (f) => `${f.stage}: ${f.count}${OUTSIDE_WORDS}${f.prefixes}`,
  'ruling/not-object': (f) => `a decision is an object {decision, text?} — one of ${f.list}`,
  'ruling/not-a-door': (f) => `"${f.decision}" is not one of the three doors (${f.list}). There is no fourth, and no `
    + 'free-text-only variant: a red that is not one of these two is not a ruling the run can act on',
  'ruling/rerun-needs-text': (f) => 'a "rerun" decision needs TEXT: the human is the gap author (ruling 3), and their words are the whole of '
    + 'what the fix worker is given. An empty gap re-runs the worker as though nothing had been said',
  'ruling/two-answers': (f) => `this checkpoint already holds a "${f.decision}" decision that no round was ever bought for, and a second answer `
    + 'arrived with this invocation. Two answers to one question is ambiguity, not a merge: resume with no '
    + 'decision to act on the held one, or start a fresh run against the tree as it stands.',
  'gap/signer-asked-again': (f) => `${f.stage}: the signer reviewed the result and asked for another pass. Their words:`,
  'close-seed/judged-skip': (f) => 'ruling 8 (2026-08-07): judged and human stages skip the seed-verdict read — a judged number at seed '
    + 'is unstable and a person at seed is an interview, not a measurement. This stage has no seed baseline '
    + 'and contributes none.',
  // the drafting stops (src/authorreadout.js draftStopText, signingStopText): what happened, what it cost, what to do. The matchers (which red is which) stay at the site; the words are here.
  'draft-stop/provider-red': () => 'The AI provider failed before a usable plan came back — a connection or service fault, not a problem with your job.',
  'draft-stop/artifact-red': () => 'The AI answered, but its answer could not be used as a plan.',
  'draft-stop/cap-halt': () => 'Drafting stopped on your cost cap.',
  'draft-stop/pricing-red': () => 'Drafting stopped: the cost of a call could not be priced, so the cap cannot be enforced.',
  'draft-stop/max-revisions': () => 'The AI used all its tries without a plan that passed the checks.',
  'draft-stop/precheck': () => 'Drafting stopped before any call: something it needs was missing.',
  'draft-stop/unchanged': () => 'Drafting stopped: the AI sent the same plan twice.',
  'draft-stop/scout-absent': () => 'Drafting stopped: the first look at your repo or input did not complete.',
  'draft-stop/refused': () => 'Drafting stopped: something in the job or its inputs is not allowed.',
  'draft-stop/interview-incomplete': () => 'Drafting stopped: the job form was not complete, so there was nothing to draft from.',
  'draft-stop/broken-close': () => 'Drafting stopped: the final check the model wrote could not run.',
  'draft-stop/plan-red': () => 'Drafting stopped: the plan code built from your checks did not pass its own gate. That is a fault in the build, not in your job.',
  'draft-stop/listing-absent': () => 'Drafting stopped: the list of your files was not available, so the checks could not name any.',
  'draft-stop/listing-conflict': () => 'Drafting stopped: the list of your files was given twice and the two did not agree.',
  'draft-stop/listing-unreadable': () => "Drafting stopped: your repo's file list could not be read.",
  'draft-stop/non-code-source': () => 'Drafting stopped: this source is not a code repo, and this kind of job only works on code.',
  'draft-stop/authoring-failed': () => 'Drafting stopped for a reason that was not recorded.',
  'draft-stop/confirm-abandoned': () => 'Drafting stopped: the confirm step ended before you answered, so nothing was signed.',
  'draft-stop/confirm-restart': () => 'Drafting stopped: you chose to start over, so nothing was signed.',
  // a stop code the screen has no wording for: still plain words, never the code
  'draft-stop/unknown': () => 'Drafting stopped for a reason this screen has no wording for.',
  'spent-so-far': (f) => `Spent so far: ${f.spent}.`,
  'bullets-more': (f) => `…and ${f.more} more.`,
  'try-refused/more': (f) => `; …and ${f.more} more`,
  'try-refused/none': () => 'no reason was recorded',
  // what to do after a drafting stop or a refused signing (each said without its closing full stop)
  'todo/draft-again': () => 'draft again',
  'todo/draft-or-reword': () => 'draft again, or reword that line',
  'todo/draft-or-report-check': () => 'draft again; if it fails the same way, report the check named above',
  'todo/draft-or-report-code': () => 'draft again; if it fails the same way, report the code above',
  'todo/cap-or-price': () => 'raise the cap or fix the price in Settings, then draft again',
  'todo/whole-job': () => 'review the whole job - every line and its ~ rules, and the inputs - and submit it again',
  'todo/refused': () => 'change what the message above names, then draft again',
  'todo/interview-incomplete': () => 'fill in every line of the job form, then draft again',
  'todo/non-code-source': () => 'point the job at a code repo, or use a folder or file job instead',
  'todo/source-not-git': () => 'check that the source is a readable git repository with at least one commit, then try again',
  'todo/confirm-abandoned': () => 'start a new draft when you are ready; nothing more was spent',
  'todo/confirm-restart': () => 'change the answers you want and start the draft again',
  'todo/plan-red': () => 'draft again; if it stops the same way twice, report it (nothing was spent on a close)',
  'todo/check-timed-out': () => 'make the tests finish sooner (or point the job at a faster test command), then try again',
  'todo/broken-close': () => "check that the project's tools (its install, build and test commands) run, then try again",
  'todo/seed-green': () => 'check that the close measures the right thing, or describe a sharper problem',
  'todo/no-check': () => 'add a `~` rule (for example the version, the date, or "under 80 words"), or answer the question with what the output must contain',
  // the plain sentence for a red of a refused signing, and of a refused rubric proposal
  'signing-reason/broken-close-rubric': (f) => `A check of the close (${f.check}) could not run, so nothing it reported could be trusted.`,
  'signing-reason/broken-close': (f) => `A check of the close (${f.check}) cannot run on this repository, so nothing it reported could be trusted.`,
  'signing-reason/seed-unreadable': () => "bareloop could not read the repository's starting commit.",
  'signing-reason/listing-unreadable': () => "bareloop could not list the files of the repository's starting commit.",
  'signing-reason/declaration': (f) => `The close the model wrote was refused before anything ran ("${f.code}" at ${f.path}).`,
  'signing-reason/unmapped': (f) => `A check before signing failed and has no plain wording yet ("${f.code}" at ${f.path}).`,
  'signing-reason/seed-green': () => 'Nothing in the close fails on the repository as it is, so there is nothing for a run to do.',
  'signing-reason/no-check': () => 'This job has no check that can fail: no `~` rule, and no check the AI built was kept. A run needs at least one check, a quoted fact or a count. Without one, its pass would prove nothing. For an answer nobody checks, a plain chat AI is the right tool.',
  'proposal-reason/unmapped': (f) => `The model's proposal failed a check that has no plain wording yet ("${f.code}" at ${f.path}).`,
  'proposal-reason/rubric-shape': (f) => `The model's check for a job line is not shaped right (${f.where}): ${f.detail}.`,
  'signing-stop/head': () => 'The checks before signing did not all pass, so nothing was signed.',
  'signing-stop/cost-note': (f) => ` (about ${f.spent} to reach here)`,
  // why a row of the check list is Not checked (src/checkblock.js REASON and the row builders): what the card, the Job tab and the Audit read from the row
  'block-reason/relation-field-dropped': () => 'A field this check needs was dropped, so it is Not checked and you judge it at Accept.',
  'block-reason/left': () => 'You chose to leave it Not checked, so you judge it at Accept.',
  'block-reason/nothing-on-page': () => 'Your own words are on the line; the machine has no check for them, so you judge it at Accept.',
  'block-reason/no-rule': () => 'No rule can check this, so you judge it at Accept.',
  'block-reason/one-per-line': () => 'this line finds facts, so it has no text to quote',
  'block-reason/many-inputs': () => 'the job has more than one input and code cannot pick which one the claims quote',
  'block-reason/one-sided-time': () => 'a time limit the AI proposes must be a range, so you judge it at Accept.',
  'block-reason/count-needs-fact': () => 'a result count needs a fact to count; this line has none',
  'block-reason/count-needs-suggested': () => 'a result count needs a fact to count; add the suggested fact on this line to count its results',
  'block-reason/look-no-words': () => "the page does not hold the words of the look's fact for this rule",
  'block-reason/after-last': () => 'no more tries: Start over (rows are never changed by the AI after the last try)',
  'block-reason/no-pick': () => 'No check was picked for it, so you judge it at Accept.',
  'block-reason/item-count-by-rule': () => 'your rule on this line sets the item count',
  'block-reason/item-count-by-input': () => 'the inputs on this line set the item count',
  'block-reason/negated': () => 'it says what is not needed, so there is nothing to check',
  'block-reason/dropped': () => 'You dropped it.',
  'block-reason/suggested': () => 'Suggested: not in your job, so it is not checked unless you add it.',
  'block-reason/sheet-line': () => 'this line reads a sheet and its rules are checked by the sheet checks, so a row edit about it is not used',
  'block-reason/sheet-facts': () => 'this line reads a sheet, so it is checked by its sheet checks and not by page facts',
  'block-reason/column-rule': () => "this rule only names a column; the agent's checks on this line use it",
  'block-reason/week-only': () => 'It names a version or a date from the input, true only for the input as it is today, so you judge it at Accept.',
  'block-reason/not-yet-matched': () => 'not yet matched',
  'block-reason/not-checked': () => 'not checked',
  'block-reason/bound-not-own-words': () => 'a bound in the rule is not written in your own words',
  'block-reason/other-currency': () => "the amount in your rule is in another currency than the page's prices, so it is not checked.",
  'block-reason/look-gave-no-limit': (f) => `the look tied a fact to this rule but gave no limit, and ${f.ownWhy ? `in your words ${f.ownWhy}` : 'your own words give none code can read'}, so you judge it at Accept.`,
  'block-reason/words-not-in-input': (f) => `the words ${f.words} are not in the input`,
  'block-reason/rule-says-not-needed': (f) => `your rule ${f.rule} says it is not needed`,
  'block-reason/pick-not-legal': (f) => `the pick is not a legal check: ${f.detail}`,
  'block-reason/legal-check-not-built': (f) => `${BUILD_PREFIX}${f.why}`,
  'block-reason/part-not-built': (f) => `code could not build the line's ${f.part} part: ${f.detail}`,
  'block-reason/name-used-twice': (f) => `the name "${f.name}" is used twice on this line`,
  'block-reason/no-items-to-quote': () => 'there is no list of items to find quotes in',
  'block-reason/note-not-asked': (f) => `could not ask whether line ${f.line} also wants a note`,
  'block-reason/suggestion-not-built': (f) => (f.what ? `A suggested check was not built (${f.kind} ${f.what}): ${f.why}` : `A suggested ${f.kind} check was not built: ${f.why}`),
  // the AI's row edits refused, each alone (src/checkblock.js applyEdit and its editors)
  'check-edit/fence-repo-only': () => 'a fence pointer is for a repo job',
  'check-edit/no-rule': () => 'names no ~ rule of this line',
  'check-edit/no-path': () => 'no path given',
  'check-edit/path-not-listed': (f) => `${f.path} is not on the repo listing`,
  'check-edit/fence-not-proved': (f) => `the rule's own words do not name ${f.path}, or it names a place the run may change`,
  'check-edit/unreadable': (f) => `the edit could not be read: ${f.message}`,
  'check-edit/not-an-op': (f) => `"${f.op}" is not a row edit (the AI never sends a check or a part)`,
  'check-edit/no-such-line': () => 'names a job line that does not exist',
  'check-edit/too-many-adds': (f) => `more than ${f.max} checks proposed`,
  'check-edit/add-kind': () => 'an add is a fact, a phrase or a count',
  'check-edit/not-an-input': (f) => `"${f.source}" is not one of the inputs`,
  'check-edit/names-no-input': (f) => `names no input; the job has ${f.count}: ${f.list}`,
  'check-edit/no-words': () => 'no words given',
  'check-edit/no-name': () => 'no usable name',
  'check-edit/count-not-said': () => 'the job line says no number of results, so there is no count to add',
  'check-edit/on-list-look-fact': (f) => `already on the list: the look's fact "${f.fact}" is tied to your rule ${f.rule} on line ${f.line}`,
  'check-edit/on-list-rule-says': (f) => `already on the list: a ~ rule says it (line ${f.line} rule ${f.rule})`,
  'check-edit/on-list': () => 'already on the list',
  'check-edit/on-list-count': () => 'already on the list: this line has a result count',
  'check-edit/on-list-reading': () => 'already on the list: the look or an earlier reading already reads that rule',
  'check-edit/no-look-fact': (f) => `no look fact named "${f.fact}" on line ${f.line}`,
  'check-edit/reading-not-legal': () => 'not a legal reading for that fact shape',
  'check-edit/many-bounds': (f) => `your rule ${f.rule} holds more than one amount or range, so one reading would be a wrong check`,
  'check-edit/code-reads-it': (f) => `code reads your words in rule ${f.rule} itself, so that reading is not used`,
  'check-edit/not-a-count-rule': () => 'not a count rule',
  'check-edit/code-can-check': () => 'code can check it: code decides what is doable',
  'check-edit/no-reason': () => 'no reason given',
  // the person's answer to a question of the list, and the Drop / Add of a row, refused
  'check-choice/out-of-date': () => 'out of date',
  'check-choice/not-offered': () => 'that choice is not offered for this question',
  'check-choice/not-a-column': () => 'that is not one of the columns offered',
  'check-choice/needs-answer': () => 'an answer is needed',
  'check-choice/no-such-check': () => 'there is no such check on the list',
  'check-choice/already-on-card': () => 'that check is already on the card',
  'check-choice/already-dropped': () => 'that check is already dropped',
  'check-choice/yours': () => 'that check comes from a rule you wrote; edit the job to change it',
  'check-choice/codes-own': () => "that check is code's own and stays",
  'check-choice/drop-needs-card': () => 'only a check that is on the card can be dropped',
  'check-choice/add-needs-dropped': () => 'only a dropped check can be added back',
  'check-choice/add-needs-suggested': () => 'only a suggested check can be added',
  'check-choice/last-check': (f) => `Dropping that check would leave line ${f.line} with no check, so it stays.`,
  // why the panel offers no Resume for a run (src/panel/server.js resumePlanFor), and the sentence it says instead of the button
  'resume-plan/running': () => 'it is still running',
  'resume-plan/no-start': () => 'its log has no start record',
  'resume-plan/greened': () => 'it already met its goal',
  'resume-plan/ended': () => 'it ended with an answer, not a stop',
  'resume-plan/no-attempt': () => 'it never opened an attempt to continue',
  'resume-plan/expired': () => 'its checkpoint has expired',
  'resume-plan/no-spec': () => 'the signed job file is not beside this run',
  'resume-plan/worktree-gone': (f) => `its worktree folder ${f.folder} is gone`,
  'resume-plan/no-matching-spec': () => 'no signed job file beside this run matches the hash it ran under',
  'resume-plan/unavailable': (f) => `Resume is not available for this run${f.why ? ` (${f.why})` : ''}.`,
  // the Run tab's Ended block: why the run ended (src/panel/server.js endedBase)
  'run-ended/arg-missing': (f) => `The model kept leaving out the ${f.param} of ${f.tool ?? 'a tool'}, and the tool refused it every time, so the step stopped.`,
  'run-ended/arg-wrong': (f) => `The model kept sending the ${f.param} of ${f.tool ?? 'a tool'} as ${f.got === 'object' || f.got === 'array' ? `a JSON ${f.got}` : `a ${f.got ?? 'wrong type'}`}${f.expected ? ` instead of ${/^[aeiou]/.test(String(f.expected)) ? 'an' : 'a'} ${f.expected}` : ''}, and the tool refused it every time, so the step stopped.`,
  'run-ended/money-cap': (f) => `Money cap reached${f.spent === undefined ? '' : ` (${f.spent} of ${f.budget})`}.`,
  'run-ended/fix-loop': (f) => `The fix loop stopped improving (${f.strikes} of ${f.limit} tries, no check got better).`,
  'run-ended/time-cap': () => 'Time cap reached.',
  'run-ended/provider': (f) => `The AI provider failed — a connection or service fault, not a problem with your job.${f.detail ? `\nWhat it said: ${f.detail}` : ''}`,
  'run-ended/provider-other': (f) => `The AI call failed.${f.detail ? `\nWhat it said: ${f.detail}` : ''}`,
  // an answer cut off at its length limit ends provider-red too (F229), and nothing was wrong with the connection
  'run-ended/provider-cut': (f) => `The model provider failed${f.detail ? ` (${f.detail})` : ''}.`,
  'run-ended/not-delivered': () => 'Goal met, but the output could not be delivered.',
  'run-ended/you-stopped': () => 'You pressed Stop.',
  'run-ended/stalled': () => 'A step stopped making progress.',
  'run-ended/replan-cut': () => 'The replan answer was cut off at its length limit, so no new plan came back.',
  'run-ended/goal-not-met': (f) => `Goal not met — the checks said no${f.detail ? ` (${f.detail})` : ''}.`,
  'run-ended/check-broke': () => 'The check itself broke (instrument fault), not your goal.',
  'run-ended/other': (f) => `Stopped before or outside the work (code: ${f.code}).`,
  'run-row/destination-refused': () => 'the destination refused it',
  'run-row/log-gone': () => "the run's log is no longer on disk",
  // what the panel's routes answer when a request cannot be served
  'panel-reply/bad-request': () => 'bad request',
  'panel-reply/wrong-host': () => 'wrong Host — this panel answers only at its own 127.0.0.1 address',
  'panel-reply/body-too-big': (f) => `request body over ${f.max} bytes`,
  'panel-reply/internal': (f) => `internal error: ${f.message}`,
  'panel-reply/method-not-allowed': () => 'method not allowed — this route does not accept this method (GET/HEAD only)',
  'panel-reply/page-missing': () => 'panel page missing on disk',
  'panel-reply/no-such-run': () => 'no such run',
  'panel-reply/no-result-tab': () => 'no such run, or it has no result tab',
  'panel-reply/not-tickets-job': () => 'no such run, or its job is not a Tickets job',
  'panel-reply/no-such-part': () => 'no such run/part/attempt',
  'panel-reply/no-such-file': () => 'this run saved no such file',
  'panel-reply/file-gone': () => 'the saved file is gone',
  'panel-reply/file-changed': () => 'the saved file changed after the run',
  // M24 am5 item 2 (fwd v0.45.0): the head of a failed run's note on the Result tab (the page types none of it; the note's line is the check's own first gap)
  'panel-reply/why-failed': () => 'Why it failed:',
  'panel-reply/judged-gone': () => 'the file is gone',
  'panel-reply/judged-changed': () => 'the file changed after the check',
  // why a run or an imported job cannot be reused
  'reuse-refused/no-log': () => 'this run has no log on disk — nothing to reuse',
  'reuse-refused/no-signed-job': () => "this run's signed job is not on disk — nothing to reuse (change the job: Clear the card and draft a new one)",
  'reuse-refused/import-unreadable': (f) => `${f.status ?? 'this imported job cannot be read'} — re-import it before reusing it`,
  'reuse-refused/import-dependency': () => 'the imported job cannot resolve its own dependency',
  'reuse-refused/import-close-bytes': (f) => `a close script of this imported job does not match its signed bytes (${f.stages}) — refusing to reuse it`,
  // `bareloop panel` at the terminal
  'panel-start/bad-port': (f) => `--port must be a valid TCP port, got ${f.got}`,
  'panel-start/port-in-use': (f) => `bareloop panel: port ${f.port} is already in use — pass --port to use a different one (never picked automatically)`,
  'panel-start/failed': (f) => `bareloop panel: failed to start — ${f.message}`,
  // what the run's own escalation says when it refuses before any money goes out (src/planrun.js)
  'run-halt/close-unsupported': (f) => `The job's close is a ${f.type} close — the plan flow executes commands whose exit codes are truth (a staged close, a single predicate, or an authored declaration).`,
  'run-halt/close-absolute-path': () => `A close script bakes in an absolute path that exists on disk — it would judge the wrong tree by construction (F129), so ${NOTHING_RUN}.`,
  'run-halt/option-fix-close-cwd': () => 'fix the close script to read the cwd it is given, never a baked-in path',
  'run-halt/close-tampered': () => `${CLOSE_TAMPERED}, so ${NOTHING_RUN}.`,
  'run-halt/option-restore-close': () => 'restore the close script to its signed bytes',
  'run-halt/option-resign-close': () => 're-sign the close if the change is intentional (a new spec hash needs re-approval)',
  'run-halt/close-dir-required': () => `A close script reads BARELOOP_CLOSE_DIR (its own books directory, deliberately outside the patient tree) but the runner was given none — ${NOTHING_RUN}.`,
  'run-halt/option-set-close-dir': () => 'run this job through a runner that sets closeDir (run-u.mjs, or the bundle CLI)',
  'run-halt/wall-under-close-timeout': (f) => `maxWallMs (${f.wallMs}ms) is under the effective close timeout (${f.closeMs}ms) — a budget under one close cannot fund its own close, so ${NOTHING_RUN}.`,
  'run-halt/option-raise-wall-to-close': () => 'raise maxWallMs to at least the printed close timeout and rerun (a spec edit, so the new hash needs re-approval)',
  'run-halt/option-lower-close-timeout': () => 'sign a lower closeTimeoutMs override if the measured duration allows it (same re-approval)',
  'run-halt/decision-red': () => `The decision handed to this run could not be applied, so ${NOTHING_RUN}.`,
  'run-halt/option-rerun-resume': (f) => `re-run the resume with one of: ${f.decisions} (a rerun carries the text the worker converts)`,
  'run-halt/decision-no-human-stage': (f) => `this job's close has no ${f.kind} stage, so a signer's "${f.decision}" has nothing to rule on — the verdict class is a promise about the CLOSE, and only a close that asks a person can be answered by one`,
  'run-halt/decision-rerun-door': (f) => `the rerun door was taken on a previous run, and ${f.why}`,
  'run-halt/signer-paused': () => `The signer looked and paused: nothing was asked for, so ${NOTHING_RUN}. The checkpoint stands exactly as it was — the work, the plan and the money are where the paused leg left them.`,
  'run-halt/native-factory-missing': () => 'This job declares provider clipipe-subscription (native tool mode), but no native provider factory was wired into the runner.',
  'run-halt/option-wire-native': () => 'wire a native CLIPipeProvider factory (opts.nativeProvider)',
  'run-halt/option-change-provider': () => 'change the job provider to a Loop-driven one',
  'run-halt/recipe-stale': (f) => `The selected workflow${f.name ? ` "${f.name}"` : ''} is not the right KIND of recipe for this job, so it was refused before anything was spent. Reusing it is not a decision this run can make for you.`,
  'run-halt/option-rerun-cold': () => 'rerun COLD (draft a new plan from scratch)',
  'run-halt/option-select-workflow': () => 'select a different workflow from the registry',
  'run-halt/option-match-shapes': () => 'change the job spec so the shapes match (a spec edit — the new hash needs re-approval)',
  'run-halt/option-accept-then-rerun': () => 'accept that run at the review door, then rerun',
  // the levers an escalation offers when time or money ran out (src/planrun.js WALL_OPTIONS, MONEY_OPTIONS)
  'run-halt/option-raise-wall': () => 'raise maxWallMs and rerun (resume-to-cap; a spec edit, so the new hash needs re-approval)',
  'run-halt/option-revise-goal-time': () => 'revise the goal/spec so the work fits the time (same re-approval)',
  'run-halt/option-top-up-resume': () => 'top up budgetUsd and rerun with --resume (resume-to-cap; a spec edit, so the new hash needs re-approval)',
  'run-halt/option-top-up-bundle': () => 'resume is `run-u`-only in v1 — top up budgetUsd and re-fire the bundle from the start (a spec edit, so the new hash needs re-approval)',
  'run-halt/option-revise-goal-budget': () => 'revise the goal/spec so the work fits the budget (same re-approval)',
  // the run's own stops, halts and reasons after work began (src/planrun.js)
  'run-halt/stopped-in-close': (f) => `${STOPPED_BY_PERSON}${f.killed ? ' (the check that was running was killed)' : ''}`,
  'run-halt/stopped-at-round': () => `${STOPPED_BY_PERSON} (a stop request was honoured at a round boundary)`,
  'run-halt/human-stage-waiting': (f) => `The close reached its human stage and is waiting on you: ${f.ask}`,
  'run-halt/review-door': (f) => `The close minted ${f.outcome} and it STANDS. What happens to the work is yours: accept it, rerun it with your own words as the gap, or pause and come back.${f.held ? ' This is a rubric (soft-green) job, so its green earns no reuse until you accept it, whether or not a judge ran.' : ''}`,
  'run-halt/close-seed-unreadable': (f) => `The authored close measures against this run's own seed, and the seed could not be read. ${f.fault}`,
  'run-halt/option-check-git': () => 'check the repository is a git checkout with at least one commit',
  'run-halt/close-decl-red': () => 'The authored close does not validate against the repository it is about to judge — a path it names, or a population it counts, does not match the seed tree. Nothing it rendered would be trustworthy.',
  'run-halt/phase-cap-halt': (f) => `The budget gate tripped during ${f.phase} — the wallet cannot fund the plan flow.`,
  'run-halt/phase-wall-halt': (f) => `The run reached its wall-clock cap during ${f.phase}. Time ran out, not capability.`,
  'run-halt/phase-stalled': (f) => `The model stopped producing rounds during ${f.phase} and reissuing the call did not recover it.`,
  'run-halt/phase-stopped': (f) => `You stopped the run during ${f.phase}. Nothing is discarded: the work on disk stands, and a resume continues the run.`,
  'run-halt/option-resume-same-run': () => 'resume (the same run continues)',
  'run-halt/phase-interpreter-red': (f) => `The ${f.phase} phase could not be set up — the runner or a primitive it was handed is not correctly bound.`,
  'run-halt/phase-call-failed': (f) => `The ${f.phase} call failed (${f.category}) — no result exists.`,
  'run-halt/option-fix-provider-binding': () => 'fix the provider binding',
  'run-halt/step-setup-cap': (f) => `The budget gate tripped while building step "${f.step}" — the wallet cannot fund the plan flow.`,
  'run-halt/step-setup-failed': (f) => `Step "${f.step}" could not be set up (${f.category}) — the worker, gate, or index failed before the step ran.`,
  'run-halt/option-raise-budget': () => 'raise the job budget and rerun',
  'run-halt/option-fix-environment': () => 'fix the interpreter/environment',
  'run-halt/wall-after-steps': (f) => `The run reached its wall-clock cap after ${f.done} of ${f.total} steps. Time ran out, not capability.`,
  'run-halt/wall-in-step': (f) => `The run reached its wall-clock cap while step "${f.step}" was running. Time ran out, not capability — the verdict the run already has stands.`,
  'run-halt/ladder-ended-step': () => 'The ladder ended the step first',
  'run-halt/meter-ended-step': () => 'The meter stopped the step first',
  'run-halt/option-change-job-rerun': () => 'change the job and run it again',
  'run-halt/fix-loop-blind': (f) => `${f.spent} fix iteration(s) spent and the close still red. Its output carries no number this run can compare, so no progress reading exists — the retired iteration count is what bounded the loop. Continue, change approach, or stop?`,
  'run-halt/fix-loop-struck-out': (f) => `${f.strikes}/${f.limit} strikes — the fix loop stopped making progress against the close's own numbers (${f.reading}). Continue, change approach, or stop?`,
  'run-halt/option-revise-goal-reachable': () => 'revise the goal/spec so the work is reachable (a spec edit, so the new hash needs re-approval)',
  'run-halt/option-no-resume-rerun-fresh': () => 'this cannot be resumed — the close already rendered its verdict against the tree; revise the goal/spec and rerun fresh (a new hash needs re-approval)',
  'run-halt/fix-waiting-on-signer': (f) => `the close is waiting on the signer at stage "${f.stage}" — every mechanical stage passes, so fix attempt ${f.iteration} could not change the answer`,
  'run-halt/fix-wall-before-attempt': (f) => `the wall-clock cap passed before fix attempt ${f.iteration} could start. The verdict stands as the last close rendered it: ${f.verdict}${f.stage ? ` at stage "${f.stage}"` : ''}, after ${Number(f.iteration) - 1} fix iteration(s). Progress trend: ${f.trend} — ${f.reading}; ${f.lever}.`,
  'run-halt/step-variance': (f) => `step "${f.step}" consumed ${f.percent}% of the run's remaining ${f.axis} across ${Number(f.iteration) - 1} attempt(s) with its exits still red. Run progress: ${f.reading}.`,
  'run-halt/wall-before-step': (f) => `the wall-clock cap passed before step "${f.step}" attempt ${f.iteration} could start — the step was never funded to run. ${f.done} of ${f.total} step(s) completed before it. Nothing after the deadline is allowed to change the verdict the run already has.`,
  'check-reused/note': (f) => `Checks not run again: same files as the last check at ${f.time}.`,
  'attempt-cut/truncated': () => 'output cut at the token limit (max_tokens)',
  'gap/trimmed-chars': (f) => `[${f.marker} ${f.withheld} of ${f.total} characters withheld — the cap is ${f.cap}]`,
  'run-halt/trigger-exhausted': () => 'step exhausted its attempts with exits still red',
  'run-halt/trigger-variance': (f) => `the meter stopped a step that was consuming the run — ${f.reading}`,
  'run-halt/trigger-stalled': () => 'the model stopped producing rounds and reissuing the call did not recover it',
  // what a resume says when the killed run's plan no longer validates (src/planrun.js)
  'run-halt/resume-plan-red': () => 'The plan the killed run was executing no longer validates against this job spec, so the resume ran nothing. A reconstruction may re-use a plan; it may never run one the current signature does not admit.',
  'run-halt/option-rerun-no-resume': () => `rerun WITHOUT --resume (the run drafts a cold plan against the current spec — the killed run's steps are then not inherited)`,
  'run-halt/option-restore-spec': () => 'restore the spec version the dead run was signed under and resume again',
  'run-halt/resume-divergence': (f) => `${f.completed} step(s) were completed but only ${f.skipped} line up with the reloaded plan in order — the rest are RUN, never skipped on an id that does not match`,
  // a rubric step's gaps in plain words (src/rubricstep.js plainStepGap)
  'step-gap/no-results': (f) => `${f.at}: ${f.file} has no results — add one result per thing you found: {"quote": ..., "values": {...}}`,
  'step-gap/too-many-quotes': (f) => `${f.at}: the results hold too many different quotes to check (${f.measured} against a limit of ${f.limit})`,
  'step-gap/results-cannot-be-checked': (f) => `${f.at}: the results cannot be checked (${f.kind})`,
  'step-gap/results-min': (f) => `${f.at}: ${f.measured} result(s) are listed, at least ${f.limit} are required`,
  'step-gap/results-max': (f) => `${f.at}: ${f.measured} results are listed, at most ${f.limit} are allowed`,
  'step-gap/file': (f) => `${f.at}: ${f.file} ${f.why === 'missing' ? 'does not exist' : f.why === 'not-json' ? 'is not valid JSON (was it cut off?)' : f.why === 'not-object' ? 'is not a JSON object' : 'is empty'}`,
  'step-gap/text-empty': (f) => `${f.at}: "text" is missing or empty in ${f.file}`,
  'step-gap/text-max-words': (f) => `${f.at}: "text" has ${f.measured} words, at most ${f.limit} are allowed`,
  'step-gap/text-min-words': (f) => `${f.at}: "text" has ${f.measured} words, at least ${f.limit} are required`,
  'step-gap/text-max-lines': (f) => `${f.at}: "text" has ${f.measured} lines, at most ${f.limit} are allowed`,
  'step-gap/text-max-items': (f) => `${f.at}: "text" has ${f.measured} list items, at most ${f.limit} are allowed`,
  'step-gap/text-min-items': (f) => `${f.at}: "text" has ${f.measured} list items, at least ${f.limit} are required`,
  'step-gap/text-exact-items': (f) => `${f.at}: "text" has ${f.measured} list items, exactly ${f.limit} are required`,
  'step-gap/text-sections': (f) => `${f.at}: "text" is missing section(s): ${f.items}`,
  'step-gap/text-order': (f) => `${f.at}: "text" does not hold its sections in the asked order (${f.items} out of place)`,
  'step-gap/text-must-carry': (f) => `${f.at}: "text" does not carry: ${f.items}`,
  'step-gap/text-blocks': (f) => `${f.at}: "text" is not in blocks of ${f.limit} lines each carrying the asked words (${f.items})`,
  'step-gap/cites-min': (f) => `${f.at}: only ${f.measured} ${CLAIMS_LISTED} "${f.label}" in "cites", at least ${f.limit} are required`,
  'step-gap/cites-max': (f) => `${f.at}: ${f.measured} claims are listed under "${f.label}" in "cites", at most ${f.limit} are allowed`,
  'step-gap/item-quote-not-found': (f) => `${f.at}: item ${f.n}: its quote is not found word for word in the files the items name - copy the quote exactly from the file the item names`,
  'step-gap/items-cannot-be-checked': (f) => `${f.at}: the items' quotes cannot be checked (${f.kind})`,
  'step-gap/cites-nothing': (f) => `${f.at}: "cites" has nothing under "${f.label}" — list each claim with a quote copied from that input`,
  'step-gap/cites-empty': (f) => `${f.at}: "cites.${f.label}" is empty — list each claim with a quote copied from that input`,
  'step-gap/cites-unsupported': (f) => `${f.at}: ${f.measured} of ${f.limit} quotes under "${f.label}" are not found word for word in that input, or carry a number the quote lacks: ${f.items}`,
  'step-gap/cites-cannot-be-checked': (f) => `${f.at}: "cites.${f.label}" cannot be checked (${f.kind})`,
  // why a rubric step stopped before it could be graded (src/rubricstep.js gradeStep)
  'step-stop/rubric-not-built': (f) => `the rubric for job line ${f.step} could not be built: ${f.message}`,
  'step-stop/tie-not-there': (f) => `line ${f.n}'s answer is not there yet (${f.file}), so the numbers in line ${f.step}'s text cannot be tied to it`,
  'step-stop/text-numbers': (f) => `line ${f.step}: "text" has ${f.n === 1 ? '1 number that is' : `${f.n} numbers that are`} not written in the input or the job — use only numbers the input or the job writes, as they write them`,
  'step-stop/tie-numbers': (f) => `line ${f.step}: "text" has number(s) ${f.missing} that no checked quote of line ${f.from} holds — use only numbers from those quotes, written as they write them`,
  'step-stop/claim-boxes': (f) => `line ${f.step}: answer the claim boxes - ${f.file} has no "claims" object; add one box for each name the brief for this line lists under "fields"`,
  'step-stop/sheet-moved': (f) => `input ${f.names} - the saved sheet no longer gives the table this run recorded at its start`,
  'step-stop/rubric-stopped': () => 'the rubric stopped',
  // the reds of a rubric step's drafted close (src/rubricstep.js, checkRubricRules)
  'rubric-red/line-mismatch': (f) => `line ${f.line}: stage "${f.label}" reads the file for job line ${f.line} but says it serves line(s) ${f.serves}. One rubric-step stage serves exactly its own line.`,
  'rubric-red/stage-twice': (f) => `line ${f.line}: stages "${f.twin}" and "${f.label}" both read the file for job line ${f.line}. Give each job line one stage.`,
  'rubric-red/numbers-unbound': (f) => `line ${f.line}: this text step comes after the fact line(s) ${f.facts}, so every number in its text must be tied to their checked quotes. ${NOTHING_SPENT}`,
  'rubric-red/part-unsortable': (f) => `line ${f.line}: '${f.said}' can't be counted or checked against a quote. Say it as a count (words, sections, rows) or as something a quote must show.${f.factLine ? FACTS_LIMIT_HINT : ''}`,
  'rubric-red/part-judged': (f) => `line ${f.line}: this rule needs the judge, which arrives in the next build. ${NOTHING_SPENT}${f.factLine ? FACTS_LIMIT_HINT : ''}`,
  'rubric-red/part-guard': (f) => `line ${f.line}: '${f.said}' is about web sources, and this job has no web input. ${NOTHING_SPENT}`,
  'rubric-red/sheet-source': (f) => `line ${f.line}: '${f.said}' reads the sheet "${f.role}", but the job's inputs are ${f.labels}.`,
  'rubric-red/fact-source': (f) => `line ${f.line}: '${f.said}' asks for quotes from "${f.source}", but the job's inputs are ${f.labels}.`,
  'rubric-red/cited-source': (f) => `line ${f.line}: '${f.said}' asks for a quote from "${f.source}", but the job's inputs are ${f.labels}.`,
  'rubric-red/fact-twice': (f) => `line ${f.line}: '${f.said}' is a second fact list on the same line. One line has one list of facts; put them all in one. ${NOTHING_SPENT}`,
  'rubric-red/numbers-source': (f) => `line ${f.line}: the numbers in the text are tied to line(s) ${f.tied}, which are not fact lines checked before this one. ${NOTHING_SPENT}`,
  'rubric-red/fact-text': (f) => `line ${f.line}: '${f.said}' counts or quotes free text, but this line lists facts and has no text. Say it as a fact (a shape and a rule) or remove it. ${NOTHING_SPENT}`,
  'rubric-red/fact-unit-twice': (f) => `line ${f.line}: the fact '${f.name}' lists the same unit twice ('${f.a}' and '${f.b}' are the same once marks and spaces are removed). Keep one. ${NOTHING_SPENT}`,
  'rubric-red/fact-unsignable': (f) => `line ${f.line}: the facts cannot be signed: ${f.message}`,
  'rubric-red/contradiction': (f) => `line ${f.line}: '${f.first}' (${f.firstSays}) and '${f.second}' (${f.secondSays}) cannot both be met — no text has between ${f.lo} and ${f.hi} words. Change one of them. ${NOTHING_SPENT}`,
  'rubric-red/rule-dropped': (f) => `line ${f.line}: your rule "${f.rule}" is neither checked nor listed under Not checked. Make it a check (list ${f.n} in the part's "rules") or list it in "refused" as {"line": ${f.line}, "rule": ${f.n}, "reason": "..."}. ${NOTHING_SPENT}`,
  'rubric-red/fact-unmarked': (f) => `line ${f.line}: the limit on fact "${f.name}" (${f.bounds}) is not in the words the person wrote, so it is the AI's own number. Set "aiProposal": true on that fact so the card says "AI's proposal — check it". ${NOTHING_SPENT}`,
  'rubric-red/fact-onesided': (f) => `line ${f.line}: fact "${f.name}" is a time limit the AI made up, and a one-sided limit lets the other end through (a 10 PM flight passes "not a red-eye"). Use a range: "op": "between" with "lo" and "hi". ${NOTHING_SPENT}`,
  // why a ~ rule's limit is left Not checked (src/rubricstep.js readLimit)
  'limit-read/time-negated': () => 'a one-sided or negated time (before, after, not) is not a range code can read',
  'limit-read/time-twelve-hour': () => 'a 12-hour time (am or pm) is not read, write it like 06:00',
  'limit-read/time-many': () => 'more than one time range in the rule',
  'limit-read/time-none': () => 'no range between two times in the rule',
  'limit-read/time-backwards': () => 'a range whose end is not after its start is not read',
  'limit-read/money-negated': () => 'a negated limit (not, except, without) is not read',
  'limit-read/money-none': () => 'no amount with a currency sign or word in the rule',
  'limit-read/money-many': () => 'more than one amount in the rule',
  'limit-read/money-backwards': () => 'a range whose end is not above its start is not read',
  'limit-read/money-no-direction': () => 'the rule gives an amount but no direction (under, over, at most, at least, between)',
  'limit-read/shape': () => 'code reads a limit only for money or time',
  'limit-read/other-currency': () => 'the amount is in another currency than the page fact',
  // the Not-checked lines and the fence row of the check list (src/rubricstep.js)
  'rule-not-checked/rule': (f) => `line ${f.line}: ${f.text ? `"${f.text}"` : `rule ${f.rule}`} — ${f.reason}`,
  'not-checked/prose': () => 'what the text says — you judge it at Accept',
  'fence-row': (f) => `${f.said ? `"${f.said}"` : `rule ${f.rule}`} \u2014 kept by the write fence: ${f.place} is outside the places the run may change`,
  // why the checks shown are not the checks the signed close runs (src/rubricstep.js)
  'list-mismatch/row-no-check': (f) => `a row points at a check the close does not run: ${f.keys}`,
  'list-mismatch/check-no-row': (f) => `a check in the close has no row: line ${f.where}`,
  'list-mismatch/list': (f) => `The list of checks does not match the signed close (${f.parts}). ${NOTHING_SIGNED_WORDS} — draft again.`,
  'list-mismatch/shown-not-signed': (f) => `shown to you but not in the signed close: ${f.what}`,
  'list-mismatch/signed-not-shown': (f) => `in the signed close but not shown to you: ${f.what}`,
  'list-mismatch/shown': (f) => `The checks you were shown do not match the checks the signed close would run (${f.parts}). ${NOTHING_SIGNED_WORDS} — draft again.`,
  // why a signed fact's quote does not pass, in plain words (src/facts.js plainFactItem)
  'fact-item/quote-not-found': (f) => `${f.at}: the quote is not found word for word in "${f.source}"`,
  'fact-item/empty-quote': (f) => `${f.at}: the quote is empty — copy the words from "${f.source}" that hold the facts`,
  'fact-item/quote-too-long': (f) => `${f.at}: the quote is too long — copy only that one result's own words, not more`,
  'fact-item/numbers': (f) => `${f.at}: the number ${f.detail} is not in the quote the way the value writes it — write each value as the quote writes it (for example "9:27 AM", not "09:27")`,
  'fact-item/value-bound': (f) => `${f.who}: the value in the quote is ${f.side} what the rule allows${f.limit}`,
  'fact-item/value-none': (f) => `${f.who}: the quote holds no ${f.shape}${f.after}`,
  'fact-item/value-many': (f) => `${f.who}: the quote holds more than one ${f.shape} — quote only the words that hold this one`,
  'fact-item/value-malformed': (f) => `${f.who}: a ${f.shape} in the quote is not written in a form the check can read`,
  'fact-item/anchor-missing': (f) => `${f.who}: the label "${f.anchor}" is not in the quote`,
  'fact-item/anchor-ambiguous': (f) => `${f.who}: the label "${f.anchor}" is in the quote more than once`,
  'fact-item/until-missing': (f) => `${f.who}: "${f.until}" does not follow the label "${f.anchor}" in the quote`,
  'fact-item/phrase-missing': (f) => `${f.who}: the quote does not say "${f.detail}"`,
  'fact-item/none-found': (f) => `${f.who}: the quote says none of ${f.words}`,
  'fact-item/none-found-plain': (f) => `${f.who}: the quote says none of the words`,
  'fact-item/claim-value-missing': (f) => `${f.who}: no value was given in \"values\"`,
  'fact-item/claim-value-malformed': (f) => `${f.who}: the value is not written as a value of this kind`,
  'fact-item/claim-value-absent': (f) => `${f.who}: the value is not in the quote as a whole word`,
  'fact-item/claim-value-unknown': (f) => `${f.who}: this value is not one of the signed facts`,
  'fact-item/value-mismatch': (f) => `${f.who}: the value is not what the quote holds (${f.detail})`,
  // the reds of a signed job spec and the refusals of the model name (src/job.js validateJob, resolveWorkerModel)
  'job-red/old-judge': () => 'This job was made with PASS/FAIL examples or the old judge, which are gone. Draft it fresh.',
  'job-red/tool-name': (f) => `names ${f.named}, which is not a plain tool name`,
  'job-red/names-twice': (f) => `names "${f.name}" twice`,
  'job-red/plain-no-mcp': () => 'a "plain" job takes no "mcp" server',
  'job-red/needs-mcp': (f) => `a "${f.type}" job needs an "mcp" server`,
  'job-red/tickets-only': () => 'belongs to a Tickets MCP job',
  'job-red/watch-no-mcp': () => `watches tickets read through the job's "mcp" tools, but the job lists no "mcp" server`,
  'job-red/watch-field': (f) => `names ${f.named}, which is not a field that can be watched (${f.watchable})`,
  'job-red/steps-retired': () => 'operator-authored steps[] was deleted (PRD v1.32) — a job declares goal/verdictType/close and the AGENT authors the steps. hitl and soft-green return as a Layer 3 decision, rebuilt in this shape',
  'job-red/goal-missing': () => 'a job declares goal/verdictType/close — the agent authors the steps',
  'job-red/close-type': (f) => `menu: ${f.menu} — a close is data, never code`,
  'job-red/close-field': (f) => `not a ${f.type} field (script bodies and minting claims land here)`,
  'job-red/nested-quantifier': (f) => `nested unbounded quantifier (e.g. (a+)+ , (\\d*)* , (x+){1,}) — a catastrophic-backtracking footgun that can hang ${f.evaluator}, untimed (F49). It runs in bareloop's own process, so the hang blocks the event loop the stall fuse lives on (F67) and the run dies to the outside watchdog looking like a model stall; rewrite without a repeated group inside a repeat`,
  'job-red/cmd-quotes': () => 'quote characters are inexpressible: cmd runs as whitespace-split argv, no shell',
  'job-red/cmd-whitespace': () => 'leading/trailing whitespace — argv splits on whitespace and an empty argv[0] cannot spawn; honest refusal beats a silent misparse',
  'job-red/pattern-no-group': () => 'no capture group — the count is read from group 1, so this pattern would crash every close',
  'job-red/pattern-many-groups': (f) => `${f.groups} capture groups — the count is read from group 1 only; use exactly one capture group and non-capturing (?:…) branches`,
  'job-red/min-floor': () => 'integer >= 1 — a floor of 0 is satisfied by judging nothing, which is the check it is meant to make',
  'job-red/no-stages': () => 'a non-empty ordered list of named stages — a job with nothing to run is ungated spend',
  'job-red/stage-field': (f) => `not a stage field (script bodies, close types and minting claims land here); fields: ${f.fields}`,
  'job-red/stage-name': () => 'kebab-case slug',
  'job-red/stage-name-twice': (f) => `"${f.name}" is already a stage name — check-passes(name) would be ambiguous`,
  'job-red/stage-offer': () => 'boolean — omit it (the default) unless the stage cannot stand alone as a ruler',
  'job-red/stage-needs': () => 'non-empty array of EARLIER stage names — omit the field when the stage stands alone',
  'job-red/stage-needs-unoffered': () => 'a stage that is never offered has no chain to run — needs and offer:false are incoherent together',
  'job-red/stage-needs-later': (f) => `must name stages declared BEFORE this one (a prerequisite that has not run yet cannot be one): ${f.bad} — earlier stages: ${f.earlier}`,
  'job-red/stage-direction': (f) => `"up" or "down" — up means higher is better (a rate of good things caught), down means lower is better (a count of bad things remaining); omit for down (the default)`,
  'job-red/verdict-locked': (f) => `"${f.type}" is declared-but-locked — not at this rung (admitted: ${f.admitted}); this red IS the admission evidence, never a grant`,
  'job-red/close-twice': () => 'a job declares EITHER a command close (close) OR an authored declaration (closeDecl) — never both. Two closes are two arbiters, and the close is the only truth',
  'job-red/hierarchy-declared': (f) => `verdictType ${f.type} demands a ${f.demanded}-class close; an authored declaration admits ${f.admits} only — every live kind is a mechanical measurement, and the two judgment kinds are locked out of the catalogue (PRD §7)`,
  'job-red/close-missing': () => 'declared green with nothing to run it — preflight validates the declaration, never infers',
  'job-red/hierarchy-close': (f) => `verdictType ${f.type} demands a ${f.demanded}-class close; ${f.close} admits ${f.admits} only (a rubric can never be hard — PRD §7)`,
  'job-red/checks-retired': () => 'hand-authored checks are retired — declare the close as an ordered list of named stages and the check menu derives from it (the agent references them with check-passes(name)); a stage that cannot stand alone sets offer:false, one that needs an earlier stage names it in needs',
  'job-red/tool-locked': (f) => `"${f.tool}" is locked-but-listed — this red IS the admission evidence, never a grant; granted menu: ${f.menu}`,
  'job-red/tools-no-read': () => 'the tools this job was signed with must include at least one that can read \u2014 the first look at the job only reads, and write and store tools alone leave it blind',
  'job-red/tool-unknown': (f) => `unknown tool(s) ${f.unknown} — menu: ${f.menu}`,
  'job-red/model-mismatch': (f) => `spec names model "${f.spec}" but --model resolved to "${f.flag}" — the signed spec wins; a mismatched --model flag is refused, never silently overridden. Drop --model or point it at the same model.`,
  'job-red/model-none': () => 'no model is named — a job carries its own model, or the run is given --model <id> (one ticked in Settings > Providers with both prices)',
  'job-red/wall-bounds': (f) => `integer milliseconds >= ${f.min} (one close timeout). Enforcement is a between-round deadline, measured as maxWallMs + closeStages x closeTimeoutMs (design addendum 1: loop.stop() cannot cut an in-flight call; W5: every close stage runs under the full timeout), so a budget under one close cannot fund its own close and the advertised number would be more wrong than right`,
  'job-red/close-timeout-bounds': (f) => `integer milliseconds >= ${f.floor} (the arbiter's floor) — a signed override may sit above the autoset estimate, never below the floor every close timeout has always had`,

  // the schedule card's own look at a new-ticket schedule (src/ticketschedule.js), said when it refuses
  'ticket-look/not-tickets-job': () => endNothingChanged('Only a Tickets MCP job can start on a new ticket.'),
  'ticket-look/input-not-in-job': (f) => endNothingChanged(`The input "${f.input}" is not one of this job's Inputs, so no new ticket can start a run from it.`),
  'ticket-look/input-not-list': (f) => endNothingChanged(`The input "${f.input}" is not a ticket list (a GitHub issues page), so no new ticket can start a run from it.`),
  'ticket-look/no-look-tool': (f) => endNothingChanged(`This job's signed tools do not include ${f.tool}, the tool that looks for new tickets, so a new ticket cannot start a run. Draft the job again as a Tickets MCP job.`),
  // the question box's refusals of an answer (src/questionbox.js); a refusal leaves the question open and writes nothing
  'choice-refused/bad': () => endNothingSaved('That answer is not one of the choices.'),
  'choice-refused/not-offered': () => endNothingSaved('That choice is not offered for this question.'),
  'choice-refused/out-of-date': () => endNothingSaved('This page is out of date. Reload it and answer again.'),
  'choice-refused/no-rule': () => endNothingSaved('That question is about the job line, not one of your ~ rules, so there is nothing to drop.'),
  'choice-refused/pick-column': () => endNothingSaved('This question has a list to choose from: pick one of the columns, or Drop it.'),
  'choice-refused/blank': () => 'An answer is needed here \u2014 there is no skip. Type it in the box and press Send.',
  // the settings routes (src/panel/settingsroutes.js): what a refused save or check says
  'settings-read/config-broken': () => BROKEN_CONFIG,
  'settings-save/config-broken': () => endNothingSaved(BROKEN_CONFIG),
  'settings-key/not-set': () => 'No key set for this provider.',
  'settings-key/bad': () => 'The key has a space or a line break in it. Fix it in your keys file, then reload keys.',
  'settings-test/no-base-url': (f) => `Type a Base URL for ${f.slot} in Settings.`,
  'settings-test/no-models': () => 'The provider did not list any models.',
  'settings-refused/unknown-provider': () => 'That provider is not known.',
  'settings-save/cached-price': () => endNothingSaved('Cached input has no price of its own: it is priced as input.'),
  'settings-save/pick-model': () => endNothingSaved('Pick a model line.'),
  'settings-save/bad-shape': () => endNothingSaved('Pick an API shape from the list.'),
  'settings-save/bad-base-url': () => endNothingSaved('The Base URL must start with http:// or https://.'),
  'settings-save/bad-legacy-max-tokens': () => endNothingSaved('The legacy max_tokens tick must be on or off.'),
  'settings-save/nothing-to-save': () => 'Nothing to save.',
  'settings-save/bad-path': (f) => endNothingSaved(String(f.why)),
  'settings-save/path-listed': () => endNothingSaved('That path is already in the list.'),
  'settings-save/path-unknown': () => endNothingChanged('That path is not one you added.'),
  'settings-open/path-sent': () => "The keys folder is opened from the panel's own settings; a path cannot be sent. Nothing was opened.",
  'settings-check/pick-one': () => endNothingStarted('Pick an MCP to check.'),
  'settings-check/not-listed': () => endNothingStarted('That MCP is not in the list.'),
  'settings-check/remote': (f) => endNothingStarted(`${remoteServer(f.server)}.`),
  'settings-check/shadowed': () => endNothingStarted('An earlier path has an MCP with this name, so this one is not used.'),
  'settings-check/already-checking': () => 'That MCP is being checked right now.',
  'settings-check/log-failed': () => 'The check ran but its result could not be saved.',
  'settings-check/no-answer': () => 'The server did not answer in time.',
  'settings-check/not-started': () => 'The server did not start.',
  'settings-check/gone': () => 'The server is not in the list any more.',
  'settings-check/failed': () => 'The check failed.',
  'settings-refused/no-such-route': () => 'Settings cannot do that. Keys are typed into your keys file by hand.',
  'settings-money/bad-limit': () => 'the monthly limit must be a number above 0 (leave it blank for no limit)',
  // the schedule routes (src/panel/schedules.js): a set refused, with nothing changed
  'schedule-set/no-such-run': () => endNothingChanged('That run is not in the list.'),
  'schedule-set/bad-trigger': (f) => endNothingChanged(`${f.say}.`),
  'schedule-set/bad-card': (f) => endNothingChanged(`${f.error}.`),
  'schedule-set/bad-destination': (f) => endNothingChanged(withoutNotSpent(String(f.problem))),
  'trigger-sign/file-trigger': () => CARD_TRIGGERS,
  'trigger-sign/repo-file-trigger': () => REPO_FILE_TRIGGER,
  'trigger-sign/trigger-unusable': (f) => String(f.message),
  'schedule-set/spec-not-valid': (f) => endNothingChanged(`The job this would sign is not valid (${joined(Array.isArray(f.reds) ? f.reds.map((/** @type {{code: string, path: string}} */ r) => `${r.code} at ${r.path}`) : f.reds, '; ')}).`),
  'schedule-set/spec-not-the-good-run': () => endNothingChanged('The job this would sign is not the one that had the good run.'),
  // the schedule's fire and the ticket "Run it anyway" doors (src/panel/schedules.js): why a start refused, with nothing started
  'schedule-fire/no-schedule': () => endNothingStarted('This job has no schedule any more.'),
  'schedule-fire/gave-up': () => endNothingStarted('This schedule gave up and is waiting for you.'),
  'schedule-fire/already-started': () => 'This one was already started or given up on.',
  'schedule-fire/busy': () => 'A run of this job is still going. This one starts when it is done.',
  'schedule-fire/monthly-exhausted': () => 'Not enough money left this month for this run.',
  'ticket-run/job-unreadable': (f) => endNothingStarted(`This skipped ticket's signed job cannot be read (${String(f.error ?? 'its run is gone from the list').replace(/\.$/, '')}), so it cannot be run from here.`),
  'ticket-run/bad-number': () => endNothingStarted('The ticket number must be a whole number from 1 up.'),
  'ticket-run/busy': () => endNothingStarted('A run of this job is still going.'),
  'ticket-run/no-room': () => endNothingStarted("This month's limit has no room for this job's cap."),
  'ticket-run/not-started-now': () => endNothingStarted('The job could not start this ticket now.'),
  'ticket-run/no-ticket-schedule': (f) => endNothingStarted(`Job "${f.job}" has no ticket schedule, so Run it anyway has nothing to start it from.`),
  // signing a schedule with its job (src/panel/schedules.js): what a refused sign says, and what a sign that could not arm says
  'schedule-sign/no-name': () => endNothingSigned('This job has no name a schedule can be kept under.'),
  'schedule-sign/bad-trigger': (f) => endNothingSigned(`${f.say}.`),
  'schedule-sign/already-has-schedule': (f) => endNothingSigned(hasScheduleWords(f.job)),
  'schedule-sign/copy-changed': () => endNothingSigned(COPY_CHANGED),
  'schedule-sign/not-armed': (f) => `The schedule is signed but not armed yet: ${f.message}.`,
  'schedule-set/folder-missing': (f) => `the folder of ${f.path} does not exist`,
  'schedule-set/monthly-note': (f) => `${f.refusal}. Each run is checked against the monthly limit when it starts.`,
  'schedule-queue/dropped': (f) => `${f.name} was waiting to run and did not: ${f.why === 'schedule-changed' ? 'the schedule was changed to watch something else' : 'the schedule was cancelled'}.`,
  // a start that refused (src/panel/schedulestart.js): a scheduled fire, a file's turn or a ticket's, said with nothing started
  'start-refused/file-name': (f) => endNothingStarted(`The file name ${JSON.stringify(f.path)} has a line break or a space at its end, which the job form cannot carry. Rename the file.`),
  'start-refused/no-file-input': () => endNothingStarted('The saved schedule has no input for the file to replace.'),
  'start-refused/differs': () => endNothingStarted('This run would differ from what you signed by more than its input.'),
  'start-refused/copy-changed': () => endNothingStarted(COPY_CHANGED),
  'start-refused/origin-gone': () => endNothingStarted('The good run this schedule was made from is gone from the list, so its saved job cannot be read.'),
  'start-refused/destination': (f) => endNothingStarted(withoutNotSpent(String(f.problem))),
  'start-refused/file-gone': (f) => endNothingStarted(`The file ${f.path} is not there (${f.say}).`),
  'start-refused/file-changed': (f) => endNothingStarted(`The file ${f.path} changed before its turn.`),
  'start-refused/input-gone': (f) => endNothingStarted(`The input "${f.label}" is not there (${f.value}).`),
  'start-refused/key-not-set': () => endNothingStarted("The key for this job's model is not set up. Put it in your keys file and tick the model in Settings > Providers."),
  'start-refused/model-pick': (f) => endNothingStarted(`${withoutNotSpent(String(f.say))}.`).replace(/\.\./g, '.'),
  'start-refused/key-missing': (f) => endNothingStarted(`${f.env} is not set up: put its key in your keys file.`),
  'start-refused/inputs-unreadable': (f) => endNothingStarted(`${f.error}.`),
  'start-refused/session-refused': (f) => endNothingStarted(withoutNotSpent(String(f.error))).replace(/\.\. /g, '. '),
  'start-refused/packages-missing': () => endNothingStarted("Packages are missing in the job's copy."),
  'start-refused/prepare-slow': () => endNothingStarted('Getting the job ready took too long.'),
  'start-refused/prepare-failed': (f) => endNothingStarted(`The job could not be made ready: ${f.reason}.`),
  'start-refused/sign-failed': (f) => endNothingStarted(`${f.error ?? 'The run did not start'}.`).replace(/\.\./g, '.'),
  'start-refused/launch-failed': (f) => endNothingStarted(`The run could not be launched (${f.message}).`),
  'start-refused/refused-at-once': (f) => endNothingStarted(`The run was refused as it started${f.line}.`),
  'start-refused/could-not-start': (f) => endNothingStarted(`The run could not start (${f.message}).`),
  // an older run's saved job, refused by a door (src/panel/authorroutes.js OLD_JOB_*_WORDS: reuse, resume, accept, rerun, pause)
  'old-run/reuse': () => "This run was made by an older bareloop. Its saved job doesn't pass today's checks, so it can't be reused. Start a new job instead.",
  'old-run/other': (f) => `This run was made by an older bareloop. Its saved job doesn't pass today's checks, so it can't be ${f.what}. Use Reuse workflow on a newer run, or start a new job.`,
  // the start of a drafting session and the panel's author routes (src/panel/authorroutes.js)
  'start-session/old-job': (f) => `${f.words} ${NOTHING_SPENT}`,
  'start-session/live': () => 'an authoring session is already live \u2014 one at a time',
  'start-session/no-new-ticket': (f) => `${f.say} ${NOTHING_SPENT}`,
  'start-session/inputs-check-failed': (f) => `could not check the inputs: ${f.message}`,
  'author-route/no-models': () => 'Tick a model in Settings > Providers.',
  'author-route/no-such-run-to-reuse': () => 'no such run to reuse',
  'author-route/no-such-session': () => 'no such session',
  'author-route/held-by-schedule': () => 'This run was started by a schedule and is waiting for your Accept. Accept it first, then it can be reused.',
  'author-route/run-anyway-failed': (f) => endNothingStarted(`could not run it anyway: ${f.message}.`),
  'author-route/check-change-failed': () => 'could not change that check',
  // signing a prepared session (src/panel/authorroutes.js signRun)
  'sign-refused/not-prepared': (f) => `session is not prepared (phase=${f.phase}) \u2014 nothing to sign`,
  'sign-refused/hash-mismatch': () => 'spec hash mismatch \u2014 refusing to sign',
  'sign-refused/no-spec': () => 'no resolved spec on disk \u2014 refusing to sign',
  'sign-refused/monthly-unreadable': () => 'could not read the signed spec to check the monthly limit \u2014 refusing to sign',
  'sign-refused/plan-unreadable': () => 'could not read the signed spec to compare it with the plan you were shown \u2014 refusing to sign',
  'sign-refused/no-schedule-door': () => 'this panel cannot keep a schedule, so the job was not signed',
  'sign-refused/schedule-unreadable': () => 'could not read the signed spec to sign its schedule \u2014 refusing to sign',

  // the Import page's folder picker and its import route (src/panel/importroutes.js)
  'import-path/not-text': () => 'the path must be text',
  'import-path/too-long': () => 'that path is too long',
  'import-path/bad-character': () => 'that path has a character no folder name can have',
  'import-path/other-home': () => "only ~ and ~/\u2026 are understood, not another user's home",
  'import-path/not-absolute': () => 'use an absolute path (starting with / or ~)',
  'import-path/no-folder': (f) => `no such folder: ${f.path}`,
  'import-path/cannot-open': (f) => `could not open ${f.path} (${f.code})`,
  'import-path/not-a-folder': (f) => `not a folder: ${f.path}`,
  'import-route/cannot-read': (f) => `could not read ${f.path} (${f.code})`,
  'import-route/no-such-job': () => 'no such imported job',
  'import-route/not-clean': (f) => `${f.path} is not a clean exported job folder \u2014 ${Array.isArray(f.reds) ? (f.reds.length > 0 ? f.reds.map((/** @type {{code: string, path: string}} */ x) => `${x.code} (${x.path})`).join('; ') : 'it has no list of its files') : f.reds}`,
  'import-route/record-failed': (f) => `could not record the import: ${f.message}`,

  // a shape job's answer: one item red as a sentence (src/shapewords.js plainShapeItem); `at` is "item N", `field` the field's name in quotes
  'shape-item/not-object': (f) => `${f.at} is not an object with named fields`,
  'shape-item/item-unreadable': (f) => `${f.at} could not be read`,
  'shape-item/unknown-field': (f) => `${f.at}${f.field === undefined ? '' : `: ${f.field}`} has a field "${f.key}" that the job does not ask for`,
  'shape-item/too-long': (f) => `${f.at}: ${f.field} is too long (${f.n} ${SHAPE_UNIT_WORDS[/** @type {'chars'|'words'} */ (f.unit)] ?? f.unit}, at most ${f.bound})`,
  'shape-item/too-short': (f) => `${f.at}: ${f.field} is too short (${f.n} ${SHAPE_UNIT_WORDS[/** @type {'chars'|'words'} */ (f.unit)] ?? f.unit}, at least ${f.bound})`,
  'shape-item/entries-over': (f) => `${f.at}: ${f.field} has ${f.n} entries, at most ${f.bound} are allowed`,
  'shape-item/entries-under': (f) => `${f.at}: ${f.field} has ${f.n} entries, at least ${f.bound} are required`,
  'shape-item/too-many': (f) => `${f.at}: ${f.field} has too many entries to check (${f.n} against a limit of ${f.limit})`,
  ...Object.fromEntries(Object.entries(SHAPE_REASON_WORDS).map(([reason, words]) => [`shape-item/${reason}`, (/** @type {Facts} */ f) => `${f.at}: ${f.field} ${words}`])),
  // the three relations between the fields of one item (bareguard 0.39 compare / requiredWhen / uniqueBy): the check row, as the person reads it, and the red as one sentence (src/shapewords.js reads the red, src/shaperows.js writes the row)
  'shape-relation/compare': (f) => `${fieldWords(f.field)} ${compareWords(f.op, f.kind, false)} ${fieldWords(f.to)}`,
  'shape-relation/required-when': (f) => `if ${fieldWords(f.trigger)} is ${listWords(f.values, 'or')}, ${fieldWords(f.target)} is given`,
  'shape-relation/unique': (f) => `no two items share ${listWords(f.fields, 'and', fieldWords)}`,
  // a number field that reads the number standing right before its unit words (bareguard 0.41 `quantity`): the check row's words
  'shape-field-words/quantity': (f) => `a number followed by ${listWords(f.unit, 'or')}`,
  'shape-item/compare-failed': (f) => `${f.at}: ${fieldWords(f.field)} ${compareWords(f.op, f.kind, true)} ${fieldWords(f.to)}`,
  'shape-item/compare-unlike': (f) => (f.to === undefined ? `${f.at}: ${fieldWords(f.field)} is read in a different currency than the field it is compared with` : `${f.at}: ${fieldWords(f.field)} and ${fieldWords(f.to)} use different currencies`),
  'shape-item/missing-when': (f) => `${f.at}: ${fieldWords(f.field)} is missing (${f.values === undefined ? `${fieldWords(f.trigger)} says it is needed` : `${fieldWords(f.trigger)} is ${listWords(f.values, 'or')}`})`,
  'shape-item/duplicate-of': (f) => (f.fields === undefined ? `${f.at} has the same values as item ${f.first} in the fields that must differ` : `${f.at} has the same ${listWords(f.fields, 'and', fieldWords)} as item ${f.first}`),
  // a shape job's answer: a whole-field gap as a sentence (src/shapewords.js plainShapeGap); `field` is the answer field's name in quotes
  'shape-gap/missing': (f) => `${f.at}: ${f.file} has no ${f.field} list — give a list of items, one object per item`,
  'shape-gap/unreadable': (f) => `${f.at}: ${f.field} in ${f.file} could not be read`,
  'shape-gap/not-a-list': (f) => `${f.at}: ${f.field} in ${f.file} is not a list (it is ${measuredWords(f.measured)}) — give a list of items`,
  'shape-gap/too-many': (f) => `${f.at}: ${f.field} lists too many items to check (${f.measured} against a limit of ${f.limit})`,
  'shape-gap/too-many-entries': (f) => `${f.at}: ${f.field} holds too many list entries to check (${f.measured} against a limit of ${f.limit})`,
  'shape-gap/count-under': (f) => `${f.at}: ${f.field} lists ${f.measured} item(s), at least ${f.limit} are required`,
  'shape-gap/count-over': (f) => `${f.at}: ${f.field} lists ${f.measured} item(s), at most ${f.limit} are allowed`,
  'shape-gap/more-problems': (f) => `${f.at}: and ${f.more} more problem(s) in the items`,
  'shape-gap/cannot-check': (f) => `${f.at}: the items cannot be checked (${f.kind})`,

  // the reds of an authored close declaration (src/declaredclose.js validateCloseDecl) and the stop of a declared close with nothing to measure against
  'close-decl/class-absent': (f) => `the verdict class the user picked \u2014 one of ${joined(f.classes, ' | ')}. It selects this close's mandatory guard battery, which has no default and is never inferred`,
  'close-decl/class-locked': (f) => `"${f.picked}" is declared-but-locked: v1 builds a guard battery for ${joined(f.live, ', ')} only, and a close cannot be validated against a battery that does not exist \u2014 validating it against another class's guards would sign a close nobody checked`,
  'close-decl/unknown-field': (f) => `not a closeDecl field (script bodies, seed refs and fixed thresholds all land here); fields: ${joined(f.fields, ', ')}`,
  'close-decl/genre-follows-lang': (f) => `menu: ${joined(f.genres, '|')} \u2014 a close's genre follows its language (${f.expected} for "${f.lang}"), and a genre with no guard battery must refuse rather than author a close without the guards it cannot supply`,
  'close-decl/lang-menu': (f) => `menu: ${joined(f.langs, '|')} \u2014 the language selects the genre's guard battery and its environment, both of which are ours and neither of which has a default`,
  'close-decl/genre-env-object': () => 'the genre environment this close was authored under, as an object of non-empty string values \u2014 it records what the ARBITER injected, and nothing else belongs in it',
  'close-decl/genre-env-not-owned': (f) => `the ${f.lang} genre does not own ${f.name} \u2014 this field records the genre's own injection only (${Array.isArray(f.owned) ? (f.owned.length ? f.owned.join(', ') : 'this genre owns none') : f.owned}), never an environment of its own`,
  'close-decl/genre-env-empty': (f) => `${f.name} is recorded with no value \u2014 an empty variable is not the same instruction as an unset one, and the genre never builds one`,
  'close-decl/genre-env-ungrounded': (f) => `${f.name} is recorded as the genre's own injection but "${f.element}" matches nothing in the seed tree \u2014 the arbiter builds this value by joining source prefixes it already filtered against the listing, so a path the tree does not contain is not one it can have written`,
  'close-decl/needs-seed': () => 'a declared close needs both the repository it judges (cwd) and the seed it measures against (seedRef) \u2014 neither has a default, because a defaulted baseline grades a tree nobody chose',

  // the shell's own close faults and loop stops (src/ralph.js CLOSE_FAULTS and the escalations of the middle's throws); the options that name a lever of the run's money or time are the run-halt rows
  'close-fault/failed': () => 'The close itself cannot run \u2014 no verdict is trustworthy until it is fixed.',
  'close-fault/option-fix-close': () => 'fix the close command',
  'close-fault/timed-out': () => 'The close ran but never finished judging \u2014 it hit the timeout and was killed. It did not fail; it did not answer.',
  'close-fault/option-raise-timeout': () => 'raise the close timeout',
  'close-fault/option-faster-close': () => 'make the close faster',
  'close-fault/killed': () => 'The close died by signal (OOM, or an external kill) \u2014 it rendered no judgment, so its exit tells you nothing about the tree.',
  'close-fault/option-rerun-killed': () => 're-run (a transient kill)',
  'close-fault/option-fix-environment': () => 'fix the close environment (memory, sandbox limits)',
  'close-fault/crashed': () => 'The close exited without judging anything \u2014 it crashed rather than failed. Its exit code is NOT a verdict, in either direction.',
  'close-fault/option-fix-crash': () => 'fix what makes the close crash at startup',
  'close-fault/option-fix-argv': () => 'fix the close argv',
  'close-fault/option-lower-floor': () => 'lower the declared judgment floor if the suite legitimately shrank',
  'close-fault/tampered': () => `${CLOSE_TAMPERED}, so no verdict from it can be trusted.`,
  'loop-halt/cap-halt': (f) => `Budget gate tripped mid-run (${f.message}). Continue with a higher cap, change approach, or stop?`,
  'loop-halt/option-change-middle': () => 'change the middle/harness',
  'loop-halt/gate-red': () => 'The gate denied an action mid-run \u2014 the harness asked for something outside its scope.',
  'loop-halt/option-widen-scope': () => 'widen the write scope deliberately',
  'loop-halt/provider-red': () => 'The provider path failed mid-run (transport, not logic) \u2014 no verdict exists and the spend for the failed call is unknown (F6).',
  'loop-halt/step-variance': () => 'A step consumed a large share of the run with its exits still red \u2014 the meter stopped it before another attempt.',
  'loop-halt/option-replan': () => 'let the planner re-allocate what is left (replan)',
  'loop-halt/wall-halt': () => 'The run reached its wall-clock cap \u2014 time ran out, not capability. Nothing is discarded: the last verdict rendered stands, and the stop is the checkpoint.',
  'loop-halt/stopped-step': () => 'You stopped the run. Nothing is discarded: the work on disk stands, and a resume re-enters this step.',
  'loop-halt/step-stalled': () => 'The model stopped producing rounds and reissuing the call did not recover it \u2014 a stall, not a fault.',
  'loop-halt/hitl-pause': () => 'The close reached its human stage \u2014 the run is paused, decision-ready, and the clock is stopped.',
  'loop-halt/option-rerun-gap': () => 'rerun (your words become the gap the worker converts)',
  'loop-halt/option-pause-keeps': () => 'pause (the checkpoint keeps, and it resumes)',
  'loop-halt/middle-broke': () => 'The middle itself broke \u2014 no harness verdict is trustworthy until it is fixed.',
  'loop-halt/ladder-struck-out': (f) => `${f.strikes}/${f.limit} strikes \u2014 the step stopped making progress. ${f.brief} Continue, change approach, or stop?`,
  'loop-halt/runs-spent': (f) => `${f.spent}/${f.spent} runs spent, close still red. Continue, change approach, or stop?`,
  'loop-halt/option-raise-run-cap': () => 'raise the cap and rerun',

  // the drafter's try-3 questions the machine drops (src/authorflow.js normalizeQuestions): why each one was dropped, for the draft's log
  'question-drop/not-a-list': () => 'questions is not a list',
  'question-drop/not-a-failed-line': (f) => `line ${f.line} is not a line the previous try's checks failed on`,
  'question-drop/blank': () => 'blank question',
  'question-drop/rule-and-new': (f) => `line ${f.line}: the question names both a rule and new`,
  'question-drop/rule-or-new': (f) => `line ${f.line}: the question names neither a rule nor new`,
  'question-drop/no-such-rule': (f) => `line ${f.line} has no rule ${f.rule}`,
  'question-drop/over-limit': () => "beyond the machine's limit",
  // the interview of a verdict class that has none, or is locked (src/authorflow.js questionSet)
  'interview-set/none': (f) => `no interview set for verdict class "${f.verdictType}" — one of ${joined(f.classes, ', ')}`,
  'interview-set/locked': (f) => `the "${f.verdictType}" interview set is LOCKED — that class is declared-but-locked in v1 and admission refuses it before its questions are ever asked`,
  // the drafting reds before any money is spent (src/authorflow.js authorClose): the survey, the class, the language, the listing, the genre's environment
  'author-survey/cap-and-call-failed': (f) => `the authoring cap was reached here AND the survey call itself failed — both are true, and raising the cap will not repair the second: ${f.reason}`,
  'author-survey/cap-and-incomplete': (f) => `the authoring cap was reached here AND the survey came back incomplete — both are true: the cap refused the round that could have repaired it: ${f.reason}`,
  'author-survey/cap-only': (f) => `the survey stopped on the authoring cap, not on anything it read: ${f.reason}`,
  'author-survey/absent': (f) => `the survey is ${f.state}${f.reason ? ` (${f.reason})` : ''} — an absent facts object is never "no special facts are needed", and there is nothing to author from`,
  'class-unsupported/not-on-menu': (f) => `"${f.verdictType}" is built and still runs, but it is NOT ON THE AUTHORING MENU — this flow drafts ${joined(f.menu, ', ')} only. Its class moved to fwdloop; an existing close of this class still validates and still executes, but no new one is drafted here`,
  'class-unsupported/locked': (f) => `"${f.verdictType}" is a named but LOCKED verdict class — v1 admits ${joined(f.menu, ', ')} only, and a class with no guard battery must refuse rather than author a close without the guards it cannot supply`,
  'class-unsupported/not-a-class': (f) => `"${f.verdictType}" is not a verdict class — the menu is ${joined(f.classes, ' | ')}, and nothing derives a class from the answers`,
  'genre-unsupported': (f) => `no TYPES genre data for language "${f.lang}" — one of ${joined(f.langs, ', ')}. A genre with no guard battery must refuse, never author a close without the guards it cannot supply`,
  'listing-absent': () => 'the seed listing is empty — without it nothing can tell a real path from an invented one',
  'genre-env-unavailable': (f) => `the ${f.lang} genre owns ${f.name} and this patient supplies nothing to build it from — it is a fact the interview cannot give and the repository does not state, it moves no seed number, and a close signed without it grades a different checkout`,
  // the authoring cap's two stops, and the faults of one drafting try (src/authorflow.js authorClose)
  'author-cap/unpriced': (f) => `the authoring cap cannot be enforced: ${f.nullCostCalls} unpriced call(s) and ${f.unpricedRounds} unpriced round(s) make the total spend unknown, against a $${f.ceilingUsd} cap (${f.spent} is the part that is known). A cap that cannot see the spend cannot hold it, so the run stops rather than spend on a guess.`,
  'author-cap/spent': (f) => `the authoring cap is spent: ${f.spent} against a $${f.ceilingUsd} cap. The next call was never made, so nothing was cut off mid-flight and everything paid for is saved. Raise the cap and run again, or read what is saved and stop.`,
  'plan-red/own-gate': (f) => `The plan code built from your checks did not pass its own gate (${f.problems}). That is a fault in the build, not in your job: nothing was spent on a close.`,
  'author-try/check-could-not-run': (f) => `a check could not run at the starting point (${joined(f.names, ', ')})`,
  'author-try/no-check-failing': () => 'no check was failing at the starting point, so none of them could tell a finished job from an unfinished one',

  // why the authoring scout's survey (src/authorscout.js classifySurvey) or its look at the inputs came back absent
  'survey-absent/call-failed': (f) => `the first look at your repo failed: ${f.error}`,
  'survey-absent/empty': () => 'the survey came back EMPTY and nothing failed to explain it — the scout did not complete',
  'survey-absent/short': (f) => `survey ${f.bytes} bytes < ${f.min} — the scout did not complete`,
  'survey-absent/no-artifact': (f) => `no artifact in the survey: ${f.red}`,
  'survey-absent/non-object': () => 'the survey parsed to a non-object',
  'survey-absent/empty-object': () => 'the survey parsed to an EMPTY object — that is the scout not completing, never "no special facts are needed"',
  'survey-absent/unpriced': () => 'the survey was never asked for: spend could not be priced, so the cap could not be enforced',
  'survey-absent/after-attempts': (f) => `${f.reason} — after ${f.attempts} attempts`,
  'scout-not-asked/spent': (f) => `the ${f.what} was never asked for: the $${f.ceilingUsd} cap was already spent`,
  'look-absent/cost-cap': (f) => `the look stopped on the cost cap before it reported: ${f.halt}`,
  'look-absent/call-failed': (f) => `the look call failed: ${f.error}`,
  'look-absent/no-report': () => 'the look ended without a report',

  // the reds of an authored declaration (src/authoring.js validateDeclaration): the picture of what the validator needs, then each stage's faults
  'declaration-red/listing-absent': () => 'a non-empty seed file listing (git ls-tree -r --name-only <seed>) — without it nothing can tell a real path from an invented one, and a validator that skips that check reports a declaration it never examined',
  'declaration-red/listing-conflict': () => 'deferListing was declared AND a listing was supplied — a caller that both defers the tree-grounded half and hands over a tree does not know which gate it is running',
  'declaration-red/guards-absent': () => "the picked class's mandatory guards (classGuards) — D5 is the load-bearing decision of this design and it cannot be validated away by handing the validator nothing to check against",
  'declaration-red/class-absent': (f) => `the verdict class the user picked — one of ${joined(f.classes, ' | ')}. It is what a composition promises to stay at or below, and nothing derives it from the declaration`,
  'declaration-red/env-ownership-absent': () => 'the env names this genre injects (genreOwnedEnvNames) — pass [] for a genre that owns none; omitting it leaves a model-authored MYPYPATH-class variable unexamined',
  'declaration-red/notes': () => 'an array of non-empty strings — what the author could not express, kept with the artefact it is about',
  'declaration-red/stages-missing': () => 'a non-empty ORDERED array of stages — they run in the order you declare them',
  'declaration-red/too-many-stages': (f) => `${f.count} stages exceeds the limit of ${f.max}`,
  'declaration-red/stage-name-slug': (f) => `"${f.name}" is not a lowercase-hyphenated slug`,
  'declaration-red/stage-name-twice': (f) => `stage name "${f.name}" is declared twice — two stages under one name are one trend series over two populations (F84)`,
  'declaration-red/locked-kind': (f) => `"${f.kind}" is a named but LOCKED kind — declaring it is recorded demand, never an admission; it does not run in v1`,
  'declaration-red/unknown-kind': (f) => `"${f.kind}" is not in the catalogue — kinds: ${f.kinds}`,
  'declaration-red/class-over-pick': (f) => `stage "${f.label}" uses "${f.kind}", which can only render a ${f.kindClass} verdict, and this job is declared ${f.picked}. The class the user picked is a PROMISE: a composition may use kinds at or below it and never above it, because a judgment ruler running under a machine-checkable promise is a fake-hard verdict — refused here rather than upgraded silently`,
  'declaration-red/second-files-changed': (f) => `stage "${f.label}" is a second files-changed stage — "${f.owner}" already declares which files this job may change. Stages are ANDed, so two of them mean the intersection of two prefix sets, which is itself a prefix set and already says the same thing in one stage; what a second one does add is a second answer to what this job's scope IS`,
  'declaration-red/second-human-confirms': (f) => `stage "${f.label}" is a second human-confirms stage — "${f.owner}" already asks the person. One signer, one judge (ruling 4), asked ONCE at the end: a second door is a second verdict, and the run has no way to say which of them was the one it stopped for`,
  'declaration-red/human-stage-offered': (f) => `stage "${f.label}" is a ${f.kind} stage and offers itself as an in-run check. A person (or a paid judge) is never an in-run ruler (ruling 5): the agent may never use one to decide a step, and this is refused rather than quietly rewritten to offer: false`,
  'declaration-red/human-stage-not-last': (f) => `stage "${f.label}" asks a person and is not the LAST stage. The close is first-red-wins, so every stage after this one would never run: the person would be shown an incomplete evidence package and the mechanical stages behind them would be silently deleted (the composition law: mechanical first, human last)`,
  'declaration-red/param-required': (f) => `${f.kind} requires ${f.param} (${f.shape})`,
  'declaration-red/param-unknown': (f) => `"${f.param}" is not a parameter of ${f.kind} — the catalogue is the only source of parameter names`,
  // a declaration's links to the person's numbered job lines (src/authoring.js checkJobLines)
  'declaration-red/guard-has-fromline': (f) => `stage "${f.label}" is a mandatory guard and carries no fromLine — to say it covers a job line, list it in "guardLines" as {"guard": "${f.label}", "lines": [N]}`,
  'declaration-red/fromline-shape': (f) => `stage "${f.label}" has fromLine ${f.fromLine} — a non-empty array of job line numbers, e.g. [1] or [1, 3]`,
  'declaration-red/fromline-twice': (f) => `stage "${f.label}" lists a job line twice in fromLine ${f.fromLine}`,
  'declaration-red/fromline-unknown-line': (f) => `stage "${f.label}" has fromLine ${f.fromLine}, but the job has lines ${joined(f.known, ', ')} only`,
  'declaration-red/fromline-missing': (f) => `stage "${f.label}" does not say which job lines it serves — give it fromLine: [N, ...] (${joined(f.known, ', ')}); only a mandatory guard carries none`,
  'declaration-red/guard-not-mandatory': (f) => `"${f.guard}" is not a mandatory guard${Array.isArray(f.names) && f.names.length ? ` — the always-on guards are ${f.names.join(', ')}` : ''}`,
  'declaration-red/guard-listed-twice': (f) => `guard "${f.guard}" is listed twice in guardLines — give it one entry with all its lines`,
  'declaration-red/guard-line-twice': (f) => `guard "${f.guard}" lists a job line twice in ${f.lines}`,
  'declaration-red/guard-unknown-line': (f) => `guard "${f.guard}" has lines ${f.lines}, but the job has lines ${joined(f.known, ', ')} only`,
  'declaration-red/refused-unknown-line': (f) => `refused line ${f.line}, but the job has lines ${joined(f.known, ', ')} only`,
  'declaration-red/line-uncovered': (f) => `job line ${f.line} has no stage and no refusal. Give it a stage whose fromLine lists ${f.line}, or list it in "refused" as {"line": ${f.line}, "reason": "..."} — a note does not cover a line`,
  // the genre's environment, the patterns, the command, the population and the paths of one stage (src/authoring.js checkKind, checkPaths, checkEnvComplete)
  'declaration-red/genre-env-missing': (f) => `${f.name} is recorded as the genre's own injection and this stage spawns a process, so it must carry it — the arbiter injects into every env-capable stage, and a stage that comes back without it grades whatever the ambient environment resolves to, silently and with no number that moves`,
  'declaration-red/genre-env-fixed': (f) => `${f.name} is the genre's own variable and its value is fixed by the genre, not by the declaration: expected ${JSON.stringify(f.expected)}, declared ${JSON.stringify(f.declared)}`,
  'declaration-red/genre-env-not-ours': (f) => `${f.name} is set by the genre, not by the declaration — this is a fact the interview cannot supply and the repository does not state`,
  'declaration-red/nested-quantifier': (f) => `/${f.pattern}/ carries a nested quantifier — rejected statically (F49); rewrite it without one`,
  'declaration-red/bad-regex': (f) => `/${f.pattern}/ is not a valid regular expression: ${f.message}`,
  'declaration-red/unnamed-population': (f) => `stage "${f.label}" counts over a scoped job (${f.via}) with no include/exclude filter — that mixes the job's own population with everything else under one stage name, and the two land in one trend series (F84)`,
  'declaration-red/duplicate-population': (f) => `stage "${f.label}" measures the same population as "${f.owner}" — same command, same parser, same scope. One population is one stage (F84); two names over one number are two trend series that can never disagree`,
  'declaration-red/baseline': (f) => `one of ${joined(f.baselines, ' | ')} — the close stores the counting rule, never a number you measured (D12)`,
  'declaration-red/human-ask': () => 'the plain question the signer answers while looking at the finished result — a human stage with nothing to ask is the bare "approve?" ruling 2 forbids',
  'declaration-red/no-checker': (f) => `"${f.kind}" is in the catalogue but has no checker`,
  'declaration-red/path-is-file': (f) => `"${f.raw}" is spelled as a directory but the seed tree says ${f.norm} is a file`,
  'declaration-red/path-not-in-listing': (f) => `"${f.raw}" matches nothing in the seed tree${f.nearby} — a path is read off the repository, never derived from what a file sounds like it should be called`,
  'declaration-red/path-nearby': (f) => ` (under ${f.parent === '' ? 'the repository root' : f.parent} the seed tree has: ${joined(f.shown, ', ')}${f.more ? `, and ${f.more} more` : ''})`,
  // the mandatory guards of a declaration (src/authoring.js checkGuards)
  'declaration-red/guard-missing': (f) => `the genre's "${f.guard}" guard is not in the declaration — mandatory guards are shown to the user and cannot be removed (D5)`,
  'declaration-red/guard-kind': (f) => `the "${f.guard}" guard is a ${f.guardKind}; this declares ${f.declaredKind}`,
  'declaration-red/guard-param-fixed': (f) => `the "${f.guard}" guard's ${f.param} is genre property and is fixed: expected ${JSON.stringify(f.expected)}`,
  'declaration-red/guard-param-extra': (f) => `the "${f.guard}" guard does not take ${f.param} — adding one narrows what the guard covers, and a guard that covers less is not a stricter guard`,
  // the deny floor of a declared command (src/authoring.js deniedCommandReason)
  'command-floor/outside-repo': (f) => `"${f.cmd}" names a program outside the repository — a declared close runs the patient's own tools, reached relatively or through the project's runner, never an absolute path (which grades a different machine than the one that signed it)`,
  'command-floor/denied': (f) => `"${f.cmd}" resolves to "${f.base}", which is on the deny floor — shells, destructive and system commands, fetch-and-run vectors and program indirection are blocked outright (PRD v1.57 §3). A close names the patient's own instrument; it never names a program that can undo the patient`,

  // a name that is not a field of the thing it is written in (src/rubricstep.js, src/facts.js, src/placerule.js, src/sheetclaims.js): `what` names the thing, `fields` lists the allowed ones when the red does
  'not-a-field': (f) => `"${f.field}" is not a field of a ${f.what}${f.fields ? ` — fields: ${f.fields}` : ''}`,



  // what one exit check of a step says when it is not met (src/exits.js evalOne)
  'exit-eval/not-written': (f) => `${f.path} was not written (does not exist)`,
  'exit-eval/empty': (f) => `${f.path} is empty — a zero-byte artifact is not progress`,
  'exit-eval/pattern-mismatch': (f) => `${f.path} exists but does not match the declared pattern ${f.pattern}`,
  'exit-eval/no-snapshot': (f) => `no pre-step snapshot for ${f.scope} — the tree-changed instrument is unwired (instrument fault, not worker inaction)`,
  'exit-eval/unchanged': (f) => `0 files changed under ${f.scope} — the tree is byte-identical to the step start (an identical re-write is not a change)`,
  'exit-eval/files-changed': (f) => `${f.changed} file(s) changed under ${f.scope}`,
  'exit-eval/not-json': (f) => `${f.path} is not valid JSON: ${f.message}`,
  'exit-eval/check-unwired': (f) => `check "${f.name}" cannot run — runCheck is not wired (instrument fault: an unrunnable check is a stop, never a silent pass)`,
  'exit-eval/check-red': (f) => `check "${f.name}" red: ${f.gap}`,
  'exit-eval/check-crashed': (f) => `check "${f.name}" crashed the seam: ${f.message}`,
  'exit-eval/unknown-type': (f) => `unknown exit type "${f.type}" — the evaluator cannot judge it (fail closed)`,

  // the reds of a fact part against the words of its input (src/factwords.js): the sentence after "line N: ", before the closing "Nothing was signed."
  'fact-word/dropped': (f) => `fact "${f.name}": the ${f.what} ${JSON.stringify(f.word)} cannot be used. ${f.why}`,
  'fact-word/label-off-kept': (f) => `fact "${f.name}": the label ${JSON.stringify(f.label)} is not one of the labels the page words for "${f.src}" kept. A label is picked from those, never typed${f.some ? `: ${f.some}` : ' (there are none - leave the label out)'}.`,
  'fact-word/label-off-list': (f) => `fact "${f.name}": the label ${JSON.stringify(f.label)} is not one of the labels the input "${f.src}" holds before a ${f.shape}. A label is picked from that list, never typed${f.some ? `: ${f.some}` : ' (the list is empty - leave the label out)'}.`,
  'fact-word/label-missing': (f) => `fact "${f.name}": the label ${JSON.stringify(f.label)} is not in the input "${f.src}".`,
  'fact-word/label-rare': (f) => `fact "${f.name}": the label ${JSON.stringify(f.label)} is in the input "${f.src}" only ${f.seen} time${f.seen === 1 ? '' : 's'}, but this line asks for ${f.n} results, so a label that sits in each result must be there at least ${f.n} times. Pick a label from the list that is counted ${f.n} or more times.`,
  'fact-word/form-unsigned': (f) => `the fact ${JSON.stringify(f.name)} must sign ${f.field} ${JSON.stringify(f.value)}, as the page look found.`,
  'fact-word/until-missing': (f) => `fact "${f.name}": ${JSON.stringify(f.until)} is not in the input "${f.src}". Copy the closing words from the input, or leave them out.`,
  'fact-word/phrase-missing': (f) => `fact "${f.name}": ${f.shown} is not in the input "${f.src}". Copy the words the input really uses, or remove the check.`,
  'fact-word/phrase-rare': (f) => `fact "${f.name}": the words ${f.shown} are in the input "${f.src}" only ${f.seen} time${f.seen === 1 ? '' : 's'}, but this line asks for ${f.n} results - each result's own quote must say them. Pick words every result says, or drop this check.`,
  'fact-word/unit-missing': (f) => `fact "${f.name}": the unit ${JSON.stringify(f.unit)} is not in the input "${f.src}". Copy the words the input really uses.`,
  'fact-word/currency-missing': (f) => `fact "${f.name}": the currency ${JSON.stringify(f.currency)} is not in the input "${f.src}". Copy the sign the input really uses.`,
  'fact-word/unread': (f) => `the input "${f.source}" could not be read here to prove the words against it.`,

  // why a run's work branch could not be prepared (src/workbranch.js prepareWorkBranch)
  'work-branch/name-not-ours': (f) => `the work branch name ${JSON.stringify(f.name)} is not a bareloop work branch (${f.pattern}) — a run never works on a branch it was handed`,
  'work-branch/no-repo': (f) => `the work branch cannot be created in ${f.workdir}: ${f.err}`,
  'work-branch/recorded-not-ours': (f) => `the recorded work branch ${JSON.stringify(f.name)} is not a bareloop work branch (${f.pattern}) — this resume would continue on a branch the run does not own`,
  'work-branch/gone': (f) => `the work branch ${JSON.stringify(f.name)} this run was killed on no longer exists in ${f.workdir} — the resume stops rather than starting a new branch beside work it cannot see`,
  'work-branch/cannot-return': (f) => `could not return to the work branch ${JSON.stringify(f.name)} in ${f.workdir}: ${f.err}`,
  'work-branch/all-taken': (f) => `every work-branch name from ${JSON.stringify(f.from)} through ${JSON.stringify(f.through)} is already taken in ${f.workdir} — sweep the patient's old work branches rather than letting the runner walk further`,
  'work-branch/cannot-create': (f) => `could not create the work branch ${JSON.stringify(f.name)} in ${f.workdir}: ${f.err}`,

  // why an MCP server cannot read a ticket (src/ticketmcp.js); the ticket list look (src/triggertickets.js) says the same words
  'ticket-mcp/not-started': (f) => `${f.server} did not start: ${f.why}`,
  'ticket-mcp/home-folder': (f) => `the home folder could not be used (${f.why})`,
  'ticket-mcp/not-offered': (f) => `${f.server} does not offer ${f.tool}${f.pullNote ? ' (its GitHub server needs the pull_requests toolset enabled)' : ''}`,
  'ticket-mcp/tool-failed': (f) => `${f.server}: ${f.tool} failed: ${f.why}`,
  'ticket-mcp/no-token': () => 'GitHub token unavailable — the server asked for a login (is pass locked?)',
  'ticket-mcp/remote': (f) => remoteServer(f.server),
  'ticket-mcp/bad-number': (f) => `ticket number ${JSON.stringify(f.number)} is not ${f.words}`,
  'ticket-mcp/tool-not-listed': (f) => `the job does not list ${f.tool}, the tool that reads ${f.what}`,
  'ticket-mcp/returned-nothing': (f) => `${f.server}: ${f.tool} returned nothing for ${f.url}`,

  // the look at a ticket list for new tickets (src/triggertickets.js lookTickets, recordLook, reasonFor, recordAnyway)
  'ticket-look/pull-list': (f) => `${f.url} is a pull request list; the new-ticket look reads an issues list`,
  'ticket-look/no-list': () => 'no ticket list in the answer',
  'ticket-look/no-list-empty': () => 'no ticket list in the answer (it was empty)',
  'ticket-look/no-list-text': (f) => `no ticket list in the answer: ${f.text}`,
  'ticket-look/list-empty': (f) => `the list at ${f.url} came back empty; an empty list is unreadable, not "no new tickets"`,
  'ticket-look/too-many-pages': (f) => `more than ${f.max} pages of new tickets in one look`,
  'ticket-look/unreadable': () => 'it could not read the list',
  'ticket-look/ignored': (f) => `ignored ${f.count} ticket number${f.count === 1 ? '' : 's'} over ${f.max}: ${f.numbers}`,
  'ticket-look/label-added': (f) => `label added: ${f.label}`,
  'ticket-look/label-removed': (f) => `label removed: ${f.label}`,
  'ticket-look/already-queued': (f) => `Ticket #${f.number} is already queued.`,

  // why a run cannot be exported as a bundle (src/runexport.js checkExportable, exportRun); the sentence every refusal of a job that is not a repo job starts with is said once
  'export-run/no-log': (f) => `"${f.name}" has no log file on this machine any more (${f.where})`,
  'export-run/not-green': (f) => `"${f.name}" did not end green (${f.outcome}) — only a green run can be exported`,
  'export-run/no-signed-spec': (f) => `the signed job file for "${f.name}" is not beside its log, or none matches the hash it ran under`,
  'export-run/uses-mcp': (f) => `"${f.name}" uses an MCP${f.server ? ` (${f.server})` : ''}, and a job that uses an MCP cannot be exported`,
  'export-run/rubric-job': (f) => `${EXPORT_REPO_ONLY}: "${f.name}" is a rubric job, graded by a judge (${f.verdictType})`,
  'export-run/page-link': (f) => `${EXPORT_REPO_ONLY}: "${f.name}" reads a page link`,
  'export-run/no-source': (f) => `"${f.name}" has no record of what it worked on (source.json), so its kind cannot be told`,
  'export-run/not-repo': (f) => `${EXPORT_REPO_ONLY}: "${f.name}" works on a plain ${f.kind}, not a repo`,
  'export-run/no-plan': (f) => `"${f.name}" saved no plan (${f.file}) — a run that was already green at start has none, so it cannot be exported`,
  'export-run/plan-mismatch': (f) => `the plan saved by "${f.name}" was made under a different signed job file than the one beside it`,
  'export-run/bad-name': (f) => `"${f.name}" is not a run name — it looks like: my-job (run-3)`,
  'export-run/no-such-run': (f) => `no run named "${f.name}" in the run list`,
  'export-run/no-cost': (f) => `cannot read what "${f.name}" cost: its log's ending record carries no spend figure`,
  'export-run/cost-incomplete': (f) => `cannot read whether the cost of "${f.name}" is complete: its log's ending record does not say`,
  'export-run/no-time': (f) => `cannot read how long "${f.name}" took: its log's time stamps are missing or unreadable`,
  'export-run/no-rounds': (f) => `cannot read how many rounds "${f.name}" took: its log shows spend but no round records`,
  'export-run/no-folder': (f) => `cannot read which folder "${f.name}" worked in: its run-list row records none`,
  'export-run/bridge-invalid': (f) => `the run's record did not make a valid bridge: ${f.problems}`,
  'export-run/stage-failed': (f) => `could not stage the bridge: ${f.problems}`,


  // a draft that has used all its revises (src/revises.js reviseRefusal)
  'revise-limit': (f) => `This draft has used its ${f.max} revises. Start over: it keeps the boxes and gives ${f.max} new revises. Nothing was sent.`,

  // why the settings file (config.json) cannot be read or a change to it is refused (src/config.js)
  'config-problem/not-json': (f) => `${f.file} is not readable JSON (${f.code}) — fix or remove it`,
  'config-problem/not-object': (f) => `${f.file} must hold a JSON object — fix or remove it`,
  'config-problem/in-file': (f) => `${f.file}: ${f.bad} — fix or remove it`,
  'config-problem/learning-hints': () => 'learningHints must be true or false',
  'config-problem/keys-object': () => 'keys must be an object of key variable names',
  'config-problem/models-object': () => 'models must be an object of key variable names',
  'config-problem/bad-key-name': (f) => `"${f.env}" is not a key variable name`,
  'config-problem/key-row-object': (f) => `keys.${f.env} must be an object`,
  'config-problem/monthly-limit': () => 'monthlyLimitUsd must be a number above 0 (remove the limit to have none)',
  'config-problem/secret-value': (f) => `config.json never holds a key value — a secret-shaped string at ${f.paths} was refused (keys live in ~/.config/bareloop/.env)`,
  // the model lines and MCP paths of a settings row (src/config.js modelsProblem, mcpPathProblem)
  'config-problem/models-list': () => 'The model list must be a list of lines.',
  'config-problem/model-line-object': () => 'Each model line must be an object.',
  'config-problem/model-name': (f) => `The model name ${f.bad}.`,
  'config-problem/model-twice': (f) => `The model "${f.model}" is listed twice.`,
  'config-problem/use-on-off': () => 'Use must be on or off.',
  'config-problem/price-pair': () => 'Fill both price boxes or clear both.',
  'config-problem/price-number': () => 'A price must be a number, 0 or more.',
  'config-problem/price-to-tick': () => 'Fill both prices to tick this model.',
  'config-problem/model-field': (f) => `A model line has no "${f.field}" field.`,
  'config-problem/mcp-paths-list': () => 'The MCP paths must be a list of file paths.',
  'config-problem/mcp-path-line': () => 'Each MCP path must be one line of at most 500 characters.',
  'config-problem/mcp-path-full': (f) => `The MCP path "${f.path}" must be a full path (it starts with /).`,
  'config-problem/mcp-path-twice': (f) => `The MCP path "${f.path}" is listed twice.`,

  // why a page could not be fetched as text (src/pagefetch.js fetchPageText, attemptOnce); a bad address, a login in the link and a secret in the link use the `source-unreadable` rows
  'page-fetch/not-http': (f) => `${f.url} is not an http or https address`,
  'page-fetch/reader-missing': (f) => `the page reader (barebrowse) could not be loaded: ${f.message}`,
  'page-fetch/no-answer': (f) => `no answer inside ${f.seconds} seconds`,
  'page-fetch/not-text': (f) => `${f.href} did not come back as text`,
  'page-fetch/bot-challenge': (f) => `${f.href} asked for a human check (a bot challenge), so the page could not be read`,
  'page-fetch/too-short': (f) => `${f.href} came back with ${f.size === 0 ? 'no text' : `only ${f.size} characters of text`} (less than ${f.min}) - the page did not load, or holds nothing to read`,
  'page-fetch/header-only': (f) => `${f.href} came back with only the site's own header and menus - the page did not load its content, so there is nothing to read`,
  'page-fetch/unreadable': (f) => `${f.href} could not be read: ${f.message}`,
  'page-fetch/tried-times': (f) => `${f.error} (tried ${f.times} times)`,

  // the reds of a sheet part's checks (src/sheetclaims.js sheetShapeReds)
  'sheet-check/id-twice': (f) => `"${f.id}" names two checks; give each check its own id`,
  'sheet-check/claim-is-box': (f) => `the claim name "${f.claim}" is the name of an answer box or of a step-file key, so the worker would confuse the box with its name; use another name (for example "ageDays", not "days")`,

  // the reds of a shape part's fields (src/shaperows.js shapeShapeReds)
  'shape-field/relation-field-absent': (f) => `a relation names ${f.names}, which the shape does not hold`,
  'shape-field/name-twice': (f) => `the field name "${f.name}" is used twice`,
  'shape-field/fact-key': (f) => `"${f.name}" is a key of the fact results on this line, so it cannot name a shape field`,
  'shape-field/cite-needs': (f) => `items that are cited carry "${f.need}" as required text (the cite reads it)`,
  'shape-field/max-below-min': () => 'maxItems is below minItems',
  'shape-field/bareguard-refuses': (f) => `bareguard refuses this shape: ${f.message}`,

  // ITEM33-BUILD "Addendum 2026-12-24" (src/changedinput.js): a file input that is no longer the run's frozen copy; `note` is the one owner of the NOTE prefix
  'changed-input/changed': (f) => `The file ${f.name} has changed. These results are from the copy taken at ${f.at}.`,
  'changed-input/gone': (f) => `The file ${f.name} is no longer at ${f.path}. These results are from the copy taken at ${f.at}.`,
  'changed-input/unreadable': (f) => `The file ${f.name} could not be checked for changes.`,
  'changed-input/note': (f) => `NOTE: ${f.sentence}${f.reuse ? ' To use the new file, press Reuse workflow.' : ''}`,
  // why a review door's decision is refused or has nothing to do (src/reviewdoor.js)
  'review-door/no-timestamp': () => 'the door carries no readable timestamp, and an unknown age is not a young one — the decision cannot be honoured on a record nobody can date',
  'review-door/expired': (f) => `the door was opened ${f.days} days ago and a door keeps for ${f.ttlDays} days — it has expired on its own, which is exactly what nobody having to decide looks like`,
  'review-door/none': () => 'this run opened no review door — its verdict stands on its own, and there is nothing here to dispose of (a green-class run opens one only when the runner asks: --review-door)',
  'review-door/tree-moved': () => 'the tree moved under the signer',
  'review-door/already-green': () => 'already-green: the run minted no row of its own, so the door records nothing and releases nothing — accept confirms a verdict, it never mints one',
  'review-door/no-mechanical-stage': () => 'this close has no mechanical stage — there is nothing a machine can re-prove, so the accept rests on the person',
  'review-door/close-tampered': (f) => `the close script's bytes no longer match its signed sha256 (close-tampered) — the accept is refused rather than re-run against a script nobody vouched for. ${f.detail}`,
  'review-door/no-seed': () => 'this run left no seed on its spine (`close-decl.seedRef`), and a declared close measures against a seed — re-proving against a guessed baseline would grade a tree nobody chose',
  'review-door/stage-red': (f) => `the close's mechanical stage "${f.stage}" no longer passes on this tree (${f.verdict}) — the tree moved under you, so the accept is refused rather than applied to work you did not read. ${f.gap}`,

  // why a bundle cannot be exported, read, run with these caps or trusted (src/bundle.js exportBundle, readBundle, checkEnvelope, verifyBlessing, checkBundleDeps)
  'bundle-red/close-alternatives': () => 'close and closeDecl are alternatives — a spec declares one',
  'bundle-red/close-required': () => 'a non-empty ordered close stage list (or a closeDecl) is required to export',
  'bundle-red/outdir-not-dir': () => 'exists and is not a directory',
  'bundle-red/outdir-not-empty': () => 'exportBundle never merges into an existing directory',
  'bundle-red/registry-unreadable': () => 'the registry could not be read',
  'bundle-red/no-bridge-at-hash': (f) => `neither "${f.job}" nor its shape fork "${f.fork}" in ${f.registryDir} carries a green at this spec's current hash (${f.hash}…) — export ships a run that actually happened, never an unproven draft`,
  'bundle-red/close-cmd': (f) => `must be "node <absolute path>.mjs …" — got ${f.got}`,
  'bundle-red/close-collision': (f) => `"${f.name}" is already claimed by ${f.other} — two different close scripts cannot share one basename in a flat close/ directory`,
  'bundle-red/close-no-source': (f) => `closeScripts has no source for ${f.script}`,
  'bundle-red/close-import-plain': (f) => `${f.script}: "${f.raw}" is not a plain named import this bundle can verify — a default/namespace/side-effect/dynamic import, or a relative import outside src/ (close/ ships only the named script, so a sibling file would be missing from the bundle)`,
  'bundle-red/close-import-unexported': (f) => `${f.script} imports "${f.name}" from bareloop's src, which src/index.js does not export`,
  'bundle-red/close-absolute-path': (f) => `${f.script}: bakes in the absolute path "${f.literal}" — a close judges the cwd the runner gives it, never a path baked into the script (F8/F129)`,
  'bundle-red/close-sha-mismatch': (f) => `${f.script}: signed sha256 ${f.signed}… does not match the script bytes being packed (${f.actual}…) — re-sign before exporting`,
  'bundle-red/not-a-directory': () => 'not a directory',
  'bundle-red/hash-differs': (f) => `stored ${f.stored} vs recomputed ${f.recomputed}`,
  'bundle-red/cap-raise': (f) => `${f.value} exceeds the bundle's signed ${f.field} (${f.signed}) — a raise needs your yes: type yes when asked, or pass --yes`,
  'bundle-red/blessing-stale': (f) => `blessed ${f.blessed} vs bundle ${f.manifest} — re-export and re-approve`,
  'bundle-red/deps-missing': (f) => `close scripts cannot resolve their own "bareloop" dependency — run: cd ${f.dir} && npm install`,

  // why a saved workflow (a bridge) is refused, held or not reusable (src/bridges.js validators, the reuse gate and the door)
  'bridge-red/history-mismatch': (f) => `${f.greens} green row(s) but ${f.versions} version(s) — a green mints exactly one version and a red mints none (R1)`,
  'bridge-red/quarantine-mismatch': (f) => `the versions hold [${f.versions}] and the green rows hold [${f.greens}] — one hold, two halves: they are minted together and released together, so a difference is not a state this record can be in`,
  'bridge-red/unknown-cost-complete': () => 'an unknown cost cannot be a complete spend (F6)',
  'bridge-red/verdict-class': (f) => `the class this run was signed under, one of ${joined(f.classes, ' | ')} — it decides whether this green is held; an unrecognised one is a typo, and a typo must not mint an unheld judged green`,
  'bridge-red/held': (f) => `held: ${f.held === 1 ? 'its green was' : `all ${f.held} of its greens were`} rendered by the judged floor and no signer has accepted one yet — a judged green earns no reuse until a person takes the door and accepts it`,
  'bridge-red/no-version': () => 'no version to reuse',
  'bridge-red/no-row-for-run': (f) => `this workflow holds no GREEN row for run "${f.runid}", so there is no disposition to record and nothing to release. A door answers a run that earned a row — an already-green run, a red and a casualty all earned none, and accept mints nothing`,
  'bridge-red/not-a-bridge': () => 'not a bridge entry',
  'bridge-red/not-a-job': () => 'not a job spec',
  'bridge-red/verdict-not-green': (f) => `this job declares ${JSON.stringify(f.verdictType)}; a v1 bridge is minted by a green verdict only`,
  'bridge-red/close-names': (f) => `bridge close [${f.stored}] vs this job's close [${f.stages}] — same names in the same order is v1's definition of the same kinds`,
  'bridge-red/no-verbs': () => 'the bridge does not record the verbs it used, so they cannot be judged against the signed menu',
  'bridge-red/verbs-outside': (f) => `${f.outside} outside this job's signed menu [${f.menu}] — the agent never widens its own grant`,
  'bridge-red/registry-missing': () => 'the registry path is operator-supplied and is never conjured — create it, or point at the right one',

  // the stops of the launcher (`bareloop install`, `update`, `start`, `stop`, the menu: src/launcher.js); a person runs these on the command line
  'launcher/node-too-old': (f) => `bareloop needs node ${f.min} or newer; this is node ${f.version}.`,
  'launcher/left-alone': (f) => `${f.problem}. Install did not touch it.`,
  'launcher/npm-unreachable': () => 'Could not reach npm to check. Try again later.',
  'launcher/update-failed': (f) => `The update did not finish. Run it yourself: ${f.manual}`,
  'launcher/port-silent': (f) => `Port ${f.port} is taken and not answering. To see what holds it: lsof -i :${f.port}. If it is a stuck bareloop, end it: kill <pid>`,
  'launcher/no-free-port': (f) => `Every port from ${f.first} to ${f.last} is taken by something else, so the panel was not started.`,
  'launcher/start-failed': (f) => `Could not start the panel: ${f.message}`,
  'launcher/no-answer': (f) => `The panel did not answer within ${f.seconds} seconds. See ${f.logFile}.`,
  'launcher/stop-option': (f) => `Unknown option ${JSON.stringify(f.option)} — bareloop stop takes only --yes. It stops every panel it finds.`,
  'launcher/no-pid': (f) => `The panel at ${f.url} reported no usable pid, so it was not stopped.`,
  'launcher/stop-failed': (f) => `Could not stop the panel at ${f.url} (pid ${f.pid}): ${f.message}`,
  'launcher/did-not-stop': (f) => `The panel at ${f.url} (pid ${f.pid}) did not stop.`,
  'launcher/still-answers': (f) => `The panel at ${f.url} still answers after ${f.seconds} seconds (pid ${f.pid}).`,
  // a pick-a-number answer that is none of the choices: said the same way by the launcher menu and by the export and resume lists; only what else is accepted differs
  'pick/menu': (f) => `${notAChoice(f.choice)} Type one of: 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, q.`,
  'pick/export': (f) => `${notAChoice(f.choice)} Type one of the numbers above, or a run name.`,
  'pick/resume': (f) => `${notAChoice(f.choice)} Type one of the numbers above, or the run id or folder of a stopped run.`,

  // a bundle reference nobody can resolve (src/bundleref.js)
  'bundle-ref/unknown': (f) => `"${f.ref}" is neither a bundle folder nor the name of a bundle you exported (bareloop export makes one)`,

  // what `bareloop run <bundle>` says when it stops, and the raises it shows back (src/bundlerun.js, src/bundleref.js); a person runs these on the command line
  'bundle-run/raise-budget': (f) => `This raises the $ cap from $${f.old} to $${f.new}.`,
  'bundle-run/raise-wall': (f) => `This raises the time cap from ${f.old} min to ${f.new} min.`,
  'bundle-run/no-bundles': () => 'No exported bundles yet. Export one with 7.',
  'bundle-run/no-bundle-chosen': () => 'No bundle chosen, nothing run.',
  'bundle-run/no-repo-chosen': () => 'No repo chosen, nothing run.',
  'bundle-run/nothing-chosen': () => 'Nothing chosen, nothing run.',
  'bundle-run/not-signed-quit': () => 'Not signed, nothing run.',
  'bundle-run/no-model-chosen': () => 'No model chosen, nothing run.',
  'bundle-run/not-a-number': (f) => `"${f.pick}" is not one of the numbers above.`,
  'bundle-run/bad-budget': (f) => `--budget must be a number, got ${f.got}`,
  'bundle-run/bad-wall': (f) => `--wall must be a number of minutes, got ${f.got}`,
  'bundle-run/raise-not-signed': () => 'Not signed (only "yes" signs a raise) — the caps stay as signed. Nothing ran.',
  'bundle-run/bundle-not-signed': () => 'Not signed (only "yes" signs a bundle) — nothing ran.',
  'bundle-run/approve-required': (f) => `--approve ${f.hash} is required for the first run of an unblessed bundle`,
  'bundle-run/resume-bad-id': (f) => `--resume ${f.id} is not a run id of this bundle`,
  'bundle-run/resume-no-record': (f) => `--resume ${f.id}: no readable ${f.file} — not a run of this bundle (or one that never started)`,
  'bundle-run/resume-no-tree': (f) => `--resume ${f.id}: ${f.file} does not record a worktree, seed and repo`,
  'bundle-run/resume-other-repo': (f) => `--repo ${f.repo} is not the repo run ${f.id} used (${f.used}) — a resume re-enters that run's own worktree`,
  'bundle-run/resume-tree-gone': (f) => `--resume ${f.id}: its worktree ${f.tree} is gone — a resume needs the tree the halted run left`,
  'bundle-run/repo-not-git': (f) => `--repo ${f.repo} must be a git repository with at least one commit: ${f.message}`,
  'bundle-run/worktree-exists': (f) => `worktree already exists: ${f.tree}`,
  'bundle-run/commit-failed': (f) => `the final commit FAILED, the work is still in the worktree uncommitted: ${f.message}`,

  // why the newest ticket cannot be found for a run (src/ticketnext.js newestUnrunTicket)
  'ticket-next/not-issues-list': () => `The newest ticket can only be found on an issues list, so this job cannot pick the newest one. ${TICKET_NEXT_AGAIN}`,
  'ticket-next/tool-missing': (f) => `This job's signed tools do not include ${f.tool}, the tool that finds the newest ticket. ${TICKET_NEXT_AGAIN}`,
  'ticket-next/look-failed': (f) => `The newest ticket could not be looked up. The reason: ${/[.?!]$/.test(String(f.reason)) ? f.reason : `${f.reason}.`} ${TICKET_NEXT_AGAIN}`,
  'ticket-next/none-open': (f) => `No open ticket at ${f.list}.`,
  'ticket-next/nothing-new': (f) => `No new ticket since #${f.number}. Nothing to run.`,

  // what "Run it anyway" refuses, before the closing "Nothing started." (src/panel/tickets.js ticketAnyway)
  'ticket-anyway/reason-required': () => endNothingStarted('Please write a reason to run it anyway.'),
  'ticket-anyway/reason-too-long': (f) => endNothingStarted(`Keep the reason under ${f.max} characters.`),
  'ticket-anyway/bad-request': (f) => endNothingStarted(`Name the job and the ticket number (${f.words}).`),
  'ticket-anyway/not-skipped': (f) => endNothingStarted(`Ticket #${f.number} is not a skipped ticket of this job.`),

  // what a skipped ticket's run says (src/panel/status.js skipWords)
  'skip-words/closed': () => 'the ticket is closed',
  'skip-words/no-label': (f) => `no ${f.label} label on the ticket`,
  'skip-words/label-missing': (f) => `label ${f.label} not on the ticket`,

  // why a provider's model list could not be fetched (src/modellist.js fetchModelList)
  'model-list/redirect': () => 'The provider answered with a redirect; the key was not sent on. Check the Base URL.',
  'model-list/refused-key': () => 'The provider refused the key.',
  'model-list/error': () => 'The provider answered with an error.',
  'model-list/timeout': () => 'The provider did not answer in 4 seconds.',
  'model-list/unreachable': () => 'Could not reach the provider.',
  'model-list/can-still-start': () => 'You can still start.',

  // why an MCP server cannot be picked for a job (src/mcppick.js mcpPickFor) and why the added MCP paths are not used (src/mcpsources.js addedMcpPaths)
  'mcp-pick/never-checked': () => 'press check tools in Settings > MCP first',
  'mcp-pick/not-in-config': (f) => `${f.server} is not in any MCP config (Settings > MCP lists the ones found)`,

  // why the added MCP paths are not used (src/mcpsources.js addedMcpPaths)
  'mcp-sources/config-unreadable': () => 'Your settings file (config.json) cannot be read, so added MCP paths are not used.',

  // why the job box is refused at $0 (src/jobblock.js parseJobBlock, parseInputsBlock and the two words it exports)
  'job-block/required': () => 'The job is required',
  'job-block/orphan-rule': (f) => `The job, line ${f.line}: a "~" line belongs to the numbered line above it, and there is none yet`,
  'job-block/input-shape': (f) => `Inputs, line ${f.line}: write it as "label: value"`,
  'job-block/pass-fail-gone': () => 'PASS/FAIL examples are gone — write what you want as a ~ rule.',
  'job-block/repo-rubric': () => 'The first Inputs line is a folder inside a git repo, so this is a repo job, and a repo job is checked by code (Deterministic). Set Check type to Deterministic, or point that line at a folder that is not in a git repo.',

  // why a suggested check is dropped (src/checkpick.js keepOrDrop): the reason is shown beside the guardrail
  'check-drop/unreadable': () => 'unreadable suggestion',
  'check-drop/not-on-list': (f) => `rule "${f.rule}" is not on bareguard's list`,
  'check-drop/not-offered': (f) => `rule "${f.rule}" is on bareguard's list but is not offered here`,
  'check-drop/does-not-take': (f) => `${f.rule} does not take ${f.field}`,
  'check-drop/not-whole': (f) => `${f.field} ${f.value} is not a whole number >= ${f.floor}`,
  'check-drop/number-not-named': (f) => `${f.field} ${f.value} is not a number the guardrail names (${f.named})`,
  'check-drop/wrong-way': (f) => `${f.field} ${f.value} points the wrong way: the guardrail asks for ${f.asks}`,
  'check-drop/not-words': (f) => `${f.field} is not a list of words`,
  'check-drop/words-not-in': (f) => `${f.field} "${f.word}" is not in the guardrail's words`,
  'check-drop/word-not-of': (f) => `${f.field} word "${f.word}" is not a word of the guardrail`,
  'check-drop/section-count': (f) => `the guardrail says ${f.want} sections; the check has ${f.have}`,

  // why a suggested shape (src/shapebuild.js) or sheet check (src/sheetbuild.js) is refused, and why a ~ rule stays Not checked
  'suggestion-red/not-object': () => 'a suggestion is not an object',
  'shape-build/no-field': () => 'No field was picked for it, so you judge it at Accept.',
  'shape-build/no-bound': () => 'The field picked for it has no limit from your words, so it checks nothing; you judge it at Accept.',
  'shape-build/equals-needs-rule': () => 'equals needs a rule of your own on this field',
  'shape-build/no-limit': (f) => `${f.name}: no limit from your rule`,
  'shape-build/count-not-said': () => 'the count is not in your words (say "per" or "each" and the input, e.g. "one summary per resume")',
  'shape-build/input-not-of-job': (f) => `${f.list} is not an input of this job`,
  'shape-build/no-at-least': (f) => `rule ${f.rule} gives no "at least <number>" in its own words`,
  'shape-build/no-shape': () => 'no shape was suggested for the line',
  'shape-build/line-not-shape': (f) => `line ${f.line} is not a line a shape can be offered for`,
  'shape-build/more-than-one': () => 'more than one shape was suggested for the line; the first is used',

  // why a ~ rule of a sheet line stays Not checked and why a sheet suggestion is refused (src/sheetbuild.js)
  'sheet-build/no-check': () => 'No check was picked for it, so you judge it at Accept.',
  'sheet-build/line-not-sheet': (f) => `line ${f.line} is not a sheet line`,

  // why the install of a copied repo's packages stopped (src/npminstall.js runStep)
  'npm-install/too-slow': (f) => `${f.what}timed out after ${f.seconds}s`,
  'npm-install/no-npm': () => 'npm was not found',
  'npm-install/no-folder': () => 'the install folder does not exist',

  // why a queued file is not run (src/triggerfiles.js recheck)
  'trigger-file/folder-gone': () => 'its folder is gone',
  'trigger-file/deleted': () => 'it was deleted',
  'trigger-file/not-regular': () => "it is no longer a regular file (bareloop won't follow links)",
  // why a file or folder to watch cannot be watched (src/triggerfiles.js checkTarget, and the files its poll refuses)
  'trigger-file/symlink': (f) => WORDS.symlink(f.path),
  'trigger-file/not-a-file': (f) => `${f.path} is not a file`,
  'trigger-file/not-a-folder': (f) => `${f.path} is not a folder`,
  'trigger-file/folder-missing': (f) => WORDS.missing(f.path),

  // why the learnings ledger cannot be read (src/learnstore.js); a file that is not readable JSON says the `config-problem/not-json` words
  'learn-ledger/not-version-one': (f) => `${f.file} is not a version-1 learnings ledger — fix or remove it`,

  // what the door's answer says in words the page shows as they come (src/panel/runroutes.js handleDoor): the pause is recorded, or the accept / pause is still going
  'door-answer/pause-recorded': () => `Paused. ${NOTHING_SPENT} This stays open for you to answer later.`,
  'door-answer/pause-pending': () => 'still recording the pause; look again in a moment',
  'door-answer/accept-pending': () => 'still re-checking the tree; look again in a moment',

  // why a field name is refused (src/shapemenu.js nameWhy)
  'field-name/needed': () => 'a field name is needed',
  'field-name/too-long': (f) => `a field name is at most ${f.max} characters`,
  'field-name/forbidden': (f) => `a field name cannot hold "${f.char}"`,
  'field-name/reserved': (f) => `"${f.name}" is a word the checker uses for its own gaps, so it cannot name a field`,

  // a column of a sheet check that is not real (src/sheetchecks.js)
  'sheet-column/not-real': (f) => `${f.at} '${f.name}' is not a real column of "${f.table}" (its columns: ${f.columns}). Copy a column name exactly.`,

  // the keys file, the monthly limit, a scheduled fire, the schedule card's replies, the model list, the command line
  'keys-file/open-mode': (f) => `${f.file} is readable by other users (mode ${f.mode}) — run: chmod 600 ${f.file}`,
  'keys-file/unreadable': (f) => `${f.file} could not be read (${f.code})`,
  'monthly-limit/not-a-number': (f) => `${f.file} has monthlyLimitUsd = ${f.shown}, which is not a number above 0 — fix it or remove the line`,
  'monthly-limit/claim-unwritten': (f) => `cannot write this run's claim to the run list (${f.message})`,
  'schedule-fire/file-gone': (f) => `${f.name} did not run: ${f.why}.`,
  'schedule-fire/file-changed': (f) => `${f.name} did not run: it changed before its turn; the new version arrives again.`,
  'schedule-fire/could-not-start': (f) => `The run could not start: ${f.message}`,
  'ticket-look/not-saved': (f) => `ticket look: its result could not be saved: ${f.message}`,
  'schedule-say/cancelled': () => 'The schedule was cancelled. The job is by hand again.',
  'schedule-say/ticket-started-off': (f) => `Ticket #${f.number} started now; the schedule is still off until a green run.`,
  'schedule-say/ticket-started': (f) => `Ticket #${f.number} started now.`,
  'schedule-say/ticket-queued': (f) => `Ticket #${f.number} is queued; it runs when its turn comes.`,
  'job-block/inputs-required': () => 'Inputs is required',
  'model-list/no-base-url': () => 'Type a Base URL.',
  'model-list/nothing-answering': (f) => `nothing answering at ${f.url}`,
  'model-list/request-failed': (f) => `request failed: ${f.cause}`,
  'cli/spec-unreadable': (f) => `cannot read job spec at ${f.file}: ${f.message}`,
  'cli/spec-not-json': (f) => `job spec at ${f.file} is not valid JSON: ${f.message}`,
  'cli/unknown-command': (f) => `unknown command ${JSON.stringify(f.command)} — one of: export, run, history, runs, panel, start, stop, restart, status, install, update`,
  'answer/yes-or-no': () => 'Type yes or no.',

  // why a suggested sheet check is refused (src/sheetbuild.js) and why a suggested shape field or bound is refused (src/shapebuild.js); the Result tab's one item red (src/shaperesult.js)
  'sheet-build/suggestion-refused': (f) => `suggestion refused: ${f.helper}: ${f.why}`,
  'sheet-build/no-op': (f) => `no ${f.rule} check has an op named "${f.op}"`,
  'sheet-build/not-one-of-sheets': (f) => `"${f.table}" is not one of the line's sheets`,
  'sheet-build/bad-field': (f) => `field ${f.fields} is not a ${f.rule} field`,
  'sheet-build/not-a-column': (f) => `'${f.column}' is not a column of "${f.table}"`,
  'sheet-build/not-in-words': (f) => `${f.kind} ${f.value} (${f.path}) is not in your words`,
  'sheet-build/no-answer-box': () => 'no answer box for this check',
  'sheet-build/table-fails': () => 'the table check already fails on the sheet',
  // fwdloop M25 am1c: a check reads a column as numbers and its cells do not say which mark is the decimal (or mix both)
  'sheet-build/unclear-numbers': (f) => `The ${f.column} column has numbers like "${f.cell}" that could mean ${f.whole} or ${f.other}, so code can't check it as numbers. Write them without the mark (${f.whole}) or with decimals (${f.english} or ${f.european}), then draft again.`,
  'sheet-build/unclear-mark': (f) => `The ${f.column} column has numbers like "${f.cell}" that don't say which mark is the decimal, so code can't check it as numbers. Write them without thousands marks or with two decimals (1,250.00 or 1.250,00), then draft again.`,
  'sheet-build/two-decimal-styles': (f) => `The ${f.column} column writes decimals in two ways, like "${f.first}" and "${f.second}", so code can't check it as numbers. Write them all one way, then draft again.`,
  // fwdloop M25 am1b: a file check your rule holds already fails on the draft's sheet (`rows` are the sheet's own numbers, header = row 1); with no row (a row count names none) it keeps bareguard's words
  'sheet-rule/rows-break': (f) => { const r = rowsSaid(f.rows); return `${r.one ? 'Row' : 'Rows'} ${r.list} ${r.one ? 'breaks' : 'break'} your rule "${f.rule}" (line ${f.line}). Fix ${r.one ? 'row' : 'rows'} ${r.list} in the sheet and draft again.`; },
  // fwdloop M25 am1d: the written report's line for a passed file check that holds your rule
  'sheet-rule/checked-all': (f) => `${f.rule}: checked on all ${f.rows} rows${checkNotes(f.tolerance, f.blank)} \u2713`,
  // a filtered check (a row range, a `where`): the rows it looked at, never a count
  'sheet-rule/checked-only': (f) => `${f.rule}: checked only on ${f.from === undefined ? 'rows' : f.from === f.to ? `row ${f.from}` : `rows ${f.from} to ${f.to}`}${f.where}${checkNotes(f.tolerance, f.blank)} \u2713`,
  // fwdloop M25 am1f: an empty row (bareguard `noEmptyRows`, which has no sentence of its own); the same words at draft and run
  'sheet-rule/empty-rows': (f) => { const r = rowsSaid(f.rows); return r.one ? `Two tables detected in the sheet "${f.table}": row ${r.list} is empty. A sheet holds one table. Delete the empty row, or put the second table on its own sheet.` : `More than one table detected in the sheet "${f.table}": rows ${r.list} are empty. A sheet holds one table. Delete the empty rows, or put each table on its own sheet.`; },
  'sheet-rule/fails': (f) => `line ${f.line}: your rule "${f.rule}" is a file check, and it already fails on the sheet "${f.table}" (${f.what}). Fix the sheet and draft again.`,
  'shape-build/bound-whole': (f) => `${f.key} must be a whole number, 0 or more`,
  'shape-build/bound-number': (f) => `${f.key} must be a number`,
  'shape-build/bound-text': (f) => `${f.key} must be written as text for a ${f.kind}`,
  'shape-build/values-count': () => 'values must be 1 to 50 different words',
  'shape-build/bound-boolean': (f) => `${f.key} can only be true or false`,
  'shape-build/not-a-bound': (f) => `${f.key} is not a bound of a ${f.kind} field`,
  'shape-build/entry-is-list': () => 'a list entry cannot be a list',
  'shape-build/entry-kinds': (f) => `a list holds ${f.kinds} entries`,
  'shape-build/bound-not-in-rule': (f) => `${f.key} ${f.value} is not in your rule for this field`,
  'shape-build/value-not-in-rule': (f) => `"${f.value}" is not in your rule for this field`,
  'shape-build/range-empty': (f) => `${f.hi} is below ${f.lo}, so no value could fit`,
  'shape-build/field-refused': (f) => `field refused: ${f.why}`,
  'shape-build/entry-not-object': (f) => `an entry of ${f.list} is not an object`,
  'shape-build/name-twice': (f) => `the name "${f.name}" is used twice`,
  'shape-build/nested-object': () => 'a nested object field is not offered yet',
  'shape-build/kind-not-on-menu': (f) => `${f.kind} is not a field kind on the menu`,
  // a relation between fields (compare / requiredWhen / uniqueBy) that code refused: the plain reason, and the sentence the rule's own row says
  'shape-build/relation-refused': (f) => `The check it asks for could not be built (${f.why}), so you judge it at Accept.`,
  'shape-build/relation-only-rule': () => 'this rule says what is not wanted, so it can be checked only as a relation between fields, not as a field of its own',
  'shape-build/relation-not-object': () => 'a relation is not an object',
  'shape-build/relation-no-rule': () => 'a relation names no rule of this line',
  'shape-build/relation-kind': (f) => `${f.kind} is not a relation between fields that can be checked`,
  'shape-build/relation-field': (f) => `${f.names} cannot be used as a field here`,
  'shape-build/relation-self': (f) => `${f.field} is compared with itself`,
  'shape-build/relation-op': (f) => `${f.op} is not a way to compare`,
  'shape-build/relation-kinds': (f) => `${f.field} and ${f.to} are not both numbers, amounts of money, dates or times of one kind`,
  'shape-build/relation-same-field': (f) => `${f.field} is both the field to give and the field that decides`,
  'shape-build/relation-trigger': (f) => `${f.field} is a ${f.kind} field, not text or one of a list`,
  'shape-build/relation-values': (f) => `a value to wait for is not in your rule or in the values of ${f.field}`,
  'shape-build/relation-key-count': (f) => `a key needs 1 to ${f.max} different fields (${f.names})`,
  'shape-build/relation-unsignable': (f) => `it cannot be signed: ${f.message}`,
  'shape-result/empty': (f) => `${f.at} is empty (it has no text)`,
  'shape-result/too-long': (f) => `${f.at} is too long (${f.n} ${f.unit}, ${f.limit})`,
  'shape-result/too-short': (f) => `${f.at} is too short (${f.n} ${f.unit}, at least ${f.min})`,
  'shape-result/not-one-of': (f) => `${f.at} is ${f.shown}, not one of: ${f.values}`,
  'shape-result/not-a-word': () => 'not a word',
  'shape-result/missing': (f) => `${f.at} is missing`,
  'shape-result/wrong-value': (f) => `${f.at} is ${f.shown}, but the job asks for ${f.wanted}`,
  'shape-result/not-what-asked': () => 'not what the job asks for',
  'shape-result/quote-lines': (f) => `(quote is ${f.n} lines)`,

  // a provider call that dropped its connection (src/text.js callCasualty)
  'call-casualty/dropped': (f) => `the connection to the provider dropped (${f.message})`,

  // what a sheet check says when it is read or refused (src/sheetchecks.js)
  'sheet-check/unreadable': () => 'a check that is not readable',
  'sheet-check/row-count': () => 'count of rows',
  // the short name of code's own row count: a number the AI answers, beside the table `rowCount` named `row count`
  'sheet-check/ai-row-count': () => "AI's row count",
  'sheet-check/no-empty-rows': () => 'no empty rows',
  // a row-math check, from its typed fields only: a signed row range, `where`, tolerance and allowEmpty (a blank operand, never a blank result, reads as 0) are all said
  'sheet-check/row-math': (f) => {
    const range = rowRangeSaid(f);
    return `${f.result} is ${f.a} ${f.op} ${f.b} on every row${range}${f.where}${checkNotes(f.tolerance, f.blank)}`;
  },
  // one sentence per cells op, from its typed fields only (`scope` = the row range and the `where` words, or nothing): the card, the readout and the worker's goal read the same words
  'sheet-check/range': (f) => rowRangeSaid(f),
  'sheet-check/count-blank': (f) => `count of blank ${f.column} cells${f.scope}`,
  'sheet-check/median': (f) => `the median of ${f.column}${f.scope}`,
  'sheet-check/smallest': (f) => `the smallest ${f.column}${f.scope}`,
  'sheet-check/largest': (f) => `the largest ${f.column}${f.scope}`,
  'sheet-check/found': (f) => `whether any ${f.column} cell is exactly ${f.needle}${f.scope}`,
  'sheet-check/lookup': (f) => `${f.column} on the row where ${f.keyColumn} is "${f.keyValue}"${f.scope}`,
  'sheet-check/top': (f) => `${f.n === 1 ? 'row' : 'rows'} with the ${f.n === 1 ? '' : `${f.n} `}${f.smallest ? 'smallest' : 'largest'} ${f.column}${f.scope}${f.allTied ? ' (every row tied for last place included)' : ''}`,
  'sheet-check/unique-count': (f) => `count of different ${f.column} values${f.scope}`,
  'sheet-check/duplicates': (f) => `${f.column} values that appear more than once${f.scope}`,
  'sheet-check/group-totals': (f) => `total of ${f.column} for each ${f.group}${f.scope}`,
  'sheet-check/percent-of-total': (f) => `percent of the ${f.column} total${f.range} that is in rows${f.where}`,
  'sheet-check/days-between': (f) => `days from ${f.from} to ${f.to}`,
  'sheet-check/date-cell': (f) => `the ${f.column} on row ${f.row}`,
  'sheet-check/earliest': (f) => `the earliest ${f.column}${f.scope}`,
  'sheet-check/latest': (f) => `the latest ${f.column}${f.scope}`,
  // what only the worker's goal adds (the plan card leaves them out): each band's limits, the blank cells a count leaves out, how a date is to be written
  'sheet-check/band-limits': (f) => {
    const low = f.gt === undefined ? (f.gte === undefined ? undefined : { word: 'at', n: f.gte }) : { word: 'over', n: f.gt };
    const high = f.lt === undefined ? (f.lte === undefined ? undefined : { word: 'at', n: f.lte }) : { word: 'under', n: f.lt };
    if (low && high) return low.word === 'at' && high.word === 'at' ? `${f.name} (${low.n} to ${high.n})` : `${f.name} (${low.word === 'at' ? `${low.n} or more` : `over ${low.n}`} and ${high.word === 'at' ? `${high.n} or less` : `under ${high.n}`})`;
    if (low) return `${f.name} (${low.word === 'at' ? `${low.n} or more` : `over ${low.n}`})`;
    return high ? `${f.name} (${high.word === 'at' ? `${high.n} or less` : `under ${high.n}`})` : String(f.name);
  },
  'sheet-check/band-days': (f) => ` (the numbers are days from ${f.column} to ${f.asOf}, below 0 when ${f.column} is later)`,
  'sheet-check/blank-not-counted': () => ' (blank cells are not counted)',
  'sheet-check/later-below-zero': (f) => ` (below 0 when ${f.column} is later)`,
  // a sheet over bareguard's cell cap (src/sheetchecks.js `sheetTooBigWords`, the one caller of this row)
  'sheet-table/too-big': (f) => `The sheet "${f.table}" is too big to check: ${Number(f.cells).toLocaleString('en-US')} cells, and the most is ${Number(f.most).toLocaleString('en-US')}.`,
  // what a check with `allowEmpty` does with a blank cell, one phrase per kind of check (the brackets are the caller's)
  'sheet-check/blank-allowed': () => 'blank cells are allowed',
  'sheet-check/blank-zero': (f) => `a blank ${listWords(f.columns, 'or')} counts as 0`,
  'sheet-check/blank-left-out': (f) => `rows with a blank ${f.column} are left out`,
  'sheet-check/date-as-written': () => ', written as the sheet writes it',
  'sheet-check/no-table': (f) => `${f.at} the sheet check reads "${f.table}", which has no saved copy to test against`,
  'sheet-check/unreadable-table': (f) => `${f.at} bareguard cannot read "${f.table}" as a table (a row with more or fewer cells than the header, or a repeated column name); fix the sheet`,
  'sheet-check/refused': (f) => `${f.at} bareguard refuses the sheet check${f.id === undefined ? '' : ` '${f.id}'`}: ${f.message}`,
  // a secret-shaped value in a spec (src/validate.js sweepSecretLiterals)
  'secret-literal/in-spec': () => 'secrets load from the environment; an append-only record that captures a key captures it forever',

  // the panel page's own sentences (src/panel/index.html reads them through `pageWords`): the panel gave no reply, or a refusal had no words, or a read failed
  'page/no-reply': () => 'Could not reach the panel. Check it is still running.',
  'page/refused-no-reason': () => 'The panel refused that and gave no reason.',
  'page/restarted': () => 'The panel was restarted \u2014 reload this page. A drafting session that was open is gone (nothing more is spent).',
  'page/could-not-read': (f) => `Could not read your ${f.what}. Reload the page.`,
  'page/models-retry': () => 'Could not read your models. Trying again\u2026',
  'page/could-not-open-folder': () => 'Could not open that folder.',
  'page/clear-card-first': () => 'Finish or clear what is on the card first, then try again.',
  'page/not-drafted': () => 'Not drafted: fix the red line above.',
  // why the panel refuses a call that carries no valid token or comes from another address (src/panel/authorroutes.js checkHumanGuard); {@link guardRefusedLine} says it as the 403's `error`
  'guard/token': () => 'missing or wrong token',
  'guard/origin': () => 'wrong Origin',
  'guard/host': () => 'wrong Host (and no Origin header)',

  // the learnings file cannot be read (src/learn.js hintsErrorLine)
  'learn-hints/unreadable': (f) => `The learnings file could not be read, so no lessons were given: ${f.reason}`,

  // why the AI's reply is not a usable artifact (src/ask.js askStructured)
  'artifact-red/cut-off': () => "the AI's answer was cut off at the output limit",
  'artifact-red/bad-arguments': (f) => `the reply's ${f.name} call arguments were not valid JSON (${f.error}) — nothing is repaired; the call must be re-sent whole`,
  'artifact-red/unparseable': (f) => `the ${f.what} did not parse as JSON: ${f.message}`,
  'artifact-red/no-artifact': (f) => `no artifact in the reply: ${f.red}`,

  // why bareloop is not installed yet, and the launcher's own stops (src/launcher.js)
  'install-state/no-folder': () => 'no bareloop folder yet',
  'install-state/config-unreadable': () => 'config.json cannot be read',
  'install-state/no-settings': () => 'no settings file yet',
  'install-state/no-keys': () => 'no keys file yet',
  'install-state/keys-open': () => 'the keys file is readable by other users',
  'install-state/keys-unreadable': () => 'the keys file cannot be read',
  'install-state/node-old': (f) => `node ${f.MIN_NODE_MAJOR} or newer is needed`,
  'launcher/runs-unreadable': () => 'the run list could not be read',
  'launcher/not-updated': (f) => `Not updated. To update later: ${f.manual}`,
  'launcher/other-version': (f) => `It is version ${/** @type {{version: unknown}} */ (f.found).version}; this bareloop is ${f.mine}. Run bareloop stop, then bareloop start, to use ${f.mine}.`,
  'launcher/port-taken': (f) => `${/** @type {unknown[]} */ (f.ports)[0]} is taken, using ${f.chosen}.`,
  'launcher/not-stopped': () => 'Not stopped.',
  // an imported job whose folder changed, or whose approval is missing or stale (src/panel/importroutes.js)
  'import/changed-line': () => 'files changed since you imported it \u2014 Reuse is off. Import it again if the change was yours.',
  'import/folder-gone': () => 'folder not found — it was moved or deleted since import',
  'import/changed': () => 'changed since import',
  'import/not-approved': () => 'not approved on this machine yet — it has never run green here',
  'import/approval-stale': () => 'approval is stale — the bundle changed since it was approved',
  // a ticket list address that is not a GitHub issues or pulls page (src/ticketshape.js)
  'ticket-list/not-github': (f) => `${f.listUrl} is not a GitHub issues or pull requests address (the issues or pulls page of one repository)`,
  // a close stage that failed and said nothing (src/declaredclose.js)
  'close-gap/red-no-output': (f) => `(stage "${f.stage}" rendered a red with no output)`,
  // why a row of the check list is not checked yet (src/checklist.js)
  'check-list/waiting-pick': () => 'waiting for your answer on the proposed check',
  'check-list/waiting-reading': () => 'waiting for your answer on the reading',
  'check-list/not-answered': () => 'not answered while drafting',
  'check-list/empty-list': () => 'empty list: nothing to check',
  // a key that cannot be used as typed, a provider with no models-list check, and the warning for a provider never run end to end (src/providers.js)
  'provider-key/line-break': () => 'contains a line break',
  'provider-key/tab': () => 'contains a tab character',
  'provider-key/control': () => 'contains a control character',
  'provider-key/whitespace': () => 'has leading or trailing whitespace',
  'provider-probe/no-list-check': (f) => `no models-list check known for "${f.providerName}"`,
  'provider-probe/list-status': (f) => `models list returned ${f.status}`,
  'provider-probe/unproven-head': (f) => `⚠  UNPROVEN PROVIDER — "${f.providerName}" is on the menu but has never been probed end to end.`,
  'provider-probe/unproven-tail': () => '   It will run. Nothing has shown that it CAN run this job to a close-rendered verdict.',
  // a total the code could not work out (src/sheetclaims.js)
  'sheet-total/not-computed': (f) => `Total of ${f.list}: not computed (row ${f.bad} has no number in the column "${f.column}")`,
  // a thinking switch the model does not honour (src/thinking.js)
  'thinking/fixed': () => "can't change this for this model",
  'thinking/unchangeable': () => "thinking on (this model can't change it)",
  'thinking/ignored': () => 'thinking on (the model thought anyway)',
  'thinking/not-confirmed': (f) => `thinking ${f.mode} (not confirmed)`,
  'thinking/not-verified': (f) => `thinking ${f.mode} (not verified for this model)`,
  // a key check that could not run (src/panel/authorroutes.js)
  'provider-probe/no-usable-key': () => 'no usable key to check reachability with',
  // why a close could not judge (src/ralph.js)
  'close-detail/timed-out': (f) => `close exceeded ${f.timeoutMs}ms and was killed — it never finished judging`,
  'close-detail/killed': (f) => `close died by signal ${f.signal} — no judgment was rendered`,
  'close-detail/crashed': (f) => `close judged ${f.judgedCount} of a declared floor of ${f.min} — it exited ${f.status} without rendering judgment (a crash, not a verdict)`,
  'close-detail/no-output': (f) => `(close exited ${f.status}, expected ${f.expect}, with no output)`,
  'close-detail/stage-failed': (f) => `close stage "${f.name}" failed:\n${f.gap}`,
  // why a run stopped before any work (src/run.js)
  'run-stop/drained': () => 'process drained with no job-end — a provider call never settled (F140)',
  'run-stop/smoke-red': (f) => `The ${f.primitive} primitive failed its known-answer check — no run verdict is trustworthy on a degraded primitive.`,
  'run-stop/pricing-red': () => 'A provider result carried no priced cost — the hard cap cannot govern spend it cannot see (unpriced is never free, F6).',
  // a close that fell back, questions left open, a pointing step that failed (src/authorreadout.js)
  'readout/fell-back': (f) => `FELL BACK  ${f.from} broke ${f.count} check(s) (${f.stages}) — kept ${f.to} instead`,
  'readout/open-questions': (f) => `open questions  ${f.count} — the confirm turn hit its 2-round cap with a "fix" still pending; read these before you sign`,
  'readout/pointing-failed': (f) => `· pointing failed (${f.reason}); those rules are asked about`,
  // a drafting step that broke, or a verb the gate refused (src/panel/authorsession.js)
  'drafting-stop/internal-error': (f) => `internal error: ${f.message}`,
  'drafting-stop/verb-refused': (f) => `${f.verb} is refused: ${f.why}`,
  // a command that had nothing to do or was not answered (src/cli.js)
  'cli/no-green-runs': () => 'No green runs to export yet.',
  'cli/export-nothing-chosen': () => 'Nothing chosen, nothing exported.',
  'cli/export-no-folder': () => 'No folder given, nothing exported.',
  'cli/no-stopped-runs': () => 'No stopped runs to resume.',
  'cli/resume-nothing-chosen': () => 'Nothing chosen, nothing resumed.',
  'cli/history-nothing-chosen': () => 'No bundle chosen, nothing shown.',
  'cli/malformed-skipped': (f) => `(${f.skipped} malformed line${f.skipped === 1 ? '' : 's'} skipped)`,
  'cli/history-none': () => 'history: (no runs yet)',
  'cli/runs-none': () => 'runs: (none listed yet)',
  // a bundle approval that was not needed, a worktree branch that could not be read (src/bundlerun.js)
  'bundle-run/approve-ignored': () => 'already blessed, --approve ignored',
  'bundle-run/branch-unknown': () => 'UNKNOWN (could not read the worktree branch)',
  // what the run screen says when something failed, was refused or was not done (src/userrun.js)
  'run-screen/draft-spent-bad': (f) => `--draft-spent-usd "${f.arg}" is not a finite number >= 0 — refusing rather than coercing it into $0 (which would widen the cap) or letting a NaN poison the cap arithmetic`,
  'run-screen/tree-unreadable': (f) => `${f.wd} could not be read against the seed ${f.seed} (${f.reason})`,
  'run-screen/report-commit-failed': (f) => `WORKTREE  the report commit failed (${f.reason}) — the report is in the worktree at ${f.path}`,
  'run-screen/destination-not-written': (f) => `\nDESTINATION  NOT written - ${f.code}: ${f.stop}`,
  'run-screen/credit-no-registry': () => 'not released: no --registry was named, so there is no entry to release (the answer is on the spine)',
  'run-screen/credit-already-released': () => 'nothing left to release — this row was already released by an earlier accept (a repeat answer records nothing new)',
  'run-screen/credit-never-held': () => 'nothing was held to release — a green-class row is minted born RELEASED: a machine proved it, so there was never a credit to quarantine',
  'run-screen/watchdog-failed': (f) => `\nWATCHDOG FAILED TO START (${f.message}) — this run is UNGUARDED from outside: a stuck event loop will NOT be reaped (F67). The run continues under its own fuses, wall clock and money cap.`,
  'run-screen/worktree-not-removed': (f) => `the worktree folder could not be removed — ${f.wd}`,
  'run-screen/final-commit-failed': (f) => `\nWORKTREE  the final commit failed, so the folder is KEPT: ${f.wd} (${f.reason})`,
  'run-screen/registry-not-written': (f) => `\nREGISTRY   NOT written — ${f.reds}`,
  'run-screen/registry-no-row': (f) => `\nREGISTRY   no row — ${f.reason}`,
  'run-screen/spine-leak': (f) => `\nSPINE LEAK: ${f.count} secret-shaped strings in ${f.spineFile} — a secret reached the run record; BRIDGE NOT WRITTEN`,
  'run-screen/job-and-spec': (f) => `--job ${f.jobArg} and --spec ${f.specArg} name a job two different ways — give one. --job picks a row from this script's own table; --spec points at an authored resolved-spec.json and reads its prepared copy's own source record for the workdir and seed (F185).`,
  // why a run or a try ended, in the Run, Audit and Result tabs (src/panel/server.js)
  'run-died/why': (f) => `died — no ending was recorded (killed, crashed, or the machine slept).${f.lastThing ? ` Last thing it did: ${f.lastThing}.` : ''}`,
  'leg-stop/money-cap': (f) => `money cap reached (${f.money})`,
  'leg-stop/time-cap': () => 'time cap reached',
  'leg-stop/tests': () => 'your tests did not finish',
  'leg-stop/stalled': () => 'a step stopped making progress',
  'leg-stop/you-stopped': () => 'you pressed Stop',
  'leg-stop/paused': () => 'paused for a decision',
  'leg-stop/no-ending': () => 'no ending was recorded',
  'run-line/no-ending': () => 'no ending recorded',
  'run-line/tool-refused': () => 'tool call refused',
  'run-line/money-cap': () => 'money cap reached',
  'run-line/stopped-improving': () => 'stopped improving',
  'run-line/time-cap': () => 'time cap reached',
  'run-line/provider-failed': () => 'the model provider failed',
  'run-line/step-stalled': () => 'step stalled',
  'run-line/replan-cut': () => 'replan cut off',
  'run-line/checks-said-no': () => 'checks said no',
  'run-line/check-broke': () => 'check broke',
  'run-line/before-work': () => 'stopped before the work',
  'result-scope/inside': (f) => `only ${f.allowed} was allowed; the run wrote ${f.count} file${f.count === 1 ? '' : 's'}, no other.`,
  'result-scope/outside': (f) => `only ${f.allowed} was allowed, but the run wrote ${f.outside}.`,
  'audit-try/cut-off': () => 'cut off before its checks ran',
  'audit-try/you-stopped': () => 'you pressed Stop, no check ran',
  'audit-try/died': () => 'died, no check ran',
  'audit-try/provider-detail': (f) => `${f.provider} (${f.detail}), no check ran`,
  'audit-try/provider': (f) => `${f.provider}, no check ran`,
  'audit-try/none-ran': () => 'no checks ran',
  'run-spec/none': () => 'no resolvable spec for this run (only bareloop-run bundle-layout runs carry one; a run-u run has none on disk)',
  'run-spec/edited': () => 'this job was edited after this run (spec hash differs)',
  'run-spec/source-needed': () => 'a Source is needed — an exported job carries none; it is checked and signed on this machine',
  // a goal met but the file not delivered (src/panel/server.js)
  'run-line/not-delivered': (f) => `${f.goalMet} — not delivered`,
  // the sentences a person reads inside the model-prompt files (batch 13): said here, the file only asks (src/ask.js, authorflow.js, ladder.js, pagemap.js, planrun.js)
  'ask-red/no-call': (f) => `the reply delivered no ${f.name} call — structure is enforced, prose is never parsed`,
  'ask-red/many-calls': (f) => `the reply delivered ${f.count} ${f.name} calls; exactly one is expected`,
  'ladder-end/repeated': (f) => `it repeated itself — the exit output at iteration ${f.at} had already been seen at iteration ${f.firstAt}`,
  'ladder-end/stalled': (f) => `it stalled — no file was written in iteration(s) ${f.iterations}`,
  'ladder-end/trajectory': (f) => `${f.distinct} distinct exit output(s) over ${f.iterations} iteration(s)`,
  'ladder-end/converging': () => ' Every attempt moved the exit output, so the step was converging when it struck out.',
  'ladder-end/summary': (f) => `The step ladder ended it on ${f.strikes} strike(s) of ${f.limit}: ${f.parts}. Gap trajectory: ${f.trajectory}.${f.converging}`,
  'look-ask/where-page': () => ' on the page',
  'run-halt/human-ask-default': () => 'review the result',
  'run-halt/close-waiting-reading': () => 'the close is waiting on a person — not a grade',
  'run-halt/unspent': (f) => `$${f.usd} and ${f.minutes === null ? 'time UNBOUNDED' : `${f.minutes} minute(s)`} of the run were still unspent when it stopped.`,
  'run-halt/meter-stop': (f) => `It was stopped by the run's meter for consuming too large a share of what was left. Its work so far, from the close's own numbers: ${f.reading}. ${f.leftOver}`,
  'run-halt/stalled-step': (f) => `It stalled: ${f.trigger}, so its exits were never judged.`,
  'run-halt/step-failure': (f) => `Step "${f.id}" (${f.action}) did not reach its exits. ${f.why}\nLast exit state:\n${f.lastState}\nSteps completed so far: ${f.done}.`,
  'run-halt/step-progress': (f) => `step ${f.n} of ${f.total} ("${f.id}") did not finish; ${f.done} step(s) completed before it; close trend so far: ${f.reading}`,
  'check-run/no-stage': (f) => `no offered close stage named "${f.name}"`,
};

/**
 * The inverse of the `shape-item/*` rows: the item red (`#<i>:<path>:<reason>`) a plain sentence of ours says, or null when the text is none of ours. A red run records only the close's plain gap lines (the per-row record
 * is the final close's), so the Result tab's grid reads them back through this; a test walks every reason through both directions.
 * @param {string} text `item 3: "status" is not one of the allowed values` @returns {string|null}
 */
export function shapeItemOfPlain(text) {
  const t = String(text).trim();
  let m = /^item (\d+) (?:is not an object with named fields|could not be read|has a field "(.*)" that the job does not ask for)$/s.exec(t);
  if (m) { const i = Number(m[1]) - 1; return t.endsWith('named fields') ? `#${i}:item-not-object` : t.endsWith('be read') ? `#${i}:unreadable` : `#${i}:unknown-field:${m[2]}`; }
  m = /^item (\d+): "(.*?)" (.*)$/s.exec(t);
  if (!m) return null;
  const i = Number(m[1]) - 1;
  const path = m[2].replace(/, entry (\d+)/g, (_x, j) => `[${Number(j) - 1}]`);
  const r = m[3];
  const at = (/** @type {string} */ reason) => `#${i}:${path}:${reason}`;
  let w = /^is too (long|short) \((\d+) (characters|words), (?:at most|at least) (\d+)\)$/.exec(r);
  if (w) return at(`too-${w[1]}:${w[3] === 'characters' ? 'chars' : 'words'}:${w[2]}${w[1] === 'long' ? '>' : '<'}${w[4]}`);
  w = /^has (\d+) entries, (at most|at least) (\d+) (?:are allowed|are required)$/.exec(r);
  if (w) return at(`count-${w[2] === 'at most' ? 'over' : 'under'}:${w[1]}${w[2] === 'at most' ? '>' : '<'}${w[3]}`);
  w = /^has too many entries to check \((\d+) against a limit of (\d+)\)$/.exec(r);
  if (w) return at(`too-many:${w[1]}>${w[2]}`);
  const code = Object.entries(SHAPE_REASON_WORDS).find(([, words]) => words === r);
  return code ? at(code[0]) : null;
}

/** @param {string} code @param {string} [why] @returns {string} the table key */
export const refusalKey = (code, why) => (why ? `${code}/${why}` : code);

/**
 * The plain sentence for a stop. An unknown (code, why) says so honestly rather than inventing words.
 * @param {string} code
 * @param {string} why '' when the code has one case
 * @param {Facts} facts
 * @returns {string}
 */
export function refusalWords(code, why, facts) {
  const key = refusalKey(code, why);
  const row = Object.hasOwn(REFUSAL_WORDS, key) ? REFUSAL_WORDS[key] : null;
  const sentence = row ? row(facts) : `bareloop stopped here (${key}) and has no plain wording for this yet.`;
  return facts.details === undefined ? sentence : `${sentence} (details: ${facts.details})`;
}

/**
 * The reason a paid structured call (src/ask.js `askStructured`) gave no answer, in plain words: the spend cap,
 * else the provider's own message or the answer's own red detail, else "could not be read". ONE owner of what
 * three call sites each spelled by hand.
 * @param {{budget?: unknown, providerError?: string|null, red?: {detail?: string}|null}} r the call's result
 * @returns {string}
 */
export function askFailReason(r) {
  if (r.budget) return refusalWords('ask-failed', 'spend-cap', {});
  const raw = r.providerError ?? r.red?.detail ?? null;
  return raw === null ? refusalWords('ask-failed', 'unreadable', {}) : refusalWords('ask-failed', 'raw', { text: raw });
}

/** the words of a reading ask (src/pagemap.js asks it, src/blockasks.js rebuilds it): the ONE spelling; {@link readingOfQuestion} reads the same words back (the Result tab's "(you confirmed)"). The table owns both. */
const READING_HEAD = ' I read it as: ';
const READING_ASKED = '. Agree?';
/** @param {number} n @param {string} rule @param {string} reading @returns {string} a reading ask: the question only (hamr 2026-11-15: buttons only, so no answer words; a rule is changed by Revise) */
export const readingQuestion = (n, rule, reading) => `Your line ${n} says "${rule}".${READING_HEAD}${reading}${READING_ASKED}`;
/** @param {number} n @param {string} rule @param {string} codeWords @param {string} aiWords @returns {string} a words rule the AI read the other way (hamr 2026-12-05): both readings, said plainly */
export const wordsDisagreeQuestion = (n, rule, codeWords, aiWords) => `Line ${n}, rule "${rule}": I read this as ${codeWords}; the AI read it as ${aiWords}.`;
/** @param {unknown} q a recorded question @returns {string|null} the reading a reading ask proposed, or null when it was another kind of question */
export function readingOfQuestion(q) {
  const s = String(q ?? '');
  const a = s.indexOf(READING_HEAD);
  const b = s.indexOf(READING_ASKED, a + 1);
  return a >= 0 && b > a ? s.slice(a + READING_HEAD.length, b) : null;
}

/** the plain words of a place read's reason (a code of the closed list), or the words of "the input could not be read" for any other
 * @param {unknown} reason @returns {string} */
export const placeReasonWords = (reason) => ({
  'mixed-levels': refusalWords('place-reason', 'mixed-levels', {}),
  'no-heading-line': refusalWords('place-reason', 'no-heading-line', {}),
  'first-heading-mismatch': refusalWords('place-reason', 'first-heading-mismatch', {}),
  'end-mark-missing': refusalWords('place-reason', 'end-mark-missing', {}),
  'capture-not-shape': refusalWords('place-reason', 'capture-not-shape', {}),
  'only-skipped-headings': refusalWords('place-reason', 'only-skipped-headings', {}),
  'no-date-on-line': refusalWords('place-reason', 'no-date-on-line', {}),
  'no-file': refusalWords('place-reason', 'no-file', {}),
  'empty-text': refusalWords('place-reason', 'empty-text', {}),
}[String(reason)] ?? refusalWords('place-reason', 'no-file', {}));

/** the sentence src/userrun.js writes when a door refuses to record a decision, and its reader {@link isPlainRefusalLine}
 * @param {unknown} decision @returns {string} */
export const doorRefusedLine = (decision) => `DOOR REFUSED (${decision}) \u2014 nothing was recorded and nothing was released.`;
/** the sentence src/userrun.js writes when a paused run's checkpoint is too old to resume
 * @param {unknown} detail @returns {string} */
export const checkpointExpiredLine = (detail) => `CHECKPOINT EXPIRED \u2014 ${detail}`;
/** whether a line of an engine log is one of the plain sentences bareloop writes for a person (its "Nothing spent." refusals, {@link doorRefusedLine}, {@link checkpointExpiredLine}): the reader of the writers above
 * @param {string} line @returns {boolean} */
export const isPlainRefusalLine = (line) => /(?:\bNothing spent\.|^DOOR REFUSED \(.*\) \u2014 nothing was recorded|^CHECKPOINT EXPIRED \u2014 )/.test(line);

/** the read-back of the REFUSED line a child's run-u writes to its log: the row 'approve-refused/mismatch' read back into the person's sentence (the job changed since it was signed), or null for any line the table did not write
 * @param {string} line @returns {string|null} */
export const refusedLinePlain = (line) => {
  const [head, tail] = refusalWords('approve-refused', 'mismatch', { approve: '\u0000' }).trim().split('\u0000');
  return String(line).trim().startsWith(head) && String(line).trim().endsWith(tail) ? refusalWords('start-refused', 'copy-changed', {}) : null;
};

/** what a door that refuses an Accept writes under {@link doorRefusedLine}: one line per red, then the mechanical re-run's stages. {@link doorRedStagesOf} reads the same lines back (the panel's plain questions name the stages that failed) */
const DOOR_RED_SEP = ' — ';
const DOOR_STAGES_HEAD = 'the mechanical re-run, stage by stage:';
/** @param {{code: string, path: string, detail: string}} r one red of the refused door @returns {string} */
export const doorRedLine = (r) => `  ${r.code}:${r.path}${DOOR_RED_SEP}${r.detail}`;
/** the line that opens the door's stage-by-stage list */
export const DOOR_STAGES_LINE = `  ${DOOR_STAGES_HEAD}`;
/** @param {string} name @param {string} verdict @returns {string} one stage of the door's mechanical re-run */
export const doorStageRow = (name, verdict) => `    ${name}  ${verdict}`;
/**
 * The stage names a refused Accept failed on, read back from the engine's refusal lines ({@link doorRedLine}, {@link DOOR_STAGES_LINE}, {@link doorStageRow}):
 * the `door-accept-red:stage.<name>` line and the stages of the re-run list whose verdict is not `satisfied`.
 * @param {string} tail @returns {string[]}
 */
export function doorRedStagesOf(tail) {
  /** @type {string[]} */
  const names = [];
  let inList = false;
  const redLine = new RegExp(`^\\s*door-accept-red:stage\\.(.+?)${DOOR_RED_SEP}`);
  const listHead = new RegExp(`^\\s*${DOOR_STAGES_HEAD}`);
  for (const line of String(tail ?? '').split('\n')) {
    const red = redLine.exec(line);
    if (red) { names.push(red[1]); continue; }
    if (listHead.test(line)) { inList = true; continue; }
    const row = inList ? /^\s{4}(\S.*?)\s{2,}(\S+)\s*$/.exec(line) : null;
    if (row && row[2] !== 'satisfied') names.push(row[1]);
  }
  return [...new Set(names)];
}

/**
 * The ONE sentence for why an Accept was refused, from the failed stage names and the files-outside gap: the engine's log road (the accept
 * route) and the spine's refused `door-decision` record (the run detail) both word it here. `null` = neither names a reason a person can read;
 * each caller then says its own fixed sentence, never a stage id.
 * @param {{stages: string[], outside: {n: number, prefixes: string, files: string[]}|null}} why
 * @param {(stage: string) => string|null} questionOf stage name to the panel's plain question (`null` = none)
 * @returns {string|null}
 */
export function acceptRefusalSentence({ stages, outside }, questionOf) {
  if (outside !== null) {
    return refusalWords('engine-refusal', 'accept-outside', { outside: refusalWords('engine-refusal', 'outside', { n: outside.n, prefixes: outside.prefixes, files: outside.files }) });
  }
  const asked = stages.map((n) => questionOf(n)).filter((q) => typeof q === 'string' && q !== '');
  if (asked.length === 0) return null;
  const shown = asked.slice(0, 3).map((q) => `"${q}"`).join('; ');
  const more = asked.length > 3 ? ` and ${asked.length - 3} more` : '';
  return refusalWords('engine-refusal', 'accept-checks', { shown, more });
}

/**
 * The files a refused Accept says lie outside the allowed folders, read back from the files-changed stage's gap lines
 * (`<n> changed file(s) lie outside <prefixes>` then one `close:   <path>` per file; the row `files-changed/outside` writes the first line), or null when the tail carries no such gap.
 * No stage name is read: the gap's own words are the reason.
 * @param {string} tail @returns {{n: number, prefixes: string, files: string[]}|null}
 */
export function outsideGapOf(tail) {
  const words = escapeRe(OUTSIDE_WORDS);
  const gap = new RegExp(`(\\d+)${words}(\\S+?(?:, \\S+?)*)(?= close:\\s)((?:\\s+close:\\s+\\S[^ ]*)*)`);
  for (const line of String(tail ?? '').split('\n')) {
    const m = gap.exec(line);
    if (!m) continue;
    return { n: Number(m[1]), prefixes: m[2], files: [...m[3].matchAll(/close:\s+(\S+)/g)].map((x) => x[1]) };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------
// The check words (folded in from src/checkwords.js, borrowed-from fwdloop src/checkwords.js@v0.29.0).
// R10 (fwdloop M10 amendment 16): the ONE place a picked check is put in plain words (one fixed phrase per bareguard rule, written by code). The ask, the `~` line an agree writes,
// the plan card, the draft log and the Audit all read it; nothing else writes these words. Identical to fwdloop v0.29.0 by ruling (match fwd first).
/** the rules of bareguard's list a person may pick here (text rules only: the ones a plain answer can be judged by) */
export const OFFERED = Object.freeze(['nonEmpty', 'maxWords', 'minWords', 'maxLines', 'listItems', 'maxListItems', 'minListItems', 'sections', 'sectionOrder', 'sectionWords', 'mustCarry', 'blockLines']);
const listOf = (/** @type {string[]} */ xs) => xs.join(', ');
/**
 * The check in plain words, one fixed phrase per rule: the ask, the `~` line an agree writes, the plan card and the Audit all read this one function.
 * @param {{rule: string, value?: number, size?: number, wordsPerSection?: number, names?: string[], phrases?: string[]}} c @returns {string}
 */
export function plainWords(c) {
  switch (c.rule) {
    case 'nonEmpty': return 'the answer is not empty';
    case 'maxWords': return `at most ${c.value} words`;
    case 'minWords': return `at least ${c.value} words`;
    case 'maxLines': return `at most ${c.value} lines`;
    case 'listItems': return `exactly ${c.value} list items`;
    case 'maxListItems': return `at most ${c.value} list items`;
    case 'minListItems': return `at least ${c.value} list items`;
    case 'sections': return `sections named ${listOf(c.names ?? [])}`;
    case 'sectionOrder': return `sections named ${listOf(c.names ?? [])}, in that order`;
    case 'sectionWords': return `sections named ${listOf(c.names ?? [])}, each about ${c.wordsPerSection} words`;
    case 'mustCarry': return `the answer carries ${listOf(c.phrases ?? [])}`;
    case 'blockLines': return `blocks of ${c.size} lines, each carrying ${listOf(c.phrases ?? [])}`;
    default: return `a ${c.rule} check`;
  }
}

// ---------------------------------------------------------------------------------------------------------------------------
// The stage and guard questions (folded in from src/stagewords.js).
// The ONE owner of a stage's plain question ("did it change any file?", "no failing tests?"). Moved out of
// src/panel/server.js (verbatim) so the Audit/step map AND the learnings cards read the same sentence from the same
// code — a second spelling is how two screens come to disagree about one check. Pure; no file IO, no model.

/** the genre-owned noun for the count a TYPES-genre typecheck stage measures (see {@link stageQuestionText}) */
export const GENRE_WHAT = Object.freeze({ TYPES: 'type errors' });

/** `cmd`+`args`, as a comparable key — the one signal (besides `kind`
 * itself) that two stages measure the SAME command's output, used to tell a
 * genuine typecheck stage apart from the TYPES genre's other `lower-is-
 * better`/`baseline: 0` stage (the failing-test-count half of `suite-green`'s
 * "two assertions"), which shares that stage's own shape but not its
 * population. `null` for a stage whose `cmd` isn't a non-empty string —
 * never matches anything, so it never falsely suppresses a real typecheck
 * question.
 * @param {any} params @returns {string|null} */
export function cmdKey(params) {
  if (!params || typeof params.cmd !== 'string' || params.cmd.length === 0) return null;
  const args = Array.isArray(params.args) ? params.args : [];
  return JSON.stringify([params.cmd, args]);
}

/**
 * THE PLAIN-QUESTION OWNER (plain-checks build, 2026-09-28, hamr's ruling:
 * the "checks N/M" headline is WITHDRAWN — "confusing, reads like 6 failed
 * when 5 never ran"). ONE pure function mapping a declared stage's own
 * signed `kind`+`params` (plus the close's own `genre`, also a signed field)
 * to a short plain-English question a person can read without knowing the
 * catalogue — never a second spelling on the client, and never anything the
 * model authored (the catalogue's kinds/params are the whole vocabulary this
 * reads).
 *
 * Every branch is traced straight off `src/kinds.js`'s runner semantics and
 * the TYPES genre template (`src/authoring.js` `TYPES_GENRE_TEMPLATE`,
 * `classGuards`'s `MECHANICAL_GUARDS`) — never guessed:
 *   - `files-changed` is always the `changed-from-seed` guard: "did it
 *     change any file?"
 *   - `pattern-absent-in-diff` is always the `no-suppressions` guard: "no
 *     casts or silencers added?"
 *   - `rubric-step` (Part 1a) is one job line's output file: "line N — does its output pass the line's checks?"
 *   - `command-exit` quotes its OWN signed command verbatim:
 *     `does "<cmd> <args joined by space>" exit clean?` (e.g. `does "npm test"
 *     exit clean?`, `does "npx tsc --noEmit --strict" exit clean?`). It used
 *     to read "does the test suite pass?" for every command, so F256's run
 *     mvtatlxw showed two different commands (the real suite and a whole-repo
 *     `tsc --strict`) reading the same question. A missing or non-string
 *     `cmd` returns `null` (the caller falls back to the stage name).
 *   - `count-not-worse` splits three ways on its own declared
 *     `direction`/`baseline` (never the runtime number — see
 *     {@link stageKindMetaFromSpec}'s own doc for why the baseline KIND must
 *     travel separately from the measured figure):
 *       - `higher-is-better` + `baseline: 'seed'` is the genre's `tests-kept`
 *         floor: "did all the old tests still exist?"
 *       - `lower-is-better` + `baseline: 0` is the genre's in-scope
 *         `typecheck` stage — UNLESS its own `cmd`+`args` is the SAME
 *         command a `command-exit` stage in the same close already runs
 *         (`suiteCmdKeys`, below): the TYPES template's `suite-green` is "the
 *         suite exits clean AND reports zero failing tests — TWO assertions"
 *         over ONE population (the same `npm test`/`pytest` invocation), so a
 *         `count-not-worse` stage sharing that exact command (a `command-exit` stage's or the `tests-kept` floor's) is the failing-
 *         test-count half of that pair, never a typecheck stage: "no failing
 *         tests?" — derived from the same cmd+args correlation (the stage
 *         counts the suite's own failing tests), never from the stage's own
 *         name string. The live check that found this (run mul5fofw's own
 *         `suite-zero-failing-tests`, cmd `npm test`, same as its sibling
 *         `suite-green` command-exit stage) would otherwise have read "test/
 *         has 0 type errors?", which is false: its parser counts FAILING
 *         TESTS (`^# fail (\d+)$`), not type-checker output. hamr's ruling:
 *         name this half honestly rather than reusing "type errors" for a
 *         population it was never about, or falling back to the stage's raw
 *         name. When the command differs from every sibling `command-exit`
 *         stage, the declared `scope.includePrefixes` naming exactly ONE path
 *         is quoted verbatim (a signed param, never invented): "<path> has 0
 *         type errors?" — otherwise the generic "type errors is 0?", never a
 *         guessed filename.
 *       - `lower-is-better` + `baseline: 'seed'` with a non-empty
 *         `scope.excludePrefixes` is the genre's `typecheck-outside` ceiling:
 *         "other files didn't get more type errors?"
 * The "type errors" wording is genre-owned (`GENRE_WHAT`), because TYPES is
 * the only genre this catalogue admits today (doc-genre kinds are not yet
 * built) — an unrecognised genre, or a `count-not-worse` shape none of the
 * three above matches, returns `null` rather than invent a fourth shape.
 *
 * `null` means "no honest plain question" — the caller (buildAttemptsList,
 * partLine1Text's `attemptChecksLine`) falls back to the stage's OWN name,
 * exactly as it already does for a stage with no resolvable kind at all.
 * @param {{kind: string|null, params: any, genre: string|null, suiteCmdKeys: Set<string>}} o
 * @returns {string|null}
 */
export function stageQuestionText({
  kind, params, genre, suiteCmdKeys,
}) {
  if (kind === 'files-changed') return 'did it change any file?';
  if (kind === 'pattern-absent-in-diff') return 'no casts or silencers added?';
  if (kind === 'command-exit') {
    if (!params || typeof params.cmd !== 'string' || params.cmd.length === 0) return null;
    const args = Array.isArray(params.args) ? params.args.filter((a) => typeof a === 'string') : [];
    return `does "${[params.cmd, ...args].join(' ')}" exit clean?`;
  }
  // Part 1a: one rubric-step stage = one job line's output file
  if (kind === 'rubric-step') return params && Number.isInteger(params.step) ? `line ${params.step} — does its output pass the line's checks?` : null;
  if (kind !== 'count-not-worse' || !params || typeof params !== 'object') return null;
  const what = Object.hasOwn(GENRE_WHAT, String(genre)) ? GENRE_WHAT[String(genre)] : null;
  if (params.direction === 'higher-is-better' && params.baseline === 'seed') {
    return 'did all the old tests still exist?';
  }
  if (!what) return null;
  const scope = params.scope && typeof params.scope === 'object' ? params.scope : null;
  if (params.direction === 'lower-is-better' && params.baseline === 0) {
    const key = cmdKey(params);
    if (key !== null && suiteCmdKeys instanceof Set && suiteCmdKeys.has(key)) return 'no failing tests?';
    const include = scope && Array.isArray(scope.includePrefixes) ? scope.includePrefixes : null;
    if (include && include.length === 1 && typeof include[0] === 'string' && include[0].length > 0) {
      return `${include[0]} has 0 ${what}?`;
    }
    return `${what} is 0?`;
  }
  if (params.direction === 'lower-is-better' && params.baseline === 'seed') {
    const exclude = scope && Array.isArray(scope.excludePrefixes) ? scope.excludePrefixes : null;
    if (exclude && exclude.length > 0) return `other files didn't get more ${what}?`;
    return null;
  }
  return null;
}

/**
 * Does this declared stage run the job's own test suite? A `command-exit` stage (the suite's exit) or the genre's
 * `tests-kept` floor (`count-not-worse`, `higher-is-better`, baseline `seed`: it counts the tests the suite executed),
 * read off the signed kind and direction/baseline only, never the stage name or the parser. The one owner of
 * `suiteCmdKeys`' members (run mwue75ih: no `command-exit` sibling, so the count of failing tests read "type errors").
 * @param {any} s @returns {boolean}
 */
function isSuiteRunner(s) {
  if (!s || typeof s !== 'object') return false;
  if (s.kind === 'command-exit') return true;
  const p = s.params;
  return s.kind === 'count-not-worse' && !!p && typeof p === 'object' && p.direction === 'higher-is-better' && p.baseline === 'seed';
}

/**
 * Stage name to its plain question, off a signed spec's `closeDecl.stages` — the one pass that gathers every
 * `command-exit` stage's cmd+args FIRST (so the failing-test-count half of `suite-green`'s pair can be told from a
 * genuine typecheck stage) and then asks {@link stageQuestionText} per stage. `null` for a stage with no honest
 * question; an empty map for a spec with no declared stages.
 * @param {any} spec
 * @returns {Map<string, string|null>}
 */
export function stageQuestionsByName(spec) {
  /** @type {Map<string, string|null>} */
  const out = new Map();
  if (!spec || typeof spec !== 'object' || !spec.closeDecl || !Array.isArray(spec.closeDecl.stages)) return out;
  const genre = typeof spec.closeDecl.genre === 'string' ? spec.closeDecl.genre : null;
  /** @type {Set<string>} */
  const suiteCmdKeys = new Set();
  for (const s of spec.closeDecl.stages) {
    if (isSuiteRunner(s)) {
      const key = cmdKey(s.params);
      if (key !== null) suiteCmdKeys.add(key);
    }
  }
  for (const s of spec.closeDecl.stages) {
    if (!s || typeof s.name !== 'string' || s.name.length === 0) continue;
    const kind = typeof s.kind === 'string' ? s.kind : null;
    const params = s.params && typeof s.params === 'object' ? s.params : null;
    out.set(s.name, stageQuestionText({ kind, params, genre, suiteCmdKeys }));
  }
  return out;
}

/**
 * One signed fence entry in the words a person reads: `src/**` reads `src/`; a glob this cannot read as a folder or file stays as signed. The one owner both the fence question and the `~` kept-by-fence row read.
 * @param {string} e @returns {string}
 */
export function fencePlace(e) {
  const folder = /^(.+?)\/\*\*?$/.exec(e);
  const base = folder ? `${folder[1]}/` : e;
  return /[*?[\]{}]/.test(base) ? e : base;
}

/**
 * The plain question of the `$ [default]` write-fence row, built from the signed fence itself: `src/**` reads `src/`; an entry that is a glob this cannot read as a folder or file is quoted as it was signed.
 * @param {string[]} scope @returns {string}
 */
export function fenceQuestionText(scope) {
  const places = scope.map(fencePlace);
  return `only files in ${places.join(', ')} changed?`;
}

/**
 * The plain question of a job-level `$ [default]` guard row (the one list's guard rows, by guard NAME) — the one owner the plan card, Job tab, Audit, Result and the CLI print read, in place of the guard's raw name and its
 * long frozen sentence (GUARD_DESCRIPTIONS stays the older confirm-turn "protections" line). `null` for a guard with no line here: the caller keeps the old words, never an invented question.
 * @param {string} name @returns {string|null}
 */
export function guardQuestionText(name) {
  if (name === 'changed-from-seed') return 'did the run change a file?';
  if (name === 'no-suppressions') return 'no checker silenced (@ts-ignore, eslint-disable, # type: ignore)?';
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------
// The words of a drop (folded in from src/pagedropwords.js).
/** the languages whose month names bareguard 0.27 reads on a `date` fact (its `lang`), each with the name a person reads; absent `lang` = ISO YYYY-MM-DD only */
export const FACT_LANGS = Object.freeze({ en: 'English', de: 'German', fr: 'French', es: 'Spanish', it: 'Italian', pt: 'Portuguese', nl: 'Dutch' });
// IDEA A CORE (docs/product/ITEM33-BUILD.md "Addendum 2026-10-18 — Idea A core: build spec", sections 4.6 and 7): NO SILENT DROP. The ONE place
// that writes the sentence for a word, fact or rule that a page rule dropped. The plan card, the Job tab, the confirm card and the drafter's
// block all read these words; no other file writes a drop reason (a test greps for it). Plain words, written by CODE from the drop's reason
// code, never a raw code and never model-written. `<label>` is the page's own word.


/** @typedef {{line: number, rule?: number, fact: string, word?: string, reason: string, other?: string}} Dropped  `other` = what the drop is compared to: the first label (R1), the primary form (R1L), the box a sign listed twice was kept in (sign-twice: unit or currency), the fact it would have repeated (S1), the phrase it looked for (phrase-no-result) */

/** the two ways a sign listed twice can be used once; the sentence below and the read-note probes (SENTENCE_RE) both read this one list */
const SIGN_TWICE_AS = ['currency', 'unit'];

/** reason code -> the plain sentence (`d.word` = the page's word, `d.fact` = the fact's name, `d.other` = what it was compared to) */
const DROP_WORDS = /** @type {Record<string, (d: Dropped) => string>} */ ({
  'not-on-page': (d) => `"${d.word}" is not written on the page.`,
  'no-value': (d) => `The page never shows a number right after or right before "${d.word}".`,
  'reads-no-amount': (d) => `The page never shows an amount next to "${d.word}", so it was not used to write the price.`,
  'n2': (d) => `"${d.word}" is written more than once inside one line of the page, so one result cannot show it once.`,
  'r1': (d) => `"${d.word}" does not show the same values as "${d.other}", so it was not used as a second way to read it.`,
  'sign-twice': (d) => `"${d.word}" was listed twice, as a unit and as a currency; it is used once, as the ${SIGN_TWICE_AS.find((kind) => kind === d.other) ?? 'currency'}.`,
  'r1l': (d) => d.word === d.other
    ? `"${d.word}" was listed twice, as a unit and as a currency; it is used once, as the first way to write the price.`
    : `"${d.word}" does not show the same amounts as "${d.other}", so it was not used as a second way to write the price.`,
  's1-name': () => 'One result is one record; ask for N results instead.',
  's1-twice': (d) => `"${d.fact}" was listed twice; it is checked once.`,
  's1': (d) => `"${d.fact}" would read the same value as "${d.other}". The page gives no second label for it.`,
  'no-label': (d) => `No word on this page reads "${d.fact}" safely.`,
  'limit-currency': (d) => `Only the first 3 currencies are used; "${d.word}" was left out.`,
  'limit-unit': (d) => `Only the first 10 units are used; "${d.word}" was left out.`,
  'unit-too-long': (d) => `"${d.word}" is longer than 100 characters, so it was not used.`,
  'reads-no-result': () => "the price rule could not read a price in the page's results, so it is not checked.",
  'reads-no-time': (d) => `the page never shows a time right after "${d.other}", so it is not checked.`,
  'lang-not-on-page': (d) => `the page shows no month name in ${FACT_LANGS[/** @type {keyof typeof FACT_LANGS} */ (d.other ?? '')] ?? d.other}, so the date is not checked.`,
  'decimal-not-on-page': () => 'the page shows no amount written with a comma before the decimals, so it is not checked.',
  'phrase-no-result': (d) => `"${d.other}" is on the page but in none of its results, so it is not checked.`,
  'person-left': () => 'You chose to leave it Not checked.',
  'bad-shape': (d) => `The AI named a kind of value for "${d.fact}" that a check cannot read.`,
  // S1 (copied from fwdloop src/pagedropwords.js@v0.35.0): the Not-checked reasons for a job word that is not a column of the sheet. `fact` = the job's word.
  'no-column': (d) => `there is no column '${d.fact}'`,
  'no-fit': (d) => `no column fits '${d.fact}'`,
  'column-tie': (d) => `two columns fit '${d.fact}' equally`,
  // the sheet look named a word that is none of the person's own; it is not used
  'word-not-yours': (d) => `the sheet look named '${d.fact}', which is not a word in your job, so it was not used.`,
});

/** @param {Dropped} d @returns {string} the plain sentence for one drop */
export function dropSentence(d) {
  const f = DROP_WORDS[d.reason];
  return f ? f(d) : `"${d.word ?? d.fact}" was left out.`;
}

/**
 * The rows of a fact that lost something. A fact's WHOLE-fact drop is one row with its ONE reason (`full`); the words it lost are the notes of a row of their own (`full: false`),
 * never part of that reason (spec why-one-reason, hamr 2026-12-02: a reason glued from every note ended '"X" would read the same value as "X"').
 * @param {Dropped[]|undefined|null} dropped
 * @returns {{line: number, rule?: number, fact: string, full: boolean, sentences: string[]}[]}
 */
export function dropRows(dropped) {
  /** @type {Map<string, {line: number, rule?: number, fact: string, full: boolean, sentences: string[]}>} */
  const rows = new Map();
  for (const d of Array.isArray(dropped) ? dropped : []) {
    const full = d.word === undefined;
    const key = `${d.line}\u0000${d.rule ?? ''}\u0000${d.fact}\u0000${full}`;
    let row = rows.get(key);
    if (!row) { row = { line: d.line, ...(d.rule === undefined ? {} : { rule: d.rule }), fact: d.fact, full, sentences: [] }; rows.set(key, row); }
    const sentence = dropSentence(d);
    if (!row.sentences.includes(sentence)) row.sentences.push(sentence);
  }
  return [...rows.values()];
}

/**
 * THE one owner of a row's reason (a Not-checked row's "why", the drafter's NOT CHECKED line, the card's line): a whole-fact row says ONE sentence, its first (the fact's own reason).
 * A row of word notes says them as they are. Nothing else joins drop sentences.
 * @param {{full: boolean, sentences: string[]}} row @returns {string}
 */
export function lookWhyOf(row) {
  return row.full ? String(row.sentences[0] ?? '') : row.sentences.join(' ');
}

/**
 * A row as one Not-checked line, in the person's own words: `line N: "<the ~ rule as written, or the fact's name>" — <sentences>`.
 * @param {{line: number, rule?: number, fact: string, full: boolean, sentences: string[]}} row @param {any[]|null|undefined} jobLines @param {(l: any) => string[]} rulesOf
 * @returns {string}
 */
export function dropLine(row, jobLines, rulesOf) {
  const jl = (jobLines ?? []).find((/** @type {any} */ l) => l && l.n === row.line);
  const rule = row.rule === undefined || !jl ? undefined : rulesOf(jl)[row.rule - 1];
  return `line ${row.line}: "${rule ?? row.fact}" — ${lookWhyOf(row)}`;
}

// HOW THE PAGE WAS READ (run mvij7kuk, flight-c1): a drop of ONE WORD whose fact is still checked is a NOTE about the form code did not use, not
// something left unchecked. The sentences for those reasons are WORD-level; every other sentence (a whole fact left out) keeps the line under
// Not checked. Classified from the line's own words, so it holds for a signed spec already on disk.
const WORD_REASONS = ['not-on-page', 'no-value', 'reads-no-amount', 'n2', 'r1', 'sign-twice', 'r1l', 'limit-currency', 'limit-unit', 'unit-too-long'];
/** a string made safe to splice into a RegExp: the one owner (src/factwords.js and src/checkblock.js import it) @param {string} s */
export const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SENTENCE_RE = (() => {
  const [W, O] = ['\u0001w\u0001', '\u0001o\u0001'];
  /** @type {string[]} */
  const alts = [];
  for (const reason of WORD_REASONS) {
    const probes = reason === 'r1l' ? [{ word: W, other: W }, { word: W, other: O }] : reason === 'sign-twice' ? SIGN_TWICE_AS.map((other) => ({ word: W, other })) : [{ word: W, other: O }];
    for (const p of probes) alts.push(escapeRe(DROP_WORDS[reason](/** @type {any} */ ({ ...p, reason, line: 0, fact: 'f' }))).split(escapeRe(W)).join('[^"]+').split(escapeRe(O)).join('[^"]+'));
  }
  return new RegExp(`^(?:(?:${alts.join('|')})(?: |$))+$`);
})();

/** the s1 and s1-twice sentences as patterns whose one capture is the name of the fact that still carries the guardrail (built from the one DROP_WORDS table) */
const S1_RE = (() => {
  const [F, O] = ['\u0001f\u0001', '\u0001o\u0001'];
  const pat = (/** @type {string} */ reason) => escapeRe(DROP_WORDS[reason](/** @type {any} */ ({ fact: F, other: O, reason, line: 0 }))).split(escapeRe(F)).join('[^"]+').split(escapeRe(O)).join('([^"]+)');
  const twice = escapeRe(DROP_WORDS['s1-twice'](/** @type {any} */ ({ fact: F, reason: 's1-twice', line: 0 }))).split(escapeRe(F)).join('([^"]+)');
  return new RegExp(`${pat('s1')}|${twice}`, 'g');
})();

/**
 * An `s1` drop (a second fact that would read the same value as one already kept) is a NOTE when that OTHER fact is still signed: the guardrail
 * is checked by it. With the other fact not signed, or no signed list given, the sentence stays Not checked. Every sentence of a row must qualify.
 * @param {string} text one Not-checked line @param {string[]|null|undefined} [signed] the names of the facts the plan signs
 * @returns {boolean} true when the line only says which written forms of a still-checked fact were not used
 */
export function isReadNote(text, signed) {
  const m = /^line \d+: "[^"]*" \u2014 (.+)$/s.exec(String(text));
  if (m === null) return false;
  const names = new Set(Array.isArray(signed) ? signed : []);
  let found = 0;
  const rest = m[1].replace(S1_RE, (all, a, b) => { if (!names.has(a ?? b)) return all; found += 1; return ''; }).replace(/\s+/g, ' ').trim();
  return rest === '' ? found > 0 : SENTENCE_RE.test(rest);
}

/** @param {string[]|null|undefined} items @param {string[]|null|undefined} [signed] names of the signed facts (see isReadNote)
 * @returns {{notChecked: string[], readNotes: string[]}} the lines split: what is left unchecked, and how the page was read */
export function splitReadNotes(items, signed) {
  const all = Array.isArray(items) ? items : [];
  return { notChecked: all.filter((t) => !isReadNote(t, signed)), readNotes: all.filter((t) => isReadNote(t, signed)) };
}

// ---------------------------------------------------------------------------------------------------------------------------
// The words of a schedule (folded in from src/schedulewords.js) and the one money spelling they use (from src/panelmoney.js).
// The panel's ONE money spelling (hamr's ruling 2026-10-19, PRD "Part 6 rulings" (3)):
//   - an amount of $0.01 or more: 2 decimals, rounded half-up ("$0.82", "$3.71");
//   - a REAL positive amount under a cent: 4 decimals ("$0.0054"), never "<$0.01" and never "$0.00"
//     (one too small for 4 decimals reads "<$0.0001"; one that rounds up to a cent reads "$0.01");
//   - exact zero: "$0.00"; null/undefined/non-finite: "unknown" (never a fabricated $0).
// `src/panel/index.html` carries a browser-script copy of this same function (`panelMoney`, it
// cannot import a module); tests/panel-page.test.js pins the two to identical output. The CLI's own
// 4-decimal `money()` (src/replay.js) is a different, unchanged spelling.
/**
 * @param {number|null|undefined} n a dollar amount
 * @returns {string}
 */
export function panelMoney2(n) {
  if (n === null || n === undefined) return 'unknown';
  const v = Number(n);
  if (!Number.isFinite(v)) return 'unknown';
  // clean to 6-decimal precision first (the precision src/text.js sums to) so a float sitting just
  // under an exact boundary is never mis-rounded
  const clean = Math.round(v * 1e6) / 1e6;
  if (clean > 0 && clean < 0.01) {
    const units = Math.round(clean * 1e4 + 1e-6);
    if (units <= 0) return '<$0.0001';
    if (units >= 100) return '$0.01';
    return `$${(units / 1e4).toFixed(4)}`;
  }
  const cents = Math.max(0, Math.round(clean * 100 + 1e-6));
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * {@link panelMoney2} with the "at least" sign in front when the figure is only a floor (`complete === false`). ONE owner of the
 * `≥` prefix the run screens, the readouts and the panel each spelled by hand.
 * @param {number|null|undefined} n a dollar amount
 * @param {boolean|null|undefined} complete `false` = the amount is a floor (some spend could not be priced or read)
 * @returns {string}
 */
export function atLeastMoney(n, complete) {
  return `${complete === false ? '≥' : ''}${panelMoney2(n)}`;
}

// T Part 3 (PANEL-BUILD.md T addendum, C.3 / C.6): the WORDS of a schedule. ONE owner of these strings. Pure
// functions: typed facts in, a fixed sentence out. No model text ever reaches a sentence (the only slot-fills are
// numbers, a file or folder name and the person's own path). `home` is injected (never a default inside a test).
// Rewritten from fwdloop src/summary-words.js (`scheduledWords`, `slotWords`, `nextTimeWords`, `nextInWords`,
// `scheduledNextFor`, `catchUpWords`), minus `endedWords` and every ask (bareloop has neither:
// its ENDED block is `endedFor` in src/panel/server.js).

/** @typedef {import('./trigger.js').Trigger} Trigger */

/** @param {string} p @returns {string} the last part of a path (the file name) */
const fileNameOf = (p) => p.replace(/\/+$/, '').split('/').pop() ?? '';
const DAY_PLURAL = { mon: 'Mondays', tue: 'Tuesdays', wed: 'Wednesdays', thu: 'Thursdays', fri: 'Fridays', sat: 'Saturdays', sun: 'Sundays' };
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS_INDEX = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** @param {number} n */
const two = (n) => String(n).padStart(2, '0');
/** @param {{hour: number, minute: number}} s */
const hhmm = (s) => `${two(s.hour)}:${two(s.minute)}`;

/** A path with the home folder shown as `~`. @param {string} p @param {string|undefined} home */
function tilde(p, home) {
  if (home && (p === home || p.startsWith(`${home}/`))) return `~${p.slice(home.length)}`;
  return p;
}

/**
 * Every schedule button/word the page shows lives here, so a reword is ONE edit (hamr will reword on his walk).
 * The server sends this table with the run detail and the schedule card; the page reads every label from it.
 */
/** why ticked days make no schedule (`clockTriggerOfTicks`, src/triggerclock.js) */
export const SCHEDULE_DAYS_SAY = Object.freeze({
  none: 'Tick at least one day',
  bad: 'The days ticked are not days of the week',
  time: 'The time must be a whole hour 0-23 and minute 0-59',
});

export const SCHEDULE_WORDS = Object.freeze({
  byHand: 'By hand',
  cancelSchedule: 'Cancel schedule',
  cancelWords: 'Cancel schedule',
  // the Run tab's buttons (never relabelled in place: a different state is a different button)
  scheduleRun: 'Schedule run',
  cancelModify: 'Cancel / modify schedule',
  // the one main button of the schedule card
  signSchedule: 'Sign schedule',
  nothingChanged: 'Nothing changed yet. This card only sets or adjusts the schedule; it never runs the job.',
  confirmPrefix: 'Confirm: ',
  // the When field and the blocks
  whenLabel: 'When',
  nowPrefix: 'Now: ',
  scheduledLabel: 'SCHEDULE',
  nextLabel: 'NEXT',
  // ITEM33-BUILD addenda 2026-11-30e and 2026-12-01 (R1, R2): the ONE list of schedule choices, read by both cards. WHICH of these a job gets is `scheduleChoicesOf` (src/schedulechoices.js), never this table.
  choice: Object.freeze({
    hand: 'By hand',
    'every-minutes': 'Every … minutes',
    days: 'Every … at',
    'new-file': 'When a new file arrives in <folder>',
    'file-updated': 'When <file> is updated',
    'new-ticket': 'When a new ticket arrives in <input>',
  }),
  // the radios under "Every … minutes" (the page paints them from this list; the last, 60, is the default: fewest runs)
  minuteChoices: Object.freeze([15, 30, 60]),
  // the day tick boxes of the "Every day ticked" choice, in week order (the page paints them from this list)
  dayTicks: Object.freeze([['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']]),
  timeBox: 'Time, HH:MM',
  // RULED 2026-10-15: the Needs-you pill of a schedule that gave up (hamr may reword)
  gaveUpPill: 'Check',
  // RULED 2026-10-15 (aligned with fwdloop M9 am7): the SCHEDULE row's second line when the last fire started nothing
  problemNext: 'next: fix it in Cancel / modify schedule',
  monthNext: 'next: raise the limit in Settings, or it starts on the 1st',
  acceptWaiting: 'waiting for your Accept (the next run does not wait)',
  // R7 (piece 9, fwd SCHEDULE_WAITING_SAY): a schedule signed with the job on the New job card is off until the job's first green run (a rubric job: until that run is accepted)
  waiting: 'Schedule waiting for a green run',
  scheduleGroup: 'schedule',
  notGreen: refusalWords('schedule-card', 'not-green', {}),
  // R7: the New job card's Schedule row (fwd's three words and two hints; the rubric hint is bareloop's own, because a judged green waits for the Accept)
  card: Object.freeze({
    label: 'Schedule',
    hint: 'off until the first green run, then turns on',
    rubricHint: 'off until the first green run is accepted, then turns on',
    ticketHint: 'the first run reads the newest ticket at the time it starts; older tickets never run',
  }),
  stale: refusalWords('schedule-card', 'stale', {}),
});

/** `&`, `<`, `>` and quotes made safe for page markup. @param {string} s */
const markup = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * R7 (piece 9): the New job card's Schedule row is served with its words from {@link SCHEDULE_WORDS}`.card`, never typed into the page: each token in `index.html` is replaced by
 * the server when the page is sent (the way the port is), so a reword is ONE edit here. @param {unknown} choicesByFlow the New job card's choices per Flow, from `newCardChoices` (src/schedulechoices.js: this file imports nothing) @returns {Record<string, string>} token -> escaped words
 */
export function scheduleCardFill(choicesByFlow) {
  const c = SCHEDULE_WORDS.card;
  return {
    __BARELOOP_SCHED_LABEL__: markup(c.label),
    // the day ticks and the time box label, from the table (`<` escaped so the JSON can never close the page's script)
    __BARELOOP_SCHED_DAYS__: JSON.stringify(SCHEDULE_WORDS.dayTicks).replace(/</g, '\\u003c'),
    __BARELOOP_SCHED_MINUTES__: JSON.stringify(SCHEDULE_WORDS.minuteChoices),
    __BARELOOP_SCHED_TIME__: markup(SCHEDULE_WORDS.timeBox),
    __BARELOOP_SCHED_HINT__: markup(c.hint),
    __BARELOOP_SCHED_HINT_RUBRIC__: markup(c.rubricHint),
    __BARELOOP_SCHED_HINT_TICKET__: markup(c.ticketHint),
    // the New job card's choices per Flow, from the ONE owner; `<` is escaped so the JSON can never close the page's script
    __BARELOOP_SCHED_CHOICES__: JSON.stringify(choicesByFlow).replace(/</g, '\\u003c'),
  };
}

/**
 * What starts the job, in words. `null` (by hand) has no sentence.
 * @param {Trigger|null|undefined} t @param {string} [home]
 * @returns {string|null}
 */
export function scheduledWords(t, home) {
  if (!t) return null;
  if (t.kind === 'daily') return `Every day at ${hhmm(t)}`;
  if (t.kind === 'weekdays') return `Weekdays at ${hhmm(t)}`;
  if (t.kind === 'weekly') return `${DAY_PLURAL[/** @type {keyof typeof DAY_PLURAL} */ (t.day)] ?? t.day} at ${hhmm(t)}`;
  if (t.kind === 'every-minutes') return `Every ${t.minutes} minutes`;
  if (t.kind === 'days') return `Every ${t.days.map((/** @type {string} */ d) => DAY_SHORT[DAYS_INDEX[d]] ?? d).join(', ')} at ${hhmm(t)}`;
  if (t.kind === 'file-updated') return `When ${fileNameOf(t.path)} is updated`;
  if (t.kind === 'new-ticket') return `When a new ticket arrives in ${t.input}`;
  const folder = tilde(/** @type {{folder: string}} */ (t).folder, home);
  return `When a new file arrives in ${folder.endsWith('/') ? folder : `${folder}/`}`;
}

/** "Mon 13 Oct, 09:00" — local time, fixed English names (never the machine's locale). @param {number} ms */
export function slotWords(ms) {
  const d = new Date(ms);
  return `${DAY_SHORT[d.getDay()]} ${d.getDate()} ${MONTH_SHORT[d.getMonth()]}, ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/**
 * The Scheduled card's first line: "today 17:00", "tomorrow 09:00", else the date the NEXT line already says
 * ("Tue 20 Oct, 09:05"). Local time, by calendar day. @param {number} ms the next run @param {number} now
 */
export function nextTimeWords(ms, now) {
  const d = new Date(ms);
  const day = (/** @type {Date} */ x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const apart = Math.round((day(d) - day(new Date(now))) / 86_400_000);
  if (apart === 0) return `today ${two(d.getHours())}:${two(d.getMinutes())}`;
  if (apart === 1) return `tomorrow ${two(d.getHours())}:${two(d.getMinutes())}`;
  return slotWords(ms);
}

/** "next in 20m" / "next in 3h" / "next in 3d" (whole units, rounded down, never "0m"). @param {number} ms @param {number} now */
export function nextInWords(ms, now) {
  const mins = Math.max(1, Math.floor((ms - now) / 60_000));
  if (mins < 60) return `next in ${mins}m`;
  const hours = Math.floor(mins / 60);
  return hours < 48 ? `next in ${hours}h` : `next in ${Math.floor(hours / 24)}d`;
}

/** R9 (fwd 9b.3): the one red line for a ticket look that could not read, with its cause (never "0 new"). The look cadence is fixed at 15 minutes. @param {{at: number, why: string}} p */
export const lookProblemWords = (p) => `could not read the tickets: ${String(p.why).trim().replace(/\.$/, '').replace(/([?!])$/, '$1')}${/[?!]$/.test(String(p.why).trim()) ? '' : '.'} It looks again in 15 minutes.`;

/**
 * NEXT of a scheduled job: one sentence, first match wins.
 *  1. a run of this job is waiting for the person's Accept (the next scheduled run does NOT wait for it, T7);
 *  2. the latest outcome this month is `monthly-exhausted` (amounts from the row), RED;
 *  3. a clock kind with a next slot; 4. a file kind that is armed; 5. not armed yet.
 * A last outcome of `refused` goes in front of 3-5, so a trigger that cannot start is never silent.
 * `red` is the typed flag for "the person must act": the page paints it and never guesses from the text.
 * @param {{trigger: Trigger, armed: boolean, nextSlotMs: number|null, lastOutcome: any, waitingRunNo: number|null, now: number, retryInMs?: number|null, gaveUp?: any, lookProblem?: {at: number, why: string}|null}} f
 *   `lastOutcome` = the newest outcome row of the CURRENT signing (`kind`, `at` in ms, `why`, `leftUsd`, `needUsd`, `atLeast`)
 * @returns {{text: string, red: boolean}}
 */
export function scheduledNextFor(f) {
  const { trigger, armed, nextSlotMs, lastOutcome, waitingRunNo, now, retryInMs = null, gaveUp = null, lookProblem = null } = f;
  /** @param {string} text @param {boolean} [red] */
  const say = (text, red = false) => ({ text, red });
  if (waitingRunNo !== null) return say(`Run ${waitingRunNo} is waiting for your Accept. The next scheduled run does not wait for it.`);
  if (gaveUp && typeof gaveUp === 'object') return say(gaveUpNextWords(gaveUp.why), true);
  if (lookProblem) return say(`The last look ${lookProblemWords(lookProblem)}`, true);   // R9 (fwd 9b.3): a look that could not read is never "waiting for a new ticket"
  const last = lastOutcome && typeof lastOutcome === 'object' ? lastOutcome : null;
  const sameMonth = last !== null && sameMonthAs(last.at, now);
  if (last !== null && last.kind === 'monthly-exhausted' && sameMonth && typeof last.leftUsd === 'number' && typeof last.needUsd === 'number') {
    const left = last.atLeast === true ? `at most ${panelMoney2(last.leftUsd)} left` : `${panelMoney2(last.leftUsd)} left`;
    return say(`Paused: not enough money left this month (${left}, a run needs up to ${panelMoney2(last.needUsd)}). Raise the monthly limit in Settings, or it starts again on the 1st.`, true);
  }
  const lead = last !== null && last.kind === 'refused' && typeof last.why === 'string' && last.why !== '' ? `The last try did not start: ${last.why} ${retryWords(retryInMs)}` : '';
  const red = lead !== '';
  if (!armed) return say(`${lead}Not armed yet: the panel arms it on its next check.`, red);
  if (trigger.kind === 'file-updated') return say(`${lead}Watching for it. A run starts when its contents change.`, red);
  if (trigger.kind === 'new-file') return say(`${lead}Watching for it. A run starts for each new file.`, red);
  if (trigger.kind === 'new-ticket') return say(`${lead}Watching for it. A run starts for each new ticket.`, red);
  if (nextSlotMs === null) return say(`${lead}Not armed yet: the panel arms it on its next check.`, red);
  return say(`${lead}Next run ${slotWords(nextSlotMs)}.`, red);
}

/** Is `atMs` in the same local calendar month as `nowMs`? A non-number is never. @param {unknown} atMs @param {number} nowMs */
export function sameMonthAs(atMs, nowMs) {
  if (typeof atMs !== 'number' || !Number.isFinite(atMs)) return false;
  const a = new Date(atMs); const n = new Date(nowMs);
  return a.getFullYear() === n.getFullYear() && a.getMonth() === n.getMonth();
}

/** RULED 2026-10-15: the red NEXT of a schedule that gave up. @param {unknown} why the refusal's own words */
export function gaveUpNextWords(why) {
  const w = typeof why === 'string' ? why.trim().replace(/\.$/, '') : '';
  return `Stopped trying after 60 minutes: ${w}. Fix it, then Cancel / modify schedule to start again.`;
}

/** The give-up date on the Needs-you card, local `MM/DD HH:MM`. @param {number} ms */
export function gaveUpDateWords(ms) {
  const d = new Date(ms);
  return `${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** RULED 2026-10-15: after an install-needed refusal, the wait that is left, in whole minutes rounded up; '' when no wait. @param {number|null|undefined} ms */
export function retryWords(ms) {
  if (typeof ms !== 'number' || !(ms > 0)) return '';
  const m = Math.ceil(ms / 60_000);
  return `Trying again in ${m} minute${m === 1 ? '' : 's'}. `;
}

/** The fixed catch-up sentence from a run's `trigger.json`. @param {any} rec */
export function catchUpWords(rec) {
  return rec && typeof rec === 'object' && rec.catchUp === true ? 'This run was a catch-up: it started more than 2 minutes after its set time (the panel was off).' : null;
}

/**
 * A spawn error AFTER the consuming row: `tries` releases so far, `max` the bound. Under the bound it will be tried again;
 * at the bound it stays consumed and says so. @param {string} why @param {number} tries @param {number} max
 */
export function lateRefusalWords(why, tries, max) {
  return tries < max ? `${why} It will be tried again.` : `${why} It was tried ${max} times and is given up on.`;
}

// ---------------------------------------------------------------------------------------------------------------------------
// RULED 2026-10-15 (aligned with fwdloop M9 am7): the schedule on the Run, Job and Audit tabs. ONE owner of these sentences.

/** "10/15 13:40" — local time. @param {number} ms */
export const dateTimeWords = (ms) => gaveUpDateWords(ms);

/** @param {string} s */
export const lowerFirst = (s) => (s === '' ? s : s[0].toLowerCase() + s.slice(1));

/** "Thu 10/16 08:15" — local time, fixed English day names. @param {number} ms */
export function nextSlotShort(ms) {
  const d = new Date(ms);
  return `${DAY_SHORT[d.getDay()]} ${two(d.getMonth() + 1)}/${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** @param {any} rec a run's `trigger.json` @returns {boolean} */
function isNewFile(rec) {
  if (rec.triggerKind) return rec.triggerKind === 'new-file';
  return typeof rec.trigger === 'string' && rec.trigger.startsWith('When a new file arrives');
}

/**
 * Job tab, "Started": how the run began, then its local start time. `rec` = the run's `trigger.json` (null on a hand run).
 * @param {any} rec @param {number|null} atMs the run's start
 */
export function startedWords(rec, atMs) {
  const when = atMs === null ? '' : ` · ${dateTimeWords(atMs)}`;
  if (!rec || typeof rec !== 'object') return `${SCHEDULE_WORDS.byHand}${when}`;
  const trig = typeof rec.trigger === 'string' ? rec.trigger : '';
  let how;
  if (rec.kind === 'ticket') {
    how = `By a new ticket: #${rec.ticket}`;
  } else if (rec.kind === 'file') {
    const name = fileNameOf(String(rec.file ?? ''));
    how = isNewFile(rec) ? `By a new file: ${name}` : `By a file update: ${name}`;
  } else {
    how = `By the schedule: ${lowerFirst(trig)}`;
    if (rec.catchUp === true) {
      const min = typeof rec.lateMs === 'number' && rec.lateMs > 0 ? Math.round(rec.lateMs / 60_000) : null;
      how += min === null ? ' · catch-up' : ` · catch-up, ${min} min late`;
    }
  }
  return `${how}${when}`;
}

/**
 * Audit, first row of a run a schedule started. @param {any} rec `trigger.json` @param {number|null} originNo the origin run's number
 */
export function startedAuditWords(rec, originNo) {
  const from = originNo === null ? '' : ` · from run-${originNo}`;
  if (rec.kind === 'ticket') return `started by the schedule · new ticket #${rec.ticket}${from}`;
  if (rec.kind === 'file') return `started by the schedule · ${isNewFile(rec) ? 'new file' : 'file update'} ${fileNameOf(String(rec.file ?? ''))}${from}`;
  const slot = typeof rec.slot === 'number' ? ` · slot ${two(new Date(rec.slot).getHours())}:${two(new Date(rec.slot).getMinutes())}` : '';
  return `started by the schedule · ${lowerFirst(String(rec.trigger ?? ''))}${slot}${from}${rec.catchUp === true ? ' · catch-up' : ''}`;
}

/** a refusal's own words without its trailing "Nothing started." or "Nothing spent." (the table's reader of both) @param {unknown} why */
function reasonOf(why) {
  return withoutNothingStarted(why).trim().replace(/\.$/, '');
}

/**
 * A fire that started nothing, in plain words. `short` = the SCHEDULE row's `last` reason; else the Audit group's line.
 * @param {any} row a ledger row (`busy` | `monthly-exhausted` | `refused` | `gave-up`) @param {boolean} [short]
 */
export function skippedWords(row, short = false) {
  if (row.kind === 'busy') return short ? 'busy: a run of this job was still working' : endNothingStarted('busy: a run of this job was still working.');
  if (row.kind === 'monthly-exhausted') {
    const left = typeof row.leftUsd === 'number' ? `${row.atLeast === true ? 'at most ' : ''}${panelMoney2(row.leftUsd)}` : 'little';
    const need = typeof row.needUsd === 'number' ? panelMoney2(row.needUsd) : 'more';
    return short ? `month used up: ${left} left, needs ${need}` : endNothingSpent(`month used up: ${left} left, needs ${need}.`);
  }
  const r = lowerFirst(reasonOf(row.why));
  return short ? `refused: ${r}` : endNothingStarted(`refused: ${r}.`);
}

/**
 * Job tab, "Schedule": the job's schedule NOW and what it is bound to. The first part IS the Run tab's line ({@link scheduledWords}),
 * first letter lowered, so the two can never disagree.
 * @param {{trigger: Trigger|null, originNo: number|null, model: string|null, destination: string|null, home?: string, waiting?: boolean}} f `waiting` (R7): signed with the job and still off
 */
export function jobScheduleWords(f) {
  const w = f.trigger ? scheduledWords(f.trigger, f.home) : null;
  if (w === null) return 'none';
  const parts = [lowerFirst(w)];
  if (f.waiting === true) parts.push(lowerFirst(SCHEDULE_WORDS.waiting));
  if (f.originNo !== null) parts.push(`from run-${f.originNo}`);
  if (f.model) parts.push(f.model);
  if (f.destination) parts.push(tilde(f.destination, f.home));
  return parts.join(' · ');
}

/** RULED 2026-10-15: the SCHEDULE row's `next` while an install-needed refusal is waiting to be tried again. @param {number} ms */
export function retryNextWords(ms) {
  const m = Math.max(1, Math.ceil(ms / 60_000));
  return `next: tries again in ${m} min`;
}

/** Audit schedule section, the `this run` words of a run the schedule started (the head already says which schedule and from where). @param {any} rec `trigger.json` */
export function sectionThisRunWords(rec) {
  if (rec.kind === 'ticket') return `started by the schedule · new ticket #${rec.ticket}`;
  if (rec.kind === 'file') return `started by the schedule · ${isNewFile(rec) ? 'new file' : 'file update'} ${fileNameOf(String(rec.file ?? ''))}`;
  let late = '';
  if (rec.catchUp === true) {
    const min = typeof rec.lateMs === 'number' && rec.lateMs > 0 ? Math.round(rec.lateMs / 60_000) : null;
    late = min === null ? ' · catch-up' : ` · catch-up, ${min} min late`;
  }
  return `started by the schedule · ${lowerFirst(String(rec.trigger ?? ''))}${late}`;
}

/** Audit schedule section, folded tail: `1 try started nothing` / `N tries started nothing`; '' for none. @param {number} n */
export function triesTailWords(n) {
  return n > 0 ? `${n} ${n === 1 ? 'try' : 'tries'} started nothing` : '';
}

/** the card line of a run that can be resumed says so: the line, then ' — resume' @param {string} line @param {boolean} resumeOk @returns {string} */
export const withResume = (line, resumeOk) => (resumeOk ? `${line} — resume` : line);

// borrowed-from: fwdloop src/refusalwords.js@v0.42.0 (`ACTION_WORDS`, `actionWords`; M21 am13c item 3), keyed here by bareloop's own tool names (src/tools.js `toolAction`, TOOL_BY_VERB)
/** the plain phrase for each action a step can take, shown in the Rounds table's Action column: a gate-audit row's tool (`args.tool`, else its action type); a tool not on this table (an MCP tool) keeps its own name. The one table; the page holds none. */
const ACTION_WORDS = Object.freeze({
  read: 'read', shell_read: 'read', shell_grep: 'searched files', write: 'wrote a file', shell_write: 'wrote a file', edit: 'changed a file', shell_edit: 'changed a file',
  ctx_recall: 'looked up code', ctx_get: 'read part of a file', ctx_impact: 'found what uses it', ctx_related: 'found linked files', ctx_recent: 'listed recent changes',
  ctx_compress: 'read a function\'s outline', ctx_peek: 'glanced at set-aside text', ctx_stash: 'set text aside', ctx_remember: 'saved a note', ctx_forget: 'dropped a note',
});
/** @param {string} tool the action's tool name or type @returns {string} */
export const actionWords = (tool) => (Object.hasOwn(ACTION_WORDS, tool) ? /** @type {Record<string, string>} */ (ACTION_WORDS)[tool] : tool);
