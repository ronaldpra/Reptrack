import type { Db } from '@/database/types';
import type { HistorySession } from '@/features/progression/engine';
import type { SetType } from '@/types/models';

/**
 * Last `limit` completed sessions per exercise (chronological, oldest first),
 * with their completed sets. If an exercise appears twice in one workout, both
 * entries are merged into one session.
 */
export async function getExerciseHistories(
  db: Db,
  exerciseIds: string[],
  opts: { limit?: number; excludeWorkoutId?: string | null } = {},
): Promise<Map<string, HistorySession[]>> {
  const result = new Map<string, HistorySession[]>();
  if (exerciseIds.length === 0) return result;
  const placeholders = exerciseIds.map(() => '?').join(', ');

  const rows = await db.getAllAsync<{
    exercise_id: string;
    workout_id: string;
    local_date: string;
    rep_min: number | null;
    rep_max: number | null;
    target_rir: number | null;
    weight_kg: number;
    reps: number;
    rir: number | null;
    set_type: SetType;
  }>(
    `WITH recent AS (
       SELECT we.id AS we_id, we.exercise_id, w.id AS workout_id, w.local_date, w.started_at,
              we.rep_min, we.rep_max, we.target_rir,
              DENSE_RANK() OVER (PARTITION BY we.exercise_id ORDER BY w.started_at DESC) AS rnk
       FROM workout_exercises we JOIN workouts w ON w.id = we.workout_id
       WHERE w.status = 'completed' AND we.exercise_id IN (${placeholders}) AND w.id IS NOT ?
     )
     SELECT r.exercise_id, r.workout_id, r.local_date, r.rep_min, r.rep_max, r.target_rir,
            ws.weight_kg, ws.reps, ws.rir, ws.set_type
     FROM recent r JOIN workout_sets ws ON ws.workout_exercise_id = r.we_id
     WHERE r.rnk <= ? AND ws.is_completed = 1
     ORDER BY r.exercise_id, r.started_at, r.we_id, ws.position`,
    ...exerciseIds,
    opts.excludeWorkoutId ?? null,
    opts.limit ?? 8,
  );

  for (const r of rows) {
    const list = result.get(r.exercise_id) ?? [];
    let session = list[list.length - 1];
    if (!session || session.workoutId !== r.workout_id) {
      session = {
        workoutId: r.workout_id,
        localDate: r.local_date,
        repMin: r.rep_min,
        repMax: r.rep_max,
        targetRir: r.target_rir,
        sets: [],
      };
      list.push(session);
    }
    session.sets.push({ weightKg: r.weight_kg, reps: r.reps, rir: r.rir, setType: r.set_type });
    result.set(r.exercise_id, list);
  }
  return result;
}

/** Current targets of an exercise in the active routine (first occurrence), if any. */
export async function getActiveRoutineTargets(
  db: Db,
  exerciseId: string,
): Promise<{ repMin: number; repMax: number; targetRir: number | null } | null> {
  const row = await db.getFirstAsync<{
    rep_min: number;
    rep_max: number;
    target_rir: number | null;
  }>(
    `SELECT re.rep_min, re.rep_max, re.target_rir
     FROM routine_exercises re
     JOIN routine_days d ON d.id = re.routine_day_id
     JOIN routines r ON r.id = d.routine_id
     WHERE re.exercise_id = ? ORDER BY r.is_active DESC, d.position, re.position LIMIT 1`,
    exerciseId,
  );
  return row ? { repMin: row.rep_min, repMax: row.rep_max, targetRir: row.target_rir } : null;
}
