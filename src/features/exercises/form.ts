import type { ExerciseInput } from '@/repositories/exercises';
import type { Equipment, ExerciseType, MuscleGroup } from '@/types/domain';
import type { Exercise } from '@/types/models';

export type ExerciseDraft = {
  name: string;
  altName: string;
  primaryMuscle: MuscleGroup | null;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment | null;
  exerciseType: ExerciseType | null;
  description: string;
  instructions: string;
  tips: string;
  commonMistakes: string;
  /** Relative path inside app storage. */
  imageUri: string | null;
};

export type ExerciseDraftErrors = Partial<Record<keyof ExerciseDraft, string>>;

export const EMPTY_EXERCISE_DRAFT: ExerciseDraft = {
  name: '',
  altName: '',
  primaryMuscle: null,
  secondaryMuscles: [],
  equipment: null,
  exerciseType: null,
  description: '',
  instructions: '',
  tips: '',
  commonMistakes: '',
  imageUri: null,
};

export const NAME_MAX = 60;

export function draftFromExercise(ex: Exercise): ExerciseDraft {
  return {
    name: ex.name,
    altName: ex.altName ?? '',
    primaryMuscle: ex.primaryMuscle,
    secondaryMuscles: ex.secondaryMuscles,
    equipment: ex.equipment,
    exerciseType: ex.exerciseType,
    description: ex.description ?? '',
    instructions: ex.instructions ?? '',
    tips: ex.tips ?? '',
    commonMistakes: ex.commonMistakes ?? '',
    imageUri: ex.imageUri,
  };
}

export function validateExerciseDraft(draft: ExerciseDraft): ExerciseDraftErrors {
  const errors: ExerciseDraftErrors = {};
  const name = draft.name.trim();
  if (!name) errors.name = 'Escribe un nombre';
  else if (name.length > NAME_MAX) errors.name = `Máximo ${NAME_MAX} caracteres`;
  if (!draft.primaryMuscle) errors.primaryMuscle = 'Elige el músculo principal';
  if (!draft.equipment) errors.equipment = 'Elige el equipamiento';
  if (!draft.exerciseType) errors.exerciseType = 'Elige el tipo';
  return errors;
}

/** Trims text, turns empty strings into null and normalizes multi-line lists. */
function cleanText(text: string): string | null {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return lines.length ? lines.join('\n') : null;
}

export function exerciseDraftToInput(draft: ExerciseDraft): ExerciseInput {
  if (
    Object.keys(validateExerciseDraft(draft)).length > 0 ||
    !draft.primaryMuscle ||
    !draft.equipment ||
    !draft.exerciseType
  ) {
    throw new Error('Ejercicio incompleto');
  }
  return {
    name: draft.name.trim(),
    altName: cleanText(draft.altName),
    primaryMuscle: draft.primaryMuscle,
    secondaryMuscles: draft.secondaryMuscles.filter((m) => m !== draft.primaryMuscle),
    equipment: draft.equipment,
    exerciseType: draft.exerciseType,
    description: cleanText(draft.description),
    instructions: cleanText(draft.instructions),
    tips: cleanText(draft.tips),
    commonMistakes: cleanText(draft.commonMistakes),
    imageUri: draft.imageUri,
  };
}
