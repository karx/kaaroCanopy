// tokenize.js: Unicode-aware word splitting for poems (Devanagari included).
// A word is a run of non-space characters. Leading and trailing punctuation
// and symbols (\p{P}, \p{S}) are stripped for the key, so "निखर।" and "निखर"
// are the same word, and quotes like ‘ ’ or the danda । ॥ never become nodes.
// Combining marks (matras, virama) are \p{M} and are always kept.

const EDGE = /^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu;
const RUN = /\S+/gu;

/** Display form: NFC, edge punctuation removed, case kept. */
export function displayWord(raw) {
  return String(raw).normalize('NFC').replace(EDGE, '');
}

/** Comparison key: display form, lower-cased with the locale-neutral rules. */
export function normalizeWord(raw) {
  return displayWord(raw).toLocaleLowerCase();
}

/**
 * Words in one string, with their offsets. Punctuation-only runs ("—", "।")
 * are skipped, so they stay plain text in the reader.
 * @returns {{raw:string, word:string, key:string, start:number, end:number}[]}
 */
export function wordsIn(str) {
  const out = [];
  const s = String(str ?? '');
  for (const m of s.matchAll(RUN)) {
    const word = displayWord(m[0]);
    if (!word) continue;
    out.push({ raw: m[0], word, key: word.toLocaleLowerCase(), start: m.index, end: m.index + m[0].length });
  }
  return out;
}

/**
 * Split a poem into lines and words. Blank lines end a stanza.
 * @returns {{tokens: {index:number,line:number,key:string,word:string,raw:string}[],
 *            lines: {index:number,stanza:number,text:string,tokens:number[]}[]}}
 */
export function tokenize(text) {
  const tokens = [];
  const lines = [];
  let stanza = 0;
  let gap = false;
  const src = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  for (const row of src) {
    const ws = wordsIn(row);
    if (!ws.length) { if (lines.length) gap = true; continue; }
    if (gap) { stanza++; gap = false; }
    const line = { index: lines.length, stanza, text: row.trim(), tokens: [] };
    for (const w of ws) {
      const t = { index: tokens.length, line: line.index, key: w.key, word: w.word, raw: w.raw };
      tokens.push(t);
      line.tokens.push(t.index);
    }
    lines.push(line);
  }
  return { tokens, lines };
}
