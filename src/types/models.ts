import type {
  Equipment,
  ExerciseType,
  ExperienceLevel,
  MuscleGroup,
  Sex,
  TrainingGoal,
  Weekday,
} from './domain';

/**
 * App-level models (camelCase). Repositories map SQLite rows (snake_case) to these.
 * Units: kg and cm. Instants: ISO UTC strings. Days: local `YYYY-MM-DD`.
 */

export type UserProfile = {
  name: string;
  age: number | null;
  heightCm: number | null;
  sex: Sex | null;
  experience: ExperienceLevel;
  goal: TrainingGoal;
  trainingDays: Weekday[];
  equipment: Equipment[];
  /** Latest recorded body weight (from body_measurements). */
  bodyWeightKg: number | null;
  createdAt: string;
  updatedAt: string;
};

export type BodyMeasurement = {
  id: string;
  localDate: string;
  bodyWeightKg: number | null;
  armCm: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  thighCm: number | null;
  calfCm: number | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MeasurementField = Exclude<
  keyof BodyMeasurement,
  'id' | 'localDate' | 'notes' | 'createdAt' | 'updatedAt'
>;

export type Exercise = {
  id: string;
  name: string;
  altName: string | null;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  exerciseType: ExerciseType;
  description: string | null;
  /** One step per line. */
  instructions: string | null;
  tips: string | null;
  commonMistakes: string | null;
  imageUri: string | null;
  isCustom: boolean;
  createdAt: string;
  updatedAt: string;
};

export const SPLIT_TYPES = [
  'push_pull_legs',
  'upper_lower',
  'full_body',
  'arnold',
  'custom',
] as const;
export type SplitType = (typeof SPLIT_TYPES)[number];

export type Routine = {
  id: string;
  name: string;
  description: string | null;
  splitType: SplitType;
  isActive: boolean;
  position: number;
  createdAt: string;
  updatedAt: string;
};

export type RoutineDay = {
  id: string;
  routineId: string;
  name: string;
  position: number;
  weekday: Weekday | null;
  notes: string | null;
};

export type RoutineExercise = {
  id: string;
  routineDayId: string;
  exerciseId: string;
  position: number;
  targetSets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  targetRir: number | null;
  supersetGroup: string | null;
  notes: string | null;
};

export type WorkoutStatus = 'in_progress' | 'completed';

export type Workout = {
  id: string;
  routineId: string | null;
  routineDayId: string | null;
  name: string;
  status: WorkoutStatus;
  startedAt: string;
  endedAt: string | null;
  localDate: string;
  pausedAt: string | null;
  pausedSeconds: number;
  durationSeconds: number | null;
  notes: string | null;
  isDemo: boolean;
};

export type WorkoutExercise = {
  id: string;
  workoutId: string;
  exerciseId: string;
  routineExerciseId: string | null;
  position: number;
  supersetGroup: string | null;
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  restSeconds: number | null;
  notes: string | null;
};

export const SET_TYPES = ['warmup', 'working', 'dropset', 'failure'] as const;
export type SetType = (typeof SET_TYPES)[number];

export type WorkoutSet = {
  id: string;
  workoutExerciseId: string;
  position: number;
  setType: SetType;
  weightKg: number | null;
  reps: number | null;
  rir: number | null;
  isCompleted: boolean;
  completedAt: string | null;
};

export const PHOTO_POSES = ['front', 'side', 'back', 'other'] as const;
export type PhotoPose = (typeof PHOTO_POSES)[number];

export type ProgressPhoto = {
  id: string;
  localDate: string;
  filePath: string;
  pose: PhotoPose;
  notes: string | null;
  createdAt: string;
};

export const RECORD_TYPES = ['max_weight', 'max_reps', 'max_set_volume', 'max_e1rm'] as const;
export type RecordType = (typeof RECORD_TYPES)[number];

export type PersonalRecord = {
  id: string;
  exerciseId: string;
  workoutSetId: string;
  recordType: RecordType;
  value: number;
  localDate: string;
  achievedAt: string;
};
