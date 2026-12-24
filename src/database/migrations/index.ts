import type { SQLiteDatabase } from 'expo-sqlite';

import { migration0001 } from './0001_initial';
import { migration0002 } from './0002_rank_details';
import { migration0003 } from './0003_stats_indexes';

/**
 * Ordered schema migrations. Index + 1 is the resulting `PRAGMA user_version`.
 * Never edit a shipped migration: append a new one instead.
 */
export const MIGRATIONS: readonly string[] = [migration0001, migration0002, migration0003];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;

/** Runs on every app start via `SQLiteProvider.onInit`. */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  // Connection-level pragmas; must run outside a transaction.
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  if (currentVersion > LATEST_SCHEMA_VERSION) {
    throw new Error(
      `La base de datos (v${currentVersion}) es más nueva que la app (v${LATEST_SCHEMA_VERSION}).`,
    );
  }

  for (let version = currentVersion; version < MIGRATIONS.length; version++) {
    const sql = MIGRATIONS[version];
    if (!sql) continue;
    // Same connection as the app (withTransactionAsync) so foreign_keys stays ON.
    // Each migration and its version bump commit atomically.
    await db.withTransactionAsync(async () => {
      await db.execAsync(sql);
      await db.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }

  const fk = await db.getFirstAsync<{ foreign_key_check: unknown }>('PRAGMA foreign_key_check');
  if (fk) console.warn('[RepTrack] foreign_key_check reported violations');
}
