import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from './migrations';
import { seedExerciseCatalog } from './seed/seedExercises';

/** `SQLiteProvider.onInit`: schema migrations, then versioned reference data. */
export async function initDatabase(db: SQLiteDatabase): Promise<void> {
  await migrateDbIfNeeded(db);
  await seedExerciseCatalog(db);
}
