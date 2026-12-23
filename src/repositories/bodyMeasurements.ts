import type { Db } from '@/database/types';
import type { BodyMeasurement, MeasurementField } from '@/types/models';
import { nowIso, toLocalDateKey } from '@/utils/dates';
import { newId } from '@/utils/id';

type Row = {
  id: string;
  local_date: string;
  body_weight_kg: number | null;
  arm_cm: number | null;
  chest_cm: number | null;
  waist_cm: number | null;
  hips_cm: number | null;
  thigh_cm: number | null;
  calf_cm: number | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

const COLUMN: Record<MeasurementField, keyof Row> = {
  bodyWeightKg: 'body_weight_kg',
  armCm: 'arm_cm',
  chestCm: 'chest_cm',
  waistCm: 'waist_cm',
  hipsCm: 'hips_cm',
  thighCm: 'thigh_cm',
  calfCm: 'calf_cm',
};

function map(row: Row): BodyMeasurement {
  return {
    id: row.id,
    localDate: row.local_date,
    bodyWeightKg: row.body_weight_kg,
    armCm: row.arm_cm,
    chestCm: row.chest_cm,
    waistCm: row.waist_cm,
    hipsCm: row.hips_cm,
    thighCm: row.thigh_cm,
    calfCm: row.calf_cm,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type MeasurementPatch = Partial<Record<MeasurementField, number | null>> & {
  notes?: string | null;
};

/**
 * Creates or updates the single row for `localDate`. Only fields present in `patch`
 * are written; omitted fields keep their stored value.
 */
export async function upsertBodyMeasurement(
  db: Db,
  patch: MeasurementPatch,
  localDate: string = toLocalDateKey(),
): Promise<void> {
  const entries: (readonly [string, number | string | null])[] = (
    Object.keys(COLUMN) as MeasurementField[]
  )
    .filter((field) => field in patch)
    .map((field) => [COLUMN[field], patch[field] ?? null] as const);
  if ('notes' in patch) entries.push(['notes', patch.notes ?? null]);
  if (entries.length === 0) return;

  const cols = entries.map(([c]) => c);
  const now = nowIso();
  await db.runAsync(
    `INSERT INTO body_measurements (id, local_date, ${cols.join(', ')}, created_at, updated_at)
     VALUES (?, ?, ${cols.map(() => '?').join(', ')}, ?, ?)
     ON CONFLICT (local_date) DO UPDATE SET
       ${cols.map((c) => `${c} = excluded.${c}`).join(', ')},
       updated_at = excluded.updated_at`,
    newId(),
    localDate,
    ...entries.map(([, v]) => v),
    now,
    now,
  );
}

export async function listBodyMeasurements(db: Db): Promise<BodyMeasurement[]> {
  const rows = await db.getAllAsync<Row>(
    'SELECT * FROM body_measurements ORDER BY local_date DESC',
  );
  return rows.map(map);
}

export async function getLatestBodyWeightKg(db: Db): Promise<number | null> {
  const row = await db.getFirstAsync<{ body_weight_kg: number }>(
    `SELECT body_weight_kg FROM body_measurements
     WHERE body_weight_kg IS NOT NULL ORDER BY local_date DESC LIMIT 1`,
  );
  return row?.body_weight_kg ?? null;
}

export async function deleteBodyMeasurement(db: Db, id: string): Promise<void> {
  await db.runAsync('DELETE FROM body_measurements WHERE id = ?', id);
}

export async function getBodyMeasurementByDate(
  db: Db,
  localDate: string,
): Promise<BodyMeasurement | null> {
  const row = await db.getFirstAsync<Row>(
    'SELECT * FROM body_measurements WHERE local_date = ?',
    localDate,
  );
  return row ? map(row) : null;
}
