import type { Db } from '@/database/types';
import { fromBool, toBool } from '@/database/types';
import type { Equipment, MuscleGroup, Weekday } from '@/types/domain';
import type { Routine, RoutineDay, RoutineExercise, SplitType } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { newId } from '@/utils/id';

// ───────────── Row mapping ─────────────

type RoutineRow = {
  id: string;
  name: string;
  description: string | null;
  split_type: SplitType;
  is_active: number;
  position: number;
  created_at: string;
  updated_at: string;
};

type DayRow = {
  id: string;
  routine_id: string;
  name: string;
  position: number;
  weekday: Weekday | null;
  notes: string | null;
};

type RoutineExerciseRow = {
  id: string;
  routine_day_id: string;
  exercise_id: string;
  position: number;
  target_sets: number;
  rep_min: number;
  rep_max: number;
  rest_seconds: number;
  target_rir: number | null;
  superset_group: string | null;
  notes: string | null;
  exercise_name: string;
  primary_muscle: MuscleGroup;
  equipment: Equipment;
};

function mapRoutine(r: RoutineRow): Routine {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    splitType: r.split_type,
    isActive: toBool(r.is_active),
    position: r.position,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapDay(r: DayRow): RoutineDay {
  return {
    id: r.id,
    routineId: r.routine_id,
    name: r.name,
    position: r.position,
    weekday: r.weekday,
    notes: r.notes,
  };
}

/** Routine exercise joined with the display fields of its library exercise. */
export type RoutineExerciseDetail = RoutineExercise & {
  exerciseName: string;
  primaryMuscle: MuscleGroup;
  equipment: Equipment;
};

function mapRoutineExercise(r: RoutineExerciseRow): RoutineExerciseDetail {
  return {
    id: r.id,
    routineDayId: r.routine_day_id,
    exerciseId: r.exercise_id,
    position: r.position,
    targetSets: r.target_sets,
    repMin: r.rep_min,
    repMax: r.rep_max,
    restSeconds: r.rest_seconds,
    targetRir: r.target_rir,
    supersetGroup: r.superset_group,
    notes: r.notes,
    exerciseName: r.exercise_name,
    primaryMuscle: r.primary_muscle,
    equipment: r.equipment,
  };
}

const ROUTINE_EXERCISE_SELECT = `
  SELECT re.*, e.name AS exercise_name, e.primary_muscle, e.equipment
  FROM routine_exercises re JOIN exercises e ON e.id = re.exercise_id`;

// ───────────── Queries ─────────────

export type RoutineSummary = Routine & { dayCount: number; exerciseCount: number };

export async function listRoutines(db: Db): Promise<RoutineSummary[]> {
  const rows = await db.getAllAsync<RoutineRow & { day_count: number; exercise_count: number }>(
    `SELECT r.*,
       (SELECT COUNT(*) FROM routine_days d WHERE d.routine_id = r.id) AS day_count,
       (SELECT COUNT(*) FROM routine_exercises re JOIN routine_days d ON d.id = re.routine_day_id
          WHERE d.routine_id = r.id) AS exercise_count
     FROM routines r
     ORDER BY r.is_active DESC, r.position, r.created_at`,
  );
  return rows.map((r) => ({
    ...mapRoutine(r),
    dayCount: r.day_count,
    exerciseCount: r.exercise_count,
  }));
}

export type RoutineDayDetail = RoutineDay & { exercises: RoutineExerciseDetail[] };
export type RoutineDetail = Routine & { days: RoutineDayDetail[] };

export async function getRoutineDetail(db: Db, id: string): Promise<RoutineDetail | null> {
  const routine = await db.getFirstAsync<RoutineRow>('SELECT * FROM routines WHERE id = ?', id);
  if (!routine) return null;
  const [days, exercises] = await Promise.all([
    db.getAllAsync<DayRow>('SELECT * FROM routine_days WHERE routine_id = ? ORDER BY position', id),
    db.getAllAsync<RoutineExerciseRow>(
      `${ROUTINE_EXERCISE_SELECT}
       JOIN routine_days d ON d.id = re.routine_day_id
       WHERE d.routine_id = ? ORDER BY re.position`,
      id,
    ),
  ]);
  const byDay = new Map<string, RoutineExerciseDetail[]>();
  for (const row of exercises) {
    const list = byDay.get(row.routine_day_id) ?? [];
    list.push(mapRoutineExercise(row));
    byDay.set(row.routine_day_id, list);
  }
  return {
    ...mapRoutine(routine),
    days: days.map((d) => ({ ...mapDay(d), exercises: byDay.get(d.id) ?? [] })),
  };
}

export async function getRoutineDay(db: Db, dayId: string): Promise<RoutineDayDetail | null> {
  const day = await db.getFirstAsync<DayRow>('SELECT * FROM routine_days WHERE id = ?', dayId);
  if (!day) return null;
  const exercises = await db.getAllAsync<RoutineExerciseRow>(
    `${ROUTINE_EXERCISE_SELECT} WHERE re.routine_day_id = ? ORDER BY re.position`,
    dayId,
  );
  return { ...mapDay(day), exercises: exercises.map(mapRoutineExercise) };
}

export async function getRoutineExercise(
  db: Db,
  id: string,
): Promise<RoutineExerciseDetail | null> {
  const row = await db.getFirstAsync<RoutineExerciseRow>(
    `${ROUTINE_EXERCISE_SELECT} WHERE re.id = ?`,
    id,
  );
  return row ? mapRoutineExercise(row) : null;
}

/** Day of the active routine scheduled for `weekday`, if any. */
export async function getScheduledDay(
  db: Db,
  weekday: Weekday,
): Promise<(RoutineDayDetail & { routineName: string }) | null> {
  const row = await db.getFirstAsync<{ id: string; routine_name: string }>(
    `SELECT d.id, r.name AS routine_name FROM routine_days d
     JOIN routines r ON r.id = d.routine_id
     WHERE r.is_active = 1 AND d.weekday = ? ORDER BY d.position LIMIT 1`,
    weekday,
  );
  if (!row) return null;
  const day = await getRoutineDay(db, row.id);
  return day ? { ...day, routineName: row.routine_name } : null;
}

// ───────────── Routine writes ─────────────

export type ExerciseTargets = {
  targetSets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  targetRir: number | null;
};

export type NewRoutineDay = {
  name: string;
  weekday: Weekday | null;
  notes?: string | null;
  exercises: ({
    exerciseId: string;
    supersetGroup?: string | null;
    notes?: string | null;
  } & ExerciseTargets)[];
};

export type NewRoutine = {
  name: string;
  description: string | null;
  splitType: SplitType;
  days: NewRoutineDay[];
};

async function insertDay(
  db: Db,
  routineId: string,
  day: NewRoutineDay,
  position: number,
  now: string,
): Promise<string> {
  const dayId = newId();
  await db.runAsync(
    `INSERT INTO routine_days (id, routine_id, name, position, weekday, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    dayId,
    routineId,
    day.name.trim(),
    position,
    day.weekday,
    day.notes ?? null,
    now,
    now,
  );
  for (const [i, ex] of day.exercises.entries()) {
    await db.runAsync(
      `INSERT INTO routine_exercises (id, routine_day_id, exercise_id, position, target_sets,
         rep_min, rep_max, rest_seconds, target_rir, superset_group, notes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      newId(),
      dayId,
      ex.exerciseId,
      i,
      ex.targetSets,
      ex.repMin,
      ex.repMax,
      ex.restSeconds,
      ex.targetRir,
      ex.supersetGroup ?? null,
      ex.notes ?? null,
      now,
      now,
    );
  }
  return dayId;
}

export async function createRoutine(db: Db, input: NewRoutine): Promise<string> {
  const id = newId();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const pos = await db.getFirstAsync<{ next: number }>(
      'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM routines',
    );
    const hasActive = await db.getFirstAsync('SELECT 1 FROM routines WHERE is_active = 1');
    await db.runAsync(
      `INSERT INTO routines (id, name, description, split_type, is_active, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      input.name.trim(),
      input.description,
      input.splitType,
      // The first routine becomes active automatically so "today" works out of the box.
      fromBool(!hasActive),
      pos?.next ?? 0,
      now,
      now,
    );
    for (const [i, day] of input.days.entries()) await insertDay(db, id, day, i, now);
  });
  return id;
}

export async function updateRoutineInfo(
  db: Db,
  id: string,
  info: { name: string; description: string | null },
): Promise<void> {
  await db.runAsync(
    'UPDATE routines SET name = ?, description = ?, updated_at = ? WHERE id = ?',
    info.name.trim(),
    info.description,
    nowIso(),
    id,
  );
}

/** Workouts keep their history: routine_id/routine_day_id become NULL (ON DELETE SET NULL). */
export async function deleteRoutine(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM routines WHERE id = ?', id);
}

export async function setActiveRoutine(db: Db, id: string | null): Promise<void> {
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE routines SET is_active = 0 WHERE is_active = 1');
    if (id) await db.runAsync('UPDATE routines SET is_active = 1 WHERE id = ?', id);
  });
}

/** Deep copy (days + exercises). The copy is inactive and keeps no weekday assignments. */
export async function duplicateRoutine(db: Db, id: string): Promise<string> {
  const source = await getRoutineDetail(db, id);
  if (!source) throw new Error('Rutina no encontrada');
  const newRoutineId = newId();
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const pos = await db.getFirstAsync<{ next: number }>(
      'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM routines',
    );
    await db.runAsync(
      `INSERT INTO routines (id, name, description, split_type, is_active, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?)`,
      newRoutineId,
      `${source.name} (copia)`.slice(0, 60),
      source.description,
      source.splitType,
      pos?.next ?? 0,
      now,
      now,
    );
    for (const [i, day] of source.days.entries()) {
      await insertDay(db, newRoutineId, { ...day, weekday: null }, i, now);
    }
  });
  return newRoutineId;
}

// ───────────── Day writes ─────────────

export async function addRoutineDay(db: Db, routineId: string, name: string): Promise<string> {
  let dayId = '';
  await db.withTransactionAsync(async () => {
    const pos = await db.getFirstAsync<{ next: number }>(
      'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM routine_days WHERE routine_id = ?',
      routineId,
    );
    dayId = await insertDay(
      db,
      routineId,
      { name, weekday: null, exercises: [] },
      pos?.next ?? 0,
      nowIso(),
    );
    await touchRoutine(db, routineId);
  });
  return dayId;
}

/**
 * Updates a day. A weekday can belong to only one day per routine:
 * assigning it here clears it from the routine's other days.
 */
export async function updateRoutineDay(
  db: Db,
  dayId: string,
  patch: { name: string; weekday: Weekday | null; notes: string | null },
): Promise<void> {
  await db.withTransactionAsync(async () => {
    const day = await db.getFirstAsync<{ routine_id: string }>(
      'SELECT routine_id FROM routine_days WHERE id = ?',
      dayId,
    );
    if (!day) throw new Error('Día no encontrado');
    if (patch.weekday !== null) {
      await db.runAsync(
        'UPDATE routine_days SET weekday = NULL WHERE routine_id = ? AND weekday = ? AND id <> ?',
        day.routine_id,
        patch.weekday,
        dayId,
      );
    }
    await db.runAsync(
      'UPDATE routine_days SET name = ?, weekday = ?, notes = ?, updated_at = ? WHERE id = ?',
      patch.name.trim(),
      patch.weekday,
      patch.notes,
      nowIso(),
      dayId,
    );
    await touchRoutine(db, day.routine_id);
  });
}

export async function deleteRoutineDay(db: Db, dayId: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    const day = await db.getFirstAsync<{ routine_id: string }>(
      'SELECT routine_id FROM routine_days WHERE id = ?',
      dayId,
    );
    if (!day) return;
    await db.runAsync('DELETE FROM routine_days WHERE id = ?', dayId);
    await compactPositions(db, 'routine_days', 'routine_id', day.routine_id);
    await touchRoutine(db, day.routine_id);
  });
}

export async function reorderRoutineDays(
  db: Db,
  routineId: string,
  orderedDayIds: string[],
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [i, id] of orderedDayIds.entries()) {
      await db.runAsync(
        'UPDATE routine_days SET position = ? WHERE id = ? AND routine_id = ?',
        i,
        id,
        routineId,
      );
    }
    await touchRoutine(db, routineId);
  });
}

// ───────────── Routine exercise writes ─────────────

export async function addExercisesToDay(
  db: Db,
  dayId: string,
  items: { exerciseId: string; targets: ExerciseTargets }[],
): Promise<void> {
  if (items.length === 0) return;
  const now = nowIso();
  await db.withTransactionAsync(async () => {
    const pos = await db.getFirstAsync<{ next: number }>(
      'SELECT COALESCE(MAX(position) + 1, 0) AS next FROM routine_exercises WHERE routine_day_id = ?',
      dayId,
    );
    let position = pos?.next ?? 0;
    for (const { exerciseId, targets } of items) {
      await db.runAsync(
        `INSERT INTO routine_exercises (id, routine_day_id, exercise_id, position, target_sets,
           rep_min, rep_max, rest_seconds, target_rir, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        newId(),
        dayId,
        exerciseId,
        position++,
        targets.targetSets,
        targets.repMin,
        targets.repMax,
        targets.restSeconds,
        targets.targetRir,
        now,
        now,
      );
    }
    await touchRoutineOfDay(db, dayId);
  });
}

export async function updateRoutineExercise(
  db: Db,
  id: string,
  patch: ExerciseTargets & { notes: string | null },
): Promise<void> {
  await db.runAsync(
    `UPDATE routine_exercises SET target_sets = ?, rep_min = ?, rep_max = ?, rest_seconds = ?,
       target_rir = ?, notes = ?, updated_at = ? WHERE id = ?`,
    patch.targetSets,
    patch.repMin,
    patch.repMax,
    patch.restSeconds,
    patch.targetRir,
    patch.notes,
    nowIso(),
    id,
  );
}

export async function removeRoutineExercise(db: Db, id: string): Promise<void> {
  await db.withTransactionAsync(async () => {
    const row = await db.getFirstAsync<{ routine_day_id: string }>(
      'SELECT routine_day_id FROM routine_exercises WHERE id = ?',
      id,
    );
    if (!row) return;
    await db.runAsync('DELETE FROM routine_exercises WHERE id = ?', id);
    await compactPositions(db, 'routine_exercises', 'routine_day_id', row.routine_day_id);
    await clearSingletonSupersets(db, row.routine_day_id);
    await touchRoutineOfDay(db, row.routine_day_id);
  });
}

/** Persists order and superset grouping of a day in one transaction. */
export async function saveDayLayout(
  db: Db,
  dayId: string,
  items: { id: string; supersetGroup: string | null }[],
): Promise<void> {
  await db.withTransactionAsync(async () => {
    for (const [i, item] of items.entries()) {
      await db.runAsync(
        `UPDATE routine_exercises SET position = ?, superset_group = ?, updated_at = ?
         WHERE id = ? AND routine_day_id = ?`,
        i,
        item.supersetGroup,
        nowIso(),
        item.id,
        dayId,
      );
    }
    await touchRoutineOfDay(db, dayId);
  });
}

// ───────────── Helpers ─────────────

async function touchRoutine(db: Db, routineId: string): Promise<void> {
  await db.runAsync('UPDATE routines SET updated_at = ? WHERE id = ?', nowIso(), routineId);
}

async function touchRoutineOfDay(db: Db, dayId: string): Promise<void> {
  await db.runAsync(
    'UPDATE routines SET updated_at = ? WHERE id = (SELECT routine_id FROM routine_days WHERE id = ?)',
    nowIso(),
    dayId,
  );
}

/** Rewrites positions as 0..n-1 after a deletion. Table/column names are internal constants. */
async function compactPositions(
  db: Db,
  table: 'routine_days' | 'routine_exercises',
  parentColumn: 'routine_id' | 'routine_day_id',
  parentId: string,
): Promise<void> {
  const rows = await db.getAllAsync<{ id: string }>(
    `SELECT id FROM ${table} WHERE ${parentColumn} = ? ORDER BY position`,
    parentId,
  );
  for (const [i, row] of rows.entries()) {
    await db.runAsync(`UPDATE ${table} SET position = ? WHERE id = ?`, i, row.id);
  }
}

/** A superset with a single member is not a superset. */
async function clearSingletonSupersets(db: Db, dayId: string): Promise<void> {
  await db.runAsync(
    `UPDATE routine_exercises SET superset_group = NULL
     WHERE routine_day_id = ? AND superset_group IN (
       SELECT superset_group FROM routine_exercises
       WHERE routine_day_id = ? AND superset_group IS NOT NULL
       GROUP BY superset_group HAVING COUNT(*) = 1)`,
    dayId,
    dayId,
  );
}
