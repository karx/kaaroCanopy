// model.js: the word tree around one focus word.
// Every occurrence of the focus word contributes the words after it (suffix)
// and before it (prefix) on its own line. Shared continuations merge into a
// trie, single-child chains with equal counts collapse into one phrase node,
// and each side is capped at maxBranches children per node.

function node(key, word) {
  return { key, word, count: 0, hits: [], kids: new Map() };
}

function insert(root, seq, occ, tokens) {
  let n = root;
  for (const ti of seq) {
    const t = tokens[ti];
    let c = n.kids.get(t.key);
    if (!c) { c = node(t.key, t.word); n.kids.set(t.key, c); }
    c.count++;
    c.hits.push({ occ, token: ti });
    n = c;
  }
}

function finalize(raw, maxBranches, reversed) {
  const words = [raw.word];
  let cur = raw;
  while (cur.kids.size === 1) {
    const only = cur.kids.values().next().value;
    if (only.count !== cur.count) break;
    words.push(only.word);
    cur = only;
  }
  const kids = sortKids([...cur.kids.values()]);
  const children = cap(kids.map((k) => finalize(k, maxBranches, reversed)), maxBranches);
  const label = (reversed ? words.slice().reverse() : words).join(' ');
  return {
    label,
    words: reversed ? words.slice().reverse() : words,
    count: raw.count,
    hits: raw.hits,
    occs: raw.hits.map((h) => h.occ),
    children,
  };
}

function sortKids(kids) {
  return kids.sort((a, b) => b.count - a.count || a.hits[0].token - b.hits[0].token);
}

function cap(list, maxBranches) {
  if (list.length <= maxBranches) return list;
  const keep = list.slice(0, Math.max(1, maxBranches - 1));
  const rest = list.slice(keep.length);
  keep.push({
    label: '+' + rest.length + ' more',
    words: [],
    count: rest.reduce((s, n) => s + n.count, 0),
    hits: [],
    occs: rest.flatMap((n) => n.occs),
    children: [],
    more: rest.length,
  });
  return keep;
}

/**
 * @param {{tokens:any[], lines:any[]}} doc  output of tokenize()
 * @param {number} focusIndex  flat word index
 * @param {{mode?:'double'|'suffix', maxBranches?:number, maxDepth?:number}} [opts]
 */
export function buildTree(doc, focusIndex, opts = {}) {
  const mode = opts.mode === 'suffix' ? 'suffix' : 'double';
  const maxBranches = Math.max(1, opts.maxBranches ?? 6);
  const maxDepth = Math.max(1, opts.maxDepth ?? 6);
  const { tokens, lines } = doc;
  const focus = tokens[focusIndex];
  if (!focus) return null;
  const occurrences = [];
  const sRoot = node(focus.key, focus.word);
  const pRoot = node(focus.key, focus.word);
  for (const t of tokens) {
    if (t.key !== focus.key) continue;
    occurrences.push(t.index);
    const lt = lines[t.line].tokens;
    const pos = lt.indexOf(t.index);
    insert(sRoot, lt.slice(pos + 1, pos + 1 + maxDepth), t.index, tokens);
    if (mode === 'double') insert(pRoot, lt.slice(Math.max(0, pos - maxDepth), pos).reverse(), t.index, tokens);
  }
  const side = (root, reversed) => cap(sortKids([...root.kids.values()]).map((k) => finalize(k, maxBranches, reversed)), maxBranches);
  return {
    focus: { index: focusIndex, key: focus.key, word: focus.word, line: focus.line, count: occurrences.length, occurrences },
    suffix: side(sRoot, false),
    prefix: mode === 'double' ? side(pRoot, true) : [],
  };
}

/** Token to jump to when a branch is chosen: the current reading path if it passes through, else the first hit. */
export function targetFor(branch, focusIndex) {
  if (!branch || !branch.hits || !branch.hits.length) return null;
  const mine = branch.hits.find((h) => h.occ === focusIndex);
  return (mine || branch.hits[0]).token;
}
