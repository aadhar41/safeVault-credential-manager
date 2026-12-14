import { describe, it, expect } from 'vitest';
import {
  createEncryptedBackup,
  parseAndDecryptBackup,
} from '../services/backup/encryptedBackup';

const TEST_ITERATIONS = 1000;

describe('Koshak Encrypted Backup & Restore (SV-016)', () => {
  it('creates an encrypted backup envelope without plaintext secrets and restores it with the password', async () => {
    const records = [
      { id: '1', title: 'AWS Root', username: 'admin', password: 'BackupSecretValue!2026' },
    ];

    const serialized = await createEncryptedBackup(records, 'BackupPassphrase#1', TEST_ITERATIONS);
    expect(serialized).not.toContain('BackupSecretValue!2026');

    const envelope = JSON.parse(serialized);
    expect(envelope.format).toBe('koshak-encrypted-backup');
    expect(envelope.version).toBe(2);

    const restored = await parseAndDecryptBackup(serialized, 'BackupPassphrase#1');
    expect(restored.isLegacyPlaintext).toBe(false);
    expect(restored.records).toEqual(records);
  });

  it('rejects wrong password or tampered backup ciphertext', async () => {
    const serialized = await createEncryptedBackup(
      [{ id: '1', title: 'Bank', password: 'SecretPassword#99' }],
      'CorrectBackupPass#1',
      TEST_ITERATIONS
    );

    await expect(
      parseAndDecryptBackup(serialized, 'WrongBackupPass#99')
    ).rejects.toThrow(/Incorrect backup password/i);

    const tamperedObj = JSON.parse(serialized);
    tamperedObj.cipher.ciphertext =
      (tamperedObj.cipher.ciphertext[0] === 'A' ? 'B' : 'A') +
      tamperedObj.cipher.ciphertext.slice(1);

    await expect(
      parseAndDecryptBackup(JSON.stringify(tamperedObj), 'CorrectBackupPass#1')
    ).rejects.toThrow(/Incorrect backup password/i);
  });

  it('detects legacy v1 plaintext array backups for safe migration import', async () => {
    const legacyJson = JSON.stringify([
      { id: 'old-1', title: 'Legacy Entry', password: 'OldPassword123' },
    ]);

    const result = await parseAndDecryptBackup(legacyJson, '');
    expect(result.isLegacyPlaintext).toBe(true);
    expect(result.records).toHaveLength(1);
  });
});
