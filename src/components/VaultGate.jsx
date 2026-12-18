import KoshakLogo from './KoshakLogo';
import React, { useState } from 'react';
import { Shield, Lock, KeyRound, Eye, EyeOff, AlertCircle, ArrowRight, Fingerprint } from 'lucide-react';

const VaultGate = ({
  vaultState,
  biometricEnabled,
  onInitialize,
  onMigrate,
  onUnlock,
  onBiometricUnlock,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [biometricSubmitting, setBiometricSubmitting] = useState(false);

  const isSetupMode =
    vaultState.status === 'uninitialized' ||
    vaultState.status === 'migration_required' ||
    vaultState.status === 'migration_corrupt';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Master password must be at least 8 characters.');
      return;
    }

    if (isSetupMode && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (vaultState.status === 'migration_required') {
        await onMigrate(password);
      } else if (vaultState.status === 'uninitialized' || vaultState.status === 'migration_corrupt') {
        await onInitialize(password);
      } else {
        await onUnlock(password);
      }
      setPassword('');
      setConfirmPassword('');
    } catch {
      setError(
        isSetupMode
          ? 'Failed to initialize encrypted vault. Please try again.'
          : 'Incorrect Master Password or corrupted vault data.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBiometricUnlock = async () => {
    setError('');
    setBiometricSubmitting(true);

    try {
      await onBiometricUnlock();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Biometric unlock failed. Use your Master Password to unlock the vault.'
      );
    } finally {
      setBiometricSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0E1726] text-white justify-between p-6 relative overflow-hidden pt-[calc(2.5rem+env(safe-area-inset-top))] pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="space-y-6 mt-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="p-3 rounded-3xl bg-[#162238] border border-[#D6BA82]/30 shadow-2xl">
            <KoshakLogo size={76} />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#EFE0B9]">Koshak</h1>
            <p className="text-xs font-medium text-slate-400 mt-1">
              {vaultState.status === 'locked' && 'Vault Locked • AES-256-GCM Encrypted'}
              {vaultState.status === 'uninitialized' && 'Create Your Master Password'}
              {vaultState.status === 'migration_required' && 'Upgrade & Encrypt Existing Vault'}
              {vaultState.status === 'migration_corrupt' && 'Initialize Encrypted Vault'}
            </p>
          </div>
        </div>

        {vaultState.status === 'migration_required' && (
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl text-xs text-amber-900 space-y-1">
            <p className="font-bold">Legacy Plaintext Data Detected</p>
            <p>
              Found {vaultState.legacyCount} unencrypted credential
              {vaultState.legacyCount === 1 ? '' : 's'}. Set a Master Password to encrypt and migrate them safely.
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label
              htmlFor="master-password-input"
              className="text-xs font-semibold text-slate-400 uppercase tracking-wider"
            >
              Master Password
            </label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
              <input
                id="master-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter master password (min 8 chars)"
                autoComplete={isSetupMode ? 'new-password' : 'current-password'}
                className="w-full pl-10 pr-12 py-3 bg-[#0E1726] border border-slate-700 text-white placeholder-slate-500 rounded-xl focus:border-[#D6BA82] focus:ring-1 focus:ring-[#D6BA82] outline-none text-sm"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide master password' : 'Show master password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {isSetupMode && (
            <div className="space-y-1">
              <label
                htmlFor="confirm-password-input"
                className="text-xs font-semibold text-slate-500 uppercase tracking-wider"
              >
                Confirm Master Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  id="confirm-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter master password"
                  autoComplete="new-password"
                  className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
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
            disabled={submitting}
            className="w-full py-3.5 bg-slate-800 hover:bg-slate-700 border border-slate-600/70 text-[#EFE0B9] rounded-2xl font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition-all active:scale-[0.98]"
          >
            <span>
              {submitting
                ? 'Deriving Encryption Key...'
                : vaultState.status === 'migration_required'
                  ? 'Encrypt & Migrate Vault'
                  : vaultState.status === 'uninitialized' || vaultState.status === 'migration_corrupt'
                    ? 'Create Encrypted Vault'
                    : 'Unlock Vault'}
            </span>
            {!submitting && <ArrowRight size={18} />}
          </button>
        </form>
              {biometricEnabled && vaultState.status === 'locked' && (
                <button
                  type="button"
                  onClick={handleBiometricUnlock}
                  disabled={biometricSubmitting || submitting}
                  className="w-full rounded-2xl bg-gradient-to-r from-[#EFE0B9] via-[#D6BA82] to-[#B39256] py-3 text-sm font-bold text-[#0E1726] shadow-lg shadow-[#D6BA82]/15 transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <span className="flex items-center justify-center gap-2">
                    <Fingerprint size={18} />
                    {biometricSubmitting ? 'Authenticating...' : 'Unlock with Biometrics'}
                  </span>
                </button>
              )}
      </div>

      <p className="text-[11px] text-center text-slate-400 leading-relaxed">
        Local-first PBKDF2 + AES-256-GCM encryption. Your Master Password is never stored or transmitted.
      </p>
    </div>
  );
};

export default VaultGate;
