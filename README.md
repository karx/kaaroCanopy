# kaaroCanopy

A branching word tree centred on the word you are reading. Every branch is a line that word lives in, before and after it, so your place in a poem has a shape you can come back to. Spatial memory anchors, for reading faster.

**[Live demo](https://karx.github.io/kaaroCanopy/)** · npm `kaaro-canopy` · MIT · zero runtime dependencies · part of the kaaro family (kaaroSessions, kaaroCatalogue)

- **SVG word tree**, focus word dead centre, prefix branches left, suffix branches right, shared phrases merged and sized by frequency.
- **Reader highlight**: wraps the visible poem's words in place and marks the current line and word.
- **Unicode-aware**: NFC, `\p{P}` stripping, so the danda । and ॥ and curly quotes never become words, and matras and virama stay intact.
- **Accessible**: real `<button>`s, 44px targets, 2px focus rings, arrow-key navigation, a polite live region, and `prefers-reduced-motion`.
- **kaaroDesign**: Register A tokens as `--kc-*` custom properties, light and dark, sharp corners, 4px spacing, mono eyebrows, one orange action.

## Install

```html
<!-- script tag: global KaaroCanopy -->
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/kaaro-canopy@0.1.0/dist/kaaro-canopy.css">
<script src="https://cdn.jsdelivr.net/npm/kaaro-canopy@0.1.0/dist/kaaro-canopy.iife.js"><\/script>
```

```sh
npm i kaaro-canopy
```

```js
import { createCanopy } from 'kaaro-canopy';
import 'kaaro-canopy/kaaro-canopy.css';
```

To make zero third-party requests, vendor the three files in `dist/` with a pinned version folder (homepage uses `assets/vendor/kaaro-canopy/0.1.0/`). A drop-in Jekyll include is in `examples/jekyll/`.

## Use

```js
const canopy = KaaroCanopy.createCanopy(document.getElementById('canopy'), {
  reader: document.getElementById('poem'), // the visible poem: words are wrapped and highlighted in place
  // or text: 'line one\nline two',          // plain text, no reader highlight
});

canopy.on('focus', ({ index, word, line, source }) => {});
canopy.play();
```

### Options

| Option | Default | |
|---|---|---|
| `reader` | none | Element holding the visible poem. Lines end at `<br>` and block elements. Enables the line and word highlight and word clicks. |
| `text` | `''` | Poem as plain text, used when there is no `reader`. Blank lines end a stanza. |
| `focusIndex` | `0` | Starting word (flat index across the poem). |
| `mode` | `'double'` | `'double'` (branches before and after) or `'suffix'`. |
| `speed` | `250` | ms per word during playback, clamped to 80–5000. |
| `maxBranches` | `6` | Children per node; the rest fold into "+N more". |
| `maxDepth` | `6` | Words per side. |
| `theme` | `'auto'` | `'auto'` follows `prefers-color-scheme`; `'light'` or `'dark'` forces one. |
| `reducedMotion` | `'auto'` | `true` forces reduced motion, `false` ignores the OS setting. |
| `controls` | `true` | Render play, prev, next and speed. |
| `follow` | `true` | Scroll the current line into view when it leaves the viewport. |
| `label` | `'Word tree'` | Accessible name of the tree. |

### Methods and events

`setFocus(i)` · `play()` · `pause()` · `toggle()` · `step(n = 1)` · `next()` · `prev()` · `setSpeed(ms)` · `setTheme(t)` · `getState()` · `on(name, fn)` (returns an unsubscribe) · `off(name, fn)` · `destroy()` (removes the panel, listeners and timers, and unwraps the poem).

Events: `focus` `{ index, word, key, line, source }`, `play`, `pause` `{ index, ended }`, `end`, `speed`. Each also fires as a DOM `CustomEvent` named `kaarocanopy:<name>` on the container.

The pure pieces are exported too: `tokenize`, `wordsIn`, `normalizeWord`, `buildTree`, `layoutTree`.

### Keyboard (inside the panel)

| Key | |
|---|---|
| ← → | previous or next word |
| ↑ ↓ | first word of the previous or next line |
| Home End | first or last word |
| Space, K | play or pause (Space on a button presses that button) |
| Esc | pause |

### Theming

Every colour is a `--kc-*` custom property on `.kc` (the panel) and `.kc-reader` (the poem). Dark uses Register A exactly (kaaroSessions `experience/design-tokens.mjs`); light darkens the same roles to at least 4.5:1 on paper. Colour is grammar: `--kc-select` is the focus word and current word, `--kc-data` the current reading path, `--kc-label` identifiers, `--kc-accent` the one primary action. Register A's `dim` (#445544) fails contrast as text, so it is used for lines only and secondary text uses `--kc-muted`. `--kc-stage-h` sets the tree height.

## Develop

```sh
npm i
npm test               # node --test: tokenizer, tree model, layout, package guards
npm run build          # dist/ (ESM, IIFE, CSS) with esbuild
npm run build:site     # site/ = demo/ + dist/
npm run serve          # http://127.0.0.1:4173/
npm run test:e2e       # Playwright smoke against site/ (CHROME_PATH, default /usr/bin/google-chrome)
```

`dist/` is committed so the demo, script tags and vendoring work from the repo; CI fails if it is stale. Releases are tag-triggered (`v*.*.*` → `npm publish --provenance`, needs the `NPM_TOKEN` secret), mirroring kaaroSessions.

## Licence

MIT © Kartik Arora. The demo poem is Ramdhari Singh 'Dinkar', *Rashmirathi*, as published on akriya.co.in.
