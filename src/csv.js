// borrowed-from: fwdloop src/csv.js@v0.35.0 (M10b item 2: RFC 4180 quoting). A tiny CSV parser (dependency hierarchy: stdlib/vanilla first). The cell-letter addresses
// (colLetter / colIndex / parseCellRef) were fwdloop's own citation grammar and are retired here (docs/product/ITEM33-BUILD.md "Addendum 2026-11-17", S1): a row is read
// by header name (`byName`) or exactly as the file has it (`raw`).

import { ROWS_NAMED } from './refusalwords.js';

/**
 * The separator of a sheet, read once from its FIRST record (the header line): `;` when it has more `;` than `,` outside quotes, else `,` (European Excel/LibreOffice
 * exports write `;` because `,` is their decimal mark). The one owner: `records` calls it, no caller passes a separator. A header with neither stays `,`.
 * @param {string} text with its byte-order mark already dropped @returns {',' | ';'}
 */
function separatorOf(text) {
  let semi = 0;
  let comma = 0;
  let inQuotes = false;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) {
      if (ch === '\n') break;
      if (ch === ';') semi += 1; else if (ch === ',') comma += 1;
    }
  }
  return semi > comma ? ';' : ',';
}

/**
 * Split CSV text into records (RFC 4180): a cell may be quoted ("1,200.50" is one cell, "" inside quotes is one quote, a separator or a line break inside quotes
 * stays in the cell); LF and CRLF both end a record. Each record carries `line`, the 1-based line of the text it starts on, so a line break inside a quoted
 * cell still counts. A leading byte-order mark is dropped. A blank line (nothing, not even quotes) is no record, but its line is counted. A quote inside an unquoted cell is just a character.
 * `endLine` is the line the record ends on (past `line` when a quoted cell holds line breaks).
 * @param {string} text @returns {{line: number, endLine: number, fields: string[]}[]}
 */
function records(text) {
  if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1); // Excel "CSV UTF-8" starts with a byte-order mark; it is not part of the first cell (the one place it is dropped)
  /** @type {{line: number, endLine: number, fields: string[]}[]} */
  const out = [];
  const sep = separatorOf(text);
  let line = 1;
  let startLine = 1;
  /** @type {string[]} */ let fields = [];
  let cell = '';
  let inQuotes = false;
  let quoted = false; // the current record used a quote: an empty cell then is a real cell, not a blank line
  const endCell = () => { fields.push(cell); cell = ''; };
  const endRecord = () => {
    endCell();
    if (!(fields.length === 1 && fields[0] === '' && !quoted)) out.push({ line: startLine, endLine: line, fields });
    fields = [];
    quoted = false;
  };
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i += 1; } else inQuotes = false;
      } else {
        if (ch === '\n') line += 1;
        cell += ch;
      }
    } else if (ch === '"' && cell === '') { inQuotes = true; quoted = true; }
    else if (ch === sep) endCell();
    else if (ch === '\n' || (ch === '\r' && text[i + 1] === '\n')) {
      if (ch === '\r') i += 1;
      endRecord();
      line += 1;
      startLine = line;
    } else cell += ch;
  }
  if (cell !== '' || fields.length > 0 || quoted) endRecord();
  return out;
}

/**
 * Parse CSV text into { header, rows } (RFC 4180 quoting, see `records`).
 * `rows[i]` is `{ rowNumber, byName: { Customer: '...' }, raw: ['...', '...'] }` (`raw` is the row's cells exactly as the file has them: no padding, nothing cut).
 * `byName` has a key only for a cell the row HAS (read a missing name as ''), so a row costs its own cells and never the header's width; a repeated header name is its LAST column.
 * where `rowNumber` is the real sheet line the row starts on (header is row 1; a blank line is skipped but still counted, so it never shifts the rows below).
 * `blankBefore` counts the real blank lines right before the row (a quoted cell's own line breaks are none, and neither is a blank line before the header).
 */
export function parseCsv(text) {
  const recs = records(text);
  if (recs.length === 0) return { header: [], rows: [] };
  const header = recs[0].fields;
  const lastAt = new Map(header.map((name, col) => [name, col]));
  const rows = [];
  for (let i = 1; i < recs.length; i += 1) {
    const fields = recs[i].fields;
    /** @type {Record<string, string>} */
    const byName = Object.create(null); // no prototype: a row with no "constructor" cell reads as missing, not as Object's own
    fields.forEach((cell, col) => { if (lastAt.get(header[col]) === col) byName[header[col]] = cell; });
    rows.push({ rowNumber: recs[i].line, blankBefore: recs[i].line - recs[i - 1].endLine - 1, byName, raw: [...fields] });
  }
  return { header, rows };
}

/**
 * A parsed sheet as bareguard's table shape: `{ header: string[], rows: [{ rowNumber, cells: string[] }] }`. Each row's cells are the row exactly as the file
 * has it (`raw`): a short or a long row is NOT padded or cut here, so bareguard itself stops it (`tableSha` gives null for a ragged row, and the table is
 * refused). The header strings are exactly as the file has them. The one writer of this shape (M10b item 2).
 * fwdloop M25 am1e item 3: a blank line between rows (or right after the header) is an empty row, so it is put back as an all-blank row at its own line number; trailing blank lines are none, and no other
 * `rowNumber` moves. Only bareguard's table has these rows: `parseCsv`, and so every prompt and the numbered view, is unchanged.
 * Only the sheet's first `ROWS_NAMED` blank lines become rows (a blank line is one byte, a row of a wide sheet is not); the rest are counted in `blankRowsLeftOut`, absent when there are none. Any empty row refuses a
 * sheet, so a table with rows left out is only ever read to say so, and the rows it names are still the sheet's first empty rows.
 * @param {{header: string[], rows: {rowNumber: number, blankBefore: number, raw: string[]}[]}} sheet from `parseCsv`
 * @returns {{header: string[], rows: {rowNumber: number, cells: string[]}[], blankRowsLeftOut?: number}}
 */
export function sheetTable(sheet) {
  /** @type {{rowNumber: number, cells: string[]}[]} */
  const rows = [];
  let room = ROWS_NAMED;
  let leftOut = 0;
  for (const r of sheet.rows) {
    const made = Math.min(r.blankBefore, room);
    room -= made;
    leftOut += r.blankBefore - made;
    const first = r.rowNumber - r.blankBefore;
    for (let n = first; n < first + made; n += 1) rows.push({ rowNumber: n, cells: sheet.header.map(() => '') });
    rows.push({ rowNumber: r.rowNumber, cells: [...r.raw] });
  }
  return { header: [...sheet.header], rows, ...(leftOut > 0 ? { blankRowsLeftOut: leftOut } : {}) };
}
