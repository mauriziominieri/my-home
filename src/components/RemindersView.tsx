import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Euro,
  ExternalLink,
  Eye,
  FastForward,
  FileText,
  Gauge,
  Landmark,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Mail,
  MessageCircle,
  Package,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Trash2,
  Unlink,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  CarProfile,
  HomeDocumentCategory,
  HomeDocumentRecord,
  HomeReminderRecord,
  ReminderCategory,
  ReminderLink,
  ReminderNotificationConfig,
} from '../types/home';
import { auth } from '../firebase';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { resolveApiUrl } from '../utils/apiBase';
import { buildArticleDocumentRef, buildCarDocumentRef } from '../utils/carGroceryStore';
import {
  buildDocumentSharePayload,
  downloadShareableItem,
  formatFileSize,
  isMaskedEncryptedFileName,
  MAX_CLOUD_FILE_BYTES,
  resolveDocumentDisplayFileName,
} from '../utils/documentVault';
import {
  addDaysToIso,
  addDurationToDate,
  addMonthsToIso,
  computeLocalTargetMs,
  computePostponedReminderUpdate,
  computeReminderLifecycle,
  formatIsoToItDate,
  formatReminderLinkDisplay,
  formatReminderPaidEur,
  formatReminderProgressPct,
  formatTimeHHMM,
  getAvailableReminderPresets,
  getFeaturedReminderPresets,
  getLinkedDocumentsForReminder,
  getReminderRenewButtonMeta,
  isCarInsuranceReminder,
  normalizeReminderDateIso,
  normalizeReminderLinkUrl,
  normalizeTimeHHMM,
  previewPostponedReminderDateIso,
  REMINDER_CATEGORY_META,
  REMINDER_PRESET_GROUPS,
  REMINDER_PRESETS,
  ReminderLifecycleInfo,
  ReminderPresetGroup,
  ReminderTemplatePreset,
  sanitizeReminderLinks,
} from '../utils/remindersStore';
import { extractPdfTextFromBytes } from '../utils/billImporter';
import { inferCarDocumentSlot, parseCarDocumentText } from '../utils/carInsuranceParser';
import {
  inferCarDocMetaForReminder,
  inferSmartCarCategoryForQuickReminder,
  isCarRelatedReminder,
} from '../utils/crossModuleSync';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { DocumentPreviewModal, DocumentPreviewTarget } from './DocumentPreviewModal';
import { PendingAttachmentCard, ReminderAttachmentsPanel } from './ReminderAttachmentsPanel';
import {
  REMINDER_SORT_OPTIONS,
  ReminderMobileSortState,
  RemindersMobileView,
} from './RemindersMobileView';
import { SplitSortControl } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

interface RemindersViewProps {
  reminders: HomeReminderRecord[];
  notifyConfig: ReminderNotificationConfig;
  carProfile: CarProfile;
  carDocuments?: HomeDocumentRecord[];
  allDocuments?: HomeDocumentRecord[];
  todayIso: string;
  ownerUid?: string | null;
  readOnly?: boolean;
  isGmailConnected?: boolean;
  sendingEmail?: boolean;
  onSignIn?: () => void;
  onOpenCar?: () => void;
  onOpenDocuments?: () => void;
  onAddReminder: (
    reminder: Omit<HomeReminderRecord, 'id'>,
    options?: { skipAutoDocCreation?: boolean }
  ) => Promise<string | void>;
  onUpdateReminder: (id: string, reminder: Omit<HomeReminderRecord, 'id'>) => Promise<void>;
  onDeleteReminder: (id: string) => Promise<void>;
  onUploadLinkedDocument?: (
    docItem: Omit<HomeDocumentRecord, 'id'>,
    file: File,
    options?: { isOlderVersion?: boolean; replacesDocId?: string; extractedText?: string }
  ) => Promise<HomeDocumentRecord>;
  onUnlinkLinkedDocument?: (reminderId: string, docId: string) => Promise<void>;
  onDeleteLinkedDocument?: (docId: string) => Promise<void>;
  onToggleLinkedDocumentPinned?: (doc: HomeDocumentRecord) => Promise<void>;
  onRenameLinkedDocument?: (doc: HomeDocumentRecord, nextTitle: string) => Promise<void>;
  onSaveNotifyConfig: (cfg: ReminderNotificationConfig) => Promise<void>;
  onSendDailyDigestEmail?: (
    dueItems: { reminder: HomeReminderRecord; lifecycle: ReminderLifecycleInfo }[]
  ) => Promise<void>;
  onMarkNotifiedToday?: (reminderIds: string[]) => Promise<void>;
}

function buildWhatsAppUrl(phoneRaw: string | undefined, text: string): string {
  const digits = (phoneRaw || '').replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(text);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

type PendingConfirmAction =
  | {
      kind: 'renew';
      item: HomeReminderRecord;
      onAfterConfirm?: () => void;
    }
  | {
      kind: 'toggle_complete';
      item: HomeReminderRecord;
      onAfterConfirm?: () => void;
    }
  | {
      kind: 'snooze_1h';
      item: HomeReminderRecord;
      onAfterConfirm?: () => void;
    }
  | {
      kind: 'postpone_months';
      item: HomeReminderRecord;
      months: number;
      saveDefaultPostponeMonths?: boolean;
      onAfterConfirm?: () => void;
    }
  | {
      kind: 'unlink_quietanza';
      item: HomeReminderRecord;
    }
  | {
      kind: 'unlink_doc';
      item: HomeReminderRecord;
      doc: HomeDocumentRecord;
    };

function toLocalIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getBatteryCapacityMeta(capPct: number) {
  const clamped = Math.max(0, Math.min(100, Math.round(capPct)));
  if (clamped <= 40) {
    return {
      pct: clamped,
      statusLabel: 'Critica · da sostituire',
      shortLabel: 'Critica',
      textClass: 'text-rose-600 dark:text-rose-400',
      strokeClass: 'stroke-rose-500/75 dark:stroke-rose-400/75',
      fillStart: '#f43f5e',
      fillEnd: '#e11d48',
      terminalClass: 'fill-rose-500',
    };
  }
  if (clamped <= 65) {
    return {
      pct: clamped,
      statusLabel: 'Usura media · monitorare',
      shortLabel: 'Media',
      textClass: 'text-amber-600 dark:text-amber-300',
      strokeClass: 'stroke-amber-500/75 dark:stroke-amber-400/75',
      fillStart: '#f59e0b',
      fillEnd: '#d97706',
      terminalClass: 'fill-amber-500',
    };
  }
  return {
    pct: clamped,
    statusLabel: 'Salute buona',
    shortLabel: 'Buona',
    textClass: 'text-emerald-600 dark:text-emerald-300',
    strokeClass: 'stroke-emerald-500/75 dark:stroke-emerald-400/75',
    fillStart: '#10b981',
    fillEnd: '#059669',
    terminalClass: 'fill-emerald-500',
  };
}

export function BatteryCellVisual({
  percent,
  size = 'md',
}: {
  percent: number;
  size?: 'sm' | 'md';
}) {
  const uid = useId();
  const meta = getBatteryCapacityMeta(percent);
  const chamberTop = 13;
  const chamberHeight = 29;
  const fillH = Math.max(meta.pct > 0 ? 3 : 0, (chamberHeight * meta.pct) / 100);
  const fillY = chamberTop + chamberHeight - fillH;
  const dims = size === 'sm' ? 'w-9 h-7' : 'w-13 h-10';

  return (
    <svg viewBox="0 0 64 48" className={`${dims} shrink-0 select-none`} aria-hidden="true">
      <defs>
        <linearGradient id={`${uid}-grad`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={meta.fillStart} stopOpacity="0.95" />
          <stop offset="100%" stopColor={meta.fillEnd} stopOpacity="0.78" />
        </linearGradient>
        <clipPath id={`${uid}-clip`}>
          <rect x="8" y="13" width="48" height="29" rx="3.5" />
        </clipPath>
      </defs>

      <rect x="14" y="5.5" width="9" height="5" rx="1.5" className="fill-slate-400 dark:fill-slate-500" />
      <rect x="41" y="5.5" width="9" height="5" rx="1.5" className={meta.terminalClass} />

      <rect
        x="6"
        y="10.5"
        width="52"
        height="34"
        rx="5"
        className={`fill-slate-100 dark:fill-slate-950 ${meta.strokeClass}`}
        strokeWidth="2"
      />

      <g clipPath={`url(#${uid}-clip)`}>
        <rect x="8" y={fillY} width="48" height={fillH + 2} fill={`url(#${uid}-grad)`} />
        {meta.pct > 0 && meta.pct < 100 && (
          <line x1="8" y1={fillY} x2="56" y2={fillY} stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.2" />
        )}
        <line
          x1="20"
          y1="13"
          x2="20"
          y2="42"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
          className="text-slate-900 dark:text-white"
        />
        <line
          x1="32"
          y1="13"
          x2="32"
          y2="42"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
          className="text-slate-900 dark:text-white"
        />
        <line
          x1="44"
          y1="13"
          x2="44"
          y2="42"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="1"
          className="text-slate-900 dark:text-white"
        />
      </g>
    </svg>
  );
}

export type EnrichedReminderEntry = {
  reminder: HomeReminderRecord;
  lifecycle: ReminderLifecycleInfo;
};

export interface ResolvedQuietanzaInfo {
  hasQuietanza: boolean;
  linkedDoc?: HomeDocumentRecord;
  isPinned?: boolean;
  attachmentKey?: string;
  fileName: string;
  fileMime?: string;
  fileSize?: number;
}

export function resolveReminderQuietanza(
  reminder: HomeReminderRecord,
  carDocuments: HomeDocumentRecord[] = [],
  allDocuments: HomeDocumentRecord[] = []
): ResolvedQuietanzaInfo | null {
  const matchedDoc =
    (reminder.quietanzaDocId
      ? carDocuments.find((d) => d.id === reminder.quietanzaDocId) ||
        allDocuments.find((d) => d.id === reminder.quietanzaDocId)
      : undefined) ||
    (reminder.quietanzaFileKey
      ? carDocuments.find((d) => d.attachmentKey === reminder.quietanzaFileKey) ||
        allDocuments.find((d) => d.attachmentKey === reminder.quietanzaFileKey)
      : undefined);

  const attachmentKey = matchedDoc?.attachmentKey || reminder.quietanzaFileKey;
  const rawFileName =
    matchedDoc && !isMaskedEncryptedFileName(matchedDoc.fileName)
      ? matchedDoc.fileName!.trim()
      : reminder.quietanzaFileName && !isMaskedEncryptedFileName(reminder.quietanzaFileName)
        ? reminder.quietanzaFileName.trim()
        : matchedDoc?.title?.trim() || '';
  if (!matchedDoc && !attachmentKey && !rawFileName) {
    return null;
  }
  const fileName = resolveDocumentDisplayFileName(
    matchedDoc?.title || rawFileName,
    rawFileName,
    'Quietanza assicurazione'
  );
  return {
    hasQuietanza: Boolean(attachmentKey || matchedDoc),
    linkedDoc: matchedDoc,
    isPinned: Boolean(matchedDoc?.pinned),
    attachmentKey,
    fileName,
    fileMime: matchedDoc?.fileMime || reminder.quietanzaFileMime,
    fileSize: matchedDoc?.fileSize ?? reminder.quietanzaFileSize,
  };
}

function parsePaidPriceInput(raw: string): number | undefined {
  let clean = raw.trim().replace(/\s+/g, '');
  if (!clean) return undefined;
  if (clean.includes('.') && clean.includes(',')) {
    clean = clean.replace(/\./g, '').replace(',', '.');
  } else if (/^\d{1,3}(\.\d{3})+$/.test(clean)) {
    clean = clean.replace(/\./g, '');
  } else {
    clean = clean.replace(',', '.');
  }
  const n = Number(clean);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.min(10_000_000, Math.round(n * 100) / 100);
}

type ToggleAccent = 'emerald' | 'sky' | 'brand' | 'indigo';

const SWITCH_ACCENT_STYLES: Record<
  ToggleAccent,
  {
    rowActive: string;
    iconActive: string;
    trackActive: string;
    checkBadgeActive: string;
  }
> = {
  emerald: {
    rowActive:
      'bg-emerald-50/75 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35',
    iconActive: 'text-emerald-600 dark:text-emerald-400',
    trackActive: 'bg-emerald-600 dark:bg-emerald-400',
    checkBadgeActive:
      'bg-emerald-600 dark:bg-emerald-400 border-emerald-600 dark:border-emerald-400 text-white dark:text-slate-950',
  },
  sky: {
    rowActive: 'bg-sky-50/75 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/35',
    iconActive: 'text-sky-600 dark:text-sky-400',
    trackActive: 'bg-sky-600 dark:bg-sky-400',
    checkBadgeActive:
      'bg-sky-600 dark:bg-sky-400 border-sky-600 dark:border-sky-400 text-white dark:text-slate-950',
  },
  brand: {
    rowActive:
      'bg-brand-50/70 dark:bg-brand-500/10 border-brand-200 dark:border-brand-500/35',
    iconActive: 'text-brand-600 dark:text-brand-400',
    trackActive: 'bg-brand-600 dark:bg-brand-400',
    checkBadgeActive:
      'bg-brand-600 dark:bg-brand-400 border-brand-600 dark:border-brand-400 text-white dark:text-slate-950',
  },
  indigo: {
    rowActive:
      'bg-indigo-50/75 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/35',
    iconActive: 'text-indigo-600 dark:text-indigo-400',
    trackActive: 'bg-indigo-600 dark:bg-indigo-400',
    checkBadgeActive:
      'bg-indigo-600 dark:bg-indigo-400 border-indigo-600 dark:border-indigo-400 text-white dark:text-slate-950',
  },
};

function StyledSwitchRow({
  checked,
  onChange,
  label,
  subtitle,
  icon,
  accent = 'emerald',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
  accent?: ToggleAccent;
}) {
  const styles = SWITCH_ACCENT_STYLES[accent];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`w-full min-h-[44px] px-3 py-2 rounded-xl border flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
        checked
          ? styles.rowActive
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {icon && (
          <span
            className={`shrink-0 transition-colors ${
              checked ? styles.iconActive : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-snug">
            {label}
          </div>
          {subtitle && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug truncate">
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          checked ? styles.trackActive : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform duration-200 ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

function ChannelToggleCard({
  checked,
  onChange,
  label,
  icon,
  accent = 'sky',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  icon: React.ReactNode;
  accent?: ToggleAccent;
}) {
  const styles = SWITCH_ACCENT_STYLES[accent];
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`min-h-[42px] px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
        checked
          ? styles.rowActive
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/70 opacity-80'
      }`}
    >
      <span className="inline-flex items-center gap-2 min-w-0">
        <span
          className={`shrink-0 transition-colors ${
            checked ? styles.iconActive : 'text-slate-400 dark:text-slate-500'
          }`}
        >
          {icon}
        </span>
        <span
          className={`text-xs truncate ${
            checked
              ? 'font-semibold text-slate-900 dark:text-slate-100'
              : 'font-medium text-slate-500 dark:text-slate-400'
          }`}
        >
          {label}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
          checked ? styles.trackActive : 'bg-slate-300 dark:bg-slate-700'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform duration-200 ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </span>
    </button>
  );
}

export function RemindersView({
  reminders,
  notifyConfig,
  carProfile,
  carDocuments = [],
  allDocuments = [],
  todayIso,
  readOnly = false,
  onSignIn,
  onOpenCar,
  onOpenDocuments,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
  onUploadLinkedDocument,
  onUnlinkLinkedDocument,
  onDeleteLinkedDocument,
  onToggleLinkedDocumentPinned,
  onRenameLinkedDocument,
  onSaveNotifyConfig,
}: RemindersViewProps) {
  const [filterCategory, setFilterCategory] = useState<
    'all' | ReminderCategory | 'in_scadenza' | 'preferiti' | 'rapidi' | 'completati'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'grid'>(
    () => getAppSettings().remindersLayoutMode
  );
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;

  const [sort, setSort] = useState<ReminderMobileSortState>(() => {
    const appS = getAppSettings();
    return { key: appS.remindersSortKey, dir: appS.remindersSortDir };
  });
  const sortRef = useRef(sort);
  sortRef.current = sort;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.remindersLayoutMode !== viewModeRef.current) {
        setViewMode(nextSettings.remindersLayoutMode);
      }
      if (
        nextSettings.remindersSortKey !== sortRef.current.key ||
        nextSettings.remindersSortDir !== sortRef.current.dir
      ) {
        setSort({
          key: nextSettings.remindersSortKey,
          dir: nextSettings.remindersSortDir,
        });
      }
    });
  }, []);

  const handleChangeViewMode = (nextMode: 'list' | 'grid') => {
    setViewMode(nextMode);
    if (getAppSettings().remindersLayoutMode !== nextMode) {
      updateAppSettings({ remindersLayoutMode: nextMode });
    }
  };

  const handleChangeSort = (
    updater:
      | ReminderMobileSortState
      | ((prev: ReminderMobileSortState) => ReminderMobileSortState)
  ) => {
    const next = typeof updater === 'function' ? updater(sortRef.current) : updater;
    setSort(next);
    const appS = getAppSettings();
    if (appS.remindersSortKey !== next.key || appS.remindersSortDir !== next.dir) {
      updateAppSettings({
        remindersSortKey: next.key,
        remindersSortDir: next.dir,
      });
    }
  };

  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasActiveQuickReminders = useMemo(
    () => reminders.some((r) => r.isQuick && !r.completed),
    [reminders]
  );
  useEffect(() => {
    if (!hasActiveQuickReminders) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 15_000);
    return () => window.clearInterval(id);
  }, [hasActiveQuickReminders]);

  const notifiedQuickSessionRef = useRef<Set<string>>(new Set());

  const [showForm, setShowForm] = useState(false);
  const [showAllPresets, setShowAllPresets] = useState(false);
  const [presetGroupFilter, setPresetGroupFilter] = useState<'all' | ReminderPresetGroup>('all');
  const [presetSearch, setPresetSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<HomeReminderRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingConfirmAction, setPendingConfirmAction] =
    useState<PendingConfirmAction | null>(null);
  const [confirmingAction, setConfirmingAction] = useState(false);
  const [quickLinkTargetId, setQuickLinkTargetId] = useState<string | null>(null);
  const [quickLinkUrl, setQuickLinkUrl] = useState('');
  const [quickLinkLabel, setQuickLinkLabel] = useState('');
  const [quickLinkError, setQuickLinkError] = useState<string | null>(null);
  const [savingQuickLink, setSavingQuickLink] = useState(false);
  const [mobileActionTarget, setMobileActionTarget] = useState<EnrichedReminderEntry | null>(null);
  const [pendingPostponeTarget, setPendingPostponeTarget] = useState<HomeReminderRecord | null>(
    null
  );
  const [postponeModalMonths, setPostponeModalMonths] = useState('3');
  const [postponeModalSaveDefault, setPostponeModalSaveDefault] = useState(true);
  const [postponingMonths, setPostponingMonths] = useState(false);

  const [renewInsuranceTarget, setRenewInsuranceTarget] = useState<HomeReminderRecord | null>(null);
  const [renewDateIso, setRenewDateIso] = useState(todayIso);
  const [renewPaidPrice, setRenewPaidPrice] = useState('');
  const [renewQuietanzaFile, setRenewQuietanzaFile] = useState<File | null>(null);
  const [renewingInsurance, setRenewingInsurance] = useState(false);

  const [uploadingQuietanzaId, setUploadingQuietanzaId] = useState<string | null>(null);
  const [uploadingDocReminderId, setUploadingDocReminderId] = useState<string | null>(null);
  const [downloadingAttachmentKey, setDownloadingAttachmentKey] = useState<string | null>(null);
  const [openAttachmentsIds, setOpenAttachmentsIds] = useState<Record<string, boolean>>({});
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<DocumentPreviewTarget | null>(null);
  const [pendingDeleteQuietanza, setPendingDeleteQuietanza] = useState<HomeReminderRecord | null>(null);
  const [deletingQuietanza, setDeletingQuietanza] = useState(false);
  const [pendingDeleteLinkedDoc, setPendingDeleteLinkedDoc] = useState<{
    doc: HomeDocumentRecord;
    reminderId: string;
    reminderTitle: string;
  } | null>(null);
  const [deletingLinkedDoc, setDeletingLinkedDoc] = useState(false);
  const [pendingRenameAttachment, setPendingRenameAttachment] = useState<{
    reminder: HomeReminderRecord;
    doc?: HomeDocumentRecord;
    isQuietanza?: boolean;
    titleInput: string;
  } | null>(null);
  const [renamingAttachment, setRenamingAttachment] = useState(false);

  const quietanzaInputRef = useRef<HTMLInputElement | null>(null);
  const quietanzaTargetRef = useRef<HomeReminderRecord | null>(null);
  const renewQuietanzaInputRef = useRef<HTMLInputElement | null>(null);
  const modalDocInputRef = useRef<HTMLInputElement | null>(null);
  const linkedDocInputRef = useRef<HTMLInputElement | null>(null);
  const linkedDocTargetRef = useRef<HomeReminderRecord | null>(null);

  const [showAmazonReturnModal, setShowAmazonReturnModal] = useState(false);
  const [amazonItemName, setAmazonItemName] = useState('');
  const [amazonStartDate, setAmazonStartDate] = useState(todayIso);
  const [amazonLeadMonths, setAmazonLeadMonths] = useState('3');
  const [amazonNotifyEmail, setAmazonNotifyEmail] = useState(true);
  const [amazonNotifyWhatsapp, setAmazonNotifyWhatsapp] = useState(true);
  const [amazonNotes, setAmazonNotes] = useState('');
  const [savingAmazonReturn, setSavingAmazonReturn] = useState(false);

  const [notice, setNotice] = useState<{ tone: 'ok' | 'err' | 'info'; text: string } | null>(null);

  // Quick Reminder Creator states
  const [qTitle, setQTitle] = useState('');
  const [qNotes, setQNotes] = useState('');
  const [qPresetKey, setQPresetKey] = useState<
    '1h' | '3h' | '6h' | '12h' | 'tomorrow' | 'months' | 'custom'
  >('tomorrow');
  const [qAlertStartDate, setQAlertStartDate] = useState(() => addDaysToIso(todayIso, 1));
  const [qDueTime, setQDueTime] = useState('09:00');
  const [qTargetAtMsOverride, setQTargetAtMsOverride] = useState<number | null>(null);
  const [qRepeatDaily, setQRepeatDaily] = useState(false);
  const [qPostponeEnabled, setQPostponeEnabled] = useState(false);
  const [qPostponeMonths, setQPostponeMonths] = useState('3');
  const [qNotifyEmail, setQNotifyEmail] = useState(false);
  const [qNotifyWhatsapp, setQNotifyWhatsapp] = useState(true);
  const [qSaving, setQSaving] = useState(false);
  const [showQuickForm, setShowQuickForm] = useState(false);
  const [showPresetsStrip, setShowPresetsStrip] = useState(false);

  const qTitleInputRef = useRef<HTMLInputElement | null>(null);
  const qNotesInputRef = useRef<HTMLInputElement | null>(null);
  const qDateInputRef = useRef<HTMLInputElement | null>(null);
  const qFocusedInputKindRef = useRef<'title' | 'notes' | null>(null);

  const [savingCfg, setSavingCfg] = useState(false);
  const [verifyingWhatsappBot, setVerifyingWhatsappBot] = useState(false);

  // Form states
  const [fPresetKey, setFPresetKey] = useState<string | null>(null);
  const [fTitle, setFTitle] = useState('');
  const [fCategory, setFCategory] = useState<ReminderCategory>('auto_manutenzione');
  const [fStartDate, setFStartDate] = useState(todayIso);
  const [fDurationYears, setFDurationYears] = useState('1');
  const [fDurationMonths, setFDurationMonths] = useState('0');
  const [fDurationDays, setFDurationDays] = useState('0');
  const [fIsQuick, setFIsQuick] = useState(false);
  const [fDueTime, setFDueTime] = useState('');
  const [fAlertStartDate, setFAlertStartDate] = useState(() => addDaysToIso(todayIso, 1));
  const [fRepeatDaily, setFRepeatDaily] = useState(false);
  const [fPostponeEnabled, setFPostponeEnabled] = useState(false);
  const [fPostponeMonths, setFPostponeMonths] = useState('3');
  const [fTrackKm, setFTrackKm] = useState(false);
  const [fStartKm, setFStartKm] = useState(
    carProfile.currentKm !== undefined ? String(carProfile.currentKm) : '150000'
  );
  const [fIntervalKm, setFIntervalKm] = useState('15000');
  const [fNotifyEnabled, setFNotifyEnabled] = useState(true);
  const [fLeadMonths, setFLeadMonths] = useState('2');
  const [fLeadDays, setFLeadDays] = useState('0');
  const [fNotifyEmail, setFNotifyEmail] = useState(false);
  const [fNotifyWhatsapp, setFNotifyWhatsapp] = useState(true);
  const [fRenewable, setFRenewable] = useState(true);
  const [fPaidPriceEur, setFPaidPriceEur] = useState('');
  const [fBankName, setFBankName] = useState('');
  const [fVehiclePlate, setFVehiclePlate] = useState('');
  const [fCapacityPct, setFCapacityPct] = useState('');
  const [fCapacityCheckedDate, setFCapacityCheckedDate] = useState('');
  const [fNotes, setFNotes] = useState('');
  const [fLinks, setFLinks] = useState<ReminderLink[]>([]);
  const [fLinkUrlInput, setFLinkUrlInput] = useState('');
  const [fLinkLabelInput, setFLinkLabelInput] = useState('');
  const [fLinkError, setFLinkError] = useState<string | null>(null);
  const [fPendingFiles, setFPendingFiles] = useState<File[]>([]);

  const enrichedReminders = useMemo<EnrichedReminderEntry[]>(() => {
    return reminders
      .map((r) => ({
        reminder: r,
        lifecycle: computeReminderLifecycle(r, todayIso, carProfile.currentKm, nowMs),
      }))
      .sort((a, b) => {
        if (a.reminder.completed !== b.reminder.completed) {
          return a.reminder.completed ? 1 : -1;
        }
        const aUrgent = a.lifecycle.isOverdue || Boolean(a.lifecycle.isQuickTriggered);
        const bUrgent = b.lifecycle.isOverdue || Boolean(b.lifecycle.isQuickTriggered);
        if (aUrgent !== bUrgent) {
          return aUrgent ? -1 : 1;
        }
        if (a.lifecycle.isInWarningWindow !== b.lifecycle.isInWarningWindow) {
          return a.lifecycle.isInWarningWindow ? -1 : 1;
        }
        if (a.reminder.isQuick && b.reminder.isQuick) {
          const aMs = a.reminder.targetAtMs ?? Number.MAX_SAFE_INTEGER;
          const bMs = b.reminder.targetAtMs ?? Number.MAX_SAFE_INTEGER;
          if (aMs !== bMs) return aMs - bMs;
        }
        return a.lifecycle.remainingDays - b.lifecycle.remainingDays;
      });
  }, [reminders, todayIso, carProfile.currentKm, nowMs]);

  const warningItems = useMemo(
    () => enrichedReminders.filter((x) => x.lifecycle.isInWarningWindow),
    [enrichedReminders]
  );

  const triggeredQuickItems = useMemo(
    () =>
      enrichedReminders.filter(
        (x) => x.reminder.isQuick && !x.reminder.completed && x.lifecycle.isQuickTriggered
      ),
    [enrichedReminders]
  );

  useEffect(() => {
    if (triggeredQuickItems.length === 0) return;
    for (const { reminder } of triggeredQuickItems) {
      if (notifiedQuickSessionRef.current.has(reminder.id)) continue;
      notifiedQuickSessionRef.current.add(reminder.id);
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        typeof reminder.targetAtMs === 'number' &&
        nowMs - reminder.targetAtMs < 30 * 60_000
      ) {
        try {
          new Notification(`Promemoria: ${reminder.title}`, {
            body: reminder.notes || (reminder.repeatDaily ? 'Promemoria giornaliero attivo' : 'Promemoria rapido scattato'),
            tag: `myhome-quick-${reminder.id}`,
          });
        } catch {
          // ignore Notification error in restricted contexts
        }
      }
    }
  }, [triggeredQuickItems, nowMs]);

  const dueTodayItems = useMemo(
    () => enrichedReminders.filter((x) => x.lifecycle.needsNotificationToday),
    [enrichedReminders]
  );

  const attachmentContextByReminderId = useMemo(() => {
    const map = new Map<
      string,
      {
        qMeta: ResolvedQuietanzaInfo | null;
        linkedDocs: HomeDocumentRecord[];
        hasPinnedDoc: boolean;
        searchTerms: string;
      }
    >();
    for (const r of reminders) {
      const qMeta = resolveReminderQuietanza(r, carDocuments, allDocuments);
      const rawLinkedDocs = getLinkedDocumentsForReminder(
        allDocuments,
        r.id,
        r.quietanzaDocId,
        r.sourceDocId
      );
      const linkedDocs = qMeta?.linkedDoc?.id
        ? rawLinkedDocs.filter((d) => d.id !== qMeta.linkedDoc!.id)
        : rawLinkedDocs;
      const hasPinnedDoc = Boolean(qMeta?.isPinned || linkedDocs.some((d) => d.pinned));
      const searchTerms = [
        hasPinnedDoc ? 'preferito preferiti' : '',
        qMeta?.fileName || '',
        ...linkedDocs.map((d) => resolveDocumentDisplayFileName(d.title, d.fileName)),
      ]
        .filter(Boolean)
        .join(' ');
      map.set(r.id, { qMeta, linkedDocs, hasPinnedDoc, searchTerms });
    }
    return map;
  }, [reminders, carDocuments, allDocuments]);

  const pinnedReminderIds = useMemo(() => {
    const set = new Set<string>();
    for (const [id, ctx] of attachmentContextByReminderId.entries()) {
      if (ctx.hasPinnedDoc) set.add(id);
    }
    return set;
  }, [attachmentContextByReminderId]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredItems = useMemo(() => {
    const filtered = enrichedReminders.filter(({ reminder, lifecycle }) => {
      if (filterCategory === 'completati') {
        if (!reminder.completed) return false;
      } else if (reminder.completed) {
        return false;
      }
      if (
        filterCategory === 'in_scadenza' &&
        !(lifecycle.isInWarningWindow || lifecycle.isOverdue || lifecycle.isQuickTriggered)
      ) {
        return false;
      }
      if (filterCategory === 'preferiti' && !pinnedReminderIds.has(reminder.id)) {
        return false;
      }
      if (filterCategory === 'rapidi' && !reminder.isQuick) {
        return false;
      }
      if (
        filterCategory !== 'all' &&
        filterCategory !== 'in_scadenza' &&
        filterCategory !== 'preferiti' &&
        filterCategory !== 'rapidi' &&
        filterCategory !== 'completati' &&
        reminder.category !== filterCategory
      ) {
        return false;
      }
      if (normalizedQuery) {
        const catLabel = REMINDER_CATEGORY_META[reminder.category]?.label || '';
        const attachTerms = attachmentContextByReminderId.get(reminder.id)?.searchTerms || '';
        const haystack = [
          reminder.title,
          reminder.notes,
          catLabel,
          attachTerms,
          reminder.isQuick ? 'promemoria rapido' : '',
          reminder.repeatDaily ? 'ripeti ogni giorno giornaliero' : '',
          ...(reminder.links || []).flatMap((l) => [l.label, l.url]),
          formatIsoToItDate(lifecycle.dueDateIso),
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });

    if (sort.key === 'urgency' && sort.dir === 'asc') {
      return filtered;
    }

    const dirMult = sort.dir === 'asc' ? 1 : -1;
    const getDueSortMs = (entry: EnrichedReminderEntry) => {
      if (entry.reminder.isQuick && typeof entry.reminder.targetAtMs === 'number') {
        return entry.reminder.targetAtMs;
      }
      return nowMs + entry.lifecycle.remainingDays * 86_400_000;
    };

    return [...filtered].sort((a, b) => {
      if (sort.key === 'urgency') {
        if (a.reminder.completed !== b.reminder.completed) {
          return a.reminder.completed ? 1 : -1;
        }
        const rank = (x: EnrichedReminderEntry) =>
          x.lifecycle.isOverdue || Boolean(x.lifecycle.isQuickTriggered)
            ? 2
            : x.lifecycle.isInWarningWindow
              ? 1
              : 0;
        const rDiff = rank(a) - rank(b);
        if (rDiff !== 0) return rDiff;
        return b.lifecycle.remainingDays - a.lifecycle.remainingDays;
      }
      if (sort.key === 'due_date') {
        return (getDueSortMs(a) - getDueSortMs(b)) * dirMult;
      }
      if (sort.key === 'progress') {
        return (a.lifecycle.effectiveProgressPct - b.lifecycle.effectiveProgressPct) * dirMult;
      }
      return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' }) * dirMult;
    });
  }, [
    enrichedReminders,
    filterCategory,
    normalizedQuery,
    pinnedReminderIds,
    attachmentContextByReminderId,
    sort,
    nowMs,
  ]);

  const desktopCompletedItems = useMemo(() => {
    const list = enrichedReminders.filter(({ reminder, lifecycle }) => {
      if (!reminder.completed) return false;
      if (normalizedQuery) {
        const catLabel = REMINDER_CATEGORY_META[reminder.category]?.label || '';
        const attachTerms = attachmentContextByReminderId.get(reminder.id)?.searchTerms || '';
        const haystack = [
          reminder.title,
          reminder.notes,
          catLabel,
          attachTerms,
          reminder.isQuick ? 'promemoria rapido' : '',
          ...(reminder.links || []).flatMap((l) => [l.label, l.url]),
          formatIsoToItDate(lifecycle.dueDateIso),
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedQuery)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const dA = a.reminder.completedDate || '';
      const dB = b.reminder.completedDate || '';
      if (dA !== dB) return dB.localeCompare(dA);
      return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' });
    });
  }, [enrichedReminders, normalizedQuery, attachmentContextByReminderId]);

  const availablePresets = useMemo(
    () => getAvailableReminderPresets(reminders),
    [reminders]
  );

  const quickLinkTarget = useMemo(
    () => (quickLinkTargetId ? reminders.find((r) => r.id === quickLinkTargetId) || null : null),
    [quickLinkTargetId, reminders]
  );

  const isMortgageForm = !fIsQuick && (fCategory === 'casa_mutuo' || fPresetKey === 'mortgage_30y');
  const isBatteryForm =
    !fIsQuick &&
    (fPresetKey === 'car_battery' || /\bbatteria\b/i.test(fTitle) || fCapacityPct.trim().length > 0);
  const isKmRelevantForm = !fIsQuick && ((fCategory === 'auto_manutenzione' && !isBatteryForm) || fTrackKm);
  const isRenewableRelevantForm =
    !fIsQuick &&
    ((fCategory !== 'casa_mutuo' && fCategory !== 'reso_garanzia') || fRenewable);
  const isInsuranceForm =
    !fIsQuick &&
    (fPresetKey === 'car_insurance' ||
      isCarInsuranceReminder({ title: fTitle, category: fCategory }));

  const isCarVehicleForm =
    !fIsQuick &&
    (fCategory === 'auto_manutenzione' || fCategory === 'auto_pagamento') &&
    fPresetKey !== 'car_patente' &&
    !/\bpatente\b/i.test(fTitle);

  function handleFormCategoryChange(nextCategory: ReminderCategory) {
    setFCategory(nextCategory);
    if (nextCategory !== 'auto_manutenzione') {
      setFTrackKm(false);
      if (!/\bbatteria\b/i.test(fTitle)) {
        setFCapacityPct('');
        setFCapacityCheckedDate('');
      }
    }
    if (nextCategory === 'auto_manutenzione' || nextCategory === 'auto_pagamento') {
      if (!fVehiclePlate.trim() && fPresetKey !== 'car_patente' && !/\bpatente\b/i.test(fTitle)) {
        setFVehiclePlate((carProfile.plate || '').trim().toUpperCase());
      }
    } else {
      setFVehiclePlate('');
    }
    if (nextCategory === 'casa_mutuo' || nextCategory === 'reso_garanzia') {
      setFRenewable(false);
    } else if (!editingId) {
      setFRenewable(nextCategory !== 'altro');
    }
    if (nextCategory !== 'casa_mutuo') {
      setFBankName('');
    }
  }

  function applyPresetToForm(preset: ReminderTemplatePreset) {
    const built = preset.build(todayIso, carProfile);
    const isVehiclePreset =
      preset.key !== 'car_patente' &&
      (built.category === 'auto_manutenzione' || built.category === 'auto_pagamento');
    const resolvedPlate = isVehiclePreset
      ? (built.vehiclePlate || carProfile.plate || '').trim().toUpperCase()
      : '';
    setFPresetKey(preset.key);
    setFTitle(preset.key === 'amazon_return' ? '' : built.title);
    setFCategory(built.category);
    setFStartDate(built.startDate);
    setFDurationYears(String(built.durationYears ?? 0));
    setFDurationMonths(String(built.durationMonths ?? 0));
    setFDurationDays(String(built.durationDays ?? 0));
    setFIsQuick(Boolean(built.isQuick));
    setFDueTime(built.dueTime || '');
    setFAlertStartDate(built.alertStartDate || built.startDate || todayIso);
    setFRepeatDaily(Boolean(built.repeatDaily));
    setFPostponeEnabled(Boolean(built.postponeMonths && built.postponeMonths > 0));
    setFPostponeMonths(
      String(built.postponeMonths && built.postponeMonths > 0 ? built.postponeMonths : 3)
    );
    setFTrackKm(Boolean(built.trackKm));
    setFStartKm(built.startKm !== undefined ? String(built.startKm) : '150000');
    setFIntervalKm(built.intervalKm !== undefined ? String(built.intervalKm) : '15000');
    setFNotifyEnabled(built.notifyEnabled);
    setFLeadMonths(String(built.leadMonths));
    setFLeadDays(String(built.leadDays));
    setFNotifyEmail(built.notifyEmail);
    setFNotifyWhatsapp(built.notifyWhatsapp);
    setFRenewable(built.renewable);
    setFPaidPriceEur(typeof built.paidPriceEur === 'number' ? String(built.paidPriceEur) : '');
    setFBankName(built.bankName || '');
    setFVehiclePlate(resolvedPlate);
    setFCapacityPct(built.capacityPct !== undefined ? String(built.capacityPct) : '');
    setFCapacityCheckedDate(built.capacityCheckedDate || '');
    setFNotes(built.notes || '');
    setFLinks(built.links || []);
    setFLinkUrlInput('');
    setFLinkLabelInput('');
    setFLinkError(null);
    setFPendingFiles([]);
  }

  function openNewForm(preset?: ReminderTemplatePreset, prefillTitle?: string) {
    setEditingId(null);
    if (preset) {
      applyPresetToForm(preset);
    } else {
      setFPresetKey(null);
      setFTitle(prefillTitle || '');
      setFCategory('auto_manutenzione');
      setFStartDate(todayIso);
      setFDurationYears('1');
      setFDurationMonths('0');
      setFDurationDays('0');
      setFIsQuick(false);
      setFDueTime('');
      setFAlertStartDate(addDaysToIso(todayIso, 1));
      setFRepeatDaily(false);
      setFPostponeEnabled(false);
      setFPostponeMonths('3');
      setFTrackKm(false);
      setFStartKm(carProfile.currentKm !== undefined ? String(carProfile.currentKm) : '150000');
      setFIntervalKm('15000');
      setFNotifyEnabled(true);
      setFLeadMonths('2');
      setFLeadDays('0');
      setFNotifyEmail(false);
      setFNotifyWhatsapp(true);
      setFRenewable(true);
      setFPaidPriceEur('');
      setFBankName('');
      setFVehiclePlate((carProfile.plate || '').trim().toUpperCase());
      setFCapacityPct('');
      setFCapacityCheckedDate('');
      setFNotes('');
      setFLinks([]);
      setFLinkUrlInput('');
      setFLinkLabelInput('');
      setFLinkError(null);
      setFPendingFiles([]);
    }
    setShowForm(true);
  }

  function openEditForm(item: HomeReminderRecord) {
    const isBattery = /\bbatteria\b/i.test(item.title);
    const fallbackCap = isBattery ? carProfile.batteryCapacityPct : undefined;
    const fallbackCapDate = isBattery
      ? normalizeReminderDateIso(carProfile.batteryCapacityDate)
      : '';
    setEditingId(item.id);
    setFPresetKey(null);
    setFTitle(item.title);
    setFCategory(item.category);
    setFStartDate(item.startDate);
    setFDurationYears(String(item.durationYears ?? 0));
    setFDurationMonths(String(item.durationMonths ?? 0));
    setFDurationDays(String(item.durationDays ?? 0));
    setFIsQuick(Boolean(item.isQuick));
    setFDueTime(item.dueTime || '');
    setFAlertStartDate(item.alertStartDate || item.customEndDate || item.startDate);
    setFRepeatDaily(Boolean(item.repeatDaily));
    setFPostponeEnabled(Boolean(item.postponeMonths && item.postponeMonths > 0));
    setFPostponeMonths(
      String(item.postponeMonths && item.postponeMonths > 0 ? item.postponeMonths : 3)
    );
    setFTrackKm(Boolean(item.trackKm));
    setFStartKm(item.startKm !== undefined ? String(item.startKm) : '');
    setFIntervalKm(item.intervalKm !== undefined ? String(item.intervalKm) : '15000');
    setFNotifyEnabled(item.notifyEnabled);
    setFLeadMonths(String(item.leadMonths));
    setFLeadDays(String(item.leadDays));
    setFNotifyEmail(item.notifyEmail);
    setFNotifyWhatsapp(item.notifyWhatsapp);
    setFRenewable(item.renewable);
    setFPaidPriceEur(typeof item.paidPriceEur === 'number' ? String(item.paidPriceEur) : '');
    setFBankName(item.bankName || '');
    const isCarVehicleItem =
      !item.isQuick &&
      (item.category === 'auto_manutenzione' || item.category === 'auto_pagamento') &&
      !/\bpatente\b/i.test(item.title);
    setFVehiclePlate(
      item.vehiclePlate ||
        (isCarVehicleItem ? (carProfile.plate || '').trim().toUpperCase() : '')
    );
    setFCapacityPct(
      item.capacityPct !== undefined
        ? String(item.capacityPct)
        : fallbackCap !== undefined
          ? String(fallbackCap)
          : ''
    );
    setFCapacityCheckedDate(item.capacityCheckedDate || fallbackCapDate || '');
    setFNotes(item.notes || '');
    setFLinks(item.links ? [...item.links] : []);
    setFLinkUrlInput('');
    setFLinkLabelInput('');
    setFLinkError(null);
    setFPendingFiles([]);
    setShowForm(true);
  }

  function captureDesktopFocusedInputAndPreventBlur(e: React.SyntheticEvent) {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active === qTitleInputRef.current) {
      qFocusedInputKindRef.current = 'title';
    } else if (active === qNotesInputRef.current) {
      qFocusedInputKindRef.current = 'notes';
    } else {
      qFocusedInputKindRef.current = null;
    }
    e.preventDefault();
  }

  function restoreDesktopKeyboardIfNeeded() {
    const kind = qFocusedInputKindRef.current;
    qFocusedInputKindRef.current = null;
    const target =
      kind === 'notes'
        ? qNotesInputRef.current
        : kind === 'title'
          ? qTitleInputRef.current
          : null;
    if (target && document.activeElement !== target) {
      target.focus({ preventScroll: true });
    }
  }

  const keepDesktopKeyboardProps = {
    onPointerDown: captureDesktopFocusedInputAndPreventBlur,
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  };

  function applyQuickHoursPreset(
    hours: number,
    presetKey: '1h' | '3h' | '6h' | '12h'
  ) {
    const cleanHours = Math.max(1, Math.min(720, Math.round(hours)));
    const targetDt = new Date(Date.now() + cleanHours * 3_600_000);
    setQPresetKey(presetKey);
    setQAlertStartDate(toLocalIsoDate(targetDt));
    setQDueTime(formatTimeHHMM(targetDt));
    setQTargetAtMsOverride(targetDt.getTime());
    restoreDesktopKeyboardIfNeeded();
  }

  function applyQuickTomorrowPreset() {
    const tomorrowIso = addDaysToIso(todayIso, 1);
    setQPresetKey('tomorrow');
    setQAlertStartDate(tomorrowIso);
    setQDueTime((prev) => (prev && qPresetKey === 'tomorrow' ? prev : '09:00'));
    setQTargetAtMsOverride(null);
    restoreDesktopKeyboardIfNeeded();
  }

  function applyQuickMonthsPreset(months: number) {
    const cleanMonths = Math.max(1, Math.min(60, Math.round(months || 3)));
    const nextIso = addMonthsToIso(todayIso, cleanMonths);
    setQPresetKey('months');
    setQAlertStartDate(nextIso);
    setQDueTime((prev) =>
      prev && (qPresetKey === 'tomorrow' || qPresetKey === 'months') ? prev : '09:00'
    );
    setQTargetAtMsOverride(null);
    setQPostponeMonths(String(cleanMonths));
    setQPostponeEnabled(true);
    restoreDesktopKeyboardIfNeeded();
  }

  async function handleAddQuickReminderDirect(payload: Omit<HomeReminderRecord, 'id'>) {
    if (readOnly) return;
    setNotice(null);
    await onAddReminder(payload);
    setNowMs(Date.now());
    const startIso = normalizeReminderDateIso(payload.alertStartDate) || todayIso;
    setNotice({
      tone: 'ok',
      text: `Promemoria rapido "${payload.title}" salvato (${
        startIso === todayIso ? 'parte oggi' : `parte dal ${formatIsoToItDate(startIso)}`
      }${payload.dueTime ? ` alle ${payload.dueTime}` : ''}${
        payload.repeatDaily ? ' · ripete ogni giorno' : ''
      }${payload.postponeMonths ? ` · posticipabile +${payload.postponeMonths}m` : ''}).`,
    });
  }

  async function handleRestoreReminderSnapshot(snapshot: HomeReminderRecord) {
    if (readOnly) return;
    const { id, ...rest } = snapshot;
    await onUpdateReminder(id, rest);
    setNowMs(Date.now());
    setNotice({
      tone: 'info',
      text: `Modifica annullata per "${snapshot.title}".`,
    });
  }

  async function handleSubmitQuickReminder(e: React.FormEvent) {
    e.preventDefault();
    if (!qTitle.trim() || readOnly) return;
    const now = Date.now();
    const alertStartIso = normalizeReminderDateIso(qAlertStartDate) || todayIso;
    const normTime = normalizeTimeHHMM(qDueTime) || undefined;
    const computedTargetMs =
      qTargetAtMsOverride && qTargetAtMsOverride > now - 60_000
        ? qTargetAtMsOverride
        : computeLocalTargetMs(alertStartIso, normTime || '09:00');

    const parsedPostponeMonths = qPostponeEnabled
      ? Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)))
      : undefined;

    const payload: Omit<HomeReminderRecord, 'id'> = {
      title: qTitle.trim().slice(0, 80),
      category: inferSmartCarCategoryForQuickReminder(qTitle, qNotes, carProfile.plate),
      startDate: todayIso,
      durationYears: 0,
      durationMonths: 0,
      durationDays: 0,
      customEndDate: alertStartIso,
      isQuick: true,
      dueTime: normTime,
      targetAtMs: computedTargetMs,
      createdAtMs: now,
      alertStartDate: alertStartIso,
      repeatDaily: qRepeatDaily,
      ...(parsedPostponeMonths ? { postponeMonths: parsedPostponeMonths } : {}),
      notifyEnabled: true,
      leadMonths: 0,
      leadDays: 0,
      notifyEmail: qNotifyEmail,
      notifyWhatsapp: qNotifyWhatsapp,
      renewable: false,
      completed: false,
      renewalCount: 0,
      notes: qNotes.trim().slice(0, 240) || undefined,
    };

    setQSaving(true);
    setNotice(null);
    try {
      await onAddReminder(payload);
      setNowMs(Date.now());
      setQTitle('');
      setQNotes('');
      if (qPresetKey === '1h' || qPresetKey === '3h' || qPresetKey === '6h' || qPresetKey === '12h') {
        const hrs = qPresetKey === '1h' ? 1 : qPresetKey === '3h' ? 3 : qPresetKey === '6h' ? 6 : 12;
        applyQuickHoursPreset(hrs, qPresetKey);
      } else if (qPresetKey === 'tomorrow') {
        setQAlertStartDate(addDaysToIso(todayIso, 1));
        setQTargetAtMsOverride(null);
      } else if (qPresetKey === 'months') {
        const m = Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)));
        setQAlertStartDate(addMonthsToIso(todayIso, m));
        setQTargetAtMsOverride(null);
      }
      setNotice({
        tone: 'ok',
        text: `Promemoria rapido "${payload.title}" salvato (${
          alertStartIso === todayIso ? 'parte oggi' : `parte dal ${formatIsoToItDate(alertStartIso)}`
        }${normTime ? ` alle ${normTime}` : ''}${qRepeatDaily ? ' · ripete ogni giorno' : ''}${
          parsedPostponeMonths ? ` · posticipabile +${parsedPostponeMonths}m` : ''
        }).`,
      });
    } finally {
      setQSaving(false);
    }
  }

  async function handleSnoozeQuickOneHour(
    item: HomeReminderRecord,
    onAfterConfirm?: () => void
  ) {
    if (readOnly) return;
    const { id, ...rest } = item;
    const nextDt = new Date(Date.now() + 3_600_000);
    const nextIso = toLocalIsoDate(nextDt);
    const nextTime = formatTimeHHMM(nextDt);
    await onUpdateReminder(id, {
      ...rest,
      alertStartDate: nextIso,
      customEndDate: nextIso,
      dueTime: nextTime,
      targetAtMs: nextDt.getTime(),
      lastNotifiedDate: undefined,
    });
    notifiedQuickSessionRef.current.delete(id);
    setNowMs(Date.now());
    onAfterConfirm?.();
    setNotice({
      tone: 'info',
      text: `"${item.title}" rimandato di 1 ora (alle ${nextTime}).`,
    });
  }

  function requestSnoozeQuickOneHour(
    item: HomeReminderRecord,
    onAfterConfirm?: () => void
  ) {
    if (readOnly) return;
    setPendingConfirmAction({
      kind: 'snooze_1h',
      item,
      onAfterConfirm,
    });
  }

  function openPostponeModal(item: HomeReminderRecord) {
    if (readOnly) return;
    setPendingPostponeTarget(item);
    setPostponeModalMonths(
      String(item.postponeMonths && item.postponeMonths > 0 ? item.postponeMonths : 3)
    );
    setPostponeModalSaveDefault(true);
  }

  async function handlePostponeReminderMonths(
    item: HomeReminderRecord,
    months: number,
    options?: {
      saveDefaultPostponeMonths?: boolean;
      onAfterConfirm?: () => void;
    }
  ) {
    if (readOnly) return;
    const cleanMonths = Math.max(1, Math.min(60, Math.round(months || 1)));
    const nextPayload = computePostponedReminderUpdate(item, cleanMonths, todayIso, {
      saveDefaultPostponeMonths: options?.saveDefaultPostponeMonths,
    });
    const nextDueIso = previewPostponedReminderDateIso(item, cleanMonths, todayIso);
    await onUpdateReminder(item.id, nextPayload);
    notifiedQuickSessionRef.current.delete(item.id);
    setNowMs(Date.now());
    options?.onAfterConfirm?.();
    setNotice({
      tone: 'ok',
      text: `"${item.title}" posticipato di ${cleanMonths} ${
        cleanMonths === 1 ? 'mese' : 'mesi'
      } (prossimo avviso: ${formatIsoToItDate(nextDueIso)}).`,
    });
  }

  function requestPostponeReminderMonths(
    item: HomeReminderRecord,
    months: number,
    onAfterConfirm?: () => void
  ) {
    if (readOnly) return;
    setPendingConfirmAction({
      kind: 'postpone_months',
      item,
      months: Math.max(1, Math.min(60, Math.round(months || 1))),
      onAfterConfirm,
    });
  }

  function openAmazonReturnModal() {
    if (readOnly) return;
    setAmazonItemName('');
    setAmazonStartDate(todayIso);
    setAmazonLeadMonths('3');
    setAmazonNotifyEmail(true);
    setAmazonNotifyWhatsapp(true);
    setAmazonNotes('');
    setShowAmazonReturnModal(true);
  }

  async function handleSubmitAmazonReturn(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    const cleanName = amazonItemName.trim();
    if (!cleanName) {
      setNotice({
        tone: 'err',
        text: "Inserisci il nome dell'articolo da restituire su Amazon.",
      });
      return;
    }
    const cleanStart = normalizeReminderDateIso(amazonStartDate) || todayIso;
    const preset = REMINDER_PRESETS.find((p) => p.key === 'amazon_return');
    const basePayload = preset
      ? preset.build(cleanStart, carProfile, cleanName)
      : {
          title: `Restituzione Amazon · ${cleanName}`.slice(0, 80),
          category: 'reso_garanzia' as ReminderCategory,
          startDate: cleanStart,
          durationYears: 2,
          durationMonths: 0,
          durationDays: 0,
          notifyEnabled: true,
          leadMonths: 3,
          leadDays: 0,
          notifyEmail: true,
          notifyWhatsapp: true,
          renewable: false,
          completed: false,
          renewalCount: 0,
          notes: undefined,
        };
    const leadM = Math.max(0, Math.min(24, Number(amazonLeadMonths) || 0));
    const hasChannels = amazonNotifyEmail || amazonNotifyWhatsapp;
    const payload: Omit<HomeReminderRecord, 'id'> = {
      ...basePayload,
      startDate: cleanStart,
      notifyEnabled: hasChannels,
      leadMonths: leadM,
      leadDays: 0,
      notifyEmail: amazonNotifyEmail,
      notifyWhatsapp: amazonNotifyWhatsapp,
      notes: amazonNotes.trim() || undefined,
    };

    setSavingAmazonReturn(true);
    setNotice(null);
    try {
      await onAddReminder(payload);
      const dueIso = computeReminderLifecycle(
        { id: 'preview', ...payload },
        cleanStart,
        carProfile.currentKm
      ).dueDateIso;
      setShowAmazonReturnModal(false);
      setAmazonItemName('');
      setAmazonNotes('');
      setNotice({
        tone: 'ok',
        text: `"${payload.title}" creato (scadenza 2 anni il ${formatIsoToItDate(dueIso)}${
          hasChannels ? ` · avviso ${leadM} mesi prima` : ''
        }).`,
      });
    } finally {
      setSavingAmazonReturn(false);
    }
  }

  function handleQuickAddPreset(preset: ReminderTemplatePreset) {
    if (readOnly) return;
    if (preset.key === 'amazon_return') {
      openAmazonReturnModal();
      return;
    }
    openNewForm(preset);
  }

  function resolveReminderDocCategory(category: ReminderCategory): HomeDocumentCategory {
    if (category === 'casa_mutuo') return 'Casa & Mutuo';
    if (category === 'auto_pagamento') return 'Assicurazioni';
    if (category === 'auto_manutenzione') return 'Auto & Veicoli';
    if (category === 'reso_garanzia') return 'Acquisti & Garanzie';
    return 'Altro';
  }

  async function uploadDocumentForReminder(
    reminderId: string,
    meta: {
      title: string;
      category: ReminderCategory;
      startDate: string;
      bankName?: string;
      notes?: string;
      sourceCarDeadlineKey?: HomeReminderRecord['sourceCarDeadlineKey'];
    },
    file: File
  ): Promise<HomeDocumentRecord | null> {
    if (file.size > MAX_CLOUD_FILE_BYTES) {
      setNotice({
        tone: 'err',
        text: `"${file.name}" supera il limite di ${formatFileSize(MAX_CLOUD_FILE_BYTES)}.`,
      });
      return null;
    }
    if (!onUploadLinkedDocument) {
      setNotice({
        tone: 'err',
        text: 'Archivio documenti non disponibile al momento.',
      });
      return null;
    }
    const baseFileName = file.name.replace(/\.[^/.]+$/, '').trim();
    const isCarDoc = isCarRelatedReminder(meta, carProfile.plate);
    let extractedText = '';
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (isPdf && isCarDoc) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        extractedText = (await extractPdfTextFromBytes(bytes, 10)).trim();
      } catch {
        extractedText = '';
      }
    }
    const carDocMeta = isCarDoc
      ? inferCarDocMetaForReminder(meta, carProfile.plate)
      : null;
    const parsedCar = isCarDoc
      ? parseCarDocumentText(
          extractedText || [meta.title, meta.notes].filter(Boolean).join('\n'),
          file.name,
          carDocMeta?.slotType || inferCarDocumentSlot(file.name, extractedText, 'altro')
        )
      : null;

    return await onUploadLinkedDocument(
      {
        title: (baseFileName || `Allegato ${meta.title}`).slice(0, 120),
        category: carDocMeta ? carDocMeta.category : resolveReminderDocCategory(meta.category),
        provider:
          meta.bankName?.trim() ||
          parsedCar?.provider ||
          (isCarDoc
            ? carProfile.insuranceCompany || `${carProfile.brand} ${carProfile.plate}`
            : meta.category === 'casa_mutuo'
              ? 'Mutuo Casa'
              : REMINDER_CATEGORY_META[meta.category]?.shortLabel || 'Promemoria'),
        issueDate: parsedCar?.issueDate || normalizeReminderDateIso(meta.startDate) || todayIso,
        expiryDate: parsedCar?.expiryDate,
        referenceCode: carDocMeta
          ? carDocMeta.referenceCode
          : buildArticleDocumentRef(reminderId, 'altro'),
        linkedReminderId: reminderId,
        pinned: false,
        notes: `Documento allegato al promemoria (${meta.title})`,
      },
      file,
      extractedText ? { extractedText } : undefined
    );
  }

  async function handleAttachReminderDocument(item: HomeReminderRecord, file: File) {
    if (readOnly) return;
    setUploadingDocReminderId(item.id);
    setNotice(null);
    try {
      const uploaded = await uploadDocumentForReminder(item.id, item, file);
      if (uploaded) {
        const readableName = resolveDocumentDisplayFileName(
          uploaded.title,
          uploaded.fileName,
          file.name
        );
        setOpenAttachmentsIds((prev) => ({ ...prev, [item.id]: true }));
        setNotice({
          tone: 'ok',
          text: `Documento "${readableName}" allegato a "${item.title}" e salvato in Documenti.`,
        });
      }
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore durante il caricamento del documento.',
      });
    } finally {
      setUploadingDocReminderId(null);
    }
  }

  function handlePreviewLinkedDocument(item: HomeReminderRecord, linkedDoc: HomeDocumentRecord) {
    if (!linkedDoc.attachmentKey) {
      setNotice({
        tone: 'err',
        text: 'File del documento non trovato in archivio.',
      });
      return;
    }
    const readableName = resolveDocumentDisplayFileName(
      linkedDoc.fileName,
      linkedDoc.title,
      'Documento'
    );
    const displayDocName = resolveDocumentDisplayFileName(
      linkedDoc.title,
      linkedDoc.fileName,
      item.title
    );
    setPreviewTarget({
      title: displayDocName,
      subtitle: [
        item.title,
        linkedDoc.provider || null,
        readableName !== displayDocName ? readableName : null,
      ]
        .filter(Boolean)
        .join(' · '),
      attachmentKey: linkedDoc.attachmentKey,
      fileName: readableName,
      mimeType: linkedDoc.fileMime,
      sharePayload: buildDocumentSharePayload(linkedDoc),
      readOnly,
    });
  }

  async function handleUnlinkLinkedDoc(item: HomeReminderRecord, targetDoc: HomeDocumentRecord) {
    if (readOnly || !onUnlinkLinkedDocument) return;
    setDeletingLinkedDoc(true);
    setNotice(null);
    try {
      await onUnlinkLinkedDocument(item.id, targetDoc.id);
      if (pendingDeleteLinkedDoc?.doc.id === targetDoc.id) {
        setPendingDeleteLinkedDoc(null);
      }
      const readableName = resolveDocumentDisplayFileName(
        targetDoc.title,
        targetDoc.fileName,
        'Documento'
      );
      setNotice({
        tone: 'info',
        text: `Documento "${readableName}" scollegato da "${item.title}" (il file resta salvato in Documenti).`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore scollegamento documento.',
      });
    } finally {
      setDeletingLinkedDoc(false);
    }
  }

  async function handleToggleLinkedDocPinned(targetDoc: HomeDocumentRecord) {
    if (readOnly || !onToggleLinkedDocumentPinned) return;
    try {
      await onToggleLinkedDocumentPinned(targetDoc);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore nell’aggiornamento dei preferiti.',
      });
    }
  }

  function openRenameAttachment(
    reminder: HomeReminderRecord,
    opts: { doc?: HomeDocumentRecord; isQuietanza?: boolean; currentTitle: string }
  ) {
    if (readOnly) return;
    setPendingRenameAttachment({
      reminder,
      doc: opts.doc,
      isQuietanza: opts.isQuietanza,
      titleInput: opts.currentTitle,
    });
  }

  async function confirmRenameAttachment(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingRenameAttachment || readOnly || renamingAttachment) return;
    const cleanTitle = pendingRenameAttachment.titleInput.trim().slice(0, 120);
    if (!cleanTitle) return;
    setRenamingAttachment(true);
    setNotice(null);
    try {
      if (pendingRenameAttachment.doc && onRenameLinkedDocument) {
        await onRenameLinkedDocument(pendingRenameAttachment.doc, cleanTitle);
      } else if (pendingRenameAttachment.isQuietanza) {
        const { id: remId, ...remRest } = pendingRenameAttachment.reminder;
        await onUpdateReminder(remId, {
          ...remRest,
          quietanzaFileName: cleanTitle,
        });
      }
      setNotice({
        tone: 'ok',
        text: `Titolo allegato aggiornato in "${cleanTitle}".`,
      });
      setPendingRenameAttachment(null);
    } catch (err) {
      setNotice({
        tone: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Errore nella modifica del titolo dell’allegato.',
      });
    } finally {
      setRenamingAttachment(false);
    }
  }

  async function confirmDeleteLinkedDoc() {
    if (!pendingDeleteLinkedDoc || readOnly || !onDeleteLinkedDocument) return;
    setDeletingLinkedDoc(true);
    setNotice(null);
    try {
      const { doc: targetDoc, reminderTitle } = pendingDeleteLinkedDoc;
      await onDeleteLinkedDocument(targetDoc.id);
      setPendingDeleteLinkedDoc(null);
      const readableName = resolveDocumentDisplayFileName(
        targetDoc.title,
        targetDoc.fileName,
        'Documento'
      );
      setNotice({
        tone: 'info',
        text: `Documento "${readableName}" rimosso da "${reminderTitle}".`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore rimozione documento allegato.',
      });
    } finally {
      setDeletingLinkedDoc(false);
    }
  }

  async function handleDownloadReminderAttachment(
    item: HomeReminderRecord,
    doc?: HomeDocumentRecord
  ) {
    const dlKey = doc ? doc.id : `quietanza-${item.id}`;
    setDownloadingAttachmentKey(dlKey);
    setNotice(null);
    try {
      if (doc) {
        await downloadShareableItem(buildDocumentSharePayload(doc));
        return;
      }
      const qMeta = resolveReminderQuietanza(item, carDocuments);
      if (!qMeta || !qMeta.attachmentKey) {
        setNotice({
          tone: 'err',
          text: 'File della quietanza non trovato in archivio.',
        });
        return;
      }
      const syntheticDoc: HomeDocumentRecord = qMeta.linkedDoc || {
        id: item.quietanzaDocId || `rem-q-${item.id}`,
        title: `Quietanza ${item.title}`,
        category: 'Assicurazioni',
        provider: carProfile.insuranceCompany || 'Assicurazione Auto',
        issueDate: item.lastRenewalDate || item.startDate,
        attachmentKey: qMeta.attachmentKey,
        fileName: qMeta.fileName,
        fileMime: qMeta.fileMime,
        fileSize: qMeta.fileSize,
        pinned: false,
      };
      await downloadShareableItem(buildDocumentSharePayload(syntheticDoc));
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile scaricare il file allegato.',
      });
    } finally {
      setDownloadingAttachmentKey((prev) => (prev === dlKey ? null : prev));
    }
  }

  function requestUnlinkLinkedDoc(item: HomeReminderRecord, targetDoc: HomeDocumentRecord) {
    if (readOnly || !onUnlinkLinkedDocument) return;
    setPendingConfirmAction({
      kind: 'unlink_doc',
      item,
      doc: targetDoc,
    });
  }

  function requestUnlinkQuietanza(target: HomeReminderRecord) {
    if (readOnly) return;
    setPendingConfirmAction({
      kind: 'unlink_quietanza',
      item: target,
    });
  }

  function handleAddModalLink() {
    const cleanUrl = normalizeReminderLinkUrl(fLinkUrlInput);
    if (!cleanUrl) {
      setFLinkError('Inserisci un URL valido (es. https://www.amazon.it o www.esempio.it)');
      return;
    }
    if (fLinks.length >= 12) {
      setFLinkError('Puoi aggiungere fino a 12 link per promemoria.');
      return;
    }
    if (fLinks.some((l) => l.url === cleanUrl)) {
      setFLinkError('Questo link è già presente nella scheda.');
      return;
    }
    const cleanLabel = fLinkLabelInput.trim().slice(0, 80);
    setFLinks((prev) => [
      ...prev,
      cleanLabel ? { label: cleanLabel, url: cleanUrl } : { url: cleanUrl },
    ]);
    setFLinkUrlInput('');
    setFLinkLabelInput('');
    setFLinkError(null);
  }

  function openQuickLinkModal(item: HomeReminderRecord) {
    setQuickLinkTargetId(item.id);
    setQuickLinkUrl('');
    setQuickLinkLabel('');
    setQuickLinkError(null);
  }

  async function handleSaveQuickModalLink(e: React.FormEvent) {
    e.preventDefault();
    if (!quickLinkTarget || readOnly) return;
    const cleanUrl = normalizeReminderLinkUrl(quickLinkUrl);
    if (!cleanUrl) {
      setQuickLinkError('Inserisci un URL valido (es. https://www.amazon.it o portale.it)');
      return;
    }
    const currentLinks = quickLinkTarget.links || [];
    if (currentLinks.length >= 12) {
      setQuickLinkError('Hai raggiunto il limite massimo di 12 link.');
      return;
    }
    if (currentLinks.some((l) => l.url === cleanUrl)) {
      setQuickLinkError('Questo link è già presente su questo promemoria.');
      return;
    }
    const cleanLabel = quickLinkLabel.trim().slice(0, 80);
    const nextLinks = sanitizeReminderLinks([
      ...currentLinks,
      cleanLabel ? { label: cleanLabel, url: cleanUrl } : { url: cleanUrl },
    ]);
    setSavingQuickLink(true);
    try {
      const { id, ...rest } = quickLinkTarget;
      await onUpdateReminder(id, { ...rest, links: nextLinks });
      setQuickLinkUrl('');
      setQuickLinkLabel('');
      setQuickLinkError(null);
      setNotice({
        tone: 'ok',
        text: `Link aggiunto a "${quickLinkTarget.title}".`,
      });
    } finally {
      setSavingQuickLink(false);
    }
  }

  async function handleRemoveQuickModalLink(urlToRemove: string) {
    if (!quickLinkTarget || readOnly) return;
    const nextLinks = (quickLinkTarget.links || []).filter((l) => l.url !== urlToRemove);
    setSavingQuickLink(true);
    try {
      const { id, ...rest } = quickLinkTarget;
      await onUpdateReminder(id, {
        ...rest,
        links: nextLinks.length > 0 ? nextLinks : undefined,
      });
    } finally {
      setSavingQuickLink(false);
    }
  }

  async function handleSubmitForm(e: React.FormEvent) {
    e.preventDefault();
    if (!fTitle.trim() || readOnly) return;
    let nextLinksList = [...fLinks];
    if (fLinkUrlInput.trim()) {
      const pendingUrl = normalizeReminderLinkUrl(fLinkUrlInput);
      if (!pendingUrl) {
        setFLinkError('Correggi o svuota il campo URL prima di salvare.');
        return;
      }
      if (!nextLinksList.some((l) => l.url === pendingUrl) && nextLinksList.length < 12) {
        const cleanLabel = fLinkLabelInput.trim().slice(0, 80);
        nextLinksList.push(cleanLabel ? { label: cleanLabel, url: pendingUrl } : { url: pendingUrl });
      }
    }
    const sanitizedLinks = sanitizeReminderLinks(nextLinksList);

    const normStart = normalizeReminderDateIso(fStartDate) || todayIso;
    const normAlertStart = normalizeReminderDateIso(fAlertStartDate) || todayIso;
    const normDueTime = normalizeTimeHHMM(fDueTime) || undefined;
    const existing = editingId ? reminders.find((r) => r.id === editingId) : undefined;
    const effectiveTrackKm = isKmRelevantForm && fTrackKm;
    const effectiveRenewable = isRenewableRelevantForm && fRenewable;
    const effectiveBankName = isMortgageForm ? fBankName.trim().slice(0, 80) || undefined : undefined;
    const effectiveVehiclePlate = isCarVehicleForm
      ? fVehiclePlate.trim().toUpperCase().slice(0, 24) || undefined
      : undefined;
    const nextDurationYears = Math.max(0, Number(fDurationYears) || 0);
    const nextDurationMonths = Math.max(0, Number(fDurationMonths) || 0);
    const nextDurationDays = Math.max(0, Number(fDurationDays) || 0);
    const preserveExistingCustomEnd =
      Boolean(existing?.customEndDate) &&
      normStart === existing?.startDate &&
      nextDurationYears === (existing?.durationYears ?? 0) &&
      nextDurationMonths === (existing?.durationMonths ?? 0) &&
      nextDurationDays === (existing?.durationDays ?? 0);

    const cleanPostponeMonths = fPostponeEnabled
      ? Math.max(1, Math.min(60, Math.round(Number(fPostponeMonths) || 3)))
      : undefined;

    const payload: Omit<HomeReminderRecord, 'id'> = fIsQuick
      ? {
          title: fTitle.trim(),
          category: fCategory,
          startDate: normStart,
          durationYears: 0,
          durationMonths: 0,
          durationDays: 0,
          customEndDate: normAlertStart,
          isQuick: true,
          dueTime: normDueTime,
          targetAtMs: computeLocalTargetMs(normAlertStart, normDueTime || '09:00'),
          createdAtMs: existing?.createdAtMs ?? Date.now(),
          alertStartDate: normAlertStart,
          repeatDaily: fRepeatDaily,
          postponeMonths: cleanPostponeMonths,
          notifyEnabled: fNotifyEnabled,
          leadMonths: 0,
          leadDays: 0,
          notifyEmail: fNotifyEnabled && fNotifyEmail,
          notifyWhatsapp: fNotifyEnabled && fNotifyWhatsapp,
          renewable: false,
          completed: existing?.completed ?? false,
          completedDate: existing?.completedDate,
          renewalCount: existing?.renewalCount ?? 0,
          lastNotifiedDate: existing?.lastNotifiedDate,
          sourceDocId: existing?.sourceDocId,
          sourceCarDeadlineKey: existing?.sourceCarDeadlineKey,
          sourceCarLogId: existing?.sourceCarLogId,
          quietanzaDocId: existing?.quietanzaDocId,
          quietanzaFileKey: existing?.quietanzaFileKey,
          quietanzaFileName: existing?.quietanzaFileName,
          quietanzaFileMime: existing?.quietanzaFileMime,
          quietanzaFileSize: existing?.quietanzaFileSize,
          links: sanitizedLinks,
          notes: fNotes.trim() || undefined,
        }
      : {
          title: fTitle.trim(),
          category: fCategory,
          startDate: normStart,
          durationYears: nextDurationYears,
          durationMonths: nextDurationMonths,
          durationDays: nextDurationDays,
          customEndDate: preserveExistingCustomEnd ? existing?.customEndDate : undefined,
          postponeMonths: cleanPostponeMonths,
          trackKm: effectiveTrackKm,
          startKm: effectiveTrackKm && fStartKm.trim() ? Number(fStartKm) : undefined,
          intervalKm: effectiveTrackKm && fIntervalKm.trim() ? Number(fIntervalKm) : undefined,
          notifyEnabled: fNotifyEnabled,
          leadMonths: Math.max(0, Number(fLeadMonths) || 0),
          leadDays: Math.max(0, Number(fLeadDays) || 0),
          notifyEmail: fNotifyEnabled && fNotifyEmail,
          notifyWhatsapp: fNotifyEnabled && fNotifyWhatsapp,
          renewable: effectiveRenewable,
          completed: existing?.completed ?? false,
          completedDate: existing?.completedDate,
          renewalCount: existing?.renewalCount ?? 0,
          lastNotifiedDate: existing?.lastNotifiedDate,
          paidPriceEur: parsePaidPriceInput(fPaidPriceEur),
          bankName: effectiveBankName,
          vehiclePlate: effectiveVehiclePlate,
          lastRenewalDate: existing?.lastRenewalDate,
          sourceDocId: existing?.sourceDocId,
          sourceCarDeadlineKey: existing?.sourceCarDeadlineKey,
          sourceCarLogId: existing?.sourceCarLogId,
          quietanzaDocId: existing?.quietanzaDocId,
          quietanzaFileKey: existing?.quietanzaFileKey,
          quietanzaFileName: existing?.quietanzaFileName,
          quietanzaFileMime: existing?.quietanzaFileMime,
          quietanzaFileSize: existing?.quietanzaFileSize,
          links: sanitizedLinks,
          capacityPct: isBatteryForm
            ? (() => {
                const clean = fCapacityPct.trim().replace(',', '.');
                if (!clean) return undefined;
                const n = Number(clean);
                return Number.isFinite(n)
                  ? Math.min(100, Math.max(0, Math.round(n * 10) / 10))
                  : undefined;
              })()
            : undefined,
          capacityCheckedDate: isBatteryForm
            ? normalizeReminderDateIso(fCapacityCheckedDate) || undefined
            : undefined,
          notes: fNotes.trim() || undefined,
        };

    setSaving(true);
    try {
      if (editingId) {
        await onUpdateReminder(editingId, payload);
      } else {
        const createdId = await onAddReminder(payload, {
          skipAutoDocCreation: fPendingFiles.length > 0,
        });
        if (createdId && fPendingFiles.length > 0 && onUploadLinkedDocument) {
          let uploadedCount = 0;
          for (const file of fPendingFiles) {
            const uploaded = await uploadDocumentForReminder(
              createdId,
              {
                title: payload.title,
                category: payload.category,
                startDate: payload.startDate,
                bankName: payload.bankName,
                notes: payload.notes,
                sourceCarDeadlineKey: payload.sourceCarDeadlineKey,
              },
              file
            );
            if (uploaded) uploadedCount += 1;
          }
          if (uploadedCount > 0) {
            setNotice({
              tone: 'ok',
              text: `"${payload.title}" creato con ${uploadedCount} ${
                uploadedCount === 1 ? 'documento allegato' : 'documenti allegati'
              }.`,
            });
          }
        }
      }
      setShowForm(false);
      setEditingId(null);
      setFPresetKey(null);
      setFPendingFiles([]);
    } finally {
      setSaving(false);
    }
  }

  async function uploadQuietanzaDocument(
    item: HomeReminderRecord,
    file: File,
    docDateIso: string,
    replacesDocId?: string
  ): Promise<HomeDocumentRecord | null> {
    if (file.size > MAX_CLOUD_FILE_BYTES) {
      setNotice({
        tone: 'err',
        text: `"${file.name}" supera il limite di ${formatFileSize(MAX_CLOUD_FILE_BYTES)}.`,
      });
      return null;
    }
    if (!onUploadLinkedDocument) {
      setNotice({
        tone: 'err',
        text: 'Archivio documenti non disponibile al momento.',
      });
      return null;
    }
    const plate = (carProfile.plate || 'EA218ES').trim().toUpperCase();
    const cleanDate = normalizeReminderDateIso(docDateIso) || todayIso;
    let extractedText = '';
    const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
    if (isPdf) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        extractedText = (await extractPdfTextFromBytes(bytes, 10)).trim();
      } catch {
        extractedText = '';
      }
    }
    const parsedCar = parseCarDocumentText(extractedText || item.title, file.name, 'quietanza');
    return await onUploadLinkedDocument(
      {
        title: `Quietanza ${item.title} (${formatIsoToItDate(cleanDate)})`.slice(0, 120),
        category: 'Assicurazioni',
        provider: parsedCar.provider || carProfile.insuranceCompany || 'Assicurazione Auto',
        issueDate: parsedCar.issueDate || cleanDate,
        expiryDate: parsedCar.expiryDate,
        referenceCode: buildCarDocumentRef('quietanza', plate),
        linkedReminderId: item.id,
        pinned: false,
        notes: `Quietanza di pagamento allegata da Promemoria (${item.title})`,
      },
      file,
      {
        ...(replacesDocId ? { replacesDocId } : {}),
        ...(extractedText ? { extractedText } : {}),
      }
    );
  }

  async function handleAttachQuietanza(item: HomeReminderRecord, file: File) {
    if (readOnly) return;
    setUploadingQuietanzaId(item.id);
    setNotice(null);
    try {
      const previousMeta = resolveReminderQuietanza(item, carDocuments);
      const docDateIso = item.lastRenewalDate || item.startDate || todayIso;
      const uploaded = await uploadQuietanzaDocument(
        item,
        file,
        docDateIso,
        previousMeta?.linkedDoc?.id
      );
      if (!uploaded) return;

      const readableQName = resolveDocumentDisplayFileName(
        uploaded.title,
        uploaded.fileName,
        file.name
      );
      const { id, ...rest } = item;
      await onUpdateReminder(id, {
        ...rest,
        quietanzaDocId: uploaded.id,
        quietanzaFileKey: uploaded.attachmentKey || undefined,
        quietanzaFileName: readableQName,
        quietanzaFileMime: uploaded.fileMime || file.type || undefined,
        quietanzaFileSize: uploaded.fileSize ?? file.size,
      });

      if (previousMeta?.linkedDoc?.id && previousMeta.linkedDoc.id !== uploaded.id && onDeleteLinkedDocument) {
        try {
          await onDeleteLinkedDocument(previousMeta.linkedDoc.id);
        } catch {
          // ignore cleanup failure on replaced version
        }
      }

      setOpenAttachmentsIds((prev) => ({ ...prev, [item.id]: true }));
      setNotice({
        tone: 'ok',
        text: `Quietanza "${readableQName}" allegata a "${item.title}" e salvata in Documenti.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore durante il caricamento della quietanza.',
      });
    } finally {
      setUploadingQuietanzaId(null);
    }
  }

  function handlePreviewQuietanza(item: HomeReminderRecord) {
    const qMeta = resolveReminderQuietanza(item, carDocuments);
    if (!qMeta || !qMeta.attachmentKey) {
      setNotice({
        tone: 'err',
        text: 'File della quietanza non trovato in archivio.',
      });
      return;
    }
    const syntheticDoc: HomeDocumentRecord = qMeta.linkedDoc || {
      id: item.quietanzaDocId || `rem-q-${item.id}`,
      title: `Quietanza ${item.title}`,
      category: 'Assicurazioni',
      provider: carProfile.insuranceCompany || 'Assicurazione Auto',
      issueDate: item.lastRenewalDate || item.startDate,
      attachmentKey: qMeta.attachmentKey,
      fileName: qMeta.fileName,
      fileMime: qMeta.fileMime,
      fileSize: qMeta.fileSize,
      pinned: false,
    };
    setPreviewTarget({
      title: `Quietanza · ${item.title}`,
      subtitle: [
        qMeta.fileName,
        typeof item.paidPriceEur === 'number'
          ? `Pagata ${formatReminderPaidEur(item.paidPriceEur)}`
          : null,
        item.lastRenewalDate ? `Rinnovo ${formatIsoToItDate(item.lastRenewalDate)}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
      attachmentKey: qMeta.attachmentKey,
      fileName: qMeta.fileName,
      mimeType: qMeta.fileMime,
      sharePayload: buildDocumentSharePayload(syntheticDoc),
      readOnly,
    });
  }

  async function handleUnlinkQuietanza(target: HomeReminderRecord) {
    if (readOnly) return;
    setDeletingQuietanza(true);
    setNotice(null);
    try {
      const qMeta = resolveReminderQuietanza(target, carDocuments);
      if (qMeta?.linkedDoc?.id && onUnlinkLinkedDocument) {
        await onUnlinkLinkedDocument(target.id, qMeta.linkedDoc.id);
      } else {
        const { id, ...rest } = target;
        await onUpdateReminder(id, {
          ...rest,
          quietanzaDocId: undefined,
          quietanzaFileKey: undefined,
          quietanzaFileName: undefined,
          quietanzaFileMime: undefined,
          quietanzaFileSize: undefined,
        });
      }
      if (pendingDeleteQuietanza?.id === target.id) {
        setPendingDeleteQuietanza(null);
      }
      setNotice({
        tone: 'info',
        text: `Quietanza scollegata da "${target.title}" (il file resta salvato in Documenti).`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore scollegamento quietanza.',
      });
    } finally {
      setDeletingQuietanza(false);
    }
  }

  async function confirmDeleteQuietanza() {
    if (!pendingDeleteQuietanza || readOnly) return;
    setDeletingQuietanza(true);
    setNotice(null);
    try {
      const target = pendingDeleteQuietanza;
      const qMeta = resolveReminderQuietanza(target, carDocuments);
      const { id, ...rest } = target;
      await onUpdateReminder(id, {
        ...rest,
        quietanzaDocId: undefined,
        quietanzaFileKey: undefined,
        quietanzaFileName: undefined,
        quietanzaFileMime: undefined,
        quietanzaFileSize: undefined,
      });
      if (qMeta?.linkedDoc?.id && onDeleteLinkedDocument) {
        await onDeleteLinkedDocument(qMeta.linkedDoc.id);
      }
      setPendingDeleteQuietanza(null);
      setNotice({
        tone: 'info',
        text: `Quietanza rimossa da "${target.title}".`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore rimozione quietanza.',
      });
    } finally {
      setDeletingQuietanza(false);
    }
  }

  function openRenewInsuranceDialog(item: HomeReminderRecord) {
    if (readOnly) return;
    setRenewInsuranceTarget(item);
    setRenewDateIso(todayIso);
    setRenewPaidPrice('');
    setRenewQuietanzaFile(null);
  }

  function openRenewOrCycle(item: HomeReminderRecord, onAfterConfirm?: () => void) {
    if (readOnly) return;
    if (isCarInsuranceReminder(item)) {
      openRenewInsuranceDialog(item);
      return;
    }
    setPendingConfirmAction({
      kind: 'renew',
      item,
      onAfterConfirm,
    });
  }

  async function confirmRenewCarInsurance(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!renewInsuranceTarget || readOnly) return;
    const trimmedPrice = renewPaidPrice.trim();
    const parsedPrice = parsePaidPriceInput(renewPaidPrice);
    if (trimmedPrice && parsedPrice === undefined) {
      setNotice({
        tone: 'err',
        text: 'Inserisci un importo valido in euro (es. 511 oppure 511,32).',
      });
      return;
    }

    const cleanDate = normalizeReminderDateIso(renewDateIso) || todayIso;
    const item = renewInsuranceTarget;

    setRenewingInsurance(true);
    setNotice(null);
    try {
      let uploadedDoc: HomeDocumentRecord | null = null;
      if (renewQuietanzaFile) {
        uploadedDoc = await uploadQuietanzaDocument(item, renewQuietanzaFile, cleanDate);
        if (!uploadedDoc) {
          setRenewingInsurance(false);
          return;
        }
      }

      const { id, ...rest } = item;
      const updatedCycle: Omit<HomeReminderRecord, 'id'> = {
        ...rest,
        startDate: cleanDate,
        customEndDate: undefined,
        durationYears:
          (item.durationYears || 0) + (item.durationMonths || 0) + (item.durationDays || 0) > 0
            ? item.durationYears
            : 1,
        startKm: item.trackKm ? (carProfile.currentKm ?? item.startKm) : item.startKm,
        completed: false,
        completedDate: undefined,
        lastNotifiedDate: undefined,
        capacityPct: undefined,
        capacityCheckedDate: undefined,
        renewalCount: (item.renewalCount || 0) + 1,
        paidPriceEur: parsedPrice,
        lastRenewalDate: cleanDate,
        quietanzaDocId: uploadedDoc ? uploadedDoc.id : undefined,
        quietanzaFileKey: uploadedDoc ? uploadedDoc.attachmentKey || undefined : undefined,
        quietanzaFileName: uploadedDoc
          ? resolveDocumentDisplayFileName(
              uploadedDoc.title,
              uploadedDoc.fileName,
              renewQuietanzaFile?.name || 'Quietanza assicurazione'
            )
          : undefined,
        quietanzaFileMime: uploadedDoc
          ? uploadedDoc.fileMime || renewQuietanzaFile?.type || undefined
          : undefined,
        quietanzaFileSize: uploadedDoc
          ? uploadedDoc.fileSize ?? renewQuietanzaFile?.size
          : undefined,
      };
      await onUpdateReminder(id, updatedCycle);
      const nextDueIso = computeReminderLifecycle(
        { id, ...updatedCycle },
        cleanDate,
        carProfile.currentKm
      ).dueDateIso;

      setRenewInsuranceTarget(null);
      setRenewQuietanzaFile(null);
      setNotice({
        tone: 'ok',
        text: `"${item.title}" rinnovata dal ${formatIsoToItDate(cleanDate)} al ${formatIsoToItDate(
          nextDueIso
        )}${parsedPrice !== undefined ? ` · Pagata ${formatReminderPaidEur(parsedPrice)}` : ''}${
          uploadedDoc ? ' · Quietanza allegata' : ''
        }.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore durante il rinnovo della polizza.',
      });
    } finally {
      setRenewingInsurance(false);
    }
  }

  async function handleRenewCycle(item: HomeReminderRecord, onAfterConfirm?: () => void) {
    if (readOnly) return;
    const { id, ...rest } = item;
    const renewMeta = getReminderRenewButtonMeta(item);
    await onUpdateReminder(id, {
      ...rest,
      startDate: todayIso,
      startKm: item.trackKm ? (carProfile.currentKm ?? item.startKm) : item.startKm,
      completed: false,
      completedDate: undefined,
      lastNotifiedDate: undefined,
      capacityPct: undefined,
      capacityCheckedDate: undefined,
      renewalCount: (item.renewalCount || 0) + 1,
    });
    onAfterConfirm?.();
    setNotice({
      tone: 'ok',
      text: `"${item.title}": ${renewMeta.actionPastLabel} oggi (${formatIsoToItDate(
        todayIso
      )}), nuovo ciclo avviato.`,
    });
  }

  async function handleToggleCompleted(item: HomeReminderRecord, onAfterConfirm?: () => void) {
    if (readOnly) return;
    const { id, ...rest } = item;
    const nextDone = !item.completed;
    await onUpdateReminder(id, {
      ...rest,
      completed: nextDone,
      completedDate: nextDone ? todayIso : undefined,
    });
    onAfterConfirm?.();
    setNotice({
      tone: 'ok',
      text: nextDone
        ? `"${item.title}" completato e spostato in Completati.`
        : `"${item.title}" riaperto.`,
    });
  }

  function requestToggleCompleted(item: HomeReminderRecord, onAfterConfirm?: () => void) {
    if (readOnly) return;
    setPendingConfirmAction({
      kind: 'toggle_complete',
      item,
      onAfterConfirm,
    });
  }

  async function executeConfirmedAction() {
    if (!pendingConfirmAction || readOnly) return;
    setConfirmingAction(true);
    try {
      const action = pendingConfirmAction;
      if (action.kind === 'renew') {
        await handleRenewCycle(action.item, action.onAfterConfirm);
      } else if (action.kind === 'toggle_complete') {
        await handleToggleCompleted(action.item, action.onAfterConfirm);
      } else if (action.kind === 'snooze_1h') {
        await handleSnoozeQuickOneHour(action.item, action.onAfterConfirm);
      } else if (action.kind === 'postpone_months') {
        await handlePostponeReminderMonths(action.item, action.months, {
          saveDefaultPostponeMonths: action.saveDefaultPostponeMonths,
          onAfterConfirm: action.onAfterConfirm,
        });
      } else if (action.kind === 'unlink_quietanza') {
        await handleUnlinkQuietanza(action.item);
      } else if (action.kind === 'unlink_doc') {
        await handleUnlinkLinkedDoc(action.item, action.doc);
      }
      setPendingConfirmAction(null);
    } finally {
      setConfirmingAction(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete || readOnly) return;
    setDeleting(true);
    try {
      await onDeleteReminder(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function callCallMeBotEndpoint(params: {
    phoneRaw: string;
    apiKeyRaw: string;
    mode: 'send' | 'test';
    text?: string;
  }): Promise<{
    ok: boolean;
    status: 'ok' | 'paused' | 'error';
    httpStatus?: number;
    resumeUrl?: string;
    resumePhone?: string;
    message: string;
    usedFallbackNoCors?: boolean;
  }> {
    const phoneDigits = params.phoneRaw.replace(/[^\d]/g, '');
    const apiKey = params.apiKeyRaw.trim();
    const apiUrl = resolveApiUrl('/api/whatsapp/callmebot');

    if (apiUrl && auth.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        const resp = await fetch(apiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            phone: phoneDigits,
            apiKey,
            mode: params.mode,
            text: params.text,
          }),
        });
        const data = (await resp.json().catch(() => null)) as {
          ok?: boolean;
          status?: 'ok' | 'paused' | 'error';
          httpStatus?: number;
          resumeUrl?: string;
          resumePhone?: string;
          message?: string;
        } | null;

        if (resp.ok && data) {
          const status =
            data.status === 'ok' || data.status === 'paused' || data.status === 'error'
              ? data.status
              : data.ok
                ? 'ok'
                : 'error';
          return {
            ok: Boolean(data.ok) && status === 'ok',
            status,
            httpStatus: data.httpStatus,
            resumeUrl: data.resumeUrl,
            resumePhone: data.resumePhone,
            message:
              data.message ||
              (status === 'ok'
                ? 'Bot WhatsApp CallMeBot attivo.'
                : 'Errore risposta CallMeBot.'),
          };
        }
        if (resp.status === 400 && data?.message) {
          return {
            ok: false,
            status: 'error',
            httpStatus: resp.status,
            message: String(data.message),
          };
        }
        if (resp.status === 401 || resp.status === 403) {
          return {
            ok: false,
            status: 'error',
            httpStatus: resp.status,
            message: 'Sessione Google non autorizzata per verificare CallMeBot dal server.',
          };
        }
      } catch {
        // Fallback below if backend is unreachable
      }
    }

    if (params.mode === 'test') {
      return {
        ok: false,
        status: 'error',
        httpStatus: 0,
        message:
          'Verifica automatica HTTP 208 non disponibile senza server backend collegato. Dopo aver inviato "resume" su WhatsApp puoi premere "Segna già risolto".',
      };
    }

    const fallbackText = (params.text || '').slice(0, 1400);
    const url = `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(
      phoneDigits
    )}&text=${encodeURIComponent(fallbackText)}&apikey=${encodeURIComponent(apiKey)}`;
    await fetch(url, { mode: 'no-cors' });
    return {
      ok: true,
      status: 'ok',
      message: `Richiesta WhatsApp inviata al bot CallMeBot (+${phoneDigits}).`,
      usedFallbackNoCors: true,
    };
  }

  async function persistCallMeBotCheckResult(
    result: {
      status: 'ok' | 'paused' | 'error';
      httpStatus?: number;
      resumeUrl?: string;
      resumePhone?: string;
      message: string;
    },
    overridePhone?: string,
    overrideKey?: string
  ) {
    if (readOnly) return;
    await onSaveNotifyConfig({
      ...notifyConfig,
      ...(overridePhone !== undefined ? { whatsappPhone: overridePhone.trim() } : {}),
      ...(overrideKey !== undefined ? { callmebotApiKey: overrideKey.trim() || undefined } : {}),
      whatsappBotStatus: result.status,
      whatsappBotStatusMessage: result.message.slice(0, 300),
      whatsappBotLastCheckedAt: Date.now(),
      whatsappBotResumeUrl: result.status === 'ok' ? undefined : result.resumeUrl,
      whatsappBotResumePhone: result.status === 'ok' ? undefined : result.resumePhone,
      whatsappBotLastErrorHttp:
        result.status === 'ok'
          ? undefined
          : typeof result.httpStatus === 'number'
            ? result.httpStatus
            : undefined,
    });
  }

  async function handleVerifyWhatsappBot(overridePhone?: string, overrideKey?: string) {
    const rawPhone = overridePhone !== undefined ? overridePhone : notifyConfig.whatsappPhone;
    const rawKey = overrideKey !== undefined ? overrideKey : notifyConfig.callmebotApiKey || '';
    if (!rawPhone.replace(/[^\d]/g, '') || !rawKey.trim()) {
      setNotice({
        tone: 'err',
        text: 'Numero WhatsApp o API Key CallMeBot mancanti nella configurazione.',
      });
      return;
    }
    setVerifyingWhatsappBot(true);
    setNotice(null);
    try {
      const result = await callCallMeBotEndpoint({
        phoneRaw: rawPhone,
        apiKeyRaw: rawKey,
        mode: 'test',
      });
      if (result.httpStatus !== 0 || result.status === 'ok' || result.status === 'paused') {
        await persistCallMeBotCheckResult(result, overridePhone, overrideKey);
      }
      setNotice({
        tone: result.ok ? 'ok' : 'err',
        text: result.message,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore durante la verifica di CallMeBot.',
      });
    } finally {
      setVerifyingWhatsappBot(false);
    }
  }

  async function handleClearWhatsappBotAlert() {
    if (readOnly) return;
    setSavingCfg(true);
    try {
      await onSaveNotifyConfig({
        ...notifyConfig,
        whatsappBotStatus: 'ok',
        whatsappBotStatusMessage: 'Segnato come riattivato manualmente.',
        whatsappBotLastCheckedAt: Date.now(),
        whatsappBotResumeUrl: undefined,
        whatsappBotResumePhone: undefined,
        whatsappBotLastErrorHttp: undefined,
      });
      setNotice({
        tone: 'ok',
        text: 'Avviso pausa WhatsApp rimosso.',
      });
    } finally {
      setSavingCfg(false);
    }
  }

  function buildSingleReminderWhatsappText(entry: EnrichedReminderEntry): string {
    const { reminder, lifecycle } = entry;
    if (reminder.isQuick) {
      const lines = [
        `*My Home — Promemoria rapido${reminder.repeatDaily ? ' (ogni giorno)' : ''}*`,
        `${reminder.title}`,
        `${lifecycle.remainingHumanLabel} · Avvio avviso: ${formatIsoToItDate(
          lifecycle.alertStartIso || lifecycle.dueDateIso
        )}${reminder.dueTime ? ` alle ${reminder.dueTime}` : ''}`,
      ];
      if (reminder.notes) lines.push(`Note: ${reminder.notes}`);
      return lines.join('\n');
    }
    const status = lifecycle.isOverdue ? 'SCADUTO' : lifecycle.isInWarningWindow ? 'IN SCADENZA' : 'ATTIVO';
    const pct = formatReminderProgressPct(lifecycle, reminder.completed);
    const lines = [
      `*My Home — Promemoria (${status})*`,
      `${reminder.title}`,
      `Scadenza: ${formatIsoToItDate(lifecycle.dueDateIso)} · ${lifecycle.remainingHumanLabel} (${pct}%)`,
    ];
    if (reminder.bankName) {
      lines.push(`Banca: ${reminder.bankName}`);
    }
    if (typeof reminder.paidPriceEur === 'number') {
      const lbl =
        reminder.category === 'casa_mutuo'
          ? 'Importo'
          : isCarInsuranceReminder(reminder)
            ? 'Pagata'
            : 'Pagato';
      lines.push(`${lbl}: ${formatReminderPaidEur(reminder.paidPriceEur)}`);
    }
    if (lifecycle.kmProgressPct !== undefined && reminder.intervalKm) {
      lines.push(
        `Km: ${lifecycle.kmElapsed?.toLocaleString('it-IT')}/${reminder.intervalKm.toLocaleString('it-IT')} km`
      );
    }
    if (reminder.notes) lines.push(`Note: ${reminder.notes}`);
    return lines.join('\n');
  }

  const activeCount = useMemo(() => reminders.filter((r) => !r.completed).length, [reminders]);
  const lifeOnlyCount = useMemo(
    () => reminders.filter((r) => !r.notifyEnabled && !r.completed).length,
    [reminders]
  );
  const quickActiveCount = useMemo(
    () => reminders.filter((r) => r.isQuick && !r.completed).length,
    [reminders]
  );
  const completedCount = useMemo(() => reminders.filter((r) => r.completed).length, [reminders]);
  const favoriteCount = useMemo(
    () => reminders.filter((r) => !r.completed && pinnedReminderIds.has(r.id)).length,
    [reminders, pinnedReminderIds]
  );

  const filterTabs: { id: typeof filterCategory; label: string; count?: number }[] = [
    { id: 'all', label: 'Tutti', count: activeCount },
    { id: 'in_scadenza', label: 'In scadenza', count: warningItems.length },
    ...(favoriteCount > 0 || filterCategory === 'preferiti'
      ? [{ id: 'preferiti' as const, label: 'Preferiti', count: favoriteCount }]
      : []),
    { id: 'rapidi', label: 'Rapidi', count: quickActiveCount },
    { id: 'auto_manutenzione', label: 'Manutenzione Auto' },
    { id: 'auto_pagamento', label: 'Pagamenti Auto' },
    { id: 'reso_garanzia', label: 'Resi / Garanzie' },
    { id: 'casa_mutuo', label: 'Mutuo & Casa' },
    { id: 'completati', label: 'Completati', count: completedCount },
  ];

  return (
    <div>
      {/* DEDICATED ONE-HAND SMARTPHONE VIEW (< 768px) */}
      <RemindersMobileView
        reminders={reminders}
        enrichedReminders={enrichedReminders}
        warningItems={warningItems}
        triggeredQuickItems={triggeredQuickItems}
        notifyConfig={notifyConfig}
        carProfile={carProfile}
        carDocuments={carDocuments}
        allDocuments={allDocuments}
        uploadingQuietanzaId={uploadingQuietanzaId}
        uploadingDocReminderId={uploadingDocReminderId}
        downloadingAttachmentKey={downloadingAttachmentKey}
        todayIso={todayIso}
        readOnly={readOnly}
        verifyingWhatsappBot={verifyingWhatsappBot}
        savingCfg={savingCfg}
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        filterCategory={filterCategory}
        onChangeFilterCategory={setFilterCategory}
        sort={sort}
        onChangeSort={handleChangeSort}
        onSignIn={onSignIn}
        onOpenCar={onOpenCar}
        onOpenDocuments={onOpenDocuments}
        onOpenNewForm={openNewForm}
        onOpenEditForm={openEditForm}
        onOpenQuickLinkModal={openQuickLinkModal}
        onOpenActionsSheet={(entry) => setMobileActionTarget(entry)}
        onAddQuickReminder={handleAddQuickReminderDirect}
        onQuickAddPreset={handleQuickAddPreset}
        onOpenAmazonReturnModal={openAmazonReturnModal}
        onSnoozeQuickOneHour={async (item, onAfterConfirm) =>
          requestSnoozeQuickOneHour(item, onAfterConfirm)
        }
        onPostponeMonths={async (item, months, onAfterConfirm) =>
          requestPostponeReminderMonths(item, months, onAfterConfirm)
        }
        onOpenPostponeModal={openPostponeModal}
        onRenewCycle={async (item, onAfterConfirm) => openRenewOrCycle(item, onAfterConfirm)}
        onRequestRenewCarInsurance={openRenewInsuranceDialog}
        onAttachQuietanza={handleAttachQuietanza}
        onPreviewQuietanza={handlePreviewQuietanza}
        onUnlinkQuietanza={requestUnlinkQuietanza}
        onRequestDeleteQuietanza={(item) => setPendingDeleteQuietanza(item)}
        onAttachDocument={handleAttachReminderDocument}
        onPreviewLinkedDoc={handlePreviewLinkedDocument}
        onDownloadAttachment={handleDownloadReminderAttachment}
        onUnlinkLinkedDoc={onUnlinkLinkedDocument ? requestUnlinkLinkedDoc : undefined}
        onRequestDeleteLinkedDoc={(item, linkedDoc) =>
          setPendingDeleteLinkedDoc({
            doc: linkedDoc,
            reminderId: item.id,
            reminderTitle: item.title,
          })
        }
        onToggleLinkedDocPinned={
          onToggleLinkedDocumentPinned ? handleToggleLinkedDocPinned : undefined
        }
        onRequestRenameAttachment={openRenameAttachment}
        pinnedReminderIds={pinnedReminderIds}
        onToggleCompleted={async (item, onAfterConfirm) =>
          requestToggleCompleted(item, onAfterConfirm)
        }
        onRestoreReminderSnapshot={handleRestoreReminderSnapshot}
        onVerifyWhatsappBot={() => handleVerifyWhatsappBot()}
        onClearWhatsappBotAlert={handleClearWhatsappBotAlert}
      />

      {/* DESKTOP VIEW (>= 768px) */}
      <div className="hidden md:block space-y-5">
      {/* ==================== HEADER & PRIMARY TOUCH ACTIONS ==================== */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <BellRing className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
            <span>Promemoria</span>
          </h1>
          <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 tabular-nums">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {activeCount} attivi
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                warningItems.length > 0
                  ? 'font-semibold text-amber-700 dark:text-amber-300'
                  : undefined
              }
            >
              {warningItems.length} in scadenza
            </span>
            <span aria-hidden="true">·</span>
            <span>{completedCount} completati</span>
            {carProfile.currentKm ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-sky-700 dark:text-sky-300">
                  {carProfile.currentKm.toLocaleString('it-IT')} km
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!readOnly && (
            <>
              <button
                type="button"
                aria-expanded={showQuickForm}
                onClick={() => {
                  setShowQuickForm((v) => !v);
                  if (!showQuickForm) {
                    setTimeout(() => qTitleInputRef.current?.focus(), 60);
                  }
                }}
                className={`min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  showQuickForm
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>Rapido</span>
              </button>

              {availablePresets.length > 0 && (
                <button
                  type="button"
                  aria-expanded={showPresetsStrip}
                  onClick={() => setShowPresetsStrip((v) => !v)}
                  className={`min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                    showPresetsStrip
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-500/40'
                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                  <span>Modelli</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => openNewForm()}
                className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Nuovo</span>
              </button>
            </>
          )}
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Promemoria & Scadenze"
        unlockedFeatures={[
          'Crea promemoria personalizzati con barra della vita che avanza ogni giorno',
          'Invia riepiloghi giornalieri via Gmail o WhatsApp quando sei nella finestra di avviso',
          'Segna come rinnovato o completato per far ripartire subito il nuovo ciclo',
        ]}
      />

      {notice && (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-2xl border px-4 py-3 text-xs flex items-center justify-between gap-3 ${
            notice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
              : notice.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
          }`}
        >
          <span className="leading-relaxed">{notice.text}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={() => setNotice(null)}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== STATO BOT WHATSAPP ==================== */}
      {(notifyConfig.whatsappBotStatus === 'paused' ||
        notifyConfig.whatsappBotStatus === 'error') && (
        <section
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-500/45 bg-rose-50/95 dark:bg-rose-950/35 p-4 space-y-3"
        >
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-start sm:items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-100">
                <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                <span>
                  {notifyConfig.whatsappBotStatus === 'paused'
                    ? `Bot WhatsApp CallMeBot in pausa (HTTP ${notifyConfig.whatsappBotLastErrorHttp || 208})`
                    : 'Problema invio notifiche WhatsApp (CallMeBot)'}
                </span>
              </div>
              <p className="text-xs text-rose-800/95 dark:text-rose-200/90 leading-relaxed">
                {notifyConfig.whatsappBotStatus === 'paused'
                  ? `CallMeBot ha sospeso temporaneamente l'invio verso il tuo numero (${notifyConfig.whatsappBotResumePhone || '+34 644 99 26 98'}). Prima invia "resume" nella chat WhatsApp del bot, poi verifica qui sotto per riattivare e togliere l'avviso.`
                  : notifyConfig.whatsappBotStatusMessage ||
                    'Verifica numero WhatsApp e API Key CallMeBot salvati.'}
              </p>
              {notifyConfig.whatsappBotLastCheckedAt && (
                <div className="text-[11px] font-mono text-rose-700/80 dark:text-rose-300/80">
                  Ultimo rilevamento:{' '}
                  {new Date(notifyConfig.whatsappBotLastCheckedAt).toLocaleString('it-IT')}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {notifyConfig.whatsappBotStatus === 'paused' && (
                <a
                  href={notifyConfig.whatsappBotResumeUrl || 'https://wa.me/34644992698?text=Resume'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl transition-colors whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>1. Invia &quot;resume&quot; su WA</span>
                  <ExternalLink className="w-3 h-3 opacity-85 shrink-0" />
                </a>
              )}

              {!readOnly && (
                <button
                  type="button"
                  disabled={verifyingWhatsappBot}
                  onClick={() => void handleVerifyWhatsappBot()}
                  className="min-h-[42px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-400 dark:text-slate-950 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 shrink-0 ${verifyingWhatsappBot ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {verifyingWhatsappBot
                      ? 'Verifica in corso...'
                      : notifyConfig.whatsappBotStatus === 'paused'
                        ? '2. Verifica e riattiva'
                        : 'Verifica bot WA'}
                  </span>
                </button>
              )}

              {!readOnly && (
                <button
                  type="button"
                  disabled={savingCfg}
                  onClick={() => void handleClearWhatsappBotAlert()}
                  className="min-h-[42px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-800 dark:text-rose-200 bg-white/80 dark:bg-slate-900/80 border border-rose-200 dark:border-rose-500/35 hover:bg-white dark:hover:bg-slate-800 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
                >
                  <Check className="w-3.5 h-3.5 shrink-0" />
                  <span>Segna già risolto</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}

      {/* ==================== PROMEMORIA RAPIDI ATTIVI ==================== */}
      {triggeredQuickItems.length > 0 && (
        <section
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/90 dark:bg-amber-950/30 p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-900 dark:text-amber-100">
              <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                {triggeredQuickItems.length}{' '}
                {triggeredQuickItems.length === 1
                  ? 'promemoria rapido attivo adesso'
                  : 'promemoria rapidi attivi adesso'}
              </span>
            </div>
          </div>
          <div className="divide-y divide-amber-200/80 dark:divide-amber-500/20">
            {triggeredQuickItems.map(({ reminder, lifecycle }) => (
              <div
                key={`trig-${reminder.id}`}
                className="py-2 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                    {reminder.title}
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-200/90 font-mono tabular-nums">
                    {lifecycle.remainingHumanLabel}
                    {reminder.notes ? ` · ${reminder.notes}` : ''}
                  </div>
                </div>
                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {reminder.postponeMonths && reminder.postponeMonths > 0 ? (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            requestPostponeReminderMonths(reminder, reminder.postponeMonths!)
                          }
                          className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors"
                        >
                          <FastForward className="w-3.5 h-3.5" />
                          <span>Fatto (+{reminder.postponeMonths}m)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => requestToggleCompleted(reminder)}
                          className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Completa</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => requestToggleCompleted(reminder)}
                        className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Fatto</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => requestSnoozeQuickOneHour(reminder)}
                      className="min-h-[40px] md:min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>+1 ora</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ==================== PROMEMORIA RAPIDO (su richiesta) ==================== */}
      {!readOnly && showQuickForm && (
        <section>
          <form
            onSubmit={handleSubmitQuickReminder}
            className="bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Promemoria rapido
                </h2>
              </div>
              <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>
                  {qAlertStartDate === todayIso
                    ? 'Parte oggi'
                    : `Dal ${formatIsoToItDate(qAlertStartDate)}`}
                  {qDueTime ? ` · ${qDueTime}` : ''}
                  {qRepeatDaily ? ' · avvisa ogni giorno' : ' · singolo'}
                  {qPostponeEnabled
                    ? ` · posticipabile +${Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)))}m`
                    : ''}
                </span>
              </div>
            </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
            <input
              ref={qTitleInputRef}
              type="text"
              required
              maxLength={80}
              value={qTitle}
              onChange={(e) => setQTitle(e.target.value)}
              placeholder="Cosa ricordare? (es. Spegnere forno, Chiamare medico, Pillola...)"
              aria-label="Titolo promemoria rapido"
              className="md:col-span-7 w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
            <input
              ref={qNotesInputRef}
              type="text"
              maxLength={240}
              value={qNotes}
              onChange={(e) => setQNotes(e.target.value)}
              placeholder="Nota opzionale (dettagli, luogo, importo...)"
              aria-label="Nota opzionale promemoria rapido"
              className="md:col-span-5 w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>

          {/* Tasti rapidi: 1, 3, 6, 12, Domani, Tra tot mesi, Data */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: '1h', hours: 1, label: '1h' },
                { key: '3h', hours: 3, label: '3h' },
                { key: '6h', hours: 6, label: '6h' },
                { key: '12h', hours: 12, label: '12h' },
              ] as const
            ).map((btn) => {
              const active = qPresetKey === btn.key;
              return (
                <button
                  key={btn.key}
                  type="button"
                  {...keepDesktopKeyboardProps}
                  onClick={() => applyQuickHoursPreset(btn.hours, btn.key)}
                  className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}

            <button
              type="button"
              {...keepDesktopKeyboardProps}
              onClick={applyQuickTomorrowPreset}
              className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                qPresetKey === 'tomorrow'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              Domani
            </button>

            <button
              type="button"
              {...keepDesktopKeyboardProps}
              onClick={() => applyQuickMonthsPreset(Number(qPostponeMonths) || 3)}
              className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                qPresetKey === 'months'
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>
                Tra {Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)))}{' '}
                {Math.round(Number(qPostponeMonths) || 3) === 1 ? 'mese' : 'mesi'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setQPresetKey('custom');
                setQTargetAtMsOverride(null);
                qDateInputRef.current?.focus();
                try {
                  qDateInputRef.current?.showPicker?.();
                } catch {
                  // ignore unsupported showPicker
                }
              }}
              className={`min-h-[40px] md:min-h-[34px] px-2.5 py-1.5 text-xs font-semibold rounded-xl border inline-flex items-center gap-1 transition-colors whitespace-nowrap ${
                qPresetKey === 'custom'
                  ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40'
                  : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Data</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5 ml-auto">
              <button
                type="button"
                aria-pressed={qPostponeEnabled}
                {...keepDesktopKeyboardProps}
                onClick={() => {
                  setQPostponeEnabled((prev) => !prev);
                  restoreDesktopKeyboardIfNeeded();
                }}
                className={`min-h-[34px] px-2.5 py-1 text-xs font-semibold rounded-xl border inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  qPostponeEnabled
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <FastForward className="w-3.5 h-3.5" />
                <span>
                  {qPostponeEnabled ? 'Posticipabile: SÌ' : 'Posticipabile ogni tot mesi'}
                </span>
              </button>
              {(qPostponeEnabled || qPresetKey === 'months') && (
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 6, 12].map((m) => (
                    <button
                      key={`desk-qm-${m}`}
                      type="button"
                      {...keepDesktopKeyboardProps}
                      onClick={() => applyQuickMonthsPreset(m)}
                      className={`h-8 px-2 text-[11px] font-semibold rounded-lg border transition-colors ${
                        Math.round(Number(qPostponeMonths) || 0) === m
                          ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      +{m}m
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={60}
                    aria-label="Mesi da posticipare"
                    value={qPostponeMonths}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setQPostponeMonths(raw);
                      const num = Math.round(Number(raw));
                      if (Number.isFinite(num) && num >= 1 && num <= 60) {
                        setQPostponeEnabled(true);
                        if (qPresetKey === 'months') {
                          setQAlertStartDate(addMonthsToIso(todayIso, num));
                          setQTargetAtMsOverride(null);
                        }
                      }
                    }}
                    className="w-14 h-8 px-1.5 text-xs text-center font-mono bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">mesi</span>
                </div>
              )}
            </div>
          </div>

          {/* Data di partenza avviso, Ora, Ripeti ogni giorno, Canali e Salva */}
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-2.5 pt-1 border-t border-slate-100 dark:border-slate-800/80">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-end gap-2">
              <label className="space-y-1 block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  <span>Data partenza avviso</span>
                </span>
                <input
                  ref={qDateInputRef}
                  type="date"
                  required
                  value={normalizeReminderDateIso(qAlertStartDate) || todayIso}
                  onChange={(e) => {
                    setQAlertStartDate(e.target.value);
                    setQPresetKey('custom');
                    setQTargetAtMsOverride(null);
                  }}
                  className="w-full sm:w-auto h-11 md:h-9 px-2.5 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </label>

              <label className="space-y-1 block">
                <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Ora (opz.)</span>
                </span>
                <input
                  type="time"
                  value={qDueTime}
                  onChange={(e) => {
                    setQDueTime(e.target.value);
                    setQTargetAtMsOverride(null);
                  }}
                  className="w-full sm:w-auto h-11 md:h-9 px-2.5 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </label>

              <button
                type="button"
                aria-pressed={qRepeatDaily}
                {...keepDesktopKeyboardProps}
                onClick={() => {
                  setQRepeatDaily((prev) => !prev);
                  restoreDesktopKeyboardIfNeeded();
                }}
                className={`col-span-2 sm:col-span-1 min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  qRepeatDaily
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                    : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Repeat className="w-3.5 h-3.5 shrink-0" />
                <span>{qRepeatDaily ? 'Avvisa ogni giorno: SÌ' : 'Avvisa ogni giorno: NO'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2">
              <div className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 px-1">
                <button
                  type="button"
                  aria-pressed={qNotifyEmail}
                  {...keepDesktopKeyboardProps}
                  onClick={() => {
                    setQNotifyEmail((prev) => !prev);
                    restoreDesktopKeyboardIfNeeded();
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors ${
                    qNotifyEmail
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Email</span>
                </button>
                <button
                  type="button"
                  aria-pressed={qNotifyWhatsapp}
                  {...keepDesktopKeyboardProps}
                  onClick={() => {
                    setQNotifyWhatsapp((prev) => !prev);
                    restoreDesktopKeyboardIfNeeded();
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border inline-flex items-center gap-1.5 font-semibold transition-colors ${
                    qNotifyWhatsapp
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-400 dark:text-slate-500 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WA</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={qSaving || !qTitle.trim()}
                className="flex-1 sm:flex-initial min-h-[44px] md:min-h-[36px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>{qSaving ? 'Salvataggio...' : 'Salva rapido'}</span>
              </button>
            </div>
          </div>
          </form>
        </section>
      )}

      {/* ==================== MODELLI SCADENZE PRONTI (su richiesta) ==================== */}
      {!readOnly && showPresetsStrip && availablePresets.length > 0 && (() => {
        const stripPresets = getFeaturedReminderPresets(availablePresets, 6);
        const presentGroups = REMINDER_PRESET_GROUPS.filter((grp) =>
          availablePresets.some((p) => p.group === grp)
        );
        const normalizedPresetQuery = presetSearch.trim().toLowerCase();
        const filteredCatalogPresets = availablePresets.filter((p) => {
          if (presetGroupFilter !== 'all' && p.group !== presetGroupFilter) return false;
          if (normalizedPresetQuery) {
            const hay = `${p.label} ${p.description} ${p.group} ${p.intervalBadge}`.toLowerCase();
            if (!hay.includes(normalizedPresetQuery)) return false;
          }
          return true;
        });

        return (
          <section className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <h2 className="text-xs font-semibold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                <span>Modelli scadenze · apri anteprima e conferma</span>
              </h2>
              {availablePresets.length > stripPresets.length && (
                <button
                  type="button"
                  onClick={() => setShowAllPresets((v) => !v)}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-semibold text-brand-700 dark:text-brand-300 inline-flex items-center gap-1 transition-colors"
                >
                  <span>
                    {showAllPresets
                      ? 'Comprimi catalogo modelli'
                      : `Tutti i modelli auto (${availablePresets.length})`}
                  </span>
                </button>
              )}
            </div>

            {!showAllPresets ? (
              <div className="flex md:flex-wrap items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 pb-0.5">
                {stripPresets.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => handleQuickAddPreset(preset)}
                    title={preset.description}
                    className="min-h-[42px] md:min-h-[34px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3.5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
                    <button
                      type="button"
                      onClick={() => setPresetGroupFilter('all')}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        presetGroupFilter === 'all'
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Tutti ({availablePresets.length})
                    </button>
                    {presentGroups.map((grp) => (
                      <button
                        key={grp}
                        type="button"
                        onClick={() => setPresetGroupFilter(grp)}
                        className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          presetGroupFilter === grp
                            ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {grp}
                      </button>
                    ))}
                  </div>
                  <div className="relative sm:w-56 shrink-0">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={presetSearch}
                      onChange={(e) => setPresetSearch(e.target.value)}
                      placeholder="Cerca modello (es. GPL, gomme...)"
                      className="w-full min-h-[34px] pl-8 pr-2.5 py-1 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                </div>

                {filteredCatalogPresets.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    Nessun modello trovato per questo filtro.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                    {filteredCatalogPresets.map((preset) => (
                      <button
                        key={`cat-${preset.key}`}
                        type="button"
                        onClick={() => handleQuickAddPreset(preset)}
                        className="text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 hover:border-emerald-300 dark:hover:border-emerald-500/40 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 px-3 py-2.5 flex items-start justify-between gap-2 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                            <span>{preset.group}</span>
                            <span aria-hidden="true"> · </span>
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              {preset.intervalBadge}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                            {preset.description}
                          </div>
                        </div>
                        <Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })()}

      {/* ==================== ELENCO PROMEMORIA ==================== */}
      <section className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5 md:p-1 md:rounded-xl md:bg-slate-100/90 md:dark:bg-slate-900 md:border md:border-slate-200/80 md:dark:border-slate-800">
                      {filterTabs.map((tab) => {
                        const active = filterCategory === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterCategory(tab.id)}
                className={`min-h-[42px] md:min-h-[34px] inline-flex items-center gap-1.5 px-3.5 md:px-3 py-1.5 text-xs font-semibold rounded-xl md:rounded-lg transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 md:bg-white md:text-slate-900 md:dark:bg-slate-800 md:dark:text-slate-100 md:shadow-xs'
                    : 'bg-white dark:bg-slate-900 md:bg-transparent md:dark:bg-transparent text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800 md:border-0 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>
                  {tab.label}
                  {tab.count !== undefined ? ` · ${tab.count}` : ''}
                </span>
              </button>
            );
                      })}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
          <div className="relative flex-1 lg:w-64">
            <Search className="w-4 h-4 md:w-3.5 md:h-3.5 text-slate-400 dark:text-slate-500 absolute left-3.5 md:left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca promemoria, note..."
              className="w-full h-11 md:h-9 pl-10 md:pl-8 pr-10 md:pr-8 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl md:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onClick={() => setSearchQuery('')}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 md:w-7 md:h-7 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4 md:w-3.5 md:h-3.5" />
              </button>
            )}
          </div>

          <SplitSortControl
            value={sort.key}
            direction={sort.dir}
            options={REMINDER_SORT_OPTIONS}
            onChangeKey={(key, defaultDir) => handleChangeSort({ key, dir: defaultDir })}
            onToggleDirection={() =>
              handleChangeSort((prev) => ({
                key: prev.key,
                dir: prev.dir === 'asc' ? 'desc' : 'asc',
              }))
            }
            ariaLabel="Ordina promemoria"
            className="hidden md:inline-flex"
          />

          <div className="hidden md:inline-flex items-center p-1 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-100/90 dark:bg-slate-900 shrink-0">
            <button
              type="button"
              onClick={() => handleChangeViewMode('grid')}
              title="Vista a schede / griglia"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Griglia</span>
            </button>
            <button
              type="button"
              onClick={() => handleChangeViewMode('list')}
              title="Vista a elenco compatto"
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                viewMode === 'list'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Elenco</span>
            </button>
          </div>
        </div>
      </div>

      {/* ==================== REMINDERS LIST / MOBILE CARDS / GRID ==================== */}
      {(() => {
        const renderDesktopRemindersCollection = (items: EnrichedReminderEntry[]) =>
          viewMode === 'list' ? (
              <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-200 dark:divide-slate-800">
                {items.map(({ reminder, lifecycle }) => {
                  const catMeta =
                    REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
                  const renewMeta = getReminderRenewButtonMeta(reminder);
                  const pctRounded = formatReminderProgressPct(lifecycle, reminder.completed);
                  const isBattery = /\bbatteria\b/i.test(reminder.title);
                  const capPct =
                    typeof reminder.capacityPct === 'number'
                      ? reminder.capacityPct
                      : isBattery && typeof carProfile.batteryCapacityPct === 'number'
                        ? carProfile.batteryCapacityPct
                        : undefined;
                  const capDate =
                    reminder.capacityCheckedDate ||
                    (isBattery ? normalizeReminderDateIso(carProfile.batteryCapacityDate) : '');
                  const capMeta = capPct !== undefined ? getBatteryCapacityMeta(capPct) : null;

                  const barColor = reminder.completed
                    ? 'bg-emerald-500'
                    : !reminder.notifyEnabled
                      ? 'bg-indigo-500'
                      : lifecycle.isOverdue
                        ? 'bg-rose-500'
                        : lifecycle.isInWarningWindow
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';

                  const remainingColor = reminder.completed
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : lifecycle.isOverdue
                      ? 'text-rose-600 dark:text-rose-300'
                      : lifecycle.isInWarningWindow
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-700 dark:text-slate-300';

                  const attachCtx = attachmentContextByReminderId.get(reminder.id);
                  const qMeta = attachCtx?.qMeta ?? resolveReminderQuietanza(reminder, carDocuments, allDocuments);
                  const linkedDocs =
                    attachCtx?.linkedDocs ??
                    getLinkedDocumentsForReminder(
                      allDocuments,
                      reminder.id,
                      reminder.quietanzaDocId,
                      reminder.sourceDocId
                    );
                  const totalAttachmentCount = (qMeta ? 1 : 0) + linkedDocs.length;
                  const isAttachOpen = Boolean(openAttachmentsIds[reminder.id]);
                  const isUploadingQ = uploadingQuietanzaId === reminder.id;
                  const isUploadingDoc = uploadingDocReminderId === reminder.id;
                  const isUploadingAny = isUploadingQ || isUploadingDoc;
                  const isCarRem = isCarRelatedReminder(reminder, carProfile.plate);
                  const isInsuranceRem = isCarInsuranceReminder(reminder);
                  const reminderLinks = reminder.links || [];
                  const canQuickAttachDoc =
                    !readOnly &&
                    !reminder.isQuick &&
                    (reminder.category === 'casa_mutuo' ||
                      reminder.category === 'auto_manutenzione' ||
                      reminder.category === 'auto_pagamento' ||
                      reminder.category === 'reso_garanzia' ||
                      totalAttachmentCount > 0);
                  const showAttachmentsTrigger =
                    totalAttachmentCount > 0 || canQuickAttachDoc || (!readOnly && isInsuranceRem);
                  const paidLabel =
                    reminder.category === 'casa_mutuo'
                      ? 'Importo'
                      : isInsuranceRem
                        ? 'Pagata'
                        : 'Pagato';
                  const hasMetaRow =
                    Boolean(reminder.bankName) ||
                    typeof reminder.paidPriceEur === 'number' ||
                    Boolean(reminder.lastRenewalDate) ||
                    (isCarRem && Boolean(onOpenCar)) ||
                    ((totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
                      Boolean(onOpenDocuments));
                  const showUtilityRow =
                    showAttachmentsTrigger || !readOnly || reminderLinks.length > 0;

                  return (
                    <div
                      key={reminder.id}
                      className={`px-4 py-4 transition-colors hover:bg-slate-50/75 dark:hover:bg-slate-800/35 space-y-3 ${
                        reminder.completed ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                        <div className="min-w-0 lg:flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-semibold text-slate-700 dark:text-slate-300">
                              {reminder.isQuick ? 'Rapido' : catMeta.shortLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            {reminder.isQuick ? (
                              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                                {reminder.repeatDaily ? (
                                  <>
                                    <Repeat className="w-3 h-3" />
                                    Ogni giorno
                                  </>
                                ) : (
                                  <>
                                    <Zap className="w-3 h-3" />
                                    Avviso singolo
                                  </>
                                )}
                              </span>
                            ) : reminder.notifyEnabled ? (
                              <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                                <Bell className="w-3 h-3" />
                                Avviso {reminder.leadMonths > 0 ? `${reminder.leadMonths}m` : ''}
                                {reminder.leadMonths > 0 && reminder.leadDays > 0 ? ' ' : ''}
                                {reminder.leadDays > 0 ? `${reminder.leadDays}g` : ''} prima
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                                <BellOff className="w-3 h-3" />
                                Nessun avviso
                              </span>
                            )}
                            {(reminder.renewalCount || 0) > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {renewMeta.counterWord} {reminder.renewalCount}x
                                </span>
                              </>
                            )}
                            {reminder.notifyEnabled &&
                              (reminder.notifyEmail || reminder.notifyWhatsapp) && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="inline-flex items-center gap-1.5">
                                    {reminder.notifyEmail && (
                                      <span className="inline-flex items-center gap-0.5">
                                        <Mail className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                                        Email
                                      </span>
                                    )}
                                    {reminder.notifyWhatsapp && (
                                      <span className="inline-flex items-center gap-0.5">
                                        <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                        WA
                                      </span>
                                    )}
                                  </span>
                                </>
                              )}
                          </div>

                          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {reminder.title}
                          </h3>

                          {hasMetaRow && (
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                              {reminder.bankName && (
                                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                                  <Landmark className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                                  <span className="max-w-[180px] truncate">{reminder.bankName}</span>
                                </span>
                              )}
                              {typeof reminder.paidPriceEur === 'number' && (
                                <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                                  <Euro className="w-3 h-3 shrink-0" />
                                  <span>
                                    {paidLabel} {formatReminderPaidEur(reminder.paidPriceEur)}
                                  </span>
                                </span>
                              )}
                              {reminder.lastRenewalDate && (
                                <span className="font-mono text-slate-500 dark:text-slate-400">
                                  Rinnovo {formatIsoToItDate(reminder.lastRenewalDate)}
                                </span>
                              )}
                              {isCarRem && onOpenCar && (
                                <button
                                  type="button"
                                  onClick={onOpenCar}
                                  className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 hover:underline underline-offset-2"
                                >
                                  <Car className="w-3 h-3 shrink-0" />
                                  <span>Auto {reminder.vehiclePlate || carProfile.plate}</span>
                                </button>
                              )}
                              {(totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
                                onOpenDocuments && (
                                  <button
                                    type="button"
                                    onClick={onOpenDocuments}
                                    className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 hover:underline underline-offset-2"
                                  >
                                    <FileText className="w-3 h-3 shrink-0" />
                                    <span>Vedi in Documenti</span>
                                  </button>
                                )}
                            </div>
                          )}

                          {reminder.notes && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {reminder.notes}
                            </p>
                          )}

                          {reminderLinks.length > 0 && (
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              {reminderLinks.map((lnk) => {
                                const disp = formatReminderLinkDisplay(lnk);
                                return (
                                  <a
                                    key={lnk.url}
                                    href={lnk.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={lnk.url}
                                    className="inline-flex items-center gap-1.5 max-w-[230px] px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 hover:border-sky-300 dark:hover:border-sky-500/45 hover:bg-sky-50/70 dark:hover:bg-sky-500/10 text-[11px] font-medium text-sky-700 dark:text-sky-300 transition-colors"
                                  >
                                    <Link2 className="w-3 h-3 shrink-0" />
                                    <span className="truncate">{disp.title}</span>
                                    <ExternalLink className="w-2.5 h-2.5 opacity-70 shrink-0" />
                                  </a>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between lg:justify-end gap-4 shrink-0">
                          {capPct !== undefined && capMeta && (
                            <div className="flex items-center gap-2 shrink-0 pr-1">
                              <BatteryCellVisual percent={capPct} size="sm" />
                              <div className="leading-tight tabular-nums">
                                <div className="flex items-baseline gap-1.5">
                                  <span className={`font-mono font-bold text-sm ${capMeta.textClass}`}>
                                    {capPct}%
                                  </span>
                                  <span className={`text-[11px] font-semibold ${capMeta.textClass}`}>
                                    {capMeta.shortLabel}
                                  </span>
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                                  Capacità{capDate ? ` · ${formatIsoToItDate(capDate)}` : ''}
                                </div>
                              </div>
                            </div>
                          )}

                          {lifecycle.kmProgressPct !== undefined && reminder.intervalKm && (
                            <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                              <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              <span>
                                {lifecycle.kmElapsed?.toLocaleString('it-IT')}/
                                {reminder.intervalKm.toLocaleString('it-IT')} km
                              </span>
                            </div>
                          )}

                          <div className="w-56 space-y-1 tabular-nums">
                            <div className="flex items-center justify-between text-[11px] gap-2">
                              <span className={`font-semibold truncate ${remainingColor}`}>
                                {lifecycle.remainingHumanLabel}
                              </span>
                              <span className="font-mono text-slate-500 dark:text-slate-400 shrink-0">
                                {pctRounded.toFixed(0)}%
                              </span>
                            </div>
                            <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${barColor}`}
                                style={{
                                  width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                                }}
                              />
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 dark:text-slate-400">
                              <span>{formatIsoToItDate(lifecycle.startDateIso)}</span>
                              <span>
                                {reminder.isQuick
                                  ? `Dal ${formatIsoToItDate(lifecycle.alertStartIso || lifecycle.dueDateIso)}`
                                  : `→ ${formatIsoToItDate(lifecycle.dueDateIso)}`}
                              </span>
                            </div>
                          </div>

                          {!readOnly && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              {reminder.isQuick && !reminder.completed && lifecycle.isQuickTriggered && (
                                <button
                                  type="button"
                                  onClick={() => requestSnoozeQuickOneHour(reminder)}
                                  title="Rimanda di 1 ora"
                                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
                                >
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>+1h</span>
                                </button>
                              )}
                              {reminder.renewable && (
                                <button
                                  type="button"
                                  onClick={() => openRenewOrCycle(reminder)}
                                  title={renewMeta.tooltip}
                                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors whitespace-nowrap shrink-0"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                  <span>{renewMeta.desktopListLabel}</span>
                                </button>
                              )}
                              {reminder.postponeMonths &&
                                reminder.postponeMonths > 0 &&
                                !reminder.completed && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      requestPostponeReminderMonths(
                                        reminder,
                                        reminder.postponeMonths!
                                      )
                                    }
                                    title={`Segna fatto e sposta di ${reminder.postponeMonths} ${
                                      reminder.postponeMonths === 1 ? 'mese' : 'mesi'
                                    }`}
                                    className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                                      !reminder.renewable
                                        ? 'text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300'
                                        : 'text-sky-700 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/35 hover:bg-sky-100 dark:hover:bg-sky-500/25'
                                    }`}
                                  >
                                    <FastForward className="w-3.5 h-3.5" />
                                    <span>
                                      {!reminder.renewable
                                        ? `Fatto (+${reminder.postponeMonths}m)`
                                        : `+${reminder.postponeMonths}m`}
                                    </span>
                                  </button>
                                )}
                              {(!reminder.renewable || reminder.completed) && (
                                <button
                                  type="button"
                                  onClick={() => requestToggleCompleted(reminder)}
                                  className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 ${
                                    reminder.completed
                                      ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                                      : reminder.postponeMonths && reminder.postponeMonths > 0
                                        ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                                        : 'text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300'
                                  }`}
                                >
                                  {reminder.completed ? (
                                    <>
                                      <RotateCcw className="w-3.5 h-3.5" />
                                      <span>Riapri</span>
                                    </>
                                  ) : (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>
                                        {reminder.postponeMonths && reminder.postponeMonths > 0
                                          ? 'Completa'
                                          : 'Fatto'}
                                      </span>
                                    </>
                                  )}
                                </button>
                              )}
                              {!reminder.completed && (
                                <button
                                  type="button"
                                  onClick={() => openPostponeModal(reminder)}
                                  className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                                  aria-label="Posticipa di tot mesi"
                                  title="Posticipa di tot mesi..."
                                >
                                  <FastForward className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openEditForm(reminder)}
                                className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                                aria-label="Modifica promemoria"
                                title="Modifica"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(reminder)}
                                className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-xl transition-colors"
                                aria-label="Elimina promemoria"
                                title="Elimina"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>

                      {showUtilityRow && (
                        <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800/80 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {showAttachmentsTrigger && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenAttachmentsIds((prev) => ({
                                      ...prev,
                                      [reminder.id]: !isAttachOpen,
                                    }))
                                  }
                                  title={`Allegati (${totalAttachmentCount})`}
                                  className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] rounded-lg border transition-colors whitespace-nowrap ${
                                    totalAttachmentCount > 0
                                      ? isAttachOpen
                                        ? 'font-semibold text-emerald-900 bg-emerald-100 border-emerald-400 dark:text-emerald-100 dark:bg-emerald-500/30 dark:border-emerald-400/80 shadow-sm shadow-emerald-500/20'
                                        : 'font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border-emerald-300 dark:text-emerald-200 dark:hover:text-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:border-emerald-400/60'
                                      : 'font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-800 border-transparent'
                                  }`}
                                >
                                  <Paperclip
                                    className={`w-3.5 h-3.5 ${
                                      totalAttachmentCount > 0
                                        ? 'text-emerald-600 dark:text-emerald-300'
                                        : 'text-slate-500 dark:text-slate-400'
                                    }`}
                                  />
                                  <span>Allegati ({totalAttachmentCount})</span>
                                  {isAttachOpen ? (
                                    <ChevronUp className="w-3 h-3 opacity-80" />
                                  ) : (
                                    <ChevronDown className="w-3 h-3 opacity-80" />
                                  )}
                                </button>
                              )}

                              {!readOnly && (canQuickAttachDoc || isInsuranceRem) && (
                                <button
                                  type="button"
                                  disabled={isUploadingAny}
                                  onClick={() => {
                                    if (isInsuranceRem && !qMeta) {
                                      quietanzaTargetRef.current = reminder;
                                      quietanzaInputRef.current?.click();
                                    } else {
                                      linkedDocTargetRef.current = reminder;
                                      linkedDocInputRef.current?.click();
                                    }
                                  }}
                                  title={isInsuranceRem && !qMeta ? 'Allega quietanza' : 'Allega file'}
                                  aria-label={isInsuranceRem && !qMeta ? 'Allega quietanza' : 'Allega file'}
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:border-sky-500/30 rounded-lg transition-colors disabled:opacity-50 whitespace-nowrap"
                                >
                                  {isUploadingAny ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Upload className="w-3 h-3" />
                                  )}
                                  <span>
                                    {isUploadingAny
                                      ? 'Carico...'
                                      : isInsuranceRem && !qMeta
                                        ? 'Allega quietanza'
                                        : 'Allega'}
                                  </span>
                                </button>
                              )}

                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => openQuickLinkModal(reminder)}
                                  title="Aggiungi o gestisci link esterni"
                                  className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-600 hover:text-sky-700 bg-slate-100/85 hover:bg-sky-50 border border-slate-200/80 hover:border-sky-200 dark:text-slate-300 dark:hover:text-sky-300 dark:bg-slate-800/75 dark:hover:bg-sky-500/15 dark:border-slate-700/80 dark:hover:border-sky-500/35 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>
                                    {reminderLinks.length > 0
                                      ? `Link (${reminderLinks.length})`
                                      : '+ Link'}
                                  </span>
                                </button>
                              )}
                            </div>
                          </div>

                          {isAttachOpen && (
                            <ReminderAttachmentsPanel
                              reminderId={reminder.id}
                              qMeta={qMeta}
                              linkedDocs={linkedDocs}
                              readOnly={readOnly}
                              isInsuranceRem={isInsuranceRem}
                              isUploadingQ={isUploadingQ}
                              isUploadingAny={isUploadingAny}
                              deletingQuietanza={deletingQuietanza}
                              deletingLinkedDoc={deletingLinkedDoc}
                              downloadingAttachmentKey={downloadingAttachmentKey}
                              layout="desktop"
                              onPreviewQuietanza={() => handlePreviewQuietanza(reminder)}
                              onDownloadQuietanza={
                                qMeta?.attachmentKey
                                  ? () => void handleDownloadReminderAttachment(reminder)
                                  : undefined
                              }
                              onReplaceQuietanza={() => {
                                quietanzaTargetRef.current = reminder;
                                quietanzaInputRef.current?.click();
                              }}
                              onUnlinkQuietanza={() => requestUnlinkQuietanza(reminder)}
                              onDeleteQuietanza={() => setPendingDeleteQuietanza(reminder)}
                              onToggleQuietanzaPinned={
                                qMeta?.linkedDoc && onToggleLinkedDocumentPinned
                                  ? () => void handleToggleLinkedDocPinned(qMeta.linkedDoc!)
                                  : undefined
                              }
                              onRenameQuietanza={
                                !readOnly && qMeta && (qMeta.linkedDoc ? Boolean(onRenameLinkedDocument) : true)
                                  ? () =>
                                      openRenameAttachment(reminder, {
                                        doc: qMeta.linkedDoc,
                                        isQuietanza: true,
                                        currentTitle: qMeta.fileName,
                                      })
                                  : undefined
                              }
                              onPreviewLinkedDoc={(doc) => handlePreviewLinkedDocument(reminder, doc)}
                              onDownloadLinkedDoc={(doc) =>
                                void handleDownloadReminderAttachment(reminder, doc)
                              }
                              onUnlinkLinkedDoc={
                                onUnlinkLinkedDocument
                                  ? (doc) => requestUnlinkLinkedDoc(reminder, doc)
                                  : undefined
                              }
                              onDeleteLinkedDoc={
                                onDeleteLinkedDocument
                                  ? (doc) =>
                                      setPendingDeleteLinkedDoc({
                                        doc,
                                        reminderId: reminder.id,
                                        reminderTitle: reminder.title,
                                      })
                                  : undefined
                              }
                              onToggleLinkedDocPinned={
                                onToggleLinkedDocumentPinned
                                  ? (doc) => void handleToggleLinkedDocPinned(doc)
                                  : undefined
                              }
                              onRenameLinkedDoc={
                                !readOnly && onRenameLinkedDocument
                                  ? (doc) =>
                                      openRenameAttachment(reminder, {
                                        doc,
                                        currentTitle: resolveDocumentDisplayFileName(
                                          doc.title,
                                          doc.fileName
                                        ),
                                      })
                                  : undefined
                              }
                              onAddAttachment={
                                !readOnly && (canQuickAttachDoc || isInsuranceRem)
                                  ? () => {
                                      if (isInsuranceRem && !qMeta) {
                                        quietanzaTargetRef.current = reminder;
                                        quietanzaInputRef.current?.click();
                                      } else {
                                        linkedDocTargetRef.current = reminder;
                                        linkedDocInputRef.current?.click();
                                      }
                                    }
                                  : undefined
                              }
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {items.map(({ reminder, lifecycle }) => {
                  const catMeta =
                    REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
                  const renewMeta = getReminderRenewButtonMeta(reminder);
                  const pctRounded = formatReminderProgressPct(lifecycle, reminder.completed);
                  const isBattery = /\bbatteria\b/i.test(reminder.title);
                  const capPct =
                    typeof reminder.capacityPct === 'number'
                      ? reminder.capacityPct
                      : isBattery && typeof carProfile.batteryCapacityPct === 'number'
                        ? carProfile.batteryCapacityPct
                        : undefined;
                  const capDate =
                    reminder.capacityCheckedDate ||
                    (isBattery ? normalizeReminderDateIso(carProfile.batteryCapacityDate) : '');
                  const capMeta = capPct !== undefined ? getBatteryCapacityMeta(capPct) : null;

                  const barColor = reminder.completed
                    ? 'bg-emerald-500'
                    : !reminder.notifyEnabled
                      ? 'bg-indigo-500'
                      : lifecycle.isOverdue
                        ? 'bg-rose-500'
                        : lifecycle.isInWarningWindow
                          ? 'bg-amber-500'
                          : 'bg-emerald-500';

                  const cardBorder = reminder.completed
                    ? 'border-slate-200 dark:border-slate-800 opacity-80'
                    : lifecycle.isOverdue
                      ? 'border-rose-300 dark:border-rose-500/45'
                      : lifecycle.isInWarningWindow
                        ? 'border-amber-300 dark:border-amber-500/45'
                        : 'border-slate-200 dark:border-slate-800';

                  const attachCtx = attachmentContextByReminderId.get(reminder.id);
                  const qMeta = attachCtx?.qMeta ?? resolveReminderQuietanza(reminder, carDocuments, allDocuments);
                  const isUploadingQ = uploadingQuietanzaId === reminder.id;
                  const linkedDocs =
                    attachCtx?.linkedDocs ??
                    getLinkedDocumentsForReminder(
                      allDocuments,
                      reminder.id,
                      reminder.quietanzaDocId,
                      reminder.sourceDocId
                    );
                  const totalAttachmentCount = (qMeta ? 1 : 0) + linkedDocs.length;
                  const isAttachOpen = Boolean(openAttachmentsIds[reminder.id]);
                  const isCarRem = isCarRelatedReminder(reminder, carProfile.plate);
                  const isInsuranceRem = isCarInsuranceReminder(reminder);
                  const isUploadingDoc = uploadingDocReminderId === reminder.id;
                  const isUploadingAny = isUploadingQ || isUploadingDoc;
                  const reminderLinks = reminder.links || [];
                  const canQuickAttachDoc =
                    !readOnly &&
                    !reminder.isQuick &&
                    (reminder.category === 'casa_mutuo' ||
                      reminder.category === 'auto_manutenzione' ||
                      reminder.category === 'auto_pagamento' ||
                      reminder.category === 'reso_garanzia' ||
                      totalAttachmentCount > 0);
                  const showAttachmentsBar =
                    totalAttachmentCount > 0 || canQuickAttachDoc || (!readOnly && isInsuranceRem);
                  const showCrossLinks =
                    (isCarRem && Boolean(onOpenCar)) ||
                    ((totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
                      Boolean(onOpenDocuments));
                  const hasMetaRow =
                    Boolean(reminder.bankName) ||
                    typeof reminder.paidPriceEur === 'number' ||
                    Boolean(reminder.lastRenewalDate) ||
                    showCrossLinks;

                  return (
                    <article
                      key={reminder.id}
                      className={`bg-white dark:bg-slate-900/80 border ${cardBorder} rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-3.5`}
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-slate-700 dark:text-slate-300">
                                {reminder.isQuick ? 'Rapido' : catMeta.shortLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              {reminder.isQuick ? (
                                <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium">
                                  {reminder.repeatDaily ? (
                                    <>
                                      <Repeat className="w-3 h-3" />
                                      Ogni giorno
                                    </>
                                  ) : (
                                    <>
                                      <Zap className="w-3 h-3" />
                                      Avviso singolo
                                    </>
                                  )}
                                </span>
                              ) : reminder.notifyEnabled ? (
                                <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium">
                                  <Bell className="w-3 h-3" />
                                  Avviso {reminder.leadMonths > 0 ? `${reminder.leadMonths} mesi` : ''}{' '}
                                  {reminder.leadDays > 0 ? `${reminder.leadDays} gg` : ''} prima
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300 font-medium">
                                  <BellOff className="w-3 h-3" />
                                  Nessun avviso
                                </span>
                              )}
                              {(reminder.renewalCount || 0) > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono tabular-nums">
                                    {renewMeta.counterWord} {reminder.renewalCount}x
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                              {reminder.title}
                            </h3>

                            {hasMetaRow && (
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300 pt-0.5">
                                {reminder.bankName && (
                                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                                    <Landmark className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0" />
                                    <span className="max-w-[160px] truncate">{reminder.bankName}</span>
                                  </span>
                                )}
                                {typeof reminder.paidPriceEur === 'number' && (
                                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                                    <Euro className="w-3 h-3 shrink-0" />
                                    <span>
                                      {reminder.category === 'casa_mutuo'
                                        ? 'Importo'
                                        : isInsuranceRem
                                          ? 'Pagata'
                                          : 'Pagato'}{' '}
                                      {formatReminderPaidEur(reminder.paidPriceEur)}
                                    </span>
                                  </span>
                                )}
                                {reminder.lastRenewalDate && (
                                  <span className="font-mono text-slate-500 dark:text-slate-400">
                                    Rinnovo {formatIsoToItDate(reminder.lastRenewalDate)}
                                  </span>
                                )}
                                {isCarRem && onOpenCar && (
                                  <button
                                    type="button"
                                    onClick={onOpenCar}
                                    className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 hover:underline underline-offset-2"
                                  >
                                    <Car className="w-3 h-3 shrink-0" />
                                    <span>
                                      {reminder.vehiclePlate
                                        ? `Auto ${reminder.vehiclePlate}`
                                        : 'Auto'}
                                    </span>
                                  </button>
                                )}
                                {(totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
                                  onOpenDocuments && (
                                    <button
                                      type="button"
                                      onClick={onOpenDocuments}
                                      className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 hover:underline underline-offset-2"
                                    >
                                      <FileText className="w-3 h-3 shrink-0" />
                                      <span>Documenti</span>
                                    </button>
                                  )}
                              </div>
                            )}
                          </div>

                          {!readOnly && (
                            <div className="flex items-center gap-1 shrink-0 -mr-1">
                              <button
                                type="button"
                                onClick={() => openEditForm(reminder)}
                                className="w-9 h-9 flex items-center justify-center text-slate-500 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors"
                                aria-label="Modifica promemoria"
                                title="Modifica"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(reminder)}
                                className="w-9 h-9 flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-xl transition-colors"
                                aria-label="Elimina promemoria"
                                title="Elimina"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {capPct !== undefined && capMeta ? (
                          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-1">
                            <div className="flex items-center gap-3 sm:pr-4 sm:border-r sm:border-slate-200 dark:sm:border-slate-800 shrink-0">
                              <BatteryCellVisual percent={capPct} size="md" />
                              <div className="tabular-nums space-y-0.5">
                                <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                  Capacità residua
                                </div>
                                <div className="flex items-baseline gap-2">
                                  <span className={`text-xl font-bold font-mono leading-none ${capMeta.textClass}`}>
                                    {capPct}%
                                  </span>
                                  <span className={`text-[11px] font-semibold ${capMeta.textClass}`}>
                                    {capMeta.statusLabel}
                                  </span>
                                </div>
                                {capDate && (
                                  <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                                    Misurata il {formatIsoToItDate(capDate)}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between text-xs tabular-nums gap-x-2 gap-y-0.5">
                                <span className="font-medium text-slate-700 dark:text-slate-300 shrink-0">
                                  Vita: <strong className="font-mono">{pctRounded.toFixed(1).replace('.', ',')}%</strong>
                                </span>
                                <span
                                  className={`font-semibold text-right whitespace-nowrap ${
                                    reminder.completed
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : lifecycle.isOverdue
                                        ? 'text-rose-600 dark:text-rose-300'
                                        : lifecycle.isInWarningWindow
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  {lifecycle.remainingHumanLabel}
                                </span>
                              </div>

                              <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full transition-all duration-300 ${barColor}`}
                                  style={{
                                    width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                                  }}
                                />
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                                <span>{formatIsoToItDate(lifecycle.startDateIso)}</span>
                                <span>{lifecycle.durationLabel}</span>
                                <span>{formatIsoToItDate(lifecycle.dueDateIso)}</span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between text-xs tabular-nums gap-x-2 gap-y-0.5">
                              <span className="font-medium text-slate-700 dark:text-slate-300 shrink-0">
                                Vita trascorsa:{' '}
                                <strong className="font-mono">{pctRounded.toFixed(1).replace('.', ',')}%</strong>
                              </span>
                              <span
                                className={`font-semibold text-right whitespace-nowrap ${
                                  reminder.completed
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : lifecycle.isOverdue
                                      ? 'text-rose-600 dark:text-rose-300'
                                      : lifecycle.isInWarningWindow
                                        ? 'text-amber-700 dark:text-amber-300'
                                        : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                {lifecycle.remainingHumanLabel}
                              </span>
                            </div>

                            <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${barColor}`}
                                style={{
                                  width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                                }}
                              />
                            </div>

                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                              <span>
                                {reminder.isQuick
                                  ? `Creato: ${formatIsoToItDate(lifecycle.startDateIso)}`
                                  : `Inizio: ${formatIsoToItDate(lifecycle.startDateIso)}`}
                              </span>
                              <span>{lifecycle.durationLabel}</span>
                              <span>
                                {reminder.isQuick
                                  ? `Parte: ${formatIsoToItDate(lifecycle.alertStartIso || lifecycle.dueDateIso)}`
                                  : `Scadenza: ${formatIsoToItDate(lifecycle.dueDateIso)}`}
                              </span>
                            </div>
                          </div>
                        )}

                        {lifecycle.kmProgressPct !== undefined && reminder.intervalKm && (
                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1">
                            <div className="flex items-center justify-between text-[11px] tabular-nums">
                              <span className="inline-flex items-center gap-1 font-medium text-slate-700 dark:text-slate-300">
                                <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                                Percorrenza olio/intervento:
                              </span>
                              <span className="font-mono text-slate-900 dark:text-slate-100">
                                {lifecycle.kmElapsed?.toLocaleString('it-IT')} /{' '}
                                {reminder.intervalKm.toLocaleString('it-IT')} km
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full ${lifecycle.kmProgressPct >= 90 ? 'bg-rose-500' : 'bg-sky-500'}`}
                                style={{ width: `${Math.min(100, lifecycle.kmProgressPct)}%` }}
                              />
                            </div>
                          </div>
                        )}

                        {reminder.notes && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                            {reminder.notes}
                          </p>
                        )}

                        {reminderLinks.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {reminderLinks.map((lnk) => {
                              const disp = formatReminderLinkDisplay(lnk);
                              return (
                                <a
                                  key={lnk.url}
                                  href={lnk.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title={lnk.url}
                                  className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/75 border border-slate-200/80 dark:border-slate-700/80 hover:border-sky-300 dark:hover:border-sky-500/45 hover:bg-sky-50/70 dark:hover:bg-sky-500/10 text-[11px] font-medium text-sky-700 dark:text-sky-300 transition-colors"
                                >
                                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                                  <span className="truncate">{disp.title}</span>
                                  <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
                                </a>
                              );
                            })}
                          </div>
                        )}

                        {(showAttachmentsBar || !readOnly) && (
                          <div className="border-t border-slate-100 dark:border-slate-800/80 pt-2.5 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {showAttachmentsBar && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenAttachmentsIds((prev) => ({
                                        ...prev,
                                        [reminder.id]: !isAttachOpen,
                                      }))
                                    }
                                    title={`Allegati (${totalAttachmentCount})`}
                                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] transition-colors ${
                                      totalAttachmentCount > 0
                                        ? isAttachOpen
                                          ? 'font-semibold text-emerald-900 bg-emerald-100 border-emerald-400 dark:text-emerald-100 dark:bg-emerald-500/30 dark:border-emerald-400/80'
                                          : 'font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border-emerald-300 dark:text-emerald-200 dark:hover:text-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:border-emerald-400/60'
                                        : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
                                    }`}
                                  >
                                    <Paperclip
                                      className={`w-3.5 h-3.5 ${
                                        totalAttachmentCount > 0
                                          ? 'text-emerald-600 dark:text-emerald-300'
                                          : 'text-slate-500 dark:text-slate-400'
                                      }`}
                                    />
                                    <span>Allegati ({totalAttachmentCount})</span>
                                    {isAttachOpen ? (
                                      <ChevronUp
                                        className={`w-3 h-3 ${
                                          totalAttachmentCount > 0
                                            ? 'text-emerald-600 dark:text-emerald-300'
                                            : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                      />
                                    ) : (
                                      <ChevronDown
                                        className={`w-3 h-3 ${
                                          totalAttachmentCount > 0
                                            ? 'text-emerald-600 dark:text-emerald-300'
                                            : 'text-slate-500 dark:text-slate-400'
                                        }`}
                                      />
                                    )}
                                  </button>
                                )}

                                {!readOnly && (
                                  <button
                                    type="button"
                                    onClick={() => openQuickLinkModal(reminder)}
                                    title="Aggiungi o gestisci link esterni"
                                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-slate-600 hover:text-sky-700 bg-slate-100/85 hover:bg-sky-50 border border-slate-200/80 hover:border-sky-200 dark:text-slate-300 dark:hover:text-sky-300 dark:bg-slate-800/75 dark:hover:bg-sky-500/15 dark:border-slate-700/80 dark:hover:border-sky-500/35 rounded-lg transition-colors"
                                  >
                                    <Link2 className="w-3 h-3" />
                                    <span>
                                      {reminderLinks.length > 0
                                        ? `Link (${reminderLinks.length})`
                                        : '+ Link'}
                                    </span>
                                  </button>
                                )}
                              </div>

                              {!readOnly && (canQuickAttachDoc || isInsuranceRem) && (
                                <button
                                  type="button"
                                  disabled={isUploadingAny}
                                  onClick={() => {
                                    if (isInsuranceRem && !qMeta) {
                                      quietanzaTargetRef.current = reminder;
                                      quietanzaInputRef.current?.click();
                                    } else {
                                      linkedDocTargetRef.current = reminder;
                                      linkedDocInputRef.current?.click();
                                    }
                                  }}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:border-sky-500/30 rounded-lg transition-colors disabled:opacity-50"
                                >
                                  {isUploadingAny ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  ) : (
                                    <Upload className="w-3 h-3" />
                                  )}
                                  <span>
                                    {isUploadingAny
                                      ? 'Carico...'
                                      : isInsuranceRem && !qMeta
                                        ? 'Allega quietanza'
                                        : 'Allega file'}
                                  </span>
                                </button>
                              )}
                            </div>

                            {isAttachOpen && (
                              <ReminderAttachmentsPanel
                                reminderId={reminder.id}
                                qMeta={qMeta}
                                linkedDocs={linkedDocs}
                                readOnly={readOnly}
                                isInsuranceRem={isInsuranceRem}
                                isUploadingQ={isUploadingQ}
                                isUploadingAny={isUploadingAny}
                                deletingQuietanza={deletingQuietanza}
                                deletingLinkedDoc={deletingLinkedDoc}
                                downloadingAttachmentKey={downloadingAttachmentKey}
                                layout="desktop"
                                onPreviewQuietanza={() => handlePreviewQuietanza(reminder)}
                                onDownloadQuietanza={
                                  qMeta?.attachmentKey
                                    ? () => void handleDownloadReminderAttachment(reminder)
                                    : undefined
                                }
                                onReplaceQuietanza={() => {
                                  quietanzaTargetRef.current = reminder;
                                  quietanzaInputRef.current?.click();
                                }}
                                onUnlinkQuietanza={() => requestUnlinkQuietanza(reminder)}
                                onDeleteQuietanza={() => setPendingDeleteQuietanza(reminder)}
                                onToggleQuietanzaPinned={
                                  qMeta?.linkedDoc && onToggleLinkedDocumentPinned
                                    ? () => void handleToggleLinkedDocPinned(qMeta.linkedDoc!)
                                    : undefined
                                }
                                onRenameQuietanza={
                                  !readOnly && qMeta && (qMeta.linkedDoc ? Boolean(onRenameLinkedDocument) : true)
                                    ? () =>
                                        openRenameAttachment(reminder, {
                                          doc: qMeta.linkedDoc,
                                          isQuietanza: true,
                                          currentTitle: qMeta.fileName,
                                        })
                                    : undefined
                                }
                                onPreviewLinkedDoc={(doc) => handlePreviewLinkedDocument(reminder, doc)}
                                onDownloadLinkedDoc={(doc) =>
                                  void handleDownloadReminderAttachment(reminder, doc)
                                }
                                onUnlinkLinkedDoc={
                                  onUnlinkLinkedDocument
                                    ? (doc) => requestUnlinkLinkedDoc(reminder, doc)
                                    : undefined
                                }
                                onDeleteLinkedDoc={
                                  onDeleteLinkedDocument
                                    ? (doc) =>
                                        setPendingDeleteLinkedDoc({
                                          doc,
                                          reminderId: reminder.id,
                                          reminderTitle: reminder.title,
                                        })
                                    : undefined
                                }
                                onToggleLinkedDocPinned={
                                  onToggleLinkedDocumentPinned
                                    ? (doc) => void handleToggleLinkedDocPinned(doc)
                                    : undefined
                                }
                                onRenameLinkedDoc={
                                  !readOnly && onRenameLinkedDocument
                                    ? (doc) =>
                                        openRenameAttachment(reminder, {
                                          doc,
                                          currentTitle: resolveDocumentDisplayFileName(
                                            doc.title,
                                            doc.fileName
                                          ),
                                        })
                                    : undefined
                                }
                                onAddAttachment={
                                  !readOnly && (canQuickAttachDoc || isInsuranceRem)
                                    ? () => {
                                        if (isInsuranceRem && !qMeta) {
                                          quietanzaTargetRef.current = reminder;
                                          quietanzaInputRef.current?.click();
                                        } else {
                                          linkedDocTargetRef.current = reminder;
                                          linkedDocInputRef.current?.click();
                                        }
                                      }
                                    : undefined
                                }
                              />
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px]">
                        <div className="flex flex-wrap items-center gap-2 text-slate-500 dark:text-slate-400">
                          {reminder.notifyEnabled ? (
                            <>
                              {reminder.notifyEmail && (
                                <span className="inline-flex items-center gap-1">
                                  <Mail className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                                  Email
                                </span>
                              )}
                              {reminder.notifyWhatsapp && (
                                <span className="inline-flex items-center gap-1">
                                  <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  WhatsApp
                                </span>
                              )}
                              {reminder.lastNotifiedDate && (
                                <span className="font-mono">
                                  · Ultimo avviso: {formatIsoToItDate(reminder.lastNotifiedDate)}
                                </span>
                              )}
                            </>
                          ) : (
                            <span>Nessun avviso</span>
                          )}
                        </div>

                        {!readOnly && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {reminder.isQuick && !reminder.completed && lifecycle.isQuickTriggered && (
                              <button
                                type="button"
                                onClick={() => requestSnoozeQuickOneHour(reminder)}
                                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                +1 ora
                              </button>
                            )}
                            {reminder.renewable && (
                              <button
                                type="button"
                                onClick={() => openRenewOrCycle(reminder)}
                                title={renewMeta.tooltip}
                                className="min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors whitespace-nowrap"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>{renewMeta.gridLabel}</span>
                              </button>
                            )}
                            {reminder.postponeMonths &&
                              reminder.postponeMonths > 0 &&
                              !reminder.completed && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    requestPostponeReminderMonths(
                                      reminder,
                                      reminder.postponeMonths!
                                    )
                                  }
                                  className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold rounded-xl transition-colors whitespace-nowrap ${
                                    !reminder.renewable
                                      ? 'text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300'
                                      : 'text-sky-700 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/35 hover:bg-sky-100 dark:hover:bg-sky-500/25'
                                  }`}
                                >
                                  <FastForward className="w-3.5 h-3.5" />
                                  <span>
                                    {!reminder.renewable
                                      ? `Fatto (+${reminder.postponeMonths}m)`
                                      : `Posticipa +${reminder.postponeMonths}m`}
                                  </span>
                                </button>
                              )}
                            {!reminder.completed && !reminder.postponeMonths && (
                              <button
                                type="button"
                                onClick={() => openPostponeModal(reminder)}
                                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap"
                              >
                                <FastForward className="w-3.5 h-3.5" />
                                <span>Posticipa...</span>
                              </button>
                            )}
                            {(!reminder.renewable || reminder.completed) && (
                              <button
                                type="button"
                                onClick={() => requestToggleCompleted(reminder)}
                                className={`min-h-[36px] inline-flex items-center gap-1 px-3 py-1.5 font-semibold rounded-xl transition-colors whitespace-nowrap ${
                                  reminder.completed
                                    ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                                    : reminder.postponeMonths && reminder.postponeMonths > 0
                                      ? 'text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700'
                                      : 'text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300'
                                }`}
                              >
                                {reminder.completed ? (
                                  <>
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    Riapri
                                  </>
                                ) : (
                                  <>
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    {reminder.postponeMonths && reminder.postponeMonths > 0
                                      ? 'Completa'
                                      : 'Fatto'}
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            );

        return (
          <div className="space-y-4">
            {filteredItems.length === 0 ? (
              <div className="bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center space-y-3">
                <Bell className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {normalizedQuery ? 'Nessun risultato per la ricerca.' : 'Nessun promemoria in questa vista.'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                    {normalizedQuery
                      ? 'Prova con un termine diverso oppure azzera il filtro di ricerca.'
                      : 'Usa i Modelli pronti qui sopra oppure tocca Nuovo promemoria per monitorare una scadenza.'}
                  </p>
                </div>
                {!readOnly && !normalizedQuery && (
                  <button
                    type="button"
                    onClick={() => openNewForm()}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-brand-600 hover:bg-brand-700 dark:bg-brand-400 dark:hover:bg-brand-300 rounded-xl transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Nuovo promemoria</span>
                  </button>
                )}
              </div>
            ) : (
              renderDesktopRemindersCollection(filteredItems)
            )}

            {filterCategory === 'all' && desktopCompletedItems.length > 0 && (
              <div className="pt-2 space-y-3">
                <div className="h-px bg-slate-200 dark:bg-slate-800" role="separator" />
                <button
                  type="button"
                  onClick={() => setCompletedExpanded((prev) => !prev)}
                  aria-expanded={completedExpanded}
                  className="w-full min-h-[42px] px-1 py-1.5 flex items-center justify-between gap-2 text-left hover:opacity-80 transition-opacity"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0 transition-transform duration-200 ${
                        completedExpanded ? 'rotate-180' : ''
                      }`}
                    />
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 tabular-nums">
                      Promemoria completati ({desktopCompletedItems.length})
                    </h3>
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                    {completedExpanded ? 'Chiudi' : 'Mostra'}
                  </span>
                </button>
                {completedExpanded && renderDesktopRemindersCollection(desktopCompletedItems)}
              </div>
            )}
          </div>
        );
      })()}
      </section>

      </div>

      {/* ==================== PORTALED MODALS & BOTTOM SHEETS (ABOVE MOBILE DOCK) ==================== */}
      {(mobileActionTarget ||
        (showForm && !readOnly) ||
        (showAmazonReturnModal && !readOnly) ||
        pendingDelete ||
        (pendingConfirmAction && !readOnly) ||
        (pendingPostponeTarget && !readOnly) ||
        (quickLinkTarget && !readOnly) ||
        (renewInsuranceTarget && !readOnly) ||
        (pendingDeleteQuietanza && !readOnly) ||
        (pendingDeleteLinkedDoc && !readOnly)) &&
        (() => {
          const modalsPortalNode = (
            <>
              {/* ==================== MOBILE QUICK ACTION BOTTOM SHEET ==================== */}
              {mobileActionTarget && (
                <SwipeableSheet
                  mobileBreakpoint="md"
                  onDismiss={() => setMobileActionTarget(null)}
                  backdropClassName="md:hidden fixed inset-0 z-[85] flex items-end justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs animate-sheet-backdrop-in"
                  sheetClassName="w-full bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[min(88dvh,100%)] overflow-y-auto animate-sheet-slide-up"
                  ariaLabel={mobileActionTarget.reminder.title}
                >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto my-3" />

            <div className="px-5 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {mobileActionTarget.reminder.isQuick
                    ? 'Promemoria rapido'
                    : REMINDER_CATEGORY_META[mobileActionTarget.reminder.category]?.shortLabel || 'Promemoria'}
                  {' · '}
                  {mobileActionTarget.lifecycle.durationLabel}
                </div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  {mobileActionTarget.reminder.title}
                </h3>
                <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                  {mobileActionTarget.lifecycle.remainingHumanLabel} ·{' '}
                  {mobileActionTarget.reminder.isQuick
                    ? `Avvio ${formatIsoToItDate(
                        mobileActionTarget.lifecycle.alertStartIso ||
                          mobileActionTarget.lifecycle.dueDateIso
                      )}`
                    : `Scade ${formatIsoToItDate(mobileActionTarget.lifecycle.dueDateIso)}`}
                </div>
                {(mobileActionTarget.reminder.bankName ||
                  typeof mobileActionTarget.reminder.paidPriceEur === 'number') && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {mobileActionTarget.reminder.bankName && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        <Landmark className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                        <span>{mobileActionTarget.reminder.bankName}</span>
                      </div>
                    )}
                    {typeof mobileActionTarget.reminder.paidPriceEur === 'number' && (
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/15 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono">
                        <Euro className="w-3 h-3" />
                        <span>
                          {mobileActionTarget.reminder.category === 'casa_mutuo'
                            ? 'Importo'
                            : isCarInsuranceReminder(mobileActionTarget.reminder)
                              ? 'Pagata'
                              : 'Pagato'}{' '}
                          {formatReminderPaidEur(mobileActionTarget.reminder.paidPriceEur)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
              <button
                type="button"
                aria-label="Chiudi menu azioni"
                onClick={() => setMobileActionTarget(null)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-2">
              {!readOnly &&
                mobileActionTarget.reminder.isQuick &&
                !mobileActionTarget.reminder.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      requestSnoozeQuickOneHour(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                  >
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Rimanda di 1 ora</span>
                  </button>
                )}

              {!readOnly &&
                mobileActionTarget.reminder.postponeMonths &&
                mobileActionTarget.reminder.postponeMonths > 0 &&
                !mobileActionTarget.reminder.completed && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      const m = target.postponeMonths!;
                      setMobileActionTarget(null);
                      requestPostponeReminderMonths(target, m);
                    }}
                    className={`w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl text-sm font-semibold ${
                      !mobileActionTarget.reminder.renewable
                        ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 text-white'
                        : 'bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-800 dark:text-sky-200'
                    }`}
                  >
                    <FastForward className="w-4 h-4 shrink-0" />
                    <span>
                      {!mobileActionTarget.reminder.renewable
                        ? `Fatto (+${mobileActionTarget.reminder.postponeMonths} ${
                            mobileActionTarget.reminder.postponeMonths === 1 ? 'mese' : 'mesi'
                          })`
                        : `Posticipa di ${mobileActionTarget.reminder.postponeMonths} ${
                            mobileActionTarget.reminder.postponeMonths === 1 ? 'mese' : 'mesi'
                          }`}
                    </span>
                  </button>
                )}

              {!readOnly && !mobileActionTarget.reminder.completed && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mobileActionTarget.reminder;
                    setMobileActionTarget(null);
                    openPostponeModal(target);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                >
                  <FastForward className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Posticipa di tot mesi...</span>
                </button>
              )}

              {!readOnly && mobileActionTarget.reminder.renewable && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mobileActionTarget.reminder;
                    setMobileActionTarget(null);
                    openRenewOrCycle(target);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 text-white text-sm font-semibold"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>{getReminderRenewButtonMeta(mobileActionTarget.reminder).sheetLabel}</span>
                </button>
              )}

              {(mobileActionTarget.reminder.links || []).map((lnk) => {
                const disp = formatReminderLinkDisplay(lnk);
                return (
                  <a
                    key={lnk.url}
                    href={lnk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileActionTarget(null)}
                    className="w-full min-h-[48px] flex items-center justify-between gap-3 px-4 rounded-2xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-800 dark:text-sky-200 text-sm font-semibold"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Link2 className="w-4 h-4 shrink-0" />
                      <span className="truncate">{disp.title}</span>
                    </span>
                    <ExternalLink className="w-4 h-4 opacity-75 shrink-0" />
                  </a>
                );
              })}

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mobileActionTarget.reminder;
                    setMobileActionTarget(null);
                    openQuickLinkModal(target);
                  }}
                  className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                >
                  <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>
                    {(mobileActionTarget.reminder.links?.length || 0) > 0
                      ? `Gestisci link (${mobileActionTarget.reminder.links?.length})`
                      : 'Aggiungi link web'}
                  </span>
                </button>
              )}

              {(() => {
                const target = mobileActionTarget.reminder;
                const qMeta = resolveReminderQuietanza(target, carDocuments, allDocuments);
                const rawLinkedDocs = getLinkedDocumentsForReminder(
                  allDocuments,
                  target.id,
                  target.quietanzaDocId,
                  target.sourceDocId
                );
                const linkedDocs = [...rawLinkedDocs].sort(
                  (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
                );
                const isCarRem = isCarRelatedReminder(target, carProfile.plate);
                const showQuietanzaActions = Boolean(qMeta) || (!readOnly && isCarInsuranceReminder(target));
                const showDocUploadAction = !readOnly && !target.isQuick && !isCarInsuranceReminder(target);
                const showCrossLinks =
                  (isCarRem && Boolean(onOpenCar)) ||
                  ((linkedDocs.length > 0 || Boolean(qMeta) || Boolean(target.sourceDocId)) &&
                    Boolean(onOpenDocuments));
                if (!showQuietanzaActions && linkedDocs.length === 0 && !showDocUploadAction && !showCrossLinks) {
                  return null;
                }
                return (
                  <>
                    {qMeta && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionTarget(null);
                            handlePreviewQuietanza(target);
                          }}
                          className="flex-1 min-w-0 min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-800 dark:text-sky-200 text-sm font-semibold"
                        >
                          <Eye className="w-4 h-4 shrink-0" />
                          {qMeta.isPinned && (
                            <Star
                              aria-label="Documento preferito"
                              className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0"
                            />
                          )}
                          <span className="truncate">Apri quietanza ({qMeta.fileName})</span>
                        </button>
                        {!readOnly && qMeta.linkedDoc && onToggleLinkedDocumentPinned && (
                          <button
                            type="button"
                            onClick={() => void handleToggleLinkedDocPinned(qMeta.linkedDoc!)}
                            aria-pressed={Boolean(qMeta.isPinned)}
                            aria-label={
                              qMeta.isPinned
                                ? `Rimuovi ${qMeta.fileName} dai preferiti`
                                : `Aggiungi ${qMeta.fileName} ai preferiti`
                            }
                            title={qMeta.isPinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                            className={`min-h-[48px] w-12 rounded-2xl inline-flex items-center justify-center shrink-0 transition-colors ${
                              qMeta.isPinned
                                ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-500 dark:text-amber-400'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-amber-500 dark:text-slate-500 dark:hover:text-amber-400'
                            }`}
                          >
                            <Star
                              className={`w-4 h-4 ${
                                qMeta.isPinned ? 'fill-amber-500 dark:fill-amber-400' : ''
                              }`}
                            />
                          </button>
                        )}
                        {!readOnly && (qMeta.linkedDoc ? Boolean(onRenameLinkedDocument) : true) && (
                          <button
                            type="button"
                            onClick={() => {
                              setMobileActionTarget(null);
                              openRenameAttachment(target, {
                                doc: qMeta.linkedDoc,
                                isQuietanza: true,
                                currentTitle: qMeta.fileName,
                              });
                            }}
                            aria-label={`Modifica titolo ${qMeta.fileName}`}
                            title="Modifica titolo allegato"
                            className="min-h-[48px] w-12 rounded-2xl inline-flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-300 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                    {showQuietanzaActions && !readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          quietanzaTargetRef.current = target;
                          quietanzaInputRef.current?.click();
                        }}
                        className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                      >
                        <Paperclip className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{qMeta ? 'Sostituisci file quietanza' : 'Allega quietanza (PDF o foto)'}</span>
                      </button>
                    )}
                    {linkedDocs.map((doc) => {
                      const docDisplayName = resolveDocumentDisplayFileName(
                        doc.title,
                        doc.fileName
                      );
                      return (
                        <div key={doc.id} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setMobileActionTarget(null);
                              handlePreviewLinkedDocument(target, doc);
                            }}
                            className="flex-1 min-w-0 min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 hover:bg-indigo-100 dark:hover:bg-indigo-500/25 text-indigo-800 dark:text-indigo-200 text-sm font-semibold"
                          >
                            <Eye className="w-4 h-4 shrink-0" />
                            {doc.pinned && (
                              <Star
                                aria-label="Documento preferito"
                                className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0"
                              />
                            )}
                            <span className="truncate">Apri {docDisplayName}</span>
                          </button>
                          {!readOnly && onToggleLinkedDocumentPinned && (
                            <button
                              type="button"
                              onClick={() => void handleToggleLinkedDocPinned(doc)}
                              aria-pressed={Boolean(doc.pinned)}
                              aria-label={
                                doc.pinned
                                  ? `Rimuovi ${docDisplayName} dai preferiti`
                                  : `Aggiungi ${docDisplayName} ai preferiti`
                              }
                              title={doc.pinned ? 'Rimuovi dai preferiti' : 'Aggiungi ai preferiti'}
                              className={`min-h-[48px] w-12 rounded-2xl inline-flex items-center justify-center shrink-0 transition-colors ${
                                doc.pinned
                                  ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-500 dark:text-amber-400'
                                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-amber-500 dark:text-slate-500 dark:hover:text-amber-400'
                              }`}
                            >
                              <Star
                                className={`w-4 h-4 ${
                                  doc.pinned ? 'fill-amber-500 dark:fill-amber-400' : ''
                                }`}
                              />
                            </button>
                          )}
                          {!readOnly && onRenameLinkedDocument && (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileActionTarget(null);
                                openRenameAttachment(target, {
                                  doc,
                                  currentTitle: docDisplayName,
                                });
                              }}
                              aria-label={`Modifica titolo ${docDisplayName}`}
                              title="Modifica titolo allegato"
                              className="min-h-[48px] w-12 rounded-2xl inline-flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-800 text-slate-600 hover:text-sky-600 dark:text-slate-300 dark:hover:text-sky-300 transition-colors"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {!readOnly && onUnlinkLinkedDocument && (
                            <button
                              type="button"
                              onClick={() => {
                                setMobileActionTarget(null);
                                requestUnlinkLinkedDoc(target, doc);
                              }}
                              title="Scollega dal promemoria (mantiene il file in Documenti)"
                              className="min-h-[48px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-500/15 text-slate-700 dark:text-slate-200 hover:text-amber-700 dark:hover:text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                            >
                              <Unlink className="w-4 h-4 shrink-0" />
                              <span>Scollega</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                    {showDocUploadAction && onUploadLinkedDocument && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          linkedDocTargetRef.current = target;
                          linkedDocInputRef.current?.click();
                        }}
                        className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                      >
                        <Paperclip className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span>Allega documento (PDF o foto)</span>
                      </button>
                    )}
                    {isCarRem && onOpenCar && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileActionTarget(null);
                          onOpenCar();
                        }}
                        className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 text-sky-800 dark:text-sky-200 text-sm font-semibold"
                      >
                        <Car className="w-4 h-4 shrink-0" />
                        <span>Apri scheda Auto {carProfile.plate}</span>
                      </button>
                    )}
                    {(linkedDocs.length > 0 || Boolean(qMeta) || Boolean(target.sourceDocId)) &&
                      onOpenDocuments && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileActionTarget(null);
                            onOpenDocuments();
                          }}
                          className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                        >
                          <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                          <span>Vedi in Documenti</span>
                        </button>
                      )}
                  </>
                );
              })()}

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    const target = mobileActionTarget.reminder;
                    setMobileActionTarget(null);
                    requestToggleCompleted(target);
                  }}
                  className={`w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl text-sm ${
                    !mobileActionTarget.reminder.completed &&
                    !mobileActionTarget.reminder.renewable &&
                    !(
                      mobileActionTarget.reminder.postponeMonths &&
                      mobileActionTarget.reminder.postponeMonths > 0
                    )
                      ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 text-white font-semibold'
                      : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 font-medium'
                  }`}
                >
                  {mobileActionTarget.reminder.completed ? (
                    <>
                      <RotateCcw className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Riapri promemoria</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          !mobileActionTarget.reminder.renewable &&
                          !(
                            mobileActionTarget.reminder.postponeMonths &&
                            mobileActionTarget.reminder.postponeMonths > 0
                          )
                            ? ''
                            : 'text-sky-600 dark:text-sky-400'
                        }`}
                      />
                      <span>
                        {mobileActionTarget.reminder.postponeMonths &&
                        mobileActionTarget.reminder.postponeMonths > 0
                          ? 'Completa definitivamente (archivia)'
                          : 'Segna come fatto'}
                      </span>
                    </>
                  )}
                </button>
              )}

              <a
                href={buildWhatsAppUrl(
                  notifyConfig.whatsappPhone,
                  buildSingleReminderWhatsappText(mobileActionTarget)
                )}
                target="_blank"
                rel="noreferrer"
                onClick={() => setMobileActionTarget(null)}
                className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
              >
                <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Condividi su WhatsApp</span>
              </a>

              {!readOnly && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      openEditForm(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-900 dark:text-slate-100 text-sm font-medium"
                  >
                    <Pencil className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
                    <span>Modifica date, notifiche o note</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = mobileActionTarget.reminder;
                      setMobileActionTarget(null);
                      setPendingDelete(target);
                    }}
                    className="w-full min-h-[48px] flex items-center gap-3 px-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-sm font-semibold"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Elimina promemoria</span>
                  </button>
                </>
              )}
            </div>
                </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: ADD / EDIT REMINDER ==================== */}
      {showForm && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={saving}
          onSubmit={handleSubmitForm}
          onDismiss={() => setShowForm(false)}
          backdropClassName="fixed inset-0 z-[85] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-3xl bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[min(92vh,100%)] overflow-hidden animate-sheet-slide-up"
          ariaLabel={editingId ? 'Modifica promemoria' : 'Nuovo promemoria'}
        >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                {editingId ? 'Modifica promemoria' : 'Nuovo promemoria'}
              </h3>
              <button
                type="button"
                aria-label="Chiudi modulo"
                onClick={() => setShowForm(false)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 sm:col-span-2 block">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Titolo promemoria *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder={
                      isMortgageForm
                        ? 'Es. Mutuo Casa'
                        : isBatteryForm
                          ? 'Es. Batteria Auto'
                          : isInsuranceForm
                            ? 'Es. Assicurazione Auto'
                            : 'Es. Batteria Auto / Restituzione iPhone / Mutuo Casa'
                    }
                    value={fTitle}
                    onChange={(e) => setFTitle(e.target.value)}
                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">Categoria</span>
                  <select
                    value={fCategory}
                    onChange={(e) => handleFormCategoryChange(e.target.value as ReminderCategory)}
                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                  >
                    {(Object.keys(REMINDER_CATEGORY_META) as ReminderCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {REMINDER_CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </label>

                {isCarVehicleForm && (
                  <label className="space-y-1 sm:col-span-2 block">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-slate-600 dark:text-slate-400 font-medium">
                        Targa auto
                      </span>
                      {carProfile.plate && (
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                          Da Macchina: {carProfile.plate}
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Car className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        maxLength={24}
                        autoCapitalize="characters"
                        placeholder={carProfile.plate || 'Es. EA218ES'}
                        value={fVehiclePlate}
                        onChange={(e) => {
                          const prevPlate = fVehiclePlate.trim().toUpperCase();
                          const nextPlate = e.target.value.toUpperCase();
                          setFVehiclePlate(nextPlate);
                          const cleanNext = nextPlate.trim();
                          if (prevPlate && cleanNext && prevPlate !== cleanNext) {
                            setFTitle((prevTitle) => {
                              const escaped = prevPlate.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                              const re = new RegExp(`\\(([^)]*?)\\b${escaped}\\b([^)]*)\\)`, 'i');
                              if (re.test(prevTitle)) {
                                return prevTitle
                                  .replace(re, (_m, before, after) => `(${before}${cleanNext}${after})`)
                                  .slice(0, 80);
                              }
                              return prevTitle;
                            });
                          }
                        }}
                        className="w-full h-11 md:h-9 pl-9 pr-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono uppercase tracking-wider text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
                      />
                    </div>
                  </label>
                )}

                {fIsQuick ? (
                  <label className="space-y-1 block">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      Data partenza avviso *
                    </span>
                    <input
                      type="date"
                      required
                      value={normalizeReminderDateIso(fAlertStartDate) || todayIso}
                      onChange={(e) => setFAlertStartDate(e.target.value)}
                      className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </label>
                ) : (
                  <label className="space-y-1 block">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      {fCategory === 'auto_manutenzione'
                        ? 'Data inizio / ultimo cambio *'
                        : 'Data inizio *'}
                    </span>
                    <input
                      type="date"
                      required
                      value={normalizeReminderDateIso(fStartDate) || todayIso}
                      onChange={(e) => setFStartDate(e.target.value)}
                      className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </label>
                )}
              </div>

              {fIsQuick ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                  <label className="space-y-1 block">
                    <span className="text-slate-600 dark:text-slate-400 font-medium">
                      Ora avviso (opzionale)
                    </span>
                    <input
                      type="time"
                      value={fDueTime}
                      onChange={(e) => setFDueTime(e.target.value)}
                      className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                    />
                  </label>

                  <div className="space-y-2.5 flex flex-col justify-center">
                    <StyledSwitchRow
                      checked={fRepeatDaily}
                      onChange={setFRepeatDaily}
                      label="Avvisa ogni giorno"
                      subtitle="Dalla scadenza, finché non clicchi Fatto"
                      icon={<Repeat className="w-4 h-4" />}
                      accent="emerald"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <ChannelToggleCard
                        checked={fNotifyEmail}
                        onChange={setFNotifyEmail}
                        label="Email"
                        icon={<Mail className="w-3.5 h-3.5" />}
                        accent="sky"
                      />
                      <ChannelToggleCard
                        checked={fNotifyWhatsapp}
                        onChange={setFNotifyWhatsapp}
                        label="WhatsApp"
                        icon={<MessageCircle className="w-3.5 h-3.5" />}
                        accent="emerald"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 pt-2 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                    <StyledSwitchRow
                      checked={fPostponeEnabled}
                      onChange={setFPostponeEnabled}
                      label="Posticipabile ogni tot mesi"
                      subtitle="Mostra tasto rapido +N mesi per spostare alla prossima scadenza"
                      icon={<FastForward className="w-4 h-4" />}
                      accent="sky"
                    />
                    {fPostponeEnabled && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[1, 2, 3, 6, 12].map((m) => (
                          <button
                            key={`modal-qpm-${m}`}
                            type="button"
                            onClick={() => setFPostponeMonths(String(m))}
                            className={`h-8 px-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                              Math.round(Number(fPostponeMonths) || 0) === m
                                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            +{m}m
                          </button>
                        ))}
                        <label className="flex items-center gap-1.5 ml-auto">
                          <input
                            type="number"
                            min="1"
                            max="60"
                            value={fPostponeMonths}
                            onChange={(e) => setFPostponeMonths(e.target.value)}
                            className="w-16 h-8 px-2 text-xs text-center font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                          />
                          <span className="text-slate-500 dark:text-slate-400">mesi</span>
                        </label>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <div className="grid grid-cols-3 gap-2.5">
                      <label className="space-y-1 block">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">Anni</span>
                        <input
                          type="number"
                          min="0"
                          max="60"
                          value={fDurationYears}
                          onChange={(e) => setFDurationYears(e.target.value)}
                          className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>

                      <label className="space-y-1 block">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">+ Mesi</span>
                        <input
                          type="number"
                          min="0"
                          max="120"
                          value={fDurationMonths}
                          onChange={(e) => setFDurationMonths(e.target.value)}
                          className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>

                      <label className="space-y-1 block">
                        <span className="text-slate-600 dark:text-slate-400 font-medium">+ Giorni</span>
                        <input
                          type="number"
                          min="0"
                          max="365"
                          value={fDurationDays}
                          onChange={(e) => setFDurationDays(e.target.value)}
                          className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                        />
                      </label>
                    </div>
                    {(() => {
                      const cleanStart = normalizeReminderDateIso(fStartDate) || todayIso;
                      const previewLife = computeReminderLifecycle(
                        {
                          id: 'form-preview',
                          title: fTitle || 'Promemoria',
                          category: fCategory,
                          startDate: cleanStart,
                          durationYears: Math.max(0, Number(fDurationYears) || 0),
                          durationMonths: Math.max(0, Number(fDurationMonths) || 0),
                          durationDays: Math.max(0, Number(fDurationDays) || 0),
                          notifyEnabled: fNotifyEnabled,
                          leadMonths: Math.max(0, Number(fLeadMonths) || 0),
                          leadDays: Math.max(0, Number(fLeadDays) || 0),
                          notifyEmail: fNotifyEmail,
                          notifyWhatsapp: fNotifyWhatsapp,
                          renewable: isRenewableRelevantForm && fRenewable,
                          completed: false,
                        },
                        todayIso,
                        carProfile.currentKm
                      );
                      return (
                        <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-100/80 dark:bg-slate-800/60 text-[11px] text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                          <span>Scadenza calcolata</span>
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {formatIsoToItDate(previewLife.dueDateIso)} · {previewLife.durationLabel}
                          </span>
                        </div>
                      );
                    })()}
                  </div>

                  {(() => {
                    const showExtraOptionsCard =
                      isRenewableRelevantForm || isKmRelevantForm || isBatteryForm;
                    return (
                      <div
                        className={`grid grid-cols-1 ${
                          showExtraOptionsCard ? 'md:grid-cols-2' : ''
                        } gap-3 pt-2 border-t border-slate-200 dark:border-slate-800`}
                      >
                        {/* Notification Preferences */}
                        <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                          <StyledSwitchRow
                            checked={fNotifyEnabled}
                            onChange={setFNotifyEnabled}
                            label="Avvisi prima della scadenza"
                            subtitle={
                              fNotifyEnabled
                                ? 'Notifiche attive nella finestra'
                                : 'Nessun avviso'
                            }
                            icon={<Bell className="w-4 h-4" />}
                            accent="brand"
                          />

                          {fNotifyEnabled && (
                            <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                              <label className="space-y-1 block">
                                <span className="text-slate-600 dark:text-slate-400">Mesi prima</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="24"
                                  value={fLeadMonths}
                                  onChange={(e) => setFLeadMonths(e.target.value)}
                                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                                />
                              </label>
                              <label className="space-y-1 block">
                                <span className="text-slate-600 dark:text-slate-400">+ Giorni prima</span>
                                <input
                                  type="number"
                                  min="0"
                                  max="90"
                                  value={fLeadDays}
                                  onChange={(e) => setFLeadDays(e.target.value)}
                                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                                />
                              </label>
                              <ChannelToggleCard
                                checked={fNotifyEmail}
                                onChange={setFNotifyEmail}
                                label="Email"
                                icon={<Mail className="w-3.5 h-3.5" />}
                                accent="sky"
                              />
                              <ChannelToggleCard
                                checked={fNotifyWhatsapp}
                                onChange={setFNotifyWhatsapp}
                                label="WhatsApp"
                                icon={<MessageCircle className="w-3.5 h-3.5" />}
                                accent="emerald"
                              />
                            </div>
                          )}
                        </div>

                        {/* Context-Specific Options (Renewable / KM / Battery Capacity) */}
                        {showExtraOptionsCard && (
                          <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                            {(isRenewableRelevantForm || isKmRelevantForm) && (
                              <div className="space-y-2">
                                {isRenewableRelevantForm && (
                                  <StyledSwitchRow
                                    checked={fRenewable}
                                    onChange={setFRenewable}
                                    label="Ciclo rinnovabile"
                                    subtitle="Riparte automaticamente al rinnovo o sostituzione"
                                    icon={<RefreshCw className="w-4 h-4" />}
                                    accent="emerald"
                                  />
                                )}
                                {isKmRelevantForm && (
                                  <StyledSwitchRow
                                    checked={fTrackKm}
                                    onChange={setFTrackKm}
                                    label="Controlla chilometri auto"
                                    subtitle="Avvisa anche al raggiungimento dei km"
                                    icon={<Gauge className="w-4 h-4" />}
                                    accent="sky"
                                  />
                                )}
                              </div>
                            )}

                            {isKmRelevantForm && fTrackKm && (
                              <div className="grid grid-cols-2 gap-2.5">
                                <label className="space-y-1 block">
                                  <span className="text-slate-600 dark:text-slate-400">Km ultimo cambio</span>
                                  <input
                                    type="number"
                                    value={fStartKm}
                                    onChange={(e) => setFStartKm(e.target.value)}
                                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                                  />
                                </label>
                                <label className="space-y-1 block">
                                  <span className="text-slate-600 dark:text-slate-400">Intervallo km</span>
                                  <input
                                    type="number"
                                    value={fIntervalKm}
                                    onChange={(e) => setFIntervalKm(e.target.value)}
                                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                                  />
                                </label>
                              </div>
                            )}

                            {isBatteryForm && (
                              <div className="grid grid-cols-2 gap-2.5">
                                <label className="space-y-1 block">
                                  <span className="text-slate-600 dark:text-slate-400">Capacità % (opz.)</span>
                                  <input
                                    type="number"
                                    min="0"
                                    max="100"
                                    step="0.5"
                                    placeholder="Es. 36"
                                    value={fCapacityPct}
                                    onChange={(e) => setFCapacityPct(e.target.value)}
                                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                                  />
                                </label>
                                <label className="space-y-1 block">
                                  <span className="text-slate-600 dark:text-slate-400">Data misura</span>
                                  <input
                                    type="date"
                                    value={normalizeReminderDateIso(fCapacityCheckedDate)}
                                    onChange={(e) => setFCapacityCheckedDate(e.target.value)}
                                    className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                                  />
                                </label>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  <div className="space-y-2.5 bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5">
                    <StyledSwitchRow
                      checked={fPostponeEnabled}
                      onChange={setFPostponeEnabled}
                      label="Posticipabile ogni tot mesi"
                      subtitle="Mostra tasto rapido +N mesi per spostare la scadenza senza completarlo"
                      icon={<FastForward className="w-4 h-4" />}
                      accent="sky"
                    />
                    {fPostponeEnabled && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {[1, 2, 3, 6, 12].map((m) => (
                          <button
                            key={`modal-spm-${m}`}
                            type="button"
                            onClick={() => setFPostponeMonths(String(m))}
                            className={`h-8 px-2.5 text-xs font-semibold rounded-lg border transition-colors ${
                              Math.round(Number(fPostponeMonths) || 0) === m
                                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                            }`}
                          >
                            +{m}m
                          </button>
                        ))}
                        <label className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="1"
                            max="60"
                            value={fPostponeMonths}
                            onChange={(e) => setFPostponeMonths(e.target.value)}
                            className="w-16 h-8 px-2 text-xs text-center font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                          />
                          <span className="text-slate-500 dark:text-slate-400">mesi</span>
                        </label>
                        {!editingId && (
                          <button
                            type="button"
                            onClick={() => {
                              const cleanM = Math.max(
                                1,
                                Math.min(60, Math.round(Number(fPostponeMonths) || 3))
                              );
                              setFStartDate(todayIso);
                              setFDurationYears('0');
                              setFDurationMonths(String(cleanM));
                              setFDurationDays('0');
                            }}
                            className="ml-auto h-8 px-2.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/30 rounded-lg hover:bg-sky-100 dark:hover:bg-sky-500/25 transition-colors"
                          >
                            Usa come durata (+
                            {Math.max(1, Math.min(60, Math.round(Number(fPostponeMonths) || 3)))}
                            m)
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Polished Economic Details, Bank (for Mortgage), Notes & Attachments Card */}
              <div className="bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-2xl p-3.5 sm:p-4 space-y-3">
                {!fIsQuick && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {isMortgageForm && (
                      <label className="block space-y-1">
                        <span className="text-slate-700 dark:text-slate-300 font-semibold">
                          Banca mutuo (opz.)
                        </span>
                        <div className="relative">
                          <Landmark className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            maxLength={80}
                            placeholder="Es. Intesa Sanpaolo, UniCredit, ING..."
                            value={fBankName}
                            onChange={(e) => setFBankName(e.target.value)}
                            className="w-full h-11 md:h-9 pl-9 pr-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
                          />
                        </div>
                      </label>
                    )}

                    <label className="block space-y-1">
                      <span className="text-slate-700 dark:text-slate-300 font-semibold">
                        {isMortgageForm ? 'Importo mutuo (€) (opz.)' : 'Importo pagato (€) (opz.)'}
                      </span>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 dark:text-slate-500 font-mono font-bold text-xs pointer-events-none">
                          €
                        </span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder={
                            isMortgageForm
                              ? 'Es. 200000'
                              : isInsuranceForm
                                ? 'Es. 511'
                                : isBatteryForm
                                  ? 'Es. 120'
                                  : 'Es. 150'
                          }
                          value={fPaidPriceEur}
                          onChange={(e) => setFPaidPriceEur(e.target.value)}
                          className="w-full h-11 md:h-9 pl-8 pr-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl font-mono tabular-nums text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
                        />
                      </div>
                    </label>

                    {editingId &&
                      (() => {
                        const editedItem = reminders.find((r) => r.id === editingId);
                        if (!editedItem) return null;
                        const qMeta = resolveReminderQuietanza(editedItem, carDocuments, allDocuments);
                        if (!qMeta && !isCarInsuranceReminder(editedItem)) return null;
                        const isUploadingQ = uploadingQuietanzaId === editedItem.id;
                        return (
                          <div className="space-y-1">
                            <span className="text-slate-700 dark:text-slate-300 font-semibold block">
                              Quietanza di pagamento
                            </span>
                            <div className="flex items-center gap-1.5">
                              {qMeta && (
                                <button
                                  type="button"
                                  onClick={() => handlePreviewQuietanza(editedItem)}
                                  className="flex-1 min-w-0 h-11 md:h-9 px-3 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300 font-semibold inline-flex items-center gap-1.5 truncate"
                                >
                                  <Eye className="w-3.5 h-3.5 shrink-0" />
                                  {qMeta.isPinned && (
                                    <Star
                                      aria-label="Documento preferito"
                                      className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0"
                                    />
                                  )}
                                  <span className="truncate">{qMeta.fileName}</span>
                                </button>
                              )}
                              {qMeta && (qMeta.linkedDoc ? Boolean(onRenameLinkedDocument) : true) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    openRenameAttachment(editedItem, {
                                      doc: qMeta.linkedDoc,
                                      isQuietanza: true,
                                      currentTitle: qMeta.fileName,
                                    })
                                  }
                                  title="Modifica titolo quietanza"
                                  aria-label="Modifica titolo quietanza"
                                  className="h-11 md:h-9 w-11 md:w-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-sky-50 dark:hover:bg-sky-500/15 text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300 inline-flex items-center justify-center shrink-0 transition-colors"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                disabled={isUploadingQ}
                                onClick={() => {
                                  quietanzaTargetRef.current = editedItem;
                                  quietanzaInputRef.current?.click();
                                }}
                                className={`${
                                  qMeta ? 'px-3' : 'w-full px-3'
                                } h-11 md:h-9 rounded-xl border border-dashed border-sky-300 dark:border-sky-500/40 bg-sky-50/50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-50`}
                              >
                                {isUploadingQ ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                ) : (
                                  <Paperclip className="w-3.5 h-3.5 shrink-0" />
                                )}
                                <span>{qMeta ? 'Sostituisci' : 'Allega quietanza'}</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}
                  </div>
                )}

                <label className="block space-y-1">
                  <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    <span>Note (opz.)</span>
                  </span>
                  <textarea
                    rows={2}
                    maxLength={240}
                    placeholder={
                      isMortgageForm
                        ? 'Tasso fisso/variabile, importo rata mensile, riferimenti pratica...'
                        : 'Dettagli, modello ricambio, condizioni...'
                    }
                    value={fNotes}
                    onChange={(e) => setFNotes(e.target.value)}
                    className="w-full px-3 py-2 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500 resize-none leading-relaxed"
                  />
                </label>

                <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-700 dark:text-slate-300 font-semibold flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Link utili ({fLinks.length})</span>
                    </span>
                    <span className="text-[11px] text-slate-400 dark:text-slate-500">
                      Portale, tracciamento, ordine...
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="url"
                      placeholder="https://..."
                      value={fLinkUrlInput}
                      onChange={(e) => {
                        setFLinkUrlInput(e.target.value);
                        if (fLinkError) setFLinkError(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddModalLink();
                        }
                      }}
                      className="sm:col-span-6 w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Etichetta (opz., es. Portale assicurazione)"
                      value={fLinkLabelInput}
                      onChange={(e) => setFLinkLabelInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddModalLink();
                        }
                      }}
                      className="sm:col-span-4 w-full h-11 md:h-9 px-3 text-base md:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-brand-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddModalLink}
                      className="sm:col-span-2 min-h-[44px] md:min-h-[36px] px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-200 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/35 rounded-xl inline-flex items-center justify-center gap-1 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Aggiungi</span>
                    </button>
                  </div>

                  {fLinkError && (
                    <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                      {fLinkError}
                    </p>
                  )}

                  {fLinks.length > 0 && (
                    <div className="space-y-1.5">
                      {fLinks.map((lnk) => {
                        const disp = formatReminderLinkDisplay(lnk);
                        return (
                          <div
                            key={lnk.url}
                            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 px-3 py-2 flex items-center justify-between gap-2.5"
                          >
                            <a
                              href={lnk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-w-0 flex-1 flex items-center gap-2.5 group"
                            >
                              <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                                <Link2 className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate transition-colors">
                                  {disp.title}
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                  {disp.hostname}
                                </div>
                              </div>
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setFLinks((prev) => prev.filter((item) => item.url !== lnk.url))
                              }
                              aria-label={`Rimuovi ${disp.title}`}
                              className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {!fIsQuick && onUploadLinkedDocument && (
                  <div className="pt-2.5 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border font-semibold text-xs text-emerald-800 bg-emerald-50 border-emerald-300 dark:text-emerald-200 dark:bg-emerald-500/20 dark:border-emerald-400/60">
                        <Paperclip className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-300 shrink-0" />
                        <span>
                          Allegati (
                          {!editingId
                            ? fPendingFiles.length
                            : (() => {
                                const ed = reminders.find((r) => r.id === editingId);
                                if (!ed) return 0;
                                const edQ = resolveReminderQuietanza(ed, carDocuments);
                                const raw = getLinkedDocumentsForReminder(
                                  allDocuments,
                                  ed.id,
                                  ed.quietanzaDocId,
                                  ed.sourceDocId
                                );
                                return raw.filter((d) => !edQ?.linkedDoc?.id || d.id !== edQ.linkedDoc.id).length;
                              })()}
                          )
                        </span>
                      </span>

                      <button
                        type="button"
                        disabled={Boolean(editingId && uploadingDocReminderId === editingId)}
                        onClick={() => {
                          if (!editingId) {
                            modalDocInputRef.current?.click();
                          } else {
                            const ed = reminders.find((r) => r.id === editingId);
                            if (ed) {
                              linkedDocTargetRef.current = ed;
                              linkedDocInputRef.current?.click();
                            }
                          }
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[38px] md:min-h-0 px-2.5 py-1.5 text-xs md:text-[11px] font-medium whitespace-nowrap text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:border-sky-500/30 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {editingId && uploadingDocReminderId === editingId ? (
                          <Loader2 className="w-3.5 h-3.5 md:w-3 md:h-3 animate-spin shrink-0" />
                        ) : (
                          <Upload className="w-3.5 h-3.5 md:w-3 md:h-3 shrink-0" />
                        )}
                        <span>
                          {editingId && uploadingDocReminderId === editingId
                            ? 'Carico...'
                            : !editingId && fPendingFiles.length > 0
                              ? 'Allega altro'
                              : isMortgageForm && !editingId
                                ? 'Allega contratto / file'
                                : 'Allega file'}
                        </span>
                      </button>
                    </div>

                    {!editingId ? (
                      fPendingFiles.length > 0 ? (
                        <div className="space-y-2">
                          {fPendingFiles.map((file, idx) => (
                            <PendingAttachmentCard
                              key={`${file.name}-${file.size}-${idx}`}
                              file={file}
                              onRemove={() =>
                                setFPendingFiles((prev) => prev.filter((_, i) => i !== idx))
                              }
                            />
                          ))}
                        </div>
                      ) : null
                    ) : (
                      (() => {
                        const editedItem = reminders.find((r) => r.id === editingId);
                        if (!editedItem) return null;
                        const editedQ = resolveReminderQuietanza(editedItem, carDocuments);
                        const rawLinkedDocs = getLinkedDocumentsForReminder(
                          allDocuments,
                          editedItem.id,
                          editedItem.quietanzaDocId,
                          editedItem.sourceDocId
                        );
                        const linkedDocs = editedQ?.linkedDoc?.id
                          ? rawLinkedDocs.filter((d) => d.id !== editedQ.linkedDoc!.id)
                          : rawLinkedDocs;
                        return (
                          <ReminderAttachmentsPanel
                            reminderId={editedItem.id}
                            qMeta={null}
                            linkedDocs={linkedDocs}
                            readOnly={readOnly}
                            isUploadingAny={uploadingDocReminderId === editedItem.id}
                            deletingLinkedDoc={deletingLinkedDoc}
                            downloadingAttachmentKey={downloadingAttachmentKey}
                            layout="responsive"
                            onPreviewQuietanza={() => handlePreviewQuietanza(editedItem)}
                            onPreviewLinkedDoc={(doc) => handlePreviewLinkedDocument(editedItem, doc)}
                            onDownloadLinkedDoc={(doc) =>
                              void handleDownloadReminderAttachment(editedItem, doc)
                            }
                            onUnlinkLinkedDoc={
                              onUnlinkLinkedDocument
                                ? (doc) => requestUnlinkLinkedDoc(editedItem, doc)
                                : undefined
                            }
                            onDeleteLinkedDoc={
                              onDeleteLinkedDocument
                                ? (doc) =>
                                    setPendingDeleteLinkedDoc({
                                      doc,
                                      reminderId: editedItem.id,
                                      reminderTitle: editedItem.title,
                                    })
                                : undefined
                            }
                            onToggleLinkedDocPinned={
                              onToggleLinkedDocumentPinned
                                ? (doc) => void handleToggleLinkedDocPinned(doc)
                                : undefined
                            }
                            onRenameLinkedDoc={
                              !readOnly && onRenameLinkedDocument
                                ? (doc) =>
                                    openRenameAttachment(editedItem, {
                                      doc,
                                      currentTitle: resolveDocumentDisplayFileName(
                                        doc.title,
                                        doc.fileName
                                      ),
                                    })
                                : undefined
                            }
                            onAddAttachment={() => {
                              linkedDocTargetRef.current = editedItem;
                              linkedDocInputRef.current?.click();
                            }}
                          />
                        );
                      })()
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-white dark:bg-slate-900 shrink-0">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors disabled:opacity-50"
              >
                {saving ? 'Salvataggio...' : editingId ? 'Salva modifiche' : 'Crea promemoria'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: CONFERMA RINNOVO ASSICURAZIONE ==================== */}
      {renewInsuranceTarget && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={renewingInsurance}
          onSubmit={confirmRenewCarInsurance}
          onDismiss={() => {
            if (!renewingInsurance) {
              setRenewInsuranceTarget(null);
              setRenewQuietanzaFile(null);
            }
          }}
          backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[min(92dvh,100%)] overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Conferma rinnovo ${renewInsuranceTarget.title}`}
        >
          <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Conferma rinnovo assicurazione
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {renewInsuranceTarget.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={renewingInsurance}
              aria-label="Chiudi conferma rinnovo"
              onClick={() => {
                setRenewInsuranceTarget(null);
                setRenewQuietanzaFile(null);
              }}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
            <div className="rounded-2xl border border-amber-200 dark:border-amber-500/35 bg-amber-50/80 dark:bg-amber-500/10 px-3.5 py-3 space-y-1">
              <div className="font-bold text-amber-900 dark:text-amber-100 text-[13px] md:text-xs">
                Sei sicuro? Hai già provveduto al rinnovo?
              </div>
              <p className="text-amber-800/90 dark:text-amber-200/90 leading-relaxed">
                Confermando verrà avviato il nuovo ciclo annuale (
                {(() => {
                  const cleanDate = normalizeReminderDateIso(renewDateIso) || todayIso;
                  const nextDue = computeReminderLifecycle(
                    {
                      ...renewInsuranceTarget,
                      startDate: cleanDate,
                      customEndDate: undefined,
                      durationYears:
                        (renewInsuranceTarget.durationYears || 0) +
                          (renewInsuranceTarget.durationMonths || 0) +
                          (renewInsuranceTarget.durationDays || 0) >
                        0
                          ? renewInsuranceTarget.durationYears
                          : 1,
                    },
                    cleanDate,
                    carProfile.currentKm
                  ).dueDateIso;
                  return `dal ${formatIsoToItDate(cleanDate)} → ${formatIsoToItDate(nextDue)}`;
                })()}
                ).
                {resolveReminderQuietanza(renewInsuranceTarget, carDocuments)
                  ? " L'eventuale quietanza precedente resterà comunque salvata in Documenti."
                  : ''}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Quanto l&apos;hai pagata? (€)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  placeholder="Es. 511"
                  value={renewPaidPrice}
                  onChange={(e) => setRenewPaidPrice(e.target.value)}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono font-bold text-slate-900 dark:text-slate-100"
                />
                {typeof renewInsuranceTarget.paidPriceEur === 'number' && (
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                    Importo precedente: {formatReminderPaidEur(renewInsuranceTarget.paidPriceEur)}
                  </span>
                )}
              </label>

              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Data rinnovo / decorrenza *
                </span>
                <input
                  type="date"
                  required
                  value={normalizeReminderDateIso(renewDateIso) || todayIso}
                  onChange={(e) => setRenewDateIso(e.target.value)}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-slate-700 dark:text-slate-300 font-semibold block">
                Allega file quietanza (PDF o foto, opzionale)
              </span>
              {renewQuietanzaFile ? (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-sky-200 dark:border-sky-500/35 bg-sky-50/80 dark:bg-sky-500/10 px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-sky-900 dark:text-sky-100 truncate">
                        {renewQuietanzaFile.name}
                      </div>
                      <div className="text-[11px] text-sky-700/80 dark:text-sky-300/80">
                        {formatFileSize(renewQuietanzaFile.size)}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={renewingInsurance}
                    onClick={() => setRenewQuietanzaFile(null)}
                    aria-label="Rimuovi file selezionato"
                    className="min-w-[34px] min-h-[34px] inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={renewingInsurance}
                  onClick={() => renewQuietanzaInputRef.current?.click()}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-dashed border-sky-300 dark:border-sky-500/45 bg-sky-50/50 dark:bg-sky-500/10 text-sky-700 dark:text-sky-300 font-semibold inline-flex items-center justify-center gap-2 hover:bg-sky-100/70 dark:hover:bg-sky-500/20 transition-colors"
                >
                  <Paperclip className="w-4 h-4 shrink-0" />
                  <span>Seleziona quietanza da allegare</span>
                </button>
              )}
              <input
                ref={renewQuietanzaInputRef}
                type="file"
                accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.webp"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  e.target.value = '';
                  if (file && file.size > MAX_CLOUD_FILE_BYTES) {
                    setNotice({
                      tone: 'err',
                      text: `"${file.name}" supera il limite di ${formatFileSize(MAX_CLOUD_FILE_BYTES)}.`,
                    });
                    return;
                  }
                  setRenewQuietanzaFile(file);
                }}
              />
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-white dark:bg-slate-900 shrink-0">
            <button
              type="button"
              disabled={renewingInsurance}
              onClick={() => {
                setRenewInsuranceTarget(null);
                setRenewQuietanzaFile(null);
              }}
              className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={renewingInsurance}
              className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              {renewingInsurance && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{renewingInsurance ? 'Salvataggio...' : 'Sì, ho già rinnovato'}</span>
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: RESTITUZIONE AMAZON (2 ANNI) ==================== */}
      {showAmazonReturnModal && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={savingAmazonReturn}
          onSubmit={handleSubmitAmazonReturn}
          onDismiss={() => {
            if (!savingAmazonReturn) setShowAmazonReturnModal(false);
          }}
          backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[min(92dvh,100%)] overflow-hidden animate-sheet-slide-up"
          ariaLabel="Nuova restituzione Amazon 2 anni"
        >
          <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-violet-100 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 shrink-0">
                <Package className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Restituzione Amazon (2 anni)
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Avviso Email e WhatsApp attivi di default 3 mesi prima
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={savingAmazonReturn}
              aria-label="Chiudi"
              onClick={() => setShowAmazonReturnModal(false)}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
            <label className="block space-y-1">
              <span className="text-slate-700 dark:text-slate-300 font-semibold">
                Nome articolo *
              </span>
              <input
                type="text"
                required
                autoFocus
                maxLength={65}
                placeholder="Es. iPhone 17 Pro, AirPods, MacBook..."
                value={amazonItemName}
                onChange={(e) => setAmazonItemName(e.target.value)}
                className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Data ordine / consegna *
                </span>
                <input
                  type="date"
                  required
                  value={normalizeReminderDateIso(amazonStartDate) || todayIso}
                  onChange={(e) => setAmazonStartDate(e.target.value)}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Preavviso (mesi prima)
                </span>
                <input
                  type="number"
                  min="0"
                  max="24"
                  value={amazonLeadMonths}
                  onChange={(e) => setAmazonLeadMonths(e.target.value)}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100"
                />
              </label>
            </div>

            <div className="rounded-xl border border-violet-200 dark:border-violet-500/30 bg-violet-50/70 dark:bg-violet-500/10 px-3 py-2 text-[11px] font-mono text-violet-900 dark:text-violet-200 flex items-center justify-between gap-2">
              <span>Scadenza 2 anni:</span>
              <span className="font-bold">
                {(() => {
                  const cleanStart = normalizeReminderDateIso(amazonStartDate) || todayIso;
                  const [y, m, d] = cleanStart.split('-').map(Number);
                  const dueDt = addDurationToDate(new Date(y, m - 1, d), 2, 0, 0);
                  const dueIso = `${dueDt.getFullYear()}-${String(dueDt.getMonth() + 1).padStart(
                    2,
                    '0'
                  )}-${String(dueDt.getDate()).padStart(2, '0')}`;
                  return formatIsoToItDate(dueIso);
                })()}
              </span>
            </div>

            <div className="space-y-2">
              <span className="text-slate-700 dark:text-slate-300 font-semibold block">
                Canali di notifica automatici
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <ChannelToggleCard
                  checked={amazonNotifyEmail}
                  onChange={setAmazonNotifyEmail}
                  label="Avviso Email"
                  icon={<Mail className="w-3.5 h-3.5" />}
                  accent="sky"
                />
                <ChannelToggleCard
                  checked={amazonNotifyWhatsapp}
                  onChange={setAmazonNotifyWhatsapp}
                  label="Avviso WhatsApp"
                  icon={<MessageCircle className="w-3.5 h-3.5" />}
                  accent="emerald"
                />
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-slate-600 dark:text-slate-400 font-medium">Note (opz.)</span>
              <input
                type="text"
                maxLength={240}
                placeholder="Numero ordine, dettagli..."
                value={amazonNotes}
                onChange={(e) => setAmazonNotes(e.target.value)}
                className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-white dark:bg-slate-900 shrink-0">
            <button
              type="button"
              disabled={savingAmazonReturn}
              onClick={() => setShowAmazonReturnModal(false)}
              className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={savingAmazonReturn || !amazonItemName.trim()}
              className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              {savingAmazonReturn && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{savingAmazonReturn ? 'Salvataggio...' : 'Salva restituzione'}</span>
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: ELIMINA QUIETANZA ==================== */}
      {pendingDeleteQuietanza && !readOnly && (
        <SwipeableSheet
          mobileBreakpoint="md"
          disabled={deletingQuietanza}
          onDismiss={() => setPendingDeleteQuietanza(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 animate-sheet-slide-up"
          ariaLabel={`Rimuovere quietanza da ${pendingDeleteQuietanza.title}`}
        >
          <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-1" />
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                Rimuovere la quietanza allegata?
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Puoi soltanto scollegare la quietanza da &quot;{pendingDeleteQuietanza.title}&quot; mantenendo il file in Documenti, oppure eliminarla definitivamente.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={deletingQuietanza}
              onClick={() => setPendingDeleteQuietanza(null)}
              className="min-h-[46px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
            >
              Annulla
            </button>
            <button
              type="button"
              disabled={deletingQuietanza}
              onClick={() => void handleUnlinkQuietanza(pendingDeleteQuietanza)}
              className="flex-1 md:flex-initial min-h-[46px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-500/20 hover:bg-amber-200 dark:hover:bg-amber-500/30 rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Unlink className="w-3.5 h-3.5 shrink-0" />
              <span>Scollega soltanto</span>
            </button>
            <button
              type="button"
              disabled={deletingQuietanza}
              onClick={() => void confirmDeleteQuietanza()}
              className="flex-1 md:flex-initial min-h-[46px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl disabled:opacity-50"
            >
              {deletingQuietanza ? 'Eliminazione...' : 'Elimina file'}
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: SCOLLEGA / ELIMINA DOCUMENTO ALLEGATO ==================== */}
      {pendingDeleteLinkedDoc && !readOnly && (() => {
        const pendingDocDisplayName = resolveDocumentDisplayFileName(
          pendingDeleteLinkedDoc.doc.title,
          pendingDeleteLinkedDoc.doc.fileName
        );
        const linkedRem = reminders.find((r) => r.id === pendingDeleteLinkedDoc.reminderId);
        return (
          <SwipeableSheet
            mobileBreakpoint="md"
            disabled={deletingLinkedDoc}
            onDismiss={() => setPendingDeleteLinkedDoc(null)}
            backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 animate-sheet-slide-up"
            ariaLabel={`Gestire collegamento ${pendingDocDisplayName}`}
          >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Scollegare o eliminare il documento?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Puoi scollegare &quot;{pendingDocDisplayName}&quot; dal promemoria &quot;{pendingDeleteLinkedDoc.reminderTitle}&quot; mantenendo intatto il file in Documenti, oppure eliminarlo del tutto.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingLinkedDoc}
                onClick={() => setPendingDeleteLinkedDoc(null)}
                className="min-h-[46px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              {onUnlinkLinkedDocument && linkedRem && (
                <button
                  type="button"
                  disabled={deletingLinkedDoc}
                  onClick={() => void handleUnlinkLinkedDoc(linkedRem, pendingDeleteLinkedDoc.doc)}
                  className="flex-1 md:flex-initial min-h-[46px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-500/20 hover:bg-amber-200 dark:hover:bg-amber-500/30 rounded-xl inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Unlink className="w-3.5 h-3.5 shrink-0" />
                  <span>Scollega soltanto</span>
                </button>
              )}
              <button
                type="button"
                disabled={deletingLinkedDoc}
                onClick={() => void confirmDeleteLinkedDoc()}
                className="flex-1 md:flex-initial min-h-[46px] md:min-h-[38px] px-3.5 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl disabled:opacity-50"
              >
                {deletingLinkedDoc ? 'Eliminazione...' : 'Elimina file'}
              </button>
            </div>
          </SwipeableSheet>
        );
      })()}

      {/* ==================== MODAL / BOTTOM SHEET: CONFERMA OPERAZIONE PROMEMORIA ==================== */}
      {pendingConfirmAction && !readOnly && (() => {
        const { item } = pendingConfirmAction;
        let title = 'Confermare operazione?';
        let message = '';
        let confirmLabel = 'Conferma';
        let tone: 'emerald' | 'sky' | 'amber' = 'emerald';

        if (pendingConfirmAction.kind === 'renew') {
          const meta = getReminderRenewButtonMeta(item);
          title = `${meta.sheetLabel}?`;
          message = `Vuoi confermare "${item.title}"? Il nuovo ciclo ripartirà da oggi (${formatIsoToItDate(
            todayIso
          )}).`;
          confirmLabel = `Sì, ${meta.desktopListLabel.toLowerCase()}`;
          tone = 'emerald';
        } else if (pendingConfirmAction.kind === 'toggle_complete') {
          if (item.completed) {
            title = 'Riaprire questo promemoria?';
            message = `"${item.title}" tornerà attivo nella lista dei promemoria.`;
            confirmLabel = 'Sì, riapri';
            tone = 'sky';
          } else {
            title = 'Segnare come fatto?';
            message = item.repeatDaily
              ? `"${item.title}" verrà completato, spostato in Completati e gli avvisi giornalieri verranno interrotti.`
              : `"${item.title}" verrà completato, spostato in Completati e gli avvisi verranno interrotti.`;
            confirmLabel = 'Sì, fatto';
            tone = 'emerald';
          }
        } else if (pendingConfirmAction.kind === 'snooze_1h') {
          title = 'Rimandare di 1 ora?';
          message = `"${item.title}" ti avviserà di nuovo tra 60 minuti.`;
          confirmLabel = 'Sì, rimanda +1h';
          tone = 'amber';
        } else if (pendingConfirmAction.kind === 'postpone_months') {
          const cleanM = Math.max(1, Math.min(60, Math.round(pendingConfirmAction.months || 1)));
          const nextIso = previewPostponedReminderDateIso(item, cleanM, todayIso);
          title = `Posticipare di ${cleanM} ${cleanM === 1 ? 'mese' : 'mesi'}?`;
          message = `"${item.title}" verrà spostato al ${formatIsoToItDate(nextIso)}.`;
          confirmLabel = `Sì, posticipa +${cleanM}m`;
          tone = 'sky';
        } else if (pendingConfirmAction.kind === 'unlink_quietanza') {
          title = 'Scollegare la quietanza?';
          message = `La quietanza verrà scollegata da "${item.title}", ma il file resterà comunque salvato in Documenti.`;
          confirmLabel = 'Sì, scollega';
          tone = 'amber';
        } else if (pendingConfirmAction.kind === 'unlink_doc') {
          const docName = resolveDocumentDisplayFileName(
            pendingConfirmAction.doc.title,
            pendingConfirmAction.doc.fileName,
            'Documento'
          );
          title = 'Scollegare il documento?';
          message = `"${docName}" verrà scollegato da "${item.title}", ma resterà salvato in Documenti.`;
          confirmLabel = 'Sì, scollega';
          tone = 'amber';
        }

        const iconBgClass =
          tone === 'emerald'
            ? 'bg-emerald-100 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
            : tone === 'amber'
              ? 'bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
              : 'bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300';

        const confirmBtnClass =
          tone === 'emerald'
            ? 'bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-400 dark:hover:bg-emerald-300 text-white dark:text-slate-950'
            : tone === 'amber'
              ? 'bg-amber-600 hover:bg-amber-500 text-white'
              : 'bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 text-white dark:text-slate-950';

        return (
          <SwipeableSheet
            mobileBreakpoint="md"
            disabled={confirmingAction}
            onDismiss={() => setPendingConfirmAction(null)}
            backdropClassName="fixed inset-0 z-[95] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 animate-sheet-slide-up"
            ariaLabel={title}
          >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className={`p-2.5 rounded-xl shrink-0 ${iconBgClass}`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                  {title}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {message}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={confirmingAction}
                onClick={() => setPendingConfirmAction(null)}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={confirmingAction}
                onClick={() => void executeConfirmedAction()}
                className={`flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-1.5 ${confirmBtnClass}`}
              >
                {confirmingAction && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>{confirmingAction ? 'Attendere...' : confirmLabel}</span>
              </button>
            </div>
          </SwipeableSheet>
        );
      })()}

      {/* ==================== MODAL / BOTTOM SHEET: POSTICIPA DI TOT MESI ==================== */}
      {pendingPostponeTarget && !readOnly && (() => {
        const cleanM = Math.max(1, Math.min(60, Math.round(Number(postponeModalMonths) || 3)));
        const nextIso = previewPostponedReminderDateIso(pendingPostponeTarget, cleanM, todayIso);
        return (
          <SwipeableSheet
            asForm
            mobileBreakpoint="md"
            disabled={postponingMonths}
            onSubmit={async (e) => {
              e.preventDefault();
              setPostponingMonths(true);
              try {
                await handlePostponeReminderMonths(pendingPostponeTarget, cleanM, {
                  saveDefaultPostponeMonths: postponeModalSaveDefault,
                });
                setPendingPostponeTarget(null);
              } finally {
                setPostponingMonths(false);
              }
            }}
            onDismiss={() => {
              if (!postponingMonths) setPendingPostponeTarget(null);
            }}
            backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[min(90dvh,100%)] overflow-hidden animate-sheet-slide-up"
            ariaLabel={`Posticipa ${pendingPostponeTarget.title}`}
          >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-2 rounded-xl bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 shrink-0">
                  <FastForward className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                    Posticipa promemoria
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {pendingPostponeTarget.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={postponingMonths}
                aria-label="Chiudi posticipo"
                onClick={() => setPendingPostponeTarget(null)}
                className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
              <div className="space-y-2">
                <span className="text-slate-600 dark:text-slate-300 font-semibold block">
                  Di quanti mesi vuoi posticipare?
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {[1, 2, 3, 6, 12].map((m) => (
                    <button
                      key={`pm-opt-${m}`}
                      type="button"
                      onClick={() => setPostponeModalMonths(String(m))}
                      className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold transition-colors ${
                        cleanM === m
                          ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      +{m} {m === 1 ? 'mese' : 'mesi'}
                    </button>
                  ))}
                </div>

                <label className="flex items-center gap-2 pt-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Oppure scegli esattamente:
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    required
                    value={postponeModalMonths}
                    onChange={(e) => setPostponeModalMonths(e.target.value)}
                    className="w-20 h-10 md:h-9 px-3 text-base md:text-xs text-center font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-slate-500 dark:text-slate-400">mesi</span>
                </label>
              </div>

              <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/80 dark:border-sky-500/25">
                <span className="text-sky-900 dark:text-sky-200 font-medium">
                  Prossima data / avviso
                </span>
                <span className="font-mono font-bold text-sky-950 dark:text-white tabular-nums">
                  {formatIsoToItDate(nextIso)}
                </span>
              </div>

              <StyledSwitchRow
                checked={postponeModalSaveDefault}
                onChange={setPostponeModalSaveDefault}
                label={`Ricorda come tasto rapido (+${cleanM}m)`}
                subtitle="Mostrerà il pulsante diretto su questo promemoria"
                icon={<FastForward className="w-4 h-4" />}
                accent="sky"
              />
            </div>

            <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] bg-slate-50 dark:bg-slate-950/70 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={postponingMonths}
                onClick={() => setPendingPostponeTarget(null)}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={postponingMonths}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
              >
                {postponingMonths && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                <span>
                  {postponingMonths ? 'Salvataggio...' : `Posticipa +${cleanM}m`}
                </span>
              </button>
            </div>
          </SwipeableSheet>
        );
      })()}

      {/* ==================== MODAL / BOTTOM SHEET: LINK RAPIDI SCHEDA ==================== */}
      {quickLinkTarget && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={savingQuickLink}
          onSubmit={handleSaveQuickModalLink}
          onDismiss={() => {
            if (!savingQuickLink) setQuickLinkTargetId(null);
          }}
          backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-lg bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl flex flex-col max-h-[min(90dvh,100%)] overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Link utili per ${quickLinkTarget.title}`}
        >
          <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3 shrink-0" />

          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="p-2 rounded-xl bg-sky-100 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 shrink-0">
                <Link2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                  Link utili
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {quickLinkTarget.title}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={savingQuickLink}
              aria-label="Chiudi link"
              onClick={() => setQuickLinkTargetId(null)}
              className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
            {(quickLinkTarget.links || []).length > 0 && (
              <div className="space-y-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Link salvati ({quickLinkTarget.links?.length})
                </span>
                <div className="space-y-1.5">
                  {(quickLinkTarget.links || []).map((lnk) => {
                    const disp = formatReminderLinkDisplay(lnk);
                    return (
                      <div
                        key={lnk.url}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 px-3 py-2.5 flex items-center justify-between gap-2.5"
                      >
                        <a
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-w-0 flex-1 flex items-center gap-2.5 group"
                        >
                          <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center shrink-0">
                            <ExternalLink className="w-4 h-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 group-hover:text-sky-600 dark:group-hover:text-sky-300 truncate">
                              {disp.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {lnk.url}
                            </div>
                          </div>
                        </a>
                        <button
                          type="button"
                          disabled={savingQuickLink}
                          onClick={() => void handleRemoveQuickModalLink(lnk.url)}
                          aria-label={`Elimina ${disp.title}`}
                          className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-colors shrink-0 disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Indirizzo web (URL) *
                </span>
                <input
                  type="text"
                  autoFocus
                  required
                  placeholder="https://www.esempio.it/pratica"
                  value={quickLinkUrl}
                  onChange={(e) => {
                    setQuickLinkUrl(e.target.value);
                    if (quickLinkError) setQuickLinkError(null);
                  }}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-slate-700 dark:text-slate-300 font-semibold">
                  Titolo / Etichetta (opz.)
                </span>
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Es. Portale pagamenti, Ordine Amazon..."
                  value={quickLinkLabel}
                  onChange={(e) => setQuickLinkLabel(e.target.value)}
                  className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </label>

              {quickLinkError && (
                <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                  {quickLinkError}
                </p>
              )}
            </div>
          </div>

          <div className="px-4 sm:px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] md:pb-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-white dark:bg-slate-900 shrink-0">
            <button
              type="button"
              disabled={savingQuickLink}
              onClick={() => setQuickLinkTargetId(null)}
              className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors"
            >
              Chiudi
            </button>
            <button
              type="submit"
              disabled={savingQuickLink || !quickLinkUrl.trim()}
              className="flex-1 sm:flex-initial min-h-[48px] md:min-h-[40px] px-5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              {savingQuickLink && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{savingQuickLink ? 'Salvataggio...' : 'Aggiungi link'}</span>
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: ELIMINA PROMEMORIA ==================== */}
      {pendingDelete && (
        <SwipeableSheet
          mobileBreakpoint="md"
          disabled={deleting}
          onDismiss={() => setPendingDelete(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.title}`}
        >
            <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare &quot;{pendingDelete.title}&quot;?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Il promemoria e la relativa barra di vita verranno rimossi dall&apos;archivio.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl disabled:opacity-50"
              >
                {deleting ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: RINOMINA ALLEGATO ==================== */}
      {pendingRenameAttachment && !readOnly && (
        <SwipeableSheet
          asForm
          mobileBreakpoint="md"
          disabled={renamingAttachment}
          onSubmit={(e) => void confirmRenameAttachment(e)}
          onDismiss={() => {
            if (!renamingAttachment) setPendingRenameAttachment(null);
          }}
          backdropClassName="fixed inset-0 z-[95] flex items-end md:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-xs md:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full md:max-w-md bg-white dark:bg-slate-900 border-t md:border border-slate-200 dark:border-slate-700 rounded-t-3xl md:rounded-2xl shadow-2xl p-5 space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-5 animate-sheet-slide-up"
          ariaLabel="Modifica titolo allegato"
        >
          <div className="md:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 mb-1" />
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-sky-100 dark:bg-sky-500/15 text-sky-600 dark:text-sky-400 shrink-0">
              <Pencil className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <h3 className="text-base md:text-sm font-bold text-slate-900 dark:text-slate-100">
                Modifica titolo allegato
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {pendingRenameAttachment.reminder.title}
              </p>
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Titolo allegato *
            </span>
            <input
              type="text"
              autoFocus
              required
              maxLength={120}
              value={pendingRenameAttachment.titleInput}
              onChange={(e) =>
                setPendingRenameAttachment((prev) =>
                  prev ? { ...prev, titleInput: e.target.value } : null
                )
              }
              placeholder="Es. Quietanza 2026, Certificato garanzia..."
              className="w-full h-11 md:h-9 px-3 text-base md:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
            />
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={renamingAttachment}
              onClick={() => setPendingRenameAttachment(null)}
              className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={renamingAttachment || !pendingRenameAttachment.titleInput.trim()}
              className="flex-1 md:flex-initial min-h-[48px] md:min-h-[40px] px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 hover:bg-sky-700 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl disabled:opacity-50 inline-flex items-center justify-center gap-1.5"
            >
              {renamingAttachment && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
              <span>{renamingAttachment ? 'Salvataggio...' : 'Salva titolo'}</span>
            </button>
          </div>
        </SwipeableSheet>
      )}
            </>
          );
          return typeof document !== 'undefined'
            ? createPortal(modalsPortalNode, document.body)
            : modalsPortalNode;
        })()}

      <input
        ref={quietanzaInputRef}
        type="file"
        accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          const target = quietanzaTargetRef.current;
          quietanzaTargetRef.current = null;
          if (file && target) {
            void handleAttachQuietanza(target, file);
          }
        }}
      />

      <input
        ref={linkedDocInputRef}
        type="file"
        accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          const target = linkedDocTargetRef.current;
          linkedDocTargetRef.current = null;
          if (file && target) {
            void handleAttachReminderDocument(target, file);
          }
        }}
      />

      <input
        ref={modalDocInputRef}
        type="file"
        multiple
        accept="application/pdf,image/*,.pdf,.jpg,.jpeg,.png,.webp"
        className="sr-only"
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          e.target.value = '';
          if (files.length === 0) return;
          const valid: File[] = [];
          for (const f of files) {
            if (f.size > MAX_CLOUD_FILE_BYTES) {
              setNotice({
                tone: 'err',
                text: `"${f.name}" supera il limite di ${formatFileSize(MAX_CLOUD_FILE_BYTES)}.`,
              });
              continue;
            }
            valid.push(f);
          }
          if (valid.length > 0) {
            setFPendingFiles((prev) => [...prev, ...valid]);
          }
        }}
      />

      <DocumentPreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />
    </div>
  );
}
