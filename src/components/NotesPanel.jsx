import React, { useEffect, useRef, useState } from 'react';
import { useCopy } from '../copy';
import { useSection } from '../store';

// Quick notes: one scratchpad for phone numbers, ideas and things to
// remember. Saved as you type, in `notes`: { text, editedAt }.
const MAX_ROWS_PX = 360;

const edited = (iso) => {
  if (!iso) return null;
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return today ? `Edited ${time}` : `Edited ${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time}`;
};

export default function NotesPanel() {
  const [notes, setNotes] = useSection('notes');
  const copy = useCopy();
  const box = useRef(null);
  const [text, setText] = useState(notes.text ?? '');

  // Changes made elsewhere (e.g. restoring a backup) show here
  useEffect(() => { if (document.activeElement !== box.current) setText(notes.text ?? ''); }, [notes.text]);

  // Grows with what's written, up to a point, then scrolls
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight + 2, MAX_ROWS_PX)}px`;
  }, [text]);

  const change = (value) => {
    setText(value);
    setNotes({ text: value, editedAt: new Date().toISOString() });
  };

  return (
    <section className="lifeos-card animate-fade-in rounded-xl p-4">
      <h2 className="mb-3 flex items-center justify-between gap-3 font-display text-sm font-semibold text-ink">
        <span>{copy.notes}</span>
        {notes.editedAt && text && <span className="font-sans text-xs font-normal text-ink-faint">{edited(notes.editedAt)}</span>}
      </h2>
      <textarea
        ref={box}
        value={text}
        onChange={e => change(e.target.value)}
        placeholder="Phone numbers, ideas, things to remember…"
        aria-label={copy.notes}
        rows={4}
        spellCheck
        className="block w-full resize-none rounded-md border border-line bg-subtle/60 px-3 py-2 text-sm leading-relaxed text-ink outline-none placeholder:text-ink-faint focus:border-accent focus:bg-surface focus:ring-2 focus:ring-accent/20"
      />
    </section>
  );
}
