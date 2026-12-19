import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import App from '../App';
import { createEncryptedBackup } from '../services/backup/encryptedBackup';
import {
  initializeNewVault,
  LEGACY_PLAINTEXT_KEY,
  VAULT_V2_KEY,
} from '../services/storage/vaultStorage';

describe('Koshak Encrypted Vault Lifecycle', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  });

  it('prompts to create a Master Password on first launch and initializes encrypted vault', async () => {
    render(<App kdfIterations={1000} />);

    expect(screen.getByText(/Create Your Master Password/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'MasterPass#2026' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Master Password/i), {
      target: { value: 'MasterPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Encrypted Vault/i }));

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Search credentials/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem(VAULT_V2_KEY)).not.toBeNull();
  });

  it('migrates legacy safevault_credentials, filters via search, and locks/unlocks cleanly', async () => {
    const sampleRecords = [
      {
        id: 'test-1',
        title: 'GitHub Account',
        username: 'devuser',
        email: 'dev@example.com',
        password: 'SampleTestPassword123!',
        notes: 'CI test fixture',
        attachments: [],
      },
      {
        id: 'test-2',
        title: 'Cloud Console',
        username: 'opsadmin',
        email: 'ops@example.com',
        password: 'AnotherTestPassword456!',
        notes: '',
        attachments: [],
      },
    ];

    localStorage.setItem(LEGACY_PLAINTEXT_KEY, JSON.stringify(sampleRecords));
    render(<App kdfIterations={1000} />);

    expect(screen.getByText(/Legacy Plaintext Data Detected/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'MigrationPass#2026' },
    });
    fireEvent.change(screen.getByLabelText(/Confirm Master Password/i), {
      target: { value: 'MigrationPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Encrypt & Migrate Vault/i }));

    await waitFor(() => {
      expect(screen.getByText('GitHub Account')).toBeInTheDocument();
    });

    // Legacy plaintext must be removed and v2 vault must not contain raw passwords
    expect(localStorage.getItem(LEGACY_PLAINTEXT_KEY)).toBeNull();
    expect(localStorage.getItem(VAULT_V2_KEY)).not.toContain('SampleTestPassword123!');

    // Search filter works on decrypted state
    const searchInput = screen.getByPlaceholderText(/Search credentials/i);
    fireEvent.change(searchInput, { target: { value: 'GitHub' } });
    expect(screen.getByText('GitHub Account')).toBeInTheDocument();
    expect(screen.queryByText('Cloud Console')).not.toBeInTheDocument();

    // Lock vault clears decrypted records from DOM
    fireEvent.click(screen.getByRole('button', { name: /Lock/i }));
    await waitFor(() => {
      expect(screen.getByText(/Vault Locked/i)).toBeInTheDocument();
    });
    expect(screen.queryByText('GitHub Account')).not.toBeInTheDocument();

    // Wrong password fails cleanly
    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'WrongPassword#999' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));
    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/Incorrect Master Password/i);
    });

    // Correct password unlocks again
    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: 'MigrationPass#2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));
    await waitFor(() => {
      expect(screen.getByText('GitHub Account')).toBeInTheDocument();
    });
  });

  it('merges an imported backup without duplicating matching vault records', async () => {
    const seededRecord = {
      id: 'existing-record',
      title: 'Existing account',
      username: 'existing-user',
      password: 'TestOnlyPassword#1',
      updatedAtTs: 200,
      attachments: [],
    };
    const backupPassphrase = 'BackupPass#2026';
    const masterPassword = 'MasterPass#2026';

    await initializeNewVault(masterPassword, [seededRecord], 1000);
    const encryptedBackup = await createEncryptedBackup([seededRecord], backupPassphrase, 1000);
    render(<App kdfIterations={1000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: masterPassword },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));
    await screen.findByText('Existing account');

    fireEvent.click(screen.getByRole('button', { name: 'Import Backup' }));
    fireEvent.change(screen.getByLabelText('Choose backup file'), {
      target: {
        files: [new File([encryptedBackup], 'koshak-backup.json', { type: 'application/json' })],
      },
    });
    await screen.findByText('koshak-backup.json');
    fireEvent.change(screen.getByLabelText('Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Decrypt & Merge Records/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Decrypt & Merge Records/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('1 Item')).toBeInTheDocument();
    expect(screen.getAllByText('Existing account')).toHaveLength(1);
  });

  it('keeps the vault unlocked while the backup file picker backgrounds the app', async () => {
    const masterPassword = 'MasterPass#2026';
    const backupPassphrase = 'BackupPass#2026';
    const existingRecord = {
      id: 'existing-record',
      title: 'Existing account',
      username: 'existing-user',
      password: 'TestOnlyPassword#1',
      attachments: [],
    };
    const importedRecord = {
      id: 'imported-record',
      title: 'Imported account',
      username: 'imported-user',
      password: 'TestOnlyPassword#2',
      attachments: [],
    };

    await initializeNewVault(masterPassword, [existingRecord], 1000);
    const encryptedBackup = await createEncryptedBackup([importedRecord], backupPassphrase, 1000);
    render(<App kdfIterations={1000} />);

    fireEvent.change(screen.getByLabelText(/^Master Password$/i), {
      target: { value: masterPassword },
    });
    fireEvent.click(screen.getByRole('button', { name: /Unlock Vault/i }));
    await screen.findByText('Existing account');

    fireEvent.click(screen.getByRole('button', { name: 'Import Backup' }));
    const fileInput = screen.getByLabelText('Choose backup file');
    fireEvent.pointerDown(fileInput.closest('label'));
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    fireEvent(document, new Event('visibilitychange'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Existing account')).toBeInTheDocument();

    Object.defineProperty(document, 'hidden', { configurable: true, value: false });
    fireEvent(document, new Event('visibilitychange'));
    fireEvent.change(fileInput, {
      target: {
        files: [new File([encryptedBackup], 'koshak-backup.json', { type: 'application/json' })],
      },
    });
    await screen.findByText('koshak-backup.json');
    fireEvent.change(screen.getByLabelText('Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Decrypt & Merge Records/i })).toBeEnabled();
    });
    fireEvent.click(screen.getByRole('button', { name: /Decrypt & Merge Records/i }));

    expect(await screen.findByText('Imported account')).toBeInTheDocument();
  });
});
