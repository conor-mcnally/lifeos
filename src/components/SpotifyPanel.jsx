import React, { useState } from 'react';
import { useCopy } from '../copy';
import { ago } from '../garmin';
import { addDays, dateKey, useNow, weekKey } from '../time';
import {
  busiestTime, listened, newArtists, SPOTIFY_GREEN, topPlayed, useNowPlaying, useSpotify, weekly,
} from '../spotify';
import { Panel, PRIMARY_BUTTON } from './ui';

// The Spotify block: what's playing, this week's listening day by day against
// last week, your top artists and tracks, and when you listen most.

// "▲ 12% on last wk" against last week up to the same day (nothing if last week was empty)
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

// Album art: square, barely rounded (Spotify's guidelines: don't crop or reshape it)
function Art({ src, size = 'size-10', round = false }) {
  if (!src) {
    return <span className={`${size} flex shrink-0 items-center justify-center ${round ? 'rounded-full' : 'rounded'} bg-line text-ink-faint`} aria-hidden>♪</span>;
  }
  return <img src={src} alt="" loading="lazy" className={`${size} shrink-0 ${round ? 'rounded-full' : 'rounded'} object-cover`} />;
}

const SpotifyLink = ({ href, children, className = '' }) => (href
  ? <a href={href} target="_blank" rel="noreferrer" className={`hover:underline ${className}`}>{children}</a>
  : <span className={className}>{children}</span>);

// Three little bars bouncing while music plays (still if you'd rather less motion)
function Playing({ paused }) {
  return (
    <span className={`eq inline-flex h-3 items-end gap-[2px] ${paused ? 'is-paused' : ''}`} aria-hidden>
      <span /><span /><span />
    </span>
  );
}

function NowPlaying({ now }) {
  const tick = useNow(1000);
  const elapsed = now.playing ? Math.min(now.durationMs, now.progressMs + (tick - now.at)) : now.progressMs;
  const pct = now.durationMs ? (elapsed / now.durationMs) * 100 : 0;
  return (
    <div className="flex items-center gap-3 rounded-lg bg-subtle p-2">
      <Art src={now.image} size="size-11" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
          <Playing paused={!now.playing} /> {now.playing ? 'Listening now' : 'Paused'}
        </div>
        <SpotifyLink href={now.url} className="block truncate text-sm font-medium text-ink">{now.name}</SpotifyLink>
        <div className="truncate text-xs text-ink-muted">{now.artists.join(', ')}</div>
        <div className="mt-1 h-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Song progress" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}

function LastPlayed({ play }) {
  return (
    <div className="flex items-center gap-3 px-0.5">
      <Art src={play.image} size="size-9" />
      <div className="min-w-0 flex-1">
        <SpotifyLink href={play.url} className="block truncate text-sm text-ink">{play.name}</SpotifyLink>
        <div className="truncate text-xs text-ink-muted">{play.artists.join(', ')}</div>
      </div>
      <span className="shrink-0 text-xs text-ink-faint">Last played {ago(new Date(play.at))}</span>
    </div>
  );
}

const weekday = (day, style = 'short') => new Date(`${day}T12:00:00`).toLocaleDateString('en-GB', { weekday: style });

// This week day by day; last week's same days as an outline behind each bar
function WeekBars({ days, today }) {
  const max = Math.max(...days.map(d => Math.max(d.ms, d.lastWeekMs)), 1);
  const busiest = days.reduce((a, b) => (b.ms > a.ms ? b : a));
  const h = (ms) => (ms > 0 ? `${Math.max(4, (ms / max) * 100)}%` : 0);
  return (
    <figure className="mt-3">
      <figcaption className="mb-1.5 flex justify-between gap-2 text-xs text-ink-muted">
        <span>Listening per day</span>
        {busiest.ms > 0 && <span className="truncate">Busiest: {weekday(busiest.day)} · {listened(busiest.ms)}</span>}
      </figcaption>
      <div className="flex h-20 items-end gap-1.5 border-b border-line" role="list">
        {days.map(d => (
          <div
            key={d.day}
            role="listitem"
            title={`${weekday(d.day, 'long')}: ${d.future ? 'still to come' : listened(d.ms)}${d.lastWeekMs ? ` · last week ${listened(d.lastWeekMs)}` : ''}`}
            aria-label={`${weekday(d.day, 'long')}: ${d.future ? 'still to come' : listened(d.ms)}`}
            className="group relative flex h-full flex-1 items-end justify-center"
          >
            <div className="absolute inset-x-0 bottom-0 rounded-t border border-dashed border-line-strong" style={{ height: h(d.lastWeekMs) }} />
            <div
              className={`relative w-full rounded-t transition-opacity group-hover:opacity-80 ${d.day === today ? 'bg-accent' : 'bg-accent/45'}`}
              style={{ height: h(d.ms) }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex gap-1.5 text-center text-[11px]">
        {days.map(d => (
          <span key={d.day} className={`flex-1 ${d.day === today ? 'font-bold text-accent' : 'text-ink-faint'}`}>{weekday(d.day, 'narrow')}</span>
        ))}
      </div>
      <p className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-faint">
        <span className="inline-block h-2 w-3 rounded-sm border border-dashed border-line-strong" aria-hidden /> last week
      </p>
    </figure>
  );
}

// Top artists or tracks, with a faint bar for how much each was played
function TopList({ items, kind, fromSpotify }) {
  const max = Math.max(...items.map(i => i.plays ?? 0), 1);
  return (
    <ol className="space-y-1">
      {items.map((item, i) => (
        <li key={item.key ?? item.url ?? item.name} className="relative flex items-center gap-2.5 overflow-hidden rounded-md px-1.5 py-1">
          {!fromSpotify && <div className="absolute inset-y-0 left-0 bg-accent-soft" style={{ width: `${(item.plays / max) * 100}%` }} aria-hidden />}
          <span className="relative w-3 shrink-0 text-right text-xs tabular-nums text-ink-faint">{i + 1}</span>
          <span className="relative"><Art src={item.image} size="size-8" round={kind === 'artists'} /></span>
          <div className="relative min-w-0 flex-1">
            <SpotifyLink href={item.url} className="block truncate text-sm text-ink">{item.name}</SpotifyLink>
            {kind === 'tracks' && <div className="truncate text-xs text-ink-muted">{item.artists?.join(', ')}</div>}
          </div>
          {!fromSpotify && (
            <span className="relative shrink-0 text-xs tabular-nums text-ink-muted">
              {item.plays} {item.plays === 1 ? 'play' : 'plays'} · {listened(item.ms)}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

function Top({ plays, top, now }) {
  const [kind, setKind] = useState('artists');
  const first = weekKey(now);
  const thisWeek = topPlayed(plays, { first, last: dateKey(now), by: kind === 'artists' ? 'artist' : 'track' });
  // Images and links for artists come from Spotify's own top list when it has them
  const byName = new Map(top.artists.map(a => [a.name, a]));
  const items = kind === 'artists' ? thisWeek.map(a => ({ ...a, image: byName.get(a.name)?.image ?? a.image, url: byName.get(a.name)?.url ?? null })) : thisWeek;
  const fromSpotify = thisWeek.length < 3; // not much logged this week yet: Spotify's own last-4-weeks list
  const shown = fromSpotify ? (kind === 'artists' ? top.artists : top.tracks).slice(0, 5) : items;

  return (
    <section className="mt-3">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs text-ink-muted">{fromSpotify ? 'Your top, last 4 weeks' : 'Top this week'}</span>
        <div className="flex rounded-md bg-subtle p-0.5 text-xs" role="group" aria-label="Show top">
          {['artists', 'tracks'].map(k => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(k)}
              className={`rounded px-2 py-0.5 font-medium capitalize ${kind === k ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'}`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      {shown.length ? <TopList items={shown} kind={kind} fromSpotify={fromSpotify} /> : <p className="text-sm text-ink-muted">Nothing yet.</p>}
    </section>
  );
}

function NotConnected({ spotify }) {
  return (
    <div className="space-y-3 py-1 text-center">
      <p className="text-sm text-ink-muted">
        See what you're playing, how much you listened each day this week, and your top artists and tracks.
      </p>
      <button type="button" onClick={spotify.openDialog} className={PRIMARY_BUTTON}>Connect Spotify</button>
    </div>
  );
}

function SyncNote({ spotify }) {
  const link = (text, onClick) => (
    <button type="button" onClick={onClick} className="rounded px-1 font-medium text-accent hover:bg-accent-soft">{text}</button>
  );
  if (spotify.syncing) return <>Syncing Spotify…</>;
  if (spotify.error) return <><span className="text-warn">Couldn't sync: {spotify.error}</span> {link('Try again', spotify.sync)}</>;
  return (
    <>
      {link('Spotify', spotify.openDialog)} {spotify.syncedAt ? `synced ${ago(spotify.syncedAt)}` : 'not synced yet'} · {link('Sync now', spotify.sync)}
      {' · '}
      <a href="https://open.spotify.com" target="_blank" rel="noreferrer" className="font-bold hover:underline" style={{ color: SPOTIFY_GREEN }}>
        Open Spotify
      </a>
    </>
  );
}

export default function SpotifyPanel() {
  const spotify = useSpotify();
  const copy = useCopy();
  const now = useNow(60 * 1000);
  const connected = spotify.status.connected;
  const playing = useNowPlaying(connected);

  let body;
  if (!spotify.status.loaded) {
    body = <p className="text-sm text-ink-muted">Checking…</p>;
  } else if (!connected && !spotify.data) {
    body = <NotConnected spotify={spotify} />;
  } else {
    const { plays, top } = spotify;
    const week = weekly(plays, now);
    const fresh = newArtists(plays, now);
    const when = busiestTime(plays, now);
    const oldest = plays.length ? new Date(plays[plays.length - 1].at) : null;
    const young = !oldest || oldest > new Date(`${addDays(weekKey(now), -7)}T00:00`);
    body = (
      <>
        {playing ? <NowPlaying now={playing} /> : plays[0] && <LastPlayed play={plays[0]} />}

        <div className="mt-3 grid grid-cols-3 gap-2">
          <Stat label="This week" value={listened(week.thisWeek.ms)}>
            <Change now={week.thisWeek.ms} before={week.lastWeekSoFar.ms} />
          </Stat>
          <Stat label="Plays" value={week.thisWeek.plays}>
            <Change now={week.thisWeek.plays} before={week.lastWeekSoFar.plays} />
          </Stat>
          <Stat label="Artists" value={week.thisWeek.artists}>
            {fresh > 0 && <span className="text-ink-muted">{fresh} new to you</span>}
          </Stat>
        </div>

        <WeekBars days={week.days} today={dateKey(now)} />
        <Top plays={plays} top={top} now={now} />

        {when && (
          <p className="mt-2 text-xs text-ink-muted">
            You listen most <span className="font-medium text-ink">{when.label}</span> ({Math.round(when.share * 100)}% of plays, last 4 weeks).
          </p>
        )}
        {young && (
          <p className="mt-2 text-xs text-ink-faint">
            Your week fills in as LifeOS keeps track: Spotify only shares your last 50 plays, so it notes them down while it's open.
          </p>
        )}

        <p className="mt-3 text-center text-xs text-ink-faint">
          {connected ? <SyncNote spotify={spotify} /> : (
            <>Spotify is disconnected · <button type="button" onClick={spotify.openDialog} className="rounded px-1 font-medium text-accent hover:bg-accent-soft">Connect again</button></>
          )}
        </p>
      </>
    );
  }

  return <Panel title={copy.spotify} delay={0.15}>{body}</Panel>;
}
