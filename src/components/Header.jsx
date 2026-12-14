import React from 'react';
import { useCopy } from '../copy';
import { useSection } from '../store';
import ThemePicker from './ThemePicker';
import AvatarPicker from './AvatarPicker';
import HeaderArt from './HeaderArt';
import { useNow } from '../time';
import { InlineEdit } from './ui';

export default function Header({ customising, onCustomise }) {
  const [hero, setHero] = useSection('hero');
  const time = useNow(1000);
  const copy = useCopy();

  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const pad = n => String(n).padStart(2, '0');
  const timeStr = `${pad(time.getHours())}:${pad(time.getMinutes())}:${pad(time.getSeconds())}`;
  const dateStr = `${days[time.getDay()]}, ${time.getDate()} ${months[time.getMonth()]} ${time.getFullYear()}`;

  return (
    <header className="relative z-30 flex items-center justify-between gap-4">
      <HeaderArt />
      <div className="flex items-center gap-3">
        <AvatarPicker />
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-ink">
            {hero.name ? copy.titleBeforeName(time.getHours()) : copy.titleBeforeName(time.getHours()).replace(/,?\s*$/, ' ')}
            <InlineEdit
              value={hero.name}
              onSave={name => setHero(h => ({ ...h, name }))}
              label="your name"
              className={hero.name ? '' : 'text-base font-medium text-accent'}
              inputClassName="w-40 text-lg font-semibold"
            >
              {hero.name || '· Add your name'}
            </InlineEdit>
          </h1>
          <div className="text-sm text-ink-muted">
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
          <div className="font-display text-xl font-semibold tabular-nums text-ink">{timeStr}</div>
          <div className="text-sm text-ink-muted">{dateStr}</div>
        </div>
      </div>
    </header>
  );
}
