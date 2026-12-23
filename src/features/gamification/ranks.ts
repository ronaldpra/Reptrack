import type { Sex } from '@/types/domain';

import { estimateOneRepMax } from '../workout/metrics';
import {
  FEMALE_STRENGTH_FACTOR,
  RANKS,
  STANDARDS,
  type RankKey,
  type StandardKey,
} from './standards';

export type RankSet = { weightKg: number; reps: number };

/**
 * Thresholds for a standard, adjusted for the profile sex when it is "female":
 * strength ratios ×0.7; body-weight-load ratios scale only the part above 1×BW.
 */
export function thresholdsFor(standard: StandardKey, sex: Sex | null): number[] {
  const s = STANDARDS[standard];
  if (sex !== 'female') return [...s.thresholds];
  if (s.kind === 'strength') return s.thresholds.map((t) => t * FEMALE_STRENGTH_FACTOR);
  if (s.kind === 'bodyweightLoad') {
    return s.thresholds.map((t) => 1 + (t - 1) * FEMALE_STRENGTH_FACTOR);
  }
  return [...s.thresholds];
}

/**
 * Score of one set for a standard (higher is better), or null if the set can't score.
 * - strength: e1RM / BW
 * - bodyweightLoad: e1RM of (BW + added) / BW
 * - reps: reps
 * - personal: e1RM (kg); compared later against the first session's value
 */
export function setScore(
  standard: StandardKey,
  set: RankSet,
  bodyWeightKg: number | null,
): number | null {
  const kind = STANDARDS[standard].kind;
  if (kind === 'reps') return set.reps > 0 ? set.reps : null;
  if (kind === 'personal') {
    // Unloaded or high-rep work: fall back to reps × load so progress still counts.
    return (
      estimateOneRepMax(set.weightKg, set.reps) ??
      (set.weightKg > 0 ? set.weightKg * set.reps : set.reps)
    );
  }
  if (!bodyWeightKg || bodyWeightKg <= 0) return null;
  const load = kind === 'bodyweightLoad' ? bodyWeightKg + set.weightKg : set.weightKg;
  const e1rm = estimateOneRepMax(load, set.reps);
  return e1rm === null ? null : e1rm / bodyWeightKg;
}

/** Rank index for a score: 0 = Hierro … 6 = Élite. */
export function rankIndex(score: number, thresholds: readonly number[]): number {
  let idx = 0;
  thresholds.forEach((t, i) => {
    if (score >= t - 1e-9) idx = i + 1;
  });
  return idx;
}

export type RankProgress = {
  rank: RankKey;
  index: number;
  next: RankKey | null;
  /** Threshold needed for the next rank (same unit as the score). */
  nextThreshold: number | null;
  /** 0–1 progress from the current rank threshold to the next. */
  progress: number;
};

export function rankProgress(score: number, thresholds: readonly number[]): RankProgress {
  const index = rankIndex(score, thresholds);
  const rank = RANKS[index] as RankKey;
  if (index >= thresholds.length) {
    return { rank, index, next: null, nextThreshold: null, progress: 1 };
  }
  const lower = index === 0 ? 0 : (thresholds[index - 1] as number);
  const upper = thresholds[index] as number;
  return {
    rank,
    index,
    next: RANKS[index + 1] as RankKey,
    nextThreshold: upper,
    progress: Math.max(0, Math.min(1, (score - lower) / (upper - lower))),
  };
}
