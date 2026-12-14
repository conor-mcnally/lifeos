// Focus timer: start, pause, finish (a long break after every 4th session),
// skipping, the day's log, and the block itself running through a session.
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import FocusPanel from '../components/FocusPanel';
import { clock, duration, finish, isStarted, pause, reset, roundToday, start, stats, switchMode, timeLeft } from '../focus';

const at = (hhmm, day = 17) => new Date(`2026-12-${day}T${hhmm}:00`);

test('start, pause and resume keep the time left', () => {
  let f = { mode: 'focus' };
  expect(timeLeft(f)).toBe(25 * 60000);
  f = start(f, at('09:00'));
  expect(timeLeft(f, at('09:10'))).toBe(15 * 60000);
  f = pause(f, at('09:10'));
  expect(isStarted(f)).toBe(true);
  expect(timeLeft(f, at('11:00'))).toBe(15 * 60000); // paused: time stands still
  f = start(f, at('11:00'));
  expect(f.endsAt).toBe(at('11:15').toISOString());
  expect(reset(f)).toMatchObject({ endsAt: null, left: null });
  expect(timeLeft(switchMode(f, 'short'))).toBe(5 * 60000);
});

test('sessions are logged, with a long break after every 4th', () => {
  let f = { mode: 'focus', lengths: { focus: 50 } };
  const modes = [];
  for (let i = 0; i < 4; i++) {
    f = finish(f, at('10:00'));
    modes.push(f.mode);
    f = finish(f, at('10:05')); // the break ends
    expect(f.mode).toBe('focus');
  }
  expect(modes).toEqual(['short', 'short', 'short', 'long']);
  expect(roundToday(f, at('12:00'))).toBe(4);
  expect(roundToday(f, at('09:00', 18))).toBe(0); // a new day starts again
  expect(stats(f, at('12:00')).today).toEqual({ sessions: 4, minutes: 200 });
  // Skipping isn't counted
  const skipped = finish({ mode: 'focus' }, at('10:00'), false);
  expect(skipped.mode).toBe('short');
  expect(skipped.log).toEqual({});
});

test('the week adds up, and old days are dropped', () => {
  const f = { mode: 'focus', log: { '2026-12-16': { sessions: 2, minutes: 50 }, '2026-12-10': { sessions: 1, minutes: 25 }, '2026-01-01': { sessions: 1, minutes: 25 } } };
  expect(stats(f, at('12:00')).weekMinutes).toBe(50);
  expect(Object.keys(finish(f, at('12:00')).log)).toEqual(['2026-12-16', '2026-12-10', '2026-12-17']);
});

test('formatting', () => {
  expect(clock(25 * 60000)).toBe('25:00');
  expect(clock(61500)).toBe('01:02');
  expect(clock(65 * 60000)).toBe('1:05:00');
  expect(duration(50)).toBe('50 min');
  expect(duration(75)).toBe('1h 15m');
  expect(duration(120)).toBe('2h');
});

describe('the Focus block', () => {
  let container;
  let root;
  beforeEach(async () => {
    vi.useFakeTimers({ now: at('09:00'), toFake: ['Date', 'setInterval', 'clearInterval'] });
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => { root.render(<StoreProvider><FocusPanel /></StoreProvider>); });
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
  });
  afterEach(() => { act(() => root.unmount()); container.remove(); vi.useRealTimers(); });

  const button = (name) => [...container.querySelectorAll('button')].find(b => b.textContent === name);
  const timer = () => container.querySelector('[role="timer"]').textContent;

  test('runs a session, then offers the break', () => {
    expect(timer()).toBe('25:00');
    act(() => button('Start').click());
    act(() => { vi.advanceTimersByTime(60000); });
    expect(timer()).toBe('24:00');
    expect(document.title).toBe('24:00 · Focus');
    act(() => button('Pause').click());
    act(() => { vi.advanceTimersByTime(5 * 60000); });
    expect(timer()).toBe('24:00');
    act(() => button('Resume').click());
    act(() => { vi.advanceTimersByTime(24 * 60000 + 500); });
    expect(timer()).toBe('05:00');
    expect(button('Start break')).toBeTruthy();
    expect(container.textContent).toContain('Today 25 min');
    expect(container.querySelector('h2').textContent).toContain('1 today');
  });

  test('a running timer carries on after the app is closed and opened again', async () => {
    act(() => button('Start').click());
    act(() => root.unmount());
    vi.setSystemTime(at('09:10'));
    root = createRoot(container);
    await act(async () => { root.render(<StoreProvider><FocusPanel /></StoreProvider>); });
    await act(async () => { await new Promise(r => setTimeout(r, 0)); });
    expect(timer()).toBe('15:00');
    expect(button('Pause')).toBeTruthy();
  });

  test('lengths can be changed in Edit', () => {
    act(() => button('Edit').click());
    const input = container.querySelector('input[type="number"]');
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '50');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(button('Back to 25 / 5 / 15')).toBeTruthy();
    act(() => button('Done').click());
    expect(timer()).toBe('50:00');
  });
});
