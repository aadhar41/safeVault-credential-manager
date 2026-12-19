import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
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
      timerRef.current = null;
      if (suspendRef.current || !timeoutMs || timeoutMs <= 0) {
        return;
      }

      timerRef.current = setTimeout(() => {
        onLockRef.current?.();
      }, timeoutMs);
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
    let disposed = false;
    const removeCapListener = (listener) => {
      listener.remove().catch((error) => {
        console.error('Failed to remove the native app-state listener.', error);
      });
    };

    if (lockOnBackground && Capacitor.isNativePlatform()) {
      CapacitorApp.addListener('appStateChange', ({ isActive }) => {
        if (!disposed && !isActive && !suspendRef.current) {
          onLockRef.current?.();
        }
      }).then((listener) => {
        if (disposed) {
          removeCapListener(listener);
          return;
        }

        capListener = listener;
      }).catch((error) => {
        console.error('Failed to register the native app-state listener.', error);
      });
    }

    return () => {
      disposed = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      activityEvents.forEach((evt) => window.removeEventListener(evt, resetTimer));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (capListener) {
        removeCapListener(capListener);
      }
    };
  }, [isUnlocked, timeoutMs, lockOnBackground, suspendBackgroundLock]);
}
