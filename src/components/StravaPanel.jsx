import React, { useState } from 'react';
import { useCopy } from '../copy';
import { useSection } from '../store';
import { ago } from '../garmin';
import { useNow } from '../time';
import {
  activityIcon, formatDistance, formatDuration, paceOf, sportName, totals, useStrava, weekCompare, weeklyTotals,
} from '../strava';
import { Panel, PRIMARY_BUTTON } from './ui';

// Strava's brand orange: their guidelines ask for it on "View on Strava" links
const STRAVA_ORANGE = '#FC5200';

// "+12%" / "−8%" against last week up to the same day (nothing if last week was empty)
function Change({ now, before }) {
  if (!before) return null;
  const pct = Math.round(((now - before) / before) * 100);
  const title = 'Compared with last week up to the same day';
  if (pct === 0) return <span className="text-ink-faint" title={title}>Same as last wk</span>;
  return <span className="text-ink-muted" title={title}>{pct > 0 ? '▲' : '▼'} {Math.abs(pct)}% on last wk</span>;
}

function Stat({ label, value, children }) {
  return (
    <div className="min-w-0 rounded-lg bg-subtle px-2.5 py-2">
      <div className="text-xs font-medium text-ink-muted">{label}</div>
      <div className="truncate text-lg font-semibold tabular-nums text-ink">{value}</div>
      {children && <div className="truncate text-xs">{children}</div>}
    </div>
  );
}

const weekLabel = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

// Distance per week for the last 8 weeks (moving time if nothing had a distance)
function WeekBars({ weeks, unit }) {
  const byDistance = weeks.some(w => w.distance > 0);
  const value = w => (byDistance ? w.distance : w.movingTime);
  const show = w => (byDistance ? formatDistance(w.distance, unit) : formatDuration(w.movingTime));
  const max = Math.max(...weeks.map(value), 1);
  const last = weeks.length - 1;

  return (
    <figure className="mt-3">
      <figcaption className="mb-1.5 flex justify-between text-xs text-ink-muted">
        <span>{byDistance ? 'Distance' : 'Time'} per week</span>
        <span className="tabular-nums">{show(weeks[last])} this week</span>
      </figcaption>
      <div className="flex h-16 items-end gap-0.5 border-b border-line" role="list">
        {weeks.map((w, i) => (
          <div
            key={w.week}
            role="listitem"
            title={`Week of ${weekLabel(w.week)}: ${show(w)} · ${w.count} ${w.count === 1 ? 'activity' : 'activities'}`}
            aria-label={`Week of ${weekLabel(w.week)}: ${show(w)}`}
            className="group flex h-full flex-1 items-end"
          >
            <div
              className={`w-full rounded-t transition-opacity group-hover:opacity-80 ${i === last ? 'bg-accent' : 'bg-accent/35'}`}
              style={{ height: value(w) > 0 ? `${Math.max(4, (value(w) / max) * 100)}%` : 0 }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-ink-faint">
        <span>{weekLabel(weeks[0].week)}</span>
        <span>This week</span>
      </div>
    </figure>
  );
}

// "Today", "Yesterday", "Thu", or "4 Dec" for older ones
function whenLabel(date, now) {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today - day) / 864e5);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return day.toLocaleDateString('en-GB', { weekday: 'short' });
  return day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

function ActivityRow({ a, unit, now }) {
  const pace = paceOf(a, unit);
  const facts = [
    a.distance > 0 && formatDistance(a.distance, unit),
    formatDuration(a.movingTime, { clock: a.distance > 0 }),
    pace,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-2.5 py-1.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-subtle text-base" aria-hidden>{activityIcon(a)}</span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm text-ink" title={a.name}>{a.name}</div>
        <div className="truncate text-xs tabular-nums text-ink-muted">
          <span className="sr-only">{sportName(a.sport)}, </span>{facts.join(' · ')}
        </div>
      </div>
      <span className="shrink-0 text-xs text-ink-faint">{whenLabel(a.date, now)}</span>
    </li>
  );
}

function NotConnected({ strava }) {
  return (
    <div className="space-y-3 py-1 text-center">
      <p className="text-sm text-ink-muted">
        See your runs, rides and workouts here. Habits and goals can fill themselves in from Strava too.
      </p>
      <button type="button" onClick={strava.openDialog} className={PRIMARY_BUTTON}>Connect Strava</button>
    </div>
  );
}

function SyncNote({ strava }) {
  const link = (text, onClick) => (
    <button type="button" onClick={onClick} className="rounded px-1 font-medium text-accent hover:bg-accent-soft">{text}</button>
  );
  if (strava.syncing) return <>Syncing Strava…</>;
  if (strava.error) return <><span className="text-warn">Couldn't sync: {strava.error}</span> {link('Try again', strava.sync)}</>;
  return (
    <>
      {link('Strava', strava.openDialog)} {strava.syncedAt ? `synced ${ago(strava.syncedAt)}` : 'not synced yet'} · {link('Sync now', strava.sync)}
      {' · '}
      <a href="https://www.strava.com/dashboard" target="_blank" rel="noreferrer" className="font-bold hover:underline" style={{ color: STRAVA_ORANGE }}>
        View on Strava
      </a>
    </>
  );
}

export default function StravaPanel() {
  const strava = useStrava();
  const copy = useCopy();
  const [settings = { units: 'km' }, setSettings] = useSection('strava');
  const [editing, setEditing] = useState(false);
  const now = useNow(60 * 1000);
  const unit = settings.units === 'mi' ? 'mi' : 'km';
  const connected = strava.status.connected;

  let body;
  if (!strava.status.loaded) {
    body = <p className="text-sm text-ink-muted">Checking…</p>;
  } else if (!connected && !strava.data) {
    body = <NotConnected strava={strava} />;
  } else {
    const acts = strava.activities;
    const { thisWeek, lastWeekSoFar } = weekCompare(acts, now);
    const year = totals(acts.filter(a => a.date >= `${now.getFullYear()}-01-01`));
    body = (
      <>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="This week" value={formatDistance(thisWeek.distance, unit)}>
            <Change now={thisWeek.distance} before={lastWeekSoFar.distance} />
          </Stat>
          <Stat label="Time" value={formatDuration(thisWeek.movingTime)}>
            <Change now={thisWeek.movingTime} before={lastWeekSoFar.movingTime} />
          </Stat>
          <Stat label="Activities" value={thisWeek.count}>
            {thisWeek.elevation > 0 && <span className="text-ink-muted">{unit === 'mi' ? `${Math.round(thisWeek.elevation * 3.281).toLocaleString()} ft` : `${thisWeek.elevation.toLocaleString()} m`} up</span>}
          </Stat>
        </div>

        <WeekBars weeks={weeklyTotals(acts, 8, now)} unit={unit} />

        {acts.length > 0 ? (
          <ul className="mt-3 divide-y divide-line" aria-label="Recent activities">
            {acts.slice(0, 5).map(a => <ActivityRow key={a.id} a={a} unit={unit} now={now} />)}
          </ul>
        ) : (
          <p className="mt-3 text-center text-sm text-ink-muted">No activities this year yet.</p>
        )}

        {year.count > 0 && (
          <p className="mt-2 text-xs text-ink-muted">
            <span className="font-medium text-ink">{now.getFullYear()} so far:</span>{' '}
            {[year.distance > 0 && formatDistance(year.distance, unit), formatDuration(year.movingTime), `${year.count} activities`].filter(Boolean).join(' · ')}
          </p>
        )}

        {editing && (
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs text-ink-muted">
            Show distances in
            {['km', 'mi'].map(u => (
              <button
                key={u}
                type="button"
                aria-pressed={unit === u}
                onClick={() => setSettings(s => ({ ...s, units: u }))}
                className={`rounded-md px-2 py-0.5 font-medium ${unit === u ? 'bg-accent text-on-accent' : 'hover:bg-subtle hover:text-ink'}`}
              >
                {u === 'km' ? 'kilometres' : 'miles'}
              </button>
            ))}
          </div>
        )}

        <p className="mt-3 text-center text-xs text-ink-faint">
          {connected ? <SyncNote strava={strava} /> : (
            <>Strava is disconnected · <button type="button" onClick={strava.openDialog} className="rounded px-1 font-medium text-accent hover:bg-accent-soft">Connect again</button></>
          )}
        </p>
      </>
    );
  }

  return (
    <Panel
      title={copy.strava}
      delay={0.15}
      editing={editing}
      onToggleEdit={connected || strava.data ? () => setEditing(e => !e) : undefined}
    >
      {body}
    </Panel>
  );
}
