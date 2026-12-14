#!/usr/bin/env node
// npm run site:shots
// Remakes the product page's screenshots (site/img/) from the live demo:
// builds it, serves it on this computer, and photographs it in a hidden
// browser with the clock set to a weekday morning and a fine day's weather,
// so the pictures look the same whenever they're made. Look at them, then
// commit site/img/.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { buildSite } from './build.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const IMG = path.join(root, 'site', 'img');
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-site-'));

// ── Build and serve the demo ──
await buildSite({ out, quiet: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let file = path.join(out, decodeURIComponent(req.url.split('?')[0]));
  if (file.endsWith('/')) file = path.join(file, 'index.html');
  if (!file.startsWith(out) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(0);
const URL = `http://127.0.0.1:${server.address().port}/demo/`;

// ── A weekday morning, this week: Thursday 10:24 ──
const now = new Date();
const thursday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7) + 3, 10, 24);
const pad = n => String(n).padStart(2, '0');
const local = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:00`;

// A fine day's forecast, in Open-Meteo's shape
function forecast() {
  const start = new Date(thursday); start.setHours(0, 0, 0, 0);
  const hours = Array.from({ length: 96 }, (_, i) => new Date(start.getTime() + i * 3600e3));
  const temp = h => Math.round(8 + 6 * Math.sin(((h.getHours() - 9) / 24) * 2 * Math.PI));
  return {
    current: { temperature_2m: 12.4, apparent_temperature: 10.8, weather_code: 1, wind_speed_10m: 9, is_day: 1, time: local(thursday) },
    hourly: {
      time: hours.map(local), temperature_2m: hours.map(temp),
      precipitation_probability: hours.map(h => (h.getDate() === start.getDate() + 2 ? 40 : 5)),
      weather_code: hours.map(h => (h.getHours() < 7 || h.getHours() > 17 ? 0 : [1, 2, 1, 3][h.getDate() % 4])),
      is_day: hours.map(h => (h.getHours() >= 7 && h.getHours() <= 17 ? 1 : 0)),
    },
    daily: {
      time: [0, 1, 2, 3].map(i => local(new Date(start.getTime() + i * 864e5)).slice(0, 10)),
      weather_code: [1, 2, 61, 3], temperature_2m_max: [14, 13, 11, 12], temperature_2m_min: [6, 7, 7, 5],
      precipitation_probability_max: [5, 10, 60, 20],
    },
  };
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.clock.install({ time: thursday });
await page.route('https://api.open-meteo.com/**', r => r.fulfill({ json: forecast() }));
await page.goto(URL);
await page.addStyleTag({ content: '[data-demo-bar]{display:none!important}' });
await page.waitForTimeout(2500);

const panel = (title) => page.locator('section').filter({ has: page.locator('h2 > span:first-child', { hasText: new RegExp(`^${title}`) }) }).first();
// Pick a theme the way you would, with the theme picker (so its button says the right name)
const THEME_NAMES = { light: 'Light', dark: 'Dark', paper: 'Paper', sage: 'Sage', lilac: 'Lilac', forest: 'Forest', skyrim: 'Skyrim', terminal: 'Terminal', starship: 'Starship', koda: 'Koda', whiskers: 'Whiskers', heist: 'Heist', hero: 'Hero', scrambler: 'Scrambler', cottage: 'Cottage', arcade: 'Arcade', noir: 'Noir' };
const theme = async (id) => {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('header button[aria-haspopup="dialog"]:not([aria-label])').click();
  await page.locator('[role="dialog"][aria-label="Choose a theme"] button', { hasText: new RegExp(`Habits${THEME_NAMES[id]}✓?`) }).click();
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
};
const save = (name) => path.join(IMG, name);
const shot = async (locator, name, opts = {}) => { await locator.scrollIntoViewIfNeeded(); await page.waitForTimeout(200); await locator.screenshot({ path: save(name), ...opts }); console.log('  ', name); };
fs.mkdirSync(IMG, { recursive: true });

// The whole dashboard in each theme (the page's theme switcher)
for (const t of ['light', 'dark', 'paper', 'sage', 'lilac', 'forest', 'skyrim', 'terminal', 'starship', 'koda', 'whiskers', 'heist', 'hero', 'scrambler', 'cottage', 'arcade', 'noir']) {
  await theme(t);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: save(`dashboard-${t}.jpg`), type: 'jpeg', quality: 82 });
  console.log('  ', `dashboard-${t}.jpg`);
}

// Feature close-ups
await theme('light');
await shot(page.locator('[aria-label="Today at a glance"]'), 'glance.png');
await shot(panel('Habits'), 'habits.png');
await shot(panel('Health'), 'health.png');
await shot(panel('Weekly review'), 'review.png');
await shot(panel('Strava'), 'strava.png');
await shot(panel('Weather'), 'weather.png');
await shot(panel('Countdowns'), 'countdowns.png');

// Tasks, with a priority menu open
const tasks = panel('Tasks');
await tasks.locator('button[aria-haspopup="listbox"]').nth(2).click();
await shot(tasks, 'tasks.png');
await page.keyboard.press('Escape');

// Money, and the subscriptions window
await shot(panel('Money'), 'money.png');
await panel('Money').getByRole('button', { name: /Subscriptions/ }).click();
await shot(page.locator('[role="dialog"]'), 'subscriptions.png');
await page.locator('[role="dialog"] [aria-label="Close"]').click();

// The schedule's week view
await panel('Schedule').getByRole('radio', { name: 'week' }).click();
await page.waitForTimeout(300);
await shot(panel('Schedule'), 'schedule-week.png');
await panel('Schedule').getByRole('radio', { name: 'day' }).click();

// The mood map, mid-explore, in dark
await theme('dark');
const mood = panel('Mood');
await mood.getByRole('button', { name: 'Change', exact: true }).click();
const map = mood.getByRole('listbox');
await map.scrollIntoViewIfNeeded();
const box = await map.boundingBox();
await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
await page.mouse.move(box.x + box.width * 0.66, box.y + box.height * 0.3, { steps: 12 });
await page.waitForTimeout(1500);
await shot(mood, 'mood.png');
await page.mouse.move(0, 0);

// Spotify in dark
await shot(panel('Spotify'), 'spotify.png');

// The theme picker, open (to check it; not on the page)
await page.evaluate(() => window.scrollTo(0, 0));
await page.locator('header button[aria-haspopup="dialog"]:not([aria-label])').click();
await page.waitForTimeout(300);
await page.locator('[role="dialog"][aria-label="Choose a theme"]').screenshot({ path: path.join(os.tmpdir(), 'lifeos-theme-picker.png') });
await page.keyboard.press('Escape');

// Profile picture picker (header), in light
await theme('light');
await page.evaluate(() => window.scrollTo(0, 0));
await page.getByLabel('Change profile picture').click();
await page.waitForTimeout(250);
await page.screenshot({ path: save('avatar.png'), clip: { x: 0, y: 0, width: 520, height: 400 } });
console.log('   avatar.png');
await page.keyboard.press('Escape');

// ── The link preview card (WhatsApp, iMessage, Slack…): 1200×630 ──
const card = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
const shotData = fs.readFileSync(save('dashboard-light.jpg')).toString('base64');
const icon = fs.readFileSync(path.join(root, 'icon', 'icon.svg'), 'utf8').replace('<svg ', '<svg width="112" height="112" ');
await card.setContent(`<!doctype html><html><head>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; margin: 0; }
  body { width: 1200px; height: 630px; overflow: hidden; font-family: Inter, sans-serif; color: #2f2b33;
    background: radial-gradient(60% 70% at 12% 10%, #ebe7fb, transparent 70%),
                radial-gradient(50% 60% at 95% 0%, #fde9dd, transparent 70%), #fbf9f6; }
  .text { position: absolute; left: 72px; top: 92px; width: 520px; }
  .brand { display: flex; align-items: center; gap: 4px; margin-left: -14px; }
  .brand b { font-size: 60px; font-weight: 700; letter-spacing: -0.03em; }
  h1 { margin-top: 30px; font-size: 52px; line-height: 1.08; font-weight: 700; letter-spacing: -0.035em; }
  p { margin-top: 22px; font-size: 24px; line-height: 1.4; color: #5f5966; }
  .pill { display: inline-block; margin-top: 30px; padding: 10px 20px; border-radius: 999px; background: #5a56d6; color: #fff; font-size: 22px; font-weight: 600; }
  .shot { position: absolute; left: 640px; top: 70px; width: 900px; border-radius: 18px; overflow: hidden;
    border: 1px solid #ece7e1; box-shadow: 0 30px 70px -25px rgb(80 70 130 / .35); background: #fff; }
  .bar { height: 30px; background: #f7f5f2; border-bottom: 1px solid #ece7e1; display: flex; gap: 7px; align-items: center; padding: 0 14px; }
  .bar i { width: 11px; height: 11px; border-radius: 50%; background: #ff5f57; } .bar i:nth-child(2) { background: #febc2e; } .bar i:nth-child(3) { background: #28c840; }
  .shot img { display: block; width: 100%; }
</style></head><body>
  <div class="text">
    <div class="brand">${icon}<b>LifeOS</b></div>
    <h1>Your whole life,<br>one calm screen.</h1>
    <p>Habits, health, your day, money and mood, on your desktop. Free for Mac and Windows.</p>
    <span class="pill">Try the live demo</span>
  </div>
  <div class="shot"><div class="bar"><i></i><i></i><i></i></div><img src="data:image/jpeg;base64,${shotData}"></div>
</body></html>`);
await card.waitForTimeout(800);
await card.screenshot({ path: save('og.jpg'), type: 'jpeg', quality: 86 });
console.log('   og.jpg (link preview)');

await browser.close();
server.close();
fs.rmSync(out, { recursive: true, force: true });
console.log(`\nScreenshots saved in ${path.relative(process.cwd(), IMG)}/`);
