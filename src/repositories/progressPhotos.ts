import type { Db } from '@/database/types';
import type { PhotoPose, ProgressPhoto } from '@/types/models';
import { nowIso } from '@/utils/dates';
import { newId } from '@/utils/id';

type Row = {
  id: string;
  local_date: string;
  file_path: string;
  pose: PhotoPose;
  notes: string | null;
  created_at: string;
};

function map(r: Row): ProgressPhoto {
  return {
    id: r.id,
    localDate: r.local_date,
    filePath: r.file_path,
    pose: r.pose,
    notes: r.notes,
    createdAt: r.created_at,
  };
}

/** Newest first; same-day photos in the order they were taken. */
export async function listProgressPhotos(db: Db): Promise<ProgressPhoto[]> {
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM progress_photos ORDER BY local_date DESC, created_at',
  );
  return rows.map(map);
}

export async function getProgressPhoto(db: Db, id: string): Promise<ProgressPhoto | null> {
  const row = await db.getFirstAsync<Row>('SELECT * FROM progress_photos WHERE id = ?', id);
  return row ? map(row) : null;
}

export async function addProgressPhoto(
  db: Db,
  input: { localDate: string; filePath: string; pose: PhotoPose; notes: string | null },
): Promise<string> {
  const id = newId();
  await db.runAsync(
    `INSERT INTO progress_photos (id, local_date, file_path, pose, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    id,
    input.localDate,
    input.filePath,
    input.pose,
    input.notes,
    nowIso(),
  );
  return id;
}

export async function updateProgressPhoto(
  db: Db,
  id: string,
  patch: { localDate: string; pose: PhotoPose; notes: string | null },
): Promise<void> {
  await db.runAsync(
    'UPDATE progress_photos SET local_date = ?, pose = ?, notes = ? WHERE id = ?',
    patch.localDate,
    patch.pose,
    patch.notes,
    id,
  );
}

/** Returns the file path so the caller can delete the image file after the row. */
export async function deleteProgressPhoto(db: Db, id: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ file_path: string }>(
    'SELECT file_path FROM progress_photos WHERE id = ?',
    id,
  );
  if (!row) return null;
  await db.runAsync('DELETE FROM progress_photos WHERE id = ?', id);
  return row.file_path;
}
