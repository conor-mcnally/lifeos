// @vitest-environment node
// Gmail: saving the OAuth client, the PKCE approve → callback → tokens flow,
// refreshing, syncing the inbox (metadata only), and disconnecting.
// Google is a fake `fetch`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-gmail-'));
process.env.LIFEOS_DIR = dir;
const gmail = createRequire(import.meta.url)('./gmail.js');

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const ID = '123456789012-abcdefg.apps.googleusercontent.com';
const SECRET = 'GOCSPX-not-really-secret';
const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const message = (id, from, subject, ms, labels = ['INBOX', 'UNREAD']) => ({
  id, threadId: `t${id}`, labelIds: labels, internalDate: String(ms),
  payload: { headers: [{ name: 'From', value: from }, { name: 'Subject', value: subject }] },
});

test('the client is checked; status never shows the secret or tokens', () => {
  expect(() => gmail.saveApp({ clientId: 'nope', clientSecret: SECRET })).toThrow(/apps.googleusercontent.com/);
  expect(() => gmail.saveApp({ clientId: ID, clientSecret: '' })).toThrow(/secret/);
  gmail.saveApp({ clientId: ` ${ID} `, clientSecret: SECRET });
  expect(gmail.status()).toEqual({ hasApp: true, clientId: ID, connected: false, email: null, syncedAt: null });
  expect(fs.statSync(gmail.APP_FILE).mode & 0o777).toBe(0o600);
  expect(gmail.callbackUrl('localhost:3000')).toBe('http://127.0.0.1:3000/gmail/callback');
  expect(() => gmail.callbackUrl('evil.example:80')).toThrow();
});

test('senders read as names', () => {
  expect(gmail.senderName('"Sam Lee" <sam@example.com>')).toBe('Sam Lee');
  expect(gmail.senderName('Tesco <no-reply@tesco.com>')).toBe('Tesco');
  expect(gmail.senderName('sam@example.com')).toBe('sam@example.com');
  expect(gmail.senderName('')).toBe('Unknown sender');
});

test('approve, come back, sync the inbox; refresh; disconnect revokes', async () => {
  const { url } = gmail.start('127.0.0.1:47321');
  const params = new URL(url).searchParams;
  expect(params.get('scope')).toBe('https://www.googleapis.com/auth/gmail.metadata');
  expect(params.get('code_challenge_method')).toBe('S256');
  expect(params.get('access_type')).toBe('offline');
  expect(params.get('redirect_uri')).toBe('http://127.0.0.1:47321/gmail/callback');
  await expect(gmail.finish({ code: 'c', state: 'nope' })).rejects.toThrow(/expired/);

  const calls = [];
  let expired = false;
  const fake = async (u, opts = {}) => {
    const body = opts.body ? Object.fromEntries(opts.body) : null;
    calls.push([u, body, opts.headers?.Authorization]);
    if (u.endsWith('/token')) {
      if (body.grant_type === 'authorization_code') {
        expect(body.client_secret).toBe(SECRET);
        expect(body.code_verifier).toBeTruthy();
        return json({ access_token: 'A1', refresh_token: 'R1', expires_in: 3600, scope: gmail.SCOPE });
      }
      return json({ access_token: 'A2', expires_in: 3600 });
    }
    if (u.endsWith('/revoke')) return json({});
    if (expired && opts.headers?.Authorization === 'Bearer A1') return json({}, 401);
    if (u.endsWith('/profile')) return json({ emailAddress: 'alex@example.com' });
    if (u.endsWith('/labels/INBOX')) return json({ messagesUnread: 14, threadsUnread: 11 });
    if (u.includes('/messages?')) return json({ messages: [{ id: '1' }, { id: '2' }] });
    if (u.includes('/messages/1?')) return json(message('1', 'Tesco <no-reply@tesco.com>', 'Your order is on its way', 1765800000000));
    if (u.includes('/messages/2?')) return json(message('2', '"Sam Lee" <sam@example.com>', 'Saturday?', 1765900000000, ['INBOX', 'UNREAD', 'IMPORTANT']));
    throw new Error(`unexpected ${u}`);
  };

  const state = new URL(gmail.start('127.0.0.1:47321').url).searchParams.get('state');
  expect(await gmail.finish({ code: 'CODE', state }, fake)).toEqual({ email: 'alex@example.com' });
  expect(gmail.status()).toMatchObject({ connected: true, email: 'alex@example.com' });
  expect(JSON.stringify(gmail.status())).not.toMatch(/R1|A1|GOCSPX/);

  expect(await gmail.sync(fake)).toEqual({ unread: 14 });
  const data = gmail.readData();
  expect(data).toMatchObject({ email: 'alex@example.com', unread: 14, unreadThreads: 11 });
  expect(data.messages.map(m => [m.from, m.subject, m.important])).toEqual([['Sam Lee', 'Saturday?', true], ['Tesco', 'Your order is on its way', false]]);
  // Only metadata is asked for
  expect(calls.filter(([u]) => u.includes('/messages/')).every(([u]) => u.includes('format=metadata'))).toBe(true);

  // An expired access token gets refreshed once, and the refresh token kept
  expired = true;
  await gmail.sync(fake);
  expect(JSON.parse(fs.readFileSync(gmail.TOKEN_FILE, 'utf8'))).toMatchObject({ accessToken: 'A2', refreshToken: 'R1' });

  await gmail.disconnect(fake);
  expect(calls.at(-1)[0]).toMatch(/revoke$/);
  expect(gmail.status()).toMatchObject({ hasApp: true, connected: false, syncedAt: null });
});
