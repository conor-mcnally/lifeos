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
  expect([...container.querySelectorAll('[role="menuitem"]')].map(i => i.textContent)).toEqual(['MoodHow you feel each day', 'StravaRuns, rides and workouts from Strava', 'SpotifyWhat you play, and your week in music', 'NotesA scratchpad for anything to remember', 'MailUnread email from Gmail and Outlook', 'FocusA pomodoro timer: focus, then a break']);
  act(() => container.querySelector('[role="menuitem"]').click());
  act(() => button(container.querySelector('header'), 'Done').click());

  const mood = () => panel('Mood');
  const map = () => mood().querySelector('[role="listbox"]');
  const key = (k) => act(() => { map().dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); });
  const pressed = () => act(async () => { await new Promise(r => setTimeout(r, 200)); }); // the little press before it's chosen
  expect(mood().textContent).toContain('No moods this week');
  // Closed until you ask: no bubbles sitting on the dashboard
  expect(map()).toBeNull();
  act(() => button(mood(), 'Choose a mood').click());
  expect(map().querySelectorAll('[role="option"]')).toHaveLength(100);
  // Not now closes it again
  act(() => button(mood(), 'Not now').click());
  expect(map()).toBeNull();
  act(() => button(mood(), 'Choose a mood').click());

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
  // Back to closed, ready to choose again
  expect(map()).toBeNull();
  expect(button(mood(), 'Choose a mood')).toBeTruthy();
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

test('mood: the year in review shows each day in its colour', async () => {
  const { MoodYear } = await import('../components/MoodPanel');
  const { createRoot } = await import('react-dom/client');
  const theme = { surface: [255, 255, 255], subtle: [240, 240, 240], ink: [20, 20, 20], danger: [200, 40, 40], warn: [200, 150, 0], success: [30, 130, 60], 'bar-ice': [40, 100, 200] };
  const moods = [
    { date: '2026-12-01', word: 'Content', score: 3.6, note: '' },
    { date: '2026-12-03', word: 'Content', score: 3.6, note: 'quiet day' },
    { date: '2026-12-05', word: 'Focused', score: 3.4, note: '' },
    { date: '2025-06-01', word: 'Joyful', score: 4.6, note: '' },
  ];
  const host = document.createElement('div'); document.body.appendChild(host);
  const root = createRoot(host);
  act(() => root.render(<MoodYear open onClose={() => {}} moods={moods} today="2026-12-09" theme={theme} />));
  const dialog = document.querySelector('[role="dialog"]');
  expect(dialog.textContent).toContain('3 days logged');
  expect(dialog.querySelector('[aria-label="Thu 3 Dec: Content · quiet day"]')).toBeTruthy();
  expect(dialog.querySelector('[aria-label="Wed 9 Dec: not logged"]')).toBeTruthy();
  expect(dialog.querySelector('[aria-label="Thu 31 Dec: still to come"]')).toBeTruthy();
  expect(dialog.textContent).toContain('This month you felt most Content (2) and Focused');
  // Back a year
  act(() => dialog.querySelector('[aria-label="Previous year"]').click());
  expect(dialog.textContent).toContain('1 day logged');
  act(() => root.unmount()); host.remove();
});

test('notes: add the module, write something, and it is saved', () => {
  act(() => button(container.querySelector('header'), 'Customise').click());
  act(() => [...container.querySelectorAll('button')].filter(b => b.textContent === '+ Add module')[0].click());
  act(() => [...container.querySelectorAll('[role="menuitem"]')].find(i => i.textContent.startsWith('Notes')).click());
  act(() => button(container.querySelector('header'), 'Done').click());
  const box = container.querySelector('textarea[aria-label="Notes"]');
  expect(box.placeholder).toBe('Phone numbers, ideas, things to remember…');
  act(() => { Simulate.change(box, { target: { value: 'Plumber 07700 900123' } }); });
  expect(saved().notes.text).toBe('Plumber 07700 900123');
  expect(panel('Notes').textContent).toMatch(/Edited \d\d:\d\d/);
});

test('quick add: N anywhere jumps to the new-task box, but not while typing', () => {
  const box = container.querySelector('input[aria-label="New task"]');
  act(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true })); });
  expect(document.activeElement).toBe(box);
  // Typing an n in another box does nothing special
  const note = container.querySelector('textarea, input:not([aria-label="New task"])');
  act(() => note.focus());
  act(() => { note.dispatchEvent(new KeyboardEvent('keydown', { key: 'n', bubbles: true })); });
  expect(document.activeElement).toBe(note);
  expect(panel('Tasks').textContent).toContain('press N anywhere');
});

test('streak milestones: every week, and a big one every 50 days', async () => {
  const { milestone } = await import('../habits');
  expect(milestone(6)).toBeNull();
  expect(milestone(7)).toMatchObject({ big: false, weeks: 1, text: '1 week in a row (7 days). Keep it going!' });
  expect(milestone(21)).toMatchObject({ big: false, weeks: 3 });
  expect(milestone(50)).toMatchObject({ big: true, text: "50 days in a row. That's 7 weeks and 1 day!" });
  expect(milestone(350)).toMatchObject({ big: true, text: "350 days in a row. That's 50 weeks!" });
  expect(milestone(0)).toBeNull();
});

test('habits: + Add habit from the block, with a goal of 3× a week', () => {
  const habits = () => panel('Habits');
  act(() => button(habits(), '+ Add habit').click());
  const name = habits().querySelector('input[aria-label="New habit"]');
  act(() => { Simulate.change(name, { target: { value: 'Gym' } }); });
  act(() => { Simulate.change(habits().querySelector('select[aria-label="How often"]'), { target: { value: 'week-3' } }); });
  act(() => { Simulate.submit(name.closest('form')); });
  const gym = saved().habits.find(h => h.label === 'Gym');
  expect(gym.goal).toEqual({ per: 'week', times: 3 });
  expect(habits().textContent).toContain('0 of 3 this week');
  // Log it: 1 of 3
  const row = [...habits().querySelectorAll('.py-2')].find(r => r.textContent.includes('Gym'));
  act(() => button(row, 'Log today').click());
  expect(habits().textContent).toContain('1 of 3 this week');
});

test('ambient mode: opens from the header or A, a key brings the dashboard back; its setting is in Customise', () => {
  const ambient = () => container.querySelector('[data-ambient]');
  act(() => button(container.querySelector('header'), 'Ambient mode').click());
  expect(ambient().textContent).toMatch(/^Good morning10:00Wednesday 9 December/);
  vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 1));
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' })); });
  expect(ambient()).toBeNull();
  document.activeElement?.blur(); // the weather box starts focused
  // A opens it, but not while typing in a box
  act(() => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a' })); });
  expect(ambient()).toBeTruthy();
  vi.setSystemTime(new Date(2026, 11, 9, 10, 0, 2));
  act(() => { window.dispatchEvent(new MouseEvent('mousedown')); });
  expect(ambient()).toBeNull();
  const input = container.querySelector('input[aria-label="New task"]');
  input.focus();
  act(() => { input.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })); });
  expect(ambient()).toBeNull();
  input.blur();
  // Customise: start after 30 minutes, keep the screen on
  act(() => button(container.querySelector('header'), 'Customise').click());
  const select = [...container.querySelectorAll('select')].find(s => s.closest('div').textContent.includes('Ambient mode'));
  act(() => { Simulate.change(select, { target: { value: '30' } }); });
  expect(saved().ambient).toEqual({ idle: 30, awake: false });
});
