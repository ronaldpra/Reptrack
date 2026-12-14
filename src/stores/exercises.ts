import { create } from 'zustand';

import type { Db } from '@/database/types';
import { listExercises } from '@/repositories/exercises';
import type { Exercise } from '@/types/models';

type ExerciseLibraryState = {
  exercises: Exercise[];
  status: 'idle' | 'loading' | 'ready' | 'error';
  error: string | null;
  /** Loads once; pass `force` after creating/editing/deleting. */
  load: (db: Db, force?: boolean) => Promise<void>;
};

/** In-memory cache of the active exercise library (~100 rows, cheap to hold). */
export const useExerciseLibrary = create<ExerciseLibraryState>((set, get) => ({
  exercises: [],
  status: 'idle',
  error: null,
  load: async (db, force = false) => {
    const { status } = get();
    if (!force && (status === 'ready' || status === 'loading')) return;
    set({ status: 'loading' });
    try {
      set({ exercises: await listExercises(db), status: 'ready', error: null });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  },
}));
