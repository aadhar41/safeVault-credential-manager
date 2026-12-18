import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Home Dashboard States (SV-006)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('displays the midnight navy Vault Overview summary strip with active, 2FA, and health stats', async () => {
    await initializeNewVault(
      'HomeDash#2026',
      [
        {
          id: 971,
          title: 'GitHub',
          username: 'aadhar41',
          password: 'VeryStrongPassword#2026',
          category: 'Work',
          tags: [],
          totpSecret: 'JBSWY3DPEHPK3PXP',
          attachments: [],
          createdAt: '12/18/2026',
          createdAtTs: 971,
          updatedAt: '12/18/2026',
          updatedAtTs: 971,
        },
      ],
      1000
    );

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'HomeDash#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      const strip = screen.getByTestId('home-summary-strip');
      expect(strip).toHaveTextContent('1 active');
      expect(strip).toHaveTextContent('1 with 2FA');
      expect(strip).toHaveTextContent('Health 100%');
    });
  });
});
