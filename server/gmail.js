// ============================================================
//  Gmail: connect, then show what's waiting in your inbox.
//
//  Read-only and metadata-only (the gmail.metadata scope): LifeOS can see
//  who emails are from, their subjects, dates and labels, and the unread
//  counts. It can't read what emails say, and can't send, change or delete
//  anything. Nothing leaves this computer except the requests to Google.
//
//  Google only lets an app read Gmail once you've approved it, so each person
//  makes their own free Google Cloud OAuth client (type "Desktop app") and
//  pastes its Client ID and Client secret into the Connect Gmail dialog. (A
//  desktop app's "secret" isn't really secret; Google still asks for it.)
//  Login uses PKCE, like Spotify:
//
//    1. start() makes a one-off secret (code_verifier) and gives the
//       dashboard Google's approve page to open
//    2. Google sends the browser back to /gmail/callback?code=…&state=…
//    3. finish() swaps the code (plus the secret) for tokens, kept in
//       ~/.lifeos/gmail, readable only by you; never sent to the browser
//    4. sync() saves the inbox's unread count and the latest unread emails
//
//  Files, in ~/.lifeos/gmail/:
//    app.json      { clientId, clientSecret }
//    tokens.json   { accessToken, refreshToken, expiresAt (ms), scope, email }
//    inbox.json    { syncedAt, email, unread, unreadThreads, messages: [...] }
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DATA_DIR, writeJsonFile } = require('./paths');

const DIR = path.join(DATA_DIR, 'gmail');
const APP_FILE = path.join(DIR, 'app.json');
const TOKEN_FILE = path.join(DIR, 'tokens.json');
const INBOX_FILE = path.join(DIR, 'inbox.json');

const AUTHORIZE_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REVOKE_URL = 'https://oauth2.googleapis.com/revoke';
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';
const SCOPE = 'https://www.googleapis.com/auth/gmail.metadata';
const LATEST = 8;                        // how many unread emails to show
const STATE_TTL_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 20 * 1000;

// ── Files ───────────────────────────────────────────────────

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
const remove = (file) => { try { fs.unlinkSync(file); } catch { /* already gone */ } };

const readApp = () => readJson(APP_FILE);
const readTokens = () => readJson(TOKEN_FILE);
const readInbox = () => readJson(INBOX_FILE);

const notConnected = (message = 'Gmail isn\'t connected.') => Object.assign(new Error(message), { notConnected: true });

// ── Your Google OAuth client ────────────────────────────────

function saveApp({ clientId, clientSecret } = {}) {
  const id = String(clientId ?? '').trim();
  const secret = String(clientSecret ?? '').trim();
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) {
    throw new Error('The Client ID ends in .apps.googleusercontent.com. Copy it from your OAuth client in Google Cloud (APIs & Services → Credentials).');
  }
  if (secret.length < 10) throw new Error('Paste the Client secret too. It\'s on the same page as the Client ID.');
  const old = readApp();
  writeJsonFile(APP_FILE, { clientId: id, clientSecret: secret });
  // A different client can't use the old client's login
  if (old && old.clientId !== id) remove(TOKEN_FILE);
}

// What the dashboard may see: never the tokens or the secret
function status() {
  const app = readApp();
  const tokens = readTokens();
  const inbox = readInbox();
  return {
    hasApp: Boolean(app),
    clientId: app?.clientId ?? null,
    connected: Boolean(app && tokens?.refreshToken),
    email: tokens?.email ?? null,
    syncedAt: inbox?.syncedAt ?? null,
  };
}

// ── Connecting ──────────────────────────────────────────────

const pending = new Map(); // state → { verifier, redirect, expires }
const base64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Only send Google back to this computer. Desktop OAuth clients accept any
// port on 127.0.0.1, so nothing needs registering.
function callbackUrl(host) {
  const m = /^(localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/.exec(String(host ?? ''));
  if (!m) throw new Error('Open the dashboard on this computer to connect Gmail.');
  return `http://${m[1] === '[::1]' ? '[::1]' : '127.0.0.1'}:${m[2]}/gmail/callback`;
}

// The Google page that asks you to approve the dashboard
function start(host) {
  const app = readApp();
  if (!app) throw new Error('Add your Google OAuth client first.');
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
    scope: SCOPE,
    access_type: 'offline',            // a refresh token, so it stays connected
    prompt: 'consent',                 // ...every time you connect, not just the first
    state,
  });
  return { url: `${AUTHORIZE_URL}?${params}` };
}

// Google's errors, in words
async function googleError(res, doing) {
  const body = await res.json().catch(() => null);
  const reason = body?.error?.errors?.[0]?.reason || body?.error?.status || body?.error;
  const message = body?.error_description || body?.error?.message;
  if (res.status === 429 || reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded') {
    return new Error('Google says too many requests. LifeOS will try again in a few minutes.');
  }
  if (res.status === 403 && /accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(`${reason} ${message}`)) {
    return new Error('The Gmail API is turned off for your Google Cloud project. Turn it on under APIs & Services → Library → Gmail API, then try again.');
  }
  if (/invalid_client|unauthorized_client/.test(String(body?.error))) {
    return new Error('Google didn\'t recognise the Client ID or secret. Copy them again from Google Cloud (APIs & Services → Credentials).');
  }
  return new Error(`Google couldn't ${doing} (${res.status}${message ? `: ${message}` : ''}).`);
}

async function tokenRequest(params, doing, fetchImpl) {
  const app = readApp();
  if (!app) throw new Error('Add your Google OAuth client first.');
  const res = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: app.clientId, client_secret: app.clientSecret, ...params }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw Object.assign(await googleError(res, doing), { status: res.status });
  return res.json();
}

// Google sent you back: check it's the request we started, swap the code for tokens
async function finish({ code, state, error }, fetchImpl = fetch) {
  const known = pending.get(state);
  pending.delete(state);
  if (error) throw new Error(error === 'access_denied' ? 'You didn\'t approve LifeOS on Google, so Gmail isn\'t connected.' : `Google said: ${error}`);
  if (!known || known.expires < Date.now()) throw new Error('That link has expired. Go back to LifeOS and press Connect with Google again.');
  const t = await tokenRequest({
    grant_type: 'authorization_code',
    code: String(code ?? ''),
    redirect_uri: known.redirect,
    code_verifier: known.verifier,
  }, 'connect', fetchImpl);
  if (!String(t.scope ?? '').split(' ').includes(SCOPE)) {
    throw new Error('LifeOS needs to see your inbox\'s senders and subjects. Press Connect with Google again and tick the Gmail box.');
  }
  if (!t.refresh_token) throw new Error('Google didn\'t send a lasting login. Press Connect with Google again.');
  writeJsonFile(TOKEN_FILE, {
    accessToken: t.access_token,
    refreshToken: t.refresh_token,
    expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000,
    scope: t.scope,
    email: null,
  });
  // Whose inbox it is, for "Connected as …"
  try {
    const me = await get('/profile', fetchImpl);
    writeJsonFile(TOKEN_FILE, { ...readTokens(), email: me.emailAddress ?? null });
    return { email: me.emailAddress ?? null };
  } catch {
    return { email: null };
  }
}

// A working access token, refreshed if it's about to run out
async function accessToken(fetchImpl, { force = false } = {}) {
  const tokens = readTokens();
  if (!tokens?.refreshToken) throw notConnected();
  if (!force && tokens.expiresAt - 5 * 60 * 1000 > Date.now()) return tokens.accessToken;
  let t;
  try {
    t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refreshToken }, 'refresh the login', fetchImpl);
  } catch (err) {
    // Revoked (myaccount.google.com/permissions), or expired: a Google Cloud
    // app left in "Testing" has its logins expire after 7 days
    if (err.status === 400 || err.status === 401) {
      remove(TOKEN_FILE);
      throw notConnected('Google has signed LifeOS out of Gmail. Connect Gmail again. (If this happens every week, set your Google Cloud app to "In production"; see the Connect Gmail steps.)');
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

// GET from the Gmail API; a 401 gets one fresh token and one more try
async function get(pathname, fetchImpl, retried = false) {
  const token = await accessToken(fetchImpl, { force: retried });
  const res = await fetchImpl(`${API}${pathname}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401 && !retried) return get(pathname, fetchImpl, true);
  if (res.status === 401) { remove(TOKEN_FILE); throw notConnected('Google has signed LifeOS out of Gmail. Connect Gmail again.'); }
  if (!res.ok) throw await googleError(res, 'show your inbox');
  return res.json();
}

// ── Syncing ─────────────────────────────────────────────────

// "Sam Lee <sam@example.com>" → "Sam Lee"; a bare address stays as it is
function senderName(from) {
  const text = String(from ?? '').trim();
  const m = /^"?([^"<]+?)"?\s*<[^>]+>$/.exec(text);
  return (m ? m[1] : text.replace(/^<|>$/g, '')).trim() || 'Unknown sender';
}

// Just what the dashboard shows (no email bodies: the scope doesn't allow them)
function compactMessage(msg) {
  const header = (name) => (msg.payload?.headers ?? []).find(h => h.name?.toLowerCase() === name)?.value ?? '';
  const labels = msg.labelIds ?? [];
  return {
    id: msg.id,
    threadId: msg.threadId,
    from: senderName(header('from')),
    subject: header('subject').trim() || '(no subject)',
    at: msg.internalDate ? new Date(Number(msg.internalDate)).toISOString() : null,
    unread: labels.includes('UNREAD'),
    important: labels.includes('IMPORTANT'),
    starred: labels.includes('STARRED'),
  };
}

let syncing = null;

async function runSync(fetchImpl) {
  const headers = ['From', 'Subject'].map(h => `metadataHeaders=${h}`).join('&');
  const [inbox, list, profile] = await Promise.all([
    get('/labels/INBOX', fetchImpl),
    get(`/messages?labelIds=INBOX&labelIds=UNREAD&maxResults=${LATEST}`, fetchImpl),
    get('/profile', fetchImpl),
  ]);
  const messages = await Promise.all((list?.messages ?? []).map(m => get(`/messages/${encodeURIComponent(m.id)}?format=metadata&${headers}`, fetchImpl)));
  const data = {
    syncedAt: new Date().toISOString(),
    email: profile?.emailAddress ?? readTokens()?.email ?? null,
    unread: inbox?.messagesUnread ?? 0,
    unreadThreads: inbox?.threadsUnread ?? 0,
    messages: messages.map(compactMessage).sort((a, b) => String(b.at).localeCompare(String(a.at))),
  };
  writeJsonFile(INBOX_FILE, data);
  return { unread: data.unread };
}

// One sync at a time; extra requests wait for the same run
function sync(fetchImpl = fetch) {
  if (!syncing) {
    syncing = runSync(fetchImpl)
      .catch(err => {
        throw err.name === 'TimeoutError' || (err.name === 'TypeError' && !err.notConnected)
          ? new Error('Couldn\'t reach Gmail. Check your connection.')
          : err;
      })
      .finally(() => { syncing = null; });
  }
  return syncing;
}

const readData = () => readInbox();

// Forget the login and the saved inbox, and tell Google to cancel the
// login too (best effort). forgetAll also forgets the OAuth client.
async function disconnect(fetchImpl = fetch) {
  const tokens = readTokens();
  remove(TOKEN_FILE);
  remove(INBOX_FILE);
  if (tokens?.refreshToken) {
    try {
      await fetchImpl(REVOKE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: tokens.refreshToken }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch { /* it's forgotten here either way */ }
  }
}

async function forgetAll(fetchImpl = fetch) {
  await disconnect(fetchImpl);
  remove(APP_FILE);
}

module.exports = {
  APP_FILE, TOKEN_FILE, INBOX_FILE, SCOPE,
  saveApp, status, start, finish, sync, readData, disconnect, forgetAll,
  callbackUrl, compactMessage, senderName,
};
