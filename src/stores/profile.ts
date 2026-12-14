import { create } from 'zustand';

import type { Db } from '@/database/types';
import { getProfile } from '@/repositories/profile';
import type { UserProfile } from '@/types/models';

type ProfileState = {
  status: 'loading' | 'ready' | 'error';
  profile: UserProfile | null;
  error: string | null;
  /** Re-reads the profile from SQLite (call after any profile/weight change). */
  refresh: (db: Db) => Promise<void>;
};

export const useProfileStore = create<ProfileState>((set) => ({
  status: 'loading',
  profile: null,
  error: null,
  refresh: async (db) => {
    try {
      const profile = await getProfile(db);
      set({ status: 'ready', profile, error: null });
    } catch (e) {
      set({ status: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  },
}));
