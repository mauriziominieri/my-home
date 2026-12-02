import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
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
  Clock,
  Download,
  Euro,
  ExternalLink,
  FileText,
  Gauge,
  GripVertical,
  History,
  Image as ImageIcon,
  Landmark,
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
  Send,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  Unlink,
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
  computeLocalTargetMs,
  formatIsoToItDate,
  formatReminderPaidEur,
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
  ReminderLifecycleInfo,
  ReminderPresetGroup,
  ReminderTemplatePreset,
} from '../utils/remindersStore';
import {
  inferSmartCarCategoryForQuickReminder,
  isCarRelatedReminder,
} from '../utils/crossModuleSync';
import { formatFileSize, resolveDocumentDisplayFileName } from '../utils/documentVault';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import {
  BatteryCellVisual,
  EnrichedReminderEntry,
  getBatteryCapacityMeta,
  resolveReminderQuietanza,
} from './RemindersView';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { SwipeableSheet } from './SwipeableSheet';
import { useReorderableSections } from '../hooks/useReorderableSections';

export type ReminderFilterTab =
  | 'all'
  | ReminderCategory
  | 'in_scadenza'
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

const SEGMENT_FILTERS = ['all', 'in_scadenza', 'rapidi', 'completati'] as const;
type SegmentFilterId = (typeof SEGMENT_FILTERS)[number];

type RemindersMobileSectionId =
  | 'callmebot_banner'
  | 'triggered_banner'
  | 'daily_digest'
  | 'reminders_list';

const DEFAULT_REMINDERS_MOBILE_SECTIONS: readonly RemindersMobileSectionId[] = [
  'callmebot_banner',
  'triggered_banner',
  'daily_digest',
  'reminders_list',
];

const SEGMENT_LABELS: Record<SegmentFilterId, string> = {
  all: 'Tutti',
  in_scadenza: 'Scadenze',
  rapidi: 'Rapidi',
  completati: 'Fatti',
};

const MOBILE_SORT_OPTIONS: Array<{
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

function buildWhatsAppUrl(phoneRaw: string | undefined, text: string): string {
  const digits = (phoneRaw || '').replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(text);
  return digits ? `https://wa.me/${digits}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

interface RemindersMobileViewProps {
  reminders: HomeReminderRecord[];
  enrichedReminders: EnrichedReminderEntry[];
  warningItems: EnrichedReminderEntry[];
  dueTodayItems: EnrichedReminderEntry[];
  triggeredQuickItems: EnrichedReminderEntry[];
  digestBody: string;
  notifyConfig: ReminderNotificationConfig;
  carProfile: CarProfile;
  carDocuments: HomeDocumentRecord[];
  allDocuments?: HomeDocumentRecord[];
  uploadingQuietanzaId: string | null;
  uploadingDocReminderId?: string | null;
  downloadingAttachmentKey?: string | null;
  todayIso: string;
  readOnly: boolean;
  isGmailConnected: boolean;
  sendingEmail: boolean;
  sendingWhatsappBot: boolean;
  verifyingWhatsappBot: boolean;
  savingCfg: boolean;
  notice: { tone: 'ok' | 'err' | 'info'; text: string } | null;
  onDismissNotice: () => void;
  filterCategory: ReminderFilterTab;
  onChangeFilterCategory: (next: ReminderFilterTab) => void;
  onSignIn?: () => void;
  onOpenCar?: () => void;
  onOpenDocuments?: () => void;
  onOpenNewForm: (preset?: ReminderTemplatePreset, prefillTitle?: string) => void;
  onOpenAmazonReturnModal: () => void;
  onOpenEditForm: (item: HomeReminderRecord) => void;
  onOpenActionsSheet: (entry: EnrichedReminderEntry) => void;
  onAddQuickReminder: (payload: Omit<HomeReminderRecord, 'id'>) => Promise<void>;
  onQuickAddPreset: (preset: ReminderTemplatePreset) => void | Promise<void>;
  onCompleteQuickToday: (item: HomeReminderRecord) => Promise<void>;
  onSnoozeQuickOneHour: (item: HomeReminderRecord) => Promise<void>;
  onRenewCycle: (item: HomeReminderRecord) => Promise<void>;
  onRequestRenewCarInsurance: (item: HomeReminderRecord) => void;
  onAttachQuietanza: (item: HomeReminderRecord, file: File) => Promise<void>;
  onPreviewQuietanza: (item: HomeReminderRecord) => void;
  onUnlinkQuietanza?: (item: HomeReminderRecord) => Promise<void>;
  onRequestDeleteQuietanza: (item: HomeReminderRecord) => void;
  onAttachDocument?: (item: HomeReminderRecord, file: File) => Promise<void>;
  onPreviewLinkedDoc?: (item: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onDownloadAttachment?: (item: HomeReminderRecord, doc?: HomeDocumentRecord) => Promise<void>;
  onUnlinkLinkedDoc?: (item: HomeReminderRecord, doc: HomeDocumentRecord) => Promise<void>;
  onRequestDeleteLinkedDoc?: (item: HomeReminderRecord, doc: HomeDocumentRecord) => void;
  onToggleCompleted: (item: HomeReminderRecord) => Promise<void>;
  onRestoreReminderSnapshot: (snapshot: HomeReminderRecord) => Promise<void>;
  onSendEmailNow: () => Promise<void>;
  onSendCallMeBotWhatsapp: () => Promise<void>;
  onVerifyWhatsappBot: () => Promise<void>;
  onClearWhatsappBotAlert: () => Promise<void>;
  onMarkNotifiedToday: (reminderIds: string[]) => Promise<void>;
}

export function RemindersMobileView({
  reminders,
  enrichedReminders,
  warningItems,
  dueTodayItems,
  triggeredQuickItems,
  digestBody,
  notifyConfig,
  carProfile,
  carDocuments,
  allDocuments = [],
  uploadingQuietanzaId,
  uploadingDocReminderId = null,
  downloadingAttachmentKey = null,
  todayIso,
  readOnly,
  isGmailConnected,
  sendingEmail,
  sendingWhatsappBot,
  verifyingWhatsappBot,
  savingCfg,
  notice,
  onDismissNotice,
  filterCategory,
  onChangeFilterCategory,
  onSignIn,
  onOpenCar,
  onOpenDocuments,
  onOpenNewForm,
  onOpenAmazonReturnModal,
  onOpenEditForm,
  onOpenActionsSheet,
  onAddQuickReminder,
  onQuickAddPreset,
  onCompleteQuickToday,
  onSnoozeQuickOneHour,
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
  onToggleCompleted,
  onRestoreReminderSnapshot,
  onSendEmailNow,
  onSendCallMeBotWhatsapp,
  onVerifyWhatsappBot,
  onClearWhatsappBotAlert,
  onMarkNotifiedToday,
}: RemindersMobileViewProps) {
  const [sort, setSort] = useState<ReminderMobileSortState>({
    key: 'urgency',
    dir: 'asc',
  });
  const [openAttachmentsIds, setOpenAttachmentsIds] = useState<Record<string, boolean>>({});
  const [activePicker, setActivePicker] = useState<'category' | 'sort' | 'presets' | null>(null);
  const [presetGroupFilter, setPresetGroupFilter] = useState<'all' | ReminderPresetGroup>('all');
  const [presetSearch, setPresetSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerQuery, setDrawerQuery] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);
  const [qNotes, setQNotes] = useState('');
  const [qPresetKey, setQPresetKey] = useState<
    '1h' | '3h' | '6h' | '12h' | 'tomorrow' | 'custom'
  >('tomorrow');
  const [qAlertStartDate, setQAlertStartDate] = useState(() => addDaysToIso(todayIso, 1));
  const [qDueTime, setQDueTime] = useState('09:00');
  const [qTargetAtMsOverride, setQTargetAtMsOverride] = useState<number | null>(null);
  const [qRepeatDaily, setQRepeatDaily] = useState(false);
  const [qNotifyEmail, setQNotifyEmail] = useState(false);
  const [qNotifyWhatsapp, setQNotifyWhatsapp] = useState(true);
  const [showDateTimeRow, setShowDateTimeRow] = useState(false);
  const [qSaving, setQSaving] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const [undoToast, setUndoToast] = useState<ReminderUndoToast | null>(null);
  const [showDigestActionsWhenHandled, setShowDigestActionsWhenHandled] = useState(false);

  // Smooth swipe-to-dismiss & 60fps visualViewport tracking (matching GroceryMobileView)
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [dragSliderPos, setDragSliderPos] = useState<number | null>(null);
  const [isSlidingSeg, setIsSlidingSeg] = useState(false);
  const [segDetentPulse, setSegDetentPulse] = useState(false);

  const portalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const notesInputRef = useRef<HTMLInputElement | null>(null);
  const focusedInputKindRef = useRef<'title' | 'notes' | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef<number>(0);
  const segTrackRef = useRef<HTMLDivElement | null>(null);
  const segDragRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
    lastIdx: number;
  } | null>(null);
  const segPointerHandledAtRef = useRef<number>(0);
  const segDetentTimerRef = useRef<number | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);
  const undoTimerRef = useRef<number | null>(null);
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
      if (segDetentTimerRef.current !== null) window.clearTimeout(segDetentTimerRef.current);
      if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    };
  }, []);

  function makeLongPressHandlers(itemKey: string, onLongPressAction: () => void) {
    if (readOnly) return {};
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if ((e.target as HTMLElement).closest('button[data-no-longpress="true"], a[data-no-longpress="true"]')) {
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

  function showSheetToast(text: string) {
    setSheetNotice(text);
    if (noticeTimerRef.current !== null) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setSheetNotice(null);
    }, 2200);
  }

  function triggerUndoToast(label: string, previous: HomeReminderRecord) {
    setUndoToast({ id: previous.id, label, previous });
    if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast(null);
      undoTimerRef.current = null;
    }, 4500);
  }

  // Sync visualViewport directly to the portal DOM node via rAF for 60/120fps iPhone keyboard support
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

    const vv = window.visualViewport;
    if (!vv) return;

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
      setDrawerOpen(true);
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

  function activateDrawerFromClick(e: React.MouseEvent<HTMLFormElement>) {
    if (drawerOpen) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[data-bar-action="true"]')) return;
    triggerHaptic('light');
    setDrawerOpen(true);
    inputRef.current?.focus({ preventScroll: true });
  }

  function closeDrawer() {
    inputRef.current?.blur();
    setDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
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

  // Preserve software keyboard focus on iOS/Android when tapping drawer action buttons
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

  // Quick timing presets
  function applyQuickHoursPreset(
    hours: number,
    presetKey: '1h' | '3h' | '6h' | '12h'
  ) {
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
        const hrs = qPresetKey === '1h' ? 1 : qPresetKey === '3h' ? 3 : qPresetKey === '6h' ? 6 : 12;
        const targetDt = new Date(Date.now() + hrs * 3_600_000);
        setQAlertStartDate(toLocalIsoDate(targetDt));
        setQDueTime(formatTimeHHMM(targetDt));
        setQTargetAtMsOverride(targetDt.getTime());
      } else if (qPresetKey === 'tomorrow') {
        setQAlertStartDate(addDaysToIso(todayIso, 1));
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
      if (!drawerQuery.trim()) setDrawerOpen(false);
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

  const {
    sectionOrder: mobileSectionOrder,
    dragState: mobileDragState,
    dragInitialIndexRef: mobileDragInitialIndexRef,
    dragSlotPitch: mobileDragSlotPitch,
    setVisibleIds: setVisibleMobileIds,
    getSectionRef,
    getDragSlotRef,
    getHeaderHoldProps,
  } = useReorderableSections<RemindersMobileSectionId>(
    'myhome_reminders_mobile_section_order_v1',
    DEFAULT_REMINDERS_MOBILE_SECTIONS
  );

  const visibleMobileSections = mobileSectionOrder.filter((secId) => {
    switch (secId) {
      case 'callmebot_banner':
        return (
          notifyConfig.whatsappBotStatus === 'paused' ||
          notifyConfig.whatsappBotStatus === 'error'
        );
      case 'triggered_banner':
        return triggeredQuickItems.length > 0;
      case 'daily_digest':
        return warningItems.length > 0;
      case 'reminders_list':
        return true;
    }
  });

  useEffect(() => {
    setVisibleMobileIds(visibleMobileSections);
  }, [visibleMobileSections, setVisibleMobileIds]);

  const mobileSectionMetaMap: Record<RemindersMobileSectionId, DragOverlaySectionMeta> = {
    callmebot_banner: {
      title: 'Stato Bot WhatsApp',
      subtitle: 'Avviso CallMeBot',
      icon: <ShieldAlert className="w-4 h-4" />,
      iconSurfaceClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400',
    },
    triggered_banner: {
      title: 'Rapidi attivi adesso',
      count: triggeredQuickItems.length,
      icon: <Zap className="w-4 h-4" />,
      iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    daily_digest: {
      title: 'Avviso giornaliero scadenze',
      count: warningItems.length,
      icon: <CheckCircle2 className="w-4 h-4" />,
      iconSurfaceClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-400',
    },
    reminders_list: {
      title: 'Elenco Promemoria',
      count: mobileFilteredItemsLengthHint(activeCount, warningItems.length),
      icon: <Bell className="w-4 h-4" />,
      iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
    },
  };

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
      if (
        filterCategory === 'in_scadenza' &&
        !(lifecycle.isInWarningWindow || lifecycle.isOverdue || lifecycle.isQuickTriggered)
      ) {
        return false;
      }
      if (filterCategory === 'rapidi' && (!reminder.isQuick || reminder.completed)) {
        return false;
      }
      if (filterCategory === 'completati' && !reminder.completed) {
        return false;
      }
      if (
        filterCategory !== 'all' &&
        filterCategory !== 'in_scadenza' &&
        filterCategory !== 'rapidi' &&
        filterCategory !== 'completati' &&
        (reminder.category !== filterCategory || reminder.completed)
      ) {
        return false;
      }
      if (q) {
        const catLabel = REMINDER_CATEGORY_META[reminder.category]?.label || '';
        const haystack = [
          reminder.title,
          reminder.notes,
          catLabel,
          reminder.isQuick ? 'promemoria rapido' : '',
          reminder.repeatDaily ? 'ripeti ogni giorno giornaliero' : '',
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
    return [...filtered].sort((a, b) => {
      if (sort.key === 'urgency') {
        if (a.reminder.completed !== b.reminder.completed) {
          return a.reminder.completed ? -1 : 1;
        }
        return b.lifecycle.remainingDays - a.lifecycle.remainingDays;
      }
      if (sort.key === 'due_date') {
        const aVal = a.reminder.isQuick && a.reminder.targetAtMs
          ? a.reminder.targetAtMs
          : a.lifecycle.remainingDays * 86_400_000;
        const bVal = b.reminder.isQuick && b.reminder.targetAtMs
          ? b.reminder.targetAtMs
          : b.lifecycle.remainingDays * 86_400_000;
        return (aVal - bVal) * dirMult;
      }
      if (sort.key === 'progress') {
        return (a.lifecycle.effectiveProgressPct - b.lifecycle.effectiveProgressPct) * dirMult;
      }
      return a.reminder.title.localeCompare(b.reminder.title, 'it', { sensitivity: 'base' }) * dirMult;
    });
  }, [enrichedReminders, filterCategory, drawerOpen, drawerQuery, sort]);

  // Live search matches inside the bottom drawer when typing
  const drawerSearchMatches = useMemo(() => {
    const q = drawerQuery.trim().toLowerCase();
    if (!q) return [];
    return enrichedReminders
      .filter(({ reminder, lifecycle }) => {
        const haystack = [
          reminder.title,
          reminder.notes,
          REMINDER_CATEGORY_META[reminder.category]?.label,
          lifecycle.remainingHumanLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      })
      .slice(0, 6);
  }, [drawerQuery, enrichedReminders]);

  // Sliding bottom segmented control state
  const currentSegIdx = SEGMENT_FILTERS.indexOf(filterCategory as SegmentFilterId);
  const effectiveSegIdx = currentSegIdx >= 0 ? currentSegIdx : 0;
  const isSegmentSelected = currentSegIdx >= 0;
  const displaySliderPos = dragSliderPos !== null ? dragSliderPos : effectiveSegIdx;
  const highlightedSliderIdx = Math.min(3, Math.max(0, Math.round(displaySliderPos)));

  function getSegmentPillClass(idx: number): string {
    if (!isSegmentSelected && dragSliderPos === null) {
      return 'bg-slate-600 dark:bg-slate-600 shadow-xs';
    }
    if (idx === 1) {
      return 'bg-amber-500 dark:bg-amber-500 shadow-[0_4px_14px_-2px_rgba(245,158,11,0.5)]';
    }
    if (idx === 2) {
      return 'bg-sky-600 dark:bg-sky-500 shadow-[0_4px_14px_-2px_rgba(14,165,233,0.5)]';
    }
    if (idx === 3) {
      return 'bg-emerald-600 dark:bg-emerald-500 shadow-[0_4px_14px_-2px_rgba(16,185,129,0.5)]';
    }
    return 'bg-slate-900 dark:bg-white shadow-[0_4px_14px_-2px_rgba(15,23,42,0.3)]';
  }

  function computeSegFraction(clientX: number): { frac: number; idx: number } {
    const rect = segTrackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return { frac: effectiveSegIdx, idx: effectiveSegIdx };
    }
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const frac = Math.max(0, Math.min(3, rel * 4 - 0.5));
    const idx = Math.max(0, Math.min(3, Math.floor(rel * 4)));
    return { frac, idx };
  }

  function pulseSegDetent() {
    setSegDetentPulse(true);
    if (segDetentTimerRef.current !== null) window.clearTimeout(segDetentTimerRef.current);
    segDetentTimerRef.current = window.setTimeout(() => {
      setSegDetentPulse(false);
      segDetentTimerRef.current = null;
    }, 110);
  }

  function handleSegPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic
    }
    segDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
      lastIdx: effectiveSegIdx,
    };
  }

  function handleSegPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = segDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = Math.abs(e.clientX - drag.startX);
    if (!drag.moved && dx < 6) return;

    if (!drag.moved) {
      drag.moved = true;
      setIsSlidingSeg(true);
    }

    const { frac, idx } = computeSegFraction(e.clientX);
    setDragSliderPos(frac);
    if (idx !== drag.lastIdx) {
      drag.lastIdx = idx;
      triggerHaptic('selection');
      pulseSegDetent();
      onChangeFilterCategory(SEGMENT_FILTERS[idx]);
    }
  }

  function finishSegPointer(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const drag = segDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (!cancelled && drag.moved) {
      segPointerHandledAtRef.current = Date.now();
      const { idx } = computeSegFraction(e.clientX);
      if (idx !== drag.lastIdx) {
        triggerHaptic('selection');
        pulseSegDetent();
        onChangeFilterCategory(SEGMENT_FILTERS[idx]);
      }
    }

    segDragRef.current = null;
    setIsSlidingSeg(false);
    setDragSliderPos(null);
  }

  // Primary 1-tap action with haptic + undo toast
  async function handleOneTapPrimary(reminder: HomeReminderRecord, e: React.MouseEvent) {
    e.stopPropagation();
    if (readOnly) return;
    if (reminder.renewable && isCarInsuranceReminder(reminder)) {
      triggerHaptic('selection');
      onRequestRenewCarInsurance(reminder);
      return;
    }
    const snapshot = { ...reminder };
    triggerHaptic('success');

    if (reminder.isQuick && reminder.repeatDaily && !reminder.completed) {
      await onCompleteQuickToday(reminder);
      triggerUndoToast(`"${reminder.title}" fatto oggi`, snapshot);
      return;
    }
    if (reminder.renewable) {
      const renewMeta = getReminderRenewButtonMeta(reminder);
      await onRenewCycle(reminder);
      triggerUndoToast(`"${reminder.title}" ${renewMeta.actionPastLabel}`, snapshot);
      return;
    }
    await onToggleCompleted(reminder);
    triggerUndoToast(
      reminder.completed ? `"${reminder.title}" riaperto` : `"${reminder.title}" completato`,
      snapshot
    );
  }

  async function handleOneTapSnooze(reminder: HomeReminderRecord, e: React.MouseEvent) {
    e.stopPropagation();
    if (readOnly) return;
    const snapshot = { ...reminder };
    triggerHaptic('light');
    await onSnoozeQuickOneHour(reminder);
    triggerUndoToast(`"${reminder.title}" rimandato +1h`, snapshot);
  }

  const activeCategoryLabel = useMemo(() => {
    if (filterCategory === 'all') return 'Tutti';
    if (filterCategory === 'in_scadenza') return 'In scadenza';
    if (filterCategory === 'rapidi') return 'Rapidi';
    if (filterCategory === 'completati') return 'Completati';
    return REMINDER_CATEGORY_META[filterCategory]?.shortLabel || 'Categoria';
  }, [filterCategory]);

  const activeSortOption =
    MOBILE_SORT_OPTIONS.find((o) => o.key === sort.key) ?? MOBILE_SORT_OPTIONS[0];

  // ==================== PORTALED BOTTOM THUMB DOCK ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end ${
        drawerOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-[70] pointer-events-none'
      }`}
      style={!drawerOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {drawerOpen && (
        <div
          onClick={closeDrawer}
          onTouchMove={(e) => e.preventDefault()}
          className="flex-1 min-h-[max(4rem,calc(env(safe-area-inset-top)+1.5rem))] bg-slate-950/50 touch-none animate-sheet-backdrop-in"
          aria-hidden="true"
        />
      )}

      {/* Floating Undo Toast Above Dock */}
      {!drawerOpen && undoToast && (
        <div className="pointer-events-auto max-w-lg mx-auto w-[calc(100%-1.5rem)] mb-2 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-slate-700/80 shadow-xl px-3 py-2 flex items-center justify-between gap-2 animate-undo-toast-in">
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
              className="min-h-[34px] px-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Annulla</span>
            </button>
            <button
              type="button"
              onClick={() => setUndoToast(null)}
              aria-label="Chiudi avviso annulla"
              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        className={`pointer-events-auto touch-manipulation ${
          drawerOpen
            ? `max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.24)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.75)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'px-3 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-slate-50/[0.98] dark:bg-slate-950/[0.98] border-t border-slate-200/80 dark:border-slate-800/80 shadow-[0_-8px_28px_-10px_rgba(15,23,42,0.14)] dark:shadow-[0_-10px_32px_-10px_rgba(0,0,0,0.8)]'
        }`}
        style={{
          transform: drawerOpen && dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Open Drawer Sheet Above Input */}
        {drawerOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Swipe-Down Handle */}
            <div
              onTouchStart={(e) => handleSwipeStart(e, false)}
              onTouchMove={(e) => handleSwipeMove(e, false)}
              onTouchEnd={handleSwipeEnd}
              className="pt-2 pb-1.5 px-4 border-b border-slate-100 dark:border-slate-800/80 select-none touch-none shrink-0"
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-1" />
              <div className="flex items-center justify-between gap-2 min-h-[24px]">
                {sheetNotice ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 min-w-0">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{sheetNotice}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <ChevronDown className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                    <span>Scorri giù per chiudere la tastiera</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg shrink-0"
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
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3.5 py-2.5 space-y-3"
            >
              {/* 1-Hand Quick Reminder Timing & Repeat Panel */}
              {!readOnly && (
                <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950/75 p-3 space-y-2.5">
                  {/* Top Header & Live Tabular Summary */}
                  <div className="flex items-center justify-between gap-2 px-0.5">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold tracking-tight text-slate-900 dark:text-slate-100">
                      <Zap className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400 shrink-0" />
                      <span>Quando avvisare</span>
                    </span>
                    <span className="text-[11px] font-mono tabular-nums font-medium text-slate-600 dark:text-slate-300">
                      {qAlertStartDate === todayIso ? 'Oggi' : formatIsoToItDate(qAlertStartDate)}
                      {qDueTime ? ` · ${qDueTime}` : ''}
                      {qRepeatDaily ? ' · Ogni giorno' : ''}
                    </span>
                  </div>

                  {/* Tier 1A: Unified Segmented Track for Relative Hours */}
                  <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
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
                              ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-xs ring-1 ring-slate-900/5 dark:ring-white/10'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                          }`}
                        >
                          {btn.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Tier 1B: Balanced 2-Column Split for Domani & Custom Date/Time */}
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      aria-pressed={qPresetKey === 'tomorrow'}
                      {...keepKeyboardProps}
                      onClick={applyQuickTomorrowPreset}
                      className={`min-h-[42px] px-3 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                        qPresetKey === 'tomorrow'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white font-semibold shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 font-medium'
                      }`}
                    >
                      <span className="truncate">Domani</span>
                      <span
                        className={`text-[11px] font-mono tabular-nums shrink-0 ${
                          qPresetKey === 'tomorrow'
                            ? 'opacity-80'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        09:00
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
                      className={`min-h-[42px] px-3 rounded-xl border flex items-center justify-between gap-2 text-xs transition-colors ${
                        showDateTimeRow || qPresetKey === 'custom'
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border-sky-300 dark:border-sky-500/40 font-semibold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Calendar className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">Data e ora</span>
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                          showDateTimeRow ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Collapsible Date & Time Picker */}
                  {showDateTimeRow && (
                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      <label className="space-y-1 block">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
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
                          className="w-full h-10 px-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                        />
                      </label>
                      <label className="space-y-1 block">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Ora
                        </span>
                        <input
                          type="time"
                          value={qDueTime}
                          onChange={(e) => {
                            setQDueTime(e.target.value);
                            setQTargetAtMsOverride(null);
                          }}
                          className="w-full h-10 px-2.5 text-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-900 dark:text-slate-100 dark:[color-scheme:dark]"
                        />
                      </label>
                    </div>
                  )}

                  {/* Tier 2: Balanced 2-Column Options (Daily Repeat Switch + Note) */}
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
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Repeat
                          className={`w-3.5 h-3.5 shrink-0 ${
                            qRepeatDaily
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <span className="truncate">Ogni giorno</span>
                      </span>
                      <span
                        aria-hidden="true"
                        className={`relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          qRepeatDaily
                            ? 'bg-emerald-600 dark:bg-emerald-400'
                            : 'bg-slate-300 dark:bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3 w-3 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform duration-150 ${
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
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 font-medium'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5 min-w-0">
                        <Pencil
                          className={`w-3.5 h-3.5 shrink-0 ${
                            showNoteInput || qNotes.trim()
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-slate-400 dark:text-slate-500'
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
                      className="w-full h-10 px-3 text-base bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-brand-500"
                    />
                  )}

                  {/* Tier 3: Unified Notification Channels Bar (zero orphan buttons) */}
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-2.5 py-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 pl-0.5 shrink-0">
                      <Bell className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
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
                            : 'bg-slate-50 dark:bg-slate-950/70 text-slate-400 dark:text-slate-500 border-slate-200/80 dark:border-slate-800 font-medium'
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
                              : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform duration-150 ${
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
                            : 'bg-slate-50 dark:bg-slate-950/70 text-slate-400 dark:text-slate-500 border-slate-200/80 dark:border-slate-800 font-medium'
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
                              : 'bg-slate-300 dark:bg-slate-700'
                          }`}
                        >
                          <span
                            className={`inline-block h-3 w-3 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform duration-150 ${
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
                      className="w-full min-h-[46px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400 text-white dark:text-slate-950 font-semibold text-sm flex items-center justify-between gap-2.5 shadow-sm active:scale-[0.99] transition-all disabled:opacity-50"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <Plus className="w-4 h-4 shrink-0 stroke-[2.5]" />
                        <span className="truncate">
                          {qSaving
                            ? 'Salvataggio...'
                            : `Salva "${drawerQuery.trim()}"`}
                        </span>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-black/10 dark:bg-slate-950/15 text-[11px] font-mono tabular-nums shrink-0">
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
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                      Promemoria esistenti ({drawerSearchMatches.length})
                    </div>
                    {drawerSearchMatches.map((entry) => {
                      const { reminder, lifecycle } = entry;
                      return (
                        <div
                          key={`ds-${reminder.id}`}
                          className="min-h-[50px] px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              closeDrawer();
                              onOpenActionsSheet(entry);
                            }}
                            className="flex-1 min-w-0 text-left"
                          >
                            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                              {reminder.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                              {lifecycle.remainingHumanLabel}
                            </div>
                          </button>
                          {!readOnly && (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                closeDrawer();
                                onOpenEditForm(reminder);
                              }}
                              aria-label={`Modifica ${reminder.title}`}
                              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0"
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
                !readOnly && availablePresets.length > 0 && (() => {
                  const drawerPresets = getFeaturedReminderPresets(availablePresets, 6);
                  return (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Modelli rapidi
                        </span>
                        {availablePresets.length > drawerPresets.length && (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer();
                              setActivePicker('presets');
                            }}
                            className="text-[11px] font-semibold text-brand-600 dark:text-brand-400"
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
                              closeDrawer();
                              if (preset.key === 'amazon_return') {
                                onOpenAmazonReturnModal();
                              } else {
                                onOpenNewForm(preset);
                              }
                            }}
                            className="min-h-[46px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-left flex items-center justify-between gap-1.5 active:scale-[0.97] transition-transform"
                          >
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-2 leading-tight">
                              {preset.label}
                            </span>
                            <ChevronRight className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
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

        {/* Always-Mounted Thumb Input Bar */}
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
          className={`relative z-10 ${
            drawerOpen
              ? 'px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900'
              : 'max-w-lg mx-auto rounded-2xl bg-white dark:bg-slate-800/95 border-2 border-sky-500/45 dark:border-sky-400/50 shadow-[0_4px_16px_-4px_rgba(14,165,233,0.22)] dark:shadow-[0_6px_18px_-6px_rgba(0,0,0,0.7)] ring-1 ring-slate-900/5 dark:ring-white/10 px-2.5 py-0.5 cursor-text touch-manipulation active:scale-[0.99] transition-transform'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`shrink-0 inline-flex items-center justify-center rounded-xl transition-colors ${
                drawerOpen
                  ? 'w-7 h-7 text-sky-600 dark:text-sky-400'
                  : 'w-8 h-8 bg-sky-500/15 dark:bg-sky-400/20 text-sky-700 dark:text-sky-300'
              }`}
              aria-hidden="true"
            >
              <Zap className="w-4 h-4" />
            </span>

            <input
              ref={inputRef}
              type="text"
              enterKeyHint="done"
              maxLength={80}
              value={drawerQuery}
              onFocus={() => setDrawerOpen(true)}
              onChange={(e) => {
                if (!drawerOpen) setDrawerOpen(true);
                setDrawerQuery(e.target.value);
              }}
              placeholder={
                readOnly
                  ? 'Cerca promemoria, scadenze...'
                  : 'Nuovo promemoria'
              }
              className="flex-1 min-w-0 min-h-[40px] bg-transparent text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-300 font-medium focus:outline-none"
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
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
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
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-700/80 text-slate-700 dark:text-slate-200 active:scale-95 shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>

        {/* Fixed Swipeable Haptic Segmented Filter Bar Directly Below Bar */}
        {!drawerOpen && (
          <div
            ref={segTrackRef}
            onPointerDown={handleSegPointerDown}
            onPointerMove={handleSegPointerMove}
            onPointerUp={(e) => finishSegPointer(e, false)}
            onPointerCancel={(e) => finishSegPointer(e, true)}
            role="group"
            aria-label="Filtra promemoria toccando o scorrendo il dito"
            className="max-w-lg mx-auto mt-1.5 relative grid grid-cols-4 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800/90 border border-slate-300/70 dark:border-slate-700/80 touch-none select-none overflow-hidden"
          >
            {/* Animated Sliding Selection Pill */}
            {(isSegmentSelected || dragSliderPos !== null) && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-1 left-1 right-1"
              >
                <div
                  style={{
                    width: '25%',
                    transform: `translate3d(${displaySliderPos * 100}%, 0, 0) scale(${
                      segDetentPulse ? 1.07 : isSlidingSeg ? 1.03 : 1
                    })`,
                  }}
                  className={`h-full rounded-xl ${getSegmentPillClass(highlightedSliderIdx)} ${
                    isSlidingSeg
                      ? 'transition-[transform,background-color] duration-100 ease-out'
                      : 'transition-all duration-200 ease-out'
                  }`}
                />
              </div>
            )}

            {SEGMENT_FILTERS.map((segId, idx) => {
              const isActive =
                (isSegmentSelected || dragSliderPos !== null) && highlightedSliderIdx === idx;
              const isPressed = filterCategory === segId;
              const count =
                segId === 'in_scadenza'
                  ? warningItems.length
                  : segId === 'rapidi'
                    ? quickActiveCount
                    : segId === 'completati'
                      ? completedCount
                      : null;

              const activeTextClass =
                idx === 0
                  ? 'text-white dark:text-slate-950 scale-[1.03]'
                  : 'text-white scale-[1.03]';

              return (
                <button
                  key={segId}
                  type="button"
                  aria-pressed={isPressed}
                  onClick={() => {
                    if (Date.now() - segPointerHandledAtRef.current < 350) return;
                    triggerHaptic('selection');
                    pulseSegDetent();
                    onChangeFilterCategory(segId);
                  }}
                  className={`relative z-10 min-h-[38px] rounded-xl px-1 text-[11px] font-bold uppercase tracking-wide whitespace-nowrap inline-flex items-center justify-center gap-1 transition-all duration-150 ${
                    isActive
                      ? activeTextClass
                      : 'text-slate-600 dark:text-slate-300 opacity-90'
                  }`}
                >
                  <span>{SEGMENT_LABELS[segId]}</span>
                  {count !== null && count > 0 && (
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        isActive ? 'opacity-90' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  // ==================== PICKER BOTTOM SHEETS (CATEGORY / SORT / PRESETS) ====================
  const pickerPortalNode = activePicker ? (
    <SwipeableSheet
      onDismiss={() => setActivePicker(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[min(78vh,100%)] flex flex-col animate-sheet-slide-up"
      ariaLabel={
        activePicker === 'category'
          ? 'Filtra promemoria'
          : activePicker === 'sort'
            ? 'Ordina promemoria'
            : 'Modelli pronti'
      }
    >
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2 shrink-0" />
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {activePicker === 'category'
              ? 'Filtra promemoria'
              : activePicker === 'sort'
                ? 'Ordina promemoria'
                : 'Modelli pronti & Nuovo'}
          </h3>
          <button
            type="button"
            onClick={() => setActivePicker(null)}
            className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>

        <div className="overflow-y-auto overscroll-contain py-2 space-y-1.5">
          {activePicker === 'category' ? (
            <>
              <div className="pt-0.5 pb-0.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Viste rapide
              </div>
              {(
                [
                  { id: 'all' as const, label: 'Tutti i promemoria', count: reminders.length },
                  { id: 'in_scadenza' as const, label: 'In scadenza / urgenti', count: warningItems.length },
                  { id: 'rapidi' as const, label: 'Solo promemoria rapidi', count: quickActiveCount },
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
                    className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                        {opt.count}
                      </span>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    </span>
                  </button>
                );
              })}

              <div className="pt-2 pb-0.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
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
                    className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="truncate">{meta.label}</span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                        {categoryCounts[cat] || 0}
                      </span>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    </span>
                  </button>
                );
              })}
            </>
          ) : activePicker === 'sort' ? (
            <div className="space-y-1.5">
              {MOBILE_SORT_OPTIONS.map((opt) => {
                const active = sort.key === opt.key;
                const effectiveDir = active ? sort.dir : opt.defaultDir;
                const dirLabel = effectiveDir === 'asc' ? opt.ascLabel : opt.descLabel;

                return (
                  <div
                    key={opt.key}
                    className={`w-full min-h-[48px] pl-3.5 pr-2 rounded-2xl flex items-center justify-between gap-2 transition-colors ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setSort({ key: opt.key, dir: effectiveDir });
                        setActivePicker(null);
                      }}
                      className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left"
                    >
                      <span className="truncate">{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />}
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
                          ? 'bg-white/90 dark:bg-slate-900/90 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35'
                          : 'text-slate-500 dark:text-slate-400'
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
          ) : (
            <div className="space-y-2">
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setActivePicker(null);
                    onOpenNewForm();
                  }}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-brand-600 dark:bg-brand-400 text-white dark:text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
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
                    const hay = `${p.label} ${p.description} ${p.group} ${p.intervalBadge}`.toLowerCase();
                    if (!hay.includes(qNorm)) return false;
                  }
                  return true;
                });

                return (
                  <>
                    <div className="pt-1 space-y-2">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="search"
                          value={presetSearch}
                          onChange={(e) => setPresetSearch(e.target.value)}
                          placeholder="Cerca modello auto (es. GPL, gomme, freni...)"
                          className="w-full min-h-[40px] pl-8.5 pr-3 py-1.5 text-base sm:text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
                        <button
                          type="button"
                          onClick={() => setPresetGroupFilter('all')}
                          className={`min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors ${
                            presetGroupFilter === 'all'
                              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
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
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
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
                        className="w-full min-h-[54px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-left flex items-center justify-between gap-2.5 active:bg-slate-100 dark:active:bg-slate-800 transition-colors"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                            {preset.label}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {preset.group} · {preset.intervalBadge}
                          </span>
                          <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {preset.description}
                          </span>
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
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

  return (
    <div className="md:hidden space-y-2.5 pb-[calc(9.5rem+env(safe-area-inset-bottom))]">
      {/* ==================== COMPACT 2-ROW HEADER ==================== */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Promemoria
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActivePicker('presets');
                }}
                aria-label="Modelli pronti e nuovo"
                title="Modelli pronti"
                className="min-h-[42px] px-2.5 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-[0.97]"
              >
                <Sparkles className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                <span>Modelli</span>
              </button>
            )}
          </div>
        </div>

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
          <span className="text-sky-700 dark:text-sky-300 font-medium">
            {quickActiveCount} rapidi
          </span>
          {carProfile.currentKm ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono">
                {carProfile.currentKm.toLocaleString('it-IT')} km
              </span>
            </>
          ) : null}
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Promemoria"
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

      {/* ==================== SEZIONI MOBILE RIORDINABILI ==================== */}
      {visibleMobileSections.map((secId) => {
        switch (secId) {
          case 'callmebot_banner':
            return (
              <section
                key={secId}
                ref={getSectionRef(secId)}
                role="alert"
                className={`rounded-2xl border border-rose-300 dark:border-rose-500/45 bg-rose-50/95 dark:bg-rose-950/35 p-3 space-y-2 transition-all ${
                  mobileDragState?.sectionId === secId
                    ? 'ring-2 ring-brand-500/70 opacity-60 scale-[0.99]'
                    : ''
                }`}
              >
                <div
                  {...getHeaderHoldProps(secId, visibleMobileSections)}
                  className="flex items-center gap-1.5 text-xs font-bold text-rose-900 dark:text-rose-100 select-none"
                >
                  {visibleMobileSections.length > 1 && (
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Avviso Bot WhatsApp"
                      className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-rose-400 hover:text-rose-700 dark:text-rose-300/70 cursor-grab active:cursor-grabbing touch-none shrink-0"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                  )}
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
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-rose-800 dark:text-rose-200 bg-white/85 dark:bg-slate-900 border border-rose-200 dark:border-rose-500/35 rounded-xl"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Risolto</span>
              </button>
            </div>
          )}
              </section>
            );

          case 'triggered_banner':
            return (
              <section
                key={secId}
                ref={getSectionRef(secId)}
                role="status"
                className={`rounded-2xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/90 dark:bg-amber-950/30 p-3 space-y-2 transition-all ${
                  mobileDragState?.sectionId === secId
                    ? 'ring-2 ring-brand-500/70 opacity-60 scale-[0.99]'
                    : ''
                }`}
              >
                <div
                  {...getHeaderHoldProps(secId, visibleMobileSections)}
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-900 dark:text-amber-100 select-none"
                >
                  {visibleMobileSections.length > 1 && (
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Rapidi attivi"
                      className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-amber-500 hover:text-amber-700 dark:text-amber-300/70 cursor-grab active:cursor-grabbing touch-none shrink-0"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                  )}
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
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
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
                      className="min-h-[38px] px-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl active:scale-95"
                    >
                      +1h
                    </button>
                    <button
                      type="button"
                      onClick={(e) => void handleOneTapPrimary(reminder, e)}
                      className="min-h-[38px] px-3 text-xs font-bold text-white dark:text-slate-950 bg-emerald-600 dark:bg-emerald-400 rounded-xl inline-flex items-center gap-1 active:scale-95"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{reminder.repeatDaily ? 'Fatto' : 'Ok'}</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
              </section>
            );

          case 'daily_digest':
            return (
              <section
                key={secId}
                ref={getSectionRef(secId)}
                className={`rounded-2xl border px-3 py-2.5 space-y-2 transition-all ${
                  dueTodayItems.length > 0
                    ? 'bg-amber-50/90 dark:bg-amber-950/25 border-amber-300 dark:border-amber-500/40'
                    : 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/35'
                } ${
                  mobileDragState?.sectionId === secId
                    ? 'ring-2 ring-brand-500/70 opacity-60 scale-[0.99]'
                    : ''
                }`}
              >
                <div
                  {...getHeaderHoldProps(secId, visibleMobileSections)}
                  className="flex items-center justify-between gap-2 select-none"
                >
                  <div className="flex items-center gap-1.5 min-w-0 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {visibleMobileSections.length > 1 && (
                      <span
                        role="presentation"
                        data-section-grip="true"
                        onClick={(e) => e.stopPropagation()}
                        title="Trascina per riordinare la sezione"
                        aria-label="Trascina per riordinare Avviso giornaliero"
                        className="inline-flex items-center justify-center w-7 h-7 -ml-1 rounded-lg text-slate-400 hover:text-slate-700 dark:text-slate-500 cursor-grab active:cursor-grabbing touch-none shrink-0"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                    )}
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        dueTodayItems.length > 0
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    />
              <span className="truncate">
                {dueTodayItems.length > 0
                  ? `${dueTodayItems.length} ${
                      dueTodayItems.length === 1 ? 'scadenza' : 'scadenze'
                    } da notificare oggi`
                  : `Avviso oggi gestito (${warningItems.length})`}
              </span>
            </div>

            {dueTodayItems.length === 0 && !readOnly && (
              <button
                type="button"
                onClick={() => setShowDigestActionsWhenHandled((p) => !p)}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0"
              >
                {showDigestActionsWhenHandled ? 'Nascondi' : 'Invia ancora'}
              </button>
            )}
          </div>

          {!readOnly && (dueTodayItems.length > 0 || showDigestActionsWhenHandled) && (
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={sendingEmail}
                onClick={() => void onSendEmailNow()}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-white bg-sky-600 dark:bg-sky-500 dark:text-slate-950 rounded-xl disabled:opacity-50"
              >
                <Mail className="w-3.5 h-3.5" />
                <span>{sendingEmail ? 'Invio...' : isGmailConnected ? 'Gmail' : 'Connetti Gmail'}</span>
              </button>

              <a
                href={buildWhatsAppUrl(notifyConfig.whatsappPhone, digestBody)}
                target="_blank"
                rel="noreferrer"
                onClick={() => {
                  if (dueTodayItems.length > 0) {
                    void onMarkNotifiedToday(dueTodayItems.map((d) => d.reminder.id));
                  }
                }}
                className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-white bg-emerald-600 rounded-xl"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>

              {notifyConfig.callmebotApiKey &&
                notifyConfig.whatsappPhone &&
                dueTodayItems.length > 0 && (
                  <button
                    type="button"
                    disabled={sendingWhatsappBot}
                    onClick={() => void onSendCallMeBotWhatsapp()}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/35 rounded-xl"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingWhatsappBot ? '...' : 'Bot WA'}</span>
                  </button>
                )}

              {dueTodayItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onMarkNotifiedToday(dueTodayItems.map((d) => d.reminder.id))}
                  className="min-h-[38px] inline-flex items-center gap-1 px-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Segna oggi</span>
                </button>
              )}
            </div>
          )}
              </section>
            );

          case 'reminders_list':
            return (
              <section
                key={secId}
                ref={getSectionRef(secId)}
                className={`space-y-2.5 transition-all ${
                  mobileDragState?.sectionId === secId
                    ? 'ring-2 ring-brand-500/70 rounded-2xl opacity-60 scale-[0.99]'
                    : ''
                }`}
              >
                {/* ==================== 60% / 40% CATEGORY & SORT BAR ==================== */}
                <div
                  {...getHeaderHoldProps(secId, visibleMobileSections)}
                  className="flex items-stretch gap-1.5 select-none"
                >
                  {visibleMobileSections.length > 1 && (
                    <span
                      role="presentation"
                      data-section-grip="true"
                      onClick={(e) => e.stopPropagation()}
                      title="Trascina per riordinare la sezione"
                      aria-label="Trascina per riordinare Elenco promemoria"
                      className="inline-flex items-center justify-center w-8 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-400 hover:text-slate-600 dark:text-slate-500 cursor-grab active:cursor-grabbing touch-none shrink-0"
                    >
                      <GripVertical className="w-4 h-4" />
                    </span>
                  )}
                  <div className="flex-1 min-w-0 grid grid-cols-5 items-stretch gap-1.5">
                    <div
                      className={`col-span-3 min-w-0 inline-flex items-stretch rounded-xl border overflow-hidden transition-colors ${
                        filterCategory !== 'all'
                          ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/45 text-sky-800 dark:text-sky-200'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActivePicker('category');
            }}
            aria-label="Filtra per categoria o stato"
            className="flex-1 min-w-0 min-h-[44px] px-2.5 text-[12.5px] font-semibold inline-flex items-center gap-1.5 active:bg-black/5 dark:active:bg-white/5"
          >
            {filterCategory === 'all' ? (
              <ListFilter className="w-3.5 h-3.5 shrink-0 opacity-75" />
            ) : (
              <Tag className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{activeCategoryLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 ml-auto" />
          </button>

          {filterCategory !== 'all' && (
            <>
              <span className="w-px my-2 bg-sky-200 dark:bg-sky-500/35" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onChangeFilterCategory('all');
                }}
                aria-label="Mostra tutti i promemoria"
                className="min-w-[34px] min-h-[44px] inline-flex items-center justify-center text-sky-700 dark:text-sky-300 active:scale-95 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>

        <div className="col-span-2 min-w-0 inline-flex items-stretch rounded-xl border bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 overflow-hidden">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActivePicker('sort');
            }}
            aria-label="Scegli ordinamento"
            className="flex-1 min-w-0 min-h-[44px] pl-2.5 pr-1.5 text-slate-800 dark:text-slate-200 text-[12.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap active:bg-slate-100 dark:active:bg-slate-800"
          >
            <span className="truncate">{activeSortOption.shortLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 ml-auto" />
          </button>
          <span className="w-px bg-slate-200 dark:bg-slate-800 my-2" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSort((prev) => ({
                key: prev.key,
                dir: prev.dir === 'asc' ? 'desc' : 'asc',
              }));
            }}
            aria-label="Inverti ordinamento"
            className="min-w-[34px] min-h-[44px] inline-flex items-center justify-center text-sky-700 dark:text-sky-300 active:scale-95 shrink-0"
          >
            {sort.dir === 'asc' ? (
              <ArrowUp className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <ArrowDown className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>
                    </div>
                  </div>
                </div>

      {/* ==================== ONE-HAND REMINDER CARDS ==================== */}
      {mobileFilteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/50 px-4 py-8 text-center space-y-2.5">
          <Bell className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            Nessun promemoria in questa vista.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {filterCategory !== 'all' && (
              <button
                type="button"
                onClick={() => onChangeFilterCategory('all')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold"
              >
                Mostra tutti
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setDrawerOpen(true);
                  inputRef.current?.focus({ preventScroll: true });
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Nuovo promemoria</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {mobileFilteredItems.map((entry) => {
            const { reminder, lifecycle } = entry;
            const cardKey = `rem-card-${reminder.id}`;
            const catMeta = REMINDER_CATEGORY_META[reminder.category] || REMINDER_CATEGORY_META.altro;
            const pctRounded = Math.round(lifecycle.effectiveProgressPct * 10) / 10;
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
                : lifecycle.isOverdue || lifecycle.isQuickTriggered
                  ? 'bg-rose-500'
                  : lifecycle.isInWarningWindow
                    ? 'bg-amber-500'
                    : 'bg-emerald-500';

            const cardBorder = reminder.completed
              ? 'border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/60 opacity-75'
              : lifecycle.isOverdue || lifecycle.isQuickTriggered
                ? 'border-rose-300/90 dark:border-rose-500/45 bg-rose-50/40 dark:bg-rose-950/15'
                : lifecycle.isInWarningWindow
                  ? 'border-amber-300/90 dark:border-amber-500/45 bg-amber-50/40 dark:bg-amber-950/15'
                  : 'border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90';

            const remainingColor = reminder.completed
              ? 'text-emerald-700 dark:text-emerald-300'
              : lifecycle.isOverdue || lifecycle.isQuickTriggered
                ? 'text-rose-600 dark:text-rose-300'
                : lifecycle.isInWarningWindow
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-slate-700 dark:text-slate-300';

            const renewMeta = getReminderRenewButtonMeta(reminder);
            const primaryBtnLabel =
              reminder.isQuick && reminder.repeatDaily && !reminder.completed
                ? 'Fatto'
                : reminder.renewable
                  ? renewMeta.shortLabel
                  : reminder.completed
                    ? 'Riapri'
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
                className={`relative overflow-hidden rounded-2xl border ${cardBorder} px-3.5 py-3 space-y-2.5 active:scale-[0.985] transition-transform touch-manipulation select-none [-webkit-touch-callout:none] cursor-pointer ${getHapticCardClass(cardKey)}`}
              >
                {renderHoldProgressBar(cardKey)}

                {/* Main Row: Metadata & Title on Left, 1-Tap Thumb Action on Right */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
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
                              Singolo
                            </>
                          )}
                        </span>
                      ) : reminder.notifyEnabled ? (
                        <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                          <Bell className="w-3 h-3" />
                          {reminder.leadMonths > 0 ? `${reminder.leadMonths}m` : ''}
                          {reminder.leadMonths > 0 && reminder.leadDays > 0 ? ' ' : ''}
                          {reminder.leadDays > 0 ? `${reminder.leadDays}g` : ''} prima
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-300">
                          <BellOff className="w-3 h-3" />
                          Solo barra vita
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

                    {(reminder.bankName ||
                      typeof reminder.paidPriceEur === 'number' ||
                      reminder.lastRenewalDate) && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        {reminder.bankName && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            <Landmark className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
                            <span className="max-w-[140px] truncate">{reminder.bankName}</span>
                          </span>
                        )}
                        {typeof reminder.paidPriceEur === 'number' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                            <Euro className="w-3 h-3 shrink-0" />
                            <span>
                              {reminder.category === 'casa_mutuo'
                                ? 'Importo'
                                : isCarInsuranceReminder(reminder)
                                  ? 'Pagata'
                                  : 'Pagato'}{' '}
                              {formatReminderPaidEur(reminder.paidPriceEur)}
                            </span>
                          </span>
                        )}
                        {reminder.lastRenewalDate && (
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            Rinnovo {formatIsoToItDate(reminder.lastRenewalDate)}
                          </span>
                        )}
                      </div>
                    )}

                    {reminder.notes && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {reminder.notes}
                      </p>
                    )}
                  </div>

                  {!readOnly && (
                    <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                      {reminder.isQuick && !reminder.completed && lifecycle.isQuickTriggered && (
                        <button
                          type="button"
                          data-no-longpress="true"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => void handleOneTapSnooze(reminder, e)}
                          aria-label={`Rimanda ${reminder.title} di 1 ora`}
                          className="min-w-[40px] min-h-[42px] px-2 inline-flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl active:scale-95"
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
                        className={`min-h-[42px] px-3 inline-flex items-center justify-center gap-1 text-xs font-bold rounded-xl active:scale-95 transition-transform ${
                          reminder.completed
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                            : reminder.renewable || (reminder.isQuick && reminder.repeatDaily)
                              ? 'bg-emerald-600 dark:bg-emerald-400 text-white dark:text-slate-950 shadow-xs'
                              : 'bg-sky-600 dark:bg-sky-400 text-white dark:text-slate-950 shadow-xs'
                        }`}
                      >
                        {reminder.completed ? (
                          <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                        ) : reminder.renewable ? (
                          <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Check className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{primaryBtnLabel}</span>
                      </button>
                    </div>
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
                    <span className={`font-semibold truncate ${remainingColor}`}>
                      {lifecycle.remainingHumanLabel}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                      {reminder.isQuick
                        ? `Dal ${formatIsoToItDate(lifecycle.alertStartIso || lifecycle.dueDateIso)}`
                        : `${pctRounded.toFixed(0)}% · → ${formatIsoToItDate(lifecycle.dueDateIso)}`}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200/85 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${barColor}`}
                      style={{
                        width: `${Math.max(pctRounded > 0 ? 2 : 0, Math.min(100, pctRounded))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* KM Readout (Compact) */}
                {lifecycle.kmProgressPct !== undefined && reminder.intervalKm && (
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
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
                          : 'text-slate-500 dark:text-slate-400'
                      }
                    >
                      {Math.round(lifecycle.kmProgressPct)}%
                    </span>
                  </div>
                )}

                {/* Allegati (stile unificato Prodotti) */}
                {(() => {
                  const qMeta = resolveReminderQuietanza(reminder, carDocuments);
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
                  const hasCrossLinks =
                    (isCarRem && Boolean(onOpenCar)) ||
                    ((totalAttachmentCount > 0 || Boolean(reminder.sourceDocId)) &&
                      Boolean(onOpenDocuments));
                  if (!showAttachmentsBar && !hasCrossLinks) {
                    return null;
                  }

                  return (
                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800/70 space-y-2">
                      {showAttachmentsBar && (
                        <div className="flex flex-wrap items-center justify-between gap-2">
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
                            className={`inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-2 rounded-lg border text-xs transition-colors ${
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
                                className={`w-3.5 h-3.5 ${
                                  totalAttachmentCount > 0
                                    ? 'text-emerald-600 dark:text-emerald-300'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              />
                            ) : (
                              <ChevronDown
                                className={`w-3.5 h-3.5 ${
                                  totalAttachmentCount > 0
                                    ? 'text-emerald-600 dark:text-emerald-300'
                                    : 'text-slate-500 dark:text-slate-400'
                                }`}
                              />
                            )}
                          </button>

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
                              className="inline-flex items-center gap-1.5 min-h-[40px] px-2.5 py-2 text-xs font-medium whitespace-nowrap text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:border-sky-500/30 rounded-lg transition-colors disabled:opacity-50"
                            >
                              {isUploadingAny ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5" />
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
                      )}

                      {isAttachOpen && (
                        <div className="space-y-1.5">
                          {qMeta && (() => {
                            const isImg = qMeta.fileMime?.startsWith('image/');
                            const qDlKey = `quietanza-${reminder.id}`;
                            const isDownloadingQ = downloadingAttachmentKey === qDlKey;
                            return (
                              <div className="flex items-center justify-between gap-2 rounded-lg min-h-[44px] px-2.5 py-2 text-xs border bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800">
                                <div className="min-w-0 flex items-center gap-2">
                                  {isImg ? (
                                    <ImageIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                                  ) : (
                                    <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                                  )}
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        triggerHaptic('light');
                                        onPreviewQuietanza(reminder);
                                      }}
                                      className="block w-full text-left text-slate-800 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300 font-medium truncate transition-colors"
                                    >
                                      {qMeta.fileName}
                                    </button>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                                      <span className="px-1.5 py-0.5 rounded border font-medium bg-sky-50 border-sky-200 text-sky-700 dark:bg-sky-500/15 dark:border-sky-500/35 dark:text-sky-300">
                                        Quietanza
                                      </span>
                                      {qMeta.fileSize ? (
                                        <span>{formatFileSize(qMeta.fileSize)}</span>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-1 shrink-0">
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHaptic('light');
                                      onPreviewQuietanza(reminder);
                                    }}
                                    aria-label={`Apri ${qMeta.fileName}`}
                                    title="Apri anteprima"
                                    className="w-10 h-10 inline-flex items-center justify-center text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                  </button>
                                  {qMeta.attachmentKey && onDownloadAttachment && (
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      disabled={isDownloadingQ}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        triggerHaptic('light');
                                        void onDownloadAttachment(reminder);
                                      }}
                                      aria-label={`Scarica ${qMeta.fileName}`}
                                      title="Scarica allegato"
                                      className="w-10 h-10 inline-flex items-center justify-center text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                      {isDownloadingQ ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <Download className="w-4 h-4" />
                                      )}
                                    </button>
                                  )}
                                  {!readOnly && (
                                    <>
                                      <button
                                        type="button"
                                        data-no-longpress="true"
                                        disabled={isUploadingQ}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          triggerHaptic('light');
                                          quietanzaTargetRef.current = reminder;
                                          quietanzaInputRef.current?.click();
                                        }}
                                        aria-label="Sostituisci quietanza"
                                        title="Sostituisci quietanza"
                                        className="w-10 h-10 inline-flex items-center justify-center text-indigo-600 hover:bg-slate-200/70 dark:text-indigo-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                      >
                                        {isUploadingQ ? (
                                          <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                          <Upload className="w-4 h-4" />
                                        )}
                                      </button>
                                      {onUnlinkQuietanza && (
                                        <button
                                          type="button"
                                          data-no-longpress="true"
                                          disabled={isUploadingQ}
                                          onPointerDown={(e) => e.stopPropagation()}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            triggerHaptic('light');
                                            void onUnlinkQuietanza(reminder);
                                          }}
                                          aria-label="Scollega quietanza (mantiene file in Documenti)"
                                          title="Scollega quietanza (mantiene file in Documenti)"
                                          className="w-10 h-10 inline-flex items-center justify-center text-amber-600 hover:bg-amber-100/80 dark:text-amber-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                        >
                                          <Unlink className="w-4 h-4" />
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        data-no-longpress="true"
                                        disabled={isUploadingQ}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          triggerHaptic('light');
                                          onRequestDeleteQuietanza(reminder);
                                        }}
                                        aria-label="Rimuovi quietanza"
                                        title="Rimuovi allegato"
                                        className="w-10 h-10 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-200/70 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                      >
                                        <Trash2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            );
                          })()}

                          {linkedDocs.map((doc) => {
                            const docDisplayName = resolveDocumentDisplayFileName(
                              doc.title,
                              doc.fileName
                            );
                            const isImg = doc.fileMime?.startsWith('image/');
                            const isDownloadingDoc = downloadingAttachmentKey === doc.id;
                            return (
                              <div
                                key={doc.id}
                                className="flex items-center justify-between gap-2 rounded-lg min-h-[44px] px-2.5 py-2 text-xs border bg-slate-50 dark:bg-slate-950/70 border-slate-200 dark:border-slate-800"
                              >
                                <div className="min-w-0 flex items-center gap-2">
                                  {isImg ? (
                                    <ImageIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-300 shrink-0" />
                                  ) : (
                                    <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                                  )}
                                  <div className="min-w-0">
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        triggerHaptic('light');
                                        onPreviewLinkedDoc?.(reminder, doc);
                                      }}
                                      className="block w-full text-left text-slate-800 hover:text-sky-600 dark:text-slate-200 dark:hover:text-sky-300 font-medium truncate transition-colors"
                                    >
                                      {docDisplayName}
                                    </button>
                                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                                      <span className="px-1.5 py-0.5 rounded border font-medium bg-indigo-50 border-indigo-200 text-indigo-700 dark:bg-indigo-500/15 dark:border-indigo-500/35 dark:text-indigo-300">
                                        {doc.category || 'Documento'}
                                      </span>
                                      {doc.fileSize ? (
                                        <span>{formatFileSize(doc.fileSize)}</span>
                                      ) : null}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-end gap-1 shrink-0">
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHaptic('light');
                                      onPreviewLinkedDoc?.(reminder, doc);
                                    }}
                                    aria-label={`Apri ${docDisplayName}`}
                                    title="Apri anteprima"
                                    className="w-10 h-10 inline-flex items-center justify-center text-sky-600 hover:bg-slate-200/70 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                  >
                                    <ExternalLink className="w-4 h-4" />
                                  </button>
                                  {doc.attachmentKey && onDownloadAttachment && (
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      disabled={isDownloadingDoc}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        triggerHaptic('light');
                                        void onDownloadAttachment(reminder, doc);
                                      }}
                                      aria-label={`Scarica ${docDisplayName}`}
                                      title="Scarica allegato"
                                      className="w-10 h-10 inline-flex items-center justify-center text-emerald-600 hover:bg-slate-200/70 dark:text-emerald-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                      {isDownloadingDoc ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <Download className="w-4 h-4" />
                                      )}
                                    </button>
                                  )}
                                  {!readOnly && onUnlinkLinkedDoc && (
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        triggerHaptic('light');
                                        void onUnlinkLinkedDoc(reminder, doc);
                                      }}
                                      aria-label={`Scollega ${docDisplayName} dal promemoria`}
                                      title="Scollega dal promemoria (mantiene il file in Documenti)"
                                      className="w-10 h-10 inline-flex items-center justify-center text-amber-600 hover:bg-amber-100/80 dark:text-amber-300 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Unlink className="w-4 h-4" />
                                    </button>
                                  )}
                                  {!readOnly && onRequestDeleteLinkedDoc && (
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        triggerHaptic('light');
                                        onRequestDeleteLinkedDoc(reminder, doc);
                                      }}
                                      aria-label={`Rimuovi ${docDisplayName}`}
                                      title="Rimuovi allegato"
                                      className="w-10 h-10 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-200/70 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-slate-800 rounded-lg transition-colors"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}

                          {totalAttachmentCount === 0 && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Nessun file allegato. Tocca &quot;Allega file&quot; qui sopra per caricare un PDF o una foto.
                            </p>
                          )}
                        </div>
                      )}

                      {hasCrossLinks && (
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/30 text-[11px] font-semibold text-sky-700 dark:text-sky-300 active:scale-95"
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 active:scale-95"
                              >
                                <FileText className="w-3 h-3 shrink-0 text-indigo-600 dark:text-indigo-400" />
                                <span>Vedi in Documenti</span>
                              </button>
                            )}
                        </div>
                      )}
                    </div>
                  );
                })()}
              </article>
            );
          })}
        </div>
      )}
              </section>
            );
        }
      })}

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
      <SectionDragOverlay
        dragState={mobileDragState}
        visibleIds={visibleMobileSections}
        sectionMetaMap={mobileSectionMetaMap}
        initialIndex={mobileDragInitialIndexRef.current}
        slotPitch={mobileDragSlotPitch}
        getDragSlotRef={getDragSlotRef}
      />
    </div>
  );
}

function mobileFilteredItemsLengthHint(activeCount: number, warningCount: number): string {
  return warningCount > 0 ? `${activeCount} attivi · ${warningCount} urgenti` : `${activeCount}`;
}
