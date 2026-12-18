import React, { useState } from 'react';
import { ShieldCheck, Download, Upload, X, AlertCircle, KeyRound } from 'lucide-react';
import {
  createEncryptedBackup,
  parseAndDecryptBackup,
} from '../services/backup/encryptedBackup';

const BackupModal = ({
  mode, // 'export' | 'import'
  records,
  kdfIterations,
  onImportRecords,
  onClose,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rawFileContent, setRawFileContent] = useState('');
  const [fileName, setFileName] = useState('');
  const [isLegacyFile, setIsLegacyFile] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleFileSelect = (e) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = String(event.target?.result || '');
      setRawFileContent(text);
      try {
        const preview = JSON.parse(text);
        setIsLegacyFile(Array.isArray(preview));
      } catch {
        setIsLegacyFile(false);
      }
    };
    reader.readAsText(file);
  };

  const triggerDownloadOrShare = async (encryptedJsonStr) => {
    const exportFileName = `koshak-backup-${new Date().toISOString().split('T')[0]}.json`;

    if (navigator.share) {
      try {
        const file = new File([encryptedJsonStr], exportFileName, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: 'Koshak Encrypted Backup',
          });
          return;
        }
      } catch (shareErr) {
        if (shareErr.name === 'AbortError') return;
      }
    }

    const blob = new Blob([encryptedJsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = exportFileName;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();

    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 5000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (mode === 'export') {
      if (password.length < 8) {
        setError('Backup passphrase must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Backup passphrases do not match.');
        return;
      }

      setBusy(true);
      try {
        const encryptedJson = await createEncryptedBackup(records, password, kdfIterations);
        await triggerDownloadOrShare(encryptedJson);
        onClose();
      } catch (err) {
        setError(err.message || 'Failed to create encrypted backup.');
      } finally {
        setBusy(false);
      }
      return;
    }

    // Import mode
    if (!rawFileContent) {
      setError('Please select a backup .json file first.');
      return;
    }
    if (!isLegacyFile && password.length < 8) {
      setError('Enter the backup passphrase (at least 8 characters).');
      return;
    }

    setBusy(true);
    try {
      const result = await parseAndDecryptBackup(rawFileContent, password);
      if (result.records.length === 0) {
        setError('No valid credential records found in backup.');
        setBusy(false);
        return;
      }
      await onImportRecords(result.records);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to decrypt backup file.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#060B14]/75 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        className="w-full max-w-md space-y-5 rounded-t-3xl border border-[#D6BA82]/30 bg-[#0E1726] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between border-b border-[#D6BA82]/20 pb-3">
          <div className="flex items-center gap-2 text-[#D6BA82]">
            <ShieldCheck size={22} />
            <h3 id="backup-modal-title" className="text-base font-bold text-[#EFE0B9]">
              {mode === 'export' ? 'Export Encrypted Backup' : 'Import Backup'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close backup modal"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-[#162338] hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'import' && (
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                Backup File (.json)
              </label>
              <label className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D6BA82]/40 bg-[#162338] px-4 py-3 text-xs font-semibold text-slate-300 hover:border-[#D6BA82]">
                <Upload size={16} className="text-[#D6BA82]" />
                <span className="truncate">{fileName || 'Choose backup file...'}</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileSelect}
                  className="hidden"
                />
              </label>
            </div>
          )}

          {mode === 'import' && isLegacyFile && (
            <div className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-3 text-xs text-amber-100">
              Legacy unencrypted v1 backup detected. Importing will encrypt these records inside your active vault.
            </div>
          )}

          {(!isLegacyFile || mode === 'export') && (
            <div className="space-y-1">
              <label
                htmlFor="backup-passphrase-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Backup Passphrase
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-[#D6BA82]" size={16} />
                <input
                  id="backup-passphrase-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter backup passphrase (min 8 chars)"
                  className="w-full rounded-xl border border-slate-700 bg-[#162338] py-2.5 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-[#D6BA82] focus:ring-2 focus:ring-[#D6BA82]/40"
                />
              </div>
            </div>
          )}

          {mode === 'export' && (
            <div className="space-y-1">
              <label
                htmlFor="confirm-backup-passphrase-input"
                className="text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Confirm Backup Passphrase
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-[#D6BA82]" size={16} />
                <input
                  id="confirm-backup-passphrase-input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter backup passphrase"
                  className="w-full rounded-xl border border-slate-700 bg-[#162338] py-2.5 pl-10 pr-4 text-sm text-white outline-none placeholder:text-slate-500 focus:border-[#D6BA82] focus:ring-2 focus:ring-[#D6BA82]/40"
                />
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-400/30 bg-red-950/50 p-3 text-xs text-red-200">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#D6BA82] py-3 text-sm font-bold text-[#0E1726] shadow-md hover:bg-[#EFE0B9] disabled:opacity-60"
          >
            {mode === 'export' ? <Download size={16} /> : <Upload size={16} />}
            <span>
              {busy
                ? 'Processing...'
                : mode === 'export'
                  ? `Encrypt & Export (${records.length})`
                  : 'Decrypt & Merge Records'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};

export default BackupModal;
