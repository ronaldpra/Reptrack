/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { hasDemoData, removeDemoData, seedDemoData } from '@/repositories/demo';
import { getGamificationOverview, syncGamification } from '@/repositories/gamification';
import { listWorkoutSummaries } from '@/repositories/stats';
import {
  addExercisesToWorkout,
  completeSet,
  finishWorkout,
  getWorkoutSession,
  startEmptyWorkout,
} from '@/repositories/workouts';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { seedExerciseCatalog } from '../seed/seedExercises';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

describe('demo data', () => {
  it('is flagged, idempotent and fully removable without touching real data', async () => {
    const db = createTestDb();
    await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
    await seedExerciseCatalog(db);

    const real = await startEmptyWorkout(db, 'Real');
    await addExercisesToWorkout(db, real, ['pull_up'], 1);
    const set = (await getWorkoutSession(db, real))!.exercises[0]!.sets[0]!;
    await completeSet(db, set.id, { weightKg: 0, reps: 8, rir: 2 });
    await finishWorkout(db, real);

    expect(await hasDemoData(db)).toBe(false);
    expect(await seedDemoData(db)).toBe(24);
    expect(await seedDemoData(db)).toBe(24); // re-seeding replaces, never duplicates
    const all = await listWorkoutSummaries(db, { from: null, to: '9999-12-31' });
    expect(all.filter((w) => w.name.startsWith('Demo · '))).toHaveLength(24);
    await syncGamification(db);
    expect((await getGamificationOverview(db)).totals.workouts).toBe(25);

    expect(await removeDemoData(db)).toBe(24);
    expect(await hasDemoData(db)).toBe(false);
    const left = await listWorkoutSummaries(db, { from: null, to: '9999-12-31' });
    expect(left.map((w) => w.name)).toEqual(['Real']);
    const sets = db.raw.prepare('SELECT COUNT(*) AS n FROM workout_sets').get() as { n: number };
    expect(sets.n).toBe(1);
  });
});
