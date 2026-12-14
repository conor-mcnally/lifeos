// The dashboard's local routes, added to Vite's dev server by the plugin in
// vite.config.mjs (also used by `npm run preview`).
//
//   GET  /garmin.json      the file written by the Garmin sync (garmin/garmin.json).
//                          It lives outside public/ so a sync doesn't reload the page.
//   GET  /garmin/history   every day synced so far (garmin/history.json), oldest first
//   GET  /garmin/status    is Garmin support installed / logged in, and as whom
//   POST /garmin/setup     install Garmin support (Python venv + library)
//   POST /garmin/login     { email, password } → ok | needs_mfa (+ loginId) | error
//   POST /garmin/mfa       { loginId, code }   → ok | error
//   POST /garmin/logout    forget the saved Garmin login
//   POST /garmin/sync      run garmin/sync.py once and wait for it
//
//   GET  /state                    your dashboard data (~/.lifeos/data.json)
//   POST /state                    { version, savedAt, data } save it (then back up if due)
//   GET  /backup/status            backup settings and the latest backups
//   POST /backup/settings          { folder?, frequency?, keep? }
//   POST /backup/now               back up straight away
//   GET  /backup/file?name=…       one backup's contents (for restoring)
//
//   GET  /calendar/status              connected calendars (names and colours only)
//   GET  /calendar/events?day=…&days=N events from that day for N days (1–42), every chosen calendar
//   POST /calendar/apple               { email, password } connect iCloud
//   POST /calendar/apple/disconnect
//   POST /calendar/links               { url } add a Google / iCal link
//   POST /calendar/links/remove        { id }
//   POST /calendar/select              { id, selected } show / hide a calendar
//   (logic in server/calendar.js)
//
//   GET  /strava/status                is there an app / login, and whose
//   GET  /strava/activities            the synced activities (strava/activities.json)
//   POST /strava/app                   { clientId, clientSecret } your Strava API app
//   POST /strava/start                 → { url } Strava's approve page
//   GET  /strava/callback?code&state   where Strava sends the browser back
//   POST /strava/sync                  fetch this year's activities
//   POST /strava/disconnect            { forgetApp? } forget the login (and the app)
//   (logic in server/strava.js)
//
//   GET  /spotify/status               is there an app / login, and whose
//   GET  /spotify/data                 your listening log and Spotify's top lists
//   GET  /spotify/now                  what's playing right now (asks Spotify)
//   POST /spotify/app                  { clientId } your Spotify app
//   POST /spotify/start                → { url } Spotify's approve page
//   GET  /spotify/callback?code&state  where Spotify sends the browser back
//   POST /spotify/sync                 add recent plays to the log
//   POST /spotify/disconnect           { forgetAll? } forget the login (and the app and log)
//   (logic in server/spotify.js)
//
//   GET  /mail/status                  services set up, and the accounts (no tokens)
//   GET  /mail/data                    every account's unread count and latest unread emails
//   POST /mail/app                     { provider, clientId, clientSecret? } your app for a service
//   POST /mail/start                   { provider, label } → { url } the service's approve page
//   GET  /mail/callback?code&state     where the service sends the browser back
//   POST /mail/sync                    check every inbox
//   POST /mail/rename                  { id, label }
//   POST /mail/remove                  { id } remove an account
//   POST /mail/forget                  { provider } forget a service's app (and its accounts)
//   (logic in server/mail/)
//
//   GET  /streaks/duolingo?username=…  Duolingo streak (public profile)
//   GET  /streaks/chess?username=…     days in a row with a finished Chess.com game
//   (add &fresh=1 to skip the 10-minute cache; logic in server/streaks.js)
//
// Everything only answers requests from this computer: the dev server is
// reachable from other devices on the network, and this is personal data.
// Passwords and codes are passed to the Python script on stdin and are never
// stored or logged.
const fs = require('fs');
const crypto = require('crypto');
const calendar = require('./calendar');
const state = require('./state');
const backups = require('./backups');
const streaks = require('./streaks');
const strava = require('./strava');
const spotify = require('./spotify');
const mail = require('./mail');
const garmin = require('./garmin'); // paths, Python, install: per macOS / Windows / Linux

const { GARMIN_FILE, TOKEN_FILE, runScript } = garmin;

const LOCAL = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

// ── Helpers ────────────────────────────────────────────────

// Local requests only; POSTs also need a custom header, which other websites
// can't send to this server from your browser.
function guard(req, res) {
  if (!LOCAL.has(req.socket.remoteAddress)) {
    res.status(403).json({ error: 'This is only available on this computer' });
    return false;
  }
  if (req.method !== 'GET' && req.get('X-Requested-With') !== 'lifeos') {
    res.status(400).json({ error: 'Bad request' });
    return false;
  }
  return true;
}

function readJsonBody(req, limit = 10 * 1024) {
  return new Promise((resolve, reject) => {
    let body = '';
    let tooLarge = false;
    // Keep reading past the limit (without storing it) so the error reply still gets sent
    req.on('data', chunk => {
      if (body.length + chunk.length > limit) tooLarge = true;
      else body += chunk;
    });
    req.on('end', () => {
      if (tooLarge) return reject(new Error('Request too large'));
      try { resolve(body ? JSON.parse(body) : {}); } catch { reject(new Error('Invalid JSON')); }
    });
    req.on('error', reject);
  });
}

// The last line of the script's output, parsed as JSON
function lastJson(stdout) {
  const line = stdout.trim().split(/\r?\n/).pop();
  try { return JSON.parse(line); } catch { return null; }
}

// The script's error message, without its per-endpoint warnings ("  ! …")
const errorText = (stderr, fallback) =>
  stderr.split(/\r?\n/).filter(l => l.trim() && !l.startsWith('  !')).join(' ').trim() || fallback;

// ── Sync (one at a time; extra requests wait for the same run) ──

let syncing = null;
function runSync() {
  if (!syncing) {
    syncing = runScript([], null).finally(() => { syncing = null; });
  }
  return syncing;
}

// ── Logins waiting for an MFA code ──────────────────────────
// Garmin's half-finished login holds session cookies, so it stays here in
// memory (never sent to the browser) and expires after 10 minutes.

const pendingLogins = new Map();
const MFA_TTL_MS = 10 * 60 * 1000;
const MFA_MAX_TRIES = 5;

function rememberLogin(state) {
  for (const [id, p] of pendingLogins) if (p.expires < Date.now()) pendingLogins.delete(id);
  const id = crypto.randomBytes(16).toString('hex');
  pendingLogins.set(id, { state, expires: Date.now() + MFA_TTL_MS, tries: 0 });
  return id;
}

// The page shown in the browser after Strava's approve page
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const callbackPage = (title, text) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)} · LifeOS</title>
<style>body{font:16px/1.5 system-ui,sans-serif;background:#f5f5f4;color:#1c1917;display:grid;place-items:center;min-height:100vh;margin:0}
main{background:#fff;border:1px solid #e7e5e4;border-radius:12px;padding:28px 32px;max-width:420px}h1{font-size:18px;margin:0 0 8px}p{margin:0;color:#57534e}</style>
</head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(text)}</p></main></body></html>`;

// ── Routes ─────────────────────────────────────────────────

// Run a calendar action and reply with its result, or its error message
async function reply(res, fn) {
  try {
    res.set('Cache-Control', 'no-store').json(await fn());
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

module.exports = function (app) {
  // Back up when the server starts, if one's due
  try { backups.backup(); } catch (err) { console.error('Backup failed:', err.message); }

  // ── Your data ─────────────────────────────────────────────
  app.get('/state', (req, res) => {
    if (!guard(req, res)) return;
    const saved = state.readState();
    res.set('Cache-Control', 'no-store');
    if (!saved) return res.status(404).json({ error: 'Nothing saved yet' });
    res.json(saved);
  });

  app.post('/state', async (req, res) => {
    if (!guard(req, res)) return;
    let body;
    try { body = await readJsonBody(req, 50 * 1024 * 1024); } catch (err) { return res.status(400).json({ error: err.message }); }
    try {
      const saved = state.writeState(body);
      res.json({ ok: true, savedAt: saved.savedAt });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
    try { backups.backup(); } catch (err) { console.error('Backup failed:', err.message); }
  });

  // ── Backups ───────────────────────────────────────────────
  app.get('/backup/status', (req, res) => {
    if (guard(req, res)) reply(res, () => backups.status());
  });

  app.post('/backup/settings', (req, res) => {
    if (guard(req, res)) reply(res, async () => { backups.saveConfig(await readJsonBody(req)); return backups.status(); });
  });

  app.post('/backup/now', (req, res) => {
    if (!guard(req, res)) return;
    try {
      res.json({ ...backups.backup({ force: true }), status: backups.status() });
    } catch (err) {
      res.status(500).json({ error: `Backup failed: ${err.message}`, status: backups.status() });
    }
  });

  app.get('/backup/file', (req, res) => {
    if (!guard(req, res)) return;
    try {
      res.set('Cache-Control', 'no-store').type('application/json').send(backups.readBackup(req.query.name));
    } catch (err) {
      res.status(404).json({ error: err.message });
    }
  });

  // ── Calendars ─────────────────────────────────────────────
  app.get('/calendar/status', (req, res) => {
    if (guard(req, res)) reply(res, () => calendar.status());
  });

  app.get('/calendar/events', (req, res) => {
    if (!guard(req, res)) return;
    const day = String(req.query.day || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return res.status(400).json({ error: 'Bad day' });
    const days = Math.min(42, Math.max(1, Number(req.query.days) || 1));
    reply(res, () => calendar.eventsFor(day, { days, fresh: req.query.fresh === '1' }));
  });

  app.post('/calendar/apple', async (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      return calendar.connectApple(body.email, body.password);
    });
  });

  app.post('/calendar/apple/disconnect', (req, res) => {
    if (guard(req, res)) reply(res, () => calendar.disconnectApple());
  });

  app.post('/calendar/links', (req, res) => {
    if (guard(req, res)) reply(res, async () => calendar.addLink((await readJsonBody(req)).url));
  });

  app.post('/calendar/links/remove', (req, res) => {
    if (guard(req, res)) reply(res, async () => calendar.removeLink((await readJsonBody(req)).id));
  });

  app.post('/calendar/select', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      return calendar.setSelected(String(body.id), body.selected);
    });
  });

  // ── Streaks from Duolingo and Chess.com ────────────────────
  app.get('/streaks/:service', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, () => streaks.streakFor(req.params.service, req.query.username, { fresh: req.query.fresh === '1' }));
  });

  // ── Strava ────────────────────────────────────────────────
  app.get('/strava/status', (req, res) => {
    if (guard(req, res)) reply(res, () => strava.status());
  });

  app.get('/strava/activities', (req, res) => {
    if (!guard(req, res)) return;
    const data = strava.readActivities();
    if (!data) return res.status(404).json({ error: 'Strava has not synced yet' });
    res.set('Cache-Control', 'no-store').json(data);
  });

  app.post('/strava/app', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      strava.saveApp(body.clientId, body.clientSecret);
      return strava.status();
    });
  });

  app.post('/strava/start', (req, res) => {
    if (guard(req, res)) reply(res, () => strava.start(req.get('host')));
  });

  // The browser lands here from Strava (a plain page, not the dashboard)
  app.get('/strava/callback', async (req, res) => {
    if (!guard(req, res)) return;
    const page = (title, text) => res.set('Cache-Control', 'no-store').type('html').send(callbackPage(title, text));
    try {
      const athlete = await strava.finish(req.query);
      try { await strava.sync(); } catch { /* the dashboard will try again */ }
      page('Strava connected', `${athlete?.name ? `Connected as ${athlete.name}. ` : ''}You can close this tab and go back to LifeOS.`);
    } catch (err) {
      res.status(400);
      page('Strava isn\u2019t connected', err.message);
    }
  });

  app.post('/strava/sync', async (req, res) => {
    if (!guard(req, res)) return;
    try {
      res.json({ ok: true, ...(await strava.sync()) });
    } catch (err) {
      res.status(err.notConnected ? 409 : 502).json({ error: err.message, notConnected: Boolean(err.notConnected) });
    }
  });

  app.post('/strava/disconnect', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      await (body.forgetApp ? strava.forgetApp() : strava.disconnect());
      return strava.status();
    });
  });

  // ── Spotify ───────────────────────────────────────────────
  app.get('/spotify/status', (req, res) => {
    if (guard(req, res)) reply(res, () => spotify.status());
  });

  app.get('/spotify/data', (req, res) => {
    if (!guard(req, res)) return;
    const data = spotify.readData();
    if (!data) return res.status(404).json({ error: 'Spotify has not synced yet' });
    res.set('Cache-Control', 'no-store').json(data);
  });

  app.get('/spotify/now', async (req, res) => {
    if (!guard(req, res)) return;
    try {
      res.set('Cache-Control', 'no-store').json(await spotify.nowPlaying());
    } catch (err) {
      res.status(err.notConnected ? 409 : 502).json({ error: err.message, notConnected: Boolean(err.notConnected) });
    }
  });

  app.post('/spotify/app', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      spotify.saveApp((await readJsonBody(req)).clientId);
      return spotify.status();
    });
  });

  app.post('/spotify/start', (req, res) => {
    if (guard(req, res)) reply(res, () => spotify.start(req.get('host')));
  });

  // The browser lands here from Spotify (a plain page, not the dashboard)
  app.get('/spotify/callback', async (req, res) => {
    if (!guard(req, res)) return;
    const page = (title, text) => res.set('Cache-Control', 'no-store').type('html').send(callbackPage(title, text));
    try {
      const user = await spotify.finish(req.query);
      try { await spotify.sync(); } catch { /* the dashboard will try again */ }
      page('Spotify connected', `${user?.name ? `Connected as ${user.name}. ` : ''}You can close this tab and go back to LifeOS.`);
    } catch (err) {
      res.status(400);
      page('Spotify isn\u2019t connected', err.message);
    }
  });

  app.post('/spotify/sync', async (req, res) => {
    if (!guard(req, res)) return;
    try {
      res.json({ ok: true, ...(await spotify.sync()) });
    } catch (err) {
      res.status(err.notConnected ? 409 : 502).json({ error: err.message, notConnected: Boolean(err.notConnected) });
    }
  });

  app.post('/spotify/disconnect', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      if (body.forgetAll) spotify.forgetAll(); else spotify.disconnect();
      return spotify.status();
    });
  });

  // ── Mail ──────────────────────────────────────────────────
  app.get('/mail/status', (req, res) => {
    if (guard(req, res)) reply(res, () => mail.status());
  });

  app.get('/mail/data', (req, res) => {
    if (guard(req, res)) res.set('Cache-Control', 'no-store').json(mail.readData());
  });

  app.post('/mail/app', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      mail.saveApp(body.provider, body);
      return mail.status();
    });
  });

  app.post('/mail/start', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      return mail.start(body.provider, body.label, req.get('host'));
    });
  });

  // The browser lands here from Google or Microsoft (a plain page, not the dashboard)
  app.get('/mail/callback', async (req, res) => {
    if (!guard(req, res)) return;
    const page = (title, text) => res.set('Cache-Control', 'no-store').type('html').send(callbackPage(title, text));
    try {
      const account = await mail.finish(req.query);
      try { await mail.sync(); } catch { /* the dashboard will try again */ }
      page('Inbox connected', `${account.email ? `${account.label}: ${account.email} is connected. ` : ''}You can close this tab and go back to LifeOS.`);
    } catch (err) {
      res.status(400);
      page('Inbox not connected', err.message);
    }
  });

  app.post('/mail/sync', async (req, res) => {
    if (!guard(req, res)) return;
    try {
      res.json({ ok: true, accounts: await mail.sync() });
    } catch (err) {
      res.status(502).json({ error: err.message });
    }
  });

  app.post('/mail/rename', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      const body = await readJsonBody(req);
      mail.rename(String(body.id ?? ''), body.label);
      return mail.status();
    });
  });

  app.post('/mail/remove', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      await mail.removeAccount(String((await readJsonBody(req)).id ?? ''));
      return mail.status();
    });
  });

  app.post('/mail/forget', (req, res) => {
    if (!guard(req, res)) return;
    reply(res, async () => {
      await mail.forgetApp(String((await readJsonBody(req)).provider ?? ''));
      return mail.status();
    });
  });

  // ── Garmin ────────────────────────────────────────────────
  app.get('/garmin.json', (req, res) => {
    if (!guard(req, res)) return;
    fs.readFile(GARMIN_FILE, (err, contents) => {
      if (err) return res.status(404).json({ error: 'Garmin has not synced yet' });
      res.set('Cache-Control', 'no-store').type('application/json').send(contents);
    });
  });

  app.get('/garmin/history', (req, res) => {
    if (!guard(req, res)) return;
    fs.readFile(garmin.HISTORY_FILE, 'utf8', (err, text) => {
      let days = {};
      try { days = err ? {} : JSON.parse(text).days || {}; } catch { /* unreadable: treat as empty */ }
      res.set('Cache-Control', 'no-store').json({ days: Object.values(days).sort((a, b) => a.date.localeCompare(b.date)) });
    });
  });

  app.get('/garmin/status', (req, res) => {
    if (!guard(req, res)) return;
    let account = null;
    try { account = JSON.parse(fs.readFileSync(GARMIN_FILE, 'utf8')).account || null; } catch { /* not synced yet */ }
    res.set('Cache-Control', 'no-store').json({
      installed: garmin.isInstalled(),
      installing: garmin.isInstalling(),
      connected: garmin.isConnected(),
      account,
      platform: garmin.PLATFORM,          // 'mac' | 'windows' | 'linux'
      tokenLocation: garmin.TOKEN_LABEL,  // e.g. ~/.garminconnect or %USERPROFILE%\.garminconnect
    });
  });

  app.post('/garmin/setup', async (req, res) => {
    if (!guard(req, res)) return;
    try {
      await garmin.install();
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post('/garmin/login', async (req, res) => {
    if (!guard(req, res)) return;
    if (!garmin.isInstalled()) return res.status(409).json({ error: 'Install Garmin support first.' });
    let body;
    try { body = await readJsonBody(req); } catch (err) { return res.status(400).json({ error: err.message }); }
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    if (!email || !password) return res.status(400).json({ error: 'Enter your Garmin email and password.' });

    const { stdout, stderr } = await runScript(['login', '--json'], { email, password });
    const result = lastJson(stdout);
    if (!result) return res.status(502).json({ error: errorText(stderr, 'Login failed') });
    if (result.status === 'needs_mfa') return res.json({ status: 'needs_mfa', loginId: rememberLogin(result.state) });
    if (result.status === 'ok') return res.json({ status: 'ok', name: result.name });
    res.status(401).json({ error: result.error });
  });

  app.post('/garmin/mfa', async (req, res) => {
    if (!guard(req, res)) return;
    let body;
    try { body = await readJsonBody(req); } catch (err) { return res.status(400).json({ error: err.message }); }
    const pending = pendingLogins.get(body.loginId);
    if (!pending || pending.expires < Date.now()) {
      pendingLogins.delete(body.loginId);
      return res.status(410).json({ error: 'That login has expired. Start again.', expired: true });
    }
    const code = String(body.code || '').trim();
    if (!/^\d{4,8}$/.test(code)) return res.status(400).json({ error: 'Enter the code Garmin sent you.' });

    pending.tries += 1;
    const { stdout, stderr } = await runScript(['resume', '--json'], { state: pending.state, code });
    const result = lastJson(stdout);
    if (result && result.status === 'ok') {
      pendingLogins.delete(body.loginId);
      return res.json({ status: 'ok', name: result.name });
    }
    if (pending.tries >= MFA_MAX_TRIES) {
      pendingLogins.delete(body.loginId);
      return res.status(429).json({ error: 'Too many wrong codes. Start again.', expired: true });
    }
    res.status(401).json({ error: (result && result.error) || errorText(stderr, "That code didn't work. Try again.") });
  });

  app.post('/garmin/logout', (req, res) => {
    if (!guard(req, res)) return;
    // Disconnect forgets the login and today's data; your history stays
    for (const file of [TOKEN_FILE, GARMIN_FILE]) {
      try { fs.unlinkSync(file); } catch { /* already gone */ }
    }
    res.json({ ok: true });
  });

  app.post('/garmin/sync', async (req, res) => {
    if (!guard(req, res)) return;
    if (!garmin.isInstalled()) return res.status(409).json({ error: 'Garmin support isn\'t installed.', notInstalled: true });
    if (!garmin.isConnected()) return res.status(409).json({ error: 'Garmin isn\'t connected.', notConnected: true });
    const { code, stdout, stderr } = await runSync();
    if (code !== 0) return res.status(502).json({ error: errorText(stderr, 'Sync failed') });
    res.json({ ok: true, message: stdout.trim() });
  });
};
