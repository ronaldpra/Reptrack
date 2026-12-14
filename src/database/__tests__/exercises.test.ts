/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { normalizeText } from '@/features/exercises/filter';
import {
  createCustomExercise,
  deleteCustomExercise,
  ExerciseInUseError,
  ExerciseNameTakenError,
  getExercise,
  listExercises,
  updateCustomExercise,
  type ExerciseInput,
} from '@/repositories/exercises';
import { EQUIPMENT, EXERCISE_TYPES, MUSCLE_GROUPS } from '@/types/domain';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { EXERCISE_CATALOG } from '../seed/catalog';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

async function setup(seed = true) {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  if (seed) await seedExerciseCatalog(db);
  return db;
}

const CUSTOM: ExerciseInput = {
  name: 'Remo Meadows',
  altName: null,
  primaryMuscle: 'back',
  secondaryMuscles: ['biceps', 'back'],
  equipment: 'barbell',
  exerciseType: 'compound',
  description: null,
  instructions: null,
  tips: null,
  commonMistakes: null,
  imageUri: null,
};

describe('exercise catalogue data', () => {
  it('has unique ids and unique (accent/case-insensitive) names', () => {
    const ids = EXERCISE_CATALOG.map((e) => e.id);
    const names = EXERCISE_CATALOG.map((e) => normalizeText(e.name));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(names).size).toBe(names.length);
  });

  it('uses valid enums and complete content', () => {
    for (const ex of EXERCISE_CATALOG) {
      expect(MUSCLE_GROUPS).toContain(ex.primary);
      expect(EQUIPMENT).toContain(ex.equipment);
      expect(EXERCISE_TYPES).toContain(ex.type);
      ex.secondary.forEach((m) => expect(MUSCLE_GROUPS).toContain(m));
      expect(ex.secondary).not.toContain(ex.primary);
      expect(ex.id).toMatch(/^[a-z0-9_]+$/);
      expect(ex.description.length).toBeGreaterThan(10);
      expect(ex.steps.length).toBeGreaterThanOrEqual(2);
      expect(ex.tips.length).toBeGreaterThanOrEqual(1);
      expect(ex.mistakes.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('covers every muscle group', () => {
    const covered = new Set(EXERCISE_CATALOG.map((e) => e.primary));
    for (const m of MUSCLE_GROUPS) expect(covered).toContain(m);
  });
});

describe('seedExerciseCatalog', () => {
  it('inserts the whole catalogue once', async () => {
    const db = await setup();
    await seedExerciseCatalog(db);
    const list = await listExercises(db);
    expect(list).toHaveLength(EXERCISE_CATALOG.length);
    const bench = list.find((e) => e.id === 'bench_press_barbell');
    expect(bench?.secondaryMuscles.sort()).toEqual(['shoulders', 'triceps']);
    expect(bench?.instructions?.split('\n').length).toBeGreaterThan(1);
  });

  it('skips a built-in whose name a custom exercise already uses', async () => {
    const db = await setup(false);
    await createCustomExercise(db, { ...CUSTOM, name: 'press de banca con barra' });
    await seedExerciseCatalog(db);
    const list = await listExercises(db);
    expect(list).toHaveLength(EXERCISE_CATALOG.length);
    expect(list.find((e) => e.id === 'bench_press_barbell')).toBeUndefined();
  });
});

describe('custom exercises', () => {
  it('creates, reads and updates a custom exercise', async () => {
    const db = await setup();
    const id = await createCustomExercise(db, CUSTOM);
    const ex = await getExercise(db, id);
    expect(ex).toMatchObject({
      name: 'Remo Meadows',
      isCustom: true,
      secondaryMuscles: ['biceps'],
    });

    await updateCustomExercise(db, id, { ...CUSTOM, name: 'Remo Meadows (landmine)' });
    expect((await getExercise(db, id))?.name).toBe('Remo Meadows (landmine)');
  });

  it('rejects duplicate names, including built-ins', async () => {
    const db = await setup();
    await expect(createCustomExercise(db, { ...CUSTOM, name: 'DOMINADAS' })).rejects.toBeInstanceOf(
      ExerciseNameTakenError,
    );
  });

  it('refuses to edit or delete built-in exercises', async () => {
    const db = await setup();
    await expect(updateCustomExercise(db, 'pull_up', CUSTOM)).rejects.toThrow();
    await expect(deleteCustomExercise(db, 'pull_up')).rejects.toThrow();
  });

  it('hard-deletes unused, soft-deletes when in history, blocks when in a routine', async () => {
    const db = await setup();
    const now = new Date().toISOString();

    const unused = await createCustomExercise(db, { ...CUSTOM, imageUri: 'exercise-images/a.jpg' });
    expect(await deleteCustomExercise(db, unused)).toBe('exercise-images/a.jpg');
    expect(await getExercise(db, unused)).toBeNull();

    const inHistory = await createCustomExercise(db, { ...CUSTOM, name: 'Histórico' });
    db.raw.exec(`
      INSERT INTO workouts (id, name, status, started_at, local_date, created_at, updated_at)
      VALUES ('w', 'W', 'in_progress', '${now}', '2026-12-14', '${now}', '${now}');
      INSERT INTO workout_exercises (id, workout_id, exercise_id, position, created_at, updated_at)
      VALUES ('we', 'w', '${inHistory}', 0, '${now}', '${now}');
    `);
    await deleteCustomExercise(db, inHistory);
    expect((await listExercises(db)).some((e) => e.id === inHistory)).toBe(false);
    expect((await getExercise(db, inHistory))?.name).toBe('Histórico');
    // Name is free again once soft-deleted.
    await expect(createCustomExercise(db, { ...CUSTOM, name: 'Histórico' })).resolves.toBeTruthy();

    const inRoutine = await createCustomExercise(db, { ...CUSTOM, name: 'En rutina' });
    db.raw.exec(`
      INSERT INTO routines (id, name, created_at, updated_at) VALUES ('r', 'R', '${now}', '${now}');
      INSERT INTO routine_days (id, routine_id, name, position, created_at, updated_at)
      VALUES ('d', 'r', 'Día 1', 0, '${now}', '${now}');
      INSERT INTO routine_exercises (id, routine_day_id, exercise_id, position, created_at, updated_at)
      VALUES ('re', 'd', '${inRoutine}', 0, '${now}', '${now}');
    `);
    await expect(deleteCustomExercise(db, inRoutine)).rejects.toBeInstanceOf(ExerciseInUseError);
  });
});
