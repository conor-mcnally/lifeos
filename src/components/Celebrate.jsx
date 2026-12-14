import React, { useEffect, useState } from 'react';

// A little celebration that pops up at the bottom of the window: streak
// milestones, birthdays, countdown days. Anything can start one:
//   celebrate({ emoji: '🔥', title: '2 weeks of Morning run!', text: '14 days in a row', big })
// Big ones are larger, with confetti, and stay a little longer.
const EVENT = 'lifeos:celebrate';
// Celebrations asked for while the app is still starting up (before the
// pop-up is listening) wait here, so they aren't lost
let listening = false;
let waiting = null;
export const celebrate = (detail) => {
  if (listening) window.dispatchEvent(new CustomEvent(EVENT, { detail }));
  else waiting = detail;
};

// Celebrate something once a day at most (e.g. a birthday, however often
// the app is opened that day). `key` names it, `day` is today's date key.
export function celebrateOnce(key, day, detail) {
  const store = `lifeos:celebrated:${key}`;
  try {
    if (localStorage.getItem(store) === day) return;
    localStorage.setItem(store, day);
  } catch { /* no storage: just celebrate */ }
  celebrate(detail);
}

const CONFETTI = ['accent', 'warn', 'success', 'bar-ice', 'bar-fire', 'bar-void'];

export default function Celebrations() {
  const [shown, setShown] = useState(null);

  useEffect(() => {
    const on = (e) => setShown({ ...e.detail, key: Date.now() });
    window.addEventListener(EVENT, on);
    listening = true;
    if (waiting) { setShown({ ...waiting, key: Date.now() }); waiting = null; }
    return () => { listening = false; window.removeEventListener(EVENT, on); };
  }, []);

  useEffect(() => {
    if (!shown) return undefined;
    const t = setTimeout(() => setShown(null), shown.big ? 7000 : 4500);
    return () => clearTimeout(t);
  }, [shown]);

  if (!shown) return null;
  const { emoji, title, text, big } = shown;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4" role="status" aria-live="polite">
      {big && (
        <div aria-hidden className="confetti fixed inset-0 overflow-hidden">
          {Array.from({ length: 40 }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 37) % 100}%`,
                background: `rgb(var(--${CONFETTI[i % CONFETTI.length]}))`,
                animationDelay: `${(i % 10) * 0.12}s`,
                animationDuration: `${2.4 + (i % 5) * 0.35}s`,
              }}
            />
          ))}
        </div>
      )}
      <button
        key={shown.key}
        type="button"
        onClick={() => setShown(null)}
        title="Close"
        className={`celebrate-pop pointer-events-auto flex items-center gap-3 rounded-2xl border border-line bg-surface text-left shadow-2xl ${big ? 'px-6 py-5' : 'px-4 py-3'}`}
      >
        <span aria-hidden className={big ? 'text-5xl' : 'text-3xl'}>{emoji}</span>
        <span>
          <span className={`block font-display font-semibold text-ink ${big ? 'text-xl' : 'text-base'}`}>{title}</span>
          {text && <span className="block text-sm text-ink-muted">{text}</span>}
        </span>
      </button>
    </div>
  );
}
