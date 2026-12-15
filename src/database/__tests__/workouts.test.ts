/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { createRoutine, getRoutineDetail } from '@/repositories/routines';
import {
  addExercisesToWorkout,
  addSet,
  completeSet,
  discardWorkout,
  EmptyWorkoutError,
  finishWorkout,
  getInProgressWorkoutId,
  getPreviousPerformance,
  getWorkoutSession,
  getWorkoutSummary,
  pauseWorkout,
  removeSet,
  resumeWorkout,
  saveSetValues,
  startEmptyWorkout,
  startWorkoutFromDay,
  WorkoutInProgressError,
} from '@/repositories/workouts';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

const T = { targetSets: 3, repMin: 8, repMax: 12, restSeconds: 90, targetRir: 2 };

async function setup() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  await seedExerciseCatalog(db);
  const routineId = await createRoutine(db, {
    name: 'PPL',
    description: null,
    splitType: 'push_pull_legs',
    days: [
      {
        name: 'Push',
        weekday: null,
        exercises: [
          { exerciseId: 'bench_press_barbell', ...T },
          { exerciseId: 'triceps_pushdown', ...T, targetSets: 2, supersetGroup: 'A' },
          { exerciseId: 'lateral_raise_dumbbell', ...T, targetSets: 2, supersetGroup: 'A' },
        ],
      },
    ],
  });
  const dayId = (await getRoutineDetail(db, routineId))!.days[0]!.id;
  return { db, dayId };
}

async function logAll(
  db: Awaited<ReturnType<typeof setup>>['db'],
  workoutId: string,
  weight: number,
  reps: number,
) {
  const s = (await getWorkoutSession(db, workoutId))!;
  for (const ex of s.exercises) {
    for (const set of ex.sets) await completeSet(db, set.id, { weightKg: weight, reps, rir: 2 });
  }
}

describe('workout session lifecycle', () => {
  it('starts from a routine day snapshotting targets, sets and supersets', async () => {
    const { db, dayId } = await setup();
    const id = await startWorkoutFromDay(db, dayId);
    const s = await getWorkoutSession(db, id);
    expect(s).toMatchObject({ name: 'Push', status: 'in_progress', routineDayId: dayId });
    expect(
      s!.exercises.map((e) => [e.exerciseId, e.sets.length, e.supersetGroup, e.repMax]),
    ).toEqual([
      ['bench_press_barbell', 3, null, 12],
      ['triceps_pushdown', 2, 'A', 12],
      ['lateral_raise_dumbbell', 2, 'A', 12],
    ]);
    expect(await getInProgressWorkoutId(db)).toBe(id);
  });

  it('allows only one session in progress', async () => {
    const { db, dayId } = await setup();
    await startWorkoutFromDay(db, dayId);
    await expect(startEmptyWorkout(db)).rejects.toBeInstanceOf(WorkoutInProgressError);
  });

  it('keeps draft values (recovery after an app kill)', async () => {
    const { db, dayId } = await setup();
    const id = await startWorkoutFromDay(db, dayId);
    const setId = (await getWorkoutSession(db, id))!.exercises[0]!.sets[0]!.id;
    await saveSetValues(db, setId, { weightKg: 60, reps: null, rir: null });
    const again = await getWorkoutSession(db, (await getInProgressWorkoutId(db))!);
    expect(again!.exercises[0]!.sets[0]).toMatchObject({ weightKg: 60, isCompleted: false });
  });

  it('finishing drops incomplete sets/exercises and refuses an empty workout', async () => {
    const { db, dayId } = await setup();
    const id = await startWorkoutFromDay(db, dayId);
    await expect(finishWorkout(db, id)).rejects.toBeInstanceOf(EmptyWorkoutError);
    // Transaction rolled back: still in progress with all sets.
    expect((await getWorkoutSession(db, id))!.exercises[0]!.sets).toHaveLength(3);

    const bench = (await getWorkoutSession(db, id))!.exercises[0]!;
    await completeSet(db, bench.sets[0]!.id, { weightKg: 60, reps: 10, rir: 2 });
    await completeSet(db, bench.sets[2]!.id, { weightKg: 60, reps: 8, rir: 1 });
    await finishWorkout(db, id);

    const done = (await getWorkoutSession(db, id))!;
    expect(done.status).toBe('completed');
    expect(done.exercises).toHaveLength(1);
    expect(done.exercises[0]!.sets.map((s) => [s.position, s.reps])).toEqual([
      [0, 10],
      [1, 8],
    ]);
    expect(done.durationSeconds).toBeGreaterThanOrEqual(0);
  });

  it('tracks pauses in paused_seconds', async () => {
    const { db } = await setup();
    const id = await startEmptyWorkout(db);
    await pauseWorkout(db, id);
    const paused = await getWorkoutSession(db, id);
    expect(paused!.pausedAt).not.toBeNull();
    db.raw.exec(
      `UPDATE workouts SET paused_at = '${new Date(Date.now() - 30_000).toISOString()}' WHERE id = '${id}'`,
    );
    await resumeWorkout(db, id);
    const resumed = await getWorkoutSession(db, id);
    expect(resumed!.pausedAt).toBeNull();
    expect(resumed!.pausedSeconds).toBeGreaterThanOrEqual(29);
  });

  it('adds/removes sets and free exercises; discard deletes everything', async () => {
    const { db } = await setup();
    const id = await startEmptyWorkout(db);
    await addExercisesToWorkout(db, id, ['pull_up', 'barbell_curl'], 2);
    let s = (await getWorkoutSession(db, id))!;
    await addSet(db, s.exercises[0]!.id);
    await removeSet(db, s.exercises[0]!.sets[0]!.id);
    s = (await getWorkoutSession(db, id))!;
    expect(s.exercises[0]!.sets.map((x) => x.position)).toEqual([0, 1]);
    await discardWorkout(db, id);
    expect(await getWorkoutSession(db, id)).toBeNull();
    expect(await getInProgressWorkoutId(db)).toBeNull();
  });
});

describe('history, records and summary', () => {
  it('shows last session performance and detects records on the next one', async () => {
    const { db, dayId } = await setup();
    const first = await startWorkoutFromDay(db, dayId);
    await logAll(db, first, 60, 10);
    expect(await finishWorkout(db, first)).toEqual([]); // baseline, no PRs

    const second = await startWorkoutFromDay(db, dayId);
    const prev = await getPreviousPerformance(db, ['bench_press_barbell', 'pull_up'], second);
    expect(prev.get('bench_press_barbell')?.sets.map((x) => `${x.weightKg}x${x.reps}`)).toEqual([
      '60x10',
      '60x10',
      '60x10',
    ]);
    expect(prev.has('pull_up')).toBe(false);

    await logAll(db, second, 62.5, 10);
    const records = await finishWorkout(db, second);
    expect(new Set(records.map((r) => r.exerciseId))).toEqual(
      new Set(['bench_press_barbell', 'triceps_pushdown', 'lateral_raise_dumbbell']),
    );

    const summary = await getWorkoutSummary(db, second);
    expect(summary!.stats.setCount).toBe(7);
    expect(summary!.stats.volumeKg).toBe(62.5 * 10 * 7);
    expect(summary!.previous).toMatchObject({ setCount: 7, volumeKg: 60 * 10 * 7 });
    expect(summary!.records.length).toBe(records.length);
  });
});
