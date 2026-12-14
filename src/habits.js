// Which days each habit was done, across this week and past weeks in the archive
import { addDays, dateKey, monthKey, streakFrom } from './time';

// Each week a habit appears in: { weekStart, pips }, current week included
function weeksOf(habit, week, archive) {
  const weeks = [{ weekStart: week, pips: habit.pips }];
  for (const past of archive.habits ?? []) {
    const old = past.habits.find(h => h.id === habit.id);
    if (old) weeks.push({ weekStart: past.week, pips: old.pips });
  }
  return weeks;
}

// Every day the habit was done ("YYYY-MM-DD")
export function doneDays(habit, week, archive) {
  return weeksOf(habit, week, archive).flatMap(({ weekStart, pips }) =>
    pips.flatMap((on, i) => (on ? [addDays(weekStart, i)] : [])));
}

// Every day the habit was being tracked, up to `today`
export function trackedDays(habit, week, archive, today) {
  return weeksOf(habit, week, archive).flatMap(({ weekStart }) =>
    [0, 1, 2, 3, 4, 5, 6].map(i => addDays(weekStart, i))).filter(day => day <= today);
}

// Streak milestones, like Duolingo: every whole week gets a cheer, and every
// 50 days a big one. null when a streak isn't a milestone.
export function milestone(streak) {
  if (!(streak > 0)) return null;
  const weeks = Math.floor(streak / 7);
  const weekText = `${weeks} ${weeks === 1 ? 'week' : 'weeks'}`;
  if (streak % 50 === 0) return { big: true, days: streak, weeks, text: `${streak} days in a row. That's ${weekText}${streak % 7 ? ` and ${streak % 7} ${streak % 7 === 1 ? 'day' : 'days'}` : ''}!` };
  if (streak % 7 === 0) return { big: false, days: streak, weeks, text: `${weekText} in a row (${streak} days). Keep it going!` };
  return null;
}

// ── Goals: every day, or a number of times a week or a month ──
// Saved on the habit as `goal: { per: 'week', times: 3 }`; none means every day.
// Running or the gym every day isn't the point, so a 3×-a-week habit's streak
// counts the weeks you hit 3, not the days in a row.
export const WEEK_TIMES = [1, 2, 3, 4, 5, 6];
export const MONTH_TIMES = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];

export function goalOf(habit) {
  const per = habit?.goal?.per;
  if (per !== 'week' && per !== 'month') return { per: 'day', times: 1 };
  const max = per === 'week' ? 6 : 28;
  return { per, times: Math.min(max, Math.max(1, Math.round(Number(habit.goal.times) || 1))) };
}

export const goalText = (goal) => (goal.per === 'day' ? 'Every day' : `${goal.times}× a ${goal.per}`);

const monthOf = (key) => key.slice(0, 7);
const prevMonth = (key) => { const [y, m] = key.split('-').map(Number); return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`; };

// Where a habit stands against its goal:
//   { per, times, streak, done (this week / month), met, left (days left in it, today included) }
// A day habit's streak is days in a row; a week or month habit's is whole
// weeks or months that hit the goal. This week (or month) only adds to the
// streak once it's hit, and doesn't break it while it's still going.
export function progress(habit, week, archive, now = new Date()) {
  const goal = goalOf(habit);
  const days = doneDays(habit, week, archive);
  const today = dateKey(now);
  if (goal.per === 'day') {
    return { ...goal, streak: streakFrom(days, now), done: days.includes(today) ? 1 : 0, met: days.includes(today), left: 1 };
  }
  const count = new Map();
  if (goal.per === 'week') {
    // Weeks start on Monday, like the habit's day dots
    const dow = (now.getDay() + 6) % 7;
    const thisWeek = addDays(today, -dow);
    for (const d of days) {
      const k = addDays(d, -((new Date(`${d}T12:00:00`).getDay() + 6) % 7));
      count.set(k, (count.get(k) ?? 0) + 1);
    }
    const done = count.get(thisWeek) ?? 0;
    let streak = done >= goal.times ? 1 : 0;
    for (let k = addDays(thisWeek, -7); (count.get(k) ?? 0) >= goal.times; k = addDays(k, -7)) streak += 1;
    return { ...goal, streak, done, met: done >= goal.times, left: 7 - dow };
  }
  const thisMonth = monthKey(now);
  for (const d of days) count.set(monthOf(d), (count.get(monthOf(d)) ?? 0) + 1);
  const done = count.get(thisMonth) ?? 0;
  let streak = done >= goal.times ? 1 : 0;
  for (let k = prevMonth(thisMonth); (count.get(k) ?? 0) >= goal.times; k = prevMonth(k)) streak += 1;
  const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return { ...goal, streak, done, met: done >= goal.times, left: last - now.getDate() + 1 };
}

// Does it need doing today? Day habits: if not done. Week and month habits:
// only once there are no spare days left to fit the rest in.
export function dueToday(p, doneToday) {
  if (doneToday) return false;
  if (p.per === 'day') return true;
  const needed = p.times - p.done;
  return needed > 0 && needed >= p.left;
}

// "4-week streak": the theme's streak wording, in weeks or months
export function streakText(copy, p) {
  if (p.per === 'day') return copy.streak(p.streak);
  const text = copy.streak(p.streak);
  const unit = p.per;
  const swapped = text
    .replace(/-day\b/, `-${unit}`)               // "3-day streak" → "3-week streak"
    .replace(/\bdays\b/, p.streak === 1 ? unit : `${unit}s`) // "4 days in bloom" → "4 weeks in bloom"
    .replace(/\bday\b/, unit)
    .replace(/(\d+)d\b/, `$1${unit[0]}`);          // "streak=2d" → "streak=2w"
  return swapped !== text ? swapped : `${text} (${unit}s)`;
}

// Hitting a week or month goal: a cheer, and a big one every 10 weeks or 12 months
export function goalMilestone(p) {
  const big = p.per === 'week' ? p.streak % 10 === 0 : p.streak % 12 === 0;
  return { big, text: `${p.streak}-${p.per} streak${big ? '. Incredible!' : '. Keep it going!'}` };
}
