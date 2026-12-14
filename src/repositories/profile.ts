import type { Db } from '@/database/types';
import type { Equipment, ExperienceLevel, Sex, TrainingGoal, Weekday } from '@/types/domain';
import type { UserProfile } from '@/types/models';
import { nowIso } from '@/utils/dates';

import { getLatestBodyWeightKg, upsertBodyMeasurement } from './bodyMeasurements';

type ProfileRow = {
  name: string;
  age: number | null;
  height_cm: number | null;
  sex: Sex | null;
  experience: ExperienceLevel;
  goal: TrainingGoal;
  created_at: string;
  updated_at: string;
};

export type ProfileInput = {
  name: string;
  age: number | null;
  heightCm: number | null;
  sex: Sex | null;
  experience: ExperienceLevel;
  goal: TrainingGoal;
  trainingDays: Weekday[];
  equipment: Equipment[];
  /** When set, recorded as today's body weight measurement. */
  bodyWeightKg: number | null;
};

export async function getProfile(db: Db): Promise<UserProfile | null> {
  const row = await db.getFirstAsync<ProfileRow>('SELECT * FROM user_profile WHERE id = 1');
  if (!row) return null;

  const [days, equipment, bodyWeightKg] = await Promise.all([
    db.getAllAsync<{ weekday: Weekday }>(
      'SELECT weekday FROM profile_training_days ORDER BY weekday',
    ),
    db.getAllAsync<{ equipment: Equipment }>(
      'SELECT equipment FROM profile_equipment ORDER BY equipment',
    ),
    getLatestBodyWeightKg(db),
  ]);

  return {
    name: row.name,
    age: row.age,
    heightCm: row.height_cm,
    sex: row.sex,
    experience: row.experience,
    goal: row.goal,
    trainingDays: days.map((d) => d.weekday),
    equipment: equipment.map((e) => e.equipment),
    bodyWeightKg,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Creates or replaces the single profile row and its day/equipment sets atomically. */
export async function saveProfile(db: Db, input: ProfileInput): Promise<void> {
  const now = nowIso();
  const name = input.name.trim();

  await db.withTransactionAsync(async () => {
    await db.runAsync(
      `INSERT INTO user_profile (id, name, age, height_cm, sex, experience, goal, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         name = excluded.name, age = excluded.age, height_cm = excluded.height_cm,
         sex = excluded.sex, experience = excluded.experience, goal = excluded.goal,
         updated_at = excluded.updated_at`,
      name,
      input.age,
      input.heightCm,
      input.sex,
      input.experience,
      input.goal,
      now,
      now,
    );

    await db.runAsync('DELETE FROM profile_training_days');
    for (const day of new Set(input.trainingDays)) {
      await db.runAsync('INSERT INTO profile_training_days (weekday) VALUES (?)', day);
    }

    await db.runAsync('DELETE FROM profile_equipment');
    for (const eq of new Set(input.equipment)) {
      await db.runAsync('INSERT INTO profile_equipment (equipment) VALUES (?)', eq);
    }

    if (input.bodyWeightKg !== null) {
      await upsertBodyMeasurement(db, { bodyWeightKg: input.bodyWeightKg });
    }
  });
}
