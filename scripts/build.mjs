// Build dist/: ESM for bundlers, IIFE (global KaaroCanopy) for <script>, minified CSS.
import { build } from 'esbuild';
import { readFileSync, mkdirSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const banner = '/*! kaaro-canopy v' + pkg.version + ' | MIT | https://github.com/karx/kaaroCanopy */';
const common = { entryPoints: ['src/index.js'], bundle: true, target: 'es2020', legalComments: 'none', logLevel: 'info' };

mkdirSync('dist', { recursive: true });
await build({ ...common, format: 'esm', outfile: 'dist/kaaro-canopy.esm.js', banner: { js: banner } });
await build({ ...common, format: 'iife', globalName: 'KaaroCanopy', minify: true, outfile: 'dist/kaaro-canopy.iife.js', banner: { js: banner } });
await build({ entryPoints: ['src/canopy.css'], minify: true, outfile: 'dist/kaaro-canopy.css', banner: { css: banner }, logLevel: 'info' });
