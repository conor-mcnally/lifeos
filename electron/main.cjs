// ============================================================
//  LifeOS desktop app (Electron)
//
//  Runs the same local server as `npm start` (your data file, backups,
//  Garmin, calendars), serves the built dashboard from it, and opens a
//  window onto it. Data lives in ~/.lifeos, shared with the browser
//  version, so nothing moves when you switch.
//
//  Updates: on launch (and every 6 hours) it asks GitHub for the latest
//  release. If it's newer, it downloads it in the background and the
//  dashboard offers "Restart to update" (see electron/updater.cjs).
// ============================================================
const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, shell, Menu } = require('electron');
const express = require('express');
const addRoutes = require('../server/routes.js');
const garmin = require('../server/garmin.js');
const { contentPolicy, guard, isWebUrl, refusal } = require('../server/security.js');
const { latestUpdate } = require('./updates.cjs');
const { cleanUp: cleanUpUpdates, createUpdater } = require('./updater.cjs');

const ROOT = path.join(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const ICON = path.join(ROOT, 'icon', 'icon.png');
const PREFERRED_PORT = 47321;   // fixed, so the browser-side cache keeps the same address
const SMOKE_TEST = process.env.LIFEOS_SMOKE_TEST === '1'; // load, report, quit (used to check builds)

// ── Update check ────────────────────────────────────────────

let update = null; // { version, url, install, download } when a newer release exists
const updater = createUpdater({ packaged: app.isPackaged, quit: () => app.quit() });

async function checkForUpdate() {
  const found = await latestUpdate(app.getVersion());
  if (found !== undefined) update = found; // undefined = couldn't tell (offline): keep what we had
  if (update) updater.prepare(update);
}

// ── The local server ────────────────────────────────────────

function startServer() {
  const server = express();
  // The dashboard's files too: only for this computer, under its own address
  const policy = contentPolicy(fs.readFileSync(path.join(DIST, 'index.html'), 'utf8'));
  server.use((req, res, next) => {
    const no = refusal(req, { fromOtherSites: true }); // a link here is fine; the routes below are stricter
    if (no) return res.status(no.status).json({ error: no.error });
    res.set('Content-Security-Policy', policy);
    next();
  });
  // What the dashboard asks the desktop app (version, update banner)
  server.get('/app/info', (req, res) => {
    if (!guard(req, res)) return;
    res.set('Cache-Control', 'no-store').json({
      desktop: true,
      version: app.getVersion(),
      platform: process.platform,
      update: update && { version: update.version, url: update.url, download: update.download?.url ?? update.url },
      updateState: update ? updater.state : null, // { stage, progress, error, reason }
    });
  });
  // Restart to update / try the download again
  server.post('/app/update/install', (req, res) => {
    if (!guard(req, res)) return;
    updater.install().then(() => res.json({ ok: true }), err => res.status(409).json({ error: err.message }));
  });
  server.post('/app/update/retry', (req, res) => {
    if (!guard(req, res)) return;
    if (update) updater.retry(update);
    res.json({ ok: true });
  });
  addRoutes(server);
  server.use(express.static(DIST, { index: 'index.html' }));
  server.use((req, res) => res.sendFile(path.join(DIST, 'index.html'))); // anything else: the app

  const listen = (port) => new Promise((resolve, reject) => {
    // Express 5 calls this when listening fails too, with the error
    const s = server.listen(port, '127.0.0.1', (err) => (err ? reject(err) : resolve(s.address().port)));
  });
  // The usual port, or any free one if something else has it
  return listen(PREFERRED_PORT).catch(() => listen(0));
}

// ── The window ──────────────────────────────────────────────

// All the dashboard needs: the weather's "use my location", the focus timer's
// notification, copying a redirect address, and Ambient mode's screen lock.
// Electron would otherwise allow everything, camera and microphone included.
const ALLOWED = new Set(['geolocation', 'notifications', 'clipboard-sanitized-write', 'screen-wake-lock', 'fullscreen']);

function limitPermissions(session, url) {
  const { origin } = new URL(url);
  const ours = (from) => { try { return new URL(from).origin === origin; } catch { return false; } };
  session.setPermissionRequestHandler((contents, permission, done, details) => done(ALLOWED.has(permission) && ours(details.requestingUrl)));
  session.setPermissionCheckHandler((contents, permission, from) => ALLOWED.has(permission) && ours(from));
}

function openWindow(url) {
  const win = new BrowserWindow({
    width: 1440,
    height: 940,
    minWidth: 900,
    minHeight: 600,
    title: 'LifeOS',
    show: !SMOKE_TEST,
    backgroundColor: '#f5f5f4',
    autoHideMenuBar: true,
    ...(app.isPackaged ? {} : { icon: ICON }), // Windows/Linux taskbar when run from the repo
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  });

  limitPermissions(win.webContents.session, url);

  // Links to other sites open in your normal browser, not in the app. Only
  // web addresses: a file dropped on the window must not be opened or run.
  const openOutside = (target) => { if (isWebUrl(target)) shell.openExternal(target); };
  win.webContents.setWindowOpenHandler(({ url: target }) => { openOutside(target); return { action: 'deny' }; });
  const stayHere = (event, target) => {
    if (!target.startsWith(url)) { event.preventDefault(); openOutside(target); }
  };
  win.webContents.on('will-navigate', stayHere);
  win.webContents.on('will-redirect', stayHere);
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());

  if (SMOKE_TEST) {
    win.webContents.once('did-finish-load', async () => {
      await new Promise(r => setTimeout(r, 1500));
      const titles = await win.webContents.executeJavaScript(
        "[...document.querySelectorAll('section h2 > span:first-child')].map(s => s.textContent).join(' | ')");
      console.log(`SMOKE OK ${url} :: ${titles}`);
      app.quit();
    });
    win.webContents.once('did-fail-load', (e, code, desc) => { console.log(`SMOKE FAIL ${desc}`); app.exit(1); });
  }

  win.loadURL(url);
  return win;
}

// ── Starting up ─────────────────────────────────────────────

if (!app.requestSingleInstanceLock()) {
  app.quit(); // already open: the first copy brings itself forward
} else {
  let mainWindow = null;
  app.on('second-instance', () => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus(); }
  });

  app.whenReady().then(async () => {
    if (process.platform === 'darwin') {
      Menu.setApplicationMenu(Menu.buildFromTemplate([
        { role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
      ]));
    }
    // The installed app gets its icon from the build; run from the repo, show it too
    if (!app.isPackaged && process.platform === 'darwin') app.dock.setIcon(ICON);
    const port = await startServer();
    const url = `http://127.0.0.1:${port}/`;
    mainWindow = openWindow(url);
    if (!SMOKE_TEST) {
      cleanUpUpdates();
      checkForUpdate();
      setInterval(checkForUpdate, 6 * 60 * 60 * 1000);
    }
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) mainWindow = openWindow(url); });
  });

  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
  // Don't leave a Garmin sync running after the app has gone: it would hold
  // files open and stop the installer from updating the app
  app.on('will-quit', () => garmin.stopAll());
}

