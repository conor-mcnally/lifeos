import React, { useState } from 'react';
import { useCopy } from '../copy';
import { newId, useSection } from '../store';
import { dateKey, monthLabel, monthRange, shortDay } from '../time';
import { monthly, startListing, stopListing, withItems } from '../money';
import { AddButton, DateField, InlineEdit, named, NumberField, Panel, RemoveButton, TextField } from './ui';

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
  const value = Number(amount);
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

// What's in an expense, e.g. each subscription: "Netflix  £10.99", "Amazon Prime  £90/yr"
function ItemList({ items }) {
  if (!items.length) return <p className="py-1 pl-3 text-xs text-ink-faint">Nothing listed yet. Add them in Edit.</p>;
  return (
    <ul className="mb-1 ml-1 border-l border-line pl-3">
      {items.map(i => (
        <li key={i.id} className="flex justify-between gap-2 py-0.5 text-xs text-ink-muted">
          <span className="truncate">{i.label || 'Unnamed'}</span>
          <span className="shrink-0 tabular-nums">
            {i.yearly ? <>{money(i.amount)}/yr <span className="text-ink-faint">({money(monthly(i))}/mo)</span></> : money(i.amount)}
          </span>
        </li>
      ))}
    </ul>
  );
}

// Editing what's in an expense
function ItemEditor({ expense, onChange, focusId, setFocusId }) {
  const items = expense.items;
  const set = (next) => onChange(withItems(expense, next));
  const update = (id, patch) => set(items.map(i => (i.id === id ? { ...i, ...patch } : i)));
  const add = () => { const id = newId(); setFocusId(id); set([...items, { id, label: '', amount: 0 }]); };
  return (
    <div className="mb-1.5 ml-1 border-l border-line pl-3">
      {items.map(i => (
        <div key={i.id} className="flex items-center gap-1.5 py-0.5 text-sm">
          <TextField
            value={i.label}
            onChange={label => update(i.id, { label })}
            aria-label={`Name, in ${expense.label}`}
            placeholder="e.g. Netflix"
            autoFocus={i.id === focusId}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
            className="w-0 flex-1 py-0.5 text-xs"
          />
          <span className="text-xs text-ink-muted">£</span>
          <NumberField
            min={0}
            value={i.amount}
            onChange={amount => update(i.id, { amount })}
            aria-label={`${i.label || 'Item'} amount`}
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
            className="w-16 py-0.5 text-right text-xs"
          />
          <button
            type="button"
            onClick={() => update(i.id, { yearly: !i.yearly })}
            aria-pressed={Boolean(i.yearly)}
            title={i.yearly ? 'Paid yearly: counts a twelfth each month. Click for monthly' : 'Paid monthly. Click if it\'s paid yearly'}
            className={`w-9 shrink-0 ${CHIP} px-0 text-center ${i.yearly ? 'bg-accent-soft text-accent' : 'bg-subtle text-ink-muted'}`}
          >
            {i.yearly ? '/yr' : '/mo'}
          </button>
          <RemoveButton label={i.label || 'item'} onClick={() => set(items.filter(x => x.id !== i.id))} />
        </div>
      ))}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <button type="button" onClick={add} className="rounded px-1 text-xs font-medium text-accent hover:bg-accent-soft">+ Add one</button>
        <button type="button" onClick={() => onChange(stopListing(expense))} title="Go back to one amount (keeps the total)" className="rounded px-1 text-xs text-ink-faint hover:text-ink">
          Just use the total
        </button>
      </div>
    </div>
  );
}

// An expense in Edit: name, fixed or varies, amount (or the total of what's listed)
function EditExpense({ expense: e, onChange, onRemove, focusId, setFocusId }) {
  const set = (patch) => onChange({ ...e, ...patch });
  const listIt = () => {
    const id = newId();
    const listed = startListing(e, newId);
    setFocusId(id);
    onChange(withItems(listed, [...listed.items, { id, label: '', amount: 0 }]));
  };
  return (
    <div>
      <div className={ROW}>
        <TextField
          value={e.label}
          onChange={label => set({ label })}
          aria-label="Expense"
          placeholder="New expense"
          autoFocus={e.id === focusId}
          className="w-0 flex-1"
        />
        <button
          type="button"
          onClick={() => set({ fixed: !e.fixed })}
          aria-pressed={e.fixed}
          title={e.fixed ? 'Fixed: carried over every month' : 'Varies: resets to £0 each month'}
          className={`shrink-0 ${CHIP} ${e.fixed ? 'bg-accent-soft text-accent' : 'bg-subtle text-ink-muted'}`}
        >
          {e.fixed ? 'Fixed' : 'Varies'}
        </button>
        {e.items ? (
          <span className="w-[5.6rem] shrink-0 text-right tabular-nums text-ink-muted" title="The total of what's listed below">
            {money(e.amount)}
          </span>
        ) : (
          <>
            <span className="text-ink-muted">£</span>
            <NumberField
              min={0}
              value={Math.abs(e.amount)}
              onChange={n => set({ amount: -n })}
              aria-label={`${e.label} amount`}
              className="w-20 text-right"
            />
          </>
        )}
        <RemoveButton label={e.label} onClick={onRemove} />
      </div>
      {e.items ? (
        <ItemEditor expense={e} onChange={onChange} focusId={focusId} setFocusId={setFocusId} />
      ) : (
        <button type="button" onClick={listIt} className="-mt-1 mb-1 rounded px-1 text-[11px] text-ink-faint hover:bg-accent-soft hover:text-accent">
          + List what's in it{/subscri/i.test(e.label) ? ' (each subscription)' : ''}
        </button>
      )}
    </div>
  );
}

// An expense normally: click the amount to change it, or, if it lists what's
// in it, click it to unfold the list
function ViewExpense({ expense: e, onChange, open, onToggle }) {
  const tags = (
    <>
      {e.items && <span className="shrink-0 rounded-full bg-subtle px-1.5 text-xs text-ink-faint">{e.items.length}</span>}
      {e.fixed && <span className="shrink-0 rounded-full bg-subtle px-1.5 text-xs text-ink-faint">fixed</span>}
    </>
  );
  const shown = e.amount === 0 ? money(0) : `−${money(e.amount)}`;

  if (e.items) {
    return (
      <div>
        <button type="button" onClick={onToggle} aria-expanded={open} className={`${ROW} w-full rounded text-left hover:bg-subtle/60`}>
          <span className="flex min-w-0 items-center gap-2 text-ink-muted">
            <span aria-hidden className={`text-[9px] text-ink-faint transition-transform ${open ? 'rotate-90' : ''}`}>▶</span>
            <span className="truncate">{e.label}</span>
            {tags}
          </span>
          <span className={`font-medium tabular-nums ${amountTone(e.amount)}`}>{shown}</span>
        </button>
        {open && <ItemList items={e.items} />}
      </div>
    );
  }
  return (
    <div className={ROW}>
      <span className="flex min-w-0 items-center gap-2 text-ink-muted">
        <span className="truncate">{e.label}</span>
        {tags}
      </span>
      <span className={`font-medium tabular-nums ${amountTone(e.amount)}`}>
        <InlineEdit
          type="number"
          min={0}
          value={Math.abs(e.amount)}
          onSave={n => onChange({ ...e, amount: -n })}
          label={`${e.label} amount`}
          inputClassName="w-20 text-right"
        >
          {shown}
        </InlineEdit>
      </span>
    </div>
  );
}

export default function TreasuryPanel() {
  const [treasury, setTreasury] = useSection('treasury');
  const [archive] = useSection('archive');
  const [editing, setEditing] = useState(false);
  const [logging, setLogging] = useState(false);
  const [focusId, setFocusId] = useState(null); // newly added expense or item, to focus its name
  const [open, setOpen] = useState(() => new Set()); // expenses showing what's in them
  const toggleOpen = (id) => setOpen(o => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const copy = useCopy();

  const range = monthRange(treasury.month);
  const pay = [...treasury.pay].sort((a, b) => a.date.localeCompare(b.date));
  const paid = sum(pay);
  const spent = sum(treasury.expenses); // negative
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
  const addPay = (entry) => setList('pay', list => [...list, { id: newId(), ...entry }]);
  const replaceExpense = (next) => setList('expenses', list => list.map(x => (x.id === next.id ? next : x)));

  return (
    <Panel
      title={`${copy.money} · ${monthLabel(treasury.month)}`}
      delay={0.3}
      editing={editing}
      onToggleEdit={() => {
        // Expenses added but never named (and still £0) are dropped
        // (and listed items with no name and no amount)
        if (editing) {
          setList('expenses', list => list
            .filter(e => named(e) || e.amount !== 0)
            .map(e => (e.items ? withItems(e, e.items.filter(i => named(i) || i.amount !== 0)) : e)));
        }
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
      {pay.length === 0 && !logging && (
        <p className="mt-0.5 text-xs text-ink-faint">No pay logged yet this month</p>
      )}

      <div className="mt-1">
        {pay.map(p =>
          editing ? (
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
              <span className="tabular-nums">+{money(p.amount)}</span>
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
          <EditExpense
            key={e.id}
            expense={e}
            onChange={replaceExpense}
            onRemove={() => removeFrom('expenses', e.id)}
            focusId={focusId}
            setFocusId={setFocusId}
          />
        ) : (
          <ViewExpense key={e.id} expense={e} onChange={replaceExpense} open={open.has(e.id)} onToggle={() => toggleOpen(e.id)} />
        )))}
      </div>

      {editing && (
        <AddButton onClick={() => { const id = newId(); setFocusId(id); setList('expenses', list => [...list, { id, label: '', amount: 0, fixed: false }]); }}>
          Add expense
        </AddButton>
      )}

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
    </Panel>
  );
}
