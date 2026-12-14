import * as Haptics from 'expo-haptics';

import { usePreferences } from '@/stores/preferences';

/** Fire-and-forget haptic feedback that respects the user's preference. */
function enabled(): boolean {
  return usePreferences.getState().hapticsEnabled;
}

export const haptics = {
  tap(): void {
    if (enabled()) Haptics.selectionAsync().catch(() => {});
  },
  impact(): void {
    if (enabled()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  success(): void {
    if (enabled())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  warning(): void {
    if (enabled())
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
};
