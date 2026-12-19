import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BackupModal from '../components/BackupModal';
import { createEncryptedBackup } from '../services/backup/encryptedBackup';

const nativeExport = vi.hoisted(() => ({
  isNativePlatform: vi.fn(),
  writeFile: vi.fn(),
  share: vi.fn(),
}));

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: nativeExport.isNativePlatform },
}));

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
  Filesystem: { writeFile: nativeExport.writeFile },
}));

vi.mock('@capacitor/share', () => ({
  Share: { share: nativeExport.share },
}));

const records = [
  { id: 'backup-record', title: 'Imported account', username: 'backup-user', password: 'TestOnlyPassword#1' },
];
const backupPassphrase = 'BackupPass#2026';

describe('Koshak Backup Modal', () => {
  beforeEach(() => {
    nativeExport.isNativePlatform.mockReturnValue(false);
    nativeExport.writeFile.mockReset();
    nativeExport.share.mockReset();
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn(() => 'blob:koshak-test-backup'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates an encrypted backup and offers an explicit download action', async () => {
    const onClose = vi.fn();
    render(
      <BackupModal
        mode="export"
        records={records}
        kdfIterations={1000}
        onImportRecords={vi.fn()}
        onClose={onClose}
      />
    );

    fireEvent.change(screen.getByLabelText('Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    fireEvent.change(screen.getByLabelText('Confirm Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    fireEvent.click(screen.getByRole('button', { name: /Encrypt & Export/ }));

    const downloadLink = await screen.findByRole('link', { name: /Download encrypted backup/i });
    expect(downloadLink).toHaveAttribute('href', 'blob:koshak-test-backup');
    expect(downloadLink).toHaveAttribute('download', expect.stringMatching(/^koshak-backup-.*\.json$/));
    expect(screen.getByRole('status')).toHaveTextContent(/Encrypted backup is ready/i);
    expect(onClose).not.toHaveBeenCalled();
  });

  it('writes native backups to cache and opens the Android share sheet', async () => {
    nativeExport.isNativePlatform.mockReturnValue(true);
    nativeExport.writeFile.mockResolvedValue({ uri: 'file:///cache/koshak-backup.json' });
    nativeExport.share.mockResolvedValue({ activityType: '' });
    const onClose = vi.fn();
    const onExternalActivityChange = vi.fn();

    render(
      <BackupModal
        mode="export"
        records={records}
        kdfIterations={1000}
        onImportRecords={vi.fn()}
        onClose={onClose}
        onExternalActivityChange={onExternalActivityChange}
      />
    );

    fireEvent.change(screen.getByLabelText('Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    fireEvent.change(screen.getByLabelText('Confirm Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    fireEvent.click(screen.getByRole('button', { name: /Encrypt & Export/ }));

    fireEvent.click(await screen.findByRole('button', { name: /Share backup/i }));
    await waitFor(() => {
      expect(nativeExport.writeFile).toHaveBeenCalledWith(expect.objectContaining({
        path: expect.stringMatching(/^koshak-backup-.*\.json$/),
        directory: 'CACHE',
        encoding: 'utf8',
      }));
      expect(nativeExport.share).toHaveBeenCalledWith(expect.objectContaining({
        files: ['file:///cache/koshak-backup.json'],
        dialogTitle: 'Save encrypted backup',
      }));
      expect(onClose).toHaveBeenCalledOnce();
    });
    expect(onExternalActivityChange).toHaveBeenNthCalledWith(1, true);
    expect(onExternalActivityChange).toHaveBeenLastCalledWith(false);
  });

  it('reports native file-write failures without closing the export dialog', async () => {
    nativeExport.isNativePlatform.mockReturnValue(true);
    nativeExport.writeFile.mockRejectedValue(new Error('Device storage is unavailable.'));
    const onClose = vi.fn();
    const onExternalActivityChange = vi.fn();

    render(
      <BackupModal
        mode="export"
        records={records}
        kdfIterations={1000}
        onImportRecords={vi.fn()}
        onClose={onClose}
        onExternalActivityChange={onExternalActivityChange}
      />
    );

    fireEvent.change(screen.getByLabelText('Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    fireEvent.change(screen.getByLabelText('Confirm Backup Passphrase'), {
      target: { value: backupPassphrase },
    });
    fireEvent.click(screen.getByRole('button', { name: /Encrypt & Export/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Share backup/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Unable to share the backup/i);
    expect(nativeExport.share).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(onExternalActivityChange).toHaveBeenLastCalledWith(false);
  });

  it('loads, decrypts, and imports a selected encrypted backup', async () => {
    const encryptedBackup = await createEncryptedBackup(records, backupPassphrase, 1000);
    const onImportRecords = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <BackupModal
        mode="import"
        records={[]}
        kdfIterations={1000}
        onImportRecords={onImportRecords}
        onClose={onClose}
      />
    );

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
      expect(onImportRecords).toHaveBeenCalledWith(records);
      expect(onClose).toHaveBeenCalledOnce();
    });
  });

  it('keeps the import dialog open and reports persistence failures', async () => {
    const encryptedBackup = await createEncryptedBackup(records, backupPassphrase, 1000);
    const onImportRecords = vi.fn().mockRejectedValue(new Error('Vault storage is unavailable.'));
    const onClose = vi.fn();

    render(
      <BackupModal
        mode="import"
        records={[]}
        kdfIterations={1000}
        onImportRecords={onImportRecords}
        onClose={onClose}
      />
    );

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

    expect(await screen.findByRole('alert')).toHaveTextContent('Vault storage is unavailable.');
    expect(onClose).not.toHaveBeenCalled();
  });
});
