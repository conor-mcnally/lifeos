// ============================================================
//  Mail: your inboxes at a glance, from more than one account and service.
//
//  Read-only and without email bodies: who emails are from, their subjects
//  and dates, and unread counts. Nothing is sent anywhere but the services
//  themselves, and it all stays on this computer.
//
//  Services ("providers") are in this folder: gmail.js and outlook.js. Each
//  says how to log in (OAuth with PKCE, the person's own app or client, a
//  127.0.0.1 redirect) and how to read the inbox. This file does the rest:
//
//    accounts    any number, each with a label (Personal, Work…), its own
//                login and its own saved inbox
//    connect     start(provider, label) → the service's approve page;
//                finish() when it sends the browser back to /mail/callback.
//                Connecting the same address again just refreshes its login.
//    sync        checks every account; one failing doesn't stop the others
//
//  Files, in ~/.lifeos/mail/ (readable only by you):
//    apps/<provider>.json      your app / client for that service
//    accounts.json             [{ id, provider, label, email, addedAt }]
//    <account id>/tokens.json  { accessToken, refreshToken, expiresAt, scope }
//    <account id>/inbox.json   { syncedAt, unread, messages: [{ id, from, subject, at, important, link }] }
// ============================================================
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { DATA_DIR, writeJsonFile } = require('../paths');

const PROVIDERS = { gmail: require('./gmail'), outlook: require('./outlook') };

const DIR = path.join(DATA_DIR, 'mail');
const ACCOUNTS_FILE = path.join(DIR, 'accounts.json');
const appFile = (provider) => path.join(DIR, 'apps', `${provider}.json`);
const tokenFile = (id) => path.join(DIR, id, 'tokens.json');
const inboxFile = (id) => path.join(DIR, id, 'inbox.json');

const STATE_TTL_MS = 15 * 60 * 1000;
const TIMEOUT_MS = 20 * 1000;
const MAX_LABEL = 24;

// ── Files ───────────────────────────────────────────────────

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
const remove = (file) => { try { fs.unlinkSync(file); } catch { /* already gone */ } };

const readAccounts = () => (Array.isArray(readJson(ACCOUNTS_FILE)) ? readJson(ACCOUNTS_FILE) : []);
const writeAccounts = (list) => writeJsonFile(ACCOUNTS_FILE, list);
const readApp = (provider) => readJson(appFile(provider));

function providerOf(id) {
  const p = PROVIDERS[id];
  if (!p) throw new Error('LifeOS can\'t connect that mail service yet.');
  return p;
}
const cleanLabel = (label) => String(label ?? '').trim().slice(0, MAX_LABEL) || 'Inbox';

const notConnected = (message) => Object.assign(new Error(message), { notConnected: true });

// ── Your apps (one per service) ─────────────────────────────

function saveApp(providerId, fields) {
  const provider = providerOf(providerId);
  const app = provider.checkApp(fields);
  const old = readApp(providerId);
  writeJsonFile(appFile(providerId), app);
  // A different app can't use the old app's logins
  if (old && old.clientId !== app.clientId) {
    for (const a of readAccounts().filter(x => x.provider === providerId)) remove(tokenFile(a.id));
  }
}

// What the dashboard may see: never tokens or secrets
function status() {
  const providers = Object.fromEntries(Object.values(PROVIDERS).map(p => [p.id, { name: p.name, hasApp: Boolean(readApp(p.id)), clientId: readApp(p.id)?.clientId ?? null }]));
  const accounts = readAccounts().map(a => ({
    id: a.id, provider: a.provider, label: a.label, email: a.email,
    connected: Boolean(readJson(tokenFile(a.id))?.refreshToken),
    syncedAt: readJson(inboxFile(a.id))?.syncedAt ?? null,
  }));
  return { providers, accounts };
}

// ── Connecting ──────────────────────────────────────────────

const pending = new Map(); // state → { provider, label, verifier, redirect, expires }
const base64url = (buf) => buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

// Only send the service back to this computer, by its address (127.0.0.1)
function callbackUrl(host) {
  const m = /^(localhost|127\.0\.0\.1|\[::1\]):(\d{1,5})$/.exec(String(host ?? ''));
  if (!m) throw new Error('Open the dashboard on this computer to connect your mail.');
  return `http://127.0.0.1:${m[2]}/mail/callback`;
}

// The service's page that asks you to approve LifeOS
function start(providerId, label, host) {
  const provider = providerOf(providerId);
  const app = readApp(providerId);
  if (!app) throw new Error(`Set up your ${provider.name} app first.`);
  for (const [s, p] of pending) if (p.expires < Date.now()) pending.delete(s);
  const state = crypto.randomBytes(16).toString('hex');
  const verifier = base64url(crypto.randomBytes(48));
  const redirect = callbackUrl(host);
  pending.set(state, { provider: providerId, label: cleanLabel(label), verifier, redirect, expires: Date.now() + STATE_TTL_MS });
  const params = new URLSearchParams({
    client_id: app.clientId,
    response_type: 'code',
    redirect_uri: redirect,
    code_challenge_method: 'S256',
    code_challenge: base64url(crypto.createHash('sha256').update(verifier).digest()),
    scope: provider.scope,
    state,
    ...provider.authorizeExtras,
  });
  return { url: `${provider.authorizeUrl}?${params}` };
}

async function serviceError(provider, res, doing) {
  const body = await res.json().catch(() => null);
  const text = provider.errorText(res.status, body);
  const detail = body?.error_description || body?.error?.message;
  return new Error(text ?? `${provider.name} couldn't ${doing} (${res.status}${detail ? `: ${detail}` : ''}).`);
}

async function tokenRequest(provider, params, doing, fetchImpl) {
  const app = readApp(provider.id);
  if (!app) throw new Error(`Set up your ${provider.name} app first.`);
  const res = await fetchImpl(provider.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...provider.tokenParams(app), ...params }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw Object.assign(await serviceError(provider, res, doing), { status: res.status });
  return res.json();
}

const tokensFrom = (t, old = {}) => ({
  accessToken: t.access_token,
  refreshToken: t.refresh_token || old.refreshToken,
  expiresAt: Date.now() + (t.expires_in ?? 3600) * 1000,
  scope: t.scope ?? old.scope,
});

// The service sent you back: check it's a request we started, swap the code
// for tokens, find out whose inbox it is, and add (or refresh) the account
async function finish({ code, state, error, error_description: description }, fetchImpl = fetch) {
  const known = pending.get(state);
  pending.delete(state);
  if (error) {
    if (error === 'access_denied' && !/admin/i.test(description ?? '')) throw new Error('You didn\'t approve LifeOS, so that inbox isn\'t connected.');
    const provider = PROVIDERS[known?.provider];
    throw new Error(provider?.errorText(400, { error, error_description: description }) ?? `The service said: ${description || error}`);
  }
  if (!known || known.expires < Date.now()) throw new Error('That link has expired. Go back to LifeOS and connect again.');
  const provider = providerOf(known.provider);
  const t = await tokenRequest(provider, {
    grant_type: 'authorization_code',
    code: String(code ?? ''),
    redirect_uri: known.redirect,
    code_verifier: known.verifier,
  }, 'connect', fetchImpl);
  if (!provider.hasScope(t.scope)) throw new Error('LifeOS needs to see your inbox\'s senders and subjects. Connect again and allow everything it asks.');
  if (!t.refresh_token) throw new Error(`${provider.name} didn't send a lasting login. Connect again.`);
  const tokens = tokensFrom(t);

  // Whose inbox: asked with the new token before it's saved anywhere
  const email = await provider.email((p) => apiGet(provider, p, fetchImpl, tokens.accessToken)).catch(() => null);
  const accounts = readAccounts();
  const same = accounts.find(a => a.provider === provider.id && email && a.email === email);
  const account = same
    ? { ...same, label: known.label || same.label }
    : { id: crypto.randomBytes(6).toString('hex'), provider: provider.id, label: known.label, email, addedAt: new Date().toISOString() };
  writeJsonFile(tokenFile(account.id), tokens);
  writeAccounts(same ? accounts.map(a => (a.id === same.id ? account : a)) : [...accounts, account]);
  return account;
}

// ── Reading ─────────────────────────────────────────────────

async function apiGet(provider, pathname, fetchImpl, token) {
  const res = await fetchImpl(`${provider.api}${pathname}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (res.status === 401) throw Object.assign(new Error('unauthorised'), { unauthorised: true });
  if (!res.ok) throw await serviceError(provider, res, 'show your inbox');
  return res.json();
}

// A working access token for an account, refreshed if it's about to run out
async function accessToken(account, provider, fetchImpl, force = false) {
  const tokens = readJson(tokenFile(account.id));
  if (!tokens?.refreshToken) throw notConnected(`${account.label} (${provider.name}) isn't connected.`);
  if (!force && tokens.expiresAt - 5 * 60 * 1000 > Date.now()) return tokens.accessToken;
  let t;
  try {
    t = await tokenRequest(provider, { grant_type: 'refresh_token', refresh_token: tokens.refreshToken }, 'refresh the login', fetchImpl);
  } catch (err) {
    if (err.status === 400 || err.status === 401) {
      remove(tokenFile(account.id));
      throw notConnected(`${provider.name} signed LifeOS out of ${account.label}. Connect it again.${provider.signedOutHint ? ` ${provider.signedOutHint}` : ''}`);
    }
    throw err;
  }
  writeJsonFile(tokenFile(account.id), tokensFrom(t, tokens));
  return t.access_token;
}

// GET for an account; a 401 gets one fresh token and one more try
function getterFor(account, provider, fetchImpl) {
  return async function get(pathname) {
    try {
      return await apiGet(provider, pathname, fetchImpl, await accessToken(account, provider, fetchImpl));
    } catch (err) {
      if (!err.unauthorised) throw err;
      try {
        return await apiGet(provider, pathname, fetchImpl, await accessToken(account, provider, fetchImpl, true));
      } catch (again) {
        if (!again.unauthorised) throw again;
        remove(tokenFile(account.id));
        throw notConnected(`${provider.name} signed LifeOS out of ${account.label}. Connect it again.`);
      }
    }
  };
}

async function syncAccount(account, fetchImpl) {
  const provider = providerOf(account.provider);
  const { unread, messages } = await provider.inbox(getterFor(account, provider, fetchImpl));
  const inbox = {
    syncedAt: new Date().toISOString(),
    unread,
    messages: messages
      .map(m => ({ id: m.id, from: m.from, subject: m.subject, at: m.at, important: Boolean(m.important), link: provider.link(account.email, m) }))
      .sort((a, b) => String(b.at).localeCompare(String(a.at))),
  };
  writeJsonFile(inboxFile(account.id), inbox);
  return inbox;
}

let syncing = null;

// Check every connected account. Each one's problem is reported with it,
// so one signed-out inbox doesn't hide the others.
function sync(fetchImpl = fetch) {
  if (!syncing) {
    syncing = (async () => {
      const results = {};
      for (const account of readAccounts()) {
        try {
          const inbox = await syncAccount(account, fetchImpl);
          results[account.id] = { ok: true, unread: inbox.unread };
        } catch (err) {
          const offline = err.name === 'TimeoutError' || (err.name === 'TypeError' && !err.notConnected);
          results[account.id] = { ok: false, notConnected: Boolean(err.notConnected), error: offline ? 'Couldn\'t reach the mail service. Check your connection.' : err.message };
        }
      }
      return results;
    })().finally(() => { syncing = null; });
  }
  return syncing;
}

// Every account with its saved inbox, for the dashboard
function readData() {
  return {
    accounts: readAccounts().map(a => {
      const inbox = readJson(inboxFile(a.id));
      return {
        id: a.id, provider: a.provider, label: a.label, email: a.email,
        connected: Boolean(readJson(tokenFile(a.id))?.refreshToken),
        syncedAt: inbox?.syncedAt ?? null,
        unread: inbox?.unread ?? null,
        messages: inbox?.messages ?? [],
      };
    }),
  };
}

// ── Changing and removing ───────────────────────────────────

function rename(id, label) {
  const accounts = readAccounts();
  if (!accounts.some(a => a.id === id)) throw new Error('That account isn\'t connected.');
  writeAccounts(accounts.map(a => (a.id === id ? { ...a, label: cleanLabel(label) } : a)));
}

// Remove an account: forget its login and inbox here, and cancel the login
// with the service where it allows (Google does; for Microsoft, remove it at
// account.microsoft.com → Privacy → Apps and services)
async function removeAccount(id, fetchImpl = fetch) {
  const account = readAccounts().find(a => a.id === id);
  if (!account) return;
  const tokens = readJson(tokenFile(id));
  writeAccounts(readAccounts().filter(a => a.id !== id));
  fs.rmSync(path.join(DIR, id), { recursive: true, force: true });
  const provider = PROVIDERS[account.provider];
  if (provider?.revokeUrl && tokens?.refreshToken) {
    try {
      await fetchImpl(provider.revokeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ token: tokens.refreshToken }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch { /* it's forgotten here either way */ }
  }
}

// Forget a service's app (and so every account using it)
async function forgetApp(providerId, fetchImpl = fetch) {
  providerOf(providerId);
  for (const a of readAccounts().filter(x => x.provider === providerId)) await removeAccount(a.id, fetchImpl);
  remove(appFile(providerId));
}

module.exports = {
  PROVIDERS, ACCOUNTS_FILE, appFile, tokenFile, inboxFile,
  saveApp, status, start, finish, sync, readData, rename, removeAccount, forgetApp, callbackUrl,
};
