const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function parseTotpSecret(input) {
  if (!input || typeof input !== 'string') return '';
  const trimmed = input.trim();
  if (!trimmed) return '';

  if (trimmed.toLowerCase().startsWith('otpauth://')) {
    try {
      const url = new URL(trimmed);
      if (url.protocol !== 'otpauth:' || url.hostname.toLowerCase() !== 'totp' || !url.pathname.slice(1)) {
        return '';
      }
      const secret = url.searchParams.get('secret') || '';
      return secret.replace(/[\s=-]/g, '').toUpperCase();
    } catch {
      return '';
    }
  }

  return trimmed.replace(/[\s=-]/g, '').toUpperCase();
}

export function isValidBase32Secret(input) {
  const secret = parseTotpSecret(input);
  if (secret.length < 8 || !/^[A-Z2-7]+$/.test(secret) || ![0, 2, 4, 5, 7].includes(secret.length % 8)) {
    return false;
  }

  const remainingBits = (secret.length * 5) % 8;
  if (remainingBits === 0) {
    return true;
  }

  const lastValue = BASE32_ALPHABET.indexOf(secret[secret.length - 1]);
  const paddingMask = (1 << (5 - remainingBits)) - 1;
  return (lastValue & paddingMask) === 0;
}

function base32ToBytes(base32) {
  const clean = parseTotpSecret(base32);
  let bits = 0;
  let value = 0;
  const output = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) throw new Error('Invalid Base32 character in TOTP secret.');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return new Uint8Array(output);
}

export function getTotpTimeRemaining(period = 30, timestampMs = Date.now()) {
  const seconds = Math.floor(timestampMs / 1000);
  return period - (seconds % period);
}

export async function generateTotpCode(secretInput, { period = 30, digits = 6, timestampMs = Date.now() } = {}) {
  const secret = parseTotpSecret(secretInput);
  if (!isValidBase32Secret(secret)) return '';

  const keyBytes = base32ToBytes(secret);
  const counter = Math.floor(timestampMs / 1000 / period);

  const counterBuffer = new ArrayBuffer(8);
  const view = new DataView(counterBuffer);
  view.setUint32(4, counter >>> 0, false);
  view.setUint32(0, Math.floor(counter / 0x100000000), false);

  const cryptoKey = await globalThis.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );

  const signature = new Uint8Array(await globalThis.crypto.subtle.sign('HMAC', cryptoKey, counterBuffer));
  const offset = signature[signature.length - 1] & 0x0f;
  const binary =
    ((signature[offset] & 0x7f) << 24) |
    ((signature[offset + 1] & 0xff) << 16) |
    ((signature[offset + 2] & 0xff) << 8) |
    (signature[offset + 3] & 0xff);

  const otp = (binary % 10 ** digits).toString().padStart(digits, '0');
  return otp;
}

export function formatTotpCode(code) {
  if (!code || code.length !== 6) return code || '';
  return `${code.slice(0, 3)} ${code.slice(3)}`;
}
