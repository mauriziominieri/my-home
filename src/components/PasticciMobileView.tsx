import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Camera,
  Check,
  ChevronDown,
  Layers,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Sparkles,
  Star,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { PasticcioCategory, PasticcioRecord } from '../types/home';
import { PASTICCI_CATEGORIES } from '../utils/pasticciStore';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import {
  acquireOverlayScrollLock,
  scheduleResetLockedMobileViewportScroll,
} from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type PasticcioSortField = 'order' | 'recent' | 'title';
type PasticciMobileLayoutMode = 'list' | 'grid';
type PasticcioArtKind = 'archive' | 'iconic' | 'topcat' | 'latest';

export interface NumberedPasticcioItem {
  entry: PasticcioRecord;
  displayNumber: number;
}

const PASTICCI_MOBILE_LAYOUT_KEY = 'myhome_pasticci_mobile_layout_v1';
const PASTICCI_MOBILE_SHOW_KPI_KEY = 'myhome_pasticci_mobile_show_kpi_v1';

function readStoredLayout(key: string): PasticciMobileLayoutMode {
  if (typeof window === 'undefined') return 'list';
  try {
    return window.localStorage.getItem(key) === 'grid' ? 'grid' : 'list';
  } catch {
    return 'list';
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

function formatDateIt(iso?: string): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${m[3]}/${m[2]}/${m[1]}`;
}

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_ROSE =
  'border-rose-400/75 dark:border-rose-400/45 bg-gradient-to-b from-rose-50/90 to-rose-100/45 dark:from-rose-950/40 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_VIOLET =
  'border-violet-400/75 dark:border-violet-400/45 bg-gradient-to-b from-violet-50/90 to-violet-100/45 dark:from-violet-950/40 dark:to-violet-900/45 shadow-[0_5px_14px_-3px_rgba(139,92,246,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(196,181,253,0.14)]';

const PasticcioMetricArt = React.memo(function PasticcioMetricArt({
  kind,
  className = 'w-10 h-10',
}: {
  kind: PasticcioArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'iconic':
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
      case 'topcat':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ede9fe" stroke="#7c3aed" strokeWidth="1.3" />
            <path
              d="M14 24.5 H26 M15.5 22 L17.2 15.5 L20 18.8 L22.8 14.5 L24.5 22 Z"
              fill="#a78bfa"
              stroke="#5b21b6"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'latest':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1.3" />
            <circle cx="20" cy="20" r="7.2" fill="#fda4af" stroke="#be123c" strokeWidth="1.2" />
            <circle cx="17.6" cy="18.6" r="1" fill="#881337" />
            <circle cx="22.4" cy="18.6" r="1" fill="#881337" />
            <path
              d="M17.2 21.6 C18.2 23.3 21.8 23.3 22.8 21.6"
              fill="none"
              stroke="#881337"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </>
        );
      case 'archive':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1.3" />
            <rect
              x="13.5"
              y="13"
              width="13"
              height="14"
              rx="2.5"
              fill="#fb7185"
              stroke="#be123c"
              strokeWidth="1.2"
            />
            <path
              d="M16.5 17.5 H23.5 M16.5 20.5 H23.5 M16.5 23.5 H20.5"
              stroke="#fff1f2"
              strokeWidth="1.5"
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

export interface PasticciMobileViewProps {
  numberedEntries: NumberedPasticcioItem[];
  filteredEntries: NumberedPasticcioItem[];
  stats: {
    catCounts: Record<string, number>;
    iconicCount: number;
    topCategory: { name: string; count: number } | null;
  };
  photoUrls: Record<string, string>;
  search: string;
  onChangeSearch: (value: string) => void;
  filterCat: 'all' | PasticcioCategory;
  onChangeFilterCat: (cat: 'all' | PasticcioCategory) => void;
  onlyIconic: boolean;
  onToggleOnlyIconic: () => void;
  sortField: PasticcioSortField;
  sortDirection: SplitSortDirection;
  sortOptions: readonly SplitSortOption<PasticcioSortField>[];
  onChangeSortKey: (key: PasticcioSortField, defaultDir: SplitSortDirection) => void;
  onToggleSortDirection: () => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  readOnly: boolean;
  onSignIn?: () => void;
  togglingId: string | null;
  onToggleIconic: (entry: PasticcioRecord) => Promise<void>;
  onOpenNewForm: () => void;
  onOpenEditForm: (entry: PasticcioRecord) => void;
  onRequestDelete: (entry: PasticcioRecord) => void;
  onOpenLightbox: (url: string) => void;
}

export function PasticciMobileView({
  numberedEntries,
  filteredEntries,
  stats,
  photoUrls,
  search,
  onChangeSearch,
  filterCat,
  onChangeFilterCat,
  onlyIconic,
  onToggleOnlyIconic,
  sortField,
  sortDirection,
  sortOptions,
  onChangeSortKey,
  onToggleSortDirection,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  onSignIn,
  togglingId,
  onToggleIconic,
  onOpenNewForm,
  onOpenEditForm,
  onRequestDelete,
  onOpenLightbox,
}: PasticciMobileViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [sectionSheetOpen, setSectionSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [layoutMode, setLayoutMode] = useState<PasticciMobileLayoutMode>(
    () => getAppSettings().pasticciMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().pasticciMobileShowKpis
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.pasticciMobileLayout !== layoutModeRef.current) {
        setLayoutMode(next.pasticciMobileLayout);
      }
      if (next.pasticciMobileShowKpis !== showKpisRef.current) {
        setShowKpis(next.pasticciMobileShowKpis);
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

  const selectedItem = useMemo(
    () =>
      selectedItemId
        ? numberedEntries.find((item) => item.entry.id === selectedItemId) || null
        : null,
    [numberedEntries, selectedItemId]
  );

  const latestItem = useMemo(
    () =>
      numberedEntries.length > 0 ? numberedEntries[numberedEntries.length - 1] : null,
    [numberedEntries]
  );

  const toggleLayoutMode = (next: PasticciMobileLayoutMode) => {
    triggerHaptic('selection');
    setLayoutMode(next);
    try {
      window.localStorage.setItem(PASTICCI_MOBILE_LAYOUT_KEY, next);
    } catch {
      // ignore
    }
    updateAppSettings({ pasticciMobileLayout: next });
  };

  const toggleShowKpis = () => {
    triggerHaptic('selection');
    const next = !showKpisRef.current;
    setShowKpis(next);
    try {
      window.localStorage.setItem(PASTICCI_MOBILE_SHOW_KPI_KEY, String(next));
    } catch {
      // ignore
    }
    if (getAppSettings().pasticciMobileShowKpis !== next) {
      updateAppSettings({ pasticciMobileShowKpis: next });
    }
  };

  // Android back gesture closes open bottom sheets / search drawer
  const overlayOpen = Boolean(
    drawerOpen || sectionSheetOpen || settingsOpen || selectedItem
  );
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomePasticciMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomePasticciMobileOverlay) {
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
      if (selectedItem) {
        setSelectedItemId(null);
      } else if (sectionSheetOpen) {
        setSectionSheetOpen(false);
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
  }, [overlayOpen, selectedItem, sectionSheetOpen, settingsOpen, drawerOpen]);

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
      return 'scale-[0.97] ring-2 ring-rose-400/80 dark:ring-rose-400/70 shadow-md shadow-rose-500/15';
    }
    if (popKey === itemKey) {
      return 'animate-haptic-pop ring-2 ring-rose-400/85 dark:ring-rose-300/80 shadow-md shadow-rose-500/20';
    }
    return '';
  }

  function renderHoldProgressBar(itemKey: string) {
    if (holdingKey !== itemKey) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-rose-500/20 dark:bg-rose-400/20 overflow-hidden z-20"
      >
        <span className="block h-full w-full bg-gradient-to-r from-rose-500 to-amber-500 dark:from-rose-400 dark:to-amber-400 animate-haptic-hold-fill" />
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

    const releaseScrollLock = acquireOverlayScrollLock();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeDrawer();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    const vv = window.visualViewport;
    if (!vv) {
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
        releaseScrollLock();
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
      window.removeEventListener('keydown', handleKeyDown);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      settleTimers.forEach((t) => window.clearTimeout(t));
      vv.removeEventListener('resize', scheduleViewportSync);
      vv.removeEventListener('scroll', scheduleViewportSync);
      window.removeEventListener('resize', scheduleViewportSync);
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
      releaseScrollLock();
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

  const activeFilterCount = (filterCat !== 'all' ? 1 : 0) + (onlyIconic ? 1 : 0);

  const activeFilterSummaryTokens = useMemo(() => {
    const tokens: string[] = [];
    if (filterCat !== 'all') tokens.push(filterCat);
    if (onlyIconic) tokens.push('Hall of Fame');
    if (search.trim()) tokens.push(`“${search.trim()}”`);
    return tokens;
  }, [filterCat, onlyIconic, search]);

  const sectionSwitcherLabel = useMemo(() => {
    if (filterCat !== 'all') return filterCat;
    if (onlyIconic) return 'Iconici';
    return 'Tutti';
  }, [filterCat, onlyIconic]);

  const sectionSwitcherClass = useMemo(() => {
    if (onlyIconic && filterCat === 'all') {
      return 'border-amber-300/85 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200';
    }
    return 'border-rose-300/80 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200';
  }, [filterCat, onlyIconic]);

  const drawerLiveResults = useMemo(() => {
    if (!search.trim()) return [];
    return filteredEntries.slice(0, 8);
  }, [search, filteredEntries]);

  const heroKpiCards = useMemo(
    () => [
      {
        id: 'archive',
        art: 'archive' as PasticcioArtKind,
        cornerLabel: 'Diario',
        cornerClass:
          'border-rose-300/80 bg-rose-100/90 text-rose-900 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200',
        surfaceClass: CARD_SURFACE_NEUTRAL,
        title: 'Archivio',
        value: `${numberedEntries.length}`,
        subtitle:
          numberedEntries.length === 1 ? 'Episodio salvato' : 'Episodi di Roberta',
        subToneClass: 'text-slate-600 dark:text-stone-300',
        onTap: () => {
          triggerHaptic('selection');
          onResetFilters();
        },
      },
      {
        id: 'iconic',
        art: 'iconic' as PasticcioArtKind,
        cornerLabel: onlyIconic ? 'Attivo' : 'Top',
        cornerClass: onlyIconic
          ? 'border-amber-400/80 bg-amber-200/90 text-amber-950 dark:border-amber-400/50 dark:bg-amber-500/30 dark:text-amber-100'
          : 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200',
        surfaceClass: onlyIconic ? CARD_SURFACE_AMBER : CARD_SURFACE_NEUTRAL,
        title: 'Hall of Fame',
        value: `${stats.iconicCount}`,
        subtitle: onlyIconic ? 'Tocca per tutti' : 'Episodi iconici',
        subToneClass: 'text-amber-800 dark:text-amber-300 font-medium',
        onTap: () => {
          triggerHaptic('selection');
          onToggleOnlyIconic();
        },
      },
      {
        id: 'topcat',
        art: 'topcat' as PasticcioArtKind,
        cornerLabel:
          stats.topCategory && filterCat === stats.topCategory.name ? 'Filtrato' : 'Record',
        cornerClass:
          stats.topCategory && filterCat === stats.topCategory.name
            ? 'border-violet-400/80 bg-violet-200/90 text-violet-950 dark:border-violet-400/50 dark:bg-violet-500/30 dark:text-violet-100'
            : 'border-violet-300/80 bg-violet-100/90 text-violet-900 dark:border-violet-400/35 dark:bg-violet-500/20 dark:text-violet-200',
        surfaceClass:
          stats.topCategory && filterCat === stats.topCategory.name
            ? CARD_SURFACE_VIOLET
            : CARD_SURFACE_NEUTRAL,
        title: 'Categoria top',
        value: stats.topCategory ? stats.topCategory.name : '—',
        subtitle: stats.topCategory ? `${stats.topCategory.count} episodi` : 'Nessun dato',
        subToneClass: 'text-violet-800 dark:text-violet-300 font-medium',
        onTap: () => {
          if (!stats.topCategory) return;
          triggerHaptic('selection');
          const topName = stats.topCategory.name as PasticcioCategory;
          onChangeFilterCat(filterCat === topName ? 'all' : topName);
        },
      },
      {
        id: 'latest',
        art: 'latest' as PasticcioArtKind,
        cornerLabel: 'Ultimo',
        cornerClass:
          'border-rose-300/80 bg-rose-100/90 text-rose-900 dark:border-rose-400/35 dark:bg-rose-500/20 dark:text-rose-200',
        surfaceClass: latestItem ? CARD_SURFACE_ROSE : CARD_SURFACE_NEUTRAL,
        title: 'Ultimo episodio',
        value: latestItem ? `#${String(latestItem.displayNumber).padStart(2, '0')}` : '—',
        subtitle: latestItem ? latestItem.entry.title : 'Nessun episodio',
        subToneClass: 'text-rose-800 dark:text-rose-200 font-medium',
        onTap: () => {
          if (!latestItem) return;
          triggerHaptic('selection');
          setSelectedItemId(latestItem.entry.id);
        },
      },
    ],
    [
      numberedEntries.length,
      onlyIconic,
      stats.iconicCount,
      stats.topCategory,
      filterCat,
      latestItem,
      onResetFilters,
      onToggleOnlyIconic,
      onChangeFilterCat,
    ]
  );

  // ==================== SECTION / CATEGORY PICKER SHEET (like Spesa & Bollette) ====================
  const sectionSheetNode = sectionSheetOpen ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setSectionSheetOpen(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Scegli vista o categoria Pasticci"
    >
      <div className="pt-3 pb-1 flex justify-center shrink-0">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
      </div>

      <div className="px-4 pb-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Layers className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Scegli categoria
          </span>
        </div>
        <button
          type="button"
          onClick={() => setSectionSheetOpen(false)}
          className="min-h-[44px] px-3 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300"
        >
          Chiudi
        </button>
      </div>

      <div className="p-4 overflow-y-auto overscroll-contain space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onChangeFilterCat('all');
              if (onlyIconic) onToggleOnlyIconic();
              setSectionSheetOpen(false);
            }}
            className={`w-full min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
              filterCat === 'all' && !onlyIconic
                ? 'bg-rose-50/75 dark:bg-rose-500/10'
                : 'active:bg-slate-100 dark:active:bg-spesa-subtle'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Layers className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                  Tutti gli episodi
                </div>
                <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                  Diario completo di Roberta
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-stone-400">
                {numberedEntries.length}
              </span>
              {filterCat === 'all' && !onlyIconic && (
                <Check className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onChangeFilterCat('all');
              if (!onlyIconic) onToggleOnlyIconic();
              setSectionSheetOpen(false);
            }}
            className={`w-full min-h-[56px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
              onlyIconic && filterCat === 'all'
                ? 'bg-amber-50/75 dark:bg-amber-500/10'
                : 'active:bg-slate-100 dark:active:bg-spesa-subtle'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Star className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                  Hall of Fame
                </div>
                <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                  Solo episodi iconici
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-stone-400">
                {stats.iconicCount}
              </span>
              {onlyIconic && filterCat === 'all' && (
                <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              )}
            </div>
          </button>

          {PASTICCI_CATEGORIES.map((cat) => {
            const count = stats.catCounts[cat] || 0;
            const active = filterCat === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeFilterCat(cat);
                  setSectionSheetOpen(false);
                }}
                className={`w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                  active
                    ? 'bg-rose-50/75 dark:bg-rose-500/10'
                    : 'active:bg-slate-100 dark:active:bg-spesa-subtle'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300 flex items-center justify-center shrink-0">
                    <Tag className="w-[17px] h-[17px]" />
                  </span>
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                    {cat}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-stone-400">
                    {count}
                  </span>
                  {active && (
                    <Check className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== UNIFIED SETTINGS & FILTERS SHEET (like Bollette & Prodotti) ====================
  const settingsSheetNode = settingsOpen ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setSettingsOpen(false)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel="Impostazioni Pasticci"
    >
      <div className="pt-3 pb-1 flex justify-center shrink-0">
        <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full" />
      </div>

      <div className="px-4 pb-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          <span className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Impostazioni Pasticci
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onResetFilters();
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="min-h-[44px] px-3 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div
        className="flex-1 min-h-0 p-4 overflow-y-auto overscroll-contain space-y-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        data-no-sheet-swipe="true"
      >
        {/* Sezione 1: Visualizzazione */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Visualizzazione
          </div>
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
            <button
              type="button"
              role="switch"
              aria-checked={showKpis}
              onClick={toggleShowKpis}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    showKpis
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <LayoutGrid className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Mostra riepilogo e KPI in alto
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Archivio, Hall of Fame, categoria top e ultimo
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  showKpis
                    ? 'bg-rose-600 dark:bg-rose-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    showKpis ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <div className="px-3.5 py-3 space-y-2.5">
              <div className="text-xs font-medium text-slate-500 dark:text-stone-400">
                Formato episodi
              </div>
              <div
                className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                role="group"
                aria-label="Formato episodi"
              >
                <button
                  type="button"
                  onClick={() => toggleLayoutMode('grid')}
                  aria-pressed={layoutMode === 'grid'}
                  className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                    layoutMode === 'grid'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <LayoutGrid className="w-4 h-4 shrink-0" />
                  <span>Griglia</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleLayoutMode('list')}
                  aria-pressed={layoutMode === 'list'}
                  className={`min-h-[40px] px-3 rounded-lg inline-flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                    layoutMode === 'list'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <List className="w-4 h-4 shrink-0" />
                  <span>Elenco</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sezione 2: Filtri */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
            Filtri
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              onToggleOnlyIconic();
            }}
            className={`w-full min-h-[48px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
              onlyIconic
                ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-100'
                : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Star
                className={`w-4 h-4 ${
                  onlyIconic ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                }`}
              />
              <span>Solo episodi Hall of Fame (iconici)</span>
            </span>
            <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
              {stats.iconicCount}
            </span>
          </button>

          <div className="pt-1 space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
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
                    ? 'bg-rose-600 text-white dark:bg-rose-500 dark:text-stone-950'
                    : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                }`}
              >
                Tutti
              </button>
              {PASTICCI_CATEGORIES.map((c) => {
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
                        ? 'bg-rose-600 text-white dark:bg-rose-500 dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sezione 3: Ordinamento */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
            Ordina episodi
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
                      ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-900 dark:text-rose-100 border border-rose-300 dark:border-rose-500/45'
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
                        <Check className="w-4 h-4 text-rose-600 dark:text-rose-400" />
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
    </SwipeableSheet>
  ) : null;

  // ==================== EPISODE DETAIL & ACTION SHEET (z-[80]) ====================
  const detailSheetNode = selectedItem ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setSelectedItemId(null)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={`Dettagli episodio #${selectedItem.displayNumber}`}
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className={`w-9 h-9 rounded-xl font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 ${
              selectedItem.entry.iconic
                ? 'bg-amber-500/18 text-amber-700 dark:bg-amber-400/20 dark:text-amber-300'
                : 'bg-rose-500/12 text-rose-700 dark:bg-rose-400/18 dark:text-rose-300'
            }`}
          >
            #{String(selectedItem.displayNumber).padStart(2, '0')}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
              {selectedItem.entry.category}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-stone-400 tabular-nums">
              {selectedItem.entry.dateIso
                ? formatDateIt(selectedItem.entry.dateIso)
                : 'Episodio archivio'}
              {selectedItem.entry.iconic ? ' · Hall of Fame' : ''}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSelectedItemId(null)}
          aria-label="Chiudi episodio"
          className="min-w-[44px] min-h-[44px] -mr-2 -my-1 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 rounded-xl shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4">
        {selectedItem.entry.iconic && (
          <div className="px-3.5 py-2 rounded-2xl bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-500/35 flex items-center gap-2 text-xs font-semibold text-amber-800 dark:text-amber-200">
            <Sparkles className="w-4 h-4 shrink-0 text-amber-500" />
            <span>Episodio Hall of Fame</span>
          </div>
        )}

        <p className="text-[15.5px] font-semibold text-slate-900 dark:text-stone-100 leading-relaxed whitespace-pre-wrap">
          {selectedItem.entry.title}
        </p>

        {selectedItem.entry.notes && (
          <div className="rounded-2xl bg-slate-50/85 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
              Retroscena / Note
            </div>
            <p className="text-xs text-slate-700 dark:text-stone-200 leading-relaxed whitespace-pre-wrap">
              {selectedItem.entry.notes}
            </p>
          </div>
        )}

        {selectedItem.entry.photoFileKey && photoUrls[selectedItem.entry.photoFileKey] && (
          <button
            type="button"
            onClick={() => onOpenLightbox(photoUrls[selectedItem.entry.photoFileKey!]!)}
            className="block w-full rounded-2xl overflow-hidden border border-slate-200/80 dark:border-spesa-border bg-slate-100 dark:bg-spesa-canvas"
          >
            <img
              src={photoUrls[selectedItem.entry.photoFileKey]}
              alt={selectedItem.entry.title}
              referrerPolicy="no-referrer"
              className="w-full max-h-60 object-cover"
            />
          </button>
        )}

        {!readOnly && (
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={togglingId === selectedItem.entry.id}
              onClick={() => {
                void onToggleIconic(selectedItem.entry);
                setSelectedItemId(null);
              }}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-amber-900 dark:text-amber-100 text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Star
                className={`w-4 h-4 ${
                  selectedItem.entry.iconic
                    ? 'fill-amber-500 text-amber-500'
                    : 'text-amber-600'
                }`}
              />
              <span>
                {selectedItem.entry.iconic
                  ? 'Rimuovi dalla Hall of Fame'
                  : 'Segna come episodio iconico'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = selectedItem.entry;
                  setSelectedItemId(null);
                  onOpenEditForm(target);
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-slate-100 dark:bg-spesa-subtle text-slate-900 dark:text-stone-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Pencil className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                <span>Modifica</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = selectedItem.entry;
                  triggerHaptic('warning');
                  setSelectedItemId(null);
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

  // ==================== PORTALED LIQUID-GLASS FLOATING BOTTOM CAPSULE ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed inset-x-0 bottom-0 flex flex-col justify-end pointer-events-none ${
        drawerOpen
          ? 'top-0 z-[75]'
          : 'z-[70] px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent'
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
          className="absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default pointer-events-auto bg-stone-950/22 dark:bg-black/48 backdrop-blur-[2.5px] animate-sheet-backdrop-in"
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
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    closeDrawer();
                    onOpenNewForm();
                  }}
                  className="w-full min-h-[46px] px-4 py-2 rounded-2xl bg-rose-600 text-white dark:bg-rose-500 dark:text-stone-950 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Nuovo pasticcio</span>
                </button>
              )}

              {search.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                      Risultati ({filteredEntries.length})
                    </span>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[34px] px-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
                    >
                      Mostra in pagina
                    </button>
                  </div>
                  {drawerLiveResults.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                      Nessun episodio trovato per &ldquo;{search.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                      {drawerLiveResults.map(({ entry, displayNumber }) => (
                        <button
                          key={`live-${entry.id}`}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            setSelectedItemId(entry.id);
                          }}
                          className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 line-clamp-1">
                              #{String(displayNumber).padStart(2, '0')} · {entry.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                              {[entry.category, entry.dateIso ? formatDateIt(entry.dateIso) : '']
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          </div>
                          {entry.iconic && (
                            <Star className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-stone-400 px-0.5">
                    Accesso rapido
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onResetFilters();
                        closeDrawer();
                      }}
                      className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                        !hasActiveFilters
                          ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-300 dark:border-rose-500/45 text-rose-900 dark:text-rose-100'
                          : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
                      }`}
                    >
                      <span>Tutti</span>
                      <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                        {numberedEntries.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onToggleOnlyIconic();
                        closeDrawer();
                      }}
                      className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                        onlyIconic
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-100'
                          : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
                      }`}
                    >
                      <span>Hall of Fame</span>
                      <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                        {stats.iconicCount}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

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
                placeholder="Cerca episodio o retroscena..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-rose-500"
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
                className="w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border bg-rose-500/14 dark:bg-rose-400/20 border-rose-500/25 dark:border-rose-300/25 text-rose-700 dark:text-rose-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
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

            {!readOnly && (
              <button
                type="button"
                data-bar-action="true"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenNewForm();
                }}
                aria-label="Aggiungi nuovo pasticcio"
                title="Nuovo pasticcio"
                className="shrink-0 w-9 h-9 rounded-full bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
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
      {/* ==================== CLEAN NATIVE MOBILE HEADER (1 row like Spesa, Bollette & Prodotti) ==================== */}
      <header className="flex items-center justify-between gap-2 min-h-[44px]">
        <h1
          aria-label="I Pasticci di Roberta"
          className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none truncate"
        >
          Pasticci
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSectionSheetOpen(true);
            }}
            aria-label={`Filtro selezionato: ${sectionSwitcherLabel}. Tocca per cambiare`}
            className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all ${sectionSwitcherClass}`}
          >
            {onlyIconic && filterCat === 'all' ? (
              <Star className="w-4 h-4 shrink-0" />
            ) : filterCat !== 'all' ? (
              <Tag className="w-4 h-4 shrink-0" />
            ) : (
              <Layers className="w-4 h-4 shrink-0" />
            )}
            <span className="uppercase tracking-wide max-w-[110px] truncate">
              {sectionSwitcherLabel}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSettingsOpen(true);
            }}
            aria-label="Impostazioni Pasticci"
            title="Impostazioni Pasticci"
            className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 active:scale-[0.97] transition-transform shrink-0"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeFilterCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 dark:bg-rose-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
                aria-hidden="true"
              >
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <AccessUnlockBanner
        warmSurface
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="I Pasticci di Roberta"
        unlockedFeatures={[
          'Aggiungere nuovi episodi e retroscena al diario',
          'Segnare gli episodi iconici e allegare foto ricordo',
        ]}
      />

      {/* Beveled Hero KPI Bento */}
      {showKpis && (
        <section aria-label="Riepilogo pasticci">
          <div className="grid grid-cols-2 gap-2.5">
            {heroKpiCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onTap}
                className={`relative overflow-hidden min-h-[126px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                >
                  {card.cornerLabel}
                </span>

                <PasticcioMetricArt kind={card.art} className="w-10 h-10" />

                <div className="w-full space-y-0.5">
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                    {card.title}
                  </div>
                  <div className="text-[15.5px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight tabular-nums truncate">
                    {card.value}
                  </div>
                  <div className={`text-[10.5px] truncate tabular-nums ${card.subToneClass}`}>
                    {card.subtitle}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Compact escape chip ONLY when filters/search are active (like Bollette & Prodotti) */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5">
          <div className="min-w-0 inline-flex items-stretch rounded-xl border bg-rose-50 dark:bg-rose-500/15 border-rose-400/70 dark:border-rose-500/45 text-rose-900 dark:text-rose-100 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSettingsOpen(true);
              }}
              className="min-w-0 min-h-[32px] px-2.5 text-[11.5px] font-semibold inline-flex items-center gap-1.5"
            >
              <Tag className="w-3 h-3 shrink-0" />
              <span className="truncate">{activeFilterSummaryTokens.join(' · ')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onResetFilters();
              }}
              aria-label="Azzera filtri"
              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center border-l border-rose-300/70 dark:border-rose-500/30"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Native Touch Episodes List / Grid */}
      {filteredEntries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 px-5 py-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-slate-400 dark:text-stone-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-700 dark:text-stone-200">
            Nessun episodio trovato
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-stone-100 bg-slate-100 dark:bg-spesa-subtle rounded-xl"
            >
              Mostra tutti gli episodi
            </button>
          ) : (
            !readOnly && (
              <button
                type="button"
                onClick={onOpenNewForm}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-rose-600 dark:bg-rose-500 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                <span>Nuovo pasticcio</span>
              </button>
            )
          )}
        </div>
      ) : layoutMode === 'grid' ? (
        <div className="grid grid-cols-2 gap-2.5">
          {filteredEntries.map(({ entry, displayNumber }) => {
            const itemKey = `pasticcio_${entry.id}`;
            const numLabel = `#${String(displayNumber).padStart(2, '0')}`;
            const metaLine = [
              entry.category,
              entry.dateIso ? formatDateIt(entry.dateIso) : '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={entry.id}
                role="button"
                tabIndex={0}
                {...makeLongPressHandlers(itemKey, () => setSelectedItemId(entry.id))}
                onClick={() => {
                  if (consumeLongPressSuppressClick()) return;
                  triggerHaptic('light');
                  setSelectedItemId(entry.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedItemId(entry.id);
                  }
                }}
                className={`relative overflow-hidden min-h-[136px] rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 p-3 pt-8 flex flex-col justify-between gap-2 cursor-pointer active:scale-[0.98] transition-all ${getHapticCardClass(
                  itemKey
                )}`}
              >
                {renderHoldProgressBar(itemKey)}

                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 left-0 rounded-br-xl border-b border-r px-2 py-1 font-mono text-[10px] font-bold tabular-nums leading-none ${
                    entry.iconic
                      ? 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200'
                      : 'border-slate-200 bg-slate-100/90 text-slate-700 dark:border-spesa-border dark:bg-spesa-subtle dark:text-stone-300'
                  }`}
                >
                  {numLabel}
                </span>

                {!readOnly && (
                  <button
                    type="button"
                    data-no-longpress="true"
                    disabled={togglingId === entry.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      void onToggleIconic(entry);
                    }}
                    aria-label={entry.iconic ? 'Rimuovi dagli iconici' : 'Segna come iconico'}
                    className="absolute top-1.5 right-1.5 w-8 h-8 inline-flex items-center justify-center rounded-full"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${
                        entry.iconic
                          ? 'fill-amber-500 text-amber-500'
                          : 'text-slate-300 dark:text-stone-600'
                      }`}
                    />
                  </button>
                )}

                <h2 className="text-[13px] font-semibold text-slate-900 dark:text-stone-100 leading-snug line-clamp-4">
                  {entry.title}
                </h2>

                <div className="flex items-center justify-between gap-1 pt-1">
                  <span className="text-[10.5px] font-medium text-slate-500 dark:text-stone-400 truncate tabular-nums">
                    {metaLine}
                  </span>
                  {entry.photoFileKey && (
                    <Camera className="w-3 h-3 text-slate-400 dark:text-stone-400 shrink-0" />
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white dark:bg-spesa-card/95 border border-slate-200 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden">
          {filteredEntries.map(({ entry, displayNumber }) => {
            const itemKey = `pasticcio_${entry.id}`;
            const numLabel = `#${String(displayNumber).padStart(2, '0')}`;
            const photoUrl = entry.photoFileKey ? photoUrls[entry.photoFileKey] : undefined;
            const metaLine = [
              entry.category,
              entry.dateIso ? formatDateIt(entry.dateIso) : '',
              entry.notes ? 'Nota' : '',
            ]
              .filter(Boolean)
              .join(' · ');

            return (
              <article
                key={entry.id}
                role="button"
                tabIndex={0}
                {...makeLongPressHandlers(itemKey, () => setSelectedItemId(entry.id))}
                onClick={() => {
                  if (consumeLongPressSuppressClick()) return;
                  triggerHaptic('light');
                  setSelectedItemId(entry.id);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedItemId(entry.id);
                  }
                }}
                className={`relative overflow-hidden px-3.5 py-3 flex items-start gap-3 active:bg-slate-50 dark:active:bg-spesa-subtle/60 transition-colors cursor-pointer ${getHapticCardClass(
                  itemKey
                )}`}
              >
                {renderHoldProgressBar(itemKey)}

                <div
                  className={`w-10 h-10 rounded-xl font-mono text-xs font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5 ${
                    entry.iconic
                      ? 'bg-amber-500/16 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  {numLabel}
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-[14.5px] font-semibold text-slate-900 dark:text-stone-100 leading-snug break-words">
                    {entry.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 flex items-center gap-1.5 truncate tabular-nums">
                    <span className="truncate">{metaLine}</span>
                    {photoUrl && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400 shrink-0">
                          <Camera className="w-3 h-3" />
                          <span>Foto</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  {!readOnly && (
                    <button
                      type="button"
                      data-no-longpress="true"
                      disabled={togglingId === entry.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onToggleIconic(entry);
                      }}
                      aria-label={entry.iconic ? 'Rimuovi dagli iconici' : 'Segna come iconico'}
                      className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center rounded-xl"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          entry.iconic
                            ? 'fill-amber-500 text-amber-500'
                            : 'text-slate-300 dark:text-stone-600'
                        }`}
                      />
                    </button>
                  )}
                  <button
                    type="button"
                    data-no-longpress="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      setSelectedItemId(entry.id);
                    }}
                    aria-label={`Dettagli per episodio ${numLabel}`}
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

      {sectionSheetNode}
      {settingsSheetNode}
      {detailSheetNode}
      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
