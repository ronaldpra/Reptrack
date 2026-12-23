import { EXERCISE_CATALOG } from '@/database/seed/catalog';

import { ACHIEVEMENTS } from '../achievements';
import { rankIndex, rankProgress, setScore, thresholdsFor } from '../ranks';
import { replay, type ReplayWorkout } from '../replay';
import { EXERCISE_STANDARD, STANDARDS } from '../standards';
import { levelFromXp, xpToReach } from '../xp';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'id' }));

describe('standards', () => {
  it('only map catalogue exercises and use ascending thresholds', () => {
    const ids = new Set(EXERCISE_CATALOG.map((e) => e.id));
    for (const id of Object.keys(EXERCISE_STANDARD)) expect(ids.has(id)).toBe(true);
    for (const s of Object.values(STANDARDS)) {
      for (let i = 1; i < s.thresholds.length; i++) {
        expect(s.thresholds[i]).toBeGreaterThan(s.thresholds[i - 1] as number);
      }
    }
  });

  it('keeps achievement keys unique', () => {
    expect(new Set(ACHIEVEMENTS.map((a) => a.key)).size).toBe(ACHIEVEMENTS.length);
  });
});

describe('ranks', () => {
  it('scores strength relative to body weight and bodyweight-load including it', () => {
    // 100 kg × 5 → e1RM 116.7; at 80 kg BW → 1.46 ×BW
    expect(setScore('bench', { weightKg: 100, reps: 5 }, 80)).toBeCloseTo(1.458, 3);
    // Pull-up +10 kg × 1 at 80 kg → (90) / 80 = 1.125
    expect(setScore('pull_bw', { weightKg: 10, reps: 1 }, 80)).toBeCloseTo(1.125, 3);
    expect(setScore('bench', { weightKg: 100, reps: 5 }, null)).toBeNull();
    expect(setScore('reps', { weightKg: 0, reps: 22 }, null)).toBe(22);
  });

  it('maps scores to ranks with progress to the next', () => {
    const t = thresholdsFor('bench', null);
    expect(rankIndex(0.4, t)).toBe(0);
    expect(rankIndex(1.0, t)).toBe(3); // Oro
    const p = rankProgress(1.125, t);
    expect(p).toMatchObject({ rank: 'gold', next: 'platinum', nextThreshold: 1.25 });
    expect(p.progress).toBeCloseTo(0.5, 5);
    expect(rankProgress(3, t)).toMatchObject({ rank: 'elite', next: null, progress: 1 });
  });

  it('adjusts thresholds only when sex is female', () => {
    expect(thresholdsFor('bench', 'female')[0]).toBeCloseTo(0.35);
    expect(thresholdsFor('pull_bw', 'female')[1]).toBeCloseTo(1.07);
    expect(thresholdsFor('reps', 'female')).toEqual([10, 15, 20, 25, 35, 50]);
    expect(thresholdsFor('bench', 'other')[0]).toBe(0.5);
  });
});

describe('xp', () => {
  it('grows level cost linearly', () => {
    expect(xpToReach(1, 250)).toBe(0);
    expect(xpToReach(2, 250)).toBe(250);
    expect(xpToReach(3, 250)).toBe(750);
    expect(levelFromXp(800)).toMatchObject({ level: 3, current: 50, needed: 750 });
  });
});

describe('replay', () => {
  const workout = (
    id: string,
    localDate: string,
    sets: [string, number, number][],
    records: Record<string, number> = {},
  ): ReplayWorkout => ({
    id,
    localDate,
    sets: sets.map(([exerciseId, weightKg, reps], i) => ({
      id: `${id}-${i}`,
      exerciseId,
      weightKg,
      reps,
      setType: 'working',
    })),
    recordsByExercise: records,
  });

  const muscles = new Map([
    ['bench_press_barbell', 'chest' as const],
    ['triceps_pushdown', 'triceps' as const],
  ]);

  it('derives ranks, history, XP and unlocks deterministically', () => {
    const result = replay({
      workouts: [
        workout('w1', '2026-11-02', [
          ['bench_press_barbell', 60, 8],
          ['triceps_pushdown', 30, 12],
        ]),
        workout(
          'w2',
          '2026-11-09',
          [
            ['bench_press_barbell', 80, 5],
            ['triceps_pushdown', 35, 12],
          ],
          {
            bench_press_barbell: 2,
            triceps_pushdown: 1,
          },
        ),
      ],
      primaryMuscles: muscles,
      bodyWeights: [{ localDate: '2026-11-01', weightKg: 80 }],
      sex: null,
    });

    const bench = result.exercises.get('bench_press_barbell')!;
    // 60×8 → 76/80 = 0.95 (Plata); 80×5 → 93.3/80 = 1.17 (Oro)
    expect(bench.history.map((h) => [h.rank, h.localDate])).toEqual([
      ['iron', '2026-11-02'],
      ['silver', '2026-11-02'],
      ['gold', '2026-11-09'],
    ]);
    expect(bench.xp).toBe(2 * 10 + 2 * 50);

    // Personal standard: 35×12 vs baseline 30×12 → +16.7 % → Plata (≥10 %)
    const pushdown = result.exercises.get('triceps_pushdown')!;
    expect(pushdown.standard).toBe('personal');
    expect(pushdown.score).toBeCloseTo(35 / 30 - 1, 5);
    expect(pushdown.progress.rank).toBe('silver');

    expect(result.totals).toMatchObject({ workouts: 2, sets: 4, records: 3, bestStreakWeeks: 2 });
    expect(result.account.xp).toBe(2 * 50 + 4 * 10 + 3 * 100);
    const keys = result.unlocks.map((u) => u.key);
    expect(keys).toEqual(
      expect.arrayContaining(['first_workout', 'first_record', 'rank_silver', 'rank_gold']),
    );
    expect(result.unlocks.find((u) => u.key === 'rank_gold')?.localDate).toBe('2026-11-09');
  });

  it('flags ratio standards without body weight instead of guessing', () => {
    const result = replay({
      workouts: [workout('w1', '2026-11-02', [['bench_press_barbell', 60, 8]])],
      primaryMuscles: muscles,
      bodyWeights: [],
      sex: null,
    });
    const bench = result.exercises.get('bench_press_barbell')!;
    expect(bench).toMatchObject({ score: null, needsBodyWeight: true });
    expect(bench.progress.rank).toBe('iron');
  });
});
