import type { WeightUnit } from '@/types/domain';
import { formatNumber, kgToUnit } from '@/utils/units';

import { STANDARDS, type StandardKey } from './standards';

const dec = (n: number, d = 2) => formatNumber(n, d).replace('.', ',');

/** Human-readable score: "1,17 × peso corporal", "22 reps", "+16 % sobre tu inicio". */
export function formatScore(standard: StandardKey, score: number): string {
  switch (STANDARDS[standard].kind) {
    case 'strength':
    case 'bodyweightLoad':
      return `${dec(score)} × peso corporal`;
    case 'reps':
      return `${Math.round(score)} reps`;
    case 'personal':
      return `${score >= 0 ? '+' : ''}${Math.round(score * 100)} % sobre tu primera sesión`;
  }
}

/**
 * Concrete requirement for a threshold, using the current body weight:
 * strength → estimated 1RM; bodyweight load → added load at 1RM; reps; personal %.
 */
export function formatRequirement(
  standard: StandardKey,
  threshold: number,
  bodyWeightKg: number | null,
  unit: WeightUnit,
): string {
  const kind = STANDARDS[standard].kind;
  const w = (kg: number) => `${dec(kgToUnit(kg, unit), 1)} ${unit}`;
  if (kind === 'reps') return `${threshold} reps en una serie`;
  if (kind === 'personal') return `+${Math.round(threshold * 100)} % de 1RM est.`;
  const ratio = `${dec(threshold)} × PC`;
  if (!bodyWeightKg) return ratio;
  if (kind === 'bodyweightLoad') {
    const added = threshold * bodyWeightKg - bodyWeightKg;
    return added <= 0.05
      ? `${ratio} · 1 repetición sin lastre`
      : `${ratio} · 1RM con +${w(added)} de lastre`;
  }
  return `${ratio} · 1RM est. ${w(threshold * bodyWeightKg)}`;
}
