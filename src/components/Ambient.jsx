import React, { useEffect, useRef, useState } from 'react';
import { clock as focusClock, isRunning, MODES, timeLeft } from '../focus';
import { useNowPlaying, useSpotify } from '../spotify';
import { useStore } from '../store';
import { useNow } from '../time';
import { CountdownChip, NextChip, WeatherChip } from './Glance';
import HeaderArt, { PageArt } from './HeaderArt';
import { useCopy } from '../copy';

// Ambient mode: a calm full-screen view for when you step away, or for a
// second screen. A big clock, the weather, what's next, a running focus
// timer and what's playing, on your theme's page. It starts after a few
// minutes with no mouse or keyboard (`ambient.idle`, 0 = only by hand), or
// from the header button or A. Any key, click or real mouse movement ends it.
export const OPEN_AMBIENT = 'lifeos:open-ambient';
export const IDLE_CHOICES = [0, 2, 5, 10, 15, 30, 60];
const MOVE_TO_LEAVE_PX = 40;
const GRACE_MS = 1500;

const typing = (el) => el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
const dialogOpen = () => Boolean(document.querySelector('[role="dialog"], [aria-modal="true"]'));

// Keeps the screen on while ambient mode shows, if you asked for that
function useWakeLock(on) {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return undefined;
    let lock = null;
    let stopped = false;
    const take = async () => {
      if (document.visibilityState !== 'visible') return;
      try { lock = await navigator.wakeLock.request('screen'); if (stopped) lock.release(); } catch { /* not allowed: fine */ }
    };
    take();
    document.addEventListener('visibilitychange', take);
    return () => { stopped = true; document.removeEventListener('visibilitychange', take); lock?.release?.().catch(() => {}); };
  }, [on]);
}

function NowPlaying() {
  const spotify = useSpotify();
  const playing = useNowPlaying(Boolean(spotify?.status?.connected));
  if (!playing?.playing) return null;
  return (
    <div className="flex min-w-0 items-center gap-3">
      {playing.image && <img src={playing.image} alt="" className="size-10 shrink-0 rounded-md" />}
      <div className="min-w-0 text-left">
        <div className="truncate text-sm font-medium text-ink">{playing.name}</div>
        <div className="truncate text-xs text-ink-muted">{playing.artists?.join(', ')}</div>
      </div>
    </div>
  );
}

function FocusLine({ focus, now }) {
  if (!isRunning(focus)) return null;
  const mode = MODES[focus.mode] ? focus.mode : 'focus';
  return (
    <div className="mt-4 flex items-center gap-2 text-ink">
      <span aria-hidden>{MODES[mode].emoji}</span>
      <span className="font-display text-2xl font-semibold tabular-nums">{focusClock(timeLeft(focus, now))}</span>
      <span className="text-sm text-ink-muted">{mode === 'focus' ? 'focus left' : 'break left'}</span>
    </div>
  );
}

function Screen({ onLeave }) {
  const { state } = useStore();
  const copy = useCopy();
  const now = useNow(1000);
  const [hint, setHint] = useState(true);
  useWakeLock(Boolean(state.ambient?.awake));

  // Leave on any key, click, scroll or touch, or the mouse really moving
  useEffect(() => {
    const opened = Date.now();
    let moved = 0;
    let last = null;
    const leave = () => { if (Date.now() - opened > 200) onLeave(); };
    const onMove = (e) => {
      if (Date.now() - opened < GRACE_MS) return;
      if (last) moved += Math.hypot(e.clientX - last.x, e.clientY - last.y);
      last = { x: e.clientX, y: e.clientY };
      if (moved > MOVE_TO_LEAVE_PX) onLeave();
    };
    const onKey = (e) => { e.preventDefault(); leave(); };
    const events = ['mousedown', 'wheel', 'touchstart'];
    events.forEach(n => window.addEventListener(n, leave, { passive: true }));
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousemove', onMove, { passive: true });
    const t = setTimeout(() => setHint(false), 4000);
    return () => {
      events.forEach(n => window.removeEventListener(n, leave));
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousemove', onMove);
      clearTimeout(t);
    };
  }, [onLeave]);

  // The card drifts a little each minute, so nothing sits still on the screen
  const minute = Math.floor(now.getTime() / 60000);
  const drift = { x: Math.sin(minute * 1.7) * 3, y: Math.cos(minute * 1.3) * 3 };

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const date = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  // The theme's own greeting, as in the header ("Lead the pack, Alex")
  const name = state.hero?.name;
  const greeting = copy.titleBeforeName(now.getHours());
  const hello = name ? `${greeting}${name}` : greeting.replace(/,?\s*$/, '');

  return (
    <div className="app-page fixed inset-0 z-[45] cursor-none overflow-hidden" role="dialog" aria-modal="true" aria-label="Ambient mode" data-ambient>
      <PageArt />
      {/* The theme's header art (Koda's husky, the Scrambler bike, POW!…), where the header would be */}
      <div aria-hidden className="absolute inset-x-0 top-0 z-10 mx-auto max-w-[1600px] px-6 pt-5">
        <div className="relative h-14"><HeaderArt /></div>
      </div>
      <div className="relative z-10 flex h-full items-center justify-center p-8">
        <div
          className="lifeos-card ambient-in flex w-full max-w-2xl flex-col items-center rounded-3xl px-10 py-10 text-center transition-transform duration-[20000ms] ease-in-out"
          style={{ transform: `translate(${drift.x}vw, ${drift.y}vh)` }}
        >
          <div className="mb-3 font-display text-lg font-semibold text-ink-muted">{hello}</div>
          <div className="font-display font-semibold leading-none tracking-tight text-ink tabular-nums" style={{ fontSize: 'clamp(5rem, 16vw, 11rem)' }}>
            {hh}<span className="ambient-colon">:</span>{mm}
          </div>
          <div className="mt-3 text-lg text-ink-muted">{date}</div>
          <FocusLine focus={state.focus} now={now} />
          <div className="mt-6 flex flex-wrap justify-center gap-2" style={{ zoom: 1.15 }}>
            <WeatherChip place={state.weather?.place} />
            <NextChip routine={state.schedule} now={now} />
            <CountdownChip countdowns={state.countdowns} now={now} />
          </div>
          <div className="mt-5 flex max-w-full justify-center empty:hidden"><NowPlaying /></div>
        </div>
      </div>
      <p className={`absolute inset-x-0 bottom-6 z-10 text-center transition-opacity duration-1000 ${hint ? 'opacity-100' : 'opacity-0'}`}>
        <span className="rounded-full bg-surface/90 px-3 py-1 text-xs text-ink-muted shadow">Move the mouse or press any key to go back</span>
      </p>
    </div>
  );
}

export default function Ambient({ paused }) {
  const { state } = useStore();
  const [on, setOn] = useState(false);
  const idle = state.ambient?.idle ?? 10;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  // From the header button, or A anywhere (not while typing)
  useEffect(() => {
    const open = () => setOn(true);
    const onKey = (e) => {
      if (e.key !== 'a' && e.key !== 'A') return;
      if (e.metaKey || e.ctrlKey || e.altKey || typing(document.activeElement) || dialogOpen()) return;
      e.preventDefault();
      setOn(true);
    };
    window.addEventListener(OPEN_AMBIENT, open);
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener(OPEN_AMBIENT, open); window.removeEventListener('keydown', onKey); };
  }, []);

  // After `idle` minutes with no mouse, keyboard or scrolling
  useEffect(() => {
    if (!idle || on) return undefined;
    let last = Date.now();
    const active = () => { last = Date.now(); };
    const events = ['mousemove', 'mousedown', 'keydown', 'wheel', 'touchstart', 'focus'];
    events.forEach(n => window.addEventListener(n, active, { passive: true }));
    const timer = setInterval(() => {
      if (Date.now() - last < idle * 60000) return;
      if (pausedRef.current || dialogOpen() || typing(document.activeElement)) { last = Date.now(); return; }
      setOn(true);
    }, 5000);
    return () => { events.forEach(n => window.removeEventListener(n, active)); clearInterval(timer); };
  }, [idle, on]);

  return on ? <Screen onLeave={() => setOn(false)} /> : null;
}

// The setting, shown while customising
export function AmbientSetting({ ambient, setAmbient }) {
  const idle = ambient?.idle ?? 10;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-ink">
      <span className="font-medium">☾ Ambient mode</span>
      <label className="flex items-center gap-2 text-ink-muted">
        Starts after
        <select
          value={idle}
          onChange={e => setAmbient(a => ({ ...a, idle: Number(e.target.value) }))}
          className="rounded-md border border-line bg-surface px-2 py-1 text-ink outline-none focus:border-accent"
        >
          {IDLE_CHOICES.map(m => <option key={m} value={m}>{m ? `${m} min away` : 'Never (only by hand)'}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-2 text-ink-muted">
        <input type="checkbox" checked={Boolean(ambient?.awake)} onChange={e => setAmbient(a => ({ ...a, awake: e.target.checked }))} className="size-4 accent-accent" />
        Keep the screen on while it shows
      </label>
      <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_AMBIENT))} className="ml-auto text-xs font-medium text-accent hover:underline">
        Try it (A)
      </button>
    </div>
  );
}
