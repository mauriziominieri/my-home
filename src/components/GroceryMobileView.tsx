import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowUp,
  Beef,
  BellRing,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  EyeOff,
  History,
  Layers,
  LayoutGrid,
  List,
  Minus,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Ticket,
  Trash2,
  Utensils,
  X,
} from 'lucide-react';
import { GroceryMeatFishState, GroceryProduct, SupermarketId } from '../types/home';
import {
  buildOptionSelectionToken,
  buildVariantSelectionKey,
  CartGroceryItem,
  compareGroceryCategories,
  computeButcherCycleStatus,
  findClassicVariantForProduct,
  findProductOptionEntry,
  formatPackWeightLabel,
  getCatalogCartStatus,
  getEffectiveCheckoutUnitPrice,
  getGroceryIncompleteStores,
  getGroceryPlacePrices,
  getStorePackKg,
  getVariantFormats,
  GroceryShoppingListCloudState,
  GroceryVariantDisplayMode,
  hasExplicitCheckoutPackPrice,
  isCartLineCheckoutPriceUnknown,
  isDefaultMeasureUnit,
  isItemLiquid,
  isLiquidGroceryProduct,
  isNonFoodGroceryItem,
  isQuickNameInCart,
  isWeighableLooseItem,
  listProductValidOptionEntries,
  MEAL_VOUCHER_MAX_COUNT,
  MealVoucherBreakdown,
  normalizeGroceryCategory,
  parseOptionSelectionToken,
  ProductOptionSelectionEntry,
  QuickGroceryItem,
  resolveBestFormatEntriesForVariant,
  resolveGroceryProductBestFormatsView,
  resolveGroceryProductVariantView,
  SeparateProductOrigin,
  VirtualBrandGroup,
} from '../utils/carGroceryStore';
import {
  areGroceryNamesEquivalent,
  formatGroceryProductName,
  inferNonFoodDefaults,
  isExplicitNonFoodName,
  normalizeGroceryText,
  runSmartGrocerySearch,
  SmartSearchMatchMeta,
} from '../utils/grocerySmartSearch';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import {
  CartFlightSourceRect,
  getElementRectSnapshot,
  useCartFlight,
} from './CartFlightOverlay';
import {
  BestSupermarketInfo,
  GroceryPriceFilterMode,
  GroceryRemoteAlert,
  GroceryUndoBanner,
  GroceryWeighTarget,
  RecentRemovedGroceryEntry,
  UndoCountdownSeconds,
} from './GroceryView';
import { GroceryMeatFishSection } from './GroceryMeatFishSection';
import { GroceryProductArt } from './GroceryProductArt';
import { compareSortValues, SortState } from './SortableHeader';
import { getCustomStoreTone, SupermarketLogo } from './SupermarketLogo';
import { SwipeableSheet } from './SwipeableSheet';

type MobileGroceryLayoutMode = 'grid' | 'list';
type GrocerySortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';

const MOBILE_LAYOUT_STORAGE_KEY = 'myhome_grocery_mobile_layout_v1';
const MOBILE_GROUPED_STORAGE_KEY = 'myhome_grocery_mobile_grouped_v4';

interface StoreMetaInfo {
  label: string;
  colorClass: string;
  badgeClass: string;
  cardBorderActiveClass: string;
  cardTintActiveClass: string;
  bannerAccentClass: string;
}

interface GroceryMobileViewProps {
  products: GroceryProduct[];
  displayProducts?: GroceryProduct[];
  separateOriginById?: Map<string, SeparateProductOrigin>;
  brandGroupByDisplayId?: Map<string, VirtualBrandGroup>;
  variantDisplayMode?: GroceryVariantDisplayMode;
  onChangeVariantDisplayMode?: (mode: GroceryVariantDisplayMode) => void;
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
  missingKgPricesCount: number;
  nonFoodCount: number;
  onlyShoppingList: boolean;
  onToggleOnlyShoppingList: () => void;
  excludeNonFoodInList: boolean;
  onToggleExcludeNonFoodInList: () => void;
  hiddenNonFoodInListCount: number;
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
  onOpenNewFormWithPrefill: (prefillName: string, quickId?: string, cartId?: string) => void;
  onOpenEditForm: (
    item: GroceryProduct,
    options?: {
      focusMissingPrice?: boolean;
      initialVariantId?: string;
      onAfterClose?: (reason: 'dismiss' | 'save' | 'delete') => void;
    }
  ) => void;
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
  lastTouchedAt?: Record<string, number>;
  quantities?: Record<string, number>;
  pieceCounts?: Record<string, number>;
  weighedPrices?: Record<string, number>;
  variantSelections?: Record<string, string[]>;
  variantQuantities?: Record<string, number>;
  cartItems?: CartGroceryItem[];
  onSetItemQuantity?: (itemId: string, nextQty: number) => void;
  onToggleVariantShoppingList?: (
    item: GroceryProduct,
    variantId: string,
    options?: { moveToCart?: boolean; alsoRemoveTokens?: string[] }
  ) => void;
  onToggleVariantCart?: (item: GroceryProduct, variantId: string) => void;
  onEnsureVariantInShoppingList?: (item: GroceryProduct, variantId: string) => void;
  onSetVariantQuantity?: (productId: string, variantId: string, nextQty: number) => void;
  activeCatalogVariants?: Record<string, string>;
  onSelectCatalogVariant?: (productId: string, variantId: string) => void;
  onOpenWeighModal?: (target: GroceryWeighTarget) => void;
  onSetCartItemQuantity?: (cartId: string, nextQty: number) => void;
  onReturnCartItemToList?: (cartId: string) => void;
  onRemoveFromCart?: (cartId: string) => void;
  onClearCart?: () => void;
  voucherByStore?: {
    optimal: MealVoucherBreakdown;
    ins: MealVoucherBreakdown;
    md: MealVoucherBreakdown;
    conad: MealVoucherBreakdown;
  };
  activeVoucherBreakdown?: MealVoucherBreakdown;
  mealVoucherSourceLabel?: string | null;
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
  spesaSection?: 'supermarkets' | 'meat_fish';
  onChangeSpesaSection?: (section: 'supermarkets' | 'meat_fish') => void;
  meatFishState?: GroceryMeatFishState;
  onUpdateMeatFishState?: (nextState: GroceryMeatFishState) => void;
  hideCartAndVouchers?: boolean;
  onChangeHideCartAndVouchers?: (next: boolean) => void;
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
  { key: 'category', shortLabel: 'Categoria', label: 'Categoria', defaultDir: 'asc', ascLabel: 'Ordine', descLabel: 'Inverso' },
];

function getGridCardNameLayout(name: string, compactTile = false): {
  textClass: string;
  compact: boolean;
} {
  const len = name.trim().length;
  if (compactTile) {
    if (len >= 26) {
      return {
        textClass: 'text-[10.5px] leading-[1.14] tracking-[-0.01em]',
        compact: true,
      };
    }
    if (len >= 19) {
      return {
        textClass: 'text-[11.5px] leading-[1.15]',
        compact: true,
      };
    }
    return {
      textClass: 'text-[12.5px] leading-tight',
      compact: false,
    };
  }
  if (len >= 25) {
    return {
      textClass: 'text-[11px] leading-[1.15] tracking-[-0.01em]',
      compact: true,
    };
  }
  if (len >= 19) {
    return {
      textClass: 'text-[12px] leading-[1.16]',
      compact: false,
    };
  }
  return {
    textClass: 'text-[13.5px] leading-[1.2]',
    compact: false,
  };
}

export function GroceryMobileView({
  products,
  displayProducts,
  separateOriginById,
  brandGroupByDisplayId,
  variantDisplayMode = 'grouped',
  onChangeVariantDisplayMode,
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
  missingKgPricesCount,
  nonFoodCount,
  onlyShoppingList,
  onToggleOnlyShoppingList,
  excludeNonFoodInList,
  onToggleExcludeNonFoodInList,
  hiddenNonFoodInListCount,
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
  recentRemoved,
  remoteAlert,
  onDismissRemoteAlert,
  pushSubscribedHere,
  onOpenSyncModal,
  lastBoughtAt,
  lastTouchedAt,
  quantities,
  pieceCounts,
  weighedPrices,
  variantSelections,
  variantQuantities,
  cartItems,
  onSetItemQuantity,
  onToggleVariantShoppingList,
  onToggleVariantCart,
  onEnsureVariantInShoppingList,
  onSetVariantQuantity,
  activeCatalogVariants,
  onSelectCatalogVariant,
  onSetCartItemQuantity,
  onOpenWeighModal,
  onReturnCartItemToList,
  onRemoveFromCart,
  onClearCart,
  activeVoucherBreakdown,
  mealVoucherSourceLabel = null,
  storeMeta,
  getBestSupermarkets,
  formatPriceEur,
  formatCustomUnit,
  inferCategory,
  spesaSection = 'supermarkets',
  onChangeSpesaSection,
  meatFishState,
  onUpdateMeatFishState,
  hideCartAndVouchers = false,
  onChangeHideCartAndVouchers,
}: GroceryMobileViewProps) {
  const [layoutMode, setLayoutMode] = useState<MobileGroceryLayoutMode>(() =>
    getAppSettings().spesaMobileLayout
  );
  const [groupByCategory, setGroupByCategory] = useState<boolean>(
    () => getAppSettings().spesaMobileGroupByCategory
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const groupByCategoryRef = useRef(groupByCategory);
  groupByCategoryRef.current = groupByCategory;
  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.spesaMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.spesaMobileLayout);
      }
      if (nextSettings.spesaMobileGroupByCategory !== groupByCategoryRef.current) {
        setGroupByCategory(nextSettings.spesaMobileGroupByCategory);
      }
    });
  }, []);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [storePickerOpen, setStorePickerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [isClosingSearch, setIsClosingSearch] = useState(false);
  const meatFishToBuyBadgeCount = useMemo(
    () => (meatFishState ? meatFishState.fishItems.length : 0),
    [meatFishState]
  );
  const butcherCycleDue = useMemo(
    () => Boolean(meatFishState && computeButcherCycleStatus(meatFishState)?.isDue),
    [meatFishState]
  );
  const [recentListExpanded, setRecentListExpanded] = useState(false);
  const [notInListExpanded, setNotInListExpanded] = useState(false);
  const autoExpandedCatalogRef = useRef(false);
  useEffect(() => {
    if (
      priceFilter === 'missing_any' ||
      priceFilter === 'missing_kg' ||
      priceFilter === 'no_prices' ||
      priceFilter === 'non_food'
    ) {
      if (!notInListExpanded) {
        autoExpandedCatalogRef.current = true;
        setNotInListExpanded(true);
      }
    } else if (autoExpandedCatalogRef.current) {
      autoExpandedCatalogRef.current = false;
      setNotInListExpanded(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priceFilter]);
  const [voucherDetailsOpen, setVoucherDetailsOpen] = useState(false);
  const [cartListOpen, setCartListOpen] = useState(false);
  const [confirmClearCart, setConfirmClearCart] = useState(false);
  const [expandedCartMenuId, setExpandedCartMenuId] = useState<string | null>(null);
  useEffect(() => {
    if (!confirmClearCart) return;
    const timer = window.setTimeout(() => setConfirmClearCart(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmClearCart]);
  useEffect(() => {
    if ((cartItems?.length ?? 0) === 0) {
      setCartListOpen(false);
      setConfirmClearCart(false);
      setExpandedCartMenuId(null);
    } else if (!cartListOpen) {
      setConfirmClearCart(false);
      setExpandedCartMenuId(null);
    }
  }, [cartListOpen, cartItems?.length]);
  const productsRef = useRef(products);
  productsRef.current = products;
  const productsById = useMemo(
    () => new Map(products.map((p) => [p.id, p])),
    [products]
  );
  const effectiveDisplayProducts = displayProducts ?? products;
  const [flavorPickerProductId, setFlavorPickerProductId] = useState<string | null>(null);
  const [flavorPickerFromToBuy, setFlavorPickerFromToBuy] = useState(false);
  const [flavorPickerActiveVariantId, setFlavorPickerActiveVariantId] = useState<string | null>(null);
  const openFlavorPicker = (
    product: GroceryProduct,
    fromToBuy = false,
    initialVariantId?: string | null
  ) => {
    if (searchOpenRef.current) {
      submittedKeepOpenRef.current = true;
      kbOpenedDuringSearchRef.current = false;
      if (blurCloseTimerRef.current !== null) {
        window.clearTimeout(blurCloseTimerRef.current);
        blurCloseTimerRef.current = null;
      }
      if (searchInputRef.current && document.activeElement === searchInputRef.current) {
        searchInputRef.current.blur();
      }
      scheduleResetLockedMobileViewportScroll();
    }
    setFlavorPickerFromToBuy(fromToBuy);
    setFlavorPickerProductId(product.id);
    setFlavorPickerActiveVariantId(
      initialVariantId ?? product.variants?.[0]?.id ?? null
    );
  };
  const closeFlavorPicker = () => {
    setFlavorPickerProductId(null);
    setFlavorPickerFromToBuy(false);
    setFlavorPickerActiveVariantId(null);
  };
  const restoreFlavorPicker = (
    productId: string,
    fromToBuy: boolean,
    initialVariantId?: string | null
  ) => {
    const liveProd = productsRef.current.find((p) => p.id === productId);
    if (!liveProd) return;
    openFlavorPicker(liveProd, fromToBuy, initialVariantId);
  };
  const flavorPickerProduct = flavorPickerProductId
    ? (productsById.get(flavorPickerProductId) ?? null)
    : null;
  useEffect(() => {
    if (!flavorPickerProductId) return;
    if (variantDisplayMode === 'separate') {
      closeFlavorPicker();
      return;
    }
    const liveProd = productsById.get(flavorPickerProductId);
    if (!liveProd || (liveProd.variants?.length ?? 0) < 2) {
      closeFlavorPicker();
    }
  }, [flavorPickerProductId, productsById, variantDisplayMode]);

  const [brandPickerGroupId, setBrandPickerGroupId] = useState<string | null>(null);
  const openBrandPicker = (groupId: string) => {
    if (searchOpenRef.current) {
      submittedKeepOpenRef.current = true;
      kbOpenedDuringSearchRef.current = false;
      if (blurCloseTimerRef.current !== null) {
        window.clearTimeout(blurCloseTimerRef.current);
        blurCloseTimerRef.current = null;
      }
      if (searchInputRef.current && document.activeElement === searchInputRef.current) {
        searchInputRef.current.blur();
      }
      scheduleResetLockedMobileViewportScroll();
    }
    setBrandPickerGroupId(groupId);
  };
  const closeBrandPicker = () => {
    setBrandPickerGroupId(null);
  };
  const brandPickerGroup = brandPickerGroupId
    ? (brandGroupByDisplayId?.get(brandPickerGroupId) ?? null)
    : null;
  useEffect(() => {
    if (!brandPickerGroupId) return;
    if (variantDisplayMode === 'separate' || !brandGroupByDisplayId?.has(brandPickerGroupId)) {
      closeBrandPicker();
    }
  }, [brandPickerGroupId, brandGroupByDisplayId, variantDisplayMode]);

  const getBrandGroupStats = (group: VirtualBrandGroup) => {
    const total = group.members.length;
    let inListCount = 0;
    let inCartCount = 0;
    for (const m of group.members) {
      if (m.product.inShoppingList) inListCount++;
      if (getCatalogCartStatus(m.product, cartItems).isFullyInCart) inCartCount++;
    }
    const isFullyInCart = total > 0 && inCartCount === total;
    const badgeLabel = isFullyInCart
      ? 'Nel carrello'
      : inListCount > 0
        ? `${inListCount}/${total} in lista`
        : `${total} marche`;
    return { total, inListCount, inCartCount, isFullyInCart, badgeLabel };
  };

  const getSelectedOptionCountForProduct = (product: GroceryProduct): number => {
    const rawSel = variantSelections?.[product.id] ?? [];
    if (rawSel.length === 0) return 0;
    const hasMultiVariants = (product.variants?.length ?? 0) >= 2;
    const matched = new Set<string>();
    for (const tok of rawSel) {
      const entry = findProductOptionEntry(product, tok);
      if (entry) {
        matched.add(hasMultiVariants && entry.variantId ? entry.variantId : entry.token);
      }
    }
    return matched.size;
  };

  const getProductOptionBadgeLabel = (
    product: GroceryProduct,
    selectedCount: number,
    _compact = false,
    inCartCount = 0
  ): string | null => {
    if (variantDisplayMode === 'separate') return null;
    const variants = product.variants ?? [];
    const vLen = variants.length;
    if (vLen < 2) return null;
    if (inCartCount >= vLen) {
      return 'Nel carrello';
    }
    if (selectedCount > 0 && inCartCount > 0) {
      return `${selectedCount}/${vLen} in lista · ${inCartCount} carrello`;
    }
    if (selectedCount > 0) {
      return `${selectedCount}/${vLen} in lista`;
    }
    if (inCartCount > 0) {
      return `${inCartCount}/${vLen} nel carrello`;
    }
    return `${vLen} varianti`;
  };

  const resolveOptionVariantId = (
    product: GroceryProduct,
    variantIdOverride?: string | null
  ): string | undefined => {
    const variants = product.variants ?? [];
    if (variants.length === 0) return undefined;
    if (variantIdOverride !== undefined) {
      if (variantIdOverride) {
        const matched = variants.find((v) => v.id === variantIdOverride);
        if (matched) return matched.id;
      }
      return variants[0].id;
    }
    return variants[0].id;
  };

  const resolveDisplayProductForCatalog = (
    product: GroceryProduct,
    variantIdOverride?: string | null
  ): GroceryProduct => {
    const varId = resolveOptionVariantId(product, variantIdOverride);
    const varFormats = getVariantFormats(product, varId);
    if ((product.variants?.length ?? 0) === 0 && varFormats.length === 0) {
      return product;
    }
    if (varFormats.length >= 2) {
      return resolveGroceryProductBestFormatsView(product, varId);
    }
    return resolveGroceryProductVariantView(product, varId, varFormats[0]?.id);
  };

  const getProductArtOptionNotes = (
    product: GroceryProduct,
    variantIdOverride?: string | null
  ): string | undefined => {
    const targetVarId = resolveOptionVariantId(product, variantIdOverride);
    const activeVar = targetVarId
      ? product.variants?.find((v) => v.id === targetVarId) ?? product.variants?.[0]
      : undefined;
    return [product.brand, activeVar?.label, product.notes].filter(Boolean).join(' ') || undefined;
  };

  const getDefaultInitialOptionArgs = (
    product: GroceryProduct,
    variantIdOverride?: string | null
  ) => {
    if (variantDisplayMode === 'separate') {
      return {};
    }
    const varId = resolveOptionVariantId(product, variantIdOverride);
    return {
      ...(varId ? { initialVariantId: varId } : {}),
    };
  };
  const [mobileQuery, setMobileQuery] = useState('');
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const searchPortalRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchOpenRef = useRef<boolean>(false);
  searchOpenRef.current = searchOpen && !isClosingSearch;
  const closeAnimTimerRef = useRef<number | null>(null);
  const kbOpenedDuringSearchRef = useRef<boolean>(false);
  const submittedKeepOpenRef = useRef<boolean>(false);
  const pushedHistoryStateRef = useRef<boolean>(false);
  const ignoringPopstateCountRef = useRef<number>(0);
  const pointerInSheetTimerRef = useRef<number | null>(null);
  const pointerInSheetRef = useRef<boolean>(false);
  const blurCloseTimerRef = useRef<number | null>(null);
  const toBuySectionRef = useRef<HTMLElement | null>(null);
  const toBuyItemsListRef = useRef<HTMLDivElement | null>(null);
  const recentSectionRef = useRef<HTMLElement | null>(null);
  const catalogSectionRef = useRef<HTMLElement | null>(null);
  const voucherCardRef = useRef<HTMLDivElement | null>(null);
  const cartHeaderBtnRef = useRef<HTMLButtonElement | null>(null);
  const [cartPulseKind, setCartPulseKind] = useState<'catch' | 'release' | null>(null);
  const cartLandingPulseTimerRef = useRef<number | null>(null);
  const { launchCartFlight, flightPortal } = useCartFlight();
  useEffect(() => {
    return () => {
      if (cartLandingPulseTimerRef.current !== null) {
        window.clearTimeout(cartLandingPulseTimerRef.current);
      }
    };
  }, []);
  const triggerCartPulse = (kind: 'catch' | 'release') => {
    if (cartLandingPulseTimerRef.current !== null) {
      window.clearTimeout(cartLandingPulseTimerRef.current);
    }
    setCartPulseKind(null);
    window.requestAnimationFrame(() => {
      setCartPulseKind(kind);
      cartLandingPulseTimerRef.current = window.setTimeout(() => {
        setCartPulseKind(null);
        cartLandingPulseTimerRef.current = null;
      }, 480);
    });
  };
  const triggerCartLandingPulse = () => triggerCartPulse('catch');
  const triggerCartReleasePulse = () => triggerCartPulse('release');
  const getMobileCartDestRect = (): DOMRect | null => {
    const btn = cartHeaderBtnRef.current;
    if (btn) return btn.getBoundingClientRect();
    const card = voucherCardRef.current;
    if (card) {
      const r = card.getBoundingClientRect();
      return new DOMRect(r.left, Math.max(48, r.bottom - 38), r.width, 36);
    }
    const sec = toBuySectionRef.current;
    return sec ? sec.getBoundingClientRect() : null;
  };
  const findMobileToBuyTargetEl = (
    productId?: string,
    itemName?: string,
    variantId?: string
  ): HTMLElement | null => {
    if (typeof document === 'undefined') return null;
    const scope: ParentNode = toBuyItemsListRef.current ?? document;
    const candidates = Array.from(
      scope.querySelectorAll<HTMLElement>('[data-tobuy-key], [data-tobuy-name]')
    );
    if (productId && variantId) {
      const exactKey = `cat-${productId}::${variantId}`;
      const exactNode = candidates.find(
        (node) => node.getAttribute('data-tobuy-key') === exactKey
      );
      if (exactNode) {
        const r = exactNode.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return exactNode;
      }
    }
    if (productId) {
      const directKey = `cat-${productId}`;
      const varPrefix = `cat-${productId}::`;
      const prodNode = candidates.find((node) => {
        const keyAttr = node.getAttribute('data-tobuy-key') || '';
        return keyAttr === directKey || keyAttr.startsWith(varPrefix);
      });
      if (prodNode) {
        const r = prodNode.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return prodNode;
      }
    }
    const normName = itemName ? normalizeGroceryText(itemName) : '';
    if (normName) {
      const expectedNameKey = `name-${normName}`;
      const nameNode = candidates.find((node) => {
        const nameAttr = node.getAttribute('data-tobuy-name') || '';
        return nameAttr === expectedNameKey;
      });
      if (nameNode) {
        const r = nameNode.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) return nameNode;
      }
    }
    return null;
  };
  const getMobileToBuyDestRect = (
    productId?: string,
    itemName?: string,
    variantId?: string
  ): DOMRect | null => {
    const matchedEl = findMobileToBuyTargetEl(productId, itemName, variantId);
    if (matchedEl) {
      const r = matchedEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    const listBox = toBuyItemsListRef.current;
    if (listBox) {
      const r = listBox.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    const card = voucherCardRef.current;
    if (card) {
      const r = card.getBoundingClientRect();
      return new DOMRect(r.left, r.bottom + 20, r.width, 84);
    }
    const sec = toBuySectionRef.current;
    return sec ? sec.getBoundingClientRect() : null;
  };
  const getMobileCatalogDestRect = (
    productId?: string,
    itemName?: string,
    variantId?: string
  ): DOMRect | null => {
    if (typeof document !== 'undefined') {
      const candidates = Array.from(
        document.querySelectorAll<HTMLElement>('[data-catalog-key], [data-catalog-name]')
      );
      if (productId && variantId) {
        const exactKey = `cat-${productId}::${variantId}`;
        const exactNode = candidates.find(
          (node) => node.getAttribute('data-catalog-key') === exactKey
        );
        if (exactNode) {
          const r = exactNode.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
      if (productId) {
        const directKey = `cat-${productId}`;
        const varPrefix = `cat-${productId}::`;
        const prodNode = candidates.find((node) => {
          const keyAttr = node.getAttribute('data-catalog-key') || '';
          return keyAttr === directKey || keyAttr.startsWith(varPrefix);
        });
        if (prodNode) {
          const r = prodNode.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
      const normName = itemName ? normalizeGroceryText(itemName) : '';
      if (normName) {
        const expectedNameKey = `name-${normName}`;
        const nameNode = candidates.find((node) => {
          const nameAttr = node.getAttribute('data-catalog-name') || '';
          return nameAttr === expectedNameKey;
        });
        if (nameNode) {
          const r = nameNode.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
    }
    const recentSec = recentSectionRef.current;
    if (recentSec) {
      const r = recentSec.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return new DOMRect(r.left, r.top + 8, r.width, Math.min(84, r.height));
      }
    }
    const catSec = catalogSectionRef.current;
    if (catSec) {
      const r = catSec.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return new DOMRect(r.left, r.top + 8, r.width, Math.min(84, r.height));
      }
    }
    const sec = toBuySectionRef.current;
    if (sec) {
      const r = sec.getBoundingClientRect();
      return new DOMRect(r.left, Math.min(window.innerHeight - 96, r.bottom + 24), r.width, 64);
    }
    return null;
  };
  const triggerMobileToBuyPop = (productId?: string, itemName?: string, variantId?: string) => {
    const targetEl = findMobileToBuyTargetEl(productId, itemName, variantId);
    const landKey =
      targetEl?.dataset.tobuyKey ||
      targetEl?.dataset.tobuyName ||
      (productId
        ? variantId
          ? `cat-${productId}::${variantId}`
          : `cat-${productId}`
        : itemName
          ? `name-${normalizeGroceryText(itemName)}`
          : '');
    if (!landKey) return;
    setRecentBgAddedKey(landKey);
    if (recentBgTimerRef.current !== null) {
      window.clearTimeout(recentBgTimerRef.current);
    }
    recentBgTimerRef.current = window.setTimeout(() => {
      setRecentBgAddedKey(null);
    }, 1150);
  };
  const triggerMobileCartFlight = (opts: {
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    sourceRect: CartFlightSourceRect | null;
  }) => {
    if (!opts.sourceRect || hideCartAndVouchers) return;
    launchCartFlight({
      mode: 'add',
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: opts.sourceRect,
      getDestRect: getMobileCartDestRect,
      onLand: triggerCartLandingPulse,
    });
  };
  const triggerMobileToListFlight = (opts: {
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    productId?: string;
    variantId?: string;
    sourceRect: CartFlightSourceRect | null;
  }) => {
    if (!opts.sourceRect) return;
    launchCartFlight({
      mode: 'toList',
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: opts.sourceRect,
      getDestRect: () => getMobileToBuyDestRect(opts.productId, opts.name, opts.variantId),
      onLand: () => triggerMobileToBuyPop(opts.productId, opts.name, opts.variantId),
    });
  };
  const triggerMobileToCatalogFlight = (opts: {
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    productId?: string;
    variantId?: string;
    sourceRect: CartFlightSourceRect | null;
  }) => {
    if (!opts.sourceRect) return;
    launchCartFlight({
      mode: 'toCatalog',
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: opts.sourceRect,
      getDestRect: () => getMobileCatalogDestRect(opts.productId, opts.name, opts.variantId),
    });
  };
  const triggerMobileCartExitFlight = (opts: {
    mode: 'return' | 'remove';
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    productId?: string;
    variantId?: string;
    sourceRect: CartFlightSourceRect | null;
    delayMs?: number;
  }) => {
    const fallbackRect = opts.sourceRect ?? getElementRectSnapshot(cartHeaderBtnRef.current);
    if (!fallbackRect) return;
    triggerCartReleasePulse();
    launchCartFlight({
      mode: opts.mode,
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: fallbackRect,
      delayMs: opts.delayMs,
      getDestRect: () => getMobileToBuyDestRect(opts.productId, opts.name, opts.variantId),
      ...(opts.mode === 'return'
        ? {
            onLand: () => triggerMobileToBuyPop(opts.productId, opts.name, opts.variantId),
          }
        : {}),
    });
  };
  const searchSheetRef = useRef<HTMLDivElement | null>(null);
  const pendingBgScrollRef = useRef<{ key: string; nameKey: string } | null>(null);
  const recentBgTimerRef = useRef<number | null>(null);
  const [recentBgAddedKey, setRecentBgAddedKey] = useState<string | null>(null);
  const idleSearchFormRef = useRef<HTMLDivElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef<number>(0);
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
      if (closeAnimTimerRef.current !== null) {
        window.clearTimeout(closeAnimTimerRef.current);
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
    updateAppSettings({ spesaMobileLayout: next });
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
    updateAppSettings({ spesaMobileGroupByCategory: next });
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

  // Sync visualViewport & Android hardware/gesture Back (popstate / keyboard dismiss) while search is open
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

    const handlePopState = () => {
      if (ignoringPopstateCountRef.current > 0) {
        ignoringPopstateCountRef.current -= 1;
        return;
      }
      if (searchOpenRef.current) {
        closeMobileSearch({ fromPopstate: true });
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
      const kbHeight = window.innerHeight - vv.height;
      const kbOpen = kbHeight > 100;
      portalEl.style.top = `${top}px`;
      portalEl.style.height = `${height}px`;
      portalEl.dataset.kb = kbOpen ? '1' : '0';

      if (kbOpen) {
        kbOpenedDuringSearchRef.current = true;
        if (blurCloseTimerRef.current !== null) {
          window.clearTimeout(blurCloseTimerRef.current);
          blurCloseTimerRef.current = null;
        }
      } else if (
        kbOpenedDuringSearchRef.current &&
        kbHeight <= 60 &&
        searchOpenRef.current &&
        !submittedKeepOpenRef.current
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
      openMobileSearch();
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

  function markPointerInSheet() {
    pointerInSheetRef.current = true;
    if (pointerInSheetTimerRef.current !== null) {
      window.clearTimeout(pointerInSheetTimerRef.current);
    }
    pointerInSheetTimerRef.current = window.setTimeout(() => {
      pointerInSheetRef.current = false;
      pointerInSheetTimerRef.current = null;
    }, 350);
  }

  function openMobileSearch() {
    if (closeAnimTimerRef.current !== null) {
      window.clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }
    if (blurCloseTimerRef.current !== null) {
      window.clearTimeout(blurCloseTimerRef.current);
      blurCloseTimerRef.current = null;
    }
    kbOpenedDuringSearchRef.current = false;
    submittedKeepOpenRef.current = false;
    setIsClosingSearch(false);
    setDragOffsetY(0);
    setIsDragging(false);
    searchOpenRef.current = true;
    setSearchOpen(true);

    if (typeof window !== 'undefined' && !pushedHistoryStateRef.current) {
      try {
        const baseState =
          window.history.state && typeof window.history.state === 'object'
            ? window.history.state
            : {};
        window.history.pushState({ ...baseState, __grocerySearchOpen: true }, '');
        pushedHistoryStateRef.current = true;
      } catch {
        // ignore history errors
      }
    }
  }

  function activateSearchFromClick(e: React.MouseEvent<HTMLDivElement>) {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[aria-label="Svuota ricerca"]')) return;
    if (searchOpen && !isClosingSearch) {
      const input = searchInputRef.current;
      if (input && document.activeElement !== input) {
        submittedKeepOpenRef.current = false;
        kbOpenedDuringSearchRef.current = false;
        input.focus({ preventScroll: true });
        try {
          const len = input.value.length;
          input.setSelectionRange(len, len);
        } catch {
          // ignore selection errors on unsupported input types
        }
      }
      return;
    }
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    openMobileSearch();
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

  function closeMobileSearch(options?: { immediate?: boolean; fromPopstate?: boolean }) {
    if (isClosingSearch && !options?.immediate) return;
    if (closeAnimTimerRef.current !== null) {
      window.clearTimeout(closeAnimTimerRef.current);
      closeAnimTimerRef.current = null;
    }
    if (blurCloseTimerRef.current !== null) {
      window.clearTimeout(blurCloseTimerRef.current);
      blurCloseTimerRef.current = null;
    }
    if (pointerInSheetTimerRef.current !== null) {
      window.clearTimeout(pointerInSheetTimerRef.current);
      pointerInSheetTimerRef.current = null;
    }
    pointerInSheetRef.current = false;
    kbOpenedDuringSearchRef.current = false;
    submittedKeepOpenRef.current = false;
    searchOpenRef.current = false;
    pendingBgScrollRef.current = null;
    searchInputRef.current?.blur();
    scheduleResetLockedMobileViewportScroll();
    setIsDragging(false);

    if (options?.fromPopstate) {
      pushedHistoryStateRef.current = false;
    } else if (pushedHistoryStateRef.current && typeof window !== 'undefined') {
      pushedHistoryStateRef.current = false;
      try {
        const currentState = window.history.state as { __grocerySearchOpen?: boolean } | null;
        if (currentState?.__grocerySearchOpen) {
          ignoringPopstateCountRef.current += 1;
          window.history.back();
        }
      } catch {
        // ignore history errors
      }
    }

    if (options?.immediate) {
      setIsClosingSearch(false);
      setDragOffsetY(0);
      setSearchOpen(false);
      return;
    }

    const slideDistance = Math.max(340, (searchSheetRef.current?.offsetHeight || 260) + 72);
    setIsClosingSearch(true);
    setDragOffsetY(slideDistance);
    closeAnimTimerRef.current = window.setTimeout(() => {
      closeAnimTimerRef.current = null;
      setSearchOpen(false);
      setIsClosingSearch(false);
      setDragOffsetY(0);
    }, 200);
  }

  function handleMobileSearchSubmit() {
    if (mobileQuery.trim()) {
      submittedKeepOpenRef.current = true;
      kbOpenedDuringSearchRef.current = false;
    }
    searchInputRef.current?.blur();
    if (!mobileQuery.trim()) {
      closeMobileSearch();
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

  // Split top "Da comprare" items while keeping the full filtered catalog visible below
  const inListProducts = useMemo(
    () => filteredProducts.filter((p) => p.inShoppingList),
    [filteredProducts]
  );
  const catalogProducts = filteredProducts;

  // Show quick items in "Da comprare" (including synced quick items on read-only devices)
  const visibleQuickItems = useMemo(() => {
    return filteredQuickItems;
  }, [filteredQuickItems]);

  const catalogToBuyCount = useMemo(() => {
    let total = 0;
    for (const p of inListProducts) {
      const bGroup = brandGroupByDisplayId?.get(p.id);
      if (bGroup) {
        for (const m of bGroup.members) {
          if (!m.product.inShoppingList) continue;
          const mTokens = new Set<string>();
          for (const tok of variantSelections?.[m.product.id] ?? []) {
            const entry = findProductOptionEntry(m.product, tok);
            if (entry) mTokens.add(entry.token);
          }
          total += mTokens.size > 0 ? mTokens.size : 1;
        }
        continue;
      }
      if (separateOriginById?.has(p.id)) {
        total += 1;
        continue;
      }
      const matchedTokens = new Set<string>();
      for (const tok of variantSelections?.[p.id] ?? []) {
        const entry = findProductOptionEntry(p, tok);
        if (entry) matchedTokens.add(entry.token);
      }
      total += matchedTokens.size > 0 ? matchedTokens.size : 1;
    }
    return total;
  }, [inListProducts, variantSelections, separateOriginById, brandGroupByDisplayId]);

  const toBuyTotalCount = catalogToBuyCount + visibleQuickItems.length;
  const toBuyTotalCountRef = useRef(toBuyTotalCount);
  toBuyTotalCountRef.current = toBuyTotalCount;

  useEffect(() => {
    if (!searchOpen || toBuyTotalCountRef.current === 0) return;
    const timer = window.setTimeout(() => {
      const sectionEl = toBuySectionRef.current;
      if (!sectionEl) return;
      const scrollParent = sectionEl.closest('main');
      if (scrollParent && scrollParent.scrollHeight > scrollParent.clientHeight + 2) {
        const parentRect = scrollParent.getBoundingClientRect();
        const sectionRect = sectionEl.getBoundingClientRect();
        const offset = sectionRect.top - parentRect.top;
        if (offset > 16) {
          scrollParent.scrollBy({ top: offset - 8, behavior: 'smooth' });
        }
      }
    }, 90);
    return () => window.clearTimeout(timer);
  }, [searchOpen]);

  const isGroupedActive = groupByCategory && selectedCategory === 'all';
  const categoryGroupDesc = sort.key === 'category' && sort.dir === 'desc';

  const groupProductsByCategory = (list: GroceryProduct[]) => {
    const map = new Map<string, GroceryProduct[]>();
    for (const item of list) {
      const cat = normalizeGroceryCategory(item.category, item.name);
      const bucket = map.get(cat);
      if (bucket) {
        bucket.push(item);
      } else {
        map.set(cat, [item]);
      }
    }
    return Array.from(map.entries()).sort(([catA], [catB]) =>
      compareGroceryCategories(catA, catB, categoryGroupDesc ? 'desc' : 'asc')
    );
  };

  type ToBuyVariantContext = {
    baseProduct: GroceryProduct;
    variantId: string;
    variantLabel: string;
    artLabel?: string;
  };

  type ToBuyEntry =
    | {
        kind: 'catalog';
        key: string;
        product: GroceryProduct;
        variantContext?: ToBuyVariantContext;
      }
    | { kind: 'quick'; key: string; quickItem: QuickGroceryItem };

  const compareToBuyEntries = (a: ToBuyEntry, b: ToBuyEntry): number => {
    if (bestStoreFilter !== 'all') {
      const winA =
        a.kind === 'catalog' && getBestSupermarkets(a.product).bestIds.includes(bestStoreFilter);
      const winB =
        b.kind === 'catalog' && getBestSupermarkets(b.product).bestIds.includes(bestStoreFilter);
      if (winA !== winB) return winA ? -1 : 1;
    }

    const nameA = a.kind === 'catalog' ? a.product.name : a.quickItem.name;
    const nameB = b.kind === 'catalog' ? b.product.name : b.quickItem.name;
    const catA = normalizeGroceryCategory(
      a.kind === 'catalog' ? a.product.category : a.quickItem.category,
      nameA
    );
    const catB = normalizeGroceryCategory(
      b.kind === 'catalog' ? b.product.category : b.quickItem.category,
      nameB
    );

    if (sort.key === 'saving') {
      const bestA = a.kind === 'catalog' ? getBestSupermarkets(a.product) : null;
      const bestB = b.kind === 'catalog' ? getBestSupermarkets(b.product) : null;
      if (bestStoreFilter !== 'all') {
        const tierA = bestA ? bestA.dealTier : -1;
        const tierB = bestB ? bestB.dealTier : -1;
        if (tierA !== tierB) {
          return sort.dir === 'desc' ? tierB - tierA : tierA - tierB;
        }
      }
      const primaryA = bestA
        ? bestStoreFilter !== 'all'
          ? bestA.savingVsNextEur
          : bestA.savingEur
        : null;
      const primaryB = bestB
        ? bestStoreFilter !== 'all'
          ? bestB.savingVsNextEur
          : bestB.savingEur
        : null;
      const diff = compareSortValues(primaryA, primaryB, sort.dir);
      if (diff !== 0) return diff;
      const pctDiff = compareSortValues(
        bestA ? bestA.savingVsNextPct : null,
        bestB ? bestB.savingVsNextPct : null,
        sort.dir
      );
      if (pctDiff !== 0) return pctDiff;
      return compareSortValues(nameA, nameB, 'asc');
    }

    switch (sort.key) {
      case 'name':
        return compareSortValues(nameA, nameB, sort.dir);
      case 'category': {
        const catDiff = compareGroceryCategories(catA, catB, sort.dir);
        return catDiff !== 0 ? catDiff : compareSortValues(nameA, nameB, 'asc');
      }
      case 'ins': {
        const pA = a.kind === 'catalog' ? a.product.priceIns : null;
        const pB = b.kind === 'catalog' ? b.product.priceIns : null;
        const diff = compareSortValues(pA, pB, sort.dir);
        return diff !== 0 ? diff : compareSortValues(nameA, nameB, 'asc');
      }
      case 'md': {
        const pA = a.kind === 'catalog' ? a.product.priceMd : null;
        const pB = b.kind === 'catalog' ? b.product.priceMd : null;
        const diff = compareSortValues(pA, pB, sort.dir);
        return diff !== 0 ? diff : compareSortValues(nameA, nameB, 'asc');
      }
      case 'conad': {
        const pA = a.kind === 'catalog' ? a.product.priceConad : null;
        const pB = b.kind === 'catalog' ? b.product.priceConad : null;
        const diff = compareSortValues(pA, pB, sort.dir);
        return diff !== 0 ? diff : compareSortValues(nameA, nameB, 'asc');
      }
    }
  };

  const sortedToBuyEntries = useMemo<ToBuyEntry[]>(() => {
    const catalogEntries: ToBuyEntry[] = [];
    const expandedInListProducts: GroceryProduct[] = [];
    for (const p of inListProducts) {
      const bGroup = brandGroupByDisplayId?.get(p.id);
      if (bGroup) {
        for (const m of bGroup.members) {
          if (!m.product.inShoppingList) continue;
          const mBrand = m.product.brand?.trim();
          const hasBrandInName =
            !mBrand || m.product.name.toLowerCase().includes(mBrand.toLowerCase());
          const enrichedName = hasBrandInName ? m.product.name : `${m.product.name} · ${mBrand}`;
          const enrichedNotes =
            [m.brandLabel, m.product.brand, m.product.notes].filter(Boolean).join(' ') || undefined;
          expandedInListProducts.push(
            enrichedName !== m.product.name || enrichedNotes !== m.product.notes
              ? { ...m.product, name: enrichedName, notes: enrichedNotes }
              : m.product
          );
        }
      } else {
        const pBrand = p.brand?.trim();
        const hasBrandInName =
          !pBrand || p.name.toLowerCase().includes(pBrand.toLowerCase());
        if (pBrand && !hasBrandInName) {
          const enrichedNotes =
            [pBrand, p.notes].filter(Boolean).join(' ') || undefined;
          expandedInListProducts.push({
            ...p,
            name: `${p.name} · ${pBrand}`,
            notes: enrichedNotes,
          });
        } else {
          expandedInListProducts.push(p);
        }
      }
    }
    for (const product of expandedInListProducts) {
      const sepOrigin = separateOriginById?.get(product.id);
      if (sepOrigin) {
        const selKey = buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token);
        const artLabel = [sepOrigin.entry.variantLabel, sepOrigin.entry.formatLabel]
          .filter(Boolean)
          .join(' ');
        catalogEntries.push({
          kind: 'catalog',
          key: `cat-${selKey}`,
          product,
          variantContext: {
            baseProduct: sepOrigin.baseProduct,
            variantId: sepOrigin.entry.token,
            variantLabel: sepOrigin.entry.optionLabel,
            artLabel,
          },
        });
        continue;
      }
      const rawSel = variantSelections?.[product.id] ?? [];
      if (variantDisplayMode === 'separate' && (product.variants ?? []).length === 0) {
        catalogEntries.push({
          kind: 'catalog',
          key: `cat-${product.id}`,
          product,
        });
        continue;
      }
      const matchedEntries: ProductOptionSelectionEntry[] = [];
      const seenTokens = new Set<string>();
      for (const tok of rawSel) {
        const entry = findProductOptionEntry(product, tok);
        if (entry && !seenTokens.has(entry.token)) {
          seenTokens.add(entry.token);
          matchedEntries.push(entry);
        }
      }
      if (matchedEntries.length > 0) {
        for (const entry of matchedEntries) {
          const resolved = resolveGroceryProductVariantView(product, entry.token);
          const selKey = buildVariantSelectionKey(product.id, entry.token);
          const artLabel = [entry.variantLabel, entry.formatLabel].filter(Boolean).join(' ');
          catalogEntries.push({
            kind: 'catalog',
            key: `cat-${selKey}`,
            product: {
              ...resolved,
              name: entry.fullDisplayName,
              notes: [artLabel, resolved.notes].filter(Boolean).join(' ') || undefined,
            },
            variantContext: {
              baseProduct: product,
              variantId: entry.token,
              variantLabel: entry.optionLabel,
              artLabel,
            },
          });
        }
      } else {
        const singleEntries = listProductValidOptionEntries(product);
        if (singleEntries.length === 1) {
          const singleEntry = singleEntries[0];
          const resolved = resolveGroceryProductVariantView(product, singleEntry.token);
          const artLabel = [singleEntry.variantLabel, singleEntry.formatLabel]
            .filter(Boolean)
            .join(' ');
          catalogEntries.push({
            kind: 'catalog',
            key: `cat-${product.id}`,
            product: {
              ...resolved,
              name: singleEntry.fullDisplayName,
              notes: [artLabel, resolved.notes].filter(Boolean).join(' ') || undefined,
            },
          });
        } else {
          catalogEntries.push({
            kind: 'catalog',
            key: `cat-${product.id}`,
            product,
          });
        }
      }
    }

    const entries: ToBuyEntry[] = [
      ...visibleQuickItems.map((quickItem) => ({
        kind: 'quick' as const,
        key: `quick-${quickItem.id}`,
        quickItem,
      })),
      ...catalogEntries,
    ];
    entries.sort(compareToBuyEntries);
    return entries;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleQuickItems, inListProducts, variantSelections, separateOriginById, brandGroupByDisplayId, variantDisplayMode, sort, bestStoreFilter]);

  const shouldGroupInList = isGroupedActive;

  const groupedToBuyEntries = useMemo(() => {
    if (!shouldGroupInList) return [] as Array<[string, ToBuyEntry[]]>;
    const map = new Map<string, ToBuyEntry[]>();
    for (const entry of sortedToBuyEntries) {
      const entryName = entry.kind === 'catalog' ? entry.product.name : entry.quickItem.name;
      const cat = normalizeGroceryCategory(
        entry.kind === 'catalog' ? entry.product.category : entry.quickItem.category,
        entryName
      );
      const bucket = map.get(cat);
      if (bucket) {
        bucket.push(entry);
      } else {
        map.set(cat, [entry]);
      }
    }
    return Array.from(map.entries()).sort(([catA], [catB]) =>
      compareGroceryCategories(catA, catB, categoryGroupDesc ? 'desc' : 'asc')
    );
  }, [shouldGroupInList, sortedToBuyEntries, categoryGroupDesc]);

  const groupedCatalogProducts = useMemo(
    () => (isGroupedActive ? groupProductsByCategory(catalogProducts) : []),
    [isGroupedActive, catalogProducts, categoryGroupDesc]
  );

  // When an item is added while searching, scroll the background "Da comprare" list
  // so that item (whether at the top like "Abbracci" or at the end like "Zebra") is clearly visible.
  useEffect(() => {
    const pending = pendingBgScrollRef.current;
    if (!pending || !searchOpen) return;
    const timer = window.setTimeout(() => {
      const sectionEl = toBuySectionRef.current;
      if (!sectionEl) return;
      const candidates = sectionEl.querySelectorAll<HTMLElement>(
        '[data-tobuy-key], [data-tobuy-name]'
      );
      let targetEl: HTMLElement | null = null;
      for (const el of candidates) {
        if (el.dataset.tobuyKey === pending.key || el.dataset.tobuyName === pending.nameKey) {
          targetEl = el;
          break;
        }
      }
      pendingBgScrollRef.current = null;
      if (!targetEl) return;

      const matchedKey = targetEl.dataset.tobuyKey || pending.key;
      setRecentBgAddedKey(matchedKey);
      if (recentBgTimerRef.current !== null) {
        window.clearTimeout(recentBgTimerRef.current);
      }
      recentBgTimerRef.current = window.setTimeout(() => {
        setRecentBgAddedKey(null);
      }, 4500);

      const scrollParent = sectionEl.closest('main');
      if (!scrollParent) return;
      const parentRect = scrollParent.getBoundingClientRect();
      const visibleTop = parentRect.top + 8;
      const sheetTop = searchSheetRef.current?.getBoundingClientRect().top;
      const vvBottom = window.visualViewport
        ? window.visualViewport.offsetTop + window.visualViewport.height
        : window.innerHeight;
      const visibleBottom = Math.min(vvBottom, sheetTop ?? vvBottom) - 8;
      const targetRect = targetEl.getBoundingClientRect();

      if (targetRect.top < visibleTop || targetRect.bottom > visibleBottom) {
        const visibleCenter = (visibleTop + visibleBottom) / 2;
        const targetCenter = (targetRect.top + targetRect.bottom) / 2;
        let delta = targetCenter - visibleCenter;
        if (targetRect.top - delta < visibleTop) {
          delta = targetRect.top - visibleTop;
        }
        scrollParent.scrollBy({ top: delta, behavior: 'smooth' });
      }
    }, 45);
    return () => window.clearTimeout(timer);
  }, [sortedToBuyEntries, searchOpen]);

  const recentProducts = useMemo(() => {
    const recentRemovedAtByProdId = new Map<string, number>();
    const recentRemovedAtByTokenKey = new Map<string, number>();
    for (const entry of recentRemoved ?? []) {
      if (entry.productId) {
        const prev = recentRemovedAtByProdId.get(entry.productId) ?? 0;
        if (entry.removedAt > prev) {
          recentRemovedAtByProdId.set(entry.productId, entry.removedAt);
        }
        if (entry.variantId) {
          const tokKey = `${entry.productId}::${entry.variantId}`;
          const prevTok = recentRemovedAtByTokenKey.get(tokKey) ?? 0;
          if (entry.removedAt > prevTok) {
            recentRemovedAtByTokenKey.set(tokKey, entry.removedAt);
          }
        }
      }
    }
    const itemsWithTs: Array<{ product: GroceryProduct; ts: number }> = [];
    for (const product of filteredProducts) {
      if (brandGroupByDisplayId?.has(product.id)) continue;
      const sepOrigin = separateOriginById?.get(product.id);
      const cartStatus = getCatalogCartStatus(product, cartItems, sepOrigin);
      if (product.inShoppingList || cartStatus.isFullyInCart) continue;
      const baseId = sepOrigin ? sepOrigin.baseProduct.id : product.id;
      const exactRemovedTs = sepOrigin
        ? (recentRemovedAtByTokenKey.get(`${baseId}::${sepOrigin.entry.token}`) ?? 0)
        : (recentRemovedAtByProdId.get(baseId) ?? 0);
      const ts = Math.max(
        lastTouchedAt?.[baseId] ?? 0,
        lastBoughtAt?.[baseId] ?? 0,
        exactRemovedTs,
        recentRemovedAtByProdId.get(baseId) ?? 0
      );
      if (ts > 0) {
        itemsWithTs.push({ product, ts });
      }
    }
    itemsWithTs.sort((a, b) => {
      if (b.ts !== a.ts) return b.ts - a.ts;
      return a.product.name.localeCompare(b.product.name, 'it', { sensitivity: 'base' });
    });
    return itemsWithTs.slice(0, 15).map((entry) => entry.product);
  }, [filteredProducts, separateOriginById, brandGroupByDisplayId, cartItems, lastTouchedAt, lastBoughtAt, recentRemoved]);

  // Smart search results inside the floating keyboard sheet
  const smartSearch = useMemo(() => {
    type UnifiedGridEntry =
      | {
          kind: 'quick';
          key: string;
          score: number;
          priority: number;
          name: string;
          item: QuickGroceryItem;
        }
      | {
          kind: 'catalog';
          key: string;
          score: number;
          priority: number;
          name: string;
          product: GroceryProduct;
          matchKind: 'exact' | 'prefix' | 'contains' | 'smart';
          meta: SmartSearchMatchMeta;
        }
      | {
          kind: 'suggestion';
          key: string;
          score: number;
          priority: number;
          name: string;
          suggestion: ReturnType<typeof runSmartGrocerySearch>['suggestions'][number];
        };

    const trimmed = mobileQuery.trim();
    if (!trimmed) {
      return {
        hasQuery: false,
        catalogMatches: [] as ReturnType<typeof runSmartGrocerySearch>['catalogMatches'],
        primaryCatalogMatches: [] as ReturnType<typeof runSmartGrocerySearch>['catalogMatches'],
        relatedCatalogMatches: [] as ReturnType<typeof runSmartGrocerySearch>['catalogMatches'],
        quickMatches: [] as ReturnType<typeof runSmartGrocerySearch>['quickMatches'],
        suggestions: [] as ReturnType<typeof runSmartGrocerySearch>['suggestions'],
        unifiedGridEntries: [] as UnifiedGridEntry[],
        customNewName: '',
        exactCatalogMatch: null as GroceryProduct | null,
        exactQuickMatch: null as QuickGroceryItem | null,
        guessedCategory: 'Dispensa',
        guessedNonFood: { nonFood: false, defaultPlace: 'Dove capita' },
      };
    }

    const res = runSmartGrocerySearch(
      effectiveDisplayProducts,
      quickItems,
      trimmed,
      separateOriginById,
      brandGroupByDisplayId
    );
    const primaryCatalogMatches = res.catalogMatches.filter((m) => m.meta.score >= 500);
    const relatedCatalogMatches = res.catalogMatches.filter((m) => m.meta.score < 500);

    const unifiedGridEntries: UnifiedGridEntry[] = [
      ...res.quickMatches.map(({ item, meta }) => ({
        kind: 'quick' as const,
        key: `quick-${item.id}`,
        score: meta.score,
        priority: meta.score >= 500 ? 0 : 3,
        name: item.name,
        item,
      })),
      ...res.catalogMatches.map(({ product, meta }) => ({
        kind: 'catalog' as const,
        key: `cat-${product.id}`,
        score: meta.score,
        priority: meta.score >= 500 ? 1 : 4,
        name: product.name,
        product,
        matchKind: meta.matchKind,
        meta,
      })),
      ...res.suggestions.map((suggestion) => ({
        kind: 'suggestion' as const,
        key: `sug-${suggestion.name}`,
        score: suggestion.score,
        priority: 2,
        name: suggestion.name,
        suggestion,
      })),
    ].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.name.localeCompare(b.name, 'it', { sensitivity: 'base' });
    });

    const formattedQuery = formatGroceryProductName(trimmed);
    const customNewName =
      !readOnly &&
      !res.exactCatalogMatch &&
      !res.exactQuickMatch &&
      !res.suggestions.some((s) => areGroceryNamesEquivalent(s.name, formattedQuery))
        ? formattedQuery
        : '';

    return {
      hasQuery: true,
      ...res,
      primaryCatalogMatches,
      relatedCatalogMatches,
      unifiedGridEntries,
      customNewName,
      guessedCategory: inferCategory(trimmed) || 'Casa & Altro',
      guessedNonFood: inferNonFoodDefaults(trimmed),
    };
  }, [
    mobileQuery,
    effectiveDisplayProducts,
    quickItems,
    separateOriginById,
    brandGroupByDisplayId,
    inferCategory,
    readOnly,
  ]);

  function getCardStoreVisualClass(
    item: GroceryProduct,
    isInList: boolean,
    isRecentAdded = false,
    isCatalogGhost = false
  ): string {
    if (!isInList) {
      return 'border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)] hover:border-sky-400/75 dark:hover:border-sky-500/50';
    }
    if (isCatalogGhost) {
      if (bestStoreFilter === 'all') {
        return 'border border-dashed border-emerald-500/60 dark:border-emerald-400/40 bg-emerald-50/35 dark:bg-emerald-950/20 shadow-none opacity-[0.72]';
      }
      const isBestHere = getBestSupermarkets(item).bestIds.includes(bestStoreFilter);
      if (isBestHere) {
        return `border border-dashed ${storeMeta[bestStoreFilter].bannerAccentClass} shadow-none opacity-[0.72]`;
      }
      return 'border border-dashed border-slate-300/85 dark:border-spesa-border-strong/70 bg-slate-50/55 dark:bg-spesa-card/45 shadow-none opacity-60';
    }
    if (bestStoreFilter === 'all') {
      return isRecentAdded
        ? 'border-2 border-emerald-600 dark:border-emerald-300 bg-emerald-100/95 dark:bg-emerald-900/60 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.32),inset_0_1px_0_rgba(255,255,255,0.6)] dark:shadow-[0_10px_24px_-4px_rgba(16,185,129,0.35),inset_0_1px_0_rgba(167,243,208,0.2)]'
        : 'border border-emerald-400/80 dark:border-emerald-400/55 bg-gradient-to-b from-emerald-50/95 to-emerald-100/55 dark:from-emerald-900/45 dark:to-emerald-950/60 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.16),0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.82)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.15)]';
    }
    const isBestHere = getBestSupermarkets(item).bestIds.includes(bestStoreFilter);
    if (isBestHere) {
      return `${
        isRecentAdded
          ? 'border-2 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.28),inset_0_1px_0_rgba(255,255,255,0.65)]'
          : 'border shadow-[0_5px_14px_-3px_rgba(15,23,42,0.12),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)]'
      } ${storeMeta[bestStoreFilter].cardBorderActiveClass} ${
        storeMeta[bestStoreFilter].cardTintActiveClass
      }`;
    }
    return isRecentAdded
      ? 'border-2 border-emerald-500 dark:border-emerald-400 bg-emerald-50/95 dark:bg-emerald-950/50 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.26)]'
      : 'border border-slate-200/90 dark:border-spesa-border bg-white/90 dark:bg-spesa-card/80 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.07)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.42)] opacity-70';
  }

  function getStoreToneClass(
    storeIds: SupermarketId[],
    isHighlighted: boolean,
    isBestHere: boolean,
    isStoreMode: boolean,
    customPlaceLabel?: string | null
  ): string {
    if (isBestHere && storeIds.length > 0) {
      if (bestStoreFilter === 'ins') {
        return 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-600/40 shadow-[0_2px_8px_-2px_rgba(245,158,11,0.5)]';
      }
      if (bestStoreFilter === 'md') {
        return 'bg-gradient-to-br from-sky-500 to-sky-600 text-white border-sky-600/40 shadow-[0_2px_8px_-2px_rgba(14,165,233,0.5)]';
      }
      return 'bg-gradient-to-br from-orange-500 to-orange-600 text-white border-orange-600/40 shadow-[0_2px_8px_-2px_rgba(249,115,22,0.5)]';
    }

    if (isStoreMode) {
      return 'bg-slate-200/80 dark:bg-spesa-subtle/85 text-slate-500 dark:text-stone-400 border-slate-300/70 dark:border-spesa-border-strong/70';
    }

    const singleStore = storeIds.length === 1 ? storeIds[0] : null;
    if (storeIds.length === 0) {
      const customTone = getCustomStoreTone(customPlaceLabel);
      return isHighlighted ? customTone.cornerHighlightedClass : customTone.cornerMutedClass;
    }
    if (isHighlighted) {
      if (singleStore === 'ins') {
        return 'bg-gradient-to-br from-amber-500/22 to-amber-400/10 dark:from-amber-400/28 dark:to-amber-500/12 text-amber-800 dark:text-amber-200 border-amber-400/35 dark:border-amber-400/30';
      }
      if (singleStore === 'md') {
        return 'bg-gradient-to-br from-sky-500/22 to-sky-400/10 dark:from-sky-400/28 dark:to-sky-500/12 text-sky-800 dark:text-sky-200 border-sky-400/35 dark:border-sky-400/30';
      }
      if (singleStore === 'conad') {
        return 'bg-gradient-to-br from-orange-500/22 to-orange-400/10 dark:from-orange-400/28 dark:to-orange-500/12 text-orange-800 dark:text-orange-200 border-orange-400/35 dark:border-orange-400/30';
      }
      return 'bg-gradient-to-br from-emerald-500/20 to-emerald-400/10 dark:from-emerald-400/25 dark:to-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-400/35 dark:border-emerald-400/30';
    }

    if (singleStore === 'ins') {
      return 'bg-amber-50/75 dark:bg-spesa-subtle/70 text-amber-700/85 dark:text-amber-300/85 border-amber-200/80 dark:border-spesa-border-strong/80';
    }
    if (singleStore === 'md') {
      return 'bg-sky-50/75 dark:bg-spesa-subtle/70 text-sky-700/85 dark:text-sky-300/85 border-sky-200/80 dark:border-spesa-border-strong/80';
    }
    if (singleStore === 'conad') {
      return 'bg-orange-50/75 dark:bg-spesa-subtle/70 text-orange-700/85 dark:text-orange-300/85 border-orange-200/80 dark:border-spesa-border-strong/80';
    }
    return 'bg-slate-100/80 dark:bg-spesa-subtle/70 text-slate-500 dark:text-stone-400 border-slate-200/80 dark:border-spesa-border-strong/80';
  }

  const getGridCornerStoreLabels = (item: GroceryProduct): string[] => {
    const best = getBestSupermarkets(item);
    const namedBuyPlace =
      item.buyPlace?.trim() &&
      item.buyPlace.trim().toLowerCase() !== 'dove capita'
        ? item.buyPlace.trim()
        : null;
    if (best.minPrice === null && !namedBuyPlace) return [];

    if (
      bestStoreFilter !== 'all' &&
      best.bestIds.length > 0 &&
      best.bestIds.includes(bestStoreFilter)
    ) {
      return [storeMeta[bestStoreFilter].label];
    }

    if (best.bestIds.length > 0 || best.winningPlaceLabels.length > 0) {
      return [
        ...best.bestIds.map((id) => storeMeta[id].label),
        ...best.winningPlaceLabels,
      ];
    }

    return namedBuyPlace ? [namedBuyPlace] : [];
  };

  const getGridCornerTagLayout = (labels: string[], narrowTile = true) => {
    if (labels.length === 0) {
      return {
        tier: 0 as 0 | 1 | 2 | 3,
        useCompactText: false,
        renderLines: [] as Array<{ text: string; splitWrap?: boolean }>,
      };
    }

    const normalized = labels.map((lbl) => lbl.trim()).filter(Boolean);
    if (normalized.length === 0) {
      return {
        tier: 0 as 0 | 1 | 2 | 3,
        useCompactText: false,
        renderLines: [] as Array<{ text: string; splitWrap?: boolean }>,
      };
    }

    if (!narrowTile) {
      const renderLines = normalized.map((lbl) => ({ text: lbl, splitWrap: true }));
      const hasLongLabel = normalized.some((lbl) => lbl.length >= 26);
      const estimatedLines = normalized.length + (hasLongLabel ? 1 : 0);
      const tier = (estimatedLines >= 3 ? 3 : estimatedLines === 2 ? 2 : 1) as 1 | 2 | 3;
      return {
        tier,
        useCompactText: normalized.length >= 2 && hasLongLabel,
        renderLines,
      };
    }

    const renderLines: Array<{ text: string; splitWrap?: boolean }> = [];
    let estimatedLines = 0;
    let useCompactText = false;

    for (const lbl of normalized) {
      const words = lbl.split(/\s+/).filter(Boolean);
      if (words.length === 2 && lbl.length >= 7) {
        renderLines.push(
          { text: words[0], splitWrap: words[0].length >= 10 },
          { text: words[1], splitWrap: words[1].length >= 10 }
        );
        estimatedLines += words[0].length >= 11 || words[1].length >= 11 ? 3 : 2;
        useCompactText = true;
      } else if (words.length >= 3) {
        renderLines.push({ text: lbl, splitWrap: true });
        estimatedLines += Math.min(3, Math.max(2, Math.ceil(lbl.length / 10)));
        useCompactText = true;
      } else if (lbl.length >= 7) {
        renderLines.push({ text: lbl, splitWrap: true });
        estimatedLines += lbl.length >= 11 ? 2 : 1;
        useCompactText = true;
      } else {
        renderLines.push({ text: lbl });
        estimatedLines += 1;
      }
    }

    if (normalized.length >= 2) {
      useCompactText = useCompactText || normalized.some((lbl) => lbl.length >= 6);
    }

    const tier = (estimatedLines >= 3 ? 3 : estimatedLines === 2 ? 2 : 1) as 1 | 2 | 3;
    return { tier, useCompactText, renderLines };
  };

  const getGridCornerTagTopPaddingClass = (item: GroceryProduct, narrowTile = true): string => {
    const tier = getGridCornerTagLayout(getGridCornerStoreLabels(item), narrowTile).tier;
    if (tier >= 3) return 'pt-11';
    if (tier === 2) return 'pt-9';
    return 'pt-7';
  };

  const renderGridStoreCornerTag = (
    item: GroceryProduct,
    isHighlighted: boolean,
    reserveRightBadge = false,
    narrowTile = true
  ) => {
    const best = getBestSupermarkets(item);
    const namedBuyPlace =
      item.buyPlace?.trim() &&
      item.buyPlace.trim().toLowerCase() !== 'dove capita'
        ? item.buyPlace.trim()
        : null;
    const storeLabels = getGridCornerStoreLabels(item);
    if (storeLabels.length === 0) return null;

    const { tier, useCompactText, renderLines } = getGridCornerTagLayout(storeLabels, narrowTile);
    const isStoreMode = isHighlighted && bestStoreFilter !== 'all';
    const isBestHere = isStoreMode && best.bestIds.includes(bestStoreFilter);
    const isMultiLine = tier >= 2 || renderLines.length >= 2;
    const cornerCustomPlace =
      best.bestIds.length === 0
        ? best.winningPlaceLabels[0] ?? namedBuyPlace
        : null;

    return (
      <span
        className={`pointer-events-none absolute top-0 left-0 z-10 ${
          reserveRightBadge ? 'max-w-[calc(100%-34px)]' : 'max-w-[calc(100%-6px)]'
        } rounded-br-xl border-b border-r font-bold uppercase transition-colors ${
          isMultiLine
            ? useCompactText
              ? 'px-1.5 py-1 text-[9.5px] leading-[1.08] tracking-tight flex flex-col items-start gap-[2px]'
              : 'px-2 py-1 text-[10.5px] leading-[1.08] tracking-wide flex flex-col items-start gap-[2px]'
            : useCompactText
              ? 'px-1.5 py-1 text-[9.5px] leading-[1.08] tracking-tight whitespace-normal break-words [overflow-wrap:anywhere]'
              : 'px-2 py-1.5 text-[11.5px] leading-none tracking-wide whitespace-normal break-words [overflow-wrap:anywhere]'
        } ${getStoreToneClass(
          best.bestIds,
          isHighlighted,
          isBestHere,
          isStoreMode,
          cornerCustomPlace
        )}`}
      >
        {isMultiLine
          ? renderLines.map((line, idx) => (
              <span
                key={`${line.text}-${idx}`}
                className={`block max-w-full leading-[1.08] ${
                  line.splitWrap ? 'whitespace-normal break-words [overflow-wrap:anywhere]' : 'whitespace-nowrap'
                }`}
              >
                {line.text}
              </span>
            ))
          : renderLines[0]?.text}
      </span>
    );
  };

  function getMissingStoreLabels(item: GroceryProduct): string[] {
    return getGroceryIncompleteStores(
      item,
      bestStoreFilter,
      priceFilter !== 'missing_kg'
    ).map((sid) => storeMeta[sid].label);
  }

  const renderTileBestMeta = (
    item: GroceryProduct,
    isHighlighted: boolean,
    mode: 'grid' | 'list' = 'grid',
    showQuantity = false
  ) => {
    const best = getBestSupermarkets(item);
    const customUnit = formatCustomUnit(item.unit);
    const liquidItem = isItemLiquid(item);
    const defaultMeasure = isDefaultMeasureUnit(item.unit);
    const isStoreMode = isHighlighted && bestStoreFilter !== 'all';
    const isBestHere = isStoreMode && best.bestIds.includes(bestStoreFilter);
    const activeDisplayStore: SupermarketId | null = isBestHere
      ? bestStoreFilter
      : (best.bestIds[0] ?? (bestStoreFilter !== 'all' ? bestStoreFilter : null));
    const packLabel = item.nonFood
      ? item.packSize || null
      : defaultMeasure
        ? formatPackWeightLabel(getStorePackKg(item, activeDisplayStore), liquidItem)
        : null;
    const weighedPrice = showQuantity ? weighedPrices?.[item.id] : undefined;
    const itemPieceCount = showQuantity ? pieceCounts?.[item.id] : undefined;
    const hasExplicitQty = showQuantity && quantities?.[item.id] !== undefined;
    const itemQty = showQuantity ? (quantities?.[item.id] ?? 1) : 1;
    const unitSuffix = item.nonFood && item.packSize
      ? `· ${item.packSize}`
      : !customUnit
        ? liquidItem
          ? '/L'
          : '/kg'
        : customUnit === 'al pezzo'
          ? '/pz'
          : customUnit === 'al L'
            ? '/L'
            : `/${customUnit}`;

    if (weighedPrice !== undefined) {
      if (mode === 'grid') {
        return (
          <div className="flex items-center justify-center gap-1.5 max-w-full pt-0.5">
            <span className="text-[12px] font-sans tabular-nums font-bold tracking-tight text-emerald-700 dark:text-emerald-300 whitespace-nowrap shrink-0">
              {formatPriceEur(weighedPrice)}
            </span>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-100/85 dark:bg-emerald-500/20 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 truncate">
              pesato
            </span>
          </div>
        );
      }
      return (
        <div className="flex items-center justify-end gap-1.5 font-sans tabular-nums">
          <span className="inline-flex items-center gap-0.5 rounded-lg border border-emerald-300/80 dark:border-emerald-500/45 bg-emerald-100/85 dark:bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200">
            Pesato
          </span>
          <span className="text-[13.5px] font-bold tracking-tight text-emerald-800 dark:text-emerald-200 whitespace-nowrap">
            {formatPriceEur(weighedPrice)}
          </span>
        </div>
      );
    }

    if (priceFilter === 'no_prices') {
      if (mode === 'grid') {
        return (
          <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300 truncate pt-0.5">
            Nessun €
          </div>
        );
      }
      return (
        <span className="inline-flex items-center rounded-lg border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap">
          Nessun €
        </span>
      );
    }

    if (priceFilter === 'missing_any' || priceFilter === 'missing_kg') {
      const missingStores = getMissingStoreLabels(item);
      if (missingStores.length > 0) {
        const missingText =
          bestStoreFilter === 'all' && missingStores.length === 3 && best.minPrice === null
            ? 'Nessun €'
            : `Manca ${missingStores.join('·')}`;
        if (mode === 'grid') {
          return (
            <div className="flex flex-col items-center justify-center gap-0.5 max-w-full pt-0.5">
              {best.minPrice !== null && (
                item.nonFood && item.packSize && item.packSize.trim().length > 6 ? (
                  <div className="flex flex-col items-center justify-center max-w-full leading-tight">
                    <span className="text-[11.5px] font-sans tabular-nums font-bold tracking-tight text-slate-700 dark:text-stone-200 whitespace-nowrap">
                      {formatPriceEur(best.minPrice)}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 max-w-full break-words text-center">
                      {item.packSize}
                    </span>
                  </div>
                ) : (
                  <div className="flex items-baseline justify-center gap-0.5 max-w-full">
                    <span className="text-[11.5px] font-sans tabular-nums font-bold tracking-tight text-slate-700 dark:text-stone-200 whitespace-nowrap">
                      {formatPriceEur(best.minPrice)}
                    </span>
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 whitespace-nowrap">
                      {unitSuffix}
                    </span>
                  </div>
                )
              )}
              <div className="text-[10.5px] font-semibold text-amber-700 dark:text-amber-300 truncate">
                {missingText}
              </div>
            </div>
          );
        }
        return (
          <span className="inline-flex items-center rounded-lg border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 px-2 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-200 whitespace-nowrap">
            {bestStoreFilter === 'all' && missingStores.length === 3 && best.minPrice === null
              ? 'Nessun €'
              : `Manca ${missingStores.join(' · ')}`}
          </span>
        );
      }
    }

    const resolvedStoreLabel =
      isBestHere
        ? storeMeta[bestStoreFilter].label
        : best.bestOverallLabel ||
          (best.bestIds.length > 0 ? best.bestIds.map((id) => storeMeta[id].label).join('·') : null);

    if (resolvedStoreLabel && best.minPrice !== null) {
      const storeLabel = resolvedStoreLabel;
      const isFoodTile = !(isNonFoodGroceryItem(item) || isExplicitNonFoodName(item.name));
      const canWeightTile =
        isFoodTile ||
        (!item.nonFood &&
          defaultMeasure &&
          (item.priceIns !== null || item.priceMd !== null || item.priceConad !== null));
      const isLooseTile =
        canWeightTile && isWeighableLooseItem(item, activeDisplayStore);
      const hasKnownPieceUnit =
        isLooseTile || hasExplicitCheckoutPackPrice(item, activeDisplayStore);
      const isRefUnitOnly = !isLooseTile && !hasKnownPieceUnit;
      const effectiveUnitPrice = isLooseTile
        ? best.minPrice
        : getEffectiveCheckoutUnitPrice(best.minPrice, item, activeDisplayStore) ?? best.minPrice;
      const lineTotalPrice =
        itemPieceCount !== undefined || !hasKnownPieceUnit
          ? effectiveUnitPrice
          : Math.round(effectiveUnitPrice * itemQty * 100) / 100;
      const qtyFmt = String(itemQty);
      const subUnitTag = liquidItem ? 'ml' : 'g';
      const baseUnitTag = liquidItem ? 'L' : 'kg';
      const refPerUnitTag = liquidItem ? '/L' : '/kg';
      const isMultipliedPieceTotal =
        !isRefUnitOnly && !isLooseTile && itemPieceCount === undefined && itemQty > 1;
      const qtyTag =
        itemPieceCount !== undefined
          ? ` ×${String(itemPieceCount)}`
          : hasExplicitQty || itemQty !== 1
            ? isLooseTile
              ? itemQty < 1
                ? ` · ${Math.round(itemQty * 1000)}${subUnitTag}`
                : ` · ${qtyFmt}${baseUnitTag}`
              : itemQty !== 1
                ? ` ×${qtyFmt}`
                : ''
            : '';
      const compactGridSuffix =
        itemPieceCount !== undefined
          ? `×${String(itemPieceCount)}`
          : !isLooseTile && packLabel
            ? itemQty !== 1
              ? `×${qtyFmt}`
              : packLabel
            : hasExplicitQty || itemQty !== 1
              ? isLooseTile
                ? itemQty < 1
                  ? `${Math.round(itemQty * 1000)} ${subUnitTag}`
                  : `${qtyFmt} ${baseUnitTag}`
                : itemQty !== 1
                  ? `×${qtyFmt}`
                  : customUnit || (liquidItem ? 'al L' : 'al kg')
              : isLooseTile
                ? liquidItem
                  ? 'al L'
                  : 'al kg'
                : customUnit || (liquidItem ? 'al L' : 'al kg');

      const priceColorClass = isBestHere
        ? storeMeta[bestStoreFilter].colorClass
        : isStoreMode
          ? 'text-slate-600 dark:text-stone-300'
          : isHighlighted
            ? 'text-emerald-900 dark:text-emerald-100'
            : 'text-slate-600 dark:text-stone-300';

      const refUnitBadgeClass =
        itemQty > 1
          ? 'border-amber-300/90 dark:border-amber-500/45 bg-amber-50/85 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
          : 'border-slate-300/90 dark:border-spesa-border-focus/80 bg-white/75 dark:bg-spesa-card/50 text-slate-500 dark:text-stone-400';

      if (mode === 'grid') {
        if (!isHighlighted) {
          if (item.nonFood && item.packSize && item.packSize.trim().length > 6) {
            return (
              <div className="flex flex-col items-center justify-center max-w-full leading-tight">
                <span
                  className={`text-[11.5px] font-sans tabular-nums font-bold tracking-tight whitespace-nowrap ${priceColorClass}`}
                >
                  {formatPriceEur(best.minPrice)}
                </span>
                <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 max-w-full break-words text-center">
                  {item.packSize}
                </span>
              </div>
            );
          }
          return (
            <div className="flex items-baseline justify-center gap-0.5 max-w-full">
              <span
                className={`text-[11.5px] font-sans tabular-nums font-bold tracking-tight whitespace-nowrap ${priceColorClass}`}
              >
                {formatPriceEur(best.minPrice)}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 whitespace-nowrap">
                {unitSuffix}
              </span>
            </div>
          );
        }

        if (isRefUnitOnly) {
          return (
            <div className="flex items-center justify-center max-w-full pt-0.5">
              <span
                title={`Prezzo al ${liquidItem ? 'litro' : 'kg'} (prezzo singolo pezzo non impostato)`}
                className={`inline-flex items-center px-2 py-0.5 rounded-lg border border-dashed font-sans tabular-nums text-[11px] font-semibold tracking-tight whitespace-nowrap ${refUnitBadgeClass}`}
              >
                {formatPriceEur(lineTotalPrice)}
                {refPerUnitTag}
              </span>
            </div>
          );
        }

        return (
          <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0.5 max-w-full pt-0.5">
            <span
              className={`text-[12px] font-sans tabular-nums font-bold tracking-tight whitespace-nowrap shrink-0 ${priceColorClass}`}
            >
              {formatPriceEur(lineTotalPrice)}
            </span>
            {compactGridSuffix && (
              <span
                className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10.5px] whitespace-nowrap ${
                  isMultipliedPieceTotal
                    ? 'bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-300/60 dark:border-emerald-500/35'
                    : 'bg-slate-100/90 dark:bg-spesa-subtle/80 font-semibold text-slate-600 dark:text-stone-300'
                }`}
              >
                {compactGridSuffix}
              </span>
            )}
          </div>
        );
      }

      return (
        <div className="flex items-center justify-end gap-1.5 font-sans tabular-nums">
          <span
            className={`inline-flex items-center max-w-[124px] whitespace-nowrap truncate rounded-lg border px-2 py-1 text-[10.5px] font-bold uppercase tracking-wider leading-none transition-colors ${getStoreToneClass(
              best.bestIds,
              isHighlighted,
              isBestHere,
              isStoreMode
            )}`}
          >
            {storeLabel}
          </span>
          {isRefUnitOnly ? (
            <span
              title={`Prezzo al ${liquidItem ? 'litro' : 'kg'} (prezzo singolo pezzo non impostato)`}
              className={`inline-flex items-center px-2 py-0.5 rounded-lg border border-dashed text-[12px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${refUnitBadgeClass}`}
            >
              {formatPriceEur(lineTotalPrice)}
              {refPerUnitTag}
            </span>
          ) : (
            <div className="flex items-baseline gap-1 whitespace-nowrap shrink-0">
              <span className={`text-[13.5px] font-bold tracking-tight ${priceColorClass}`}>
                {formatPriceEur(lineTotalPrice)}
              </span>
              {isMultipliedPieceTotal ? (
                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-[10.5px] font-bold">
                  ×{qtyFmt}
                </span>
              ) : (
                <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                  {packLabel ? (qtyTag ? qtyTag : `· ${packLabel}`) : qtyTag || unitSuffix}
                </span>
              )}
            </div>
          )}
        </div>
      );
    }

    if (item.nonFood) {
      const explicitPlace =
        item.buyPlace?.trim() && item.buyPlace.trim().toLowerCase() !== 'dove capita'
          ? item.buyPlace.trim()
          : null;
      if (!explicitPlace) return null;
      return (
        <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 truncate">
          {explicitPlace}
        </div>
      );
    }

    return (
      <div className="text-[11px] text-slate-400 dark:text-stone-500 truncate">
        {packLabel || customUnit || item.category}
      </div>
    );
  };

  const activeSortCriterion =
    MOBILE_SORT_CRITERIA.find((c) => c.key === sort.key) ?? MOBILE_SORT_CRITERIA[0];

  const searchBarPortalNode = (
    <div
      ref={searchPortalRef}
      data-grocery-search-portal="true"
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end pointer-events-none ${
        searchOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-[70]'
      }`}
      style={!searchOpen ? { transform: 'translate3d(0, 0, 0)' } : undefined}
    >
      {!searchOpen && undoBanner && onUndoLastRemoval && (
        <div className="pointer-events-auto max-w-lg mx-auto w-[calc(100%-1.5rem)] mb-2 rounded-2xl bg-stone-900/95 dark:bg-spesa-subtle/95 text-white border border-slate-700/80 shadow-xl overflow-hidden animate-undo-toast-in">
          <div className="px-3 py-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <History className="w-4 h-4 text-amber-400 shrink-0" />
              <span className="text-xs font-medium leading-snug line-clamp-2">
                {undoBanner.label}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('success');
                  onUndoLastRemoval();
                }}
                className="min-h-[40px] px-3 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 active:scale-95"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Annulla</span>
                <UndoCountdownSeconds
                  expiresAt={undoBanner.expiresAt}
                  className="ml-0.5 px-1.5 py-0.5 rounded-md bg-stone-950/15 font-mono tabular-nums text-[11px] leading-none"
                />
              </button>
              {onDismissUndoBanner && (
                <button
                  type="button"
                  onClick={onDismissUndoBanner}
                  aria-label="Chiudi avviso annulla"
                  className="min-w-[44px] min-h-[44px] -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-white active:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <div className="h-0.5 w-full bg-amber-400/20">
            <div
              key={undoBanner.actionId}
              className="h-full w-full bg-amber-400 animate-undo-countdown-bar"
            />
          </div>
        </div>
      )}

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
          className={`absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default transition-opacity duration-200 bg-stone-950/22 dark:bg-black/48 backdrop-blur-[2.5px] ${
            isClosingSearch ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
          }`}
        />
      )}

      {(() => {
        const hasSearchSheetPanel = smartSearch.hasQuery || Boolean(sheetNotice);
        return (
          <div
            ref={searchSheetRef}
            onTouchStart={() => {
              if (searchOpenRef.current) markPointerInSheet();
            }}
            onMouseDown={() => {
              if (searchOpenRef.current) markPointerInSheet();
            }}
            className={`relative z-10 touch-manipulation ${
              searchOpen
                ? `${
                    isClosingSearch ? 'pointer-events-none' : 'pointer-events-auto'
                  } w-full max-w-lg mx-auto px-3 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:pb-2 ${
                    hasSearchSheetPanel
                      ? layoutMode === 'grid' && smartSearch.hasQuery
                        ? 'max-h-[min(410px,64%)] group-data-[kb=1]/portal:max-h-[min(320px,68%)]'
                        : 'max-h-[min(365px,58%)] group-data-[kb=1]/portal:max-h-[min(295px,62%)]'
                      : ''
                  } min-h-0 flex flex-col justify-end`
                : 'pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent'
            }`}
            style={{
              transform: searchOpen
                ? dragOffsetY > 0
                  ? `translate3d(0, ${dragOffsetY}px, 0)`
                  : 'translate3d(0, 0, 0)'
                : undefined,
              transition: isDragging ? 'none' : 'transform 210ms cubic-bezier(0.32, 0.72, 0, 1)',
            }}
          >
            {/* Floating Frosted Glass Results Card (only rendered when typing or showing notice) */}
            {searchOpen && hasSearchSheetPanel && (
              <div
                className={`mb-2.5 flex-1 min-h-0 flex flex-col overflow-hidden rounded-3xl bg-white/90 dark:bg-spesa-card/90 backdrop-blur-2xl backdrop-saturate-[185%] border border-white/95 dark:border-white/[0.18] ring-1 ring-slate-900/[0.06] dark:ring-black/35 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.22),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.82),inset_0_1px_0_rgba(255,255,255,0.14)] ${
                  !isDragging && !isClosingSearch && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
                }`}
              >
                {/* Swipe-Down Pill + Feedback */}
                <div
                  onTouchStart={(e) => handleSwipeStart(e, false)}
                  onTouchMove={(e) => handleSwipeMove(e, false)}
                  onTouchEnd={handleSwipeEnd}
                  className="pt-2 pb-1.5 px-3 select-none touch-none shrink-0"
                >
                  <div className="w-8 h-1 rounded-full bg-slate-300/90 dark:bg-white/25 mx-auto" />
                  {sheetNotice && (
                    <div className="mt-1.5 flex items-center justify-center gap-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300 min-w-0">
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{sheetNotice}</span>
                    </div>
                  )}
                </div>

                {/* Scrollable Smart Matches Only When Typing */}
                {smartSearch.hasQuery && (
                  <div
                    ref={resultsScrollRef}
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-3 py-1.5 pb-2.5 space-y-1.5"
                  >
                {layoutMode === 'grid' ? (
                  (smartSearch.unifiedGridEntries.length > 0 || smartSearch.customNewName) ? (
                    <div className="grid grid-cols-2 min-[380px]:grid-cols-3 gap-2.5">
                      {smartSearch.unifiedGridEntries.map((entry) => {
                        if (entry.kind === 'quick') {
                          const { item } = entry;
                          const searchKey = `search-quick-${item.id}`;
                          return (
                            <div
                              key={entry.key}
                              aria-disabled={true}
                              onMouseDown={preventSearchBlurOnPointer}
                              {...makeLongPressHandlers(searchKey, () => {
                                closeMobileSearch({ immediate: true });
                                onOpenNewFormWithPrefill(item.name, item.id);
                              })}
                              className={`relative overflow-hidden min-h-[116px] px-2 pt-3.5 pb-2.5 rounded-2xl bg-gradient-to-b from-emerald-50/95 to-emerald-100/55 dark:from-emerald-900/45 dark:to-emerald-950/60 border-[1.5px] border-dashed border-emerald-500/75 dark:border-emerald-400/60 shadow-[0_3px_10px_-3px_rgba(16,185,129,0.16),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(167,243,208,0.14)] flex flex-col items-center justify-center gap-1.5 text-center cursor-default select-none [-webkit-touch-callout:none] ${getHapticCardClass(searchKey)}`}
                            >
                              {renderHoldProgressBar(searchKey)}
                              <GroceryProductArt
                                name={item.name}
                                category={item.category}
                                className="w-12 h-12 shrink-0"
                                tempDashed
                              />
                              <div className={`w-full font-bold text-slate-900 dark:text-stone-100 break-words [overflow-wrap:anywhere] ${getGridCardNameLayout(item.name, true).textClass}`}>
                                {item.name}
                              </div>
                              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 leading-snug">
                                In lista
                              </span>
                            </div>
                          );
                        }

                        if (entry.kind === 'catalog') {
                          const { product, matchKind, meta } = entry;
                          const sepOrigin = separateOriginById?.get(product.id);
                          const brandGroup = !sepOrigin ? brandGroupByDisplayId?.get(product.id) : undefined;
                          const brandStats = brandGroup ? getBrandGroupStats(brandGroup) : null;
                          const hasMultiOptions =
                            variantDisplayMode !== 'separate' &&
                            !sepOrigin &&
                            (Boolean(brandGroup) || (product.variants?.length ?? 0) >= 2);
                          const hasCatalogVariants =
                            !sepOrigin && !brandGroup && Boolean(product.variants && product.variants.length > 0);
                          const searchVariantId = hasCatalogVariants
                            ? (meta.matchedVariantId ??
                              findClassicVariantForProduct(product)?.id ??
                              product.variants![0].id)
                            : undefined;
                          const searchDisplayTitle = (() => {
                            const baseTitle =
                              !sepOrigin &&
                              !brandGroup &&
                              meta.matchedVariantLabel &&
                              !product.name
                                .toLowerCase()
                                .includes(meta.matchedVariantLabel.toLowerCase())
                                ? meta.matchedVariantLabel
                                    .toLowerCase()
                                    .includes(product.name.toLowerCase())
                                  ? meta.matchedVariantLabel
                                  : `${product.name} · ${meta.matchedVariantLabel}`
                                : product.name;
                            const sBrand = product.brand?.trim();
                            if (
                              variantDisplayMode === 'separate' &&
                              !sepOrigin &&
                              !brandGroup &&
                              sBrand &&
                              !baseTitle.toLowerCase().includes(sBrand.toLowerCase())
                            ) {
                              return `${baseTitle} · ${sBrand}`;
                            }
                            return baseTitle;
                          })();
                          const displayProduct = sepOrigin || brandGroup
                            ? product
                            : resolveDisplayProductForCatalog(product, searchVariantId);
                          const best = getBestSupermarkets(displayProduct);
                          const customUnit = formatCustomUnit(displayProduct.unit);
                          const liquidItem = isItemLiquid(displayProduct);
                          const unitSuffix =
                            displayProduct.nonFood && displayProduct.packSize
                              ? ` · ${displayProduct.packSize}`
                              : !customUnit
                                ? liquidItem
                                  ? '/L'
                                  : '/kg'
                                : customUnit === 'al pezzo'
                                  ? '/pz'
                                  : customUnit === 'al L'
                                    ? '/L'
                                    : `/${customUnit}`;
                          const namedBuyPlace =
                            displayProduct.nonFood &&
                            displayProduct.buyPlace?.trim() &&
                            displayProduct.buyPlace.trim().toLowerCase() !== 'dove capita'
                              ? displayProduct.buyPlace.trim()
                              : null;
                          const searchKey = `search-cat-${product.id}`;
                          const perUnitPriceLabel =
                            best.minPrice !== null
                              ? `${formatPriceEur(best.minPrice)}${unitSuffix}`
                              : null;
                          const selectedOptionCount = !sepOrigin && !brandGroup
                            ? getSelectedOptionCountForProduct(product)
                            : 0;
                          const cartStatus = getCatalogCartStatus(product, cartItems, sepOrigin);
                          const optionBadgeLabel = brandStats
                            ? brandStats.badgeLabel
                            : !sepOrigin
                              ? getProductOptionBadgeLabel(
                                  product,
                                  selectedOptionCount,
                                  true,
                                  cartStatus.inCartCount
                                )
                              : null;
                          const artNotes = sepOrigin
                            ? [sepOrigin.baseProduct.brand, sepOrigin.artNotes ?? product.notes]
                                .filter(Boolean)
                                .join(' ') || undefined
                            : getProductArtOptionNotes(product, searchVariantId);
                          const isSearchAlreadyInList = product.inShoppingList && !hasMultiOptions;
                          const isSearchBlockedByCart = brandStats ? brandStats.isFullyInCart : cartStatus.isFullyInCart;
                          const isSearchBlocked = isSearchAlreadyInList || isSearchBlockedByCart;
                          const isSearchHighlighted =
                            product.inShoppingList || isSearchBlockedByCart;
                          const isSearchClickable = !readOnly && !isSearchBlocked;
                          const handleSearchGridTap = (
                            sourceRect: CartFlightSourceRect | null = null
                          ) => {
                            if (!isSearchClickable) return;
                            triggerHaptic('light');
                            if (brandGroup) {
                              openBrandPicker(brandGroup.id);
                              return;
                            }
                            if (hasMultiOptions) {
                              openFlavorPicker(product, false, searchVariantId);
                              return;
                            }
                            if (sepOrigin && onEnsureVariantInShoppingList) {
                              triggerMobileToListFlight({
                                name: product.name,
                                category: product.category,
                                notes: artNotes,
                                photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                                productId: sepOrigin.baseProduct.id,
                                variantId: sepOrigin.entry.token,
                                sourceRect,
                              });
                              pendingBgScrollRef.current = {
                                key: `cat-${buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token)}`,
                                nameKey: `name-${normalizeGroceryText(product.name)}`,
                              };
                              onEnsureVariantInShoppingList(
                                sepOrigin.baseProduct,
                                sepOrigin.entry.token
                              );
                            } else {
                              triggerMobileToListFlight({
                                name: product.name,
                                category: product.category,
                                notes: artNotes,
                                photoDataUrl: product.photoDataUrl,
                                productId: product.id,
                                sourceRect,
                              });
                              pendingBgScrollRef.current = {
                                key: `cat-${product.id}`,
                                nameKey: `name-${normalizeGroceryText(product.name)}`,
                              };
                              onEnsureInShoppingList(product);
                            }
                            showSheetNotice(`${product.name} aggiunto alla lista`);
                            setMobileQuery('');
                            if (resultsScrollRef.current) {
                              resultsScrollRef.current.scrollTop = 0;
                            }
                            keepSearchKeyboardFocus();
                          };
                          return (
                            <div
                              key={entry.key}
                              className={`relative overflow-hidden min-h-[116px] rounded-2xl border transition-all ${
                                isSearchBlockedByCart
                                  ? 'bg-emerald-50/40 dark:bg-emerald-950/25 border-dashed border-emerald-500/60 dark:border-emerald-400/45 shadow-none opacity-[0.76]'
                                  : product.inShoppingList
                                    ? 'bg-gradient-to-b from-emerald-50/95 to-emerald-100/55 dark:from-emerald-900/45 dark:to-emerald-950/60 border-emerald-400/80 dark:border-emerald-500/45 shadow-[0_3px_10px_-3px_rgba(16,185,129,0.16),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(167,243,208,0.14)]'
                                    : 'bg-white dark:bg-spesa-subtle/85 border-slate-200/95 dark:border-spesa-border-strong/90 shadow-[0_3px_10px_-3px_rgba(15,23,42,0.09),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]'
                              } ${getHapticCardClass(searchKey)}`}
                            >
                              {renderHoldProgressBar(searchKey)}
                              {renderGridStoreCornerTag(
                                displayProduct,
                                isSearchHighlighted,
                                Boolean(product.photoDataUrl)
                              )}
                              {product.photoDataUrl && (
                                <button
                                  type="button"
                                  onMouseDown={preventSearchBlurOnPointer}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onPreviewPhoto(sepOrigin ? sepOrigin.baseProduct : product);
                                  }}
                                  aria-label={`Vedi foto grande di ${searchDisplayTitle}`}
                                  className="absolute top-1 right-1 z-10 w-9 h-9 rounded-xl overflow-hidden border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-xs active:scale-95"
                                >
                                  <img
                                    src={product.photoDataUrl}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    draggable={false}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              )}
                              <div
                                role={isSearchClickable ? 'button' : undefined}
                                tabIndex={isSearchClickable ? 0 : -1}
                                aria-disabled={isSearchBlocked ? true : undefined}
                                onMouseDown={preventSearchBlurOnPointer}
                                {...makeLongPressHandlers(searchKey, () => {
                                  if (brandGroup) {
                                    openBrandPicker(brandGroup.id);
                                    return;
                                  }
                                  closeMobileSearch({ immediate: true });
                                  if (sepOrigin) {
                                    const sepOpts = {
                                      ...(sepOrigin.entry.variantId
                                        ? { initialVariantId: sepOrigin.entry.variantId }
                                        : {}),
                                    };
                                    onOpenEditForm(
                                      sepOrigin.baseProduct,
                                      Object.keys(sepOpts).length > 0 ? sepOpts : undefined
                                    );
                                    return;
                                  }
                                  const initOpts = getDefaultInitialOptionArgs(
                                    product,
                                    searchVariantId
                                  );
                                  onOpenEditForm(
                                    product,
                                    Object.keys(initOpts).length > 0 ? initOpts : undefined
                                  );
                                })}
                                onClick={(e) => {
                                  if (consumeLongPressSuppressClick()) return;
                                  handleSearchGridTap(getElementRectSnapshot(e.currentTarget));
                                }}
                                onKeyDown={(e) => {
                                  if (isSearchClickable && (e.key === 'Enter' || e.key === ' ')) {
                                    e.preventDefault();
                                    handleSearchGridTap(getElementRectSnapshot(e.currentTarget));
                                  }
                                }}
                                className={`w-full h-full px-2 ${getGridCornerTagTopPaddingClass(
                                  displayProduct,
                                  true
                                )} pb-2.5 flex flex-col items-center justify-center gap-1.5 text-center select-none [-webkit-touch-callout:none] ${
                                  isSearchClickable ? 'active:scale-[0.96] cursor-pointer' : 'cursor-default'
                                }`}
                              >
                                <GroceryProductArt
                                  name={product.name}
                                  category={product.category}
                                  notes={artNotes}
                                  className="w-12 h-12 shrink-0"
                                  muted={!product.inShoppingList && !isSearchBlockedByCart}
                                />
                                <div className={`w-full font-bold text-slate-900 dark:text-stone-100 break-words [overflow-wrap:anywhere] ${getGridCardNameLayout(searchDisplayTitle, true).textClass}`}>
                                  {matchKind === 'smart' && (
                                    <Sparkles
                                      aria-hidden="true"
                                      className="inline-block w-3 h-3 text-amber-500 mr-0.5 align-text-top"
                                    />
                                  )}
                                  {searchDisplayTitle}
                                </div>
                                {isSearchBlockedByCart && !hasMultiOptions ? (
                                  <span className="max-w-full inline-flex items-center justify-center gap-1 truncate text-[11px] font-semibold leading-snug text-emerald-700 dark:text-emerald-300">
                                    <ShoppingCart className="w-3 h-3 shrink-0" />
                                    <span>Nel carrello</span>
                                  </span>
                                ) : perUnitPriceLabel ? (
                                  displayProduct.nonFood &&
                                  displayProduct.packSize &&
                                  displayProduct.packSize.trim().length > 6 ? (
                                    <div className="max-w-full flex flex-col items-center justify-center leading-tight">
                                      <span
                                        className={`inline-flex items-center justify-center gap-0.5 text-[11.5px] font-bold tabular-nums whitespace-nowrap ${
                                          product.inShoppingList
                                            ? 'text-emerald-700 dark:text-emerald-300'
                                            : 'text-slate-700 dark:text-stone-200'
                                        }`}
                                      >
                                        {product.inShoppingList && !hasMultiOptions && (
                                          <Check className="w-3 h-3 shrink-0" />
                                        )}
                                        <span>{formatPriceEur(best.minPrice!)}</span>
                                      </span>
                                      <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 max-w-full break-words text-center">
                                        {displayProduct.packSize}
                                      </span>
                                    </div>
                                  ) : (
                                    <span
                                      className={`max-w-full inline-flex items-center justify-center gap-0.5 truncate text-[11.5px] font-bold tabular-nums leading-snug ${
                                        product.inShoppingList
                                          ? 'text-emerald-700 dark:text-emerald-300'
                                          : 'text-slate-700 dark:text-stone-200'
                                      }`}
                                    >
                                      {product.inShoppingList && !hasMultiOptions && (
                                        <Check className="w-3 h-3 shrink-0" />
                                      )}
                                      <span className="truncate leading-snug">{perUnitPriceLabel}</span>
                                    </span>
                                  )
                                ) : !hasMultiOptions ? (
                                  <span
                                    className={`max-w-full truncate text-[11px] font-semibold leading-snug ${
                                      product.inShoppingList
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-sky-700 dark:text-sky-300'
                                    }`}
                                  >
                                    {product.inShoppingList ? 'In lista' : namedBuyPlace || 'Aggiungi'}
                                  </span>
                                ) : null}
                                {optionBadgeLabel && (
                                  <span
                                    className={`max-w-full truncate text-[10.5px] font-semibold leading-tight ${
                                      selectedOptionCount > 0 || cartStatus.isAnyInCart
                                        ? 'text-emerald-700 dark:text-emerald-300'
                                        : 'text-sky-700 dark:text-sky-300'
                                    }`}
                                  >
                                    {optionBadgeLabel}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        }

                        const { suggestion: sug } = entry;
                        const sugKey = `search-sug-${sug.name}`;
                        const isSugInCart =
                          isQuickNameInCart(sug.name, cartItems) ||
                          (cartItems ?? []).some(
                            (c) =>
                              c.kind === 'quick' && areGroceryNamesEquivalent(c.name, sug.name)
                          );
                        return (
                          <button
                            key={entry.key}
                            type="button"
                            disabled={readOnly || isSugInCart}
                            onMouseDown={preventSearchBlurOnPointer}
                            {...makeLongPressHandlers(sugKey, () => {
                              closeMobileSearch({ immediate: true });
                              setMobileQuery('');
                              onOpenNewFormWithPrefill(sug.name);
                            })}
                            onClick={(e) => {
                              if (isSugInCart || consumeLongPressSuppressClick()) return;
                              const srcRect = getElementRectSnapshot(e.currentTarget);
                              pendingBgScrollRef.current = {
                                key: `name-${normalizeGroceryText(sug.name)}`,
                                nameKey: `name-${normalizeGroceryText(sug.name)}`,
                              };
                              const added = onAddQuickItem(sug.name);
                              if (added) {
                                triggerMobileToListFlight({
                                  name: sug.name,
                                  category: sug.category,
                                  tempDashed: true,
                                  sourceRect: srcRect,
                                });
                                triggerHaptic('success');
                                showSheetNotice(`${sug.name} aggiunto alla lista temporanea`);
                                setMobileQuery('');
                                if (resultsScrollRef.current) {
                                  resultsScrollRef.current.scrollTop = 0;
                                }
                              } else {
                                pendingBgScrollRef.current = null;
                              }
                              keepSearchKeyboardFocus();
                            }}
                            className={`relative overflow-hidden min-h-[116px] px-2 pt-3.5 pb-2.5 rounded-2xl border flex flex-col items-center justify-center gap-1.5 text-center transition-transform select-none [-webkit-touch-callout:none] ${
                              isSugInCart
                                ? 'border-dashed border-emerald-500/60 dark:border-emerald-400/45 bg-emerald-50/40 dark:bg-emerald-950/25 opacity-[0.76] cursor-default'
                                : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-subtle/80 shadow-[0_3px_10px_-3px_rgba(15,23,42,0.09),inset_0_1px_0_rgba(255,255,255,0.9)] dark:shadow-[0_4px_12px_-3px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.08)] active:scale-[0.96]'
                            } ${getHapticCardClass(sugKey)}`}
                          >
                            {renderHoldProgressBar(sugKey)}
                            <Sparkles
                              aria-hidden="true"
                              className="pointer-events-none absolute top-2 left-2 w-3.5 h-3.5 text-amber-500/80"
                            />
                            <GroceryProductArt
                              name={sug.name}
                              category={sug.category}
                              className="w-12 h-12 shrink-0"
                            />
                            <div className={`w-full font-bold text-slate-900 dark:text-stone-100 break-words [overflow-wrap:anywhere] ${getGridCardNameLayout(sug.name, true).textClass}`}>
                              {sug.name}
                            </div>
                            {isSugInCart ? (
                              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 leading-snug">
                                <ShoppingCart className="w-3 h-3 shrink-0" />
                                <span>Nel carrello</span>
                              </span>
                            ) : (
                              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-0.5 leading-snug">
                                <Plus className="w-3 h-3" />
                                <span>Lista</span>
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {smartSearch.customNewName && (() => {
                        const isCustomInCart =
                          isQuickNameInCart(smartSearch.customNewName, cartItems) ||
                          (cartItems ?? []).some(
                            (c) =>
                              c.kind === 'quick' &&
                              areGroceryNamesEquivalent(c.name, smartSearch.customNewName)
                          );
                        return (
                        <button
                          key="search-new-item-tile"
                          type="button"
                          disabled={readOnly || isCustomInCart}
                          onMouseDown={preventSearchBlurOnPointer}
                          {...makeLongPressHandlers('search-new-item', () => {
                            const formatted = smartSearch.customNewName;
                            if (!formatted) return;
                            closeMobileSearch({ immediate: true });
                            setMobileQuery('');
                            onOpenNewFormWithPrefill(formatted);
                          })}
                          onClick={(e) => {
                            if (isCustomInCart || consumeLongPressSuppressClick()) return;
                            const formatted = smartSearch.customNewName;
                            if (!formatted) return;
                            const srcRect = getElementRectSnapshot(e.currentTarget);
                            const normKey = `name-${normalizeGroceryText(formatted)}`;
                            pendingBgScrollRef.current = {
                              key: normKey,
                              nameKey: normKey,
                            };
                            const added = onAddQuickItem(formatted);
                            if (added) {
                              triggerMobileToListFlight({
                                name: formatted,
                                category: smartSearch.guessedCategory,
                                tempDashed: true,
                                sourceRect: srcRect,
                              });
                              triggerHaptic('success');
                              showSheetNotice(`${formatted} aggiunto alla lista temporanea`);
                              setMobileQuery('');
                              if (resultsScrollRef.current) {
                                resultsScrollRef.current.scrollTop = 0;
                              }
                            } else {
                              pendingBgScrollRef.current = null;
                            }
                            keepSearchKeyboardFocus();
                          }}
                          className={`relative overflow-hidden min-h-[116px] px-2 pt-3.5 pb-2.5 rounded-2xl border-[1.5px] border-dashed flex flex-col items-center justify-center gap-1.5 text-center transition-transform select-none [-webkit-touch-callout:none] ${
                            isCustomInCart
                              ? 'border-emerald-500/60 dark:border-emerald-400/45 bg-emerald-50/40 dark:bg-emerald-950/25 opacity-[0.76] cursor-default'
                              : 'border-emerald-500/75 dark:border-emerald-400/65 bg-emerald-50/70 dark:bg-emerald-950/30 active:scale-[0.96]'
                          } ${getHapticCardClass('search-new-item')}`}
                        >
                          {renderHoldProgressBar('search-new-item')}
                          <GroceryProductArt
                            name={smartSearch.customNewName}
                            category={smartSearch.guessedCategory}
                            className="w-12 h-12 shrink-0"
                          />
                          <div className={`w-full font-bold text-slate-900 dark:text-stone-100 break-words [overflow-wrap:anywhere] ${getGridCardNameLayout(smartSearch.customNewName, true).textClass}`}>
                            {smartSearch.customNewName}
                          </div>
                          {isCustomInCart ? (
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1 leading-snug">
                              <ShoppingCart className="w-3 h-3 shrink-0" />
                              <span>Nel carrello</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-0.5 leading-snug">
                              <Plus className="w-3 h-3" />
                              <span>Lista</span>
                            </span>
                          )}
                        </button>
                        );
                      })()}
                    </div>
                  ) : null
                ) : (
                  <>
                {/* Quick Items matching query */}
                {smartSearch.quickMatches.map(({ item }) => {
                  const searchKey = `search-quick-${item.id}`;
                  return (
                  <div
                    key={item.id}
                    aria-disabled={true}
                    onMouseDown={preventSearchBlurOnPointer}
                    {...makeLongPressHandlers(searchKey, () => {
                      closeMobileSearch({ immediate: true });
                      onOpenNewFormWithPrefill(item.name, item.id);
                    })}
                    className={`relative overflow-hidden w-full min-h-[56px] px-3.5 py-2 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/35 border-[1.5px] border-dashed border-emerald-500/75 dark:border-emerald-400/60 flex items-center justify-between gap-2.5 text-left cursor-default select-none [-webkit-touch-callout:none] ${getHapticCardClass(searchKey)}`}
                  >
                    {renderHoldProgressBar(searchKey)}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <GroceryProductArt name={item.name} category={item.category} className="w-9 h-9" tempDashed />
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-100 line-clamp-2">
                          {item.name}
                        </div>
                        <div className="text-xs leading-snug break-words text-emerald-700/80 dark:text-emerald-300/80">
                          {item.nonFood && item.buyPlace && item.buyPlace.trim().toLowerCase() !== 'dove capita'
                            ? `${item.buyPlace} · `
                            : ''}
                          {item.category} · Lista temp. · tieni premuto
                        </div>
                      </div>
                    </div>
                    <span className="text-[13px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                      In lista
                    </span>
                  </div>
                  );
                })}

                {/* Primary Catalog Matches */}
                {smartSearch.primaryCatalogMatches.map(({ product, meta }) => {
                  const sepOrigin = separateOriginById?.get(product.id);
                  const brandGroup = !sepOrigin ? brandGroupByDisplayId?.get(product.id) : undefined;
                  const brandStats = brandGroup ? getBrandGroupStats(brandGroup) : null;
                  const hasCatalogVariants =
                    !sepOrigin && !brandGroup && Boolean(product.variants && product.variants.length > 0);
                  const searchVariantId = hasCatalogVariants
                    ? (meta.matchedVariantId ??
                      findClassicVariantForProduct(product)?.id ??
                      product.variants![0].id)
                    : undefined;
                  const searchDisplayTitle = (() => {
                    const baseTitle =
                      !sepOrigin &&
                      !brandGroup &&
                      meta.matchedVariantLabel &&
                      !product.name.toLowerCase().includes(meta.matchedVariantLabel.toLowerCase())
                        ? meta.matchedVariantLabel.toLowerCase().includes(product.name.toLowerCase())
                          ? meta.matchedVariantLabel
                          : `${product.name} · ${meta.matchedVariantLabel}`
                        : product.name;
                    const sBrand = product.brand?.trim();
                    if (
                      variantDisplayMode === 'separate' &&
                      !sepOrigin &&
                      !brandGroup &&
                      sBrand &&
                      !baseTitle.toLowerCase().includes(sBrand.toLowerCase())
                    ) {
                      return `${baseTitle} · ${sBrand}`;
                    }
                    return baseTitle;
                  })();
                  const displayProduct = sepOrigin || brandGroup
                    ? product
                    : resolveDisplayProductForCatalog(product, searchVariantId);
                  const best = getBestSupermarkets(displayProduct);
                  const customUnit = formatCustomUnit(displayProduct.unit);
                  const liquidItem = isItemLiquid(displayProduct);
                  const unitSuffix =
                    displayProduct.nonFood && displayProduct.packSize
                      ? ` · ${displayProduct.packSize}`
                      : !customUnit
                        ? liquidItem
                          ? '/L'
                          : '/kg'
                        : customUnit === 'al pezzo'
                          ? '/pz'
                          : customUnit === 'al L'
                            ? '/L'
                            : `/${customUnit}`;
                  const namedBuyPlace =
                    displayProduct.buyPlace?.trim() &&
                    displayProduct.buyPlace.trim().toLowerCase() !== 'dove capita'
                      ? displayProduct.buyPlace.trim()
                      : null;
                  const hasCornerTag =
                    (best.bestIds.length > 0 || best.winningPlaceLabels.length > 0 || Boolean(namedBuyPlace)) &&
                    (best.minPrice !== null || Boolean(namedBuyPlace));
                  const searchKey = `search-cat-${product.id}`;
                  const hasMultiOptions =
                    variantDisplayMode !== 'separate' &&
                    !sepOrigin &&
                    (Boolean(brandGroup) || (product.variants?.length ?? 0) >= 2);
                  const selectedOptionCount = !sepOrigin && !brandGroup
                    ? getSelectedOptionCountForProduct(product)
                    : 0;
                  const cartStatus = getCatalogCartStatus(product, cartItems, sepOrigin);
                  const optionSummaryText = brandStats
                    ? brandStats.badgeLabel
                    : !sepOrigin
                      ? getProductOptionBadgeLabel(
                          product,
                          selectedOptionCount,
                          false,
                          cartStatus.inCartCount
                        )
                      : null;
                  const artNotes = sepOrigin
                    ? [sepOrigin.baseProduct.brand, sepOrigin.artNotes ?? product.notes]
                        .filter(Boolean)
                        .join(' ') || undefined
                    : getProductArtOptionNotes(product, searchVariantId);
                  const winningPlaceKeys = new Set(
                    best.winningPlaceLabels.map((label) => label.toLowerCase())
                  );
                  const extraPlaceHints = [...best.placePrices]
                    .sort((a, b) => a.place.localeCompare(b.place, 'it', { sensitivity: 'base' }))
                    .filter((pp) => !winningPlaceKeys.has(pp.place.toLowerCase()))
                    .map((pp) => `${pp.place} ${formatPriceEur(pp.price)}${unitSuffix}`);
                  const placePriceExtra =
                    extraPlaceHints.length > 0 ? ` · ${extraPlaceHints.join(' · ')}` : '';
                  const bestText =
                    best.bestOverallLabel && best.minPrice !== null
                      ? `${formatPriceEur(best.minPrice)}${unitSuffix}${placePriceExtra}`
                      : namedBuyPlace;
                  const isSearchAlreadyInList = product.inShoppingList && !hasMultiOptions;
                  const isSearchBlockedByCart = brandStats ? brandStats.isFullyInCart : cartStatus.isFullyInCart;
                  const isSearchBlocked = isSearchAlreadyInList || isSearchBlockedByCart;
                  const isSearchHighlighted =
                    product.inShoppingList || isSearchBlockedByCart;
                  const isSearchClickable = !readOnly && !isSearchBlocked;
                  const handlePrimarySearchListTap = (
                    sourceRect: CartFlightSourceRect | null = null
                  ) => {
                    if (!isSearchClickable) return;
                    triggerHaptic('light');
                    if (brandGroup) {
                      openBrandPicker(brandGroup.id);
                      return;
                    }
                    if (hasMultiOptions) {
                      openFlavorPicker(product, false, searchVariantId);
                      return;
                    }
                    if (sepOrigin && onEnsureVariantInShoppingList) {
                      triggerMobileToListFlight({
                        name: product.name,
                        category: product.category,
                        notes: artNotes,
                        photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                        productId: sepOrigin.baseProduct.id,
                        variantId: sepOrigin.entry.token,
                        sourceRect,
                      });
                      pendingBgScrollRef.current = {
                        key: `cat-${buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token)}`,
                        nameKey: `name-${normalizeGroceryText(product.name)}`,
                      };
                      onEnsureVariantInShoppingList(sepOrigin.baseProduct, sepOrigin.entry.token);
                    } else {
                      triggerMobileToListFlight({
                        name: product.name,
                        category: product.category,
                        notes: artNotes,
                        photoDataUrl: product.photoDataUrl,
                        productId: product.id,
                        sourceRect,
                      });
                      pendingBgScrollRef.current = {
                        key: `cat-${product.id}`,
                        nameKey: `name-${normalizeGroceryText(product.name)}`,
                      };
                      onEnsureInShoppingList(product);
                    }
                    showSheetNotice(`${product.name} aggiunto alla lista`);
                    setMobileQuery('');
                    if (resultsScrollRef.current) {
                      resultsScrollRef.current.scrollTop = 0;
                    }
                    keepSearchKeyboardFocus();
                  };
                  return (
                    <div
                      key={product.id}
                      className={`relative overflow-hidden min-h-[56px] px-3.5 ${
                        hasCornerTag
                          ? `${getGridCornerTagTopPaddingClass(displayProduct, false)} pb-2`
                          : 'py-2'
                      } rounded-2xl border flex items-center gap-2.5 transition-all ${
                        isSearchBlockedByCart
                          ? 'bg-emerald-50/40 dark:bg-emerald-950/25 border-dashed border-emerald-500/60 dark:border-emerald-400/45 shadow-none opacity-[0.76]'
                          : product.inShoppingList
                            ? 'bg-emerald-50/95 dark:bg-emerald-950/40 border-emerald-300/80 dark:border-emerald-500/45 shadow-xs'
                            : 'bg-white dark:bg-spesa-subtle/75 border-slate-200/95 dark:border-spesa-border-strong/80 shadow-xs'
                      } ${getHapticCardClass(searchKey)}`}
                    >
                      {renderHoldProgressBar(searchKey)}
                      {renderGridStoreCornerTag(displayProduct, isSearchHighlighted, false, false)}
                      <div
                        role={isSearchClickable ? 'button' : undefined}
                        tabIndex={isSearchClickable ? 0 : -1}
                        aria-disabled={isSearchBlocked ? true : undefined}
                        onMouseDown={preventSearchBlurOnPointer}
                        {...makeLongPressHandlers(searchKey, () => {
                          if (brandGroup) {
                            openBrandPicker(brandGroup.id);
                            return;
                          }
                          closeMobileSearch({ immediate: true });
                          if (sepOrigin) {
                            const sepOpts = {
                              ...(sepOrigin.entry.variantId
                                ? { initialVariantId: sepOrigin.entry.variantId }
                                : {}),
                            };
                            onOpenEditForm(
                              sepOrigin.baseProduct,
                              Object.keys(sepOpts).length > 0 ? sepOpts : undefined
                            );
                            return;
                          }
                          const initOpts = getDefaultInitialOptionArgs(product, searchVariantId);
                          onOpenEditForm(
                            product,
                            Object.keys(initOpts).length > 0 ? initOpts : undefined
                          );
                        })}
                        onClick={(e) => {
                          if (consumeLongPressSuppressClick()) return;
                          handlePrimarySearchListTap(getElementRectSnapshot(e.currentTarget));
                        }}
                        onKeyDown={(e) => {
                          if (isSearchClickable && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            handlePrimarySearchListTap(getElementRectSnapshot(e.currentTarget));
                          }
                        }}
                        className={`flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 text-left select-none [-webkit-touch-callout:none] ${
                          isSearchClickable ? 'active:scale-[0.98] cursor-pointer' : 'cursor-default'
                        }`}
                      >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <GroceryProductArt
                              name={product.name}
                              category={product.category}
                              notes={artNotes}
                              className="w-9 h-9"
                              muted={!product.inShoppingList && !isSearchBlockedByCart}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-100 flex items-start gap-1.5">
                                <span className="line-clamp-2">{searchDisplayTitle}</span>
                                {meta.matchKind === 'smart' && (
                                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                                )}
                              </div>
                              <div className="text-xs leading-snug break-words text-slate-500 dark:text-stone-400 font-sans tabular-nums">
                                {[
                                  optionSummaryText,
                                  product.category,
                                  bestText,
                                ]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </div>
                            </div>
                          </div>

                          <span
                            className={`text-[13px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                              isSearchBlockedByCart || product.inShoppingList
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-sky-700 dark:text-sky-300'
                            }`}
                          >
                            {isSearchBlockedByCart ? (
                              <>
                                <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                                <span>Nel carrello</span>
                              </>
                            ) : hasMultiOptions ? (
                              selectedOptionCount > 0 ? 'In lista' : 'Aggiungi'
                            ) : product.inShoppingList ? (
                              'In lista'
                            ) : (
                              'Aggiungi'
                            )}
                          </span>
                        </div>
                        {product.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => onPreviewPhoto(sepOrigin ? sepOrigin.baseProduct : product)}
                            aria-label={`Vedi foto grande di ${product.name}`}
                            className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shrink-0 active:scale-95"
                          >
                            <img
                              src={product.photoDataUrl}
                              alt=""
                              loading="lazy"
                              decoding="async"
                              draggable={false}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {/* Smart dictionary suggestions & related catalog items */}
                  {(smartSearch.suggestions.length > 0 || smartSearch.relatedCatalogMatches.length > 0) && (
                    <div className="pt-1 space-y-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 px-1 pt-0.5">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        <span>Suggerimenti intelligenti</span>
                      </div>
                      {smartSearch.suggestions.map((sug) => {
                        const sugKey = `search-sug-${sug.name}`;
                        const isSugInCart =
                          isQuickNameInCart(sug.name, cartItems) ||
                          (cartItems ?? []).some(
                            (c) =>
                              c.kind === 'quick' && areGroceryNamesEquivalent(c.name, sug.name)
                          );
                        return (
                          <div
                            key={sug.name}
                            className={`relative overflow-hidden min-h-[56px] px-3.5 py-2 rounded-2xl border flex items-center gap-2.5 transition-all ${
                              isSugInCart
                                ? 'border-dashed border-emerald-500/60 dark:border-emerald-400/45 bg-emerald-50/40 dark:bg-emerald-950/25 opacity-[0.76]'
                                : 'border-slate-200/90 dark:border-spesa-border bg-white dark:bg-spesa-card/75'
                            } ${getHapticCardClass(sugKey)}`}
                          >
                            {renderHoldProgressBar(sugKey)}
                            <button
                              type="button"
                              disabled={readOnly || isSugInCart}
                              onMouseDown={preventSearchBlurOnPointer}
                              {...makeLongPressHandlers(sugKey, () => {
                                closeMobileSearch({ immediate: true });
                                setMobileQuery('');
                                onOpenNewFormWithPrefill(sug.name);
                              })}
                              onClick={(e) => {
                                if (isSugInCart || consumeLongPressSuppressClick()) return;
                                const srcRect = getElementRectSnapshot(e.currentTarget);
                                pendingBgScrollRef.current = {
                                  key: `name-${normalizeGroceryText(sug.name)}`,
                                  nameKey: `name-${normalizeGroceryText(sug.name)}`,
                                };
                                const added = onAddQuickItem(sug.name);
                                if (added) {
                                  triggerMobileToListFlight({
                                    name: sug.name,
                                    category: sug.category,
                                    tempDashed: true,
                                    sourceRect: srcRect,
                                  });
                                  triggerHaptic('success');
                                  showSheetNotice(`${sug.name} aggiunto alla lista temporanea`);
                                  setMobileQuery('');
                                  if (resultsScrollRef.current) {
                                    resultsScrollRef.current.scrollTop = 0;
                                  }
                                } else {
                                  pendingBgScrollRef.current = null;
                                }
                                keepSearchKeyboardFocus();
                              }}
                              className={`flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 text-left select-none [-webkit-touch-callout:none] ${
                                isSugInCart ? 'cursor-default' : 'active:scale-[0.98]'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <GroceryProductArt
                                  name={sug.name}
                                  category={sug.category}
                                  className="w-9 h-9"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-100 line-clamp-2">
                                    {sug.name}
                                  </div>
                                  <div className="text-xs leading-snug break-words text-slate-500 dark:text-stone-400">
                                    {sug.nonFood && sug.buyPlace && sug.buyPlace.trim().toLowerCase() !== 'dove capita'
                                      ? `${sug.buyPlace} · `
                                      : ''}
                                    {sug.category} · Lista temp. · tieni premuto
                                  </div>
                                </div>
                              </div>
                              {isSugInCart ? (
                                <span className="text-[13px] font-semibold shrink-0 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                                  <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                                  <span>Nel carrello</span>
                                </span>
                              ) : (
                                <span className="text-[13px] font-semibold shrink-0 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                                  <Plus className="w-4 h-4" />
                                  <span>Aggiungi</span>
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                      {smartSearch.relatedCatalogMatches.map(({ product, meta }) => {
                        const sepOrigin = separateOriginById?.get(product.id);
                        const brandGroup = !sepOrigin ? brandGroupByDisplayId?.get(product.id) : undefined;
                        const brandStats = brandGroup ? getBrandGroupStats(brandGroup) : null;
                        const hasCatalogVariants =
                          !sepOrigin && !brandGroup && Boolean(product.variants && product.variants.length > 0);
                        const searchVariantId = hasCatalogVariants
                          ? (meta.matchedVariantId ??
                            findClassicVariantForProduct(product)?.id ??
                            product.variants![0].id)
                          : undefined;
                        const searchDisplayTitle = (() => {
                          const baseTitle =
                            !sepOrigin &&
                            !brandGroup &&
                            meta.matchedVariantLabel &&
                            !product.name
                              .toLowerCase()
                              .includes(meta.matchedVariantLabel.toLowerCase())
                              ? meta.matchedVariantLabel
                                  .toLowerCase()
                                  .includes(product.name.toLowerCase())
                                ? meta.matchedVariantLabel
                                : `${product.name} · ${meta.matchedVariantLabel}`
                              : product.name;
                          const sBrand = product.brand?.trim();
                          if (
                            variantDisplayMode === 'separate' &&
                            !sepOrigin &&
                            !brandGroup &&
                            sBrand &&
                            !baseTitle.toLowerCase().includes(sBrand.toLowerCase())
                          ) {
                            return `${baseTitle} · ${sBrand}`;
                          }
                          return baseTitle;
                        })();
                        const displayProduct = sepOrigin || brandGroup
                          ? product
                          : resolveDisplayProductForCatalog(product, searchVariantId);
                        const best = getBestSupermarkets(displayProduct);
                        const customUnit = formatCustomUnit(displayProduct.unit);
                        const liquidItem = isItemLiquid(displayProduct);
                        const unitSuffix =
                          displayProduct.nonFood && displayProduct.packSize
                            ? ` · ${displayProduct.packSize}`
                            : !customUnit
                              ? liquidItem
                                ? '/L'
                                : '/kg'
                              : customUnit === 'al pezzo'
                                ? '/pz'
                                : customUnit === 'al L'
                                  ? '/L'
                                  : `/${customUnit}`;
                        const namedBuyPlace =
                          displayProduct.buyPlace?.trim() &&
                          displayProduct.buyPlace.trim().toLowerCase() !== 'dove capita'
                            ? displayProduct.buyPlace.trim()
                            : null;
                        const hasCornerTag =
                          (best.bestIds.length > 0 || best.winningPlaceLabels.length > 0 || Boolean(namedBuyPlace)) &&
                          (best.minPrice !== null || Boolean(namedBuyPlace));
                        const searchKey = `search-cat-${product.id}`;
                        const hasMultiOptions =
                          variantDisplayMode !== 'separate' &&
                          !sepOrigin &&
                          (Boolean(brandGroup) || (product.variants?.length ?? 0) >= 2);
                        const selectedOptionCount = !sepOrigin && !brandGroup
                          ? getSelectedOptionCountForProduct(product)
                          : 0;
                        const cartStatus = getCatalogCartStatus(product, cartItems, sepOrigin);
                        const optionSummaryText = brandStats
                          ? brandStats.badgeLabel
                          : !sepOrigin
                            ? getProductOptionBadgeLabel(
                                product,
                                selectedOptionCount,
                                false,
                                cartStatus.inCartCount
                              )
                            : null;
                        const artNotes = sepOrigin
                          ? [sepOrigin.baseProduct.brand, sepOrigin.artNotes ?? product.notes]
                              .filter(Boolean)
                              .join(' ') || undefined
                          : getProductArtOptionNotes(product, searchVariantId);
                        const bestText =
                          best.bestOverallLabel && best.minPrice !== null
                            ? `${formatPriceEur(best.minPrice)}${unitSuffix}`
                            : namedBuyPlace;
                        const isSearchAlreadyInList = product.inShoppingList && !hasMultiOptions;
                        const isSearchBlockedByCart = brandStats ? brandStats.isFullyInCart : cartStatus.isFullyInCart;
                        const isSearchBlocked = isSearchAlreadyInList || isSearchBlockedByCart;
                        const isSearchHighlighted =
                          product.inShoppingList || isSearchBlockedByCart;
                        const isSearchClickable = !readOnly && !isSearchBlocked;
                        const handleRelatedSearchListTap = (
                          sourceRect: CartFlightSourceRect | null = null
                        ) => {
                          if (!isSearchClickable) return;
                          triggerHaptic('light');
                          if (brandGroup) {
                            openBrandPicker(brandGroup.id);
                            return;
                          }
                          if (hasMultiOptions) {
                            openFlavorPicker(product, false, searchVariantId);
                            return;
                          }
                          if (sepOrigin && onEnsureVariantInShoppingList) {
                            triggerMobileToListFlight({
                              name: product.name,
                              category: product.category,
                              notes: artNotes,
                              photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                              productId: sepOrigin.baseProduct.id,
                              variantId: sepOrigin.entry.token,
                              sourceRect,
                            });
                            pendingBgScrollRef.current = {
                              key: `cat-${buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token)}`,
                              nameKey: `name-${normalizeGroceryText(product.name)}`,
                            };
                            onEnsureVariantInShoppingList(
                              sepOrigin.baseProduct,
                              sepOrigin.entry.token
                            );
                          } else {
                            triggerMobileToListFlight({
                              name: product.name,
                              category: product.category,
                              notes: artNotes,
                              photoDataUrl: product.photoDataUrl,
                              productId: product.id,
                              sourceRect,
                            });
                            pendingBgScrollRef.current = {
                              key: `cat-${product.id}`,
                              nameKey: `name-${normalizeGroceryText(product.name)}`,
                            };
                            onEnsureInShoppingList(product);
                          }
                          showSheetNotice(`${product.name} aggiunto alla lista`);
                          setMobileQuery('');
                          if (resultsScrollRef.current) {
                            resultsScrollRef.current.scrollTop = 0;
                          }
                          keepSearchKeyboardFocus();
                        };
                        return (
                          <div
                            key={product.id}
                            className={`relative overflow-hidden min-h-[56px] px-3.5 ${
                              hasCornerTag
                                ? `${getGridCornerTagTopPaddingClass(displayProduct, false)} pb-2`
                                : 'py-2'
                            } rounded-2xl border flex items-center gap-2.5 transition-all ${
                              isSearchBlockedByCart
                                ? 'bg-emerald-50/40 dark:bg-emerald-950/25 border-dashed border-emerald-500/60 dark:border-emerald-400/45 shadow-none opacity-[0.76]'
                                : product.inShoppingList
                                  ? 'bg-emerald-50/95 dark:bg-emerald-950/40 border-emerald-300/80 dark:border-emerald-500/45 shadow-xs'
                                  : 'bg-white dark:bg-spesa-subtle/75 border-slate-200/95 dark:border-spesa-border-strong/80 shadow-xs'
                            } ${getHapticCardClass(searchKey)}`}
                          >
                            {renderHoldProgressBar(searchKey)}
                            {renderGridStoreCornerTag(displayProduct, isSearchHighlighted, false, false)}
                            <div
                              role={isSearchClickable ? 'button' : undefined}
                              tabIndex={isSearchClickable ? 0 : -1}
                              aria-disabled={isSearchBlocked ? true : undefined}
                              onMouseDown={preventSearchBlurOnPointer}
                              {...makeLongPressHandlers(searchKey, () => {
                                if (brandGroup) {
                                  openBrandPicker(brandGroup.id);
                                  return;
                                }
                                closeMobileSearch({ immediate: true });
                                if (sepOrigin) {
                                  const sepOpts = {
                                    ...(sepOrigin.entry.variantId
                                      ? { initialVariantId: sepOrigin.entry.variantId }
                                      : {}),
                                  };
                                  onOpenEditForm(
                                    sepOrigin.baseProduct,
                                    Object.keys(sepOpts).length > 0 ? sepOpts : undefined
                                  );
                                  return;
                                }
                                const initOpts = getDefaultInitialOptionArgs(
                                  product,
                                  searchVariantId
                                );
                                onOpenEditForm(
                                  product,
                                  Object.keys(initOpts).length > 0 ? initOpts : undefined
                                );
                              })}
                              onClick={(e) => {
                                if (consumeLongPressSuppressClick()) return;
                                handleRelatedSearchListTap(getElementRectSnapshot(e.currentTarget));
                              }}
                              onKeyDown={(e) => {
                                if (isSearchClickable && (e.key === 'Enter' || e.key === ' ')) {
                                  e.preventDefault();
                                  handleRelatedSearchListTap(getElementRectSnapshot(e.currentTarget));
                                }
                              }}
                              className={`flex-1 min-w-0 min-h-[44px] flex items-center justify-between gap-2 text-left select-none [-webkit-touch-callout:none] ${
                                isSearchClickable ? 'active:scale-[0.98] cursor-pointer' : 'cursor-default'
                              }`}
                            >
                              <div className="flex items-center gap-3 min-w-0 flex-1">
                                <GroceryProductArt
                                  name={product.name}
                                  category={product.category}
                                  notes={artNotes}
                                  className="w-9 h-9"
                                  muted={!product.inShoppingList && !isSearchBlockedByCart}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-100 flex items-start gap-1.5">
                                    <span className="line-clamp-2">{searchDisplayTitle}</span>
                                    <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                                  </div>
                                  <div className="text-xs leading-snug break-words text-slate-500 dark:text-stone-400 font-sans tabular-nums">
                                    {[
                                      optionSummaryText,
                                      product.category,
                                      bestText,
                                    ]
                                      .filter(Boolean)
                                      .join(' · ')}
                                  </div>
                                </div>
                              </div>
                              <span
                                className={`text-[13px] font-semibold shrink-0 inline-flex items-center gap-1 ${
                                  isSearchBlockedByCart || product.inShoppingList
                                    ? 'text-emerald-700 dark:text-emerald-300'
                                    : 'text-sky-700 dark:text-sky-300'
                                }`}
                              >
                                {isSearchBlockedByCart ? (
                                  <>
                                    <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                                    <span>Nel carrello</span>
                                  </>
                                ) : hasMultiOptions ? (
                                  selectedOptionCount > 0 ? 'In lista' : 'Aggiungi'
                                ) : product.inShoppingList ? (
                                  'In lista'
                                ) : (
                                  'Aggiungi'
                                )}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  </>
                )}

                  {/* In list mode, add typed custom item as a matching row */}
                  {layoutMode === 'list' && smartSearch.customNewName && (() => {
                    const isCustomInCart =
                      isQuickNameInCart(smartSearch.customNewName, cartItems) ||
                      (cartItems ?? []).some(
                        (c) =>
                          c.kind === 'quick' &&
                          areGroceryNamesEquivalent(c.name, smartSearch.customNewName)
                      );
                    return (
                    <div className="pt-1">
                      <button
                        type="button"
                        disabled={readOnly || isCustomInCart}
                        onMouseDown={preventSearchBlurOnPointer}
                        {...makeLongPressHandlers('search-new-item', () => {
                          const formatted = smartSearch.customNewName;
                          if (!formatted) return;
                          closeMobileSearch({ immediate: true });
                          setMobileQuery('');
                          onOpenNewFormWithPrefill(formatted);
                        })}
                        onClick={() => {
                          if (isCustomInCart || consumeLongPressSuppressClick()) return;
                          const formatted = smartSearch.customNewName;
                          if (!formatted) return;
                          const normKey = `name-${normalizeGroceryText(formatted)}`;
                          pendingBgScrollRef.current = {
                            key: normKey,
                            nameKey: normKey,
                          };
                          const added = onAddQuickItem(formatted);
                          if (added) {
                            triggerHaptic('success');
                            showSheetNotice(`${formatted} aggiunto alla lista temporanea`);
                            setMobileQuery('');
                            if (resultsScrollRef.current) {
                              resultsScrollRef.current.scrollTop = 0;
                            }
                          } else {
                            pendingBgScrollRef.current = null;
                          }
                          keepSearchKeyboardFocus();
                        }}
                        className={`relative overflow-hidden w-full min-h-[56px] px-3.5 py-2 rounded-2xl border-[1.5px] border-dashed text-left flex items-center justify-between gap-2.5 transition-transform select-none [-webkit-touch-callout:none] ${
                          isCustomInCart
                            ? 'border-emerald-500/60 dark:border-emerald-400/45 bg-emerald-50/40 dark:bg-emerald-950/25 opacity-[0.76] cursor-default'
                            : 'border-emerald-500/75 dark:border-emerald-400/65 bg-emerald-50/75 dark:bg-emerald-950/30 active:scale-[0.98]'
                        } ${getHapticCardClass('search-new-item')}`}
                      >
                        {renderHoldProgressBar('search-new-item')}
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <GroceryProductArt
                            name={smartSearch.customNewName}
                            category={smartSearch.guessedCategory}
                            className="w-9 h-9"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-100 line-clamp-2">
                              {smartSearch.customNewName}
                            </div>
                            <div className="text-xs leading-snug break-words text-slate-500 dark:text-stone-400">
                              {smartSearch.guessedNonFood.nonFood
                                ? `${smartSearch.guessedNonFood.defaultPlace} · ${smartSearch.guessedCategory}`
                                : smartSearch.guessedCategory}{' '}
                              · Lista temp. · tieni premuto
                            </div>
                          </div>
                        </div>
                        {isCustomInCart ? (
                          <span className="text-[13px] font-semibold shrink-0 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                            <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                            <span>Nel carrello</span>
                          </span>
                        ) : (
                          <span className="text-[13px] font-semibold shrink-0 text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1">
                            <Plus className="w-4 h-4" />
                            <span>Aggiungi</span>
                          </span>
                        )}
                      </button>
                    </div>
                    );
                  })()}

                {smartSearch.catalogMatches.length === 0 &&
                  smartSearch.quickMatches.length === 0 &&
                  smartSearch.suggestions.length === 0 &&
                  !smartSearch.customNewName && (
                    <div className="text-center text-xs text-slate-500 dark:text-stone-400 py-2">
                      Nessun prodotto trovato nel catalogo per &quot;{mobileQuery.trim()}&quot;.
                    </div>
                  )}
              </div>
            )}
          </div>
        )}

        {/* Always-Mounted Modern Liquid Glass Search Capsule */}
        <div
          ref={idleSearchFormRef}
          role="search"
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
          className={`relative z-10 pointer-events-auto shrink-0 rounded-full backdrop-blur-2xl backdrop-saturate-[190%] transition-all pl-2.5 pr-2 py-1.5 overflow-hidden ${
            searchOpen
              ? 'w-full bg-gradient-to-b from-white/92 via-white/82 to-white/78 dark:from-spesa-strong/82 dark:via-spesa-subtle/78 dark:to-spesa-card/88 border border-white dark:border-white/[0.26] ring-2 ring-emerald-500/35 dark:ring-emerald-400/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.26),0_4px_14px_-2px_rgba(16,185,129,0.16),inset_0_1.5px_0_rgba(255,255,255,0.98)] dark:shadow-[0_18px_40px_-6px_rgba(0,0,0,0.82),0_4px_14px_-2px_rgba(16,185,129,0.18),inset_0_1.5px_0_rgba(255,255,255,0.22)]'
              : 'w-full max-w-lg mx-auto bg-gradient-to-b from-white/88 via-white/76 to-white/70 dark:from-spesa-strong/76 dark:via-spesa-subtle/70 dark:to-spesa-card/82 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] cursor-text touch-manipulation active:scale-[0.985]'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border transition-colors ${
                searchOpen
                  ? 'bg-emerald-500/18 dark:bg-emerald-400/22 border-emerald-500/30 dark:border-emerald-300/30 text-emerald-700 dark:text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
                  : 'bg-brand-500/14 dark:bg-brand-400/20 border-brand-500/25 dark:border-brand-300/25 text-brand-700 dark:text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]'
              }`}
              aria-hidden="true"
            >
              <Search className="w-[16px] h-[16px]" strokeWidth={2.3} />
            </span>
            <input
              ref={searchInputRef}
              type="search"
              size={1}
              enterKeyHint="done"
              autoComplete="off"
              maxLength={80}
              value={mobileQuery}
              onFocus={() => {
                submittedKeepOpenRef.current = false;
                kbOpenedDuringSearchRef.current = false;
                if (blurCloseTimerRef.current !== null) {
                  window.clearTimeout(blurCloseTimerRef.current);
                  blurCloseTimerRef.current = null;
                }
                if (!searchOpen || isClosingSearch) openMobileSearch();
              }}
              onBlur={() => {
                if (
                  !searchOpenRef.current ||
                  submittedKeepOpenRef.current ||
                  pointerInSheetRef.current
                ) {
                  return;
                }
                if (blurCloseTimerRef.current !== null) {
                  window.clearTimeout(blurCloseTimerRef.current);
                }
                blurCloseTimerRef.current = window.setTimeout(() => {
                  blurCloseTimerRef.current = null;
                  if (
                    searchOpenRef.current &&
                    !submittedKeepOpenRef.current &&
                    !pointerInSheetRef.current &&
                    document.activeElement !== searchInputRef.current
                  ) {
                    closeMobileSearch();
                  }
                }, 160);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleMobileSearchSubmit();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  closeMobileSearch();
                }
              }}
              onChange={(e) => {
                if (!searchOpen || isClosingSearch) openMobileSearch();
                setMobileQuery(e.target.value);
              }}
              placeholder="Cerca o aggiungi prodotto..."
              className="w-0 flex-1 min-w-0 min-h-[38px] bg-transparent text-base text-slate-900 dark:text-stone-50 placeholder:text-slate-600/85 dark:placeholder:text-stone-200/80 font-medium focus:outline-none [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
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
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center text-slate-500 hover:text-slate-800 dark:text-stone-300 dark:hover:text-white rounded-full shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
          </div>
        );
      })()}
    </div>
  );

  const activeSettingsFilterCount =
    (selectedCategory !== 'all' ? 1 : 0) +
    (priceFilter !== 'all' ? 1 : 0) +
    (sort.key !== 'name' || sort.dir !== 'asc' ? 1 : 0);

  const settingsPortalNode = settingsOpen ? (
    <SwipeableSheet
      onDismiss={() => setSettingsOpen(false)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[75] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[85vh] flex flex-col animate-sheet-slide-up"
      ariaLabel="Impostazioni Spesa"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Impostazioni Spesa
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {(hasActiveFilters || excludeNonFoodInList || !groupByCategory) && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onResetFilters();
                if (excludeNonFoodInList) {
                  onToggleExcludeNonFoodInList();
                }
                if (!groupByCategory) {
                  setGroupByCategory(true);
                  try {
                    window.localStorage.setItem(MOBILE_GROUPED_STORAGE_KEY, 'true');
                  } catch {
                    // ignore
                  }
                  updateAppSettings({ spesaMobileGroupByCategory: true });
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

      <div className="overflow-y-auto overscroll-contain py-3 space-y-5">
        {/* Sezione 1: Notifiche e Copia lista */}
        {(onOpenSyncModal || totalShoppingListCount > 0) && (
          <div className="space-y-1.5">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
              Lista e notifiche
            </div>
            <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
              {onOpenSyncModal && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setSettingsOpen(false);
                    onOpenSyncModal();
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        pushSubscribedHere
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      <BellRing className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Notifiche e sincronizzazione
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        {pushSubscribedHere
                          ? 'Notifiche attive su questo dispositivo'
                          : 'Avvisi live quando cambia la lista'}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        pushSubscribedHere ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                    />
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500" />
                  </div>
                </button>
              )}

              <button
                type="button"
                disabled={totalShoppingListCount === 0}
                onClick={() => {
                  triggerHaptic('success');
                  void onCopyShoppingList();
                }}
                className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors disabled:opacity-45"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      copiedList
                        ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    }`}
                  >
                    {copiedList ? (
                      <Check className="w-[18px] h-[18px]" />
                    ) : (
                      <Copy className="w-[18px] h-[18px]" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                      {copiedList ? 'Lista copiata negli appunti' : 'Copia lista da comprare'}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                      {totalShoppingListCount === 0
                        ? 'Nessun articolo in lista'
                        : `${totalShoppingListCount} ${
                            totalShoppingListCount === 1 ? 'articolo' : 'articoli'
                          } pronti da incollare`}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0">
                  {copiedList ? 'Copiata' : 'Copia'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Sezione 2: Visualizzazione (Griglia/Elenco, Raggruppa, Solo Alimenti) */}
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
                    Formato prodotti
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    Scegli griglia compatta o elenco
                  </div>
                </div>
              </div>

              <div
                className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                role="group"
                aria-label="Formato visualizzazione"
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

            {onChangeVariantDisplayMode && (
              <div className="px-3.5 py-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 flex items-center justify-center shrink-0">
                      <Layers className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Varianti prodotto
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        {variantDisplayMode === 'grouped'
                          ? 'Un’unica scheda per prodotto'
                          : 'Ogni prodotto mostrato separatamente'}
                      </div>
                    </div>
                  </div>
                </div>

                <div
                  className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                  role="group"
                  aria-label="Visualizzazione varianti prodotto"
                >
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onChangeVariantDisplayMode('separate');
                    }}
                    aria-pressed={variantDisplayMode === 'separate'}
                    className={`min-h-[40px] px-2.5 rounded-lg inline-flex items-center justify-center text-xs font-semibold transition-colors ${
                      variantDisplayMode === 'separate'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    Prodotti separati
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onChangeVariantDisplayMode('grouped');
                    }}
                    aria-pressed={variantDisplayMode === 'grouped'}
                    className={`min-h-[40px] px-2.5 rounded-lg inline-flex items-center justify-center text-xs font-semibold transition-colors ${
                      variantDisplayMode === 'grouped'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'text-slate-600 dark:text-stone-300'
                    }`}
                  >
                    Raggruppati
                  </button>
                </div>
              </div>
            )}

            <button
              type="button"
              role="switch"
              aria-checked={isGroupedActive}
              disabled={selectedCategory !== 'all'}
              onClick={handleToggleGroupByCategory}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors disabled:opacity-50"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isGroupedActive
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Layers className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Raggruppa per categoria
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    {selectedCategory !== 'all'
                      ? 'Disponibile con tutte le categorie'
                      : 'Dividi la lista per reparto'}
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  isGroupedActive
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
                }`}
                aria-hidden="true"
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
              aria-checked={excludeNonFoodInList}
              onClick={() => {
                triggerHaptic('selection');
                onToggleExcludeNonFoodInList();
              }}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    excludeNonFoodInList
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <Utensils className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Solo alimenti
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    {excludeNonFoodInList && hiddenNonFoodInListCount > 0
                      ? `${hiddenNonFoodInListCount} non alimentari nascosti`
                      : 'Nasconde Casa & Altro e non alimentari'}
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  excludeNonFoodInList
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    excludeNonFoodInList ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={hideCartAndVouchers}
              onClick={() => {
                triggerHaptic('selection');
                onChangeHideCartAndVouchers?.(!hideCartAndVouchers);
              }}
              className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    hideCartAndVouchers
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                  }`}
                >
                  <EyeOff className="w-[18px] h-[18px]" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                    Nascondi Buoni pasto e Carrello
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400">
                    {hideCartAndVouchers
                      ? 'Spunta diretto come Bring! · torna in catalogo al tocco'
                      : 'Nasconde la barra in alto e salta il carrello'}
                  </div>
                </div>
              </div>
              <span
                className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                  hideCartAndVouchers
                    ? 'bg-emerald-600 dark:bg-emerald-500'
                    : 'bg-slate-300 dark:bg-spesa-control'
                }`}
                aria-hidden="true"
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    hideCartAndVouchers ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Sezione 3: Ordina prodotti */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Ordina prodotti
          </div>
          <div className="space-y-1.5">
            {MOBILE_SORT_CRITERIA.map((criterion) => {
              const active = sort.key === criterion.key;
              const effectiveDir = active ? sort.dir : criterion.defaultDir;
              const dirLabel =
                effectiveDir === 'asc' ? criterion.ascLabel : criterion.descLabel;

              return (
                <div
                  key={criterion.key}
                  className={`w-full min-h-[50px] pl-3.5 pr-2 rounded-2xl flex items-center justify-between gap-2 transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onSetSort({ key: criterion.key, dir: effectiveDir });
                    }}
                    className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left"
                  >
                    <span>{criterion.label}</span>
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
                    className={`min-h-[38px] px-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1 shrink-0 transition-colors ${
                      active
                        ? 'bg-white/90 dark:bg-spesa-card/90 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35'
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

        {/* Sezione 4: Filtra per prezzi */}
        <div className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            Filtra per prezzi
          </div>
          <div className="space-y-1.5">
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
                      ? `Prezzi incompleti ${storeMeta[bestStoreFilter].label}`
                      : 'Prezzi incompleti',
                  count: missingAnyPricesCount,
                },
                {
                  id: 'missing_kg' as const,
                  label:
                    bestStoreFilter !== 'all'
                      ? `Prezzi al kg incompleti ${storeMeta[bestStoreFilter].label}`
                      : 'Prezzi al kg incompleti',
                  count: missingKgPricesCount,
                },
                {
                  id: 'non_food' as const,
                  label: 'Altri negozi',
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
                  }}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                    active
                      ? opt.id === 'all'
                        ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                        : 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-200 dark:border-amber-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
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
          </div>
        </div>

        {/* Sezione 5: Categoria */}
        <div className="space-y-1.5">
          <div className="px-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
            <Tag className="w-3 h-3 shrink-0" />
            <span>Filtra per categoria</span>
          </div>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onChangeCategory('all');
              }}
              className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                  : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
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
                  }}
                  className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/60 dark:border-spesa-border'
                  }`}
                >
                  <span>{c}</span>
                  {active && (
                    <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </SwipeableSheet>
  ) : null;

  const storePickerPortalNode = storePickerOpen ? (
    <SwipeableSheet
      onDismiss={() => setStorePickerOpen(false)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[75] bg-stone-950/50 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[82vh] flex flex-col animate-sheet-slide-up"
      ariaLabel="Scegli negozio"
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Store className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            Scegli negozio
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setStorePickerOpen(false)}
          className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white shrink-0"
        >
          Chiudi
        </button>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-2">
        {(
          [
            {
              id: 'all' as const,
              title: 'Negozi',
              subtitle: 'Tutti i supermercati a confronto',
              activeCard:
                'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-400 dark:border-emerald-500/60 ring-1 ring-emerald-500/25',
              checkColor: 'text-emerald-600 dark:text-emerald-400',
            },
            {
              id: 'ins' as const,
              title: storeMeta.ins.label,
              subtitle: `Prezzi e offerte ${storeMeta.ins.label}`,
              activeCard:
                'bg-amber-50/90 dark:bg-amber-950/35 border-amber-400 dark:border-amber-500/60 ring-1 ring-amber-500/25',
              checkColor: 'text-amber-600 dark:text-amber-400',
            },
            {
              id: 'conad' as const,
              title: storeMeta.conad.label,
              subtitle: `Prezzi e offerte ${storeMeta.conad.label}`,
              activeCard:
                'bg-orange-50/90 dark:bg-orange-950/35 border-orange-400 dark:border-orange-500/60 ring-1 ring-orange-500/25',
              checkColor: 'text-orange-600 dark:text-orange-400',
            },
            {
              id: 'md' as const,
              title: storeMeta.md.label,
              subtitle: `Prezzi e offerte ${storeMeta.md.label}`,
              activeCard:
                'bg-sky-50/90 dark:bg-sky-950/35 border-sky-400 dark:border-sky-500/60 ring-1 ring-sky-500/25',
              checkColor: 'text-sky-600 dark:text-sky-400',
            },
          ] as const
        ).map((opt) => {
          const active = spesaSection === 'supermarkets' && bestStoreFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                triggerHaptic('selection');
                onChangeSpesaSection?.('supermarkets');
                onSelectSupermarket(opt.id, true);
                setStorePickerOpen(false);
              }}
              className={`w-full min-h-[64px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.985] ${
                active
                  ? opt.activeCard
                  : 'bg-slate-50/85 dark:bg-spesa-canvas/60 border-slate-200/80 dark:border-spesa-border hover:border-slate-300 dark:hover:border-spesa-border-strong'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {opt.id === 'all' ? (
                  <span className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                    <Store className="w-5 h-5" />
                  </span>
                ) : (
                  <SupermarketLogo store={opt.id} className="w-10 h-10 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-bold text-slate-900 dark:text-stone-100">
                    {opt.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 leading-snug">
                    {opt.subtitle}
                  </div>
                </div>
              </div>

              {active && (
                <Check className={`w-5 h-5 shrink-0 ${opt.checkColor}`} strokeWidth={2.5} />
              )}
            </button>
          );
        })}

        {onChangeSpesaSection && (
          <div className="pt-2 mt-1 border-t border-slate-200/80 dark:border-spesa-border space-y-2">
            <div className="px-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
              Macelleria &amp; Pescheria
            </div>
            <button
              type="button"
              aria-pressed={spesaSection === 'meat_fish'}
              onClick={() => {
                triggerHaptic('selection');
                setSearchOpen(false);
                setIsClosingSearch(false);
                setSettingsOpen(false);
                setStorePickerOpen(false);
                onChangeSpesaSection('meat_fish');
              }}
              className={`w-full min-h-[64px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left transition-all active:scale-[0.985] ${
                spesaSection === 'meat_fish'
                  ? 'bg-rose-50/90 dark:bg-rose-950/35 border-rose-400 dark:border-rose-500/60 ring-1 ring-rose-500/25'
                  : 'bg-slate-50/85 dark:bg-spesa-canvas/60 border-slate-200/80 dark:border-spesa-border hover:border-slate-300 dark:hover:border-spesa-border-strong'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 bg-rose-500/15 text-rose-700 dark:text-rose-300">
                  <Beef className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14.5px] font-bold text-slate-900 dark:text-stone-100">
                    Carne &amp; Pesce
                  </div>
                  <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 leading-snug truncate">
                    {meatFishState?.butcherName || 'La Bottega della Carne'} ·{' '}
                    {meatFishState?.fishStoreName || 'Sapore di Mare'}
                    {meatFishToBuyBadgeCount > 0 ? ` · ${meatFishToBuyBadgeCount} da prendere` : ''}
                    {butcherCycleDue ? ' · Riordino carne!' : ''}
                  </div>
                </div>
              </div>

              {spesaSection === 'meat_fish' && (
                <Check className="w-5 h-5 shrink-0 text-rose-600 dark:text-rose-400" strokeWidth={2.5} />
              )}
            </button>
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
              : 'text-slate-600 dark:text-stone-300'
          }`}
        >
          {category}
        </span>
        <span
          className={`inline-flex items-center justify-center rounded-md border px-1.5 py-[1px] text-[10px] font-bold tabular-nums leading-tight ${
            highlighted
              ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-300/60 dark:border-emerald-500/35'
              : 'bg-slate-100 dark:bg-spesa-subtle/80 text-slate-600 dark:text-stone-300 border-slate-200/80 dark:border-spesa-border-strong'
          }`}
        >
          {count}
        </span>
        <span className="h-px flex-1 bg-slate-200/80 dark:bg-spesa-subtle" aria-hidden="true" />
      </div>
    );
  };

  const renderGridProductCard = (
    item: GroceryProduct,
    isHighlighted: boolean,
    sectionContext: 'toBuy' | 'recent' | 'notInList' | 'catalog' = isHighlighted ? 'toBuy' : 'notInList',
    variantContext?: ToBuyVariantContext
  ) => {
    const sepOrigin = !variantContext ? separateOriginById?.get(item.id) : undefined;
    const brandGroup =
      !variantContext && !sepOrigin ? brandGroupByDisplayId?.get(item.id) : undefined;
    const brandStats = brandGroup ? getBrandGroupStats(brandGroup) : null;
    const isToBuyHighlighted = sectionContext === 'toBuy' && isHighlighted;
    const hasMultiOptions =
      variantDisplayMode !== 'separate' &&
      !variantContext &&
      !sepOrigin &&
      (Boolean(brandGroup) || (item.variants?.length ?? 0) >= 2);
    const cartStatus =
      !variantContext && sectionContext !== 'toBuy'
        ? getCatalogCartStatus(item, cartItems, sepOrigin)
        : null;
    const isCatalogAlreadyInList = sectionContext === 'catalog' && item.inShoppingList;
    const isCatalogBlockedByCart = Boolean(
      sectionContext !== 'toBuy' &&
        (brandStats ? brandStats.isFullyInCart : cartStatus && cartStatus.isFullyInCart)
    );
    const isCatalogGhost = isCatalogAlreadyInList || isCatalogBlockedByCart;
    const isVisualHighlighted = isHighlighted || isCatalogGhost;
    const selectedOptionCount =
      !variantContext && !sepOrigin && !brandGroup ? getSelectedOptionCountForProduct(item) : 0;
    const gridOptionBadge = brandStats
      ? brandStats.badgeLabel
      : !variantContext && !sepOrigin
        ? getProductOptionBadgeLabel(
            item,
            selectedOptionCount,
            true,
            cartStatus?.inCartCount ?? 0
          )
        : null;
    const isInteractiveToggle =
      !readOnly && !isCatalogBlockedByCart && (!isCatalogAlreadyInList || hasMultiOptions);
    const itemKey = variantContext
      ? buildVariantSelectionKey(variantContext.baseProduct.id, variantContext.variantId)
      : sepOrigin
        ? buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token)
        : item.id;
    const cardKey = `${sectionContext}-grid-${itemKey}`;
    const toBuyKey = `cat-${itemKey}`;
    const toBuyNameKey = `name-${normalizeGroceryText(item.name)}`;
    const isRecentBgAdded =
      isToBuyHighlighted &&
      recentBgAddedKey !== null &&
      (recentBgAddedKey === toBuyKey || recentBgAddedKey === toBuyNameKey);
    const displayItem = !variantContext && !sepOrigin ? resolveDisplayProductForCatalog(item) : item;
    const best = getBestSupermarkets(displayItem);
    const cornerLabels = getGridCornerStoreLabels(displayItem);
    const hasCornerTag = cornerLabels.length > 0;
    const cornerTagTier = getGridCornerTagLayout(cornerLabels, true).tier;
    const cornerTopPaddingClass = cornerTagTier >= 3 ? 'pt-11' : cornerTagTier === 2 ? 'pt-9' : 'pt-7';
    const cornerPhotoTopClass =
      !hasCornerTag
        ? 'top-1'
        : cornerTagTier >= 3
          ? 'top-[44px]'
          : cornerTagTier === 2
            ? 'top-[36px]'
            : 'top-[28px]';
    const isMissingPriceFilter =
      priceFilter === 'no_prices' ||
      priceFilter === 'missing_any' ||
      priceFilter === 'missing_kg';
    const gridActiveStore =
      bestStoreFilter !== 'all'
        ? bestStoreFilter
        : (best.bestIds[0] ?? null);
    const gridLiquid = isItemLiquid(displayItem);
    const isFoodGrid = !(isNonFoodGroceryItem(displayItem) || isExplicitNonFoodName(displayItem.name));
    const canWeightGrid =
      isFoodGrid ||
      (!displayItem.nonFood &&
        isDefaultMeasureUnit(displayItem.unit) &&
        (displayItem.priceIns !== null || displayItem.priceMd !== null || displayItem.priceConad !== null));
    const isLooseWeighable =
      canWeightGrid && isWeighableLooseItem(displayItem, gridActiveStore);
    const sepLegacyQtyFallback =
      sepOrigin &&
      sepOrigin.isDefaultEntry &&
      !(variantSelections?.[sepOrigin.baseProduct.id]?.length)
        ? quantities?.[sepOrigin.baseProduct.id]
        : undefined;
    const hasExplicitQty = variantContext
      ? variantQuantities?.[itemKey] !== undefined
      : sepOrigin
        ? variantQuantities?.[itemKey] !== undefined || sepLegacyQtyFallback !== undefined
        : quantities?.[item.id] !== undefined;
    const itemQty = variantContext
      ? (variantQuantities?.[itemKey] ?? 1)
      : sepOrigin
        ? (variantQuantities?.[itemKey] ?? sepLegacyQtyFallback ?? 1)
        : (quantities?.[item.id] ?? 1);
    const singleLooseBaseId =
      variantContext && (variantContext.baseProduct.variants?.length ?? 0) <= 1
        ? variantContext.baseProduct.id
        : sepOrigin && (sepOrigin.baseProduct.variants?.length ?? 0) <= 1
          ? sepOrigin.baseProduct.id
          : !variantContext && !sepOrigin
            ? item.id
            : null;
    const itemPieceCount = singleLooseBaseId ? pieceCounts?.[singleLooseBaseId] : undefined;
    const weighedPrice =
      singleLooseBaseId && isToBuyHighlighted && isLooseWeighable
        ? weighedPrices?.[singleLooseBaseId]
        : undefined;

    const artNotes = variantContext
      ? [variantContext.baseProduct.brand, item.brand, variantContext.artLabel, item.notes]
          .filter(Boolean)
          .join(' ') || undefined
      : sepOrigin
        ? [sepOrigin.baseProduct.brand, sepOrigin.artNotes ?? item.notes]
            .filter(Boolean)
            .join(' ') || undefined
        : getProductArtOptionNotes(item);

    const customUnit = formatCustomUnit(displayItem.unit);
    const unitSuffix =
      displayItem.nonFood && displayItem.packSize
        ? `· ${displayItem.packSize}`
        : !customUnit
          ? gridLiquid
            ? '/L'
            : '/kg'
          : customUnit === 'al pezzo'
            ? '/pz'
            : customUnit === 'al L'
              ? '/L'
              : `/${customUnit}`;
    const isStoreMode = isVisualHighlighted && bestStoreFilter !== 'all';
    const isBestHere = isStoreMode && best.bestIds.includes(bestStoreFilter);
    const miniQtyLabel = isToBuyHighlighted
      ? isLooseWeighable
        ? weighedPrice !== undefined
          ? formatPriceEur(weighedPrice)
          : itemPieceCount !== undefined
            ? `×${String(itemPieceCount)}`
            : hasExplicitQty
              ? itemQty < 1
                ? `${Math.round(itemQty * 1000)} ${gridLiquid ? 'ml' : 'g'}`
                : `${String(itemQty)} ${gridLiquid ? 'L' : 'kg'}`
              : null
        : itemQty !== 1
          ? `×${String(itemQty)}`
          : null
      : null;
    const isHighlightQty =
      isToBuyHighlighted &&
      (isLooseWeighable ? miniQtyLabel !== null : hasExplicitQty && itemQty !== 1);

    const openCardEdit = () => {
      if (brandGroup) {
        openBrandPicker(brandGroup.id);
        return;
      }
      const targetProd = variantContext
        ? variantContext.baseProduct
        : sepOrigin
          ? sepOrigin.baseProduct
          : item;
      const parsedTok = variantContext
        ? parseOptionSelectionToken(variantContext.variantId)
        : null;
      const initOpts = variantContext
        ? {
            ...(parsedTok?.variantId ? { initialVariantId: parsedTok.variantId } : {}),
          }
        : sepOrigin
          ? {
              ...(sepOrigin.entry.variantId ? { initialVariantId: sepOrigin.entry.variantId } : {}),
            }
          : getDefaultInitialOptionArgs(targetProd);
      onOpenEditForm(targetProd, {
        ...(isMissingPriceFilter ? { focusMissingPrice: true } : {}),
        ...initOpts,
      });
    };

    const handleCardTap = (sourceRect: CartFlightSourceRect | null = null) => {
      if (brandGroup) {
        triggerHaptic('light');
        openBrandPicker(brandGroup.id);
        return;
      }
      if (hasMultiOptions) {
        triggerHaptic('light');
        openFlavorPicker(item, false);
        return;
      }
      const targetProdId = variantContext
        ? variantContext.baseProduct.id
        : sepOrigin
          ? sepOrigin.baseProduct.id
          : item.id;
      const targetVarId = variantContext
        ? variantContext.variantId
        : sepOrigin
          ? sepOrigin.entry.token
          : undefined;
      if (isToBuyHighlighted) {
        if (hideCartAndVouchers) {
          triggerMobileToCatalogFlight({
            name: item.name,
            category: item.category,
            notes: artNotes,
            photoDataUrl: item.photoDataUrl,
            productId: targetProdId,
            variantId: targetVarId,
            sourceRect,
          });
        } else {
          triggerMobileCartFlight({
            name: item.name,
            category: item.category,
            notes: artNotes,
            photoDataUrl: item.photoDataUrl,
            sourceRect,
          });
        }
      } else {
        triggerMobileToListFlight({
          name: item.name,
          category: item.category,
          notes: artNotes,
          photoDataUrl: item.photoDataUrl,
          productId: targetProdId,
          variantId: targetVarId,
          sourceRect,
        });
      }
      if (variantContext && onToggleVariantShoppingList) {
        triggerHaptic('light');
        onToggleVariantShoppingList(variantContext.baseProduct, variantContext.variantId);
        return;
      }
      if (sepOrigin && onToggleVariantShoppingList) {
        triggerHaptic('light');
        onToggleVariantShoppingList(sepOrigin.baseProduct, sepOrigin.entry.token, {
          ...(sepOrigin.matchedTokens && sepOrigin.matchedTokens.length > 1
            ? { alsoRemoveTokens: sepOrigin.matchedTokens }
            : {}),
        });
        return;
      }
      triggerHaptic('light');
      onToggleShoppingList(item);
    };

    return (
      <div
        key={itemKey}
        data-tobuy-key={isToBuyHighlighted ? toBuyKey : undefined}
        data-tobuy-name={isToBuyHighlighted ? toBuyNameKey : undefined}
        data-catalog-key={sectionContext !== 'toBuy' ? toBuyKey : undefined}
        data-catalog-name={sectionContext !== 'toBuy' ? toBuyNameKey : undefined}
        role={isInteractiveToggle ? 'button' : undefined}
        tabIndex={isInteractiveToggle ? 0 : -1}
        aria-disabled={!isInteractiveToggle && isCatalogGhost ? true : undefined}
        {...makeLongPressHandlers(cardKey, openCardEdit)}
        onClick={(e) => {
          if (!isInteractiveToggle) return;
          if (consumeLongPressSuppressClick()) return;
          if (!readOnly) {
            handleCardTap(getElementRectSnapshot(e.currentTarget));
          }
        }}
        onKeyDown={(e) => {
          if (isInteractiveToggle && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            handleCardTap(getElementRectSnapshot(e.currentTarget));
          }
        }}
        className={`relative overflow-hidden ${
          isToBuyHighlighted
            ? 'min-h-[120px]'
            : 'min-h-[120px] [content-visibility:auto] [contain-intrinsic-size:1px_120px]'
        } rounded-2xl ${getCardStoreVisualClass(
          displayItem,
          isVisualHighlighted,
          isRecentBgAdded,
          isCatalogGhost
        )} px-2 ${cornerTopPaddingClass} pb-2.5 flex flex-col items-center justify-start text-center transition-all duration-300 touch-manipulation select-none [-webkit-touch-callout:none] ${
          isInteractiveToggle ? 'active:scale-[0.96] cursor-pointer' : 'cursor-default'
        } ${isRecentBgAdded ? 'animate-haptic-pop' : ''} ${getHapticCardClass(cardKey)}`}
      >
        {!readOnly && renderHoldProgressBar(cardKey)}
        {renderGridStoreCornerTag(displayItem, isHighlighted, !readOnly, true)}
        {!readOnly && (
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('light');
              openCardEdit();
            }}
            aria-label={`Modifica ${item.name}`}
            title={`Modifica ${item.name}`}
            className={`group/edit absolute top-0 right-0 z-10 w-8 h-8 inline-flex items-center justify-center rounded-bl-xl border-b border-l active:scale-90 transition-colors touch-manipulation ${
              isHighlighted
                ? 'border-emerald-300/60 dark:border-emerald-500/30 bg-white/75 dark:bg-emerald-950/55 text-emerald-700/75 dark:text-emerald-300/80 hover:text-emerald-800 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-emerald-900/70'
                : isCatalogGhost
                  ? 'border-dashed border-emerald-300/55 dark:border-emerald-500/30 bg-white/55 dark:bg-spesa-card/50 text-emerald-700/65 dark:text-emerald-300/65 hover:text-emerald-800 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-spesa-card'
                  : 'border-slate-200/75 dark:border-spesa-border-strong/65 bg-slate-50/85 dark:bg-spesa-card/75 text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-white dark:hover:bg-spesa-card'
            }`}
          >
            <Pencil
              className="w-3.5 h-3.5 transition-transform group-hover/edit:scale-110"
              strokeWidth={2}
            />
          </button>
        )}

        {item.photoDataUrl && (
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onPreviewPhoto(variantContext?.baseProduct ?? sepOrigin?.baseProduct ?? item);
            }}
            aria-label={`Vedi foto grande di ${item.name}`}
            className={`absolute ${cornerPhotoTopClass} left-1 z-10 p-1 rounded-xl active:scale-95`}
          >
            <span className="block w-9 h-9 rounded-xl overflow-hidden border border-white/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-xs ring-1 ring-slate-900/10 dark:ring-white/15">
              <img
                src={item.photoDataUrl}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="w-full h-full object-cover"
              />
            </span>
          </button>
        )}

        {(() => {
          const cardBrand = item.brand?.trim();
          const cardDisplayTitle =
            variantDisplayMode === 'separate' &&
            !variantContext &&
            !sepOrigin &&
            !brandGroup &&
            cardBrand &&
            !item.name.toLowerCase().includes(cardBrand.toLowerCase())
              ? `${item.name} · ${cardBrand}`
              : item.name;
          const cardNameLayout = getGridCardNameLayout(cardDisplayTitle, false);
          return (
            <>
              <GroceryProductArt
                name={item.name}
                category={item.category}
                notes={artNotes}
                className={cardNameLayout.compact ? 'w-12 h-12 shrink-0' : 'w-14 h-14 shrink-0'}
                muted={!isHighlighted}
              />

              <div
                className={`${cardNameLayout.compact ? 'mt-0.5 px-0.5' : '-mt-1'} w-full ${cardNameLayout.textClass} break-words [overflow-wrap:anywhere] ${
                  isHighlighted
                    ? 'font-bold text-slate-900 dark:text-stone-50'
                    : isCatalogGhost
                      ? 'font-semibold text-slate-700 dark:text-stone-200'
                      : 'font-semibold text-slate-800 dark:text-stone-100'
                }`}
              >
                {cardDisplayTitle}
              </div>
            </>
          );
        })()}

        {best.minPrice !== null ? (
          displayItem.nonFood &&
          displayItem.packSize &&
          displayItem.packSize.trim().length > 6 ? (
            <div className="mt-0.5 flex flex-col items-center justify-center max-w-full px-0.5 leading-tight">
              <span
                className={`text-[12px] font-sans tabular-nums font-bold tracking-tight whitespace-nowrap ${
                  isStoreMode && isBestHere
                    ? storeMeta[bestStoreFilter].colorClass
                    : isStoreMode
                      ? 'text-slate-600 dark:text-stone-300'
                      : isHighlighted
                        ? 'text-emerald-900 dark:text-emerald-100'
                        : isCatalogGhost
                          ? 'text-emerald-800/80 dark:text-emerald-200/80'
                          : 'text-slate-700 dark:text-stone-200'
                }`}
              >
                {formatPriceEur(best.minPrice)}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 max-w-full break-words text-center">
                {displayItem.packSize}
              </span>
            </div>
          ) : (
            <div className="mt-0.5 flex items-baseline justify-center gap-0.5 max-w-full min-w-0 px-0.5">
              <span
                className={`text-[12px] font-sans tabular-nums font-bold tracking-tight whitespace-nowrap shrink-0 ${
                  isStoreMode && isBestHere
                    ? storeMeta[bestStoreFilter].colorClass
                    : isStoreMode
                      ? 'text-slate-600 dark:text-stone-300'
                      : isHighlighted
                        ? 'text-emerald-900 dark:text-emerald-100'
                        : isCatalogGhost
                          ? 'text-emerald-800/80 dark:text-emerald-200/80'
                          : 'text-slate-700 dark:text-stone-200'
                }`}
              >
                {formatPriceEur(best.minPrice)}
              </span>
              <span className="text-[10px] font-semibold text-slate-500 dark:text-stone-400 truncate min-w-0">
                {unitSuffix}
              </span>
            </div>
          )
        ) : isMissingPriceFilter ? (
          <div className="mt-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300 truncate">
            Nessun €
          </div>
        ) : null}

        {gridOptionBadge ? (
          <div
            className={`mt-0.5 text-[10.5px] font-semibold leading-tight truncate max-w-full ${
              selectedOptionCount > 0 || (cartStatus?.isAnyInCart ?? false)
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-sky-700 dark:text-sky-300'
            }`}
          >
            {gridOptionBadge}
          </div>
        ) : isCatalogBlockedByCart ? (
          <div className="mt-0.5 inline-flex items-center justify-center gap-1 text-[10.5px] font-semibold leading-tight text-emerald-700 dark:text-emerald-300 max-w-full truncate">
            <ShoppingCart className="w-3 h-3 shrink-0" />
            <span>Nel carrello</span>
          </div>
        ) : null}

        {(miniQtyLabel ||
          (isToBuyHighlighted &&
            !readOnly &&
            variantDisplayMode === 'grouped' &&
            variantContext &&
            (variantContext.baseProduct.variants?.length ?? 0) >= 2)) && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-1 max-w-full">
            {miniQtyLabel && (
              <div
                className={`inline-flex items-center justify-center rounded-full px-2.5 py-[2px] text-[11px] font-mono tabular-nums font-bold leading-tight ${
                  isHighlightQty
                    ? 'bg-emerald-600/12 dark:bg-emerald-400/18 text-emerald-800 dark:text-emerald-200'
                    : 'bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-stone-300'
                }`}
              >
                {miniQtyLabel}
              </div>
            )}
            {isToBuyHighlighted &&
              !readOnly &&
              variantDisplayMode === 'grouped' &&
              variantContext &&
              (variantContext.baseProduct.variants?.length ?? 0) >= 2 && (
                <button
                  type="button"
                  data-no-longpress="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    const parsedTok = parseOptionSelectionToken(variantContext.variantId);
                    openFlavorPicker(variantContext.baseProduct, true, parsedTok.variantId);
                  }}
                  aria-label={`Altre varianti di ${variantContext.baseProduct.name}`}
                  title="Altre varianti"
                  className="inline-flex items-center justify-center gap-0.5 rounded-full px-2 py-[2px] text-[10.5px] font-semibold leading-tight bg-white/80 dark:bg-emerald-950/60 border border-emerald-400/50 dark:border-emerald-400/35 text-emerald-800 dark:text-emerald-200 hover:bg-white dark:hover:bg-emerald-900/70 active:scale-95 transition-all touch-manipulation whitespace-nowrap"
                >
                  <Plus className="w-2.5 h-2.5 shrink-0" strokeWidth={2.5} />
                  {miniQtyLabel ? (
                    <Layers className="w-2.5 h-2.5 shrink-0" />
                  ) : (
                    <span>variante</span>
                  )}
                </button>
              )}
          </div>
        )}
      </div>
    );
  };

  const renderListProductRow = (
    item: GroceryProduct,
    isHighlighted: boolean,
    sectionContext: 'toBuy' | 'recent' | 'notInList' | 'catalog' = isHighlighted ? 'toBuy' : 'notInList',
    variantContext?: ToBuyVariantContext
  ) => {
    const sepOrigin = !variantContext ? separateOriginById?.get(item.id) : undefined;
    const brandGroup =
      !variantContext && !sepOrigin ? brandGroupByDisplayId?.get(item.id) : undefined;
    const brandStats = brandGroup ? getBrandGroupStats(brandGroup) : null;
    const isToBuyHighlighted = sectionContext === 'toBuy' && isHighlighted;
    const hasMultiOptions =
      variantDisplayMode !== 'separate' &&
      !variantContext &&
      !sepOrigin &&
      (Boolean(brandGroup) || (item.variants?.length ?? 0) >= 2);
    const cartStatus =
      !variantContext && sectionContext !== 'toBuy'
        ? getCatalogCartStatus(item, cartItems, sepOrigin)
        : null;
    const isCatalogAlreadyInList = sectionContext === 'catalog' && item.inShoppingList;
    const isCatalogBlockedByCart = Boolean(
      sectionContext !== 'toBuy' &&
        (brandStats ? brandStats.isFullyInCart : cartStatus && cartStatus.isFullyInCart)
    );
    const isCatalogGhost = isCatalogAlreadyInList || isCatalogBlockedByCart;
    const selectedOptionCount =
      !variantContext && !sepOrigin && !brandGroup ? getSelectedOptionCountForProduct(item) : 0;
    const listOptionBadge = brandStats
      ? brandStats.badgeLabel
      : !variantContext && !sepOrigin
        ? getProductOptionBadgeLabel(
            item,
            selectedOptionCount,
            false,
            cartStatus?.inCartCount ?? 0
          )
        : null;
    const isInteractiveRowToggle =
      !readOnly && !isCatalogBlockedByCart && (!isCatalogAlreadyInList || hasMultiOptions);
    const itemKey = variantContext
      ? buildVariantSelectionKey(variantContext.baseProduct.id, variantContext.variantId)
      : sepOrigin
        ? buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token)
        : item.id;
    const rowKey = `${sectionContext}-list-${itemKey}`;
    const toBuyKey = `cat-${itemKey}`;
    const toBuyNameKey = `name-${normalizeGroceryText(item.name)}`;
    const isRecentBgAdded =
      sectionContext === 'toBuy' &&
      isHighlighted &&
      recentBgAddedKey !== null &&
      (recentBgAddedKey === toBuyKey || recentBgAddedKey === toBuyNameKey);
    const isMissingPriceFilter =
      priceFilter === 'no_prices' ||
      priceFilter === 'missing_any' ||
      priceFilter === 'missing_kg';
    const showQtyStepper =
      sectionContext === 'toBuy' &&
      isHighlighted &&
      !readOnly &&
      Boolean(variantContext || sepOrigin ? onSetVariantQuantity : onSetItemQuantity);
    const displayItem = !variantContext && !sepOrigin ? resolveDisplayProductForCatalog(item) : item;
    const liquidItem = isItemLiquid(displayItem);
    const defaultMeasure = isDefaultMeasureUnit(displayItem.unit);
    const best = getBestSupermarkets(displayItem);
    const activeRowStore: SupermarketId | null =
      bestStoreFilter !== 'all' ? bestStoreFilter : (best.bestIds[0] ?? null);
    const activePackKg = getStorePackKg(displayItem, activeRowStore);
    const isFoodRow = !(isNonFoodGroceryItem(displayItem) || isExplicitNonFoodName(displayItem.name));
    const canWeightRow =
      isFoodRow ||
      (!displayItem.nonFood &&
        defaultMeasure &&
        (displayItem.priceIns !== null || displayItem.priceMd !== null || displayItem.priceConad !== null));
    const isLooseWeighable =
      canWeightRow && isWeighableLooseItem(displayItem, activeRowStore);
    const isBulkKgItem = isLooseWeighable;
    const sepLegacyQtyFallback =
      sepOrigin &&
      sepOrigin.isDefaultEntry &&
      !(variantSelections?.[sepOrigin.baseProduct.id]?.length)
        ? quantities?.[sepOrigin.baseProduct.id]
        : undefined;
    const hasExplicitQty = variantContext
      ? variantQuantities?.[itemKey] !== undefined
      : sepOrigin
        ? variantQuantities?.[itemKey] !== undefined || sepLegacyQtyFallback !== undefined
        : quantities?.[item.id] !== undefined;
    const itemQty = variantContext
      ? (variantQuantities?.[itemKey] ?? 1)
      : sepOrigin
        ? (variantQuantities?.[itemKey] ?? sepLegacyQtyFallback ?? 1)
        : (quantities?.[item.id] ?? 1);
    const singleLooseListBaseId =
      variantContext && (variantContext.baseProduct.variants?.length ?? 0) <= 1
        ? variantContext.baseProduct.id
        : sepOrigin && (sepOrigin.baseProduct.variants?.length ?? 0) <= 1
          ? sepOrigin.baseProduct.id
          : !variantContext && !sepOrigin
            ? item.id
            : null;
    const itemPieceCount = singleLooseListBaseId ? pieceCounts?.[singleLooseListBaseId] : undefined;
    const weighedPrice =
      singleLooseListBaseId && sectionContext === 'toBuy' && isHighlighted && isLooseWeighable
        ? weighedPrices?.[singleLooseListBaseId]
        : undefined;
    const minQty = isBulkKgItem ? 0.5 : 1;
    const decrementStep = isBulkKgItem && itemQty <= 1 ? 0.5 : 1;
    const packLabel = displayItem.nonFood
      ? displayItem.packSize || null
      : defaultMeasure
        ? formatPackWeightLabel(activePackKg, liquidItem)
        : null;
    const unitSubtitle = displayItem.nonFood && displayItem.packSize
      ? `Conf. ${displayItem.packSize}`
      : packLabel
        ? best.minPrice !== null
          ? `Conf. ${packLabel} (${formatPriceEur(best.minPrice)}/${liquidItem ? 'L' : 'kg'})`
          : `Conf. ${packLabel}`
        : formatCustomUnit(displayItem.unit) || (liquidItem && defaultMeasure ? 'al L' : null);

    const artNotes = variantContext
      ? [variantContext.baseProduct.brand, item.brand, variantContext.artLabel, item.notes]
          .filter(Boolean)
          .join(' ') || undefined
      : sepOrigin
        ? [sepOrigin.baseProduct.brand, sepOrigin.artNotes ?? item.notes]
            .filter(Boolean)
            .join(' ') || undefined
        : getProductArtOptionNotes(item);

    const listSubtitle = [
      listOptionBadge,
      unitSubtitle,
      (() => {
        const places = [...getGroceryPlacePrices(displayItem)].sort((a, b) =>
          a.place.localeCompare(b.place, 'it', { sensitivity: 'base' })
        );
        if (places.length > 0) {
          return places
            .map((pp) => `${pp.place} ${formatPriceEur(pp.price)}`)
            .join(' · ');
        }
        return displayItem.buyPlace?.trim() &&
          displayItem.buyPlace.trim().toLowerCase() !== 'dove capita'
          ? displayItem.buyPlace.trim()
          : null;
      })(),
      displayItem.category,
    ]
      .filter(Boolean)
      .join(' · ');

    const applyRowQty = (nextQty: number) => {
      if (variantContext && onSetVariantQuantity) {
        onSetVariantQuantity(variantContext.baseProduct.id, variantContext.variantId, nextQty);
      } else if (sepOrigin && onSetVariantQuantity) {
        onSetVariantQuantity(sepOrigin.baseProduct.id, sepOrigin.entry.token, nextQty);
      } else {
        onSetItemQuantity?.(item.id, nextQty);
      }
    };

    const qtyControlsNode = showQtyStepper ? (
      isLooseWeighable && onOpenWeighModal ? (
        <button
          type="button"
          data-no-longpress="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={() => {
            triggerHaptic('selection');
            onOpenWeighModal({
              kind: 'catalog',
              item: variantContext
                ? { ...displayItem, id: variantContext.baseProduct.id }
                : sepOrigin
                  ? { ...displayItem, id: sepOrigin.baseProduct.id }
                  : displayItem,
              ...(variantContext
                ? { variantToken: variantContext.variantId }
                : sepOrigin
                  ? { variantToken: sepOrigin.entry.token }
                  : {}),
            });
          }}
          aria-label={`${liquidItem ? 'Quanti litri' : 'Quanti kili'} per ${item.name}`}
          className={`min-h-[40px] px-3 rounded-xl border inline-flex items-center gap-1.5 text-xs font-sans tabular-nums font-bold whitespace-nowrap shrink-0 active:scale-95 ${
            weighedPrice !== undefined || hasExplicitQty || itemPieceCount !== undefined
              ? 'border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
              : 'border-dashed border-amber-300 dark:border-amber-500/45 bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
          }`}
        >
          <Scale className="w-3.5 h-3.5 shrink-0" />
          <span>
            {weighedPrice !== undefined
              ? formatPriceEur(weighedPrice)
              : itemPieceCount !== undefined
                ? `×${String(itemPieceCount)}`
                : hasExplicitQty
                  ? itemQty < 1
                    ? `${Math.round(itemQty * 1000)} ${liquidItem ? 'ml' : 'g'}`
                    : `${String(itemQty)} ${liquidItem ? 'L' : 'kg'}`
                  : liquidItem
                    ? 'Quanti litri'
                    : 'Quanti kili'}
          </span>
        </button>
      ) : (variantContext ? onSetVariantQuantity : onSetItemQuantity) ? (
        <div
          data-no-longpress="true"
          onPointerDown={(e) => e.stopPropagation()}
          className="inline-flex items-center rounded-xl border border-emerald-300/80 dark:border-emerald-500/35 bg-white/90 dark:bg-spesa-canvas/70 shrink-0 overflow-hidden"
        >
          <button
            type="button"
            data-no-longpress="true"
            disabled={itemQty <= minQty}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              triggerHaptic('selection');
              applyRowQty(Math.max(minQty, itemQty - decrementStep));
            }}
            aria-label={`Diminuisci quantità ${item.name}`}
            className="w-9 h-10 inline-flex items-center justify-center text-slate-600 dark:text-stone-300 active:bg-emerald-500/15 disabled:opacity-30"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span
            className={`min-w-[30px] h-10 px-1 inline-flex items-center justify-center text-xs font-mono tabular-nums font-bold ${
              itemQty !== 1
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-slate-600 dark:text-stone-300'
            }`}
          >
            ×{String(itemQty)}
          </span>
          <button
            type="button"
            data-no-longpress="true"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={() => {
              triggerHaptic('selection');
              applyRowQty(itemQty + 1);
            }}
            aria-label={`Aumenta quantità ${item.name}`}
            className="w-9 h-10 inline-flex items-center justify-center text-slate-600 dark:text-stone-300 active:bg-emerald-500/15"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      ) : null
    ) : null;

    const openRowEdit = () => {
      if (brandGroup) {
        openBrandPicker(brandGroup.id);
        return;
      }
      const targetProd = variantContext
        ? variantContext.baseProduct
        : sepOrigin
          ? sepOrigin.baseProduct
          : item;
      const parsedTok = variantContext
        ? parseOptionSelectionToken(variantContext.variantId)
        : null;
      const initOpts = variantContext
        ? {
            ...(parsedTok?.variantId ? { initialVariantId: parsedTok.variantId } : {}),
          }
        : sepOrigin
          ? {
              ...(sepOrigin.entry.variantId ? { initialVariantId: sepOrigin.entry.variantId } : {}),
            }
          : getDefaultInitialOptionArgs(targetProd);
      onOpenEditForm(targetProd, {
        ...(isMissingPriceFilter ? { focusMissingPrice: true } : {}),
        ...initOpts,
      });
    };

    const handleRowTap = (sourceRect: CartFlightSourceRect | null = null) => {
      if (brandGroup) {
        triggerHaptic('light');
        openBrandPicker(brandGroup.id);
        return;
      }
      if (hasMultiOptions) {
        triggerHaptic('light');
        openFlavorPicker(item, false);
        return;
      }
      const targetProdId = variantContext
        ? variantContext.baseProduct.id
        : sepOrigin
          ? sepOrigin.baseProduct.id
          : item.id;
      const targetVarId = variantContext
        ? variantContext.variantId
        : sepOrigin
          ? sepOrigin.entry.token
          : undefined;
      if (isToBuyHighlighted) {
        if (hideCartAndVouchers) {
          triggerMobileToCatalogFlight({
            name: item.name,
            category: item.category,
            notes: artNotes,
            photoDataUrl: item.photoDataUrl,
            productId: targetProdId,
            variantId: targetVarId,
            sourceRect,
          });
        } else {
          triggerMobileCartFlight({
            name: item.name,
            category: item.category,
            notes: artNotes,
            photoDataUrl: item.photoDataUrl,
            sourceRect,
          });
        }
      } else {
        triggerMobileToListFlight({
          name: item.name,
          category: item.category,
          notes: artNotes,
          photoDataUrl: item.photoDataUrl,
          productId: targetProdId,
          variantId: targetVarId,
          sourceRect,
        });
      }
      if (variantContext && onToggleVariantShoppingList) {
        triggerHaptic('light');
        onToggleVariantShoppingList(variantContext.baseProduct, variantContext.variantId);
        return;
      }
      if (sepOrigin && onToggleVariantShoppingList) {
        triggerHaptic('light');
        onToggleVariantShoppingList(sepOrigin.baseProduct, sepOrigin.entry.token, {
          ...(sepOrigin.matchedTokens && sepOrigin.matchedTokens.length > 1
            ? { alsoRemoveTokens: sepOrigin.matchedTokens }
            : {}),
        });
        return;
      }
      triggerHaptic('light');
      onToggleShoppingList(item);
    };

    return (
      <div
        key={itemKey}
        data-tobuy-key={sectionContext === 'toBuy' && isHighlighted ? toBuyKey : undefined}
        data-tobuy-name={sectionContext === 'toBuy' && isHighlighted ? toBuyNameKey : undefined}
        data-catalog-key={sectionContext !== 'toBuy' ? toBuyKey : undefined}
        data-catalog-name={sectionContext !== 'toBuy' ? toBuyNameKey : undefined}
        className={`relative overflow-hidden ${
          isHighlighted
            ? 'min-h-[64px]'
            : 'min-h-[62px] [content-visibility:auto] [contain-intrinsic-size:1px_64px]'
        } rounded-2xl ${getCardStoreVisualClass(
          displayItem,
          isHighlighted || isCatalogGhost,
          isRecentBgAdded,
          isCatalogGhost
        )} px-3.5 py-2.5 flex flex-col gap-2 transition-all duration-300 ${
          isRecentBgAdded ? 'animate-haptic-pop' : ''
        } ${getHapticCardClass(rowKey)}`}
      >
        {!readOnly && renderHoldProgressBar(rowKey)}
        <div className="flex items-center gap-2.5">
          {item.photoDataUrl ? (
            <button
              type="button"
              data-no-longpress="true"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() =>
                onPreviewPhoto(variantContext?.baseProduct ?? sepOrigin?.baseProduct ?? item)
              }
              aria-label={`Vedi foto grande di ${item.name}`}
              className="w-11 h-11 rounded-xl overflow-hidden border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shrink-0 active:scale-95 shadow-xs"
            >
              <img
                src={item.photoDataUrl}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
                className="w-full h-full object-cover"
              />
            </button>
          ) : (
            <span className="shrink-0 pointer-events-none">
              <GroceryProductArt
                name={item.name}
                category={item.category}
                notes={artNotes}
                className="w-10 h-10"
                muted={!isHighlighted}
              />
            </span>
          )}
          <div
            role={isInteractiveRowToggle ? 'button' : undefined}
            tabIndex={isInteractiveRowToggle ? 0 : -1}
            aria-disabled={!isInteractiveRowToggle && isCatalogGhost ? true : undefined}
            {...makeLongPressHandlers(rowKey, openRowEdit)}
            onClick={(e) => {
              if (consumeLongPressSuppressClick()) return;
              if (!isInteractiveRowToggle) return;
              const rowEl =
                (e.currentTarget.closest('[data-tobuy-key], [data-catalog-key]') as HTMLElement | null) ??
                e.currentTarget;
              handleRowTap(getElementRectSnapshot(rowEl));
            }}
            onKeyDown={(e) => {
              if (isInteractiveRowToggle && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                const rowEl =
                  (e.currentTarget.closest('[data-tobuy-key], [data-catalog-key]') as HTMLElement | null) ??
                  e.currentTarget;
                handleRowTap(getElementRectSnapshot(rowEl));
              }
            }}
            className={`flex-1 min-w-0 min-h-[44px] flex flex-col justify-center gap-0.5 text-left touch-manipulation select-none [-webkit-touch-callout:none] ${
              isInteractiveRowToggle ? 'active:scale-[0.99] cursor-pointer' : 'cursor-default'
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2 min-w-0">
              <div
                className={`min-w-0 flex-1 text-[15px] leading-snug break-words [overflow-wrap:anywhere] ${
                  isHighlighted
                    ? 'font-bold text-slate-900 dark:text-stone-50'
                    : isCatalogGhost
                      ? 'font-semibold text-slate-700 dark:text-stone-200'
                      : 'font-medium text-slate-600 dark:text-stone-300'
                }`}
              >
                {(() => {
                  const rowBrand = item.brand?.trim();
                  if (
                    variantDisplayMode === 'separate' &&
                    !variantContext &&
                    !sepOrigin &&
                    !brandGroup &&
                    rowBrand &&
                    !item.name.toLowerCase().includes(rowBrand.toLowerCase())
                  ) {
                    return `${item.name} · ${rowBrand}`;
                  }
                  return item.name;
                })()}
              </div>

              {!qtyControlsNode && (
                <div className="flex items-center gap-1.5 text-right shrink-0">
                  {isCatalogBlockedByCart && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-50/90 dark:bg-emerald-950/40 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                      <ShoppingCart className="w-3 h-3 shrink-0" />
                      <span>Nel carrello</span>
                    </span>
                  )}
                  {renderTileBestMeta(
                    displayItem,
                    isHighlighted || isCatalogGhost,
                    'list',
                    sectionContext === 'toBuy' && isHighlighted
                  )}
                </div>
              )}
            </div>

            {listSubtitle && (
              <div
                className={`w-full text-xs leading-snug break-words ${
                  isHighlighted || isCatalogGhost
                    ? 'text-slate-600 dark:text-stone-300'
                    : 'text-slate-400 dark:text-stone-500'
                }`}
              >
                {listSubtitle}
              </div>
            )}
          </div>

          {!readOnly &&
            sectionContext === 'toBuy' &&
            isHighlighted &&
            variantDisplayMode === 'grouped' &&
            variantContext &&
            (variantContext.baseProduct.variants?.length ?? 0) >= 2 && (
              <button
                type="button"
                data-no-longpress="true"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerHaptic('light');
                  const parsedTok = parseOptionSelectionToken(variantContext.variantId);
                  openFlavorPicker(variantContext.baseProduct, true, parsedTok.variantId);
                }}
                aria-label={`Altre varianti di ${variantContext.baseProduct.name}`}
                title="Altre varianti"
                className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center rounded-xl shrink-0 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10 active:scale-95 transition-colors"
              >
                <Layers className="w-[17px] h-[17px]" />
              </button>
            )}
          {!readOnly && (
            <button
              type="button"
              onClick={openRowEdit}
              aria-label={`Modifica ${item.name}`}
              className={`min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-xl shrink-0 ${
                isHighlighted || isCatalogGhost
                  ? 'text-slate-500 dark:text-stone-300 hover:text-sky-600 dark:hover:text-sky-300'
                  : 'text-slate-400 dark:text-stone-500 hover:text-sky-600 dark:hover:text-sky-300'
              }`}
            >
              <Pencil className="w-[18px] h-[18px]" />
            </button>
          )}
        </div>

        {qtyControlsNode && (
          <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-emerald-200/60 dark:border-emerald-500/20">
            <div className="min-w-0 flex-1 flex items-center">
              {renderTileBestMeta(displayItem, isHighlighted, 'list', sectionContext === 'toBuy' && isHighlighted)}
            </div>
            {qtyControlsNode}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className={`md:hidden space-y-3 ${
        spesaSection === 'meat_fish'
          ? 'pb-[calc(1.75rem+env(safe-area-inset-bottom))]'
          : searchOpen
            ? 'pb-[70dvh]'
            : 'pb-[calc(6.25rem+env(safe-area-inset-bottom))]'
      }`}
    >
      {/* Clean Native Mobile Header: 1 single row (Title + Store/Section Switcher + Impostazioni) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 min-h-[44px]">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100">
            Spesa
          </h1>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setStorePickerOpen(true);
              }}
              aria-label={`Sezione selezionata: ${
                spesaSection === 'meat_fish'
                  ? 'Carne e Pesce'
                  : bestStoreFilter === 'all'
                    ? 'Negozi'
                    : storeMeta[bestStoreFilter].label
              }. Tocca per cambiare`}
              className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all ${
                spesaSection === 'meat_fish'
                  ? 'border-rose-300/85 dark:border-rose-500/40 bg-rose-50/90 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200'
                  : bestStoreFilter === 'ins'
                    ? 'border-amber-300/85 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
                    : bestStoreFilter === 'md'
                      ? 'border-sky-300/85 dark:border-sky-500/40 bg-sky-50/90 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200'
                      : bestStoreFilter === 'conad'
                        ? 'border-orange-300/85 dark:border-orange-500/40 bg-orange-50/90 dark:bg-orange-500/15 text-orange-800 dark:text-orange-200'
                        : 'border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              {spesaSection === 'meat_fish' ? (
                <Beef className="w-4 h-4 shrink-0" />
              ) : bestStoreFilter === 'all' ? (
                <Store className="w-4 h-4 shrink-0" />
              ) : (
                <SupermarketLogo store={bestStoreFilter} className="w-5 h-5" />
              )}
              <span className="uppercase tracking-wide">
                {spesaSection === 'meat_fish'
                  ? 'Carne & Pesce'
                  : bestStoreFilter === 'all'
                    ? 'Negozi'
                    : storeMeta[bestStoreFilter].label}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
            </button>

            {spesaSection === 'supermarkets' && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setSettingsOpen(true);
                }}
                aria-label="Impostazioni Spesa"
                className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 active:scale-[0.97] transition-transform"
              >
                <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
                {activeSettingsFilterCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none">
                    {activeSettingsFilterCount}
                  </span>
                )}
                {!pushSubscribedHere && onOpenSyncModal && activeSettingsFilterCount === 0 && (
                  <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-400" />
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Spesa"
        warmSurface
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
              className="min-w-[40px] min-h-[40px] -mr-1 inline-flex items-center justify-center rounded-xl text-sky-700 dark:text-sky-300 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {spesaSection === 'meat_fish' ? (
        meatFishState && onUpdateMeatFishState ? (
          <GroceryMeatFishSection
            state={meatFishState}
            readOnly={readOnly}
            onUpdateState={onUpdateMeatFishState}
          />
        ) : null
      ) : (
      <>
      {/* Escape hatch only if desktop "onlyShoppingList" mode was left enabled */}
      {onlyShoppingList && (
        <div className="flex items-center justify-end px-0.5 text-xs">
          <button
            type="button"
            onClick={onToggleOnlyShoppingList}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-300 font-semibold"
          >
            <X className="w-3.5 h-3.5" />
            <span>Mostra anche catalogo prodotti</span>
          </button>
        </div>
      )}

      {/* ==================== REORDERABLE SECTIONS ==================== */}
      <div className="space-y-4">
        <section ref={toBuySectionRef} className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5">
            <h2 className="text-[12.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 whitespace-nowrap tabular-nums">
              Da comprare ({toBuyTotalCount})
            </h2>
          </div>

          {!hideCartAndVouchers &&
            (toBuyTotalCount > 0 || (cartItems?.length ?? 0) > 0) &&
            activeVoucherBreakdown && (
            <div
              ref={voucherCardRef}
              className={`rounded-2xl border bg-white dark:bg-spesa-card shadow-xs overflow-hidden transition-colors ${
                activeVoucherBreakdown.efficiency === 'suboptimal'
                  ? 'border-rose-300/80 dark:border-rose-500/35'
                  : activeVoucherBreakdown.efficiency === 'over_limit' ||
                      activeVoucherBreakdown.efficiency === 'okay'
                    ? 'border-amber-300/80 dark:border-amber-500/35'
                    : 'border-emerald-300/75 dark:border-emerald-500/30'
              }`}
            >
              <button
                type="button"
                aria-expanded={voucherDetailsOpen}
                onClick={() => {
                  triggerHaptic('light');
                  setVoucherDetailsOpen((v) => !v);
                }}
                className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-left active:bg-slate-500/10 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      activeVoucherBreakdown.efficiency === 'suboptimal'
                        ? 'bg-rose-500/12 dark:bg-rose-400/15 text-rose-600 dark:text-rose-300'
                        : activeVoucherBreakdown.efficiency === 'okay' ||
                            activeVoucherBreakdown.efficiency === 'over_limit'
                          ? 'bg-amber-500/12 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300'
                          : 'bg-emerald-500/12 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    <Ticket className="w-[17px] h-[17px]" />
                  </span>
                  <span className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100 truncate">
                    Buoni pasto
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="flex items-baseline gap-1.5 font-sans tabular-nums">
                    <span
                      className={`text-sm font-bold ${
                        activeVoucherBreakdown.efficiency === 'suboptimal'
                          ? 'text-rose-700 dark:text-rose-300'
                          : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {activeVoucherBreakdown.vouchersUsed}{' '}
                      <span className="text-xs font-bold">
                        {activeVoucherBreakdown.vouchersUsed === 1 ? 'buono' : 'buoni'}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-slate-500 dark:text-stone-400">
                      e
                    </span>
                    <span className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100">
                      {formatPriceEur(activeVoucherBreakdown.totalCashRemainderEur)}
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0 transition-transform duration-200 ${
                      voucherDetailsOpen ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {voucherDetailsOpen && (() => {
                const voucherUnitVal = activeVoucherBreakdown.voucherValue;
                const voucherUnitText = Number.isInteger(voucherUnitVal)
                  ? String(voucherUnitVal)
                  : voucherUnitVal.toFixed(2);
                return (
                <div className="px-3.5 pb-3 pt-2.5 border-t border-slate-200/75 dark:border-spesa-border/75 space-y-2.5 text-xs">

                  <div className="grid grid-cols-3 gap-1.5 text-center font-sans tabular-nums">
                    <div className="rounded-xl bg-slate-50 dark:bg-spesa-subtle/55 border border-slate-200/75 dark:border-spesa-border/80 px-1.5 py-2 flex flex-col justify-center">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-stone-400 whitespace-nowrap">
                        Totale
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-stone-100 whitespace-nowrap">
                        {formatPriceEur(activeVoucherBreakdown.grandTotalEur)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-500/12 border border-emerald-200/80 dark:border-emerald-500/30 px-1.5 py-2 flex flex-col justify-center">
                      <div className="text-[10px] uppercase tracking-wide text-emerald-700 dark:text-emerald-300 whitespace-nowrap">
                        Buoni ({activeVoucherBreakdown.vouchersUsed}×{voucherUnitText}€)
                      </div>
                      <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200 whitespace-nowrap">
                        −{formatPriceEur(activeVoucherBreakdown.vouchersCoveredEur)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-spesa-subtle/55 border border-slate-200/75 dark:border-spesa-border/80 px-1.5 py-2 flex flex-col justify-center">
                      <div className="text-[10px] uppercase tracking-wide text-slate-500 dark:text-stone-400 whitespace-nowrap">
                        Paghi
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-stone-100 whitespace-nowrap">
                        {formatPriceEur(activeVoucherBreakdown.totalCashRemainderEur)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="grid grid-cols-8 gap-1.5">
                      {Array.from({ length: MEAL_VOUCHER_MAX_COUNT }).map((_, idx) => {
                        const filled = idx < activeVoucherBreakdown.vouchersUsed;
                        const partial =
                          !activeVoucherBreakdown.exceedsMaxVoucherLimit &&
                          idx === activeVoucherBreakdown.vouchersUsed &&
                          activeVoucherBreakdown.foodCashRemainderEur > 0;
                        const partialPct = partial
                          ? Math.min(
                              95,
                              Math.max(
                                8,
                                Math.round(
                                  (activeVoucherBreakdown.foodCashRemainderEur /
                                    Math.max(1, voucherUnitVal)) *
                                    100
                                )
                              )
                            )
                          : 0;
                        return (
                          <div
                            key={`mob-v-slot-${idx}`}
                            className={`h-7 rounded-lg border overflow-hidden relative flex items-center justify-center text-[11px] font-bold ${
                              filled
                                ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-400 text-white dark:text-stone-950'
                                : 'bg-slate-50 dark:bg-spesa-subtle/55 border-slate-200 dark:border-spesa-border text-slate-400 dark:text-stone-500'
                            }`}
                          >
                            {partial && (
                              <span
                                className={`absolute inset-y-0 left-0 ${
                                  activeVoucherBreakdown.efficiency === 'suboptimal'
                                    ? 'bg-rose-400/55 dark:bg-rose-500/40'
                                    : activeVoucherBreakdown.efficiency === 'okay'
                                      ? 'bg-amber-300/65 dark:bg-amber-500/35'
                                      : 'bg-emerald-300/65 dark:bg-emerald-500/35'
                                }`}
                                style={{ width: `${partialPct}%` }}
                                aria-hidden="true"
                              />
                            )}
                            <span className="relative z-10">{idx + 1}</span>
                          </div>
                        );
                      })}
                    </div>

                    {(cartItems?.length ?? 0) === 0 ? (
                      <p className="font-sans tabular-nums font-medium text-slate-600 dark:text-stone-300 leading-snug">
                        Tocca gli articoli presi per il calcolo.
                      </p>
                    ) : activeVoucherBreakdown.exceedsMaxVoucherLimit ? (
                      <p className="font-sans tabular-nums font-medium text-amber-700 dark:text-amber-300 leading-snug">
                        Limite {MEAL_VOUCHER_MAX_COUNT} buoni ({formatPriceEur(activeVoucherBreakdown.maxCoveredEur)}) raggiunto.
                      </p>
                    ) : activeVoucherBreakdown.efficiency === 'optimal' ? (
                      <p className="font-sans tabular-nums font-medium text-emerald-700 dark:text-emerald-300 leading-snug">
                        {activeVoucherBreakdown.foodCashRemainderEur === 0
                          ? `Importo esatto per ${activeVoucherBreakdown.vouchersUsed}\u00A0${
                              activeVoucherBreakdown.vouchersUsed === 1 ? 'buono' : 'buoni'
                            }.`
                          : `Solo ${formatPriceEur(activeVoucherBreakdown.foodCashRemainderEur)} oltre ${activeVoucherBreakdown.vouchersUsed}\u00A0${
                              activeVoucherBreakdown.vouchersUsed === 1 ? 'buono' : 'buoni'
                            }.`}
                      </p>
                    ) : activeVoucherBreakdown.efficiency === 'suboptimal' &&
                      activeVoucherBreakdown.amountToNextVoucherEur !== null ? (
                      <p className="font-sans tabular-nums font-medium text-rose-700 dark:text-rose-300 leading-snug">
                        Con +{formatPriceEur(activeVoucherBreakdown.amountToNextVoucherEur)} usi il {activeVoucherBreakdown.vouchersUsed + 1}°&nbsp;buono.
                      </p>
                    ) : activeVoucherBreakdown.amountToNextVoucherEur !== null ? (
                      <p className="font-sans tabular-nums font-medium text-slate-600 dark:text-stone-300 leading-snug">
                        Mancano {formatPriceEur(activeVoucherBreakdown.amountToNextVoucherEur)} per il {activeVoucherBreakdown.vouchersUsed + 1}°&nbsp;buono.
                      </p>
                    ) : null}

                    {activeVoucherBreakdown.nonFoodTotalEur > 0 && (
                      <p className="font-sans tabular-nums font-medium text-slate-600 dark:text-stone-300 leading-snug">
                        Non alimentari ({activeVoucherBreakdown.nonFoodCount}, esclusi dai buoni):{' '}
                        {formatPriceEur(activeVoucherBreakdown.nonFoodTotalEur)}
                      </p>
                    )}
                    {activeVoucherBreakdown.unpricedFoodCount > 0 && (
                      <p className="text-[10px] text-slate-500 dark:text-stone-400 leading-snug">
                        {`${activeVoucherBreakdown.unpricedFoodCount} ${
                          activeVoucherBreakdown.unpricedFoodCount === 1
                            ? 'alimento senza prezzo'
                            : 'alimenti senza prezzo'
                        }`}
                      </p>
                    )}
                  </div>
                </div>
                );
              })()}

              {(cartItems?.length ?? 0) > 0 && (
                <div
                  className={`border-t border-slate-200/75 dark:border-spesa-border/75 bg-slate-50/70 dark:bg-spesa-subtle/35 px-3 py-1.5 space-y-1.5 transition-colors ${
                    cartPulseKind === 'catch'
                      ? 'animate-cart-catch-row bg-emerald-50/90 dark:bg-emerald-950/55'
                      : cartPulseKind === 'release'
                        ? 'animate-cart-release-row bg-rose-50/85 dark:bg-rose-950/45'
                        : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      ref={cartHeaderBtnRef}
                      type="button"
                      aria-expanded={cartListOpen}
                      onClick={() => {
                        triggerHaptic('light');
                        setCartListOpen((v) => !v);
                      }}
                      className="flex-1 min-w-0 min-h-[38px] py-0.5 flex items-center gap-2 text-left"
                    >
                      <ShoppingCart
                        className={`w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-300 ${
                          cartPulseKind === 'catch'
                            ? 'animate-cart-catch-icon'
                            : cartPulseKind === 'release'
                              ? 'animate-cart-release-icon'
                              : ''
                        }`}
                      />
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 truncate">
                        Nel carrello ({cartItems!.length})
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0 transition-transform duration-200 ${
                          cartListOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>

                    {cartListOpen && !readOnly && onClearCart && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {confirmClearCart ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                setConfirmClearCart(false);
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-stone-300 bg-slate-100 dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong active:scale-95"
                            >
                              Annulla
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('medium');
                                const itemsSnapshot = [...(cartItems ?? [])]
                                  .sort((a, b) =>
                                    a.name.localeCompare(b.name, 'it', { sensitivity: 'base' })
                                  )
                                  .slice(0, 3);
                                itemsSnapshot.forEach((ci, idx) => {
                                  const rowEl = document.querySelector(
                                    `[data-cart-item-id="${CSS.escape(ci.id)}"]`
                                  );
                                  const prod =
                                    ci.kind === 'catalog' && ci.productId
                                      ? productsById.get(ci.productId)
                                      : undefined;
                                  triggerMobileCartExitFlight({
                                    mode: 'remove',
                                    name: ci.name,
                                    category: ci.category,
                                    notes: ci.variantLabel,
                                    photoDataUrl: prod?.photoDataUrl,
                                    tempDashed: ci.kind === 'quick',
                                    productId: ci.productId,
                                    variantId: ci.variantId,
                                    sourceRect:
                                      getElementRectSnapshot(rowEl) ??
                                      getElementRectSnapshot(cartHeaderBtnRef.current),
                                    delayMs: idx * 55,
                                  });
                                });
                                setConfirmClearCart(false);
                                onClearCart();
                              }}
                              className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold text-white bg-rose-600 dark:bg-rose-500 active:scale-95"
                            >
                              Conferma?
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setConfirmClearCart(true);
                            }}
                            className="min-h-[32px] px-2.5 rounded-lg text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-rose-50/90 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-500/30 active:scale-95"
                          >
                            Svuota carrello
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {cartListOpen && (
                    <div className="rounded-xl border border-slate-200/85 dark:border-spesa-border bg-white/90 dark:bg-spesa-card/85 divide-y divide-slate-200/70 dark:divide-white/[0.07] max-h-60 overflow-y-auto overscroll-contain">
                      {[...(cartItems ?? [])]
                        .sort((a, b) => a.name.localeCompare(b.name, 'it', { sensitivity: 'base' }))
                        .map((cartItem) => {
                        const baseLiveProd =
                          cartItem.kind === 'catalog' && cartItem.productId
                            ? productsById.get(cartItem.productId)
                            : undefined;
                        const liveProd =
                          baseLiveProd &&
                          (cartItem.variantId ||
                            (baseLiveProd.variants?.length ?? 0) > 0 ||
                            getVariantFormats(baseLiveProd).length > 0)
                            ? resolveGroceryProductVariantView(baseLiveProd, cartItem.variantId)
                            : baseLiveProd;
                        const activeStore: SupermarketId | null = liveProd
                          ? bestStoreFilter !== 'all'
                            ? bestStoreFilter
                            : (getBestSupermarkets(liveProd).bestIds[0] ?? null)
                          : null;
                        const rawStoreUnit = liveProd
                          ? bestStoreFilter !== 'all'
                            ? bestStoreFilter === 'ins'
                              ? liveProd.priceIns
                              : bestStoreFilter === 'md'
                                ? liveProd.priceMd
                                : liveProd.priceConad
                            : getBestSupermarkets(liveProd).minPrice
                          : null;
                        const isFood = !(liveProd
                          ? isNonFoodGroceryItem(liveProd) || isExplicitNonFoodName(liveProd.name)
                          : isNonFoodGroceryItem(cartItem) || isExplicitNonFoodName(cartItem.name));
                        const canWeightCart = Boolean(
                          isFood ||
                            (liveProd &&
                              !liveProd.nonFood &&
                              isDefaultMeasureUnit(liveProd.unit) &&
                              (liveProd.priceIns !== null ||
                                liveProd.priceMd !== null ||
                                liveProd.priceConad !== null))
                        );
                        const isLiqCart = liveProd
                          ? isItemLiquid(liveProd)
                          : isLiquidGroceryProduct(cartItem.name, cartItem.category);
                        const isLooseWeighable =
                          canWeightCart &&
                          (liveProd
                            ? (normalizeGroceryCategory(liveProd.category) === 'Frutta & Verdura' ||
                                !isExplicitNonFoodName(liveProd.name)) &&
                              isWeighableLooseItem(liveProd, activeStore)
                            : (normalizeGroceryCategory(cartItem.category) === 'Frutta & Verdura' ||
                                !isExplicitNonFoodName(cartItem.name)) &&
                              isWeighableLooseItem(cartItem));
                        const checkoutUnit = liveProd
                          ? isLooseWeighable
                            ? rawStoreUnit
                            : getEffectiveCheckoutUnitPrice(rawStoreUnit, liveProd, activeStore)
                          : null;
                        const priceUnknown = Boolean(
                          liveProd &&
                            canWeightCart &&
                            isCartLineCheckoutPriceUnknown(
                              cartItem,
                              liveProd,
                              activeStore,
                              isLooseWeighable
                            )
                        );
                        const needsWeightControl = Boolean(isLooseWeighable);
                        const lineEur =
                          cartItem.weighedPrice !== undefined
                            ? cartItem.weighedPrice
                            : cartItem.tempUnitPrice !== undefined
                              ? Math.round(cartItem.tempUnitPrice * cartItem.quantity * 100) / 100
                              : priceUnknown
                                ? null
                                : checkoutUnit !== null
                                  ? Math.round(checkoutUnit * cartItem.quantity * 100) / 100
                                  : null;
                        const hasTempUnitPrice = cartItem.tempUnitPrice !== undefined;
                        const hasPieceCount =
                          cartItem.weighedPrice === undefined &&
                          cartItem.pieceCount !== undefined &&
                          cartItem.pieceCount > 0;
                        const effectivePieceQty = hasPieceCount
                          ? (cartItem.pieceCount ?? 1)
                          : cartItem.quantity;
                        const needsWeighHint =
                          needsWeightControl &&
                          cartItem.weighedPrice === undefined &&
                          !hasTempUnitPrice &&
                          (hasPieceCount || Math.abs(cartItem.quantity - 1) < 0.0005);
                        const qtyBadge =
                          cartItem.weighedPrice !== undefined
                            ? null
                            : needsWeightControl && hasPieceCount
                              ? `×${String(cartItem.pieceCount)}`
                              : needsWeightControl && !priceUnknown
                                ? cartItem.quantity < 1
                                  ? `${Math.round(cartItem.quantity * 1000)} ${isLiqCart ? 'ml' : 'g'}`
                                  : `${String(cartItem.quantity)} ${isLiqCart ? 'L' : 'kg'}`
                                : null;

                        const cartRowKey = `cart-item-${cartItem.id}`;
                        const openCartItemEdit = () => {
                          if (readOnly) return;
                          triggerHaptic('light');
                          if (baseLiveProd) {
                            const parsedCartTok = cartItem.variantId
                              ? parseOptionSelectionToken(cartItem.variantId)
                              : null;
                            const initOpts = parsedCartTok
                              ? {
                                  ...(parsedCartTok.variantId
                                    ? { initialVariantId: parsedCartTok.variantId }
                                    : {}),
                                }
                              : getDefaultInitialOptionArgs(baseLiveProd);
                            onOpenEditForm(
                              baseLiveProd,
                              Object.keys(initOpts).length > 0 ? initOpts : undefined
                            );
                          } else {
                            onOpenNewFormWithPrefill(cartItem.name, undefined, cartItem.id);
                          }
                        };

                        const isCartMenuExpanded = expandedCartMenuId === cartItem.id;

                        return (
                          <div
                            key={cartItem.id}
                            data-cart-item-id={cartItem.id}
                            role={readOnly ? undefined : 'button'}
                            tabIndex={readOnly ? undefined : 0}
                            {...makeLongPressHandlers(cartRowKey, openCartItemEdit)}
                            onClick={() => {
                              if (consumeLongPressSuppressClick()) return;
                              if (isCartMenuExpanded) {
                                setExpandedCartMenuId(null);
                                return;
                              }
                              openCartItemEdit();
                            }}
                            onKeyDown={(e) => {
                              if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
                                e.preventDefault();
                                openCartItemEdit();
                              }
                            }}
                            className={`relative overflow-hidden flex items-center justify-between gap-2 px-2.5 py-2 transition-colors touch-manipulation select-none [-webkit-touch-callout:none] ${
                              readOnly ? '' : 'cursor-pointer active:bg-slate-100/70 dark:active:bg-white/[0.04]'
                            } ${getHapticCardClass(cartRowKey)}`}
                          >
                            {renderHoldProgressBar(cartRowKey)}
                            <div className="flex-1 min-w-0">
                              <div className="text-[13.5px] font-semibold leading-tight text-slate-900 dark:text-stone-100 line-clamp-2 break-words">
                                {cartItem.name}
                              </div>
                              {(!isFood || hasTempUnitPrice || qtyBadge || (needsWeightControl && cartItem.weighedPrice !== undefined)) && (
                                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap text-[10.5px] font-medium leading-none">
                                  {!isFood && (
                                    <span className="text-indigo-600 dark:text-indigo-300">
                                      No buono
                                    </span>
                                  )}
                                  {hasTempUnitPrice && (
                                    <span className="text-amber-700 dark:text-amber-300 tabular-nums">
                                      Offerta {formatPriceEur(cartItem.tempUnitPrice!)}
                                    </span>
                                  )}
                                  {needsWeightControl && cartItem.weighedPrice !== undefined && (
                                    <span className="text-emerald-700 dark:text-emerald-300">
                                      Pesato
                                    </span>
                                  )}
                                  {qtyBadge && (
                                    <span className="font-mono tabular-nums text-slate-500 dark:text-stone-400">
                                      {qtyBadge}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            {isCartMenuExpanded && !readOnly ? (
                              <div
                                data-no-longpress="true"
                                onPointerDown={(e) => e.stopPropagation()}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1 shrink-0"
                              >
                                {onReturnCartItemToList && (
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHaptic('light');
                                      const rowEl =
                                        (e.currentTarget.closest('[data-cart-item-id]') as HTMLElement | null) ??
                                        e.currentTarget;
                                      triggerMobileCartExitFlight({
                                        mode: 'return',
                                        name: cartItem.name,
                                        category: cartItem.category,
                                        notes: cartItem.variantLabel,
                                        photoDataUrl: baseLiveProd?.photoDataUrl,
                                        tempDashed: cartItem.kind === 'quick',
                                        productId: cartItem.productId,
                                        variantId: cartItem.variantId,
                                        sourceRect: getElementRectSnapshot(rowEl),
                                      });
                                      setExpandedCartMenuId(null);
                                      onReturnCartItemToList(cartItem.id);
                                    }}
                                    aria-label={`Rimetti ${cartItem.name} in Da comprare`}
                                    className="h-8 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 bg-sky-50/90 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/30 active:scale-95 whitespace-nowrap"
                                  >
                                    <RotateCcw className="w-3 h-3 shrink-0" />
                                    <span>Rimetti in lista</span>
                                  </button>
                                )}
                                {onRemoveFromCart && (
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHaptic('light');
                                      const rowEl =
                                        (e.currentTarget.closest('[data-cart-item-id]') as HTMLElement | null) ??
                                        e.currentTarget;
                                      triggerMobileCartExitFlight({
                                        mode: 'remove',
                                        name: cartItem.name,
                                        category: cartItem.category,
                                        notes: cartItem.variantLabel,
                                        photoDataUrl: baseLiveProd?.photoDataUrl,
                                        tempDashed: cartItem.kind === 'quick',
                                        productId: cartItem.productId,
                                        variantId: cartItem.variantId,
                                        sourceRect: getElementRectSnapshot(rowEl),
                                      });
                                      setExpandedCartMenuId(null);
                                      onRemoveFromCart(cartItem.id);
                                    }}
                                    aria-label={`Togli ${cartItem.name} dal carrello`}
                                    className="h-8 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 text-rose-700 dark:text-rose-300 bg-rose-50/90 dark:bg-rose-500/15 border border-rose-200/80 dark:border-rose-500/30 active:scale-95 whitespace-nowrap"
                                  >
                                    <Trash2 className="w-3 h-3 shrink-0" />
                                    <span>Togli</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  data-no-longpress="true"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedCartMenuId(null);
                                  }}
                                  aria-label="Chiudi azioni"
                                  className="w-7 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:text-stone-400 dark:hover:text-stone-200 active:scale-90"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center gap-1 shrink-0">
                                {needsWeightControl ? (
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    disabled={readOnly}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHaptic('selection');
                                      onOpenWeighModal?.({
                                        kind: 'cart',
                                        cartItem,
                                        catalogProduct: liveProd,
                                      });
                                    }}
                                    className={`h-8 px-2.5 rounded-lg font-sans tabular-nums text-xs font-bold inline-flex items-center gap-1 border whitespace-nowrap active:scale-95 ${
                                      cartItem.weighedPrice !== undefined || (lineEur !== null && !needsWeighHint)
                                        ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                                        : needsWeighHint
                                          ? 'bg-amber-50 dark:bg-amber-500/15 border-dashed border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200'
                                          : 'bg-slate-50 dark:bg-spesa-subtle border-slate-200 dark:border-spesa-border-strong text-slate-800 dark:text-stone-200'
                                    }`}
                                  >
                                    <Scale className="w-3.5 h-3.5 shrink-0" />
                                    <span>
                                      {lineEur !== null ? formatPriceEur(lineEur) : 'Peso / €'}
                                    </span>
                                  </button>
                                ) : (
                                  <>
                                    {!readOnly && onSetCartItemQuantity && (
                                      <div
                                        data-no-longpress="true"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => e.stopPropagation()}
                                        className="inline-flex items-center rounded-lg border border-slate-200 dark:border-spesa-border-strong bg-slate-50/90 dark:bg-spesa-subtle/80 text-[11.5px] font-mono tabular-nums overflow-hidden shrink-0"
                                      >
                                        <button
                                          type="button"
                                          data-no-longpress="true"
                                          disabled={effectivePieceQty <= 1}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            triggerHaptic('selection');
                                            onSetCartItemQuantity(
                                              cartItem.id,
                                              Math.max(1, effectivePieceQty - 1)
                                            );
                                          }}
                                          aria-label={`Diminuisci quantità ${cartItem.name}`}
                                          className="w-7 h-8 inline-flex items-center justify-center text-slate-600 dark:text-stone-300 disabled:opacity-30 active:bg-slate-200/70"
                                        >
                                          <Minus className="w-3 h-3" />
                                        </button>
                                        <span className="px-1 font-bold text-slate-700 dark:text-stone-200">
                                          ×{String(effectivePieceQty)}
                                        </span>
                                        <button
                                          type="button"
                                          data-no-longpress="true"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            triggerHaptic('selection');
                                            onSetCartItemQuantity(cartItem.id, effectivePieceQty + 1);
                                          }}
                                          aria-label={`Aumenta quantità ${cartItem.name}`}
                                          className="w-7 h-8 inline-flex items-center justify-center text-slate-600 dark:text-stone-300 active:bg-slate-200/70"
                                        >
                                          <Plus className="w-3 h-3" />
                                        </button>
                                      </div>
                                    )}
                                    {!readOnly && onOpenWeighModal ? (
                                      <button
                                        type="button"
                                        data-no-longpress="true"
                                        onPointerDown={(e) => e.stopPropagation()}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          triggerHaptic('selection');
                                          onOpenWeighModal({
                                            kind: 'cart',
                                            cartItem,
                                            catalogProduct: liveProd,
                                          });
                                        }}
                                        aria-label={`Modifica prezzo in offerta per ${cartItem.name}`}
                                        className={`h-8 px-2 rounded-lg font-sans tabular-nums text-[11.5px] font-bold border whitespace-nowrap active:scale-95 transition-colors ${
                                          hasTempUnitPrice
                                            ? 'bg-amber-50 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200'
                                            : lineEur === null
                                              ? 'bg-amber-50 dark:bg-amber-500/15 border-dashed border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200'
                                              : 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-200/70 dark:hover:bg-emerald-500/30'
                                        }`}
                                      >
                                        {lineEur !== null ? formatPriceEur(lineEur) : '€'}
                                      </button>
                                    ) : (
                                      lineEur !== null && (
                                        <span className="h-8 px-2 rounded-lg font-sans tabular-nums text-[11.5px] font-bold inline-flex items-center whitespace-nowrap bg-emerald-100 dark:bg-emerald-500/20 border border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200">
                                          {formatPriceEur(lineEur)}
                                        </span>
                                      )
                                    )}
                                  </>
                                )}

                                {!readOnly && (onReturnCartItemToList || onRemoveFromCart) && (
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      triggerHaptic('selection');
                                      setExpandedCartMenuId(cartItem.id);
                                    }}
                                    aria-label={`Azioni per ${cartItem.name}`}
                                    className="w-7 h-8 inline-flex items-center justify-center rounded-lg text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-900/5 dark:hover:bg-white/[0.08] active:scale-90"
                                  >
                                    <MoreVertical className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

                {(() => {
                  const renderQuickGridCard = (qItem: QuickGroceryItem) => {
                    const cardKey = `quick-grid-${qItem.id}`;
                    const toBuyNameKey = `name-${normalizeGroceryText(qItem.name)}`;
                    const isRecentBgAdded = recentBgAddedKey === toBuyNameKey;
                    const qIsLoose =
                      isWeighableLooseItem(qItem) && !isExplicitNonFoodName(qItem.name);
                    const qWeighed = qIsLoose ? weighedPrices?.[qItem.id] : undefined;
                    const qQty = quantities?.[qItem.id];
                    const qPieceCount = pieceCounts?.[qItem.id];
                    const qMiniQtyLabel = qWeighed !== undefined
                      ? formatPriceEur(qWeighed)
                      : qPieceCount !== undefined
                        ? qPieceCount !== 1
                          ? `×${String(qPieceCount)}`
                          : null
                        : qQty !== undefined
                          ? qIsLoose && qQty < 1
                            ? `${Math.round(qQty * 1000)} g`
                            : qIsLoose
                              ? `${String(qQty)} kg`
                              : qQty !== 1
                                ? `×${String(qQty)}`
                                : null
                          : null;
                    return (
                      <div
                        key={qItem.id}
                        data-tobuy-key={toBuyNameKey}
                        data-tobuy-name={toBuyNameKey}
                        role="button"
                        tabIndex={readOnly ? -1 : 0}
                        {...makeLongPressHandlers(cardKey, () =>
                          onOpenNewFormWithPrefill(qItem.name, qItem.id)
                        )}
                        onClick={(e) => {
                          if (consumeLongPressSuppressClick()) return;
                          if (!readOnly) {
                            triggerHaptic('light');
                            const srcRect = getElementRectSnapshot(e.currentTarget);
                            if (hideCartAndVouchers) {
                              triggerMobileToCatalogFlight({
                                name: qItem.name,
                                category: qItem.category,
                                tempDashed: true,
                                sourceRect: srcRect,
                              });
                            } else {
                              triggerMobileCartFlight({
                                name: qItem.name,
                                category: qItem.category,
                                tempDashed: true,
                                sourceRect: srcRect,
                              });
                            }
                            onRemoveQuickItem(qItem.id);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (!readOnly && (e.key === 'Enter' || e.key === ' ')) {
                            e.preventDefault();
                            const srcRect = getElementRectSnapshot(e.currentTarget);
                            if (hideCartAndVouchers) {
                              triggerMobileToCatalogFlight({
                                name: qItem.name,
                                category: qItem.category,
                                tempDashed: true,
                                sourceRect: srcRect,
                              });
                            } else {
                              triggerMobileCartFlight({
                                name: qItem.name,
                                category: qItem.category,
                                tempDashed: true,
                                sourceRect: srcRect,
                              });
                            }
                            onRemoveQuickItem(qItem.id);
                          }
                        }}
                        className={`relative overflow-hidden min-h-[120px] rounded-2xl border-dashed px-2 pt-7 pb-2.5 flex flex-col items-center justify-start text-center transition-all duration-300 select-none [-webkit-touch-callout:none] ${
                          readOnly ? 'cursor-default' : 'active:scale-[0.96] cursor-pointer'
                        } ${
                          isRecentBgAdded
                            ? 'border-2 border-emerald-600 dark:border-emerald-300 bg-emerald-100/95 dark:bg-emerald-900/60 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.32),inset_0_1px_0_rgba(255,255,255,0.6)] animate-haptic-pop'
                            : 'border-[1.5px] border-emerald-500/85 dark:border-emerald-400/70 bg-gradient-to-b from-emerald-50/95 to-emerald-100/55 dark:from-emerald-900/45 dark:to-emerald-950/60 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.16),0_1px_3px_rgba(15,23,42,0.06),inset_0_1px_0_rgba(255,255,255,0.82)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.15)]'
                        } ${getHapticCardClass(cardKey)}`}
                      >
                        {renderHoldProgressBar(cardKey)}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-0 left-0 rounded-br-xl border-b border-r border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-100/85 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 px-2 py-1 text-[10px] font-bold uppercase tracking-wider leading-none"
                        >
                          Temp
                        </span>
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
                            aria-label={`Modifica ${qItem.name}`}
                            title={`Modifica ${qItem.name}`}
                            className="group/edit absolute top-0 right-0 z-10 w-8 h-8 inline-flex items-center justify-center rounded-bl-xl border-b border-l border-emerald-300/70 dark:border-emerald-500/35 bg-white/75 dark:bg-emerald-950/55 text-emerald-700/80 dark:text-emerald-300/85 hover:text-emerald-800 dark:hover:text-emerald-200 hover:bg-white dark:hover:bg-emerald-900/70 active:scale-90 transition-colors touch-manipulation"
                          >
                            <Pencil
                              className="w-3.5 h-3.5 transition-transform group-hover/edit:scale-110"
                              strokeWidth={2}
                            />
                          </button>
                        )}

                        {(() => {
                          const qNameLayout = getGridCardNameLayout(qItem.name, false);
                          return (
                            <>
                              <GroceryProductArt
                                name={qItem.name}
                                category={qItem.category}
                                className={qNameLayout.compact ? 'w-12 h-12 shrink-0' : 'w-14 h-14 shrink-0'}
                                tempDashed
                              />

                              <div
                                className={`${qNameLayout.compact ? 'mt-0.5 px-0.5' : '-mt-1'} w-full ${qNameLayout.textClass} font-bold text-slate-900 dark:text-stone-50 break-words [overflow-wrap:anywhere]`}
                              >
                                {qItem.name}
                              </div>
                            </>
                          );
                        })()}

                        {qMiniQtyLabel && (
                          <div className="mt-1.5 inline-flex items-center justify-center rounded-full px-2.5 py-[2px] text-[11px] font-mono tabular-nums font-bold leading-tight bg-emerald-600/12 dark:bg-emerald-400/18 text-emerald-800 dark:text-emerald-200">
                            {qMiniQtyLabel}
                          </div>
                        )}
                      </div>
                    );
                  };

                  const renderQuickListRow = (qItem: QuickGroceryItem) => {
                    const rowKey = `quick-list-${qItem.id}`;
                    const toBuyNameKey = `name-${normalizeGroceryText(qItem.name)}`;
                    const isRecentBgAdded = recentBgAddedKey === toBuyNameKey;
                    const qIsLoose =
                      isWeighableLooseItem(qItem) && !isExplicitNonFoodName(qItem.name);
                    const qWeighed = qIsLoose ? weighedPrices?.[qItem.id] : undefined;
                    return (
                      <div
                        key={qItem.id}
                        data-tobuy-key={toBuyNameKey}
                        data-tobuy-name={toBuyNameKey}
                        className={`relative overflow-hidden min-h-[64px] rounded-2xl border-dashed px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 transition-all duration-300 ${
                          isRecentBgAdded
                            ? 'border-2 border-emerald-600 dark:border-emerald-300 bg-emerald-100/95 dark:bg-emerald-900/60 shadow-[0_8px_20px_-4px_rgba(16,185,129,0.32),inset_0_1px_0_rgba(255,255,255,0.6)] animate-haptic-pop'
                            : 'border-[1.5px] border-emerald-500/85 dark:border-emerald-400/70 bg-gradient-to-b from-emerald-50/95 to-emerald-100/55 dark:from-emerald-900/45 dark:to-emerald-950/60 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.16),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]'
                        } ${getHapticCardClass(rowKey)}`}
                      >
                        {renderHoldProgressBar(rowKey)}
                        <button
                          type="button"
                          disabled={readOnly}
                          {...makeLongPressHandlers(rowKey, () =>
                            onOpenNewFormWithPrefill(qItem.name, qItem.id)
                          )}
                          onClick={(e) => {
                            if (consumeLongPressSuppressClick()) return;
                            if (!readOnly) {
                              triggerHaptic('light');
                              const rowEl = (e.currentTarget.closest('[data-tobuy-key]') as HTMLElement | null) ?? e.currentTarget;
                              const srcRect = getElementRectSnapshot(rowEl);
                              if (hideCartAndVouchers) {
                                triggerMobileToCatalogFlight({
                                  name: qItem.name,
                                  category: qItem.category,
                                  tempDashed: true,
                                  sourceRect: srcRect,
                                });
                              } else {
                                triggerMobileCartFlight({
                                  name: qItem.name,
                                  category: qItem.category,
                                  tempDashed: true,
                                  sourceRect: srcRect,
                                });
                              }
                              onRemoveQuickItem(qItem.id);
                            }
                          }}
                          className={`flex-1 min-w-[165px] min-h-[44px] flex items-center gap-3 text-left select-none [-webkit-touch-callout:none] ${
                            readOnly ? 'cursor-default' : 'active:scale-[0.99]'
                          }`}
                        >
                          <GroceryProductArt
                            name={qItem.name}
                            category={qItem.category}
                            className="w-10 h-10 shrink-0"
                            tempDashed
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[15px] font-bold leading-snug text-slate-900 dark:text-stone-50 break-words [overflow-wrap:anywhere]">
                              {qItem.name}
                            </div>
                            <div className="text-xs text-emerald-800/80 dark:text-emerald-200/80 leading-snug break-words mt-0.5">
                              {qItem.nonFood
                                ? qItem.buyPlace?.trim() &&
                                  qItem.buyPlace.trim().toLowerCase() !== 'dove capita'
                                  ? `${qItem.buyPlace} · ${qItem.category}`
                                  : qItem.category
                                : `${qItem.category} · non in catalogo`}
                            </div>
                          </div>
                        </button>
                        {!readOnly && (
                          <div className="flex items-center gap-1.5 ml-auto shrink-0">
                            {qIsLoose && onOpenWeighModal && (
                              <button
                                type="button"
                                onClick={() => {
                                  triggerHaptic('selection');
                                  onOpenWeighModal({ kind: 'quick', quickItem: qItem });
                                }}
                                className={`min-h-[40px] px-3 rounded-xl border text-xs font-sans tabular-nums font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                                  qWeighed !== undefined
                                    ? 'border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-100/90 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                                    : 'border-slate-200 dark:border-spesa-border-strong bg-white/85 dark:bg-spesa-card/75 text-slate-700 dark:text-stone-300'
                                }`}
                              >
                                <Scale className="w-3.5 h-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span>{qWeighed !== undefined ? formatPriceEur(qWeighed) : 'Pesa'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('light');
                                onOpenNewFormWithPrefill(qItem.name, qItem.id);
                              }}
                              className="min-h-[40px] px-3 rounded-xl border border-dashed border-sky-300/85 dark:border-sky-500/45 bg-white/85 dark:bg-spesa-card/75 text-xs font-semibold text-sky-700 dark:text-sky-300 hover:bg-white dark:hover:bg-spesa-card shrink-0 whitespace-nowrap"
                            >
                              Salva
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  };

                  return (
                  <div ref={toBuyItemsListRef}>
                    {toBuyTotalCount === 0 ? (
                  excludeNonFoodInList && hiddenNonFoodInListCount > 0 ? (
                    <div className="rounded-2xl border border-dashed border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/40 dark:bg-emerald-950/20 px-4 py-4 text-center text-xs text-slate-600 dark:text-stone-300 space-y-2">
                      <p>
                        Nessun alimentare in lista ({hiddenNonFoodInListCount}{' '}
                        {hiddenNonFoodInListCount === 1
                          ? 'prodotto non alimentare nascosto'
                          : 'prodotti non alimentari nascosti'}).
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onToggleExcludeNonFoodInList();
                        }}
                        className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-800 dark:text-stone-100 font-semibold"
                      >
                        Mostra anche non alimentari
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/40 px-4 py-4 text-center text-xs text-slate-500 dark:text-stone-400 space-y-2">
                      <p>
                        {hasActiveFilters
                          ? 'Nessun articolo in lista corrisponde ai filtri attivi.'
                          : 'Nessun articolo nella lista da comprare. Tocca un prodotto qui sotto o cerca in basso.'}
                      </p>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            onResetFilters();
                          }}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-800 dark:text-stone-100 font-semibold"
                        >
                          Azzera filtri
                        </button>
                      )}
                    </div>
                  )
                ) : layoutMode === 'grid' ? (
                  shouldGroupInList ? (
                    <div className="space-y-3">
                      {groupedToBuyEntries.map(([cat, entries]) => (
                        <div key={`in-grid-grp-${cat}`} className="space-y-1.5">
                          {renderCategoryGroupHeader(cat, entries.length, true)}
                          <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                            {entries.map((entry) =>
                              entry.kind === 'catalog'
                                ? renderGridProductCard(
                                    entry.product,
                                    true,
                                    'toBuy',
                                    entry.variantContext
                                  )
                                : renderQuickGridCard(entry.quickItem)
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                      {sortedToBuyEntries.map((entry) =>
                        entry.kind === 'catalog'
                          ? renderGridProductCard(
                              entry.product,
                              true,
                              'toBuy',
                              entry.variantContext
                            )
                          : renderQuickGridCard(entry.quickItem)
                      )}
                    </div>
                  )
                ) : shouldGroupInList ? (
                  <div className="space-y-2.5">
                    {groupedToBuyEntries.map(([cat, entries]) => (
                      <div key={`in-list-grp-${cat}`} className="space-y-1.5">
                        {renderCategoryGroupHeader(cat, entries.length, true)}
                        <div className="space-y-1.5">
                          {entries.map((entry) =>
                            entry.kind === 'catalog'
                              ? renderListProductRow(
                                  entry.product,
                                  true,
                                  'toBuy',
                                  entry.variantContext
                                )
                              : renderQuickListRow(entry.quickItem)
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {sortedToBuyEntries.map((entry) =>
                      entry.kind === 'catalog'
                        ? renderListProductRow(
                            entry.product,
                            true,
                            'toBuy',
                            entry.variantContext
                          )
                        : renderQuickListRow(entry.quickItem)
                    )}
                  </div>
                )}
                  </div>
                  );
                })()}
        </section>

        {!onlyShoppingList && recentProducts.length > 0 && (
          <section ref={recentSectionRef} className="space-y-2">
            <div className="h-px bg-slate-200/90 dark:bg-spesa-subtle mb-2" role="separator" />
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setRecentListExpanded((prev) => !prev);
              }}
              aria-expanded={recentListExpanded}
              className="w-full min-h-[44px] px-0.5 py-2 flex items-center justify-between gap-2 text-left active:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0 transition-transform duration-200 ${
                    recentListExpanded ? 'rotate-180' : ''
                  }`}
                />
                <History className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-700 dark:text-stone-200 truncate tabular-nums">
                  Ultimi ({recentProducts.length})
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-stone-400 shrink-0">
                {recentListExpanded ? 'Chiudi' : 'Mostra'}
              </span>
            </button>

            {recentListExpanded &&
              (layoutMode === 'grid' ? (
                <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                  {recentProducts.map((item) =>
                    renderGridProductCard(item, false, 'recent')
                  )}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {recentProducts.map((item) =>
                    renderListProductRow(item, false, 'recent')
                  )}
                </div>
              ))}
          </section>
        )}

        {!onlyShoppingList && (
          <section ref={catalogSectionRef} className="space-y-2">
            <div className="h-px bg-slate-200/90 dark:bg-spesa-subtle mb-2" role="separator" />
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                autoExpandedCatalogRef.current = false;
                setNotInListExpanded((prev) => !prev);
              }}
              aria-expanded={notInListExpanded}
              className="w-full min-h-[44px] px-0.5 py-2 flex items-center justify-between gap-2 text-left active:opacity-75 transition-opacity"
            >
              <div className="flex items-center gap-2 min-w-0">
                <ChevronDown
                  className={`w-4 h-4 text-slate-500 dark:text-stone-400 shrink-0 transition-transform duration-200 ${
                    notInListExpanded ? 'rotate-180' : ''
                  }`}
                />
                <h2 className="text-[13px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-300 truncate tabular-nums">
                  Catalogo prodotti ({catalogProducts.length})
                </h2>
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-stone-400 shrink-0">
                {notInListExpanded ? 'Chiudi' : 'Mostra'}
              </span>
            </button>

            {notInListExpanded &&
              (catalogProducts.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border bg-white/70 dark:bg-spesa-card/50 px-4 py-6 text-center text-xs text-slate-500 dark:text-stone-400 space-y-2">
                  <p>
                    {hasActiveFilters
                      ? 'Nessun prodotto corrisponde ai filtri attivi.'
                      : 'Nessun prodotto salvato nel catalogo.'}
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
                    {groupedCatalogProducts.map(([cat, items]) => (
                      <div key={`out-grid-grp-${cat}`} className="space-y-1.5">
                        {renderCategoryGroupHeader(cat, items.length, false)}
                        <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                          {items.map((item) => renderGridProductCard(item, false, 'catalog'))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 min-[360px]:grid-cols-3 gap-2">
                    {catalogProducts.map((item) => renderGridProductCard(item, false, 'catalog'))}
                  </div>
                )
              ) : isGroupedActive ? (
                <div className="space-y-2.5">
                  {groupedCatalogProducts.map(([cat, items]) => (
                    <div key={`out-list-grp-${cat}`} className="space-y-1.5">
                      {renderCategoryGroupHeader(cat, items.length, false)}
                      <div className="space-y-1.5">
                        {items.map((item) => renderListProductRow(item, false, 'catalog'))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {catalogProducts.map((item) => renderListProductRow(item, false, 'catalog'))}
                </div>
              ))}
          </section>
        )}
      </div>
      </>
      )}

      {spesaSection === 'supermarkets' &&
        (typeof document !== 'undefined'
          ? createPortal(searchBarPortalNode, document.body)
          : searchBarPortalNode)}
      {storePickerPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(storePickerPortalNode, document.body)
          : storePickerPortalNode)}
      {spesaSection === 'supermarkets' &&
        settingsPortalNode &&
        (typeof document !== 'undefined'
          ? createPortal(settingsPortalNode, document.body)
          : settingsPortalNode)}
      {variantDisplayMode !== 'separate' &&
        flavorPickerProduct &&
        (flavorPickerProduct.variants?.length ?? 0) >= 2 &&
        (() => {
          const variants = flavorPickerProduct.variants ?? [];
          const rawSelections = variantSelections?.[flavorPickerProduct.id] ?? [];

          type QuickPickerRow = {
            key: string;
            title: string;
            artNotes?: string;
            optionLabel: string;
            variantId: string;
            optionView: GroceryProduct;
            isSelected: boolean;
            isInCart: boolean;
            matchedTokens: string[];
            matchedCartTokens: string[];
            addToken: string;
          };

          const pickerRows: QuickPickerRow[] = variants.map((variant) => {
            const varFormats = getVariantFormats(flavorPickerProduct, variant);
            const matchedTokens: string[] = [];
            for (const tok of rawSelections) {
              const parsed = parseOptionSelectionToken(tok);
              const matchedEntry = findProductOptionEntry(flavorPickerProduct, tok);
              if (parsed.variantId === variant.id || matchedEntry?.variantId === variant.id) {
                const resolvedTok = matchedEntry?.token ?? tok;
                if (!matchedTokens.includes(resolvedTok)) {
                  matchedTokens.push(resolvedTok);
                }
              }
            }

            const matchedCartTokens: string[] = [];
            for (const c of cartItems ?? []) {
              if (c.kind === 'catalog' && c.productId === flavorPickerProduct.id && c.variantId) {
                const parsed = parseOptionSelectionToken(c.variantId);
                const matchedEntry = findProductOptionEntry(flavorPickerProduct, c.variantId);
                if (parsed.variantId === variant.id || matchedEntry?.variantId === variant.id) {
                  const resolvedTok = matchedEntry?.token ?? c.variantId;
                  if (!matchedCartTokens.includes(resolvedTok)) {
                    matchedCartTokens.push(resolvedTok);
                  }
                }
              }
            }

            const optionView =
              varFormats.length >= 2
                ? resolveGroceryProductBestFormatsView(flavorPickerProduct, variant.id)
                : resolveGroceryProductVariantView(
                    flavorPickerProduct,
                    variant.id,
                    varFormats[0]?.id
                  );

            let addToken = variant.id;
            if (varFormats.length === 1) {
              addToken = buildOptionSelectionToken(variant.id, varFormats[0].id) ?? variant.id;
            } else if (varFormats.length >= 2) {
              const bestRes = resolveBestFormatEntriesForVariant(
                flavorPickerProduct,
                variant.id
              );
              const bestCandidates = [
                bestRes.superBest.ins,
                bestRes.superBest.conad,
                bestRes.superBest.md,
                ...bestRes.customBest.filter((cb) => cb.price !== null),
              ].filter((x): x is NonNullable<typeof x> => Boolean(x));
              bestCandidates.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
              const winningFmtId = bestCandidates[0]?.formatId ?? varFormats[0].id;
              addToken = buildOptionSelectionToken(variant.id, winningFmtId) ?? variant.id;
            }

            return {
              key: `var-${variant.id}`,
              title: variant.label,
              artNotes: [flavorPickerProduct.brand, variant.label, flavorPickerProduct.notes]
                .filter(Boolean)
                .join(' ') || undefined,
              optionLabel: variant.label,
              variantId: variant.id,
              optionView,
              isSelected: matchedTokens.length > 0,
              isInCart: matchedCartTokens.length > 0,
              matchedTokens,
              matchedCartTokens,
              addToken,
            };
          });

          const pickedCount = pickerRows.filter((r) => r.isSelected).length;
          const activeSheetVariant =
            (flavorPickerActiveVariantId
              ? variants.find((v) => v.id === flavorPickerActiveVariantId)
              : undefined) ?? variants[0];

          const showQuickCartBtn =
            !hideCartAndVouchers &&
            flavorPickerFromToBuy &&
            !readOnly &&
            Boolean(onToggleVariantCart);
          const countSummaryText =
            pickedCount > 0
              ? `${pickedCount} ${pickedCount === 1 ? 'variante in lista' : 'varianti in lista'}`
              : 'Quali varianti vuoi comprare?';

          const flavorPickerSheet = (
            <SwipeableSheet
              onDismiss={closeFlavorPicker}
              mobileBreakpoint="always"
              trackKeyboardViewport={false}
              backdropClassName="md:hidden fixed inset-0 z-[85] bg-stone-950/55 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
              sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[82vh] flex flex-col animate-sheet-slide-up"
              ariaLabel={`Scegli varianti per ${flavorPickerProduct.name}`}
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GroceryProductArt
                    name={flavorPickerProduct.name}
                    category={flavorPickerProduct.category}
                    notes={
                      [flavorPickerProduct.brand, activeSheetVariant?.label, flavorPickerProduct.notes]
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    className="w-9 h-9 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                      {flavorPickerProduct.name}
                    </h3>
                    <p
                      className={`text-[11.5px] ${
                        pickedCount > 0
                          ? 'font-medium text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      {countSummaryText}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeFlavorPicker}
                  className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white shrink-0"
                >
                  Chiudi
                </button>
              </div>

              <div className="overflow-y-auto overscroll-contain py-3 space-y-2">
                {pickerRows.map((row) => {
                  const optionView = row.optionView;
                  const optBest = getBestSupermarkets(optionView);
                  const optLiq = isItemLiquid(optionView);
                  const optCustomUnit = formatCustomUnit(optionView.unit);
                  const optUnitSuffix =
                    optionView.nonFood && optionView.packSize
                      ? ` · ${optionView.packSize}`
                      : !optCustomUnit
                        ? optLiq
                          ? '/L'
                          : '/kg'
                        : optCustomUnit === 'al pezzo'
                          ? '/pz'
                          : optCustomUnit === 'al L'
                            ? '/L'
                            : `/${optCustomUnit}`;
                  const optBestStore =
                    bestStoreFilter !== 'all' ? bestStoreFilter : (optBest.bestIds[0] ?? null);
                  const optPackPrice =
                    optBestStore && optBest.minPrice !== null
                      ? getEffectiveCheckoutUnitPrice(optBest.minPrice, optionView, optBestStore)
                      : null;
                  const optSubtext =
                    optBest.minPrice !== null
                      ? `${
                          optPackPrice !== null && Math.abs(optPackPrice - optBest.minPrice) >= 0.005
                            ? `${formatPriceEur(optPackPrice)} (${formatPriceEur(optBest.minPrice)}${optUnitSuffix})`
                            : `${formatPriceEur(optBest.minPrice)}${optUnitSuffix}`
                        }${optBest.bestOverallLabel ? ` · ${optBest.bestOverallLabel}` : ''}`
                      : (() => {
                          const optPackKg = getStorePackKg(optionView, optBestStore);
                          const optPackLabel =
                            !optionView.nonFood && isDefaultMeasureUnit(optionView.unit)
                              ? formatPackWeightLabel(optPackKg, optLiq)
                              : null;
                          return optPackLabel ? `Conf. ${optPackLabel} · Nessun prezzo` : 'Nessun prezzo';
                        })();
                  const flavorRowKey = `flavor-picker-${flavorPickerProduct.id}-${row.key}`;
                  const openOptionEdit = () => {
                    if (readOnly) return;
                    const targetProd = flavorPickerProduct;
                    const returnFromToBuy = flavorPickerFromToBuy;
                    const returnVariantId =
                      row.variantId ?? activeSheetVariant?.id ?? flavorPickerActiveVariantId ?? null;
                    closeFlavorPicker();
                    if (searchOpen) {
                      closeMobileSearch({ immediate: true });
                    }
                    onOpenEditForm(targetProd, {
                      ...(row.variantId ? { initialVariantId: row.variantId } : {}),
                      onAfterClose: (reason) => {
                        if (reason === 'delete') return;
                        restoreFlavorPicker(targetProd.id, returnFromToBuy, returnVariantId);
                      },
                    });
                  };
                  const isRowLockedByCart = row.isInCart && !row.isSelected;
                  return (
                    <div
                      key={row.key}
                      data-flavor-row="true"
                      {...(!readOnly ? makeLongPressHandlers(flavorRowKey, openOptionEdit) : {})}
                      className={`relative overflow-hidden w-full min-h-[60px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 transition-all select-none [-webkit-touch-callout:none] touch-manipulation ${
                        row.isSelected
                          ? 'border-emerald-500/85 dark:border-emerald-400/75 bg-gradient-to-b from-emerald-50 to-emerald-100/80 dark:from-[#124533] dark:to-[#082118] text-slate-900 dark:text-stone-50 shadow-xs'
                          : isRowLockedByCart
                            ? 'border-dashed border-emerald-500/60 dark:border-emerald-400/45 bg-emerald-50/40 dark:bg-emerald-950/25 text-slate-700 dark:text-stone-200 opacity-[0.78]'
                            : 'border-slate-200/85 dark:border-spesa-border bg-slate-50/85 dark:bg-spesa-canvas/60 text-slate-800 dark:text-stone-200'
                      } ${getHapticCardClass(flavorRowKey)}`}
                    >
                      {!readOnly && renderHoldProgressBar(flavorRowKey)}
                      <button
                        type="button"
                        disabled={readOnly || isRowLockedByCart}
                        onClick={(e) => {
                          if (isRowLockedByCart || consumeLongPressSuppressClick()) return;
                          triggerHaptic('light');
                          const rowEl =
                            (e.currentTarget.closest('[data-flavor-row]') as HTMLElement | null) ??
                            e.currentTarget;
                          const srcRect = getElementRectSnapshot(rowEl);
                          if (row.isSelected && row.matchedTokens.length > 0) {
                            if (hideCartAndVouchers) {
                              triggerMobileToCatalogFlight({
                                name: `${flavorPickerProduct.name} ${row.title}`,
                                category: flavorPickerProduct.category,
                                notes: row.artNotes,
                                photoDataUrl: flavorPickerProduct.photoDataUrl,
                                productId: flavorPickerProduct.id,
                                variantId: row.addToken,
                                sourceRect: srcRect,
                              });
                            }
                            for (const tok of row.matchedTokens) {
                              onToggleVariantShoppingList?.(flavorPickerProduct, tok, {
                                moveToCart: false,
                              });
                            }
                          } else {
                            triggerMobileToListFlight({
                              name: `${flavorPickerProduct.name} ${row.title}`,
                              category: flavorPickerProduct.category,
                              notes: row.artNotes,
                              photoDataUrl: flavorPickerProduct.photoDataUrl,
                              productId: flavorPickerProduct.id,
                              variantId: row.addToken,
                              sourceRect: srcRect,
                            });
                            onToggleVariantShoppingList?.(flavorPickerProduct, row.addToken, {
                              moveToCart: false,
                            });
                          }
                        }}
                        className={`flex-1 min-w-0 flex items-center justify-between gap-2.5 text-left transition-transform select-none [-webkit-touch-callout:none] ${
                          isRowLockedByCart ? 'cursor-default' : 'active:scale-[0.985]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <GroceryProductArt
                            name={flavorPickerProduct.name}
                            category={flavorPickerProduct.category}
                            notes={row.artNotes}
                            className="w-10 h-10 shrink-0"
                            muted={!row.isSelected && !row.isInCart}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[14.5px] font-bold truncate">
                              {row.title}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 font-sans tabular-nums truncate">
                              {optSubtext}
                              {row.isInCart && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  {' '}
                                  · nel carrello
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`h-8 rounded-xl inline-flex items-center justify-center shrink-0 border transition-all ${
                            row.isSelected
                              ? 'px-2.5 gap-1 bg-emerald-600 text-white border-emerald-500 text-[11.5px] font-semibold'
                              : isRowLockedByCart
                                ? 'px-2.5 gap-1 border-dashed bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-400/75 dark:border-emerald-500/45 text-[11px] font-semibold'
                                : 'w-8 bg-white dark:bg-spesa-card text-slate-400 dark:text-stone-400 border-slate-200 dark:border-spesa-border-strong'
                          }`}
                        >
                          {row.isSelected ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                              <span>In lista</span>
                            </>
                          ) : isRowLockedByCart ? (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                              <span>Nel carrello</span>
                            </>
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                        </span>
                      </button>
                      {showQuickCartBtn && (
                        <button
                          type="button"
                          data-no-longpress="true"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerHaptic('light');
                            if (row.isInCart && row.matchedCartTokens.length > 0) {
                              const rowEl =
                                (e.currentTarget.closest('[data-flavor-row]') as HTMLElement | null) ??
                                e.currentTarget;
                              triggerMobileCartExitFlight({
                                mode: 'remove',
                                name: `${flavorPickerProduct.name} ${row.title}`.trim(),
                                category: flavorPickerProduct.category,
                                notes: row.artNotes,
                                photoDataUrl: flavorPickerProduct.photoDataUrl,
                                productId: flavorPickerProduct.id,
                                variantId: row.variantId ?? row.addToken,
                                sourceRect: getElementRectSnapshot(rowEl),
                              });
                              for (const tok of row.matchedCartTokens) {
                                onToggleVariantCart?.(flavorPickerProduct, tok);
                              }
                            } else {
                              const rowEl =
                                (e.currentTarget.closest('[data-flavor-row]') as HTMLElement | null) ??
                                e.currentTarget;
                              triggerMobileCartFlight({
                                name: `${flavorPickerProduct.name} ${row.title}`.trim(),
                                category: flavorPickerProduct.category,
                                notes: row.artNotes,
                                photoDataUrl: flavorPickerProduct.photoDataUrl,
                                sourceRect: getElementRectSnapshot(rowEl),
                              });
                              onToggleVariantCart?.(flavorPickerProduct, row.addToken);
                            }
                          }}
                          aria-label={
                            row.isInCart && !row.isSelected
                              ? `Togli ${row.optionLabel} dal carrello`
                              : `Metti ${row.optionLabel} nel carrello`
                          }
                          title={
                            row.isInCart && !row.isSelected
                              ? 'Togli dal carrello'
                              : 'Metti nel carrello'
                          }
                          className={`w-8 h-8 rounded-xl border inline-flex items-center justify-center shrink-0 active:scale-90 transition-all ${
                            row.isInCart
                              ? 'bg-slate-900 text-white border-slate-900 dark:bg-stone-100 dark:text-stone-950 dark:border-stone-100'
                              : 'bg-white dark:bg-spesa-card text-slate-500 dark:text-stone-300 border-slate-200 dark:border-spesa-border-strong hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                        </button>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          data-no-longpress="true"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            openOptionEdit();
                          }}
                          aria-label={`Modifica ${flavorPickerProduct.name} ${row.title}`}
                          title={`Modifica ${flavorPickerProduct.name} ${row.title}`}
                          className="w-8 h-8 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-500 dark:text-stone-300 hover:text-sky-600 dark:hover:text-sky-300 inline-flex items-center justify-center shrink-0 active:scale-90 transition-all"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </SwipeableSheet>
          );
          return typeof document !== 'undefined'
            ? createPortal(flavorPickerSheet, document.body)
            : flavorPickerSheet;
        })()}
      {variantDisplayMode !== 'separate' &&
        brandPickerGroup &&
        (() => {
          const stats = getBrandGroupStats(brandPickerGroup);
          const countSummaryText =
            stats.inListCount > 0
              ? `${stats.inListCount} di ${stats.total} in lista`
              : `${stats.total} marche disponibili`;

          const brandPickerSheet = (
            <SwipeableSheet
              onDismiss={closeBrandPicker}
              mobileBreakpoint="always"
              trackKeyboardViewport={false}
              backdropClassName="md:hidden fixed inset-0 z-[85] bg-stone-950/55 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
              sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[82vh] flex flex-col animate-sheet-slide-up"
              ariaLabel={`Scegli marca per ${brandPickerGroup.familyName}`}
            >
              <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <GroceryProductArt
                    name={brandPickerGroup.members[0]?.product.name ?? brandPickerGroup.familyName}
                    category={brandPickerGroup.members[0]?.product.category ?? 'Casa & Altro'}
                    notes={
                      [
                        brandPickerGroup.members[0]?.brandLabel,
                        brandPickerGroup.members[0]?.product.brand,
                        brandPickerGroup.members[0]
                          ? getProductArtOptionNotes(brandPickerGroup.members[0].product)
                          : undefined,
                        brandPickerGroup.members[0]?.product.notes,
                      ]
                        .filter(Boolean)
                        .join(' ') || undefined
                    }
                    className="w-9 h-9 shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                      {brandPickerGroup.familyName}
                    </h3>
                    <p
                      className={`text-[11.5px] ${
                        stats.inListCount > 0
                          ? 'font-medium text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-stone-400'
                      }`}
                    >
                      {countSummaryText}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeBrandPicker}
                  className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white shrink-0"
                >
                  Chiudi
                </button>
              </div>

              <div className="overflow-y-auto overscroll-contain py-3 space-y-2">
                {brandPickerGroup.members.map(({ product: member, brandLabel }) => {
                  const memberBest = getBestSupermarkets(member);
                  const memberLiq = isItemLiquid(member);
                  const memberCustomUnit = formatCustomUnit(member.unit);
                  const memberUnitSuffix =
                    member.nonFood && member.packSize
                      ? ` · ${member.packSize}`
                      : !memberCustomUnit
                        ? memberLiq
                          ? '/L'
                          : '/kg'
                        : memberCustomUnit === 'al pezzo'
                          ? '/pz'
                          : memberCustomUnit === 'al L'
                            ? '/L'
                            : `/${memberCustomUnit}`;
                  const memberSubtext =
                    memberBest.minPrice !== null
                      ? `${formatPriceEur(memberBest.minPrice)}${memberUnitSuffix}${
                          memberBest.bestOverallLabel ? ` · ${memberBest.bestOverallLabel}` : ''
                        }`
                      : member.nonFood && member.packSize
                        ? `Conf. ${member.packSize} · Nessun prezzo`
                        : 'Nessun prezzo';
                  const memberCartStatus = getCatalogCartStatus(member, cartItems);
                  const memberVarCount = member.variants?.length ?? 0;
                  const memberHasMultiVars = memberVarCount >= 2;
                  const isRowLockedByCart =
                    !memberHasMultiVars && memberCartStatus.isFullyInCart && !member.inShoppingList;
                  const brandRowKey = `brand-picker-${brandPickerGroup.id}-${member.id}`;
                  const memberArtNotes =
                    [
                      brandLabel,
                      member.brand,
                      getProductArtOptionNotes(member),
                      member.notes,
                    ]
                      .filter(Boolean)
                      .join(' ') || undefined;
                  const openMemberEdit = () => {
                    if (readOnly) return;
                    const grpId = brandPickerGroup.id;
                    closeBrandPicker();
                    if (searchOpen) {
                      closeMobileSearch({ immediate: true });
                    }
                    onOpenEditForm(member, {
                      onAfterClose: (reason) => {
                        if (reason === 'delete') return;
                        setBrandPickerGroupId(grpId);
                      },
                    });
                  };
                  return (
                    <div
                      key={member.id}
                      data-brand-row="true"
                      {...(!readOnly ? makeLongPressHandlers(brandRowKey, openMemberEdit) : {})}
                      className={`relative overflow-hidden w-full min-h-[60px] px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-2 transition-all select-none [-webkit-touch-callout:none] touch-manipulation ${
                        member.inShoppingList
                          ? 'border-emerald-500/85 dark:border-emerald-400/75 bg-gradient-to-b from-emerald-50 to-emerald-100/80 dark:from-[#124533] dark:to-[#082118] text-slate-900 dark:text-stone-50 shadow-xs'
                          : isRowLockedByCart
                            ? 'border-dashed border-emerald-500/60 dark:border-emerald-400/45 bg-emerald-50/40 dark:bg-emerald-950/25 text-slate-700 dark:text-stone-200 opacity-[0.78]'
                            : 'border-slate-200/85 dark:border-spesa-border bg-slate-50/85 dark:bg-spesa-canvas/60 text-slate-800 dark:text-stone-200'
                      } ${getHapticCardClass(brandRowKey)}`}
                    >
                      {!readOnly && renderHoldProgressBar(brandRowKey)}
                      <button
                        type="button"
                        disabled={readOnly || isRowLockedByCart}
                        onClick={(e) => {
                          if (isRowLockedByCart || consumeLongPressSuppressClick()) return;
                          triggerHaptic('light');
                          if (memberHasMultiVars) {
                            closeBrandPicker();
                            openFlavorPicker(member, false);
                            return;
                          }
                          const rowEl =
                            (e.currentTarget.closest('[data-brand-row]') as HTMLElement | null) ??
                            e.currentTarget;
                          const srcRect = getElementRectSnapshot(rowEl);
                          if (member.inShoppingList) {
                            if (hideCartAndVouchers) {
                              triggerMobileToCatalogFlight({
                                name: member.name,
                                category: member.category,
                                notes: memberArtNotes,
                                photoDataUrl: member.photoDataUrl,
                                productId: member.id,
                                sourceRect: srcRect,
                              });
                            } else {
                              triggerMobileCartFlight({
                                name: member.name,
                                category: member.category,
                                notes: memberArtNotes,
                                photoDataUrl: member.photoDataUrl,
                                sourceRect: srcRect,
                              });
                            }
                          } else {
                            triggerMobileToListFlight({
                              name: member.name,
                              category: member.category,
                              notes: memberArtNotes,
                              photoDataUrl: member.photoDataUrl,
                              productId: member.id,
                              sourceRect: srcRect,
                            });
                          }
                          onToggleShoppingList(member);
                        }}
                        className={`flex-1 min-w-0 flex items-center justify-between gap-2.5 text-left transition-transform select-none [-webkit-touch-callout:none] ${
                          isRowLockedByCart ? 'cursor-default' : 'active:scale-[0.985]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <GroceryProductArt
                            name={member.name}
                            category={member.category}
                            notes={memberArtNotes}
                            className="w-10 h-10 shrink-0"
                            muted={!member.inShoppingList && !memberCartStatus.isAnyInCart}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[14.5px] font-bold truncate">
                              {brandLabel}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 font-sans tabular-nums truncate">
                              {memberSubtext}
                              {memberHasMultiVars && (
                                <span className="text-sky-600 dark:text-sky-300 font-medium">
                                  {' '}
                                  · {memberVarCount} varianti
                                </span>
                              )}
                              {memberCartStatus.isAnyInCart && (
                                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                  {' '}
                                  · nel carrello
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <span
                          className={`h-8 rounded-xl inline-flex items-center justify-center shrink-0 border transition-all ${
                            member.inShoppingList
                              ? 'px-2.5 gap-1 bg-emerald-600 text-white border-emerald-500 text-[11.5px] font-semibold'
                              : isRowLockedByCart
                                ? 'px-2.5 gap-1 border-dashed bg-emerald-50/90 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-400/75 dark:border-emerald-500/45 text-[11px] font-semibold'
                                : memberHasMultiVars
                                  ? 'px-2.5 gap-1 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/40 text-[11px] font-semibold'
                                  : 'w-8 bg-white dark:bg-spesa-card text-slate-400 dark:text-stone-400 border-slate-200 dark:border-spesa-border-strong'
                          }`}
                        >
                          {member.inShoppingList ? (
                            <>
                              <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.5} />
                              <span>In lista</span>
                            </>
                          ) : isRowLockedByCart ? (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                              <span>Carrello</span>
                            </>
                          ) : memberHasMultiVars ? (
                            <span>Scegli</span>
                          ) : (
                            <Plus className="w-4 h-4" />
                          )}
                        </span>
                      </button>
                      {!readOnly && (
                        <button
                          type="button"
                          data-no-longpress="true"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            openMemberEdit();
                          }}
                          aria-label={`Modifica ${member.name}`}
                          title={`Modifica ${member.name}`}
                          className="w-8 h-8 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-500 dark:text-stone-300 hover:text-sky-600 dark:hover:text-sky-300 inline-flex items-center justify-center shrink-0 active:scale-90 transition-all"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </SwipeableSheet>
          );
          return typeof document !== 'undefined'
            ? createPortal(brandPickerSheet, document.body)
            : brandPickerSheet;
        })()}
      {flightPortal}
    </div>
  );
}
