import type { SetType } from '@/types/models';

export type LoggedSet = {
  weightKg: number;
  reps: number;
  setType: SetType;
};

/** Warm-ups never count towards volume, records or progression. */
export function isWorkingSet(set: { setType: SetType }): boolean {
  return set.setType !== 'warmup';
}

export function setVolume(set: Pick<LoggedSet, 'weightKg' | 'reps'>): number {
  return set.weightKg * set.reps;
}

export function totalVolume(sets: readonly LoggedSet[]): number {
  return sets.filter(isWorkingSet).reduce((sum, s) => sum + setVolume(s), 0);
}

/**
 * Estimated one-rep max (Epley). Unreliable at high reps, so sets above 12 reps
 * return null instead of an inflated number. 1 rep returns the lifted weight.
 */
export function estimateOneRepMax(weightKg: number, reps: number): number | null {
  if (weightKg <= 0 || reps <= 0 || reps > 12) return null;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}

/**
 * Active seconds of a session: wall time minus paused time, including a pause
 * still in progress.
 */
export function activeSeconds(
  w: { startedAt: string; pausedAt: string | null; pausedSeconds: number; endedAt?: string | null },
  now: number = Date.now(),
): number {
  const end = w.endedAt ? Date.parse(w.endedAt) : now;
  const currentPause = w.pausedAt && !w.endedAt ? Math.max(0, now - Date.parse(w.pausedAt)) : 0;
  const ms = end - Date.parse(w.startedAt) - w.pausedSeconds * 1000 - currentPause;
  return Math.max(0, Math.floor(ms / 1000));
}
