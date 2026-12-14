// The Weekly review module with some Garmin history
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import App from '../App';
import { StoreProvider } from '../store';
import { GarminProvider } from '../garmin';
import { CalendarProvider } from '../calendar';
import { StravaProvider } from '../strava';
import { SpotifyProvider } from '../spotify';
import { addDays } from '../time';

let container;
let root;
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const review = () => [...container.querySelectorAll('section')].find(s => s.querySelector('h2')?.textContent.startsWith('Weekly review'));

// 21 nights: early nights (23:30) score 85, late ones (02:30) score 60; last week is better than the week before
const history = Array.from({ length: 21 }, (_, i) => {
  const date = addDays('2026-12-09', i - 20);
  const early = i % 2 === 0;
  return { date, sleepScore: (early ? 85 : 60) + (i >= 14 ? 5 : 0), sleepHours: 7, bedtime: early ? '23:30' : '02:30', wakeTime: '08:00', steps: 9000, restingHr: 55 };
});

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 9, 10, 0));
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const ok = (b) => ({ ok: true, status: 200, json: async () => b });
    if (url === '/calendar/status') return ok({ apple: null, links: [] });
    if (url === '/garmin/history') return ok({ days: history });
    return { ok: false, status: 404, json: async () => ({}) };
  }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><GarminProvider><CalendarProvider><StravaProvider><SpotifyProvider><App /></SpotifyProvider></StravaProvider></CalendarProvider></GarminProvider></StoreProvider>); });
  await flush();
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

test('shows sleep, compares with last week, and finds the bedtime pattern', () => {
  const text = review().textContent;
  expect(text).toContain('Last 7 days');
  expect(text).toMatch(/Avg score\d+▲ \d+/);                                  // better than the week before
  expect(text).toContain('7 of 7 nights');
  expect(review().querySelectorAll('[aria-label="Sleep score each night"] > div')).toHaveLength(7);
  expect(text).toMatch(/When you fell asleep by 23:30, your sleep score averaged 8\d, vs 6\d when it was later/);
  expect(text).not.toContain('Mood');                                        // off by default
});

test('choose sections in Edit; look back a week', () => {
  const button = (t) => [...review().querySelectorAll('button')].find(b => b.textContent.trim() === t || b.getAttribute('aria-label') === t);
  act(() => button('Edit').click());
  const box = (label) => [...review().querySelectorAll('label')].find(l => l.textContent.startsWith(label)).querySelector('input');
  act(() => box('Money').click());
  act(() => box('Mood').click());
  act(() => button('Done').click());
  expect(JSON.parse(localStorage.getItem('lifeos')).data.review.sections).toMatchObject({ money: false, mood: true });
  expect(review().textContent).toContain('No moods logged');
  expect(review().textContent).not.toContain('Month so far');
  act(() => button('Previous week').click());
  expect(review().textContent).toContain('26 Nov – 2 Dec');
});
