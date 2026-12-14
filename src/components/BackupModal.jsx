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
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-6 shadow-2xl space-y-5">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2 text-indigo-600">
            <ShieldCheck size={22} />
            <h3 className="text-base font-bold text-slate-900">
              {mode === 'export' ? 'Export Encrypted Backup' : 'Import Backup'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Close backup modal"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:bg-slate-100 rounded-full"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'import' && (
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Backup File (.json)
              </label>
              <label className="w-full px-4 py-3 border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 hover:border-indigo-400 cursor-pointer bg-slate-50">
                <Upload size={16} className="text-indigo-600" />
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
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
              Legacy unencrypted v1 backup detected. Importing will encrypt these records inside your active vault.
            </div>
          )}

          {(!isLegacyFile || mode === 'export') && (
            <div className="space-y-1">
              <label
                htmlFor="backup-passphrase-input"
                className="text-xs font-semibold text-slate-500 uppercase tracking-wider"
              >
                Backup Passphrase
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  id="backup-passphrase-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter backup passphrase (min 8 chars)"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
              </div>
            </div>
          )}

          {mode === 'export' && (
            <div className="space-y-1">
              <label
                htmlFor="confirm-backup-passphrase-input"
                className="text-xs font-semibold text-slate-500 uppercase tracking-wider"
              >
                Confirm Backup Passphrase
              </label>
              <div className="relative">
                <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  id="confirm-backup-passphrase-input"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter backup passphrase"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
                />
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 bg-indigo-600 text-white rounded-xl font-bold text-sm shadow-md hover:bg-indigo-700 disabled:opacity-60 flex items-center justify-center gap-2"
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
