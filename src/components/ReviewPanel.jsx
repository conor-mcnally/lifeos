import React, { useEffect, useState } from 'react';
import { useCopy } from '../copy';
import { habitEmoji } from '../emoji';
import { useGarmin } from '../garmin';
import {
  bedMinutes, buildDays, habitSummary, healthSummary, insights, moodSummary, nightsRecorded, sleepSummary, windowOf,
} from '../review';
import { useSection, useStore } from '../store';
import { addDays, dateKey, useNow } from '../time';
import { MOODS } from './MoodPanel';
import { wordInfo } from '../moodmeter';
import { paint, useMoodTheme } from '../moodColours';
import { monthSpend } from '../money';
import { Panel } from './ui';

// A look back over the last 7 days (or earlier weeks), compared with the week
// before, plus insights from your whole history. Sections are chosen in Edit.

export const REVIEW_SECTIONS = [
  { id: 'sleep',    label: 'Sleep',    about: 'Score, length, when you fell asleep and woke up' },
  { id: 'habits',   label: 'Habits',   about: 'Days done and your hit rate' },
  { id: 'health',   label: 'Health',   about: 'Steps, resting heart rate, stress' },
  { id: 'money',    label: 'Money',    about: 'This month so far' },
  { id: 'mood',     label: 'Mood',     about: 'The words you felt most, and how pleasant on average' },
  { id: 'insights', label: 'Insights', about: 'Patterns across your history' },
];

const short = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const weekday = (key) => new Date(`${key}T12:00:00`).toLocaleDateString('en-GB', { weekday: 'short' });
const money = (n) => `£${Math.round(Math.abs(n)).toLocaleString()}`;

// "▲ 5" / "▼ 5" against last week; green when it's the good direction
function Delta({ now, before, higherIsBetter = true, digits = 0, unit = '' }) {
  if (now == null || before == null) return null;
  const diff = now - before;
  if (Math.abs(diff) < 10 ** -digits / 2) return <span className="text-xs text-ink-faint">same as last week</span>;
  const good = higherIsBetter ? diff > 0 : diff < 0;
  return (
    <span className={`text-xs font-medium ${good ? 'text-success' : 'text-danger'}`} title="Compared with the week before">
      {diff > 0 ? '▲' : '▼'} {Math.abs(diff).toFixed(digits)}{unit}
    </span>
  );
}

function Stat({ label, value, children }) {
  return (
    <div className="rounded-lg bg-subtle px-2.5 py-2">
      <div className="text-xs text-ink-muted">{label}</div>
      <div className="text-base font-semibold tabular-nums text-ink">{value ?? '—'}</div>
      {children}
    </div>
  );
}

function Section({ emoji, title, children }) {
  return (
    <section className="space-y-2 border-t border-line pt-3 first:border-t-0 first:pt-0">
      <h3 className="text-sm font-semibold text-ink"><span aria-hidden>{emoji}</span> {title}</h3>
      {children}
    </section>
  );
}

function SleepSection({ now, before }) {
  if (!now.nights) return <p className="text-sm text-ink-muted">No sleep data for these days.</p>;
  const shift = now.avgBedtime && before.avgBedtime
    ? bedMinutes(now.avgBedtime) - bedMinutes(before.avgBedtime) : null;
  const barColour = (s) => (s >= 80 ? 'bg-bar-storm' : s >= 60 ? 'bg-bar-ice' : 'bg-bar-gold');

  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Avg score" value={Math.round(now.avgScore)}>
          <Delta now={now.avgScore} before={before.avgScore} />
        </Stat>
        <Stat label="Avg sleep" value={now.avgHours != null ? `${now.avgHours.toFixed(1)}h` : null}>
          <Delta now={now.avgHours} before={before.avgHours} digits={1} unit="h" />
        </Stat>
        <Stat label="Fell asleep" value={now.avgBedtime}>
          {now.bedtimeSpread != null && <span className="text-xs text-ink-faint">±{Math.round(now.bedtimeSpread)} min</span>}
          {shift != null && Math.abs(shift) >= 5 && (
            <span className={`ml-1 text-xs font-medium ${shift < 0 ? 'text-success' : 'text-danger'}`}>
              {Math.abs(Math.round(shift))} min {shift < 0 ? 'earlier' : 'later'}
            </span>
          )}
        </Stat>
        <Stat label="Woke up" value={now.avgWake} />
      </div>

      {/* A bar per night */}
      <div className="flex h-16 gap-1" aria-label="Sleep score each night">
        {now.bars.map(b => (
          <div key={b.date} className="flex flex-1 flex-col items-center gap-0.5" title={`${weekday(b.date)} ${short(b.date)}: ${b.score ?? 'no data'}`}>
            <div className="flex w-full flex-1 items-end">
              {b.score != null
                ? <div className={`w-full rounded-t ${barColour(b.score)}`} style={{ height: `${Math.max(6, b.score)}%` }} />
                : <div className="h-0.5 w-full rounded bg-line" />}
            </div>
            <span className="text-xs text-ink-faint">{weekday(b.date)[0]}</span>
          </div>
        ))}
      </div>

      <p className="text-xs text-ink-muted">
        {now.best && <>Best: {weekday(now.best.date)} ({now.best.sleepScore})</>}
        {now.worst && <> · Worst: {weekday(now.worst.date)} ({now.worst.sleepScore})</>}
        {now.avgDeep != null && <> · Deep {now.avgDeep.toFixed(1)}h</>}
        {now.avgRem != null && <> · REM {now.avgRem.toFixed(1)}h</>}
        {' · '}{now.nights} of 7 nights
      </p>
    </>
  );
}

function HabitsSection({ now, before, habits }) {
  if (!now.rows.length) return <p className="text-sm text-ink-muted">No habits tracked for these days.</p>;
  const byId = Object.fromEntries(habits.map(h => [h.id, h]));
  return (
    <>
      <p className="text-sm text-ink">
        Hit rate <span className="font-semibold">{Math.round(now.rate * 100)}%</span>{' '}
        <Delta now={now.rate * 100} before={before.rate != null ? before.rate * 100 : null} unit="%" />
      </p>
      <div className="space-y-1">
        {now.rows.map(r => (
          <div key={r.id} className="flex items-center gap-2 text-sm">
            <span aria-hidden>{byId[r.id] ? habitEmoji(byId[r.id]) : '⭐'}</span>
            <span className="min-w-0 flex-1 truncate text-ink">{r.label}</span>
            <span className="tabular-nums text-ink-muted" title={r.done > r.of ? `${r.done} times, ${r.done - r.of} more than the goal` : undefined}>
              {Math.min(r.done, r.of)}/{r.of}{r.done > r.of && <span className="text-success"> +{r.done - r.of}</span>}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

function HealthSection({ now, before, stepTarget }) {
  if (now.avgSteps == null && now.avgRestingHr == null) return <p className="text-sm text-ink-muted">No health data for these days.</p>;
  return (
    <div className="grid grid-cols-3 gap-2">
      <Stat label="Steps" value={now.avgSteps != null ? Math.round(now.avgSteps).toLocaleString() : null}>
        <Delta now={now.avgSteps} before={before.avgSteps} />
        {stepTarget > 0 && now.avgSteps != null && <div className="text-xs text-ink-faint">{Math.round((now.avgSteps / stepTarget) * 100)}% of target</div>}
      </Stat>
      <Stat label="Resting HR" value={now.avgRestingHr != null ? Math.round(now.avgRestingHr) : null}>
        <Delta now={now.avgRestingHr} before={before.avgRestingHr} higherIsBetter={false} />
      </Stat>
      <Stat label="Stress" value={now.avgStress != null ? Math.round(now.avgStress) : null}>
        <Delta now={now.avgStress} before={before.avgStress} higherIsBetter={false} />
      </Stat>
    </div>
  );
}

function MoneySection({ treasury, keys }) {
  const paid = treasury.pay.reduce((s, p) => s + p.amount, 0);
  const spent = monthSpend(treasury);
  const inWindow = treasury.pay.filter(p => keys.includes(p.date)).reduce((s, p) => s + p.amount, 0);
  return (
    <div className="grid grid-cols-3 gap-2">
      <Stat label="In this week" value={money(inWindow)} />
      <Stat label="Month so far" value={`+${money(paid)}`} />
      <Stat label="Left" value={`${paid + spent < 0 ? '−' : ''}${money(paid + spent)}`} />
    </div>
  );
}

// The words picked most in these days, most first (ties: the latest)
function topWords(moods, keys, n = 3) {
  const counts = new Map();
  for (const m of [...moods].filter(m => keys.includes(m.date)).sort((a, b) => b.date.localeCompare(a.date))) {
    const w = wordInfo(m.word);
    if (w) counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, n);
}

function MoodSection({ now, before, words }) {
  const theme = useMoodTheme();
  if (!now.days) return <p className="text-sm text-ink-muted">No moods logged for these days.</p>;
  const face = MOODS.find(m => m.score === Math.round(now.avg));
  return (
    <>
      {words.length > 0 && (
        <div className="mb-1.5 flex flex-wrap gap-1.5" aria-label="Felt most">
          {words.map(([w, count]) => (
            <span key={w.word} className="rounded-full px-2 py-0.5 text-xs font-medium" style={{ background: paint(theme, w).bg, color: paint(theme, w).fg }}>
              {w.word}{count > 1 && <span className="opacity-70"> ×{count}</span>}
            </span>
          ))}
        </div>
      )}
      <p className="text-sm text-ink">
        <span aria-hidden>{face?.emoji}</span> Pleasantness averaged <span className="font-semibold">{now.avg.toFixed(1)}</span> / 5 over {now.days} days{' '}
        <Delta now={now.avg} before={before.avg} digits={1} />
      </p>
    </>
  );
}

function InsightsSection({ list, nights }) {
  if (!list.length) {
    return (
      <p className="text-sm text-ink-muted">
        Nothing stands out yet. Insights appear as your history builds ({nights} {nights === 1 ? 'night' : 'nights'} so far; about two weeks is enough).
      </p>
    );
  }
  return (
    <>
      <ul className="space-y-2">
        {list.slice(0, 5).map(i => (
          <li key={i.key} className="flex gap-2 text-sm text-ink">
            <span aria-hidden>💡</span>
            <span>{i.text} <span className="text-xs text-ink-faint">({i.n[0]} vs {i.n[1]} nights)</span></span>
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-faint">Patterns in your own data, not proof. They get more reliable as your history grows.</p>
    </>
  );
}

export default function ReviewPanel() {
  const { state } = useStore();
  const [review, setReview] = useSection('review');
  const garmin = useGarmin();
  const copy = useCopy();
  const today = dateKey(useNow(60 * 1000));
  const [editing, setEditing] = useState(false);
  const [weeksBack, setWeeksBack] = useState(0);
  const [garminDays, setGarminDays] = useState([]);

  // Garmin history from the local server; fetched again after each sync
  const syncedAt = garmin.syncedAt?.getTime();
  useEffect(() => {
    let cancelled = false;
    fetch('/garmin/history', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : { days: [] }))
      .catch(() => ({ days: [] }))
      .then(data => { if (!cancelled) setGarminDays(data.days || []); });
    return () => { cancelled = true; };
  }, [syncedAt]);

  const sections = review?.sections ?? {};
  const days = buildDays({
    garminDays, vitalsArchive: state.archive.vitals, vitals: state.vitals, vitalsDate: state.vitalsDate, moods: state.moods,
  });
  const end = addDays(today, -7 * weeksBack);
  const keys = windowOf(end);
  const prevKeys = windowOf(addDays(end, -7));
  const habitArgs = [state.habits, state.habitsWeek, state.archive];
  const stepTarget = state.vitals.steps.target;

  return (
    <Panel title={copy.review} delay={0.08} editing={editing} onToggleEdit={() => setEditing(e => !e)}>
      {editing ? (
        <div className="space-y-1">
          <p className="mb-1 text-xs text-ink-muted">Choose what your review covers.</p>
          {REVIEW_SECTIONS.map(s => (
            <label key={s.id} className="flex cursor-pointer items-start gap-2 rounded-lg px-1 py-1.5 hover:bg-subtle">
              <input
                type="checkbox"
                checked={Boolean(sections[s.id])}
                onChange={e => setReview(r => ({ ...r, sections: { ...r.sections, [s.id]: e.target.checked } }))}
                className="mt-0.5 size-4 accent-accent"
              />
              <span>
                <span className="block text-sm font-medium text-ink">{s.label}</span>
                <span className="block text-xs text-ink-muted">{s.about}</span>
              </span>
            </label>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => setWeeksBack(w => w + 1)} aria-label="Previous week" className="flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink">‹</button>
            <span className="flex-1 text-center text-sm font-medium text-ink">
              {weeksBack === 0 ? 'Last 7 days' : `${short(keys[0])} – ${short(keys[6])}`}
            </span>
            <button type="button" onClick={() => setWeeksBack(w => Math.max(0, w - 1))} disabled={weeksBack === 0} aria-label="Next week" className="flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-subtle hover:text-ink disabled:opacity-30">›</button>
          </div>

          {!REVIEW_SECTIONS.some(s => sections[s.id]) && (
            <p className="text-sm text-ink-muted">Nothing chosen. Press Edit to pick what to review.</p>
          )}
          {sections.sleep && (
            <Section emoji="😴" title="Sleep">
              <SleepSection now={sleepSummary(days, keys)} before={sleepSummary(days, prevKeys)} />
            </Section>
          )}
          {sections.habits && (
            <Section emoji="✅" title="Habits">
              <HabitsSection now={habitSummary(...habitArgs, keys, today)} before={habitSummary(...habitArgs, prevKeys, today)} habits={state.habits} />
            </Section>
          )}
          {sections.health && (
            <Section emoji="❤️" title="Health">
              <HealthSection now={healthSummary(days, keys)} before={healthSummary(days, prevKeys)} stepTarget={stepTarget} />
            </Section>
          )}
          {sections.money && (
            <Section emoji="💷" title="Money">
              <MoneySection treasury={state.treasury} keys={keys} />
            </Section>
          )}
          {sections.mood && (
            <Section emoji="🙂" title="Mood">
              <MoodSection now={moodSummary(days, keys)} before={moodSummary(days, prevKeys)} words={topWords(state.moods, keys)} />
            </Section>
          )}
          {sections.insights && (
            <Section emoji="💡" title="Insights">
              <InsightsSection
                list={insights({ days, habits: state.habits, week: state.habitsWeek, archive: state.archive, today, stepTarget })}
                nights={nightsRecorded(days)}
              />
            </Section>
          )}
        </div>
      )}
    </Panel>
  );
}
