// render-svg.js: draws a layoutTree() result into an <svg>. Real text nodes,
// sharp elbow connectors, the focus word in the select role, the current
// reading path traced through both sides.

const NS = 'http://www.w3.org/2000/svg';

export function createMeasure(el) {
  const cache = new Map();
  let ctx = null;
  let family = 'sans-serif';
  try {
    ctx = el.ownerDocument.createElement('canvas').getContext('2d');
    const view = el.ownerDocument.defaultView;
    family = (view && view.getComputedStyle(el).fontFamily) || family;
  } catch (e) { ctx = null; }
  return (text, size, bold) => {
    const k = size + '|' + (bold ? 1 : 0) + '|' + text;
    let w = cache.get(k);
    if (w == null) {
      if (ctx) { ctx.font = (bold ? '700 ' : '400 ') + size + 'px ' + family; w = ctx.measureText(text).width; }
      else w = [...text].length * size * 0.56;
      cache.set(k, w);
    }
    return w;
  };
}

function make(d, tag, attrs) {
  const n = d.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}

export function createSvg(d, titleId) {
  const svg = make(d, 'svg', { class: 'kc-svg', role: 'img', 'aria-labelledby': titleId, preserveAspectRatio: 'xMidYMid meet', focusable: 'false' });
  const title = make(d, 'title', { id: titleId });
  svg.append(title);
  return { svg, title };
}

/** Replace the tree in svg with layout L. onPick gets the branch model node. */
export function renderTree(svg, title, L, label) {
  const d = svg.ownerDocument;
  title.textContent = label;
  svg.setAttribute('viewBox', L.viewBox.join(' '));
  const old = svg.querySelector('g.kc-tree');
  const g = make(d, 'g', { class: 'kc-tree kc-enter' });
  for (const l of L.links) {
    g.append(make(d, 'path', { d: l.d, class: 'kc-link' + (l.current ? ' kc-link--current' : '') }));
  }
  const picks = new Map();
  L.nodes.forEach((n, i) => {
    const cls = ['kc-node', 'kc-node--' + n.kind];
    if (n.current && n.kind !== 'focus') cls.push('kc-node--current');
    const t = make(d, 'text', {
      x: Math.round(n.x * 10) / 10, y: Math.round(n.y * 10) / 10,
      'text-anchor': n.anchor, 'dominant-baseline': 'central',
      'font-size': n.size, class: cls.join(' '),
    });
    t.textContent = n.label;
    if (n.kind === 'branch') { t.dataset.kcNode = String(i); picks.set(String(i), n.ref); }
    if (n.kind === 'focus') {
      g.append(make(d, 'rect', { class: 'kc-focus-bar', x: -n.w / 2, y: n.size / 2 + 2, width: n.w, height: 2 }));
    }
    g.append(t);
  });
  if (old) old.replaceWith(g); else svg.append(g);
  return picks;
}
