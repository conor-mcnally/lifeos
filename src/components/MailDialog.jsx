import React, { useEffect, useRef, useState } from 'react';
import { LABELS, SERVICES } from '../mail';
import { ErrorText, FORM_FIELD as FIELD, Modal, PRIMARY_BUTTON as PRIMARY, SECONDARY_BUTTON as SECONDARY } from './ui';

// Mail accounts: the inboxes you've connected (rename, remove) and adding
// another: pick the service, label it (Personal, Work…), set up that
// service's app once, then approve LifeOS in the browser.

export function ServiceMark({ provider, className = 'size-6 text-xs' }) {
  const s = SERVICES[provider] ?? { mark: '✉', colour: 'rgb(var(--ink-muted))' };
  return (
    <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-md font-bold text-white ${className}`} style={{ background: s.colour }}>
      {s.mark}
    </span>
  );
}

function Copyable({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* select it by hand */ }
  };
  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <code className="truncate rounded bg-subtle px-1.5 py-0.5 text-xs text-ink">{text}</code>
      <button type="button" onClick={copy} className="shrink-0 rounded px-1 text-xs font-medium text-accent hover:bg-accent-soft">{copied ? 'Copied' : 'Copy'}</button>
    </span>
  );
}

const A = ({ href, children }) => <a href={href} target="_blank" rel="noreferrer" className="font-medium text-accent underline">{children}</a>;
const B = ({ children }) => <span className="font-medium">{children}</span>;

// ── The accounts ───────────────────────────────────────────

function AccountRow({ account, mail, onReconnect }) {
  const [label, setLabel] = useState(account.label);
  const [busy, setBusy] = useState(false);
  const service = SERVICES[account.provider]?.name ?? account.provider;
  const save = () => { if (label.trim() && label.trim() !== account.label) mail.rename(account.id, label); else setLabel(account.label); };
  const remove = async () => {
    if (!window.confirm(`Remove ${account.label} (${account.email ?? service})? LifeOS forgets its login and saved inbox on this computer.`)) return;
    setBusy(true);
    try { await mail.remove(account.id); } finally { setBusy(false); }
  };
  return (
    <div className="flex items-center gap-2 py-2">
      <ServiceMark provider={account.provider} />
      <div className="min-w-0 flex-1">
        <input
          value={label}
          onChange={e => setLabel(e.target.value)}
          onBlur={save}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { setLabel(account.label); e.currentTarget.blur(); } }}
          aria-label={`Name for ${account.email ?? service}`}
          maxLength={24}
          className="w-full rounded border border-transparent bg-transparent px-1 text-sm font-medium text-ink outline-none hover:border-line focus:border-accent"
        />
        <div className="truncate px-1 text-xs text-ink-muted">
          {account.email ?? service}
          {!account.connected && <> · <button type="button" onClick={onReconnect} className="font-medium text-danger hover:underline">Signed out: reconnect</button></>}
        </div>
      </div>
      <button type="button" onClick={remove} disabled={busy} className="shrink-0 rounded px-1.5 py-1 text-xs text-ink-faint hover:text-danger">Remove</button>
    </div>
  );
}

// ── Adding one: which service, and what to call it ─────────

function PickStep({ onPick }) {
  const [provider, setProvider] = useState('gmail');
  const [label, setLabel] = useState('Personal');
  const [custom, setCustom] = useState(false);
  return (
    <form onSubmit={e => { e.preventDefault(); if (label.trim()) onPick(provider, label.trim()); }} className="space-y-4">
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-ink-muted">Service</div>
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Service">
          {Object.entries(SERVICES).map(([id, s]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={provider === id}
              onClick={() => setProvider(id)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${provider === id ? 'border-accent bg-accent-soft text-ink' : 'border-line text-ink-muted hover:border-line-strong'}`}
            >
              <ServiceMark provider={id} />
              <span className="text-left">
                {s.name}
                <span className="block text-[11px] font-normal text-ink-faint">{id === 'gmail' ? 'Google accounts' : 'Outlook, Hotmail, Microsoft 365'}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="text-xs font-medium text-ink-muted">Call it</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {LABELS.map(l => (
            <button key={l} type="button" aria-pressed={!custom && label === l} onClick={() => { setCustom(false); setLabel(l); }}
              className={`rounded-full px-3 py-1 text-xs font-medium ${!custom && label === l ? 'bg-accent text-on-accent' : 'bg-subtle text-ink-muted hover:text-ink'}`}>
              {l}
            </button>
          ))}
          {custom
            ? <input autoFocus value={label} onChange={e => setLabel(e.target.value)} maxLength={24} placeholder="e.g. Side project" aria-label="Account name" className={`${FIELD} w-40 py-1`} />
            : <button type="button" onClick={() => { setCustom(true); setLabel(''); }} className="rounded-full bg-subtle px-3 py-1 text-xs font-medium text-ink-muted hover:text-ink">Something else…</button>}
        </div>
      </div>
      <button type="submit" disabled={!label.trim()} className={`${PRIMARY} w-full`}>Next</button>
    </form>
  );
}

// ── Setting up a service's app (once per service) ──────────

function GmailSteps() {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
      <li>Open <A href="https://console.cloud.google.com/projectcreate">Google Cloud</A>, sign in, and create a project (any name).</li>
      <li>Turn on the <A href="https://console.cloud.google.com/apis/library/gmail.googleapis.com">Gmail API</A>: press <B>Enable</B>.</li>
      <li>
        Open <A href="https://console.cloud.google.com/auth/overview">Google Auth Platform</A> and press <B>Get started</B>: any app name, your email,
        audience <B>External</B>. Then under <B>Audience</B>, press <B>Publish app</B>, so you don't get signed out every 7 days.
      </li>
      <li>Under <B>Clients</B>, press <B>Create client</B>, choose <B>Desktop app</B>, and create it.</li>
      <li>Copy its <B>Client ID</B> and <B>Client secret</B> into here.</li>
    </ol>
  );
}

function OutlookSteps() {
  return (
    <ol className="list-decimal space-y-2 pl-5 text-sm text-ink">
      <li>
        Open <A href="https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade">App registrations</A> and sign in.
        (If it asks you to set up a directory or free Azure account first, the free option is fine.) Press <B>New registration</B>.
      </li>
      <li>
        Any name. Under <B>Supported account types</B>, choose <B>Accounts in any organizational directory and personal Microsoft accounts</B>.
        For <B>Redirect URI</B>, pick <B>Public client/native (mobile &amp; desktop)</B> and enter <Copyable text="http://127.0.0.1/mail/callback" />. Press <B>Register</B>.
      </li>
      <li>Under <B>Authentication</B>, turn <B>Allow public client flows</B> on and save.</li>
      <li>Under <B>API permissions</B>, add <B>Microsoft Graph → Delegated → Mail.ReadBasic</B>.</li>
      <li>Copy the <B>Application (client) ID</B> from <B>Overview</B> into here.</li>
    </ol>
  );
}

function SetupStep({ provider, mail, onSaved }) {
  const [clientId, setClientId] = useState(mail.providers[provider]?.clientId ?? '');
  const [clientSecret, setClientSecret] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const gmail = provider === 'gmail';
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError(null);
    try { await mail.saveApp(provider, { clientId, clientSecret }); onSaved(); } catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <form onSubmit={submit} className="space-y-4">
      <p className="text-sm text-ink-muted">
        {gmail ? 'Google' : 'Microsoft'} only lets apps read your inbox once you've set them up yourself, so this takes a few minutes the first time.
        You only do it once: every {SERVICES[provider].name} account you add uses it. LifeOS only sees senders, subjects and unread counts, never what your emails say.
      </p>
      {gmail ? <GmailSteps /> : <OutlookSteps />}
      <label className="block space-y-1">
        <span className="text-xs font-medium text-ink-muted">{gmail ? 'Client ID' : 'Application (client) ID'}</span>
        <input required autoFocus autoComplete="off" spellCheck={false} value={clientId} onChange={e => setClientId(e.target.value.trim())}
          placeholder={gmail ? '…apps.googleusercontent.com' : '1a2b3c4d-…'} className={FIELD} />
      </label>
      {gmail && (
        <label className="block space-y-1">
          <span className="text-xs font-medium text-ink-muted">Client secret</span>
          <input required type="password" autoComplete="off" spellCheck={false} value={clientSecret} onChange={e => setClientSecret(e.target.value.trim())} placeholder="GOCSPX-…" className={FIELD} />
        </label>
      )}
      {!gmail && <p className="text-xs text-ink-faint">Work or school accounts: some workplaces only allow apps their IT team has approved. If so, Microsoft will say an admin needs to approve it.</p>}
      <ErrorText>{error}</ErrorText>
      <button type="submit" disabled={busy || !clientId || (gmail && !clientSecret)} className={`${PRIMARY} w-full`}>{busy ? 'Saving…' : 'Next'}</button>
    </form>
  );
}

// ── Approving in the browser ───────────────────────────────

function ApproveStep({ provider, label, mail, onDone, onChangeApp }) {
  const [url, setUrl] = useState(null);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(null);
  const before = useRef(JSON.stringify(mail.accounts.map(a => [a.id, a.connected, a.label])));
  const done = useRef(false);

  const fetchUrl = () => mail.start(provider, label).then(setUrl, err => setError(err.message));
  useEffect(() => { fetchUrl(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // While you approve in the browser, look for the new (or reconnected) account
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(async () => {
      const s = await mail.reload();
      const now = JSON.stringify((s.accounts ?? []).map(a => [a.id, a.connected, a.label]));
      if (now !== before.current && !done.current) { done.current = true; clearInterval(timer); await mail.check(); onDone(); }
    }, 2000);
    return () => clearInterval(timer);
  }, [waiting]); // eslint-disable-line react-hooks/exhaustive-deps

  const name = SERVICES[provider].name;
  return (
    <div className="space-y-4">
      <p className="text-sm text-ink-muted">
        {provider === 'gmail' ? 'Google' : 'Microsoft'} opens in your browser. Sign in to the account you want as <span className="font-medium text-ink">{label}</span>, allow LifeOS, then come back here.
      </p>
      {provider === 'gmail' && <p className="text-xs text-ink-faint">Google will say the app isn't verified, because it's your own. Press <B>Advanced</B>, then <B>Go to</B> your app's name.</p>}
      <ErrorText>{error}</ErrorText>
      <a
        href={url ?? undefined}
        target="_blank"
        rel="noreferrer"
        aria-disabled={!url}
        onClick={() => { setWaiting(true); fetchUrl(); }}
        className={`flex w-full items-center justify-center gap-2 ${PRIMARY} ${url ? '' : 'pointer-events-none opacity-50'}`}
      >
        <ServiceMark provider={provider} className="size-5 text-[10px]" /> Connect with {name}
      </a>
      {waiting && <p className="text-center text-sm text-ink-muted">Waiting for you to allow it in the browser…</p>}
      <p className="text-xs text-ink-faint">
        Wrong {provider === 'gmail' ? 'Client ID or secret' : 'Application ID'}? <button type="button" onClick={onChangeApp} className="font-medium text-accent hover:underline">Change it</button>
      </p>
    </div>
  );
}

export default function MailDialog({ mail, start, onClose }) {
  // step: list | pick | setup | approve; `start` can jump in (e.g. reconnect)
  const [step, setStep] = useState(start?.step ?? (mail.accounts.length ? 'list' : 'pick'));
  const [choice, setChoice] = useState(start?.choice ?? null); // { provider, label }

  const pick = (provider, label) => {
    setChoice({ provider, label });
    setStep(mail.providers[provider]?.hasApp ? 'approve' : 'setup');
  };
  const title = step === 'list' ? 'Mail accounts' : choice ? `Add ${choice.label} (${SERVICES[choice.provider].name})` : 'Add an inbox';

  return (
    <Modal open onClose={onClose} id="mail-dialog" title={title} className={step === 'setup' ? 'max-w-lg' : 'max-w-md'}>
      {step === 'list' && (
        <div className="space-y-3">
          <div className="divide-y divide-line">
            {mail.accounts.map(a => (
              <AccountRow key={a.id} account={a} mail={mail} onReconnect={() => { setChoice({ provider: a.provider, label: a.label }); setStep('approve'); }} />
            ))}
          </div>
          <button type="button" onClick={() => { setChoice(null); setStep('pick'); }} className={`${SECONDARY} w-full`}>+ Add an inbox</button>
          <p className="text-xs text-ink-faint">Click a name to change it. LifeOS only sees senders, subjects and unread counts, and can't send, change or delete anything.</p>
        </div>
      )}
      {step === 'pick' && <PickStep onPick={pick} />}
      {step === 'setup' && <SetupStep provider={choice.provider} mail={mail} onSaved={() => setStep('approve')} />}
      {step === 'approve' && <ApproveStep provider={choice.provider} label={choice.label} mail={mail} onDone={() => setStep('list')} onChangeApp={() => setStep('setup')} />}
    </Modal>
  );
}
