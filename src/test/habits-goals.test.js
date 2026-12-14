// Habit goals: every day, N× a week, N× a month
import { dueToday, goalOf, progress, streakText } from '../habits';
import { PLAIN } from '../copy';

const habit = (goal, pips = Array(7).fill(false)) => ({ id: 1, label: 'Gym', pips, ...(goal ? { goal } : {}) });
// The week of Mon 14 Dec 2026, and older weeks in the archive
const archiveOf = (...weeks) => ({ habits: weeks.map(([week, pips]) => ({ week, habits: [{ id: 1, label: 'Gym', pips }] })) });
const T = true; const F = false;

test('goals default to every day and are kept sensible', () => {
  expect(goalOf({})).toEqual({ per: 'day', times: 1 });
  expect(goalOf({ goal: { per: 'week', times: 9 } })).toEqual({ per: 'week', times: 6 });
  expect(goalOf({ goal: { per: 'month', times: 0 } })).toEqual({ per: 'month', times: 1 });
});

test('3× a week: streak counts weeks that hit 3, this week only once it is hit', () => {
  const archive = archiveOf(['2026-12-07', [T, F, T, F, T, F, F]], ['2026-11-30', [T, T, F, F, F, T, F]], ['2026-11-23', [T, F, F, F, F, F, F]]);
  const thu = new Date('2026-12-17T10:00:00');
  // Two done so far this week: the streak is last week's run of 2, not broken
  let p = progress(habit({ per: 'week', times: 3 }, [T, F, T, F, F, F, F]), '2026-12-14', archive, thu);
  expect(p).toMatchObject({ per: 'week', times: 3, done: 2, met: false, streak: 2, left: 4 });
  // Third one: this week counts too
  p = progress(habit({ per: 'week', times: 3 }, [T, F, T, T, F, F, F]), '2026-12-14', archive, thu);
  expect(p).toMatchObject({ done: 3, met: true, streak: 3 });
  expect(streakText(PLAIN, p)).toBe('3-week streak');
});

test('only due when the days left run out', () => {
  const sat = new Date('2026-12-19T10:00:00'); // 2 days left this week, today included
  const one = progress(habit({ per: 'week', times: 3 }, [T, F, T, F, F, F, F]), '2026-12-14', { habits: [] }, sat);
  expect(dueToday(one, false)).toBe(false);
  const two = progress(habit({ per: 'week', times: 3 }, [T, F, F, F, F, F, F]), '2026-12-14', { habits: [] }, sat);
  expect(dueToday(two, false)).toBe(true);
  expect(dueToday(progress(habit(), '2026-12-14', { habits: [] }, sat), false)).toBe(true);
});

test('N× a month counts months', () => {
  const archive = archiveOf(['2026-11-23', [T, T, T, T, F, F, F]]);
  const p = progress(habit({ per: 'month', times: 4 }, [T, T, F, F, F, F, F]), '2026-12-14', archive, new Date('2026-12-15T10:00:00'));
  expect(p).toMatchObject({ per: 'month', done: 2, met: false, streak: 1 });
  expect(streakText(PLAIN, p)).toBe('1-month streak');
});

test('the weekly review scores a 3×-a-week habit out of 3, not 7', async () => {
  const { habitSummary } = await import('../review');
  const keys = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20'];
  const s = habitSummary([habit({ per: 'week', times: 3 }, [T, F, T, F, T, T, F])], '2026-12-14', { habits: [] }, keys, '2026-12-20');
  expect(s.rows[0]).toMatchObject({ done: 4, of: 3 });
  expect(s.rate).toBe(1);
});
