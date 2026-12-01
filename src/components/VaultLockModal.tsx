import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Shield,
  ShieldCheck,
  Unlock,
  X,
} from 'lucide-react';
import { useVaultCryptoState } from '../hooks/useVaultCryptoState';
import { triggerBlobDownload } from '../utils/documentVault';
import {
  changeVaultPassphrase,
  createVaultE2eeSetup,
  disableVaultBiometrics,
  enrollVaultBiometrics,
  getActiveVaultE2eeConfig,
  lockVaultCrypto,
  needsVaultSealKeyUpgrade,
  unlockVaultWithBiometrics,
  unlockVaultWithPassphrase,
  unlockVaultWithRecoveryKey,
  updateVaultAutoLockLocal,
  upgradeActiveVaultConfigWithSealKey,
  VaultBiometricCancelledError,
  VaultE2eeConfig,
} from '../utils/vaultCrypto';
import { SwipeableSheet } from './SwipeableSheet';

export type VaultLockModalMode = 'setup' | 'unlock' | 'manage';

interface VaultLockModalProps {
  open: boolean;
  mode: VaultLockModalMode;
  uid: string | null;
  userEmail?: string | null;
  unencryptedSensitiveCount?: number;
  reasonMessage?: string | null;
  onSaveConfig: (config: VaultE2eeConfig) => Promise<void>;
  onUnlocked?: () => void;
  onEncryptSensitiveBatch?: () => Promise<void>;
  onClose: () => void;
}

function evaluatePassphraseStrength(pass: string): {
  label: string;
  barClass: string;
  widthPct: number;
} {
  if (pass.length === 0) {
    return { label: '', barClass: 'bg-slate-200 dark:bg-slate-700', widthPct: 0 };
  }
  let score = 0;
  if (pass.length >= 6) score += 1;
  if (pass.length >= 10) score += 1;
  if (/[A-Z]/.test(pass) && /[a-z]/.test(pass)) score += 1;
  if (/[0-9]/.test(pass) || /[^a-zA-Z0-9]/.test(pass)) score += 1;

  if (pass.length < 6 || score <= 1) {
    return { label: 'Debole (min. 6 caratteri)', barClass: 'bg-rose-500', widthPct: 28 };
  }
  if (score === 2) {
    return { label: 'Discreta', barClass: 'bg-amber-500', widthPct: 55 };
  }
  if (score === 3) {
    return { label: 'Buona', barClass: 'bg-sky-500', widthPct: 78 };
  }
  return { label: 'Molto forte', barClass: 'bg-emerald-500', widthPct: 100 };
}

export const VaultLockModal: React.FC<VaultLockModalProps> = ({
  open,
  mode,
  uid,
  userEmail,
  unencryptedSensitiveCount = 0,
  reasonMessage,
  onSaveConfig,
  onUnlocked,
  onEncryptSensitiveBatch,
  onClose,
}) => {
  const vaultState = useVaultCryptoState();
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [useRecoveryMode, setUseRecoveryMode] = useState(false);
  const [recoveryInput, setRecoveryInput] = useState('');

  const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState<string | null>(null);
  const [recoverySavedConfirmed, setRecoverySavedConfirmed] = useState(false);
  const [copiedRecovery, setCopiedRecovery] = useState(false);

  const [showChangePassForm, setShowChangePassForm] = useState(false);
  const [newPassphrase, setNewPassphrase] = useState('');
  const [confirmNewPassphrase, setConfirmNewPassphrase] = useState('');
  const [regenRecoveryOnChange, setRegenRecoveryOnChange] = useState(false);

  const [busy, setBusy] = useState(false);
  const [biometricBusy, setBiometricBusy] = useState(false);
  const [batchEncrypting, setBatchEncrypting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isDesktopAutofocus =
    typeof window !== 'undefined' && window.innerWidth >= 768;

  useEffect(() => {
    if (!open) return;
    setPassphrase('');
    setConfirmPassphrase('');
    setShowPassphrase(false);
    setUseRecoveryMode(false);
    setRecoveryInput('');
    setGeneratedRecoveryKey(null);
    setRecoverySavedConfirmed(false);
    setCopiedRecovery(false);
    setShowChangePassForm(false);
    setNewPassphrase('');
    setConfirmNewPassphrase('');
    setRegenRecoveryOnChange(false);
    setBusy(false);
    setBiometricBusy(false);
    setBatchEncrypting(false);
    setError(null);
    setNotice(null);
  }, [open, mode]);

  if (!open) return null;

  const effectiveMode: VaultLockModalMode = !vaultState.configured
    ? 'setup'
    : mode === 'manage' && !vaultState.unlocked
      ? 'unlock'
      : mode === 'unlock' && vaultState.unlocked
        ? 'manage'
        : mode;

  const strength = evaluatePassphraseStrength(
    effectiveMode === 'setup' ? passphrase : newPassphrase
  );

  async function handleCopyRecovery(keyText: string) {
    try {
      await navigator.clipboard.writeText(keyText);
      setCopiedRecovery(true);
      window.setTimeout(() => setCopiedRecovery(false), 2000);
    } catch {
      setError('Impossibile copiare automaticamente negli appunti: seleziona e copia la chiave manualmente.');
    }
  }

  function handleDownloadRecoveryTxt(keyText: string) {
    const content = [
      'MY-HOME — CHIAVE DI EMERGENZA VAULT DOCUMENTI (ZERO-KNOWLEDGE E2EE)',
      '====================================================================',
      '',
      `Account: ${userEmail || uid || 'Proprietario my-home'}`,
      `Generata il: ${new Date().toLocaleString('it-IT')}`,
      '',
      'CHIAVE DI EMERGENZA:',
      keyText,
      '',
      'CONSERVA QUESTO FILE IN UN POSTO SICURO (es. Portachiavi offline o stampa).',
      'Senza la tua Chiave Segreta o questa Chiave di Emergenza nessuno (nemmeno',
      'Firebase, Google o il server) puo decifrare i documenti protetti.',
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    triggerBlobDownload(blob, 'my-home-chiave-emergenza-vault.txt');
  }

  async function handleSetupSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uid) {
      setError('Accedi con Google per attivare la cifratura del Vault.');
      return;
    }
    if (passphrase.length < 6) {
      setError('La chiave segreta deve avere almeno 6 caratteri.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Le due chiavi inserite non coincidono.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const { config, recoveryKey } = await createVaultE2eeSetup({
        uid,
        passphrase,
        autoLockMinutes: 15,
      });
      await onSaveConfig(config);
      setGeneratedRecoveryKey(recoveryKey);
      setRecoverySavedConfirmed(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nella creazione della chiave Vault.');
    } finally {
      setBusy(false);
    }
  }

  async function handleUnlockSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uid) {
      setError('Sessione non autenticata.');
      return;
    }
    const cfg = getActiveVaultE2eeConfig();
    if (!cfg) {
      setError('Configurazione Vault non trovata.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      if (useRecoveryMode) {
        await unlockVaultWithRecoveryKey({
          uid,
          config: cfg,
          recoveryKey: recoveryInput,
        });
      } else {
        await unlockVaultWithPassphrase({
          uid,
          config: cfg,
          passphrase,
        });
      }
      if (needsVaultSealKeyUpgrade()) {
        try {
          const upgraded = await upgradeActiveVaultConfigWithSealKey(uid);
          if (upgraded) {
            await onSaveConfig(upgraded);
          }
        } catch {
          // Non-blocking: DocumentsView can retry if offline
        }
      }
      onUnlocked?.();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : useRecoveryMode
            ? 'Chiave di emergenza non corretta.'
            : 'Chiave segreta non corretta.'
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleChangePassSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!uid) return;
    const cfg = getActiveVaultE2eeConfig();
    if (!cfg) return;
    if (newPassphrase.length < 6) {
      setError('La nuova chiave segreta deve avere almeno 6 caratteri.');
      return;
    }
    if (newPassphrase !== confirmNewPassphrase) {
      setError('Le nuove chiavi inserite non coincidono.');
      return;
    }

    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await changeVaultPassphrase({
        uid,
        config: cfg,
        newPassphrase,
        regenerateRecoveryKey: regenRecoveryOnChange,
      });
      await onSaveConfig(res.config);
      setShowChangePassForm(false);
      setNewPassphrase('');
      setConfirmNewPassphrase('');
      setNotice('Chiave Segreta Vault aggiornata su tutti i dispositivi.');
      if (res.newRecoveryKey) {
        setGeneratedRecoveryKey(res.newRecoveryKey);
        setRecoverySavedConfirmed(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore nel cambio chiave Vault.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAutoLockChange(minutes: number) {
    const updated = updateVaultAutoLockLocal(minutes, uid);
    if (!updated) return;
    try {
      await onSaveConfig(updated);
      setNotice(`Blocco automatico impostato a ${minutes} minuti.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore salvataggio preferenza blocco.');
    }
  }

  async function handleBiometricUnlock() {
    if (!uid || biometricBusy || busy) return;
    const cfg = getActiveVaultE2eeConfig();
    if (!cfg) {
      setError('Configurazione Vault non trovata.');
      return;
    }
    setBiometricBusy(true);
    setError(null);
    setNotice(null);
    try {
      await unlockVaultWithBiometrics({ uid, config: cfg });
      if (needsVaultSealKeyUpgrade()) {
        try {
          const upgraded = await upgradeActiveVaultConfigWithSealKey(uid);
          if (upgraded) {
            await onSaveConfig(upgraded);
          }
        } catch {
          // Non-blocking: DocumentsView can retry if offline
        }
      }
      onUnlocked?.();
      onClose();
    } catch (err) {
      if (err instanceof VaultBiometricCancelledError) {
        setNotice('Face ID / Touch ID annullato: puoi inserire la Chiave Segreta Vault.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Impossibile completare la verifica biometrica.'
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  }

  async function handleEnrollBiometrics() {
    if (!uid || biometricBusy || busy) return;
    setBiometricBusy(true);
    setError(null);
    setNotice(null);
    try {
      await enrollVaultBiometrics({ uid, userDisplayName: userEmail });
      setNotice('Face ID / Touch ID attivato su questo dispositivo!');
    } catch (err) {
      if (err instanceof VaultBiometricCancelledError) {
        setNotice('Attivazione biometrica annullata.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Impossibile attivare Face ID / Touch ID su questo dispositivo.'
        );
      }
    } finally {
      setBiometricBusy(false);
    }
  }

  async function handleDisableBiometrics() {
    if (!uid || biometricBusy || busy) return;
    setBiometricBusy(true);
    setError(null);
    setNotice(null);
    try {
      await disableVaultBiometrics(uid);
      setNotice('Sblocco con Face ID / Touch ID disattivato su questo dispositivo.');
    } finally {
      setBiometricBusy(false);
    }
  }

  function handleDismissAttempt() {
    if (busy || biometricBusy || batchEncrypting) return;
    if (generatedRecoveryKey && !recoverySavedConfirmed) {
      setError('Conferma prima di aver salvato la Chiave di Emergenza per evitare di perdere accesso ai file cifrati.');
      return;
    }
    if (generatedRecoveryKey && recoverySavedConfirmed) {
      onUnlocked?.();
    }
    onClose();
  }

  const headerTitle = generatedRecoveryKey
    ? 'Salva la Chiave di Emergenza'
    : effectiveMode === 'setup'
      ? 'Proteggi i documenti con Cifratura E2EE'
      : effectiveMode === 'unlock'
        ? 'Sblocca il Vault Documenti'
        : 'Sicurezza Vault Documenti';

  return (
    <SwipeableSheet
      portal={true}
      mobileBreakpoint="md"
      disabled={busy || biometricBusy || batchEncrypting || Boolean(generatedRecoveryKey && !recoverySavedConfirmed)}
      onDismiss={handleDismissAttempt}
      backdropClassName="fixed inset-0 z-[96] flex items-end md:items-center justify-center bg-slate-950/70 backdrop-blur-sm md:p-4 animate-sheet-backdrop-in"
      sheetClassName="w-full md:max-w-md max-h-[min(92dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-800 rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={headerTitle}
    >
      <div className="md:hidden pt-3 pb-1 flex justify-center shrink-0" aria-hidden="true">
        <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
      </div>

      {/* Header */}
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
            {effectiveMode === 'unlock' && !generatedRecoveryKey ? (
              <Lock className="w-4.5 h-4.5" />
            ) : (
              <ShieldCheck className="w-4.5 h-4.5" />
            )}
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
              {headerTitle}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              AES-256-GCM Zero-Knowledge · solo sul tuo dispositivo
            </p>
          </div>
        </div>
        {(!generatedRecoveryKey || recoverySavedConfirmed) && (
          <button
            type="button"
            onClick={handleDismissAttempt}
            aria-label="Chiudi"
            className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-xl"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 text-sm md:text-xs">
        {reasonMessage && !generatedRecoveryKey && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <span>{reasonMessage}</span>
          </div>
        )}

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 text-xs text-emerald-800 dark:text-emerald-200 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}

        {/* RECOVERY KEY DISPLAY STEP (after setup or key regeneration) */}
        {generatedRecoveryKey ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-900 dark:text-amber-200 space-y-1.5 leading-relaxed">
              <div className="font-bold flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Salva ora questa Chiave di Emergenza!</span>
              </div>
              <p>
                È l’unico modo per recuperare i tuoi documenti cifrati se dimentichi la Chiave Segreta. Nessun server può ripristinarla per te.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950 text-emerald-300 font-mono text-sm sm:text-base tracking-wider text-center select-all border border-slate-800 break-all">
              {generatedRecoveryKey}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyRecovery(generatedRecoveryKey)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
              >
                {copiedRecovery ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copiedRecovery ? 'Copiata!' : 'Copia'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadRecoveryTxt(generatedRecoveryKey)}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100"
              >
                <Download className="w-4 h-4" />
                <span>Scarica .txt</span>
              </button>
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={recoverySavedConfirmed}
                onChange={(e) => {
                  setRecoverySavedConfirmed(e.target.checked);
                  if (e.target.checked) setError(null);
                }}
                className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
              />
              <span>Ho salvato la Chiave di Emergenza in un luogo sicuro offline o nel mio gestore password.</span>
            </label>

            {vaultState.biometricsSupported && !vaultState.biometricsEnrolled && (
              <button
                type="button"
                disabled={biometricBusy}
                onClick={() => void handleEnrollBiometrics()}
                className="min-h-[44px] w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200/80 dark:border-sky-500/35 rounded-xl transition-colors disabled:opacity-50"
              >
                {biometricBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Fingerprint className="w-4 h-4" />
                )}
                <span>Attiva sblocco rapido con Face ID / Touch ID</span>
              </button>
            )}

            <button
              type="button"
              disabled={!recoverySavedConfirmed}
              onClick={() => {
                onUnlocked?.();
                onClose();
              }}
              className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 rounded-xl transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Completa e sblocca Vault</span>
            </button>
          </div>
        ) : effectiveMode === 'setup' ? (
          <form onSubmit={(e) => void handleSetupSubmit(e)} className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1.5 leading-relaxed">
              <div className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Come funziona la protezione Zero-Knowledge</span>
              </div>
              <p>
                Documenti d’identità, CUD, cedolini, ISEE e file sensibili vengono cifrati nel browser prima dell’upload. Puoi <strong>caricare e proteggere nuovi cedolini anche a Vault bloccato</strong> (cifratura a chiave pubblica); per aprirli o scaricarli serve invece sbloccare questa chiave.
              </p>
            </div>

            <input
              type="text"
              autoComplete="username"
              value={userEmail || 'my-home-vault'}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Crea Chiave Segreta Vault *
              </label>
              <div className="relative">
                <input
                  type={showPassphrase ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  autoFocus={isDesktopAutofocus}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Minimo 6 caratteri (consigliata frase lunga)"
                  className="w-full min-h-[46px] md:min-h-[40px] pl-3.5 pr-11 py-2 text-base md:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase((v) => !v)}
                  aria-label={showPassphrase ? 'Nascondi chiave' : 'Mostra chiave'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                >
                  {showPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {strength.label && (
                <div className="space-y-1 pt-0.5">
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-200 ${strength.barClass}`}
                      style={{ width: `${strength.widthPct}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Robustezza: <strong className="text-slate-700 dark:text-slate-200">{strength.label}</strong>
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Conferma Chiave Segreta Vault *
              </label>
              <input
                type={showPassphrase ? 'text' : 'password'}
                autoComplete="new-password"
                required
                minLength={6}
                value={confirmPassphrase}
                onChange={(e) => setConfirmPassphrase(e.target.value)}
                placeholder="Ripeti la chiave segreta"
                className="w-full min-h-[46px] md:min-h-[40px] px-3.5 py-2 text-base md:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <button
              type="submit"
              disabled={busy || passphrase.length < 6 || passphrase !== confirmPassphrase}
              className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Generazione chiavi AES-256...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Attiva Cifratura Vault</span>
                </>
              )}
            </button>
          </form>
        ) : effectiveMode === 'unlock' ? (
          <form onSubmit={(e) => void handleUnlockSubmit(e)} className="space-y-4">
            <input
              type="text"
              autoComplete="username"
              value={userEmail || 'my-home-vault'}
              readOnly
              tabIndex={-1}
              aria-hidden="true"
              className="sr-only"
            />

            {vaultState.biometricsSupported && vaultState.biometricsEnrolled && !useRecoveryMode && (
              <div className="space-y-3">
                <button
                  type="button"
                  disabled={biometricBusy || busy}
                  onClick={() => void handleBiometricUnlock()}
                  className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-sky-900 dark:text-sky-100 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/40 rounded-xl transition-colors disabled:opacity-50"
                >
                  {biometricBusy ? (
                    <>
                      <Loader2 className="w-4.5 h-4.5 animate-spin" />
                      <span>Verifica Face ID / Touch ID...</span>
                    </>
                  ) : (
                    <>
                      <Fingerprint className="w-4.5 h-4.5" />
                      <span>Riprova con Face ID / Touch ID</span>
                    </>
                  )}
                </button>
                <div className="flex items-center gap-2 text-[11px] text-slate-400 dark:text-slate-500">
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                  <span>oppure inserisci la chiave</span>
                  <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            )}

            {!useRecoveryMode ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Chiave Segreta Vault
                </label>
                <div className="relative">
                  <input
                    type={showPassphrase ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    autoFocus={isDesktopAutofocus && !vaultState.biometricsEnrolled}
                    value={passphrase}
                    onChange={(e) => setPassphrase(e.target.value)}
                    placeholder="Inserisci la tua Chiave Segreta Vault"
                    className="w-full min-h-[46px] md:min-h-[40px] pl-3.5 pr-11 py-2 text-base md:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassphrase((v) => !v)}
                    aria-label={showPassphrase ? 'Nascondi chiave' : 'Mostra chiave'}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                  >
                    {showPassphrase ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  La chiave resta sbloccata in RAM fino al blocco o dopo {vaultState.autoLockMinutes} min di inattività. Per inserire nuovi cedolini non serve sbloccare: vengono cifrati automaticamente.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Chiave di Emergenza (24 caratteri)
                </label>
                <input
                  type="text"
                  required
                  autoFocus={isDesktopAutofocus}
                  value={recoveryInput}
                  onChange={(e) => setRecoveryInput(e.target.value.toUpperCase())}
                  placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                  className="w-full min-h-[46px] md:min-h-[40px] px-3.5 py-2 font-mono text-base md:text-sm bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="min-h-[46px] w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl transition-colors"
            >
              {busy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Decifratura chiave...</span>
                </>
              ) : (
                <>
                  <Unlock className="w-4 h-4" />
                  <span>Sblocca Vault</span>
                </>
              )}
            </button>

            <div className="text-center">
              <button
                type="button"
                onClick={() => {
                  setUseRecoveryMode((v) => !v);
                  setError(null);
                }}
                className="text-xs font-semibold text-brand-700 dark:text-brand-300 hover:underline py-1"
              >
                {useRecoveryMode
                  ? 'Torna a Chiave Segreta normale'
                  : 'Hai dimenticato la chiave? Usa Chiave di Emergenza'}
              </button>
            </div>
          </form>
        ) : (
          /* MANAGE MODE (unlocked) */
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-100">
                    Vault sbloccato in memoria
                  </div>
                  <div className="text-[11px] text-emerald-800/80 dark:text-emerald-300/90">
                    {vaultState.canEncryptWhileLocked
                      ? 'E2EE AES-256 attiva · nuovi cedolini protetti anche a Vault bloccato'
                      : 'Cifratura E2EE attiva (PBKDF2 600k + AES-256-GCM)'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  lockVaultCrypto();
                  onClose();
                }}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-100 bg-white/80 dark:bg-slate-900/80 border border-emerald-300/70 dark:border-emerald-500/40 rounded-xl shrink-0 hover:bg-white dark:hover:bg-slate-900"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Blocca ora</span>
              </button>
            </div>

            {unencryptedSensitiveCount > 0 && onEncryptSensitiveBatch && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 space-y-2.5">
                <div className="flex items-start gap-2 text-xs text-amber-900 dark:text-amber-200">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <div>
                    <span className="font-bold">
                      {unencryptedSensitiveCount} {unencryptedSensitiveCount === 1 ? 'documento sensibile' : 'documenti sensibili'} non ancora cifrati
                    </span>
                    <p className="text-[11px] opacity-85 mt-0.5">
                      Identità, CUD, cedolini, ISEE o file fiscali caricati prima dell’attivazione possono essere cifrati ora con 1 click.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={batchEncrypting}
                  onClick={() => {
                    void (async () => {
                      setBatchEncrypting(true);
                      setError(null);
                      try {
                        await onEncryptSensitiveBatch();
                        setNotice('Tutti i documenti sensibili rilevati sono ora cifrati E2EE.');
                      } catch (err) {
                        setError(
                          err instanceof Error ? err.message : 'Errore durante la cifratura massiva.'
                        );
                      } finally {
                        setBatchEncrypting(false);
                      }
                    })();
                  }}
                  className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 disabled:opacity-55 rounded-xl"
                >
                  {batchEncrypting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Cifratura in corso...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>Cifra {unencryptedSensitiveCount} documenti sensibili ora</span>
                    </>
                  )}
                </button>
              </div>
            )}

            {vaultState.biometricsSupported && (
              <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <Fingerprint className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      Face ID / Touch ID
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {vaultState.biometricsEnrolled
                        ? 'Attivo su questo dispositivo per sblocco istantaneo'
                        : 'Sblocca il Vault con un tocco senza digitare la chiave'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={biometricBusy}
                  onClick={() =>
                    void (vaultState.biometricsEnrolled
                      ? handleDisableBiometrics()
                      : handleEnrollBiometrics())
                  }
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-semibold rounded-xl border shrink-0 transition-colors disabled:opacity-50 ${
                    vaultState.biometricsEnrolled
                      ? 'bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                      : 'bg-sky-600 hover:bg-sky-700 text-white border-sky-600'
                  }`}
                >
                  {biometricBusy ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : vaultState.biometricsEnrolled ? (
                    'Disattiva'
                  ) : (
                    'Attiva'
                  )}
                </button>
              </div>
            )}

            <div className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Blocco automatico per inattività
                </span>
                <select
                  value={vaultState.autoLockMinutes}
                  onChange={(e) => void handleAutoLockChange(Number(e.target.value))}
                  aria-label="Timer blocco automatico Vault"
                  className="px-2.5 py-1.5 text-base md:text-xs font-semibold rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark]"
                >
                  <option value={5}>5 min</option>
                  <option value={15}>15 min</option>
                  <option value={30}>30 min</option>
                </select>
              </div>
            </div>

            {!showChangePassForm ? (
              <button
                type="button"
                onClick={() => {
                  setShowChangePassForm(true);
                  setError(null);
                  setNotice(null);
                }}
                className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Cambia Chiave Segreta Vault</span>
              </button>
            ) : (
              <form
                onSubmit={(e) => void handleChangePassSubmit(e)}
                className="p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    Nuova Chiave Segreta Vault
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowChangePassForm(false)}
                    className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    Annulla
                  </button>
                </div>

                <input
                  type="text"
                  autoComplete="username"
                  value={userEmail || 'my-home-vault'}
                  readOnly
                  tabIndex={-1}
                  aria-hidden="true"
                  className="sr-only"
                />

                <input
                  type={showPassphrase ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={newPassphrase}
                  onChange={(e) => setNewPassphrase(e.target.value)}
                  placeholder="Nuova chiave (min. 6 caratteri)"
                  className="w-full min-h-[44px] md:min-h-[40px] px-3 py-1.5 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
                />
                <input
                  type={showPassphrase ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  value={confirmNewPassphrase}
                  onChange={(e) => setConfirmNewPassphrase(e.target.value)}
                  placeholder="Conferma nuova chiave"
                  className="w-full min-h-[44px] md:min-h-[40px] px-3 py-1.5 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
                />
                {strength.label && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Robustezza: <strong>{strength.label}</strong>
                  </div>
                )}

                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={regenRecoveryOnChange}
                    onChange={(e) => setRegenRecoveryOnChange(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>Rigenera anche una nuova Chiave di Emergenza</span>
                </label>

                <button
                  type="submit"
                  disabled={busy || newPassphrase.length < 6 || newPassphrase !== confirmNewPassphrase}
                  className="min-h-[42px] w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Salva nuova chiave</span>
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </SwipeableSheet>
  );
};
