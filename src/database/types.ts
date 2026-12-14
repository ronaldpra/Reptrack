import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Subset of the expo-sqlite API used by repositories.
 * Narrow on purpose so tests can provide an in-memory implementation.
 */
export type Db = Pick<
  SQLiteDatabase,
  'execAsync' | 'runAsync' | 'getFirstAsync' | 'getAllAsync' | 'withTransactionAsync'
>;

/** SQLite has no boolean type. */
export function toBool(value: number | null | undefined): boolean {
  return value === 1;
}

export function fromBool(value: boolean): 0 | 1 {
  return value ? 1 : 0;
}
