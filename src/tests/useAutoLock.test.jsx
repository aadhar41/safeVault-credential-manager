import { act, renderHook } from '@testing-library/react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useAutoLock } from '../hooks/useAutoLock';

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn(),
  },
}));

describe('useAutoLock native listener cleanup', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('pauses the inactivity timeout during external activity and restarts it afterward', () => {
    vi.useFakeTimers();
    const onLock = vi.fn();
    const { rerender } = renderHook(
      ({ suspendBackgroundLock }) =>
        useAutoLock({
          isUnlocked: true,
          onLock,
          timeoutMs: 100,
          suspendBackgroundLock,
        }),
      { initialProps: { suspendBackgroundLock: false } }
    );

    act(() => {
      vi.advanceTimersByTime(50);
    });
    rerender({ suspendBackgroundLock: true });

    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onLock).not.toHaveBeenCalled();

    rerender({ suspendBackgroundLock: false });
    act(() => {
      vi.advanceTimersByTime(99);
    });
    expect(onLock).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onLock).toHaveBeenCalledOnce();
  });

  it('removes a native listener that resolves after the hook unmounts', async () => {
    let resolveListener;
    const registration = new Promise((resolve) => {
      resolveListener = resolve;
    });
    const remove = vi.fn().mockResolvedValue(undefined);

    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(CapacitorApp, 'addListener').mockReturnValue(registration);

    const { unmount } = renderHook(() =>
      useAutoLock({ isUnlocked: true, onLock: vi.fn(), timeoutMs: 0 })
    );

    unmount();

    await act(async () => {
      resolveListener({ remove });
      await registration;
    });

    expect(remove).toHaveBeenCalledOnce();
  });
});
