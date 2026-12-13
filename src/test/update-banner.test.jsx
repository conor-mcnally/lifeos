// The desktop app's update banner, at each stage of an update
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import UpdateBanner from '../components/UpdateBanner';

let container;
let root;
let posts;
const flush = async () => { for (let i = 0; i < 5; i++) await act(async () => { await Promise.resolve(); }); };

async function show(updateState) {
  posts = [];
  vi.stubGlobal('fetch', vi.fn(async (url, opts = {}) => {
    if (opts.method === 'POST') { posts.push([url, opts.headers]); return { ok: true, json: async () => ({ ok: true }) }; }
    return { ok: true, json: async () => ({ desktop: true, version: '1.1.0', update: { version: '1.1.1', url: 'https://x/page', download: 'https://x/LifeOS-1.1.1-arm64.dmg' }, updateState }) };
  }));
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<UpdateBanner />); });
  await flush();
  return container.textContent;
}
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

test('downloading shows progress', async () => {
  expect(await show({ stage: 'downloading', progress: 0.42 })).toContain('Downloading version 1.1.1 of LifeOS… 42%');
});

test('ready: Restart to update asks the app to install', async () => {
  expect(await show({ stage: 'ready' })).toContain('ready to install');
  await act(async () => { [...container.querySelectorAll('button')].find(b => b.textContent === 'Restart to update').click(); });
  await flush();
  expect(posts).toEqual([['/app/update/install', { 'X-Requested-With': 'lifeos' }]]);
  expect(container.textContent).toContain('LifeOS will close and open again by itself');
});

test("can't update itself: links straight to the file, not the release page", async () => {
  const text = await show({ stage: 'manual', reason: 'move LifeOS to your Applications folder first' });
  expect(text).toContain('keep LifeOS in your Applications folder');
  expect(container.querySelector('a').getAttribute('href')).toBe('https://x/LifeOS-1.1.1-arm64.dmg');
});

test('a failed download can be tried again', async () => {
  expect(await show({ stage: 'failed', error: 'The download was cut short.' })).toContain("Couldn't update to version 1.1.1");
  await act(async () => { [...container.querySelectorAll('button')].find(b => b.textContent === 'Try again').click(); });
  expect(posts[0][0]).toBe('/app/update/retry');
});
