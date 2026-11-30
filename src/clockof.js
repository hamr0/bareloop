// The ONE reader of an injectable clock (B7, 2026-11-30). Product code takes `now` as a FUNCTION returning epoch milliseconds (the shape
// `src/monthly.js` always had); a test hands a fake one, production hands none and gets the real clock. A number or a Date is refused in plain
// words, never silently ignored (a number used to fall back to the real clock without a word, hiding a test's injected time).
import { refusalWords } from './refusalwords.js';

/**
 * The clock function for an injected `now`: the real clock when none was handed; a number or a Date is refused.
 * @param {unknown} now
 * @returns {() => number}
 */
export function clockFnOf(now) {
  if (now === undefined) return Date.now;
  if (typeof now !== 'function') throw new TypeError(refusalWords('clock', 'not-a-function', { kind: now instanceof Date ? 'date' : typeof now }));
  return /** @type {() => number} */ (now);
}

/**
 * @param {{ now?: (() => number) | undefined } | null | undefined} opts
 * @returns {number} epoch milliseconds: the injected clock's reading, or the real clock when none was handed
 */
export function clockOf(opts) {
  return clockFnOf(opts?.now)();
}
