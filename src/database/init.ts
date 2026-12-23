import type { SQLiteDatabase } from 'expo-sqlite';

import { syncGamificationIfOutdated } from '@/repositories/gamification';

import { migrateDbIfNeeded } from './migrations';
import { seedExerciseCatalog } from './seed/seedExercises';

/** `SQLiteProvider.onInit`: schema migrations, versioned reference data, derived data. */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await migrateDbIfNeeded(db);
  await seedExerciseCatalog(db);
  // Derived data (ranks, achievements): recompute only when the rules changed.
  await syncGamificationIfOutdated(db);
}
