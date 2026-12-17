import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Advanced Search & Filters (SV-010)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('filters by Favorites Only, Has Attachments, and Weak Passwords and clears filters cleanly', async () => {
    const seededRecords = [
      {
        id: 701,
        title: 'Strong Fav With File',
        username: 'strong_user',
        email: '',
        password: 'VeryStrongPassword#2026',
        category: 'Banking',
        tags: ['2fa'],
        notes: '',
        attachments: [{ id: 'a1', name: 'doc.pdf', size: '12.0 KB', url: 'data:text/plain;base64,AA==' }],
        isFavorite: true,
        createdAt: '12/17/2026',
        createdAtTs: 701,
        updatedAt: '12/17/2026',
        updatedAtTs: 701,
      },
      {
        id: 702,
        title: 'Weak Old Login',
        username: 'weak_user',
        email: '',
        password: 'password',
        category: 'Personal',
        tags: [],
        notes: '',
        attachments: [],
        isFavorite: false,
        createdAt: '12/17/2026',
        createdAtTs: 702,
        updatedAt: '12/17/2026',
        updatedAtTs: 702,
      },
    ];

    await initializeNewVault('AdvFilterPass#1', seededRecords, 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'AdvFilterPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('Strong Fav With File')).toBeInTheDocument();
      expect(screen.getByText('Weak Old Login')).toBeInTheDocument();
    });

    // Open filter drawer
    fireEvent.click(screen.getByRole('button', { name: /Toggle advanced filters/i }));

    // Filter by Weak Passwords
    fireEvent.click(screen.getByRole('button', { name: 'Weak Passwords' }));
    expect(screen.getByText('Weak Old Login')).toBeInTheDocument();
    expect(screen.queryByText('Strong Fav With File')).not.toBeInTheDocument();

    // Combine with Favorites Only -> zero results -> Clear Filters
    fireEvent.click(screen.getByRole('button', { name: 'Favorites Only' }));
    expect(screen.getByText(/No credentials found/i)).toBeInTheDocument();

    // Clear all filters via empty-state CTA or chip button
    const clearButtons = screen.getAllByRole('button', { name: /Clear Filters/i });
    fireEvent.click(clearButtons[0]);

    await waitFor(() => {
      expect(screen.getByText('Strong Fav With File')).toBeInTheDocument();
      expect(screen.getByText('Weak Old Login')).toBeInTheDocument();
    });

    // Filter by Has Attachments
    fireEvent.click(screen.getByRole('button', { name: 'Has Attachments' }));
    expect(screen.getByText('Strong Fav With File')).toBeInTheDocument();
    expect(screen.queryByText('Weak Old Login')).not.toBeInTheDocument();
  });
});
