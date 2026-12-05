// The questions of the check block, as the answer gate reads them (`answerQuestions`, src/questionbox.js): ONE spelling of the question words, written by code from a row that
// code could not settle (reading | check), BUTTONS ONLY (hamr 2026-11-15: Agree, and Drop it on a proposed check). A rule no check can prove has no question: it is Not checked at once (src/checkblock.js).
// The block's `open` list is the source; the person's CHOICE (agree | drop) goes back through `block.applyAnswer`.
import { readingQuestion, wordsDisagreeQuestion } from './refusalwords.js';
import { plainWords } from './checkpick.js';

/** @typedef {{key: string, rowKey: string, line: number, rule: number, source: 'look', ask: 'reading'|'check', ruleText: string, question: string, counted: boolean, reading?: string, columns?: string[], check?: Record<string, any>}} BlockAsk */

/**
 * The questions the block has open, in the order the person meets them: the look's readings, then the pick path's check proposals in rule order (a proposal is not counted toward the 3-ask cap, unless the AI read its words rule the other way).
 * @param {import('./checkblock.js').CheckBlock} block @returns {BlockAsk[]}
 */
export function questionsOfBlock(block) {
  const rank = { reading: 0, check: 1 };
  return block.open.map((/** @type {any} */ q) => {
    const row = block.rows.find((r) => r.key === q.rowKey);
    const rule = Number(row?.rule);
    const base = { key: q.key, rowKey: q.rowKey, line: q.line, rule, source: /** @type {'look'} */ ('look'), ruleText: String(q.ruleText) };
    // a tie (S1) has no single reading: `columns` are its choices, in sheet order
    if (q.ask === 'reading') return { ...base, ask: /** @type {'reading'} */ ('reading'), counted: true, ...(q.proposal == null ? {} : { reading: String(q.proposal) }), ...(Array.isArray(q.columns) ? { columns: q.columns } : {}), question: typeof q.question === 'string' ? q.question : readingQuestion(q.line, String(q.ruleText), String(q.proposal)) };
    const words = plainWords(q.proposal);
    return { ...base, ask: /** @type {'check'} */ ('check'), ...(q.disagreed ? { counted: true, question: wordsDisagreeQuestion(q.line, String(q.ruleText), words, plainWords(q.disagreed)) } : { counted: false, question: `Line ${q.line}, guardrail "${q.ruleText}": I propose ${words}.` }), reading: words, check: q.proposal };
  }).sort((a, b) => rank[a.ask] - rank[b.ask]);
}

/**
 * The person's choices back into the block, one by one (the choice decides, never the words). A choice the block refuses is returned with its plain reason; the question stays open.
 * @param {import('./checkblock.js').CheckBlock} block @param {{key: string, choice: string, text?: string}[]} choices @returns {{key: string, why: string}[]}
 */
export function applyChoices(block, choices) {
  /** @type {{key: string, why: string}[]} */
  const refused = [];
  for (const c of choices) {
    const r = block.applyAnswer(c.key, c.choice, c.text);
    if (!r.ok) refused.push({ key: c.key, why: r.why });
  }
  block.reconcile();
  return refused;
}
