import React, { useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  FileUp,
  Link2,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Share2,
  ShieldCheck,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  formatFileSize,
  getVaultFile,
  ShareableItemPayload,
  StoredVaultFile,
  triggerFileDownload,
  VAULT_UPDATED_EVENT,
} from '../utils/documentVault';
import { getVaultCryptoState, isVaultLockedError, VaultLockedReason } from '../utils/vaultCrypto';
import { SwipeableSheet } from './SwipeableSheet';

interface ShareSheetModalProps {
  item: ShareableItemPayload;
  readOnly?: boolean;
  onClose: () => void;
  onReplaceAttachment?: () => void;
  onDeleteItem?: () => Promise<void>;
  onRequestVaultUnlock?: (reason: VaultLockedReason, onUnlocked: () => void) => void;
}

export function ShareSheetModal({
  item,
  readOnly = false,
  onClose,
  onReplaceAttachment,
  onDeleteItem,
  onRequestVaultUnlock,
}: ShareSheetModalProps) {
  const [attachedFile, setAttachedFile] = useState<StoredVaultFile | null>(null);
  const [loadingFile, setLoadingFile] = useState(!readOnly && Boolean(item.attachmentKey));
  const [lockedReason, setLockedReason] = useState<VaultLockedReason | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [desktopChannelHint, setDesktopChannelHint] = useState<'whatsapp' | 'email' | null>(null);
  const [deletingItem, setDeletingItem] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const refreshFile = async () => {
      try {
        const found =
          !readOnly && item.attachmentKey ? await getVaultFile(item.attachmentKey) : null;
        if (!cancelled) {
          setAttachedFile(found);
          setLockedReason(null);
          setLoadingFile(false);
        }
      } catch (err) {
        if (!cancelled) {
          setAttachedFile(null);
          setLockedReason(isVaultLockedError(err) ? err.reason : null);
          setLoadingFile(false);
        }
      }
    };
    setLoadingFile(!readOnly && Boolean(item.attachmentKey));
    void refreshFile();
    window.addEventListener(VAULT_UPDATED_EVENT, refreshFile);
    return () => {
      cancelled = true;
      window.removeEventListener(VAULT_UPDATED_EVENT, refreshFile);
    };
  }, [item.attachmentKey, readOnly, reloadToken]);

  const attachedFileObj = useMemo(() => {
    if (!attachedFile || readOnly) return null;
    const mime =
      attachedFile.mimeType ||
      (/\.pdf$/i.test(attachedFile.fileName) ? 'application/pdf' : 'application/octet-stream');
    return new File([attachedFile.blob], attachedFile.fileName, { type: mime });
  }, [attachedFile, readOnly]);

  const canShareOriginalFile = useMemo(() => {
    if (!attachedFileObj || typeof navigator === 'undefined') return false;
    if (typeof navigator.share !== 'function' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      return navigator.canShare({ files: [attachedFileObj] });
    } catch {
      return false;
    }
  }, [attachedFileObj]);

  const isPdfFile = Boolean(
    attachedFile &&
      (attachedFile.mimeType.toLowerCase().includes('pdf') ||
        /\.pdf$/i.test(attachedFile.fileName))
  );
  const originalFileLabel = isPdfFile ? 'PDF originale' : 'file originale';

  async function shareOriginalFileNatively(channelHint?: 'whatsapp' | 'email') {
    if (!attachedFile || !attachedFileObj) return;
    setShareFeedback(null);
    setDesktopChannelHint(null);

    if (canShareOriginalFile) {
      try {
        await navigator.share({
          title: item.title,
          files: [attachedFileObj],
        });
        setShareFeedback(
          channelHint === 'whatsapp'
            ? `${isPdfFile ? 'PDF' : 'File'} originale inviato tramite pannello condivisione.`
            : channelHint === 'email'
              ? `${isPdfFile ? 'PDF' : 'File'} originale allegato.`
              : `${isPdfFile ? 'PDF' : 'File'} originale condiviso.`
        );
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }

    await triggerFileDownload(attachedFile.blob, attachedFile.fileName, {
      isEncrypted: attachedFile.encrypted,
    });
    if (channelHint === 'whatsapp') {
      setDesktopChannelHint('whatsapp');
      setShareFeedback(
        `${isPdfFile ? 'PDF' : 'File'} originale scaricato: allegalo nella chat WhatsApp.`
      );
    } else if (channelHint === 'email') {
      setDesktopChannelHint('email');
      setShareFeedback(
        `${isPdfFile ? 'PDF' : 'File'} originale scaricato: allegalo nella tua email.`
      );
      const cleanEmailHref = `mailto:?subject=${encodeURIComponent(item.title)}`;
      const a = document.createElement('a');
      a.href = cleanEmailHref;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      setShareFeedback(`${isPdfFile ? 'PDF' : 'File'} originale scaricato sul dispositivo.`);
    }
  }

  async function handleDownloadOriginal() {
    if (!attachedFile) return;
    setShareFeedback(null);
    setDesktopChannelHint(null);
    await triggerFileDownload(attachedFile.blob, attachedFile.fileName, {
      isEncrypted: attachedFile.encrypted,
    });
  }

  async function handleShareLinkFallback() {
    if (!item.cloudUrl) return;
    setShareFeedback(null);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: item.title,
          url: item.cloudUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(item.cloudUrl);
      setShareFeedback('Link copiato negli appunti.');
    } catch {
      setShareFeedback('Usa il pulsante Apri link cloud.');
    }
  }

  async function handleDeleteItem() {
    if (!onDeleteItem || deletingItem) return;
    setConfirmDelete(false);
    setDeletingItem(true);
    setShareFeedback(null);
    try {
      await onDeleteItem();
      onClose();
    } catch (err) {
      setShareFeedback(
        err instanceof Error ? err.message : 'Errore durante l’eliminazione.'
      );
    } finally {
      setDeletingItem(false);
    }
  }

  const sizeLabel = attachedFile ? formatFileSize(attachedFile.size) : '';

  return (
    <SwipeableSheet
      mobileBreakpoint="sm"
      disabled={deletingItem}
      onDismiss={onClose}
      backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-md max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={`Condividi ${item.title}`}
    >
      <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
        <span className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
      </div>

      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">
            Condividi file
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-0.5 line-clamp-2">
            {item.title}
          </h3>
          {item.subtitle && (
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {item.subtitle}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi finestra condivisione"
          className="w-11 h-11 -mr-2 -mt-1 inline-flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full shrink-0 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-3.5 overflow-y-auto">
        {/* File status card */}
        <div
          className={`rounded-2xl p-3.5 border ${
            attachedFile
              ? 'bg-emerald-50/70 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25'
              : lockedReason
                ? 'bg-amber-50/70 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/25'
                : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200/80 dark:border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                lockedReason
                  ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                  : attachedFile
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {loadingFile ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : lockedReason ? (
                <Lock className="w-5 h-5" />
              ) : attachedFile ? (
                attachedFile.encrypted ? (
                  <ShieldCheck className="w-5 h-5" />
                ) : (
                  <FileCheck2 className="w-5 h-5" />
                )
              ) : (
                <FileText className="w-5 h-5" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {readOnly
                  ? 'PDF originale riservato'
                  : loadingFile
                    ? 'Preparazione file originale...'
                    : lockedReason
                      ? 'File protetto con cifratura E2EE'
                      : attachedFile
                        ? attachedFile.fileName
                        : 'Nessun file allegato'}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
                {readOnly
                  ? 'Accedi per condividere o scaricare il file originale.'
                  : loadingFile
                    ? 'Recupero dall’archivio sicuro in corso'
                    : lockedReason
                      ? lockedReason === 'setup_required'
                        ? 'Attiva la cifratura automatica Google per accedere al file'
                        : getVaultCryptoState().accountAutoUnlock
                          ? 'Conferma chiave (1 volta) per collegarla a Google'
                          : 'Sblocca il Vault per accedere al file originale'
                      : attachedFile
                        ? [
                            sizeLabel,
                            attachedFile.encrypted
                              ? 'Cifrato E2EE'
                              : attachedFile.origin === 'firestore' || attachedFile.origin === 'bundled'
                                ? 'Sincronizzato'
                                : 'Cache locale',
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : 'Allega un PDF o una foto per condividerlo.'}
              </div>
            </div>
          </div>

          {lockedReason && onRequestVaultUnlock && (
            <button
              type="button"
              onClick={() =>
                onRequestVaultUnlock(lockedReason, () => setReloadToken((n) => n + 1))
              }
              className="mt-3 w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors"
            >
              <Unlock className="w-4 h-4" />
              <span>
                {lockedReason === 'setup_required'
                  ? 'Attiva cifratura Google'
                  : getVaultCryptoState().accountAutoUnlock
                    ? 'Conferma chiave (1 volta)'
                    : 'Sblocca Vault ora'}
              </span>
            </button>
          )}

          {!readOnly && onReplaceAttachment && (
            <div className="mt-3 pt-3 border-t border-slate-200/70 dark:border-slate-800/80 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onReplaceAttachment}
                className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 text-xs font-semibold text-brand-700 dark:text-brand-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl active:scale-[0.99] transition-transform"
              >
                <FileUp className="w-4 h-4" />
                <span>{attachedFile ? 'Sostituisci file' : 'Allega PDF originale'}</span>
              </button>

              {onDeleteItem && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-xl text-xs">
                    <button
                      type="button"
                      onClick={() => void handleDeleteItem()}
                      disabled={deletingItem}
                      className="min-h-[38px] px-3 font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg disabled:opacity-50"
                    >
                      {deletingItem ? 'Elimino…' : 'Conferma'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="min-h-[38px] px-2.5 font-medium text-slate-600 dark:text-slate-300"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    disabled={deletingItem}
                    aria-label="Elimina scheda e PDF"
                    className="min-h-[42px] min-w-[42px] inline-flex items-center justify-center px-3 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-white dark:bg-slate-900 border border-rose-200/80 dark:border-rose-500/30 rounded-xl disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {/* Original File Actions */}
        {attachedFile && !readOnly ? (
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => void shareOriginalFileNatively()}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-2xl active:scale-[0.99] transition-transform"
            >
              <Share2 className="w-4.5 h-4.5 shrink-0" />
              <span>Condividi {originalFileLabel}</span>
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void shareOriginalFileNatively('whatsapp')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-200/80 dark:border-emerald-500/30 rounded-2xl active:scale-[0.98] transition-transform"
              >
                <MessageCircle className="w-4 h-4 shrink-0" />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => void shareOriginalFileNatively('email')}
                className="min-h-[48px] inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold text-sky-800 dark:text-sky-200 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200/80 dark:border-sky-500/30 rounded-2xl active:scale-[0.98] transition-transform"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>Email</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => void handleDownloadOriginal()}
              className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-2xl active:scale-[0.99] transition-transform"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>Salva {originalFileLabel} sul dispositivo</span>
            </button>
          </div>
        ) : !loadingFile && item.cloudUrl ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => void handleShareLinkFallback()}
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 dark:text-slate-950 dark:bg-brand-400 rounded-2xl"
            >
              <Link2 className="w-4 h-4" />
              <span>Condividi link</span>
            </button>
            <a
              href={item.cloudUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 rounded-2xl"
            >
              <ExternalLink className="w-4 h-4" />
              <span>Apri link cloud</span>
            </a>
          </div>
        ) : null}

        {shareFeedback && (
          <div className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/25 px-3.5 py-2.5 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
            <span>{shareFeedback}</span>
            {desktopChannelHint === 'whatsapp' && (
              <a
                href="https://web.whatsapp.com/"
                target="_blank"
                rel="noreferrer"
                className="font-bold underline shrink-0"
              >
                Apri WhatsApp
              </a>
            )}
          </div>
        )}
      </div>
    </SwipeableSheet>
  );
}
