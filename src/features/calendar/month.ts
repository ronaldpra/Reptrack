import { addDays, startOfWeek, toLocalDateKey } from '@/utils/dates';

export type CalendarDay = { key: string; day: number; inMonth: boolean };

/** Monday-first weeks covering the month, padded with the neighbouring months' days. */
export function monthGrid(year: number, month: number): CalendarDay[][] {
  const first = new Date(year, month, 1);
  const last = new Date(year, month + 1, 0);
  const weeks: CalendarDay[][] = [];
  let cursor = startOfWeek(first);
  while (cursor <= last || weeks.length === 0) {
    const week: CalendarDay[] = [];
    for (let i = 0; i < 7; i++) {
      week.push({
        key: toLocalDateKey(cursor),
        day: cursor.getDate(),
        inMonth: cursor.getMonth() === month,
      });
      cursor = addDays(cursor, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

export function monthRange(year: number, month: number): { from: string; to: string } {
  return {
    from: toLocalDateKey(new Date(year, month, 1)),
    to: toLocalDateKey(new Date(year, month + 1, 0)),
  };
}

/**
 * Rest days so far in the month: days up to today (or the whole month if past)
 * without a completed workout. Future days are neither trained nor rest.
 */
export function restDays(
  year: number,
  month: number,
  trainedDates: ReadonlySet<string>,
  today: Date = new Date(),
): number {
  const todayKey = toLocalDateKey(today);
  const last = new Date(year, month + 1, 0).getDate();
  let rest = 0;
  for (let d = 1; d <= last; d++) {
    const key = toLocalDateKey(new Date(year, month, d));
    if (key > todayKey) break;
    if (!trainedDates.has(key)) rest++;
  }
  return rest;
}
