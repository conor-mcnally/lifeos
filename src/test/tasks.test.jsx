// Tasks: set the priority while adding one, and change it from a menu
import { createRoot } from 'react-dom/client';
import { act } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import QuestsPanel from '../components/QuestsPanel';

let container;
let root;
beforeEach(async () => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><QuestsPanel /></StoreProvider>); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const $ = (sel) => container.querySelector(sel);
const key = (el, k, opts = {}) => act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, ...opts })); });
const type = (el, text) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, text);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const rows = () => [...container.querySelectorAll('.divide-y > div')].map(r => r.textContent);
const newPriority = () => $('[aria-label^="New task\'s priority"]');

test('type a task, Tab to the priority, ↑ to make it urgent, Enter to add', () => {
  type($('[aria-label="New task"]'), 'Pay the rent');
  const pill = newPriority();
  expect(pill.getAttribute('aria-label')).toBe("New task's priority: Soon");
  key(pill, 'ArrowUp');
  expect(newPriority().getAttribute('aria-label')).toBe("New task's priority: Urgent");
  key(newPriority(), 'ArrowUp'); // already the top: stays urgent
  key(newPriority(), 'Enter');
  expect(rows()).toContain('Pay the rentUrgent');
  expect(rows().indexOf('Pay the rentUrgent')).toBeLessThan(rows().findIndex(r => r.endsWith('Soon'))); // with the urgent ones
  expect($('[aria-label="New task"]').value).toBe('');
  expect(document.activeElement).toBe($('[aria-label="New task"]')); // ready for the next one

  // Number keys pick directly; the choice carries on to the next task
  key(newPriority(), '3');
  type($('[aria-label="New task"]'), 'Someday');
  act(() => $('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(rows()).toContain('SomedayLow');
});

test('a task\'s priority pill opens a menu: arrows and Enter, or a click', () => {
  const pill = $('[aria-label^="Priority of \\"Pick a theme"]');
  expect(pill.textContent).toBe('Soon');
  act(() => pill.click());
  const menu = $('[role="listbox"]');
  expect([...menu.querySelectorAll('[role="option"]')].map(o => o.textContent)).toEqual(['Urgent1', 'Soon✓', 'Low3']);
  key(menu, 'ArrowDown');
  key(menu, 'Enter');
  expect($('[role="listbox"]')).toBeNull();
  expect($('[aria-label^="Priority of \\"Pick a theme"]').textContent).toBe('Low');

  act(() => $('[aria-label^="Priority of \\"Pick a theme"]').click());
  act(() => [...container.querySelectorAll('[role="option"]')][0].click());
  expect($('[aria-label^="Priority of \\"Pick a theme"]').textContent).toBe('Urgent');

  act(() => $('[aria-label^="Priority of \\"Pick a theme"]').click());
  key($('[role="listbox"]'), 'Escape'); // closes without changing it
  expect($('[role="listbox"]')).toBeNull();
  expect($('[aria-label^="Priority of \\"Pick a theme"]').textContent).toBe('Urgent');
  expect(JSON.parse(localStorage.getItem('lifeos')).data.quests.find(q => q.label.startsWith('Pick a theme')).priority).toBe('urgent');
});
