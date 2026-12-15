// reader.js: wraps the words of a visible poem in spans, in place, and
// moves the current line and word highlight. This is the real colorPoemLine.
// Lines end at <br> and at block elements; host markup is otherwise kept.

import { wordsIn } from './tokenize.js';

const BLOCK = /^(P|DIV|LI|H[1-6]|BLOCKQUOTE|PRE|SECTION|ARTICLE|UL|OL|TABLE|TR|DD|DT|FIGURE|HEADER|FOOTER|ASIDE)$/;
const SKIP = /^(SCRIPT|STYLE|TEMPLATE|NOSCRIPT|SVG|BUTTON|SELECT|TEXTAREA|INPUT)$/;

export function wrapReader(root) {
  const d = root.ownerDocument;
  const tokens = [];
  const lines = [];
  const wordEls = [];
  const lineEls = [];
  const segs = [];
  let cur = [];
  let stanza = 0;
  let stanzaPending = false;

  const endLine = (block) => {
    if (cur.length) {
      const idx = lines.length;
      lines.push({ index: idx, stanza, text: cur.map((i) => tokens[i].raw).join(' '), tokens: cur });
      cur = [];
    }
    if (block && lines.length) stanzaPending = true;
  };

  const wrapText = (tn) => {
    const text = tn.data;
    const ws = wordsIn(text);
    if (!ws.length) return;
    if (stanzaPending && cur.length === 0) { stanza++; stanzaPending = false; }
    const lineIdx = lines.length;
    const frag = d.createDocumentFragment();
    const first = ws[0].start;
    const last = ws[ws.length - 1].end;
    if (first > 0) frag.append(text.slice(0, first));
    const seg = d.createElement('span');
    seg.className = 'kc-seg';
    seg.dataset.kcLine = String(lineIdx);
    let at = first;
    for (const w of ws) {
      if (w.start > at) seg.append(text.slice(at, w.start));
      const s = d.createElement('span');
      s.className = 'kc-word';
      s.textContent = w.raw;
      const t = { index: tokens.length, line: lineIdx, key: w.key, word: w.word, raw: w.raw };
      s.dataset.kcI = String(t.index);
      tokens.push(t);
      wordEls.push(s);
      cur.push(t.index);
      seg.append(s);
      at = w.end;
    }
    frag.append(seg);
    if (last < text.length) frag.append(text.slice(last));
    (lineEls[lineIdx] || (lineEls[lineIdx] = [])).push(seg);
    segs.push(seg);
    tn.replaceWith(frag);
  };

  const walk = (el) => {
    for (const child of [...el.childNodes]) {
      if (child.nodeType === 3) { wrapText(child); continue; }
      if (child.nodeType !== 1) continue;
      const tag = child.tagName.toUpperCase();
      if (tag === 'BR') { endLine(false); continue; }
      if (SKIP.test(tag) || child.hidden || child.getAttribute('aria-hidden') === 'true') continue;
      const block = BLOCK.test(tag);
      if (block) endLine(true);
      walk(child);
      if (block) endLine(true);
    }
  };
  walk(root);
  endLine(false);

  let curWord = -1;
  let curLine = -1;
  return {
    doc: { tokens, lines },
    wordEl: (i) => wordEls[i] || null,
    lineEls: (l) => lineEls[l] || [],
    highlight(i) {
      const t = tokens[i];
      if (curWord >= 0 && wordEls[curWord]) { wordEls[curWord].classList.remove('kc-word--current'); wordEls[curWord].removeAttribute('aria-current'); }
      if (t && t.line !== curLine) {
        for (const s of lineEls[curLine] || []) s.classList.remove('kc-seg--current');
        for (const s of lineEls[t.line] || []) s.classList.add('kc-seg--current');
        curLine = t.line;
      }
      if (t && wordEls[i]) { wordEls[i].classList.add('kc-word--current'); wordEls[i].setAttribute('aria-current', 'true'); }
      curWord = t ? i : -1;
    },
    unwrap() {
      for (const s of segs) if (s.isConnected) s.replaceWith(d.createTextNode(s.textContent));
      root.normalize();
    },
  };
}
