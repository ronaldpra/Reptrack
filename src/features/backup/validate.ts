import {
  BACKUP_APP,
  BACKUP_FORMAT,
  BACKUP_TABLES,
  TABLE_ORDER,
  type BackupFile,
  type BackupTable,
  type Hasher,
  type Row,
} from './format';

export type ValidationResult =
  | { ok: true; file: BackupFile; counts: Record<BackupTable, number> }
  | { ok: false; errors: string[] };

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const isCell = (v: unknown) => v === null || typeof v === 'string' || typeof v === 'number';

/** Foreign keys that must resolve inside the file (or be null where nullable). */
const REFERENCES: { table: BackupTable; column: string; target: BackupTable; nullable: boolean }[] =
  [
    {
      table: 'exercise_secondary_muscles',
      column: 'exercise_id',
      target: 'exercises',
      nullable: false,
    },
    { table: 'routine_days', column: 'routine_id', target: 'routines', nullable: false },
    {
      table: 'routine_exercises',
      column: 'routine_day_id',
      target: 'routine_days',
      nullable: false,
    },
    { table: 'workouts', column: 'routine_id', target: 'routines', nullable: true },
    { table: 'workouts', column: 'routine_day_id', target: 'routine_days', nullable: true },
    { table: 'workout_exercises', column: 'workout_id', target: 'workouts', nullable: false },
    {
      table: 'workout_exercises',
      column: 'routine_exercise_id',
      target: 'routine_exercises',
      nullable: true,
    },
    {
      table: 'workout_sets',
      column: 'workout_exercise_id',
      target: 'workout_exercises',
      nullable: false,
    },
    {
      table: 'personal_records',
      column: 'workout_set_id',
      target: 'workout_sets',
      nullable: false,
    },
  ];

/**
 * Structural validation before touching the database. Values themselves (enums, ranges)
 * are checked again by SQLite CHECK constraints during the import transaction.
 */
export async function validateBackup(
  text: string,
  hash: Hasher,
  latestSchemaVersion: number,
): Promise<ValidationResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['El archivo no es un JSON válido.'] };
  }
  if (!isObject(parsed) || parsed.app !== BACKUP_APP) {
    return { ok: false, errors: ['El archivo no es una copia de seguridad de RepTrack.'] };
  }
  if (parsed.format !== BACKUP_FORMAT) {
    return { ok: false, errors: [`Formato de copia no compatible (${String(parsed.format)}).`] };
  }
  if (typeof parsed.schemaVersion !== 'number' || parsed.schemaVersion > latestSchemaVersion) {
    return {
      ok: false,
      errors: [
        'La copia se creó con una versión más nueva de la app. Actualiza la app para importarla.',
      ],
    };
  }
  if (!isObject(parsed.data) || typeof parsed.checksum !== 'string') {
    return { ok: false, errors: ['Faltan los datos o la suma de verificación.'] };
  }

  const errors: string[] = [];
  const data = parsed.data;
  if ((await hash(JSON.stringify(data))) !== parsed.checksum) {
    errors.push('La suma de verificación no coincide: el archivo está dañado o se ha modificado.');
  }

  const ids = new Map<BackupTable, Set<string>>();
  const counts = {} as Record<BackupTable, number>;
  for (const table of TABLE_ORDER) {
    const rows = data[table];
    if (!Array.isArray(rows)) {
      errors.push(`Falta la tabla «${table}».`);
      continue;
    }
    counts[table] = rows.length;
    const allowed = new Set<string>(BACKUP_TABLES[table]);
    if (table === 'progress_photos') allowed.add('image_base64');
    const seen = new Set<string>();
    rows.forEach((row: unknown, i) => {
      if (!isObject(row)) {
        errors.push(`${table}[${i}] no es un objeto.`);
        return;
      }
      for (const [k, v] of Object.entries(row)) {
        if (!allowed.has(k)) errors.push(`${table}[${i}] tiene una columna desconocida «${k}».`);
        else if (!isCell(v)) errors.push(`${table}[${i}].${k} tiene un tipo no válido.`);
      }
      if ('id' in row || BACKUP_TABLES[table].includes('id' as never)) {
        const id = row.id;
        if (typeof id !== 'string' && typeof id !== 'number') {
          errors.push(`${table}[${i}] no tiene id.`);
        } else if (seen.has(String(id))) {
          errors.push(`${table} tiene el id duplicado «${String(id)}».`);
        } else {
          seen.add(String(id));
        }
      }
    });
    ids.set(table, seen);
    if (errors.length > 20) break;
  }

  if (errors.length === 0) {
    for (const ref of REFERENCES) {
      const targets = ids.get(ref.target) ?? new Set();
      (data[ref.table] as Row[]).forEach((row, i) => {
        const v = row[ref.column];
        if (v === null || v === undefined) {
          if (!ref.nullable) errors.push(`${ref.table}[${i}].${ref.column} es obligatorio.`);
        } else if (!targets.has(String(v))) {
          errors.push(`${ref.table}[${i}] apunta a un registro inexistente (${ref.column}).`);
        }
      });
      if (errors.length > 20) break;
    }
    const inProgress = (data.workouts as Row[]).some((w) => w.status !== 'completed');
    if (inProgress) errors.push('La copia contiene entrenamientos sin terminar.');
  }

  if (errors.length > 0) return { ok: false, errors: errors.slice(0, 20) };
  return { ok: true, file: parsed as unknown as BackupFile, counts };
}
