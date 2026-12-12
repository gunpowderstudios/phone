// Builds ../../index.html from script.js (readable, current code) + head.html (page HTML/CSS).
// Usage (from this folder): node build.mjs   (needs esbuild: npm i esbuild)
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';
const out = await build({ entryPoints: ['script.js'], minify: true, write: false, logLevel: 'error' });
const js = out.outputFiles[0].text.replace(/\n$/, '');
const html = readFileSync('head.html', 'utf8').replace('@@JS@@', () => js);
writeFileSync('../../index.html', html);
console.log('wrote ../../index.html', (html.length / 1024).toFixed(0) + ' KB');
