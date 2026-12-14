/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { getLatestBodyWeightKg, upsertBodyMeasurement } from '@/repositories/bodyMeasurements';
import { getProfile, saveProfile, type ProfileInput } from '@/repositories/profile';
import { getSetting, setSetting } from '@/repositories/settings';
import type { SQLiteDatabase } from 'expo-sqlite';

import { LATEST_SCHEMA_VERSION, migrateDbIfNeeded } from '../migrations';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

const NOW = '2026-12-14T10:00:00.000Z';

async function setup() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  return db;
}

const PROFILE: ProfileInput = {
  name: '  Ronald ',
  age: 30,
  heightCm: 178,
  sex: null,
  experience: 'intermediate',
  goal: 'hypertrophy',
  trainingDays: [0, 2, 4, 4],
  equipment: ['barbell', 'dumbbell'],
  bodyWeightKg: 80,
};

describe('migrations', () => {
  it('reaches latest version and is idempotent', async () => {
    const db = await setup();
    await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
    const row = db.raw.prepare('PRAGMA user_version').get() as { user_version: number };
    expect(row.user_version).toBe(LATEST_SCHEMA_VERSION);
  });

  it('creates every required table', async () => {
    const db = await setup();
    const names = (
      db.raw.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as {
        name: string;
      }[]
    ).map((r) => r.name);
    for (const t of [
      'user_profile',
      'exercises',
      'routines',
      'routine_days',
      'routine_exercises',
      'workouts',
      'workout_exercises',
      'workout_sets',
      'body_measurements',
      'progress_photos',
      'personal_records',
      'achievements',
      'exercise_ranks',
      'app_settings',
    ]) {
      expect(names).toContain(t);
    }
  });
});

describe('constraints', () => {
  function insertExercise(db: ReturnType<typeof createTestDb>, id: string, name: string) {
    db.raw
      .prepare(
        `INSERT INTO exercises (id, name, primary_muscle, equipment, exercise_type, created_at, updated_at)
         VALUES (?, ?, 'chest', 'barbell', 'compound', ?, ?)`,
      )
      .run(id, name, NOW, NOW);
  }

  it('rejects duplicate active exercise names (case-insensitive)', async () => {
    const db = await setup();
    insertExercise(db, 'a', 'Press de banca');
    expect(() => insertExercise(db, 'b', 'press DE banca')).toThrow();
  });

  it('rejects invalid enum values', async () => {
    const db = await setup();
    expect(() =>
      db.raw
        .prepare(
          `INSERT INTO exercises (id, name, primary_muscle, equipment, exercise_type, created_at, updated_at)
           VALUES ('x', 'X', 'neck', 'barbell', 'compound', ?, ?)`,
        )
        .run(NOW, NOW),
    ).toThrow();
  });

  it('allows only one in-progress workout', async () => {
    const db = await setup();
    const insert = db.raw.prepare(
      `INSERT INTO workouts (id, name, status, started_at, local_date, created_at, updated_at)
       VALUES (?, 'W', 'in_progress', ?, '2026-12-14', ?, ?)`,
    );
    insert.run('w1', NOW, NOW, NOW);
    expect(() => insert.run('w2', NOW, NOW, NOW)).toThrow();
  });

  it('rejects completed sets without weight/reps', async () => {
    const db = await setup();
    insertExercise(db, 'e', 'Sentadilla');
    db.raw.exec(`
      INSERT INTO workouts (id, name, status, started_at, local_date, created_at, updated_at)
      VALUES ('w', 'W', 'in_progress', '${NOW}', '2026-12-14', '${NOW}', '${NOW}');
      INSERT INTO workout_exercises (id, workout_id, exercise_id, position, created_at, updated_at)
      VALUES ('we', 'w', 'e', 0, '${NOW}', '${NOW}');
    `);
    expect(() =>
      db.raw
        .exec(`INSERT INTO workout_sets (id, workout_exercise_id, position, is_completed, completed_at, created_at, updated_at)
                   VALUES ('s', 'we', 0, 1, '${NOW}', '${NOW}', '${NOW}')`),
    ).toThrow();
  });

  it('cascades workout deletion and blocks deleting exercises in use', async () => {
    const db = await setup();
    insertExercise(db, 'e', 'Sentadilla');
    db.raw.exec(`
      INSERT INTO workouts (id, name, status, started_at, local_date, created_at, updated_at)
      VALUES ('w', 'W', 'in_progress', '${NOW}', '2026-12-14', '${NOW}', '${NOW}');
      INSERT INTO workout_exercises (id, workout_id, exercise_id, position, created_at, updated_at)
      VALUES ('we', 'w', 'e', 0, '${NOW}', '${NOW}');
      INSERT INTO workout_sets (id, workout_exercise_id, position, weight_kg, reps, is_completed, completed_at, created_at, updated_at)
      VALUES ('s', 'we', 0, 100, 5, 1, '${NOW}', '${NOW}', '${NOW}');
    `);
    expect(() => db.raw.exec("DELETE FROM exercises WHERE id = 'e'")).toThrow();
    db.raw.exec("DELETE FROM workouts WHERE id = 'w'");
    const count = db.raw.prepare('SELECT COUNT(*) AS n FROM workout_sets').get() as { n: number };
    expect(count.n).toBe(0);
  });
});

describe('repositories', () => {
  it('saves and reads the profile with days, equipment and weight', async () => {
    const db = await setup();
    expect(await getProfile(db)).toBeNull();

    await saveProfile(db, PROFILE);
    const profile = await getProfile(db);
    expect(profile).toMatchObject({
      name: 'Ronald',
      age: 30,
      trainingDays: [0, 2, 4],
      equipment: ['barbell', 'dumbbell'],
      bodyWeightKg: 80,
    });

    await saveProfile(db, { ...PROFILE, trainingDays: [1], equipment: [], bodyWeightKg: null });
    const updated = await getProfile(db);
    expect(updated?.trainingDays).toEqual([1]);
    expect(updated?.equipment).toEqual([]);
    expect(updated?.bodyWeightKg).toBe(80);
  });

  it('rolls back the whole profile save on error', async () => {
    const db = await setup();
    await expect(saveProfile(db, { ...PROFILE, bodyWeightKg: 5 })).rejects.toThrow();
    expect(await getProfile(db)).toBeNull();
  });

  it('merges measurements of the same day instead of duplicating', async () => {
    const db = await setup();
    await upsertBodyMeasurement(db, { bodyWeightKg: 80 }, '2026-12-01');
    await upsertBodyMeasurement(db, { waistCm: 82 }, '2026-12-01');
    await upsertBodyMeasurement(db, { bodyWeightKg: 79.5 }, '2026-12-10');

    const rows = db.raw
      .prepare(
        'SELECT local_date, body_weight_kg, waist_cm FROM body_measurements ORDER BY local_date',
      )
      .all();
    expect(rows).toEqual([
      { local_date: '2026-12-01', body_weight_kg: 80, waist_cm: 82 },
      { local_date: '2026-12-10', body_weight_kg: 79.5, waist_cm: null },
    ]);
    expect(await getLatestBodyWeightKg(db)).toBe(79.5);
  });

  it('upserts settings', async () => {
    const db = await setup();
    expect(await getSetting(db, 'exercise_catalog_version')).toBeNull();
    await setSetting(db, 'exercise_catalog_version', '1');
    await setSetting(db, 'exercise_catalog_version', '2');
    expect(await getSetting(db, 'exercise_catalog_version')).toBe('2');
  });
});
