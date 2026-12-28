import { useEffect, useRef } from 'react';

/**
 * Visibility-aware polling hook.
 * Runs callback immediately, repeats every `intervalMs`, pauses when tab is
 * hidden, catches up when visible again, and cleans up reliably on unmount.
 */
export function useAutoPolling(callback, intervalMs = 3000, enabled = true) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return undefined;

    let cancelled = false;

    const invoke = () => {
      if (cancelled || document.hidden) return;
      savedCallback.current();
    };

    invoke();
    const intervalId = setInterval(invoke, intervalMs);

    const handleVisibilityChange = () => {
      if (!document.hidden && !cancelled) {
        savedCallback.current();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [intervalMs, enabled]);
}
