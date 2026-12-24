import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import {
  AlertTriangle,
  Award,
  Beef,
  Bell,
  BellRing,
  Calculator,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  CloudUpload,
  Copy,
  Euro,
  ExternalLink,
  EyeOff,
  FileText,
  History,
  Layers,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Scale,
  Search,
  Send,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  Ticket,
  Trash2,
  TrendingDown,
  UserPlus,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  GroceryMeatFishState,
  GroceryPlacePrice,
  GroceryProduct,
  GroceryProductFormat,
  GroceryProductVariant,
  GroceryVariantFormatPrice,
  SupermarketId,
} from '../types/home';
import {
  buildExpandedDisplayCatalog,
  buildOptionSelectionToken,
  buildVariantSelectionKey,
  calculateMealVoucherBreakdown,
  canCategoryUseLooseSwitch,
  CartGroceryItem,
  compareGroceryCategories,
  computeButcherCycleStatus,
  createDefaultGroceryMeatFishState,
  createGroceryVariantId,
  findBestPackKgForPrice,
  findClassicVariantForProduct,
  findProductOptionEntry,
  formatCustomUnit,
  formatPackWeightLabel,
  formatProductVariantDisplayName,
  getCatalogCartStatus,
  getDefaultClassicVariantLabel,
  getEffectiveCheckoutUnitPrice,
  getGroceryPlacePrices,
  getProductTotalOptionCount,
  getStorePackKg,
  getVariantFormats,
  GROCERY_CATEGORIES,
  GroceryShoppingListCloudState,
  GroceryVariantDisplayMode,
  hasExplicitCheckoutPackPrice,
  isCartLineCheckoutPriceUnknown,
  isClassicVariantLabel,
  isDefaultKgUnit,
  isDefaultMeasureUnit,
  isGroceryProductKgPriceIncomplete,
  isGroceryProductPriceIncomplete,
  isItemLiquid,
  isLiquidGroceryProduct,
  isLiquidUnit,
  isNonFoodGroceryItem,
  isOptionTokenInCart,
  isPieceUnit,
  isQuickNameInCart,
  isVariantPilotProduct,
  isVirtualBrandGroupId,
  isWeighableLooseItem,
  listProductValidOptionEntries,
  MEAL_VOUCHER_MAX_COUNT,
  MEAL_VOUCHER_VALUE_EUR,
  MealVoucherBreakdown,
  mergeGroceryStatMaps,
  normalizeGroceryCategory,
  normalizeSpesaUserEmail,
  parseOptionSelectionToken,
  parseSmartMeasureToBaseUnit,
  QuickGroceryItem,
  readLocalSpesaVariantDisplayPref,
  removeVariantFromProductPayload,
  resolveBestFormatEntriesForVariant,
  resolveGroceryProductBestFormatsView,
  resolveGroceryProductVariantView,
  sanitizeCartGroceryItems,
  sanitizeGroceryGroupOrBrand,
  sanitizeGroceryPieceCounts,
  sanitizeGroceryPlacePrices,
  sanitizeGroceryProductFormats,
  sanitizeGroceryProductVariants,
  sanitizeGroceryQuantities,
  sanitizeGroceryStatMap,
  sanitizeGroceryVariantSelections,
  sanitizeGroceryWeighedPrices,
  sanitizePackKg,
  sanitizePackKgByStore,
  sanitizePackSize,
  sanitizeQuickGroceryItems,
  sanitizeShoppingListIds,
  shouldDefaultCatalogQuantoToPieceCount,
  SpesaCloudEvent,
  SpesaUserPrefsRecord,
  writeLocalSpesaVariantDisplayPref,
} from '../utils/carGroceryStore';
import { compressGroceryPhotoToDataUrl } from '../utils/groceryPhoto';
import {
  areGroceryNamesEquivalent,
  findExactCatalogProductOptionMatch,
  formatGroceryProductName,
  inferGroceryCategory,
  inferNonFoodDefaults,
  isExplicitNonFoodName,
  runSmartGrocerySearch,
  SmartSearchMatchMeta,
  SmartSuggestionItem,
} from '../utils/grocerySmartSearch';
import {
  getAppSettings,
  getLocalSettingsSyncMeta,
  subscribeAppSettings,
  updateAppSettings,
} from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import {
  acquireOverlayScrollLock,
  attachOverlayTouchScrollContainment,
  attachOverlayVisualViewportSync,
  scheduleKeyboardScrollIntoView,
  scheduleResetLockedMobileViewportScroll,
  scrollElementIntoVisualViewport,
} from '../utils/mobileKeyboardScroll';
import {
  EnableSpesaPushResult,
  formatSpesaEventSummary,
  getOrCreateSpesaDeviceId,
  inspectSpesaPushEnvironment,
  mergeSpesaCloudEvents,
  readLastSeenSpesaEventId,
  requestNotificationPermissionCompat,
  showLocalSpesaNotification,
  SpesaPushEnvironmentInfo,
  SpesaPushSubscriptionRecord,
  writeLastSeenSpesaEventId,
} from '../utils/spesaPush';
import {
  compareSortValues,
  SortableTh,
  SortState,
  toggleSort,
} from './SortableHeader';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import {
  CartFlightSourceRect,
  getElementRectSnapshot,
  useCartFlight,
} from './CartFlightOverlay';
import { GroceryMeatFishSection } from './GroceryMeatFishSection';
import { GroceryMobileView } from './GroceryMobileView';
import {
  GroceryPhotoLightbox,
  GroceryPhotoPreviewTarget,
} from './GroceryPhotoLightbox';
import { GroceryProductArt } from './GroceryProductArt';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import {
  buildCustomStoreToneMap,
  CustomStoreLogo,
  getCustomStoreTone,
  SupermarketLogo,
} from './SupermarketLogo';
import { SwipeableSheet } from './SwipeableSheet';

export type GroceryWeighTarget =
  | { kind: 'catalog'; item: GroceryProduct; variantToken?: string }
  | { kind: 'quick'; quickItem: QuickGroceryItem }
  | { kind: 'cart'; cartItem: CartGroceryItem; catalogProduct?: GroceryProduct };

export interface RecentRemovedGroceryEntry {
  entryId: string;
  kind: 'catalog' | 'quick';
  productId?: string;
  variantId?: string;
  variantLabel?: string;
  quickItem?: QuickGroceryItem;
  quantity?: number;
  pieceCount?: number;
  weighedPrice?: number;
  name: string;
  category: string;
  removedAt: number;
}

export type GroceryPriceFilterMode =
  | 'all'
  | 'no_prices'
  | 'missing_any'
  | 'missing_kg'
  | 'non_food';

export interface GroceryUndoBanner {
  actionId: string;
  label: string;
  entries: RecentRemovedGroceryEntry[];
  cartItems?: CartGroceryItem[];
  expiresAt: number;
}

export const UndoCountdownSeconds: React.FC<{
  expiresAt: number;
  className?: string;
}> = ({ expiresAt, className = '' }) => {
  const getSeconds = () =>
    Math.max(1, Math.ceil(Math.max(0, expiresAt - Date.now()) / 1000));
  const [secondsLeft, setSecondsLeft] = useState<number>(getSeconds);

  useEffect(() => {
    setSecondsLeft(getSeconds());
    const timer = window.setInterval(() => {
      setSecondsLeft(getSeconds());
    }, 150);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expiresAt]);

  return <span className={className}>{secondsLeft}s</span>;
};

export interface GroceryRemoteAlert {
  id: string;
  text: string;
  at: number;
}

interface GroceryViewProps {
  products: GroceryProduct[];
  catalogLoaded?: boolean;
  serverSynced?: boolean;
  cloudShoppingListState?: GroceryShoppingListCloudState | null;
  readOnly?: boolean;
  isHouseOwner?: boolean;
  userEmail?: string | null;
  spesaDeviceId?: string;
  spesaActorName?: string;
  onChangeActorName?: (name: string) => void;
  pushSubscriptions?: SpesaPushSubscriptionRecord[];
  partnerEmails?: string[];
  onEnablePush?: (
    preRequestedPermission?: NotificationPermission | 'unsupported'
  ) => Promise<EnableSpesaPushResult>;
  onSendTestPush?: () => Promise<{ ok: boolean; sentCount: number; message: string }>;
  onSavePartnerEmails?: (emails: string[]) => Promise<void>;
  onSignIn?: () => void;
  onAddProduct: (product: Omit<GroceryProduct, 'id'>) => Promise<string | void>;
  onUpdateProduct: (id: string, product: Omit<GroceryProduct, 'id'>) => Promise<void>;
  onDeleteProduct: (id: string) => Promise<void>;
  onSyncShoppingList?: (
    state: GroceryShoppingListCloudState,
    baseState?: GroceryShoppingListCloudState | null
  ) => Promise<GroceryShoppingListCloudState | void>;
  onShoppingListActivity?: () => void;
  mealVoucherValueEur?: number;
  mealVoucherSourceLabel?: string | null;
  userSpesaPrefs?: SpesaUserPrefsRecord | null;
  onSaveUserSpesaPrefs?: (
    mode: GroceryVariantDisplayMode,
    updatedAt: number
  ) => Promise<void> | void;
  meatFishState?: GroceryMeatFishState | null;
  onSyncMeatFish?: (state: GroceryMeatFishState) => Promise<void>;
}

const GROCERY_LOCAL_LIST_STORAGE_KEY = 'myhome_grocery_list_v1';
const GROCERY_RECENT_REMOVED_KEY = 'myhome_grocery_recent_removed_v1';
const MAX_RECENT_REMOVED = 15;
const UNDO_BANNER_DURATION_MS = 7000;
const SUPERMARKET_ORDER: SupermarketId[] = ['ins', 'conad', 'md'];
const BASE_CUSTOM_STORE_SUGGESTIONS = ['Action', 'IKEA', 'Mela Rossa'] as const;

function sortSupermarketIds(ids: SupermarketId[]): SupermarketId[] {
  const unique = new Set(ids);
  return SUPERMARKET_ORDER.filter((sid) => unique.has(sid));
}

function sortCustomStoreRows<T extends { place: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) =>
    a.place.localeCompare(b.place, 'it', { sensitivity: 'base' })
  );
}

interface ModalCustomStoreRow {
  place: string;
  measurePrice: string;
  piecePrice: string;
  packGrams: string;
  packOrigin: 'none' | 'manual' | 'auto';
  autoMeasure: boolean;
  autoPiece: boolean;
}

interface LocalShoppingListStorage extends GroceryShoppingListCloudState {
  seededFromLegacy?: boolean;
}

function readLocalShoppingList(): LocalShoppingListStorage {
  if (typeof window === 'undefined') {
    return {
      ids: [],
      quickItems: [],
      variantSelections: {},
      variantQuantities: {},
      quantities: {},
      pieceCounts: {},
      weighedPrices: {},
      cartItems: [],
      updatedAt: 0,
      seededFromLegacy: false,
      purchaseCounts: {},
      lastBoughtAt: {},
      lastTouchedAt: {},
    };
  }
  try {
    const raw = window.localStorage.getItem(GROCERY_LOCAL_LIST_STORAGE_KEY);
    if (!raw) {
      return {
        ids: [],
        quickItems: [],
        variantSelections: {},
        variantQuantities: {},
        quantities: {},
        pieceCounts: {},
        weighedPrices: {},
        cartItems: [],
        updatedAt: 0,
        seededFromLegacy: false,
        purchaseCounts: {},
        lastBoughtAt: {},
        lastTouchedAt: {},
      };
    }
    const parsed = JSON.parse(raw) as Partial<LocalShoppingListStorage>;
    return {
      ids: sanitizeShoppingListIds(parsed?.ids),
      quickItems: sanitizeQuickGroceryItems(parsed?.quickItems),
      variantSelections: sanitizeGroceryVariantSelections(parsed?.variantSelections),
      variantQuantities: sanitizeGroceryQuantities(parsed?.variantQuantities),
      quantities: sanitizeGroceryQuantities(parsed?.quantities),
      pieceCounts: sanitizeGroceryPieceCounts(parsed?.pieceCounts),
      weighedPrices: sanitizeGroceryWeighedPrices(parsed?.weighedPrices),
      cartItems: sanitizeCartGroceryItems(parsed?.cartItems),
      updatedAt:
        typeof parsed?.updatedAt === 'number' && Number.isFinite(parsed.updatedAt)
          ? Math.round(parsed.updatedAt)
          : 0,
      seededFromLegacy: Boolean(parsed?.seededFromLegacy),
      purchaseCounts: sanitizeGroceryStatMap(parsed?.purchaseCounts),
      lastBoughtAt: sanitizeGroceryStatMap(parsed?.lastBoughtAt),
      lastTouchedAt: sanitizeGroceryStatMap(parsed?.lastTouchedAt),
    };
  } catch {
    return {
      ids: [],
      quickItems: [],
      variantSelections: {},
      variantQuantities: {},
      quantities: {},
      pieceCounts: {},
      weighedPrices: {},
      cartItems: [],
      updatedAt: 0,
      seededFromLegacy: false,
      purchaseCounts: {},
      lastBoughtAt: {},
      lastTouchedAt: {},
    };
  }
}

function writeLocalShoppingList(state: LocalShoppingListStorage) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(GROCERY_LOCAL_LIST_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function readRecentRemovedEntries(): RecentRemovedGroceryEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GROCERY_RECENT_REMOVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cutoff = Date.now() - 48 * 60 * 60 * 1000;
    const out: RecentRemovedGroceryEntry[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<RecentRemovedGroceryEntry>;
      if (
        typeof obj.entryId !== 'string' ||
        typeof obj.name !== 'string' ||
        !obj.name.trim() ||
        (obj.kind !== 'catalog' && obj.kind !== 'quick')
      ) {
        continue;
      }
      const removedAt =
        typeof obj.removedAt === 'number' && Number.isFinite(obj.removedAt)
          ? obj.removedAt
          : Date.now();
      if (removedAt < cutoff) continue;
      out.push({
        entryId: obj.entryId,
        kind: obj.kind,
        productId: typeof obj.productId === 'string' ? obj.productId : undefined,
        ...(typeof obj.variantId === 'string' && obj.variantId.trim()
          ? { variantId: obj.variantId.trim().slice(0, 68) }
          : {}),
        ...(typeof obj.variantLabel === 'string' && obj.variantLabel.trim()
          ? { variantLabel: obj.variantLabel.trim().slice(0, 80) }
          : {}),
        quickItem:
          obj.kind === 'quick' && obj.quickItem && typeof obj.quickItem.name === 'string'
            ? obj.quickItem
            : undefined,
        ...(typeof obj.quantity === 'number' && Number.isFinite(obj.quantity) && obj.quantity > 0
          ? { quantity: Math.round(obj.quantity * 1000) / 1000 }
          : {}),
        ...(typeof obj.pieceCount === 'number' &&
        Number.isFinite(obj.pieceCount) &&
        Math.round(obj.pieceCount) >= 1 &&
        Math.round(obj.pieceCount) <= 99
          ? { pieceCount: Math.round(obj.pieceCount) }
          : {}),
        ...(typeof obj.weighedPrice === 'number' &&
        Number.isFinite(obj.weighedPrice) &&
        obj.weighedPrice > 0 &&
        obj.weighedPrice <= 999.99
          ? { weighedPrice: Math.round(obj.weighedPrice * 100) / 100 }
          : {}),
        name: obj.name.trim().slice(0, 80),
        category: normalizeGroceryCategory(
          typeof obj.category === 'string' ? obj.category : undefined
        ),
        removedAt,
      });
    }
    return out.slice(0, MAX_RECENT_REMOVED);
  } catch {
    return [];
  }
}

function writeRecentRemovedEntries(entries: RecentRemovedGroceryEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      GROCERY_RECENT_REMOVED_KEY,
      JSON.stringify(entries.slice(0, MAX_RECENT_REMOVED))
    );
  } catch {
    // ignore
  }
}

function normalizeQuickNameKey(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function formatWeightInputFromKg(kg: number, isLiquid = false): string {
  if (!Number.isFinite(kg) || kg <= 0) return '';
  const subUnits = Math.round(kg * 1000);
  if (subUnits <= 0) return '';
  if (subUnits < 1000) return `${subUnits}${isLiquid ? 'ml' : 'g'}`;
  const roundedBase = Math.round((subUnits / 1000) * 100) / 100;
  return `${roundedBase}${isLiquid ? 'L' : 'kg'}`;
}

function buildComparableShoppingListSignature(
  ids: string[],
  quickItems: QuickGroceryItem[],
  existingIds?: Set<string>,
  quantities?: Record<string, number>,
  weighedPrices?: Record<string, number>,
  cartItems?: CartGroceryItem[],
  pieceCounts?: Record<string, number>,
  variantSelections?: Record<string, string[]>,
  variantQuantities?: Record<string, number>
): string {
  const filteredIds =
    existingIds && existingIds.size > 0
      ? ids.filter((id) => existingIds.has(id))
      : ids;
  const cleanIdsList = sanitizeShoppingListIds(filteredIds);
  const cleanIds = cleanIdsList.slice().sort().join('|');
  const cleanQuickList = sanitizeQuickGroceryItems(quickItems);
  const cleanQuick = cleanQuickList
    .map((q) => `${q.id}:${q.name}:${q.category}:${q.unit || ''}`)
    .sort()
    .join('|');
  const activeSet = new Set<string>([...cleanIdsList, ...cleanQuickList.map((q) => q.id)]);
  const cleanVariantSelectionsMap = sanitizeGroceryVariantSelections(variantSelections);
  const activeVariantKeys = new Set<string>();
  const cleanVarSel = Object.entries(cleanVariantSelectionsMap)
    .filter(([pid]) => activeSet.has(pid))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([pid, vids]) => {
      for (const vid of vids) {
        activeVariantKeys.add(buildVariantSelectionKey(pid, vid));
      }
      return `${pid}=[${vids.slice().sort().join(',')}]`;
    })
    .join('|');
  const cleanVarQuantities = Object.entries(sanitizeGroceryQuantities(variantQuantities))
    .filter(([k]) => activeVariantKeys.has(k))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, qty]) => `${k}=${qty}`)
    .join('|');
  const cleanQuantities = Object.entries(sanitizeGroceryQuantities(quantities))
    .filter(([id]) => activeSet.has(id))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, qty]) => `${id}=${qty}`)
    .join('|');
  const cleanPieceCounts = Object.entries(sanitizeGroceryPieceCounts(pieceCounts))
    .filter(([id]) => activeSet.has(id))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, cnt]) => `${id}=${cnt}`)
    .join('|');
  const cleanWeighed = Object.entries(sanitizeGroceryWeighedPrices(weighedPrices))
    .filter(([id]) => activeSet.has(id))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, price]) => `${id}=${price.toFixed(2)}`)
    .join('|');
  const cleanCart = sanitizeCartGroceryItems(cartItems)
    .map(
      (c) =>
        `${c.id}:${c.quantity}:${c.pieceCount ?? ''}:${
          c.weighedPrice !== undefined ? c.weighedPrice.toFixed(2) : ''
        }:${c.tempUnitPrice !== undefined ? c.tempUnitPrice.toFixed(2) : ''}`
    )
    .sort()
    .join('|');
  return `${cleanIds}::${cleanQuick}::${cleanVarSel}::${cleanVarQuantities}::${cleanQuantities}::${cleanPieceCounts}::${cleanWeighed}::${cleanCart}`;
}

const SUPERMARKET_META: Record<
  SupermarketId,
  {
    label: string;
    colorClass: string;
    badgeClass: string;
    cardBorderActiveClass: string;
    cardTintActiveClass: string;
    bannerAccentClass: string;
  }
> = {
  ins: {
    label: "IN'S",
    colorClass: 'text-amber-700 dark:text-amber-300',
    badgeClass:
      'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/35',
    cardBorderActiveClass:
      'border-amber-500 dark:border-amber-400 ring-2 ring-amber-500/25 dark:ring-amber-400/25',
    cardTintActiveClass:
      'bg-gradient-to-b from-amber-50/95 to-amber-100/60 dark:from-amber-900/40 dark:to-amber-950/55',
    bannerAccentClass:
      'border-amber-300 dark:border-amber-500/45 bg-amber-50/60 dark:bg-amber-950/20',
  },
  md: {
    label: 'MD',
    colorClass: 'text-sky-700 dark:text-sky-300',
    badgeClass:
      'bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200 dark:border-sky-500/35',
    cardBorderActiveClass:
      'border-sky-500 dark:border-sky-400 ring-2 ring-sky-500/25 dark:ring-sky-400/25',
    cardTintActiveClass:
      'bg-gradient-to-b from-sky-50/95 to-sky-100/60 dark:from-sky-900/40 dark:to-sky-950/55',
    bannerAccentClass:
      'border-sky-300 dark:border-sky-500/45 bg-sky-50/60 dark:bg-sky-950/20',
  },
  conad: {
    label: 'CONAD',
    colorClass: 'text-orange-700 dark:text-orange-300',
    badgeClass:
      'bg-orange-50 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-500/35',
    cardBorderActiveClass:
      'border-orange-500 dark:border-orange-400 ring-2 ring-orange-500/25 dark:ring-orange-400/25',
    cardTintActiveClass:
      'bg-gradient-to-b from-orange-50/95 to-orange-100/60 dark:from-orange-900/40 dark:to-orange-950/55',
    bannerAccentClass:
      'border-orange-300 dark:border-orange-500/45 bg-orange-50/60 dark:bg-orange-950/20',
  },
};

function normalizeLeadingZeroPriceText(raw: string): string {
  const cleaned = raw.trim().replace(/[€\s]/g, '').replace(',', '.');
  return /^0\d+$/.test(cleaned) ? `0.${cleaned.slice(1)}` : cleaned;
}

function parseOptionalPrice(raw: string): number | null {
  const cleaned = normalizeLeadingZeroPriceText(raw);
  if (!cleaned) return null;
  const val = Number.parseFloat(cleaned);
  return Number.isFinite(val) && val >= 0 ? Math.round(val * 100) / 100 : null;
}

export interface BestSupermarketInfo {
  bestIds: SupermarketId[];
  minPrice: number | null;
  maxPrice: number | null;
  pricedCount: number;
  savingEur: number;
  savingVsNextEur: number;
  savingVsNextPct: number;
  nextBestStoreId: SupermarketId | null;
  nextBestLabel: string | null;
  nextBestPrice: number | null;
  isStrictWin: boolean;
  isTieWithAdvantage: boolean;
  isAllEqual: boolean;
  isSinglePrice: boolean;
  dealTier: number;
  bestOverallLabel: string | null;
  placeLabel: string | null;
  placePrice: number | null;
  placePrices: GroceryPlacePrice[];
  winningPlaceLabels: string[];
  placeWinsStrictly: boolean;
  placeTiesBest: boolean;
}

function getStorePrice(item: GroceryProduct, storeId: SupermarketId): number | null {
  switch (storeId) {
    case 'ins':
      return item.priceIns;
    case 'md':
      return item.priceMd;
    case 'conad':
      return item.priceConad;
  }
}

function arePlacePriceListsEqual(
  a?: GroceryPlacePrice[] | null,
  b?: GroceryPlacePrice[] | null
): boolean {
  const listA = a ?? [];
  const listB = b ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every(
    (entry, idx) => entry.place === listB[idx].place && entry.price === listB[idx].price
  );
}

function getBestSupermarkets(item: GroceryProduct): BestSupermarketInfo {
  type PriceCandidate =
    | { kind: 'super'; id: SupermarketId; label: string; price: number }
    | { kind: 'place'; label: string; price: number };

  const entries: PriceCandidate[] = [];
  if (item.priceIns !== null) entries.push({ kind: 'super', id: 'ins', label: "IN'S", price: item.priceIns });
  if (item.priceConad !== null) entries.push({ kind: 'super', id: 'conad', label: 'CONAD', price: item.priceConad });
  if (item.priceMd !== null) entries.push({ kind: 'super', id: 'md', label: 'MD', price: item.priceMd });

  const placePrices = getGroceryPlacePrices(item);
  const sortedPlacePricesByName = [...placePrices].sort((a, b) =>
    a.place.localeCompare(b.place, 'it', { sensitivity: 'base' })
  );
  for (const pp of sortedPlacePricesByName) {
    entries.push({ kind: 'place', label: pp.place, price: pp.price });
  }
  const cleanBuyPlace =
    item.buyPlace?.trim() && item.buyPlace.trim().toLowerCase() !== 'dove capita'
      ? item.buyPlace.trim()
      : null;
  const fallbackPlaceLabel = placePrices[0]?.place || cleanBuyPlace;
  const fallbackPlacePrice = placePrices[0]?.price ?? null;

  const pricedCount = entries.length;
  if (pricedCount === 0) {
    return {
      bestIds: [],
      minPrice: null,
      maxPrice: null,
      pricedCount: 0,
      savingEur: 0,
      savingVsNextEur: 0,
      savingVsNextPct: 0,
      nextBestStoreId: null,
      nextBestLabel: null,
      nextBestPrice: null,
      isStrictWin: false,
      isTieWithAdvantage: false,
      isAllEqual: false,
      isSinglePrice: false,
      dealTier: 0,
      bestOverallLabel: null,
      placeLabel: fallbackPlaceLabel,
      placePrice: fallbackPlacePrice,
      placePrices,
      winningPlaceLabels: [],
      placeWinsStrictly: false,
      placeTiesBest: false,
    };
  }

  const minPrice = Math.min(...entries.map((e) => e.price));
  const maxPrice = Math.max(...entries.map((e) => e.price));
  const winners = entries.filter((e) => e.price === minPrice);
  const bestIds = winners
    .filter((e): e is Extract<PriceCandidate, { kind: 'super' }> => e.kind === 'super')
    .map((e) => e.id);
  const winningPlaceLabels = winners
    .filter((e): e is Extract<PriceCandidate, { kind: 'place' }> => e.kind === 'place')
    .map((e) => e.label);
  const placeIsWinner = winningPlaceLabels.length > 0;
  const placeWinsStrictly = placeIsWinner && winners.length === 1;
  const placeTiesBest = placeIsWinner && winners.length > 1;
  const bestOverallLabel = winners.map((w) => w.label).join('/');

  const competitors = entries
    .filter((e) => e.price > minPrice)
    .sort((a, b) => a.price - b.price);
  const nextBest = competitors[0] ?? null;

  const savingEur = Math.max(0, Math.round((maxPrice - minPrice) * 100) / 100);
  const savingVsNextEur =
    nextBest !== null
      ? Math.max(0, Math.round((nextBest.price - minPrice) * 100) / 100)
      : 0;
  const savingVsNextPct =
    nextBest !== null && nextBest.price > 0
      ? Math.round((savingVsNextEur / nextBest.price) * 100)
      : 0;

  const isSinglePrice = pricedCount === 1;
  const isStrictWin = pricedCount >= 2 && winners.length === 1 && savingVsNextEur > 0;
  const isTieWithAdvantage =
    pricedCount >= 2 && winners.length > 1 && competitors.length > 0 && savingVsNextEur > 0;
  const isAllEqual = pricedCount >= 2 && competitors.length === 0;

  // Tier used for in-store ranking: verified sole cheapest > tie beating 3rd store > equal price > uncompared single price
  const dealTier = isStrictWin ? 3 : isTieWithAdvantage ? 2 : isAllEqual ? 1 : 0;

  return {
    bestIds,
    minPrice,
    maxPrice,
    pricedCount,
    savingEur,
    savingVsNextEur,
    savingVsNextPct,
    nextBestStoreId: nextBest?.kind === 'super' ? nextBest.id : null,
    nextBestLabel: nextBest ? nextBest.label : null,
    nextBestPrice: nextBest ? nextBest.price : null,
    isStrictWin,
    isTieWithAdvantage,
    isAllEqual,
    isSinglePrice,
    dealTier,
    bestOverallLabel,
    placeLabel: winningPlaceLabels[0] ?? fallbackPlaceLabel,
    placePrice: fallbackPlacePrice,
    placePrices,
    winningPlaceLabels,
    placeWinsStrictly,
    placeTiesBest,
  };
}

function formatPriceEur(val: number): string {
  return `${val.toFixed(2)}\u202F€`;
}

function formatDecimalInput(val: number): string {
  return (Math.round(val * 100) / 100).toFixed(2);
}

function arePackMapsEqual(
  a?: Partial<Record<SupermarketId, number>>,
  b?: Partial<Record<SupermarketId, number>>
): boolean {
  for (const sid of ['ins', 'md', 'conad'] as SupermarketId[]) {
    if ((a?.[sid] ?? null) !== (b?.[sid] ?? null)) return false;
  }
  return true;
}

export function GroceryView({
  products,
  catalogLoaded = false,
  serverSynced = false,
  cloudShoppingListState = null,
  readOnly = false,
  isHouseOwner = false,
  userEmail = null,
  spesaDeviceId,
  spesaActorName = 'Dispositivo',
  onChangeActorName,
  pushSubscriptions = [],
  partnerEmails = [],
  onEnablePush,
  onSendTestPush,
  onSavePartnerEmails,
  onSignIn,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onSyncShoppingList,
  onShoppingListActivity,
  mealVoucherValueEur,
  mealVoucherSourceLabel = null,
  userSpesaPrefs = null,
  onSaveUserSpesaPrefs,
  meatFishState = null,
  onSyncMeatFish,
}: GroceryViewProps) {
  const effectiveVoucherValueEur = useMemo(
    () =>
      typeof mealVoucherValueEur === 'number' &&
      Number.isFinite(mealVoucherValueEur) &&
      mealVoucherValueEur >= 1
        ? Math.round(mealVoucherValueEur * 100) / 100
        : MEAL_VOUCHER_VALUE_EUR,
    [mealVoucherValueEur]
  );
  const voucherUnitText = Number.isInteger(effectiveVoucherValueEur)
    ? String(effectiveVoucherValueEur)
    : effectiveVoucherValueEur.toFixed(2);
  const fallbackDeviceId = useMemo(() => getOrCreateSpesaDeviceId(), []);
  const effectiveDeviceId = spesaDeviceId || fallbackDeviceId;
  const effectiveActorName = spesaActorName || 'Dispositivo';
  const pushSubscribedHere = pushSubscriptions.some((s) => s.deviceId === effectiveDeviceId);
  const pushSubscribedHereRef = useRef(pushSubscribedHere);
  pushSubscribedHereRef.current = pushSubscribedHere;

  const [spesaSection, setSpesaSection] = useState<'supermarkets' | 'meat_fish'>('supermarkets');
  const [localMeatFishFallback, setLocalMeatFishFallback] =
    useState<GroceryMeatFishState | null>(null);
  const effectiveMeatFishState = useMemo(
    () => meatFishState ?? localMeatFishFallback ?? createDefaultGroceryMeatFishState(),
    [meatFishState, localMeatFishFallback]
  );
  const handleUpdateMeatFishState = (nextState: GroceryMeatFishState) => {
    if (readOnly) return;
    const stamped: GroceryMeatFishState = { ...nextState, updatedAt: Date.now() };
    setLocalMeatFishFallback(stamped);
    if (onSyncMeatFish) {
      void onSyncMeatFish(stamped);
    }
  };
  const meatFishToBuyBadgeCount = useMemo(
    () => effectiveMeatFishState.fishItems.length,
    [effectiveMeatFishState.fishItems]
  );
  const butcherCycleDue = useMemo(
    () => Boolean(computeButcherCycleStatus(effectiveMeatFishState)?.isDue),
    [effectiveMeatFishState]
  );

  const [localList, setLocalList] = useState<LocalShoppingListStorage>(() => {
    if (cloudShoppingListState) {
      return {
        ids: sanitizeShoppingListIds(cloudShoppingListState.ids),
        quickItems: sanitizeQuickGroceryItems(cloudShoppingListState.quickItems),
        variantSelections: sanitizeGroceryVariantSelections(
          cloudShoppingListState.variantSelections
        ),
        variantQuantities: sanitizeGroceryQuantities(
          cloudShoppingListState.variantQuantities
        ),
        quantities: sanitizeGroceryQuantities(cloudShoppingListState.quantities),
        pieceCounts: sanitizeGroceryPieceCounts(cloudShoppingListState.pieceCounts),
        weighedPrices: sanitizeGroceryWeighedPrices(cloudShoppingListState.weighedPrices),
        cartItems: sanitizeCartGroceryItems(cloudShoppingListState.cartItems),
        updatedAt: cloudShoppingListState.updatedAt || 0,
        seededFromLegacy: true,
        purchaseCounts: sanitizeGroceryStatMap(cloudShoppingListState.purchaseCounts),
        lastBoughtAt: sanitizeGroceryStatMap(cloudShoppingListState.lastBoughtAt),
        lastTouchedAt: sanitizeGroceryStatMap(cloudShoppingListState.lastTouchedAt),
      };
    }
    return readLocalShoppingList();
  });
  const [recentRemoved, setRecentRemoved] = useState<RecentRemovedGroceryEntry[]>(() =>
    readRecentRemovedEntries()
  );
  const [undoBanner, setUndoBanner] = useState<GroceryUndoBanner | null>(null);
  const [remoteAlert, setRemoteAlert] = useState<GroceryRemoteAlert | null>(null);
  const [remoteEventLog, setRemoteEventLog] = useState<SpesaCloudEvent[]>([]);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [actorDraft, setActorDraft] = useState(effectiveActorName);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState<{
    tone: 'ok' | 'warn' | 'info';
    text: string;
  } | null>(null);
  const [pushEnv, setPushEnv] = useState<SpesaPushEnvironmentInfo>(() =>
    inspectSpesaPushEnvironment()
  );
  const autoRetryPushOnGrantRef = useRef(false);
  const prevPushPermissionRef = useRef<NotificationPermission | 'unsupported'>(
    pushEnv.permission
  );
  const [partnerEmailInput, setPartnerEmailInput] = useState('');
  const [savingPartners, setSavingPartners] = useState(false);
  const [syncingCloud, setSyncingCloud] = useState(false);

  useEffect(() => {
    setActorDraft(effectiveActorName);
  }, [effectiveActorName]);

  useEffect(() => {
    if (!showSyncModal || typeof window === 'undefined') return;
    let active = true;
    let permStatus: PermissionStatus | null = null;

    const refreshEnv = () => {
      if (!active) return;
      setPushEnv(inspectSpesaPushEnvironment());
    };

    refreshEnv();
    const onVisibility = () => {
      if (!document.hidden) refreshEnv();
    };
    window.addEventListener('focus', refreshEnv);
    document.addEventListener('visibilitychange', onVisibility);

    if ('permissions' in navigator && typeof navigator.permissions.query === 'function') {
      navigator.permissions
        .query({ name: 'notifications' as PermissionName })
        .then((status) => {
          if (!active) return;
          permStatus = status;
          status.onchange = refreshEnv;
          refreshEnv();
        })
        .catch(() => {
          // ignore browsers where notifications permission query is unsupported
        });
    }

    return () => {
      active = false;
      window.removeEventListener('focus', refreshEnv);
      document.removeEventListener('visibilitychange', onVisibility);
      if (permStatus) {
        permStatus.onchange = null;
      }
    };
  }, [showSyncModal]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [onlyShoppingList, setOnlyShoppingList] = useState(false);
  const [excludeNonFoodInList, setExcludeNonFoodInList] = useState(
    () => getAppSettings().spesaExcludeNonFoodInList
  );
  const excludeNonFoodInListRef = useRef(excludeNonFoodInList);
  excludeNonFoodInListRef.current = excludeNonFoodInList;
  const [bestStoreFilter, setBestStoreFilter] = useState<'all' | SupermarketId>('all');
  const [priceFilter, setPriceFilter] = useState<GroceryPriceFilterMode>('all');
  const [formFocusTarget, setFormFocusTarget] = useState<'none' | 'notes' | 'price' | 'place'>('none');
  const [isEditingModalName, setIsEditingModalName] = useState(false);
  const [variantDisplayMode, setVariantDisplayMode] = useState<GroceryVariantDisplayMode>(
    () => getAppSettings().spesaVariantDisplayMode
  );
  const variantDisplayModeRef = useRef(variantDisplayMode);
  variantDisplayModeRef.current = variantDisplayMode;

  const [hideCartAndVouchers, setHideCartAndVouchers] = useState<boolean>(
    () => getAppSettings().spesaHideCartAndVouchers
  );
  const hideCartAndVouchersRef = useRef(hideCartAndVouchers);
  hideCartAndVouchersRef.current = hideCartAndVouchers;

  function handleChangeHideCartAndVouchers(next: boolean) {
    if (next === hideCartAndVouchersRef.current) return;
    setHideCartAndVouchers(next);
    updateAppSettings({ spesaHideCartAndVouchers: next });
  }

  useEffect(() => {
    const cleanEmail = normalizeSpesaUserEmail(userEmail);
    const localPref = readLocalSpesaVariantDisplayPref(cleanEmail || null);
    const cloudSyncUpdatedAt = getLocalSettingsSyncMeta().updatedAt;
    if (
      cleanEmail &&
      userSpesaPrefs &&
      normalizeSpesaUserEmail(userSpesaPrefs.email) === cleanEmail
    ) {
      if (
        userSpesaPrefs.updatedAt > cloudSyncUpdatedAt &&
        (!localPref.hasExplicitValue || userSpesaPrefs.updatedAt >= localPref.updatedAt)
      ) {
        setVariantDisplayMode(userSpesaPrefs.variantDisplayMode);
        writeLocalSpesaVariantDisplayPref(
          userSpesaPrefs.variantDisplayMode,
          cleanEmail,
          userSpesaPrefs.updatedAt
        );
        if (getAppSettings().spesaVariantDisplayMode !== userSpesaPrefs.variantDisplayMode) {
          updateAppSettings({ spesaVariantDisplayMode: userSpesaPrefs.variantDisplayMode });
        }
        return;
      }
    }
    const appMode = getAppSettings().spesaVariantDisplayMode;
    setVariantDisplayMode(appMode);
  }, [userEmail, userSpesaPrefs]);

  function handleChangeVariantDisplayMode(nextMode: GroceryVariantDisplayMode) {
    if (nextMode === variantDisplayMode) return;
    const now = Date.now();
    setVariantDisplayMode(nextMode);
    writeLocalSpesaVariantDisplayPref(nextMode, userEmail, now);
    updateAppSettings({ spesaVariantDisplayMode: nextMode });
    void onSaveUserSpesaPrefs?.(nextMode, now);
  }

  type SortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';
  const [sort, setSort] = useState<SortState<SortKey>>(() => {
    const appS = getAppSettings();
    return { key: appS.spesaSortKey, dir: appS.spesaSortDir };
  });
  const sortRef = useRef(sort);
  sortRef.current = sort;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.spesaVariantDisplayMode !== variantDisplayModeRef.current) {
        setVariantDisplayMode(nextSettings.spesaVariantDisplayMode);
      }
      if (nextSettings.spesaHideCartAndVouchers !== hideCartAndVouchersRef.current) {
        setHideCartAndVouchers(nextSettings.spesaHideCartAndVouchers);
      }
      if (nextSettings.spesaExcludeNonFoodInList !== excludeNonFoodInListRef.current) {
        setExcludeNonFoodInList(nextSettings.spesaExcludeNonFoodInList);
      }
      if (
        nextSettings.spesaSortKey !== sortRef.current.key ||
        nextSettings.spesaSortDir !== sortRef.current.dir
      ) {
        setSort({
          key: nextSettings.spesaSortKey,
          dir: nextSettings.spesaSortDir,
        });
      }
    });
  }, []);

  useEffect(() => {
    if (getAppSettings().spesaExcludeNonFoodInList !== excludeNonFoodInList) {
      updateAppSettings({ spesaExcludeNonFoodInList: excludeNonFoodInList });
    }
  }, [excludeNonFoodInList]);

  useEffect(() => {
    const appS = getAppSettings();
    if (appS.spesaSortKey !== sort.key || appS.spesaSortDir !== sort.dir) {
      updateAppSettings({
        spesaSortKey: sort.key,
        spesaSortDir: sort.dir,
      });
    }
  }, [sort]);

  function compareByGrocerySort(a: GroceryProduct, b: GroceryProduct): number {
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
        const catDiff = compareGroceryCategories(a.category, b.category, sort.dir);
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

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBaseline, setEditBaseline] = useState<{
    productId: string;
    catalogSignature: string;
    wasInShoppingList: boolean;
    origQty: number | null;
    origPieceCount: number | null;
    origWeighedPrice: number | null;
    origVariantListIds: string[];
    origVariantQuantities: Record<string, number>;
  } | null>(null);
  const [promotingQuickId, setPromotingQuickId] = useState<string | null>(null);
  const [promotingCartId, setPromotingCartId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{
    product: GroceryProduct;
    separateVariantId?: string;
    displayName: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Dispensa');
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(false);
  const [categoryAutoDetected, setCategoryAutoDetected] = useState(false);
  const [unit, setUnit] = useState('1 kg');
  const [packGramsByStore, setPackGramsByStore] = useState<Record<SupermarketId, string>>({
    ins: '',
    md: '',
    conad: '',
  });
  const [packOriginByStore, setPackOriginByStore] = useState<
    Record<SupermarketId, 'none' | 'manual' | 'auto'>
  >({
    ins: 'none',
    md: 'none',
    conad: 'none',
  });
  const [measurePrices, setMeasurePrices] = useState<Record<SupermarketId, string>>({
    ins: '',
    md: '',
    conad: '',
  });
  const [piecePrices, setPiecePrices] = useState<Record<SupermarketId, string>>({
    ins: '',
    md: '',
    conad: '',
  });
  const [autoMeasureStores, setAutoMeasureStores] = useState<Record<SupermarketId, boolean>>({
    ins: false,
    md: false,
    conad: false,
  });
  const [autoPieceStores, setAutoPieceStores] = useState<Record<SupermarketId, boolean>>({
    ins: false,
    md: false,
    conad: false,
  });
  const isModalPieceMode = isPieceUnit(unit);
  const activeModalPrices = isModalPieceMode ? piecePrices : measurePrices;
  const priceIns = activeModalPrices.ins;
  const priceMd = activeModalPrices.md;
  const priceConad = activeModalPrices.conad;
  const [inShoppingList, setInShoppingList] = useState(true);
  const [listQtyInput, setListQtyInput] = useState('1');
  const [listLooseWeightInput, setListLooseWeightInput] = useState('');
  const [looseStepperDraft, setLooseStepperDraft] = useState<string | null>(null);
  const [listLoosePiecesInput, setListLoosePiecesInput] = useState('');
  const [listLoosePriceInput, setListLoosePriceInput] = useState('');
  const [nonFood, setNonFood] = useState(false);
  const [nonFoodManuallyPicked, setNonFoodManuallyPicked] = useState(false);
  const [loose, setLoose] = useState(false);
  const [looseManuallyPicked, setLooseManuallyPicked] = useState(false);
  const [customStoreRows, setCustomStoreRows] = useState<ModalCustomStoreRow[]>([]);
  const [visibleNonFoodSupermarkets, setVisibleNonFoodSupermarkets] = useState<SupermarketId[]>([]);
  const [addingStoreOpen, setAddingStoreOpen] = useState(false);
  const [newStoreName, setNewStoreName] = useState('');
  const [formVariants, setFormVariants] = useState<GroceryProductVariant[]>([]);
  const [activeFormVariantId, setActiveFormVariantId] = useState<string | null>(null);
  const [formVariantListIds, setFormVariantListIds] = useState<string[]>([]);
  const [formVariantQtyInputs, setFormVariantQtyInputs] = useState<Record<string, string>>({});
  const [addingFlavorOpen, setAddingFlavorOpen] = useState(false);
  const [newFlavorDraft, setNewFlavorDraft] = useState('');
  const newFlavorInputRef = useRef<HTMLInputElement | null>(null);
  const [renamingFlavorId, setRenamingFlavorId] = useState<string | null>(null);
  const [renamingFlavorDraft, setRenamingFlavorDraft] = useState('');
  const renameFlavorInputRef = useRef<HTMLInputElement | null>(null);
  const [activeCatalogVariants, setActiveCatalogVariants] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState('');
  const [packSize, setPackSize] = useState('');
  const [groupName, setGroupName] = useState('');
  const [brand, setBrand] = useState('');
  const [pendingBrandSwitch, setPendingBrandSwitch] = useState<GroceryProduct | null>(null);
  const pendingSwitchAfterSaveRef = useRef<GroceryProduct | null>(null);
  const [addingBrandOpen, setAddingBrandOpen] = useState(false);
  const [newBrandDraft, setNewBrandDraft] = useState('');
  const newBrandInputRef = useRef<HTMLInputElement | null>(null);
  const [renamingBrandOpen, setRenamingBrandOpen] = useState(false);
  const [renamingBrandDraft, setRenamingBrandDraft] = useState('');
  const renameBrandInputRef = useRef<HTMLInputElement | null>(null);
  const [creatingBrandSaving, setCreatingBrandSaving] = useState(false);
  const [brandAddNotice, setBrandAddNotice] = useState<string | null>(null);
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoPreviewTarget, setPhotoPreviewTarget] =
    useState<GroceryPhotoPreviewTarget | null>(null);
  const [copiedList, setCopiedList] = useState(false);
  const [weighTarget, setWeighTarget] = useState<GroceryWeighTarget | null>(null);
  const [weighPriceInput, setWeighPriceInput] = useState('');
  const [weighQtyInput, setWeighQtyInput] = useState('');
  const [weighCountInput, setWeighCountInput] = useState('');
  const [weighLastEdited, setWeighLastEdited] = useState<'price' | 'qty'>('price');
  const [weighSaveToArticle, setWeighSaveToArticle] = useState(true);
  const [weighSaving, setWeighSaving] = useState(false);
  const [desktopCartExpanded, setDesktopCartExpanded] = useState(false);
  const [desktopVoucherDetailsOpen, setDesktopVoucherDetailsOpen] = useState(false);
  const [confirmDesktopClearCart, setConfirmDesktopClearCart] = useState(false);
  const [desktopHoldingCartId, setDesktopHoldingCartId] = useState<string | null>(null);
  const desktopVoucherCardRef = useRef<HTMLDivElement | null>(null);
  const desktopCartHeaderBtnRef = useRef<HTMLButtonElement | null>(null);
  const desktopQuickToBuyRef = useRef<HTMLElement | null>(null);
  const desktopCatalogTableRef = useRef<HTMLDivElement | null>(null);
  const desktopInListHeaderRef = useRef<HTMLTableRowElement | null>(null);
  const desktopCatalogDividerRef = useRef<HTMLTableRowElement | null>(null);
  const [desktopCartPulseKind, setDesktopCartPulseKind] = useState<'catch' | 'release' | null>(null);
  const desktopCartLandingPulseTimerRef = useRef<number | null>(null);
  const { launchCartFlight: launchDesktopCartFlight, flightPortal: desktopFlightPortal } =
    useCartFlight();
  const triggerDesktopCartPulse = (kind: 'catch' | 'release') => {
    if (desktopCartLandingPulseTimerRef.current !== null) {
      window.clearTimeout(desktopCartLandingPulseTimerRef.current);
    }
    setDesktopCartPulseKind(null);
    window.requestAnimationFrame(() => {
      setDesktopCartPulseKind(kind);
      desktopCartLandingPulseTimerRef.current = window.setTimeout(() => {
        setDesktopCartPulseKind(null);
        desktopCartLandingPulseTimerRef.current = null;
      }, 480);
    });
  };
  const triggerDesktopCartLandingPulse = () => triggerDesktopCartPulse('catch');
  const triggerDesktopCartReleasePulse = () => triggerDesktopCartPulse('release');
  const getDesktopCartDestRect = (): DOMRect | null => {
    const btn = desktopCartHeaderBtnRef.current;
    if (btn) return btn.getBoundingClientRect();
    const card = desktopVoucherCardRef.current;
    if (card) {
      const r = card.getBoundingClientRect();
      return new DOMRect(r.left, Math.max(48, r.bottom - 38), r.width, 36);
    }
    return null;
  };
  const getDesktopToBuyDestRect = (productId?: string, itemName?: string): DOMRect | null => {
    if (typeof document !== 'undefined') {
      if (productId) {
        const row = document.querySelector(
          `[data-desktop-tobuy-row="${CSS.escape(productId)}"]`
        );
        if (row) {
          const r = row.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
      const normName = itemName ? normalizeQuickNameKey(itemName) : '';
      if (normName) {
        const nameMatch = document.querySelector(
          `[data-desktop-tobuy-name="${CSS.escape(`name-${normName}`)}"]`
        );
        if (nameMatch) {
          const r = nameMatch.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
    }
    const inListHeader = desktopInListHeaderRef.current;
    if (inListHeader) {
      const r = inListHeader.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return new DOMRect(r.left, r.bottom + 8, r.width, 48);
      }
    }
    const quickSec = desktopQuickToBuyRef.current;
    if (quickSec) {
      const r = quickSec.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return r;
    }
    const tableEl = desktopCatalogTableRef.current;
    if (tableEl) {
      const r = tableEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return new DOMRect(r.left, r.top + 36, r.width, 52);
      }
    }
    const voucherCard = desktopVoucherCardRef.current;
    if (voucherCard) {
      const r = voucherCard.getBoundingClientRect();
      return new DOMRect(r.left, r.bottom + 24, r.width, 84);
    }
    return null;
  };
  const getDesktopCatalogDestRect = (productId?: string, itemName?: string): DOMRect | null => {
    if (typeof document !== 'undefined') {
      if (productId) {
        const row = document.querySelector(
          `[data-desktop-catalog-row="${CSS.escape(productId)}"]`
        );
        if (row) {
          const r = row.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
      const normName = itemName ? normalizeQuickNameKey(itemName) : '';
      if (normName) {
        const nameMatch = document.querySelector(
          `[data-desktop-catalog-name="${CSS.escape(`name-${normName}`)}"]`
        );
        if (nameMatch) {
          const r = nameMatch.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return r;
        }
      }
    }
    const divider = desktopCatalogDividerRef.current;
    if (divider) {
      const r = divider.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return new DOMRect(r.left, r.bottom + 8, r.width, 48);
      }
    }
    const tableEl = desktopCatalogTableRef.current;
    if (tableEl) {
      const r = tableEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return new DOMRect(r.left, Math.min(window.innerHeight - 96, r.bottom - 56), r.width, 48);
      }
    }
    return null;
  };
  const triggerDesktopCartFlight = (opts: {
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    sourceRect: CartFlightSourceRect | null;
  }) => {
    if (!opts.sourceRect || hideCartAndVouchersRef.current) return;
    launchDesktopCartFlight({
      mode: 'add',
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: opts.sourceRect,
      getDestRect: getDesktopCartDestRect,
      onLand: triggerDesktopCartLandingPulse,
    });
  };
  const triggerDesktopToListFlight = (opts: {
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    productId?: string;
    sourceRect: CartFlightSourceRect | null;
  }) => {
    if (!opts.sourceRect) return;
    launchDesktopCartFlight({
      mode: 'toList',
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: opts.sourceRect,
      getDestRect: () => getDesktopToBuyDestRect(opts.productId, opts.name),
    });
  };
  const triggerDesktopToCatalogFlight = (opts: {
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    productId?: string;
    sourceRect: CartFlightSourceRect | null;
  }) => {
    if (!opts.sourceRect) return;
    launchDesktopCartFlight({
      mode: 'toCatalog',
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: opts.sourceRect,
      getDestRect: () => getDesktopCatalogDestRect(opts.productId, opts.name),
    });
  };
  const triggerDesktopCartExitFlight = (opts: {
    mode: 'return' | 'remove';
    name: string;
    category: string;
    notes?: string;
    photoDataUrl?: string;
    tempDashed?: boolean;
    productId?: string;
    sourceRect: CartFlightSourceRect | null;
    delayMs?: number;
  }) => {
    const fallbackRect = opts.sourceRect ?? getElementRectSnapshot(desktopCartHeaderBtnRef.current);
    if (!fallbackRect) return;
    triggerDesktopCartReleasePulse();
    launchDesktopCartFlight({
      mode: opts.mode,
      name: opts.name,
      category: opts.category,
      notes: opts.notes,
      photoDataUrl: opts.photoDataUrl,
      tempDashed: opts.tempDashed,
      sourceRect: fallbackRect,
      delayMs: opts.delayMs,
      getDestRect: () => getDesktopToBuyDestRect(opts.productId, opts.name),
    });
  };
  const desktopCartLongPressTimerRef = useRef<number | null>(null);
  const desktopCartHoldVisualTimerRef = useRef<number | null>(null);
  const desktopCartLongPressStartRef = useRef<{ x: number; y: number } | null>(null);

  function clearDesktopCartLongPress() {
    if (desktopCartLongPressTimerRef.current !== null) {
      window.clearTimeout(desktopCartLongPressTimerRef.current);
      desktopCartLongPressTimerRef.current = null;
    }
    if (desktopCartHoldVisualTimerRef.current !== null) {
      window.clearTimeout(desktopCartHoldVisualTimerRef.current);
      desktopCartHoldVisualTimerRef.current = null;
    }
    desktopCartLongPressStartRef.current = null;
    setDesktopHoldingCartId(null);
  }

  function makeDesktopCartLongPressHandlers(cartId: string, onLongPressAction: () => void) {
    if (readOnly) return {};
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if ((e.target as HTMLElement).closest('button[data-no-longpress="true"], [data-no-longpress="true"]')) {
          return;
        }
        clearDesktopCartLongPress();
        desktopCartLongPressStartRef.current = { x: e.clientX, y: e.clientY };

        desktopCartHoldVisualTimerRef.current = window.setTimeout(() => {
          desktopCartHoldVisualTimerRef.current = null;
          setDesktopHoldingCartId(cartId);
        }, 120);

        desktopCartLongPressTimerRef.current = window.setTimeout(() => {
          desktopCartLongPressTimerRef.current = null;
          desktopCartHoldVisualTimerRef.current = null;
          desktopCartLongPressStartRef.current = null;
          setDesktopHoldingCartId(null);
          triggerHaptic('longPress');
          onLongPressAction();
        }, 420);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (!desktopCartLongPressStartRef.current || desktopCartLongPressTimerRef.current === null) return;
        const dx = e.clientX - desktopCartLongPressStartRef.current.x;
        const dy = e.clientY - desktopCartLongPressStartRef.current.y;
        if (dx * dx + dy * dy > 196) {
          clearDesktopCartLongPress();
        }
      },
      onPointerUp: () => {
        clearDesktopCartLongPress();
      },
      onPointerCancel: () => {
        clearDesktopCartLongPress();
      },
      onContextMenu: (e: React.MouseEvent) => {
        e.preventDefault();
      },
    };
  }

  useEffect(() => {
    return () => {
      if (desktopCartLongPressTimerRef.current !== null) {
        window.clearTimeout(desktopCartLongPressTimerRef.current);
      }
      if (desktopCartHoldVisualTimerRef.current !== null) {
        window.clearTimeout(desktopCartHoldVisualTimerRef.current);
      }
      if (desktopCartLandingPulseTimerRef.current !== null) {
        window.clearTimeout(desktopCartLandingPulseTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!confirmDesktopClearCart) return;
    const timer = window.setTimeout(() => setConfirmDesktopClearCart(false), 3500);
    return () => window.clearTimeout(timer);
  }, [confirmDesktopClearCart]);
  useEffect(() => {
    if (!desktopCartExpanded) setConfirmDesktopClearCart(false);
  }, [desktopCartExpanded]);

  const [quickAddText, setQuickAddText] = useState('');
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const quickAddInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const notesInputRef = useRef<HTMLTextAreaElement | null>(null);
  const newStoreInputRef = useRef<HTMLInputElement | null>(null);
  const customStoreInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const pendingCustomStoreFocusRef = useRef<string | null>(null);
  const pendingSupermarketFocusRef = useRef<SupermarketId | null>(null);
  const formOpenedAtRef = useRef<number>(0);
  const sawPointerDownInFormRef = useRef<boolean>(false);
  const priceInsInputRef = useRef<HTMLInputElement | null>(null);
  const priceMdInputRef = useRef<HTMLInputElement | null>(null);
  const priceConadInputRef = useRef<HTMLInputElement | null>(null);
  const weighQtyInputRef = useRef<HTMLInputElement | null>(null);
  const weighCountInputRef = useRef<HTMLInputElement | null>(null);
  const weighPriceInputRef = useRef<HTMLInputElement | null>(null);
  const quickFeedbackTimerRef = useRef<number | null>(null);
  const pendingAutoSyncTimerRef = useRef<number | null>(null);
  const lastUserEditAtRef = useRef<number>(0);
  const lastAdoptedCloudUpdatedAtRef = useRef<number>(0);
  const localListRef = useRef<LocalShoppingListStorage>(localList);
  localListRef.current = localList;
  const cloudShoppingListStateRef = useRef<GroceryShoppingListCloudState | null>(
    cloudShoppingListState
  );
  cloudShoppingListStateRef.current = cloudShoppingListState;
  const onSyncShoppingListRef = useRef(onSyncShoppingList);
  onSyncShoppingListRef.current = onSyncShoppingList;
  const onShoppingListActivityRef = useRef(onShoppingListActivity);
  onShoppingListActivityRef.current = onShoppingListActivity;
  const syncBaseCloudStateRef = useRef<GroceryShoppingListCloudState | null>(
    cloudShoppingListState
  );
  const syncingCloudRef = useRef(false);
  const catalogLoadedRef = useRef(catalogLoaded);
  catalogLoadedRef.current = catalogLoaded;
  const serverSyncedRef = useRef(serverSynced);
  serverSyncedRef.current = serverSynced;
  const pendingStaleCloudPushRef = useRef(false);
  const existingProductIdSetRef = useRef<Set<string>>(new Set());
  const sessionAddedIdsRef = useRef<Set<string>>(new Set());
  const pendingBatchStartedAtRef = useRef<number | null>(null);
  const pendingBatchEventRef = useRef<{
    added: string[];
    removed: string[];
    cleared: boolean;
  } | null>(null);
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly;
  const lastProcessedRemoteEventIdRef = useRef<string | null>(readLastSeenSpesaEventId());
  const undoTimerRef = useRef<number | null>(null);
  const remoteAlertTimerRef = useRef<number | null>(null);
  const pendingLocalNotifyEventsRef = useRef<SpesaCloudEvent[]>([]);
  const pendingLocalNotifyTimerRef = useRef<number | null>(null);
  const pendingLocalNotifyLastSentAtRef = useRef<number>(0);

  const [formDragOffsetY, setFormDragOffsetY] = useState(0);
  const [formIsDragging, setFormIsDragging] = useState(false);
  const [formPlayEnterAnim, setFormPlayEnterAnim] = useState(false);
  const [formIsClosing, setFormIsClosing] = useState(false);
  const formCloseTimerRef = useRef<number | null>(null);
  const formReturnActionRef = useRef<((reason: 'dismiss' | 'save' | 'delete') => void) | null>(
    null
  );
  const lastOtherFormInputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const closeStorePressedFocusRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null);
  const formBackdropRef = useRef<HTMLDivElement | null>(null);
  const formSheetRef = useRef<HTMLFormElement | null>(null);
  const formBodyRef = useRef<HTMLDivElement | null>(null);
  const formTouchStartYRef = useRef<number | null>(null);
  const formTouchStartXRef = useRef<number | null>(null);
  const formTouchStartTimeRef = useRef<number>(0);
  const formDragAllowedRef = useRef(false);
  const formDragLockedRef = useRef(false);
  const formBackdropPressRef = useRef(false);

  function notifyQuick(message: string) {
    setQuickFeedback(message);
    if (quickFeedbackTimerRef.current !== null) {
      window.clearTimeout(quickFeedbackTimerRef.current);
    }
    quickFeedbackTimerRef.current = window.setTimeout(() => {
      setQuickFeedback(null);
    }, 2600);
  }

  function recordLocalEvent(action: SpesaCloudEvent['action'], itemNames: string[]) {
    const cleanNames = itemNames.map((n) => n.trim().slice(0, 40)).filter(Boolean);
    if (action === 'cleared') {
      pendingBatchEventRef.current = { added: [], removed: [], cleared: true };
      return;
    }
    const prev = pendingBatchEventRef.current ?? { added: [], removed: [], cleared: false };
    const addedSet = new Set(prev.added);
    const removedSet = new Set(prev.removed);

    if (action === 'added') {
      for (const name of cleanNames) {
        removedSet.delete(name);
        addedSet.add(name);
      }
      pendingBatchEventRef.current = {
        added: Array.from(addedSet),
        removed: Array.from(removedSet),
        cleared: false,
      };
    } else if (action === 'removed') {
      for (const name of cleanNames) {
        if (addedSet.has(name)) {
          addedSet.delete(name);
        } else {
          removedSet.add(name);
        }
      }
      pendingBatchEventRef.current = {
        added: Array.from(addedSet),
        removed: Array.from(removedSet),
        cleared: prev.cleared,
      };
    } else {
      pendingBatchEventRef.current = {
        added: cleanNames.length > 0 ? cleanNames : prev.added,
        removed: prev.removed,
        cleared: prev.cleared,
      };
    }
  }

  function startUndoBanner(
    label: string,
    payload: { entries?: RecentRemovedGroceryEntry[]; cartItems?: CartGroceryItem[] }
  ) {
    const entries = payload.entries ?? [];
    const cartItems = payload.cartItems ?? [];
    if (entries.length === 0 && cartItems.length === 0) return;

    const expiresAt = Date.now() + UNDO_BANNER_DURATION_MS;
    setUndoBanner({
      actionId: `undo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      entries,
      ...(cartItems.length > 0 ? { cartItems } : {}),
      expiresAt,
    });
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    undoTimerRef.current = window.setTimeout(() => {
      setUndoBanner(null);
      undoTimerRef.current = null;
    }, UNDO_BANNER_DURATION_MS);
  }

  function pushRemovedEntries(
    label: string,
    entries: RecentRemovedGroceryEntry[],
    showTimedBanner = true
  ) {
    if (entries.length === 0) return;
    setRecentRemoved((prev) => {
      const removedProdIds = new Set(
        entries.map((e) => e.productId).filter((id): id is string => Boolean(id))
      );
      const removedQuickNames = new Set(
        entries.filter((e) => e.kind === 'quick').map((e) => normalizeQuickNameKey(e.name))
      );
      const filtered = prev.filter((p) => {
        if (p.productId && removedProdIds.has(p.productId)) return false;
        if (p.kind === 'quick' && removedQuickNames.has(normalizeQuickNameKey(p.name))) return false;
        return true;
      });
      const next = [...entries, ...filtered].slice(0, MAX_RECENT_REMOVED);
      writeRecentRemovedEntries(next);
      return next;
    });

    if (showTimedBanner) {
      startUndoBanner(label, { entries });
    }
  }

  function removeFromRecentRemoved(filterFn: (entry: RecentRemovedGroceryEntry) => boolean) {
    setRecentRemoved((prev) => {
      const next = prev.filter(filterFn);
      writeRecentRemovedEntries(next);
      return next;
    });
  }

  function dismissUndoBanner() {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoBanner(null);
  }

  function clearRecentRemoved() {
    dismissUndoBanner();
    setRecentRemoved([]);
    writeRecentRemovedEntries([]);
  }

  function restoreEntriesToList(entries: RecentRemovedGroceryEntry[]) {
    if (readOnly || entries.length === 0) return;
    const validProdIds = new Set(products.map((p) => p.id));
    const entryIdsToDrop = new Set(entries.map((e) => e.entryId));
    const restoredNames = entries.map((e) => e.name);

    updateLocalList((prev) => {
      const nextIds = [...prev.ids];
      const nextQuick = [...prev.quickItems];
      const nextVariantSelections = { ...(prev.variantSelections || {}) };
      const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      let nextCart = [...(prev.cartItems || [])];
      const existingQuickNames = new Set(
        nextQuick.map((q) => normalizeQuickNameKey(q.name))
      );

      const restoredCatalogIds: string[] = [];
      for (const entry of entries) {
        if (entry.kind === 'catalog' && entry.productId && validProdIds.has(entry.productId)) {
          if (!nextIds.includes(entry.productId)) {
            nextIds.push(entry.productId);
          }
          restoredCatalogIds.push(entry.productId);
          sessionAddedIdsRef.current.add(entry.productId);
          if (entry.variantId) {
            const curVars = nextVariantSelections[entry.productId] || [];
            if (!curVars.includes(entry.variantId)) {
              nextVariantSelections[entry.productId] = [...curVars, entry.variantId];
            }
            const vKey = buildVariantSelectionKey(entry.productId, entry.variantId);
            if (entry.quantity && entry.quantity > 0) {
              nextVariantQuantities[vKey] = entry.quantity;
            }
            nextCart = nextCart.filter(
              (c) =>
                !(
                  c.productId === entry.productId &&
                  (c.variantId ?? '') === entry.variantId
                ) && c.id !== `c_${vKey}`
            );
          } else {
            if (entry.pieceCount && entry.pieceCount >= 1) {
              nextPieceCounts[entry.productId] = entry.pieceCount;
            } else if (entry.quantity && entry.quantity > 0) {
              nextQuantities[entry.productId] = entry.quantity;
            }
            if (entry.weighedPrice && entry.weighedPrice > 0) {
              nextWeighed[entry.productId] = entry.weighedPrice;
            }
            nextCart = nextCart.filter(
              (c) =>
                !(c.productId === entry.productId && !c.variantId) &&
                c.id !== `c_${entry.productId}`
            );
          }
        } else {
          const fallbackQuick: QuickGroceryItem = entry.quickItem ?? {
            id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: entry.name,
            category: normalizeGroceryCategory(entry.category),
          };
          const normKey = normalizeQuickNameKey(fallbackQuick.name);
          if (!existingQuickNames.has(normKey)) {
            nextQuick.unshift(fallbackQuick);
            existingQuickNames.add(normKey);
            if (entry.pieceCount && entry.pieceCount >= 1) {
              nextPieceCounts[fallbackQuick.id] = entry.pieceCount;
            } else if (entry.quantity && entry.quantity > 0) {
              nextQuantities[fallbackQuick.id] = entry.quantity;
            }
            if (entry.weighedPrice && entry.weighedPrice > 0) {
              nextWeighed[fallbackQuick.id] = entry.weighedPrice;
            }
          }
          nextCart = nextCart.filter(
            (c) =>
              c.id !== `q_${fallbackQuick.id}` &&
              !(c.kind === 'quick' && normalizeQuickNameKey(c.name) === normKey)
          );
        }
      }
      return {
        ids: nextIds,
        quickItems: nextQuick,
        variantSelections: nextVariantSelections,
        variantQuantities: nextVariantQuantities,
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        cartItems: nextCart,
        ...incrementTouchedStats(prev, restoredCatalogIds),
      };
    });

    removeFromRecentRemoved((e) => !entryIdsToDrop.has(e.entryId));
    recordLocalEvent('added', restoredNames);
  }

  function undoLastRemoval() {
    if (!undoBanner || readOnly) return;
    const { entries, cartItems: bannerCartItems } = undoBanner;
    dismissUndoBanner();
    if (bannerCartItems && bannerCartItems.length > 0) {
      updateLocalList((prev) => {
        let nextCart = prev.cartItems || [];
        for (const item of bannerCartItems) {
          nextCart = upsertCartEntry(nextCart, item);
        }
        return {
          ids: prev.ids,
          quickItems: prev.quickItems,
          cartItems: nextCart,
        };
      });
      triggerHaptic('success');
      notifyQuick(
        bannerCartItems.length === 1
          ? `${bannerCartItems[0].name} rimesso nel carrello`
          : `${bannerCartItems.length} articoli rimessi nel carrello`
      );
      return;
    }
    restoreEntriesToList(entries);
    triggerHaptic('success');
    notifyQuick(
      entries.length === 1
        ? `${entries[0].name} rimesso in lista`
        : `${entries.length} articoli rimessi in lista`
    );
  }

  function restoreRecentRemovedEntry(entryId: string) {
    if (readOnly) return;
    const target = recentRemoved.find((e) => e.entryId === entryId);
    if (!target) return;
    if (undoBanner?.entries.some((e) => e.entryId === entryId)) {
      dismissUndoBanner();
    }
    restoreEntriesToList([target]);
    triggerHaptic('light');
    notifyQuick(`${target.name} rimesso in lista`);
  }

  function incrementBoughtStats(
    prev: LocalShoppingListStorage,
    boughtIds: string[]
  ): { purchaseCounts: Record<string, number>; lastBoughtAt: Record<string, number> } {
    const nextCounts = { ...(prev.purchaseCounts || {}) };
    const nextLast = { ...(prev.lastBoughtAt || {}) };
    const now = Date.now();
    for (const id of boughtIds) {
      if (!id) continue;
      nextCounts[id] = (nextCounts[id] || 0) + 1;
      nextLast[id] = now;
    }
    return { purchaseCounts: nextCounts, lastBoughtAt: nextLast };
  }

  function incrementTouchedStats(
    prev: LocalShoppingListStorage,
    touchedIds: string[]
  ): { lastTouchedAt: Record<string, number> } {
    const nextTouched = { ...(prev.lastTouchedAt || {}) };
    const now = Date.now();
    touchedIds.forEach((id, idx) => {
      if (!id) return;
      nextTouched[id] = now + idx;
    });
    const entries = Object.entries(nextTouched);
    if (entries.length > 60) {
      entries.sort((a, b) => b[1] - a[1]);
      return { lastTouchedAt: Object.fromEntries(entries.slice(0, 60)) };
    }
    return { lastTouchedAt: nextTouched };
  }

  function clearPendingAutoSyncTimer() {
    if (pendingAutoSyncTimerRef.current !== null) {
      window.clearTimeout(pendingAutoSyncTimerRef.current);
      pendingAutoSyncTimerRef.current = null;
    }
  }

  function scheduleAutoCloudSync() {
    if (readOnlyRef.current || !onSyncShoppingListRef.current) return;
    clearPendingAutoSyncTimer();
    const now = Date.now();
    if (pendingBatchStartedAtRef.current === null) {
      pendingBatchStartedAtRef.current = now;
    }
    const elapsedSinceFirstEdit = now - pendingBatchStartedAtRef.current;
    // Batch rapid taps into a single Firestore write: wait 1.0s idle after last tap, capped at 8s max wait
    const delayMs = Math.max(0, Math.min(1000, 8_000 - elapsedSinceFirstEdit));
    pendingAutoSyncTimerRef.current = window.setTimeout(() => {
      pendingAutoSyncTimerRef.current = null;
      void flushAutoCloudSync();
    }, delayMs);
  }

  async function flushAutoCloudSync() {
    clearPendingAutoSyncTimer();
    pendingBatchStartedAtRef.current = null;
    if (readOnlyRef.current || !onSyncShoppingListRef.current) return;
    if (syncingCloudRef.current) {
      pendingBatchStartedAtRef.current = Date.now();
      pendingAutoSyncTimerRef.current = window.setTimeout(() => {
        pendingAutoSyncTimerRef.current = null;
        void flushAutoCloudSync();
      }, 400);
      return;
    }

    const currentLocal = localListRef.current;
    const idSet = existingProductIdSetRef.current;
    const localSig = buildComparableShoppingListSignature(
      currentLocal.ids,
      currentLocal.quickItems,
      idSet,
      currentLocal.quantities,
      currentLocal.weighedPrices,
      currentLocal.cartItems,
      currentLocal.pieceCounts,
      currentLocal.variantSelections,
      currentLocal.variantQuantities
    );
    const currentCloud = cloudShoppingListStateRef.current;
    if (currentCloud) {
      const cloudSig = buildComparableShoppingListSignature(
        currentCloud.ids,
        currentCloud.quickItems,
        idSet,
        currentCloud.quantities,
        currentCloud.weighedPrices,
        currentCloud.cartItems,
        currentCloud.pieceCounts,
        currentCloud.variantSelections,
        currentCloud.variantQuantities
      );
      if (localSig === cloudSig) {
        pendingBatchEventRef.current = null;
        return;
      }
    } else if (
      currentLocal.ids.length === 0 &&
      currentLocal.quickItems.length === 0 &&
      (currentLocal.cartItems?.length ?? 0) === 0
    ) {
      pendingBatchEventRef.current = null;
      return;
    }

    await handleSyncToCloud(true);
  }

  useEffect(() => {
    const clearHiddenLocalNotifyOnVisible = () => {
      if (document.visibilityState === 'visible') {
        if (pendingLocalNotifyTimerRef.current !== null) {
          window.clearTimeout(pendingLocalNotifyTimerRef.current);
          pendingLocalNotifyTimerRef.current = null;
        }
        pendingLocalNotifyEventsRef.current = [];
      }
    };
    document.addEventListener('visibilitychange', clearHiddenLocalNotifyOnVisible);
    return () => {
      document.removeEventListener('visibilitychange', clearHiddenLocalNotifyOnVisible);
      if (undoTimerRef.current !== null) window.clearTimeout(undoTimerRef.current);
      if (remoteAlertTimerRef.current !== null) window.clearTimeout(remoteAlertTimerRef.current);
      if (pendingLocalNotifyTimerRef.current !== null) {
        window.clearTimeout(pendingLocalNotifyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (readOnly || !onSyncShoppingList) return;
    const handleFlushOnLeave = () => {
      if (pendingAutoSyncTimerRef.current !== null || pendingBatchStartedAtRef.current !== null) {
        void flushAutoCloudSync();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleFlushOnLeave();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleFlushOnLeave);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleFlushOnLeave);
      handleFlushOnLeave();
    };
  }, [readOnly, onSyncShoppingList]);

  useEffect(() => {
    if (readOnly || !onSyncShoppingList) return;
    // Never auto-push stale localStorage just because local device clock is newer than cloud.
    // Only flush genuine in-session edits initiated by the user on this screen.
    if (
      pendingBatchEventRef.current !== null ||
      pendingBatchStartedAtRef.current !== null ||
      lastUserEditAtRef.current > 0
    ) {
      scheduleAutoCloudSync();
    }
  }, [readOnly, onSyncShoppingList]);

  function updateLocalList(
    updater: (prev: LocalShoppingListStorage) => {
      ids: string[];
      quickItems: QuickGroceryItem[];
      variantSelections?: Record<string, string[]>;
      variantQuantities?: Record<string, number>;
      quantities?: Record<string, number>;
      pieceCounts?: Record<string, number>;
      weighedPrices?: Record<string, number>;
      cartItems?: CartGroceryItem[];
      purchaseCounts?: Record<string, number>;
      lastBoughtAt?: Record<string, number>;
      lastTouchedAt?: Record<string, number>;
    },
    overrideUpdatedAt?: number
  ) {
    // Freeze the exact DB state the user started editing from so transactional sync computes a clean 3-way delta.
    if (
      pendingAutoSyncTimerRef.current === null &&
      pendingBatchStartedAtRef.current === null &&
      !syncingCloudRef.current
    ) {
      syncBaseCloudStateRef.current = cloudShoppingListStateRef.current;
    }
    lastUserEditAtRef.current = Date.now();
    const prev = localListRef.current;
    const next = updater(prev);
    const saved: LocalShoppingListStorage = {
      ids: sanitizeShoppingListIds(next.ids),
      quickItems: sanitizeQuickGroceryItems(next.quickItems),
      variantSelections: sanitizeGroceryVariantSelections(
        next.variantSelections ?? prev.variantSelections
      ),
      variantQuantities: sanitizeGroceryQuantities(
        next.variantQuantities ?? prev.variantQuantities
      ),
      quantities: sanitizeGroceryQuantities(next.quantities ?? prev.quantities),
      pieceCounts: sanitizeGroceryPieceCounts(next.pieceCounts ?? prev.pieceCounts),
      weighedPrices: sanitizeGroceryWeighedPrices(next.weighedPrices ?? prev.weighedPrices),
      cartItems: sanitizeCartGroceryItems(next.cartItems ?? prev.cartItems),
      updatedAt: overrideUpdatedAt ?? Date.now(),
      seededFromLegacy: true,
      purchaseCounts: next.purchaseCounts ?? prev.purchaseCounts ?? {},
      lastBoughtAt: next.lastBoughtAt ?? prev.lastBoughtAt ?? {},
      lastTouchedAt: next.lastTouchedAt ?? prev.lastTouchedAt ?? {},
    };
    localListRef.current = saved;
    writeLocalShoppingList(saved);
    setLocalList(saved);
    scheduleAutoCloudSync();
    onShoppingListActivityRef.current?.();
  }

  // Adopt newer cross-device cloud shopping list immediately & surface remote notifications
  useEffect(() => {
    if (!cloudShoppingListState) return;

    const incomingEvent = cloudShoppingListState.lastEvent;
    const isRemoteEvent = Boolean(
      incomingEvent && incomingEvent.deviceId !== effectiveDeviceId
    );
    const isEchoFromThisDevice = Boolean(
      incomingEvent && incomingEvent.deviceId === effectiveDeviceId
    );
    const isUnseenRemoteEvent = Boolean(
      isRemoteEvent &&
        incomingEvent &&
        incomingEvent.id !== lastProcessedRemoteEventIdRef.current
    );

    if (isUnseenRemoteEvent && incomingEvent) {
      lastProcessedRemoteEventIdRef.current = incomingEvent.id;
      writeLastSeenSpesaEventId(incomingEvent.id);
      const summary = formatSpesaEventSummary(incomingEvent);
      setRemoteAlert({
        id: incomingEvent.id,
        text: summary,
        at: incomingEvent.at,
      });
      setRemoteEventLog((prev) =>
        [incomingEvent, ...prev.filter((e) => e.id !== incomingEvent.id)].slice(0, 12)
      );
      if (remoteAlertTimerRef.current !== null) {
        window.clearTimeout(remoteAlertTimerRef.current);
      }
      remoteAlertTimerRef.current = window.setTimeout(() => {
        setRemoteAlert(null);
        remoteAlertTimerRef.current = null;
      }, 8500);
      if (
        typeof document !== 'undefined' &&
        document.visibilityState === 'hidden' &&
        !pushSubscribedHereRef.current
      ) {
        pendingLocalNotifyEventsRef.current = [
          ...pendingLocalNotifyEventsRef.current,
          incomingEvent,
        ].slice(-60);
        if (pendingLocalNotifyTimerRef.current !== null) {
          window.clearTimeout(pendingLocalNotifyTimerRef.current);
        }
        const now = Date.now();
        const cooldownRemaining =
          pendingLocalNotifyLastSentAtRef.current > 0
            ? Math.max(0, 60_000 - (now - pendingLocalNotifyLastSentAtRef.current))
            : 0;
        const delayMs = Math.max(10_000, cooldownRemaining);
        pendingLocalNotifyTimerRef.current = window.setTimeout(() => {
          pendingLocalNotifyTimerRef.current = null;
          const queued = pendingLocalNotifyEventsRef.current;
          pendingLocalNotifyEventsRef.current = [];
          if (queued.length === 0 || document.visibilityState !== 'hidden') return;
          const consolidated = mergeSpesaCloudEvents(queued) || queued[queued.length - 1];
          pendingLocalNotifyLastSentAtRef.current = Date.now();
          void showLocalSpesaNotification(
            'Lista della Spesa',
            formatSpesaEventSummary(consolidated),
            'myhome-spesa-sync'
          );
        }, delayMs);
      }
    }

    if (readOnly) return;
    if (
      pendingAutoSyncTimerRef.current !== null ||
      pendingBatchStartedAtRef.current !== null ||
      syncingCloudRef.current
    ) {
      return;
    }

    // The DB document is ALWAYS the official source of truth:
    // whenever no local edit batch is pending/in-flight, unconditionally adopt the cloud state
    // (even if a stale device clock had local.updatedAt > cloud.updatedAt).
    pendingStaleCloudPushRef.current = false;
    syncBaseCloudStateRef.current = cloudShoppingListState;
    setLocalList((prev) => {
      const idSet = existingProductIdSetRef.current;
      const cloudSig = buildComparableShoppingListSignature(
        cloudShoppingListState.ids,
        cloudShoppingListState.quickItems,
        idSet,
        cloudShoppingListState.quantities,
        cloudShoppingListState.weighedPrices,
        cloudShoppingListState.cartItems,
        cloudShoppingListState.pieceCounts,
        cloudShoppingListState.variantSelections,
        cloudShoppingListState.variantQuantities
      );
      const prevSig = buildComparableShoppingListSignature(
        prev.ids,
        prev.quickItems,
        idSet,
        prev.quantities,
        prev.weighedPrices,
        prev.cartItems,
        prev.pieceCounts,
        prev.variantSelections,
        prev.variantQuantities
      );
      const statsDiffer =
        cloudShoppingListState.updatedAt !== prev.updatedAt ||
        isUnseenRemoteEvent;

      if (cloudSig === prevSig && !statsDiffer) return prev;

      lastAdoptedCloudUpdatedAtRef.current = cloudShoppingListState.updatedAt;
      const adopted: LocalShoppingListStorage = {
        ids: sanitizeShoppingListIds(cloudShoppingListState.ids),
        quickItems: sanitizeQuickGroceryItems(cloudShoppingListState.quickItems),
        variantSelections: sanitizeGroceryVariantSelections(
          cloudShoppingListState.variantSelections
        ),
        variantQuantities: sanitizeGroceryQuantities(
          cloudShoppingListState.variantQuantities
        ),
        quantities: sanitizeGroceryQuantities(cloudShoppingListState.quantities),
        pieceCounts: sanitizeGroceryPieceCounts(cloudShoppingListState.pieceCounts),
        weighedPrices: sanitizeGroceryWeighedPrices(cloudShoppingListState.weighedPrices),
        cartItems: sanitizeCartGroceryItems(cloudShoppingListState.cartItems),
        updatedAt: cloudShoppingListState.updatedAt,
        seededFromLegacy: true,
        purchaseCounts: mergeGroceryStatMaps(
          prev.purchaseCounts,
          cloudShoppingListState.purchaseCounts
        ),
        lastBoughtAt: mergeGroceryStatMaps(
          prev.lastBoughtAt,
          cloudShoppingListState.lastBoughtAt
        ),
        lastTouchedAt: mergeGroceryStatMaps(
          prev.lastTouchedAt,
          cloudShoppingListState.lastTouchedAt
        ),
      };
      localListRef.current = adopted;
      writeLocalShoppingList(adopted);
      return adopted;
    });
  }, [readOnly, cloudShoppingListState, effectiveDeviceId]);

  // Seed once from legacy Firestore `inShoppingList` booleans only after server confirms no cloud list doc exists
  useEffect(() => {
    if (readOnly || !serverSynced || cloudShoppingListState) return;
    if (localList.seededFromLegacy) return;
    if (!catalogLoaded && products.length === 0) return;
    const legacyIds = products.filter((p) => p.inShoppingList).map((p) => p.id);
    setLocalList((prev) => {
      if (prev.seededFromLegacy) return prev;
      const seeded: LocalShoppingListStorage = {
        ids: sanitizeShoppingListIds([...prev.ids, ...legacyIds]),
        quickItems: prev.quickItems,
        variantSelections: prev.variantSelections ?? {},
        variantQuantities: prev.variantQuantities ?? {},
        quantities: prev.quantities ?? {},
        pieceCounts: prev.pieceCounts ?? {},
        weighedPrices: prev.weighedPrices ?? {},
        cartItems: prev.cartItems ?? [],
        updatedAt: legacyIds.length > 0 && prev.updatedAt === 0 ? 1 : prev.updatedAt,
        seededFromLegacy: true,
        purchaseCounts: prev.purchaseCounts ?? {},
        lastBoughtAt: prev.lastBoughtAt ?? {},
        lastTouchedAt: prev.lastTouchedAt ?? {},
      };
      localListRef.current = seeded;
      writeLocalShoppingList(seeded);
      return seeded;
    });
  }, [readOnly, serverSynced, cloudShoppingListState, localList.seededFromLegacy, catalogLoaded, products]);

  const localIdsSet = useMemo(() => new Set(localList.ids), [localList.ids]);
  const cloudIdsSet = useMemo(
    () => new Set(cloudShoppingListState?.ids ?? []),
    [cloudShoppingListState?.ids]
  );

  const activeVariantSelections = useMemo(
    () =>
      sanitizeGroceryVariantSelections(
        readOnly ? cloudShoppingListState?.variantSelections : localList.variantSelections
      ),
    [readOnly, cloudShoppingListState?.variantSelections, localList.variantSelections]
  );

  const activeVariantQuantities = useMemo(
    () =>
      sanitizeGroceryQuantities(
        readOnly ? cloudShoppingListState?.variantQuantities : localList.variantQuantities
      ),
    [readOnly, cloudShoppingListState?.variantQuantities, localList.variantQuantities]
  );

  const effectiveProducts = useMemo<GroceryProduct[]>(
    () =>
      products.map((p) => {
        const hasVariants = (p.variants?.length ?? 0) > 0;
        const selectedVars = hasVariants ? activeVariantSelections[p.id] : undefined;
        const baseInList = readOnly
          ? cloudShoppingListState
            ? cloudIdsSet.has(p.id)
            : p.inShoppingList
          : localIdsSet.has(p.id);

        if (!hasVariants) {
          const legacyFormats = getVariantFormats(p);
          const resolvedNoVar =
            legacyFormats.length >= 2
              ? resolveGroceryProductBestFormatsView(p)
              : legacyFormats.length === 1
                ? resolveGroceryProductVariantView(p, null, legacyFormats[0].id)
                : p;
          return {
            ...resolvedNoVar,
            variants: undefined,
            activeVariantId: undefined,
            formats: undefined,
            activeFormatId: undefined,
            inShoppingList: baseInList,
          };
        }

        if (variantDisplayMode === 'separate') {
          return {
            ...p,
            formats: undefined,
            activeFormatId: undefined,
            inShoppingList: baseInList || Boolean(selectedVars?.length),
          };
        }

        const previewVariantId = activeCatalogVariants[p.id] ?? p.variants![0].id;
        const previewVarFormats = getVariantFormats(p, previewVariantId);
        const resolved =
          previewVarFormats.length >= 2
            ? resolveGroceryProductBestFormatsView(p, previewVariantId)
            : resolveGroceryProductVariantView(p, previewVariantId, previewVarFormats[0]?.id);
        return {
          ...resolved,
          formats: undefined,
          activeFormatId: undefined,
          inShoppingList: baseInList || Boolean(selectedVars?.length),
        };
      }),
    [
      products,
      readOnly,
      cloudShoppingListState,
      cloudIdsSet,
      localIdsSet,
      activeVariantSelections,
      activeCatalogVariants,
      variantDisplayMode,
    ]
  );

  const displayCatalog = useMemo(
    () =>
      buildExpandedDisplayCatalog(
        effectiveProducts,
        variantDisplayMode,
        activeVariantSelections
      ),
    [effectiveProducts, variantDisplayMode, activeVariantSelections]
  );
  const catalogProductsForDisplay = displayCatalog.items;
  const originByDisplayId = displayCatalog.originById;
  const brandGroupByDisplayId = displayCatalog.brandGroupById;
  const editingBrandGroup = useMemo(() => {
    if (!editingId || variantDisplayMode === 'separate') return null;
    for (const grp of brandGroupByDisplayId.values()) {
      if (grp.members.length >= 2 && grp.members.some((m) => m.product.id === editingId)) {
        return grp;
      }
    }
    return null;
  }, [editingId, variantDisplayMode, brandGroupByDisplayId]);
  const showMarcheCard = Boolean(
    editingId &&
      variantDisplayMode !== 'separate' &&
      (editingBrandGroup || nonFood || brand.trim() || formVariants.length === 0)
  );

  function resetForm() {
    setEditingId(null);
    setEditBaseline(null);
    setPromotingQuickId(null);
    setPromotingCartId(null);
    setName('');
    setCategory('Dispensa');
    setCategoryManuallyPicked(false);
    setCategoryAutoDetected(false);
    setUnit('1 kg');
    setPackGramsByStore({ ins: '', md: '', conad: '' });
    setPackOriginByStore({ ins: 'none', md: 'none', conad: 'none' });
    setMeasurePrices({ ins: '', md: '', conad: '' });
    setPiecePrices({ ins: '', md: '', conad: '' });
    setAutoMeasureStores({ ins: false, md: false, conad: false });
    setAutoPieceStores({ ins: false, md: false, conad: false });
    setInShoppingList(true);
    setListQtyInput('1');
    setListLooseWeightInput('');
    setLooseStepperDraft(null);
    setListLoosePiecesInput('');
    setListLoosePriceInput('');
    setNonFood(false);
    setNonFoodManuallyPicked(false);
    setLoose(false);
    setLooseManuallyPicked(false);
    setCustomStoreRows([]);
    setVisibleNonFoodSupermarkets([]);
    setAddingStoreOpen(false);
    setNewStoreName('');
    setFormVariants([]);
    setActiveFormVariantId(null);
    setFormVariantListIds([]);
    setFormVariantQtyInputs({});
    setAddingFlavorOpen(false);
    setNewFlavorDraft('');
    setRenamingFlavorId(null);
    setRenamingFlavorDraft('');
    formReturnActionRef.current = null;
    lastOtherFormInputRef.current = null;
    pendingCustomStoreFocusRef.current = null;
    pendingSupermarketFocusRef.current = null;
    setFormFocusTarget('none');
    setIsEditingModalName(false);
    setNotes('');
    setPackSize('');
    setGroupName('');
    setBrand('');
    setPendingBrandSwitch(null);
    pendingSwitchAfterSaveRef.current = null;
    setAddingBrandOpen(false);
    setNewBrandDraft('');
    setRenamingBrandOpen(false);
    setRenamingBrandDraft('');
    setCreatingBrandSaving(false);
    setBrandAddNotice(null);
    setPhotoDataUrl(undefined);
    setPhotoLoading(false);
    setPhotoError(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  }

  function clearFormCloseTimer() {
    if (formCloseTimerRef.current !== null) {
      window.clearTimeout(formCloseTimerRef.current);
      formCloseTimerRef.current = null;
    }
  }

  function closeForm(reason: 'dismiss' | 'save' | 'delete' = 'dismiss') {
    clearFormCloseTimer();
    const onAfterClose = formReturnActionRef.current;
    formReturnActionRef.current = null;
    const active = document.activeElement as HTMLElement | null;
    if (active && formSheetRef.current?.contains(active) && typeof active.blur === 'function') {
      active.blur();
    }
    setFormIsClosing(false);
    setShowForm(false);
    setFormPlayEnterAnim(false);
    setFormDragOffsetY(0);
    setFormIsDragging(false);
    formTouchStartYRef.current = null;
    formTouchStartXRef.current = null;
    formDragAllowedRef.current = false;
    formDragLockedRef.current = false;
    resetForm();
    scheduleResetLockedMobileViewportScroll();
    onAfterClose?.(reason);
  }

  function dismissFormWithAnimation() {
    if (saving || formIsClosing) return;
    clearFormCloseTimer();
    const active = document.activeElement as HTMLElement | null;
    if (active && formSheetRef.current?.contains(active) && typeof active.blur === 'function') {
      active.blur();
    }
    setFormPlayEnterAnim(false);
    setFormIsDragging(false);
    setFormIsClosing(true);
    formCloseTimerRef.current = window.setTimeout(() => {
      formCloseTimerRef.current = null;
      closeForm('dismiss');
    }, 205);
  }

  useEffect(
    () => () => {
      clearFormCloseTimer();
    },
    []
  );

  useEffect(() => {
    if (!formPlayEnterAnim) return;
    const id = window.setTimeout(() => {
      setFormPlayEnterAnim(false);
    }, 320);
    return () => window.clearTimeout(id);
  }, [formPlayEnterAnim]);

  useEffect(() => {
    if (!showForm || readOnly) return;
    const backdropEl = formBackdropRef.current;
    const sheetEl = formSheetRef.current;
    if (!backdropEl || !sheetEl) return;
    return attachOverlayVisualViewportSync(backdropEl, sheetEl, {
      mobileBreakpoint: 'sm',
      expandWhenKeyboardOpen: true,
      keepKeyboardOnNonTextTap: true,
      extendSheetBehindKeyboard: true,
    });
  }, [showForm, readOnly]);

  // Deactivate underlying page & bottom searchbar and lock background scrolling while product modal is open
  useEffect(() => {
    if (!showForm || readOnly || typeof document === 'undefined') return;
    const releaseScrollLock = acquireOverlayScrollLock();
    const backdropEl = formBackdropRef.current;
    const detachTouchContainment = backdropEl
      ? attachOverlayTouchScrollContainment(backdropEl)
      : undefined;
    const targets: HTMLElement[] = [];
    const rootEl = document.getElementById('root');
    if (rootEl) targets.push(rootEl);
    document.querySelectorAll<HTMLElement>('[data-grocery-search-portal="true"]').forEach((el) => {
      targets.push(el);
    });
    const prevStates = targets.map((el) => ({
      el,
      inert: el.inert,
      ariaHidden: el.getAttribute('aria-hidden'),
    }));
    for (const el of targets) {
      el.inert = true;
      el.setAttribute('aria-hidden', 'true');
    }
    return () => {
      detachTouchContainment?.();
      releaseScrollLock();
      for (const { el, inert, ariaHidden } of prevStates) {
        el.inert = inert;
        if (ariaHidden === null) {
          el.removeAttribute('aria-hidden');
        } else {
          el.setAttribute('aria-hidden', ariaHidden);
        }
      }
    };
  }, [showForm, readOnly]);

  useEffect(() => {
    if (!showForm || !editingId) return;
    if (editBaseline?.productId === editingId) return;
    const { catalogPayload, catalogSignature } = buildFormCatalogState();
    const baselineProduct: GroceryProduct = {
      id: editingId,
      ...catalogPayload,
    };
    const hasBaselineVariants = (catalogPayload.variants?.length ?? 0) > 0;
    const rawSavedSel = hasBaselineVariants
      ? sanitizeShoppingListIds(localListRef.current.variantSelections?.[editingId] ?? [])
      : [];
    const activeBaselineVarId = hasBaselineVariants
      ? (activeFormVariantId &&
          catalogPayload.variants!.some((v) => v.id === activeFormVariantId)
          ? activeFormVariantId
          : catalogPayload.variants![0].id)
      : null;
    const origVarIds = Array.from(
      new Set(
        rawSavedSel.map((tok) => findProductOptionEntry(baselineProduct, tok)?.token ?? tok)
      )
    );
    const isSepGroupedBaseline = Boolean(
      variantDisplayMode === 'separate' && hasBaselineVariants && activeBaselineVarId
    );
    const legacyFirstInList = Boolean(
      isSepGroupedBaseline &&
        rawSavedSel.length === 0 &&
        localIdsSet.has(editingId) &&
        activeBaselineVarId === catalogPayload.variants![0].id
    );
    const wasInList = isSepGroupedBaseline
      ? origVarIds.some(
          (tok) => parseOptionSelectionToken(tok).variantId === activeBaselineVarId
        ) || legacyFirstInList
      : localIdsSet.has(editingId);
    const origQtyKeyTok = isSepGroupedBaseline && activeBaselineVarId
      ? origVarIds.find(
          (tok) => parseOptionSelectionToken(tok).variantId === activeBaselineVarId
        ) ?? resolvePreferredOptionTokenForVariant(baselineProduct, activeBaselineVarId)
      : resolveModalActiveOptionToken(
          catalogPayload.variants ?? [],
          [],
          activeFormVariantId,
          null,
          origVarIds
        );
    const origQty =
      origQtyKeyTok
        ? (localListRef.current.variantQuantities?.[
            buildVariantSelectionKey(editingId, origQtyKeyTok)
          ] ??
          (legacyFirstInList ? (localListRef.current.quantities?.[editingId] ?? null) : null))
        : (localListRef.current.quantities?.[editingId] ?? null);
    const isBaselineLoose = isWeighableLooseItem(baselineProduct);
    const origVarIdSet = new Set(origVarIds);
    const origVariantQuantities: Record<string, number> = {};
    const qtyPrefix = `${editingId}::`;
    for (const [k, rawVal] of Object.entries(localListRef.current.variantQuantities ?? {})) {
      if (!k.startsWith(qtyPrefix)) continue;
      if (typeof rawVal !== 'number' || !Number.isFinite(rawVal) || rawVal <= 0) continue;
      if (!isBaselineLoose && Math.abs(rawVal - 1) < 0.0005) continue;
      const rawTok = k.slice(qtyPrefix.length);
      const mappedTok = findProductOptionEntry(baselineProduct, rawTok)?.token ?? rawTok;
      if (origVarIdSet.has(mappedTok)) {
        origVariantQuantities[mappedTok] = Math.round(rawVal * 1000) / 1000;
      }
    }
    if (
      legacyFirstInList &&
      origQtyKeyTok &&
      origQty !== null &&
      origQty > 0 &&
      (isBaselineLoose || Math.abs(origQty - 1) >= 0.0005)
    ) {
      origVariantQuantities[origQtyKeyTok] = Math.round(origQty * 1000) / 1000;
    }
    setEditBaseline({
      productId: editingId,
      catalogSignature,
      wasInShoppingList: wasInList,
      origQty,
      origPieceCount: localListRef.current.pieceCounts?.[editingId] ?? null,
      origWeighedPrice: localListRef.current.weighedPrices?.[editingId] ?? null,
      origVariantListIds: origVarIds,
      origVariantQuantities,
    });
  }, [showForm, editingId, editBaseline]);

  useEffect(() => {
    const targetPlace = pendingCustomStoreFocusRef.current;
    if (!targetPlace) return;
    const el = customStoreInputRefs.current[targetPlace.toLowerCase()];
    if (!el) return;
    pendingCustomStoreFocusRef.current = null;
    try {
      el.focus({ preventScroll: true });
      el.select();
      scheduleKeyboardScrollIntoView(el);
    } catch {
      // ignore
    }
  }, [customStoreRows]);

  useEffect(() => {
    const targetSid = pendingSupermarketFocusRef.current;
    if (!targetSid) return;
    const el =
      targetSid === 'ins'
        ? priceInsInputRef.current
        : targetSid === 'conad'
          ? priceConadInputRef.current
          : priceMdInputRef.current;
    if (!el) return;
    pendingSupermarketFocusRef.current = null;
    try {
      el.focus({ preventScroll: true });
      el.select();
      scheduleKeyboardScrollIntoView(el);
    } catch {
      // ignore
    }
  }, [visibleNonFoodSupermarkets]);

  useEffect(() => {
    if (!showForm || readOnly || formFocusTarget === 'none') return;
    if (!editingId && formFocusTarget !== 'place' && formFocusTarget !== 'price') return;
    const focusTargetField = () => {
      if (formFocusTarget === 'place' || (formFocusTarget === 'price' && nonFood)) {
        const superRefMap: Record<SupermarketId, React.RefObject<HTMLInputElement | null>> = {
          ins: priceInsInputRef,
          conad: priceConadInputRef,
          md: priceMdInputRef,
        };
        const orderedVisibleSupers = nonFood
          ? sortSupermarketIds(visibleNonFoodSupermarkets)
          : SUPERMARKET_ORDER;
        const orderedCustom = sortCustomStoreRows(customStoreRows);

        const nonFoodRows: Array<{ empty: boolean; el: HTMLInputElement | null; selectOnFocus: boolean }> = [
          ...orderedVisibleSupers.map((sid) => ({
            empty: !piecePrices[sid].trim(),
            el: superRefMap[sid].current,
            selectOnFocus: false,
          })),
          ...orderedCustom.map((row) => ({
            empty: !row.piecePrice.trim() && !row.measurePrice.trim(),
            el: customStoreInputRefs.current[row.place.toLowerCase()] ?? null,
            selectOnFocus: true,
          })),
        ];

        const chosenRow =
          nonFoodRows.find((r) => r.el && r.empty) ?? nonFoodRows.find((r) => r.el);
        if (chosenRow?.el) {
          try {
            chosenRow.el.focus({ preventScroll: true });
            if (chosenRow.selectOnFocus) {
              chosenRow.el.select();
            }
            scheduleKeyboardScrollIntoView(chosenRow.el);
          } catch {
            // ignore
          }
          return;
        }
        if (formFocusTarget === 'price') return;
      }

      if (formFocusTarget === 'price') {
        const candidates: Array<{ store: SupermarketId; empty: boolean; ref: React.RefObject<HTMLInputElement | null> }> = [
          { store: 'ins', empty: !priceIns.trim(), ref: priceInsInputRef },
          { store: 'conad', empty: !priceConad.trim(), ref: priceConadInputRef },
          { store: 'md', empty: !priceMd.trim(), ref: priceMdInputRef },
        ];
        const preferred =
          bestStoreFilter !== 'all'
            ? candidates.find((c) => c.store === bestStoreFilter && c.empty)
            : undefined;
        const targetRef =
          preferred?.ref.current ||
          candidates.find((c) => c.empty)?.ref.current ||
          priceInsInputRef.current;
        if (targetRef) {
          try {
            targetRef.focus({ preventScroll: true });
            scheduleKeyboardScrollIntoView(targetRef);
          } catch {
            // ignore
          }
        }
        return;
      }

      const el = notesInputRef.current;
      if (!el) return;
      try {
        el.focus({ preventScroll: true });
        const len = el.value.length;
        el.setSelectionRange(len, len);
        scheduleKeyboardScrollIntoView(el);
      } catch {
        // ignore
      }
    };
    focusTargetField();
    const rafId = window.requestAnimationFrame(focusTargetField);
    const timerId = window.setTimeout(focusTargetField, 140);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
    // Focus only when explicitly requested
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, editingId, readOnly, formFocusTarget]);

  useEffect(() => {
    const syncNotesHeight = () => {
      const el = notesInputRef.current;
      if (!el || !showForm) return;
      el.style.height = '0px';
      el.style.height = `${Math.max(28, el.scrollHeight)}px`;
    };
    syncNotesHeight();
    const rafId = window.requestAnimationFrame(syncNotesHeight);
    return () => window.cancelAnimationFrame(rafId);
  }, [notes, showForm]);

  useEffect(() => {
    if (!weighTarget || readOnly) return;
    const focusTargetProd =
      weighTarget.kind === 'catalog'
        ? weighTarget.item
        : weighTarget.kind === 'cart'
          ? weighTarget.catalogProduct
          : undefined;
    const focusActiveStore: SupermarketId | null = focusTargetProd
      ? bestStoreFilter !== 'all'
        ? bestStoreFilter
        : (getBestSupermarkets(focusTargetProd).bestIds[0] ?? null)
      : null;
    const preferCatalogCountDefault = Boolean(
      weighTarget.kind === 'catalog' &&
        focusTargetProd &&
        shouldDefaultCatalogQuantoToPieceCount(focusTargetProd, focusActiveStore)
    );
    const focusWeighField = () => {
      const preferPrice = weighTarget.kind === 'cart' || weighTarget.kind === 'quick';
      const el = preferPrice
        ? weighPriceInputRef.current || weighQtyInputRef.current
        : weighCountInputRef.current?.value
          ? weighCountInputRef.current
          : weighQtyInputRef.current?.value
            ? weighQtyInputRef.current
            : preferCatalogCountDefault
              ? weighCountInputRef.current || weighQtyInputRef.current
              : weighQtyInputRef.current || weighCountInputRef.current;
      if (!el) return;
      try {
        el.focus({ preventScroll: true });
        if (el.value) {
          el.setSelectionRange(0, el.value.length);
        }
      } catch {
        // ignore focus errors
      }
    };
    focusWeighField();
    const rafId = window.requestAnimationFrame(focusWeighField);
    const timerId = window.setTimeout(focusWeighField, 140);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    };
  }, [weighTarget, readOnly]);

  useEffect(() => {
    if (!showForm && !pendingDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (photoPreviewTarget) return;
      if (pendingDelete && !deleting) {
        setPendingDelete(null);
      } else if (showForm && !saving) {
        dismissFormWithAnimation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm, saving, formIsClosing, pendingDelete, deleting, photoPreviewTarget]);

  function openProductPhotoPreview(item: GroceryProduct) {
    if (!item.photoDataUrl) return;
    const best = getBestSupermarkets(item);
    const bestLabel =
      best.bestOverallLabel && best.minPrice !== null
        ? `${best.bestOverallLabel} ${formatPriceEur(best.minPrice)}`
        : null;
    setPhotoPreviewTarget({
      name: item.name,
      category: item.category,
      photoDataUrl: item.photoDataUrl,
      subtitle: [item.category, bestLabel].filter(Boolean).join(' · '),
      onEdit: readOnly ? undefined : () => openEditForm(item),
    });
  }

  function handleFormSwipeStart(e: React.TouchEvent) {
    if (e.touches.length !== 1 || saving || formIsClosing) return;
    const sheetEl = formSheetRef.current;
    if (!sheetEl) return;
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.closest('input, textarea, select, option, button') ||
        formBodyRef.current?.contains(target))
    ) {
      formDragAllowedRef.current = false;
      formDragLockedRef.current = false;
      return;
    }
    const touchY = e.touches[0].clientY;
    const sheetRect = sheetEl.getBoundingClientRect();
    const deltaFromTop = touchY - sheetRect.top;
    if (deltaFromTop < -60 || deltaFromTop > 88) {
      formDragAllowedRef.current = false;
      formDragLockedRef.current = false;
      return;
    }
    setFormPlayEnterAnim(false);
    formDragAllowedRef.current = true;
    formDragLockedRef.current = false;
    formTouchStartYRef.current = touchY;
    formTouchStartXRef.current = e.touches[0].clientX;
    formTouchStartTimeRef.current = Date.now();
  }

  function handleFormSwipeMove(e: React.TouchEvent) {
    if (!formDragAllowedRef.current || formTouchStartYRef.current === null || saving || e.touches.length !== 1) return;
    const dy = e.touches[0].clientY - formTouchStartYRef.current;
    const dx = formTouchStartXRef.current !== null ? e.touches[0].clientX - formTouchStartXRef.current : 0;
    if (!formDragLockedRef.current) {
      if (Math.abs(dy) < 7 && Math.abs(dx) < 7) return;
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) * 1.2) {
        formDragAllowedRef.current = false;
        formDragLockedRef.current = false;
        setFormIsDragging(false);
        setFormDragOffsetY(0);
        return;
      }
      formBackdropPressRef.current = false;
      formDragLockedRef.current = true;
      setFormIsDragging(true);
    }
    if (dy > 0) {
      const maxDrag = Math.max(420, Math.round((formSheetRef.current?.offsetHeight || 520) * 0.9));
      setFormDragOffsetY(Math.min(dy, maxDrag));
    } else {
      setFormDragOffsetY(0);
    }
  }

  function handleFormSwipeEnd() {
    const hadLock = formDragLockedRef.current;
    if (!formDragAllowedRef.current || formTouchStartYRef.current === null || !hadLock) {
      formTouchStartYRef.current = null;
      formTouchStartXRef.current = null;
      formDragAllowedRef.current = false;
      formDragLockedRef.current = false;
      setFormIsDragging(false);
      setFormDragOffsetY(0);
      return;
    }
    const elapsed = Math.max(1, Date.now() - formTouchStartTimeRef.current);
    const velocity = formDragOffsetY / elapsed;
    const sheetHeight = formSheetRef.current?.offsetHeight || 520;
    const dismissThreshold = Math.max(175, Math.min(250, Math.round(sheetHeight * 0.36)));
    const shouldClose =
      formDragOffsetY > dismissThreshold || (formDragOffsetY > 125 && velocity > 0.65);

    formTouchStartYRef.current = null;
    formTouchStartXRef.current = null;
    formDragAllowedRef.current = false;
    formDragLockedRef.current = false;
    setFormIsDragging(false);

    if (shouldClose && !saving) {
      dismissFormWithAnimation();
    } else {
      setFormDragOffsetY(0);
    }
  }

  function handleNameChange(nextName: string) {
    setName(nextName);
    const guessed = !editingId ? inferGroceryCategory(nextName) : undefined;
    const effectiveCategory =
      !editingId && !categoryManuallyPicked ? guessed || 'Dispensa' : category;
    if (!editingId && !categoryManuallyPicked) {
      if (guessed) {
        setCategory(guessed);
        setCategoryAutoDetected(true);
      } else {
        setCategory('Dispensa');
        setCategoryAutoDetected(false);
      }
    }
    if (!editingId && !nonFoodManuallyPicked) {
      const nf = inferNonFoodDefaults(nextName);
      if (nf.nonFood || guessed === 'Casa & Altro') {
        setNonFood(true);
        setVisibleNonFoodSupermarkets(
          SUPERMARKET_ORDER.filter((sid) =>
            Boolean(piecePrices[sid].trim() || measurePrices[sid].trim())
          )
        );
        const formattedDefaultPlace =
          nf.defaultPlace && nf.defaultPlace !== 'Dove capita'
            ? formatCustomPlaceName(nf.defaultPlace)
            : '';
        if (formattedDefaultPlace) {
          setCustomStoreRows((prev) =>
            prev.length > 0
              ? sortCustomStoreRows(prev)
              : [
                  {
                    place: formattedDefaultPlace,
                    measurePrice: '',
                    piecePrice: '',
                    packGrams: '',
                    packOrigin: 'none',
                    autoMeasure: false,
                    autoPiece: false,
                  },
                ]
          );
        }
        setUnit((prev) => (isDefaultMeasureUnit(prev) ? 'al pezzo' : prev));
        if (!looseManuallyPicked) {
          setLoose(false);
        }
      } else {
        setNonFood(false);
        const nextLiquid = isLiquidGroceryProduct(nextName, effectiveCategory);
        setUnit((prev) =>
          isPieceUnit(prev) ? prev : nextLiquid ? '1 L' : isLiquidUnit(prev) ? '1 kg' : prev
        );
        if (!looseManuallyPicked) {
          setLoose(
            !nextLiquid &&
              canCategoryUseLooseSwitch(effectiveCategory) &&
              isWeighableLooseItem({
                name: nextName,
                category: effectiveCategory,
                nonFood: false,
              })
          );
        }
      }
    } else if (!editingId && !nonFood) {
      const nextLiquid = isLiquidGroceryProduct(nextName, effectiveCategory);
      setUnit((prev) =>
        isPieceUnit(prev) ? prev : nextLiquid ? '1 L' : isLiquidUnit(prev) ? '1 kg' : prev
      );
      if (!looseManuallyPicked) {
        setLoose(
          !nextLiquid &&
            canCategoryUseLooseSwitch(effectiveCategory) &&
            isWeighableLooseItem({
              name: nextName,
              category: effectiveCategory,
              nonFood: false,
            })
        );
      }
    } else if (!editingId && nonFood && !looseManuallyPicked) {
      setLoose(false);
    }
  }

  function openNewForm() {
    clearFormCloseTimer();
    setFormIsClosing(false);
    resetForm();
    formOpenedAtRef.current = Date.now();
    sawPointerDownInFormRef.current = false;
    setFormFocusTarget('none');
    setFormPlayEnterAnim(true);
    setShowForm(true);
  }

  function openNewFormWithPrefill(prefillName: string, quickId?: string, cartId?: string) {
    clearFormCloseTimer();
    setFormIsClosing(false);
    resetForm();
    formOpenedAtRef.current = Date.now();
    sawPointerDownInFormRef.current = false;
    const quickSource = quickId
      ? localListRef.current.quickItems.find((q) => q.id === quickId)
      : undefined;
    const cartSource = cartId
      ? sanitizeCartGroceryItems(localListRef.current.cartItems).find((c) => c.id === cartId)
      : undefined;
    if (quickId) setPromotingQuickId(quickId);
    if (cartSource) {
      setPromotingCartId(cartSource.id);
      setInShoppingList(false);
    }
    const cleaned = formatGroceryProductName(prefillName);
    if (cleaned) {
      handleNameChange(cleaned);
    }
    const metaSource = quickSource ?? cartSource?.quickItem ?? cartSource;
    if (metaSource?.nonFood) {
      setNonFood(true);
      setLoose(false);
      setVisibleNonFoodSupermarkets([]);
      const qPlace = metaSource.buyPlace ? formatCustomPlaceName(metaSource.buyPlace) : '';
      if (qPlace && qPlace.toLowerCase() !== 'dove capita') {
        setCustomStoreRows([
          {
            place: qPlace,
            measurePrice: '',
            piecePrice: '',
            packGrams: '',
            packOrigin: 'none',
            autoMeasure: false,
            autoPiece: false,
          },
        ]);
      }
      setUnit('al pezzo');
    } else if (metaSource && typeof metaSource.loose === 'boolean') {
      setLoose(metaSource.loose);
      setLooseManuallyPicked(true);
    } else if (cartSource?.buyPlace) {
      const cPlace = formatCustomPlaceName(cartSource.buyPlace);
      if (cPlace && cPlace.toLowerCase() !== 'dove capita') {
        setCustomStoreRows([
          {
            place: cPlace,
            measurePrice: '',
            piecePrice: '',
            packGrams: '',
            packOrigin: 'none',
            autoMeasure: false,
            autoPiece: false,
          },
        ]);
      }
    }
    if (quickId) {
      const quickQty = localListRef.current.quantities?.[quickId];
      const quickPieces = localListRef.current.pieceCounts?.[quickId];
      const quickWeighed = localListRef.current.weighedPrices?.[quickId];
      if (quickQty !== undefined && quickQty > 0) {
        const cleanQty = Math.round(quickQty * 1000) / 1000;
        const quickIsLiq = quickSource
          ? isLiquidGroceryProduct(quickSource.name, quickSource.category)
          : isLiquidGroceryProduct(cleaned);
        setListQtyInput(String(cleanQty));
        setListLooseWeightInput(formatWeightInputFromKg(cleanQty, quickIsLiq));
      }
      if (quickPieces !== undefined && quickPieces >= 1) {
        setListLoosePiecesInput(String(quickPieces));
      }
      if (quickWeighed !== undefined && quickWeighed > 0) {
        setListLoosePriceInput(quickWeighed.toFixed(2));
      }
    }
    setFormFocusTarget('none');
    setFormPlayEnterAnim(true);
    setShowForm(true);
  }

  function applyMatrixFieldsFromSource(
    src: Pick<
      GroceryProductVariant,
      'unit' | 'packKg' | 'packKgByStore' | 'priceIns' | 'priceMd' | 'priceConad' | 'buyPlace' | 'pricePlace' | 'placePrices'
    >,
    opts: {
      prodName: string;
      prodCategory: string;
      isNonFoodMode: boolean;
      fallbackUnit: string;
    }
  ) {
    const rawUnit = src.unit || opts.fallbackUnit || '1 kg';
    const itemIsLiquid =
      isLiquidGroceryProduct(opts.prodName, opts.prodCategory) || isLiquidUnit(rawUnit);
    const itemIsPiece = isPieceUnit(rawUnit);
    setUnit(
      itemIsPiece
        ? 'al pezzo'
        : itemIsLiquid && isDefaultMeasureUnit(rawUnit)
          ? '1 L'
          : isDefaultKgUnit(rawUnit)
            ? '1 kg'
            : rawUnit.trim()
    );
    const insStr = src.priceIns !== null ? src.priceIns.toFixed(2) : '';
    const mdStr = src.priceMd !== null ? src.priceMd.toFixed(2) : '';
    const conadStr = src.priceConad !== null ? src.priceConad.toFixed(2) : '';

    if (itemIsPiece || opts.isNonFoodMode) {
      setPackGramsByStore({ ins: '', md: '', conad: '' });
      setPackOriginByStore({ ins: 'none', md: 'none', conad: 'none' });
      setMeasurePrices({ ins: '', md: '', conad: '' });
      setPiecePrices({ ins: insStr, md: mdStr, conad: conadStr });
      setAutoMeasureStores({ ins: false, md: false, conad: false });
      setAutoPieceStores({ ins: false, md: false, conad: false });
    } else {
      const dummyProd = {
        unit: rawUnit,
        packKg: src.packKg,
        packKgByStore: src.packKgByStore,
      };
      const packIns = isDefaultMeasureUnit(rawUnit) ? getStorePackKg(dummyProd, 'ins') : null;
      const packMd = isDefaultMeasureUnit(rawUnit) ? getStorePackKg(dummyProd, 'md') : null;
      const packConad = isDefaultMeasureUnit(rawUnit) ? getStorePackKg(dummyProd, 'conad') : null;
      setPackGramsByStore({
        ins: packIns !== null ? formatWeightInputFromKg(packIns, itemIsLiquid) : '',
        md: packMd !== null ? formatWeightInputFromKg(packMd, itemIsLiquid) : '',
        conad: packConad !== null ? formatWeightInputFromKg(packConad, itemIsLiquid) : '',
      });
      setPackOriginByStore({
        ins: packIns !== null ? 'manual' : 'none',
        md: packMd !== null ? 'manual' : 'none',
        conad: packConad !== null ? 'manual' : 'none',
      });
      setMeasurePrices({ ins: insStr, md: mdStr, conad: conadStr });
      setAutoMeasureStores({ ins: false, md: false, conad: false });
      setPiecePrices({
        ins:
          src.priceIns !== null && packIns !== null
            ? formatDecimalInput(src.priceIns * packIns)
            : '',
        md:
          src.priceMd !== null && packMd !== null
            ? formatDecimalInput(src.priceMd * packMd)
            : '',
        conad:
          src.priceConad !== null && packConad !== null
            ? formatDecimalInput(src.priceConad * packConad)
            : '',
      });
      setAutoPieceStores({
        ins: src.priceIns !== null && packIns !== null,
        md: src.priceMd !== null && packMd !== null,
        conad: src.priceConad !== null && packConad !== null,
      });
    }

    const initialVisibleNonFoodSupermarkets: SupermarketId[] = [];
    if (opts.isNonFoodMode) {
      if (src.priceIns !== null) initialVisibleNonFoodSupermarkets.push('ins');
      if (src.priceConad !== null) initialVisibleNonFoodSupermarkets.push('conad');
      if (src.priceMd !== null) initialVisibleNonFoodSupermarkets.push('md');
    }
    setVisibleNonFoodSupermarkets(initialVisibleNonFoodSupermarkets);

    const existingPlacePrices = getGroceryPlacePrices(src);
    const cleanedItemBuyPlace =
      src.buyPlace && src.buyPlace.trim().toLowerCase() !== 'dove capita'
        ? formatCustomPlaceName(src.buyPlace)
        : '';
    const loadedCustomRows: ModalCustomStoreRow[] = [];
    const seenCustomKeys = new Set<string>();
    const usePieceColumn = itemIsPiece || opts.isNonFoodMode;
    for (const pp of existingPlacePrices) {
      const formattedPlace = formatCustomPlaceName(pp.place);
      if (!formattedPlace) continue;
      const k = formattedPlace.toLowerCase();
      if (seenCustomKeys.has(k)) continue;
      seenCustomKeys.add(k);
      const priceText = pp.price.toFixed(2);
      loadedCustomRows.push({
        place: formattedPlace,
        measurePrice: usePieceColumn ? '' : priceText,
        piecePrice: usePieceColumn ? priceText : '',
        packGrams: '',
        packOrigin: 'none',
        autoMeasure: false,
        autoPiece: false,
      });
    }
    if (cleanedItemBuyPlace && !seenCustomKeys.has(cleanedItemBuyPlace.toLowerCase())) {
      const fallbackPriceText =
        src.pricePlace !== null && src.pricePlace !== undefined
          ? src.pricePlace.toFixed(2)
          : '';
      loadedCustomRows.push({
        place: cleanedItemBuyPlace,
        measurePrice: usePieceColumn ? '' : fallbackPriceText,
        piecePrice: usePieceColumn ? fallbackPriceText : '',
        packGrams: '',
        packOrigin: 'none',
        autoMeasure: false,
        autoPiece: false,
      });
    }
    setCustomStoreRows(sortCustomStoreRows(loadedCustomRows));
  }

  function extractMatrixSnapshot() {
    const inferred = inferGroceryCategory(name);
    const finalCategory = categoryManuallyPicked
      ? category.trim() || inferred || 'Casa & Altro'
      : inferred || 'Casa & Altro';
    const rawUnit = unit.trim() || '1 kg';
    const isLiquidTarget =
      !nonFood && (isLiquidGroceryProduct(name, finalCategory) || isLiquidUnit(rawUnit));
    const rawStorePacks = !nonFood
      ? {
          ins: parseSmartMeasureToBaseUnit(packGramsByStore.ins),
          md: parseSmartMeasureToBaseUnit(packGramsByStore.md),
          conad: parseSmartMeasureToBaseUnit(packGramsByStore.conad),
        }
      : { ins: null, md: null, conad: null };
    const isLooseTarget =
      !nonFood &&
      !isLiquidTarget &&
      canCategoryUseLooseSwitch(finalCategory) &&
      loose;
    const storePacks = isLooseTarget ? { ins: null, md: null, conad: null } : rawStorePacks;

    const pendingNewPlace = addingStoreOpen ? formatCustomPlaceName(newStoreName) : '';
    const effectiveCustomRows = sortCustomStoreRows(
      pendingNewPlace &&
        pendingNewPlace.toLowerCase() !== 'dove capita' &&
        !['ins', "in's", 'md', 'conad'].includes(pendingNewPlace.toLowerCase()) &&
        !customStoreRows.some((r) => r.place.toLowerCase() === pendingNewPlace.toLowerCase())
        ? [
            ...customStoreRows,
            {
              place: pendingNewPlace,
              measurePrice: '',
              piecePrice: '',
              packGrams: '',
              packOrigin: 'none' as const,
              autoMeasure: false,
              autoPiece: false,
            },
          ]
        : customStoreRows
    );

    const anyMeasureFilled =
      (['ins', 'md', 'conad'] as SupermarketId[]).some(
        (sid) => parseOptionalPrice(measurePrices[sid]) !== null
      ) ||
      effectiveCustomRows.some((r) => parseOptionalPrice(r.measurePrice) !== null);
    const anyWeightFilled =
      (['ins', 'md', 'conad'] as SupermarketId[]).some((sid) => storePacks[sid] !== null) ||
      (!isLooseTarget &&
        effectiveCustomRows.some((r) => parseSmartMeasureToBaseUnit(r.packGrams) !== null));
    const anyPieceFilled =
      !isLooseTarget &&
      ((['ins', 'md', 'conad'] as SupermarketId[]).some(
        (sid) => parseOptionalPrice(piecePrices[sid]) !== null
      ) ||
        effectiveCustomRows.some((r) => parseOptionalPrice(r.piecePrice) !== null));
    const isCustomLegacyUnit = !isDefaultMeasureUnit(rawUnit) && !isPieceUnit(rawUnit);

    const nextUnit = nonFood
      ? rawUnit
      : isLooseTarget
        ? '1 kg'
        : isCustomLegacyUnit
          ? rawUnit
          : !isLooseTarget && !anyMeasureFilled && !anyWeightFilled && anyPieceFilled
            ? 'al pezzo'
            : isLiquidTarget
              ? '1 L'
              : '1 kg';

    const resolvedPlaceEntries: GroceryPlacePrice[] = [];
    for (const row of effectiveCustomRows) {
      let resolvedPrice: number | null = null;
      if (nonFood || isPieceUnit(nextUnit)) {
        resolvedPrice =
          parseOptionalPrice(row.piecePrice) ?? parseOptionalPrice(row.measurePrice);
      } else if (isLooseTarget) {
        resolvedPrice = parseOptionalPrice(row.measurePrice);
      } else {
        const m = parseOptionalPrice(row.measurePrice);
        if (m !== null) {
          resolvedPrice = m;
        } else {
          const p = parseOptionalPrice(row.piecePrice);
          const kg = parseSmartMeasureToBaseUnit(row.packGrams);
          if (p !== null && kg !== null && kg > 0) {
            resolvedPrice = Math.round((p / kg) * 100) / 100;
          } else if (p !== null) {
            resolvedPrice = p;
          }
        }
      }
      if (resolvedPrice !== null) {
        resolvedPlaceEntries.push({
          place: formatCustomPlaceName(row.place),
          price: resolvedPrice,
        });
      }
    }
    const nextPlacePrices = sanitizeGroceryPlacePrices(resolvedPlaceEntries);
    const nextPrimaryPlace =
      nextPlacePrices[0]?.place ||
      effectiveCustomRows[0]?.place ||
      (nonFood ? 'Dove capita' : undefined);
    const nextPrimaryPricePlace = nextPlacePrices[0]?.price ?? null;

    const allowPacks = !nonFood && isDefaultMeasureUnit(nextUnit);
    const cleanByStore = allowPacks
      ? sanitizePackKgByStore({
          ins: storePacks.ins,
          md: storePacks.md,
          conad: storePacks.conad,
        })
      : undefined;
    const storePackValues = cleanByStore ? Object.values(cleanByStore) : [];
    const allThreeSamePack = storePackValues.length === 3 && new Set(storePackValues).size === 1;
    const nextPackKg = allThreeSamePack ? storePackValues[0] : null;
    const nextPackKgByStore = cleanByStore && !allThreeSamePack ? cleanByStore : undefined;

    const resolveSubmitPrice = (sid: SupermarketId): number | null => {
      if (nonFood) {
        return parseOptionalPrice(piecePrices[sid]) ?? parseOptionalPrice(measurePrices[sid]);
      }
      if (isPieceUnit(nextUnit)) {
        return parseOptionalPrice(piecePrices[sid]);
      }
      const m = parseOptionalPrice(measurePrices[sid]);
      if (m !== null) return m;
      const p = parseOptionalPrice(piecePrices[sid]);
      const kg = storePacks[sid];
      if (p !== null && kg !== null && kg > 0) {
        return Math.round((p / kg) * 100) / 100;
      }
      return null;
    };

    const resolvedStorePacks = allowPacks ? storePacks : { ins: null, md: null, conad: null };

    return {
      finalCategory,
      isLiquidTarget,
      isLooseTarget,
      nextUnit,
      nextPackKg,
      nextPackKgByStore,
      storePacks: resolvedStorePacks,
      effectiveCustomRows,
      priceIns: resolveSubmitPrice('ins'),
      priceMd: resolveSubmitPrice('md'),
      priceConad: resolveSubmitPrice('conad'),
      nextPrimaryPlace,
      nextPrimaryPricePlace,
      nextPlacePrices,
    };
  }

  function resolveModalOptionToken(
    variants: Array<{ id: string }>,
    formats: Array<{ id: string }>,
    variantId: string | null,
    formatId: string | null
  ): string | null {
    const effVid =
      variants.length > 0
        ? (variants.find((v) => v.id === variantId)?.id ?? variants[0].id)
        : null;
    const effFid =
      formats.length > 0
        ? (formats.find((f) => f.id === formatId)?.id ?? formats[0].id)
        : null;
    return buildOptionSelectionToken(effVid, effFid) ?? null;
  }

  function resolveModalActiveOptionToken(
    variants: Array<{ id: string }>,
    formats: Array<{ id: string }>,
    variantId: string | null,
    formatId: string | null,
    selectedListIds: string[] = []
  ): string | null {
    const effVid =
      variants.length > 0
        ? (variants.find((v) => v.id === variantId)?.id ?? variants[0].id)
        : null;
    if (formats.length > 0 && formatId) {
      const matchedFmt = formats.find((f) => f.id === formatId);
      if (matchedFmt) {
        return buildOptionSelectionToken(effVid, matchedFmt.id) ?? null;
      }
    }
    if (formats.length >= 2 && formatId === null && selectedListIds.length > 0) {
      const validFmtIds = new Set(formats.map((f) => f.id));
      const matchedListTok = selectedListIds.find((tok) => {
        const p = parseOptionSelectionToken(tok);
        if (effVid !== null) {
          return p.variantId === effVid && (p.formatId ? validFmtIds.has(p.formatId) : false);
        }
        return p.variantId === null && (p.formatId ? validFmtIds.has(p.formatId) : false);
      });
      if (matchedListTok) return matchedListTok;
    }
    return resolveModalOptionToken(variants, formats, effVid, formatId);
  }

  function resolvePreferredOptionTokenForVariant(
    product: GroceryProduct,
    variantId: string | null | undefined
  ): string | null {
    const vars = product.variants ?? [];
    const targetVar =
      vars.length > 0
        ? (variantId ? vars.find((v) => v.id === variantId) : undefined) ?? vars[0]
        : undefined;
    const targetFormats = getVariantFormats(product, targetVar?.id ?? null);
    if (targetVar) {
      if (targetFormats.length === 0) return targetVar.id;
      if (targetFormats.length === 1) {
        return buildOptionSelectionToken(targetVar.id, targetFormats[0].id) ?? targetVar.id;
      }
      const bestRes = resolveBestFormatEntriesForVariant(product, targetVar.id);
      const bestCandidates = [
        bestRes.superBest.ins,
        bestRes.superBest.conad,
        bestRes.superBest.md,
        ...bestRes.customBest.filter((cb) => cb.price !== null),
      ].filter((x): x is NonNullable<typeof x> => Boolean(x));
      bestCandidates.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
      const winningFmtId = bestCandidates[0]?.formatId ?? targetFormats[0].id;
      return buildOptionSelectionToken(targetVar.id, winningFmtId) ?? targetVar.id;
    }
    if (targetFormats.length === 0) return null;
    if (targetFormats.length === 1) {
      return buildOptionSelectionToken(null, targetFormats[0].id) ?? null;
    }
    const bestRes = resolveBestFormatEntriesForVariant(product, null);
    const bestCandidates = [
      bestRes.superBest.ins,
      bestRes.superBest.conad,
      bestRes.superBest.md,
      ...bestRes.customBest.filter((cb) => cb.price !== null),
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));
    bestCandidates.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    const winningFmtId = bestCandidates[0]?.formatId ?? targetFormats[0].id;
    return buildOptionSelectionToken(null, winningFmtId) ?? null;
  }

  function applyPendingFlavorRename(
    baseVariants: GroceryProductVariant[]
  ): GroceryProductVariant[] {
    if (!renamingFlavorId) return baseVariants;
    const clean = renamingFlavorDraft.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean) return baseVariants;
    const formatted = clean.charAt(0).toUpperCase() + clean.slice(1);
    const hasCollision = baseVariants.some(
      (v) => v.id !== renamingFlavorId && v.label.toLowerCase() === formatted.toLowerCase()
    );
    if (hasCollision) return baseVariants;
    return baseVariants.map((v) => (v.id === renamingFlavorId ? { ...v, label: formatted } : v));
  }

  function buildVariantFormatPriceFromSnapshot(
    snap: ReturnType<typeof extractMatrixSnapshot>
  ): GroceryVariantFormatPrice {
    return {
      unit: snap.nextUnit,
      ...(snap.nextPackKg !== null && !snap.nextPackKgByStore ? { packKg: snap.nextPackKg } : {}),
      ...(snap.nextPackKgByStore ? { packKgByStore: snap.nextPackKgByStore } : {}),
      priceIns: snap.priceIns,
      priceMd: snap.priceMd,
      priceConad: snap.priceConad,
      ...(snap.nextPrimaryPlace ? { buyPlace: snap.nextPrimaryPlace } : {}),
      ...(snap.nextPrimaryPricePlace !== null ? { pricePlace: snap.nextPrimaryPricePlace } : {}),
      ...(snap.nextPlacePrices.length > 0 ? { placePrices: snap.nextPlacePrices } : {}),
    };
  }

  function extractMatrixEntryFromOption(
    opt: Pick<
      GroceryVariantFormatPrice,
      'unit' | 'packKg' | 'packKgByStore' | 'priceIns' | 'priceMd' | 'priceConad' | 'buyPlace' | 'pricePlace' | 'placePrices'
    >,
    fallbackUnit = '1 kg'
  ): GroceryVariantFormatPrice {
    return {
      unit: opt.unit || fallbackUnit,
      ...(opt.packKg !== undefined ? { packKg: opt.packKg } : {}),
      ...(opt.packKgByStore ? { packKgByStore: opt.packKgByStore } : {}),
      priceIns: opt.priceIns,
      priceMd: opt.priceMd,
      priceConad: opt.priceConad,
      ...(opt.buyPlace ? { buyPlace: opt.buyPlace } : {}),
      ...(opt.pricePlace !== undefined && opt.pricePlace !== null ? { pricePlace: opt.pricePlace } : {}),
      ...(opt.placePrices && opt.placePrices.length > 0 ? { placePrices: opt.placePrices } : {}),
    };
  }

  function mergeActiveMatrixIntoOptions(
    baseVariants: GroceryProductVariant[],
    _baseFormats: GroceryProductFormat[]
  ): {
    variants: GroceryProductVariant[];
    formats: GroceryProductFormat[];
    collapsedStandaloneCarrier?: GroceryVariantFormatPrice;
  } {
    const withVarRename = applyPendingFlavorRename(baseVariants);
    const snap = extractMatrixSnapshot();
    const matrixEntry = buildVariantFormatPriceFromSnapshot(snap);

    if (withVarRename.length > 0) {
      const targetVarId =
        activeFormVariantId && withVarRename.some((v) => v.id === activeFormVariantId)
          ? activeFormVariantId
          : withVarRename[0].id;
      const nextVariants = withVarRename.map((v) =>
        v.id === targetVarId
          ? {
              ...v,
              unit: matrixEntry.unit,
              packKg: matrixEntry.packKg,
              packKgByStore: matrixEntry.packKgByStore,
              priceIns: matrixEntry.priceIns,
              priceMd: matrixEntry.priceMd,
              priceConad: matrixEntry.priceConad,
              buyPlace: matrixEntry.buyPlace,
              pricePlace: matrixEntry.pricePlace,
              placePrices: matrixEntry.placePrices,
              formats: [],
              formatPrices: undefined,
            }
          : v
      );
      const cleanVariants = sanitizeGroceryProductVariants(
        nextVariants,
        nonFood,
        snap.isLooseTarget,
        snap.nextUnit,
        null,
        name.trim()
      );
      return { variants: cleanVariants, formats: [] };
    }

    return { variants: [], formats: [] };
  }

  function getModalMatrixSource(
    variants: GroceryProductVariant[],
    formats: GroceryProductFormat[],
    variantId: string | null,
    formatId: string | null
  ): GroceryVariantFormatPrice | null {
    if (variants.length > 0) {
      const v = variants.find((x) => x.id === variantId) ?? variants[0];
      const vFormats = Array.isArray(v.formats) ? v.formats : formats;
      if (vFormats.length > 0) {
        const f = vFormats.find((x) => x.id === formatId) ?? vFormats[0];
        const fp = v.formatPrices?.[f.id];
        if (fp) {
          return {
            ...fp,
            unit: fp.unit || f.unit || v.unit || unit || '1 kg',
            ...(fp.packKg === undefined && !fp.packKgByStore && f.packKg !== undefined
              ? { packKg: f.packKg }
              : {}),
            ...(fp.packKg === undefined && !fp.packKgByStore && f.packKgByStore
              ? { packKgByStore: f.packKgByStore }
              : {}),
          };
        }
        return {
          unit: f.unit || v.unit || unit || '1 kg',
          ...(f.packKg !== undefined ? { packKg: f.packKg } : {}),
          ...(f.packKgByStore ? { packKgByStore: f.packKgByStore } : {}),
          priceIns: null,
          priceMd: null,
          priceConad: null,
        };
      }
      return v;
    }
    if (formats.length > 0) {
      return formats.find((x) => x.id === formatId) ?? formats[0];
    }
    return null;
  }

  function startRenamingFormVariant(variant: GroceryProductVariant) {
    triggerHaptic('selection');
    flushSync(() => {
      setAddingFlavorOpen(false);
      setNewFlavorDraft('');
      setRenamingFlavorId(variant.id);
      setRenamingFlavorDraft(variant.label);
    });
    const input = renameFlavorInputRef.current;
    if (input) {
      try {
        input.focus({ preventScroll: true });
      } catch {
        input.focus();
      }
      input.select();
      scheduleKeyboardScrollIntoView(input, { force: true });
    }
  }

  function blurActiveFormInput() {
    lastOtherFormInputRef.current = null;
    setIsEditingModalName(false);
    if (typeof document === 'undefined') return;
    const active = document.activeElement;
    if (
      active instanceof HTMLElement &&
      formSheetRef.current?.contains(active) &&
      typeof active.blur === 'function'
    ) {
      active.blur();
    }
  }

  function handleCommitRenameFormVariant() {
    if (!renamingFlavorId) return;
    const clean = renamingFlavorDraft.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean) {
      blurActiveFormInput();
      setRenamingFlavorId(null);
      setRenamingFlavorDraft('');
      return;
    }
    const formatted = clean.charAt(0).toUpperCase() + clean.slice(1);
    const hasCollision = formVariants.some(
      (v) => v.id !== renamingFlavorId && v.label.toLowerCase() === formatted.toLowerCase()
    );
    if (hasCollision) return;
    triggerHaptic('selection');
    blurActiveFormInput();
    setFormVariants((prev) =>
      prev.map((v) => (v.id === renamingFlavorId ? { ...v, label: formatted } : v))
    );
    setRenamingFlavorId(null);
    setRenamingFlavorDraft('');
  }

  function parseFormNormalQty(raw: string): number {
    const clean = raw.trim().replace(',', '.').replace(/[^0-9.]/g, '');
    if (!clean) return 1;
    const num = Number.parseFloat(clean);
    if (!Number.isFinite(num) || num <= 0) return 1;
    return Math.min(99, Math.round(num * 1000) / 1000);
  }

  function snapshotFormVariantQtyInputs(): Record<string, string> {
    let activeToken: string | null = null;
    if (variantDisplayMode === 'separate' && formVariants.length > 0 && activeFormVariantId) {
      const existingTok = formVariantListIds.find(
        (tok) => parseOptionSelectionToken(tok).variantId === activeFormVariantId
      );
      if (existingTok) {
        activeToken = existingTok;
      } else {
        const draftProd: GroceryProduct = {
          id: editingId || 'tmp',
          name: name.trim() || 'tmp',
          category: 'Dispensa',
          unit,
          priceIns: null,
          priceMd: null,
          priceConad: null,
          inShoppingList: false,
          variants: formVariants,
          activeVariantId: activeFormVariantId,
        };
        activeToken = resolvePreferredOptionTokenForVariant(draftProd, activeFormVariantId);
      }
    } else {
      activeToken = resolveModalActiveOptionToken(
        formVariants,
        [],
        activeFormVariantId,
        null,
        formVariantListIds
      );
    }
    if (!activeToken) return { ...formVariantQtyInputs };
    const isModalLooseActive =
      !nonFood &&
      !(isLiquidGroceryProduct(name, category) || isLiquidUnit(unit)) &&
      canCategoryUseLooseSwitch(category) &&
      loose;
    const syncedQtyStr = isModalLooseActive
      ? (() => {
          const parsedLoose = parseSmartMeasureToBaseUnit(listLooseWeightInput);
          return parsedLoose !== null && parsedLoose > 0
            ? String(Math.round(parsedLoose * 1000) / 1000)
            : '';
        })()
      : listQtyInput;
    return { ...formVariantQtyInputs, [activeToken]: syncedQtyStr };
  }

  function keepFocusedFormFieldVisibleAfterSwitch(prevActive: HTMLElement | null) {
    if (!prevActive || typeof window === 'undefined') return;
    window.requestAnimationFrame(() => {
      if (!prevActive.isConnected || document.activeElement !== prevActive) return;
      const vv = window.visualViewport;
      if (vv && window.innerHeight - vv.height > 90) {
        scrollElementIntoVisualViewport(prevActive, {
          behavior: 'auto',
          predictKeyboard: false,
        });
      }
    });
  }

  function handleSelectFormVariant(variantId: string) {
    if (variantId === activeFormVariantId) return;
    const prevActive =
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      formSheetRef.current?.contains(document.activeElement)
        ? document.activeElement
        : null;
    const { variants: mergedVariants } =
      mergeActiveMatrixIntoOptions(formVariants, []);
    const targetVar = mergedVariants.find((v) => v.id === variantId);
    if (!targetVar) return;
    const nextQtyDrafts = snapshotFormVariantQtyInputs();
    const resolveVariantReadSource = (v: GroceryProductVariant): GroceryVariantFormatPrice => {
      const hasOwn =
        v.priceIns !== null ||
        v.priceMd !== null ||
        v.priceConad !== null ||
        Boolean(v.buyPlace?.trim()) ||
        (v.placePrices?.length ?? 0) > 0;
      const legacyFmts = getVariantFormats({ variants: [v] }, v.id);
      if (!hasOwn && legacyFmts.length > 0) {
        const bestView = resolveGroceryProductBestFormatsView(
          {
            id: editingId || '',
            name: formatGroceryProductName(name),
            category,
            unit: unit || '1 kg',
            nonFood,
            loose,
            priceIns: null,
            priceMd: null,
            priceConad: null,
            inShoppingList: false,
            variants: [v],
          },
          v.id
        );
        return extractMatrixEntryFromOption(bestView, unit || '1 kg');
      }
      return extractMatrixEntryFromOption(v, unit || '1 kg');
    };
    const nextToken = resolveModalActiveOptionToken(
      mergedVariants,
      [],
      targetVar.id,
      null,
      formVariantListIds
    );
    const matrixSource = resolveVariantReadSource(targetVar);
    triggerHaptic('selection');
    setFormVariants(mergedVariants);
    setActiveFormVariantId(targetVar.id);
    setFormVariantQtyInputs(nextQtyDrafts);
    const rawNextQtyDraft = nextToken ? (nextQtyDrafts[nextToken] ?? '') : '';
    setListQtyInput(rawNextQtyDraft || '1');
    if (loose) {
      const cleanLoose = rawNextQtyDraft.trim().replace(',', '.').replace(/[^0-9.]/g, '');
      const parsedLooseNum = cleanLoose ? Number.parseFloat(cleanLoose) : Number.NaN;
      const nextIsLiq = isLiquidGroceryProduct(name, category) || isLiquidUnit(unit);
      setListLooseWeightInput(
        Number.isFinite(parsedLooseNum) && parsedLooseNum > 0
          ? formatWeightInputFromKg(Math.min(99, Math.round(parsedLooseNum * 1000) / 1000), nextIsLiq)
          : ''
      );
      setLooseStepperDraft(null);
    }
    setAddingFlavorOpen(false);
    setRenamingFlavorId(null);
    setRenamingFlavorDraft('');
    applyMatrixFieldsFromSource(matrixSource, {
      prodName: name,
      prodCategory: category,
      isNonFoodMode: nonFood,
      fallbackUnit: unit || '1 kg',
    });
    keepFocusedFormFieldVisibleAfterSwitch(prevActive);
  }

  function handleAddFormVariant(rawLabel: string) {
    const clean = rawLabel.replace(/\s+/g, ' ').trim().slice(0, 40);
    if (!clean) return;
    const formattedLabel = clean.charAt(0).toUpperCase() + clean.slice(1);
    const { variants: mergedVariants } =
      mergeActiveMatrixIntoOptions(formVariants, []);
    const nextQtyDrafts = snapshotFormVariantQtyInputs();
    const snap = extractMatrixSnapshot();

    const existing = mergedVariants.find(
      (v) => v.label.toLowerCase() === formattedLabel.toLowerCase()
    );
    if (existing) {
      const nextToken = resolveModalOptionToken(mergedVariants, [], existing.id, null);
      setFormVariants(mergedVariants);
      setActiveFormVariantId(existing.id);
      setFormVariantQtyInputs(nextQtyDrafts);
      setListQtyInput(nextToken ? (nextQtyDrafts[nextToken] ?? '1') : '1');
      setAddingFlavorOpen(false);
      setNewFlavorDraft('');
      const mat = getModalMatrixSource(mergedVariants, [], existing.id, null);
      if (mat) {
        applyMatrixFieldsFromSource(mat, {
          prodName: name,
          prodCategory: category,
          isNonFoodMode: nonFood,
          fallbackUnit: unit || '1 kg',
        });
      }
      return;
    }

    triggerHaptic('selection');
    const isFlourProd = /\bfarin[ae]\b/i.test(name);
    const hasCurrentPrices =
      snap.priceIns !== null ||
      snap.priceMd !== null ||
      snap.priceConad !== null ||
      snap.nextPlacePrices.length > 0 ||
      Boolean(
        packGramsByStore.ins.trim() ||
          packGramsByStore.md.trim() ||
          packGramsByStore.conad.trim()
      );

    if (mergedVariants.length === 0) {
      if (
        !hasCurrentPrices ||
        isClassicVariantLabel(formattedLabel) ||
        (isFlourProd && formattedLabel === '00')
      ) {
        const onlyVar: GroceryProductVariant = {
          id: createGroceryVariantId(formattedLabel),
          label: formattedLabel,
          ...buildVariantFormatPriceFromSnapshot(snap),
          formats: [],
        };
        const cleanList = sanitizeGroceryProductVariants(
          [onlyVar],
          nonFood,
          snap.isLooseTarget,
          onlyVar.unit || snap.nextUnit,
          undefined,
          name.trim()
        );
        const createdOnlyVar = cleanList[0] ?? onlyVar;
        setFormVariants(cleanList);
        setActiveFormVariantId(createdOnlyVar.id);
        setFormVariantQtyInputs({ [createdOnlyVar.id]: listQtyInput });
        if (inShoppingList) {
          setFormVariantListIds([createdOnlyVar.id]);
        }
        setAddingFlavorOpen(false);
        setNewFlavorDraft('');
        return;
      }

      const firstLabel = /\bcioccolato\b/i.test(`${name} ${notes}`)
        ? 'Cioccolato'
        : isFlourProd
          ? '00'
          : getDefaultClassicVariantLabel(name);
      const firstId = createGroceryVariantId(firstLabel);
      const firstVar: GroceryProductVariant = {
        id: firstId,
        label: firstLabel,
        ...buildVariantFormatPriceFromSnapshot(snap),
        formats: [],
      };
      const secondId = createGroceryVariantId(formattedLabel, [firstId]);
      const secondVar: GroceryProductVariant = {
        id: secondId,
        label: formattedLabel,
        unit: snap.nextUnit,
        priceIns: null,
        priceMd: null,
        priceConad: null,
        formats: [],
      };
      const cleanList = sanitizeGroceryProductVariants(
        [firstVar, secondVar],
        nonFood,
        snap.isLooseTarget,
        snap.nextUnit,
        undefined,
        name.trim()
      );
      const targetAdded =
        cleanList.find((v) => v.label.toLowerCase() === formattedLabel.toLowerCase()) ??
        cleanList[cleanList.length - 1];
      setFormVariants(cleanList);
      setActiveFormVariantId(targetAdded.id);
      setFormVariantQtyInputs({ [cleanList[0].id]: listQtyInput, [targetAdded.id]: '1' });
      setListQtyInput('1');
      if (inShoppingList && formVariantListIds.length === 0) {
        setFormVariantListIds([cleanList[0].id]);
      }
      setAddingFlavorOpen(false);
      setNewFlavorDraft('');
      applyMatrixFieldsFromSource(targetAdded, {
        prodName: name,
        prodCategory: category,
        isNonFoodMode: nonFood,
        fallbackUnit: snap.nextUnit,
      });
      return;
    }

    const usedIds = mergedVariants.map((v) => v.id);
    const newVar: GroceryProductVariant = {
      id: createGroceryVariantId(formattedLabel, usedIds),
      label: formattedLabel,
      unit: snap.nextUnit,
      priceIns: null,
      priceMd: null,
      priceConad: null,
      formats: [],
    };
    const cleanList = sanitizeGroceryProductVariants(
      [...mergedVariants, newVar],
      nonFood,
      snap.isLooseTarget,
      snap.nextUnit,
      null,
      name.trim()
    );
    const addedVar =
      cleanList.find((v) => v.label.toLowerCase() === formattedLabel.toLowerCase()) ??
      cleanList[cleanList.length - 1];
    const nextToken = resolveModalOptionToken(cleanList, [], addedVar.id, null);
    setFormVariants(cleanList);
    setActiveFormVariantId(addedVar.id);
    setFormVariantQtyInputs(nextToken ? { ...nextQtyDrafts, [nextToken]: '1' } : nextQtyDrafts);
    setListQtyInput('1');
    setAddingFlavorOpen(false);
    setNewFlavorDraft('');
    applyMatrixFieldsFromSource(addedVar, {
      prodName: name,
      prodCategory: category,
      isNonFoodMode: nonFood,
      fallbackUnit: snap.nextUnit,
    });
  }

  function handleRemoveFormVariant(variantId: string) {
    const prevActive =
      typeof document !== 'undefined' &&
      document.activeElement instanceof HTMLElement &&
      formSheetRef.current?.contains(document.activeElement)
        ? document.activeElement
        : null;
    const { variants: mergedVariants } =
      mergeActiveMatrixIntoOptions(formVariants, []);
    const remainingVars = mergedVariants.filter((v) => v.id !== variantId);
    const nextQtyDrafts = snapshotFormVariantQtyInputs();
    triggerHaptic('light');
    setRenamingFlavorId(null);
    setRenamingFlavorDraft('');

    const filteredListIds = formVariantListIds.filter((tok) => {
      const p = parseOptionSelectionToken(tok);
      return p.variantId !== variantId;
    });
    const cleanedQtyDrafts: Record<string, string> = {};
    for (const [k, val] of Object.entries(nextQtyDrafts)) {
      const p = parseOptionSelectionToken(k);
      if (p.variantId !== variantId) cleanedQtyDrafts[k] = val;
    }
    setFormVariants(remainingVars);
    setFormVariantListIds(filteredListIds);
    setFormVariantQtyInputs(cleanedQtyDrafts);
    if (remainingVars.length > 0) {
      const nextVar =
        activeFormVariantId === variantId
          ? remainingVars[0]
          : remainingVars.find((v) => v.id === activeFormVariantId) ?? remainingVars[0];
      const nextTok = resolveModalOptionToken(remainingVars, [], nextVar.id, null);
      setActiveFormVariantId(nextVar.id);
      if (activeFormVariantId === variantId) {
        setListQtyInput(nextTok ? (cleanedQtyDrafts[nextTok] ?? '1') : '1');
      }
      const mat = getModalMatrixSource(remainingVars, [], nextVar.id, null);
      if (mat) {
        applyMatrixFieldsFromSource(mat, {
          prodName: name,
          prodCategory: category,
          isNonFoodMode: nonFood,
          fallbackUnit: unit || '1 kg',
        });
      }
    } else {
      setActiveFormVariantId(null);
      setListQtyInput('1');
    }
    keepFocusedFormFieldVisibleAfterSwitch(prevActive);
  }

  function openEditForm(
    rawItem: GroceryProduct,
    options?: {
      focusMissingPrice?: boolean;
      initialVariantId?: string;
      initialFormatId?: string;
      skipEnterAnim?: boolean;
      onAfterClose?: (reason: 'dismiss' | 'save' | 'delete') => void;
    }
  ) {
    if (isVirtualBrandGroupId(rawItem.id)) {
      const grp = brandGroupByDisplayId.get(rawItem.id);
      if (!grp || grp.members.length === 0) return;
      rawItem = grp.members[0].product;
    }
    const item = products.find((p) => p.id === rawItem.id) ?? rawItem;
    clearFormCloseTimer();
    formReturnActionRef.current = options?.onAfterClose ?? null;
    setPendingBrandSwitch(null);
    pendingSwitchAfterSaveRef.current = null;
    setAddingBrandOpen(false);
    setNewBrandDraft('');
    setRenamingBrandOpen(false);
    setRenamingBrandDraft('');
    setCreatingBrandSaving(false);
    setBrandAddNotice(null);
    setFormIsClosing(false);
    lastOtherFormInputRef.current = null;
    formOpenedAtRef.current = Date.now();
    sawPointerDownInFormRef.current = false;
    setEditBaseline(null);
    const normalizedCat = normalizeGroceryCategory(item.category);
    const hasSupermarketPrices =
      item.priceIns !== null || item.priceMd !== null || item.priceConad !== null;
    const defaultNonFood =
      Boolean(item.nonFood) || (normalizedCat === 'Casa & Altro' && !hasSupermarketPrices);

    setEditingId(item.id);
    setPromotingQuickId(null);
    setPromotingCartId(null);
    setName(item.name);
    setCategory(normalizedCat);
    setCategoryManuallyPicked(true);
    setCategoryAutoDetected(false);

    const rawRootFormats = sanitizeGroceryProductFormats(
      item.formats,
      defaultNonFood,
      item.loose,
      item.unit
    );
    const validRootFormatIds =
      rawRootFormats.length > 0 ? new Set(rawRootFormats.map((f) => f.id)) : null;
    const rawVariants = sanitizeGroceryProductVariants(
      item.variants,
      defaultNonFood,
      item.loose,
      item.unit,
      validRootFormatIds,
      item.name
    );
    const existingVariants: GroceryProductVariant[] = rawVariants.map((v) =>
      Array.isArray(v.formats)
        ? v
        : {
            ...v,
            formats: rawRootFormats.map((f) => ({ ...f })),
          }
    );
    const parsedInitial = parseOptionSelectionToken(options?.initialVariantId);
    const requestedVarId = parsedInitial.variantId ?? options?.initialVariantId;

    const startVariant =
      existingVariants.length > 0
        ? (requestedVarId
            ? existingVariants.find((v) => v.id === requestedVarId)
            : undefined) ??
          (item.activeVariantId
            ? existingVariants.find((v) => v.id === item.activeVariantId)
            : undefined) ??
          existingVariants[0]
        : undefined;
    const existingFormats =
      existingVariants.length > 0 ? (startVariant?.formats ?? []) : rawRootFormats;

    setFormVariants(existingVariants);
    setActiveFormVariantId(startVariant?.id ?? null);

    const normalizedEditProduct: GroceryProduct = {
      ...item,
      variants: existingVariants,
      activeVariantId: startVariant?.id,
      formats: existingVariants.length > 0 ? undefined : existingFormats,
      activeFormatId: undefined,
    };
    const allOptions = listProductValidOptionEntries(normalizedEditProduct);
    const normalizedListTokens = Array.from(
      new Set(
        sanitizeShoppingListIds(localListRef.current.variantSelections?.[item.id] ?? [])
          .map((tok) => findProductOptionEntry(normalizedEditProduct, tok)?.token)
          .filter((x): x is string => Boolean(x))
      )
    );
    setFormVariantListIds(allOptions.length > 0 ? normalizedListTokens : []);
    const initialVarQtyInputs: Record<string, string> = {};
    for (const opt of allOptions) {
      const vQty =
        localListRef.current.variantQuantities?.[buildVariantSelectionKey(item.id, opt.token)];
      if (vQty !== undefined && vQty > 0) {
        initialVarQtyInputs[opt.token] = String(Math.round(vQty * 1000) / 1000);
      }
    }
    setFormVariantQtyInputs(initialVarQtyInputs);
    setAddingFlavorOpen(false);
    setNewFlavorDraft('');
    setRenamingFlavorId(null);
    setRenamingFlavorDraft('');

    const matrixSource =
      existingFormats.length >= 2
        ? resolveGroceryProductBestFormatsView(normalizedEditProduct, startVariant?.id ?? null)
        : existingFormats.length === 1
          ? resolveGroceryProductVariantView(
              normalizedEditProduct,
              startVariant?.id ?? null,
              existingFormats[0].id
            )
          : (getModalMatrixSource(
              existingVariants,
              [],
              startVariant?.id ?? null,
              null
            ) ?? item);
    const itemIsLiquid =
      isLiquidGroceryProduct(item.name, normalizedCat) || isLiquidUnit(matrixSource.unit || item.unit);

    applyMatrixFieldsFromSource(matrixSource, {
      prodName: item.name,
      prodCategory: normalizedCat,
      isNonFoodMode: defaultNonFood,
      fallbackUnit: item.unit,
    });

    const isSeparateExistingVariant = Boolean(
      variantDisplayMode === 'separate' && existingVariants.length > 0 && startVariant
    );
    const startVarTokens =
      isSeparateExistingVariant && startVariant
        ? normalizedListTokens.filter(
            (tok) => parseOptionSelectionToken(tok).variantId === startVariant.id
          )
        : [];
    const legacyFirstVarInList = Boolean(
      isSeparateExistingVariant &&
        startVariant &&
        normalizedListTokens.length === 0 &&
        localIdsSet.has(item.id) &&
        startVariant.id === existingVariants[0]?.id
    );
    setInShoppingList(
      isSeparateExistingVariant
        ? startVarTokens.length > 0 || legacyFirstVarInList
        : localIdsSet.has(item.id)
    );
    const startToken = isSeparateExistingVariant
      ? startVarTokens[0] ??
        (startVariant
          ? resolvePreferredOptionTokenForVariant(normalizedEditProduct, startVariant.id)
          : null)
      : resolveModalActiveOptionToken(
          existingVariants,
          [],
          startVariant?.id ?? null,
          null,
          normalizedListTokens
        );
    const existingListQty = startToken
      ? localListRef.current.variantQuantities?.[buildVariantSelectionKey(item.id, startToken)] ??
        (legacyFirstVarInList ? localListRef.current.quantities?.[item.id] : undefined)
      : localListRef.current.quantities?.[item.id];
    const existingListPieceCount = localListRef.current.pieceCounts?.[item.id];
    const existingListWeighed = localListRef.current.weighedPrices?.[item.id];
    setListQtyInput(
      existingListQty !== undefined && existingListQty > 0
        ? String(Math.round(existingListQty * 1000) / 1000)
        : '1'
    );
    setListLooseWeightInput(
      existingListQty !== undefined && existingListQty > 0 && !isPieceUnit(matrixSource.unit || item.unit)
        ? formatWeightInputFromKg(existingListQty, itemIsLiquid)
        : ''
    );
    setLooseStepperDraft(null);
    setListLoosePiecesInput(
      existingListPieceCount !== undefined && existingListPieceCount >= 1
        ? String(existingListPieceCount)
        : ''
    );
    setListLoosePriceInput(
      existingListWeighed !== undefined && existingListWeighed > 0
        ? existingListWeighed.toFixed(2)
        : ''
    );
    setNonFood(defaultNonFood);
    setNonFoodManuallyPicked(Boolean(item.nonFood));
    setLoose(
      !defaultNonFood &&
        !itemIsLiquid &&
        canCategoryUseLooseSwitch(normalizedCat) &&
        isWeighableLooseItem(item)
    );
    setLooseManuallyPicked(typeof item.loose === 'boolean');
    setAddingStoreOpen(false);
    setNewStoreName('');
    pendingCustomStoreFocusRef.current = null;
    pendingSupermarketFocusRef.current = null;
    setNotes(item.notes || '');
    setPackSize(defaultNonFood ? item.packSize || '' : '');
    setGroupName(item.groupName || '');
    setBrand(item.brand || '');
    setPhotoDataUrl(item.photoDataUrl);
    setPhotoLoading(false);
    setPhotoError(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
    setFormFocusTarget('none');
    setIsEditingModalName(false);
    setFormPlayEnterAnim(!options?.skipEnterAnim);
    setShowForm(true);
  }

  async function handlePhotoFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError(null);
    setPhotoLoading(true);
    try {
      const compressed = await compressGroceryPhotoToDataUrl(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Errore caricamento foto.');
    } finally {
      setPhotoLoading(false);
    }
  }

  function sanitizePlaceName(raw: string): string {
    return raw.replace(/[|:;=]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  }

  function formatCustomPlaceName(raw: string): string {
    const cleaned = sanitizePlaceName(raw);
    if (!cleaned) return '';
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  function addCustomStoreRow(rawPlace: string) {
    const cleaned = formatCustomPlaceName(rawPlace);
    if (!cleaned || cleaned.toLowerCase() === 'dove capita') return;
    const low = cleaned.toLowerCase();

    const activateOrFocusSupermarket = (
      sid: SupermarketId,
      ref: React.RefObject<HTMLInputElement | null>
    ) => {
      triggerHaptic('selection');
      setAddingStoreOpen(false);
      setNewStoreName('');
      if (nonFood && !visibleNonFoodSupermarkets.includes(sid)) {
        pendingSupermarketFocusRef.current = sid;
        setVisibleNonFoodSupermarkets((prev) => sortSupermarketIds([...prev, sid]));
      } else if (ref.current) {
        ref.current.focus({ preventScroll: true });
        ref.current.select();
        scheduleKeyboardScrollIntoView(ref.current);
      }
    };

    // If user entered a base supermarket name, show (if nonFood) & focus its row
    if (low === 'ins' || low === "in's") {
      activateOrFocusSupermarket('ins', priceInsInputRef);
      return;
    }
    if (low === 'conad') {
      activateOrFocusSupermarket('conad', priceConadInputRef);
      return;
    }
    if (low === 'md') {
      activateOrFocusSupermarket('md', priceMdInputRef);
      return;
    }

    const existing = customStoreRows.find((r) => r.place.toLowerCase() === low);
    if (existing) {
      setAddingStoreOpen(false);
      setNewStoreName('');
      const existingEl = customStoreInputRefs.current[existing.place.toLowerCase()];
      if (existingEl) {
        existingEl.focus({ preventScroll: true });
        existingEl.select();
        scheduleKeyboardScrollIntoView(existingEl);
      }
      return;
    }

    triggerHaptic('selection');
    pendingCustomStoreFocusRef.current = cleaned;
    setCustomStoreRows((prev) =>
      sortCustomStoreRows([
        ...prev,
        {
          place: cleaned,
          measurePrice: '',
          piecePrice: '',
          packGrams: '',
          packOrigin: 'none',
          autoMeasure: false,
          autoPiece: false,
        },
      ])
    );
    setAddingStoreOpen(false);
    setNewStoreName('');
  }

  function removeCustomStoreRow(placeToRemove: string) {
    const low = placeToRemove.toLowerCase();
    setCustomStoreRows((prev) => prev.filter((row) => row.place.toLowerCase() !== low));
  }

  function removeNonFoodSupermarket(sid: SupermarketId) {
    setVisibleNonFoodSupermarkets((prev) => prev.filter((id) => id !== sid));
    setPiecePrices((prev) => ({ ...prev, [sid]: '' }));
    setMeasurePrices((prev) => ({ ...prev, [sid]: '' }));
    setAutoPieceStores((prev) => ({ ...prev, [sid]: false }));
    setAutoMeasureStores((prev) => ({ ...prev, [sid]: false }));
  }

  function handleMatrixMeasureChange(sid: SupermarketId, nextVal: string) {
    setMeasurePrices((prev) => ({ ...prev, [sid]: nextVal }));
    setAutoMeasureStores((prev) => (prev[sid] ? { ...prev, [sid]: false } : prev));
    if (nonFood) return;

    const m = parseOptionalPrice(nextVal);
    const p = parseOptionalPrice(piecePrices[sid]);
    const kg = parseSmartMeasureToBaseUnit(packGramsByStore[sid]);
    const isLiq = !nonFood && (isLiquidGroceryProduct(name, category) || isLiquidUnit(unit));

    if (packOriginByStore[sid] !== 'manual' && p !== null && p > 0) {
      if (m !== null && m > 0) {
        const autoKg = sanitizePackKg(p / m);
        if (autoKg !== null) {
          setPackGramsByStore((prev) => ({
            ...prev,
            [sid]: formatWeightInputFromKg(autoKg, isLiq),
          }));
          setPackOriginByStore((prev) => ({ ...prev, [sid]: 'auto' }));
        } else if (packOriginByStore[sid] === 'auto') {
          setPackGramsByStore((prev) => ({ ...prev, [sid]: '' }));
          setPackOriginByStore((prev) => ({ ...prev, [sid]: 'none' }));
        }
      } else if (packOriginByStore[sid] === 'auto') {
        setPackGramsByStore((prev) => ({ ...prev, [sid]: '' }));
        setPackOriginByStore((prev) => ({ ...prev, [sid]: 'none' }));
      }
      return;
    }

    if (kg !== null && kg > 0) {
      if (m !== null && m > 0) {
        setPiecePrices((prev) => ({ ...prev, [sid]: formatDecimalInput(m * kg) }));
        setAutoPieceStores((prev) => ({ ...prev, [sid]: true }));
      } else if (autoPieceStores[sid]) {
        setPiecePrices((prev) => ({ ...prev, [sid]: '' }));
        setAutoPieceStores((prev) => ({ ...prev, [sid]: false }));
      }
    }
  }

  function handleMatrixPieceChange(sid: SupermarketId, nextVal: string) {
    setPiecePrices((prev) => ({ ...prev, [sid]: nextVal }));
    setAutoPieceStores((prev) => (prev[sid] ? { ...prev, [sid]: false } : prev));
    if (nonFood) return;

    if (!nextVal.trim()) {
      setPackGramsByStore((prev) => ({ ...prev, [sid]: '' }));
      setPackOriginByStore((prev) => ({ ...prev, [sid]: 'none' }));
      if (autoMeasureStores[sid]) {
        setAutoMeasureStores((prev) => ({ ...prev, [sid]: false }));
      }
      return;
    }

    const p = parseOptionalPrice(nextVal);
    const m = parseOptionalPrice(measurePrices[sid]);
    const kg = parseSmartMeasureToBaseUnit(packGramsByStore[sid]);
    const isLiq = !nonFood && (isLiquidGroceryProduct(name, category) || isLiquidUnit(unit));

    if (packOriginByStore[sid] !== 'manual' && m !== null && m > 0) {
      if (p !== null && p > 0) {
        const autoKg = sanitizePackKg(p / m);
        if (autoKg !== null) {
          setPackGramsByStore((prev) => ({
            ...prev,
            [sid]: formatWeightInputFromKg(autoKg, isLiq),
          }));
          setPackOriginByStore((prev) => ({ ...prev, [sid]: 'auto' }));
        } else if (packOriginByStore[sid] === 'auto') {
          setPackGramsByStore((prev) => ({ ...prev, [sid]: '' }));
          setPackOriginByStore((prev) => ({ ...prev, [sid]: 'none' }));
        }
      } else if (packOriginByStore[sid] === 'auto') {
        setPackGramsByStore((prev) => ({ ...prev, [sid]: '' }));
        setPackOriginByStore((prev) => ({ ...prev, [sid]: 'none' }));
      }
      return;
    }

    if (kg !== null && kg > 0) {
      if (p !== null && p > 0) {
        setMeasurePrices((prev) => ({ ...prev, [sid]: formatDecimalInput(p / kg) }));
        setAutoMeasureStores((prev) => ({ ...prev, [sid]: true }));
      } else if (autoMeasureStores[sid]) {
        setAutoMeasureStores((prev) => ({ ...prev, [sid]: false }));
      }
    }
  }

  function handleMatrixGramsChange(sid: SupermarketId, nextVal: string) {
    setPackGramsByStore((prev) => ({ ...prev, [sid]: nextVal }));
    setPackOriginByStore((prev) => ({ ...prev, [sid]: nextVal.trim() ? 'manual' : 'none' }));
    if (nonFood) return;

    if (!nextVal.trim()) {
      setPiecePrices((prev) => ({ ...prev, [sid]: '' }));
      setAutoPieceStores((prev) => ({ ...prev, [sid]: false }));
      if (autoMeasureStores[sid]) {
        setAutoMeasureStores((prev) => ({ ...prev, [sid]: false }));
      }
      return;
    }

    const kg = parseSmartMeasureToBaseUnit(nextVal);
    const m = parseOptionalPrice(measurePrices[sid]);
    const p = parseOptionalPrice(piecePrices[sid]);

    if (kg !== null && kg > 0) {
      if (m !== null && m > 0 && !autoMeasureStores[sid]) {
        setPiecePrices((prev) => ({ ...prev, [sid]: formatDecimalInput(m * kg) }));
        setAutoPieceStores((prev) => ({ ...prev, [sid]: true }));
      } else if (p !== null && p > 0 && !autoPieceStores[sid]) {
        setMeasurePrices((prev) => ({ ...prev, [sid]: formatDecimalInput(p / kg) }));
        setAutoMeasureStores((prev) => ({ ...prev, [sid]: true }));
      }
    } else {
      if (autoPieceStores[sid]) {
        setPiecePrices((prev) => ({ ...prev, [sid]: '' }));
        setAutoPieceStores((prev) => ({ ...prev, [sid]: false }));
      }
      if (autoMeasureStores[sid]) {
        setAutoMeasureStores((prev) => ({ ...prev, [sid]: false }));
      }
    }
  }

  function handleCustomMeasureChange(place: string, nextVal: string) {
    const low = place.toLowerCase();
    const isLiq = !nonFood && (isLiquidGroceryProduct(name, category) || isLiquidUnit(unit));
    setCustomStoreRows((prev) =>
      prev.map((row) => {
        if (row.place.toLowerCase() !== low) return row;
        const nextRow: ModalCustomStoreRow = {
          ...row,
          measurePrice: nextVal,
          autoMeasure: false,
        };
        if (nonFood) return nextRow;
        const m = parseOptionalPrice(nextVal);
        const p = parseOptionalPrice(row.piecePrice);
        const kg = parseSmartMeasureToBaseUnit(row.packGrams);
        if (row.packOrigin !== 'manual' && p !== null && p > 0) {
          if (m !== null && m > 0) {
            const autoKg = sanitizePackKg(p / m);
            if (autoKg !== null) {
              nextRow.packGrams = formatWeightInputFromKg(autoKg, isLiq);
              nextRow.packOrigin = 'auto';
            } else if (row.packOrigin === 'auto') {
              nextRow.packGrams = '';
              nextRow.packOrigin = 'none';
            }
          } else if (row.packOrigin === 'auto') {
            nextRow.packGrams = '';
            nextRow.packOrigin = 'none';
          }
          return nextRow;
        }
        if (kg !== null && kg > 0) {
          if (m !== null && m > 0) {
            nextRow.piecePrice = formatDecimalInput(m * kg);
            nextRow.autoPiece = true;
          } else if (row.autoPiece) {
            nextRow.piecePrice = '';
            nextRow.autoPiece = false;
          }
        }
        return nextRow;
      })
    );
  }

  function handleCustomPieceChange(place: string, nextVal: string) {
    const low = place.toLowerCase();
    const isLiq = !nonFood && (isLiquidGroceryProduct(name, category) || isLiquidUnit(unit));
    setCustomStoreRows((prev) =>
      prev.map((row) => {
        if (row.place.toLowerCase() !== low) return row;
        const nextRow: ModalCustomStoreRow = {
          ...row,
          piecePrice: nextVal,
          autoPiece: false,
        };
        if (nonFood) return nextRow;
        if (!nextVal.trim()) {
          nextRow.packGrams = '';
          nextRow.packOrigin = 'none';
          nextRow.autoMeasure = false;
          return nextRow;
        }
        const p = parseOptionalPrice(nextVal);
        const m = parseOptionalPrice(row.measurePrice);
        const kg = parseSmartMeasureToBaseUnit(row.packGrams);
        if (row.packOrigin !== 'manual' && m !== null && m > 0) {
          if (p !== null && p > 0) {
            const autoKg = sanitizePackKg(p / m);
            if (autoKg !== null) {
              nextRow.packGrams = formatWeightInputFromKg(autoKg, isLiq);
              nextRow.packOrigin = 'auto';
            } else if (row.packOrigin === 'auto') {
              nextRow.packGrams = '';
              nextRow.packOrigin = 'none';
            }
          } else if (row.packOrigin === 'auto') {
            nextRow.packGrams = '';
            nextRow.packOrigin = 'none';
          }
          return nextRow;
        }
        if (kg !== null && kg > 0) {
          if (p !== null && p > 0) {
            nextRow.measurePrice = formatDecimalInput(p / kg);
            nextRow.autoMeasure = true;
          } else {
            nextRow.autoMeasure = false;
          }
        }
        return nextRow;
      })
    );
  }

  function handleCustomGramsChange(place: string, nextVal: string) {
    const low = place.toLowerCase();
    setCustomStoreRows((prev) =>
      prev.map((row) => {
        if (row.place.toLowerCase() !== low) return row;
        const nextRow: ModalCustomStoreRow = {
          ...row,
          packGrams: nextVal,
          packOrigin: nextVal.trim() ? 'manual' : 'none',
        };
        if (nonFood) return nextRow;
        if (!nextVal.trim()) {
          nextRow.piecePrice = '';
          nextRow.autoPiece = false;
          nextRow.autoMeasure = false;
          return nextRow;
        }
        const kg = parseSmartMeasureToBaseUnit(nextVal);
        const m = parseOptionalPrice(row.measurePrice);
        const p = parseOptionalPrice(row.piecePrice);
        if (kg !== null && kg > 0) {
          if (m !== null && m > 0 && !row.autoMeasure) {
            nextRow.piecePrice = formatDecimalInput(m * kg);
            nextRow.autoPiece = true;
          } else if (p !== null && p > 0 && !row.autoPiece) {
            nextRow.measurePrice = formatDecimalInput(p / kg);
            nextRow.autoMeasure = true;
          }
        } else {
          if (row.autoPiece) {
            nextRow.piecePrice = '';
            nextRow.autoPiece = false;
          }
          if (row.autoMeasure) {
            nextRow.autoMeasure = false;
          }
        }
        return nextRow;
      })
    );
  }

  function buildFormCatalogState() {
    const snap = extractMatrixSnapshot();
    const {
      variants: mergedVariants,
    } = mergeActiveMatrixIntoOptions(formVariants, []);
    const resolvedActiveVariantId =
      mergedVariants.length > 0
        ? activeFormVariantId && mergedVariants.some((v) => v.id === activeFormVariantId)
          ? activeFormVariantId
          : mergedVariants[0].id
        : undefined;

    const baseDraft: GroceryProduct = {
      id: editingId || '',
      name: formatGroceryProductName(name),
      category: snap.finalCategory,
      unit: snap.nextUnit,
      ...(snap.nextPackKg !== null ? { packKg: snap.nextPackKg } : {}),
      ...(snap.nextPackKgByStore ? { packKgByStore: snap.nextPackKgByStore } : {}),
      priceIns: snap.priceIns,
      priceMd: snap.priceMd,
      priceConad: snap.priceConad,
      buyPlace: snap.nextPrimaryPlace,
      pricePlace: snap.nextPrimaryPricePlace,
      placePrices: snap.nextPlacePrices.length > 0 ? snap.nextPlacePrices : undefined,
      inShoppingList: false,
      nonFood: nonFood || undefined,
      ...(nonFood ? { packSize: sanitizePackSize(packSize) } : {}),
      ...(!nonFood && !snap.isLiquidTarget ? { loose: snap.isLooseTarget } : {}),
      ...(mergedVariants.length > 0
        ? {
            variants: mergedVariants,
            activeVariantId: resolvedActiveVariantId,
          }
        : {}),
    };

    const primaryView =
      mergedVariants.length > 0
        ? resolveGroceryProductVariantView(baseDraft, resolvedActiveVariantId)
        : baseDraft;

    const effectiveUnit = primaryView.unit || snap.nextUnit;
    const effectivePackKg = primaryView.packKg ?? null;
    const effectivePackKgByStore = primaryView.packKgByStore;
    const effectivePriceIns = primaryView.priceIns;
    const effectivePriceMd = primaryView.priceMd;
    const effectivePriceConad = primaryView.priceConad;
    const effectivePrimaryPlace = primaryView.buyPlace;
    const effectivePrimaryPricePlace = primaryView.pricePlace ?? null;
    const effectivePlacePrices = primaryView.placePrices;

    const catalogPayload: Omit<GroceryProduct, 'id'> = {
      name: formatGroceryProductName(name),
      category: snap.finalCategory,
      unit: effectiveUnit,
      ...(effectivePackKg !== null ? { packKg: effectivePackKg } : {}),
      ...(effectivePackKgByStore ? { packKgByStore: effectivePackKgByStore } : {}),
      priceIns: effectivePriceIns,
      priceMd: effectivePriceMd,
      priceConad: effectivePriceConad,
      // Preserve existing Firestore boolean so catalog edits don't write shopping-list toggles
      inShoppingList: editingId
        ? (products.find((p) => p.id === editingId)?.inShoppingList ?? false)
        : false,
      nonFood: nonFood || undefined,
      ...(nonFood ? { packSize: sanitizePackSize(packSize) } : {}),
      ...(!nonFood && !snap.isLiquidTarget ? { loose: snap.isLooseTarget } : {}),
      buyPlace: effectivePrimaryPlace,
      pricePlace: effectivePrimaryPricePlace,
      placePrices: effectivePlacePrices && effectivePlacePrices.length > 0 ? effectivePlacePrices : undefined,
      ...(mergedVariants.length > 0
        ? {
            variants: mergedVariants,
            activeVariantId: resolvedActiveVariantId,
            formats: undefined,
            activeFormatId: undefined,
          }
        : {
            variants: undefined,
            activeVariantId: undefined,
            formats: undefined,
            activeFormatId: undefined,
          }),
      notes: notes.trim().slice(0, 240) || undefined,
      photoDataUrl: photoDataUrl || undefined,
      groupName: sanitizeGroceryGroupOrBrand(groupName),
      brand: sanitizeGroceryGroupOrBrand(brand),
    };

    const signatureVariant = mergedVariants[0];
    const signatureHasOwnPrice = Boolean(
      signatureVariant &&
        (signatureVariant.priceIns !== null ||
          signatureVariant.priceMd !== null ||
          signatureVariant.priceConad !== null ||
          Boolean(signatureVariant.buyPlace?.trim()) ||
          (signatureVariant.placePrices?.length ?? 0) > 0)
    );
    const signatureVarFormats =
      signatureVariant && !signatureHasOwnPrice
        ? getVariantFormats({ variants: mergedVariants }, signatureVariant.id)
        : [];
    const signatureView =
      signatureVarFormats.length >= 2 && signatureVariant
        ? resolveGroceryProductBestFormatsView(baseDraft, signatureVariant.id)
        : mergedVariants.length > 0 && signatureVariant
          ? resolveGroceryProductVariantView(baseDraft, signatureVariant.id)
          : baseDraft;

    const catalogSignature = JSON.stringify({
      name: catalogPayload.name,
      category: catalogPayload.category,
      unit: signatureView.unit || snap.nextUnit,
      packKg: signatureView.packKg ?? null,
      packKgByStore: signatureView.packKgByStore ?? null,
      priceIns: signatureView.priceIns ?? null,
      priceMd: signatureView.priceMd ?? null,
      priceConad: signatureView.priceConad ?? null,
      nonFood: Boolean(catalogPayload.nonFood),
      packSize: catalogPayload.packSize || '',
      loose: catalogPayload.loose ?? null,
      buyPlace: signatureView.buyPlace || '',
      pricePlace: signatureView.pricePlace ?? null,
      placePrices:
        signatureView.placePrices && signatureView.placePrices.length > 0
          ? signatureView.placePrices
          : null,
      variants: mergedVariants,
      formats: [],
      notes: catalogPayload.notes || '',
      photoDataUrl: catalogPayload.photoDataUrl || '',
      groupName: catalogPayload.groupName || '',
      brand: catalogPayload.brand || '',
    });

    return {
      catalogPayload,
      catalogSignature,
      isLooseTarget: snap.isLooseTarget,
    };
  }

  function computeFormListState(isLooseTarget: boolean) {
    const parsedListWeight = isLooseTarget
      ? parseSmartMeasureToBaseUnit(listLooseWeightInput)
      : null;
    const parsedListPieceCount = isLooseTarget
      ? (() => {
          const clean = listLoosePiecesInput.trim().replace(/[^0-9]/g, '');
          if (!clean) return null;
          const n = Number.parseInt(clean, 10);
          return Number.isFinite(n) && n >= 1 ? Math.min(99, n) : null;
        })()
      : null;
    const parsedListWeighedRaw = isLooseTarget
      ? parseOptionalPrice(listLoosePriceInput)
      : null;
    const parsedListWeighedPrice =
      parsedListWeighedRaw !== null && parsedListWeighedRaw > 0
        ? Math.min(999.99, Math.round(parsedListWeighedRaw * 100) / 100)
        : null;
    const parsedNormalQty = !isLooseTarget
      ? (() => {
          const clean = listQtyInput.trim().replace(',', '.').replace(/[^0-9.]/g, '');
          if (!clean) return 1;
          const num = Number.parseFloat(clean);
          if (!Number.isFinite(num) || num <= 0) return 1;
          return Math.min(99, Math.round(num * 1000) / 1000);
        })()
      : null;
    const hasExplicitLooseChange =
      isLooseTarget &&
      (parsedListWeighedPrice !== null ||
        parsedListPieceCount !== null ||
        (parsedListWeight !== null && parsedListWeight > 0));
    const effectiveInShoppingList =
      inShoppingList ||
      hasExplicitLooseChange ||
      (!isLooseTarget && parsedNormalQty !== null && parsedNormalQty > 1);

    let nextQty: number | undefined;
    let nextPieceCount: number | undefined;
    let nextWeighedPrice: number | undefined;
    if (effectiveInShoppingList) {
      if (isLooseTarget) {
        if (parsedListWeighedPrice !== undefined && parsedListWeighedPrice !== null) {
          nextWeighedPrice = parsedListWeighedPrice;
        } else if (parsedListPieceCount !== null) {
          nextPieceCount = parsedListPieceCount;
        } else if (parsedListWeight !== null && parsedListWeight > 0) {
          nextQty = parsedListWeight;
        }
      } else if (parsedNormalQty !== null && Math.abs(parsedNormalQty - 1) >= 0.0005) {
        nextQty = parsedNormalQty;
      }
    }

    return {
      parsedListWeight,
      parsedListPieceCount,
      parsedListWeighedPrice,
      parsedNormalQty,
      effectiveInShoppingList,
      nextQty,
      nextPieceCount,
      nextWeighedPrice,
    };
  }

  function computeFormOptionListResolution(
    finalOptionProduct: GroceryProduct,
    isLooseTarget: boolean,
    formListState: ReturnType<typeof computeFormListState>
  ) {
    const finalVariants = finalOptionProduct.variants ?? [];
    const finalOptions =
      finalVariants.length > 0 ? listProductValidOptionEntries(finalOptionProduct) : [];
    const hasAnyOptions = finalVariants.length > 0 && finalOptions.length > 0;
    const finalOptionTokenSet = new Set(finalOptions.map((o) => o.token));
    const mergedVarQtyInputs = hasAnyOptions ? snapshotFormVariantQtyInputs() : {};

    let nextFormVarIds = hasAnyOptions
      ? Array.from(
          new Set(
            sanitizeShoppingListIds(formVariantListIds)
              .map((tok) => findProductOptionEntry(finalOptionProduct, tok)?.token)
              .filter((x): x is string => typeof x === 'string' && finalOptionTokenSet.has(x))
          )
        )
      : [];

    let activeLooseOptionToken: string | null = null;
    const targetSepVarId =
      variantDisplayMode === 'separate' && finalVariants.length > 0
        ? (activeFormVariantId && finalVariants.some((v) => v.id === activeFormVariantId)
            ? activeFormVariantId
            : finalVariants[0].id)
        : null;

    if (variantDisplayMode === 'separate' && finalVariants.length > 0 && targetSepVarId) {
      const otherVarToks = nextFormVarIds.filter(
        (tok) => parseOptionSelectionToken(tok).variantId !== targetSepVarId
      );
      const targetVarToks = nextFormVarIds.filter(
        (tok) => parseOptionSelectionToken(tok).variantId === targetSepVarId
      );
      const targetPreferredTok =
        targetVarToks[0] ?? resolvePreferredOptionTokenForVariant(finalOptionProduct, targetSepVarId);
      activeLooseOptionToken = targetPreferredTok;
      if (formListState.effectiveInShoppingList) {
        nextFormVarIds =
          targetVarToks.length > 0
            ? [...otherVarToks, ...targetVarToks]
            : targetPreferredTok
              ? [...otherVarToks, targetPreferredTok]
              : otherVarToks;
        if (targetPreferredTok) {
          mergedVarQtyInputs[targetPreferredTok] = isLooseTarget
            ? formListState.nextQty !== undefined
              ? String(formListState.nextQty)
              : ''
            : listQtyInput;
        }
      } else {
        nextFormVarIds = otherVarToks;
      }
      if (!isLooseTarget) {
        for (const tok of nextFormVarIds) {
          if (parseOptionSelectionToken(tok).variantId === targetSepVarId) {
            mergedVarQtyInputs[tok] = listQtyInput;
          }
        }
      }
    } else {
      if (!isLooseTarget && hasAnyOptions) {
        for (const opt of finalOptions) {
          const parsedVarQty = parseFormNormalQty(mergedVarQtyInputs[opt.token] ?? '1');
          if (parsedVarQty > 1 && !nextFormVarIds.includes(opt.token)) {
            nextFormVarIds = [...nextFormVarIds, opt.token];
          }
        }
      }
      const wantsInList = formListState.effectiveInShoppingList || nextFormVarIds.length > 0;
      activeLooseOptionToken = hasAnyOptions
        ? (resolveModalActiveOptionToken(
            finalVariants,
            [],
            activeFormVariantId,
            null,
            nextFormVarIds
          ) ??
            nextFormVarIds[0] ??
            finalOptions[0]?.token ??
            null)
        : null;
      if (wantsInList && hasAnyOptions && nextFormVarIds.length === 0) {
        const fallbackTok = activeLooseOptionToken ?? finalOptions[0].token;
        nextFormVarIds = [fallbackTok];
      }
    }

    const nextVariantQuantitiesMap: Record<string, number> = {};
    if (hasAnyOptions && nextFormVarIds.length > 0) {
      if (!isLooseTarget) {
        for (const tok of nextFormVarIds) {
          const parsedVarQty = parseFormNormalQty(mergedVarQtyInputs[tok] ?? '1');
          if (Math.abs(parsedVarQty - 1) >= 0.0005) {
            nextVariantQuantitiesMap[tok] = parsedVarQty;
          }
        }
      } else {
        for (const tok of nextFormVarIds) {
          const matchesActiveLooseTarget =
            targetSepVarId !== null
              ? parseOptionSelectionToken(tok).variantId === targetSepVarId
              : tok === activeLooseOptionToken;
          if (matchesActiveLooseTarget) {
            if (
              formListState.nextWeighedPrice === undefined &&
              formListState.nextPieceCount === undefined &&
              formListState.nextQty !== undefined &&
              formListState.nextQty > 0
            ) {
              nextVariantQuantitiesMap[tok] = Math.round(formListState.nextQty * 1000) / 1000;
            }
          } else if (editingId) {
            const preservedQty =
              localListRef.current.variantQuantities?.[buildVariantSelectionKey(editingId, tok)];
            if (preservedQty !== undefined && preservedQty > 0) {
              nextVariantQuantitiesMap[tok] = Math.round(preservedQty * 1000) / 1000;
            }
          }
        }
      }
    }

    const effectiveInShoppingList = hasAnyOptions
      ? nextFormVarIds.length > 0
      : formListState.effectiveInShoppingList;

    return {
      finalOptions,
      hasAnyOptions,
      mergedVarQtyInputs,
      nextFormVarIds,
      nextVariantQuantitiesMap,
      effectiveInShoppingList,
    };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || photoLoading) return;
    setSaving(true);
    try {
      const { catalogPayload: nextCatalogPayload, catalogSignature, isLooseTarget } =
        buildFormCatalogState();
      const formListState = computeFormListState(isLooseTarget);
      const finalVariants = nextCatalogPayload.variants ?? [];
      const finalFormats = nextCatalogPayload.formats ?? [];
      const finalOptionProduct: GroceryProduct = {
        id: editingId || 'tmp',
        ...nextCatalogPayload,
      };
      const {
        hasAnyOptions,
        mergedVarQtyInputs,
        nextFormVarIds,
        nextVariantQuantitiesMap,
        effectiveInShoppingList,
      } = computeFormOptionListResolution(finalOptionProduct, isLooseTarget, formListState);

      // In separate mode, products stay independent standalone items without auto-merging.

      const applyListQtyForId = (
        targetId: string,
        prevQuantities: Record<string, number> | undefined,
        prevPieceCounts: Record<string, number> | undefined,
        prevWeighed: Record<string, number> | undefined,
        dropQuickId?: string | null
      ) => {
        const nextQuantities = { ...(prevQuantities || {}) };
        const nextPieceCounts = { ...(prevPieceCounts || {}) };
        const nextWeighed = { ...(prevWeighed || {}) };
        delete nextQuantities[targetId];
        delete nextPieceCounts[targetId];
        delete nextWeighed[targetId];
        if (dropQuickId) {
          delete nextQuantities[dropQuickId];
          delete nextPieceCounts[dropQuickId];
          delete nextWeighed[dropQuickId];
        }

        if (effectiveInShoppingList) {
          if (!hasAnyOptions) {
            if (formListState.nextWeighedPrice !== undefined) {
              nextWeighed[targetId] = formListState.nextWeighedPrice;
            } else if (formListState.nextPieceCount !== undefined) {
              nextPieceCounts[targetId] = formListState.nextPieceCount;
            } else if (formListState.nextQty !== undefined) {
              nextQuantities[targetId] = formListState.nextQty;
            }
          } else if (isLooseTarget) {
            if (formListState.nextWeighedPrice !== undefined) {
              nextWeighed[targetId] = formListState.nextWeighedPrice;
            } else if (formListState.nextPieceCount !== undefined) {
              nextPieceCounts[targetId] = formListState.nextPieceCount;
            }
          }
        }

        return {
          quantities: nextQuantities,
          pieceCounts: nextPieceCounts,
          weighedPrices: nextWeighed,
        };
      };

      const applyVariantSelectionsForId = (
        targetId: string,
        prevVariantSelections: Record<string, string[]> | undefined,
        prevVariantQuantities: Record<string, number> | undefined
      ) => {
        const nextVariantSelections = { ...(prevVariantSelections || {}) };
        const nextVariantQuantities = { ...(prevVariantQuantities || {}) };
        const keyPrefix = `${targetId}::`;
        if (hasAnyOptions && nextFormVarIds.length > 0) {
          nextVariantSelections[targetId] = nextFormVarIds;
          const keepKeys = new Set(
            nextFormVarIds.map((tok) => buildVariantSelectionKey(targetId, tok))
          );
          for (const k of Object.keys(nextVariantQuantities)) {
            if (k.startsWith(keyPrefix) && !keepKeys.has(k)) {
              delete nextVariantQuantities[k];
            }
          }
          for (const tok of nextFormVarIds) {
            const selKey = buildVariantSelectionKey(targetId, tok);
            const nextVarQty = nextVariantQuantitiesMap[tok];
            if (
              nextVarQty !== undefined &&
              nextVarQty > 0 &&
              (isLooseTarget || Math.abs(nextVarQty - 1) >= 0.0005)
            ) {
              nextVariantQuantities[selKey] = nextVarQty;
            } else {
              delete nextVariantQuantities[selKey];
            }
          }
        } else {
          delete nextVariantSelections[targetId];
          for (const k of Object.keys(nextVariantQuantities)) {
            if (k.startsWith(keyPrefix)) {
              delete nextVariantQuantities[k];
            }
          }
        }
        return {
          variantSelections: nextVariantSelections,
          variantQuantities: nextVariantQuantities,
        };
      };

      if (editingId) {
        const prevRaw = products.find((p) => p.id === editingId);
        const catalogChanged =
          editBaseline?.productId === editingId
            ? catalogSignature !== editBaseline.catalogSignature
            : !prevRaw ||
              prevRaw.name !== nextCatalogPayload.name ||
              prevRaw.category !== nextCatalogPayload.category ||
              prevRaw.unit !== nextCatalogPayload.unit ||
              (prevRaw.packKg ?? null) !== (nextCatalogPayload.packKg ?? null) ||
              !arePackMapsEqual(prevRaw.packKgByStore, nextCatalogPayload.packKgByStore) ||
              prevRaw.priceIns !== nextCatalogPayload.priceIns ||
              prevRaw.priceMd !== nextCatalogPayload.priceMd ||
              prevRaw.priceConad !== nextCatalogPayload.priceConad ||
              Boolean(prevRaw.nonFood) !== Boolean(nextCatalogPayload.nonFood) ||
              (prevRaw.packSize || '') !== (nextCatalogPayload.packSize || '') ||
              prevRaw.loose !== nextCatalogPayload.loose ||
              (prevRaw.buyPlace || '') !== (nextCatalogPayload.buyPlace || '') ||
              (prevRaw.pricePlace ?? null) !== (nextCatalogPayload.pricePlace ?? null) ||
              !arePlacePriceListsEqual(prevRaw.placePrices, nextCatalogPayload.placePrices) ||
              JSON.stringify(prevRaw.variants ?? []) !== JSON.stringify(finalVariants) ||
              JSON.stringify(prevRaw.formats ?? []) !== JSON.stringify(finalFormats) ||
              (prevRaw.notes || '') !== (nextCatalogPayload.notes || '') ||
              (prevRaw.photoDataUrl || '') !== (nextCatalogPayload.photoDataUrl || '') ||
              (prevRaw.groupName || '') !== (nextCatalogPayload.groupName || '') ||
              (prevRaw.brand || '') !== (nextCatalogPayload.brand || '');

        const wasLocallyInList = localIdsSet.has(editingId);
        const prevVariantListIds = sanitizeShoppingListIds(
          localListRef.current.variantSelections?.[editingId] ?? []
        );
        const prevVariantQuantities = localListRef.current.variantQuantities ?? {};
        const previewVarMeta = applyVariantSelectionsForId(
          editingId,
          localListRef.current.variantSelections,
          prevVariantQuantities
        );
        const varQtyPrefix = `${editingId}::`;
        const allVarQtyKeys = new Set([
          ...Object.keys(prevVariantQuantities).filter((k) => k.startsWith(varQtyPrefix)),
          ...Object.keys(previewVarMeta.variantQuantities).filter((k) => k.startsWith(varQtyPrefix)),
        ]);
        const variantQtyChanged = Array.from(allVarQtyKeys).some(
          (k) => prevVariantQuantities[k] !== previewVarMeta.variantQuantities[k]
        );
        const variantListChanged =
          (hasAnyOptions
            ? JSON.stringify(nextFormVarIds) !== JSON.stringify(prevVariantListIds)
            : prevVariantListIds.length > 0) || variantQtyChanged;
        const prevQty = localListRef.current.quantities?.[editingId];
        const prevPieceCount = localListRef.current.pieceCounts?.[editingId];
        const prevWeighed = localListRef.current.weighedPrices?.[editingId];
        const previewMeta = applyListQtyForId(
          editingId,
          localListRef.current.quantities,
          localListRef.current.pieceCounts,
          localListRef.current.weighedPrices
        );
        const listMetaChanged = effectiveInShoppingList
          ? previewMeta.quantities[editingId] !== prevQty ||
            previewMeta.pieceCounts[editingId] !== prevPieceCount ||
            previewMeta.weighedPrices[editingId] !== prevWeighed
          : wasLocallyInList;

        if (
          !catalogChanged &&
          effectiveInShoppingList === wasLocallyInList &&
          !listMetaChanged &&
          !variantListChanged
        ) {
          const nextSwitch = pendingSwitchAfterSaveRef.current;
          if (nextSwitch) {
            pendingSwitchAfterSaveRef.current = null;
            openEditForm(nextSwitch, {
              skipEnterAnim: true,
              onAfterClose: formReturnActionRef.current ?? undefined,
            });
          }
          return;
        }

        if (catalogChanged) {
          await onUpdateProduct(editingId, nextCatalogPayload);
        }

        if (effectiveInShoppingList !== wasLocallyInList || listMetaChanged || variantListChanged) {
          if (effectiveInShoppingList !== wasLocallyInList) {
            if (effectiveInShoppingList) {
              recordLocalEvent('added', [nextCatalogPayload.name]);
              removeFromRecentRemoved((r) => r.productId !== editingId);
            } else {
              recordLocalEvent('removed', [nextCatalogPayload.name]);
              pushRemovedEntries(`${nextCatalogPayload.name} tolto dalla lista`, [
                {
                  entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                  kind: 'catalog',
                  productId: editingId,
                  ...(prevQty !== undefined && prevQty > 0 ? { quantity: prevQty } : {}),
                  ...(prevPieceCount !== undefined && prevPieceCount >= 1
                    ? { pieceCount: prevPieceCount }
                    : {}),
                  ...(prevWeighed !== undefined && prevWeighed > 0
                    ? { weighedPrice: prevWeighed }
                    : {}),
                  name: nextCatalogPayload.name,
                  category: nextCatalogPayload.category,
                  removedAt: Date.now(),
                },
              ]);
            }
          }
          updateLocalList((prev) => {
            const stats =
              effectiveInShoppingList !== wasLocallyInList && !effectiveInShoppingList
                ? incrementBoughtStats(prev, [editingId])
                : undefined;
            const updatedMeta = applyListQtyForId(
              editingId,
              prev.quantities,
              prev.pieceCounts,
              prev.weighedPrices
            );
            const updatedVarMeta = applyVariantSelectionsForId(
              editingId,
              prev.variantSelections,
              prev.variantQuantities
            );
            return {
              ids:
                effectiveInShoppingList !== wasLocallyInList
                  ? effectiveInShoppingList
                    ? [...prev.ids, editingId]
                    : prev.ids.filter((id) => id !== editingId)
                  : prev.ids,
              quickItems: prev.quickItems,
              variantSelections: updatedVarMeta.variantSelections,
              variantQuantities: updatedVarMeta.variantQuantities,
              quantities: updatedMeta.quantities,
              pieceCounts: updatedMeta.pieceCounts,
              weighedPrices: updatedMeta.weighedPrices,
              ...stats,
              ...incrementTouchedStats(prev, [editingId]),
            };
          });
        }

        triggerHaptic('success');
        const nextSwitch = pendingSwitchAfterSaveRef.current;
        if (nextSwitch) {
          pendingSwitchAfterSaveRef.current = null;
          openEditForm(nextSwitch, {
            skipEnterAnim: true,
            onAfterClose: formReturnActionRef.current ?? undefined,
          });
        } else {
          closeForm('save');
        }
      } else {
        const newId = await onAddProduct(nextCatalogPayload);
        if (typeof newId === 'string' && newId) {
          const normNewName = normalizeQuickNameKey(nextCatalogPayload.name);
          const findLinkedCartIndex = (items: CartGroceryItem[]) => {
            if (promotingCartId) {
              const byId = items.findIndex((c) => c.id === promotingCartId);
              if (byId >= 0) return byId;
            }
            return items.findIndex(
              (c) => c.kind === 'quick' && normalizeQuickNameKey(c.name) === normNewName
            );
          };
          const currentCleanCart = sanitizeCartGroceryItems(localListRef.current.cartItems);
          const hasLinkedCartInitially = findLinkedCartIndex(currentCleanCart) >= 0;
          const shouldAddToList = effectiveInShoppingList && !hasLinkedCartInitially;
          if (shouldAddToList) {
            sessionAddedIdsRef.current.add(newId);
            recordLocalEvent('added', [nextCatalogPayload.name]);
          }
          updateLocalList((prev) => {
            const cleanCart = sanitizeCartGroceryItems(prev.cartItems);
            const linkedCartIdx = findLinkedCartIndex(cleanCart);
            const hasLinkedCart = linkedCartIdx >= 0;
            const addNewToList = effectiveInShoppingList && !hasLinkedCart;
            let nextCartItems: CartGroceryItem[] | undefined;
            if (hasLinkedCart) {
              const matched = cleanCart[linkedCartIdx];
              const {
                quickItem: _droppedQuick,
                variantId: _droppedVarId,
                variantLabel: _droppedVarLabel,
                nonFood: _droppedNonFood,
                loose: _droppedLoose,
                unit: _droppedUnit,
                buyPlace: _droppedBuyPlace,
                ...cartRest
              } = matched;
              const nextCartId = `c_${newId}`;
              const upgradedCartItem: CartGroceryItem = {
                ...cartRest,
                id: nextCartId,
                kind: 'catalog',
                productId: newId,
                name: nextCatalogPayload.name,
                category: nextCatalogPayload.category,
                ...(nextCatalogPayload.unit ? { unit: nextCatalogPayload.unit } : {}),
                ...(nextCatalogPayload.nonFood ? { nonFood: true } : {}),
                ...(!nextCatalogPayload.nonFood && nextCatalogPayload.loose !== undefined
                  ? { loose: nextCatalogPayload.loose }
                  : {}),
                ...(nextCatalogPayload.buyPlace ? { buyPlace: nextCatalogPayload.buyPlace } : {}),
              };
              nextCartItems = cleanCart
                .map((item, idx) => (idx === linkedCartIdx ? upgradedCartItem : item))
                .filter((item, idx) => idx === linkedCartIdx || item.id !== nextCartId);
            }
            const updatedMeta = addNewToList
              ? applyListQtyForId(
                  newId,
                  prev.quantities,
                  prev.pieceCounts,
                  prev.weighedPrices,
                  promotingQuickId
                )
              : (() => {
                  const nextQuantities = { ...(prev.quantities || {}) };
                  const nextPieceCounts = { ...(prev.pieceCounts || {}) };
                  const nextWeighed = { ...(prev.weighedPrices || {}) };
                  if (promotingQuickId) {
                    delete nextQuantities[promotingQuickId];
                    delete nextPieceCounts[promotingQuickId];
                    delete nextWeighed[promotingQuickId];
                  }
                  return {
                    quantities: nextQuantities,
                    pieceCounts: nextPieceCounts,
                    weighedPrices: nextWeighed,
                  };
                })();
            const updatedVarMeta = addNewToList
              ? applyVariantSelectionsForId(
                  newId,
                  prev.variantSelections,
                  prev.variantQuantities
                )
              : {
                  variantSelections: prev.variantSelections,
                  variantQuantities: prev.variantQuantities,
                };
            return {
              ids: addNewToList
                ? prev.ids.includes(newId)
                  ? prev.ids
                  : [...prev.ids, newId]
                : prev.ids,
              quickItems: promotingQuickId
                ? prev.quickItems.filter((q) => q.id !== promotingQuickId)
                : prev.quickItems,
              variantSelections: updatedVarMeta.variantSelections,
              variantQuantities: updatedVarMeta.variantQuantities,
              quantities: updatedMeta.quantities,
              pieceCounts: updatedMeta.pieceCounts,
              weighedPrices: updatedMeta.weighedPrices,
              ...(nextCartItems !== undefined ? { cartItems: nextCartItems } : {}),
              ...(addNewToList ? incrementTouchedStats(prev, [newId]) : {}),
            };
          });
          if (hasLinkedCartInitially) {
            notifyQuick(`${nextCatalogPayload.name} salvato nel catalogo (resta nel carrello)`);
          }
        } else if (promotingQuickId) {
          updateLocalList((prev) => {
            const nextWeighed = { ...(prev.weighedPrices || {}) };
            delete nextWeighed[promotingQuickId];
            return {
              ids: prev.ids,
              quickItems: prev.quickItems.filter((q) => q.id !== promotingQuickId),
              weighedPrices: nextWeighed,
            };
          });
        }
        triggerHaptic('success');
        closeForm('save');
      }
    } finally {
      setSaving(false);
    }
  }

  function upsertCartEntry(
    prevCart: CartGroceryItem[] | undefined,
    entry: Omit<CartGroceryItem, 'boughtAt'>
  ): CartGroceryItem[] {
    const clean = sanitizeCartGroceryItems(prevCart);
    const normQuickName = entry.kind === 'quick' ? normalizeQuickNameKey(entry.name) : '';
    const existingIdx = clean.findIndex((c) =>
      entry.kind === 'catalog'
        ? c.id === entry.id ||
          (c.kind === 'catalog' &&
            c.productId === entry.productId &&
            (c.variantId ?? '') === (entry.variantId ?? ''))
        : c.id === entry.id || (c.kind === 'quick' && normalizeQuickNameKey(c.name) === normQuickName)
    );
    const now = Date.now();
    if (existingIdx < 0) {
      return [{ ...entry, boughtAt: now }, ...clean].slice(0, 80);
    }
    const existing = clean[existingIdx];
    const nextWeighed =
      entry.weighedPrice !== undefined && existing.weighedPrice !== undefined
        ? Math.min(999.99, Math.round((existing.weighedPrice + entry.weighedPrice) * 100) / 100)
        : (entry.weighedPrice ?? existing.weighedPrice);
    const nextQty =
      nextWeighed !== undefined
        ? 1
        : Math.min(99, Math.round((existing.quantity + entry.quantity) * 1000) / 1000);
    const nextPieceCount =
      nextWeighed !== undefined
        ? undefined
        : entry.pieceCount !== undefined && existing.pieceCount !== undefined
          ? Math.min(99, existing.pieceCount + entry.pieceCount)
          : (entry.pieceCount ?? existing.pieceCount);
    const nextTempUnitPrice =
      nextWeighed !== undefined
        ? undefined
        : (entry.tempUnitPrice ?? existing.tempUnitPrice);
    const nextListQty = entry.listQuantity ?? existing.listQuantity;
    const nextListPieceCount = entry.listPieceCount ?? existing.listPieceCount;
    const nextListWeighed = entry.listWeighedPrice ?? existing.listWeighedPrice;
    const {
      pieceCount: _droppedPieceCount,
      listQuantity: _droppedListQty,
      listPieceCount: _droppedListPiece,
      listWeighedPrice: _droppedListWeighed,
      weighedPrice: _droppedWeighed,
      tempUnitPrice: _droppedTempUnitPrice,
      ...existingBase
    } = existing;
    const merged: CartGroceryItem = {
      ...existingBase,
      ...entry,
      quantity: nextQty,
      ...(nextPieceCount !== undefined ? { pieceCount: nextPieceCount } : {}),
      ...(nextWeighed !== undefined ? { weighedPrice: nextWeighed } : {}),
      ...(nextTempUnitPrice !== undefined ? { tempUnitPrice: nextTempUnitPrice } : {}),
      ...(nextListQty !== undefined ? { listQuantity: nextListQty } : {}),
      ...(nextListPieceCount !== undefined ? { listPieceCount: nextListPieceCount } : {}),
      ...(nextListWeighed !== undefined ? { listWeighedPrice: nextListWeighed } : {}),
      boughtAt: now,
    };
    const rest = clean.filter((_, idx) => idx !== existingIdx);
    return [merged, ...rest].slice(0, 80);
  }

  function setItemQuantity(itemId: string, nextQty: number, allowExplicitOne = false) {
    if (readOnly) return;
    const rounded = Math.round(nextQty * 1000) / 1000;
    updateLocalList((prev) => {
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      delete nextWeighed[itemId];
      delete nextPieceCounts[itemId];
      if (
        !Number.isFinite(rounded) ||
        rounded <= 0 ||
        (!allowExplicitOne && Math.abs(rounded - 1) < 0.0005)
      ) {
        delete nextQuantities[itemId];
      } else {
        nextQuantities[itemId] = Math.min(99, rounded);
      }
      return {
        ids: prev.ids,
        quickItems: prev.quickItems,
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        ...incrementTouchedStats(prev, [itemId]),
      };
    });
  }

  function setItemPieceCount(itemId: string, nextCount: number | null) {
    if (readOnly) return;
    const rounded =
      nextCount !== null && Number.isFinite(nextCount) ? Math.round(nextCount) : null;
    updateLocalList((prev) => {
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      delete nextQuantities[itemId];
      delete nextWeighed[itemId];
      if (rounded === null || rounded < 1) {
        delete nextPieceCounts[itemId];
      } else {
        nextPieceCounts[itemId] = Math.min(99, rounded);
      }
      return {
        ids: prev.ids,
        quickItems: prev.quickItems,
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        ...incrementTouchedStats(prev, [itemId]),
      };
    });
  }

  function setCartItemQuantity(cartId: string, nextQty: number) {
    if (readOnly) return;
    const rounded = Math.round(nextQty * 1000) / 1000;
    const cleanQty = !Number.isFinite(rounded) || rounded <= 0 ? 1 : Math.min(99, rounded);
    updateLocalList((prev) => ({
      ids: prev.ids,
      quickItems: prev.quickItems,
      cartItems: (prev.cartItems || []).map((c) => {
        if (c.id !== cartId) return c;
        const { weighedPrice: _dropped, pieceCount: _droppedCount, ...rest } = c;
        return { ...rest, quantity: cleanQty };
      }),
    }));
  }

  function setCartItemTemporaryOffer(
    cartId: string,
    opts: { quantity?: number; tempUnitPrice?: number | null }
  ) {
    if (readOnly) return;
    const cleanQty =
      opts.quantity !== undefined && Number.isFinite(opts.quantity) && opts.quantity > 0
        ? Math.min(99, Math.round(opts.quantity * 1000) / 1000)
        : undefined;
    const cleanTemp =
      opts.tempUnitPrice !== undefined
        ? opts.tempUnitPrice !== null &&
          Number.isFinite(opts.tempUnitPrice) &&
          opts.tempUnitPrice > 0
          ? Math.min(999.99, Math.round(opts.tempUnitPrice * 100) / 100)
          : null
        : undefined;
    updateLocalList((prev) => ({
      ids: prev.ids,
      quickItems: prev.quickItems,
      cartItems: (prev.cartItems || []).map((c) => {
        if (c.id !== cartId) return c;
        const { weighedPrice: _droppedWeighed, pieceCount: _droppedCount, ...rest } = c;
        const nextQty = cleanQty ?? c.quantity ?? 1;
        if (cleanTemp === null) {
          const { tempUnitPrice: _droppedTemp, ...withoutTemp } = rest;
          return { ...withoutTemp, quantity: nextQty };
        }
        if (cleanTemp !== undefined) {
          return { ...rest, quantity: nextQty, tempUnitPrice: cleanTemp };
        }
        return { ...rest, quantity: nextQty };
      }),
    }));
  }

  function setItemWeighedPrice(
    target: { kind: 'catalog' | 'quick' | 'cart'; id: string },
    priceEur: number | null
  ) {
    if (readOnly) return;
    const rounded =
      priceEur !== null && Number.isFinite(priceEur) && priceEur > 0
        ? Math.min(999.99, Math.round(priceEur * 100) / 100)
        : null;
    if (target.kind === 'cart') {
      updateLocalList((prev) => ({
        ids: prev.ids,
        quickItems: prev.quickItems,
        cartItems: (prev.cartItems || []).map((c) => {
          if (c.id !== target.id) return c;
          if (rounded === null) {
            const { weighedPrice: _dropped, tempUnitPrice: _droppedTemp, ...rest } = c;
            return rest;
          }
          const { tempUnitPrice: _droppedTemp, ...rest } = c;
          return { ...rest, weighedPrice: rounded, quantity: 1 };
        }),
      }));
      return;
    }
    updateLocalList((prev) => {
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      if (rounded === null) {
        delete nextWeighed[target.id];
      } else {
        nextWeighed[target.id] = rounded;
        delete nextQuantities[target.id];
        delete nextPieceCounts[target.id];
      }
      return {
        ids: prev.ids,
        quickItems: prev.quickItems,
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        ...(target.kind === 'catalog' ? incrementTouchedStats(prev, [target.id]) : {}),
      };
    });
  }

  function openWeighModal(target: GroceryWeighTarget) {
    if (readOnly) return;
    let existingWeighed: number | undefined;
    let existingQty = 1;
    let hasExplicitQty = false;
    let existingPieceCount: number | undefined;
    let isBulkKg = false;
    let isCartPackDiscoveryMode = false;
    let isWeightInputMode = false;
    let rawStoreUnitPrice: number | null = null;
    let checkoutUnit: number | null = null;

    const targetProd =
      target.kind === 'catalog'
        ? target.item
        : target.kind === 'cart'
          ? target.catalogProduct
          : undefined;
    const activeStore: SupermarketId | null = targetProd
      ? bestStoreFilter !== 'all'
        ? bestStoreFilter
        : (getBestSupermarkets(targetProd).bestIds[0] ?? null)
      : null;

    if (targetProd) {
      isBulkKg = Boolean(
        (normalizeGroceryCategory(targetProd.category) === 'Frutta & Verdura' ||
          !isExplicitNonFoodName(targetProd.name)) &&
          isWeighableLooseItem(targetProd, activeStore)
      );
      isCartPackDiscoveryMode = Boolean(
        target.kind === 'cart' &&
          !targetProd.nonFood &&
          !isBulkKg &&
          !hasExplicitCheckoutPackPrice(targetProd, activeStore)
      );
      isWeightInputMode = Boolean(
        !targetProd.nonFood &&
          (isBulkKg ||
            (!isCartPackDiscoveryMode &&
              !hasExplicitCheckoutPackPrice(targetProd, activeStore)))
      );
      rawStoreUnitPrice = activeStore
        ? getStorePrice(targetProd, activeStore)
        : getBestSupermarkets(targetProd).minPrice;
      checkoutUnit = isWeightInputMode || isCartPackDiscoveryMode
        ? rawStoreUnitPrice
        : getEffectiveCheckoutUnitPrice(rawStoreUnitPrice, targetProd, activeStore);
    }

    if (target.kind === 'cart') {
      existingWeighed = target.cartItem.weighedPrice;
      existingQty = target.cartItem.quantity || 1;
      hasExplicitQty = Math.abs(existingQty - 1) >= 0.0005;
      existingPieceCount = target.cartItem.pieceCount;
    } else if (target.kind === 'catalog') {
      const vKey = target.variantToken
        ? buildVariantSelectionKey(target.item.id, target.variantToken)
        : null;
      const hasVarSelection = (activeVariantSelections[target.item.id]?.length ?? 0) > 0;
      const rawVarQty = vKey ? activeVariantQuantities[vKey] : undefined;
      const fallbackLegacyQty =
        vKey && !hasVarSelection ? activeQuantities[target.item.id] : undefined;
      existingWeighed = activeWeighedPrices[target.item.id];
      hasExplicitQty = vKey
        ? rawVarQty !== undefined || fallbackLegacyQty !== undefined
        : activeQuantities[target.item.id] !== undefined;
      existingQty = vKey
        ? (rawVarQty ?? fallbackLegacyQty ?? 1)
        : (activeQuantities[target.item.id] ?? 1);
      existingPieceCount = activePieceCounts[target.item.id];
    } else {
      existingWeighed = activeWeighedPrices[target.quickItem.id];
      hasExplicitQty = activeQuantities[target.quickItem.id] !== undefined;
      existingQty = activeQuantities[target.quickItem.id] ?? 1;
      existingPieceCount = activePieceCounts[target.quickItem.id];
    }

    const targetLiq = targetProd ? isItemLiquid(targetProd) : false;

    const hasExistingArticlePiecePrice = Boolean(
      targetProd &&
        hasExplicitCheckoutPackPrice(targetProd, activeStore) &&
        checkoutUnit !== null
    );
    setWeighSaveToArticle(!hasExistingArticlePiecePrice);
    setWeighSaving(false);

    if (target.kind === 'catalog') {
      setWeighPriceInput('');
      if (existingPieceCount !== undefined) {
        setWeighCountInput(String(existingPieceCount));
        setWeighQtyInput('');
      } else if (hasExplicitQty) {
        if (isWeightInputMode) {
          setWeighQtyInput(formatWeightInputFromKg(existingQty, targetLiq));
          setWeighCountInput('');
        } else {
          setWeighQtyInput('');
          setWeighCountInput(String(existingQty));
        }
      } else if (existingWeighed !== undefined) {
        setWeighCountInput('');
        setWeighQtyInput(
          isWeightInputMode && rawStoreUnitPrice !== null && rawStoreUnitPrice > 0
            ? formatWeightInputFromKg(existingWeighed / rawStoreUnitPrice, targetLiq)
            : ''
        );
      } else {
        setWeighCountInput('');
        setWeighQtyInput('');
      }
      setWeighLastEdited('qty');
      setWeighTarget(target);
      return;
    }

    setWeighCountInput('');
    if (target.kind === 'cart' && isCartPackDiscoveryMode) {
      const initialCount = existingPieceCount ?? existingQty;
      const initialUnit =
        target.cartItem.tempUnitPrice ??
        (existingWeighed !== undefined && initialCount > 0
          ? Math.round((existingWeighed / initialCount) * 100) / 100
          : null);
      setWeighQtyInput(String(initialCount));
      setWeighPriceInput(initialUnit !== null ? initialUnit.toFixed(2) : '');
      setWeighLastEdited('price');
    } else if (target.kind === 'cart' && !isWeightInputMode) {
      const initialUnit =
        target.cartItem.tempUnitPrice ??
        (existingWeighed !== undefined && existingQty > 0
          ? Math.round((existingWeighed / existingQty) * 100) / 100
          : checkoutUnit);
      setWeighQtyInput(String(existingQty));
      setWeighPriceInput(initialUnit !== null ? initialUnit.toFixed(2) : '');
      setWeighLastEdited('price');
    } else if (existingWeighed !== undefined) {
      setWeighPriceInput(existingWeighed.toFixed(2));
      if (isWeightInputMode && rawStoreUnitPrice !== null && rawStoreUnitPrice > 0) {
        setWeighQtyInput(formatWeightInputFromKg(existingWeighed / rawStoreUnitPrice, targetLiq));
      } else if (!isWeightInputMode && target.kind !== 'quick') {
        setWeighQtyInput(String(existingQty));
      } else {
        setWeighQtyInput('');
      }
      setWeighLastEdited(target.kind === 'cart' ? 'price' : 'qty');
    } else if (isWeightInputMode) {
      if (Math.abs(existingQty - 1) < 0.0005) {
        setWeighQtyInput('');
        setWeighPriceInput('');
        setWeighLastEdited(target.kind === 'cart' ? 'price' : 'qty');
      } else {
        setWeighQtyInput(formatWeightInputFromKg(existingQty, targetLiq));
        setWeighPriceInput(
          checkoutUnit !== null ? (existingQty * checkoutUnit).toFixed(2) : ''
        );
        setWeighLastEdited('qty');
      }
    } else {
      setWeighQtyInput(String(existingQty));
      setWeighPriceInput(
        checkoutUnit !== null ? (existingQty * checkoutUnit).toFixed(2) : ''
      );
      setWeighLastEdited('price');
    }
    setWeighTarget(target);
  }

  function returnCartItemToList(cartId: string) {
    if (readOnly) return;
    const currentCart = localListRef.current.cartItems || [];
    const target = currentCart.find((c) => c.id === cartId);
    if (!target) return;

    const validProdIds = new Set(products.map((p) => p.id));
    updateLocalList((prev) => {
      const nextCart = (prev.cartItems || []).filter((c) => c.id !== cartId);
      const nextIds = [...prev.ids];
      const nextQuick = [...prev.quickItems];
      const nextVariantSelections = { ...(prev.variantSelections || {}) };
      const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      let restoredTouched: string[] = [];

      if (target.kind === 'catalog' && target.productId && validProdIds.has(target.productId)) {
        if (!nextIds.includes(target.productId)) {
          nextIds.push(target.productId);
        }
        sessionAddedIdsRef.current.add(target.productId);
        if (target.variantId) {
          const curVars = nextVariantSelections[target.productId] || [];
          if (!curVars.includes(target.variantId)) {
            nextVariantSelections[target.productId] = [...curVars, target.variantId];
          }
          const vKey = buildVariantSelectionKey(target.productId, target.variantId);
          delete nextVariantQuantities[vKey];
          if (target.listQuantity !== undefined && target.listQuantity > 0) {
            nextVariantQuantities[vKey] = target.listQuantity;
          }
        } else {
          delete nextWeighed[target.productId];
          delete nextQuantities[target.productId];
          delete nextPieceCounts[target.productId];
          if (target.listWeighedPrice !== undefined) {
            nextWeighed[target.productId] = target.listWeighedPrice;
          } else if (target.listPieceCount !== undefined && target.listPieceCount >= 1) {
            nextPieceCounts[target.productId] = target.listPieceCount;
          } else if (target.listQuantity !== undefined && target.listQuantity > 0) {
            nextQuantities[target.productId] = target.listQuantity;
          }
        }
        restoredTouched = [target.productId];
      } else {
        const quickObj: QuickGroceryItem = target.quickItem ?? {
          id: target.id.startsWith('q_') ? target.id.slice(2) : target.id,
          name: target.name,
          category: target.category,
          ...(target.unit ? { unit: target.unit } : {}),
          ...(target.nonFood ? { nonFood: true } : {}),
          ...(!target.nonFood && target.loose !== undefined ? { loose: target.loose } : {}),
          ...(target.buyPlace ? { buyPlace: target.buyPlace } : {}),
        };
        const normKey = normalizeQuickNameKey(quickObj.name);
        const existingQuick = nextQuick.find((q) => normalizeQuickNameKey(q.name) === normKey);
        const destQuickId = existingQuick ? existingQuick.id : quickObj.id;
        if (!existingQuick) {
          nextQuick.unshift(quickObj);
        }
        delete nextWeighed[destQuickId];
        delete nextQuantities[destQuickId];
        delete nextPieceCounts[destQuickId];
        if (target.listWeighedPrice !== undefined) {
          nextWeighed[destQuickId] = target.listWeighedPrice;
        } else if (target.listPieceCount !== undefined && target.listPieceCount >= 1) {
          nextPieceCounts[destQuickId] = target.listPieceCount;
        } else if (target.listQuantity !== undefined && target.listQuantity > 0) {
          nextQuantities[destQuickId] = target.listQuantity;
        }
      }

      return {
        ids: nextIds,
        quickItems: nextQuick,
        variantSelections: nextVariantSelections,
        variantQuantities: nextVariantQuantities,
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        cartItems: nextCart,
        ...incrementTouchedStats(prev, restoredTouched),
      };
    });
    recordLocalEvent('added', [target.name]);
    notifyQuick(`${target.name} rimesso in lista`);
  }

  function removeFromCart(cartId: string) {
    if (readOnly) return;
    const target = (localListRef.current.cartItems || []).find((c) => c.id === cartId);
    updateLocalList((prev) => ({
      ids: prev.ids,
      quickItems: prev.quickItems,
      cartItems: (prev.cartItems || []).filter((c) => c.id !== cartId),
    }));
    if (target) {
      startUndoBanner(`${target.name} tolto dal carrello`, { cartItems: [target] });
    }
  }

  function handleClearCart() {
    if (readOnly || activeCartItems.length === 0) return;
    const currentCart = localListRef.current.cartItems || [];
    updateLocalList((prev) => ({
      ids: prev.ids,
      quickItems: prev.quickItems,
      cartItems: [],
    }));
    if (currentCart.length > 0) {
      startUndoBanner(
        currentCart.length === 1
          ? `${currentCart[0].name} tolto dal carrello`
          : `Carrello svuotato (${currentCart.length})`,
        { cartItems: currentCart }
      );
    }
    notifyQuick('Carrello svuotato · Buoni a 0.00 €');
  }

  function toggleShoppingList(rawItem: GroceryProduct) {
    if (readOnly) return;
    if (isVirtualBrandGroupId(rawItem.id)) return;
    const item = products.find((p) => p.id === rawItem.id) ?? rawItem;
    const skipCart = hideCartAndVouchersRef.current;
    const itemHasVariants = (item.variants?.length ?? 0) > 0;
    const activeSel = itemHasVariants
      ? sanitizeShoppingListIds(localListRef.current.variantSelections?.[item.id] ?? [])
      : [];
    const hasSelectedVars = itemHasVariants && activeSel.length > 0;
    const nextInList = !(localListRef.current.ids.includes(item.id) || hasSelectedVars);
    if (
      !skipCart &&
      nextInList &&
      getCatalogCartStatus(item, localListRef.current.cartItems).isFullyInCart
    ) {
      notifyQuick(`${item.name} è già nel carrello`);
      return;
    }
    const prevQty = localListRef.current.quantities?.[item.id];
    const prevPieceCount = localListRef.current.pieceCounts?.[item.id];
    const prevWeighed = localListRef.current.weighedPrices?.[item.id];
    let wasSessionAdded = false;
    if (nextInList) {
      sessionAddedIdsRef.current.add(item.id);
      recordLocalEvent('added', [item.name]);
      removeFromRecentRemoved((r) => r.productId !== item.id);
    } else {
      if (sessionAddedIdsRef.current.has(item.id)) {
        sessionAddedIdsRef.current.delete(item.id);
        wasSessionAdded = true;
      }
      const validOptionEntries = itemHasVariants ? listProductValidOptionEntries(item) : [];
      if (hasSelectedVars && validOptionEntries.length > 0) {
        const removedBatch: RecentRemovedGroceryEntry[] = [];
        const removedNames: string[] = [];
        const now = Date.now();
        for (const tok of activeSel) {
          const entry = findProductOptionEntry(item, tok);
          if (!entry) continue;
          const vKey = buildVariantSelectionKey(item.id, tok);
          const canonicalKey = buildVariantSelectionKey(item.id, entry.token);
          const vQty =
            localListRef.current.variantQuantities?.[vKey] ??
            localListRef.current.variantQuantities?.[canonicalKey];
          const dispName = entry.fullDisplayName;
          removedNames.push(dispName);
          removedBatch.push({
            entryId: `rem_${now}_${entry.token}`,
            kind: 'catalog',
            productId: item.id,
            variantId: entry.token,
            variantLabel: entry.optionLabel,
            ...(vQty !== undefined && vQty > 0 ? { quantity: vQty } : {}),
            name: dispName,
            category: item.category,
            removedAt: now,
          });
        }
        recordLocalEvent('removed', removedNames.length > 0 ? removedNames : [item.name]);
        if (removedBatch.length > 0) {
          pushRemovedEntries(
            skipCart
              ? removedBatch.length === 1
                ? `${removedBatch[0].name} tolto dalla lista`
                : `${item.name} (${removedBatch.length} opzioni) tolti dalla lista`
              : removedBatch.length === 1
                ? `${removedBatch[0].name} nel carrello`
                : `${item.name} (${removedBatch.length} opzioni) nel carrello`,
            removedBatch,
            skipCart
          );
        }
      } else {
        recordLocalEvent('removed', [item.name]);
        pushRemovedEntries(
          skipCart ? `${item.name} tolto dalla lista` : `${item.name} nel carrello`,
          [
            {
              entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: 'catalog',
              productId: item.id,
              ...(prevQty !== undefined && prevQty > 0 ? { quantity: prevQty } : {}),
              ...(prevPieceCount !== undefined && prevPieceCount >= 1
                ? { pieceCount: prevPieceCount }
                : {}),
              ...(prevWeighed !== undefined ? { weighedPrice: prevWeighed } : {}),
              name: item.name,
              category: item.category,
              removedAt: Date.now(),
            },
          ],
          skipCart
        );
      }
    }
    updateLocalList((prev) => {
      const stats =
        !nextInList && !wasSessionAdded ? incrementBoughtStats(prev, [item.id]) : undefined;
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      const nextVariantSelections = { ...(prev.variantSelections || {}) };
      const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
      const validOptionEntries = itemHasVariants ? listProductValidOptionEntries(item) : [];
      let nextCart = prev.cartItems || [];
      if (nextInList) {
        if (validOptionEntries.length > 0) {
          const defaultVid =
            item.variants && item.variants.length > 0
              ? (activeCatalogVariants[item.id] ?? item.activeVariantId ?? item.variants[0].id)
              : null;
          const preferredTok = buildOptionSelectionToken(defaultVid, null);
          const preferredEntry = preferredTok
            ? findProductOptionEntry(item, preferredTok)
            : undefined;
          const chosenEntry =
            (preferredEntry &&
            (skipCart || !isOptionTokenInCart(item, preferredEntry.token, nextCart))
              ? preferredEntry
              : validOptionEntries.find(
                  (e) => skipCart || !isOptionTokenInCart(item, e.token, nextCart)
                )) ??
            preferredEntry ??
            validOptionEntries[0];
          nextVariantSelections[item.id] = [chosenEntry.token];
        } else {
          delete nextVariantSelections[item.id];
        }
      } else {
        if (hasSelectedVars && validOptionEntries.length > 0) {
          for (const tok of activeSel) {
            const entry = findProductOptionEntry(item, tok);
            const vKey = buildVariantSelectionKey(item.id, tok);
            const canonicalKey = entry
              ? buildVariantSelectionKey(item.id, entry.token)
              : vKey;
            const vQty = nextVariantQuantities[vKey] ?? nextVariantQuantities[canonicalKey];
            if (!skipCart && entry) {
              const resolvedView = resolveGroceryProductVariantView(item, entry.token);
              nextCart = upsertCartEntry(nextCart, {
                id: `c_${canonicalKey}`,
                kind: 'catalog',
                productId: item.id,
                variantId: entry.token,
                variantLabel: entry.optionLabel,
                name: entry.fullDisplayName,
                category: item.category,
                unit: resolvedView.unit || item.unit,
                ...(item.nonFood ? { nonFood: true } : {}),
                ...(!item.nonFood && item.loose !== undefined ? { loose: item.loose } : {}),
                ...(resolvedView.buyPlace || item.buyPlace
                  ? { buyPlace: resolvedView.buyPlace || item.buyPlace }
                  : {}),
                quantity: vQty && vQty > 0 ? vQty : 1,
                ...(vQty !== undefined && vQty > 0 ? { listQuantity: vQty } : {}),
              });
            }
            delete nextVariantQuantities[vKey];
            delete nextVariantQuantities[canonicalKey];
          }
          delete nextVariantSelections[item.id];
        } else {
          if (!skipCart) {
            nextCart = upsertCartEntry(prev.cartItems, {
              id: `c_${item.id}`,
              kind: 'catalog',
              productId: item.id,
              name: item.name,
              category: item.category,
              unit: item.unit,
              ...(item.nonFood ? { nonFood: true } : {}),
              ...(!item.nonFood && item.loose !== undefined ? { loose: item.loose } : {}),
              ...(item.buyPlace ? { buyPlace: item.buyPlace } : {}),
              quantity: prevQty && prevQty > 0 ? prevQty : 1,
              ...(prevPieceCount !== undefined && prevPieceCount >= 1
                ? { pieceCount: prevPieceCount }
                : {}),
              ...(prevWeighed !== undefined ? { weighedPrice: prevWeighed } : {}),
              ...(prevQty !== undefined && prevQty > 0 ? { listQuantity: prevQty } : {}),
              ...(prevPieceCount !== undefined && prevPieceCount >= 1
                ? { listPieceCount: prevPieceCount }
                : {}),
              ...(prevWeighed !== undefined ? { listWeighedPrice: prevWeighed } : {}),
            });
          }
        }
        delete nextQuantities[item.id];
        delete nextPieceCounts[item.id];
        delete nextWeighed[item.id];
        delete nextVariantSelections[item.id];
      }
      return {
        ids: nextInList
          ? prev.ids.includes(item.id)
            ? prev.ids
            : [...prev.ids, item.id]
          : prev.ids.filter((id) => id !== item.id),
        quickItems: prev.quickItems,
        variantSelections: nextVariantSelections,
        variantQuantities: nextVariantQuantities,
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        cartItems: nextCart,
        ...stats,
        ...incrementTouchedStats(prev, [item.id]),
      };
    });
  }

  function toggleVariantShoppingList(
    rawItem: GroceryProduct,
    variantId: string,
    options?: { moveToCart?: boolean; alsoRemoveTokens?: string[] }
  ) {
    if (readOnly) return;
    const skipCart = hideCartAndVouchersRef.current;
    const moveToCart = skipCart ? false : (options?.moveToCart ?? true);
    const recordAsDirectRemoval = moveToCart || skipCart;
    const item = products.find((p) => p.id === rawItem.id) ?? rawItem;
    const optionEntry = findProductOptionEntry(item, variantId);
    if (!optionEntry) {
      toggleShoppingList(item);
      return;
    }
    const optionToken = optionEntry.token;
    const resolvedView = resolveGroceryProductVariantView(item, optionToken);
    const selKey = buildVariantSelectionKey(item.id, optionToken);
    const rawCurrentSel = sanitizeShoppingListIds(
      localListRef.current.variantSelections?.[item.id] ?? []
    );
    const legacyOptionEntries =
      rawCurrentSel.length === 0 && localListRef.current.ids.includes(item.id)
        ? listProductValidOptionEntries(item)
        : [];
    const currentSel =
      legacyOptionEntries.length > 0 ? [legacyOptionEntries[0].token] : rawCurrentSel;
    const matchesOptionToken = (tok: string) =>
      tok === optionToken || findProductOptionEntry(item, tok)?.token === optionToken;
    const extraRemovalSet = new Set<string>(
      (options?.alsoRemoveTokens ?? []).map(
        (t) => findProductOptionEntry(item, t)?.token ?? t
      )
    );
    const matchesRemovalToken = (tok: string) => {
      if (matchesOptionToken(tok)) return true;
      if (extraRemovalSet.size === 0) return false;
      const canonical = findProductOptionEntry(item, tok)?.token ?? tok;
      return extraRemovalSet.has(tok) || extraRemovalSet.has(canonical);
    };
    const matchedExistingTokens = currentSel.filter(matchesRemovalToken);
    const isCurrentlyIn = currentSel.some(matchesOptionToken) || matchedExistingTokens.length > 0;
    const nextSel = isCurrentlyIn
      ? currentSel.filter((id) => !matchesRemovalToken(id))
      : [...currentSel, optionToken];
    const dispName = optionEntry.fullDisplayName;
    if (
      !skipCart &&
      !isCurrentlyIn &&
      isOptionTokenInCart(item, optionToken, localListRef.current.cartItems)
    ) {
      notifyQuick(`${dispName} è già nel carrello`);
      return;
    }
    const prevQty =
      localListRef.current.variantQuantities?.[selKey] ??
      matchedExistingTokens
        .map((t) => localListRef.current.variantQuantities?.[buildVariantSelectionKey(item.id, t)])
        .find((q) => q !== undefined) ??
      (legacyOptionEntries.length > 0 ? localListRef.current.quantities?.[item.id] : undefined);
    let wasSessionAdded = false;

    if (!isCurrentlyIn) {
      sessionAddedIdsRef.current.add(item.id);
      recordLocalEvent('added', [dispName]);
      removeFromRecentRemoved(
        (r) =>
          !(
            r.productId === item.id &&
            (r.variantId === optionToken ||
              (r.variantId ? findProductOptionEntry(item, r.variantId)?.token === optionToken : false))
          )
      );
    } else {
      if (nextSel.length === 0 && sessionAddedIdsRef.current.has(item.id)) {
        sessionAddedIdsRef.current.delete(item.id);
        wasSessionAdded = true;
      }
      recordLocalEvent('removed', [dispName]);
      if (recordAsDirectRemoval) {
        pushRemovedEntries(
          skipCart ? `${dispName} tolto dalla lista` : `${dispName} nel carrello`,
          [
            {
              entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              kind: 'catalog',
              productId: item.id,
              variantId: optionToken,
              variantLabel: optionEntry.optionLabel,
              ...(prevQty !== undefined && prevQty > 0 ? { quantity: prevQty } : {}),
              name: dispName,
              category: item.category,
              removedAt: Date.now(),
            },
          ],
          skipCart
        );
      }
    }

    updateLocalList((prev) => {
      const nextVariantSelections = { ...(prev.variantSelections || {}) };
      const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
      const nextQuantities = { ...(prev.quantities || {}) };
      if (nextSel.length > 0) {
        nextVariantSelections[item.id] = nextSel;
      } else {
        delete nextVariantSelections[item.id];
      }
      let nextCart = prev.cartItems || [];
      if (isCurrentlyIn) {
        if (moveToCart) {
          nextCart = upsertCartEntry(prev.cartItems, {
            id: `c_${selKey}`,
            kind: 'catalog',
            productId: item.id,
            variantId: optionToken,
            variantLabel: optionEntry.optionLabel,
            name: dispName,
            category: item.category,
            unit: resolvedView.unit || item.unit,
            ...(item.nonFood ? { nonFood: true } : {}),
            ...(!item.nonFood && item.loose !== undefined ? { loose: item.loose } : {}),
            ...(resolvedView.buyPlace || item.buyPlace
              ? { buyPlace: resolvedView.buyPlace || item.buyPlace }
              : {}),
            quantity: prevQty && prevQty > 0 ? prevQty : 1,
            ...(prevQty !== undefined && prevQty > 0 ? { listQuantity: prevQty } : {}),
          });
        }
        delete nextVariantQuantities[selKey];
        for (const t of matchedExistingTokens) {
          delete nextVariantQuantities[buildVariantSelectionKey(item.id, t)];
        }
        if (nextSel.length === 0) {
          delete nextQuantities[item.id];
        }
      }
      const nextIds =
        nextSel.length > 0
          ? prev.ids.includes(item.id)
            ? prev.ids
            : [...prev.ids, item.id]
          : prev.ids.filter((id) => id !== item.id);
      const stats =
        isCurrentlyIn && recordAsDirectRemoval && nextSel.length === 0 && !wasSessionAdded
          ? incrementBoughtStats(prev, [item.id])
          : undefined;
      return {
        ids: nextIds,
        quickItems: prev.quickItems,
        variantSelections: nextVariantSelections,
        variantQuantities: nextVariantQuantities,
        quantities: nextQuantities,
        cartItems: nextCart,
        ...stats,
        ...incrementTouchedStats(prev, [item.id]),
      };
    });
  }

  function toggleVariantCart(rawItem: GroceryProduct, variantId: string) {
    if (readOnly) return;
    const item = products.find((p) => p.id === rawItem.id) ?? rawItem;
    const optionEntry = findProductOptionEntry(item, variantId);
    if (!optionEntry) return;
    const optionToken = optionEntry.token;
    const resolvedView = resolveGroceryProductVariantView(item, optionToken);
    const selKey = buildVariantSelectionKey(item.id, optionToken);
    const currentSel = sanitizeShoppingListIds(
      localListRef.current.variantSelections?.[item.id] ?? []
    );
    const matchesOptionToken = (tok: string) =>
      tok === optionToken || findProductOptionEntry(item, tok)?.token === optionToken;
    if (currentSel.some(matchesOptionToken)) {
      toggleVariantShoppingList(item, optionToken, { moveToCart: true });
      return;
    }
    const dispName = optionEntry.fullDisplayName;
    const isAlreadyInCart = (localListRef.current.cartItems ?? []).some(
      (c) =>
        c.id === `c_${selKey}` ||
        (c.kind === 'catalog' &&
          c.productId === item.id &&
          ((c.variantId ?? '') === optionToken ||
            (c.variantId ? findProductOptionEntry(item, c.variantId)?.token === optionToken : false)))
    );
    updateLocalList((prev) => {
      const prevCart = sanitizeCartGroceryItems(prev.cartItems);
      const nextCart = isAlreadyInCart
        ? prevCart.filter(
            (c) =>
              !(
                c.id === `c_${selKey}` ||
                (c.kind === 'catalog' &&
                  c.productId === item.id &&
                  ((c.variantId ?? '') === optionToken ||
                    (c.variantId
                      ? findProductOptionEntry(item, c.variantId)?.token === optionToken
                      : false)))
              )
          )
        : upsertCartEntry(prevCart, {
            id: `c_${selKey}`,
            kind: 'catalog',
            productId: item.id,
            variantId: optionToken,
            variantLabel: optionEntry.optionLabel,
            name: dispName,
            category: item.category,
            unit: resolvedView.unit || item.unit,
            ...(item.nonFood ? { nonFood: true } : {}),
            ...(!item.nonFood && item.loose !== undefined ? { loose: item.loose } : {}),
            ...(resolvedView.buyPlace || item.buyPlace
              ? { buyPlace: resolvedView.buyPlace || item.buyPlace }
              : {}),
            quantity: 1,
          });
      const stats = !isAlreadyInCart ? incrementBoughtStats(prev, [item.id]) : undefined;
      return {
        ids: prev.ids,
        quickItems: prev.quickItems,
        cartItems: nextCart,
        ...stats,
        ...incrementTouchedStats(prev, [item.id]),
      };
    });
    if (!isAlreadyInCart) {
      recordLocalEvent('removed', [dispName]);
      notifyQuick(`${dispName} nel carrello`);
    }
  }

  function ensureVariantInShoppingList(rawItem: GroceryProduct, variantId: string) {
    if (readOnly) return;
    const item = products.find((p) => p.id === rawItem.id) ?? rawItem;
    const optionEntry = findProductOptionEntry(item, variantId);
    if (!optionEntry) {
      ensureInShoppingList(item);
      return;
    }
    const optionToken = optionEntry.token;
    const rawCurrentSel = sanitizeShoppingListIds(
      localListRef.current.variantSelections?.[item.id] ?? []
    );
    const legacyOptionEntries =
      rawCurrentSel.length === 0 && localListRef.current.ids.includes(item.id)
        ? listProductValidOptionEntries(item)
        : [];
    const currentSel =
      legacyOptionEntries.length > 0 ? [legacyOptionEntries[0].token] : rawCurrentSel;
    const dispName = optionEntry.fullDisplayName;
    if (
      currentSel.some(
        (tok) => tok === optionToken || findProductOptionEntry(item, tok)?.token === optionToken
      )
    ) {
      notifyQuick(`${dispName} è già in lista`);
      return;
    }
    if (
      !hideCartAndVouchersRef.current &&
      isOptionTokenInCart(item, optionToken, localListRef.current.cartItems)
    ) {
      notifyQuick(`${dispName} è già nel carrello`);
      return;
    }
    toggleVariantShoppingList(item, optionToken);
    notifyQuick(`${dispName} aggiunto alla lista`);
  }

  function setVariantQuantity(
    productId: string,
    variantId: string,
    nextQty: number,
    allowExplicitOne = false
  ) {
    if (readOnly) return;
    const rounded = Math.round(nextQty * 1000) / 1000;
    const selKey = buildVariantSelectionKey(productId, variantId);
    updateLocalList((prev) => {
      const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      delete nextPieceCounts[productId];
      delete nextWeighed[productId];
      if (
        !Number.isFinite(rounded) ||
        rounded <= 0 ||
        (!allowExplicitOne && Math.abs(rounded - 1) < 0.0005)
      ) {
        delete nextVariantQuantities[selKey];
      } else {
        nextVariantQuantities[selKey] = Math.min(99, rounded);
      }
      return {
        ids: prev.ids,
        quickItems: prev.quickItems,
        variantQuantities: nextVariantQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        ...incrementTouchedStats(prev, [productId]),
      };
    });
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const liveProduct =
      products.find((p) => p.id === pendingDelete.product.id) ?? pendingDelete.product;
    const deletedId = liveProduct.id;
    const sepVarId = pendingDelete.separateVariantId;
    setDeleting(true);
    try {
      if (sepVarId) {
        const removalPlan = removeVariantFromProductPayload(liveProduct, sepVarId);
        if (removalPlan) {
          await onUpdateProduct(deletedId, removalPlan.updatedPayload);
          const survivorProduct: GroceryProduct = {
            id: deletedId,
            ...removalPlan.updatedPayload,
          };
          const survivorHasFormats = (survivorProduct.formats?.length ?? 0) > 0;
          const survivorFirstFmtId = survivorProduct.formats?.[0]?.id;

          updateLocalList((prev) => {
            const wasInList = prev.ids.includes(deletedId);
            const prevSels = sanitizeShoppingListIds(prev.variantSelections?.[deletedId] ?? []);
            const nextVariantSelections = { ...(prev.variantSelections || {}) };
            const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
            const nextQuantities = { ...(prev.quantities || {}) };
            const keyPrefix = `${deletedId}::`;
            let nextIds = [...prev.ids];

            let nextCart = (prev.cartItems || []).filter((c) => {
              if (c.kind !== 'catalog' || c.productId !== deletedId) return true;
              if (!c.variantId) return true;
              return parseOptionSelectionToken(c.variantId).variantId !== sepVarId;
            });

            if (removalPlan.collapsedToStandalone) {
              const oldSurvivorVarQtys: Record<string, number> = {};
              for (const k of Object.keys(nextVariantQuantities)) {
                if (k.startsWith(keyPrefix)) {
                  const tok = k.slice(keyPrefix.length);
                  if (parseOptionSelectionToken(tok).variantId !== sepVarId) {
                    oldSurvivorVarQtys[tok] = nextVariantQuantities[k];
                  }
                  delete nextVariantQuantities[k];
                }
              }
              const survivorSels = prevSels.filter(
                (tok) => parseOptionSelectionToken(tok).variantId !== sepVarId
              );
              const survivorWasFirstLegacy =
                prevSels.length === 0 &&
                wasInList &&
                liveProduct.variants?.[0]?.id !== sepVarId;
              const survivorWasInList = survivorSels.length > 0 || survivorWasFirstLegacy;

              delete nextVariantSelections[deletedId];
              delete nextQuantities[deletedId];

              if (survivorWasInList) {
                if (survivorHasFormats) {
                  const migratedToks: string[] = [];
                  if (survivorSels.length > 0) {
                    for (const oldTok of survivorSels) {
                      const fmtId = parseOptionSelectionToken(oldTok).formatId ?? survivorFirstFmtId;
                      const candTok = fmtId ? buildOptionSelectionToken(null, fmtId) : null;
                      const entry = candTok
                        ? findProductOptionEntry(survivorProduct, candTok)
                        : undefined;
                      const finalTok =
                        entry?.token ??
                        (survivorFirstFmtId
                          ? buildOptionSelectionToken(null, survivorFirstFmtId)
                          : null);
                      if (finalTok) {
                        if (!migratedToks.includes(finalTok)) migratedToks.push(finalTok);
                        const oldQ = oldSurvivorVarQtys[oldTok];
                        if (oldQ !== undefined && oldQ > 0 && Math.abs(oldQ - 1) >= 0.0005) {
                          nextVariantQuantities[buildVariantSelectionKey(deletedId, finalTok)] =
                            oldQ;
                        }
                      }
                    }
                  } else if (survivorFirstFmtId) {
                    const fallbackTok = buildOptionSelectionToken(null, survivorFirstFmtId);
                    if (fallbackTok) migratedToks.push(fallbackTok);
                  }
                  if (migratedToks.length > 0) {
                    nextVariantSelections[deletedId] = migratedToks;
                  }
                } else {
                  const carriedQty =
                    survivorSels
                      .map((tok) => oldSurvivorVarQtys[tok])
                      .find((q) => q !== undefined && q > 0) ?? prev.quantities?.[deletedId];
                  if (
                    carriedQty !== undefined &&
                    carriedQty > 0 &&
                    Math.abs(carriedQty - 1) >= 0.0005
                  ) {
                    nextQuantities[deletedId] = carriedQty;
                  }
                }
                if (!nextIds.includes(deletedId)) nextIds.push(deletedId);
              } else {
                nextIds = nextIds.filter((id) => id !== deletedId);
              }

              nextCart = nextCart.map((c) => {
                if (c.kind !== 'catalog' || c.productId !== deletedId) return c;
                if (survivorHasFormats) {
                  const parsed = parseOptionSelectionToken(c.variantId);
                  const fmtId = parsed.formatId ?? survivorFirstFmtId;
                  const candTok = fmtId ? buildOptionSelectionToken(null, fmtId) : null;
                  const entry = candTok ? findProductOptionEntry(survivorProduct, candTok) : undefined;
                  if (entry) {
                    const selKey = buildVariantSelectionKey(deletedId, entry.token);
                    return {
                      ...c,
                      id: `c_${selKey}`,
                      variantId: entry.token,
                      variantLabel: entry.optionLabel,
                      name: entry.fullDisplayName,
                    };
                  }
                }
                const { variantId: _v, variantLabel: _vl, ...rest } = c;
                return {
                  ...rest,
                  id: `c_${deletedId}`,
                  name: survivorProduct.name,
                };
              });
            } else {
              const keptSels = prevSels.filter(
                (tok) => parseOptionSelectionToken(tok).variantId !== sepVarId
              );
              for (const k of Object.keys(nextVariantQuantities)) {
                if (k.startsWith(keyPrefix)) {
                  const tok = k.slice(keyPrefix.length);
                  if (parseOptionSelectionToken(tok).variantId === sepVarId) {
                    delete nextVariantQuantities[k];
                  }
                }
              }
              if (keptSels.length > 0) {
                nextVariantSelections[deletedId] = keptSels;
                if (!nextIds.includes(deletedId)) nextIds.push(deletedId);
              } else {
                delete nextVariantSelections[deletedId];
                nextIds = nextIds.filter((id) => id !== deletedId);
              }
            }

            return {
              ids: nextIds,
              quickItems: prev.quickItems,
              variantSelections: nextVariantSelections,
              variantQuantities: nextVariantQuantities,
              quantities: nextQuantities,
              pieceCounts: prev.pieceCounts,
              weighedPrices: prev.weighedPrices,
              cartItems: nextCart,
              purchaseCounts: prev.purchaseCounts,
              lastBoughtAt: prev.lastBoughtAt,
              ...incrementTouchedStats(prev, [deletedId]),
            };
          });
          setPendingDelete(null);
          return;
        }
      }

      await onDeleteProduct(deletedId);
      updateLocalList((prev) => {
        const nextCounts = { ...(prev.purchaseCounts || {}) };
        const nextLast = { ...(prev.lastBoughtAt || {}) };
        const nextTouched = { ...(prev.lastTouchedAt || {}) };
        const nextQuantities = { ...(prev.quantities || {}) };
        const nextPieceCounts = { ...(prev.pieceCounts || {}) };
        const nextWeighed = { ...(prev.weighedPrices || {}) };
        const nextVariantSelections = { ...(prev.variantSelections || {}) };
        const nextVariantQuantities = { ...(prev.variantQuantities || {}) };
        delete nextCounts[deletedId];
        delete nextLast[deletedId];
        delete nextTouched[deletedId];
        delete nextQuantities[deletedId];
        delete nextPieceCounts[deletedId];
        delete nextWeighed[deletedId];
        delete nextVariantSelections[deletedId];
        for (const k of Object.keys(nextVariantQuantities)) {
          if (k.startsWith(`${deletedId}:`)) {
            delete nextVariantQuantities[k];
          }
        }
        return {
          ids: prev.ids.filter((id) => id !== deletedId),
          quickItems: prev.quickItems,
          variantSelections: nextVariantSelections,
          variantQuantities: nextVariantQuantities,
          quantities: nextQuantities,
          pieceCounts: nextPieceCounts,
          weighedPrices: nextWeighed,
          cartItems: (prev.cartItems || []).filter(
            (c) => c.productId !== deletedId && c.id !== `c_${deletedId}`
          ),
          purchaseCounts: nextCounts,
          lastBoughtAt: nextLast,
          lastTouchedAt: nextTouched,
        };
      });
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const shoppingListItems = useMemo(
    () => effectiveProducts.filter((p) => p.inShoppingList),
    [effectiveProducts]
  );

  const activeQuickItems = useMemo(
    () =>
      readOnly
        ? cloudShoppingListState?.quickItems ?? []
        : localList.quickItems,
    [readOnly, cloudShoppingListState?.quickItems, localList.quickItems]
  );

  const totalShoppingListCount = useMemo(() => {
    if (variantDisplayMode === 'separate') {
      const sepCatalogCount = catalogProductsForDisplay.filter((p) => p.inShoppingList).length;
      return sepCatalogCount + activeQuickItems.length;
    }
    const catalogCount = shoppingListItems.reduce((acc, p) => {
      if ((p.variants?.length ?? 0) > 0) {
        const sel = activeVariantSelections[p.id];
        return acc + (sel && sel.length > 0 ? sel.length : 1);
      }
      return acc + 1;
    }, 0);
    return catalogCount + activeQuickItems.length;
  }, [
    variantDisplayMode,
    catalogProductsForDisplay,
    shoppingListItems,
    activeVariantSelections,
    activeQuickItems.length,
  ]);

  const isItemExcludedByAlimentiFilter = (
    item:
      | Pick<GroceryProduct, 'name' | 'nonFood' | 'category'>
      | Pick<QuickGroceryItem, 'name' | 'nonFood' | 'category'>
  ): boolean => isNonFoodGroceryItem(item) || isExplicitNonFoodName(item.name);

  const visibleShoppingListItems = useMemo(
    () =>
      excludeNonFoodInList
        ? shoppingListItems.filter((p) => !isItemExcludedByAlimentiFilter(p))
        : shoppingListItems,
    [shoppingListItems, excludeNonFoodInList]
  );

  const visibleQuickItemsUnfiltered = useMemo(
    () =>
      excludeNonFoodInList
        ? activeQuickItems.filter((q) => !isItemExcludedByAlimentiFilter(q))
        : activeQuickItems,
    [activeQuickItems, excludeNonFoodInList]
  );

  const hiddenNonFoodInListCount = useMemo(
    () =>
      shoppingListItems.filter((p) => isItemExcludedByAlimentiFilter(p)).length +
      activeQuickItems.filter((q) => isItemExcludedByAlimentiFilter(q)).length,
    [shoppingListItems, activeQuickItems]
  );

  const visibleShoppingListCount = useMemo(() => {
    if (variantDisplayMode === 'separate') {
      const sepCatalogCount = catalogProductsForDisplay.filter(
        (p) =>
          p.inShoppingList && (!excludeNonFoodInList || !isItemExcludedByAlimentiFilter(p))
      ).length;
      return sepCatalogCount + visibleQuickItemsUnfiltered.length;
    }
    const catalogCount = visibleShoppingListItems.reduce((acc, p) => {
      if ((p.variants?.length ?? 0) > 0) {
        const sel = activeVariantSelections[p.id];
        return acc + (sel && sel.length > 0 ? sel.length : 1);
      }
      return acc + 1;
    }, 0);
    return catalogCount + visibleQuickItemsUnfiltered.length;
  }, [
    variantDisplayMode,
    catalogProductsForDisplay,
    excludeNonFoodInList,
    visibleShoppingListItems,
    activeVariantSelections,
    visibleQuickItemsUnfiltered.length,
  ]);

  const filteredQuickItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleQuickItemsUnfiltered
      .filter((item) => {
        const normCat = normalizeGroceryCategory(item.category, item.name);
        if (selectedCategory !== 'all' && normCat !== selectedCategory) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          normCat.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sort.key === 'category') {
          const catDiff = compareGroceryCategories(a.category, b.category, sort.dir);
          return catDiff !== 0 ? catDiff : compareSortValues(a.name, b.name, 'asc');
        }
        if (sort.key === 'name') {
          return compareSortValues(a.name, b.name, sort.dir);
        }
        return compareSortValues(a.name, b.name, 'asc');
      });
  }, [visibleQuickItemsUnfiltered, searchQuery, selectedCategory, sort]);

  const catalogPickerItems = useMemo(() => {
    const q = normalizeQuickNameKey(quickAddText);
    return catalogProductsForDisplay
      .filter((p) => !q || normalizeQuickNameKey(p.name).includes(q))
      .sort((a, b) => compareByGrocerySort(a, b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogProductsForDisplay, quickAddText, sort, bestStoreFilter]);

  const quickMatches = useMemo(() => {
    const raw = quickAddText.trim();
    if (!raw) {
      return {
        matches: [] as GroceryProduct[],
        suggestions: [] as SmartSuggestionItem[],
        exactMatch: null as GroceryProduct | null,
        exactQuickMatch: null as QuickGroceryItem | null,
        guessedCategory: 'Dispensa',
      };
    }
    const res = runSmartGrocerySearch(
      catalogProductsForDisplay,
      localList.quickItems,
      raw,
      variantDisplayMode === 'separate' ? originByDisplayId : undefined,
      variantDisplayMode !== 'separate' ? brandGroupByDisplayId : undefined
    );
    return {
      matches: res.catalogMatches.slice(0, 8).map((entry) => entry.product),
      suggestions: res.suggestions.slice(0, 10),
      exactMatch: res.exactCatalogMatch,
      exactQuickMatch: res.exactQuickMatch,
      guessedCategory: inferGroceryCategory(raw) || 'Casa & Altro',
    };
  }, [
    catalogProductsForDisplay,
    localList.quickItems,
    quickAddText,
    variantDisplayMode,
    originByDisplayId,
    brandGroupByDisplayId,
  ]);

  function ensureInShoppingList(rawItem: GroceryProduct) {
    if (readOnly) return;
    if (isVirtualBrandGroupId(rawItem.id)) return;
    const item = products.find((p) => p.id === rawItem.id) ?? rawItem;
    const itemHasVariants = (item.variants?.length ?? 0) > 0;
    const hasSelectedVars =
      itemHasVariants && (localListRef.current.variantSelections?.[item.id]?.length ?? 0) > 0;
    if (localListRef.current.ids.includes(item.id) || hasSelectedVars) {
      notifyQuick(`${item.name} è già in lista`);
      return;
    }
    if (
      !hideCartAndVouchersRef.current &&
      getCatalogCartStatus(item, localListRef.current.cartItems).isFullyInCart
    ) {
      notifyQuick(`${item.name} è già nel carrello`);
      return;
    }
    sessionAddedIdsRef.current.add(item.id);
    recordLocalEvent('added', [item.name]);
    removeFromRecentRemoved((r) => r.productId !== item.id);
    updateLocalList((prev) => {
      const nextVariantSelections = { ...(prev.variantSelections || {}) };
      const validOptionEntries = itemHasVariants ? listProductValidOptionEntries(item) : [];
      if (validOptionEntries.length > 0) {
        const defaultVid =
          item.variants && item.variants.length > 0
            ? (activeCatalogVariants[item.id] ?? item.activeVariantId ?? item.variants[0].id)
            : null;
        const preferredTok = buildOptionSelectionToken(defaultVid, null);
        const preferredEntry = preferredTok ? findProductOptionEntry(item, preferredTok) : undefined;
        const chosenEntry =
          (preferredEntry &&
          (hideCartAndVouchersRef.current ||
            !isOptionTokenInCart(item, preferredEntry.token, prev.cartItems))
            ? preferredEntry
            : validOptionEntries.find(
                (e) =>
                  hideCartAndVouchersRef.current ||
                  !isOptionTokenInCart(item, e.token, prev.cartItems)
              )) ??
          preferredEntry ??
          validOptionEntries[0];
        nextVariantSelections[item.id] = [chosenEntry.token];
      } else {
        delete nextVariantSelections[item.id];
      }
      return {
        ids: prev.ids.includes(item.id) ? prev.ids : [...prev.ids, item.id],
        quickItems: prev.quickItems,
        variantSelections: nextVariantSelections,
        ...incrementTouchedStats(prev, [item.id]),
      };
    });
    notifyQuick(`${item.name} aggiunto alla lista`);
  }

  const activeQuantities = useMemo(
    () =>
      sanitizeGroceryQuantities(
        readOnly ? cloudShoppingListState?.quantities : localList.quantities
      ),
    [readOnly, cloudShoppingListState?.quantities, localList.quantities]
  );

  const activePieceCounts = useMemo(
    () =>
      sanitizeGroceryPieceCounts(
        readOnly ? cloudShoppingListState?.pieceCounts : localList.pieceCounts
      ),
    [readOnly, cloudShoppingListState?.pieceCounts, localList.pieceCounts]
  );

  const activeWeighedPrices = useMemo(
    () =>
      sanitizeGroceryWeighedPrices(
        readOnly ? cloudShoppingListState?.weighedPrices : localList.weighedPrices
      ),
    [readOnly, cloudShoppingListState?.weighedPrices, localList.weighedPrices]
  );

  const rawActiveCartItems = useMemo(
    () =>
      sanitizeCartGroceryItems(
        readOnly ? cloudShoppingListState?.cartItems : localList.cartItems
      ),
    [readOnly, cloudShoppingListState?.cartItems, localList.cartItems]
  );

  const activeCartItems = useMemo(
    () => (hideCartAndVouchers ? [] : rawActiveCartItems),
    [hideCartAndVouchers, rawActiveCartItems]
  );

  useEffect(() => {
    if (activeCartItems.length === 0) {
      setDesktopCartExpanded(false);
    }
  }, [activeCartItems.length]);

  function removeQuickItem(quickId: string) {
    if (readOnly) return;
    const skipCart = hideCartAndVouchersRef.current;
    const target = localListRef.current.quickItems.find((q) => q.id === quickId);
    const prevQty = localListRef.current.quantities?.[quickId];
    const prevPieceCount = localListRef.current.pieceCounts?.[quickId];
    const prevWeighed = localListRef.current.weighedPrices?.[quickId];
    if (target) {
      recordLocalEvent('removed', [target.name]);
      pushRemovedEntries(
        skipCart ? `${target.name} tolto dalla lista` : `${target.name} nel carrello`,
        [
          {
            entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            kind: 'quick',
            quickItem: target,
            ...(prevQty !== undefined && prevQty > 0 ? { quantity: prevQty } : {}),
            ...(prevPieceCount !== undefined && prevPieceCount >= 1
              ? { pieceCount: prevPieceCount }
              : {}),
            ...(prevWeighed !== undefined ? { weighedPrice: prevWeighed } : {}),
            name: target.name,
            category: target.category,
            removedAt: Date.now(),
          },
        ],
        skipCart
      );
    }
    updateLocalList((prev) => {
      const nextQuantities = { ...(prev.quantities || {}) };
      const nextPieceCounts = { ...(prev.pieceCounts || {}) };
      const nextWeighed = { ...(prev.weighedPrices || {}) };
      delete nextQuantities[quickId];
      delete nextPieceCounts[quickId];
      delete nextWeighed[quickId];
      const nextCart =
        !skipCart && target
          ? upsertCartEntry(prev.cartItems, {
              id: `q_${target.id}`,
              kind: 'quick',
              quickItem: target,
              name: target.name,
              category: target.category,
              ...(target.unit ? { unit: target.unit } : {}),
              ...(target.nonFood ? { nonFood: true } : {}),
              ...(!target.nonFood && target.loose !== undefined ? { loose: target.loose } : {}),
              ...(target.buyPlace ? { buyPlace: target.buyPlace } : {}),
              quantity: prevQty && prevQty > 0 ? prevQty : 1,
              ...(prevPieceCount !== undefined && prevPieceCount >= 1
                ? { pieceCount: prevPieceCount }
                : {}),
              ...(prevWeighed !== undefined ? { weighedPrice: prevWeighed } : {}),
              ...(prevQty !== undefined && prevQty > 0 ? { listQuantity: prevQty } : {}),
              ...(prevPieceCount !== undefined && prevPieceCount >= 1
                ? { listPieceCount: prevPieceCount }
                : {}),
              ...(prevWeighed !== undefined ? { listWeighedPrice: prevWeighed } : {}),
            })
          : prev.cartItems || [];
      return {
        ids: prev.ids,
        quickItems: prev.quickItems.filter((q) => q.id !== quickId),
        quantities: nextQuantities,
        pieceCounts: nextPieceCounts,
        weighedPrices: nextWeighed,
        cartItems: nextCart,
      };
    });
  }

  function addQuickItemByName(rawName: string): boolean {
    const formatted = formatGroceryProductName(rawName);
    if (!formatted || readOnly) return false;

    const qNorm = normalizeQuickNameKey(formatted);
    const displayMatchPool =
      variantDisplayMode === 'separate' ? catalogProductsForDisplay : effectiveProducts;
    const matchedCatalog =
      displayMatchPool.find((p) => normalizeQuickNameKey(p.name) === qNorm) ||
      displayMatchPool.find((p) => areGroceryNamesEquivalent(p.name, formatted)) ||
      (variantDisplayMode === 'separate'
        ? catalogProductsForDisplay.find((p) => {
            const sep = originByDisplayId.get(p.id);
            if (!sep) return false;
            const baseMatch =
              normalizeQuickNameKey(sep.baseProduct.name) === qNorm ||
              areGroceryNamesEquivalent(sep.baseProduct.name, formatted);
            if (!baseMatch) return false;
            const classicVar = findClassicVariantForProduct(sep.baseProduct);
            return Boolean(classicVar && sep.entry.variantId === classicVar.id);
          })
        : undefined);
    if (matchedCatalog) {
      const sepOrigin = originByDisplayId.get(matchedCatalog.id);
      if (sepOrigin) {
        if (matchedCatalog.inShoppingList) {
          notifyQuick(`${matchedCatalog.name} è già in lista`);
          return true;
        }
        if (
          !hideCartAndVouchersRef.current &&
          getCatalogCartStatus(
            sepOrigin.baseProduct,
            localListRef.current.cartItems,
            sepOrigin
          ).isFullyInCart
        ) {
          notifyQuick(`${matchedCatalog.name} è già nel carrello`);
          return false;
        }
        ensureVariantInShoppingList(sepOrigin.baseProduct, sepOrigin.entry.token);
        return true;
      }
      if (
        !hideCartAndVouchersRef.current &&
        !matchedCatalog.inShoppingList &&
        getCatalogCartStatus(matchedCatalog, localListRef.current.cartItems).isFullyInCart
      ) {
        notifyQuick(`${matchedCatalog.name} è già nel carrello`);
        return false;
      }
      ensureInShoppingList(matchedCatalog);
      return true;
    }

    const matchedOption = findExactCatalogProductOptionMatch(effectiveProducts, formatted);
    if (matchedOption) {
      const resolvedOptVariantId =
        matchedOption.variantId ??
        findClassicVariantForProduct(matchedOption.product)?.id;
      if (variantDisplayMode === 'separate') {
        if (resolvedOptVariantId) {
          const matchedSepDisplay = catalogProductsForDisplay.find((p) => {
            const sep = originByDisplayId.get(p.id);
            return (
              sep &&
              sep.baseProduct.id === matchedOption.product.id &&
              sep.entry.variantId === resolvedOptVariantId
            );
          });
          const sepOrigin = matchedSepDisplay
            ? originByDisplayId.get(matchedSepDisplay.id)
            : undefined;
          if (matchedSepDisplay && sepOrigin) {
            if (matchedSepDisplay.inShoppingList) {
              notifyQuick(`${matchedSepDisplay.name} è già in lista`);
              return true;
            }
            if (
              !hideCartAndVouchersRef.current &&
              getCatalogCartStatus(
                sepOrigin.baseProduct,
                localListRef.current.cartItems,
                sepOrigin
              ).isFullyInCart
            ) {
              notifyQuick(`${matchedSepDisplay.name} è già nel carrello`);
              return false;
            }
            ensureVariantInShoppingList(sepOrigin.baseProduct, sepOrigin.entry.token);
            return true;
          }
        }
      } else {
        if (matchedOption.variantId) {
          const tok = buildOptionSelectionToken(matchedOption.variantId, null);
          const entry = tok ? findProductOptionEntry(matchedOption.product, tok) : undefined;
          if (entry) {
            const currentSel = sanitizeShoppingListIds(
              localListRef.current.variantSelections?.[matchedOption.product.id] ?? []
            );
            const alreadySelected = currentSel.some(
              (existingTok) =>
                existingTok === entry.token ||
                findProductOptionEntry(matchedOption.product, existingTok)?.token === entry.token
            );
            if (alreadySelected) {
              notifyQuick(`${entry.fullDisplayName} è già in lista`);
            } else if (
              !hideCartAndVouchersRef.current &&
              isOptionTokenInCart(
                matchedOption.product,
                entry.token,
                localListRef.current.cartItems
              )
            ) {
              notifyQuick(`${entry.fullDisplayName} è già nel carrello`);
              return false;
            } else {
              toggleVariantShoppingList(matchedOption.product, entry.token, { moveToCart: false });
            }
            return true;
          }
        }
        if (
          !hideCartAndVouchersRef.current &&
          getCatalogCartStatus(matchedOption.product, localListRef.current.cartItems).isFullyInCart
        ) {
          notifyQuick(`${matchedOption.product.name} è già nel carrello`);
          return false;
        }
        ensureInShoppingList(matchedOption.product);
        return true;
      }
    }

    const existingQuick =
      localListRef.current.quickItems.find(
        (item) => normalizeQuickNameKey(item.name) === qNorm
      ) ||
      localListRef.current.quickItems.find((item) =>
        areGroceryNamesEquivalent(item.name, formatted)
      );
    if (existingQuick) {
      notifyQuick(`${existingQuick.name} è già nella lista`);
      return true;
    }

    const existingCartQuick = hideCartAndVouchersRef.current
      ? undefined
      : (localListRef.current.cartItems ?? []).find(
          (c) =>
            c.kind === 'quick' &&
            (isQuickNameInCart(formatted, [c]) || areGroceryNamesEquivalent(c.name, formatted))
        );
    if (existingCartQuick) {
      notifyQuick(`${existingCartQuick.name} è già nel carrello`);
      return false;
    }

    const nf = inferNonFoodDefaults(formatted);
    const newQuick: QuickGroceryItem = {
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: formatted,
      category: inferGroceryCategory(formatted) || 'Casa & Altro',
      ...(nf.nonFood ? { nonFood: true, buyPlace: nf.defaultPlace, unit: 'al pezzo' } : {}),
    };
    recordLocalEvent('added', [formatted]);
    removeFromRecentRemoved(
      (r) => !(r.kind === 'quick' && normalizeQuickNameKey(r.name) === qNorm)
    );
    updateLocalList((prev) => ({
      ids: prev.ids,
      quickItems: [newQuick, ...prev.quickItems],
    }));
    notifyQuick(`${formatted} aggiunto alla lista`);
    return true;
  }

  function handleQuickAddSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!addQuickItemByName(quickAddText)) return;
    setQuickAddText('');
    quickAddInputRef.current?.focus();
  }

  function handleClearLocalList() {
    if (readOnly || totalShoppingListCount === 0) return;
    const current = localListRef.current;
    const catalogById = new Map(products.map((p) => [p.id, p]));
    const now = Date.now();
    const removedBatch: RecentRemovedGroceryEntry[] = [];
    for (const id of current.ids) {
      const prod = catalogById.get(id);
      if (prod) {
        const selectedVars = sanitizeShoppingListIds(current.variantSelections?.[id] ?? []);
        if (selectedVars.length > 0 && (prod.variants?.length ?? 0) > 0) {
          for (const vid of selectedVars) {
            const entry = findProductOptionEntry(prod, vid);
            if (!entry) continue;
            const vKey = buildVariantSelectionKey(id, vid);
            const canonicalKey = buildVariantSelectionKey(id, entry.token);
            const vQty =
              current.variantQuantities?.[vKey] ?? current.variantQuantities?.[canonicalKey];
            removedBatch.push({
              entryId: `rem_${now}_${id}_${entry.token}`,
              kind: 'catalog',
              productId: id,
              variantId: entry.token,
              variantLabel: entry.optionLabel,
              ...(vQty !== undefined && vQty > 0 ? { quantity: vQty } : {}),
              name: entry.fullDisplayName,
              category: prod.category,
              removedAt: now,
            });
          }
          continue;
        }
        const qty = current.quantities?.[id];
        const pieceCount = current.pieceCounts?.[id];
        const weighed = current.weighedPrices?.[id];
        removedBatch.push({
          entryId: `rem_${now}_${id}`,
          kind: 'catalog',
          productId: id,
          ...(qty !== undefined && qty > 0 ? { quantity: qty } : {}),
          ...(pieceCount !== undefined && pieceCount >= 1 ? { pieceCount } : {}),
          ...(weighed !== undefined ? { weighedPrice: weighed } : {}),
          name: prod.name,
          category: prod.category,
          removedAt: now,
        });
      }
    }
    for (const qItem of current.quickItems) {
      const qty = current.quantities?.[qItem.id];
      const pieceCount = current.pieceCounts?.[qItem.id];
      const weighed = current.weighedPrices?.[qItem.id];
      removedBatch.push({
        entryId: `rem_${now}_${qItem.id}`,
        kind: 'quick',
        quickItem: qItem,
        ...(qty !== undefined && qty > 0 ? { quantity: qty } : {}),
        ...(pieceCount !== undefined && pieceCount >= 1 ? { pieceCount } : {}),
        ...(weighed !== undefined ? { weighedPrice: weighed } : {}),
        name: qItem.name,
        category: qItem.category,
        removedAt: now,
      });
    }
    if (removedBatch.length > 0) {
      pushRemovedEntries(
        removedBatch.length === 1
          ? `${removedBatch[0].name} tolto dalla lista`
          : `Lista svuotata (${removedBatch.length})`,
        removedBatch
      );
    }
    recordLocalEvent('cleared', []);
    updateLocalList((prev) => {
      const stats = incrementBoughtStats(prev, prev.ids);
      const touched = incrementTouchedStats(prev, prev.ids);
      return {
        ids: [],
        quickItems: [],
        variantSelections: {},
        variantQuantities: {},
        quantities: {},
        pieceCounts: {},
        weighedPrices: {},
        ...stats,
        ...touched,
      };
    });
    notifyQuick('Lista svuotata');
  }

  const existingProductIdSet = useMemo(() => {
    const next = new Set(products.map((p) => p.id));
    existingProductIdSetRef.current = next;
    return next;
  }, [products]);

  const hasPendingCloudSync = useMemo(() => {
    if (readOnly || !onSyncShoppingList) return false;
    const cleanLocalSig = buildComparableShoppingListSignature(
      localList.ids,
      localList.quickItems,
      existingProductIdSet,
      localList.quantities,
      localList.weighedPrices,
      localList.cartItems,
      localList.pieceCounts,
      localList.variantSelections,
      localList.variantQuantities
    );

    if (!cloudShoppingListState) {
      return (
        localList.ids.length > 0 ||
        localList.quickItems.length > 0 ||
        (localList.cartItems?.length ?? 0) > 0 ||
        Object.keys(localList.variantSelections || {}).length > 0
      );
    }

    const cleanCloudSig = buildComparableShoppingListSignature(
      cloudShoppingListState.ids,
      cloudShoppingListState.quickItems,
      existingProductIdSet,
      cloudShoppingListState.quantities,
      cloudShoppingListState.weighedPrices,
      cloudShoppingListState.cartItems,
      cloudShoppingListState.pieceCounts,
      cloudShoppingListState.variantSelections,
      cloudShoppingListState.variantQuantities
    );

    return cleanLocalSig !== cleanCloudSig;
  }, [readOnly, onSyncShoppingList, existingProductIdSet, localList, cloudShoppingListState]);

  async function handleSyncToCloud(silent = false) {
    const syncFn = onSyncShoppingListRef.current;
    if (readOnlyRef.current || !syncFn || syncingCloudRef.current) return;
    clearPendingAutoSyncTimer();
    pendingBatchStartedAtRef.current = null;
    syncingCloudRef.current = true;
    setSyncingCloud(true);
    const batchSnapshot = pendingBatchEventRef.current;
    pendingBatchEventRef.current = null;
    try {
      const currentLocal = localListRef.current;
      const idSet = existingProductIdSetRef.current;
      const nextUpdatedAt = Date.now();
      const filteredIds =
        catalogLoadedRef.current && idSet.size > 0
          ? currentLocal.ids.filter((id) => idSet.has(id))
          : currentLocal.ids;
      const cleanQuick = sanitizeQuickGroceryItems(currentLocal.quickItems);
      const activeKeySet = new Set<string>([...filteredIds, ...cleanQuick.map((q) => q.id)]);
      const activeIdSet = new Set(filteredIds);
      const cleanVariantSelections: Record<string, string[]> = {};
      const activeVariantKeySet = new Set<string>();
      for (const [pid, vids] of Object.entries(
        sanitizeGroceryVariantSelections(currentLocal.variantSelections)
      )) {
        if (!activeIdSet.has(pid)) continue;
        cleanVariantSelections[pid] = vids;
        for (const vid of vids) {
          activeVariantKeySet.add(buildVariantSelectionKey(pid, vid));
        }
      }
      const cleanVariantQuantities: Record<string, number> = {};
      for (const [k, v] of Object.entries(sanitizeGroceryQuantities(currentLocal.variantQuantities))) {
        if (activeVariantKeySet.has(k)) cleanVariantQuantities[k] = v;
      }
      const cleanQuantities: Record<string, number> = {};
      for (const [k, v] of Object.entries(sanitizeGroceryQuantities(currentLocal.quantities))) {
        if (activeKeySet.has(k)) cleanQuantities[k] = v;
      }
      const cleanPieceCounts: Record<string, number> = {};
      for (const [k, v] of Object.entries(sanitizeGroceryPieceCounts(currentLocal.pieceCounts))) {
        if (activeKeySet.has(k)) cleanPieceCounts[k] = v;
      }
      const cleanWeighed: Record<string, number> = {};
      for (const [k, v] of Object.entries(sanitizeGroceryWeighedPrices(currentLocal.weighedPrices))) {
        if (activeKeySet.has(k)) cleanWeighed[k] = v;
      }
      const cleanCart = sanitizeCartGroceryItems(currentLocal.cartItems);

      let eventToSend: SpesaCloudEvent | undefined;
      if (batchSnapshot) {
        if (batchSnapshot.cleared && batchSnapshot.added.length === 0) {
          eventToSend = {
            id: `evt_${nextUpdatedAt}_${Math.random().toString(36).slice(2, 6)}`,
            deviceId: effectiveDeviceId,
            actorName: effectiveActorName,
            action: 'cleared',
            items: [],
            at: nextUpdatedAt,
          };
        } else if (batchSnapshot.added.length > 0 && batchSnapshot.added.length >= batchSnapshot.removed.length) {
          eventToSend = {
            id: `evt_${nextUpdatedAt}_${Math.random().toString(36).slice(2, 6)}`,
            deviceId: effectiveDeviceId,
            actorName: effectiveActorName,
            action: 'added',
            items: batchSnapshot.added.slice(0, 12),
            at: nextUpdatedAt,
            ...(batchSnapshot.added.length > 12
              ? { totalCount: batchSnapshot.added.length }
              : {}),
            ...(batchSnapshot.removed.length > 0
              ? {
                  secondaryAction: 'removed' as const,
                  secondaryItems: batchSnapshot.removed.slice(0, 12),
                  ...(batchSnapshot.removed.length > 12
                    ? { secondaryTotalCount: batchSnapshot.removed.length }
                    : {}),
                }
              : {}),
          };
        } else if (batchSnapshot.removed.length > 0) {
          eventToSend = {
            id: `evt_${nextUpdatedAt}_${Math.random().toString(36).slice(2, 6)}`,
            deviceId: effectiveDeviceId,
            actorName: effectiveActorName,
            action: 'removed',
            items: batchSnapshot.removed.slice(0, 12),
            at: nextUpdatedAt,
            ...(batchSnapshot.removed.length > 12
              ? { totalCount: batchSnapshot.removed.length }
              : {}),
            ...(batchSnapshot.added.length > 0
              ? {
                  secondaryAction: 'added' as const,
                  secondaryItems: batchSnapshot.added.slice(0, 12),
                  ...(batchSnapshot.added.length > 12
                    ? { secondaryTotalCount: batchSnapshot.added.length }
                    : {}),
                }
              : {}),
          };
        }
      }

      const payload: GroceryShoppingListCloudState = {
        ids: sanitizeShoppingListIds(filteredIds),
        quickItems: cleanQuick,
        ...(Object.keys(cleanVariantSelections).length > 0
          ? { variantSelections: cleanVariantSelections }
          : {}),
        ...(Object.keys(cleanVariantQuantities).length > 0
          ? { variantQuantities: cleanVariantQuantities }
          : {}),
        ...(Object.keys(cleanQuantities).length > 0 ? { quantities: cleanQuantities } : {}),
        ...(Object.keys(cleanPieceCounts).length > 0 ? { pieceCounts: cleanPieceCounts } : {}),
        ...(Object.keys(cleanWeighed).length > 0 ? { weighedPrices: cleanWeighed } : {}),
        ...(cleanCart.length > 0 ? { cartItems: cleanCart } : {}),
        updatedAt: nextUpdatedAt,
        purchaseCounts: currentLocal.purchaseCounts,
        lastBoughtAt: currentLocal.lastBoughtAt,
        lastTouchedAt: currentLocal.lastTouchedAt,
        ...(eventToSend ? { lastEvent: eventToSend } : {}),
      };
      const baseSnapshot = syncBaseCloudStateRef.current ?? cloudShoppingListStateRef.current;
      await onSyncToCloudImpl(payload, baseSnapshot, nextUpdatedAt, silent);
    } catch {
      if (batchSnapshot && !pendingBatchEventRef.current) {
        pendingBatchEventRef.current = batchSnapshot;
      }
      if (!silent) {
        notifyQuick('Errore sincronizzazione cloud: riprova tra poco');
      }
    } finally {
      syncingCloudRef.current = false;
      setSyncingCloud(false);

      // If more taps happened while this Firestore transaction was in-flight, flush them now
      const latestLocal = localListRef.current;
      const idSet = existingProductIdSetRef.current;
      const latestSig = buildComparableShoppingListSignature(
        latestLocal.ids,
        latestLocal.quickItems,
        idSet,
        latestLocal.quantities,
        latestLocal.weighedPrices,
        latestLocal.cartItems,
        latestLocal.pieceCounts,
        latestLocal.variantSelections,
        latestLocal.variantQuantities
      );
      const latestCloud = cloudShoppingListStateRef.current;
      const cloudSig = latestCloud
        ? buildComparableShoppingListSignature(
            latestCloud.ids,
            latestCloud.quickItems,
            idSet,
            latestCloud.quantities,
            latestCloud.weighedPrices,
            latestCloud.cartItems,
            latestCloud.pieceCounts,
            latestCloud.variantSelections,
            latestCloud.variantQuantities
          )
        : '';
      if (latestSig !== cloudSig && !readOnlyRef.current) {
        scheduleAutoCloudSync();
      }
    }
  }

  async function onSyncToCloudImpl(
    payload: GroceryShoppingListCloudState,
    baseSnapshot: GroceryShoppingListCloudState | null,
    nextUpdatedAt: number,
    silent = false
  ) {
    const syncFn = onSyncShoppingListRef.current;
    if (!syncFn) return;
    const idSet = existingProductIdSetRef.current;
    const sentSig = buildComparableShoppingListSignature(
      payload.ids,
      payload.quickItems,
      idSet,
      payload.quantities,
      payload.weighedPrices,
      payload.cartItems,
      payload.pieceCounts,
      payload.variantSelections,
      payload.variantQuantities
    );
    const committed = (await syncFn(payload, baseSnapshot)) || payload;
    lastAdoptedCloudUpdatedAtRef.current = committed.updatedAt || nextUpdatedAt;

    const currentLocal = localListRef.current;
    const currentSig = buildComparableShoppingListSignature(
      currentLocal.ids,
      currentLocal.quickItems,
      idSet,
      currentLocal.quantities,
      currentLocal.weighedPrices,
      currentLocal.cartItems,
      currentLocal.pieceCounts,
      currentLocal.variantSelections,
      currentLocal.variantQuantities
    );

    if (currentSig === sentSig) {
      // No new taps during the transaction: adopt the official merged DB state immediately!
      syncBaseCloudStateRef.current = committed;
      cloudShoppingListStateRef.current = committed;
      const adopted: LocalShoppingListStorage = {
        ids: sanitizeShoppingListIds(committed.ids),
        quickItems: sanitizeQuickGroceryItems(committed.quickItems),
        variantSelections: sanitizeGroceryVariantSelections(committed.variantSelections),
        variantQuantities: sanitizeGroceryQuantities(committed.variantQuantities),
        quantities: sanitizeGroceryQuantities(committed.quantities),
        pieceCounts: sanitizeGroceryPieceCounts(committed.pieceCounts),
        weighedPrices: sanitizeGroceryWeighedPrices(committed.weighedPrices),
        cartItems: sanitizeCartGroceryItems(committed.cartItems),
        updatedAt: committed.updatedAt || nextUpdatedAt,
        seededFromLegacy: true,
        purchaseCounts: mergeGroceryStatMaps(
          currentLocal.purchaseCounts,
          committed.purchaseCounts
        ),
        lastBoughtAt: mergeGroceryStatMaps(
          currentLocal.lastBoughtAt,
          committed.lastBoughtAt
        ),
        lastTouchedAt: mergeGroceryStatMaps(
          currentLocal.lastTouchedAt,
          committed.lastTouchedAt
        ),
      };
      localListRef.current = adopted;
      writeLocalShoppingList(adopted);
      setLocalList(adopted);
    } else {
      // Extra taps happened while the transaction was in-flight:
      // advance the base snapshot to `payload` so the next flush diffs only the extra taps.
      syncBaseCloudStateRef.current = payload;
      cloudShoppingListStateRef.current = committed;
    }

    if (!silent) {
      notifyQuick('Lista sincronizzata col cloud');
    }
  }

  async function handleCopyShoppingList() {
    if (visibleShoppingListCount === 0) return;
    const formatCatalogCopyLine = (
      item: GroceryProduct,
      displayName: string,
      qtyOverride?: number,
      allowWeighMeta = true
    ) => {
      const best = getBestSupermarkets(item);
      const customUnit = formatCustomUnit(item.unit);
      const itemIsLiquid = isItemLiquid(item);
      const bestStoreId = best.bestIds[0] ?? null;
      const storePack = !item.nonFood ? getStorePackKg(item, bestStoreId) : null;
      const packLabel = !item.nonFood
        ? formatPackWeightLabel(storePack, itemIsLiquid)
        : null;
      const weighedEur = allowWeighMeta ? activeWeighedPrices[item.id] : undefined;
      const pieceCount = allowWeighMeta ? activePieceCounts[item.id] : undefined;
      const hasExplicitQty =
        qtyOverride !== undefined ? qtyOverride !== 1 : activeQuantities[item.id] !== undefined;
      const qty = qtyOverride ?? activeQuantities[item.id] ?? 1;
      const isLooseMeasureLine =
        !item.nonFood && isWeighableLooseItem(item, bestStoreId);
      const qtyPrefix =
        weighedEur === undefined
          ? pieceCount !== undefined
            ? `${String(pieceCount)}× `
            : hasExplicitQty && !isLooseMeasureLine && qty !== 1
              ? `${String(qty)}× `
              : ''
          : '';
      const explicitMeasureLabel =
        weighedEur === undefined && pieceCount === undefined && hasExplicitQty && isLooseMeasureLine
          ? qty < 1
            ? `${Math.round(qty * 1000)} ${itemIsLiquid ? 'ml' : 'g'}`
            : `${String(qty)} ${itemIsLiquid ? 'L' : 'kg'}`
          : null;
      const unitSuffix = packLabel
        ? ` (${packLabel})`
        : explicitMeasureLabel
          ? ` (${explicitMeasureLabel})`
          : customUnit
            ? ` (${customUnit})`
            : itemIsLiquid
              ? ' (al L)'
              : '';
      const packBestPrice =
        best.minPrice !== null ? getEffectiveCheckoutUnitPrice(best.minPrice, item, bestStoreId) : null;
      const isRefUnitLine =
        !item.nonFood && !isLooseMeasureLine && !hasExplicitCheckoutPackPrice(item, bestStoreId);
      const effectiveMultiplier =
        pieceCount !== undefined || isRefUnitLine ? 1 : qty;
      const bestText =
        weighedEur !== undefined
          ? ` — Bilancia ${formatPriceEur(weighedEur)}`
          : best.bestOverallLabel && packBestPrice !== null
            ? ` — ${best.bestOverallLabel} ${formatPriceEur(Math.round(packBestPrice * effectiveMultiplier * 100) / 100)}${isRefUnitLine ? (itemIsLiquid ? '/L' : '/kg') : ''}`
            : '';
      return `- ${qtyPrefix}${displayName}${unitSuffix}${bestText}`;
    };

    const catalogLines = visibleShoppingListItems.flatMap((item) => {
      const selectedVars = activeVariantSelections[item.id];
      if ((item.variants?.length ?? 0) > 0 && selectedVars && selectedVars.length > 0) {
        const varLines: string[] = [];
        for (const vid of selectedVars) {
          const entry = findProductOptionEntry(item, vid);
          if (!entry) continue;
          const resolvedView = resolveGroceryProductVariantView(item, entry.token);
          const vKey = buildVariantSelectionKey(item.id, vid);
          const canonicalKey = buildVariantSelectionKey(item.id, entry.token);
          const vQty = activeVariantQuantities[vKey] ?? activeVariantQuantities[canonicalKey] ?? 1;
          varLines.push(
            formatCatalogCopyLine(
              resolvedView,
              entry.fullDisplayName,
              vQty,
              false
            )
          );
        }
        if (varLines.length > 0) return varLines;
      }
      return [formatCatalogCopyLine(item, item.name)];
    });
    const quickLines = visibleQuickItemsUnfiltered.map((q) => {
      const weighed = activeWeighedPrices[q.id];
      return weighed !== undefined ? `- ${q.name} — Bilancia ${formatPriceEur(weighed)}` : `- ${q.name}`;
    });
    const text = `Lista spesa (${visibleShoppingListCount}):\n${[...catalogLines, ...quickLines].join('\n')}`;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedList(true);
    window.setTimeout(() => setCopiedList(false), 2500);
  }

  const basketSource = useMemo(() => {
    if (visibleShoppingListItems.length > 0) return visibleShoppingListItems;
    if (excludeNonFoodInList && shoppingListItems.length > 0) return [];
    return effectiveProducts;
  }, [visibleShoppingListItems, excludeNonFoodInList, shoppingListItems.length, effectiveProducts]);

  const productsById = useMemo(
    () => new Map(effectiveProducts.map((p) => [p.id, p])),
    [effectiveProducts]
  );

  // Meal vouchers calculate ONLY on bought/clicked items in Carrello (0 € while still in "Da comprare")
  const voucherSummary = useMemo(() => {
    const computeForMode = (mode: 'optimal' | SupermarketId): MealVoucherBreakdown => {
      let foodTotalCents = 0;
      let nonFoodTotalCents = 0;
      let pricedFoodCount = 0;
      let unpricedFoodCount = 0;
      let estimated1KgCount = 0;
      let nonFoodCount = 0;

      for (const cartItem of activeCartItems) {
        const baseLiveProd =
          cartItem.kind === 'catalog' && cartItem.productId
            ? productsById.get(cartItem.productId)
            : undefined;
        const liveProd = baseLiveProd
          ? resolveGroceryProductVariantView(baseLiveProd, cartItem.variantId)
          : undefined;
        const isFood = !(liveProd
          ? isItemExcludedByAlimentiFilter(liveProd)
          : isItemExcludedByAlimentiFilter(cartItem));
        const weighedEur = cartItem.weighedPrice;

        if (weighedEur !== undefined) {
          const weighedCents = Math.round(weighedEur * 100);
          if (isFood) {
            foodTotalCents += weighedCents;
            pricedFoodCount++;
          } else {
            nonFoodCount++;
            nonFoodTotalCents += weighedCents;
          }
          continue;
        }

        if (cartItem.tempUnitPrice !== undefined) {
          const tempLineCents = Math.round(cartItem.tempUnitPrice * cartItem.quantity * 100);
          if (isFood) {
            foodTotalCents += tempLineCents;
            pricedFoodCount++;
          } else {
            nonFoodCount++;
            nonFoodTotalCents += tempLineCents;
          }
          continue;
        }

        if (liveProd) {
          const bestStoreId =
            mode === 'optimal' ? (getBestSupermarkets(liveProd).bestIds[0] ?? null) : mode;
          const unitPrice =
            mode === 'optimal'
              ? getBestSupermarkets(liveProd).minPrice
              : getStorePrice(liveProd, mode);
          const looseWeighable =
            isFood &&
            (normalizeGroceryCategory(liveProd.category) === 'Frutta & Verdura' ||
              !isExplicitNonFoodName(liveProd.name)) &&
            isWeighableLooseItem(liveProd, bestStoreId);
          const checkoutUnit = looseWeighable
            ? unitPrice
            : getEffectiveCheckoutUnitPrice(unitPrice, liveProd, bestStoreId);

          if (isFood) {
            if (checkoutUnit !== null) {
              if (isCartLineCheckoutPriceUnknown(cartItem, liveProd, bestStoreId, looseWeighable)) {
                estimated1KgCount++;
              } else {
                foodTotalCents += Math.round(checkoutUnit * cartItem.quantity * 100);
                pricedFoodCount++;
              }
            } else {
              unpricedFoodCount++;
            }
          } else {
            nonFoodCount++;
            if (
              checkoutUnit !== null &&
              !isCartLineCheckoutPriceUnknown(cartItem, liveProd, bestStoreId, looseWeighable)
            ) {
              nonFoodTotalCents += Math.round(checkoutUnit * cartItem.quantity * 100);
            }
          }
        } else {
          if (isFood) {
            unpricedFoodCount++;
          } else {
            nonFoodCount++;
          }
        }
      }

      return calculateMealVoucherBreakdown(
        foodTotalCents / 100,
        nonFoodTotalCents / 100,
        {
          pricedFoodCount,
          unpricedFoodCount,
          estimated1KgCount,
          nonFoodCount,
        },
        effectiveVoucherValueEur,
        MEAL_VOUCHER_MAX_COUNT
      );
    };

    const ins = computeForMode('ins');
    const md = computeForMode('md');
    const conad = computeForMode('conad');
    const optimal = computeForMode('optimal');
    return { optimal, ins, md, conad };
  }, [activeCartItems, productsById, effectiveVoucherValueEur]);

  const activeVoucherBreakdown = useMemo(
    () =>
      bestStoreFilter === 'all'
        ? voucherSummary.optimal
        : voucherSummary[bestStoreFilter],
    [voucherSummary, bestStoreFilter]
  );

  const basketSummary = useMemo(() => {
    const isListMode = shoppingListItems.length > 0;
    let totalItems = 0;
    let insTotal = 0;
    let insCount = 0;
    let mdTotal = 0;
    let mdCount = 0;
    let conadTotal = 0;
    let conadCount = 0;
    let optimalTotal = 0;
    let optimalCount = 0;

    for (const rawP of basketSource) {
      const selectedVars = isListMode ? activeVariantSelections[rawP.id] : undefined;
      const unitViews =
        isListMode && (rawP.variants?.length ?? 0) > 0 && selectedVars && selectedVars.length > 0
          ? selectedVars.map((vid) => ({
              prod: resolveGroceryProductVariantView(rawP, vid),
              qty: activeVariantQuantities[buildVariantSelectionKey(rawP.id, vid)] ?? 1,
              weighed: undefined as number | undefined,
            }))
          : [
              {
                prod: rawP,
                qty: isListMode ? (activeQuantities[rawP.id] ?? 1) : 1,
                weighed: isListMode ? activeWeighedPrices[rawP.id] : undefined,
              },
            ];

      for (const { prod: p, qty, weighed } of unitViews) {
        totalItems++;
        const insLine =
          weighed !== undefined && p.priceIns !== null
            ? weighed
            : isListMode
              ? getEffectiveCheckoutUnitPrice(p.priceIns, p, 'ins')
              : p.priceIns;
        const mdLine =
          weighed !== undefined && p.priceMd !== null
            ? weighed
            : isListMode
              ? getEffectiveCheckoutUnitPrice(p.priceMd, p, 'md')
              : p.priceMd;
        const conadLine =
          weighed !== undefined && p.priceConad !== null
            ? weighed
            : isListMode
              ? getEffectiveCheckoutUnitPrice(p.priceConad, p, 'conad')
              : p.priceConad;

        if (insLine !== null) {
          insTotal += weighed !== undefined ? insLine : insLine * qty;
          insCount++;
        }
        if (mdLine !== null) {
          mdTotal += weighed !== undefined ? mdLine : mdLine * qty;
          mdCount++;
        }
        if (conadLine !== null) {
          conadTotal += weighed !== undefined ? conadLine : conadLine * qty;
          conadCount++;
        }
        const best = getBestSupermarkets(p);
        const bestLine =
          weighed !== undefined
            ? weighed
            : isListMode
              ? getEffectiveCheckoutUnitPrice(best.minPrice, p, best.bestIds[0] ?? null)
              : best.minPrice;
        if (bestLine !== null) {
          optimalTotal += weighed !== undefined ? bestLine : bestLine * qty;
          optimalCount++;
        }
      }
    }

    return {
      totalItems,
      isShoppingList: isListMode,
      insTotal: Math.round(insTotal * 100) / 100,
      insCount,
      mdTotal: Math.round(mdTotal * 100) / 100,
      mdCount,
      conadTotal: Math.round(conadTotal * 100) / 100,
      conadCount,
      optimalTotal: Math.round(optimalTotal * 100) / 100,
      optimalCount,
    };
  }, [
    basketSource,
    shoppingListItems.length,
    activeQuantities,
    activeWeighedPrices,
    activeVariantSelections,
    activeVariantQuantities,
  ]);

  const categoriesPresent = useMemo(() => [...GROCERY_CATEGORIES], []);

  const noPricesCount = useMemo(
    () =>
      catalogProductsForDisplay.filter(
        (p) => !p.nonFood && p.priceIns === null && p.priceMd === null && p.priceConad === null
      ).length,
    [catalogProductsForDisplay]
  );

  const missingAnyPricesCount = useMemo(
    () =>
      catalogProductsForDisplay.filter((p) =>
        isGroceryProductPriceIncomplete(p, bestStoreFilter)
      ).length,
    [catalogProductsForDisplay, bestStoreFilter]
  );

  const missingKgPricesCount = useMemo(
    () =>
      catalogProductsForDisplay.filter((p) =>
        isGroceryProductKgPriceIncomplete(p, bestStoreFilter)
      ).length,
    [catalogProductsForDisplay, bestStoreFilter]
  );

  const nonFoodCount = useMemo(
    () => catalogProductsForDisplay.filter((p) => Boolean(p.nonFood)).length,
    [catalogProductsForDisplay]
  );

  const hasActiveFilters =
    onlyShoppingList ||
    excludeNonFoodInList ||
    selectedCategory !== 'all' ||
    priceFilter !== 'all' ||
    searchQuery.trim().length > 0;

  function selectSupermarket(target: 'all' | SupermarketId, forceExact = false) {
    if (forceExact) {
      setBestStoreFilter(target);
      return;
    }
    const next = target !== 'all' && bestStoreFilter === target ? 'all' : target;
    setBestStoreFilter(next);
  }

  function resetFilters() {
    setOnlyShoppingList(false);
    setExcludeNonFoodInList(false);
    setSelectedCategory('all');
    setBestStoreFilter('all');
    setPriceFilter('all');
    setSearchQuery('');
    setSort({ key: 'name', dir: 'asc' });
  }

  const inStoreStats = useMemo(() => {
    if (bestStoreFilter === 'all') return null;

    let listBuyHereCount = 0;
    let listStrictWinCount = 0;
    let listBuyHereTotal = 0;
    let listSavingVsNextTotal = 0;
    let listCheaperElsewhereCount = 0;

    let catalogBuyHereCount = 0;
    let catalogStrictWinCount = 0;
    let catalogSavingVsNextTotal = 0;

    for (const rawP of effectiveProducts) {
      const catBest = getBestSupermarkets(rawP);
      const isCatWinnerHere = catBest.bestIds.includes(bestStoreFilter);

      if (isCatWinnerHere) {
        catalogBuyHereCount++;
        if (catBest.isStrictWin || catBest.isTieWithAdvantage) {
          catalogStrictWinCount++;
          catalogSavingVsNextTotal += catBest.savingVsNextEur;
        }
      }

      if (rawP.inShoppingList && (!excludeNonFoodInList || !isItemExcludedByAlimentiFilter(rawP))) {
        const selectedVars = activeVariantSelections[rawP.id];
        const listEntries =
          (rawP.variants?.length ?? 0) > 0 && selectedVars && selectedVars.length > 0
            ? selectedVars.map((vid) => ({
                prod: resolveGroceryProductVariantView(rawP, vid),
                qty: activeVariantQuantities[buildVariantSelectionKey(rawP.id, vid)] ?? 1,
                weighed: undefined as number | undefined,
              }))
            : [
                {
                  prod: rawP,
                  qty: activeQuantities[rawP.id] ?? 1,
                  weighed: activeWeighedPrices[rawP.id],
                },
              ];

        for (const { prod: p, qty, weighed } of listEntries) {
          const best = getBestSupermarkets(p);
          const isWinnerHere = best.bestIds.includes(bestStoreFilter);
          const unitHere =
            best.minPrice !== null
              ? (getEffectiveCheckoutUnitPrice(best.minPrice, p, bestStoreFilter) ?? best.minPrice)
              : null;
          if (isWinnerHere && unitHere !== null) {
            listBuyHereCount++;
            listBuyHereTotal += weighed !== undefined ? weighed : unitHere * qty;
            if (best.isStrictWin || best.isTieWithAdvantage) {
              listStrictWinCount++;
              listSavingVsNextTotal += best.savingVsNextEur * (weighed !== undefined ? 1 : qty);
            }
          } else if (weighed !== undefined) {
            listBuyHereCount++;
            listBuyHereTotal += weighed;
          } else if (best.minPrice !== null) {
            listCheaperElsewhereCount++;
          }
        }
      }
    }

    return {
      storeId: bestStoreFilter,
      listBuyHereCount,
      listStrictWinCount,
      listBuyHereTotal: Math.round(listBuyHereTotal * 100) / 100,
      listSavingVsNextTotal: Math.round(listSavingVsNextTotal * 100) / 100,
      listCheaperElsewhereCount,
      catalogBuyHereCount,
      catalogStrictWinCount,
      catalogSavingVsNextTotal: Math.round(catalogSavingVsNextTotal * 100) / 100,
    };
  }, [
    effectiveProducts,
    bestStoreFilter,
    excludeNonFoodInList,
    activeWeighedPrices,
    activeQuantities,
    activeVariantSelections,
    activeVariantQuantities,
  ]);

  const desktopSmartSearch = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return null;
    const res = runSmartGrocerySearch(
      catalogProductsForDisplay,
      localList.quickItems,
      q,
      variantDisplayMode === 'separate' ? originByDisplayId : undefined,
      variantDisplayMode !== 'separate' ? brandGroupByDisplayId : undefined
    );
    const matchScoreById = new Map<string, number>();
    const matchMetaById = new Map<string, SmartSearchMatchMeta>();
    for (const entry of res.catalogMatches) {
      matchScoreById.set(entry.product.id, entry.meta.score);
      matchMetaById.set(entry.product.id, entry.meta);
    }
    const filteredSuggestions =
      selectedCategory === 'all'
        ? res.suggestions
        : res.suggestions.filter((s) => s.category === selectedCategory);
    return {
      matchScoreById,
      matchMetaById,
      quickMatches: res.quickMatches.slice(0, 4),
      suggestions: filteredSuggestions.slice(0, 10),
      exactMatch: res.exactCatalogMatch,
      exactQuickMatch: res.exactQuickMatch,
      guessedCategory: inferGroceryCategory(q) || 'Casa & Altro',
    };
  }, [
    catalogProductsForDisplay,
    localList.quickItems,
    searchQuery,
    selectedCategory,
    variantDisplayMode,
    originByDisplayId,
    brandGroupByDisplayId,
  ]);

  const filteredProducts = useMemo(() => {
    return catalogProductsForDisplay
      .filter((p) => {
        if (onlyShoppingList && !p.inShoppingList) return false;
        if (excludeNonFoodInList && isItemExcludedByAlimentiFilter(p)) return false;
        if (selectedCategory !== 'all' && normalizeGroceryCategory(p.category, p.name) !== selectedCategory) return false;
        if (priceFilter === 'no_prices') {
          if (p.nonFood || p.priceIns !== null || p.priceMd !== null || p.priceConad !== null) return false;
        } else if (priceFilter === 'missing_any') {
          if (!isGroceryProductPriceIncomplete(p, bestStoreFilter)) {
            return false;
          }
        } else if (priceFilter === 'missing_kg') {
          if (!isGroceryProductKgPriceIncomplete(p, bestStoreFilter)) {
            return false;
          }
        } else if (priceFilter === 'non_food') {
          if (!p.nonFood) return false;
        }
        if (desktopSmartSearch && !desktopSmartSearch.matchScoreById.has(p.id)) return false;
        return true;
      })
      .sort((a, b) => {
        // When inside a specific supermarket, put shopping-list items first, highlighting convenient ones in the list
        if (bestStoreFilter !== 'all') {
          if (a.inShoppingList !== b.inShoppingList) {
            return a.inShoppingList ? -1 : 1;
          }
          if (a.inShoppingList && b.inShoppingList) {
            const winA = getBestSupermarkets(a).bestIds.includes(bestStoreFilter);
            const winB = getBestSupermarkets(b).bestIds.includes(bestStoreFilter);
            if (winA !== winB) {
              return winA ? -1 : 1;
            }
          }
        }

        if (desktopSmartSearch) {
          const scoreDiff =
            (desktopSmartSearch.matchScoreById.get(b.id) ?? 0) -
            (desktopSmartSearch.matchScoreById.get(a.id) ?? 0);
          if (scoreDiff !== 0) return scoreDiff;
        }

        return compareByGrocerySort(a, b);
      });
  }, [catalogProductsForDisplay, onlyShoppingList, excludeNonFoodInList, selectedCategory, priceFilter, bestStoreFilter, desktopSmartSearch, sort]);

  const groupedInStoreProducts = useMemo(() => {
    if (bestStoreFilter === 'all' || onlyShoppingList) {
      return {
        inList: filteredProducts,
        extraCatalog: [] as GroceryProduct[],
        hasSplit: false,
      };
    }
    const inList = filteredProducts.filter((p) => p.inShoppingList);
    const extraCatalog = filteredProducts.filter((p) => !p.inShoppingList);
    return {
      inList,
      extraCatalog,
      hasSplit: inList.length > 0 && extraCatalog.length > 0,
    };
  }, [filteredProducts, bestStoreFilter, onlyShoppingList]);

  const sortSelectValue = `${sort.key}_${sort.dir}`;

  const activeSortLabel = (() => {
    switch (sortSelectValue) {
      case 'name_asc':
        return 'Nome (A-Z)';
      case 'name_desc':
        return 'Nome (Z-A)';
      case 'saving_desc':
        return 'Risparmio più alto';
      case 'saving_asc':
        return 'Risparmio più basso';
      case 'ins_asc':
        return "Prezzo IN'S crescente";
      case 'ins_desc':
        return "Prezzo IN'S decrescente";
      case 'md_asc':
        return 'Prezzo MD crescente';
      case 'md_desc':
        return 'Prezzo MD decrescente';
      case 'conad_asc':
        return 'Prezzo CONAD crescente';
      case 'conad_desc':
        return 'Prezzo CONAD decrescente';
      case 'category_asc':
        return 'Categoria (A-Z)';
      case 'category_desc':
        return 'Categoria (Z-A)';
      default:
        return 'Nome (A-Z)';
    }
  })();

  function handleSortSelectChange(raw: string) {
    switch (raw) {
      case 'name_asc':
        setSort({ key: 'name', dir: 'asc' });
        break;
      case 'name_desc':
        setSort({ key: 'name', dir: 'desc' });
        break;
      case 'saving_desc':
        setSort({ key: 'saving', dir: 'desc' });
        break;
      case 'saving_asc':
        setSort({ key: 'saving', dir: 'asc' });
        break;
      case 'ins_asc':
        setSort({ key: 'ins', dir: 'asc' });
        break;
      case 'ins_desc':
        setSort({ key: 'ins', dir: 'desc' });
        break;
      case 'md_asc':
        setSort({ key: 'md', dir: 'asc' });
        break;
      case 'md_desc':
        setSort({ key: 'md', dir: 'desc' });
        break;
      case 'conad_asc':
        setSort({ key: 'conad', dir: 'asc' });
        break;
      case 'conad_desc':
        setSort({ key: 'conad', dir: 'desc' });
        break;
      case 'category_asc':
        setSort({ key: 'category', dir: 'asc' });
        break;
      case 'category_desc':
        setSort({ key: 'category', dir: 'desc' });
        break;
    }
  }

  useEffect(() => {
    const prev = prevPushPermissionRef.current;
    prevPushPermissionRef.current = pushEnv.permission;
    if (
      showSyncModal &&
      pushEnv.permission === 'granted' &&
      (prev !== 'granted' || autoRetryPushOnGrantRef.current) &&
      !readOnly &&
      !pushSubscribedHere &&
      !pushBusy &&
      onEnablePush
    ) {
      autoRetryPushOnGrantRef.current = false;
      setPushBusy(true);
      onEnablePush('granted')
        .then((res) => {
          setPushFeedback({
            tone: res.ok
              ? 'ok'
              : res.reason === 'ios_pwa_required' ||
                  res.reason === 'iframe_blocked' ||
                  res.reason === 'in_app_browser'
                ? 'info'
                : 'warn',
            text: res.message,
          });
        })
        .catch((err) => {
          setPushFeedback({
            tone: 'warn',
            text:
              err instanceof Error
                ? `Errore durante l’attivazione: ${err.message}`
                : 'Impossibile completare l’attivazione delle notifiche.',
          });
        })
        .finally(() => {
          setPushBusy(false);
          setPushEnv(inspectSpesaPushEnvironment());
        });
    }
  }, [showSyncModal, pushEnv.permission, readOnly, pushSubscribedHere, pushBusy, onEnablePush]);

  async function handleTriggerEnablePush() {
    if (!onEnablePush || pushBusy) return;
    const currentEnv = inspectSpesaPushEnvironment();
    setPushEnv(currentEnv);

    // Richiesta sincrona dentro il tap utente prima di qualsiasi await (es. getIdToken)
    // così Chrome / Samsung Internet / Android preservano il gesto utente.
    let prePerm: NotificationPermission | 'unsupported' | undefined =
      currentEnv.permission;
    if (
      currentEnv.isSecureContext &&
      !currentEnv.isInIframe &&
      !currentEnv.isInAppBrowser &&
      !(currentEnv.isIOS && !currentEnv.isInstalledPwa) &&
      currentEnv.supportsNotification &&
      currentEnv.permission === 'default'
    ) {
      const permPromise = requestNotificationPermissionCompat();
      setPushBusy(true);
      setPushFeedback(null);
      prePerm = await permPromise;
      setPushEnv(inspectSpesaPushEnvironment());
    } else {
      setPushBusy(true);
      setPushFeedback(null);
    }

    try {
      const res = await onEnablePush(prePerm);
      if (!res.ok && res.reason === 'denied') {
        autoRetryPushOnGrantRef.current = true;
      } else if (res.ok) {
        autoRetryPushOnGrantRef.current = false;
      }
      setPushFeedback({
        tone: res.ok
          ? 'ok'
          : res.reason === 'ios_pwa_required' ||
              res.reason === 'iframe_blocked' ||
              res.reason === 'in_app_browser'
            ? 'info'
            : 'warn',
        text: res.message,
      });
    } catch (err) {
      setPushFeedback({
        tone: 'warn',
        text:
          err instanceof Error
            ? `Errore durante l’attivazione: ${err.message}`
            : 'Impossibile completare l’attivazione delle notifiche.',
      });
    } finally {
      setPushBusy(false);
      setPushEnv(inspectSpesaPushEnvironment());
    }
  }

  async function handleTriggerTestPush() {
    if (!onSendTestPush || pushBusy) return;
    setPushBusy(true);
    try {
      const res = await onSendTestPush();
      setPushFeedback({
        tone: res.ok ? 'ok' : 'warn',
        text: res.message,
      });
    } finally {
      setPushBusy(false);
    }
  }

  async function handleAddPartnerEmail(e: React.FormEvent) {
    e.preventDefault();
    const clean = partnerEmailInput.trim().toLowerCase();
    if (!clean.includes('@') || !onSavePartnerEmails || savingPartners) return;
    setSavingPartners(true);
    try {
      await onSavePartnerEmails([...partnerEmails, clean]);
      setPartnerEmailInput('');
    } finally {
      setSavingPartners(false);
    }
  }

  async function handleRemovePartnerEmail(email: string) {
    if (!onSavePartnerEmails || savingPartners) return;
    setSavingPartners(true);
    try {
      await onSavePartnerEmails(partnerEmails.filter((p) => p !== email));
    } finally {
      setSavingPartners(false);
    }
  }

  return (
    <div className="space-y-4 sm:space-y-5 pb-4">
      {/* ==================== MOBILE BRING!-STYLE EXPERIENCE (< 768px) ==================== */}
      <GroceryMobileView
        products={effectiveProducts}
        displayProducts={catalogProductsForDisplay}
        separateOriginById={originByDisplayId}
        brandGroupByDisplayId={brandGroupByDisplayId}
        variantDisplayMode={variantDisplayMode}
        onChangeVariantDisplayMode={handleChangeVariantDisplayMode}
        quickItems={activeQuickItems}
        filteredProducts={filteredProducts}
        filteredQuickItems={filteredQuickItems}
        totalCatalogCount={catalogProductsForDisplay.length}
        totalShoppingListCount={visibleShoppingListCount}
        readOnly={readOnly}
        onSignIn={onSignIn}
        bestStoreFilter={bestStoreFilter}
        onSelectSupermarket={selectSupermarket}
        selectedCategory={selectedCategory}
        onChangeCategory={setSelectedCategory}
        categoriesPresent={categoriesPresent}
        priceFilter={priceFilter}
        onChangePriceFilter={setPriceFilter}
        noPricesCount={noPricesCount}
        missingAnyPricesCount={missingAnyPricesCount}
        missingKgPricesCount={missingKgPricesCount}
        nonFoodCount={nonFoodCount}
        onlyShoppingList={onlyShoppingList}
        onToggleOnlyShoppingList={() => setOnlyShoppingList((v) => !v)}
        excludeNonFoodInList={excludeNonFoodInList}
        onToggleExcludeNonFoodInList={() => setExcludeNonFoodInList((v) => !v)}
        hiddenNonFoodInListCount={hiddenNonFoodInListCount}
        sortSelectValue={sortSelectValue}
        sort={sort}
        onSortSelectChange={handleSortSelectChange}
        onSetSort={setSort}
        hasActiveFilters={hasActiveFilters}
        onResetFilters={resetFilters}
        copiedList={copiedList}
        onCopyShoppingList={handleCopyShoppingList}
        hasPendingCloudSync={hasPendingCloudSync}
        syncingCloud={syncingCloud}
        cloudShoppingListState={cloudShoppingListState}
        onSyncToCloud={() => handleSyncToCloud(false)}
        onClearLocalList={handleClearLocalList}
        onToggleShoppingList={toggleShoppingList}
        onEnsureInShoppingList={ensureInShoppingList}
        onAddQuickItem={addQuickItemByName}
        onRemoveQuickItem={removeQuickItem}
        onOpenNewFormWithPrefill={openNewFormWithPrefill}
        onOpenEditForm={openEditForm}
        onPreviewPhoto={openProductPhotoPreview}
        undoBanner={undoBanner}
        onUndoLastRemoval={undoLastRemoval}
        onDismissUndoBanner={dismissUndoBanner}
        recentRemoved={recentRemoved}
        onRestoreRecentRemoved={restoreRecentRemovedEntry}
        onClearRecentRemoved={clearRecentRemoved}
        remoteAlert={remoteAlert}
        onDismissRemoteAlert={() => setRemoteAlert(null)}
        pushSubscribedHere={pushSubscribedHere}
        onOpenSyncModal={() => setShowSyncModal(true)}
        purchaseCounts={readOnly ? cloudShoppingListState?.purchaseCounts : localList.purchaseCounts}
        lastBoughtAt={readOnly ? cloudShoppingListState?.lastBoughtAt : localList.lastBoughtAt}
        lastTouchedAt={readOnly ? cloudShoppingListState?.lastTouchedAt : localList.lastTouchedAt}
        quantities={activeQuantities}
        pieceCounts={activePieceCounts}
        weighedPrices={activeWeighedPrices}
        variantSelections={activeVariantSelections}
        variantQuantities={activeVariantQuantities}
        cartItems={activeCartItems}
        onSetItemQuantity={setItemQuantity}
        onToggleVariantShoppingList={toggleVariantShoppingList}
        onToggleVariantCart={toggleVariantCart}
        onEnsureVariantInShoppingList={ensureVariantInShoppingList}
        onSetVariantQuantity={setVariantQuantity}
        activeCatalogVariants={activeCatalogVariants}
        onSelectCatalogVariant={(pid, vid) =>
          setActiveCatalogVariants((prev) => ({ ...prev, [pid]: vid }))
        }
        onOpenWeighModal={openWeighModal}
        onSetCartItemQuantity={setCartItemQuantity}
        onReturnCartItemToList={returnCartItemToList}
        onRemoveFromCart={removeFromCart}
        onClearCart={handleClearCart}
        voucherByStore={voucherSummary}
        activeVoucherBreakdown={activeVoucherBreakdown}
        mealVoucherSourceLabel={mealVoucherSourceLabel}
        basketSummary={basketSummary}
        inStoreStats={inStoreStats}
        storeMeta={SUPERMARKET_META}
        getBestSupermarkets={getBestSupermarkets}
        formatPriceEur={formatPriceEur}
        formatCustomUnit={formatCustomUnit}
        inferCategory={inferGroceryCategory}
        spesaSection={spesaSection}
        onChangeSpesaSection={setSpesaSection}
        meatFishState={effectiveMeatFishState}
        onUpdateMeatFishState={handleUpdateMeatFishState}
        hideCartAndVouchers={hideCartAndVouchers}
        onChangeHideCartAndVouchers={handleChangeHideCartAndVouchers}
      />

      {/* ==================== DESKTOP LAYOUT (>= 768px) ==================== */}
      <div className="hidden md:block space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-stone-100 flex items-center gap-2 tracking-tight">
            {spesaSection === 'meat_fish' ? (
              <Beef className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <ShoppingCart className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            <span>
              {spesaSection === 'meat_fish'
                ? 'Spesa — Carne & Pesce'
                : `Spesa — IN'S · MD · CONAD (${catalogProductsForDisplay.length})`}
            </span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-stone-400 mt-0.5 leading-relaxed">
            {spesaSection === 'meat_fish'
              ? `${effectiveMeatFishState.butcherName} (${effectiveMeatFishState.butcherPhone}) · ${effectiveMeatFishState.fishStoreName} (${effectiveMeatFishState.fishStoreLocation}).`
              : 'Prezzi al kg (salvo diversa indicazione) · lista sincronizzata in tempo reale tra i dispositivi autorizzati.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              setSpesaSection((prev) => (prev === 'meat_fish' ? 'supermarkets' : 'meat_fish'))
            }
            className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
              spesaSection === 'meat_fish'
                ? 'border-emerald-300 dark:border-emerald-500/40 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/55'
                : 'border-rose-200 dark:border-rose-500/35 bg-rose-50/70 dark:bg-rose-950/25 text-rose-800 dark:text-rose-200 hover:bg-rose-100/75 dark:hover:bg-rose-950/45'
            }`}
          >
            {spesaSection === 'meat_fish' ? (
              <>
                <ShoppingCart className="w-3.5 h-3.5 shrink-0" />
                <span>Supermercati ({catalogProductsForDisplay.length})</span>
              </>
            ) : (
              <>
                <Beef className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Carne &amp; Pesce
                  {meatFishToBuyBadgeCount > 0 ? ` (${meatFishToBuyBadgeCount})` : ''}
                </span>
                {butcherCycleDue && (
                  <span
                    className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"
                    title="È ora di rifare l'ordine carne"
                  />
                )}
              </>
            )}
          </button>

          {(visibleShoppingListCount > 0 || !readOnly) && (
            <>
              <button
                type="button"
                onClick={() => setShowSyncModal(true)}
                className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                  pushSubscribedHere
                    ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/35 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50'
                    : 'text-slate-800 dark:text-stone-200 bg-white hover:bg-slate-50 dark:bg-spesa-card dark:hover:bg-spesa-subtle border-slate-200 dark:border-spesa-border-strong'
                }`}
              >
                <BellRing className="w-3.5 h-3.5 shrink-0" />
                <span>Sync &amp; Notifiche</span>
              </button>

              {spesaSection === 'supermarkets' && visibleShoppingListCount > 0 && (
                <button
                  type="button"
                  onClick={() => void handleCopyShoppingList()}
                  title="Copia la lista da comprare negli appunti per incollarla in WhatsApp o Note"
                  className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-stone-200 bg-white hover:bg-slate-50 dark:bg-spesa-card dark:hover:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong rounded-xl transition-colors whitespace-nowrap ${
                    readOnly ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  {copiedList ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-emerald-700 dark:text-emerald-300">Copiata!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Copia lista ({visibleShoppingListCount})</span>
                    </>
                  )}
                </button>
              )}
              {spesaSection === 'supermarkets' && !readOnly && (
                <button
                  type="button"
                  onClick={openNewForm}
                  className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-stone-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap ${
                    visibleShoppingListCount === 0 ? 'col-span-2 sm:col-span-1' : ''
                  }`}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Aggiungi prodotto</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {remoteAlert && (
        <div
          role="status"
          className="rounded-2xl border border-sky-300 dark:border-sky-500/45 bg-sky-50/90 dark:bg-sky-950/35 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-sky-900 dark:text-sky-100"
        >
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span className="font-semibold truncate">{remoteAlert.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setRemoteAlert(null)}
            aria-label="Chiudi avviso aggiornamento"
            className="p-1 text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/50 rounded-lg shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {spesaSection === 'supermarkets' && !readOnly && (undoBanner || recentRemoved.length > 0) && (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-card/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {undoBanner ? (
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-stone-100">
              <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{undoBanner.label}</span>
              <button
                type="button"
                onClick={undoLastRemoval}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold transition-colors inline-flex items-center gap-1.5"
              >
                <span>Annulla</span>
                <UndoCountdownSeconds
                  expiresAt={undoBanner.expiresAt}
                  className="px-1.5 py-0.5 rounded bg-stone-950/15 font-mono tabular-nums text-[11px] leading-none"
                />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-stone-400 font-medium">
              <History className="w-3.5 h-3.5 shrink-0" />
              <span>Tolti di recente (clicca per rimettere):</span>
            </div>
          )}

          {recentRemoved.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {recentRemoved.slice(0, 6).map((entry) => (
                <button
                  key={entry.entryId}
                  type="button"
                  onClick={() => restoreRecentRemovedEntry(entry.entryId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-spesa-border-strong bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 dark:bg-spesa-canvas dark:hover:bg-emerald-950/35 text-slate-700 dark:text-stone-200 font-medium transition-colors"
                >
                  <Plus className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                  <span>{entry.name}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={clearRecentRemoved}
                className="px-2 py-1 text-[11px] text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
              >
                Pulisci
              </button>
            </div>
          )}
          {undoBanner && (
            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-amber-400/20 pointer-events-none">
              <div
                key={undoBanner.actionId}
                className="h-full w-full bg-amber-500 animate-undo-countdown-bar"
              />
            </div>
          )}
        </div>
      )}

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Spesa"
        warmSurface
        unlockedFeatures={[
          'Sincronizzazione istantanea della lista tra il tuo telefono e quello condiviso',
          'Notifiche push e in-app quando uno dei due aggiunge o toglie articoli',
        ]}
      />

      {spesaSection === 'meat_fish' ? (
        <GroceryMeatFishSection
          state={effectiveMeatFishState}
          readOnly={readOnly}
          onUpdateState={handleUpdateMeatFishState}
        />
      ) : (
      <>
      {/* ==================== SEZIONI DESKTOP ==================== */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5 px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
            Confronto carrello supermercati
          </h2>
        </div>

                {/* KPI Confronto Carrello 3 Supermercati — tocca un negozio per entrare in modalità spesa */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {(
          [
            {
              id: 'ins' as SupermarketId,
              total: basketSummary.insTotal,
              count: basketSummary.insCount,
              vouchers: voucherSummary.ins,
              defaultBorder: 'border-amber-200 dark:border-amber-500/30 hover:border-amber-400 dark:hover:border-amber-400/60',
            },
            {
              id: 'conad' as SupermarketId,
              total: basketSummary.conadTotal,
              count: basketSummary.conadCount,
              vouchers: voucherSummary.conad,
              defaultBorder: 'border-orange-200 dark:border-orange-500/30 hover:border-orange-400 dark:hover:border-orange-400/60',
            },
            {
              id: 'md' as SupermarketId,
              total: basketSummary.mdTotal,
              count: basketSummary.mdCount,
              vouchers: voucherSummary.md,
              defaultBorder: 'border-sky-200 dark:border-sky-500/30 hover:border-sky-400 dark:hover:border-sky-400/60',
            },
          ] as const
        ).map(({ id, total, count, vouchers, defaultBorder }) => {
          const meta = SUPERMARKET_META[id];
          const isSelected = bestStoreFilter === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => selectSupermarket(id)}
              aria-pressed={isSelected}
              className={`text-left rounded-2xl border p-3.5 sm:p-4 transition-all active:scale-[0.99] ${
                isSelected
                  ? `${meta.cardTintActiveClass} ${meta.cardBorderActiveClass}`
                  : `bg-white dark:bg-spesa-card/80 ${defaultBorder}`
              }`}
            >
              <div
                className={`flex items-center justify-between gap-1 text-[11px] uppercase tracking-wider font-semibold ${meta.colorClass}`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <SupermarketLogo store={id} className="w-4 h-4 rounded-sm" />
                  <span>{meta.label}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {count}/{basketSummary.totalItems}
                </span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100 mt-1">
                {count > 0 ? formatPriceEur(total) : '—'}
              </div>
              {activeCartItems.length > 0 && vouchers.foodTotalEur > 0 ? (
                <div className="text-[11px] mt-0.5 truncate font-mono tabular-nums text-emerald-700 dark:text-emerald-300 font-semibold">
                  {vouchers.vouchersUsed}/{vouchers.maxVouchers} buoni · resto{' '}
                  {formatPriceEur(vouchers.totalCashRemainderEur)}
                </div>
              ) : (
                <div className="text-[11px] mt-0.5 truncate">
                  {isSelected ? (
                    <span className={`font-semibold ${meta.colorClass}`}>
                      Selezionato · tocca per uscire
                    </span>
                  ) : (
                    <span className="text-slate-500 dark:text-stone-400">
                      Tocca se sei da {meta.label}
                    </span>
                  )}
                </div>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => selectSupermarket('all')}
          aria-pressed={bestStoreFilter === 'all'}
          className={`text-left rounded-2xl border p-3.5 sm:p-4 transition-all active:scale-[0.99] ${
            bestStoreFilter === 'all'
              ? 'bg-emerald-50/85 dark:bg-emerald-950/30 border-emerald-400 dark:border-emerald-500/60 ring-2 ring-emerald-500/20'
              : 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/30 hover:border-emerald-400'
          }`}
        >
          <div className="flex items-center justify-between gap-1 text-[11px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300 font-semibold">
            <span className="inline-flex items-center gap-1 truncate">
              <Award className="w-3.5 h-3.5 shrink-0" />
              <span>Ottimale</span>
            </span>
            <span className="font-mono tabular-nums">{basketSummary.optimalCount}</span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-1">
            {basketSummary.optimalCount > 0
              ? formatPriceEur(basketSummary.optimalTotal)
              : '—'}
          </div>
          {activeCartItems.length > 0 && voucherSummary.optimal.foodTotalEur > 0 ? (
            <div className="text-[11px] mt-0.5 truncate font-mono tabular-nums text-emerald-800 dark:text-emerald-200 font-semibold">
              {voucherSummary.optimal.vouchersUsed}/{voucherSummary.optimal.maxVouchers} buoni · resto{' '}
              {formatPriceEur(voucherSummary.optimal.totalCashRemainderEur)}
            </div>
          ) : (
            <div className="text-[11px] text-slate-600 dark:text-stone-400 mt-0.5 truncate">
              {bestStoreFilter === 'all' ? 'Tutti i prezzi a confronto' : 'Torna a tutti i negozi'}
            </div>
          )}
        </button>
                </div>

        {!hideCartAndVouchers && (totalShoppingListCount > 0 || activeCartItems.length > 0) && (
          <div
            ref={desktopVoucherCardRef}
            className={`rounded-2xl border bg-white dark:bg-spesa-card p-3.5 space-y-2.5 transition-colors ${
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
              aria-expanded={desktopVoucherDetailsOpen}
              onClick={() => setDesktopVoucherDetailsOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-3 text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
                    activeVoucherBreakdown.efficiency === 'suboptimal'
                      ? 'bg-rose-600/15 dark:bg-rose-400/20 text-rose-700 dark:text-rose-300'
                      : activeVoucherBreakdown.efficiency === 'okay' ||
                          activeVoucherBreakdown.efficiency === 'over_limit'
                        ? 'bg-amber-600/15 dark:bg-amber-400/20 text-amber-700 dark:text-amber-300'
                        : 'bg-emerald-600/15 dark:bg-emerald-400/20 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  <Ticket className="w-4 h-4" />
                </span>
                <span className="text-xs font-bold text-slate-900 dark:text-stone-100">
                  Buoni pasto
                </span>
              </div>

              <div className="flex items-center gap-2 shrink-0 font-sans tabular-nums">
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
                <span className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  {formatPriceEur(activeVoucherBreakdown.totalCashRemainderEur)}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 dark:text-stone-500 ml-1 transition-transform duration-200 ${
                    desktopVoucherDetailsOpen ? 'rotate-180' : ''
                  }`}
                />
              </div>
            </button>

            {desktopVoucherDetailsOpen && (
              <div className="pt-2.5 border-t border-slate-200/75 dark:border-spesa-border-strong/45 space-y-2.5">
                {(bestStoreFilter !== 'all' || activeVoucherBreakdown.nonFoodTotalEur > 0) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    {bestStoreFilter !== 'all' && (
                      <span className="font-semibold text-slate-700 dark:text-stone-200">
                        Da {SUPERMARKET_META[bestStoreFilter].label}
                      </span>
                    )}
                    {activeVoucherBreakdown.nonFoodTotalEur > 0 && (
                      <span className="text-[10px] font-sans tabular-nums text-slate-500 dark:text-stone-400">
                        Non alimentari: {formatPriceEur(activeVoucherBreakdown.nonFoodTotalEur)}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2 text-center font-sans tabular-nums">
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-subtle/55 border border-slate-200/75 dark:border-spesa-border/80 px-2 py-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Totale
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                      {formatPriceEur(activeVoucherBreakdown.grandTotalEur)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-emerald-50/90 dark:bg-emerald-500/12 border border-emerald-200/80 dark:border-emerald-500/30 px-2 py-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                      Buoni ({activeVoucherBreakdown.vouchersUsed}×{voucherUnitText} €)
                    </div>
                    <div className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                      −{formatPriceEur(activeVoucherBreakdown.vouchersCoveredEur)}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-50 dark:bg-spesa-subtle/55 border border-slate-200/75 dark:border-spesa-border/80 px-2 py-1.5">
                    <div className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-stone-400">
                      Paghi
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-stone-100">
                      {formatPriceEur(activeVoucherBreakdown.totalCashRemainderEur)}
                    </div>
                  </div>
                </div>

                {/* Visual 8-voucher slot bar */}
                <div className="grid grid-cols-8 gap-1.5" aria-label="Slot 8 buoni pasto">
                  {Array.from({ length: MEAL_VOUCHER_MAX_COUNT }, (_, idx) => {
                    const filled = idx < activeVoucherBreakdown.vouchersUsed;
                    const isNextProgress =
                      !filled &&
                      idx === activeVoucherBreakdown.vouchersUsed &&
                      activeVoucherBreakdown.foodCashRemainderEur > 0;
                    const pct = isNextProgress
                      ? Math.min(
                          99,
                          Math.round(
                            (activeVoucherBreakdown.foodCashRemainderEur /
                              effectiveVoucherValueEur) *
                              100
                          )
                        )
                      : 0;
                    return (
                      <div
                        key={idx}
                        className={`relative h-6 rounded-lg border text-[10px] font-mono font-bold flex items-center justify-center overflow-hidden ${
                          filled
                            ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-400 text-white dark:text-stone-950'
                            : 'bg-white/80 dark:bg-spesa-canvas/60 border-slate-200 dark:border-spesa-border-strong text-slate-500 dark:text-stone-400'
                        }`}
                      >
                        {isNextProgress && pct > 0 && (
                          <span
                            className={`absolute inset-y-0 left-0 ${
                              activeVoucherBreakdown.efficiency === 'suboptimal'
                                ? 'bg-rose-400/40 dark:bg-rose-500/35'
                                : activeVoucherBreakdown.efficiency === 'okay'
                                  ? 'bg-amber-400/35 dark:bg-amber-400/25'
                                  : 'bg-emerald-400/30 dark:bg-emerald-400/25'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        )}
                        <span className="relative z-10">#{idx + 1}</span>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    {activeCartItems.length === 0 ? (
                      <span className="font-sans tabular-nums font-medium text-slate-600 dark:text-stone-300">
                        Clicca gli articoli presi per il calcolo.
                      </span>
                    ) : activeVoucherBreakdown.exceedsMaxVoucherLimit ? (
                      <span className="font-sans tabular-nums font-medium text-amber-700 dark:text-amber-300">
                        Limite {MEAL_VOUCHER_MAX_COUNT} buoni ({formatPriceEur(activeVoucherBreakdown.maxCoveredEur)}) raggiunto.
                      </span>
                    ) : activeVoucherBreakdown.efficiency === 'optimal' ? (
                      activeVoucherBreakdown.foodCashRemainderEur === 0 ? (
                        <span className="font-sans tabular-nums font-medium text-emerald-700 dark:text-emerald-300">
                          Importo esatto per {activeVoucherBreakdown.vouchersUsed}&nbsp;
                          {activeVoucherBreakdown.vouchersUsed === 1 ? 'buono' : 'buoni'}.
                        </span>
                      ) : (
                        <span className="font-sans tabular-nums font-medium text-emerald-700 dark:text-emerald-300">
                          Solo {formatPriceEur(activeVoucherBreakdown.foodCashRemainderEur)} oltre {activeVoucherBreakdown.vouchersUsed}&nbsp;
                          {activeVoucherBreakdown.vouchersUsed === 1 ? 'buono' : 'buoni'}.
                        </span>
                      )
                    ) : activeVoucherBreakdown.efficiency === 'suboptimal' &&
                      activeVoucherBreakdown.amountToNextVoucherEur !== null ? (
                      <span className="font-sans tabular-nums font-medium text-rose-700 dark:text-rose-300">
                        Con +{formatPriceEur(activeVoucherBreakdown.amountToNextVoucherEur)} usi il {activeVoucherBreakdown.vouchersUsed + 1}°&nbsp;buono.
                      </span>
                    ) : activeVoucherBreakdown.amountToNextVoucherEur !== null ? (
                      <span className="font-sans tabular-nums font-medium text-slate-700 dark:text-stone-300">
                        Mancano {formatPriceEur(activeVoucherBreakdown.amountToNextVoucherEur)} per il {activeVoucherBreakdown.vouchersUsed + 1}°&nbsp;buono.
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-stone-400">
                        Imposta il prezzo o peso sugli alimenti nel carrello per calcolare i buoni.
                      </span>
                    )}
                  </div>

                  {activeVoucherBreakdown.unpricedFoodCount > 0 && (
                    <div className="text-slate-500 dark:text-stone-400">
                      {`${activeVoucherBreakdown.unpricedFoodCount} ${
                        activeVoucherBreakdown.unpricedFoodCount === 1
                          ? 'alimento senza prezzo'
                          : 'alimenti senza prezzo'
                      }`}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeCartItems.length > 0 && (
              <div className="pt-2.5 border-t border-emerald-200/80 dark:border-emerald-500/25 space-y-2">
                <button
                  ref={desktopCartHeaderBtnRef}
                  type="button"
                  aria-expanded={desktopCartExpanded}
                  onClick={() => setDesktopCartExpanded((v) => !v)}
                  className={`w-full flex items-center justify-between gap-2 text-left rounded-xl px-1.5 py-1 -mx-1.5 transition-colors ${
                    desktopCartPulseKind === 'catch'
                      ? 'animate-cart-catch-row'
                      : desktopCartPulseKind === 'release'
                        ? 'animate-cart-release-row'
                        : ''
                  }`}
                >
                  <span className="min-w-0 inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 hover:underline">
                    <ShoppingCart
                      className={`w-3.5 h-3.5 shrink-0 ${
                        desktopCartPulseKind === 'catch'
                          ? 'animate-cart-catch-icon'
                          : desktopCartPulseKind === 'release'
                            ? 'animate-cart-release-icon'
                            : ''
                      }`}
                    />
                    <span className="truncate">Nel carrello · comprati ({activeCartItems.length})</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0 transition-transform duration-200 ${
                      desktopCartExpanded ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {desktopCartExpanded && (
                  <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                    {[...activeCartItems]
                      .sort((a, b) => a.name.localeCompare(b.name, 'it', { sensitivity: 'base' }))
                      .map((cartItem) => {
                      const baseLiveProd =
                        cartItem.kind === 'catalog' && cartItem.productId
                          ? productsById.get(cartItem.productId)
                          : undefined;
                      const liveProd = baseLiveProd
                        ? resolveGroceryProductVariantView(baseLiveProd, cartItem.variantId)
                        : undefined;
                      const activeStore =
                        bestStoreFilter !== 'all'
                          ? bestStoreFilter
                          : liveProd
                            ? (getBestSupermarkets(liveProd).bestIds[0] ?? null)
                            : null;
                      const unitPrice = liveProd
                        ? bestStoreFilter !== 'all'
                          ? getStorePrice(liveProd, bestStoreFilter)
                          : getBestSupermarkets(liveProd).minPrice
                        : null;
                      const isFood = !(liveProd
                        ? isItemExcludedByAlimentiFilter(liveProd)
                        : isItemExcludedByAlimentiFilter(cartItem));
                      const canWeightCheck = Boolean(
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
                        canWeightCheck &&
                        (liveProd
                          ? (normalizeGroceryCategory(liveProd.category) === 'Frutta & Verdura' ||
                              !isExplicitNonFoodName(liveProd.name)) &&
                            isWeighableLooseItem(liveProd, activeStore)
                          : (normalizeGroceryCategory(cartItem.category) === 'Frutta & Verdura' ||
                              !isExplicitNonFoodName(cartItem.name)) &&
                            isWeighableLooseItem(cartItem));
                      const checkoutUnit = liveProd
                        ? isLooseWeighable
                          ? unitPrice
                          : getEffectiveCheckoutUnitPrice(unitPrice, liveProd, activeStore)
                        : null;
                      const priceUnknown = Boolean(
                        liveProd &&
                          canWeightCheck &&
                          isCartLineCheckoutPriceUnknown(cartItem, liveProd, activeStore, isLooseWeighable)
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
                            : !priceUnknown && needsWeightControl
                              ? cartItem.quantity < 1
                                ? `${Math.round(cartItem.quantity * 1000)} ${isLiqCart ? 'ml' : 'g'}`
                                : `${String(cartItem.quantity)} ${isLiqCart ? 'L' : 'kg'}`
                              : null;

                      const isHoldingCartCard = desktopHoldingCartId === cartItem.id;

                      return (
                        <div
                          key={cartItem.id}
                          data-desktop-cart-row={cartItem.id}
                          {...makeDesktopCartLongPressHandlers(cartItem.id, () => {
                            if (baseLiveProd) {
                              openEditForm(baseLiveProd, {
                                initialVariantId: cartItem.variantId,
                              });
                            } else {
                              openNewFormWithPrefill(cartItem.name, undefined, cartItem.id);
                            }
                          })}
                          className={`relative overflow-hidden flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/90 dark:bg-spesa-card/85 border border-slate-200/80 dark:border-spesa-border-strong/80 text-xs transition-all duration-200 select-none [-webkit-touch-callout:none] ${
                            readOnly ? '' : 'cursor-pointer'
                          } ${
                            isHoldingCartCard
                              ? 'scale-[0.97] ring-2 ring-sky-400/80 dark:ring-sky-400/70 shadow-md shadow-sky-500/20'
                              : ''
                          }`}
                        >
                          {isHoldingCartCard && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-sky-500/20 dark:bg-sky-400/20 overflow-hidden"
                            >
                              <span className="block h-full w-full bg-gradient-to-r from-sky-500 to-emerald-500 dark:from-sky-400 dark:to-emerald-400 animate-haptic-hold-fill" />
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {cartItem.name}
                              </span>
                              {!isFood && (
                                <span className="px-1.5 py-[1px] rounded bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 text-[9.5px] font-semibold shrink-0">
                                  No buono
                                </span>
                              )}
                              {hasTempUnitPrice && (
                                <span
                                  title="Prezzo in offerta solo per questo carrello (il catalogo non cambia)"
                                  className="px-1.5 py-[1px] rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-200 text-[9.5px] font-semibold shrink-0"
                                >
                                  In offerta · {formatPriceEur(cartItem.tempUnitPrice!)}
                                </span>
                              )}
                              {needsWeightControl && cartItem.weighedPrice !== undefined && (
                                <span className="px-1.5 py-[1px] rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 text-[9.5px] font-semibold shrink-0">
                                  Pesato
                                </span>
                              )}
                              {qtyBadge && (
                                <span className="px-1.5 py-[1px] rounded bg-slate-100 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300 font-mono text-[10px] font-semibold shrink-0">
                                  {qtyBadge}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {needsWeightControl ? (
                              <button
                                type="button"
                                data-no-longpress="true"
                                onPointerDown={(e) => e.stopPropagation()}
                                disabled={readOnly}
                                onClick={() =>
                                  openWeighModal({
                                    kind: 'cart',
                                    cartItem,
                                    catalogProduct: liveProd,
                                  })
                                }
                                title="Inserisci peso esatto (g/kg) o prezzo pagato (€)"
                                className={`min-h-[30px] px-2 py-1 rounded-lg font-sans tabular-nums text-[11px] font-bold inline-flex items-center gap-1 border transition-colors ${
                                  cartItem.weighedPrice !== undefined
                                    ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                                    : needsWeighHint
                                      ? 'bg-amber-50 dark:bg-amber-500/15 border-dashed border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200 hover:bg-amber-100/70'
                                      : 'bg-slate-50 dark:bg-spesa-subtle border-slate-200 dark:border-spesa-border-strong text-slate-800 dark:text-stone-200 hover:bg-slate-100'
                                }`}
                              >
                                <Scale className="w-3 h-3 shrink-0" />
                                <span>
                                  {lineEur !== null ? formatPriceEur(lineEur) : 'Peso / €'}
                                </span>
                              </button>
                            ) : (
                              <>
                                {!readOnly && (
                                  <div
                                    data-no-longpress="true"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    className="inline-flex items-center rounded-lg border border-slate-200 dark:border-spesa-border-strong bg-slate-50/90 dark:bg-spesa-subtle/80 text-[10.5px] font-mono tabular-nums overflow-hidden"
                                  >
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      disabled={effectivePieceQty <= 1}
                                      onClick={() =>
                                        setCartItemQuantity(
                                          cartItem.id,
                                          Math.max(1, effectivePieceQty - 1)
                                        )
                                      }
                                      aria-label={`Diminuisci quantità ${cartItem.name}`}
                                      className="px-1.5 py-1 hover:bg-slate-100 dark:hover:bg-spesa-control disabled:opacity-35"
                                    >
                                      <Minus className="w-2.5 h-2.5" />
                                    </button>
                                    <span className="px-1 font-bold text-slate-700 dark:text-stone-200">
                                      ×{String(effectivePieceQty)}
                                    </span>
                                    <button
                                      type="button"
                                      data-no-longpress="true"
                                      onClick={() =>
                                        setCartItemQuantity(cartItem.id, effectivePieceQty + 1)
                                      }
                                      aria-label={`Aumenta quantità ${cartItem.name}`}
                                      className="px-1.5 py-1 hover:bg-slate-100 dark:hover:bg-spesa-control"
                                    >
                                      <Plus className="w-2.5 h-2.5" />
                                    </button>
                                  </div>
                                )}
                                {!readOnly ? (
                                  <button
                                    type="button"
                                    data-no-longpress="true"
                                    onPointerDown={(e) => e.stopPropagation()}
                                    onClick={() =>
                                      openWeighModal({
                                        kind: 'cart',
                                        cartItem,
                                        catalogProduct: liveProd,
                                      })
                                    }
                                    title={
                                      hasTempUnitPrice
                                        ? 'Prezzo in offerta attivo — clicca per modificare o ripristinare'
                                        : 'Clicca per impostare un prezzo in offerta (solo per questo carrello)'
                                    }
                                    className={`min-h-[30px] px-2 py-1 rounded-lg font-sans tabular-nums text-[11px] font-bold border transition-colors ${
                                      hasTempUnitPrice
                                        ? 'bg-amber-50 dark:bg-amber-500/20 border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200 hover:bg-amber-100/80'
                                        : cartItem.weighedPrice !== undefined
                                          ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                                          : lineEur === null
                                            ? 'bg-amber-50 dark:bg-amber-500/15 border-dashed border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200 hover:bg-amber-100/70'
                                            : 'bg-slate-50 dark:bg-spesa-subtle border-slate-200 dark:border-spesa-border-strong text-slate-800 dark:text-stone-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:border-sky-300 dark:hover:border-sky-500/50'
                                    }`}
                                  >
                                    {lineEur !== null ? formatPriceEur(lineEur) : '€'}
                                  </button>
                                ) : (
                                  lineEur !== null && (
                                    <span className="min-h-[30px] px-2 py-1 rounded-lg font-sans tabular-nums text-[11px] font-bold inline-flex items-center bg-slate-50 dark:bg-spesa-subtle border border-slate-200 dark:border-spesa-border-strong text-slate-800 dark:text-stone-200">
                                      {formatPriceEur(lineEur)}
                                    </span>
                                  )
                                )}
                              </>
                            )}
                            {!readOnly && (
                              <>
                                <button
                                  type="button"
                                  data-no-longpress="true"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    const rowEl =
                                      (e.currentTarget.closest('[data-desktop-cart-row]') as HTMLElement | null) ??
                                      e.currentTarget;
                                    triggerDesktopCartExitFlight({
                                      mode: 'return',
                                      name: cartItem.name,
                                      category: cartItem.category,
                                      notes: cartItem.variantLabel,
                                      photoDataUrl: baseLiveProd?.photoDataUrl,
                                      tempDashed: cartItem.kind === 'quick',
                                      productId: cartItem.productId,
                                      sourceRect: getElementRectSnapshot(rowEl),
                                    });
                                    returnCartItemToList(cartItem.id);
                                  }}
                                  title="Rimetti in Da comprare"
                                  aria-label={`Rimetti ${cartItem.name} in Da comprare`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:text-stone-400 dark:hover:text-sky-300 dark:hover:bg-sky-950/40"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  data-no-longpress="true"
                                  onPointerDown={(e) => e.stopPropagation()}
                                  onClick={(e) => {
                                    const rowEl =
                                      (e.currentTarget.closest('[data-desktop-cart-row]') as HTMLElement | null) ??
                                      e.currentTarget;
                                    triggerDesktopCartExitFlight({
                                      mode: 'remove',
                                      name: cartItem.name,
                                      category: cartItem.category,
                                      notes: cartItem.variantLabel,
                                      photoDataUrl: baseLiveProd?.photoDataUrl,
                                      tempDashed: cartItem.kind === 'quick',
                                      productId: cartItem.productId,
                                      sourceRect: getElementRectSnapshot(rowEl),
                                    });
                                    removeFromCart(cartItem.id);
                                  }}
                                  title="Togli dal carrello"
                                  aria-label={`Togli ${cartItem.name} dal carrello`}
                                  className="w-7 h-7 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {!readOnly && (
                    <div className="pt-1 flex items-center justify-end gap-2">
                      {confirmDesktopClearCart ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDesktopClearCart(false)}
                            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-stone-300 bg-white/80 dark:bg-spesa-card/80 border border-slate-200 dark:border-spesa-border-strong hover:bg-slate-50"
                          >
                            Annulla
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const itemsSnapshot = [...activeCartItems]
                                .sort((a, b) =>
                                  a.name.localeCompare(b.name, 'it', { sensitivity: 'base' })
                                )
                                .slice(0, 3);
                              itemsSnapshot.forEach((ci, idx) => {
                                const rowEl = document.querySelector(
                                  `[data-desktop-cart-row="${CSS.escape(ci.id)}"]`
                                );
                                const prod =
                                  ci.kind === 'catalog' && ci.productId
                                    ? productsById.get(ci.productId)
                                    : undefined;
                                triggerDesktopCartExitFlight({
                                  mode: 'remove',
                                  name: ci.name,
                                  category: ci.category,
                                  notes: ci.variantLabel,
                                  photoDataUrl: prod?.photoDataUrl,
                                  tempDashed: ci.kind === 'quick',
                                  productId: ci.productId,
                                  sourceRect:
                                    getElementRectSnapshot(rowEl) ??
                                    getElementRectSnapshot(desktopCartHeaderBtnRef.current),
                                  delayMs: idx * 55,
                                });
                              });
                              setConfirmDesktopClearCart(false);
                              handleClearCart();
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white bg-rose-600 hover:bg-rose-700 dark:bg-rose-500 dark:hover:bg-rose-600"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Conferma svuota?</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDesktopClearCart(true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold text-rose-700 dark:text-rose-300 bg-white/80 hover:bg-rose-50 dark:bg-spesa-card/80 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-500/35"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Svuota carrello</span>
                        </button>
                      )}
                    </div>
                  )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {!readOnly && (
        <section className="bg-white dark:bg-spesa-card/90 border border-emerald-200/90 dark:border-emerald-500/30 rounded-2xl p-3 sm:p-3.5 space-y-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              Aggiunta rapida alla lista
            </span>
          </div>
                <form onSubmit={handleQuickAddSubmit} className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={quickAddInputRef}
                type="text"
                maxLength={80}
                value={quickAddText}
                onChange={(e) => setQuickAddText(e.target.value)}
                placeholder="Aggiungi alla lista (es. Latte, Uova, Pane...)"
                className="w-full min-h-[44px] sm:min-h-[38px] pl-10 pr-10 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-emerald-500"
              />
              {quickAddText && (
                <button
                  type="button"
                  aria-label="Svuota inserimento rapido"
                  onClick={() => {
                    setQuickAddText('');
                    quickAddInputRef.current?.focus();
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={!quickAddText.trim()}
                className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-stone-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Metti in lista</span>
              </button>

              {catalogPickerItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCatalogPicker((v) => !v)}
                  aria-expanded={showCatalogPicker}
                  className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                    showCatalogPicker
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-stone-950 dark:border-white'
                      : 'bg-slate-50 dark:bg-spesa-canvas text-slate-800 dark:text-stone-200 border-slate-200 dark:border-spesa-border hover:border-slate-300 dark:hover:border-spesa-border-strong'
                  }`}
                >
                  <ShoppingBasket className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {showCatalogPicker
                      ? 'Chiudi catalogo'
                      : `Dal catalogo (${catalogPickerItems.length})`}
                  </span>
                </button>
              )}
            </div>
          </form>

          {quickFeedback && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 px-1">
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{quickFeedback}</span>
            </div>
          )}

          {/* Live Matching Suggestions while typing */}
          {quickAddText.trim().length > 0 && (
            <div className="border-t border-slate-200/80 dark:border-spesa-border pt-2 space-y-1">
              {quickMatches.matches.map((match) => {
                const sepOrigin = originByDisplayId.get(match.id);
                const cartStatus = getCatalogCartStatus(
                  sepOrigin ? sepOrigin.baseProduct : match,
                  activeCartItems,
                  sepOrigin
                );
                const isBlockedByCart = !match.inShoppingList && cartStatus.isFullyInCart;
                const best = getBestSupermarkets(match);
                const customUnit = formatCustomUnit(match.unit);
                const winningPlaceKeys = new Set(
                  best.winningPlaceLabels.map((label) => label.toLowerCase())
                );
                const extraPlaceHints = best.placePrices
                  .filter((pp) => !winningPlaceKeys.has(pp.place.toLowerCase()))
                  .map((pp) => `${pp.place} ${formatPriceEur(pp.price)}`);
                const bestLabel =
                  best.bestOverallLabel && best.minPrice !== null
                    ? `${best.bestOverallLabel} · ${formatPriceEur(best.minPrice)}${extraPlaceHints.length > 0 ? ` (${extraPlaceHints.join(', ')})` : ''}`
                    : match.nonFood &&
                        match.buyPlace?.trim() &&
                        match.buyPlace.trim().toLowerCase() !== 'dove capita'
                      ? match.buyPlace
                      : null;
                return (
                  <button
                    key={match.id}
                    type="button"
                    disabled={isBlockedByCart}
                    onClick={(e) => {
                      if (isBlockedByCart) return;
                      const srcRect = getElementRectSnapshot(e.currentTarget);
                      if (sepOrigin) {
                        if (match.inShoppingList) {
                          if (hideCartAndVouchers) {
                            triggerDesktopToCatalogFlight({
                              name: match.name,
                              category: match.category,
                              notes: sepOrigin.artNotes,
                              photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                              productId: sepOrigin.baseProduct.id,
                              sourceRect: srcRect,
                            });
                          } else {
                            triggerDesktopCartFlight({
                              name: match.name,
                              category: match.category,
                              notes: sepOrigin.artNotes,
                              photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                              sourceRect: srcRect,
                            });
                          }
                          toggleVariantShoppingList(
                            sepOrigin.baseProduct,
                            sepOrigin.entry.token
                          );
                        } else {
                          triggerDesktopToListFlight({
                            name: match.name,
                            category: match.category,
                            notes: sepOrigin.artNotes,
                            photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                            productId: sepOrigin.baseProduct.id,
                            sourceRect: srcRect,
                          });
                          ensureVariantInShoppingList(
                            sepOrigin.baseProduct,
                            sepOrigin.entry.token
                          );
                          setQuickAddText('');
                          quickAddInputRef.current?.focus();
                        }
                        return;
                      }
                      if (match.inShoppingList) {
                        if (hideCartAndVouchers) {
                          triggerDesktopToCatalogFlight({
                            name: match.name,
                            category: match.category,
                            notes: match.notes,
                            photoDataUrl: match.photoDataUrl,
                            productId: match.id,
                            sourceRect: srcRect,
                          });
                        } else {
                          triggerDesktopCartFlight({
                            name: match.name,
                            category: match.category,
                            notes: match.notes,
                            photoDataUrl: match.photoDataUrl,
                            sourceRect: srcRect,
                          });
                        }
                        toggleShoppingList(match);
                      } else {
                        triggerDesktopToListFlight({
                          name: match.name,
                          category: match.category,
                          notes: match.notes,
                          photoDataUrl: match.photoDataUrl,
                          productId: match.id,
                          sourceRect: srcRect,
                        });
                        ensureInShoppingList(match);
                        setQuickAddText('');
                        quickAddInputRef.current?.focus();
                      }
                    }}
                    className={`w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left transition-colors ${
                      isBlockedByCart
                        ? 'border border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-50/65 dark:bg-emerald-950/25 cursor-not-allowed opacity-85'
                        : 'bg-slate-50 hover:bg-slate-100 dark:bg-spesa-canvas/70 dark:hover:bg-spesa-subtle/70'
                    }`}
                  >
                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      <GroceryProductArt
                        name={match.name}
                        category={match.category}
                        notes={
                          [match.brand, match.variants?.[0]?.label, match.notes]
                            .filter(Boolean)
                            .join(' ') || undefined
                        }
                        className="w-6 h-6"
                        muted={!match.inShoppingList && !isBlockedByCart}
                      />
                      <div className="min-w-0 flex-1 truncate">
                        <span className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                          {match.name}
                        </span>
                        {(customUnit || bestLabel) && (
                          <span className="text-[11px] text-slate-500 dark:text-stone-400 ml-2">
                            {[customUnit, bestLabel].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 inline-flex items-center gap-1 ${
                        match.inShoppingList || isBlockedByCart
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {isBlockedByCart ? (
                        <>
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>Nel carrello</span>
                        </>
                      ) : match.inShoppingList ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Già in lista</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Aggiungi</span>
                        </>
                      )}
                    </span>
                  </button>
                );
              })}

              {quickMatches.suggestions.length > 0 && (
                <div className="pt-1 space-y-1">
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400 px-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Suggerimenti intelligenti</span>
                  </div>
                  {quickMatches.suggestions.map((sug) => {
                    const isSugInCart = activeCartItems.some(
                      (c) =>
                        c.kind === 'quick' &&
                        (isQuickNameInCart(sug.name, [c]) ||
                          areGroceryNamesEquivalent(c.name, sug.name))
                    );
                    return (
                    <div
                      key={sug.name}
                      className={`min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 border ${
                        isSugInCart
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-dashed border-emerald-400/75 dark:border-emerald-500/45'
                          : 'bg-slate-50/90 dark:bg-spesa-canvas/60 border-slate-200/80 dark:border-spesa-border'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isSugInCart}
                        onClick={(e) => {
                          if (isSugInCart) return;
                          const srcRect = getElementRectSnapshot(e.currentTarget);
                          if (!addQuickItemByName(sug.name)) return;
                          triggerDesktopToListFlight({
                            name: sug.name,
                            category: sug.category,
                            tempDashed: true,
                            sourceRect: srcRect,
                          });
                          setQuickAddText('');
                          quickAddInputRef.current?.focus();
                        }}
                        className={`min-w-0 flex-1 flex items-center gap-2 text-left ${
                          isSugInCart ? 'cursor-not-allowed opacity-85' : 'hover:opacity-90'
                        }`}
                      >
                        <GroceryProductArt
                          name={sug.name}
                          category={sug.category}
                          className="w-6 h-6"
                        />
                        <div className="min-w-0 flex-1 truncate">
                          <span className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                            {sug.name}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-stone-400 ml-2">
                            {sug.category} · {isSugInCart ? 'nel carrello' : 'lista temporanea'}
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 inline-flex items-center gap-1">
                          {isSugInCart ? (
                            <>
                              <ShoppingCart className="w-3.5 h-3.5" />
                              <span>Nel carrello</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Lista</span>
                            </>
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewFormWithPrefill(sug.name)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-stone-300 bg-slate-200/70 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-control whitespace-nowrap shrink-0"
                      >
                        + Catalogo
                      </button>
                    </div>
                    );
                  })}
                </div>
              )}

              {!quickMatches.exactMatch &&
                !quickMatches.exactQuickMatch &&
                !quickMatches.suggestions.some((s) =>
                  areGroceryNamesEquivalent(s.name, formatGroceryProductName(quickAddText))
                ) && (() => {
                  const formattedQuick = formatGroceryProductName(quickAddText);
                  const isFallbackInCart = activeCartItems.some(
                    (c) =>
                      c.kind === 'quick' &&
                      (isQuickNameInCart(formattedQuick, [c]) ||
                        areGroceryNamesEquivalent(c.name, formattedQuick))
                  );
                  return (
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    disabled={isFallbackInCart}
                    onClick={(e) => {
                      if (isFallbackInCart) return;
                      const srcRect = getElementRectSnapshot(e.currentTarget);
                      if (addQuickItemByName(formattedQuick)) {
                        triggerDesktopToListFlight({
                          name: formattedQuick,
                          category: quickMatches.guessedCategory,
                          tempDashed: true,
                          sourceRect: srcRect,
                        });
                        setQuickAddText('');
                        quickAddInputRef.current?.focus();
                      }
                    }}
                    className={`flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left border transition-colors ${
                      isFallbackInCart
                        ? 'border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-50/60 dark:bg-emerald-950/25 cursor-not-allowed opacity-85'
                        : 'bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 border-emerald-200 dark:border-emerald-500/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                        {isFallbackInCart
                          ? `"${formattedQuick}" è già nel carrello`
                          : `Aggiungi "${formattedQuick}" nella lista temporanea`}
                      </span>
                      <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 ml-2">
                        · {quickMatches.guessedCategory} · {isFallbackInCart ? 'nel carrello' : 'sync live'}
                      </span>
                    </div>
                    {isFallbackInCart ? (
                      <ShoppingCart className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    ) : (
                      <Plus className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewFormWithPrefill(formattedQuick)}
                    className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-stone-300 bg-slate-100 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-control whitespace-nowrap shrink-0"
                  >
                    + Nel catalogo
                  </button>
                </div>
                  );
                })()}
            </div>
          )}

          {/* Bring!-style 1-Tap Grid of Catalog Items */}
          {showCatalogPicker && !quickAddText.trim() && (
            <div className="border-t border-slate-200/80 dark:border-spesa-border pt-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-stone-400 px-0.5">
                <span>Tocca un prodotto per aggiungerlo alla lista</span>
                <span className="font-mono tabular-nums">{catalogPickerItems.length}</span>
              </div>
              {catalogPickerItems.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-stone-400 py-2 text-center">
                  Nessun prodotto salvato nel catalogo.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-64 overflow-y-auto pr-0.5">
                  {catalogPickerItems.map((item) => {
                    const sepOrigin = originByDisplayId.get(item.id);
                    const cartStatus = getCatalogCartStatus(
                      sepOrigin ? sepOrigin.baseProduct : item,
                      activeCartItems,
                      sepOrigin
                    );
                    const best = getBestSupermarkets(item);
                    const bestText =
                      best.bestOverallLabel && best.minPrice !== null
                        ? `${best.bestOverallLabel} ${formatPriceEur(best.minPrice)}`
                        : item.nonFood &&
                            item.buyPlace?.trim() &&
                            item.buyPlace.trim().toLowerCase() !== 'dove capita'
                          ? item.buyPlace
                          : item.category;
                    const alreadyInList = item.inShoppingList;
                    const alreadyInCart = !alreadyInList && cartStatus.isFullyInCart;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={readOnly || alreadyInList || alreadyInCart}
                        onClick={(e) => {
                          if (!alreadyInList && !alreadyInCart) {
                            const srcRect = getElementRectSnapshot(e.currentTarget);
                            if (sepOrigin) {
                              triggerDesktopToListFlight({
                                name: item.name,
                                category: item.category,
                                notes: sepOrigin.artNotes,
                                photoDataUrl: sepOrigin.baseProduct.photoDataUrl,
                                productId: sepOrigin.baseProduct.id,
                                sourceRect: srcRect,
                              });
                              ensureVariantInShoppingList(
                                sepOrigin.baseProduct,
                                sepOrigin.entry.token
                              );
                            } else {
                              triggerDesktopToListFlight({
                                name: item.name,
                                category: item.category,
                                notes: item.notes,
                                photoDataUrl: item.photoDataUrl,
                                productId: item.id,
                                sourceRect: srcRect,
                              });
                              ensureInShoppingList(item);
                            }
                          }
                        }}
                        className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                          alreadyInList
                            ? 'border-emerald-300/90 dark:border-emerald-500/45 bg-emerald-50/85 dark:bg-emerald-950/35 cursor-default opacity-90'
                            : alreadyInCart
                              ? 'border-dashed border-emerald-400/80 dark:border-emerald-500/45 bg-emerald-50/60 dark:bg-emerald-950/25 cursor-not-allowed opacity-85'
                              : 'border-slate-200 dark:border-spesa-border bg-slate-50/75 hover:bg-emerald-50 hover:border-emerald-300 dark:bg-spesa-canvas/45 dark:hover:bg-emerald-950/35 dark:hover:border-emerald-500/40 active:scale-[0.98]'
                        }`}
                      >
                        <GroceryProductArt
                          name={item.name}
                          category={item.category}
                          notes={
                            [item.brand, item.variants?.[0]?.label, item.notes]
                              .filter(Boolean)
                              .join(' ') || undefined
                          }
                          className="w-6 h-6"
                          muted={!alreadyInList && !alreadyInCart}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs truncate ${
                              alreadyInList || alreadyInCart
                                ? 'font-semibold text-slate-900 dark:text-stone-100'
                                : 'font-medium text-slate-700 dark:text-stone-200'
                            }`}
                          >
                            {(() => {
                              const pickerBrand = item.brand?.trim();
                              if (
                                variantDisplayMode === 'separate' &&
                                !sepOrigin &&
                                pickerBrand &&
                                !item.name.toLowerCase().includes(pickerBrand.toLowerCase())
                              ) {
                                return `${item.name} · ${pickerBrand}`;
                              }
                              return item.name;
                            })()}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate font-mono tabular-nums">
                            {bestText}
                          </div>
                        </div>
                        {alreadyInList ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-300/85 dark:border-emerald-500/40 bg-emerald-100/95 dark:bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 whitespace-nowrap shrink-0">
                            <Check className="w-3 h-3 shrink-0" strokeWidth={2.75} />
                            <span>In lista</span>
                          </span>
                        ) : alreadyInCart ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-dashed border-emerald-400/80 dark:border-emerald-500/45 bg-emerald-100/75 dark:bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-200 whitespace-nowrap shrink-0">
                            <ShoppingCart className="w-3 h-3 shrink-0" />
                            <span>Carrello</span>
                          </span>
                        ) : (
                          <span
                            aria-hidden="true"
                            className="w-5 h-5 rounded-full border border-slate-300 dark:border-spesa-border-strong text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center shrink-0"
                          >
                            <Plus className="w-3 h-3" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Live Sync Status Row */}
          <div className="border-t border-slate-200/70 dark:border-spesa-border/80 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-stone-400">
            <span>
              Sync live attiva ·{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-stone-200">
                {visibleShoppingListCount}
              </strong>{' '}
              {visibleShoppingListCount === 1 ? 'articolo' : 'articoli'}
              {excludeNonFoodInList && hiddenNonFoodInListCount > 0 && (
                <span className="text-amber-700 dark:text-amber-300 font-medium">
                  {' '}
                  ({hiddenNonFoodInListCount} non alimentari esclusi)
                </span>
              )}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              {totalShoppingListCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearLocalList}
                  className="min-h-[34px] sm:min-h-[28px] px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-rose-600 dark:text-stone-300 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-spesa-subtle transition-colors"
                >
                  Svuota lista
                </button>
              )}

              {onSyncShoppingList && (
                hasPendingCloudSync ? (
                  <button
                    type="button"
                    disabled={syncingCloud}
                    onClick={() => void handleSyncToCloud()}
                    className="min-h-[36px] sm:min-h-[28px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 hover:bg-sky-100 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 border border-sky-200 dark:border-sky-500/35 rounded-xl transition-colors disabled:opacity-60"
                  >
                    <CloudUpload className="w-3.5 h-3.5 shrink-0" />
                    <span>{syncingCloud ? 'Sincronizzazione...' : 'Sincronizza ora'}</span>
                  </button>
                ) : cloudShoppingListState ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Sincronizzata in tempo reale</span>
                  </span>
                ) : null
              )}
            </div>
          </div>
        </section>
      )}

      {filteredQuickItems.length > 0 && (
        <section
          ref={desktopQuickToBuyRef}
          className="bg-emerald-50/45 dark:bg-emerald-950/20 border-[1.5px] border-dashed border-emerald-400/80 dark:border-emerald-500/45 rounded-2xl p-3 sm:p-3.5 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <span>Lista temporanea da comprare ({filteredQuickItems.length})</span>
              <span className="px-1.5 py-0.5 rounded-md border border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-white/80 dark:bg-emerald-950/50 text-[9.5px] font-bold">
                Non in catalogo
              </span>
            </span>
            {!readOnly && (
              <span className="font-normal normal-case text-emerald-700/85 dark:text-emerald-300/85">
                Spariscono al check · clicca &quot;Salva nel catalogo&quot; per renderli permanenti
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {filteredQuickItems.map((qItem) => {
              const qIsLoose =
                isWeighableLooseItem(qItem) && !isExplicitNonFoodName(qItem.name);
              const qWeighed = qIsLoose ? activeWeighedPrices[qItem.id] : undefined;
              return (
              <div
                key={qItem.id}
                data-desktop-tobuy-name={`name-${normalizeQuickNameKey(qItem.name)}`}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-white/95 dark:bg-spesa-card/90 border-[1.5px] border-dashed border-emerald-400/85 dark:border-emerald-400/60 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={(e) => {
                    if (readOnly) return;
                    const cardEl =
                      (e.currentTarget.parentElement as HTMLElement | null) ?? e.currentTarget;
                    const srcRect = getElementRectSnapshot(cardEl);
                    if (hideCartAndVouchers) {
                      triggerDesktopToCatalogFlight({
                        name: qItem.name,
                        category: qItem.category,
                        tempDashed: true,
                        sourceRect: srcRect,
                      });
                    } else {
                      triggerDesktopCartFlight({
                        name: qItem.name,
                        category: qItem.category,
                        tempDashed: true,
                        sourceRect: srcRect,
                      });
                    }
                    removeQuickItem(qItem.id);
                  }}
                  className={`flex-1 min-w-0 min-h-[36px] flex items-center gap-2 text-left ${
                    readOnly ? 'cursor-default' : 'active:scale-[0.98]'
                  }`}
                >
                  <GroceryProductArt
                    name={qItem.name}
                    category={qItem.category}
                    className="w-7 h-7"
                    tempDashed
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {qItem.name}
                      </span>
                      <span className="px-1.5 py-[1px] rounded-md border border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-50 dark:bg-emerald-500/15 text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 shrink-0">
                        Temp
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                      {qItem.nonFood &&
                      qItem.buyPlace?.trim() &&
                      qItem.buyPlace.trim().toLowerCase() !== 'dove capita'
                        ? `${qItem.buyPlace} · ${qItem.category}`
                        : qItem.category}
                    </div>
                  </div>
                </button>
                {!readOnly && (
                  <div className="flex items-center gap-1 shrink-0">
                    {qIsLoose && (
                      <button
                        type="button"
                        onClick={() => openWeighModal({ kind: 'quick', quickItem: qItem })}
                        title="Pesa alla bilancia e inserisci €"
                        className={`min-h-[34px] px-2 py-1 text-[11px] font-semibold rounded-lg border inline-flex items-center gap-1 whitespace-nowrap ${
                          qWeighed !== undefined
                            ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200 font-sans tabular-nums'
                            : 'bg-slate-50 hover:bg-slate-100 dark:bg-spesa-subtle dark:hover:bg-spesa-control border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-300'
                        }`}
                      >
                        <Scale className="w-3 h-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        <span>{qWeighed !== undefined ? formatPriceEur(qWeighed) : 'Pesa'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openNewFormWithPrefill(qItem.name, qItem.id)}
                      title="Apri scheda e clicca Salva prodotto per salvarlo nel catalogo"
                      className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-50/80 hover:bg-sky-100 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 border border-dashed border-sky-300/90 dark:border-sky-500/45 rounded-lg whitespace-nowrap shrink-0"
                    >
                      Salva
                    </button>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        {/* Search & Mobile-First Filter Controls */}
        <div className="space-y-2.5">
          <div className="flex flex-col lg:flex-row lg:items-center gap-2.5">
                    {/* Quick Shopping List Toggle + Food-Only Toggle + No-Price Shortcut + Search */}
                    <button
            type="button"
            onClick={() => setOnlyShoppingList((v) => !v)}
            className={`w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl border transition-colors shrink-0 ${
              onlyShoppingList
                ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-stone-950 dark:border-emerald-400'
                : 'bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-200 border-slate-200 dark:border-spesa-border hover:border-slate-300 dark:hover:border-spesa-border-strong'
            }`}
          >
            <ShoppingBasket className="w-4 h-4 shrink-0" />
            <span>Solo lista da comprare ({visibleShoppingListCount})</span>
          </button>

          <button
            type="button"
            aria-pressed={excludeNonFoodInList}
            title={
              excludeNonFoodInList
                ? 'Mostra anche prodotti non alimentari (Casa & Altro)'
                : 'Mostra solo alimenti (escludi Casa & Altro e non alimentari)'
            }
            onClick={() => setExcludeNonFoodInList((v) => !v)}
            className={`w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors shrink-0 ${
              excludeNonFoodInList
                ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-stone-950 dark:border-emerald-400'
                : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-300 border-slate-200 dark:border-spesa-border hover:border-slate-300 dark:hover:border-spesa-border-strong'
            }`}
          >
            <Utensils className="w-3.5 h-3.5 shrink-0" />
            <span>
              {excludeNonFoodInList && hiddenNonFoodInListCount > 0
                ? `Alimenti (-${hiddenNonFoodInListCount})`
                : 'Alimenti'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              setPriceFilter((prev) => (prev === 'no_prices' ? 'all' : 'no_prices'))
            }
            className={`w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors shrink-0 ${
              priceFilter === 'no_prices'
                ? 'bg-amber-500 text-white border-amber-500 dark:bg-amber-400 dark:text-stone-950 dark:border-amber-300'
                : noPricesCount > 0
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/35 hover:border-amber-400'
                  : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-300 border-slate-200 dark:border-spesa-border hover:border-slate-300'
            }`}
          >
            <Euro className="w-3.5 h-3.5 shrink-0" />
            <span>Senza prezzi ({noPricesCount})</span>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-stone-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                bestStoreFilter !== 'all'
                  ? `Cerca articolo (evidenzia ${SUPERMARKET_META[bestStoreFilter].label})...`
                  : 'Cerca prodotto o articolo...'
              }
              className="w-full h-11 sm:h-[38px] pl-10 pr-10 text-base sm:text-xs bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border rounded-2xl sm:rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-sky-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onClick={() => setSearchQuery('')}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 rounded-xl"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Horizontal Thumb-Swipeable Store Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
            <button
              type="button"
              onClick={() => selectSupermarket('all')}
              className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                bestStoreFilter === 'all'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-stone-950'
                  : 'bg-white dark:bg-spesa-card text-slate-600 dark:text-stone-300 border border-slate-200 dark:border-spesa-border'
              }`}
            >
              Tutti i negozi
            </button>
            {SUPERMARKET_ORDER.map((sid) => {
              const active = bestStoreFilter === sid;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => selectSupermarket(sid)}
                  className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 transition-colors ${
                    active
                      ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-stone-950'
                      : `bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border ${SUPERMARKET_META[sid].colorClass}`
                  }`}
                >
                  <SupermarketLogo store={sid} className="w-4 h-4 rounded-sm" />
                  <span>Sono da {SUPERMARKET_META[sid].label}</span>
                </button>
              );
            })}
          </div>

          {/* Category + Mobile Sort Selectors */}
          <div className="grid grid-cols-2 md:flex items-center gap-2 shrink-0">
            <select
              aria-label="Filtra per stato prezzi"
              value={priceFilter}
              onChange={(e) => setPriceFilter(e.target.value as GroceryPriceFilterMode)}
              className={`min-h-[44px] md:min-h-[34px] px-3 py-2 md:py-1.5 text-base sm:text-xs border rounded-xl [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500 ${
                priceFilter !== 'all'
                  ? 'bg-amber-50 dark:bg-amber-950/35 border-amber-300 dark:border-amber-500/45 text-amber-900 dark:text-amber-200 font-semibold'
                  : 'bg-white dark:bg-spesa-card border-slate-200 dark:border-spesa-border text-slate-800 dark:text-stone-200'
              }`}
            >
              <option value="all">Tutti i prezzi</option>
              <option value="no_prices">Senza alcun prezzo ({noPricesCount})</option>
              <option value="missing_any">
                {bestStoreFilter !== 'all'
                  ? `Prezzi incompleti ${SUPERMARKET_META[bestStoreFilter].label} (${missingAnyPricesCount})`
                  : `Prezzi incompleti (${missingAnyPricesCount})`}
              </option>
              <option value="missing_kg">
                {bestStoreFilter !== 'all'
                  ? `Prezzi al kg incompleti ${SUPERMARKET_META[bestStoreFilter].label} (${missingKgPricesCount})`
                  : `Prezzi al kg incompleti (${missingKgPricesCount})`}
              </option>
              <option value="non_food">Altri negozi ({nonFoodCount})</option>
            </select>

            <select
              aria-label="Filtra per categoria"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-[44px] md:min-h-[34px] px-3 py-2 md:py-1.5 text-base sm:text-xs bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border rounded-xl text-slate-800 dark:text-stone-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
            >
              <option value="all">Tutte le categorie</option>
              {categoriesPresent.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <SplitSortControl
              value={sort.key}
              direction={sort.dir}
              options={
                [
                  { key: 'name', label: 'Nome', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                  { key: 'saving', label: 'Risparmio €', defaultDir: 'desc', ascLabel: 'Risparmio minore', descLabel: 'Risparmio maggiore' },
                  { key: 'ins', label: "Prezzo IN'S", defaultDir: 'asc', ascLabel: 'Dal più economico', descLabel: 'Dal più caro' },
                  { key: 'conad', label: 'Prezzo CONAD', defaultDir: 'asc', ascLabel: 'Dal più economico', descLabel: 'Dal più caro' },
                  { key: 'md', label: 'Prezzo MD', defaultDir: 'asc', ascLabel: 'Dal più economico', descLabel: 'Dal più caro' },
                  { key: 'category', label: 'Categoria', defaultDir: 'asc', ascLabel: 'Ordine', descLabel: 'Inverso' },
                ] satisfies SplitSortOption<SortKey>[]
              }
              onChangeKey={(key, defaultDir) => setSort({ key, dir: defaultDir })}
              onToggleDirection={() =>
                setSort((prev) => ({ ...prev, dir: prev.dir === 'asc' ? 'desc' : 'asc' }))
              }
              ariaLabel="Ordina prodotti"
              size="sm"
              warmSurface
            />

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="col-span-2 md:col-span-1 min-h-[40px] md:min-h-[34px] inline-flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 border border-sky-200 dark:border-sky-500/30 rounded-xl whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Azzera filtri</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Instant In-Store Summary Banner when inside a supermarket */}
      {inStoreStats && (
        <div
          className={`rounded-2xl border p-3.5 sm:p-4 space-y-2 ${SUPERMARKET_META[inStoreStats.storeId].bannerAccentClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
              <SupermarketLogo store={inStoreStats.storeId} className="w-4 h-4 rounded-sm" />
              <span className="text-sm font-bold text-slate-900 dark:text-stone-100">
                Sei da {SUPERMARKET_META[inStoreStats.storeId].label}
              </span>
              <span className="text-xs text-slate-600 dark:text-stone-400">
                · ordine: {activeSortLabel}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setSort(
                    sort.key === 'saving' && sort.dir === 'desc'
                      ? { key: 'name', dir: 'asc' }
                      : { key: 'saving', dir: 'desc' }
                  )
                }
                className="min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-white/90 dark:bg-spesa-card/90 border border-slate-300 dark:border-spesa-border-strong rounded-xl whitespace-nowrap"
              >
                {sort.key === 'saving' && sort.dir === 'desc'
                  ? 'Ordina per nome (A-Z)'
                  : 'Ordina per risparmio (€)'}
              </button>
              {inStoreStats.listBuyHereCount > 0 && !onlyShoppingList && (
                <button
                  type="button"
                  onClick={() => setOnlyShoppingList(true)}
                  className="min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-white/90 dark:bg-spesa-card/90 border border-emerald-300 dark:border-emerald-500/40 rounded-xl whitespace-nowrap"
                >
                  Solo i {inStoreStats.listBuyHereCount} della lista
                </button>
              )}
            </div>
          </div>

          {visibleShoppingListItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-stone-300">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-stone-100">
                  {inStoreStats.listBuyHereCount}
                </strong>{' '}
                {inStoreStats.listBuyHereCount === 1
                  ? 'articolo in lista conviene qui'
                  : 'articoli in lista convengono qui'}
                {inStoreStats.listBuyHereCount > 0 && (
                  <>
                    {' '}
                    · spesa stimata{' '}
                    <strong className="font-mono tabular-nums text-slate-900 dark:text-stone-100">
                      {formatPriceEur(inStoreStats.listBuyHereTotal)}
                    </strong>
                  </>
                )}
              </span>

              {inStoreStats.listSavingVsNextTotal > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Risparmi {formatPriceEur(inStoreStats.listSavingVsNextTotal)} vs gli altri negozi
                  </span>
                </span>
              )}

              {inStoreStats.listCheaperElsewhereCount > 0 && (
                <span className="text-slate-600 dark:text-stone-400">
                  ({inStoreStats.listCheaperElsewhereCount} altri in lista convengono altrove)
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-stone-300">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-stone-100">
                  {inStoreStats.catalogBuyHereCount}
                </strong>{' '}
                prodotti in catalogo hanno il miglior prezzo qui (
                <strong className="font-mono tabular-nums">
                  {inStoreStats.catalogStrictWinCount}
                </strong>{' '}
                con confronto verificato).
              </span>
              {inStoreStats.catalogSavingVsNextTotal > 0 && (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300 font-mono tabular-nums">
                  <TrendingDown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Risparmio cumulativo {formatPriceEur(inStoreStats.catalogSavingVsNextTotal)}
                  </span>
                </span>
              )}
            </div>
          )}
        </div>
      )}

                {/* ==================== DESKTOP COMPARISON TABLE (>= 768px) ==================== */}
                <div
                  ref={desktopCatalogTableRef}
                  className="bg-white dark:bg-spesa-card/80 border border-slate-200 dark:border-spesa-border rounded-2xl overflow-hidden"
                >
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-spesa-canvas/70 text-slate-600 dark:text-stone-400 border-b border-slate-200 dark:border-spesa-border">
              <tr>
                <th className="px-3 py-2.5 font-medium w-10 text-center">Lista</th>
                <SortableTh
                  sortKey="name"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="px-3 py-2.5 font-medium"
                >
                  Prodotto
                </SortableTh>
                <SortableTh
                  sortKey="category"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  className="px-3 py-2.5 font-medium"
                >
                  Categoria
                </SortableTh>
                <SortableTh
                  sortKey="ins"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-amber-700 dark:text-amber-300 ${
                    bestStoreFilter === 'ins' ? 'bg-amber-50/70 dark:bg-amber-950/30' : ''
                  }`}
                >
                  IN&apos;S
                </SortableTh>
                <SortableTh
                  sortKey="conad"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-orange-700 dark:text-orange-300 ${
                    bestStoreFilter === 'conad' ? 'bg-orange-50/70 dark:bg-orange-950/30' : ''
                  }`}
                >
                  CONAD
                </SortableTh>
                <SortableTh
                  sortKey="md"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-sky-700 dark:text-sky-300 ${
                    bestStoreFilter === 'md' ? 'bg-sky-50/70 dark:bg-sky-950/30' : ''
                  }`}
                >
                  MD
                </SortableTh>
                <SortableTh
                  sortKey="saving"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'desc'))}
                  className="px-3 py-2.5 font-medium"
                >
                  {bestStoreFilter !== 'all' ? 'Convenienza qui' : 'Migliore'}
                </SortableTh>
                {!readOnly && <th className="px-3 py-2.5 font-medium text-right">Azioni</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-spesa-border/70">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={readOnly ? 7 : 8}
                    className="px-4 py-8 text-center text-slate-500 dark:text-stone-400 space-y-2"
                  >
                    <p>
                      {searchQuery.trim()
                        ? `Nessun prodotto salvato nel catalogo corrisponde a "${searchQuery.trim()}".`
                        : 'Nessun prodotto alimentare ancora inserito o trovato.'}
                    </p>
                    {!readOnly && products.length === 0 && !searchQuery.trim() && (
                      <p className="text-[11px] text-slate-500">
                        Clicca{' '}
                        <strong className="text-sky-700 dark:text-sky-300">
                          &quot;Aggiungi prodotto&quot;
                        </strong>{' '}
                        per inserire il primo alimento con i prezzi di IN&apos;S, MD e CONAD.
                      </p>
                    )}
                  </td>
                </tr>
              ) : (
                filteredProducts.map((rawItem, idx) => {
                  const brandGroup = brandGroupByDisplayId.get(rawItem.id);
                  const sepOrigin = originByDisplayId.get(rawItem.id);
                  const targetBaseProduct = sepOrigin ? sepOrigin.baseProduct : rawItem;
                  const searchMeta = desktopSmartSearch?.matchMetaById.get(rawItem.id);
                  const searchVarId =
                    !brandGroup &&
                    !sepOrigin &&
                    variantDisplayMode !== 'separate' &&
                    desktopSmartSearch &&
                    rawItem.variants &&
                    rawItem.variants.length > 0
                      ? (searchMeta?.matchedVariantId ?? rawItem.variants[0].id)
                      : undefined;
                  const item = (() => {
                    if (sepOrigin || !searchVarId) return rawItem;
                    const resolvedView = resolveGroceryProductVariantView(rawItem, searchVarId);
                    return { ...resolvedView, inShoppingList: rawItem.inShoppingList };
                  })();
                  const displayItemTitle = (() => {
                    const baseTitle =
                      !sepOrigin &&
                      desktopSmartSearch &&
                      searchMeta?.matchedVariantLabel &&
                      !item.name
                        .toLowerCase()
                        .includes(searchMeta.matchedVariantLabel.toLowerCase())
                        ? `${item.name} · ${searchMeta.matchedVariantLabel}`
                        : item.name;
                    const itemBrand = item.brand?.trim();
                    if (
                      (item.inShoppingList || variantDisplayMode === 'separate') &&
                      !sepOrigin &&
                      !brandGroup &&
                      itemBrand &&
                      !baseTitle.toLowerCase().includes(itemBrand.toLowerCase())
                    ) {
                      return `${baseTitle} · ${itemBrand}`;
                    }
                    return baseTitle;
                  })();
                  const best = getBestSupermarkets(item);
                  const showListHeader = groupedInStoreProducts.hasSplit && idx === 0;
                  const showCatalogDivider =
                    groupedInStoreProducts.hasSplit &&
                    idx > 0 &&
                    filteredProducts[idx - 1].inShoppingList &&
                    !item.inShoppingList;

                  const itemIsLiquid = isItemLiquid(item);
                  const renderPriceCell = (sid: SupermarketId, val: number | null) => {
                    const isBest = val !== null && best.bestIds.includes(sid);
                    const isActiveCol = bestStoreFilter === sid;
                    const storePackKg = getStorePackKg(item, sid);
                    const storePackLabel = storePackKg
                      ? formatPackWeightLabel(storePackKg, itemIsLiquid)
                      : null;
                    const packPrice =
                      val !== null &&
                      !item.nonFood &&
                      storePackKg !== null &&
                      isDefaultMeasureUnit(item.unit)
                        ? getEffectiveCheckoutUnitPrice(val, item, sid)
                        : null;
                    return (
                      <td
                        className={`px-3 py-2.5 text-right font-sans tabular-nums whitespace-nowrap ${
                          isActiveCol ? 'bg-slate-50/80 dark:bg-spesa-subtle/35' : ''
                        }`}
                      >
                        {val !== null ? (
                          <div className="inline-flex flex-col items-end">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${
                                isBest
                                  ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-500/35'
                                  : 'text-slate-800 dark:text-stone-200'
                              }`}
                            >
                              {isBest && <Check className="w-3 h-3" />}
                              {formatPriceEur(val)}
                            </span>
                            {packPrice !== null && (
                              <span className="text-[10px] text-slate-500 dark:text-stone-400 mt-0.5 pr-0.5">
                                {formatPriceEur(packPrice)}
                                {storePackLabel ? ` · ${storePackLabel}` : ' / conf.'}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-stone-600">—</span>
                        )}
                      </td>
                    );
                  };

                  const sepSelectionKey = sepOrigin
                    ? buildVariantSelectionKey(sepOrigin.baseProduct.id, sepOrigin.entry.token)
                    : null;
                  const sepLegacyQtyFallback =
                    sepOrigin &&
                    sepOrigin.isDefaultEntry &&
                    !(activeVariantSelections[sepOrigin.baseProduct.id]?.length)
                      ? activeQuantities[sepOrigin.baseProduct.id]
                      : undefined;
                  const hasExplicitQty =
                    item.inShoppingList &&
                    (sepSelectionKey
                      ? activeVariantQuantities[sepSelectionKey] !== undefined ||
                        sepLegacyQtyFallback !== undefined
                      : activeQuantities[item.id] !== undefined);
                  const itemQty = item.inShoppingList
                    ? sepSelectionKey
                      ? (activeVariantQuantities[sepSelectionKey] ?? sepLegacyQtyFallback ?? 1)
                      : (activeQuantities[item.id] ?? 1)
                    : 1;
                  const itemPieceCount = item.inShoppingList
                    ? activePieceCounts[targetBaseProduct.id]
                    : undefined;
                  const weighedVal = item.inShoppingList
                    ? activeWeighedPrices[targetBaseProduct.id]
                    : undefined;
                  const packWeightText =
                    !item.nonFood && isDefaultMeasureUnit(item.unit)
                      ? (() => {
                          if (item.packKgByStore) {
                            const uniqueLabels = Array.from(
                              new Set(
                                (['ins', 'md', 'conad'] as SupermarketId[])
                                  .map((sid) => getStorePackKg(item, sid))
                                  .filter((v): v is number => v !== null)
                                  .map((v) => formatPackWeightLabel(v, itemIsLiquid))
                                  .filter((v): v is string => Boolean(v))
                              )
                            );
                            if (uniqueLabels.length >= 2) return uniqueLabels.join(' / ');
                            if (uniqueLabels.length === 1) return uniqueLabels[0];
                          }
                          return formatPackWeightLabel(item.packKg, itemIsLiquid);
                        })()
                      : null;
                  const itemActiveStore =
                    bestStoreFilter === 'all' ? (best.bestIds[0] ?? null) : bestStoreFilter;
                  const isFoodItem = !isItemExcludedByAlimentiFilter(item);
                  const canWeightItem =
                    isFoodItem ||
                    (!item.nonFood &&
                      isDefaultMeasureUnit(item.unit) &&
                      (item.priceIns !== null || item.priceMd !== null || item.priceConad !== null));
                  const isLooseWeighable =
                    canWeightItem && isWeighableLooseItem(item, itemActiveStore);
                  const isBulkKgItem = isLooseWeighable;

                  const rowCartStatus = getCatalogCartStatus(
                    targetBaseProduct,
                    activeCartItems,
                    sepOrigin
                  );
                  const isRowBlockedByCart = !item.inShoppingList && rowCartStatus.isFullyInCart;
                  const rowArtNotes = sepOrigin
                    ? [sepOrigin.baseProduct.brand, sepOrigin.artNotes]
                        .filter(Boolean)
                        .join(' ') || undefined
                    : (() => {
                        const rowArtVarId = searchVarId ?? item.variants?.[0]?.id;
                        return (
                          [
                            targetBaseProduct.brand,
                            item.brand,
                            item.variants?.find((v) => v.id === rowArtVarId)?.label,
                            item.notes,
                          ]
                            .filter(Boolean)
                            .join(' ') || undefined
                        );
                      })();

                  return (
                    <React.Fragment key={item.id}>
                      {showListHeader && (
                        <tr
                          ref={desktopInListHeaderRef}
                          className="bg-emerald-50/60 dark:bg-emerald-950/25"
                        >
                          <td
                            colSpan={readOnly ? 7 : 8}
                            className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300"
                          >
                            Nella tua lista ({groupedInStoreProducts.inList.length})
                          </td>
                        </tr>
                      )}
                      {showCatalogDivider && (
                        <tr
                          ref={desktopCatalogDividerRef}
                          className="bg-slate-100/80 dark:bg-spesa-canvas/60"
                        >
                          <td
                            colSpan={readOnly ? 7 : 8}
                            className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-stone-400"
                          >
                            Altri nel catalogo · fuori lista ({groupedInStoreProducts.extraCatalog.length})
                          </td>
                        </tr>
                      )}
                      <tr
                        data-desktop-tobuy-row={item.inShoppingList ? targetBaseProduct.id : undefined}
                        data-desktop-tobuy-name={
                          item.inShoppingList
                            ? `name-${normalizeQuickNameKey(item.name)}`
                            : undefined
                        }
                        data-desktop-catalog-row={!item.inShoppingList ? targetBaseProduct.id : undefined}
                        data-desktop-catalog-name={
                          !item.inShoppingList
                            ? `name-${normalizeQuickNameKey(item.name)}`
                            : undefined
                        }
                        className={`transition-all ${
                          isRowBlockedByCart
                            ? 'bg-emerald-50/25 dark:bg-emerald-950/15 opacity-85'
                            : !item.inShoppingList
                              ? 'bg-slate-50/50 dark:bg-spesa-canvas/25 opacity-80 hover:opacity-100 hover:bg-slate-100/70 dark:hover:bg-spesa-subtle/35'
                              : bestStoreFilter !== 'all' &&
                                  best.bestIds.includes(bestStoreFilter)
                                ? `${SUPERMARKET_META[bestStoreFilter].cardTintActiveClass} hover:opacity-100`
                                : bestStoreFilter !== 'all'
                                  ? 'opacity-70 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-spesa-subtle/30'
                                  : 'bg-emerald-50/25 dark:bg-emerald-950/10 hover:bg-emerald-50/55 dark:hover:bg-emerald-950/20'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <div className="inline-flex flex-col items-center gap-1">
                            <button
                              type="button"
                              disabled={readOnly || isRowBlockedByCart || Boolean(brandGroup)}
                              onClick={(e) => {
                                if (isRowBlockedByCart || brandGroup) return;
                                const rowEl =
                                  (e.currentTarget.closest('tr') as HTMLElement | null) ??
                                  e.currentTarget;
                                const firstSelToken = sepOrigin
                                  ? sepOrigin.entry.token
                                  : (activeVariantSelections[item.id]?.[0] ?? null);
                                const firstSelEntry = firstSelToken
                                  ? findProductOptionEntry(targetBaseProduct, firstSelToken)
                                  : undefined;
                                const flightTitle = sepOrigin
                                  ? item.name
                                  : firstSelEntry
                                    ? firstSelEntry.fullDisplayName
                                    : displayItemTitle;
                                const srcRect = getElementRectSnapshot(rowEl);
                                if (item.inShoppingList) {
                                  if (hideCartAndVouchers) {
                                    triggerDesktopToCatalogFlight({
                                      name: flightTitle,
                                      category: item.category,
                                      notes: firstSelEntry?.optionLabel ?? rowArtNotes,
                                      photoDataUrl: targetBaseProduct.photoDataUrl,
                                      productId: targetBaseProduct.id,
                                      sourceRect: srcRect,
                                    });
                                  } else {
                                    triggerDesktopCartFlight({
                                      name: flightTitle,
                                      category: item.category,
                                      notes: firstSelEntry?.optionLabel ?? rowArtNotes,
                                      photoDataUrl: targetBaseProduct.photoDataUrl,
                                      sourceRect: srcRect,
                                    });
                                  }
                                } else {
                                  triggerDesktopToListFlight({
                                    name: flightTitle,
                                    category: item.category,
                                    notes: firstSelEntry?.optionLabel ?? rowArtNotes,
                                    photoDataUrl: targetBaseProduct.photoDataUrl,
                                    productId: targetBaseProduct.id,
                                    sourceRect: srcRect,
                                  });
                                }
                                if (sepOrigin) {
                                  toggleVariantShoppingList(
                                    sepOrigin.baseProduct,
                                    sepOrigin.entry.token,
                                    {
                                      ...(sepOrigin.matchedTokens &&
                                      sepOrigin.matchedTokens.length > 1
                                        ? { alsoRemoveTokens: sepOrigin.matchedTokens }
                                        : {}),
                                    }
                                  );
                                } else {
                                  toggleShoppingList(item);
                                }
                              }}
                              title={
                                readOnly
                                  ? 'Accedi con Google per modificare la lista'
                                  : isRowBlockedByCart
                                    ? 'Già nel carrello (toglilo o rimettilo in lista dal carrello)'
                                    : item.inShoppingList
                                      ? hideCartAndVouchers
                                        ? 'Segna come preso e rimetti nel catalogo'
                                        : 'Segna come comprato e sposta nel carrello'
                                      : 'Aggiungi alla lista da comprare'
                              }
                              className={`p-1.5 rounded-lg transition-all ${
                                readOnly
                                  ? 'cursor-default opacity-80'
                                  : isRowBlockedByCart
                                    ? 'cursor-not-allowed'
                                    : ''
                              } ${
                                isRowBlockedByCart
                                  ? 'border border-dashed border-emerald-400/80 dark:border-emerald-500/45 bg-emerald-50/75 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300'
                                  : item.inShoppingList
                                    ? readOnly
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                                    : readOnly
                                      ? 'border border-slate-300 dark:border-spesa-border-strong text-slate-400 dark:text-stone-600'
                                      : 'border border-slate-300 dark:border-spesa-border-strong text-slate-400 dark:text-stone-500 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-300'
                              }`}
                            >
                              {isRowBlockedByCart ? (
                                <ShoppingCart className="w-4 h-4" />
                              ) : item.inShoppingList ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : (
                                <Plus className="w-4 h-4" />
                              )}
                            </button>
                            {item.inShoppingList &&
                            !readOnly &&
                            (isLooseWeighable ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openWeighModal({
                                    kind: 'catalog',
                                    item: sepOrigin
                                      ? { ...item, id: sepOrigin.baseProduct.id }
                                      : item,
                                    ...(sepOrigin ? { variantToken: sepOrigin.entry.token } : {}),
                                  })
                                }
                                title={
                                  itemIsLiquid
                                    ? 'Imposta volume (ml/L) o numero pezzi'
                                    : 'Imposta peso (g/kg) o numero pezzi'
                                }
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-sans tabular-nums font-bold whitespace-nowrap transition-colors ${
                                  weighedVal !== undefined ||
                                  hasExplicitQty ||
                                  itemPieceCount !== undefined
                                    ? 'bg-emerald-100 dark:bg-emerald-500/20 border-emerald-300 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                                    : 'bg-amber-50 dark:bg-amber-500/15 border-dashed border-amber-300 dark:border-amber-500/45 text-amber-800 dark:text-amber-200 hover:bg-amber-100/70'
                                }`}
                              >
                                <Scale className="w-2.5 h-2.5 shrink-0" />
                                <span>
                                  {weighedVal !== undefined
                                    ? formatPriceEur(weighedVal)
                                    : itemPieceCount !== undefined
                                      ? `×${String(itemPieceCount)}`
                                      : hasExplicitQty
                                        ? itemQty < 1
                                          ? `${Math.round(itemQty * 1000)}${itemIsLiquid ? 'ml' : 'g'}`
                                          : `${String(itemQty)}${itemIsLiquid ? 'L' : 'kg'}`
                                          : itemIsLiquid
                                            ? 'Quanti litri'
                                            : 'Quanti kili'}
                                </span>
                              </button>
                            ) : (
                              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-[10px] font-mono tabular-nums overflow-hidden">
                                <button
                                  type="button"
                                  disabled={itemQty <= 1}
                                  onClick={() => {
                                    const nextQ = Math.max(1, itemQty - 1);
                                    if (sepOrigin) {
                                      setVariantQuantity(
                                        sepOrigin.baseProduct.id,
                                        sepOrigin.entry.token,
                                        nextQ
                                      );
                                    } else {
                                      setItemQuantity(item.id, nextQ);
                                    }
                                  }}
                                  aria-label={`Diminuisci quantità ${item.name}`}
                                  className="px-1.5 py-0.5 hover:bg-slate-100 dark:hover:bg-spesa-subtle disabled:opacity-35"
                                >
                                  <Minus className="w-2.5 h-2.5" />
                                </button>
                                <span
                                  className={`px-1 font-bold ${
                                    itemQty !== 1
                                      ? 'text-emerald-700 dark:text-emerald-300'
                                      : 'text-slate-600 dark:text-stone-300'
                                  }`}
                                >
                                  ×{String(itemQty)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sepOrigin) {
                                      setVariantQuantity(
                                        sepOrigin.baseProduct.id,
                                        sepOrigin.entry.token,
                                        itemQty + 1
                                      );
                                    } else {
                                      setItemQuantity(item.id, itemQty + 1);
                                    }
                                  }}
                                  aria-label={`Aumenta quantità ${item.name}`}
                                  className="px-1.5 py-0.5 hover:bg-slate-100 dark:hover:bg-spesa-subtle"
                                >
                                  <Plus className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <GroceryProductArt
                              name={item.name}
                              category={item.category}
                              notes={rowArtNotes}
                              className="w-7 h-7"
                              muted={!item.inShoppingList && !isRowBlockedByCart}
                            />
                            {item.photoDataUrl && (
                              <button
                                type="button"
                                onClick={() => openProductPhotoPreview(targetBaseProduct)}
                                aria-label={`Vedi foto grande di ${item.name}`}
                                title="Vedi foto grande"
                                className={`relative group/photo w-8 h-8 rounded-lg overflow-hidden border bg-white dark:bg-spesa-card shrink-0 hover:ring-2 hover:ring-sky-500 transition-all ${
                                  item.inShoppingList
                                    ? 'border-slate-200 dark:border-spesa-border-strong'
                                    : 'border-slate-200 dark:border-spesa-border-strong opacity-85'
                                }`}
                              >
                                <img
                                  src={item.photoDataUrl}
                                  alt=""
                                  draggable={false}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-0 bg-stone-950/35 opacity-0 group-hover/photo:opacity-100 transition-opacity flex items-center justify-center text-white">
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </span>
                              </button>
                            )}
                            <div className="min-w-0">
                              <div
                                className={`flex flex-wrap items-center gap-1.5 ${
                                  item.inShoppingList
                                    ? 'font-semibold text-slate-900 dark:text-stone-100'
                                    : 'font-medium text-slate-600 dark:text-stone-300'
                                }`}
                              >
                                <span>{displayItemTitle}</span>
                                {isRowBlockedByCart && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/45 text-emerald-700 dark:text-emerald-300 border border-dashed border-emerald-400/80 dark:border-emerald-500/45 text-[10px] font-bold">
                                    <ShoppingCart className="w-2.5 h-2.5 shrink-0" />
                                    <span>Nel carrello</span>
                                  </span>
                                )}
                                {(() => {
                                  const unitBadge =
                                    item.nonFood && item.packSize
                                      ? null
                                      : formatCustomUnit(item.unit) ||
                                        (itemIsLiquid && isDefaultMeasureUnit(item.unit) ? 'al L' : null);
                                  return unitBadge ? (
                                    <span className="text-[11px] font-normal text-slate-500 dark:text-stone-400">
                                      ({unitBadge})
                                    </span>
                                  ) : null;
                                })()}
                                {(packWeightText || (item.nonFood && item.packSize)) && (
                                  <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/30 text-[10px] font-semibold">
                                    Conf. {item.nonFood && item.packSize ? item.packSize : packWeightText}
                                  </span>
                                )}
                                {weighedVal !== undefined && (
                                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border border-emerald-300/80 dark:border-emerald-500/40 text-[10px] font-sans tabular-nums font-bold">
                                    Pesato {formatPriceEur(weighedVal)}
                                  </span>
                                )}
                                {(item.nonFood ||
                                  best.placePrices.length > 0 ||
                                  Boolean(
                                    item.buyPlace?.trim() &&
                                      item.buyPlace.trim().toLowerCase() !== 'dove capita'
                                  )) &&
                                  (best.placePrices.length > 0 ? (
                                    [...best.placePrices]
                                      .sort((a, b) =>
                                        a.place.localeCompare(b.place, 'it', { sensitivity: 'base' })
                                      )
                                      .map((pp) => {
                                        const isCheapestPlace =
                                          best.minPrice !== null && pp.price === best.minPrice;
                                        return (
                                          <span
                                            key={pp.place}
                                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${
                                              isCheapestPlace
                                                ? 'bg-emerald-50/90 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-200 border-emerald-200 dark:border-emerald-500/40'
                                                : 'bg-indigo-50/85 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 border-indigo-200/80 dark:border-indigo-500/35'
                                            }`}
                                          >
                                            {pp.place} · {formatPriceEur(pp.price)}
                                            {item.nonFood && item.packSize
                                              ? ''
                                              : isPieceUnit(item.unit)
                                                ? '/pz'
                                                : itemIsLiquid
                                                  ? '/L'
                                                  : isDefaultKgUnit(item.unit)
                                                    ? '/kg'
                                                    : `/${item.unit}`}
                                          </span>
                                        );
                                      })
                                  ) : (
                                    item.buyPlace?.trim() &&
                                    item.buyPlace.trim().toLowerCase() !== 'dove capita' && (
                                      <span className="px-1.5 py-0.5 rounded bg-indigo-50/85 dark:bg-indigo-500/15 text-[10px] font-semibold text-indigo-700 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-500/35">
                                        {item.buyPlace}
                                      </span>
                                    )
                                  ))}
                              </div>
                              {brandGroup && (
                                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                  {brandGroup.members.map(({ product: member, brandLabel }) => {
                                    const memberBest = getBestSupermarkets(member);
                                    const memberInList = member.inShoppingList;
                                    const memberInCart =
                                      !hideCartAndVouchers &&
                                      getCatalogCartStatus(member, activeCartItems).isFullyInCart;
                                    const memberVarCount = member.variants?.length ?? 0;
                                    return (
                                      <div
                                        key={member.id}
                                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                          memberInList
                                            ? 'bg-emerald-50/90 dark:bg-emerald-950/45 border-emerald-300/80 dark:border-emerald-500/45 text-emerald-800 dark:text-emerald-200'
                                            : memberInCart
                                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-dashed border-emerald-400/60 text-emerald-700 dark:text-emerald-300'
                                              : 'bg-white/90 dark:bg-spesa-card border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200'
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          disabled={readOnly || (memberInCart && !memberInList)}
                                          onClick={() => toggleShoppingList(member)}
                                          title={
                                            memberInList
                                              ? `Togli ${member.name} dalla lista`
                                              : `Aggiungi ${member.name} alla lista`
                                          }
                                          className="inline-flex items-center gap-1 disabled:cursor-default"
                                        >
                                          {memberInList ? (
                                            <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                          ) : memberInCart ? (
                                            <ShoppingCart className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                          ) : (
                                            <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                                          )}
                                          <span className="font-semibold">{brandLabel}</span>
                                          {memberBest.minPrice !== null && (
                                            <span className="font-sans tabular-nums text-[10px] opacity-80">
                                              {formatPriceEur(memberBest.minPrice)}
                                            </span>
                                          )}
                                          {memberVarCount >= 2 && (
                                            <span className="text-[10px] text-sky-600 dark:text-sky-300">
                                              · {memberVarCount} var.
                                            </span>
                                          )}
                                        </button>
                                        {!readOnly && (
                                          <button
                                            type="button"
                                            onClick={() => openEditForm(member)}
                                            aria-label={`Modifica ${member.name}`}
                                            title={`Modifica ${member.name}`}
                                            className="p-0.5 text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 rounded"
                                          >
                                            <Pencil className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                              {variantDisplayMode !== 'separate' &&
                                (() => {
                                  const hasVariants = Boolean(item.variants && item.variants.length > 0);
                                  if (!hasVariants) return null;
                                  const activeVarId =
                                    searchVarId ??
                                    activeCatalogVariants[item.id] ??
                                    item.activeVariantId ??
                                    item.variants![0].id;
                                  const selectedTokens = activeVariantSelections[item.id] ?? [];
                                  const isTokenSelected = (tok: string) =>
                                    selectedTokens.some(
                                      (t) => t === tok || findProductOptionEntry(item, t)?.token === tok
                                    );

                                  return (
                                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                                      {item.variants!.map((variant) => {
                                        const isViewed = activeVarId === variant.id;
                                        const rawOptToken = buildOptionSelectionToken(variant.id, null)!;
                                        const optToken =
                                          findProductOptionEntry(item, rawOptToken)?.token ??
                                          rawOptToken;
                                        const isExactInList = isTokenSelected(optToken);
                                        const isExactInCart = isOptionTokenInCart(
                                          item,
                                          optToken,
                                          activeCartItems
                                        );
                                        const isVarLockedByCart = !isExactInList && isExactInCart;
                                        const optQty =
                                          activeVariantQuantities[
                                            buildVariantSelectionKey(item.id, optToken)
                                          ] ?? 1;
                                        const varView = resolveGroceryProductVariantView(
                                          item,
                                          variant.id
                                        );
                                        const varPrices = [
                                          varView.priceIns,
                                          varView.priceMd,
                                          varView.priceConad,
                                          varView.pricePlace,
                                          ...(varView.placePrices ?? []).map((pp) => pp.price),
                                        ].filter(
                                          (p): p is number => typeof p === 'number' && p > 0
                                        );
                                        const varMinPrice =
                                          varPrices.length > 0 ? Math.min(...varPrices) : null;
                                        return (
                                          <div
                                            key={variant.id}
                                            className={`inline-flex items-center rounded-md border text-[10.5px] transition-colors overflow-hidden ${
                                              isExactInList
                                                ? 'border-emerald-400/85 dark:border-emerald-400/60 bg-emerald-50 dark:bg-emerald-950/55 text-emerald-900 dark:text-emerald-100'
                                                : isVarLockedByCart
                                                  ? 'border-dashed border-emerald-400/80 dark:border-emerald-500/45 bg-emerald-50/65 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                                                  : isViewed
                                                    ? 'border-sky-400/85 dark:border-sky-400/60 bg-sky-50 dark:bg-sky-950/45 text-sky-900 dark:text-sky-100'
                                                    : 'border-slate-200 dark:border-spesa-border-strong bg-white/80 dark:bg-spesa-card/70 text-slate-600 dark:text-stone-300'
                                            }`}
                                          >
                                            {!readOnly && (
                                              <button
                                                type="button"
                                                disabled={isVarLockedByCart}
                                                onClick={() => {
                                                  if (isVarLockedByCart) return;
                                                  setActiveCatalogVariants((prev) => ({
                                                    ...prev,
                                                    [item.id]: variant.id,
                                                  }));
                                                  toggleVariantShoppingList(item, optToken, {
                                                    moveToCart: false,
                                                  });
                                                }}
                                                title={
                                                  isVarLockedByCart
                                                    ? `${item.name} · ${variant.label} è già nel carrello`
                                                    : isExactInList
                                                      ? `Togli ${item.name} · ${variant.label} dalla lista`
                                                      : `Aggiungi ${item.name} · ${variant.label} alla lista`
                                                }
                                                className={`px-1.5 py-0.5 inline-flex items-center justify-center transition-colors ${
                                                  isVarLockedByCart
                                                    ? 'text-emerald-700 dark:text-emerald-300 cursor-not-allowed'
                                                    : isExactInList
                                                      ? 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/15'
                                                      : 'text-slate-400 dark:text-stone-500 hover:text-emerald-600 dark:hover:text-emerald-300 hover:bg-emerald-500/10'
                                                }`}
                                              >
                                                {isVarLockedByCart ? (
                                                  <ShoppingCart className="w-3 h-3" />
                                                ) : isExactInList ? (
                                                  <Check className="w-3 h-3" strokeWidth={2.5} />
                                                ) : (
                                                  <Plus className="w-3 h-3" />
                                                )}
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setActiveCatalogVariants((prev) => ({
                                                  ...prev,
                                                  [item.id]: variant.id,
                                                }))
                                              }
                                              title={`Mostra prezzi ${item.name} · ${variant.label}`}
                                              className={`pr-1.5 ${readOnly ? 'pl-1.5' : 'pl-0.5'} py-0.5 inline-flex items-center gap-1 font-semibold hover:underline`}
                                            >
                                              <span>{variant.label}</span>
                                              {varMinPrice !== null && (
                                                <span className="font-sans tabular-nums text-[9.5px] opacity-80">
                                                  {formatPriceEur(varMinPrice)}
                                                </span>
                                              )}
                                              {isExactInList && optQty !== 1 && (
                                                <span className="font-mono text-[9.5px] text-emerald-700 dark:text-emerald-300">
                                                  ×{String(optQty)}
                                                </span>
                                              )}
                                            </button>
                                            {!readOnly && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  openEditForm(item, {
                                                    initialVariantId: variant.id,
                                                  })
                                                }
                                                aria-label={`Modifica ${item.name} ${variant.label}`}
                                                title={`Modifica ${item.name} ${variant.label}`}
                                                className="pr-1 pl-0.5 py-0.5 text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 rounded"
                                              >
                                                <Pencil className="w-2.5 h-2.5" />
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  );
                                })()}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-stone-400">
                          {item.category}
                        </td>
                        {renderPriceCell('ins', item.priceIns)}
                        {renderPriceCell('conad', item.priceConad)}
                        {renderPriceCell('md', item.priceMd)}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {best.minPrice !== null && (best.bestIds.length > 0 || best.bestOverallLabel) ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(bestStoreFilter === 'all' || !best.bestIds.includes(bestStoreFilter)) && (
                                <>
                                  {best.bestIds.map((id) => (
                                    <span
                                      key={id}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${SUPERMARKET_META[id].badgeClass}`}
                                    >
                                      <SupermarketLogo store={id} className="w-3.5 h-3.5 rounded-sm" />
                                      <span>{SUPERMARKET_META[id].label}</span>
                                    </span>
                                  ))}
                                  {best.winningPlaceLabels.map((pLabel) => (
                                    <span
                                      key={pLabel}
                                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border ${getCustomStoreTone(pLabel).badgeClass}`}
                                    >
                                      <CustomStoreLogo
                                        place={pLabel}
                                        className="w-3.5 h-3.5"
                                        ikeaClassName="w-5 h-3.5"
                                        fallback={null}
                                      />
                                      <span>{pLabel}</span>
                                    </span>
                                  ))}
                                </>
                              )}
                              {best.isStrictWin && best.nextBestLabel ? (
                                <span className="text-[11px] font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                                  {best.placeWinsStrictly ? `${formatPriceEur(best.minPrice)} · ` : ''}-
                                  {formatPriceEur(best.savingVsNextEur)} (-{best.savingVsNextPct}%) vs{' '}
                                  {best.nextBestLabel}
                                </span>
                              ) : best.isTieWithAdvantage && best.nextBestLabel ? (
                                <span className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                                  Pari · -{formatPriceEur(best.savingVsNextEur)} vs{' '}
                                  {best.nextBestLabel}
                                </span>
                              ) : best.isAllEqual ? (
                                <span className="text-[11px] text-slate-500 dark:text-stone-400">
                                  Prezzo identico ({formatPriceEur(best.minPrice)})
                                </span>
                              ) : (
                                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-stone-400">
                                  {best.placeWinsStrictly
                                    ? formatPriceEur(best.minPrice)
                                    : 'Solo 1 prezzo'}
                                </span>
                              )}
                            </div>
                          ) : item.nonFood &&
                              item.buyPlace?.trim() &&
                              item.buyPlace.trim().toLowerCase() !== 'dove capita' ? (
                            <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                              {item.buyPlace}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-stone-600">—</span>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            {brandGroup ? (
                              <span className="text-[10.5px] font-medium text-slate-400 dark:text-stone-500">
                                {brandGroup.members.length} marche
                              </span>
                            ) : (
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (sepOrigin) {
                                      openEditForm(sepOrigin.baseProduct, {
                                        ...(sepOrigin.entry.variantId
                                          ? { initialVariantId: sepOrigin.entry.variantId }
                                          : {}),
                                      });
                                      return;
                                    }
                                    const rowActiveVarId =
                                      variantDisplayMode !== 'separate'
                                        ? (searchVarId ??
                                            activeCatalogVariants[item.id] ??
                                            item.activeVariantId ??
                                            item.variants?.[0]?.id)
                                        : undefined;
                                    openEditForm(item, {
                                      ...(rowActiveVarId ? { initialVariantId: rowActiveVarId } : {}),
                                    });
                                  }}
                                  aria-label={`Modifica ${item.name}`}
                                  className="p-1.5 text-slate-500 dark:text-stone-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-spesa-subtle rounded-lg"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    const sepVarId =
                                      sepOrigin?.entry.variantId &&
                                      (sepOrigin.baseProduct.variants?.length ?? 0) >= 2
                                        ? sepOrigin.entry.variantId
                                        : undefined;
                                    setPendingDelete({
                                      product: targetBaseProduct,
                                      ...(sepVarId ? { separateVariantId: sepVarId } : {}),
                                      displayName: item.name,
                                    });
                                  }}
                                  aria-label={`Elimina ${item.name}`}
                                  className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-spesa-subtle rounded-lg"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </td>
                        )}
                      </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {desktopSmartSearch &&
          searchQuery.trim().length >= 2 &&
          !onlyShoppingList &&
          priceFilter === 'all' &&
          (desktopSmartSearch.quickMatches.length > 0 ||
            desktopSmartSearch.suggestions.length > 0 ||
            (!readOnly &&
              !desktopSmartSearch.exactMatch &&
              !desktopSmartSearch.exactQuickMatch)) && (
            <div className="border-t border-slate-200 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-canvas/50 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  <span>
                    Suggerimenti intelligenti dal dizionario
                    {desktopSmartSearch.suggestions.length > 0
                      ? ` (${desktopSmartSearch.suggestions.length})`
                      : ''}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {desktopSmartSearch.quickMatches.map(({ item }) => (
                  <div
                    key={`desktop-q-${item.id}`}
                    className="px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 bg-emerald-50/85 dark:bg-emerald-950/35 border border-dashed border-emerald-400/70 dark:border-emerald-500/45"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <GroceryProductArt
                        name={item.name}
                        category={item.category}
                        className="w-6 h-6"
                        tempDashed
                      />
                      <div className="min-w-0 truncate">
                        <span className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                          {item.name}
                        </span>
                        <span className="text-[11px] text-emerald-700 dark:text-emerald-300 ml-2">
                          {item.category} · già in lista temporanea
                        </span>
                      </div>
                    </div>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => openNewFormWithPrefill(item.name, item.id)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-white/80 hover:bg-white dark:bg-spesa-card dark:hover:bg-spesa-subtle border border-sky-200 dark:border-sky-500/35 whitespace-nowrap shrink-0"
                      >
                        Salva in catalogo
                      </button>
                    )}
                  </div>
                ))}

                {desktopSmartSearch.suggestions.map((sug) => {
                  const isSugInCart = activeCartItems.some(
                    (c) =>
                      c.kind === 'quick' &&
                      (isQuickNameInCart(sug.name, [c]) ||
                        areGroceryNamesEquivalent(c.name, sug.name))
                  );
                  return (
                  <div
                    key={`desktop-sug-${sug.name}`}
                    className={`px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 border ${
                      isSugInCart
                        ? 'bg-emerald-50/60 dark:bg-emerald-950/25 border-dashed border-emerald-400/75 dark:border-emerald-500/45'
                        : 'bg-white dark:bg-spesa-card border-slate-200/80 dark:border-spesa-border'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <GroceryProductArt
                        name={sug.name}
                        category={sug.category}
                        className="w-6 h-6"
                      />
                      <div className="min-w-0 truncate">
                        <span className="text-xs font-semibold text-slate-900 dark:text-stone-100">
                          {sug.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-stone-400 ml-2">
                          {sug.category}
                        </span>
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={isSugInCart}
                          onClick={() => {
                            if (!isSugInCart) addQuickItemByName(sug.name);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border whitespace-nowrap inline-flex items-center gap-1 ${
                            isSugInCart
                              ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100/70 dark:bg-emerald-950/45 border-dashed border-emerald-400/75 dark:border-emerald-500/45 cursor-not-allowed opacity-85'
                              : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border-emerald-200 dark:border-emerald-500/30'
                          }`}
                        >
                          {isSugInCart ? (
                            <>
                              <ShoppingCart className="w-3 h-3 shrink-0" />
                              <span>Nel carrello</span>
                            </>
                          ) : (
                            <span>+ Lista</span>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewFormWithPrefill(sug.name)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-stone-300 bg-slate-100 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-control whitespace-nowrap"
                        >
                          + Catalogo
                        </button>
                      </div>
                    )}
                  </div>
                  );
                })}
              </div>

              {!readOnly &&
                !desktopSmartSearch.exactMatch &&
                !desktopSmartSearch.exactQuickMatch &&
                !desktopSmartSearch.suggestions.some((s) =>
                  areGroceryNamesEquivalent(s.name, formatGroceryProductName(searchQuery))
                ) && (() => {
                  const formattedSearchName = formatGroceryProductName(searchQuery);
                  const isSearchQueryInCart = activeCartItems.some(
                    (c) =>
                      c.kind === 'quick' &&
                      (isQuickNameInCart(formattedSearchName, [c]) ||
                        areGroceryNamesEquivalent(c.name, formattedSearchName))
                  );
                  return (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={isSearchQueryInCart}
                      onClick={() => {
                        if (!isSearchQueryInCart) addQuickItemByName(searchQuery);
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 ${
                        isSearchQueryInCart
                          ? 'text-emerald-800 dark:text-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/25 border-dashed border-emerald-400/75 dark:border-emerald-500/45 cursor-not-allowed opacity-85'
                          : 'text-emerald-800 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 border-emerald-200 dark:border-emerald-500/30'
                      }`}
                    >
                      {isSearchQueryInCart ? (
                        <>
                          <ShoppingCart className="w-3.5 h-3.5" />
                          <span>
                            &quot;{formattedSearchName}&quot; è già nel carrello
                          </span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>
                            Aggiungi &quot;{formattedSearchName}&quot; nella lista temporanea
                          </span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewFormWithPrefill(formattedSearchName)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-stone-300 bg-slate-100 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-control"
                    >
                      + Aggiungi nel catalogo
                    </button>
                  </div>
                  );
                })()}
            </div>
          )}
      </div>
      </section>
      </>
      )}
      </div>

      {/* ==================== BOTTOM SHEET / MODAL: AGGIUNGI O MODIFICA PRODOTTO ==================== */}
      {showForm && !readOnly && (() => {
        const modalEffectiveCategory = categoryManuallyPicked
          ? category.trim() || inferGroceryCategory(name) || 'Casa & Altro'
          : inferGroceryCategory(name) || category.trim() || 'Casa & Altro';
        const modalIsLiquid =
          !nonFood && (isLiquidGroceryProduct(name, modalEffectiveCategory) || isLiquidUnit(unit));
        const modalSupportsLooseSwitch = canCategoryUseLooseSwitch(modalEffectiveCategory);
        const isModalLooseWeighable =
          !nonFood && !modalIsLiquid && modalSupportsLooseSwitch && loose;

        const activeFormVariant =
          formVariants.find((v) => v.id === activeFormVariantId) ?? null;

        type ModalRowDisplayState = {
          measureVal: string;
          pieceVal: string;
          packVal: string;
          compareVal: number | null;
        };

        const modalSuperDisplayMap = {} as Record<SupermarketId, ModalRowDisplayState>;
        for (const sid of SUPERMARKET_ORDER) {
          const m = parseOptionalPrice(measurePrices[sid]);
          const p = parseOptionalPrice(piecePrices[sid]);
          modalSuperDisplayMap[sid] = {
            measureVal: measurePrices[sid],
            pieceVal: piecePrices[sid],
            packVal: packGramsByStore[sid],
            compareVal: nonFood || isPieceUnit(unit) ? (p ?? m) : (m ?? p),
          };
        }

        const modalCustomDisplayList: Array<
          ModalRowDisplayState & { place: string }
        > = sortCustomStoreRows(customStoreRows).map((row) => {
          const m = parseOptionalPrice(row.measurePrice);
          const p = parseOptionalPrice(row.piecePrice);
          return {
            place: row.place,
            measureVal: row.measurePrice,
            pieceVal: row.piecePrice,
            packVal: row.packGrams,
            compareVal: nonFood || isPieceUnit(unit) ? (p ?? m) : (m ?? p),
          };
        });

        const modalStoreSnapshots = SUPERMARKET_ORDER.map((sid) => ({
          key: `super:${sid}`,
          compareVal: modalSuperDisplayMap[sid].compareVal,
        }));

        const modalCustomSnapshots = modalCustomDisplayList.map((row) => ({
          key: `custom:${row.place.toLowerCase()}`,
          compareVal: row.compareVal,
        }));

        const allModalStoreSnapshots = [...modalStoreSnapshots, ...modalCustomSnapshots];

        const validCompareAll = allModalStoreSnapshots.filter(
          (s): s is typeof s & { compareVal: number } =>
            s.compareVal !== null && s.compareVal > 0
        );
        const minModalCompareVal =
          validCompareAll.length >= 1
            ? Math.min(...validCompareAll.map((s) => s.compareVal))
            : null;
        const bestModalRowKeys = new Set(
          minModalCompareVal !== null
            ? validCompareAll
                .filter((s) => s.compareVal === minModalCompareVal)
                .map((s) => s.key)
            : []
        );

        const parsedNormalModalQty = (() => {
          const clean = listQtyInput.trim().replace(',', '.').replace(/[^0-9.]/g, '');
          if (!clean) return 1;
          const num = Number.parseFloat(clean);
          return Number.isFinite(num) && num > 0 ? Math.min(99, Math.round(num * 1000) / 1000) : 1;
        })();
        const parsedLooseModalWeight = parseSmartMeasureToBaseUnit(listLooseWeightInput);

        let submitLabel = 'Salva prodotto';
        let isNoChangesMode = false;

        if (editingId) {
          const {
            catalogPayload: modalCatalogPayload,
            catalogSignature,
            isLooseTarget: modalLooseTarget,
          } = buildFormCatalogState();
          const currentListState = computeFormListState(modalLooseTarget);
          const readyBaseline =
            editBaseline && editBaseline.productId === editingId ? editBaseline : null;
          const hasCatalogChanges = readyBaseline
            ? catalogSignature !== readyBaseline.catalogSignature
            : false;
          const modalOptionProd: GroceryProduct = {
            id: editingId,
            ...modalCatalogPayload,
          };
          const isSepVariantModal = Boolean(
            variantDisplayMode === 'separate' && (modalCatalogPayload.variants?.length ?? 0) > 0
          );
          const {
            finalOptions: finalModalOptions,
            nextFormVarIds: cleanModalVarListIds,
            nextVariantQuantitiesMap: nextModalVarQtyMap,
          } = computeFormOptionListResolution(modalOptionProd, modalLooseTarget, currentListState);
          const activeSepVarIdModal = isSepVariantModal
            ? (activeFormVariantId &&
              (modalCatalogPayload.variants ?? []).some((v) => v.id === activeFormVariantId)
                ? activeFormVariantId
                : modalCatalogPayload.variants?.[0]?.id ?? null)
            : null;
          const hasVariantQtyChanges = readyBaseline
            ? (() => {
                const origMap = readyBaseline.origVariantQuantities ?? {};
                const keysToCompare = new Set([
                  ...Object.keys(origMap),
                  ...Object.keys(nextModalVarQtyMap),
                ]);
                for (const tok of keysToCompare) {
                  if (
                    isSepVariantModal &&
                    activeSepVarIdModal &&
                    parseOptionSelectionToken(tok).variantId !== activeSepVarIdModal
                  ) {
                    continue;
                  }
                  const a = origMap[tok] ?? null;
                  const b = nextModalVarQtyMap[tok] ?? null;
                  if (a !== b) return true;
                }
                return false;
              })()
            : false;
          const hasVariantListChanges = isSepVariantModal
            ? hasVariantQtyChanges
            : readyBaseline
              ? (finalModalOptions.length > 0
                  ? JSON.stringify(cleanModalVarListIds) !==
                    JSON.stringify(readyBaseline.origVariantListIds)
                  : readyBaseline.origVariantListIds.length > 0) || hasVariantQtyChanges
              : false;
          const hasListChanges = readyBaseline
            ? readyBaseline.wasInShoppingList
              ? finalModalOptions.length > 0 && !isSepVariantModal
                ? !currentListState.effectiveInShoppingList ||
                  (currentListState.nextPieceCount ?? null) !== readyBaseline.origPieceCount ||
                  (currentListState.nextWeighedPrice ?? null) !== readyBaseline.origWeighedPrice
                : !currentListState.effectiveInShoppingList ||
                  (currentListState.nextQty ?? null) !== readyBaseline.origQty ||
                  (currentListState.nextPieceCount ?? null) !== readyBaseline.origPieceCount ||
                  (currentListState.nextWeighedPrice ?? null) !== readyBaseline.origWeighedPrice
              : currentListState.effectiveInShoppingList
            : false;

          isNoChangesMode = !hasCatalogChanges && !hasListChanges && !hasVariantListChanges;
          const isOnlyAddToBuyMode =
            !hasCatalogChanges &&
            !hasVariantListChanges &&
            Boolean(readyBaseline && !readyBaseline.wasInShoppingList) &&
            currentListState.effectiveInShoppingList;

          submitLabel = isNoChangesMode
            ? 'Salva modifiche'
            : isOnlyAddToBuyMode
              ? 'Da comprare'
              : 'Salva modifiche';
        }

        const isSubmitDisabled =
          saving || photoLoading || !name.trim() || (Boolean(editingId) && isNoChangesMode);

        const formModalNode = (
        <>
        <div
          aria-hidden="true"
          style={
            formIsClosing
              ? { opacity: 0 }
              : formDragOffsetY > 0
                ? { opacity: Math.max(0.35, 1 - formDragOffsetY / 380) }
                : undefined
          }
          className={`fixed inset-0 z-[85] pointer-events-none bg-slate-900/30 dark:bg-stone-950/45 backdrop-blur-md ${
            !formIsClosing && formDragOffsetY === 0 ? 'animate-sheet-backdrop-in ' : ''
          }${formIsDragging ? '' : 'transition-opacity duration-200 ease-out'}`}
        />
        <div
          ref={formBackdropRef}
          onPointerDown={(e) => {
            formBackdropPressRef.current = e.target === e.currentTarget;
          }}
          onTouchStart={handleFormSwipeStart}
          onTouchMove={(e) => {
            if (e.target === e.currentTarget && e.cancelable) {
              e.preventDefault();
            }
            handleFormSwipeMove(e);
          }}
          onTouchEnd={handleFormSwipeEnd}
          onTouchCancel={handleFormSwipeEnd}
          onClick={(e) => {
            if (formBackdropPressRef.current && e.target === e.currentTarget && !saving) {
              dismissFormWithAnimation();
            }
            formBackdropPressRef.current = false;
          }}
          className="fixed inset-0 z-[86] flex items-end sm:items-center justify-center sm:p-4 safe-sheet-backdrop touch-none select-none"
        >
          <form
            ref={formSheetRef}
            onSubmit={handleSubmit}
            onTouchStartCapture={() => {
              sawPointerDownInFormRef.current = true;
            }}
            onPointerDownCapture={() => {
              sawPointerDownInFormRef.current = true;
            }}
            onClickCapture={(e) => {
              if (!sawPointerDownInFormRef.current && Date.now() - formOpenedAtRef.current < 450) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            onFocusCapture={(e) => {
              if (
                !sawPointerDownInFormRef.current &&
                formFocusTarget === 'none' &&
                Date.now() - formOpenedAtRef.current < 450
              ) {
                const target = e.target as HTMLElement | null;
                if (target && typeof target.blur === 'function') {
                  target.blur();
                }
                return;
              }
              const target = e.target;
              if (
                (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) &&
                target !== newStoreInputRef.current &&
                target !== newFlavorInputRef.current &&
                target !== renameFlavorInputRef.current &&
                !target.disabled &&
                !target.readOnly
              ) {
                lastOtherFormInputRef.current = target;
              }
            }}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) {
                setFormPlayEnterAnim(false);
              }
            }}
            style={
              formIsClosing
                ? { transform: 'translate3d(0, 100%, 0)' }
                : formDragOffsetY > 0
                  ? { transform: `translate3d(0, ${formDragOffsetY}px, 0)` }
                  : !formPlayEnterAnim
                    ? { transform: 'translate3d(0, 0, 0)' }
                    : undefined
            }
            className={`w-full sm:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white/95 dark:bg-spesa-card/95 backdrop-blur-xl border-x border-t border-b-0 sm:border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden ${
              formPlayEnterAnim
                ? 'animate-sheet-slide-up '
                : formIsDragging
                  ? ''
                  : 'transition-transform duration-200 ease-out '
            }${
              formIsClosing ? 'pointer-events-none' : ''
            }`}
          >
            <div
              className="relative touch-none select-none shrink-0"
            >
              <div className="w-10 h-1 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto sm:hidden pointer-events-none mt-2 sm:mt-0" />
              <button
                type="button"
                data-allow-kb-blur="true"
                onClick={dismissFormWithAnimation}
                onTouchStart={(e) => e.stopPropagation()}
                onTouchMove={(e) => e.stopPropagation()}
                onTouchEnd={(e) => e.stopPropagation()}
                className="absolute top-3.5 right-2.5 sm:top-3 sm:right-3 z-10 min-w-[40px] min-h-[40px] sm:min-w-[34px] sm:min-h-[34px] inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] rounded-xl transition-colors"
                aria-label="Chiudi modale prodotto"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>

              <div className="pl-4 pr-[54px] pt-2 pb-2.5 sm:px-5 sm:pt-4 sm:pb-2.5 flex flex-row items-center gap-3.5 sm:flex-col sm:gap-2.5">
                <div
                  onTouchStart={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  className="relative w-14 h-14 sm:w-[76px] sm:h-[76px] shrink-0"
                >
                  <div className="w-full h-full rounded-2xl border border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-[0_2px_10px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_12px_rgba(0,0,0,0.35)] flex items-center justify-center overflow-hidden">
                    {photoDataUrl ? (
                      <button
                        type="button"
                        data-allow-kb-blur="true"
                        onClick={() =>
                          setPhotoPreviewTarget({
                            name: name.trim() || 'Prodotto',
                            category: modalEffectiveCategory,
                            photoDataUrl,
                            subtitle: 'Anteprima foto prodotto',
                          })
                        }
                        aria-label="Ingrandisci foto prodotto"
                        title="Tocca per ingrandire"
                        className="relative w-full h-full block focus:outline-none active:scale-[0.98] transition-transform"
                      >
                        <img
                          src={photoDataUrl}
                          alt=""
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-stone-950/70 text-white flex items-center justify-center shadow-xs">
                          <ZoomIn className="w-3 h-3" />
                        </span>
                      </button>
                    ) : (
                      <GroceryProductArt
                        name={name || 'Prodotto'}
                        category={modalEffectiveCategory}
                        notes={[
                          brand.trim(),
                          renamingFlavorId && renamingFlavorId === activeFormVariant?.id
                            ? renamingFlavorDraft.trim() || activeFormVariant.label
                            : addingFlavorOpen && newFlavorDraft.trim()
                              ? newFlavorDraft.trim()
                              : activeFormVariant?.label,
                          notes,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        className="w-10 h-10 sm:w-[60px] sm:h-[60px]"
                      />
                    )}
                  </div>
                  {photoDataUrl && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -bottom-1 -left-1 sm:-bottom-1.5 sm:-left-1.5 w-7 h-7 sm:w-8 sm:h-8 rounded-xl border border-slate-200/90 dark:border-spesa-border-strong bg-white/95 dark:bg-spesa-card shadow-[0_2px_6px_rgba(15,23,42,0.14)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.45)] ring-2 ring-white dark:ring-spesa-surface flex items-center justify-center"
                    >
                      <GroceryProductArt
                        name={name || 'Prodotto'}
                        category={modalEffectiveCategory}
                        notes={[
                          brand.trim(),
                          renamingFlavorId && renamingFlavorId === activeFormVariant?.id
                            ? renamingFlavorDraft.trim() || activeFormVariant.label
                            : addingFlavorOpen && newFlavorDraft.trim()
                              ? newFlavorDraft.trim()
                              : activeFormVariant?.label,
                          notes,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                        className="w-5 h-5 sm:w-6 sm:h-6"
                      />
                    </span>
                  )}
                </div>

                <div
                  onTouchStart={(e) => e.stopPropagation()}
                  onTouchMove={(e) => e.stopPropagation()}
                  onTouchEnd={(e) => e.stopPropagation()}
                  className="flex-1 min-w-0 sm:w-full sm:max-w-md select-text touch-auto"
                >
                  {(() => {
                    const headerVariant = activeFormVariant ?? formVariants[0] ?? null;
                    const headerVariantLabel =
                      renamingFlavorId && renamingFlavorId === headerVariant?.id
                        ? (renamingFlavorDraft.trim() || headerVariant.label).trim()
                        : (headerVariant?.label ?? '').trim();
                    const baseHeaderTitle = name.trim();
                    const showVariantSuffixInHeader =
                      Boolean(baseHeaderTitle) &&
                      Boolean(headerVariantLabel) &&
                      baseHeaderTitle.toLowerCase() !== headerVariantLabel.toLowerCase() &&
                      !baseHeaderTitle
                        .toLowerCase()
                        .endsWith(` ${headerVariantLabel.toLowerCase()}`);
                    const headerBrandLabel =
                      variantDisplayMode === 'separate' && Boolean(editingId) && !showVariantSuffixInHeader
                        ? brand.trim()
                        : '';
                    const showBrandSuffixInHeader =
                      Boolean(baseHeaderTitle) &&
                      Boolean(headerBrandLabel) &&
                      !baseHeaderTitle.toLowerCase().includes(headerBrandLabel.toLowerCase());
                    const compositeHeaderTitle = showVariantSuffixInHeader
                      ? `${baseHeaderTitle} ${headerVariantLabel}`
                      : showBrandSuffixInHeader
                        ? `${baseHeaderTitle} ${headerBrandLabel}`
                        : baseHeaderTitle;
                    const showCompositeTitleButton =
                      !isEditingModalName && Boolean(baseHeaderTitle);

                    return showCompositeTitleButton ? (
                      <button
                        type="button"
                        onClick={() => {
                          flushSync(() => {
                            setIsEditingModalName(true);
                          });
                          const input = nameInputRef.current;
                          if (input) {
                            try {
                              input.focus({ preventScroll: true });
                            } catch {
                              input.focus();
                            }
                            try {
                              const len = input.value.length;
                              input.setSelectionRange(len, len);
                            } catch {
                              // ignore
                            }
                            scheduleKeyboardScrollIntoView(input);
                          }
                        }}
                        aria-label={`Modifica nome prodotto: ${compositeHeaderTitle}`}
                        title="Tocca per modificare il nome del prodotto"
                        className="w-full min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 font-bold tracking-tight text-slate-900 dark:text-stone-50 rounded-xl bg-transparent hover:bg-slate-100/60 dark:hover:bg-white/[0.04] transition-colors cursor-text flex items-center text-left sm:justify-center sm:text-center text-[17px] sm:text-xl min-w-0 focus:outline-none"
                      >
                        <span className="truncate">{compositeHeaderTitle}</span>
                      </button>
                    ) : (
                      <input
                        ref={nameInputRef}
                        type="text"
                        required
                        maxLength={80}
                        placeholder={editingId ? 'Nome prodotto' : 'Nuovo prodotto'}
                        aria-label="Nome prodotto"
                        value={name}
                        onFocus={() => setIsEditingModalName(true)}
                        onBlur={(e) => {
                          if (lastOtherFormInputRef.current === e.currentTarget) {
                            lastOtherFormInputRef.current = null;
                          }
                          setIsEditingModalName(false);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.currentTarget.blur();
                          }
                        }}
                        onChange={(e) => handleNameChange(e.target.value)}
                        className={`w-full min-h-[40px] sm:min-h-[38px] px-2.5 sm:px-3 py-1 font-bold tracking-tight text-slate-900 dark:text-stone-50 border-0 rounded-xl focus:outline-none focus:ring-0 placeholder:font-semibold placeholder:text-slate-400 dark:placeholder:text-stone-500 transition-colors cursor-text text-left sm:text-center text-[17px] sm:text-xl ${
                          name.trim()
                            ? 'bg-transparent'
                            : 'bg-slate-100/65 dark:bg-white/[0.05]'
                        }`}
                      />
                    );
                  })()}
                </div>
              </div>
            </div>

            <div
              ref={formBodyRef}
              className="flex-1 min-h-0 px-3 pt-1.5 sm:px-4 sm:pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 overflow-y-auto overscroll-contain space-y-2.5 text-xs touch-pan-y"
            >
              {!editingId && (promotingCartId || promotingQuickId) && (
                <div className="rounded-xl border border-sky-200 dark:border-sky-500/35 bg-sky-50/90 dark:bg-sky-950/35 px-3 py-1.5 text-[11px] leading-snug text-sky-900 dark:text-sky-100">
                  {promotingCartId ? (
                    <>
                      <strong>Nel carrello:</strong> premi{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">Salva prodotto</strong> per salvarlo nel catalogo senza duplicarlo in lista.
                    </>
                  ) : (
                    <>
                      <strong>Lista temporanea:</strong> premi{' '}
                      <strong className="text-emerald-700 dark:text-emerald-300">Salva prodotto</strong> per salvarlo nel catalogo permanente.
                    </>
                  )}
                </div>
              )}

              {(() => {
                const modalIsLiquid =
                  !nonFood && (isLiquidGroceryProduct(name, category) || isLiquidUnit(unit));
                const measureUnitCode = modalIsLiquid ? 'L' : 'kg';
                const isCustomLegacyUnit =
                  !nonFood && !isDefaultMeasureUnit(unit) && !isPieceUnit(unit);

                const categorySelectField = (
                  <label
                    title={
                      categoryAutoDetected
                        ? 'Categoria rilevata automaticamente'
                        : 'Categoria prodotto'
                    }
                    className="relative min-h-[44px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 flex items-center gap-2.5 min-w-0 transition-colors cursor-pointer"
                  >
                    <Tag className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                    <div className="relative flex-1 min-w-0 flex items-center">
                      <select
                        aria-label="Categoria prodotto"
                        value={category}
                        onChange={(e) => {
                          const nextCat = e.target.value;
                          setCategory(nextCat);
                          setCategoryManuallyPicked(true);
                          setCategoryAutoDetected(false);
                          if (
                            nextCat === 'Casa & Altro' &&
                            !nonFood &&
                            !(measurePrices.ins.trim() || piecePrices.ins.trim()) &&
                            !(measurePrices.md.trim() || piecePrices.md.trim()) &&
                            !(measurePrices.conad.trim() || piecePrices.conad.trim())
                          ) {
                            setNonFood(true);
                            setVisibleNonFoodSupermarkets([]);
                            setLoose(false);
                            setUnit((prev) =>
                              isDefaultMeasureUnit(prev) ? 'al pezzo' : prev
                            );
                          } else if (!nonFood && !isPieceUnit(unit)) {
                            const nextLiquid = isLiquidGroceryProduct(name, nextCat);
                            const nextSupportsLoose = canCategoryUseLooseSwitch(nextCat);
                            setUnit(nextLiquid ? '1 L' : '1 kg');
                            if (nextLiquid || !nextSupportsLoose) {
                              setLoose(false);
                            } else if (!looseManuallyPicked) {
                              setLoose(
                                isWeighableLooseItem({
                                  name,
                                  category: nextCat,
                                  nonFood: false,
                                })
                              );
                            }
                          }
                        }}
                        className="w-full appearance-none bg-transparent pr-5 py-1 text-base sm:text-xs font-semibold text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none truncate cursor-pointer"
                      >
                        {categoriesPresent.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                      <ChevronDown
                        className="w-4 h-4 text-slate-600 dark:text-stone-200 pointer-events-none absolute right-0 shrink-0"
                        strokeWidth={2.25}
                      />
                    </div>
                  </label>
                );

                const storesMeta: Array<{
                  sid: SupermarketId;
                  label: string;
                  ref: React.RefObject<HTMLInputElement | null>;
                  pillBg: string;
                  textColor: string;
                  colHighlight: string;
                  focusRing: string;
                }> = [
                  {
                    sid: 'ins',
                    label: "IN'S",
                    ref: priceInsInputRef,
                    pillBg:
                      'bg-amber-50/90 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/90 dark:border-amber-500/35',
                    textColor: 'text-amber-700 dark:text-amber-300',
                    colHighlight: 'focus:border-amber-500',
                    focusRing: 'focus:ring-amber-500/50',
                  },
                  {
                    sid: 'conad',
                    label: 'CONAD',
                    ref: priceConadInputRef,
                    pillBg:
                      'bg-orange-50/90 dark:bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-200/90 dark:border-orange-500/35',
                    textColor: 'text-orange-700 dark:text-orange-300',
                    colHighlight: 'focus:border-orange-500',
                    focusRing: 'focus:ring-orange-500/50',
                  },
                  {
                    sid: 'md',
                    label: 'MD',
                    ref: priceMdInputRef,
                    pillBg:
                      'bg-sky-50/90 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200/90 dark:border-sky-500/35',
                    textColor: 'text-sky-700 dark:text-sky-300',
                    colHighlight: 'focus:border-sky-500',
                    focusRing: 'focus:ring-sky-500/50',
                  },
                ];

                return (
                  <>
                    {/^integrale$/i.test(name.trim()) && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                          Specifica:
                        </span>
                        {(
                          [
                            { label: 'Pasta integrale', cat: 'Dispensa' },
                            { label: 'Riso integrale', cat: 'Dispensa' },
                            { label: 'Pane integrale', cat: 'Dispensa' },
                            { label: 'Farina integrale', cat: 'Dispensa' },
                            { label: 'Biscotti integrali', cat: 'Colazione' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              setName(opt.label);
                              setCategory(opt.cat);
                              setCategoryManuallyPicked(true);
                              setCategoryAutoDetected(false);
                            }}
                            className="min-h-[28px] px-2 py-0.5 rounded-lg border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25 active:scale-95 transition-transform"
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Dettagli prodotto (card unificata stile iOS) */}
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoFileChange}
                      className="hidden"
                    />
                    <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                      {/* Row 1: Categoria + Foto */}
                      <div className="grid grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] divide-x divide-slate-200/80 dark:divide-spesa-border">
                        {categorySelectField}
                        {photoDataUrl ? (
                          <div className="min-h-[44px] pl-3 pr-1.5 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] flex items-center justify-between gap-1 min-w-0 transition-colors">
                            <button
                              type="button"
                              data-allow-kb-blur="true"
                              disabled={photoLoading}
                              onClick={() => photoInputRef.current?.click()}
                              aria-label="Cambia foto"
                              className="flex-1 min-w-0 flex items-center gap-2 text-left disabled:opacity-60 active:scale-[0.98] transition-transform"
                            >
                              <Camera className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                              <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {photoLoading ? (
                                  '...'
                                ) : (
                                  <>
                                    <span className="sm:hidden">Cambia</span>
                                    <span className="hidden sm:inline">Cambia foto</span>
                                  </>
                                )}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPhotoDataUrl(undefined);
                                setPhotoError(null);
                              }}
                              aria-label="Rimuovi foto"
                              title="Rimuovi foto"
                              className="w-7 h-7 rounded-lg inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            data-allow-kb-blur="true"
                            disabled={photoLoading}
                            onClick={() => photoInputRef.current?.click()}
                            aria-label="Aggiungi foto"
                            className="min-h-[44px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] flex items-center justify-between gap-2 min-w-0 disabled:opacity-60 active:scale-[0.985] transition-colors"
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <Camera className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                              <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                                {photoLoading ? 'Caricamento...' : 'Foto'}
                              </span>
                            </span>
                            <Plus className="w-3.5 h-3.5 text-slate-400 dark:text-stone-400 shrink-0" />
                          </button>
                        )}
                      </div>

                      {/* Row 2: Note */}
                      <label className="w-full flex items-start gap-2.5 min-h-[44px] px-3 py-2 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 transition-colors cursor-text">
                        <span className="h-7 flex items-center gap-2.5 shrink-0">
                          <FileText className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                          <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                            Note
                          </span>
                          <span
                            className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                            aria-hidden="true"
                          />
                        </span>
                        <textarea
                          ref={notesInputRef}
                          rows={1}
                          maxLength={240}
                          placeholder="Aggiungi una nota..."
                          aria-label="Note"
                          value={notes}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setNotes(nextVal);
                            const el = e.currentTarget;
                            el.style.height = '0px';
                            el.style.height = `${Math.max(28, el.scrollHeight)}px`;
                          }}
                          className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium leading-[22px] sm:leading-[20px] py-[3px] sm:py-[4px] text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 resize-none overflow-hidden focus:outline-none"
                        />
                      </label>

                      {nonFood && (
                        <label className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 transition-colors cursor-text">
                          <span className="flex items-center gap-2.5 shrink-0">
                            <Layers className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                              Confezione
                            </span>
                            <span
                              className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                              aria-hidden="true"
                            />
                          </span>
                          <input
                            type="text"
                            maxLength={32}
                            placeholder="Es. 1 L, 750 ml, 20 lavaggi..."
                            aria-label="Capacità o formato confezione"
                            value={packSize}
                            onChange={(e) => setPackSize(e.target.value)}
                            className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                          />
                          {packSize.trim() && (
                            <button
                              type="button"
                              onClick={() => setPackSize('')}
                              aria-label="Cancella confezione"
                              className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-slate-400 dark:text-stone-500 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </label>
                      )}

                      {!showMarcheCard && !(variantDisplayMode === 'separate' && Boolean(editingId)) && (
                        <label className="w-full flex items-center gap-2.5 min-h-[44px] px-3 py-1.5 focus-within:bg-white/85 dark:focus-within:bg-spesa-card/50 transition-colors cursor-text">
                          <span className="flex items-center gap-2.5 shrink-0">
                            <Tag className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 shrink-0">
                              Marca
                            </span>
                            <span
                              className="h-4 w-px bg-slate-200 dark:bg-spesa-border shrink-0"
                              aria-hidden="true"
                            />
                          </span>
                          <input
                            type="text"
                            maxLength={40}
                            placeholder="Es. Coccolino, Barilla..."
                            aria-label="Marca del prodotto"
                            value={brand}
                            onChange={(e) => setBrand(e.target.value)}
                            className="flex-1 min-w-0 bg-transparent text-base sm:text-xs font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-400/90 dark:placeholder:text-stone-500 focus:outline-none"
                          />
                          {brand.trim() && (
                            <button
                              type="button"
                              onClick={() => setBrand('')}
                              aria-label="Cancella marca"
                              className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-slate-400 dark:text-stone-500 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-100 dark:hover:bg-white/[0.06] shrink-0 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </label>
                      )}

                      {!nonFood && !modalIsLiquid && modalSupportsLooseSwitch && (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={isModalLooseWeighable}
                          onClick={() => {
                            triggerHaptic('selection');
                            const nextLoose = !loose;
                            setLoose(nextLoose);
                            setLooseManuallyPicked(true);
                            if (nextLoose) {
                              setUnit('1 kg');
                            }
                          }}
                          className="w-full flex items-center justify-between gap-2.5 min-h-[44px] px-3 py-1.5 hover:bg-white/60 dark:hover:bg-white/[0.03] text-left transition-colors active:scale-[0.995]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Scale className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                            <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                              Prodotto da pesare
                            </span>
                          </div>
                          <span
                            aria-hidden="true"
                            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
                              isModalLooseWeighable
                                ? 'bg-emerald-600 dark:bg-emerald-400 border-emerald-600 dark:border-emerald-300 shadow-[0_1px_2px_rgba(16,185,129,0.1)]'
                                : 'bg-neutral-300/90 dark:bg-neutral-700/90 border-neutral-300 dark:border-neutral-600 shadow-xs'
                            }`}
                          >
                            <span
                              className={`h-4 w-4 rounded-full shadow-xs transition-transform ${
                                isModalLooseWeighable
                                  ? 'translate-x-5 bg-white dark:bg-spesa-canvas'
                                  : 'translate-x-0.5 bg-white dark:bg-neutral-200'
                              }`}
                            />
                          </span>
                        </button>
                      )}

                      {/* Quantità */}
                      <div className="w-full flex items-center justify-between gap-2.5 min-h-[44px] px-3 py-1.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <ShoppingBasket className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                          <span className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                            Quantità
                          </span>
                        </div>

                        {isModalLooseWeighable ? (
                          (() => {
                            const hasPieceVal = Boolean(listLoosePiecesInput.trim());
                            const hasPriceVal = Boolean(listLoosePriceInput.trim());
                            const hasAnyVal =
                              parsedLooseModalWeight !== null || hasPieceVal || hasPriceVal;
                            const parsedPiecesVal = hasPieceVal
                              ? Number.parseInt(listLoosePiecesInput.trim(), 10)
                              : null;
                            const canStepDown =
                              looseStepperDraft !== null
                                ? Boolean(looseStepperDraft.trim())
                                : hasAnyVal;
                            const displayValue =
                              looseStepperDraft !== null
                                ? looseStepperDraft
                                : listLooseWeightInput.trim()
                                  ? listLooseWeightInput
                                  : hasPieceVal
                                    ? `${listLoosePiecesInput.trim()} pz`
                                    : hasPriceVal
                                      ? `${listLoosePriceInput.trim()} €`
                                      : '';
                            return (
                              <div className="inline-flex items-center rounded-xl border border-slate-200/95 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xs p-0.5 shrink-0">
                                <button
                                  type="button"
                                  disabled={!canStepDown}
                                  onClick={() => {
                                    triggerHaptic('selection');
                                    if (parsedLooseModalWeight !== null) {
                                      if (parsedLooseModalWeight <= 0.255) {
                                        setListLooseWeightInput('');
                                        setListLoosePiecesInput('');
                                        setListLoosePriceInput('');
                                        setLooseStepperDraft(null);
                                        return;
                                      }
                                      const nextKg =
                                        parsedLooseModalWeight > 1.005
                                          ? Math.max(
                                              1,
                                              Math.round((parsedLooseModalWeight - 0.5) * 100) / 100
                                            )
                                          : parsedLooseModalWeight > 0.505
                                            ? 0.5
                                            : 0.25;
                                      setListLooseWeightInput(
                                        formatWeightInputFromKg(nextKg, modalIsLiquid)
                                      );
                                      setListLoosePiecesInput('');
                                      setListLoosePriceInput('');
                                      setLooseStepperDraft(null);
                                      return;
                                    }
                                    if (parsedPiecesVal !== null && parsedPiecesVal > 1) {
                                      setListLoosePiecesInput(String(parsedPiecesVal - 1));
                                      setListLooseWeightInput('');
                                      setListLoosePriceInput('');
                                      setLooseStepperDraft(null);
                                      return;
                                    }
                                    setListLooseWeightInput('');
                                    setListLoosePiecesInput('');
                                    setListLoosePriceInput('');
                                    setLooseStepperDraft(null);
                                  }}
                                  aria-label="Diminuisci quantità"
                                  className="w-8 h-8 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white disabled:opacity-30 active:scale-95 transition-all"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <input
                                  type="text"
                                  inputMode="decimal"
                                  placeholder="Nessuna"
                                  aria-label="Quantità in kg o grammi"
                                  value={displayValue}
                                  onFocus={(e) => {
                                    const startVal = listLooseWeightInput.trim()
                                      ? listLooseWeightInput.trim()
                                      : listLoosePiecesInput.trim()
                                        ? `${listLoosePiecesInput.trim()} pz`
                                        : listLoosePriceInput.trim()
                                          ? `${listLoosePriceInput.trim()} €`
                                          : '';
                                    setLooseStepperDraft(startVal);
                                    const targetInput = e.currentTarget;
                                    window.requestAnimationFrame(() => {
                                      const body = formBodyRef.current;
                                      const prevScrollTop = body ? body.scrollTop : 0;
                                      if (startVal) {
                                        targetInput.select();
                                      }
                                      if (body && Math.abs(body.scrollTop - prevScrollTop) > 0) {
                                        body.scrollTop = prevScrollTop;
                                      }
                                    });
                                  }}
                                  onChange={(e) => {
                                    const nextVal = e.target.value;
                                    setLooseStepperDraft(nextVal);
                                    const trimmed = nextVal.trim();
                                    if (!trimmed || trimmed === '0') {
                                      setListLooseWeightInput('');
                                      setListLoosePiecesInput('');
                                      setListLoosePriceInput('');
                                      return;
                                    }
                                    const pieceMatch = trimmed.match(
                                      /^([1-9][0-9]*)\s*(?:pz|pezz[oi])$/i
                                    );
                                    if (pieceMatch) {
                                      const n = Math.min(99, Number.parseInt(pieceMatch[1], 10));
                                      if (Number.isFinite(n) && n >= 1) {
                                        setListLoosePiecesInput(String(n));
                                        setListLooseWeightInput('');
                                        setListLoosePriceInput('');
                                        return;
                                      }
                                    }
                                    const euroMatch = trimmed.match(
                                      /^([0-9]+(?:[.,][0-9]+)?)\s*€$/
                                    );
                                    if (euroMatch) {
                                      const eur = Number.parseFloat(euroMatch[1].replace(',', '.'));
                                      if (Number.isFinite(eur) && eur > 0) {
                                        setListLoosePriceInput(
                                          Math.min(999.99, Math.round(eur * 100) / 100).toFixed(2)
                                        );
                                        setListLooseWeightInput('');
                                        setListLoosePiecesInput('');
                                        return;
                                      }
                                    }
                                    const parsed = parseSmartMeasureToBaseUnit(nextVal);
                                    if (parsed !== null && parsed > 0) {
                                      setListLooseWeightInput(
                                        formatWeightInputFromKg(parsed, modalIsLiquid)
                                      );
                                      setListLoosePiecesInput('');
                                      setListLoosePriceInput('');
                                    }
                                  }}
                                  onBlur={() => {
                                    const raw = (looseStepperDraft ?? '').trim();
                                    setLooseStepperDraft(null);
                                    if (!raw || raw === '0') {
                                      setListLooseWeightInput('');
                                      setListLoosePiecesInput('');
                                      setListLoosePriceInput('');
                                      return;
                                    }
                                    const pieceMatch = raw.match(
                                      /^([1-9][0-9]*)\s*(?:pz|pezz[oi])$/i
                                    );
                                    if (pieceMatch) {
                                      const n = Math.min(99, Number.parseInt(pieceMatch[1], 10));
                                      if (Number.isFinite(n) && n >= 1) {
                                        setListLoosePiecesInput(String(n));
                                        setListLooseWeightInput('');
                                        setListLoosePriceInput('');
                                        return;
                                      }
                                    }
                                    const euroMatch = raw.match(/^([0-9]+(?:[.,][0-9]+)?)\s*€$/);
                                    if (euroMatch) {
                                      const eur = Number.parseFloat(euroMatch[1].replace(',', '.'));
                                      if (Number.isFinite(eur) && eur > 0) {
                                        setListLoosePriceInput(
                                          Math.min(999.99, Math.round(eur * 100) / 100).toFixed(2)
                                        );
                                        setListLooseWeightInput('');
                                        setListLoosePiecesInput('');
                                        return;
                                      }
                                    }
                                    const parsed = parseSmartMeasureToBaseUnit(raw);
                                    if (parsed !== null && parsed > 0) {
                                      setListLooseWeightInput(
                                        formatWeightInputFromKg(parsed, modalIsLiquid)
                                      );
                                      setListLoosePiecesInput('');
                                      setListLoosePriceInput('');
                                    }
                                  }}
                                  className="w-[82px] h-8 sm:h-7 px-1 text-center text-base sm:text-xs font-mono tabular-nums font-bold bg-transparent text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-stone-500 placeholder:text-xs placeholder:font-sans placeholder:font-medium focus:outline-none"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('selection');
                                    if (parsedPiecesVal !== null && parsedPiecesVal >= 1) {
                                      setListLoosePiecesInput(
                                        String(Math.min(99, parsedPiecesVal + 1))
                                      );
                                      setListLooseWeightInput('');
                                      setListLoosePriceInput('');
                                      setLooseStepperDraft(null);
                                      return;
                                    }
                                    const curKg = parsedLooseModalWeight ?? 0;
                                    const nextKg =
                                      curKg <= 0
                                        ? 0.5
                                        : curKg < 0.495
                                          ? 0.5
                                          : curKg < 0.995
                                            ? 1
                                            : Math.min(20, Math.round((curKg + 0.5) * 100) / 100);
                                    setListLooseWeightInput(
                                      formatWeightInputFromKg(nextKg, modalIsLiquid)
                                    );
                                    setListLoosePiecesInput('');
                                    setListLoosePriceInput('');
                                    setLooseStepperDraft(null);
                                  }}
                                  aria-label="Aumenta quantità"
                                  className="w-8 h-8 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white active:scale-95 transition-all"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })()
                        ) : (
                          <div className="inline-flex items-center rounded-xl border border-slate-200/95 dark:border-spesa-border-strong bg-white dark:bg-spesa-card shadow-2xs p-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={parsedNormalModalQty <= 1}
                              onClick={() => {
                                triggerHaptic('selection');
                                setListQtyInput(String(Math.max(1, parsedNormalModalQty - 1)));
                              }}
                              aria-label="Diminuisci quantità"
                              className="w-8 h-8 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white disabled:opacity-30 active:scale-95 transition-all"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label="Quantità pezzi"
                              value={listQtyInput}
                              onChange={(e) => setListQtyInput(e.target.value)}
                              onBlur={() => {
                                setListQtyInput(String(parsedNormalModalQty));
                              }}
                              className="w-11 h-8 sm:h-7 text-center text-base sm:text-xs font-mono tabular-nums font-bold bg-transparent text-slate-900 dark:text-white focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                setListQtyInput(String(Math.min(99, parsedNormalModalQty + 1)));
                              }}
                              aria-label="Aumenta quantità"
                              className="w-8 h-8 sm:w-7 sm:h-7 inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-white/[0.08] hover:text-slate-950 dark:hover:text-white active:scale-95 transition-all"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {photoError && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium px-1">
                        {photoError}
                      </p>
                    )}

                    {showMarcheCard &&
                      (() => {
                        const currentProduct = editingId
                          ? products.find((p) => p.id === editingId) ?? null
                          : null;
                        const activeMember = editingBrandGroup?.members.find(
                          (m) => m.product.id === editingId
                        );
                        const activeBrandLabel =
                          sanitizeGroceryGroupOrBrand(brand) || activeMember?.brandLabel || '';
                        const familyTitle =
                          editingBrandGroup?.familyName ||
                          formatGroceryProductName(name) ||
                          currentProduct?.name ||
                          '';
                        const marcheMembers = editingBrandGroup
                          ? editingBrandGroup.members
                          : currentProduct && activeBrandLabel
                            ? [{ product: currentProduct, brandLabel: activeBrandLabel }]
                            : [];
                        const brandInListCount = marcheMembers.filter(
                          (m) => m.product.inShoppingList
                        ).length;
                        const isBrandInputOpen = addingBrandOpen || renamingBrandOpen;
                        const cleanBrandRenameDraft =
                          sanitizeGroceryGroupOrBrand(renamingBrandDraft) ?? '';
                        const brandRenameHasCollision =
                          Boolean(renamingBrandOpen && cleanBrandRenameDraft) &&
                          marcheMembers.some(
                            (m) =>
                              m.product.id !== editingId &&
                              m.brandLabel.toLowerCase() === cleanBrandRenameDraft.toLowerCase()
                          );
                        const cleanNewBrandDraft =
                          sanitizeGroceryGroupOrBrand(newBrandDraft) ?? '';
                        const newBrandHasCollision =
                          Boolean(cleanNewBrandDraft) &&
                          marcheMembers.some(
                            (m) =>
                              (m.product.id === editingId
                                ? activeBrandLabel
                                : m.brandLabel
                              ).toLowerCase() === cleanNewBrandDraft.toLowerCase()
                          );
                        const hasMarcheBody =
                          marcheMembers.length > 0 ||
                          Boolean(pendingBrandSwitch) ||
                          Boolean(brandAddNotice);

                        const getCurrentBrandDirtyState = () => {
                          const readyBaseline =
                            editBaseline && editBaseline.productId === editingId
                              ? editBaseline
                              : null;
                          const { catalogSignature: currentCatSig, isLooseTarget: curLoose } =
                            buildFormCatalogState();
                          const curListState = computeFormListState(curLoose);
                          const hasDirtyCatalog = readyBaseline
                            ? currentCatSig !== readyBaseline.catalogSignature
                            : false;
                          const hasDirtyList = readyBaseline
                            ? readyBaseline.wasInShoppingList
                              ? !curListState.effectiveInShoppingList ||
                                (curListState.nextQty ?? null) !== readyBaseline.origQty ||
                                (curListState.nextPieceCount ?? null) !==
                                  readyBaseline.origPieceCount ||
                                (curListState.nextWeighedPrice ?? null) !==
                                  readyBaseline.origWeighedPrice
                              : curListState.effectiveInShoppingList
                            : false;
                          return hasDirtyCatalog || hasDirtyList;
                        };

                        const openNewBrandInput = () => {
                          triggerHaptic('selection');
                          setBrandAddNotice(null);
                          setPendingBrandSwitch(null);
                          flushSync(() => {
                            setRenamingBrandOpen(false);
                            setRenamingBrandDraft('');
                            setAddingBrandOpen(true);
                          });
                          const input = newBrandInputRef.current;
                          if (input) {
                            try {
                              input.focus({ preventScroll: true });
                            } catch {
                              input.focus();
                            }
                            scheduleKeyboardScrollIntoView(input, { force: true });
                          }
                        };

                        const startRenamingActiveBrand = () => {
                          triggerHaptic('selection');
                          setBrandAddNotice(null);
                          setPendingBrandSwitch(null);
                          flushSync(() => {
                            setAddingBrandOpen(false);
                            setNewBrandDraft('');
                            setRenamingBrandDraft(activeBrandLabel);
                            setRenamingBrandOpen(true);
                          });
                          const input = renameBrandInputRef.current;
                          if (input) {
                            try {
                              input.focus({ preventScroll: true });
                              input.select();
                            } catch {
                              input.focus();
                            }
                            scheduleKeyboardScrollIntoView(input, { force: true });
                          }
                        };

                        const commitRenameBrand = () => {
                          if (!cleanBrandRenameDraft || brandRenameHasCollision) return;
                          triggerHaptic('selection');
                          blurActiveFormInput();
                          setBrand(cleanBrandRenameDraft);
                          setRenamingBrandOpen(false);
                          setRenamingBrandDraft('');
                        };

                        const commitAddNewBrand = async () => {
                          if (
                            readOnly ||
                            creatingBrandSaving ||
                            !cleanNewBrandDraft ||
                            newBrandHasCollision
                          ) {
                            return;
                          }
                          triggerHaptic('selection');
                          blurActiveFormInput();
                          setBrandAddNotice(null);
                          // If the current product doesn't have a brand yet, assign it in-place first
                          // instead of spawning an extra unbranded duplicate product.
                          if (!editingBrandGroup && !activeBrandLabel) {
                            setBrand(cleanNewBrandDraft);
                            setAddingBrandOpen(false);
                            setNewBrandDraft('');
                            return;
                          }
                          if (!familyTitle) return;
                          const hasDirtyCurrent = getCurrentBrandDirtyState();
                          setCreatingBrandSaving(true);
                          try {
                            const newBrandPayload: Omit<GroceryProduct, 'id'> = {
                              name: familyTitle,
                              category,
                              unit: unit || (nonFood ? 'al pezzo' : '1 kg'),
                              priceIns: null,
                              priceMd: null,
                              priceConad: null,
                              inShoppingList: false,
                              ...(nonFood ? { nonFood: true } : {}),
                              ...(nonFood && packSize.trim()
                                ? { packSize: sanitizePackSize(packSize) }
                                : {}),
                              ...(groupName.trim()
                                ? { groupName: sanitizeGroceryGroupOrBrand(groupName) }
                                : {}),
                              brand: cleanNewBrandDraft,
                            };
                            const newId = await onAddProduct(newBrandPayload);
                            setAddingBrandOpen(false);
                            setNewBrandDraft('');
                            if (typeof newId === 'string' && newId) {
                              if (hasDirtyCurrent) {
                                setBrandAddNotice(
                                  `Marca "${cleanNewBrandDraft}" aggiunta. Salva le modifiche su "${activeBrandLabel || name}" prima di cambiare scheda.`
                                );
                              } else {
                                openEditForm(
                                  { id: newId, ...newBrandPayload },
                                  {
                                    skipEnterAnim: true,
                                    onAfterClose: formReturnActionRef.current ?? undefined,
                                  }
                                );
                              }
                            }
                          } finally {
                            setCreatingBrandSaving(false);
                          }
                        };

                        const handleSwitchBrandTab = (target: GroceryProduct) => {
                          if (!editingId || target.id === editingId) return;
                          triggerHaptic('selection');
                          setBrandAddNotice(null);
                          setAddingBrandOpen(false);
                          setNewBrandDraft('');
                          setRenamingBrandOpen(false);
                          setRenamingBrandDraft('');
                          if (getCurrentBrandDirtyState() && !readOnly) {
                            setPendingBrandSwitch(target);
                            return;
                          }
                          openEditForm(target, {
                            skipEnterAnim: true,
                            onAfterClose: formReturnActionRef.current ?? undefined,
                          });
                        };

                        return (
                          <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                            <div
                              className={`flex items-center justify-between gap-2 px-3 py-2 bg-white/80 dark:bg-spesa-card/75 ${
                                hasMarcheBody || isBrandInputOpen
                                  ? 'border-b border-slate-200/80 dark:border-spesa-border'
                                  : ''
                              }`}
                            >
                              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-stone-100 min-w-0">
                                <Tag className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                <span>Marche</span>
                                {marcheMembers.length > 0 && (
                                  <span className="font-medium text-slate-400 dark:text-stone-500 tabular-nums truncate">
                                    · {marcheMembers.length}
                                    {brandInListCount > 0 && (
                                      <span className="text-emerald-600 dark:text-emerald-400">
                                        {' '}
                                        · {brandInListCount} in lista
                                      </span>
                                    )}
                                  </span>
                                )}
                              </span>
                              {!readOnly &&
                                (!isBrandInputOpen ? (
                                  <div className="flex items-center gap-1 -mr-1 shrink-0">
                                    {activeBrandLabel && (
                                      <button
                                        type="button"
                                        onClick={startRenamingActiveBrand}
                                        aria-label={`Rinomina marca ${activeBrandLabel}`}
                                        title={`Rinomina marca ${activeBrandLabel}`}
                                        className="h-6 w-6 sm:w-auto sm:px-1.5 inline-flex items-center justify-center gap-1 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] shrink-0 active:scale-95 transition-all"
                                      >
                                        <Pencil className="w-3 h-3 shrink-0" />
                                        <span className="hidden sm:inline">Rinomina</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={openNewBrandInput}
                                      className="h-6 px-1.5 inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] shrink-0 active:scale-95 transition-all"
                                    >
                                      <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                      <span>Nuovo</span>
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    data-allow-kb-blur="true"
                                    data-no-kb-scroll="true"
                                    onClick={() => {
                                      blurActiveFormInput();
                                      setAddingBrandOpen(false);
                                      setNewBrandDraft('');
                                      setRenamingBrandOpen(false);
                                      setRenamingBrandDraft('');
                                    }}
                                    aria-label={
                                      renamingBrandOpen
                                        ? 'Chiudi rinomina marca'
                                        : 'Chiudi aggiunta marca'
                                    }
                                    className="w-6 h-6 -mr-0.5 rounded-lg text-slate-400 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] inline-flex items-center justify-center shrink-0 transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                            {hasMarcheBody && (
                              <div className="p-2 space-y-1.5">
                                {marcheMembers.length > 0 && (
                                  <div
                                    role="tablist"
                                    aria-label={`Marche disponibili per ${familyTitle}`}
                                    className={`grid ${
                                      marcheMembers.length === 1
                                        ? 'grid-cols-1'
                                        : marcheMembers.length === 2
                                          ? 'grid-cols-2'
                                          : 'grid-cols-3'
                                    } gap-1 rounded-xl bg-slate-200/65 dark:bg-black/25 p-1`}
                                  >
                                    {marcheMembers.map(({ product: member, brandLabel }) => {
                                      const isSelected = member.id === editingId;
                                      const displayTabLabel = isSelected
                                        ? activeBrandLabel || brandLabel
                                        : brandLabel;
                                      const memberArtNotes =
                                        [
                                          displayTabLabel,
                                          isSelected ? brand : member.brand,
                                          member.notes,
                                        ]
                                          .filter(Boolean)
                                          .join(' ') || undefined;
                                      return (
                                        <button
                                          key={member.id}
                                          type="button"
                                          role="tab"
                                          aria-selected={isSelected}
                                          data-no-kb-scroll="true"
                                          onMouseDown={(e) => e.preventDefault()}
                                          onClick={() => handleSwitchBrandTab(member)}
                                          className={`min-h-[38px] sm:min-h-[34px] w-full min-w-0 rounded-[10px] inline-flex items-center justify-center gap-1.5 px-2 py-1 text-[11.5px] sm:text-xs whitespace-nowrap transition-all ${
                                            isSelected
                                              ? 'bg-white dark:bg-spesa-card text-slate-950 dark:text-white font-semibold shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.45)]'
                                              : 'bg-transparent text-slate-600 dark:text-stone-400 font-medium hover:bg-white/55 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-stone-100'
                                          }`}
                                        >
                                          {member.inShoppingList && (
                                            <>
                                              <span
                                                aria-hidden="true"
                                                className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0"
                                              />
                                              <span className="sr-only">in lista</span>
                                            </>
                                          )}
                                          <GroceryProductArt
                                            name={member.name}
                                            category={member.category}
                                            notes={memberArtNotes}
                                            className="w-4 h-4 shrink-0"
                                          />
                                          <span className="truncate">{displayTabLabel}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                                {pendingBrandSwitch &&
                                  marcheMembers.some(
                                    (m) => m.product.id === pendingBrandSwitch.id
                                  ) && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/90 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/35 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-100">
                                      <span className="min-w-0 truncate">
                                        Modifiche non salvate su{' '}
                                        <strong>{activeBrandLabel || name}</strong>.
                                      </span>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const target = pendingBrandSwitch;
                                            setPendingBrandSwitch(null);
                                            openEditForm(target, {
                                              skipEnterAnim: true,
                                              onAfterClose: formReturnActionRef.current ?? undefined,
                                            });
                                          }}
                                          className="px-2 py-1 rounded-lg font-semibold text-amber-900 dark:text-amber-100 hover:bg-amber-200/60 dark:hover:bg-amber-500/20 transition-colors"
                                        >
                                          Scarta
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            pendingSwitchAfterSaveRef.current = pendingBrandSwitch;
                                            setPendingBrandSwitch(null);
                                            formSheetRef.current?.requestSubmit();
                                          }}
                                          className="px-2 py-1 rounded-lg font-semibold bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                                        >
                                          Salva e passa
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                {brandAddNotice && (
                                  <p className="px-1 text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                                    {brandAddNotice}
                                  </p>
                                )}
                              </div>
                            )}

                            {renamingBrandOpen && (
                              <div className="flex items-center gap-1.5 p-2 bg-white/90 dark:bg-spesa-card/80 border-t border-slate-200/80 dark:border-spesa-border">
                                <input
                                  ref={renameBrandInputRef}
                                  type="text"
                                  maxLength={40}
                                  placeholder="Nuovo nome marca..."
                                  aria-label="Rinomina marca"
                                  value={renamingBrandDraft}
                                  onChange={(e) => setRenamingBrandDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      commitRenameBrand();
                                    } else if (e.key === 'Escape') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      blurActiveFormInput();
                                      setRenamingBrandOpen(false);
                                      setRenamingBrandDraft('');
                                    }
                                  }}
                                  className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/80 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 transition-colors"
                                />
                                <button
                                  type="button"
                                  data-allow-kb-blur="true"
                                  data-no-kb-scroll="true"
                                  disabled={!cleanBrandRenameDraft || brandRenameHasCollision}
                                  onClick={commitRenameBrand}
                                  className="min-h-[38px] sm:min-h-[34px] px-3.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 disabled:opacity-40 text-white text-xs font-semibold shrink-0 transition-colors"
                                >
                                  Rinomina
                                </button>
                              </div>
                            )}

                            {addingBrandOpen && (
                              <div className="flex items-center gap-1.5 p-2 bg-white/90 dark:bg-spesa-card/80 border-t border-slate-200/80 dark:border-spesa-border">
                                <input
                                  ref={newBrandInputRef}
                                  type="text"
                                  maxLength={40}
                                  placeholder="Es. Coccolino, Lenor, Spuma di Sciampagna..."
                                  aria-label="Nuova marca"
                                  value={newBrandDraft}
                                  onChange={(e) => setNewBrandDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      void commitAddNewBrand();
                                    } else if (e.key === 'Escape') {
                                      e.preventDefault();
                                      e.stopPropagation();
                                      blurActiveFormInput();
                                      setAddingBrandOpen(false);
                                      setNewBrandDraft('');
                                    }
                                  }}
                                  className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/80 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 transition-colors"
                                />
                                <button
                                  type="button"
                                  data-allow-kb-blur="true"
                                  data-no-kb-scroll="true"
                                  disabled={
                                    creatingBrandSaving ||
                                    !cleanNewBrandDraft ||
                                    newBrandHasCollision
                                  }
                                  onClick={() => void commitAddNewBrand()}
                                  className="min-h-[38px] sm:min-h-[34px] px-3.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 disabled:opacity-40 text-white text-xs font-semibold shrink-0 transition-colors"
                                >
                                  Aggiungi
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}

                    {variantDisplayMode !== 'separate' &&
                      isVariantPilotProduct({ name, variants: formVariants }) &&
                      (!nonFood || formVariants.length > 0) &&
                      (() => {
                        const openNewFlavorInput = () => {
                          triggerHaptic('selection');
                          flushSync(() => {
                            setRenamingFlavorId(null);
                            setRenamingFlavorDraft('');
                            setAddingFlavorOpen(true);
                          });
                          const input = newFlavorInputRef.current;
                          if (input) {
                            try {
                              input.focus({ preventScroll: true });
                            } catch {
                              input.focus();
                            }
                            scheduleKeyboardScrollIntoView(input, { force: true });
                          }
                        };
                        const hasUpperVariants = formVariants.length > 0;
                        const isFlavorInputOpen = addingFlavorOpen || renamingFlavorId !== null;
                        const cleanRenameDraft = renamingFlavorDraft.replace(/\s+/g, ' ').trim();
                        const renameHasCollision =
                          Boolean(renamingFlavorId && cleanRenameDraft) &&
                          formVariants.some(
                            (v) =>
                              v.id !== renamingFlavorId &&
                              v.label.toLowerCase() === cleanRenameDraft.toLowerCase()
                          );
                        const selectedFormVariant = activeFormVariant ?? formVariants[0] ?? null;

                        const selectedVariantCountInList = formVariants.filter(
                          (v) =>
                            formVariantListIds.includes(v.id) ||
                            formVariantListIds.some(
                              (tok) => parseOptionSelectionToken(tok).variantId === v.id
                            )
                        ).length;

                        return (
                          <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                              <div
                                className={`flex items-center justify-between gap-2 px-3 py-2 bg-white/80 dark:bg-spesa-card/75 ${
                                  hasUpperVariants || isFlavorInputOpen
                                    ? 'border-b border-slate-200/80 dark:border-spesa-border'
                                    : ''
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-stone-100 min-w-0">
                                  <Layers className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                                  <span>Varianti</span>
                                  {formVariants.length > 0 && (
                                    <span className="font-medium text-slate-400 dark:text-stone-500 tabular-nums truncate">
                                      · {formVariants.length}
                                      {selectedVariantCountInList > 0 && (
                                        <span className="text-emerald-600 dark:text-emerald-400">
                                          {' '}
                                          · {selectedVariantCountInList} in lista
                                        </span>
                                      )}
                                    </span>
                                  )}
                                </span>
                                {!isFlavorInputOpen ? (
                                  <div className="flex items-center gap-1 -mr-1 shrink-0">
                                    {selectedFormVariant && (
                                      <button
                                        type="button"
                                        onClick={() => startRenamingFormVariant(selectedFormVariant)}
                                        aria-label={`Rinomina variante ${selectedFormVariant.label}`}
                                        title={`Rinomina variante ${selectedFormVariant.label}`}
                                        className="h-6 w-6 sm:w-auto sm:px-1.5 inline-flex items-center justify-center gap-1 rounded-lg text-[11px] font-semibold text-slate-500 dark:text-stone-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] shrink-0 active:scale-95 transition-all"
                                      >
                                        <Pencil className="w-3 h-3 shrink-0" />
                                        <span className="hidden sm:inline">Rinomina</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={openNewFlavorInput}
                                      className="h-6 px-1.5 inline-flex items-center gap-1 rounded-lg text-[11px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/80 dark:hover:bg-white/[0.06] shrink-0 active:scale-95 transition-all"
                                    >
                                      <Plus className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400 shrink-0" />
                                      <span>Nuovo</span>
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    data-allow-kb-blur="true"
                                    data-no-kb-scroll="true"
                                    onClick={() => {
                                      blurActiveFormInput();
                                      setAddingFlavorOpen(false);
                                      setNewFlavorDraft('');
                                      setRenamingFlavorId(null);
                                      setRenamingFlavorDraft('');
                                    }}
                                    aria-label={
                                      renamingFlavorId
                                        ? 'Chiudi rinomina variante'
                                        : 'Chiudi aggiunta variante'
                                    }
                                    className="w-6 h-6 -mr-0.5 rounded-lg text-slate-400 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] inline-flex items-center justify-center shrink-0 transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              {formVariants.length > 0 && (
                                <div className="p-2">
                                  <div
                                    role="tablist"
                                    aria-label="Varianti disponibili"
                                    className={`grid ${
                                      formVariants.length === 1
                                        ? 'grid-cols-1'
                                        : formVariants.length === 2
                                          ? 'grid-cols-2'
                                          : 'grid-cols-3'
                                    } gap-1 rounded-xl bg-slate-200/65 dark:bg-black/25 p-1`}
                                  >
                                    {formVariants.map((v) => {
                                      const isSelected =
                                        v.id === (activeFormVariant?.id ?? formVariants[0]?.id);
                                      const isInVarList =
                                        formVariantListIds.includes(v.id) ||
                                        formVariantListIds.some(
                                          (tok) => parseOptionSelectionToken(tok).variantId === v.id
                                        );
                                      return (
                                        <div
                                          key={v.id}
                                          className={`flex items-center min-w-0 w-full rounded-[10px] transition-all ${
                                            isSelected
                                              ? 'bg-white dark:bg-spesa-card text-slate-950 dark:text-white shadow-[0_1px_3px_rgba(15,23,42,0.08)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.45)]'
                                              : 'bg-transparent text-slate-600 dark:text-stone-400 hover:bg-white/55 dark:hover:bg-white/[0.04] hover:text-slate-900 dark:hover:text-stone-100'
                                          }`}
                                        >
                                          <button
                                            type="button"
                                            role="tab"
                                            aria-selected={isSelected}
                                            data-no-kb-scroll="true"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleSelectFormVariant(v.id)}
                                            className={`min-h-[38px] sm:min-h-[34px] flex-1 min-w-0 inline-flex items-center justify-center gap-1 py-1 text-[11.5px] sm:text-xs whitespace-nowrap transition-colors ${
                                              isSelected
                                                ? 'pl-2 pr-0.5 font-semibold'
                                                : 'px-1.5 font-medium'
                                            }`}
                                          >
                                            {isInVarList && (
                                              <>
                                                <span
                                                  aria-hidden="true"
                                                  className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0"
                                                />
                                                <span className="sr-only">in lista</span>
                                              </>
                                            )}
                                            <span className="truncate">{v.label}</span>
                                          </button>
                                          {isSelected && (
                                            <button
                                              type="button"
                                              data-no-kb-scroll="true"
                                              onMouseDown={(e) => e.preventDefault()}
                                              onClick={() => handleRemoveFormVariant(v.id)}
                                              aria-label={`Rimuovi variante ${v.label}`}
                                              title="Rimuovi variante"
                                              className="w-4 h-4 sm:w-5 sm:h-5 mr-1 rounded-md inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 shrink-0 transition-colors"
                                            >
                                              <X className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              )}

                              {renamingFlavorId !== null && (
                                <div className="flex items-center gap-1.5 p-2 bg-white/90 dark:bg-spesa-card/80 border-t border-slate-200/80 dark:border-spesa-border">
                                  <input
                                    ref={renameFlavorInputRef}
                                    type="text"
                                    maxLength={40}
                                    placeholder="Nuovo nome variante..."
                                    aria-label="Rinomina variante"
                                    value={renamingFlavorDraft}
                                    onChange={(e) => setRenamingFlavorDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        handleCommitRenameFormVariant();
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        blurActiveFormInput();
                                        setRenamingFlavorId(null);
                                        setRenamingFlavorDraft('');
                                      }
                                    }}
                                    className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/80 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 transition-colors"
                                  />
                                  <button
                                    type="button"
                                    data-allow-kb-blur="true"
                                    data-no-kb-scroll="true"
                                    disabled={!cleanRenameDraft || renameHasCollision}
                                    onClick={handleCommitRenameFormVariant}
                                    className="min-h-[38px] sm:min-h-[34px] px-3.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 disabled:opacity-40 text-white text-xs font-semibold shrink-0 transition-colors"
                                  >
                                    Rinomina
                                  </button>
                                </div>
                              )}

                              {addingFlavorOpen && (
                                <div
                                  className={`flex items-center gap-1.5 p-2 bg-white/90 dark:bg-spesa-card/80 ${
                                    hasUpperVariants
                                      ? 'border-t border-slate-200/80 dark:border-spesa-border'
                                      : ''
                                  }`}
                                >
                                  <input
                                    ref={newFlavorInputRef}
                                    type="text"
                                    maxLength={40}
                                    placeholder="Es. Classico, Integrale, Greco, Light..."
                                    aria-label="Nuova variante"
                                    value={newFlavorDraft}
                                    onChange={(e) => setNewFlavorDraft(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (newFlavorDraft.trim()) {
                                          blurActiveFormInput();
                                          handleAddFormVariant(newFlavorDraft);
                                        }
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        blurActiveFormInput();
                                        setAddingFlavorOpen(false);
                                        setNewFlavorDraft('');
                                      }
                                    }}
                                    className="flex-1 min-w-0 min-h-[38px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/80 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 transition-colors"
                                  />
                                  <button
                                    type="button"
                                    data-allow-kb-blur="true"
                                    data-no-kb-scroll="true"
                                    disabled={!newFlavorDraft.trim()}
                                    onClick={() => {
                                      blurActiveFormInput();
                                      handleAddFormVariant(newFlavorDraft);
                                    }}
                                    className="min-h-[38px] sm:min-h-[34px] px-3.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 disabled:opacity-40 text-white text-xs font-semibold shrink-0 transition-colors"
                                  >
                                    Aggiungi
                                  </button>
                                </div>
                              )}
                            </div>
                        );
                      })()}

                    {/* Unified Transposed Supermarket-Rows Price Matrix + Inline Add Store */}
                    {(() => {
                      const isSimpleSingleCol = nonFood || isCustomLegacyUnit;
                      const headerUnit = isPieceUnit(unit)
                        ? 'pezzo'
                        : modalIsLiquid || isLiquidUnit(unit)
                          ? 'L'
                          : isDefaultKgUnit(unit)
                            ? 'kg'
                            : unit;
                      const visibleStoresMeta = nonFood
                        ? storesMeta.filter(
                            (s) =>
                              visibleNonFoodSupermarkets.includes(s.sid) ||
                              Boolean(modalSuperDisplayMap[s.sid].pieceVal.trim())
                          )
                        : storesMeta;
                      const hiddenNonFoodSuperSuggestions = nonFood
                        ? storesMeta
                            .filter(
                              (s) => !visibleStoresMeta.some((v) => v.sid === s.sid)
                            )
                            .map((s) => s.label)
                        : [];
                      const remainingCustomSuggestions = [...BASE_CUSTOM_STORE_SUGGESTIONS]
                        .sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }))
                        .filter(
                          (s) =>
                            !modalCustomDisplayList.some(
                              (r) => r.place.toLowerCase() === s.toLowerCase()
                            )
                        );
                      const remainingSuggestions = [
                        ...hiddenNonFoodSuperSuggestions,
                        ...remainingCustomSuggestions,
                      ];
                      const customStoreToneMap = buildCustomStoreToneMap(
                        modalCustomDisplayList.map((r) => r.place)
                      );
                      const bestCellInputClass =
                        'text-emerald-700 dark:text-emerald-300 font-bold focus:ring-emerald-500/60';
                      const defaultCellInputClass =
                        'text-slate-800 dark:text-stone-100 font-medium';
                      const baseTableInputClass =
                        'w-full min-h-[44px] sm:min-h-[40px] px-1.5 py-1 text-center text-base sm:text-xs font-mono tabular-nums bg-transparent placeholder:font-sans placeholder:text-[11px] sm:placeholder:text-xs placeholder:tracking-tight placeholder:text-slate-300 dark:placeholder:text-stone-600 focus:outline-none focus:bg-white dark:focus:bg-white/[0.06] focus:ring-1 focus:ring-inset transition-colors';
                      const bestSummarySuffix =
                        isSimpleSingleCol
                          ? nonFood && packSize.trim()
                            ? ` · ${packSize.trim()}`
                            : headerUnit === 'pezzo'
                              ? '/pz'
                              : `/${headerUnit}`
                          : modalIsLiquid
                            ? '/L'
                            : '/kg';

                      return (
                        <div className="rounded-2xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/80 dark:bg-spesa-canvas/70 overflow-hidden shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
                          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-200/80 dark:border-spesa-border bg-white/80 dark:bg-spesa-card/75">
                            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-stone-100 min-w-0">
                              <Ticket className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span className="truncate">
                                {isSimpleSingleCol
                                  ? `Prezzi per negozio (€/${headerUnit})`
                                  : isModalLooseWeighable
                                    ? 'Prezzi al kg per negozio'
                                    : 'Prezzi e confezioni'}
                                {activeFormVariant?.label ? ` · ${activeFormVariant.label}` : ''}
                              </span>
                            </span>
                            <div className="flex items-center gap-2 shrink-0">
                              {isCustomLegacyUnit && (
                                <button
                                  type="button"
                                  onClick={() => setUnit(modalIsLiquid ? '1 L' : '1 kg')}
                                  className="text-[11px] font-semibold text-sky-600 dark:text-sky-300 hover:underline"
                                >
                                  Passa a €/kg · pezzo
                                </button>
                              )}
                              {minModalCompareVal !== null ? (
                                <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                                  Min {formatPriceEur(minModalCompareVal)}
                                  {bestSummarySuffix}
                                </span>
                              ) : (
                                !isSimpleSingleCol && (
                                  <span className="text-[10px] font-medium text-slate-500 dark:text-stone-400">
                                    {isModalLooseWeighable
                                      ? 'Sfuso (€/kg)'
                                      : modalIsLiquid
                                        ? '€/L · ml/L'
                                        : '€/kg · g/kg'}
                                  </span>
                                )
                              )}
                            </div>
                          </div>

                          <div>
                            {isSimpleSingleCol ? (
                              <>
                                {/* 2-column Header: Negozio | Prezzo */}
                                {(visibleStoresMeta.length > 0 || modalCustomDisplayList.length > 0) && (
                                  <div className="grid grid-cols-[minmax(0,1fr)_124px] sm:grid-cols-[minmax(0,1fr)_156px] divide-x divide-slate-200/70 dark:divide-white/[0.06] border-b border-slate-200/80 dark:border-spesa-border bg-white/45 dark:bg-white/[0.02]">
                                    <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                      Negozio
                                    </span>
                                    <span className="px-2 py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                      {nonFood && packSize.trim()
                                        ? 'Prezzo conf. (€)'
                                        : `Prezzo (€/${headerUnit === 'pezzo' ? 'pz' : headerUnit})`}
                                    </span>
                                  </div>
                                )}

                                <div className="divide-y divide-slate-200/75 dark:divide-spesa-border bg-white/40 dark:bg-transparent">
                                  {visibleStoresMeta.map(({ sid, label, ref, textColor, focusRing }) => {
                                    const storeKey = `super:${sid}`;
                                    const rowState = modalSuperDisplayMap[sid];
                                    const isBestRow = bestModalRowKeys.has(storeKey);
                                    const val = nonFood ? rowState.pieceVal : rowState.measureVal;
                                    return (
                                      <div
                                        key={sid}
                                        className={`grid grid-cols-[minmax(0,1fr)_124px] sm:grid-cols-[minmax(0,1fr)_156px] divide-x divide-slate-200/65 dark:divide-white/[0.06] items-stretch transition-colors ${
                                          isBestRow
                                            ? 'bg-emerald-500/[0.07] dark:bg-emerald-400/[0.09]'
                                            : 'hover:bg-white/60 dark:hover:bg-white/[0.02]'
                                        }`}
                                      >
                                        <div className="px-3 py-1.5 min-h-[44px] sm:min-h-[40px] flex items-center justify-between gap-1.5 min-w-0">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <SupermarketLogo
                                              store={sid}
                                              className="w-5 h-5 rounded-[5px] shrink-0"
                                            />
                                            <div className="min-w-0 flex flex-col justify-center leading-tight">
                                              <span
                                                className={`text-xs font-bold tracking-tight whitespace-nowrap truncate ${textColor}`}
                                              >
                                                {label}
                                              </span>
                                            </div>
                                          </div>
                                          {nonFood && (
                                            <button
                                              type="button"
                                              onClick={() => removeNonFoodSupermarket(sid)}
                                              aria-label={`Rimuovi ${label}`}
                                              className="p-1 -mr-1 rounded-md text-slate-400 dark:text-stone-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 shrink-0 transition-colors"
                                            >
                                              <X className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                        <input
                                          ref={ref}
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo da ${label}`}
                                          value={val}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(val);
                                            if (
                                              normalized &&
                                              normalized !== val.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              if (nonFood) {
                                                handleMatrixPieceChange(sid, normalized);
                                              } else {
                                                handleMatrixMeasureChange(sid, normalized);
                                              }
                                            }
                                          }}
                                          onChange={(e) => {
                                            if (nonFood) {
                                              handleMatrixPieceChange(sid, e.target.value);
                                            } else {
                                              handleMatrixMeasureChange(sid, e.target.value);
                                            }
                                          }}
                                          className={`${baseTableInputClass} ${
                                            isBestRow ? bestCellInputClass : `${defaultCellInputClass} ${focusRing}`
                                          }`}
                                        />
                                      </div>
                                    );
                                  })}

                                  {modalCustomDisplayList.map((row) => {
                                    const storeKey = `custom:${row.place.toLowerCase()}`;
                                    const isBestRow = bestModalRowKeys.has(storeKey);
                                    const rowTone =
                                      customStoreToneMap[row.place.trim().toLowerCase()] ??
                                      getCustomStoreTone(row.place);
                                    const customTextColor = rowTone.pillClass
                                      .split(' ')
                                      .filter((c) => c.includes('text-'))
                                      .join(' ');
                                    const val = nonFood ? row.pieceVal : row.measureVal;
                                    return (
                                      <div
                                        key={row.place}
                                        className={`grid grid-cols-[minmax(0,1fr)_124px] sm:grid-cols-[minmax(0,1fr)_156px] divide-x divide-slate-200/65 dark:divide-white/[0.06] items-stretch transition-colors ${
                                          isBestRow
                                            ? 'bg-emerald-500/[0.07] dark:bg-emerald-400/[0.09]'
                                            : 'hover:bg-white/60 dark:hover:bg-white/[0.02]'
                                        }`}
                                      >
                                        <div className="px-3 py-1.5 min-h-[44px] sm:min-h-[40px] flex items-center justify-between gap-1.5 min-w-0">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <CustomStoreLogo
                                              place={row.place}
                                              className="w-5 h-5 rounded-[5px] shrink-0"
                                              ikeaClassName="w-7 h-5 rounded-[4px] shrink-0"
                                              fallback={
                                                <span className="w-5 h-5 rounded-[5px] bg-slate-200/75 dark:bg-white/[0.08] text-slate-500 dark:text-stone-400 flex items-center justify-center shrink-0">
                                                  <Store className="w-3 h-3" />
                                                </span>
                                              }
                                            />
                                            <div className="min-w-0 flex flex-col justify-center leading-tight">
                                              <span
                                                className={`text-xs font-bold tracking-tight whitespace-nowrap truncate ${
                                                  customTextColor || 'text-slate-800 dark:text-stone-100'
                                                }`}
                                                title={row.place}
                                              >
                                                {row.place}
                                              </span>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => removeCustomStoreRow(row.place)}
                                            aria-label={`Rimuovi ${row.place}`}
                                            className="p-1 -mr-1 rounded-md text-slate-400 dark:text-stone-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 shrink-0 transition-colors"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </div>
                                        <input
                                          ref={(el) => {
                                            customStoreInputRefs.current[row.place.toLowerCase()] = el;
                                          }}
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo da ${row.place}`}
                                          value={val}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(val);
                                            if (
                                              normalized &&
                                              normalized !== val.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              if (nonFood) {
                                                handleCustomPieceChange(row.place, normalized);
                                              } else {
                                                handleCustomMeasureChange(row.place, normalized);
                                              }
                                            }
                                          }}
                                          onChange={(e) => {
                                            if (nonFood) {
                                              handleCustomPieceChange(row.place, e.target.value);
                                            } else {
                                              handleCustomMeasureChange(row.place, e.target.value);
                                            }
                                          }}
                                          className={`${baseTableInputClass} ${
                                            isBestRow
                                              ? bestCellInputClass
                                              : `${defaultCellInputClass} focus:ring-slate-400/50 dark:focus:ring-stone-400/50`
                                          }`}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </>
                            ) : isModalLooseWeighable ? (
                              <>
                                {/* 2-column Header (Sfuso): Negozio | Al kg */}
                                <div className="grid grid-cols-[minmax(0,1fr)_124px] sm:grid-cols-[minmax(0,1fr)_156px] divide-x divide-slate-200/70 dark:divide-white/[0.06] border-b border-slate-200/80 dark:border-spesa-border bg-white/45 dark:bg-white/[0.02]">
                                  <span className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                    Negozio
                                  </span>
                                  <span className="px-2 py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                    Al {measureUnitCode}
                                  </span>
                                </div>

                                <div className="divide-y divide-slate-200/75 dark:divide-spesa-border bg-white/40 dark:bg-transparent">
                                  {storesMeta.map(({ sid, label, ref, textColor, focusRing }) => {
                                    const storeKey = `super:${sid}`;
                                    const rowState = modalSuperDisplayMap[sid];
                                    const isBestRow = bestModalRowKeys.has(storeKey);
                                    return (
                                      <div
                                        key={sid}
                                        className={`grid grid-cols-[minmax(0,1fr)_124px] sm:grid-cols-[minmax(0,1fr)_156px] divide-x divide-slate-200/65 dark:divide-white/[0.06] items-stretch transition-colors ${
                                          isBestRow
                                            ? 'bg-emerald-500/[0.07] dark:bg-emerald-400/[0.09]'
                                            : 'hover:bg-white/60 dark:hover:bg-white/[0.02]'
                                        }`}
                                      >
                                        <div className="px-3 py-1.5 min-h-[44px] sm:min-h-[40px] flex items-center gap-2 min-w-0">
                                          <SupermarketLogo
                                            store={sid}
                                            className="w-5 h-5 rounded-[5px] shrink-0"
                                          />
                                          <div className="min-w-0 flex flex-col justify-center leading-tight">
                                            <span
                                              className={`text-xs font-bold tracking-tight whitespace-nowrap truncate ${textColor}`}
                                            >
                                              {label}
                                            </span>
                                          </div>
                                        </div>
                                        <input
                                          ref={ref}
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo al ${measureUnitCode} da ${label}`}
                                          value={rowState.measureVal}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(
                                              rowState.measureVal
                                            );
                                            if (
                                              normalized &&
                                              normalized !== rowState.measureVal.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              handleMatrixMeasureChange(sid, normalized);
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleMatrixMeasureChange(sid, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${
                                            isBestRow ? bestCellInputClass : `${defaultCellInputClass} ${focusRing}`
                                          }`}
                                        />
                                      </div>
                                    );
                                  })}

                                  {modalCustomDisplayList.map((row) => {
                                    const storeKey = `custom:${row.place.toLowerCase()}`;
                                    const isBestRow = bestModalRowKeys.has(storeKey);
                                    const rowTone =
                                      customStoreToneMap[row.place.trim().toLowerCase()] ??
                                      getCustomStoreTone(row.place);
                                    const customTextColor = rowTone.pillClass
                                      .split(' ')
                                      .filter((c) => c.includes('text-'))
                                      .join(' ');
                                    return (
                                      <div
                                        key={row.place}
                                        className={`grid grid-cols-[minmax(0,1fr)_124px] sm:grid-cols-[minmax(0,1fr)_156px] divide-x divide-slate-200/65 dark:divide-white/[0.06] items-stretch transition-colors ${
                                          isBestRow
                                            ? 'bg-emerald-500/[0.07] dark:bg-emerald-400/[0.09]'
                                            : 'hover:bg-white/60 dark:hover:bg-white/[0.02]'
                                        }`}
                                      >
                                        <div className="px-3 py-1.5 min-h-[44px] sm:min-h-[40px] flex items-center justify-between gap-1.5 min-w-0">
                                          <div className="flex items-center gap-2 min-w-0">
                                            <CustomStoreLogo
                                              place={row.place}
                                              className="w-5 h-5 rounded-[5px] shrink-0"
                                              ikeaClassName="w-7 h-5 rounded-[4px] shrink-0"
                                              fallback={
                                                <span className="w-5 h-5 rounded-[5px] bg-slate-200/75 dark:bg-white/[0.08] text-slate-500 dark:text-stone-400 flex items-center justify-center shrink-0">
                                                  <Store className="w-3 h-3" />
                                                </span>
                                              }
                                            />
                                            <div className="min-w-0 flex flex-col justify-center leading-tight">
                                              <span
                                                className={`text-xs font-bold tracking-tight whitespace-nowrap truncate ${
                                                  customTextColor || 'text-slate-800 dark:text-stone-100'
                                                }`}
                                                title={row.place}
                                              >
                                                {row.place}
                                              </span>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => removeCustomStoreRow(row.place)}
                                            aria-label={`Rimuovi ${row.place}`}
                                            className="p-1 -mr-1 rounded-md text-slate-400 dark:text-stone-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 shrink-0 transition-colors"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </div>
                                        <input
                                          ref={(el) => {
                                            customStoreInputRefs.current[row.place.toLowerCase()] = el;
                                          }}
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo al ${measureUnitCode} da ${row.place}`}
                                          value={row.measureVal}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(
                                              row.measureVal
                                            );
                                            if (
                                              normalized &&
                                              normalized !== row.measureVal.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              handleCustomMeasureChange(row.place, normalized);
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleCustomMeasureChange(row.place, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${
                                            isBestRow
                                              ? bestCellInputClass
                                              : `${defaultCellInputClass} focus:ring-slate-400/50 dark:focus:ring-stone-400/50`
                                          }`}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </>
                            ) : (
                              <>
                                {/* 4-column Header: Negozio | Al kg/L | Pezzo | Peso/Vol. */}
                                <div className="grid grid-cols-[minmax(96px,1.15fr)_repeat(3,minmax(0,1fr))] sm:grid-cols-[136px_repeat(3,minmax(0,1fr))] divide-x divide-slate-200/70 dark:divide-white/[0.06] border-b border-slate-200/80 dark:border-spesa-border bg-white/45 dark:bg-white/[0.02]">
                                  <span className="px-2.5 sm:px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                    Negozio
                                  </span>
                                  <span className="px-1 py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                    Al {measureUnitCode}
                                  </span>
                                  <span className="px-1 py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                    Pezzo
                                  </span>
                                  <span className="px-1 py-1.5 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-stone-400 leading-tight">
                                    {modalIsLiquid ? 'Vol.' : 'Peso'}
                                  </span>
                                </div>

                                <div className="divide-y divide-slate-200/75 dark:divide-spesa-border bg-white/40 dark:bg-transparent">
                                  {/* Base supermarket rows (IN'S, CONAD, MD) */}
                                  {storesMeta.map(({ sid, label, ref, textColor, focusRing }) => {
                                    const storeKey = `super:${sid}`;
                                    const rowState = modalSuperDisplayMap[sid];
                                    const isBestRow = bestModalRowKeys.has(storeKey);
                                    const rowCellClass = isBestRow
                                      ? bestCellInputClass
                                      : `${defaultCellInputClass} ${focusRing}`;
                                    return (
                                      <div
                                        key={sid}
                                        className={`grid grid-cols-[minmax(96px,1.15fr)_repeat(3,minmax(0,1fr))] sm:grid-cols-[136px_repeat(3,minmax(0,1fr))] divide-x divide-slate-200/65 dark:divide-white/[0.06] items-stretch transition-colors ${
                                          isBestRow
                                            ? 'bg-emerald-500/[0.07] dark:bg-emerald-400/[0.09]'
                                            : 'hover:bg-white/60 dark:hover:bg-white/[0.02]'
                                        }`}
                                      >
                                        <div className="px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-[40px] flex items-center gap-1.5 sm:gap-2 min-w-0">
                                          <SupermarketLogo
                                            store={sid}
                                            className="w-5 h-5 rounded-[5px] shrink-0"
                                          />
                                          <div className="min-w-0 flex flex-col justify-center leading-tight">
                                            <span
                                              className={`text-xs font-bold tracking-tight whitespace-nowrap truncate ${textColor}`}
                                            >
                                              {label}
                                            </span>
                                          </div>
                                        </div>

                                        <input
                                          ref={ref}
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo al ${measureUnitCode} da ${label}`}
                                          value={rowState.measureVal}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(
                                              rowState.measureVal
                                            );
                                            if (
                                              normalized &&
                                              normalized !== rowState.measureVal.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              handleMatrixMeasureChange(sid, normalized);
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleMatrixMeasureChange(sid, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${rowCellClass}`}
                                        />

                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo singolo pezzo da ${label}`}
                                          value={rowState.pieceVal}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(
                                              rowState.pieceVal
                                            );
                                            if (
                                              normalized &&
                                              normalized !== rowState.pieceVal.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              handleMatrixPieceChange(sid, normalized);
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleMatrixPieceChange(sid, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${rowCellClass}`}
                                        />

                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          placeholder={modalIsLiquid ? 'ml/L' : 'g/kg'}
                                          aria-label={`${modalIsLiquid ? 'Volume confezione' : 'Peso confezione'} da ${label} (${modalIsLiquid ? 'ml o L' : 'g o kg'})`}
                                          value={rowState.packVal}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              e.currentTarget.blur();
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleMatrixGramsChange(sid, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${rowCellClass}`}
                                        />
                                      </div>
                                    );
                                  })}

                                  {/* Custom added store rows */}
                                  {modalCustomDisplayList.map((row) => {
                                    const storeKey = `custom:${row.place.toLowerCase()}`;
                                    const isBestRow = bestModalRowKeys.has(storeKey);
                                    const rowTone =
                                      customStoreToneMap[row.place.trim().toLowerCase()] ??
                                      getCustomStoreTone(row.place);
                                    const customTextColor = rowTone.pillClass
                                      .split(' ')
                                      .filter((c) => c.includes('text-'))
                                      .join(' ');
                                    const rowCellClass = isBestRow
                                      ? bestCellInputClass
                                      : `${defaultCellInputClass} focus:ring-slate-400/50 dark:focus:ring-stone-400/50`;
                                    return (
                                      <div
                                        key={row.place}
                                        className={`grid grid-cols-[minmax(96px,1.15fr)_repeat(3,minmax(0,1fr))] sm:grid-cols-[136px_repeat(3,minmax(0,1fr))] divide-x divide-slate-200/65 dark:divide-white/[0.06] items-stretch transition-colors ${
                                          isBestRow
                                            ? 'bg-emerald-500/[0.07] dark:bg-emerald-400/[0.09]'
                                            : 'hover:bg-white/60 dark:hover:bg-white/[0.02]'
                                        }`}
                                      >
                                        <div className="px-2.5 sm:px-3 py-1.5 min-h-[44px] sm:min-h-[40px] flex items-center justify-between gap-1 min-w-0">
                                          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                                            <CustomStoreLogo
                                              place={row.place}
                                              className="w-5 h-5 rounded-[5px] shrink-0"
                                              ikeaClassName="w-7 h-5 rounded-[4px] shrink-0"
                                              fallback={
                                                <span className="w-5 h-5 rounded-[5px] bg-slate-200/75 dark:bg-white/[0.08] text-slate-500 dark:text-stone-400 flex items-center justify-center shrink-0">
                                                  <Store className="w-3 h-3" />
                                                </span>
                                              }
                                            />
                                            <div className="min-w-0 flex flex-col justify-center leading-tight">
                                              <span
                                                className={`text-xs font-bold tracking-tight whitespace-nowrap truncate ${
                                                  customTextColor || 'text-slate-800 dark:text-stone-100'
                                                }`}
                                                title={row.place}
                                              >
                                                {row.place}
                                              </span>
                                            </div>
                                          </div>
                                          <button
                                            type="button"
                                            onClick={() => removeCustomStoreRow(row.place)}
                                            aria-label={`Rimuovi ${row.place}`}
                                            className="p-0.5 -mr-1 rounded-md text-slate-400 dark:text-stone-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 shrink-0 transition-colors"
                                          >
                                            <X className="w-3 h-3" />
                                          </button>
                                        </div>

                                        <input
                                          ref={(el) => {
                                            customStoreInputRefs.current[row.place.toLowerCase()] = el;
                                          }}
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo al ${measureUnitCode} da ${row.place}`}
                                          value={row.measureVal}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(
                                              row.measureVal
                                            );
                                            if (
                                              normalized &&
                                              normalized !== row.measureVal.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              handleCustomMeasureChange(row.place, normalized);
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleCustomMeasureChange(row.place, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${rowCellClass}`}
                                        />

                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          placeholder="€"
                                          aria-label={`Prezzo singolo pezzo da ${row.place}`}
                                          value={row.pieceVal}
                                          onBlur={() => {
                                            const normalized = normalizeLeadingZeroPriceText(
                                              row.pieceVal
                                            );
                                            if (
                                              normalized &&
                                              normalized !== row.pieceVal.trim() &&
                                              /^0\.\d+$/.test(normalized)
                                            ) {
                                              handleCustomPieceChange(row.place, normalized);
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleCustomPieceChange(row.place, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${rowCellClass}`}
                                        />

                                        <input
                                          type="text"
                                          inputMode="decimal"
                                          placeholder={modalIsLiquid ? 'ml/L' : 'g/kg'}
                                          aria-label={`${modalIsLiquid ? 'Volume confezione' : 'Peso confezione'} da ${row.place} (${modalIsLiquid ? 'ml o L' : 'g o kg'})`}
                                          value={row.packVal}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                              e.preventDefault();
                                              e.currentTarget.blur();
                                            }
                                          }}
                                          onChange={(e) => {
                                            handleCustomGramsChange(row.place, e.target.value);
                                          }}
                                          className={`${baseTableInputClass} ${rowCellClass}`}
                                        />
                                      </div>
                                    );
                                  })}
                                </div>
                              </>
                            )}

                          </div>

                          {/* Inline Add Store */}
                          {!addingStoreOpen ? (
                            <button
                              type="button"
                              onClick={() => {
                                triggerHaptic('selection');
                                flushSync(() => {
                                  setAddingStoreOpen(true);
                                });
                                const input = newStoreInputRef.current;
                                if (input) {
                                  try {
                                    input.focus({ preventScroll: true });
                                  } catch {
                                    input.focus();
                                  }
                                  scheduleKeyboardScrollIntoView(input, { force: true });
                                }
                              }}
                              className="group w-full min-h-[42px] sm:min-h-[38px] px-3 py-2 border-t border-slate-200/80 dark:border-spesa-border bg-white/55 dark:bg-spesa-card/40 hover:bg-white/90 dark:hover:bg-spesa-card/80 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white transition-colors active:scale-[0.99]"
                            >
                              <Plus className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 transition-transform duration-150 group-hover:scale-110" />
                              <span>Aggiungi negozio</span>
                            </button>
                          ) : (
                            <div className="border-t border-slate-200/80 dark:border-spesa-border bg-white/90 dark:bg-spesa-card/80 p-2.5 space-y-2.5">
                                <div className="flex items-center justify-between gap-2 px-0.5">
                                  <span className="text-[10.5px] font-bold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                                    Scegli negozio
                                  </span>
                                  <button
                                    type="button"
                                    onPointerDown={(e) => {
                                      e.preventDefault();
                                      const cur = document.activeElement;
                                      closeStorePressedFocusRef.current =
                                        (cur instanceof HTMLInputElement ||
                                          cur instanceof HTMLTextAreaElement) &&
                                        formSheetRef.current?.contains(cur)
                                          ? cur
                                          : null;
                                    }}
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => {
                                      const pressed = closeStorePressedFocusRef.current;
                                      closeStorePressedFocusRef.current = null;
                                      const activeEl = document.activeElement;
                                      const fallbackInput =
                                        lastOtherFormInputRef.current &&
                                        lastOtherFormInputRef.current.isConnected
                                          ? lastOtherFormInputRef.current
                                          : null;
                                      let keepFocusTarget:
                                        | HTMLInputElement
                                        | HTMLTextAreaElement
                                        | null = null;
                                      if (
                                        activeEl === newStoreInputRef.current ||
                                        pressed === newStoreInputRef.current
                                      ) {
                                        keepFocusTarget = fallbackInput;
                                      } else if (
                                        pressed &&
                                        pressed !== newStoreInputRef.current &&
                                        pressed.isConnected
                                      ) {
                                        keepFocusTarget = pressed;
                                      } else if (
                                        (activeEl instanceof HTMLInputElement ||
                                          activeEl instanceof HTMLTextAreaElement) &&
                                        activeEl !== newStoreInputRef.current &&
                                        formSheetRef.current?.contains(activeEl)
                                      ) {
                                        keepFocusTarget = activeEl;
                                      }
                                      if (
                                        keepFocusTarget &&
                                        document.activeElement !== keepFocusTarget
                                      ) {
                                        try {
                                          keepFocusTarget.focus({ preventScroll: true });
                                        } catch {
                                          keepFocusTarget.focus();
                                        }
                                      }
                                      flushSync(() => {
                                        setAddingStoreOpen(false);
                                        setNewStoreName('');
                                      });
                                      if (
                                        keepFocusTarget &&
                                        keepFocusTarget.isConnected &&
                                        document.activeElement !== keepFocusTarget
                                      ) {
                                        try {
                                          keepFocusTarget.focus({ preventScroll: true });
                                        } catch {
                                          keepFocusTarget.focus();
                                        }
                                      }
                                    }}
                                    aria-label="Chiudi aggiunta negozio"
                                    className="w-7 h-7 rounded-lg text-slate-400 dark:text-stone-400 hover:text-slate-800 dark:hover:text-stone-100 hover:bg-slate-100 dark:hover:bg-white/[0.06] inline-flex items-center justify-center transition-colors"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                {remainingSuggestions.length > 0 && (
                                  <div className="grid grid-cols-3 gap-1.5">
                                    {remainingSuggestions.map((suggested) => {
                                      const lowSug = suggested.toLowerCase();
                                      const superSid: SupermarketId | null =
                                        lowSug === 'ins' || lowSug === "in's"
                                          ? 'ins'
                                          : lowSug === 'conad'
                                            ? 'conad'
                                            : lowSug === 'md'
                                              ? 'md'
                                              : null;

                                      return (
                                        <button
                                          key={suggested}
                                          type="button"
                                          onClick={() => addCustomStoreRow(suggested)}
                                          className="min-h-[58px] px-1.5 py-2 rounded-xl bg-slate-100/85 dark:bg-white/[0.05] hover:bg-slate-200/75 dark:hover:bg-white/[0.09] text-slate-800 dark:text-stone-100 flex flex-col items-center justify-center gap-1.5 text-center active:scale-[0.96] transition-all"
                                        >
                                          {superSid ? (
                                            <SupermarketLogo
                                              store={superSid}
                                              className="w-7 h-7 rounded-md shadow-2xs"
                                            />
                                          ) : (
                                            <CustomStoreLogo
                                              place={suggested}
                                              className="w-7 h-7 rounded-md shadow-2xs"
                                              ikeaClassName="w-10 h-7 rounded-[4px] shadow-2xs"
                                              fallback={
                                                <span className="w-7 h-7 rounded-lg bg-teal-500/15 dark:bg-teal-400/20 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                                                  <Store className="w-4 h-4" />
                                                </span>
                                              }
                                            />
                                          )}
                                          <span className="text-[11px] font-bold leading-none tracking-tight truncate max-w-full">
                                            {suggested}
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}

                                <div className="flex items-center gap-1.5 pt-0.5">
                                  <input
                                    ref={newStoreInputRef}
                                    type="text"
                                    maxLength={40}
                                    value={newStoreName}
                                    onChange={(e) => setNewStoreName(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        if (sanitizePlaceName(newStoreName)) {
                                          addCustomStoreRow(newStoreName);
                                        }
                                      } else if (e.key === 'Escape') {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        setAddingStoreOpen(false);
                                        setNewStoreName('');
                                      }
                                    }}
                                    placeholder="Altro negozio..."
                                    aria-label="Nome nuovo negozio"
                                    className="flex-1 min-w-0 min-h-[40px] sm:min-h-[34px] px-3 py-1 text-base sm:text-xs bg-slate-50/80 dark:bg-spesa-canvas/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-sky-500 focus:ring-2 focus:ring-sky-500/15 transition-colors"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => addCustomStoreRow(newStoreName)}
                                    disabled={!sanitizePlaceName(newStoreName)}
                                    className="min-h-[40px] sm:min-h-[34px] px-3.5 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-stone-100 dark:hover:bg-white dark:text-stone-950 disabled:opacity-40 text-white text-xs font-semibold shrink-0 transition-colors"
                                  >
                                    Aggiungi
                                  </button>
                                </div>
                              </div>
                            )}
                        </div>
                      );
                    })()}
                  </>
                );
              })()}

              <div className="pt-2 flex items-center gap-2">
                {editingId && (
                  <button
                    type="button"
                    data-allow-kb-blur="true"
                    disabled={saving}
                    onClick={() => {
                      const target = products.find((p) => p.id === editingId) || null;
                      const sepVarId =
                        variantDisplayMode === 'separate' &&
                        activeFormVariantId &&
                        (target?.variants?.length ?? 0) >= 2
                          ? activeFormVariantId
                          : undefined;
                      const activeVarLabel = sepVarId
                        ? target?.variants?.find((v) => v.id === sepVarId)?.label
                        : undefined;
                      const deleteDisplayName =
                        sepVarId && target
                          ? activeVarLabel && !/^classica$/i.test(activeVarLabel.trim())
                            ? `${target.name} ${activeVarLabel}`
                            : target.name
                          : (target?.name ?? name.trim());
                      closeForm('delete');
                      if (target) {
                        setPendingDelete({
                          product: target,
                          ...(sepVarId ? { separateVariantId: sepVarId } : {}),
                          displayName: deleteDisplayName || target.name,
                        });
                      }
                    }}
                    aria-label="Elimina prodotto"
                    className="min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/90 dark:border-spesa-border bg-slate-50/70 hover:bg-rose-50/80 hover:border-rose-200/80 dark:bg-white/[0.04] dark:hover:bg-rose-500/10 dark:hover:border-rose-500/30 text-xs font-semibold text-rose-600 dark:text-rose-400 whitespace-nowrap shrink-0 disabled:opacity-50 active:scale-[0.98] transition-all"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    <span>Elimina</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={isSubmitDisabled}
                  aria-live="polite"
                  className={`flex-1 min-h-[44px] sm:min-h-[40px] px-4 py-2 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                    isSubmitDisabled
                      ? 'bg-slate-200/75 dark:bg-white/[0.06] text-slate-400 dark:text-stone-500 border border-slate-200/75 dark:border-white/[0.07] cursor-not-allowed'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-400 dark:hover:bg-emerald-300 dark:text-stone-950 border border-transparent shadow-sm shadow-emerald-600/20 active:scale-[0.98]'
                  }`}
                >
                  {!saving && <Check className="w-4 h-4 shrink-0" />}
                  <span>{saving ? 'Salvataggio...' : submitLabel}</span>
                </button>
              </div>
            </div>
          </form>
        </div>
        </>
        );
        return typeof document !== 'undefined'
          ? createPortal(formModalNode, document.body)
          : formModalNode;
      })()}

      {/* ==================== MODAL / BOTTOM SHEET: ELIMINA PRODOTTO ==================== */}
      {pendingDelete && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={deleting}
          onDismiss={() => setPendingDelete(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.displayName}`}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto -mt-1 sm:hidden" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100">
                  Eliminare {pendingDelete.displayName}?
                </h3>
                <p className="text-xs text-slate-600 dark:text-stone-300">
                  {pendingDelete.separateVariantId
                    ? `Verrà rimossa solo questa variante mantenendo le altre di ${pendingDelete.product.name}.`
                    : (pendingDelete.product.variants?.length ?? 0) >= 2
                      ? 'Verrà rimosso dal catalogo insieme a tutte le sue varianti.'
                      : 'Verrà rimosso dalla tua lista spesa su Firebase.'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-spesa-border">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-stone-300 bg-slate-100 hover:bg-slate-200 dark:bg-spesa-subtle dark:hover:bg-spesa-control rounded-xl"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDelete()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-xl"
              >
                {deleting ? 'Eliminazione...' : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}
      <GroceryPhotoLightbox
        target={photoPreviewTarget}
        onClose={() => setPhotoPreviewTarget(null)}
      />

      {/* ==================== MODAL / BOTTOM SHEET: SYNC & NOTIFICHE SPESA ==================== */}
      {showSyncModal && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          onDismiss={() => setShowSyncModal(false)}
          ariaLabel="Sincronizzazione e notifiche Spesa"
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-lg max-h-[min(88dvh,100%)] flex flex-col bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                  Sync &amp; Notifiche Spesa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                aria-label="Chiudi Sync e Notifiche"
                className="min-w-[44px] min-h-[44px] sm:min-w-[40px] sm:min-h-[40px] -mr-1 inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-stone-400 dark:hover:text-white rounded-xl"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-4 text-xs">
              <div className="rounded-2xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/25 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-emerald-900 dark:text-emerald-200">
                    Stato sincronizzazione
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    {readOnly
                      ? 'Sola lettura'
                      : syncingCloud
                        ? 'Invio...'
                        : 'Tempo reale attivo'}
                  </span>
                </div>
                <p className="text-[11px] text-emerald-800/85 dark:text-emerald-200/80 leading-relaxed">
                  {userEmail
                    ? `Accesso attivo con ${userEmail}. Ogni aggiunta, modifica o spunta sulla Spesa appare subito su entrambi i telefoni.`
                    : 'Accedi con il tuo account Google o quello della tua ragazza per sincronizzare e modificare la spesa in tempo reale.'}
                </p>
                {readOnly && onSignIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowSyncModal(false);
                      onSignIn();
                    }}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs"
                  >
                    Accedi con Google
                  </button>
                )}
              </div>

              {!readOnly && (
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700 dark:text-stone-300">
                    Nome visibile nelle notifiche per questo telefono
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      value={actorDraft}
                      onChange={(e) => setActorDraft(e.target.value)}
                      placeholder="Es. Maurizio o Roberta"
                      className="flex-1 min-h-[42px] px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onChangeActorName?.(actorDraft);
                        setPushFeedback({
                          tone: 'ok',
                          text: `Nome dispositivo salvato come "${actorDraft.trim() || 'Dispositivo'}".`,
                        });
                      }}
                      className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-stone-950 font-semibold"
                    >
                      Salva
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-canvas/60 p-3.5 space-y-2.5">
                <div className="flex items-start gap-2 min-w-0">
                  <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-stone-100">
                      Varianti prodotto
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-stone-400 leading-snug">
                      {variantDisplayMode === 'grouped'
                        ? 'Un’unica scheda per prodotto con scelta varianti'
                        : 'Ogni prodotto mostrato separatamente'}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-200/70 dark:bg-spesa-subtle/70 p-1">
                  <button
                    type="button"
                    aria-pressed={variantDisplayMode === 'separate'}
                    onClick={() => handleChangeVariantDisplayMode('separate')}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      variantDisplayMode === 'separate'
                        ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-sm'
                        : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Prodotti separati
                  </button>
                  <button
                    type="button"
                    aria-pressed={variantDisplayMode === 'grouped'}
                    onClick={() => handleChangeVariantDisplayMode('grouped')}
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                      variantDisplayMode === 'grouped'
                        ? 'bg-white dark:bg-spesa-card text-slate-900 dark:text-stone-100 shadow-sm'
                        : 'text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Raggruppati
                  </button>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={hideCartAndVouchers}
                onClick={() => handleChangeHideCartAndVouchers(!hideCartAndVouchers)}
                className="w-full rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-canvas/60 p-3.5 flex items-center justify-between gap-3 text-left transition-colors hover:bg-slate-100/75 dark:hover:bg-spesa-subtle/40"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <EyeOff
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      hideCartAndVouchers
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-500 dark:text-stone-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 dark:text-stone-100">
                      Nascondi Buoni pasto e Carrello
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-stone-400 leading-snug">
                      {hideCartAndVouchers
                        ? 'Attivo · al tocco il prodotto torna nel catalogo (stile Bring!)'
                        : 'Togli la barra buoni pasto e carrello in alto e spunta diretto come Bring!'}
                    </p>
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

              <div className="rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50/70 dark:bg-spesa-canvas/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-stone-100">
                    <Smartphone className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Notifiche Push su questo telefono</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold ${
                      pushSubscribedHere && pushEnv.permission === 'granted'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : pushEnv.isInIframe || pushEnv.isInAppBrowser
                          ? 'text-amber-600 dark:text-amber-400'
                          : pushEnv.permission === 'denied'
                            ? 'text-rose-600 dark:text-rose-400'
                            : pushEnv.permission === 'granted'
                              ? 'text-sky-600 dark:text-sky-400'
                              : 'text-slate-500 dark:text-stone-400'
                    }`}
                  >
                    {pushSubscribedHere && pushEnv.permission === 'granted'
                      ? 'Attivo'
                      : pushEnv.isInIframe
                        ? 'Apri fuori dal riquadro'
                        : pushEnv.isInAppBrowser
                          ? 'Apri in Chrome'
                          : pushEnv.permission === 'denied'
                            ? pushEnv.isAndroid
                              ? 'Bloccato su Android'
                              : 'Bloccato dal browser'
                            : pushEnv.permission === 'granted'
                              ? 'Permesso OK'
                              : 'Da attivare'}
                  </span>
                </div>

                {pushEnv.isInIframe ? (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
                    <p>
                      Stai usando l&apos;app dentro un riquadro incorporato: Android blocca la richiesta di permesso delle notifiche in questa vista.
                    </p>
                    {typeof window !== 'undefined' && (
                      <a
                        href={window.location.href}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-amber-600 text-white font-semibold hover:bg-amber-700"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Apri in una scheda diretta</span>
                      </a>
                    )}
                  </div>
                ) : pushEnv.isInAppBrowser ? (
                  <div className="rounded-xl border border-amber-200 dark:border-amber-500/30 bg-amber-50/80 dark:bg-amber-950/30 p-2.5 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
                    Hai aperto My Home dentro <strong>{pushEnv.inAppBrowserLabel}</strong>. Tocca i tre puntini (<strong>⋮</strong>) in alto e scegli <strong>Apri in Chrome</strong>, poi attiva le notifiche da lì.
                  </div>
                ) : pushEnv.permission === 'denied' ? (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/80 dark:bg-rose-950/30 p-2.5 text-[11px] text-rose-900 dark:text-rose-200 space-y-1.5 leading-relaxed">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {pushEnv.isAndroid
                          ? 'Come sbloccare le notifiche su Android in 2 tocchi:'
                          : 'Notifiche bloccate sul browser:'}
                      </span>
                    </div>
                    {pushEnv.isAndroid ? (
                      <ol className="list-decimal list-inside space-y-1 text-[11px]">
                        <li>
                          <strong>In Chrome / Browser:</strong> tocca l&apos;icona accanto all&apos;indirizzo (lucchetto o impostazioni) → <strong>Autorizzazioni</strong> → <strong>Notifiche</strong> → <strong>Consenti</strong>.
                        </li>
                        <li>
                          <strong>App installata / Android:</strong> tieni premuta l&apos;icona <strong>My Home</strong> (o Chrome) → <strong>Info app (ⓘ)</strong> → <strong>Notifiche</strong> → attiva <strong>Consenti notifiche</strong>.
                        </li>
                      </ol>
                    ) : (
                      <p>
                        Apri le impostazioni del sito nella barra degli indirizzi e imposta <strong>Notifiche → Consenti</strong>, poi ricarica o torna qui.
                      </p>
                    )}
                    <p className="text-[10px] opacity-85">
                      Appena attivi il permesso e torni su questa schermata, l&apos;app completa la registrazione da sola.
                    </p>
                  </div>
                ) : pushEnv.isIOS ? (
                  <p className="text-[11px] text-slate-600 dark:text-stone-400 leading-relaxed">
                    Su iPhone Safari blocca le notifiche nel browser normale: apri My Home da{' '}
                    <strong>Condividi → Aggiungi a schermata Home</strong>, apri l&apos;icona e tocca il pulsante qui sotto.
                  </p>
                ) : pushEnv.isAndroid && pushSubscribedHere && pushEnv.permission === 'granted' ? (
                  <p className="text-[11px] text-slate-600 dark:text-stone-400 leading-relaxed">
                    Notifiche push attive anche ad app chiusa. Su alcuni Android (Samsung/Xiaomi), se non arrivano a schermo spento imposta Chrome / My Home su <strong>Info app → Batteria → Senza restrizioni</strong>.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-600 dark:text-stone-400 leading-relaxed">
                    Ricevi un avviso immediato quando l&apos;altro telefono aggiunge, spunta o modifica qualcosa nella lista della spesa.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {onEnablePush && (
                    <button
                      type="button"
                      disabled={pushBusy || readOnly}
                      onClick={() => void handleTriggerEnablePush()}
                      className="flex-1 min-w-[190px] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-400 dark:text-stone-950 font-semibold whitespace-nowrap disabled:opacity-50"
                    >
                      <BellRing className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {pushBusy
                          ? 'Attivazione...'
                          : pushEnv.permission === 'denied'
                            ? 'Ho sbloccato, riprova ora'
                            : pushSubscribedHere
                              ? 'Aggiorna registrazione notifiche'
                              : 'Attiva notifiche su questo telefono'}
                      </span>
                    </button>
                  )}

                  {onSendTestPush && (
                    <button
                      type="button"
                      disabled={pushBusy || readOnly}
                      onClick={() => void handleTriggerTestPush()}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-200 font-semibold whitespace-nowrap disabled:opacity-50"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>Test</span>
                    </button>
                  )}
                </div>

                {pushFeedback && (
                  <div
                    className={`rounded-xl px-3 py-2 text-[11px] font-medium ${
                      pushFeedback.tone === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                        : pushFeedback.tone === 'info'
                          ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200'
                          : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {pushFeedback.text}
                  </div>
                )}

                {pushSubscriptions.length > 0 && (
                  <div className="pt-1 space-y-1">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400">
                      Telefoni registrati ({pushSubscriptions.length})
                    </div>
                    <div className="space-y-1">
                      {pushSubscriptions.map((sub) => (
                        <div
                          key={sub.endpoint}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border text-[11px]"
                        >
                          <span className="font-semibold text-slate-800 dark:text-stone-200 truncate">
                            {sub.actorName}
                            {sub.deviceId === effectiveDeviceId ? ' (questo telefono)' : ''}
                          </span>
                          <span className="text-slate-400 dark:text-stone-500 shrink-0 font-mono">
                            {new Date(sub.updatedAt).toLocaleDateString('it-IT')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isHouseOwner && (
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-stone-100">
                    <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Account abilitati solo per la Spesa</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-stone-400">
                    Predefiniti: mauminieri@gmail.com, dellangeloroberta@gmail.com. Puoi aggiungere altre email Google abilitate a modificare solo questa pagina:
                  </p>
                  <form onSubmit={(e) => void handleAddPartnerEmail(e)} className="flex items-center gap-2">
                    <input
                      type="email"
                      value={partnerEmailInput}
                      onChange={(e) => setPartnerEmailInput(e.target.value)}
                      placeholder="email.partner@gmail.com"
                      className="flex-1 min-h-[40px] px-3 py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-sky-500"
                    />
                    <button
                      type="submit"
                      disabled={savingPartners || !partnerEmailInput.includes('@')}
                      className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
                    >
                      Aggiungi
                    </button>
                  </form>
                  {partnerEmails.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {partnerEmails.map((em) => (
                        <span
                          key={em}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-spesa-subtle text-slate-800 dark:text-stone-200 text-[11px] font-medium"
                        >
                          <span>{em}</span>
                          <button
                            type="button"
                            disabled={savingPartners}
                            onClick={() => void handleRemovePartnerEmail(em)}
                            aria-label={`Rimuovi ${em}`}
                            className="text-slate-400 hover:text-rose-500"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {(remoteEventLog.length > 0 || cloudShoppingListState?.lastEvent) && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-stone-400">
                    Ultime modifiche ricevute
                  </div>
                  <div className="space-y-1 max-h-40 overflow-y-auto">
                    {(remoteEventLog.length > 0
                      ? remoteEventLog
                      : cloudShoppingListState?.lastEvent
                        ? [cloudShoppingListState.lastEvent]
                        : []
                    ).map((evt) => (
                      <div
                        key={evt.id}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-spesa-canvas/70 border border-slate-200/70 dark:border-spesa-border text-[11px]"
                      >
                        <span className="text-slate-800 dark:text-stone-200 truncate">
                          {formatSpesaEventSummary(evt)}
                        </span>
                        <span className="text-slate-400 dark:text-stone-500 shrink-0 font-mono">
                          {new Date(evt.at).toLocaleTimeString('it-IT', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
        </SwipeableSheet>
      )}

      {/* ==================== MODAL / BOTTOM SHEET: PESO SFUSO / PREZZO BILANCIA ==================== */}
      {weighTarget && (() => {
        const targetName =
          weighTarget.kind === 'catalog'
            ? weighTarget.item.name
            : weighTarget.kind === 'quick'
              ? weighTarget.quickItem.name
              : weighTarget.cartItem.name;
        const targetProd =
          weighTarget.kind === 'catalog'
            ? weighTarget.item
            : weighTarget.kind === 'cart'
              ? weighTarget.catalogProduct
              : undefined;
        const activeStore: SupermarketId | null = targetProd
          ? bestStoreFilter !== 'all'
            ? bestStoreFilter
            : (getBestSupermarkets(targetProd).bestIds[0] ?? null)
          : null;
        const isBulkKg = Boolean(
          targetProd &&
            (normalizeGroceryCategory(targetProd.category) === 'Frutta & Verdura' ||
              !isExplicitNonFoodName(targetProd.name)) &&
            isWeighableLooseItem(targetProd, activeStore)
        );
        const isCartPackDiscoveryMode = Boolean(
          weighTarget.kind === 'cart' &&
            targetProd &&
            !targetProd.nonFood &&
            !isBulkKg &&
            !hasExplicitCheckoutPackPrice(targetProd, activeStore)
        );
        const isWeightInputMode = Boolean(
          targetProd &&
            !targetProd.nonFood &&
            (isBulkKg ||
              (!isCartPackDiscoveryMode &&
                !hasExplicitCheckoutPackPrice(targetProd, activeStore)))
        );
        const rawStoreUnitPrice = targetProd
          ? activeStore
            ? getStorePrice(targetProd, activeStore)
            : getBestSupermarkets(targetProd).minPrice
          : null;
        const checkoutUnit = targetProd
          ? isWeightInputMode || isCartPackDiscoveryMode
            ? rawStoreUnitPrice
            : getEffectiveCheckoutUnitPrice(rawStoreUnitPrice, targetProd, activeStore)
          : null;
        const isLiq = targetProd ? isItemLiquid(targetProd) : false;
        const packLabel =
          !isWeightInputMode &&
          !isCartPackDiscoveryMode &&
          targetProd &&
          !targetProd.nonFood &&
          isDefaultMeasureUnit(targetProd.unit)
            ? formatPackWeightLabel(getStorePackKg(targetProd, activeStore), isLiq)
            : null;
        const weighCatalogVariantKey =
          weighTarget.kind === 'catalog' && weighTarget.variantToken
            ? buildVariantSelectionKey(weighTarget.item.id, weighTarget.variantToken)
            : null;
        const weighCatalogLegacyQty =
          weighTarget.kind === 'catalog' &&
          weighCatalogVariantKey &&
          !(activeVariantSelections[weighTarget.item.id]?.length)
            ? activeQuantities[weighTarget.item.id]
            : undefined;
        const existingWeighed =
          weighTarget.kind === 'catalog'
            ? activeWeighedPrices[weighTarget.item.id]
            : weighTarget.kind === 'quick'
              ? activeWeighedPrices[weighTarget.quickItem.id]
              : weighTarget.cartItem.weighedPrice;
        const hasExistingExplicitQty =
          weighTarget.kind === 'catalog'
            ? weighCatalogVariantKey
              ? activeVariantQuantities[weighCatalogVariantKey] !== undefined ||
                weighCatalogLegacyQty !== undefined
              : activeQuantities[weighTarget.item.id] !== undefined
            : weighTarget.kind === 'quick'
              ? activeQuantities[weighTarget.quickItem.id] !== undefined
              : Math.abs(weighTarget.cartItem.quantity - 1) >= 0.0005;
        const existingQty =
          weighTarget.kind === 'catalog'
            ? weighCatalogVariantKey
              ? (activeVariantQuantities[weighCatalogVariantKey] ?? weighCatalogLegacyQty ?? 1)
              : (activeQuantities[weighTarget.item.id] ?? 1)
            : weighTarget.kind === 'quick'
              ? (activeQuantities[weighTarget.quickItem.id] ?? 1)
              : weighTarget.cartItem.quantity;
        const existingPieceCount =
          weighTarget.kind === 'catalog'
            ? activePieceCounts[weighTarget.item.id]
            : weighTarget.kind === 'quick'
              ? activePieceCounts[weighTarget.quickItem.id]
              : weighTarget.cartItem.pieceCount;

        const parsePositiveDec = (raw: string): number | null => {
          const clean = raw.trim().replace(',', '.').replace(/[^0-9.]/g, '');
          if (!clean) return null;
          const v = Number.parseFloat(clean);
          return Number.isFinite(v) && v > 0 ? v : null;
        };
        const parsePositivePrice = (raw: string): number | null => {
          const clean = normalizeLeadingZeroPriceText(raw).replace(/[^0-9.]/g, '');
          const normalized = /^0\d+$/.test(clean) ? `0.${clean.slice(1)}` : clean;
          if (!normalized) return null;
          const v = Number.parseFloat(normalized);
          return Number.isFinite(v) && v > 0 ? v : null;
        };
        const parsePositiveCount = (raw: string): number | null => {
          const clean = raw.trim().replace(/[^0-9]/g, '');
          if (!clean) return null;
          const n = Number.parseInt(clean, 10);
          return Number.isFinite(n) && n >= 1 ? Math.min(99, n) : null;
        };
        const parsedPrice = parsePositivePrice(weighPriceInput);
        const parsedQty = isWeightInputMode
          ? parseSmartMeasureToBaseUnit(weighQtyInput)
          : parsePositiveDec(weighQtyInput);
        const parsedCount = parsePositiveCount(weighCountInput);

        const estWeightFromPrice =
          parsedPrice !== null && rawStoreUnitPrice !== null && rawStoreUnitPrice > 0 && (isWeightInputMode || isLiq)
            ? Math.round((parsedPrice / rawStoreUnitPrice) * 1000)
            : null;

        const targetRef: { kind: 'catalog' | 'quick' | 'cart'; id: string } =
          weighTarget.kind === 'catalog'
            ? { kind: 'catalog', id: weighTarget.item.id }
            : weighTarget.kind === 'quick'
              ? { kind: 'quick', id: weighTarget.quickItem.id }
              : { kind: 'cart', id: weighTarget.cartItem.id };

        const isCatalogModal = weighTarget.kind === 'catalog';
        const isCartUnitPriceMode =
          weighTarget.kind === 'cart' && !isWeightInputMode && !isCartPackDiscoveryMode;
        const hasExistingArticlePiecePrice = Boolean(
          targetProd &&
            hasExplicitCheckoutPackPrice(targetProd, activeStore) &&
            checkoutUnit !== null
        );
        const discoveryTargetStore: SupermarketId =
          bestStoreFilter !== 'all'
            ? bestStoreFilter
            : (activeStore ??
              (targetProd ? getBestSupermarkets(targetProd).bestIds[0] : null) ??
              'ins');
        const discoveryStoreKgPrice =
          (isCartPackDiscoveryMode || isCartUnitPriceMode) && targetProd
            ? getStorePrice(targetProd, discoveryTargetStore)
            : null;
        const discoveryComputedPackKg =
          (isCartPackDiscoveryMode || (isCartUnitPriceMode && weighSaveToArticle)) &&
          targetProd &&
          !targetProd.nonFood &&
          isDefaultMeasureUnit(targetProd.unit) &&
          parsedPrice !== null &&
          discoveryStoreKgPrice !== null &&
          discoveryStoreKgPrice > 0
            ? findBestPackKgForPrice(parsedPrice, discoveryStoreKgPrice)
            : null;
        const discoveryPackLabel =
          discoveryComputedPackKg !== null
            ? formatPackWeightLabel(discoveryComputedPackKg, isLiq)
            : null;

        const defaultCatalogCount = Boolean(
          isCatalogModal &&
            targetProd &&
            shouldDefaultCatalogQuantoToPieceCount(targetProd, activeStore)
        );
        const preferCountAutofocus = Boolean(
          existingPieceCount ||
            (!hasExistingExplicitQty && existingWeighed === undefined && defaultCatalogCount)
        );

        const handleApplyWeighModal = async (e: React.FormEvent) => {
          e.preventDefault();
          if (readOnly || weighSaving) return;
          if (isCatalogModal) {
            const catalogVarTok =
              weighTarget.kind === 'catalog' ? weighTarget.variantToken : undefined;
            if (parsedCount !== null) {
              setItemPieceCount(targetRef.id, parsedCount);
            } else if (catalogVarTok) {
              if (parsedQty !== null) {
                setVariantQuantity(targetRef.id, catalogVarTok, parsedQty, true);
              } else {
                setVariantQuantity(targetRef.id, catalogVarTok, 1, false);
              }
            } else if (parsedQty !== null) {
              setItemQuantity(targetRef.id, parsedQty, true);
            } else {
              setItemQuantity(targetRef.id, 1, false);
            }
            triggerHaptic('success');
            setWeighTarget(null);
            return;
          }
          if ((isCartPackDiscoveryMode || isCartUnitPriceMode) && targetProd) {
            const nextQty =
              parsedQty !== null && parsedQty > 0
                ? Math.min(99, parsedQty)
                : (existingPieceCount ?? existingQty);
            if (parsedPrice === null) {
              if (isCartPackDiscoveryMode) {
                const cleanCount = Math.max(1, Math.min(99, Math.round(nextQty)));
                updateLocalList((prev) => ({
                  ids: prev.ids,
                  quickItems: prev.quickItems,
                  cartItems: (prev.cartItems || []).map((c) => {
                    if (c.id !== targetRef.id) return c;
                    const { weighedPrice: _w, tempUnitPrice: _t, ...rest } = c;
                    return { ...rest, quantity: 1, pieceCount: cleanCount };
                  }),
                }));
              } else {
                setCartItemTemporaryOffer(targetRef.id, {
                  quantity: nextQty,
                  tempUnitPrice: null,
                });
              }
              triggerHaptic('success');
              setWeighTarget(null);
              return;
            }

            const roundedSinglePrice = Math.min(999.99, Math.round(parsedPrice * 100) / 100);
            if (weighSaveToArticle) {
              const { id: _prodId, ...baseProd } = targetProd;
              let updatedPayload: Omit<GroceryProduct, 'id'> | null = null;
              let tempFallbackPrice: number | null = null;
              let savedNotice = `${targetProd.name}: salvato ${formatPriceEur(roundedSinglePrice)}/pz`;

              if (targetProd.nonFood || !isDefaultMeasureUnit(targetProd.unit)) {
                const hasAnyCoreStorePrice =
                  targetProd.priceIns !== null ||
                  targetProd.priceMd !== null ||
                  targetProd.priceConad !== null;
                if (
                  targetProd.nonFood &&
                  bestStoreFilter === 'all' &&
                  !hasAnyCoreStorePrice &&
                  targetProd.buyPlace &&
                  targetProd.buyPlace.toLowerCase() !== 'dove capita'
                ) {
                  const targetPlaceName = targetProd.buyPlace.trim();
                  const targetPlaceKey = targetPlaceName.toLowerCase();
                  const existingPlaces = (baseProd.placePrices || []).filter(
                    (pp) => pp.place.trim().toLowerCase() !== targetPlaceKey
                  );
                  updatedPayload = {
                    ...baseProd,
                    pricePlace: roundedSinglePrice,
                    placePrices: [
                      ...existingPlaces,
                      { place: targetPlaceName, price: roundedSinglePrice },
                    ],
                  };
                  savedNotice = `${targetProd.name}: salvato ${formatPriceEur(roundedSinglePrice)} (${targetPlaceName})`;
                } else {
                  updatedPayload = {
                    ...baseProd,
                    priceIns:
                      discoveryTargetStore === 'ins' ? roundedSinglePrice : baseProd.priceIns,
                    priceMd:
                      discoveryTargetStore === 'md' ? roundedSinglePrice : baseProd.priceMd,
                    priceConad:
                      discoveryTargetStore === 'conad'
                        ? roundedSinglePrice
                        : baseProd.priceConad,
                  };
                  savedNotice = `${targetProd.name}: salvato ${formatPriceEur(roundedSinglePrice)} (${SUPERMARKET_META[discoveryTargetStore].label})`;
                }
              } else if (discoveryStoreKgPrice !== null && discoveryStoreKgPrice > 0) {
                const computedKg = findBestPackKgForPrice(
                  roundedSinglePrice,
                  discoveryStoreKgPrice
                );
                if (computedKg !== null) {
                  const seededMap: Partial<Record<SupermarketId, number>> = {
                    ...(targetProd.packKgByStore || {}),
                  };
                  if (!targetProd.packKgByStore && targetProd.packKg) {
                    for (const sid of ['ins', 'md', 'conad'] as SupermarketId[]) {
                      if (sid !== discoveryTargetStore && getStorePrice(targetProd, sid) !== null) {
                        seededMap[sid] = targetProd.packKg;
                      }
                    }
                  }
                  seededMap[discoveryTargetStore] = computedKg;
                  const cleanMap = sanitizePackKgByStore(seededMap);
                  const vals = cleanMap
                    ? (['ins', 'md', 'conad'] as SupermarketId[])
                        .map((sid) => cleanMap[sid])
                        .filter((v): v is number => v !== undefined)
                    : [];
                  const allThreeSamePack = vals.length === 3 && new Set(vals).size === 1;
                  const nextPackKg = allThreeSamePack ? vals[0] : undefined;
                  const nextPackByStore = !allThreeSamePack ? cleanMap : undefined;

                  const { packKg: _oldP, packKgByStore: _oldMap, ...restProd } = baseProd;
                  updatedPayload = {
                    ...restProd,
                    ...(nextPackKg !== undefined ? { packKg: nextPackKg } : {}),
                    ...(nextPackByStore ? { packKgByStore: nextPackByStore } : {}),
                  };
                  const resultingUnit = getEffectiveCheckoutUnitPrice(
                    discoveryStoreKgPrice,
                    updatedPayload,
                    discoveryTargetStore
                  );
                  if (
                    resultingUnit === null ||
                    Math.abs(resultingUnit - roundedSinglePrice) >= 0.005
                  ) {
                    tempFallbackPrice = roundedSinglePrice;
                  }
                  const computedLabel = formatPackWeightLabel(computedKg, isLiq);
                  savedNotice = `${targetProd.name}: salvato ${formatPriceEur(roundedSinglePrice)}/pz (${SUPERMARKET_META[discoveryTargetStore].label}${computedLabel ? ` · ${computedLabel}` : ''})`;
                } else {
                  tempFallbackPrice = roundedSinglePrice;
                }
              } else {
                const anyStoreHasPrice =
                  targetProd.priceIns !== null ||
                  targetProd.priceMd !== null ||
                  targetProd.priceConad !== null;
                if (!anyStoreHasPrice) {
                  const { packKg: _oldP, packKgByStore: _oldMap, ...restProd } = baseProd;
                  updatedPayload = {
                    ...restProd,
                    unit: 'al pezzo',
                    priceIns:
                      discoveryTargetStore === 'ins' ? roundedSinglePrice : baseProd.priceIns,
                    priceMd:
                      discoveryTargetStore === 'md' ? roundedSinglePrice : baseProd.priceMd,
                    priceConad:
                      discoveryTargetStore === 'conad'
                        ? roundedSinglePrice
                        : baseProd.priceConad,
                  };
                } else {
                  const knownPack =
                    targetProd.packKg ??
                    (['ins', 'md', 'conad'] as SupermarketId[])
                      .map((sid) => getStorePackKg(targetProd, sid))
                      .find((v): v is number => v !== null) ??
                    null;
                  if (knownPack !== null && knownPack > 0) {
                    const inferredKg = Math.round((roundedSinglePrice / knownPack) * 100) / 100;
                    const seededMap: Partial<Record<SupermarketId, number>> = {
                      ...(targetProd.packKgByStore || {}),
                    };
                    if (!targetProd.packKgByStore && targetProd.packKg) {
                      for (const sid of ['ins', 'md', 'conad'] as SupermarketId[]) {
                        if (getStorePrice(targetProd, sid) !== null) {
                          seededMap[sid] = targetProd.packKg;
                        }
                      }
                    }
                    seededMap[discoveryTargetStore] = knownPack;
                    const cleanMap = sanitizePackKgByStore(seededMap);
                    const { packKg: _oldP, packKgByStore: _oldMap, ...restProd } = baseProd;
                    updatedPayload = {
                      ...restProd,
                      priceIns: discoveryTargetStore === 'ins' ? inferredKg : baseProd.priceIns,
                      priceMd: discoveryTargetStore === 'md' ? inferredKg : baseProd.priceMd,
                      priceConad:
                        discoveryTargetStore === 'conad' ? inferredKg : baseProd.priceConad,
                      ...(cleanMap ? { packKgByStore: cleanMap } : {}),
                    };
                    const resultingUnit = getEffectiveCheckoutUnitPrice(
                      inferredKg,
                      updatedPayload,
                      discoveryTargetStore
                    );
                    if (
                      resultingUnit === null ||
                      Math.abs(resultingUnit - roundedSinglePrice) >= 0.005
                    ) {
                      tempFallbackPrice = roundedSinglePrice;
                    }
                  } else {
                    tempFallbackPrice = roundedSinglePrice;
                    savedNotice = `Applicato al carrello · aggiungi €/kg per ${SUPERMARKET_META[discoveryTargetStore].label} per salvarlo`;
                  }
                }
              }

              if (updatedPayload) {
                setWeighSaving(true);
                try {
                  await onUpdateProduct(targetProd.id, updatedPayload);
                  setCartItemTemporaryOffer(targetRef.id, {
                    quantity: nextQty,
                    tempUnitPrice: tempFallbackPrice,
                  });
                  notifyQuick(savedNotice);
                  triggerHaptic('success');
                  setWeighTarget(null);
                } catch {
                  setCartItemTemporaryOffer(targetRef.id, {
                    quantity: nextQty,
                    tempUnitPrice: roundedSinglePrice,
                  });
                  notifyQuick('Applicato solo al carrello · errore salvataggio articolo');
                  setWeighTarget(null);
                } finally {
                  setWeighSaving(false);
                }
                return;
              }

              setCartItemTemporaryOffer(targetRef.id, {
                quantity: nextQty,
                tempUnitPrice: tempFallbackPrice ?? roundedSinglePrice,
              });
              notifyQuick(savedNotice);
              triggerHaptic('success');
              setWeighTarget(null);
              return;
            }

            const matchesCatalog =
              checkoutUnit !== null &&
              Math.abs(roundedSinglePrice - checkoutUnit) < 0.005;
            setCartItemTemporaryOffer(targetRef.id, {
              quantity: nextQty,
              tempUnitPrice: matchesCatalog ? null : roundedSinglePrice,
            });
            triggerHaptic('success');
            setWeighTarget(null);
            return;
          }
          if (isCartUnitPriceMode) {
            const nextQty =
              parsedQty !== null && parsedQty > 0 ? Math.min(99, parsedQty) : existingQty;
            const matchesCatalog =
              parsedPrice !== null &&
              checkoutUnit !== null &&
              Math.abs(parsedPrice - checkoutUnit) < 0.005;
            setCartItemTemporaryOffer(targetRef.id, {
              quantity: nextQty,
              tempUnitPrice:
                parsedPrice === null || matchesCatalog ? null : parsedPrice,
            });
            triggerHaptic('success');
            setWeighTarget(null);
            return;
          }
          if (
            (weighLastEdited === 'price' && parsedPrice !== null) ||
            (parsedPrice !== null && parsedQty === null)
          ) {
            setItemWeighedPrice(targetRef, parsedPrice);
          } else if (parsedQty !== null) {
            if (weighTarget.kind === 'cart') {
              if (
                isWeightInputMode &&
                Math.abs(parsedQty - 1) < 0.0005 &&
                rawStoreUnitPrice !== null
              ) {
                setItemWeighedPrice(targetRef, Math.round(rawStoreUnitPrice * 100) / 100);
              } else {
                setCartItemQuantity(weighTarget.cartItem.id, parsedQty);
              }
            } else {
              setItemQuantity(targetRef.id, parsedQty, isWeightInputMode);
            }
          } else {
            setItemWeighedPrice(targetRef, null);
            if (weighTarget.kind === 'cart') {
              setCartItemQuantity(weighTarget.cartItem.id, 1);
            } else {
              setItemQuantity(targetRef.id, 1);
            }
          }
          triggerHaptic('success');
          setWeighTarget(null);
        };

        const handleResetWeigh = () => {
          if (readOnly || weighSaving) return;
          if ((isCartUnitPriceMode || isCartPackDiscoveryMode) && weighTarget.kind === 'cart') {
            setCartItemTemporaryOffer(weighTarget.cartItem.id, {
              quantity: weighTarget.cartItem.quantity || 1,
              tempUnitPrice: null,
            });
          } else {
            setItemWeighedPrice(targetRef, null);
            if (weighTarget.kind === 'cart') {
              setCartItemQuantity(weighTarget.cartItem.id, 1);
            } else {
              setItemQuantity(targetRef.id, 1, false);
            }
          }
          triggerHaptic('light');
          setWeighTarget(null);
        };

        const hasCustomization =
          existingWeighed !== undefined ||
          (weighTarget.kind === 'cart' && weighTarget.cartItem.tempUnitPrice !== undefined) ||
          hasExistingExplicitQty ||
          existingPieceCount !== undefined;

        const cartPreviewQty = isCartPackDiscoveryMode
          ? parsedQty !== null && parsedQty > 0
            ? parsedQty
            : (existingPieceCount ?? existingQty)
          : isCartUnitPriceMode && parsedQty !== null && parsedQty > 0
            ? parsedQty
            : existingQty;
        const cartPreviewUnit = isCartPackDiscoveryMode
          ? (parsedPrice ??
            (weighTarget.kind === 'cart' ? (weighTarget.cartItem.tempUnitPrice ?? null) : null))
          : isCartUnitPriceMode && parsedPrice !== null
            ? parsedPrice
            : checkoutUnit;
        const cartPreviewLineTotal =
          cartPreviewUnit !== null ? Math.round(cartPreviewUnit * cartPreviewQty * 100) / 100 : null;

        return (
          <SwipeableSheet
            portal
            mobileBreakpoint="sm"
            onDismiss={() => {
              if (!weighSaving) setWeighTarget(null);
            }}
            ariaLabel={
              isCatalogModal
                ? `Quanti kili per ${targetName}`
                : isCartPackDiscoveryMode
                  ? `Prezzo singolo pezzo per ${targetName}`
                  : isCartUnitPriceMode
                    ? `Prezzo in offerta per ${targetName}`
                    : `Peso o importo per ${targetName}`
            }
            backdropClassName="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-stone-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-3.5 animate-sheet-slide-up"
          >
            <div className="w-10 h-1 bg-slate-300 dark:bg-spesa-control rounded-full mx-auto -mt-1 sm:hidden" />
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center shrink-0">
                  {isCartUnitPriceMode || isCartPackDiscoveryMode ? (
                    <Euro className="w-4 h-4" />
                  ) : (
                    <Scale className="w-4 h-4" />
                  )}
                </span>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-stone-100 truncate">
                    {targetName}
                  </h3>
                  <p className="text-[11px] font-sans tabular-nums text-slate-500 dark:text-stone-400 truncate">
                    {isCartPackDiscoveryMode
                      ? discoveryStoreKgPrice !== null
                        ? `${SUPERMARKET_META[discoveryTargetStore].label}: ${formatPriceEur(discoveryStoreKgPrice)}${isLiq ? '/L' : '/kg'} · Prezzo 1 pz`
                        : `${SUPERMARKET_META[discoveryTargetStore].label} · Prezzo al pezzo vuoto`
                      : isCartUnitPriceMode
                        ? checkoutUnit !== null
                          ? `${SUPERMARKET_META[discoveryTargetStore].label}: ${formatPriceEur(checkoutUnit)}/pz · ${
                              weighSaveToArticle ? 'Aggiorna articolo' : 'In offerta (solo carrello)'
                            }`
                          : `${SUPERMARKET_META[discoveryTargetStore].label} · Prezzo al pezzo vuoto`
                        : checkoutUnit !== null
                          ? packLabel
                            ? `Conf. ${packLabel} · ${formatPriceEur(checkoutUnit)}`
                            : `${formatPriceEur(rawStoreUnitPrice ?? checkoutUnit)}${isLiq ? '/L' : isWeightInputMode ? '/kg' : '/pz'}${
                                isCatalogModal && parsedQty !== null
                                  ? ` · ≈ ${formatPriceEur(parsedQty * (rawStoreUnitPrice ?? checkoutUnit))}`
                                  : ''
                              }`
                          : isCatalogModal
                            ? 'Inserisci peso, volume o quantità'
                            : 'Inserisci il peso o l’importo pagato'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={weighSaving}
                onClick={() => setWeighTarget(null)}
                aria-label="Chiudi scheda prezzo"
                className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] -mr-1 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-subtle transition-colors disabled:opacity-50"
              >
                <X className="w-5 h-5 sm:w-4 sm:h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleApplyWeighModal(e)} className="space-y-3">
              {isCatalogModal ? (
                isWeightInputMode ? (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label
                          htmlFor="weigh-qty-input"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300"
                        >
                          {isLiq ? 'Volume (ml o L)' : 'Peso (g o kg)'}
                        </label>
                        <input
                          ref={weighQtyInputRef}
                          id="weigh-qty-input"
                          type="text"
                          inputMode="decimal"
                          autoFocus={!preferCountAutofocus}
                          value={weighQtyInput}
                          onChange={(e) => {
                            const nextVal = e.target.value;
                            setWeighQtyInput(nextVal);
                            if (nextVal.trim()) {
                              setWeighCountInput('');
                            }
                            setWeighLastEdited('qty');
                          }}
                          placeholder={isLiq ? 'es. 500 o 1' : 'es. 500 o 1'}
                          className={`w-full min-h-[46px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm font-sans tabular-nums font-bold rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none transition-colors ${
                            weighQtyInput.trim()
                              ? 'bg-white dark:bg-spesa-card border border-emerald-500 ring-2 ring-emerald-500/15'
                              : 'bg-slate-50 dark:bg-spesa-subtle/70 border border-slate-200 dark:border-spesa-border-strong focus:bg-white dark:focus:bg-spesa-card focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                          }`}
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="weigh-count-input"
                          className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300"
                        >
                          Quantità (pz)
                        </label>
                        <input
                          ref={weighCountInputRef}
                          id="weigh-count-input"
                          type="text"
                          inputMode="numeric"
                          autoFocus={preferCountAutofocus}
                          value={weighCountInput}
                          onChange={(e) => {
                            const nextVal = e.target.value.replace(/[^0-9]/g, '');
                            setWeighCountInput(nextVal);
                            if (nextVal.trim()) {
                              setWeighQtyInput('');
                            }
                            setWeighLastEdited('qty');
                          }}
                          placeholder="es. 4"
                          className={`w-full min-h-[46px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm font-sans tabular-nums font-bold rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none transition-colors ${
                            weighCountInput.trim()
                              ? 'bg-white dark:bg-spesa-card border border-emerald-500 ring-2 ring-emerald-500/15'
                              : 'bg-slate-50 dark:bg-spesa-subtle/70 border border-slate-200 dark:border-spesa-border-strong focus:bg-white dark:focus:bg-spesa-card focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15'
                          }`}
                        />
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-stone-400">
                      Inserisci {isLiq ? 'i ml/litri' : 'i grammi/kg'} oppure quanti pezzi vuoi (es. 4 pezzi).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label
                      htmlFor="weigh-count-input"
                      className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300"
                    >
                      Quantità (pz)
                    </label>
                    <input
                      ref={weighCountInputRef}
                      id="weigh-count-input"
                      type="text"
                      inputMode="numeric"
                      autoFocus
                      value={weighCountInput}
                      onChange={(e) => {
                        setWeighCountInput(e.target.value.replace(/[^0-9]/g, ''));
                        setWeighLastEdited('qty');
                      }}
                      placeholder="es. 4"
                      className="w-full min-h-[46px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm font-sans tabular-nums font-bold bg-slate-50 dark:bg-spesa-subtle/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-emerald-500"
                    />
                  </div>
                )
              ) : weighTarget.kind !== 'quick' ? (
                <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="weigh-qty-input"
                      className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300"
                    >
                      {isWeightInputMode ? (isLiq ? 'Volume (ml o L)' : 'Peso (g o kg)') : 'Quantità (pz)'}
                    </label>
                    <input
                      ref={weighQtyInputRef}
                      id="weigh-qty-input"
                      type="text"
                      inputMode="decimal"
                      autoFocus={weighTarget.kind !== 'cart'}
                      value={weighQtyInput}
                      onChange={(e) => {
                        const nextVal = e.target.value;
                        setWeighQtyInput(nextVal);
                        setWeighLastEdited('qty');
                        if (!isCartUnitPriceMode && !isCartPackDiscoveryMode) {
                          const nextQty = isWeightInputMode
                            ? parseSmartMeasureToBaseUnit(nextVal)
                            : parsePositiveDec(nextVal);
                          if (nextQty !== null && checkoutUnit !== null) {
                            setWeighPriceInput((nextQty * checkoutUnit).toFixed(2));
                          } else {
                            setWeighPriceInput('');
                          }
                        }
                      }}
                      placeholder={
                        isWeightInputMode ? (isLiq ? 'ml / L (es. 500 o 1)' : 'g / kg (es. 500 o 1)') : '1'
                      }
                      className={`w-full min-h-[46px] sm:min-h-[42px] px-3 py-2 text-base sm:text-sm font-sans tabular-nums font-bold rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none transition-colors ${
                        weighQtyInput.trim() && weighLastEdited === 'qty'
                          ? 'bg-white dark:bg-spesa-card border border-emerald-500 ring-2 ring-emerald-500/15'
                          : 'bg-slate-50 dark:bg-spesa-subtle/70 border border-slate-200 dark:border-spesa-border-strong focus:bg-white dark:focus:bg-spesa-card focus:border-emerald-500'
                      }`}
                    />
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="weigh-price-input"
                      className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300"
                    >
                      {isCartPackDiscoveryMode || isCartUnitPriceMode
                        ? 'Prezzo 1 pz (€)'
                        : 'Prezzo (€)'}
                    </label>
                    <div className="relative">
                      <Euro className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        ref={weighPriceInputRef}
                        id="weigh-price-input"
                        type="text"
                        inputMode="decimal"
                        autoFocus={weighTarget.kind === 'cart'}
                        value={weighPriceInput}
                        onFocus={(e) => {
                          e.currentTarget.select();
                        }}
                        onBlur={() => {
                          const normalized = normalizeLeadingZeroPriceText(weighPriceInput);
                          if (normalized && normalized !== weighPriceInput.trim() && /^0\.\d+$/.test(normalized)) {
                            setWeighPriceInput(normalized);
                          }
                        }}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          setWeighPriceInput(nextVal);
                          setWeighLastEdited('price');
                          if (!isCartUnitPriceMode && !isCartPackDiscoveryMode) {
                            const nextPrice = parsePositivePrice(nextVal);
                            if (
                              nextPrice !== null &&
                              rawStoreUnitPrice !== null &&
                              rawStoreUnitPrice > 0 &&
                              isWeightInputMode
                            ) {
                              setWeighQtyInput(
                                formatWeightInputFromKg(nextPrice / rawStoreUnitPrice, isLiq)
                              );
                            } else if (
                              !isWeightInputMode &&
                              nextPrice !== null &&
                              checkoutUnit !== null &&
                              checkoutUnit > 0
                            ) {
                              const ratio = nextPrice / checkoutUnit;
                              if (
                                ratio >= 0.99 &&
                                Math.abs(ratio - Math.round(ratio)) < 0.02
                              ) {
                                setWeighQtyInput(String(Math.round(ratio)));
                              }
                            } else if (isWeightInputMode) {
                              setWeighQtyInput('');
                            }
                          }
                        }}
                        placeholder="0.00"
                        className={`w-full min-h-[46px] sm:min-h-[42px] pl-8 pr-3 py-2 text-base sm:text-sm font-sans tabular-nums font-bold rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none transition-colors ${
                          weighPriceInput.trim() && weighLastEdited === 'price'
                            ? 'bg-white dark:bg-spesa-card border border-emerald-500 ring-2 ring-emerald-500/15'
                            : 'bg-slate-50 dark:bg-spesa-subtle/70 border border-slate-200 dark:border-spesa-border-strong focus:bg-white dark:focus:bg-spesa-card focus:border-emerald-500'
                        }`}
                      />
                    </div>
                    {!isWeightInputMode &&
                      !isCartUnitPriceMode &&
                      !isCartPackDiscoveryMode &&
                      isLiq &&
                      estWeightFromPrice !== null &&
                      estWeightFromPrice > 0 && (
                        <div className="text-[11px] font-sans tabular-nums font-medium text-slate-500 dark:text-stone-400 px-0.5">
                          ≈{' '}
                          {estWeightFromPrice >= 1000
                            ? `${(estWeightFromPrice / 1000).toFixed(2)} L`
                            : `${estWeightFromPrice} ml`}
                        </div>
                      )}
                  </div>
                </div>
                {(isCartPackDiscoveryMode || isCartUnitPriceMode) && targetProd ? (
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={weighSaveToArticle}
                    onClick={() => {
                      triggerHaptic('selection');
                      setWeighSaveToArticle((prev) => !prev);
                    }}
                    className={`w-full rounded-2xl border px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-all active:scale-[0.99] select-none ${
                      weighSaveToArticle
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/35 border-emerald-300/90 dark:border-emerald-500/40 shadow-xs'
                        : 'bg-slate-50/90 dark:bg-spesa-subtle/60 border-slate-200 dark:border-spesa-border-strong/80 hover:border-slate-300 dark:hover:border-spesa-border-focus'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-[20px] h-[20px] rounded-[7px] inline-flex items-center justify-center border transition-all shrink-0 ${
                          weighSaveToArticle
                            ? 'bg-emerald-600 dark:bg-emerald-500 border-emerald-600 dark:border-emerald-400 text-white shadow-sm shadow-emerald-600/25'
                            : 'bg-white dark:bg-spesa-card border-slate-300 dark:border-spesa-border-focus text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-[12px] font-semibold leading-tight truncate ${
                            weighSaveToArticle
                              ? 'text-emerald-950 dark:text-emerald-100'
                              : 'text-slate-700 dark:text-stone-200'
                          }`}
                        >
                          Salva su {SUPERMARKET_META[discoveryTargetStore].label}
                          {discoveryPackLabel ? ` · ${discoveryPackLabel}` : ''}
                        </div>
                        <div
                          className={`text-[10.5px] leading-tight mt-0.5 truncate ${
                            weighSaveToArticle
                              ? 'text-emerald-700 dark:text-emerald-300/90'
                              : 'text-slate-500 dark:text-stone-400'
                          }`}
                        >
                          {weighSaveToArticle
                            ? !hasExistingArticlePiecePrice
                              ? 'Automatico · prezzo al pezzo vuoto'
                              : 'Aggiorna anche il prezzo in catalogo'
                            : 'In offerta · solo per questo carrello'}
                        </div>
                      </div>
                    </div>
                    {cartPreviewLineTotal !== null && (
                      <span
                        className={`px-2 py-1 rounded-lg text-[11px] font-sans tabular-nums font-bold shrink-0 ${
                          weighSaveToArticle
                            ? 'bg-white/80 dark:bg-emerald-900/45 text-emerald-950 dark:text-emerald-100 border border-emerald-200/80 dark:border-emerald-500/30'
                            : 'bg-white dark:bg-spesa-card text-slate-700 dark:text-stone-200 border border-slate-200/80 dark:border-spesa-border-strong'
                        }`}
                      >
                        Tot. {formatPriceEur(cartPreviewLineTotal)}
                      </span>
                    )}
                  </button>
                ) : isCartUnitPriceMode ? (
                  <div className="rounded-2xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-500/30 px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                    <span className="text-amber-900 dark:text-amber-200 truncate">
                      In offerta · solo per questo carrello
                    </span>
                    {cartPreviewLineTotal !== null && (
                      <span className="font-sans tabular-nums font-bold text-amber-950 dark:text-amber-100 shrink-0">
                        Tot. {formatPriceEur(cartPreviewLineTotal)}
                      </span>
                    )}
                  </div>
                ) : null}
                </div>
              ) : (
                <div className="space-y-1">
                  <label
                    htmlFor="weigh-price-input"
                    className="block text-[11px] font-semibold text-slate-600 dark:text-stone-300"
                  >
                    Prezzo pagato (€)
                  </label>
                  <div className="relative">
                    <Euro className="w-4 h-4 text-slate-400 dark:text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={weighPriceInputRef}
                      id="weigh-price-input"
                      type="text"
                      inputMode="decimal"
                      autoFocus
                      value={weighPriceInput}
                      onBlur={() => {
                        const normalized = normalizeLeadingZeroPriceText(weighPriceInput);
                        if (normalized && normalized !== weighPriceInput.trim() && /^0\.\d+$/.test(normalized)) {
                          setWeighPriceInput(normalized);
                        }
                      }}
                      onChange={(e) => {
                        setWeighPriceInput(e.target.value);
                        setWeighLastEdited('price');
                      }}
                      placeholder="0.00"
                      className="w-full min-h-[46px] sm:min-h-[42px] pl-9 pr-3 py-2 text-base sm:text-sm font-sans tabular-nums font-bold bg-slate-50 dark:bg-spesa-subtle/70 border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 placeholder:font-normal focus:outline-none focus:bg-white dark:focus:bg-spesa-card focus:border-emerald-500"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-2.5 border-t border-slate-100 dark:border-spesa-border">
                {hasCustomization && (
                  <button
                    type="button"
                    disabled={weighSaving}
                    onClick={handleResetWeigh}
                    className="flex-1 min-h-[46px] sm:min-h-[40px] px-3.5 py-2 rounded-xl text-sm sm:text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 transition-colors disabled:opacity-50"
                  >
                    Ripristina
                  </button>
                )}
                <button
                  type="submit"
                  disabled={weighSaving}
                  className="flex-1 min-h-[46px] sm:min-h-[40px] px-4 py-2 rounded-xl text-sm sm:text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 dark:hover:bg-emerald-400 transition-colors disabled:opacity-60"
                >
                  {weighSaving ? 'Salvataggio...' : 'Applica'}
                </button>
              </div>
            </form>
          </SwipeableSheet>
        );
      })()}
      {desktopFlightPortal}
    </div>
  );
}
