import React, { useEffect, useRef, useState } from 'react';
import { useSection } from '../store';
import { animalById, ANIMALS, shrinkPhoto } from '../avatars';

// The picture itself: your photo, an animal, or your initial (👋 with no name)
export function Avatar({ avatar, name, className = 'size-11 rounded-xl text-lg' }) {
  const animal = avatar?.animal && animalById(avatar.animal);
  if (avatar?.photo) {
    return <img src={avatar.photo} alt="" className={`${className} object-cover`} />;
  }
  if (animal) {
    return (
      <span className={`${className} flex items-center justify-center leading-none`} style={{ background: animal.bg }}>
        <span className="text-[1.55em]">{animal.emoji}</span>
      </span>
    );
  }
  return (
    <span className={`${className} flex items-center justify-center bg-accent font-display font-semibold text-on-accent`}>
      {name ? name.charAt(0).toUpperCase() : '👋'}
    </span>
  );
}

const OPTION = 'rounded-lg ring-2 transition';

// The header picture: click it to choose an animal or upload a photo
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const BIRTHDAY_FIELD = 'rounded-md border border-line-strong bg-surface px-1.5 py-1 text-xs text-ink outline-none focus:border-accent';

export default function AvatarPicker() {
  const [hero, setHero] = useSection('hero');
  // Saved as "MM-DD"; either part empty clears it
  const setBirthday = (month, day) => setHero(h => ({ ...h, birthday: month && day ? `${month}-${day}` : '' }));
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);
  const box = useRef(null);
  const fileInput = useRef(null);
  const avatar = hero.avatar ?? null;

  // Close on a click outside or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => { if (!box.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (next) => {
    setHero(h => {
      const { avatar: _old, ...rest } = h;
      return next ? { ...rest, avatar: next } : rest;
    });
    setError(null);
    setOpen(false);
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // picking the same file again still counts
    if (!file) return;
    try {
      choose({ photo: await shrinkPhoto(file) });
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div ref={box} className="relative shrink-0">
      <button
        type="button"
        onClick={() => { setOpen(o => !o); setError(null); }}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Change profile picture"
        title="Change profile picture"
        className="group relative block rounded-xl ring-accent/50 ring-offset-2 ring-offset-page transition hover:ring-2 focus-visible:ring-2"
      >
        <Avatar avatar={avatar} name={hero.name} className="size-11 overflow-hidden rounded-xl text-lg" />
        <span
          aria-hidden
          className="absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full border border-line bg-surface text-[10px] text-ink-muted opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
        >
          ✎
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Choose a profile picture"
          className="absolute left-0 top-full z-20 mt-2 w-[19rem] rounded-xl border border-line bg-surface p-3 shadow-lg"
        >
          <div className="mb-2 text-xs font-medium text-ink-muted">Profile picture</div>
          <div className="grid grid-cols-6 gap-1.5">
            {ANIMALS.map(a => {
              const selected = avatar?.animal === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => choose({ animal: a.id })}
                  aria-pressed={selected}
                  aria-label={a.name}
                  title={a.name}
                  className={`${OPTION} ${selected ? 'ring-accent' : 'ring-transparent hover:ring-line-strong'}`}
                >
                  <Avatar avatar={{ animal: a.id }} className="size-10 rounded-lg text-base" />
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-xs">
            {avatar?.photo && <Avatar avatar={avatar} className="size-8 rounded-lg ring-2 ring-accent" />}
            <button
              type="button"
              onClick={() => fileInput.current.click()}
              className="rounded-md border border-line px-2.5 py-1 font-medium text-ink hover:border-accent"
            >
              {avatar?.photo ? 'Change photo' : 'Upload a photo'}
            </button>
            {avatar && (
              <button type="button" onClick={() => choose(null)} className="rounded-md px-2 py-1 font-medium text-ink-muted hover:bg-subtle hover:text-ink">
                {hero.name ? `Use my initial (${hero.name.charAt(0).toUpperCase()})` : 'Remove picture'}
              </button>
            )}
            <input ref={fileInput} type="file" accept="image/*" onChange={upload} className="hidden" aria-label="Upload a photo" />
          </div>
          {error && <p role="alert" className="mt-2 text-xs text-danger">{error}</p>}

          {/* Birthday (day and month only): the header wishes you a happy one */}
          <div className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-xs">
            <span className="font-medium text-ink-muted">Birthday</span>
            <select
              value={hero.birthday?.slice(3) ?? ''}
              onChange={e => setBirthday(hero.birthday?.slice(0, 2) || '01', e.target.value)}
              aria-label="Birthday day"
              className={BIRTHDAY_FIELD}
            >
              <option value="">Day</option>
              {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map(d => <option key={d} value={d}>{Number(d)}</option>)}
            </select>
            <select
              value={hero.birthday?.slice(0, 2) ?? ''}
              onChange={e => setBirthday(e.target.value, hero.birthday?.slice(3) || '01')}
              aria-label="Birthday month"
              className={BIRTHDAY_FIELD}
            >
              <option value="">Month</option>
              {MONTHS.map((m, i) => <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>)}
            </select>
            {hero.birthday && (
              <button type="button" onClick={() => setHero(h => ({ ...h, birthday: '' }))} className="rounded px-1 text-ink-faint hover:text-ink">
                Clear
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
