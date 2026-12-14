import React, { useEffect, useState } from 'react';
import { celebrateOnce } from './Celebrate';
import { useCopy } from '../copy';
import { eventEmoji } from '../emoji';
import { useList } from '../store';
import { dateKey, useNow } from '../time';
import { AddButton, DateField, Panel, RemoveButton, TextField } from './ui';

// Days until dates you care about. Yearly ones (birthdays, Christmas…) roll
// over to next year once they've passed; one-off ones fade once past.

const DAY_MS = 24 * 60 * 60 * 1000;
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// The date this countdown is counting to, as a Date at midnight (or null)
export function nextDate(item, today) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(item.date || '');
  if (!match) return null;
  const [, y, m, d] = match.map(Number);
  if (!item.yearly) return new Date(y, m - 1, d);
  const thisYear = new Date(today.getFullYear(), m - 1, d);
  return thisYear < today ? new Date(today.getFullYear() + 1, m - 1, d) : thisYear;
}

const daysBetween = (from, to) => Math.round((midnight(to) - midnight(from)) / DAY_MS);

function CountdownRow({ item, days, date }) {
  const past = days < 0;
  // The day itself: the row lights up and says so
  if (days === 0) {
    return (
      <div className="my-1 flex items-center gap-3 rounded-lg bg-accent-soft px-2 py-2.5">
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface text-lg" aria-hidden>
          {(item.icon && item.icon.trim()) || eventEmoji(item.label)}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-ink">{item.label} is today!</div>
          <div className="text-xs text-ink-muted">{item.yearly ? 'Enjoy it. Back next year.' : 'Enjoy it.'}</div>
        </div>
        <span aria-hidden className="shrink-0 text-xl">🎉</span>
      </div>
    );
  }
  const when = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined });

  return (
    <div className={`flex items-center gap-3 py-2 ${past ? 'opacity-55' : ''}`}>
      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-subtle text-lg" aria-hidden>
        {(item.icon && item.icon.trim()) || eventEmoji(item.label)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm text-ink">{item.label}</div>
        <div className="text-xs text-ink-muted">{when}{item.yearly ? ' · every year' : ''}</div>
      </div>
      <div className="shrink-0 text-right">
        {days === 0 ? (
          <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">Today 🎉</span>
        ) : past ? (
          <span className="text-xs text-ink-muted">{-days} {days === -1 ? 'day' : 'days'} ago</span>
        ) : (
          <>
            <div className="text-xl font-semibold leading-none tabular-nums text-ink">{days}</div>
            <div className="text-xs text-ink-muted">{days === 1 ? 'day' : 'days'}</div>
          </>
        )}
      </div>
    </div>
  );
}

function CountdownEditor({ item, onChange, onRemove, placeholder, focus }) {
  return (
    <div className="space-y-1.5 py-2">
      <div className="flex items-center gap-1.5">
        <TextField
          value={item.icon ?? ''}
          onChange={icon => onChange({ icon })}
          aria-label="Emoji"
          title="Emoji (leave empty to pick one from the name)"
          placeholder={eventEmoji(item.label)}
          className="w-10 text-center text-base"
        />
        <TextField
          value={item.label}
          onChange={label => onChange({ label })}
          aria-label="Countdown name"
          placeholder={placeholder}
          autoFocus={focus}
          className="min-w-0 flex-1"
        />
        <RemoveButton label={item.label || 'countdown'} onClick={onRemove} />
      </div>
      <div className="flex items-center gap-2 pl-[46px]">
        <DateField value={item.date} onChange={date => onChange({ date })} aria-label="Date" className="w-[9rem]" />
        <label className="flex items-center gap-1.5 text-xs text-ink-muted">
          <input type="checkbox" checked={Boolean(item.yearly)} onChange={e => onChange({ yearly: e.target.checked })} className="size-4 accent-accent" />
          Every year
        </label>
      </div>
    </div>
  );
}

export default function CountdownsPanel() {
  const [items, { add, update, remove, setAll }] = useList('countdowns');
  const [editing, setEditing] = useState(false);
  const [focusId, setFocusId] = useState(null);
  const copy = useCopy();
  const today = midnight(useNow(60 * 1000));

  const rows = items
    .map(item => ({ item, date: nextDate(item, today) }))
    .filter(r => r.date)
    .map(r => ({ ...r, days: daysBetween(today, r.date) }))
    // Upcoming soonest first, then past ones (most recent first)
    .sort((a, b) => (a.days < 0) - (b.days < 0) || (a.days < 0 ? b.days - a.days : a.days - b.days));

  // Once a day, a little celebration for each countdown that's today
  const todayKey = dateKey(today);
  const dueToday = rows.filter(r => r.days === 0).map(r => r.item);
  useEffect(() => {
    for (const item of dueToday) {
      celebrateOnce(`countdown-${item.id}`, todayKey, { big: true, emoji: (item.icon && item.icon.trim()) || eventEmoji(item.label), title: `${item.label} is today!`, text: 'The countdown\'s over. Enjoy it!' });
    }
  }, [todayKey, dueToday.map(i => i.id).join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleEdit = () => {
    // Drop ones you added but never finished (no name or no date)
    if (editing) setAll(list => list.filter(i => String(i.label ?? '').trim() && i.date));
    setFocusId(null);
    setEditing(e => !e);
  };

  return (
    <Panel title={copy.countdowns} delay={0.12} editing={editing} onToggleEdit={toggleEdit}>
      {editing ? (
        <>
          <div className="divide-y divide-line">
            {items.map(item => (
              <CountdownEditor
                key={item.id}
                item={item}
                onChange={patch => update(item.id, patch)}
                onRemove={() => remove(item.id)}
                placeholder={copy.newCountdown}
                focus={item.id === focusId}
              />
            ))}
          </div>
          <AddButton onClick={() => setFocusId(add({ label: '', date: dateKey(new Date(today.getTime() + 30 * DAY_MS)), yearly: false }))}>
            Add countdown
          </AddButton>
        </>
      ) : rows.length ? (
        <div className="divide-y divide-line">
          {rows.map(r => <CountdownRow key={r.item.id} {...r} />)}
        </div>
      ) : (
        <p className="py-2 text-sm text-ink-muted">No countdowns yet. Press Edit to add a date you're looking forward to.</p>
      )}
    </Panel>
  );
}
