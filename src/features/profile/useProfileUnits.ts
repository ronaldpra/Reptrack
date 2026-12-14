import { usePreferences } from '@/stores/preferences';

import { convertDraftUnits, type ProfileDraft, type Units } from './form';

/**
 * Current display units plus a setter that also persists the preference and
 * re-expresses already-typed values in the new unit.
 */
export function useProfileUnits(setDraft: (fn: (d: ProfileDraft) => ProfileDraft) => void) {
  const weight = usePreferences((s) => s.weightUnit);
  const length = usePreferences((s) => s.lengthUnit);
  const update = usePreferences((s) => s.update);
  const units: Units = { weight, length };

  const changeUnits = (next: Units) => {
    setDraft((d) => convertDraftUnits(d, units, next));
    update({ weightUnit: next.weight, lengthUnit: next.length });
  };

  return { units, changeUnits };
}
