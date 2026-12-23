import {
  classifyTrend,
  incrementFor,
  recommend,
  roundToStep,
  type HistorySession,
  type HistorySet,
} from '../engine';

const s = (weightKg: number, reps: number, rir: number | null = 2): HistorySet => ({
  weightKg,
  reps,
  rir,
  setType: 'working',
});

let n = 0;
const session = (
  sets: HistorySet[],
  date = `2026-12-${String(++n).padStart(2, '0')}`,
): HistorySession => ({
  workoutId: `w${n}`,
  localDate: date,
  repMin: 8,
  repMax: 12,
  targetRir: 2,
  sets,
});

const TARGETS = { repMin: 8, repMax: 12, targetRir: 2 };

describe('recommend (double progression)', () => {
  it('asks for a starting weight without history', () => {
    expect(recommend([], TARGETS, 2.5)).toMatchObject({ action: 'no_data', weightKg: null });
  });

  it('increases the load when every set hits the top of the range at the target RIR', () => {
    const r = recommend([session([s(50, 12), s(50, 12), s(50, 12, 1)])], TARGETS, 2.5);
    expect(r).toMatchObject({ action: 'increase', weightKg: 52.5, deltaKg: 2.5, repGoal: '8–12' });
  });

  it('holds when the top was reached but too close to failure', () => {
    const r = recommend([session([s(50, 12, 0), s(50, 12, 0)])], TARGETS, 2.5);
    expect(r).toMatchObject({ action: 'hold', weightKg: 50 });
  });

  it('builds reps inside the range', () => {
    const r = recommend([session([s(50, 10), s(50, 9), s(50, 8)])], TARGETS, 2.5);
    expect(r).toMatchObject({ action: 'build_reps', weightKg: 50, repGoal: '≥ 9' });
  });

  it('holds the load when a set falls below the minimum', () => {
    const r = recommend([session([s(50, 9), s(50, 7)])], TARGETS, 2.5);
    expect(r).toMatchObject({ action: 'hold', weightKg: 50, deltaKg: 0 });
  });

  it('judges the heaviest working sets and ignores warm-ups and missing RIR', () => {
    const r = recommend(
      [
        session([
          { weightKg: 20, reps: 15, rir: null, setType: 'warmup' },
          s(60, 12, null),
          s(60, 12, null),
          s(40, 6),
        ]),
      ],
      TARGETS,
      2.5,
    );
    expect(r).toMatchObject({ action: 'increase', weightKg: 62.5 });
  });

  it('uses the routine targets over the snapshot in history', () => {
    const r = recommend(
      [session([s(50, 10), s(50, 10)])],
      { repMin: 6, repMax: 10, targetRir: 2 },
      2.5,
    );
    expect(r.action).toBe('increase');
  });

  it('suggests adding load for bodyweight exercises at the top', () => {
    const r = recommend([session([s(0, 12), s(0, 13)])], TARGETS, 2.5);
    expect(r).toMatchObject({ action: 'increase', weightKg: 2.5 });
  });
});

describe('trend', () => {
  it('needs two sessions', () => {
    expect(classifyTrend([session([s(50, 10)])]).status).toBe('insufficient');
  });

  it('detects progress, stability and repeated decline', () => {
    expect(classifyTrend([session([s(50, 10)]), session([s(52.5, 10)])]).status).toBe(
      'progressing',
    );
    expect(classifyTrend([session([s(50, 10)]), session([s(50, 10)])]).status).toBe('stable');
    expect(
      classifyTrend([session([s(60, 10)]), session([s(57.5, 9)]), session([s(55, 8)])]).status,
    ).toBe('stagnation');
    // A single bad day is not stagnation.
    expect(
      classifyTrend([session([s(60, 10)]), session([s(60, 10)]), session([s(55, 8)])]).status,
    ).toBe('stable');
  });
});

describe('increments', () => {
  it('halves the step for isolation and dumbbells', () => {
    expect(incrementFor(2.5, 'compound', 'barbell')).toBe(2.5);
    expect(incrementFor(2.5, 'isolation', 'cable')).toBe(1.25);
    expect(incrementFor(2.5, 'compound', 'dumbbell')).toBe(1.25);
    expect(incrementFor(1, 'isolation', 'machine')).toBe(1);
  });

  it('rounds to the plate step', () => {
    expect(roundToStep(51.3, 1.25)).toBe(51.25);
    expect(roundToStep(52.5, 1.25)).toBe(52.5);
  });
});
