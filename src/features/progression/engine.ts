import type { Equipment, ExerciseType } from '@/types/domain';
import type { SetType } from '@/types/models';

/**
 * Double progression, driven only by logged data:
 *   1. Keep the load and add reps until every working set reaches the top of the range
 *      at (or near) the target RIR.
 *   2. Then add a small increment and start again from the bottom of the range.
 * Recommendations are suggestions: the UI applies them only after explicit confirmation.
 */

export type HistorySet = { weightKg: number; reps: number; rir: number | null; setType: SetType };

export type HistorySession = {
  workoutId: string;
  localDate: string;
  repMin: number | null;
  repMax: number | null;
  targetRir: number | null;
  sets: HistorySet[];
};

export type Targets = { repMin: number; repMax: number; targetRir: number | null };

export type ExerciseStatus = 'progressing' | 'stable' | 'stagnation' | 'insufficient';

export type RecommendationAction = 'increase' | 'build_reps' | 'hold' | 'no_data';

export type Recommendation = {
  action: RecommendationAction;
  /** Load to use next session (kg). Null when there is no history. */
  weightKg: number | null;
  /** Change versus the last top working weight (kg). */
  deltaKg: number;
  /** Rep goal for the next session, e.g. "8–12" or "≥ 9". */
  repGoal: string;
  reason: string;
  status: ExerciseStatus;
  statusReason: string;
  /** The session the recommendation is based on. */
  basedOn: HistorySession | null;
};

export const DEFAULT_TARGETS: Targets = { repMin: 8, repMax: 12, targetRir: 2 };

/** Allowed RIR slack: one rep closer to failure than planned still counts as on target. */
const RIR_TOLERANCE = 1;
/** Changes below 1 % are noise, not progress or decline. */
const TREND_THRESHOLD = 0.01;

function workingSets(session: HistorySession): HistorySet[] {
  return session.sets.filter((s) => s.setType !== 'warmup' && s.reps > 0);
}

/** Heaviest load used for working sets in a session. */
export function topWeight(session: HistorySession): number {
  return workingSets(session).reduce((m, s) => Math.max(m, s.weightKg), 0);
}

/**
 * Session performance for trend detection: best Epley estimate across working sets.
 * Not capped at 12 reps here because only the relative change matters.
 */
export function performanceScore(session: HistorySession): number {
  return workingSets(session).reduce((best, s) => {
    const load = s.weightKg > 0 ? s.weightKg * (1 + s.reps / 30) : s.reps;
    return Math.max(best, load);
  }, 0);
}

/**
 * Increment suggested after hitting the top of the range. Isolation work and small
 * equipment use half the configured step (min 1 kg) because absolute loads are lower.
 */
export function incrementFor(
  baseIncrementKg: number,
  exerciseType: ExerciseType,
  equipment: Equipment,
): number {
  const small =
    exerciseType === 'isolation' || equipment === 'dumbbell' || equipment === 'kettlebell';
  return small ? Math.max(1, baseIncrementKg / 2) : baseIncrementKg;
}

export function roundToStep(value: number, step: number): number {
  if (step <= 0) return value;
  return Math.round(Math.round(value / step) * step * 100) / 100;
}

export function classifyTrend(sessions: readonly HistorySession[]): {
  status: ExerciseStatus;
  statusReason: string;
} {
  const scores = sessions.map(performanceScore).filter((s) => s > 0);
  if (scores.length < 2) {
    return {
      status: 'insufficient',
      statusReason: 'Hacen falta al menos dos sesiones para ver una tendencia.',
    };
  }
  const n = scores.length;
  const last = scores[n - 1] as number;
  const prev = scores[n - 2] as number;
  const before = n >= 3 ? (scores[n - 3] as number) : null;

  const dropped = (a: number, b: number) => b < a * (1 - TREND_THRESHOLD);
  if (before !== null && dropped(before, prev) && dropped(prev, last)) {
    return {
      status: 'stagnation',
      statusReason:
        'Tu rendimiento ha bajado en las dos últimas sesiones. Puede ser buen momento para revisar descanso, sueño, alimentación o reducir el volumen. Es una señal de tus registros, no un diagnóstico.',
    };
  }

  const window = scores.slice(Math.max(0, n - 4), n - 1);
  const bestBefore = Math.max(...window);
  if (last > bestBefore * (1 + TREND_THRESHOLD)) {
    return { status: 'progressing', statusReason: 'Superas tu mejor rendimiento reciente.' };
  }
  if (n >= 4 && last <= bestBefore) {
    return {
      status: 'stable',
      statusReason: 'Sin mejoras en las últimas sesiones. Mantener la constancia suele bastar.',
    };
  }
  return { status: 'stable', statusReason: 'Rendimiento similar a sesiones recientes.' };
}

function rirOnTarget(set: HistorySet, targetRir: number | null): boolean {
  if (targetRir === null || set.rir === null) return true;
  return set.rir >= targetRir - RIR_TOLERANCE;
}

function fmt(kg: number): string {
  return Number(kg.toFixed(2)).toString().replace('.', ',');
}

/**
 * @param sessions Chronological history (oldest first) of completed sessions.
 * @param targets  Current targets (from the routine). Falls back to the last session's.
 */
export function recommend(
  sessions: readonly HistorySession[],
  targets: Partial<Targets> | null,
  incrementKg: number,
): Recommendation {
  const trend = classifyTrend(sessions);
  const last = [...sessions].reverse().find((s) => workingSets(s).length > 0) ?? null;

  if (!last) {
    return {
      action: 'no_data',
      weightKg: null,
      deltaKg: 0,
      repGoal: '',
      reason:
        'Sin registros anteriores. Elige un peso con el que llegues al rango con buena técnica.',
      ...trend,
      basedOn: null,
    };
  }

  const repMin = targets?.repMin ?? last.repMin ?? DEFAULT_TARGETS.repMin;
  const repMax = Math.max(repMin, targets?.repMax ?? last.repMax ?? DEFAULT_TARGETS.repMax);
  const targetRir = targets?.targetRir !== undefined ? targets.targetRir : (last.targetRir ?? null);

  const top = topWeight(last);
  const topSets = workingSets(last).filter((s) => s.weightKg === top);
  const allAtTop = topSets.every((s) => s.reps >= repMax);
  const rirOk = topSets.every((s) => rirOnTarget(s, targetRir));
  const allInRange = topSets.every((s) => s.reps >= repMin);
  const minReps = Math.min(...topSets.map((s) => s.reps));
  const loadLabel = top > 0 ? `${fmt(top)} kg` : 'tu peso corporal';

  const base = { ...trend, basedOn: last };

  if (allAtTop && rirOk) {
    const next = roundToStep(top + incrementKg, Math.min(incrementKg, 1.25));
    return {
      ...base,
      action: 'increase',
      weightKg: next,
      deltaKg: next - top,
      repGoal: `${repMin}–${repMax}`,
      reason:
        top > 0
          ? `Completaste ${topSets.length}×${repMax}+ con ${loadLabel}${targetRir !== null ? ` y RIR ≥ ${targetRir - RIR_TOLERANCE}` : ''}. Sube un poco la carga y vuelve a la parte baja del rango.`
          : `Llegaste a ${repMax}+ repeticiones en todas las series. Puedes añadir lastre o pasar a una variante más difícil.`,
    };
  }

  if (allAtTop && !rirOk) {
    return {
      ...base,
      action: 'hold',
      weightKg: top,
      deltaKg: 0,
      repGoal: `${repMax} con RIR ${targetRir}`,
      reason: `Llegaste a ${repMax} repeticiones, pero más cerca del fallo de lo previsto (RIR objetivo ${targetRir}). Mantén ${loadLabel} hasta que salga con más margen.`,
    };
  }

  if (allInRange) {
    return {
      ...base,
      action: 'build_reps',
      weightKg: top,
      deltaKg: 0,
      repGoal: `≥ ${Math.min(repMax, minReps + 1)}`,
      reason: `Estás dentro del rango ${repMin}–${repMax}. Mantén ${loadLabel} y suma repeticiones hasta llegar a ${repMax} en todas las series.`,
    };
  }

  return {
    ...base,
    action: 'hold',
    weightKg: top,
    deltaKg: 0,
    repGoal: `${repMin}–${repMax}`,
    reason: `Alguna serie quedó por debajo de ${repMin} repeticiones. Mantén ${loadLabel} y céntrate en alcanzar el rango.`,
  };
}

export const STATUS_LABELS: Record<ExerciseStatus, string> = {
  progressing: 'Progresando',
  stable: 'Estable',
  stagnation: 'Posible estancamiento',
  insufficient: 'Pocos datos',
};
