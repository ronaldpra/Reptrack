/**
 * @jest-environment node
 */
/// <reference types="node" />
import { createHash, randomUUID as mockRandomUUID } from 'node:crypto';

import { validateBackup } from '@/features/backup/validate';
import { buildBackup, importBackup, type ImportIO } from '@/repositories/backup';
import { upsertBodyMeasurement } from '@/repositories/bodyMeasurements';
import { createCustomExercise, listExercises } from '@/repositories/exercises';
import { saveProfile } from '@/repositories/profile';
import { addProgressPhoto } from '@/repositories/progressPhotos';
import { createRoutine, listRoutines } from '@/repositories/routines';
import { listWorkoutSummaries } from '@/repositories/stats';
import {
  addExercisesToWorkout,
  completeSet,
  finishWorkout,
  getWorkoutSession,
  startEmptyWorkout,
} from '@/repositories/workouts';
import type { SQLiteDatabase } from 'expo-sqlite';

import { LATEST_SCHEMA_VERSION, migrateDbIfNeeded } from '../migrations';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

const hash = async (t: string) => createHash('sha256').update(t).digest('hex');
const ALL = { from: null, to: '9999-12-31' };

function memoryIO(files = new Map<string, string>()): ImportIO & { files: Map<string, string> } {
  return {
    files,
    photoExists: (p) => files.has(p),
    writePhotoBase64: async (p, b) => {
      files.set(p, b);
    },
    deletePhoto: (p) => {
      files.delete(p);
    },
  };
}

async function freshDb() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  await seedExerciseCatalog(db);
  return db;
}

async function populated() {
  const db = await freshDb();
  await saveProfile(db, {
    name: 'Ana',
    age: 30,
    heightCm: 170,
    sex: 'female',
    experience: 'intermediate',
    goal: 'strength',
    trainingDays: [0, 3],
    equipment: ['barbell'],
    bodyWeightKg: 62,
  });
  const custom = await createCustomExercise(db, {
    name: 'Remo Meadows',
    altName: null,
    primaryMuscle: 'back',
    secondaryMuscles: ['biceps'],
    equipment: 'barbell',
    exerciseType: 'compound',
    description: null,
    instructions: null,
    tips: null,
    commonMistakes: null,
    imageUri: null,
  });
  await createRoutine(db, {
    name: 'Fuerza',
    description: null,
    splitType: 'custom',
    days: [
      {
        name: 'A',
        weekday: 0,
        exercises: [
          {
            exerciseId: custom,
            targetSets: 2,
            repMin: 5,
            repMax: 8,
            restSeconds: 120,
            targetRir: 2,
          },
        ],
      },
    ],
  });
  const w = await startEmptyWorkout(db);
  await addExercisesToWorkout(db, w, [custom, 'back_squat'], 1);
  const s = (await getWorkoutSession(db, w))!;
  for (const e of s.exercises)
    await completeSet(db, e.sets[0]!.id, { weightKg: 60, reps: 5, rir: 2 });
  await finishWorkout(db, w);
  await addProgressPhoto(db, {
    localDate: '2026-12-01',
    filePath: 'progress-photos/p1.jpg',
    pose: 'front',
    notes: null,
  });
  return db;
}

async function exportText(db: Awaited<ReturnType<typeof freshDb>>, withPhotos = false) {
  const file = await buildBackup(db, {
    schemaVersion: LATEST_SCHEMA_VERSION,
    hash,
    preferences: { weightUnit: 'kg' },
    readPhotoBase64: withPhotos ? async () => 'BASE64DATA' : undefined,
  });
  return JSON.stringify(file);
}

describe('backup', () => {
  it('round-trips into an empty install (replace) including embedded photos', async () => {
    const source = await populated();
    const text = await exportText(source, true);
    const v = await validateBackup(text, hash, LATEST_SCHEMA_VERSION);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.counts.workouts).toBe(1);
    expect(v.counts.exercises).toBe(1); // only custom exercises are exported

    const target = await freshDb();
    const io = memoryIO();
    const report = await importBackup(target, v.file, 'replace', io);
    expect(report.photosWritten).toBe(1);
    expect(io.files.get('progress-photos/p1.jpg')).toBe('BASE64DATA');
    expect((await listWorkoutSummaries(target, ALL))[0]).toMatchObject({
      volumeKg: 600,
      setCount: 2,
    });
    expect((await listRoutines(target))[0]).toMatchObject({ name: 'Fuerza', exerciseCount: 1 });
    expect((await listExercises(target)).some((e) => e.name === 'Remo Meadows')).toBe(true);
  });

  it('merging the same backup twice creates no duplicates', async () => {
    const source = await populated();
    const v = await validateBackup(await exportText(source), hash, LATEST_SCHEMA_VERSION);
    if (!v.ok) throw new Error(v.errors.join());
    const target = await freshDb();
    const io = memoryIO(new Map([['progress-photos/p1.jpg', 'x']]));
    const first = await importBackup(target, v.file, 'merge', io);
    const second = await importBackup(target, v.file, 'merge', io);
    expect(first.inserted.workout_sets).toBe(2);
    expect(second.inserted.workout_sets).toBe(0);
    expect(second.skipped.workouts).toBe(1);
    expect(await listWorkoutSummaries(target, ALL)).toHaveLength(1);
  });

  it('keeps local data on merge: profile, same-day measurement, active routine, same-name exercise', async () => {
    const source = await populated();
    await upsertBodyMeasurement(source, { bodyWeightKg: 63 }, '2026-12-10');
    const v = await validateBackup(await exportText(source), hash, LATEST_SCHEMA_VERSION);
    if (!v.ok) throw new Error(v.errors.join());

    const target = await freshDb();
    await saveProfile(target, {
      name: 'Local',
      age: null,
      heightCm: null,
      sex: null,
      experience: 'beginner',
      goal: 'hypertrophy',
      trainingDays: [1],
      equipment: [],
      bodyWeightKg: null,
    });
    await upsertBodyMeasurement(target, { bodyWeightKg: 70 }, '2026-12-10');
    await createRoutine(target, {
      name: 'Local',
      description: null,
      splitType: 'custom',
      days: [],
    });
    const localRemo = await createCustomExercise(target, {
      name: 'remo meadows',
      altName: null,
      primaryMuscle: 'back',
      secondaryMuscles: [],
      equipment: 'barbell',
      exerciseType: 'compound',
      description: null,
      instructions: null,
      tips: null,
      commonMistakes: null,
      imageUri: null,
    });

    await importBackup(target, v.file, 'merge', memoryIO());
    const profile = target.raw.prepare('SELECT name FROM user_profile').get() as { name: string };
    expect(profile.name).toBe('Local');
    const m = target.raw
      .prepare("SELECT body_weight_kg FROM body_measurements WHERE local_date = '2026-12-10'")
      .get() as { body_weight_kg: number };
    expect(m.body_weight_kg).toBe(70);
    const routines = await listRoutines(target);
    expect(routines.filter((r) => r.isActive).map((r) => r.name)).toEqual(['Local']);
    // The imported workout now points to the local same-name exercise.
    const ids = target.raw.prepare('SELECT exercise_id FROM workout_exercises').all() as {
      exercise_id: string;
    }[];
    expect(ids.map((r) => r.exercise_id)).toContain(localRemo);
    expect((await listExercises(target)).filter((e) => e.isCustom)).toHaveLength(1);
  });

  it('rejects tampered, foreign or inconsistent files', async () => {
    const source = await populated();
    const text = await exportText(source);
    const tampered = text.replace('"Fuerza"', '"Hackeado"');
    expect(await validateBackup(tampered, hash, LATEST_SCHEMA_VERSION)).toMatchObject({
      ok: false,
    });
    expect(await validateBackup('{"foo":1}', hash, LATEST_SCHEMA_VERSION)).toMatchObject({
      ok: false,
    });
    expect(await validateBackup('no json', hash, LATEST_SCHEMA_VERSION)).toMatchObject({
      ok: false,
    });
    const newer = JSON.parse(text);
    newer.schemaVersion = LATEST_SCHEMA_VERSION + 1;
    expect(await validateBackup(JSON.stringify(newer), hash, LATEST_SCHEMA_VERSION)).toMatchObject({
      ok: false,
    });

    const broken = JSON.parse(text);
    broken.data.workout_sets[0].workout_exercise_id = 'nope';
    broken.checksum = await hash(JSON.stringify(broken.data));
    const r = await validateBackup(JSON.stringify(broken), hash, LATEST_SCHEMA_VERSION);
    expect(r.ok).toBe(false);
  });

  it('rolls back everything when a row violates a constraint', async () => {
    const source = await populated();
    const file = JSON.parse(await exportText(source));
    file.data.workout_sets[0].reps = -5; // CHECK (reps BETWEEN 0 AND 200)
    file.checksum = await hash(JSON.stringify(file.data));
    const v = await validateBackup(JSON.stringify(file), hash, LATEST_SCHEMA_VERSION);
    if (!v.ok) throw new Error(v.errors.join());
    const target = await freshDb();
    await expect(importBackup(target, v.file, 'merge', memoryIO())).rejects.toThrow();
    expect(await listWorkoutSummaries(target, ALL)).toHaveLength(0);
    expect(await listRoutines(target)).toHaveLength(0);
  });
});
