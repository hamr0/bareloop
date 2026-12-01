// ITEM33-BUILD addenda 2026-11-30e (R1-R3) and 2026-12-01: the ONE owner of which schedule choices a job gets. Both cards (the New job card's Schedule row, the existing-job card's When field) show exactly
// what `scheduleChoicesOf` returns, the New job card's $0 check (src/cardschedule.js) and the sign-time check (src/panel/schedules.js) ask `allowsTrigger` of the same list, so the page and
// the check can never disagree. The page lists no kind. Every word is src/refusalwords.js `SCHEDULE_WORDS.choice`.
//   choice = { id, words, trigger, needs, field?, inputs?, kinds? }
//     trigger  the typed trigger WITHOUT what the person fills in (null = by hand); the page adds the box the choice `needs`
//     needs    null | 'minutes' (15 | 30 | 60 radio -> trigger.minutes) | 'days' (ticked days + HH:MM -> {kind:'ticks', days, hour, minute}, mapped by `clockTriggerOfTicks`) | 'path' (-> trigger[field]) | 'input' (-> trigger.input, one of `inputs`)
//     kinds    the stored kinds this choice stands for (the day ticks: daily, weekdays, weekly, days), so a signed old schedule opens on it and is allowed by it
import { SCHEDULE_WORDS, refusalWords } from './refusalwords.js';
import { ticketInputLabels } from './ticketschedule.js';
import { looksLikeRepoSource } from './source.js';
import { isFileTrigger, isTicketTrigger } from './trigger.js';
import { checkTarget } from './triggerfiles.js';
import { dirname } from 'node:path';
import { existsSync } from 'node:fs';

/** @typedef {{id: string, words: string, trigger: Record<string, unknown>|null, needs: null|'minutes'|'days'|'path'|'input', field?: 'folder'|'path', inputs?: string[], kinds?: string[]}} Choice */

/** @param {keyof typeof SCHEDULE_WORDS.choice} id @param {Record<string, unknown>|null} trigger @param {Choice['needs']} needs @param {Partial<Choice>} [more] @returns {Choice} */
const choice = (id, trigger, needs, more = {}) => ({ id, words: SCHEDULE_WORDS.choice[id], trigger, needs, ...more });

/**
 * Which schedule choices this job gets (R3): By hand, every Every choice and the day ticks for all; the two file choices for a rubric job (on the existing card: whose first input is not a repo;
 * on the New card: whose Flow is Plain, ITEM33-BUILD 2026-12-01, the repo check being the sign-time backstop); "a new ticket" only for a Tickets MCP job (on the New card: by its Flow; on the
 * existing card: by the signed Inputs, today's `ticketInputLabels`, plus a schedule already signed on one).
 * @param {{newCard?: boolean, flowType?: string, spec?: any, verdictType?: string, firstInput?: string, current?: {kind: string, input?: string}|null}} [o]
 *   `verdictType` = the job's signed check type ('soft-green' = a rubric job; on the New card the Check type select, as that); `firstInput` = the existing card's first Inputs value;
 *   `current` = the trigger the job is already signed with
 * @returns {Choice[]}
 */
export function scheduleChoicesOf(o = {}) {
  const { newCard = false, spec = null, verdictType, firstInput, current = null } = o;
  const flowType = o.flowType ?? spec?.flowType;
  /** @type {Choice[]} */
  const out = [
    choice('hand', null, null),
    choice('every-minutes', { kind: 'every-minutes' }, 'minutes'),
    choice('days', { kind: 'ticks' }, 'days', { kinds: ['daily', 'weekdays', 'weekly', 'days'] }),
  ];
  const rubric = verdictType === 'soft-green';
  const files = newCard ? rubric && flowType === 'plain' : rubric && !(firstInput && looksLikeRepoSource(firstInput));
  if (files) out.push(choice('new-file', { kind: 'new-file' }, 'path', { field: 'folder' }), choice('file-updated', { kind: 'file-updated' }, 'path', { field: 'path' }));
  if (newCard) {
    if (flowType === 'tickets') out.push(choice('new-ticket', { kind: 'new-ticket' }, null));
  } else {
    const labels = ticketInputLabels(spec);
    const inputs = labels.length > 0 ? labels : (current?.kind === 'new-ticket' && typeof current.input === 'string' ? [current.input] : []);
    if (inputs.length > 0) out.push(choice('new-ticket', { kind: 'new-ticket' }, 'input', { inputs }));
  }
  return out;
}

/** The New job card's choices for each Flow and Check type (the page holds this and picks by its two selects): flow -> 'deterministic' | 'rubric' -> choices. */
export function newCardChoices() {
  return Object.fromEntries(['plain', 'mcp', 'tickets'].map((flowType) => [flowType, {
    deterministic: scheduleChoicesOf({ newCard: true, flowType, verdictType: 'green' }),
    rubric: scheduleChoicesOf({ newCard: true, flowType, verdictType: 'soft-green' }),
  }]));
}

/**
 * Is this trigger one of these choices? Only the choice's own fields count (the kind, 15/30/60 minutes); what the person filled in is the validator's.
 * @param {Choice[]} choices @param {unknown} t
 */
export function allowsTrigger(choices, t) {
  const o = /** @type {Record<string, unknown>} */ (t ?? {});
  return choices.some((c) => (c.kinds ? c.kinds.includes(/** @type {string} */ (o.kind)) : c.trigger !== null && Object.entries(c.trigger).every(([k, v]) => o[k] === v)));
}

/**
 * The ONE sign-time check of a trigger (ITEM33-BUILD 2026-12-01), run by the New job card's $0 check, by signing a schedule with the job and by the existing card's two clicks. A file
 * trigger on a job whose first Inputs line is a repo is refused (the backstop, in plain words); a trigger the job's choices do not offer is refused; a file trigger's folder or file must be
 * usable NOW (`checkTarget`, and a watched file's folder must exist). A ticket trigger is the ticket owner's (`ticketLookOf`). Pure reads, $0.
 * @param {unknown} trigger a validated trigger @param {{end: (words: string) => string, choices: Choice[], firstInput?: string, existingCard?: boolean}} o
 * @returns {string|null} the plain words of the refusal, or null when it may be signed
 */
export function triggerSignProblem(trigger, o) {
  if (isTicketTrigger(trigger)) return null;
  if (isFileTrigger(trigger) && o.firstInput && looksLikeRepoSource(o.firstInput)) return o.end(refusalWords('trigger-sign', 'repo-file-trigger', {}));
  // on the existing card a job that is not offered the file choices is a code / repo job (the repo words); on the New card it is the wrong Check type or Flow
  if (!allowsTrigger(o.choices, trigger)) return o.end(isFileTrigger(trigger) && o.existingCard ? refusalWords('trigger-sign', 'repo-file-trigger', {}) : refusalWords('trigger-sign', 'file-trigger', {}));
  if (!isFileTrigger(trigger)) return null;
  try {
    checkTarget(trigger.kind === 'new-file' ? 'new' : 'updated', trigger.kind === 'new-file' ? trigger.folder : trigger.path);
    if (trigger.kind === 'file-updated' && !existsSync(dirname(trigger.path))) throw new Error(refusalWords('schedule-set', 'folder-missing', { path: trigger.path }));
  } catch (e) {
    return o.end(refusalWords('trigger-sign', 'trigger-unusable', { message: /** @type {Error} */ (e).message.replace(/\.$/, '') + '.' }));
  }
  return null;
}
