// Weekly review maths. Plain functions over your history, so they're easy to
// test. A "day" record (see buildDays) holds what we know about one date:
//   sleepScore, sleepHours, bedtime, wakeTime, deepHours, remHours  (the night that ended that morning)
//   steps, restingHr, stress, mood
import { doneDays, goalOf, trackedDays } from './habits';
import { addDays } from './time';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const weekdayOf = (key) => WEEKDAYS[new Date(`${key}T12:00:00`).getDay()];

// ── Clock times around midnight ─────────────────────────────
// Bedtimes straddle midnight, so 23:30 and 00:30 should average to 00:00,
// not 12:00. Times before noon count as "after midnight" (+24h).

const toMin = (hhmm) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
export const bedMinutes = (hhmm) => {
  const m = toMin(hhmm);
  return m === null ? null : m < 12 * 60 ? m + 24 * 60 : m;
};
export const clockOf = (minutes) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};
const spread = (list) => {
  const avg = mean(list);
  return avg === null || list.length < 2 ? null : Math.sqrt(mean(list.map(x => (x - avg) ** 2)));
};

// ── Putting the data together ───────────────────────────────

// date → record. Garmin's numbers win; sleep scores you typed in (and today's
// vitals) fill the gaps; moods are added on top.
export function buildDays({ garminDays = [], vitalsArchive = [], vitals, vitalsDate, moods = [] }) {
  const days = new Map();
  const at = (date) => { if (!days.has(date)) days.set(date, { date }); return days.get(date); };

  for (const v of vitalsArchive) {
    const r = at(v.date);
    if (isNum(v.sleepScore)) r.sleepScore = v.sleepScore;
    if (v.steps > 0) r.steps = v.steps;
    if (v.sleep > 0) r.sleepHours = v.sleep;
  }
  if (vitals && vitalsDate) {
    const r = at(vitalsDate);
    if (isNum(vitals.sleep?.score)) r.sleepScore = vitals.sleep.score;
    if (vitals.steps?.value > 0) r.steps = vitals.steps.value;
    if (vitals.sleep?.value > 0) r.sleepHours = vitals.sleep.value;
  }
  for (const g of garminDays) {
    const r = at(g.date);
    for (const key of ['sleepScore', 'sleepHours', 'deepHours', 'remHours', 'steps', 'restingHr', 'stress']) {
      if (isNum(g[key]) && (g[key] > 0 || key === 'stress')) r[key] = g[key];
    }
    if (g.bedtime) r.bedtime = g.bedtime;
    if (g.wakeTime) r.wakeTime = g.wakeTime;
  }
  for (const m of moods) if (isNum(m.score)) at(m.date).mood = m.score;
  return days;
}

// The `n` dates ending on `end` ("YYYY-MM-DD"), oldest first
export const windowOf = (end, n = 7) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));

const valuesOf = (days, keys, field) => keys.map(k => days.get(k)?.[field]).filter(isNum);

// ── Sections ────────────────────────────────────────────────

export function sleepSummary(days, keys) {
  const nights = keys.map(k => days.get(k)).filter(r => r && isNum(r.sleepScore));
  const beds = keys.map(k => bedMinutes(days.get(k)?.bedtime)).filter(isNum);
  const wakes = keys.map(k => toMin(days.get(k)?.wakeTime)).filter(isNum);
  const byScore = [...nights].sort((a, b) => b.sleepScore - a.sleepScore);
  return {
    nights: nights.length,
    avgScore: mean(nights.map(r => r.sleepScore)),
    avgHours: mean(valuesOf(days, keys, 'sleepHours')),
    avgDeep: mean(valuesOf(days, keys, 'deepHours')),
    avgRem: mean(valuesOf(days, keys, 'remHours')),
    avgBedtime: beds.length ? clockOf(mean(beds)) : null,
    avgWake: wakes.length ? clockOf(mean(wakes)) : null,
    bedtimeSpread: spread(beds), // minutes either side of the average
    best: byScore[0] ?? null,
    worst: byScore.length > 1 ? byScore[byScore.length - 1] : null,
    bars: keys.map(k => ({ date: k, score: days.get(k)?.sleepScore ?? null })),
  };
}

export function habitSummary(habits, week, archive, keys, today) {
  const inWindow = new Set(keys.filter(k => k <= today));
  const rows = habits.map(h => {
    const tracked = trackedDays(h, week, archive, today).filter(d => inWindow.has(d));
    const done = doneDays(h, week, archive).filter(d => inWindow.has(d));
    // Out of the days tracked, or for a week / month goal, out of how many
    // times the goal asks for in that many days (3× a week over 7 days = 3)
    const goal = goalOf(h);
    const of = goal.per === 'day' ? tracked.length
      : Math.max(tracked.length ? 1 : 0, Math.round(goal.times * tracked.length / (goal.per === 'week' ? 7 : 30.4)));
    return { id: h.id, label: h.label, icon: h.icon, done: done.length, of };
  }).filter(r => r.of > 0);
  // Doing more than a goal asks doesn't make up for another habit
  const done = rows.reduce((a, r) => a + Math.min(r.done, r.of), 0);
  const of = rows.reduce((a, r) => a + r.of, 0);
  return { rows, rate: of ? done / of : null };
}

export const healthSummary = (days, keys) => ({
  avgSteps: mean(valuesOf(days, keys, 'steps')),
  avgRestingHr: mean(valuesOf(days, keys, 'restingHr')),
  avgStress: mean(valuesOf(days, keys, 'stress')),
});

export const moodSummary = (days, keys) => {
  const moods = valuesOf(days, keys, 'mood');
  return { days: moods.length, avg: mean(moods) };
};

// ── Insights ───────────────────────────────────────────────
// Each compares two groups of nights and only counts when both groups have
// at least MIN nights and the gap is big enough to notice.

const MIN = 3;

// Split items around their median value, whichever way (ties on the low or
// high side) leaves both halves biggest, so repeated values can't empty one
function medianSplit(items, valueOf) {
  const values = items.map(valueOf).sort((x, y) => x - y);
  const median = values[Math.floor(values.length / 2)];
  const options = [
    { low: items.filter(x => valueOf(x) < median), high: items.filter(x => valueOf(x) >= median), tiesHigh: true },
    { low: items.filter(x => valueOf(x) <= median), high: items.filter(x => valueOf(x) > median), tiesHigh: false },
  ];
  const size = (o) => Math.min(o.low.length, o.high.length);
  return { ...(size(options[1]) > size(options[0]) ? options[1] : options[0]), median };
}

function compare(a, b) {
  if (a.length < MIN || b.length < MIN) return null;
  return { a: mean(a), b: mean(b), diff: mean(a) - mean(b), n: [a.length, b.length] };
}

export function insights({ days, habits = [], week, archive = { habits: [] }, today, stepTarget }) {
  const found = [];
  const scoreOn = (date) => days.get(date)?.sleepScore;
  const round = Math.round;

  // Habits → that night's sleep (the night after the day, so the next date's score)
  for (const h of habits) {
    const done = new Set(doneDays(h, week, archive));
    const yes = [];
    const no = [];
    for (const d of trackedDays(h, week, archive, today)) {
      const s = scoreOn(addDays(d, 1));
      if (isNum(s)) (done.has(d) ? yes : no).push(s);
    }
    const c = compare(yes, no);
    if (c && Math.abs(c.diff) >= 3) {
      found.push({
        key: `habit-${h.id}`, weight: Math.abs(c.diff), n: c.n,
        text: `On days you did ${h.label}, your sleep score that night averaged ${round(c.a)}, vs ${round(c.b)} on days you didn't.`,
      });
    }
  }

  // Early vs late nights, split at your typical (median) bedtime
  const nights = [...days.values()].filter(r => isNum(r.sleepScore) && bedMinutes(r.bedtime) !== null);
  if (nights.length >= 2 * MIN + 2) {
    const split = medianSplit(nights, r => bedMinutes(r.bedtime));
    const c = compare(split.low.map(r => r.sleepScore), split.high.map(r => r.sleepScore));
    if (c && Math.abs(c.diff) >= 3) {
      const when = split.tiesHigh ? `before ${clockOf(split.median)}` : `by ${clockOf(split.median)}`;
      found.push({
        key: 'bedtime', weight: Math.abs(c.diff), n: c.n,
        text: `When you fell asleep ${when}, your sleep score averaged ${round(c.a)}, vs ${round(c.b)} when it was later.`,
      });
    }
  }

  // Step target → that night's sleep
  if (stepTarget > 0) {
    const hit = [];
    const missed = [];
    for (const r of days.values()) {
      const s = scoreOn(addDays(r.date, 1));
      if (isNum(r.steps) && isNum(s) && r.date < today) (r.steps >= stepTarget ? hit : missed).push(s);
    }
    const c = compare(hit, missed);
    if (c && Math.abs(c.diff) >= 3) {
      found.push({
        key: 'steps', weight: Math.abs(c.diff), n: c.n,
        text: `On days you hit ${stepTarget.toLocaleString()} steps, your sleep score that night averaged ${round(c.a)}, vs ${round(c.b)} on days you didn't.`,
      });
    }
  }

  // Best and worst night of the week (named by the evening you went to bed)
  const byWeekday = {};
  for (const r of days.values()) {
    if (!isNum(r.sleepScore)) continue;
    const night = weekdayOf(addDays(r.date, -1));
    (byWeekday[night] ??= []).push(r.sleepScore);
  }
  const ranked = Object.entries(byWeekday).filter(([, s]) => s.length >= 2)
    .map(([day, s]) => ({ day, avg: mean(s), n: s.length })).sort((x, y) => y.avg - x.avg);
  const nightCount = Object.values(byWeekday).flat().length;
  if (ranked.length >= 3 && nightCount >= 14 && ranked[0].avg - ranked[ranked.length - 1].avg >= 5) {
    const best = ranked[0];
    const worst = ranked[ranked.length - 1];
    found.push({
      key: 'weekday', weight: best.avg - worst.avg, n: [best.n, worst.n],
      text: `You sleep best on ${best.day} nights (avg ${round(best.avg)}) and worst on ${worst.day} nights (avg ${round(worst.avg)}).`,
    });
  }

  // Sleep → mood the next day
  const paired = [...days.values()].filter(r => isNum(r.sleepScore) && isNum(r.mood));
  if (paired.length >= 2 * MIN) {
    const split = medianSplit(paired, r => r.sleepScore);
    const c = compare(split.high.map(r => r.mood), split.low.map(r => r.mood));
    if (c && Math.abs(c.diff) >= 0.4) {
      const good = split.tiesHigh ? `${split.median}+` : `above ${split.median}`;
      found.push({
        key: 'mood', weight: Math.abs(c.diff) * 10, n: c.n,
        text: `After nights scoring ${good}, your mood averaged ${c.a.toFixed(1)} out of 5, vs ${c.b.toFixed(1)} after worse nights.`,
      });
    }
  }

  return found.sort((x, y) => y.weight - x.weight);
}

// How many nights of sleep data there are in total (for "come back later")
export const nightsRecorded = (days) => [...days.values()].filter(r => isNum(r.sleepScore)).length;
