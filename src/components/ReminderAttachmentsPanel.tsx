import React from 'react';
import {
  Download,
  ExternalLink,
  FileText,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Pencil,
  ShieldCheck,
  Star,
  Trash2,
  Unlink,
  Upload,
} from 'lucide-react';
import { HomeDocumentRecord } from '../types/home';
import { formatFileSize, resolveDocumentDisplayFileName } from '../utils/documentVault';
import { triggerHaptic } from '../utils/haptics';

export interface QuietanzaAttachmentMeta {
  attachmentKey?: string;
  fileName: string;
  fileMime?: string;
  fileSize?: number;
  linkedDoc?: HomeDocumentRecord;
}

interface ReminderAttachmentsPanelProps {
  reminderId: string;
  qMeta: QuietanzaAttachmentMeta | null;
  linkedDocs: HomeDocumentRecord[];
  readOnly: boolean;
  isInsuranceRem?: boolean;
  isUploadingQ?: boolean;
  isUploadingAny?: boolean;
  deletingQuietanza?: boolean;
  deletingLinkedDoc?: boolean;
  downloadingAttachmentKey?: string | null;
  layout?: 'desktop' | 'mobile' | 'responsive';
  withMobileLongPressGuard?: boolean;
  emptyPromptLabel?: string;
  onPreviewQuietanza: () => void;
  onDownloadQuietanza?: () => void;
  onReplaceQuietanza?: () => void;
  onUnlinkQuietanza?: () => void;
  onDeleteQuietanza?: () => void;
  onToggleQuietanzaPinned?: () => void;
  onRenameQuietanza?: () => void;
  onPreviewLinkedDoc: (doc: HomeDocumentRecord) => void;
  onDownloadLinkedDoc?: (doc: HomeDocumentRecord) => void;
  onUnlinkLinkedDoc?: (doc: HomeDocumentRecord) => void;
  onDeleteLinkedDoc?: (doc: HomeDocumentRecord) => void;
  onToggleLinkedDocPinned?: (doc: HomeDocumentRecord) => void;
  onRenameLinkedDoc?: (doc: HomeDocumentRecord) => void;
  onAddAttachment?: () => void;
}

function resolveFileFormatLabel(fileName: string, mime?: string): string {
  const cleanMime = (mime || '').toLowerCase();
  if (cleanMime.startsWith('image/')) return 'Foto';
  if (cleanMime === 'application/pdf' || /\.pdf$/i.test(fileName)) return 'PDF';
  if (/\.(jpe?g|png|webp|heic|gif)$/i.test(fileName)) return 'Foto';
  return 'File';
}

interface AttachmentCardViewProps {
  title: string;
  categoryLabel: string;
  fileFormatLabel: string;
  fileSize?: number;
  isImage: boolean;
  isQuietanza?: boolean;
  isPinned?: boolean;
  isDownloading?: boolean;
  isReplacing?: boolean;
  unlinkDisabled?: boolean;
  deleteDisabled?: boolean;
  canDownload: boolean;
  readOnly: boolean;
  layout: 'desktop' | 'mobile' | 'responsive';
  withMobileLongPressGuard: boolean;
  onPreview: () => void;
  onDownload?: () => void;
  onReplace?: () => void;
  onUnlink?: () => void;
  onDelete?: () => void;
  onTogglePinned?: () => void;
  onRename?: () => void;
}

function AttachmentCardView({
  title,
  categoryLabel,
  fileFormatLabel,
  fileSize,
  isImage,
  isQuietanza = false,
  isPinned = false,
  isDownloading = false,
  isReplacing = false,
  unlinkDisabled = false,
  deleteDisabled = false,
  canDownload,
  readOnly,
  layout,
  withMobileLongPressGuard,
  onPreview,
  onDownload,
  onReplace,
  onUnlink,
  onDelete,
  onTogglePinned,
  onRename,
}: AttachmentCardViewProps) {
  const guardProps = withMobileLongPressGuard
    ? {
        'data-no-longpress': 'true',
        onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
      }
    : {};

  const tileColorClass = isQuietanza
    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 ring-1 ring-inset ring-sky-200/80 dark:ring-sky-500/30'
    : isImage
      ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 ring-1 ring-inset ring-indigo-200/80 dark:ring-indigo-500/30'
      : 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-200/80 dark:ring-emerald-500/30';

  const categoryTextClass = isQuietanza
    ? 'font-semibold text-sky-700 dark:text-sky-300'
    : isImage
      ? 'font-semibold text-indigo-700 dark:text-indigo-300'
      : 'font-semibold text-emerald-700 dark:text-emerald-300';

  const iconEl = isQuietanza ? (
    isImage ? <ImageIcon className="w-4 h-4 shrink-0" /> : <ShieldCheck className="w-4 h-4 shrink-0" />
  ) : isImage ? (
    <ImageIcon className="w-4 h-4 shrink-0" />
  ) : (
    <FileText className="w-4 h-4 shrink-0" />
  );

  const showMobileBlock = layout === 'mobile' || layout === 'responsive';
  const showDesktopBlock = layout === 'desktop' || layout === 'responsive';
  const canToggleStar = !readOnly && Boolean(onTogglePinned);
  const canRename = !readOnly && Boolean(onRename);
  const hasSecondaryActions =
    !readOnly &&
    (canToggleStar || canRename || Boolean(onReplace) || Boolean(onUnlink) || Boolean(onDelete));

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 hover:border-slate-300 dark:hover:border-slate-700 transition-colors overflow-hidden shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      {showMobileBlock && (
        <div className={layout === 'responsive' ? 'md:hidden' : undefined}>
          <button
            type="button"
            {...guardProps}
            onClick={(e) => {
              e.stopPropagation();
              if (withMobileLongPressGuard) triggerHaptic('light');
              onPreview();
            }}
            className="w-full px-3 py-2.5 flex items-center gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800/60 transition-colors"
            aria-label={`Apri anteprima ${title}`}
          >
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tileColorClass}`}
            >
              {iconEl}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-start gap-1.5 min-w-0">
                {isPinned && (
                  <Star
                    aria-label="Documento preferito"
                    className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0 mt-0.5"
                  />
                )}
                <div className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 break-words min-w-0">
                  {title}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className={categoryTextClass}>{categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{fileFormatLabel}</span>
                {fileSize ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatFileSize(fileSize)}</span>
                  </>
                ) : null}
                {isPinned && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      Preferito
                    </span>
                  </>
                )}
              </div>
            </div>
            <ExternalLink className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
          </button>

          <div className="px-2 py-1.5 bg-slate-50/90 dark:bg-slate-950/60 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                {...guardProps}
                onClick={(e) => {
                  e.stopPropagation();
                  if (withMobileLongPressGuard) triggerHaptic('light');
                  onPreview();
                }}
                className="min-h-[38px] px-2.5 rounded-xl text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/15 active:scale-95 inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>Apri</span>
              </button>

              {canDownload && onDownload && (
                <button
                  type="button"
                  {...guardProps}
                  disabled={isDownloading}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (withMobileLongPressGuard) triggerHaptic('light');
                    onDownload();
                  }}
                  className="min-h-[38px] px-2.5 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 active:scale-95 inline-flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                >
                  {isDownloading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                  ) : (
                    <Download className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{isDownloading ? 'Scarico...' : 'Scarica'}</span>
                </button>
              )}
            </div>

            {hasSecondaryActions && (
              <div className="flex items-center gap-0.5 shrink-0">
                {canToggleStar && onTogglePinned && (
                  <button
                    type="button"
                    {...guardProps}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (withMobileLongPressGuard) triggerHaptic('light');
                      onTogglePinned();
                    }}
                    aria-pressed={isPinned}
                    aria-label={isPinned ? `Rimuovi ${title} dai preferiti` : `Aggiungi ${title} ai preferiti`}
                    title={isPinned ? 'Rimuovi dai preferiti (Documenti)' : 'Aggiungi ai preferiti (Documenti)'}
                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center active:scale-95 transition-all ${
                      isPinned
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400'
                        : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:text-slate-500 dark:hover:text-amber-400 dark:hover:bg-amber-500/15'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${isPinned ? 'fill-amber-500 dark:fill-amber-400' : ''}`} />
                  </button>
                )}
                {canRename && onRename && (
                  <button
                    type="button"
                    {...guardProps}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (withMobileLongPressGuard) triggerHaptic('light');
                      onRename();
                    }}
                    aria-label={`Modifica titolo ${title}`}
                    title="Modifica titolo allegato"
                    className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:text-slate-400 dark:hover:text-sky-300 dark:hover:bg-sky-500/15 active:scale-95 transition-all"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
                {onReplace && (
                  <button
                    type="button"
                    {...guardProps}
                    disabled={isReplacing}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (withMobileLongPressGuard) triggerHaptic('light');
                      onReplace();
                    }}
                    aria-label={`Sostituisci ${title}`}
                    title="Sostituisci file"
                    className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 active:scale-95 transition-all disabled:opacity-50"
                  >
                    {isReplacing ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                  </button>
                )}
                {onUnlink && (
                  <button
                    type="button"
                    {...guardProps}
                    disabled={unlinkDisabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (withMobileLongPressGuard) triggerHaptic('light');
                      onUnlink();
                    }}
                    aria-label={`Scollega ${title} dal promemoria`}
                    title="Scollega dal promemoria (mantiene il file in Documenti)"
                    className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Unlink className="w-4 h-4" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    {...guardProps}
                    disabled={deleteDisabled}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (withMobileLongPressGuard) triggerHaptic('light');
                      onDelete();
                    }}
                    aria-label={`Elimina ${title}`}
                    title="Elimina allegato"
                    className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {showDesktopBlock && (
        <div
          className={`${
            layout === 'responsive' ? 'hidden md:flex' : 'flex'
          } items-center justify-between gap-3 px-3 py-2.5`}
        >
          <button
            type="button"
            onClick={onPreview}
            title={`Apri: ${title}`}
            className="min-w-0 flex-1 flex items-center gap-3 text-left group"
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-[1.03] ${tileColorClass}`}
            >
              {iconEl}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                {isPinned && (
                  <Star
                    aria-label="Documento preferito"
                    className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0"
                  />
                )}
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                  {title}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span className={categoryTextClass}>{categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{fileFormatLabel}</span>
                {fileSize ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatFileSize(fileSize)}</span>
                  </>
                ) : null}
                {isPinned && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-600 dark:text-amber-400">
                      Preferito
                    </span>
                  </>
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={onPreview}
              title="Apri anteprima"
              aria-label={`Apri ${title}`}
              className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-sky-600 dark:text-sky-300 hover:bg-sky-50 dark:hover:bg-sky-500/15 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
            {canDownload && onDownload && (
              <button
                type="button"
                disabled={isDownloading}
                onClick={onDownload}
                title="Scarica allegato"
                aria-label={`Scarica ${title}`}
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-emerald-600 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 transition-colors disabled:opacity-50"
              >
                {isDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            {hasSecondaryActions && (
              <>
                <span className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5" aria-hidden="true" />
                {canToggleStar && onTogglePinned && (
                  <button
                    type="button"
                    onClick={onTogglePinned}
                    aria-pressed={isPinned}
                    title={isPinned ? 'Rimuovi dai preferiti (Documenti)' : 'Aggiungi ai preferiti (Documenti)'}
                    aria-label={isPinned ? `Rimuovi ${title} dai preferiti` : `Aggiungi ${title} ai preferiti`}
                    className={`w-8 h-8 rounded-xl inline-flex items-center justify-center transition-colors ${
                      isPinned
                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400 hover:bg-amber-100 dark:hover:bg-amber-500/25'
                        : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:text-slate-500 dark:hover:text-amber-400 dark:hover:bg-amber-500/15'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${isPinned ? 'fill-amber-500 dark:fill-amber-400' : ''}`} />
                  </button>
                )}
                {canRename && onRename && (
                  <button
                    type="button"
                    onClick={onRename}
                    title="Modifica titolo allegato"
                    aria-label={`Modifica titolo ${title}`}
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:text-slate-500 dark:hover:text-sky-300 dark:hover:bg-sky-500/15 transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                {onReplace && (
                  <button
                    type="button"
                    disabled={isReplacing}
                    onClick={onReplace}
                    title="Sostituisci file"
                    aria-label={`Sostituisci ${title}`}
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-indigo-600 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 transition-colors disabled:opacity-50"
                  >
                    {isReplacing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
                {onUnlink && (
                  <button
                    type="button"
                    disabled={unlinkDisabled}
                    onClick={onUnlink}
                    title="Scollega dal promemoria (mantiene il file in Documenti)"
                    aria-label={`Scollega ${title}`}
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-amber-600 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15 transition-colors disabled:opacity-50"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDelete && (
                  <button
                    type="button"
                    disabled={deleteDisabled}
                    onClick={onDelete}
                    title="Rimuovi allegato"
                    aria-label={`Rimuovi ${title}`}
                    className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function PendingAttachmentCard({
  file,
  onRemove,
}: {
  file: File;
  onRemove: () => void;
}) {
  const isImage = file.type.startsWith('image/');
  const formatLabel = resolveFileFormatLabel(file.name, file.type);

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 px-3 py-2.5 flex items-center justify-between gap-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div className="min-w-0 flex-1 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-1 ring-inset ring-amber-200/80 dark:ring-amber-500/30 flex items-center justify-center shrink-0">
          {isImage ? <ImageIcon className="w-4 h-4" /> : <Upload className="w-4 h-4" />}
        </div>
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            {file.name}
          </div>
          <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-amber-700 dark:text-amber-300">In coda</span>
            <span aria-hidden="true">·</span>
            <span>{formatLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{formatFileSize(file.size)}</span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onRemove}
        aria-label={`Rimuovi ${file.name}`}
        title="Rimuovi dalla coda"
        className="w-9 h-9 md:w-8 md:h-8 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-colors shrink-0"
      >
        <Trash2 className="w-4 h-4 md:w-3.5 md:h-3.5" />
      </button>
    </div>
  );
}

export function ReminderAttachmentsPanel({
  reminderId,
  qMeta,
  linkedDocs,
  readOnly,
  isInsuranceRem = false,
  isUploadingQ = false,
  isUploadingAny = false,
  deletingQuietanza = false,
  deletingLinkedDoc = false,
  downloadingAttachmentKey = null,
  layout = 'desktop',
  withMobileLongPressGuard = false,
  emptyPromptLabel,
  onPreviewQuietanza,
  onDownloadQuietanza,
  onReplaceQuietanza,
  onUnlinkQuietanza,
  onDeleteQuietanza,
  onToggleQuietanzaPinned,
  onRenameQuietanza,
  onPreviewLinkedDoc,
  onDownloadLinkedDoc,
  onUnlinkLinkedDoc,
  onDeleteLinkedDoc,
  onToggleLinkedDocPinned,
  onRenameLinkedDoc,
  onAddAttachment,
}: ReminderAttachmentsPanelProps) {
  const orderedLinkedDocs = React.useMemo(() => {
    if (linkedDocs.length <= 1) return linkedDocs;
    return [...linkedDocs].sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  }, [linkedDocs]);

  const totalCount = (qMeta ? 1 : 0) + orderedLinkedDocs.length;

  if (totalCount === 0) {
    if (!readOnly && onAddAttachment) {
      return (
        <button
          type="button"
          data-no-longpress={withMobileLongPressGuard ? 'true' : undefined}
          onPointerDown={
            withMobileLongPressGuard ? (e) => e.stopPropagation() : undefined
          }
          disabled={isUploadingAny}
          onClick={(e) => {
            e.stopPropagation();
            if (withMobileLongPressGuard) triggerHaptic('light');
            onAddAttachment();
          }}
          className="w-full rounded-2xl border border-dashed border-slate-300/90 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 hover:border-sky-300 dark:hover:border-sky-500/45 hover:bg-sky-50/50 dark:hover:bg-sky-500/10 px-3.5 py-3 flex items-center justify-between gap-3 text-left transition-colors disabled:opacity-50"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
              {isUploadingAny ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Paperclip className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                {emptyPromptLabel ||
                  (isInsuranceRem
                    ? 'Allega la quietanza (PDF o foto)'
                    : 'Nessun file allegato')}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isUploadingAny
                  ? 'Caricamento e cifratura in corso...'
                  : 'Tocca qui per aggiungere un PDF o una foto'}
              </div>
            </div>
          </div>
          <Upload className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
        </button>
      );
    }

    return (
      <div className="rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 px-3.5 py-2.5 text-[11px] text-slate-500 dark:text-slate-400">
        Nessun file allegato.
      </div>
    );
  }

  return (
    <div
      className={
        layout === 'desktop'
          ? 'grid grid-cols-1 xl:grid-cols-2 gap-2'
          : 'space-y-2'
      }
    >
      {qMeta && (
        <AttachmentCardView
          key={`q-${reminderId}`}
          title={qMeta.fileName}
          categoryLabel="Quietanza"
          fileFormatLabel={resolveFileFormatLabel(qMeta.fileName, qMeta.fileMime)}
          fileSize={qMeta.fileSize}
          isImage={Boolean(qMeta.fileMime?.startsWith('image/'))}
          isQuietanza
          isPinned={Boolean(qMeta.linkedDoc?.pinned)}
          isDownloading={downloadingAttachmentKey === `quietanza-${reminderId}`}
          isReplacing={isUploadingQ}
          unlinkDisabled={isUploadingQ || deletingQuietanza}
          deleteDisabled={isUploadingQ}
          canDownload={Boolean(qMeta.attachmentKey && onDownloadQuietanza)}
          readOnly={readOnly}
          layout={layout}
          withMobileLongPressGuard={withMobileLongPressGuard}
          onPreview={onPreviewQuietanza}
          onDownload={onDownloadQuietanza}
          onReplace={onReplaceQuietanza}
          onUnlink={onUnlinkQuietanza}
          onDelete={onDeleteQuietanza}
          onTogglePinned={
            qMeta.linkedDoc && onToggleQuietanzaPinned
              ? onToggleQuietanzaPinned
              : undefined
          }
          onRename={onRenameQuietanza}
        />
      )}

      {orderedLinkedDocs.map((doc) => {
        const docDisplayName = resolveDocumentDisplayFileName(doc.title, doc.fileName);
        return (
          <AttachmentCardView
            key={doc.id}
            title={docDisplayName}
            categoryLabel={doc.category || 'Documento'}
            fileFormatLabel={resolveFileFormatLabel(docDisplayName, doc.fileMime)}
            fileSize={doc.fileSize}
            isImage={Boolean(doc.fileMime?.startsWith('image/'))}
            isPinned={Boolean(doc.pinned)}
            isDownloading={downloadingAttachmentKey === doc.id}
            unlinkDisabled={deletingLinkedDoc}
            canDownload={Boolean(doc.attachmentKey && onDownloadLinkedDoc)}
            readOnly={readOnly}
            layout={layout}
            withMobileLongPressGuard={withMobileLongPressGuard}
            onPreview={() => onPreviewLinkedDoc(doc)}
            onDownload={onDownloadLinkedDoc ? () => onDownloadLinkedDoc(doc) : undefined}
            onUnlink={onUnlinkLinkedDoc ? () => onUnlinkLinkedDoc(doc) : undefined}
            onDelete={onDeleteLinkedDoc ? () => onDeleteLinkedDoc(doc) : undefined}
            onTogglePinned={
              onToggleLinkedDocPinned ? () => onToggleLinkedDocPinned(doc) : undefined
            }
            onRename={onRenameLinkedDoc ? () => onRenameLinkedDoc(doc) : undefined}
          />
        );
      })}
    </div>
  );
}
