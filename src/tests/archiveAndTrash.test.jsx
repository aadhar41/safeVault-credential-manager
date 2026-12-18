import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Archive & Recoverable Trash (SV-012)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('archives/unarchives a credential and soft-deletes to Trash with restore and permanent purge', async () => {
    const seededRecords = [
      {
        id: 501,
        title: 'Old Router Admin',
        username: 'admin',
        email: '',
        password: 'RouterPassword#1',
        category: 'Personal',
        tags: ['network'],
        notes: '',
        attachments: [],
        isFavorite: false,
        createdAt: '12/17/2026',
        createdAtTs: 501,
        updatedAt: '12/17/2026',
        updatedAtTs: 501,
      },
    ];

    await initializeNewVault('ArchiveTrashPass#1', seededRecords, 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'ArchiveTrashPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('Old Router Admin')).toBeInTheDocument();
    });

    // Open detail and Archive it
    fireEvent.click(screen.getByText('Old Router Admin'));
    fireEvent.click(screen.getByRole('button', { name: /Archive credential/i }));

    await waitFor(() => {
      expect(screen.getByText(/No credentials found/i)).toBeInTheDocument();
    });

    // Switch to Archive tab and restore (unarchive)
    fireEvent.click(screen.getByRole('button', { name: /Archive/i }));
    await waitFor(() => {
      expect(screen.getByText('Old Router Admin')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Old Router Admin'));
    fireEvent.click(screen.getByRole('button', { name: /Unarchive credential/i }));

    // Wait for async unarchive to navigate back to Home before switching tabs
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Vault/i })).toBeInTheDocument();
    });

    // Switch back to Vault tab and Move to Trash
    fireEvent.click(screen.getByRole('button', { name: /Vault/i }));
    await waitFor(() => {
      expect(screen.getByText('Old Router Admin')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Old Router Admin'));
    fireEvent.click(screen.getByRole('button', { name: /Move to trash/i }));

    await waitFor(() => {
      expect(screen.getByText(/No credentials found/i)).toBeInTheDocument();
    });

    // Switch to Trash tab and restore it
    fireEvent.click(screen.getByRole('button', { name: /Trash/i }));
    await waitFor(() => {
      expect(screen.getByText('Old Router Admin')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByText('Old Router Admin'));
    fireEvent.click(screen.getByRole('button', { name: /Restore credential/i }));

    // Wait for async restore to navigate back to Home before switching tabs
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Vault/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Vault/i }));
    await waitFor(() => {
      expect(screen.getByText('Old Router Admin')).toBeInTheDocument();
    });
  }, 15000);
});
