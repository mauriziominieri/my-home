import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Euro,
  FileSpreadsheet,
  Filter,
  Loader2,
  MoreHorizontal,
  Package,
  PackageCheck,
  Pencil,
  Plus,
  Search,
  SlidersHorizontal,
  Tag,
  Trash2,
  TrendingUp,
  Truck,
  X,
} from 'lucide-react';
import {
  VintedItemCategory,
  VintedSaleRecord,
  VintedSaleStatus,
} from '../types/home';
import { VINTED_CATEGORIES, VINTED_STATUS_META } from '../utils/vintedStore';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortControl, SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type VintedMobileSortField = 'date' | 'profit' | 'price';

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
  const [actionSale, setActionSale] = useState<VintedSaleRecord | null>(null);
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
      return 'scale-[0.97] ring-2 ring-teal-400/80 dark:ring-teal-400/70 shadow-md shadow-teal-500/15';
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
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-teal-500/20 dark:bg-teal-400/20 overflow-hidden"
      >
        <span className="block h-full w-full bg-gradient-to-r from-teal-500 to-emerald-500 dark:from-teal-400 dark:to-emerald-400 animate-haptic-hold-fill" />
      </span>
    );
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

  const bottomFilterLabel = useMemo(() => {
    if (filterCat !== 'all') return filterCat;
    if (filterYear !== 'all') return `Anno ${filterYear}`;
    if (filterStatus !== 'all') return STATUS_SHORT_LABELS[filterStatus];
    return 'Filtra';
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

  // ==================== FILTER & SORT SHEET (z-[80]) ====================
  const filterSheetNode = showFilterSheet ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setShowFilterSheet(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm animate-sheet-backdrop-in"
      sheetClassName="w-full max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Filtra e ordina vendite Vinted"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-teal-600 dark:text-teal-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Filtra e Ordina Vendite
          </h3>
        </div>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onResetFilters();
            }}
            className="min-h-[38px] px-2.5 text-xs font-semibold text-teal-700 dark:text-teal-300 rounded-xl"
          >
            Azzera tutto
          </button>
        )}
      </div>

      <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-5">
        {/* Categoria */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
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
                      ? 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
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
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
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
                      ? 'bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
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
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                      ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-900 dark:text-teal-100 border border-teal-300 dark:border-teal-500/45'
                      : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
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
                        <Check className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                      </>
                    ) : (
                      <span className="text-slate-400">Seleziona</span>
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
          className="w-full min-h-[46px] rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-xs font-semibold"
        >
          Applica e mostra ({filteredSales.length})
        </button>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== SALE DETAIL & ACTION SHEET (z-[80]) ====================
  const actionSheetNode = liveActionSale ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setActionSale(null)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm animate-sheet-backdrop-in"
      sheetClassName="w-full max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={`Azioni per ${liveActionSale.title}`}
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3 shrink-0">
        <div className="flex items-start gap-3 min-w-0">
          {renderStatusIconTile(liveActionSale.status)}
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
              {liveActionSale.title}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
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
          className="min-w-[44px] min-h-[44px] -mr-2 -my-1 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4">
        {/* Financial Summary Grid */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 p-3">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">Prezzo vendita</div>
            <div className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {formatEur(liveActionSale.salePriceEur)}
            </div>
          </div>
          <div
            className={`rounded-2xl border p-3 ${
              liveActionSale.netProfitEur >= 0
                ? 'bg-emerald-50/80 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-500/35'
                : 'bg-rose-50/80 dark:bg-rose-950/25 border-rose-200 dark:border-rose-500/35'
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
          <div className="rounded-2xl bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5 text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            {liveActionSale.brand && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Brand</span>
                <span className="font-semibold">{liveActionSale.brand}</span>
              </div>
            )}
            {liveActionSale.size && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Taglia</span>
                <span className="font-semibold">{liveActionSale.size}</span>
              </div>
            )}
            {liveActionSale.originalCostEur !== undefined && liveActionSale.originalCostEur > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Costo acquisto</span>
                <span className="font-mono">{formatEur(liveActionSale.originalCostEur)}</span>
              </div>
            )}
            {liveActionSale.extraCostsEur !== undefined && liveActionSale.extraCostsEur > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Spese extra</span>
                <span className="font-mono">{formatEur(liveActionSale.extraCostsEur)}</span>
              </div>
            )}
            {liveActionSale.buyerName && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Acquirente</span>
                <span className="font-mono">@{liveActionSale.buyerName}</span>
              </div>
            )}
            {liveActionSale.notes && (
              <div className="pt-1.5 mt-1 border-t border-slate-200/70 dark:border-slate-800 text-slate-600 dark:text-slate-300 leading-relaxed">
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
                className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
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
                className="min-h-[46px] px-4 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Pencil className="w-4 h-4 text-teal-600 dark:text-teal-400" />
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
                className="min-h-[46px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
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

  // ==================== PORTALED BOTTOM THUMB DOCK (z-[70] / z-[75]) ====================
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

      <div
        className={`pointer-events-auto touch-manipulation ${
          drawerOpen
            ? `max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.75)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'px-3.5 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl border-t border-slate-200/80 dark:border-slate-800/80 shadow-[0_-6px_24px_-10px_rgba(15,23,42,0.12)] dark:shadow-[0_-10px_30px_-10px_rgba(0,0,0,0.75)]'
        }`}
        style={{
          transform: drawerOpen && dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {drawerOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              onTouchStart={(e) => handleSwipeStart(e, false)}
              onTouchMove={(e) => handleSwipeMove(e, false)}
              onTouchEnd={handleSwipeEnd}
              className="pt-2.5 pb-1.5 px-4 border-b border-slate-100 dark:border-slate-800/80 select-none touch-none shrink-0"
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-1.5" />
              <div className="flex items-center justify-between gap-2 min-h-[28px]">
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Scorri giù per chiudere</span>
                </div>
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl shrink-0"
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
                    } min-h-[46px] px-3.5 py-2 rounded-2xl bg-teal-600 text-white dark:bg-teal-400 dark:text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98]`}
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
                      className="min-h-[46px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
                    >
                      <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="truncate">Importa CSV</span>
                    </button>
                  )}
                </div>
              )}

              {search.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Risultati ({filteredSales.length})
                    </span>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[34px] px-2 text-xs font-semibold text-teal-600 dark:text-teal-400"
                    >
                      Mostra in pagina
                    </button>
                  </div>
                  {drawerLiveResults.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      Nessuna vendita trovata per &ldquo;{search.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {drawerLiveResults.map((sale) => (
                        <button
                          key={`live-${sale.id}`}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            setActionSale(sale);
                          }}
                          className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2.5 text-left active:scale-[0.99]"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {sale.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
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
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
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
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span>Tutti</span>
                      <span className="font-mono text-slate-400 tabular-nums">{sales.length}</span>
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
                        className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
                      >
                        <span className={STATUS_TEXT_TONES[st]}>{STATUS_SHORT_LABELS[st]}</span>
                        <span className="font-mono text-slate-400 tabular-nums">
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

        {/* Single-Row Compact Bottom Bar */}
        {drawerOpen ? (
          <form
            ref={idleFormRef}
            onSubmit={handleSearchFormSubmit}
            onTouchStart={(e) => handleSwipeStart(e, false)}
            onTouchMove={(e) => handleSwipeMove(e, false)}
            onTouchEnd={handleSwipeEnd}
            className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900"
          >
            <div className="flex items-center gap-2">
              <span
                className="shrink-0 w-7 h-7 inline-flex items-center justify-center text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              >
                <Search className="w-4 h-4" />
              </span>
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={search}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => onChangeSearch(e.target.value)}
                placeholder="Cerca articolo, brand, acquirente..."
                className="flex-1 min-w-0 min-h-[38px] bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-normal focus:outline-none"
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
                  className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        ) : (
          <div className="relative z-10 max-w-lg mx-auto flex items-center gap-2">
            <form
              ref={idleFormRef}
              onSubmit={handleSearchFormSubmit}
              onClick={activateDrawerFromClick}
              className="flex-1 min-w-0 min-h-[44px] rounded-2xl bg-slate-100/95 dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 px-3 flex items-center gap-2 cursor-text touch-manipulation active:scale-[0.99] transition-transform"
            >
              <span
                className="shrink-0 inline-flex items-center justify-center text-slate-400 dark:text-slate-500"
                aria-hidden="true"
              >
                <Search className="w-4 h-4" />
              </span>
              <input
                ref={inputRef}
                type="search"
                enterKeyHint="search"
                value={search}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  onChangeSearch(e.target.value);
                }}
                placeholder="Cerca su Vinted..."
                className="flex-1 min-w-0 min-h-[38px] bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-normal focus:outline-none"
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
                  className="min-w-[36px] min-h-[36px] -mr-1.5 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowFilterSheet(true);
              }}
              aria-label="Filtra e ordina vendite"
              className={`shrink-0 max-w-[140px] min-h-[44px] px-3 rounded-2xl border inline-flex items-center gap-1.5 text-[13px] font-semibold active:scale-[0.97] transition-transform ${
                hasActiveFilters
                  ? 'bg-teal-50 dark:bg-teal-500/15 border-teal-300 dark:border-teal-500/45 text-teal-900 dark:text-teal-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              {hasActiveFilters ? (
                <Tag className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">{bottomFilterLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 rotate-180" />
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenNewForm();
                }}
                aria-label="Aggiungi vendita Vinted"
                title="Aggiungi vendita Vinted"
                className="shrink-0 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 active:scale-95 transition-transform"
              >
                <Plus className="w-4.5 h-4.5" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="md:hidden pb-24 space-y-3.5 select-none [-webkit-touch-callout:none]">
      {/* Header */}
      <header className="space-y-1 pt-0.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              Vinted
            </h1>
          </div>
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
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-teal-600 dark:text-teal-400 active:scale-95 transition-transform"
              >
                <FileSpreadsheet className="w-4.5 h-4.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setShowFilterSheet(true);
              }}
              aria-label="Filtra e ordina"
              title="Filtra e ordina"
              className="relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
            >
              <SlidersHorizontal className="w-4.5 h-4.5" />
              {activeFilterCount > 0 && (
                <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-teal-500" />
              )}
            </button>
          </div>
        </div>

        <div className="text-[13px] text-slate-500 dark:text-slate-400 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span>
            {stats.count} {stats.count === 1 ? 'vendita' : 'vendite'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Medio {formatEur(stats.avgProfit)}</span>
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
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Vendite Vinted"
        unlockedFeatures={[
          'Registra articoli venduti con prezzo, costi e profitto netto automatico',
          'Avanza spedizioni in 1 tap e tieni traccia del saldo in arrivo',
        ]}
      />

      {/* 2x2 Hero KPI Bento */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-emerald-50/85 dark:bg-emerald-950/25 border border-emerald-200/90 dark:border-emerald-500/35 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <span>Profitto Netto</span>
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
          </div>
          <div
            className={`text-lg font-bold font-mono tabular-nums truncate ${
              stats.totalProfit >= 0
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {formatEur(stats.totalProfit)}
          </div>
          <div className="text-[11px] text-slate-600 dark:text-slate-400 tabular-nums truncate">
            Media {formatEur(stats.avgProfit)} / art.
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Incasso</span>
            <Euro className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
            {formatEur(stats.grossRevenue)}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {stats.pendingBalance > 0
              ? `In attesa ${formatEur(stats.pendingBalance)}`
              : 'Tutto incassato'}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-3.5 space-y-1">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>Articoli</span>
            <PackageCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {stats.count}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {statusCounts.completato} completati
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 p-3.5 space-y-1">
          <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            Miglior vendita
          </div>
          <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 truncate">
            {stats.bestSale ? formatEur(stats.bestSale.netProfitEur) : '—'}
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {stats.bestSale ? stats.bestSale.title : 'Nessuna vendita'}
          </div>
        </div>
      </div>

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
                    ? 'bg-teal-600 text-white border-teal-600 dark:bg-teal-400 dark:text-slate-950 dark:border-teal-400 font-semibold'
                    : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <span>{c.cat}</span>
                <span className={active ? 'opacity-80' : 'text-slate-400'}>({c.count})</span>
                <strong className={`font-mono ${active ? '' : 'text-emerald-700 dark:text-emerald-300'}`}>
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
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
              : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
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
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
            }`}
          >
            {STATUS_SHORT_LABELS[st]} ({statusCounts[st]})
          </button>
        ))}
      </div>

      {/* Sort & Reset Row */}
      <div className="flex items-center justify-between gap-2">
        <SplitSortControl
          value={sortField}
          direction={sortDirection}
          options={sortOptions}
          onChangeKey={onChangeSortKey}
          onToggleDirection={onToggleSortDirection}
          ariaLabel="Ordina vendite"
          arrowClassName="text-teal-700 dark:text-teal-300"
        />

        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onResetFilters();
            }}
            className="min-h-[38px] inline-flex items-center gap-1 px-3 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/35 rounded-xl shrink-0"
          >
            <X className="w-3.5 h-3.5" />
            <span>Azzera</span>
          </button>
        ) : (
          <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {filteredSales.length} {filteredSales.length === 1 ? 'articolo' : 'articoli'}
          </span>
        )}
      </div>

      {/* Native Touch Sales List */}
      {filteredSales.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-4 py-10 text-center space-y-3">
          <Tag className="w-7 h-7 text-slate-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Nessun articolo Vinted trovato
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 rounded-xl"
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
                    className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-xl"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Importa CSV</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenNewForm}
                  className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-teal-600 dark:bg-teal-400 rounded-xl"
                >
                  <Plus className="w-4 h-4" />
                  <span>Aggiungi vendita</span>
                </button>
              </div>
            )
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900/90 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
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
                className={`relative overflow-hidden px-3.5 py-3 flex items-center gap-3 active:bg-slate-50 dark:active:bg-slate-800/45 transition-colors cursor-pointer ${getHapticCardClass(
                  itemKey
                )}`}
              >
                {renderHoldProgressBar(itemKey)}

                {renderStatusIconTile(sale.status)}

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
                    {sale.title}
                  </div>
                  <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className={`font-semibold ${stTone}`}>{stLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{sale.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{sale.saleDate}</span>
                    {sale.brand && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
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
                        className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-teal-50 dark:bg-teal-500/15 border border-teal-200 dark:border-teal-500/35 text-[11px] font-semibold text-teal-800 dark:text-teal-200 disabled:opacity-60"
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
                    <div className="text-[11px] font-mono text-slate-400 dark:text-slate-500">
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
                    className="min-w-[40px] min-h-[44px] -mr-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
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
      {actionSheetNode}
      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
