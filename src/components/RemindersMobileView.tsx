import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Bell,
  BellOff,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Euro,
  ExternalLink,
  FastForward,
  FileText,
  Gauge,
  History,
  Landmark,
  Layers,
  LayoutGrid,
  Link2,
  List,
  ListFilter,
  Loader2,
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
  ShieldAlert,
  Sparkles,
  Tag,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  CarProfile,
  HomeDocumentRecord,
  HomeReminderRecord,
  ReminderCategory,
  ReminderNotificationConfig,
} from '../types/home';
import {
  addDaysToIso,
  addMonthsToIso,
  computeLocalTargetMs,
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
  normalizeTimeHHMM,
  REMINDER_CATEGORY_META,
  REMINDER_PRESET_GROUPS,
  ReminderPresetGroup,
  ReminderTemplatePreset,
} from '../utils/remindersStore';
import {
  inferSmartCarCategoryForQuickReminder,
  isCarRelatedReminder,
} from '../utils/crossModuleSync';
import { triggerHaptic } from '../utils/haptics';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { resolveDocumentDisplayFileName } from '../utils/vaultCrypto';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { ReminderAttachmentsPanel } from './ReminderAttachmentsPanel';
import {
  BatteryCellVisual,
  EnrichedReminderEntry,
  getBatteryCapacityMeta,
  resolveReminderQuietanza,
} from './RemindersView';
import { SwipeableSheet } from './SwipeableSheet';

export type ReminderFilterTab =
  | 'all'
  | ReminderCategory
  | 'in_scadenza'
  | 'preferiti'
  | 'rapidi'
  | 'completati';

export type ReminderMobileSortKey = 'urgency' | 'due_date' | 'progress' | 'title';
export type ReminderSortDir = 'asc' | 'desc';

export interface ReminderMobileSortState {
  key: ReminderMobileSortKey;
  dir: ReminderSortDir;
}

export interface ReminderUndoToast {
  id: string;
  label: string;
  previous: HomeReminderRecord;
}

type MobileRemindersLayoutMode = 'list' | 'grid';

export const REMINDER_SORT_OPTIONS: Array<{
  key: ReminderMobileSortKey;
  shortLabel: string;
  label: string;
  defaultDir: ReminderSortDir;
  ascLabel: string;
  descLabel: string;
}> = [
  {
    key: 'urgency',
    shortLabel: 'Urgenza',
    label: 'Priorità e urgenza',
    defaultDir: 'asc',
    ascLabel: 'Urgenti prima',
    descLabel: 'Meno urgenti',
  },
  {
    key: 'due_date',
    shortLabel: 'Scadenza',
    label: 'Data scadenza',
    defaultDir: 'asc',
    ascLabel: 'Più vicina',
    descLabel: 'Più lontana',
  },
  {
    key: 'progress',
    shortLabel: 'Vita %',
    label: 'Avanzamento %',
    defaultDir: 'desc',
    ascLabel: 'Meno usato',
    descLabel: 'Più vicino al 100%',
  },
  {
    key: 'title',
    shortLabel: 'Nome',
    label: 'Ordine alfabetico',
    defaultDir: 'asc',
    ascLabel: 'A → Z',
    descLabel: 'Z → A',
  },
];

function toLocalIsoDate(dt: Date): string {
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Custom inline vector art per reminder type matching GroceryProductArt / HomeSectionArt
const ReminderCategoryArt = React.memo(function ReminderCategoryArt({
  reminder,
  isUrgent,
  className = 'w-11 h-11',
}: {
  reminder: HomeReminderRecord;
  isUrgent?: boolean;
  className?: string;
}) {
  const isBattery = /\bbatteria\b/i.test(reminder.title);
  const isInsurance = isCarInsuranceReminder(reminder);

  const renderArt = () => {
    if (isBattery) {
      return (
        <>
          <rect x="16" y="7" width="8" height="3.2" rx="1.2" fill="#475569" />
          <rect x="12" y="10" width="16" height="22.5" rx="3.8" fill="#dcfce7" stroke="#15803d" strokeWidth="1.3" />
          <rect x="14.5" y="16.5" width="11" height="13.5" rx="2" fill="#22c55e" />
          <path d="M21 12.8 L17.5 18.8 H20.4 L19.2 23.2 L23 17.2 H20.1 Z" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.8" strokeLinejoin="round" />
        </>
      );
    }

    if (reminder.isQuick) {
      return (
        <>
          <circle cx="20" cy="20" r="12.5" fill={isUrgent ? '#ffe4e6' : '#e0f2fe'} stroke={isUrgent ? '#e11d48' : '#0284c7'} strokeWidth="1.3" />
          <path
            d="M21.5 10.5 L14 21.5 H19.8 L18.2 29.8 L26 18.2 H20.2 Z"
            fill={isUrgent ? '#f43f5e' : '#0ea5e9'}
            stroke={isUrgent ? '#be123c' : '#0369a1'}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </>
      );
    }

    if (isInsurance) {
      return (
        <>
          <path
            d="M20 8 L30 12.2 V20.5 C30 26.8 25.5 30.8 20 33 C14.5 30.8 10 26.8 10 20.5 V12.2 Z"
            fill="#d1fae5"
            stroke="#047857"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          <path
            d="M15.8 20.4 L18.8 23.4 L24.8 16.8"
            fill="none"
            stroke="#059669"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    }

    switch (reminder.category) {
      case 'auto_manutenzione':
        return (
          <>
            <path d="M12.5 19 L15.5 13.5 H24.5 L27.5 19 Z" fill="#bae6fd" stroke="#0369a1" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="8.5" y="18.5" width="23" height="8.5" rx="3.4" fill="#0ea5e9" stroke="#0369a1" strokeWidth="1.2" />
            <rect x="16.5" y="21" width="7" height="2.4" rx="1" fill="#e0f2fe" />
            <circle cx="13.8" cy="27.5" r="3.2" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
            <circle cx="26.2" cy="27.5" r="3.2" fill="#1e293b" stroke="#cbd5e1" strokeWidth="1.2" />
          </>
        );

      case 'auto_pagamento':
        return (
          <>
            <rect x="8.5" y="11" width="23" height="18" rx="4" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <rect x="8.5" y="15" width="23" height="4" fill="#f59e0b" />
            <circle cx="25" cy="23.5" r="3" fill="#10b981" stroke="#047857" strokeWidth="1" />
            <path d="M12.5 23.5 H19" stroke="#b45309" strokeWidth="2" strokeLinecap="round" />
          </>
        );

      case 'reso_garanzia':
        return (
          <>
            <rect x="10" y="12.5" width="20" height="18.5" rx="3.5" fill="#fed7aa" stroke="#c2410c" strokeWidth="1.3" />
            <path d="M10 17.5 H30" stroke="#ea580c" strokeWidth="1.4" />
            <rect x="17" y="12.5" width="6" height="5" fill="#ffedd5" stroke="#c2410c" strokeWidth="1" />
            <path d="M25.5 23.5 H16.5 L19 21 M16.5 23.5 L19 26" fill="none" stroke="#9a3412" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </>
        );

      case 'casa_mutuo':
        return (
          <>
            <path d="M8.5 19.5 L20 9.5 L31.5 19.5" fill="none" stroke="#6366f1" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M11 18.2 V31 C11 31.8 11.7 32.5 12.5 32.5 H27.5 C28.3 32.5 29 31.8 29 31 V18.2 L20 10.8 Z" fill="#e0e7ff" stroke="#4f46e5" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="17" y="22.5" width="6" height="10" rx="1.4" fill="#6366f1" />
          </>
        );

      case 'altro':
      default:
        return (
          <>
            <path d="M20 7.5 V9.5" stroke="#b45309" strokeWidth="2.1" strokeLinecap="round" />
            <path
              d="M13 18.5 C13 13.8 16 11 20 11 C24 11 27 13.8 27 18.5 V24.5 L29.5 28 H10.5 L13 24.5 Z"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path d="M17.2 28.5 C17.5 30.6 18.6 31.8 20 31.8 C21.4 31.8 22.5 30.6 22.8 28.5" fill="#d97706" stroke="#92400e" strokeWidth="1.1" />
          </>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className={`${className} shrink-0 select-none pointer-events-none`}
    >
      {renderArt()}
    </svg>
  );
});

interface RemindersMobileViewProps {
  reminders: HomeReminderRecord[];
  enrichedReminders: EnrichedReminderEntry[];
  warningItems: EnrichedReminderEntry[];
  triggeredQuickItems: EnrichedReminderEntry[];
  notifyConfig: ReminderNotificationConfig;
  carProfile: CarProfile;
  carDocuments: HomeDocumentRecord[];
  allDocuments?: HomeDocumentRecord[];
  uploadingQuietanzaId: string | null;
  uploadingDocReminderId?: string | null;
  downloadingAttachmentKey?: string | null;
  todayIso: string;
  readOnly: boolean;
  verifyingWhatsappBot: boolean;
  savingCfg: boolean;
  notice: { tone: 'ok' | 'err' | 'info'; text: string } | null;
  onDismissNotice: () => void;
  filterCategory: ReminderFilterTab;
  onChangeFilterCategory: (next: ReminderFilterTab) => void;
  sort: ReminderMobileSortState;
  onChangeSort: React.Dispatch<React.SetStateAction<ReminderMobileSortState>>;
  onSignIn?: () => void;
  onOpenCar?: () => void;
  onOpenDocuments?: () => void;
  onOpenNewForm: (preset?: ReminderTemplatePreset, prefillTitle?: string) => void;
  onOpenAmazonReturnModal: () => void;
  onOpenEditForm: (item: HomeReminderRecord) => void;
  onOpenQuickLinkModal?: (item: HomeReminderRecord) => void;
  onOpenActionsSheet: (entry: EnrichedReminderEntry) => void;
  onAddQuickReminder: (payload: Omit<HomeReminderRecord, 'id'>) => Promise<void>;
  onQuickAddPreset: (preset: ReminderTemplatePreset) => void | Promise<void>;
  onSnoozeQuickOneHour: (item: HomeReminderRecord, onAfterConfirm?: () => void) => Promise<void>;
  onPostponeMonths: (
    item: HomeReminderRecord,
    months: number,
    onAfterConfirm?: () => void
  ) => Promise<void>;
  onOpenPostponeModal: (item: HomeReminderRecord) => void;
  onRenewCycle: (item: HomeReminderRecord, onAfterConfirm?: () => void) => Promise<void>;
  onRequestRenewCarInsurance: (item: HomeReminderRecord) => void;
  onAttachQuietanza: (item: HomeReminderRecord, file: File) => Promise<void>;
  onPreviewQuietanza: (item: HomeReminderRecord) => void;
  onUnlinkQuietanza?: (item: HomeReminderRecord) => Promise<void> | void;
  onRequestDeleteQuietanza: (item: HomeReminderRecord) => void;
  onAttachDocument?: (item: HomeReminderRecord, file: File) => Promise<void>;
  onPreviewLinkedDoc?: (item: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onDownloadAttachment?: (item: HomeReminderRecord, doc?: HomeDocumentRecord) => Promise<void>;
  onUnlinkLinkedDoc?: (item: HomeReminderRecord, doc: HomeDocumentRecord) => Promise<void> | void;
  onRequestDeleteLinkedDoc?: (item: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onToggleLinkedDocPinned?: (doc: HomeDocumentRecord) => Promise<void> | void;
  onRequestRenameAttachment?: (
    item: HomeReminderRecord,
    opts: { doc?: HomeDocumentRecord; isQuietanza?: boolean; currentTitle: string }
  ) => void;
  pinnedReminderIds?: Set<string>;
  onToggleCompleted: (item: HomeReminderRecord, onAfterConfirm?: () => void) => Promise<void>;
  onRestoreReminderSnapshot: (snapshot: HomeReminderRecord) => Promise<void>;
  onVerifyWhatsappBot: () => Promise<void>;
  onClearWhatsappBotAlert: () => Promise<void>;
}

export function RemindersMobileView({
  reminders,
  enrichedReminders,
  warningItems,
  triggeredQuickItems,
  notifyConfig,
  carProfile,
  carDocuments,
  allDocuments = [],
  uploadingQuietanzaId,
  uploadingDocReminderId = null,
  downloadingAttachmentKey = null,
  todayIso,
  readOnly,
  verifyingWhatsappBot,
  savingCfg,
  notice,
  onDismissNotice,
  filterCategory,
  onChangeFilterCategory,
  sort,
  onChangeSort: setSort,
  onSignIn,
  onOpenCar,
  onOpenDocuments,
  onOpenNewForm,
  onOpenAmazonReturnModal,
  onOpenEditForm,
  onOpenQuickLinkModal,
  onOpenActionsSheet,
  onAddQuickReminder,
  onQuickAddPreset: _onQuickAddPreset,
  onSnoozeQuickOneHour,
  onPostponeMonths,
  onOpenPostponeModal: _onOpenPostponeModal,
  onRenewCycle,
  onRequestRenewCarInsurance,
  onAttachQuietanza,
  onPreviewQuietanza,
  onUnlinkQuietanza,
  onRequestDeleteQuietanza,
  onAttachDocument,
  onPreviewLinkedDoc,
  onDownloadAttachment,
  onUnlinkLinkedDoc,
  onRequestDeleteLinkedDoc,
  onToggleLinkedDocPinned,
  onRequestRenameAttachment,
  pinnedReminderIds,
  onToggleCompleted,
  onRestoreReminderSnapshot,
  onVerifyWhatsappBot,
  onClearWhatsappBotAlert,
}: RemindersMobileViewProps) {
  const [layoutMode, setLayoutMode] = useState<MobileRemindersLayoutMode>(
    () => getAppSettings().remindersLayoutMode
  );
  const [groupByUrgency, setGroupByUrgency] = useState<boolean>(
    () => getAppSettings().remindersGroupByUrgency
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const groupByUrgencyRef = useRef(groupByUrgency);
  groupByUrgencyRef.current = groupByUrgency;
  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.remindersLayoutMode !== layoutModeRef.current) {
        setLayoutMode(nextSettings.remindersLayoutMode);
      }
      if (nextSettings.remindersGroupByUrgency !== groupByUrgencyRef.current) {
        setGroupByUrgency(nextSettings.remindersGroupByUrgency);
      }
    });
  }, []);

  const [openAttachmentsIds, setOpenAttachmentsIds] = useState<Record<string, boolean>>({});
  const [completedExpanded, setCompletedExpanded] = useState(false);
  const [activePicker, setActivePicker] = useState<'category' | 'settings' | 'presets' | null>(null);
  const [presetGroupFilter, setPresetGroupFilter] = useState<'all' | ReminderPresetGroup>('all');
  const [presetSearch, setPresetSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [isClosingDrawer, setIsClosingDrawer] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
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
  const [showDateTimeRow, setShowDateTimeRow] = useState(false);
  const [qSaving, setQSaving] = useState(false);
  const [sheetNotice] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<ReminderUndoToast | null>(null);

  // Smooth swipe-to-dismiss & 60fps visualViewport tracking (matching GroceryMobileView)
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const portalRef = useRef<HTMLDivElement | null>(null);
  const drawerSheetRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const notesInputRef = useRef<HTMLInputElement | null>(null);
  const focusedInputKindRef = useRef<'title' | 'notes' | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef<number>(0);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const closeAnimTimerRef = useRef<number | null>(null);
  const drawerOpenRef = useRef(false);
  drawerOpenRef.current = drawerOpen && !isClosingDrawer;
  const pushedHistoryStateRef = useRef(false);
  const ignoringPopstateCountRef = useRef(0);
  const quietanzaInputRef = useRef<HTMLInputElement | null>(null);
  const quietanzaTargetRef = useRef<HomeReminderRecord | null>(null);
  const linkedDocInputRef = useRef<HTMLInputElement | null>(null);
  const linkedDocTargetRef = useRef<HomeReminderRecord | null>(null);

  // Long-press haptics state
  const longPressTimerRef = useRef<number | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const popResetTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const longPressFiredAtRef = useRef<number>(0);
  const [holdingKey, setHoldingKey] = useState<string | null>(null);
  const [popKey, setPopKey] = useState<string | null>(null);

  const changeLayoutMode = (next: MobileRemindersLayoutMode) => {
    triggerHaptic('light');
    setLayoutMode(next);
    if (getAppSettings().remindersLayoutMode !== next) {
      updateAppSettings({ remindersLayoutMode: next });
    }
  };

  const toggleGroupByUrgency = () => {
    triggerHaptic('light');
    const next = !groupByUrgencyRef.current;
    setGroupByUrgency(next);
    if (getAppSettings().remindersGroupByUrgency !== next) {
      updateAppSettings({ remindersGroupByUrgency: next });
    }
  };

  function clearLongPress() {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (holdVisualTimerRef.current !== null) {
      window.clearTimeout(holdVisualTimerRef.current);
      holdVisualTimerRef.current = null;
    }
    longPressStartRef.current = null;
    setHoldingKey(null);
  }

  useEffect(() => {
    return () => {
      clearLongPress();
      if (popResetTimerRef.current !== null) window.clearTimeout(popResetTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
      if (closeAnimTimerRef.current !== null) window.clearTimeout(closeAnimTimerRef.current);
    };
  }, []);

  function makeLongPressHandlers(itemKey: string, onLongPressAction: () => void) {
    if (readOnly) return {};
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if (
          (e.target as HTMLElement).closest(
            'button[data-no-longpress="true"], a[data-no-longpress="true"]'
          )
        ) {
          return;
        }
        clearLongPress();
        longPressFiredRef.current = false;
        longPressStartRef.current = { x: e.clientX, y: e.clientY };

        holdVisualTimerRef.current = window.setTimeout(() => {
          holdVisualTimerRef.current = null;
          setHoldingKey(itemKey);
        }, 120);

        longPressTimerRef.current = window.setTimeout(() => {
          longPressTimerRef.current = null;
          longPressFiredRef.current = true;
          longPressFiredAtRef.current = Date.now();
          setHoldingKey(null);
          setPopKey(itemKey);
          if (popResetTimerRef.current !== null) {
            window.clearTimeout(popResetTimerRef.current);
          }
          popResetTimerRef.current = window.setTimeout(() => {
            setPopKey(null);
            popResetTimerRef.current = null;
          }, 260);

          triggerHaptic('longPress');
          onLongPressAction();
        }, 420);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!longPressStartRef.current || longPressTimerRef.current === null) return;
        const dx = e.clientX - longPressStartRef.current.x;
        const dy = e.clientY - longPressStartRef.current.y;
        if (dx * dx + dy * dy > 196) {
          clearLongPress();
        }
      },
      onPointerUp: () => clearLongPress(),
      onPointerCancel: () => clearLongPress(),
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  }

  function getHapticCardClass(itemKey: string): string {
    if (holdingKey === itemKey) {
      return 'scale-[0.97] ring-2 ring-sky-400/80 dark:ring-sky-400/70 shadow-md shadow-sky-500/15';
    }
    if (popKey === itemKey) {
      return 'animate-haptic-pop ring-2 ring-emerald-400/85 dark:ring-emerald-300/80 shadow-md shadow-emerald-500/20';
    }
    return '';
  }

  function renderHoldProgressBar(itemKey: string) {
    if (holdingKey !== itemKey) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-sky-500/20 dark:bg-sky-400/20 overflow-hidden"
      >
        <span className="block h-full w-full bg-gradient-to-r from-sky-500 to-emerald-500 dark:from-sky-400 dark:to-emerald-400 animate-haptic-hold-fill" />
      </span>
    );
  }

  function consumeLongPressSuppressClick(): boolean {
    if (!longPressFiredRef.current) return false;
    const withinWindow = Date.now() - longPressFiredAtRef.current < 800;
    longPressFiredRef.current = false;
    return withinWindow;
  }

  function triggerUndoToast(label: string, previous: HomeReminderRecord) {
    setUndoToast({ id: previous.id, label, previous });
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 4500);
  }

  // Sync visualViewport & Android hardware Back tracking for smooth 60fps keyboard support
  useEffect(() => {
    const portalEl = portalRef.current;
    if (!drawerOpen || typeof window === 'undefined' || !portalEl) {
      if (portalEl) {
        portalEl.style.top = '';
        portalEl.style.height = '';
        delete portalEl.dataset.kb;
      }
      return;
    }

    const handlePopState = () => {
      if (ignoringPopstateCountRef.current > 0) {
        ignoringPopstateCountRef.current -= 1;
        return;
      }
      if (drawerOpenRef.current) {
        closeDrawer({ fromPopstate: true });
      }
    };
    window.addEventListener('popstate', handlePopState);

    const vv = window.visualViewport;
    if (!vv) {
      return () => {
        window.removeEventListener('popstate', handlePopState);
      };
    }

    let rafId: number | null = null;
    const applyViewport = () => {
      rafId = null;
      const top = Math.max(0, Math.round(vv.offsetTop));
      const height = Math.max(220, Math.round(vv.height));
      portalEl.style.top = `${top}px`;
      portalEl.style.height = `${height}px`;
      portalEl.dataset.kb = window.innerHeight - vv.height > 100 ? '1' : '0';
    };

    const scheduleViewportSync = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(applyViewport);
    };

    applyViewport();
    const settleTimers = [120, 320].map((ms) => window.setTimeout(scheduleViewportSync, ms));
    vv.addEventListener('resize', scheduleViewportSync);
    vv.addEventListener('scroll', scheduleViewportSync);
    window.addEventListener('resize', scheduleViewportSync);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      settleTimers.forEach((t) => window.clearTimeout(t));
      vv.removeEventListener('resize', scheduleViewportSync);
      vv.removeEventListener('scroll', scheduleViewportSync);
      window.removeEventListener('resize', scheduleViewportSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
    };
  }, [drawerOpen]);

  // Instant first-tap activation & keyboard focus on iOS even during/after scroll
  useEffect(() => {
    const formEl = idleFormRef.current;
    if (!formEl || drawerOpen) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      idleTapStartRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
      };
    };

    const handleTouchEnd = (e: TouchEvent) => {
      const start = idleTapStartRef.current;
      idleTapStartRef.current = null;
      if (!start || e.changedTouches.length === 0) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - start.x;
      const dy = touch.clientY - start.y;
      if (dx * dx + dy * dy > 16 * 16) return;

      const target = e.target as HTMLElement | null;
      if (target?.closest('button[data-bar-action="true"]')) return;

      e.preventDefault();
      lastTouchActivateRef.current = Date.now();
      triggerHaptic('light');
      openDrawer();
      inputRef.current?.focus({ preventScroll: true });
    };

    const handleTouchCancel = () => {
      idleTapStartRef.current = null;
    };

    formEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    formEl.addEventListener('touchend', handleTouchEnd, { passive: false });
    formEl.addEventListener('touchcancel', handleTouchCancel, { passive: true });
    return () => {
      formEl.removeEventListener('touchstart', handleTouchStart);
      formEl.removeEventListener('touchend', handleTouchEnd);
      formEl.removeEventListener('touchcancel', handleTouchCancel);
    };
  }, [drawerOpen]);

  function openDrawer() {
    if (closeAnimTimerRef.current !== null) {
      window.clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }
    setIsClosingDrawer(false);
    setDragOffsetY(0);
    setIsDragging(false);
    drawerOpenRef.current = true;
    setDrawerOpen(true);

    if (typeof window !== 'undefined' && !pushedHistoryStateRef.current) {
      try {
        const baseState =
          window.history.state && typeof window.history.state === 'object'
            ? window.history.state
            : {};
        window.history.pushState({ ...baseState, __remindersDrawerOpen: true }, '');
        pushedHistoryStateRef.current = true;
      } catch {
        // ignore
      }
    }
  }

  function closeDrawer(options?: { immediate?: boolean; fromPopstate?: boolean }) {
    if (isClosingDrawer && !options?.immediate) return;
    if (closeAnimTimerRef.current !== null) {
      window.clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }
    drawerOpenRef.current = false;
    inputRef.current?.blur();
    notesInputRef.current?.blur();
    scheduleResetLockedMobileViewportScroll();
    setIsDragging(false);

    if (options?.fromPopstate) {
      pushedHistoryStateRef.current = false;
    } else if (pushedHistoryStateRef.current && typeof window !== 'undefined') {
      pushedHistoryStateRef.current = false;
      try {
        const currentState = window.history.state as { __remindersDrawerOpen?: boolean } | null;
        if (currentState?.__remindersDrawerOpen) {
          ignoringPopstateCountRef.current += 1;
          window.history.back();
        }
      } catch {
        // ignore
      }
    }

    if (options?.immediate) {
      setIsClosingDrawer(false);
      setDragOffsetY(0);
      setDrawerOpen(false);
      return;
    }

    const slideDistance = Math.max(320, (drawerSheetRef.current?.offsetHeight || 280) + 72);
    setIsClosingDrawer(true);
    setDragOffsetY(slideDistance);
    closeAnimTimerRef.current = window.setTimeout(() => {
      closeAnimTimerRef.current = null;
      setDrawerOpen(false);
      setIsClosingDrawer(false);
      setDragOffsetY(0);
    }, 200);
  }

  function activateDrawerFromClick(e: React.MouseEvent<HTMLFormElement>) {
    if (drawerOpen && !isClosingDrawer) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[data-bar-action="true"]')) return;
    triggerHaptic('light');
    openDrawer();
    inputRef.current?.focus({ preventScroll: true });
  }

  function handleSwipeStart(e: React.TouchEvent, fromScrollContainer = false) {
    if (e.touches.length !== 1) return;
    if (
      fromScrollContainer &&
      resultsScrollRef.current &&
      resultsScrollRef.current.scrollTop > 4
    ) {
      dragAllowedRef.current = false;
      return;
    }
    dragAllowedRef.current = true;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
  }

  function handleSwipeMove(e: React.TouchEvent, fromScrollContainer = false) {
    if (!dragAllowedRef.current || touchStartYRef.current === null) return;
    if (
      fromScrollContainer &&
      resultsScrollRef.current &&
      resultsScrollRef.current.scrollTop > 4
    ) {
      dragAllowedRef.current = false;
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }
    const delta = e.touches[0].clientY - touchStartYRef.current;
    if (delta > 8) {
      setIsDragging(true);
      setDragOffsetY(Math.min(delta, 260));
    } else if (dragOffsetY > 0) {
      setDragOffsetY(0);
    }
  }

  function handleSwipeEnd() {
    if (!dragAllowedRef.current || touchStartYRef.current === null) {
      setIsDragging(false);
      setDragOffsetY(0);
      return;
    }
    const elapsed = Math.max(1, Date.now() - touchStartTimeRef.current);
    const velocity = dragOffsetY / elapsed;
    const shouldClose = dragOffsetY > 44 || (dragOffsetY > 20 && velocity > 0.35);

    touchStartYRef.current = null;
    dragAllowedRef.current = false;
    setIsDragging(false);

    if (shouldClose) {
      closeDrawer();
    } else {
      setDragOffsetY(0);
    }
  }

  function captureFocusedInputAndPreventBlur(e: React.SyntheticEvent) {
    const active = typeof document !== 'undefined' ? document.activeElement : null;
    if (active === inputRef.current) {
      focusedInputKindRef.current = 'title';
    } else if (active === notesInputRef.current) {
      focusedInputKindRef.current = 'notes';
    } else {
      focusedInputKindRef.current = null;
    }
    e.preventDefault();
  }

  function restoreKeyboardIfNeeded() {
    const kind = focusedInputKindRef.current;
    focusedInputKindRef.current = null;
    const target =
      kind === 'notes' ? notesInputRef.current : kind === 'title' ? inputRef.current : null;
    if (target && document.activeElement !== target) {
      target.focus({ preventScroll: true });
    }
  }

  const keepKeyboardProps = {
    onPointerDown: captureFocusedInputAndPreventBlur,
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  };

  function applyQuickHoursPreset(hours: number, presetKey: '1h' | '3h' | '6h' | '12h') {
    triggerHaptic('selection');
    const cleanHours = Math.max(1, Math.min(720, Math.round(hours)));
    const targetDt = new Date(Date.now() + cleanHours * 3_600_000);
    setQPresetKey(presetKey);
    setQAlertStartDate(toLocalIsoDate(targetDt));
    setQDueTime(formatTimeHHMM(targetDt));
    setQTargetAtMsOverride(targetDt.getTime());
    restoreKeyboardIfNeeded();
  }

  function applyQuickTomorrowPreset() {
    triggerHaptic('selection');
    const tomorrowIso = addDaysToIso(todayIso, 1);
    setQPresetKey('tomorrow');
    setQAlertStartDate(tomorrowIso);
    setQDueTime((prev) => (prev && qPresetKey === 'tomorrow' ? prev : '09:00'));
    setQTargetAtMsOverride(null);
    restoreKeyboardIfNeeded();
  }

  function applyQuickMonthsPreset(months: number) {
    triggerHaptic('selection');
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
    restoreKeyboardIfNeeded();
  }

  async function submitQuickReminderFromDrawer() {
    const cleanTitle = drawerQuery.trim();
    if (!cleanTitle || readOnly || qSaving) return;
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
      title: cleanTitle.slice(0, 80),
      category: inferSmartCarCategoryForQuickReminder(
        cleanTitle,
        qNotes.trim() || undefined,
        carProfile.plate
      ),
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
    try {
      await onAddQuickReminder(payload);
      triggerHaptic('success');
      setDrawerQuery('');
      setQNotes('');
      setShowNoteInput(false);
      if (qPresetKey === '1h' || qPresetKey === '3h' || qPresetKey === '6h' || qPresetKey === '12h') {
        const hrs =
          qPresetKey === '1h' ? 1 : qPresetKey === '3h' ? 3 : qPresetKey === '6h' ? 6 : 12;
        const targetDt = new Date(Date.now() + hrs * 3_600_000);
        setQAlertStartDate(toLocalIsoDate(targetDt));
        setQDueTime(formatTimeHHMM(targetDt));
        setQTargetAtMsOverride(targetDt.getTime());
      } else if (qPresetKey === 'tomorrow') {
        setQAlertStartDate(addDaysToIso(todayIso, 1));
        setQTargetAtMsOverride(null);
      } else if (qPresetKey === 'months') {
        const m = Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)));
        setQAlertStartDate(addMonthsToIso(todayIso, m));
        setQTargetAtMsOverride(null);
      }
      closeDrawer();
    } finally {
      setQSaving(false);
    }
  }

  function handleMobileFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!readOnly && drawerQuery.trim()) {
      void submitQuickReminderFromDrawer();
    } else {
      inputRef.current?.blur();
      if (!drawerQuery.trim()) closeDrawer();
    }
  }

  // Stats, available presets & category counts
  const availablePresets = useMemo(() => getAvailableReminderPresets(reminders), [reminders]);
  const activeCount = useMemo(() => reminders.filter((r) => !r.completed).length, [reminders]);
  const quickActiveCount = useMemo(
    () => reminders.filter((r) => r.isQuick && !r.completed).length,
    [reminders]
  );
  const completedCount = useMemo(() => reminders.filter((r) => r.completed).length, [reminders]);

  const effectivePinnedReminderIds = useMemo(() => {
    if (pinnedReminderIds) return pinnedReminderIds;
    const set = new Set<string>();
    for (const r of reminders) {
      const qMeta = resolveReminderQuietanza(r, carDocuments, allDocuments);
      const linked = getLinkedDocumentsForReminder(
        allDocuments,
        r.id,
        r.quietanzaDocId,
        r.sourceDocId
      );
      if (qMeta?.isPinned || linked.some((d) => d.pinned)) {
        set.add(r.id);
      }
    }
    return set;
  }, [pinnedReminderIds, reminders, carDocuments, allDocuments]);

  const favoriteCount = useMemo(
    () => reminders.filter((r) => !r.completed && effectivePinnedReminderIds.has(r.id)).length,
    [reminders, effectivePinnedReminderIds]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<ReminderCategory, number> = {
      auto_manutenzione: 0,
      auto_pagamento: 0,
      reso_garanzia: 0,
      casa_mutuo: 0,
      altro: 0,
    };
    for (const r of reminders) {
      if (!r.completed) counts[r.category] = (counts[r.category] || 0) + 1;
    }
    return counts;
  }, [reminders]);

  // Filtered + Sorted list for mobile main screen
  const mobileFilteredItems = useMemo(() => {
    const q = drawerOpen ? '' : drawerQuery.trim().toLowerCase();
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
      if (filterCategory === 'preferiti' && !effectivePinnedReminderIds.has(reminder.id)) {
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
      if (q) {
        const catLabel = REMINDER_CATEGORY_META[reminder.category]?.label || '';
        const haystack = [
          reminder.title,
          reminder.notes,
          catLabel,
          effectivePinnedReminderIds.has(reminder.id) ? 'preferito preferiti' : '',
          reminder.isQuick ? 'promemoria rapido' : '',
          reminder.repeatDaily ? 'ripeti ogni giorno giornaliero' : '',
          ...(reminder.links || []).flatMap((l) => [l.label, l.url]),
          formatIsoToItDate(lifecycle.dueDateIso),
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sort.key === 'urgency' && sort.dir === 'asc') {
      return filtered;
    }

    const dirMult = sort.dir === 'asc' ? 1 : -1;
    const nowSortMs = Date.now();
    const getDueSortMs = (entry: EnrichedReminderEntry) => {
      if (entry.reminder.isQuick && typeof entry.reminder.targetAtMs === 'number') {
        return entry.reminder.targetAtMs;
      }
      return nowSortMs + entry.lifecycle.remainingDays * 86_400_000;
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
    effectivePinnedReminderIds,
    drawerOpen,
    drawerQuery,
    sort,
  ]);

  const urgentGroupItems = useMemo(
    () =>
      mobileFilteredItems.filter(
        ({ reminder, lifecycle }) =>
          !reminder.completed &&
          (lifecycle.isOverdue || lifecycle.isQuickTriggered || lifecycle.isInWarningWindow)
      ),
    [mobileFilteredItems]
  );

  const regularActiveGroupItems = useMemo(
    () =>
      mobileFilteredItems.filter(
        ({ reminder, lifecycle }) =>
          !reminder.completed &&
          !(lifecycle.isOverdue || lifecycle.isQuickTriggered || lifecycle.isInWarningWindow)
      ),
    [mobileFilteredItems]
  );

  const mobileCompletedItems = useMemo(() => {
    const q = drawerOpen ? '' : drawerQuery.trim().toLowerCase();
    const list = enrichedReminders.filter(({ reminder, lifecycle }) => {
      if (!reminder.completed) return false;
      if (q) {
        const catLabel = REMINDER_CATEGORY_META[reminder.category]?.label || '';
        const haystack = [
          reminder.title,
          reminder.notes,
          catLabel,
          effectivePinnedReminderIds.has(reminder.id) ? 'preferito preferiti' : '',
          reminder.isQuick ? 'promemoria rapido' : '',
          ...(reminder.links || []).flatMap((l) => [l.label, l.url]),
          formatIsoToItDate(lifecycle.dueDateIso),
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const dA = a.reminder.completedDate || '';
      const dB = b.reminder.completedDate || '';
      if (dA !== dB) return dB.localeCompare(dA);
      return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' });
    });
  }, [enrichedReminders, drawerOpen, drawerQuery, effectivePinnedReminderIds]);

  // Live search matches inside the bottom drawer when typing
  const drawerSearchMatches = useMemo(() => {
    const q = drawerQuery.trim().toLowerCase();
    if (!q) return [];
    const wantCompleted = filterCategory === 'completati';
    return enrichedReminders
      .filter(({ reminder, lifecycle }) => {
        if (wantCompleted ? !reminder.completed : reminder.completed) return false;
        const haystack = [
          reminder.title,
          reminder.notes,
          effectivePinnedReminderIds.has(reminder.id) ? 'preferito preferiti' : '',
          ...(reminder.links || []).flatMap((l) => [l.label, l.url]),
          REMINDER_CATEGORY_META[reminder.category]?.label,
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 6);
  }, [drawerQuery, enrichedReminders, effectivePinnedReminderIds, filterCategory]);

  // Primary 1-tap action with confirmation & undo toast
  async function handleOneTapPrimary(reminder: HomeReminderRecord, e: React.MouseEvent) {
    e.stopPropagation();
    if (readOnly) return;
    if (reminder.renewable && isCarInsuranceReminder(reminder)) {
      triggerHaptic('selection');
      onRequestRenewCarInsurance(reminder);
      return;
    }
    const snapshot = { ...reminder };
    triggerHaptic('light');

    if (reminder.completed) {
      await onToggleCompleted(reminder, () => {
        triggerHaptic('success');
        triggerUndoToast(`"${reminder.title}" riaperto`, snapshot);
      });
      return;
    }
    if (reminder.renewable) {
      const renewMeta = getReminderRenewButtonMeta(reminder);
      await onRenewCycle(reminder, () => {
        triggerHaptic('success');
        triggerUndoToast(`"${reminder.title}" ${renewMeta.actionPastLabel}`, snapshot);
      });
      return;
    }
    if (typeof reminder.postponeMonths === 'number' && reminder.postponeMonths > 0) {
      const cleanM = Math.max(1, Math.min(60, Math.round(reminder.postponeMonths)));
      await onPostponeMonths(reminder, cleanM, () => {
        triggerHaptic('success');
        triggerUndoToast(
          `"${reminder.title}" spostato a +${cleanM} ${cleanM === 1 ? 'mese' : 'mesi'}`,
          snapshot
        );
      });
      return;
    }
    await onToggleCompleted(reminder, () => {
      triggerHaptic('success');
      triggerUndoToast(`"${reminder.title}" completato`, snapshot);
    });
  }

  async function handleOneTapSnooze(reminder: HomeReminderRecord, e: React.MouseEvent) {
    e.stopPropagation();
    if (readOnly) return;
    const snapshot = { ...reminder };
    triggerHaptic('light');
    await onSnoozeQuickOneHour(reminder, () => {
      triggerHaptic('success');
      triggerUndoToast(`"${reminder.title}" rimandato +1h`, snapshot);
    });
  }

  async function handleOneTapPostponeMonths(
    reminder: HomeReminderRecord,
    months: number,
    e: React.MouseEvent
  ) {
    e.stopPropagation();
    if (readOnly) return;
    const cleanM = Math.max(1, Math.min(60, Math.round(months || 1)));
    const snapshot = { ...reminder };
    triggerHaptic('light');
    await onPostponeMonths(reminder, cleanM, () => {
      triggerHaptic('success');
      triggerUndoToast(`"${reminder.title}" posticipato +${cleanM}m`, snapshot);
    });
  }

  const activeCategoryLabel = useMemo(() => {
    if (filterCategory === 'all') return 'Tutti';
    if (filterCategory === 'in_scadenza') return 'In scadenza';
    if (filterCategory === 'preferiti') return 'Preferiti';
    if (filterCategory === 'rapidi') return 'Rapidi';
    if (filterCategory === 'completati') return 'Completati';
    return REMINDER_CATEGORY_META[filterCategory]?.shortLabel || 'Categoria';
  }, [filterCategory]);

  const renderGroupHeader = (label: string, count: number, accentClass: string) => (
    <div className="flex items-center gap-2 pt-1 pb-0.5 px-0.5">
      <span className={`text-[11.5px] font-bold uppercase tracking-wider whitespace-nowrap ${accentClass}`}>
        {label}
      </span>
      <span className="inline-flex items-center justify-center rounded-md border px-1.5 py-[1px] text-[10px] font-bold tabular-nums leading-tight bg-slate-100 dark:bg-spesa-subtle/80 text-slate-700 dark:text-stone-300 border-slate-200/80 dark:border-spesa-border-strong">
        {count}
      </span>
      <span className="h-px flex-1 bg-slate-200/80 dark:bg-spesa-subtle" aria-hidden="true" />
    </div>
  );

  // ==================== GRID CARD RENDERER (2-COL TACTILE CARDS MATCHING SPESA) ====================
  const renderReminderGridCard = (entry: EnrichedReminderEntry) => {
    const { reminder, lifecycle } = entry;
    const cardKey = `rem-grid-${reminder.id}`;
    const catMeta = REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
    const pctRounded = formatReminderProgressPct(lifecycle, reminder.completed);
    const isOverdue = !reminder.completed && (lifecycle.isOverdue || Boolean(lifecycle.isQuickTriggered));
    const isWarning = !reminder.completed && !isOverdue && lifecycle.isInWarningWindow;
    const isBattery = /\bbatteria\b/i.test(reminder.title);
    const capPct =
      typeof reminder.capacityPct === 'number'
        ? reminder.capacityPct
        : isBattery && typeof carProfile.batteryCapacityPct === 'number'
          ? carProfile.batteryCapacityPct
          : undefined;

    const surfaceClass = reminder.completed
      ? 'border-slate-200/90 dark:border-spesa-border bg-white/80 dark:bg-spesa-card/65 opacity-75 shadow-xs'
      : isOverdue
        ? 'border-rose-400/85 dark:border-rose-400/55 bg-gradient-to-b from-rose-50/95 to-rose-100/55 dark:from-rose-950/50 dark:to-rose-900/55 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.18),0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(253,164,175,0.16)]'
        : isWarning
          ? 'border-amber-400/85 dark:border-amber-400/55 bg-gradient-to-b from-amber-50/95 to-amber-100/55 dark:from-amber-950/45 dark:to-amber-900/50 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.18),0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(253,230,138,0.15)]'
          : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

    const cornerLabel = reminder.completed
      ? 'Fatto'
      : isOverdue
        ? reminder.isQuick
          ? 'Adesso'
          : 'Scaduto'
        : isWarning
          ? 'Scade'
          : reminder.isQuick
            ? 'Rapido'
            : catMeta.shortLabel;

    const cornerBadgeClass = reminder.completed
      ? 'border-emerald-300/60 dark:border-emerald-500/35 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
      : isOverdue
        ? 'border-rose-400/45 dark:border-rose-400/40 bg-rose-500/20 text-rose-800 dark:text-rose-200'
        : isWarning
          ? 'border-amber-400/45 dark:border-amber-400/40 bg-amber-500/20 text-amber-800 dark:text-amber-200'
          : reminder.isQuick
            ? 'border-sky-300/60 dark:border-sky-500/35 bg-sky-500/15 text-sky-800 dark:text-sky-200'
            : 'border-slate-200/80 dark:border-spesa-border-strong bg-slate-100/90 dark:bg-spesa-subtle/90 text-slate-700 dark:text-stone-300';

    const barColor = reminder.completed
      ? 'bg-emerald-500'
      : !reminder.notifyEnabled
        ? 'bg-indigo-500'
        : isOverdue
          ? 'bg-rose-500'
          : isWarning
            ? 'bg-amber-500'
            : 'bg-emerald-500';

    const renewMeta = getReminderRenewButtonMeta(reminder);
    const hasPostponeRecurrence =
      !reminder.completed &&
      !reminder.renewable &&
      typeof reminder.postponeMonths === 'number' &&
      reminder.postponeMonths > 0;
    const primaryBtnLabel = reminder.completed
      ? reminder.renewable
        ? renewMeta.shortLabel
        : 'Riapri'
      : reminder.renewable
        ? renewMeta.shortLabel
        : hasPostponeRecurrence
          ? `Fatto +${reminder.postponeMonths}m`
          : 'Fatto';

    return (
      <article
        key={cardKey}
        {...makeLongPressHandlers(cardKey, () => onOpenEditForm(reminder))}
        onClick={() => {
          if (consumeLongPressSuppressClick()) return;
          triggerHaptic('light');
          onOpenActionsSheet(entry);
        }}
        className={`relative overflow-hidden rounded-2xl border ${surfaceClass} px-2.5 pt-7 pb-2.5 flex flex-col justify-between gap-2 active:scale-[0.96] transition-all touch-manipulation select-none [-webkit-touch-callout:none] cursor-pointer ${getHapticCardClass(
          cardKey
        )}`}
      >
        {renderHoldProgressBar(cardKey)}

        {/* Top-left Status / Category Corner Tag */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[72%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none ${cornerBadgeClass}`}
        >
          {cornerLabel}
        </span>

        {/* Top-right Pencil Edit Corner Button */}
        {!readOnly && (
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('light');
              onOpenEditForm(reminder);
            }}
            aria-label={`Modifica ${reminder.title}`}
            className="group/edit absolute top-0 right-0 z-10 w-8 h-8 inline-flex items-center justify-center rounded-bl-xl border-b border-l border-slate-200/80 dark:border-spesa-border-strong/70 bg-white/80 dark:bg-spesa-subtle/75 text-slate-600 dark:text-stone-300 hover:text-sky-700 dark:hover:text-sky-300 active:scale-90 transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        )}

        {/* Centered Art + Title */}
        <div className="flex flex-col items-center text-center gap-1 pt-0.5">
          <ReminderCategoryArt
            reminder={reminder}
            isUrgent={isOverdue || isWarning}
            className="w-11 h-11 shrink-0"
          />
          <h3 className="w-full text-[13px] font-bold leading-[1.2] text-slate-900 dark:text-stone-50 line-clamp-2 break-words">
            {reminder.title}
          </h3>
        </div>

        {/* Remaining + Progress + Quick CTA */}
        <div className="space-y-1.5 w-full">
          <div className="text-center space-y-1 tabular-nums">
            <div
              className={`text-[11px] font-bold truncate ${
                reminder.completed
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : isOverdue
                    ? 'text-rose-700 dark:text-rose-300'
                    : isWarning
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-slate-600 dark:text-stone-300'
              }`}
            >
              {capPct !== undefined ? `${capPct}% · ${lifecycle.remainingHumanLabel}` : lifecycle.remainingHumanLabel}
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/85 dark:bg-spesa-subtle overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${barColor}`}
                style={{
                  width: `${Math.max(pctRounded > 0 ? 3 : 0, Math.min(100, pctRounded))}%`,
                }}
              />
            </div>
          </div>

          {!readOnly && (
            <button
              type="button"
              data-no-longpress="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => void handleOneTapPrimary(reminder, e)}
              aria-label={`${primaryBtnLabel} ${reminder.title}`}
              className={`w-full min-h-[34px] px-2.5 rounded-xl text-[11.5px] font-bold inline-flex items-center justify-center gap-1 active:scale-95 transition-transform ${
                reminder.completed
                  ? 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  : reminder.renewable || hasPostponeRecurrence
                    ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 shadow-xs'
                    : isOverdue
                      ? 'bg-rose-600 dark:bg-rose-500 text-white dark:text-stone-950 shadow-xs'
                      : 'bg-sky-600 dark:bg-sky-500 text-white dark:text-stone-950 shadow-xs'
              }`}
            >
              {reminder.completed ? (
                <RotateCcw className="w-3 h-3 shrink-0" />
              ) : reminder.renewable ? (
                <RefreshCw className="w-3 h-3 shrink-0" />
              ) : hasPostponeRecurrence ? (
                <FastForward className="w-3 h-3 shrink-0" />
              ) : (
                <Check className="w-3 h-3 shrink-0" />
              )}
              <span>{primaryBtnLabel}</span>
            </button>
          )}
        </div>
      </article>
    );
  };

  // ==================== RICH LIST CARD RENDERER ====================
  const renderReminderListCard = (entry: EnrichedReminderEntry) => {
    const { reminder, lifecycle } = entry;
    const cardKey = `rem-card-${reminder.id}`;
    const catMeta = REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
    const pctRounded = formatReminderProgressPct(lifecycle, reminder.completed);
    const isOverdue = !reminder.completed && (lifecycle.isOverdue || Boolean(lifecycle.isQuickTriggered));
    const isWarning = !reminder.completed && !isOverdue && lifecycle.isInWarningWindow;
    const isBattery = /\bbatteria\b/i.test(reminder.title);
    const capPct =
      typeof reminder.capacityPct === 'number'
        ? reminder.capacityPct
        : isBattery && typeof carProfile.batteryCapacityPct === 'number'
          ? carProfile.batteryCapacityPct
          : undefined;
    const capMeta = capPct !== undefined ? getBatteryCapacityMeta(capPct) : null;

    const barColor = reminder.completed
      ? 'bg-emerald-500'
      : !reminder.notifyEnabled
        ? 'bg-indigo-500'
        : isOverdue
          ? 'bg-rose-500'
          : isWarning
            ? 'bg-amber-500'
            : 'bg-emerald-500';

    const cardSurface = reminder.completed
      ? 'border-slate-200/90 dark:border-spesa-border bg-white/80 dark:bg-spesa-card/65 opacity-75 shadow-xs'
      : isOverdue
        ? 'border-rose-400/85 dark:border-rose-400/55 bg-gradient-to-b from-rose-50/95 to-rose-100/45 dark:from-rose-950/45 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.16),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]'
        : isWarning
          ? 'border-amber-400/85 dark:border-amber-400/55 bg-gradient-to-b from-amber-50/95 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/40 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.16),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]'
          : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

    const remainingColor = reminder.completed
      ? 'text-emerald-700 dark:text-emerald-300'
      : isOverdue
        ? 'text-rose-700 dark:text-rose-300'
        : isWarning
          ? 'text-amber-700 dark:text-amber-300'
          : 'text-slate-700 dark:text-stone-200';

    const renewMeta = getReminderRenewButtonMeta(reminder);
    const hasPostponeRecurrence =
      !reminder.completed &&
      !reminder.renewable &&
      typeof reminder.postponeMonths === 'number' &&
      reminder.postponeMonths > 0;
    const primaryBtnLabel = reminder.completed
      ? reminder.renewable
        ? renewMeta.shortLabel
        : 'Riapri'
      : reminder.renewable
        ? renewMeta.shortLabel
        : hasPostponeRecurrence
          ? `Fatto +${reminder.postponeMonths}m`
          : 'Fatto';

    const qMeta = resolveReminderQuietanza(reminder, carDocuments, allDocuments);
    const isInsuranceRem = isCarInsuranceReminder(reminder);
    const isUploadingQ = uploadingQuietanzaId === reminder.id;
    const rawLinkedDocs = getLinkedDocumentsForReminder(
      allDocuments,
      reminder.id,
      reminder.quietanzaDocId,
      reminder.sourceDocId
    );
    const linkedDocs = qMeta?.linkedDoc?.id
      ? rawLinkedDocs.filter((d) => d.id !== qMeta.linkedDoc!.id)
      : rawLinkedDocs;
    const totalAttachmentCount = (qMeta ? 1 : 0) + linkedDocs.length;
    const isAttachOpen = Boolean(openAttachmentsIds[reminder.id]);
    const isCarRem = isCarRelatedReminder(reminder, carProfile.plate);
    const isUploadingDoc = uploadingDocReminderId === reminder.id;
    const isUploadingAny = isUploadingQ || isUploadingDoc;
    const reminderLinks = reminder.links || [];
    const canQuickAttachDoc =
      !readOnly &&
      !reminder.isQuick &&
      Boolean(onAttachDocument) &&
      (reminder.category === 'casa_mutuo' ||
        reminder.category === 'auto_manutenzione' ||
        reminder.category === 'auto_pagamento' ||
        reminder.category === 'reso_garanzia' ||
        totalAttachmentCount > 0);
    const showAttachmentsBar =
      totalAttachmentCount > 0 || canQuickAttachDoc || (!readOnly && isInsuranceRem);
    const hasMetaRow =
      Boolean(reminder.bankName) ||
      typeof reminder.paidPriceEur === 'number' ||
      Boolean(reminder.lastRenewalDate) ||
      (isCarRem && Boolean(onOpenCar)) ||
      ((totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
        Boolean(onOpenDocuments));

    return (
      <article
        key={cardKey}
        {...makeLongPressHandlers(cardKey, () => onOpenEditForm(reminder))}
        onClick={() => {
          if (consumeLongPressSuppressClick()) return;
          triggerHaptic('light');
          onOpenActionsSheet(entry);
        }}
        className={`relative overflow-hidden rounded-2xl border ${cardSurface} px-3.5 py-3 space-y-2.5 active:scale-[0.985] transition-transform touch-manipulation select-none [-webkit-touch-callout:none] cursor-pointer ${getHapticCardClass(
          cardKey
        )}`}
      >
        {renderHoldProgressBar(cardKey)}

        {/* Header Row with Vector Art + Context Metadata + Pencil Corner */}
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-100/90 dark:bg-spesa-subtle/80 border border-slate-200/70 dark:border-spesa-border flex items-center justify-center shrink-0">
            <ReminderCategoryArt
              reminder={reminder}
              isUrgent={isOverdue || isWarning}
              className="w-9 h-9"
            />
          </div>

          <div className="min-w-0 flex-1 space-y-0.5 pr-6">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-stone-400">
              <span className="font-bold text-slate-700 dark:text-stone-200">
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
                      Singolo
                    </>
                  )}
                </span>
              ) : reminder.notifyEnabled ? (
                <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 font-medium">
                  <Bell className="w-3 h-3" />
                  {reminder.leadMonths > 0 ? `${reminder.leadMonths}m` : ''}
                  {reminder.leadMonths > 0 && reminder.leadDays > 0 ? ' ' : ''}
                  {reminder.leadDays > 0 ? `${reminder.leadDays}g` : ''} prima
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

            <h3 className="text-[15.5px] font-bold text-slate-900 dark:text-stone-50 leading-snug">
              {reminder.title}
            </h3>

            {hasMetaRow && (
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 pt-0.5 text-[11px] text-slate-600 dark:text-stone-300">
                {reminder.bankName && (
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-stone-200">
                    <Landmark className="w-3 h-3 text-slate-400 dark:text-stone-500 shrink-0" />
                    <span className="max-w-[150px] truncate">{reminder.bankName}</span>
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
                  <span className="font-mono text-slate-500 dark:text-stone-400">
                    Rinnovo {formatIsoToItDate(reminder.lastRenewalDate)}
                  </span>
                )}
                {isCarRem && onOpenCar && (
                  <button
                    type="button"
                    data-no-longpress="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      onOpenCar();
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-sky-700 dark:text-sky-300 active:opacity-70"
                  >
                    <Car className="w-3 h-3 shrink-0" />
                    <span>Auto {reminder.vehiclePlate || carProfile.plate}</span>
                  </button>
                )}
                {(totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
                  onOpenDocuments && (
                    <button
                      type="button"
                      data-no-longpress="true"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic('light');
                        onOpenDocuments();
                      }}
                      className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 active:opacity-70"
                    >
                      <FileText className="w-3 h-3 shrink-0" />
                      <span>Documenti</span>
                    </button>
                  )}
              </div>
            )}

            {reminder.notes && (
              <p className="text-xs text-slate-500 dark:text-stone-400 line-clamp-2 pt-0.5 leading-relaxed">
                {reminder.notes}
              </p>
            )}
          </div>

          {!readOnly && (
            <button
              type="button"
              data-no-longpress="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                onOpenEditForm(reminder);
              }}
              aria-label={`Modifica ${reminder.title}`}
              className="absolute top-0 right-0 z-10 w-8 h-8 inline-flex items-center justify-center rounded-bl-xl border-b border-l border-slate-200/80 dark:border-spesa-border-strong/70 bg-white/80 dark:bg-spesa-subtle/75 text-slate-600 dark:text-stone-300 hover:text-sky-700 dark:hover:text-sky-300 active:scale-90 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Battery Readout if Present */}
        {capPct !== undefined && capMeta && (
          <div className="flex items-center gap-2.5 pt-0.5">
            <BatteryCellVisual percent={capPct} size="sm" />
            <div className="tabular-nums flex items-baseline gap-2 min-w-0">
              <span className={`text-sm font-bold font-mono ${capMeta.textClass}`}>
                {capPct}%
              </span>
              <span className={`text-xs font-semibold truncate ${capMeta.textClass}`}>
                {capMeta.statusLabel}
              </span>
            </div>
          </div>
        )}

        {/* Lifecycle Progress Bar */}
        <div className="space-y-1 tabular-nums">
          <div className="flex items-center justify-between text-xs gap-2">
            <span className={`font-bold truncate ${remainingColor}`}>
              {lifecycle.remainingHumanLabel}
            </span>
            <span className="text-[11px] font-mono text-slate-500 dark:text-stone-400 shrink-0">
              {reminder.isQuick
                ? `${pctRounded.toFixed(0)}% · Dal ${formatIsoToItDate(
                    lifecycle.alertStartIso || lifecycle.dueDateIso
                  )}`
                : `${pctRounded.toFixed(0)}% · → ${formatIsoToItDate(lifecycle.dueDateIso)}`}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200/85 dark:bg-spesa-subtle overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${barColor}`}
              style={{
                width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
              }}
            />
          </div>
        </div>

        {/* KM Readout */}
        {lifecycle.kmProgressPct !== undefined && reminder.intervalKm && (
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-stone-300">
            <span className="inline-flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span>
                {lifecycle.kmElapsed?.toLocaleString('it-IT')} /{' '}
                {reminder.intervalKm.toLocaleString('it-IT')} km
              </span>
            </span>
            <span
              className={
                lifecycle.kmProgressPct >= 90
                  ? 'font-bold text-rose-600 dark:text-rose-400'
                  : 'text-slate-500 dark:text-stone-400'
              }
            >
              {Math.round(lifecycle.kmProgressPct)}%
            </span>
          </div>
        )}

        {/* Custom External Links */}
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
                  data-no-longpress="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="inline-flex items-center gap-1.5 min-h-[34px] max-w-full px-2.5 py-1 rounded-xl bg-slate-50 dark:bg-spesa-subtle/75 border border-slate-200/80 dark:border-spesa-border-strong active:scale-95 text-[11px] font-semibold text-sky-700 dark:text-sky-300 transition-transform"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{disp.title}</span>
                  <ExternalLink className="w-3 h-3 opacity-70 shrink-0" />
                </a>
              );
            })}
          </div>
        )}

        {/* Unified Bottom Bar */}
        {(showAttachmentsBar || !readOnly) && (
          <div className="pt-2.5 border-t border-slate-200/80 dark:border-spesa-border space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                {showAttachmentsBar && (
                  <button
                    type="button"
                    data-no-longpress="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      setOpenAttachmentsIds((prev) => ({
                        ...prev,
                        [reminder.id]: !isAttachOpen,
                      }));
                    }}
                    title={`Allegati (${totalAttachmentCount})`}
                    className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-2 rounded-xl border text-xs transition-colors ${
                      totalAttachmentCount > 0
                        ? isAttachOpen
                          ? 'font-semibold text-emerald-900 bg-emerald-100 border-emerald-400 dark:text-emerald-100 dark:bg-emerald-500/30 dark:border-emerald-400/80'
                          : 'font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border-emerald-300 dark:text-emerald-200 dark:hover:text-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:border-emerald-400/60'
                        : 'font-medium text-slate-600 hover:text-slate-900 dark:text-stone-300 dark:hover:text-white border-transparent hover:bg-slate-100 dark:hover:bg-spesa-subtle'
                    }`}
                  >
                    <Paperclip
                      className={`w-3.5 h-3.5 ${
                        totalAttachmentCount > 0
                          ? 'text-emerald-600 dark:text-emerald-300'
                          : 'text-slate-500 dark:text-stone-400'
                      }`}
                    />
                    <span>Allegati ({totalAttachmentCount})</span>
                    {isAttachOpen ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                {!readOnly && (canQuickAttachDoc || isInsuranceRem) && (
                  <button
                    type="button"
                    data-no-longpress="true"
                    disabled={isUploadingAny}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      if (isInsuranceRem && !qMeta) {
                        quietanzaTargetRef.current = reminder;
                        quietanzaInputRef.current?.click();
                      } else {
                        linkedDocTargetRef.current = reminder;
                        linkedDocInputRef.current?.click();
                      }
                    }}
                    aria-label={isInsuranceRem && !qMeta ? 'Allega quietanza' : 'Allega file'}
                    className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/12 dark:hover:bg-sky-500/22 dark:border-sky-500/35 rounded-xl transition-colors disabled:opacity-50"
                  >
                    {isUploadingAny ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>{isUploadingAny ? 'Carico...' : 'Allega'}</span>
                  </button>
                )}

                {!readOnly && onOpenQuickLinkModal && (
                  <button
                    type="button"
                    data-no-longpress="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      onOpenQuickLinkModal(reminder);
                    }}
                    aria-label={`Gestisci link di ${reminder.title}`}
                    className="inline-flex items-center gap-1 min-h-[40px] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-slate-700 bg-slate-100/90 hover:bg-sky-50 border border-slate-200/80 dark:text-stone-300 dark:bg-spesa-subtle/80 dark:border-spesa-border-strong rounded-xl active:scale-95 transition-all"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>
                      {reminderLinks.length > 0 ? `Link (${reminderLinks.length})` : '+ Link'}
                    </span>
                  </button>
                )}
              </div>

              {!readOnly && (
                <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                  {reminder.renewable &&
                    reminder.postponeMonths &&
                    reminder.postponeMonths > 0 &&
                    !reminder.completed && (
                      <button
                        type="button"
                        data-no-longpress="true"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) =>
                          void handleOneTapPostponeMonths(reminder, reminder.postponeMonths!, e)
                        }
                        aria-label={`Posticipa ${reminder.title} di ${reminder.postponeMonths} mesi`}
                        className="min-w-[46px] min-h-[40px] px-2.5 inline-flex items-center justify-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-200 bg-sky-50 dark:bg-sky-500/15 border border-sky-200 dark:border-sky-500/35 rounded-xl active:scale-95"
                      >
                        <FastForward className="w-3 h-3 shrink-0" />
                        <span>+{reminder.postponeMonths}m</span>
                      </button>
                    )}
                  {reminder.isQuick && !reminder.completed && lifecycle.isQuickTriggered && (
                    <button
                      type="button"
                      data-no-longpress="true"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => void handleOneTapSnooze(reminder, e)}
                      aria-label={`Rimanda ${reminder.title} di 1 ora`}
                      className="min-w-[42px] min-h-[40px] px-2.5 inline-flex items-center justify-center text-xs font-bold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong rounded-xl active:scale-95"
                    >
                      +1h
                    </button>
                  )}
                  <button
                    type="button"
                    data-no-longpress="true"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => void handleOneTapPrimary(reminder, e)}
                    aria-label={`${primaryBtnLabel} ${reminder.title}`}
                    className={`min-h-[40px] px-3 inline-flex items-center justify-center gap-1.5 text-xs font-bold rounded-xl active:scale-95 transition-transform ${
                      reminder.completed
                        ? 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                        : reminder.renewable || hasPostponeRecurrence
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 shadow-xs'
                          : isOverdue
                            ? 'bg-rose-600 dark:bg-rose-500 text-white dark:text-stone-950 shadow-xs'
                            : 'bg-sky-600 dark:bg-sky-500 text-white dark:text-stone-950 shadow-xs'
                    }`}
                  >
                    {reminder.completed ? (
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    ) : reminder.renewable ? (
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                    ) : hasPostponeRecurrence ? (
                      <FastForward className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{primaryBtnLabel}</span>
                  </button>
                </div>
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
                downloadingAttachmentKey={downloadingAttachmentKey}
                layout="mobile"
                withMobileLongPressGuard
                onPreviewQuietanza={() => onPreviewQuietanza(reminder)}
                onDownloadQuietanza={
                  qMeta?.attachmentKey && onDownloadAttachment
                    ? () => void onDownloadAttachment(reminder)
                    : undefined
                }
                onReplaceQuietanza={() => {
                  quietanzaTargetRef.current = reminder;
                  quietanzaInputRef.current?.click();
                }}
                onUnlinkQuietanza={
                  onUnlinkQuietanza ? () => void onUnlinkQuietanza(reminder) : undefined
                }
                onDeleteQuietanza={() => onRequestDeleteQuietanza(reminder)}
                onToggleQuietanzaPinned={
                  qMeta?.linkedDoc && onToggleLinkedDocPinned
                    ? () => void onToggleLinkedDocPinned(qMeta.linkedDoc!)
                    : undefined
                }
                onRenameQuietanza={
                  qMeta && onRequestRenameAttachment
                    ? () =>
                        onRequestRenameAttachment(reminder, {
                          doc: qMeta.linkedDoc,
                          isQuietanza: true,
                          currentTitle: qMeta.fileName,
                        })
                    : undefined
                }
                onPreviewLinkedDoc={(doc) => onPreviewLinkedDoc?.(reminder, doc)}
                onDownloadLinkedDoc={
                  onDownloadAttachment
                    ? (doc) => void onDownloadAttachment(reminder, doc)
                    : undefined
                }
                onUnlinkLinkedDoc={
                  onUnlinkLinkedDoc ? (doc) => void onUnlinkLinkedDoc(reminder, doc) : undefined
                }
                onDeleteLinkedDoc={
                  onRequestDeleteLinkedDoc
                    ? (doc) => onRequestDeleteLinkedDoc(reminder, doc)
                    : undefined
                }
                onToggleLinkedDocPinned={
                  onToggleLinkedDocPinned
                    ? (doc) => void onToggleLinkedDocPinned(doc)
                    : undefined
                }
                onRenameLinkedDoc={
                  onRequestRenameAttachment
                    ? (doc) =>
                        onRequestRenameAttachment(reminder, {
                          doc,
                          currentTitle: resolveDocumentDisplayFileName(doc.title, doc.fileName),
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
      </article>
    );
  };

  const renderCardsBlock = (items: EnrichedReminderEntry[]) =>
    layoutMode === 'grid' ? (
      <div className="grid grid-cols-2 gap-2.5">{items.map(renderReminderGridCard)}</div>
    ) : (
      <div className="space-y-2">{items.map(renderReminderListCard)}</div>
    );

  // ==================== PORTALED LIQUID GLASS BOTTOM THUMB DOCK ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end pointer-events-none ${
        drawerOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-[70]'
      }`}
      style={!drawerOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {drawerOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Chiudi pannello nuovo promemoria"
          onTouchMove={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            closeDrawer();
          }}
          className={`absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default transition-opacity duration-200 bg-stone-950/24 dark:bg-black/48 backdrop-blur-[2.5px] ${
            isClosingDrawer ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
          }`}
        />
      )}

      {/* Floating Undo Toast Above Dock */}
      {!drawerOpen && undoToast && (
        <div className="pointer-events-auto max-w-lg mx-auto w-[calc(100%-1.5rem)] mb-2 rounded-2xl bg-stone-900/95 dark:bg-spesa-subtle/95 text-white border border-stone-700/80 dark:border-spesa-border-strong shadow-xl px-3 py-2 flex items-center justify-between gap-2 animate-undo-toast-in">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-medium truncate">{undoToast.label}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                const snap = undoToast.previous;
                setUndoToast(null);
                triggerHaptic('success');
                void onRestoreReminderSnapshot(snap);
              }}
              className="min-h-[34px] px-2.5 rounded-xl bg-amber-400 text-stone-950 font-bold text-xs inline-flex items-center gap-1 active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Annulla</span>
            </button>
            <button
              type="button"
              onClick={() => setUndoToast(null)}
              aria-label="Chiudi avviso annulla"
              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        ref={drawerSheetRef}
        className={`relative z-10 touch-manipulation ${
          drawerOpen
            ? `${
                isClosingDrawer ? 'pointer-events-none' : 'pointer-events-auto'
              } w-full max-w-lg mx-auto px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:pb-2 max-h-[min(560px,84%)] group-data-[kb=1]/portal:max-h-[min(420px,86%)] min-h-0 flex flex-col justify-end`
            : 'pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent'
        }`}
        style={{
          transform: drawerOpen
            ? dragOffsetY > 0
              ? `translate3d(0, ${dragOffsetY}px, 0)`
              : 'translate3d(0, 0, 0)'
            : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Floating Frosted Drawer Sheet Above Capsule */}
        {drawerOpen && (
          <div
            className={`mb-2.5 flex-1 min-h-0 flex flex-col overflow-hidden rounded-3xl bg-white/92 dark:bg-spesa-card/92 backdrop-blur-2xl backdrop-saturate-[185%] border border-white/95 dark:border-white/[0.18] ring-1 ring-slate-900/[0.06] dark:ring-black/35 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.14)] ${
              !isDragging && !isClosingDrawer && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
            }`}
          >
            {/* Swipe-Down Handle */}
            <div
              onTouchStart={(e) => handleSwipeStart(e, false)}
              onTouchMove={(e) => handleSwipeMove(e, false)}
              onTouchEnd={handleSwipeEnd}
              className="pt-2 pb-1.5 px-4 border-b border-slate-100/90 dark:border-spesa-border select-none touch-none shrink-0"
            >
              <div className="w-9 h-1 rounded-full bg-slate-300/90 dark:bg-white/25 mx-auto mb-1" />
              <div className="flex items-center justify-between gap-2 min-h-[24px]">
                {sheetNotice ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 min-w-0">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{sheetNotice}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-stone-400">
                    <ChevronDown className="w-3.5 h-3.5" />
                    <span>Scorri giù per chiudere</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => closeDrawer()}
                  className="min-h-[36px] -my-1 px-2.5 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white rounded-lg shrink-0"
                >
                  Chiudi
                </button>
              </div>
            </div>

            {/* Scrollable Body Inside Open Drawer */}
            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => handleSwipeStart(e, true)}
              onTouchMove={(e) => handleSwipeMove(e, true)}
              onTouchEnd={handleSwipeEnd}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2.5 space-y-3"
            >
              {!readOnly && (
                <div className="rounded-2xl border border-slate-200/85 dark:border-spesa-border bg-slate-50/90 dark:bg-spesa-canvas/75 p-3 space-y-2.5">
                  {/* Top Header & Live Tabular Summary */}
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-tight text-slate-900 dark:text-stone-100">
                      <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Quando avvisare</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums font-medium text-slate-600 dark:text-stone-300">
                      {qAlertStartDate === todayIso ? 'Oggi' : formatIsoToItDate(qAlertStartDate)}
                      {qDueTime ? ` · ${qDueTime}` : ''}
                      {qRepeatDaily ? ' · Avvisa ogni giorno' : ''}
                      {qPostponeEnabled
                        ? ` · +${Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)))}m`
                        : ''}
                    </span>
                  </div>

                  {/* Tier 1A: Relative Hours */}
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/75 dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong">
                    {(
                      [
                        { key: '1h', hours: 1, label: '+1h' },
                        { key: '3h', hours: 3, label: '+3h' },
                        { key: '6h', hours: 6, label: '+6h' },
                        { key: '12h', hours: 12, label: '+12h' },
                      ] as const
                    ).map((btn) => {
                      const active = qPresetKey === btn.key;
                      return (
                        <button
                          key={btn.key}
                          type="button"
                          aria-pressed={active}
                          {...keepKeyboardProps}
                          onClick={() => applyQuickHoursPreset(btn.hours, btn.key)}
                          className={`min-h-[38px] rounded-lg text-xs font-semibold tabular-nums transition-all duration-150 whitespace-nowrap ${
                            active
                              ? 'bg-white dark:bg-spesa-subtle text-slate-950 dark:text-stone-50 shadow-xs ring-1 ring-slate-900/5 dark:ring-white/15'
                              : 'text-slate-600 dark:text-stone-400 hover:text-slate-900 dark:hover:text-stone-200'
                          }`}
                        >
                          {btn.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tier 1B: Domani, +N mesi, Data */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      aria-pressed={qPresetKey === 'tomorrow'}
                      {...keepKeyboardProps}
                      onClick={applyQuickTomorrowPreset}
                      className={`min-h-[42px] px-2.5 rounded-xl border flex items-center justify-between gap-1 text-xs transition-colors ${
                        qPresetKey === 'tomorrow'
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 border-emerald-600 dark:border-emerald-500 font-semibold shadow-xs'
                          : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 border-slate-200 dark:border-spesa-border font-medium'
                      }`}
                    >
                      <span className="truncate">Domani</span>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          qPresetKey === 'tomorrow'
                            ? 'opacity-85'
                            : 'text-slate-400 dark:text-stone-500'
                        }`}
                      >
                        09:00
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-pressed={qPresetKey === 'months'}
                      {...keepKeyboardProps}
                      onClick={() => applyQuickMonthsPreset(Number(qPostponeMonths) || 3)}
                      className={`min-h-[42px] px-2.5 rounded-xl border flex items-center justify-between gap-1 text-xs transition-colors ${
                        qPresetKey === 'months'
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 border-emerald-600 dark:border-emerald-500 font-semibold shadow-xs'
                          : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 border-slate-200 dark:border-spesa-border font-medium'
                      }`}
                    >
                      <span className="truncate">+N mesi</span>
                      <span
                        className={`text-[10px] font-mono tabular-nums shrink-0 ${
                          qPresetKey === 'months'
                            ? 'opacity-85'
                            : 'text-slate-400 dark:text-stone-500'
                        }`}
                      >
                        {Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)))}m
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-expanded={showDateTimeRow}
                      {...keepKeyboardProps}
                      onClick={() => {
                        triggerHaptic('light');
                        setShowDateTimeRow((prev) => !prev);
                        restoreKeyboardIfNeeded();
                      }}
                      className={`min-h-[42px] px-2.5 rounded-xl border flex items-center justify-between gap-1 text-xs transition-colors ${
                        showDateTimeRow || qPresetKey === 'custom'
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40 font-semibold'
                          : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 border-slate-200 dark:border-spesa-border font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1 min-w-0">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Data</span>
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                          showDateTimeRow ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Postpone-every-N-months bar */}
                  <div className="rounded-xl border border-slate-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-2 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={qPostponeEnabled}
                        {...keepKeyboardProps}
                        onClick={() => {
                          triggerHaptic('selection');
                          setQPostponeEnabled((prev) => !prev);
                          restoreKeyboardIfNeeded();
                        }}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left text-xs font-medium text-slate-700 dark:text-stone-200"
                      >
                        <FastForward
                          className={`w-3.5 h-3.5 shrink-0 ${
                            qPostponeEnabled
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-slate-400 dark:text-stone-500'
                          }`}
                        />
                        <span className="truncate font-semibold">
                          Posticipabile ogni{' '}
                          {qPostponeEnabled
                            ? `${Math.max(1, Math.min(60, Math.round(Number(qPostponeMonths) || 3)))} mesi`
                            : 'tot mesi'}
                        </span>
                      </button>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={qPostponeEnabled}
                        aria-label="Attiva posticipabile ogni tot mesi"
                        {...keepKeyboardProps}
                        onClick={() => {
                          triggerHaptic('selection');
                          setQPostponeEnabled((prev) => !prev);
                          restoreKeyboardIfNeeded();
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          qPostponeEnabled
                            ? 'bg-sky-600 dark:bg-sky-400'
                            : 'bg-slate-300 dark:bg-spesa-control'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                            qPostponeEnabled ? 'translate-x-4' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                    {(qPostponeEnabled || qPresetKey === 'months') && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[1, 2, 3, 6, 12].map((m) => {
                          const active = Math.round(Number(qPostponeMonths) || 0) === m;
                          return (
                            <button
                              key={`mob-qm-${m}`}
                              type="button"
                              {...keepKeyboardProps}
                              onClick={() => applyQuickMonthsPreset(m)}
                              className={`min-h-[32px] px-2.5 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                                active
                                  ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-stone-950 dark:border-sky-400'
                                  : 'bg-slate-50 dark:bg-spesa-canvas text-slate-700 dark:text-stone-300 border-slate-200 dark:border-spesa-border'
                              }`}
                            >
                              +{m}m
                            </button>
                          );
                        })}
                        <div className="flex items-center gap-1 ml-auto">
                          <input
                            type="number"
                            min={1}
                            max={60}
                            inputMode="numeric"
                            aria-label="Numero di mesi da posticipare"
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
                            className="w-14 h-8 px-2 text-xs text-center font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-lg text-slate-900 dark:text-stone-100"
                          />
                          <span className="text-[11px] text-slate-500 dark:text-stone-400">
                            mesi
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Collapsible Date & Time Picker */}
                  {showDateTimeRow && (
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <label className="space-y-1 block">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                          Data partenza
                        </span>
                        <input
                          type="date"
                          value={normalizeReminderDateIso(qAlertStartDate) || todayIso}
                          onChange={(e) => {
                            setQAlertStartDate(e.target.value);
                            setQPresetKey('custom');
                            setQTargetAtMsOverride(null);
                          }}
                          className="w-full h-10 px-2.5 text-sm bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl font-mono text-slate-900 dark:text-stone-100 dark:[color-scheme:dark]"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                          Ora
                        </span>
                        <input
                          type="time"
                          value={qDueTime}
                          onChange={(e) => {
                            setQDueTime(e.target.value);
                            setQTargetAtMsOverride(null);
                          }}
                          className="w-full h-10 px-2.5 text-sm bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl font-mono text-slate-900 dark:text-stone-100 dark:[color-scheme:dark]"
                        />
                      </label>
                    </div>
                  )}

                  {/* Tier 2: Daily Repeat + Note */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={qRepeatDaily}
                      {...keepKeyboardProps}
                      onClick={() => {
                        triggerHaptic('selection');
                        setQRepeatDaily((prev) => !prev);
                        restoreKeyboardIfNeeded();
                      }}
                      className={`min-h-[42px] px-3 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                        qRepeatDaily
                          ? 'bg-emerald-50/85 dark:bg-emerald-500/12 text-emerald-900 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40 font-semibold'
                          : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-300 border-slate-200 dark:border-spesa-border font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Repeat
                          className={`w-3.5 h-3.5 shrink-0 ${
                            qRepeatDaily
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-stone-500'
                          }`}
                        />
                        <span className="truncate">Ogni giorno</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          qRepeatDaily
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-slate-300 dark:bg-spesa-control'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                            qRepeatDaily ? 'translate-x-3' : 'translate-x-0'
                          }`}
                        />
                      </span>
                    </button>

                    <button
                      type="button"
                      aria-expanded={showNoteInput}
                      {...keepKeyboardProps}
                      onClick={() => {
                        triggerHaptic('light');
                        setShowNoteInput((prev) => !prev);
                        restoreKeyboardIfNeeded();
                      }}
                      className={`min-h-[42px] px-3 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                        showNoteInput || qNotes.trim()
                          ? 'bg-sky-50/85 dark:bg-sky-500/12 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-500/40 font-semibold'
                          : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-300 border-slate-200 dark:border-spesa-border font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Pencil
                          className={`w-3.5 h-3.5 shrink-0 ${
                            showNoteInput || qNotes.trim()
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-slate-400 dark:text-stone-500'
                          }`}
                        />
                        <span className="truncate">
                          {qNotes.trim() ? 'Nota aggiunta' : 'Aggiungi nota'}
                        </span>
                      </span>
                      {qNotes.trim() && (
                        <Check className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      )}
                    </button>
                  </div>

                  {showNoteInput && (
                    <input
                      ref={notesInputRef}
                      type="text"
                      maxLength={240}
                      value={qNotes}
                      onChange={(e) => setQNotes(e.target.value)}
                      placeholder="Nota opzionale (luogo, dettagli, importo...)"
                      className="w-full h-10 px-3 text-base bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 focus:outline-none focus:border-emerald-500"
                    />
                  )}

                  {/* Tier 3: Notification Channels */}
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-stone-400 pl-0.5 shrink-0">
                      <Bell className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                      <span>Avvisa su</span>
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 w-[206px] sm:w-[228px]">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={qNotifyEmail}
                        {...keepKeyboardProps}
                        onClick={() => {
                          triggerHaptic('selection');
                          setQNotifyEmail((prev) => !prev);
                          restoreKeyboardIfNeeded();
                        }}
                        className={`min-h-[34px] px-2.5 rounded-lg border inline-flex items-center justify-between gap-1.5 text-xs transition-colors ${
                          qNotifyEmail
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40 font-semibold'
                            : 'bg-slate-50 dark:bg-spesa-canvas/70 text-slate-400 dark:text-stone-500 border-slate-200/80 dark:border-spesa-border font-medium'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 truncate">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span>Email</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                            qNotifyEmail
                              ? 'bg-sky-600 dark:bg-sky-400'
                              : 'bg-slate-300 dark:bg-spesa-control'
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                              qNotifyEmail ? 'translate-x-3' : 'translate-x-0'
                            }`}
                          />
                        </span>
                      </button>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={qNotifyWhatsapp}
                        {...keepKeyboardProps}
                        onClick={() => {
                          triggerHaptic('selection');
                          setQNotifyWhatsapp((prev) => !prev);
                          restoreKeyboardIfNeeded();
                        }}
                        className={`min-h-[34px] px-2.5 rounded-lg border inline-flex items-center justify-between gap-1.5 text-xs transition-colors ${
                          qNotifyWhatsapp
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40 font-semibold'
                            : 'bg-slate-50 dark:bg-spesa-canvas/70 text-slate-400 dark:text-stone-500 border-slate-200/80 dark:border-spesa-border font-medium'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 truncate">
                          <MessageCircle className="w-3 h-3 shrink-0" />
                          <span>WA</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                            qNotifyWhatsapp
                              ? 'bg-emerald-600 dark:bg-emerald-400'
                              : 'bg-slate-300 dark:bg-spesa-control'
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                              qNotifyWhatsapp ? 'translate-x-3' : 'translate-x-0'
                            }`}
                          />
                        </span>
                      </button>
                    </div>
                  </div>

                  {/* Primary Save CTA when typing */}
                  {drawerQuery.trim() && (
                    <button
                      type="button"
                      disabled={qSaving}
                      onClick={() => void submitQuickReminderFromDrawer()}
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-stone-950 font-semibold text-sm flex items-center justify-between gap-2.5 shadow-sm active:scale-[0.99] transition-all disabled:opacity-50"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Plus className="w-4 h-4 shrink-0 stroke-[2.5]" />
                        <span className="truncate">
                          {qSaving ? 'Salvataggio...' : `Salva "${drawerQuery.trim()}"`}
                        </span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-black/10 dark:bg-stone-950/15 text-[11px] font-mono tabular-nums shrink-0">
                        {qAlertStartDate === todayIso ? 'Oggi' : formatIsoToItDate(qAlertStartDate)}
                        {qDueTime ? ` · ${qDueTime}` : ''}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {/* Live Matches while typing OR Quick Presets when idle */}
              {drawerQuery.trim() ? (
                drawerSearchMatches.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 px-1">
                      Promemoria esistenti ({drawerSearchMatches.length})
                    </div>
                    {drawerSearchMatches.map((entry) => {
                      const { reminder, lifecycle } = entry;
                      return (
                        <div
                          key={`ds-${reminder.id}`}
                          className="min-h-[50px] px-3 py-2 rounded-2xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle/75 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              closeDrawer({ immediate: true });
                              onOpenActionsSheet(entry);
                            }}
                            className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                          >
                            <ReminderCategoryArt reminder={reminder} className="w-8 h-8 shrink-0" />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                                {reminder.title}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate font-mono tabular-nums">
                                {lifecycle.remainingHumanLabel}
                              </div>
                            </div>
                          </button>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                closeDrawer({ immediate: true });
                                onOpenEditForm(reminder);
                              }}
                              aria-label={`Modifica ${reminder.title}`}
                              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-spesa-card text-slate-600 dark:text-stone-300 shrink-0"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : (
                !readOnly &&
                availablePresets.length > 0 &&
                (() => {
                  const drawerPresets = getFeaturedReminderPresets(availablePresets, 6);
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                          Modelli rapidi
                        </span>
                        {availablePresets.length > drawerPresets.length && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer({ immediate: true });
                              setActivePicker('presets');
                            }}
                            className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            Vedi tutti ({availablePresets.length})
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {drawerPresets.map((preset) => (
                          <button
                            key={`dp-${preset.key}`}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer({ immediate: true });
                              if (preset.key === 'amazon_return') {
                                onOpenAmazonReturnModal();
                              } else {
                                onOpenNewForm(preset);
                              }
                            }}
                            className="min-h-[46px] px-2.5 py-2 rounded-xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-subtle/75 text-left flex items-center justify-between gap-1.5 active:scale-[0.97] transition-transform"
                          >
                            <span className="text-xs font-semibold text-slate-800 dark:text-stone-200 line-clamp-2 leading-tight">
                              {preset.label}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        )}

        {/* Always-Mounted Liquid Glass Thumb Capsule */}
        <form
          ref={idleFormRef}
          onSubmit={handleMobileFormSubmit}
          onClick={activateDrawerFromClick}
          onTouchStart={(e) => {
            if (drawerOpen) handleSwipeStart(e, false);
          }}
          onTouchMove={(e) => {
            if (drawerOpen) handleSwipeMove(e, false);
          }}
          onTouchEnd={() => {
            if (drawerOpen) handleSwipeEnd();
          }}
          className={`relative z-10 pointer-events-auto shrink-0 rounded-full backdrop-blur-2xl backdrop-saturate-[190%] transition-all pl-2.5 pr-2 py-1.5 overflow-hidden ${
            drawerOpen
              ? 'w-full bg-gradient-to-b from-white/92 via-white/82 to-white/78 dark:from-spesa-strong/82 dark:via-spesa-subtle/78 dark:to-spesa-card/88 border border-white dark:border-white/[0.26] ring-2 ring-emerald-500/35 dark:ring-emerald-400/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.26),0_4px_14px_-2px_rgba(16,185,129,0.16),inset_0_1.5px_0_rgba(255,255,255,0.98)] dark:shadow-[0_18px_40px_-6px_rgba(0,0,0,0.82),0_4px_14px_-2px_rgba(16,185,129,0.18),inset_0_1.5px_0_rgba(255,255,255,0.22)]'
              : 'w-full max-w-lg mx-auto bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] cursor-text touch-manipulation active:scale-[0.985]'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border transition-colors ${
                drawerOpen
                  ? 'bg-emerald-500/18 dark:bg-emerald-400/22 border-emerald-500/30 dark:border-emerald-300/30 text-emerald-700 dark:text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'bg-sky-500/14 dark:bg-sky-400/20 border-sky-500/25 dark:border-sky-300/25 text-sky-700 dark:text-sky-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
              }`}
              aria-hidden="true"
            >
              <Zap className="w-[16px] h-[16px]" strokeWidth={2.2} />
            </span>

            <input
              ref={inputRef}
              type="text"
              size={1}
              enterKeyHint="done"
              maxLength={80}
              value={drawerQuery}
              onFocus={() => {
                if (!drawerOpen || isClosingDrawer) openDrawer();
              }}
              onChange={(e) => {
                if (!drawerOpen || isClosingDrawer) openDrawer();
                setDrawerQuery(e.target.value);
              }}
              placeholder={
                readOnly ? 'Cerca promemoria, scadenze...' : 'Nuovo promemoria'
              }
              className="w-0 flex-1 min-w-0 min-h-[38px] bg-transparent text-base text-slate-900 dark:text-stone-50 placeholder:text-slate-600/85 dark:placeholder:text-stone-200/80 font-medium focus:outline-none"
            />

            {drawerQuery && (
              <button
                type="button"
                data-bar-action="true"
                aria-label="Svuota testo"
                {...keepKeyboardProps}
                onClick={(e) => {
                  e.stopPropagation();
                  setDrawerQuery('');
                  inputRef.current?.focus({ preventScroll: true });
                }}
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-stone-300 dark:hover:text-white rounded-full shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            {!readOnly && !drawerOpen && (
              <button
                type="button"
                data-bar-action="true"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  onOpenNewForm();
                }}
                aria-label="Nuovo promemoria completo"
                title="Nuovo promemoria completo"
                className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-slate-900/8 hover:bg-slate-900/14 dark:bg-white/14 dark:hover:bg-white/22 text-slate-700 dark:text-stone-100 active:scale-95 transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );

  // ==================== UNIFIED BOTTOM SHEETS (CATEGORY / SETTINGS / PRESETS) ====================
  const pickerPortalNode = activePicker ? (
    <SwipeableSheet
      onDismiss={() => setActivePicker(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel={
        activePicker === 'category'
          ? 'Filtra promemoria'
          : activePicker === 'settings'
            ? 'Impostazioni Promemoria'
            : 'Modelli pronti'
      }
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {activePicker === 'settings' ? (
            <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : activePicker === 'presets' ? (
            <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
          ) : (
            <ListFilter className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
          )}
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            {activePicker === 'category'
              ? 'Filtra promemoria'
              : activePicker === 'settings'
                ? 'Impostazioni Promemoria'
                : 'Modelli pronti & Nuovo'}
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setActivePicker(null)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-4">
        {activePicker === 'category' ? (
          <>
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Viste rapide
              </div>
              {(
                [
                  { id: 'all' as const, label: 'Tutti i promemoria', count: activeCount },
                  {
                    id: 'in_scadenza' as const,
                    label: 'In scadenza / urgenti',
                    count: warningItems.length,
                  },
                  {
                    id: 'preferiti' as const,
                    label: 'Con documenti preferiti',
                    count: favoriteCount,
                  },
                  {
                    id: 'rapidi' as const,
                    label: 'Solo promemoria rapidi',
                    count: quickActiveCount,
                  },
                  { id: 'completati' as const, label: 'Completati / archivio', count: completedCount },
                ]
              ).map((opt) => {
                const active = filterCategory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onChangeFilterCategory(opt.id);
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[48px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
                        {opt.count}
                      </span>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Per categoria
              </div>
              {(Object.keys(REMINDER_CATEGORY_META) as ReminderCategory[]).map((cat) => {
                const active = filterCategory === cat;
                const meta = REMINDER_CATEGORY_META[cat];
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onChangeFilterCategory(cat);
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[48px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                    }`}
                  >
                    <span className="truncate">{meta.label}</span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
                        {categoryCounts[cat] || 0}
                      </span>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : activePicker === 'settings' ? (
          <>
            {/* Azioni rapide & Modelli */}
            {!readOnly && (
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  Creazione rapida
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setActivePicker('presets');
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                        <Sparkles className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          Modelli pronti casa e auto
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          {availablePresets.length} modelli disponibili
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setActivePicker(null);
                      onOpenNewForm();
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <Plus className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          Nuovo promemoria completo
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          Durata, preavviso, allegati e rinnovi
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* Visualizzazione */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Visualizzazione
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                <div className="px-3.5 py-3 space-y-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                      {layoutMode === 'grid' ? (
                        <LayoutGrid className="w-[18px] h-[18px]" />
                      ) : (
                        <List className="w-[18px] h-[18px]" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Formato promemoria
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Griglia compatta o elenco dettagliato
                      </div>
                    </div>
                  </div>

                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                    role="group"
                    aria-label="Formato visualizzazione promemoria"
                  >
                    <button
                      type="button"
                      onClick={() => changeLayoutMode('grid')}
                      aria-pressed={layoutMode === 'grid'}
                      className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                        layoutMode === 'grid'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <LayoutGrid className="w-4 h-4 shrink-0" />
                      <span>Griglia</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => changeLayoutMode('list')}
                      aria-pressed={layoutMode === 'list'}
                      className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                        layoutMode === 'list'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <List className="w-4 h-4 shrink-0" />
                      <span>Elenco</span>
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={groupByUrgency}
                  onClick={toggleGroupByUrgency}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        groupByUrgency
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Layers className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Raggruppa per urgenza
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Separa scadenze vicine e promemoria attivi
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      groupByUrgency
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        groupByUrgency ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {/* Ordina promemoria */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Ordina promemoria
              </div>
              <div className="space-y-1.5">
                {REMINDER_SORT_OPTIONS.map((opt) => {
                  const active = sort.key === opt.key;
                  const effectiveDir = active ? sort.dir : opt.defaultDir;
                  const dirLabel = effectiveDir === 'asc' ? opt.ascLabel : opt.descLabel;

                  return (
                    <div
                      key={opt.key}
                      className={`w-full min-h-[48px] pl-3.5 pr-2 rounded-2xl flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                          : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setSort({ key: opt.key, dir: effectiveDir });
                        }}
                        className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left"
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && (
                          <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          const nextDir = active
                            ? sort.dir === 'asc'
                              ? 'desc'
                              : 'asc'
                            : effectiveDir === 'asc'
                              ? 'desc'
                              : 'asc';
                          setSort({ key: opt.key, dir: nextDir });
                        }}
                        className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                          active
                            ? 'bg-white/90 dark:bg-spesa-card text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35'
                            : 'text-slate-500 dark:text-stone-400'
                        }`}
                      >
                        {effectiveDir === 'asc' ? (
                          <ArrowUp className="w-3 h-3 shrink-0" />
                        ) : (
                          <ArrowDown className="w-3 h-3 shrink-0" />
                        )}
                        <span>{dirLabel}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-2.5">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  setActivePicker(null);
                  onOpenNewForm();
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 text-white dark:text-stone-950 font-bold text-sm flex items-center justify-center gap-2 shadow-xs"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Nuovo promemoria personalizzato</span>
              </button>
            )}

            {(() => {
              const presentGroups = REMINDER_PRESET_GROUPS.filter((grp) =>
                availablePresets.some((p) => p.group === grp)
              );
              const qNorm = presetSearch.trim().toLowerCase();
              const filteredPresets = availablePresets.filter((p) => {
                if (presetGroupFilter !== 'all' && p.group !== presetGroupFilter) return false;
                if (qNorm) {
                  const hay =
                    `${p.label} ${p.description} ${p.group} ${p.intervalBadge}`.toLowerCase();
                  if (!hay.includes(qNorm)) return false;
                }
                return true;
              });

              return (
                <>
                  <div className="space-y-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="search"
                        value={presetSearch}
                        onChange={(e) => setPresetSearch(e.target.value)}
                        placeholder="Cerca modello auto (es. GPL, gomme, freni...)"
                        className="w-full min-h-[42px] pl-9 pr-3 py-1.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas text-slate-900 dark:text-stone-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>

                    <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
                      <button
                        type="button"
                        onClick={() => setPresetGroupFilter('all')}
                        className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                          presetGroupFilter === 'all'
                            ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                            : 'bg-slate-100 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                        }`}
                      >
                        Tutti ({availablePresets.length})
                      </button>
                      {presentGroups.map((grp) => (
                        <button
                          key={grp}
                          type="button"
                          onClick={() => setPresetGroupFilter(grp)}
                          className={`min-h-[34px] px-3 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            presetGroupFilter === grp
                              ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                              : 'bg-slate-100 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                          }`}
                        >
                          {grp}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredPresets.map((preset) => (
                    <button
                      key={`m-preset-${preset.key}`}
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        triggerHaptic('light');
                        setActivePicker(null);
                        if (preset.key === 'amazon_return') {
                          onOpenAmazonReturnModal();
                        } else {
                          onOpenNewForm(preset);
                        }
                      }}
                      className="w-full min-h-[56px] px-3.5 py-2.5 rounded-2xl border border-slate-200/80 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-left flex items-center justify-between gap-2.5 active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                          {preset.label}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                          {preset.group} · {preset.intervalBadge}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-stone-400 truncate">
                          {preset.description}
                        </span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                    </button>
                  ))}
                </>
              );
            })()}
          </div>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  const shouldRenderGrouped =
    groupByUrgency && filterCategory === 'all' && mobileFilteredItems.length > 0;

  return (
    <div
      className={`md:hidden space-y-3.5 ${
        drawerOpen ? 'pb-[70dvh]' : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]'
      }`}
    >
      {/* ==================== CLEAN NATIVE MOBILE HEADER (MATCHING SPESA) ==================== */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            Promemoria
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActivePicker('category');
              }}
              aria-label={`Filtro promemoria: ${activeCategoryLabel}. Tocca per cambiare`}
              className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all ${
                filterCategory !== 'all'
                  ? 'border-sky-300/85 dark:border-sky-500/40 bg-sky-50/90 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                  : 'border-slate-200/95 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]'
              }`}
            >
              {filterCategory === 'all' ? (
                <ListFilter className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              ) : (
                <Tag className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate max-w-[100px]">{activeCategoryLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70 shrink-0" />
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActivePicker('presets');
                }}
                aria-label="Modelli pronti"
                title="Modelli pronti"
                className="w-11 h-11 rounded-xl border border-amber-300/75 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
              >
                <Sparkles className="w-[18px] h-[18px]" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActivePicker('settings');
              }}
              aria-label="Impostazioni Promemoria"
              className="w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
            >
              <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            </button>
          </div>
        </div>

        <div className="text-xs text-slate-500 dark:text-stone-400 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 tabular-nums px-0.5">
          <span className="font-semibold text-slate-700 dark:text-stone-200">
            {activeCount} attivi
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              warningItems.length > 0 ? 'font-semibold text-amber-700 dark:text-amber-300' : undefined
            }
          >
            {warningItems.length} in scadenza
          </span>
          <span aria-hidden="true">·</span>
          <span className="text-sky-700 dark:text-sky-300 font-medium">
            {quickActiveCount} rapidi
          </span>
          {carProfile.currentKm ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{carProfile.currentKm.toLocaleString('it-IT')} km</span>
            </>
          ) : null}
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Promemoria"
        warmSurface
        unlockedFeatures={[
          'Crea promemoria rapidi in 1 tocco e monitora scadenze auto o casa',
          'Segna completato con una mano o rimanda di 1 ora',
        ]}
      />

      {notice && (
        <div
          role={notice.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-2xl border px-3 py-2 text-xs flex items-center justify-between gap-2 ${
            notice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
              : notice.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
          }`}
        >
          <span className="leading-snug">{notice.text}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissNotice}
            className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {(notifyConfig.whatsappBotStatus === 'paused' ||
        notifyConfig.whatsappBotStatus === 'error') && (
        <section
          role="alert"
          className="rounded-2xl border border-rose-300 dark:border-rose-500/45 bg-rose-50/95 dark:bg-rose-950/35 p-3 space-y-2"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-900 dark:text-rose-100">
            <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="truncate">
              {notifyConfig.whatsappBotStatus === 'paused'
                ? `Bot WA CallMeBot in pausa (HTTP ${notifyConfig.whatsappBotLastErrorHttp || 208})`
                : 'Errore notifiche WhatsApp'}
            </span>
          </div>
          {!readOnly && (
            <div className="flex flex-wrap items-center gap-1.5">
              {notifyConfig.whatsappBotStatus === 'paused' && (
                <a
                  href={notifyConfig.whatsappBotResumeUrl || 'https://wa.me/34644992698?text=Resume'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-white bg-emerald-600 rounded-xl"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>1. Resume WA</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
              <button
                type="button"
                disabled={verifyingWhatsappBot}
                onClick={() => void onVerifyWhatsappBot()}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-white bg-rose-600 rounded-xl disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifyingWhatsappBot ? 'animate-spin' : ''}`} />
                <span>{verifyingWhatsappBot ? 'Verifica...' : '2. Verifica'}</span>
              </button>
              <button
                type="button"
                disabled={savingCfg}
                onClick={() => void onClearWhatsappBotAlert()}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-rose-800 dark:text-rose-200 bg-white/85 dark:bg-spesa-card border border-rose-200 dark:border-rose-500/35 rounded-xl"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Risolto</span>
              </button>
            </div>
          )}
        </section>
      )}

      {triggeredQuickItems.length > 0 && (
        <section
          role="status"
          className="rounded-2xl border border-amber-400/80 dark:border-amber-400/50 bg-gradient-to-b from-amber-50/95 to-amber-100/55 dark:from-amber-950/45 dark:to-amber-900/45 shadow-[0_4px_12px_-3px_rgba(245,158,11,0.16),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(253,230,138,0.12)] p-3 space-y-2"
        >
          <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-100">
            <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {triggeredQuickItems.length}{' '}
              {triggeredQuickItems.length === 1 ? 'rapido attivo adesso' : 'rapidi attivi adesso'}
            </span>
          </div>
          <div className="divide-y divide-amber-200/80 dark:divide-amber-500/20">
            {triggeredQuickItems.map(({ reminder, lifecycle }) => (
              <div
                key={`mob-trig-${reminder.id}`}
                className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-stone-100 truncate">
                    {reminder.title}
                  </div>
                  <div className="text-[11px] text-amber-800 dark:text-amber-200/90 font-mono truncate">
                    {lifecycle.remainingHumanLabel}
                  </div>
                </div>
                {!readOnly && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => void handleOneTapSnooze(reminder, e)}
                      className="min-h-[38px] px-2.5 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-spesa-card border border-slate-300 dark:border-spesa-border-strong rounded-xl active:scale-95"
                    >
                      +1h
                    </button>
                    <button
                      type="button"
                      onClick={(e) => void handleOneTapPrimary(reminder, e)}
                      className="min-h-[38px] px-3 text-xs font-bold text-white dark:text-stone-950 bg-emerald-600 dark:bg-emerald-500 rounded-xl inline-flex items-center gap-1 active:scale-95"
                    >
                      {reminder.postponeMonths && reminder.postponeMonths > 0 ? (
                        <>
                          <FastForward className="w-3.5 h-3.5" />
                          <span>Fatto +{reminder.postponeMonths}m</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Fatto</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ==================== REMINDER LIST / GRID ==================== */}
      <section className="space-y-3">
        {mobileFilteredItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/80 dark:bg-spesa-card/65 px-4 py-8 text-center space-y-2.5">
            <Bell className="w-7 h-7 text-slate-400 dark:text-stone-500 mx-auto" />
            <p className="text-xs font-medium text-slate-600 dark:text-stone-300">
              Nessun promemoria in questa vista.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {filterCategory !== 'all' ? (
                <button
                  type="button"
                  onClick={() => onChangeFilterCategory('all')}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold"
                >
                  Mostra tutti
                </button>
              ) : (
                completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeFilterCategory('completati')}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 text-xs font-semibold"
                  >
                    Vedi completati ({completedCount})
                  </button>
                )
              )}
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    openDrawer();
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Nuovo promemoria</span>
                </button>
              )}
            </div>
          </div>
        ) : shouldRenderGrouped ? (
          <div className="space-y-3.5">
            {urgentGroupItems.length > 0 && (
              <div className="space-y-2">
                {renderGroupHeader(
                  'In scadenza e urgenti',
                  urgentGroupItems.length,
                  'text-amber-700 dark:text-amber-300'
                )}
                {renderCardsBlock(urgentGroupItems)}
              </div>
            )}

            {regularActiveGroupItems.length > 0 && (
              <div className="space-y-2">
                {renderGroupHeader(
                  'Promemoria attivi',
                  regularActiveGroupItems.length,
                  'text-slate-600 dark:text-stone-300'
                )}
                {renderCardsBlock(regularActiveGroupItems)}
              </div>
            )}
          </div>
        ) : (
          renderCardsBlock(mobileFilteredItems)
        )}

        {filterCategory === 'all' && mobileCompletedItems.length > 0 && (
          <div className="pt-1 space-y-2">
            <div className="h-px bg-slate-200/90 dark:bg-spesa-subtle" role="separator" />
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setCompletedExpanded((prev) => !prev);
              }}
              aria-expanded={completedExpanded}
              className="w-full min-h-[44px] px-0.5 py-1.5 flex items-center justify-between gap-2 text-left active:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0 transition-transform duration-200 ${
                    completedExpanded ? 'rotate-180' : ''
                  }`}
                />
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-700 dark:text-stone-200 truncate tabular-nums">
                  Promemoria completati ({mobileCompletedItems.length})
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-stone-400 shrink-0">
                {completedExpanded ? 'Chiudi' : 'Mostra'}
              </span>
            </button>

            {completedExpanded && renderCardsBlock(mobileCompletedItems)}
          </div>
        )}
      </section>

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
            setOpenAttachmentsIds((prev) => ({ ...prev, [target.id]: true }));
            void onAttachQuietanza(target, file);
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
          if (file && target && onAttachDocument) {
            setOpenAttachmentsIds((prev) => ({ ...prev, [target.id]: true }));
            void onAttachDocument(target, file);
          }
        }}
      />

      {typeof document !== 'undefined'
        ? createPortal(bottomDockPortalNode, document.body)
        : bottomDockPortalNode}
      {pickerPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(pickerPortalNode, document.body)
          : pickerPortalNode)}
    </div>
  );
}
