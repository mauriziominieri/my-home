import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Award,
  BellRing,
  Check,
  ChevronDown,
  Copy,
  History,
  Layers,
  LayoutGrid,
  List,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { GroceryProduct, SupermarketId } from '../types/home';
import {
  GroceryShoppingListCloudState,
  QuickGroceryItem,
} from '../utils/carGroceryStore';
import {
  formatGroceryProductName,
  inferNonFoodDefaults,
  normalizeGroceryText,
  runSmartGrocerySearch,
} from '../utils/grocerySmartSearch';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import type {
  GroceryPriceFilterMode,
  GroceryRemoteAlert,
  GroceryUndoBanner,
  RecentRemovedGroceryEntry,
} from './GroceryView';
import { GroceryProductArt } from './GroceryProductArt';
import { compareSortValues, SortState } from './SortableHeader';
import { SplitSortControl } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

type MobileGroceryLayoutMode = 'grid' | 'list';
type GrocerySortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';

const MOBILE_LAYOUT_STORAGE_KEY = 'myhome_grocery_mobile_layout_v1';
const MOBILE_GROUPED_STORAGE_KEY = 'myhome_grocery_mobile_grouped_v3';
const STORE_SEGMENTS: ReadonlyArray<'all' | SupermarketId> = ['all', 'ins', 'md', 'conad'];

interface StoreMetaInfo {
  label: string;
  colorClass: string;
  badgeClass: string;
  cardBorderActiveClass: string;
  cardTintActiveClass: string;
  bannerAccentClass: string;
}

interface BestSupermarketInfo {
  bestIds: SupermarketId[];
  minPrice: number | null;
  maxPrice: number | null;
  pricedCount: number;
  savingEur: number;
  savingVsNextEur: number;
  savingVsNextPct: number;
  nextBestStoreId: SupermarketId | null;
  nextBestPrice: number | null;
  isStrictWin: boolean;
  isTieWithAdvantage: boolean;
  isAllEqual: boolean;
  isSinglePrice: boolean;
  dealTier: number;
}

interface GroceryMobileViewProps {
  products: GroceryProduct[];
  quickItems: QuickGroceryItem[];
  filteredProducts: GroceryProduct[];
  filteredQuickItems: QuickGroceryItem[];
  totalCatalogCount: number;
  totalShoppingListCount: number;
  readOnly: boolean;
  onSignIn?: () => void;
  bestStoreFilter: 'all' | SupermarketId;
  onSelectSupermarket: (target: 'all' | SupermarketId, forceExact?: boolean) => void;
  selectedCategory: string;
  onChangeCategory: (cat: string) => void;
  categoriesPresent: string[];
  priceFilter: GroceryPriceFilterMode;
  onChangePriceFilter: (mode: GroceryPriceFilterMode) => void;
  noPricesCount: number;
  missingAnyPricesCount: number;
  nonFoodCount: number;
  onlyShoppingList: boolean;
  onToggleOnlyShoppingList: () => void;
  sortSelectValue: string;
  sort: SortState<GrocerySortKey>;
  onSortSelectChange: (raw: string) => void;
  onSetSort: (next: SortState<GrocerySortKey>) => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  copiedList: boolean;
  onCopyShoppingList: () => Promise<void>;
  hasPendingCloudSync: boolean;
  syncingCloud: boolean;
  cloudShoppingListState: GroceryShoppingListCloudState | null;
  onSyncToCloud: () => Promise<void>;
  onClearLocalList: () => void;
  onToggleShoppingList: (item: GroceryProduct) => void;
  onEnsureInShoppingList: (item: GroceryProduct) => void;
  onAddQuickItem: (rawName: string) => boolean;
  onRemoveQuickItem: (quickId: string) => void;
  onOpenNewFormWithPrefill: (prefillName: string, quickId?: string) => void;
  onOpenEditForm: (item: GroceryProduct, options?: { focusMissingPrice?: boolean }) => void;
  onPreviewPhoto: (item: GroceryProduct) => void;
  undoBanner?: GroceryUndoBanner | null;
  onUndoLastRemoval?: () => void;
  onDismissUndoBanner?: () => void;
  recentRemoved?: RecentRemovedGroceryEntry[];
  onRestoreRecentRemoved?: (entryId: string) => void;
  onClearRecentRemoved?: () => void;
  remoteAlert?: GroceryRemoteAlert | null;
  onDismissRemoteAlert?: () => void;
  pushSubscribedHere?: boolean;
  onOpenSyncModal?: () => void;
  purchaseCounts?: Record<string, number>;
  lastBoughtAt?: Record<string, number>;
  basketSummary: {
    totalItems: number;
    isShoppingList: boolean;
    insTotal: number;
    insCount: number;
    mdTotal: number;
    mdCount: number;
    conadTotal: number;
    conadCount: number;
    optimalTotal: number;
    optimalCount: number;
  };
  inStoreStats: {
    storeId: SupermarketId;
    listBuyHereCount: number;
    listStrictWinCount: number;
    listBuyHereTotal: number;
    listSavingVsNextTotal: number;
    listCheaperElsewhereCount: number;
    catalogBuyHereCount: number;
    catalogStrictWinCount: number;
    catalogSavingVsNextTotal: number;
  } | null;
  storeMeta: Record<SupermarketId, StoreMetaInfo>;
  getBestSupermarkets: (item: GroceryProduct) => BestSupermarketInfo;
  formatPriceEur: (val: number) => string;
  formatCustomUnit: (unit?: string | null) => string | null;
  inferCategory: (rawName: string) => string | null;
}

const MOBILE_SORT_CRITERIA: Array<{
  key: GrocerySortKey;
  shortLabel: string;
  label: string;
  defaultDir: 'asc' | 'desc';
  ascLabel: string;
  descLabel: string;
}> = [
  { key: 'name', shortLabel: 'Nome', label: 'Nome prodotto', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
  { key: 'saving', shortLabel: 'Risparmio', label: 'Risparmio', defaultDir: 'desc', ascLabel: 'Minore €', descLabel: 'Maggiore €' },
  { key: 'ins', shortLabel: "IN'S €", label: "Prezzo IN'S", defaultDir: 'asc', ascLabel: 'Crescente', descLabel: 'Decrescente' },
  { key: 'md', shortLabel: 'MD €', label: 'Prezzo MD', defaultDir: 'asc', ascLabel: 'Crescente', descLabel: 'Decrescente' },
  { key: 'conad', shortLabel: 'CONAD €', label: 'Prezzo CONAD', defaultDir: 'asc', ascLabel: 'Crescente', descLabel: 'Decrescente' },
  { key: 'category', shortLabel: 'Categoria', label: 'Categoria', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
];

function readStoredLayoutMode(): MobileGroceryLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    const raw = window.localStorage.getItem(MOBILE_LAYOUT_STORAGE_KEY);
    return raw === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

function readStoredGroupedMode(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(MOBILE_GROUPED_STORAGE_KEY);
    return raw === 'true';
  } catch {
    return false;
  }
}

export function GroceryMobileView({
  products,
  quickItems,
  filteredProducts,
  filteredQuickItems,
  totalCatalogCount,
  totalShoppingListCount,
  readOnly,
  onSignIn,
  bestStoreFilter,
  onSelectSupermarket,
  selectedCategory,
  onChangeCategory,
  categoriesPresent,
  priceFilter,
  onChangePriceFilter,
  noPricesCount,
  missingAnyPricesCount,
  nonFoodCount,
  onlyShoppingList,
  onToggleOnlyShoppingList,
  sort,
  onSetSort,
  hasActiveFilters,
  onResetFilters,
  copiedList,
  onCopyShoppingList,
  onToggleShoppingList,
  onEnsureInShoppingList,
  onAddQuickItem,
  onRemoveQuickItem,
  onOpenNewFormWithPrefill,
  onOpenEditForm,
  onPreviewPhoto,
  undoBanner,
  onUndoLastRemoval,
  onDismissUndoBanner,
  remoteAlert,
  onDismissRemoteAlert,
  pushSubscribedHere,
  onOpenSyncModal,
  storeMeta,
  getBestSupermarkets,
  formatPriceEur,
  formatCustomUnit,
  inferCategory,
}: GroceryMobileViewProps) {
  const [layoutMode, setLayoutMode] = useState<MobileGroceryLayoutMode>(() =>
    readStoredLayoutMode()
  );
  const [groupByCategory, setGroupByCategory] = useState<boolean>(() => readStoredGroupedMode());
  const [activePicker, setActivePicker] = useState<'category' | 'sort' | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileQuery, setMobileQuery] = useState('');
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const [justAddedMap, setJustAddedMap] = useState<Record<string, number>>({});
  const [quickPickCollapsed, setQuickPickCollapsed] = useState(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [quickPickSnapshotIds, setQuickPickSnapshotIds] = useState<string[] | null>(null);
  const [dragSliderPos, setDragSliderPos] = useState<number | null>(null);
  const [isSlidingStore, setIsSlidingStore] = useState(false);
  const [storeDetentPulse, setStoreDetentPulse] = useState(false);

  const searchPortalRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchOpenRef = useRef<boolean>(false);
  searchOpenRef.current = searchOpen;
  const idleSearchFormRef = useRef<HTMLFormElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef<number>(0);
  const storeTrackRef = useRef<HTMLDivElement | null>(null);
  const storeDragRef = useRef<{
    pointerId: number;
    startX: number;
    moved: boolean;
    lastIdx: number;
  } | null>(null);
  const storePointerHandledAtRef = useRef<number>(0);
  const storeDetentTimerRef = useRef<number | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef(false);
  const noticeTimerRef = useRef<number | null>(null);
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
      if (popResetTimerRef.current !== null) {
        window.clearTimeout(popResetTimerRef.current);
      }
      if (storeDetentTimerRef.current !== null) {
        window.clearTimeout(storeDetentTimerRef.current);
      }
    };
  }, []);

  function makeLongPressHandlers(itemKey: string, onLongPressAction: () => void) {
    if (readOnly) return {};
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if ((e.target as HTMLElement).closest('button[data-no-longpress="true"]')) return;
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
      onPointerUp: () => {
        clearLongPress();
      },
      onPointerCancel: () => {
        clearLongPress();
      },
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
      },
    };
  }

  function getHapticCardClass(itemKey: string): string {
    if (holdingKey === itemKey) {
      return 'scale-[0.95] ring-2 ring-sky-400/80 dark:ring-sky-400/70 shadow-md shadow-sky-500/20';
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

  function changeLayoutMode(next: MobileGroceryLayoutMode) {
    triggerHaptic('light');
    setLayoutMode(next);
    try {
      window.localStorage.setItem(MOBILE_LAYOUT_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }

  function handleToggleGroupByCategory() {
    triggerHaptic('light');
    const next = !isGroupedActive;
    if (next && selectedCategory !== 'all') {
      onChangeCategory('all');
    }
    setGroupByCategory(next);
    try {
      window.localStorage.setItem(MOBILE_GROUPED_STORAGE_KEY, next ? 'true' : 'false');
    } catch {
      // ignore
    }
  }

  function showSheetNotice(text: string) {
    setSheetNotice(text);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSheetNotice(null);
    }, 2000);
  }

  // Sync visualViewport directly to the portal DOM node via rAF so iPhone keyboard slide-up is 60/120fps with zero React re-renders or body reflow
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
  }, [searchOpen]);

  // Guarantee instant first-tap activation & keyboard focus on iOS even during/after scroll
  useEffect(() => {
    const formEl = idleSearchFormRef.current;
    if (!formEl || searchOpen) return;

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
      if (target?.closest('button[aria-label="Svuota ricerca"]')) return;

      e.preventDefault();
      lastTouchActivateRef.current = Date.now();
      setSearchOpen(true);
      searchInputRef.current?.focus({ preventScroll: true });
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
  }, [searchOpen]);

  function activateSearchFromClick(e: React.MouseEvent<HTMLFormElement>) {
    if (searchOpen) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[aria-label="Svuota ricerca"]')) return;
    setSearchOpen(true);
    searchInputRef.current?.focus({ preventScroll: true });
  }

  function keepSearchKeyboardFocus() {
    const input = searchInputRef.current;
    if (!input || !searchOpenRef.current) return;
    input.focus({ preventScroll: true });
    window.requestAnimationFrame(() => {
      const nextInput = searchInputRef.current;
      if (nextInput && searchOpenRef.current && document.activeElement !== nextInput) {
        nextInput.focus({ preventScroll: true });
      }
    });
  }

  function preventSearchBlurOnPointer(e: React.MouseEvent) {
    e.preventDefault();
  }

  function markItemJustAdded(key: string) {
    const now = Date.now();
    setJustAddedMap((prev) => ({ ...prev, [key]: now }));
  }

  function clearItemJustAdded(key: string) {
    setJustAddedMap((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function closeMobileSearch() {
    searchOpenRef.current = false;
    searchInputRef.current?.blur();
    setSearchOpen(false);
    setJustAddedMap({});
    setDragOffsetY(0);
    setIsDragging(false);
  }

  function handleMobileSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    searchInputRef.current?.blur();
    if (!mobileQuery.trim()) {
      setSearchOpen(false);
    }
  }

  function handleSwipeStart(e: React.TouchEvent, fromResultsContainer = false) {
    if (e.touches.length !== 1) return;
    if (fromResultsContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
      dragAllowedRef.current = false;
      return;
    }
    dragAllowedRef.current = true;
    touchStartYRef.current = e.touches[0].clientY;
    touchStartTimeRef.current = Date.now();
  }

  function handleSwipeMove(e: React.TouchEvent, fromResultsContainer = false) {
    if (!dragAllowedRef.current || touchStartYRef.current === null) return;
    if (fromResultsContainer && resultsScrollRef.current && resultsScrollRef.current.scrollTop > 4) {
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
      closeMobileSearch();
    } else {
      setDragOffsetY(0);
    }
  }

  // Split main catalog into "Da comprare" (highlighted top) and "Non da comprare" (bottom)
  const inListProducts = useMemo(
    () => filteredProducts.filter((p) => p.inShoppingList),
    [filteredProducts]
  );
  const notInListProducts = useMemo(
    () => filteredProducts.filter((p) => !p.inShoppingList),
    [filteredProducts]
  );

  // Show quick items in "Da comprare" (including synced quick items on read-only devices)
  const visibleQuickItems = useMemo(() => {
    return filteredQuickItems;
  }, [filteredQuickItems]);

  const toBuyTotalCount = inListProducts.length + visibleQuickItems.length;

  const isGroupedActive = groupByCategory && selectedCategory === 'all';
  const categoryGroupDesc = sort.key === 'category' && sort.dir === 'desc';

  const groupProductsByCategory = (list: GroceryProduct[]) => {
    const map = new Map<string, GroceryProduct[]>();
    for (const item of list) {
      const cat = item.category || 'Casa & Altro';
      const bucket = map.get(cat);
      if (bucket) {
        bucket.push(item);
      } else {
        map.set(cat, [item]);
      }
    }
    return Array.from(map.entries()).sort(([catA], [catB]) => {
      const cmp = catA.localeCompare(catB, 'it', { sensitivity: 'base' });
      return categoryGroupDesc ? -cmp : cmp;
    });
  };

  const inListHasSharedCategory = useMemo(() => {
    const seen = new Set<string>();
    for (const item of inListProducts) {
      const cat = item.category || 'Casa & Altro';
      if (seen.has(cat)) return true;
      seen.add(cat);
    }
    return false;
  }, [inListProducts]);

  const shouldGroupInList = isGroupedActive && inListHasSharedCategory;

  const groupedInListProducts = useMemo(
    () => (shouldGroupInList ? groupProductsByCategory(inListProducts) : []),
    [shouldGroupInList, inListProducts, categoryGroupDesc]
  );

  const groupedNotInListProducts = useMemo(
    () => (isGroupedActive ? groupProductsByCategory(notInListProducts) : []),
    [isGroupedActive, notInListProducts, categoryGroupDesc]
  );

  function compareMobileProductsBySort(a: GroceryProduct, b: GroceryProduct): number {
    if (sort.key === 'saving') {
      const bestA = getBestSupermarkets(a);
      const bestB = getBestSupermarkets(b);
      if (bestStoreFilter !== 'all' && bestA.dealTier !== bestB.dealTier) {
        return sort.dir === 'desc'
          ? bestB.dealTier - bestA.dealTier
          : bestA.dealTier - bestB.dealTier;
      }
      const primaryMetricA =
        bestStoreFilter !== 'all' ? bestA.savingVsNextEur : bestA.savingEur;
      const primaryMetricB =
        bestStoreFilter !== 'all' ? bestB.savingVsNextEur : bestB.savingEur;
      const diff = compareSortValues(primaryMetricA, primaryMetricB, sort.dir);
      if (diff !== 0) return diff;
      const pctDiff = compareSortValues(bestA.savingVsNextPct, bestB.savingVsNextPct, sort.dir);
      if (pctDiff !== 0) return pctDiff;
      return compareSortValues(a.name, b.name, 'asc');
    }

    switch (sort.key) {
      case 'name':
        return compareSortValues(a.name, b.name, sort.dir);
      case 'category': {
        const catDiff = compareSortValues(a.category, b.category, sort.dir);
        return catDiff !== 0 ? catDiff : compareSortValues(a.name, b.name, 'asc');
      }
      case 'ins': {
        const diff = compareSortValues(a.priceIns, b.priceIns, sort.dir);
        return diff !== 0 ? diff : compareSortValues(a.name, b.name, 'asc');
      }
      case 'md': {
        const diff = compareSortValues(a.priceMd, b.priceMd, sort.dir);
        return diff !== 0 ? diff : compareSortValues(a.name, b.name, 'asc');
      }
      case 'conad': {
        const diff = compareSortValues(a.priceConad, b.priceConad, sort.dir);
        return diff !== 0 ? diff : compareSortValues(a.name, b.name, 'asc');
      }
    }
  }

  // Freeze "Non in lista · aggiungi al volo" item positions while Search drawer stays open
  // in the exact user-established sort order so rapid multi-taps never jump under the finger.
  useEffect(() => {
    if (!searchOpen) {
      setQuickPickSnapshotIds(null);
      return;
    }
    const orderedIds = products
      .filter((p) => !p.inShoppingList)
      .sort((a, b) => compareMobileProductsBySort(a, b))
      .slice(0, 40)
      .map((p) => p.id);
    setQuickPickSnapshotIds(orderedIds);
    // Intentionally snapshot when searchOpen toggles or sort/store changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchOpen, sort.key, sort.dir, bestStoreFilter]);

  // Smart search results inside the floating keyboard sheet
  const smartSearch = useMemo(() => {
    const trimmed = mobileQuery.trim();
    if (!trimmed) {
      let offListQuickPick: GroceryProduct[];
      if (quickPickSnapshotIds && quickPickSnapshotIds.length > 0) {
        const byId = new Map(products.map((p) => [p.id, p]));
        offListQuickPick = quickPickSnapshotIds
          .map((id) => byId.get(id))
          .filter((p): p is GroceryProduct => Boolean(p));
      } else {
        offListQuickPick = products
          .filter((p) => !p.inShoppingList)
          .sort((a, b) => compareMobileProductsBySort(a, b));
      }
      return {
        hasQuery: false,
        catalogMatches: [] as ReturnType<typeof runSmartGrocerySearch>['catalogMatches'],
        quickMatches: [] as ReturnType<typeof runSmartGrocerySearch>['quickMatches'],
        suggestions: [] as ReturnType<typeof runSmartGrocerySearch>['suggestions'],
        exactCatalogMatch: null as GroceryProduct | null,
        exactQuickMatch: null as QuickGroceryItem | null,
        offListQuickPick,
        guessedCategory: 'Dispensa',
        guessedNonFood: { nonFood: false, defaultPlace: 'Dove capita' },
      };
    }

    const res = runSmartGrocerySearch(products, quickItems, trimmed);
    return {
      hasQuery: true,
      ...res,
      offListQuickPick: [] as GroceryProduct[],
      guessedCategory: inferCategory(trimmed) || 'Dispensa',
      guessedNonFood: inferNonFoodDefaults(trimmed),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mobileQuery, products, quickItems, inferCategory, quickPickSnapshotIds, sort, bestStoreFilter]);

  const liveToBuyItems = useMemo(() => {
    type LiveEntry =
      | {
          kind: 'quick';
          key: string;
          name: string;
          category: string;
          nonFood?: boolean;
          buyPlace?: string;
          item: QuickGroceryItem;
          addedAt: number;
        }
      | {
          kind: 'catalog';
          key: string;
          name: string;
          category: string;
          nonFood?: boolean;
          buyPlace?: string;
          product: GroceryProduct;
          addedAt: number;
        };

    const entries: LiveEntry[] = [];
    for (const qItem of quickItems) {
      const nameKey = `name-${normalizeGroceryText(qItem.name)}`;
      const addedAt = justAddedMap[nameKey] ?? 0;
      entries.push({
        kind: 'quick',
        key: `quick-${qItem.id}`,
        name: qItem.name,
        category: qItem.category,
        nonFood: qItem.nonFood,
        buyPlace: qItem.buyPlace,
        item: qItem,
        addedAt,
      });
    }
    for (const prod of products) {
      if (!prod.inShoppingList) continue;
      const catKey = `cat-${prod.id}`;
      const nameKey = `name-${normalizeGroceryText(prod.name)}`;
      const addedAt = Math.max(justAddedMap[catKey] ?? 0, justAddedMap[nameKey] ?? 0);
      entries.push({
        kind: 'catalog',
        key: catKey,
        name: prod.name,
        category: prod.category,
        nonFood: prod.nonFood,
        buyPlace: prod.buyPlace,
        product: prod,
        addedAt,
      });
    }

    entries.sort((a, b) => {
      if (b.addedAt !== a.addedAt) return b.addedAt - a.addedAt;
      if (a.kind !== b.kind) return a.kind === 'quick' ? -1 : 1;
      return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
    });

    return entries;
  }, [quickItems, products, justAddedMap]);

  function getCardStoreVisualClass(item: GroceryProduct, isInList: boolean): string {
    if (!isInList) {
      return 'border-[1.5px] border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/75 dark:bg-slate-900/35 hover:border-sky-400/75 dark:hover:border-sky-500/50';
    }
    if (bestStoreFilter === 'all') {
      return 'border border-emerald-400/80 dark:border-emerald-400/50 bg-emerald-500/12 dark:bg-emerald-500/20';
    }
    const isBestHere = getBestSupermarkets(item).bestIds.includes(bestStoreFilter);
    if (isBestHere) {
      return `border ${storeMeta[bestStoreFilter].cardBorderActiveClass} ${storeMeta[bestStoreFilter].cardTintActiveClass}`;
    }
    return 'border border-slate-300/80 dark:border-slate-700/80 bg-white/75 dark:bg-slate-900/55 opacity-60';
  }

  function getStoreToneClass(
    storeIds: SupermarketId[],
    isHighlighted: boolean,
    isBestHere: boolean,
    isStoreMode: boolean
  ): string {
    if (isBestHere && storeIds.length > 0) {
      if (bestStoreFilter === 'ins') {
        return 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-600/40 shadow-[0_2px_8px_-2px_rgba(245,158,11,0.5)]';
      }
      if (bestStoreFilter === 'md') {
        return 'bg-gradient-to-br from-sky-500 to-sky-600 text-white border-sky-600/40 shadow-[0_2px_8px_-2px_rgba(14,165,233,0.5)]';
      }
      return 'bg-gradient-to-br from-rose-500 to-rose-600 text-white border-rose-600/40 shadow-[0_2px_8px_-2px_rgba(244,63,94,0.5)]';
    }

    if (isStoreMode) {
      return 'bg-slate-200/80 dark:bg-slate-800/85 text-slate-500 dark:text-slate-400 border-slate-300/70 dark:border-slate-700/70';
    }

    const singleStore = storeIds.length === 1 ? storeIds[0] : null;
    if (isHighlighted) {
      if (singleStore === 'ins') {
        return 'bg-gradient-to-br from-amber-500/22 to-amber-400/10 dark:from-amber-400/28 dark:to-amber-500/12 text-amber-800 dark:text-amber-200 border-amber-400/35 dark:border-amber-400/30';
      }
      if (singleStore === 'md') {
        return 'bg-gradient-to-br from-sky-500/22 to-sky-400/10 dark:from-sky-400/28 dark:to-sky-500/12 text-sky-800 dark:text-sky-200 border-sky-400/35 dark:border-sky-400/30';
      }
      if (singleStore === 'conad') {
        return 'bg-gradient-to-br from-rose-500/22 to-rose-400/10 dark:from-rose-400/28 dark:to-rose-500/12 text-rose-800 dark:text-rose-200 border-rose-400/35 dark:border-rose-400/30';
      }
      return 'bg-gradient-to-br from-emerald-500/20 to-emerald-400/10 dark:from-emerald-400/25 dark:to-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-400/35 dark:border-emerald-400/30';
    }

    if (singleStore === 'ins') {
      return 'bg-amber-50/75 dark:bg-slate-800/70 text-amber-700/85 dark:text-amber-300/85 border-dashed border-amber-300/80 dark:border-slate-700/80';
    }
    if (singleStore === 'md') {
      return 'bg-sky-50/75 dark:bg-slate-800/70 text-sky-700/85 dark:text-sky-300/85 border-dashed border-sky-300/80 dark:border-slate-700/80';
    }
    if (singleStore === 'conad') {
      return 'bg-rose-50/75 dark:bg-slate-800/70 text-rose-700/85 dark:text-rose-300/85 border-dashed border-rose-300/80 dark:border-slate-700/80';
    }
    return 'bg-slate-100/80 dark:bg-slate-800/70 text-slate-500 dark:text-slate-400 border-dashed border-slate-300/80 dark:border-slate-700/80';
  }

  const renderGridStoreCornerTag = (item: GroceryProduct, isHighlighted: boolean) => {
    const best = getBestSupermarkets(item);
    if (best.bestIds.length === 0 || best.minPrice === null) return null;

    const isStoreMode = isHighlighted && bestStoreFilter !== 'all';
    const isBestHere = isStoreMode && best.bestIds.includes(bestStoreFilter);
    const storeLabel = isBestHere
      ? storeMeta[bestStoreFilter].label
      : best.bestIds.map((id) => storeMeta[id].label).join('·');
    const isCompactTie = !isBestHere && best.bestIds.length >= 2;

    return (
      <span
        className={`pointer-events-none absolute top-0 left-0 max-w-[calc(100%-26px)] truncate rounded-br-xl border-b border-r leading-none font-bold uppercase transition-colors ${
          isCompactTie
            ? 'px-1.5 py-[3px] text-[8px] tracking-normal'
            : 'px-2 py-[3px] text-[9px] tracking-wider'
        } ${getStoreToneClass(
          best.bestIds,
          isHighlighted,
          isBestHere,
          isStoreMode
        )}`}
      >
        {storeLabel}
      </span>
    );
  };

  function getMissingStoreLabels(item: GroceryProduct): string[] {
    const missing: string[] = [];
    if (item.priceIns === null) missing.push(storeMeta.ins.label);
    if (item.priceMd === null) missing.push(storeMeta.md.label);
    if (item.priceConad === null) missing.push(storeMeta.conad.label);
    return missing;
  }

  const renderTileBestMeta = (
    item: GroceryProduct,
    isHighlighted: boolean,
    mode: 'grid' | 'list' = 'grid'
  ) => {
    const best = getBestSupermarkets(item);
    const customUnit = formatCustomUnit(item.unit);
    const unitSuffix = !customUnit ? '/kg' : customUnit === 'al pezzo' ? '/pz' : `/${customUnit}`;

    if (priceFilter === 'no_prices') {
      if (mode === 'grid') {
        return (
          <div className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-300 truncate pt-0.5">
            {readOnly ? 'Nessun €' : 'Tocca per €'}
          </div>
        );
      }
      return (
        <span className="inline-flex items-center rounded-md border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-1.5 py-[3px] text-[10px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap">
          {readOnly ? 'Nessun €' : 'Inserisci €'}
        </span>
      );
    }

    if (priceFilter === 'missing_any') {
      const missingStores = getMissingStoreLabels(item);
      if (missingStores.length > 0) {
        const missingText =
          missingStores.length === 3
            ? readOnly
              ? 'Nessun €'
              : 'Tocca per €'
            : `Manca ${missingStores.join('·')}`;
        if (mode === 'grid') {
          return (
            <div className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 truncate pt-0.5">
              {missingText}
            </div>
          );
        }
        return (
          <span className="inline-flex items-center rounded-md border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-1.5 py-[3px] text-[10px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap">
            {missingStores.length === 3 ? (readOnly ? 'Nessun €' : 'Inserisci €') : `Manca ${missingStores.join(' · ')}`}
          </span>
        );
      }
    }

    const isStoreMode = isHighlighted && bestStoreFilter !== 'all';
    const isBestHere = isStoreMode && best.bestIds.includes(bestStoreFilter);

    if (best.bestIds.length > 0 && best.minPrice !== null) {
      const storeLabel = isBestHere
        ? storeMeta[bestStoreFilter].label
        : best.bestIds.map((id) => storeMeta[id].label).join('·');

      const priceColorClass = isBestHere
        ? storeMeta[bestStoreFilter].colorClass
        : isStoreMode
          ? 'text-slate-600 dark:text-slate-300'
          : isHighlighted
            ? 'text-emerald-900 dark:text-emerald-100'
            : 'text-slate-900 dark:text-slate-100';

      if (mode === 'grid') {
        return (
          <div className="flex items-baseline justify-center gap-0.5 max-w-full pt-0.5">
            <span
              className={`text-[12px] font-mono tabular-nums font-bold whitespace-nowrap shrink-0 ${priceColorClass}`}
            >
              {formatPriceEur(best.minPrice)}
            </span>
            <span className="text-[9.5px] text-slate-400 dark:text-slate-500 truncate">
              {unitSuffix}
            </span>
          </div>
        );
      }

      return (
        <div className="flex items-center justify-end gap-1.5 font-mono tabular-nums">
          <span
            className={`inline-flex items-center max-w-[78px] truncate rounded-md border px-1.5 py-[3px] text-[9px] font-sans font-bold uppercase tracking-wider leading-none transition-colors ${getStoreToneClass(
              best.bestIds,
              isHighlighted,
              isBestHere,
              isStoreMode
            )}`}
          >
            {storeLabel}
          </span>
          <div className="flex items-baseline gap-0.5 whitespace-nowrap shrink-0">
            <span className={`text-[12px] font-bold ${priceColorClass}`}>
              {formatPriceEur(best.minPrice)}
            </span>
            <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
              {unitSuffix}
            </span>
          </div>
        </div>
      );
    }

    if (item.nonFood) {
      return (
        <div className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 truncate">
          {item.buyPlace || 'Dove capita'}
        </div>
      );
    }

    return (
      <div className="text-[10.5px] text-slate-400 dark:text-slate-500 truncate">
        {customUnit || item.category}
      </div>
    );
  };

  const activeSortCriterion =
    MOBILE_SORT_CRITERIA.find((c) => c.key === sort.key) ?? MOBILE_SORT_CRITERIA[0];

  const activeStoreIndex = Math.max(0, STORE_SEGMENTS.indexOf(bestStoreFilter));
  const displaySliderPos = dragSliderPos !== null ? dragSliderPos : activeStoreIndex;
  const highlightedSliderIdx = Math.min(3, Math.max(0, Math.round(displaySliderPos)));

  function getSliderPillClass(idx: number): string {
    if (idx === 1) {
      return 'bg-amber-500 dark:bg-amber-500 shadow-[0_4px_14px_-2px_rgba(245,158,11,0.55)]';
    }
    if (idx === 2) {
      return 'bg-sky-600 dark:bg-sky-500 shadow-[0_4px_14px_-2px_rgba(14,165,233,0.55)]';
    }
    if (idx === 3) {
      return 'bg-rose-600 dark:bg-rose-500 shadow-[0_4px_14px_-2px_rgba(244,63,94,0.55)]';
    }
    return 'bg-emerald-600 dark:bg-emerald-500 shadow-[0_4px_14px_-2px_rgba(16,185,129,0.55)]';
  }

  function computeStoreFraction(clientX: number): { frac: number; idx: number } {
    const rect = storeTrackRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) {
      return { frac: activeStoreIndex, idx: activeStoreIndex };
    }
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const frac = Math.max(0, Math.min(3, rel * 4 - 0.5));
    const idx = Math.max(0, Math.min(3, Math.floor(rel * 4)));
    return { frac, idx };
  }

  function pulseStoreDetent() {
    setStoreDetentPulse(true);
    if (storeDetentTimerRef.current !== null) {
      window.clearTimeout(storeDetentTimerRef.current);
    }
    storeDetentTimerRef.current = window.setTimeout(() => {
      setStoreDetentPulse(false);
      storeDetentTimerRef.current = null;
    }, 110);
  }

  function handleStorePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if synthetic
    }
    storeDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      moved: false,
      lastIdx: activeStoreIndex,
    };
  }

  function handleStorePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const drag = storeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = Math.abs(e.clientX - drag.startX);
    if (!drag.moved && dx < 6) return;

    if (!drag.moved) {
      drag.moved = true;
      setIsSlidingStore(true);
    }

    const { frac, idx } = computeStoreFraction(e.clientX);
    setDragSliderPos(frac);
    if (idx !== drag.lastIdx) {
      drag.lastIdx = idx;
      triggerHaptic('selection');
      pulseStoreDetent();
      onSelectSupermarket(STORE_SEGMENTS[idx], true);
    }
  }

  function finishStorePointer(e: React.PointerEvent<HTMLDivElement>, cancelled: boolean) {
    const drag = storeDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (!cancelled && drag.moved) {
      storePointerHandledAtRef.current = Date.now();
      const { idx } = computeStoreFraction(e.clientX);
      if (idx !== drag.lastIdx) {
        triggerHaptic('selection');
        pulseStoreDetent();
        onSelectSupermarket(STORE_SEGMENTS[idx], true);
      }
    }

    storeDragRef.current = null;
    setIsSlidingStore(false);
    setDragSliderPos(null);
  }

  const searchBarPortalNode = (
    <div
      ref={searchPortalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end ${
        searchOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-[70] pointer-events-none'
      }`}
      style={!searchOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {searchOpen && (
        <div
          onClick={closeMobileSearch}
          onTouchMove={(e) => e.preventDefault()}
          className="flex-1 min-h-[max(4rem,calc(env(safe-area-inset-top)+1.5rem))] bg-slate-950/50 touch-none animate-sheet-backdrop-in"
          aria-hidden="true"
        />
      )}

      {!searchOpen && undoBanner && onUndoLastRemoval && (
        <div className="pointer-events-auto max-w-lg mx-auto w-[calc(100%-1.5rem)] mb-2 rounded-2xl bg-slate-900/95 dark:bg-slate-800/95 text-white border border-slate-700/80 shadow-xl px-3 py-2 flex items-center justify-between gap-2 animate-undo-toast-in">
          <div className="flex items-center gap-2 min-w-0">
            <History className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="text-xs font-medium truncate">
              {undoBanner.label} tolto dalla lista
            </span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('success');
                onUndoLastRemoval();
              }}
              className="min-h-[34px] px-2.5 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Annulla</span>
            </button>
            {onDismissUndoBanner && (
              <button
                type="button"
                onClick={onDismissUndoBanner}
                aria-label="Chiudi avviso annulla"
                className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={`pointer-events-auto touch-manipulation ${
          searchOpen
            ? `max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.24)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.75)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'px-3 pt-2 pb-[max(0.625rem,env(safe-area-inset-bottom))] bg-slate-50/[0.98] dark:bg-slate-950/[0.98] border-t border-slate-200/80 dark:border-slate-800/80 shadow-[0_-8px_28px_-10px_rgba(15,23,42,0.14)] dark:shadow-[0_-10px_32px_-10px_rgba(0,0,0,0.8)]'
        }`}
        style={{
          transform: searchOpen && dragOffsetY > 0 ? `translate3d(0, ${dragOffsetY}px, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
      >
        {/* Floating Smart Search Sheet Above Input when Open */}
        {searchOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Graphic Swipe-Down Handle & Instruction */}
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
                  onClick={closeMobileSearch}
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg shrink-0"
                >
                  Chiudi
                </button>
              </div>
            </div>

            {/* Pinned Live "In lista" Strip when Typing so User Always Sees What's in the List */}
            {smartSearch.hasQuery && (
              <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800/80 bg-emerald-50/60 dark:bg-emerald-950/25 shrink-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300 tabular-nums">
                    In lista da comprare ({liveToBuyItems.length})
                  </span>
                  {liveToBuyItems.some((entry) => entry.addedAt > 0) && (
                    <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                      Appena aggiunti per primi
                    </span>
                  )}
                </div>
                {liveToBuyItems.length === 0 ? (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Lista vuota: tocca un risultato sotto per aggiungerlo.
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
                    {liveToBuyItems.map((entry) => {
                      const isJustAdded = entry.addedAt > 0;
                      return (
                        <span
                          key={entry.key}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 border ${
                            isJustAdded
                              ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-400 dark:text-slate-950 dark:border-emerald-400 animate-haptic-pop'
                              : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border-emerald-200 dark:border-emerald-500/35'
                          }`}
                        >
                          <Check className="w-3 h-3 shrink-0" />
                          <span>{entry.name}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Scrollable Smart Matches OR Live "Da comprare" List */}
            <div
              ref={resultsScrollRef}
              onTouchStart={(e) => handleSwipeStart(e, true)}
              onTouchMove={(e) => handleSwipeMove(e, true)}
              onTouchEnd={handleSwipeEnd}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-2 space-y-1.5"
            >
              {smartSearch.hasQuery ? (
                <>
                  {/* Quick Items matching query */}
                  {smartSearch.quickMatches.map(({ item }) => {
                    const searchKey = `search-quick-${item.id}`;
                    return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseDown={preventSearchBlurOnPointer}
                      {...makeLongPressHandlers(searchKey, () => {
                        closeMobileSearch();
                        onOpenNewFormWithPrefill(item.name, item.id);
                      })}
                      onClick={() => {
                        if (consumeLongPressSuppressClick()) return;
                        triggerHaptic('light');
                        clearItemJustAdded(`name-${normalizeGroceryText(item.name)}`);
                        onRemoveQuickItem(item.id);
                        showSheetNotice(`${item.name} tolto dalla lista`);
                        keepSearchKeyboardFocus();
                      }}
                      className={`relative overflow-hidden w-full min-h-[48px] px-3 py-2 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-300/75 dark:border-emerald-500/40 flex items-center justify-between gap-2 text-left active:scale-[0.98] transition-transform select-none [-webkit-touch-callout:none] ${getHapticCardClass(searchKey)}`}
                    >
                      {renderHoldProgressBar(searchKey)}
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <GroceryProductArt name={item.name} category={item.category} className="w-7 h-7" />
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 truncate">
                            {item.nonFood ? `${item.buyPlace || 'Dove capita'} · ` : ''}
                            {item.category} · lista temporanea (tieni premuto per catalogo)
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                        In lista
                      </span>
                    </button>
                    );
                  })}

                  {/* Catalog Matches */}
                  {smartSearch.catalogMatches.map(({ product, meta }) => {
                    const best = getBestSupermarkets(product);
                    const searchKey = `search-cat-${product.id}`;
                    const bestText =
                      best.bestIds.length > 0 && best.minPrice !== null
                        ? `${best.bestIds.map((id) => storeMeta[id].label).join('/')} ${formatPriceEur(best.minPrice)}`
                        : product.nonFood
                          ? product.buyPlace || 'Dove capita'
                          : null;
                    return (
                      <div
                        key={product.id}
                        className={`relative overflow-hidden min-h-[50px] px-3 py-2 rounded-2xl flex items-center gap-2 transition-all ${
                          product.inShoppingList
                            ? 'border bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300/80 dark:border-emerald-500/40'
                            : 'border-[1.5px] border-dashed bg-slate-50/80 dark:bg-slate-900/45 border-slate-300 dark:border-slate-700'
                        } ${getHapticCardClass(searchKey)}`}
                      >
                        {renderHoldProgressBar(searchKey)}
                        <button
                          type="button"
                          disabled={readOnly}
                          onMouseDown={preventSearchBlurOnPointer}
                          {...makeLongPressHandlers(searchKey, () => {
                            closeMobileSearch();
                            onOpenEditForm(product);
                          })}
                          onClick={() => {
                            if (consumeLongPressSuppressClick()) return;
                            triggerHaptic('light');
                            if (product.inShoppingList) {
                              clearItemJustAdded(`cat-${product.id}`);
                              onToggleShoppingList(product);
                              showSheetNotice(`${product.name} tolto dalla lista`);
                            } else {
                              markItemJustAdded(`cat-${product.id}`);
                              onEnsureInShoppingList(product);
                              showSheetNotice(`${product.name} aggiunto alla lista`);
                              setMobileQuery('');
                              if (resultsScrollRef.current) {
                                resultsScrollRef.current.scrollTop = 0;
                              }
                            }
                            keepSearchKeyboardFocus();
                          }}
                          className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left active:scale-[0.98] select-none [-webkit-touch-callout:none]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <GroceryProductArt
                              name={product.name}
                              category={product.category}
                              notes={product.notes}
                              className="w-7 h-7"
                              muted={!product.inShoppingList}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate flex items-center gap-1.5">
                                <span className="truncate">{product.name}</span>
                                {meta.matchKind === 'smart' && (
                                  <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                                {[product.category, bestText].filter(Boolean).join(' · ')}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              product.inShoppingList
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {product.inShoppingList ? 'In lista' : 'Aggiungi'}
                          </span>
                        </button>
                        {product.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => onPreviewPhoto(product)}
                            aria-label={`Vedi foto grande di ${product.name}`}
                            className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0 active:scale-95"
                          >
                            <img
                              src={product.photoDataUrl}
                              alt=""
                              draggable={false}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {/* Smart dictionary suggestions for items not yet in catalog */}
                  {smartSearch.suggestions.length > 0 && (
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1 pt-0.5">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>Suggerimenti intelligenti</span>
                      </div>
                      {smartSearch.suggestions.map((sug) => {
                        const sugKey = `search-sug-${sug.name}`;
                        return (
                          <div
                            key={sug.name}
                            className={`relative overflow-hidden min-h-[50px] px-3 py-2 rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900/75 flex items-center gap-2 transition-all ${getHapticCardClass(sugKey)}`}
                          >
                            {renderHoldProgressBar(sugKey)}
                            <button
                              type="button"
                              disabled={readOnly}
                              onMouseDown={preventSearchBlurOnPointer}
                              {...makeLongPressHandlers(sugKey, () => {
                                closeMobileSearch();
                                setMobileQuery('');
                                onOpenNewFormWithPrefill(sug.name);
                              })}
                              onClick={() => {
                                if (consumeLongPressSuppressClick()) return;
                                const added = onAddQuickItem(sug.name);
                                if (added) {
                                  markItemJustAdded(`name-${normalizeGroceryText(sug.name)}`);
                                  triggerHaptic('success');
                                  showSheetNotice(`${sug.name} aggiunto alla lista temporanea`);
                                  setMobileQuery('');
                                  if (resultsScrollRef.current) {
                                    resultsScrollRef.current.scrollTop = 0;
                                  }
                                }
                                keepSearchKeyboardFocus();
                              }}
                              className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left active:scale-[0.98] select-none [-webkit-touch-callout:none]"
                            >
                              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                <GroceryProductArt
                                  name={sug.name}
                                  category={sug.category}
                                  className="w-7 h-7"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                    {sug.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    {sug.nonFood ? `${sug.buyPlace || 'Dove capita'} · ` : ''}
                                    {sug.category} · lista temporanea (tieni premuto per catalogo)
                                  </div>
                                </div>
                              </div>
                              <span className="text-xs font-semibold shrink-0 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                                <Plus className="w-3.5 h-3.5" />
                                <span>Aggiungi</span>
                              </span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Add as brand new item; tap for quick add, long-press to customize with prices/photo */}
                  {!readOnly &&
                    !smartSearch.exactCatalogMatch &&
                    !smartSearch.exactQuickMatch &&
                    !smartSearch.suggestions.some(
                      (s) =>
                        normalizeGroceryText(s.name) === normalizeGroceryText(mobileQuery)
                    ) && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onMouseDown={preventSearchBlurOnPointer}
                          {...makeLongPressHandlers('search-new-item', () => {
                            const formatted = formatGroceryProductName(mobileQuery);
                            if (!formatted) return;
                            closeMobileSearch();
                            setMobileQuery('');
                            onOpenNewFormWithPrefill(formatted);
                          })}
                          onClick={() => {
                            if (consumeLongPressSuppressClick()) return;
                            const formatted = formatGroceryProductName(mobileQuery);
                            if (!formatted) return;
                            const added = onAddQuickItem(formatted);
                            if (added) {
                              markItemJustAdded(`name-${normalizeGroceryText(formatted)}`);
                              triggerHaptic('success');
                              showSheetNotice(`${formatted} aggiunto alla lista temporanea`);
                              setMobileQuery('');
                              if (resultsScrollRef.current) {
                                resultsScrollRef.current.scrollTop = 0;
                              }
                            }
                            keepSearchKeyboardFocus();
                          }}
                          className={`relative overflow-hidden w-full min-h-[52px] px-3.5 py-2 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:text-slate-950 text-left flex items-center justify-between gap-2 active:scale-[0.98] transition-transform select-none [-webkit-touch-callout:none] ${getHapticCardClass('search-new-item')}`}
                        >
                          {renderHoldProgressBar('search-new-item')}
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">
                              + Aggiungi &quot;{formatGroceryProductName(mobileQuery)}&quot; nella lista temporanea
                            </div>
                            <div className="text-[11px] opacity-85 truncate">
                              {smartSearch.guessedNonFood.nonFood
                                ? `${smartSearch.guessedNonFood.defaultPlace} · ${smartSearch.guessedCategory}`
                                : smartSearch.guessedCategory}{' '}
                              · tieni premuto per salvarlo nel catalogo
                            </div>
                          </div>
                          <Plus className="w-4 h-4 shrink-0" />
                        </button>
                      </div>
                    )}

                  {smartSearch.catalogMatches.length === 0 &&
                    smartSearch.quickMatches.length === 0 &&
                    smartSearch.suggestions.length === 0 && (
                      <div className="text-center text-xs text-slate-500 dark:text-slate-400 py-2">
                        Nessun prodotto trovato nel catalogo per &quot;{mobileQuery.trim()}&quot;.
                      </div>
                    )}
                </>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 tabular-nums">
                      Da comprare ({liveToBuyItems.length})
                    </span>
                    {liveToBuyItems.length > 0 && (
                      <span className="text-[10.5px] text-slate-400 dark:text-slate-500">
                        Tocca per togliere · tieni premuto per modificare
                      </span>
                    )}
                  </div>

                  {liveToBuyItems.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-5 text-center text-xs text-slate-500 dark:text-slate-400">
                      Lista da comprare ancora vuota. Scrivi qui sotto o scegli dai più comprati in basso.
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-1.5">
                      {liveToBuyItems.map((entry) => {
                        const isJustAdded = entry.addedAt > 0;
                        if (entry.kind === 'quick') {
                          const qItem = entry.item;
                          const liveKey = `live-quick-${qItem.id}`;
                          return (
                            <button
                              key={entry.key}
                              type="button"
                              disabled={readOnly}
                              onMouseDown={preventSearchBlurOnPointer}
                              {...makeLongPressHandlers(liveKey, () => {
                                closeMobileSearch();
                                onOpenNewFormWithPrefill(qItem.name, qItem.id);
                              })}
                              onClick={() => {
                                if (consumeLongPressSuppressClick()) return;
                                triggerHaptic('light');
                                clearItemJustAdded(`name-${normalizeGroceryText(qItem.name)}`);
                                onRemoveQuickItem(qItem.id);
                                showSheetNotice(`${qItem.name} tolto dalla lista`);
                                keepSearchKeyboardFocus();
                              }}
                              className={`relative overflow-hidden min-h-[48px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 active:scale-[0.97] transition-all touch-manipulation select-none [-webkit-touch-callout:none] ${
                                isJustAdded
                                  ? 'border-emerald-500 bg-emerald-100/90 dark:bg-emerald-950/65 ring-2 ring-emerald-400/60 animate-haptic-pop'
                                  : 'border-emerald-300/80 dark:border-emerald-500/40 bg-emerald-50/85 dark:bg-emerald-950/35'
                              } ${getHapticCardClass(liveKey)}`}
                            >
                              {renderHoldProgressBar(liveKey)}
                              <GroceryProductArt
                                name={qItem.name}
                                category={qItem.category}
                                className="w-7 h-7"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                  {qItem.name}
                                </div>
                                <div className="text-[10px] truncate font-medium text-emerald-700 dark:text-emerald-300">
                                  {isJustAdded
                                    ? 'Appena aggiunto ✓'
                                    : qItem.nonFood
                                      ? `${qItem.buyPlace || 'Dove capita'} · temp.`
                                      : 'Lista temporanea'}
                                </div>
                              </div>
                            </button>
                          );
                        }

                        const item = entry.product;
                        const liveKey = `live-cat-${item.id}`;
                        const best = getBestSupermarkets(item);
                        const metaText = isJustAdded
                          ? 'Appena aggiunto ✓'
                          : best.bestIds.length > 0 && best.minPrice !== null
                            ? `${best.bestIds.map((id) => storeMeta[id].label).join('/')} ${formatPriceEur(best.minPrice)}`
                            : item.nonFood
                              ? item.buyPlace || 'Dove capita'
                              : item.category;
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            disabled={readOnly}
                            onMouseDown={preventSearchBlurOnPointer}
                            {...makeLongPressHandlers(liveKey, () => {
                              closeMobileSearch();
                              onOpenEditForm(item);
                            })}
                            onClick={() => {
                              if (consumeLongPressSuppressClick()) return;
                              triggerHaptic('light');
                              clearItemJustAdded(`cat-${item.id}`);
                              onToggleShoppingList(item);
                              showSheetNotice(`${item.name} tolto dalla lista`);
                              keepSearchKeyboardFocus();
                            }}
                            className={`relative overflow-hidden min-h-[48px] px-2.5 py-2 rounded-xl border text-left flex items-center gap-2 active:scale-[0.97] transition-all touch-manipulation select-none [-webkit-touch-callout:none] ${
                              isJustAdded
                                ? 'border-emerald-500 bg-emerald-100/90 dark:bg-emerald-950/65 ring-2 ring-emerald-400/60 animate-haptic-pop'
                                : 'border-emerald-300/80 dark:border-emerald-500/40 bg-emerald-50/85 dark:bg-emerald-950/35'
                            } ${getHapticCardClass(liveKey)}`}
                          >
                            {renderHoldProgressBar(liveKey)}
                            <GroceryProductArt
                              name={item.name}
                              category={item.category}
                              notes={item.notes}
                              className="w-7 h-7"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                                {item.name}
                              </div>
                              <div
                                className={`text-[10px] truncate font-mono tabular-nums ${
                                  isJustAdded
                                    ? 'text-emerald-700 dark:text-emerald-300 font-bold font-sans'
                                    : 'text-emerald-800/80 dark:text-emerald-200/80'
                                }`}
                              >
                                {metaText}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Compact Horizontal "Più comprati" Shelf Above Input Bar (Never Covers Da Comprare) */}
            {!smartSearch.hasQuery && smartSearch.offListQuickPick.length > 0 && (
              <div className="shrink-0 border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/90 dark:bg-slate-950/75 px-3 py-1.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Non in lista · aggiungi al volo ({smartSearch.offListQuickPick.length})
                  </span>
                  <button
                    type="button"
                    onMouseDown={preventSearchBlurOnPointer}
                    onClick={() => {
                      setQuickPickCollapsed((prev) => !prev);
                      keepSearchKeyboardFocus();
                    }}
                    className="px-2 py-0.5 rounded-lg text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                  >
                    {quickPickCollapsed ? 'Mostra' : 'Nascondi'}
                  </button>
                </div>

                {!quickPickCollapsed && (
                  <div className="flex items-stretch gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden pb-0.5">
                    {smartSearch.offListQuickPick.slice(0, 40).map((item) => {
                      const best = getBestSupermarkets(item);
                      const searchPickKey = `search-pick-${item.id}`;
                      const isAddedNow = item.inShoppingList;
                      const bestText =
                        best.bestIds.length > 0 && best.minPrice !== null
                          ? `${best.bestIds.map((id) => storeMeta[id].label).join('/')} ${formatPriceEur(best.minPrice)}`
                          : item.nonFood
                            ? item.buyPlace || 'Dove capita'
                            : item.category;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          disabled={readOnly}
                          onMouseDown={preventSearchBlurOnPointer}
                          {...makeLongPressHandlers(searchPickKey, () => {
                            closeMobileSearch();
                            onOpenEditForm(item);
                          })}
                          onClick={() => {
                            if (consumeLongPressSuppressClick()) return;
                            triggerHaptic('light');
                            if (isAddedNow) {
                              clearItemJustAdded(`cat-${item.id}`);
                              onToggleShoppingList(item);
                              showSheetNotice(`${item.name} tolto dalla lista`);
                            } else {
                              markItemJustAdded(`cat-${item.id}`);
                              onEnsureInShoppingList(item);
                              showSheetNotice(`${item.name} aggiunto alla lista`);
                              if (resultsScrollRef.current) {
                                resultsScrollRef.current.scrollTop = 0;
                              }
                            }
                            keepSearchKeyboardFocus();
                          }}
                          className={`relative overflow-hidden min-w-[132px] max-w-[164px] shrink-0 px-2.5 py-1.5 rounded-xl text-left flex items-center gap-2 active:scale-[0.97] transition-transform touch-manipulation select-none [-webkit-touch-callout:none] ${
                            isAddedNow
                              ? 'border border-emerald-400/80 dark:border-emerald-500/45 bg-emerald-50/90 dark:bg-emerald-950/35'
                              : 'border-[1.5px] border-dashed border-slate-300 dark:border-slate-700 bg-white/85 dark:bg-slate-900/50'
                          } ${getHapticCardClass(searchPickKey)}`}
                        >
                          {renderHoldProgressBar(searchPickKey)}
                          <GroceryProductArt
                            name={item.name}
                            category={item.category}
                            notes={item.notes}
                            className="w-6 h-6"
                            muted={!isAddedNow}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {item.name}
                            </div>
                            <div
                              className={`text-[10px] truncate font-mono tabular-nums ${
                                isAddedNow
                                  ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {isAddedNow ? 'In lista ✓' : bestText}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Always-Mounted Search Input Bar (Bottom of Screen when idle, Docked above Keyboard when open) */}
        <form
          ref={idleSearchFormRef}
          onSubmit={handleMobileSearchSubmit}
          onClick={activateSearchFromClick}
          onTouchStart={(e) => {
            if (searchOpen) handleSwipeStart(e, false);
          }}
          onTouchMove={(e) => {
            if (searchOpen) handleSwipeMove(e, false);
          }}
          onTouchEnd={() => {
            if (searchOpen) handleSwipeEnd();
          }}
          className={`relative z-10 ${
            searchOpen
              ? 'px-3 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900'
              : 'max-w-lg mx-auto rounded-2xl bg-white dark:bg-slate-800/95 border-2 border-emerald-500/45 dark:border-emerald-400/50 shadow-[0_4px_16px_-4px_rgba(16,185,129,0.22)] dark:shadow-[0_6px_18px_-6px_rgba(0,0,0,0.7)] ring-1 ring-slate-900/5 dark:ring-white/10 px-2.5 py-0.5 cursor-text touch-manipulation active:scale-[0.99] transition-transform'
          }`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`shrink-0 inline-flex items-center justify-center rounded-xl transition-colors ${
                searchOpen
                  ? 'w-7 h-7 text-emerald-600 dark:text-emerald-400'
                  : 'w-8 h-8 bg-emerald-500/15 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300'
              }`}
              aria-hidden="true"
            >
              <Search className="w-4 h-4" />
            </span>
            <input
              ref={searchInputRef}
              type="text"
              enterKeyHint="done"
              maxLength={80}
              value={mobileQuery}
              onFocus={() => setSearchOpen(true)}
              onChange={(e) => {
                if (!searchOpen) setSearchOpen(true);
                setMobileQuery(e.target.value);
              }}
              placeholder="Cerca o aggiungi prodotto..."
              className="flex-1 min-w-0 min-h-[40px] bg-transparent text-base text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-300 font-medium focus:outline-none"
            />
            {mobileQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onMouseDown={preventSearchBlurOnPointer}
                onClick={(e) => {
                  e.stopPropagation();
                  setMobileQuery('');
                  if (resultsScrollRef.current) {
                    resultsScrollRef.current.scrollTop = 0;
                  }
                  searchInputRef.current?.focus({ preventScroll: true });
                }}
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </form>

        {/* Fixed Swipeable Supermarket Filter Bar Directly Below Search Bar */}
        {!searchOpen && (
          <div
            ref={storeTrackRef}
            onPointerDown={handleStorePointerDown}
            onPointerMove={handleStorePointerMove}
            onPointerUp={(e) => finishStorePointer(e, false)}
            onPointerCancel={(e) => finishStorePointer(e, true)}
            role="group"
            aria-label="Seleziona supermercato toccando o scorrendo il dito"
            className="max-w-lg mx-auto mt-1.5 relative grid grid-cols-4 p-1 rounded-2xl bg-slate-200/80 dark:bg-slate-800/90 border border-slate-300/70 dark:border-slate-700/80 touch-none select-none overflow-hidden"
          >
            {/* Animated Sliding Selection Pill */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-1 left-1 right-1"
            >
              <div
                style={{
                  width: '25%',
                  transform: `translate3d(${displaySliderPos * 100}%, 0, 0) scale(${
                    storeDetentPulse ? 1.07 : isSlidingStore ? 1.03 : 1
                  })`,
                }}
                className={`h-full rounded-xl ${getSliderPillClass(highlightedSliderIdx)} ${
                  isSlidingStore
                    ? 'transition-[transform,background-color] duration-100 ease-out'
                    : 'transition-all duration-200 ease-out'
                }`}
              />
            </div>

            {STORE_SEGMENTS.map((segId, idx) => {
              const isActive = highlightedSliderIdx === idx;
              const isPressed = bestStoreFilter === segId;
              const label = segId === 'all' ? 'Tutti' : storeMeta[segId].label;
              const inactiveColor =
                segId === 'all'
                  ? 'text-slate-700 dark:text-slate-200'
                  : storeMeta[segId].colorClass;
              return (
                <button
                  key={segId}
                  type="button"
                  aria-pressed={isPressed}
                  onClick={() => {
                    if (Date.now() - storePointerHandledAtRef.current < 350) return;
                    triggerHaptic('selection');
                    pulseStoreDetent();
                    onSelectSupermarket(segId, true);
                  }}
                  className={`relative z-10 min-h-[38px] rounded-xl px-1.5 text-xs font-bold uppercase tracking-wide whitespace-nowrap inline-flex items-center justify-center gap-1 transition-all duration-150 ${
                    isActive ? 'text-white scale-[1.03]' : `${inactiveColor} opacity-85`
                  }`}
                >
                  {segId === 'all' && <Award className="w-3.5 h-3.5 shrink-0" />}
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  const pickerPortalNode = activePicker ? (
    <SwipeableSheet
      onDismiss={() => setActivePicker(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[75] bg-slate-950/45 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[75vh] flex flex-col animate-sheet-slide-up"
      ariaLabel={activePicker === 'category' ? 'Filtra per categoria' : 'Ordina prodotti'}
    >
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2 shrink-0" />
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {activePicker === 'category' ? 'Filtra per categoria' : 'Ordina prodotti'}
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
                Filtra per prezzi
              </div>

              {(
                [
                  {
                    id: 'all' as const,
                    label: 'Tutti i prezzi',
                    count: totalCatalogCount,
                  },
                  {
                    id: 'no_prices' as const,
                    label: 'Senza alcun prezzo',
                    count: noPricesCount,
                  },
                  {
                    id: 'missing_any' as const,
                    label:
                      bestStoreFilter !== 'all'
                        ? `Senza prezzo ${storeMeta[bestStoreFilter].label}`
                        : 'Prezzi incompleti',
                    count: missingAnyPricesCount,
                  },
                  {
                    id: 'non_food' as const,
                    label: 'Non alimentari / Dove capita',
                    count: nonFoodCount,
                  },
                ]
              ).map((opt) => {
                const active = priceFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onChangePriceFilter(opt.id);
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                      active
                        ? opt.id === 'all'
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-500/40'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    <span className="inline-flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                        {opt.count}
                      </span>
                      {active && (
                        <Check
                          className={`w-4 h-4 shrink-0 ${
                            opt.id === 'all'
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        />
                      )}
                    </span>
                  </button>
                );
              })}

              <div className="pt-2 pb-0.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Mostra solo una categoria
              </div>

              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onChangeCategory('all');
                  setActivePicker(null);
                }}
                className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                }`}
              >
                <span>Tutte le categorie</span>
                {selectedCategory === 'all' && (
                  <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                )}
              </button>
              {categoriesPresent.map((c) => {
                const active = selectedCategory === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onChangeCategory(c);
                      setActivePicker(null);
                    }}
                    className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                      active
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="truncate">{c}</span>
                    {active && (
                      <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </>
          ) : (
            <div className="space-y-1.5">
              {MOBILE_SORT_CRITERIA.map((criterion) => {
                const active = sort.key === criterion.key;
                const effectiveDir = active ? sort.dir : criterion.defaultDir;
                const dirLabel =
                  effectiveDir === 'asc' ? criterion.ascLabel : criterion.descLabel;

                return (
                  <div
                    key={criterion.key}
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
                        onSetSort({ key: criterion.key, dir: effectiveDir });
                        setActivePicker(null);
                      }}
                      className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left"
                    >
                      <span className="truncate">{criterion.label}</span>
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
                        onSetSort({ key: criterion.key, dir: nextDir });
                      }}
                      aria-label={`Inverti ordine ${criterion.label}`}
                      className={`min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                        active
                          ? 'bg-white/90 dark:bg-slate-900/90 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35'
                          : 'text-slate-500 dark:text-slate-400 hover:bg-white/60 dark:hover:bg-slate-900/60'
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
          )}
        </div>
    </SwipeableSheet>
  ) : null;

  const renderCategoryGroupHeader = (category: string, count: number, highlighted: boolean) => {
    return (
      <div className="flex items-center gap-2 pt-1 pb-0.5 px-0.5">
        <span
          className={`text-[11px] font-bold uppercase tracking-wider whitespace-nowrap ${
            highlighted
              ? 'text-emerald-700 dark:text-emerald-300'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {category}
        </span>
        <span
          className={`inline-flex items-center justify-center rounded-md border px-1.5 py-[1px] text-[10px] font-bold tabular-nums leading-tight ${
            highlighted
              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-500/35'
              : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-slate-700'
          }`}
        >
          {count}
        </span>
        <span className="h-px flex-1 bg-slate-200/80 dark:bg-slate-800" aria-hidden="true" />
      </div>
    );
  };

  const renderGridProductCard = (item: GroceryProduct, isHighlighted: boolean) => {
    const cardKey = isHighlighted ? `grid-in-${item.id}` : `grid-out-${item.id}`;
    const best = getBestSupermarkets(item);
    const hasCornerTag = best.bestIds.length > 0 && best.minPrice !== null;
    const isMissingPriceFilter = priceFilter === 'no_prices' || priceFilter === 'missing_any';
    const directPriceEdit = isMissingPriceFilter && !readOnly;
    return (
      <div
        key={item.id}
        role="button"
        tabIndex={readOnly ? -1 : 0}
        {...makeLongPressHandlers(cardKey, () =>
          onOpenEditForm(item, isMissingPriceFilter ? { focusMissingPrice: true } : undefined)
        )}
        onClick={() => {
          if (consumeLongPressSuppressClick()) return;
          if (!readOnly) {
            triggerHaptic('light');
            if (directPriceEdit) {
              onOpenEditForm(item, { focusMissingPrice: true });
            } else {
              onToggleShoppingList(item);
            }
          }
        }}
        onKeyDown={(e) => {
          if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            if (directPriceEdit) {
              onOpenEditForm(item, { focusMissingPrice: true });
            } else {
              onToggleShoppingList(item);
            }
          }
        }}
        className={`relative overflow-hidden ${
          isHighlighted ? 'min-h-[114px]' : 'min-h-[112px]'
        } rounded-2xl ${getCardStoreVisualClass(item, isHighlighted)} px-2 pt-5 pb-2 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-transform touch-manipulation select-none [-webkit-touch-callout:none] cursor-pointer ${getHapticCardClass(cardKey)}`}
      >
        {renderHoldProgressBar(cardKey)}
        {renderGridStoreCornerTag(item, isHighlighted)}
        {item.photoDataUrl && (
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onPreviewPhoto(item);
            }}
            aria-label={`Vedi foto grande di ${item.name}`}
            className={`absolute ${hasCornerTag ? 'top-[21px]' : 'top-1.5'} left-1 p-0.5 rounded-xl active:scale-95`}
          >
            <span className="block w-6 h-6 rounded-lg overflow-hidden border border-white/90 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs ring-1 ring-slate-900/10 dark:ring-white/15">
              <img
                src={item.photoDataUrl}
                alt=""
                draggable={false}
                className="w-full h-full object-cover"
              />
            </span>
          </button>
        )}

        {!readOnly && (
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpenEditForm(item);
            }}
            aria-label={`Modifica ${item.name}`}
            className={`absolute top-1 right-1 p-1.5 rounded-lg ${
              isHighlighted
                ? 'text-slate-500/80 hover:text-sky-600 dark:text-slate-300/80 dark:hover:text-sky-300'
                : 'text-slate-400/80 hover:text-sky-600 dark:text-slate-500 dark:hover:text-sky-300'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}

        <GroceryProductArt
          name={item.name}
          category={item.category}
          notes={item.notes}
          className="w-9 h-9"
          muted={!isHighlighted}
        />

        <div className="w-full mt-1 space-y-0.5">
          <div
            className={`text-[12.5px] leading-tight line-clamp-2 ${
              isHighlighted
                ? 'font-bold text-slate-900 dark:text-slate-50'
                : 'font-medium text-slate-600 dark:text-slate-300'
            }`}
          >
            {item.name}
          </div>
          {item.notes && (
            <div
              className={`text-[10px] leading-tight truncate px-0.5 ${
                isHighlighted
                  ? 'text-emerald-800/80 dark:text-emerald-200/80'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {item.notes}
            </div>
          )}
          {renderTileBestMeta(item, isHighlighted, 'grid')}
        </div>
      </div>
    );
  };

  const renderListProductRow = (item: GroceryProduct, isHighlighted: boolean) => {
    const rowKey = isHighlighted ? `list-in-${item.id}` : `list-out-${item.id}`;
    const isMissingPriceFilter = priceFilter === 'no_prices' || priceFilter === 'missing_any';
    const directPriceEdit = isMissingPriceFilter && !readOnly;
    return (
      <div
        key={item.id}
        className={`relative overflow-hidden ${
          isHighlighted ? 'min-h-[56px]' : 'min-h-[54px]'
        } rounded-2xl ${getCardStoreVisualClass(item, isHighlighted)} px-3 py-2 flex items-center gap-2 transition-all ${getHapticCardClass(rowKey)}`}
      >
        {renderHoldProgressBar(rowKey)}
        {item.photoDataUrl ? (
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => onPreviewPhoto(item)}
            aria-label={`Vedi foto grande di ${item.name}`}
            className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0 active:scale-95 shadow-xs"
          >
            <img
              src={item.photoDataUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover"
            />
          </button>
        ) : (
          <span className="shrink-0 pointer-events-none">
            <GroceryProductArt
              name={item.name}
              category={item.category}
              notes={item.notes}
              className="w-8 h-8"
              muted={!isHighlighted}
            />
          </span>
        )}
        <button
          type="button"
          disabled={readOnly}
          {...makeLongPressHandlers(rowKey, () =>
            onOpenEditForm(item, isMissingPriceFilter ? { focusMissingPrice: true } : undefined)
          )}
          onClick={() => {
            if (consumeLongPressSuppressClick()) return;
            triggerHaptic('light');
            if (directPriceEdit) {
              onOpenEditForm(item, { focusMissingPrice: true });
            } else {
              onToggleShoppingList(item);
            }
          }}
          className="flex-1 min-w-0 min-h-[40px] flex items-center justify-between gap-2 text-left active:scale-[0.99] touch-manipulation select-none [-webkit-touch-callout:none]"
        >
          <div className="min-w-0 flex-1">
            <div
              className={`text-sm truncate ${
                isHighlighted
                  ? 'font-bold text-slate-900 dark:text-slate-50'
                  : 'font-medium text-slate-600 dark:text-slate-300'
              }`}
            >
              {item.name}
            </div>
            <div
              className={`text-[11px] truncate ${
                isHighlighted
                  ? 'text-slate-600 dark:text-slate-300'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {[formatCustomUnit(item.unit), item.category, item.notes]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>

          <div className="flex items-center gap-1.5 text-right shrink-0">
            {renderTileBestMeta(item, isHighlighted, 'list')}
            {!isHighlighted && !readOnly && (
              <span
                aria-hidden="true"
                className="w-5 h-5 rounded-full border border-dashed border-slate-300 dark:border-slate-600 text-slate-400 dark:text-slate-500 inline-flex items-center justify-center"
              >
                <Plus className="w-3 h-3" />
              </span>
            )}
          </div>
        </button>

        {!readOnly && (
          <button
            type="button"
            onClick={() => onOpenEditForm(item)}
            aria-label={`Modifica ${item.name}`}
            className={`min-w-[40px] min-h-[44px] -mr-1.5 inline-flex items-center justify-center rounded-xl shrink-0 ${
              isHighlighted
                ? 'text-slate-500 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-300'
                : 'text-slate-400 dark:text-slate-500 hover:text-sky-600 dark:hover:text-sky-300'
            }`}
          >
            <Pencil className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="md:hidden space-y-3 pb-[calc(9.5rem+env(safe-area-inset-bottom))]">
      {/* Compact Mobile Header (2-row layout prevents button/subtitle collision) */}
      <div className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Spesa
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenSyncModal && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenSyncModal();
                }}
                aria-label="Sync e notifiche spesa"
                title="Sync e notifiche spesa"
                className={`relative min-w-[42px] min-h-[42px] inline-flex items-center justify-center rounded-xl border transition-colors active:scale-[0.97] ${
                  pushSubscribedHere
                    ? 'border-emerald-200 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
                }`}
              >
                <BellRing className="w-4 h-4 shrink-0" />
                <span
                  className={`absolute top-1.5 right-1.5 w-2 h-2 rounded-full ${
                    pushSubscribedHere ? 'bg-emerald-500' : 'bg-amber-400'
                  }`}
                />
              </button>
            )}

            <div
              className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shrink-0"
              role="group"
              aria-label="Formato visualizzazione"
            >
              <button
                type="button"
                onClick={() => changeLayoutMode('grid')}
                aria-pressed={layoutMode === 'grid'}
                aria-label="Vista griglia"
                title="Vista griglia"
                className={`min-w-[38px] min-h-[38px] inline-flex items-center justify-center gap-1 px-2 rounded-[10px] text-xs font-semibold whitespace-nowrap transition-colors ${
                  layoutMode === 'grid'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <LayoutGrid className="w-4 h-4 shrink-0" />
                <span className="hidden min-[430px]:inline">Griglia</span>
              </button>
              <button
                type="button"
                onClick={() => changeLayoutMode('list')}
                aria-pressed={layoutMode === 'list'}
                aria-label="Vista elenco"
                title="Vista elenco"
                className={`min-w-[38px] min-h-[38px] inline-flex items-center justify-center gap-1 px-2 rounded-[10px] text-xs font-semibold whitespace-nowrap transition-colors ${
                  layoutMode === 'list'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <List className="w-4 h-4 shrink-0" />
                <span className="hidden min-[430px]:inline">Elenco</span>
              </button>
            </div>

            {totalShoppingListCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('success');
                  void onCopyShoppingList();
                }}
                aria-label="Copia lista spesa"
                className="min-w-[42px] min-h-[42px] inline-flex items-center justify-center gap-1 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-[0.97]"
              >
                {copiedList ? (
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Copy className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                )}
                <span className="sr-only sm:not-sr-only">{copiedList ? 'Copiata' : 'Copia'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center flex-wrap gap-x-1.5 gap-y-1 tabular-nums">
          <span className="font-semibold text-emerald-700 dark:text-emerald-300">
            {totalShoppingListCount} da prendere
          </span>
          <span aria-hidden="true">·</span>
          <span>{totalCatalogCount} in catalogo</span>
          <span aria-hidden="true">·</span>
          <span>{readOnly ? 'Solo lettura' : 'Sync live'}</span>
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Spesa"
        unlockedFeatures={[
          'Aggiungi o spunta articoli nella lista con sincronizzazione automatica tra dispositivi',
          'Salva prodotti nel catalogo prezzi e condividi la lista da comprare in tempo reale',
        ]}
      />

      {remoteAlert && (
        <div className="rounded-2xl border border-sky-200 dark:border-sky-500/35 bg-sky-50/90 dark:bg-sky-950/35 px-3 py-2 flex items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-100">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="font-medium truncate">{remoteAlert.text}</span>
          </div>
          {onDismissRemoteAlert && (
            <button
              type="button"
              onClick={onDismissRemoteAlert}
              aria-label="Chiudi notifica spesa"
              className="min-w-[30px] min-h-[30px] inline-flex items-center justify-center rounded-lg text-sky-700 dark:text-sky-300 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Clean Mobile Category (60%) & Sort Triggers (40%) */}
      <div className="grid grid-cols-5 items-stretch gap-1.5">
        <div
          className={`col-span-3 min-w-0 inline-flex items-stretch rounded-xl border overflow-hidden transition-colors ${
            selectedCategory !== 'all' || priceFilter !== 'all'
              ? priceFilter !== 'all'
                ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200'
                : 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/45 text-sky-800 dark:text-sky-200'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
          }`}
          role="group"
          aria-label="Filtro categoria"
        >
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActivePicker('category');
            }}
            aria-label="Categorie e filtri"
            className="flex-1 min-w-0 min-h-[44px] px-2.5 text-[12.5px] font-semibold inline-flex items-center gap-1.5 transition-colors active:bg-black/5 dark:active:bg-white/5"
          >
            <Tag className="w-3.5 h-3.5 shrink-0 opacity-75" />
            <span className="truncate">
              {selectedCategory === 'all'
                ? priceFilter === 'no_prices'
                  ? 'Senza prezzi'
                  : priceFilter === 'missing_any'
                    ? 'Prezzi incompleti'
                    : priceFilter === 'non_food'
                      ? 'Non alimentari'
                      : 'Categorie'
                : priceFilter === 'no_prices'
                  ? `${selectedCategory} · senza €`
                  : priceFilter === 'missing_any'
                    ? `${selectedCategory} · incompleti`
                    : priceFilter === 'non_food'
                      ? `${selectedCategory} · non alim.`
                      : selectedCategory}
            </span>
            <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 ml-auto" />
          </button>

          {(selectedCategory !== 'all' || priceFilter !== 'all') && (
            <>
              <span
                className={`w-px my-2 ${
                  priceFilter !== 'all'
                    ? 'bg-amber-200 dark:bg-amber-500/35'
                    : 'bg-sky-200 dark:bg-sky-500/35'
                }`}
                aria-hidden="true"
              />
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onChangeCategory('all');
                  onChangePriceFilter('all');
                }}
                aria-label="Rimuovi filtri categoria e prezzi"
                title="Rimuovi filtri categoria e prezzi"
                className={`min-w-[32px] min-h-[44px] inline-flex items-center justify-center active:scale-95 transition-all shrink-0 ${
                  priceFilter !== 'all'
                    ? 'text-amber-700 dark:text-amber-300 hover:bg-amber-100/70 dark:hover:bg-amber-500/20'
                    : 'text-sky-700 dark:text-sky-300 hover:bg-sky-100/70 dark:hover:bg-sky-500/20'
                }`}
              >
                <X className="w-3.5 h-3.5 shrink-0" />
              </button>
            </>
          )}
        </div>

        <SplitSortControl
          value={sort.key}
          direction={sort.dir}
          options={MOBILE_SORT_CRITERIA}
          onOpenOptions={() => setActivePicker('sort')}
          onChangeKey={(key, defaultDir) => onSetSort({ key, dir: defaultDir })}
          onToggleDirection={() =>
            onSetSort({
              key: sort.key,
              dir: sort.dir === 'asc' ? 'desc' : 'asc',
            })
          }
          ariaLabel="Scegli criterio ordinamento"
          className="col-span-2 w-full"
        />
      </div>

      {/* Escape hatch only if desktop "onlyShoppingList" mode was left enabled */}
      {onlyShoppingList && (
        <div className="flex items-center justify-end px-0.5 text-xs">
          <button
            type="button"
            onClick={onToggleOnlyShoppingList}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 font-semibold"
          >
            <X className="w-3.5 h-3.5" />
            <span>Mostra anche non da comprare</span>
          </button>
        </div>
      )}

      {/* ==================== REORDERABLE SECTIONS ==================== */}
      <div className="space-y-4">
        <section className="space-y-2">
          <div className="min-h-[36px] flex items-center justify-between gap-2 px-0.5">
            <h2 className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 truncate tabular-nums">
              Da comprare ({toBuyTotalCount})
            </h2>
            <button
              type="button"
              aria-pressed={isGroupedActive}
              aria-label={isGroupedActive ? 'Disattiva raggruppamento per categoria' : 'Raggruppa per categoria'}
              title={isGroupedActive ? 'Raggruppa per categoria (attivo)' : 'Raggruppa per categoria'}
              onClick={handleToggleGroupByCategory}
              className={`shrink-0 min-h-[36px] px-2.5 rounded-xl border text-[11.5px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap active:scale-[0.96] transition-all ${
                isGroupedActive
                  ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-400 text-white dark:text-slate-950 shadow-xs shadow-emerald-600/20'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" />
              <span>Raggruppa</span>
            </button>
          </div>

                {toBuyTotalCount === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 px-4 py-4 text-center text-xs text-slate-500 dark:text-slate-400">
                    Nessun articolo nella lista da comprare. Tocca un prodotto qui sotto o cerca in basso.
                  </div>
                ) : layoutMode === 'grid' ? (
                  <div className="space-y-3">
                    {visibleQuickItems.length > 0 && (
                      <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                        {visibleQuickItems.map((qItem) => {
                          const cardKey = `quick-grid-${qItem.id}`;
                          return (
                            <div
                              key={qItem.id}
                              role="button"
                              tabIndex={readOnly ? -1 : 0}
                              {...makeLongPressHandlers(cardKey, () => onOpenNewFormWithPrefill(qItem.name, qItem.id))}
                              onClick={() => {
                                if (consumeLongPressSuppressClick()) return;
                                if (!readOnly) {
                                  triggerHaptic('light');
                                  if (priceFilter === 'no_prices' || priceFilter === 'missing_any') {
                                    onOpenNewFormWithPrefill(qItem.name, qItem.id);
                                  } else {
                                    onRemoveQuickItem(qItem.id);
                                  }
                                }
                              }}
                              onKeyDown={(e) => {
                                if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
                                  e.preventDefault();
                                  if (priceFilter === 'no_prices' || priceFilter === 'missing_any') {
                                    onOpenNewFormWithPrefill(qItem.name, qItem.id);
                                  } else {
                                    onRemoveQuickItem(qItem.id);
                                  }
                                }
                              }}
                              className={`relative overflow-hidden min-h-[114px] rounded-2xl border border-emerald-400/80 dark:border-emerald-400/50 bg-emerald-500/12 dark:bg-emerald-500/20 px-2 pt-5 pb-2 flex flex-col items-center justify-between text-center transition-transform select-none [-webkit-touch-callout:none] ${
                                readOnly ? 'cursor-default' : 'active:scale-[0.96] cursor-pointer'
                              } ${getHapticCardClass(cardKey)}`}
                            >
                              {renderHoldProgressBar(cardKey)}
                              {!readOnly && (
                                <button
                                  type="button"
                                  data-no-longpress="true"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    triggerHaptic('light');
                                    onOpenNewFormWithPrefill(qItem.name, qItem.id);
                                  }}
                                  aria-label={`Salva ${qItem.name} nel catalogo`}
                                  title="Salva nel catalogo"
                                  className="absolute top-1 right-1 px-1.5 py-0.5 rounded-md text-[10px] font-semibold text-sky-700 dark:text-sky-300 bg-white/75 dark:bg-slate-900/70 border border-sky-200/70 dark:border-sky-500/30 hover:bg-white dark:hover:bg-slate-900"
                                >
                                  + Salva
                                </button>
                              )}

                              <GroceryProductArt name={qItem.name} category={qItem.category} className="w-9 h-9" />

                              <div className="w-full mt-1 space-y-0.5">
                                <div className="text-[12.5px] font-bold leading-tight text-slate-900 dark:text-slate-50 line-clamp-2">
                                  {qItem.name}
                                </div>
                                <div className="text-[10.5px] text-emerald-800/80 dark:text-emerald-200/80 truncate">
                                  {qItem.nonFood ? `${qItem.buyPlace || 'Dove capita'} · temp.` : 'Lista temporanea'}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {inListProducts.length > 0 &&
                      (shouldGroupInList ? (
                        <div className="space-y-3">
                          {groupedInListProducts.map(([cat, items]) => (
                            <div key={`in-grid-grp-${cat}`} className="space-y-1.5">
                              {renderCategoryGroupHeader(cat, items.length, true)}
                              <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                                {items.map((item) => renderGridProductCard(item, true))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                          {inListProducts.map((item) => renderGridProductCard(item, true))}
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {visibleQuickItems.length > 0 && (
                      <div className="space-y-1.5">
                        {visibleQuickItems.map((qItem) => {
                          const rowKey = `quick-list-${qItem.id}`;
                          return (
                            <div
                              key={qItem.id}
                              className={`relative overflow-hidden min-h-[56px] rounded-2xl border border-emerald-400/80 dark:border-emerald-400/50 bg-emerald-500/12 dark:bg-emerald-500/20 px-3 py-2 flex items-center gap-2 transition-transform ${getHapticCardClass(rowKey)}`}
                            >
                              {renderHoldProgressBar(rowKey)}
                              <button
                                type="button"
                                disabled={readOnly}
                                {...makeLongPressHandlers(rowKey, () => onOpenNewFormWithPrefill(qItem.name, qItem.id))}
                                onClick={() => {
                                  if (consumeLongPressSuppressClick()) return;
                                  if (!readOnly) {
                                    triggerHaptic('light');
                                    if (priceFilter === 'no_prices' || priceFilter === 'missing_any') {
                                      onOpenNewFormWithPrefill(qItem.name, qItem.id);
                                    } else {
                                      onRemoveQuickItem(qItem.id);
                                    }
                                  }
                                }}
                                className={`flex-1 min-w-0 min-h-[40px] flex items-center gap-2.5 text-left select-none [-webkit-touch-callout:none] ${
                                  readOnly ? 'cursor-default' : 'active:scale-[0.99]'
                                }`}
                              >
                                <GroceryProductArt name={qItem.name} category={qItem.category} className="w-8 h-8" />
                                <div className="min-w-0 flex-1">
                                  <div className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                                    {qItem.name}
                                  </div>
                                  <div className="text-[11px] text-emerald-800/80 dark:text-emerald-200/80 truncate">
                                    {qItem.nonFood
                                      ? `${qItem.buyPlace || 'Dove capita'} · ${qItem.category}`
                                      : `${qItem.category} · lista temporanea`}
                                  </div>
                                </div>
                              </button>
                              {!readOnly && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('light');
                                    onOpenNewFormWithPrefill(qItem.name, qItem.id);
                                  }}
                                  className="min-h-[36px] px-2.5 rounded-xl border border-sky-200/80 dark:border-sky-500/35 bg-white/80 dark:bg-slate-900/75 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:bg-white dark:hover:bg-slate-900 shrink-0 whitespace-nowrap"
                                >
                                  Salva nel catalogo
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {inListProducts.length > 0 &&
                      (shouldGroupInList ? (
                        <div className="space-y-2.5">
                          {groupedInListProducts.map(([cat, items]) => (
                            <div key={`in-list-grp-${cat}`} className="space-y-1.5">
                              {renderCategoryGroupHeader(cat, items.length, true)}
                              <div className="space-y-1.5">
                                {items.map((item) => renderListProductRow(item, true))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {inListProducts.map((item) => renderListProductRow(item, true))}
                        </div>
                      ))}
                  </div>
                )}
        </section>

        {!onlyShoppingList && (
          <section className="space-y-2">
            <div className="border-t border-dashed border-slate-300 dark:border-slate-700/80 mb-3" role="separator" />
            <div className="min-h-[34px] flex items-center justify-between gap-2 px-0.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate tabular-nums">
                Non da comprare ({notInListProducts.length})
              </h2>
              {notInListProducts.length > 0 && !readOnly && (
                <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 shrink-0">
                  Tocca per aggiungere
                </span>
              )}
            </div>

              {notInListProducts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                  <p>
                    {filteredProducts.length === 0 && hasActiveFilters
                      ? 'Nessun prodotto corrisponde ai filtri attivi.'
                      : 'Tutti i prodotti filtrati sono già in lista da comprare!'}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={onResetFilters}
                      className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold"
                    >
                      Mostra tutto il catalogo
                    </button>
                  )}
                </div>
              ) : layoutMode === 'grid' ? (
                isGroupedActive ? (
                  <div className="space-y-3">
                    {groupedNotInListProducts.map(([cat, items]) => (
                      <div key={`out-grid-grp-${cat}`} className="space-y-1.5">
                        {renderCategoryGroupHeader(cat, items.length, false)}
                        <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                          {items.map((item) => renderGridProductCard(item, false))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                    {notInListProducts.map((item) => renderGridProductCard(item, false))}
                  </div>
                )
              ) : isGroupedActive ? (
                <div className="space-y-2.5">
                  {groupedNotInListProducts.map(([cat, items]) => (
                    <div key={`out-list-grp-${cat}`} className="space-y-1.5">
                      {renderCategoryGroupHeader(cat, items.length, false)}
                      <div className="space-y-1.5">
                        {items.map((item) => renderListProductRow(item, false))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {notInListProducts.map((item) => renderListProductRow(item, false))}
                </div>
              )}
          </section>
        )}
      </div>

      {typeof document !== 'undefined' ? createPortal(searchBarPortalNode, document.body) : searchBarPortalNode}
      {pickerPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(pickerPortalNode, document.body)
          : pickerPortalNode)}
    </div>
  );
}
