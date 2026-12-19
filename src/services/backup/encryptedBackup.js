import {
  randomBytes,
  bytesToBase64,
  base64ToBytes,
} from '../crypto/vaultCrypto';

const BACKUP_FORMAT = 'koshak-encrypted-backup';
const BACKUP_VERSION = 2;
const DEFAULT_ITERATIONS = 600000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const MAX_IMPORT_BYTES = 25 * 1024 * 1024; // 25 MB safety limit

const encoder = new TextEncoder();
const decoder = new TextDecoder();

async function deriveBackupKey(password, saltBytes, iterations = DEFAULT_ITERATIONS) {
  if (typeof password !== 'string' || password.length < 8) {
    throw new Error('Backup password must be at least 8 characters.');
  }
  const subtle = globalThis.crypto.subtle;
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts credential records into a self-contained JSON backup envelope.
 */
export async function createEncryptedBackup(records, backupPassword, iterations = DEFAULT_ITERATIONS) {
  if (!Array.isArray(records)) {
    throw new Error('Records must be an array.');
  }

  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await deriveBackupKey(backupPassword, salt, iterations);

  const payload = {
    exportedAt: new Date().toISOString(),
    recordCount: records.length,
    records,
  };

  const cipherBuffer = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(JSON.stringify(payload))
  );

  return JSON.stringify(
    {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      kdf: {
        algorithm: 'PBKDF2',
        hash: 'SHA-256',
        iterations,
        salt: bytesToBase64(salt),
      },
      cipher: {
        algorithm: 'AES-256-GCM',
        iv: bytesToBase64(iv),
        ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
      },
    },
    null,
    2
  );
}

function validateRecordSchema(record) {
  return (
    record &&
    typeof record === 'object' &&
    typeof record.title === 'string' &&
    record.title.trim().length > 0
  );
}

/**
 * Decrypts and validates an encrypted backup JSON string.
 * Detects legacy plaintext array backups (v1) so the UI can warn before importing.
 */
export async function parseAndDecryptBackup(rawText, backupPassword) {
  if (typeof rawText !== 'string' || rawText.length === 0) {
    throw new Error('Backup file is empty.');
  }
  if (rawText.length > MAX_IMPORT_BYTES) {
    throw new Error('Backup file exceeds maximum allowed size (25 MB).');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON backup file.');
  }

  // Legacy plaintext array backup (v1)
  if (Array.isArray(parsed)) {
    return {
      isLegacyPlaintext: true,
      records: parsed.filter(validateRecordSchema),
    };
  }

  if (
    parsed?.format !== BACKUP_FORMAT ||
    parsed?.version !== BACKUP_VERSION ||
    !parsed?.kdf?.salt ||
    !parsed?.cipher?.iv ||
    !parsed?.cipher?.ciphertext
  ) {
    throw new Error('Unrecognized backup format.');
  }

  const salt = base64ToBytes(parsed.kdf.salt);
  const iv = base64ToBytes(parsed.cipher.iv);
  const cipherBytes = base64ToBytes(parsed.cipher.ciphertext);
  const key = await deriveBackupKey(backupPassword, salt, parsed.kdf.iterations || DEFAULT_ITERATIONS);

  let plainBuffer;
  try {
    plainBuffer = await globalThis.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      key,
      cipherBytes
    );
  } catch {
    throw new Error('Incorrect backup password or tampered backup file.');
  }

  const decrypted = JSON.parse(decoder.decode(plainBuffer));
  const importedList = Array.isArray(decrypted?.records)
    ? decrypted.records
    : decrypted?.credentials;
  if (!Array.isArray(importedList)) {
    throw new Error('Decrypted backup payload is missing records.');
  }

  return {
    isLegacyPlaintext: false,
    records: importedList.filter(validateRecordSchema),
  };
}
