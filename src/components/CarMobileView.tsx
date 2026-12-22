import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Calendar,
  Car,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Fuel,
  Gauge,
  HelpCircle,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Upload,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import {
  CarDocumentSlotType,
  CarEntryType,
  CarInsurancePolicy,
  CarLogEntry,
  CarProfile,
  HomeDocumentRecord,
  HomeReminderRecord,
} from '../types/home';
import {
  CAR_DOCUMENT_SLOTS,
  INSURANCE_GLOSSARY,
} from '../utils/carInsuranceParser';
import { parseCarDocumentRef } from '../utils/carGroceryStore';
import {
  formatFileSize,
  resolveDocumentDisplayFileName,
} from '../utils/documentVault';
import {
  computeReminderLifecycle,
  formatIsoToItDate,
  REMINDER_CATEGORY_META,
} from '../utils/remindersStore';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SettingsSortList } from './SettingsSortList';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { SwipeableSheet } from './SwipeableSheet';
import { Panda3DViewerSafe } from './Panda3DViewerSafe';

export type CarMobileTabId =
  | 'panoramica'
  | 'interventi'
  | 'documenti'
  | 'polizza'
  | 'tecnica';

type LogSortKey = 'date' | 'cost' | 'km';
type TechGroupId = 'gpl' | 'manutenzione' | 'gomme';
type PolicySubTabId = 'veicolo' | 'assicurazione' | 'soggetti';
type MobileCarLayoutMode = 'grid' | 'list';
type CarArtKind = 'insurance' | 'bollo' | 'revisione' | 'premium';
type ActiveCarSheet = 'section' | 'settings' | 'actions' | null;

const CAR_MOBILE_LAYOUT_KEY = 'myhome_car_mobile_layout_v1';
const CAR_MOBILE_SHOW_KPI_KEY = 'myhome_car_mobile_show_kpi_v1';

function readStoredLayout(): MobileCarLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    return window.localStorage.getItem(CAR_MOBILE_LAYOUT_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readStoredBool(key: string, defaultValue: boolean): boolean {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const val = window.localStorage.getItem(key);
    if (val === null) return defaultValue;
    return val !== 'false';
  } catch {
    return defaultValue;
  }
}

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const CARD_SURFACE_ROSE =
  'border-rose-400/80 dark:border-rose-400/45 bg-gradient-to-b from-rose-50/90 to-rose-100/45 dark:from-rose-950/40 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.16),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]';

const CarMetricArt = React.memo(function CarMetricArt({
  kind,
  className = 'w-11 h-11',
}: {
  kind: CarArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'insurance':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M20 11.8 L26.6 14.6 V20 C26.6 24.3 23.7 26.9 20 28.4 C16.3 26.9 13.4 24.3 13.4 20 V14.6 Z"
              fill="#34d399"
              stroke="#047857"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M17.2 20.1 L19.2 22.1 L23.2 17.9"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'bollo':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <rect
              x="12.5"
              y="13.5"
              width="15"
              height="13.5"
              rx="2.6"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.2"
            />
            <path
              d="M12.5 17.5 H27.5 M16.2 12 V14.8 M23.8 12 V14.8"
              stroke="#0369a1"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <circle cx="17" cy="21.5" r="1.3" fill="#ffffff" />
            <circle cx="23" cy="21.5" r="1.3" fill="#ffffff" />
          </>
        );
      case 'revisione':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <path
              d="M22.8 13.8 A4.2 4.2 0 0 0 17.3 19.3 L13.4 23.2 A1.7 1.7 0 0 0 15.8 25.6 L19.7 21.7 A4.2 4.2 0 0 0 25.2 16.2 L23 18.4 L20.6 16 Z"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </>
        );
      case 'premium':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <rect
              x="11.8"
              y="14.2"
              width="16.4"
              height="11.6"
              rx="2.4"
              fill="#10b981"
              stroke="#047857"
              strokeWidth="1.2"
            />
            <circle cx="20" cy="20" r="3" fill="#ecfdf5" stroke="#047857" strokeWidth="1.1" />
            <path
              d="M14.2 17.2 H15.6 M24.4 22.8 H25.8"
              stroke="#ecfdf5"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      {renderArt()}
    </svg>
  );
});

export interface CarMobileViewProps {
  isMobileViewport: boolean;
  profile: CarProfile;
  insurancePolicy: CarInsurancePolicy;
  logs: CarLogEntry[];
  carDocuments: HomeDocumentRecord[];
  enrichedCarReminders: Array<{
    reminder: HomeReminderRecord;
    lifecycle: ReturnType<typeof computeReminderLifecycle>;
  }>;
  totals: { totalCost: number; displayKm: number };
  formattedPlate: string;
  docSlotStats: { covered: number; total: number };
  otherCarDocuments: HomeDocumentRecord[];
  batteryReminderCapacity?: { pct: number; date?: string };
  effectiveBatteryPct?: number;
  effectiveBatteryDate?: string;
  effectiveInsuranceExpiry?: string;
  effectiveCompany?: string;
  readOnly: boolean;
  uploadingDoc: boolean;
  downloadingDocId: string | null;
  docNotice: {
    tone: 'ok' | 'info' | 'err';
    title: string;
    details?: string[];
  } | null;
  onDismissDocNotice: () => void;
  onSignIn?: () => void;
  onOpenReminders?: () => void;
  onOpenDocuments?: () => void;
  onOpenEditProfile: () => void;
  onOpenEditPolicy: () => void;
  onOpenNewLog: () => void;
  onOpenEditLog: (log: CarLogEntry) => void;
  onRequestDeleteLog: (log: CarLogEntry) => void;
  onTriggerUploadForSlot: (slotType: CarDocumentSlotType) => void;
  onPreviewDoc: (doc: HomeDocumentRecord) => void;
  onDownloadDoc: (doc: HomeDocumentRecord) => Promise<void>;
  onShareDoc: (doc: HomeDocumentRecord) => void;
  onRequestDeleteDoc: (doc: HomeDocumentRecord) => void;
  canPreviewDoc: (doc: HomeDocumentRecord) => boolean;
  isPdfDoc: (doc: HomeDocumentRecord) => boolean;
}

const ENTRY_TYPE_META: Record<
  CarEntryType,
  { label: string; shortLabel: string; accentClass: string; tileBgClass: string; icon: typeof Wrench }
> = {
  manutenzione: {
    label: 'Tagliando / Manutenzione',
    shortLabel: 'Tagliandi',
    accentClass: 'text-sky-700 dark:text-sky-300',
    tileBgClass: 'bg-sky-500/12 dark:bg-sky-400/15',
    icon: Wrench,
  },
  scadenza: {
    label: 'Bollo / Assicurazione / Revisione',
    shortLabel: 'Scadenze',
    accentClass: 'text-amber-700 dark:text-amber-300',
    tileBgClass: 'bg-amber-500/12 dark:bg-amber-400/15',
    icon: Calendar,
  },
  gomme: {
    label: 'Pneumatici',
    shortLabel: 'Pneumatici',
    accentClass: 'text-violet-700 dark:text-violet-300',
    tileBgClass: 'bg-violet-500/12 dark:bg-violet-400/15',
    icon: Gauge,
  },
  rifornimento: {
    label: 'Rifornimento',
    shortLabel: 'Rifornimenti',
    accentClass: 'text-emerald-700 dark:text-emerald-300',
    tileBgClass: 'bg-emerald-500/12 dark:bg-emerald-400/15',
    icon: Fuel,
  },
  spesa_auto: {
    label: 'Altra spesa / Accessori',
    shortLabel: 'Altro',
    accentClass: 'text-slate-700 dark:text-stone-300',
    tileBgClass: 'bg-slate-200/70 dark:bg-spesa-subtle',
    icon: Car,
  },
};

const LOG_SORT_OPTIONS: readonly SplitSortOption<LogSortKey>[] = [
  { key: 'date', label: 'Data intervento', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
  { key: 'cost', label: 'Importo (€)', shortLabel: 'Importo', defaultDir: 'desc', ascLabel: 'Crescente (€)', descLabel: 'Decrescente (€)' },
  { key: 'km', label: 'Chilometraggio', shortLabel: 'Km', defaultDir: 'desc', ascLabel: 'Crescente', descLabel: 'Decrescente' },
];

function parseItDate(raw?: string): Date | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 23, 59, 59);
  return Number.isNaN(d.getTime()) ? null : d;
}

function getDaysRemaining(raw?: string): number | null {
  const dt = parseItDate(raw);
  if (!dt) return null;
  return Math.ceil((dt.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
}

function formatEur(val: number): string {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

export function CarMobileView({
  isMobileViewport,
  profile,
  insurancePolicy,
  logs,
  carDocuments,
  enrichedCarReminders,
  totals,
  formattedPlate,
  docSlotStats,
  otherCarDocuments,
  batteryReminderCapacity,
  effectiveBatteryPct,
  effectiveBatteryDate,
  effectiveInsuranceExpiry,
  effectiveCompany,
  readOnly,
  uploadingDoc,
  downloadingDocId,
  docNotice,
  onDismissDocNotice,
  onSignIn,
  onOpenReminders,
  onOpenDocuments,
  onOpenEditProfile,
  onOpenEditPolicy,
  onOpenNewLog,
  onOpenEditLog,
  onRequestDeleteLog,
  onTriggerUploadForSlot,
  onPreviewDoc,
  onDownloadDoc,
  onShareDoc,
  onRequestDeleteDoc,
  canPreviewDoc,
  isPdfDoc,
}: CarMobileViewProps) {
  const [activeTab, setActiveTab] = useState<CarMobileTabId>('panoramica');
  const [show3DModel, setShow3DModel] = useState(true);
  const [filterType, setFilterType] = useState<'all' | CarEntryType>('all');
  const [logSortKey, setLogSortKey] = useState<LogSortKey>(
    () => getAppSettings().carLogSortKey
  );
  const [logSortDir, setLogSortDir] = useState<SplitSortDirection>(
    () => getAppSettings().carLogSortDir
  );

  const [layoutMode, setLayoutMode] = useState<MobileCarLayoutMode>(
    () => getAppSettings().carMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().carMobileShowKpis
  );

  const logSortKeyRef = useRef(logSortKey);
  logSortKeyRef.current = logSortKey;
  const logSortDirRef = useRef(logSortDir);
  logSortDirRef.current = logSortDir;
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.carLogSortKey !== logSortKeyRef.current) {
        setLogSortKey(next.carLogSortKey);
      }
      if (next.carLogSortDir !== logSortDirRef.current) {
        setLogSortDir(next.carLogSortDir);
      }
      if (next.carMobileLayout !== layoutModeRef.current) {
        setLayoutMode(next.carMobileLayout);
      }
      if (next.carMobileShowKpis !== showKpisRef.current) {
        setShowKpis(next.carMobileShowKpis);
      }
    });
  }, []);

  const [openTechGroups, setOpenTechGroups] = useState<Record<TechGroupId, boolean>>({
    gpl: true,
    manutenzione: true,
    gomme: true,
  });
  const [policySubTab, setPolicySubTab] = useState<PolicySubTabId>('veicolo');
  const [expandedCoverageIds, setExpandedCoverageIds] = useState<Set<string>>(
    () => new Set(['rca', 'infortuni_conducente'])
  );

  // Sheets & Drawers
  const [activeSheet, setActiveSheet] = useState<ActiveCarSheet>(null);
  const [showGlossarySheet, setShowGlossarySheet] = useState(false);
  const [actionLog, setActionLog] = useState<CarLogEntry | null>(null);
  const [actionDocTarget, setActionDocTarget] = useState<{
    doc: HomeDocumentRecord;
    slotType?: CarDocumentSlotType;
  } | null>(null);

  // Copy feedback for mechanical/VIN codes
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Bottom Thumb-Dock Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const portalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef(0);
  const dragAllowedRef = useRef(false);
  const tabButtonRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  // Persist layout & KPI visibility
  useEffect(() => {
    try {
      window.localStorage.setItem(CAR_MOBILE_LAYOUT_KEY, layoutMode);
    } catch {
      // ignore storage errors
    }
  }, [layoutMode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CAR_MOBILE_SHOW_KPI_KEY, String(showKpis));
    } catch {
      // ignore storage errors
    }
  }, [showKpis]);

  // Smoothly keep active tab centered in scrollable tab strip
  useEffect(() => {
    const el = tabButtonRefs.current[activeTab];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeTab]);

  // Long-press haptics state
  const longPressTimerRef = useRef<number | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const popResetTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);
  const longPressFiredAtRef = useRef(0);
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
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  function makeLongPressHandlers(itemKey: string, onLongPressAction: () => void) {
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

  function consumeLongPressSuppressClick(): boolean {
    if (!longPressFiredRef.current) return false;
    const withinWindow = Date.now() - longPressFiredAtRef.current < 800;
    longPressFiredRef.current = false;
    return withinWindow;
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

  async function handleCopyValue(key: string, value: string) {
    if (!value || value.startsWith('Da ') || value === '—') return;
    try {
      await navigator.clipboard?.writeText(value);
      triggerHaptic('success');
      setCopiedKey(key);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedKey(null);
        copyTimerRef.current = null;
      }, 1500);
    } catch {
      // Clipboard unsupported
    }
  }

  // Android hardware-back support & scroll lock reset for drawer & swipeable sheets
  const overlayOpen = Boolean(
    drawerOpen || activeSheet || showGlossarySheet || actionLog || actionDocTarget
  );
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeCarMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeCarMobileOverlay) {
        try {
          window.history.back();
        } catch {
          // ignore
        }
      }
      closedByPopstateRef.current = false;
    }
  }, [overlayOpen]);

  useEffect(() => {
    if (!overlayOpen || typeof window === 'undefined') return;
    const onPopState = () => {
      closedByPopstateRef.current = true;
      if (actionLog) {
        setActionLog(null);
      } else if (actionDocTarget) {
        setActionDocTarget(null);
      } else if (showGlossarySheet) {
        setShowGlossarySheet(false);
      } else if (activeSheet) {
        setActiveSheet(null);
      } else if (drawerOpen) {
        inputRef.current?.blur();
        setDrawerOpen(false);
        setDragOffsetY(0);
        setIsDragging(false);
      }
      scheduleResetLockedMobileViewportScroll();
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [overlayOpen, activeSheet, showGlossarySheet, actionLog, actionDocTarget, drawerOpen]);

  // VisualViewport rAF sync for 60fps iOS Safari keyboard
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

  // Instant first-tap activation on iOS even during/after scroll
  useEffect(() => {
    const formEl = idleFormRef.current;
    if (!formEl || drawerOpen) return;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      idleTapStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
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

  function closeSearchDrawer() {
    inputRef.current?.blur();
    setDrawerOpen(false);
    setDragOffsetY(0);
    setIsDragging(false);
    scheduleResetLockedMobileViewportScroll();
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
      closeSearchDrawer();
    } else {
      setDragOffsetY(0);
    }
  }

  function handleSearchFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    closeSearchDrawer();
  }

  const allLogsNewestFirst = useMemo(() => {
    return [...logs].sort((a, b) => {
      const da = parseItDate(a.date)?.getTime() || 0;
      const db = parseItDate(b.date)?.getTime() || 0;
      return db - da;
    });
  }, [logs]);

  const sortedFilteredLogs = useMemo(() => {
    const dirMul = logSortDir === 'asc' ? 1 : -1;
    const q = searchQuery.trim().toLowerCase();
    return [...logs]
      .filter((l) => {
        if (filterType !== 'all' && l.entryType !== filterType) return false;
        if (!q) return true;
        return `${l.title} ${l.workshop || ''} ${l.notes || ''} ${l.date} ${
          ENTRY_TYPE_META[l.entryType]?.label || ''
        }`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        if (logSortKey === 'cost') {
          return ((a.costEur || 0) - (b.costEur || 0)) * dirMul;
        }
        if (logSortKey === 'km') {
          return ((a.km || 0) - (b.km || 0)) * dirMul;
        }
        const da = parseItDate(a.date)?.getTime() || 0;
        const db = parseItDate(b.date)?.getTime() || 0;
        return (da - db) * dirMul;
      });
  }, [logs, filterType, searchQuery, logSortKey, logSortDir]);

  const activeCoverages = useMemo(
    () => insurancePolicy.coverages.filter((c) => c.active),
    [insurancePolicy.coverages]
  );

  const gplRows: Array<{ label: string; value: string; copyable?: boolean }> = useMemo(
    () => [
      { label: 'Alimentazione', value: profile.fuelType || 'Ibrido (Benzina / GPL)' },
      {
        label: 'Chilometraggio attuale',
        value: totals.displayKm > 0 ? `${totals.displayKm.toLocaleString('it-IT')} km` : '150.000 km',
      },
      {
        label: 'Serbatoio GPL',
        value:
          profile.lpgTankLiters !== undefined
            ? `${profile.lpgTankLiters.toFixed(2).replace('.', ',')} L`
            : '31,84 L',
      },
      {
        label: 'Serbatoio Benzina',
        value:
          profile.petrolTankLiters !== undefined
            ? `${profile.petrolTankLiters} L`
            : 'Da verificare (es. 35 L)',
      },
      { label: 'Impianto GPL', value: profile.lpgSystemBrand || 'Da controllare su libretto' },
      { label: 'Scadenza bombola GPL', value: profile.lpgTankExpiry || 'Da verificare (10 anni)' },
      { label: 'Classe ambientale', value: profile.euroClass || 'Da verificare (punto V.9)' },
      { label: 'Motorizzazione', value: profile.engine || '1.2' },
    ],
    [profile, totals.displayKm]
  );

  const maintenanceRows: Array<{ label: string; value: string; copyable?: boolean }> = useMemo(
    () => [
      {
        label: 'Olio motore',
        value: profile.oilSpec
          ? `${profile.oilSpec}${profile.oilCapacityLiters ? ` (${profile.oilCapacityLiters} L)` : ''}`
          : 'Da verificare (es. 5W-40)',
      },
      {
        label: 'Ultimo cambio olio',
        value:
          profile.lastOilChangeDate || profile.lastOilChangeKm
            ? `${profile.lastOilChangeDate || 'Data n/d'}${
                profile.lastOilChangeKm
                  ? ` · ${profile.lastOilChangeKm.toLocaleString('it-IT')} km`
                  : ''
              }`
            : 'Da annotare (data e km)',
      },
      {
        label: 'Intervallo cambio olio',
        value: `${(profile.oilIntervalKm || 15000).toLocaleString('it-IT')} km o ${
          profile.oilIntervalMonths || 12
        } mesi`,
      },
      {
        label: 'Batteria (Ah / Spunto)',
        value: profile.batterySpec || 'Da verificare nel cofano (es. 12V 50Ah)',
      },
      {
        label: 'Data cambio batteria',
        value: profile.batteryInstalledDate
          ? `${profile.batteryInstalledDate} (durata ~${profile.batteryIntervalMonths || 54} mesi)`
          : 'Da annotare',
      },
      {
        label: 'Capacità batteria (%)',
        value:
          effectiveBatteryPct !== undefined
            ? `${effectiveBatteryPct}%${effectiveBatteryDate ? ` (${effectiveBatteryDate})` : ''}`
            : 'Da annotare dopo test',
      },
      {
        label: 'Cinghia distribuzione',
        value:
          profile.timingBeltDate || profile.timingBeltKm
            ? `${profile.timingBeltDate || 'Data n/d'}${
                profile.timingBeltKm ? ` · ${profile.timingBeltKm.toLocaleString('it-IT')} km` : ''
              }`
            : 'Da verificare (~100-120k km)',
      },
      {
        label: 'Candele (GPL)',
        value:
          profile.sparkPlugsDate || profile.sparkPlugsKm
            ? `${profile.sparkPlugsDate || 'Data n/d'}${
                profile.sparkPlugsKm ? ` · ${profile.sparkPlugsKm.toLocaleString('it-IT')} km` : ''
              }`
            : 'Da annotare (ogni ~30k km)',
      },
      {
        label: 'Liquidi freni / radiatore',
        value:
          profile.brakeFluidDate || profile.coolantDate
            ? `Freni: ${profile.brakeFluidDate || '—'} · Rad.: ${profile.coolantDate || '—'}`
            : 'Da annotare',
      },
    ],
    [profile, effectiveBatteryPct, effectiveBatteryDate]
  );

  const codesRows: Array<{ label: string; value: string; copyable?: boolean }> = useMemo(
    () => [
      {
        label: 'Targa veicolo',
        value: profile.plate || 'EA218ES',
        copyable: true,
      },
      {
        label: 'Misura pneumatici',
        value: profile.tireSize || 'Da leggere su spalla / libretto',
        copyable: Boolean(profile.tireSize),
      },
      {
        label: 'Pressione (bar)',
        value: profile.tirePressure || 'Da leggere su montante portiera',
        copyable: Boolean(profile.tirePressure),
      },
      {
        label: 'Numero telaio (VIN)',
        value: profile.vin || 'Da copiare da libretto',
        copyable: Boolean(profile.vin),
      },
      {
        label: 'Codice vernice',
        value: profile.paintCode || 'Da leggere su targhetta cofano',
        copyable: Boolean(profile.paintCode),
      },
      {
        label: 'Codice autoradio',
        value: profile.radioCode || 'Da annotare',
        copyable: Boolean(profile.radioCode),
      },
      { label: 'Seconda chiave / Card', value: profile.spareKeyNote || 'Da annotare' },
      { label: 'Scadenza Bollo', value: profile.bolloExpiry || 'Da inserire' },
      { label: 'Scadenza Revisione', value: profile.revisioneExpiry || 'Da inserire' },
    ],
    [profile]
  );

  // Unified search across logs, docs, and technical/policy entries
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        logs: allLogsNewestFirst.slice(0, 5),
        docs: carDocuments.slice(0, 4),
        specs: [] as Array<{ label: string; value: string; targetTab: CarMobileTabId }>,
      };
    }
    const matchedLogs = allLogsNewestFirst
      .filter((l) =>
        `${l.title} ${l.workshop || ''} ${l.notes || ''} ${l.date}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 6);

    const matchedDocs = carDocuments
      .filter((d) =>
        `${d.title} ${d.fileName || ''} ${d.provider || ''} ${d.notes || ''}`
          .toLowerCase()
          .includes(q)
      )
      .slice(0, 5);

    const allSpecs: Array<{ label: string; value: string; targetTab: CarMobileTabId }> = [
      ...gplRows.map((r) => ({ ...r, targetTab: 'tecnica' as const })),
      ...maintenanceRows.map((r) => ({ ...r, targetTab: 'tecnica' as const })),
      ...codesRows.map((r) => ({ ...r, targetTab: 'tecnica' as const })),
      {
        label: `Polizza ${insurancePolicy.company}`,
        value: `Scad. ${insurancePolicy.endDate} · CU ${insurancePolicy.classCu} · ${formatEur(
          insurancePolicy.totalPremiumEur
        )}`,
        targetTab: 'polizza',
      },
      ...activeCoverages.map((c) => ({
        label: `Garanzia: ${c.name}`,
        value: formatEur(c.premiumEur),
        targetTab: 'polizza' as const,
      })),
    ];

    const matchedSpecs = allSpecs
      .filter((s) => `${s.label} ${s.value}`.toLowerCase().includes(q))
      .slice(0, 5);

    return { logs: matchedLogs, docs: matchedDocs, specs: matchedSpecs };
  }, [
    searchQuery,
    allLogsNewestFirst,
    carDocuments,
    gplRows,
    maintenanceRows,
    codesRows,
    insurancePolicy,
    activeCoverages,
  ]);

  const totalSearchHits =
    searchResults.logs.length + searchResults.docs.length + searchResults.specs.length;

  function toggleCoverageInfo(id: string) {
    triggerHaptic('selection');
    setExpandedCoverageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function renderSpecRow(item: { label: string; value: string; copyable?: boolean }) {
    const isPlaceholder = item.value.startsWith('Da ');
    const isCopied = copiedKey === item.label;
    return (
      <div
        key={item.label}
        className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
      >
        <div className="min-w-0 flex-1">
          <div className="text-[11px] text-slate-500 dark:text-stone-400">{item.label}</div>
          <div
            className={`text-[13px] mt-0.5 tabular-nums break-words ${
              isPlaceholder
                ? 'text-slate-400 dark:text-stone-500 italic'
                : 'text-slate-900 dark:text-stone-100 font-semibold'
            }`}
          >
            {item.value}
          </div>
        </div>
        {item.copyable && !isPlaceholder && (
          <button
            type="button"
            onClick={() => void handleCopyValue(item.label, item.value)}
            aria-label={`Copia ${item.label}`}
            className={`min-h-[38px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
              isCopied
                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-100 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
            }`}
          >
            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isCopied ? 'Copiato' : 'Copia'}</span>
          </button>
        )}
      </div>
    );
  }

  const heroKpiCards = useMemo(() => {
    const buildDeadlineCard = (opts: {
      id: string;
      art: CarArtKind;
      cornerLabel: string;
      title: string;
      value?: string;
      fallbackSub: string;
      defaultSurface: string;
      defaultCornerClass: string;
      onTap: () => void;
    }) => {
      const days = getDaysRemaining(opts.value);
      const expired = days !== null && days < 0;
      const urgent = days !== null && !expired && days <= 30;
      const surfaceClass = expired
        ? CARD_SURFACE_ROSE
        : urgent
          ? CARD_SURFACE_AMBER
          : opts.defaultSurface;
      const cornerClass = expired
        ? 'border-rose-300/80 dark:border-rose-400/35 bg-rose-100/85 dark:bg-rose-950/85 text-rose-900 dark:text-rose-200'
        : urgent
          ? 'border-amber-300/80 dark:border-amber-400/35 bg-amber-100/85 dark:bg-amber-950/85 text-amber-900 dark:text-amber-200'
          : opts.defaultCornerClass;
      const subText =
        days !== null
          ? expired
            ? `Scaduta da ${Math.abs(days)} gg`
            : `Tra ${days} giorni`
          : opts.fallbackSub;
      const subToneClass =
        days !== null
          ? expired
            ? 'text-rose-700 dark:text-rose-300 font-semibold'
            : urgent
              ? 'text-amber-700 dark:text-amber-300 font-semibold'
              : 'text-emerald-700 dark:text-emerald-300 font-medium'
          : 'text-slate-500 dark:text-stone-400';
      return {
        id: opts.id,
        art: opts.art,
        cornerLabel: opts.cornerLabel,
        cornerClass,
        title: opts.title,
        value: opts.value || 'Da inserire',
        subText,
        subToneClass,
        surfaceClass,
        onTap: opts.onTap,
      };
    };

    return [
      buildDeadlineCard({
        id: 'assicurazione',
        art: 'insurance',
        cornerLabel: 'POLIZZA',
        title: 'Assicurazione',
        value: effectiveInsuranceExpiry,
        fallbackSub: effectiveCompany || 'ConTe.it',
        defaultSurface: CARD_SURFACE_NEUTRAL,
        defaultCornerClass:
          'border-slate-300/80 dark:border-spesa-border-strong bg-slate-100/90 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200',
        onTap: () => {
          triggerHaptic('selection');
          setActiveTab('polizza');
        },
      }),
      buildDeadlineCard({
        id: 'bollo',
        art: 'bollo',
        cornerLabel: 'BOLLO',
        title: 'Bollo Auto',
        value: profile.bolloExpiry,
        fallbackSub: 'Tassa annuale',
        defaultSurface: CARD_SURFACE_SKY,
        defaultCornerClass:
          'border-sky-300/75 dark:border-sky-400/35 bg-sky-100/85 dark:bg-sky-950/85 text-sky-900 dark:text-sky-200',
        onTap: () => {
          triggerHaptic('selection');
          if (!readOnly) onOpenEditProfile();
        },
      }),
      buildDeadlineCard({
        id: 'revisione',
        art: 'revisione',
        cornerLabel: 'REVISIONE',
        title: 'Revisione',
        value: profile.revisioneExpiry,
        fallbackSub: 'Controllo biennale',
        defaultSurface: CARD_SURFACE_AMBER,
        defaultCornerClass:
          'border-amber-300/80 dark:border-amber-400/35 bg-amber-100/85 dark:bg-amber-950/85 text-amber-900 dark:text-amber-200',
        onTap: () => {
          triggerHaptic('selection');
          setActiveTab('tecnica');
        },
      }),
      {
        id: 'premio',
        art: 'premium' as CarArtKind,
        cornerLabel: `CU ${insurancePolicy.classCu}`,
        cornerClass:
          'border-emerald-300/75 dark:border-emerald-400/35 bg-emerald-100/85 dark:bg-emerald-950/85 text-emerald-900 dark:text-emerald-200',
        title: 'Premio Polizza',
        value: formatEur(insurancePolicy.totalPremiumEur),
        subText: effectiveCompany || insurancePolicy.company,
        subToneClass: 'text-emerald-700 dark:text-emerald-300 font-medium',
        surfaceClass: CARD_SURFACE_EMERALD,
        onTap: () => {
          triggerHaptic('selection');
          setActiveTab('polizza');
        },
      },
    ];
  }, [
    effectiveInsuranceExpiry,
    effectiveCompany,
    profile.bolloExpiry,
    profile.revisioneExpiry,
    insurancePolicy.classCu,
    insurancePolicy.totalPremiumEur,
    insurancePolicy.company,
    readOnly,
    onOpenEditProfile,
  ]);

  const activeSettingsOrFilterBadgeCount =
    (filterType !== 'all' ? 1 : 0) +
    (logSortKey !== 'date' || logSortDir !== 'desc' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const tabs: Array<{ id: CarMobileTabId; label: string }> = [
    { id: 'panoramica', label: 'Panoramica' },
    { id: 'interventi', label: `Interventi (${logs.length})` },
    { id: 'documenti', label: `Documenti (${carDocuments.length})` },
    { id: 'polizza', label: 'Polizza' },
    { id: 'tecnica', label: 'Tecnica' },
  ];

  // Live reference for action sheet
  const liveActionLog = useMemo(() => {
    if (!actionLog) return null;
    return logs.find((l) => l.id === actionLog.id) || actionLog;
  }, [actionLog, logs]);

  // ==================== PORTALED FLOATING LIQUID-GLASS CAPSULE & SEARCH DRAWER ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end ${
        drawerOpen
          ? 'top-0 bottom-0 z-[75]'
          : 'bottom-0 z-[70] px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))] pointer-events-none'
      }`}
      style={!drawerOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {drawerOpen && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Chiudi ricerca"
          onTouchMove={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            closeSearchDrawer();
          }}
          className="absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default pointer-events-auto bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
        />
      )}

      <div
        className={
          drawerOpen
            ? `relative z-10 pointer-events-auto touch-manipulation max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-spesa-card/96 border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.85)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'w-full min-w-0'
        }
        style={{
          transform: drawerOpen && dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Open Drawer Body Above Input */}
        {drawerOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Swipe-Down Handle */}
            <div
              onTouchStart={(e) => handleSwipeStart(e, false)}
              onTouchMove={(e) => handleSwipeMove(e, false)}
              onTouchEnd={handleSwipeEnd}
              className="pt-2.5 pb-1.5 px-4 border-b border-slate-100 dark:border-spesa-border select-none touch-none shrink-0"
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-1.5" />
              <div className="flex items-center justify-between gap-2 min-h-[28px]">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-stone-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Scorri giù per chiudere</span>
                </div>
                <button
                  type="button"
                  onClick={closeSearchDrawer}
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white rounded-xl shrink-0"
                >
                  Chiudi
                </button>
              </div>
            </div>

            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => {
                e.stopPropagation();
                handleSwipeStart(e, true);
              }}
              onTouchMove={(e) => {
                e.stopPropagation();
                handleSwipeMove(e, true);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                handleSwipeEnd();
              }}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3.5"
            >
              {/* Quick Action Shortcuts */}
              {!readOnly && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeSearchDrawer();
                      onOpenNewLog();
                    }}
                    className="min-h-[46px] px-3.5 py-2 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span className="truncate">Nuovo intervento</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingDoc}
                    onClick={() => {
                      triggerHaptic('light');
                      closeSearchDrawer();
                      onTriggerUploadForSlot('polizza_contratto');
                    }}
                    className="min-h-[46px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98] disabled:opacity-60"
                  >
                    <Upload className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">Carica PDF</span>
                  </button>
                </div>
              )}

              {/* Quick Query Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['Tagliando', 'GPL', 'Olio', 'Batteria', 'Telaio', 'Polizza'].map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSearchQuery(chip);
                    }}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-medium transition-colors ${
                      searchQuery.trim().toLowerCase() === chip.toLowerCase()
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 font-semibold'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                    }`}
                  >
                    {chip}
                  </button>
                ))}
              </div>

              {totalSearchHits === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                  Nessun risultato per &ldquo;{searchQuery.trim()}&rdquo;.
                </div>
              ) : (
                <>
                  {searchResults.logs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-0.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                          {searchQuery.trim() ? 'Interventi trovati' : 'Ultimi interventi'} ({searchResults.logs.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeSearchDrawer();
                            setActiveTab('interventi');
                          }}
                          className="min-h-[32px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          Vedi tutti
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                        {searchResults.logs.map((log) => (
                          <button
                            key={log.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeSearchDrawer();
                              setActiveTab('interventi');
                              setActionLog(log);
                            }}
                            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {log.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                                {log.date}
                                {log.km !== undefined ? ` · ${log.km.toLocaleString('it-IT')} km` : ''}
                              </div>
                            </div>
                            {log.costEur !== undefined && (
                              <span className="font-mono font-bold text-xs text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                                {formatEur(log.costEur)}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.docs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-0.5 flex items-center justify-between">
                        <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                          Documenti di bordo ({searchResults.docs.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeSearchDrawer();
                            setActiveTab('documenti');
                          }}
                          className="min-h-[32px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                        >
                          Vedi tutti
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                        {searchResults.docs.map((docItem) => (
                          <button
                            key={docItem.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeSearchDrawer();
                              if (canPreviewDoc(docItem)) {
                                onPreviewDoc(docItem);
                              } else {
                                setActionDocTarget({ doc: docItem });
                              }
                            }}
                            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {resolveDocumentDisplayFileName(
                                  docItem.title,
                                  docItem.fileName,
                                  'Documento auto'
                                )}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                                {docItem.provider || formattedPlate}
                                {docItem.expiryDate ? ` · Scad. ${docItem.expiryDate}` : ''}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.specs.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="px-0.5 text-xs font-semibold text-slate-500 dark:text-stone-400">
                        Specifiche &amp; Polizza ({searchResults.specs.length})
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                        {searchResults.specs.map((spec) => (
                          <button
                            key={spec.label}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeSearchDrawer();
                              setActiveTab(spec.targetTab);
                            }}
                            className="w-full min-h-[50px] px-3.5 py-2 flex items-center justify-between gap-2 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                                {spec.label}
                              </div>
                              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate tabular-nums">
                                {spec.value}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* Single-Row Floating Liquid-Glass Capsule (idle) OR Full-Width Search Input (drawer open) */}
        {drawerOpen ? (
          <form
            ref={idleFormRef}
            onSubmit={handleSearchFormSubmit}
            onTouchStart={(e) => handleSwipeStart(e, false)}
            onTouchMove={(e) => handleSwipeMove(e, false)}
            onTouchEnd={handleSwipeEnd}
            className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-spesa-border"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca interventi, codici, PDF..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-emerald-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Cancella ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    inputRef.current?.focus({ preventScroll: true });
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        ) : (
          <div
            className="w-full max-w-lg mx-auto pointer-events-auto rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] pl-2 pr-1.5 py-1.5 flex items-center gap-1.5 overflow-hidden"
            style={{ transform: 'translate3d(0, 0, 0)' }}
          >
            <form
              ref={idleFormRef}
              onSubmit={handleSearchFormSubmit}
              onClick={activateDrawerFromClick}
              className="flex-1 min-w-0 min-h-[38px] pr-1 rounded-full flex items-center gap-2 cursor-text touch-manipulation active:scale-[0.99] transition-transform"
            >
              <span
                className="w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border bg-brand-500/14 dark:bg-brand-400/20 border-brand-500/25 dark:border-brand-300/25 text-brand-700 dark:text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                aria-hidden="true"
              >
                <Search className="w-[15px] h-[15px]" strokeWidth={2.3} />
              </span>

              <input
                ref={inputRef}
                type="search"
                size={1}
                enterKeyHint="search"
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  setSearchQuery(e.target.value);
                }}
                placeholder="Cerca..."
                className="w-0 flex-1 min-w-0 min-h-[34px] bg-transparent text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-500 dark:placeholder:text-stone-400 font-normal focus:outline-none"
              />

              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                  }}
                  className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-full shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {!readOnly && (
              activeTab === 'documenti' ? (
                <button
                  type="button"
                  data-bar-action="true"
                  disabled={uploadingDoc}
                  onClick={() => {
                    triggerHaptic('light');
                    onTriggerUploadForSlot('polizza_contratto');
                  }}
                  aria-label="Carica documento auto"
                  title="Carica documento auto"
                  className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all disabled:opacity-60"
                >
                  {uploadingDoc ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                </button>
              ) : activeTab === 'polizza' ? (
                <button
                  type="button"
                  data-bar-action="true"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenEditPolicy();
                  }}
                  aria-label="Modifica polizza"
                  title="Modifica polizza"
                  className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  data-bar-action="true"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenNewLog();
                  }}
                  aria-label="Registra intervento"
                  title="Registra intervento"
                  className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="md:hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-3.5 select-none [-webkit-touch-callout:none]">
      {/* ==================== NATIVE MOBILE HEADER ==================== */}
      <header className="flex items-center justify-between gap-2 pt-0.5">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-tight truncate">
          {insurancePolicy.vehicleFullName || `${profile.brand} ${profile.model}`}
        </h1>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('section');
            }}
            aria-label="Scegli sezione Macchina"
            className="min-h-[44px] max-w-[148px] px-3 rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-[11px] font-bold uppercase tracking-wide text-slate-700 dark:text-stone-200 inline-flex items-center gap-1.5 active:scale-[0.97] transition-transform"
          >
            <span className="truncate">
              {activeTab === 'panoramica'
                ? 'Panoramica'
                : activeTab === 'interventi'
                  ? 'Interventi'
                  : activeTab === 'documenti'
                    ? 'Documenti'
                    : activeTab === 'polizza'
                      ? 'Polizza'
                      : 'Tecnica'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-400" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('settings');
            }}
            aria-label="Vista e impostazioni Macchina"
            className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 active:scale-[0.97] transition-transform"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeSettingsOrFilterBadgeCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
                aria-hidden="true"
              >
                {activeSettingsOrFilterBadgeCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <AccessUnlockBanner
        warmSurface
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Macchina & Assicurazione"
        unlockedFeatures={[
          'Dati completi del contraente e modifica polizza',
          'Caricamento PDF con lettura automatica di polizza, attestato e libretto',
          'Registrazione tagliandi, gomme, rifornimenti e scadenze',
        ]}
      />

      {docNotice && (
        <div
          role={docNotice.tone === 'err' ? 'alert' : 'status'}
          className={`rounded-2xl border px-3.5 py-3 text-xs flex items-start justify-between gap-2.5 ${
            docNotice.tone === 'err'
              ? 'bg-rose-50 dark:bg-rose-500/12 border-rose-200 dark:border-rose-500/35 text-rose-800 dark:text-rose-200'
              : docNotice.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/12 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-sky-50 dark:bg-sky-500/12 border-sky-200 dark:border-sky-500/35 text-sky-800 dark:text-sky-200'
          }`}
        >
          <div className="space-y-1 min-w-0">
            <div className="font-semibold flex items-center gap-1.5">
              {docNotice.tone === 'ok' ? (
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              )}
              <span>{docNotice.title}</span>
            </div>
            {docNotice.details && docNotice.details.length > 0 && (
              <div className="text-[11px] opacity-90 space-y-0.5">
                {docNotice.details.map((item, idx) => (
                  <div key={idx}>· {item}</div>
                ))}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onDismissDocNotice}
            aria-label="Chiudi avviso"
            className="min-w-[40px] min-h-[40px] -mr-1.5 inline-flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== TAB 1: PANORAMICA ==================== */}
      {activeTab === 'panoramica' && (
        <div className="space-y-3.5">
          {/* Beveled Hero Bento Scadenze & Premio */}
          {showKpis && (
            <section>
              {layoutMode === 'grid' ? (
                <div className="grid grid-cols-2 gap-2.5">
                  {heroKpiCards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={card.onTap}
                      className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                      >
                        {card.cornerLabel}
                      </span>

                      <CarMetricArt kind={card.art} className="w-11 h-11" />

                      <div className="w-full space-y-0.5">
                        <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                          {card.title}
                        </div>
                        <div className="font-mono text-[17px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight tabular-nums truncate">
                          {card.value}
                        </div>
                        <div className={`text-[10.5px] truncate tabular-nums ${card.subToneClass}`}>
                          {card.subText}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {heroKpiCards.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      onClick={card.onTap}
                      className={`w-full min-h-[68px] rounded-2xl border ${card.surfaceClass} px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:scale-[0.985] transition-all touch-manipulation select-none`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <CarMetricArt kind={card.art} className="w-10 h-10 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-slate-700 dark:text-stone-200 truncate">
                              {card.title}
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-stone-500 shrink-0">
                              · {card.cornerLabel}
                            </span>
                          </div>
                          <div className={`text-[11px] truncate mt-0.5 tabular-nums ${card.subToneClass}`}>
                            {card.subText}
                          </div>
                        </div>
                      </div>

                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="text-[15px] font-bold text-slate-900 dark:text-stone-50 leading-tight">
                          {card.value}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3D Interactive Fiat Panda Card */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShow3DModel((v) => !v);
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-sky-500/12 dark:bg-sky-400/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <Car className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                    Modello 3D Interattivo
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    Tocca cofano, baule, batteria o GPL per ispezionare
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0 transition-transform ${
                  show3DModel ? 'rotate-180' : ''
                }`}
              />
            </button>
            {show3DModel && isMobileViewport && (
              <div className="px-2 pb-2">
                <Panda3DViewerSafe
                  plate={formattedPlate}
                  brand={profile.brand}
                  model={profile.model}
                  fuelType={profile.fuelType}
                  lpgTankLiters={profile.lpgTankLiters}
                  currentKm={totals.displayKm > 0 ? totals.displayKm : profile.currentKm}
                  profile={profile}
                  batteryReminderCapacity={batteryReminderCapacity}
                />
              </div>
            )}
          </section>

          {/* 3 Compact Shortcut Rows */}
          <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden`}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('documenti');
              }}
              className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 dark:bg-sky-400/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100">
                    Documenti di bordo
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums truncate">
                    {docSlotStats.covered}/{docSlotStats.total} essenziali · {carDocuments.length} file
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('polizza');
              }}
              className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100 truncate">
                    Polizza {effectiveCompany || insurancePolicy.company}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums truncate">
                    {activeCoverages.length} garanzie · Classe CU {insurancePolicy.classCu}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('tecnica');
              }}
              className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Wrench className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100">
                    Tecnica, Olio &amp; GPL
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums truncate">
                    {effectiveBatteryPct !== undefined ? `Batteria ${effectiveBatteryPct}% · ` : ''}
                    {profile.tireSize || 'Olio, gomme, telaio e codici'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
            </button>
          </div>

          {/* Quick PDF Upload CTA */}
          {!readOnly && (
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-3.5 flex items-center justify-between gap-3`}>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                  Carica PDF o foto documento
                </div>
                <p className="text-[11px] text-slate-500 dark:text-stone-400 mt-0.5 leading-snug">
                  Legge e aggiorna polizza, attestato o libretto in automatico.
                </p>
              </div>
              <button
                type="button"
                disabled={uploadingDoc}
                onClick={() => {
                  triggerHaptic('light');
                  onTriggerUploadForSlot('polizza_contratto');
                }}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 rounded-xl inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>{uploadingDoc ? 'Salvo...' : 'Carica'}</span>
              </button>
            </div>
          )}

          {/* Ultimi Interventi */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Ultimi interventi ({logs.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab('interventi');
                }}
                className="min-h-[36px] inline-flex items-center gap-1 px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
              >
                <span>Tutti</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {allLogsNewestFirst.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-stone-400 space-y-2.5">
                <p>Nessun intervento registrato.</p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={onOpenNewLog}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 rounded-xl"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Aggiungi intervento</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-spesa-border">
                {allLogsNewestFirst.slice(0, 4).map((log) => {
                  const meta = ENTRY_TYPE_META[log.entryType] || ENTRY_TYPE_META.manutenzione;
                  const Icon = meta.icon;
                  const itemKey = `car_recent_${log.id}`;
                  return (
                    <article
                      key={log.id}
                      role={!readOnly ? 'button' : undefined}
                      tabIndex={!readOnly ? 0 : undefined}
                      {...(!readOnly ? makeLongPressHandlers(itemKey, () => setActionLog(log)) : {})}
                      onClick={() => {
                        if (readOnly || consumeLongPressSuppressClick()) return;
                        triggerHaptic('light');
                        setActionLog(log);
                      }}
                      className={`relative overflow-hidden px-3.5 py-3 flex items-center justify-between gap-2.5 ${
                        !readOnly ? 'active:bg-slate-50 dark:active:bg-spesa-subtle cursor-pointer' : ''
                      } ${getHapticCardClass(itemKey)}`}
                    >
                      {renderHoldProgressBar(itemKey)}
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-xl ${meta.tileBgClass} flex items-center justify-center shrink-0`}
                        >
                          <Icon className={`w-4.5 h-4.5 ${meta.accentClass}`} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100 truncate">
                            {log.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 tabular-nums mt-0.5">
                            <span className={`font-medium ${meta.accentClass}`}>
                              {meta.shortLabel}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{log.date}</span>
                            {log.km !== undefined && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono">
                                  {log.km.toLocaleString('it-IT')} km
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {log.costEur !== undefined && (
                          <span className="font-mono tabular-nums text-[14px] font-bold text-slate-900 dark:text-stone-100">
                            {formatEur(log.costEur)}
                          </span>
                        )}
                        {!readOnly && (
                          <button
                            type="button"
                            data-no-longpress="true"
                            onClick={(e) => {
                              e.stopPropagation();
                              triggerHaptic('light');
                              setActionLog(log);
                            }}
                            aria-label={`Azioni per ${log.title}`}
                            className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-xl"
                          >
                            <MoreHorizontal className="w-4.5 h-4.5" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Promemoria Auto Collegati */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Promemoria auto ({enrichedCarReminders.length})</span>
              </h2>
              {onOpenReminders && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onOpenReminders();
                  }}
                  className="min-h-[36px] inline-flex items-center gap-1 px-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                >
                  <span>Apri</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {enrichedCarReminders.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500 dark:text-stone-400 space-y-2">
                <p>Nessun promemoria auto attivo collegato.</p>
                {onOpenReminders && (
                  <button
                    type="button"
                    onClick={onOpenReminders}
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200 bg-amber-50 dark:bg-amber-500/15 rounded-xl"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    <span>Gestisci in Promemoria</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-spesa-border">
                {enrichedCarReminders.slice(0, 6).map(({ reminder, lifecycle }) => {
                  const catMeta = REMINDER_CATEGORY_META[reminder.category];
                  const isOverdue = lifecycle.isOverdue;
                  const isDueSoon = lifecycle.isInWarningWindow;
                  return (
                    <button
                      key={reminder.id}
                      type="button"
                      onClick={() => {
                        if (onOpenReminders) {
                          triggerHaptic('light');
                          onOpenReminders();
                        }
                      }}
                      className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[14px] font-semibold text-slate-900 dark:text-stone-100 truncate">
                          {reminder.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          <span>{catMeta?.shortLabel || reminder.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">
                            Scad. {formatIsoToItDate(lifecycle.dueDateIso)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              isOverdue
                                ? 'text-rose-600 dark:text-rose-400'
                                : isDueSoon
                                  ? 'text-amber-700 dark:text-amber-300'
                                  : 'text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {lifecycle.remainingHumanLabel}
                          </span>
                          {reminder.capacityPct !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-sky-700 dark:text-sky-300">
                                Batteria {reminder.capacityPct}%
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      {onOpenReminders && (
                        <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB 2: INTERVENTI ==================== */}
      {activeTab === 'interventi' && (
        <div className="space-y-3.5">
          {/* Beveled Summary 2-col KPI */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-3.5 space-y-0.5`}>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                Totale Spese Auto
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-stone-50">
                {formatEur(totals.totalCost)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
                {logs.length} voci registrate
              </div>
            </div>
            <div className={`rounded-2xl border ${CARD_SURFACE_SKY} p-3.5 space-y-0.5`}>
              <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                Chilometraggio
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-stone-50">
                {totals.displayKm > 0
                  ? `${totals.displayKm.toLocaleString('it-IT')} km`
                  : '150.000 km'}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-stone-400 truncate tabular-nums">
                {profile.lastOilChangeKm
                  ? `Ultimo olio ${profile.lastOilChangeKm.toLocaleString('it-IT')} km`
                  : 'Storico aggiornato'}
              </div>
            </div>
          </div>

          {/* Horizontal Category Filter */}
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setFilterType('all');
              }}
              className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                filterType === 'all'
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 shadow-xs'
                  : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border border-slate-200/90 dark:border-spesa-border-strong'
              }`}
            >
              Tutti ({logs.length})
            </button>
            {(Object.keys(ENTRY_TYPE_META) as CarEntryType[]).map((t) => {
              const count = logs.filter((l) => l.entryType === t).length;
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setFilterType(t);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                    filterType === t
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 shadow-xs'
                      : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border border-slate-200/90 dark:border-spesa-border-strong'
                  }`}
                >
                  {ENTRY_TYPE_META[t].shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {/* Sort Row */}
          <div className="flex items-center justify-between gap-2">
            <SplitSortControl
              value={logSortKey}
              direction={logSortDir}
              options={LOG_SORT_OPTIONS}
              onChangeKey={(key, defDir) => {
                setLogSortKey(key);
                setLogSortDir(defDir);
                updateAppSettings({ carLogSortKey: key, carLogSortDir: defDir });
              }}
              onToggleDirection={() =>
                setLogSortDir((prev) => {
                  const nextDir = prev === 'asc' ? 'desc' : 'asc';
                  updateAppSettings({ carLogSortDir: nextDir });
                  return nextDir;
                })
              }
              size="sm"
              ariaLabel="Ordina interventi veicolo"
            />
            {(filterType !== 'all' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setFilterType('all');
                  setSearchQuery('');
                }}
                className="min-h-[38px] inline-flex items-center gap-1 px-3 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 rounded-xl"
              >
                <X className="w-3.5 h-3.5" />
                <span>Azzera</span>
              </button>
            )}
          </div>

          {/* List */}
          {sortedFilteredLogs.length === 0 ? (
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-8 text-center space-y-3`}>
              <Wrench className="w-7 h-7 text-slate-400 dark:text-stone-500 mx-auto" />
              <div className="text-sm font-semibold text-slate-700 dark:text-stone-200">
                Nessun intervento trovato
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={onOpenNewLog}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-emerald-600 dark:bg-emerald-500 rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registra intervento</span>
                </button>
              )}
            </div>
          ) : (
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden`}>
              {sortedFilteredLogs.map((log) => {
                const meta = ENTRY_TYPE_META[log.entryType] || ENTRY_TYPE_META.manutenzione;
                const Icon = meta.icon;
                const itemKey = `car_log_${log.id}`;
                return (
                  <article
                    key={log.id}
                    role={!readOnly ? 'button' : undefined}
                    tabIndex={!readOnly ? 0 : undefined}
                    {...(!readOnly ? makeLongPressHandlers(itemKey, () => setActionLog(log)) : {})}
                    onClick={() => {
                      if (readOnly || consumeLongPressSuppressClick()) return;
                      triggerHaptic('light');
                      setActionLog(log);
                    }}
                    className={`relative overflow-hidden px-3.5 py-3.5 flex items-center justify-between gap-3 ${
                      !readOnly ? 'active:bg-slate-50 dark:active:bg-spesa-subtle cursor-pointer' : ''
                    } ${getHapticCardClass(itemKey)}`}
                  >
                    {renderHoldProgressBar(itemKey)}
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl ${meta.tileBgClass} flex items-center justify-center shrink-0 mt-0.5`}
                      >
                        <Icon className={`w-4.5 h-4.5 ${meta.accentClass}`} />
                      </div>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[14.5px] font-bold text-slate-900 dark:text-stone-100 leading-snug break-words">
                          {log.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          <span className={`font-semibold ${meta.accentClass}`}>
                            {meta.shortLabel}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{log.date}</span>
                          {log.km !== undefined && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-sky-700 dark:text-sky-300">
                                {log.km.toLocaleString('it-IT')} km
                              </span>
                            </>
                          )}
                          {log.dueDate && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono text-amber-700 dark:text-amber-300">
                                Prossima {log.dueDate}
                              </span>
                            </>
                          )}
                        </div>
                        {(log.workshop || log.notes) && (
                          <div className="text-xs text-slate-600 dark:text-stone-400 break-words">
                            {log.workshop ? `${log.workshop}${log.notes ? ' · ' : ''}` : ''}
                            {log.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {log.costEur !== undefined && (
                        <span className="font-mono tabular-nums text-[14.5px] font-bold text-slate-900 dark:text-stone-100">
                          {formatEur(log.costEur)}
                        </span>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          data-no-longpress="true"
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic('light');
                            setActionLog(log);
                          }}
                          aria-label={`Azioni per ${log.title}`}
                          className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-xl"
                        >
                          <MoreHorizontal className="w-4.5 h-4.5" />
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 3: DOCUMENTI ==================== */}
      {activeTab === 'documenti' && (
        <div className="space-y-3.5">
          {/* Completeness Bento */}
          <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 space-y-2.5`}>
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Documenti di Bordo
                </div>
                <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                  {docSlotStats.covered} su {docSlotStats.total} categorie coperte ·{' '}
                  {carDocuments.length} file salvati
                </div>
              </div>
              {onOpenDocuments && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onOpenDocuments();
                  }}
                  className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center gap-1 shrink-0"
                >
                  <span>Archivio</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-spesa-subtle overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 dark:bg-emerald-400 transition-all"
                style={{
                  width: `${
                    docSlotStats.total > 0
                      ? Math.round((docSlotStats.covered / docSlotStats.total) * 100)
                      : 0
                  }%`,
                }}
              />
            </div>
          </div>

          {/* Essential Slots */}
          <div className="space-y-2.5">
            {CAR_DOCUMENT_SLOTS.map((slot) => {
              const matchedDocs = carDocuments.filter(
                (d) => parseCarDocumentRef(d.referenceCode)?.slotType === slot.slotType
              );
              const hasDoc = matchedDocs.length > 0;
              return (
                <section
                  key={slot.slotType}
                  className={`rounded-2xl border p-3.5 space-y-2.5 ${
                    hasDoc ? CARD_SURFACE_EMERALD : CARD_SURFACE_NEUTRAL
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {hasDoc ? (
                        <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <FileText className="w-4.5 h-4.5 text-slate-400 dark:text-stone-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-bold text-slate-900 dark:text-stone-100 leading-snug">
                          {slot.title}
                        </h3>
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 mt-0.5">
                          <span className="text-sky-700 dark:text-sky-300 font-medium">
                            {slot.categoryHint}
                          </span>
                          {slot.requiredInCar && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                Obblig. in auto
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {matchedDocs.length > 0 && (
                    <div className="space-y-1.5">
                      {matchedDocs.map((docItem) => {
                        const canOpen = canPreviewDoc(docItem);
                        const isPdf = isPdfDoc(docItem);
                        const displayTitle = docItem.title || slot.title;
                        const resolvedFile = resolveDocumentDisplayFileName(
                          docItem.fileName,
                          '',
                          ''
                        );
                        const metaParts = [
                          resolvedFile && resolvedFile !== displayTitle ? resolvedFile : '',
                          docItem.fileSize ? formatFileSize(docItem.fileSize) : '',
                          docItem.expiryDate ? `Scad. ${docItem.expiryDate}` : '',
                        ].filter(Boolean);
                        const itemKey = `car_doc_${docItem.id}`;

                        return (
                          <div
                            key={docItem.id}
                            role="button"
                            tabIndex={0}
                            {...makeLongPressHandlers(itemKey, () =>
                              setActionDocTarget({ doc: docItem, slotType: slot.slotType })
                            )}
                            onClick={() => {
                              if (consumeLongPressSuppressClick()) return;
                              triggerHaptic('light');
                              if (canOpen) {
                                onPreviewDoc(docItem);
                              } else {
                                setActionDocTarget({ doc: docItem, slotType: slot.slotType });
                              }
                            }}
                            className={`relative overflow-hidden rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong px-3 py-2.5 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-spesa-subtle cursor-pointer ${getHapticCardClass(
                              itemKey
                            )}`}
                          >
                            {renderHoldProgressBar(itemKey)}
                            <div className="w-9 h-9 rounded-lg bg-emerald-500/12 dark:bg-emerald-400/15 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100 truncate">
                                {displayTitle}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                                {metaParts.length > 0 && (
                                  <span className="truncate">{metaParts.join(' · ')}</span>
                                )}
                                {canOpen && (
                                  <>
                                    {metaParts.length > 0 && <span aria-hidden="true">·</span>}
                                    <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                      {isPdf ? 'PDF' : 'File'}
                                    </span>
                                  </>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              data-no-longpress="true"
                              aria-label={`Azioni per ${displayTitle}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                triggerHaptic('light');
                                setActionDocTarget({ doc: docItem, slotType: slot.slotType });
                              }}
                              className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-xl shrink-0"
                            >
                              <MoreHorizontal className="w-4.5 h-4.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {!readOnly && (
                    <button
                      type="button"
                      disabled={uploadingDoc}
                      onClick={() => {
                        triggerHaptic('light');
                        onTriggerUploadForSlot(slot.slotType);
                      }}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl active:scale-[0.99] transition-transform disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>
                        {hasDoc ? 'Carica nuova versione' : `Carica ${slot.title.split(' ')[0]}`}
                      </span>
                    </button>
                  )}
                </section>
              );
            })}
          </div>

          {/* Altri documenti auto */}
          {otherCarDocuments.length > 0 && (
            <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
              <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border text-xs font-bold text-slate-700 dark:text-stone-200">
                Altri documenti auto ({otherCarDocuments.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-spesa-border">
                {otherCarDocuments.map((docItem) => {
                  const canOpen = canPreviewDoc(docItem);
                  const isPdf = isPdfDoc(docItem);
                  const resolvedFile = resolveDocumentDisplayFileName(docItem.fileName, '', '');
                  const itemKey = `car_other_doc_${docItem.id}`;
                  return (
                    <div
                      key={docItem.id}
                      role="button"
                      tabIndex={0}
                      {...makeLongPressHandlers(itemKey, () =>
                        setActionDocTarget({ doc: docItem })
                      )}
                      onClick={() => {
                        if (consumeLongPressSuppressClick()) return;
                        triggerHaptic('light');
                        if (canOpen) {
                          onPreviewDoc(docItem);
                        } else {
                          setActionDocTarget({ doc: docItem });
                        }
                      }}
                      className={`relative overflow-hidden px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-spesa-subtle cursor-pointer ${getHapticCardClass(
                        itemKey
                      )}`}
                    >
                      {renderHoldProgressBar(itemKey)}
                      <div className="w-9 h-9 rounded-lg bg-sky-500/12 dark:bg-sky-400/15 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100 truncate">
                          {docItem.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                          {resolvedFile && <span className="truncate">{resolvedFile}</span>}
                          {docItem.fileSize ? (
                            <>
                              {resolvedFile && <span aria-hidden="true">·</span>}
                              <span>{formatFileSize(docItem.fileSize)}</span>
                            </>
                          ) : null}
                          {canOpen && (
                            <>
                              {(resolvedFile || docItem.fileSize) && <span aria-hidden="true">·</span>}
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                {isPdf ? 'PDF' : 'File'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        data-no-longpress="true"
                        aria-label={`Azioni per ${docItem.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('light');
                          setActionDocTarget({ doc: docItem });
                        }}
                        className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-xl shrink-0"
                      >
                        <MoreHorizontal className="w-4.5 h-4.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB 4: POLIZZA ==================== */}
      {activeTab === 'polizza' && (
        <div className="space-y-3.5">
          {/* Beveled Emerald Policy Summary */}
          <section className={`rounded-2xl border ${CARD_SURFACE_EMERALD} p-4 space-y-3`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Polizza Assicurativa</span>
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-stone-50 mt-0.5 truncate">
                  {insurancePolicy.company}
                </div>
                <div className="text-xs text-slate-600 dark:text-stone-400 tabular-nums mt-0.5">
                  CU {insurancePolicy.classCu} · Interna {insurancePolicy.classInternal}
                  {insurancePolicy.policyNumber ? ` · #${insurancePolicy.policyNumber}` : ''}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatEur(insurancePolicy.totalPremiumEur)}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-stone-400">
                  {insurancePolicy.paymentFrequency}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-700 dark:text-stone-300 tabular-nums pt-2 border-t border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-between gap-2">
              <span>
                {insurancePolicy.startDate} →{' '}
                <strong className="text-slate-900 dark:text-stone-100">
                  {insurancePolicy.endDate}
                </strong>
              </span>
              <span>{activeCoverages.length} garanzie</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setShowGlossarySheet(true);
                }}
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-xs font-semibold text-sky-700 dark:text-sky-300"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Guida termini</span>
              </button>
              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onOpenEditPolicy();
                  }}
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-xs font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modifica polizza</span>
                </button>
              )}
            </div>
          </section>

          {/* Garanzie Attive */}
          <section className="space-y-2">
            <div className="px-1 text-xs font-bold text-slate-700 dark:text-stone-300">
              Garanzie attive ({activeCoverages.length})
            </div>
            <div className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden`}>
              {activeCoverages.map((cov) => {
                const isExpanded = expandedCoverageIds.has(cov.id);
                const pct =
                  insurancePolicy.totalPremiumEur > 0
                    ? Math.round((cov.premiumEur / insurancePolicy.totalPremiumEur) * 100)
                    : 0;
                return (
                  <div key={cov.id} className="px-4 py-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100">
                          {cov.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                          {pct}% del premio
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[14.5px] font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                          {formatEur(cov.premiumEur)}
                        </div>
                        {cov.note && (
                          <button
                            type="button"
                            onClick={() => toggleCoverageInfo(cov.id)}
                            className="min-h-[34px] inline-flex items-center gap-1 text-xs font-semibold text-sky-600 dark:text-sky-400 mt-0.5"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>{isExpanded ? 'Nascondi' : 'Cos’è?'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                    {cov.note && isExpanded && (
                      <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed pt-2 border-t border-slate-100 dark:border-spesa-border">
                        {cov.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Warm Segmented Sub-Panel: Veicolo | Bonus Malus | Contraente */}
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100/95 dark:bg-spesa-subtle/70 border border-slate-200/80 dark:border-spesa-border-strong">
            {(
              [
                { id: 'veicolo', label: 'Veicolo' },
                { id: 'assicurazione', label: 'Bonus Malus' },
                { id: 'soggetti', label: 'Contraente' },
              ] as const
            ).map((sub) => (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setPolicySubTab(sub.id);
                }}
                className={`flex-1 min-h-[40px] px-2 py-1.5 text-xs rounded-xl transition-all ${
                  policySubTab === sub.id
                    ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-50 font-bold shadow-xs'
                    : 'text-slate-600 dark:text-stone-300 font-medium'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-4 divide-y divide-slate-100 dark:divide-spesa-border`}>
            {policySubTab === 'veicolo' &&
              [
                { label: 'Veicolo', value: insurancePolicy.vehicleFullName },
                { label: 'Targa', value: profile.plate, copyable: true },
                { label: 'Immatricolazione', value: insurancePolicy.registrationDate },
                { label: 'Valore Veicolo', value: formatEur(insurancePolicy.vehicleValueEur) },
                { label: 'Ricovero notturno', value: insurancePolicy.overnightParking },
                {
                  label: 'Km annui dichiarati',
                  value: `${insurancePolicy.annualKm.toLocaleString('it-IT')} km`,
                },
                { label: 'Utilizzo veicolo', value: insurancePolicy.vehicleUsage },
                { label: 'Modifiche veicolo', value: insurancePolicy.vehicleModified },
                { label: 'Alimentazione', value: profile.fuelType || 'Benzina' },
                { label: 'Antifurto', value: insurancePolicy.antiTheft },
              ].map(renderSpecRow)}

            {policySubTab === 'assicurazione' &&
              [
                { label: 'Compagnia', value: insurancePolicy.company },
                { label: 'Decorrenza', value: insurancePolicy.startDate },
                { label: 'Scadenza', value: insurancePolicy.endDate },
                { label: 'Premio totale', value: formatEur(insurancePolicy.totalPremiumEur) },
                { label: 'Frazionamento', value: insurancePolicy.paymentFrequency },
                { label: 'Situazione assicurativa', value: insurancePolicy.insuranceSituation },
                { label: 'Classe CU (universale)', value: insurancePolicy.classCu },
                { label: 'Classe Admiral (interna)', value: insurancePolicy.classInternal },
                {
                  label: 'Sospensioni patente (5 anni)',
                  value: String(insurancePolicy.licenseSuspensions5y),
                },
                { label: 'Multe guida in stato ebrezza', value: String(insurancePolicy.duiFines) },
                {
                  label: 'Sinistri con colpa (5 anni)',
                  value: String(insurancePolicy.atFaultClaims5y),
                },
                {
                  label: 'Sinistri senza colpa (5 anni)',
                  value: String(insurancePolicy.noFaultClaims5y),
                },
              ].map(renderSpecRow)}

            {policySubTab === 'soggetti' &&
              (!readOnly && insurancePolicy.subject ? (
                <>
                  <div className="pb-2.5 text-xs font-bold text-violet-700 dark:text-violet-300 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4" />
                      <span>{insurancePolicy.subject.role}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-normal text-slate-500 dark:text-stone-400">
                      <Lock className="w-3 h-3" />
                      Privato
                    </span>
                  </div>
                  {[
                    { label: 'Nome e Cognome', value: insurancePolicy.subject.fullName },
                    { label: 'Sesso', value: insurancePolicy.subject.gender },
                    { label: 'Data di nascita', value: insurancePolicy.subject.birthDate },
                    {
                      label: 'Luogo di nascita',
                      value: `${insurancePolicy.subject.birthPlace} (${insurancePolicy.subject.birthCountry})`,
                    },
                    {
                      label: 'Codice Fiscale',
                      value: insurancePolicy.subject.taxCode,
                      copyable: true,
                    },
                    { label: 'Residenza', value: insurancePolicy.subject.residence },
                    { label: 'Professione', value: insurancePolicy.subject.profession },
                    { label: 'Stato civile', value: insurancePolicy.subject.maritalStatus },
                    { label: 'Numero figli', value: String(insurancePolicy.subject.childrenCount) },
                    { label: 'Titolo di studi', value: insurancePolicy.subject.education },
                  ].map(renderSpecRow)}
                </>
              ) : (
                <div className="py-6 text-center space-y-3">
                  <Lock className="w-6 h-6 text-slate-400 dark:text-stone-400 mx-auto" />
                  <p className="text-xs text-slate-600 dark:text-stone-400">
                    I dati anagrafici completi sono visibili solo dopo l&apos;accesso.
                  </p>
                  {onSignIn && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 rounded-xl"
                    >
                      Accedi per visualizzare
                    </button>
                  )}
                </div>
              ))}
          </section>
        </div>
      )}

      {/* ==================== TAB 5: TECNICA & GPL ==================== */}
      {activeTab === 'tecnica' && (
        <div className="space-y-3">
          {!readOnly && (
            <div className={`flex items-center justify-between gap-2 rounded-2xl border ${CARD_SURFACE_NEUTRAL} p-3.5`}>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                  Scheda Tecnica &amp; Codici
                </div>
                <div className="text-[11px] text-slate-500 dark:text-stone-400">
                  Tocca &quot;Copia&quot; su targa, telaio o codici
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenEditProfile();
                }}
                className="min-h-[42px] px-3.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Modifica</span>
              </button>
            </div>
          )}

          {/* Group 1: GPL */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOpenTechGroups((p) => ({ ...p, gpl: !p.gpl }));
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-spesa-border text-left"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <Fuel className="w-4 h-4 shrink-0" />
                <span>Motorizzazione &amp; GPL</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 dark:text-stone-400 transition-transform ${
                  openTechGroups.gpl ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openTechGroups.gpl && (
              <div className="px-4 py-3 divide-y divide-slate-100 dark:divide-spesa-border">
                {gplRows.map(renderSpecRow)}
              </div>
            )}
          </section>

          {/* Group 2: Manutenzione */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOpenTechGroups((p) => ({ ...p, manutenzione: !p.manutenzione }));
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-spesa-border text-left"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                <Wrench className="w-4 h-4 shrink-0" />
                <span>Olio, Batteria &amp; Tagliandi</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 dark:text-stone-400 transition-transform ${
                  openTechGroups.manutenzione ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openTechGroups.manutenzione && (
              <div className="px-4 py-3 divide-y divide-slate-100 dark:divide-spesa-border">
                {maintenanceRows.map(renderSpecRow)}
              </div>
            )}
          </section>

          {/* Group 3: Gomme & Codici */}
          <section className={`rounded-2xl border ${CARD_SURFACE_NEUTRAL} overflow-hidden`}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOpenTechGroups((p) => ({ ...p, gomme: !p.gomme }));
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-spesa-border text-left"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Gauge className="w-4 h-4 shrink-0" />
                <span>Gomme, Codici &amp; Libretto</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 dark:text-stone-400 transition-transform ${
                  openTechGroups.gomme ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openTechGroups.gomme && (
              <div className="px-4 py-3 divide-y divide-slate-100 dark:divide-spesa-border">
                {codesRows.map(renderSpecRow)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== SETTINGS & QUICK ACTIONS SHEET (z-[80]) ==================== */}
      {activeSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActiveSheet(null)}
          backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
          ariaLabel={
            activeSheet === 'section'
              ? 'Scegli sezione Macchina'
              : activeSheet === 'settings'
                ? 'Vista e impostazioni Macchina'
                : 'Azioni veicolo e link utili'
          }
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto shrink-0" />
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-spesa-border">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                {activeSheet === 'section'
                  ? 'Scegli sezione'
                  : activeSheet === 'settings'
                    ? 'Vista e impostazioni'
                    : 'Azioni Veicolo & Filtri'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                {formattedPlate} ·{' '}
                {totals.displayKm > 0
                  ? `${totals.displayKm.toLocaleString('it-IT')} km`
                  : '150.000 km'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveSheet(null)}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white"
            >
              Chiudi
            </button>
          </div>

          {activeSheet === 'section' && (
            <div className="space-y-1.5">
              {tabs.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setActiveTab(tab.id);
                      setActiveSheet(null);
                    }}
                    className={`w-full min-h-[48px] px-3.5 rounded-2xl border flex items-center justify-between gap-2 text-sm font-semibold transition-colors ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-800 dark:text-stone-200'
                    }`}
                  >
                    <span className="tabular-nums">{tab.label}</span>
                    {active && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          {activeSheet === 'settings' && (
            <div className="space-y-4">
              {/* Layout Schede KPI */}
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Layout riepilogo
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setLayoutMode('grid');
                      updateAppSettings({ carMobileLayout: 'grid' });
                    }}
                    className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                      layoutMode === 'grid'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
                    }`}
                  >
                    <LayoutGrid className="w-4 h-4 shrink-0" />
                    <span>Griglia</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setLayoutMode('list');
                      updateAppSettings({ carMobileLayout: 'list' });
                    }}
                    className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                      layoutMode === 'list'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-400/50 text-emerald-900 dark:text-emerald-100'
                        : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
                    }`}
                  >
                    <List className="w-4 h-4 shrink-0" />
                    <span>Elenco</span>
                  </button>
                </div>
              </div>

              {/* Mostra schede riepilogo KPI */}
              <button
                type="button"
                role="switch"
                aria-checked={showKpis}
                onClick={() => {
                  triggerHaptic('selection');
                  const next = !showKpis;
                  setShowKpis(next);
                  updateAppSettings({ carMobileShowKpis: next });
                }}
                className="w-full min-h-[50px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between gap-3 text-left"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                    Mostra schede riepilogo
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Assicurazione, bollo, revisione e premio polizza
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors ${
                    showKpis ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-spesa-strong'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      showKpis ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>

              {/* Filtra interventi per tipo */}
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Filtra interventi per tipo
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setFilterType('all');
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                      filterType === 'all'
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                    }`}
                  >
                    Tutti ({logs.length})
                  </button>
                  {(Object.keys(ENTRY_TYPE_META) as CarEntryType[]).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setFilterType(filterType === t ? 'all' : t);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                        filterType === t
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                          : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {ENTRY_TYPE_META[t].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              {/* Ordina interventi */}
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Ordina interventi
                </div>
                <SettingsSortList
                  value={logSortKey}
                  direction={logSortDir}
                  options={LOG_SORT_OPTIONS.map((opt) => ({
                    key: opt.key,
                    label: opt.label,
                    defaultDir: opt.defaultDir ?? 'desc',
                    ascLabel: opt.ascLabel || 'Crescente',
                    descLabel: opt.descLabel || 'Decrescente',
                  }))}
                  accent="emerald"
                  onSelect={(key, dir) => {
                    setLogSortKey(key);
                    setLogSortDir(dir);
                    updateAppSettings({ carLogSortKey: key, carLogSortDir: dir });
                  }}
                />
              </div>

              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                  Dati veicolo &amp; guida
                </div>
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setActiveSheet(null);
                      setShowGlossarySheet(true);
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-stone-200"
                  >
                    <span className="inline-flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Guida termini polizza</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400" />
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveSheet(null);
                        onOpenEditProfile();
                      }}
                      className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-stone-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Pencil className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        <span>Modifica dati veicolo</span>
                      </span>
                      <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeSheet === 'actions' && (
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
                Filtra interventi per tipo
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setFilterType('all');
                    setActiveTab('interventi');
                    setActiveSheet(null);
                  }}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                    filterType === 'all'
                      ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  }`}
                >
                  Tutti ({logs.length})
                </button>
                {(Object.keys(ENTRY_TYPE_META) as CarEntryType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setFilterType(t);
                      setActiveTab('interventi');
                      setActiveSheet(null);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                      filterType === t
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                    }`}
                  >
                    {ENTRY_TYPE_META[t].shortLabel}
                  </button>
                ))}
              </div>
            </div>
          )}

          {!readOnly && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-spesa-border">
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenNewLog();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Registra intervento o spesa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenEditProfile();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-sm font-medium text-slate-800 dark:text-stone-100"
              >
                <Pencil className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Modifica dati veicolo e km</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenEditPolicy();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-sm font-medium text-slate-800 dark:text-stone-100"
              >
                <Shield className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Modifica polizza assicurativa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onTriggerUploadForSlot('polizza_contratto');
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-sm font-medium text-slate-800 dark:text-stone-100"
              >
                <Upload className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Carica PDF o foto documento</span>
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-spesa-border space-y-1.5">
            {onOpenReminders && (
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenReminders();
                }}
                className="min-h-[46px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
              >
                <Bell className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Apri Promemoria Auto ({enrichedCarReminders.length})</span>
              </button>
            )}
            {onOpenDocuments && (
              <button
                type="button"
                onClick={() => {
                  setActiveSheet(null);
                  onOpenDocuments();
                }}
                className="min-h-[46px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
              >
                <FileText className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Apri sezione Documenti</span>
              </button>
            )}
            <a
              href="https://www.ilportaledellautomobilista.it/web/portale-automobilista/verifica-ultima-revisione"
              target="_blank"
              rel="noreferrer"
              className="min-h-[46px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
              <span>Verifica Revisione (Portale Automobilista)</span>
            </a>
            <a
              href="https://online.aci.it/acinet/calcolobollo/"
              target="_blank"
              rel="noreferrer"
              className="min-h-[46px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
              <span>Calcolo Bollo ACI</span>
            </a>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== GLOSSARY SHEET (z-[80]) ==================== */}
      {showGlossarySheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setShowGlossarySheet(false)}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Guida semplice termini assicurazione"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
          <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 dark:text-emerald-300">
              <BookOpen className="w-4 h-4" />
              <span>Guida semplice all&apos;assicurazione</span>
            </div>
            <button
              type="button"
              onClick={() => setShowGlossarySheet(false)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400"
              aria-label="Chiudi guida"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-2.5">
            {INSURANCE_GLOSSARY.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 p-3.5 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-stone-100">
                    {item.term}
                  </h4>
                  <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 shrink-0">
                    {item.shortTag}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
                  {item.summary}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300/90 leading-relaxed">
                  <strong>Perché conta:</strong> {item.whyItMatters}
                </p>
              </div>
            ))}
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== ACTION SHEET: INTERVENTO (z-[80]) ==================== */}
      {liveActionLog && !readOnly && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActionLog(null)}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel={liveActionLog.title}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                {liveActionLog.title}
              </div>
              <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
                {[
                  (ENTRY_TYPE_META[liveActionLog.entryType] || ENTRY_TYPE_META.manutenzione)
                    .shortLabel,
                  liveActionLog.date,
                  liveActionLog.km !== undefined
                    ? `${liveActionLog.km.toLocaleString('it-IT')} km`
                    : '',
                  liveActionLog.costEur !== undefined ? formatEur(liveActionLog.costEur) : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {(liveActionLog.workshop || liveActionLog.notes) && (
                <div className="text-xs text-slate-600 dark:text-stone-300 mt-1">
                  {liveActionLog.workshop}
                  {liveActionLog.workshop && liveActionLog.notes ? ' · ' : ''}
                  {liveActionLog.notes}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setActionLog(null)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              const target = liveActionLog;
              setActionLog(null);
              onOpenEditLog(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
          >
            <Pencil className="w-4 h-4 shrink-0" />
            <span>Modifica intervento</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const target = liveActionLog;
              setActionLog(null);
              onRequestDeleteLog(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Elimina intervento</span>
          </button>
        </SwipeableSheet>
      )}

      {/* ==================== ACTION SHEET: DOCUMENTO (z-[80]) ==================== */}
      {actionDocTarget && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActionDocTarget(null)}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[min(85vh,100%)] overflow-y-auto bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel={actionDocTarget.doc.title}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                {actionDocTarget.doc.title}
              </div>
              <div className="text-xs text-slate-500 dark:text-stone-400 truncate mt-0.5 tabular-nums">
                {[
                  resolveDocumentDisplayFileName(actionDocTarget.doc.fileName, '', ''),
                  actionDocTarget.doc.fileSize
                    ? formatFileSize(actionDocTarget.doc.fileSize)
                    : '',
                  actionDocTarget.doc.expiryDate
                    ? `Scad. ${actionDocTarget.doc.expiryDate}`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ') || `${actionDocTarget.doc.provider || 'Auto'} · ${formattedPlate}`}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActionDocTarget(null)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400 dark:text-stone-400"
              aria-label="Chiudi"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {canPreviewDoc(actionDocTarget.doc) && (
            <button
              type="button"
              onClick={() => {
                const target = actionDocTarget.doc;
                setActionDocTarget(null);
                onPreviewDoc(target);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
            >
              <Eye className="w-4 h-4 shrink-0" />
              <span>
                {isPdfDoc(actionDocTarget.doc) ? 'Visualizza PDF' : 'Visualizza documento'}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={downloadingDocId === actionDocTarget.doc.id}
            onClick={() => {
              const target = actionDocTarget.doc;
              setActionDocTarget(null);
              void onDownloadDoc(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
          >
            <Download className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
            <span>
              {isPdfDoc(actionDocTarget.doc) && !readOnly
                ? 'Scarica PDF sul telefono'
                : 'Scarica sul telefono'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              const target = actionDocTarget.doc;
              setActionDocTarget(null);
              onShareDoc(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
          >
            <Share2 className="w-4 h-4 shrink-0 text-slate-500 dark:text-stone-400" />
            <span>Condividi</span>
          </button>

          {!readOnly && actionDocTarget.slotType && (
            <button
              type="button"
              onClick={() => {
                const slotType = actionDocTarget.slotType!;
                setActionDocTarget(null);
                onTriggerUploadForSlot(slotType);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-medium text-slate-800 dark:text-stone-100 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
            >
              <Upload className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Carica nuova versione</span>
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              onClick={() => {
                const target = actionDocTarget.doc;
                setActionDocTarget(null);
                onRequestDeleteDoc(target);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3.5 rounded-2xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina documento</span>
            </button>
          )}
        </SwipeableSheet>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
