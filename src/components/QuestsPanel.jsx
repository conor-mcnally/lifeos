import React, { useEffect, useRef, useState } from 'react';
import { useCopy } from '../copy';
import { useList } from '../store';
import { Panel, RemoveButton, TextField } from './ui';
import PriorityPicker, { BADGE_CLASS, PRIORITY_IDS } from './PriorityPicker';

export default function QuestsPanel() {
  const [quests, { add, update, remove, setAll }] = useList('quests');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [draftPriority, setDraftPriority] = useState('soon'); // kept for the next task too
  const input = useRef(null);
  const copy = useCopy();

  // Quick add: press N anywhere (when not typing) to jump to the new-task box
  useEffect(() => {
    const onKey = (e) => {
      if (e.key.toLowerCase() !== 'n' || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target;
      if (t?.closest?.('input, textarea, select, [contenteditable="true"], [role="dialog"], [role="listbox"]')) return;
      if (document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      input.current?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      input.current?.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const doneCount = quests.filter(q => q.done).length;

  const sorted = [...quests].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return PRIORITY_IDS.indexOf(a.priority) - PRIORITY_IDS.indexOf(b.priority);
  });

  const addQuest = (e) => {
    e?.preventDefault();
    const label = draft.trim();
    if (!label) { input.current?.focus(); return; }
    add({ label, priority: draftPriority, done: false });
    setDraft('');
    input.current?.focus(); // ready for the next one
  };

  return (
    <Panel
      title={copy.tasks}
      aside={`${doneCount}/${quests.length} done`}
      delay={0.2}
      editing={editing}
      onToggleEdit={() => setEditing(e => !e)}
    >
      <div className="divide-y divide-line">
        {sorted.map(quest => (
          <div key={quest.id} className="flex items-center gap-3 py-2">
            <button
              type="button"
              onClick={() => update(quest.id, { done: !quest.done })}
              title="Toggle complete"
              aria-label={`Mark "${quest.label}" as ${quest.done ? 'not done' : 'done'}`}
              className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold text-on-accent transition-colors ${
                quest.done ? 'border-success bg-success' : 'border-line-strong hover:border-accent'
              }`}
            >
              {quest.done && '✓'}
            </button>

            {editing ? (
              <>
                <TextField
                  value={quest.label}
                  onChange={label => update(quest.id, { label })}
                  aria-label="Task"
                  className="flex-1"
                />
                <PriorityPicker value={quest.priority} onChange={priority => update(quest.id, { priority })} label={`Priority of "${quest.label}"`} />
                <RemoveButton label={quest.label} onClick={() => remove(quest.id)} />
              </>
            ) : (
              <>
                <div className={`flex-1 text-sm ${quest.done ? 'text-ink-faint line-through' : 'text-ink'}`}>
                  {quest.label}
                </div>
                {quest.done
                  ? <div className={`${BADGE_CLASS} bg-success-soft text-success`}>Done</div>
                  : <PriorityPicker value={quest.priority} onChange={priority => update(quest.id, { priority })} label={`Priority of "${quest.label}"`} />}
              </>
            )}
          </div>
        ))}
      </div>

      {/* Type the task, Tab to the priority, ↑ ↓ to change it, Enter to add */}
      <form onSubmit={addQuest} className="mt-3">
        <div className="flex items-center gap-2">
          <TextField
            ref={input}
            value={draft}
            onChange={setDraft}
            placeholder={copy.newTaskHint}
            aria-label="New task"
            className="min-w-0 flex-1"
          />
          <PriorityPicker value={draftPriority} onChange={setDraftPriority} onEnter={addQuest} label="New task's priority" />
        </div>
        <p className="mt-1 h-4 text-[11px] text-ink-faint" aria-hidden>
          {draft.trim()
            ? <><kbd className="font-sans">Enter</kbd> to add · <kbd className="font-sans">Tab</kbd> then <kbd className="font-sans">↑ ↓</kbd> for priority</>
            : <span className="opacity-70">Tip: press <kbd className="rounded border border-line px-1 font-sans">N</kbd> anywhere to add a task</span>}
        </p>
      </form>

      {editing && doneCount > 0 && (
        <button
          type="button"
          onClick={() => setAll(list => list.filter(q => !q.done))}
          className="mt-2 rounded-md px-2 py-1 text-xs font-medium text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger"
        >
          Clear {doneCount} completed
        </button>
      )}
    </Panel>
  );
}
