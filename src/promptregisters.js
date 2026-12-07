// THE PROMPT REGISTER INVENTORY — build-list item 5 (PRD TODO #8), Q9 answered
// (hamr, 2026-08-25): "a check". A commit that changes a prompt register must
// say, in its message, the failure that caused the change, what it addresses,
// and what it corrects — doctrine already stated once ("a frozen rule without
// a wired detector is prose", docs/logs/2026-08-23-agreed-build-list.md:187-189)
// so convention-only was rejected. This module is the ONE place that inventory
// lives: `scripts/prompt-commit-check.mjs` reads it to decide which commits the
// rule applies to, and this file's own doc-comment is where a human reads it.
//
// The inventory is FILE-scoped, not const-scoped. Several of the files below
// hold more than one named prompt const, and at least one (authorscout.js) also build a model-facing prompt INLINE inside a function
// (template literals, not a top-level const) rather than assembling one from a
// named export. A const-scoped check would silently miss those; a file-scoped
// one does not, because the whole file is in scope once it appears here. The
// `name` field on each entry is documentation only — grepped to the byte range
// that motivated it — and carries no weight in `isPromptFile`.
//
// Verified against source 2026-08-25 (grepped for exported/module-level string
// consts that read as model-facing instruction text, and separately for inline
// template-literal prompts built inside a function). Files checked and found to
// carry NO prompt content: src/plan.js, src/validate.js, src/kinds.js,
// src/text.js, src/declaredclose.js, src/index.js (the last
// is the barrel export only).

/**
 * One entry in the prompt-register inventory: a file known to carry
 * model-facing prompt/instruction text, and the name(s) that live there for a
 * human reading this file. `name` may point at a named const OR at a function
 * that builds a prompt inline (e.g. `scoutPrompt()`) — the check only ever
 * keys on `file`.
 * @typedef {{file: string, name: string}} PromptRegisterEntry
 */

/** @type {ReadonlyArray<PromptRegisterEntry>} */
export const PROMPT_REGISTERS = Object.freeze([
  // src/authorscout.js — the read-only repo-survey scout that opens authoring
  Object.freeze({ file: 'src/authorscout.js', name: 'SCOUT_SYSTEM' }),
  Object.freeze({ file: 'src/authorscout.js', name: 'SCOUT_RECOVERY_PROMPT' }),
  Object.freeze({ file: 'src/authorscout.js', name: 'scoutPrompt() (inline template, not a const)' }),

  // src/authorflow.js — the declaration-authoring turn (system + revise/re-ask)
  Object.freeze({ file: 'src/authorflow.js', name: 'AUTHOR_SYSTEM' }),
  Object.freeze({ file: 'src/authorflow.js', name: 'REVISE_INSTRUCTION' }),
  Object.freeze({ file: 'src/authorflow.js', name: 'STRUCTURE_INSTRUCTION_TOOL' }),
  Object.freeze({ file: 'src/ask.js', name: 'STRUCTURE_INSTRUCTION_TEXT' }),

  // src/authorflow.js — the confirm turn (PRD item 33 M3 piece 4)
  Object.freeze({ file: 'src/authorflow.js', name: 'CONFIRM_SYSTEM' }),
  Object.freeze({ file: 'src/authorflow.js', name: 'confirmPrompt() (inline template, not a const)' }),
  Object.freeze({ file: 'src/authorflow.js', name: 'CONFIRM_STRUCTURE_INSTRUCTION' }),
  Object.freeze({ file: 'src/authorflow.js', name: 'confirmedBlock() (inline template, not a const — feeds authorPrompt)' }),

  // src/pagemap.js - the page-word map call (idea A core): the AI names the page's own words for the person's job
  Object.freeze({ file: 'src/pagemap.js', name: 'MAP_SYSTEM' }),
  Object.freeze({ file: 'src/pagemap.js', name: 'mapPrompt() (inline template, not a const)' }),

  // src/sheetlook.js - the sheet-word call (S1): the AI names the job's own word for the column a rule means
  Object.freeze({ file: 'src/sheetlook.js', name: 'SHEET_SYSTEM' }),
  Object.freeze({ file: 'src/sheetlook.js', name: 'sheetPrompt() (inline template, not a const)' }),

  // src/sheetoffer.js - what the row-edit turn is offered for a CSV input (S2): the rules, the ops brief, the schema words and the agreed-column line
  Object.freeze({ file: 'src/sheetoffer.js', name: 'DRAFTER_WORDS (property descriptions), sheetChecksProp() covers description' }),
  Object.freeze({ file: 'src/sheetoffer.js', name: 'sheetOpsBrief()' }),
  Object.freeze({ file: 'src/sheetoffer.js', name: 'sheetOfferRules()' }),
  Object.freeze({ file: 'src/sheetoffer.js', name: 'sheetSuggestProp() (property descriptions)' }),
  Object.freeze({ file: 'src/sheetoffer.js', name: 'agreedColumnWords()' }),

  // src/shapelook.js - the shape look (shape jobs): the call that proposes the shape of a list-of-items answer before the asks (hamr 2026-11-18, 2a)
  Object.freeze({ file: 'src/shapelook.js', name: 'SHAPE_SYSTEM' }),
  Object.freeze({ file: 'src/shapelook.js', name: 'shapeLookPrompt(), shapeMenuLines() (inline template, not a const)' }),

  // src/readshim.js — the capped/deduplicating read shim's worker-facing strategy
  Object.freeze({ file: 'src/readshim.js', name: 'READ_SHIM_STRATEGY' }),
  Object.freeze({ file: 'src/readshim.js', name: 'READ_SHIM_DIFF_STRATEGY' }),

  // src/tools.js — the worker tool menu: personas, retrieval/edit/component strategy
  Object.freeze({ file: 'src/tools.js', name: 'PERSONA_TOOLS' }),
  Object.freeze({ file: 'src/tools.js', name: 'RETRIEVAL_STRATEGY' }),
  Object.freeze({ file: 'src/tools.js', name: 'EDIT_STRATEGY' }),
  Object.freeze({ file: 'src/tools.js', name: 'COMPONENT_STRATEGIES' }),
  Object.freeze({ file: 'src/tools.js', name: 'strategyFor() (assembles per-grant strategy prose)' }),
  Object.freeze({ file: 'src/tools.js', name: 'LINE_SPACE (module-private, not exported)' }),
  Object.freeze({ file: 'src/tools.js', name: 'PERSONA (module-private, not exported, currently unreferenced)' }),

  // src/planrun.js — the native-surface read-truncation strategy line
  Object.freeze({ file: 'src/planrun.js', name: 'NATIVE_READ_STRATEGY' }),
  // src/planrun.js — the planner's rubric-road note: the answer files are the only thing a text close's steps write (every text close, either source)
  Object.freeze({ file: 'src/planrun.js', name: 'answerFilesWords()' }),
  // src/planrun.js — the planner's copy-values-as-written note (a shape field with a unit or a currency)
  Object.freeze({ file: 'src/planrun.js', name: 'COPY_VALUE_WORDS' }),
  // src/planrun.js — the fix loop's facts-only close-grade history line
  // (F198 item 2), built inline inside `middle` and appended to `w.ask([...])`
  Object.freeze({ file: 'src/planrun.js', name: 'middle()\'s facts-only "The close\'s own numbers so far" block (inline template, not a const)' }),

  // src/fencepointcall.js — the repo job's pointing call (a `~` rule the AI points at a file the write fence keeps; code proves it)
  Object.freeze({ file: 'src/fencepointcall.js', name: 'FENCE_POINT_SYSTEM' }),
  Object.freeze({ file: 'src/fencepointcall.js', name: 'FENCE_POINT_SCHEMA (property descriptions)' }),
  Object.freeze({ file: 'src/fencepointcall.js', name: 'fencePointUserText() (inline template, not a const)' }),

  // src/reviewpick.js - the crossroads of a Deterministic repo job (Review the code, item 1): the ONE binary question, change the code or review it
  Object.freeze({ file: 'src/reviewpick.js', name: 'REVIEW_PICK_SYSTEM' }),
  Object.freeze({ file: 'src/reviewpick.js', name: 'reviewPickPrompt() (inline template, not a const)' }),

  // src/checklist.js — the one check list of a rubric job: the list call's system text and schema descriptions, the drafter's list block, the code-written refusal words
  Object.freeze({ file: 'src/checklist.js', name: 'LEDGER_SYSTEM' }),
  Object.freeze({ file: 'src/checklist.js', name: 'LEDGER_SCHEMA (property descriptions)' }),
  Object.freeze({ file: 'src/checklist.js', name: 'ledgerUserText() (inline template, not a const)' }),
  Object.freeze({ file: 'src/checklist.js', name: 'WEEK_ONLY_WORDS, EMPTY_LIST_WORDS' }),

  // src/rowedit.js — the drafter's row-edit turn of a rubric job (the check block): system text, the one user message, the revise line, the tool's description
  Object.freeze({ file: 'src/rowedit.js', name: 'ROW_EDIT_SYSTEM' }),
  Object.freeze({ file: 'src/rowedit.js', name: 'ROW_EDIT_REVISE, rowEditUserText() (inline template, not a const)' }),
  Object.freeze({ file: 'src/rowedit.js', name: 'rowEditChannel() (tool description and instruction)' }),

  // src/authoring.js — the types-genre close template, interpolated verbatim
  // into the authoring prompt (src/authorflow.js's assembled system message,
  // "THE GENRE TEMPLATE" block) — model-facing law for a types-genre
  // declaration, not merely internal genre-table data. Found missing from
  // this inventory 2026-09-15 (item 6 close-out); no other exported const or
  // inline template literal in this file carries prompt/instruction text.
  Object.freeze({ file: 'src/authoring.js', name: 'TYPES_GENRE_TEMPLATE' }),
]);

/** The distinct file paths carrying prompt registers, repo-root-relative with
 * forward slashes — derived from `PROMPT_REGISTERS` so the set can never drift
 * from the entries above. @type {ReadonlySet<string>} */
const PROMPT_FILES = new Set(PROMPT_REGISTERS.map((e) => e.file));

/**
 * True when `path` names one of the inventoried prompt-register files. Accepts
 * either a repo-root-relative path (`src/tools.js`) or an absolute/relative
 * path ending in one (`/home/x/bareloop/src/tools.js`, `./src/tools.js`) — git
 * hands the check root-relative paths, but a caller working from an absolute
 * path should not have to strip the prefix itself.
 * @param {string} path
 * @returns {boolean}
 */
export function isPromptFile(path) {
  if (typeof path !== 'string' || path === '') return false;
  const normalized = path.replace(/\\/g, '/');
  return [...PROMPT_FILES].some((f) => normalized === f || normalized.endsWith(`/${f}`));
}
