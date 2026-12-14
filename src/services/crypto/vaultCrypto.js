const PBKDF2_ITERATIONS = 600000;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_LENGTH_BITS = 256;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function getSubtle() {
  if (!globalThis.crypto?.subtle) {
    throw new Error('Web Crypto SubtleCrypto API is unavailable in this environment.');
  }
  return globalThis.crypto.subtle;
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function bytesToBase64(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Derives a non-extractable 256-bit AES-GCM Key Encryption Key (KEK) from a Master Password.
 */
export async function deriveKek(masterPassword, saltBytes, iterations = PBKDF2_ITERATIONS) {
  if (typeof masterPassword !== 'string' || masterPassword.length < 8) {
    throw new Error('Master password must be at least 8 characters.');
  }
  const subtle = getSubtle();
  const baseKey = await subtle.importKey(
    'raw',
    encoder.encode(masterPassword),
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
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    false,
    ['wrapKey', 'unwrapKey']
  );
}

/**
 * Generates a fresh 256-bit AES-GCM Data Encryption Key (DEK).
 */
export async function generateDek() {
  const subtle = getSubtle();
  return subtle.generateKey(
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Wraps the DEK using the KEK with a fresh 12-byte IV.
 */
export async function wrapDek(dek, kek) {
  const subtle = getSubtle();
  const iv = randomBytes(IV_BYTES);
  const wrappedBuffer = await subtle.wrapKey('raw', dek, kek, { name: 'AES-GCM', iv });
  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(wrappedBuffer)),
  };
}

/**
 * Unwraps the DEK using the KEK. Throws if the Master Password is incorrect or envelope tampered.
 */
export async function unwrapDek(wrappedDek, kek) {
  const subtle = getSubtle();
  const iv = base64ToBytes(wrappedDek.iv);
  const wrappedBytes = base64ToBytes(wrappedDek.ciphertext);

  return subtle.unwrapKey(
    'raw',
    wrappedBytes,
    kek,
    { name: 'AES-GCM', iv },
    { name: 'AES-GCM', length: KEY_LENGTH_BITS },
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts a JSON-serializable payload with the DEK using a unique 12-byte IV.
 */
export async function encryptPayload(data, dek) {
  const subtle = getSubtle();
  const iv = randomBytes(IV_BYTES);
  const plaintext = encoder.encode(JSON.stringify(data));
  const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv }, dek, plaintext);

  return {
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

/**
 * Decrypts and parses an AES-256-GCM payload using the DEK.
 */
export async function decryptPayload(encryptedBox, dek) {
  const subtle = getSubtle();
  const iv = base64ToBytes(encryptedBox.iv);
  const cipherBytes = base64ToBytes(encryptedBox.ciphertext);

  const plainBuffer = await subtle.decrypt({ name: 'AES-GCM', iv }, dek, cipherBytes);
  return JSON.parse(decoder.decode(plainBuffer));
}

/**
 * Initializes a brand-new v2 encrypted vault envelope from a Master Password and initial records.
 */
export async function createVaultEnvelope(masterPassword, records = [], iterations = PBKDF2_ITERATIONS) {
  const salt = randomBytes(SALT_BYTES);
  const kek = await deriveKek(masterPassword, salt, iterations);
  const dek = await generateDek();
  const wrappedDek = await wrapDek(dek, kek);
  const vault = await encryptPayload({ records, updatedAt: new Date().toISOString() }, dek);

  return {
    envelope: {
      version: 2,
      kdf: {
        algorithm: 'PBKDF2',
        hash: 'SHA-256',
        iterations,
        salt: bytesToBase64(salt),
      },
      wrappedDek,
      vault,
    },
    dek,
  };
}

/**
 * Unlocks an existing v2 vault envelope with the Master Password and returns the live DEK and records.
 */
export async function unlockVaultEnvelope(envelope, masterPassword) {
  if (!envelope || envelope.version !== 2 || !envelope.kdf || !envelope.wrappedDek || !envelope.vault) {
    throw new Error('Invalid or unsupported vault envelope format.');
  }
  const salt = base64ToBytes(envelope.kdf.salt);
  const kek = await deriveKek(masterPassword, salt, envelope.kdf.iterations);
  const dek = await unwrapDek(envelope.wrappedDek, kek);
  const payload = await decryptPayload(envelope.vault, dek);

  return {
    dek,
    records: Array.isArray(payload.records) ? payload.records : [],
  };
}

/**
 * Rotates the Master Password by re-wrapping the existing DEK under a new salt and KEK.
 */
export async function rotateVaultPassword(envelope, currentDek, newMasterPassword, iterations = PBKDF2_ITERATIONS) {
  const newSalt = randomBytes(SALT_BYTES);
  const newKek = await deriveKek(newMasterPassword, newSalt, iterations);
  const newWrappedDek = await wrapDek(currentDek, newKek);

  return {
    ...envelope,
    kdf: {
      algorithm: 'PBKDF2',
      hash: 'SHA-256',
      iterations,
      salt: bytesToBase64(newSalt),
    },
    wrappedDek: newWrappedDek,
  };
}
