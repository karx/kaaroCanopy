import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { version } from '../src/index.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('version export matches package.json', () => {
  assert.equal(version, pkg.version);
});

test('zero runtime dependencies', () => {
  assert.equal(Object.keys(pkg.dependencies || {}).length, 0);
});

test('source has no window globals or fixed ids', () => {
  for (const f of readdirSync(new URL('../src/', import.meta.url))) {
    if (!f.endsWith('.js')) continue;
    const src = readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
    assert.ok(!/\bwindow\.[a-zA-Z_]+\s*=/.test(src), f + ' assigns to window');
    assert.ok(!/getElementById\(/.test(src), f + ' reaches for a fixed id');
  }
});

test('css uses sharp corners only', () => {
  const css = readFileSync(new URL('../src/canopy.css', import.meta.url), 'utf8');
  for (const m of css.matchAll(/border-radius:\s*([^;]+);/g)) assert.equal(m[1].trim(), '0');
});
