// @vitest-environment node
// Strava: saving the app, the approve → callback → tokens flow, refreshing
// the token, and syncing. Strava itself is a fake `fetch`.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-strava-'));
process.env.LIFEOS_DIR = dir;
const strava = createRequire(import.meta.url)('./strava.js');

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
const SECRET = 'a'.repeat(40);

test('the Client ID and Secret are checked, and never shown to the dashboard', () => {
  expect(() => strava.saveApp('abc', SECRET)).toThrow(/Client ID/);
  expect(() => strava.saveApp('123', 'short')).toThrow(/Client Secret/);
  strava.saveApp(' 123 ', SECRET);
  expect(strava.status()).toEqual({ hasApp: true, clientId: '123', connected: false, athlete: null, syncedAt: null });
  expect(fs.statSync(strava.APP_FILE).mode & 0o777).toBe(0o600);
});

test('Strava only ever sends you back to this computer', () => {
  expect(strava.callbackUrl('127.0.0.1:47321')).toBe('http://localhost:47321/strava/callback');
  expect(strava.callbackUrl('localhost:3000')).toBe('http://localhost:3000/strava/callback');
  expect(() => strava.callbackUrl('evil.example:80')).toThrow();
});

test('approve, come back, sync; refresh the token when it runs out', async () => {
  strava.saveApp('123', SECRET);
  const { url } = strava.start('127.0.0.1:47321');
  const params = new URL(url).searchParams;
  expect(params.get('client_id')).toBe('123');
  expect(params.get('scope')).toBe('read,activity:read_all');
  const state = params.get('state');

  // A made-up state, a refusal, or the activities box unticked don't connect
  await expect(strava.finish({ code: 'c', state: 'nope', scope: 'read,activity:read_all' })).rejects.toThrow(/expired/);
  await expect(strava.finish({ error: 'access_denied', state })).rejects.toThrow(/didn't approve/);
  const { url: url2 } = strava.start('localhost:3000');
  await expect(strava.finish({ code: 'c', state: new URL(url2).searchParams.get('state'), scope: 'read' })).rejects.toThrow(/see your activities/);

  const { url: url3 } = strava.start('localhost:3000');
  const calls = [];
  const fake = async (u, opts = {}) => {
    calls.push([u, opts.body ? Object.fromEntries(opts.body) : null, opts.headers?.Authorization]);
    if (u.endsWith('/oauth/token')) {
      const body = Object.fromEntries(opts.body);
      if (body.grant_type === 'authorization_code') {
        return json({ access_token: 'A1', refresh_token: 'R1', expires_at: Math.floor(Date.now() / 1000) - 10, athlete: { id: 9, firstname: 'Alex', lastname: 'Kim' } });
      }
      return json({ access_token: 'A2', refresh_token: 'R2', expires_at: Math.floor(Date.now() / 1000) + 21600 });
    }
    if (u.includes('/athlete/activities')) {
      return json([
        { id: 1, name: 'Morning Run', sport_type: 'Run', start_date_local: '2026-12-12T07:30:00Z', distance: 10234.5, moving_time: 3125, total_elevation_gain: 40.2, average_heartrate: 151.4 },
        { id: 2, name: 'Old ride', sport_type: 'Ride', start_date_local: '2025-06-01T07:30:00Z', distance: 1, moving_time: 1, total_elevation_gain: 0 },
      ]);
    }
    throw new Error(`unexpected ${u}`);
  };
  const athlete = await strava.finish({ code: 'c', state: new URL(url3).searchParams.get('state'), scope: 'read,activity:read_all' }, fake);
  expect(athlete).toEqual({ id: 9, name: 'Alex Kim' });
  expect(strava.status().connected).toBe(true);

  // The token has run out, so it's refreshed first, and the new refresh token kept
  await strava.sync(fake, new Date(2026, 11, 13));
  expect(calls[1][1]).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'R1', client_secret: SECRET });
  expect(calls[2][2]).toBe('Bearer A2');
  expect(JSON.parse(fs.readFileSync(strava.TOKEN_FILE, 'utf8')).refreshToken).toBe('R2');

  const data = strava.readActivities();
  expect(data.since).toBe('2026-01-01');
  expect(data.activities).toEqual([
    { id: 1, name: 'Morning Run', sport: 'Run', date: '2026-12-12', start: '2026-12-12T07:30:00', distance: 10235, movingTime: 3125, elevation: 40, avgHr: 151 },
  ]);
  expect(strava.status()).toMatchObject({ connected: true, athlete: { name: 'Alex Kim' } });
  expect(JSON.stringify(strava.status())).not.toMatch(/A2|R2|aaaa/);
});

test('a revoked login asks you to connect again', async () => {
  const fake = async (u) => (u.endsWith('/oauth/token') ? json({ message: 'Bad Request' }, 400) : json([]));
  const tokens = JSON.parse(fs.readFileSync(strava.TOKEN_FILE, 'utf8'));
  fs.writeFileSync(strava.TOKEN_FILE, JSON.stringify({ ...tokens, expiresAt: 0 }));
  await expect(strava.sync(fake)).rejects.toMatchObject({ notConnected: true });
  expect(strava.status().connected).toBe(false);
});

test('early in January it still fetches the last 8 weeks', () => {
  expect(strava.syncSince(new Date(2027, 0, 5))).toBe('2026-11-03');
  expect(strava.syncSince(new Date(2026, 11, 13))).toBe('2026-01-01');
});
