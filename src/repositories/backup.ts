import type { Db } from '@/database/types';
import {
  BACKUP_APP,
  BACKUP_FORMAT,
  BACKUP_TABLES,
  TABLE_ORDER,
  type BackupData,
  type BackupFile,
  type BackupTable,
  type Hasher,
  type PhotoRow,
  type Row,
} from '@/features/backup/format';
import { nowIso } from '@/utils/dates';

/** Which rows of each table belong to the user (built-in catalogue excluded). */
const EXPORT_QUERY: Record<BackupTable, string> = {
  user_profile: 'SELECT * FROM user_profile',
  profile_training_days: 'SELECT * FROM profile_training_days',
  profile_equipment: 'SELECT * FROM profile_equipment',
  exercises: 'SELECT * FROM exercises WHERE is_custom = 1',
  exercise_secondary_muscles: `SELECT sm.* FROM exercise_secondary_muscles sm
    JOIN exercises e ON e.id = sm.exercise_id WHERE e.is_custom = 1`,
  routines: 'SELECT * FROM routines',
  routine_days: 'SELECT * FROM routine_days',
  routine_exercises: 'SELECT * FROM routine_exercises',
  workouts: "SELECT * FROM workouts WHERE status = 'completed'",
  workout_exercises: `SELECT we.* FROM workout_exercises we
    JOIN workouts w ON w.id = we.workout_id WHERE w.status = 'completed'`,
  workout_sets: `SELECT ws.* FROM workout_sets ws
    JOIN workout_exercises we ON we.id = ws.workout_exercise_id
    JOIN workouts w ON w.id = we.workout_id WHERE w.status = 'completed'`,
  body_measurements: 'SELECT * FROM body_measurements',
  progress_photos: 'SELECT * FROM progress_photos',
  personal_records: 'SELECT * FROM personal_records',
};

export type ExportOptions = {
  schemaVersion: number;
  hash: Hasher;
  preferences: Record<string, unknown> | null;
  /** When provided, photos are embedded as base64 (bigger file, fully portable). */
  readPhotoBase64?: (filePath: string) => Promise<string | null>;
};

export async function buildBackup(db: Db, opts: ExportOptions): Promise<BackupFile> {
  const data = { preferences: opts.preferences } as BackupData;
  for (const table of TABLE_ORDER) {
    data[table] = await db.getAllAsync<Row>(EXPORT_QUERY[table]);
  }
  if (opts.readPhotoBase64) {
    const read = opts.readPhotoBase64;
    data.progress_photos = await Promise.all(
      data.progress_photos.map(async (p): Promise<PhotoRow> => ({
        ...p,
        image_base64: await read(String(p.file_path)),
      })),
    );
  }
  return {
    app: BACKUP_APP,
    format: BACKUP_FORMAT,
    schemaVersion: opts.schemaVersion,
    exportedAt: nowIso(),
    checksum: await opts.hash(JSON.stringify(data)),
    data,
  };
}

export type ImportMode = 'merge' | 'replace';

export type ImportReport = {
  inserted: Partial<Record<BackupTable, number>>;
  skipped: Partial<Record<BackupTable, number>>;
  photosWritten: number;
  photosMissing: number;
};

export type ImportIO = {
  photoExists: (filePath: string) => boolean;
  writePhotoBase64: (filePath: string, base64: string) => Promise<void>;
  /** Called after a replace, with photo paths no longer referenced. */
  deletePhoto: (filePath: string) => void;
};

/** Natural keys that make an imported row a duplicate of a local one. */
const NATURAL_KEYS: Partial<Record<BackupTable, string[][]>> = {
  profile_training_days: [['weekday']],
  profile_equipment: [['equipment']],
  exercise_secondary_muscles: [['exercise_id', 'muscle']],
  body_measurements: [['id'], ['local_date']],
  progress_photos: [['id'], ['file_path']],
  personal_records: [['id'], ['workout_set_id', 'record_type']],
};

async function alreadyPresent(db: Db, table: BackupTable, row: Row): Promise<boolean> {
  const keys = NATURAL_KEYS[table] ?? [['id']];
  for (const cols of keys) {
    const hit = await db.getFirstAsync(
      `SELECT 1 FROM ${table} WHERE ${cols.map((c) => `${c} = ?`).join(' AND ')} LIMIT 1`,
      ...cols.map((c) => row[c] ?? null),
    );
    if (hit) return true;
  }
  return false;
}

/** User data, children first (for deletes in replace mode). */
const DELETE_ORDER = [
  'personal_records',
  'workouts', // cascades to workout_exercises / workout_sets
  'routines', // cascades to routine_days / routine_exercises
  'body_measurements',
  'progress_photos',
  'exercise_ranks',
  'exercise_rank_history',
  'achievements',
  'profile_training_days',
  'profile_equipment',
  'user_profile',
] as const;

/**
 * Imports a validated backup in a single transaction (all or nothing).
 * - merge: keeps local data; rows whose id already exists are skipped, a custom exercise
 *   with the same name as a local one is mapped onto it, same-day measurements keep the
 *   local entry, imported routines are inactive if one is already active.
 * - replace: deletes local user data (built-in catalogue stays) and loads the backup.
 */
export async function importBackup(
  db: Db,
  file: BackupFile,
  mode: ImportMode,
  io: ImportIO,
): Promise<ImportReport> {
  const report: ImportReport = { inserted: {}, skipped: {}, photosWritten: 0, photosMissing: 0 };
  const data = file.data;
  let removedPhotos: string[] = [];

  await db.withTransactionAsync(async () => {
    if (mode === 'replace') {
      removedPhotos = (
        await db.getAllAsync<{ file_path: string }>('SELECT file_path FROM progress_photos')
      ).map((r) => r.file_path);
      // An unfinished local session would block nothing, but it references routines.
      await db.runAsync("DELETE FROM workouts WHERE status = 'in_progress'");
      for (const t of DELETE_ORDER) await db.runAsync(`DELETE FROM ${t}`);
      await db.runAsync('DELETE FROM exercises WHERE is_custom = 1');
    }

    // Custom exercises: reuse a local exercise with the same name instead of duplicating it.
    const exerciseMap = new Map<string, string>();
    if (mode === 'merge') {
      for (const ex of data.exercises) {
        const id = String(ex.id);
        const sameId = await db.getFirstAsync('SELECT 1 FROM exercises WHERE id = ?', id);
        if (sameId) continue;
        const sameName = await db.getFirstAsync<{ id: string }>(
          'SELECT id FROM exercises WHERE name = ? COLLATE NOCASE AND deleted_at IS NULL',
          String(ex.name),
        );
        if (sameName && ex.deleted_at === null) exerciseMap.set(id, sameName.id);
      }
    }
    const hasLocalProfile =
      mode === 'merge' && !!(await db.getFirstAsync('SELECT 1 FROM user_profile WHERE id = 1'));
    const hasActiveRoutine =
      mode === 'merge' && !!(await db.getFirstAsync('SELECT 1 FROM routines WHERE is_active = 1'));

    for (const table of TABLE_ORDER) {
      // Profile settings only travel with the profile itself.
      if (
        hasLocalProfile &&
        (table === 'user_profile' ||
          table === 'profile_training_days' ||
          table === 'profile_equipment')
      ) {
        report.skipped[table] = data[table].length;
        continue;
      }
      const columns = BACKUP_TABLES[table] as readonly string[];
      let inserted = 0;
      for (const raw of data[table]) {
        const row: Row = { ...raw };
        if (table === 'exercises' && exerciseMap.has(String(row.id))) continue;
        if (table === 'exercise_secondary_muscles' && exerciseMap.has(String(row.exercise_id)))
          continue;
        if ('exercise_id' in row && exerciseMap.has(String(row.exercise_id))) {
          row.exercise_id = exerciseMap.get(String(row.exercise_id)) ?? row.exercise_id;
        }
        if (table === 'routines' && hasActiveRoutine) row.is_active = 0;
        if (table === 'exercises' && row.image_uri && !io.photoExists(String(row.image_uri))) {
          row.image_uri = null;
        }
        if (table === 'progress_photos' && !(await alreadyPresent(db, table, row))) {
          const photo = raw as PhotoRow;
          const path = String(row.file_path);
          if (!io.photoExists(path)) {
            if (photo.image_base64) {
              await io.writePhotoBase64(path, photo.image_base64);
              report.photosWritten++;
            } else {
              report.photosMissing++;
            }
          }
        }
        // Already present locally (same key, same day, same file): keep the local row.
        if (await alreadyPresent(db, table, row)) continue;
        const values = columns.map((c) => (row[c] === undefined ? null : row[c]));
        // Plain INSERT: any other constraint failure aborts the whole import (no silent loss).
        await db.runAsync(
          `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
          ...(values as (string | number | null)[]),
        );
        inserted++;
      }
      report.inserted[table] = inserted;
      report.skipped[table] = (report.skipped[table] ?? 0) + data[table].length - inserted;
    }

    const fk = await db.getAllAsync('PRAGMA foreign_key_check');
    if (fk.length > 0) {
      throw new Error('La copia hace referencia a ejercicios que no existen en esta instalación.');
    }
  });

  if (mode === 'replace') {
    const kept = new Set(data.progress_photos.map((p) => String(p.file_path)));
    for (const path of removedPhotos) if (!kept.has(path)) io.deletePhoto(path);
  }
  return report;
}
