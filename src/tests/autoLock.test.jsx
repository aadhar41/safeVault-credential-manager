import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Auto-Lock & Clipboard Protection (SV-018)', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useRealTimers();
  });

  it('locks the vault automatically after inactivity timeout', async () => {
    await initializeNewVault(
      'AutoLockTestPass#1',
      [{ id: '1', title: 'Corp VPN', username: 'aadhar', email: '', password: 'VpnSecretPassword!1', attachments: [] }],
      1000
    );

    render(<App kdfIterations={1000} autoLockMs={120} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'AutoLockTestPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('Corp VPN')).toBeInTheDocument();
    });

    // Wait past the 120ms inactivity timeout
    await act(async () => {
      await new Promise((r) => setTimeout(r, 200));
    });

    expect(screen.getByText(/Vault Locked/i)).toBeInTheDocument();
    expect(screen.queryByText('Corp VPN')).not.toBeInTheDocument();
  });

  it('locks immediately when document becomes hidden (backgrounded)', async () => {
    await initializeNewVault(
      'BackgroundLockPass#1',
      [{ id: '1', title: 'Cloud Prod', username: 'root', email: '', password: 'ProdSecretPassword!1', attachments: [] }],
      1000
    );

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'BackgroundLockPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('Cloud Prod')).toBeInTheDocument();
    });

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expect(screen.getByText(/Vault Locked/i)).toBeInTheDocument();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });
});
