import type { ExerciseType, ExperienceLevel, TrainingGoal } from '@/types/domain';
import { RULES } from '@/utils/validation';

import type { ExerciseTargets } from '@/repositories/routines';

/**
 * Starting targets for a new routine exercise. Conventional ranges, not prescriptions:
 * the user can change every value.
 */
export function defaultTargets(
  type: ExerciseType,
  goal: TrainingGoal | null | undefined,
  experience: ExperienceLevel | null | undefined,
): ExerciseTargets {
  const rir = experience === 'beginner' ? 3 : 2;
  if (goal === 'strength') {
    return type === 'compound'
      ? { targetSets: 4, repMin: 3, repMax: 6, restSeconds: 180, targetRir: rir }
      : { targetSets: 3, repMin: 8, repMax: 12, restSeconds: 90, targetRir: rir };
  }
  return type === 'compound'
    ? { targetSets: 3, repMin: 6, repMax: 10, restSeconds: 150, targetRir: rir }
    : { targetSets: 3, repMin: 10, repMax: 15, restSeconds: 90, targetRir: Math.max(1, rir - 1) };
}

export type TargetErrors = Partial<Record<keyof ExerciseTargets, string>>;

function inRange(v: number, r: { min: number; max: number }): boolean {
  return Number.isInteger(v) && v >= r.min && v <= r.max;
}

export function validateTargets(t: ExerciseTargets): TargetErrors {
  const errors: TargetErrors = {};
  if (!inRange(t.targetSets, RULES.sets)) errors.targetSets = 'Entre 1 y 20 series';
  if (!inRange(t.repMin, { min: 1, max: 200 })) errors.repMin = 'Mínimo no válido';
  if (!inRange(t.repMax, { min: 1, max: 200 })) errors.repMax = 'Máximo no válido';
  else if (t.repMax < t.repMin) errors.repMax = 'El máximo debe ser ≥ mínimo';
  if (!inRange(t.restSeconds, RULES.restSeconds)) errors.restSeconds = 'Entre 0 y 30 min';
  if (t.targetRir !== null && !inRange(t.targetRir, RULES.rir)) errors.targetRir = 'Entre 0 y 10';
  return errors;
}

/** "3 × 8–12 · RIR 2". */
export function formatTargets(
  t: Pick<ExerciseTargets, 'targetSets' | 'repMin' | 'repMax' | 'targetRir'>,
): string {
  const reps = t.repMin === t.repMax ? `${t.repMin}` : `${t.repMin}–${t.repMax}`;
  const rir = t.targetRir === null ? '' : ` · RIR ${t.targetRir}`;
  return `${t.targetSets} × ${reps}${rir}`;
}

/** 90 → "1:30", 120 → "2 min". */
export function formatRest(seconds: number): string {
  if (seconds === 0) return 'Sin descanso';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s} s`;
  return s === 0 ? `${m} min` : `${m}:${String(s).padStart(2, '0')}`;
}
