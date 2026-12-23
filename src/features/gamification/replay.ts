import type { MuscleGroup, Sex } from '@/types/domain';
import type { SetType } from '@/types/models';
import { daysBetween, fromLocalDateKey, startOfWeek, toLocalDateKey } from '@/utils/dates';

import { ACHIEVEMENTS, type AchievementTotals } from './achievements';
import { rankIndex, rankProgress, setScore, thresholdsFor, type RankProgress } from './ranks';
import { RANKS, STANDARDS, standardFor, type RankKey, type StandardKey } from './standards';
import { levelFromXp, XP, type LevelInfo } from './xp';

export type ReplaySet = {
  id: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  setType: SetType;
};

export type ReplayWorkout = {
  id: string;
  localDate: string;
  sets: ReplaySet[];
  /** Records stored for this workout, per exercise id. */
  recordsByExercise: Record<string, number>;
};

export type ReplayInput = {
  /** Completed workouts, oldest first. */
  workouts: readonly ReplayWorkout[];
  primaryMuscles: ReadonlyMap<string, MuscleGroup>;
  /** Body weight log, oldest first. */
  bodyWeights: readonly { localDate: string; weightKg: number }[];
  sex: Sex | null;
};

export type RankEvent = { rank: RankKey; localDate: string; workoutId: string };

export type ExerciseRankState = {
  exerciseId: string;
  standard: StandardKey;
  /** Best score (×BW, reps, or improvement ratio for `personal`). Null = not rankable yet. */
  score: number | null;
  /** Personal standard: best score of the first session. */
  baseline: number | null;
  progress: RankProgress;
  thresholds: number[];
  xp: number;
  level: LevelInfo;
  history: RankEvent[];
  /** Ratio-based standard but no body weight logged: ranked as Hierro until there is one. */
  needsBodyWeight: boolean;
};

export type Unlock = { key: string; localDate: string; workoutId: string };

export type ReplayResult = {
  exercises: Map<string, ExerciseRankState>;
  account: LevelInfo;
  totals: AchievementTotals;
  unlocks: Unlock[];
};

/** Latest body weight on or before the date; the first measurement for earlier dates. */
function bodyWeightAt(log: ReplayInput['bodyWeights'], date: string): number | null {
  let value: number | null = log[0]?.weightKg ?? null;
  for (const m of log) {
    if (m.localDate > date) break;
    value = m.weightKg;
  }
  return value;
}

/**
 * Replays the whole history in order to derive ranks, XP, rank history and achievement
 * unlock dates. Deterministic: the same history always yields the same result.
 */
export function replay(input: ReplayInput): ReplayResult {
  const exercises = new Map<string, ExerciseRankState>();
  const rawBest = new Map<string, number>();
  const unlocked = new Map<string, Unlock>();
  const musclesTrained = new Set<MuscleGroup>();
  const distinct = new Set<string>();
  let accountXp = 0;
  let lastWeek: string | null = null;
  let run = 0;
  const totals: AchievementTotals = {
    workouts: 0,
    sets: 0,
    volumeKg: 0,
    records: 0,
    bestStreakWeeks: 0,
    distinctExercises: 0,
    musclesTrained: 0,
    maxRankIndex: 0,
  };

  for (const w of input.workouts) {
    const bw = bodyWeightAt(input.bodyWeights, w.localDate);
    const working = w.sets.filter((s) => s.setType !== 'warmup' && s.reps > 0);

    // ── Account totals & XP ──
    totals.workouts++;
    totals.sets += working.length;
    totals.volumeKg += working.reduce((v, s) => v + s.weightKg * s.reps, 0);
    const workoutRecords = Object.values(w.recordsByExercise).reduce((a, b) => a + b, 0);
    totals.records += workoutRecords;
    accountXp += XP.workout + working.length * XP.set + workoutRecords * XP.record;

    const week = toLocalDateKey(startOfWeek(fromLocalDateKey(w.localDate)));
    if (week !== lastWeek) {
      run = lastWeek !== null && daysBetween(lastWeek, week) === 7 ? run + 1 : 1;
      lastWeek = week;
    }
    totals.bestStreakWeeks = Math.max(totals.bestStreakWeeks, run);

    // ── Per exercise ──
    const byExercise = new Map<string, ReplaySet[]>();
    for (const s of working) {
      const list = byExercise.get(s.exerciseId) ?? [];
      list.push(s);
      byExercise.set(s.exerciseId, list);
    }

    for (const [exerciseId, sets] of byExercise) {
      distinct.add(exerciseId);
      const muscle = input.primaryMuscles.get(exerciseId);
      if (muscle) musclesTrained.add(muscle);

      const standard = standardFor(exerciseId);
      const kind = STANDARDS[standard].kind;
      const thresholds = thresholdsFor(standard, input.sex);
      let state = exercises.get(exerciseId);
      if (!state) {
        state = {
          exerciseId,
          standard,
          score: null,
          baseline: null,
          progress: rankProgress(0, thresholds),
          thresholds,
          xp: 0,
          level: levelFromXp(0, 100),
          history: [{ rank: 'iron', localDate: w.localDate, workoutId: w.id }],
          needsBodyWeight: false,
        };
        exercises.set(exerciseId, state);
      }
      state.xp += sets.length * XP.set + (w.recordsByExercise[exerciseId] ?? 0) * XP.exerciseRecord;
      state.level = levelFromXp(state.xp, 100);

      const best = sets.reduce<number | null>((m, s) => {
        const v = setScore(standard, s, bw);
        return v === null ? m : m === null ? v : Math.max(m, v);
      }, null);
      if (best === null) {
        state.needsBodyWeight =
          kind === 'strength' || kind === 'bodyweightLoad' ? bw === null : false;
        continue;
      }
      state.needsBodyWeight = false;

      const prevRaw = rawBest.get(exerciseId);
      const raw = prevRaw === undefined ? best : Math.max(prevRaw, best);
      rawBest.set(exerciseId, raw);
      if (kind === 'personal') {
        if (state.baseline === null) state.baseline = best;
        state.score = state.baseline > 0 ? raw / state.baseline - 1 : 0;
      } else {
        state.score = raw;
      }

      const before = state.progress.index;
      state.progress = rankProgress(state.score, thresholds);
      if (state.progress.index > before) {
        state.history.push({
          rank: RANKS[state.progress.index] as RankKey,
          localDate: w.localDate,
          workoutId: w.id,
        });
      }
      totals.maxRankIndex = Math.max(totals.maxRankIndex, rankIndex(state.score, thresholds));
    }

    totals.distinctExercises = distinct.size;
    totals.musclesTrained = musclesTrained.size;

    for (const a of ACHIEVEMENTS) {
      if (!unlocked.has(a.key) && totals[a.metric] >= a.target) {
        unlocked.set(a.key, { key: a.key, localDate: w.localDate, workoutId: w.id });
      }
    }
  }

  return {
    exercises,
    account: levelFromXp(accountXp, 250),
    totals,
    unlocks: [...unlocked.values()],
  };
}
