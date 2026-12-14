// @vitest-environment node
// Spotify: saving the app, the PKCE approve → callback → tokens flow,
// refreshing, syncing into the log, and what's playing. Spotify is a fake `fetch`.
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lifeos-spotify-'));
process.env.LIFEOS_DIR = dir;
const spotify = createRequire(import.meta.url)('./spotify.js');

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const ID = 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
const json = (body, status = 200, headers = {}) => ({
  ok: status < 400, status, json: async () => body, headers: { get: (k) => headers[k.toLowerCase()] ?? null },
});
const track = (id, name, artist, ms = 200000) => ({
  id, name, duration_ms: ms, artists: [{ name: artist }], external_urls: { spotify: `https://open.spotify.com/track/${id}` },
  album: { name: 'Album', images: [{ url: 'big', width: 640 }, { url: 'mid', width: 300 }, { url: 'small', width: 64 }] },
});
const played = (at, id, name, artist) => ({ played_at: at, track: track(id, name, artist) });

test('the Client ID is checked; only this computer is sent back to, by its address', () => {
  expect(() => spotify.saveApp('123')).toThrow(/32 letters/);
  spotify.saveApp(` ${ID} `);
  expect(spotify.status()).toEqual({ hasApp: true, clientId: ID, connected: false, user: null, syncedAt: null });
  expect(fs.statSync(spotify.APP_FILE).mode & 0o777).toBe(0o600);
  expect(spotify.callbackUrl('127.0.0.1:47321')).toBe('http://127.0.0.1:47321/spotify/callback');
  expect(spotify.callbackUrl('localhost:3000')).toBe('http://127.0.0.1:3000/spotify/callback'); // Spotify doesn't allow "localhost"
  expect(() => spotify.callbackUrl('evil.example:80')).toThrow();
});

test('approve with PKCE, come back, sync; refresh the token when it runs out', async () => {
  const { url } = spotify.start('127.0.0.1:47321');
  const params = new URL(url).searchParams;
  expect(params.get('client_id')).toBe(ID);
  expect(params.get('code_challenge_method')).toBe('S256');
  expect(params.get('scope')).toBe('user-read-recently-played user-top-read user-read-currently-playing');
  expect(params.get('redirect_uri')).toBe('http://127.0.0.1:47321/spotify/callback');
  const state = params.get('state');

  await expect(spotify.finish({ code: 'c', state: 'nope' })).rejects.toThrow(/expired/);
  await expect(spotify.finish({ error: 'access_denied', state })).rejects.toThrow(/didn't approve/);

  const { url: url2 } = spotify.start('127.0.0.1:47321');
  const p2 = new URL(url2).searchParams;
  const calls = [];
  let tokenCalls = 0;
  const fake = async (u, opts = {}) => {
    const body = opts.body ? Object.fromEntries(opts.body) : null;
    calls.push([u, body, opts.headers?.Authorization]);
    if (u.endsWith('/api/token')) {
      tokenCalls += 1;
      if (body.grant_type === 'authorization_code') {
        return json({ access_token: 'A1', refresh_token: 'R1', expires_in: 3600, scope: 'user-read-recently-played user-top-read user-read-currently-playing' });
      }
      return json({ access_token: 'A2', expires_in: 3600 }); // no new refresh token: keep R1
    }
    if (u.endsWith('/me')) return json({ id: 'alex', display_name: 'Alex', images: [{ url: 'face', width: 64 }] });
    if (u.includes('/recently-played')) {
      return json({ items: [played('2026-12-14T09:00:00.000Z', 't2', 'Song B', 'Band'), played('2026-12-14T08:56:00.000Z', 't1', 'Song A', 'Band')] });
    }
    if (u.includes('/top/artists')) return json({ items: [{ name: 'Band', images: [{ url: 'band', width: 160 }], external_urls: { spotify: 'https://open.spotify.com/artist/x' } }] });
    if (u.includes('/top/tracks')) return json({ items: [track('t1', 'Song A', 'Band')] });
    throw new Error(`unexpected ${u}`);
  };

  const user = await spotify.finish({ code: 'CODE', state: p2.get('state') }, fake);
  expect(user).toEqual({ id: 'alex', name: 'Alex', image: 'face' });
  // The one-off secret matches the challenge sent with the approve link
  const exchange = calls.find(c => c[1]?.grant_type === 'authorization_code')[1];
  expect(exchange).toMatchObject({ client_id: ID, code: 'CODE', redirect_uri: 'http://127.0.0.1:47321/spotify/callback' });
  expect(crypto.createHash('sha256').update(exchange.code_verifier).digest('base64url')).toBe(p2.get('code_challenge'));
  expect(exchange.client_secret).toBeUndefined();
  expect(spotify.status()).toMatchObject({ connected: true, user: { name: 'Alex' } });

  expect(await spotify.sync(fake)).toEqual({ added: 2, plays: 2 });
  const data = spotify.readData();
  expect(data.plays.map(p => p.name)).toEqual(['Song B', 'Song A']); // newest first
  expect(data.plays[0]).toEqual({
    at: '2026-12-14T09:00:00.000Z', id: 't2', name: 'Song B', artists: ['Band'], album: 'Album', image: 'small', ms: 200000,
    url: 'https://open.spotify.com/track/t2',
  });
  expect(data.top.artists).toEqual([{ name: 'Band', image: 'band', url: 'https://open.spotify.com/artist/x' }]);

  // The same plays again add nothing
  expect(await spotify.sync(fake)).toEqual({ added: 0, plays: 2 });

  // The token runs out: refreshed, and the old refresh token kept
  const tokens = JSON.parse(fs.readFileSync(spotify.TOKEN_FILE, 'utf8'));
  fs.writeFileSync(spotify.TOKEN_FILE, JSON.stringify({ ...tokens, expiresAt: Date.now() - 1000 }));
  tokenCalls = 0;
  await spotify.sync(fake);
  expect(tokenCalls).toBe(1);
  expect(JSON.parse(fs.readFileSync(spotify.TOKEN_FILE, 'utf8'))).toMatchObject({ accessToken: 'A2', refreshToken: 'R1' });
  expect(calls.at(-1)[2]).toBe('Bearer A2');
});

test('what\'s playing; Spotify\'s refusals in words', async () => {
  const playing = async (u) => (u.includes('currently-playing')
    ? json({ is_playing: true, progress_ms: 61000, currently_playing_type: 'track', item: track('t9', 'Now', 'Singer', 180000) })
    : json({}));
  expect(await spotify.nowPlaying(playing)).toEqual({
    playing: true, name: 'Now', artists: ['Singer'], image: 'small', url: 'https://open.spotify.com/track/t9', progressMs: 61000, durationMs: 180000,
  });
  expect(await spotify.nowPlaying(async () => json(null, 204))).toEqual({ playing: false });
  expect(await spotify.nowPlaying(async () => json({ is_playing: true, currently_playing_type: 'ad', item: null }))).toEqual({ playing: false });

  await expect(spotify.nowPlaying(async () => json({ error: { status: 403 } }, 403))).rejects.toThrow(/Premium/);
  await expect(spotify.nowPlaying(async () => json({ error: { status: 429, reason: 'QUOTA_EXCEEDED' } }, 429))).rejects.toThrow(/used up/);
  await expect(spotify.nowPlaying(async () => json({}, 429, { 'retry-after': '120' }))).rejects.toThrow(/in 2 minutes/);
});

test('the log keeps a year and drops duplicates', () => {
  const now = new Date('2026-12-14T12:00:00Z');
  const p = (at, id) => ({ at, id, name: id });
  const merged = spotify.mergePlays([p('2025-01-01T00:00:00.000Z', 'old'), p('2026-12-13T10:00:00.000Z', 'a')], [p('2026-12-13T10:00:00.000Z', 'a'), p('2026-12-14T10:00:00.000Z', 'b')], now);
  expect(merged.map(x => x.id)).toEqual(['b', 'a']);
});

test('disconnecting keeps your listening log; forgetting everything doesn\'t', () => {
  spotify.disconnect();
  expect(spotify.status()).toMatchObject({ hasApp: true, connected: false });
  expect(spotify.readData().plays).toHaveLength(2);
  spotify.forgetAll();
  expect(spotify.status()).toMatchObject({ hasApp: false, connected: false });
  expect(spotify.readData()).toBeNull();
});
