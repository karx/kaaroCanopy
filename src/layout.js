// layout.js: pure layout for the two-sided word tree. No DOM.
// The focus word sits at x = 0, y = 0. Suffix branches grow right, prefix
// branches grow left. Leaves take one row each; a parent sits midway between
// its first and last child. The viewBox is symmetric around x = 0 so the
// focus word is always dead centre: the spatial anchor stays put.

export const ROW = 32;       // 4px scale
export const GAP = 24;
export const PAD = 16;
export const FOCUS_SIZE = 28;

export function sizeFor(count) {
  if (count >= 5) return 20;
  if (count >= 3) return 18;
  if (count === 2) return 16;
  return 14;
}

const approx = (text, size) => [...String(text)].length * size * 0.56;

function elbow(x1, y1, x2, y2, dir) {
  const a = x1 + dir * 4;
  const b = x2 - dir * 4;
  const m = x1 + dir * (GAP / 2);
  if (Math.abs(y1 - y2) < 0.5) return 'M' + r(a) + ' ' + r(y1) + 'H' + r(b);
  return 'M' + r(a) + ' ' + r(y1) + 'H' + r(m) + 'V' + r(y2) + 'H' + r(b);
}
const r = (n) => Math.round(n * 10) / 10;

/**
 * @param {ReturnType<import('./model.js').buildTree>} tree
 * @param {{measure?: (text:string, size:number, bold:boolean)=>number}} [opts]
 */
export function layoutTree(tree, opts = {}) {
  const measure = opts.measure || approx;
  const fw = measure(tree.focus.word, FOCUS_SIZE, true);
  const root = { kind: 'focus', label: tree.focus.word, x: 0, y: 0, w: fw, size: FOCUS_SIZE, anchor: 'middle', current: true, side: null, depth: 0, ref: null };
  const nodes = [root];
  const links = [];
  for (const [side, dir] of [['suffix', 1], ['prefix', -1]]) {
    const kids = tree[side] || [];
    if (!kids.length) continue;
    let row = 0;
    const placed = [];
    const pending = [];
    const place = (n, edge, depth) => {
      const size = n.more ? 12 : sizeFor(n.count);
      const w = measure(n.label, size, false);
      const x = edge + dir * GAP;
      const outer = x + dir * w;
      const p = {
        kind: n.more ? 'more' : 'branch', label: n.label, x, y: 0, w, size,
        anchor: dir > 0 ? 'start' : 'end', side, depth,
        current: !n.more && n.occs.includes(tree.focus.index), count: n.count, ref: n,
      };
      if (n.children.length) {
        const cs = n.children.map((c) => place(c, outer, depth + 1));
        p.y = (cs[0].y + cs[cs.length - 1].y) / 2;
        for (const c of cs) pending.push({ from: p, fx: outer, to: c, dir });
      } else {
        p.y = row++ * ROW;
      }
      placed.push(p);
      return p;
    };
    const top = kids.map((k) => place(k, dir * fw / 2, 1));
    for (const c of top) pending.push({ from: root, fx: dir * fw / 2, to: c, dir });
    const shift = -((row - 1) * ROW) / 2;
    for (const p of placed) p.y += shift;
    for (const l of pending) {
      links.push({ side, current: l.to.current, d: elbow(l.fx, l.from.y, l.to.x, l.to.y, l.dir) });
    }
    nodes.push(...placed);
  }
  let half = fw / 2, minY = -ROW / 2, maxY = ROW / 2;
  for (const n of nodes) {
    const far = n.anchor === 'middle' ? n.w / 2 : Math.abs(n.x) + n.w;
    half = Math.max(half, far);
    minY = Math.min(minY, n.y - ROW / 2);
    maxY = Math.max(maxY, n.y + ROW / 2);
  }
  half += PAD;
  const viewBox = [r(-half), r(minY - PAD), r(half * 2), r(maxY - minY + PAD * 2)];
  return { nodes, links, viewBox };
}
