// Focus timer (pomodoro): focus for 25 minutes, a 5 minute break, and a
// longer break after every 4th session. Saved in `focus`, so a running timer
// carries on through a reload or a restart of the app:
//   { lengths: { focus, short, long } (minutes), sound,
//     mode: 'focus' | 'short' | 'long',
//     endsAt (ISO, while running) | left (ms, while paused) | neither (not started),
//     round: { date, n } (sessions done towards the long break),
//     log: { 'YYYY-MM-DD': { sessions, minutes } } }
// Everything here is pure: it takes the saved value and returns the new one.
import { dateKey } from './time';

export const MODES = {
  focus: { label: 'Focus', emoji: '🍅' },
  short: { label: 'Short break', emoji: '☕' },
  long: { label: 'Long break', emoji: '🌿' },
};
export const LENGTHS = { focus: 25, short: 5, long: 15 };
export const LONG_EVERY = 4;
const KEEP_DAYS = 120;

export const lengthsOf = (focus) => ({ ...LENGTHS, ...focus?.lengths });
export const fullLength = (focus, mode = focus?.mode ?? 'focus') => lengthsOf(focus)[mode] * 60000;
export const isRunning = (focus) => Boolean(focus?.endsAt);
// Started, and not back at the beginning (running or paused part-way)
export const isStarted = (focus) => isRunning(focus) || focus?.left != null;

// Milliseconds left in the current session
export function timeLeft(focus, now = new Date()) {
  if (isRunning(focus)) return Math.max(0, new Date(focus.endsAt) - now);
  return focus?.left ?? fullLength(focus);
}

export const start = (focus, now = new Date()) =>
  isRunning(focus) ? focus : { ...focus, endsAt: new Date(now.getTime() + timeLeft(focus, now)).toISOString(), left: null };

export const pause = (focus, now = new Date()) =>
  isRunning(focus) ? { ...focus, endsAt: null, left: timeLeft(focus, now) } : focus;

export const reset = (focus) => ({ ...focus, endsAt: null, left: null });

export const switchMode = (focus, mode) => ({ ...focus, mode, endsAt: null, left: null });

// Sessions done today towards the long break (resets each day)
export const roundToday = (focus, now = new Date()) =>
  focus?.round?.date === dateKey(now) ? focus.round.n : 0;

// A session has finished (or been skipped, with `counted` false). A finished
// focus session is logged, and the next one is a break, waiting to start:
// a long break after every 4th, a short one otherwise. After a break,
// focus is next.
export function finish(focus, now = new Date(), counted = true) {
  const mode = focus.mode ?? 'focus';
  if (mode !== 'focus') return { ...switchMode(focus, 'focus'), last: { mode, at: now.toISOString() } };
  const today = dateKey(now);
  let log = focus.log ?? {};
  let n = roundToday(focus, now);
  if (counted) {
    const day = log[today] ?? { sessions: 0, minutes: 0 };
    log = prune({ ...log, [today]: { sessions: day.sessions + 1, minutes: day.minutes + lengthsOf(focus).focus } }, now);
    n += 1;
  }
  const next = counted && n % LONG_EVERY === 0 ? 'long' : 'short';
  return { ...switchMode(focus, next), log, round: { date: today, n }, last: { mode, at: now.toISOString() } };
}

function prune(log, now) {
  const cutoff = dateKey(new Date(now.getTime() - KEEP_DAYS * 864e5));
  return Object.fromEntries(Object.entries(log).filter(([d]) => d >= cutoff));
}

// { sessions, minutes } done today, and over the last 7 days
export function stats(focus, now = new Date()) {
  const log = focus?.log ?? {};
  const today = log[dateKey(now)] ?? { sessions: 0, minutes: 0 };
  let week = 0;
  for (let i = 0; i < 7; i++) week += log[dateKey(new Date(now.getTime() - i * 864e5))]?.minutes ?? 0;
  return { today, weekMinutes: week };
}

// 1500000 → "25:00"; an hour or more → "1:05:00"
export function clock(ms) {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (x) => String(x).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

// 75 → "1h 15m", 50 → "50 min"
export function duration(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}

// A soft two-note chime when a session ends (no sound file needed)
export function chime() {
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [[659.25, 0], [880, 0.18]].forEach(([freq, delay]) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + delay;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.18, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 1.2);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 1.3);
    });
    setTimeout(() => ctx.close(), 2000);
  } catch { /* no audio: the pop-up still shows */ }
}
