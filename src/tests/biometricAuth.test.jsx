import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Capacitor } from '@capacitor/core';
import { AccessControl, NativeBiometric } from '@capgo/capacitor-native-biometric';
import {
  isBiometricAvailable,
  isBiometricEnabled,
  getBiometricVaultKey,
  saveBiometricVaultKey,
  deleteBiometricVaultKey,
  setBiometricEnabled,
  promptBiometricVerification,
} from '../services/auth/biometricAuth';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

const nativeBiometricMock = vi.hoisted(() => ({
  isAvailable: vi.fn(),
  verifyIdentity: vi.fn(),
  setData: vi.fn(),
  getSecureData: vi.fn(),
  deleteData: vi.fn(),
}));

vi.mock('@capgo/capacitor-native-biometric', () => ({
  AccessControl: { BIOMETRY_CURRENT_SET: 1 },
  NativeBiometric: nativeBiometricMock,
}));

vi.mock('@capacitor/app', () => ({
  App: {
    addListener: vi.fn().mockResolvedValue({ remove: vi.fn().mockResolvedValue(undefined) }),
    minimizeApp: vi.fn(),
  },
}));

describe('Koshak Biometric Unlock (SV-017)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('persists biometric opt-in preference cleanly', () => {
    expect(isBiometricEnabled()).toBe(false);
    setBiometricEnabled(true);
    expect(isBiometricEnabled()).toBe(true);
    setBiometricEnabled(false);
    expect(isBiometricEnabled()).toBe(false);
  });

  it('gracefully falls back when platform biometrics are unavailable', async () => {
    const available = await isBiometricAvailable();
    expect(available).toBe(false);

    const res = await promptBiometricVerification();
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/Master Password/i);
  });

  it('only offers biometric unlock when enabled and explains unsupported devices', async () => {
    await initializeNewVault('BioPass#2026', [], 1000);
    localStorage.setItem('koshak_biometric_enabled', 'true');
    render(<App kdfIterations={1000} autoLockMs={60000} />);

    const bioBtn = await screen.findByRole('button', { name: /Unlock with Biometrics/i });
    expect(bioBtn).toBeInTheDocument();

    fireEvent.click(bioBtn);
    await waitFor(() => {
      const fallbackAlert = screen.getByRole('alert');
      expect(fallbackAlert).toHaveTextContent(/Biometric authentication is not available/i);
      expect(fallbackAlert).toHaveTextContent(/Master Password/i);
    });
  });

  it('stores the vault key behind biometrics and restores the vault after locking', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    nativeBiometricMock.isAvailable.mockResolvedValue({ isAvailable: true });

    let protectedValue = '';
    nativeBiometricMock.setData.mockImplementation(async ({ value }) => {
      protectedValue = value;
    });
    nativeBiometricMock.getSecureData.mockImplementation(async () => ({ value: protectedValue }));

    await initializeNewVault(
      'BiometricVaultPass#2026',
      [{ id: 'bio-record', title: 'Biometric record', username: 'test-user' }],
      1000
    );
    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'BiometricVaultPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));
    await screen.findByText('Biometric record');

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Toggle Biometric Unlock' }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Toggle Biometric Unlock' })).toHaveAttribute('aria-pressed', 'true');
    });

    expect(NativeBiometric.setData).toHaveBeenCalledWith(
      expect.objectContaining({ accessControl: AccessControl.BIOMETRY_CURRENT_SET })
    );

    fireEvent.click(screen.getByRole('button', { name: 'Vault' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lock' }));
    const biometricButton = await screen.findByRole('button', { name: /Unlock with Biometrics/i });
    fireEvent.click(biometricButton);

    await screen.findByText('Biometric record');
    expect(NativeBiometric.getSecureData).toHaveBeenCalled();
    expect(localStorage.getItem('koshak_biometric_enabled')).toBe('true');
  });

  it('round-trips the DEK through native protected storage and removes it when disabled', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    nativeBiometricMock.isAvailable.mockResolvedValue({ isAvailable: true });
    nativeBiometricMock.setData.mockResolvedValue(undefined);
    nativeBiometricMock.deleteData.mockResolvedValue(undefined);

    const { dek } = await initializeNewVault('BiometricServicePass#2026', [], 1000);
    await saveBiometricVaultKey(dek);
    expect(NativeBiometric.setData).toHaveBeenCalledWith(
      expect.objectContaining({
        key: expect.any(String),
        value: expect.any(String),
        accessControl: AccessControl.BIOMETRY_CURRENT_SET,
      })
    );

    const savedValue = NativeBiometric.setData.mock.calls[0][0].value;
    nativeBiometricMock.getSecureData.mockResolvedValue({ value: savedValue });
    const restoredDek = await getBiometricVaultKey();
    expect(restoredDek.algorithm.name).toBe('AES-GCM');
    expect(NativeBiometric.getSecureData).toHaveBeenCalled();

    await deleteBiometricVaultKey();
    expect(NativeBiometric.deleteData).toHaveBeenCalled();
  });
});
