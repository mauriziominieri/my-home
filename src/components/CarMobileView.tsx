import React, { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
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
  Lock,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Share2,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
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
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

const Panda3DViewerLazy = lazy(() =>
  import('./Panda3DViewer').then((m) => ({ default: m.Panda3DViewer }))
);

export type CarMobileTabId =
  | 'panoramica'
  | 'interventi'
  | 'documenti'
  | 'polizza'
  | 'tecnica';

type LogSortKey = 'date' | 'cost' | 'km';
type TechGroupId = 'gpl' | 'manutenzione' | 'gomme';
type PolicySubTabId = 'veicolo' | 'assicurazione' | 'soggetti';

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
    accentClass: 'text-slate-700 dark:text-slate-300',
    tileBgClass: 'bg-slate-200/70 dark:bg-slate-800',
    icon: Car,
  },
};

const LOG_SORT_OPTIONS: readonly SplitSortOption<LogSortKey>[] = [
  { key: 'date', label: 'Data intervento', shortLabel: 'Data', defaultDir: 'desc' },
  { key: 'cost', label: 'Importo (€)', shortLabel: 'Importo', defaultDir: 'desc' },
  { key: 'km', label: 'Chilometraggio', shortLabel: 'Km', defaultDir: 'desc' },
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
  const [logSortKey, setLogSortKey] = useState<LogSortKey>('date');
  const [logSortDir, setLogSortDir] = useState<SplitSortDirection>('desc');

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
  const [showActionsSheet, setShowActionsSheet] = useState(false);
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

  // VisualViewport rAF sync for iOS Safari keyboard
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

  // First-tap instant focus on iOS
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

  // Unified search across logs, docs, reminders, and technical/policy entries
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        logs: [] as CarLogEntry[],
        docs: [] as HomeDocumentRecord[],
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
          <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.label}</div>
          <div
            className={`text-[13px] mt-0.5 tabular-nums break-words ${
              isPlaceholder
                ? 'text-slate-400 dark:text-slate-500 italic'
                : 'text-slate-900 dark:text-slate-100 font-semibold'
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
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{isCopied ? 'Copiato' : 'Copia'}</span>
          </button>
        )}
      </div>
    );
  }

  const deadlines = [
    {
      label: 'Assicurazione',
      value: effectiveInsuranceExpiry,
      sub: effectiveCompany || 'ConTe.it',
      onTap: () => {
        triggerHaptic('selection');
        setActiveTab('polizza');
      },
    },
    {
      label: 'Bollo Auto',
      value: profile.bolloExpiry,
      sub: 'Tassa annuale',
      onTap: () => {
        triggerHaptic('selection');
        if (!readOnly) onOpenEditProfile();
      },
    },
    {
      label: 'Revisione',
      value: profile.revisioneExpiry,
      sub: 'Controllo biennale',
      onTap: () => {
        triggerHaptic('selection');
        setActiveTab('tecnica');
      },
    },
  ];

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

  // ==================== BOTTOM THUMB-DOCK (PORTALED) ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`md:hidden fixed inset-x-0 ${
        drawerOpen
          ? 'top-0 h-[100dvh] z-[75] flex flex-col justify-end overflow-hidden bg-slate-950/50 backdrop-blur-[2px]'
          : 'bottom-0 z-[70] pointer-events-none'
      }`}
      onClick={(e) => {
        if (drawerOpen && e.target === e.currentTarget) {
          closeDrawer();
        }
      }}
    >
      <div
        className={`w-full pointer-events-auto bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800 shadow-[0_-10px_30px_-12px_rgba(15,23,42,0.22)] ${
          drawerOpen ? 'rounded-t-3xl flex flex-col max-h-full overflow-hidden' : ''
        }`}
        style={
          drawerOpen && dragOffsetY > 0
            ? {
                transform: `translateY(${dragOffsetY}px)`,
                transition: isDragging ? 'none' : 'transform 200ms ease-out',
              }
            : undefined
        }
        onTouchStart={drawerOpen ? (e) => handleSwipeStart(e, false) : undefined}
        onTouchMove={drawerOpen ? (e) => handleSwipeMove(e, false) : undefined}
        onTouchEnd={drawerOpen ? handleSwipeEnd : undefined}
        onTouchCancel={drawerOpen ? handleSwipeEnd : undefined}
      >
        {drawerOpen && (
          <>
            <div className="pt-2.5 pb-1 flex flex-col items-center shrink-0">
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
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
              className="flex-1 min-h-0 overflow-y-auto px-3 pb-2 space-y-3"
            >
              {!searchQuery.trim() ? (
                <div className="py-5 text-center space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    Cerca un intervento, un documento di bordo, il telaio, il codice vernice o una garanzia.
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {['Tagliando', 'GPL', 'Olio', 'Batteria', 'Telaio', 'Polizza'].map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSearchQuery(chip);
                        }}
                        className="min-h-[36px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>
              ) : totalSearchHits === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nessun risultato per &quot;{searchQuery}&quot;.
                </div>
              ) : (
                <>
                  {searchResults.logs.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Interventi &amp; Spese ({searchResults.logs.length})
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                        {searchResults.logs.map((log) => (
                          <button
                            key={log.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer();
                              setActiveTab('interventi');
                              setActionLog(log);
                            }}
                            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {log.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                                {log.date}
                                {log.km !== undefined ? ` · ${log.km.toLocaleString('it-IT')} km` : ''}
                              </div>
                            </div>
                            {log.costEur !== undefined && (
                              <span className="font-mono font-bold text-xs text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                                {formatEur(log.costEur)}
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.docs.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Documenti di bordo ({searchResults.docs.length})
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                        {searchResults.docs.map((docItem) => (
                          <button
                            key={docItem.id}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer();
                              if (canPreviewDoc(docItem)) {
                                onPreviewDoc(docItem);
                              } else {
                                setActionDocTarget({ doc: docItem });
                              }
                            }}
                            className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {resolveDocumentDisplayFileName(
                                  docItem.title,
                                  docItem.fileName,
                                  'Documento auto'
                                )}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {docItem.provider || formattedPlate}
                                {docItem.expiryDate ? ` · Scad. ${docItem.expiryDate}` : ''}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {searchResults.specs.length > 0 && (
                    <div className="space-y-1">
                      <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        Specifiche &amp; Polizza ({searchResults.specs.length})
                      </div>
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                        {searchResults.specs.map((spec) => (
                          <button
                            key={spec.label}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer();
                              setActiveTab(spec.targetTab);
                            }}
                            className="w-full min-h-[50px] px-3.5 py-2 flex items-center justify-between gap-2 text-left active:bg-slate-50 dark:active:bg-slate-800/60"
                          >
                            <div className="min-w-0">
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {spec.label}
                              </div>
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate tabular-nums">
                                {spec.value}
                              </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </>
        )}

        <form
          ref={idleFormRef}
          onSubmit={(e) => {
            e.preventDefault();
            closeDrawer();
          }}
          onClick={activateDrawerFromClick}
          className="flex items-center gap-2 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] shrink-0"
        >
          <div className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              ref={inputRef}
              type="search"
              enterKeyHint="search"
              value={searchQuery}
              onFocus={() => !drawerOpen && setDrawerOpen(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca interventi, codici, PDF..."
              className="flex-1 min-w-0 bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                data-bar-action="true"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearchQuery('');
                }}
                aria-label="Cancella ricerca"
                className="w-8 h-8 -mr-1 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            data-bar-action="true"
            onClick={() => {
              triggerHaptic('light');
              if (drawerOpen) closeDrawer();
              setShowActionsSheet(true);
            }}
            aria-label="Azioni veicolo e link utili"
            className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          {drawerOpen ? (
            <button
              type="button"
              data-bar-action="true"
              onClick={closeDrawer}
              aria-label="Chiudi ricerca"
              className="h-11 px-3.5 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 text-xs font-semibold shrink-0"
            >
              Chiudi
            </button>
          ) : !readOnly ? (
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
                className="h-11 px-3.5 rounded-2xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-transform disabled:opacity-60"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>Carica PDF</span>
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
                className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                <Pencil className="w-4.5 h-4.5" />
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
                className="w-11 h-11 rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 flex items-center justify-center shrink-0 active:scale-95 transition-transform"
              >
                <Plus className="w-4.5 h-4.5" />
              </button>
            )
          ) : null}
        </form>
      </div>
    </div>
  );

  return (
    <div className="md:hidden pb-24 space-y-3.5 select-none [-webkit-touch-callout:none]">
      {/* ==================== MOBILE HEADER ==================== */}
      <header className="space-y-2 pt-0.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100 leading-tight break-words">
              {insurancePolicy.vehicleFullName || `${profile.brand} ${profile.model}`}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenEditProfile();
                }}
                aria-label="Modifica dati veicolo"
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-sky-600 dark:text-sky-400 active:scale-95 transition-transform"
              >
                <Pencil className="w-4.5 h-4.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowActionsSheet(true);
              }}
              aria-label="Menu rapido veicolo"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Clean Europlate + unboxed specs */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="inline-flex items-stretch rounded-md overflow-hidden border border-slate-300 dark:border-slate-600 bg-white shadow-2xs select-all shrink-0">
            <div className="w-3 bg-blue-700 flex flex-col items-center justify-end pb-0.5 text-[7px] font-bold text-white leading-none">
              I
            </div>
            <div className="px-2 py-0.5 font-mono text-xs font-black tracking-wider text-slate-950 whitespace-nowrap">
              {formattedPlate}
            </div>
            <div className="w-2 bg-blue-700" />
          </div>

          <div className="text-[12.5px] text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
            <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
              {totals.displayKm > 0
                ? `${totals.displayKm.toLocaleString('it-IT')} km`
                : '150.000 km'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{profile.fuelType || 'Benzina / GPL'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-emerald-700 dark:text-emerald-300">
              GPL{' '}
              {profile.lpgTankLiters !== undefined
                ? `${profile.lpgTankLiters.toFixed(2).replace('.', ',')} L`
                : '31,84 L'}
            </span>
          </div>
        </div>
      </header>

      <AccessUnlockBanner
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
              ? 'bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
              : docNotice.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35 text-emerald-800 dark:text-emerald-200'
                : 'bg-sky-50 dark:bg-sky-500/10 border-sky-200 dark:border-sky-500/30 text-sky-800 dark:text-sky-200'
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
            className="min-w-[38px] min-h-[38px] -mr-1 inline-flex items-center justify-center rounded-xl shrink-0 opacity-70 hover:opacity-100"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== THUMB-SWIPEABLE TABS ==================== */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab(tab.id);
              }}
              className={`min-h-[42px] px-3.5 py-2 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: PANORAMICA ==================== */}
      {activeTab === 'panoramica' && (
        <div className="space-y-4">
          {/* 2x2 Hero Deadlines & Policy Bento */}
          <div className="grid grid-cols-2 gap-2.5">
            {deadlines.map((d) => {
              const days = getDaysRemaining(d.value);
              const expired = days !== null && days < 0;
              const urgent = days !== null && !expired && days <= 30;
              return (
                <button
                  key={d.label}
                  type="button"
                  onClick={d.onTap}
                  className={`text-left rounded-2xl p-3.5 border transition-transform active:scale-[0.98] ${
                    expired
                      ? 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/40'
                      : urgent
                        ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-500/40'
                        : 'bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    {d.label}
                  </div>
                  <div className="text-[15px] font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                    {d.value || 'Da inserire'}
                  </div>
                  <div className="text-[11px] mt-0.5 truncate tabular-nums">
                    {days !== null ? (
                      expired ? (
                        <span className="text-rose-700 dark:text-rose-300 font-semibold">
                          Scaduta da {Math.abs(days)} gg
                        </span>
                      ) : (
                        <span
                          className={
                            urgent
                              ? 'text-amber-700 dark:text-amber-300 font-semibold'
                              : 'text-emerald-700 dark:text-emerald-300 font-medium'
                          }
                        >
                          Tra {days} giorni
                        </span>
                      )
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">{d.sub}</span>
                    )}
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('polizza');
              }}
              className="text-left rounded-2xl p-3.5 bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200/90 dark:border-emerald-500/35 transition-transform active:scale-[0.98]"
            >
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Premio Polizza
              </div>
              <div className="text-[15px] font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5 truncate">
                {formatEur(insurancePolicy.totalPremiumEur)}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate tabular-nums">
                {effectiveCompany || insurancePolicy.company} · CU {insurancePolicy.classCu}
              </div>
            </button>
          </div>

          {/* 3D Interactive Fiat Panda Card (Collapsible, mounted only on mobile viewport) */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setShow3DModel((v) => !v);
              }}
              className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-2 text-left"
            >
              <div className="flex items-center gap-2 min-w-0">
                <Car className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Modello 3D Interattivo
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Tocca cofano, baule, batteria o GPL per ispezionare
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                  show3DModel ? 'rotate-180' : ''
                }`}
              />
            </button>
            {show3DModel && isMobileViewport && (
              <div className="px-2 pb-2">
                <Suspense
                  fallback={
                    <div className="h-[340px] rounded-xl bg-slate-900 flex items-center justify-center text-xs text-slate-300">
                      Caricamento modello 3D Fiat Panda...
                    </div>
                  }
                >
                  <Panda3DViewerLazy
                    plate={formattedPlate}
                    brand={profile.brand}
                    model={profile.model}
                    fuelType={profile.fuelType}
                    lpgTankLiters={profile.lpgTankLiters}
                    currentKm={totals.displayKm > 0 ? totals.displayKm : profile.currentKm}
                    profile={profile}
                    batteryReminderCapacity={batteryReminderCapacity}
                  />
                </Suspense>
              </div>
            )}
          </section>

          {/* 3 Compact Shortcut Rows */}
          <div className="bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('documenti');
              }}
              className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800/50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-sky-500/12 dark:bg-sky-400/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                    Documenti di bordo
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {docSlotStats.covered}/{docSlotStats.total} essenziali · {carDocuments.length} file
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('polizza');
              }}
              className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800/50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100 truncate">
                    Polizza {effectiveCompany || insurancePolicy.company}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {activeCoverages.length} garanzie · Classe CU {insurancePolicy.classCu}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setActiveTab('tecnica');
              }}
              className="w-full min-h-[60px] px-3.5 py-3 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-slate-800/50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-amber-400/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <Wrench className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                    Tecnica, Olio &amp; GPL
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                    {effectiveBatteryPct !== undefined
                      ? `Batteria ${effectiveBatteryPct}% · `
                      : ''}
                    {profile.tireSize || 'Olio, gomme, telaio e codici'}
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>

          {/* Quick PDF Upload CTA */}
          {!readOnly && (
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Carica PDF o foto documento
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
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
                className="min-h-[44px] px-3.5 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded-xl inline-flex items-center gap-1.5 shrink-0 disabled:opacity-60"
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span>{uploadingDoc ? 'Salvo...' : 'Carica'}</span>
              </button>
            </div>
          )}

          {/* Ultimi Interventi */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Ultimi interventi ({logs.length})</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setActiveTab('interventi');
                }}
                className="min-h-[36px] inline-flex items-center gap-1 px-2 text-xs font-semibold text-sky-700 dark:text-sky-300"
              >
                <span>Tutti</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {allLogsNewestFirst.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2.5">
                <p>Nessun intervento registrato.</p>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={onOpenNewLog}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 rounded-xl"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Aggiungi intervento</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                        !readOnly ? 'active:bg-slate-50 dark:active:bg-slate-800/50 cursor-pointer' : ''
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
                          <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100 truncate">
                            {log.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums mt-0.5">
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
                          <span className="font-mono tabular-nums text-[14px] font-bold text-slate-900 dark:text-slate-100">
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
                            className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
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
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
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
              <div className="p-5 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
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
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                      className="w-full text-left px-4 py-3 flex items-center justify-between gap-3 active:bg-slate-50 dark:active:bg-slate-800/50"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[14px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {reminder.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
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
                      {onOpenReminders && <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />}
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
          {/* Summary 2-col KPI */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-3.5 space-y-0.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Totale Spese Auto
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatEur(totals.totalCost)}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                {logs.length} voci registrate
              </div>
            </div>
            <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-3.5 space-y-0.5">
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Chilometraggio
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300">
                {totals.displayKm > 0
                  ? `${totals.displayKm.toLocaleString('it-IT')} km`
                  : '150.000 km'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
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
                  ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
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
                      ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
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
              }}
              onToggleDirection={() =>
                setLogSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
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
                className="min-h-[38px] inline-flex items-center gap-1 px-3 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 rounded-xl"
              >
                <X className="w-3.5 h-3.5" />
                <span>Azzera</span>
              </button>
            )}
          </div>

          {/* List */}
          {sortedFilteredLogs.length === 0 ? (
            <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-8 text-center space-y-3">
              <Wrench className="w-7 h-7 text-slate-400 mx-auto" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Nessun intervento trovato
              </div>
              {!readOnly && (
                <button
                  type="button"
                  onClick={onOpenNewLog}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-sky-600 dark:bg-sky-400 rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registra intervento</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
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
                      !readOnly ? 'active:bg-slate-50 dark:active:bg-slate-800/50 cursor-pointer' : ''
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
                        <div className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                          {log.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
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
                          <div className="text-xs text-slate-600 dark:text-slate-400 break-words">
                            {log.workshop ? `${log.workshop}${log.notes ? ' · ' : ''}` : ''}
                            {log.notes}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {log.costEur !== undefined && (
                        <span className="font-mono tabular-nums text-[14.5px] font-bold text-slate-900 dark:text-slate-100">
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
                          className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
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
          <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Documenti di Bordo
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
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
                  className="min-h-[38px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 shrink-0"
                >
                  <span>Archivio</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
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
                    hasDoc
                      ? 'bg-emerald-50/50 dark:bg-emerald-950/15 border-emerald-200 dark:border-emerald-500/35'
                      : 'bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      {hasDoc ? (
                        <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                      ) : (
                        <FileText className="w-4.5 h-4.5 text-slate-400 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                          {slot.title}
                        </h3>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 mt-0.5">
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
                            className={`relative overflow-hidden rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-3 py-2.5 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/50 cursor-pointer ${getHapticCardClass(
                              itemKey
                            )}`}
                          >
                            {renderHoldProgressBar(itemKey)}
                            <div className="w-9 h-9 rounded-lg bg-emerald-500/12 dark:bg-emerald-400/15 flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
                                {displayTitle}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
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
                              className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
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
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl active:scale-[0.99] transition-transform disabled:opacity-60"
                    >
                      <Upload className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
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
            <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200">
                Altri documenti auto ({otherCarDocuments.length})
              </div>
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                      className={`relative overflow-hidden px-3.5 py-3 flex items-center gap-2.5 active:bg-slate-50 dark:active:bg-slate-800/50 cursor-pointer ${getHapticCardClass(
                        itemKey
                      )}`}
                    >
                      {renderHoldProgressBar(itemKey)}
                      <div className="w-9 h-9 rounded-lg bg-sky-500/12 dark:bg-sky-400/15 flex items-center justify-center shrink-0">
                        <FileText className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100 truncate">
                          {docItem.title}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 tabular-nums">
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
                        className="w-10 h-11 -mr-1.5 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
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
          {/* Hero Policy Summary */}
          <section className="rounded-2xl border border-emerald-200/90 dark:border-emerald-500/35 bg-emerald-50/70 dark:bg-emerald-950/20 p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                  <span>Polizza Assicurativa</span>
                </div>
                <div className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5 truncate">
                  {insurancePolicy.company}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400 tabular-nums mt-0.5">
                  CU {insurancePolicy.classCu} · Interna {insurancePolicy.classInternal}
                  {insurancePolicy.policyNumber ? ` · #${insurancePolicy.policyNumber}` : ''}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-lg font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                  {formatEur(insurancePolicy.totalPremiumEur)}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {insurancePolicy.paymentFrequency}
                </div>
              </div>
            </div>

            <div className="text-xs text-slate-700 dark:text-slate-300 tabular-nums pt-2 border-t border-emerald-200/70 dark:border-emerald-500/20 flex items-center justify-between gap-2">
              <span>
                {insurancePolicy.startDate} →{' '}
                <strong className="text-slate-900 dark:text-slate-100">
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
                className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-sky-700 dark:text-sky-300"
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
                  className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Modifica polizza</span>
                </button>
              )}
            </div>
          </section>

          {/* Garanzie Attive */}
          <section className="space-y-2">
            <div className="px-1 text-xs font-bold text-slate-700 dark:text-slate-300">
              Garanzie attive ({activeCoverages.length})
            </div>
            <div className="bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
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
                        <div className="text-[14px] font-bold text-slate-900 dark:text-slate-100">
                          {cov.name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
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
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-2 border-t border-slate-100 dark:border-slate-800">
                        {cov.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          {/* Segmented Sub-Panel: Veicolo | Bonus Malus | Contraente */}
          <div className="flex items-center gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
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
                className={`flex-1 min-h-[40px] px-2 py-1.5 text-xs font-semibold rounded-xl transition-colors ${
                  policySubTab === sub.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-4 divide-y divide-slate-100 dark:divide-slate-800/80">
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
                    <span className="inline-flex items-center gap-1 text-[11px] font-normal text-slate-500">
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
                  <Lock className="w-6 h-6 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    I dati anagrafici completi sono visibili solo dopo l&apos;accesso.
                  </p>
                  {onSignIn && (
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-sky-600 text-white rounded-xl"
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
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-3.5">
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                  Scheda Tecnica &amp; Codici
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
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
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOpenTechGroups((p) => ({ ...p, gpl: !p.gpl }));
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 text-left"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <Fuel className="w-4 h-4 shrink-0" />
                <span>Motorizzazione &amp; GPL</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  openTechGroups.gpl ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openTechGroups.gpl && (
              <div className="px-4 py-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                {gplRows.map(renderSpecRow)}
              </div>
            )}
          </section>

          {/* Group 2: Manutenzione */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOpenTechGroups((p) => ({ ...p, manutenzione: !p.manutenzione }));
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 text-left"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-sky-700 dark:text-sky-300">
                <Wrench className="w-4 h-4 shrink-0" />
                <span>Olio, Batteria &amp; Tagliandi</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  openTechGroups.manutenzione ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openTechGroups.manutenzione && (
              <div className="px-4 py-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                {maintenanceRows.map(renderSpecRow)}
              </div>
            )}
          </section>

          {/* Group 3: Gomme & Codici */}
          <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/90 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setOpenTechGroups((p) => ({ ...p, gomme: !p.gomme }));
              }}
              className="w-full min-h-[50px] px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 text-left"
            >
              <span className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300">
                <Gauge className="w-4 h-4 shrink-0" />
                <span>Gomme, Codici &amp; Libretto</span>
              </span>
              <ChevronDown
                className={`w-4 h-4 text-slate-400 transition-transform ${
                  openTechGroups.gomme ? 'rotate-180' : ''
                }`}
              />
            </button>
            {openTechGroups.gomme && (
              <div className="px-4 py-3 divide-y divide-slate-100 dark:divide-slate-800/80">
                {codesRows.map(renderSpecRow)}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== QUICK ACTIONS & LINKS SHEET (z-[80]) ==================== */}
      {showActionsSheet && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setShowActionsSheet(false)}
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2 shadow-2xl animate-sheet-slide-up"
          ariaLabel="Azioni veicolo"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-1" />
          <div className="px-1 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Azioni Veicolo &amp; Link Utili
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {formattedPlate} · {profile.brand} {profile.model}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowActionsSheet(false)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400"
              aria-label="Chiudi menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {!readOnly && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setShowActionsSheet(false);
                  onOpenNewLog();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Registra intervento o spesa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowActionsSheet(false);
                  onOpenEditProfile();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Pencil className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Modifica dati veicolo e km</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowActionsSheet(false);
                  onOpenEditPolicy();
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Shield className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <span>Modifica polizza assicurativa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowActionsSheet(false);
                  onTriggerUploadForSlot('polizza_contratto');
                }}
                className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Upload className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Carica PDF o foto documento</span>
              </button>
            </div>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
            {onOpenReminders && (
              <button
                type="button"
                onClick={() => {
                  setShowActionsSheet(false);
                  onOpenReminders();
                }}
                className="min-h-[46px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <Bell className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Apri Promemoria Auto ({enrichedCarReminders.length})</span>
              </button>
            )}
            {onOpenDocuments && (
              <button
                type="button"
                onClick={() => {
                  setShowActionsSheet(false);
                  onOpenDocuments();
                }}
                className="min-h-[46px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <FileText className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
                <span>Apri sezione Documenti</span>
              </button>
            )}
            <a
              href="https://www.ilportaledellautomobilista.it/web/portale-automobilista/verifica-ultima-revisione"
              target="_blank"
              rel="noreferrer"
              className="min-h-[46px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-slate-500" />
              <span>Verifica Revisione (Portale Automobilista)</span>
            </a>
            <a
              href="https://online.aci.it/acinet/calcolobollo/"
              target="_blank"
              rel="noreferrer"
              className="min-h-[46px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ExternalLink className="w-4 h-4 shrink-0 text-slate-500" />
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
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Guida semplice termini assicurazione"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 shrink-0" />
          <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 text-sm font-bold text-sky-700 dark:text-sky-300">
              <BookOpen className="w-4 h-4" />
              <span>Guida semplice all&apos;assicurazione</span>
            </div>
            <button
              type="button"
              onClick={() => setShowGlossarySheet(false)}
              className="w-10 h-10 -mr-1 rounded-xl flex items-center justify-center text-slate-400"
              aria-label="Chiudi guida"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-2.5">
            {INSURANCE_GLOSSARY.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {item.term}
                  </h4>
                  <span className="text-[11px] font-medium text-sky-700 dark:text-sky-300 shrink-0">
                    {item.shortTag}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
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
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel={liveActionLog.title}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {liveActionLog.title}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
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
              <div className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                {liveActionLog.workshop}
                {liveActionLog.workshop && liveActionLog.notes ? ' · ' : ''}
                {liveActionLog.notes}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const target = liveActionLog;
              setActionLog(null);
              onOpenEditLog(target);
            }}
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Elimina intervento</span>
          </button>

          <button
            type="button"
            onClick={() => setActionLog(null)}
            className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1"
          >
            Annulla
          </button>
        </SwipeableSheet>
      )}

      {/* ==================== ACTION SHEET: DOCUMENTO (z-[80]) ==================== */}
      {actionDocTarget && (
        <SwipeableSheet
          portal
          mobileBreakpoint="md"
          onDismiss={() => setActionDocTarget(null)}
          backdropClassName="fixed inset-0 z-[80] flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
          sheetClassName="w-full max-h-[85dvh] overflow-y-auto bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-1.5 shadow-2xl animate-sheet-slide-up"
          ariaLabel={actionDocTarget.doc.title}
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mb-2" />
          <div className="px-2 pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {actionDocTarget.doc.title}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 tabular-nums">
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

          {canPreviewDoc(actionDocTarget.doc) && (
            <button
              type="button"
              onClick={() => {
                const target = actionDocTarget.doc;
                setActionDocTarget(null);
                onPreviewDoc(target);
              }}
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-sky-700 dark:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800"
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
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Download className="w-4 h-4 shrink-0 text-slate-500" />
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
            className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Share2 className="w-4 h-4 shrink-0 text-slate-500" />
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Upload className="w-4 h-4 shrink-0 text-sky-600 dark:text-sky-400" />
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
              className="min-h-[48px] w-full flex items-center gap-3 px-3 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="w-4 h-4 shrink-0" />
              <span>Elimina documento</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActionDocTarget(null)}
            className="min-h-[44px] w-full rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 mt-1"
          >
            Annulla
          </button>
        </SwipeableSheet>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
