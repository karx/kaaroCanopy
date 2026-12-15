// kaaroCanopy: a branching word tree centred on the word you are reading.
// createCanopy(el, opts) -> { setFocus, play, pause, toggle, step, next, prev,
//                             setSpeed, on, off, getState, destroy }

import { tokenize } from './tokenize.js';
import { buildTree, targetFor } from './model.js';
import { layoutTree } from './layout.js';
import { createMeasure, createSvg, renderTree } from './render-svg.js';
import { wrapReader } from './reader.js';
import { createPlayer, clampSpeed } from './player.js';

export { tokenize, wordsIn, normalizeWord, displayWord } from './tokenize.js';
export { buildTree, targetFor } from './model.js';
export { layoutTree } from './layout.js';
export const version = '0.1.0';

const SPEEDS = [[600, 'Slow'], [400, 'Calm'], [250, 'Read'], [150, 'Fast']];
const EVENTS = ['focus', 'play', 'pause', 'end', 'speed'];

function uid() { return 'kc-' + Math.random().toString(36).slice(2, 9); }

function h(d, tag, props, kids) {
  const n = d.createElement(tag);
  for (const k in props || {}) {
    if (k === 'class') n.className = props[k];
    else if (k === 'text') n.textContent = props[k];
    else n.setAttribute(k, props[k]);
  }
  for (const c of kids || []) n.append(c);
  return n;
}

/**
 * @param {Element} el  container for the panel
 * @param {object} [opts]
 * @param {string} [opts.text]        poem as plain text (ignored when reader is given)
 * @param {Element} [opts.reader]     the visible poem; words are wrapped and highlighted in place
 * @param {number} [opts.focusIndex]  starting word, default 0
 * @param {'double'|'suffix'} [opts.mode]
 * @param {number} [opts.speed]       ms per word, default 250, clamped 80..5000
 * @param {number} [opts.maxBranches] per node, default 6
 * @param {number} [opts.maxDepth]    words per side, default 6
 * @param {'auto'|'light'|'dark'} [opts.theme]
 * @param {'auto'|boolean} [opts.reducedMotion]  true forces reduced motion
 * @param {boolean} [opts.controls]   render play / step / speed controls, default true
 * @param {boolean} [opts.follow]     keep the current line scrolled into view, default true
 * @param {string} [opts.label]       accessible name, default 'Word tree'
 */
export function createCanopy(el, opts = {}) {
  if (!el || el.nodeType !== 1) throw new TypeError('createCanopy: el must be an Element');
  const o = Object.assign({ focusIndex: 0, mode: 'double', speed: 250, maxBranches: 6, maxDepth: 6, theme: 'auto', reducedMotion: 'auto', controls: true, follow: true, label: 'Word tree' }, opts);
  const d = el.ownerDocument;
  const win = d.defaultView;
  const ac = new AbortController();
  const sig = { signal: ac.signal };
  const handlers = Object.fromEntries(EVENTS.map((e) => [e, new Set()]));
  const id = uid();

  const reader = o.reader ? wrapReader(o.reader) : null;
  const doc = reader ? reader.doc : tokenize(o.text || '');
  const total = doc.tokens.length;

  // ── motion ────────────────────────────────────────────────────────────
  const mq = win && win.matchMedia ? win.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = () => (o.reducedMotion === true ? true : o.reducedMotion === false ? false : !!(mq && mq.matches));
  const applyMotion = () => {
    const v = reduced() ? 'reduce' : 'full';
    el.dataset.kcMotion = v;
    if (o.reader) o.reader.dataset.kcMotion = v;
  };
  if (mq && mq.addEventListener) mq.addEventListener('change', applyMotion, sig);

  // ── DOM ───────────────────────────────────────────────────────────────
  el.classList.add('kc');
  el.dataset.kcTheme = o.theme;
  if (o.reader) { o.reader.classList.add('kc-reader'); o.reader.dataset.kcTheme = o.theme; }
  applyMotion();

  const posEl = h(d, 'span', { class: 'kc-eyebrow-data' });
  const lineEl = h(d, 'span', { class: 'kc-eyebrow-data' });
  const countEl = h(d, 'span', { class: 'kc-eyebrow-data' });
  const eyebrow = h(d, 'p', { class: 'kc-eyebrow' }, [h(d, 'span', { class: 'kc-eyebrow-title', text: 'Canopy' }), posEl, lineEl, countEl]);
  const hintId = id + '-hint';
  const stage = h(d, 'div', { class: 'kc-stage', tabindex: '0', role: 'group', 'aria-roledescription': 'word tree', 'aria-label': o.label, 'aria-describedby': hintId });
  const { svg, title } = createSvg(d, id + '-title');
  stage.append(svg);
  const live = h(d, 'p', { class: 'kc-sr', 'aria-live': 'polite', 'aria-atomic': 'true' });
  const hint = h(d, 'p', { class: 'kc-hint', id: hintId });
  hint.innerHTML = '<kbd>←</kbd><kbd>→</kbd> word <span aria-hidden="true">·</span> <kbd>↑</kbd><kbd>↓</kbd> line <span aria-hidden="true">·</span> <kbd>Space</kbd> play or pause <span aria-hidden="true">·</span> click any word';

  let playBtn = null, prevBtn = null, nextBtn = null, speedSel = null;
  const parts = [eyebrow, stage];
  if (o.controls) {
    playBtn = h(d, 'button', { type: 'button', class: 'kc-btn kc-btn--primary' });
    prevBtn = h(d, 'button', { type: 'button', class: 'kc-btn', 'aria-label': 'Previous word' }, [h(d, 'span', { 'aria-hidden': 'true', text: '←' }), h(d, 'span', { class: 'kc-btn-text', text: ' Prev' })]);
    nextBtn = h(d, 'button', { type: 'button', class: 'kc-btn', 'aria-label': 'Next word' }, [h(d, 'span', { class: 'kc-btn-text', text: 'Next ' }), h(d, 'span', { 'aria-hidden': 'true', text: '→' })]);
    speedSel = h(d, 'select', { class: 'kc-select', id: id + '-speed' });
    for (const [ms, name] of SPEEDS) speedSel.append(h(d, 'option', { value: String(ms), text: name + ' ' + ms + 'ms' }));
    const speedLabel = h(d, 'label', { class: 'kc-label', for: id + '-speed', text: 'Speed' });
    parts.push(h(d, 'div', { class: 'kc-controls' }, [playBtn, prevBtn, nextBtn, h(d, 'span', { class: 'kc-speed' }, [speedLabel, speedSel])]));
  }
  parts.push(hint, live);
  el.replaceChildren(...parts);

  let measure = createMeasure(svg);
  const measureReset = () => { measure = createMeasure(svg); };

  // ── state ─────────────────────────────────────────────────────────────
  let focus = -1;
  let picks = new Map();
  let destroyed = false;

  const emit = (name, detail) => {
    for (const fn of handlers[name]) { try { fn(detail); } catch (e) { (win && win.console || console).error(e); } }
    el.dispatchEvent(new CustomEvent('kaarocanopy:' + name, { detail }));
  };
  const say = (msg) => { live.textContent = msg; };

  const player = createPlayer({
    speed: o.speed,
    onTick: () => {
      if (focus >= total - 1) return false;
      setFocus(focus + 1, { source: 'play' });
      return focus < total - 1;
    },
    onStop: (ended) => {
      syncPlay();
      emit('pause', { index: focus, ended });
      if (ended) { emit('end', { index: focus }); say('End of poem.'); }
    },
  });
  if (speedSel) {
    const s = String(player.speed);
    if (![...speedSel.options].some((op) => op.value === s)) speedSel.append(h(d, 'option', { value: s, text: 'Custom ' + s + 'ms' }));
    speedSel.value = s;
  }

  function syncPlay() {
    if (!playBtn) return;
    playBtn.replaceChildren(h(d, 'span', { 'aria-hidden': 'true', class: 'kc-glyph', text: player.playing ? '❚❚' : '▶' }), player.playing ? ' Pause' : ' Play');
    playBtn.disabled = total === 0;
    if (prevBtn) prevBtn.disabled = focus <= 0;
    if (nextBtn) nextBtn.disabled = focus >= total - 1;
  }

  function lineVisible(segs) {
    const r = segs[0].getBoundingClientRect();
    const er = el.getBoundingClientRect();
    const vh = win.innerHeight || d.documentElement.clientHeight;
    const top = er.top <= 1 && er.bottom > 0 && er.bottom < vh * 0.6 ? er.bottom : 0;
    return r.top >= top && r.bottom <= vh;
  }

  function render() {
    if (!total) {
      svg.removeAttribute('viewBox');
      const old = svg.querySelector('g.kc-tree');
      if (old) old.remove();
      title.textContent = 'No words to map.';
      posEl.textContent = 'No words';
      lineEl.textContent = '';
      countEl.textContent = '';
      return;
    }
    const tree = buildTree(doc, focus, o);
    const L = layoutTree(tree, { measure });
    const t = doc.tokens[focus];
    const label = 'Word tree centred on “' + t.word + '”: ' + tree.prefix.length + ' branches before, ' + tree.suffix.length + ' after.';
    picks = renderTree(svg, title, L, label);
    posEl.textContent = 'Word ' + (focus + 1) + ' / ' + total;
    lineEl.textContent = 'Line ' + (t.line + 1) + ' / ' + doc.lines.length;
    countEl.textContent = '×' + tree.focus.count + ' in poem';
  }

  function setFocus(i, meta) {
    if (destroyed || !total) return api;
    const source = (meta && meta.source) || 'api';
    const next = Math.max(0, Math.min(total - 1, Math.trunc(Number(i) || 0)));
    if (next === focus) return api;
    focus = next;
    render();
    if (reader) {
      reader.highlight(focus);
      const t = doc.tokens[focus];
      const segs = reader.lineEls(t.line);
      if (o.follow && source !== 'reader' && source !== 'init' && segs.length && win && !lineVisible(segs)) {
        segs[0].scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
      }
    }
    syncPlay();
    const t = doc.tokens[focus];
    const detail = { index: focus, word: t.word, key: t.key, line: t.line, source };
    if (source !== 'play' && source !== 'api' && source !== 'init') say(t.word + ', line ' + (t.line + 1));
    emit('focus', detail);
    return api;
  }

  function play() {
    if (destroyed || !total || player.playing) return api;
    if (focus >= total - 1) setFocus(0, { source: 'play' });
    player.start();
    syncPlay();
    say('Playing.');
    emit('play', { index: focus });
    return api;
  }
  function pause() {
    if (player.playing) { player.stop(false); say('Paused at “' + doc.tokens[focus].word + '”.'); }
    return api;
  }
  function toggle() { return player.playing ? pause() : play(); }
  function step(delta = 1, meta) {
    pause();
    return setFocus(focus + (Math.trunc(Number(delta)) || 0), meta || { source: 'step' });
  }
  function stepLine(delta) {
    const t = doc.tokens[focus];
    const l = doc.lines[Math.max(0, Math.min(doc.lines.length - 1, t.line + delta))];
    pause();
    return setFocus(l.tokens[0], { source: 'key' });
  }

  // ── input ─────────────────────────────────────────────────────────────
  el.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || !total) return;
    const tag = e.target && e.target.tagName;
    if (tag === 'SELECT') return;
    const onButton = tag === 'BUTTON';
    let done = true;
    switch (e.key) {
      case 'ArrowRight': step(1, { source: 'key' }); break;
      case 'ArrowLeft': step(-1, { source: 'key' }); break;
      case 'ArrowDown': stepLine(1); break;
      case 'ArrowUp': stepLine(-1); break;
      case 'Home': pause(); setFocus(0, { source: 'key' }); break;
      case 'End': pause(); setFocus(total - 1, { source: 'key' }); break;
      case 'Escape': if (player.playing) pause(); else done = false; break;
      case ' ': case 'Spacebar': case 'k': case 'K': if (onButton && e.key !== 'k' && e.key !== 'K') done = false; else toggle(); break;
      default: done = false;
    }
    if (done) e.preventDefault();
  }, sig);
  svg.addEventListener('click', (e) => {
    const n = e.target.closest && e.target.closest('[data-kc-node]');
    if (!n) return;
    const tgt = targetFor(picks.get(n.dataset.kcNode), focus);
    if (tgt != null) { pause(); setFocus(tgt, { source: 'tree' }); }
  }, sig);
  if (o.reader) {
    o.reader.addEventListener('click', (e) => {
      const w = e.target.closest && e.target.closest('.kc-word');
      if (!w || !o.reader.contains(w)) return;
      const sel = win && win.getSelection && win.getSelection();
      if (sel && String(sel).length) return;
      pause();
      setFocus(Number(w.dataset.kcI), { source: 'reader' });
    }, sig);
  }
  if (playBtn) playBtn.addEventListener('click', () => toggle(), sig);
  if (prevBtn) prevBtn.addEventListener('click', () => step(-1, { source: 'button' }), sig);
  if (nextBtn) nextBtn.addEventListener('click', () => step(1, { source: 'button' }), sig);
  if (speedSel) speedSel.addEventListener('change', () => setSpeed(Number(speedSel.value)), sig);

  function setSpeed(ms) {
    const v = player.setSpeed(clampSpeed(ms));
    if (speedSel && speedSel.value !== String(v)) {
      if (![...speedSel.options].some((op) => op.value === String(v))) speedSel.append(h(d, 'option', { value: String(v), text: 'Custom ' + v + 'ms' }));
      speedSel.value = String(v);
    }
    emit('speed', { speed: v });
    return api;
  }

  function on(name, fn) {
    if (!handlers[name]) throw new Error('kaaroCanopy: unknown event "' + name + '"');
    handlers[name].add(fn);
    return () => handlers[name].delete(fn);
  }
  function off(name, fn) { if (handlers[name]) handlers[name].delete(fn); return api; }

  function setTheme(theme) {
    o.theme = theme === 'light' || theme === 'dark' ? theme : 'auto';
    el.dataset.kcTheme = o.theme;
    if (o.reader) o.reader.dataset.kcTheme = o.theme;
    measureReset();
    render();
    return api;
  }

  function getState() {
    const t = doc.tokens[focus];
    return { index: focus, word: t ? t.word : null, line: t ? t.line : -1, total, lines: doc.lines.length, playing: player.playing, speed: player.speed };
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    player.destroy();
    ac.abort();
    for (const k in handlers) handlers[k].clear();
    if (reader) {
      reader.unwrap();
      o.reader.classList.remove('kc-reader');
      delete o.reader.dataset.kcTheme;
      delete o.reader.dataset.kcMotion;
    }
    el.replaceChildren();
    el.classList.remove('kc');
    delete el.dataset.kcTheme;
    delete el.dataset.kcMotion;
  }

  const api = { setFocus: (i) => setFocus(i, { source: 'api' }), play, pause, toggle, setTheme, step: (n) => step(n, { source: 'api' }), next: () => step(1, { source: 'api' }), prev: () => step(-1, { source: 'api' }), setSpeed, on, off, getState, destroy, doc };

  focus = -1;
  if (total) setFocus(o.focusIndex, { source: 'init' }); else render();
  syncPlay();
  return api;
}
