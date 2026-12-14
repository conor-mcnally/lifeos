// Mail for the dashboard: your accounts and their inboxes, and the actions
// the Mail block and its Accounts window use. The local server does the work
// (server/mail/); this asks it. Inboxes are checked when the dashboard opens
// or you come back to it, and every 5 minutes while it's open.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const CHECK_EVERY_MS = 5 * 60 * 1000;
const HEADERS = { 'X-Requested-With': 'lifeos', 'Content-Type': 'application/json' };

export const SERVICES = {
  gmail: { name: 'Gmail', mark: 'G', colour: '#ea4335' },
  outlook: { name: 'Outlook', mark: 'O', colour: '#0f6cbd' },
};
export const LABELS = ['Personal', 'Work'];

async function request(url, body) {
  const res = await fetch(url, body === undefined
    ? { cache: 'no-store' }
    : { method: 'POST', headers: HEADERS, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), data);
  return data;
}

// Every account's emails together, newest first, each tagged with its account
export function allMessages(accounts, limit = 8) {
  return accounts
    .flatMap(a => a.messages.map(m => ({ ...m, account: a })))
    .sort((x, y) => String(y.at).localeCompare(String(x.at)))
    .slice(0, limit);
}

// "09:41" today, "Tue" this week, "3 Dec" before that
export function when(iso, now = new Date()) {
  if (!iso) return '';
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (now - d < 6 * 864e5) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

// Returns { loaded, providers, accounts, results (last check, per account),
// checking, check(), saveApp(), start(), rename(), remove(), forget(), reload() }
export function useMail() {
  const [status, setStatus] = useState({ loaded: false, providers: {}, accounts: [] });
  const [data, setData] = useState({ accounts: [] });
  const [run, setRun] = useState({ checking: false, results: {} });
  const last = useRef(0);

  const reload = useCallback(async () => {
    const [s, d] = await Promise.all([
      request('/mail/status').catch(() => ({ providers: {}, accounts: [] })),
      request('/mail/data').catch(() => ({ accounts: [] })),
    ]);
    setStatus({ loaded: true, ...s });
    setData(d);
    return s;
  }, []);

  const check = useCallback(async () => {
    last.current = Date.now();
    setRun(r => ({ ...r, checking: true }));
    try {
      const { accounts: results } = await request('/mail/sync', {});
      setRun({ checking: false, results });
    } catch (err) {
      setRun({ checking: false, results: { all: { ok: false, error: err.message } } });
    }
    await reload();
  }, [reload]);

  useEffect(() => {
    const checkIfDue = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - last.current > CHECK_EVERY_MS) check();
    };
    reload().then(s => { if (s.accounts?.length) checkIfDue(); });
    document.addEventListener('visibilitychange', checkIfDue);
    const timer = setInterval(checkIfDue, 60 * 1000);
    return () => { document.removeEventListener('visibilitychange', checkIfDue); clearInterval(timer); };
  }, [reload, check]);

  return useMemo(() => ({
    loaded: status.loaded,
    providers: status.providers ?? {},
    accounts: data.accounts ?? [],
    results: run.results,
    checking: run.checking,
    check,
    reload,
    saveApp: async (provider, fields) => { await request('/mail/app', { provider, ...fields }); return reload(); },
    start: async (provider, label) => (await request('/mail/start', { provider, label })).url,
    rename: async (id, label) => { await request('/mail/rename', { id, label }); return reload(); },
    remove: async (id) => { await request('/mail/remove', { id }); return reload(); },
    forget: async (provider) => { await request('/mail/forget', { provider }); return reload(); },
  }), [status, data, run, check, reload]);
}
