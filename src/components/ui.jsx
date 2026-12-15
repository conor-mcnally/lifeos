import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// ── Panel ──────────────────────────────────────────────────
// Card shared by every dashboard section.
// `delay` (seconds) staggers the fade-in; `aside` sits on the right of the title.
// Pass `onToggleEdit` to show an Edit / Done switch in the title bar.
export function Panel({ title, aside, delay = 0, editing = false, onToggleEdit, children }) {
  return (
    <section
      className="lifeos-card animate-fade-in rounded-xl p-4"
      style={{ animationDelay: `${delay}s` }}
    >
      <h2 className="mb-3 flex items-center gap-3 font-display text-sm font-semibold text-ink">
        <span className="flex-1">{title}</span>
        {aside != null && <span className="text-xs font-medium text-ink-muted">{aside}</span>}
        {onToggleEdit && (
          <button
            type="button"
            onClick={onToggleEdit}
            className={`rounded-md px-2 py-0.5 text-xs font-medium transition-colors ${
              editing ? 'bg-accent font-sans text-on-accent hover:bg-accent/90' : 'font-sans text-ink-muted hover:bg-subtle hover:text-ink'
            }`}
          >
            {editing ? 'Done' : 'Edit'}
          </button>
        )}
      </h2>

      {children}
    </section>
  );
}

// ── Progress bar ───────────────────────────────────────────

// Keys match the colour names stored in your data; the colours themselves
// come from the theme. Written out in full so Tailwind can find every class.
const FILL = {
  ice:   'bg-bar-ice',
  fire:  'bg-bar-fire',
  void:  'bg-bar-void',
  storm: 'bg-bar-storm',
  gold:  'bg-bar-gold',
};
const COLOR_NAMES = { ice: 'blue', fire: 'orange', void: 'purple', storm: 'teal', gold: 'yellow' };
export const BAR_COLORS = Object.keys(FILL);

// Progress bar. `value` is 0–100.
export function ProgressBar({ value, color = 'ice', className = '' }) {
  const width = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
  return (
    <div className={`h-2 overflow-hidden rounded-full bg-subtle ${className}`}>
      <div
        className={`h-full rounded-full transition-[width] duration-500 ${FILL[color] ?? FILL.ice}`}
        style={{ width: `${width}%` }}
      />
    </div>
  );
}

// Progress bar you set directly: click or drag along it (5% steps), or focus
// it and use the arrow keys / Home / End.
export function ProgressSlider({ value, onChange, color = 'ice', label, className = '' }) {
  const track = useRef(null);
  const pct = Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;

  const fromPointer = (e) => {
    const box = track.current.getBoundingClientRect();
    const raw = box.width > 0 ? ((e.clientX - box.left) / box.width) * 100 : pct;
    const next = Math.max(0, Math.min(100, Math.round(raw / 5) * 5));
    if (next !== pct) onChange(next);
  };

  const onKeyDown = (e) => {
    const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    let next = null;
    if (step) next = pct + step;
    if (e.key === 'Home') next = 0;
    if (e.key === 'End') next = 100;
    if (next === null) return;
    e.preventDefault();
    next = Math.max(0, Math.min(100, next));
    if (next !== pct) onChange(next);
  };

  return (
    <div
      ref={track}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
      aria-valuetext={`${pct}%`}
      title="Click or drag to set progress"
      onPointerDown={e => { e.currentTarget.setPointerCapture?.(e.pointerId); fromPointer(e); }}
      onPointerMove={e => { if (e.buttons === 1) fromPointer(e); }}
      onKeyDown={onKeyDown}
      className={`group relative cursor-pointer touch-none py-1.5 outline-none ${className}`}
    >
      <div className="h-2 rounded-full bg-subtle group-hover:bg-line group-focus-visible:ring-2 group-focus-visible:ring-accent/40">
        <div className={`h-full rounded-full ${FILL[color] ?? FILL.ice}`} style={{ width: `${pct}%` }} />
      </div>
      {/* Handle: shows on hover / focus */}
      <div
        className="pointer-events-none absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-ink opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        style={{ left: `${pct}%` }}
      />
    </div>
  );
}

export function ColorSwatch({ color, onClick }) {
  const name = COLOR_NAMES[color] ?? color;
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Colour: ${name} (click to change)`}
      aria-label={`Change colour, currently ${name}`}
      className={`size-4 shrink-0 rounded-full ring-1 ring-line-strong ring-offset-1 ring-offset-surface ${FILL[color] ?? FILL.ice}`}
    />
  );
}

// ── Form fields ────────────────────────────────────────────

const FIELD =
  'min-w-0 rounded-md border border-line-strong bg-surface px-2 py-1 text-sm text-ink outline-none ' +
  'placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/20';

export const TextField = React.forwardRef(function TextField({ value, onChange, className = '', ...props }, ref) {
  return (
    <input
      ref={ref}
      type="text"
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`${FIELD} ${className}`}
      {...props}
    />
  );
});

// Native time picker; value is "HH:MM" (24-hour) or "".
export function TimeField({ value, onChange, className = '', ...props }) {
  return (
    <input
      type="time"
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`${FIELD} tabular-nums ${className}`}
      {...props}
    />
  );
}

// Native date picker; value is "YYYY-MM-DD" or "".
export function DateField({ value, onChange, className = '', ...props }) {
  return (
    <input
      type="date"
      value={value}
      onChange={e => onChange(e.target.value)}
      className={`${FIELD} tabular-nums ${className}`}
      {...props}
    />
  );
}

// What a typed amount means, the way people actually type them: "£4.50",
// "4.50", " 12 ", "1,200" (thousands) and "2,10" (a decimal comma) all work.
// NaN when it isn't a number.
export function parseAmount(text) {
  let t = String(text ?? '').replace(/[£$€\s]/g, '');
  if (t === '') return NaN;
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, '');
  else if (/^-?\d*,\d+$/.test(t)) t = t.replace(',', '.');
  return Number(t);
}

function toNumber(text, min, max) {
  if (text.trim() === '') return null;
  const n = parseAmount(text);
  if (!Number.isFinite(n)) return null;
  return Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n));
}

// Number input that lets you type freely (e.g. "1." on the way to "1.5")
// and saves every valid number as you go.
export function NumberField({ value, onChange, min, max, className = '', ...props }) {
  const [draft, setDraft] = useState(null); // null while not focused
  return (
    <input
      type="text"
      inputMode="decimal"
      value={draft ?? String(value)}
      onFocus={() => setDraft(String(value))}
      onChange={e => {
        setDraft(e.target.value);
        const n = toNumber(e.target.value, min, max);
        if (n !== null) onChange(n);
      }}
      onBlur={() => setDraft(null)}
      className={`${FIELD} tabular-nums ${className}`}
      {...props}
    />
  );
}

// Text that turns into an input when clicked. Enter or clicking away saves,
// Escape cancels. `children` is what shows when not editing (defaults to value).
export function InlineEdit({ value, onSave, onClear, type = 'text', min, max, label, className = '', inputClassName = '', children }) {
  const [draft, setDraft] = useState(null);
  const inputRef = useRef(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (draft !== null && inputRef.current && document.activeElement !== inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [draft]);

  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => { cancelled.current = false; setDraft(String(value)); }}
        title={`Click to edit ${label}`}
        className={`cursor-text rounded decoration-line-strong decoration-dashed underline-offset-4 hover:underline ${className}`}
      >
        {children ?? value}
      </button>
    );
  }

  const commit = () => {
    if (!cancelled.current) {
      if (onClear && draft.trim() === '') {
        onClear();
      } else if (type === 'number') {
        const n = toNumber(draft, min, max);
        if (n !== null) onSave(n);
      } else if (draft.trim()) {
        onSave(draft.trim());
      }
    }
    setDraft(null);
  };

  return (
    <input
      ref={inputRef}
      type="text"
      inputMode={type === 'number' ? 'decimal' : undefined}
      aria-label={label}
      value={draft}
      onChange={e => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={e => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') { cancelled.current = true; e.currentTarget.blur(); }
      }}
      className={`${FIELD} ${inputClassName}`}
    />
  );
}

// Items added in edit mode start unnamed; when you press Done, ones you
// never named are dropped rather than left as blank rows.
export const named = (item) => String(item.label ?? '').trim() !== '';

// ── Buttons ────────────────────────────────────────────────

export function RemoveButton({ label, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Remove ${label}`}
      title="Remove"
      className="flex size-7 shrink-0 items-center justify-center rounded-md text-base leading-none text-ink-faint transition-colors hover:bg-danger-soft hover:text-danger"
    >
      ×
    </button>
  );
}

// ── Dialogs ────────────────────────────────────────────────

// Styles for forms inside dialogs
export const FORM_FIELD =
  'w-full rounded-md border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none ' +
  'placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/20';
export const PRIMARY_BUTTON =
  'rounded-md bg-accent px-4 py-2 text-sm font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50';
export const SECONDARY_BUTTON =
  'rounded-md border border-line px-4 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50';

export function ErrorText({ children }) {
  return children ? <p role="alert" className="rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">{children}</p> : null;
}

// Centred dialog over a dimmed page. Closes on ×, Escape or a click outside.
// Drawn at the end of the page (a portal), so it covers the whole window even
// when opened from inside a block (a block's fade-in would otherwise shrink
// the dimmed overlay to the block).
export function Modal({ open, onClose, title, id, className = 'max-w-sm', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        className={`max-h-[90vh] w-full overflow-y-auto rounded-xl border border-line bg-surface p-5 shadow-xl ${className}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 id={`${id}-title`} className="font-display text-base font-semibold text-ink">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex size-7 items-center justify-center rounded-md text-lg text-ink-faint hover:bg-subtle hover:text-ink"
          >
            ×
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// "Log today" pill: outlined until pressed, then green with a ✓.
// Used by Habits (one shared look for "done today").
export function LogButton({ done, onClick, label, doneLabel, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={done}
      title={title ?? (done ? 'Logged for today (click to undo)' : 'Log today')}
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
        done
          ? 'bg-success text-on-accent'
          : 'border border-line-strong text-ink-muted hover:border-accent hover:text-accent'
      }`}
    >
      {done ? `✓ ${doneLabel}` : label}
    </button>
  );
}

export function AddButton({ children, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mt-3 w-full rounded-md border border-dashed border-line-strong py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
    >
      + {children}
    </button>
  );
}
