import React, { useEffect, useRef, useState } from 'react';
import { ago } from '../garmin';
import { SPOTIFY_GREEN, useSpotify } from '../spotify';
import {
  ErrorText, FORM_FIELD as FIELD, Modal, PRIMARY_BUTTON as PRIMARY, SECONDARY_BUTTON as SECONDARY,
} from './ui';

// Connect Spotify: make your own Spotify app (once) and paste its Client ID →
// approve LifeOS on Spotify in the browser → connected.

const DASHBOARD_URL = 'https://developer.spotify.com/dashboard';

// Where Spotify sends you back: this computer's address (Spotify doesn't
// accept "localhost"). Any port works, so this one stays right if it changes.
const redirectUri = () => `http://127.0.0.1:${window.location.port || 80}/spotify/callback`;

function Copyable({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* select it by hand */ }
  };
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <code className="truncate rounded bg-subtle px-1.5 py-0.5 text-xs text-ink">{text}</code>
      <button type="button" onClick={copy} className="shrink-0 rounded px-1 text-xs font-medium text-accent hover:bg-accent-soft">
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  );
}

function AppStep({ onSaved }) {
  const spotify = useSpotify();
  const [clientId, setClientId] = useState(spotify.status.clientId ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await spotify.saveApp(clientId);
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
        Spotify only shares your listening with apps you've set up yourself, so this takes a few minutes the first
        time. You only do it once. Spotify requires <span className="font-medium text-ink">Premium</span> for this.
      </p>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
        <li>
          Open <a href={DASHBOARD_URL} target="_blank" rel="noreferrer" className="font-medium text-accent underline">developer.spotify.com/dashboard</a>,
          log in, and press <span className="font-medium">Create app</span>.
        </li>
        <li>
          Fill in the form:
          <ul className="mt-1 space-y-1 text-ink-muted">
            <li><span className="text-ink">App name:</span> anything, e.g. <Copyable text="My dashboard" /></li>
            <li><span className="text-ink">App description:</span> anything, e.g. <Copyable text="Personal dashboard" /></li>
            <li><span className="text-ink">Redirect URI:</span> <Copyable text={redirectUri()} />, then press <span className="font-medium">Add</span></li>
            <li><span className="text-ink">If it asks which APIs you'll use:</span> tick <span className="font-medium">Web API</span></li>
          </ul>
          Then agree to the terms and press <span className="font-medium">Save</span>.
        </li>
        <li>On the app's page, copy the <span className="font-medium">Client ID</span> into here. (You don't need the Client Secret.)</li>
      </ol>
      <label className="block space-y-1">
        <span className="text-xs font-medium text-ink-muted">Client ID</span>
        <input required autoFocus autoComplete="off" spellCheck={false} value={clientId} onChange={e => setClientId(e.target.value.trim())} placeholder="32 letters and numbers" className={FIELD} />
      </label>
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy || !clientId} className={`${PRIMARY} w-full`}>
        {busy ? 'Saving…' : 'Next'}
      </button>
      <p className="text-xs text-ink-faint">It stays on this computer and is only ever sent to Spotify.</p>
    </form>
  );
}

function ApproveStep({ onChangeApp }) {
  const spotify = useSpotify();
  const [url, setUrl] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(null);
  const { loadStatus, connected, authorizeUrl } = spotify;
  const done = useRef(false);

  // The approve link is fetched ahead, so clicking it opens straight away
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
        Now let LifeOS see what you play. Spotify opens in your browser: press <span className="font-medium text-ink">Agree</span> there,
        then come back here.
      </p>
      <ErrorText>{error}</ErrorText>
      <a
        href={url ?? undefined}
        target="_blank"
        rel="noreferrer"
        aria-disabled={!url}
        onClick={() => { setWaiting(true); fetchUrl(); }}
        className={`block w-full rounded-full px-4 py-2.5 text-center text-sm font-bold text-black transition-opacity hover:opacity-90 ${url ? '' : 'pointer-events-none opacity-50'}`}
        style={{ backgroundColor: SPOTIFY_GREEN }}
      >
        Connect with Spotify
      </a>
      {waiting && <p className="text-center text-sm text-ink-muted">Waiting for you to agree on Spotify…</p>}
      <p className="text-xs text-ink-faint">
        If Spotify says the redirect URI isn't valid, check your app's Redirect URI is <code>{redirectUri()}</code>. If it says
        you're not allowed, the app's owner needs Premium.{' '}
        <button type="button" onClick={onChangeApp} className="font-medium text-accent hover:underline">Change Client ID</button>
      </p>
    </div>
  );
}

function Connected() {
  const spotify = useSpotify();
  const [busy, setBusy] = useState(false);
  const name = spotify.status.user?.name;

  const disconnect = async () => {
    if (!window.confirm('Disconnect Spotify? LifeOS will forget its Spotify login on this computer. Your listening log stays, so your weekly numbers don\'t start again from nothing if you reconnect.')) return;
    setBusy(true);
    try { await spotify.disconnect(); } finally { setBusy(false); }
  };
  const forget = async () => {
    if (!window.confirm('Forget everything? LifeOS will delete its Spotify login, your Client ID and your whole listening log on this computer. This can\'t be undone.')) return;
    setBusy(true);
    try { await spotify.disconnect({ forgetAll: true }); } finally { setBusy(false); }
  };

  let lastSync = 'Not synced yet';
  if (spotify.syncing) lastSync = 'Syncing…';
  else if (spotify.syncedAt) lastSync = `Last synced ${ago(spotify.syncedAt)} · ${spotify.plays.length} plays logged`;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 rounded-lg bg-success-soft px-3 py-2.5">
        {spotify.status.user?.image
          ? <img src={spotify.status.user.image} alt="" className="size-7 shrink-0 rounded-full object-cover" />
          : <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-success text-xs font-bold text-on-accent">✓</span>}
        <div className="text-sm">
          <div className="font-medium text-ink">Connected{name ? ` as ${name}` : ''}</div>
          <div className="text-xs text-ink-muted">{lastSync}</div>
        </div>
      </div>
      {spotify.error && <ErrorText>Last sync failed: {spotify.error}</ErrorText>}
      <div className="space-y-1.5 text-xs text-ink-muted">
        <p>Spotify only shares your last 50 plays, so LifeOS notes them down every 15 minutes while it's open. The longer it runs, the fuller your weeks get.</p>
        <p className="text-ink-faint">To take away LifeOS's access completely, also remove it at spotify.com/account/apps.</p>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={spotify.sync} disabled={spotify.syncing} className={`${PRIMARY} flex-1`}>Sync now</button>
        <button type="button" onClick={disconnect} disabled={busy} className={`${SECONDARY} hover:text-danger`}>Disconnect</button>
      </div>
      <button type="button" onClick={forget} disabled={busy} className="w-full text-center text-xs text-ink-faint hover:text-danger">
        Forget everything (login, Client ID and listening log)
      </button>
    </div>
  );
}

export default function SpotifyDialog() {
  const spotify = useSpotify();
  const { dialogOpen, closeDialog, status } = spotify;
  const [step, setStep] = useState(null); // null = follow the status

  useEffect(() => { if (dialogOpen) setStep(null); }, [dialogOpen]);
  if (!dialogOpen) return null;

  const current = step === 'app'
    ? 'app'
    : !status.loaded ? 'checking' : status.connected ? 'connected' : status.hasApp ? 'approve' : 'app';

  return (
    <Modal open onClose={closeDialog} id="spotify-dialog" className={current === 'app' ? 'max-w-md' : 'max-w-sm'} title={current === 'connected' ? 'Spotify' : 'Connect Spotify'}>
      {current === 'checking' && <p className="text-sm text-ink-muted">Checking…</p>}
      {current === 'app' && <AppStep onSaved={() => setStep(null)} />}
      {current === 'approve' && <ApproveStep onChangeApp={() => setStep('app')} />}
      {current === 'connected' && <Connected />}
    </Modal>
  );
}
