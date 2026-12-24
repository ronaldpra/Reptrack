import type { Db } from '@/database/types';
import { addDays, nowIso, startOfWeek, toLocalDateKey } from '@/utils/dates';
import { newId } from '@/utils/id';

/**
 * Demo data: optional sample workouts to explore the app's charts. Every row is flagged
 * (`workouts.is_demo = 1`, name prefixed "Demo ·"), the UI warns while it exists, and
 * `removeDemoData` deletes all of it (sets and records cascade).
 */

export const DEMO_PREFIX = 'Demo · ';

type DemoExercise = { id: string; start: number; step: number; reps: number[] };

const DAYS: { name: string; exercises: DemoExercise[] }[] = [
  {
    name: 'Torso',
    exercises: [
      { id: 'bench_press_barbell', start: 60, step: 1.25, reps: [8, 8, 7] },
      { id: 'barbell_row', start: 55, step: 1.25, reps: [10, 9, 9] },
      { id: 'lateral_raise_dumbbell', start: 8, step: 0.25, reps: [14, 12, 12] },
    ],
  },
  {
    name: 'Pierna',
    exercises: [
      { id: 'back_squat', start: 80, step: 2.5, reps: [6, 6, 5] },
      { id: 'romanian_deadlift_barbell', start: 70, step: 2.5, reps: [8, 8, 8] },
      { id: 'standing_calf_raise', start: 60, step: 2.5, reps: [12, 12, 10] },
    ],
  },
  {
    name: 'Full body',
    exercises: [
      { id: 'overhead_press_barbell', start: 35, step: 1.25, reps: [6, 6, 5] },
      { id: 'lat_pulldown', start: 50, step: 1.25, reps: [10, 10, 9] },
      { id: 'hip_thrust_barbell', start: 80, step: 2.5, reps: [10, 10, 10] },
    ],
  },
];

export async function hasDemoData(db: Db): Promise<boolean> {
  return !!(await db.getFirstAsync('SELECT 1 FROM workouts WHERE is_demo = 1 LIMIT 1'));
}

/** Eight weeks of three sessions (Mon/Wed/Fri) ending last week, with slow progression. */
export async function seedDemoData(db: Db, weeks = 8): Promise<number> {
  const now = nowIso();
  const lastMonday = addDays(startOfWeek(new Date()), -7);
  let created = 0;

  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM workouts WHERE is_demo = 1');
    for (let w = 0; w < weeks; w++) {
      const monday = addDays(lastMonday, -7 * (weeks - 1 - w));
      for (const [d, day] of DAYS.entries()) {
        const date = addDays(monday, d * 2);
        const localDate = toLocalDateKey(date);
        const started = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 18, 0);
        const duration = 3000 + ((w + d) % 4) * 300;
        const workoutId = newId();
        await db.runAsync(
          `INSERT INTO workouts (id, name, status, started_at, ended_at, local_date, paused_seconds,
             duration_seconds, notes, is_demo, created_at, updated_at)
           VALUES (?, ?, 'completed', ?, ?, ?, 0, ?, 'Datos de demostración', 1, ?, ?)`,
          workoutId,
          `${DEMO_PREFIX}${day.name}`,
          started.toISOString(),
          new Date(started.getTime() + duration * 1000).toISOString(),
          localDate,
          duration,
          now,
          now,
        );
        for (const [p, ex] of day.exercises.entries()) {
          const exists = await db.getFirstAsync('SELECT 1 FROM exercises WHERE id = ?', ex.id);
          if (!exists) continue;
          const weId = newId();
          await db.runAsync(
            `INSERT INTO workout_exercises (id, workout_id, exercise_id, position, rep_min, rep_max,
               target_rir, rest_seconds, created_at, updated_at)
             VALUES (?, ?, ?, ?, 6, 12, 2, 120, ?, ?)`,
            weId,
            workoutId,
            ex.id,
            p,
            now,
            now,
          );
          // Progress most weeks, with an occasional flat week.
          const weight = ex.start + ex.step * (w - Math.floor(w / 3));
          for (const [s, reps] of ex.reps.entries()) {
            await db.runAsync(
              `INSERT INTO workout_sets (id, workout_exercise_id, position, set_type, weight_kg, reps,
                 rir, is_completed, completed_at, created_at, updated_at)
               VALUES (?, ?, ?, 'working', ?, ?, ?, 1, ?, ?, ?)`,
              newId(),
              weId,
              s,
              weight,
              reps,
              Math.max(0, 2 - s),
              started.toISOString(),
              now,
              now,
            );
          }
        }
        created++;
      }
    }
  });
  return created;
}

export async function removeDemoData(db: Db): Promise<number> {
  const r = await db.runAsync('DELETE FROM workouts WHERE is_demo = 1');
  return r.changes;
}
