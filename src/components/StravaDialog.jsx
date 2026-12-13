import React, { useEffect, useRef, useState } from 'react';
import { ago } from '../garmin';
import { useStrava } from '../strava';
import {
  ErrorText, FORM_FIELD as FIELD, Modal, PRIMARY_BUTTON as PRIMARY, SECONDARY_BUTTON as SECONDARY,
} from './ui';

// Connect Strava: make your own Strava API app (once) and paste its Client
// ID and Secret → approve LifeOS on Strava in the browser → connected.

const STRAVA_ORANGE = '#FC5200';
const SETTINGS_URL = 'https://www.strava.com/settings/api';

function Copyable({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* select it by hand */ }
  };
  return (
    <span className="inline-flex items-center gap-1">
      <code className="rounded bg-subtle px-1.5 py-0.5 text-xs text-ink">{text}</code>
      <button type="button" onClick={copy} className="rounded px-1 text-xs font-medium text-accent hover:bg-accent-soft">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  );
}

function AppStep({ onSaved }) {
  const strava = useStrava();
  const [clientId, setClientId] = useState(strava.status.clientId ?? '');
  const [secret, setSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await strava.saveApp(clientId, secret);
      setSecret('');
      onSaved();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-ink-muted">
        Strava only shares your activities with apps you've set up yourself, so this takes a few minutes the first
        time. You only do it once.
      </p>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
        <li>
          Open <a href={SETTINGS_URL} target="_blank" rel="noreferrer" className="font-medium text-accent underline">strava.com/settings/api</a> and
          log in. (Strava may ask you to have a subscription to make an API app.)
        </li>
        <li>
          Fill in the form:
          <ul className="mt-1 space-y-1 text-ink-muted">
            <li><span className="text-ink">Application Name:</span> anything, e.g. <Copyable text="My dashboard" /></li>
            <li><span className="text-ink">Category:</span> any, e.g. Visualizer</li>
            <li><span className="text-ink">Website:</span> <Copyable text="http://localhost" /></li>
            <li><span className="text-ink">Authorization Callback Domain:</span> <Copyable text="localhost" /></li>
          </ul>
          Then agree to the terms and press <span className="font-medium">Create</span>. If it asks for an icon, any picture will do.
        </li>
        <li>On the next page, copy the <span className="font-medium">Client ID</span> and the <span className="font-medium">Client Secret</span> (press "show" first) into here.</li>
      </ol>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-ink-muted">Client ID</span>
        <input inputMode="numeric" required autoFocus value={clientId} onChange={e => setClientId(e.target.value.trim())} placeholder="123456" className={FIELD} />
      </label>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-ink-muted">Client Secret</span>
        <input type="password" autoComplete="off" required value={secret} onChange={e => setSecret(e.target.value.trim())} className={FIELD} />
      </label>
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy || !clientId || !secret} className={`${PRIMARY} w-full`}>
        {busy ? 'Saving…' : 'Next'}
      </button>
      <p className="text-xs text-ink-faint">
        These stay on this computer and are only ever sent to Strava.
      </p>
    </form>
  );
}

function ApproveStep({ onChangeApp }) {
  const strava = useStrava();
  const [url, setUrl] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(null);
  const { loadStatus, connected, authorizeUrl } = strava;
  const done = useRef(false);

  // The approve link is fetched ahead, so clicking it opens straight away
  // (browsers block pop-ups opened after waiting on a request)
  const fetchUrl = () => authorizeUrl().then(setUrl, err => setError(err.message));
  useEffect(() => { fetchUrl(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // While you're approving in the browser, check every couple of seconds
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(async () => {
      const s = await loadStatus();
      if (s.connected && !done.current) { done.current = true; clearInterval(timer); connected(); }
    }, 2000);
    return () => clearInterval(timer);
  }, [waiting, loadStatus, connected]);

  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        Now let LifeOS see your activities. Strava opens in your browser: press <span className="font-medium text-ink">Authorize</span> there,
        then come back here.
      </p>
      <ErrorText>{error}</ErrorText>
      <a
        href={url ?? undefined}
        target="_blank"
        rel="noreferrer"
        aria-disabled={!url}
        onClick={() => { setWaiting(true); fetchUrl(); }}
        className={`block w-full rounded-md px-4 py-2.5 text-center text-sm font-semibold text-white transition-opacity hover:opacity-90 ${url ? '' : 'pointer-events-none opacity-50'}`}
        style={{ backgroundColor: STRAVA_ORANGE }}
      >
        Connect with Strava
      </a>
      {waiting && <p className="text-center text-sm text-ink-muted">Waiting for you to approve on Strava…</p>}
      <p className="text-xs text-ink-faint">
        If Strava says the redirect URI is invalid, check the app's Authorization Callback Domain is <code>localhost</code>.{' '}
        <button type="button" onClick={onChangeApp} className="font-medium text-accent hover:underline">Change Client ID / Secret</button>
      </p>
    </div>
  );
}

function Connected() {
  const strava = useStrava();
  const [busy, setBusy] = useState(false);
  const name = strava.status.athlete?.name;

  const disconnect = async () => {
    if (!window.confirm('Disconnect Strava? LifeOS will forget its Strava login and synced activities on this computer. Habit ticks and goal progress already filled in stay.')) return;
    setBusy(true);
    try { await strava.disconnect(); } finally { setBusy(false); }
  };

  let lastSync = 'Not synced yet';
  if (strava.syncing) lastSync = 'Syncing…';
  else if (strava.syncedAt) lastSync = `Last synced ${ago(strava.syncedAt)} · ${strava.activities.length} activities`;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-lg bg-success-soft px-3 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success text-xs font-bold text-on-accent">✓</span>
        <div className="text-sm">
          <div className="font-medium text-ink">Connected{name ? ` as ${name}` : ''}</div>
          <div className="text-xs text-ink-muted">{lastSync}</div>
        </div>
      </div>
      {strava.error && <ErrorText>Last sync failed: {strava.error}</ErrorText>}
      <div className="space-y-1.5 text-xs text-ink-muted">
        <p><span className="font-medium text-ink">Habits:</span> press Edit on Habits and pick a Strava sport for a habit. Days you did one tick themselves.</p>
        <p><span className="font-medium text-ink">Goals:</span> press Edit on Goals and link a goal to Strava, e.g. run 500 km this year.</p>
        <p className="text-ink-faint">LifeOS syncs this year's activities when you open it, if it's been more than 30 minutes.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={strava.sync} disabled={strava.syncing} className={`${PRIMARY} flex-1`}>Sync now</button>
        <button type="button" onClick={disconnect} disabled={busy} className={`${SECONDARY} hover:text-danger`}>Disconnect</button>
      </div>
    </div>
  );
}

export default function StravaDialog() {
  const strava = useStrava();
  const { dialogOpen, closeDialog, status } = strava;
  const [step, setStep] = useState(null); // null = follow the status

  useEffect(() => { if (dialogOpen) setStep(null); }, [dialogOpen]);
  if (!dialogOpen) return null;

  const current = step === 'app'
    ? 'app'
    : !status.loaded ? 'checking' : status.connected ? 'connected' : status.hasApp ? 'approve' : 'app';

  return (
    <Modal open onClose={closeDialog} id="strava-dialog" className={current === 'app' ? 'max-w-md' : 'max-w-sm'} title={current === 'connected' ? 'Strava' : 'Connect Strava'}>
      {current === 'checking' && <p className="text-sm text-ink-muted">Checking…</p>}
      {current === 'app' && <AppStep onSaved={() => setStep(null)} />}
      {current === 'approve' && <ApproveStep onChangeApp={() => setStep('app')} />}
      {current === 'connected' && <Connected />}
    </Modal>
  );
}
