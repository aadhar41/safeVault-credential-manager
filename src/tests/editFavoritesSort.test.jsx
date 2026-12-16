import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Credential Editing, Favorites & Sorting (SV-007, SV-009)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('supports editing an existing credential, toggling favorites, and sorting by title and favorites', async () => {
    const seededRecords = [
      {
        id: 1000,
        title: 'Zebra Cloud',
        username: 'zebra_user',
        email: 'zebra@example.com',
        password: 'OldPassword#1',
        notes: 'Initial note',
        attachments: [],
        isFavorite: false,
        createdAt: '12/14/2026',
        createdAtTs: 1000,
        updatedAt: '12/14/2026',
        updatedAtTs: 1000,
      },
      {
        id: 2000,
        title: 'Alpha Bank',
        username: 'alpha_user',
        email: 'alpha@example.com',
        password: 'AlphaPassword#2',
        notes: '',
        attachments: [],
        isFavorite: false,
        createdAt: '12/15/2026',
        createdAtTs: 2000,
        updatedAt: '12/15/2026',
        updatedAtTs: 2000,
      },
    ];

    await initializeNewVault('EditFavSortPass#1', seededRecords, 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'EditFavSortPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('Alpha Bank')).toBeInTheDocument();
      expect(screen.getByText('Zebra Cloud')).toBeInTheDocument();
    });

    // Sort by Title (A–Z): Alpha Bank must appear before Zebra Cloud
    fireEvent.change(screen.getByLabelText(/Sort credentials/i), {
      target: { value: 'title' },
    });
    let headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(headings).toEqual(['Alpha Bank', 'Zebra Cloud']);

    // Favorite Zebra Cloud and switch sort back to Favorites First
    fireEvent.click(screen.getByRole('button', { name: /Favorite Zebra Cloud/i }));
    fireEvent.change(screen.getByLabelText(/Sort credentials/i), {
      target: { value: 'favorites' },
    });

    await waitFor(() => {
      headings = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
      expect(headings).toEqual(['Zebra Cloud', 'Alpha Bank']);
    });

    // Open Zebra Cloud detail view and edit it
    fireEvent.click(screen.getByText('Zebra Cloud'));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Edit credential/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Edit credential/i }));

    await waitFor(() => {
      expect(screen.getByText(/Edit Credential/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Google Account, Netflix/i), {
      target: { value: 'Zebra Cloud Enterprise' },
    });
    fireEvent.change(document.querySelector('input[name="username"]'), {
      target: { value: 'zebra_admin' },
    });

    fireEvent.click(screen.getByRole('button', { name: /Update Credential/i }));

    await waitFor(() => {
      expect(screen.getByText('Zebra Cloud Enterprise')).toBeInTheDocument();
      expect(screen.getByText('zebra_admin')).toBeInTheDocument();
    });
  });
});
