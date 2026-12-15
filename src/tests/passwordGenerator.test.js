import { describe, it, expect } from 'vitest';
import {
  generateSecurePassword,
  estimatePasswordStrength,
} from '../utils/passwordGenerator';

describe('Koshak Cryptographic Password Generator (SV-011)', () => {
  it('generates passwords of requested length containing all selected character sets', () => {
    const pw = generateSecurePassword({
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    });

    expect(pw).toHaveLength(24);
    expect(/[A-Z]/.test(pw)).toBe(true);
    expect(/[a-z]/.test(pw)).toBe(true);
    expect(/[0-9]/.test(pw)).toBe(true);
    expect(/[^a-zA-Z0-9]/.test(pw)).toBe(true);
  });

  it('excludes ambiguous characters when excludeAmbiguous is enabled', () => {
    for (let i = 0; i < 20; i += 1) {
      const pw = generateSecurePassword({
        length: 32,
        excludeAmbiguous: true,
      });
      expect(/[0Oo1lI|]/.test(pw)).toBe(false);
    }
  });

  it('throws if no character set is enabled and estimates strength accurately', () => {
    expect(() =>
      generateSecurePassword({
        uppercase: false,
        lowercase: false,
        numbers: false,
        symbols: false,
      })
    ).toThrow(/at least one character type/i);

    expect(estimatePasswordStrength('abc').label).toBe('Weak');
    expect(estimatePasswordStrength('G7#kL9$mP2@xQ5!wZ8&r').label).toBe('Very Strong');
  });
});
