import React, { useEffect, useRef, useState } from 'react';
import { useSection } from '../store';
import { isThemed, THEMES } from '../themes';

// A tiny dashboard card drawn in the given theme. Setting data-theme on the
// element gives it that theme's colours and fonts, whatever the page is using.
// 'system' shows light on the left half and dark on the right.
function Preview({ id }) {
  if (id === 'system') {
    return (
      <div aria-hidden className="relative">
        <MiniCard id="light" />
        <div className="absolute inset-0 [clip-path:inset(0_0_0_50%)]">
          <MiniCard id="dark" />
        </div>
      </div>
    );
  }
  return <MiniCard id={id} />;
}

function MiniCard({ id }) {
  return (
    <div data-theme={id} aria-hidden className="app-page overflow-hidden rounded-md border border-line p-1.5">
      {/* the theme's header backdrop, if it has one */}
      <div className="header-backdrop -mx-1.5 -mt-1.5 mb-1 h-2" />
      <div className="rounded border border-line bg-surface p-1.5">
        <div className="font-display text-[11px] font-semibold leading-none text-ink">Aa</div>
        <div className="mt-1 font-sans text-[9px] leading-none text-ink-muted">Habits</div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-subtle">
          <div className="h-full w-2/3 rounded-full bg-accent" />
        </div>
        <div className="mt-1.5 flex gap-1">
          <span className="size-1.5 rounded-full bg-success" />
          <span className="size-1.5 rounded-full bg-warn" />
          <span className="size-1.5 rounded-full bg-danger" />
        </div>
      </div>
    </div>
  );
}

export default function ThemePicker() {
  const [theme, setTheme] = useSection('theme');
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const current = THEMES.find(t => t.id === theme) ?? THEMES[0];

  // Close on a click outside or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className="flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-accent hover:text-ink"
      >
        <span aria-hidden className="text-sm leading-none">◐</span>
        {current.name}
        <span aria-hidden className="text-[10px]">▾</span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a theme"
          className="absolute right-0 top-full z-20 mt-2 max-h-[80vh] w-[26rem] overflow-y-auto rounded-xl border border-line bg-surface p-3 shadow-lg"
        >
          {[
            { title: 'Colours', about: 'A different look', list: THEMES.filter(t => !isThemed(t)) },
            { title: 'Themed', about: 'Renames things too, for fun', list: THEMES.filter(isThemed) },
          ].map(group => (
            <div key={group.title} className="mb-3 last:mb-0">
              <div className="mb-2 flex items-baseline gap-2 text-xs">
                <span className="font-semibold text-ink">{group.title}</span>
                <span className="text-ink-faint">{group.about}</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {group.list.map(t => {
                  const selected = t.id === current.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => { setTheme(t.id); setOpen(false); }}
                      aria-pressed={selected}
                      className={`rounded-lg p-1.5 text-left ring-2 transition ${
                        selected ? 'ring-accent' : 'ring-transparent hover:ring-line-strong'
                      }`}
                    >
                      <Preview id={t.id} />
                      <div className="mt-1.5 flex items-center justify-between px-0.5 text-xs font-medium text-ink">
                        {t.name}
                        {selected && <span className="text-accent">✓</span>}
                      </div>
                      {t.copy && <div className="truncate px-0.5 text-[10px] text-ink-faint">{t.copy.habits}</div>}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
