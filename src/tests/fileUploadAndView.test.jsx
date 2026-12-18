import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';
import { initializeNewVault } from '../services/storage/vaultStorage';

describe('Koshak Attachment Upload & Credential Viewing', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('does not lock the vault while the file picker is open and displays saved credentials with attachments', async () => {
    await initializeNewVault('FilePickerTestPass#1', [], 1000);

    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'FilePickerTestPass#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));

    await waitFor(() => {
      expect(screen.getByText(/No credentials found/i)).toBeInTheDocument();
    });

    // Open New Credential view
    const buttons = screen.getAllByRole('button');
    const addFab = buttons[buttons.length - 1];
    fireEvent.click(addFab);

    await waitFor(() => {
      expect(screen.getByText(/New Credential/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Google Account, Netflix/i), {
      target: { value: 'Bank Recovery Keys' },
    });
    fireEvent.change(document.querySelector('input[name="username"]'), {
      target: { value: 'aadhar.gaur' },
    });

    // Simulate clicking file input (which backgrounds Android WebView)
    const fileInput = document.querySelector('input[type="file"]');
    fireEvent.click(fileInput);

    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    // Vault must remain unlocked on New Credential screen
    expect(screen.queryByText(/Vault Locked/i)).not.toBeInTheDocument();
    expect(screen.getByText(/New Credential/i)).toBeInTheDocument();

    // Return from picker and attach a small file
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    const mockFile = new File(['recovery-code-1234'], 'backup-codes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [mockFile] } });

    await waitFor(() => {
      expect(screen.getByText('backup-codes.txt')).toBeInTheDocument();
    });

    // Save credential and verify it renders in the list and opens on click
    fireEvent.click(screen.getByRole('button', { name: /Save Credential/i }));

    await waitFor(() => {
      expect(screen.getByText('Bank Recovery Keys')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Bank Recovery Keys'));

    await waitFor(() => {
      expect(screen.getByText('aadhar.gaur')).toBeInTheDocument();
      expect(screen.getByText('backup-codes.txt')).toBeInTheDocument();
    });
  });

  it('uses the credential form submit action and explains missing required titles', async () => {
    await initializeNewVault('EmptyCredentialTest#1', [], 1000);
    render(<App kdfIterations={1000} autoLockMs={60000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'EmptyCredentialTest#1' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));
    await screen.findByText(/No credentials found/i);

    fireEvent.click(screen.getByRole('button', { name: 'Add credential' }));
    expect(screen.getByRole('form', { name: 'Credential details' })).toBeInTheDocument();
    expect(screen.getByLabelText(/Title/i)).toHaveAttribute('aria-required', 'true');

    fireEvent.click(screen.getByRole('button', { name: 'Save Credential' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/enter a title/i);
  });
});
