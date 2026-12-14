#!/usr/bin/env node
// npm run site
// Builds the product page into site-dist/: the page itself (site/) plus the
// live demo (the dashboard built with VITE_DEMO=1, at site-dist/demo/), which
// runs in the browser on made-up data (src/demo/). GitHub Pages publishes
// site-dist/ (.github/workflows/site.yml). To look at it here:
//   npm run site && npx serve site-dist      (or any static file server)
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const OUT = path.join(root, 'site-dist');

// "What's new" on the page, made from CHANGELOG.md so it's never out of date:
// a card per version, newest first ("Coming next" for what's merged but not
// released), the latest few open and older ones folded away.
const escape = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (t) => escape(t)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '<a href="$2" rel="noopener">$1</a>');

export function changelogVersions(markdown) {
  return markdown.split(/\n(?=### )/).filter(part => part.startsWith('### ')).map(part => {
    const [heading, ...lines] = part.split('\n');
    const title = heading.replace(/^###\s*/, '').trim();
    const bullets = lines.filter(l => l.startsWith('- ')).map(l => l.slice(2).trim()).filter(b => b !== 'Nothing yet.');
    const next = /^next version/i.test(title);
    const [version, date] = next ? [null, null] : title.split('·').map(x => x.trim());
    return { next, version, date, bullets };
  }).filter(v => v.bullets.length);
}

function whatsNew(out) {
  const page = path.join(out, 'index.html');
  const versions = changelogVersions(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'));
  const card = (v) => `
        <article class="release${v.next ? ' is-next' : ''}">
          <header>
            <span class="release-tag">${v.next ? 'Coming next' : `v${escape(v.version)}`}</span>
            <span class="release-date">${v.next ? 'Built, released soon' : escape(v.date ?? '')}</span>
          </header>
          <ul>${v.bullets.map(b => `\n            <li>${inline(b)}</li>`).join('')}
          </ul>
        </article>`;
  // "Coming next" (full width) plus four versions, two by two
  const open = versions[0]?.next ? 5 : 4;
  const shown = versions.slice(0, open);
  const older = versions.slice(open);
  const html = `<div class="releases">${shown.map(card).join('')}
      </div>${older.length ? `
      <details class="older-releases">
        <summary>Older versions (${older.length})</summary>
        <div class="releases">${older.map(card).join('')}
        </div>
      </details>` : ''}`;
  fs.writeFileSync(page, fs.readFileSync(page, 'utf8').replace('<!-- WHATS_NEW -->', html));
}

// GitHub Pages lets browsers keep files for 10 minutes, so a changed
// stylesheet or picture could show its old self. Each link in the page gets
// ?v=<hash of the file>, so a changed file has a new address.
function fingerprint(out) {
  const page = path.join(out, 'index.html');
  const html = fs.readFileSync(page, 'utf8').replace(/(src|href)="((?:style\.css|main\.js|icon\.svg|img\/[^"?#]+))"/g, (all, attr, file) => {
    const full = path.join(out, file);
    if (!fs.existsSync(full)) return all;
    const hash = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex').slice(0, 10);
    return `${attr}="${file}?v=${hash}"`;
  });
  fs.writeFileSync(page, html);
}

// The demo's own title and link preview (it's the app's index.html otherwise)
function demoPreview(file) {
  if (!fs.existsSync(file)) return;
  const tags = [
    '<meta name="description" content="Try LifeOS in your browser: the real dashboard on made-up data. Nothing to install." />',
    '<meta property="og:type" content="website" />',
    '<meta property="og:site_name" content="LifeOS" />',
    '<meta property="og:url" content="https://conor-mcnally.github.io/lifeos/demo/" />',
    '<meta property="og:title" content="LifeOS · live demo" />',
    '<meta property="og:description" content="Try LifeOS in your browser: the real dashboard on made-up data. Nothing to install." />',
    '<meta property="og:image" content="https://conor-mcnally.github.io/lifeos/img/og.jpg" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta name="twitter:card" content="summary_large_image" />',
  ].map(t => `    ${t}`).join('\n');
  const html = fs.readFileSync(file, 'utf8')
    .replace('<title>LifeOS</title>', `<title>LifeOS · live demo</title>\n${tags}`);
  fs.writeFileSync(file, html);
}

export async function buildSite({ out = OUT, quiet = false } = {}) {
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(path.join(root, 'site'), out, { recursive: true });
  fs.copyFileSync(path.join(root, 'icon', 'icon.svg'), path.join(out, 'icon.svg'));
  whatsNew(out);
  fingerprint(out);
  await build({
    root,
    mode: 'demo', // .env.demo: VITE_DEMO=1
    base: './', // works wherever the site lives (e.g. /lifeos/demo/)
    logLevel: quiet ? 'error' : 'info',
    build: { outDir: path.join(out, 'demo'), emptyOutDir: true },
  });
  demoPreview(path.join(out, 'demo', 'index.html'));
  if (!quiet) console.log(`\nProduct page and demo built in ${path.relative(process.cwd(), out) || '.'}`);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildSite();
