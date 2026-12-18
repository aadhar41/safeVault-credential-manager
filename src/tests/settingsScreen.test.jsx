import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Settings Screen', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps settings controls and backup modals available with the primary navigation', async () => {
    await initializeNewVault('SettingsPass#2026', [], 1000);
    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'SettingsPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText(/No credentials found/i)).toBeInTheDocument();
    });

    fireEvent.click(
      within(screen.getByRole('navigation', { name: 'Primary navigation' }))
        .getByRole('button', { name: 'Settings' })
    );

    expect(screen.getByRole('heading', { name: 'Settings, Backups & Trash' })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument();

    const biometricToggle = screen.getByRole('button', { name: 'Toggle Biometric Unlock' });
    fireEvent.click(biometricToggle);
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/not available on this device/i);
    });
    expect(biometricToggle).toHaveAttribute('aria-pressed', 'false');
    expect(localStorage.getItem('koshak_biometric_enabled')).toBeNull();

    fireEvent.change(screen.getByLabelText('Auto-Lock Timeout'), {
      target: { value: '300000' },
    });
    fireEvent.change(screen.getByLabelText('Clipboard Auto-Clear'), {
      target: { value: '15000' },
    });
    expect(localStorage.getItem('koshak_autolock_ms')).toBe('300000');
    expect(localStorage.getItem('koshak_clipboard_ms')).toBe('15000');

    fireEvent.click(screen.getByRole('button', { name: 'Archive (0)' }));
    expect(screen.getByText('No archived credentials')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Trash (0)' }));
    expect(screen.getByText('Trash is empty')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Security' }));

    fireEvent.click(screen.getByRole('button', { name: 'Export Backup' }));
    const exportDialog = screen.getByRole('dialog', { name: 'Export Encrypted Backup' });
    expect(exportDialog).toHaveClass('bg-[#0E1726]');
    expect(within(exportDialog).getByRole('button', { name: /Encrypt & Export/ })).toHaveClass('bg-[#D6BA82]');
    fireEvent.click(within(exportDialog).getByRole('button', { name: 'Close backup modal' }));

    fireEvent.click(screen.getByRole('button', { name: 'Import Backup' }));
    const importDialog = screen.getByRole('dialog', { name: 'Import Backup' });
    expect(importDialog).toHaveClass('bg-[#0E1726]');
    expect(importDialog.querySelector('input[type="file"]')).toBeInTheDocument();
  });
});
