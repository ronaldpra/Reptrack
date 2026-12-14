import Storage from 'expo-sqlite/kv-store';

import type { LengthUnit, WeightUnit } from '@/types/domain';

/**
 * Lightweight device preferences (key-value). Domain data lives in SQLite tables,
 * never here. Backed by `expo-sqlite/kv-store` (AsyncStorage-compatible API).
 */
export type Preferences = {
  weightUnit: WeightUnit;
  lengthUnit: LengthUnit;
  /** Default rest between sets, seconds. */
  defaultRestSeconds: number;
  /** Increment suggested by progressive overload, in kg. */
  weightIncrementKg: number;
  hapticsEnabled: boolean;
  restNotificationsEnabled: boolean;
  keepScreenAwake: boolean;
};

export const DEFAULT_PREFERENCES: Preferences = {
  weightUnit: 'kg',
  lengthUnit: 'cm',
  defaultRestSeconds: 120,
  weightIncrementKg: 2.5,
  hapticsEnabled: true,
  restNotificationsEnabled: true,
  keepScreenAwake: true,
};

const KEY = 'preferences.v1';

/** Merges stored values over defaults so new preference keys get sane values. */
function parse(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const stored = JSON.parse(raw) as Partial<Preferences>;
    return { ...DEFAULT_PREFERENCES, ...stored };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function loadPreferencesSync(): Preferences {
  return parse(Storage.getItemSync(KEY));
}

export async function savePreferences(prefs: Preferences): Promise<void> {
  await Storage.setItemAsync(KEY, JSON.stringify(prefs));
}
