#!/usr/bin/env node
// npm run previews
// Remakes the README previews in docs/ from a made-up dashboard ("Alex"):
//   docs/demo.gif        walkthrough: tick a habit, week view, themes, a task, the weekly review
//   docs/themes.png      six themes side by side
//   docs/screenshot.png  a sharp still (handy as the repo's social preview)
//
// It starts LifeOS on a throwaway data folder (your real data and Garmin
// login are never touched), drives it in a hidden browser, then stops it.
// Run it after big UI changes, look at the results, then commit docs/.
import { chromium } from 'playwright';
import ffmpeg from 'ffmpeg-static';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..', '..');
const docs = path.join(root, 'docs');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-previews-'));
const dataDir = path.join(work, 'data');
const shots = path.join(work, 'shots');
fs.mkdirSync(shots);

if (!ffmpeg || !fs.existsSync(ffmpeg)) {
  console.error("ffmpeg isn't downloaded (npm may have blocked its install step). Run:\n  npm install-scripts approve ffmpeg-static && npm rebuild ffmpeg-static");
  process.exit(1);
}

const PORT = 3100;
const URL = `http://localhost:${PORT}`;
const pad = n => String(n).padStart(2, '0');
const d = new Date();
const MORNING = new Date(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T10:24:00`);
const STILL_THEMES = ['Dark', 'Koda', 'Heist', 'Cottage', 'Arcade', 'Noir', 'Starship'];
const GRID_THEMES = ['light', 'koda', 'heist', 'cottage', 'arcade', 'noir'];

const reseed = () => execFileSync(process.execPath, [path.join(here, 'demo-data.mjs'), dataDir]);
const ff = (...args) => execFileSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });

// ── The app, on demo data ──
reseed();
const server = spawn(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), '--port', String(PORT), '--strictPort'], {
  cwd: root,
  env: { ...process.env, LIFEOS_DIR: dataDir, GARMINTOKENS: path.join(work, 'no-garmin-login'), BROWSER: 'none' },
  stdio: 'ignore',
});
const stop = () => { try { server.kill(); } catch { /* already gone */ } };
process.on('exit', stop);

async function waitForServer() {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`The app didn't start. Is port ${PORT} already in use?`);
    try { if ((await fetch(URL)).ok) return; } catch { /* not up yet */ }
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error('The app took too long to start.');
}

let browser;

// ── Capturing ──

async function open(opts = {}) {
  reseed();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, ...opts });
  const page = await ctx.newPage();
  await page.clock.install({ time: MORNING });
  // The weather's "now" comes from the forecast, so move it to the demo time too
  await page.route('https://api.open-meteo.com/v1/forecast**', async route => {
    const res = await route.fetch();
    const json = await res.json();
    json.current.time = `${json.current.time.slice(0, 10)}T10:15`;
    json.current.is_day = 1;
    await route.fulfill({ response: res, json });
  });
  await page.goto(URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  return { ctx, page };
}

const themeButton = page => page.locator('button[aria-haspopup="dialog"]', { hasText: '▾' });
const themeOption = (page, name) => page.getByRole('dialog', { name: 'Choose a theme' }).getByRole('button', { name: new RegExp(`^${name}`) });

async function capture() {
  console.log('Taking screenshots…');
  {
    const { ctx, page } = await open();
    await page.screenshot({ path: path.join(shots, 'light.png') });
    for (const theme of STILL_THEMES) {
      await themeButton(page).click();
      await page.waitForTimeout(400);
      await themeOption(page, theme).click();
      await page.mouse.move(5, 5);
      await page.waitForTimeout(800);
      await page.screenshot({ path: path.join(shots, `${theme.toLowerCase()}.png`) });
    }
    await ctx.close();
  }

  console.log('Recording the walkthrough…');
  const { ctx, page } = await open({ deviceScaleFactor: 1, viewport: { width: 1280, height: 800 }, recordVideo: { dir: shots, size: { width: 1280, height: 800 } } });
  // A visible cursor (a headless browser's video has none)
  await page.evaluate(() => {
    const c = document.createElement('div');
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1 3.5 7-2.5 1.2-3.5-7L5 20z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 99999, pointerEvents: 'none', transition: 'transform 0.08s' });
    document.body.appendChild(c);
    document.addEventListener('mousemove', e => { c.style.left = `${e.clientX}px`; c.style.top = `${e.clientY}px`; });
    document.addEventListener('mousedown', () => { c.style.transform = 'scale(0.8)'; });
    document.addEventListener('mouseup', () => { c.style.transform = ''; });
  });
  await page.mouse.move(640, 420);
  const click = async (locator, wait = 900) => {
    const box = await locator.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 25 });
    await page.waitForTimeout(250);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(wait);
  };

  await page.waitForTimeout(1500);
  await click(page.getByRole('button', { name: 'Log today' }).first(), 1100);  // tick a habit
  await click(page.getByRole('radio', { name: 'Week' }), 1800);                // week view
  await click(page.getByRole('radio', { name: 'Day' }), 600);
  for (const theme of ['Dark', 'Terminal', 'Rose', 'Light']) {                // themes
    await click(themeButton(page), 700);
    await click(themeOption(page, theme), theme === 'Light' ? 700 : 1300);
  }
  // Scroll until the tasks are on screen, tick one, carry on to the review's insights, back up
  const task = page.getByRole('button', { name: /^Mark ".*" as done$/ }).first();
  await page.mouse.move(900, 600, { steps: 15 });
  let scrolled = 0;
  const scroll = async (by) => { await page.mouse.wheel(0, by); scrolled += by; await page.waitForTimeout(25); };
  while ((await task.boundingBox()).y > 480 && scrolled < 3000) await scroll(20);
  await page.waitForTimeout(400);
  await click(task, 1300);
  for (let i = 0; i < 15; i++) await scroll(20);
  await page.waitForTimeout(1800);
  const back = Math.ceil(scrolled / 25);
  for (let i = 0; i < 25; i++) await scroll(-back);
  await page.waitForTimeout(1000);

  const video = page.video();
  await ctx.close();
  fs.renameSync(await video.path(), path.join(shots, 'walkthrough.webm'));
}

// ── Building the files in docs/ ──

function build() {
  console.log('Building the GIF and theme grid…');
  fs.mkdirSync(docs, { recursive: true });
  // 880px wide, 10 fps, 64 colours: about 5 MB, small enough for a README
  ff('-i', path.join(shots, 'walkthrough.webm'), '-vf',
    'fps=10,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
    path.join(docs, 'demo.gif'));
  const inputs = GRID_THEMES.flatMap(t => ['-i', path.join(shots, `${t}.png`)]);
  const scaled = GRID_THEMES.map((_, i) => `[${i}]scale=960:-1[s${i}]`).join(';');
  const tiles = GRID_THEMES.map((_, i) => `[s${i}]`).join('');
  ff(...inputs, '-filter_complex', `${scaled};${tiles}xstack=inputs=6:layout=0_0|w0_0|w0+w1_0|0_h0|w0_h0|w0+w1_h0`, path.join(docs, 'themes.png'));
  fs.copyFileSync(path.join(shots, 'light.png'), path.join(docs, 'screenshot.png'));
  for (const f of ['demo.gif', 'themes.png', 'screenshot.png']) {
    console.log(`  docs/${f}  ${(fs.statSync(path.join(docs, f)).size / 1e6).toFixed(1)} MB`);
  }
}

// ── Run ──

try {
  await waitForServer();
  browser = await chromium.launch();
  await capture();
  build();
  console.log('\nPreviews written to docs/. Have a look, then commit them.');
} finally {
  await browser?.close();
  stop();
  fs.rmSync(work, { recursive: true, force: true });
}
