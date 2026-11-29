// THE FOUND-ONCE CHECK (PART 1c, docs/product/ITEM33-BUILD.md "3. The look", PRD item 33 RF20): code proves, at $0, that every word a fact
// check depends on is really in the person's source - ONCE is enough - and that every label (anchor) is one PICKED from the list code
// made from that source (src/labelscan.js), never typed. A word that is not found is a red naming the word and the input. Nothing is
// graded here and no model is involved: the AI proposes the words, code proves they are there.
//
// Compared WHITE-SPACE BLIND: any run of white space (U+202F and U+00A0 included - Google writes U+202F before AM/PM, 259 times in one
// page) is one space on both sides.

import { labelOnList, normLabel, scanLabels, renderLabelList, renderKeptLabelList } from './labelscan.js';
import { asList } from './facts.js';
import { dropSentence } from './pagedropwords.js';
import { endNothingSigned, endNothingSpent, refusalWords } from './refusalwords.js';

const WS = /[\s   ]+/g;
const escapeRe = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** @param {string} t @returns {string} the source with every run of white space made one space */
export const squash = (t) => String(t ?? '').replace(WS, ' ');
/** @param {string} t @returns {string} lower case, markdown marks dropped, white space squashed - how a phrase or unit is compared */
const loose = (t) => squash(t).replace(/[*_`]/g, '').trim().toLowerCase();

/**
 * How many times exact words occur in a source, white space blind. Zero for empty words.
 * @param {string} source the raw source text @param {string} words
 * @returns {number}
 */
export function countExact(source, words) {
  const w = squash(words).trim();
  if (w === '') return 0;
  const hay = squash(source);
  let n = 0;
  for (let i = hay.indexOf(w); i !== -1; i = hay.indexOf(w, i + w.length)) n += 1;
  return n;
}

/**
 * How many times a phrase or unit occurs as WHOLE words, case and spacing aside ("SFO" is not found inside "sfocus").
 * @param {string} source @param {string} words @returns {number}
 */
export function countPhrase(source, words) {
  const w = loose(words);
  if (w === '') return 0;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(w)}(?=$|[^\\p{L}\\p{N}])`, 'gu');
  let n = 0;
  for (const _m of loose(source).matchAll(re)) n += 1;
  return n;
}

/**
 * The forms a word may be written in (hamr's ruling 2026-10-21, "a simple plural matches"): the word, its plural and its singular, case aside. A simple plural is
 * `s`, `es` after s/x/z/ch/sh, or `ies` for a consonant + `y`; nothing wider ("amounted" is not "amount"). The ONE place a word is allowed a plural: the
 * sheet look's own-word check and the column finder take their forms from here. A number, a phrase a guardrail names or a money value is never widened by it.
 * Copied from fwdloop src/pagebits.js@v0.35.0 (wordForms).
 * @param {string} word @returns {string[]}
 */
export function wordForms(word) {
  const w = loose(word);
  if (w === '') return [];
  const forms = new Set([w]);
  if (/[^aeiou]y$/.test(w)) forms.add(`${w.slice(0, -1)}ies`);
  else if (/(s|x|z|ch|sh)$/.test(w)) forms.add(`${w}es`);
  else forms.add(`${w}s`);
  if (w.endsWith('ies') && w.length > 4) forms.add(`${w.slice(0, -3)}y`);
  if (/(s|x|z|ch|sh)es$/.test(w)) forms.add(w.slice(0, -2));
  if (w.endsWith('s') && !w.endsWith('ss') && w.length > 2) forms.add(w.slice(0, -1));
  return [...forms];
}

/** @param {string} shape @returns {'money'|'number'|'date'|'time'|'text'} the label list a fact's anchor is picked from */
const listOf = (shape) => /** @type {any} */ (['money', 'number', 'date', 'time'].includes(shape) ? shape : 'text');


/**
 * What the page-word map (src/pagemap.js) KEPT and DROPPED for one input: the sets the second proof reads. A look from the old search-and-read
 * path has no `dropped` list, so it gives null and the label is proved against the code-made list as before.
 * @param {{facts?: any[], dropped?: (import('./pagerules.js').Dropped & {source?: string})[]}|null|undefined} look @param {string} source
 * @returns {{labels: Set<string>, units: Set<string>, currencies: Set<string>, words: Set<string>, dropped: Map<string, import('./pagerules.js').Dropped>, forms: {labels: Set<string>, lang?: string, decimal?: string}[]}|null}
 */
export function keptSetOf(look, source) {
  if (!look || !Array.isArray(look.dropped)) return null;
  const facts = (Array.isArray(look.facts) ? look.facts : []).filter((f) => f && f.source === source && Array.isArray(f.words));
  const set = (/** @type {string[]} */ a) => new Set(a.map((w) => normLabel(String(w))));
  /** @type {Map<string, import('./pagerules.js').Dropped>} */
  const dropped = new Map();
  for (const d of look.dropped) if (d.source === source && typeof d.word === 'string' && !dropped.has(normLabel(d.word))) dropped.set(normLabel(d.word), d);
  return {
    labels: set(facts.filter((f) => f.shape !== 'phrase').flatMap((f) => f.words)),
    units: set(facts.flatMap((f) => f.unit ?? [])),
    currencies: set(facts.flatMap((f) => f.currency ?? [])),
    words: set(facts.flatMap((f) => [...f.words, ...(f.unit ?? []), ...(f.currency ?? [])])),
    dropped,
    forms: facts.filter((f) => f.shape !== 'phrase' && (f.lang !== undefined || f.decimal !== undefined))
      .map((f) => ({ labels: new Set(f.words.map((w) => normLabel(String(w)))), lang: f.lang, decimal: f.decimal })),
  };
}

/**
 * The label lists the drafter is told, one per input: ONE owner with the proof above. An input the page-word map read (a look with a
 * `dropped` list) is offered the labels `keptSetOf` accepts, nothing else; any other input keeps the code-made list the proof reads.
 * @param {Record<string, string>} texts @param {Parameters<typeof keptSetOf>[0]} look
 * @returns {string[]}
 */
export function labelListsFor(texts, look) {
  return Object.entries(texts).map(([label, text]) => {
    const kept = keptSetOf(look, label);
    return kept ? renderKeptLabelList(label, [...kept.labels]) : renderLabelList(label, scanLabels(text));
  });
}

/**
 * The reds for ONE fact part against its frozen source text.
 * @param {{part: any, text: string, line: number|string, scan?: import('./labelscan.js').LabelScan, kept?: ReturnType<typeof keptSetOf>}} o
 * @returns {{code: string, detail: string}[]}
 */
export function checkFactWords({ part, text, line, scan = scanLabels(text), kept = null }) {
  /** @type {{code: string, detail: string}[]} */
  const reds = [];
  const src = part.source;
  const red = (/** @type {string} */ code, /** @type {string} */ msg) => reds.push({ code, detail: endNothingSigned(`line ${line}: ${msg}`) });
  for (const f of Array.isArray(part.facts) ? part.facts : []) {
    // a word the page rules DROPPED (and no other fact kept) can never come back through the drafter (idea A core, spec 4.3)
    const dropRed = (/** @type {string} */ what, /** @type {unknown} */ w) => {
      const n = normLabel(String(w));
      const d = kept?.dropped.get(n);
      if (!kept || !d || kept.words.has(n)) return false;
      red('rubric-fact-word-dropped', refusalWords('fact-word', 'dropped', { name: f.name, what, word: n, why: dropSentence(d) }));
      return true;
    };
    if (f.anchor !== undefined && f.shape !== 'phrase' && kept) {
      // a page input read by the page-word map: the label must be one the map KEPT (the code-made list cannot hold a marker after a number)
      const label = normLabel(String(f.anchor));
      if (dropRed('label', f.anchor)) { /* said above */ } else if (!kept.labels.has(label)) {
        const some = [...kept.labels].slice(0, 12).map((l) => JSON.stringify(l)).join(', ');
        red('rubric-fact-label-off-list', refusalWords('fact-word', 'label-off-kept', { name: f.name, label, src, some }));
      } else if (countExact(text, label) < 1) {
        red('rubric-fact-word-missing', refusalWords('fact-word', 'label-missing', { name: f.name, label, src }));
      } else if (Number.isInteger(part.count?.min) && countExact(text, label) < part.count.min) {
        const n = part.count.min;
        const seen = countExact(text, label);
        red('rubric-fact-label-rare', refusalWords('fact-word', 'label-rare', { name: f.name, label, src, seen, n }));
      }
    } else if (f.anchor !== undefined && f.shape !== 'phrase') {
      const list = listOf(f.shape);
      const row = labelOnList(scan, list, f.anchor);
      if (!row) {
        const some = scan[list].slice(0, 12).map((r) => JSON.stringify(r.label)).join(', ');
        red('rubric-fact-label-off-list', refusalWords('fact-word', 'label-off-list', { name: f.name, label: normLabel(String(f.anchor)), src, shape: f.shape === 'text' ? 'text value' : f.shape, some }));
      } else if (countExact(text, row.label) < 1) {
        red('rubric-fact-word-missing', refusalWords('fact-word', 'label-missing', { name: f.name, label: row.label, src }));
      } else if (Number.isInteger(part.count?.min) && row.count < part.count.min) {
        // M1: a label that starts each result must repeat as often as results were asked for; one that sits once on the page
        // (a sort tab, a switch) is in no result, so no one-result quote can hold it
        const n = part.count.min;
        red('rubric-fact-label-rare', refusalWords('fact-word', 'label-rare', { name: f.name, label: row.label, src, seen: row.count, n }));
      }
    }
    // a look fact that carries lang / decimal: the signed fact must sign the same, or a drafter that drops it signs a fact that reds at run time
    if (kept && f.anchor !== undefined && f.shape !== 'phrase') {
      const mine = kept.forms.filter((k) => k.labels.has(normLabel(String(f.anchor))));
      if (mine.length && !mine.some((k) => (k.lang === undefined || k.lang === f.lang) && (k.decimal === undefined || k.decimal === (f.decimal ?? '.')))) {
        const k = mine[0];
        const [field, value] = k.lang !== undefined && k.lang !== f.lang ? ['lang', k.lang] : ['decimal', k.decimal];
        reds.push({ code: 'rubric-fact-form-unsigned', detail: endNothingSpent(`line ${line}: ${refusalWords('fact-word', 'form-unsigned', { name: f.name, field, value })}`) });
      }
    }
    if (f.until !== undefined) dropRed('closing label', f.until);
    if (f.until !== undefined && countExact(text, f.until) < 1) red('rubric-fact-word-missing', refusalWords('fact-word', 'until-missing', { name: f.name, until: f.until, src }));
    // a several-word phrase fact (anyOf) holds when the page says ANY of its words; the count of results is the words' counts together
    const phraseOf = f.shape === 'phrase' ? (Array.isArray(f.anyOf) ? f.anyOf : typeof f.phrase === 'string' ? [f.phrase] : null) : null;
    if (phraseOf) {
      const shown = Array.isArray(f.anyOf) ? phraseOf.map((/** @type {string} */ x) => JSON.stringify(x)).join(', ') : JSON.stringify(f.phrase);
      const seen = phraseOf.reduce((/** @type {number} */ n, /** @type {string} */ x) => n + countPhrase(text, x), 0);
      if (seen < 1) red('rubric-fact-word-missing', refusalWords('fact-word', 'phrase-missing', { name: f.name, shown, src }));
      else if (Number.isInteger(part.count?.min) && seen < part.count.min) {
        // M4: the words each result's quote must say must repeat as often as results were asked for; page-header words (counted
        // once or twice) are in no result, so no one-result quote can say them
        const n = part.count.min;
        red('rubric-fact-phrase-rare', refusalWords('fact-word', 'phrase-rare', { name: f.name, shown, src, seen, n }));
      }
    }
    // a unit (one string, or every one of a list) must be found as whole words; a currency sign (each of a list) must be found as written
    for (const u of asList(f.unit)) dropRed('unit', u);
    for (const c of asList(f.currency)) dropRed('currency', c);
    for (const u of asList(f.unit)) if (countPhrase(text, u) < 1) red('rubric-fact-word-missing', refusalWords('fact-word', 'unit-missing', { name: f.name, unit: u, src }));
    for (const c of asList(f.currency)) if (countExact(text, c) < 1) red('rubric-fact-word-missing', refusalWords('fact-word', 'currency-missing', { name: f.name, currency: c, src }));
  }
  return reds;
}

/**
 * The reds for every fact part of a declaration. A fact part whose input text is not at hand is a red: a check whose words were never
 * proved against the source is never signed.
 * @param {any} declaration @param {Record<string, string>|null} texts label -> frozen text
 * @param {{facts?: any[], dropped?: any[]}|null} [look] the page-word map's report: what it kept and dropped (null = no map, the code-made list is the proof)
 * @returns {{code: string, path: string, detail: string}[]}
 */
export function checkDeclarationWords(declaration, texts, look = null) {
  /** @type {{code: string, path: string, detail: string}[]} */
  const reds = [];
  if (!declaration || !Array.isArray(declaration.stages)) return reds;
  /** @type {Map<string, import('./labelscan.js').LabelScan>} */
  const scans = new Map();
  declaration.stages.forEach((/** @type {any} */ st, /** @type {number} */ i) => {
    const parts = st?.kind === 'rubric-step' && Array.isArray(st.params?.parts) ? st.params.parts : [];
    parts.forEach((/** @type {any} */ p, /** @type {number} */ k) => {
      if (p?.class !== 'fact') return;
      const at = `stages[${i}].params.parts[${k}]`;
      const text = texts ? texts[p.source] : undefined;
      /** @param {string} code @param {string} detail */
      const red = (code, detail) => reds.push({ code, path: at, detail });
      if (typeof text !== 'string') {
        red('rubric-fact-unread', endNothingSigned(`line ${st.params.step}: ${refusalWords('fact-word', 'unread', { source: p.source })}`));
        return;
      }
      if (!scans.has(p.source)) scans.set(p.source, scanLabels(text));
      for (const r of checkFactWords({ part: p, text, line: st.params.step, scan: scans.get(p.source), kept: keptSetOf(look, p.source) })) reds.push({ code: r.code, path: at, detail: r.detail });
    });
  });
  return reds;
}

/**
 * The look's own proof hook: how often a phrase the look built is in an input.
 * @param {Record<string, string>} texts @returns {(source: string, phrase: string) => number}
 */
export function proverOf(texts) {
  return (source, phrase) => (typeof texts[source] === 'string' ? countPhrase(texts[source], phrase) : 0);
}
