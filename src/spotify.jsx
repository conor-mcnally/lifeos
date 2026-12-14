// Spotify for the dashboard: connection status, your listening log, what's
// playing, and the Connect Spotify dialog's actions. The local server does the
// work (server/spotify.js); this asks it, and turns the log into what the
// Spotify block shows.
//
// Spotify only shares your last 50 plays, so the log fills in while LifeOS is
// open: it syncs when the dashboard opens or you come back to it, if the last
// sync is more than 15 minutes old, and every 15 minutes while it's open.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { addDays, dateKey, weekKey } from './time';

const AUTO_SYNC_AFTER_MS = 15 * 60 * 1000;
const NOW_PLAYING_EVERY_MS = 30 * 1000;
const HEADERS = { 'X-Requested-With': 'lifeos', 'Content-Type': 'application/json' };

export const SPOTIFY_GREEN = '#1DB954';

// ── The numbers ────────────────────────────────────────────
// A play: { at (ISO, when it finished), id, name, artists, album, image, ms, url }

const dayOf = (p) => dateKey(new Date(p.at));
const sum = (plays) => plays.reduce((t, p) => t + p.ms, 0);
const between = (plays, first, last) => plays.filter(p => { const d = dayOf(p); return d >= first && d <= last; });

// This week (Monday on) day by day, last week's days to compare, and both
// weeks' totals, with last week counted only up to the same weekday
export function weekly(plays, now = new Date()) {
  const monday = weekKey(now);
  const today = dateKey(now);
  const lastMonday = addDays(monday, -7);
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(monday, i);
    const before = addDays(lastMonday, i);
    return {
      day,
      ms: sum(between(plays, day, day)),
      plays: between(plays, day, day).length,
      lastWeekMs: sum(between(plays, before, before)),
      future: day > today,
    };
  });
  const daysIn = days.filter(d => !d.future).length;
  const thisWeek = between(plays, monday, today);
  const lastWeekSoFar = between(plays, lastMonday, addDays(lastMonday, daysIn - 1));
  return {
    days,
    thisWeek: { ms: sum(thisWeek), plays: thisWeek.length, artists: new Set(thisWeek.map(p => p.artists[0])).size },
    lastWeekSoFar: { ms: sum(lastWeekSoFar), plays: lastWeekSoFar.length },
    lastWeek: { ms: sum(between(plays, lastMonday, addDays(lastMonday, 6))) },
  };
}

// Most played in a stretch of days: artists (by their first-named artist) or
// tracks, most plays first, then most time
export function topPlayed(plays, { first, last, by = 'artist', limit = 5 }) {
  const groups = new Map();
  for (const p of between(plays, first, last)) {
    const key = by === 'artist' ? (p.artists[0] ?? 'Unknown artist') : (p.id ?? `${p.name}|${p.artists[0]}`);
    const g = groups.get(key) ?? { key, name: by === 'artist' ? key : p.name, artists: p.artists, plays: 0, ms: 0, image: p.image, url: p.url };
    g.plays += 1; g.ms += p.ms;
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => b.plays - a.plays || b.ms - a.ms).slice(0, limit);
}

// Artists played this week that weren't in the four weeks before. Only
// counted once the log goes back that far (otherwise everyone's "new").
export function newArtists(plays, now = new Date()) {
  const monday = weekKey(now);
  const since = addDays(monday, -28);
  const oldest = plays.length ? dayOf(plays[plays.length - 1]) : null;
  if (!oldest || oldest > since) return null;
  const before = new Set(between(plays, since, addDays(monday, -1)).map(p => p.artists[0]));
  return new Set(between(plays, monday, dateKey(now)).map(p => p.artists[0]).filter(a => !before.has(a))).size;
}

// When you listen most, over the last four weeks: "evenings" (with the share
// of plays), once there are enough plays to say
const PARTS = [
  { id: 'mornings', from: 5, to: 12 },
  { id: 'afternoons', from: 12, to: 17 },
  { id: 'evenings', from: 17, to: 22 },
  { id: 'late at night', from: 22, to: 29 },
];
export function busiestTime(plays, now = new Date()) {
  const recent = between(plays, addDays(dateKey(now), -27), dateKey(now));
  if (recent.length < 20) return null;
  const counts = PARTS.map(part => ({
    ...part,
    n: recent.filter(p => { const h = new Date(p.at).getHours(); const hh = h < 5 ? h + 24 : h; return hh >= part.from && hh < part.to; }).length,
  }));
  const top = counts.sort((a, b) => b.n - a.n)[0];
  return { label: top.id, share: top.n / recent.length };
}

// "2h 15m", "45m"
export function listened(ms) {
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h${mins % 60 ? ` ${mins % 60}m` : ''}`;
}

// ── Talking to the local server ────────────────────────────

async function request(url, body) {
  const res = await fetch(url, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), data);
  return data;
}

const NO_STATUS = { loaded: false, hasApp: false, clientId: null, connected: false, user: null };

const SpotifyContext = createContext(null);

export function SpotifyProvider({ children }) {
  const [status, setStatus] = useState(NO_STATUS);
  const [data, setData] = useState(null); // { syncedAt, plays, top }, or null
  const [run, setRun] = useState({ syncing: false, error: null });
  const [dialogOpen, setDialogOpen] = useState(false);
  const statusRef = useRef(status);
  const dataRef = useRef(data);
  const lastAttempt = useRef(0);

  const loadStatus = useCallback(async () => {
    let next;
    try { next = { ...NO_STATUS, ...(await request('/spotify/status')), loaded: true }; } catch { next = { ...NO_STATUS, loaded: true }; }
    statusRef.current = next;
    setStatus(next);
    return next;
  }, []);

  const loadData = useCallback(async () => {
    let next = null;
    try { next = await request('/spotify/data'); } catch { /* not synced yet */ }
    dataRef.current = next?.plays ? next : null;
    setData(dataRef.current);
    return dataRef.current;
  }, []);

  const sync = useCallback(async () => {
    lastAttempt.current = Date.now();
    setRun({ syncing: true, error: null });
    try {
      await request('/spotify/sync', {});
      await Promise.all([loadData(), loadStatus()]);
      setRun({ syncing: false, error: null });
    } catch (err) {
      if (err.notConnected) await Promise.all([loadData(), loadStatus()]);
      setRun({ syncing: false, error: err.message });
    }
  }, [loadData, loadStatus]);

  useEffect(() => {
    const syncIfOld = () => {
      if (document.visibilityState !== 'visible' || !statusRef.current.connected) return;
      const synced = dataRef.current?.syncedAt;
      const age = synced ? Date.now() - new Date(synced) : Infinity;
      if (age > AUTO_SYNC_AFTER_MS && Date.now() - lastAttempt.current > AUTO_SYNC_AFTER_MS) sync();
    };
    Promise.all([loadStatus(), loadData()]).then(syncIfOld);
    document.addEventListener('visibilitychange', syncIfOld);
    // Spotify only keeps 50 plays, so keep up while the app sits open
    const timer = setInterval(syncIfOld, 60 * 1000);
    return () => { document.removeEventListener('visibilitychange', syncIfOld); clearInterval(timer); };
  }, [loadStatus, loadData, sync]);

  const actions = useMemo(() => ({
    sync,
    loadStatus,
    openDialog: () => setDialogOpen(true),
    closeDialog: () => setDialogOpen(false),
    saveApp: async (clientId) => { await request('/spotify/app', { clientId }); return loadStatus(); },
    authorizeUrl: async () => (await request('/spotify/start', {})).url,
    connected: async () => { await Promise.all([loadStatus(), loadData()]); setRun({ syncing: false, error: null }); },
    disconnect: async ({ forgetAll = false } = {}) => {
      await request('/spotify/disconnect', { forgetAll });
      setRun({ syncing: false, error: null });
      await Promise.all([loadStatus(), loadData()]);
    },
  }), [sync, loadStatus, loadData]);

  const value = useMemo(() => ({
    ...actions,
    status,
    data,
    plays: data?.plays ?? [],
    top: data?.top ?? { artists: [], tracks: [] },
    syncedAt: data?.syncedAt ? new Date(data.syncedAt) : null,
    syncing: run.syncing,
    error: run.error,
    dialogOpen,
  }), [actions, status, data, run, dialogOpen]);

  return <SpotifyContext.Provider value={value}>{children}</SpotifyContext.Provider>;
}

// Returns:
//   status     { loaded, hasApp, clientId, connected, user: { id, name, image } }
//   plays      your listening log, newest first;  top  Spotify's top { artists, tracks }
//   syncedAt, syncing, error, dialogOpen
//   sync(), openDialog(), closeDialog(), saveApp(id), authorizeUrl(),
//   connected(), disconnect({ forgetAll }), loadStatus()
export function useSpotify() {
  return useContext(SpotifyContext);
}

// What's playing: asked every 30 seconds while the dashboard is in view (and
// just after the song should end), or null. `at` is when it was asked, so the
// progress bar can keep moving between asks.
export function useNowPlaying(enabled) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    if (!enabled) { setNow(null); return undefined; }
    let timer = 0;
    let stopped = false;
    const ask = async () => {
      clearTimeout(timer);
      if (document.visibilityState !== 'visible') return;
      let next = null;
      try { next = await request('/spotify/now'); } catch { /* offline or signed out: show nothing */ }
      if (stopped) return;
      setNow(next?.playing || next?.name ? { ...next, at: Date.now() } : null);
      const left = next?.playing ? next.durationMs - next.progressMs + 1500 : Infinity;
      timer = setTimeout(ask, Math.max(3000, Math.min(NOW_PLAYING_EVERY_MS, left)));
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', ask); };
  }, [enabled]);
  return now;
}
