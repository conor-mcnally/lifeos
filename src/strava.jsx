// Strava for the dashboard: connection status, synced activities, and the
// Connect Strava dialog's actions. The local server does the work
// (server/strava.js); this asks it, and turns activities into what the
// Strava block, habits and goals show.
//
// Once connected it syncs when the dashboard opens and when you come back
// to the tab, if the last sync is more than 30 minutes old.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from './store';
import { addDays, dateKey, useNow, weekKey } from './time';

const AUTO_SYNC_AFTER_MS = 30 * 60 * 1000;
const HEADERS = { 'X-Requested-With': 'lifeos', 'Content-Type': 'application/json' };

// ── Sports ─────────────────────────────────────────────────
// Strava has 50-odd sport types; habits and goals pick from these groups.
export const SPORTS = [
  { id: 'any',      label: 'Any activity',   icon: '⚡' },
  { id: 'run',      label: 'Run',            icon: '🏃', types: ['Run', 'TrailRun', 'VirtualRun'] },
  { id: 'ride',     label: 'Ride',           icon: '🚴', types: ['Ride', 'MountainBikeRide', 'GravelRide', 'EBikeRide', 'EMountainBikeRide', 'VirtualRide', 'Velomobile', 'Handcycle'] },
  { id: 'walk',     label: 'Walk or hike',   icon: '🥾', types: ['Walk', 'Hike'] },
  { id: 'swim',     label: 'Swim',           icon: '🏊', types: ['Swim'] },
  { id: 'strength', label: 'Gym / workout',  icon: '🏋️', types: ['WeightTraining', 'Workout', 'Crossfit', 'HighIntensityIntervalTraining', 'StairStepper', 'Elliptical'] },
  { id: 'yoga',     label: 'Yoga / pilates', icon: '🧘', types: ['Yoga', 'Pilates'] },
];
const SPORT_BY_ID = Object.fromEntries(SPORTS.map(s => [s.id, s]));

export const sportOf = (type) => SPORTS.find(s => s.types?.includes(type)) ?? null;
export const activityIcon = (a) => sportOf(a.sport)?.icon ?? '🏅';
export const matches = (a, sportId) => sportId === 'any' || Boolean(SPORT_BY_ID[sportId]?.types?.includes(a.sport));
export const sportLabel = (id) => SPORT_BY_ID[id]?.label ?? id;

// "TrailRun" → "Trail run"
export const sportName = (type) => String(type).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/^./, c => c.toUpperCase());

// Days ("YYYY-MM-DD") with at least one activity of that sport
export function activeDays(activities, sportId) {
  return new Set((activities ?? []).filter(a => matches(a, sportId)).map(a => a.date));
}

// ── Numbers ────────────────────────────────────────────────

const METRES = { km: 1000, mi: 1609.344 };

export function totals(activities) {
  return (activities ?? []).reduce((t, a) => ({
    count: t.count + 1,
    distance: t.distance + a.distance,
    movingTime: t.movingTime + a.movingTime,
    elevation: t.elevation + a.elevation,
  }), { count: 0, distance: 0, movingTime: 0, elevation: 0 });
}

const inRange = (activities, first, last) => (activities ?? []).filter(a => a.date >= first && a.date <= last);

// This week (Monday on) and last week up to the same weekday, so the
// comparison is fair mid-week
export function weekCompare(activities, now = new Date()) {
  const monday = weekKey(now);
  const today = dateKey(now);
  const daysIn = Math.round((new Date(`${today}T12:00`) - new Date(`${monday}T12:00`)) / 864e5);
  const lastMonday = addDays(monday, -7);
  return {
    thisWeek: totals(inRange(activities, monday, today)),
    lastWeekSoFar: totals(inRange(activities, lastMonday, addDays(lastMonday, daysIn))),
  };
}

// The last `n` weeks, oldest first: { week: "YYYY-MM-DD" (Monday), distance, movingTime, count }
export function weeklyTotals(activities, n = 8, now = new Date()) {
  const thisMonday = weekKey(now);
  return Array.from({ length: n }, (_, i) => {
    const week = addDays(thisMonday, -7 * (n - 1 - i));
    return { week, ...totals(inRange(activities, week, addDays(week, 6))) };
  });
}

// 10234 m → "10.2 km"; under 10 km keeps a decimal, longer rounds
export function formatDistance(metres, unit = 'km') {
  const v = metres / METRES[unit];
  return `${v >= 100 ? Math.round(v).toLocaleString() : v.toFixed(1)} ${unit}`;
}

// 3725 s → "1h 2m"; 1513 s → "25:13"
export function formatDuration(seconds, { clock = false } = {}) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (clock) {
    const s = String(Math.floor(seconds % 60)).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
  }
  return h ? `${h}h ${m}m` : `${m}m`;
}

// Pace for runs and walks, speed for rides, per 100 m for swims; null if it doesn't fit
export function paceOf(a, unit = 'km') {
  if (!a.distance || !a.movingTime) return null;
  const group = sportOf(a.sport)?.id;
  if (group === 'run' || group === 'walk') {
    const perUnit = a.movingTime / (a.distance / METRES[unit]);
    return `${formatDuration(perUnit, { clock: true })} /${unit}`;
  }
  if (group === 'ride') return `${((a.distance / METRES[unit]) / (a.movingTime / 3600)).toFixed(1)} ${unit === 'km' ? 'km/h' : 'mph'}`;
  if (group === 'swim') return `${formatDuration(a.movingTime / (a.distance / 100), { clock: true })} /100m`;
  return null;
}

// ── Goals ──────────────────────────────────────────────────
// A goal can be linked to Strava: { sport, metric, target }, counted over
// this calendar year. metric: 'km' | 'mi' | 'hours' | 'activities'
export const GOAL_METRICS = [
  { id: 'km', label: 'km' },
  { id: 'mi', label: 'miles' },
  { id: 'hours', label: 'hours' },
  { id: 'activities', label: 'activities' },
];

export function goalAmount(activities, link, now = new Date()) {
  const year = `${now.getFullYear()}-01-01`;
  const t = totals((activities ?? []).filter(a => a.date >= year && matches(a, link.sport)));
  if (link.metric === 'activities') return t.count;
  if (link.metric === 'hours') return t.movingTime / 3600;
  return t.distance / (METRES[link.metric] ?? 1000);
}

export const goalProgress = (amount, target) =>
  (target > 0 ? Math.min(100, Math.round((amount / target) * 100)) : 0);

// "312 / 500 km"
export function goalText(amount, link) {
  const unit = GOAL_METRICS.find(m => m.id === link.metric)?.label ?? '';
  const shown = link.metric === 'activities' ? Math.round(amount) : amount >= 100 ? Math.round(amount) : Math.round(amount * 10) / 10;
  return `${shown.toLocaleString()} / ${Number(link.target).toLocaleString()} ${unit}`;
}

// ── Putting Strava into your data ──────────────────────────
// Habits linked to a sport are ticked on days with a matching activity
// (this week, and past weeks the sync covers, so streaks count them).
// Ticks are only ever added: untick a day yourself and it's yours to manage.
// Goals linked to Strava get their progress from this year's totals.
// Returns the same object if nothing changed.
export function applyStrava(state, data, now = new Date()) {
  if (!data?.activities) return state;
  const linked = state.habits.filter(h => h.strava);
  let next = state;

  if (linked.length) {
    const days = Object.fromEntries(linked.map(h => [h.id, activeDays(data.activities, h.strava)]));
    const tick = (habit, weekStart) => {
      const done = days[habit.id];
      if (!done) return habit;
      const pips = habit.pips.map((on, i) => on || (addDays(weekStart, i) >= data.since && done.has(addDays(weekStart, i))));
      return pips.some((on, i) => on !== habit.pips[i]) ? { ...habit, pips } : habit;
    };

    const habits = state.habits.map(h => tick(h, state.habitsWeek));
    if (habits.some((h, i) => h !== state.habits[i])) next = { ...next, habits };

    const lastDay = (week) => addDays(week, 6);
    const pastWeeks = state.archive.habits.map(past => {
      if (lastDay(past.week) < data.since) return past;
      const habitsThen = past.habits.map(h => tick(h, past.week));
      return habitsThen.some((h, i) => h !== past.habits[i]) ? { ...past, habits: habitsThen } : past;
    });
    if (pastWeeks.some((w, i) => w !== state.archive.habits[i])) {
      next = { ...next, archive: { ...next.archive, habits: pastWeeks } };
    }
  }

  const campaigns = state.campaigns.map(c => {
    if (!c.strava) return c;
    const progress = goalProgress(goalAmount(data.activities, c.strava, now), c.strava.target);
    return progress === c.progress ? c : { ...c, progress };
  });
  if (campaigns.some((c, i) => c !== state.campaigns[i])) next = { ...next, campaigns };

  return next;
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

const NO_STATUS = { loaded: false, hasApp: false, clientId: null, connected: false, athlete: null };

const StravaContext = createContext(null);

export function StravaProvider({ children }) {
  const [status, setStatus] = useState(NO_STATUS);
  const [data, setData] = useState(null); // activities.json, or null
  const [run, setRun] = useState({ syncing: false, error: null });
  const [dialogOpen, setDialogOpen] = useState(false);
  const statusRef = useRef(status);
  const dataRef = useRef(data);
  const lastAttempt = useRef(0);

  const loadStatus = useCallback(async () => {
    let next;
    try { next = { ...NO_STATUS, ...(await request('/strava/status')), loaded: true }; } catch { next = { ...NO_STATUS, loaded: true }; }
    statusRef.current = next;
    setStatus(next);
    return next;
  }, []);

  const loadData = useCallback(async () => {
    let next = null;
    try { next = await request('/strava/activities'); } catch { /* not synced yet */ }
    dataRef.current = next?.activities ? next : null;
    setData(dataRef.current);
    return dataRef.current;
  }, []);

  const sync = useCallback(async () => {
    lastAttempt.current = Date.now();
    setRun({ syncing: true, error: null });
    try {
      await request('/strava/sync', {});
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
    return () => document.removeEventListener('visibilitychange', syncIfOld);
  }, [loadStatus, loadData, sync]);

  const actions = useMemo(() => ({
    sync,
    loadStatus,
    openDialog: () => setDialogOpen(true),
    closeDialog: () => setDialogOpen(false),
    saveApp: async (clientId, clientSecret) => { await request('/strava/app', { clientId, clientSecret }); return loadStatus(); },
    // Strava's approve page, to open in the browser
    authorizeUrl: async () => (await request('/strava/start', {})).url,
    // After approving: pick up the login and what the server synced
    connected: async () => { await Promise.all([loadStatus(), loadData()]); setRun({ syncing: false, error: null }); },
    disconnect: async ({ forgetApp = false } = {}) => {
      await request('/strava/disconnect', { forgetApp });
      setRun({ syncing: false, error: null });
      await Promise.all([loadStatus(), loadData()]);
    },
  }), [sync, loadStatus, loadData]);

  const value = useMemo(() => ({
    ...actions,
    status,
    data,
    activities: data?.activities ?? [],
    syncedAt: data?.syncedAt ? new Date(data.syncedAt) : null,
    syncing: run.syncing,
    error: run.error,
    dialogOpen,
  }), [actions, status, data, run, dialogOpen]);

  return <StravaContext.Provider value={value}>{children}</StravaContext.Provider>;
}

// Keeps Strava-linked habits and goals up to date with the synced
// activities. Draws nothing; mounted once in App.
export function StravaSync() {
  const { data } = useContext(StravaContext);
  const { state, setState } = useStore();
  const now = useNow(60 * 60 * 1000);
  // Run again when a link, target or the week changes
  const links = JSON.stringify([
    state.habitsWeek,
    state.archive.habits.length,
    state.habits.map(h => h.strava ?? null),
    state.campaigns.map(c => c.strava ?? null),
  ]);
  useEffect(() => {
    if (data) setState(s => applyStrava(s, data, now));
  }, [data, links, now, setState]);
  return null;
}

// Returns:
//   status      { loaded, hasApp, clientId, connected, athlete: { id, name } }
//   data        the synced file { syncedAt, since, athlete, activities }, or null
//   activities  newest first: { id, name, sport, date, start, distance m, movingTime s, elevation m, avgHr? }
//   syncedAt, syncing, error, dialogOpen
//   sync(), openDialog(), closeDialog(), saveApp(id, secret), authorizeUrl(),
//   connected(), disconnect({ forgetApp }), loadStatus()
export function useStrava() {
  return useContext(StravaContext);
}
