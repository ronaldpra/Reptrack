import type { Db } from '@/database/types';
import { toBool } from '@/database/types';
import { replay, type ReplayResult, type ReplayWorkout } from '@/features/gamification/replay';
import type { RankKey, StandardKey } from '@/features/gamification/standards';
import type { MuscleGroup, Sex } from '@/types/domain';
import type { SetType } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { newId } from '@/utils/id';

import { setSetting } from './settings';

/** Bump when standards, XP rules or achievements change: forces a full recompute. */
export const GAMIFICATION_VERSION = 1;

async function loadInput(db: Db) {
  const [sets, records, muscles, weights, profile] = await Promise.all([
    db.getAllAsync<{
      workout_id: string;
      local_date: string;
      set_id: string;
      exercise_id: string;
      weight_kg: number;
      reps: number;
      set_type: SetType;
    }>(
      `SELECT w.id AS workout_id, w.local_date, ws.id AS set_id, we.exercise_id,
              ws.weight_kg, ws.reps, ws.set_type
       FROM workouts w
       JOIN workout_exercises we ON we.workout_id = w.id
       JOIN workout_sets ws ON ws.workout_exercise_id = we.id
       WHERE w.status = 'completed' AND ws.is_completed = 1
       ORDER BY w.started_at, we.position, ws.position`,
    ),
    db.getAllAsync<{ workout_id: string; exercise_id: string; n: number }>(
      `SELECT we.workout_id, pr.exercise_id, COUNT(*) AS n
       FROM personal_records pr
       JOIN workout_sets ws ON ws.id = pr.workout_set_id
       JOIN workout_exercises we ON we.id = ws.workout_exercise_id
       GROUP BY we.workout_id, pr.exercise_id`,
    ),
    db.getAllAsync<{ id: string; primary_muscle: MuscleGroup }>(
      'SELECT id, primary_muscle FROM exercises',
    ),
    db.getAllAsync<{ local_date: string; body_weight_kg: number }>(
      `SELECT local_date, body_weight_kg FROM body_measurements
       WHERE body_weight_kg IS NOT NULL ORDER BY local_date`,
    ),
    db.getFirstAsync<{ sex: Sex | null }>('SELECT sex FROM user_profile WHERE id = 1'),
  ]);

  const recordMap = new Map<string, Record<string, number>>();
  for (const r of records) {
    const m = recordMap.get(r.workout_id) ?? {};
    m[r.exercise_id] = r.n;
    recordMap.set(r.workout_id, m);
  }

  const workouts: ReplayWorkout[] = [];
  for (const s of sets) {
    let w = workouts[workouts.length - 1];
    if (!w || w.id !== s.workout_id) {
      w = {
        id: s.workout_id,
        localDate: s.local_date,
        sets: [],
        recordsByExercise: recordMap.get(s.workout_id) ?? {},
      };
      workouts.push(w);
    }
    w.sets.push({
      id: s.set_id,
      exerciseId: s.exercise_id,
      weightKg: s.weight_kg,
      reps: s.reps,
      setType: s.set_type,
    });
  }

  return {
    workouts,
    primaryMuscles: new Map(muscles.map((m) => [m.id, m.primary_muscle])),
    bodyWeights: weights.map((w) => ({ localDate: w.local_date, weightKg: w.body_weight_kg })),
    sex: profile?.sex ?? null,
  };
}

export type SyncResult = { result: ReplayResult; newAchievementKeys: string[] };

/**
 * Recomputes ranks, rank history and achievements from the full history and stores them.
 * Idempotent: derived tables are replaced, so they can never drift from the workout log.
 */
export async function syncGamification(db: Db): Promise<SyncResult> {
  const result = replay(await loadInput(db));
  const before = new Set(
    (await db.getAllAsync<{ key: string }>('SELECT key FROM achievements')).map((r) => r.key),
  );
  const now = nowIso();

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM exercise_rank_history');
    await db.runAsync('DELETE FROM exercise_ranks');
    await db.runAsync('DELETE FROM achievements');

    for (const s of result.exercises.values()) {
      await db.runAsync(
        `INSERT INTO exercise_ranks (exercise_id, rank_key, xp, level, best_e1rm_kg, standard, score,
           needs_body_weight, updated_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)`,
        s.exerciseId,
        s.progress.rank,
        s.xp,
        s.level.level,
        s.standard,
        s.score,
        s.needsBodyWeight ? 1 : 0,
        now,
      );
      for (const h of s.history) {
        await db.runAsync(
          `INSERT INTO exercise_rank_history (id, exercise_id, rank_key, workout_id, achieved_at)
           VALUES (?, ?, ?, ?, ?)`,
          newId(),
          s.exerciseId,
          h.rank,
          h.workoutId,
          h.localDate,
        );
      }
    }
    for (const u of result.unlocks) {
      await db.runAsync(
        'INSERT INTO achievements (key, unlocked_at, workout_id) VALUES (?, ?, ?)',
        u.key,
        u.localDate,
        u.workoutId,
      );
    }
    await setSetting(db, 'gamification_version', String(GAMIFICATION_VERSION));
  });

  return {
    result,
    newAchievementKeys: result.unlocks.map((u) => u.key).filter((k) => !before.has(k)),
  };
}

/** Recompute on startup only when the rules changed since the last sync. */
export async function syncGamificationIfOutdated(db: Db): Promise<void> {
  const row = await db.getFirstAsync<{ value: string }>(
    "SELECT value FROM app_settings WHERE key = 'gamification_version'",
  );
  if (Number(row?.value ?? 0) < GAMIFICATION_VERSION) await syncGamification(db);
}

// ───────────── Reads ─────────────

export type StoredRank = {
  exerciseId: string;
  exerciseName: string;
  rank: RankKey;
  standard: StandardKey;
  score: number | null;
  xp: number;
  level: number;
  needsBodyWeight: boolean;
};

export async function listExerciseRanks(db: Db): Promise<StoredRank[]> {
  const rows = await db.getAllAsync<{
    exercise_id: string;
    name: string;
    rank_key: RankKey;
    standard: StandardKey;
    score: number | null;
    xp: number;
    level: number;
    needs_body_weight: number;
  }>(
    `SELECT r.exercise_id, e.name, r.rank_key, r.standard, r.score, r.xp, r.level, r.needs_body_weight
     FROM exercise_ranks r JOIN exercises e ON e.id = r.exercise_id
     ORDER BY r.xp DESC`,
  );
  return rows.map((r) => ({
    exerciseId: r.exercise_id,
    exerciseName: r.name,
    rank: r.rank_key,
    standard: r.standard,
    score: r.score,
    xp: r.xp,
    level: r.level,
    needsBodyWeight: toBool(r.needs_body_weight),
  }));
}

export async function listRankHistory(
  db: Db,
  exerciseId: string,
): Promise<{ rank: RankKey; localDate: string }[]> {
  const rows = await db.getAllAsync<{ rank_key: RankKey; achieved_at: string }>(
    `SELECT rank_key, achieved_at FROM exercise_rank_history
     WHERE exercise_id = ? ORDER BY achieved_at, rowid`,
    exerciseId,
  );
  return rows.map((r) => ({ rank: r.rank_key, localDate: r.achieved_at }));
}

export async function listUnlockedAchievements(
  db: Db,
): Promise<{ key: string; localDate: string; workoutId: string | null }[]> {
  const rows = await db.getAllAsync<{
    key: string;
    unlocked_at: string;
    workout_id: string | null;
  }>('SELECT key, unlocked_at, workout_id FROM achievements ORDER BY unlocked_at DESC');
  return rows.map((r) => ({ key: r.key, localDate: r.unlocked_at, workoutId: r.workout_id }));
}

/** Rank-ups and achievements earned in one workout (for the summary screen). */
export async function getWorkoutGamification(
  db: Db,
  workoutId: string,
): Promise<{
  rankUps: { exerciseName: string; rank: RankKey }[];
  achievementKeys: string[];
}> {
  const [ranks, achievements] = await Promise.all([
    db.getAllAsync<{ name: string; rank_key: RankKey }>(
      `SELECT e.name, h.rank_key FROM exercise_rank_history h
       JOIN exercises e ON e.id = h.exercise_id
       WHERE h.workout_id = ? AND h.rank_key <> 'iron'
       ORDER BY e.name`,
      workoutId,
    ),
    db.getAllAsync<{ key: string }>('SELECT key FROM achievements WHERE workout_id = ?', workoutId),
  ]);
  return {
    rankUps: ranks.map((r) => ({ exerciseName: r.name, rank: r.rank_key })),
    achievementKeys: achievements.map((a) => a.key),
  };
}

/** Full derived state (level, totals, per-exercise progress) computed from history. */
export async function getGamificationOverview(db: Db): Promise<ReplayResult> {
  return replay(await loadInput(db));
}
