import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Camera,
  Check,
  ChefHat,
  ChevronDown,
  Clock,
  Copy,
  ExternalLink,
  Filter,
  Flame,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Settings,
  Star,
  Tag,
  Trash2,
  Users,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { RecipeCategory, RecipeRecord } from '../types/home';
import {
  countRecipeIngredients,
  formatMinutesLabel,
  formatRecipeLinkHost,
  getRecipeTotalMinutes,
  groupRecipeIngredients,
  parseRecipeIngredientParts,
  RECIPE_CATEGORIES,
} from '../utils/recipesStore';
import { triggerHaptic } from '../utils/haptics';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { GroceryProductArt } from './GroceryProductArt';
import {
  getRecipeInitials,
  RECIPE_CATEGORY_BACKDROP,
  RECIPE_CATEGORY_INITIALS_INK,
  RecipeDishCoverArt,
} from './RecipeDishCoverArt';
import { SplitSortDirection, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export type RecipeSortField = 'title' | 'time';
type RecipesMobileLayoutMode = 'grid' | 'list';
type RecipeArtKind = 'book' | 'favorites' | 'quick' | 'latest';

function parsePreparationSteps(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:\d+[).:-]|\-|•|\*)\s+/, '').trim())
    .filter(Boolean);
}

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const RecipeMetricArt = React.memo(function RecipeMetricArt({
  kind,
  className = 'w-10 h-10',
}: {
  kind: RecipeArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'favorites':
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
      case 'quick':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <circle cx="20" cy="20.5" r="7.5" fill="#ecfdf5" stroke="#047857" strokeWidth="1.3" />
            <path
              d="M17.5 11.5 H22.5 M20 20.5 V16.2 M20 20.5 L23.2 22.3"
              fill="none"
              stroke="#047857"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'latest':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <rect
              x="12.8"
              y="13.5"
              width="14.4"
              height="13"
              rx="2.6"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.2"
            />
            <path
              d="M16 17.8 H24 M16 21 H22"
              stroke="#f0f9ff"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </>
        );
      case 'book':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ffedd5" stroke="#ea580c" strokeWidth="1.3" />
            <path
              d="M13 18.5 H27 V22.5 C27 25 24.5 26.5 20 26.5 C15.5 26.5 13 25 13 22.5 Z"
              fill="#fb923c"
              stroke="#c2410c"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M15.5 18.5 C15.5 14.8 17.5 13.5 20 13.5 C22.5 13.5 24.5 14.8 24.5 18.5"
              fill="none"
              stroke="#c2410c"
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

export interface RecipesMobileViewProps {
  recipes: RecipeRecord[];
  filteredRecipes: RecipeRecord[];
  categoryCounts: Record<string, number>;
  favoritesCount: number;
  quickCount: number;
  photoUrls: Record<string, string>;
  missingPhotoKeys: Record<string, boolean>;
  search: string;
  onChangeSearch: (value: string) => void;
  filterCat: 'all' | RecipeCategory;
  onChangeFilterCat: (cat: 'all' | RecipeCategory) => void;
  onlyFavorites: boolean;
  onToggleOnlyFavorites: () => void;
  onlyQuick: boolean;
  onToggleOnlyQuick: () => void;
  sortField: RecipeSortField;
  sortDirection: SplitSortDirection;
  sortOptions: readonly SplitSortOption<RecipeSortField>[];
  onChangeSortKey: (key: RecipeSortField, defaultDir: SplitSortDirection) => void;
  onToggleSortDirection: () => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
  readOnly: boolean;
  onSignIn?: () => void;
  togglingFavId: string | null;
  onToggleFavorite: (recipe: RecipeRecord, e?: React.MouseEvent) => Promise<void>;
  copiedIngredientsId: string | null;
  onCopyIngredients: (recipe: RecipeRecord) => Promise<void>;
  onOpenNewForm: () => void;
  onOpenEditForm: (recipe: RecipeRecord) => void;
  onRequestDelete: (recipe: RecipeRecord) => void;
  changingPhotoRecipeId: string | null;
  quickPhotoError: string | null;
  onClearQuickPhotoError: () => void;
  onQuickChangePhoto: (recipe: RecipeRecord, file: File) => Promise<void>;
  onRequestEditIngredient: (recipe: RecipeRecord, index: number) => void;
  isIngredientEditOpen?: boolean;
  onCloseIngredientEdit?: () => void;
  onOpenImageSearch?: (recipe: RecipeRecord) => void;
  isImageSearchOpen?: boolean;
  groupByCategory: boolean;
  onToggleGroupByCategory: () => void;
}

export function RecipesMobileView({
  recipes,
  filteredRecipes,
  categoryCounts,
  favoritesCount,
  quickCount,
  photoUrls,
  missingPhotoKeys,
  search,
  onChangeSearch,
  filterCat,
  onChangeFilterCat,
  onlyFavorites,
  onToggleOnlyFavorites,
  onlyQuick,
  onToggleOnlyQuick,
  sortField,
  sortDirection,
  sortOptions,
  onChangeSortKey,
  onToggleSortDirection,
  hasActiveFilters,
  onResetFilters,
  readOnly,
  onSignIn,
  togglingFavId,
  onToggleFavorite,
  copiedIngredientsId,
  onCopyIngredients,
  onOpenNewForm,
  onOpenEditForm,
  onRequestDelete,
  changingPhotoRecipeId,
  quickPhotoError,
  onClearQuickPhotoError,
  onQuickChangePhoto,
  onRequestEditIngredient,
  isIngredientEditOpen = false,
  onCloseIngredientEdit,
  onOpenImageSearch,
  isImageSearchOpen = false,
  groupByCategory,
  onToggleGroupByCategory,
}: RecipesMobileViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showFilterSheet, setShowFilterSheet] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [readerRecipeId, setReaderRecipeId] = useState<string | null>(null);
  const [actionRecipeId, setActionRecipeId] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const [layoutMode, setLayoutMode] = useState<RecipesMobileLayoutMode>(
    () => getAppSettings().recipesMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().recipesMobileShowKpis
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.recipesMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.recipesMobileLayout);
      }
      if (nextSettings.recipesMobileShowKpis !== showKpisRef.current) {
        setShowKpis(nextSettings.recipesMobileShowKpis);
      }
    });
  }, []);

  const portalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const readerPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef(0);
  const dragAllowedRef = useRef(false);

  const readerRecipe = useMemo(
    () => (readerRecipeId ? recipes.find((r) => r.id === readerRecipeId) || null : null),
    [recipes, readerRecipeId]
  );

  const actionRecipe = useMemo(
    () => (actionRecipeId ? recipes.find((r) => r.id === actionRecipeId) || null : null),
    [recipes, actionRecipeId]
  );

  const latestRecipe = useMemo(() => {
    if (recipes.length === 0) return null;
    return [...recipes].sort((a, b) => {
      const da = a.updatedAt || '';
      const db = b.updatedAt || '';
      if (da !== db) return db.localeCompare(da);
      return b.id.localeCompare(a.id);
    })[0];
  }, [recipes]);

  const toggleLayoutMode = (next: RecipesMobileLayoutMode) => {
    triggerHaptic('selection');
    setLayoutMode(next);
    updateAppSettings({ recipesMobileLayout: next });
  };

  const toggleShowKpis = () => {
    triggerHaptic('selection');
    const next = !showKpisRef.current;
    setShowKpis(next);
    updateAppSettings({ recipesMobileShowKpis: next });
  };

  // Android back gesture closes open bottom sheets / search drawer
  const overlayOpen = Boolean(
    drawerOpen || showFilterSheet || settingsOpen || readerRecipe || actionRecipe
  );
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeRecipesMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeRecipesMobileOverlay) {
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
      if (isIngredientEditOpen && onCloseIngredientEdit) {
        onCloseIngredientEdit();
        try {
          window.history.pushState({ myhomeRecipesMobileOverlay: true }, '');
        } catch {
          // ignore
        }
        scheduleResetLockedMobileViewportScroll();
        return;
      }
      closedByPopstateRef.current = true;
      if (actionRecipe) {
        setActionRecipeId(null);
      } else if (readerRecipe) {
        setReaderRecipeId(null);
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
  }, [
    overlayOpen,
    isIngredientEditOpen,
    onCloseIngredientEdit,
    actionRecipe,
    readerRecipe,
    showFilterSheet,
    settingsOpen,
    drawerOpen,
  ]);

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
      onPointerLeave: () => clearLongPress(),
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
      return 'scale-[0.97] ring-2 ring-amber-400/80 dark:ring-amber-400/70 shadow-md shadow-amber-500/15';
    }
    if (popKey === itemKey) {
      return 'animate-haptic-pop ring-2 ring-amber-400/85 dark:ring-amber-300/80 shadow-md shadow-amber-500/20';
    }
    return '';
  }

  function renderHoldProgressBar(itemKey: string) {
    if (holdingKey !== itemKey) return null;
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-amber-500/20 dark:bg-amber-400/20 overflow-hidden z-20"
      >
        <span className="block h-full w-full bg-gradient-to-r from-amber-500 to-orange-500 dark:from-amber-400 dark:to-orange-400 animate-haptic-hold-fill" />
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

  const activeFilterCount =
    (filterCat !== 'all' ? 1 : 0) + (onlyFavorites ? 1 : 0) + (onlyQuick ? 1 : 0);

  const activeFilterSummaryTokens = useMemo(() => {
    const tokens: string[] = [];
    if (filterCat !== 'all') tokens.push(filterCat);
    if (onlyFavorites) tokens.push('Preferite');
    if (onlyQuick) tokens.push('Veloci ≤30m');
    if (search.trim()) tokens.push(`“${search.trim()}”`);
    return tokens;
  }, [filterCat, onlyFavorites, onlyQuick, search]);

  const bottomFilterLabel = useMemo(() => {
    if (filterCat !== 'all') return filterCat;
    if (onlyFavorites) return 'Preferite';
    if (onlyQuick) return '≤30 min';
    return 'Filtri';
  }, [filterCat, onlyFavorites, onlyQuick]);

  const drawerLiveResults = useMemo(() => {
    if (!search.trim()) return [];
    return filteredRecipes.slice(0, 8);
  }, [search, filteredRecipes]);

  const activeCategoryCount = useMemo(
    () => RECIPE_CATEGORIES.filter((c) => (categoryCounts[c] || 0) > 0).length,
    [categoryCounts]
  );

  const isGroupedActive = groupByCategory && filterCat === 'all';

  const groupedFilteredRecipes = useMemo(() => {
    if (!isGroupedActive) return [];
    const byCat = new Map<RecipeCategory, RecipeRecord[]>();
    for (const cat of RECIPE_CATEGORIES) {
      byCat.set(cat, []);
    }
    for (const r of filteredRecipes) {
      const bucket = byCat.get(r.category);
      if (bucket) {
        bucket.push(r);
      } else {
        byCat.get('Primi')?.push(r);
      }
    }
    return RECIPE_CATEGORIES.map((cat) => ({
      category: cat,
      items: byCat.get(cat) || [],
    })).filter((g) => g.items.length > 0);
  }, [isGroupedActive, filteredRecipes]);

  const heroKpiCards = useMemo(
    () => [
      {
        id: 'book',
        art: 'book' as RecipeArtKind,
        cornerLabel: 'Archivio',
        cornerClass:
          'border-orange-300/80 bg-orange-100/90 text-orange-900 dark:border-orange-400/35 dark:bg-orange-500/20 dark:text-orange-200',
        surfaceClass: CARD_SURFACE_NEUTRAL,
        title: 'Ricettario',
        value: `${recipes.length}`,
        subtitle:
          activeCategoryCount === 1
            ? '1 categoria'
            : `${activeCategoryCount} categorie`,
        subToneClass: 'text-slate-600 dark:text-stone-300',
        onTap: () => {
          triggerHaptic('selection');
          onResetFilters();
        },
      },
      {
        id: 'favorites',
        art: 'favorites' as RecipeArtKind,
        cornerLabel: onlyFavorites ? 'Attivo' : 'Cuore',
        cornerClass: onlyFavorites
          ? 'border-amber-400/80 bg-amber-200/90 text-amber-950 dark:border-amber-400/50 dark:bg-amber-500/30 dark:text-amber-100'
          : 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200',
        surfaceClass: onlyFavorites ? CARD_SURFACE_AMBER : CARD_SURFACE_NEUTRAL,
        title: 'Preferite',
        value: `${favoritesCount}`,
        subtitle: onlyFavorites ? 'Tocca per tutte' : 'Piatti top',
        subToneClass: 'text-amber-800 dark:text-amber-300 font-medium',
        onTap: () => {
          triggerHaptic('selection');
          onToggleOnlyFavorites();
        },
      },
      {
        id: 'quick',
        art: 'quick' as RecipeArtKind,
        cornerLabel: onlyQuick ? 'Attivo' : '≤30 min',
        cornerClass: onlyQuick
          ? 'border-emerald-400/80 bg-emerald-200/90 text-emerald-950 dark:border-emerald-400/50 dark:bg-emerald-500/30 dark:text-emerald-100'
          : 'border-emerald-300/80 bg-emerald-100/90 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200',
        surfaceClass: onlyQuick ? CARD_SURFACE_EMERALD : CARD_SURFACE_NEUTRAL,
        title: 'Veloci',
        value: `${quickCount}`,
        subtitle: onlyQuick ? 'Tocca per tutte' : 'Pronte subito',
        subToneClass: 'text-emerald-700 dark:text-emerald-300 font-medium',
        onTap: () => {
          triggerHaptic('selection');
          onToggleOnlyQuick();
        },
      },
      {
        id: 'latest',
        art: 'latest' as RecipeArtKind,
        cornerLabel: 'Ultima',
        cornerClass:
          'border-sky-300/80 bg-sky-100/90 text-sky-900 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200',
        surfaceClass: latestRecipe ? CARD_SURFACE_SKY : CARD_SURFACE_NEUTRAL,
        title: 'Più recente',
        value: latestRecipe ? latestRecipe.category : '—',
        subtitle: latestRecipe ? latestRecipe.title : 'Nessuna ricetta',
        subToneClass: 'text-sky-800 dark:text-sky-200 font-medium',
        onTap: () => {
          if (!latestRecipe) return;
          triggerHaptic('selection');
          setReaderRecipeId(latestRecipe.id);
        },
      },
    ],
    [
      recipes.length,
      activeCategoryCount,
      favoritesCount,
      onlyFavorites,
      quickCount,
      onlyQuick,
      latestRecipe,
      onResetFilters,
      onToggleOnlyFavorites,
      onToggleOnlyQuick,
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
      ariaLabel="Filtra e ordina ricette"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Filter className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
            Filtra e Ordina Ricette
          </h3>
        </div>
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onResetFilters();
            }}
            className="min-h-[38px] px-2.5 text-xs font-semibold text-amber-700 dark:text-amber-300 rounded-xl"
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
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Filtri rapidi
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onToggleOnlyFavorites();
              }}
              className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                onlyFavorites
                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-100'
                  : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Star
                  className={`w-3.5 h-3.5 ${
                    onlyFavorites ? 'fill-amber-500 text-amber-500' : 'text-slate-400'
                  }`}
                />
                <span>Preferite</span>
              </span>
              <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                {favoritesCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onToggleOnlyQuick();
              }}
              className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                onlyQuick
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-100'
                  : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
              }`}
            >
              <span className="inline-flex items-center gap-1.5">
                <Clock
                  className={`w-3.5 h-3.5 ${
                    onlyQuick ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span>≤ 30 min</span>
              </span>
              <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                {quickCount}
              </span>
            </button>
          </div>
        </div>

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
                  ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950'
                  : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
              }`}
            >
              Tutte
            </button>
            {RECIPE_CATEGORIES.map((c) => {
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
                      ? 'bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950'
                      : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                  }`}
                >
                  {c}
                </button>
              );
            })}
          </div>
        </div>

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
                      onChangeSortKey(opt.key, opt.defaultDir || 'asc');
                    }
                  }}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-100 border border-amber-300 dark:border-amber-500/45'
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
                        <Check className="w-4 h-4 text-amber-600 dark:text-amber-400" />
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
          className="w-full min-h-[46px] rounded-2xl bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950 text-xs font-semibold"
        >
          Applica e mostra ({filteredRecipes.length})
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
      ariaLabel="Vista e impostazioni Ricette"
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-50 truncate">
            Impostazioni Ricette
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(hasActiveFilters || !groupByCategory) && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onResetFilters();
                if (!groupByCategory) {
                  updateAppSettings({ recipesGroupByCategory: true });
                }
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsOpen(false)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="space-y-4 overflow-y-auto overscroll-contain py-3" data-no-sheet-swipe="true">
        <div className="space-y-1.5">
          <div className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
            Visualizzazione ricette
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => toggleLayoutMode('grid')}
              className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                layoutMode === 'grid'
                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-400/70 dark:border-amber-400/50 text-amber-900 dark:text-amber-100'
                  : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>Griglia foto</span>
            </button>
            <button
              type="button"
              onClick={() => toggleLayoutMode('list')}
              className={`min-h-[46px] px-3.5 rounded-2xl border flex items-center justify-center gap-2 text-xs font-semibold transition-colors ${
                layoutMode === 'list'
                  ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-400/70 dark:border-amber-400/50 text-amber-900 dark:text-amber-100'
                  : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-300'
              }`}
            >
              <List className="w-4 h-4 shrink-0" />
              <span>Elenco</span>
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
          <button
            type="button"
            role="switch"
            aria-checked={isGroupedActive}
            disabled={filterCat !== 'all'}
            onClick={() => {
              triggerHaptic('light');
              onToggleGroupByCategory();
            }}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors disabled:opacity-50"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  isGroupedActive
                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                    : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                }`}
              >
                <Layers className="w-[18px] h-[18px]" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Raggruppa per tipologia
                </div>
                <div className="text-xs text-slate-500 dark:text-stone-400">
                  {filterCat !== 'all'
                    ? 'Disponibile con tutte le categorie'
                    : 'Primi, Secondi, Contorni e Dolci'}
                </div>
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                isGroupedActive
                  ? 'bg-amber-500 dark:bg-amber-400'
                  : 'bg-slate-300 dark:bg-spesa-control'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  isGroupedActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>

          <button
            type="button"
            role="switch"
            aria-checked={showKpis}
            onClick={toggleShowKpis}
            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                Mostra schede riepilogo
              </div>
              <div className="text-xs text-slate-500 dark:text-stone-400">
                Ricettario, preferite, veloci e più recente
              </div>
            </div>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                showKpis
                  ? 'bg-amber-500 dark:bg-amber-400'
                  : 'bg-slate-300 dark:bg-spesa-control'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  showKpis ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="px-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-stone-400">
            Ordina ricette
          </div>
          <div className="space-y-1.5">
            {sortOptions.map((criterion) => {
              const active = sortField === criterion.key;
              const effectiveDir: SplitSortDirection = active
                ? sortDirection
                : criterion.defaultDir ?? 'asc';
              const dirLabel =
                effectiveDir === 'asc'
                  ? criterion.ascLabel || 'Crescente'
                  : criterion.descLabel || 'Decrescente';

              return (
                <div
                  key={criterion.key}
                  className={`w-full min-h-[50px] pl-3.5 pr-2 rounded-2xl flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-100 border border-amber-300/80 dark:border-amber-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      if (!active) {
                        onChangeSortKey(criterion.key, effectiveDir);
                      }
                    }}
                    className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left"
                  >
                    <span>{criterion.label}</span>
                    {active && (
                      <Check className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      if (active) {
                        onToggleSortDirection();
                      } else {
                        const nextDir = effectiveDir === 'asc' ? 'desc' : 'asc';
                        onChangeSortKey(criterion.key, nextDir);
                      }
                    }}
                    aria-label={`Inverti ordine ${criterion.label}`}
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                      active
                        ? 'bg-white/90 dark:bg-spesa-card/90 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/35'
                        : 'text-slate-500 dark:text-stone-400 hover:bg-white/60 dark:hover:bg-spesa-card/60'
                    }`}
                  >
                    {effectiveDir === 'asc' ? (
                      <ArrowUp className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{dirLabel}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {hasActiveFilters && (
          <div className="pt-1 border-t border-slate-100 dark:border-spesa-border">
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
          </div>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== LONG-PRESS QUICK ACTIONS SHEET (z-[80]) ====================
  const actionSheetNode = actionRecipe ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      onDismiss={() => setActionRecipeId(null)}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={`Azioni per ${actionRecipe.title}`}
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2.5 shrink-0" />
      <div className="px-4 py-3.5 border-b border-slate-100 dark:border-spesa-border flex items-start justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 leading-snug break-words">
            {actionRecipe.title}
          </h3>
          <p className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
            {[
              actionRecipe.category,
              actionRecipe.servings,
              getRecipeTotalMinutes(actionRecipe)
                ? formatMinutesLabel(getRecipeTotalMinutes(actionRecipe))
                : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActionRecipeId(null)}
          aria-label="Chiudi azioni ricetta"
          className="min-w-[44px] min-h-[44px] -mr-2 -my-1 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-2.5">
        <button
          type="button"
          onClick={() => {
            const targetId = actionRecipe.id;
            triggerHaptic('light');
            setActionRecipeId(null);
            setReaderRecipeId(targetId);
          }}
          className="w-full min-h-[48px] px-4 rounded-2xl bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:text-stone-950 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
        >
          <BookOpen className="w-4 h-4" />
          <span>Apri ricetta</span>
        </button>

        {!readOnly && (
          <>
            <button
              type="button"
              disabled={togglingFavId === actionRecipe.id}
              onClick={() => {
                void onToggleFavorite(actionRecipe);
                setActionRecipeId(null);
              }}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/35 text-amber-900 dark:text-amber-100 text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Star
                className={`w-4 h-4 ${
                  actionRecipe.favorite ? 'fill-amber-500 text-amber-500' : 'text-amber-600'
                }`}
              />
              <span>
                {actionRecipe.favorite ? 'Rimuovi dalle preferite' : 'Segna tra le preferite'}
              </span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = actionRecipe;
                  setActionRecipeId(null);
                  onOpenEditForm(target);
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-slate-100 dark:bg-spesa-subtle text-slate-900 dark:text-stone-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Pencil className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>Modifica</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const target = actionRecipe;
                  triggerHaptic('warning');
                  setActionRecipeId(null);
                  onRequestDelete(target);
                }}
                className="min-h-[46px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Elimina</span>
              </button>
            </div>
          </>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== MOBILE KITCHEN READER SHEET (z-[80]) ====================
  const readerSheetNode = readerRecipe ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      portal
      disabled={isIngredientEditOpen || isImageSearchOpen}
      onDismiss={() => {
        onClearQuickPhotoError();
        setReaderRecipeId(null);
      }}
      backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={readerRecipe.title}
    >
      <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mt-2 shrink-0" />
      <div className="px-4 py-2.5 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <h3 className="text-[15px] font-bold text-slate-900 dark:text-stone-100 leading-snug break-words">
            {readerRecipe.title}
          </h3>
          <p className="text-[11.5px] text-slate-500 dark:text-stone-400 tabular-nums truncate">
            {[
              readerRecipe.category,
              getRecipeTotalMinutes(readerRecipe)
                ? `Totale ${formatMinutesLabel(getRecipeTotalMinutes(readerRecipe))}`
                : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {!readOnly && (
            <button
              type="button"
              disabled={togglingFavId === readerRecipe.id}
              onClick={() => void onToggleFavorite(readerRecipe)}
              aria-label={
                readerRecipe.favorite ? 'Rimuovi dalle preferite' : 'Segna come preferita'
              }
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-300"
            >
              <Star
                className={`w-5 h-5 ${
                  readerRecipe.favorite
                    ? 'fill-amber-500 text-amber-500'
                    : 'text-slate-400 dark:text-stone-400'
                }`}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onClearQuickPhotoError();
              setReaderRecipeId(null);
            }}
            aria-label="Chiudi ricetta"
            className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:text-stone-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3.5 space-y-4">
        {(() => {
          const customCoverUrl = readerRecipe.photoFileKey
            ? photoUrls[readerRecipe.photoFileKey]
            : undefined;
          const isPhotoLoading = Boolean(
            !customCoverUrl &&
              readerRecipe.photoFileKey &&
              !missingPhotoKeys[readerRecipe.photoFileKey]
          );
          const isChangingThisPhoto = changingPhotoRecipeId === readerRecipe.id;
          const totalMin = getRecipeTotalMinutes(readerRecipe);
          const metricCells: Array<{
            key: string;
            label: string;
            value: string;
            icon: 'users' | 'prep' | 'cook' | 'total';
          }> = [];
          if (readerRecipe.servings) {
            metricCells.push({
              key: 'servings',
              label: 'Porzioni',
              value: readerRecipe.servings,
              icon: 'users',
            });
          }
          if (readerRecipe.prepMinutes) {
            metricCells.push({
              key: 'prep',
              label: 'Preparazione',
              value: formatMinutesLabel(readerRecipe.prepMinutes),
              icon: 'prep',
            });
          }
          if (readerRecipe.cookMinutes) {
            metricCells.push({
              key: 'cook',
              label: 'Cottura',
              value: formatMinutesLabel(readerRecipe.cookMinutes),
              icon: 'cook',
            });
          }
          if (!readerRecipe.prepMinutes && !readerRecipe.cookMinutes && totalMin) {
            metricCells.push({
              key: 'total',
              label: 'Tempo',
              value: formatMinutesLabel(totalMin),
              icon: 'total',
            });
          }

          const hasMetaStrip = metricCells.length > 0 || Boolean(readerRecipe.linkUrl);
          const metricColsClass =
            metricCells.length === 1
              ? 'grid-cols-1'
              : metricCells.length === 2
                ? 'grid-cols-2'
                : 'grid-cols-3';

          const thumbContent = customCoverUrl ? (
            <img
              src={customCoverUrl}
              alt={readerRecipe.title}
              className="w-full h-full object-cover"
            />
          ) : isPhotoLoading ? (
            <div className="w-full h-full flex items-center justify-center text-slate-400 dark:text-stone-500">
              <Loader2 className="w-5 h-5 animate-spin opacity-70" />
            </div>
          ) : (
            <RecipeDishCoverArt
              title={readerRecipe.title}
              category={readerRecipe.category}
              ingredients={readerRecipe.ingredients}
            />
          );

          return (
            <div className="space-y-3">
              {!readOnly && (
                <input
                  ref={readerPhotoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (file) void onQuickChangePhoto(readerRecipe, file);
                  }}
                  className="hidden"
                />
              )}

              <div className="flex flex-col items-center gap-2">
                {readOnly ? (
                  <div className="w-32 h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-spesa-canvas border border-slate-200/80 dark:border-spesa-border shadow-xs shrink-0">
                    {thumbContent}
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isChangingThisPhoto}
                    onClick={() => readerPhotoInputRef.current?.click()}
                    aria-label="Cambia immagine ricetta"
                    title="Tocca per cambiare immagine"
                    className="relative block w-32 h-32 rounded-2xl overflow-hidden bg-slate-100 dark:bg-spesa-canvas border border-slate-200/80 dark:border-spesa-border shadow-xs active:scale-[0.98] transition-transform disabled:opacity-75 shrink-0"
                  >
                    {thumbContent}
                    {isChangingThisPhoto ? (
                      <div className="absolute inset-0 bg-slate-950/45 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-white" />
                      </div>
                    ) : (
                      <span className="absolute bottom-2 right-2 w-7 h-7 rounded-full bg-white/92 dark:bg-spesa-card/92 backdrop-blur-xs border border-slate-200/90 dark:border-spesa-border shadow-sm flex items-center justify-center text-slate-700 dark:text-stone-200">
                        <Camera className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </button>
                )}

                {!readOnly && onOpenImageSearch && (
                  <button
                    type="button"
                    disabled={isChangingThisPhoto}
                    onClick={() => {
                      triggerHaptic('selection');
                      onOpenImageSearch(readerRecipe);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-spesa-border bg-slate-50/90 dark:bg-spesa-subtle hover:bg-amber-50 dark:hover:bg-amber-500/15 hover:border-amber-300 dark:hover:border-amber-500/40 text-xs font-semibold text-slate-700 dark:text-stone-200 inline-flex items-center justify-center gap-1.5 disabled:opacity-60 active:scale-[0.98] transition-all"
                  >
                    <Search className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>Cerca su Google Immagini</span>
                  </button>
                )}

                {quickPhotoError && (
                  <p
                    role="alert"
                    className="text-[11px] font-medium text-rose-600 dark:text-rose-400 text-center"
                  >
                    {quickPhotoError}
                  </p>
                )}
              </div>

              {hasMetaStrip && (
                <div className="rounded-2xl border border-slate-200/85 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/65 divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                  {metricCells.length > 0 && (
                    <div
                      className={`grid ${metricColsClass} divide-x divide-slate-200/80 dark:divide-spesa-border`}
                    >
                      {metricCells.map((cell) => (
                        <div
                          key={cell.key}
                          className="px-2.5 py-2 flex flex-col items-center justify-center text-center gap-0.5 min-w-0"
                        >
                          <span className="inline-flex items-center gap-1 text-[10.5px] font-medium text-slate-500 dark:text-stone-400 whitespace-nowrap">
                            {cell.icon === 'users' && (
                              <Users className="w-3 h-3 text-slate-400 dark:text-stone-400 shrink-0" />
                            )}
                            {cell.icon === 'prep' && (
                              <Clock className="w-3 h-3 text-slate-400 dark:text-stone-400 shrink-0" />
                            )}
                            {cell.icon === 'cook' && (
                              <Flame className="w-3 h-3 text-amber-500 dark:text-amber-400 shrink-0" />
                            )}
                            {cell.icon === 'total' && (
                              <Clock className="w-3 h-3 text-slate-400 dark:text-stone-400 shrink-0" />
                            )}
                            <span>{cell.label}</span>
                          </span>
                          <span className="text-xs font-bold text-slate-900 dark:text-stone-100 tabular-nums truncate max-w-full">
                            {cell.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {readerRecipe.linkUrl && (
                    <a
                      href={readerRecipe.linkUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[42px] px-3 py-2 flex items-center justify-between gap-2 text-sky-700 dark:text-sky-300 hover:bg-sky-50/70 dark:hover:bg-sky-500/10 transition-colors"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0 text-xs font-semibold">
                        <Link2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">
                          Apri ricetta · {formatRecipeLinkHost(readerRecipe.linkUrl)}
                        </span>
                      </span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-75" />
                    </a>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {(() => {
          const totalIngCount = countRecipeIngredients(readerRecipe.ingredients);
          const sections = groupRecipeIngredients(readerRecipe.ingredients);
          const hasNamedGroups = sections.some((s) => s.groupName !== null);

          const renderMobileIngCard = (
            item: string,
            idx: number,
            tone: 'neutral' | 'amber' | 'sky' = 'neutral'
          ) => {
            const ingKey = `ing_${readerRecipe.id}_${idx}`;
            const parsed = parseRecipeIngredientParts(item);
            const nameLen = parsed.title.length;
            const titleSizeClass =
              nameLen >= 24
                ? 'text-[11px] leading-[1.15] tracking-[-0.01em]'
                : nameLen >= 17
                  ? 'text-[11.5px] leading-[1.16]'
                  : 'text-[12.5px] leading-tight';

            const tileSurface =
              tone === 'amber'
                ? 'bg-amber-50/75 dark:bg-amber-500/[0.08]'
                : tone === 'sky'
                  ? 'bg-sky-50/75 dark:bg-sky-500/[0.08]'
                  : 'bg-slate-100/75 dark:bg-white/[0.05]';

            return (
              <li key={`${readerRecipe.id}-m-ing-${idx}`} className="min-w-0">
                <div
                  {...(!readOnly
                    ? makeLongPressHandlers(ingKey, () =>
                        onRequestEditIngredient(readerRecipe, idx)
                      )
                    : {})}
                  className={`relative overflow-hidden w-full h-full min-h-[96px] px-2 py-2.5 rounded-2xl ${tileSurface} flex flex-col items-center justify-center text-center gap-1 select-none transition-all ${getHapticCardClass(
                    ingKey
                  )}`}
                >
                  {renderHoldProgressBar(ingKey)}
                  <GroceryProductArt name={parsed.artName} className="w-10 h-10 shrink-0" />
                  <span
                    className={`w-full font-bold text-slate-900 dark:text-stone-50 break-words [overflow-wrap:anywhere] line-clamp-3 ${titleSizeClass}`}
                  >
                    {parsed.title}
                  </span>
                  {parsed.quantity && (
                    <span className="max-w-full text-[11px] font-mono tabular-nums font-bold leading-tight text-amber-700 dark:text-amber-300 truncate">
                      {parsed.quantity}
                    </span>
                  )}
                </div>
              </li>
            );
          };

          return (
            <section className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-stone-100 tabular-nums">
                    Ingredienti ({totalIngCount})
                  </h4>
                  {!readOnly && totalIngCount > 0 && (
                    <p className="text-[11px] text-slate-400 dark:text-stone-500">
                      Tieni premuto per modificare titolo o quantità
                    </p>
                  )}
                </div>
                {totalIngCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void onCopyIngredients(readerRecipe)}
                    className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-xl bg-slate-100/80 dark:bg-white/[0.06] text-slate-700 dark:text-stone-200 shrink-0"
                  >
                    {copiedIngredientsId === readerRecipe.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        <span>Copiati</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copia</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {totalIngCount === 0 ? (
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Nessun ingrediente elencato.
                </p>
              ) : !hasNamedGroups ? (
                <ul className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                  {sections
                    .flatMap((s) => s.items)
                    .map(({ raw, index }) => renderMobileIngCard(raw, index, 'neutral'))}
                </ul>
              ) : (
                <div className="space-y-4 pt-0.5">
                  {sections.map((section, sIdx) => {
                    const isGeneral = section.groupName === null;
                    const namedIdx = sections
                      .slice(0, sIdx)
                      .filter((s) => s.groupName !== null).length;
                    const tone: 'neutral' | 'amber' | 'sky' = isGeneral
                      ? 'neutral'
                      : namedIdx % 2 === 0
                        ? 'amber'
                        : 'sky';
                    const titleColor = isGeneral
                      ? 'text-slate-600 dark:text-stone-300'
                      : namedIdx % 2 === 0
                        ? 'text-amber-800 dark:text-amber-300'
                        : 'text-sky-800 dark:text-sky-300';
                    const lineColor = isGeneral
                      ? 'bg-slate-200/80 dark:bg-white/[0.08]'
                      : namedIdx % 2 === 0
                        ? 'bg-amber-200/80 dark:bg-amber-500/25'
                        : 'bg-sky-200/80 dark:bg-sky-500/25';

                    return (
                      <div
                        key={`m-sec-${section.groupName || 'general'}-${sIdx}`}
                        className="space-y-2"
                      >
                        <div className="flex items-center gap-2 px-0.5">
                          <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-bold shrink-0 ${titleColor}`}>
                            {isGeneral ? (
                              <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <ChefHat className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="truncate max-w-[200px]">
                              {section.groupName || 'Resto della ricetta'}
                            </span>
                          </span>
                          <span className={`h-px flex-1 ${lineColor}`} aria-hidden="true" />
                          <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500 tabular-nums shrink-0">
                            {section.items.length}
                          </span>
                        </div>

                        <ul className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                          {section.items.map(({ raw, index }) =>
                            renderMobileIngCard(raw, index, tone)
                          )}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })()}

        <section className="space-y-2">
          <h4 className="text-sm font-bold text-slate-900 dark:text-stone-100">Preparazione</h4>
          {parsePreparationSteps(readerRecipe.preparation).length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-stone-400">
              Nessuna indicazione di preparazione inserita.
            </p>
          ) : (
            <ol className="space-y-2">
              {parsePreparationSteps(readerRecipe.preparation).map((step, idx) => (
                <li
                  key={`${readerRecipe.id}-m-step-${idx}`}
                  className="flex items-start gap-2.5 text-[13px] leading-relaxed text-slate-700 dark:text-stone-200"
                >
                  <span className="w-5.5 h-5.5 rounded-full bg-amber-500/15 text-amber-700 dark:bg-amber-400/18 dark:text-amber-300 text-[11px] font-bold tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <span className="flex-1 whitespace-pre-wrap">{step}</span>
                </li>
              ))}
            </ol>
          )}
        </section>

        {readerRecipe.notes && (
          <section className="rounded-2xl border border-slate-200/80 dark:border-spesa-border bg-slate-50/75 dark:bg-spesa-canvas/65 px-3 py-2.5 space-y-1">
            <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
              Note
            </div>
            <p className="text-xs text-slate-700 dark:text-stone-200 whitespace-pre-wrap leading-relaxed">
              {readerRecipe.notes}
            </p>
          </section>
        )}
      </div>

      {!readOnly && (
        <div className="px-3.5 py-2.5 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              const target = readerRecipe;
              setReaderRecipeId(null);
              onOpenEditForm(target);
            }}
            className="min-h-[44px] px-4 rounded-2xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-900 dark:text-stone-100 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Pencil className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <span>Modifica</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const target = readerRecipe;
              triggerHaptic('warning');
              setReaderRecipeId(null);
              onRequestDelete(target);
            }}
            className="min-h-[44px] px-4 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 text-rose-700 dark:text-rose-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>Elimina</span>
          </button>
        </div>
      )}
    </SwipeableSheet>
  ) : null;

  // ==================== PORTALED LIQUID-GLASS FLOATING BOTTOM CAPSULE ====================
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
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    closeDrawer();
                    onOpenNewForm();
                  }}
                  className="w-full min-h-[46px] px-4 py-2 rounded-2xl bg-amber-600 text-white dark:bg-amber-500 dark:text-stone-950 font-semibold text-xs flex items-center justify-center gap-2 active:scale-[0.98]"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Nuova ricetta</span>
                </button>
              )}

              {search.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                      Risultati ({filteredRecipes.length})
                    </span>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[34px] px-2 text-xs font-semibold text-amber-700 dark:text-amber-300"
                    >
                      Mostra in pagina
                    </button>
                  </div>
                  {drawerLiveResults.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                      Nessuna ricetta trovata per &ldquo;{search.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                      {drawerLiveResults.map((recipe) => {
                        const tMin = getRecipeTotalMinutes(recipe);
                        const ingCount = countRecipeIngredients(recipe.ingredients);
                        return (
                          <button
                            key={`live-${recipe.id}`}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer();
                              setReaderRecipeId(recipe.id);
                            }}
                            className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {recipe.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                                {[
                                  recipe.category,
                                  tMin ? formatMinutesLabel(tMin) : '',
                                  ingCount > 0 ? `${ingCount} ingr.` : '',
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                            {recipe.favorite && (
                              <Star className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
                            )}
                          </button>
                        );
                      })}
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
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-100'
                          : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
                      }`}
                    >
                      <span>Tutte</span>
                      <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                        {recipes.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onToggleOnlyFavorites();
                        closeDrawer();
                      }}
                      className={`min-h-[44px] px-3.5 rounded-2xl border flex items-center justify-between text-xs font-semibold ${
                        onlyFavorites
                          ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-100'
                          : 'border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200'
                      }`}
                    >
                      <span>Preferite</span>
                      <span className="font-mono text-slate-400 dark:text-stone-400 tabular-nums">
                        {favoritesCount}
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
                placeholder="Cerca ricetta o ingrediente..."
                className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-amber-500"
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
                className="w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border bg-amber-500/14 dark:bg-amber-400/20 border-amber-500/25 dark:border-amber-300/25 text-amber-700 dark:text-amber-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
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
              aria-label="Filtra e ordina ricette"
              className={`shrink-0 max-w-[116px] min-[390px]:max-w-[132px] min-h-[38px] px-2.5 min-[390px]:px-3 rounded-full border inline-flex items-center gap-1.5 text-xs font-semibold active:scale-[0.97] transition-transform ${
                hasActiveFilters
                  ? 'bg-amber-500/18 dark:bg-amber-400/20 border-amber-400/60 dark:border-amber-400/40 text-amber-900 dark:text-amber-100'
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
                aria-label="Aggiungi nuova ricetta"
                title="Nuova ricetta"
                className="shrink-0 w-9 h-9 rounded-full bg-amber-600 hover:bg-amber-700 dark:bg-amber-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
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
    <div className="md:hidden pb-[calc(5.75rem+env(safe-area-inset-bottom))] space-y-3 select-none [-webkit-touch-callout:none]">
      {/* Header */}
      <header className="space-y-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[22px] leading-tight font-bold tracking-tight text-slate-900 dark:text-stone-100 truncate">
            Ricette di Casa
          </h1>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSettingsOpen(true);
            }}
            aria-label="Vista e impostazioni ricette"
            title="Vista e impostazioni ricette"
            className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 active:scale-[0.97] transition-transform shrink-0"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeFilterCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-600 dark:bg-amber-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
                aria-hidden="true"
              >
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span>
            <strong className="text-slate-900 dark:text-stone-100 font-semibold">
              {recipes.length}
            </strong>{' '}
            {recipes.length === 1 ? 'ricetta' : 'ricette'}
          </span>
          {favoritesCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700 dark:text-amber-300 font-medium">
                {favoritesCount} preferite
              </span>
            </>
          )}
          {quickCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span>{quickCount} veloci</span>
            </>
          )}
        </div>
      </header>

      <AccessUnlockBanner
        warmSurface
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Ricette di Casa"
        unlockedFeatures={[
          'Inserire nuove ricette con ingredienti, passaggi e foto',
          'Consultare e copiare subito gli ingredienti mentre cucini',
        ]}
      />

      {/* Compact Hero KPI Bento */}
      {showKpis && (
        <section aria-label="Riepilogo ricette">
          <div className="grid grid-cols-2 gap-2">
            {heroKpiCards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={card.onTap}
                className={`min-h-[68px] rounded-2xl border ${card.surfaceClass} px-2.5 py-2 flex items-center gap-2.5 text-left active:scale-[0.97] transition-all touch-manipulation select-none`}
              >
                <RecipeMetricArt kind={card.art} className="w-9 h-9 shrink-0" />

                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                      {card.title}
                    </span>
                    <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-none tabular-nums truncate">
                      {card.value}
                    </span>
                  </div>
                  <div className={`text-[11px] truncate tabular-nums ${card.subToneClass}`}>
                    {card.subtitle}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Active Filter Summary Strip */}
      {hasActiveFilters && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/35">
          <div className="text-xs text-amber-950 dark:text-amber-100 truncate">
            <span className="font-semibold">Filtri: </span>
            <span>{activeFilterSummaryTokens.join(' · ')}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onResetFilters();
            }}
            className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white dark:bg-spesa-card border border-amber-200 dark:border-amber-500/40 text-xs font-semibold text-amber-700 dark:text-amber-300 shrink-0"
          >
            Azzera
          </button>
        </div>
      )}

      {/* Recipes Feed */}
      {filteredRecipes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 px-5 py-8 text-center space-y-3">
          <UtensilsCrossed className="w-8 h-8 text-slate-400 dark:text-stone-400 mx-auto" />
          <div className="text-sm font-semibold text-slate-700 dark:text-stone-200">
            Nessuna ricetta trovata
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-stone-100 bg-slate-100 dark:bg-spesa-subtle rounded-xl"
            >
              Mostra tutte le ricette
            </button>
          ) : (
            !readOnly && (
              <button
                type="button"
                onClick={onOpenNewForm}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white dark:text-stone-950 bg-amber-600 dark:bg-amber-500 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                <span>Aggiungi ricetta</span>
              </button>
            )
          )}
        </div>
      ) : (() => {
        const renderMobileGridCard = (recipe: RecipeRecord) => {
          const itemKey = `rec_${recipe.id}`;
          const coverUrl = recipe.photoFileKey ? photoUrls[recipe.photoFileKey] : undefined;
          const isPhotoLoading = Boolean(
            !coverUrl && recipe.photoFileKey && !missingPhotoKeys[recipe.photoFileKey]
          );
          const hasPhotoCover = Boolean(coverUrl);
          const totalMin = getRecipeTotalMinutes(recipe);
          const ingCount = countRecipeIngredients(recipe.ingredients);
          const metaLine = [
            isGroupedActive ? '' : recipe.category,
            totalMin ? formatMinutesLabel(totalMin) : '',
            ingCount > 0 ? `${ingCount} ingr.` : '',
          ]
            .filter(Boolean)
            .join(' · ');
          const initials = getRecipeInitials(recipe.title);
          const catBackdrop =
            RECIPE_CATEGORY_BACKDROP[recipe.category] || RECIPE_CATEGORY_BACKDROP.Primi;
          const catInk =
            RECIPE_CATEGORY_INITIALS_INK[recipe.category] || RECIPE_CATEGORY_INITIALS_INK.Primi;

          return (
            <article
              key={recipe.id}
              role="button"
              tabIndex={0}
              {...makeLongPressHandlers(itemKey, () => {
                if (readOnly) {
                  setActionRecipeId(recipe.id);
                } else {
                  onOpenEditForm(recipe);
                }
              })}
              onClick={() => {
                if (consumeLongPressSuppressClick()) return;
                triggerHaptic('light');
                onClearQuickPhotoError();
                setReaderRecipeId(recipe.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setReaderRecipeId(recipe.id);
                }
              }}
              className={`relative aspect-square overflow-hidden rounded-2xl border ${
                hasPhotoCover
                  ? 'border-slate-200/80 dark:border-white/[0.12] bg-stone-900'
                  : isPhotoLoading
                    ? 'border-slate-200 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-canvas'
                    : `border-slate-200/90 dark:border-spesa-border-strong ${catBackdrop}`
              } flex flex-col cursor-pointer select-none active:scale-[0.98] transition-all ${getHapticCardClass(
                itemKey
              )}`}
            >
              {renderHoldProgressBar(itemKey)}

              {hasPhotoCover ? (
                <img
                  src={coverUrl}
                  alt={recipe.title}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : !isPhotoLoading ? (
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.55),transparent_70%)] dark:bg-[radial-gradient(circle_at_50%_35%,rgba(255,255,255,0.05),transparent_70%)] pointer-events-none"
                />
              ) : null}

              {!readOnly && (
                <button
                  type="button"
                  data-no-longpress="true"
                  disabled={togglingFavId === recipe.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    void onToggleFavorite(recipe, e);
                  }}
                  aria-label={
                    recipe.favorite ? 'Rimuovi dalle preferite' : 'Segna come preferita'
                  }
                  className={`absolute top-2 right-2 z-20 w-8 h-8 rounded-full backdrop-blur-md border flex items-center justify-center shadow-xs transition-transform active:scale-95 ${
                    hasPhotoCover
                      ? 'bg-black/35 border-white/25'
                      : 'bg-white/80 dark:bg-spesa-card/80 border-slate-200/80 dark:border-white/[0.14]'
                  }`}
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      recipe.favorite
                        ? 'fill-amber-400 text-amber-400'
                        : hasPhotoCover
                          ? 'text-white/90'
                          : 'text-slate-400 dark:text-stone-400'
                    }`}
                  />
                </button>
              )}

              {hasPhotoCover ? (
                <div className="mt-auto relative z-10 bg-gradient-to-t from-black/82 via-black/48 to-transparent pt-10 px-2.5 pb-2.5 text-left pointer-events-none">
                  <h2 className="text-[13.5px] font-bold text-white leading-snug line-clamp-2 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                    {recipe.title}
                  </h2>
                  {metaLine && (
                    <p className="mt-0.5 text-[10.5px] font-medium text-white/80 truncate tabular-nums">
                      {metaLine}
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className="relative z-10 flex-1 flex items-center justify-center pt-3 px-3 pointer-events-none">
                    {isPhotoLoading ? (
                      <Loader2 className="w-6 h-6 text-slate-400 dark:text-stone-500 animate-spin opacity-70" />
                    ) : (
                      initials && (
                        <span
                          aria-hidden="true"
                          className={`text-[38px] font-extrabold tracking-tight leading-none ${catInk}`}
                        >
                          {initials}
                        </span>
                      )
                    )}
                  </div>
                  <div className="relative z-10 px-2.5 pb-2.5 pt-1 text-left shrink-0 pointer-events-none">
                    <h2 className="text-[13.5px] font-bold text-slate-900 dark:text-stone-50 leading-snug line-clamp-2">
                      {recipe.title}
                    </h2>
                    {metaLine && (
                      <p className="mt-0.5 text-[10.5px] font-medium text-slate-600/90 dark:text-stone-300/80 truncate tabular-nums">
                        {metaLine}
                      </p>
                    )}
                  </div>
                </>
              )}
            </article>
          );
        };

        const renderMobileListRow = (recipe: RecipeRecord) => {
          const itemKey = `rec_${recipe.id}`;
          const coverUrl = recipe.photoFileKey ? photoUrls[recipe.photoFileKey] : undefined;
          const totalMin = getRecipeTotalMinutes(recipe);
          const ingCount = countRecipeIngredients(recipe.ingredients);
          const metaLine = [
            isGroupedActive ? '' : recipe.category,
            recipe.servings,
            totalMin ? formatMinutesLabel(totalMin) : '',
            ingCount > 0 ? `${ingCount} ingr.` : '',
          ]
            .filter(Boolean)
            .join(' · ');

          return (
            <article
              key={recipe.id}
              role="button"
              tabIndex={0}
              {...makeLongPressHandlers(itemKey, () => {
                if (readOnly) {
                  setActionRecipeId(recipe.id);
                } else {
                  onOpenEditForm(recipe);
                }
              })}
              onClick={() => {
                if (consumeLongPressSuppressClick()) return;
                triggerHaptic('light');
                onClearQuickPhotoError();
                setReaderRecipeId(recipe.id);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setReaderRecipeId(recipe.id);
                }
              }}
              className={`relative overflow-hidden px-3 py-2.5 flex items-center gap-2.5 select-none active:bg-slate-50 dark:active:bg-spesa-subtle/60 transition-colors cursor-pointer ${getHapticCardClass(
                itemKey
              )}`}
            >
              {renderHoldProgressBar(itemKey)}

              <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-spesa-canvas overflow-hidden flex items-center justify-center shrink-0">
                {coverUrl ? (
                  <img
                    src={coverUrl}
                    alt={recipe.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <RecipeDishCoverArt
                    title={recipe.title}
                    category={recipe.category}
                    compact
                  />
                )}
              </div>

              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="text-[14px] font-bold text-slate-900 dark:text-stone-100 leading-snug line-clamp-2">
                  {recipe.title}
                </div>
                {metaLine && (
                  <div className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                    {metaLine}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-0.5 shrink-0">
                {!readOnly && (
                  <button
                    type="button"
                    data-no-longpress="true"
                    disabled={togglingFavId === recipe.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      void onToggleFavorite(recipe, e);
                    }}
                    aria-label={
                      recipe.favorite ? 'Rimuovi dalle preferite' : 'Segna come preferita'
                    }
                    className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center rounded-xl"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        recipe.favorite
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
                    setActionRecipeId(recipe.id);
                  }}
                  aria-label={`Azioni per ${recipe.title}`}
                  className="min-w-[40px] min-h-[44px] -mr-2 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl"
                >
                  <MoreHorizontal className="w-4.5 h-4.5" />
                </button>
              </div>
            </article>
          );
        };

        const renderGroupHeading = (cat: RecipeCategory, count: number) => (
          <div className="flex items-center gap-2.5 pt-1 pb-0.5 px-0.5">
            <h2 className="text-xs font-bold tracking-tight text-slate-800 dark:text-stone-100 whitespace-nowrap">
              {cat}
            </h2>
            <span className="h-px flex-1 bg-slate-200/80 dark:bg-spesa-border" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-slate-400 dark:text-stone-400 tabular-nums shrink-0">
              {count}
            </span>
          </div>
        );

        if (isGroupedActive) {
          return (
            <div className="space-y-4">
              {groupedFilteredRecipes.map((group) => (
                <section key={`m-grp-${group.category}`} className="space-y-2">
                  {renderGroupHeading(group.category, group.items.length)}
                  {layoutMode === 'grid' ? (
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map(renderMobileGridCard)}
                    </div>
                  ) : (
                    <div className="bg-white dark:bg-spesa-card/95 border border-slate-200 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden">
                      {group.items.map(renderMobileListRow)}
                    </div>
                  )}
                </section>
              ))}
            </div>
          );
        }

        if (layoutMode === 'grid') {
          return <div className="grid grid-cols-2 gap-2">{filteredRecipes.map(renderMobileGridCard)}</div>;
        }

        return (
          <div className="bg-white dark:bg-spesa-card/95 border border-slate-200 dark:border-spesa-border-strong rounded-2xl divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden">
            {filteredRecipes.map(renderMobileListRow)}
          </div>
        );
      })()}

      {filterSheetNode}
      {settingsSheetNode}
      {actionSheetNode}
      {readerSheetNode}
      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
    </div>
  );
}
