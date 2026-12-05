import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  Building2,
  Calendar,
  CalendarClock,
  Car,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  FileUp,
  FolderOpen,
  GripVertical,
  HardDrive,
  Layers,
  Link2,
  Loader2,
  Lock,
  MoreHorizontal,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  Star,
  Tag,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  HomeDocumentCategory,
  HomeDocumentRecord,
  HomeReminderRecord,
  ProductResearchRecord,
} from '../types/home';
import {
  DedicatedVaultStorageStatus,
  DOCUMENT_CATEGORIES,
  formatFileSize,
  ShareableItemPayload,
  VaultFileMeta,
} from '../utils/documentVault';
import {
  CedolinoHolder,
  formatCedolinoHolderLabel,
  getCedolinoHolder,
  isCedolinoDocument,
  isCorruptedPayslipCompanyLabel,
  RecurringDocumentsConfig,
  ResolvedRecurringTemplate,
} from '../utils/recurringDocuments';
import { VaultCryptoStateSnapshot } from '../utils/vaultCrypto';
import { triggerHaptic } from '../utils/haptics';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { RecurringDocumentsSection } from './RecurringDocumentsSection';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';
import {
  BillKindFilter,
  BillSortOption,
  billSortOptionToParts,
  CATEGORY_ICON_STYLE,
  DocBillSortField,
  DocumentSortBy,
  formatDisplayDocumentNotes,
  formatScopedDocumentTitle,
  OriginFilter,
  partsToBillSortOption,
  SmartImportSummaryItem,
  SortDirection,
  UnifiedBillShareItem,
  UnifiedDocumentRow,
} from './DocumentsView';

type MobileSectionKey = 'periodici' | 'auto' | 'casa' | 'prodotti' | 'bollette';

const DEFAULT_MOBILE_SECTION_ORDER: MobileSectionKey[] = [
  'periodici',
  'auto',
  'casa',
  'prodotti',
  'bollette',
];

const MOBILE_SECTION_ORDER_STORAGE_KEY = 'myhome_docs_mobile_section_order_v1';

function loadStoredMobileSectionOrder(): MobileSectionKey[] {
  try {
    if (typeof window === 'undefined') return DEFAULT_MOBILE_SECTION_ORDER;
    const raw = window.localStorage.getItem(MOBILE_SECTION_ORDER_STORAGE_KEY);
    if (!raw) return DEFAULT_MOBILE_SECTION_ORDER;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_MOBILE_SECTION_ORDER;
    const valid = new Set<MobileSectionKey>(DEFAULT_MOBILE_SECTION_ORDER);
    const clean: MobileSectionKey[] = [];
    for (const item of parsed) {
      if (
        typeof item === 'string' &&
        valid.has(item as MobileSectionKey) &&
        !clean.includes(item as MobileSectionKey)
      ) {
        clean.push(item as MobileSectionKey);
      }
    }
    for (const def of DEFAULT_MOBILE_SECTION_ORDER) {
      if (!clean.includes(def)) clean.push(def);
    }
    return clean;
  } catch {
    return DEFAULT_MOBILE_SECTION_ORDER;
  }
}

const DOC_SORT_OPTIONS: Array<{
  key: DocumentSortBy;
  shortLabel: string;
  label: string;
  defaultDir: SortDirection;
  ascLabel: string;
  descLabel: string;
}> = [
  {
    key: 'pinned_name',
    shortLabel: 'Preferiti',
    label: 'Preferiti e Nome',
    defaultDir: 'asc',
    ascLabel: 'Preferiti · A → Z',
    descLabel: 'Preferiti · Z → A',
  },
  {
    key: 'date_desc',
    shortLabel: 'Data',
    label: 'Data documento',
    defaultDir: 'desc',
    ascLabel: 'Più vecchi',
    descLabel: 'Più recenti',
  },
  {
    key: 'name_asc',
    shortLabel: 'Nome',
    label: 'Ordine alfabetico',
    defaultDir: 'asc',
    ascLabel: 'A → Z',
    descLabel: 'Z → A',
  },
  {
    key: 'product_origin',
    shortLabel: 'Origine',
    label: 'Prodotto / Origine',
    defaultDir: 'asc',
    ascLabel: 'A → Z',
    descLabel: 'Z → A',
  },
];

const BILL_SORT_OPTIONS: Array<{
  key: BillSortOption;
  label: string;
}> = [
  { key: 'date_desc', label: 'Data: più recenti' },
  { key: 'date_asc', label: 'Data: meno recenti' },
  { key: 'amount_desc', label: 'Importo: dal più alto' },
  { key: 'amount_asc', label: 'Importo: dal più basso' },
  { key: 'name_asc', label: 'Titolo (A → Z)' },
  { key: 'name_desc', label: 'Titolo (Z → A)' },
];

export interface DocumentsMobileViewProps {
  documents: HomeDocumentRecord[];
  allUnifiedDocumentRows: UnifiedDocumentRow[];
  domainDocumentBuckets: {
    baseHouseRows: UnifiedDocumentRow[];
    houseRows: UnifiedDocumentRow[];
    houseCategoryCounts: Map<HomeDocumentCategory, number>;
    baseProductRows: UnifiedDocumentRow[];
    productRows: UnifiedDocumentRow[];
    productCategoryCounts: Map<HomeDocumentCategory, number>;
    carRows: UnifiedDocumentRow[];
    productGroups: Array<{
      groupKey: string;
      title: string;
      subtitle?: string;
      imageUrl?: string;
      rows: UnifiedDocumentRow[];
      latestDateMs: number;
    }>;
  };
  allBillsForSharing: UnifiedBillShareItem[];
  groupedBillBuckets: Array<{
    kind: UnifiedBillShareItem['kind'];
    title: string;
    items: UnifiedBillShareItem[];
    total: number;
  }>;
  billKindCounts: Record<'all' | 'luce' | 'acqua' | 'tari' | 'gse', number>;
  originCounts: {
    documenti: number;
    ricerche: number;
    macchina: number;
  };
  categoryCounts: Map<HomeDocumentCategory, number>;
  linkedProductFilterOptions: {
    items: Array<{
      groupKey: string;
      title: string;
      subtitle?: string;
      imageUrl?: string;
      count: number;
    }>;
    otherCount: number;
  };
  yearFilterOptions: Array<{ year: string; count: number }>;
  expiryStats: {
    totalAttentionCount: number;
    expiredCount: number;
    expiringSoonCount: number;
  };
  recurringTemplates: ResolvedRecurringTemplate[];
  recurringDueCount: number;
  effectiveRecurringConfig: RecurringDocumentsConfig;
  vaultMeta: Record<string, VaultFileMeta>;
  vaultStats: {
    totalFiles: number;
    cachedCount: number;
    missingOffline: number;
    legacyFirestoreCount: number;
  };
  vaultStorageStatus: DedicatedVaultStorageStatus | null;
  linkedReminderByDocId: Map<string, HomeReminderRecord>;
  researches: ProductResearchRecord[];
  researchesMap: Map<string, ProductResearchRecord>;
  carPlate: string;
  totalItemsCount: number;
  totalShareableBillsCount: number;
  readOnly: boolean;
  isGmailConnected: boolean;
  searchQuery: string;
  activeTab: 'all' | 'bollette' | 'ricerche' | HomeDocumentCategory;
  originFilter: OriginFilter;
  productFilter: string;
  yearFilter: string;
  expiryOnlyFilter: boolean;
  billKindFilter: BillKindFilter;
  groupByProduct: boolean;
  groupBillsByType: boolean;
  sortBy: DocumentSortBy;
  sortDirection: SortDirection;
  billSortBy: BillSortOption;
  hasAnyActiveFilter: boolean;
  selectionMode: boolean;
  selectedItemKeys: Set<string>;
  visibleSelectableEntries: Array<{
    key: string;
    folder: string;
    payload: ShareableItemPayload;
  }>;
  selectedVisibleEntries: Array<{
    key: string;
    folder: string;
    payload: ShareableItemPayload;
  }>;
  batchDownloading: boolean;
  autoImporting: boolean;
  importProgressLabel: string | null;
  smartImportResults: SmartImportSummaryItem[];
  statusNotice: string | null;
  importLinkUrl: string;
  importLinkProductChoice: string;
  importLinkPickerOpen: boolean;
  importLinkProductQuery: string;
  repairingWaterPeriods: boolean;
  waterBillsCount: number;
  onChangeSearchQuery: (q: string) => void;
  onSelectSegment: (seg: 'all' | 'documenti' | 'macchina' | 'bollette' | 'ricerche' | 'periodici') => void;
  onSelectCategoryTab: (cat: 'all' | HomeDocumentCategory) => void;
  onSelectProductFilter: (groupKey: string) => void;
  onChangeYearFilter: (year: string) => void;
  onToggleExpiryOnly: () => void;
  onChangeBillKindFilter: (kind: BillKindFilter) => void;
  onToggleGroupByProduct: () => void;
  onToggleGroupBillsByType: () => void;
  onChangeSortBy: (sort: DocumentSortBy) => void;
  onToggleSortDirection: () => void;
  onChangeBillSortBy: (sort: BillSortOption) => void;
  onResetAllFilters: () => void;
  onToggleSelectionMode: (enabled: boolean) => void;
  onToggleSelectedItemKey: (key: string) => void;
  onSelectAllVisible: () => void;
  onClearSelection: (exitMode?: boolean) => void;
  onDownloadSelectedZip: () => Promise<void>;
  onOpenStorageSheet: () => void;
  onTriggerSmartImportFiles: () => void;
  onOpenNewForm: () => void;
  onEditDocument: (doc: HomeDocumentRecord) => void;
  onOpenDocActionSheet: (row: UnifiedDocumentRow) => void;
  onOpenBillActionSheet: (bill: UnifiedBillShareItem) => void;
  onPreviewDocument: (row: UnifiedDocumentRow) => void;
  onPreviewBill: (bill: UnifiedBillShareItem) => void;
  onAttachBillPdf: (fileKey: string) => void;
  onSaveRecurringConfig: (next: RecurringDocumentsConfig) => Promise<void>;
  onUploadForRecurringTemplate: (
    template: ResolvedRecurringTemplate,
    file: File | null,
    preferredHolder?: CedolinoHolder | null
  ) => void | Promise<void>;
  onPreviewRawDocument: (doc: HomeDocumentRecord) => void;
  onDownloadRawDocument: (doc: HomeDocumentRecord) => void;
  onDismissSmartImportResults: () => void;
  onDismissStatusNotice: () => void;
  onChangeImportLinkUrl: (url: string) => void;
  onChangeImportLinkProductChoice: (choice: string) => void;
  onToggleImportLinkPicker: (open: boolean) => void;
  onChangeImportLinkProductQuery: (q: string) => void;
  onSubmitLinkImport: (e: React.FormEvent) => Promise<void>;
  onRepairWaterPeriods: () => Promise<void>;
  onSignIn?: () => void;
  onConnectGmail?: () => void;
  onOpenCar?: () => void;
  onOpenResearches?: () => void;
  onOpenBills?: () => void;
  onOpenReminders?: () => void;
  formatExpiryNotice: (
    doc: HomeDocumentRecord
  ) => { text: string; tone: 'expired' | 'soon' | 'ok' } | null;
  isPdfDocumentCandidate: (doc: HomeDocumentRecord, localFile?: VaultFileMeta) => boolean;
  renderBillIcon: (kind: UnifiedBillShareItem['kind'], sizeClass?: string) => React.ReactNode;
  getBillIconBg: (kind: UnifiedBillShareItem['kind']) => string;
  vaultCryptoState: VaultCryptoStateSnapshot;
  unencryptedSensitiveCount: number;
  unencryptedSensitiveDocIds: Set<string>;
  batchEncrypting: boolean;
  onOpenVaultModal: () => void;
  onEncryptSensitiveDocuments: () => void;
}

export function DocumentsMobileView({
  documents,
  allUnifiedDocumentRows,
  domainDocumentBuckets,
  allBillsForSharing,
  groupedBillBuckets,
  billKindCounts,
  originCounts,
  categoryCounts,
  linkedProductFilterOptions,
  yearFilterOptions,
  expiryStats,
  recurringTemplates,
  recurringDueCount,
  effectiveRecurringConfig,
  vaultMeta,
  vaultStats,
  vaultStorageStatus,
  linkedReminderByDocId,
  researches,
  researchesMap,
  carPlate,
  totalItemsCount,
  totalShareableBillsCount,
  readOnly,
  isGmailConnected,
  searchQuery,
  activeTab,
  originFilter,
  productFilter,
  yearFilter,
  expiryOnlyFilter,
  billKindFilter,
  groupByProduct,
  groupBillsByType,
  sortBy,
  sortDirection,
  billSortBy,
  hasAnyActiveFilter,
  selectionMode,
  selectedItemKeys,
  visibleSelectableEntries,
  selectedVisibleEntries,
  batchDownloading,
  autoImporting,
  importProgressLabel,
  smartImportResults,
  statusNotice,
  importLinkUrl,
  importLinkProductChoice,
  importLinkPickerOpen,
  importLinkProductQuery,
  repairingWaterPeriods,
  waterBillsCount,
  onChangeSearchQuery,
  onSelectSegment,
  onSelectCategoryTab,
  onSelectProductFilter,
  onChangeYearFilter,
  onToggleExpiryOnly,
  onChangeBillKindFilter,
  onToggleGroupByProduct,
  onToggleGroupBillsByType,
  onChangeSortBy,
  onToggleSortDirection,
  onChangeBillSortBy,
  onResetAllFilters,
  onToggleSelectionMode,
  onToggleSelectedItemKey,
  onSelectAllVisible,
  onClearSelection,
  onDownloadSelectedZip,
  onOpenStorageSheet,
  onTriggerSmartImportFiles,
  onOpenNewForm,
  onEditDocument,
  onOpenDocActionSheet,
  onOpenBillActionSheet,
  onPreviewDocument,
  onPreviewBill,
  onAttachBillPdf,
  onSaveRecurringConfig,
  onUploadForRecurringTemplate,
  onPreviewRawDocument,
  onDownloadRawDocument,
  onDismissSmartImportResults,
  onDismissStatusNotice,
  onChangeImportLinkUrl,
  onChangeImportLinkProductChoice,
  onToggleImportLinkPicker,
  onChangeImportLinkProductQuery,
  onSubmitLinkImport,
  onRepairWaterPeriods,
  onSignIn,
  onConnectGmail,
  onOpenCar,
  onOpenResearches,
  onOpenBills,
  onOpenReminders,
  formatExpiryNotice,
  isPdfDocumentCandidate,
  renderBillIcon,
  getBillIconBg,
  vaultCryptoState,
  unencryptedSensitiveCount,
  unencryptedSensitiveDocIds,
  batchEncrypting,
  onOpenVaultModal,
  onEncryptSensitiveDocuments,
}: DocumentsMobileViewProps) {
  const [activePicker, setActivePicker] = useState<'category' | 'sort' | 'add' | 'link' | null>(
    null
  );
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [periodiciExpanded, setPeriodiciExpanded] = useState(
    () => originFilter === 'periodici' || recurringDueCount > 0
  );
  const [expandedSections, setExpandedSections] = useState({
    auto: true,
    casa: true,
    prodotti: true,
    bollette: true,
  });

  const [sectionOrder, setSectionOrder] = useState<MobileSectionKey[]>(
    loadStoredMobileSectionOrder
  );
  const [draggingSection, setDraggingSection] = useState<MobileSectionKey | null>(null);

  function toggleSection(key: 'auto' | 'casa' | 'prodotti' | 'bollette') {
    if (draggingSectionRef.current || Date.now() - sectionHoldSuppressClickAtRef.current < 600) {
      return;
    }
    triggerHaptic('light');
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // Smooth swipe-to-dismiss & 60fps visualViewport tracking (matching Grocery/RemindersMobileView)
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const portalRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef<number>(0);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef(false);

  // Section header long-press reorder state
  const draggingSectionRef = useRef<MobileSectionKey | null>(null);
  const sectionOrderRef = useRef<MobileSectionKey[]>(sectionOrder);
  const sectionListRef = useRef<HTMLDivElement | null>(null);
  const sectionElemRefs = useRef<Partial<Record<MobileSectionKey, HTMLElement | null>>>({});
  const sectionHoldTimerRef = useRef<number | null>(null);
  const sectionHoldStartRef = useRef<{ key: MobileSectionKey; x: number; y: number } | null>(null);
  const sectionHoldSuppressClickAtRef = useRef<number>(0);
  const dragAnchorHeaderTopRef = useRef<number | null>(null);

  sectionOrderRef.current = sectionOrder;
  draggingSectionRef.current = draggingSection;

  // Long-press haptics on cards
  const longPressTimerRef = useRef<number | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const popResetTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const longPressFiredAtRef = useRef<number>(0);
  const [holdingKey, setHoldingKey] = useState<string | null>(null);
  const [popKey, setPopKey] = useState<string | null>(null);

  useEffect(() => {
    if (originFilter === 'periodici') {
      setPeriodiciExpanded(true);
    }
  }, [originFilter]);

  useEffect(() => {
    const hasSearch = searchQuery.trim().length > 0;
    if (
      !hasSearch &&
      !expiryOnlyFilter &&
      originFilter === 'all' &&
      activeTab === 'all' &&
      productFilter === 'all'
    ) {
      return;
    }
    setExpandedSections((prev) => ({
      auto:
        prev.auto ||
        hasSearch ||
        expiryOnlyFilter ||
        originFilter === 'macchina' ||
        activeTab !== 'all',
      casa:
        prev.casa ||
        hasSearch ||
        expiryOnlyFilter ||
        originFilter === 'documenti' ||
        activeTab !== 'all',
      prodotti:
        prev.prodotti ||
        hasSearch ||
        expiryOnlyFilter ||
        originFilter === 'ricerche' ||
        activeTab === 'ricerche' ||
        productFilter !== 'all' ||
        activeTab !== 'all',
      bollette:
        prev.bollette ||
        hasSearch ||
        originFilter === 'bollette' ||
        activeTab === 'bollette',
    }));
  }, [searchQuery, expiryOnlyFilter, originFilter, activeTab, productFilter]);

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
    try {
      window.localStorage.setItem(MOBILE_SECTION_ORDER_STORAGE_KEY, JSON.stringify(sectionOrder));
    } catch {
      // ignore storage errors
    }
  }, [sectionOrder]);

  function clearSectionHoldPending() {
    if (sectionHoldTimerRef.current !== null) {
      window.clearTimeout(sectionHoldTimerRef.current);
      sectionHoldTimerRef.current = null;
    }
    sectionHoldStartRef.current = null;
  }

  function makeSectionHoldHandlers(key: MobileSectionKey) {
    return {
      onPointerDown: (e: React.PointerEvent) => {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        if ((e.target as HTMLElement).closest('button[data-no-section-drag="true"]')) {
          return;
        }
        clearSectionHoldPending();
        sectionHoldStartRef.current = { key, x: e.clientX, y: e.clientY };
        sectionHoldTimerRef.current = window.setTimeout(() => {
          sectionHoldTimerRef.current = null;
          sectionHoldStartRef.current = null;
          const el = sectionElemRefs.current[key];
          dragAnchorHeaderTopRef.current = el ? el.getBoundingClientRect().top : null;
          sectionHoldSuppressClickAtRef.current = Date.now();
          draggingSectionRef.current = key;
          setDraggingSection(key);
          triggerHaptic('longPress');
        }, 320);
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (
          !sectionHoldStartRef.current ||
          sectionHoldTimerRef.current === null ||
          draggingSectionRef.current
        ) {
          return;
        }
        const dx = e.clientX - sectionHoldStartRef.current.x;
        const dy = e.clientY - sectionHoldStartRef.current.y;
        if (dx * dx + dy * dy > 100) {
          clearSectionHoldPending();
        }
      },
      onPointerUp: () => {
        if (!draggingSectionRef.current) clearSectionHoldPending();
      },
      onPointerCancel: () => {
        if (!draggingSectionRef.current) clearSectionHoldPending();
      },
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    };
  }

  useLayoutEffect(() => {
    const listEl = sectionListRef.current;
    if (!listEl) return;
    if (!draggingSection) {
      listEl.style.paddingTop = '';
      dragAnchorHeaderTopRef.current = null;
      return;
    }
    const el = sectionElemRefs.current[draggingSection];
    if (el && dragAnchorHeaderTopRef.current !== null) {
      const nowTop = el.getBoundingClientRect().top;
      const diff = dragAnchorHeaderTopRef.current - nowTop;
      if (diff > 2) {
        listEl.style.paddingTop = `${Math.round(diff)}px`;
      }
    }
  }, [draggingSection]);

  useEffect(() => {
    return () => {
      clearLongPress();
      clearSectionHoldPending();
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

  function consumeLongPressSuppressClick(): boolean {
    if (!longPressFiredRef.current) return false;
    const withinWindow = Date.now() - longPressFiredAtRef.current < 800;
    longPressFiredRef.current = false;
    return withinWindow;
  }

  // Sync visualViewport directly to the portal DOM node via rAF for 60/120fps iPhone keyboard support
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

  // Instant first-tap activation & keyboard focus on iOS even during/after scroll
  useEffect(() => {
    const formEl = idleFormRef.current;
    if (!formEl || drawerOpen) return;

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

  // Live instant search matches inside drawer while typing
  const drawerLiveResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { docs: [] as UnifiedDocumentRow[], bills: [] as UnifiedBillShareItem[] };
    const matchedDocs = domainDocumentBuckets.houseRows
      .concat(domainDocumentBuckets.carRows, domainDocumentBuckets.productRows)
      .slice(0, 6);
    const matchedBills = allBillsForSharing.slice(0, 4);
    return { docs: matchedDocs, bills: matchedBills };
  }, [searchQuery, domainDocumentBuckets, allBillsForSharing]);

  // Active section visibility
  const showBillsSection =
    !expiryOnlyFilter &&
    (activeTab === 'bollette' ||
      originFilter === 'bollette' ||
      (activeTab === 'all' && originFilter === 'all' && allBillsForSharing.length > 0));
  const showDocsSection =
    activeTab !== 'bollette' &&
    originFilter !== 'bollette' &&
    originFilter !== 'periodici';
  const showRecurringSection =
    !expiryOnlyFilter &&
    (originFilter === 'periodici' ||
      (activeTab === 'all' &&
        originFilter === 'all' &&
        yearFilter === 'all' &&
        productFilter === 'all' &&
        !searchQuery.trim()));

  const { houseRows, productRows, carRows, productGroups } = domainDocumentBuckets;
  const hasAnyContent =
    showRecurringSection ||
    (showDocsSection &&
      (houseRows.length > 0 || productRows.length > 0 || carRows.length > 0)) ||
    (showBillsSection && allBillsForSharing.length > 0);

  useEffect(() => {
    if (!draggingSection) return;

    const getVisibleOrder = (order: MobileSectionKey[]): MobileSectionKey[] =>
      order.filter((k) => {
        if (k === 'periodici') return showRecurringSection;
        if (k === 'auto') return showDocsSection && carRows.length > 0;
        if (k === 'casa') return showDocsSection && houseRows.length > 0;
        if (k === 'prodotti') return showDocsSection && productRows.length > 0;
        return showBillsSection && allBillsForSharing.length > 0;
      });

    const moveSectionTo = (dragKey: MobileSectionKey, targetKey: MobileSectionKey) => {
      setSectionOrder((prev) => {
        const fromIdx = prev.indexOf(dragKey);
        const toIdx = prev.indexOf(targetKey);
        if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) return prev;
        const next = [...prev];
        const [moved] = next.splice(fromIdx, 1);
        next.splice(toIdx, 0, moved);
        sectionOrderRef.current = next;
        return next;
      });
      triggerHaptic('selection');
    };

    const handleTouchMoveLock = (e: TouchEvent) => {
      if (draggingSectionRef.current) {
        e.preventDefault();
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      const activeKey = draggingSectionRef.current;
      if (!activeKey) return;
      const visibleOrder = getVisibleOrder(sectionOrderRef.current);
      const curVisIdx = visibleOrder.indexOf(activeKey);
      if (curVisIdx === -1) return;

      const y = e.clientY;
      if (curVisIdx > 0) {
        const prevKey = visibleOrder[curVisIdx - 1];
        const prevRect = sectionElemRefs.current[prevKey]?.getBoundingClientRect();
        if (prevRect && y < prevRect.top + prevRect.height * 0.65) {
          moveSectionTo(activeKey, prevKey);
          return;
        }
      }
      if (curVisIdx < visibleOrder.length - 1) {
        const nextKey = visibleOrder[curVisIdx + 1];
        const nextRect = sectionElemRefs.current[nextKey]?.getBoundingClientRect();
        if (nextRect && y > nextRect.top + nextRect.height * 0.35) {
          moveSectionTo(activeKey, nextKey);
          return;
        }
      }
    };

    const handlePointerEnd = () => {
      const droppedKey = draggingSectionRef.current;
      draggingSectionRef.current = null;
      sectionHoldSuppressClickAtRef.current = Date.now();
      const hadSpacer =
        Boolean(sectionListRef.current?.style.paddingTop) &&
        parseFloat(sectionListRef.current?.style.paddingTop || '0') > 4;
      setDraggingSection(null);
      if (hadSpacer && droppedKey) {
        window.requestAnimationFrame(() => {
          sectionElemRefs.current[droppedKey]?.scrollIntoView({
            block: 'nearest',
            behavior: 'smooth',
          });
        });
      }
    };

    window.addEventListener('touchmove', handleTouchMoveLock, { passive: false });
    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerEnd);
    window.addEventListener('pointercancel', handlePointerEnd);
    window.addEventListener('blur', handlePointerEnd);
    return () => {
      window.removeEventListener('touchmove', handleTouchMoveLock);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerEnd);
      window.removeEventListener('pointercancel', handlePointerEnd);
      window.removeEventListener('blur', handlePointerEnd);
    };
  }, [
    draggingSection,
    showRecurringSection,
    showDocsSection,
    showBillsSection,
    carRows.length,
    houseRows.length,
    productRows.length,
    allBillsForSharing.length,
  ]);

  const activeCategoryChipLabel = useMemo(() => {
    if (expiryOnlyFilter) return `Scadenze (${expiryStats.totalAttentionCount})`;
    if (originFilter === 'periodici') return 'Periodici';
    if (originFilter === 'documenti') return 'Casa';
    if (originFilter === 'macchina') return `Auto ${carPlate}`;
    if (originFilter === 'ricerche' || activeTab === 'ricerche') {
      if (productFilter !== 'all') {
        const matchProd = linkedProductFilterOptions.items.find(
          (i) => i.groupKey === productFilter
        );
        return matchProd ? matchProd.title : 'Prodotto';
      }
      return 'Prodotti';
    }
    if (originFilter === 'bollette' || activeTab === 'bollette') {
      if (billKindFilter === 'luce') return 'Bollette Luce';
      if (billKindFilter === 'acqua') return 'Bollette Acqua';
      if (billKindFilter === 'tari') return 'TARI';
      if (billKindFilter === 'gse') return 'Bonifici GSE';
      return 'Bollette & GSE';
    }
    if (activeTab !== 'all') return activeTab;
    if (yearFilter !== 'all') return `Anno ${yearFilter}`;
    return 'Tutte le sezioni';
  }, [
    expiryOnlyFilter,
    expiryStats.totalAttentionCount,
    originFilter,
    activeTab,
    carPlate,
    productFilter,
    linkedProductFilterOptions.items,
    billKindFilter,
    yearFilter,
  ]);

  const bottomSectionButtonLabel = useMemo(() => {
    if (expiryOnlyFilter) return 'Scadenze';
    if (originFilter === 'periodici') return 'Periodici';
    if (originFilter === 'documenti') return 'Casa';
    if (originFilter === 'macchina') return 'Auto';
    if (originFilter === 'ricerche' || activeTab === 'ricerche') return 'Prodotti';
    if (originFilter === 'bollette' || activeTab === 'bollette') {
      if (billKindFilter === 'luce') return 'Luce';
      if (billKindFilter === 'acqua') return 'Acqua';
      if (billKindFilter === 'tari') return 'TARI';
      if (billKindFilter === 'gse') return 'GSE';
      return 'Bollette';
    }
    if (activeTab !== 'all') return activeTab;
    if (yearFilter !== 'all') return yearFilter;
    return 'Sezioni';
  }, [
    expiryOnlyFilter,
    originFilter,
    activeTab,
    billKindFilter,
    yearFilter,
  ]);

  const visibleCount = useMemo(() => {
    if (originFilter === 'periodici') return recurringTemplates.length;
    return (
      (showDocsSection ? houseRows.length + productRows.length + carRows.length : 0) +
      (showBillsSection ? allBillsForSharing.length : 0)
    );
  }, [
    originFilter,
    recurringTemplates.length,
    showDocsSection,
    showBillsSection,
    houseRows.length,
    productRows.length,
    carRows.length,
    allBillsForSharing.length,
  ]);

  function renderMobileDocRow(
    row: UnifiedDocumentRow,
    hideLinkedProduct = false
  ): React.ReactNode {
    const { doc, origin, fileKey } = row;
    const catStyle = CATEGORY_ICON_STYLE[doc.category] || CATEGORY_ICON_STYLE.Altro;
    const CatIcon = catStyle.icon;
    const localFile = fileKey ? vaultMeta[fileKey] : undefined;
    const canOpen = Boolean(
      (!readOnly && (localFile || doc.fileName || doc.attachmentKey)) || doc.cloudUrl
    );
    const isPdf = isPdfDocumentCandidate(doc, localFile);
    const expiryNotice = formatExpiryNotice(doc);
    const cleanRef =
      doc.referenceCode &&
      !doc.referenceCode.startsWith('ART:') &&
      !doc.referenceCode.startsWith('RES:') &&
      !doc.referenceCode.startsWith('AUTO:') &&
      !doc.referenceCode.startsWith('REC:')
        ? doc.referenceCode
        : '';
    const scopedTitle =
      hideLinkedProduct && origin.isApplianceOrArticle
        ? formatScopedDocumentTitle(doc.title, origin.groupTitle)
        : doc.title;
    const displayNotes = formatDisplayDocumentNotes(doc.notes);
    const cleanRowProvider =
      isCedolinoDocument(doc) && isCorruptedPayslipCompanyLabel(doc.provider)
        ? ''
        : doc.provider;
    const providerRedundantInGroup =
      hideLinkedProduct &&
      origin.isApplianceOrArticle &&
      Boolean(cleanRowProvider?.trim()) &&
      origin.groupTitle.toLowerCase().startsWith(cleanRowProvider.trim().toLowerCase());
    const showCategoryInMeta =
      !(hideLinkedProduct && origin.isApplianceOrArticle) ||
      (doc.category !== 'Altro' && doc.category !== origin.attachmentTypeLabel);

    const cedolinoHolderLabel = isCedolinoDocument(doc)
      ? formatCedolinoHolderLabel(getCedolinoHolder(doc))
      : '';
    const showCedolinoHolderInMeta =
      Boolean(cedolinoHolderLabel) &&
      !scopedTitle.toLowerCase().includes(cedolinoHolderLabel.toLowerCase());

    const metaItems: string[] = [];
    if (!providerRedundantInGroup && cleanRowProvider) metaItems.push(cleanRowProvider);
    if (origin.isApplianceOrArticle && !hideLinkedProduct) {
      metaItems.push(origin.groupTitle);
    } else if (showCategoryInMeta) {
      metaItems.push(doc.category);
    }
    if (origin.attachmentTypeLabel) metaItems.push(origin.attachmentTypeLabel);
    if (showCedolinoHolderInMeta) metaItems.push(cedolinoHolderLabel);
    if (cleanRef) metaItems.push(`#${cleanRef}`);
    if (doc.issueDate) metaItems.push(doc.issueDate);

    const selectKey = `doc:${row.rowKey}`;
    const isRowSelected = selectedItemKeys.has(selectKey);
    const itemKey = `mdoc_${row.rowKey}`;
    const hasCarLink = origin.key === 'macchina' && Boolean(onOpenCar);
    const hasRemLink = linkedReminderByDocId.has(doc.id) && Boolean(onOpenReminders);

    return (
      <article
        key={row.rowKey}
        role="button"
        tabIndex={0}
        {...makeLongPressHandlers(itemKey, () => onOpenDocActionSheet(row))}
        onClick={() => {
          if (consumeLongPressSuppressClick()) return;
          if (selectionMode) {
            triggerHaptic('selection');
            onToggleSelectedItemKey(selectKey);
            return;
          }
          triggerHaptic('light');
          if (canOpen) {
            onPreviewDocument(row);
          } else {
            onOpenDocActionSheet(row);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (selectionMode) {
              onToggleSelectedItemKey(selectKey);
            } else if (canOpen) {
              onPreviewDocument(row);
            } else {
              onOpenDocActionSheet(row);
            }
          }
        }}
        className={`relative overflow-hidden px-4 py-3.5 flex items-start gap-3 transition-colors select-none [-webkit-touch-callout:none] cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/45 ${
          selectionMode && isRowSelected ? 'bg-brand-50/55 dark:bg-brand-500/10' : ''
        } ${getHapticCardClass(itemKey)}`}
      >
        {renderHoldProgressBar(itemKey)}

        {selectionMode && (
          <span
            aria-hidden="true"
            className={`pt-2 shrink-0 ${
              isRowSelected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-300 dark:text-slate-600'
            }`}
          >
            {isRowSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
          </span>
        )}

        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${catStyle.surfaceBg}`}
        >
          {origin.isApplianceOrArticle && !hideLinkedProduct && origin.imageUrl ? (
            <img
              src={origin.imageUrl}
              alt=""
              className="w-10 h-10 rounded-xl object-cover bg-white"
            />
          ) : (
            <CatIcon className={`w-4.5 h-4.5 ${catStyle.iconColor}`} />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5 min-w-0">
              <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-2 break-words min-w-0">
                {scopedTitle}
              </h3>
              {doc.pinned && (
                <Star
                  aria-label="In evidenza"
                  className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0 mt-1"
                />
              )}
            </div>
          </div>

          <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-slate-400 leading-relaxed tabular-nums">
            {metaItems.map((item, idx) => (
              <React.Fragment key={`${row.rowKey}-m-${idx}`}>
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span
                  className={
                    idx === 0 && !providerRedundantInGroup
                      ? 'font-medium text-slate-700 dark:text-slate-200'
                      : undefined
                  }
                >
                  {item}
                </span>
              </React.Fragment>
            ))}
            {(localFile || (doc.attachmentKey && !readOnly)) && (
              <>
                {metaItems.length > 0 && <span aria-hidden="true">·</span>}
                {doc.encrypted || localFile?.encrypted ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    E2EE
                    {doc.fileSize ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                  </span>
                ) : unencryptedSensitiveDocIds.has(doc.id) ? (
                  <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium">
                    <Unlock className="w-3 h-3 shrink-0" />
                    Non cifrato
                    {doc.fileSize ? ` · ${formatFileSize(doc.fileSize)}` : ''}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                    <FileCheck2 className="w-3 h-3 shrink-0" />
                    {isPdf ? 'PDF' : 'File'}
                    {doc.fileSize ? ` ${formatFileSize(doc.fileSize)}` : ''}
                  </span>
                )}
              </>
            )}
            {!localFile && !doc.attachmentKey && doc.cloudUrl && (
              <>
                {metaItems.length > 0 && <span aria-hidden="true">·</span>}
                <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium">
                  <Link2 className="w-3 h-3 shrink-0" />
                  Link
                </span>
              </>
            )}
          </div>

          {expiryNotice && (
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                expiryNotice.tone === 'expired'
                  ? 'text-rose-600 dark:text-rose-400'
                  : expiryNotice.tone === 'soon'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>{expiryNotice.text}</span>
            </div>
          )}

          {displayNotes && (
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
              {displayNotes}
            </p>
          )}

          {(hasCarLink || hasRemLink) && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {hasCarLink && (
                <button
                  type="button"
                  data-no-longpress="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    onOpenCar?.();
                  }}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-sky-50 text-sky-700 dark:bg-sky-500/12 dark:text-sky-300 active:scale-95 whitespace-nowrap"
                >
                  <Car className="w-3.5 h-3.5 shrink-0" />
                  <span>Auto {carPlate}</span>
                </button>
              )}
              {hasRemLink && (
                <button
                  type="button"
                  data-no-longpress="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    onOpenReminders?.();
                  }}
                  className="min-h-[34px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium bg-amber-50 text-amber-800 dark:bg-amber-500/12 dark:text-amber-300 active:scale-95 whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 shrink-0" />
                  <span>In Promemoria</span>
                </button>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          data-no-longpress="true"
          aria-label={`Azioni per ${doc.title}`}
          onClick={(e) => {
            e.stopPropagation();
            triggerHaptic('light');
            onOpenDocActionSheet(row);
          }}
          className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800 shrink-0"
        >
          <MoreHorizontal className="w-5 h-5" />
        </button>
      </article>
    );
  }

  function renderMobileBillRow(b: UnifiedBillShareItem): React.ReactNode {
    const localFile = b.fileKey ? vaultMeta[b.fileKey] : undefined;
    const canOpen = !readOnly && Boolean(localFile);
    const selectKey = `bill:${b.id}`;
    const isBillSelected = selectedItemKeys.has(selectKey);
    const itemKey = `mbill_${b.id}`;

    return (
      <article
        key={b.id}
        role="button"
        tabIndex={0}
        {...makeLongPressHandlers(itemKey, () => onOpenBillActionSheet(b))}
        onClick={() => {
          if (consumeLongPressSuppressClick()) return;
          if (selectionMode) {
            triggerHaptic('selection');
            onToggleSelectedItemKey(selectKey);
            return;
          }
          triggerHaptic('light');
          if (canOpen) {
            onPreviewBill(b);
          } else {
            onOpenBillActionSheet(b);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            if (selectionMode) {
              onToggleSelectedItemKey(selectKey);
            } else if (canOpen) {
              onPreviewBill(b);
            } else {
              onOpenBillActionSheet(b);
            }
          }
        }}
        className={`relative overflow-hidden px-4 py-3.5 flex items-center gap-3 transition-colors select-none [-webkit-touch-callout:none] cursor-pointer active:bg-slate-50 dark:active:bg-slate-800/45 ${
          selectionMode && isBillSelected ? 'bg-brand-50/55 dark:bg-brand-500/10' : ''
        } ${getHapticCardClass(itemKey)}`}
      >
        {renderHoldProgressBar(itemKey)}

        {selectionMode && (
          <span
            aria-hidden="true"
            className={`shrink-0 ${
              isBillSelected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-300 dark:text-slate-600'
            }`}
          >
            {isBillSelected ? <CheckSquare className="w-5 h-5" /> : <Square className="w-5 h-5" />}
          </span>
        )}

        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${getBillIconBg(
            b.kind
          )}`}
        >
          {renderBillIcon(b.kind, 'w-4.5 h-4.5')}
        </div>

        <div className="min-w-0 flex-1 space-y-0.5">
          <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 leading-snug truncate">
            {b.displayTitle}
          </h3>
          <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
            {b.subtitleParts.join(' · ')}
          </div>
          {localFile ? (
            <div className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
              <span>{readOnly ? 'PDF privato' : 'PDF allegato'}</span>
            </div>
          ) : !readOnly && b.fileKey ? (
            <button
              type="button"
              data-no-longpress="true"
              onClick={(e) => {
                e.stopPropagation();
                onAttachBillPdf(b.fileKey);
              }}
              className="min-h-[34px] -mx-2 px-2 py-1 inline-flex items-center gap-1 text-xs font-semibold text-brand-700 dark:text-brand-300 rounded-lg active:bg-brand-50 dark:active:bg-brand-500/10"
            >
              <FileUp className="w-3.5 h-3.5 shrink-0" />
              <span>Allega PDF</span>
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <span className="font-mono text-[13.5px] font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {b.kind === 'gse' ? '+' : ''}
            {b.amount.toFixed(2).replace('.', ',')} €
          </span>
          <button
            type="button"
            data-no-longpress="true"
            aria-label={`Azioni per ${b.displayTitle}`}
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('light');
              onOpenBillActionSheet(b);
            }}
            className="min-w-[44px] min-h-[44px] -mr-2 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 active:bg-slate-100 dark:active:bg-slate-800"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
      </article>
    );
  }

  // ==================== PORTALED BOTTOM THUMB DOCK ====================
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
        {/* Open Drawer Body Above Input */}
        {drawerOpen && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Swipe-Down Handle */}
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
              {/* 1-Tap Quick Actions */}
              {!readOnly && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={autoImporting}
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onTriggerSmartImportFiles();
                    }}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-semibold text-xs flex items-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-60"
                  >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span className="truncate">Carica PDF / Foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onOpenNewForm();
                    }}
                    className="min-h-[48px] px-3.5 py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold text-xs flex items-center gap-2 active:scale-[0.98] transition-transform"
                  >
                    <Plus className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                    <span className="truncate">Nuovo documento</span>
                  </button>
                  <button
                    type="button"
                    disabled={autoImporting}
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      setActivePicker('link');
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                  >
                    <Link2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="truncate">Importa da link</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onSelectSegment('periodici');
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center justify-between gap-2 active:scale-[0.98]"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <CalendarClock className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                      <span className="truncate">Periodici</span>
                    </span>
                    {recurringDueCount > 0 && (
                      <span className="text-xs font-mono font-semibold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                        {recurringDueCount}
                      </span>
                    )}
                  </button>
                </div>
              )}

              {/* Live Matches while typing OR Quick Filters when idle */}
              {searchQuery.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Risultati ({drawerLiveResults.docs.length + drawerLiveResults.bills.length})
                    </span>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[36px] px-2 text-xs font-semibold text-brand-600 dark:text-brand-400"
                    >
                      Vedi tutti
                    </button>
                  </div>
                  {drawerLiveResults.docs.length === 0 && drawerLiveResults.bills.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      Nessun risultato per &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {drawerLiveResults.docs.map((row) => {
                        const localFile = row.fileKey ? vaultMeta[row.fileKey] : undefined;
                        const canOpen = Boolean(
                          (!readOnly && (localFile || row.doc.fileName || row.doc.attachmentKey)) ||
                            row.doc.cloudUrl
                        );
                        return (
                          <button
                            key={`dres-${row.rowKey}`}
                            type="button"
                            onClick={() => {
                              triggerHaptic('light');
                              closeDrawer();
                              if (canOpen) {
                                onPreviewDocument(row);
                              } else {
                                onOpenDocActionSheet(row);
                              }
                            }}
                            className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2.5 text-left active:scale-[0.99]"
                          >
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {row.doc.title}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                {row.doc.provider} · {row.origin.label}
                              </div>
                            </div>
                            <Eye className="w-4 h-4 text-slate-400 shrink-0" />
                          </button>
                        );
                      })}
                      {drawerLiveResults.bills.map((bill) => (
                        <button
                          key={`bres-${bill.id}`}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            if (!readOnly && bill.fileKey && vaultMeta[bill.fileKey]) {
                              onPreviewBill(bill);
                            } else {
                              onOpenBillActionSheet(bill);
                            }
                          }}
                          className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2.5 text-left active:scale-[0.99]"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {bill.displayTitle}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                              {bill.subtitleParts.join(' · ')}
                            </div>
                          </div>
                          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0">
                            {bill.amount.toFixed(2).replace('.', ',')} €
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                    Accesso rapido
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        closeDrawer();
                        onSelectSegment('ricerche');
                      }}
                      className="min-h-[46px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                        <span>Prodotti</span>
                      </span>
                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                        {originCounts.ricerche}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        closeDrawer();
                        onToggleExpiryOnly();
                      }}
                      className="min-h-[46px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <span>Scadenze</span>
                      </span>
                      <span className="text-xs font-mono text-amber-600 dark:text-amber-400 tabular-nums">
                        {expiryStats.totalAttentionCount}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Single-Row Compact Bottom Bar (idle) OR Full-Width Search Input (drawer open) */}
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
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Cerca documenti, bollette..."
                className="flex-1 min-w-0 min-h-[38px] bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-normal focus:outline-none"
              />

              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeSearchQuery('');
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
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  onChangeSearchQuery(e.target.value);
                }}
                placeholder="Cerca..."
                className="flex-1 min-w-0 min-h-[38px] bg-transparent text-[15px] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 font-normal focus:outline-none"
              />

              {searchQuery && (
                <button
                  type="button"
                  data-bar-action="true"
                  aria-label="Svuota ricerca"
                  onClick={(e) => {
                    e.stopPropagation();
                    onChangeSearchQuery('');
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
                setActivePicker('category');
              }}
              aria-label="Scegli sezione o filtro"
              className={`shrink-0 max-w-[144px] min-h-[44px] px-3 rounded-2xl border inline-flex items-center gap-1.5 text-[13px] font-semibold active:scale-[0.97] transition-transform ${
                hasAnyActiveFilter
                  ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/45 text-sky-900 dark:text-sky-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              {hasAnyActiveFilter ? (
                <Tag className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Layers className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">{bottomSectionButtonLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 rotate-180" />
            </button>

            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActivePicker('add');
                }}
                aria-label="Importa o aggiungi documento"
                title="Importa o aggiungi documento"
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

  // ==================== PICKER & IMPORT SWIPEABLE SHEETS (z-[80]) ====================
  const pickerPortalNode = activePicker ? (
    <SwipeableSheet
      onDismiss={() => setActivePicker(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[min(82vh,100%)] flex flex-col animate-sheet-slide-up"
      ariaLabel={
        activePicker === 'category'
          ? 'Filtra documenti'
          : activePicker === 'sort'
            ? 'Ordina e raggruppa'
            : activePicker === 'link'
              ? 'Importa da link'
              : 'Aggiungi o importa documento'
      }
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {activePicker === 'category'
            ? 'Filtra archivio'
            : activePicker === 'sort'
              ? 'Ordina & vista'
              : activePicker === 'link'
                ? 'Importa documento da link'
                : 'Importa o crea documento'}
        </h3>
        <button
          type="button"
          onClick={() => setActivePicker(null)}
          className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          Chiudi
        </button>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-2">
        {activePicker === 'category' ? (
          <>
            <div className="pt-0.5 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Sezioni principali
            </div>
            {(
              [
                {
                  id: 'all' as const,
                  label: 'Tutto l’archivio',
                  count: totalItemsCount,
                  active:
                    activeTab === 'all' &&
                    originFilter === 'all' &&
                    productFilter === 'all' &&
                    !expiryOnlyFilter,
                  onPick: () => onSelectSegment('all'),
                },
                {
                  id: 'periodici' as const,
                  label: 'Documenti Periodici & Portali',
                  count: recurringTemplates.length,
                  active: originFilter === 'periodici',
                  onPick: () => onSelectSegment('periodici'),
                },
                {
                  id: 'documenti' as const,
                  label: 'Casa & Generali',
                  count: originCounts.documenti,
                  active: originFilter === 'documenti',
                  onPick: () => onSelectSegment('documenti'),
                },
                {
                  id: 'macchina' as const,
                  label: `Auto · ${carPlate}`,
                  count: originCounts.macchina,
                  active: originFilter === 'macchina',
                  onPick: () => onSelectSegment('macchina'),
                },
                {
                  id: 'ricerche' as const,
                  label: 'Prodotti & Elettrodomestici',
                  count: originCounts.ricerche,
                  active:
                    (activeTab === 'ricerche' || originFilter === 'ricerche') &&
                    productFilter === 'all',
                  onPick: () => onSelectSegment('ricerche'),
                },
                {
                  id: 'bollette' as const,
                  label: 'Bollette & Bonifici GSE',
                  count: totalShareableBillsCount,
                  active:
                    (activeTab === 'bollette' || originFilter === 'bollette') &&
                    billKindFilter === 'all',
                  onPick: () => onSelectSegment('bollette'),
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  opt.onPick();
                  setActivePicker(null);
                }}
                className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                  opt.active
                    ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className="inline-flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                    {opt.count}
                  </span>
                  {opt.active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                </span>
              </button>
            ))}

            {expiryStats.totalAttentionCount > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onToggleExpiryOnly();
                  setActivePicker(null);
                }}
                className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                  expiryOnlyFilter
                    ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-500/40'
                    : 'bg-slate-50 dark:bg-slate-950/60 text-amber-700 dark:text-amber-300 border border-transparent'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>Solo in scadenza / scaduti</span>
                </span>
                <span className="inline-flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono tabular-nums">
                    {expiryStats.totalAttentionCount}
                  </span>
                  {expiryOnlyFilter && <Check className="w-4 h-4" />}
                </span>
              </button>
            )}

            {yearFilterOptions.length > 0 && (
              <>
                <div className="pt-2 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Anno
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onChangeYearFilter('all');
                      setActivePicker(null);
                    }}
                    className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold ${
                      yearFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    Tutti
                  </button>
                  {yearFilterOptions.map((opt) => (
                    <button
                      key={opt.year}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onChangeYearFilter(opt.year);
                        setActivePicker(null);
                      }}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold tabular-nums ${
                        yearFilter === opt.year
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {opt.year} ({opt.count})
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="pt-2 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
              Categorie documenti
            </div>
            {DOCUMENT_CATEGORIES.filter(
              (cat) => (categoryCounts.get(cat) || 0) > 0 || activeTab === cat
            ).map((cat) => {
              const active = activeTab === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    onSelectCategoryTab(cat);
                    setActivePicker(null);
                  }}
                  className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left transition-colors ${
                    active
                      ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                      : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      {categoryCounts.get(cat) || 0}
                    </span>
                    {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                  </span>
                </button>
              );
            })}

            {linkedProductFilterOptions.items.length > 0 && (
              <>
                <div className="pt-2 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Prodotti collegati
                </div>
                {linkedProductFilterOptions.items.slice(0, 15).map((item) => {
                  const active = productFilter === item.groupKey;
                  return (
                    <button
                      key={item.groupKey}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onSelectProductFilter(item.groupKey);
                        setActivePicker(null);
                      }}
                      className={`w-full min-h-[44px] px-3 rounded-2xl flex items-center justify-between gap-2.5 text-sm font-semibold text-left transition-colors ${
                        active
                          ? 'bg-violet-50 dark:bg-violet-500/15 text-violet-900 dark:text-violet-200 border border-violet-200 dark:border-violet-500/40'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt=""
                            className="w-7 h-7 rounded-lg object-cover bg-white shrink-0"
                          />
                        ) : (
                          <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </span>
                      <span className="inline-flex items-center gap-2 shrink-0">
                        <span className="text-xs font-mono tabular-nums text-slate-400">
                          {item.count}
                        </span>
                        {active && <Check className="w-4 h-4 text-violet-600 dark:text-violet-400" />}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </>
        ) : activePicker === 'sort' ? (
          <div className="space-y-2">
            {(originFilter === 'bollette' || activeTab === 'bollette') ? (
              <>
                <div className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Ordina bollette
                </div>
                {BILL_SORT_OPTIONS.map((opt) => {
                  const active = billSortBy === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onChangeBillSortBy(opt.key);
                        setActivePicker(null);
                      }}
                      className={`w-full min-h-[46px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-semibold text-left ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200 dark:border-sky-500/40'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                    </button>
                  );
                })}
                {billKindFilter === 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleGroupBillsByType();
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <span>Raggruppa per tipologia (Luce, Acqua, TARI, GSE)</span>
                    </span>
                    <span className="font-bold text-brand-600 dark:text-brand-400">
                      {groupBillsByType ? 'Sì' : 'No'}
                    </span>
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="px-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Ordina documenti
                </div>
                {DOC_SORT_OPTIONS.map((opt) => {
                  const active = sortBy === opt.key;
                  const dirLabel =
                    (active ? sortDirection : opt.defaultDir) === 'asc'
                      ? opt.ascLabel
                      : opt.descLabel;
                  return (
                    <div
                      key={opt.key}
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
                          onChangeSortBy(opt.key);
                          setActivePicker(null);
                        }}
                        className="flex-1 min-w-0 min-h-[44px] flex items-center gap-2 text-sm font-semibold text-left"
                      >
                        <span className="truncate">{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />}
                      </button>

                      {active && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            onToggleSortDirection();
                          }}
                          className="min-h-[34px] px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 bg-white/90 dark:bg-slate-900/90 text-sky-700 dark:text-sky-300 border border-sky-200/80 dark:border-sky-500/35"
                        >
                          {sortDirection === 'asc' ? (
                            <ArrowUp className="w-3 h-3 shrink-0" />
                          ) : (
                            <ArrowDown className="w-3 h-3 shrink-0" />
                          )}
                          <span>{dirLabel}</span>
                        </button>
                      )}
                    </div>
                  );
                })}

                {linkedProductFilterOptions.items.length > 0 && productFilter === 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleGroupByProduct();
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <span>Raggruppa allegati per prodotto</span>
                    </span>
                    <span className="font-bold text-brand-600 dark:text-brand-400">
                      {groupByProduct ? 'Sì' : 'No'}
                    </span>
                  </button>
                )}
              </>
            )}
          </div>
        ) : activePicker === 'link' ? (
          <form
            onSubmit={(e) => {
              void onSubmitLinkImport(e);
              setActivePicker(null);
            }}
            className="space-y-3"
          >
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Incolla il link diretto a un PDF, manuale o pagina: scarica e abbina automaticamente il documento.
            </p>
            <input
              type="url"
              required
              disabled={autoImporting}
              value={importLinkUrl}
              onChange={(e) => onChangeImportLinkUrl(e.target.value)}
              placeholder="https://... (PDF, manuale o pagina)"
              className="w-full min-h-[46px] px-3.5 py-2 text-base bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
            />
            {researches.length > 0 && (
              <div className="space-y-2">
                <select
                  aria-label="Collegamento prodotto"
                  disabled={autoImporting}
                  value={
                    importLinkProductChoice === 'auto' || importLinkProductChoice === 'none'
                      ? importLinkPickerOpen
                        ? '__pick__'
                        : importLinkProductChoice
                      : '__pick__'
                  }
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__pick__') {
                      onToggleImportLinkPicker(true);
                    } else {
                      onToggleImportLinkPicker(false);
                      onChangeImportLinkProductChoice(val);
                    }
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                >
                  <option value="auto">Riconoscimento automatico prodotto</option>
                  <option value="none">Nessun collegamento prodotto</option>
                  <option value="__pick__">
                    {importLinkProductChoice !== 'auto' && importLinkProductChoice !== 'none'
                      ? `Prodotto: ${(researchesMap.get(importLinkProductChoice)?.title || 'Selezionato').slice(0, 26)}`
                      : 'Scegli prodotto specifico...'}
                  </option>
                </select>

                {importLinkPickerOpen && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
                    <input
                      type="text"
                      value={importLinkProductQuery}
                      onChange={(e) => onChangeImportLinkProductQuery(e.target.value)}
                      placeholder="Cerca prodotto..."
                      className="w-full h-10 px-3 text-base bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg"
                    />
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-200/70 dark:divide-slate-800 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
                      {researches
                        .filter((r) => {
                          const q = importLinkProductQuery.trim().toLowerCase();
                          if (!q) return true;
                          return [r.title, r.brand, r.model]
                            .filter(Boolean)
                            .some((f) => String(f).toLowerCase().includes(q));
                        })
                        .slice(0, 6)
                        .map((res) => (
                          <button
                            key={res.id}
                            type="button"
                            onClick={() => {
                              onChangeImportLinkProductChoice(res.id);
                              onToggleImportLinkPicker(false);
                            }}
                            className="w-full min-h-[40px] px-3 py-1.5 text-left text-xs font-medium text-slate-800 dark:text-slate-100 truncate"
                          >
                            {res.title}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <button
              type="submit"
              disabled={autoImporting || !importLinkUrl.trim()}
              className="w-full min-h-[48px] px-4 rounded-2xl bg-brand-600 dark:bg-brand-400 text-white dark:text-slate-950 font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {autoImporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>{autoImporting ? 'Analisi in corso...' : 'Importa da link'}</span>
            </button>
          </form>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              disabled={autoImporting}
              onClick={() => {
                triggerHaptic('light');
                setActivePicker(null);
                onTriggerSmartImportFiles();
              }}
              className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-brand-600 dark:bg-brand-400 text-white dark:text-slate-950 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Sparkles className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Importa File o Foto (Auto AI)</div>
                  <div className="text-[11px] opacity-85 truncate">
                    Riconosce bollette, polizze auto, scadenze e manuali
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActivePicker(null);
                onOpenNewForm();
              }}
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Upload className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Nuovo documento manuale</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Scegli categoria, scadenza, note e allegato
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              disabled={autoImporting}
              onClick={() => {
                triggerHaptic('light');
                setActivePicker('link');
              }}
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-900 dark:text-slate-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Link2 className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Importa da link web / PDF</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Scarica un manuale o documento da URL
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  return (
    <div className="md:hidden pb-24 space-y-3.5 select-none [-webkit-touch-callout:none]">
      {/* ==================== CLEAN MOBILE HEADER ==================== */}
      <header className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Documenti
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onOpenVaultModal();
                }}
                aria-label={
                  !vaultCryptoState.configured
                    ? 'Cifratura automatica AES-256-GCM attiva sul database'
                    : vaultCryptoState.unlocked
                      ? 'File cifrati AES-256-GCM sul database · Tocca per dettagli'
                      : vaultCryptoState.accountAutoUnlock
                        ? 'Conferma chiave precedente una sola volta per collegarla a Google'
                        : vaultCryptoState.biometricsEnrolled
                          ? 'Vault bloccato: sblocca con Face ID / Touch ID'
                          : 'Vault bloccato: inserisci chiave'
                }
                className={`relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl border active:scale-95 transition-transform ${
                  !vaultCryptoState.configured || vaultCryptoState.unlocked
                    ? 'bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300'
                    : 'bg-sky-50/90 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300'
                }`}
              >
                {!vaultCryptoState.configured || vaultCryptoState.unlocked ? (
                  <ShieldCheck className="w-4.5 h-4.5" />
                ) : (
                  <Lock className="w-4.5 h-4.5" />
                )}
                {unencryptedSensitiveCount > 0 && (
                  <span
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-amber-500 ring-2 ring-white dark:ring-slate-900"
                    aria-hidden="true"
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenStorageSheet();
              }}
              aria-label="Stato archivio e cache offline"
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
            >
              <HardDrive
                className={`w-4.5 h-4.5 ${
                  vaultStorageStatus?.configured && vaultStats.legacyFirestoreCount > 0
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : vaultStats.missingOffline > 0
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-600 dark:text-slate-300'
                }`}
              />
            </button>

            {visibleSelectableEntries.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  if (selectionMode) {
                    onClearSelection(true);
                  } else {
                    onToggleSelectionMode(true);
                  }
                }}
                aria-pressed={selectionMode}
                aria-label="Seleziona documenti per ZIP"
                className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl border active:scale-95 transition-transform ${
                  selectionMode
                    ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-950 dark:border-white'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200/90 dark:border-slate-800'
                }`}
              >
                <CheckSquare className="w-4.5 h-4.5" />
              </button>
            )}
          </div>
        </div>

        {/* Crisp Unboxed 1-Line Summary */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            {totalItemsCount} {totalItemsCount === 1 ? 'elemento' : 'elementi'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {vaultStats.cachedCount}/{vaultStats.totalFiles} offline
          </span>
          {!readOnly && unencryptedSensitiveCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                disabled={batchEncrypting}
                onClick={() => {
                  triggerHaptic('light');
                  onEncryptSensitiveDocuments();
                }}
                className="py-0.5 font-semibold text-amber-700 dark:text-amber-300 whitespace-nowrap disabled:opacity-55"
              >
                {batchEncrypting
                  ? 'Cifratura...'
                  : `Cifra ${unencryptedSensitiveCount} sensibili`}
              </button>
            </>
          )}
          {expiryStats.totalAttentionCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onToggleExpiryOnly();
                }}
                className={`py-0.5 font-semibold whitespace-nowrap ${
                  expiryOnlyFilter
                    ? 'text-rose-600 dark:text-rose-400 underline'
                    : 'text-amber-700 dark:text-amber-300'
                }`}
              >
                {expiryStats.totalAttentionCount} in scadenza
              </button>
            </>
          )}
          {recurringDueCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  onSelectSegment('periodici');
                }}
                className="py-0.5 font-semibold text-brand-700 dark:text-brand-300 whitespace-nowrap"
              >
                {recurringDueCount} periodici
              </button>
            </>
          )}
        </div>
      </header>

      {/* ==================== COMPACT STATUS & SORT ROW ==================== */}
      <div className="flex items-center justify-between gap-2">
        {hasAnyActiveFilter ? (
          <div className="min-w-0 inline-flex items-stretch rounded-2xl border bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/45 text-sky-900 dark:text-sky-100 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActivePicker('category');
              }}
              aria-label="Cambia sezione o filtro"
              className="min-w-0 min-h-[40px] px-3 text-[13px] font-semibold inline-flex items-center gap-1.5 active:bg-black/5 dark:active:bg-white/5"
            >
              <Tag className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{activeCategoryChipLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onResetAllFilters();
              }}
              aria-label="Azzera tutti i filtri"
              className="min-w-[40px] min-h-[40px] inline-flex items-center justify-center border-l border-sky-200/80 dark:border-sky-500/30 active:bg-black/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums">
            Tutto l’archivio · {visibleCount}
          </span>
        )}

        {originFilter === 'bollette' || activeTab === 'bollette' ? (
          (() => {
            const billParts = billSortOptionToParts(billSortBy);
            return (
              <SplitSortControl
                value={billParts.key}
                direction={billParts.dir}
                options={
                  [
                    { key: 'date', label: 'Data', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                    { key: 'amount', label: 'Importo', shortLabel: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                    { key: 'name', label: 'Titolo', shortLabel: 'Titolo', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                  ] satisfies SplitSortOption<DocBillSortField>[]
                }
                onOpenOptions={() => setActivePicker('sort')}
                onChangeKey={(key, defaultDir) =>
                  onChangeBillSortBy(partsToBillSortOption(key, defaultDir))
                }
                onToggleDirection={() =>
                  onChangeBillSortBy(
                    partsToBillSortOption(
                      billParts.key,
                      billParts.dir === 'asc' ? 'desc' : 'asc'
                    )
                  )
                }
                ariaLabel="Ordina bollette"
                size="sm"
              />
            );
          })()
        ) : (
          <SplitSortControl
            value={sortBy}
            direction={sortDirection}
            options={DOC_SORT_OPTIONS}
            onOpenOptions={() => setActivePicker('sort')}
            onChangeKey={(key) => onChangeSortBy(key)}
            onToggleDirection={onToggleSortDirection}
            ariaLabel="Ordina documenti"
            size="sm"
          />
        )}
      </div>

      {/* Bill kind filter pills when looking at Bollette */}
      {(originFilter === 'bollette' || activeTab === 'bollette') && (
        <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1">
          {(
            [
              { id: 'all', label: 'Tutte', count: billKindCounts.all },
              { id: 'luce', label: 'Luce', count: billKindCounts.luce },
              { id: 'acqua', label: 'Acqua', count: billKindCounts.acqua },
              { id: 'tari', label: 'TARI', count: billKindCounts.tari },
              { id: 'gse', label: 'GSE', count: billKindCounts.gse },
            ] as const
          )
            .filter((opt) => opt.id === 'all' || opt.count > 0 || billKindFilter === opt.id)
            .map((opt) => {
              const active = billKindFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onChangeBillKindFilter(opt.id);
                  }}
                  className={`min-h-[40px] px-3.5 rounded-2xl text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  {opt.label} ({opt.count})
                </button>
              );
            })}
          {billKindFilter === 'acqua' && waterBillsCount > 0 && (
            <button
              type="button"
              disabled={repairingWaterPeriods}
              onClick={() => void onRepairWaterPeriods()}
              className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 rounded-2xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200 text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {repairingWaterPeriods ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>Analizza periodi</span>
            </button>
          )}
        </div>
      )}

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        isGmailConnected={isGmailConnected}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        pageName="Documenti"
        unlockedFeatures={[
          'Importazione automatica da file o link: riconosce bollette, auto e prodotti',
          'Anteprima rapida PDF e condivisione in un tocco',
        ]}
        gmailFeatures={['Archiviazione automatica dei PDF bollette da Gmail']}
      />

      {/* ==================== PROGRESS & STATUS NOTICES ==================== */}
      {importProgressLabel && (
        <div className="bg-brand-50 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/30 rounded-2xl px-4 py-3 text-xs font-medium text-brand-800 dark:text-brand-200 flex items-center gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span className="truncate">{importProgressLabel}</span>
        </div>
      )}

      {smartImportResults.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-500/35 rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Esito importazione ({smartImportResults.length})</span>
            </div>
            <button
              type="button"
              aria-label="Chiudi esito"
              onClick={onDismissSmartImportResults}
              className="min-w-[40px] min-h-[40px] -mr-2 -my-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
            {smartImportResults.map((item, idx) => (
              <div key={`${item.fileName}_${idx}`} className="py-2 text-xs">
                <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                  {item.fileName}
                </div>
                <div
                  className={`truncate text-xs ${
                    item.status === 'ok'
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : item.status === 'duplicate'
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {item.destination} · {item.detail}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {statusNotice && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs text-slate-800 dark:text-slate-100 flex items-center justify-between gap-2">
          <span className="leading-relaxed">{statusNotice}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissStatusNotice}
            className="min-w-[40px] min-h-[40px] -mr-2 -my-1 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== MULTI-SELECT ZIP BAR ==================== */}
      {(selectionMode || (yearFilter !== 'all' && visibleSelectableEntries.length > 0)) && (
        <div className="bg-white dark:bg-slate-900 border border-brand-200 dark:border-brand-500/35 rounded-2xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            <span className="inline-flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
              {selectionMode
                ? `${selectedVisibleEntries.length} di ${visibleSelectableEntries.length} selezionati`
                : `Anno ${yearFilter} · ${visibleSelectableEntries.length} trovati`}
            </span>
            {selectionMode && (
              <button
                type="button"
                onClick={() => onClearSelection(true)}
                className="min-h-[36px] px-2 text-xs font-semibold text-slate-500 dark:text-slate-400"
              >
                Chiudi
              </button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {visibleSelectableEntries.length > 0 && (
              <button
                type="button"
                onClick={onSelectAllVisible}
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 rounded-xl whitespace-nowrap"
              >
                <CheckSquare className="w-3.5 h-3.5" />
                <span>Tutti ({visibleSelectableEntries.length})</span>
              </button>
            )}
            {selectedVisibleEntries.length > 0 && (
              <button
                type="button"
                disabled={batchDownloading}
                onClick={() => void onDownloadSelectedZip()}
                className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-white dark:text-slate-950 bg-slate-900 dark:bg-white rounded-xl disabled:opacity-50 whitespace-nowrap"
              >
                {batchDownloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Scarica ZIP ({selectedVisibleEntries.length})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* ==================== MAIN CONTENT LIST ==================== */}
      {!hasAnyContent ? (
        <div className="bg-white dark:bg-slate-900/75 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-6 text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto">
            <FolderOpen className="w-5 h-5 text-slate-400" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {hasAnyActiveFilter
                ? 'Nessun documento trovato'
                : 'Nessun documento archiviato'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {hasAnyActiveFilter
                ? 'Prova a cambiare ricerca o azzera i filtri.'
                : 'Usa il pulsante + per caricare un PDF, una bolletta o una foto.'}
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {hasAnyActiveFilter && (
              <button
                type="button"
                onClick={onResetAllFilters}
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                Azzera filtri
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={onTriggerSmartImportFiles}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Importa File / Foto</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={sectionListRef}
          className={draggingSection ? 'space-y-2.5 touch-none' : 'space-y-4'}
        >
          {draggingSection && (
            <div className="flex items-center justify-center">
              <span className="px-3 py-1 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-950 text-xs font-semibold shadow-sm">
                Trascina su o giù per riordinare le sezioni
              </span>
            </div>
          )}

          {sectionOrder.map((sectionKey) => {
            const isBeingDragged = draggingSection === sectionKey;
            const dragCardClass = isBeingDragged
              ? 'ring-2 ring-sky-500/80 dark:ring-sky-400/75 border-sky-300 dark:border-sky-500/60 shadow-lg scale-[1.01] bg-sky-50/40 dark:bg-sky-950/35 transition-transform'
              : draggingSection
                ? 'opacity-80 transition-transform'
                : '';

            switch (sectionKey) {
              case 'periodici':
                if (!showRecurringSection) return null;
                return (
                  <section
                    key="periodici"
                    ref={(el) => {
                      sectionElemRefs.current.periodici = el;
                    }}
                    className={`bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden ${dragCardClass}`}
                  >
                    <button
                      type="button"
                      {...makeSectionHoldHandlers('periodici')}
                      onClick={() => {
                        if (
                          draggingSectionRef.current ||
                          Date.now() - sectionHoldSuppressClickAtRef.current < 600
                        ) {
                          return;
                        }
                        triggerHaptic('light');
                        setPeriodiciExpanded((p) => !p);
                      }}
                      aria-expanded={!draggingSection && periodiciExpanded}
                      className="w-full px-4 py-3.5 flex items-center justify-between gap-2.5 text-left select-none [-webkit-touch-callout:none]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {draggingSection && (
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                          <CalendarClock className="w-4.5 h-4.5 text-brand-600 dark:text-brand-400" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[14.5px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            Periodici &amp; Portali{' '}
                            <span className="font-mono text-xs font-normal text-slate-400 tabular-nums">
                              {recurringTemplates.length}
                            </span>
                          </div>
                          {!draggingSection && (
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              ISEE, giacenza media, cedolini, 730
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {!draggingSection && recurringDueCount > 0 && (
                          <span className="text-xs font-semibold text-amber-700 dark:text-amber-300 tabular-nums whitespace-nowrap">
                            {recurringDueCount} da fare
                          </span>
                        )}
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 transition-transform ${
                            !draggingSection && periodiciExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </div>
                    </button>

                    {!draggingSection && periodiciExpanded && (
                      <div className="border-t border-slate-100 dark:border-slate-800">
                        <RecurringDocumentsSection
                          documents={documents}
                          config={effectiveRecurringConfig}
                          vaultMeta={vaultMeta}
                          readOnly={readOnly}
                          onSaveConfig={onSaveRecurringConfig}
                          onUploadForTemplate={onUploadForRecurringTemplate}
                          onPreviewDocument={onPreviewRawDocument}
                          onDownloadDocument={onDownloadRawDocument}
                          onEditDocument={onEditDocument}
                          unencryptedSensitiveDocIds={unencryptedSensitiveDocIds}
                          embeddedInSection
                        />
                      </div>
                    )}
                  </section>
                );

              case 'auto':
                if (!showDocsSection || carRows.length === 0) return null;
                return (
                  <section
                    key="auto"
                    ref={(el) => {
                      sectionElemRefs.current.auto = el;
                    }}
                    className={`bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('auto')}
                      className="flex items-center gap-1 pr-2 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('auto')}
                        aria-expanded={!draggingSection && expandedSections.auto}
                        className="flex-1 min-w-0 min-h-[52px] pl-4 pr-2 py-3 flex items-center gap-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800/40"
                      >
                        {draggingSection && (
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <Car className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <h2 className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                          Auto · {carPlate}
                        </h2>
                        <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {carRows.length}
                        </span>
                      </button>
                      {!draggingSection && onOpenCar && (
                        <button
                          type="button"
                          data-no-section-drag="true"
                          onClick={() => {
                            triggerHaptic('light');
                            onOpenCar();
                          }}
                          className="min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-semibold text-sky-700 dark:text-sky-300 active:bg-sky-50 dark:active:bg-sky-500/10 whitespace-nowrap shrink-0"
                        >
                          <span>Apri Auto</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSection('auto')}
                        aria-expanded={!draggingSection && expandedSections.auto}
                        aria-label={expandedSections.auto ? 'Comprimi Auto' : 'Espandi Auto'}
                        className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center text-slate-400 rounded-xl shrink-0"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            !draggingSection && expandedSections.auto ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                    {!draggingSection && expandedSections.auto && (
                      <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                        {carRows.map((row) => renderMobileDocRow(row, true))}
                      </div>
                    )}
                  </section>
                );

              case 'casa':
                if (!showDocsSection || houseRows.length === 0) return null;
                return (
                  <section
                    key="casa"
                    ref={(el) => {
                      sectionElemRefs.current.casa = el;
                    }}
                    className={`bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden ${dragCardClass}`}
                  >
                    <button
                      type="button"
                      {...makeSectionHoldHandlers('casa')}
                      onClick={() => toggleSection('casa')}
                      aria-expanded={!draggingSection && expandedSections.casa}
                      className="w-full min-h-[52px] px-4 py-3 flex items-center justify-between gap-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800/40 select-none [-webkit-touch-callout:none]"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {draggingSection && (
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <Building2 className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                        <h2 className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                          Casa &amp; Generali
                        </h2>
                        <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {houseRows.length}
                        </span>
                      </div>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          !draggingSection && expandedSections.casa ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {!draggingSection && expandedSections.casa && (
                      <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                        {houseRows.map((row) => renderMobileDocRow(row, false))}
                      </div>
                    )}
                  </section>
                );

              case 'prodotti':
                if (!showDocsSection || productRows.length === 0) return null;
                return (
                  <section
                    key="prodotti"
                    ref={(el) => {
                      sectionElemRefs.current.prodotti = el;
                    }}
                    className={`bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('prodotti')}
                      className="flex items-center gap-1 pr-2 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('prodotti')}
                        aria-expanded={!draggingSection && expandedSections.prodotti}
                        className="flex-1 min-w-0 min-h-[52px] pl-4 pr-2 py-3 flex items-center gap-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800/40"
                      >
                        {draggingSection && (
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400 shrink-0" />
                        <h2 className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                          Prodotti
                        </h2>
                        <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {productRows.length}
                        </span>
                      </button>
                      {!draggingSection && onOpenResearches && (
                        <button
                          type="button"
                          data-no-section-drag="true"
                          onClick={() => {
                            triggerHaptic('light');
                            onOpenResearches();
                          }}
                          className="min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-semibold text-violet-700 dark:text-violet-300 active:bg-violet-50 dark:active:bg-violet-500/10 whitespace-nowrap shrink-0"
                        >
                          <span>Apri Prodotti</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSection('prodotti')}
                        aria-expanded={!draggingSection && expandedSections.prodotti}
                        aria-label={
                          expandedSections.prodotti ? 'Comprimi Prodotti' : 'Espandi Prodotti'
                        }
                        className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center text-slate-400 rounded-xl shrink-0"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            !draggingSection && expandedSections.prodotti ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {!draggingSection &&
                      expandedSections.prodotti &&
                      (groupByProduct && productFilter === 'all' ? (
                        <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800">
                          {productGroups.map((group) => (
                            <div key={group.groupKey}>
                              <div className="px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {group.imageUrl ? (
                                    <img
                                      src={group.imageUrl}
                                      alt=""
                                      className="w-8 h-8 rounded-lg object-cover border border-slate-200/80 dark:border-slate-700/70 bg-white shrink-0"
                                    />
                                  ) : (
                                    <div className="w-8 h-8 rounded-lg bg-violet-500/10 dark:bg-violet-400/10 flex items-center justify-center shrink-0">
                                      <ShoppingBag className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-slate-100 leading-snug line-clamp-1">
                                      {group.title}
                                    </h3>
                                    {group.subtitle && (
                                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                        {group.subtitle}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                                  {group.rows.length} file
                                </span>
                              </div>

                              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                {group.rows.map((row) => renderMobileDocRow(row, true))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                          {productRows.map((row) => renderMobileDocRow(row, false))}
                        </div>
                      ))}
                  </section>
                );

              case 'bollette':
                if (!showBillsSection || allBillsForSharing.length === 0) return null;
                return (
                  <section
                    key="bollette"
                    ref={(el) => {
                      sectionElemRefs.current.bollette = el;
                    }}
                    className={`bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('bollette')}
                      className="flex items-center gap-1 pr-2 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('bollette')}
                        aria-expanded={!draggingSection && expandedSections.bollette}
                        className="flex-1 min-w-0 min-h-[52px] pl-4 pr-2 py-3 flex items-center gap-2.5 text-left active:bg-slate-50 dark:active:bg-slate-800/40"
                      >
                        {draggingSection && (
                          <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                        )}
                        <Receipt className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                        <h2 className="text-[14px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
                          Bollette &amp; GSE
                        </h2>
                        <span className="text-xs font-mono text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                          {allBillsForSharing.length}
                        </span>
                      </button>
                      {!draggingSection && onOpenBills && (
                        <button
                          type="button"
                          data-no-section-drag="true"
                          onClick={() => {
                            triggerHaptic('light');
                            onOpenBills();
                          }}
                          className="min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-300 active:bg-amber-50 dark:active:bg-amber-500/10 whitespace-nowrap shrink-0"
                        >
                          <span>Apri Bollette</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => toggleSection('bollette')}
                        aria-expanded={!draggingSection && expandedSections.bollette}
                        aria-label={
                          expandedSections.bollette
                            ? 'Comprimi Bollette & GSE'
                            : 'Espandi Bollette & GSE'
                        }
                        className="min-w-[40px] min-h-[44px] inline-flex items-center justify-center text-slate-400 rounded-xl shrink-0"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            !draggingSection && expandedSections.bollette ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>

                    {!draggingSection &&
                      expandedSections.bollette &&
                      (groupBillsByType && billKindFilter === 'all' ? (
                        <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-200/80 dark:divide-slate-800">
                          {groupedBillBuckets.map((bucket) => (
                            <div key={bucket.kind}>
                              <div className="px-4 py-2.5 bg-slate-50/75 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(
                                      bucket.kind
                                    )}`}
                                  >
                                    {renderBillIcon(bucket.kind, 'w-3.5 h-3.5')}
                                  </div>
                                  <span className="text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                                    {bucket.title} ({bucket.items.length})
                                  </span>
                                </div>
                                <span className="font-mono text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                                  {bucket.kind === 'gse' ? '+' : ''}
                                  {bucket.total.toFixed(2).replace('.', ',')} €
                                </span>
                              </div>
                              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                                {bucket.items.map((bill) => renderMobileBillRow(bill))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/80">
                          {allBillsForSharing.map((bill) => renderMobileBillRow(bill))}
                        </div>
                      ))}
                  </section>
                );
            }
          })}
        </div>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
      {pickerPortalNode && typeof document !== 'undefined'
        ? createPortal(pickerPortalNode, document.body)
        : null}
    </div>
  );
}
