// MCP + tickets piece 9 (ITEM33-BUILD R7, port of fwd's `cardSchedule`, src/panel/authortrigger.js@v0.29.0): the $0 check of the New job card's Schedule row, before any session exists.
// The row's pick becomes the typed trigger the job is signed with (`spec.trigger`): the ticked days and the time are the card's own data (mapped to the stored kind by the ONE owner,
// `clockTriggerOfTicks`), "When a new ticket arrives" is filled from the card's Inputs (exactly one issues-list line) and the pick's tools, the same `ticketLookOf` the sign-time check and the
// scheduler's look read, and a file choice carries its folder or file (checked by `triggerSignProblem`, the one sign check the existing card's clicks and `signWithJob` run too; ITEM33-BUILD 2026-12-01). By hand = no schedule at all: the key stays absent,
// so a job with no schedule hashes exactly as before. Pure; writes nothing.
import { validateTrigger } from './trigger.js';
import { scheduleChoicesOf, triggerSignProblem } from './schedulechoices.js';
import { clockTriggerOfTicks } from './triggerclock.js';
import { ticketInputLabels, ticketLookOf } from './ticketschedule.js';
import { parseTicketList } from './ticketshape.js';
import { refusalWords, withoutNothingChanged, endNothingSpent, SCHEDULE_DAYS_SAY } from './refusalwords.js';

/**
 * @param {any} card the card as submitted (`card.schedule` = {kind:'ticks', days, hour, minute}, {kind:'every-minutes', minutes}, a file trigger {kind, folder|path}, {kind:'new-ticket'}, or absent / null / {kind: 'hand'})
 * @param {{ flowType: 'plain'|'mcp'|'tickets', pick: {server: string, tools: string[]}|null, inputs: Array<{label: string, value: string}>, rubric?: boolean, hasSchedule?: (job: string) => boolean }} o
 *   `rubric` = the card's Check type is Rubric (a rubric job on Plain files may start on a file)
 *   `hasSchedule(job)` = the job (by the card's name) already has a schedule file: the card does not overwrite it
 * @returns {{ok: true, trigger: import('./trigger.js').Trigger|null} | {ok: false, error: string}}
 */
export function cardScheduleOf(card, o) {
  const pick = card?.schedule;
  if (pick === undefined || pick === null || pick.kind === 'hand') return { ok: true, trigger: null };
  /** @param {string} error */
  const no = (error) => ({ ok: /** @type {const} */ (false), error });
  if (typeof pick !== 'object' || Array.isArray(pick)) return no(refusalWords('card-schedule', 'not-signable', {}));
  if (typeof card.jobName === 'string' && card.jobName !== '' && o.hasSchedule?.(card.jobName)) {
    return no(refusalWords('card-schedule', 'has-schedule', { job: card.jobName }));
  }
  /** @type {unknown} */
  let want = pick;
  if (pick.kind === 'new-ticket') {
    const spec = { flowType: o.flowType, mcp: o.pick, inputs: o.inputs };
    const labels = ticketInputLabels(spec);
    if (labels.length === 0) {
      // the same sentence the sign-time check would say (not a Tickets job, no issues list, no list_issues signed)
      const first = (o.inputs.find((i) => { const l = parseTicketList(i.value); return l.ok && l.kind === 'issue'; }) ?? o.inputs.find((i) => i.label))?.label ?? '';
      const look = ticketLookOf(spec, { kind: 'new-ticket', input: first });
      return no(refusalWords('card-schedule', 'not-a-ticket-job', { reason: look.ok ? refusalWords('card-schedule', 'cannot-start-on-ticket', {}) : withoutNothingChanged(look.say) }));
    }
    if (labels.length !== 1) return no(refusalWords('card-schedule', 'one-ticket-list', {}));
    want = { kind: 'new-ticket', input: labels[0] };
  }
  if (pick.kind === 'ticks') {
    // the ticked days -> the stored kind (all 7 daily, Mon-Fri weekdays, one weekly, else days): the ONE owner
    const made = clockTriggerOfTicks(pick.days, pick.hour, pick.minute);
    if (!made.ok) return no(refusalWords('card-schedule', 'trigger-red', { say: SCHEDULE_DAYS_SAY[made.why] }));
    want = made.trigger;
  }
  const tv = validateTrigger(want);
  if (!tv.ok) return no(refusalWords('card-schedule', 'trigger-red', { say: tv.say }));
  // the ONE sign check (`triggerSignProblem`, over the ONE list `scheduleChoicesOf`): a trigger this job is not offered, a file trigger on a repo, a folder or file that cannot be watched
  const problem = triggerSignProblem(tv.trigger, {
    end: endNothingSpent, choices: scheduleChoicesOf({ newCard: true, flowType: o.flowType, verdictType: o.rubric === true ? 'soft-green' : 'green' }), firstInput: o.inputs[0]?.value ?? '',
  });
  if (problem !== null) return no(problem);
  return { ok: true, trigger: tv.trigger };
}
