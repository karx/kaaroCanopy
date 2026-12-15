// Assemble site/ for GitHub Pages: demo/ at the root plus dist/.
import { cpSync, rmSync, mkdirSync } from 'node:fs';
rmSync('site', { recursive: true, force: true });
mkdirSync('site', { recursive: true });
cpSync('demo', 'site', { recursive: true });
cpSync('dist', 'site/dist', { recursive: true });
console.log('site/ ready');
