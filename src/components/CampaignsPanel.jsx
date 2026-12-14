// ARCHIVED: not shown in the app (see src/modules.js). Kept for when Goals is rebuilt.
import React, { useState } from 'react';
import { useCopy } from '../copy';
import { useList } from '../store';
import { useNow } from '../time';
import { GOAL_METRICS, goalAmount, goalText, SPORTS, useStrava } from '../strava';
import {
  AddButton, BAR_COLORS, ColorSwatch, named, NumberField, Panel, ProgressBar, ProgressSlider, RemoveButton, TextField,
} from './ui';

const SMALL_SELECT = 'min-w-0 rounded-md border border-line-strong bg-surface px-1 py-1 text-xs text-ink outline-none focus:border-accent';

// Edit mode: link a goal to Strava, e.g. Run · 500 · km · this year
function StravaLink({ goal, onChange }) {
  const link = goal.strava;
  return (
    <div className="mb-2 flex flex-wrap items-center gap-1.5 pl-0.5 text-xs text-ink-muted">
      <span>Strava</span>
      <select
        value={link?.sport ?? ''}
        onChange={e => onChange(e.target.value
          ? { metric: 'km', target: 100, ...link, sport: e.target.value }
          : undefined)}
        aria-label={`Fill in ${goal.label || 'this goal'} from Strava`}
        className={SMALL_SELECT}
      >
        <option value="">Off (set it yourself)</option>
        {SPORTS.map(s => <option key={s.id} value={s.id}>{s.icon} {s.label}</option>)}
      </select>
      {link && (
        <>
          <NumberField
            min={0}
            value={link.target}
            onChange={target => onChange({ ...link, target })}
            aria-label="Target"
            className="w-16 py-0.5 text-xs"
          />
          <select value={link.metric} onChange={e => onChange({ ...link, metric: e.target.value })} aria-label="Measured in" className={SMALL_SELECT}>
            {GOAL_METRICS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
          <span>this year</span>
        </>
      )}
    </div>
  );
}

export default function CampaignsPanel() {
  const [campaigns, { add, update, remove, setAll }] = useList('campaigns');
  const [focusId, setFocusId] = useState(null); // newly added goal, to focus its name
  const [editing, setEditing] = useState(false);
  const copy = useCopy();
  const strava = useStrava();
  const now = useNow(60 * 60 * 1000);
  const canLinkStrava = strava.status.connected || campaigns.some(c => c.strava);

  const cycleColor = (c) =>
    update(c.id, { color: BAR_COLORS[(BAR_COLORS.indexOf(c.color) + 1) % BAR_COLORS.length] });

  return (
    <Panel title={copy.goals} delay={0.25} editing={editing} onToggleEdit={() => { if (editing) setAll(list => list.filter(named)); setFocusId(null); setEditing(e => !e); }}>
      <div className="space-y-2.5">
        {campaigns.map(c => (
          <div key={c.id}>
            {editing ? (
              <>
                <div className="mb-2 flex items-center gap-1.5">
                  <TextField
                    value={c.label}
                    onChange={label => update(c.id, { label })}
                    aria-label="Goal"
                    placeholder={copy.newGoal}
                    autoFocus={c.id === focusId}
                    className="flex-1"
                  />
                  <ColorSwatch color={c.color} onClick={() => cycleColor(c)} />
                  <RemoveButton label={c.label} onClick={() => remove(c.id)} />
                </div>
                {canLinkStrava && <StravaLink goal={c} onChange={link => update(c.id, { strava: link })} />}
              </>
            ) : (
              <div className="flex justify-between gap-2 text-sm">
                <span className="text-ink">{c.label}</span>
                <span className="shrink-0 font-semibold tabular-nums text-ink">
                  {c.strava && strava.data && (
                    <span className="mr-1.5 text-xs font-normal text-ink-muted">{goalText(goalAmount(strava.activities, c.strava, now), c.strava)}</span>
                  )}
                  {c.progress}%
                </span>
              </div>
            )}
            {c.strava ? (
              // Filled in from Strava, so it isn't dragged
              <div className="py-1.5" title="Filled in from Strava">
                <ProgressBar value={c.progress} color={c.color} />
              </div>
            ) : (
              /* Click or drag the bar to set progress */
              <ProgressSlider
                value={c.progress}
                color={c.color}
                onChange={progress => update(c.id, { progress })}
                label={`${c.label} progress`}
              />
            )}
          </div>
        ))}
      </div>

      {editing && (
        <AddButton onClick={() => setFocusId(add({ label: '', progress: 0, color: 'ice' }))}>
          {copy.addGoal}
        </AddButton>
      )}
    </Panel>
  );
}
