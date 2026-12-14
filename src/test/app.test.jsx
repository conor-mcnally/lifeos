// The whole dashboard in a simulated browser
import { createRoot } from 'react-dom/client';
import { act, Simulate } from 'react-dom/test-utils';
import App from '../App';
import { StoreProvider } from '../store';
import { GarminProvider } from '../garmin';
import { CalendarProvider } from '../calendar';
import { StravaProvider } from '../strava';
import { SpotifyProvider } from '../spotify';

let container;
let root;
const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve(); }); };
const panel = (title) => [...container.querySelectorAll('section')].find(s => s.querySelector('h2').textContent.startsWith(title));
const titles = () => [...container.querySelectorAll('section h2 > span:first-child')].map(s => s.textContent.replace(/ · .*/, ''));
const button = (scope, text) => [...scope.querySelectorAll('button')].find(b => b.textContent.trim().endsWith(text) || b.getAttribute('aria-label') === text);
const saved = () => JSON.parse(localStorage.getItem('lifeos')).data;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 9, 10, 0)); // a Wednesday
  // The local server isn't running in tests: calendar has nothing connected, the rest fails quietly
  vi.stubGlobal('fetch', vi.fn(async (url) => (url === '/calendar/status'
    ? { ok: true, status: 200, json: async () => ({ apple: null, links: [] }) }
    : { ok: false, status: 404, json: async () => ({}) })));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root.render(<StoreProvider><GarminProvider><CalendarProvider><StravaProvider><SpotifyProvider><App /></SpotifyProvider></StravaProvider></CalendarProvider></GarminProvider></StoreProvider>);
  });
  await flush();
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

test('every default module renders', () => {
  expect(titles()).toEqual(['Weather', 'Habits', 'Health', 'Schedule', 'Tasks', 'Weekly review', 'Countdowns', 'Money']);
});

test('logging a habit for today', () => {
  // "Study" isn't done yet on Wednesday in the starting data
  const study = [...panel('Habits').querySelectorAll('.py-2')].find(r => r.textContent.includes('Study'));
  act(() => button(study, 'Log today').click());
  expect(button(study, 'Done today')).toBeTruthy();
  expect(saved().habits.find(h => h.label === 'Study').pips[2]).toBe(true); // Wednesday
});

test('customise: remove a module, then add it back', () => {
  act(() => button(container.querySelector('header'), 'Customise').click());
  act(() => button(container, 'Remove Countdowns').click());
  expect(saved().layout[2]).not.toContain('countdowns');
  act(() => [...container.querySelectorAll('button')].filter(b => b.textContent === '+ Add module')[0].click());
  // Goals is archived: never offered
  expect([...container.querySelectorAll('[role="menuitem"]')].some(i => i.textContent.startsWith('Goals'))).toBe(false);
  act(() => [...container.querySelectorAll('[role="menuitem"]')].find(i => i.textContent.startsWith('Countdowns')).click());
  expect(saved().layout[0]).toContain('countdowns');
});

test('Goals is archived: a saved dashboard that had it loads without it, its goals kept', async () => {
  act(() => root.unmount());
  const data = JSON.parse(localStorage.getItem('lifeos'));
  data.data.layout = [['weather', 'goals'], ['schedule'], ['money']];
  localStorage.setItem('lifeos', JSON.stringify(data));
  root = createRoot(container);
  await act(async () => {
    root.render(<StoreProvider><GarminProvider><CalendarProvider><StravaProvider><SpotifyProvider><App /></SpotifyProvider></StravaProvider></CalendarProvider></GarminProvider></StoreProvider>);
  });
  expect(titles()).toEqual(['Weather', 'Schedule', 'Money']);
  expect(saved().campaigns.length).toBeGreaterThan(0);
});

const themeName = (b) => [...b.children].find(c => c.className.includes('mt-1.5')).textContent.replace('✓', '');
const pickTheme = (name) => {
  act(() => container.querySelector('header button[aria-haspopup="dialog"]:not([aria-label])').click());
  act(() => [...container.querySelectorAll('[role="dialog"] button[aria-pressed]')].find(b => themeName(b) === name).click());
};

test('Skyrim theme renames things', () => {
  pickTheme('Skyrim');
  expect(document.documentElement.dataset.theme).toBe('skyrim');
  expect(titles()).toContain('Active Quests');
});

test('the theme picker groups plain colours and themes that rename things', () => {
  act(() => container.querySelector('header button[aria-haspopup="dialog"]:not([aria-label])').click());
  const groups = [...container.querySelectorAll('[role="dialog"] > div')].map(g => ({
    title: g.querySelector('span').textContent,
    names: [...g.querySelectorAll('button')].map(themeName),
  }));
  expect(groups).toEqual([
    { title: 'Colours', names: ['System', 'Light', 'Dark', 'Paper', 'Mocha', 'Sage', 'Rose', 'Lilac', 'Forest'] },
    { title: 'Themed', names: ['Koda', 'Whiskers', 'Heist', 'Hero', 'Scrambler', 'Skyrim', 'Terminal', 'Starship', 'Cottage', 'Arcade', 'Noir'] },
  ]);
  act(() => container.querySelector('header button[aria-haspopup="dialog"]:not([aria-label])').click());

  pickTheme('Noir');
  expect(titles()).toContain('Open Cases');
  expect(titles()).toContain('The Case File');
  expect(container.querySelector('header h1').textContent).toMatch(/^The case of /);
});

test('mood: add the module, pick a word on the map, add a note, change it', async () => {
  act(() => button(container.querySelector('header'), 'Customise').click());
  act(() => [...container.querySelectorAll('button')].filter(b => b.textContent === '+ Add module')[0].click());
  expect([...container.querySelectorAll('[role="menuitem"]')].map(i => i.textContent)).toEqual(['MoodHow you feel each day', 'StravaRuns, rides and workouts from Strava', 'SpotifyWhat you play, and your week in music']);
  act(() => container.querySelector('[role="menuitem"]').click());
  act(() => button(container.querySelector('header'), 'Done').click());

  const mood = () => panel('Mood');
  const map = () => mood().querySelector('[role="listbox"]');
  const key = (k) => act(() => { map().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  const pressed = () => act(async () => { await new Promise(r => setTimeout(r, 200)); }); // the little press before it's chosen
  expect(mood().textContent).toContain('No moods this week');
  expect(map().querySelectorAll('[role="option"]')).toHaveLength(100);

  // It opens in the middle of the chart; → is one step more pleasant
  key('ArrowRight');
  key('Enter');
  await pressed();
  expect(saved().moods).toEqual([{ date: '2026-12-09', score: 3.2, note: '', word: 'Pleasant' }]);
  expect(mood().textContent).toContain('Today you feelPleasantHigh energy · Pleasant');

  const note = mood().querySelector('input[aria-label="Mood note"]');
  act(() => note.focus());
  act(() => { Simulate.change(note, { target: { value: '  slept well ' } }); });
  act(() => note.blur());

  // Change: the map opens on today's word; ↓ is calmer
  act(() => button(mood(), 'Change').click());
  expect(button(mood(), 'Keep Pleasant')).toBeTruthy();
  key('ArrowDown');
  key('Enter');
  await pressed();
  expect(saved().moods).toEqual([{ date: '2026-12-09', score: 3.2, note: 'slept well', word: 'At ease' }]);
  expect(mood().textContent).toContain('Mostly calm');

  act(() => button(mood(), 'Clear').click());
  expect(saved().moods).toEqual([{ date: '2026-12-09', score: null, note: 'slept well' }]); // the note stays
  expect(map()).toBeTruthy();
});

test('today at a glance: shows the day, hides and comes back in Customise', () => {
  const strip = () => container.querySelector('[aria-label="Today at a glance"]');
  const text = strip().textContent;
  expect(text).toContain('😴7.2h');                                             // typed-in sleep from the starting data
  expect(text).toContain('📍Deep work until 12:00');                            // 10:00 on a Wednesday
  expect(text).toContain('4/5habits · Study left');
  expect(text).toContain('2 urgent tasks');
  expect(text).toMatch(/Christmas in 16 days/);
  act(() => button(container.querySelector('header'), 'Customise').click());
  act(() => button(container, 'Remove Today at a glance').click());
  expect(strip()).toBeNull();
  expect(saved().glance.show).toBe(false);
  act(() => [...container.querySelectorAll('button')].find(b => b.textContent === '+ Today at a glance').click());
  expect(strip()).not.toBeNull();
});

test('a new user is asked their name', () => {
  const h1 = () => container.querySelector('h1');
  expect(h1().textContent).toBe('Good morning · Add your name');
  act(() => button(h1(), '· Add your name').click());
  const input = h1().querySelector('input[aria-label="your name"]');
  act(() => { Simulate.change(input, { target: { value: 'Sam' } }); });
  act(() => input.blur());
  expect(h1().textContent).toBe('Good morning, Sam');
  expect(container.querySelector('header').textContent).toContain('S');
});
