// ============================================================
//  Spotify: connect, then keep a log of what you play.
//
//  Spotify only lets an app read your listening if you've approved it, and
//  personal apps can only serve their owner (plus up to five people they add)
//  and only while the owner has Premium. So each person makes their own free
//  Spotify app (developer.spotify.com/dashboard) and pastes its Client ID into
//  the Connect Spotify dialog. No Client Secret: this uses PKCE, where a
//  one-off secret made here proves the login was started here.
//
//    1. start() makes the one-off secret (code_verifier) and gives the
//       dashboard Spotify's approve page to open
//    2. Spotify sends the browser back to /spotify/callback?code=…&state=…
//    3. finish() swaps the code (plus the secret) for tokens, kept in
//       ~/.lifeos/spotify, readable only by you; never sent to the browser
//    4. sync() adds your recent plays to plays.json and refreshes your top
//       artists and tracks. Spotify only shares your last 50 plays, so the
//       log only fills in while LifeOS is running (every 15 minutes is plenty:
//       50 songs is about three hours).
//
//  Files, in ~/.lifeos/spotify/:
//    app.json      { clientId }
//    tokens.json   { accessToken, refreshToken, expiresAt (ms), scope, user }
//    plays.json    { syncedAt, plays: [{ at, id, name, artists, album, image, ms, url }] }  newest first
//    top.json      { syncedAt, artists: [...], tracks: [...] }  Spotify's own, last ~4 weeks
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DATA_DIR, writeJsonFile } = require('./paths');

const DIR = path.join(DATA_DIR, 'spotify');
const APP_FILE = path.join(DIR, 'app.json');
const TOKEN_FILE = path.join(DIR, 'tokens.json');
const PLAYS_FILE = path.join(DIR, 'plays.json');
const TOP_FILE = path.join(DIR, 'top.json');

const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';
const SCOPES = ['user-read-recently-played', 'user-top-read', 'user-read-currently-playing'];
const KEEP_DAYS = 400;                   // a year of history, and a bit
const STATE_TTL_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 20 * 1000;

// ── Files ───────────────────────────────────────────────────

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
const remove = (file) => { try { fs.unlinkSync(file); } catch { /* already gone */ } };

const readApp = () => readJson(APP_FILE);
const readTokens = () => readJson(TOKEN_FILE);
const readPlays = () => readJson(PLAYS_FILE);
const readTop = () => readJson(TOP_FILE);

const notConnected = (message = 'Spotify isn\'t connected.') => Object.assign(new Error(message), { notConnected: true });

// ── Your Spotify app ────────────────────────────────────────

function saveApp(clientId) {
  const id = String(clientId ?? '').trim();
  if (!/^[0-9a-f]{32}$/i.test(id)) throw new Error('The Client ID is 32 letters and numbers. Copy it from your app\'s page on developer.spotify.com/dashboard.');
  const old = readApp();
  writeJsonFile(APP_FILE, { clientId: id });
  // A different app can't use the old app's login
  if (old && old.clientId !== id) remove(TOKEN_FILE);
}

// What the dashboard may see: never the tokens
function status() {
  const app = readApp();
  const tokens = readTokens();
  const plays = readPlays();
  return {
    hasApp: Boolean(app),
    clientId: app?.clientId ?? null,
    connected: Boolean(app && tokens?.refreshToken),
    user: tokens?.user ?? null,
    syncedAt: plays?.syncedAt ?? null,
  };
}

// ── Connecting ──────────────────────────────────────────────

const pending = new Map(); // state → { verifier, redirect, expires }
const base64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Only send Spotify back to this computer. Spotify doesn't allow
// "localhost", only the address itself, and with PKCE any port is fine as
// long as the path matches the one registered.
function callbackUrl(host) {
  const m = /^(localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/.exec(String(host ?? ''));
  if (!m) throw new Error('Open the dashboard on this computer to connect Spotify.');
  return `http://${m[1] === '[::1]' ? '[::1]' : '127.0.0.1'}:${m[2]}/spotify/callback`;
}

// The Spotify page that asks you to approve the dashboard
function start(host) {
  const app = readApp();
  if (!app) throw new Error('Add your Spotify app\'s Client ID first.');
  for (const [s, p] of pending) if (p.expires < Date.now()) pending.delete(s);
  const state = crypto.randomBytes(16).toString('hex');
  const verifier = base64url(crypto.randomBytes(48));
  const redirect = callbackUrl(host);
  pending.set(state, { verifier, redirect, expires: Date.now() + STATE_TTL_MS });
  const params = new URLSearchParams({
    client_id: app.clientId,
    response_type: 'code',
    redirect_uri: redirect,
    code_challenge_method: 'S256',
    code_challenge: base64url(crypto.createHash('sha256').update(verifier).digest()),
    scope: SCOPES.join(' '),
    state,
  });
  return { url: `${AUTHORIZE_URL}?${params}` };
}

// Spotify's errors, in words
async function spotifyError(res, doing) {
  const body = await res.json().catch(() => null);
  const code = body?.error?.reason || body?.error_description || body?.error?.message || body?.error;
  if (res.status === 429) {
    if (body?.error?.reason === 'QUOTA_EXCEEDED' || /quota/i.test(String(code))) return new Error('Spotify says LifeOS has used up its requests for now. It will try again later.');
    const wait = Number(res.headers?.get?.('retry-after'));
    return new Error(`Spotify says too many requests. Try again ${wait > 0 && wait < 3600 ? `in ${Math.ceil(wait / 60)} minute${wait > 60 ? 's' : ''}` : 'later'}.`);
  }
  if (res.status === 403) {
    return new Error('Spotify refused. Its personal apps only work while the app\'s owner has Premium, and only for people added under User Management on the app\'s page.');
  }
  if (/invalid_client/.test(String(body?.error))) return new Error('Spotify didn\'t recognise the Client ID. Copy it again from developer.spotify.com/dashboard.');
  return new Error(`Spotify couldn't ${doing} (${res.status}${typeof code === 'string' ? `: ${code}` : ''}).`);
}

async function tokenRequest(params, doing, fetchImpl) {
  const app = readApp();
  if (!app) throw new Error('Add your Spotify app\'s Client ID first.');
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: app.clientId, ...params }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw Object.assign(await spotifyError(res, doing), { status: res.status });
  return res.json();
}

// The middle-sized picture: Spotify lists them largest first
const imageOf = (images, near = 64) => {
  const list = (images ?? []).filter(i => i?.url);
  if (!list.length) return null;
  return list.reduce((best, i) => (Math.abs((i.width ?? near) - near) < Math.abs((best.width ?? near) - near) ? i : best)).url;
};

// Spotify sent you back: check it's the request we started, swap the code for tokens
async function finish({ code, state, error }, fetchImpl = fetch) {
  const known = pending.get(state);
  pending.delete(state);
  if (error) throw new Error(error === 'access_denied' ? 'You didn\'t approve LifeOS on Spotify, so it isn\'t connected.' : `Spotify said: ${error}`);
  if (!known || known.expires < Date.now()) throw new Error('That link has expired. Go back to LifeOS and press Connect with Spotify again.');
  const t = await tokenRequest({
    grant_type: 'authorization_code',
    code: String(code ?? ''),
    redirect_uri: known.redirect,
    code_verifier: known.verifier,
  }, 'connect', fetchImpl);
  const granted = String(t.scope ?? '').split(' ');
  const missing = SCOPES.filter(s => !granted.includes(s));
  if (missing.length) throw new Error('LifeOS needs to see what you\'ve played. Press Connect with Spotify again and agree to everything it asks.');
  const tokens = {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000,
    scope: t.scope,
    user: null,
  };
  writeJsonFile(TOKEN_FILE, tokens);
  // Whose account it is, for "Connected as …"
  try {
    const me = await get('/me', fetchImpl);
    tokens.user = { id: me.id, name: me.display_name || me.id, image: imageOf(me.images, 64) };
    writeJsonFile(TOKEN_FILE, { ...readTokens(), user: tokens.user });
  } catch { /* the name is a nicety */ }
  return tokens.user;
}

// A working access token, refreshed if it's about to run out. Spotify may
// send a new refresh token; if it doesn't, the old one keeps working.
async function accessToken(fetchImpl, { force = false } = {}) {
  const tokens = readTokens();
  if (!tokens?.refreshToken) throw notConnected();
  if (!force && tokens.expiresAt - 5 * 60 * 1000 > Date.now()) return tokens.accessToken;
  let t;
  try {
    t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken }, 'refresh the login', fetchImpl);
  } catch (err) {
    // Revoked (spotify.com/account/apps), expired, or the app was deleted
    if (err.status === 400 || err.status === 401) {
      remove(TOKEN_FILE);
      throw notConnected('Spotify has signed LifeOS out. Connect Spotify again.');
    }
    throw err;
  }
  writeJsonFile(TOKEN_FILE, {
    ...tokens,
    accessToken: t.access_token,
    refreshToken: t.refresh_token || tokens.refreshToken,
    expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000,
  });
  return t.access_token;
}

// GET from the Web API; a 401 gets one fresh token and one more try.
// Returns null for 204 (nothing to say, e.g. nothing playing).
async function get(pathname, fetchImpl, retried = false) {
  const token = await accessToken(fetchImpl, { force: retried });
  const res = await fetchImpl(`${API}${pathname}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401 && !retried) return get(pathname, fetchImpl, true);
  if (res.status === 401) { remove(TOKEN_FILE); throw notConnected('Spotify has signed LifeOS out. Connect Spotify again.'); }
  if (res.status === 204) return null;
  if (!res.ok) throw await spotifyError(res, 'send your listening');
  return res.json();
}

// ── Syncing ─────────────────────────────────────────────────

const urlOf = (thing) => thing?.external_urls?.spotify ?? null;

// Just what the dashboard uses
function compactPlay(item) {
  const t = item.track ?? {};
  return {
    at: item.played_at,                              // when it finished (ISO, UTC)
    id: t.id ?? null,
    name: t.name || 'Unknown track',
    artists: (t.artists ?? []).map(a => a.name).filter(Boolean),
    album: t.album?.name ?? null,
    image: imageOf(t.album?.images, 64),
    ms: Math.max(0, Math.round(t.duration_ms || 0)),
    url: urlOf(t),
  };
}

const compactArtist = (a) => ({ name: a.name, image: imageOf(a.images, 160), url: urlOf(a) });
const compactTrack = (t) => ({
  name: t.name, artists: (t.artists ?? []).map(a => a.name), image: imageOf(t.album?.images, 64), url: urlOf(t), ms: t.duration_ms || 0,
});

// New plays added to the log (a play is its time + track), oldest dropped
function mergePlays(existing, incoming, now = new Date()) {
  const key = (p) => `${p.at}|${p.id ?? p.name}`;
  const byKey = new Map((existing ?? []).map(p => [key(p), p]));
  for (const p of incoming) if (p.at) byKey.set(key(p), p);
  const cutoff = new Date(now.getTime() - KEEP_DAYS * 864e5).toISOString();
  return [...byKey.values()].filter(p => p.at >= cutoff).sort((a, b) => b.at.localeCompare(a.at));
}

let syncing = null;

async function runSync(fetchImpl, now) {
  const recent = await get('/me/player/recently-played?limit=50', fetchImpl);
  const incoming = (recent?.items ?? []).filter(i => i?.track && i.played_at).map(compactPlay);
  const before = readPlays()?.plays ?? [];
  const plays = mergePlays(before, incoming, now);
  writeJsonFile(PLAYS_FILE, { syncedAt: new Date().toISOString(), plays });

  // Spotify's own top lists (last ~4 weeks): handy before the log has filled in
  const [artists, tracks] = await Promise.all([
    get('/me/top/artists?time_range=short_term&limit=10', fetchImpl),
    get('/me/top/tracks?time_range=short_term&limit=10', fetchImpl),
  ]);
  writeJsonFile(TOP_FILE, {
    syncedAt: new Date().toISOString(),
    artists: (artists?.items ?? []).map(compactArtist),
    tracks: (tracks?.items ?? []).map(compactTrack),
  });
  return { added: plays.length - before.length, plays: plays.length };
}

// One sync at a time; extra requests wait for the same run
function sync(fetchImpl = fetch, now = new Date()) {
  if (!syncing) {
    syncing = runSync(fetchImpl, now)
      .catch(err => {
        throw err.name === 'TimeoutError' || (err.name === 'TypeError' && !err.notConnected)
          ? new Error('Couldn\'t reach Spotify. Check your connection.')
          : err;
      })
      .finally(() => { syncing = null; });
  }
  return syncing;
}

// What's playing right now: { playing, name, artists, image, url, progressMs, durationMs } or { playing: false }
async function nowPlaying(fetchImpl = fetch) {
  const now = await get('/me/player/currently-playing', fetchImpl);
  const item = now?.item;
  if (!item || now.currently_playing_type !== 'track') return { playing: false };
  return {
    playing: Boolean(now.is_playing),
    name: item.name,
    artists: (item.artists ?? []).map(a => a.name),
    image: imageOf(item.album?.images, 64),
    url: urlOf(item),
    progressMs: now.progress_ms ?? 0,
    durationMs: item.duration_ms ?? 0,
  };
}

// The synced files together, for the dashboard
function readData() {
  const plays = readPlays();
  const top = readTop();
  if (!plays && !top) return null;
  return { syncedAt: plays?.syncedAt ?? null, plays: plays?.plays ?? [], top: top ?? { artists: [], tracks: [] } };
}

// Forget the login and Spotify's top lists. Your listening log stays: Spotify
// can't send it again (only the last 50 plays), so it's only deleted with
// forgetAll. Spotify has no "sign out" call; to remove LifeOS's access
// completely, remove it at spotify.com/account/apps.
function disconnect() {
  remove(TOKEN_FILE);
  remove(TOP_FILE);
}

// Also forget the Client ID and the listening log
function forgetAll() {
  disconnect();
  remove(PLAYS_FILE);
  remove(APP_FILE);
}

module.exports = {
  APP_FILE, TOKEN_FILE, PLAYS_FILE, TOP_FILE, SCOPES,
  saveApp, status, start, finish, sync, nowPlaying, readData, disconnect, forgetAll,
  callbackUrl, compactPlay, mergePlays,
};
