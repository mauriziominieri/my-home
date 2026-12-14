import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  Filter,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  MoreHorizontal,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  VintedItemCategory,
  VintedSaleRecord,
  VintedSaleStatus,
} from '../types/home';
import { VINTED_CATEGORIES, VINTED_STATUS_META } from '../utils/vintedStore';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type VintedMobileSortField = 'date' | 'profit' | 'price';
type VintedMobileLayoutMode = 'grid' | 'list';
type VintedArtKind = 'profit' | 'revenue' | 'items' | 'best';

const VINTED_MOBILE_LAYOUT_KEY = 'myhome_vinted_mobile_layout_v1';
const VINTED_MOBILE_SHOW_KPI_KEY = 'myhome_vinted_mobile_show_kpi_v1';

function readStoredLayout(key: string): VintedMobileLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    return window.localStorage.getItem(key) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readStoredBool(key: string, defaultValue: boolean): boolean {
  if (typeof window === 'undefined') return defaultValue;
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return defaultValue;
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
  'border-rose-400/75 dark:border-rose-400/45 bg-gradient-to-b from-rose-50/90 to-rose-100/45 dark:from-rose-950/40 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]';

const VintedMetricArt = React.memo(function VintedMetricArt({
  kind,
  className = 'w-11 h-11',
}: {
  kind: VintedArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'profit':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M12.5 24 L17.5 18.8 L21.2 21.6 L27.2 14.8"
              fill="none"
              stroke="#047857"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M23.5 14.8 H27.2 V18.5"
              fill="none"
              stroke="#047857"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'revenue':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <rect
              x="12"
              y="14"
              width="16"
              height="12"
              rx="2.6"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.2"
            />
            <circle cx="20" cy="20" r="3" fill="#f0f9ff" stroke="#0369a1" strokeWidth="1.1" />
            <path
              d="M14.2 17.2 H15.6 M24.4 22.8 H25.8"
              stroke="#f0f9ff"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        );
      case 'best':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <path
              d="M20 12.2 L22.3 16.9 L27.5 17.7 L23.8 21.3 L24.6 26.5 L20 24.1 L15.4 26.5 L16.2 21.3 L12.5 17.7 L17.7 16.9 Z"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
          </>
        );
      case 'items':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ccfbf1" stroke="#0d9488" strokeWidth="1.3" />
            <path
              d="M14 16 L20 12.8 L26 16 V24 L20 27.2 L14 24 Z"
              fill="#2dd4bf"
              stroke="#0f766e"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M14 16 L20 19.2 L26 16 M20 19.2 V27.2"
              fill="none"
              stroke="#0f766e"
              strokeWidth="1.2"
              strokeLinejoin="round"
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

export interface VintedMobileViewProps {
  sales: VintedSaleRecord[];
  filteredSales: VintedSaleRecord[];
  stats: {
    totalProfit: number;
    grossRevenue: number;
    pendingBalance: number;
    avgProfit: number;
    bestSale: VintedSaleRecord | null;
    count: number;
    categoryBreakdown: Array<{
      cat: string;
      count: number;
      profit: number;
    }>;
  };
  years: string[];
  statusCounts: Record<VintedSaleStatus, number>;
  search: string;
  onChangeSearch: (value: string) => void;
  filterStatus: 'all' | VintedSaleStatus;
  onChangeFilterStatus: (status: 'all' | VintedSaleStatus) => void;
  filterCat: 'all' | VintedItemCategory;
  onChangeFilterCat: (cat: 'all' | VintedItemCategory) => void;
  filterYear: string;
  onChangeFilterYear: (year: string) => void;
  sortField: VintedMobileSortField;
  sortDirection: SplitSortDirection;
  sortOptions: readonly SplitSortOption<VintedMobileSortField>[];
  onChangeSortKey: (key: VintedMobileSortField, defaultDir: SplitSortDirection) => void;
  onToggleSortDirection: () => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  readOnly: boolean;
  onSignIn?: () => void;
  importNotice: string | null;
  onDismissImportNotice: () => void;
  advancingId: string | null;
  onAdvanceStatus: (sale: VintedSaleRecord) => Promise<void>;
  onOpenNewForm: () => void;
  onOpenEditForm: (sale: VintedSaleRecord) => void;
  onRequestDelete: (sale: VintedSaleRecord) => void;
  onOpenCsvImport?: () => void;
  canCsvImport: boolean;
}

const STATUS_SHORT_LABELS: Record<VintedSaleStatus, string> = {
  venduto: 'Da spedire',
  spedito: 'In transito',
  completato: 'Completato',
};

const STATUS_TEXT_TONES: Record<VintedSaleStatus, string> = {
  venduto: 'text-amber-700 dark:text-amber-300',
  spedito: 'text-sky-700 dark:text-sky-300',
  completato: 'text-emerald-700 dark:text-emerald-300',
};

function formatEur(val: number): string {
  return `${val.toFixed(2).replace('.', ',')} €`;
}

export function VintedMobileView({
  sales,
  filteredSales,
  stats,
  years,
  statusCounts,
  search,
  onChangeSearch,
  filterStatus,
  onChangeFilterStatus,
  filterCat,
  onChangeFilterCat,
  filterYear,
  onChangeFilterYear,
  sortField,
  sortDirection,
  sortOptions,
  onChangeSortKey,
  onToggleSortDirection,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  onSignIn,
  importNotice,
  onDismissImportNotice,
  advancingId,
  onAdvanceStatus,
  onOpenNewForm,
  onOpenEditForm,
  onRequestDelete,
  onOpenCsvImport,
  canCsvImport,
}: VintedMobileViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [actionSale, setActionSale] = useState<VintedSaleRecord | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [layoutMode, setLayoutMode] = useState<VintedMobileLayoutMode>(
    () => getAppSettings().vintedMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().vintedMobileShowKpis
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.vintedMobileLayout !== layoutModeRef.current) {
        setLayoutMode(next.vintedMobileLayout);
      }
      if (next.vintedMobileShowKpis !== showKpisRef.current) {
        setShowKpis(next.vintedMobileShowKpis);
      }
    });
  }, []);

  const portalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef(0);
  const dragAllowedRef = useRef(false);

  const toggleLayoutMode = (next: VintedMobileLayoutMode) => {
    triggerHaptic('selection');
    setLayoutMode(next);
    try {
      window.localStorage.setItem(VINTED_MOBILE_LAYOUT_KEY, next);
    } catch {
      // ignore storage quota errors
    }
    updateAppSettings({ vintedMobileLayout: next });
  };

  const toggleShowKpis = () => {
    triggerHaptic('selection');
    setShowKpis((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(VINTED_MOBILE_SHOW_KPI_KEY, String(next));
      } catch {
        // ignore
      }
      updateAppSettings({ vintedMobileShowKpis: next });
      return next;
    });
  };

  // Android back gesture closes open bottom sheets / search drawer instead of leaving page
  const overlayOpen = Boolean(drawerOpen || showFilterSheet || settingsOpen || actionSale);
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeVintedMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeVintedMobileOverlay) {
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
      if (actionSale) {
        setActionSale(null);
      } else if (showFilterSheet) {
        setShowFilterSheet(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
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
  }, [overlayOpen, actionSale, showFilterSheet, settingsOpen, drawerOpen]);

  // Long-press haptics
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
      return 'scale-[0.97] ring-2 ring-emerald-400/80 dark:ring-emerald-400/70 shadow-md shadow-emerald-500/15';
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
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-emerald-500/20 dark:bg-emerald-400/20 overflow-hidden"
      >
        <span className="block h-full w-full bg-gradient-to-r from-teal-500 to-emerald-500 dark:from-teal-400 dark:to-emerald-400 animate-haptic-hold-fill" />
      </span>
    );
  }

  // VisualViewport rAF sync for iOS/Android soft keyboard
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
      closeDrawer();
    } else {
      setDragOffsetY(0);
    }
  }

  function handleSearchFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    closeDrawer();
  }

  const renderStatusIconTile = (saleStatus: VintedSaleStatus) => {
    switch (saleStatus) {
      case 'venduto':
        return (
          <div className="w-10 h-10 rounded-xl bg-amber-500/12 dark:bg-amber-400/15 flex items-center justify-center shrink-0">
            <Package className="w-4.5 h-4.5 text-amber-600 dark:text-amber-400" />
          </div>
        );
      case 'spedito':
        return (
          <div className="w-10 h-10 rounded-xl bg-sky-500/12 dark:bg-sky-400/15 flex items-center justify-center shrink-0">
            <Truck className="w-4.5 h-4.5 text-sky-600 dark:text-sky-400" />
          </div>
        );
      case 'completato':
        return (
          <div className="w-10 h-10 rounded-xl bg-emerald-500/12 dark:bg-emerald-400/15 flex items-center justify-center shrink-0">
            <PackageCheck className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
          </div>
        );
    }
  };

  const activeFilterCount =
    (filterStatus !== 'all' ? 1 : 0) +
    (filterCat !== 'all' ? 1 : 0) +
    (filterYear !== 'all' ? 1 : 0);

  const activeFilterSummaryTokens = useMemo(() => {
    const tokens: string[] = [];
    if (filterStatus !== 'all') tokens.push(STATUS_SHORT_LABELS[filterStatus]);
    if (filterCat !== 'all') tokens.push(filterCat);
    if (filterYear !== 'all') tokens.push(`Anno ${filterYear}`);
    if (search.trim()) tokens.push(`“${search.trim()}”`);
    return tokens;
  }, [filterStatus, filterCat, filterYear, search]);

  const bottomFilterLabel = useMemo(() => {
    if (filterCat !== 'all') return filterCat;
    if (filterYear !== 'all') return `Anno ${filterYear}`;
    if (filterStatus !== 'all') return STATUS_SHORT_LABELS[filterStatus];
    return 'Filtri';
  }, [filterCat, filterYear, filterStatus]);

  const drawerLiveResults = useMemo(() => {
    if (!search.trim()) return [];
    return filteredSales.slice(0, 8);
  }, [search, filteredSales]);

  // Keep synced reference of actionSale when sales update
  const liveActionSale = useMemo(() => {
    if (!actionSale) return null;
    return sales.find((s) => s.id === actionSale.id) || actionSale;
  }, [actionSale, sales]);

  const heroKpiCards = useMemo(
    () => [
      {
        id: 'profit',
        art: 'profit' as VintedArtKind,
        cornerLabel: sortField === 'profit' ? 'Ordinato' : 'Netto',
        cornerClass:
          stats.totalProfit < 0
            ? 'border-rose-300/80 bg-rose-100/90 text-rose-900 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200'
            : 'border-emerald-300/80 bg-emerald-100/90 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200',
        surfaceClass: stats.totalProfit < 0 ? CARD_SURFACE_ROSE : CARD_SURFACE_EMERALD,
        title: 'Profitto netto',
        value: formatEur(stats.totalProfit),
        subtitle: `Media ${formatEur(stats.avgProfit)} / art.`,
        subToneClass:
          stats.totalProfit < 0
            ? 'text-rose-700 dark:text-rose-300 font-medium'
            : 'text-emerald-700 dark:text-emerald-300 font-medium',
        onTap: () => {
          triggerHaptic('selection');
          if (sortField === 'profit') {
            onToggleSortDirection();
          } else {
            onChangeSortKey('profit', 'desc');
          }
        },
      },
      {
        id: 'revenue',
        art: 'revenue' as VintedArtKind,
        cornerLabel: stats.pendingBalance > 0 ? 'In attesa' : 'Incassi',
        cornerClass:
          stats.pendingBalance > 0
            ? 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200'
            : 'border-sky-300/80 bg-sky-100/90 text-sky-900 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200',
        surfaceClass: stats.pendingBalance > 0 ? CARD_SURFACE_AMBER : CARD_SURFACE_SKY,
        title: 'Incasso totale',
        value: formatEur(stats.grossRevenue),
        subtitle:
          stats.pendingBalance > 0
            ? `In arrivo ${formatEur(stats.pendingBalance)}`
            : 'Tutto incassato',
        subToneClass:
          stats.pendingBalance > 0
            ? 'text-amber-800 dark:text-amber-300 font-medium'
            : 'text-sky-700 dark:text-sky-300',
        onTap: () => {
          triggerHaptic('selection');
          if (filterStatus === 'spedito') {
            onChangeFilterStatus('venduto');
          } else if (filterStatus === 'venduto') {
            onChangeFilterStatus('all');
          } else if (statusCounts.spedito > 0) {
            onChangeFilterStatus('spedito');
          } else if (statusCounts.venduto > 0) {
            onChangeFilterStatus('venduto');
          } else {
            onChangeFilterStatus('all');
          }
        },
      },
      {
        id: 'items',
        art: 'items' as VintedArtKind,
        cornerLabel: filterStatus === 'completato' ? 'Filtrato' : 'Ordini',
        cornerClass:
          filterStatus === 'completato'
            ? 'border-emerald-300/80 bg-emerald-100/90 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200'
            : 'border-slate-200 bg-slate-100/90 text-slate-700 dark:border-spesa-border dark:bg-spesa-subtle dark:text-stone-300',
        surfaceClass:
          filterStatus === 'completato' ? CARD_SURFACE_EMERALD : CARD_SURFACE_NEUTRAL,
        title: 'Articoli venduti',
        value: `${stats.count}`,
        subtitle: `${statusCounts.completato} completati`,
        subToneClass: 'text-slate-600 dark:text-stone-300',
        onTap: () => {
          triggerHaptic('selection');
          onChangeFilterStatus(filterStatus === 'completato' ? 'all' : 'completato');
        },
      },
      {
        id: 'best',
        art: 'best' as VintedArtKind,
        cornerLabel: stats.bestSale ? 'Top' : 'Record',
        cornerClass: stats.bestSale
          ? 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200'
          : 'border-slate-200 bg-slate-100/90 text-slate-700 dark:border-spesa-border dark:bg-spesa-subtle dark:text-stone-300',
        surfaceClass: stats.bestSale ? CARD_SURFACE_AMBER : CARD_SURFACE_NEUTRAL,
        title: 'Miglior vendita',
        value: stats.bestSale ? formatEur(stats.bestSale.netProfitEur) : '—',
        subtitle: stats.bestSale ? stats.bestSale.title : 'Nessuna vendita',
        subToneClass: 'text-slate-600 dark:text-stone-300',
        onTap: () => {
          triggerHaptic('selection');
          if (stats.bestSale) {
            setActionSale(stats.bestSale);
          }
        },
      },
    ],
    [
      filterStatus,
      onChangeFilterStatus,
      onChangeSortKey,
      onToggleSortDirection,
      sortField,
      stats.avgProfit,
      stats.bestSale,
      stats.count,
      stats.grossRevenue,
      stats.pendingBalance,
      stats.totalProfit,
      statusCounts.completato,
      statusCounts.spedito,
      statusCounts.venduto,
    ]
  );

  // ==================== FILTER & SORT SHEET (z-[80]) ====================
  const filterSheetNode = showFilterSheet ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setShowFilterSheet(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Filtra e ordina vendite Vinted"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
            Filtra e Ordina Vendite
          </h3>
        </div>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onResetFilters();
            }}
            className="min-h-[38px] px-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 rounded-xl"
          >
            Azzera tutto
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setShowFilterSheet(false)}
            aria-label="Chiudi filtri"
            className="w-9 h-9 -mr-1 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-5">
        {/* Categoria */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Categoria
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onChangeFilterCat('all');
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                filterCat === 'all'
                  ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                  : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
              }`}
            >
              Tutte
            </button>
            {VINTED_CATEGORIES.map((c) => {
              const active = filterCat === c;
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onChangeFilterCat(active ? 'all' : c);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

        {/* Anno */}
        {years.length > 0 && (
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Anno vendita
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeFilterYear('all');
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  filterYear === 'all'
                    ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                    : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                }`}
              >
                Tutti
              </button>
              {years.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onChangeFilterYear(y);
                  }}
                  className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-mono font-semibold transition-colors ${
                    filterYear === y
                      ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Ordina */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Ordina risultati
          </div>
          <div className="space-y-1.5">
            {sortOptions.map((opt) => {
              const active = sortField === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    if (active) {
                      onToggleSortDirection();
                    } else {
                      onChangeSortKey(opt.key, opt.defaultDir || 'desc');
                    }
                  }}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-300 dark:border-emerald-500/45'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
                    {active ? (
                      <>
                        <span>
                          {sortDirection === 'asc'
                            ? opt.ascLabel || 'Crescente'
                            : opt.descLabel || 'Decrescente'}
                        </span>
                        <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      </>
                    ) : (
                      <span className="text-slate-400 dark:text-stone-400">Seleziona</span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setShowFilterSheet(false)}
          className="w-full min-h-[46px] rounded-2xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-xs font-semibold"
        >
          Applica e mostra ({filteredSales.length})
        </button>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== SETTINGS & LAYOUT SHEET (z-[80]) ====================
  const settingsSheetNode = settingsOpen ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setSettingsOpen(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl animate-sheet-slide-up"
      ariaLabel="Vista e impostazioni Vinted"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto shrink-0" />
      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-spesa-border">
        <h3 className="text-base font-bold text-slate-900 dark:text-stone-50">
          Vista &amp; Impostazioni
        </h3>
        <button
          type="button"
          onClick={() => setSettingsOpen(false)}
          aria-label="Chiudi impostazioni"
          className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="space-y-4 overflow-y-auto overscroll-contain" data-no-sheet-swipe="true">
        <div className="space-y-1.5">
          <div className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
            Layout schede riepilogo
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => toggleLayoutMode('grid')}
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
              onClick={() => toggleLayoutMode('list')}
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

        <button
          type="button"
          role="switch"
          aria-checked={showKpis}
          onClick={toggleShowKpis}
          className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between gap-3 text-left"
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-stone-100">
              Mostra schede riepilogo
            </div>
            <div className="text-[11px] text-slate-500 dark:text-stone-400">
              Profitto netto, incassi, articoli e record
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

        {(!readOnly && canCsvImport && onOpenCsvImport) || hasActiveFilters ? (
          <div className="pt-1 border-t border-slate-100 dark:border-spesa-border space-y-2">
            {!readOnly && canCsvImport && onOpenCsvImport && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSettingsOpen(false);
                  onOpenCsvImport();
                }}
                className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center gap-3 text-xs font-semibold text-slate-800 dark:text-stone-100"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Importa vendite da CSV</span>
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onResetFilters();
                  setSettingsOpen(false);
                }}
                className="w-full min-h-[46px] px-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 flex items-center justify-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                <span>Azzera tutti i filtri</span>
              </button>
            )}
          </div>
        ) : null}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== SALE DETAIL & ACTION SHEET (z-[80]) ====================
  const actionSheetNode = liveActionSale ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setActionSale(null)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={`Azioni per ${liveActionSale.title}`}
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-start gap-3 min-w-0">
          {renderStatusIconTile(liveActionSale.status)}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 leading-snug break-words">
              {liveActionSale.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
              <span className={`font-semibold ${STATUS_TEXT_TONES[liveActionSale.status]}`}>
                {STATUS_SHORT_LABELS[liveActionSale.status]}
              </span>
              {' · '}
              {liveActionSale.category}
              {' · '}
              <span className="font-mono">{liveActionSale.saleDate}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActionSale(null)}
          aria-label="Chiudi dettagli vendita"
          className="min-w-[44px] min-h-[44px] -mr-2 -my-1 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4">
        {/* Financial Summary Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3">
            <div className="text-[11px] text-slate-500 dark:text-stone-400">Prezzo vendita</div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100 mt-0.5">
              {formatEur(liveActionSale.salePriceEur)}
            </div>
          </div>
          <div
            className={`rounded-2xl border p-3 ${
              liveActionSale.netProfitEur >= 0
                ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/35'
                : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-500/35'
            }`}
          >
            <div
              className={`text-[11px] font-semibold ${
                liveActionSale.netProfitEur >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              Profitto netto
            </div>
            <div
              className={`text-base font-black font-mono tabular-nums mt-0.5 ${
                liveActionSale.netProfitEur >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-300'
              }`}
            >
              {liveActionSale.netProfitEur >= 0 ? '+' : ''}
              {formatEur(liveActionSale.netProfitEur)}
            </div>
          </div>
        </div>

        {(liveActionSale.brand ||
          liveActionSale.size ||
          (liveActionSale.originalCostEur ?? 0) > 0 ||
          (liveActionSale.extraCostsEur ?? 0) > 0 ||
          liveActionSale.buyerName ||
          liveActionSale.notes) && (
          <div className="rounded-2xl bg-slate-50/80 dark:bg-spesa-canvas/60 border border-slate-200/80 dark:border-spesa-border p-3.5 space-y-1.5 text-xs text-slate-700 dark:text-stone-300 tabular-nums">
            {liveActionSale.brand && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-stone-400">Brand</span>
                <span className="font-semibold text-slate-900 dark:text-stone-100">
                  {liveActionSale.brand}
                </span>
              </div>
            )}
            {liveActionSale.size && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-stone-400">Taglia</span>
                <span className="font-semibold text-slate-900 dark:text-stone-100">
                  {liveActionSale.size}
                </span>
              </div>
            )}
            {liveActionSale.originalCostEur !== undefined && liveActionSale.originalCostEur > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-stone-400">Costo acquisto</span>
                <span className="font-mono">{formatEur(liveActionSale.originalCostEur)}</span>
              </div>
            )}
            {liveActionSale.extraCostsEur !== undefined && liveActionSale.extraCostsEur > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-stone-400">Spese extra</span>
                <span className="font-mono">{formatEur(liveActionSale.extraCostsEur)}</span>
              </div>
            )}
            {liveActionSale.buyerName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-stone-400">Acquirente</span>
                <span className="font-mono">@{liveActionSale.buyerName}</span>
              </div>
            )}
            {liveActionSale.notes && (
              <div className="pt-1.5 mt-1 border-t border-slate-200/70 dark:border-spesa-border text-slate-600 dark:text-stone-300 leading-relaxed">
                {liveActionSale.notes}
              </div>
            )}
          </div>
        )}

        {!readOnly && (
          <div className="space-y-2">
            {liveActionSale.status !== 'completato' && (
              <button
                type="button"
                disabled={advancingId === liveActionSale.id}
                onClick={() => {
                  triggerHaptic('success');
                  void onAdvanceStatus(liveActionSale);
                  setActionSale(null);
                }}
                className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 dark:bg-emerald-500 dark:text-stone-950 text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {advancingId === liveActionSale.id ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                <span>
                  {liveActionSale.status === 'venduto'
                    ? 'Segna come Spedito'
                    : 'Segna come Incassato'}
                </span>
              </button>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = liveActionSale;
                  setActionSale(null);
                  onOpenEditForm(target);
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-slate-100 dark:bg-spesa-subtle text-slate-900 dark:text-stone-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Pencil className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Modifica</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = liveActionSale;
                  triggerHaptic('warning');
                  setActionSale(null);
                  onRequestDelete(target);
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Elimina</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== PORTALED LIQUID-GLASS FLOATING BOTTOM CAPSULE (z-[70] / z-[75]) ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed inset-x-0 bottom-0 flex flex-col justify-end pointer-events-none ${
        drawerOpen
          ? 'top-0 z-[75]'
          : 'z-[70] px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom))]'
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
            closeDrawer();
          }}
          className="absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default pointer-events-auto bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
        />
      )}

      <div
        className={`pointer-events-auto touch-manipulation ${
          drawerOpen
            ? `relative z-10 max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.75)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'contents'
        }`}
        style={{
          transform:
            drawerOpen && dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {drawerOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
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
                  onClick={closeDrawer}
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-stone-100 rounded-xl shrink-0"
                >
                  Chiudi
                </button>
              </div>
            </div>

            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => handleSwipeStart(e, true)}
              onTouchMove={(e) => handleSwipeMove(e, true)}
              onTouchEnd={handleSwipeEnd}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3.5"
            >
              {!readOnly && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onOpenNewForm();
                    }}
                    className={`${
                      canCsvImport && onOpenCsvImport ? '' : 'col-span-2'
                    } min-h-[46px] px-3.5 py-2 rounded-2xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98]`}
                  >
                    <Plus className="w-4 h-4 shrink-0" />
                    <span className="truncate">Nuova vendita</span>
                  </button>

                  {canCsvImport && onOpenCsvImport && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        closeDrawer();
                        onOpenCsvImport();
                      }}
                      className="min-h-[46px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-canvas/70 text-slate-800 dark:text-stone-200 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="truncate">Importa CSV</span>
                    </button>
                  )}
                </div>
              )}

              {search.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                      Risultati ({filteredSales.length})
                    </span>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[34px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      Mostra in pagina
                    </button>
                  </div>
                  {drawerLiveResults.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                      Nessuna vendita trovata per &ldquo;{search.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                      {drawerLiveResults.map((sale) => (
                        <button
                          key={`live-${sale.id}`}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            setActionSale(sale);
                          }}
                          className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                              {sale.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                              {STATUS_SHORT_LABELS[sale.status]} · {sale.category} · {sale.saleDate}
                            </div>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                              sale.netProfitEur >= 0
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {sale.netProfitEur >= 0 ? '+' : ''}
                            {formatEur(sale.netProfitEur)}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-stone-400 px-0.5">
                    Filtra rapido per stato
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onChangeFilterStatus('all');
                        closeDrawer();
                      }}
                      className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                        filterStatus === 'all'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-100'
                          : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
                      }`}
                    >
                      <span>Tutti</span>
                      <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                        {sales.length}
                      </span>
                    </button>
                    {(Object.keys(VINTED_STATUS_META) as VintedSaleStatus[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          onChangeFilterStatus(st);
                          closeDrawer();
                        }}
                        className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                          filterStatus === st
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-100'
                            : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
                        }`}
                      >
                        <span className={STATUS_TEXT_TONES[st]}>{STATUS_SHORT_LABELS[st]}</span>
                        <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                          {statusCounts[st]}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Open Drawer Input OR Floating Liquid-Glass Capsule */}
        {drawerOpen ? (
          <form
            ref={idleFormRef}
            onSubmit={handleSearchFormSubmit}
            onTouchStart={(e) => handleSwipeStart(e, false)}
            onTouchMove={(e) => handleSwipeMove(e, false)}
            onTouchEnd={handleSwipeEnd}
            className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-spesa-border bg-white dark:bg-spesa-card"
          >
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={search}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Cerca articolo, brand, acquirente..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-emerald-500"
              />
              {search && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeSearch('');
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
                value={search}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  onChangeSearch(e.target.value);
                }}
                placeholder="Cerca..."
                className="w-0 flex-1 min-w-0 min-h-[34px] bg-transparent text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-500 dark:placeholder:text-stone-400 font-normal focus:outline-none"
              />

              {search && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeSearch('');
                  }}
                  className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-full shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              data-bar-action="true"
              onClick={() => {
                triggerHaptic('light');
                setShowFilterSheet(true);
              }}
              aria-label="Filtra e ordina vendite"
              className={`shrink-0 max-w-[116px] min-[390px]:max-w-[132px] min-h-[38px] px-2.5 min-[390px]:px-3 rounded-full border inline-flex items-center gap-1.5 text-xs font-semibold active:scale-[0.97] transition-transform ${
                hasActiveFilters
                  ? 'bg-emerald-500/18 dark:bg-emerald-400/20 border-emerald-400/60 dark:border-emerald-400/40 text-emerald-900 dark:text-emerald-100'
                  : 'bg-white/70 dark:bg-spesa-subtle/75 border-slate-200/80 dark:border-white/[0.14] text-slate-800 dark:text-stone-100'
              }`}
            >
              {hasActiveFilters ? (
                <Tag className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Layers className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-stone-400" />
              )}
              <span className="truncate">{bottomFilterLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 rotate-180" />
            </button>

            {!readOnly && (
              <button
                type="button"
                data-bar-action="true"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenNewForm();
                }}
                aria-label="Aggiungi vendita Vinted"
                title="Aggiungi vendita Vinted"
                className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
              >
                <Plus className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="md:hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-4 select-none [-webkit-touch-callout:none]">
      {/* Header */}
      <header className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            Vinted
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && canCsvImport && onOpenCsvImport && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenCsvImport();
                }}
                aria-label="Importa vendite da CSV"
                title="Importa CSV"
                className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-emerald-600 dark:text-emerald-400 active:scale-[0.97] transition-transform"
              >
                <FileSpreadsheet className="w-[18px] h-[18px]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSettingsOpen(true);
              }}
              aria-label="Vista e impostazioni Vinted"
              title="Vista e impostazioni Vinted"
              className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 active:scale-[0.97] transition-transform"
            >
              <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
              {activeFilterCount > 0 && (
                <span
                  className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
                  aria-hidden="true"
                >
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Clean Unboxed KPI Summary Line */}
        <div className="text-[13px] text-slate-500 dark:text-stone-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>
            <strong className="text-slate-900 dark:text-stone-100 font-semibold">
              {stats.count}
            </strong>{' '}
            {stats.count === 1 ? 'vendita' : 'vendite'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Medio{' '}
            <strong className="text-slate-900 dark:text-stone-100 font-semibold">
              {formatEur(stats.avgProfit)}
            </strong>
          </span>
          {stats.pendingBalance > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-300 font-medium">
                In attesa {formatEur(stats.pendingBalance)}
              </span>
            </>
          )}
        </div>
      </header>

      {importNotice && (
        <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/35 text-xs text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">{importNotice}</span>
          </div>
          <button
            type="button"
            onClick={onDismissImportNotice}
            className="min-w-[36px] min-h-[36px] -mr-1 inline-flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0"
            aria-label="Chiudi avviso"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <AccessUnlockBanner
        warmSurface
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Vendite Vinted"
        unlockedFeatures={[
          'Registra articoli venduti con prezzo, costi e profitto netto automatico',
          'Avanza spedizioni in 1 tap e tieni traccia del saldo in arrivo',
        ]}
      />

      {/* Beveled Hero KPI Bento */}
      {showKpis && (
        <section aria-label="Riepilogo vendite Vinted">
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

                  <VintedMetricArt kind={card.art} className="w-11 h-11" />

                  <div className="w-full space-y-0.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                      {card.title}
                    </div>
                    <div className="font-mono text-[17px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight tabular-nums truncate">
                      {card.value}
                    </div>
                    <div className={`text-[10.5px] truncate tabular-nums ${card.subToneClass}`}>
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden shadow-xs">
              {heroKpiCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={card.onTap}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors touch-manipulation"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <VintedMetricArt kind={card.art} className="w-8 h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {card.title}
                      </div>
                      <div className={`text-[11px] truncate tabular-nums ${card.subToneClass}`}>
                        {card.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-stone-50 tabular-nums">
                      {card.value}
                    </div>
                    <span
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-md border text-[9.5px] font-bold uppercase tracking-wide leading-none ${card.cornerClass}`}
                    >
                      {card.cornerLabel}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Active Filter Summary Strip */}
      {hasActiveFilters && (
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-emerald-50/75 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/35">
          <div className="text-xs text-emerald-950 dark:text-emerald-100 truncate">
            <span className="font-semibold">Filtri: </span>
            <span>{activeFilterSummaryTokens.join(' · ')}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onResetFilters();
            }}
            className="min-h-[36px] px-2.5 py-1 rounded-xl bg-white dark:bg-spesa-card border border-emerald-200 dark:border-emerald-500/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0"
          >
            Azzera
          </button>
        </div>
      )}

      {/* Category Profit Strip (Interactive Filter) */}
      {stats.categoryBreakdown.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
          {stats.categoryBreakdown.map((c) => {
            const active = filterCat === c.cat;
            return (
              <button
                key={c.cat}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeFilterCat(active ? 'all' : (c.cat as VintedItemCategory));
                }}
                className={`min-h-[40px] px-3 py-1.5 rounded-2xl border text-xs tabular-nums whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-stone-950 dark:border-emerald-500 font-semibold'
                    : 'bg-white dark:bg-spesa-card border-slate-200/90 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200'
                }`}
              >
                <span>{c.cat}</span>
                <span className={active ? 'opacity-80' : 'text-slate-400 dark:text-stone-400'}>
                  ({c.count})
                </span>
                <strong
                  className={`font-mono ${active ? '' : 'text-emerald-700 dark:text-emerald-300'}`}
                >
                  {formatEur(c.profit)}
                </strong>
              </button>
            );
          })}
        </div>
      )}

      {/* Thumb-Swipeable Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            onChangeFilterStatus('all');
          }}
          className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
            filterStatus === 'all'
              ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-stone-950'
              : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border border-slate-200/90 dark:border-spesa-border-strong'
          }`}
        >
          Tutti ({sales.length})
        </button>
        {(Object.keys(VINTED_STATUS_META) as VintedSaleStatus[]).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onChangeFilterStatus(st);
            }}
            className={`min-h-[40px] px-3.5 py-1.5 text-xs font-semibold rounded-2xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
              filterStatus === st
                ? 'bg-slate-900 text-white dark:bg-stone-100 dark:text-stone-950'
                : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border border-slate-200/90 dark:border-spesa-border-strong'
            }`}
          >
            {STATUS_SHORT_LABELS[st]} ({statusCounts[st]})
          </button>
        ))}
      </div>

      {/* Inline Context & Split Sort Row */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-slate-500 dark:text-stone-400 tabular-nums truncate">
          {filteredSales.length} {filteredSales.length === 1 ? 'articolo' : 'articoli'}
        </span>
        <SplitSortControl
          value={sortField}
          direction={sortDirection}
          options={sortOptions}
          onChangeKey={onChangeSortKey}
          onToggleDirection={onToggleSortDirection}
          ariaLabel="Ordina vendite"
          arrowClassName="text-emerald-700 dark:text-emerald-300"
        />
      </div>

      {/* Native Touch Sales List */}
      {filteredSales.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 px-5 py-10 text-center space-y-3">
          <Tag className="w-8 h-8 text-slate-400 dark:text-stone-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-700 dark:text-stone-200">
            Nessun articolo Vinted trovato
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-stone-100 bg-slate-100 dark:bg-spesa-subtle rounded-xl"
            >
              Mostra tutte le vendite
            </button>
          ) : (
            !readOnly && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {canCsvImport && onOpenCsvImport && (
                  <button
                    type="button"
                    onClick={onOpenCsvImport}
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-spesa-subtle rounded-xl"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Importa CSV</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenNewForm}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-emerald-600 dark:bg-emerald-500 rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                  <span>Aggiungi vendita</span>
                </button>
              </div>
            )
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-spesa-card/95 border border-slate-200 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden">
          {filteredSales.map((sale) => {
            const itemKey = `vinted_${sale.id}`;
            const stTone = STATUS_TEXT_TONES[sale.status] || STATUS_TEXT_TONES.completato;
            const stLabel = STATUS_SHORT_LABELS[sale.status] || 'Completato';
            const isPending = sale.status !== 'completato';
            return (
              <article
                key={sale.id}
                role="button"
                tabIndex={0}
                {...makeLongPressHandlers(itemKey, () => setActionSale(sale))}
                onClick={() => {
                  if (consumeLongPressSuppressClick()) return;
                  triggerHaptic('light');
                  setActionSale(sale);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActionSale(sale);
                  }
                }}
                className={`relative overflow-hidden px-3.5 py-3 flex items-center gap-3 active:bg-slate-50 dark:active:bg-spesa-subtle/60 transition-colors cursor-pointer ${getHapticCardClass(
                  itemKey
                )}`}
              >
                {renderHoldProgressBar(itemKey)}

                {renderStatusIconTile(sale.status)}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[14.5px] font-bold text-slate-900 dark:text-stone-100 leading-snug break-words">
                    {sale.title}
                  </div>
                  <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-stone-400 tabular-nums">
                    <span className={`font-semibold ${stTone}`}>{stLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{sale.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{sale.saleDate}</span>
                    {sale.brand && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 dark:text-stone-200 font-medium">
                          {sale.brand}
                        </span>
                      </>
                    )}
                    {sale.size && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{sale.size}</span>
                      </>
                    )}
                  </div>
                  {!readOnly && isPending && (
                    <div className="pt-1">
                      <button
                        type="button"
                        data-no-longpress="true"
                        disabled={advancingId === sale.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('success');
                          void onAdvanceStatus(sale);
                        }}
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 disabled:opacity-60"
                      >
                        {advancingId === sale.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ArrowRight className="w-3 h-3" />
                        )}
                        <span>{sale.status === 'venduto' ? 'Segna spedito' : 'Segna incassato'}</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <div className="text-right tabular-nums">
                    <div
                      className={`text-[14.5px] font-bold font-mono ${
                        sale.netProfitEur >= 0
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {sale.netProfitEur >= 0 ? '+' : ''}
                      {formatEur(sale.netProfitEur)}
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 dark:text-stone-400">
                      {formatEur(sale.salePriceEur)}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-no-longpress="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      setActionSale(sale);
                    }}
                    aria-label={`Azioni per ${sale.title}`}
                    className="min-w-[40px] min-h-[44px] -mr-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl"
                  >
                    <MoreHorizontal className="w-4.5 h-4.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filterSheetNode}
      {settingsSheetNode}
      {actionSheetNode}
      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
