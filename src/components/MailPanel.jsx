import React, { useState } from 'react';
import { useCopy } from '../copy';
import { ago } from '../garmin';
import { allMessages, SERVICES, useMail, when } from '../mail';
import { useSection } from '../store';
import MailDialog, { ServiceMark } from './MailDialog';
import { Panel } from './ui';

// Mail: unread email from every inbox you've connected (Gmail, Outlook),
// with a switcher between them (All · Personal · Work). Read-only: each
// email opens in Gmail or Outlook.
export default function MailPanel() {
  const mail = useMail();
  const copy = useCopy();
  const [settings, setSettings] = useSection('mail');
  const [dialog, setDialog] = useState(null); // null, or how to open it: {} or { step, choice }
  const accounts = mail.accounts;
  const tab = accounts.some(a => a.id === settings?.tab) ? settings.tab : 'all';
  const shown = tab === 'all' ? accounts : accounts.filter(a => a.id === tab);
  const messages = allMessages(shown);
  const unread = (list) => list.reduce((n, a) => n + (a.unread ?? 0), 0);
  const signedOut = shown.filter(a => !a.connected);
  const failed = shown.filter(a => a.connected && mail.results[a.id]?.ok === false);
  const checkedAt = shown.map(a => a.syncedAt).filter(Boolean).sort()[0];

  return (
    <Panel
      title={copy.mail}
      aside={accounts.length ? `${unread(accounts)} unread` : null}
      delay={0.15}
      editing={false}
      onToggleEdit={accounts.length ? () => setDialog({}) : undefined}
    >
      {!mail.loaded ? (
        <p className="text-sm text-ink-muted">Loading…</p>
      ) : !accounts.length ? (
        <div className="space-y-3 text-sm">
          <p className="text-ink-muted">
            Unread email from Gmail and Outlook at a glance: personal and work side by side. LifeOS only sees senders and subjects, never what your emails say.
          </p>
          <button type="button" onClick={() => setDialog({})} className="rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-on-accent hover:opacity-90">
            Connect an inbox
          </button>
        </div>
      ) : (
        <>
          {accounts.length > 1 && (
            <div className="mb-2 flex flex-wrap gap-1" role="tablist" aria-label="Inboxes">
              {[{ id: 'all', label: 'All', list: accounts }, ...accounts.map(a => ({ id: a.id, label: a.label, list: [a], provider: a.provider }))].map(t => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={tab === t.id}
                  onClick={() => setSettings(s => ({ ...s, tab: t.id }))}
                  title={t.provider ? `${t.list[0].email ?? ''} (${SERVICES[t.provider]?.name})` : 'Every inbox'}
                  className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${tab === t.id ? 'bg-accent text-on-accent' : 'bg-subtle text-ink-muted hover:text-ink'}`}
                >
                  {t.label}
                  <span className={`tabular-nums ${tab === t.id ? 'opacity-80' : 'text-ink-faint'}`}>{unread(t.list)}</span>
                </button>
              ))}
            </div>
          )}

          {signedOut.map(a => (
            <p key={a.id} className="mb-2 rounded-md bg-danger-soft px-2 py-1.5 text-xs text-danger">
              {a.label} is signed out.{' '}
              <button type="button" onClick={() => setDialog({ step: 'approve', choice: { provider: a.provider, label: a.label } })} className="font-semibold underline hover:no-underline">Reconnect</button>
            </p>
          ))}
          {failed.map(a => (
            <p key={a.id} className="mb-2 text-xs text-danger" title={mail.results[a.id].error}>Couldn't check {a.label}: {mail.results[a.id].error}</p>
          ))}

          {messages.length ? (
            <ul className="divide-y divide-line">
              {messages.map(m => (
                <li key={`${m.account.id}-${m.id}`}>
                  <a href={m.link} target="_blank" rel="noreferrer" className="group flex items-start gap-2.5 py-2" title={`Open in ${SERVICES[m.account.provider]?.name}`}>
                    <span className="mt-1.5 flex w-2 shrink-0 justify-center">
                      {m.important && <span className="size-2 rounded-full bg-warn" title="Important" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-ink group-hover:text-accent">{m.from}</span>
                        <span className="shrink-0 text-xs tabular-nums text-ink-faint">{when(m.at)}</span>
                      </span>
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate text-sm text-ink-muted">{m.subject}</span>
                        {tab === 'all' && accounts.length > 1 && <span className="shrink-0 rounded bg-subtle px-1.5 text-[10px] font-medium text-ink-faint">{m.account.label}</span>}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-3 text-center text-sm text-ink-muted">{signedOut.length === shown.length ? ' ' : 'Inbox zero. Nothing unread 🎉'}</p>
          )}

          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-ink-faint">
            <span className="flex items-center gap-1">
              {shown.length === 1 && <ServiceMark provider={shown[0].provider} className="size-4 text-[9px]" />}
              {mail.checking ? 'Checking…' : checkedAt ? `Checked ${ago(new Date(checkedAt))}` : 'Not checked yet'}
            </span>
            <button type="button" onClick={mail.check} disabled={mail.checking} className="rounded px-1 font-medium text-accent hover:bg-accent-soft disabled:opacity-50">Check now</button>
          </div>
        </>
      )}
      {dialog && <MailDialog mail={mail} start={dialog} onClose={() => setDialog(null)} />}
    </Panel>
  );
}
