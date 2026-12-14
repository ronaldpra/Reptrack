import type { Db } from '@/database/types';
import { toBool } from '@/database/types';
import type { Equipment, ExerciseType, MuscleGroup } from '@/types/domain';
import type { Exercise } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { newId } from '@/utils/id';

type Row = {
  id: string;
  name: string;
  alt_name: string | null;
  primary_muscle: MuscleGroup;
  equipment: Equipment;
  exercise_type: ExerciseType;
  description: string | null;
  instructions: string | null;
  tips: string | null;
  common_mistakes: string | null;
  image_uri: string | null;
  is_custom: number;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
  secondary: string | null;
};

function map(row: Row): Exercise {
  return {
    id: row.id,
    name: row.name,
    altName: row.alt_name,
    primaryMuscle: row.primary_muscle,
    secondaryMuscles: row.secondary ? (row.secondary.split(',') as MuscleGroup[]) : [],
    equipment: row.equipment,
    exerciseType: row.exercise_type,
    description: row.description,
    instructions: row.instructions,
    tips: row.tips,
    commonMistakes: row.common_mistakes,
    imageUri: row.image_uri,
    isCustom: toBool(row.is_custom),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const SELECT = `
  SELECT e.*, (
    SELECT group_concat(muscle) FROM exercise_secondary_muscles WHERE exercise_id = e.id
  ) AS secondary
  FROM exercises e`;

/** All active exercises, sorted with Spanish collation. */
export async function listExercises(db: Db): Promise<Exercise[]> {
  const rows = await db.getAllAsync<Row>(`${SELECT} WHERE e.deleted_at IS NULL`);
  return rows.map(map).sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/** Includes soft-deleted exercises so history screens can still show their names. */
export async function getExercise(db: Db, id: string): Promise<Exercise | null> {
  const row = await db.getFirstAsync<Row>(`${SELECT} WHERE e.id = ?`, id);
  return row ? map(row) : null;
}

export type ExerciseInput = {
  name: string;
  altName: string | null;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  equipment: Equipment;
  exerciseType: ExerciseType;
  description: string | null;
  instructions: string | null;
  tips: string | null;
  commonMistakes: string | null;
  imageUri: string | null;
};

export class ExerciseNameTakenError extends Error {
  constructor(name: string) {
    super(`Ya existe un ejercicio llamado «${name}».`);
    this.name = 'ExerciseNameTakenError';
  }
}

async function assertNameFree(db: Db, name: string, exceptId: string | null): Promise<void> {
  const clash = await db.getFirstAsync<{ id: string }>(
    `SELECT id FROM exercises
     WHERE name = ? COLLATE NOCASE AND deleted_at IS NULL AND id IS NOT ?`,
    name,
    exceptId,
  );
  if (clash) throw new ExerciseNameTakenError(name);
}

async function writeSecondary(db: Db, id: string, input: ExerciseInput): Promise<void> {
  await db.runAsync('DELETE FROM exercise_secondary_muscles WHERE exercise_id = ?', id);
  for (const muscle of new Set(input.secondaryMuscles)) {
    if (muscle === input.primaryMuscle) continue;
    await db.runAsync(
      'INSERT INTO exercise_secondary_muscles (exercise_id, muscle) VALUES (?, ?)',
      id,
      muscle,
    );
  }
}

export async function createCustomExercise(db: Db, input: ExerciseInput): Promise<string> {
  const id = newId();
  const now = nowIso();
  const name = input.name.trim();
  await db.withTransactionAsync(async () => {
    await assertNameFree(db, name, null);
    await db.runAsync(
      `INSERT INTO exercises (id, name, alt_name, primary_muscle, equipment, exercise_type,
         description, instructions, tips, common_mistakes, image_uri, is_custom, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      id,
      name,
      input.altName,
      input.primaryMuscle,
      input.equipment,
      input.exerciseType,
      input.description,
      input.instructions,
      input.tips,
      input.commonMistakes,
      input.imageUri,
      now,
      now,
    );
    await writeSecondary(db, id, input);
  });
  return id;
}

export async function updateCustomExercise(
  db: Db,
  id: string,
  input: ExerciseInput,
): Promise<void> {
  const name = input.name.trim();
  await db.withTransactionAsync(async () => {
    await assertNameFree(db, name, id);
    const result = await db.runAsync(
      `UPDATE exercises SET name = ?, alt_name = ?, primary_muscle = ?, equipment = ?,
         exercise_type = ?, description = ?, instructions = ?, tips = ?, common_mistakes = ?,
         image_uri = ?, updated_at = ?
       WHERE id = ? AND is_custom = 1 AND deleted_at IS NULL`,
      name,
      input.altName,
      input.primaryMuscle,
      input.equipment,
      input.exerciseType,
      input.description,
      input.instructions,
      input.tips,
      input.commonMistakes,
      input.imageUri,
      nowIso(),
      id,
    );
    if (result.changes === 0) throw new Error('Solo se pueden editar ejercicios propios.');
    await writeSecondary(db, id, input);
  });
}

export type ExerciseUsage = { routines: number; workouts: number };

export async function getExerciseUsage(db: Db, id: string): Promise<ExerciseUsage> {
  const row = await db.getFirstAsync<ExerciseUsage>(
    `SELECT
       (SELECT COUNT(DISTINCT rd.routine_id) FROM routine_exercises re
          JOIN routine_days rd ON rd.id = re.routine_day_id WHERE re.exercise_id = ?) AS routines,
       (SELECT COUNT(DISTINCT workout_id) FROM workout_exercises WHERE exercise_id = ?) AS workouts`,
    id,
    id,
  );
  return row ?? { routines: 0, workouts: 0 };
}

export class ExerciseInUseError extends Error {
  constructor(routines: number) {
    super(
      `Este ejercicio está en ${routines} rutina${routines === 1 ? '' : 's'}. Quítalo de ellas antes de eliminarlo.`,
    );
    this.name = 'ExerciseInUseError';
  }
}

/**
 * Deletes a custom exercise.
 * - Blocked while any routine uses it.
 * - Soft-deleted when workout history references it (history keeps its name).
 * - Hard-deleted otherwise.
 * Returns the stored image path (if any) so the caller can remove the file.
 */
export async function deleteCustomExercise(db: Db, id: string): Promise<string | null> {
  let imagePath: string | null = null;
  await db.withTransactionAsync(async () => {
    const ex = await db.getFirstAsync<{ is_custom: number; image_uri: string | null }>(
      'SELECT is_custom, image_uri FROM exercises WHERE id = ? AND deleted_at IS NULL',
      id,
    );
    if (!ex || ex.is_custom !== 1) throw new Error('Solo se pueden eliminar ejercicios propios.');

    const usage = await getExerciseUsage(db, id);
    if (usage.routines > 0) throw new ExerciseInUseError(usage.routines);

    if (usage.workouts > 0) {
      await db.runAsync(
        'UPDATE exercises SET deleted_at = ?, updated_at = ? WHERE id = ?',
        nowIso(),
        nowIso(),
        id,
      );
    } else {
      await db.runAsync('DELETE FROM exercises WHERE id = ?', id);
      imagePath = ex.image_uri;
    }
  });
  return imagePath;
}
