// Mail block: two inboxes (Personal Gmail, Work Outlook), switching between
// them, a signed-out one, and connecting the first inbox. The local server
// is a fake `fetch`.
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import MailPanel from '../components/MailPanel';
import { allMessages, when } from '../mail';

const at = (mins) => new Date(Date.now() - mins * 60000).toISOString();
const PERSONAL = { id: 'p', provider: 'gmail', label: 'Personal', email: 'alex@gmail.com', connected: true, syncedAt: at(1), unread: 6,
  messages: [{ id: '1', from: 'Sam Lee', subject: 'Saturday?', at: at(10), important: true, link: 'https://mail.google.com/x' }] };
const WORK = { id: 'w', provider: 'outlook', label: 'Work', email: 'alex@work.example', connected: true, syncedAt: at(1), unread: 3,
  messages: [{ id: '2', from: 'Priya', subject: 'Q1 planning', at: at(5), important: false, link: 'https://outlook.office.com/y' }] };

let server;
let container;
let root;
async function open(accounts) {
  server = { accounts, posts: [] };
  global.fetch = vi.fn(async (url, opts = {}) => {
    const body = opts.body ? JSON.parse(opts.body) : null;
    if (opts.method === 'POST') server.posts.push([url, body]);
    const reply = (data) => ({ ok: true, status: 200, json: async () => data });
    if (url === '/mail/status') return reply({ providers: { gmail: { name: 'Gmail', hasApp: false }, outlook: { name: 'Outlook', hasApp: false } }, accounts: server.accounts.map(({ messages, unread, ...a }) => a) });
    if (url === '/mail/data') return reply({ accounts: server.accounts });
    if (url === '/mail/sync') return reply({ ok: true, accounts: {} });
    return { ok: false, status: 404, json: async () => ({}) };
  });
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><MailPanel /></StoreProvider>); });
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
}
afterEach(() => { act(() => root.unmount()); container.remove(); document.body.innerHTML = ''; });

const tab = (name) => [...container.querySelectorAll('[role="tab"]')].find(t => t.textContent.startsWith(name));

test('every inbox together, newest first, then one at a time', async () => {
  await open([PERSONAL, WORK]);
  expect([...container.querySelectorAll('[role="tab"]')].map(t => t.textContent)).toEqual(['All9', 'Personal6', 'Work3']);
  const rows = () => [...container.querySelectorAll('li')].map(li => li.textContent);
  expect(rows()[0]).toMatch(/^Priya.*Q1 planningWork$/);
  expect(rows()[1]).toMatch(/^Sam Lee.*Saturday\?Personal$/);
  expect(container.querySelector('li a').getAttribute('href')).toBe('https://outlook.office.com/y');
  act(() => tab('Work').click());
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).not.toContain('Work'); // no account tag when it's one inbox
  expect(JSON.parse(localStorage.getItem('lifeos')).data.mail.tab).toBe('w');
});

test('a signed-out inbox says so, with Reconnect', async () => {
  await open([PERSONAL, { ...WORK, connected: false }]);
  expect(container.textContent).toContain('Work is signed out. Reconnect');
});

test('no inboxes yet: Connect an inbox opens the steps', async () => {
  await open([]);
  expect(container.textContent).toContain('never what your emails say');
  act(() => [...container.querySelectorAll('button')].find(b => b.textContent === 'Connect an inbox').click());
  const dialog = document.querySelector('[role="dialog"]');
  expect(dialog.textContent).toContain('Service');
  expect([...dialog.querySelectorAll('[role="radio"]')].map(r => r.textContent)).toEqual(['GGmailGoogle accounts', 'OOutlookOutlook, Hotmail, Microsoft 365']);
  // Pick Outlook, call it Work: it isn't set up, so the Microsoft steps show
  act(() => dialog.querySelectorAll('[role="radio"]')[1].click());
  act(() => [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Work').click());
  act(() => [...dialog.querySelectorAll('button')].find(b => b.textContent === 'Next').click());
  expect(document.querySelector('[role="dialog"]').textContent).toContain('http://127.0.0.1/mail/callback');
  expect(document.querySelector('#mail-dialog-title').textContent).toBe('Add Work (Outlook)');
});

test('helpers', () => {
  const now = new Date('2026-12-17T12:00:00');
  expect(when('2026-12-17T09:41:00', now)).toBe('09:41');
  expect(when('2026-12-15T09:41:00', now)).toBe('Tue');
  expect(when('2026-12-03T09:41:00', now)).toBe('3 Dec');
  expect(allMessages([PERSONAL, WORK]).map(m => m.account.label)).toEqual(['Work', 'Personal']);
});
