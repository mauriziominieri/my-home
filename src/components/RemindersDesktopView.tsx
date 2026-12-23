import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  BatteryCharging,
  Bell,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  LayoutGrid,
  Link2,
  List,
  Mail,
  MessageCircle,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { HomeDocumentRecord, HomeReminderRecord } from '../types/home';
import { resolveDocumentDisplayFileName } from '../utils/documentVault';
import {
  formatIsoToItDate,
  formatReminderLinkDisplay,
  formatReminderProgressPct,
  formatReminderRepeatStepShort,
  isCarBatteryReminder,
  normalizeReminderDateIso,
  ReminderKind,
  ReminderLifecycleInfo,
  resolveReminderLeadNotice,
} from '../utils/remindersStore';
import { triggerHaptic } from '../utils/haptics';
import { QuietanzaAttachmentMeta, ReminderAttachmentsPanel } from './ReminderAttachmentsPanel';

export type ReminderActionAnimDir = 'done' | 'renew' | 'reopen';
export type ReminderActionAnim = { dir: ReminderActionAnimDir; seq: number };

const DONE_SPARK_ANGLES = [0, 60, 120, 180, 240, 300];
const REOPEN_SPARK_ANGLES = [35, 145, 215, 325];

export type ReminderFilterMode = 'all' | 'recurring' | 'once';
export type ReminderSortMode =
  | 'pct_desc'
  | 'pct_asc'
  | 'due_asc'
  | 'due_desc'
  | 'title_asc'
  | 'title_desc';
export type ReminderViewMode = 'grid' | 'list';

export interface ResolvedReminderEntry {
  key: string;
  reminder: HomeReminderRecord;
  kind: ReminderKind;
  isVirtual: boolean;
  slotKey?: string;
  linkedDocs: HomeDocumentRecord[];
  qMeta: QuietanzaAttachmentMeta | null;
  lifecycle: ReminderLifecycleInfo;
}

export interface ReminderVisualMeta {
  Icon: React.ComponentType<{ className?: string }>;
  iconBoxClass: string;
  cornerClass: string;
}

interface RemindersDesktopViewProps {
  recurringEntries: ResolvedReminderEntry[];
  onceEntries: ResolvedReminderEntry[];
  otherEntries: ResolvedReminderEntry[];
  visibleRecurring: ResolvedReminderEntry[];
  visibleOnce: ResolvedReminderEntry[];
  visibleOthers: ResolvedReminderEntry[];
  filterMode: ReminderFilterMode;
  onChangeFilterMode: (next: ReminderFilterMode) => void;
  sortMode: ReminderSortMode;
  onChangeSortMode: (next: ReminderSortMode) => void;
  viewMode: ReminderViewMode;
  onChangeViewMode: (next: ReminderViewMode) => void;
  savingViewMode: boolean;
  onlyUrgent: boolean;
  onToggleOnlyUrgent: () => void;
  hideCompleted: boolean;
  onToggleHideCompleted: () => void;
  onlyWithAttachments: boolean;
  onToggleOnlyWithAttachments: () => void;
  showRecurring: boolean;
  onToggleShowRecurring: () => void;
  showOnce: boolean;
  onToggleShowOnce: () => void;
  showOtherSaved: boolean;
  onToggleShowOtherSaved: () => void;
  searchQuery: string;
  onChangeSearchQuery: (next: string) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  readOnly: boolean;
  busyId: string | null;
  uploadingId: string | null;
  deletingDocBusy: boolean;
  downloadingKey: string | null;
  openAttachmentsMap: Record<string, boolean>;
  onToggleAttachments: (key: string) => void;
  notice: { tone: 'ok' | 'err' | 'info'; text: string } | null;
  onDismissNotice: () => void;
  notifyEmail?: string;
  notifyWhatsapp?: string;
  onOpenNotificationsModal: () => void;
  onOpenCreate: (defaultKind?: ReminderKind, initialTitle?: string) => void;
  onQuickAddSingle?: (rawTitle: string) => void;
  addingFromSearch?: boolean;
  quickAddDueDateLabel?: string;
  onOpenEdit: (entry: ResolvedReminderEntry) => void;
  onRequestDelete: (entry: ResolvedReminderEntry) => void;
  onRenewRecurring: (entry: ResolvedReminderEntry) => void;
  onToggleOnce: (entry: ResolvedReminderEntry) => void;
  actionAnimMap?: Record<string, ReminderActionAnim>;
  onTriggerActionAnim?: (key: string, dir: ReminderActionAnimDir) => void;
  highlightedReminderKey?: string | null;
  onTriggerUpload: (entry: ResolvedReminderEntry) => void;
  canUploadLinkedDocument: boolean;
  onPreviewQuietanza: (reminder: HomeReminderRecord, qMeta: QuietanzaAttachmentMeta) => void;
  onDownloadQuietanza: (reminder: HomeReminderRecord, qMeta: QuietanzaAttachmentMeta) => void;
  onPreviewDoc: (reminder: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onDownloadDoc: (doc: HomeDocumentRecord) => void;
  onUnlinkDoc?: (reminder: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onDeleteDoc?: (reminder: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onToggleDocPinned?: (doc: HomeDocumentRecord) => void;
  onRenameDoc?: (doc: HomeDocumentRecord, nextTitle: string) => void;
  onOpenCar?: () => void;
  onOpenDocuments?: () => void;
  resolveEntryVisual: (entry: ResolvedReminderEntry) => ReminderVisualMeta;
  formatRepeatLabel: (
    r: Pick<HomeReminderRecord, 'durationYears' | 'durationMonths' | 'durationDays'>
  ) => string;
  formatDueRelative: (
    lifecycle: ReminderLifecycleInfo,
    completed: boolean,
    kind: ReminderKind
  ) => string;
  isEntryUrgentOrSoon: (entry: ResolvedReminderEntry) => boolean;
}

export function RemindersDesktopView({
  recurringEntries,
  onceEntries,
  otherEntries,
  visibleRecurring,
  visibleOnce,
  visibleOthers,
  filterMode,
  onChangeFilterMode,
  sortMode,
  onChangeSortMode,
  viewMode,
  onChangeViewMode,
  savingViewMode,
  onlyUrgent,
  onToggleOnlyUrgent,
  hideCompleted,
  onToggleHideCompleted,
  onlyWithAttachments,
  onToggleOnlyWithAttachments,
  showRecurring,
  onToggleShowRecurring,
  showOnce,
  onToggleShowOnce,
  showOtherSaved,
  onToggleShowOtherSaved,
  searchQuery,
  onChangeSearchQuery,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  busyId,
  uploadingId,
  deletingDocBusy,
  downloadingKey,
  openAttachmentsMap,
  onToggleAttachments,
  notice,
  onDismissNotice,
  notifyEmail,
  notifyWhatsapp,
  onOpenNotificationsModal,
  onOpenCreate,
  onQuickAddSingle,
  addingFromSearch = false,
  quickAddDueDateLabel,
  onOpenEdit,
  onRequestDelete,
  onRenewRecurring,
  onToggleOnce,
  actionAnimMap = {},
  onTriggerActionAnim,
  highlightedReminderKey = null,
  onTriggerUpload,
  canUploadLinkedDocument,
  onPreviewQuietanza,
  onDownloadQuietanza,
  onPreviewDoc,
  onDownloadDoc,
  onUnlinkDoc,
  onDeleteDoc,
  onToggleDocPinned,
  onRenameDoc,
  onOpenCar,
  onOpenDocuments,
  resolveEntryVisual,
  formatRepeatLabel,
  formatDueRelative,
  isEntryUrgentOrSoon,
}: RemindersDesktopViewProps) {
  const allCore = [...recurringEntries, ...onceEntries];
  const activeCount = allCore.filter((e) => !e.reminder.completed).length;
  const activeRecurringCount = recurringEntries.filter((e) => !e.reminder.completed).length;
  const activeOnceCount = onceEntries.filter((e) => !e.reminder.completed).length;
  const urgentCount = allCore.filter(isEntryUrgentOrSoon).length;
  const overdueCount = allCore.filter((e) => !e.reminder.completed && e.lifecycle.isOverdue).length;
  const totalDocsCount = allCore.reduce(
    (sum, e) => sum + e.linkedDocs.length + (e.qMeta ? 1 : 0),
    0
  );
  const withAttachmentsCount = allCore.filter(
    (e) => e.linkedDocs.length > 0 || Boolean(e.qMeta) || (e.reminder.links?.length || 0) > 0
  ).length;
  const nextRecurring = [...recurringEntries]
    .filter((e) => !e.reminder.completed)
    .sort((a, b) => a.lifecycle.remainingDays - b.lifecycle.remainingDays)[0];
  const nextRecurringDue = nextRecurring
    ? normalizeReminderDateIso(nextRecurring.lifecycle.dueDateIso)
    : '';
  const hasNotifyChannel = Boolean((notifyEmail || '').trim() || (notifyWhatsapp || '').trim());

  const renderDesktopAttachmentsPanel = (entry: ResolvedReminderEntry) => {
    const r = entry.reminder;
    return (
      <ReminderAttachmentsPanel
        reminderId={r.id}
        qMeta={entry.qMeta}
        linkedDocs={entry.linkedDocs}
        readOnly={readOnly}
        isUploadingAny={uploadingId === r.id}
        deletingLinkedDoc={deletingDocBusy}
        downloadingAttachmentKey={downloadingKey}
        layout="desktop"
        onPreviewQuietanza={() => {
          if (entry.qMeta) onPreviewQuietanza(r, entry.qMeta);
        }}
        onDownloadQuietanza={() => {
          if (entry.qMeta) onDownloadQuietanza(r, entry.qMeta);
        }}
        onPreviewLinkedDoc={(doc) => onPreviewDoc(r, doc)}
        onDownloadLinkedDoc={(doc) => onDownloadDoc(doc)}
        onUnlinkLinkedDoc={onUnlinkDoc ? (doc) => onUnlinkDoc(r, doc) : undefined}
        onDeleteLinkedDoc={onDeleteDoc ? (doc) => onDeleteDoc(r, doc) : undefined}
        onToggleLinkedDocPinned={onToggleDocPinned ? (doc) => onToggleDocPinned(doc) : undefined}
        onRenameLinkedDoc={
          onRenameDoc
            ? (doc) =>
                onRenameDoc(doc, resolveDocumentDisplayFileName(doc.title, doc.fileName, ''))
            : undefined
        }
        onAddAttachment={
          canUploadLinkedDocument && !readOnly && !entry.isVirtual
            ? () => onTriggerUpload(entry)
            : undefined
        }
      />
    );
  };

  const renderDesktopCard = (entry: ResolvedReminderEntry) => {
    const r = entry.reminder;
    const isRec = entry.kind === 'recurring';
    const isBattery = entry.slotKey === 'batteria_auto' || isCarBatteryReminder(r);
    const pct = formatReminderProgressPct(entry.lifecycle, r.completed);
    const stepShort = formatReminderRepeatStepShort({
      durationYears: r.durationYears,
      durationMonths: r.durationMonths,
      durationDays: r.durationDays,
      postponeMonths: r.postponeMonths,
      repeatDaily: r.repeatDaily,
    });
    const actionLabel = r.completed
      ? 'Riapri'
      : isRec
        ? stepShort
          ? `Rinnova +${stepShort}`
          : 'Rinnova'
        : 'Segna fatto';
    const totalAttachments = entry.linkedDocs.length + (entry.qMeta ? 1 : 0);
    const links = r.links || [];
    const attachmentsOpen = Boolean(openAttachmentsMap[entry.key]);
    const isUrgent = !r.completed && (entry.lifecycle.isOverdue || pct >= 95);
    const isWarning = !r.completed && !isUrgent && pct >= 70;
    const isBusy = busyId === entry.key;

    const { iconBoxClass, cornerClass } = resolveEntryVisual(entry);
    const leadMeta = resolveReminderLeadNotice(r);
    const leadBadgeToneClass =
      r.completed || !leadMeta.enabled
        ? 'bg-slate-100/90 dark:bg-spesa-subtle border-slate-200/90 dark:border-spesa-border text-slate-400 dark:text-stone-400'
        : iconBoxClass;
    const cornerLabel = r.completed
      ? 'Completato'
      : isRec
        ? stepShort || 'Ciclo'
        : 'Singolo';

    const cardSurfaceClass = r.completed
      ? 'border-emerald-300/65 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/25 opacity-85'
      : isUrgent
        ? 'border-rose-300/90 dark:border-rose-500/45 bg-gradient-to-b from-rose-50/70 via-white to-white dark:from-rose-950/35 dark:via-spesa-card/95 dark:to-spesa-card/95'
        : isWarning
          ? 'border-amber-300/90 dark:border-amber-500/45 bg-gradient-to-b from-amber-50/70 via-white to-white dark:from-amber-950/30 dark:via-spesa-card/95 dark:to-spesa-card/95'
          : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95';

    const barGradient = r.completed
      ? 'bg-slate-400 dark:bg-stone-500'
      : isUrgent
        ? 'bg-gradient-to-r from-rose-500 to-rose-400'
        : isWarning
          ? 'bg-gradient-to-r from-amber-500 to-amber-400'
          : 'bg-gradient-to-r from-emerald-500 to-teal-400';

    const pctTextColor = r.completed
      ? 'text-slate-500 dark:text-stone-400'
      : isUrgent
        ? 'text-rose-600 dark:text-rose-400'
        : isWarning
          ? 'text-amber-700 dark:text-amber-300'
          : 'text-emerald-700 dark:text-emerald-300';

    const showDueDate = normalizeReminderDateIso(entry.lifecycle.dueDateIso);
    const relativeText = formatDueRelative(entry.lifecycle, r.completed, entry.kind);
    const batteryCap = typeof r.capacityPct === 'number' ? Math.round(r.capacityPct) : null;
    const batteryDate = normalizeReminderDateIso(r.capacityCheckedDate);

    const actionAnim = actionAnimMap[entry.key];
    const isCelebrateAnim = actionAnim?.dir === 'done' || actionAnim?.dir === 'renew';
    const isReopenAnim = actionAnim?.dir === 'reopen';
    const ringToneClass =
      actionAnim?.dir === 'renew'
        ? 'border-emerald-400'
        : actionAnim?.dir === 'done'
          ? 'border-sky-400'
          : 'border-amber-400';
    const sparkToneClass =
      actionAnim?.dir === 'renew'
        ? 'from-emerald-400 to-teal-300'
        : actionAnim?.dir === 'done'
          ? 'from-sky-400 to-cyan-300'
          : 'from-amber-400 to-yellow-300';

    const isFocused = highlightedReminderKey === entry.key;

    return (
      <article
        key={entry.key}
        data-reminder-key={entry.key}
        className={`relative flex flex-col rounded-2xl border overflow-hidden transition-all duration-200 hover:shadow-[0_10px_28px_-8px_rgba(15,23,42,0.14)] dark:hover:shadow-[0_12px_30px_-8px_rgba(0,0,0,0.62)] shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)] ${cardSurfaceClass} ${
          isFocused
            ? 'ring-2 ring-brand-500 dark:ring-brand-400 border-brand-500/95 dark:border-brand-400/90 animate-reminder-focus-pulse'
            : ''
        } ${
          isCelebrateAnim
            ? 'animate-valigia-row-pack-flash'
            : isReopenAnim
              ? 'animate-valigia-row-unpack-flash'
              : ''
        }`}
      >
        <div className="flex items-start justify-between gap-2 pr-4">
          <span
            className={`pointer-events-none self-start px-2.5 py-1 rounded-br-xl border-b border-r text-[10px] font-bold uppercase tracking-wider leading-none ${
              isUrgent
                ? 'bg-gradient-to-br from-rose-500 to-rose-600 text-white border-rose-600/35'
                : isWarning
                  ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-600/35'
                  : r.completed
                    ? 'bg-emerald-600/90 dark:bg-emerald-500/85 text-white dark:text-stone-950 border-emerald-600/30'
                    : cornerClass
            }`}
          >
            {cornerLabel}
          </span>

          <div className="flex items-center gap-1 pt-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenEdit(entry);
              }}
              aria-label={`Modifica ${r.title}`}
              title="Modifica"
              className="w-8 h-8 rounded-lg border border-slate-200/90 dark:border-spesa-border-strong bg-white/80 dark:bg-spesa-subtle/75 text-slate-500 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center transition-colors cursor-pointer"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            {!entry.isVirtual && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onRequestDelete(entry);
                }}
                aria-label={`Elimina ${r.title}`}
                title="Elimina"
                className="w-8 h-8 rounded-lg border border-rose-200/75 dark:border-rose-500/30 bg-rose-50/75 dark:bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col flex-1 px-4 pt-2 pb-4 gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-xl border inline-flex flex-col items-center justify-center gap-0.5 shrink-0 ${leadBadgeToneClass}`}
              title={leadMeta.title}
              aria-label={leadMeta.title}
            >
              <span
                className={`font-mono tabular-nums font-bold tracking-tight leading-none ${
                  leadMeta.shortLabel.length >= 5 ? 'text-[10px]' : 'text-[12px]'
                }`}
              >
                {leadMeta.shortLabel}
              </span>
              <span className="text-[8px] font-semibold uppercase tracking-wide opacity-80 leading-none">
                {leadMeta.subLabel}
              </span>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <h3
                className={`text-[15px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-snug ${
                  r.completed ? 'line-through opacity-75' : ''
                }`}
              >
                {r.title}
                {entry.isVirtual && (
                  <span className="ml-1.5 text-[11px] font-medium text-slate-400 dark:text-stone-500">
                    bozza
                  </span>
                )}
              </h3>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-slate-500 dark:text-stone-400 font-medium">
                {showDueDate && (
                  <span className="font-mono tabular-nums text-slate-700 dark:text-stone-200 font-semibold">
                    {formatIsoToItDate(showDueDate)}
                  </span>
                )}
                {!isRec && r.dueTime && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{r.dueTime}</span>
                  </>
                )}
                {r.notifyEnabled !== false && r.notifyEmail && (
                  <span
                    className="w-[18px] h-[18px] rounded-md bg-sky-50/95 dark:bg-sky-500/15 border border-sky-200/85 dark:border-sky-500/35 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0"
                    title="Notifica Email attiva"
                    aria-label="Notifica Email attiva"
                  >
                    <Mail className="w-2.5 h-2.5" />
                  </span>
                )}
                {r.notifyEnabled !== false && r.notifyWhatsapp && (
                  <span
                    className="w-[18px] h-[18px] rounded-md bg-emerald-50/95 dark:bg-emerald-500/15 border border-emerald-200/85 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0"
                    title="Notifica WhatsApp attiva"
                    aria-label="Notifica WhatsApp attiva"
                  >
                    <MessageCircle className="w-2.5 h-2.5" />
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span
                  className={
                    isUrgent
                      ? 'text-rose-600 dark:text-rose-400 font-bold'
                      : isWarning
                        ? 'text-amber-700 dark:text-amber-300 font-semibold'
                        : ''
                  }
                >
                  {relativeText}
                </span>
              </div>
              {isRec && (
                <div className="text-[11.5px] text-slate-500 dark:text-stone-400 inline-flex items-center gap-1">
                  <Repeat className="w-3 h-3 opacity-75 shrink-0" />
                  <span>{formatRepeatLabel(r)}</span>
                </div>
              )}
            </div>
          </div>

          {isBattery && batteryCap !== null && (
            <div className="rounded-xl border border-amber-300/65 dark:border-amber-500/30 bg-amber-50/75 dark:bg-amber-950/30 px-3 py-2 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                  <BatteryCharging className="w-3.5 h-3.5 shrink-0" />
                  Capacità residua
                </span>
                <span className="font-mono tabular-nums font-bold text-amber-900 dark:text-amber-200">
                  {batteryCap}%
                  {batteryDate && (
                    <span className="font-normal text-amber-800/80 dark:text-amber-300/80 ml-1.5">
                      · {formatIsoToItDate(batteryDate)}
                    </span>
                  )}
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-amber-200/70 dark:bg-amber-900/60 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    batteryCap <= 40
                      ? 'bg-gradient-to-r from-rose-500 to-amber-500'
                      : batteryCap <= 70
                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                        : 'bg-gradient-to-r from-emerald-500 to-teal-400'
                  }`}
                  style={{ width: `${Math.max(4, Math.min(100, batteryCap))}%` }}
                />
              </div>
            </div>
          )}

          {r.notes && (
            <p className="text-[12.5px] text-slate-600 dark:text-stone-300 leading-relaxed whitespace-pre-line line-clamp-3">
              {r.notes}
            </p>
          )}

          {(totalAttachments > 0 ||
            links.length > 0 ||
            (!entry.isVirtual && canUploadLinkedDocument && !readOnly && entry.slotKey === 'mutuo_casa')) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {totalAttachments > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onToggleAttachments(entry.key);
                  }}
                  className="h-8 px-2.5 rounded-lg border border-slate-200/95 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle/75 hover:bg-slate-100 dark:hover:bg-spesa-control text-[12px] font-semibold text-slate-700 dark:text-stone-100 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Paperclip className="w-3.5 h-3.5 text-slate-500 dark:text-stone-300" />
                  <span className="tabular-nums">Allegati ({totalAttachments})</span>
                  {attachmentsOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
              )}

              {totalAttachments === 0 &&
                !entry.isVirtual &&
                canUploadLinkedDocument &&
                !readOnly &&
                entry.slotKey === 'mutuo_casa' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onTriggerUpload(entry);
                    }}
                    className="h-8 px-2.5 rounded-lg border border-dashed border-slate-300 dark:border-spesa-border-focus bg-slate-50/70 dark:bg-spesa-subtle/40 text-[12px] font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Allega file
                  </button>
                )}

              {links.map((link, idx) => {
                const display = formatReminderLinkDisplay(link);
                return (
                  <a
                    key={`${link.url}-${idx}`}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={link.url}
                    className="h-8 px-2.5 rounded-lg border border-sky-200/90 dark:border-sky-500/35 bg-sky-50/85 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-[12px] font-semibold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1 transition-colors"
                  >
                    <Link2 className="w-3 h-3 shrink-0" />
                    <span className="truncate max-w-[140px]">{display.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                  </a>
                );
              })}
            </div>
          )}

          <div className="mt-auto space-y-2.5 pt-1">
            <div className="flex items-center gap-2.5">
              <div className="h-2 flex-1 rounded-full bg-slate-200/85 dark:bg-spesa-subtle overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barGradient}`}
                  style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct))}%` }}
                />
              </div>
              <span
                className={`font-mono tabular-nums text-[12px] font-bold w-10 text-right leading-none ${pctTextColor}`}
              >
                {pct}%
              </span>
            </div>

            <div className="relative">
              {actionAnim && isCelebrateAnim && (
                <span
                  key={`dk-ring-c-${actionAnim.seq}`}
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-0 rounded-xl border-2 animate-valigia-pack-ring ${ringToneClass}`}
                />
              )}
              {actionAnim && isReopenAnim && (
                <span
                  key={`dk-ring-r-${actionAnim.seq}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl border-2 border-amber-400 animate-valigia-unpack-ring"
                />
              )}
              <button
                key={actionAnim ? `dk-btn-${actionAnim.seq}` : 'dk-btn-static'}
                type="button"
                disabled={isBusy}
                onClick={() => {
                  triggerHaptic('medium');
                  if (!readOnly && onTriggerActionAnim) {
                    onTriggerActionAnim(
                      entry.key,
                      !r.completed && isRec ? 'renew' : r.completed ? 'reopen' : 'done'
                    );
                  }
                  if (!r.completed && isRec) onRenewRecurring(entry);
                  else onToggleOnce(entry);
                }}
                className={`relative z-10 w-full h-9 px-3.5 rounded-xl text-[12.5px] font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 active:scale-[0.94] transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                  isCelebrateAnim
                    ? 'animate-valigia-pack-pop'
                    : isReopenAnim
                      ? 'animate-valigia-unpack-wobble'
                      : ''
                } ${
                  r.completed
                    ? 'border border-slate-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-control'
                    : isRec
                      ? isUrgent
                        ? 'bg-gradient-to-br from-rose-600 to-rose-500 text-white shadow-[0_3px_10px_-2px_rgba(225,29,72,0.42)] hover:brightness-105'
                        : isWarning
                          ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-[0_3px_10px_-2px_rgba(217,119,6,0.42)] hover:brightness-105'
                          : 'bg-gradient-to-br from-emerald-600 to-emerald-500 text-white dark:from-emerald-500 dark:to-emerald-400 dark:text-stone-950 shadow-[0_3px_10px_-2px_rgba(16,185,129,0.38)] hover:brightness-105'
                      : 'bg-gradient-to-br from-sky-600 to-sky-500 text-white dark:from-sky-500 dark:to-sky-400 dark:text-stone-950 shadow-[0_3px_10px_-2px_rgba(14,165,233,0.38)] hover:brightness-105'
                }`}
              >
                <span className="relative inline-flex items-center justify-center shrink-0">
                  {actionAnim &&
                    isCelebrateAnim &&
                    DONE_SPARK_ANGLES.map((angle) => (
                      <span
                        key={`dk-sp-c-${actionAnim.seq}-${angle}`}
                        aria-hidden="true"
                        style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                        className={`pointer-events-none absolute left-1/2 top-1/2 -ml-[2px] -mt-[4px] w-[4px] h-[8px] rounded-full bg-gradient-to-t animate-valigia-spark-burst ${sparkToneClass}`}
                      />
                    ))}
                  {actionAnim &&
                    isReopenAnim &&
                    REOPEN_SPARK_ANGLES.map((angle) => (
                      <span
                        key={`dk-sp-r-${actionAnim.seq}-${angle}`}
                        aria-hidden="true"
                        style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                        className="pointer-events-none absolute left-1/2 top-1/2 -ml-[2.5px] -mt-[2.5px] w-[5px] h-[5px] rounded-full bg-amber-400 animate-valigia-spark-burst"
                      />
                    ))}
                  {r.completed ? (
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  ) : isRec ? (
                    <RefreshCw
                      className={`w-3.5 h-3.5 shrink-0 stroke-[2.3] ${isBusy ? 'animate-spin' : ''}`}
                    />
                  ) : (
                    <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                  )}
                </span>
                <span>{actionLabel}</span>
              </button>
            </div>
          </div>

          {attachmentsOpen && totalAttachments > 0 && (
            <div className="pt-3 border-t border-slate-200/75 dark:border-spesa-border/80">
              {renderDesktopAttachmentsPanel(entry)}
            </div>
          )}
        </div>
      </article>
    );
  };

  const renderDesktopTable = (entries: ResolvedReminderEntry[], sectionIsRecurring: boolean) => (
    <div className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 overflow-hidden shadow-[0_2px_10px_-3px_rgba(15,23,42,0.06)]">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              <th className="py-2.5 pl-4 pr-3">Promemoria</th>
              <th className="py-2.5 px-3 whitespace-nowrap">
                {sectionIsRecurring ? 'Cadenza' : 'Tipo'}
              </th>
              <th className="py-2.5 px-3 whitespace-nowrap">Scadenza</th>
              <th className="py-2.5 px-3 w-44 whitespace-nowrap">Avanzamento</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Allegati &amp; link</th>
              <th className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/75 dark:divide-spesa-border/75">
            {entries.map((entry) => {
              const r = entry.reminder;
              const isRec = entry.kind === 'recurring';
              const isBattery = entry.slotKey === 'batteria_auto' || isCarBatteryReminder(r);
              const pct = formatReminderProgressPct(entry.lifecycle, r.completed);
              const stepShort = formatReminderRepeatStepShort({
                durationYears: r.durationYears,
                durationMonths: r.durationMonths,
                durationDays: r.durationDays,
                postponeMonths: r.postponeMonths,
                repeatDaily: r.repeatDaily,
              });
              const actionLabel = r.completed
                ? 'Riapri'
                : isRec
                  ? stepShort
                    ? `Rinnova +${stepShort}`
                    : 'Rinnova'
                  : 'Fatto';
              const totalAttachments = entry.linkedDocs.length + (entry.qMeta ? 1 : 0);
              const links = r.links || [];
              const attachmentsOpen = Boolean(openAttachmentsMap[entry.key]);
              const isUrgent = !r.completed && (entry.lifecycle.isOverdue || pct >= 95);
              const isWarning = !r.completed && !isUrgent && pct >= 70;
              const isBusy = busyId === entry.key;
              const showDueDate = normalizeReminderDateIso(entry.lifecycle.dueDateIso);
              const relativeText = formatDueRelative(entry.lifecycle, r.completed, entry.kind);
              const batteryCap = typeof r.capacityPct === 'number' ? Math.round(r.capacityPct) : null;
              const { iconBoxClass } = resolveEntryVisual(entry);
              const leadMeta = resolveReminderLeadNotice(r);
              const leadBadgeToneClass =
                r.completed || !leadMeta.enabled
                  ? 'bg-slate-100/90 dark:bg-spesa-subtle border-slate-200/90 dark:border-spesa-border text-slate-400 dark:text-stone-400'
                  : iconBoxClass;

              const barGradient = r.completed
                ? 'bg-slate-400 dark:bg-stone-500'
                : isUrgent
                  ? 'bg-gradient-to-r from-rose-500 to-rose-400'
                  : isWarning
                    ? 'bg-gradient-to-r from-amber-500 to-amber-400'
                    : 'bg-gradient-to-r from-emerald-500 to-teal-400';

              const pctTextColor = r.completed
                ? 'text-slate-500 dark:text-stone-400'
                : isUrgent
                  ? 'text-rose-600 dark:text-rose-400'
                  : isWarning
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300';

              const actionAnim = actionAnimMap[entry.key];
              const isCelebrateAnim = actionAnim?.dir === 'done' || actionAnim?.dir === 'renew';
              const isReopenAnim = actionAnim?.dir === 'reopen';
              const ringToneClass =
                actionAnim?.dir === 'renew'
                  ? 'border-emerald-400'
                  : actionAnim?.dir === 'done'
                    ? 'border-sky-400'
                    : 'border-amber-400';
              const sparkToneClass =
                actionAnim?.dir === 'renew'
                  ? 'from-emerald-400 to-teal-300'
                  : actionAnim?.dir === 'done'
                    ? 'from-sky-400 to-cyan-300'
                    : 'from-amber-400 to-yellow-300';

              const isFocused = highlightedReminderKey === entry.key;

              return (
                <React.Fragment key={entry.key}>
                  <tr
                    data-reminder-key={entry.key}
                    className={`transition-colors hover:bg-slate-50/75 dark:hover:bg-spesa-subtle/35 ${
                      r.completed ? 'opacity-75' : ''
                    } ${
                      isFocused
                        ? 'bg-brand-50/75 dark:bg-brand-500/15 ring-2 ring-inset ring-brand-500/85 dark:ring-brand-400/85 animate-reminder-focus-pulse'
                        : ''
                    } ${
                      isCelebrateAnim
                        ? 'animate-valigia-row-pack-flash'
                        : isReopenAnim
                          ? 'animate-valigia-row-unpack-flash'
                          : ''
                    }`}
                  >
                    <td className="py-3 pl-4 pr-3 align-middle">
                      <div className="flex items-start gap-3 min-w-[220px]">
                        <div
                          className={`w-9 h-9 rounded-xl border inline-flex flex-col items-center justify-center gap-0.5 shrink-0 mt-0.5 ${leadBadgeToneClass}`}
                          title={leadMeta.title}
                          aria-label={leadMeta.title}
                        >
                          <span
                            className={`font-mono tabular-nums font-bold tracking-tight leading-none ${
                              leadMeta.shortLabel.length >= 5 ? 'text-[9.5px]' : 'text-[11px]'
                            }`}
                          >
                            {leadMeta.shortLabel}
                          </span>
                          <span className="text-[7.5px] font-semibold uppercase tracking-wide opacity-80 leading-none">
                            {leadMeta.subLabel}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div
                            className={`text-[13.5px] font-bold text-slate-900 dark:text-stone-100 leading-snug ${
                              r.completed ? 'line-through' : ''
                            }`}
                          >
                            {r.title}
                            {entry.isVirtual && (
                              <span className="ml-1.5 text-[10.5px] font-medium text-slate-400 dark:text-stone-500">
                                bozza
                              </span>
                            )}
                          </div>
                          {(r.notes || (isBattery && batteryCap !== null)) && (
                            <div className="text-[11.5px] text-slate-500 dark:text-stone-400 mt-0.5 line-clamp-1 max-w-md">
                              {isBattery && batteryCap !== null ? (
                                <span className="font-semibold text-amber-700 dark:text-amber-300 mr-2 tabular-nums">
                                  Batteria {batteryCap}%
                                </span>
                              ) : null}
                              {r.notes}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 align-middle whitespace-nowrap text-[12px] text-slate-600 dark:text-stone-300 font-medium">
                      {isRec ? formatRepeatLabel(r) : 'Una sola volta'}
                    </td>

                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      <div className="text-[12.5px] font-mono tabular-nums font-semibold text-slate-800 dark:text-stone-100">
                        {showDueDate ? formatIsoToItDate(showDueDate) : '—'}
                        {!isRec && r.dueTime ? (
                          <span className="text-slate-400 dark:text-stone-500 font-normal ml-1">
                            {r.dueTime}
                          </span>
                        ) : null}
                      </div>
                      <div
                        className={`text-[11.5px] font-medium ${
                          isUrgent
                            ? 'text-rose-600 dark:text-rose-400 font-bold'
                            : isWarning
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-500 dark:text-stone-400'
                        }`}
                      >
                        {relativeText}
                      </div>
                    </td>

                    <td className="py-3 px-3 align-middle whitespace-nowrap">
                      <div className="flex items-center gap-2 min-w-[140px]">
                        <div className="h-2 flex-1 rounded-full bg-slate-200/85 dark:bg-spesa-subtle overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barGradient}`}
                            style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct))}%` }}
                          />
                        </div>
                        <span
                          className={`font-mono tabular-nums text-[12px] font-bold w-9 text-right ${pctTextColor}`}
                        >
                          {pct}%
                        </span>
                      </div>
                    </td>

                    <td className="py-3 px-3 align-middle">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {totalAttachments > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              onToggleAttachments(entry.key);
                            }}
                            className="h-7 px-2 rounded-lg border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle/75 hover:bg-slate-100 dark:hover:bg-spesa-control text-[11.5px] font-semibold text-slate-700 dark:text-stone-100 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span className="tabular-nums">{totalAttachments}</span>
                            {attachmentsOpen ? (
                              <ChevronUp className="w-3 h-3" />
                            ) : (
                              <ChevronDown className="w-3 h-3" />
                            )}
                          </button>
                        )}
                        {totalAttachments === 0 &&
                          !entry.isVirtual &&
                          canUploadLinkedDocument &&
                          !readOnly &&
                          entry.slotKey === 'mutuo_casa' && (
                            <button
                              type="button"
                              onClick={() => onTriggerUpload(entry)}
                              className="h-7 px-2 rounded-lg border border-dashed border-slate-300 dark:border-spesa-border-focus text-[11.5px] font-semibold text-slate-600 dark:text-stone-300 inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Upload className="w-3 h-3" />
                              Allega
                            </button>
                          )}
                        {links.slice(0, 2).map((link, idx) => {
                          const display = formatReminderLinkDisplay(link);
                          return (
                            <a
                              key={`${link.url}-${idx}`}
                              href={link.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={link.url}
                              className="h-7 px-2 rounded-lg border border-sky-200/90 dark:border-sky-500/35 bg-sky-50/85 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-[11.5px] font-semibold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1 whitespace-nowrap"
                            >
                              <Link2 className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[95px]">{display.title}</span>
                            </a>
                          );
                        })}
                        {links.length > 2 && (
                          <span className="text-[11px] font-semibold text-slate-400 dark:text-stone-500 tabular-nums">
                            +{links.length - 2}
                          </span>
                        )}
                        {totalAttachments === 0 && links.length === 0 && entry.slotKey !== 'mutuo_casa' && (
                          <span className="text-[11.5px] text-slate-400 dark:text-stone-500">—</span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 pl-3 pr-4 align-middle whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <div className="relative inline-flex">
                          {actionAnim && isCelebrateAnim && (
                            <span
                              key={`tbl-ring-c-${actionAnim.seq}`}
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-0 rounded-lg border-2 animate-valigia-pack-ring ${ringToneClass}`}
                            />
                          )}
                          {actionAnim && isReopenAnim && (
                            <span
                              key={`tbl-ring-r-${actionAnim.seq}`}
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 rounded-lg border-2 border-amber-400 animate-valigia-unpack-ring"
                            />
                          )}
                          <button
                            key={actionAnim ? `tbl-btn-${actionAnim.seq}` : 'tbl-btn-static'}
                            type="button"
                            disabled={isBusy}
                            onClick={() => {
                              triggerHaptic('medium');
                              if (!readOnly && onTriggerActionAnim) {
                                onTriggerActionAnim(
                                  entry.key,
                                  !r.completed && isRec ? 'renew' : r.completed ? 'reopen' : 'done'
                                );
                              }
                              if (!r.completed && isRec) onRenewRecurring(entry);
                              else onToggleOnce(entry);
                            }}
                            className={`relative z-10 h-8 px-3 rounded-lg text-[12px] font-bold whitespace-nowrap inline-flex items-center gap-1.5 active:scale-[0.93] transition-all duration-150 cursor-pointer disabled:opacity-50 ${
                              isCelebrateAnim
                                ? 'animate-valigia-pack-pop'
                                : isReopenAnim
                                  ? 'animate-valigia-unpack-wobble'
                                  : ''
                            } ${
                              r.completed
                                ? 'border border-slate-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-control'
                                : isRec
                                  ? isUrgent
                                    ? 'bg-gradient-to-br from-rose-600 to-rose-500 text-white hover:brightness-105'
                                    : isWarning
                                      ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white hover:brightness-105'
                                      : 'bg-gradient-to-br from-emerald-600 to-emerald-500 text-white dark:from-emerald-500 dark:to-emerald-400 dark:text-stone-950 hover:brightness-105'
                                  : 'bg-gradient-to-br from-sky-600 to-sky-500 text-white dark:from-sky-500 dark:to-sky-400 dark:text-stone-950 hover:brightness-105'
                            }`}
                          >
                            <span className="relative inline-flex items-center justify-center shrink-0">
                              {actionAnim &&
                                isCelebrateAnim &&
                                DONE_SPARK_ANGLES.map((angle) => (
                                  <span
                                    key={`tbl-sp-c-${actionAnim.seq}-${angle}`}
                                    aria-hidden="true"
                                    style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                                    className={`pointer-events-none absolute left-1/2 top-1/2 -ml-[2px] -mt-[4px] w-[4px] h-[8px] rounded-full bg-gradient-to-t animate-valigia-spark-burst ${sparkToneClass}`}
                                  />
                                ))}
                              {actionAnim &&
                                isReopenAnim &&
                                REOPEN_SPARK_ANGLES.map((angle) => (
                                  <span
                                    key={`tbl-sp-r-${actionAnim.seq}-${angle}`}
                                    aria-hidden="true"
                                    style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                                    className="pointer-events-none absolute left-1/2 top-1/2 -ml-[2.5px] -mt-[2.5px] w-[5px] h-[5px] rounded-full bg-amber-400 animate-valigia-spark-burst"
                                  />
                                ))}
                              {r.completed ? (
                                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                              ) : isRec ? (
                                <RefreshCw
                                  className={`w-3.5 h-3.5 shrink-0 stroke-[2.3] ${
                                    isBusy ? 'animate-spin' : ''
                                  }`}
                                />
                              ) : (
                                <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
                              )}
                            </span>
                            <span>{actionLabel}</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => onOpenEdit(entry)}
                          aria-label={`Modifica ${r.title}`}
                          title="Modifica"
                          className="w-8 h-8 rounded-lg border border-slate-200 dark:border-spesa-border-strong bg-slate-50/90 dark:bg-spesa-subtle/70 text-slate-600 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>

                        {!entry.isVirtual && (
                          <button
                            type="button"
                            onClick={() => onRequestDelete(entry)}
                            aria-label={`Elimina ${r.title}`}
                            title="Elimina"
                            className="w-8 h-8 rounded-lg border border-rose-200/75 dark:border-rose-500/30 bg-rose-50/75 dark:bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 inline-flex items-center justify-center transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>

                  {attachmentsOpen && totalAttachments > 0 && (
                    <tr className="bg-slate-50/60 dark:bg-spesa-canvas/35">
                      <td colSpan={6} className="px-4 py-3.5">
                        {renderDesktopAttachmentsPanel(entry)}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );

  return (
    <div className="hidden md:block w-full max-w-6xl mx-auto space-y-5 pb-10">
      {/* Desktop Header */}
      <header className="flex items-start lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl lg:text-2xl font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2.5 tracking-tight">
            <Bell className="w-5 h-5 lg:w-6 lg:h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Promemoria &amp; Scadenze</span>
          </h1>
          <p className="text-xs lg:text-[13px] text-slate-600 dark:text-stone-400 mt-1 leading-relaxed">
            Gestisci scadenze ricorrenti rinnovabili, promemoria singoli, allegati e notifiche.
            {readOnly && (
              <span className="ml-2 font-semibold text-amber-700 dark:text-amber-300">
                Modalità sola lettura
              </span>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onOpenCar && (
            <button
              type="button"
              onClick={onOpenCar}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Car className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
              <span>Auto</span>
            </button>
          )}
          {onOpenDocuments && (
            <button
              type="button"
              onClick={onOpenDocuments}
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Documenti</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onOpenNotificationsModal();
            }}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Bell className={`w-4 h-4 shrink-0 ${hasNotifyChannel ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`} />
            <span>Notifiche</span>
          </button>
          <button
            type="button"
            disabled={readOnly}
            onClick={() => {
              triggerHaptic('light');
              onOpenCreate(filterMode === 'once' ? 'once' : 'recurring');
            }}
            className="h-9 px-4 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400 text-white dark:text-stone-950 text-xs font-bold inline-flex items-center gap-1.5 shadow-[0_3px_10px_-2px_rgba(16,185,129,0.45)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap disabled:opacity-45"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Nuovo promemoria</span>
          </button>
        </div>
      </header>

      {/* Notice */}
      {notice && (
        <div
          key={notice.text}
          role="status"
          className={`animate-valigia-toast-pop flex items-start justify-between gap-3 px-4 py-3 rounded-2xl border text-[13px] font-medium shadow-xs ${
            notice.tone === 'ok'
              ? 'bg-emerald-50/95 dark:bg-emerald-950/55 border-emerald-300/80 dark:border-emerald-500/40 text-emerald-900 dark:text-emerald-100'
              : notice.tone === 'err'
                ? 'bg-rose-50/95 dark:bg-rose-950/55 border-rose-300/80 dark:border-rose-500/40 text-rose-900 dark:text-rose-100'
                : 'bg-sky-50/95 dark:bg-sky-950/45 border-sky-200/90 dark:border-sky-500/35 text-sky-900 dark:text-sky-100'
          }`}
        >
          <span className="flex items-center gap-2">
            {notice.tone === 'err' && <AlertCircle className="w-4 h-4 shrink-0" />}
            <span>{notice.text}</span>
          </span>
          <button
            type="button"
            onClick={onDismissNotice}
            className="text-current opacity-65 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Chiudi avviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Attivi
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-stone-100 mt-1">
            {activeCount}
          </div>
          <div className="text-[11.5px] text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
            {activeRecurringCount} ricorrenti · {activeOnceCount} singoli
          </div>
        </div>

        <div
          className={`rounded-2xl border p-4 ${
            overdueCount > 0
              ? 'border-rose-300/90 dark:border-rose-500/45 bg-rose-50/75 dark:bg-rose-950/30'
              : urgentCount > 0
                ? 'border-amber-300/90 dark:border-amber-500/45 bg-amber-50/75 dark:bg-amber-950/30'
                : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card'
          }`}
        >
          <div
            className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
              overdueCount > 0
                ? 'text-rose-700 dark:text-rose-300'
                : urgentCount > 0
                  ? 'text-amber-800 dark:text-amber-300'
                  : 'text-slate-500 dark:text-stone-400'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>In arrivo / scaduti</span>
          </div>
          <div
            className={`text-2xl font-black font-mono tabular-nums mt-1 ${
              overdueCount > 0
                ? 'text-rose-700 dark:text-rose-300'
                : urgentCount > 0
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-emerald-700 dark:text-emerald-300'
            }`}
          >
            {urgentCount}
          </div>
          <div className="text-[11.5px] text-slate-600 dark:text-stone-400 mt-0.5 tabular-nums">
            {overdueCount > 0 ? `${overdueCount} già scaduti` : urgentCount > 0 ? 'Oltre 70% ciclo' : 'Tutto sotto controllo'}
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-200/90 dark:border-emerald-500/30 bg-emerald-50/55 dark:bg-emerald-950/20 p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5 shrink-0" />
            <span>Ricorrenti</span>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-emerald-800 dark:text-emerald-200 mt-1">
            {recurringEntries.length}
          </div>
          <div className="text-[11.5px] text-emerald-800/80 dark:text-emerald-300/80 mt-0.5 truncate">
            {nextRecurring && nextRecurringDue
              ? `Prossimo: ${formatIsoToItDate(nextRecurringDue)}`
              : 'Nessuna scadenza attiva'}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400 flex items-center gap-1.5">
            <Paperclip className="w-3.5 h-3.5 shrink-0" />
            <span>Allegati &amp; link</span>
          </div>
          <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-stone-100 mt-1">
            {totalDocsCount}
          </div>
          <div className="text-[11.5px] text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
            Su {withAttachmentsCount} {withAttachmentsCount === 1 ? 'scheda' : 'schede'}
          </div>
        </div>
      </section>

      {/* Desktop Inline Toolbar */}
      <section className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card p-3 space-y-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)]">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Search */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              placeholder="Cerca titolo, note, link..."
              aria-label="Cerca promemoria"
              className="w-full h-9 pl-9 pr-8 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/70 dark:bg-spesa-canvas text-[13px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-emerald-400/45"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onChangeSearchQuery('')}
                aria-label="Svuota ricerca"
                className="w-6 h-6 rounded-md inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 absolute right-1.5 top-1/2 -translate-y-1/2 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Mode Segmented */}
          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/80 dark:bg-spesa-canvas/70">
            {(
              [
                { id: 'all', label: 'Tutti' },
                { id: 'recurring', label: 'Ricorrenti' },
                { id: 'once', label: 'Singoli' },
              ] as const
            ).map((opt) => {
              const active = filterMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFilterMode(opt.id)}
                  className={`h-7 px-3 rounded-lg text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-spesa-card text-emerald-700 dark:text-emerald-300 shadow-xs border border-slate-200/80 dark:border-spesa-border'
                      : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-200 border border-transparent'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {/* Sort Select */}
          <div className="relative inline-flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400 absolute left-2.5 pointer-events-none" />
            <select
              value={sortMode}
              onChange={(e) => onChangeSortMode(e.target.value as ReminderSortMode)}
              aria-label="Ordinamento promemoria"
              className="h-9 pl-8 pr-7 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/70 dark:bg-spesa-canvas text-[12.5px] font-semibold text-slate-700 dark:text-stone-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400/45"
            >
              <option value="due_asc">Scadenza più vicina</option>
              <option value="due_desc">Scadenza più lontana</option>
              <option value="pct_desc">Urgenza (decrescente)</option>
              <option value="pct_asc">Urgenza (crescente)</option>
              <option value="title_asc">Nome (A–Z)</option>
              <option value="title_desc">Nome (Z–A)</option>
            </select>
          </div>

          {/* View Mode Toggle */}
          <div className="inline-flex items-center p-1 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/80 dark:bg-spesa-canvas/70">
            <button
              type="button"
              disabled={savingViewMode}
              onClick={() => onChangeViewMode('grid')}
              title="Vista griglia"
              aria-label="Vista griglia"
              className={`h-7 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-bold transition-all cursor-pointer disabled:opacity-60 ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs border border-slate-200/80 dark:border-spesa-border'
                  : 'text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-200 border border-transparent'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Griglia</span>
            </button>
            <button
              type="button"
              disabled={savingViewMode}
              onClick={() => onChangeViewMode('list')}
              title="Vista elenco"
              aria-label="Vista elenco"
              className={`h-7 px-2.5 rounded-lg inline-flex items-center gap-1.5 text-[12px] font-bold transition-all cursor-pointer disabled:opacity-60 ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-xs border border-slate-200/80 dark:border-spesa-border'
                  : 'text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-200 border border-transparent'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Elenco</span>
            </button>
          </div>
        </div>

        {/* Secondary filter row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-spesa-border/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleOnlyUrgent}
              className={`h-7 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors cursor-pointer ${
                onlyUrgent
                  ? 'border-amber-400 dark:border-amber-500/60 bg-amber-50 dark:bg-amber-500/18 text-amber-800 dark:text-amber-200'
                  : 'border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/50 text-slate-600 dark:text-stone-300 hover:bg-slate-50 dark:hover:bg-spesa-subtle'
              }`}
            >
              Solo urgenti / in scadenza
            </button>
            <button
              type="button"
              onClick={onToggleHideCompleted}
              className={`h-7 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors cursor-pointer ${
                hideCompleted
                  ? 'border-emerald-400 dark:border-emerald-500/60 bg-emerald-50 dark:bg-emerald-500/18 text-emerald-800 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/50 text-slate-600 dark:text-stone-300 hover:bg-slate-50 dark:hover:bg-spesa-subtle'
              }`}
            >
              Nascondi completati
            </button>
            <button
              type="button"
              onClick={onToggleOnlyWithAttachments}
              className={`h-7 px-2.5 rounded-lg border text-[11.5px] font-semibold transition-colors cursor-pointer ${
                onlyWithAttachments
                  ? 'border-sky-400 dark:border-sky-500/60 bg-sky-50 dark:bg-sky-500/18 text-sky-800 dark:text-sky-200'
                  : 'border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/50 text-slate-600 dark:text-stone-300 hover:bg-slate-50 dark:hover:bg-spesa-subtle'
              }`}
            >
              Solo con allegati o link
            </button>
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="text-[12px] font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer whitespace-nowrap"
            >
              Azzera filtri
            </button>
          )}
        </div>
      </section>

      {/* Quick-add single reminder when search finds zero matches */}
      {searchQuery.trim() !== '' &&
        visibleRecurring.length === 0 &&
        visibleOnce.length === 0 &&
        visibleOthers.length === 0 &&
        onQuickAddSingle && (() => {
          const cleanRaw = searchQuery.trim().replace(/\s+/g, ' ');
          const displayTitle = cleanRaw.charAt(0).toUpperCase() + cleanRaw.slice(1);
          return (
            <section className="rounded-2xl border-[1.5px] border-dashed border-sky-400/80 dark:border-sky-400/55 bg-sky-50/75 dark:bg-sky-950/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-10 h-10 rounded-xl border border-sky-200/90 dark:border-sky-500/35 bg-white dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 inline-flex items-center justify-center shrink-0">
                  <Plus className="w-5 h-5 stroke-[2.4]" />
                </span>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100 truncate">
                    Aggiungi &ldquo;{displayTitle}&rdquo;
                  </div>
                  <div className="text-[12px] text-slate-600 dark:text-stone-400">
                    Nessun risultato · Singolo
                    {quickAddDueDateLabel ? ` · domani ${quickAddDueDateLabel}` : ' · domani'} alle 09:00
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={readOnly || addingFromSearch}
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenCreate('once', displayTitle);
                  }}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card hover:bg-slate-50 dark:hover:bg-spesa-subtle text-[12px] font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-45"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modifica prima</span>
                </button>
                <button
                  type="button"
                  disabled={readOnly || addingFromSearch}
                  onClick={() => {
                    triggerHaptic('medium');
                    onQuickAddSingle(cleanRaw);
                  }}
                  className="h-9 px-4 rounded-xl bg-gradient-to-br from-sky-600 to-sky-500 dark:from-sky-500 dark:to-sky-400 text-white dark:text-stone-950 text-[12.5px] font-bold inline-flex items-center gap-1.5 shadow-[0_3px_10px_-2px_rgba(14,165,233,0.42)] hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45"
                >
                  {addingFromSearch ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  )}
                  <span>Aggiungi</span>
                </button>
              </div>
            </section>
          );
        })()}

      {/* Section: Singoli */}
      {filterMode !== 'recurring' && (
        <section className="space-y-3">
          <button
            type="button"
            aria-expanded={showOnce}
            onClick={() => {
              triggerHaptic('light');
              onToggleShowOnce();
            }}
            className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-sky-200/75 dark:border-sky-500/20 hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="text-[12.5px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5 tabular-nums">
              <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.5]" />
              <span>Singoli ({visibleOnce.length})</span>
            </span>
            <span className="flex items-center gap-2 shrink-0">
              <span className="text-[12px] font-medium text-slate-500 dark:text-stone-400">
                Attività una tantum da completare una sola volta
              </span>
              {showOnce ? (
                <ChevronUp className="w-4 h-4 text-sky-700/80 dark:text-sky-300/80 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-sky-700/80 dark:text-sky-300/80 shrink-0" />
              )}
            </span>
          </button>

          {showOnce &&
            (visibleOnce.length > 0 ? (
              viewMode === 'grid' ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                  {visibleOnce.map(renderDesktopCard)}
                </div>
              ) : (
                renderDesktopTable(visibleOnce, false)
              )
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-10 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessun promemoria singolo trovato con i filtri attuali.
              </div>
            ))}
        </section>
      )}

      {/* Section: Ricorrenti */}
      {filterMode !== 'once' && (
        <section className="space-y-3">
          <button
            type="button"
            aria-expanded={showRecurring}
            onClick={() => {
              triggerHaptic('light');
              onToggleShowRecurring();
            }}
            className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-emerald-200/75 dark:border-emerald-500/20 hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="text-[12.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5 tabular-nums">
              <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              <span>Ricorrenti ({visibleRecurring.length})</span>
            </span>
            <span className="flex items-center gap-2 shrink-0">
              <span className="text-[12px] font-medium text-slate-500 dark:text-stone-400">
                Si rinnovano automaticamente alla prossima scadenza
              </span>
              {showRecurring ? (
                <ChevronUp className="w-4 h-4 text-emerald-700/80 dark:text-emerald-300/80 shrink-0" />
              ) : (
                <ChevronDown className="w-4 h-4 text-emerald-700/80 dark:text-emerald-300/80 shrink-0" />
              )}
            </span>
          </button>

          {showRecurring &&
            (visibleRecurring.length > 0 ? (
              viewMode === 'grid' ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                  {visibleRecurring.map(renderDesktopCard)}
                </div>
              ) : (
                renderDesktopTable(visibleRecurring, true)
              )
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-10 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessun promemoria ricorrente trovato con i filtri attuali.
              </div>
            ))}
        </section>
      )}

      {/* Collapsed archive for any other real Firestore records */}
      {visibleOthers.length > 0 && (
        <section className="pt-1">
          <button
            type="button"
            aria-expanded={showOtherSaved}
            onClick={() => {
              triggerHaptic('light');
              onToggleShowOtherSaved();
            }}
            className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-spesa-border text-[12.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 hover:opacity-80 transition-opacity cursor-pointer"
          >
            <span className="tabular-nums">
              Completati ({visibleOthers.length})
            </span>
            {showOtherSaved ? (
              <ChevronUp className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
            ) : (
              <ChevronDown className="w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0" />
            )}
          </button>

          {showOtherSaved && (
            <div className="mt-3">
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
                  {visibleOthers.map(renderDesktopCard)}
                </div>
              ) : (
                renderDesktopTable(visibleOthers, filterMode !== 'once')
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
