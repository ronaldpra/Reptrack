import type { Equipment, ExerciseType, MuscleGroup } from '@/types/domain';

/**
 * Built-in exercise definition.
 * `id` is permanent: workouts reference it. Never rename or reuse an id;
 * to retire an exercise keep it in the catalogue.
 */
export type CatalogExercise = {
  id: string;
  name: string;
  /** Common alternative name (usually the English gym name). */
  alt?: string;
  primary: MuscleGroup;
  secondary: MuscleGroup[];
  equipment: Equipment;
  type: ExerciseType;
  description: string;
  steps: string[];
  tips: string[];
  mistakes: string[];
};
