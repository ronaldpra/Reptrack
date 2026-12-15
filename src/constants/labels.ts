import type { SplitType } from '@/types/models';
import type {
  Equipment,
  ExerciseType,
  ExperienceLevel,
  MuscleGroup,
  Sex,
  TrainingGoal,
} from '@/types/domain';

/** Spanish UI labels for persisted enum values. */

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: 'Pecho',
  back: 'Espalda',
  shoulders: 'Hombros',
  biceps: 'Bíceps',
  triceps: 'Tríceps',
  forearms: 'Antebrazos',
  quads: 'Cuádriceps',
  hamstrings: 'Isquiotibiales',
  glutes: 'Glúteos',
  calves: 'Gemelos',
  abs: 'Abdominales',
};

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: 'Barra',
  dumbbell: 'Mancuernas',
  machine: 'Máquina',
  cable: 'Polea',
  bodyweight: 'Peso corporal',
  kettlebell: 'Kettlebell',
  ez_bar: 'Barra Z',
  smith_machine: 'Multipower',
  band: 'Banda elástica',
  other: 'Otro',
};

export const EXERCISE_TYPE_LABELS: Record<ExerciseType, string> = {
  compound: 'Multiarticular',
  isolation: 'Aislamiento',
};

export const EXPERIENCE_LABELS: Record<ExperienceLevel, string> = {
  beginner: 'Principiante',
  intermediate: 'Intermedio',
  advanced: 'Avanzado',
};

export const GOAL_LABELS: Record<TrainingGoal, string> = {
  hypertrophy: 'Hipertrofia',
  strength: 'Fuerza',
  fat_loss: 'Pérdida de grasa',
  maintenance: 'Mantenimiento',
};

export const SEX_LABELS: Record<Sex, string> = {
  male: 'Hombre',
  female: 'Mujer',
  other: 'Otro',
};

export const WEEKDAY_SHORT_LABELS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;
export const WEEKDAY_LABELS = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const;

export const SPLIT_LABELS: Record<SplitType, string> = {
  push_pull_legs: 'Push Pull Legs',
  upper_lower: 'Torso / Pierna',
  full_body: 'Full Body',
  arnold: 'Arnold Split',
  custom: 'Personalizada',
};
