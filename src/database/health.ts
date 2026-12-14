import type { SQLiteDatabase } from 'expo-sqlite';

export type DatabaseHealth = {
  sqliteVersion: string;
  schemaVersion: number;
  journalMode: string;
  foreignKeys: boolean;
};

/** Minimal read-only probe used to verify the SQLite connection works. */
export async function checkDatabaseHealth(db: SQLiteDatabase): Promise<DatabaseHealth> {
  const version = await db.getFirstAsync<{ v: string }>('SELECT sqlite_version() AS v');
  const schema = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const journal = await db.getFirstAsync<{ journal_mode: string }>('PRAGMA journal_mode');
  const fk = await db.getFirstAsync<{ foreign_keys: number }>('PRAGMA foreign_keys');

  return {
    sqliteVersion: version?.v ?? 'unknown',
    schemaVersion: schema?.user_version ?? 0,
    journalMode: journal?.journal_mode ?? 'unknown',
    foreignKeys: fk?.foreign_keys === 1,
  };
}
