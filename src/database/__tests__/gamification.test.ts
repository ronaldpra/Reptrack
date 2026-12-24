/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import { upsertBodyMeasurement } from '@/repositories/bodyMeasurements';
import {
  getGamificationOverview,
  getWorkoutGamification,
  listExerciseRanks,
  listRankHistory,
  listUnlockedAchievements,
  syncGamification,
  syncGamificationIfOutdated,
} from '@/repositories/gamification';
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

async function setup() {
  const db = createTestDb();
  await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
  await seedExerciseCatalog(db);
  await upsertBodyMeasurement(db, { bodyWeightKg: 80 }, '2026-11-01');
  return db;
}

async function bench(
  db: Awaited<ReturnType<typeof setup>>,
  date: string,
  kg: number,
  reps: number,
) {
  const id = await startEmptyWorkout(db, 'Pecho');
  db.raw.exec(
    `UPDATE workouts SET local_date = '${date}', started_at = '${date}T10:00:00Z' WHERE id = '${id}'`,
  );
  await addExercisesToWorkout(db, id, ['bench_press_barbell'], 1);
  const set = (await getWorkoutSession(db, id))!.exercises[0]!.sets[0]!;
  await completeSet(db, set.id, { weightKg: kg, reps, rir: 2 });
  await finishWorkout(db, id);
  return id;
}

describe('gamification repository', () => {
  it('migrates to v2 with rank detail columns', async () => {
    const db = await setup();
    expect(LATEST_SCHEMA_VERSION).toBeGreaterThanOrEqual(2);
    const cols = (
      db.raw.prepare('PRAGMA table_info(exercise_ranks)').all() as { name: string }[]
    ).map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(['standard', 'score', 'needs_body_weight']));
  });

  it('stores ranks, history and achievements idempotently', async () => {
    const db = await setup();
    await bench(db, '2026-11-02', 60, 8);
    const first = await syncGamification(db);
    expect(first.newAchievementKeys).toEqual(
      expect.arrayContaining(['first_workout', 'rank_silver']),
    );

    const w2 = await bench(db, '2026-11-09', 80, 5);
    const second = await syncGamification(db);
    expect(second.newAchievementKeys).toEqual(
      expect.arrayContaining(['rank_gold', 'first_record']),
    );
    expect(second.newAchievementKeys).not.toContain('first_workout');

    await syncGamification(db); // no duplicates on re-run
    const ranks = await listExerciseRanks(db);
    expect(ranks).toHaveLength(1);
    expect(ranks[0]).toMatchObject({
      exerciseId: 'bench_press_barbell',
      rank: 'gold',
      standard: 'bench',
    });
    expect((await listRankHistory(db, 'bench_press_barbell')).map((h) => h.rank)).toEqual([
      'iron',
      'silver',
      'gold',
    ]);
    const unlocked = await listUnlockedAchievements(db);
    expect(new Set(unlocked.map((u) => u.key)).size).toBe(unlocked.length);

    const g = await getWorkoutGamification(db, w2);
    expect(g.rankUps).toEqual([{ exerciseName: 'Press de banca con barra', rank: 'gold' }]);
    expect(g.achievementKeys).toEqual(expect.arrayContaining(['rank_gold']));

    const overview = await getGamificationOverview(db);
    expect(overview.totals.workouts).toBe(2);
  });

  it('syncs on startup only when the rules version changed', async () => {
    const db = await setup();
    await bench(db, '2026-11-02', 60, 8);
    await syncGamificationIfOutdated(db);
    expect(await listExerciseRanks(db)).toHaveLength(1);
    db.raw.exec('DELETE FROM exercise_ranks');
    await syncGamificationIfOutdated(db); // up to date → untouched
    expect(await listExerciseRanks(db)).toHaveLength(0);
  });
});
