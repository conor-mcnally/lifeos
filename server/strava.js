// ============================================================
//  Strava: connect with OAuth, then sync your activities.
//
//  Strava only lets an app read your data if you've approved it, and new
//  API apps can only be approved by the person who made them ("single
//  player mode"). So each person makes their own free Strava API app
//  (strava.com/settings/api) and pastes its Client ID and Secret into the
//  Connect Strava dialog. Then:
//
//    1. start() gives the dashboard Strava's approve page to open, with a
//       one-off `state` so only that request can finish the connection
//    2. Strava sends the browser back to /strava/callback?code=…&state=…
//    3. finish() swaps the code for tokens (kept in ~/.lifeos/strava,
//       readable only by you; never sent to the browser)
//    4. sync() fetches this year's activities (and the last 8 weeks, early
//       in January) into activities.json, refreshing the 6-hour token first
//
//  Files, in ~/.lifeos/strava/:
//    app.json          { clientId, clientSecret }
//    tokens.json       { accessToken, refreshToken, expiresAt, scope, athlete }
//    activities.json   { syncedAt, since, athlete, activities: [...] }
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DATA_DIR, writeJsonFile } = require('./paths');

const DIR = path.join(DATA_DIR, 'strava');
const APP_FILE = path.join(DIR, 'app.json');
const TOKEN_FILE = path.join(DIR, 'tokens.json');
const ACTIVITIES_FILE = path.join(DIR, 'activities.json');

const AUTHORIZE_URL = 'https://www.strava.com/oauth/authorize';
const TOKEN_URL = 'https://www.strava.com/oauth/token';
const API = 'https://www.strava.com/api/v3';
const SCOPE = 'read,activity:read_all';  // your activities, including private ones
const PER_PAGE = 200;
const MAX_PAGES = 10;                    // 2,000 activities is plenty for one year
const STATE_TTL_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 20 * 1000;

// ── Files ───────────────────────────────────────────────────

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
const remove = (file) => { try { fs.unlinkSync(file); } catch { /* already gone */ } };

const readApp = () => readJson(APP_FILE);
const readTokens = () => readJson(TOKEN_FILE);
const readActivities = () => readJson(ACTIVITIES_FILE);

// ── Your Strava API app ─────────────────────────────────────

function saveApp(clientId, clientSecret) {
  const id = String(clientId ?? '').trim();
  const secret = String(clientSecret ?? '').trim();
  if (!/^\d{1,12}$/.test(id)) throw new Error('The Client ID is a number, like 123456. Copy it from strava.com/settings/api.');
  if (!/^[A-Za-z0-9]{20,100}$/.test(secret)) throw new Error('That doesn\'t look like a Client Secret. On strava.com/settings/api, click "show" next to it, then copy it.');
  const old = readApp();
  writeJsonFile(APP_FILE, { clientId: id, clientSecret: secret });
  // A different app can't use the old app's login
  if (old && old.clientId !== id) { remove(TOKEN_FILE); }
}

// What the dashboard may see: never the secret or tokens
function status() {
  const app = readApp();
  const tokens = readTokens();
  const data = readActivities();
  return {
    hasApp: Boolean(app),
    clientId: app?.clientId ?? null,
    connected: Boolean(app && tokens?.refreshToken),
    athlete: tokens?.athlete ?? null,
    syncedAt: data?.syncedAt ?? null,
  };
}

// ── Connecting ──────────────────────────────────────────────

const pending = new Map(); // state → { redirect, expires }

// Only send Strava back to this computer
function callbackUrl(host) {
  const m = /^(?:localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/.exec(String(host ?? ''));
  if (!m) throw new Error('Open the dashboard on this computer to connect Strava.');
  // "localhost" is what you set as the app's Authorization Callback Domain
  return `http://localhost:${m[1]}/strava/callback`;
}

// The Strava page that asks you to approve the dashboard
function start(host) {
  const app = readApp();
  if (!app) throw new Error('Add your Strava app\'s Client ID and Secret first.');
  for (const [s, p] of pending) if (p.expires < Date.now()) pending.delete(s);
  const state = crypto.randomBytes(16).toString('hex');
  const redirect = callbackUrl(host);
  pending.set(state, { expires: Date.now() + STATE_TTL_MS });
  const params = new URLSearchParams({
    client_id: app.clientId,
    redirect_uri: redirect,
    response_type: 'code',
    approval_prompt: 'auto',
    scope: SCOPE,
    state,
  });
  return { url: `${AUTHORIZE_URL}?${params}` };
}

// Strava's error, in words: bad Client ID / Secret are the usual ones
async function stravaError(res, doing) {
  const body = await res.json().catch(() => null);
  const fields = (body?.errors ?? []).map(e => `${e.resource}.${e.field}`);
  if (fields.some(f => /client_secret/.test(f))) return new Error('Strava didn\'t accept the Client Secret. Copy it again from strava.com/settings/api.');
  if (fields.some(f => /client_id/.test(f))) return new Error('Strava didn\'t recognise the Client ID. Copy it again from strava.com/settings/api.');
  if (res.status === 429) return new Error('Strava says too many requests. Try again in 15 minutes.');
  return new Error(`Strava couldn't ${doing} (${res.status}${body?.message ? `: ${body.message}` : ''}).`);
}

async function tokenRequest(params, doing, fetchImpl) {
  const app = readApp();
  if (!app) throw new Error('Add your Strava app\'s Client ID and Secret first.');
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, ...params }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw Object.assign(await stravaError(res, doing), { status: res.status });
  return res.json();
}

const athleteName = (a) => (a ? [a.firstname, a.lastname].filter(Boolean).join(' ') || a.username || null : null);

// Strava sent you back: check it's the request we started, swap the code for tokens
async function finish({ code, state, scope, error }, fetchImpl = fetch) {
  const known = pending.get(state);
  pending.delete(state);
  if (error) throw new Error(error === 'access_denied' ? 'You didn\'t approve LifeOS on Strava, so it isn\'t connected.' : `Strava said: ${error}`);
  if (!known || known.expires < Date.now()) throw new Error('That link has expired. Go back to LifeOS and press Connect with Strava again.');
  if (!/activity:read/.test(String(scope ?? ''))) {
    throw new Error('LifeOS needs to see your activities. Press Connect with Strava again and leave "View data about your activities" ticked.');
  }
  const t = await tokenRequest({ code: String(code ?? ''), grant_type: 'authorization_code' }, 'connect', fetchImpl);
  const tokens = {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: t.expires_at,
    scope: String(scope),
    athlete: t.athlete ? { id: t.athlete.id, name: athleteName(t.athlete) } : null,
  };
  writeJsonFile(TOKEN_FILE, tokens);
  return tokens.athlete;
}

// A working access token, refreshed if it's about to run out. Strava
// replaces the refresh token each time, so the new one is saved straight away.
async function accessToken(fetchImpl) {
  const tokens = readTokens();
  if (!tokens?.refreshToken) throw Object.assign(new Error('Strava isn\'t connected.'), { notConnected: true });
  if (tokens.expiresAt * 1000 - 5 * 60 * 1000 > Date.now()) return tokens.accessToken;
  let t;
  try {
    t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken }, 'refresh the login', fetchImpl);
  } catch (err) {
    // Revoked on Strava (or the app was deleted): it has to be connected again
    if (err.status === 400 || err.status === 401) {
      remove(TOKEN_FILE);
      throw Object.assign(new Error('Strava has signed LifeOS out. Connect Strava again.'), { notConnected: true });
    }
    throw err;
  }
  writeJsonFile(TOKEN_FILE, { ...tokens, accessToken: t.access_token, refreshToken: t.refresh_token, expiresAt: t.expires_at });
  return t.access_token;
}

// ── Syncing ─────────────────────────────────────────────────

const pad = n => String(n).padStart(2, '0');
const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// The first day to fetch: 1 January, or 8 weeks back if that's earlier
// (so the weekly chart and habit history still work in January)
function syncSince(now = new Date()) {
  const jan1 = new Date(now.getFullYear(), 0, 1);
  const eightWeeks = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7 * 8 - 7);
  return dateKey(jan1 < eightWeeks ? jan1 : eightWeeks);
}

// Just what the dashboard uses. `date` is the day where it happened
// (start_date_local is local time written with a Z).
function compact(a) {
  return {
    id: a.id,
    name: a.name || 'Activity',
    sport: a.sport_type || a.type || 'Workout',
    date: String(a.start_date_local || a.start_date || '').slice(0, 10),
    start: String(a.start_date_local || a.start_date || '').slice(0, 19),
    distance: Math.round(a.distance || 0),           // metres
    movingTime: Math.round(a.moving_time || 0),      // seconds
    elevation: Math.round(a.total_elevation_gain || 0),
    ...(a.average_heartrate ? { avgHr: Math.round(a.average_heartrate) } : {}),
  };
}

let syncing = null;

async function runSync(fetchImpl, now) {
  const token = await accessToken(fetchImpl);
  const since = syncSince(now);
  const [y, m, d] = since.split('-').map(Number);
  // A day early: activities are filtered by their local date afterwards
  const after = Math.floor(new Date(y, m - 1, d - 1).getTime() / 1000);

  const activities = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await fetchImpl(`${API}/athlete/activities?after=${after}&per_page=${PER_PAGE}&page=${page}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 401) {
      remove(TOKEN_FILE);
      throw Object.assign(new Error('Strava has signed LifeOS out. Connect Strava again.'), { notConnected: true });
    }
    if (!res.ok) throw await stravaError(res, 'send your activities');
    const batch = await res.json();
    if (!Array.isArray(batch)) throw new Error('Strava sent something unexpected.');
    activities.push(...batch.map(compact));
    if (batch.length < PER_PAGE) break;
  }

  const data = {
    syncedAt: new Date().toISOString(),
    since,
    athlete: readTokens()?.athlete ?? null,
    activities: activities.filter(a => a.date >= since).sort((a, b) => b.start.localeCompare(a.start)),
  };
  writeJsonFile(ACTIVITIES_FILE, data);
  return { count: data.activities.length };
}

// One sync at a time; extra requests wait for the same run
function sync(fetchImpl = fetch, now = new Date()) {
  if (!syncing) {
    syncing = runSync(fetchImpl, now)
      .catch(err => {
        throw err.name === 'TimeoutError' || (err.name === 'TypeError' && !err.notConnected)
          ? new Error('Couldn\'t reach Strava. Check your connection.')
          : err;
      })
      .finally(() => { syncing = null; });
  }
  return syncing;
}

// Forget the login and synced activities (and tell Strava, if we can).
// The Client ID and Secret stay, so connecting again is one click.
async function disconnect(fetchImpl = fetch) {
  const tokens = readTokens();
  if (tokens?.accessToken) {
    await fetchImpl('https://www.strava.com/oauth/deauthorize', {
      method: 'POST',
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => { /* offline: it's forgotten here anyway */ });
  }
  remove(TOKEN_FILE);
  remove(ACTIVITIES_FILE);
}

// Also forget the Client ID and Secret
async function forgetApp(fetchImpl = fetch) {
  await disconnect(fetchImpl);
  remove(APP_FILE);
}

module.exports = {
  ACTIVITIES_FILE, APP_FILE, TOKEN_FILE,
  saveApp, status, start, finish, sync, disconnect, forgetApp, readActivities,
  callbackUrl, compact, syncSince,
};
