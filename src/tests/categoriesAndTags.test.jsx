import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Categories & Tags (SV-008)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('filters credentials by category chip and searches by tag', async () => {
    const seededRecords = [
      {
        id: 101,
        title: 'HDFC NetBanking',
        username: 'hdfc_user',
        email: '',
        password: 'BankPassword#1',
        category: 'Banking',
        tags: ['upi', '2fa'],
        notes: '',
        attachments: [],
        isFavorite: false,
        createdAt: '12/16/2026',
        createdAtTs: 101,
        updatedAt: '12/16/2026',
        updatedAtTs: 101,
      },
      {
        id: 102,
        title: 'GitHub Work',
        username: 'aadhar41',
        email: '',
        password: 'WorkPassword#2',
        category: 'Work',
        tags: ['dev', 'ssh'],
        notes: '',
        attachments: [],
        isFavorite: false,
        createdAt: '12/16/2026',
        createdAtTs: 102,
        updatedAt: '12/16/2026',
        updatedAtTs: 102,
      },
    ];

    await initializeNewVault('CatTagPass#1', seededRecords, 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'CatTagPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('HDFC NetBanking')).toBeInTheDocument();
      expect(screen.getByText('GitHub Work')).toBeInTheDocument();
    });

    // Filter by Banking category chip
    fireEvent.click(screen.getByRole('button', { name: 'Banking' }));
    expect(screen.getByText('HDFC NetBanking')).toBeInTheDocument();
    expect(screen.queryByText('GitHub Work')).not.toBeInTheDocument();

    // Reset to All and search by tag "ssh"
    fireEvent.click(screen.getByRole('button', { name: 'All' }));
    fireEvent.change(screen.getByPlaceholderText(/Search credentials, tags/i), {
      target: { value: 'ssh' },
    });
    expect(screen.getByText('GitHub Work')).toBeInTheDocument();
    expect(screen.queryByText('HDFC NetBanking')).not.toBeInTheDocument();
  });
});
