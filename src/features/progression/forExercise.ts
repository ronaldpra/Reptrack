import type { Equipment, ExerciseType } from '@/types/domain';

import {
  incrementFor,
  recommend,
  type HistorySession,
  type Recommendation,
  type Targets,
} from './engine';

/** Recommendation for one exercise, applying the per-equipment increment rule. */
export function recommendationFor(
  history: readonly HistorySession[],
  targets: Partial<Targets> | null,
  exercise: { exerciseType: ExerciseType; equipment: Equipment },
  baseIncrementKg: number,
): Recommendation {
  return recommend(
    history,
    targets,
    incrementFor(baseIncrementKg, exercise.exerciseType, exercise.equipment),
  );
}

/** Session targets have nullable fields; drop the nulls so the engine can fall back. */
export function targetsFromSnapshot(s: {
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
}): Partial<Targets> | null {
  if (s.repMin === null || s.repMax === null) return null;
  return { repMin: s.repMin, repMax: s.repMax, targetRir: s.targetRir };
}
