// npm run icon: draws icon/icon.svg as icon/icon.png (1024×1024, transparent
// corners). electron-builder makes the Mac .icns and Windows .ico from it.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (name) => fileURLToPath(new URL(`../icon/${name}`, import.meta.url));
const svg = readFileSync(file('icon.svg'), 'utf8');

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 1024 } });
await page.setContent(`<body style="margin:0;background:transparent">${svg.replace('<svg ', '<svg width="1024" height="1024" ')}</body>`);
await page.locator('svg').screenshot({ path: file('icon.png'), omitBackground: true });
await browser.close();
console.log('Made icon/icon.png');
