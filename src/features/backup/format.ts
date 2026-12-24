/**
 * Backup file format (JSON). Rows are stored as raw SQLite rows (snake_case) so the
 * format maps 1:1 to the schema. Derived tables (ranks, achievements) are not exported:
 * they are recomputed after import.
 */

export const BACKUP_APP = 'RepTrack';
export const BACKUP_FORMAT = 1;

/** Tables in insertion order (parents before children) with their allowed columns. */
export const BACKUP_TABLES = {
  user_profile: [
    'id',
    'name',
    'age',
    'height_cm',
    'sex',
    'experience',
    'goal',
    'created_at',
    'updated_at',
  ],
  profile_training_days: ['weekday'],
  profile_equipment: ['equipment'],
  exercises: [
    'id',
    'name',
    'alt_name',
    'primary_muscle',
    'equipment',
    'exercise_type',
    'description',
    'instructions',
    'tips',
    'common_mistakes',
    'image_uri',
    'is_custom',
    'deleted_at',
    'created_at',
    'updated_at',
  ],
  exercise_secondary_muscles: ['exercise_id', 'muscle'],
  routines: [
    'id',
    'name',
    'description',
    'split_type',
    'is_active',
    'position',
    'created_at',
    'updated_at',
  ],
  routine_days: [
    'id',
    'routine_id',
    'name',
    'position',
    'weekday',
    'notes',
    'created_at',
    'updated_at',
  ],
  routine_exercises: [
    'id',
    'routine_day_id',
    'exercise_id',
    'position',
    'target_sets',
    'rep_min',
    'rep_max',
    'rest_seconds',
    'target_rir',
    'superset_group',
    'notes',
    'created_at',
    'updated_at',
  ],
  workouts: [
    'id',
    'routine_id',
    'routine_day_id',
    'name',
    'status',
    'started_at',
    'ended_at',
    'local_date',
    'paused_at',
    'paused_seconds',
    'duration_seconds',
    'notes',
    'is_demo',
    'created_at',
    'updated_at',
  ],
  workout_exercises: [
    'id',
    'workout_id',
    'exercise_id',
    'routine_exercise_id',
    'position',
    'superset_group',
    'rep_min',
    'rep_max',
    'target_rir',
    'rest_seconds',
    'notes',
    'created_at',
    'updated_at',
  ],
  workout_sets: [
    'id',
    'workout_exercise_id',
    'position',
    'set_type',
    'weight_kg',
    'reps',
    'rir',
    'is_completed',
    'completed_at',
    'created_at',
    'updated_at',
  ],
  body_measurements: [
    'id',
    'local_date',
    'body_weight_kg',
    'arm_cm',
    'chest_cm',
    'waist_cm',
    'hips_cm',
    'thigh_cm',
    'calf_cm',
    'notes',
    'created_at',
    'updated_at',
  ],
  progress_photos: ['id', 'local_date', 'file_path', 'pose', 'notes', 'created_at'],
  personal_records: [
    'id',
    'exercise_id',
    'workout_set_id',
    'record_type',
    'value',
    'local_date',
    'achieved_at',
  ],
} as const;

export type BackupTable = keyof typeof BACKUP_TABLES;
export const TABLE_ORDER = Object.keys(BACKUP_TABLES) as BackupTable[];

export type Row = Record<string, string | number | null>;
/** Photos may carry the image itself (base64) when exported with photos. */
export type PhotoRow = Row & { image_base64?: string | null };

export type BackupData = { [K in BackupTable]: Row[] } & {
  progress_photos: PhotoRow[];
  preferences: Record<string, unknown> | null;
};

export type BackupFile = {
  app: typeof BACKUP_APP;
  format: typeof BACKUP_FORMAT;
  schemaVersion: number;
  exportedAt: string;
  /** SHA-256 (hex) of JSON.stringify(data). Detects truncated or edited files. */
  checksum: string;
  data: BackupData;
};

export const TABLE_LABELS: Record<BackupTable, string> = {
  user_profile: 'Perfil',
  profile_training_days: 'Días de entrenamiento',
  profile_equipment: 'Equipamiento',
  exercises: 'Ejercicios propios',
  exercise_secondary_muscles: 'Músculos secundarios',
  routines: 'Rutinas',
  routine_days: 'Días de rutina',
  routine_exercises: 'Ejercicios de rutina',
  workouts: 'Entrenamientos',
  workout_exercises: 'Ejercicios registrados',
  workout_sets: 'Series',
  body_measurements: 'Medidas corporales',
  progress_photos: 'Fotos',
  personal_records: 'Récords',
};

export type Hasher = (text: string) => Promise<string>;
