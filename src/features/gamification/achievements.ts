/**
 * Achievement definitions. The database only stores unlocks (key + date); progress is
 * always recomputed from history, so every achievement is verifiable from logged data.
 */

export type AchievementTotals = {
  workouts: number;
  sets: number;
  volumeKg: number;
  records: number;
  bestStreakWeeks: number;
  distinctExercises: number;
  musclesTrained: number;
  /** Highest rank index reached on any exercise (0 = Hierro … 6 = Élite). */
  maxRankIndex: number;
};

type Metric = keyof AchievementTotals;

export type AchievementDef = {
  key: string;
  title: string;
  description: string;
  metric: Metric;
  target: number;
  /** Visual tier of the badge. */
  tier: 1 | 2 | 3;
};

const def = (
  key: string,
  title: string,
  description: string,
  metric: Metric,
  target: number,
  tier: 1 | 2 | 3,
): AchievementDef => ({ key, title, description, metric, target, tier });

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  def('first_workout', 'Primer paso', 'Completa tu primer entrenamiento.', 'workouts', 1, 1),
  def('workouts_10', 'Constante', 'Completa 10 entrenamientos.', 'workouts', 10, 1),
  def('workouts_50', 'Hábito', 'Completa 50 entrenamientos.', 'workouts', 50, 2),
  def('workouts_100', 'Centenario', 'Completa 100 entrenamientos.', 'workouts', 100, 2),
  def('workouts_250', 'Veterano', 'Completa 250 entrenamientos.', 'workouts', 250, 3),
  def('streak_4', 'Un mes seguido', 'Entrena 4 semanas seguidas.', 'bestStreakWeeks', 4, 1),
  def('streak_12', 'Trimestre', 'Entrena 12 semanas seguidas.', 'bestStreakWeeks', 12, 2),
  def('streak_26', 'Medio año', 'Entrena 26 semanas seguidas.', 'bestStreakWeeks', 26, 3),
  def('sets_500', 'Quinientas', 'Completa 500 series efectivas.', 'sets', 500, 1),
  def('sets_2500', 'Incansable', 'Completa 2.500 series efectivas.', 'sets', 2500, 2),
  def('volume_10t', '10 toneladas', 'Levanta 10.000 kg de volumen total.', 'volumeKg', 10_000, 1),
  def(
    'volume_100t',
    '100 toneladas',
    'Levanta 100.000 kg de volumen total.',
    'volumeKg',
    100_000,
    2,
  ),
  def(
    'volume_1000t',
    'Mil toneladas',
    'Levanta 1.000.000 kg de volumen total.',
    'volumeKg',
    1_000_000,
    3,
  ),
  def('first_record', 'Primer récord', 'Consigue tu primer récord personal.', 'records', 1, 1),
  def('records_25', 'Coleccionista', 'Consigue 25 récords personales.', 'records', 25, 2),
  def('records_100', 'Imparable', 'Consigue 100 récords personales.', 'records', 100, 3),
  def('variety_15', 'Variedad', 'Entrena 15 ejercicios distintos.', 'distinctExercises', 15, 1),
  def(
    'all_muscles',
    'Cuerpo completo',
    'Entrena los 11 grupos musculares como principal.',
    'musclesTrained',
    11,
    2,
  ),
  def('rank_silver', 'Plata', 'Alcanza el rango Plata en un ejercicio.', 'maxRankIndex', 2, 1),
  def('rank_gold', 'Oro', 'Alcanza el rango Oro en un ejercicio.', 'maxRankIndex', 3, 2),
  def(
    'rank_diamond',
    'Diamante',
    'Alcanza el rango Diamante en un ejercicio.',
    'maxRankIndex',
    5,
    3,
  ),
];

export function achievementProgress(a: AchievementDef, totals: AchievementTotals): number {
  return Math.min(1, totals[a.metric] / a.target);
}
