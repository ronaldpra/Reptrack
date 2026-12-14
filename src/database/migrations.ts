import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Ordered list of schema migrations. Index + 1 is the target `user_version`.
 * Empty for now: domain tables are added in later phases.
 */
const MIGRATIONS: readonly string[] = [];

export const LATEST_SCHEMA_VERSION = MIGRATIONS.length;

/** Runs on every app start via `SQLiteProvider.onInit`. */
export async function migrateDbIfNeeded(db: SQLiteDatabase): Promise<void> {
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const currentVersion = row?.user_version ?? 0;

  for (let version = currentVersion; version < MIGRATIONS.length; version++) {
    const sql = MIGRATIONS[version];
    if (!sql) continue;
    await db.withExclusiveTransactionAsync(async (txn) => {
      await txn.execAsync(sql);
      await txn.execAsync(`PRAGMA user_version = ${version + 1}`);
    });
  }
}
