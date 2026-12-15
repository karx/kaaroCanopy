import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize } from '../src/tokenize.js';
import { buildTree, targetFor } from '../src/model.js';
import { layoutTree } from '../src/layout.js';

const POEM = [
  'हरि ने भीषण हुंकार किया,',
  'अपना स्वरूप विस्तार किया,',
  'डगमग डगमग दिग्गज डोले,',
  'भगवान् कुपित होकर बोले-',
  'जंजीर बढ़ा कर साध मुझे,',
  'हाँ, हाँ दुर्योधन! बाँध मुझे।',
].join('\n');
const doc = tokenize(POEM);
const idx = (word, nth = 0) => doc.tokens.filter((t) => t.key === word)[nth].index;

test('focus counts every occurrence, ignoring punctuation', () => {
  const t = buildTree(doc, idx('किया'));
  assert.equal(t.focus.word, 'किया');
  assert.equal(t.focus.count, 2);
  assert.deepEqual(t.focus.occurrences, [idx('किया', 0), idx('किया', 1)]);
});

test('prefix branches read in poem order and merge shared words', () => {
  const t = buildTree(doc, idx('किया'));
  // both occurrences end a line, so there is no suffix
  assert.equal(t.suffix.length, 0);
  assert.equal(t.prefix.length, 2);
  // single-child chains collapse into one phrase, in reading order
  assert.deepEqual(t.prefix.map((n) => n.label).sort(), ['अपना स्वरूप विस्तार', 'हरि ने भीषण हुंकार'].sort());
});

test('suffix branches merge a shared continuation and count it', () => {
  const t = buildTree(doc, idx('डगमग', 0));
  assert.equal(t.focus.count, 2);
  const labels = t.suffix.map((n) => n.label);
  assert.ok(labels.includes('डगमग दिग्गज डोले'), labels.join('|'));
  // the second डगमग's prefix is the first one
  assert.ok(t.prefix.some((n) => n.label === 'डगमग'));
});

test('the current reading path is marked through occs', () => {
  const second = idx('हाँ', 1);
  const t = buildTree(doc, second);
  assert.equal(t.focus.count, 2);
  const onPath = t.suffix.filter((n) => n.occs.includes(second));
  assert.equal(onPath.length, 1);
  assert.equal(onPath[0].label, 'दुर्योधन बाँध मुझे');
  assert.equal(targetFor(onPath[0], second), second + 1);
});

test('mode suffix drops the prefix side', () => {
  const t = buildTree(doc, idx('मुझे', 1), { mode: 'suffix' });
  assert.equal(t.prefix.length, 0);
});

test('maxBranches caps a side with a "+N more" node', () => {
  const many = tokenize(['a b', 'a c', 'a d', 'a e', 'a f'].join('\n'));
  const t = buildTree(many, 0, { maxBranches: 3 });
  assert.equal(t.suffix.length, 3);
  assert.equal(t.suffix[2].more, 3);
  assert.equal(t.suffix[2].label, '+3 more');
  assert.equal(t.suffix[2].count, 3);
});

test('branches sort by count, then by first appearance', () => {
  const d = tokenize(['x q', 'x p', 'x p', 'x r'].join('\n'));
  const t = buildTree(d, 0);
  assert.deepEqual(t.suffix.map((n) => [n.label, n.count]), [['p', 2], ['q', 1], ['r', 1]]);
});

test('maxDepth limits words per side', () => {
  const d = tokenize('one two three four five six seven eight');
  const t = buildTree(d, 0, { maxDepth: 3 });
  assert.equal(t.suffix[0].label, 'two three four');
});

test('out of range focus returns null', () => {
  assert.equal(buildTree(doc, 999), null);
});

test('layout centres the focus and keeps the viewBox symmetric', () => {
  const t = buildTree(doc, idx('डगमग', 1));
  const L = layoutTree(t, { measure: (s, size) => [...s].length * size * 0.5 });
  const focus = L.nodes[0];
  assert.equal(focus.kind, 'focus');
  assert.equal(focus.x, 0);
  assert.equal(focus.y, 0);
  const [x, , w] = L.viewBox;
  assert.ok(Math.abs(x + w / 2) < 0.2);
  for (const n of L.nodes.filter((n) => n.side === 'suffix')) assert.ok(n.x > 0);
  for (const n of L.nodes.filter((n) => n.side === 'prefix')) assert.ok(n.x < 0);
  assert.equal(L.links.length, L.nodes.length - 1);
  assert.ok(L.links.every((l) => /^M[-\d.]+ [-\d.]+[HV]/.test(l.d)));
});

test('layout rows sit on the 4px grid', () => {
  const d = tokenize(['a b', 'a c', 'a d', 'a e'].join('\n'));
  const L = layoutTree(buildTree(d, 0));
  for (const n of L.nodes) assert.equal(Math.abs((n.y * 2) % 4), 0, 'y=' + n.y);
});
