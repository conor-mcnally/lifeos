// Money: expenses that list what's in them (e.g. each subscription)
import { createRoot } from 'react-dom/client';
import { act, Simulate } from 'react-dom/test-utils';
import { StoreProvider } from '../store';
import TreasuryPanel from '../components/TreasuryPanel';
import { itemsTotal, monthly, resetForNewMonth, startListing, stopListing, withItems } from '../money';

test('the total is the items, with yearly ones as a twelfth a month', () => {
  expect(monthly({ amount: 95, yearly: true })).toBe(7.92);
  expect(itemsTotal([{ amount: 10.99 }, { amount: 11.99 }, { amount: 95, yearly: true }])).toBe(-30.9);
  expect(itemsTotal([])).toBe(0);
  let id = 100;
  const listed = startListing({ id: 1, label: 'Subscriptions', amount: -64, fixed: true }, () => id++);
  expect(listed).toEqual({ id: 1, label: 'Subscriptions', amount: -64, fixed: true, items: [{ id: 100, label: 'Not listed yet', amount: 64 }] });
  expect(withItems(listed, [...listed.items, { id: 101, label: 'Netflix', amount: 10.99 }]).amount).toBe(-74.99);
  expect(stopListing(listed)).toEqual({ id: 1, label: 'Subscriptions', amount: -64, fixed: true });
  // New month: varying amounts restart at £0, items too; fixed ones carry over
  expect(resetForNewMonth({ amount: -40, fixed: false, items: [{ id: 1, amount: 40 }] })).toEqual({ amount: 0, fixed: false, items: [{ id: 1, amount: 0 }] });
  expect(resetForNewMonth(listed)).toBe(listed);
});

let container;
let root;
beforeEach(async () => {
  localStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => { root.render(<StoreProvider><TreasuryPanel /></StoreProvider>); });
});
afterEach(() => { act(() => root.unmount()); container.remove(); });

const button = (text) => [...container.querySelectorAll('button')].find(b => b.textContent.trim().startsWith(text));
const saved = () => JSON.parse(localStorage.getItem('lifeos')).data.treasury.expenses;
const type = (el, value) => act(() => { Simulate.change(el, { target: { value } }); });

test('subscriptions unfold to show each one, and can be added to by name', () => {
  // Starts with Netflix, Spotify, iCloud and Amazon Prime (£90 a year)
  const subs = button('▶Subscriptions');
  expect(subs.textContent).toBe('▶Subscriptions4fixed−£33.47');
  act(() => subs.click());
  expect(container.textContent).toContain('Amazon Prime£90/yr (£7.50/mo)');

  act(() => button('Edit').click());
  act(() => button('+ Add one').click());
  const name = container.querySelector('input[placeholder="e.g. Netflix"]:focus') ?? [...container.querySelectorAll('input[placeholder="e.g. Netflix"]')].at(-1);
  type(name, 'Gym');
  const amount = [...container.querySelectorAll('input[aria-label$="amount"]')].find(i => i.getAttribute('aria-label') === 'Gym amount');
  type(amount, '35');
  expect(saved().find(e => e.label === 'Subscriptions')).toMatchObject({ amount: -68.47 });

  // Paid yearly instead: counts £35 / 12
  act(() => [...container.querySelectorAll('button[aria-pressed]')].filter(b => b.textContent === '/mo').at(-1).click());
  expect(saved().find(e => e.label === 'Subscriptions').amount).toBe(-36.39);

  // An empty one is dropped on Done
  act(() => button('+ Add one').click());
  act(() => button('Done').click());
  expect(saved().find(e => e.label === 'Subscriptions').items).toHaveLength(5);
});

test('any expense can start listing what\'s in it without its total jumping', () => {
  act(() => button('Edit').click());
  const rent = button('+ List what\'s in it');
  expect(rent.textContent).toBe('+ List what\'s in it'); // Rent: no "(each subscription)"
  act(() => rent.click());
  expect(saved()[0]).toMatchObject({ label: 'Rent', amount: -900, items: [{ label: 'Not listed yet', amount: 900 }, { label: '', amount: 0 }] });
  act(() => button('Just use the total').click());
  expect(saved()[0]).toEqual({ id: 1, label: 'Rent', amount: -900, fixed: true });
});
