import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, ImagePlus, Loader2, Trash2, X } from 'lucide-react';
import { compressImageToAvatarDataUrl } from '../utils/userAvatarStore';
import { triggerHaptic } from '../utils/haptics';
import { SwipeableSheet } from './SwipeableSheet';

interface UserAvatarModalProps {
  open: boolean;
  onClose: () => void;
  userName: string;
  userEmail: string | null;
  userInitials: string;
  currentAvatarUrl: string | null;
  readOnly: boolean;
  onSaveAvatar: (dataUrl: string) => Promise<void>;
  onRemoveAvatar: () => Promise<void>;
}

export function UserAvatarModal({
  open,
  onClose,
  userName,
  userEmail,
  userInitials,
  currentAvatarUrl,
  readOnly,
  onSaveAvatar,
  onRemoveAvatar,
}: UserAvatarModalProps) {
  const [draftUrl, setDraftUrl] = useState<string | null>(currentAvatarUrl);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setDraftUrl(currentAvatarUrl);
      setErrorMsg(null);
      setProcessing(false);
      setSaving(false);
    }
  }, [open, currentAvatarUrl]);

  if (!open) return null;

  const hasChanges = draftUrl !== currentAvatarUrl;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg(null);
    setProcessing(true);
    try {
      const dataUrl = await compressImageToAvatarDataUrl(file);
      triggerHaptic('selection');
      setDraftUrl(dataUrl);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Errore durante la lettura della foto.'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleConfirmSave = async () => {
    if (readOnly || saving || processing) return;
    setErrorMsg(null);
    setSaving(true);
    try {
      if (draftUrl) {
        await onSaveAvatar(draftUrl);
      } else {
        await onRemoveAvatar();
      }
      triggerHaptic('success');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Errore nel salvataggio immagine.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => {
        if (!saving) onClose();
      }}
      backdropClassName="fixed inset-0 z-[105] flex items-end md:items-center justify-center md:p-4 bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full md:max-w-md max-h-[90dvh] flex flex-col bg-white dark:bg-spesa-card border-t md:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl md:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Immagine profilo"
    >
      <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />

      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Camera className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
            Foto Profilo
          </h3>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={onClose}
          aria-label="Chiudi finestra"
          className="min-w-[44px] min-h-[44px] md:min-w-[36px] md:min-h-[36px] -mr-2 md:-mr-1 inline-flex items-center justify-center rounded-xl text-slate-500 hover:text-slate-800 dark:text-stone-400 dark:hover:text-stone-100"
        >
          <X className="w-5 h-5 md:w-4 md:h-4" />
        </button>
      </div>

      <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 overflow-y-auto space-y-5">
        <div className="flex flex-col items-center text-center space-y-2.5">
          <button
            type="button"
            disabled={readOnly || processing || saving}
            onClick={() => fileInputRef.current?.click()}
            className="group relative w-24 h-24 rounded-full overflow-hidden inline-flex items-center justify-center bg-brand-600/14 text-brand-700 dark:bg-brand-400/20 dark:text-brand-200 border-2 border-brand-500/25 dark:border-brand-400/30 shadow-sm active:scale-95 transition-transform disabled:opacity-60"
            aria-label="Scegli immagine profilo"
          >
            {draftUrl ? (
              <img
                src={draftUrl}
                alt={userName}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-2xl font-bold tracking-tight">
                {userInitials}
              </span>
            )}
            <span className="absolute inset-x-0 bottom-0 h-7 bg-slate-950/55 text-white inline-flex items-center justify-center opacity-90 group-hover:opacity-100 transition-opacity">
              {processing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          <div className="min-w-0">
            <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
              {userName}
            </div>
            {userEmail && (
              <div className="text-xs text-slate-500 dark:text-stone-400">
                {userEmail}
              </div>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          className="hidden"
        />

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-xs text-rose-700 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {readOnly ? (
          <div className="px-3.5 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/35 text-xs text-amber-800 dark:text-amber-200 text-center">
            Accedi come proprietario per modificare la foto profilo.
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled={processing || saving}
              onClick={() => fileInputRef.current?.click()}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-spesa-subtle dark:hover:bg-spesa-strong text-slate-900 dark:text-stone-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              {processing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ImagePlus className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              )}
              <span>{draftUrl ? 'Cambia immagine' : 'Scegli immagine'}</span>
            </button>

            {draftUrl && (
              <button
                type="button"
                disabled={processing || saving}
                onClick={() => {
                  triggerHaptic('warning');
                  setDraftUrl(null);
                  setErrorMsg(null);
                }}
                className="w-full min-h-[44px] px-4 rounded-2xl bg-rose-50 hover:bg-rose-100/80 dark:bg-rose-950/35 dark:hover:bg-rose-950/55 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" />
                <span>Rimuovi e torna alle iniziali</span>
              </button>
            )}
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="min-h-[46px] px-4 rounded-2xl border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 text-xs font-semibold"
          >
            Annulla
          </button>
          <button
            type="button"
            disabled={readOnly || saving || processing || !hasChanges}
            onClick={handleConfirmSave}
            className="min-h-[46px] px-4 rounded-2xl bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Check className="w-4 h-4" />
            )}
            <span>Salva</span>
          </button>
        </div>
      </div>
    </SwipeableSheet>
  );
}
