// The Backups dialog against a pretend local server
import { createRoot } from 'react-dom/client';
import { act, Simulate } from 'react-dom/test-utils';
import App from '../App';
import { StoreProvider, defaultState } from '../store';
import { GarminProvider } from '../garmin';
import { CalendarProvider } from '../calendar';
import { StravaProvider } from '../strava';
import { SpotifyProvider } from '../spotify';

let container;
let root;
let server;
const flush = async () => { for (let i = 0; i < 6; i++) await act(async () => { await Promise.resolve(); }); };
const dialog = () => container.querySelector('[role="dialog"][aria-labelledby="backup-dialog-title"]');
const button = (scope, text) => [...scope.querySelectorAll('button')].find(b => b.textContent.trim() === text);

beforeEach(async () => {
  server = {
    status: { folder: '/Users/me/Documents/LifeOS Backups', folderLabel: '~/Documents/LifeOS Backups', defaultFolder: '~/Documents/LifeOS Backups',
      frequency: 'daily', keep: 14, latest: null, backups: [{ name: 'lifeos-backup-2026-12-01.json', date: '2026-12-01', size: 52000 }],
      error: null, dataFile: '~/.lifeos/data.json' },
    posts: [],
  };
  vi.stubGlobal('confirm', () => true);
  vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
    const ok = (b) => ({ ok: true, status: 200, json: async () => b, text: async () => JSON.stringify(b) });
    if (opts.method === 'POST') server.posts.push([url, JSON.parse(opts.body || '{}')]);
    if (url === '/calendar/status') return ok({ apple: null, links: [] });
    if (url === '/backup/status') return ok(server.status);
    if (url === '/backup/settings') { Object.assign(server.status, JSON.parse(opts.body)); return ok(server.status); }
    if (url === '/backup/now') return ok({ done: true, name: 'lifeos-backup-2026-12-09.json', status: server.status });
    if (url.startsWith('/backup/file')) return ok({ version: 12, data: { ...defaultState(), motto: 'from the backup' } });
    if (url === '/state' && opts.method === 'POST') return ok({ ok: true });
    return { ok: false, status: 404, json: async () => ({}) };
  }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><GarminProvider><CalendarProvider><StravaProvider><SpotifyProvider><App /></SpotifyProvider></StravaProvider></CalendarProvider></GarminProvider></StoreProvider>); });
  await flush();
  await act(async () => { button(container.querySelector('footer'), 'Backups').click(); });
  await flush();
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

test('shows where data lives and the backups', () => {
  expect(dialog().textContent).toContain('~/.lifeos/data.json');
  expect(dialog().textContent).toContain('Backups (1)');
  expect(dialog().querySelector('input[aria-label="Backup folder"]').value).toBe('~/Documents/LifeOS Backups');
});

test('change how often, back up now, restore', async () => {
  await act(async () => { [...dialog().querySelectorAll('[role="radio"]')].find(b => b.textContent === 'weekly').click(); });
  await flush();
  expect(server.posts.find(p => p[0] === '/backup/settings')[1]).toEqual({ frequency: 'weekly' });

  await act(async () => { button(dialog(), 'Back up now').click(); });
  await flush();
  expect(dialog().textContent).toContain('Backed up as lifeos-backup-2026-12-09.json');

  await act(async () => { button(dialog(), 'Restore').click(); });
  await flush();
  expect(dialog().textContent).toContain('Restored the backup from');
  expect(container.querySelector('footer').textContent).toContain('from the backup');
});

test('a new folder is saved', async () => {
  const input = dialog().querySelector('input[aria-label="Backup folder"]');
  act(() => { Simulate.change(input, { target: { value: '~/Library/Mobile Documents/com~apple~CloudDocs/Backups' } }); });
  await act(async () => { Simulate.submit(input.form); });
  await flush();
  expect(server.posts.find(p => p[0] === '/backup/settings')[1]).toEqual({ folder: '~/Library/Mobile Documents/com~apple~CloudDocs/Backups' });
});
