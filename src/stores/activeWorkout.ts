import { create } from 'zustand';

import type { Db } from '@/database/types';
import type { Recommendation } from '@/features/progression/engine';
import { recommendationFor, targetsFromSnapshot } from '@/features/progression/forExercise';
import { getExerciseHistories } from '@/repositories/history';
import {
  getPreviousPerformance,
  getWorkoutSession,
  type PreviousPerformance,
  type WorkoutSession,
} from '@/repositories/workouts';
import { usePreferences } from '@/stores/preferences';

type Derived = {
  previous: Map<string, PreviousPerformance | null>;
  /** Keyed by workout_exercise id: targets can differ per slot. */
  recommendations: Map<string, Recommendation>;
};

/** History-based data for exercises of the session that were not loaded yet. */
async function loadDerived(db: Db, session: WorkoutSession, known: Derived): Promise<Derived> {
  const exerciseIds = [...new Set(session.exercises.map((e) => e.exerciseId))];
  const missing = exerciseIds.filter((id) => !known.previous.has(id));
  const previous = new Map(known.previous);
  if (missing.length > 0) {
    const found = await getPreviousPerformance(db, missing, session.id);
    for (const id of missing) previous.set(id, found.get(id) ?? null);
  }

  const needRec = session.exercises.filter((e) => !known.recommendations.has(e.id));
  const recommendations = new Map(
    [...known.recommendations].filter(([id]) => session.exercises.some((e) => e.id === id)),
  );
  if (needRec.length > 0) {
    const histories = await getExerciseHistories(
      db,
      [...new Set(needRec.map((e) => e.exerciseId))],
      { limit: 6, excludeWorkoutId: session.id },
    );
    const increment = usePreferences.getState().weightIncrementKg;
    for (const e of needRec) {
      recommendations.set(
        e.id,
        recommendationFor(histories.get(e.exerciseId) ?? [], targetsFromSnapshot(e), e, increment),
      );
    }
  }
  return { previous, recommendations };
}

type ActiveWorkoutState = Derived & {
  session: WorkoutSession | null;
  error: string | null;
  load: (db: Db, workoutId: string) => Promise<void>;
  /** Re-reads the session after a write. SQLite stays the source of truth. */
  refresh: (db: Db) => Promise<void>;
  clear: () => void;
};

const EMPTY: Derived = { previous: new Map(), recommendations: new Map() };

export const useActiveWorkout = create<ActiveWorkoutState>((set, get) => ({
  session: null,
  ...EMPTY,
  error: null,

  load: async (db, workoutId) => {
    try {
      const session = await getWorkoutSession(db, workoutId);
      // Keep derived data when reloading the same session (e.g. back from the picker).
      const known = get().session?.id === workoutId ? get() : EMPTY;
      const derived = session ? await loadDerived(db, session, known) : EMPTY;
      set({ session, ...derived, error: null });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) });
    }
  },

  refresh: async (db) => {
    const current = get().session;
    if (!current) return;
    const session = await getWorkoutSession(db, current.id);
    if (!session) {
      set({ session: null });
      return;
    }
    const derived = await loadDerived(db, session, get());
    set({ session, ...derived });
  },

  clear: () => set({ session: null, ...EMPTY, error: null }),
}));
