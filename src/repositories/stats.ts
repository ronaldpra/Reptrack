import type { Db } from '@/database/types';
import type { MuscleGroup } from '@/types/domain';
import type { RecordType } from '@/types/models';

/**
 * Read-only aggregates over completed workouts. Volume = Σ weight × reps of completed
 * working sets (warm-ups excluded) — the same rule as `totalVolume` in workout/metrics.
 * Ranges are inclusive local date keys (YYYY-MM-DD); `from = null` means "all time".
 */

export type DateRange = { from: string | null; to: string };

const WORKING = `ws.is_completed = 1 AND ws.set_type <> 'warmup'`;

export type WorkoutSummaryRow = {
  id: string;
  name: string;
  localDate: string;
  durationSeconds: number;
  volumeKg: number;
  setCount: number;
};

export async function listWorkoutSummaries(
  db: Db,
  range: DateRange,
  limit = 10_000,
): Promise<WorkoutSummaryRow[]> {
  const rows = await db.getAllAsync<{
    id: string;
    name: string;
    local_date: string;
    duration_seconds: number | null;
    volume: number | null;
    set_count: number;
  }>(
    `SELECT w.id, w.name, w.local_date, w.duration_seconds,
       (SELECT SUM(ws.weight_kg * ws.reps) FROM workout_sets ws
          JOIN workout_exercises we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = w.id AND ${WORKING}) AS volume,
       (SELECT COUNT(*) FROM workout_sets ws
          JOIN workout_exercises we ON we.id = ws.workout_exercise_id
          WHERE we.workout_id = w.id AND ${WORKING}) AS set_count
     FROM workouts w
     WHERE w.status = 'completed' AND w.local_date <= ? AND (? IS NULL OR w.local_date >= ?)
     ORDER BY w.started_at DESC
     LIMIT ?`,
    range.to,
    range.from,
    range.from,
    limit,
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    localDate: r.local_date,
    durationSeconds: r.duration_seconds ?? 0,
    volumeKg: r.volume ?? 0,
    setCount: r.set_count,
  }));
}

/** All dates with at least one completed workout (for streaks). */
export async function listWorkoutDates(db: Db): Promise<string[]> {
  const rows = await db.getAllAsync<{ local_date: string }>(
    `SELECT DISTINCT local_date FROM workouts WHERE status = 'completed' ORDER BY local_date`,
  );
  return rows.map((r) => r.local_date);
}

export type MuscleStat = {
  muscle: MuscleGroup;
  /** Working sets where the muscle is primary (1) or secondary (0.5). */
  sets: number;
  /** Volume of sets where the muscle is primary. */
  volumeKg: number;
  /** Distinct days the muscle was trained as primary. */
  days: number;
};

export async function getMuscleStats(db: Db, range: DateRange): Promise<MuscleStat[]> {
  const rows = await db.getAllAsync<{
    muscle: MuscleGroup;
    sets: number;
    volume: number;
    days: number;
  }>(
    `WITH s AS (
       SELECT ws.weight_kg * ws.reps AS volume, w.local_date, e.id AS exercise_id, e.primary_muscle
       FROM workout_sets ws
       JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       JOIN workouts w ON w.id = we.workout_id
       JOIN exercises e ON e.id = we.exercise_id
       WHERE w.status = 'completed' AND ${WORKING}
         AND w.local_date <= ? AND (? IS NULL OR w.local_date >= ?)
     ),
     contrib AS (
       SELECT primary_muscle AS muscle, 1.0 AS weight, volume, local_date FROM s
       UNION ALL
       SELECT sm.muscle, 0.5, 0, NULL FROM s
       JOIN exercise_secondary_muscles sm ON sm.exercise_id = s.exercise_id
     )
     SELECT muscle, SUM(weight) AS sets, SUM(volume) AS volume,
            COUNT(DISTINCT local_date) AS days
     FROM contrib GROUP BY muscle`,
    range.to,
    range.from,
    range.from,
  );
  return rows.map((r) => ({ muscle: r.muscle, sets: r.sets, volumeKg: r.volume, days: r.days }));
}

export type ExerciseSessionPoint = {
  workoutId: string;
  localDate: string;
  topWeightKg: number;
  /** Best Epley estimate among working sets with ≤ 12 reps; null if none. */
  bestE1rmKg: number | null;
  bestReps: number;
  totalReps: number;
  volumeKg: number;
  sets: number;
};

/** One point per completed session of the exercise, oldest first. */
export async function getExerciseSeries(
  db: Db,
  exerciseId: string,
  range: DateRange = { from: null, to: '9999-12-31' },
): Promise<ExerciseSessionPoint[]> {
  const rows = await db.getAllAsync<{
    workout_id: string;
    local_date: string;
    top: number;
    e1rm: number | null;
    best_reps: number;
    total_reps: number;
    volume: number;
    sets: number;
  }>(
    `SELECT w.id AS workout_id, w.local_date,
       MAX(ws.weight_kg) AS top,
       MAX(CASE WHEN ws.weight_kg > 0 AND ws.reps BETWEEN 1 AND 12
                THEN CASE WHEN ws.reps = 1 THEN ws.weight_kg ELSE ws.weight_kg * (1 + ws.reps / 30.0) END
           END) AS e1rm,
       MAX(ws.reps) AS best_reps,
       SUM(ws.reps) AS total_reps,
       SUM(ws.weight_kg * ws.reps) AS volume,
       COUNT(*) AS sets
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     WHERE w.status = 'completed' AND we.exercise_id = ? AND ${WORKING}
       AND w.local_date <= ? AND (? IS NULL OR w.local_date >= ?)
     GROUP BY w.id ORDER BY w.started_at`,
    exerciseId,
    range.to,
    range.from,
    range.from,
  );
  return rows.map((r) => ({
    workoutId: r.workout_id,
    localDate: r.local_date,
    topWeightKg: r.top,
    bestE1rmKg: r.e1rm,
    bestReps: r.best_reps,
    totalReps: r.total_reps,
    volumeKg: r.volume,
    sets: r.sets,
  }));
}

export type ExerciseUsageRow = {
  exerciseId: string;
  name: string;
  primaryMuscle: MuscleGroup;
  sessions: number;
  sets: number;
  lastDate: string;
};

/** Exercises performed in the range, most sessions first. */
export async function listTrainedExercises(db: Db, range: DateRange): Promise<ExerciseUsageRow[]> {
  const rows = await db.getAllAsync<{
    exercise_id: string;
    name: string;
    primary_muscle: MuscleGroup;
    sessions: number;
    sets: number;
    last_date: string;
  }>(
    `SELECT e.id AS exercise_id, e.name, e.primary_muscle,
       COUNT(DISTINCT w.id) AS sessions, COUNT(ws.id) AS sets, MAX(w.local_date) AS last_date
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     JOIN exercises e ON e.id = we.exercise_id
     WHERE w.status = 'completed' AND ${WORKING}
       AND w.local_date <= ? AND (? IS NULL OR w.local_date >= ?)
     GROUP BY e.id ORDER BY sessions DESC, sets DESC, e.name`,
    range.to,
    range.from,
    range.from,
  );
  return rows.map((r) => ({
    exerciseId: r.exercise_id,
    name: r.name,
    primaryMuscle: r.primary_muscle,
    sessions: r.sessions,
    sets: r.sets,
    lastDate: r.last_date,
  }));
}

export type RecentRecord = {
  exerciseId: string;
  exerciseName: string;
  recordType: RecordType;
  value: number;
  localDate: string;
};

export async function listRecentRecords(db: Db, limit = 5): Promise<RecentRecord[]> {
  const rows = await db.getAllAsync<{
    exercise_id: string;
    name: string;
    record_type: RecordType;
    value: number;
    local_date: string;
  }>(
    `SELECT pr.exercise_id, e.name, pr.record_type, pr.value, pr.local_date
     FROM personal_records pr JOIN exercises e ON e.id = pr.exercise_id
     ORDER BY pr.achieved_at DESC LIMIT ?`,
    limit,
  );
  return rows.map((r) => ({
    exerciseId: r.exercise_id,
    exerciseName: r.name,
    recordType: r.record_type,
    value: r.value,
    localDate: r.local_date,
  }));
}

export type BodyWeightPoint = { localDate: string; weightKg: number };

export async function getBodyWeightSeries(db: Db, range: DateRange): Promise<BodyWeightPoint[]> {
  const rows = await db.getAllAsync<{ local_date: string; body_weight_kg: number }>(
    `SELECT local_date, body_weight_kg FROM body_measurements
     WHERE body_weight_kg IS NOT NULL AND local_date <= ? AND (? IS NULL OR local_date >= ?)
     ORDER BY local_date`,
    range.to,
    range.from,
    range.from,
  );
  return rows.map((r) => ({ localDate: r.local_date, weightKg: r.body_weight_kg }));
}

export type MuscleDay = { localDate: string; sets: number; volumeKg: number };

/**
 * Per-day contribution to one muscle: primary sets count 1, secondary 0.5 (same rule
 * as `getMuscleStats`). Volume only from sets where the muscle is primary.
 */
export async function getMuscleDays(
  db: Db,
  muscle: MuscleGroup,
  range: DateRange,
): Promise<MuscleDay[]> {
  const rows = await db.getAllAsync<{ local_date: string; sets: number; volume: number }>(
    `SELECT w.local_date,
       SUM(CASE WHEN e.primary_muscle = ? THEN 1.0 ELSE 0.5 END) AS sets,
       SUM(CASE WHEN e.primary_muscle = ? THEN ws.weight_kg * ws.reps ELSE 0 END) AS volume
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     JOIN exercises e ON e.id = we.exercise_id
     WHERE w.status = 'completed' AND ${WORKING}
       AND w.local_date <= ? AND (? IS NULL OR w.local_date >= ?)
       AND (e.primary_muscle = ? OR EXISTS (
         SELECT 1 FROM exercise_secondary_muscles sm WHERE sm.exercise_id = e.id AND sm.muscle = ?))
     GROUP BY w.local_date ORDER BY w.local_date`,
    muscle,
    muscle,
    range.to,
    range.from,
    range.from,
    muscle,
    muscle,
  );
  return rows.map((r) => ({ localDate: r.local_date, sets: r.sets, volumeKg: r.volume }));
}

/** Exercises trained in the range that work the muscle (as primary or secondary). */
export async function listExercisesForMuscle(
  db: Db,
  muscle: MuscleGroup,
  range: DateRange,
): Promise<(ExerciseUsageRow & { isPrimary: boolean })[]> {
  const rows = await db.getAllAsync<{
    exercise_id: string;
    name: string;
    primary_muscle: MuscleGroup;
    sessions: number;
    sets: number;
    last_date: string;
  }>(
    `SELECT e.id AS exercise_id, e.name, e.primary_muscle,
       COUNT(DISTINCT w.id) AS sessions, COUNT(ws.id) AS sets, MAX(w.local_date) AS last_date
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     JOIN exercises e ON e.id = we.exercise_id
     WHERE w.status = 'completed' AND ${WORKING}
       AND w.local_date <= ? AND (? IS NULL OR w.local_date >= ?)
       AND (e.primary_muscle = ? OR EXISTS (
         SELECT 1 FROM exercise_secondary_muscles sm WHERE sm.exercise_id = e.id AND sm.muscle = ?))
     GROUP BY e.id ORDER BY (e.primary_muscle = ?) DESC, sets DESC`,
    range.to,
    range.from,
    range.from,
    muscle,
    muscle,
    muscle,
  );
  return rows.map((r) => ({
    exerciseId: r.exercise_id,
    name: r.name,
    primaryMuscle: r.primary_muscle,
    sessions: r.sessions,
    sets: r.sets,
    lastDate: r.last_date,
    isPrimary: r.primary_muscle === muscle,
  }));
}
