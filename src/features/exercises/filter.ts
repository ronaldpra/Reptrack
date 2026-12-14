import { EQUIPMENT_LABELS, MUSCLE_LABELS } from '@/constants/labels';
import type { Equipment, MuscleGroup } from '@/types/domain';
import type { Exercise } from '@/types/models';

/** Lowercase, accent-free text so "biceps" matches "Bíceps" and "polea" matches "Polea". */
/** Combining diacritical marks (U+0300–U+036F) left after NFD decomposition. */
const DIACRITICS = new RegExp('[\u0300-\u036f]', 'g');

export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(DIACRITICS, '').toLowerCase().trim();
}

export type ExerciseFilters = {
  query: string;
  muscle: MuscleGroup | null;
  equipment: Equipment | null;
  /** Also match exercises where the muscle is only secondary. */
  includeSecondary?: boolean;
};

function haystack(ex: Exercise): string {
  return normalizeText(
    [
      ex.name,
      ex.altName ?? '',
      MUSCLE_LABELS[ex.primaryMuscle],
      EQUIPMENT_LABELS[ex.equipment],
    ].join(' '),
  );
}

/** 0 = best. Name prefix beats word prefix beats substring/other fields. */
function score(ex: Exercise, query: string): number {
  const name = normalizeText(ex.name);
  if (name.startsWith(query)) return 0;
  if (name.split(/\s+/).some((w) => w.startsWith(query))) return 1;
  if (name.includes(query)) return 2;
  return 3;
}

/**
 * Multi-word search: every token must appear in name, alt name, muscle or equipment.
 * Keeps the input order (alphabetical) within the same score.
 */
export function filterExercises(list: readonly Exercise[], filters: ExerciseFilters): Exercise[] {
  const query = normalizeText(filters.query);
  const tokens = query.split(/\s+/).filter(Boolean);

  const matched = list.filter((ex) => {
    if (filters.muscle) {
      const hit =
        ex.primaryMuscle === filters.muscle ||
        (filters.includeSecondary === true && ex.secondaryMuscles.includes(filters.muscle));
      if (!hit) return false;
    }
    if (filters.equipment && ex.equipment !== filters.equipment) return false;
    if (tokens.length === 0) return true;
    const text = haystack(ex);
    return tokens.every((t) => text.includes(t));
  });

  if (tokens.length === 0) return matched;
  return matched
    .map((ex, index) => ({ ex, index, s: score(ex, query) }))
    .sort((a, b) => a.s - b.s || a.index - b.index)
    .map((m) => m.ex);
}
