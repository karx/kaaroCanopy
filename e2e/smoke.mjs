// Browser smoke test for the demo: render, keyboard, play/pause, tree clicks,
// reader highlight, reduced motion, no console errors, no third-party requests.
// Needs site/ (npm run build && npm run build:site) and a Chrome binary
// (CHROME_PATH, default /usr/bin/google-chrome). SHOTS=dir saves screenshots.
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { serve } from '../scripts/serve.mjs';

const server = await serve('site', 0);
const base = 'http://127.0.0.1:' + server.address().port + '/';
const shots = process.env.SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' });
let failures = 0;
const results = [];

async function run(name, fn, ctxOpts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...ctxOpts });
  const page = await ctx.newPage();
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) external.push(r.url()); });
  try {
    await page.goto(base, { waitUntil: 'load' });
    await page.waitForSelector('.kc-node--focus');
    await fn(page);
    assert.deepEqual(errors, [], 'console errors');
    assert.deepEqual(external, [], 'third-party requests');
    results.push('ok   ' + name);
  } catch (e) {
    failures++;
    results.push('FAIL ' + name + '\n     ' + String(e.message || e).split('\n').join('\n     '));
  } finally {
    await ctx.close();
  }
}

const state = (page) => page.evaluate(() => window.canopy.getState());
const focusWord = (page) => page.textContent('.kc-node--focus');
const current = (page) => page.textContent('#poem-text .kc-word--current');

await run('renders the first word, centred, with branches', async (page) => {
  const s = await state(page);
  assert.equal(s.index, 0);
  assert.ok(s.total > 400, 'total ' + s.total);
  assert.equal(await focusWord(page), 'वर्षों');
  assert.equal(await current(page), 'वर्षों');
  assert.equal(await page.locator('#poem-text .kc-seg--current').count(), 1);
  assert.ok((await page.locator('.kc-node--branch').count()) >= 1);
  const vb = (await page.getAttribute('.kc-svg', 'viewBox')).split(' ').map(Number);
  assert.ok(Math.abs(vb[0] + vb[2] / 2) < 0.2, 'focus is centred');
  assert.equal(await page.textContent('.kc-btn--primary'), '▶ Play');
  if (shots) await page.waitForTimeout(400), await page.screenshot({ path: shots + '/demo-desktop.png' });
});

await run('keyboard: arrows, lines, home/end, space', async (page) => {
  await page.keyboard.press('Tab'); // skip link
  await page.keyboard.press('Tab'); // theme auto
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab'); // stage
  assert.equal(await page.evaluate(() => document.activeElement.className), 'kc-stage');
  await page.keyboard.press('ArrowRight');
  assert.equal((await state(page)).index, 1);
  assert.equal(await focusWord(page), 'तक');
  assert.equal(await current(page), 'तक');
  await page.keyboard.press('ArrowDown');
  let s = await state(page);
  assert.equal(s.line, 1);
  assert.equal(s.word, 'बाधा-विघ्नों');
  await page.keyboard.press('ArrowUp');
  assert.equal((await state(page)).index, 0);
  await page.keyboard.press('End');
  s = await state(page);
  assert.equal(s.index, s.total - 1);
  await page.keyboard.press('Home');
  assert.equal((await state(page)).index, 0);
  assert.match(await page.textContent('.kc-sr'), /line 1/);
  await page.keyboard.press('Space');
  assert.equal((await state(page)).playing, true);
  await page.keyboard.press('Space');
  assert.equal((await state(page)).playing, false);
  const ring = await page.evaluate(() => getComputedStyle(document.activeElement).outlineWidth);
  assert.equal(ring, '2px');
  if (shots) { await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await page.waitForTimeout(400); await page.screenshot({ path: shots + '/demo-keyboard-focus.png' }); }
});

await run('play and pause advance and stop the reader', async (page) => {
  await page.selectOption('.kc-select', '150');
  await page.click('.kc-btn--primary');
  assert.equal(await page.textContent('.kc-btn--primary'), '❚❚ Pause');
  await page.waitForTimeout(1300);
  const a = (await state(page)).index;
  assert.ok(a >= 4, 'advanced to ' + a);
  await page.click('.kc-btn--primary');
  const b = (await state(page)).index;
  await page.waitForTimeout(500);
  assert.equal((await state(page)).index, b, 'stopped');
  assert.equal(await page.textContent('.kc-btn--primary'), '▶ Play');
  assert.ok((await current(page)).startsWith((await state(page)).word), 'reader highlight follows');
  if (shots) await page.waitForTimeout(400), await page.screenshot({ path: shots + '/demo-paused.png' });
});

await run('clicking a branch or a poem word moves the focus', async (page) => {
  await page.evaluate(() => window.canopy.setFocus(1));
  const before = (await state(page)).index;
  await page.locator('.kc-node--branch').first().click();
  assert.notEqual((await state(page)).index, before);
  await page.locator('#poem-text .kc-word', { hasText: 'सौभाग्य' }).first().click();
  assert.equal((await state(page)).word, 'सौभाग्य');
});

await run('buttons and targets are 44px, corners are sharp', async (page) => {
  const boxes = await page.$$eval('.kc-btn, .kc-select', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.height, r.width, getComputedStyle(e).borderRadius]; }));
  for (const [hgt, w, rad] of boxes) { assert.ok(hgt >= 44 && w >= 44, hgt + 'x' + w); assert.equal(rad, '0px'); }
  assert.equal(await page.locator('.kc .kc-btn--primary').count(), 1, 'one orange action');
});

await run('theme toggle flips to dark', async (page) => {
  await page.click('.theme button[data-theme="dark"]');
  assert.equal(await page.getAttribute('#canopy', 'data-kc-theme'), 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.querySelector('.kc-stage')).backgroundColor);
  assert.equal(bg, 'rgb(0, 0, 0)');
  await page.evaluate(() => window.canopy.setFocus(40));
  if (shots) await page.waitForTimeout(400), await page.screenshot({ path: shots + '/demo-dark.png' });
});

await run('reduced motion: no tree animation, no smooth scroll', async (page) => {
  assert.equal(await page.getAttribute('#canopy', 'data-kc-motion'), 'reduce');
  await page.keyboard.press('Tab');
  await page.evaluate(() => window.canopy.setFocus(10));
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector('.kc-tree')).animationName);
  assert.equal(anim, 'none');
  const tr = await page.evaluate(() => getComputedStyle(document.querySelector('.kc-btn')).transitionDuration);
  assert.equal(tr, '0s');
}, { reducedMotion: 'reduce' });

await run('motion allowed: the tree fades in', async (page) => {
  assert.equal(await page.getAttribute('#canopy', 'data-kc-motion'), 'full');
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector('.kc-tree')).animationName);
  assert.equal(anim, 'kc-enter');
}, { reducedMotion: 'no-preference' });

await run('mobile layout keeps the panel above the poem', async (page) => {
  const top = await page.evaluate(() => document.querySelector('.tree-col').getBoundingClientRect().top < document.querySelector('#poem').getBoundingClientRect().top);
  assert.ok(top);
  if (shots) await page.waitForTimeout(400), await page.screenshot({ path: shots + '/demo-mobile.png' });
}, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

await run('destroy restores the poem text and removes the panel', async (page) => {
  const before = await page.textContent('#poem-text');
  await page.evaluate(() => window.canopy.destroy());
  assert.equal(await page.locator('#poem-text .kc-word').count(), 0);
  assert.equal(await page.textContent('#poem-text'), before);
  assert.equal(await page.locator('#canopy *').count(), 0);
});

await browser.close();
server.close();
console.log(results.join('\n'));
console.log(failures ? failures + ' failed' : 'all passed');
process.exit(failures ? 1 : 0);
