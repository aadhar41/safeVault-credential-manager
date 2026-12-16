import { useEffect, useRef } from 'react';

export const DEFAULT_AUTO_LOCK_MS = 2 * 60 * 1000; // 2 minutes

/**
 * Automatically locks the vault after inactivity or when the app/tab backgrounds.
 */
export function useAutoLock({
  isUnlocked,
  timeoutMs = DEFAULT_AUTO_LOCK_MS,
  onLock,
  lockOnBackground = true,
  suspendBackgroundLock = false,
}) {
  const timerRef = useRef(null);
  const onLockRef = useRef(onLock);
  const suspendRef = useRef(suspendBackgroundLock);
  onLockRef.current = onLock;
  suspendRef.current = suspendBackgroundLock;

  useEffect(() => {
    if (!isUnlocked) {
      if (timerRef.current) clearTimeout(timerRef.current);
      return undefined;
    }

    const resetTimer = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (timeoutMs && timeoutMs > 0) {
        timerRef.current = setTimeout(() => {
          onLockRef.current?.();
        }, timeoutMs);
      }
    };

    const activityEvents = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    activityEvents.forEach((evt) => window.addEventListener(evt, resetTimer, { passive: true }));
    resetTimer();

    const handleVisibilityChange = () => {
      if (lockOnBackground && !suspendRef.current && document.hidden) {
        onLockRef.current?.();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    let capListener = null;
    const capApp = globalThis.Capacitor?.Plugins?.App;
    if (lockOnBackground && capApp?.addListener) {
      capListener = capApp.addListener('appStateChange', ({ isActive }) => {
        if (!isActive && !suspendRef.current) {
          onLockRef.current?.();
        }
      });
    }

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (capListener && typeof capListener.remove === 'function') {
        capListener.remove();
      }
    };
  }, [isUnlocked, timeoutMs, lockOnBackground]);
}
