import { fromLocalDateKey } from '@/utils/dates';

import { monthGrid, monthRange, restDays } from '../month';

describe('calendar month', () => {
  it('builds Monday-first weeks padded with neighbour days', () => {
    // December 2026 starts on Tuesday and ends on Thursday.
    const grid = monthGrid(2026, 11);
    expect(grid).toHaveLength(5);
    expect(grid[0]![0]).toEqual({ key: '2026-11-30', day: 30, inMonth: false });
    expect(grid[0]![1]).toEqual({ key: '2026-12-01', day: 1, inMonth: true });
    expect(grid[4]![6]).toEqual({ key: '2027-01-03', day: 3, inMonth: false });
    expect(grid.every((w) => w.length === 7)).toBe(true);
  });

  it('handles a month starting on Monday', () => {
    // February 2027 starts on Monday.
    expect(monthGrid(2027, 1)[0]![0]).toEqual({ key: '2027-02-01', day: 1, inMonth: true });
  });

  it('returns the month range', () => {
    expect(monthRange(2026, 1)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
  });

  it('counts rest days only up to today', () => {
    const trained = new Set(['2026-12-01', '2026-12-03']);
    expect(restDays(2026, 11, trained, fromLocalDateKey('2026-12-05'))).toBe(3);
    expect(restDays(2026, 10, new Set(), fromLocalDateKey('2026-12-05'))).toBe(30);
    expect(restDays(2027, 0, new Set(), fromLocalDateKey('2026-12-05'))).toBe(0);
  });
});
