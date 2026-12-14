import { create } from 'zustand';

import { loadPreferencesSync, savePreferences, type Preferences } from '@/services/preferences';

type PreferencesState = Preferences & {
  update: (patch: Partial<Preferences>) => void;
};

/** Hydrated synchronously at import so the first render already has the user's units. */
export const usePreferences = create<PreferencesState>((set, get) => ({
  ...loadPreferencesSync(),
  update: (patch) => {
    set(patch);
    const { update: _update, ...prefs } = { ...get(), ...patch };
    savePreferences(prefs).catch((e: unknown) => {
      console.error('[RepTrack] Failed to save preferences', e);
    });
  },
}));
