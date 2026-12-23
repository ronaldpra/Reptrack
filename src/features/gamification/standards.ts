/**
 * Rank standards. Transparent by design: every threshold is listed here and shown in the UI.
 *
 * - `strength` groups compare the best estimated 1RM with body weight (×BW). Values are
 *   approximate references in line with common public strength-standard tables; they are
 *   not norms or medical criteria. Dumbbell groups use the weight of ONE dumbbell.
 * - `bodyweightLoad` groups add body weight to the logged (added) load: pull-ups, dips.
 * - `reps` groups use the best repetitions in one set (bodyweight core, push-ups).
 * - Everything else (machines, cables, custom exercises) ranks by personal progress:
 *   improvement of the best 1RM estimate over the first session. Machines differ too much
 *   between gyms for absolute standards to be fair.
 *
 * Thresholds are for ranks 1..6 (Bronce..Élite); rank 0 (Hierro) = exercise logged.
 */

export const RANKS = ['iron', 'bronze', 'silver', 'gold', 'platinum', 'diamond', 'elite'] as const;
export type RankKey = (typeof RANKS)[number];

export const RANK_LABELS: Record<RankKey, string> = {
  iron: 'Hierro',
  bronze: 'Bronce',
  silver: 'Plata',
  gold: 'Oro',
  platinum: 'Platino',
  diamond: 'Diamante',
  elite: 'Élite',
};

export type StandardKind = 'strength' | 'bodyweightLoad' | 'reps' | 'personal';

export type Standard = {
  kind: StandardKind;
  label: string;
  /** Six ascending thresholds for Bronce..Élite. */
  thresholds: readonly [number, number, number, number, number, number];
};

export const STANDARDS = {
  squat: { kind: 'strength', label: 'Sentadilla', thresholds: [0.75, 1.0, 1.25, 1.5, 1.75, 2.25] },
  front_squat: {
    kind: 'strength',
    label: 'Sentadilla frontal',
    thresholds: [0.6, 0.8, 1.0, 1.2, 1.45, 1.8],
  },
  lunge_db: {
    kind: 'strength',
    label: 'Zancada (por mancuerna)',
    thresholds: [0.15, 0.25, 0.35, 0.45, 0.55, 0.7],
  },
  deadlift: {
    kind: 'strength',
    label: 'Peso muerto',
    thresholds: [1.0, 1.25, 1.5, 1.75, 2.0, 2.5],
  },
  rdl: {
    kind: 'strength',
    label: 'Peso muerto rumano',
    thresholds: [0.75, 1.0, 1.25, 1.5, 1.75, 2.1],
  },
  hip_thrust: {
    kind: 'strength',
    label: 'Hip thrust',
    thresholds: [1.0, 1.25, 1.5, 2.0, 2.5, 3.0],
  },
  bench: {
    kind: 'strength',
    label: 'Press de banca',
    thresholds: [0.5, 0.75, 1.0, 1.25, 1.5, 1.9],
  },
  incline_bench: {
    kind: 'strength',
    label: 'Press inclinado',
    thresholds: [0.45, 0.65, 0.85, 1.05, 1.3, 1.6],
  },
  db_press: {
    kind: 'strength',
    label: 'Press con mancuernas (por mancuerna)',
    thresholds: [0.2, 0.3, 0.4, 0.5, 0.6, 0.75],
  },
  ohp: { kind: 'strength', label: 'Press militar', thresholds: [0.35, 0.5, 0.65, 0.8, 0.95, 1.15] },
  db_shoulder: {
    kind: 'strength',
    label: 'Press de hombro (por mancuerna)',
    thresholds: [0.12, 0.2, 0.28, 0.35, 0.42, 0.52],
  },
  row: {
    kind: 'strength',
    label: 'Remo con barra',
    thresholds: [0.45, 0.65, 0.85, 1.0, 1.2, 1.45],
  },
  row_db: {
    kind: 'strength',
    label: 'Remo con mancuerna',
    thresholds: [0.25, 0.35, 0.45, 0.55, 0.65, 0.8],
  },
  curl_bb: {
    kind: 'strength',
    label: 'Curl con barra',
    thresholds: [0.2, 0.3, 0.4, 0.5, 0.6, 0.75],
  },
  curl_db: {
    kind: 'strength',
    label: 'Curl (por mancuerna)',
    thresholds: [0.08, 0.12, 0.17, 0.22, 0.27, 0.34],
  },
  triceps_bb: {
    kind: 'strength',
    label: 'Press francés',
    thresholds: [0.15, 0.25, 0.35, 0.45, 0.55, 0.7],
  },
  raise_db: {
    kind: 'strength',
    label: 'Elevaciones (por mancuerna)',
    thresholds: [0.04, 0.06, 0.09, 0.12, 0.15, 0.19],
  },
  pull_bw: {
    kind: 'bodyweightLoad',
    label: 'Dominadas (peso corporal + lastre)',
    thresholds: [1.0, 1.1, 1.25, 1.4, 1.6, 1.85],
  },
  dip_bw: {
    kind: 'bodyweightLoad',
    label: 'Fondos (peso corporal + lastre)',
    thresholds: [1.0, 1.15, 1.35, 1.55, 1.8, 2.1],
  },
  reps: { kind: 'reps', label: 'Repeticiones en una serie', thresholds: [10, 15, 20, 25, 35, 50] },
  personal: {
    kind: 'personal',
    label: 'Progreso personal',
    thresholds: [0.05, 0.1, 0.2, 0.3, 0.45, 0.6],
  },
} as const satisfies Record<string, Standard>;

export type StandardKey = keyof typeof STANDARDS;

/** Catalogue exercise id → standard. Unlisted exercises use `personal`. */
export const EXERCISE_STANDARD: Readonly<Record<string, StandardKey>> = {
  back_squat: 'squat',
  front_squat: 'front_squat',
  walking_lunge_dumbbell: 'lunge_db',
  bulgarian_split_squat: 'lunge_db',
  deadlift_barbell: 'deadlift',
  sumo_deadlift: 'deadlift',
  romanian_deadlift_barbell: 'rdl',
  hip_thrust_barbell: 'hip_thrust',
  bench_press_barbell: 'bench',
  decline_bench_press_barbell: 'bench',
  close_grip_bench_press: 'bench',
  incline_bench_press_barbell: 'incline_bench',
  bench_press_dumbbell: 'db_press',
  incline_bench_press_dumbbell: 'db_press',
  overhead_press_barbell: 'ohp',
  shoulder_press_dumbbell: 'db_shoulder',
  arnold_press: 'db_shoulder',
  barbell_row: 'row',
  t_bar_row: 'row',
  dumbbell_row: 'row_db',
  barbell_curl: 'curl_bb',
  ez_bar_curl: 'curl_bb',
  preacher_curl: 'curl_bb',
  dumbbell_curl: 'curl_db',
  hammer_curl: 'curl_db',
  incline_dumbbell_curl: 'curl_db',
  concentration_curl: 'curl_db',
  skull_crusher: 'triceps_bb',
  lateral_raise_dumbbell: 'raise_db',
  front_raise_dumbbell: 'raise_db',
  reverse_fly_dumbbell: 'raise_db',
  pull_up: 'pull_bw',
  chin_up: 'pull_bw',
  chest_dip: 'dip_bw',
  push_up: 'reps',
  bench_dip: 'reps',
  crunch: 'reps',
  hanging_leg_raise: 'reps',
  back_extension: 'reps',
};

export function standardFor(exerciseId: string): StandardKey {
  return EXERCISE_STANDARD[exerciseId] ?? 'personal';
}

/**
 * Strength thresholds are scaled ×0.7 when the profile sex is "female", reflecting the
 * average difference in published standards. Any other value (or none) uses the base table.
 */
export const FEMALE_STRENGTH_FACTOR = 0.7;
