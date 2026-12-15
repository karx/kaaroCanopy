import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenize, wordsIn, normalizeWord, displayWord } from '../src/tokenize.js';

test('danda and double danda are stripped from words', () => {
  assert.equal(normalizeWord('निखर।'), 'निखर');
  assert.equal(normalizeWord('है॥'), 'है');
  assert.equal(normalizeWord('निखर।'), normalizeWord('निखर'));
});

test('matras and virama survive (they are marks, not punctuation)', () => {
  assert.equal(displayWord('भगवान्,'), 'भगवान्');
  assert.equal(displayWord('सौभाग्य'), 'सौभाग्य');
});

test('curly quotes, commas, question marks and dashes are stripped at the edges only', () => {
  assert.equal(displayWord('‘हाँ’'), 'हाँ');
  assert.equal(displayWord('बचाने—'), 'बचाने');
  assert.equal(displayWord('घूम-घूम,'), 'घूम-घूम');
  assert.equal(displayWord('क्या?'), 'क्या');
});

test('punctuation-only runs are not words', () => {
  const ws = wordsIn('हम — तुम ।');
  assert.deepEqual(ws.map((w) => w.word), ['हम', 'तुम']);
  assert.equal(ws[1].start, 5);
});

test('keys are case-folded, display keeps case', () => {
  const [w] = wordsIn('Getting,');
  assert.equal(w.word, 'Getting');
  assert.equal(w.key, 'getting');
});

test('NFC normalisation makes composed and decomposed forms equal', () => {
  const composed = 'क़';            // U+0958
  const decomposed = 'क़';     // क + nukta
  assert.equal(normalizeWord(composed), normalizeWord(decomposed));
});

test('tokenize builds lines, stanzas and flat word indices', () => {
  const doc = tokenize('वर्षों तक वन में घूम-घूम,\r\nबाधा-विघ्नों को चूम-चूम,\n\n   \nसह धूप-घाम, पानी-पत्थर,\n');
  assert.equal(doc.lines.length, 3);
  assert.deepEqual(doc.lines.map((l) => l.stanza), [0, 0, 1]);
  assert.equal(doc.tokens.length, 5 + 3 + 3);
  assert.equal(doc.tokens[5].word, 'बाधा-विघ्नों');
  assert.equal(doc.tokens[5].line, 1);
  assert.deepEqual(doc.lines[2].tokens, [8, 9, 10]);
  doc.tokens.forEach((t, i) => assert.equal(t.index, i));
});

test('empty and nullish input give an empty doc', () => {
  assert.deepEqual(tokenize(''), { tokens: [], lines: [] });
  assert.deepEqual(tokenize(undefined), { tokens: [], lines: [] });
  assert.deepEqual(tokenize('।। — ,'), { tokens: [], lines: [] });
});
