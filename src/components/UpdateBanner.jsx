import React, { useEffect, useState } from 'react';
import { flushSaves } from '../store';

// In the desktop app: a banner when a newer version is out. The app
// downloads it by itself (electron/updater.cjs), then this offers "Restart
// to update". If this copy can't update itself, it links straight to the
// file to download instead. (The browser version has no /app/info, so this
// shows nothing there.)
const HEADERS = { 'X-Requested-With': 'lifeos' };
const BUTTON = 'shrink-0 rounded-md bg-accent px-3 py-1 font-semibold text-on-accent hover:opacity-90 disabled:opacity-60';

export default function UpdateBanner() {
  const [info, setInfo] = useState(null);
  const [hidden, setHidden] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [error, setError] = useState(null);
  const stage = info?.updateState?.stage;

  useEffect(() => {
    let cancelled = false;
    const check = () => fetch('/app/info', { cache: 'no-store' })
      .then(res => (res.ok ? res.json() : null))
      .catch(() => null)
      .then(data => { if (!cancelled && data?.desktop) setInfo(data); });
    check();
    // Every hour; every second while it downloads, for the progress
    const timer = setInterval(check, stage === 'downloading' ? 1000 : 60 * 60 * 1000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [stage]);

  if (!info?.update || hidden) return null;
  const { update, updateState: s } = info;

  const restart = async () => {
    setRestarting(true);
    setError(null);
    try {
      await flushSaves(); // your last change is in the file before the app quits
      const res = await fetch('/app/update/install', { method: 'POST', headers: HEADERS });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'Couldn\'t start the update');
    } catch (err) {
      setRestarting(false);
      setError(err.message);
    }
  };
  const retry = () => fetch('/app/update/retry', { method: 'POST', headers: HEADERS }).then(() => setInfo(i => ({ ...i, updateState: { stage: 'downloading', progress: 0 } })));

  let message;
  let action = null;
  if (restarting || stage === 'installing') {
    message = <>Updating to <span className="font-semibold">version {update.version}</span>. LifeOS will close and open again by itself.</>;
  } else if (stage === 'ready') {
    message = <><span className="font-semibold">Version {update.version}</span> of LifeOS is ready to install (you have {info.version}). Your data stays as it is.</>;
    action = <button type="button" onClick={restart} className={BUTTON}>Restart to update</button>;
  } else if (stage === 'downloading') {
    const pct = Math.round((s.progress ?? 0) * 100);
    message = <>Downloading <span className="font-semibold">version {update.version}</span> of LifeOS… {pct}%</>;
    action = (
      <div className="h-1.5 w-32 overflow-hidden rounded-full bg-surface" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Download progress">
        <div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    );
  } else if (stage === 'failed') {
    message = <>Couldn't update to <span className="font-semibold">version {update.version}</span>: {s.error}</>;
    action = (
      <>
        <button type="button" onClick={retry} className={BUTTON}>Try again</button>
        <a href={update.download} target="_blank" rel="noopener noreferrer" className="shrink-0 font-medium text-accent hover:underline">Download it yourself</a>
      </>
    );
  } else {
    // Can't update itself (or an older desktop app): the file to install by hand
    const why = s?.reason === 'move LifeOS to your Applications folder first'
      ? ' To update by itself next time, keep LifeOS in your Applications folder.'
      : '';
    message = <><span className="font-semibold">Version {update.version}</span> of LifeOS is available (you have {info.version}). Download it and open it to install. Your data stays as it is.{why}</>;
    action = <a href={update.download} target="_blank" rel="noopener noreferrer" className={BUTTON}>Download</a>;
  }

  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl border border-accent/40 bg-accent-soft px-4 py-2.5 text-sm text-ink">
      <span aria-hidden>✨</span>
      <span className="flex-1">
        {message}
        {error && <span className="ml-1 text-danger">{error}</span>}
      </span>
      {action}
      {!restarting && stage !== 'installing' && (
        <button type="button" onClick={() => setHidden(true)} aria-label="Hide until next time" className="text-ink-muted hover:text-ink">×</button>
      )}
    </div>
  );
}
