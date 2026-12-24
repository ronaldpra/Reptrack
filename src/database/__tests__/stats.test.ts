/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { upsertBodyMeasurement } from '@/repositories/bodyMeasurements';
import {
  getBodyWeightSeries,
  getExerciseSeries,
  getMuscleDays,
  getMuscleStats,
  listExercisesForMuscle,
  listRecentRecords,
  listTrainedExercises,
  listWorkoutDates,
  listWorkoutSummaries,
} from '@/repositories/stats';
import {
  addExercisesToWorkout,
  completeSet,
  finishWorkout,
  getWorkoutSession,
  setSetType,
  startEmptyWorkout,
} from '@/repositories/workouts';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

const ALL = { from: null, to: '9999-12-31' };

async function setup() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  await seedExerciseCatalog(db);
  return db;
}

/** Bench (chest; secondary triceps + shoulders): one warm-up + 2 working sets. */
async function benchSession(db: Awaited<ReturnType<typeof setup>>, date: string, weight: number) {
  const id = await startEmptyWorkout(db, 'Pecho');
  db.raw.exec(
    `UPDATE workouts SET local_date = '${date}', started_at = '${date}T10:00:00Z' WHERE id = '${id}'`,
  );
  await addExercisesToWorkout(db, id, ['bench_press_barbell'], 3);
  const sets = (await getWorkoutSession(db, id))!.exercises[0]!.sets;
  await setSetType(db, sets[0]!.id, 'warmup');
  await completeSet(db, sets[0]!.id, { weightKg: 20, reps: 10, rir: null });
  await completeSet(db, sets[1]!.id, { weightKg: weight, reps: 8, rir: 2 });
  await completeSet(db, sets[2]!.id, { weightKg: weight, reps: 6, rir: 1 });
  await finishWorkout(db, id);
  return id;
}

describe('stats repository', () => {
  it('summarises workouts excluding warm-ups', async () => {
    const db = await setup();
    await benchSession(db, '2026-12-01', 100);
    const [s] = await listWorkoutSummaries(db, ALL);
    expect(s).toMatchObject({ localDate: '2026-12-01', volumeKg: 1400, setCount: 2 });
    expect(await listWorkoutDates(db)).toEqual(['2026-12-01']);
    expect(await listWorkoutSummaries(db, { from: '2026-12-02', to: '2026-12-31' })).toEqual([]);
  });

  it('counts primary sets as 1 and secondary as 0.5', async () => {
    const db = await setup();
    await benchSession(db, '2026-12-01', 100);
    await benchSession(db, '2026-12-03', 100);
    const stats = new Map((await getMuscleStats(db, ALL)).map((m) => [m.muscle, m]));
    expect(stats.get('chest')).toMatchObject({ sets: 4, volumeKg: 2800, days: 2 });
    expect(stats.get('triceps')).toMatchObject({ sets: 2, volumeKg: 0 });
    expect(stats.has('back')).toBe(false);
  });

  it('builds a per-session exercise series and usage list', async () => {
    const db = await setup();
    await benchSession(db, '2026-12-01', 100);
    await benchSession(db, '2026-12-08', 105);
    const series = await getExerciseSeries(db, 'bench_press_barbell');
    expect(series.map((p) => [p.localDate, p.topWeightKg, p.totalReps, p.sets])).toEqual([
      ['2026-12-01', 100, 14, 2],
      ['2026-12-08', 105, 14, 2],
    ]);
    expect(series[1]!.bestE1rmKg).toBeCloseTo(105 * (1 + 8 / 30), 5);
    const used = await listTrainedExercises(db, ALL);
    expect(used[0]).toMatchObject({ exerciseId: 'bench_press_barbell', sessions: 2, sets: 4 });
    expect((await listRecentRecords(db))[0]?.exerciseName).toBe('Press de banca con barra');
  });

  it('returns body weight in date order', async () => {
    const db = await setup();
    await upsertBodyMeasurement(db, { bodyWeightKg: 81 }, '2026-12-10');
    await upsertBodyMeasurement(db, { waistCm: 80 }, '2026-12-12');
    await upsertBodyMeasurement(db, { bodyWeightKg: 80.2 }, '2026-12-01');
    expect(await getBodyWeightSeries(db, ALL)).toEqual([
      { localDate: '2026-12-01', weightKg: 80.2 },
      { localDate: '2026-12-10', weightKg: 81 },
    ]);
  });
});

describe('muscle detail queries', () => {
  it('weights secondary sets by half and lists related exercises', async () => {
    const db = await setup();
    await benchSession(db, '2026-12-01', 100);
    expect(await getMuscleDays(db, 'triceps', ALL)).toEqual([
      { localDate: '2026-12-01', sets: 1, volumeKg: 0 },
    ]);
    expect(await getMuscleDays(db, 'chest', ALL)).toEqual([
      { localDate: '2026-12-01', sets: 2, volumeKg: 1400 },
    ]);
    const related = await listExercisesForMuscle(db, 'triceps', ALL);
    expect(related).toMatchObject([
      { exerciseId: 'bench_press_barbell', isPrimary: false, sets: 2 },
    ]);
    expect(await getMuscleDays(db, 'calves', ALL)).toEqual([]);
  });
});
