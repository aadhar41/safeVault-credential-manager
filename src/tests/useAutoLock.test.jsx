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
    vi.restoreAllMocks();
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
