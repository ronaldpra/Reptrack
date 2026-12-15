import type { RecordType, SetType } from '@/types/models';

import { estimateOneRepMax, isWorkingSet, setVolume } from './metrics';

export type RecordCandidateSet = {
  id: string;
  exerciseId: string;
  weightKg: number;
  reps: number;
  setType: SetType;
};

export type Bests = Partial<Record<RecordType, number>>;

export type NewRecord = {
  exerciseId: string;
  workoutSetId: string;
  recordType: RecordType;
  value: number;
  previous: number | null;
};

function metric(type: RecordType, s: RecordCandidateSet): number | null {
  switch (type) {
    case 'max_weight':
      return s.weightKg > 0 ? s.weightKg : null;
    case 'max_reps':
      // Only meaningful without added load; otherwise light high-rep sets would "beat" heavy ones.
      return s.weightKg === 0 && s.reps > 0 ? s.reps : null;
    case 'max_set_volume':
      return s.weightKg > 0 ? setVolume(s) : null;
    case 'max_e1rm':
      return estimateOneRepMax(s.weightKg, s.reps);
  }
}

const TYPES: RecordType[] = ['max_weight', 'max_reps', 'max_set_volume', 'max_e1rm'];
/** Ignore float noise so 100 vs 100.0000001 is not a "record". */
const EPSILON = 1e-6;

/**
 * Compares a session's working sets with the best values from earlier history.
 * At most one record per exercise and type (the best set of the session).
 * An exercise with no history gets no records: a first session is a baseline, not a PR.
 */
export function detectRecords(
  sets: readonly RecordCandidateSet[],
  previousBests: ReadonlyMap<string, Bests>,
): NewRecord[] {
  const byExercise = new Map<string, RecordCandidateSet[]>();
  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    const list = byExercise.get(s.exerciseId) ?? [];
    list.push(s);
    byExercise.set(s.exerciseId, list);
  }

  const records: NewRecord[] = [];
  for (const [exerciseId, list] of byExercise) {
    const prev = previousBests.get(exerciseId);
    if (!prev) continue;
    for (const type of TYPES) {
      let best: { set: RecordCandidateSet; value: number } | null = null;
      for (const s of list) {
        const v = metric(type, s);
        if (v !== null && (!best || v > best.value + EPSILON)) best = { set: s, value: v };
      }
      if (!best) continue;
      const previous = prev[type] ?? null;
      if (previous === null || best.value > previous + EPSILON) {
        records.push({
          exerciseId,
          workoutSetId: best.set.id,
          recordType: type,
          value: best.value,
          previous,
        });
      }
    }
  }
  return records;
}

export const RECORD_LABELS: Record<RecordType, string> = {
  max_weight: 'Peso máximo',
  max_reps: 'Más repeticiones (sin lastre)',
  max_set_volume: 'Mayor volumen en una serie',
  max_e1rm: '1RM estimado',
};

/** Best value per record type over a set history (same rules as `detectRecords`). */
export function bestsFromSets(sets: readonly RecordCandidateSet[]): Map<string, Bests> {
  const result = new Map<string, Bests>();
  for (const s of sets) {
    if (!isWorkingSet(s)) continue;
    const bests = result.get(s.exerciseId) ?? {};
    for (const type of TYPES) {
      const v = metric(type, s);
      const current = bests[type];
      if (v !== null && (current === undefined || v > current)) bests[type] = v;
    }
    result.set(s.exerciseId, bests);
  }
  return result;
}
