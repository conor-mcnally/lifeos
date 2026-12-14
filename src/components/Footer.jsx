import React, { useRef, useState } from 'react';
import BackupDialog from './BackupDialog';
import { defaultState, downloadBackup, parseBackup, useSection, useStore } from '../store';
import { useCalendar } from '../calendar';
import { useGarmin } from '../garmin';
import { useStrava } from '../strava';
import { useSpotify } from '../spotify';
import { InlineEdit } from './ui';
import { version } from '../../package.json'; // shown in the footer; set when releasing

const LINK = 'rounded-md px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-surface hover:text-ink';

export default function Footer() {
  const { state, setState } = useStore();
  const [motto, setMotto] = useSection('motto');
  const fileInput = useRef(null);
  const garmin = useGarmin();
  const strava = useStrava();
  const spotify = useSpotify();
  const calendar = useCalendar();
  const [backupsOpen, setBackupsOpen] = useState(false);

  const importBackup = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // allow picking the same file again later
    if (!file) return;
    try {
      const data = parseBackup(await file.text());
      if (window.confirm('Replace everything on the dashboard with this backup?')) setState(data);
    } catch (err) {
      window.alert(err.message);
    }
  };

  const reset = () => {
    if (window.confirm(
      'Reset the dashboard to the starting data in data.js?\n\n' +
      'This erases everything you have entered. Export a backup first if you want to keep it.'
    )) {
      setState(defaultState());
    }
  };

  return (
    <footer className="flex items-center justify-between gap-4 border-t border-line pt-4">
      <div className="text-sm italic text-ink-muted">
        “<InlineEdit
          value={motto}
          onSave={setMotto}
          label="the motto"
          className="italic"
          inputClassName="w-96 italic"
        />”
      </div>

      <div className="flex items-center gap-1">
        <button type="button" className={LINK} onClick={calendar.openDialog}>Calendars</button>
        <button type="button" className={LINK} onClick={garmin.openDialog}>Garmin</button>
        <button type="button" className={LINK} onClick={strava.openDialog}>Strava</button>
        <button type="button" className={LINK} onClick={spotify.openDialog}>Spotify</button>
        <button type="button" className={LINK} onClick={() => setBackupsOpen(true)}>Backups</button>
        <button type="button" className={LINK} onClick={() => downloadBackup(state)}>Export</button>
        <button type="button" className={LINK} onClick={() => fileInput.current.click()}>Import</button>
        <button type="button" className={`${LINK} hover:text-danger`} onClick={reset}>Reset</button>
        <input ref={fileInput} type="file" accept=".json,application/json" onChange={importBackup} className="hidden" />

        <span className="ml-3 text-xs text-ink-faint">LifeOS v{version}</span>
      </div>
      <BackupDialog open={backupsOpen} onClose={() => setBackupsOpen(false)} />
    </footer>
  );
}
