import { ABS } from './abs';
import { BICEPS, FOREARMS, TRICEPS } from './arms';
import { BACK } from './back';
import { CHEST } from './chest';
import { CALVES, GLUTES, HAMSTRINGS, QUADS } from './legs';
import { SHOULDERS } from './shoulders';
import type { CatalogExercise } from './types';

export type { CatalogExercise } from './types';

/**
 * Bump when the catalogue content changes so existing installs pick up the changes.
 * Built-in rows are upserted by id; user data is never touched.
 */
export const CATALOG_VERSION = 1;

export const EXERCISE_CATALOG: readonly CatalogExercise[] = [
  ...CHEST,
  ...BACK,
  ...SHOULDERS,
  ...BICEPS,
  ...TRICEPS,
  ...FOREARMS,
  ...QUADS,
  ...HAMSTRINGS,
  ...GLUTES,
  ...CALVES,
  ...ABS,
];
