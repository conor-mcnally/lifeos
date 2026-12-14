import React, { useState } from 'react';
import { useCopy } from '../copy';
import { useSection } from '../store';
import { addDays, dateKey, useNow } from '../time';
import { quadrantLabel, wordInfo } from '../moodmeter';
import { paint, useMoodTheme } from '../moodColours';
import MoodMap from './MoodMap';
import { Panel } from './ui';

// Today's mood, picked from the mood meter map (see MoodMap), with an
// optional note. One entry per day, kept forever in `moods`:
//   { date, word, score, note }   score: how pleasant, 1–5 (see moodmeter.js)
// Entries from before the map have a score and no word; they still show.

// The faces moods used to be picked with (older entries, and the review's average)
export const MOODS = [
  { score: 1, emoji: '😞', label: 'Awful' },
  { score: 2, emoji: '😕', label: 'Low' },
  { score: 3, emoji: '😐', label: 'Okay' },
  { score: 4, emoji: '🙂', label: 'Good' },
  { score: 5, emoji: '😄', label: 'Great' },
];
const faceFor = (score) => MOODS.find(m => m.score === Math.round(score));

// How a day's entry looks: a word in its colour, or an older entry's face
function describe(entry, theme) {
  const w = wordInfo(entry?.word);
  if (w) return { text: w.word, ...paint(theme, w), quad: w.quad };
  const face = entry?.score != null ? faceFor(entry.score) : null;
  return face ? { text: face.label, emoji: face.emoji } : null;
}

// The week in a word or two
const SHORT = { red: 'tense', yellow: 'upbeat', green: 'calm', blue: 'low' };

const dayName = (day) => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

export default function MoodPanel() {
  const [moods, setMoods] = useSection('moods');
  const copy = useCopy();
  const theme = useMoodTheme();
  const today = dateKey(useNow(60 * 1000));
  const entry = moods.find(m => m.date === today);
  const [changing, setChanging] = useState(false);
  const [note, setNote] = useState(null); // text being typed, or null
  const chosen = describe(entry, theme);
  const picking = changing || !chosen;

  // Set fields on today's entry (creating it if needed)
  const setToday = (patch) => setMoods(list => {
    const existing = list.find(m => m.date === today);
    if (existing) return list.map(m => (m.date === today ? { ...m, ...patch } : m));
    return [...list, { date: today, score: null, note: '', ...patch }];
  });

  const choose = (word) => {
    setToday({ word, score: wordInfo(word).score });
    setChanging(false);
  };
  const clear = () => {
    setMoods(list => list
      .map(m => (m.date === today ? { date: m.date, score: null, note: m.note ?? '' } : m))
      .filter(m => m.date !== today || m.note));
    setChanging(false);
  };
  const saveNote = () => {
    if (note !== null && note.trim() !== (entry?.note ?? '')) setToday({ note: note.trim() });
    setNote(null);
  };

  // The map opens on today's word, or the last one you picked
  const lastWord = [...moods].sort((a, b) => b.date.localeCompare(a.date)).find(m => wordInfo(m.word))?.word;

  // The last 7 days, oldest first
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map(day => ({
    day,
    letter: new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'narrow' }),
    mood: describe(moods.find(m => m.date === day), theme),
  }));
  const counts = {};
  for (const d of week) if (d.mood?.quad) counts[d.mood.quad] = (counts[d.mood.quad] ?? 0) + 1;
  const mostly = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const logged = week.filter(d => d.mood).length;

  return (
    <Panel title={copy.mood} delay={0.1}>
      {picking ? (
        <>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-sm text-ink-muted">How are you feeling today?</p>
            {chosen && (
              <button type="button" onClick={() => setChanging(false)} className="rounded px-1 text-xs font-medium text-ink-muted hover:bg-subtle hover:text-ink">
                Keep {chosen.text}
              </button>
            )}
          </div>
          <MoodMap start={entry?.word ?? lastWord} onChoose={choose} className="h-72" />
        </>
      ) : (
        <div className="flex items-center gap-3">
          {chosen.emoji ? (
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-subtle text-2xl" aria-hidden>{chosen.emoji}</span>
          ) : (
            <span className="size-12 shrink-0 rounded-full shadow-[0_0_0_3px_rgb(var(--surface)),0_0_0_4px_rgb(var(--line-strong)),0_4px_12px_rgb(0_0_0/0.15)]" style={{ background: chosen.bg }} aria-hidden />
          )}
          <div className="min-w-0 flex-1">
            <div className="text-xs text-ink-muted">Today you feel</div>
            <div className="truncate font-display text-xl font-semibold text-ink">{chosen.text}</div>
            {chosen.quad && <div className="text-xs text-ink-muted">{quadrantLabel(chosen.quad)}</div>}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <button type="button" onClick={() => setChanging(true)} className="rounded-md border border-line px-2.5 py-1 text-xs font-medium text-ink hover:border-accent">
              Change
            </button>
            <button type="button" onClick={clear} className="rounded px-1 text-xs text-ink-faint hover:text-danger">
              Clear
            </button>
          </div>
        </div>
      )}

      <input
        type="text"
        value={note ?? entry?.note ?? ''}
        onChange={e => setNote(e.target.value)}
        onBlur={saveNote}
        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
        placeholder="Add a note (optional)"
        aria-label="Mood note"
        className="mt-3 w-full rounded-md border border-line-strong bg-surface px-2 py-1 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-accent focus:ring-2 focus:ring-accent/20"
      />

      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="flex gap-1" role="list" aria-label="Last 7 days">
          {week.map(d => (
            <div key={d.day} role="listitem" className="flex w-7 flex-col items-center" title={`${dayName(d.day)}: ${d.mood ? d.mood.text : 'not logged'}`}>
              {d.mood?.emoji && <span className="text-base leading-none">{d.mood.emoji}</span>}
              {d.mood && !d.mood.emoji && <span className="size-4 rounded-full ring-1 ring-line-strong" style={{ background: d.mood.bg }} />}
              {!d.mood && <span className="flex size-4 items-center justify-center text-ink-faint">·</span>}
              <span className="sr-only">{dayName(d.day)}: {d.mood ? d.mood.text : 'not logged'}</span>
              <span aria-hidden className={`mt-1 text-xs ${d.day === today ? 'font-bold text-accent' : 'text-ink-faint'}`}>{d.letter}</span>
            </div>
          ))}
        </div>
        <div className="text-right text-xs text-ink-muted">
          {mostly ? <span title={`Mostly ${quadrantLabel(mostly).toLowerCase()} this week`}>Mostly {SHORT[mostly]}</span> : logged ? `${logged} logged this week` : 'No moods this week'}
        </div>
      </div>
    </Panel>
  );
}
