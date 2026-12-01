import React, { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  FileCheck2,
  FileUp,
  Lock,
  Mail,
  MessageCircle,
  Share2,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  formatFileSize,
  getVaultFile,
  ShareableItemPayload,
  StoredVaultFile,
  VAULT_UPDATED_EVENT,
} from '../utils/documentVault';
import { isVaultLockedError, VaultLockedReason } from '../utils/vaultCrypto';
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
  const [loadingFile, setLoadingFile] = useState(true);
  const [lockedReason, setLockedReason] = useState<VaultLockedReason | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [copied, setCopied] = useState(false);
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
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
    setLoadingFile(!readOnly);
    void refreshFile();
    window.addEventListener(VAULT_UPDATED_EVENT, refreshFile);
    return () => {
      cancelled = true;
      window.removeEventListener(VAULT_UPDATED_EVENT, refreshFile);
    };
  }, [item.attachmentKey, readOnly, reloadToken]);

  async function handleNativeShare() {
    setShareFeedback(null);
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setShareFeedback('Condivisione diretta di sistema non supportata da questo browser: usa WhatsApp, Email o Scarica.');
      return;
    }

    try {
      const fileObj =
        attachedFile && !readOnly
          ? new File([attachedFile.blob], attachedFile.fileName, {
              type: attachedFile.mimeType || 'application/pdf',
            })
          : new File([item.htmlDocument], item.fallbackFileName, { type: 'text/html' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [fileObj] })) {
        await navigator.share({
          title: item.title,
          text: item.shareText,
          files: [fileObj],
        });
        setShareFeedback(
          attachedFile && !readOnly ? 'PDF originale condiviso.' : 'Riepilogo HTML condiviso.'
        );
        return;
      }

      if (attachedFile && !readOnly) {
        setShareFeedback('Questo browser non consente di condividere il PDF come file: usa Scarica o Email.');
        return;
      }

      await navigator.share({
        title: item.title,
        text: item.shareText,
        ...(item.cloudUrl ? { url: item.cloudUrl } : {}),
      });
      setShareFeedback('Dettagli condivisi.');
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setShareFeedback('Usa i pulsanti Copia, WhatsApp o Email qui sotto (oppure Scarica dalla scheda).');
    }
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(item.shareText);
      setCopied(true);
      setShareFeedback('Testo riepilogativo copiato negli appunti.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareFeedback('Impossibile accedere agli appunti su questo browser.');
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
        err instanceof Error ? err.message : 'Errore durante l’eliminazione della bolletta.'
      );
    } finally {
      setDeletingItem(false);
    }
  }

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(item.shareText)}`;
  const emailUrl = `mailto:?subject=${encodeURIComponent(item.title)}&body=${encodeURIComponent(
    item.shareText
  )}`;
  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const sizeLabel = attachedFile ? formatFileSize(attachedFile.size) : '';

  return (
    <SwipeableSheet
      mobileBreakpoint="sm"
      disabled={deletingItem}
      onDismiss={onClose}
      backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm p-0 sm:p-4 animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[min(92dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border-t sm:border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={`Condividi ${item.title}`}
    >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
          <span className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>
        <div className="px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-300">
              <Share2 className="w-3.5 h-3.5" />
              Condividi
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 mt-1 line-clamp-2">{item.title}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{item.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra condivisione"
            className="w-11 h-11 sm:w-auto sm:h-auto inline-flex items-center justify-center sm:p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl sm:rounded-lg shrink-0"
          >
            <X className="w-5 h-5 sm:w-4 sm:h-4" />
          </button>
        </div>

        <div className="px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 text-xs overflow-y-auto">
          {/* Attachment indicator */}
          <div
            className={`rounded-xl border px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              attachedFile
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-900 dark:text-emerald-200'
                : 'bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {lockedReason ? (
                <Lock className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <FileCheck2
                  className={`w-4 h-4 shrink-0 ${
                    attachedFile ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                />
              )}
              <span className="truncate">
                {readOnly
                  ? 'Accesso pubblico: PDF originale riservato. Puoi condividere il riepilogo o usare Scarica per l’HTML.'
                  : loadingFile
                    ? 'Verifica file su Firestore...'
                    : lockedReason
                      ? 'File cifrato E2EE: sblocca il Vault per allegare il PDF originale.'
                      : attachedFile
                        ? `PDF originale pronto (${
                            attachedFile.encrypted
                              ? 'cifrato E2EE · multi-dispositivo'
                              : attachedFile.origin === 'firestore'
                                ? 'su Firestore · multi-dispositivo'
                                : attachedFile.origin === 'bundled'
                                  ? 'incluso nell’app · multi-dispositivo'
                                  : 'solo cache locale'
                          }): ${attachedFile.fileName}${sizeLabel ? ` (${sizeLabel})` : ''}`
                        : 'Nessun file allegato: puoi condividere i dettagli o usare Scarica per il riepilogo HTML.'}
              </span>
            </div>
            {lockedReason && onRequestVaultUnlock && (
              <button
                type="button"
                onClick={() =>
                  onRequestVaultUnlock(lockedReason, () => setReloadToken((n) => n + 1))
                }
                className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl sm:rounded-lg shrink-0"
              >
                <Unlock className="w-3.5 h-3.5" />
                Sblocca Vault
              </button>
            )}
            {!readOnly && onReplaceAttachment && (
              <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={onReplaceAttachment}
                  className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 sm:px-2.5 sm:py-1.5 text-xs sm:text-[11px] font-semibold text-sky-700 dark:text-sky-200 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/30 rounded-xl sm:rounded-lg"
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {attachedFile ? 'Sostituisci PDF' : 'Allega PDF originale'}
                </button>
                {onDeleteItem && (
                  confirmDelete ? (
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-xl sm:rounded-lg text-xs sm:text-[11px]">
                      <span className="text-rose-700 dark:text-rose-200">Confermi?</span>
                      <button
                        type="button"
                        onClick={() => void handleDeleteItem()}
                        disabled={deletingItem}
                        className="min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:px-2 sm:py-0.5 font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg sm:rounded disabled:opacity-50"
                      >
                        {deletingItem ? 'Elimino…' : 'Elimina'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(false)}
                        className="min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:px-1.5 sm:py-0.5 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                      >
                        No
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(true)}
                      disabled={deletingItem}
                      className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 sm:px-2.5 sm:py-1.5 text-xs sm:text-[11px] font-semibold text-rose-700 dark:text-rose-200 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 border border-rose-200 dark:border-rose-500/30 rounded-xl sm:rounded-lg disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {deletingItem ? 'Elimino…' : 'Elimina scheda + PDF'}
                    </button>
                  )
                )}
              </div>
            )}
          </div>

          {/* Preview text */}
          <div className="bg-slate-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 rounded-xl p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1.5">
              Anteprima testo di condivisione
            </div>
            <pre className="whitespace-pre-wrap font-sans text-xs text-slate-800 dark:text-slate-200 leading-relaxed max-h-40 overflow-y-auto">
              {item.shareText}
            </pre>
          </div>

          {/* Primary actions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {canNativeShare && (
              <button
                type="button"
                onClick={() => void handleNativeShare()}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-500 dark:hover:bg-sky-400 rounded-xl sm:rounded-lg transition-colors"
              >
                <Share2 className="w-4 h-4" />
                {attachedFile && !readOnly
                  ? 'Condividi PDF originale'
                  : 'Condividi riepilogo'}
              </button>
            )}

            <button
              type="button"
              onClick={() => void handleCopy()}
              className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-xl sm:rounded-lg transition-colors ${
                canNativeShare ? '' : 'sm:col-span-2'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  Copiato!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Copia riepilogo
                </>
              )}
            </button>

            <a
              href={whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:hover:bg-emerald-500/25 border border-emerald-200 dark:border-emerald-500/35 rounded-xl sm:rounded-lg transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              Invia su WhatsApp
            </a>

            <a
              href={emailUrl}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-3.5 py-2.5 text-xs font-semibold text-sky-700 dark:text-sky-200 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/35 rounded-xl sm:rounded-lg transition-colors"
            >
              <Mail className="w-4 h-4" />
              Invia via Email
            </a>
          </div>

          {attachedFile && !readOnly && (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Su smartphone o browser compatibili <strong className="text-slate-800 dark:text-slate-200">Condividi PDF originale</strong> allega direttamente il file; su PC da WhatsApp Web o Email clicca prima <strong className="text-slate-800 dark:text-slate-200">Scarica</strong> dalla scheda per allegarlo.
            </p>
          )}

          {item.cloudUrl && (
            <div className="flex justify-end pt-1">
              <a
                href={item.cloudUrl}
                target="_blank"
                rel="noreferrer"
                className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:p-0 text-xs text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Apri link cloud
              </a>
            </div>
          )}

          {shareFeedback && (
            <p className="text-[11px] text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/25 rounded-lg px-3 py-2">
              {shareFeedback}
            </p>
          )}
        </div>
    </SwipeableSheet>
  );
}
