// MCP + tickets piece 3 (ITEM33-BUILD): what a `new-ticket` schedule is made of, DERIVED from the signed spec so the trigger `{kind:'new-ticket', input}` holds nothing the spec does not
// already sign. The server is `spec.mcp.server`; the ticket list is the value of the Inputs line labelled `trigger.input` (an ISSUES list address); the look's tool is `list_issues`,
// which the signed `mcp.tools` must contain (the look reads with the tools the person signed); the fields to watch are `spec.ticketWatch`.
// One owner, read by the sign-time check (src/panel/schedules.js) and by the scheduler's look (src/panel/scheduler.js).
import { parseTicketList } from './ticketshape.js';
import { LOOK_TOOL } from './triggertickets.js';
import { refusalWords } from './refusalwords.js';

/**
 * @param {any} spec the signed job @param {{kind: 'new-ticket', input: string}} trigger
 * @returns {{ok: true, listUrl: string, server: string, watch: string[]} | {ok: false, say: string}}
 */
export function ticketLookOf(spec, trigger) {
  if (spec?.flowType !== 'tickets' || !spec.mcp || typeof spec.mcp.server !== 'string') return { ok: false, say: refusalWords('ticket-look', 'not-tickets-job', {}) };
  const line = (Array.isArray(spec.inputs) ? spec.inputs : []).find((/** @type {any} */ i) => i?.label === trigger.input);
  if (!line) return { ok: false, say: refusalWords('ticket-look', 'input-not-in-job', { input: trigger.input }) };
  const list = parseTicketList(line.value);
  if (!list.ok || list.kind !== 'issue') return { ok: false, say: refusalWords('ticket-look', 'input-not-list', { input: trigger.input }) };
  if (!Array.isArray(spec.mcp.tools) || !spec.mcp.tools.includes(LOOK_TOOL)) {
    return { ok: false, say: refusalWords('ticket-look', 'no-look-tool', { tool: LOOK_TOOL }) };
  }
  return { ok: true, listUrl: String(line.value).trim(), server: spec.mcp.server, watch: Array.isArray(spec.ticketWatch) ? [...spec.ticketWatch] : [] };
}

/**
 * The Inputs labels a job could start a schedule on: only a Tickets MCP job whose signed tools hold `list_issues`, and only its issues-list lines. Empty = the schedule card
 * does not offer "When a new ticket arrives". The card offers these; `ticketLookOf` is still the one judge at sign time. @param {any} spec @returns {string[]}
 */
export function ticketInputLabels(spec) {
  return (Array.isArray(spec?.inputs) ? spec.inputs : [])
    .map((/** @type {any} */ i) => String(i?.label ?? ''))
    .filter((/** @type {string} */ label) => label !== '' && ticketLookOf(spec, { kind: 'new-ticket', input: label }).ok);
}
