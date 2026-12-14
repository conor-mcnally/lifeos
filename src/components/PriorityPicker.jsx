import React, { useEffect, useId, useRef, useState } from 'react';

// A task's priority: a pill that opens a small menu in the theme's colours.
//
// From the keyboard, with the pill focused:
//   ↑ / ↓     change it straight away (no need to open the menu)
//   1 2 3     urgent / soon / low
//   Space     open the menu (then ↑ ↓ and Enter, or Esc)
//   Enter     `onEnter` if given (e.g. add the task), otherwise open the menu
export const PRIORITIES = [
  { id: 'urgent', label: 'Urgent', dot: 'bg-danger',     badge: 'bg-danger-soft text-danger' },
  { id: 'soon',   label: 'Soon',   dot: 'bg-warn',       badge: 'bg-warn-soft text-warn' },
  { id: 'low',    label: 'Low',    dot: 'bg-ink-faint',  badge: 'bg-subtle text-ink-muted' },
];
export const PRIORITY_IDS = PRIORITIES.map(p => p.id);
const byId = (id) => PRIORITIES.find(p => p.id === id) ?? PRIORITIES[1];

export const BADGE_CLASS = 'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium';

export default function PriorityPicker({ value, onChange, onEnter, label = 'Priority', className = '' }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const trigger = useRef(null);
  const list = useRef(null);
  const box = useRef(null);
  const listId = useId();
  const current = byId(value);
  const index = PRIORITIES.indexOf(current);

  // Keep the pill focused after a change, even when the task moves in the list
  const pick = (id, { close = true } = {}) => {
    if (id !== value) onChange(id);
    if (close) setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const step = (by) => pick(PRIORITIES[Math.max(0, Math.min(PRIORITIES.length - 1, index + by))].id, { close: false });

  const openMenu = () => { setActive(index); setOpen(true); };

  useEffect(() => {
    if (!open) return undefined;
    list.current?.focus();
    const onPointer = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    return () => document.removeEventListener('mousedown', onPointer);
  }, [open]);

  const onTriggerKey = (e) => {
    const n = Number(e.key);
    if (e.key === 'ArrowDown' && e.altKey) { e.preventDefault(); openMenu(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (n >= 1 && n <= PRIORITIES.length) { e.preventDefault(); pick(PRIORITIES[n - 1].id, { close: false }); }
    else if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMenu(); }
  };

  const onListKey = (e) => {
    const n = Number(e.key);
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(PRIORITIES.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(PRIORITIES.length - 1); }
    else if (n >= 1 && n <= PRIORITIES.length) { e.preventDefault(); pick(PRIORITIES[n - 1].id); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(PRIORITIES[active].id); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); trigger.current?.focus(); }
    else if (e.key === 'Tab') { setOpen(false); }
  };

  return (
    <div ref={box} className={`relative shrink-0 ${className}`}>
      <button
        ref={trigger}
        type="button"
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onTriggerKey}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`${label}: ${current.label}`}
        title={`${label}: ${current.label} (↑ ↓ to change)`}
        className={`${BADGE_CLASS} ${current.badge} inline-flex items-center gap-1 outline-none ring-accent transition hover:brightness-95 focus-visible:ring-2`}
      >
        {current.label}
        <svg aria-hidden viewBox="0 0 10 10" className={`size-2.5 opacity-60 transition-transform ${open ? 'rotate-180' : ''}`}>
          <path d="M2 4l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && (
        <ul
          ref={list}
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label={label}
          aria-activedescendant={`${listId}-${PRIORITIES[active].id}`}
          onKeyDown={onListKey}
          className="absolute right-0 top-full z-30 mt-1.5 w-40 animate-fade-in rounded-lg border border-line bg-surface p-1 text-sm shadow-lg outline-none"
        >
          {PRIORITIES.map((p, i) => {
            const selected = p.id === current.id;
            return (
              <li
                key={p.id}
                id={`${listId}-${p.id}`}
                role="option"
                aria-selected={selected}
                onMouseEnter={() => setActive(i)}
                onMouseDown={e => e.preventDefault()} // keep focus on the menu
                onClick={() => pick(p.id)}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 ${i === active ? 'bg-subtle text-ink' : 'text-ink-muted'}`}
              >
                <span aria-hidden className={`size-2 rounded-full ${p.dot}`} />
                <span className={`flex-1 ${selected ? 'font-medium text-ink' : ''}`}>{p.label}</span>
                {selected
                  ? <span aria-hidden className="text-xs text-accent">✓</span>
                  : <kbd className="font-sans text-[10px] text-ink-faint">{i + 1}</kbd>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
