import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlarmClock,
  AlertCircle,
  ArrowUpDown,
  BatteryCharging,
  Bell,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FolderOpen,
  Home,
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
  Settings,
  StickyNote,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../utils/haptics';
import { SwipeableSheet } from './SwipeableSheet';
import {
  CarProfile,
  HomeDocumentCategory,
  HomeDocumentRecord,
  HomeReminderRecord,
  ReminderCategory,
  ReminderLink,
  ReminderNotificationConfig,
} from '../types/home';
import { buildArticleDocumentRef } from '../utils/carGroceryStore';
import {
  buildDocumentSharePayload,
  downloadShareableItem,
  isMaskedEncryptedFileName,
  resolveDocumentDisplayFileName,
} from '../utils/documentVault';
import {
  addDurationToDate,
  BUTCHER_ORDER_REMINDER_ID,
  computeLocalTargetMs,
  computeReminderLifecycle,
  formatIsoToItDate,
  formatReminderLinkDisplay,
  formatReminderProgressPct,
  formatReminderRepeatStepShort,
  getLinkedDocumentsForReminder,
  isCarBatteryReminder,
  normalizeReminderDateIso,
  normalizeReminderLinkUrl,
  normalizeTimeHHMM,
  ReminderKind,
  ReminderLifecycleInfo,
  resolveReminderLeadNotice,
  sanitizeReminderLinks,
} from '../utils/remindersStore';
import { DocumentPreviewModal, DocumentPreviewTarget } from './DocumentPreviewModal';
import { QuietanzaAttachmentMeta, ReminderAttachmentsPanel } from './ReminderAttachmentsPanel';
import {
  ReminderActionAnim,
  ReminderActionAnimDir,
  RemindersDesktopView,
} from './RemindersDesktopView';
import { SettingsSortList } from './SettingsSortList';
import { TactileButton } from './TactileButton';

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
  focusRequest?: { reminderId: string; nonce: number } | null;
  onConsumeFocusRequest?: () => void;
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

type FilterMode = 'all' | 'recurring' | 'once';

interface CoreSlotSpec {
  slotKey: string;
  kind: ReminderKind;
  defaultTitle: string;
  category: ReminderCategory;
  durationYears?: number;
  durationMonths?: number;
  durationDays?: number;
  defaultCapacityPct?: number;
  defaultCapacityDate?: string;
  defaultNote?: string;
  defaultDueOffset?: { years?: number; months?: number; days?: number };
  match: (r: HomeReminderRecord) => boolean;
  score: (r: HomeReminderRecord, docsCount: number) => number;
}

const BATTERY_DEFAULT_PCT = 36;
const BATTERY_DEFAULT_CHECK_DATE = '2026-11-26';
const BATTERY_DEFAULT_NOTE =
  'Misurata da un elettrauto il 26/11/2026: 36% di capacità residua.';

function toIsoLocalDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoLocalDate(iso: string): Date | null {
  const norm = normalizeReminderDateIso(iso);
  if (!norm) return null;
  const [y, m, d] = norm.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 0, 0, 0, 0);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function computeNextIso(
  baseIso: string,
  years = 0,
  months = 0,
  days = 0
): string {
  const baseDt = parseIsoLocalDate(baseIso) || new Date();
  const nextDt = addDurationToDate(baseDt, years, months, days);
  return toIsoLocalDate(nextDt);
}

function formatQuickReminderTitle(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

function formatRepeatLabel(r: Pick<HomeReminderRecord, 'durationYears' | 'durationMonths' | 'durationDays'>): string {
  const y = Math.max(0, Math.round(r.durationYears || 0));
  const m = Math.max(0, Math.round(r.durationMonths || 0));
  const d = Math.max(0, Math.round(r.durationDays || 0));
  const parts: string[] = [];
  if (y > 0) parts.push(y === 1 ? '1 anno' : `${y} anni`);
  if (m > 0) parts.push(m === 1 ? '1 mese' : `${m} mesi`);
  if (d > 0) parts.push(d === 1 ? '1 giorno' : `${d} giorni`);
  return parts.length > 0 ? `Ogni ${parts.join(' e ')}` : 'Ricorrente';
}

function resolveDocCategory(category: ReminderCategory): HomeDocumentCategory {
  if (category === 'casa_mutuo') return 'Casa & Mutuo';
  if (category === 'auto_pagamento' || category === 'auto_manutenzione') return 'Auto & Veicoli';
  if (category === 'reso_garanzia') return 'Acquisti & Garanzie';
  return 'Altro';
}

function resolveQuietanzaMeta(
  reminder: HomeReminderRecord,
  allDocuments: HomeDocumentRecord[]
): QuietanzaAttachmentMeta | null {
  const matchedDoc = reminder.quietanzaDocId
    ? allDocuments.find((d) => d.id === reminder.quietanzaDocId)
    : undefined;
  const attachmentKey = matchedDoc?.attachmentKey || reminder.quietanzaFileKey;
  const rawFileName =
    matchedDoc && !isMaskedEncryptedFileName(matchedDoc.fileName)
      ? matchedDoc.fileName!.trim()
      : reminder.quietanzaFileName && !isMaskedEncryptedFileName(reminder.quietanzaFileName)
        ? reminder.quietanzaFileName.trim()
        : matchedDoc?.title?.trim() || '';
  if (!matchedDoc && !attachmentKey && !rawFileName) return null;
  const fileName = resolveDocumentDisplayFileName(
    matchedDoc?.title || rawFileName,
    rawFileName,
    'Quietanza'
  );
  return {
    attachmentKey,
    fileName,
    fileMime: matchedDoc?.fileMime || reminder.quietanzaFileMime,
    fileSize: matchedDoc?.fileSize ?? reminder.quietanzaFileSize,
    linkedDoc: matchedDoc,
  };
}

function scoreBase(r: HomeReminderRecord, docsCount: number): number {
  let s = 0;
  if (!r.completed) s += 100;
  s += Math.min(50, docsCount * 2);
  s += Math.min(20, (r.links?.length || 0) * 5);
  if (r.quietanzaDocId || r.quietanzaFileKey) s += 15;
  if (r.notes && r.notes.trim()) s += 5;
  return s;
}

const CORE_SLOTS: CoreSlotSpec[] = [
  {
    slotKey: 'batteria_auto',
    kind: 'recurring',
    defaultTitle: 'Batteria auto',
    category: 'auto_manutenzione',
    durationYears: 4,
    durationMonths: 6,
    durationDays: 0,
    defaultCapacityPct: BATTERY_DEFAULT_PCT,
    defaultCapacityDate: BATTERY_DEFAULT_CHECK_DATE,
    defaultNote: BATTERY_DEFAULT_NOTE,
    defaultDueOffset: { years: 4, months: 6 },
    match: (r) =>
      r.sourceCarDeadlineKey === 'battery' ||
      (/\bbatteria\b/i.test(r.title || '') &&
        (r.category === 'auto_manutenzione' || /\bauto|macchina|panda|veicol/i.test(r.title || ''))),
    score: (r, docsCount) =>
      scoreBase(r, docsCount) +
      (r.sourceCarDeadlineKey === 'battery' ? 60 : 0) +
      (typeof r.capacityPct === 'number' ? 30 : 0),
  },
  {
    slotKey: 'bollo_auto',
    kind: 'recurring',
    defaultTitle: 'Paga bollo auto',
    category: 'auto_pagamento',
    durationYears: 1,
    durationMonths: 0,
    durationDays: 0,
    defaultDueOffset: { years: 1 },
    match: (r) => r.sourceCarDeadlineKey === 'bollo' || /\bbollo\b/i.test(r.title || ''),
    score: (r, docsCount) =>
      scoreBase(r, docsCount) + (r.sourceCarDeadlineKey === 'bollo' ? 60 : 0),
  },
  {
    slotKey: 'bottega_carne',
    kind: 'recurring',
    defaultTitle: 'Riordino bottega della carne',
    category: 'altro',
    durationYears: 0,
    durationMonths: 1,
    durationDays: 15,
    defaultDueOffset: { months: 1, days: 15 },
    match: (r) =>
      r.id === BUTCHER_ORDER_REMINDER_ID || /\bbottega\b/i.test(r.title || ''),
    score: (r, docsCount) =>
      scoreBase(r, docsCount) + (r.id === BUTCHER_ORDER_REMINDER_ID ? 500 : 0),
  },
  {
    slotKey: 'filtro_brocca',
    kind: 'recurring',
    defaultTitle: 'Cambia filtro brocca',
    category: 'altro',
    durationYears: 0,
    durationMonths: 3,
    durationDays: 0,
    defaultDueOffset: { months: 3 },
    match: (r) => /\bbrocca\b/i.test(r.title || ''),
    score: (r, docsCount) => scoreBase(r, docsCount),
  },
  {
    slotKey: 'filtro_vmc',
    kind: 'recurring',
    defaultTitle: 'Cambia filtro VMC',
    category: 'altro',
    durationYears: 1,
    durationMonths: 0,
    durationDays: 0,
    defaultDueOffset: { years: 1 },
    match: (r) => /\b(vmc|mvc)\b/i.test(r.title || ''),
    score: (r, docsCount) => scoreBase(r, docsCount),
  },
  {
    slotKey: 'incarta_regali',
    kind: 'once',
    defaultTitle: 'Incarta regali',
    category: 'altro',
    defaultDueOffset: { days: 0 },
    match: (r) => /\bincarta\b|\bregali\b/i.test(r.title || ''),
    score: (r, docsCount) => scoreBase(r, docsCount),
  },
  {
    slotKey: 'mutuo_casa',
    kind: 'once',
    defaultTitle: 'Mutuo della casa',
    category: 'casa_mutuo',
    defaultDueOffset: { days: 0 },
    match: (r) => r.category === 'casa_mutuo' || /\bmutuo\b/i.test(r.title || ''),
    score: (r, docsCount) =>
      scoreBase(r, docsCount) + (r.category === 'casa_mutuo' ? 40 : 0) + docsCount * 10,
  },
];

interface ResolvedEntry {
  key: string;
  reminder: HomeReminderRecord;
  kind: ReminderKind;
  isVirtual: boolean;
  slotKey?: string;
  linkedDocs: HomeDocumentRecord[];
  qMeta: QuietanzaAttachmentMeta | null;
  lifecycle: ReminderLifecycleInfo;
}

function buildEffectiveReminderForSlot(
  slot: CoreSlotSpec,
  existing: HomeReminderRecord | null,
  todayIso: string
): HomeReminderRecord {
  if (existing) {
    if (slot.kind === 'recurring') {
      const hasDuration =
        (existing.durationYears || 0) > 0 ||
        (existing.durationMonths || 0) > 0 ||
        (existing.durationDays || 0) > 0;
      const isBattery = slot.slotKey === 'batteria_auto';
      const existingCheckDate = normalizeReminderDateIso(existing.capacityCheckedDate);
      const shouldUseRequestedBatteryData =
        isBattery &&
        (typeof existing.capacityPct !== 'number' ||
          !existingCheckDate ||
          existingCheckDate < BATTERY_DEFAULT_CHECK_DATE);
      const nextNotes = (() => {
        if (!isBattery) return existing.notes;
        const base = (existing.notes || '').trim();
        if (!base) return BATTERY_DEFAULT_NOTE;
        if (/elettrauto|36%|26\/11\/2026/i.test(base)) return base;
        return shouldUseRequestedBatteryData ? `${BATTERY_DEFAULT_NOTE}\n${base}` : base;
      })();

      return {
        ...existing,
        renewable: true,
        isQuick: false,
        repeatDaily: false,
        postponeMonths: undefined,
        durationYears: hasDuration ? existing.durationYears : slot.durationYears,
        durationMonths: hasDuration ? existing.durationMonths : slot.durationMonths,
        durationDays: hasDuration ? existing.durationDays : slot.durationDays,
        ...(isBattery && shouldUseRequestedBatteryData
          ? {
              capacityPct: BATTERY_DEFAULT_PCT,
              capacityCheckedDate: BATTERY_DEFAULT_CHECK_DATE,
            }
          : {}),
        ...(nextNotes ? { notes: nextNotes } : {}),
      };
    }

    return {
      ...existing,
      renewable: false,
      repeatDaily: false,
      postponeMonths: undefined,
    };
  }

  const dueIso = computeNextIso(
    todayIso,
    slot.defaultDueOffset?.years || 0,
    slot.defaultDueOffset?.months || 0,
    slot.defaultDueOffset?.days || 0
  );
  return {
    id: `__draft_${slot.slotKey}`,
    title: slot.defaultTitle,
    category: slot.category,
    startDate: todayIso,
    customEndDate: dueIso,
    durationYears: slot.kind === 'recurring' ? slot.durationYears || 0 : 0,
    durationMonths: slot.kind === 'recurring' ? slot.durationMonths || 0 : 0,
    durationDays: slot.kind === 'recurring' ? slot.durationDays || 0 : 0,
    isQuick: slot.kind === 'once',
    renewable: slot.kind === 'recurring',
    notifyEnabled: true,
    leadMonths: 0,
    leadDays: 1,
    notifyEmail: true,
    notifyWhatsapp: false,
    completed: false,
    capacityPct: slot.defaultCapacityPct,
    capacityCheckedDate: slot.defaultCapacityDate,
    notes: slot.defaultNote,
  };
}

function stripIdForSave(r: HomeReminderRecord): Omit<HomeReminderRecord, 'id'> {
  const { id: _ignored, ...rest } = r;
  return rest;
}

function formatDueRelative(lifecycle: ReminderLifecycleInfo, completed: boolean, kind: ReminderKind): string {
  if (completed) return lifecycle.remainingHumanLabel;
  if (kind === 'once') {
    if (lifecycle.remainingDays === 0) return 'Oggi';
    if (lifecycle.remainingDays === 1) return 'Domani';
    if (lifecycle.remainingDays < 0) {
      const abs = Math.abs(lifecycle.remainingDays);
      return abs === 1 ? 'Scaduta ieri' : `Scaduta da ${abs} giorni`;
    }
    return `Tra ${lifecycle.remainingDays} giorni`;
  }
  return lifecycle.remainingHumanLabel;
}

function formatDueRelativeCompact(lifecycle: ReminderLifecycleInfo, completed: boolean): string {
  if (completed) return 'Fatto';
  const days = lifecycle.remainingDays;
  if (days === 0) return 'Oggi';
  if (days === 1) return 'Domani';
  if (days === -1) return 'Ieri';
  const abs = Math.abs(days);
  const years = Math.floor(abs / 365);
  const months = Math.floor((abs % 365) / 30);
  const remDays = abs % 30;
  let span = '';
  if (years > 0) {
    span = months > 0 ? `${years}a ${months}m` : `${years}a`;
  } else if (months > 0) {
    span = remDays > 0 ? `${months}m ${remDays}g` : `${months}m`;
  } else {
    span = `${abs}g`;
  }
  return days < 0 ? `Scad. ${span}` : `Tra ${span}`;
}

function formatIsoToItCompactDate(iso: string): string {
  const norm = normalizeReminderDateIso(iso);
  if (!norm) return '';
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

interface EditorState {
  mode: 'create' | 'edit';
  targetId: string | null;
  isVirtual: boolean;
  original: HomeReminderRecord | null;
  kind: ReminderKind;
  title: string;
  dueDate: string;
  dueTime: string;
  durationYears: number;
  durationMonths: number;
  durationDays: number;
  capacityPct: string;
  capacityCheckedDate: string;
  notes: string;
  links: { label: string; url: string }[];
  newLinkLabel: string;
  newLinkUrl: string;
  category: ReminderCategory;
  notifyEmail: boolean;
  notifyWhatsapp: boolean;
  leadDays: string;
}

const REPEAT_PRESETS: { label: string; years: number; months: number; days: number }[] = [
  { label: '1 mese', years: 0, months: 1, days: 0 },
  { label: '1 mese e mezzo', years: 0, months: 1, days: 15 },
  { label: '3 mesi', years: 0, months: 3, days: 0 },
  { label: '6 mesi', years: 0, months: 6, days: 0 },
  { label: '1 anno', years: 1, months: 0, days: 0 },
  { label: '4 anni e 6 mesi', years: 4, months: 6, days: 0 },
];

type SortMode = 'pct_desc' | 'pct_asc' | 'due_asc' | 'due_desc' | 'title_asc' | 'title_desc';
type ViewMode = 'grid' | 'list';
const VIEW_MODE_STORAGE_KEY = 'myhome_reminders_view_mode';

function readStoredViewMode(): ViewMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    const raw = window.localStorage.getItem(VIEW_MODE_STORAGE_KEY);
    return raw === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function RemindersView({
  reminders,
  notifyConfig,
  carProfile,
  allDocuments = [],
  todayIso,
  readOnly = false,
  onOpenCar,
  onOpenDocuments,
  focusRequest = null,
  onConsumeFocusRequest,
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
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [sortMode, setSortMode] = useState<SortMode>('due_asc');
  const [viewMode, setViewMode] = useState<ViewMode>(() =>
    notifyConfig.preferredViewMode === 'list' || notifyConfig.preferredViewMode === 'grid'
      ? notifyConfig.preferredViewMode
      : readStoredViewMode()
  );
  const [savingViewMode, setSavingViewMode] = useState(false);
  const [onlyUrgent, setOnlyUrgent] = useState(false);
  const [hideCompleted, setHideCompleted] = useState(false);
  const [onlyWithAttachments, setOnlyWithAttachments] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [actionAnimMap, setActionAnimMap] = useState<Record<string, ReminderActionAnim>>({});
  const actionAnimSeqRef = useRef(0);
  const actionAnimTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = actionAnimTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => window.clearTimeout(timerId));
    };
  }, []);

  function triggerActionAnim(key: string, dir: ReminderActionAnimDir) {
    const seq = ++actionAnimSeqRef.current;
    setActionAnimMap((prev) => ({ ...prev, [key]: { dir, seq } }));
    const existing = actionAnimTimersRef.current[key];
    if (existing) window.clearTimeout(existing);
    actionAnimTimersRef.current[key] = window.setTimeout(() => {
      setActionAnimMap((prev) => {
        const cur = prev[key];
        if (!cur || cur.seq !== seq) return prev;
        const next = { ...prev };
        delete next[key];
        return next;
      });
      delete actionAnimTimersRef.current[key];
    }, 640);
  }
  const [highlightedReminderKey, setHighlightedReminderKey] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  // Sync preferred view mode when loaded from Firestore settings
  useEffect(() => {
    const remote = notifyConfig.preferredViewMode;
    if (remote === 'grid' || remote === 'list') {
      setViewMode(remote);
      try {
        window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, remote);
      } catch {
        // Ignore storage errors
      }
    }
  }, [notifyConfig.preferredViewMode]);

  const handleChangeViewMode = async (next: ViewMode) => {
    setViewMode(next);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    if (readOnly) return;
    setSavingViewMode(true);
    try {
      await onSaveNotifyConfig({
        ...notifyConfig,
        preferredViewMode: next,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile salvare la modalità nelle impostazioni.',
      });
    } finally {
      setSavingViewMode(false);
    }
  };
  const [draftEmail, setDraftEmail] = useState(notifyConfig.defaultEmail || '');
  const [draftWhatsapp, setDraftWhatsapp] = useState(notifyConfig.whatsappPhone || '');
  const [draftAutoDigest, setDraftAutoDigest] = useState(Boolean(notifyConfig.autoEmailOnOpen));
  const [savingNotify, setSavingNotify] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const searchPortalRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchOpenRef = useRef(false);
  const kbOpenedDuringSearchRef = useRef(false);
  const searchBlurCloseTimerRef = useRef<number | null>(null);
  const searchActionPressedRef = useRef(false);
  searchOpenRef.current = searchOpen;
  const [openAttachmentsMap, setOpenAttachmentsMap] = useState<Record<string, boolean>>({});
  const [showRecurring, setShowRecurring] = useState(true);
  const [showOnce, setShowOnce] = useState(true);
  const [showOtherSaved, setShowOtherSaved] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [deletingDocBusy, setDeletingDocBusy] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'err' | 'info'; text: string } | null>(null);
  const [editor, setEditor] = useState<EditorState | null>(null);
  const [savingEditor, setSavingEditor] = useState(false);
  const [addingFromSearch, setAddingFromSearch] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ResolvedEntry | null>(null);

  const closeMobileSearch = () => {
    if (searchBlurCloseTimerRef.current !== null) {
      window.clearTimeout(searchBlurCloseTimerRef.current);
      searchBlurCloseTimerRef.current = null;
    }
    kbOpenedDuringSearchRef.current = false;
    searchOpenRef.current = false;
    searchInputRef.current?.blur();
    setSearchOpen(false);
  };

  useEffect(() => {
    const portalEl = searchPortalRef.current;
    if (!searchOpen || typeof window === 'undefined' || !portalEl) {
      if (portalEl) {
        portalEl.style.top = '';
        portalEl.style.height = '';
        delete portalEl.dataset.kb;
      }
      return;
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeMobileSearch();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const vv = window.visualViewport;
    if (!vv) {
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }

    let rafId: number | null = null;
    const applyViewport = () => {
      rafId = null;
      const top = Math.max(0, Math.round(vv.offsetTop));
      const height = Math.max(220, Math.round(vv.height));
      const kbHeight = window.innerHeight - vv.height;
      const kbOpen = kbHeight > 100;
      portalEl.style.top = `${top}px`;
      portalEl.style.height = `${height}px`;
      portalEl.dataset.kb = kbOpen ? '1' : '0';

      if (kbOpen) {
        kbOpenedDuringSearchRef.current = true;
        if (searchBlurCloseTimerRef.current !== null) {
          window.clearTimeout(searchBlurCloseTimerRef.current);
          searchBlurCloseTimerRef.current = null;
        }
      } else if (
        kbOpenedDuringSearchRef.current &&
        kbHeight <= 60 &&
        searchOpenRef.current &&
        !searchActionPressedRef.current
      ) {
        kbOpenedDuringSearchRef.current = false;
        closeMobileSearch();
      }
    };

    const scheduleViewportSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyViewport);
    };

    applyViewport();
    const settleTimers = [100, 260].map((ms) => window.setTimeout(scheduleViewportSync, ms));
    vv.addEventListener('resize', scheduleViewportSync);
    vv.addEventListener('scroll', scheduleViewportSync);
    window.addEventListener('resize', scheduleViewportSync);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      settleTimers.forEach((t) => window.clearTimeout(t));
      vv.removeEventListener('resize', scheduleViewportSync);
      vv.removeEventListener('scroll', scheduleViewportSync);
      window.removeEventListener('resize', scheduleViewportSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
    };
  }, [searchOpen]);

  useEffect(() => {
    if (settingsOpen) {
      setDraftEmail(notifyConfig.defaultEmail || '');
      setDraftWhatsapp(notifyConfig.whatsappPhone || '');
      setDraftAutoDigest(Boolean(notifyConfig.autoEmailOnOpen));
    }
  }, [settingsOpen, notifyConfig.defaultEmail, notifyConfig.whatsappPhone, notifyConfig.autoEmailOnOpen]);
  const [pendingDocAction, setPendingDocAction] = useState<{
    mode: 'unlink' | 'delete';
    reminder: HomeReminderRecord;
    doc: HomeDocumentRecord;
  } | null>(null);
  const [renamingDoc, setRenamingDoc] = useState<{ doc: HomeDocumentRecord; value: string } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<DocumentPreviewTarget | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetRef = useRef<ResolvedEntry | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  const { recurringEntries, onceEntries, otherEntries } = useMemo(() => {
    const usedIds = new Set<string>();
    const recurring: ResolvedEntry[] = [];
    const once: ResolvedEntry[] = [];
    const completed: ResolvedEntry[] = [];

    const docCountByReminder = (r: HomeReminderRecord) =>
      getLinkedDocumentsForReminder(allDocuments, r.id, r.quietanzaDocId, r.sourceDocId).length;

    for (const slot of CORE_SLOTS) {
      const candidates = reminders
        .filter((r) => !usedIds.has(r.id) && slot.match(r))
        .sort((a, b) => slot.score(b, docCountByReminder(b)) - slot.score(a, docCountByReminder(a)));
      const matched = candidates[0] || null;
      if (matched) usedIds.add(matched.id);

      const effective = buildEffectiveReminderForSlot(slot, matched, todayIso);
      const linkedDocs = matched
        ? getLinkedDocumentsForReminder(allDocuments, matched.id, matched.quietanzaDocId, matched.sourceDocId)
        : [];
      const qMeta = matched ? resolveQuietanzaMeta(matched, allDocuments) : null;
      const lifecycle = computeReminderLifecycle(effective, todayIso, carProfile.currentKm);

      const entry: ResolvedEntry = {
        key: slot.slotKey,
        reminder: effective,
        kind: slot.kind,
        isVirtual: !matched,
        slotKey: slot.slotKey,
        linkedDocs,
        qMeta,
        lifecycle,
      };
      if (effective.completed) completed.push(entry);
      else if (slot.kind === 'recurring') recurring.push(entry);
      else once.push(entry);
    }

    const extraActiveRecurring: ResolvedEntry[] = [];
    const extraActiveOnce: ResolvedEntry[] = [];

    for (const r of reminders) {
      if (usedIds.has(r.id)) continue;
      const isRec = Boolean(
        r.renewable || r.repeatDaily || (typeof r.postponeMonths === 'number' && r.postponeMonths > 0)
      );
      const linkedDocs = getLinkedDocumentsForReminder(allDocuments, r.id, r.quietanzaDocId, r.sourceDocId);
      const qMeta = resolveQuietanzaMeta(r, allDocuments);
      const entry: ResolvedEntry = {
        key: r.id,
        reminder: r,
        kind: (isRec ? 'recurring' : 'once') as ReminderKind,
        isVirtual: false,
        linkedDocs,
        qMeta,
        lifecycle: computeReminderLifecycle(r, todayIso, carProfile.currentKm),
      };
      if (r.completed) completed.push(entry);
      else if (isRec) extraActiveRecurring.push(entry);
      else extraActiveOnce.push(entry);
    }

    const compareByDueAsc = (a: ResolvedEntry, b: ResolvedEntry) => {
      if (a.lifecycle.remainingDays !== b.lifecycle.remainingDays) {
        return a.lifecycle.remainingDays - b.lifecycle.remainingDays;
      }
      const aTime = normalizeTimeHHMM(a.reminder.dueTime) || '23:59';
      const bTime = normalizeTimeHHMM(b.reminder.dueTime) || '23:59';
      if (aTime !== bTime) return aTime.localeCompare(bTime);
      return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' });
    };

    const compareByUrgencyDesc = (a: ResolvedEntry, b: ResolvedEntry) => {
      const aPct = formatReminderProgressPct(a.lifecycle, a.reminder.completed);
      const bPct = formatReminderProgressPct(b.lifecycle, b.reminder.completed);
      if (aPct !== bPct) return bPct - aPct;
      return compareByDueAsc(a, b);
    };

    const allActiveRecurring = [...recurring, ...extraActiveRecurring].sort(compareByUrgencyDesc);
    const allActiveOnce = [...once, ...extraActiveOnce].sort(compareByDueAsc);
    completed.sort((a, b) => {
      const aDate = normalizeReminderDateIso(a.reminder.completedDate) || '';
      const bDate = normalizeReminderDateIso(b.reminder.completedDate) || '';
      if (aDate !== bDate) return bDate.localeCompare(aDate);
      return compareByDueAsc(a, b);
    });

    return {
      recurringEntries: allActiveRecurring,
      onceEntries: allActiveOnce,
      otherEntries: completed,
    };
  }, [reminders, allDocuments, todayIso, carProfile.currentKm]);

  useEffect(() => {
    if (!focusRequest?.reminderId) return;
    const targetId = focusRequest.reminderId;
    const matchInRecurring = recurringEntries.find((e) => e.reminder.id === targetId);
    const matchInOnce = onceEntries.find((e) => e.reminder.id === targetId);
    const matchInOther = otherEntries.find((e) => e.reminder.id === targetId);
    const targetEntry = matchInRecurring || matchInOnce || matchInOther;

    if (!targetEntry) {
      onConsumeFocusRequest?.();
      return;
    }

    // Ensure the target reminder is not hidden by active filters or collapsed sections
    if (filterMode !== 'all') {
      if (matchInRecurring && filterMode !== 'recurring') setFilterMode('all');
      if (matchInOnce && filterMode !== 'once') setFilterMode('all');
      if (matchInOther) setFilterMode('all');
    }
    if (searchQuery.trim() !== '') setSearchQuery('');
    if (onlyUrgent) setOnlyUrgent(false);
    if (onlyWithAttachments) setOnlyWithAttachments(false);
    if (hideCompleted && matchInOther) setHideCompleted(false);
    if (matchInRecurring) setShowRecurring(true);
    if (matchInOnce) setShowOnce(true);
    if (matchInOther) setShowOtherSaved(true);

    setHighlightedReminderKey(targetEntry.key);
    onConsumeFocusRequest?.();
  }, [
    focusRequest?.nonce,
    focusRequest?.reminderId,
    recurringEntries,
    onceEntries,
    otherEntries,
    filterMode,
    searchQuery,
    onlyUrgent,
    onlyWithAttachments,
    hideCompleted,
    onConsumeFocusRequest,
  ]);

  useEffect(() => {
    if (!highlightedReminderKey) return;
    const targetKey = highlightedReminderKey;

    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedReminderKey((cur) => (cur === targetKey ? null : cur));
      highlightTimerRef.current = null;
    }, 3800);

    // Scroll the visible copy (mobile or desktop) into the center of the viewport after layout updates
    const scrollTarget = () => {
      const nodes = document.querySelectorAll<HTMLElement>(
        `[data-reminder-key="${CSS.escape(targetKey)}"]`
      );
      const visibleEl = Array.from(nodes).find((el) => el.getClientRects().length > 0);
      if (visibleEl) {
        visibleEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    };
    const raf1 = window.requestAnimationFrame(() => {
      window.requestAnimationFrame(scrollTarget);
    });
    const retryTimer = window.setTimeout(scrollTarget, 240);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(retryTimer);
    };
  }, [highlightedReminderKey]);

  const isEntryUrgentOrSoon = (entry: ResolvedEntry) => {
    if (entry.reminder.completed) return false;
    const pct = formatReminderProgressPct(entry.lifecycle, false);
    return (
      entry.lifecycle.isOverdue ||
      (entry.kind === 'recurring' && pct >= 70) ||
      (entry.kind === 'once' && entry.lifecycle.remainingDays <= 0)
    );
  };

  const matchesFilters = (entry: ResolvedEntry) => {
    if (hideCompleted && entry.reminder.completed) return false;
    if (onlyUrgent && !isEntryUrgentOrSoon(entry)) return false;
    if (onlyWithAttachments) {
      const hasAttach =
        entry.linkedDocs.length > 0 || Boolean(entry.qMeta) || (entry.reminder.links?.length || 0) > 0;
      if (!hasAttach) return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const hay = [
      entry.reminder.title,
      entry.reminder.notes,
      entry.reminder.bankName,
      entry.reminder.vehiclePlate,
      ...(entry.reminder.links || []).map((l) => `${l.label || ''} ${l.url}`),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  };

  const sortEntries = (list: ResolvedEntry[], preserveCompletedOrder = false) => {
    if (preserveCompletedOrder && sortMode === 'due_asc') return list;
    return [...list].sort((a, b) => {
      if (a.reminder.completed !== b.reminder.completed) return a.reminder.completed ? 1 : -1;
      if (sortMode === 'due_asc' || sortMode === 'due_desc') {
        const dirMul = sortMode === 'due_asc' ? 1 : -1;
        if (a.lifecycle.remainingDays !== b.lifecycle.remainingDays) {
          return (a.lifecycle.remainingDays - b.lifecycle.remainingDays) * dirMul;
        }
        const aTime = normalizeTimeHHMM(a.reminder.dueTime) || '23:59';
        const bTime = normalizeTimeHHMM(b.reminder.dueTime) || '23:59';
        if (aTime !== bTime) return aTime.localeCompare(bTime) * dirMul;
        return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' });
      }
      if (sortMode === 'pct_desc' || sortMode === 'pct_asc') {
        const dirMul = sortMode === 'pct_desc' ? -1 : 1;
        const diff =
          formatReminderProgressPct(a.lifecycle, a.reminder.completed) -
          formatReminderProgressPct(b.lifecycle, b.reminder.completed);
        if (diff !== 0) return diff * dirMul;
        if (a.lifecycle.remainingDays !== b.lifecycle.remainingDays) {
          return a.lifecycle.remainingDays - b.lifecycle.remainingDays;
        }
        const aTime = normalizeTimeHHMM(a.reminder.dueTime) || '23:59';
        const bTime = normalizeTimeHHMM(b.reminder.dueTime) || '23:59';
        if (aTime !== bTime) return aTime.localeCompare(bTime);
        return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' });
      }
      const titleMul = sortMode === 'title_desc' ? -1 : 1;
      return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' }) * titleMul;
    });
  };

  const visibleRecurring = useMemo(
    () => (filterMode === 'once' ? [] : sortEntries(recurringEntries.filter(matchesFilters))),
    [filterMode, recurringEntries, searchQuery, sortMode, onlyUrgent, hideCompleted, onlyWithAttachments]
  );
  const visibleOnce = useMemo(
    () => (filterMode === 'recurring' ? [] : sortEntries(onceEntries.filter(matchesFilters))),
    [filterMode, onceEntries, searchQuery, sortMode, onlyUrgent, hideCompleted, onlyWithAttachments]
  );
  const visibleOthers = useMemo(
    () =>
      sortEntries(
        otherEntries.filter((entry) => {
          if (filterMode === 'recurring' && entry.kind !== 'recurring') return false;
          if (filterMode === 'once' && entry.kind !== 'once') return false;
          return matchesFilters(entry);
        }),
        true
      ),
    [filterMode, otherEntries, searchQuery, sortMode, onlyUrgent, hideCompleted, onlyWithAttachments]
  );

  const activeSettingsFilterCount =
    (filterMode !== 'all' ? 1 : 0) +
    (sortMode !== 'due_asc' ? 1 : 0) +
    (onlyUrgent ? 1 : 0) +
    (hideCompleted ? 1 : 0) +
    (onlyWithAttachments ? 1 : 0) +
    (showOtherSaved ? 1 : 0);

  function resetAllFilters() {
    setFilterMode('all');
    setSortMode('due_asc');
    setOnlyUrgent(false);
    setHideCompleted(false);
    setOnlyWithAttachments(false);
    setShowOtherSaved(false);
    setSearchQuery('');
  }

  async function handleSaveNotifications() {
    if (readOnly) {
      setNotice({ tone: 'info', text: 'Modalità sola lettura attiva.' });
      return;
    }
    setSavingNotify(true);
    try {
      await onSaveNotifyConfig({
        ...notifyConfig,
        defaultEmail: draftEmail.trim(),
        whatsappPhone: draftWhatsapp.trim(),
        autoEmailOnOpen: draftAutoDigest,
      });
      setNotice({ tone: 'ok', text: 'Impostazioni notifiche salvate.' });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore nel salvataggio delle notifiche.',
      });
    } finally {
      setSavingNotify(false);
    }
  }

  async function handleMarkRecurringDone(entry: ResolvedEntry) {
    if (readOnly) {
      setNotice({ tone: 'info', text: 'Modalità sola lettura attiva: accedi per salvare le modifiche.' });
      return;
    }
    const r = entry.reminder;
    const years = Math.max(0, Math.round(r.durationYears || 0));
    const months = Math.max(0, Math.round(r.durationMonths || 0));
    const days = Math.max(0, Math.round(r.durationDays || 0));
    const fallbackDays = years === 0 && months === 0 && days === 0 ? (r.repeatDaily ? 1 : 30) : days;
    const fallbackMonths = years === 0 && months === 0 && days === 0 && r.postponeMonths ? r.postponeMonths : months;

    const currentDueIso = normalizeReminderDateIso(entry.lifecycle.dueDateIso) || todayIso;
    const anchorIso = currentDueIso > todayIso ? currentDueIso : todayIso;
    const nextDueIso = computeNextIso(anchorIso, years, fallbackMonths, fallbackDays);
    const stepShort = formatReminderRepeatStepShort({
      durationYears: years,
      durationMonths: fallbackMonths,
      durationDays: fallbackDays,
      postponeMonths: r.postponeMonths,
      repeatDaily: r.repeatDaily,
    });

    const payload: Omit<HomeReminderRecord, 'id'> = {
      ...stripIdForSave(r),
      renewable: true,
      isQuick: false,
      repeatDaily: false,
      startDate: todayIso,
      customEndDate: nextDueIso,
      durationYears: years,
      durationMonths: fallbackMonths,
      durationDays: fallbackDays,
      completed: false,
      completedDate: undefined,
      lastRenewalDate: todayIso,
      renewalCount: (r.renewalCount || 0) + 1,
      lastNotifiedDate: undefined,
    };

    setBusyId(entry.key);
    try {
      if (entry.isVirtual) {
        await onAddReminder(payload, { skipAutoDocCreation: true });
      } else {
        await onUpdateReminder(r.id, payload);
      }
      setNotice({
        tone: 'ok',
        text: `${r.title}: rinnovato${stepShort ? ` (+${stepShort})` : ''}. Prossima scadenza: ${formatIsoToItDate(nextDueIso)}.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile aggiornare il promemoria.',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleOnce(entry: ResolvedEntry) {
    if (readOnly) {
      setNotice({ tone: 'info', text: 'Modalità sola lettura attiva: accedi per salvare le modifiche.' });
      return;
    }
    const r = entry.reminder;
    const isRec = entry.kind === 'recurring';
    const nextCompleted = !r.completed;
    const payload: Omit<HomeReminderRecord, 'id'> = {
      ...stripIdForSave(r),
      renewable: isRec,
      repeatDaily: isRec ? Boolean(r.repeatDaily) : false,
      completed: nextCompleted,
      completedDate: nextCompleted ? todayIso : undefined,
      lastNotifiedDate: nextCompleted ? todayIso : undefined,
    };

    setBusyId(entry.key);
    try {
      if (entry.isVirtual) {
        await onAddReminder(payload, { skipAutoDocCreation: true });
      } else {
        await onUpdateReminder(r.id, payload);
      }
      setNotice({
        tone: 'ok',
        text: nextCompleted ? `"${r.title}" completato.` : `"${r.title}" riaperto.`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile aggiornare il promemoria.',
      });
    } finally {
      setBusyId(null);
    }
  }

  function openCreateModal(defaultKind: ReminderKind = 'once', initialTitle = '') {
    if (readOnly) {
      setNotice({ tone: 'info', text: 'Modalità sola lettura attiva.' });
      return;
    }
    setEditor({
      mode: 'create',
      targetId: null,
      isVirtual: false,
      original: null,
      kind: defaultKind,
      title: initialTitle,
      dueDate:
        defaultKind === 'recurring'
          ? computeNextIso(todayIso, 0, 3, 0)
          : computeNextIso(todayIso, 0, 0, 1),
      dueTime: '09:00',
      durationYears: 0,
      durationMonths: defaultKind === 'recurring' ? 3 : 0,
      durationDays: 0,
      capacityPct: '',
      capacityCheckedDate: todayIso,
      notes: '',
      links: [],
      newLinkLabel: '',
      newLinkUrl: '',
      category: 'altro',
      notifyEmail: true,
      notifyWhatsapp: false,
      leadDays: '1',
    });
  }

  async function handleQuickAddFromSearch(rawTitle: string) {
    if (readOnly) {
      setNotice({ tone: 'info', text: 'Modalità sola lettura attiva.' });
      return;
    }
    const title = formatQuickReminderTitle(rawTitle);
    if (!title || addingFromSearch) return;
    const dueIso = computeNextIso(todayIso, 0, 0, 1);
    const dueTime = '09:00';
    const payload: Omit<HomeReminderRecord, 'id'> = {
      title,
      category: 'altro',
      startDate: todayIso,
      customEndDate: dueIso,
      alertStartDate: dueIso,
      dueTime,
      targetAtMs: computeLocalTargetMs(dueIso, dueTime),
      durationYears: 0,
      durationMonths: 0,
      durationDays: 0,
      renewable: false,
      isQuick: true,
      repeatDaily: false,
      postponeMonths: undefined,
      notifyEnabled: true,
      leadMonths: 0,
      leadDays: 1,
      notifyEmail: true,
      notifyWhatsapp: false,
      completed: false,
    };

    setAddingFromSearch(true);
    try {
      await onAddReminder(payload, { skipAutoDocCreation: true });
      setSearchQuery('');
      if (searchOpenRef.current) closeMobileSearch();
      setNotice({
        tone: 'ok',
        text: `Promemoria "${title}" aggiunto (domani ${formatIsoToItDate(dueIso)} alle 09:00).`,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore nel salvataggio.',
      });
    } finally {
      setAddingFromSearch(false);
    }
  }

  const editorNotesRef = useRef<HTMLLabelElement | null>(null);
  const editorNotificationsRef = useRef<HTMLDivElement | null>(null);
  const editorLinksRef = useRef<HTMLDivElement | null>(null);
  const editorAttachmentsRef = useRef<HTMLDivElement | null>(null);
  const [editorFocusSection, setEditorFocusSection] = useState<{
    section: 'notes' | 'notifications' | 'links' | 'attachments';
    seq: number;
  } | null>(null);
  const [editorHighlightedSection, setEditorHighlightedSection] = useState<
    'notes' | 'notifications' | 'links' | 'attachments' | null
  >(null);
  const editorFocusSeqRef = useRef(0);
  const editorHighlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (editorHighlightTimerRef.current !== null) {
        window.clearTimeout(editorHighlightTimerRef.current);
      }
    };
  }, []);

  useLayoutEffect(() => {
    if (!editor || !editorFocusSection) return;
    const { section } = editorFocusSection;
    setEditorHighlightedSection(section);
    if (editorHighlightTimerRef.current !== null) {
      window.clearTimeout(editorHighlightTimerRef.current);
    }
    editorHighlightTimerRef.current = window.setTimeout(() => {
      setEditorHighlightedSection((cur) => (cur === section ? null : cur));
      editorHighlightTimerRef.current = null;
    }, 1800);

    const resolveTargetEl = () =>
      section === 'notes'
        ? editorNotesRef.current
        : section === 'attachments'
          ? editorAttachmentsRef.current
          : section === 'links'
            ? editorLinksRef.current
            : editorNotificationsRef.current;

    const targetEl = resolveTargetEl();
    if (targetEl) {
      targetEl.scrollIntoView({ behavior: 'auto', block: 'start' });
      return;
    }

    const raf = window.requestAnimationFrame(() => {
      resolveTargetEl()?.scrollIntoView({ behavior: 'auto', block: 'start' });
    });

    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [editor?.targetId, editor?.mode, editorFocusSection?.seq]);

  function openEditModal(
    entry: ResolvedEntry,
    focusSection?: 'notes' | 'notifications' | 'links' | 'attachments'
  ) {
    if (readOnly) {
      setNotice({ tone: 'info', text: 'Modalità sola lettura attiva.' });
      return;
    }
    if (focusSection) {
      setEditorFocusSection({ section: focusSection, seq: ++editorFocusSeqRef.current });
    } else {
      setEditorFocusSection(null);
      setEditorHighlightedSection(null);
    }
    const r = entry.reminder;
    setEditor({
      mode: 'edit',
      targetId: entry.isVirtual ? null : r.id,
      isVirtual: entry.isVirtual,
      original: r,
      kind: entry.kind,
      title: r.title,
      dueDate: normalizeReminderDateIso(entry.lifecycle.dueDateIso) || todayIso,
      dueTime: normalizeTimeHHMM(r.dueTime) || '09:00',
      durationYears: Math.max(0, Math.round(r.durationYears || 0)),
      durationMonths: Math.max(0, Math.round(r.durationMonths || 0)),
      durationDays: Math.max(0, Math.round(r.durationDays || 0)),
      capacityPct: typeof r.capacityPct === 'number' ? String(Math.round(r.capacityPct)) : '',
      capacityCheckedDate: normalizeReminderDateIso(r.capacityCheckedDate) || BATTERY_DEFAULT_CHECK_DATE,
      notes: r.notes || '',
      links: (r.links || []).map((l) => ({ label: l.label || '', url: l.url })),
      newLinkLabel: '',
      newLinkUrl: '',
      category: r.category || 'altro',
      notifyEmail: r.notifyEnabled !== false && Boolean(r.notifyEmail),
      notifyWhatsapp: r.notifyEnabled !== false && Boolean(r.notifyWhatsapp),
      leadDays: String(
        Math.max(1, Math.round((r.leadMonths || 0) * 30 + (r.leadDays || 0)))
      ),
    });
  }

  function handleAddEditorLink() {
    if (!editor) return;
    const cleanUrl = normalizeReminderLinkUrl(editor.newLinkUrl);
    if (!cleanUrl) {
      setNotice({ tone: 'err', text: 'Inserisci un URL valido (es. https://...).' });
      return;
    }
    setEditor((prev) =>
      prev
        ? {
            ...prev,
            links: [...prev.links, { label: prev.newLinkLabel.trim(), url: cleanUrl }],
            newLinkLabel: '',
            newLinkUrl: '',
          }
        : null
    );
  }

  async function handleSaveEditor(e: React.FormEvent) {
    e.preventDefault();
    if (!editor || readOnly) return;
    const title = editor.title.trim();
    if (!title) {
      setNotice({ tone: 'err', text: 'Inserisci il titolo del promemoria.' });
      return;
    }
    const isRec = editor.kind === 'recurring';
    const years = isRec ? Math.max(0, Math.round(editor.durationYears || 0)) : 0;
    const months = isRec ? Math.max(0, Math.round(editor.durationMonths || 0)) : 0;
    const days = isRec ? Math.max(0, Math.round(editor.durationDays || 0)) : 0;
    if (isRec && years === 0 && months === 0 && days === 0) {
      setNotice({ tone: 'err', text: 'Imposta ogni quanto si ripete (anni, mesi o giorni).' });
      return;
    }

    const pendingLinks: ReminderLink[] = [...editor.links];
    if (editor.newLinkUrl.trim()) {
      const cleanPending = normalizeReminderLinkUrl(editor.newLinkUrl);
      if (cleanPending) {
        pendingLinks.push({ label: editor.newLinkLabel.trim() || undefined, url: cleanPending });
      }
    }
    const cleanLinks = sanitizeReminderLinks(pendingLinks);

    const parsedCap = editor.capacityPct.trim() === '' ? undefined : Number(editor.capacityPct);
    const capacityPct =
      parsedCap !== undefined && Number.isFinite(parsedCap)
        ? Math.min(100, Math.max(0, Math.round(parsedCap)))
        : undefined;

    const base: Omit<HomeReminderRecord, 'id'> = editor.original
      ? stripIdForSave(editor.original)
      : {
          title,
          category: editor.category,
          startDate: todayIso,
          notifyEnabled: true,
          leadMonths: 0,
          leadDays: 1,
          notifyEmail: true,
          notifyWhatsapp: false,
          renewable: isRec,
          completed: false,
        };

    const dueIso = normalizeReminderDateIso(editor.dueDate) || todayIso;
    const dueTime = !isRec ? normalizeTimeHHMM(editor.dueTime) : undefined;

    const payload: Omit<HomeReminderRecord, 'id'> = {
      ...base,
      title,
      category: editor.category,
      startDate: base.startDate || todayIso,
      customEndDate: dueIso,
      alertStartDate: !isRec ? dueIso : base.alertStartDate,
      dueTime,
      targetAtMs: !isRec ? computeLocalTargetMs(dueIso, dueTime || '09:00') : undefined,
      notifyEnabled: editor.notifyEmail || editor.notifyWhatsapp,
      notifyEmail: editor.notifyEmail,
      notifyWhatsapp: editor.notifyWhatsapp,
      leadMonths: 0,
      leadDays: (() => {
        const parsed = Number(editor.leadDays);
        if (!Number.isFinite(parsed)) return 1;
        return Math.min(365, Math.max(1, Math.round(parsed)));
      })(),
      durationYears: years,
      durationMonths: months,
      durationDays: days,
      renewable: isRec,
      isQuick: !isRec,
      repeatDaily: false,
      postponeMonths: undefined,
      capacityPct,
      capacityCheckedDate:
        capacityPct !== undefined
          ? normalizeReminderDateIso(editor.capacityCheckedDate) || todayIso
          : undefined,
      notes: editor.notes.trim() || undefined,
      links: cleanLinks,
    };

    setSavingEditor(true);
    try {
      if (editor.mode === 'create' || editor.isVirtual || !editor.targetId) {
        await onAddReminder(payload, { skipAutoDocCreation: true });
        if (
          editor.mode === 'create' &&
          searchQuery.trim() !== '' &&
          title.toLowerCase() === searchQuery.trim().replace(/\s+/g, ' ').toLowerCase()
        ) {
          setSearchQuery('');
        }
        setNotice({ tone: 'ok', text: `Promemoria "${title}" salvato.` });
      } else {
        await onUpdateReminder(editor.targetId, payload);
        setNotice({ tone: 'ok', text: `Promemoria "${title}" aggiornato.` });
      }
      setEditor(null);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore nel salvataggio.',
      });
    } finally {
      setSavingEditor(false);
    }
  }

  async function handleConfirmDelete() {
    if (!pendingDelete || readOnly) return;
    if (pendingDelete.isVirtual) {
      setPendingDelete(null);
      return;
    }
    setBusyId(pendingDelete.key);
    try {
      await onDeleteReminder(pendingDelete.reminder.id);
      setNotice({ tone: 'info', text: `"${pendingDelete.reminder.title}" eliminato.` });
      setPendingDelete(null);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile eliminare il promemoria.',
      });
    } finally {
      setBusyId(null);
    }
  }

  function handlePreviewDoc(reminder: HomeReminderRecord, doc: HomeDocumentRecord) {
    if (!doc.attachmentKey && !doc.cloudUrl) {
      setNotice({ tone: 'err', text: 'File del documento non disponibile.' });
      return;
    }
    const readableName = resolveDocumentDisplayFileName(doc.fileName, doc.title, 'Documento');
    const displayDocName = resolveDocumentDisplayFileName(doc.title, doc.fileName, reminder.title);
    setPreviewTarget({
      title: displayDocName,
      subtitle: [reminder.title, doc.provider || null].filter(Boolean).join(' · '),
      attachmentKey: doc.attachmentKey,
      cloudUrl: doc.cloudUrl,
      fileName: readableName,
      mimeType: doc.fileMime,
      sharePayload: buildDocumentSharePayload(doc),
      readOnly,
    });
  }

  function handlePreviewQuietanza(reminder: HomeReminderRecord, qMeta: QuietanzaAttachmentMeta) {
    if (qMeta.linkedDoc) {
      handlePreviewDoc(reminder, qMeta.linkedDoc);
      return;
    }
    if (!qMeta.attachmentKey) {
      setNotice({ tone: 'err', text: 'File allegato non disponibile.' });
      return;
    }
    setPreviewTarget({
      title: qMeta.fileName,
      subtitle: reminder.title,
      attachmentKey: qMeta.attachmentKey,
      fileName: qMeta.fileName,
      mimeType: qMeta.fileMime,
      sharePayload: {
        title: qMeta.fileName,
        subtitle: reminder.title,
        shareText: `${qMeta.fileName} — ${reminder.title}`,
        htmlDocument: '',
        fallbackFileName: qMeta.fileName,
        attachmentKey: qMeta.attachmentKey,
      },
      readOnly,
    });
  }

  async function handleDownloadDoc(doc: HomeDocumentRecord) {
    const key = doc.attachmentKey || doc.id;
    setDownloadingKey(key);
    try {
      await downloadShareableItem(buildDocumentSharePayload(doc));
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore nel download del file.',
      });
    } finally {
      setDownloadingKey(null);
    }
  }

  async function handleDownloadQuietanza(reminder: HomeReminderRecord, qMeta: QuietanzaAttachmentMeta) {
    if (qMeta.linkedDoc) {
      await handleDownloadDoc(qMeta.linkedDoc);
      return;
    }
    if (!qMeta.attachmentKey) return;
    setDownloadingKey(qMeta.attachmentKey);
    try {
      await downloadShareableItem({
        title: qMeta.fileName,
        subtitle: reminder.title,
        shareText: `${qMeta.fileName} — ${reminder.title}`,
        htmlDocument: '',
        fallbackFileName: qMeta.fileName,
        attachmentKey: qMeta.attachmentKey,
      });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore nel download del file.',
      });
    } finally {
      setDownloadingKey(null);
    }
  }

  function triggerUploadFor(entry: ResolvedEntry) {
    if (readOnly || !onUploadLinkedDocument) return;
    if (entry.isVirtual) {
      setNotice({ tone: 'info', text: 'Salva prima il promemoria con Modifica o Fatto, poi allega i file.' });
      return;
    }
    uploadTargetRef.current = entry;
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  }

  async function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    const target = uploadTargetRef.current;
    uploadTargetRef.current = null;
    if (!file || !target || !onUploadLinkedDocument || readOnly) return;
    setUploadingId(target.reminder.id);
    try {
      const baseName = file.name.replace(/\.[^/.]+$/, '').trim() || `Allegato ${target.reminder.title}`;
      await onUploadLinkedDocument(
        {
          title: baseName.slice(0, 120),
          category: resolveDocCategory(target.reminder.category),
          provider: target.reminder.bankName?.trim() || (target.reminder.category === 'casa_mutuo' ? 'Mutuo Casa' : 'Promemoria'),
          issueDate: todayIso,
          referenceCode: buildArticleDocumentRef(target.reminder.id, 'altro'),
          linkedReminderId: target.reminder.id,
          pinned: false,
          notes: `Allegato al promemoria (${target.reminder.title})`,
        },
        file
      );
      setOpenAttachmentsMap((prev) => ({ ...prev, [target.key]: true }));
      setNotice({ tone: 'ok', text: `Allegato "${file.name}" aggiunto a "${target.reminder.title}".` });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Errore durante il caricamento.',
      });
    } finally {
      setUploadingId(null);
    }
  }

  async function handleConfirmDocAction() {
    if (!pendingDocAction || readOnly) return;
    setDeletingDocBusy(true);
    try {
      if (pendingDocAction.mode === 'unlink' && onUnlinkLinkedDocument) {
        await onUnlinkLinkedDocument(pendingDocAction.reminder.id, pendingDocAction.doc.id);
        setNotice({ tone: 'info', text: 'Allegato scollegato dal promemoria (resta in Documenti).' });
      } else if (pendingDocAction.mode === 'delete' && onDeleteLinkedDocument) {
        await onDeleteLinkedDocument(pendingDocAction.doc.id);
        setNotice({ tone: 'info', text: 'Allegato eliminato.' });
      }
      setPendingDocAction(null);
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Operazione non riuscita.',
      });
    } finally {
      setDeletingDocBusy(false);
    }
  }

  async function handleConfirmRenameDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!renamingDoc || !onRenameLinkedDocument || readOnly) return;
    const nextTitle = renamingDoc.value.trim();
    if (!nextTitle) return;
    try {
      await onRenameLinkedDocument(renamingDoc.doc, nextTitle);
      setRenamingDoc(null);
      setNotice({ tone: 'ok', text: 'Nome documento aggiornato.' });
    } catch (err) {
      setNotice({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Impossibile rinominare il file.',
      });
    }
  }

  function resolveEntryVisual(entry: ResolvedEntry): {
    Icon: React.ComponentType<{ className?: string }>;
    iconBoxClass: string;
    cornerClass: string;
  } {
    const r = entry.reminder;
    const isRec = entry.kind === 'recurring';
    const titleLower = (r.title || '').toLowerCase();

    if (entry.slotKey === 'mutuo_casa' || r.category === 'casa_mutuo' || /\bmutuo\b/.test(titleLower)) {
      return {
        Icon: Home,
        iconBoxClass:
          'bg-gradient-to-br from-indigo-500/18 to-sky-400/10 dark:from-indigo-400/25 dark:to-sky-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-300/70 dark:border-indigo-400/35',
        cornerClass:
          'bg-indigo-50/90 dark:bg-indigo-500/18 text-indigo-800 dark:text-indigo-200 border-indigo-200/90 dark:border-indigo-400/30',
      };
    }
    if (isRec) {
      return {
        Icon: Repeat,
        iconBoxClass:
          'bg-gradient-to-br from-emerald-500/18 to-emerald-400/10 dark:from-emerald-400/25 dark:to-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-300/70 dark:border-emerald-400/35',
        cornerClass:
          'bg-emerald-50/90 dark:bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-400/30',
      };
    }
    return {
      Icon: AlarmClock,
      iconBoxClass:
        'bg-gradient-to-br from-sky-500/18 to-sky-400/10 dark:from-sky-400/25 dark:to-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-300/70 dark:border-sky-400/35',
      cornerClass:
        'bg-sky-50/90 dark:bg-sky-500/18 text-sky-800 dark:text-sky-200 border-sky-200/90 dark:border-sky-400/30',
    };
  }

  function renderEntryCard(entry: ResolvedEntry) {
    const r = entry.reminder;
    const isGrid = viewMode === 'grid';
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
    const doneBtnLabel = r.completed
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

    const { iconBoxClass, cornerClass } = resolveEntryVisual(entry);
    const leadMeta = resolveReminderLeadNotice(r);
    const hasEmailNotify = r.notifyEnabled !== false && Boolean(r.notifyEmail);
    const hasWhatsappNotify = r.notifyEnabled !== false && Boolean(r.notifyWhatsapp);
    const hasNotes = Boolean(r.notes && r.notes.trim());
    const leadBadgeToneClass =
      r.completed || !leadMeta.enabled
        ? 'bg-slate-100/90 dark:bg-spesa-subtle border-slate-200/90 dark:border-spesa-border text-slate-400 dark:text-stone-400'
        : iconBoxClass;
    const cornerLabel = r.completed
      ? 'Fatto'
      : isRec
        ? stepShort || 'Ciclo'
        : 'Singolo';

    const cardSurfaceClass = r.completed
      ? 'border-emerald-300/65 dark:border-emerald-500/30 bg-emerald-50/45 dark:bg-emerald-950/25 opacity-80'
      : isUrgent
        ? 'border-rose-300/90 dark:border-rose-500/45 bg-gradient-to-b from-rose-50/75 via-white to-white dark:from-rose-950/40 dark:via-spesa-card/95 dark:to-spesa-card/95'
        : isWarning
          ? 'border-amber-300/90 dark:border-amber-500/45 bg-gradient-to-b from-amber-50/75 via-white to-white dark:from-amber-950/35 dark:via-spesa-card/95 dark:to-spesa-card/95'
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
    const hasExpandedPanel = attachmentsOpen && totalAttachments > 0;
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
    const sparkAngles = [0, 60, 120, 180, 240, 300];
    const reopenAngles = [35, 145, 215, 325];

    const isFocused = highlightedReminderKey === entry.key;

    return (
      <article
        key={entry.key}
        data-reminder-key={entry.key}
        className={`relative flex flex-col rounded-2xl border overflow-hidden transition-all duration-200 shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.48),0_1px_3px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] ${cardSurfaceClass} ${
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
        {/* Signature Spesa-style corner ribbon tag (list mode only; grid renders inline top bar to save vertical space) */}
        {!isGrid && (
          <span
            className={`pointer-events-none absolute top-0 left-0 z-10 px-2.5 py-1 rounded-br-xl border-b border-r text-[10px] font-bold uppercase tracking-wider leading-none ${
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
        )}

        {isGrid ? (
          <div className="flex flex-col flex-1 px-2.5 pb-2.5 gap-1.5 min-w-0">
            {/* Compact top bar: fixed height so every card starts the title at the same Y */}
            <div className="-mx-2.5 h-[28px] flex items-start justify-between gap-1 pr-2">
              <span
                className={`pointer-events-none self-start px-2 py-1 rounded-br-xl border-b border-r text-[9px] font-bold uppercase tracking-wide leading-none whitespace-nowrap ${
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

              <div className="flex items-center gap-1 pt-1 shrink-0">
                <div
                  className={`h-[22px] min-w-[26px] px-1 rounded-md border inline-flex items-center justify-center shrink-0 font-mono tabular-nums text-[9.5px] font-bold tracking-tight leading-none ${leadBadgeToneClass}`}
                  title={leadMeta.title}
                  aria-label={leadMeta.title}
                >
                  {leadMeta.shortLabel}
                </div>
                <TactileButton
                  haptic="light"
                  onClick={() => openEditModal(entry)}
                  aria-label={`Modifica ${r.title}`}
                  title="Modifica"
                  className="w-6 h-6 rounded-lg border border-slate-200/80 dark:border-spesa-border bg-white/80 dark:bg-spesa-subtle/75 text-slate-500 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center active:scale-[0.88] transition-all duration-150 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                </TactileButton>
              </div>
            </div>

            {/* Standardized 2-line title slot for uniform visual rhythm across cards */}
            <div className="min-w-0 min-h-[32px] sm:min-h-[35px] flex items-start">
              <h3
                className={`text-[13px] sm:text-[14px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-[1.22] break-words ${
                  r.completed ? 'line-through opacity-75' : ''
                }`}
              >
                {r.title}
                {entry.isVirtual && (
                  <span className="ml-1 text-[10px] font-medium text-slate-400 dark:text-stone-500">
                    bozza
                  </span>
                )}
              </h3>
            </div>

            {/* Standardized rows: date + countdown (with optional vertical battery gauge on the right) and unified symbols dock */}
            <div className="flex flex-col gap-1 min-w-0">
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  {/* Row 1: Date */}
                  <div className="h-[18px] flex items-center min-w-0">
                    {showDueDate ? (
                      <span className="text-[10.5px] leading-tight font-mono tabular-nums font-medium text-slate-500 dark:text-stone-400 truncate">
                        {formatIsoToItCompactDate(showDueDate)}
                        {!isRec && r.dueTime ? ` · ${r.dueTime}` : ''}
                      </span>
                    ) : (
                      <span aria-hidden="true" />
                    )}
                  </div>

                  {/* Row 2: Countdown (never shares space with icons so Y height is identical on every card) */}
                  <div className="h-[20px] flex items-center min-w-0">
                    <span
                      className={`text-[11.5px] leading-[1.35] tabular-nums truncate ${
                        isUrgent
                          ? 'text-rose-600 dark:text-rose-400 font-bold'
                          : isWarning
                            ? 'text-amber-700 dark:text-amber-300 font-bold'
                            : 'text-slate-700 dark:text-stone-200 font-semibold'
                      }`}
                    >
                      {formatDueRelativeCompact(entry.lifecycle, r.completed)}
                    </span>
                  </div>
                </div>

                {/* Vertical battery gauge on the right, directly above Email/WhatsApp */}
                {isBattery && batteryCap !== null && (
                  <div
                    className="flex flex-col items-center justify-center shrink-0 gap-0.5 pr-0.5"
                    title={`Batteria ${batteryCap}%${batteryDate ? ` (${formatIsoToItCompactDate(batteryDate)})` : ''}`}
                    aria-label={`Capacità batteria ${batteryCap}%${batteryDate ? ` al ${formatIsoToItCompactDate(batteryDate)}` : ''}`}
                  >
                    <div className="flex flex-col items-center">
                      <span
                        className={`w-[8px] h-[2.5px] rounded-t-[2px] ${
                          batteryCap <= 40
                            ? 'bg-rose-400/80 dark:bg-rose-400/70'
                            : batteryCap <= 70
                              ? 'bg-amber-400/85 dark:bg-amber-400/70'
                              : 'bg-emerald-500/80 dark:bg-emerald-400/75'
                        }`}
                      />
                      <div
                        className={`relative w-[16px] h-[24px] rounded-[4px] border p-[1.5px] overflow-hidden bg-white/60 dark:bg-spesa-canvas/70 flex items-end ${
                          batteryCap <= 40
                            ? 'border-rose-400/75 dark:border-rose-500/55'
                            : batteryCap <= 70
                              ? 'border-amber-400/80 dark:border-amber-500/55'
                              : 'border-emerald-500/75 dark:border-emerald-500/55'
                        }`}
                      >
                        <div
                          className={`w-full rounded-[2px] transition-all duration-300 ${
                            batteryCap <= 40
                              ? 'bg-gradient-to-t from-rose-500 to-amber-500'
                              : batteryCap <= 70
                                ? 'bg-gradient-to-t from-amber-500 to-yellow-400'
                                : 'bg-gradient-to-t from-emerald-500 to-teal-400'
                          }`}
                          style={{ height: `${Math.max(8, Math.min(100, batteryCap))}%` }}
                        />
                      </div>
                    </div>
                    <span
                      className={`text-[9.5px] font-mono font-bold tabular-nums leading-none ${
                        batteryCap <= 40
                          ? 'text-rose-600 dark:text-rose-400'
                          : batteryCap <= 70
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {batteryCap}%
                    </span>
                  </div>
                )}
              </div>

              {/* Row 3: Dedicated symbols row (note, attachments, links, email, WhatsApp) */}
              <div className="min-h-[22px] pt-0.5 flex flex-wrap items-center justify-between gap-1 min-w-0">
                <div className="inline-flex items-center gap-1 min-w-0">
                  {hasNotes && (
                    <TactileButton
                      haptic="light"
                      onClick={() => openEditModal(entry, 'notes')}
                      aria-label={`Apri nota di ${r.title}`}
                      title={r.notes?.trim() || 'Nota presente'}
                      className="w-[18px] h-[18px] rounded-md bg-slate-100/95 dark:bg-spesa-subtle/85 border border-slate-200/85 dark:border-spesa-border text-slate-600 dark:text-stone-300 inline-flex items-center justify-center shrink-0 active:scale-[0.9] transition-transform cursor-pointer"
                    >
                      <StickyNote className="w-2.5 h-2.5 shrink-0" />
                    </TactileButton>
                  )}
                  {totalAttachments > 0 && (
                    <TactileButton
                      haptic="light"
                      onClick={() => openEditModal(entry, 'attachments')}
                      aria-label={`Apri ${totalAttachments} ${totalAttachments === 1 ? 'allegato' : 'allegati'} di ${r.title}`}
                      title={`${totalAttachments} ${totalAttachments === 1 ? 'allegato' : 'allegati'}`}
                      className="inline-flex items-center gap-0.5 h-[18px] px-1.5 rounded-md bg-slate-100/95 dark:bg-spesa-subtle/85 border border-slate-200/85 dark:border-spesa-border text-[9.5px] font-mono font-bold tabular-nums leading-none text-slate-600 dark:text-stone-300 shrink-0 active:scale-[0.9] transition-transform cursor-pointer"
                    >
                      <Paperclip className="w-2.5 h-2.5 shrink-0" />
                      <span>{totalAttachments}</span>
                    </TactileButton>
                  )}
                  {links.length > 0 && (
                    <TactileButton
                      haptic="light"
                      onClick={() => openEditModal(entry, 'links')}
                      aria-label={`Apri ${links.length} link di ${r.title}`}
                      title={`${links.length} link`}
                      className="inline-flex items-center gap-0.5 h-[18px] px-1.5 rounded-md bg-sky-50/95 dark:bg-sky-500/15 border border-sky-200/85 dark:border-sky-500/35 text-[9.5px] font-mono font-bold tabular-nums leading-none text-sky-700 dark:text-sky-300 shrink-0 active:scale-[0.9] transition-transform cursor-pointer"
                    >
                      <Link2 className="w-2.5 h-2.5 shrink-0" />
                      <span>{links.length}</span>
                    </TactileButton>
                  )}
                </div>

                {(hasEmailNotify || hasWhatsappNotify) && (
                  <TactileButton
                    haptic="light"
                    onClick={() => openEditModal(entry, 'notifications')}
                    aria-label={`Notifiche attive: ${[
                      hasEmailNotify ? 'Email' : '',
                      hasWhatsappNotify ? 'WhatsApp' : '',
                    ]
                      .filter(Boolean)
                      .join(' e ')} per ${r.title}`}
                    title={`Avvisi: ${[
                      hasEmailNotify ? 'Email' : '',
                      hasWhatsappNotify ? 'WhatsApp' : '',
                    ]
                      .filter(Boolean)
                      .join(' + ')}`}
                    className="inline-flex items-center gap-1 shrink-0 active:scale-[0.9] transition-transform cursor-pointer"
                  >
                    {hasEmailNotify && (
                      <span
                        className="w-[18px] h-[18px] rounded-md bg-sky-50/95 dark:bg-sky-500/15 border border-sky-200/85 dark:border-sky-500/35 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0"
                        title="Notifica Email attiva"
                      >
                        <Mail className="w-2.5 h-2.5" />
                      </span>
                    )}
                    {hasWhatsappNotify && (
                      <span
                        className="w-[18px] h-[18px] rounded-md bg-emerald-50/95 dark:bg-emerald-500/15 border border-emerald-200/85 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0"
                        title="Notifica WhatsApp attiva"
                      >
                        <MessageCircle className="w-2.5 h-2.5" />
                      </span>
                    )}
                  </TactileButton>
                )}
              </div>
            </div>

            {/* Bottom-pinned progress bar + action button so adjacent cards stay razor-aligned */}
            <div className="mt-auto pt-1 space-y-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <div className="h-1.5 flex-1 min-w-0 rounded-full bg-slate-200/85 dark:bg-spesa-subtle overflow-hidden shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${barGradient}`}
                    style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct))}%` }}
                  />
                </div>
                <span className={`font-mono tabular-nums text-[10.5px] font-bold shrink-0 min-w-[28px] text-right leading-none ${pctTextColor}`}>
                  {pct}%
                </span>
              </div>

              <div className="relative">
                {actionAnim && isCelebrateAnim && (
                  <span
                    key={`grid-ring-c-${actionAnim.seq}`}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-xl border-2 animate-valigia-pack-ring ${ringToneClass}`}
                  />
                )}
              {actionAnim && isReopenAnim && (
                <span
                  key={`grid-ring-r-${actionAnim.seq}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-xl border-2 border-amber-400 animate-valigia-unpack-ring"
                />
              )}
              <TactileButton
                key={actionAnim ? `grid-btn-${actionAnim.seq}` : 'grid-btn-static'}
                haptic="medium"
                disabled={busyId === entry.key}
                onClick={() => {
                  if (!readOnly) {
                    triggerActionAnim(
                      entry.key,
                      !r.completed && isRec ? 'renew' : r.completed ? 'reopen' : 'done'
                    );
                  }
                  if (!r.completed && isRec) void handleMarkRecurringDone(entry);
                  else void handleToggleOnce(entry);
                }}
                className={`relative z-10 w-full min-h-[34px] px-1.5 rounded-xl text-[11px] sm:text-[12px] font-bold tracking-tight whitespace-nowrap inline-flex items-center justify-center gap-1 active:scale-[0.92] transition-all duration-150 cursor-pointer disabled:opacity-50 ${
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
                        ? 'bg-gradient-to-br from-rose-600 to-rose-500 text-white shadow-[0_3px_10px_-2px_rgba(225,29,72,0.42)] hover:from-rose-700 hover:to-rose-600'
                        : isWarning
                          ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-[0_3px_10px_-2px_rgba(217,119,6,0.42)] hover:from-amber-600 hover:to-amber-700'
                          : 'bg-gradient-to-br from-emerald-600 to-emerald-500 text-white dark:from-emerald-500 dark:to-emerald-400 dark:text-stone-950 shadow-[0_3px_10px_-2px_rgba(16,185,129,0.38)] hover:brightness-105'
                      : 'bg-gradient-to-br from-sky-600 to-sky-500 text-white dark:from-sky-500 dark:to-sky-400 dark:text-stone-950 shadow-[0_3px_10px_-2px_rgba(14,165,233,0.38)] hover:brightness-105'
                }`}
              >
                <span className="relative inline-flex items-center justify-center shrink-0">
                  {actionAnim &&
                    isCelebrateAnim &&
                    sparkAngles.map((angle) => (
                      <span
                        key={`grid-sp-c-${actionAnim.seq}-${angle}`}
                        aria-hidden="true"
                        style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                        className={`pointer-events-none absolute left-1/2 top-1/2 -ml-[2px] -mt-[4px] w-[4px] h-[8px] rounded-full bg-gradient-to-t animate-valigia-spark-burst ${sparkToneClass}`}
                      />
                    ))}
                  {actionAnim &&
                    isReopenAnim &&
                    reopenAngles.map((angle) => (
                      <span
                        key={`grid-sp-r-${actionAnim.seq}-${angle}`}
                        aria-hidden="true"
                        style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                        className="pointer-events-none absolute left-1/2 top-1/2 -ml-[2.5px] -mt-[2.5px] w-[5px] h-[5px] rounded-full bg-amber-400 animate-valigia-spark-burst"
                      />
                    ))}
                  {r.completed ? (
                    <RotateCcw className="w-3 h-3 shrink-0" />
                  ) : isRec ? (
                    <RefreshCw
                      className={`w-3 h-3 shrink-0 stroke-[2.3] ${
                        busyId === entry.key ? 'animate-spin' : ''
                      }`}
                    />
                  ) : actionAnim?.dir === 'done' ? (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="w-3 h-3 shrink-0"
                    >
                      <path d="M20 6 9 17l-5-5" className="animate-valigia-check-draw" />
                    </svg>
                  ) : (
                    <Check className="w-3 h-3 shrink-0 stroke-[2.6]" />
                  )}
                </span>
                <span className="truncate">{doneBtnLabel}</span>
              </TactileButton>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-8 px-4 pb-3.5 sm:px-5 sm:pb-4 space-y-3">
            {/* Top row: Lead-days badge + Title & meta */}
            <div className="flex items-start gap-3">
              <div
                className={`w-11 h-11 rounded-xl border inline-flex flex-col items-center justify-center gap-0.5 shrink-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.55)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ${leadBadgeToneClass}`}
                title={leadMeta.title}
                aria-label={leadMeta.title}
              >
                <span
                  className={`font-mono tabular-nums font-bold tracking-tight leading-none ${
                    leadMeta.shortLabel.length >= 5 ? 'text-[10.5px]' : 'text-[13px]'
                  }`}
                >
                  {leadMeta.shortLabel}
                </span>
                <span className="text-[8.5px] font-semibold uppercase tracking-wide opacity-80 leading-none">
                  {leadMeta.subLabel}
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                  <h3
                    className={`text-[15.5px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-snug ${
                      r.completed ? 'line-through opacity-75' : ''
                    }`}
                  >
                    {r.title}
                  </h3>
                  {entry.isVirtual && (
                    <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                      bozza
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12.5px] text-slate-500 dark:text-stone-400 font-medium">
                  {showDueDate && (
                    <span className="font-mono tabular-nums text-slate-700 dark:text-stone-200">
                      {formatIsoToItDate(showDueDate)}
                    </span>
                  )}
                  {!isRec && r.dueTime && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{r.dueTime}</span>
                    </>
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

                {(isRec || hasEmailNotify || hasWhatsappNotify) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-slate-500 dark:text-stone-400">
                    {isRec && <span>{formatRepeatLabel(r)}</span>}
                    {hasEmailNotify && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-sky-50/95 dark:bg-sky-500/15 border border-sky-200/85 dark:border-sky-500/35 text-sky-700 dark:text-sky-300 text-[10.5px] font-semibold leading-none"
                        title="Notifica Email attiva"
                      >
                        <Mail className="w-3 h-3 shrink-0" />
                        <span>Email</span>
                      </span>
                    )}
                    {hasWhatsappNotify && (
                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-50/95 dark:bg-emerald-500/15 border border-emerald-200/85 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold leading-none"
                        title="Notifica WhatsApp attiva"
                      >
                        <MessageCircle className="w-3 h-3 shrink-0" />
                        <span>WhatsApp</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Battery readout (compact tactile gauge for Batteria auto) */}
            {isBattery && batteryCap !== null && (
              <div className="rounded-xl border border-amber-300/65 dark:border-amber-500/30 bg-amber-50/75 dark:bg-amber-950/30 px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[12.5px]">
                  <span className="font-semibold text-amber-900 dark:text-amber-200 inline-flex items-center gap-1.5">
                    <BatteryCharging className="w-4 h-4 shrink-0" />
                    Capacità batteria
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
                <div className="h-2 rounded-full bg-amber-200/70 dark:bg-amber-900/60 overflow-hidden">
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

            {/* Notes */}
            {r.notes && (
              <p className="text-[12.5px] text-slate-600 dark:text-stone-300 leading-relaxed whitespace-pre-line">
                {r.notes}
              </p>
            )}

            {/* Due-date progress bar (for both Ricorrenti and Una tantum) */}
            <div className="flex items-center gap-3">
              <div className="h-2 flex-1 rounded-full bg-slate-200/85 dark:bg-spesa-subtle overflow-hidden shadow-[inset_0_1px_2px_rgba(15,23,42,0.08)]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${barGradient}`}
                  style={{ width: `${Math.max(pct > 0 ? 3 : 0, Math.min(100, pct))}%` }}
                />
              </div>
              <span className={`font-mono tabular-nums text-[12.5px] font-bold w-10 text-right ${pctTextColor}`}>
                {pct}%
              </span>
            </div>

            {/* Attachments & Links row (e.g. Mutuo della casa 17 allegati + 3 link Spark) */}
            {(totalAttachments > 0 || links.length > 0 || (!entry.isVirtual && onUploadLinkedDocument && !readOnly && entry.slotKey === 'mutuo_casa')) && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {totalAttachments > 0 && (
                  <TactileButton
                    haptic="light"
                    onClick={() =>
                      setOpenAttachmentsMap((prev) => ({ ...prev, [entry.key]: !prev[entry.key] }))
                    }
                    className="min-h-[38px] px-3 rounded-xl border border-slate-200/95 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle/75 hover:bg-slate-100 dark:hover:bg-spesa-control text-[12.5px] font-bold text-slate-800 dark:text-stone-100 inline-flex items-center gap-1.5 active:scale-[0.92] transition-all duration-150 cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5 text-slate-500 dark:text-stone-300" />
                    <span className="tabular-nums">Allegati ({totalAttachments})</span>
                    {attachmentsOpen ? (
                      <ChevronUp className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400" />
                    )}
                  </TactileButton>
                )}

                {totalAttachments === 0 && !entry.isVirtual && onUploadLinkedDocument && !readOnly && entry.slotKey === 'mutuo_casa' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      triggerUploadFor(entry);
                    }}
                    className="min-h-[38px] px-3 rounded-xl border border-dashed border-slate-300 dark:border-spesa-border-focus bg-slate-50/70 dark:bg-spesa-subtle/40 text-[12.5px] font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 active:scale-[0.97] transition-all cursor-pointer"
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
                      className="min-h-[38px] px-3 rounded-xl border border-sky-200/90 dark:border-sky-500/35 bg-sky-50/85 dark:bg-sky-500/15 hover:bg-sky-100/90 dark:hover:bg-sky-500/25 text-[12.5px] font-semibold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1.5 active:scale-[0.97] transition-all"
                      title={link.url}
                    >
                      <Link2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[165px]">{display.title}</span>
                      <ExternalLink className="w-3 h-3 shrink-0 opacity-75" />
                    </a>
                  );
                })}
              </div>
            )}

            {/* Tactile bottom action bar */}
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/75 dark:border-spesa-border/80">
              <div className="relative flex-1 sm:flex-none flex">
                {actionAnim && isCelebrateAnim && (
                  <span
                    key={`list-ring-c-${actionAnim.seq}`}
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-xl border-2 animate-valigia-pack-ring ${ringToneClass}`}
                  />
                )}
                {actionAnim && isReopenAnim && (
                  <span
                    key={`list-ring-r-${actionAnim.seq}`}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border-2 border-amber-400 animate-valigia-unpack-ring"
                  />
                )}
                <TactileButton
                  key={actionAnim ? `list-btn-${actionAnim.seq}` : 'list-btn-static'}
                  haptic="medium"
                  disabled={busyId === entry.key}
                  onClick={() => {
                    if (!readOnly) {
                      triggerActionAnim(
                        entry.key,
                        !r.completed && isRec ? 'renew' : r.completed ? 'reopen' : 'done'
                      );
                    }
                    if (!r.completed && isRec) void handleMarkRecurringDone(entry);
                    else void handleToggleOnce(entry);
                  }}
                  className={`relative z-10 w-full sm:w-auto min-h-[42px] px-4 rounded-xl text-[13.5px] font-bold whitespace-nowrap inline-flex items-center justify-center gap-1.5 active:scale-[0.92] transition-all duration-150 cursor-pointer disabled:opacity-50 ${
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
                          ? 'bg-gradient-to-br from-rose-600 to-rose-500 text-white shadow-[0_3px_10px_-2px_rgba(225,29,72,0.45)] hover:from-rose-700 hover:to-rose-600'
                          : isWarning
                            ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white shadow-[0_3px_10px_-2px_rgba(217,119,6,0.45)] hover:from-amber-600 hover:to-amber-700'
                            : 'bg-gradient-to-br from-emerald-600 to-emerald-500 text-white dark:from-emerald-500 dark:to-emerald-400 dark:text-stone-950 shadow-[0_3px_10px_-2px_rgba(16,185,129,0.4)] hover:brightness-105'
                        : 'bg-gradient-to-br from-sky-600 to-sky-500 text-white dark:from-sky-500 dark:to-sky-400 dark:text-stone-950 shadow-[0_3px_10px_-2px_rgba(14,165,233,0.4)] hover:brightness-105'
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center shrink-0">
                    {actionAnim &&
                      isCelebrateAnim &&
                      sparkAngles.map((angle) => (
                        <span
                          key={`list-sp-c-${actionAnim.seq}-${angle}`}
                          aria-hidden="true"
                          style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                          className={`pointer-events-none absolute left-1/2 top-1/2 -ml-[2px] -mt-[4px] w-[4px] h-[8px] rounded-full bg-gradient-to-t animate-valigia-spark-burst ${sparkToneClass}`}
                        />
                      ))}
                    {actionAnim &&
                      isReopenAnim &&
                      reopenAngles.map((angle) => (
                        <span
                          key={`list-sp-r-${actionAnim.seq}-${angle}`}
                          aria-hidden="true"
                          style={{ '--spark-angle': `${angle}deg` } as React.CSSProperties}
                          className="pointer-events-none absolute left-1/2 top-1/2 -ml-[2.5px] -mt-[2.5px] w-[5px] h-[5px] rounded-full bg-amber-400 animate-valigia-spark-burst"
                        />
                      ))}
                    {r.completed ? (
                      <RotateCcw className="w-4 h-4 shrink-0" />
                    ) : isRec ? (
                      <RefreshCw
                        className={`w-4 h-4 shrink-0 stroke-[2.3] ${
                          busyId === entry.key ? 'animate-spin' : ''
                        }`}
                      />
                    ) : actionAnim?.dir === 'done' ? (
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-4 h-4 shrink-0"
                      >
                        <path d="M20 6 9 17l-5-5" className="animate-valigia-check-draw" />
                      </svg>
                    ) : (
                      <Check className="w-4 h-4 shrink-0 stroke-[2.5]" />
                    )}
                  </span>
                  <span>{doneBtnLabel}</span>
                </TactileButton>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <TactileButton
                  haptic="light"
                  onClick={() => openEditModal(entry)}
                  aria-label={`Modifica ${r.title}`}
                  title="Modifica"
                  className="w-[42px] h-[42px] rounded-xl border border-slate-200/95 dark:border-spesa-border-strong bg-slate-50/90 dark:bg-spesa-subtle/70 text-slate-600 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center active:scale-[0.90] transition-all duration-150 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </TactileButton>

                {!entry.isVirtual && (
                  <TactileButton
                    haptic="light"
                    onClick={() => setPendingDelete(entry)}
                    aria-label={`Elimina ${r.title}`}
                    title="Elimina"
                    className="w-[42px] h-[42px] rounded-xl border border-rose-200/75 dark:border-rose-500/30 bg-rose-50/75 dark:bg-rose-500/12 text-rose-600 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 inline-flex items-center justify-center active:scale-[0.90] transition-all duration-150 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </TactileButton>
                )}
              </div>
            </div>

            {hasExpandedPanel && (
              <div className="pt-3 border-t border-slate-200/75 dark:border-spesa-border/80">
                <ReminderAttachmentsPanel
                  reminderId={r.id}
                  qMeta={entry.qMeta}
                  linkedDocs={entry.linkedDocs}
                  readOnly={readOnly}
                  isUploadingAny={uploadingId === r.id}
                  deletingLinkedDoc={deletingDocBusy}
                  downloadingAttachmentKey={downloadingKey}
                  layout="responsive"
                  onPreviewQuietanza={() => {
                    if (entry.qMeta) handlePreviewQuietanza(r, entry.qMeta);
                  }}
                  onDownloadQuietanza={() => {
                    if (entry.qMeta) void handleDownloadQuietanza(r, entry.qMeta);
                  }}
                  onPreviewLinkedDoc={(doc) => handlePreviewDoc(r, doc)}
                  onDownloadLinkedDoc={(doc) => void handleDownloadDoc(doc)}
                  onUnlinkLinkedDoc={
                    onUnlinkLinkedDocument
                      ? (doc) => setPendingDocAction({ mode: 'unlink', reminder: r, doc })
                      : undefined
                  }
                  onDeleteLinkedDoc={
                    onDeleteLinkedDocument
                      ? (doc) => setPendingDocAction({ mode: 'delete', reminder: r, doc })
                      : undefined
                  }
                  onToggleLinkedDocPinned={
                    onToggleLinkedDocumentPinned
                      ? (doc) => void onToggleLinkedDocumentPinned(doc)
                      : undefined
                  }
                  onRenameLinkedDoc={
                    onRenameLinkedDocument
                      ? (doc) =>
                          setRenamingDoc({
                            doc,
                            value: resolveDocumentDisplayFileName(doc.title, doc.fileName, ''),
                          })
                      : undefined
                  }
                  onAddAttachment={
                    onUploadLinkedDocument && !readOnly && !entry.isVirtual
                      ? () => triggerUploadFor(entry)
                      : undefined
                  }
                />
              </div>
            )}
          </div>
        )}
      </article>
    );
  }

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        onChange={handleFileSelected}
      />

      <RemindersDesktopView
        recurringEntries={recurringEntries}
        onceEntries={onceEntries}
        otherEntries={otherEntries}
        visibleRecurring={visibleRecurring}
        visibleOnce={visibleOnce}
        visibleOthers={visibleOthers}
        filterMode={filterMode}
        onChangeFilterMode={setFilterMode}
        sortMode={sortMode}
        onChangeSortMode={setSortMode}
        viewMode={viewMode}
        onChangeViewMode={(next) => void handleChangeViewMode(next)}
        savingViewMode={savingViewMode}
        onlyUrgent={onlyUrgent}
        onToggleOnlyUrgent={() => setOnlyUrgent((v) => !v)}
        hideCompleted={hideCompleted}
        onToggleHideCompleted={() => setHideCompleted((v) => !v)}
        onlyWithAttachments={onlyWithAttachments}
        onToggleOnlyWithAttachments={() => setOnlyWithAttachments((v) => !v)}
        showRecurring={showRecurring}
        onToggleShowRecurring={() => setShowRecurring((v) => !v)}
        showOnce={showOnce}
        onToggleShowOnce={() => setShowOnce((v) => !v)}
        showOtherSaved={showOtherSaved}
        onToggleShowOtherSaved={() => setShowOtherSaved((v) => !v)}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        hasActiveFilters={activeSettingsFilterCount > 0 || searchQuery.trim() !== ''}
        onResetFilters={resetAllFilters}
        readOnly={readOnly}
        busyId={busyId}
        uploadingId={uploadingId}
        deletingDocBusy={deletingDocBusy}
        downloadingKey={downloadingKey}
        openAttachmentsMap={openAttachmentsMap}
        onToggleAttachments={(key) =>
          setOpenAttachmentsMap((prev) => ({ ...prev, [key]: !prev[key] }))
        }
        notice={notice}
        onDismissNotice={() => setNotice(null)}
        notifyEmail={notifyConfig.defaultEmail}
        notifyWhatsapp={notifyConfig.whatsappPhone}
        onOpenNotificationsModal={() => setSettingsOpen(true)}
        onOpenCreate={(kind, initialTitle) => openCreateModal(kind, initialTitle)}
        onQuickAddSingle={(rawTitle) => void handleQuickAddFromSearch(rawTitle)}
        addingFromSearch={addingFromSearch}
        quickAddDueDateLabel={formatIsoToItCompactDate(computeNextIso(todayIso, 0, 0, 1))}
        onOpenEdit={openEditModal}
        onRequestDelete={setPendingDelete}
        onRenewRecurring={(entry) => void handleMarkRecurringDone(entry)}
        onToggleOnce={(entry) => void handleToggleOnce(entry)}
        actionAnimMap={actionAnimMap}
        onTriggerActionAnim={triggerActionAnim}
        highlightedReminderKey={highlightedReminderKey}
        onTriggerUpload={triggerUploadFor}
        canUploadLinkedDocument={Boolean(onUploadLinkedDocument)}
        onPreviewQuietanza={handlePreviewQuietanza}
        onDownloadQuietanza={(rem, qMeta) => void handleDownloadQuietanza(rem, qMeta)}
        onPreviewDoc={handlePreviewDoc}
        onDownloadDoc={(doc) => void handleDownloadDoc(doc)}
        onUnlinkDoc={
          onUnlinkLinkedDocument
            ? (rem, doc) => setPendingDocAction({ mode: 'unlink', reminder: rem, doc })
            : undefined
        }
        onDeleteDoc={
          onDeleteLinkedDocument
            ? (rem, doc) => setPendingDocAction({ mode: 'delete', reminder: rem, doc })
            : undefined
        }
        onToggleDocPinned={
          onToggleLinkedDocumentPinned
            ? (doc) => void onToggleLinkedDocumentPinned(doc)
            : undefined
        }
        onRenameDoc={
          onRenameLinkedDocument
            ? (doc, value) => setRenamingDoc({ doc, value })
            : undefined
        }
        onOpenCar={onOpenCar}
        onOpenDocuments={onOpenDocuments}
        resolveEntryVisual={resolveEntryVisual}
        formatRepeatLabel={formatRepeatLabel}
        formatDueRelative={formatDueRelative}
        isEntryUrgentOrSoon={isEntryUrgentOrSoon}
      />

      <div className="md:hidden w-full max-w-3xl mx-auto px-3.5 pt-3 pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-4">

      {/* Spesa-inspired 1-row crisp header: Title + Impostazioni */}
      <header className="flex items-center justify-between gap-2 min-h-[44px]">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none">
            Promemoria
          </h1>
          {readOnly && (
            <p className="text-[11.5px] font-medium text-amber-700 dark:text-amber-300 mt-1">
              Sola lettura · accedi per modificare
            </p>
          )}
        </div>

        <TactileButton
          haptic="light"
          onClick={() => setSettingsOpen(true)}
          aria-label="Impostazioni Promemoria"
          className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] active:scale-[0.90] transition-all duration-150 cursor-pointer"
        >
          <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
          {activeSettingsFilterCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none">
              {activeSettingsFilterCount}
            </span>
          )}
        </TactileButton>
      </header>

      {/* Feedback notice */}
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
            onClick={() => setNotice(null)}
            className="text-current opacity-65 hover:opacity-100 cursor-pointer shrink-0"
            aria-label="Chiudi avviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Active filter quick reset strip (only visible when filters/sort are active) */}
      {(activeSettingsFilterCount > 0 || searchQuery.trim() !== '') && (
        <div className="flex items-center justify-between gap-2 px-1 text-[12px]">
          <span className="text-slate-500 dark:text-stone-400 font-medium truncate">
            Filtri attivi ·{' '}
            <span className="font-mono tabular-nums text-slate-700 dark:text-stone-200">
              {visibleRecurring.length + visibleOnce.length}
            </span>{' '}
            visibili
          </span>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              resetAllFilters();
            }}
            className="text-amber-700 dark:text-amber-300 font-bold hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            Azzera filtri
          </button>
        </div>
      )}

      {/* Quick-add card in mobile list view when search has zero matches */}
      {!searchOpen &&
        searchQuery.trim() !== '' &&
        visibleRecurring.length === 0 &&
        visibleOnce.length === 0 &&
        visibleOthers.length === 0 && (() => {
          const quickTitle = formatQuickReminderTitle(searchQuery);
          const tomorrowCompact = formatIsoToItCompactDate(computeNextIso(todayIso, 0, 0, 1));
          return (
            <div className="rounded-2xl border-[1.5px] border-dashed border-sky-500/75 dark:border-sky-400/60 bg-sky-50/75 dark:bg-sky-950/30 p-3 flex items-center gap-2">
              <button
                type="button"
                disabled={readOnly || addingFromSearch}
                onClick={() => {
                  triggerHaptic('medium');
                  void handleQuickAddFromSearch(searchQuery);
                }}
                className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50 active:scale-[0.985] transition-transform"
              >
                <span className="w-9 h-9 rounded-xl border border-sky-200/90 dark:border-sky-500/35 bg-white dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 inline-flex items-center justify-center shrink-0">
                  {addingFromSearch ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 stroke-[2.5]" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100 truncate">
                    {quickTitle}
                  </div>
                  <div className="text-[11.5px] text-slate-600 dark:text-stone-400 truncate">
                    Singolo · domani {tomorrowCompact} · 09:00
                  </div>
                </div>
                <span className="text-[12.5px] font-bold text-sky-700 dark:text-sky-300 shrink-0 inline-flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Aggiungi</span>
                </span>
              </button>
              <button
                type="button"
                disabled={readOnly || addingFromSearch}
                onClick={() => {
                  triggerHaptic('light');
                  openCreateModal('once', quickTitle);
                }}
                aria-label="Modifica prima di aggiungere"
                title="Modifica prima di aggiungere"
                className="w-9 h-9 rounded-xl border border-sky-200/90 dark:border-sky-500/35 bg-white/90 dark:bg-spesa-card text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

      {/* Section: Singoli */}
      {filterMode !== 'recurring' && (
        <section className="space-y-2.5 pt-1">
          <button
            type="button"
            aria-expanded={showOnce}
            onClick={() => {
              triggerHaptic('light');
              setShowOnce((prev) => !prev);
            }}
            className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-sky-200/75 dark:border-sky-500/20 hover:opacity-80 transition-opacity active:opacity-65 cursor-pointer"
          >
            <span className="text-[12.5px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300 tabular-nums">
              Singoli ({visibleOnce.length})
            </span>
            <span className="flex items-center gap-2 shrink-0">
              <span className="text-[11.5px] font-medium text-slate-500 dark:text-stone-400">
                Una sola volta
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
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3.5 items-stretch'
                    : 'grid grid-cols-1 gap-3'
                }
              >
                {visibleOnce.map((entry) => renderEntryCard(entry))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessun promemoria singolo trovato.
              </div>
            ))}
        </section>
      )}

      {/* Section: Ricorrenti */}
      {filterMode !== 'once' && (
        <section className="space-y-2.5 pt-1">
          <button
            type="button"
            aria-expanded={showRecurring}
            onClick={() => {
              triggerHaptic('light');
              setShowRecurring((prev) => !prev);
            }}
            className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-emerald-200/75 dark:border-emerald-500/20 hover:opacity-80 transition-opacity active:opacity-65 cursor-pointer"
          >
            <span className="text-[12.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 tabular-nums">
              Ricorrenti ({visibleRecurring.length})
            </span>
            <span className="flex items-center gap-2 shrink-0">
              <span className="text-[11.5px] font-medium text-slate-500 dark:text-stone-400">
                Si ripetono ogni X tempo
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
              <div
                className={
                  viewMode === 'grid'
                    ? 'grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3.5 items-stretch'
                    : 'grid grid-cols-1 gap-3'
                }
              >
                {visibleRecurring.map((entry) => renderEntryCard(entry))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessun promemoria ricorrente trovato.
              </div>
            ))}
        </section>
      )}

      {/* Collapsed archive for any other real Firestore records so zero user data is lost */}
      {visibleOthers.length > 0 && (
        <section className="pt-2">
          <button
            type="button"
            aria-expanded={showOtherSaved}
            onClick={() => {
              triggerHaptic('light');
              setShowOtherSaved((prev) => !prev);
            }}
            className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-slate-200/90 dark:border-spesa-border text-[12.5px] font-bold uppercase tracking-wide text-slate-600 dark:text-stone-300 hover:opacity-80 transition-opacity active:opacity-65 cursor-pointer"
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
            <div
              className={`mt-3 ${
                viewMode === 'grid'
                  ? 'grid grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3.5 items-stretch'
                  : 'grid grid-cols-1 gap-3'
              }`}
            >
              {visibleOthers.map((entry) => renderEntryCard(entry))}
            </div>
          )}
        </section>
      )}

      {/* Create / Edit Modal */}
      {editor &&
        createPortal(
          (() => {
            const isOnceEditor = editor.kind === 'once';
            const fieldFocusClass = isOnceEditor
              ? 'focus:outline-none focus:border-sky-500 dark:focus:border-sky-400 focus:ring-2 focus:ring-sky-400/40'
              : 'focus:outline-none focus:border-emerald-500 dark:focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40';
            return (
              <SwipeableSheet
                onDismiss={() => setEditor(null)}
                disabled={savingEditor}
                mobileBreakpoint="sm"
                asForm
                onSubmit={handleSaveEditor}
                ariaLabel={editor.mode === 'create' ? 'Nuovo promemoria' : 'Modifica promemoria'}
                backdropClassName="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
                sheetClassName="w-full sm:max-w-lg max-h-[92vh] flex flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong shadow-2xl animate-sheet-slide-up"
              >
                <div
                  data-sheet-drag-handle="true"
                  className="px-5 sm:px-6 pt-3 pb-3 shrink-0 border-b border-slate-100 dark:border-spesa-border/80 touch-none select-none"
                >
                  <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-spesa-border-focus mx-auto sm:hidden mb-2.5" />
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[18px] font-bold text-slate-900 dark:text-stone-100">
                      {editor.mode === 'create' ? 'Nuovo promemoria' : 'Modifica promemoria'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setEditor(null)}
                      className="w-10 h-10 rounded-xl inline-flex items-center justify-center text-slate-500 dark:text-stone-300 bg-slate-100 dark:bg-spesa-subtle hover:bg-slate-200 dark:hover:bg-spesa-control cursor-pointer active:scale-95 transition-all"
                      aria-label="Chiudi"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 sm:px-6 py-4 space-y-4">
                {/* 2-way typology switch (Singolo first/default, Ricorrente second) */}
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'once', label: 'Singolo', desc: 'Una sola volta', activeClass: 'border-sky-500 dark:border-sky-400 bg-sky-50/90 dark:bg-sky-500/18 text-sky-900 dark:text-sky-100' },
                      { id: 'recurring', label: 'Ricorrente', desc: 'Ogni X tempo', activeClass: 'border-emerald-500 dark:border-emerald-400 bg-emerald-50/90 dark:bg-emerald-500/18 text-emerald-900 dark:text-emerald-100' },
                    ] as const
                  ).map((opt) => {
                    const active = editor.kind === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          const tomorrowIso = computeNextIso(todayIso, 0, 0, 1);
                          const threeMonthsIso = computeNextIso(todayIso, 0, 3, 0);
                          setEditor((prev) => {
                            if (!prev || prev.kind === opt.id) return prev;
                            let nextDueDate = prev.dueDate;
                            if (prev.mode === 'create') {
                              if (opt.id === 'once' && prev.dueDate === threeMonthsIso) {
                                nextDueDate = tomorrowIso;
                              } else if (opt.id === 'recurring' && prev.dueDate === tomorrowIso) {
                                nextDueDate = threeMonthsIso;
                              }
                            }
                            return {
                              ...prev,
                              kind: opt.id,
                              dueDate: nextDueDate,
                              dueTime: prev.dueTime || '09:00',
                            };
                          });
                        }}
                        className={`p-3 rounded-2xl border-2 text-left transition-all cursor-pointer active:scale-[0.97] ${
                          active
                            ? opt.activeClass
                            : 'border-slate-200 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-subtle/50 text-slate-600 dark:text-stone-400'
                        }`}
                      >
                        <div className="text-[13.5px] font-bold">{opt.label}</div>
                        <div className="text-[11.5px] opacity-80">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Title */}
                <label className="block min-w-0 space-y-1.5">
                  <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                    Titolo
                  </span>
                  <input
                    type="text"
                    required
                    value={editor.title}
                    onChange={(e) => setEditor((prev) => (prev ? { ...prev, title: e.target.value } : null))}
                    placeholder={editor.kind === 'recurring' ? 'Es. Cambia filtro brocca' : 'Es. Incarta regali'}
                    className={`block w-full min-w-0 max-w-full box-border h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[16px] sm:text-[14.5px] text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                  />
                </label>

                {/* Due date + time for once */}
                <div
                  className={`grid gap-3 ${
                    editor.kind === 'once'
                      ? 'grid-cols-1 min-[360px]:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]'
                      : 'grid-cols-1'
                  }`}
                >
                  <label className="block min-w-0 overflow-hidden space-y-1.5">
                    <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                      {editor.kind === 'recurring' ? 'Prossima scadenza' : 'Data'}
                    </span>
                    <input
                      type="date"
                      required
                      value={editor.dueDate}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, dueDate: e.target.value } : null))
                      }
                      className={`block w-full min-w-0 max-w-full box-border appearance-none h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[15px] sm:text-[14px] tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                    />
                  </label>

                  {editor.kind === 'once' && (
                    <label className="block min-w-0 overflow-hidden space-y-1.5">
                      <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                        Ora
                      </span>
                      <input
                        type="time"
                        value={editor.dueTime}
                        onChange={(e) =>
                          setEditor((prev) => (prev ? { ...prev, dueTime: e.target.value } : null))
                        }
                        className={`block w-full min-w-0 max-w-full box-border appearance-none h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[15px] sm:text-[14px] tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                      />
                    </label>
                  )}
                </div>

                {/* Interval for recurring */}
                {editor.kind === 'recurring' && (
                  <div className="space-y-2">
                    <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                      Ripeti ogni
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-semibold text-slate-500 dark:text-stone-400">Anni</span>
                        <input
                          type="number"
                          min={0}
                          max={30}
                          value={editor.durationYears}
                          onChange={(e) =>
                            setEditor((prev) =>
                              prev ? { ...prev, durationYears: Number(e.target.value) || 0 } : null
                            )
                          }
                          className={`w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[14px] font-mono tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-semibold text-slate-500 dark:text-stone-400">Mesi</span>
                        <input
                          type="number"
                          min={0}
                          max={120}
                          value={editor.durationMonths}
                          onChange={(e) =>
                            setEditor((prev) =>
                              prev ? { ...prev, durationMonths: Number(e.target.value) || 0 } : null
                            )
                          }
                          className={`w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[14px] font-mono tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                        />
                      </label>
                      <label className="block space-y-1">
                        <span className="text-[11.5px] font-semibold text-slate-500 dark:text-stone-400">Giorni</span>
                        <input
                          type="number"
                          min={0}
                          max={365}
                          value={editor.durationDays}
                          onChange={(e) =>
                            setEditor((prev) =>
                              prev ? { ...prev, durationDays: Number(e.target.value) || 0 } : null
                            )
                          }
                          className={`w-full min-h-[42px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[14px] font-mono tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                        />
                      </label>
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {REPEAT_PRESETS.map((p) => (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            setEditor((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    durationYears: p.years,
                                    durationMonths: p.months,
                                    durationDays: p.days,
                                  }
                                : null
                            );
                          }}
                          className="min-h-[34px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-[12px] font-semibold text-slate-700 dark:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-control active:scale-95 transition-all cursor-pointer"
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Battery capacity (shown when relevant or already present) */}
                {(editor.capacityPct !== '' || /\bbatteria\b/i.test(editor.title)) && (
                  <div className="grid grid-cols-1 min-[360px]:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-3">
                    <label className="block min-w-0 space-y-1.5">
                      <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200 whitespace-nowrap truncate">
                        Capacità (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={editor.capacityPct}
                        onChange={(e) =>
                          setEditor((prev) => (prev ? { ...prev, capacityPct: e.target.value } : null))
                        }
                        placeholder="Es. 36"
                        className={`block w-full min-w-0 max-w-full box-border h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[15px] sm:text-[14px] tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                      />
                    </label>
                    <label className="block min-w-0 overflow-hidden space-y-1.5">
                      <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200 whitespace-nowrap truncate">
                        Data misurazione
                      </span>
                      <input
                        type="date"
                        value={editor.capacityCheckedDate}
                        onChange={(e) =>
                          setEditor((prev) =>
                            prev ? { ...prev, capacityCheckedDate: e.target.value } : null
                          )
                        }
                        className={`block w-full min-w-0 max-w-full box-border appearance-none h-[44px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[15px] sm:text-[14px] tabular-nums text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                      />
                    </label>
                  </div>
                )}

                {/* Notes */}
                <label
                  ref={editorNotesRef}
                  className={`scroll-mt-4 block space-y-1 rounded-2xl transition-all duration-300 ${
                    editorHighlightedSection === 'notes'
                      ? 'p-2 -mx-2 ring-2 ring-brand-500/80 dark:ring-brand-400/80 bg-brand-50/55 dark:bg-brand-500/12'
                      : ''
                  }`}
                >
                  <span className="text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                    Note
                  </span>
                  <textarea
                    rows={5}
                    value={editor.notes}
                    onChange={(e) => setEditor((prev) => (prev ? { ...prev, notes: e.target.value } : null))}
                    placeholder="Informazioni aggiuntive..."
                    className={`w-full min-h-[120px] resize-y px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[13.5px] leading-relaxed text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                  />
                </label>

                {/* Notification channels per reminder */}
                <div
                  ref={editorNotificationsRef}
                  className={`scroll-mt-4 space-y-1.5 rounded-2xl transition-all duration-300 ${
                    editorHighlightedSection === 'notifications'
                      ? 'p-2 -mx-2 ring-2 ring-brand-500/80 dark:ring-brand-400/80 bg-brand-50/55 dark:bg-brand-500/12'
                      : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                      Avvisami su
                    </span>
                    <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                      {editor.notifyEmail && editor.notifyWhatsapp
                        ? 'Email + WhatsApp'
                        : editor.notifyEmail
                          ? 'Solo Email'
                          : editor.notifyWhatsapp
                            ? 'Solo WhatsApp'
                            : 'Disattivati'}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={editor.notifyEmail}
                      onClick={() => {
                        triggerHaptic('selection');
                        setEditor((prev) =>
                          prev ? { ...prev, notifyEmail: !prev.notifyEmail } : null
                        );
                      }}
                      className={`h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                        editor.notifyEmail
                          ? 'border-sky-500 dark:border-sky-400 bg-sky-50 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200'
                          : 'border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      <Mail className="w-4 h-4 shrink-0" />
                      <span>Email</span>
                      {editor.notifyEmail && <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.6]" />}
                    </button>

                    <button
                      type="button"
                      aria-pressed={editor.notifyWhatsapp}
                      onClick={() => {
                        triggerHaptic('selection');
                        setEditor((prev) =>
                          prev ? { ...prev, notifyWhatsapp: !prev.notifyWhatsapp } : null
                        );
                      }}
                      className={`h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer ${
                        editor.notifyWhatsapp
                          ? 'border-emerald-500 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                          : 'border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>WhatsApp</span>
                      {editor.notifyWhatsapp && (
                        <Check className="w-3.5 h-3.5 shrink-0 stroke-[2.6]" />
                      )}
                    </button>
                  </div>
                  {!editor.notifyEmail && !editor.notifyWhatsapp ? (
                    <p className="text-[11.5px] text-slate-500 dark:text-stone-400 px-0.5">
                      Nessun avviso automatico inviato per questo promemoria.
                    </p>
                  ) : (
                    <div className="pt-1.5 space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-semibold text-slate-600 dark:text-stone-300">
                          Anticipo avviso (giorni prima)
                        </span>
                        <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                          Poi ogni giorno finché non completi
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="number"
                          min={1}
                          max={365}
                          inputMode="numeric"
                          value={editor.leadDays}
                          onChange={(e) =>
                            setEditor((prev) =>
                              prev ? { ...prev, leadDays: e.target.value } : null
                            )
                          }
                          aria-label="Giorni prima della scadenza"
                          className={`w-[72px] h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[14px] font-mono font-bold tabular-nums text-center text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                        />
                        {([1, 3, 7, 14, 30] as const).map((days) => {
                          const active = Number(editor.leadDays) === days;
                          return (
                            <button
                              key={days}
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setEditor((prev) =>
                                  prev ? { ...prev, leadDays: String(days) } : null
                                );
                              }}
                              className={`h-[38px] px-2.5 rounded-xl border text-[12px] font-bold tabular-nums transition-all active:scale-[0.96] cursor-pointer ${
                                active
                                  ? isOnceEditor
                                    ? 'border-sky-500 dark:border-sky-400 bg-sky-50 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200'
                                    : 'border-emerald-500 dark:border-emerald-400 bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                                  : 'border-slate-200 dark:border-spesa-border bg-slate-50/60 dark:bg-spesa-canvas/60 text-slate-600 dark:text-stone-300'
                              }`}
                            >
                              {days}g
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Links */}
                <div
                  ref={editorLinksRef}
                  className={`scroll-mt-4 space-y-2 rounded-2xl transition-all duration-300 ${
                    editorHighlightedSection === 'links'
                      ? 'p-2 -mx-2 ring-2 ring-brand-500/80 dark:ring-brand-400/80 bg-brand-50/55 dark:bg-brand-500/12'
                      : ''
                  }`}
                >
                  <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                    Link ({editor.links.length})
                  </span>
                  {editor.links.map((l, idx) => {
                    const display = formatReminderLinkDisplay(l);
                    return (
                      <div
                        key={`${l.url}-${idx}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border border-sky-200/85 dark:border-sky-500/30 bg-sky-50/65 dark:bg-sky-500/10 text-[12.5px]"
                      >
                        <a
                          href={l.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={l.url}
                          className="min-w-0 flex-1 flex items-center gap-2.5 text-left group"
                        >
                          <span className="w-8 h-8 rounded-lg bg-sky-100/90 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0">
                            <Link2 className="w-3.5 h-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block font-semibold text-sky-900 dark:text-sky-100 group-hover:underline truncate">
                              {l.label || display.title}
                            </span>
                            <span className="block text-[11px] text-sky-700/75 dark:text-sky-300/75 truncate">
                              {l.url}
                            </span>
                          </span>
                          <ExternalLink className="w-3.5 h-3.5 text-sky-600/75 dark:text-sky-300/75 shrink-0" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setEditor((prev) =>
                              prev ? { ...prev, links: prev.links.filter((_, i) => i !== idx) } : null
                            )
                          }
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer shrink-0 transition-colors"
                          aria-label="Rimuovi link"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] gap-2">
                    <input
                      type="text"
                      value={editor.newLinkLabel}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, newLinkLabel: e.target.value } : null))
                      }
                      placeholder="Etichetta (opz.)"
                      className={`min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[13px] text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                    />
                    <input
                      type="url"
                      value={editor.newLinkUrl}
                      onChange={(e) =>
                        setEditor((prev) => (prev ? { ...prev, newLinkUrl: e.target.value } : null))
                      }
                      placeholder="https://..."
                      className={`min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[13px] text-slate-900 dark:text-stone-100 transition-colors ${fieldFocusClass}`}
                    />
                    <button
                      type="button"
                      onClick={handleAddEditorLink}
                      className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-[13px] font-bold text-slate-800 dark:text-stone-100 hover:bg-slate-200 dark:hover:bg-spesa-control active:scale-95 transition-all cursor-pointer"
                    >
                      Aggiungi
                    </button>
                  </div>
                </div>

                {/* Allegati (live inside Edit modal) */}
                {editor.mode === 'edit' && (() => {
                  const liveEntry = !editor.isVirtual && editor.targetId
                    ? [...recurringEntries, ...onceEntries, ...otherEntries].find(
                        (x) => !x.isVirtual && x.reminder.id === editor.targetId
                      )
                    : undefined;
                  if (!liveEntry) {
                    return (
                      <div
                        ref={editorAttachmentsRef}
                        className={`scroll-mt-4 space-y-1.5 rounded-2xl transition-all duration-300 ${
                          editorHighlightedSection === 'attachments'
                            ? 'p-2 -mx-2 ring-2 ring-brand-500/80 dark:ring-brand-400/80 bg-brand-50/55 dark:bg-brand-500/12'
                            : ''
                        }`}
                      >
                        <span className="block text-[12.5px] font-bold text-slate-700 dark:text-stone-200">
                          Allegati
                        </span>
                        <div className="rounded-xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas/50 px-3 py-2.5 text-[12px] text-slate-500 dark:text-stone-400">
                          Salva prima il promemoria per allegare file o documenti.
                        </div>
                      </div>
                    );
                  }
                  const liveTotal = liveEntry.linkedDocs.length + (liveEntry.qMeta ? 1 : 0);
                  const liveReminder = liveEntry.reminder;
                  return (
                    <div
                      ref={editorAttachmentsRef}
                      className={`scroll-mt-4 space-y-2 rounded-2xl transition-all duration-300 ${
                        editorHighlightedSection === 'attachments'
                          ? 'p-2 -mx-2 ring-2 ring-brand-500/80 dark:ring-brand-400/80 bg-brand-50/55 dark:bg-brand-500/12'
                          : ''
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-bold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5">
                          <Paperclip className="w-3.5 h-3.5 text-slate-500 dark:text-stone-400" />
                          <span>Allegati ({liveTotal})</span>
                        </span>
                        {onUploadLinkedDocument && !readOnly && (
                          <button
                            type="button"
                            disabled={uploadingId === liveReminder.id}
                            onClick={() => {
                              triggerHaptic('light');
                              triggerUploadFor(liveEntry);
                            }}
                            className="min-h-[34px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle hover:bg-slate-100 dark:hover:bg-spesa-control text-[12px] font-bold text-slate-700 dark:text-stone-100 inline-flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            <span>{uploadingId === liveReminder.id ? 'Caricamento...' : 'Allega file'}</span>
                          </button>
                        )}
                      </div>
                      <ReminderAttachmentsPanel
                        reminderId={liveReminder.id}
                        qMeta={liveEntry.qMeta}
                        linkedDocs={liveEntry.linkedDocs}
                        readOnly={readOnly}
                        isUploadingAny={uploadingId === liveReminder.id}
                        deletingLinkedDoc={deletingDocBusy}
                        downloadingAttachmentKey={downloadingKey}
                        layout="responsive"
                        onPreviewQuietanza={() => {
                          if (liveEntry.qMeta) handlePreviewQuietanza(liveReminder, liveEntry.qMeta);
                        }}
                        onDownloadQuietanza={() => {
                          if (liveEntry.qMeta) void handleDownloadQuietanza(liveReminder, liveEntry.qMeta);
                        }}
                        onPreviewLinkedDoc={(doc) => handlePreviewDoc(liveReminder, doc)}
                        onDownloadLinkedDoc={(doc) => void handleDownloadDoc(doc)}
                        onUnlinkLinkedDoc={
                          onUnlinkLinkedDocument
                            ? (doc) => setPendingDocAction({ mode: 'unlink', reminder: liveReminder, doc })
                            : undefined
                        }
                        onDeleteLinkedDoc={
                          onDeleteLinkedDocument
                            ? (doc) => setPendingDocAction({ mode: 'delete', reminder: liveReminder, doc })
                            : undefined
                        }
                        onToggleLinkedDocPinned={
                          onToggleLinkedDocumentPinned
                            ? (doc) => void onToggleLinkedDocumentPinned(doc)
                            : undefined
                        }
                        onRenameLinkedDoc={
                          onRenameLinkedDocument
                            ? (doc) =>
                                setRenamingDoc({
                                  doc,
                                  value: resolveDocumentDisplayFileName(doc.title, doc.fileName, ''),
                                })
                            : undefined
                        }
                        onAddAttachment={
                          onUploadLinkedDocument && !readOnly
                            ? () => triggerUploadFor(liveEntry)
                            : undefined
                        }
                      />
                    </div>
                  );
                })()}

                </div>

                <div className="shrink-0 px-5 sm:px-6 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] sm:pb-4 flex items-center justify-between gap-2 border-t border-slate-100 dark:border-spesa-border/80 bg-white dark:bg-spesa-card">
                  <div>
                    {editor.mode === 'edit' && !editor.isVirtual && editor.original && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          const orig = editor.original!;
                          const targetEntry = [
                            ...recurringEntries,
                            ...onceEntries,
                            ...otherEntries,
                          ].find((x) => !x.isVirtual && x.reminder.id === orig.id);
                          setEditor(null);
                          if (targetEntry) setPendingDelete(targetEntry);
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-rose-200/80 dark:border-rose-500/35 bg-rose-50/75 dark:bg-rose-500/12 text-rose-600 dark:text-rose-300 text-[13px] font-bold inline-flex items-center gap-1.5 hover:bg-rose-100 dark:hover:bg-rose-500/20 active:scale-[0.97] transition-all cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>Elimina</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditor(null)}
                      className="min-h-[44px] px-4 rounded-xl text-[13.5px] font-bold text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-spesa-subtle hover:bg-slate-200 dark:hover:bg-spesa-control active:scale-[0.97] transition-all cursor-pointer"
                    >
                      Annulla
                    </button>
                    <button
                      type="submit"
                      disabled={savingEditor}
                      className={`min-h-[44px] px-5 rounded-xl text-white dark:text-stone-950 text-[13.5px] font-bold active:scale-[0.97] transition-all cursor-pointer disabled:opacity-50 ${
                        isOnceEditor
                          ? 'bg-gradient-to-br from-sky-600 to-sky-500 dark:from-sky-500 dark:to-sky-400 shadow-[0_3px_10px_-2px_rgba(14,165,233,0.45)]'
                          : 'bg-gradient-to-br from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400 shadow-[0_3px_10px_-2px_rgba(16,185,129,0.45)]'
                      }`}
                    >
                      {savingEditor ? 'Salvataggio...' : 'Salva'}
                    </button>
                  </div>
                </div>
              </SwipeableSheet>
            );
          })(),
          document.body
        )}

      {/* Delete Reminder Confirm Modal */}
      {pendingDelete &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong p-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-stone-100">
                Eliminare "{pendingDelete.reminder.title}"?
              </h3>
              <p className="text-[13.5px] text-slate-500 dark:text-stone-400">
                Il promemoria verrà rimosso. Eventuali documenti collegati restano salvati in Documenti.
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDelete(null)}
                  className="min-h-[42px] px-4 rounded-xl text-[13.5px] font-bold text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-spesa-subtle hover:bg-slate-200 dark:hover:bg-spesa-control active:scale-95 transition-all cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  disabled={busyId === pendingDelete.key}
                  onClick={() => void handleConfirmDelete()}
                  className="min-h-[42px] px-4 rounded-xl bg-gradient-to-br from-rose-600 to-rose-500 text-white text-[13.5px] font-bold active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  Elimina
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Unlink / Delete Document Confirm Modal */}
      {pendingDocAction &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
            <div
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong p-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-stone-100">
                {pendingDocAction.mode === 'unlink' ? 'Scollegare allegato?' : 'Eliminare allegato?'}
              </h3>
              <p className="text-[13.5px] text-slate-500 dark:text-stone-400">
                {pendingDocAction.mode === 'unlink'
                  ? 'Il file resta salvato nella sezione Documenti.'
                  : 'Il documento verrà eliminato definitivamente.'}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setPendingDocAction(null)}
                  className="min-h-[42px] px-4 rounded-xl text-[13.5px] font-bold text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-spesa-subtle hover:bg-slate-200 dark:hover:bg-spesa-control active:scale-95 transition-all cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="button"
                  disabled={deletingDocBusy}
                  onClick={() => void handleConfirmDocAction()}
                  className={`min-h-[42px] px-4 rounded-xl text-white text-[13.5px] font-bold active:scale-95 transition-all cursor-pointer disabled:opacity-50 ${
                    pendingDocAction.mode === 'delete'
                      ? 'bg-gradient-to-br from-rose-600 to-rose-500'
                      : 'bg-gradient-to-br from-emerald-600 to-emerald-500 dark:text-stone-950'
                  }`}
                >
                  {pendingDocAction.mode === 'unlink' ? 'Scollega' : 'Elimina'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Rename Document Modal */}
      {renamingDoc &&
        createPortal(
          <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 backdrop-blur-[2px] p-4">
            <form
              onSubmit={handleConfirmRenameDoc}
              role="dialog"
              aria-modal="true"
              className="w-full max-w-sm rounded-3xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong p-5 space-y-4 shadow-2xl"
            >
              <h3 className="text-[16px] font-bold text-slate-900 dark:text-stone-100">
                Rinomina documento
              </h3>
              <input
                type="text"
                required
                value={renamingDoc.value}
                onChange={(e) =>
                  setRenamingDoc((prev) => (prev ? { ...prev, value: e.target.value } : null))
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/60 dark:bg-spesa-canvas text-[14px] text-slate-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-emerald-400/50"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenamingDoc(null)}
                  className="min-h-[42px] px-4 rounded-xl text-[13.5px] font-bold text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-spesa-subtle hover:bg-slate-200 dark:hover:bg-spesa-control active:scale-95 transition-all cursor-pointer"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400 text-white dark:text-stone-950 text-[13.5px] font-bold active:scale-95 transition-all cursor-pointer"
                >
                  Salva
                </button>
              </div>
            </form>
          </div>,
          document.body
        )}

      <DocumentPreviewModal target={previewTarget} onClose={() => setPreviewTarget(null)} />

      {/* Spesa-style Liquid Glass Floating Bottom Bar (Search + Nuovo) lifted above keyboard via visualViewport */}
      {typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={searchPortalRef}
            data-reminders-search-portal="true"
            className={`group/portal fixed md:hidden left-0 right-0 flex flex-col justify-end pointer-events-none ${
              searchOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-40'
            }`}
            style={!searchOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
          >
            {searchOpen && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Chiudi ricerca"
                onTouchMove={(e) => e.preventDefault()}
                onClick={(e) => {
                  e.stopPropagation();
                  closeMobileSearch();
                }}
                className="pointer-events-auto absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default bg-stone-950/25 dark:bg-black/50 backdrop-blur-[2px]"
              />
            )}

            <div
              className={`relative z-10 w-full max-w-lg mx-auto px-3.5 flex flex-col justify-end ${
                searchOpen
                  ? 'pointer-events-auto pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:pb-2 max-h-[min(420px,78%)]'
                  : 'pb-[max(0.85rem,env(safe-area-inset-bottom))]'
              }`}
            >
              {/* Live matching results card directly above keyboard while typing */}
              {searchOpen && searchQuery.trim() !== '' && (() => {
                const liveMatches = [...visibleRecurring, ...visibleOnce, ...visibleOthers];
                return (
                  <div className="mb-2.5 flex-1 min-h-0 flex flex-col overflow-hidden rounded-3xl bg-white/92 dark:bg-spesa-card/92 backdrop-blur-2xl backdrop-saturate-[185%] border border-white/95 dark:border-white/[0.18] ring-1 ring-slate-900/[0.06] dark:ring-black/35 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.24)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.82)]">
                    <div className="px-4 py-2 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
                      <span className="text-[11.5px] font-bold uppercase tracking-wide text-slate-500 dark:text-stone-400 tabular-nums">
                        Risultati ({liveMatches.length})
                      </span>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          searchActionPressedRef.current = true;
                        }}
                        onTouchStart={() => {
                          searchActionPressedRef.current = true;
                        }}
                        onClick={() => {
                          searchActionPressedRef.current = false;
                          closeMobileSearch();
                        }}
                        className="text-[12px] font-semibold text-sky-700 dark:text-sky-300 cursor-pointer"
                      >
                        Vedi lista
                      </button>
                    </div>
                    <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-spesa-border/80">
                      {liveMatches.length > 0 ? (
                        liveMatches.map((entry) => {
                          const vis = resolveEntryVisual(entry);
                          const isDone = Boolean(entry.reminder.completed);
                          const leadMeta = resolveReminderLeadNotice(entry.reminder);
                          return (
                            <button
                              key={`sr-${entry.key}`}
                              type="button"
                              onMouseDown={(e) => {
                                e.preventDefault();
                                searchActionPressedRef.current = true;
                              }}
                              onTouchStart={() => {
                                searchActionPressedRef.current = true;
                              }}
                              onClick={() => {
                                triggerHaptic('light');
                                searchActionPressedRef.current = false;
                                closeMobileSearch();
                                openEditModal(entry);
                              }}
                              className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 dark:hover:bg-spesa-subtle/60 active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                            >
                              <span
                                title={leadMeta.title}
                                aria-label={leadMeta.title}
                                className={`w-9 h-9 rounded-xl border inline-flex flex-col items-center justify-center gap-0.5 shrink-0 ${
                                  isDone || !leadMeta.enabled
                                    ? 'bg-slate-100/90 dark:bg-spesa-subtle border-slate-200/90 dark:border-spesa-border text-slate-400 dark:text-stone-400'
                                    : vis.iconBoxClass
                                }`}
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
                              </span>
                              <div className="min-w-0 flex-1">
                                <div
                                  className={`text-[13.5px] font-bold truncate ${
                                    isDone
                                      ? 'line-through text-slate-400 dark:text-stone-500'
                                      : 'text-slate-900 dark:text-stone-100'
                                  }`}
                                >
                                  {entry.reminder.title}
                                </div>
                                <div className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate">
                                  {isDone
                                    ? 'Completato'
                                    : entry.kind === 'recurring'
                                      ? 'Ricorrente'
                                      : 'Singolo'}{' '}
                                  · {formatIsoToItCompactDate(entry.lifecycle.dueDateIso)}
                                  {!isDone && ` · ${formatDueRelativeCompact(entry.lifecycle, false)}`}
                                </div>
                              </div>
                            </button>
                          );
                        })
                      ) : (() => {
                        const quickTitle = formatQuickReminderTitle(searchQuery);
                        const tomorrowCompact = formatIsoToItCompactDate(computeNextIso(todayIso, 0, 0, 1));
                        return (
                          <div className="p-3 space-y-2.5">
                            <div className="flex items-center gap-2 rounded-2xl border-[1.5px] border-dashed border-sky-500/75 dark:border-sky-400/65 bg-sky-50/80 dark:bg-sky-950/35 px-3 py-2.5">
                              <button
                                type="button"
                                disabled={readOnly || addingFromSearch}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  searchActionPressedRef.current = true;
                                }}
                                onTouchStart={() => {
                                  searchActionPressedRef.current = true;
                                }}
                                onClick={() => {
                                  triggerHaptic('medium');
                                  searchActionPressedRef.current = false;
                                  void handleQuickAddFromSearch(searchQuery);
                                }}
                                className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer disabled:opacity-50 active:scale-[0.985] transition-transform"
                              >
                                <span className="w-9 h-9 rounded-xl border border-sky-200/90 dark:border-sky-500/35 bg-white dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 inline-flex items-center justify-center shrink-0">
                                  {addingFromSearch ? (
                                    <RefreshCw className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <Plus className="w-4 h-4 stroke-[2.5]" />
                                  )}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="text-[14.5px] font-bold text-slate-900 dark:text-stone-100 leading-snug truncate">
                                    {quickTitle}
                                  </div>
                                  <div className="text-[11.5px] text-slate-600 dark:text-stone-400 leading-snug truncate">
                                    Singolo · domani {tomorrowCompact} · 09:00
                                  </div>
                                </div>
                                <span className="text-[12.5px] font-bold shrink-0 text-sky-700 dark:text-sky-300 inline-flex items-center gap-1">
                                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                                  <span>Aggiungi</span>
                                </span>
                              </button>
                              <button
                                type="button"
                                disabled={readOnly || addingFromSearch}
                                onMouseDown={(e) => {
                                  e.preventDefault();
                                  searchActionPressedRef.current = true;
                                }}
                                onTouchStart={() => {
                                  searchActionPressedRef.current = true;
                                }}
                                onClick={() => {
                                  triggerHaptic('light');
                                  searchActionPressedRef.current = false;
                                  closeMobileSearch();
                                  openCreateModal('once', quickTitle);
                                }}
                                aria-label="Modifica data e dettagli"
                                title="Modifica data e dettagli"
                                className="w-9 h-9 rounded-xl border border-sky-200/90 dark:border-sky-500/35 bg-white/90 dark:bg-spesa-card text-sky-700 dark:text-sky-300 inline-flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-45"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="text-center text-[12px] text-slate-500 dark:text-stone-400 pb-0.5">
                              Nessun promemoria trovato per &ldquo;{searchQuery.trim()}&rdquo;.
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                );
              })()}

              <div className="pointer-events-auto w-full rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/92 via-white/82 to-white/76 dark:from-spesa-strong/82 dark:via-spesa-subtle/76 dark:to-spesa-card/88 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] pl-2 pr-1.5 py-1.5 flex items-center gap-2">
                <span
                  className="w-9 h-9 rounded-full shrink-0 inline-flex items-center justify-center border bg-sky-500/14 dark:bg-sky-400/20 border-sky-500/25 dark:border-sky-300/25 text-sky-700 dark:text-sky-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                  aria-hidden="true"
                >
                  <Search className="w-[16px] h-[16px]" strokeWidth={2.3} />
                </span>

                <input
                  ref={searchInputRef}
                  type="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onFocus={() => {
                    if (searchBlurCloseTimerRef.current !== null) {
                      window.clearTimeout(searchBlurCloseTimerRef.current);
                      searchBlurCloseTimerRef.current = null;
                    }
                    setSearchOpen(true);
                  }}
                  onBlur={() => {
                    if (searchActionPressedRef.current) return;
                    searchBlurCloseTimerRef.current = window.setTimeout(() => {
                      if (document.activeElement !== searchInputRef.current && !searchActionPressedRef.current) {
                        closeMobileSearch();
                      }
                    }, 180);
                  }}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (!searchOpen) setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      closeMobileSearch();
                    }
                  }}
                  placeholder="Cerca promemoria..."
                  aria-label="Cerca promemoria"
                  className="flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-[16px] sm:text-[14.5px] font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-500/80 dark:placeholder:text-stone-400/90 py-1"
                />

                {searchQuery && (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      searchActionPressedRef.current = true;
                    }}
                    onTouchStart={() => {
                      searchActionPressedRef.current = true;
                    }}
                    onClick={() => {
                      triggerHaptic('light');
                      setSearchQuery('');
                      searchActionPressedRef.current = false;
                      searchInputRef.current?.focus({ preventScroll: true });
                    }}
                    aria-label="Svuota ricerca"
                    className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-stone-300 hover:bg-slate-900/10 dark:hover:bg-white/15 shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  disabled={readOnly}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    searchActionPressedRef.current = true;
                  }}
                  onTouchStart={() => {
                    searchActionPressedRef.current = true;
                  }}
                  onClick={() => {
                    triggerHaptic('light');
                    searchActionPressedRef.current = false;
                    const draftTitle =
                      searchQuery.trim() !== '' &&
                      visibleRecurring.length === 0 &&
                      visibleOnce.length === 0 &&
                      visibleOthers.length === 0
                        ? formatQuickReminderTitle(searchQuery)
                        : '';
                    if (searchOpen) closeMobileSearch();
                    openCreateModal(
                      draftTitle ? 'once' : filterMode === 'recurring' ? 'recurring' : 'once',
                      draftTitle
                    );
                  }}
                  aria-label="Nuovo promemoria"
                  className="min-h-[38px] px-3.5 rounded-full bg-gradient-to-br from-sky-600 to-sky-500 dark:from-sky-500 dark:to-sky-400 text-white dark:text-stone-950 text-[13px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 shadow-[0_4px_12px_-2px_rgba(14,165,233,0.48)] active:scale-[0.95] transition-all cursor-pointer disabled:opacity-45"
                >
                  <Plus className="w-4 h-4 stroke-[2.6]" />
                  <span>Nuovo</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Spesa-style Impostazioni Sheet */}
      {settingsOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <SwipeableSheet
            onDismiss={() => setSettingsOpen(false)}
            mobileBreakpoint="md"
            backdropClassName="fixed inset-0 z-[75] bg-stone-950/50 backdrop-blur-[2px] flex items-end md:items-center justify-center md:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full max-w-lg rounded-t-3xl md:rounded-3xl bg-white dark:bg-spesa-card border-t md:border border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] md:pb-4 shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
            ariaLabel="Impostazioni Promemoria"
          >
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0 md:hidden" />
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                  Impostazioni Promemoria
                </h3>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {activeSettingsFilterCount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      resetAllFilters();
                    }}
                    className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer"
                  >
                    Azzera
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  Chiudi
                </button>
              </div>
            </div>

            <div className="overflow-y-auto overscroll-contain py-3 space-y-5">
              {/* Sezione 0: Visualizzazione */}
              <div className="space-y-1.5">
                <div className="px-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                    Visualizzazione
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                    {savingViewMode
                      ? 'Salvataggio...'
                      : readOnly
                        ? 'Solo su questo dispositivo'
                        : 'Salvata nelle impostazioni'}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      { id: 'grid', label: 'Griglia', Icon: LayoutGrid },
                      { id: 'list', label: 'Elenco', Icon: List },
                    ] as const
                  ).map((opt) => {
                    const active = viewMode === opt.id;
                    const ModeIcon = opt.Icon;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={savingViewMode}
                        onClick={() => {
                          triggerHaptic('selection');
                          void handleChangeViewMode(opt.id);
                        }}
                        className={`min-h-[42px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.97] cursor-pointer disabled:opacity-70 ${
                          active
                            ? 'bg-emerald-50/95 dark:bg-emerald-500/18 border-emerald-400/85 dark:border-emerald-400/50 text-emerald-800 dark:text-emerald-200'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200/80 dark:border-spesa-border text-slate-600 dark:text-stone-300'
                        }`}
                      >
                        <ModeIcon className="w-4 h-4 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Sezione 1: Ordinamento */}
              <div className="space-y-1.5">
                <div className="px-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  Ordinamento
                </div>
                <SettingsSortList
                  value={
                    sortMode === 'pct_desc' || sortMode === 'pct_asc'
                      ? 'pct'
                      : sortMode === 'title_asc' || sortMode === 'title_desc'
                        ? 'title'
                        : 'due'
                  }
                  direction={
                    sortMode === 'due_desc' || sortMode === 'pct_desc' || sortMode === 'title_desc'
                      ? 'desc'
                      : 'asc'
                  }
                  options={[
                    {
                      key: 'due',
                      label: 'Scadenza',
                      defaultDir: 'asc',
                      ascLabel: 'Più vicina',
                      descLabel: 'Più lontana',
                    },
                    {
                      key: 'pct',
                      label: 'Urgenza (%)',
                      defaultDir: 'desc',
                      ascLabel: 'Crescente',
                      descLabel: 'Decrescente',
                    },
                    {
                      key: 'title',
                      label: 'Nome',
                      defaultDir: 'asc',
                      ascLabel: 'A → Z',
                      descLabel: 'Z → A',
                    },
                  ]}
                  accent="sky"
                  onSelect={(key, dir) => {
                    if (key === 'pct') {
                      setSortMode(dir === 'asc' ? 'pct_asc' : 'pct_desc');
                    } else if (key === 'title') {
                      setSortMode(dir === 'desc' ? 'title_desc' : 'title_asc');
                    } else {
                      setSortMode(dir === 'desc' ? 'due_desc' : 'due_asc');
                    }
                  }}
                />
              </div>

              {/* Sezione 3: Filtri rapidi */}
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  Filtri rapidi
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                  {[
                    {
                      label: 'Solo in arrivo o scaduti',
                      desc: 'Avanzamento almeno 70% o scadenza oggi',
                      checked: onlyUrgent,
                      onToggle: () => setOnlyUrgent((v) => !v),
                    },
                    {
                      label: 'Nascondi completati',
                      desc: 'Mostra solo le sveglie ancora attive',
                      checked: hideCompleted,
                      onToggle: () => setHideCompleted((v) => !v),
                    },
                    {
                      label: 'Solo con allegati o link',
                      desc: 'Filtra schede come il mutuo della casa',
                      checked: onlyWithAttachments,
                      onToggle: () => setOnlyWithAttachments((v) => !v),
                    },
                    ...(otherEntries.length > 0
                      ? [
                          {
                            label: `Mostra completati (${otherEntries.length})`,
                            desc: 'Espande i promemoria completati',
                            checked: showOtherSaved,
                            onToggle: () => setShowOtherSaved((v) => !v),
                          },
                        ]
                      : []),
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        item.onToggle();
                      }}
                      className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100">
                          {item.label}
                        </div>
                        <div className="text-[11.5px] text-slate-500 dark:text-stone-400">
                          {item.desc}
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                          item.checked
                            ? 'bg-emerald-600 dark:bg-emerald-500 justify-end'
                            : 'bg-slate-300 dark:bg-spesa-strong justify-start'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Sezione 4: Notifiche */}
              <div className="space-y-1.5">
                <div className="px-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  <Bell className="w-3.5 h-3.5" />
                  Notifiche promemoria
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3.5 space-y-3">
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-slate-700 dark:text-stone-200">
                      Email predefinita
                    </span>
                    <input
                      type="email"
                      value={draftEmail}
                      disabled={readOnly}
                      onChange={(e) => setDraftEmail(e.target.value)}
                      placeholder="nome@email.com"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-[13.5px] text-slate-900 dark:text-stone-100 disabled:opacity-60"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-[12px] font-semibold text-slate-700 dark:text-stone-200">
                      Numero WhatsApp
                    </span>
                    <input
                      type="tel"
                      value={draftWhatsapp}
                      disabled={readOnly}
                      onChange={(e) => setDraftWhatsapp(e.target.value)}
                      placeholder="+39 ..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-[13.5px] font-mono tabular-nums text-slate-900 dark:text-stone-100 disabled:opacity-60"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      triggerHaptic('selection');
                      setDraftAutoDigest((v) => !v);
                    }}
                    className="w-full flex items-center justify-between gap-3 py-1 text-left cursor-pointer disabled:opacity-60"
                  >
                    <span className="text-[13px] font-medium text-slate-700 dark:text-stone-200">
                      Riepilogo automatico all&apos;apertura
                    </span>
                    <span
                      aria-hidden="true"
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                        draftAutoDigest
                          ? 'bg-emerald-600 dark:bg-emerald-500 justify-end'
                          : 'bg-slate-300 dark:bg-spesa-strong justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={readOnly || savingNotify}
                    onClick={() => void handleSaveNotifications()}
                    className="w-full min-h-[42px] rounded-xl bg-gradient-to-br from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400 text-white dark:text-stone-950 text-[13px] font-bold active:scale-[0.98] transition-all cursor-pointer disabled:opacity-45"
                  >
                    {savingNotify ? 'Salvataggio...' : 'Salva notifiche'}
                  </button>
                </div>
              </div>

              {/* Sezione 5: Collegamenti rapidi */}
              {(onOpenCar || onOpenDocuments) && (
                <div className="space-y-1.5">
                  <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                    Collegamenti rapidi
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {onOpenCar && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSettingsOpen(false);
                          onOpenCar();
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-200/90 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas/65 text-[13px] font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center justify-center gap-1.5 active:scale-[0.97] cursor-pointer"
                      >
                        <Car className="w-4 h-4 text-orange-600 dark:text-orange-400" />
                        <span>Auto</span>
                      </button>
                    )}
                    {onOpenDocuments && (
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSettingsOpen(false);
                          onOpenDocuments();
                        }}
                        className="min-h-[44px] px-3 rounded-xl border border-slate-200/90 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas/65 text-[13px] font-semibold text-slate-800 dark:text-stone-100 inline-flex items-center justify-center gap-1.5 active:scale-[0.97] cursor-pointer"
                      >
                        <FolderOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span>Documenti</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </SwipeableSheet>,
          document.body
        )}
      </div>
    </>
  );
}
