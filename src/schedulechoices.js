// ITEM33-BUILD addendum 2026-11-30e (R1-R3): the ONE owner of which schedule choices a job gets. Both cards (the New job card's Schedule row, the existing-job card's When field) show exactly
// what `scheduleChoicesOf` returns, the New job card's $0 check (src/cardschedule.js) and the sign-time check (src/panel/schedules.js) ask `allowsTrigger` of the same list, so the page and
// the check can never disagree. The page lists no kind. Every word is src/refusalwords.js `SCHEDULE_WORDS.choice`.
//   choice = { id, words, trigger, needs, field?, inputs? }
//     trigger  the typed trigger WITHOUT what the person fills in (null = by hand); the page adds the box the choice `needs`
//     needs    null | 'time' (HH:MM -> hour, minute) | 'minute' (:MM -> minute) | 'path' (-> trigger[field]) | 'input' (-> trigger.input, one of `inputs`)
import { SCHEDULE_WORDS } from './refusalwords.js';
import { DAYS } from './triggerclock.js';
import { ticketInputLabels } from './ticketschedule.js';
import { looksLikeRepoSource } from './source.js';

/** @typedef {{id: string, words: string, trigger: Record<string, unknown>|null, needs: null|'time'|'minute'|'path'|'input', field?: 'folder'|'path', inputs?: string[]}} Choice */

/** @param {keyof typeof SCHEDULE_WORDS.choice} id @param {Record<string, unknown>|null} trigger @param {Choice['needs']} needs @param {Partial<Choice>} [more] @returns {Choice} */
const choice = (id, trigger, needs, more = {}) => ({ id, words: SCHEDULE_WORDS.choice[id], trigger, needs, ...more });

/** Monday first, as the menu reads. */
const WEEK = [...DAYS.slice(1), DAYS[0]];

/**
 * Which schedule choices this job gets (R3): By hand and every Every choice for all; the two file choices only for a non-repo rubric job and never on the New job card; "a new ticket"
 * only for a Tickets MCP job (on the New card: by its Flow; on the existing card: by the signed Inputs, today's `ticketInputLabels`, plus a schedule already signed on one).
 * @param {{newCard?: boolean, flowType?: string, spec?: any, verdictType?: string, firstInput?: string, current?: {kind: string, input?: string}|null}} [o]
 *   `verdictType`/`firstInput` = the job's signed check type and its first Inputs value (the existing-job card and the sign check); `current` = the trigger the job is already signed with
 * @returns {Choice[]}
 */
export function scheduleChoicesOf(o = {}) {
  const { newCard = false, spec = null, verdictType, firstInput, current = null } = o;
  const flowType = o.flowType ?? spec?.flowType;
  /** @type {Choice[]} */
  const out = [
    choice('hand', null, null),
    choice('every-15', { kind: 'every-minutes', minutes: 15 }, null),
    choice('every-30', { kind: 'every-minutes', minutes: 30 }, null),
    choice('hourly', { kind: 'hourly' }, 'minute'),
    choice('daily', { kind: 'daily' }, 'time'),
    choice('weekdays', { kind: 'weekdays' }, 'time'),
    ...WEEK.map((day) => choice(/** @type {'weekly-mon'} */ (`weekly-${day}`), { kind: 'weekly', day }, 'time')),
  ];
  if (!newCard && verdictType === 'soft-green' && !(firstInput && looksLikeRepoSource(firstInput))) {
    out.push(choice('new-file', { kind: 'new-file' }, 'path', { field: 'folder' }), choice('file-updated', { kind: 'file-updated' }, 'path', { field: 'path' }));
  }
  if (newCard) {
    if (flowType === 'tickets') out.push(choice('new-ticket', { kind: 'new-ticket' }, null));
  } else {
    const labels = ticketInputLabels(spec);
    const inputs = labels.length > 0 ? labels : (current?.kind === 'new-ticket' && typeof current.input === 'string' ? [current.input] : []);
    if (inputs.length > 0) out.push(choice('new-ticket', { kind: 'new-ticket' }, 'input', { inputs }));
  }
  return out;
}

/** The New job card's choices for each Flow type (the page holds this and picks by its Flow select). */
export function newCardChoices() {
  return Object.fromEntries(['plain', 'mcp', 'tickets'].map((flowType) => [flowType, scheduleChoicesOf({ newCard: true, flowType })]));
}

/**
 * Is this trigger one of these choices? Only the choice's own fields count (the kind, a weekday, 15 or 30 minutes); what the person filled in is the validator's.
 * @param {Choice[]} choices @param {unknown} t
 */
export function allowsTrigger(choices, t) {
  const o = /** @type {Record<string, unknown>} */ (t ?? {});
  return choices.some((c) => c.trigger !== null && Object.entries(c.trigger).every(([k, v]) => o[k] === v));
}
