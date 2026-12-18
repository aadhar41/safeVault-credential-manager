import { Capacitor } from '@capacitor/core';
import { AccessControl, NativeBiometric } from '@capgo/capacitor-native-biometric';
import { base64ToBytes, bytesToBase64 } from '../crypto/vaultCrypto';

const BIOMETRIC_PREF_KEY = 'koshak_biometric_enabled';
const BIOMETRIC_VAULT_KEY = 'koshak.vault.dek.v1';

export function isBiometricEnabled() {
  try {
    return localStorage.getItem(BIOMETRIC_PREF_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setBiometricEnabled(enabled) {
  localStorage.setItem(BIOMETRIC_PREF_KEY, enabled ? 'true' : 'false');
}

export async function isBiometricAvailable() {
  if (!Capacitor.isNativePlatform()) {
    return false;
  }

  try {
    const result = await NativeBiometric.isAvailable();
    return Boolean(result.isAvailable);
  } catch {
    return false;
  }
}

export async function saveBiometricVaultKey(dek) {
  if (!(await isBiometricAvailable())) {
    throw new Error('Biometric authentication is not available on this device.');
  }

  const rawKey = await globalThis.crypto.subtle.exportKey('raw', dek);
  await NativeBiometric.setData({
    key: BIOMETRIC_VAULT_KEY,
    value: bytesToBase64(new Uint8Array(rawKey)),
    accessControl: AccessControl.BIOMETRY_CURRENT_SET,
    title: 'Protect Koshak Vault',
    negativeButtonText: 'Cancel',
  });
}

export async function getBiometricVaultKey() {
  if (!Capacitor.isNativePlatform()) {
    throw new Error('Biometric vault unlock is only available in the native app.');
  }

  const { value } = await NativeBiometric.getSecureData({
    key: BIOMETRIC_VAULT_KEY,
    title: 'Unlock Koshak Vault',
    reason: 'Authenticate to unlock your vault.',
  });

  return globalThis.crypto.subtle.importKey(
    'raw',
    base64ToBytes(value),
    { name: 'AES-GCM' },
    true,
    ['encrypt', 'decrypt']
  );
}

export async function deleteBiometricVaultKey() {
  if (Capacitor.isNativePlatform()) {
    await NativeBiometric.deleteData({ key: BIOMETRIC_VAULT_KEY });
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
    await NativeBiometric.verifyIdentity({
      reason,
      title: 'Koshak Biometric Unlock',
      subtitle: 'Authenticate to access your vault',
      description: 'Use your device biometrics to continue.',
    });
    return { ok: true, reason };
  } catch {
    return {
      ok: false,
      reason: 'Biometric verification was cancelled or failed. Use your Master Password to unlock.',
    };
  }
}
