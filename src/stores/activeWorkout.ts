import { create } from 'zustand';

import type { Db } from '@/database/types';
import {
  getPreviousPerformance,
  getWorkoutSession,
  type PreviousPerformance,
  type WorkoutSession,
} from '@/repositories/workouts';

async function loadPrevious(
  db: Db,
  exerciseIds: string[],
  workoutId: string,
): Promise<Map<string, PreviousPerformance | null>> {
  const found = await getPreviousPerformance(db, exerciseIds, workoutId);
  return new Map(exerciseIds.map((id) => [id, found.get(id) ?? null]));
}

type ActiveWorkoutState = {
  session: WorkoutSession | null;
  /** Last completed performance per exercise id; null = no history (already checked). */
  previous: Map<string, PreviousPerformance | null>;
  error: string | null;
  load: (db: Db, workoutId: string) => Promise<void>;
  /** Re-reads the session after a write. SQLite stays the source of truth. */
  refresh: (db: Db) => Promise<void>;
  clear: () => void;
};

export const useActiveWorkout = create<ActiveWorkoutState>((set, get) => ({
  session: null,
  previous: new Map(),
  error: null,

  load: async (db, workoutId) => {
    try {
      const session = await getWorkoutSession(db, workoutId);
      const previous = session
        ? await loadPrevious(
            db,
            [...new Set(session.exercises.map((e) => e.exerciseId))],
            session.id,
          )
        : new Map<string, PreviousPerformance | null>();
      set({ session, previous, error: null });
    } catch (e) {
      set({ error: e instanceof Error ? e.message : String(e) });
    }
  },

  refresh: async (db) => {
    const current = get().session;
    if (!current) return;
    const session = await getWorkoutSession(db, current.id);
    // Fetch history only for exercises not seen yet (added or replaced mid-session).
    const missing = session
      ? [...new Set(session.exercises.map((e) => e.exerciseId))].filter(
          (id) => !get().previous.has(id),
        )
      : [];
    if (missing.length > 0 && session) {
      const extra = await loadPrevious(db, missing, session.id);
      set({ previous: new Map([...get().previous, ...extra]) });
    }
    set({ session });
  },

  clear: () => set({ session: null, previous: new Map(), error: null }),
}));
