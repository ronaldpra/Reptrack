/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { recommend } from '@/features/progression/engine';
import { getActiveRoutineTargets, getExerciseHistories } from '@/repositories/history';
import { createRoutine, getRoutineDetail } from '@/repositories/routines';
import {
  completeSet,
  finishWorkout,
  getWorkoutSession,
  startWorkoutFromDay,
} from '@/repositories/workouts';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

async function setup() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  await seedExerciseCatalog(db);
  const routineId = await createRoutine(db, {
    name: 'R',
    description: null,
    splitType: 'custom',
    days: [
      {
        name: 'A',
        weekday: null,
        exercises: [
          {
            exerciseId: 'bench_press_barbell',
            targetSets: 2,
            repMin: 8,
            repMax: 12,
            restSeconds: 90,
            targetRir: 2,
          },
        ],
      },
    ],
  });
  const dayId = (await getRoutineDetail(db, routineId))!.days[0]!.id;
  return { db, dayId };
}

async function session(
  db: Awaited<ReturnType<typeof setup>>['db'],
  dayId: string,
  weight: number,
  reps: number[],
) {
  const id = await startWorkoutFromDay(db, dayId);
  const sets = (await getWorkoutSession(db, id))!.exercises[0]!.sets;
  for (const [i, r] of reps.entries()) {
    await completeSet(db, sets[i]!.id, { weightKg: weight, reps: r, rir: 2 });
  }
  await finishWorkout(db, id);
  return id;
}

describe('exercise history', () => {
  it('returns recent sessions oldest-first with a per-exercise limit', async () => {
    const { db, dayId } = await setup();
    await session(db, dayId, 50, [10, 9]);
    await session(db, dayId, 50, [12, 12]);
    const third = await session(db, dayId, 52.5, [8, 8]);

    const all = (await getExerciseHistories(db, ['bench_press_barbell'])).get(
      'bench_press_barbell',
    )!;
    expect(all.map((s) => s.sets.map((x) => x.reps))).toEqual([
      [10, 9],
      [12, 12],
      [8, 8],
    ]);

    const limited = (
      await getExerciseHistories(db, ['bench_press_barbell'], { limit: 2, excludeWorkoutId: third })
    ).get('bench_press_barbell')!;
    expect(limited.map((s) => s.sets[0]!.reps)).toEqual([10, 12]);
    expect(limited[1]).toMatchObject({ repMin: 8, repMax: 12, targetRir: 2 });
  });

  it('feeds the engine end to end', async () => {
    const { db, dayId } = await setup();
    await session(db, dayId, 50, [12, 12]);
    const history = (await getExerciseHistories(db, ['bench_press_barbell'])).get(
      'bench_press_barbell',
    )!;
    const targets = await getActiveRoutineTargets(db, 'bench_press_barbell');
    expect(recommend(history, targets, 2.5)).toMatchObject({ action: 'increase', weightKg: 52.5 });
  });
});
