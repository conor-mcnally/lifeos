// @vitest-environment node
// Mail: setting up each service's app, connecting a personal Gmail and a
// work Outlook, syncing both (one failing doesn't stop the other), token
// refresh, renaming and removing. Google and Microsoft are a fake `fetch`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-mail-'));
process.env.LIFEOS_DIR = dir;
const require = createRequire(import.meta.url);
const mail = require('./index.js');
const { senderName } = require('./gmail.js');

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const GOOGLE_ID = '123456789012-abcdefg.apps.googleusercontent.com';
const SECRET = 'GOCSPX-not-really-secret';
const MS_ID = '1a2b3c4d-1111-2222-3333-444455556666';
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const gmailMessage = (id, from, subject, ms, labels = ['INBOX', 'UNREAD']) => ({
  id, threadId: `t${id}`, labelIds: labels, internalDate: String(ms),
  payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: subject }] },
});

// A fake Google and Microsoft; `state` changes how they answer
const state = { googleExpired: false, outlookDown: false };
const calls = [];
async function fake(u, opts = {}) {
  const body = opts.body ? Object.fromEntries(opts.body) : null;
  const auth = opts.headers?.Authorization;
  calls.push([u, body, auth]);
  // Google
  if (u === 'https://oauth2.googleapis.com/token') {
    expect(body.client_secret).toBe(SECRET);
    if (body.grant_type === 'authorization_code') return json({ access_token: 'GA1', refresh_token: 'GR1', expires_in: 3600, scope: 'https://www.googleapis.com/auth/gmail.metadata' });
    return json({ access_token: 'GA2', expires_in: 3600 });
  }
  if (u.endsWith('/revoke')) return json({});
  if (u.startsWith('https://gmail.googleapis.com')) {
    if (state.googleExpired && auth === 'Bearer GA1') return json({}, 401);
    if (u.endsWith('/profile')) return json({ emailAddress: 'alex@gmail.com' });
    if (u.endsWith('/labels/INBOX')) return json({ messagesUnread: 14 });
    if (u.includes('/messages?')) return json({ messages: [{ id: '1' }, { id: '2' }] });
    if (u.includes('/messages/1?')) return json(gmailMessage('1', 'Tesco <no-reply@tesco.com>', 'Your order is on its way', 1765800000000));
    if (u.includes('/messages/2?')) return json(gmailMessage('2', '"Sam Lee" <sam@example.com>', 'Saturday?', 1765900000000, ['INBOX', 'UNREAD', 'IMPORTANT']));
  }
  // Microsoft
  if (u === 'https://login.microsoftonline.com/common/oauth2/v2.0/token') {
    expect(body.client_secret).toBeUndefined(); // a public client: no secret
    expect(body.scope).toContain('Mail.ReadBasic');
    return json({ access_token: 'MA1', refresh_token: 'MR1', expires_in: 3600, scope: 'https://graph.microsoft.com/Mail.ReadBasic https://graph.microsoft.com/User.Read' });
  }
  if (u.startsWith('https://graph.microsoft.com')) {
    if (state.outlookDown) return json({ error: { code: 'ServiceUnavailable', message: 'Down for maintenance' } }, 503);
    if (u === 'https://graph.microsoft.com/v1.0/me') return json({ mail: 'alex@work.example', userPrincipalName: 'alex@work.example' });
    if (u.includes('/mailFolders/inbox?')) return json({ unreadItemCount: 3 });
    if (u.includes('/mailFolders/inbox/messages?')) {
      expect(u).toContain('isRead%20eq%20false');
      return json({ value: [{ id: 'm1', conversationId: 'c1', subject: 'Q1 planning', receivedDateTime: '2026-12-15T09:00:00Z', importance: 'high', webLink: 'https://outlook.office.com/m1', from: { emailAddress: { name: 'Priya', address: 'priya@work.example' } } }] });
    }
  }
  throw new Error(`unexpected ${u}`);
}

const approve = async (provider, label) => {
  const { url } = mail.start(provider, label, '127.0.0.1:47321');
  const params = new URL(url).searchParams;
  return { params, account: await mail.finish({ code: 'CODE', state: params.get('state') }, fake) };
};

test('each service\'s app is checked; status never shows secrets', () => {
  expect(() => mail.saveApp('gmail', { clientId: 'nope', clientSecret: SECRET })).toThrow(/apps.googleusercontent.com/);
  expect(() => mail.saveApp('gmail', { clientId: GOOGLE_ID })).toThrow(/secret/);
  expect(() => mail.saveApp('outlook', { clientId: 'nope' })).toThrow(/client\) ID/);
  expect(() => mail.saveApp('yahoo', {})).toThrow(/can't connect/);
  mail.saveApp('gmail', { clientId: GOOGLE_ID, clientSecret: SECRET });
  mail.saveApp('outlook', { clientId: MS_ID });
  expect(fs.statSync(mail.appFile('gmail')).mode & 0o777).toBe(0o600);
  const s = mail.status();
  expect(s.providers.gmail).toEqual({ name: 'Gmail', hasApp: true, clientId: GOOGLE_ID });
  expect(s.providers.outlook.hasApp).toBe(true);
  expect(JSON.stringify(s)).not.toContain(SECRET);
  expect(s.accounts).toEqual([]);
  expect(mail.callbackUrl('localhost:3000')).toBe('http://127.0.0.1:3000/mail/callback');
  expect(() => mail.callbackUrl('evil.example:80')).toThrow();
});

test('connect a personal Gmail and a work Outlook; sync both', async () => {
  await expect(mail.finish({ code: 'c', state: 'nope' })).rejects.toThrow(/expired/);

  const g = await approve('gmail', 'Personal');
  expect(g.params.get('scope')).toBe('https://www.googleapis.com/auth/gmail.metadata');
  expect(g.params.get('access_type')).toBe('offline');
  expect(g.params.get('code_challenge_method')).toBe('S256');
  expect(g.params.get('redirect_uri')).toBe('http://127.0.0.1:47321/mail/callback');
  expect(g.account).toMatchObject({ provider: 'gmail', label: 'Personal', email: 'alex@gmail.com' });

  const o = await approve('outlook', 'Work');
  expect(o.params.get('scope')).toBe('offline_access User.Read Mail.ReadBasic');
  expect(o.account).toMatchObject({ provider: 'outlook', label: 'Work', email: 'alex@work.example' });

  // Connecting the same address again refreshes it rather than adding another
  await approve('gmail', 'Home');
  expect(mail.status().accounts.map(a => [a.provider, a.label, a.connected])).toEqual([['gmail', 'Home', true], ['outlook', 'Work', true]]);
  expect(JSON.stringify(mail.status())).not.toMatch(/GR1|GA1|MR1/);

  const results = await mail.sync(fake);
  expect(Object.values(results).map(r => r.unread)).toEqual([14, 3]);
  const [personal, work] = mail.readData().accounts;
  expect(personal).toMatchObject({ label: 'Home', unread: 14 });
  expect(personal.messages.map(m => [m.from, m.subject, m.important])).toEqual([['Sam Lee', 'Saturday?', true], ['Tesco', 'Your order is on its way', false]]);
  expect(personal.messages[0].link).toBe('https://mail.google.com/mail/?authuser=alex%40gmail.com#inbox/t2');
  expect(work.messages).toEqual([{ id: 'm1', from: 'Priya', subject: 'Q1 planning', at: '2026-12-15T09:00:00Z', important: true, link: 'https://outlook.office.com/m1' }]);
  // Gmail only ever asked for metadata
  expect(calls.filter(([u]) => u.includes('gmail.googleapis.com') && u.includes('/messages/')).every(([u]) => u.includes('format=metadata'))).toBe(true);
});

test('one inbox failing doesn\'t stop the other; an expired token is refreshed', async () => {
  state.outlookDown = true;
  state.googleExpired = true;
  const results = Object.values(await mail.sync(fake));
  expect(results[0]).toEqual({ ok: true, unread: 14 });
  expect(results[1]).toMatchObject({ ok: false, notConnected: false, error: expect.stringMatching(/Outlook couldn't show your inbox \(503/) });
  const [personal] = mail.readData().accounts;
  expect(JSON.parse(fs.readFileSync(mail.tokenFile(personal.id), 'utf8'))).toMatchObject({ accessToken: 'GA2', refreshToken: 'GR1' });
  state.outlookDown = false;
});

test('rename and remove; removing a Gmail cancels its login with Google', async () => {
  const [personal, work] = mail.status().accounts;
  mail.rename(work.id, '  Day job  ');
  expect(mail.status().accounts[1].label).toBe('Day job');
  expect(() => mail.rename('nope', 'x')).toThrow(/isn't connected/);

  await mail.removeAccount(personal.id, fake);
  expect(calls.at(-1)[0]).toBe('https://oauth2.googleapis.com/revoke');
  expect(mail.status().accounts.map(a => a.label)).toEqual(['Day job']);
  expect(fs.existsSync(path.dirname(mail.tokenFile(personal.id)))).toBe(false);

  await mail.forgetApp('outlook', fake);
  expect(mail.status().accounts).toEqual([]);
  expect(mail.status().providers.outlook.hasApp).toBe(false);
});

test('senders read as names', () => {
  expect(senderName('"Sam Lee" <sam@example.com>')).toBe('Sam Lee');
  expect(senderName('sam@example.com')).toBe('sam@example.com');
  expect(senderName('')).toBe('Unknown sender');
});
