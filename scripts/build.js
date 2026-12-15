// Build a single self-contained file: dist/index.html.
// The script, styles and rules are inlined, so the file works when opened
// straight from disk (file://) and on any static host. The CSP allows only
// the exact inline script and style (by hash) and blocks all network access.

import { build } from 'esbuild';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'dist', 'index.html');

const bundle = await build({
  entryPoints: [path.join(root, 'src/ui/app.js')],
  bundle: true,
  format: 'iife',
  target: ['chrome112', 'firefox116', 'safari17'],
  minify: true,
  write: false,
  legalComments: 'none',
});
const js = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = await fs.readFile(path.join(root, 'src/ui/styles.css'), 'utf8');
let html = await fs.readFile(path.join(root, 'index.html'), 'utf8');

const hash = (s) => `'sha256-${crypto.createHash('sha256').update(s).digest('base64')}'`;
const csp = [
  "default-src 'none'",
  `script-src ${hash(js)}`,
  `style-src ${hash(css)}`,
  "img-src data:",
  "connect-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
].join('; ');

const replaceOnce = (source, pattern, replacement, what) => {
  if (!pattern.test(source)) throw new Error(`build: could not find ${what} in index.html`);
  return source.replace(pattern, () => replacement);
};

html = replaceOnce(html, /<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="${csp}">`, 'the CSP meta tag');
html = replaceOnce(html, /<link rel="stylesheet" href="src\/ui\/styles.css">/, `<style>${css}</style>`, 'the stylesheet link');
html = replaceOnce(html, /<script type="module" src="src\/ui\/app.js"><\/script>/, '', 'the module script tag');
// Classic scripts run immediately, so put the bundle at the end of <body>.
html = replaceOnce(html, /<\/body>/, `<script>${js}</script>\n</body>`, '</body>');

await fs.mkdir(path.dirname(out), { recursive: true });
await fs.writeFile(out, html);
console.log(`Wrote ${path.relative(root, out)} (${Math.round(html.length / 1024)} KB)`);
