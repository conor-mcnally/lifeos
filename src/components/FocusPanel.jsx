import React, { useEffect, useRef, useState } from 'react';
import { useCopy } from '../copy';
import {
  chime, clock, duration, finish, fullLength, isRunning, isStarted, LENGTHS, lengthsOf, LONG_EVERY, MODES,
  pause, reset, roundToday, start, stats, switchMode, timeLeft,
} from '../focus';
import { useSection } from '../store';
import { celebrate } from './Celebrate';
import { Panel } from './ui';

// Focus timer: a pomodoro ring with Focus, Short break and Long break.
// The logic lives in focus.js; this draws it and ticks while it runs.
const RING = 2 * Math.PI * 54;

// When a session ends: a chime, a system notification if the window isn't
// in front, and a pop-up in the app
function announce(ended, next, focus) {
  if (focus.sound !== false) chime();
  const mins = lengthsOf(focus)[next];
  const title = ended === 'focus' ? 'Focus session done' : 'Break over';
  const text = ended === 'focus' ? `Nice work. Take ${mins} minutes.` : 'Ready for another round?';
  celebrate({ emoji: ended === 'focus' ? MODES[next].emoji : '🍅', title, text });
  try {
    if (document.visibilityState !== 'visible' || !document.hasFocus()) {
      if (window.Notification?.permission === 'granted') new window.Notification(title, { body: text, silent: true });
    }
  } catch { /* notifications unavailable */ }
}

function LengthInput({ label, value, onChange }) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm text-ink">
      {label}
      <span className="flex items-center gap-1.5 text-ink-muted">
        <input
          type="number"
          min={1}
          max={180}
          value={value}
          onChange={e => onChange(Math.max(1, Math.min(180, Math.round(Number(e.target.value) || 1))))}
          className="w-16 rounded-md border border-line bg-surface px-2 py-1 text-right tabular-nums text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20"
        />
        min
      </span>
    </label>
  );
}

export default function FocusPanel() {
  const copy = useCopy();
  const [focus, setFocus] = useSection('focus');
  const [editing, setEditing] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const running = isRunning(focus);
  const mode = focus.mode ?? 'focus';

  // Tick while running; when time's up, finish the session. If it ended a
  // while ago (the app was closed), it's finished quietly.
  const announced = useRef(null);
  useEffect(() => {
    if (!running) return undefined;
    const tick = () => {
      const t = new Date();
      setNow(t);
      if (timeLeft(focus, t) > 0 || announced.current === focus.endsAt) return;
      announced.current = focus.endsAt;
      const ended = focus.mode ?? 'focus';
      const next = finish(focus, t);
      setFocus(f => (f.endsAt === focus.endsAt ? finish(f, t) : f));
      if (t - new Date(focus.endsAt) < 60000) announce(ended, next.mode, focus);
    };
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [running, focus, setFocus]);

  // The time left shows in the window's title while it runs
  const left = timeLeft(focus, running ? now : undefined);
  const original = useRef(document.title);
  useEffect(() => {
    if (!running) { document.title = original.current; return undefined; }
    document.title = `${clock(left)} · ${MODES[mode].label}`;
    return undefined;
  }, [running, left, mode]);
  useEffect(() => () => { document.title = original.current; }, []);

  const begin = () => {
    // Ask once for notifications in a browser (the desktop app already can)
    try { if (window.Notification?.permission === 'default' && import.meta.env.MODE !== 'demo') window.Notification.requestPermission(); } catch { /* fine */ }
    setFocus(f => start(f, new Date()));
  };
  const toggle = () => (running ? setFocus(f => pause(f, new Date())) : begin());
  const skip = () => setFocus(f => finish(pause(f, new Date()), new Date(), false));

  const total = fullLength(focus);
  const done = 1 - left / total;
  const round = roundToday(focus, now);
  const { today, weekMinutes } = stats(focus, now);
  const lengths = lengthsOf(focus);
  const setLength = (key, value) => setFocus(f => ({ ...f, lengths: { ...lengthsOf(f), [key]: value }, ...(f.mode === key && !isStarted(f) ? { left: null } : {}) }));

  return (
    <Panel
      title={copy.focus}
      aside={today.sessions ? `${today.sessions} today` : null}
      delay={0.15}
      editing={editing}
      onToggleEdit={() => setEditing(e => !e)}
    >
      {editing ? (
        <div className="space-y-2.5">
          <LengthInput label="Focus" value={lengths.focus} onChange={v => setLength('focus', v)} />
          <LengthInput label="Short break" value={lengths.short} onChange={v => setLength('short', v)} />
          <LengthInput label={`Long break (after every ${LONG_EVERY})`} value={lengths.long} onChange={v => setLength('long', v)} />
          <label className="flex items-center gap-2 pt-1 text-sm text-ink">
            <input type="checkbox" checked={focus.sound !== false} onChange={e => setFocus(f => ({ ...f, sound: e.target.checked }))} className="size-4 accent-accent" />
            Chime when a session ends
          </label>
          {(lengths.focus !== LENGTHS.focus || lengths.short !== LENGTHS.short || lengths.long !== LENGTHS.long) && (
            <button type="button" onClick={() => setFocus(f => ({ ...f, lengths: { ...LENGTHS }, ...(isStarted(f) ? {} : { left: null }) }))} className="text-xs font-medium text-accent hover:underline">
              Back to 25 / 5 / 15
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <div className="mb-3 flex gap-1 rounded-full bg-subtle p-0.5" role="tablist" aria-label="Timer">
            {Object.entries(MODES).map(([key, m]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                onClick={() => mode !== key && setFocus(f => switchMode(f, key))}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${mode === key ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="relative size-40">
            <svg viewBox="0 0 120 120" className="size-full -rotate-90" aria-hidden>
              <circle cx="60" cy="60" r="54" fill="none" strokeWidth="6" className="stroke-subtle" />
              <circle
                cx="60" cy="60" r="54" fill="none" strokeWidth="6" strokeLinecap="round"
                className={`transition-[stroke-dashoffset] duration-300 ${mode === 'focus' ? 'stroke-accent' : 'stroke-success'}`}
                strokeDasharray={RING}
                strokeDashoffset={RING * (1 - done)}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="font-display text-4xl font-semibold tabular-nums text-ink" role="timer" aria-label={`${clock(left)} left`}>{clock(left)}</span>
              <span className="mt-0.5 text-xs text-ink-muted">
                {running ? MODES[mode].label : isStarted(focus) ? 'Paused' : mode === 'focus' ? 'Ready' : 'Break time'}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setFocus(reset)}
              disabled={!isStarted(focus)}
              title="Start again"
              aria-label="Start again"
              className="flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink disabled:invisible"
            >
              ↺
            </button>
            <button
              type="button"
              onClick={toggle}
              className="min-w-24 rounded-full bg-accent px-5 py-2 text-sm font-semibold text-on-accent hover:opacity-90"
            >
              {running ? 'Pause' : isStarted(focus) ? 'Resume' : mode === 'focus' ? 'Start' : 'Start break'}
            </button>
            <button
              type="button"
              onClick={skip}
              title={mode === 'focus' ? 'Skip to the break (not counted)' : 'Skip the break'}
              aria-label={mode === 'focus' ? 'Skip to the break' : 'Skip the break'}
              className="flex size-8 items-center justify-center rounded-full text-ink-muted hover:bg-subtle hover:text-ink"
            >
              ⏭
            </button>
          </div>

          <div className="mt-3 flex w-full items-center justify-between gap-2 text-xs text-ink-muted">
            <span className="flex items-center gap-1" title={`A long break after every ${LONG_EVERY} sessions`}>
              {Array.from({ length: LONG_EVERY }, (_, i) => (
                <span key={i} className={`size-2 rounded-full ${i < round % LONG_EVERY || (round && round % LONG_EVERY === 0 && mode === 'long') ? 'bg-accent' : 'bg-subtle'}`} />
              ))}
            </span>
            <span className="tabular-nums">
              {today.minutes ? `Today ${duration(today.minutes)}` : 'Nothing yet today'}
              {weekMinutes > today.minutes ? ` · week ${duration(weekMinutes)}` : ''}
            </span>
          </div>
        </div>
      )}
    </Panel>
  );
}
