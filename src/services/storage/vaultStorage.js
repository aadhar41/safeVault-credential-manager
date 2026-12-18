import {
  createVaultEnvelope,
  unlockVaultEnvelope,
  encryptPayload,
  decryptPayload,
  rotateVaultPassword,
} from '../crypto/vaultCrypto';

export const VAULT_V2_KEY = 'koshak_vault_v2';
export const LEGACY_PLAINTEXT_KEY = 'safevault_credentials';

export function getVaultState() {
  const v2Raw = localStorage.getItem(VAULT_V2_KEY);
  if (v2Raw) {
    return { status: 'locked', hasLegacy: Boolean(localStorage.getItem(LEGACY_PLAINTEXT_KEY)) };
  }

  const legacyRaw = localStorage.getItem(LEGACY_PLAINTEXT_KEY);
  if (legacyRaw) {
    try {
      const parsed = JSON.parse(legacyRaw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { status: 'migration_required', legacyCount: parsed.length };
      }
    } catch {
      return { status: 'migration_corrupt' };
    }
  }

  return { status: 'uninitialized' };
}

export function readLegacyRecords() {
  const legacyRaw = localStorage.getItem(LEGACY_PLAINTEXT_KEY);
  if (!legacyRaw) return [];
  const parsed = JSON.parse(legacyRaw);
  if (!Array.isArray(parsed)) {
    throw new Error('Legacy storage format is invalid.');
  }
  return parsed;
}

export async function initializeNewVault(masterPassword, initialRecords = [], iterations) {
  const { envelope, dek } = await createVaultEnvelope(masterPassword, initialRecords, iterations);
  localStorage.setItem(VAULT_V2_KEY, JSON.stringify(envelope));
  return { envelope, dek, records: initialRecords };
}

/**
 * Migrates legacy plaintext `safevault_credentials` into `koshak_vault_v2`.
 * Verifies encrypted persistence and record count before deleting plaintext.
 */
export async function migrateLegacyVault(masterPassword, iterations) {
  const legacyRecords = readLegacyRecords();
  const { envelope, dek } = await createVaultEnvelope(masterPassword, legacyRecords, iterations);

  localStorage.setItem(VAULT_V2_KEY, JSON.stringify(envelope));

  // Verify round-trip read and decryption before removing legacy plaintext
  const storedRaw = localStorage.getItem(VAULT_V2_KEY);
  if (!storedRaw) {
    throw new Error('Failed to persist encrypted vault envelope.');
  }
  const verified = await unlockVaultEnvelope(JSON.parse(storedRaw), masterPassword);
  if (verified.records.length !== legacyRecords.length) {
    throw new Error('Migration verification failed: record count mismatch.');
  }

  localStorage.removeItem(LEGACY_PLAINTEXT_KEY);
  return { dek, records: verified.records };
}

export async function unlockStoredVault(masterPassword) {
  const raw = localStorage.getItem(VAULT_V2_KEY);
  if (!raw) {
    throw new Error('No encrypted vault found.');
  }
  const envelope = JSON.parse(raw);
  return unlockVaultEnvelope(envelope, masterPassword);
}

export async function unlockStoredVaultWithDek(dek) {
  const raw = localStorage.getItem(VAULT_V2_KEY);
  if (!raw) {
    throw new Error('No encrypted vault found.');
  }

  const envelope = JSON.parse(raw);
  if (envelope?.version !== 2 || !envelope?.vault) {
    throw new Error('Invalid or unsupported vault envelope format.');
  }

  const payload = await decryptPayload(envelope.vault, dek);
  return {
    dek,
    records: Array.isArray(payload.records) ? payload.records : [],
  };
}

export async function saveVaultRecords(records, dek) {
  const raw = localStorage.getItem(VAULT_V2_KEY);
  if (!raw) {
    throw new Error('Cannot save records: vault is not initialized.');
  }
  const envelope = JSON.parse(raw);
  const updatedVault = await encryptPayload(
    { records, updatedAt: new Date().toISOString() },
    dek
  );
  const nextEnvelope = { ...envelope, vault: updatedVault };
  localStorage.setItem(VAULT_V2_KEY, JSON.stringify(nextEnvelope));
  return nextEnvelope;
}

export async function changeVaultMasterPassword(currentMasterPassword, newMasterPassword, iterations) {
  const raw = localStorage.getItem(VAULT_V2_KEY);
  if (!raw) {
    throw new Error('No encrypted vault found.');
  }
  const envelope = JSON.parse(raw);
  const { dek, records } = await unlockVaultEnvelope(envelope, currentMasterPassword);
  const rotatedEnvelope = await rotateVaultPassword(envelope, dek, newMasterPassword, iterations);
  localStorage.setItem(VAULT_V2_KEY, JSON.stringify(rotatedEnvelope));
  return { dek, records };
}
