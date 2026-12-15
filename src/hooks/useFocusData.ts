import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export type FocusData<T> = {
  data: T | undefined;
  error: string | null;
  /** Re-runs the loader (e.g. after a write on the same screen). */
  reload: () => Promise<void>;
};

/**
 * Runs `loader` every time the screen gains focus, so data edited on a pushed
 * screen is fresh when the user comes back. `loader` must be stable (useCallback).
 */
export function useFocusData<T>(loader: () => Promise<T>): FocusData<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setData(await loader());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [loader]);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload]),
  );

  return { data, error, reload };
}
