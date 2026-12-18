import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { generateTotpCode, parseTotpSecret, isValidBase32Secret, formatTotpCode } from '../services/crypto/totp';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak TOTP Authenticator (SV-021)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('generates the RFC 6238 SHA-1 test vector at t=59s', async () => {
    // Standard RFC 6238 secret "12345678901234567890" encoded in Base32
    const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
    const code = await generateTotpCode(rfcSecret, { period: 30, digits: 6, timestampMs: 59 * 1000 });
    expect(code).toBe('287082');
    expect(formatTotpCode(code)).toBe('287082'.slice(0, 3) + ' ' + '287082'.slice(3));
  });

  it('parses and validates otpauth:// URIs and raw Base32 keys', () => {
    const uri = 'otpauth://totp/GitHub:aadhar41?secret=jbsw-y3dp ehpk3pxp&issuer=GitHub';
    expect(parseTotpSecret(uri)).toBe('JBSWY3DPEHPK3PXP');
    expect(isValidBase32Secret(uri)).toBe(true);
    expect(isValidBase32Secret('bad!')).toBe(false);
    expect(isValidBase32Secret('ABCDEFGHI')).toBe(false);
    expect(parseTotpSecret('otpauth://hotp/GitHub?secret=JBSWY3DPEHPK3PXP')).toBe('');
  });

  it('displays live 6-digit 2FA code inside the credential detail screen', async () => {
    const seededRecords = [
      {
        id: 901,
        title: 'GitHub 2FA',
        username: 'aadhar41',
        email: '',
        password: 'StrongPassword#2026',
        category: 'Work',
        tags: ['dev'],
        totpSecret: 'JBSWY3DPEHPK3PXP',
        notes: '',
        attachments: [],
        isFavorite: false,
        createdAt: '12/18/2026',
        createdAtTs: 901,
        updatedAt: '12/18/2026',
        updatedAtTs: 901,
      },
    ];

    await initializeNewVault('TotpTestPass#1', seededRecords, 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'TotpTestPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('GitHub 2FA')).toBeInTheDocument();
      expect(screen.getByText('2FA')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('GitHub 2FA'));

    await waitFor(() => {
      const codeEl = screen.getByTestId('totp-code');
      expect(codeEl.textContent).toMatch(/^\d{3} \d{3}$/);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Edit credential' }));
    fireEvent.change(screen.getByPlaceholderText(/Base32 key or otpauth/i), {
      target: { value: 'not-a-valid-secret' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Credential/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/valid Base32 TOTP secret/i);
    expect(screen.getByText('Edit Credential')).toBeInTheDocument();
  });

  it('reports an invalid TOTP secret on an imported credential', async () => {
    await initializeNewVault('TotpTestPass#1', [
      { id: 902, title: 'Imported TOTP', totpSecret: 'not-valid-secret', attachments: [] },
    ], 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'TotpTestPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    fireEvent.click(await screen.findByText('Imported TOTP'));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid TOTP secret/i);
  });
});
