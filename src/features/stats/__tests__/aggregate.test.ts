import type { WorkoutSummaryRow } from '@/repositories/stats';
import { fromLocalDateKey } from '@/utils/dates';

import { bucketize, rangeFor, totals, weeklyStreak } from '../aggregate';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

const w = (localDate: string, volumeKg = 1000, durationSeconds = 3600): WorkoutSummaryRow => ({
  id: localDate,
  name: 'W',
  localDate,
  durationSeconds,
  volumeKg,
  setCount: 10,
});

// Wednesday 23 Dec 2026; its week starts Monday 21 Dec.
const TODAY = fromLocalDateKey('2026-12-23');

describe('rangeFor', () => {
  it('covers whole weeks ending this week', () => {
    expect(rangeFor('4w', TODAY)).toEqual({ from: '2026-11-30', to: '2026-12-23' });
    expect(rangeFor('all', TODAY)).toEqual({ from: null, to: '2026-12-23' });
  });
});

describe('bucketize', () => {
  it('zero-fills weeks and sums workouts per week', () => {
    const range = rangeFor('4w', TODAY);
    const b = bucketize([w('2026-12-01'), w('2026-12-03'), w('2026-12-22')], range, 'week');
    expect(b.map((x) => [x.key, x.workouts])).toEqual([
      ['2026-11-30', 2],
      ['2026-12-07', 0],
      ['2026-12-14', 0],
      ['2026-12-21', 1],
    ]);
    expect(b[0]?.volumeKg).toBe(2000);
  });

  it('starts "all time" at the first workout month', () => {
    const b = bucketize(
      [w('2026-10-15'), w('2026-12-02')],
      { from: null, to: '2026-12-23' },
      'month',
    );
    expect(b.map((x) => [x.key, x.workouts])).toEqual([
      ['2026-10-01', 1],
      ['2026-11-01', 0],
      ['2026-12-01', 1],
    ]);
  });

  it('returns nothing without data for "all time"', () => {
    expect(bucketize([], { from: null, to: '2026-12-23' }, 'month')).toEqual([]);
  });
});

describe('totals', () => {
  it('averages workouts per week over the range', () => {
    const t = totals([w('2026-12-01'), w('2026-12-03'), w('2026-12-22')], rangeFor('4w', TODAY));
    expect(t).toMatchObject({ workouts: 3, durationSeconds: 10800, volumeKg: 3000 });
    expect(t.perWeek).toBeCloseTo(3 / (24 / 7), 5);
  });
});

describe('weeklyStreak', () => {
  it('counts consecutive weeks and does not break on the current week', () => {
    const dates = ['2026-11-02', '2026-11-30', '2026-12-08', '2026-12-16'];
    expect(weeklyStreak(dates, TODAY)).toEqual({ current: 3, best: 3 });
    expect(weeklyStreak([...dates, '2026-12-21'], TODAY)).toEqual({ current: 4, best: 4 });
  });

  it('is zero after a full week without training', () => {
    expect(weeklyStreak(['2026-12-01'], TODAY)).toEqual({ current: 0, best: 1 });
    expect(weeklyStreak([], TODAY)).toEqual({ current: 0, best: 0 });
  });
});
