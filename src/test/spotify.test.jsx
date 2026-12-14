// Spotify: the week's numbers from the listening log, and the block
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import SpotifyPanel from '../components/SpotifyPanel';
import { busiestTime, listened, newArtists, SpotifyProvider, topPlayed, weekly } from '../spotify';

const NOW = new Date(2026, 11, 9, 20, 0); // Wednesday 9 Dec, 8pm; the week started Monday 7th
let n = 0;
const play = (day, hour, artist, name = `Song ${n}`, mins = 4) => ({
  at: new Date(2026, 11, day, hour, n++ % 60).toISOString(), id: `${artist}-${name}`, name, artists: [artist],
  album: 'A', image: null, ms: mins * 60000, url: `https://open.spotify.com/track/${n}`,
});
const PLAYS = [
  play(9, 19, 'Band', 'Hit'), play(9, 19, 'Band', 'Hit'), play(9, 20, 'Singer'),   // today
  play(8, 21, 'Band', 'Hit'), play(7, 8, 'Newcomer'),                              // Mon, Tue
  play(1, 20, 'Band'), play(2, 20, 'Singer'),                                      // last week Tue, Wed
  play(4, 20, 'Band'),                                                             // last week Fri (after "so far")
  ...Array.from({ length: 20 }, (_, i) => play(-10 + (i % 3), 20, 'Band')),        // 20-22 Nov, evenings
  play(-26, 12, 'Old'),                                                            // 4 Nov: the log goes back over four weeks
].sort((a, b) => b.at.localeCompare(a.at));

test('this week day by day, against last week up to the same day', () => {
  const w = weekly(PLAYS, NOW);
  expect(w.days.map(d => d.plays)).toEqual([1, 1, 3, 0, 0, 0, 0]);
  expect(w.days.map(d => d.future)).toEqual([false, false, false, true, true, true, true]);
  expect(w.days[1].lastWeekMs).toBe(4 * 60000);
  expect(w.thisWeek).toEqual({ ms: 5 * 4 * 60000, plays: 5, artists: 3 });
  expect(w.lastWeekSoFar).toEqual({ ms: 2 * 4 * 60000, plays: 2 });
  expect(w.lastWeek.ms).toBe(3 * 4 * 60000);
  expect(listened(20 * 60000)).toBe('20m');
  expect(listened(135 * 60000)).toBe('2h 15m');
});

test('top artists and tracks, new artists, and when you listen most', () => {
  const week = { first: '2026-12-07', last: '2026-12-09' };
  expect(topPlayed(PLAYS, { ...week, by: 'artist' }).map(a => [a.name, a.plays])).toEqual([['Band', 3], ['Singer', 1], ['Newcomer', 1]]);
  expect(topPlayed(PLAYS, { ...week, by: 'track' })[0]).toMatchObject({ name: 'Hit', plays: 3 });
  expect(newArtists(PLAYS, NOW)).toBe(1); // Newcomer (Band and Singer were heard in the four weeks before)
  expect(newArtists(PLAYS.slice(0, 5), NOW)).toBeNull(); // the log doesn't go back far enough to say
  expect(busiestTime(PLAYS, NOW)).toMatchObject({ label: 'evenings' });
  expect(busiestTime(PLAYS.slice(0, 5), NOW)).toBeNull(); // too few plays
});

// ── The block ──

let container;
let root;
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(NOW);
  localStorage.clear();
});
afterEach(() => { if (root) { act(() => root.unmount()); container.remove(); root = null; } vi.unstubAllGlobals(); });

async function open(server) {
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const body = server[url];
    return body ? { ok: true, status: 200, json: async () => body } : { ok: false, status: 404, json: async () => ({}) };
  }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><SpotifyProvider><SpotifyPanel /></SpotifyProvider></StoreProvider>); });
  await flush();
}

test('not connected: the block offers to connect', async () => {
  await open({ '/spotify/status': { hasApp: false, connected: false } });
  expect(container.textContent).toContain('Connect Spotify');
});

test('connected: playing now, this week, top artists, when you listen', async () => {
  await open({
    '/spotify/status': { hasApp: true, clientId: 'x', connected: true, user: { name: 'Alex' } },
    '/spotify/data': { syncedAt: new Date().toISOString(), plays: PLAYS, top: { artists: [{ name: 'Band', image: 'band.jpg', url: 'https://open.spotify.com/artist/b' }], tracks: [] } },
    '/spotify/now': { playing: true, name: 'Now Song', artists: ['Singer'], image: null, url: 'u', progressMs: 30000, durationMs: 180000 },
  });
  const text = container.textContent;
  expect(text).toContain('Listening now');
  expect(text).toContain('Now Song');
  expect(text).toContain('20m');                 // this week
  expect(text).toContain('▲ 150% on last wk');   // 5 plays against 2 so far last week
  expect(text).toContain('1 new to you');
  expect(text).toContain('Top this week');
  expect(text).toContain('Band3 plays · 12m');
  expect(container.querySelector('img[src="band.jpg"]')).toBeTruthy(); // the artist's picture from Spotify's list
  expect(text).toContain('You listen most evenings');
  expect(text).toContain('Open Spotify');

  // Tracks instead of artists
  act(() => [...container.querySelectorAll('button')].find(b => b.textContent === 'tracks').click());
  expect(container.textContent).toContain('Hit');
});
