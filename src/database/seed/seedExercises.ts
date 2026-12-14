import { getSetting, setSetting } from '@/repositories/settings';
import { nowIso } from '@/utils/dates';

import type { Db } from '../types';
import { CATALOG_VERSION, EXERCISE_CATALOG } from './catalog';

/**
 * Inserts or updates the built-in exercise catalogue when its version changes.
 * - Only rows with is_custom = 0 are updated.
 * - If a custom exercise already uses a catalogue name, that built-in is skipped
 *   (the user's exercise wins; the unique-name index forbids both).
 */
export async function seedExerciseCatalog(db: Db): Promise<void> {
  const stored = Number((await getSetting(db, 'exercise_catalog_version')) ?? 0);
  if (stored >= CATALOG_VERSION) return;

  const now = nowIso();
  await db.withTransactionAsync(async () => {
    for (const ex of EXERCISE_CATALOG) {
      const clash = await db.getFirstAsync<{ id: string }>(
        `SELECT id FROM exercises
         WHERE name = ? COLLATE NOCASE AND deleted_at IS NULL AND id <> ?`,
        ex.name,
        ex.id,
      );
      if (clash) continue;

      await db.runAsync(
        `INSERT INTO exercises (id, name, alt_name, primary_muscle, equipment, exercise_type,
           description, instructions, tips, common_mistakes, is_custom, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           name = excluded.name, alt_name = excluded.alt_name,
           primary_muscle = excluded.primary_muscle, equipment = excluded.equipment,
           exercise_type = excluded.exercise_type, description = excluded.description,
           instructions = excluded.instructions, tips = excluded.tips,
           common_mistakes = excluded.common_mistakes, updated_at = excluded.updated_at
         WHERE exercises.is_custom = 0`,
        ex.id,
        ex.name,
        ex.alt ?? null,
        ex.primary,
        ex.equipment,
        ex.type,
        ex.description,
        ex.steps.join('\n'),
        ex.tips.join('\n'),
        ex.mistakes.join('\n'),
        now,
        now,
      );

      await db.runAsync('DELETE FROM exercise_secondary_muscles WHERE exercise_id = ?', ex.id);
      for (const muscle of new Set(ex.secondary)) {
        if (muscle === ex.primary) continue;
        await db.runAsync(
          'INSERT INTO exercise_secondary_muscles (exercise_id, muscle) VALUES (?, ?)',
          ex.id,
          muscle,
        );
      }
    }
    await setSetting(db, 'exercise_catalog_version', String(CATALOG_VERSION));
  });
}
