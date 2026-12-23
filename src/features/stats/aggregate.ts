import type { DateRange, WorkoutSummaryRow } from '@/repositories/stats';
import {
  addDays,
  daysBetween,
  fromLocalDateKey,
  startOfMonth,
  startOfWeek,
  toLocalDateKey,
} from '@/utils/dates';

export type PeriodKey = '4w' | '12w' | '6m' | '1y' | 'all';

export const PERIODS: { key: PeriodKey; label: string; weeks: number | null }[] = [
  { key: '4w', label: '4 sem', weeks: 4 },
  { key: '12w', label: '12 sem', weeks: 12 },
  { key: '6m', label: '6 meses', weeks: 26 },
  { key: '1y', label: '1 año', weeks: 52 },
  { key: 'all', label: 'Todo', weeks: null },
];

/** Whole weeks ending in the current week (Monday-based), so buckets are complete. */
export function rangeFor(period: PeriodKey, today: Date = new Date()): DateRange {
  const to = toLocalDateKey(today);
  const weeks = PERIODS.find((p) => p.key === period)?.weeks ?? null;
  if (weeks === null) return { from: null, to };
  return { from: toLocalDateKey(addDays(startOfWeek(today), -7 * (weeks - 1))), to };
}

export type BucketMode = 'week' | 'month';

export function bucketModeFor(period: PeriodKey): BucketMode {
  return period === '4w' || period === '12w' ? 'week' : 'month';
}

export type Bucket = {
  key: string;
  label: string;
  workouts: number;
  durationSeconds: number;
  volumeKg: number;
  sets: number;
};

const WEEK_LABEL = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short' });
const MONTH_LABEL = new Intl.DateTimeFormat('es-ES', { month: 'short' });

function bucketKey(date: Date, mode: BucketMode): string {
  return toLocalDateKey(mode === 'week' ? startOfWeek(date) : startOfMonth(date));
}

function nextBucket(date: Date, mode: BucketMode): Date {
  return mode === 'week' ? addDays(date, 7) : new Date(date.getFullYear(), date.getMonth() + 1, 1);
}

function label(date: Date, mode: BucketMode): string {
  if (mode === 'week') return WEEK_LABEL.format(date).replace('.', '');
  const m = MONTH_LABEL.format(date).replace('.', '');
  // Show the year on January so long ranges stay readable.
  return date.getMonth() === 0 ? `${m} ${String(date.getFullYear()).slice(2)}` : m;
}

/**
 * Zero-filled buckets from the range start (or the first workout for "all time")
 * to the current period. Empty periods are real data (no training), not gaps.
 */
export function bucketize(
  summaries: readonly WorkoutSummaryRow[],
  range: DateRange,
  mode: BucketMode,
): Bucket[] {
  const firstDate =
    range.from ??
    summaries.reduce<string | null>(
      (min, s) => (min === null || s.localDate < min ? s.localDate : min),
      null,
    );
  if (!firstDate) return [];

  const buckets = new Map<string, Bucket>();
  const end = fromLocalDateKey(range.to);
  for (
    let d = fromLocalDateKey(bucketKey(fromLocalDateKey(firstDate), mode));
    d <= end;
    d = nextBucket(d, mode)
  ) {
    const key = toLocalDateKey(d);
    buckets.set(key, {
      key,
      label: label(d, mode),
      workouts: 0,
      durationSeconds: 0,
      volumeKg: 0,
      sets: 0,
    });
  }
  for (const s of summaries) {
    const b = buckets.get(bucketKey(fromLocalDateKey(s.localDate), mode));
    if (!b) continue;
    b.workouts += 1;
    b.durationSeconds += s.durationSeconds;
    b.volumeKg += s.volumeKg;
    b.sets += s.setCount;
  }
  return [...buckets.values()];
}

export type Totals = {
  workouts: number;
  durationSeconds: number;
  volumeKg: number;
  sets: number;
  /** Average workouts per week over the range (or since the first workout). */
  perWeek: number;
};

export function totals(summaries: readonly WorkoutSummaryRow[], range: DateRange): Totals {
  const sum = summaries.reduce(
    (acc, s) => ({
      workouts: acc.workouts + 1,
      durationSeconds: acc.durationSeconds + s.durationSeconds,
      volumeKg: acc.volumeKg + s.volumeKg,
      sets: acc.sets + s.setCount,
    }),
    { workouts: 0, durationSeconds: 0, volumeKg: 0, sets: 0 },
  );
  const start =
    range.from ??
    summaries.reduce<string | null>(
      (min, s) => (min === null || s.localDate < min ? s.localDate : min),
      null,
    );
  const days = start ? daysBetween(start, range.to) + 1 : 0;
  const weeks = Math.max(1, days / 7);
  return { ...sum, perWeek: sum.workouts === 0 ? 0 : sum.workouts / weeks };
}

/**
 * Streak in weeks with at least one workout. A strength routine has rest days, so a
 * daily streak would punish normal training. The current week does not break the
 * streak until it is over.
 */
export function weeklyStreak(
  workoutDates: readonly string[],
  today: Date = new Date(),
): { current: number; best: number } {
  const weeks = new Set(workoutDates.map((d) => toLocalDateKey(startOfWeek(fromLocalDateKey(d)))));
  if (weeks.size === 0) return { current: 0, best: 0 };

  const sorted = [...weeks].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const w of sorted) {
    run = prev !== null && daysBetween(prev, w) === 7 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = w;
  }

  const thisWeek = startOfWeek(today);
  let cursor = weeks.has(toLocalDateKey(thisWeek)) ? thisWeek : addDays(thisWeek, -7);
  let current = 0;
  while (weeks.has(toLocalDateKey(cursor))) {
    current++;
    cursor = addDays(cursor, -7);
  }
  return { current, best };
}
