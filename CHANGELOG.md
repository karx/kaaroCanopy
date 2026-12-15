# Changelog

## 0.1.0 (unreleased)

First cut, extracted from `assets/js/poem-tree.js` in karx/homepage and rebuilt.

- SVG word tree centred on the focus word, prefix and suffix branches, merged phrases, frequency sizing, "+N more" caps.
- Reader highlight for the current line and word (the long-stubbed `colorPoemLine`), with click-to-focus.
- Unicode tokenizer: NFC, \p{P}/\p{S} edge stripping (danda, double danda, curly quotes).
- Player with play, pause, step, clamped speed, end event.
- Keyboard, live region, 44px targets, 2px focus rings, reduced motion.
- Register A light and dark themes as `--kc-*` custom properties.
- ESM and IIFE (`KaaroCanopy`) builds, demo, unit and browser smoke tests, CI, Pages and release workflows.
