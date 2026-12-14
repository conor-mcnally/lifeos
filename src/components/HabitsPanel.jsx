import React, { useState } from 'react';
import { useCopy } from '../copy';
import { emojiFor, habitEmoji } from '../emoji';
import { useList, useSection } from '../store';
import { doneDays, goalMilestone, goalOf, goalText, milestone, MONTH_TIMES, progress, streakText, WEEK_TIMES } from '../habits';
import { celebrateOnce } from './Celebrate';
import { addDays, dayIndex, streakFrom, useNow } from '../time';
import { SERVICES, summarise, useOnlineStreak } from '../streaks';
import { activeDays, SPORTS, sportLabel, useStrava } from '../strava';
import { AddButton, LogButton, named, Panel, RemoveButton, TextField } from './ui';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

// How often: every day, or N times a week or a month. One select, values
// like "day", "week-3", "month-8".
const GOAL_OPTIONS = [
  { value: 'day', label: 'Every day' },
  ...WEEK_TIMES.map(n => ({ value: `week-${n}`, label: `${n}× a week` })),
  ...MONTH_TIMES.map(n => ({ value: `month-${n}`, label: `${n}× a month` })),
];
const goalValue = (habit) => { const g = goalOf(habit); return g.per === 'day' ? 'day' : `${g.per}-${g.times}`; };
const goalFrom = (value) => { const [per, n] = value.split('-'); return per === 'day' ? undefined : { per, times: Number(n) }; };
const GOAL_SELECT = 'min-w-0 rounded-md border border-line-strong bg-surface px-1 py-1 text-xs text-ink-muted outline-none focus:border-accent';

function GoalSelect({ habit, value, onChange, className = '' }) {
  return (
    <select
      value={value}
      onChange={e => onChange(e.target.value)}
      aria-label={`How often${habit ? ` for ${habit}` : ''}`}
      title="How often: every day, or a number of times a week or a month"
      className={`${GOAL_SELECT} ${className}`}
    >
      {GOAL_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  );
}

// + Add habit, straight from the block: a name and how often
function AddHabitForm({ onAdd, onClose, placeholder }) {
  const [label, setLabel] = useState('');
  const [goal, setGoal] = useState('day');
  return (
    <form
      onSubmit={e => { e.preventDefault(); if (label.trim()) { onAdd({ label: label.trim(), goal: goalFrom(goal) }); onClose(); } }}
      onKeyDown={e => { if (e.key === 'Escape') onClose(); }}
      className="mt-2 flex items-center gap-1.5 rounded-lg bg-subtle p-2"
    >
      <TextField value={label} onChange={setLabel} placeholder={placeholder} aria-label="New habit" autoFocus className="w-0 flex-1" />
      <GoalSelect value={goal} onChange={setGoal} className="w-[6.5rem]" />
      <button type="submit" disabled={!label.trim()} className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-on-accent disabled:opacity-40">Add</button>
    </form>
  );
}

// One day of this week. Green when done, ringed for today, faded for days
// still to come. Past days can be clicked to fill in a day you forgot.
// `fromStrava`: done because of a Strava activity (so it can't be unticked).
function DayDot({ day, on, isToday, isFuture, habit, fromStrava, onClick }) {
  const locked = (isFuture && !on) || (on && fromStrava); // can't tick a day that hasn't happened (a stray tick can be cleared)
  const label = `${habit}, ${day}`;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={locked}
      aria-label={label}
      aria-pressed={on}
      title={on && fromStrava ? `${label}: ${fromStrava} on Strava` : locked ? `${day} (not yet)` : on ? `${label}: done (click to undo)` : label}
      className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold transition-colors disabled:cursor-not-allowed ${on && fromStrava ? 'disabled:cursor-default' : ''} ${
        on
          ? 'bg-success text-on-accent'
          : locked
            ? 'bg-subtle text-ink-faint opacity-50'
            : 'bg-subtle text-ink-muted hover:bg-line hover:text-ink'
      } ${isToday ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''}`}
    >
      {day[0]}
    </button>
  );
}

// A Duolingo / Chess.com streak, read from the site: same look as a habit,
// but the day dots and "done today" come from your activity there.
function OnlineStreakRow({ service, username, week, today, now }) {
  const copy = useCopy();
  const { data, error, loading, reload } = useOnlineStreak(service.id, username);
  const s = data ? summarise(service.id, data, now) : null;
  const status = error
    ? <span className="text-danger" title={error}>Couldn't load · <button type="button" onClick={reload} className="underline hover:no-underline">retry</button></span>
    : !s
      ? <span className="text-ink-faint">{loading ? 'Loading…' : ' '}</span>
      : <span className={s.streak > 0 ? 'font-medium text-warn' : 'text-ink-faint'}>{s.streak > 0 ? copy.streak(s.streak) : copy.noStreak}</span>;

  return (
    <div className="py-2">
      <div className="flex items-start gap-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-lg" aria-hidden>{service.icon}</div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm text-ink">
            {service.name} <span className="text-xs text-ink-faint">· {data?.username ?? username}</span>
          </div>
          <div className="text-xs">{status}</div>
        </div>
        {s && (s.doneToday
          ? <span className="shrink-0 rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-on-accent">✓ {copy.habitLogged}</span>
          : (
            <a
              href={service.url}
              target="_blank"
              rel="noreferrer"
              title={`Not done on ${service.name} today: open ${service.name}`}
              className="shrink-0 rounded-full border border-line-strong px-2.5 py-1 text-xs font-semibold text-ink-muted transition-colors hover:border-accent hover:text-accent"
            >
              Open ↗
            </a>
          ))}
      </div>
      <div className="mt-1.5 flex gap-1 pl-[46px]" aria-label={`${service.name} this week`}>
        {DAYS.map((day, i) => {
          const on = Boolean(s?.days.has(addDays(week, i)));
          return (
            <span
              key={day}
              title={`${day}${on ? `: done on ${service.name}` : ''}`}
              className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold ${
                on ? 'bg-success text-on-accent' : `bg-subtle text-ink-muted ${i > today ? 'opacity-50' : ''}`
              } ${i === today ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''}`}
            >
              {day[0]}
            </span>
          );
        })}
      </div>
    </div>
  );
}

// "2026-12-07" → "7 Dec"
function shortDate(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function HabitsPanel() {
  const [habits, { add, update, remove, setAll }] = useList('habits');
  const [focusId, setFocusId] = useState(null); // newly added habit, to focus its name
  const [week] = useSection('habitsWeek');
  const [archive] = useSection('archive');
  const [linked = {}, setLinked] = useSection('streaks');
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const copy = useCopy();
  const now = useNow(60000);
  const today = dayIndex(now);
  const strava = useStrava();
  const canLinkStrava = strava.status.connected || habits.some(h => h.strava);

  const togglePip = (id, day) =>
    update(id, h => ({ pips: h.pips.map((on, i) => (i === day ? !on : on)) }));

  // Logging today: if that makes a milestone streak, celebrate it
  const logToday = (habit) => {
    const wasDone = habit.pips[today];
    togglePip(habit.id, today);
    if (wasDone) return;
    const after = { ...habit, pips: habit.pips.map((on, i) => (i === today ? true : on)) };
    // A week or month goal: cheer when this log hits it
    if (goalOf(habit).per !== 'day') {
      const before = progress(habit, week, archive, now);
      const p = progress(after, week, archive, now);
      if (before.met || !p.met) return;
      const g = goalMilestone(p);
      celebrateOnce(`habit-${habit.id}-${p.per}-${p.streak}`, now.toDateString(), {
        big: g.big,
        emoji: g.big ? '🏆' : '🎯',
        title: `${habit.label}: ${p.times}× this ${p.per}!`,
        text: g.text,
      });
      return;
    }
    const m = milestone(streakFrom(doneDays(after, week, archive), now));
    if (!m) return;
    celebrateOnce(`habit-${habit.id}-${m.days}`, now.toDateString(), {
      big: m.big,
      emoji: m.big ? '🏆' : '🔥',
      title: m.big ? `${m.days} days of ${habit.label}!` : `${m.weeks} ${m.weeks === 1 ? 'week' : 'weeks'} of ${habit.label}!`,
      text: m.text,
    });
  };

  return (
    <Panel
      title={copy.habits}
      aside={`Week of ${shortDate(week)}`}
      delay={0.05}
      editing={editing}
      onToggleEdit={() => { if (editing) setAll(list => list.filter(named)); setFocusId(null); setEditing(e => !e); }}
    >
      <div className={editing ? 'space-y-2' : 'divide-y divide-line'}>
        {habits.map(habit => {
          if (editing) {
            return (
              <div key={habit.id} className="flex items-center gap-1.5">
                {/* Emoji: leave empty to pick one from the name */}
                <TextField
                  value={habit.icon ?? ''}
                  onChange={icon => update(habit.id, { icon })}
                  aria-label="Emoji"
                  title="Emoji (leave empty to pick one from the name)"
                  placeholder={emojiFor(habit.label)}
                  className="w-10 text-center text-base"
                />
                <TextField
                  value={habit.label}
                  onChange={label => update(habit.id, { label })}
                  aria-label="Habit name"
                  placeholder={copy.newHabit}
                  autoFocus={habit.id === focusId}
                  className="w-0 flex-1"
                />
                <GoalSelect habit={habit.label} value={goalValue(habit)} onChange={v => update(habit.id, { goal: goalFrom(v) })} className="w-[6.5rem]" />
                {canLinkStrava && (
                  <select
                    value={habit.strava ?? ''}
                    onChange={e => update(habit.id, { strava: e.target.value || undefined })}
                    aria-label={`Tick ${habit.label || 'this habit'} from Strava`}
                    title="Tick this habit on days you log this on Strava"
                    className="w-24 min-w-0 rounded-md border border-line-strong bg-surface px-1 py-1 text-xs text-ink-muted outline-none focus:border-accent"
                  >
                    <option value="">No Strava</option>
                    {SPORTS.map(s => <option key={s.id} value={s.id}>{s.icon} {s.label}</option>)}
                  </select>
                )}
                <RemoveButton label={habit.label} onClick={() => remove(habit.id)} />
              </div>
            );
          }

          const p = progress(habit, week, archive, now);
          const streak = p.streak;
          // Days this week with a matching Strava activity
          const stravaDays = habit.strava ? activeDays(strava.activities, habit.strava) : null;
          const fromStrava = (day) => (stravaDays?.has(addDays(week, day)) ? sportLabel(habit.strava) : null);
          return (
            <div key={habit.id} className="py-2">
              <div className="flex items-start gap-2.5">
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-lg" aria-hidden>
                  {habitEmoji(habit)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm text-ink">{habit.label}</div>
                  <div className={`text-xs ${streak > 0 ? 'font-medium text-warn' : 'text-ink-faint'}`}>
                    {streak > 0 ? streakText(copy, p) : copy.noStreak}
                    {p.per !== 'day' && (
                      <span className={`font-normal ${p.met ? 'text-success' : 'text-ink-muted'}`} title={`Goal: ${goalText(p).toLowerCase()}`}>
                        {' · '}{p.met ? '✓ ' : ''}{p.done} of {p.times} this {p.per}
                      </span>
                    )}
                    {habit.strava && <span className="font-normal text-ink-faint"> · from Strava ({sportLabel(habit.strava).toLowerCase()})</span>}
                  </div>
                </div>
                {habit.pips[today] && fromStrava(today) ? (
                  <span className="shrink-0 rounded-full bg-success px-2.5 py-1 text-xs font-semibold text-on-accent" title={`${fromStrava(today)} on Strava today`}>
                    ✓ {copy.habitLogged}
                  </span>
                ) : (
                  <LogButton
                    done={habit.pips[today]}
                    onClick={() => logToday(habit)}
                    label={copy.habitLog}
                    doneLabel={copy.habitLogged}
                    title={habit.pips[today] ? 'Done today (click to undo)' : `Mark ${habit.label} as done today`}
                  />
                )}
              </div>
              <div className="mt-1.5 flex gap-1 pl-[46px]">
                {habit.pips.map((on, day) => (
                  <DayDot
                    key={DAYS[day]}
                    day={DAYS[day]}
                    on={on}
                    isToday={day === today}
                    isFuture={day > today}
                    habit={habit.label}
                    fromStrava={fromStrava(day)}
                    onClick={() => togglePip(habit.id, day)}
                  />
                ))}
              </div>
            </div>
          );
        })}
        {!editing && SERVICES.filter(svc => String(linked[svc.id] ?? '').trim()).map(svc => (
          <OnlineStreakRow key={svc.id} service={svc} username={linked[svc.id].trim()} week={week} today={today} now={now} />
        ))}
      </div>

      {editing && (
        <AddButton onClick={() => setFocusId(add({ label: '', pips: Array(7).fill(false) }))}>
          {copy.addHabit}
        </AddButton>
      )}
      {!editing && (
        <>
          {adding && <AddHabitForm placeholder={copy.newHabit} onAdd={h => add({ ...h, pips: Array(7).fill(false) })} onClose={() => setAdding(false)} />}
          <button
            type="button"
            onClick={() => setAdding(a => !a)}
            className="mt-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            {adding ? 'Cancel' : `+ ${copy.addHabit}`}
          </button>
        </>
      )}

      {editing && (
        <div className="mt-4 space-y-2 border-t border-line pt-3">
          <div className="text-xs font-semibold text-ink-muted">Streaks from other apps</div>
          {SERVICES.map(svc => (
            <label key={svc.id} className="flex items-center gap-1.5">
              <span className="w-10 text-center text-base" aria-hidden>{svc.icon}</span>
              <TextField
                value={linked[svc.id] ?? ''}
                onChange={v => setLinked(l => ({ ...l, [svc.id]: v.trim() }))}
                aria-label={`${svc.name} username`}
                placeholder={`${svc.name} username`}
                className="flex-1"
              />
            </label>
          ))}
          <p className="text-xs text-ink-faint">
            Leave empty to hide. Only your username is sent, to read your public profile. Chess.com counts days in a row you finished a game.
          </p>
        </div>
      )}
    </Panel>
  );
}
