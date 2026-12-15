import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Local notifications only (no push, no server). Used to announce the end of a rest
 * period while the app is in the background. In the foreground the app gives its own
 * haptic/visual cue, so foreground notifications are suppressed.
 */

const REST_CHANNEL = 'rest-timer';
let initialized = false;

export async function initNotifications(): Promise<void> {
  if (initialized) return;
  initialized = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: false,
      shouldShowList: false,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(REST_CHANNEL, {
      name: 'Temporizador de descanso',
      importance: AndroidImportance.HIGH,
      vibrationPattern: [0, 300, 150, 300],
      enableVibrate: true,
    });
  }
}

/** Asks once; returns whether notifications can be shown. Never throws. */
export async function ensureNotificationPermission(): Promise<boolean> {
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/** Schedules the "rest over" notification; returns its id or null if unavailable. */
export async function scheduleRestEnd(endsAt: number): Promise<string | null> {
  try {
    await initNotifications();
    if (!(await ensureNotificationPermission())) return null;
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: 'Descanso terminado',
        body: 'Es hora de la siguiente serie.',
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endsAt,
        channelId: REST_CHANNEL,
      },
    });
  } catch (e) {
    console.warn('[RepTrack] Could not schedule rest notification', e);
    return null;
  }
}

export async function cancelNotification(id: string | null): Promise<void> {
  if (!id) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(id);
  } catch {
    // Already fired or removed.
  }
}
