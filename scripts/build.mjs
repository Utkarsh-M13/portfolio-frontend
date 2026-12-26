// The site is plain HTML, CSS and JS: the build only copies site/ to dist/ for Vercel.
import { cpSync, rmSync } from 'node:fs';
rmSync('dist', { recursive: true, force: true });
cpSync('site', 'dist', { recursive: true });
console.log('copied site/ -> dist/');
