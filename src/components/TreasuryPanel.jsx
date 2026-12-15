import React, { useRef, useState } from 'react';
import { useCopy } from '../copy';
import { newId, useSection } from '../store';
import { dateKey, monthLabel, monthRange, shortDay, useNow } from '../time';
import { addTo, daysUntil, describePayday, EVERY, every, expectedPay, isPaid, KINDS, kindOf, monthly, monthSpend, nextPayday, PAYDAY_RULES, paydaysBetween, settleExpected, subscriptionsTotal, tracksPay, WEEKDAYS, withKind, withPayday } from '../money';
import { AddButton, DateField, InlineEdit, Modal, named, NumberField, Panel, parseAmount, RemoveButton, TextField } from './ui';

// £1,234 — or £12.50 when there are pence
function money(n) {
  const abs = Math.abs(n);
  const pence = Math.round(abs * 100) % 100 !== 0;
  return `£${abs.toLocaleString('en-GB', { minimumFractionDigits: pence ? 2 : 0, maximumFractionDigits: 2 })}`;
}
const sum = list => list.reduce((s, x) => s + x.amount, 0);

const DEFAULT_SOURCES = ['Pay', 'Tips', 'Gift'];

const SUBHEAD = 'flex items-baseline justify-between text-sm font-medium text-ink';
const ROW = 'flex items-center justify-between gap-2 py-1.5 text-sm';
const CHIP = 'rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors';

function PayForm({ month, sources, onAdd, onClose }) {
  const { first, last } = monthRange(month);
  const today = dateKey(new Date());
  const [date, setDate] = useState(today >= first && today <= last ? today : first);
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState('Pay');
  const [custom, setCustom] = useState(null); // text while "Other" is picked

  const chosen = custom !== null ? custom.trim() : source;
  const value = parseAmount(amount);
  const valid = amount.trim() !== '' && Number.isFinite(value) && value > 0
    && date >= first && date <= last && chosen !== '';

  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    onAdd({ date, amount: value, source: chosen });
    onClose();
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={e => { if (e.key === 'Escape') onClose(); }}
      className="mt-2 space-y-2 rounded-lg bg-subtle p-2"
    >
      <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="Where it came from">
        {sources.map(s => {
          const on = custom === null && source === s;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => { setSource(s); setCustom(null); }}
              className={`${CHIP} ${on ? 'bg-accent text-on-accent' : 'bg-surface text-ink-muted hover:text-ink'}`}
            >
              {s}
            </button>
          );
        })}
        {custom === null ? (
          <button type="button" onClick={() => setCustom('')} className={`${CHIP} bg-surface text-ink-muted hover:text-ink`}>
            Other…
          </button>
        ) : (
          <TextField
            value={custom}
            onChange={setCustom}
            placeholder="e.g. Mum"
            aria-label="Where it came from"
            autoFocus
            className="w-28 py-0.5 text-xs"
          />
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <DateField value={date} onChange={setDate} min={first} max={last} aria-label="Date" className="w-[8.75rem]" />
        <span className="text-ink-muted">£</span>
        <TextField
          value={amount}
          onChange={setAmount}
          inputMode="decimal"
          placeholder="Amount"
          aria-label="Amount"
          autoFocus={custom === null}
          className="w-0 flex-1 tabular-nums"
        />
        <button
          type="submit"
          disabled={!valid}
          className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-on-accent transition-opacity disabled:opacity-40"
        >
          Add
        </button>
      </div>
    </form>
  );
}

const amountTone = (amount) => (amount === 0 ? 'text-ink-faint' : amount < -200 ? 'text-danger' : 'text-warn');

// Add an expense straight away: name, amount, and whether it's a one-off
// (the usual), varies monthly or is fixed monthly
function ExpenseForm({ onAdd, onClose }) {
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [kind, setKind] = useState('once');
  const value = parseAmount(amount);
  const valid = label.trim() !== '' && amount.trim() !== '' && Number.isFinite(value) && value >= 0;
  const submit = (e) => {
    e.preventDefault();
    if (!valid) return;
    onAdd(withKind({ id: newId(), label: label.trim(), amount: -value }, kind));
    onClose();
  };
  return (
    <form onSubmit={submit} onKeyDown={e => { if (e.key === 'Escape') onClose(); }} className="mt-2 space-y-2 rounded-lg bg-subtle p-2">
      <div className="flex flex-wrap items-center gap-1" role="radiogroup" aria-label="What happens to it next month">
        {KINDS.map(k => (
          <button
            key={k.id}
            type="button"
            role="radio"
            aria-checked={kind === k.id}
            title={k.about}
            onClick={() => setKind(k.id)}
            className={`${CHIP} ${kind === k.id ? 'bg-accent text-on-accent' : 'bg-surface text-ink-muted hover:text-ink'}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <TextField value={label} onChange={setLabel} placeholder="e.g. Christmas presents" aria-label="Expense" autoFocus className="w-0 flex-1" />
        <span className="text-ink-muted">£</span>
        <TextField value={amount} onChange={setAmount} inputMode="decimal" placeholder="0.00" aria-label="Amount" className="w-20 text-right tabular-nums" />
        <button type="submit" disabled={!valid} className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-on-accent transition-opacity disabled:opacity-40">
          Add
        </button>
      </div>
      <p className="text-[11px] text-ink-faint">{KINDS.find(k => k.id === kind).about}.</p>
    </form>
  );
}

// An expense in Edit: name, what happens to it next month, amount
function EditExpense({ expense: e, onChange, onRemove, focusId }) {
  const set = (patch) => onChange({ ...e, ...patch });
  return (
    <div className={ROW}>
      <TextField
        value={e.label}
        onChange={label => set({ label })}
        aria-label="Expense"
        placeholder="New expense"
        autoFocus={e.id === focusId}
        className="w-0 flex-1"
      />
      <select
        value={kindOf(e)}
        onChange={ev => onChange(withKind(withoutAdds(e), ev.target.value))}
        aria-label={`What happens to ${e.label || 'this expense'} next month`}
        title={KINDS.find(k => k.id === kindOf(e)).about}
        className={`${EVERY_FIELD} w-[7.6rem] shrink-0`}
      >
        {KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
      </select>
      <span className="text-ink-muted">£</span>
      <NumberField
        min={0}
        value={Math.abs(e.amount)}
        onChange={n => onChange({ ...withoutAdds(e), amount: -n })}
        aria-label={`${e.label} amount`}
        className="w-20 text-right"
      />
      <RemoveButton label={e.label} onClick={onRemove} />
    </div>
  );
}

// What's gone into an expense this month: "£86.40 on 2 Dec + £3.20 on 9 Dec"
function breakdown(e) {
  if (!e.adds?.length) return undefined;
  return e.adds.map(a => `${money(a.amount)}${a.date ? ` on ${shortDay(a.date)}` : ''}`).join(' + ');
}

// An expense normally: click the amount to change it, or + to add to it
// (varying and one-off ones, e.g. a quick shop on top of Groceries)
function ViewExpense({ expense: e, onChange }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [bad, setBad] = useState(false);
  const addable = kindOf(e) !== 'fixed';
  const value = parseAmount(draft);
  const ok = Number.isFinite(value) && value > 0;
  const close = () => { setAdding(false); setDraft(''); setBad(false); };
  // Enter adds it; if it isn't an amount, the box stays open and says so
  const save = () => {
    if (!adding) return;
    if (draft.trim() === '') return close();
    if (!ok) return setBad(true);
    onChange(addTo(e, Math.round(value * 100) / 100, dateKey(new Date())));
    close();
  };
  return (
    <div className={ROW}>
      <span className="flex min-w-0 items-center gap-2 text-ink-muted">
        <span className="truncate">{e.label}</span>
        {kindOf(e) !== 'varies' && (
          <span className="shrink-0 rounded-full bg-subtle px-1.5 text-xs text-ink-faint" title={KINDS.find(k => k.id === kindOf(e)).about}>
            {kindOf(e) === 'once' ? 'one-off' : 'fixed'}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        {adding ? (
          <span className="flex items-center gap-1 text-xs text-ink-muted">
            + £
            <TextField
              value={draft}
              onChange={t => { setDraft(t); setBad(false); }}
              inputMode="decimal"
              placeholder="0.00"
              aria-label={`Add to ${e.label}`}
              aria-invalid={bad || undefined}
              title={bad ? 'Type an amount, e.g. 3.20' : undefined}
              autoFocus
              onKeyDown={ev => { if (ev.key === 'Enter') save(); if (ev.key === 'Escape') close(); }}
              onBlur={() => (ok ? save() : close())}
              className={`w-16 py-0.5 text-right text-xs tabular-nums ${bad ? 'border-danger ring-1 ring-danger' : ''}`}
            />
          </span>
        ) : addable && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            aria-label={`Add to ${e.label}`}
            title={`Add to ${e.label} (e.g. a quick shop)`}
            className="flex size-5 items-center justify-center rounded-full text-sm leading-none text-ink-faint transition-colors hover:bg-accent-soft hover:text-accent"
          >
            +
          </button>
        )}
        <span className={`font-medium tabular-nums ${amountTone(e.amount)}`} title={breakdown(e)}>
          <InlineEdit
            type="number"
            min={0}
            value={Math.abs(e.amount)}
            onSave={n => onChange(withoutAdds({ ...e, amount: -n }))}
            label={`${e.label} amount`}
            inputClassName="w-20 text-right"
          >
            {e.amount === 0 ? money(0) : `−${money(e.amount)}`}
          </InlineEdit>
        </span>
      </span>
    </div>
  );
}
// Typing a new total replaces what went into it
const withoutAdds = ({ adds, ...e }) => e;

// "Netflix, Spotify and 3 more"
function names(subs) {
  const list = subs.map(x => x.label).filter(Boolean);
  if (list.length <= 2) return list.join(' and ');
  return `${list.slice(0, 2).join(', ')} and ${list.length - 2} more`;
}

// Subscriptions, among the expenses: their monthly cost, worked out from each
// one. Its total can't be typed in: click it to open the list.
function SubscriptionsRow({ subs, onOpen }) {
  const total = subscriptionsTotal(subs);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-haspopup="dialog"
      title="Open your subscriptions"
      className={`${ROW} group w-full rounded text-left`}
    >
      <span className="flex min-w-0 items-center gap-2 text-ink-muted">
        <span className="shrink-0 group-hover:text-ink">Subscriptions</span>
        {subs.length > 0 && <span className="shrink-0 rounded-full bg-subtle px-1.5 text-xs text-ink-faint">{subs.length}</span>}
        <span className="truncate text-xs text-ink-faint">{subs.length ? names(subs) : 'add each one'}</span>
      </span>
      <span className="flex shrink-0 items-center gap-1.5">
        <span className={`font-medium tabular-nums ${amountTone(-total)}`}>{total === 0 ? money(0) : `−${money(total)}`}</span>
        <span aria-hidden className="text-ink-faint transition-transform group-hover:translate-x-0.5 group-hover:text-accent">›</span>
      </span>
    </button>
  );
}

const EVERY_FIELD = 'rounded-md border border-line-strong bg-surface px-1.5 py-1 text-xs text-ink outline-none focus:border-accent focus:ring-2 focus:ring-accent/20';

function EverySelect({ value, onChange, label }) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} className={`${EVERY_FIELD} w-[7.5rem] shrink-0`}>
      {EVERY.map(x => <option key={x.id} value={x.id}>{x.label}</option>)}
    </select>
  );
}

// One subscription in the window: plain text, or the fields while you change it
function SubscriptionRow({ sub: x, editing, onEdit, onDone, onChange, onRemove }) {
  const set = (patch) => onChange({ ...x, ...patch });
  if (editing) {
    return (
      <div
        className="flex items-center gap-1.5 rounded-lg bg-accent-soft/60 p-1.5"
        onKeyDown={e => {
          if (e.key === 'Enter' && e.target.tagName !== 'SELECT') { e.preventDefault(); onDone(); }
          if (e.key === 'Escape') { e.stopPropagation(); onDone(); }
        }}
      >
        <TextField value={x.label} onChange={v => set({ label: v })} aria-label="Subscription name" placeholder="Name" autoFocus className="w-0 min-w-[7rem] flex-1 py-1 text-sm" />
        <span className="text-xs text-ink-muted">£</span>
        <NumberField min={0} value={x.amount} onChange={v => set({ amount: v })} aria-label={`${x.label || 'Subscription'} price`} className="w-[4.5rem] py-1 text-right text-sm" />
        <EverySelect value={every(x).id} onChange={v => set({ every: v })} label={`How often ${x.label || 'it'} is charged`} />
        <button type="button" onClick={onDone} className="rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-on-accent">Done</button>
      </div>
    );
  }
  return (
    <div className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-subtle">
      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 items-baseline gap-2 text-left" title={`Change ${x.label || 'this subscription'}`}>
        <span className="truncate text-sm text-ink">{x.label || <span className="text-ink-faint">Unnamed</span>}</span>
        <span className="shrink-0 text-xs tabular-nums text-ink-muted">{money(x.amount)} · {every(x).label.toLowerCase()}</span>
      </button>
      <span className="w-20 shrink-0 text-right text-sm tabular-nums text-ink" title="What it comes to a month">
        {money(monthly(x))}<span className="text-xs text-ink-faint">/mo</span>
      </span>
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Change ${x.label || 'subscription'}`}
        className="flex size-6 items-center justify-center rounded text-xs text-ink-faint opacity-60 hover:bg-surface hover:text-accent group-hover:opacity-100"
      >
        ✎
      </button>
      <RemoveButton label={x.label || 'subscription'} onClick={onRemove} />
    </div>
  );
}

// The subscriptions window: each one's name, price and how often it's
// charged, what it comes to a month, and the totals
function SubscriptionsDialog({ treasury, setTreasury, onClose }) {
  const subs = treasury.subscriptions;
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [often, setOften] = useState('month');
  const [editingId, setEditingId] = useState(null);
  const nameField = useRef(null);

  const setSubs = (fn) => setTreasury(t => ({ ...t, subscriptions: fn(t.subscriptions) }));
  const update = (id, patch) => setSubs(list => list.map(x => (x.id === id ? { ...x, ...patch } : x)));
  const close = () => {
    setSubs(list => list.filter(x => named(x) || x.amount > 0)); // empty rows go
    onClose();
  };

  const price = parseAmount(amount);
  const valid = label.trim() !== '' && amount.trim() !== '' && Number.isFinite(price) && price >= 0;
  const add = (e) => {
    e.preventDefault();
    if (!valid) return;
    setSubs(list => [...list, { id: newId(), label: label.trim(), amount: price, every: often }]);
    setLabel(''); setAmount(''); setOften('month');
    nameField.current?.focus();
  };

  const total = subscriptionsTotal(subs);
  const spent = -monthSpend(treasury);
  const share = spent > 0 ? Math.round((total / spent) * 100) : 0;

  return (
    <Modal open onClose={close} id="subscriptions-dialog" title="Subscriptions" className="max-w-xl">
      <div className="mb-4 grid grid-cols-3 gap-2">
        {[
          ['A month', money(total)],
          ['A year', money(total * 12)],
          ['Of your spending', `${share}%`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-lg bg-subtle px-2.5 py-2">
            <div className="text-xs text-ink-muted">{k}</div>
            <div className="text-lg font-semibold tabular-nums text-ink">{v}</div>
          </div>
        ))}
      </div>

      {subs.length > 0 ? (
        <div className="space-y-0.5">
          {subs.map(x => (
            <SubscriptionRow
              key={x.id}
              sub={x}
              editing={editingId === x.id}
              onEdit={() => setEditingId(x.id)}
              onDone={() => { setEditingId(null); nameField.current?.focus(); }}
              onChange={next => update(x.id, next)}
              onRemove={() => setSubs(list => list.filter(y => y.id !== x.id))}
            />
          ))}
        </div>
      ) : (
        <p className="text-sm text-ink-muted">Add each subscription: what it's called, what it costs and how often you're charged. LifeOS works out what they come to each month.</p>
      )}

      <form onSubmit={add} className="mt-3 rounded-lg border border-dashed border-line-strong p-2">
        <div className="mb-1.5 text-xs font-medium text-ink-muted">Add a subscription</div>
        <div className="flex items-center gap-1.5">
          <TextField ref={nameField} value={label} onChange={setLabel} placeholder="e.g. Netflix" aria-label="New subscription" autoFocus onFocus={() => setEditingId(null)} className="w-0 min-w-[7rem] flex-1 py-1 text-sm" />
          <span className="text-xs text-ink-muted">£</span>
          <TextField value={amount} onChange={setAmount} inputMode="decimal" placeholder="0.00" aria-label="Price" className="w-[4.5rem] py-1 text-right text-sm tabular-nums" />
          <EverySelect value={often} onChange={setOften} label="How often it's charged" />
          <button type="submit" disabled={!valid} className="rounded-md bg-accent px-3 py-1 text-xs font-semibold text-on-accent transition-opacity disabled:opacity-40">
            Add
          </button>
        </div>
      </form>
      <p className="mt-2 text-xs text-ink-faint">
        Subscriptions carry over every month and count towards your expenses as what they come to a month: £95 a year counts as {money(95 / 12)}, £5 a week as {money((5 * 52) / 12)}.
      </p>
    </Modal>
  );
}

// ── Payday: when you're next paid, and what that leaves per day ──
const SELECT = 'rounded-md border border-line-strong bg-surface px-1.5 py-1 text-xs text-ink outline-none focus:border-accent';

// What each rule's menus start on, so what's showing is what gets saved
const ruleDefaults = (d) => ({
  ...d,
  ...(d.rule === 'lastWeekday' ? { weekday: d.weekday ?? 4 } : {}),
  ...(d.rule === 'weekly' ? { weekday: d.weekday ?? 5 } : {}),
  ...(d.rule === 'every' ? { weeks: d.weeks ?? 2 } : {}),
});

function PaydayForm({ payday, moneyIn, onSave, onRemove, onClose }) {
  const [draft, setDraft] = useState(() => ruleDefaults(payday ?? { rule: 'date', day: 25 }));
  const set = (patch) => setDraft(d => ruleDefaults({ ...d, ...patch }));
  const weekly = draft.rule === 'weekly';
  const amounts = draft.amounts ?? weekly; // weekly pay usually changes; a salary usually doesn't
  const save = () => {
    const { amounts: _, amount: __, ...rule } = draft;
    onSave({
      ...rule,
      ...(amounts || weekly ? { amounts } : {}),
      ...(!amounts && usual.trim() !== '' ? { amount: Math.round(value * 100) / 100 } : {}),
    });
  };
  const [usual, setUsual] = useState(String(payday?.amount ?? '')); // the same each time, if it is
  const value = parseAmount(usual);
  const badAmount = !amounts && usual.trim() !== '' && !(Number.isFinite(value) && value >= 0);
  const valid = !badAmount && (draft.rule !== 'every' || /^\d{4}-\d{2}-\d{2}$/.test(draft.from ?? ''));
  return (
    <form
      onSubmit={e => { e.preventDefault(); if (valid) { save(); onClose(); } }}
      onKeyDown={e => { if (e.key === 'Escape') onClose(); }}
      className="mt-2 space-y-2 rounded-lg bg-subtle p-2 text-xs"
    >
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-medium text-ink-muted">Paid</span>
        <select value={draft.rule} onChange={e => set({ rule: e.target.value })} aria-label="How you're paid" className={SELECT}>
          {PAYDAY_RULES.map(r => <option key={r.id} value={r.id}>{r.label}</option>)}
        </select>
        {draft.rule === 'date' && (
          <select value={draft.day ?? 25} onChange={e => set({ day: Number(e.target.value) })} aria-label="Day of the month" className={SELECT}>
            {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
          </select>
        )}
        {(draft.rule === 'lastWeekday' || weekly) && (
          <select value={draft.weekday} onChange={e => set({ weekday: Number(e.target.value) })} aria-label="Day of the week" className={SELECT}>
            {WEEKDAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        )}
        {draft.rule === 'every' && (
          <>
            <select value={draft.weeks} onChange={e => set({ weeks: Number(e.target.value) })} aria-label="How many weeks" className={SELECT}>
              {(payday?.weeks === 1 ? [1, 2, 4] : [2, 4]).map(w => <option key={w} value={w}>{w === 1 ? 'week' : `${w} weeks`}</option>)}
            </select>
            <span className="text-ink-muted">last paid</span>
            <DateField value={draft.from ?? ''} onChange={from => set({ from })} aria-label="A day you were paid" className="w-[8.75rem]" />
          </>
        )}
      </div>
      {draft.rule === 'date' && <p className="text-[11px] text-ink-faint">If it lands on a weekend, the Friday before counts.</p>}
      <label className="flex w-fit items-center gap-1.5 text-ink">
        <input type="checkbox" checked={amounts} onChange={e => set({ amounts: e.target.checked })} className="size-4 accent-accent" />
        The amount changes each time
      </label>
      {!amounts && (
        <label className="flex w-fit items-center gap-1.5 text-ink">
          Amount £
          <TextField
            value={usual}
            onChange={setUsual}
            inputMode="decimal"
            placeholder="0.00"
            aria-label="Amount each payday"
            aria-invalid={badAmount || undefined}
            className={`w-24 py-0.5 text-right text-xs tabular-nums ${badAmount ? 'border-danger ring-1 ring-danger' : ''}`}
          />
        </label>
      )}
      {!amounts && <p className="text-[11px] text-ink-faint">Added under {moneyIn} each payday, by itself. Leave it empty for just the countdown.</p>}
      {amounts && <p className="text-[11px] text-ink-faint">Each payday gets a row under {moneyIn}. Fill it in when you know the amount; it counts from that day.</p>}
      <div className="flex items-center gap-2">
        <button type="submit" disabled={!valid} className="rounded-md bg-accent px-3 py-1 font-semibold text-on-accent disabled:opacity-40">Save</button>
        <button type="button" onClick={onClose} className="rounded px-1.5 py-1 font-medium text-ink-muted hover:text-ink">Cancel</button>
        {payday && <button type="button" onClick={() => { onRemove(); onClose(); }} className="ml-auto rounded px-1.5 py-1 text-ink-faint hover:text-danger">Remove payday</button>}
      </div>
    </form>
  );
}

function Payday({ payday, moneyIn, remaining, onChange }) {
  const [open, setOpen] = useState(false);
  const now = useNow(60 * 1000);
  const next = nextPayday(payday, now);
  const days = next ? daysUntil(next, now) : null;
  const when = next?.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return (
    <div className="mt-2">
      {!open && (next ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title={`Paid ${describePayday(payday)}. Click to change.`}
          className="flex w-full items-baseline justify-between gap-2 rounded-md px-1 py-0.5 text-left text-xs hover:bg-subtle"
        >
          <span className="text-ink">
            <span aria-hidden>💷 </span>
            {days === 0 ? <span className="font-semibold">Payday today!</span> : <>Payday in <span className="font-semibold tabular-nums">{days} {days === 1 ? 'day' : 'days'}</span> <span className="text-ink-muted">· {when}</span></>}
          </span>
          {days > 0 && remaining > 0 && (
            <span className="shrink-0 text-ink-muted">about <span className="font-medium tabular-nums text-ink">{money(remaining / days)}</span> a day</span>
          )}
        </button>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="rounded-md px-1.5 py-0.5 text-xs font-medium text-accent hover:bg-accent-soft">
          + Set your payday
        </button>
      ))}
      {open && <PaydayForm payday={payday} moneyIn={moneyIn} onSave={onChange} onRemove={() => onChange(undefined)} onClose={() => setOpen(false)} />}
    </div>
  );
}

// A payday that hasn't been logged: its amount goes in here. One still to
// come can be filled in early, and waits as "expected" until the day.
// One that's been can't be expected any more: it's offered to add.
function PaydayRow({ day, today, amount, onSave, onClear }) {
  const known = amount !== undefined && day > today;
  return (
    <div className="flex items-center gap-2 py-0.5 text-xs text-ink-faint">
      <span className="w-[4.5rem] shrink-0">{shortDay(day)}</span>
      <span className="flex-1 truncate">Pay{known ? ' · expected' : day === today ? ' · today' : ''}</span>
      <InlineEdit
        type="number"
        min={0}
        value={amount ?? ''}
        onSave={onSave}
        onClear={onClear}
        label={`pay on ${shortDay(day)}`}
        className={known ? 'tabular-nums' : `font-medium ${day <= today ? 'text-accent' : 'hover:text-ink'}`}
        inputClassName="w-20 py-0.5 text-right text-xs"
      >
        {known ? money(amount) : amount !== undefined ? `+ Add ${money(amount)}` : '+ Add amount'}
      </InlineEdit>
    </div>
  );
}

export default function TreasuryPanel() {
  const [treasury, setTreasury] = useSection('treasury');
  const [archive] = useSection('archive');
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [adding, setAdding] = useState(false); // the add-expense form
  const [focusId, setFocusId] = useState(null); // newly added expense, to focus its name
  const [subsOpen, setSubsOpen] = useState(false);
  const copy = useCopy();

  const range = monthRange(treasury.month);
  const pay = [...treasury.pay].sort((a, b) => a.date.localeCompare(b.date));
  const paid = sum(pay);
  const subs = treasury.subscriptions ?? [];
  const spent = monthSpend(treasury); // negative: expenses plus subscriptions' monthly cost
  const remaining = paid + spent;

  // Defaults first, then any source used before (this month or past months)
  const pastSources = [...treasury.pay, ...archive.treasury.flatMap(m => m.pay ?? [])].map(p => p.source);
  const sources = [...new Set([...DEFAULT_SOURCES, ...pastSources.filter(Boolean)])];

  // Totals per source, in the order they first appear
  const bySource = [...new Set(pay.map(p => p.source))]
    .map(source => ({ source, total: sum(pay.filter(p => p.source === source)) }));

  const setList = (key, fn) => setTreasury(t => ({ ...t, [key]: fn(t[key]) }));
  const updateIn = (key, id, patch) => setList(key, list => list.map(x => (x.id === id ? { ...x, ...patch } : x)));
  const removeFrom = (key, id) => setList(key, list => list.filter(x => x.id !== id));
  // The paydays this month (and the next one, if that's next month) that
  // haven't been logged: to fill in, or still to come
  const today = dateKey(useNow(60 * 1000));
  const next = tracksPay(treasury.payday) ? nextPayday(treasury.payday, new Date(`${today}T12:00:00`)) : null;
  const unpaid = next
    ? paydaysBetween(treasury.payday, range.first, dateKey(next) > range.last ? dateKey(next) : range.last).filter(day => !isPaid(treasury.pay, day))
    : [];
  const moneyIn = [...pay, ...(editing ? [] : unpaid.map(day => ({ day, date: day })))].sort((a, b) => a.date.localeCompare(b.date));
  const expect = (day, amount) => setTreasury(t => {
    const { [day]: _, ...others } = t.expected ?? {};
    return { ...t, expected: amount === undefined ? others : { ...others, [day]: amount } };
  });
  const savePayday = (day, n) => {
    const amount = Math.round(n * 100) / 100;
    if (day <= today) addPay({ date: day, amount, source: 'Pay' });
    else expect(day, amount === treasury.payday.amount ? undefined : amount); // the usual isn't kept twice
  };

  const addPay = (entry) => setList('pay', list => [...list, { id: newId(), ...entry }]);
  const replaceExpense = (next) => setList('expenses', list => list.map(x => (x.id === next.id ? next : x)));

  return (
    <Panel
      title={`${copy.money} · ${monthLabel(treasury.month)}`}
      delay={0.3}
      editing={editing}
      onToggleEdit={() => {
        // Expenses added but never named (and still £0) are dropped
        if (editing) setList('expenses', list => list.filter(e => named(e) || e.amount !== 0));
        setFocusId(null);
        setEditing(x => !x);
      }}
    >
      {/* ── Money in ────────────────────────── */}
      <div className={SUBHEAD}>
        <span>{copy.moneyIn}</span>
        <span className="font-semibold tabular-nums text-success">+{money(paid)}</span>
      </div>

      {bySource.length > 1 && (
        <p className="mt-0.5 text-xs text-ink-muted">
          {bySource.map(({ source, total }) => `${source} ${money(total)}`).join(' · ')}
        </p>
      )}
      {moneyIn.length === 0 && !logging && (
        <p className="mt-0.5 text-xs text-ink-faint">No pay logged yet this month</p>
      )}

      <div className="mt-1">
        {moneyIn.map(p =>
          p.day ? (
            <PaydayRow
              key={p.day}
              day={p.day}
              today={today}
              amount={expectedPay(treasury, p.day)}
              onSave={n => savePayday(p.day, n)}
              onClear={treasury.expected?.[p.day] !== undefined ? () => expect(p.day, undefined) : undefined}
            />
          ) : editing ? (
            <div key={p.id} className="flex items-center gap-1.5 py-1">
              <DateField
                value={p.date}
                onChange={date => updateIn('pay', p.id, { date })}
                min={range.first}
                max={range.last}
                aria-label="Date"
                className="w-[8.75rem]"
              />
              <TextField
                value={p.source}
                onChange={source => updateIn('pay', p.id, { source })}
                aria-label="Source"
                className="w-16"
              />
              <NumberField
                min={0}
                value={p.amount}
                onChange={amount => updateIn('pay', p.id, { amount })}
                aria-label="Amount"
                className="w-0 flex-1 text-right"
              />
              <RemoveButton label={`${p.source} on ${shortDay(p.date)}`} onClick={() => removeFrom('pay', p.id)} />
            </div>
          ) : (
            <div key={p.id} className="flex gap-2 py-0.5 text-xs text-ink-muted">
              <span className="w-[4.5rem] shrink-0">{shortDay(p.date)}</span>
              <span className="flex-1 truncate">{p.source}</span>
              <InlineEdit
                type="number"
                min={0}
                value={p.amount}
                onSave={amount => updateIn('pay', p.id, { amount })}
                label={`${p.source} on ${shortDay(p.date)}`}
                className="tabular-nums"
                inputClassName="w-20 py-0.5 text-right text-xs"
              >
                +{money(p.amount)}
              </InlineEdit>
            </div>
          )
        )}
      </div>

      {logging && (
        <PayForm month={treasury.month} sources={sources} onAdd={addPay} onClose={() => setLogging(false)} />
      )}
      <button
        type="button"
        onClick={() => setLogging(l => !l)}
        className="mt-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
      >
        {logging ? 'Cancel' : copy.logPay}
      </button>

      {/* ── Expenses ────────────────────────── */}
      <div className={`${SUBHEAD} mt-3 border-t border-line pt-3`}>
        <span>{copy.expenses}</span>
        <span className="font-semibold tabular-nums text-ink-muted">−{money(spent)}</span>
      </div>

      <div className="mt-1 divide-y divide-line">
        {treasury.expenses.map(e => (editing ? (
          <EditExpense key={e.id} expense={e} onChange={replaceExpense} onRemove={() => removeFrom('expenses', e.id)} focusId={focusId} />
        ) : (
          <ViewExpense key={e.id} expense={e} onChange={replaceExpense} />
        )))}
        <SubscriptionsRow subs={subs} onOpen={() => setSubsOpen(true)} />
      </div>

      {editing ? (
        <AddButton onClick={() => { const id = newId(); setFocusId(id); setList('expenses', list => [...list, { id, label: '', amount: 0, fixed: false }]); }}>
          Add expense
        </AddButton>
      ) : (
        <>
          {adding && <ExpenseForm onAdd={e => setList('expenses', list => [...list, e])} onClose={() => setAdding(false)} />}
          <button
            type="button"
            onClick={() => setAdding(a => !a)}
            className="mt-1.5 rounded-md px-1.5 py-0.5 text-xs font-medium text-accent transition-colors hover:bg-accent-soft"
          >
            {adding ? 'Cancel' : '+ Add expense'}
          </button>
        </>
      )}

      {subsOpen && <SubscriptionsDialog treasury={treasury} setTreasury={setTreasury} onClose={() => setSubsOpen(false)} />}

      {/* ── Total ───────────────────────────── */}
      <div className="mt-3 rounded-lg bg-subtle px-3 py-2">
        <div className="flex justify-between text-sm font-semibold text-ink">
          <span>{copy.left}</span>
          <span className={`tabular-nums ${remaining < 0 ? 'text-danger' : ''}`}>
            {remaining < 0 ? '−' : ''}{money(remaining)}
          </span>
        </div>
        <div className="text-xs text-ink-muted">{copy.leftNote}</div>
      </div>
      <Payday payday={treasury.payday} moneyIn={copy.moneyIn} remaining={remaining} onChange={payday => setTreasury(t => settleExpected(withPayday(t, payday, today), today, newId))} />
    </Panel>
  );
}
