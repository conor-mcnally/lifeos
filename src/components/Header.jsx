import React, { useEffect } from 'react';
import { celebrateOnce } from './Celebrate';
import { useCopy } from '../copy';
import { useSection } from '../store';
import ThemePicker from './ThemePicker';
import AvatarPicker from './AvatarPicker';
import HeaderArt from './HeaderArt';
import { dateKey, useNow } from '../time';
import { InlineEdit } from './ui';
import { OPEN_AMBIENT } from './Ambient';

export default function Header({ customising, onCustomise }) {
  const [hero, setHero] = useSection('hero');
  const time = useNow(1000);
  const copy = useCopy();

  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const pad = n => String(n).padStart(2, '0');
  const timeStr = `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
  const dateStr = `${days[time.getDay()]}, ${time.getDate()} ${months[time.getMonth()]} ${time.getFullYear()}`;
  const today = dateKey(time);
  const birthday = Boolean(hero.birthday) && today.slice(5) === hero.birthday;
  const greeting = birthday ? 'Happy birthday, ' : copy.titleBeforeName(time.getHours());

  useEffect(() => {
    if (birthday) celebrateOnce('birthday', today, { big: true, emoji: '🎂', title: `Happy birthday${hero.name ? `, ${hero.name}` : ''}!`, text: 'Hope it\'s a great one.' });
  }, [birthday, today, hero.name]);

  return (
    <header className="app-header relative z-30 flex items-center justify-between gap-4 rounded-xl">
      {/* The theme's header backdrop, if it has one (--header-bg); the art sits on it */}
      <div aria-hidden className="header-backdrop pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-xl" />
      <HeaderArt />
      <div className="flex items-center gap-3">
        <AvatarPicker />
        <div>
          <h1 className="header-ink font-display text-xl font-semibold tracking-tight">
            {hero.name ? greeting : greeting.replace(/,?\s*$/, ' ')}
            <InlineEdit
              value={hero.name}
              onSave={name => setHero(h => ({ ...h, name }))}
              label="your name"
              className={hero.name ? '' : 'text-base font-medium text-accent'}
              inputClassName="w-40 text-lg font-semibold"
            >
              {hero.name || '· Add your name'}
            </InlineEdit>
            {birthday && <span aria-hidden> 🎂</span>}
          </h1>
          <div className="header-muted text-sm">
            <InlineEdit
              value={hero.title}
              onSave={title => setHero(h => ({ ...h, title }))}
              label="your subtitle"
              inputClassName="w-80"
            />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_AMBIENT))}
            title="Ambient mode: a calm full-screen clock (A)"
            aria-label="Ambient mode"
            className="flex size-[30px] items-center justify-center rounded-lg border border-line bg-surface text-sm text-ink-muted transition-colors hover:border-accent hover:text-ink"
          >
            <span aria-hidden>☾</span>
          </button>
          <button
            type="button"
            onClick={onCustomise}
            aria-pressed={customising}
            title={customising ? 'Finish arranging' : 'Add, remove and move modules'}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
              customising
                ? 'border-accent bg-accent text-on-accent'
                : 'border-line bg-surface text-ink-muted hover:border-accent hover:text-ink'
            }`}
          >
            <span aria-hidden className="text-sm leading-none">▦</span>
            {customising ? 'Done' : 'Customise'}
          </button>
          <ThemePicker />
        </div>
        <div className="text-right">
          <div className="header-ink font-display text-xl font-semibold tabular-nums">{timeStr}</div>
          <div className="header-muted text-sm">{dateStr}</div>
        </div>
      </div>
    </header>
  );
}
