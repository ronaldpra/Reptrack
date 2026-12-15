import type { WeightUnit } from '@/types/domain';
import type { WorkoutSet } from '@/types/models';
import { formatNumber, kgToUnit, unitToKg } from '@/utils/units';
import { parseNumberInput, RULES } from '@/utils/validation';

import type { PreviousSet } from '@/repositories/workouts';

export type Suggestion = { weightKg: number | null; reps: number | null };

/**
 * Value shown greyed-out in an empty field; tapping ✓ on an empty set uses it.
 * Priority: same set of the last session → previous set of this session.
 * Reps are never invented from targets: if unknown, the user must type them.
 */
export function suggestionFor(
  index: number,
  currentSets: readonly WorkoutSet[],
  previous: readonly PreviousSet[] | undefined,
): Suggestion {
  const fromLast = previous?.[index] ?? previous?.[previous.length - 1];
  if (fromLast) return { weightKg: fromLast.weightKg, reps: fromLast.reps };
  for (let i = index - 1; i >= 0; i--) {
    const s = currentSets[i];
    if (s && s.weightKg !== null) return { weightKg: s.weightKg, reps: s.reps };
  }
  return { weightKg: null, reps: null };
}

export type SetDraft = { weight: string; reps: string; rir: string };

export type ResolvedSet =
  | { ok: true; weightKg: number; reps: number; rir: number | null }
  | { ok: false; field: 'weight' | 'reps' | 'rir'; error: string };

/** Typed text (user unit) + suggestion → values to store (kg). */
export function resolveSet(draft: SetDraft, suggestion: Suggestion, unit: WeightUnit): ResolvedSet {
  let weightKg: number;
  if (draft.weight.trim() === '') {
    if (suggestion.weightKg === null)
      return { ok: false, field: 'weight', error: 'Indica el peso' };
    weightKg = suggestion.weightKg;
  } else {
    const max = Math.floor(kgToUnit(RULES.weightKg.max, unit));
    const r = parseNumberInput(draft.weight, { min: 0, max });
    if (!r.ok) return { ok: false, field: 'weight', error: r.error };
    weightKg = unitToKg(r.value, unit);
  }

  let reps: number;
  if (draft.reps.trim() === '') {
    if (suggestion.reps === null)
      return { ok: false, field: 'reps', error: 'Indica las repeticiones' };
    reps = suggestion.reps;
  } else {
    const r = parseNumberInput(draft.reps, RULES.reps);
    if (!r.ok) return { ok: false, field: 'reps', error: r.error };
    reps = r.value;
  }
  if (reps === 0) return { ok: false, field: 'reps', error: 'Al menos 1 repetición' };

  let rir: number | null = null;
  if (draft.rir.trim() !== '') {
    const r = parseNumberInput(draft.rir, RULES.rir);
    if (!r.ok) return { ok: false, field: 'rir', error: r.error };
    rir = r.value;
  }

  // Round to 0.01 kg to avoid float noise from lb conversion.
  return { ok: true, weightKg: Math.round(weightKg * 100) / 100, reps, rir };
}

/** Stored kg → text for an input in the user's unit. */
export function weightToInput(kg: number | null, unit: WeightUnit): string {
  return kg === null ? '' : formatNumber(kgToUnit(kg, unit), 2);
}

/** "50 × 10" label of a previous set in the user's unit. */
export function formatPreviousSet(s: { weightKg: number; reps: number }, unit: WeightUnit): string {
  return `${formatNumber(kgToUnit(s.weightKg, unit), 1)} × ${s.reps}`;
}

type RestItem = { id: string; supersetGroup: string | null; restSeconds: number | null };

/**
 * Rest to start after completing a set of `workoutExerciseId`.
 * Inside a superset, rest only after the last exercise of the group (0 otherwise).
 */
export function restAfterSet(
  exercises: readonly RestItem[],
  workoutExerciseId: string,
  defaultRest: number,
): number {
  const idx = exercises.findIndex((e) => e.id === workoutExerciseId);
  const ex = exercises[idx];
  if (!ex) return defaultRest;
  const group = ex.supersetGroup;
  if (group !== null) {
    const next = exercises[idx + 1];
    if (next && next.supersetGroup === group) return 0;
    // Last of the group: use the longest rest configured in the group.
    const configured = exercises
      .filter((e) => e.supersetGroup === group)
      .map((e) => e.restSeconds)
      .filter((r): r is number => r !== null);
    return configured.length ? Math.max(...configured) : defaultRest;
  }
  return ex.restSeconds ?? defaultRest;
}

/** Keeps each valid field of a partially typed set (for draft persistence); invalid → null. */
export function parseDraftLoose(
  draft: SetDraft,
  unit: WeightUnit,
): { weightKg: number | null; reps: number | null; rir: number | null } {
  const w = parseNumberInput(draft.weight, {
    min: 0,
    max: Math.floor(kgToUnit(RULES.weightKg.max, unit)),
  });
  const r = parseNumberInput(draft.reps, RULES.reps);
  const i = parseNumberInput(draft.rir, RULES.rir);
  return {
    weightKg: w.ok ? Math.round(unitToKg(w.value, unit) * 100) / 100 : null,
    reps: r.ok ? r.value : null,
    rir: i.ok ? i.value : null,
  };
}
