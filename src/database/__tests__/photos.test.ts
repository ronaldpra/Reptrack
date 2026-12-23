/**
 * @jest-environment node
 */
/// <reference types="node" />
import { randomUUID as mockRandomUUID } from 'node:crypto';

import {
  addProgressPhoto,
  deleteProgressPhoto,
  getProgressPhoto,
  listProgressPhotos,
  updateProgressPhoto,
} from '@/repositories/progressPhotos';
import type { SQLiteDatabase } from 'expo-sqlite';

import { migrateDbIfNeeded } from '../migrations';
import { createTestDb } from './testDb';

jest.mock('expo-crypto', () => ({ randomUUID: () => mockRandomUUID() }));

describe('progress photos repository', () => {
  it('lists newest date first, updates and deletes returning the file path', async () => {
    const db = createTestDb();
    await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
    const a = await addProgressPhoto(db, {
      localDate: '2026-11-01',
      filePath: 'progress-photos/a.jpg',
      pose: 'front',
      notes: null,
    });
    await addProgressPhoto(db, {
      localDate: '2026-12-01',
      filePath: 'progress-photos/b.jpg',
      pose: 'side',
      notes: null,
    });
    expect((await listProgressPhotos(db)).map((p) => p.filePath)).toEqual([
      'progress-photos/b.jpg',
      'progress-photos/a.jpg',
    ]);

    await updateProgressPhoto(db, a, {
      localDate: '2026-11-02',
      pose: 'back',
      notes: 'luz natural',
    });
    expect(await getProgressPhoto(db, a)).toMatchObject({
      localDate: '2026-11-02',
      pose: 'back',
      notes: 'luz natural',
    });

    expect(await deleteProgressPhoto(db, a)).toBe('progress-photos/a.jpg');
    expect(await getProgressPhoto(db, a)).toBeNull();
    expect(await deleteProgressPhoto(db, a)).toBeNull();
  });

  it('rejects duplicate file paths and invalid poses', async () => {
    const db = createTestDb();
    await migrateDbIfNeeded(db as unknown as SQLiteDatabase);
    await addProgressPhoto(db, {
      localDate: '2026-11-01',
      filePath: 'p/x.jpg',
      pose: 'front',
      notes: null,
    });
    await expect(
      addProgressPhoto(db, {
        localDate: '2026-11-01',
        filePath: 'p/x.jpg',
        pose: 'front',
        notes: null,
      }),
    ).rejects.toThrow();
    await expect(
      addProgressPhoto(db, {
        localDate: '2026-11-01',
        filePath: 'p/y.jpg',
        pose: 'top' as never,
        notes: null,
      }),
    ).rejects.toThrow();
  });
});
