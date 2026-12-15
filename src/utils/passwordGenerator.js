const CHARSETS = {
  uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  lowercase: 'abcdefghijklmnopqrstuvwxyz',
  numbers: '0123456789',
  symbols: '!@#$%^&*()-_=+[]{}|;:,.<>?/',
};

const AMBIGUOUS_CHARS = new Set(['0', 'O', 'o', '1', 'l', 'I', '|']);

/**
 * Unbiased random integer in [0, max) using rejection sampling over crypto.getRandomValues.
 */
function secureRandomInt(max) {
  if (!Number.isInteger(max) || max <= 0) {
    throw new Error('max must be a positive integer.');
  }
  const uint32Max = 0x100000000;
  const limit = uint32Max - (uint32Max % max);
  const buffer = new Uint32Array(1);

  let value;
  do {
    globalThis.crypto.getRandomValues(buffer);
    value = buffer[0];
  } while (value >= limit);

  return value % max;
}

/**
 * Fisher-Yates shuffle using cryptographically secure random integers.
 */
function secureShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function generateSecurePassword({
  length = 20,
  uppercase = true,
  lowercase = true,
  numbers = true,
  symbols = true,
  excludeAmbiguous = false,
} = {}) {
  const safeLength = Math.min(64, Math.max(8, Number(length) || 20));

  const filterAmbiguous = (chars) =>
    excludeAmbiguous
      ? [...chars].filter((ch) => !AMBIGUOUS_CHARS.has(ch)).join('')
      : chars;

  const activePools = [];
  if (uppercase) activePools.push(filterAmbiguous(CHARSETS.uppercase));
  if (lowercase) activePools.push(filterAmbiguous(CHARSETS.lowercase));
  if (numbers) activePools.push(filterAmbiguous(CHARSETS.numbers));
  if (symbols) activePools.push(filterAmbiguous(CHARSETS.symbols));

  const usablePools = activePools.filter((pool) => pool.length > 0);
  if (usablePools.length === 0) {
    throw new Error('Select at least one character type.');
  }

  const combinedPool = usablePools.join('');
  const resultChars = [];

  for (const pool of usablePools) {
    if (resultChars.length < safeLength) {
      resultChars.push(pool[secureRandomInt(pool.length)]);
    }
  }

  while (resultChars.length < safeLength) {
    resultChars.push(combinedPool[secureRandomInt(combinedPool.length)]);
  }

  return secureShuffle(resultChars).join('');
}

export function estimatePasswordStrength(password) {
  if (!password) {
    return { entropyBits: 0, label: 'Empty', score: 0 };
  }

  let poolSize = 0;
  if (/[a-z]/.test(password)) poolSize += 26;
  if (/[A-Z]/.test(password)) poolSize += 26;
  if (/[0-9]/.test(password)) poolSize += 10;
  if (/[^a-zA-Z0-9]/.test(password)) poolSize += 32;

  const entropyBits = Math.round(password.length * Math.log2(Math.max(poolSize, 1)));

  if (entropyBits < 45) return { entropyBits, label: 'Weak', score: 1 };
  if (entropyBits < 70) return { entropyBits, label: 'Fair', score: 2 };
  if (entropyBits < 100) return { entropyBits, label: 'Strong', score: 3 };
  return { entropyBits, label: 'Very Strong', score: 4 };
}
