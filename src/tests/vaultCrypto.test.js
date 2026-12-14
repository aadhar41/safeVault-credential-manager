import { describe, it, expect, beforeEach } from 'vitest';
import {
  createVaultEnvelope,
  unlockVaultEnvelope,
  encryptPayload,
  rotateVaultPassword,
} from '../services/crypto/vaultCrypto';
import {
  VAULT_V2_KEY,
  LEGACY_PLAINTEXT_KEY,
  getVaultState,
  migrateLegacyVault,
  unlockStoredVault,
  saveVaultRecords,
  changeVaultMasterPassword,
} from '../services/storage/vaultStorage';

const TEST_ITERATIONS = 1000;

describe('Koshak Web Crypto & Encrypted Storage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('encrypts and decrypts vault records with AES-256-GCM and rejects wrong passwords', async () => {
    const sample = [
      { id: '1', title: 'Email', username: 'alice', password: 'TestPassword#99' },
    ];

    const { envelope } = await createVaultEnvelope('CorrectHorseBatteryStaple!', sample, TEST_ITERATIONS);
    expect(envelope.version).toBe(2);
    expect(envelope.kdf.algorithm).toBe('PBKDF2');
    expect(JSON.stringify(envelope)).not.toContain('TestPassword#99');

    const unlocked = await unlockVaultEnvelope(envelope, 'CorrectHorseBatteryStaple!');
    expect(unlocked.records).toEqual(sample);

    await expect(
      unlockVaultEnvelope(envelope, 'WrongMasterPassword!')
    ).rejects.toThrow();
  });

  it('generates a unique IV on every encryption write', async () => {
    const { dek } = await createVaultEnvelope('StrongPassphrase123!', [], TEST_ITERATIONS);
    const box1 = await encryptPayload({ secret: 'abc' }, dek);
    const box2 = await encryptPayload({ secret: 'abc' }, dek);

    expect(box1.iv).not.toBe(box2.iv);
    expect(box1.ciphertext).not.toBe(box2.ciphertext);
  });

  it('rejects tampered ciphertext via GCM authentication tag', async () => {
    const { envelope } = await createVaultEnvelope(
      'StrongPassphrase123!',
      [{ id: '1', title: 'Bank', password: 'SecretValue123' }],
      TEST_ITERATIONS
    );

    const tampered = {
      ...envelope,
      vault: {
        ...envelope.vault,
        ciphertext:
          (envelope.vault.ciphertext[0] === 'A' ? 'B' : 'A') +
          envelope.vault.ciphertext.slice(1),
      },
    };

    await expect(
      unlockVaultEnvelope(tampered, 'StrongPassphrase123!')
    ).rejects.toThrow();
  });

  it('migrates legacy safevault_credentials safely and deletes plaintext only after verification', async () => {
    const legacyData = [
      { id: 'leg-1', title: 'GitHub', username: 'aadhar41', password: 'LegacySamplePassword1!' },
      { id: 'leg-2', title: 'Portal', username: 'user', password: 'LegacySamplePassword2!' },
    ];
    localStorage.setItem(LEGACY_PLAINTEXT_KEY, JSON.stringify(legacyData));

    expect(getVaultState()).toEqual({ status: 'migration_required', legacyCount: 2 });

    const migrated = await migrateLegacyVault('NewVaultMasterPass#2026', TEST_ITERATIONS);
    expect(migrated.records).toHaveLength(2);
    expect(localStorage.getItem(LEGACY_PLAINTEXT_KEY)).toBeNull();
    expect(localStorage.getItem(VAULT_V2_KEY)).not.toBeNull();
    expect(localStorage.getItem(VAULT_V2_KEY)).not.toContain('LegacySamplePassword1!');

    expect(getVaultState().status).toBe('locked');

    const unlocked = await unlockStoredVault('NewVaultMasterPass#2026');
    expect(unlocked.records).toEqual(legacyData);
  });

  it('saves updated records and rotates master password without losing data', async () => {
    const { dek } = await migrateLegacyVault('InitialPassphrase#1', TEST_ITERATIONS);
    const updatedRecords = [
      { id: 'new-1', title: 'Server SSH', username: 'root', password: 'RotatedTestSecret!7' },
    ];

    await saveVaultRecords(updatedRecords, dek);
    await changeVaultMasterPassword('InitialPassphrase#1', 'UpdatedPassphrase#2', TEST_ITERATIONS);

    await expect(unlockStoredVault('InitialPassphrase#1')).rejects.toThrow();

    const reopened = await unlockStoredVault('UpdatedPassphrase#2');
    expect(reopened.records).toEqual(updatedRecords);
  });
});
