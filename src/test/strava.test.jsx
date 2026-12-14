// Strava: the numbers, habits and goals filling themselves in, and the block
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import App from '../App';
import { defaultState, StoreProvider } from '../store';
import { GarminProvider } from '../garmin';
import { CalendarProvider } from '../calendar';
import {
  applyStrava, formatDistance, formatDuration, goalAmount, goalText, paceOf, StravaProvider, weekCompare, weeklyTotals,
} from '../strava';
import { SpotifyProvider } from '../spotify';

const run = (date, km, minutes, extra = {}) => ({
  id: `${date}-${km}`, name: 'Run', sport: 'Run', date, start: `${date}T07:00:00`,
  distance: km * 1000, movingTime: minutes * 60, elevation: 10, ...extra,
});
const NOW = new Date(2026, 11, 9, 10, 0); // Wednesday 9 Dec; the week started Monday 7th
const ACTIVITIES = [
  run('2026-12-08', 10, 50),
  { ...run('2026-12-07', 20, 60), sport: 'Ride', name: 'Commute' },
  run('2026-12-01', 5, 30),                 // last week, Tuesday
  run('2026-12-03', 8, 40),                 // last week, Thursday (after "so far")
  { ...run('2026-11-30', 0, 45), sport: 'WeightTraining', name: 'Gym', distance: 0 },
  run('2025-12-30', 100, 600),              // last year
];
const DATA = { syncedAt: '2026-12-09T09:00:00.000Z', since: '2025-11-03', activities: ACTIVITIES };

test('numbers: this week against last week so far, weekly bars, pace', () => {
  const { thisWeek, lastWeekSoFar } = weekCompare(ACTIVITIES, NOW);
  expect(thisWeek).toMatchObject({ count: 2, distance: 30000, movingTime: 110 * 60 });
  expect(lastWeekSoFar).toMatchObject({ count: 2, distance: 5000 }); // Mon–Wed: gym + 5 km
  const weeks = weeklyTotals(ACTIVITIES, 2, NOW);
  expect(weeks.map(w => [w.week, w.distance])).toEqual([['2026-11-30', 13000], ['2026-12-07', 30000]]);
  expect(formatDistance(10234)).toBe('10.2 km');
  expect(formatDistance(200000, 'mi')).toBe('124 mi');
  expect(formatDuration(3725)).toBe('1h 2m');
  expect(formatDuration(1513, { clock: true })).toBe('25:13');
  expect(paceOf(run('2026-12-08', 10, 50))).toBe('5:00 /km');
  expect(paceOf({ ...run('2026-12-08', 30, 60), sport: 'Ride' })).toBe('30.0 km/h');
  expect(paceOf({ sport: 'Yoga', distance: 0, movingTime: 600 })).toBeNull();
});

test('goals count this year only, for the chosen sport', () => {
  expect(goalAmount(ACTIVITIES, { sport: 'run', metric: 'km' }, NOW)).toBe(23);
  expect(goalAmount(ACTIVITIES, { sport: 'any', metric: 'activities' }, NOW)).toBe(5);
  expect(goalAmount(ACTIVITIES, { sport: 'strength', metric: 'hours' }, NOW)).toBe(0.75);
  expect(goalText(23, { metric: 'km', target: 500 })).toBe('23 / 500 km');
});

test('habits tick on Strava days (this week and archived weeks); goals fill in', () => {
  const base = defaultState(NOW);
  const state = {
    ...base,
    habits: [
      { id: 1, label: 'Run', pips: [false, false, false, false, false, false, false], strava: 'run' },
      { id: 2, label: 'Gym', pips: [false, false, true, false, false, false, false], strava: 'strength' },
      { id: 3, label: 'Read', pips: Array(7).fill(false) },
    ],
    campaigns: [{ id: 1, label: 'Run 230 km', progress: 0, color: 'ice', strava: { sport: 'run', metric: 'km', target: 230 } }],
    archive: { ...base.archive, habits: [{ week: '2026-11-30', habits: [{ id: 1, label: 'Run', pips: Array(7).fill(false) }, { id: 2, label: 'Gym', pips: Array(7).fill(false) }] }] },
  };
  const next = applyStrava(state, DATA, NOW);
  expect(next.habits[0].pips).toEqual([false, true, false, false, false, false, false]);
  expect(next.habits[1]).toBe(state.habits[1]); // no gym this week: untouched (and its own tick kept)
  expect(next.habits[2]).toBe(state.habits[2]);
  expect(next.archive.habits[0].habits[0].pips).toEqual([false, true, false, true, false, false, false]);
  expect(next.archive.habits[0].habits[1].pips).toEqual([true, false, false, false, false, false, false]);
  expect(next.campaigns[0].progress).toBe(10);
  // Nothing new: the very same object, so nothing re-saves
  expect(applyStrava(next, DATA, NOW)).toBe(next);
});

// ── In the app ──

let container;
let root;
const flush = async () => { for (let i = 0; i < 8; i++) await act(async () => { await Promise.resolve(); }); };
const panel = (title) => [...container.querySelectorAll('section')].find(s => s.querySelector('h2').textContent.startsWith(title));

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
  const state = defaultState(NOW);
  state.layout = [['strava', 'habits'], [], ['goals']];
  state.habits = [{ id: 1, label: 'Run', pips: Array(7).fill(false), strava: 'run' }];
  state.campaigns = [{ id: 1, label: 'Run 230 km', progress: 0, color: 'ice', strava: { sport: 'run', metric: 'km', target: 230 } }];
  localStorage.setItem('lifeos', JSON.stringify({ version: 12, savedAt: NOW.toISOString(), data: state }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<StoreProvider><GarminProvider><CalendarProvider><StravaProvider><SpotifyProvider><App /></SpotifyProvider></StravaProvider></CalendarProvider></GarminProvider></StoreProvider>);
  });
  await flush();
}

test('not connected: the block offers to connect', async () => {
  await open({ '/calendar/status': { apple: null, links: [] }, '/strava/status': { hasApp: false, connected: false } });
  const strava = panel('Strava');
  expect(strava.textContent).toContain('Connect Strava');
  act(() => [...strava.querySelectorAll('button')].find(b => b.textContent === 'Connect Strava').click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain('strava.com/settings/api');
});

test('connected: this week, recent activities, habit ticked, goal filled in', async () => {
  await open({
    '/calendar/status': { apple: null, links: [] },
    '/strava/status': { hasApp: true, clientId: '1', connected: true, athlete: { name: 'Alex' } },
    '/strava/activities': { ...DATA, syncedAt: new Date().toISOString() },
  });
  const strava = panel('Strava');
  expect(strava.textContent).toContain('30.0 km');           // this week
  expect(strava.textContent).toContain('▲ 500% on last wk'); // 30 km against 5 km so far last week
  expect(strava.textContent).toContain('Commute');
  expect(strava.textContent).toContain('View on Strava');

  // Tuesday's run ticked the Run habit, and the dot can't be unticked
  const tue = panel('Habits').querySelector('[aria-label="Run, Tuesday"]');
  expect(tue.getAttribute('aria-pressed')).toBe('true');
  expect(tue.disabled).toBe(true);
  expect(panel('Habits').textContent).toContain('from Strava (run)');

  expect(panel('Goals').textContent).toContain('23 / 230 km');
  expect(panel('Goals').textContent).toContain('10%');
  const saved = JSON.parse(localStorage.getItem('lifeos')).data;
  expect(saved.habits[0].pips[1]).toBe(true);
  expect(saved.campaigns[0].progress).toBe(10);
});
