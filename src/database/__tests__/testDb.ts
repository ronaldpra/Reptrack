/// <reference types="node" />
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { Db } from '../types';

type Params = SQLInputValue[];

function normalize(args: unknown[]): Params {
  if (args.length === 1 && Array.isArray(args[0])) return args[0] as Params;
  return args as Params;
}

/** In-memory SQLite (Node built-in) exposing the async expo-sqlite subset used by repositories. */
export function createTestDb(): Db & { raw: DatabaseSync } {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON;');

  const db = {
    raw,
    async execAsync(sql: string) {
      raw.exec(sql);
    },
    async runAsync(sql: string, ...args: unknown[]) {
      const r = raw.prepare(sql).run(...normalize(args));
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    async getFirstAsync(sql: string, ...args: unknown[]) {
      return raw.prepare(sql).get(...normalize(args)) ?? null;
    },
    async getAllAsync(sql: string, ...args: unknown[]) {
      return raw.prepare(sql).all(...normalize(args));
    },
    async withTransactionAsync(task: () => Promise<void>) {
      raw.exec('BEGIN');
      try {
        await task();
        raw.exec('COMMIT');
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      }
    },
  };
  return db as unknown as Db & { raw: DatabaseSync };
}
