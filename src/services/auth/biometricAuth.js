import { Capacitor } from '@capacitor/core';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';

const BIOMETRIC_PREF_KEY = 'koshak_biometric_enabled';

export function isBiometricEnabled() {
  try {
    return localStorage.getItem(BIOMETRIC_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setBiometricEnabled(enabled) {
  try {
    localStorage.setItem(BIOMETRIC_PREF_KEY, enabled ? 'true' : 'false');
  } catch {
    // ignore storage errors
  }
}

export async function isBiometricAvailable() {
  try {
    if (Capacitor.isNativePlatform()) {
      const result = await NativeBiometric.isAvailable();
      return Boolean(result.isAvailable);
    }
    if (
      typeof window !== 'undefined' &&
      window.PublicKeyCredential &&
      typeof window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable === 'function'
    ) {
      return await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return false;
  } catch {
    return false;
  }
}

export async function promptBiometricVerification({ reason = 'Unlock Koshak Vault' } = {}) {
  const available = await isBiometricAvailable();
  if (!available) {
    return {
      ok: false,
      reason: 'Biometric authentication is not available on this device. Please use your Master Password.',
    };
  }

  try {
    if (Capacitor.isNativePlatform()) {
      await NativeBiometric.verifyIdentity({
        reason,
        title: 'Koshak Biometric Unlock',
        subtitle: 'Authenticate to access your vault',
        description: 'Place your finger on the sensor',
      });
      return { ok: true, reason };
    }

    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    await navigator.credentials.get({
      publicKey: {
        challenge,
        timeout: 60000,
        userVerification: 'required',
      },
    });
    return { ok: true, reason };
  } catch {
    return {
      ok: false,
      reason: 'Biometric verification was cancelled or failed. Use your Master Password to unlock.',
    };
  }
}
