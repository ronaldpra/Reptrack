import type { Db } from '@/database/types';
import { toBool } from '@/database/types';
import { activeSeconds, totalVolume } from '@/features/workout/metrics';
import {
  bestsFromSets,
  detectRecords,
  type NewRecord,
  type RecordCandidateSet,
} from '@/features/workout/records';
import type { Equipment, ExerciseType, MuscleGroup } from '@/types/domain';
import type { SetType, Workout, WorkoutExercise, WorkoutSet } from '@/types/models';
import { nowIso, toLocalDateKey } from '@/utils/dates';
import { newId } from '@/utils/id';

// ───────────── Types & mapping ─────────────

type WorkoutRow = {
  id: string;
  routine_id: string | null;
  routine_day_id: string | null;
  name: string;
  status: 'in_progress' | 'completed';
  started_at: string;
  ended_at: string | null;
  local_date: string;
  paused_at: string | null;
  paused_seconds: number;
  duration_seconds: number | null;
  notes: string | null;
  is_demo: number;
};

type ExerciseRow = {
  id: string;
  workout_id: string;
  exercise_id: string;
  routine_exercise_id: string | null;
  position: number;
  superset_group: string | null;
  rep_min: number | null;
  rep_max: number | null;
  target_rir: number | null;
  rest_seconds: number | null;
  notes: string | null;
  exercise_name: string;
  primary_muscle: MuscleGroup;
  equipment: Equipment;
  exercise_type: ExerciseType;
};

type SetRow = {
  id: string;
  workout_exercise_id: string;
  position: number;
  set_type: SetType;
  weight_kg: number | null;
  reps: number | null;
  rir: number | null;
  is_completed: number;
  completed_at: string | null;
};

function mapWorkout(r: WorkoutRow): Workout {
  return {
    id: r.id,
    routineId: r.routine_id,
    routineDayId: r.routine_day_id,
    name: r.name,
    status: r.status,
    startedAt: r.started_at,
    endedAt: r.ended_at,
    localDate: r.local_date,
    pausedAt: r.paused_at,
    pausedSeconds: r.paused_seconds,
    durationSeconds: r.duration_seconds,
    notes: r.notes,
    isDemo: toBool(r.is_demo),
  };
}

function mapSet(r: SetRow): WorkoutSet {
  return {
    id: r.id,
    workoutExerciseId: r.workout_exercise_id,
    position: r.position,
    setType: r.set_type,
    weightKg: r.weight_kg,
    reps: r.reps,
    rir: r.rir,
    isCompleted: toBool(r.is_completed),
    completedAt: r.completed_at,
  };
}

export type SessionExercise = WorkoutExercise & {
  exerciseName: string;
  primaryMuscle: MuscleGroup;
  equipment: Equipment;
  exerciseType: ExerciseType;
  sets: WorkoutSet[];
};

export type WorkoutSession = Workout & { exercises: SessionExercise[] };

// ───────────── Reads ─────────────

export async function getWorkoutSession(db: Db, id: string): Promise<WorkoutSession | null> {
  const w = await db.getFirstAsync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', id);
  if (!w) return null;
  const [exercises, sets] = await Promise.all([
    db.getAllAsync<ExerciseRow>(
      `SELECT we.*, e.name AS exercise_name, e.primary_muscle, e.equipment, e.exercise_type
       FROM workout_exercises we JOIN exercises e ON e.id = we.exercise_id
       WHERE we.workout_id = ? ORDER BY we.position`,
      id,
    ),
    db.getAllAsync<SetRow>(
      `SELECT ws.* FROM workout_sets ws
       JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       WHERE we.workout_id = ? ORDER BY ws.position`,
      id,
    ),
  ]);
  const setsByExercise = new Map<string, WorkoutSet[]>();
  for (const s of sets) {
    const list = setsByExercise.get(s.workout_exercise_id) ?? [];
    list.push(mapSet(s));
    setsByExercise.set(s.workout_exercise_id, list);
  }
  return {
    ...mapWorkout(w),
    exercises: exercises.map((e) => ({
      id: e.id,
      workoutId: e.workout_id,
      exerciseId: e.exercise_id,
      routineExerciseId: e.routine_exercise_id,
      position: e.position,
      supersetGroup: e.superset_group,
      repMin: e.rep_min,
      repMax: e.rep_max,
      targetRir: e.target_rir,
      restSeconds: e.rest_seconds,
      notes: e.notes,
      exerciseName: e.exercise_name,
      primaryMuscle: e.primary_muscle,
      equipment: e.equipment,
      exerciseType: e.exercise_type,
      sets: setsByExercise.get(e.id) ?? [],
    })),
  };
}

export async function getInProgressWorkoutId(db: Db): Promise<string | null> {
  const row = await db.getFirstAsync<{ id: string }>(
    "SELECT id FROM workouts WHERE status = 'in_progress' LIMIT 1",
  );
  return row?.id ?? null;
}

export type PreviousSet = { weightKg: number; reps: number; rir: number | null; setType: SetType };
export type PreviousPerformance = { localDate: string; sets: PreviousSet[] };

/**
 * Completed sets of each exercise in its most recent completed workout
 * (excluding `excludeWorkoutId`). Keyed by exercise id.
 */
export async function getPreviousPerformance(
  db: Db,
  exerciseIds: string[],
  excludeWorkoutId: string | null,
): Promise<Map<string, PreviousPerformance>> {
  const result = new Map<string, PreviousPerformance>();
  if (exerciseIds.length === 0) return result;
  const placeholders = exerciseIds.map(() => '?').join(', ');
  const rows = await db.getAllAsync<{
    exercise_id: string;
    local_date: string;
    weight_kg: number;
    reps: number;
    rir: number | null;
    set_type: SetType;
  }>(
    `SELECT we.exercise_id, w.local_date, ws.weight_kg, ws.reps, ws.rir, ws.set_type
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     WHERE ws.is_completed = 1 AND we.exercise_id IN (${placeholders})
       AND w.id = (
         SELECT w2.id FROM workouts w2 JOIN workout_exercises we2 ON we2.workout_id = w2.id
         WHERE w2.status = 'completed' AND we2.exercise_id = we.exercise_id AND w2.id IS NOT ?
         ORDER BY w2.started_at DESC LIMIT 1)
     ORDER BY we.exercise_id, we.position, ws.position`,
    ...exerciseIds,
    excludeWorkoutId,
  );
  for (const r of rows) {
    const entry = result.get(r.exercise_id) ?? { localDate: r.local_date, sets: [] };
    entry.sets.push({ weightKg: r.weight_kg, reps: r.reps, rir: r.rir, setType: r.set_type });
    result.set(r.exercise_id, entry);
  }
  return result;
}

// ───────────── Session lifecycle ─────────────

export class WorkoutInProgressError extends Error {
  constructor() {
    super('Ya hay un entrenamiento en curso. Termínalo o descártalo antes de empezar otro.');
    this.name = 'WorkoutInProgressError';
  }
}

async function assertNoneInProgress(db: Db): Promise<void> {
  if (await getInProgressWorkoutId(db)) throw new WorkoutInProgressError();
}

async function insertWorkoutExercise(
  db: Db,
  workoutId: string,
  position: number,
  ex: {
    exerciseId: string;
    routineExerciseId: string | null;
    supersetGroup: string | null;
    repMin: number | null;
    repMax: number | null;
    targetRir: number | null;
    restSeconds: number | null;
    notes: string | null;
  },
  setCount: number,
  now: string,
): Promise<void> {
  const id = newId();
  await db.runAsync(
    `INSERT INTO workout_exercises (id, workout_id, exercise_id, routine_exercise_id, position,
       superset_group, rep_min, rep_max, target_rir, rest_seconds, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    workoutId,
    ex.exerciseId,
    ex.routineExerciseId,
    position,
    ex.supersetGroup,
    ex.repMin,
    ex.repMax,
    ex.targetRir,
    ex.restSeconds,
    ex.notes,
    now,
    now,
  );
  for (let i = 0; i < setCount; i++) {
    await db.runAsync(
      `INSERT INTO workout_sets (id, workout_exercise_id, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?)`,
      newId(),
      id,
      i,
      now,
      now,
    );
  }
}

/** Starts a session from a routine day, snapshotting its targets and supersets. */
export async function startWorkoutFromDay(db: Db, dayId: string): Promise<string> {
  const id = newId();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    await assertNoneInProgress(db);
    const day = await db.getFirstAsync<{ routine_id: string; name: string }>(
      'SELECT routine_id, name FROM routine_days WHERE id = ?',
      dayId,
    );
    if (!day) throw new Error('Día de rutina no encontrado');
    await db.runAsync(
      `INSERT INTO workouts (id, routine_id, routine_day_id, name, status, started_at, local_date,
         created_at, updated_at)
       VALUES (?, ?, ?, ?, 'in_progress', ?, ?, ?, ?)`,
      id,
      day.routine_id,
      dayId,
      day.name,
      now,
      toLocalDateKey(),
      now,
      now,
    );
    const items = await db.getAllAsync<{
      id: string;
      exercise_id: string;
      target_sets: number;
      rep_min: number;
      rep_max: number;
      rest_seconds: number;
      target_rir: number | null;
      superset_group: string | null;
      notes: string | null;
    }>('SELECT * FROM routine_exercises WHERE routine_day_id = ? ORDER BY position', dayId);
    for (const [i, re] of items.entries()) {
      await insertWorkoutExercise(
        db,
        id,
        i,
        {
          exerciseId: re.exercise_id,
          routineExerciseId: re.id,
          supersetGroup: re.superset_group,
          repMin: re.rep_min,
          repMax: re.rep_max,
          targetRir: re.target_rir,
          restSeconds: re.rest_seconds,
          notes: re.notes,
        },
        re.target_sets,
        now,
      );
    }
  });
  return id;
}

export async function startEmptyWorkout(db: Db, name = 'Entrenamiento libre'): Promise<string> {
  const id = newId();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    await assertNoneInProgress(db);
    await db.runAsync(
      `INSERT INTO workouts (id, name, status, started_at, local_date, created_at, updated_at)
       VALUES (?, ?, 'in_progress', ?, ?, ?, ?)`,
      id,
      name,
      now,
      toLocalDateKey(),
      now,
      now,
    );
  });
  return id;
}

export async function pauseWorkout(db: Db, id: string): Promise<void> {
  await db.runAsync(
    `UPDATE workouts SET paused_at = ?, updated_at = ?
     WHERE id = ? AND status = 'in_progress' AND paused_at IS NULL`,
    nowIso(),
    nowIso(),
    id,
  );
}

export async function resumeWorkout(db: Db, id: string): Promise<void> {
  const w = await db.getFirstAsync<{ paused_at: string | null }>(
    'SELECT paused_at FROM workouts WHERE id = ?',
    id,
  );
  if (!w?.paused_at) return;
  const pausedFor = Math.max(0, Math.floor((Date.now() - Date.parse(w.paused_at)) / 1000));
  await db.runAsync(
    `UPDATE workouts SET paused_at = NULL, paused_seconds = paused_seconds + ?, updated_at = ?
     WHERE id = ?`,
    pausedFor,
    nowIso(),
    id,
  );
}

export async function discardWorkout(db: Db, id: string): Promise<void> {
  await db.runAsync("DELETE FROM workouts WHERE id = ? AND status = 'in_progress'", id);
}

export class EmptyWorkoutError extends Error {
  constructor() {
    super('No has completado ninguna serie. Completa al menos una o descarta el entrenamiento.');
    this.name = 'EmptyWorkoutError';
  }
}

/**
 * Closes the session:
 * - uncompleted sets and exercises left without sets are removed (no half-filled records),
 * - duration excludes paused time,
 * - personal records are detected against earlier history and stored.
 */
export async function finishWorkout(db: Db, id: string): Promise<NewRecord[]> {
  let records: NewRecord[] = [];
  await db.withTransactionAsync(async () => {
    const w = await db.getFirstAsync<WorkoutRow>('SELECT * FROM workouts WHERE id = ?', id);
    if (!w || w.status !== 'in_progress') throw new Error('El entrenamiento no está en curso.');

    await db.runAsync(
      `DELETE FROM workout_sets WHERE is_completed = 0 AND workout_exercise_id IN (
         SELECT id FROM workout_exercises WHERE workout_id = ?)`,
      id,
    );
    await db.runAsync(
      `DELETE FROM workout_exercises WHERE workout_id = ? AND id NOT IN (
         SELECT DISTINCT workout_exercise_id FROM workout_sets)`,
      id,
    );
    const remaining = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM workout_exercises WHERE workout_id = ? ORDER BY position',
      id,
    );
    if (remaining.length === 0) throw new EmptyWorkoutError();
    for (const [i, we] of remaining.entries()) {
      await db.runAsync('UPDATE workout_exercises SET position = ? WHERE id = ?', i, we.id);
      const sets = await db.getAllAsync<{ id: string }>(
        'SELECT id FROM workout_sets WHERE workout_exercise_id = ? ORDER BY position',
        we.id,
      );
      for (const [j, s] of sets.entries()) {
        await db.runAsync('UPDATE workout_sets SET position = ? WHERE id = ?', j, s.id);
      }
    }

    const now = nowIso();
    const pausedSeconds =
      w.paused_seconds +
      (w.paused_at
        ? Math.max(0, Math.floor((Date.parse(now) - Date.parse(w.paused_at)) / 1000))
        : 0);
    const duration = activeSeconds({
      startedAt: w.started_at,
      pausedAt: null,
      pausedSeconds,
      endedAt: now,
    });
    await db.runAsync(
      `UPDATE workouts SET status = 'completed', ended_at = ?, paused_at = NULL,
         paused_seconds = ?, duration_seconds = ?, updated_at = ? WHERE id = ?`,
      now,
      pausedSeconds,
      duration,
      now,
      id,
    );

    records = await storeRecords(db, id, w.local_date);
  });
  return records;
}

async function loadCandidateSets(
  db: Db,
  where: string,
  ...params: (string | number)[]
): Promise<(RecordCandidateSet & { completedAt: string })[]> {
  const rows = await db.getAllAsync<{
    id: string;
    exercise_id: string;
    weight_kg: number;
    reps: number;
    set_type: SetType;
    completed_at: string;
  }>(
    `SELECT ws.id, we.exercise_id, ws.weight_kg, ws.reps, ws.set_type, ws.completed_at
     FROM workout_sets ws
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN workouts w ON w.id = we.workout_id
     WHERE ws.is_completed = 1 AND ${where}`,
    ...params,
  );
  return rows.map((r) => ({
    id: r.id,
    exerciseId: r.exercise_id,
    weightKg: r.weight_kg,
    reps: r.reps,
    setType: r.set_type,
    completedAt: r.completed_at,
  }));
}

async function storeRecords(db: Db, workoutId: string, localDate: string): Promise<NewRecord[]> {
  const sessionSets = await loadCandidateSets(db, 'w.id = ?', workoutId);
  const exerciseIds = [...new Set(sessionSets.map((s) => s.exerciseId))];
  if (exerciseIds.length === 0) return [];
  const history = await loadCandidateSets(
    db,
    `w.status = 'completed' AND w.id <> ? AND we.exercise_id IN (${exerciseIds.map(() => '?').join(', ')})`,
    workoutId,
    ...exerciseIds,
  );
  const records = detectRecords(sessionSets, bestsFromSets(history));
  const completedAt = new Map(sessionSets.map((s) => [s.id, s.completedAt]));
  for (const r of records) {
    await db.runAsync(
      `INSERT INTO personal_records (id, exercise_id, workout_set_id, record_type, value, local_date, achieved_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      newId(),
      r.exerciseId,
      r.workoutSetId,
      r.recordType,
      r.value,
      localDate,
      completedAt.get(r.workoutSetId) ?? nowIso(),
    );
  }
  return records;
}

export async function setWorkoutNotes(db: Db, id: string, notes: string | null): Promise<void> {
  await db.runAsync(
    'UPDATE workouts SET notes = ?, updated_at = ? WHERE id = ?',
    notes,
    nowIso(),
    id,
  );
}

// ───────────── Exercises in session ─────────────

export async function addExercisesToWorkout(
  db: Db,
  workoutId: string,
  exerciseIds: string[],
  setCount = 3,
): Promise<void> {
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const pos = await db.getFirstAsync<{ next: number }>(
      'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM workout_exercises WHERE workout_id = ?',
      workoutId,
    );
    let position = pos?.next ?? 0;
    for (const exerciseId of exerciseIds) {
      await insertWorkoutExercise(
        db,
        workoutId,
        position++,
        {
          exerciseId,
          routineExerciseId: null,
          supersetGroup: null,
          repMin: null,
          repMax: null,
          targetRir: null,
          restSeconds: null,
          notes: null,
        },
        setCount,
        now,
      );
    }
  });
}

export async function removeWorkoutExercise(db: Db, workoutExerciseId: string): Promise<void> {
  await db.runAsync('DELETE FROM workout_exercises WHERE id = ?', workoutExerciseId);
}

/** Swaps the exercise of a slot (e.g. machine taken). Logged sets keep their numbers. */
export async function replaceWorkoutExercise(
  db: Db,
  workoutExerciseId: string,
  exerciseId: string,
): Promise<void> {
  await db.runAsync(
    'UPDATE workout_exercises SET exercise_id = ?, updated_at = ? WHERE id = ?',
    exerciseId,
    nowIso(),
    workoutExerciseId,
  );
}

export async function setWorkoutExerciseNotes(
  db: Db,
  workoutExerciseId: string,
  notes: string | null,
): Promise<void> {
  await db.runAsync(
    'UPDATE workout_exercises SET notes = ?, updated_at = ? WHERE id = ?',
    notes,
    nowIso(),
    workoutExerciseId,
  );
}

export async function saveWorkoutLayout(
  db: Db,
  workoutId: string,
  items: { id: string; supersetGroup: string | null }[],
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [i, item] of items.entries()) {
      await db.runAsync(
        `UPDATE workout_exercises SET position = ?, superset_group = ?, updated_at = ?
         WHERE id = ? AND workout_id = ?`,
        i,
        item.supersetGroup,
        nowIso(),
        item.id,
        workoutId,
      );
    }
  });
}

// ───────────── Sets ─────────────

export async function addSet(db: Db, workoutExerciseId: string): Promise<void> {
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO workout_sets (id, workout_exercise_id, position, created_at, updated_at)
     VALUES (?, ?, (SELECT COALESCE(MAX(position) + 1, 0) FROM workout_sets WHERE workout_exercise_id = ?), ?, ?)`,
    newId(),
    workoutExerciseId,
    workoutExerciseId,
    now,
    now,
  );
}

export async function removeSet(db: Db, setId: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ workout_exercise_id: string }>(
      'SELECT workout_exercise_id FROM workout_sets WHERE id = ?',
      setId,
    );
    if (!row) return;
    await db.runAsync('DELETE FROM workout_sets WHERE id = ?', setId);
    const rest = await db.getAllAsync<{ id: string }>(
      'SELECT id FROM workout_sets WHERE workout_exercise_id = ? ORDER BY position',
      row.workout_exercise_id,
    );
    for (const [i, s] of rest.entries()) {
      await db.runAsync('UPDATE workout_sets SET position = ? WHERE id = ?', i, s.id);
    }
  });
}

export type SetValues = { weightKg: number | null; reps: number | null; rir: number | null };

/** Saves typed values without completing the set (draft survives an app kill). */
export async function saveSetValues(db: Db, setId: string, v: SetValues): Promise<void> {
  await db.runAsync(
    'UPDATE workout_sets SET weight_kg = ?, reps = ?, rir = ?, updated_at = ? WHERE id = ?',
    v.weightKg,
    v.reps,
    v.rir,
    nowIso(),
    setId,
  );
}

export async function completeSet(
  db: Db,
  setId: string,
  v: { weightKg: number; reps: number; rir: number | null },
): Promise<void> {
  const now = nowIso();
  await db.runAsync(
    `UPDATE workout_sets SET weight_kg = ?, reps = ?, rir = ?, is_completed = 1,
       completed_at = ?, updated_at = ? WHERE id = ?`,
    v.weightKg,
    v.reps,
    v.rir,
    now,
    now,
    setId,
  );
}

export async function uncompleteSet(db: Db, setId: string): Promise<void> {
  await db.runAsync(
    'UPDATE workout_sets SET is_completed = 0, completed_at = NULL, updated_at = ? WHERE id = ?',
    nowIso(),
    setId,
  );
}

export async function setSetType(db: Db, setId: string, setType: SetType): Promise<void> {
  await db.runAsync(
    'UPDATE workout_sets SET set_type = ?, updated_at = ? WHERE id = ?',
    setType,
    nowIso(),
    setId,
  );
}

// ───────────── Summary ─────────────

export type WorkoutStats = { durationSeconds: number; setCount: number; volumeKg: number };

export type WorkoutSummary = {
  session: WorkoutSession;
  stats: WorkoutStats;
  records: (NewRecord & { exerciseName: string })[];
  previous: (WorkoutStats & { localDate: string }) | null;
};

function statsOf(session: WorkoutSession): WorkoutStats {
  const sets = session.exercises.flatMap((e) =>
    e.sets
      .filter((s) => s.isCompleted && s.weightKg !== null && s.reps !== null)
      .map((s) => ({ weightKg: s.weightKg as number, reps: s.reps as number, setType: s.setType })),
  );
  return {
    durationSeconds: session.durationSeconds ?? activeSeconds(session),
    setCount: sets.filter((s) => s.setType !== 'warmup').length,
    volumeKg: totalVolume(sets),
  };
}

export async function getWorkoutSummary(db: Db, id: string): Promise<WorkoutSummary | null> {
  const session = await getWorkoutSession(db, id);
  if (!session) return null;

  const recordRows = await db.getAllAsync<{
    exercise_id: string;
    workout_set_id: string;
    record_type: NewRecord['recordType'];
    value: number;
    exercise_name: string;
  }>(
    `SELECT pr.exercise_id, pr.workout_set_id, pr.record_type, pr.value, e.name AS exercise_name
     FROM personal_records pr
     JOIN workout_sets ws ON ws.id = pr.workout_set_id
     JOIN workout_exercises we ON we.id = ws.workout_exercise_id
     JOIN exercises e ON e.id = pr.exercise_id
     WHERE we.workout_id = ?`,
    id,
  );

  // Comparable earlier session: same routine day if any, else same name.
  const prevRow = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM workouts
     WHERE status = 'completed' AND id <> ? AND started_at < ?
       AND (CASE WHEN ? IS NOT NULL THEN routine_day_id = ? ELSE name = ? END)
     ORDER BY started_at DESC LIMIT 1`,
    id,
    session.startedAt,
    session.routineDayId,
    session.routineDayId,
    session.name,
  );
  const prevSession = prevRow ? await getWorkoutSession(db, prevRow.id) : null;

  return {
    session,
    stats: statsOf(session),
    records: recordRows.map((r) => ({
      exerciseId: r.exercise_id,
      workoutSetId: r.workout_set_id,
      recordType: r.record_type,
      value: r.value,
      previous: null,
      exerciseName: r.exercise_name,
    })),
    previous: prevSession ? { ...statsOf(prevSession), localDate: prevSession.localDate } : null,
  };
}
