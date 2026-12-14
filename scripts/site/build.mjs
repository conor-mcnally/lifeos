#!/usr/bin/env node
// npm run site
// Builds the product page into site-dist/: the page itself (site/) plus the
// live demo (the dashboard built with VITE_DEMO=1, at site-dist/demo/), which
// runs in the browser on made-up data (src/demo/). GitHub Pages publishes
// site-dist/ (.github/workflows/site.yml). To look at it here:
//   npm run site && npx serve site-dist      (or any static file server)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = path.join(root, 'site-dist');

export async function buildSite({ out = OUT, quiet = false } = {}) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(root, 'site'), out, { recursive: true });
  fs.copyFileSync(path.join(root, 'icon', 'icon.svg'), path.join(out, 'icon.svg'));
  await build({
    root,
    mode: 'demo', // .env.demo: VITE_DEMO=1
    base: './', // works wherever the site lives (e.g. /lifeos/demo/)
    logLevel: quiet ? 'error' : 'info',
    build: { outDir: path.join(out, 'demo'), emptyOutDir: true },
  });
  if (!quiet) console.log(`\nProduct page and demo built in ${path.relative(process.cwd(), out) || '.'}`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildSite();
