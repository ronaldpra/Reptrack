/**
 * v1 — initial schema.
 *
 * Conventions:
 * - Primary keys: TEXT UUIDs (built-in catalogue exercises use stable readable ids).
 * - Instants: ISO-8601 UTC TEXT (`*_at`). Calendar days: local `YYYY-MM-DD` TEXT (`local_date`).
 * - Weights in kg, lengths in cm. Booleans as INTEGER 0/1.
 * - Enum columns are guarded by CHECK constraints mirroring `src/types/domain.ts`.
 */

const MUSCLES = `('chest','back','shoulders','biceps','triceps','forearms','quads','hamstrings','glutes','calves','abs')`;
const EQUIPMENT = `('barbell','dumbbell','machine','cable','bodyweight','kettlebell','ez_bar','smith_machine','band','other')`;

export const migration0001 = `
-- ───────────── Profile ─────────────
CREATE TABLE user_profile (
  id              INTEGER PRIMARY KEY CHECK (id = 1),
  name            TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  age             INTEGER CHECK (age BETWEEN 10 AND 100),
  height_cm       REAL    CHECK (height_cm BETWEEN 100 AND 250),
  sex             TEXT    CHECK (sex IN ('male','female','other')),
  experience      TEXT    NOT NULL CHECK (experience IN ('beginner','intermediate','advanced')),
  goal            TEXT    NOT NULL CHECK (goal IN ('hypertrophy','strength','fat_loss','maintenance')),
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL
);

CREATE TABLE profile_training_days (
  weekday INTEGER PRIMARY KEY CHECK (weekday BETWEEN 0 AND 6)
);

CREATE TABLE profile_equipment (
  equipment TEXT PRIMARY KEY CHECK (equipment IN ${EQUIPMENT})
);

-- ───────────── Exercise library ─────────────
-- Built-in and custom exercises share one table (is_custom) so every FK has a single target.
-- Custom exercises are soft-deleted (deleted_at) to keep workout history intact.
CREATE TABLE exercises (
  id               TEXT    PRIMARY KEY,
  name             TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  alt_name         TEXT,
  primary_muscle   TEXT    NOT NULL CHECK (primary_muscle IN ${MUSCLES}),
  equipment        TEXT    NOT NULL CHECK (equipment IN ${EQUIPMENT}),
  exercise_type    TEXT    NOT NULL CHECK (exercise_type IN ('compound','isolation')),
  description      TEXT,
  instructions     TEXT,
  tips             TEXT,
  common_mistakes  TEXT,
  image_uri        TEXT,
  is_custom        INTEGER NOT NULL DEFAULT 0 CHECK (is_custom IN (0,1)),
  deleted_at       TEXT,
  created_at       TEXT    NOT NULL,
  updated_at       TEXT    NOT NULL,
  CHECK (is_custom = 1 OR deleted_at IS NULL)
);
CREATE UNIQUE INDEX ux_exercises_name_active ON exercises (name COLLATE NOCASE) WHERE deleted_at IS NULL;
CREATE INDEX ix_exercises_muscle ON exercises (primary_muscle);
CREATE INDEX ix_exercises_equipment ON exercises (equipment);

CREATE TABLE exercise_secondary_muscles (
  exercise_id TEXT NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
  muscle      TEXT NOT NULL CHECK (muscle IN ${MUSCLES}),
  PRIMARY KEY (exercise_id, muscle)
) WITHOUT ROWID;
CREATE INDEX ix_secondary_muscle ON exercise_secondary_muscles (muscle);

-- ───────────── Routines ─────────────
CREATE TABLE routines (
  id          TEXT    PRIMARY KEY,
  name        TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  description TEXT,
  split_type  TEXT    NOT NULL DEFAULT 'custom'
                      CHECK (split_type IN ('push_pull_legs','upper_lower','full_body','arnold','custom')),
  is_active   INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0,1)),
  position    INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT    NOT NULL,
  updated_at  TEXT    NOT NULL
);
-- At most one active routine drives "today's workout".
CREATE UNIQUE INDEX ux_routines_single_active ON routines (is_active) WHERE is_active = 1;

CREATE TABLE routine_days (
  id         TEXT    PRIMARY KEY,
  routine_id TEXT    NOT NULL REFERENCES routines (id) ON DELETE CASCADE,
  name       TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  position   INTEGER NOT NULL,
  weekday    INTEGER CHECK (weekday BETWEEN 0 AND 6),
  notes      TEXT,
  created_at TEXT    NOT NULL,
  updated_at TEXT    NOT NULL
);
CREATE INDEX ix_routine_days_routine ON routine_days (routine_id, position);

CREATE TABLE routine_exercises (
  id              TEXT    PRIMARY KEY,
  routine_day_id  TEXT    NOT NULL REFERENCES routine_days (id) ON DELETE CASCADE,
  exercise_id     TEXT    NOT NULL REFERENCES exercises (id) ON DELETE RESTRICT,
  position        INTEGER NOT NULL,
  target_sets     INTEGER NOT NULL DEFAULT 3 CHECK (target_sets BETWEEN 1 AND 20),
  rep_min         INTEGER NOT NULL DEFAULT 8  CHECK (rep_min BETWEEN 1 AND 200),
  rep_max         INTEGER NOT NULL DEFAULT 12 CHECK (rep_max BETWEEN 1 AND 200),
  rest_seconds    INTEGER NOT NULL DEFAULT 120 CHECK (rest_seconds BETWEEN 0 AND 1800),
  target_rir      INTEGER CHECK (target_rir BETWEEN 0 AND 10),
  superset_group  TEXT,
  notes           TEXT,
  created_at      TEXT    NOT NULL,
  updated_at      TEXT    NOT NULL,
  CHECK (rep_max >= rep_min)
);
CREATE INDEX ix_routine_exercises_day ON routine_exercises (routine_day_id, position);
CREATE INDEX ix_routine_exercises_exercise ON routine_exercises (exercise_id);

-- ───────────── Workouts ─────────────
-- The in-progress session lives here (status = 'in_progress') so it survives app kills.
CREATE TABLE workouts (
  id                TEXT    PRIMARY KEY,
  routine_id        TEXT    REFERENCES routines (id) ON DELETE SET NULL,
  routine_day_id    TEXT    REFERENCES routine_days (id) ON DELETE SET NULL,
  name              TEXT    NOT NULL CHECK (length(trim(name)) > 0),
  status            TEXT    NOT NULL CHECK (status IN ('in_progress','completed')),
  started_at        TEXT    NOT NULL,
  ended_at          TEXT,
  local_date        TEXT    NOT NULL CHECK (local_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  paused_at         TEXT,
  paused_seconds    INTEGER NOT NULL DEFAULT 0 CHECK (paused_seconds >= 0),
  duration_seconds  INTEGER CHECK (duration_seconds >= 0),
  notes             TEXT,
  is_demo           INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1)),
  created_at        TEXT    NOT NULL,
  updated_at        TEXT    NOT NULL,
  CHECK (status = 'in_progress' OR (ended_at IS NOT NULL AND duration_seconds IS NOT NULL))
);
CREATE UNIQUE INDEX ux_workouts_single_in_progress ON workouts (status) WHERE status = 'in_progress';
CREATE INDEX ix_workouts_date ON workouts (local_date);
CREATE INDEX ix_workouts_routine_day ON workouts (routine_day_id);

CREATE TABLE workout_exercises (
  id                   TEXT    PRIMARY KEY,
  workout_id           TEXT    NOT NULL REFERENCES workouts (id) ON DELETE CASCADE,
  exercise_id          TEXT    NOT NULL REFERENCES exercises (id) ON DELETE RESTRICT,
  routine_exercise_id  TEXT    REFERENCES routine_exercises (id) ON DELETE SET NULL,
  position             INTEGER NOT NULL,
  superset_group       TEXT,
  -- Targets are snapshotted so later routine edits do not rewrite history.
  rep_min              INTEGER CHECK (rep_min BETWEEN 1 AND 200),
  rep_max              INTEGER CHECK (rep_max BETWEEN 1 AND 200),
  target_rir           INTEGER CHECK (target_rir BETWEEN 0 AND 10),
  rest_seconds         INTEGER CHECK (rest_seconds BETWEEN 0 AND 1800),
  notes                TEXT,
  created_at           TEXT    NOT NULL,
  updated_at           TEXT    NOT NULL
);
CREATE INDEX ix_workout_exercises_workout ON workout_exercises (workout_id, position);
CREATE INDEX ix_workout_exercises_exercise ON workout_exercises (exercise_id);

CREATE TABLE workout_sets (
  id                   TEXT    PRIMARY KEY,
  workout_exercise_id  TEXT    NOT NULL REFERENCES workout_exercises (id) ON DELETE CASCADE,
  position             INTEGER NOT NULL,
  set_type             TEXT    NOT NULL DEFAULT 'working'
                               CHECK (set_type IN ('warmup','working','dropset','failure')),
  weight_kg            REAL    CHECK (weight_kg BETWEEN 0 AND 1000),
  reps                 INTEGER CHECK (reps BETWEEN 0 AND 200),
  rir                  INTEGER CHECK (rir BETWEEN 0 AND 10),
  is_completed         INTEGER NOT NULL DEFAULT 0 CHECK (is_completed IN (0,1)),
  completed_at         TEXT,
  created_at           TEXT    NOT NULL,
  updated_at           TEXT    NOT NULL,
  -- A completed set must be fully recorded.
  CHECK (is_completed = 0 OR (weight_kg IS NOT NULL AND reps IS NOT NULL AND completed_at IS NOT NULL))
);
CREATE INDEX ix_workout_sets_exercise ON workout_sets (workout_exercise_id, position);

-- ───────────── Body tracking ─────────────
-- One row per local day; editing the same day updates it instead of duplicating.
CREATE TABLE body_measurements (
  id              TEXT PRIMARY KEY,
  local_date      TEXT NOT NULL UNIQUE CHECK (local_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  body_weight_kg  REAL CHECK (body_weight_kg BETWEEN 20 AND 400),
  arm_cm          REAL CHECK (arm_cm BETWEEN 5 AND 300),
  chest_cm        REAL CHECK (chest_cm BETWEEN 5 AND 300),
  waist_cm        REAL CHECK (waist_cm BETWEEN 5 AND 300),
  hips_cm         REAL CHECK (hips_cm BETWEEN 5 AND 300),
  thigh_cm        REAL CHECK (thigh_cm BETWEEN 5 AND 300),
  calf_cm         REAL CHECK (calf_cm BETWEEN 5 AND 300),
  notes           TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL,
  CHECK (COALESCE(body_weight_kg, arm_cm, chest_cm, waist_cm, hips_cm, thigh_cm, calf_cm) IS NOT NULL)
);

CREATE TABLE progress_photos (
  id          TEXT PRIMARY KEY,
  local_date  TEXT NOT NULL CHECK (local_date GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'),
  -- Path relative to the app document directory (absolute paths change between installs).
  file_path   TEXT NOT NULL UNIQUE,
  pose        TEXT NOT NULL DEFAULT 'front' CHECK (pose IN ('front','side','back','other')),
  notes       TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX ix_progress_photos_date ON progress_photos (local_date);

-- ───────────── Records & gamification ─────────────
-- History of PRs; deleting the originating set or workout removes the record.
CREATE TABLE personal_records (
  id              TEXT PRIMARY KEY,
  exercise_id     TEXT NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
  workout_set_id  TEXT NOT NULL REFERENCES workout_sets (id) ON DELETE CASCADE,
  record_type     TEXT NOT NULL CHECK (record_type IN ('max_weight','max_reps','max_set_volume','max_e1rm')),
  value           REAL NOT NULL CHECK (value >= 0),
  local_date      TEXT NOT NULL,
  achieved_at     TEXT NOT NULL,
  UNIQUE (workout_set_id, record_type)
);
CREATE INDEX ix_personal_records_exercise ON personal_records (exercise_id, record_type, value);
CREATE INDEX ix_personal_records_date ON personal_records (local_date);

-- Achievement definitions live in code; this table only stores unlocks (key = definition id).
CREATE TABLE achievements (
  key          TEXT PRIMARY KEY,
  unlocked_at  TEXT NOT NULL,
  workout_id   TEXT REFERENCES workouts (id) ON DELETE SET NULL
);

-- Current rank per exercise; derived data, recomputable from workout history.
CREATE TABLE exercise_ranks (
  exercise_id  TEXT    PRIMARY KEY REFERENCES exercises (id) ON DELETE CASCADE,
  rank_key     TEXT    NOT NULL,
  xp           INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
  level        INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  best_e1rm_kg REAL    CHECK (best_e1rm_kg >= 0),
  updated_at   TEXT    NOT NULL
);

CREATE TABLE exercise_rank_history (
  id           TEXT PRIMARY KEY,
  exercise_id  TEXT NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
  rank_key     TEXT NOT NULL,
  workout_id   TEXT REFERENCES workouts (id) ON DELETE SET NULL,
  achieved_at  TEXT NOT NULL
);
CREATE INDEX ix_rank_history_exercise ON exercise_rank_history (exercise_id, achieved_at);

-- ───────────── Settings ─────────────
-- Data-level settings that must travel with backups (device UI prefs live in kv-store).
CREATE TABLE app_settings (
  key         TEXT PRIMARY KEY,
  value       TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
`;
