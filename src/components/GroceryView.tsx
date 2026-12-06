import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Award,
  Bell,
  BellRing,
  Camera,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Euro,
  ExternalLink,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShoppingBasket,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  Trash2,
  TrendingDown,
  UserPlus,
  Utensils,
  X,
  ZoomIn,
} from 'lucide-react';
import { GroceryPlacePrice, GroceryProduct, SupermarketId } from '../types/home';
import {
  getGroceryPlacePrices,
  GROCERY_CATEGORIES,
  GroceryShoppingListCloudState,
  mergeGroceryStatMaps,
  normalizeGroceryCategory,
  QuickGroceryItem,
  sanitizeGroceryPlacePrices,
  sanitizeGroceryStatMap,
  sanitizeQuickGroceryItems,
  sanitizeShoppingListIds,
  SpesaCloudEvent,
} from '../utils/carGroceryStore';
import { compressGroceryPhotoToDataUrl } from '../utils/groceryPhoto';
import {
  areGroceryNamesEquivalent,
  formatGroceryProductName,
  inferGroceryCategory,
  inferNonFoodDefaults,
  runSmartGrocerySearch,
  SmartSuggestionItem,
} from '../utils/grocerySmartSearch';
import { triggerHaptic } from '../utils/haptics';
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
import { GroceryMobileView } from './GroceryMobileView';
import {
  GroceryPhotoLightbox,
  GroceryPhotoPreviewTarget,
} from './GroceryPhotoLightbox';
import { GroceryProductArt } from './GroceryProductArt';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';

export interface RecentRemovedGroceryEntry {
  entryId: string;
  kind: 'catalog' | 'quick';
  productId?: string;
  quickItem?: QuickGroceryItem;
  name: string;
  category: string;
  removedAt: number;
}

export type GroceryPriceFilterMode = 'all' | 'no_prices' | 'missing_any' | 'non_food';

export interface GroceryUndoBanner {
  actionId: string;
  label: string;
  entries: RecentRemovedGroceryEntry[];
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
  onSyncShoppingList?: (state: GroceryShoppingListCloudState) => Promise<void>;
  onShoppingListActivity?: () => void;
}

const GROCERY_LOCAL_LIST_STORAGE_KEY = 'myhome_grocery_list_v1';
const GROCERY_RECENT_REMOVED_KEY = 'myhome_grocery_recent_removed_v1';
const MAX_RECENT_REMOVED = 15;
const UNDO_BANNER_DURATION_MS = 7000;
const BASE_NON_FOOD_PLACES = ['Mela Rossa', 'Action', 'Ikea'] as const;

interface LocalShoppingListStorage extends GroceryShoppingListCloudState {
  seededFromLegacy?: boolean;
}

function readLocalShoppingList(): LocalShoppingListStorage {
  if (typeof window === 'undefined') {
    return {
      ids: [],
      quickItems: [],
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
        quickItem:
          obj.kind === 'quick' && obj.quickItem && typeof obj.quickItem.name === 'string'
            ? obj.quickItem
            : undefined,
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

function buildComparableShoppingListSignature(
  ids: string[],
  quickItems: QuickGroceryItem[],
  existingIds?: Set<string>
): string {
  const filteredIds =
    existingIds && existingIds.size > 0
      ? ids.filter((id) => existingIds.has(id))
      : ids;
  const cleanIds = sanitizeShoppingListIds(filteredIds).slice().sort().join('|');
  const cleanQuick = sanitizeQuickGroceryItems(quickItems)
    .map((q) => `${q.id}:${q.name}:${q.category}:${q.unit || ''}`)
    .sort()
    .join('|');
  return `${cleanIds}::${cleanQuick}`;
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
    cardTintActiveClass: 'bg-amber-50/70 dark:bg-amber-950/30',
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
    cardTintActiveClass: 'bg-sky-50/70 dark:bg-sky-950/30',
    bannerAccentClass:
      'border-sky-300 dark:border-sky-500/45 bg-sky-50/60 dark:bg-sky-950/20',
  },
  conad: {
    label: 'CONAD',
    colorClass: 'text-rose-700 dark:text-rose-300',
    badgeClass:
      'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/35',
    cardBorderActiveClass:
      'border-rose-500 dark:border-rose-400 ring-2 ring-rose-500/25 dark:ring-rose-400/25',
    cardTintActiveClass: 'bg-rose-50/70 dark:bg-rose-950/30',
    bannerAccentClass:
      'border-rose-300 dark:border-rose-500/45 bg-rose-50/60 dark:bg-rose-950/20',
  },
};

function parseOptionalPrice(raw: string): number | null {
  const cleaned = raw.trim().replace(/[€\s]/g, '').replace(',', '.');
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
  if (item.priceMd !== null) entries.push({ kind: 'super', id: 'md', label: 'MD', price: item.priceMd });
  if (item.priceConad !== null) entries.push({ kind: 'super', id: 'conad', label: 'CONAD', price: item.priceConad });

  const placePrices = item.nonFood ? getGroceryPlacePrices(item) : [];
  for (const pp of placePrices) {
    entries.push({ kind: 'place', label: pp.place, price: pp.price });
  }
  const fallbackPlaceLabel = item.nonFood
    ? placePrices[0]?.place || item.buyPlace?.trim() || 'Dove capita'
    : null;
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
  return `${val.toFixed(2).replace('.', ',')} €`;
}

function isDefaultKgUnit(unit?: string | null): boolean {
  if (!unit) return true;
  const normalized = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    !normalized ||
    normalized === '1 kg' ||
    normalized === '1kg' ||
    normalized === 'kg' ||
    normalized === 'al kg' ||
    normalized === '/kg' ||
    normalized === '1,0 kg' ||
    normalized === '1.0 kg'
  );
}

function isPieceUnit(unit?: string | null): boolean {
  if (!unit) return false;
  const normalized = unit.trim().toLowerCase().replace(/\s+/g, ' ');
  return (
    normalized === 'al pezzo' ||
    normalized === '1 pz' ||
    normalized === '1pz' ||
    normalized === 'pz' ||
    normalized === 'al pz' ||
    normalized === '/pz' ||
    normalized === 'pezzo' ||
    normalized === '1 pezzo' ||
    normalized === 'pezzi'
  );
}

function formatCustomUnit(unit?: string | null): string | null {
  if (isDefaultKgUnit(unit)) return null;
  if (isPieceUnit(unit)) return 'al pezzo';
  return unit ? unit.trim() : null;
}

export function GroceryView({
  products,
  catalogLoaded = false,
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
}: GroceryViewProps) {
  const fallbackDeviceId = useMemo(() => getOrCreateSpesaDeviceId(), []);
  const effectiveDeviceId = spesaDeviceId || fallbackDeviceId;
  const effectiveActorName = spesaActorName || 'Dispositivo';
  const pushSubscribedHere = pushSubscriptions.some((s) => s.deviceId === effectiveDeviceId);
  const pushSubscribedHereRef = useRef(pushSubscribedHere);
  pushSubscribedHereRef.current = pushSubscribedHere;

  const [localList, setLocalList] = useState<LocalShoppingListStorage>(() =>
    readLocalShoppingList()
  );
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
  const [excludeNonFoodInList, setExcludeNonFoodInList] = useState(false);
  const [bestStoreFilter, setBestStoreFilter] = useState<'all' | SupermarketId>('all');
  const [priceFilter, setPriceFilter] = useState<GroceryPriceFilterMode>('all');
  const [formFocusTarget, setFormFocusTarget] = useState<'notes' | 'price' | 'place'>('notes');

  type SortKey = 'name' | 'category' | 'ins' | 'md' | 'conad' | 'saving';
  const [sort, setSort] = useState<SortState<SortKey>>(() => {
    if (typeof window === 'undefined') return { key: 'name', dir: 'asc' };
    try {
      const raw = window.localStorage.getItem('myhome_grocery_sort_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SortState<SortKey>>;
        const validKeys: SortKey[] = ['name', 'category', 'ins', 'md', 'conad', 'saving'];
        if (
          parsed.key &&
          validKeys.includes(parsed.key) &&
          (parsed.dir === 'asc' || parsed.dir === 'desc')
        ) {
          return { key: parsed.key, dir: parsed.dir };
        }
      }
    } catch {
      // ignore storage errors
    }
    return { key: 'name', dir: 'asc' };
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('myhome_grocery_sort_v1', JSON.stringify(sort));
    } catch {
      // ignore storage errors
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

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [promotingQuickId, setPromotingQuickId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<GroceryProduct | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [name, setName] = useState('');
  const [category, setCategory] = useState('Dispensa');
  const [categoryManuallyPicked, setCategoryManuallyPicked] = useState(false);
  const [categoryAutoDetected, setCategoryAutoDetected] = useState(false);
  const [unit, setUnit] = useState('1 kg');
  const [priceIns, setPriceIns] = useState('');
  const [priceMd, setPriceMd] = useState('');
  const [priceConad, setPriceConad] = useState('');
  const [inShoppingList, setInShoppingList] = useState(true);
  const [nonFood, setNonFood] = useState(false);
  const [nonFoodManuallyPicked, setNonFoodManuallyPicked] = useState(false);
  const [buyPlace, setBuyPlace] = useState('');
  const [pricePlace, setPricePlace] = useState('');
  const [placePricesList, setPlacePricesList] = useState<GroceryPlacePrice[]>([]);
  const [customArticlePlaces, setCustomArticlePlaces] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoPreviewTarget, setPhotoPreviewTarget] =
    useState<GroceryPhotoPreviewTarget | null>(null);
  const [copiedList, setCopiedList] = useState(false);

  const [quickAddText, setQuickAddText] = useState('');
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [showCatalogPicker, setShowCatalogPicker] = useState(false);
  const quickAddInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const notesInputRef = useRef<HTMLInputElement | null>(null);
  const buyPlaceInputRef = useRef<HTMLInputElement | null>(null);
  const pricePlaceInputRef = useRef<HTMLInputElement | null>(null);
  const priceInsInputRef = useRef<HTMLInputElement | null>(null);
  const priceMdInputRef = useRef<HTMLInputElement | null>(null);
  const priceConadInputRef = useRef<HTMLInputElement | null>(null);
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
  const syncingCloudRef = useRef(false);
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
  const formBodyRef = useRef<HTMLDivElement | null>(null);
  const formTouchStartYRef = useRef<number | null>(null);
  const formTouchStartTimeRef = useRef<number>(0);
  const formDragAllowedRef = useRef(false);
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

  function pushRemovedEntries(label: string, entries: RecentRemovedGroceryEntry[]) {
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

    const expiresAt = Date.now() + UNDO_BANNER_DURATION_MS;
    setUndoBanner({
      actionId: `undo_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      entries,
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
          }
        }
      }
      return {
        ids: nextIds,
        quickItems: nextQuick,
        ...incrementTouchedStats(prev, restoredCatalogIds),
      };
    });

    removeFromRecentRemoved((e) => !entryIdsToDrop.has(e.entryId));
    recordLocalEvent('added', restoredNames);
  }

  function undoLastRemoval() {
    if (!undoBanner || readOnly) return;
    const entries = undoBanner.entries;
    dismissUndoBanner();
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
    // Batch rapid taps into a single Firestore write: wait 3.5s idle after last tap, capped at 20s max wait
    const delayMs = Math.max(0, Math.min(3500, 20_000 - elapsedSinceFirstEdit));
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
      idSet
    );
    const currentCloud = cloudShoppingListStateRef.current;
    if (currentCloud) {
      const cloudSig = buildComparableShoppingListSignature(
        currentCloud.ids,
        currentCloud.quickItems,
        idSet
      );
      if (localSig === cloudSig) {
        pendingBatchEventRef.current = null;
        return;
      }
    } else if (currentLocal.ids.length === 0 && currentLocal.quickItems.length === 0) {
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
    if (pendingBatchEventRef.current !== null || lastUserEditAtRef.current > 0) {
      scheduleAutoCloudSync();
    }
  }, [readOnly, onSyncShoppingList]);

  function updateLocalList(
    updater: (prev: LocalShoppingListStorage) => {
      ids: string[];
      quickItems: QuickGroceryItem[];
      purchaseCounts?: Record<string, number>;
      lastBoughtAt?: Record<string, number>;
      lastTouchedAt?: Record<string, number>;
    },
    overrideUpdatedAt?: number
  ) {
    lastUserEditAtRef.current = Date.now();
    const prev = localListRef.current;
    const next = updater(prev);
    const saved: LocalShoppingListStorage = {
      ids: sanitizeShoppingListIds(next.ids),
      quickItems: sanitizeQuickGroceryItems(next.quickItems),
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

    if (
      isRemoteEvent &&
      incomingEvent &&
      incomingEvent.id !== lastProcessedRemoteEventIdRef.current
    ) {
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
    if (isEchoFromThisDevice && Date.now() - lastUserEditAtRef.current < 15_000) return;

    setLocalList((prev) => {
      const idSet = existingProductIdSetRef.current;
      const cloudSig = buildComparableShoppingListSignature(
        cloudShoppingListState.ids,
        cloudShoppingListState.quickItems,
        idSet
      );
      const prevSig = buildComparableShoppingListSignature(prev.ids, prev.quickItems, idSet);
      const hasNewerTimestamp = cloudShoppingListState.updatedAt > prev.updatedAt;
      const hasFreshCloudUpdate =
        cloudSig !== prevSig &&
        (isRemoteEvent ||
          cloudShoppingListState.updatedAt !== lastAdoptedCloudUpdatedAtRef.current);

      if (!hasNewerTimestamp && !hasFreshCloudUpdate) return prev;

      lastAdoptedCloudUpdatedAtRef.current = cloudShoppingListState.updatedAt;
      const adopted: LocalShoppingListStorage = {
        ids: sanitizeShoppingListIds(cloudShoppingListState.ids),
        quickItems: sanitizeQuickGroceryItems(cloudShoppingListState.quickItems),
        updatedAt: Math.max(cloudShoppingListState.updatedAt, prev.updatedAt),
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

  // Seed once from legacy Firestore `inShoppingList` booleans on first visit if no cloud list doc exists yet
  useEffect(() => {
    if (readOnly || cloudShoppingListState) return;
    if (localList.seededFromLegacy) return;
    if (!catalogLoaded && products.length === 0) return;
    const legacyIds = products.filter((p) => p.inShoppingList).map((p) => p.id);
    setLocalList((prev) => {
      if (prev.seededFromLegacy) return prev;
      const seeded: LocalShoppingListStorage = {
        ids: sanitizeShoppingListIds([...prev.ids, ...legacyIds]),
        quickItems: prev.quickItems,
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
  }, [readOnly, cloudShoppingListState, localList.seededFromLegacy, catalogLoaded, products]);

  const localIdsSet = useMemo(() => new Set(localList.ids), [localList.ids]);
  const cloudIdsSet = useMemo(
    () => new Set(cloudShoppingListState?.ids ?? []),
    [cloudShoppingListState?.ids]
  );

  const effectiveProducts = useMemo<GroceryProduct[]>(
    () =>
      products.map((p) => ({
        ...p,
        inShoppingList: readOnly
          ? cloudShoppingListState
            ? cloudIdsSet.has(p.id)
            : p.inShoppingList
          : localIdsSet.has(p.id),
      })),
    [products, readOnly, cloudShoppingListState, cloudIdsSet, localIdsSet]
  );

  function resetForm() {
    setEditingId(null);
    setPromotingQuickId(null);
    setName('');
    setCategory('Dispensa');
    setCategoryManuallyPicked(false);
    setCategoryAutoDetected(false);
    setUnit('1 kg');
    setPriceIns('');
    setPriceMd('');
    setPriceConad('');
    setInShoppingList(true);
    setNonFood(false);
    setNonFoodManuallyPicked(false);
    setBuyPlace('');
    setPricePlace('');
    setPlacePricesList([]);
    setCustomArticlePlaces([]);
    setNotes('');
    setPhotoDataUrl(undefined);
    setPhotoLoading(false);
    setPhotoError(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
  }

  function closeForm() {
    setShowForm(false);
    setFormPlayEnterAnim(false);
    setFormDragOffsetY(0);
    setFormIsDragging(false);
    formTouchStartYRef.current = null;
    formDragAllowedRef.current = false;
    resetForm();
  }

  useEffect(() => {
    if (!showForm || readOnly) return;
    if (!editingId && formFocusTarget !== 'place' && formFocusTarget !== 'price') return;
    const focusTargetField = () => {
      if (formFocusTarget === 'place' && buyPlaceInputRef.current) {
        const el = buyPlaceInputRef.current;
        try {
          el.focus({ preventScroll: true });
          const len = el.value.length;
          el.setSelectionRange(len, len);
          el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        } catch {
          // ignore
        }
        return;
      }

      if (formFocusTarget === 'price') {
        const candidates: Array<{ store: SupermarketId; empty: boolean; ref: React.RefObject<HTMLInputElement | null> }> = [
          { store: 'ins', empty: !priceIns.trim(), ref: priceInsInputRef },
          { store: 'md', empty: !priceMd.trim(), ref: priceMdInputRef },
          { store: 'conad', empty: !priceConad.trim(), ref: priceConadInputRef },
        ];
        const preferred =
          bestStoreFilter !== 'all'
            ? candidates.find((c) => c.store === bestStoreFilter && c.empty)
            : undefined;
        const targetRef =
          preferred?.ref.current ||
          (nonFood && !pricePlace.trim() ? pricePlaceInputRef.current : null) ||
          candidates.find((c) => c.empty)?.ref.current ||
          (nonFood ? pricePlaceInputRef.current : null) ||
          priceInsInputRef.current;
        if (targetRef) {
          try {
            targetRef.focus({ preventScroll: true });
            targetRef.scrollIntoView({ block: 'center', behavior: 'smooth' });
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
        el.scrollIntoView({ block: 'center', behavior: 'smooth' });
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
    // Focus only when opening edit modal for an item
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showForm, editingId, readOnly, formFocusTarget]);

  useEffect(() => {
    if (!showForm && !pendingDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (photoPreviewTarget) return;
      if (pendingDelete && !deleting) {
        setPendingDelete(null);
      } else if (showForm && !saving) {
        closeForm();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showForm, saving, pendingDelete, deleting, photoPreviewTarget]);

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

  function handleFormSwipeStart(e: React.TouchEvent, fromBody = false) {
    if (e.touches.length !== 1 || saving) return;
    if (fromBody && formBodyRef.current && formBodyRef.current.scrollTop > 4) {
      formDragAllowedRef.current = false;
      return;
    }
    setFormPlayEnterAnim(false);
    formDragAllowedRef.current = true;
    formTouchStartYRef.current = e.touches[0].clientY;
    formTouchStartTimeRef.current = Date.now();
    setFormIsDragging(true);
  }

  function handleFormSwipeMove(e: React.TouchEvent, fromBody = false) {
    if (!formDragAllowedRef.current || formTouchStartYRef.current === null || saving) return;
    if (fromBody && formBodyRef.current && formBodyRef.current.scrollTop > 4) {
      formDragAllowedRef.current = false;
      setFormDragOffsetY(0);
      return;
    }
    const delta = e.touches[0].clientY - formTouchStartYRef.current;
    if (delta > 0) {
      setFormDragOffsetY(Math.min(delta, 320));
    } else {
      setFormDragOffsetY(0);
    }
  }

  function handleFormSwipeEnd() {
    if (!formDragAllowedRef.current || formTouchStartYRef.current === null) {
      setFormIsDragging(false);
      setFormDragOffsetY(0);
      return;
    }
    const elapsed = Math.max(1, Date.now() - formTouchStartTimeRef.current);
    const velocity = formDragOffsetY / elapsed;
    const shouldClose = formDragOffsetY > 64 || (formDragOffsetY > 24 && velocity > 0.35);

    formTouchStartYRef.current = null;
    formDragAllowedRef.current = false;
    setFormIsDragging(false);

    if (shouldClose && !saving) {
      closeForm();
    } else {
      setFormDragOffsetY(0);
    }
  }

  function handleNameChange(nextName: string) {
    setName(nextName);
    const guessed = !editingId ? inferGroceryCategory(nextName) : undefined;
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
        if (nf.defaultPlace && nf.defaultPlace !== 'Dove capita') {
          setBuyPlace((prev) => prev || nf.defaultPlace);
        }
        setUnit((prev) => (prev === '1 kg' ? 'al pezzo' : prev));
      } else {
        setNonFood(false);
        setBuyPlace('');
      }
    }
  }

  function openNewForm() {
    resetForm();
    setFormFocusTarget('notes');
    setFormPlayEnterAnim(true);
    setShowForm(true);
  }

  function openNewFormWithPrefill(prefillName: string, quickId?: string) {
    resetForm();
    const quickSource = quickId
      ? localListRef.current.quickItems.find((q) => q.id === quickId)
      : undefined;
    if (quickId) setPromotingQuickId(quickId);
    const cleaned = formatGroceryProductName(prefillName);
    const guessedCat = cleaned ? inferGroceryCategory(cleaned) : null;
    const inferredNf = cleaned ? inferNonFoodDefaults(cleaned) : { nonFood: false, defaultPlace: 'Dove capita' };
    const isNonFoodTarget =
      Boolean(quickSource?.nonFood) || inferredNf.nonFood || guessedCat === 'Casa & Altro';
    if (cleaned) {
      handleNameChange(cleaned);
    }
    if (quickSource?.nonFood) {
      setNonFood(true);
      setBuyPlace(quickSource.buyPlace === 'Dove capita' ? '' : quickSource.buyPlace || '');
      setUnit('al pezzo');
    }
    setFormFocusTarget(isNonFoodTarget ? 'place' : 'price');
    setFormPlayEnterAnim(true);
    setShowForm(true);
  }

  function openEditForm(item: GroceryProduct, options?: { focusMissingPrice?: boolean }) {
    const normalizedCat = normalizeGroceryCategory(item.category);
    const hasSupermarketPrices =
      item.priceIns !== null || item.priceMd !== null || item.priceConad !== null;
    const defaultNonFood =
      Boolean(item.nonFood) || (normalizedCat === 'Casa & Altro' && !hasSupermarketPrices);

    setEditingId(item.id);
    setPromotingQuickId(null);
    setName(item.name);
    setCategory(normalizedCat);
    setCategoryManuallyPicked(true);
    setCategoryAutoDetected(false);
    setUnit(
      isDefaultKgUnit(item.unit)
        ? '1 kg'
        : isPieceUnit(item.unit)
          ? 'al pezzo'
          : item.unit.trim()
    );
    setPriceIns(item.priceIns !== null ? item.priceIns.toFixed(2).replace('.', ',') : '');
    setPriceMd(item.priceMd !== null ? item.priceMd.toFixed(2).replace('.', ',') : '');
    setPriceConad(item.priceConad !== null ? item.priceConad.toFixed(2).replace('.', ',') : '');
    setInShoppingList(item.inShoppingList);
    setNonFood(defaultNonFood);
    setNonFoodManuallyPicked(Boolean(item.nonFood));
    const existingPlacePrices = getGroceryPlacePrices(item);
    setPlacePricesList(existingPlacePrices);
    const basePlaceSet = new Set(BASE_NON_FOOD_PLACES.map((p) => p.toLowerCase()));
    const extraPlacesSeen = new Set<string>();
    const initialCustomPlaces: string[] = [];
    for (const candidate of [
      ...existingPlacePrices.map((pp) => pp.place),
      ...(item.buyPlace ? [item.buyPlace] : []),
    ]) {
      const clean = candidate.trim();
      const key = clean.toLowerCase();
      if (!clean || key === 'dove capita' || basePlaceSet.has(key) || extraPlacesSeen.has(key)) {
        continue;
      }
      extraPlacesSeen.add(key);
      initialCustomPlaces.push(clean);
    }
    setCustomArticlePlaces(initialCustomPlaces);
    const hasNamedSinglePlace = Boolean(item.buyPlace && item.buyPlace !== 'Dove capita');
    if (existingPlacePrices.length > 0) {
      setBuyPlace('');
      setPricePlace('');
    } else {
      setBuyPlace(item.buyPlace === 'Dove capita' ? '' : item.buyPlace || '');
      setPricePlace(
        item.pricePlace !== null && item.pricePlace !== undefined
          ? item.pricePlace.toFixed(2).replace('.', ',')
          : ''
      );
    }
    setNotes(item.notes || '');
    setPhotoDataUrl(item.photoDataUrl);
    setPhotoLoading(false);
    setPhotoError(null);
    if (photoInputRef.current) {
      photoInputRef.current.value = '';
    }
    if (defaultNonFood) {
      const focusPriceDirectly =
        Boolean(options?.focusMissingPrice) && existingPlacePrices.length === 0 && hasNamedSinglePlace;
      setFormFocusTarget(focusPriceDirectly ? 'price' : 'place');
    } else {
      setFormFocusTarget(options?.focusMissingPrice ? 'price' : 'notes');
    }
    setFormPlayEnterAnim(true);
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

  function registerCustomPlaceForArticle(rawPlace: string): string {
    const cleaned = sanitizePlaceName(rawPlace);
    if (!cleaned || cleaned.toLowerCase() === 'dove capita') return cleaned;
    const isBase = BASE_NON_FOOD_PLACES.some(
      (p) => p.toLowerCase() === cleaned.toLowerCase()
    );
    if (!isBase) {
      setCustomArticlePlaces((prev) =>
        prev.some((p) => p.toLowerCase() === cleaned.toLowerCase()) ? prev : [...prev, cleaned]
      );
    }
    return cleaned;
  }

  function commitPendingPlacePrice() {
    const parsed = parseOptionalPrice(pricePlace);
    if (parsed === null) return;
    const cleaned = registerCustomPlaceForArticle(buyPlace);
    if (!cleaned && placePricesList.length === 0) return;
    const targetPlace = cleaned || 'Dove capita';
    setPlacePricesList((prev) =>
      sanitizeGroceryPlacePrices([...prev, { place: targetPlace, price: parsed }])
    );
  }

  function editSavedPlacePrice(entry: GroceryPlacePrice) {
    if (buyPlace.trim().toLowerCase() !== entry.place.toLowerCase()) {
      commitPendingPlacePrice();
    }
    registerCustomPlaceForArticle(entry.place);
    setBuyPlace(entry.place);
    setPricePlace(entry.price.toFixed(2).replace('.', ','));
    window.requestAnimationFrame(() => {
      pricePlaceInputRef.current?.focus();
      pricePlaceInputRef.current?.select();
    });
  }

  function removeSavedPlacePrice(placeToRemove: string) {
    setPlacePricesList((prev) =>
      prev.filter((p) => p.place.toLowerCase() !== placeToRemove.toLowerCase())
    );
    if (buyPlace.trim().toLowerCase() === placeToRemove.toLowerCase()) {
      setBuyPlace('');
      setPricePlace('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || photoLoading) return;
    setSaving(true);
    try {
      const inferred = inferGroceryCategory(name);
      const finalCategory = categoryManuallyPicked
        ? category.trim() || inferred || 'Casa & Altro'
        : inferred || 'Casa & Altro';
      const cleanedPlace = sanitizePlaceName(buyPlace);
      const parsedActivePricePlace = nonFood ? parseOptionalPrice(pricePlace) : null;
      const nextPlacePrices = nonFood
        ? sanitizeGroceryPlacePrices([
            ...placePricesList,
            ...(parsedActivePricePlace !== null
              ? [{ place: cleanedPlace || 'Dove capita', price: parsedActivePricePlace }]
              : []),
          ])
        : [];
      const nextPrimaryPlace = nonFood
        ? nextPlacePrices[0]?.place || cleanedPlace || 'Dove capita'
        : cleanedPlace || undefined;
      const nextPrimaryPricePlace = nonFood ? (nextPlacePrices[0]?.price ?? null) : null;
      const nextCatalogPayload: Omit<GroceryProduct, 'id'> = {
        name: formatGroceryProductName(name),
        category: finalCategory,
        unit: unit.trim() || '1 kg',
        priceIns: parseOptionalPrice(priceIns),
        priceMd: parseOptionalPrice(priceMd),
        priceConad: parseOptionalPrice(priceConad),
        // Preserve existing Firestore boolean so catalog edits don't write shopping-list toggles
        inShoppingList: editingId
          ? (products.find((p) => p.id === editingId)?.inShoppingList ?? false)
          : false,
        nonFood: nonFood || undefined,
        buyPlace: nextPrimaryPlace,
        pricePlace: nextPrimaryPricePlace,
        placePrices: nextPlacePrices.length > 0 ? nextPlacePrices : undefined,
        notes: notes.trim().slice(0, 240) || undefined,
        photoDataUrl: photoDataUrl || undefined,
      };

      if (editingId) {
        const prevRaw = products.find((p) => p.id === editingId);
        const catalogChanged =
          !prevRaw ||
          prevRaw.name !== nextCatalogPayload.name ||
          prevRaw.category !== nextCatalogPayload.category ||
          prevRaw.unit !== nextCatalogPayload.unit ||
          prevRaw.priceIns !== nextCatalogPayload.priceIns ||
          prevRaw.priceMd !== nextCatalogPayload.priceMd ||
          prevRaw.priceConad !== nextCatalogPayload.priceConad ||
          Boolean(prevRaw.nonFood) !== Boolean(nextCatalogPayload.nonFood) ||
          (prevRaw.buyPlace || '') !== (nextCatalogPayload.buyPlace || '') ||
          (prevRaw.pricePlace ?? null) !== (nextCatalogPayload.pricePlace ?? null) ||
          !arePlacePriceListsEqual(prevRaw.placePrices, nextCatalogPayload.placePrices) ||
          (prevRaw.notes || '') !== (nextCatalogPayload.notes || '') ||
          (prevRaw.photoDataUrl || '') !== (nextCatalogPayload.photoDataUrl || '');

        if (catalogChanged) {
          await onUpdateProduct(editingId, nextCatalogPayload);
        }

        const wasLocallyInList = localIdsSet.has(editingId);
        if (inShoppingList !== wasLocallyInList) {
          if (inShoppingList) {
            recordLocalEvent('added', [nextCatalogPayload.name]);
            removeFromRecentRemoved((r) => r.productId !== editingId);
          } else {
            recordLocalEvent('removed', [nextCatalogPayload.name]);
            pushRemovedEntries(`${nextCatalogPayload.name} tolto dalla lista`, [
              {
                entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                kind: 'catalog',
                productId: editingId,
                name: nextCatalogPayload.name,
                category: nextCatalogPayload.category,
                removedAt: Date.now(),
              },
            ]);
          }
          updateLocalList((prev) => {
            const stats = !inShoppingList
              ? incrementBoughtStats(prev, [editingId])
              : undefined;
            return {
              ids: inShoppingList
                ? [...prev.ids, editingId]
                : prev.ids.filter((id) => id !== editingId),
              quickItems: prev.quickItems,
              ...stats,
              ...incrementTouchedStats(prev, [editingId]),
            };
          });
        }
      } else {
        const newId = await onAddProduct(nextCatalogPayload);
        if (typeof newId === 'string' && newId) {
          if (inShoppingList) {
            sessionAddedIdsRef.current.add(newId);
            recordLocalEvent('added', [nextCatalogPayload.name]);
          }
          updateLocalList((prev) => ({
            ids: inShoppingList ? [...prev.ids, newId] : prev.ids,
            quickItems: promotingQuickId
              ? prev.quickItems.filter((q) => q.id !== promotingQuickId)
              : prev.quickItems,
            ...(inShoppingList ? incrementTouchedStats(prev, [newId]) : {}),
          }));
        } else if (promotingQuickId) {
          updateLocalList((prev) => ({
            ids: prev.ids,
            quickItems: prev.quickItems.filter((q) => q.id !== promotingQuickId),
          }));
        }
      }
      triggerHaptic('success');
      closeForm();
    } finally {
      setSaving(false);
    }
  }

  function toggleShoppingList(item: GroceryProduct) {
    if (readOnly) return;
    const nextInList = !localListRef.current.ids.includes(item.id);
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
      recordLocalEvent('removed', [item.name]);
      pushRemovedEntries(`${item.name} tolto dalla lista`, [
        {
          entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'catalog',
          productId: item.id,
          name: item.name,
          category: item.category,
          removedAt: Date.now(),
        },
      ]);
    }
    updateLocalList((prev) => {
      const stats =
        !nextInList && !wasSessionAdded ? incrementBoughtStats(prev, [item.id]) : undefined;
      return {
        ids: nextInList
          ? [...prev.ids, item.id]
          : prev.ids.filter((id) => id !== item.id),
        quickItems: prev.quickItems,
        ...stats,
        ...incrementTouchedStats(prev, [item.id]),
      };
    });
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    const deletedId = pendingDelete.id;
    setDeleting(true);
    try {
      await onDeleteProduct(deletedId);
      updateLocalList((prev) => {
        const nextCounts = { ...(prev.purchaseCounts || {}) };
        const nextLast = { ...(prev.lastBoughtAt || {}) };
        const nextTouched = { ...(prev.lastTouchedAt || {}) };
        delete nextCounts[deletedId];
        delete nextLast[deletedId];
        delete nextTouched[deletedId];
        return {
          ids: prev.ids.filter((id) => id !== deletedId),
          quickItems: prev.quickItems,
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

  const totalShoppingListCount = shoppingListItems.length + activeQuickItems.length;

  const visibleShoppingListItems = useMemo(
    () =>
      excludeNonFoodInList
        ? shoppingListItems.filter((p) => !p.nonFood)
        : shoppingListItems,
    [shoppingListItems, excludeNonFoodInList]
  );

  const visibleQuickItemsUnfiltered = useMemo(
    () =>
      excludeNonFoodInList
        ? activeQuickItems.filter((q) => !q.nonFood)
        : activeQuickItems,
    [activeQuickItems, excludeNonFoodInList]
  );

  const hiddenNonFoodInListCount = useMemo(
    () =>
      shoppingListItems.filter((p) => Boolean(p.nonFood)).length +
      activeQuickItems.filter((q) => Boolean(q.nonFood)).length,
    [shoppingListItems, activeQuickItems]
  );

  const visibleShoppingListCount =
    visibleShoppingListItems.length + visibleQuickItemsUnfiltered.length;

  const filteredQuickItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return visibleQuickItemsUnfiltered
      .filter((item) => {
        if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sort.key === 'category') {
          const catDiff = compareSortValues(a.category, b.category, sort.dir);
          return catDiff !== 0 ? catDiff : compareSortValues(a.name, b.name, 'asc');
        }
        if (sort.key === 'name') {
          return compareSortValues(a.name, b.name, sort.dir);
        }
        return compareSortValues(a.name, b.name, 'asc');
      });
  }, [visibleQuickItemsUnfiltered, searchQuery, selectedCategory, sort]);

  const offListCatalogItems = useMemo(() => {
    const q = normalizeQuickNameKey(quickAddText);
    return effectiveProducts
      .filter((p) => !p.inShoppingList && (!q || normalizeQuickNameKey(p.name).includes(q)))
      .sort((a, b) => compareByGrocerySort(a, b));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveProducts, quickAddText, sort, bestStoreFilter]);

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
    const res = runSmartGrocerySearch(effectiveProducts, localList.quickItems, raw);
    return {
      matches: res.catalogMatches.slice(0, 8).map((entry) => entry.product),
      suggestions: res.suggestions.slice(0, 10),
      exactMatch: res.exactCatalogMatch,
      exactQuickMatch: res.exactQuickMatch,
      guessedCategory: inferGroceryCategory(raw) || 'Casa & Altro',
    };
  }, [effectiveProducts, localList.quickItems, quickAddText]);

  function ensureInShoppingList(item: GroceryProduct) {
    if (readOnly) return;
    if (localListRef.current.ids.includes(item.id)) {
      notifyQuick(`${item.name} è già in lista`);
      return;
    }
    sessionAddedIdsRef.current.add(item.id);
    recordLocalEvent('added', [item.name]);
    removeFromRecentRemoved((r) => r.productId !== item.id);
    updateLocalList((prev) => ({
      ids: [...prev.ids, item.id],
      quickItems: prev.quickItems,
      ...incrementTouchedStats(prev, [item.id]),
    }));
    notifyQuick(`${item.name} aggiunto alla lista`);
  }

  function removeQuickItem(quickId: string) {
    if (readOnly) return;
    const target = localListRef.current.quickItems.find((q) => q.id === quickId);
    if (target) {
      recordLocalEvent('removed', [target.name]);
      pushRemovedEntries(`${target.name} tolto dalla lista`, [
        {
          entryId: `rem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          kind: 'quick',
          quickItem: target,
          name: target.name,
          category: target.category,
          removedAt: Date.now(),
        },
      ]);
    }
    updateLocalList((prev) => ({
      ids: prev.ids,
      quickItems: prev.quickItems.filter((q) => q.id !== quickId),
    }));
  }

  function addQuickItemByName(rawName: string): boolean {
    const formatted = formatGroceryProductName(rawName);
    if (!formatted || readOnly) return false;

    const qNorm = normalizeQuickNameKey(formatted);
    const matchedCatalog =
      effectiveProducts.find((p) => normalizeQuickNameKey(p.name) === qNorm) ||
      effectiveProducts.find((p) => areGroceryNamesEquivalent(p.name, formatted));
    if (matchedCatalog) {
      ensureInShoppingList(matchedCatalog);
      return true;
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
        removedBatch.push({
          entryId: `rem_${now}_${id}`,
          kind: 'catalog',
          productId: id,
          name: prod.name,
          category: prod.category,
          removedAt: now,
        });
      }
    }
    for (const qItem of current.quickItems) {
      removedBatch.push({
        entryId: `rem_${now}_${qItem.id}`,
        kind: 'quick',
        quickItem: qItem,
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
      existingProductIdSet
    );

    if (!cloudShoppingListState) {
      return localList.ids.length > 0 || localList.quickItems.length > 0;
    }

    const cleanCloudSig = buildComparableShoppingListSignature(
      cloudShoppingListState.ids,
      cloudShoppingListState.quickItems,
      existingProductIdSet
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
        idSet.size > 0
          ? currentLocal.ids.filter((id) => idSet.has(id))
          : currentLocal.ids;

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
        quickItems: sanitizeQuickGroceryItems(currentLocal.quickItems),
        updatedAt: nextUpdatedAt,
        purchaseCounts: currentLocal.purchaseCounts,
        lastBoughtAt: currentLocal.lastBoughtAt,
        lastTouchedAt: currentLocal.lastTouchedAt,
        ...(eventToSend ? { lastEvent: eventToSend } : {}),
      };
      await onSyncToCloudImpl(payload, nextUpdatedAt, silent);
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

      // If more taps happened while this Firestore write was in-flight, batch & flush them now
      const latestLocal = localListRef.current;
      const idSet = existingProductIdSetRef.current;
      const latestSig = buildComparableShoppingListSignature(
        latestLocal.ids,
        latestLocal.quickItems,
        idSet
      );
      const latestCloud = cloudShoppingListStateRef.current;
      const cloudSig = latestCloud
        ? buildComparableShoppingListSignature(latestCloud.ids, latestCloud.quickItems, idSet)
        : '';
      if (latestSig !== cloudSig && !readOnlyRef.current) {
        scheduleAutoCloudSync();
      }
    }
  }

  async function onSyncToCloudImpl(
    payload: GroceryShoppingListCloudState,
    nextUpdatedAt: number,
    silent = false
  ) {
    const syncFn = onSyncShoppingListRef.current;
    if (!syncFn) return;
    await syncFn(payload);
    lastAdoptedCloudUpdatedAtRef.current = nextUpdatedAt;
    // IMPORTANT: Never overwrite localList.ids/quickItems with stale payload.ids — rapid taps
    // performed while await syncFn() was in flight must remain intact!
    if (!silent) {
      notifyQuick('Lista sincronizzata col cloud');
    }
  }

  async function handleCopyShoppingList() {
    if (visibleShoppingListCount === 0) return;
    const catalogLines = visibleShoppingListItems.map((item) => {
      const best = getBestSupermarkets(item);
      const customUnit = formatCustomUnit(item.unit);
      const unitSuffix = customUnit ? ` (${customUnit})` : '';
      const bestText =
        best.bestOverallLabel && best.minPrice !== null
          ? ` — ${best.bestOverallLabel} ${best.minPrice.toFixed(2).replace('.', ',')} €`
          : '';
      return `- ${item.name}${unitSuffix}${bestText}`;
    });
    const quickLines = visibleQuickItemsUnfiltered.map((q) => `- ${q.name}`);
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

  const basketSummary = useMemo(() => {
    let insTotal = 0;
    let insCount = 0;
    let mdTotal = 0;
    let mdCount = 0;
    let conadTotal = 0;
    let conadCount = 0;
    let optimalTotal = 0;
    let optimalCount = 0;

    for (const p of basketSource) {
      if (p.priceIns !== null) {
        insTotal += p.priceIns;
        insCount++;
      }
      if (p.priceMd !== null) {
        mdTotal += p.priceMd;
        mdCount++;
      }
      if (p.priceConad !== null) {
        conadTotal += p.priceConad;
        conadCount++;
      }
      const best = getBestSupermarkets(p);
      if (best.minPrice !== null) {
        optimalTotal += best.minPrice;
        optimalCount++;
      }
    }

    return {
      totalItems: basketSource.length,
      isShoppingList: shoppingListItems.length > 0,
      insTotal,
      insCount,
      mdTotal,
      mdCount,
      conadTotal,
      conadCount,
      optimalTotal,
      optimalCount,
    };
  }, [basketSource, shoppingListItems.length]);

  const categoriesPresent = useMemo(() => {
    const set = new Set<string>(GROCERY_CATEGORIES);
    for (const p of effectiveProducts) {
      if (p.category) set.add(normalizeGroceryCategory(p.category));
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, 'it', { sensitivity: 'base' })
    );
  }, [effectiveProducts]);

  const noPricesCount = useMemo(
    () =>
      effectiveProducts.filter(
        (p) => !p.nonFood && p.priceIns === null && p.priceMd === null && p.priceConad === null
      ).length,
    [effectiveProducts]
  );

  const missingAnyPricesCount = useMemo(
    () =>
      effectiveProducts.filter((p) => {
        if (p.nonFood) return false;
        if (bestStoreFilter !== 'all') {
          return getStorePrice(p, bestStoreFilter) === null;
        }
        return p.priceIns === null || p.priceMd === null || p.priceConad === null;
      }).length,
    [effectiveProducts, bestStoreFilter]
  );

  const nonFoodCount = useMemo(
    () => effectiveProducts.filter((p) => Boolean(p.nonFood)).length,
    [effectiveProducts]
  );

  const hasActiveFilters =
    onlyShoppingList ||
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

    for (const p of effectiveProducts) {
      const best = getBestSupermarkets(p);
      const isWinnerHere = best.bestIds.includes(bestStoreFilter);

      if (isWinnerHere) {
        catalogBuyHereCount++;
        if (best.isStrictWin || best.isTieWithAdvantage) {
          catalogStrictWinCount++;
          catalogSavingVsNextTotal += best.savingVsNextEur;
        }
      }

      if (p.inShoppingList && (!excludeNonFoodInList || !p.nonFood)) {
        if (isWinnerHere && best.minPrice !== null) {
          listBuyHereCount++;
          listBuyHereTotal += best.minPrice;
          if (best.isStrictWin || best.isTieWithAdvantage) {
            listStrictWinCount++;
            listSavingVsNextTotal += best.savingVsNextEur;
          }
        } else if (best.minPrice !== null) {
          listCheaperElsewhereCount++;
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
  }, [effectiveProducts, bestStoreFilter, excludeNonFoodInList]);

  const desktopSmartSearch = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return null;
    const res = runSmartGrocerySearch(effectiveProducts, localList.quickItems, q);
    const matchScoreById = new Map<string, number>();
    for (const entry of res.catalogMatches) {
      matchScoreById.set(entry.product.id, entry.meta.score);
    }
    const filteredSuggestions =
      selectedCategory === 'all'
        ? res.suggestions
        : res.suggestions.filter((s) => s.category === selectedCategory);
    return {
      matchScoreById,
      quickMatches: res.quickMatches.slice(0, 4),
      suggestions: filteredSuggestions.slice(0, 10),
      exactMatch: res.exactCatalogMatch,
      exactQuickMatch: res.exactQuickMatch,
      guessedCategory: inferGroceryCategory(q) || 'Casa & Altro',
    };
  }, [effectiveProducts, localList.quickItems, searchQuery, selectedCategory]);

  const filteredProducts = useMemo(() => {
    return effectiveProducts
      .filter((p) => {
        if (onlyShoppingList && !p.inShoppingList) return false;
        if (excludeNonFoodInList && p.inShoppingList && p.nonFood) return false;
        if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
        if (priceFilter === 'no_prices') {
          if (p.nonFood || p.priceIns !== null || p.priceMd !== null || p.priceConad !== null) return false;
        } else if (priceFilter === 'missing_any') {
          if (p.nonFood) return false;
          if (bestStoreFilter !== 'all') {
            if (getStorePrice(p, bestStoreFilter) !== null) return false;
          } else if (p.priceIns !== null && p.priceMd !== null && p.priceConad !== null) {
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
  }, [effectiveProducts, onlyShoppingList, excludeNonFoodInList, selectedCategory, priceFilter, bestStoreFilter, desktopSmartSearch, sort]);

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
        quickItems={activeQuickItems}
        filteredProducts={filteredProducts}
        filteredQuickItems={filteredQuickItems}
        totalCatalogCount={products.length}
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
        basketSummary={basketSummary}
        inStoreStats={inStoreStats}
        storeMeta={SUPERMARKET_META}
        getBestSupermarkets={getBestSupermarkets}
        formatPriceEur={formatPriceEur}
        formatCustomUnit={formatCustomUnit}
        inferCategory={inferGroceryCategory}
      />

      {/* ==================== DESKTOP LAYOUT (>= 768px) ==================== */}
      <div className="hidden md:block space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <ShoppingCart className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Spesa — IN&apos;S · MD · CONAD ({products.length})</span>
          </h1>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Prezzi al kg (salvo diversa indicazione) · lista sincronizzata in tempo reale tra i dispositivi autorizzati.
          </p>
        </div>

        {(visibleShoppingListCount > 0 || !readOnly) && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowSyncModal(true)}
              className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                pushSubscribedHere
                  ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-500/35 hover:bg-emerald-100/80 dark:hover:bg-emerald-950/50'
                  : 'text-slate-800 dark:text-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border-slate-200 dark:border-slate-700'
              }`}
            >
              <BellRing className="w-3.5 h-3.5 shrink-0" />
              <span>Sync &amp; Notifiche</span>
            </button>

            {visibleShoppingListCount > 0 && (
              <button
                type="button"
                onClick={() => void handleCopyShoppingList()}
                title="Copia la lista da comprare negli appunti per incollarla in WhatsApp o Note"
                className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap ${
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
            {!readOnly && (
              <button
                type="button"
                onClick={openNewForm}
                className={`min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl transition-colors whitespace-nowrap ${
                  visibleShoppingListCount === 0 ? 'col-span-2 sm:col-span-1' : ''
                }`}
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Aggiungi prodotto</span>
              </button>
            )}
          </div>
        )}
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

      {!readOnly && (undoBanner || recentRemoved.length > 0) && (
        <div className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          {undoBanner ? (
            <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-slate-100">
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
                  className="px-1.5 py-0.5 rounded bg-slate-950/15 font-mono tabular-nums text-[11px] leading-none"
                />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-medium">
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 dark:bg-slate-950 dark:hover:bg-emerald-950/35 text-slate-700 dark:text-slate-200 font-medium transition-colors"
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
        unlockedFeatures={[
          'Sincronizzazione istantanea della lista tra il tuo telefono e quello condiviso',
          'Notifiche push e in-app quando uno dei due aggiunge o toglie articoli',
        ]}
      />

      {/* ==================== SEZIONI DESKTOP ==================== */}
      <section className="space-y-2">
        <div className="flex items-center gap-1.5 px-0.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
              defaultBorder: 'border-amber-200 dark:border-amber-500/30 hover:border-amber-400 dark:hover:border-amber-400/60',
            },
            {
              id: 'md' as SupermarketId,
              total: basketSummary.mdTotal,
              count: basketSummary.mdCount,
              defaultBorder: 'border-sky-200 dark:border-sky-500/30 hover:border-sky-400 dark:hover:border-sky-400/60',
            },
            {
              id: 'conad' as SupermarketId,
              total: basketSummary.conadTotal,
              count: basketSummary.conadCount,
              defaultBorder: 'border-rose-200 dark:border-rose-500/30 hover:border-rose-400 dark:hover:border-rose-400/60',
            },
          ] as const
        ).map(({ id, total, count, defaultBorder }) => {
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
                  : `bg-white dark:bg-slate-900/80 ${defaultBorder}`
              }`}
            >
              <div
                className={`flex items-center justify-between gap-1 text-[11px] uppercase tracking-wider font-semibold ${meta.colorClass}`}
              >
                <span className="inline-flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 shrink-0" />
                  <span>{meta.label}</span>
                </span>
                <span className="font-mono tabular-nums">
                  {count}/{basketSummary.totalItems}
                </span>
              </div>
              <div className="text-lg sm:text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1">
                {count > 0 ? formatPriceEur(total) : '—'}
              </div>
              <div className="text-[11px] mt-0.5 truncate">
                {isSelected ? (
                  <span className={`font-semibold ${meta.colorClass}`}>
                    Selezionato · tocca per uscire
                  </span>
                ) : (
                  <span className="text-slate-500 dark:text-slate-400">
                    Tocca se sei da {meta.label}
                  </span>
                )}
              </div>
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
          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
            {bestStoreFilter === 'all' ? 'Tutti i prezzi a confronto' : 'Torna a tutti i negozi'}
          </div>
        </button>
                </div>
      </section>

      {!readOnly && (
        <section className="bg-white dark:bg-slate-900/90 border border-emerald-200/90 dark:border-emerald-500/30 rounded-2xl p-3 sm:p-3.5 space-y-2.5">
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
                className="w-full min-h-[44px] sm:min-h-[38px] pl-10 pr-10 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              {quickAddText && (
                <button
                  type="button"
                  aria-label="Svuota inserimento rapido"
                  onClick={() => {
                    setQuickAddText('');
                    quickAddInputRef.current?.focus();
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={!quickAddText.trim()}
                className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 disabled:opacity-45 rounded-xl transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Metti in lista</span>
              </button>

              {offListCatalogItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCatalogPicker((v) => !v)}
                  aria-expanded={showCatalogPicker}
                  className={`min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap ${
                    showCatalogPicker
                      ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                      : 'bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <ShoppingBasket className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {showCatalogPicker
                      ? 'Chiudi catalogo'
                      : `Dal catalogo (${offListCatalogItems.length})`}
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
            <div className="border-t border-slate-200/80 dark:border-slate-800 pt-2 space-y-1">
              {quickMatches.matches.map((match) => {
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
                    : match.nonFood
                      ? match.buyPlace || 'Dove capita'
                      : null;
                return (
                  <button
                    key={match.id}
                    type="button"
                    onClick={() => {
                      if (match.inShoppingList) {
                        toggleShoppingList(match);
                      } else {
                        ensureInShoppingList(match);
                        setQuickAddText('');
                        quickAddInputRef.current?.focus();
                      }
                    }}
                    className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left bg-slate-50 hover:bg-slate-100 dark:bg-slate-950/70 dark:hover:bg-slate-800/70 transition-colors"
                  >
                    <div className="min-w-0 flex-1 flex items-center gap-2">
                      <GroceryProductArt
                        name={match.name}
                        category={match.category}
                        notes={match.notes}
                        className="w-6 h-6"
                        muted={!match.inShoppingList}
                      />
                      <div className="min-w-0 flex-1 truncate">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {match.name}
                        </span>
                        {(customUnit || bestLabel) && (
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">
                            {[customUnit, bestLabel].filter(Boolean).join(' · ')}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 inline-flex items-center gap-1 ${
                        match.inShoppingList
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-sky-700 dark:text-sky-300'
                      }`}
                    >
                      {match.inShoppingList ? (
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
                  <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1">
                    <Sparkles className="w-3 h-3 text-amber-500" />
                    <span>Suggerimenti intelligenti</span>
                  </div>
                  {quickMatches.suggestions.map((sug) => (
                    <div
                      key={sug.name}
                      className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 bg-slate-50/90 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!addQuickItemByName(sug.name)) return;
                          setQuickAddText('');
                          quickAddInputRef.current?.focus();
                        }}
                        className="min-w-0 flex-1 flex items-center gap-2 text-left hover:opacity-90"
                      >
                        <GroceryProductArt
                          name={sug.name}
                          category={sug.category}
                          className="w-6 h-6"
                        />
                        <div className="min-w-0 flex-1 truncate">
                          <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {sug.name}
                          </span>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">
                            {sug.category} · lista temporanea
                          </span>
                        </div>
                        <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 shrink-0 inline-flex items-center gap-1">
                          <Plus className="w-3.5 h-3.5" />
                          <span>Lista</span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => openNewFormWithPrefill(sug.name)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-200/70 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                      >
                        + Catalogo
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {!quickMatches.exactMatch &&
                !quickMatches.exactQuickMatch &&
                !quickMatches.suggestions.some((s) =>
                  areGroceryNamesEquivalent(s.name, formatGroceryProductName(quickAddText))
                ) && (
                <div className="flex items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => handleQuickAddSubmit()}
                    className="flex-1 min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 text-left bg-emerald-50 hover:bg-emerald-100/80 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-500/30 transition-colors"
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-emerald-800 dark:text-emerald-200">
                        Aggiungi &quot;{formatGroceryProductName(quickAddText)}&quot; nella lista temporanea
                      </span>
                      <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 ml-2">
                        · {quickMatches.guessedCategory} · sync live
                      </span>
                    </div>
                    <Plus className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewFormWithPrefill(formatGroceryProductName(quickAddText))}
                    className="min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap shrink-0"
                  >
                    + Nel catalogo
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Bring!-style 1-Tap Grid of Catalog Items Not Yet in Shopping List */}
          {showCatalogPicker && !quickAddText.trim() && (
            <div className="border-t border-slate-200/80 dark:border-slate-800 pt-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-0.5">
                <span>Tocca un prodotto per aggiungerlo in tempo reale alla lista</span>
                <span className="font-mono tabular-nums">{offListCatalogItems.length}</span>
              </div>
              {offListCatalogItems.length === 0 ? (
                <div className="text-xs text-slate-500 dark:text-slate-400 py-2 text-center">
                  Tutti i prodotti del catalogo sono già nella lista da comprare!
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-64 overflow-y-auto pr-0.5">
                  {offListCatalogItems.map((item) => {
                    const best = getBestSupermarkets(item);
                    const bestText =
                      best.bestOverallLabel && best.minPrice !== null
                        ? `${best.bestOverallLabel} ${formatPriceEur(best.minPrice)}`
                        : item.nonFood
                          ? item.buyPlace || 'Dove capita'
                          : item.category;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => ensureInShoppingList(item)}
                        className="min-h-[48px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 hover:bg-emerald-50 hover:border-emerald-300 dark:bg-slate-950/45 dark:hover:bg-emerald-950/35 dark:hover:border-emerald-500/40 text-left flex items-center justify-between gap-2 transition-all active:scale-[0.98]"
                      >
                        <GroceryProductArt
                          name={item.name}
                          category={item.category}
                          notes={item.notes}
                          className="w-6 h-6"
                          muted
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                            {item.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono tabular-nums">
                            {bestText}
                          </div>
                        </div>
                        <span
                          aria-hidden="true"
                          className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-700 text-emerald-600 dark:text-emerald-400 inline-flex items-center justify-center shrink-0"
                        >
                          <Plus className="w-3 h-3" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Live Sync Status Row */}
          <div className="border-t border-slate-200/70 dark:border-slate-800/80 pt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <span>
              Sync live attiva ·{' '}
              <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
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
                  className="min-h-[34px] sm:min-h-[28px] px-2.5 py-1 text-xs font-medium text-slate-600 hover:text-rose-600 dark:text-slate-300 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
        <section className="bg-emerald-50/45 dark:bg-emerald-950/20 border-[1.5px] border-dashed border-emerald-400/80 dark:border-emerald-500/45 rounded-2xl p-3 sm:p-3.5 space-y-2">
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
            {filteredQuickItems.map((qItem) => (
              <div
                key={qItem.id}
                className="min-h-[48px] px-2.5 py-2 rounded-xl bg-white/95 dark:bg-slate-900/90 border-[1.5px] border-dashed border-emerald-400/85 dark:border-emerald-400/60 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  disabled={readOnly}
                  onClick={() => {
                    if (!readOnly) removeQuickItem(qItem.id);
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
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {qItem.name}
                      </span>
                      <span className="px-1.5 py-[1px] rounded-md border border-dashed border-emerald-400/75 dark:border-emerald-500/45 bg-emerald-50 dark:bg-emerald-500/15 text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 shrink-0">
                        Temp
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {qItem.nonFood ? `${qItem.buyPlace || 'Dove capita'} · ${qItem.category}` : qItem.category}
                    </div>
                  </div>
                </button>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => openNewFormWithPrefill(qItem.name, qItem.id)}
                    title="Apri scheda e clicca Salva prodotto per salvarlo nel catalogo"
                    className="min-h-[34px] px-2.5 py-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-sky-50/80 hover:bg-sky-100 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 border border-dashed border-sky-300/90 dark:border-sky-500/45 rounded-lg whitespace-nowrap shrink-0"
                  >
                    Salva nel catalogo
                  </button>
                )}
              </div>
            ))}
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
                ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-400'
                : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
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
                ? 'Mostra anche prodotti non alimentari nella lista da comprare'
                : 'Escludi dalla lista da comprare i prodotti non alimentari'
            }
            onClick={() => setExcludeNonFoodInList((v) => !v)}
            className={`w-full sm:w-auto min-h-[44px] md:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition-colors shrink-0 ${
              excludeNonFoodInList
                ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-400'
                : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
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
                ? 'bg-amber-500 text-white border-amber-500 dark:bg-amber-400 dark:text-slate-950 dark:border-amber-300'
                : noPricesCount > 0
                  ? 'bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border-amber-200 dark:border-amber-500/35 hover:border-amber-400'
                  : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300'
            }`}
          >
            <Euro className="w-3.5 h-3.5 shrink-0" />
            <span>Senza prezzi ({noPricesCount})</span>
          </button>

          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                bestStoreFilter !== 'all'
                  ? `Cerca articolo (evidenzia ${SUPERMARKET_META[bestStoreFilter].label})...`
                  : 'Cerca prodotto o articolo...'
              }
              className="w-full h-11 sm:h-[38px] pl-10 pr-10 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl sm:rounded-xl text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Svuota ricerca"
                onClick={() => setSearchQuery('')}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-xl"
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
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
              }`}
            >
              Tutti i negozi
            </button>
            {(['ins', 'md', 'conad'] as SupermarketId[]).map((sid) => {
              const active = bestStoreFilter === sid;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => selectSupermarket(sid)}
                  className={`min-h-[40px] md:min-h-[34px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950'
                      : `bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 ${SUPERMARKET_META[sid].colorClass}`
                  }`}
                >
                  Sono da {SUPERMARKET_META[sid].label}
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
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              <option value="all">Tutti i prezzi</option>
              <option value="no_prices">Senza alcun prezzo ({noPricesCount})</option>
              <option value="missing_any">
                {bestStoreFilter !== 'all'
                  ? `Senza prezzo ${SUPERMARKET_META[bestStoreFilter].label} (${missingAnyPricesCount})`
                  : `Prezzi incompleti (${missingAnyPricesCount})`}
              </option>
              <option value="non_food">Altri negozi ({nonFoodCount})</option>
            </select>

            <select
              aria-label="Filtra per categoria"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="min-h-[44px] md:min-h-[34px] px-3 py-2 md:py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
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
                  { key: 'md', label: 'Prezzo MD', defaultDir: 'asc', ascLabel: 'Dal più economico', descLabel: 'Dal più caro' },
                  { key: 'conad', label: 'Prezzo CONAD', defaultDir: 'asc', ascLabel: 'Dal più economico', descLabel: 'Dal più caro' },
                  { key: 'category', label: 'Categoria', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                ] satisfies SplitSortOption<SortKey>[]
              }
              onChangeKey={(key, defaultDir) => setSort({ key, dir: defaultDir })}
              onToggleDirection={() =>
                setSort((prev) => ({ ...prev, dir: prev.dir === 'asc' ? 'desc' : 'asc' }))
              }
              ariaLabel="Ordina prodotti"
              size="sm"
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
              <Store
                className={`w-4 h-4 shrink-0 ${SUPERMARKET_META[inStoreStats.storeId].colorClass}`}
              />
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Sei da {SUPERMARKET_META[inStoreStats.storeId].label}
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-400">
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
                className="min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-700 rounded-xl whitespace-nowrap"
              >
                {sort.key === 'saving' && sort.dir === 'desc'
                  ? 'Ordina per nome (A-Z)'
                  : 'Ordina per risparmio (€)'}
              </button>
              {inStoreStats.listBuyHereCount > 0 && !onlyShoppingList && (
                <button
                  type="button"
                  onClick={() => setOnlyShoppingList(true)}
                  className="min-h-[36px] sm:min-h-[30px] px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-white/90 dark:bg-slate-900/90 border border-emerald-300 dark:border-emerald-500/40 rounded-xl whitespace-nowrap"
                >
                  Solo i {inStoreStats.listBuyHereCount} della lista
                </button>
              )}
            </div>
          </div>

          {visibleShoppingListItems.length > 0 ? (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {inStoreStats.listBuyHereCount}
                </strong>{' '}
                {inStoreStats.listBuyHereCount === 1
                  ? 'articolo in lista conviene qui'
                  : 'articoli in lista convengono qui'}
                {inStoreStats.listBuyHereCount > 0 && (
                  <>
                    {' '}
                    · spesa stimata{' '}
                    <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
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
                <span className="text-slate-600 dark:text-slate-400">
                  ({inStoreStats.listCheaperElsewhereCount} altri in lista convengono altrove)
                </span>
              )}
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-700 dark:text-slate-300">
              <span>
                <strong className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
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
                <div className="bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 dark:bg-slate-950/70 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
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
                  sortKey="conad"
                  currentSort={sort}
                  onSort={(k) => setSort((prev) => toggleSort(prev, k, 'asc'))}
                  align="right"
                  className={`px-3 py-2.5 font-medium text-right text-rose-700 dark:text-rose-300 ${
                    bestStoreFilter === 'conad' ? 'bg-rose-50/70 dark:bg-rose-950/30' : ''
                  }`}
                >
                  CONAD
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
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800/70">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={readOnly ? 7 : 8}
                    className="px-4 py-8 text-center text-slate-500 dark:text-slate-400 space-y-2"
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
                filteredProducts.map((item, idx) => {
                  const best = getBestSupermarkets(item);
                  const showListHeader = groupedInStoreProducts.hasSplit && idx === 0;
                  const showCatalogDivider =
                    groupedInStoreProducts.hasSplit &&
                    idx > 0 &&
                    filteredProducts[idx - 1].inShoppingList &&
                    !item.inShoppingList;

                  const renderPriceCell = (sid: SupermarketId, val: number | null) => {
                    const isBest = val !== null && best.bestIds.includes(sid);
                    const isActiveCol = bestStoreFilter === sid;
                    return (
                      <td
                        className={`px-3 py-2.5 text-right font-mono tabular-nums whitespace-nowrap ${
                          isActiveCol ? 'bg-slate-50/80 dark:bg-slate-800/35' : ''
                        }`}
                      >
                        {val !== null ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded ${
                              isBest
                                ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-500/35'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {isBest && <Check className="w-3 h-3" />}
                            {formatPriceEur(val)}
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-600">—</span>
                        )}
                      </td>
                    );
                  };

                  return (
                    <React.Fragment key={item.id}>
                      {showListHeader && (
                        <tr className="bg-emerald-50/60 dark:bg-emerald-950/25">
                          <td
                            colSpan={readOnly ? 7 : 8}
                            className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300"
                          >
                            Nella tua lista ({groupedInStoreProducts.inList.length})
                          </td>
                        </tr>
                      )}
                      {showCatalogDivider && (
                        <tr className="bg-slate-100/80 dark:bg-slate-950/60">
                          <td
                            colSpan={readOnly ? 7 : 8}
                            className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400"
                          >
                            Altri nel catalogo · fuori lista ({groupedInStoreProducts.extraCatalog.length})
                          </td>
                        </tr>
                      )}
                      <tr
                        className={`transition-all ${
                          !item.inShoppingList
                            ? 'bg-slate-50/50 dark:bg-slate-950/25 opacity-80 hover:opacity-100 hover:bg-slate-100/70 dark:hover:bg-slate-800/35'
                            : bestStoreFilter !== 'all' &&
                                best.bestIds.includes(bestStoreFilter)
                              ? `${SUPERMARKET_META[bestStoreFilter].cardTintActiveClass} hover:opacity-100`
                              : bestStoreFilter !== 'all'
                                ? 'opacity-70 hover:opacity-100 hover:bg-slate-50 dark:hover:bg-slate-800/30'
                                : 'bg-emerald-50/25 dark:bg-emerald-950/10 hover:bg-emerald-50/55 dark:hover:bg-emerald-950/20'
                        }`}
                      >
                        <td className="px-3 py-2.5 text-center">
                          <button
                            type="button"
                            disabled={readOnly}
                            onClick={() => toggleShoppingList(item)}
                            title={
                              readOnly
                                ? 'Accedi con Google per modificare la lista'
                                : item.inShoppingList
                                  ? 'Segna come preso / rimuovi dalla lista'
                                  : 'Aggiungi alla lista da comprare'
                            }
                            className={`p-1.5 rounded-lg transition-all ${
                              readOnly ? 'cursor-default opacity-80' : ''
                            } ${
                              item.inShoppingList
                                ? readOnly
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                                : readOnly
                                  ? 'border border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-600'
                                  : 'border border-slate-300 dark:border-slate-700 text-slate-400 dark:text-slate-500 hover:border-emerald-500 hover:text-emerald-600 dark:hover:text-emerald-300'
                            }`}
                          >
                            {item.inShoppingList ? (
                              <CheckCircle2 className="w-4 h-4" />
                            ) : (
                              <Plus className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <GroceryProductArt
                              name={item.name}
                              category={item.category}
                              notes={item.notes}
                              className="w-7 h-7"
                              muted={!item.inShoppingList}
                            />
                            {item.photoDataUrl && (
                              <button
                                type="button"
                                onClick={() => openProductPhotoPreview(item)}
                                aria-label={`Vedi foto grande di ${item.name}`}
                                title="Vedi foto grande"
                                className={`relative group/photo w-8 h-8 rounded-lg overflow-hidden border bg-white dark:bg-slate-900 shrink-0 hover:ring-2 hover:ring-sky-500 transition-all ${
                                  item.inShoppingList
                                    ? 'border-slate-200 dark:border-slate-700'
                                    : 'border-slate-200 dark:border-slate-700 opacity-85'
                                }`}
                              >
                                <img
                                  src={item.photoDataUrl}
                                  alt=""
                                  draggable={false}
                                  className="w-full h-full object-cover"
                                />
                                <span className="absolute inset-0 bg-slate-950/35 opacity-0 group-hover/photo:opacity-100 transition-opacity flex items-center justify-center text-white">
                                  <ZoomIn className="w-3.5 h-3.5" />
                                </span>
                              </button>
                            )}
                            <div className="min-w-0">
                              <div
                                className={`flex flex-wrap items-center gap-1.5 ${
                                  item.inShoppingList
                                    ? 'font-semibold text-slate-900 dark:text-slate-100'
                                    : 'font-medium text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <span>{item.name}</span>
                                {formatCustomUnit(item.unit) && (
                                  <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                    ({formatCustomUnit(item.unit)})
                                  </span>
                                )}
                                {item.nonFood &&
                                  (best.placePrices.length > 0 ? (
                                    best.placePrices.map((pp) => {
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
                                          {isPieceUnit(item.unit)
                                            ? '/pz'
                                            : isDefaultKgUnit(item.unit)
                                              ? '/kg'
                                              : `/${item.unit}`}
                                        </span>
                                      );
                                    })
                                  ) : (
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-50/85 dark:bg-indigo-500/15 text-[10px] font-semibold text-indigo-700 dark:text-indigo-200 border border-indigo-200/80 dark:border-indigo-500/35">
                                      {item.buyPlace || 'Dove capita'}
                                    </span>
                                  ))}
                              </div>
                              {item.notes && (
                                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                  {item.notes}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                          {item.category}
                        </td>
                        {renderPriceCell('ins', item.priceIns)}
                        {renderPriceCell('md', item.priceMd)}
                        {renderPriceCell('conad', item.priceConad)}
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          {best.minPrice !== null && (best.bestIds.length > 0 || best.bestOverallLabel) ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(bestStoreFilter === 'all' || !best.bestIds.includes(bestStoreFilter)) && (
                                <>
                                  {best.bestIds.map((id) => (
                                    <span
                                      key={id}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${SUPERMARKET_META[id].badgeClass}`}
                                    >
                                      {SUPERMARKET_META[id].label}
                                    </span>
                                  ))}
                                  {best.winningPlaceLabels.map((pLabel) => (
                                    <span
                                      key={pLabel}
                                      className="px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border-indigo-200 dark:border-indigo-500/35"
                                    >
                                      {pLabel}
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
                                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                  Prezzo identico ({formatPriceEur(best.minPrice)})
                                </span>
                              ) : (
                                <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                                  {best.placeWinsStrictly
                                    ? formatPriceEur(best.minPrice)
                                    : 'Solo 1 prezzo'}
                                </span>
                              )}
                            </div>
                          ) : item.nonFood ? (
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                              {item.buyPlace || 'Dove capita'}
                            </span>
                          ) : (
                            <span className="text-slate-400 dark:text-slate-600">—</span>
                          )}
                        </td>
                        {!readOnly && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditForm(item)}
                                aria-label={`Modifica ${item.name}`}
                                className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDelete(item)}
                                aria-label={`Elimina ${item.name}`}
                                className="p-1.5 text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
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
            <div className="border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-4 py-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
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
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-sky-700 dark:text-sky-300 bg-white/80 hover:bg-white dark:bg-slate-900 dark:hover:bg-slate-800 border border-sky-200 dark:border-sky-500/35 whitespace-nowrap shrink-0"
                      >
                        Salva in catalogo
                      </button>
                    )}
                  </div>
                ))}

                {desktopSmartSearch.suggestions.map((sug) => (
                  <div
                    key={`desktop-sug-${sug.name}`}
                    className="px-3 py-1.5 rounded-xl flex items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <GroceryProductArt
                        name={sug.name}
                        category={sug.category}
                        className="w-6 h-6"
                      />
                      <div className="min-w-0 truncate">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {sug.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">
                          {sug.category}
                        </span>
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => addQuickItemByName(sug.name)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-500/30 whitespace-nowrap"
                        >
                          + Lista
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewFormWithPrefill(sug.name)}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 whitespace-nowrap"
                        >
                          + Catalogo
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {!readOnly &&
                !desktopSmartSearch.exactMatch &&
                !desktopSmartSearch.exactQuickMatch &&
                !desktopSmartSearch.suggestions.some((s) =>
                  areGroceryNamesEquivalent(s.name, formatGroceryProductName(searchQuery))
                ) && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => addQuickItemByName(searchQuery)}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-950/70 border border-emerald-200 dark:border-emerald-500/30 inline-flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        Aggiungi &quot;{formatGroceryProductName(searchQuery)}&quot; nella lista temporanea
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewFormWithPrefill(formatGroceryProductName(searchQuery))}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
                    >
                      + Aggiungi nel catalogo
                    </button>
                  </div>
                )}
            </div>
          )}
      </div>
      </section>
      </div>

      {/* ==================== BOTTOM SHEET / MODAL: AGGIUNGI O MODIFICA PRODOTTO ==================== */}
      {showForm && !readOnly && (() => {
        const formModalNode = (
        <div
          onPointerDown={(e) => {
            formBackdropPressRef.current = e.target === e.currentTarget;
          }}
          onClick={(e) => {
            if (formBackdropPressRef.current && e.target === e.currentTarget && !saving) {
              closeForm();
            }
            formBackdropPressRef.current = false;
          }}
          style={
            formDragOffsetY > 0
              ? { opacity: Math.max(0.35, 1 - formDragOffsetY / 380) }
              : undefined
          }
          className="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 safe-sheet-backdrop animate-sheet-backdrop-in"
        >
          <form
            onSubmit={handleSubmit}
            onAnimationEnd={(e) => {
              if (e.target === e.currentTarget) {
                setFormPlayEnterAnim(false);
              }
            }}
            style={
              formDragOffsetY > 0
                ? { transform: `translateY(${formDragOffsetY}px)` }
                : undefined
            }
            className={`w-full sm:max-w-2xl max-h-[min(90dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden ${
              formPlayEnterAnim ? 'animate-sheet-slide-up ' : ''
            }${formIsDragging ? '' : 'transition-transform duration-200 ease-out'}`}
          >
            <div
              onTouchStart={(e) => handleFormSwipeStart(e, false)}
              onTouchMove={(e) => handleFormSwipeMove(e, false)}
              onTouchEnd={handleFormSwipeEnd}
              onTouchCancel={handleFormSwipeEnd}
              className="touch-none select-none shrink-0"
            >
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden" />
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100">
                  {editingId ? 'Modifica prodotto' : 'Nuovo prodotto'}
                </h3>
                <button
                  type="button"
                  onClick={closeForm}
                  className="min-w-[44px] min-h-[44px] sm:min-w-[36px] sm:min-h-[36px] inline-flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded-xl"
                  aria-label="Chiudi modale prodotto"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
              </div>
            </div>

            <div
              ref={formBodyRef}
              onTouchStart={(e) => handleFormSwipeStart(e, true)}
              onTouchMove={(e) => handleFormSwipeMove(e, true)}
              onTouchEnd={handleFormSwipeEnd}
              onTouchCancel={handleFormSwipeEnd}
              className="p-4 sm:p-5 overflow-y-auto overscroll-contain space-y-3.5 text-xs touch-pan-y"
            >
              {!editingId && promotingQuickId && (
                <div className="rounded-xl border border-sky-200 dark:border-sky-500/35 bg-sky-50/90 dark:bg-sky-950/35 px-3 py-2 text-[11.5px] leading-snug text-sky-900 dark:text-sky-100">
                  <strong>Lista temporanea:</strong> questo articolo è solo nella lista temporanea. Se vuoi salvarlo nel catalogo permanente, premi{' '}
                  <strong className="text-emerald-700 dark:text-emerald-300">Salva prodotto</strong> qui sotto.
                </div>
              )}

              <div className="space-y-3">
                <label className="block space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Nome prodotto *
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    placeholder="Es. Biscotti, Latte, Zucchine, Pasta..."
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                  />
                  {/^integrale$/i.test(name.trim()) && (
                    <div className="pt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        Nome generico · specifica al volo:
                      </span>
                      {(
                        [
                          { label: 'Pasta integrale', cat: 'Dispensa' },
                          { label: 'Riso integrale', cat: 'Dispensa' },
                          { label: 'Pane integrale', cat: 'Dispensa' },
                          { label: 'Farina integrale', cat: 'Dispensa' },
                          { label: 'Biscotti integrali', cat: 'Colazione & Dolci' },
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
                          className="min-h-[30px] px-2.5 py-1 rounded-xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/15 text-[11px] font-semibold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-500/25 active:scale-95 transition-transform"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </label>

                <label className="block space-y-1">
                  <span className="text-slate-600 dark:text-slate-400 font-medium">
                    Quantità, descrizione
                  </span>
                  <input
                    ref={notesInputRef}
                    type="text"
                    autoFocus={Boolean(editingId) && formFocusTarget === 'notes'}
                    maxLength={240}
                    placeholder="Es. 2 confezioni, 500 g, marca Granarolo..."
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20"
                  />
                </label>
              </div>

              {/* Tipo prodotto / Dove si compra */}
              <div className="space-y-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3">
                <span className="block text-slate-600 dark:text-slate-400 font-medium">
                  Dove si compra
                </span>
                <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Dove si compra">
                  <button
                    type="button"
                    onClick={() => {
                      setNonFood(false);
                      setNonFoodManuallyPicked(true);
                    }}
                    aria-pressed={!nonFood}
                    className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-colors ${
                      !nonFood
                        ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-400 dark:text-slate-950 dark:border-emerald-400'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    IN&apos;S · MD · CONAD
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setNonFood(true);
                      setNonFoodManuallyPicked(true);
                      setUnit((prev) => (prev === '1 kg' ? 'al pezzo' : prev));
                      window.requestAnimationFrame(() => {
                        buyPlaceInputRef.current?.focus();
                      });
                    }}
                    aria-pressed={nonFood}
                    className={`min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 rounded-xl text-[11.5px] font-semibold border transition-colors ${
                      nonFood
                        ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800'
                    }`}
                  >
                    Altro negozio
                  </button>
                </div>

                {nonFood && (
                  <div className="space-y-2.5 pt-1">
                    {placePricesList.length > 0 && (
                      <div className="space-y-1.5 rounded-xl border border-indigo-200/80 dark:border-indigo-500/30 bg-indigo-50/50 dark:bg-indigo-950/30 p-2.5">
                        <div className="text-[11px] font-semibold text-indigo-800 dark:text-indigo-200">
                          Prezzi salvati per negozio (clicca per modificare)
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {placePricesList.map((entry, idx) => {
                            const isActiveEditing =
                              buyPlace.trim().toLowerCase() === entry.place.toLowerCase();
                            const isBestSaved = idx === 0 && placePricesList.length >= 2;
                            return (
                              <div
                                key={entry.place}
                                className={`inline-flex items-center rounded-lg border text-[11px] font-semibold overflow-hidden transition-colors ${
                                  isActiveEditing
                                    ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-400'
                                    : isBestSaved
                                      ? 'bg-emerald-50 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-500/40'
                                      : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 border-indigo-200 dark:border-indigo-500/40'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => editSavedPlacePrice(entry)}
                                  className="px-2.5 py-1 inline-flex items-center gap-1.5"
                                >
                                  <span>{entry.place}</span>
                                  <span className="font-mono tabular-nums">
                                    {formatPriceEur(entry.price)}/
                                    {isPieceUnit(unit) ? 'pz' : isDefaultKgUnit(unit) ? 'kg' : unit}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeSavedPlacePrice(entry.place)}
                                  aria-label={`Rimuovi prezzo da ${entry.place}`}
                                  className="px-1.5 py-1 border-l border-current/15 opacity-75 hover:opacity-100"
                                >
                                  <X className="w-3 h-3" />
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                    {(() => {
                      const seenPlaceKeys = new Set<string>(
                        BASE_NON_FOOD_PLACES.map((p) => p.toLowerCase())
                      );
                      const articleExtraPlaces: string[] = [];
                      for (const candidate of [
                        ...customArticlePlaces,
                        ...placePricesList.map((pp) => pp.place),
                      ]) {
                        const clean = candidate.trim();
                        const key = clean.toLowerCase();
                        if (!clean || key === 'dove capita' || seenPlaceKeys.has(key)) continue;
                        seenPlaceKeys.add(key);
                        articleExtraPlaces.push(clean);
                      }
                      const articlePlaceOptions = [...BASE_NON_FOOD_PLACES, ...articleExtraPlaces];
                      const trimmedPlace = buyPlace.trim();
                      const activePlaceLabel = trimmedPlace || 'Dove capita';
                      const activeHasSavedPrice = placePricesList.some(
                        (p) => p.place.toLowerCase() === activePlaceLabel.toLowerCase()
                      );

                      return (
                        <>
                          <div className="flex flex-wrap gap-1.5">
                            {articlePlaceOptions.map((place) => {
                              const active = trimmedPlace.toLowerCase() === place.toLowerCase();
                              return (
                                <button
                                  key={place}
                                  type="button"
                                  onClick={() => {
                                    const hasTypedStoreAndPrice =
                                      Boolean(trimmedPlace) &&
                                      parseOptionalPrice(pricePlace) !== null &&
                                      trimmedPlace.toLowerCase() !== place.toLowerCase();
                                    if (hasTypedStoreAndPrice) {
                                      commitPendingPlacePrice();
                                    }
                                    const existingMatch = placePricesList.find(
                                      (p) => p.place.toLowerCase() === place.toLowerCase()
                                    );
                                    setBuyPlace(place);
                                    if (existingMatch) {
                                      setPricePlace(existingMatch.price.toFixed(2).replace('.', ','));
                                    } else if (hasTypedStoreAndPrice) {
                                      setPricePlace('');
                                    }
                                  }}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                                    active
                                      ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                                      : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700'
                                  }`}
                                >
                                  {place}
                                </button>
                              );
                            })}
                          </div>

                          <input
                            ref={buyPlaceInputRef}
                            type="text"
                            maxLength={40}
                            value={buyPlace}
                            onChange={(e) => setBuyPlace(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                e.stopPropagation();
                                const cleaned = registerCustomPlaceForArticle(buyPlace);
                                if (cleaned) {
                                  setBuyPlace(cleaned);
                                }
                                pricePlaceInputRef.current?.focus();
                              }
                            }}
                            placeholder="Oppure scrivi negozio (es. Farmacia)..."
                            className="w-full min-h-[40px] sm:min-h-0 px-3 py-1.5 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                          />

                          <div className="space-y-1">
                            <span className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                              {trimmedPlace
                                ? activeHasSavedPrice
                                  ? `Modifica prezzo da ${trimmedPlace} (€/${isPieceUnit(unit) ? 'pezzo' : isDefaultKgUnit(unit) ? 'kg' : unit})`
                                  : `Prezzo da ${trimmedPlace} (€/${isPieceUnit(unit) ? 'pezzo' : isDefaultKgUnit(unit) ? 'kg' : unit}) — opzionale`
                                : `Prezzo (€/${isPieceUnit(unit) ? 'pezzo' : isDefaultKgUnit(unit) ? 'kg' : unit}) — opzionale`}
                            </span>
                            <div className="relative">
                              <input
                                ref={pricePlaceInputRef}
                                type="text"
                                inputMode="decimal"
                                placeholder="Es. 3,50"
                                value={pricePlace}
                                onChange={(e) => setPricePlace(e.target.value)}
                                onBlur={() => {
                                  if (activeHasSavedPrice) {
                                    commitPendingPlacePrice();
                                  }
                                }}
                                className="w-full min-h-[42px] sm:min-h-0 px-3 py-1.5 pr-12 text-base sm:text-xs bg-white dark:bg-slate-900 border border-indigo-300 dark:border-indigo-500/40 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-indigo-500"
                              />
                              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-mono text-slate-400 dark:text-slate-500">
                                €/{isPieceUnit(unit) ? 'pz' : isDefaultKgUnit(unit) ? 'kg' : unit}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Per salvare più negozi (es. Mela Rossa 3,50 € e Action 2,80 €), inserisci un negozio e prezzo, poi tocca l&apos;altro negozio o salva.
                            </p>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* 3-Column Supermarket Price Inputs */}
              <div className="space-y-1.5">
                <div className="text-slate-600 dark:text-slate-400 font-medium">
                  {nonFood
                    ? `Confronto opzionale supermercati (€/${isPieceUnit(unit) ? 'pezzo' : isDefaultKgUnit(unit) ? 'kg' : unit}) — es. se lo trovi anche da IN'S/MD/CONAD`
                    : `Prezzi (€/${isPieceUnit(unit) ? 'pezzo' : isDefaultKgUnit(unit) ? 'kg' : unit}) — lascia vuoto se assente`}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <label className="space-y-1">
                    <span className="block text-[11px] text-amber-700 dark:text-amber-300 font-bold">
                      IN&apos;S (€)
                    </span>
                    <input
                      ref={priceInsInputRef}
                      type="text"
                      inputMode="decimal"
                      placeholder="—"
                      value={priceIns}
                      onChange={(e) => setPriceIns(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-amber-300 dark:border-amber-500/35 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-amber-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="block text-[11px] text-sky-700 dark:text-sky-300 font-bold">
                      MD (€)
                    </span>
                    <input
                      ref={priceMdInputRef}
                      type="text"
                      inputMode="decimal"
                      placeholder="—"
                      value={priceMd}
                      onChange={(e) => setPriceMd(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-sky-300 dark:border-sky-500/35 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-sky-500"
                    />
                  </label>

                  <label className="space-y-1">
                    <span className="block text-[11px] text-rose-700 dark:text-rose-300 font-bold">
                      CONAD (€)
                    </span>
                    <input
                      ref={priceConadInputRef}
                      type="text"
                      inputMode="decimal"
                      placeholder="—"
                      value={priceConad}
                      onChange={(e) => setPriceConad(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-2.5 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-rose-300 dark:border-rose-500/35 rounded-xl sm:rounded-lg font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-600 focus:outline-none focus:border-rose-500"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 items-start">
                <div className="space-y-1">
                  <span className="block text-slate-600 dark:text-slate-400 font-medium">
                    Prezzo riferito a
                  </span>
                  <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Prezzo riferito a">
                    <button
                      type="button"
                      onClick={() => setUnit('1 kg')}
                      aria-pressed={isDefaultKgUnit(unit)}
                      className={`min-h-[40px] sm:min-h-[34px] px-2 py-1.5 rounded-xl sm:rounded-lg text-[11.5px] font-semibold border transition-colors ${
                        isDefaultKgUnit(unit)
                          ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
                      }`}
                    >
                      Al kg
                    </button>
                    <button
                      type="button"
                      onClick={() => setUnit('al pezzo')}
                      aria-pressed={isPieceUnit(unit)}
                      className={`min-h-[40px] sm:min-h-[34px] px-2 py-1.5 rounded-xl sm:rounded-lg text-[11.5px] font-semibold border transition-colors ${
                        isPieceUnit(unit)
                          ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
                      }`}
                    >
                      Al pezzo
                    </button>
                  </div>
                  {!isDefaultKgUnit(unit) && !isPieceUnit(unit) && (
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Valore precedente: {unit} (seleziona Al kg o Al pezzo per aggiornare)
                    </div>
                  )}
                </div>

                <label className="space-y-1 min-w-0">
                  <span className="text-slate-600 dark:text-slate-400 font-medium flex items-center justify-between gap-1.5">
                    <span className="truncate">Categoria</span>
                    {categoryAutoDetected && (
                      <span className="inline-flex items-center gap-0.5 text-[10.5px] font-medium text-emerald-600 dark:text-emerald-300 shrink-0">
                        <Sparkles className="w-3 h-3" />
                        Auto
                      </span>
                    )}
                  </span>
                  <select
                    value={category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setCategory(nextCat);
                      setCategoryManuallyPicked(true);
                      setCategoryAutoDetected(false);
                      if (
                        nextCat === 'Casa & Altro' &&
                        !nonFood &&
                        !priceIns.trim() &&
                        !priceMd.trim() &&
                        !priceConad.trim()
                      ) {
                        setNonFood(true);
                        setUnit((prev) => (prev === '1 kg' ? 'al pezzo' : prev));
                        window.requestAnimationFrame(() => {
                          buyPlaceInputRef.current?.focus();
                        });
                      }
                    }}
                    className="w-full min-h-[40px] sm:min-h-[34px] px-2.5 py-1.5 text-sm sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500 truncate"
                  >
                    {categoriesPresent.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="block text-slate-600 dark:text-slate-400 font-medium">
                  Foto prodotto (facoltativa)
                </span>
                <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="w-12 h-12 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-center justify-center shrink-0">
                      <GroceryProductArt
                        name={name || 'Prodotto'}
                        category={category}
                        notes={notes}
                        className="w-8 h-8"
                      />
                    </div>
                    {photoDataUrl && (
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoPreviewTarget({
                            name: name.trim() || 'Prodotto',
                            category,
                            photoDataUrl,
                            subtitle: 'Anteprima foto prodotto',
                          })
                        }
                        aria-label="Ingrandisci foto prodotto"
                        title="Tocca per ingrandire"
                        className="relative group/modalphoto w-14 h-14 rounded-xl overflow-hidden border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0 hover:ring-2 hover:ring-sky-500 active:scale-95 transition-all"
                      >
                        <img
                          src={photoDataUrl}
                          alt=""
                          draggable={false}
                          className="w-full h-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 w-5 h-5 rounded-md bg-slate-950/70 text-white flex items-center justify-center">
                          <ZoomIn className="w-3 h-3" />
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <input
                      ref={photoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoFileChange}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={photoLoading}
                        onClick={() => photoInputRef.current?.click()}
                        className="min-h-[40px] sm:min-h-[34px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 font-semibold text-xs inline-flex items-center gap-1.5 hover:border-sky-400 active:scale-[0.98] disabled:opacity-60"
                      >
                        <Camera className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>
                          {photoLoading
                            ? 'Ottimizzazione...'
                            : photoDataUrl
                              ? 'Cambia foto'
                              : 'Aggiungi foto'}
                        </span>
                      </button>

                      {photoDataUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setPhotoDataUrl(undefined);
                            setPhotoError(null);
                          }}
                          className="min-h-[40px] sm:min-h-[34px] px-2.5 rounded-xl text-rose-600 dark:text-rose-400 font-semibold text-xs hover:bg-rose-50 dark:hover:bg-rose-500/15"
                        >
                          Rimuovi
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {photoError ? (
                        <span className="text-rose-600 dark:text-rose-400 font-medium">
                          {photoError}
                        </span>
                      ) : photoDataUrl ? (
                        'Foto allegata (tocca la foto per vederla grande)'
                      ) : (
                        'Scatta o carica una foto di riferimento senza sostituire l’icona'
                      )}
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={inShoppingList}
                onClick={() => setInShoppingList((prev) => !prev)}
                className={`w-full flex items-center justify-between gap-3 min-h-[56px] px-3.5 py-2.5 rounded-2xl border text-left transition-colors active:scale-[0.99] ${
                  inShoppingList
                    ? 'bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/35'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-900'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                      inShoppingList
                        ? 'bg-emerald-600 text-white dark:bg-emerald-400 dark:text-slate-950'
                        : 'bg-slate-200/80 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    }`}
                  >
                    <ShoppingBasket className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      Includi nella lista da comprare
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {inShoppingList
                        ? 'Appare subito tra gli articoli da prendere'
                        : 'Salvato solo nel catalogo prezzi'}
                    </div>
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    inShoppingList
                      ? 'bg-emerald-600 dark:bg-emerald-400'
                      : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white dark:bg-slate-950 shadow-xs transition-transform ${
                      inShoppingList ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </span>
              </button>
            </div>

            <div className="px-4 sm:px-5 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:pb-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
              {editingId ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = products.find((p) => p.id === editingId) || null;
                    closeForm();
                    if (target) setPendingDelete(target);
                  }}
                  aria-label="Elimina prodotto"
                  className="min-h-[44px] sm:min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 dark:text-rose-400 dark:hover:text-rose-300 bg-rose-50 hover:bg-rose-100 dark:bg-rose-500/10 dark:hover:bg-rose-500/20 rounded-xl shrink-0"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span className="hidden min-[380px]:inline">Elimina</span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center justify-end gap-2 flex-1">
                <button
                  type="button"
                  onClick={closeForm}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-xl"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={saving || photoLoading}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[38px] px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 rounded-xl disabled:opacity-60"
                >
                  {saving ? 'Salvataggio...' : editingId ? 'Salva modifiche' : 'Salva prodotto'}
                </button>
              </div>
            </div>
          </form>
        </div>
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
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.name}`}
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-1 sm:hidden" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Eliminare {pendingDelete.name}?
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Verrà rimosso dalla tua lista spesa su Firebase.
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-[36px] px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl"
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
          backdropClassName="fixed inset-0 z-[85] flex items-end sm:items-center justify-center bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-lg max-h-[min(88dvh,100%)] flex flex-col bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
        >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-2.5 sm:hidden shrink-0" />
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  Sync &amp; Notifiche Spesa
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSyncModal(false)}
                aria-label="Chiudi Sync e Notifiche"
                className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white rounded-xl"
              >
                <X className="w-4 h-4" />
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
                  <label className="block font-semibold text-slate-700 dark:text-slate-300">
                    Nome visibile nelle notifiche per questo telefono
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={40}
                      value={actorDraft}
                      onChange={(e) => setActorDraft(e.target.value)}
                      placeholder="Es. Maurizio o Roberta"
                      className="flex-1 min-h-[42px] px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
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
                      className="min-h-[42px] px-3.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-950 font-semibold"
                    >
                      Salva
                    </button>
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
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
                              : 'text-slate-500 dark:text-slate-400'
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
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    Su iPhone Safari blocca le notifiche nel browser normale: apri My Home da{' '}
                    <strong>Condividi → Aggiungi a schermata Home</strong>, apri l&apos;icona e tocca il pulsante qui sotto.
                  </p>
                ) : pushEnv.isAndroid && pushSubscribedHere && pushEnv.permission === 'granted' ? (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    Notifiche push attive anche ad app chiusa. Su alcuni Android (Samsung/Xiaomi), se non arrivano a schermo spento imposta Chrome / My Home su <strong>Info app → Batteria → Senza restrizioni</strong>.
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    Ricevi un avviso immediato quando l&apos;altro telefono aggiunge, spunta o modifica qualcosa nella lista della spesa.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  {onEnablePush && (
                    <button
                      type="button"
                      disabled={pushBusy || readOnly}
                      onClick={() => void handleTriggerEnablePush()}
                      className="flex-1 min-w-[190px] min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white dark:bg-sky-400 dark:text-slate-950 font-semibold whitespace-nowrap disabled:opacity-50"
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
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 font-semibold whitespace-nowrap disabled:opacity-50"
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
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Telefoni registrati ({pushSubscriptions.length})
                    </div>
                    <div className="space-y-1">
                      {pushSubscriptions.map((sub) => (
                        <div
                          key={sub.endpoint}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-[11px]"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                            {sub.actorName}
                            {sub.deviceId === effectiveDeviceId ? ' (questo telefono)' : ''}
                          </span>
                          <span className="text-slate-400 dark:text-slate-500 shrink-0 font-mono">
                            {new Date(sub.updatedAt).toLocaleDateString('it-IT')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {isHouseOwner && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-slate-100">
                    <UserPlus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Account abilitati solo per la Spesa</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Predefiniti: mauminieri@gmail.com, dellangeloroberta@gmail.com. Puoi aggiungere altre email Google abilitate a modificare solo questa pagina:
                  </p>
                  <form onSubmit={(e) => void handleAddPartnerEmail(e)} className="flex items-center gap-2">
                    <input
                      type="email"
                      value={partnerEmailInput}
                      onChange={(e) => setPartnerEmailInput(e.target.value)}
                      placeholder="email.partner@gmail.com"
                      className="flex-1 min-h-[40px] px-3 py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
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
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] font-medium"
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
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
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
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-[11px]"
                      >
                        <span className="text-slate-800 dark:text-slate-200 truncate">
                          {formatSpesaEventSummary(evt)}
                        </span>
                        <span className="text-slate-400 dark:text-slate-500 shrink-0 font-mono">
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
    </div>
  );
}
