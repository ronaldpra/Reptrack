import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { cancelNotification, scheduleRestEnd } from '@/services/notifications';
import { usePreferences } from '@/stores/preferences';

type Persisted = { endsAt: number; total: number; notificationId: string | null };

type RestTimerState = {
  /** Epoch ms when the rest ends; null when no rest is running. */
  endsAt: number | null;
  total: number;
  notificationId: string | null;
  start: (seconds: number) => void;
  addTime: (seconds: number) => void;
  skip: () => void;
};

const KEY = 'rest-timer.v1';

function persist(value: Persisted | null) {
  try {
    if (value) Storage.setItemSync(KEY, JSON.stringify(value));
    else Storage.removeItemSync(KEY);
  } catch {
    // Non-critical: the timer still works in memory.
  }
}

function restore(): Persisted | null {
  try {
    const raw = Storage.getItemSync(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Persisted;
    return v.endsAt > Date.now() ? v : null;
  } catch {
    return null;
  }
}

/**
 * Rest timer based on an absolute end time, so it stays correct while the app is
 * backgrounded or killed (state is restored from kv-store on launch).
 */
export const useRestTimer = create<RestTimerState>((set, get) => {
  const restored = restore();

  const reschedule = async (endsAt: number) => {
    await cancelNotification(get().notificationId);
    const id = usePreferences.getState().restNotificationsEnabled
      ? await scheduleRestEnd(endsAt)
      : null;
    // Ignore if the timer changed while scheduling.
    if (get().endsAt === endsAt) {
      set({ notificationId: id });
      persist({ endsAt, total: get().total, notificationId: id });
    } else {
      await cancelNotification(id);
    }
  };

  return {
    endsAt: restored?.endsAt ?? null,
    total: restored?.total ?? 0,
    notificationId: restored?.notificationId ?? null,

    start: (seconds) => {
      if (seconds <= 0) {
        get().skip();
        return;
      }
      const endsAt = Date.now() + seconds * 1000;
      set({ endsAt, total: seconds });
      persist({ endsAt, total: seconds, notificationId: get().notificationId });
      reschedule(endsAt);
    },

    addTime: (seconds) => {
      const { endsAt, total } = get();
      if (endsAt === null) return;
      const next = Math.max(Date.now(), endsAt + seconds * 1000);
      set({ endsAt: next, total: Math.max(1, total + seconds) });
      reschedule(next);
    },

    skip: () => {
      cancelNotification(get().notificationId);
      set({ endsAt: null, total: 0, notificationId: null });
      persist(null);
    },
  };
});
