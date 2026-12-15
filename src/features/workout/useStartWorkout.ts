import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { Alert } from 'react-native';

import {
  startEmptyWorkout,
  startWorkoutFromDay,
  WorkoutInProgressError,
} from '@/repositories/workouts';
import { haptics } from '@/services/haptics';
import { ensureNotificationPermission, initNotifications } from '@/services/notifications';
import { usePreferences } from '@/stores/preferences';

/** Starts a session (from a routine day or empty) and opens the live workout screen. */
export function useStartWorkout() {
  const db = useSQLiteContext();
  const [starting, setStarting] = useState(false);

  const start = async (dayId: string | null) => {
    if (starting) return;
    setStarting(true);
    try {
      if (dayId) await startWorkoutFromDay(db, dayId);
      else await startEmptyWorkout(db);
      haptics.success();
      // Ask for notification permission at the first moment it is useful.
      if (usePreferences.getState().restNotificationsEnabled) {
        initNotifications()
          .then(ensureNotificationPermission)
          .catch(() => {});
      }
      router.push('/workout/active');
    } catch (e) {
      if (e instanceof WorkoutInProgressError) {
        Alert.alert('Entrenamiento en curso', e.message, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Reanudar', onPress: () => router.push('/workout/active') },
        ]);
      } else {
        Alert.alert('No se pudo empezar', e instanceof Error ? e.message : String(e));
      }
    } finally {
      setStarting(false);
    }
  };

  return { start, starting };
}
