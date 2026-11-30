// SHAPE JOBS (itemShape), docs/product/ITEM33-BUILD.md "Addendum 2026-11-18: shape jobs", clause 7 "Words": the plain sentence of a bareguard `itemShape` gap, so a red says what to fix and never a raw code.
// bareguard's item reds read `#<i>:<path>:<reason>` (0-based item, dotted path, `name[j]` for a list entry; reasons `missing`, `wrong-type`, `not-one-of`, `bad-number|money|date|time|url`, `wrong-value`, `under`, `over`,
// `too-short|too-long:chars|words:<n><|><bound>`, `unknown-field:<key>`, and a list's `not-a-list`, `unreadable`, `count-under|count-over:<n><|><bound>`, `too-many:<n>><cap>`, `duplicate`); an item with no field part is
// `#<i>:item-not-object` or `#<i>:unreadable`. The whole-field gaps are `missing`, `unreadable`, `not-a-list`, `too-many`, `count-under`, `count-over`. A gap carries names, counts and bounds, never the worker's values, so
// neither does a sentence here. The item is shown 1-based ("item 2" for `#1`). A reason this table does not know falls back to its raw text: nothing is dropped.
// Pure. `plainShapeGap` is called by src/rubricstep.js `plainStepGap`; `plainShapeItem` and `itemFieldOf` by src/rowresults.js. The sentences are the rows `shape-item/*` and `shape-gap/*` of src/refusalwords.js, which
// also reads them back (`shapeItemOfPlain`) and words the measured value (`measuredWords`, `MEASURED_WORDS`): this file parses the red and picks the row.
import { refusalWords } from './refusalwords.js';

export { shapeItemOfPlain, measuredWords, MEASURED_WORDS } from './refusalwords.js';

/** one path as words: `tags[2]` is `tags, entry 3` (entries count from 1 for a person) @param {string} path @returns {string} */
const pathWords = (path) => path.replace(/\[(\d+)\]/g, (_m, j) => `, entry ${Number(j) + 1}`);

/**
 * Split one item red into its item (0-based), its field path (null when the red is about the item as a whole) and its reason. Null when the text is not an item red.
 * @param {unknown} item @returns {{i: number, path: string|null, reason: string}|null}
 */
export function parseShapeItem(item) {
  const m = /^#(\d+):(.*)$/s.exec(String(item));
  if (!m) return null;
  const rest = m[2];
  const i = Number(m[1]);
  if (rest === 'item-not-object' || rest === 'unreadable' || rest.startsWith('unknown-field:')) return { i, path: null, reason: rest };
  const at = rest.indexOf(':');
  return at < 0 ? { i, path: null, reason: rest } : { i, path: rest.slice(0, at), reason: rest.slice(at + 1) };
}

/** the field a red names, as the signed spec names it: the first name of the path, a list entry's `[j]` and a nested `.name` left off @param {unknown} item @returns {string|null} */
export function itemFieldOf(item) {
  const p = parseShapeItem(item);
  return p && p.path !== null ? p.path.split(/[.[]/)[0] : null;
}

/**
 * One item red as a plain sentence: `item 2: "summary" is too long (201 characters, at most 200)`.
 * @param {unknown} item `#<i>:<path>:<reason>` @returns {string}
 */
export function plainShapeItem(item) {
  const p = parseShapeItem(item);
  if (p === null) return String(item);
  const at = `item ${p.i + 1}`;
  const r = p.reason;
  if (p.path === null) {
    if (r === 'item-not-object') return refusalWords('shape-item', 'not-object', { at });
    if (r === 'unreadable') return refusalWords('shape-item', 'item-unreadable', { at });
    if (r.startsWith('unknown-field:')) return refusalWords('shape-item', 'unknown-field', { at, key: r.slice('unknown-field:'.length) });
    return `${at}: ${r}`;
  }
  const field = `"${pathWords(p.path)}"`;
  const w = /^(too-short|too-long):(chars|words):(\d+)([<>])(\d+)$/.exec(r);
  if (w) return w[1] === 'too-long' ? refusalWords('shape-item', 'too-long', { at, field, n: w[3], unit: w[2], bound: w[5] }) : refusalWords('shape-item', 'too-short', { at, field, n: w[3], unit: w[2], bound: w[5] });
  const c = /^(count-under|count-over):(\d+)([<>])(\d+)$/.exec(r);
  if (c) return c[1] === 'count-over' ? refusalWords('shape-item', 'entries-over', { at, field, n: c[2], bound: c[4] }) : refusalWords('shape-item', 'entries-under', { at, field, n: c[2], bound: c[4] });
  const t = /^too-many:(\d+)>(\d+)$/.exec(r);
  if (t) return refusalWords('shape-item', 'too-many', { at, field, n: t[1], limit: t[2] });
  if (r.startsWith('unknown-field:')) return refusalWords('shape-item', 'unknown-field', { at, field, key: r.slice('unknown-field:'.length) });
  switch (r) {
    case 'missing': return refusalWords('shape-item', 'missing', { at, field });
    case 'wrong-type': return refusalWords('shape-item', 'wrong-type', { at, field });
    case 'not-one-of': return refusalWords('shape-item', 'not-one-of', { at, field });
    case 'wrong-value': return refusalWords('shape-item', 'wrong-value', { at, field });
    case 'under': return refusalWords('shape-item', 'under', { at, field });
    case 'over': return refusalWords('shape-item', 'over', { at, field });
    case 'not-a-list': return refusalWords('shape-item', 'not-a-list', { at, field });
    case 'unreadable': return refusalWords('shape-item', 'unreadable', { at, field });
    case 'duplicate': return refusalWords('shape-item', 'duplicate', { at, field });
    case 'bad-number': return refusalWords('shape-item', 'bad-number', { at, field });
    case 'bad-money': return refusalWords('shape-item', 'bad-money', { at, field });
    case 'bad-date': return refusalWords('shape-item', 'bad-date', { at, field });
    case 'bad-time': return refusalWords('shape-item', 'bad-time', { at, field });
    case 'bad-url': return refusalWords('shape-item', 'bad-url', { at, field });
    default: return `${at}: ${field} ${r}`;
  }
}

/**
 * One bareguard `itemShape` gap as plain lines (one per item red, or one for a whole-field gap).
 * @param {{at: string, file: string, field?: string}} where `at` = `line N`, `file` = the step file's path, `field` = the answer field holding the items (default `results`)
 * @param {any} g the gap @returns {string}
 */
export function plainShapeGap({ at, file, field = 'results' }, g) {
  const f = `"${field}"`;
  switch (g.kind) {
    case 'missing': return refusalWords('shape-gap', 'missing', { at, file, field: f });
    case 'unreadable': return refusalWords('shape-gap', 'unreadable', { at, file, field: f });
    case 'not-a-list': return refusalWords('shape-gap', 'not-a-list', { at, file, field: f, measured: g.measured });
    case 'too-many': return refusalWords('shape-gap', 'too-many', { at, field: f, measured: g.measured, limit: g.limit });
    case 'count-under': return refusalWords('shape-gap', 'count-under', { at, field: f, measured: g.measured, limit: g.limit });
    case 'count-over': return refusalWords('shape-gap', 'count-over', { at, field: f, measured: g.measured, limit: g.limit });
    case 'item-shape': {
      const items = Array.isArray(g.items) ? g.items : [];
      const lines = items.map((/** @type {unknown} */ it) => `${at}: ${plainShapeItem(it)}`);
      const more = typeof g.itemsTotal === 'number' ? g.itemsTotal - items.length : 0;
      return [...lines, ...(more > 0 ? [refusalWords('shape-gap', 'more-problems', { at, more })] : [])].join('\n');
    }
    default: return refusalWords('shape-gap', 'cannot-check', { at, kind: String(g.kind) });
  }
}

/** the number of reds a gap counts for the stage's trend number: each item red is one, a whole-field gap is one @param {any} g @returns {number} */
export const shapeGapCount = (g) => (g.kind === 'item-shape' ? (typeof g.itemsTotal === 'number' ? g.itemsTotal : Array.isArray(g.items) ? g.items.length : 1) : 1);
