import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import {
  isBiometricAvailable,
  isBiometricEnabled,
  setBiometricEnabled,
  promptBiometricVerification,
} from '../services/auth/biometricAuth';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Biometric Unlock (SV-017)', () => {
  beforeEach(() => {
    localStorage.clear();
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

  it('renders Unlock with Fingerprint button on Lock Screen and displays fallback message', async () => {
    await initializeNewVault('BioPass#2026', [], 1000);
    render(<App kdfIterations={1000} autoLockMs={60000} />);

    const bioBtn = await screen.findByRole('button', { name: /Unlock with Fingerprint/i });
    expect(bioBtn).toBeInTheDocument();

    fireEvent.click(bioBtn);
    await waitFor(() => {
      const fallbackAlert = screen.getByRole('alert');
      expect(fallbackAlert).toHaveTextContent(/Biometric authentication is not available/i);
      expect(fallbackAlert).toHaveTextContent(/Master Password/i);
    });
  });
});
