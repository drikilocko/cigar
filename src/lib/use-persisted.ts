import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useRef, useState } from 'react';

const PREFIX = 'vitola-pref:';

/**
 * Small device-local preference (screen answers, last choices…), outside the app store.
 * Starts with `initial`, then switches to the saved value once read. Writes are fire-and-forget.
 */
export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial);
  const touched = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return; // static web render
    let alive = true;
    AsyncStorage.getItem(PREFIX + key)
      .then((raw) => {
        if (alive && raw != null && !touched.current) setValue(JSON.parse(raw) as T);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [key]);

  const set = useCallback(
    (next: T) => {
      touched.current = true;
      setValue(next);
      AsyncStorage.setItem(PREFIX + key, JSON.stringify(next)).catch(() => {});
    },
    [key],
  );

  return [value, set] as const;
}
