import React from 'react';
import { useCalendar } from '../calendar';
import { useCopy } from '../copy';
import { eventEmoji } from '../emoji';
import { useGarmin } from '../garmin';
import { fromServer, routineOn, startOfDay } from '../schedule';
import { useStore } from '../store';
import { dateKey, dayIndex, useNow } from '../time';
import { wordInfo } from '../moodmeter';
import { dueToday, progress } from '../habits';
import { describe, round, useForecast } from '../weather';
import { nextDate } from './CountdownsPanel';
import { isRunning, isStarted, MODES } from '../focus';

// "Today at a glance": one line under the header with what matters this
// morning. Shown or hidden from Customise.

const clock = (d) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

function Chip({ emoji, children, title }) {
  return (
    <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-subtle px-3 py-1 text-sm text-ink" title={title}>
      <span aria-hidden>{emoji}</span>
      {children}
    </span>
  );
}

// Last night's sleep: Garmin's if it has it, otherwise what you typed in
function SleepChip({ vitals }) {
  const garmin = useGarmin();
  const score = garmin.data?.sleepScore ?? vitals.sleep.score;
  const hours = garmin.data?.sleepHours ?? (vitals.sleep.value > 0 ? vitals.sleep.value : null);
  if (score == null && hours == null) return <Chip emoji="😴"><span className="text-ink-muted">No sleep score yet</span></Chip>;
  return (
    <Chip emoji="😴" title="Last night's sleep">
      {score != null && <span className="font-semibold tabular-nums">{score}</span>}
      {hours != null && <span className="text-ink-muted">{score != null ? '· ' : ''}{hours}h</span>}
    </Chip>
  );
}

export function WeatherChip({ place }) {
  const { data } = useForecast(place);
  if (!place || !data) return null;
  const now = describe(data.current.weather_code, data.current.is_day === 1);
  return (
    <Chip emoji={now.emoji} title={place.name}>
      <span className="font-semibold tabular-nums">{round(data.current.temperature_2m)}°</span>
      <span className="text-ink-muted">{now.text}</span>
    </Chip>
  );
}

// What's on now, or next, from your calendar and routine
export function NextChip({ routine, now }) {
  const cal = useCalendar();
  const today = startOfDay(now);
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  const items = [
    ...(cal.active ? fromServer(cal.events) : []).filter(e => !e.allDay && e.start < tomorrow && e.end > today),
    ...routineOn(routine, today),
  ].sort((a, b) => a.start - b.start);
  const current = items.find(i => i.start <= now && now < i.end);
  const next = items.find(i => i.start > now);
  if (current) {
    return <Chip emoji="📍" title="Happening now">{current.title} <span className="text-ink-muted">until {clock(current.end)}</span></Chip>;
  }
  if (next) {
    return <Chip emoji="📅" title="Next up">{next.title} <span className="text-ink-muted">at {clock(next.start)}</span></Chip>;
  }
  return <Chip emoji="📅"><span className="text-ink-muted">Nothing else on today</span></Chip>;
}

// Today's habits: done ones, and ones still to do. A 3×-a-week habit only
// counts as "left" once there aren't enough days left to skip today.
function HabitsChip({ habits, week, archive, now }) {
  if (!habits.length) return null;
  const day = dayIndex(now);
  const status = habits.map(h => {
    const p = progress(h, week, archive, now);
    return { h, done: h.pips[day] || (p.per !== 'day' && p.met), due: dueToday(p, h.pips[day]) };
  });
  const left = status.filter(s => !s.done && s.due).map(s => s.h);
  const done = status.filter(s => s.done).length;
  const of = done + left.length;
  if (!of) return null;
  return (
    <Chip emoji={left.length ? '✅' : '🎉'} title={left.length ? `Still to do: ${left.map(h => h.label).join(', ')}` : 'All done today'}>
      <span className="font-semibold tabular-nums">{done}/{of}</span>
      <span className="text-ink-muted">habits{left.length && left.length <= 2 ? ` · ${left.map(h => h.label).join(', ')} left` : ''}</span>
    </Chip>
  );
}

function TasksChip({ quests }) {
  const open = quests.filter(q => !q.done);
  if (!open.length) return null;
  const urgent = open.filter(q => q.priority === 'urgent');
  return (
    <Chip emoji={urgent.length ? '🔥' : '📝'} title={(urgent.length ? urgent : open).map(q => q.label).join(', ')}>
      {urgent.length
        ? <><span className="font-semibold tabular-nums">{urgent.length}</span> urgent {urgent.length === 1 ? 'task' : 'tasks'}</>
        : <><span className="font-semibold tabular-nums">{open.length}</span> {open.length === 1 ? 'task' : 'tasks'} open</>}
    </Chip>
  );
}

export function CountdownChip({ countdowns, now }) {
  const today = startOfDay(now);
  const soonest = countdowns
    .map(c => ({ c, date: nextDate(c, today) }))
    .filter(x => x.date && x.date >= today)
    .map(x => ({ ...x, days: Math.round((x.date - today) / 86400000) }))
    .sort((a, b) => a.days - b.days)[0];
  if (!soonest) return null;
  const { c, days } = soonest;
  return (
    <Chip emoji={(c.icon && c.icon.trim()) || eventEmoji(c.label)}>
      {c.label} <span className="text-ink-muted">{days === 0 ? 'is today!' : `in ${days} ${days === 1 ? 'day' : 'days'}`}</span>
    </Chip>
  );
}

// While the focus timer runs (or is paused part-way): when it ends
function FocusChip({ state }) {
  const focus = state.focus;
  if (!isStarted(focus) || !state.layout.flat().includes('focus')) return null;
  const mode = MODES[focus.mode] ? focus.mode : 'focus';
  return (
    <Chip emoji={MODES[mode].emoji}>
      {mode === 'focus' ? 'Focus' : 'Break'}{' '}
      <span className="text-ink-muted">{isRunning(focus) ? `until ${clock(new Date(focus.endsAt))}` : 'paused'}</span>
    </Chip>
  );
}

// In the evening, if today has no mood yet: a nudge that opens the picker
export const OPEN_MOOD = 'lifeos:open-mood';
function MoodNudgeChip({ state, now }) {
  const time = state.moodNudge?.time;
  if (!time || !state.layout.flat().includes('mood')) return null;
  const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (hhmm < time) return null;
  const today = (state.moods ?? []).find(m => m.date === dateKey(now));
  if (today && (wordInfo(today.word) || today.score != null)) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_MOOD))}
      title="Choose today's mood"
      className="flex items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-soft px-3 py-1 text-sm font-medium text-accent transition-colors hover:bg-accent hover:text-on-accent"
    >
      <span aria-hidden>🌙</span>
      How was today?
    </button>
  );
}

export default function Glance({ customising }) {
  const { state, setState } = useStore();
  const copy = useCopy();
  const now = useNow(60 * 1000);
  const show = state.glance?.show !== false;
  const setShow = (value) => setState(s => ({ ...s, glance: { ...s.glance, show: value } }));

  if (!show) {
    return customising ? (
      <button
        type="button"
        onClick={() => setShow(true)}
        className="rounded-xl border-2 border-dashed border-line-strong py-2.5 text-sm font-medium text-ink-muted transition-colors hover:border-accent hover:text-accent"
      >
        + {copy.glance}
      </button>
    ) : null;
  }

  return (
    <div
      className={`relative flex animate-fade-in flex-wrap items-center gap-2 lifeos-card rounded-xl px-3 py-2.5 ${customising ? 'ring-2 ring-accent/40' : ''}`}
      aria-label={copy.glance}
    >
      <SleepChip vitals={state.vitals} />
      <WeatherChip place={state.weather?.place} />
      <NextChip routine={state.schedule} now={now} />
      <HabitsChip habits={state.habits} week={state.habitsWeek} archive={state.archive} now={now} />
      <TasksChip quests={state.quests} />
      <CountdownChip countdowns={state.countdowns} now={now} />
      <FocusChip state={state} />
      <MoodNudgeChip state={state} now={now} />
      {customising && (
        <button
          type="button"
          onClick={() => setShow(false)}
          aria-label={`Remove ${copy.glance}`}
          title="Hide"
          className="ml-auto flex size-7 items-center justify-center rounded-md text-ink-muted hover:bg-danger-soft hover:text-danger"
        >
          ×
        </button>
      )}
    </div>
  );
}
