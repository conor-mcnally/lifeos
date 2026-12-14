// Profile picture: pick an animal, go back to your initial
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import AvatarPicker from '../components/AvatarPicker';
import { shrinkPhoto } from '../avatars';

let container;
let root;
beforeEach(() => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const saved = () => JSON.parse(localStorage.getItem('lifeos')).data.hero;
const button = (label) => container.querySelector(`[aria-label="${label}"]`);
const byText = (text) => [...container.querySelectorAll('button')].find(b => b.textContent.startsWith(text));

test('choose an animal, then go back to your initial', async () => {
  await act(async () => { root.render(<StoreProvider><AvatarPicker /></StoreProvider>); });
  expect(container.textContent).toContain('👋'); // no name, no picture

  act(() => button('Change profile picture').click());
  expect(container.querySelector('[role="dialog"]').textContent).toContain('Profile picture');
  act(() => button('Fox').click());
  expect(container.querySelector('[role="dialog"]')).toBeNull();
  expect(button('Change profile picture').textContent).toContain('🦊');
  await act(async () => { await new Promise(r => setTimeout(r, 0)); });
  expect(saved().avatar).toEqual({ animal: 'fox' });

  act(() => button('Change profile picture').click());
  expect(button('Fox').getAttribute('aria-pressed')).toBe('true');
  act(() => byText('Remove picture').click());
  expect(button('Change profile picture').textContent).toContain('👋');
});

test('a file that isn\'t a picture is turned away', async () => {
  await expect(shrinkPhoto(new File(['hi'], 'notes.txt', { type: 'text/plain' }))).rejects.toThrow('isn\'t a picture');
});
