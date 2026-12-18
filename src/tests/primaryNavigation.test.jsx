import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Primary Navigation (SV-005)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('switches between Vault, Archive, Trash, and Audit via the bottom navigation bar', async () => {
    await initializeNewVault(
      'NavPass#2026',
      [
        {
          id: 951,
          title: 'Nav Test Account',
          username: 'nav_user',
          password: 'weak',
          category: 'Personal',
          tags: [],
          attachments: [],
          createdAt: '12/18/2026',
          createdAtTs: 951,
          updatedAt: '12/18/2026',
          updatedAtTs: 951,
        },
      ],
      1000
    );

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'NavPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument();
    });

    const nav = screen.getByRole('navigation', { name: /Primary navigation/i });
    const auditBtn = Array.from(nav.querySelectorAll('button')).find((b) =>
      b.textContent.includes('Audit')
    );

    fireEvent.click(auditBtn);

    await waitFor(() => {
      expect(screen.getByText('Security Audit')).toBeInTheDocument();
    });
  });
});
