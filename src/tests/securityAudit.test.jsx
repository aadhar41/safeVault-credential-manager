import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { runSecurityAudit } from '../services/crypto/securityAudit';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Security Audit Dashboard (SV-020)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('flags weak, reused, and missing 2FA credentials accurately', () => {
    const report = runSecurityAudit([
      { id: 1, title: 'A', password: 'weak', totpSecret: '' },
      { id: 2, title: 'B', password: 'weak', totpSecret: 'JBSWY3DPEHPK3PXP' },
      { id: 3, title: 'C', password: 'VeryStrongPassword#2026', totpSecret: 'JBSWY3DPEHPK3PXP' },
      { id: 4, title: 'D', password: 'weak', isTrashed: true },
    ]);

    expect(report.total).toBe(3);
    expect(report.weak.map((i) => i.title)).toEqual(['A', 'B']);
    expect(report.reused.map((i) => i.title)).toEqual(['A', 'B']);
    expect(report.missing2fa.map((i) => i.title)).toEqual(['A']);
    expect(report.score).toBeLessThan(100);
  });

  it('opens the Security Audit screen from Home and displays the health score', async () => {
    await initializeNewVault(
      'AuditPass#2026',
      [
        {
          id: 801,
          title: 'Legacy Portal',
          username: 'user1',
          password: 'password',
          category: 'Work',
          tags: [],
          totpSecret: '',
          attachments: [],
          createdAt: '12/18/2026',
          createdAtTs: 801,
          updatedAt: '12/18/2026',
          updatedAtTs: 801,
        },
      ],
      1000
    );

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'AuditPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Open security audit/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Open security audit/i }));

    await waitFor(() => {
      expect(screen.getByText('Security Audit')).toBeInTheDocument();
      expect(screen.getByTestId('audit-score')).toHaveTextContent('0%');
      expect(screen.getAllByText('Legacy Portal').length).toBeGreaterThanOrEqual(1);
    });
  });
});
