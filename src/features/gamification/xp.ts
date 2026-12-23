/**
 * Experience points, all derived from logged work (no streak bonuses that reward
 * training through fatigue):
 *   completed working set = 10 XP · finished workout = 50 XP · personal record = 100 XP
 * Per-exercise XP: 10 per working set + 50 per record on that exercise.
 */
export const XP = {
  set: 10,
  workout: 50,
  record: 100,
  exerciseRecord: 50,
} as const;

/**
 * Level L → L+1 costs `base × L` XP (linear growth, so totals grow quadratically).
 * Account levels use base 250; per-exercise levels base 100.
 */
export function xpToReach(level: number, base: number): number {
  return (base * (level - 1) * level) / 2;
}

export type LevelInfo = {
  level: number;
  xp: number;
  /** XP into the current level and needed for the next. */
  current: number;
  needed: number;
  progress: number;
};

export function levelFromXp(xp: number, base = 250): LevelInfo {
  let level = 1;
  while (xpToReach(level + 1, base) <= xp) level++;
  const floor = xpToReach(level, base);
  const needed = xpToReach(level + 1, base) - floor;
  const current = xp - floor;
  return { level, xp, current, needed, progress: needed > 0 ? current / needed : 0 };
}
