import React, { useEffect, useRef, useState } from 'react';
import { OPEN_MOOD } from './Glance';
import { useCopy } from '../copy';
import { useSection } from '../store';
import { addDays, dateKey, useNow } from '../time';
import { quadrantLabel, wordInfo } from '../moodmeter';
import { paint, quadrantInk, useMoodTheme } from '../moodColours';
import MoodMap from './MoodMap';
import { Modal, Panel } from './ui';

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
  const [review, setReview] = useState(false);
  const [editing, setEditing] = useState(false);
  const [nudge, setNudge] = useSection('moodNudge');
  const top = useRef(null);

  // "How was today?" in the strip under the header opens the picker here
  useEffect(() => {
    const open = () => {
      setEditing(false);
      setChanging(true);
      top.current?.closest('section')?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    };
    window.addEventListener(OPEN_MOOD, open);
    return () => window.removeEventListener(OPEN_MOOD, open);
  }, []);
  // The map only opens when asked: a closed block looks calmer on the dashboard
  const picking = changing;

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
    <Panel title={copy.mood} delay={0.1} editing={editing} onToggleEdit={() => setEditing(e => !e)}>
      <div ref={top} />
      {editing ? (
        <div className="space-y-2 text-sm">
          <label className="flex items-center gap-2 text-ink">
            <input type="checkbox" checked={Boolean(nudge?.time)} onChange={e => setNudge({ time: e.target.checked ? '19:00' : '' })} className="accent-[rgb(var(--accent))]" />
            Remind me in the evening if I haven't picked a mood
          </label>
          {nudge?.time && (
            <label className="flex items-center gap-2 pl-6 text-ink-muted">
              From
              <input
                type="time"
                value={nudge.time}
                onChange={e => e.target.value && setNudge({ time: e.target.value })}
                aria-label="Reminder time"
                className="rounded-md border border-line-strong bg-surface px-1.5 py-0.5 text-sm text-ink outline-none focus:border-accent"
              />
            </label>
          )}
          <p className="text-xs text-ink-faint">The reminder shows in {copy.glance.toLowerCase()} under the header. Click it to choose your mood.</p>
        </div>
      ) : picking ? (
        <>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="text-sm text-ink-muted">How are you feeling today?</p>
            <button type="button" onClick={() => setChanging(false)} className="rounded px-1 text-xs font-medium text-ink-muted hover:bg-subtle hover:text-ink">
              {chosen ? `Keep ${chosen.text}` : 'Not now'}
            </button>
          </div>
          <MoodMap start={entry?.word ?? lastWord} onChoose={choose} className="h-72" />
        </>
      ) : !chosen ? (
        <button
          type="button"
          onClick={() => setChanging(true)}
          className="group flex w-full items-center gap-3 rounded-lg text-left"
        >
          <span aria-hidden className="size-12 shrink-0 rounded-full border-2 border-dashed border-line-strong transition-colors group-hover:border-accent" />
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-ink-muted">Today</span>
            <span className="block font-display text-xl font-semibold text-ink">How are you feeling?</span>
          </span>
          <span className="shrink-0 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-on-accent transition-opacity group-hover:opacity-90">
            Choose a mood
          </span>
        </button>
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
        <div className="flex flex-col items-end gap-1 text-right text-xs text-ink-muted">
          <button type="button" onClick={() => setReview(true)} className="rounded px-1 font-medium text-accent hover:bg-accent-soft">
            Year in review
          </button>
          <span>{mostly ? <span title={`Mostly ${quadrantLabel(mostly).toLowerCase()} this week`}>Mostly {SHORT[mostly]}</span> : logged ? `${logged} logged this week` : 'No moods this week'}</span>
        </div>
      </div>
      <MoodYear open={review} onClose={() => setReview(false)} moods={moods} today={today} theme={theme} />
    </Panel>
  );
}

// ── Year in review: every day of a year as a square in that day's colour ──
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const QUADS = ['yellow', 'green', 'red', 'blue'];
const pad2 = (n) => String(n).padStart(2, '0');

// The quadrant felt most, and the words felt most, across some entries
function summarise(entries) {
  const quads = {}; const words = {};
  for (const e of entries) {
    const w = wordInfo(e.word);
    if (!w) continue;
    quads[w.quad] = (quads[w.quad] ?? 0) + 1;
    words[w.word] = (words[w.word] ?? 0) + 1;
  }
  return {
    mostly: Object.entries(quads).sort((a, b) => b[1] - a[1])[0]?.[0],
    top: Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 3),
  };
}

export function MoodYear({ open, onClose, moods, today, theme }) {
  const [year, setYear] = useState(Number(today.slice(0, 4)));
  const byDate = new Map(moods.map(m => [m.date, m]));
  const inYear = moods.filter(m => m.date.startsWith(`${year}-`) && describe(m, theme));
  const month = today.slice(0, 7);
  const thisMonth = summarise(moods.filter(m => m.date.startsWith(month)));
  const yearSummary = summarise(inYear);
  const first = moods.map(m => Number(m.date.slice(0, 4))).sort()[0] ?? year;
  return (
    <Modal open={open} onClose={onClose} id="mood-year" title="Year in review" className="max-w-[44rem]">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setYear(y => y - 1)} disabled={year <= first} aria-label="Previous year" className="rounded px-2 text-ink-muted hover:bg-subtle disabled:opacity-30">‹</button>
          <span className="w-12 text-center font-display text-lg font-semibold tabular-nums text-ink">{year}</span>
          <button type="button" onClick={() => setYear(y => y + 1)} disabled={year >= Number(today.slice(0, 4))} aria-label="Next year" className="rounded px-2 text-ink-muted hover:bg-subtle disabled:opacity-30">›</button>
        </div>
        <p className="text-xs text-ink-muted">
          {inYear.length} {inYear.length === 1 ? 'day' : 'days'} logged
          {yearSummary.mostly && <> · mostly {SHORT[yearSummary.mostly]}</>}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="border-separate border-spacing-[3px]" aria-label={`Moods in ${year}`}>
          <thead>
            <tr>
              <th />
              {Array.from({ length: 31 }, (_, d) => (
                <th key={d} scope="col" className="text-[9px] font-normal text-ink-faint">{(d + 1) % 5 === 0 || d === 0 ? d + 1 : ''}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MONTHS.map((name, m) => {
              const days = new Date(year, m + 1, 0).getDate();
              return (
                <tr key={name}>
                  <th scope="row" className="pr-1.5 text-left text-xs font-medium text-ink-muted">{name}</th>
                  {Array.from({ length: 31 }, (_, d) => {
                    if (d >= days) return <td key={d} />;
                    const date = `${year}-${pad2(m + 1)}-${pad2(d + 1)}`;
                    const entry = byDate.get(date);
                    const mood = describe(entry, theme);
                    const future = date > today;
                    const label = `${dayName(date)}: ${mood ? mood.text : future ? 'still to come' : 'not logged'}${entry?.note ? ` · ${entry.note}` : ''}`;
                    return (
                      <td key={d} className="p-0">
                        <span
                          title={label}
                          aria-label={label}
                          role="img"
                          className={`block size-3.5 rounded-[3px] ${mood ? '' : future ? 'border border-dashed border-line' : 'bg-subtle'} ${date === today ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''}`}
                          style={mood ? { background: mood.bg ?? `rgb(var(--line-strong))` } : undefined}
                        />
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted" aria-label="Colours">
        {QUADS.map(q => (
          <span key={q} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: quadrantInk(theme, q) }} />
            {quadrantLabel(q)}
          </span>
        ))}
      </div>

      {thisMonth.top.length > 0 && (
        <p className="mt-4 border-t border-line pt-3 text-sm text-ink-muted">
          <span className="font-medium text-ink">This month</span> you felt most{' '}
          {thisMonth.top.map(([word, n], i) => (
            <span key={word}>{i > 0 && (i === thisMonth.top.length - 1 ? ' and ' : ', ')}<span className="font-medium text-ink">{word}</span>{n > 1 ? ` (${n})` : ''}</span>
          ))}.
        </p>
      )}
    </Modal>
  );
}
