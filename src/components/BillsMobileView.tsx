import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowUpDown,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  FileCheck2,
  FileUp,
  GripVertical,
  HelpCircle,
  Layers,
  Loader2,
  Mail,
  MoreHorizontal,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sun,
  Tag,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  BillRecord,
  GsePaymentRecord,
  SupplierMarketOffer,
  TariBillRecord,
  WaterBillRecord,
} from '../types/home';
import {
  buildElectricityBillSharePayload,
  buildTariBillSharePayload,
  buildWaterBillSharePayload,
  getElectricityBillFileKey,
  getTariBillFileKey,
  getWaterBillFileKey,
  ShareableItemPayload,
  VaultFileMeta,
} from '../utils/documentVault';
import {
  formatCleanGsePeriod,
  formatElectricityBillDisplay,
  formatGsePaymentDisplay,
  formatGsePaymentTypeLabel,
  formatTariBillDisplay,
  formatWaterBillDisplay,
  normalizeCleanPeriodLabel,
} from '../utils/billNaming';
import { triggerHaptic } from '../utils/haptics';
import { ReorderableDragState } from '../hooks/useReorderableSections';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import {
  BillContextualBanner,
  BillIngestionScope,
  WaterBillExplainerCard,
} from './BillIngestionGuide';
import { SwipeableSheet } from './SwipeableSheet';
import { SortState } from './SortableHeader';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import {
  AllBillsSortField,
  AllBillsSortKey,
  allBillsSortToParts,
  GroupedUtilityId,
  MobileBillActionTarget,
  partsToAllBillsSort,
  SupplierOfferSummary,
  UnifiedOverviewBillItem,
  UtilityTab,
} from './BillsView';

type ElecSortKey =
  | 'date'
  | 'period'
  | 'supplier'
  | 'invoice'
  | 'kwh'
  | 'pun'
  | 'elecOnly'
  | 'total';
type WaterSortKey = 'date' | 'period' | 'invoice' | 'mc' | 'fixed' | 'total';
type TariSortKey = 'date' | 'period' | 'notice' | 'due' | 'source' | 'paid' | 'total';
type GseSortKey = 'date' | 'amount';

export interface BillsMobileViewProps {
  isMobileViewport: boolean;
  utilityTab: UtilityTab;
  onSelectUtilityTab: (tab: UtilityTab) => void;
  searchQuery: string;
  onChangeSearchQuery: (query: string) => void;
  readOnly: boolean;
  isGmailConnected: boolean;
  onSignIn?: () => void;
  onConnectGmail?: () => void;
  attachNotice: string | null;
  onDismissAttachNotice: () => void;
  totalArchiveCount: number;
  billsCount: number;
  waterBillsCount: number;
  tariBillsCount: number;
  gsePaymentsCount: number;
  globalTariUnpaidCount: number;
  overviewTotals: {
    expenses: number;
    credits: number;
    net: number;
    count: number;
  };
  billsTotals: {
    kwh: number;
    elec: number;
    tv: number;
    total: number;
    avgElecPerKwh: number;
  };
  waterTotals: {
    mc: number;
    total: number;
    avgPerMc: number;
  };
  tariTotals: {
    total: number;
    unpaidCount: number;
  };
  gseTotals: {
    total: number;
    count: number;
    avg: number;
    latest: GsePaymentRecord | null;
  };
  allBillsSort: AllBillsSortKey;
  onChangeAllBillsSort: (sort: AllBillsSortKey) => void;
  allBillsYear: string;
  onChangeAllBillsYear: (year: string) => void;
  allCombinedYears: string[];
  groupAllBills: boolean;
  onToggleGroupAllBills: () => void;
  elecSort: SortState<ElecSortKey>;
  onChangeElecSort: (sort: SortState<ElecSortKey>) => void;
  selectedBillYear: string;
  onChangeSelectedBillYear: (year: string) => void;
  billYears: string[];
  selectedBillSupplier: string;
  onChangeSelectedBillSupplier: (supplier: string) => void;
  billSuppliers: string[];
  waterSort: SortState<WaterSortKey>;
  onChangeWaterSort: (sort: SortState<WaterSortKey>) => void;
  selectedWaterYear: string;
  onChangeSelectedWaterYear: (year: string) => void;
  waterYears: string[];
  tariSort: SortState<TariSortKey>;
  onChangeTariSort: (sort: SortState<TariSortKey>) => void;
  selectedTariYear: string;
  onChangeSelectedTariYear: (year: string) => void;
  tariYears: string[];
  gseSort: SortState<GseSortKey>;
  onChangeGseSort: (sort: SortState<GseSortKey>) => void;
  selectedGseYear: string;
  onChangeSelectedGseYear: (year: string) => void;
  gseYears: string[];
  unifiedOverviewBills: UnifiedOverviewBillItem[];
  visibleGroupedBuckets: Array<{
    kind: GroupedUtilityId;
    label: string;
    targetTab: GroupedUtilityId;
    items: UnifiedOverviewBillItem[];
  }>;
  visibleGroupedKinds: GroupedUtilityId[];
  collapsedUtilitySections: Record<GroupedUtilityId, boolean>;
  onToggleUtilitySection: (kind: GroupedUtilityId) => void;
  groupedDragState: ReorderableDragState<GroupedUtilityId> | null;
  groupedSuppressClickRef: React.MutableRefObject<boolean>;
  getGroupedSectionRef: (id: GroupedUtilityId) => (el: HTMLElement | null) => void;
  getGroupedHeaderHoldProps: (
    sectionId: GroupedUtilityId,
    visibleIds?: readonly GroupedUtilityId[]
  ) => Record<string, unknown>;
  sortedElecBills: BillRecord[];
  sortedWaterBills: WaterBillRecord[];
  sortedTariBills: TariBillRecord[];
  sortedGsePayments: GsePaymentRecord[];
  propElectricityBills?: BillRecord[];
  billPeriodDuplicates: {
    elec: Map<string, number>;
    water: Map<string, number>;
    tari: Map<string, number>;
    gse: Map<string, number>;
  };
  vaultMeta: Record<string, VaultFileMeta>;
  vaultMetaLoaded: boolean;
  hasOctopusSection: boolean;
  offerSummaries: SupplierOfferSummary[];
  octopusContractToManage: BillRecord | null;
  octopusContractRecordsCount: number;
  octopusEstimate: {
    allInPerKwh: number | null;
    monthlyEur: number | null;
  };
  marketMonitor: {
    myLockedRate: number;
    myFixedEurMonth: number;
    currentRate: number | null;
    updatedAt: string | null;
    competitors: SupplierMarketOffer[];
    bestCompetitor: SupplierMarketOffer | null;
  };
  myAnnualBenchmarkEur: number;
  confirmDeleteOctopus: boolean;
  onSetConfirmDeleteOctopus: (val: boolean) => void;
  onDeleteOctopusContract: () => Promise<void>;
  onTriggerRowTap: (target: MobileBillActionTarget) => void;
  onOpenActionSheet: (target: MobileBillActionTarget) => void;
  onAttachPdf: (fileKey: string) => void;
  onToggleTariPaid?: (bill: TariBillRecord) => Promise<void>;
  onOpenPreview: (params: {
    title: string;
    subtitle: string;
    fileKey?: string;
    sharePayload: ShareableItemPayload;
  }) => void;
  onDownloadItem: (payload: ShareableItemPayload) => void;
  onOpenImportModal: (kind: 'auto' | 'luce' | 'acqua' | 'tari') => void;
  onOpenGseForm: () => void;
  repairingWaterPeriods: boolean;
  onRepairWaterPeriods: () => Promise<void>;
  repairingTariNotices: boolean;
  onRepairTariNotices: () => Promise<void>;
  canAddBill: boolean;
  canAddGse: boolean;
  canDeleteElectricityBill: boolean;
  canDeleteWaterBill: boolean;
  canDeleteTariBill: boolean;
  canDeleteGsePayment: boolean;
  onOpenIngestionGuide: (scope: BillIngestionScope) => void;
  buildGseSharePayload: (payment: GsePaymentRecord, title: string) => ShareableItemPayload;
}

export function BillsMobileView({
  isMobileViewport,
  utilityTab,
  onSelectUtilityTab,
  searchQuery,
  onChangeSearchQuery,
  readOnly,
  isGmailConnected,
  onSignIn,
  onConnectGmail,
  attachNotice,
  onDismissAttachNotice,
  totalArchiveCount,
  billsCount,
  waterBillsCount,
  tariBillsCount,
  gsePaymentsCount,
  globalTariUnpaidCount,
  overviewTotals,
  billsTotals,
  waterTotals,
  tariTotals,
  gseTotals,
  allBillsSort,
  onChangeAllBillsSort,
  allBillsYear,
  onChangeAllBillsYear,
  allCombinedYears,
  groupAllBills,
  onToggleGroupAllBills,
  elecSort,
  onChangeElecSort,
  selectedBillYear,
  onChangeSelectedBillYear,
  billYears,
  selectedBillSupplier,
  onChangeSelectedBillSupplier,
  billSuppliers,
  waterSort,
  onChangeWaterSort,
  selectedWaterYear,
  onChangeSelectedWaterYear,
  waterYears,
  tariSort,
  onChangeTariSort,
  selectedTariYear,
  onChangeSelectedTariYear,
  tariYears,
  gseSort,
  onChangeGseSort,
  selectedGseYear,
  onChangeSelectedGseYear,
  gseYears,
  unifiedOverviewBills,
  visibleGroupedBuckets,
  visibleGroupedKinds,
  collapsedUtilitySections,
  onToggleUtilitySection,
  groupedDragState,
  groupedSuppressClickRef,
  getGroupedSectionRef,
  getGroupedHeaderHoldProps,
  sortedElecBills,
  sortedWaterBills,
  sortedTariBills,
  sortedGsePayments,
  propElectricityBills,
  billPeriodDuplicates,
  vaultMeta,
  vaultMetaLoaded,
  hasOctopusSection,
  offerSummaries,
  octopusContractToManage,
  octopusContractRecordsCount,
  octopusEstimate,
  marketMonitor,
  myAnnualBenchmarkEur,
  confirmDeleteOctopus,
  onSetConfirmDeleteOctopus,
  onDeleteOctopusContract,
  onTriggerRowTap,
  onOpenActionSheet,
  onAttachPdf,
  onToggleTariPaid,
  onOpenPreview,
  onDownloadItem,
  onOpenImportModal,
  onOpenGseForm,
  repairingWaterPeriods,
  onRepairWaterPeriods,
  repairingTariNotices,
  onRepairTariNotices,
  canAddBill,
  canAddGse,
  canDeleteElectricityBill,
  canDeleteWaterBill,
  canDeleteTariBill,
  canDeleteGsePayment,
  onOpenIngestionGuide,
  buildGseSharePayload,
}: BillsMobileViewProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeSheet, setActiveSheet] = useState<'filter' | 'add' | null>(null);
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

  // Long-press haptics on mobile bill rows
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

  // Sync visualViewport directly to the portal DOM node via rAF for iPhone keyboard support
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

  // Instant first-tap keyboard focus on iOS even after scroll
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

  const renderKindIconTile = (kind: 'luce' | 'acqua' | 'tari' | 'gse') => {
    switch (kind) {
      case 'luce':
        return (
          <div className="w-10 h-10 rounded-xl bg-sky-500/10 dark:bg-sky-400/10 flex items-center justify-center shrink-0">
            <Zap className="w-4.5 h-4.5 text-sky-600 dark:text-sky-400" />
          </div>
        );
      case 'acqua':
        return (
          <div className="w-10 h-10 rounded-xl bg-cyan-500/10 dark:bg-cyan-400/10 flex items-center justify-center shrink-0">
            <Droplets className="w-4.5 h-4.5 text-cyan-600 dark:text-cyan-400" />
          </div>
        );
      case 'tari':
        return (
          <div className="w-10 h-10 rounded-xl bg-indigo-500/10 dark:bg-indigo-400/10 flex items-center justify-center shrink-0">
            <Receipt className="w-4.5 h-4.5 text-indigo-600 dark:text-indigo-400" />
          </div>
        );
      case 'gse':
        return (
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 dark:bg-emerald-400/10 flex items-center justify-center shrink-0">
            <Sun className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400" />
          </div>
        );
    }
  };

  const activeYearForTab = useMemo(() => {
    switch (utilityTab) {
      case 'luce':
        return selectedBillYear;
      case 'acqua':
        return selectedWaterYear;
      case 'tari':
        return selectedTariYear;
      case 'gse':
        return selectedGseYear;
      default:
        return allBillsYear;
    }
  }, [
    utilityTab,
    allBillsYear,
    selectedBillYear,
    selectedWaterYear,
    selectedTariYear,
    selectedGseYear,
  ]);

  const availableYearsForTab = useMemo(() => {
    switch (utilityTab) {
      case 'luce':
        return billYears;
      case 'acqua':
        return waterYears;
      case 'tari':
        return tariYears;
      case 'gse':
        return gseYears;
      default:
        return allCombinedYears;
    }
  }, [utilityTab, allCombinedYears, billYears, waterYears, tariYears, gseYears]);

  const setActiveYearForTab = (year: string) => {
    switch (utilityTab) {
      case 'luce':
        onChangeSelectedBillYear(year);
        break;
      case 'acqua':
        onChangeSelectedWaterYear(year);
        break;
      case 'tari':
        onChangeSelectedTariYear(year);
        break;
      case 'gse':
        onChangeSelectedGseYear(year);
        break;
      default:
        onChangeAllBillsYear(year);
        break;
    }
  };

  const hasActiveFilters = Boolean(
    activeYearForTab !== 'all' ||
      (utilityTab === 'luce' && selectedBillSupplier !== 'all') ||
      searchQuery.trim()
  );

  const resetActiveTabFilters = () => {
    onChangeSearchQuery('');
    setActiveYearForTab('all');
    if (utilityTab === 'luce') onChangeSelectedBillSupplier('all');
  };

  const activeTabLabel = useMemo(() => {
    switch (utilityTab) {
      case 'luce':
        return 'Luce';
      case 'acqua':
        return 'Acqua';
      case 'tari':
        return 'TARI';
      case 'gse':
        return 'GSE';
      default:
        return 'Tutte';
    }
  }, [utilityTab]);

  const bottomSectionButtonLabel = useMemo(() => {
    if (activeYearForTab !== 'all') return `${activeTabLabel} · ${activeYearForTab}`;
    if (utilityTab === 'luce' && selectedBillSupplier !== 'all') {
      return selectedBillSupplier.split(' ')[0];
    }
    return activeTabLabel;
  }, [activeTabLabel, activeYearForTab, utilityTab, selectedBillSupplier]);

  const drawerLiveResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return unifiedOverviewBills.slice(0, 8);
  }, [searchQuery, unifiedOverviewBills]);

  const handleRowClick = (target: MobileBillActionTarget) => {
    if (consumeLongPressSuppressClick()) return;
    triggerHaptic('light');
    onTriggerRowTap(target);
  };

  const renderMobileBillCardRow = (params: {
    keyId: string;
    kind: 'luce' | 'acqua' | 'tari' | 'gse';
    title: string;
    subtitle: string;
    amountText: string;
    hasPdf: boolean;
    fileKey: string;
    actionTarget: MobileBillActionTarget;
    tariBill?: TariBillRecord;
    showKindLabel?: boolean;
  }) => {
    const itemKey = `mbill_${params.keyId}`;
    return (
      <article
        key={params.keyId}
        role="button"
        tabIndex={0}
        {...makeLongPressHandlers(itemKey, () => onOpenActionSheet(params.actionTarget))}
        onClick={() => handleRowClick(params.actionTarget)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onTriggerRowTap(params.actionTarget);
          }
        }}
        className={`relative overflow-hidden px-3.5 py-3 flex items-center gap-3 active:bg-slate-50 dark:active:bg-slate-800/45 transition-colors cursor-pointer ${getHapticCardClass(
          itemKey
        )}`}
      >
        {renderHoldProgressBar(itemKey)}

        {renderKindIconTile(params.kind)}

        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="text-[14.5px] font-bold text-slate-900 dark:text-slate-100 leading-snug break-words">
            {params.title}
          </div>
          <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-1 text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{params.subtitle}</span>

            {params.tariBill && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  data-no-longpress="true"
                  disabled={readOnly || !onToggleTariPaid}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!onToggleTariPaid || readOnly) return;
                    triggerHaptic('selection');
                    void onToggleTariPaid(params.tariBill!);
                  }}
                  className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                    params.tariBill.paid
                      ? 'text-emerald-700 dark:text-emerald-300'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>{params.tariBill.paid ? 'Pagato' : 'Da pagare'}</span>
                </button>
              </>
            )}

            {params.kind === 'gse' ? (
              <>
                <span aria-hidden="true">·</span>
                {params.hasPdf ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium">
                    <FileCheck2 className="w-3 h-3 shrink-0" />
                    <span>Contabile</span>
                  </span>
                ) : (
                  <span>Senza allegato</span>
                )}
              </>
            ) : (
              !readOnly &&
              vaultMetaLoaded &&
              !params.hasPdf && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    data-no-longpress="true"
                    onClick={(e) => {
                      e.stopPropagation();
                      triggerHaptic('light');
                      onAttachPdf(params.fileKey);
                    }}
                    className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold shrink-0"
                  >
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>Allega PDF</span>
                  </button>
                </>
              )
            )}
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <span
            className={`font-mono text-[14px] font-bold tabular-nums ${
              params.kind === 'gse'
                ? 'text-emerald-700 dark:text-emerald-300'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {params.amountText}
          </span>
          <button
            type="button"
            data-no-longpress="true"
            aria-label={`Azioni per ${params.title}`}
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic('light');
              onOpenActionSheet(params.actionTarget);
            }}
            className="min-w-[40px] min-h-[44px] -mr-2 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>
        </div>
      </article>
    );
  };

  // ==================== PORTALED PICKER SHEETS (z-[80]) ====================
  const pickerSheetPortalNode = activeSheet ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      onDismiss={() => setActiveSheet(null)}
      backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end bg-slate-950/60 backdrop-blur-xs animate-sheet-backdrop-in"
      sheetClassName="w-full max-h-[85dvh] flex flex-col bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={activeSheet === 'add' ? 'Nuova bolletta o accredito' : 'Filtra e ordina bollette'}
    >
      <div className="pt-3 pb-1 flex justify-center shrink-0">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
      </div>

      <div className="px-4 pb-3 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
          {activeSheet === 'add' ? 'Aggiungi o sincronizza' : 'Filtra e ordina'}
        </span>
        <button
          type="button"
          onClick={() => setActiveSheet(null)}
          className="min-h-[38px] px-2.5 text-xs font-semibold text-slate-500 dark:text-slate-400"
        >
          Chiudi
        </button>
      </div>

      <div className="p-4 overflow-y-auto overscroll-contain space-y-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {activeSheet === 'add' ? (
          <div className="space-y-2">
            {!readOnly && canAddBill && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveSheet(null);
                  onOpenImportModal(
                    utilityTab === 'luce' || utilityTab === 'acqua' || utilityTab === 'tari'
                      ? utilityTab
                      : 'auto'
                  );
                }}
                className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-brand-600 dark:bg-brand-400 text-white dark:text-slate-950 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <FileUp className="w-5 h-5 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">Importa bolletta PDF</div>
                    <div className="text-[11px] opacity-85 truncate">
                      Riconosce automaticamente Luce, Acqua e TARI
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            )}

            {!readOnly && canAddGse && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveSheet(null);
                  onOpenGseForm();
                }}
                className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-emerald-900 dark:text-emerald-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Sun className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">Registra bonifico GSE</div>
                    <div className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 truncate">
                      Acconto, conguaglio e contabile bancaria
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
              </button>
            )}

            {!readOnly && onConnectGmail && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveSheet(null);
                  onConnectGmail();
                }}
                className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Mail className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {isGmailConnected
                        ? 'Sincronizza Gmail ora'
                        : 'Collega Gmail e sincronizza'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Scansiona subito la INBOX per nuove bollette
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet(null);
                onOpenIngestionGuide(utilityTab);
              }}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <HelpCircle className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Come arrivano le bollette</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Oggetti email, mittenti e regole di importazione
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        ) : (
          <>
            {/* Utility Switcher inside Sheet */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                Sezione utenza
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'tutte', label: 'Tutte', count: totalArchiveCount, Icon: Layers },
                    { id: 'luce', label: 'Luce', count: billsCount, Icon: Zap },
                    { id: 'acqua', label: 'Acqua', count: waterBillsCount, Icon: Droplets },
                    { id: 'tari', label: 'TARI', count: tariBillsCount, Icon: Receipt },
                    { id: 'gse', label: 'GSE', count: gsePaymentsCount, Icon: Sun },
                  ] as const
                ).map((item) => {
                  const active = utilityTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onSelectUtilityTab(item.id);
                      }}
                      className={`min-h-[44px] px-3 rounded-2xl flex items-center justify-between gap-2 text-xs font-semibold transition-colors ${
                        item.id === 'tutte' ? 'col-span-2' : ''
                      } ${
                        active
                          ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-300 dark:border-sky-500/45'
                          : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-slate-200/70 dark:border-slate-800'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2 truncate">
                        <item.Icon className="w-4 h-4 shrink-0" />
                        <span>{item.label}</span>
                      </span>
                      <span className="font-mono text-xs tabular-nums opacity-75">
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Year Filter Chips */}
            {availableYearsForTab.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                  Anno · {activeTabLabel}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setActiveYearForTab('all');
                    }}
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold ${
                      activeYearForTab === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    Tutti
                  </button>
                  {availableYearsForTab.map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setActiveYearForTab(y);
                      }}
                      className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold tabular-nums ${
                        activeYearForTab === y
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Supplier Filter (only in Luce) */}
            {utilityTab === 'luce' && billSuppliers.length > 1 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                  Fornitore Luce
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onChangeSelectedBillSupplier('all');
                    }}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                      selectedBillSupplier === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    Tutti
                  </button>
                  {billSuppliers.map((sup) => (
                    <button
                      key={sup}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onChangeSelectedBillSupplier(sup);
                      }}
                      className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold ${
                        selectedBillSupplier === sup
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {sup}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Sort Options for Current Tab */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                Ordina
              </div>
              {utilityTab === 'tutte' && (
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'date_desc', label: 'Data: più recenti' },
                      { key: 'date_asc', label: 'Data: meno recenti' },
                      { key: 'amount_desc', label: 'Importo: più alto' },
                      { key: 'amount_asc', label: 'Importo: più basso' },
                      { key: 'name_asc', label: 'Titolo A–Z' },
                      { key: 'name_desc', label: 'Titolo Z–A' },
                    ] as const
                  ).map((opt) => {
                    const active = allBillsSort === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onChangeAllBillsSort(opt.key);
                          setActiveSheet(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-300 dark:border-sky-500/45'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleGroupAllBills();
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-100 mt-1"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                      <span>Raggruppa per utenza</span>
                    </span>
                    <span className="font-bold text-brand-600 dark:text-brand-400">
                      {groupAllBills ? 'Attivo' : 'Spento'}
                    </span>
                  </button>
                </div>
              )}

              {utilityTab === 'luce' && (
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'date', dir: 'desc', label: 'Data: più recenti' },
                      { key: 'date', dir: 'asc', label: 'Data: meno recenti' },
                      { key: 'total', dir: 'desc', label: 'Totale: più alto' },
                      { key: 'kwh', dir: 'desc', label: 'Consumo (kWh): più alto' },
                    ] as const
                  ).map((opt) => {
                    const active = elecSort.key === opt.key && elecSort.dir === opt.dir;
                    return (
                      <button
                        key={`${opt.key}:${opt.dir}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onChangeElecSort({ key: opt.key, dir: opt.dir });
                          setActiveSheet(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-300 dark:border-sky-500/45'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {utilityTab === 'acqua' && (
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'date', dir: 'desc', label: 'Data: più recenti' },
                      { key: 'date', dir: 'asc', label: 'Data: meno recenti' },
                      { key: 'total', dir: 'desc', label: 'Importo: più alto' },
                      { key: 'mc', dir: 'desc', label: 'Consumo (m³): più alto' },
                    ] as const
                  ).map((opt) => {
                    const active = waterSort.key === opt.key && waterSort.dir === opt.dir;
                    return (
                      <button
                        key={`${opt.key}:${opt.dir}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onChangeWaterSort({ key: opt.key, dir: opt.dir });
                          setActiveSheet(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-300 dark:border-sky-500/45'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {utilityTab === 'tari' && (
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'date', dir: 'desc', label: 'Data: più recenti' },
                      { key: 'date', dir: 'asc', label: 'Data: meno recenti' },
                      { key: 'due', dir: 'desc', label: 'Scadenza: più lontana' },
                      { key: 'total', dir: 'desc', label: 'Importo: più alto' },
                    ] as const
                  ).map((opt) => {
                    const active = tariSort.key === opt.key && tariSort.dir === opt.dir;
                    return (
                      <button
                        key={`${opt.key}:${opt.dir}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onChangeTariSort({ key: opt.key, dir: opt.dir });
                          setActiveSheet(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-300 dark:border-sky-500/45'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                      </button>
                    );
                  })}
                </div>
              )}

              {utilityTab === 'gse' && (
                <div className="space-y-1.5">
                  {(
                    [
                      { key: 'date', dir: 'desc', label: 'Data: più recenti' },
                      { key: 'date', dir: 'asc', label: 'Data: meno recenti' },
                      { key: 'amount', dir: 'desc', label: 'Importo: più alto' },
                    ] as const
                  ).map((opt) => {
                    const active = gseSort.key === opt.key && gseSort.dir === opt.dir;
                    return (
                      <button
                        key={`${opt.key}:${opt.dir}`}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          onChangeGseSort({ key: opt.key, dir: opt.dir });
                          setActiveSheet(null);
                        }}
                        className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between text-xs font-semibold ${
                          active
                            ? 'bg-sky-50 dark:bg-sky-500/15 text-sky-900 dark:text-sky-100 border border-sky-300 dark:border-sky-500/45'
                            : 'bg-slate-50 dark:bg-slate-950/60 text-slate-800 dark:text-slate-200 border border-transparent'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-sky-600 dark:text-sky-400" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet(null);
                onOpenIngestionGuide(utilityTab);
              }}
              className="w-full min-h-[46px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
            >
              <span className="inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-brand-600 dark:text-brand-400" />
                <span>Come arrivano le bollette (Gmail &amp; manuale)</span>
              </span>
              <ChevronRight className="w-4 h-4 text-slate-400" />
            </button>
          </>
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
        {/* Open Drawer Sheet Above Input */}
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
              {/* Quick 1-Tap Actions */}
              <div className="grid grid-cols-2 gap-2">
                {!readOnly && canAddBill && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onOpenImportModal(
                        utilityTab === 'luce' || utilityTab === 'acqua' || utilityTab === 'tari'
                          ? utilityTab
                          : 'auto'
                      );
                    }}
                    className="min-h-[46px] px-3.5 py-2 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-950 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                  >
                    <FileUp className="w-4 h-4 shrink-0" />
                    <span className="truncate">Importa PDF</span>
                  </button>
                )}

                {!readOnly && canAddGse && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onOpenGseForm();
                    }}
                    className="min-h-[46px] px-3.5 py-2 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-200 dark:border-emerald-500/35 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                  >
                    <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="truncate">Bonifico GSE</span>
                  </button>
                )}

                {!readOnly && onConnectGmail && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      closeDrawer();
                      onConnectGmail();
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                  >
                    <RefreshCw className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="truncate">
                      {isGmailConnected ? 'Sync Gmail ora' : 'Collega Gmail'}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    closeDrawer();
                    onOpenIngestionGuide(utilityTab);
                  }}
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 text-slate-800 dark:text-slate-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                >
                  <Mail className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                  <span className="truncate">Come arrivano</span>
                </button>
              </div>

              {/* Live Search Results or Section Quick Jump */}
              {searchQuery.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      Risultati ({unifiedOverviewBills.length})
                    </span>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="min-h-[34px] px-2 text-xs font-semibold text-brand-600 dark:text-brand-400"
                    >
                      Mostra in pagina
                    </button>
                  </div>
                  {drawerLiveResults.length === 0 ? (
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
                      Nessuna bolletta trovata per &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {drawerLiveResults.map((item) => (
                        <button
                          key={`live-${item.id}`}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            onTriggerRowTap(item.actionTarget);
                          }}
                          className="w-full min-h-[52px] px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between gap-2.5 text-left active:scale-[0.99]"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                              {item.mobileTitle}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                              {item.kindLabel} · {item.mobileMeta}
                            </div>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                              item.kind === 'gse'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {item.kind === 'gse' ? '+' : ''}
                            {item.amount.toFixed(2).replace('.', ',')} €
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500 dark:text-slate-400 px-0.5">
                    Passa a sezione
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        closeDrawer();
                        onSelectUtilityTab('luce');
                      }}
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        <span>Luce</span>
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">{billsCount}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        closeDrawer();
                        onSelectUtilityTab('acqua');
                      }}
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                        <span>Acqua</span>
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {waterBillsCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        closeDrawer();
                        onSelectUtilityTab('tari');
                      }}
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span>TARI</span>
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {tariBillsCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        closeDrawer();
                        onSelectUtilityTab('gse');
                      }}
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>GSE</span>
                      </span>
                      <span className="font-mono text-slate-400 tabular-nums">
                        {gsePaymentsCount}
                      </span>
                    </button>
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
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => onChangeSearchQuery(e.target.value)}
                placeholder="Cerca fornitore, periodo, n° fattura..."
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
                setActiveSheet('filter');
              }}
              aria-label="Filtra e ordina bollette"
              className={`shrink-0 max-w-[144px] min-h-[44px] px-3 rounded-2xl border inline-flex items-center gap-1.5 text-[13px] font-semibold active:scale-[0.97] transition-transform ${
                hasActiveFilters
                  ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/45 text-sky-900 dark:text-sky-100'
                  : 'bg-white dark:bg-slate-900 border-slate-200/90 dark:border-slate-800 text-slate-800 dark:text-slate-200'
              }`}
            >
              {hasActiveFilters ? (
                <Tag className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Layers className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )}
              <span className="truncate">{bottomSectionButtonLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-60 rotate-180" />
            </button>

            {!readOnly && (canAddBill || canAddGse) && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveSheet('add');
                }}
                aria-label="Aggiungi bolletta o bonifico"
                title="Aggiungi bolletta o bonifico"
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
      {/* ==================== CLEAN MOBILE HEADER ==================== */}
      <header className="space-y-1.5 pt-0.5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Bollette
          </h1>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onOpenIngestionGuide(utilityTab);
              }}
              aria-label="Come arrivano le bollette da Gmail"
              title="Come arrivano le bollette"
              className="min-w-[44px] min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold active:scale-95 transition-transform"
            >
              <Mail className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
              <span>Gmail?</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet('filter');
              }}
              aria-label="Filtra e ordina"
              className="relative min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 text-slate-700 dark:text-slate-200 active:scale-95 transition-transform"
            >
              <SlidersHorizontal className="w-4.5 h-4.5" />
              {hasActiveFilters && (
                <span
                  className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-brand-600 dark:bg-brand-400 ring-2 ring-white dark:ring-slate-900"
                  aria-hidden="true"
                />
              )}
            </button>
          </div>
        </div>

        {/* Crisp 1-Line Summary */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>{totalArchiveCount} movimenti</span>
          <span aria-hidden="true">·</span>
          <span>Netto {overviewTotals.net.toFixed(0)} €</span>
          {globalTariUnpaidCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onSelectUtilityTab('tari');
                }}
                className="font-semibold text-rose-600 dark:text-rose-400"
              >
                {globalTariUnpaidCount} TARI da pagare
              </button>
            </>
          )}
        </div>
      </header>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        isGmailConnected={isGmailConnected}
        onSignIn={onSignIn}
        onConnectGmail={onConnectGmail}
        pageName="Bollette"
        unlockedFeatures={[
          'Visualizza e scarica i PDF originali delle bollette su tutti i dispositivi',
          'Importa bollette Luce, Acqua, TARI e registra bonifici GSE',
          'Aggiorna lo stato pagato/da pagare degli avvisi TARI',
        ]}
        gmailFeatures={[
          'Scansione automatica INBOX Gmail per nuove bollette Luce/Acqua/TARI',
        ]}
      />

      {attachNotice && (
        <div className="bg-brand-50/90 dark:bg-brand-500/10 border border-brand-200 dark:border-brand-500/30 rounded-2xl px-4 py-3 text-xs text-brand-900 dark:text-brand-200 flex items-center justify-between gap-2">
          <span className="leading-relaxed">{attachNotice}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissAttachNotice}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== UTILITY SWITCHER ROW ==================== */}
      <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
        {(
          [
            { id: 'tutte', label: `Tutte · ${totalArchiveCount}`, Icon: Layers, iconCls: 'text-amber-500 dark:text-amber-400' },
            { id: 'luce', label: `Luce · ${billsCount}`, Icon: Zap, iconCls: 'text-sky-500 dark:text-sky-400' },
            { id: 'acqua', label: `Acqua · ${waterBillsCount}`, Icon: Droplets, iconCls: 'text-cyan-500 dark:text-cyan-400' },
            {
              id: 'tari',
              label: `TARI · ${tariBillsCount}`,
              Icon: Receipt,
              iconCls: 'text-indigo-500 dark:text-indigo-400',
              dot: globalTariUnpaidCount > 0,
            },
            { id: 'gse', label: `GSE · ${gsePaymentsCount}`, Icon: Sun, iconCls: 'text-emerald-500 dark:text-emerald-400' },
          ] as const
        ).map((tab) => {
          const active = utilityTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                onSelectUtilityTab(tab.id);
              }}
              className={`min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 rounded-2xl transition-colors tabular-nums ${
                active
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200/90 dark:border-slate-800'
              }`}
            >
              <tab.Icon className={`w-3.5 h-3.5 shrink-0 ${active ? '' : tab.iconCls}`} />
              <span>{tab.label}</span>
              {'dot' in tab && tab.dot && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0"
                  aria-label={`${globalTariUnpaidCount} da pagare`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* ==================== COMPACT 2-COLUMN HERO KPI STRIP ==================== */}
      {utilityTab === 'tutte' && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Spesa Netta Casa
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-brand-700 dark:text-brand-300 mt-0.5">
              {overviewTotals.net.toFixed(2).replace('.', ',')} €
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
              Uscite {overviewTotals.expenses.toFixed(0)} € · {overviewTotals.count} v.
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Rimborsi GSE
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
              +{overviewTotals.credits.toFixed(2).replace('.', ',')} €
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
              {allBillsYear === 'all' ? 'Tutti gli anni' : `Anno ${allBillsYear}`}
            </div>
          </div>
        </div>
      )}

      {utilityTab === 'luce' && sortedElecBills.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Totale Luce
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {billsTotals.total.toFixed(2).replace('.', ',')} €
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
              Solo luce {billsTotals.elec.toFixed(0)} € · TV {billsTotals.tv.toFixed(0)} €
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Consumi &amp; Media
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
              {billsTotals.kwh} kWh
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums truncate">
              {billsTotals.avgElecPerKwh.toFixed(2).replace('.', ',')} €/kWh reale
            </div>
          </div>
        </div>
      )}

      {utilityTab === 'acqua' && sortedWaterBills.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Totale Acqua
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {waterTotals.total.toFixed(2).replace('.', ',')} €
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {sortedWaterBills.length} bollette
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Consumo Fatturato
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-cyan-700 dark:text-cyan-300 mt-0.5">
              {waterTotals.mc.toFixed(1).replace('.', ',')} m³
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {waterTotals.avgPerMc > 0
                ? `${waterTotals.avgPerMc.toFixed(2).replace('.', ',')} €/m³ reale`
                : 'Media n.d.'}
            </div>
          </div>
        </div>
      )}

      {utilityTab === 'tari' && sortedTariBills.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Totale TARI
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {tariTotals.total.toFixed(2).replace('.', ',')} €
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {sortedTariBills.length} avvisi
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Stato Pagamenti
            </div>
            <div
              className={`text-lg font-bold font-mono tabular-nums mt-0.5 ${
                tariTotals.unpaidCount > 0
                  ? 'text-rose-600 dark:text-rose-300'
                  : 'text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {tariTotals.unpaidCount > 0
                ? `${tariTotals.unpaidCount} da pagare`
                : 'Tutto pagato'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              Tocca stato per aggiornare
            </div>
          </div>
        </div>
      )}

      {utilityTab === 'gse' && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Totale Incassato GSE
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
              +{gseTotals.total.toFixed(2).replace('.', ',')} €
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
              {gseTotals.count} bonifici
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-3.5">
            <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Media Accredito
            </div>
            <div className="text-lg font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
              {gseTotals.count > 0 ? `${gseTotals.avg.toFixed(2).replace('.', ',')} €` : '—'}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate tabular-nums">
              {gseTotals.latest
                ? `Ultimo ${gseTotals.latest.paymentDate}`
                : 'Nessuno registrato'}
            </div>
          </div>
        </div>
      )}

      {/* ==================== ACTIVE FILTERS / CONTEXT & SPLIT SORT BAR ==================== */}
      {(hasActiveFilters || totalArchiveCount > 0) && (
        <div className="flex items-center justify-between gap-2">
          {hasActiveFilters ? (
            <div className="min-w-0 inline-flex items-stretch rounded-2xl border bg-sky-50 dark:bg-sky-500/15 border-sky-300 dark:border-sky-500/45 text-sky-900 dark:text-sky-100 overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveSheet('filter');
                }}
                className="min-w-0 min-h-[38px] px-3 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {[
                    activeYearForTab !== 'all' ? `Anno ${activeYearForTab}` : '',
                    utilityTab === 'luce' && selectedBillSupplier !== 'all'
                      ? selectedBillSupplier
                      : '',
                    searchQuery.trim() ? `"${searchQuery.trim()}"` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  resetActiveTabFilters();
                }}
                aria-label="Azzera filtri"
                className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center border-l border-sky-200/80 dark:border-sky-500/30"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400 truncate tabular-nums">
              {utilityTab === 'tutte'
                ? `${unifiedOverviewBills.length} movimenti`
                : utilityTab === 'luce'
                  ? `${sortedElecBills.length} bollette Luce`
                  : utilityTab === 'acqua'
                    ? `${sortedWaterBills.length} bollette Acqua`
                    : utilityTab === 'tari'
                      ? `${sortedTariBills.length} avvisi TARI`
                      : `${sortedGsePayments.length} bonifici GSE`}
            </span>
          )}

          {utilityTab === 'tutte' &&
            (() => {
              const parts = allBillsSortToParts(allBillsSort);
              return (
                <SplitSortControl
                  value={parts.key}
                  direction={parts.dir}
                  options={
                    [
                      { key: 'date', label: 'Data', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                      { key: 'amount', label: 'Importo', shortLabel: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                      { key: 'name', label: 'Titolo', shortLabel: 'Titolo', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                    ] satisfies SplitSortOption<AllBillsSortField>[]
                  }
                  onOpenOptions={() => setActiveSheet('filter')}
                  onChangeKey={(key, defaultDir) =>
                    onChangeAllBillsSort(partsToAllBillsSort(key, defaultDir))
                  }
                  onToggleDirection={() =>
                    onChangeAllBillsSort(
                      partsToAllBillsSort(parts.key, parts.dir === 'asc' ? 'desc' : 'asc')
                    )
                  }
                  ariaLabel="Ordina movimenti"
                  size="sm"
                />
              );
            })()}

          {utilityTab === 'luce' && (
            <SplitSortControl
              value={elecSort.key}
              direction={elecSort.dir}
              options={
                [
                  { key: 'date', label: 'Data', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                  { key: 'total', label: 'Totale €', shortLabel: 'Totale', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                  { key: 'kwh', label: 'Consumo kWh', shortLabel: 'kWh', defaultDir: 'desc', ascLabel: 'Consumo minore', descLabel: 'Consumo maggiore' },
                ] satisfies SplitSortOption<ElecSortKey>[]
              }
              onOpenOptions={() => setActiveSheet('filter')}
              onChangeKey={(key, defaultDir) => onChangeElecSort({ key, dir: defaultDir })}
              onToggleDirection={() =>
                onChangeElecSort({
                  key: elecSort.key,
                  dir: elecSort.dir === 'asc' ? 'desc' : 'asc',
                })
              }
              ariaLabel="Ordina bollette luce"
              size="sm"
            />
          )}

          {utilityTab === 'acqua' && (
            <SplitSortControl
              value={waterSort.key}
              direction={waterSort.dir}
              options={
                [
                  { key: 'date', label: 'Data', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                  { key: 'total', label: 'Importo €', shortLabel: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                  { key: 'mc', label: 'Consumo m³', shortLabel: 'm³', defaultDir: 'desc', ascLabel: 'Consumo minore', descLabel: 'Consumo maggiore' },
                ] satisfies SplitSortOption<WaterSortKey>[]
              }
              onOpenOptions={() => setActiveSheet('filter')}
              onChangeKey={(key, defaultDir) => onChangeWaterSort({ key, dir: defaultDir })}
              onToggleDirection={() =>
                onChangeWaterSort({
                  key: waterSort.key,
                  dir: waterSort.dir === 'asc' ? 'desc' : 'asc',
                })
              }
              ariaLabel="Ordina bollette acqua"
              size="sm"
            />
          )}

          {utilityTab === 'tari' && (
            <SplitSortControl
              value={tariSort.key}
              direction={tariSort.dir}
              options={
                [
                  { key: 'date', label: 'Data', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                  { key: 'due', label: 'Scadenza', shortLabel: 'Scadenza', defaultDir: 'desc', ascLabel: 'Più vicina', descLabel: 'Più lontana' },
                  { key: 'total', label: 'Importo €', shortLabel: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                ] satisfies SplitSortOption<TariSortKey>[]
              }
              onOpenOptions={() => setActiveSheet('filter')}
              onChangeKey={(key, defaultDir) => onChangeTariSort({ key, dir: defaultDir })}
              onToggleDirection={() =>
                onChangeTariSort({
                  key: tariSort.key,
                  dir: tariSort.dir === 'asc' ? 'desc' : 'asc',
                })
              }
              ariaLabel="Ordina avvisi TARI"
              size="sm"
            />
          )}

          {utilityTab === 'gse' && (
            <SplitSortControl
              value={gseSort.key}
              direction={gseSort.dir}
              options={
                [
                  { key: 'date', label: 'Data', shortLabel: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                  { key: 'amount', label: 'Importo €', shortLabel: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                ] satisfies SplitSortOption<GseSortKey>[]
              }
              onOpenOptions={() => setActiveSheet('filter')}
              onChangeKey={(key, defaultDir) => onChangeGseSort({ key, dir: defaultDir })}
              onToggleDirection={() =>
                onChangeGseSort({
                  key: gseSort.key,
                  dir: gseSort.dir === 'asc' ? 'desc' : 'asc',
                })
              }
              ariaLabel="Ordina bonifici GSE"
              size="sm"
            />
          )}
        </div>
      )}

      {/* ==================== CONTEXTUAL "COME ARRIVANO" INFO STRIP ==================== */}
      <BillContextualBanner
        scope={utilityTab}
        compact
        onOpenGuide={(scope) => {
          triggerHaptic('light');
          onOpenIngestionGuide(scope);
        }}
      />

      {/* ==================== TAB CONTENT ==================== */}
      {utilityTab === 'tutte' && (
        <div className="space-y-3.5">
          {unifiedOverviewBills.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 px-4 py-10 text-center space-y-2">
              <p className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Nessuna bolletta o bonifico trovato.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetActiveTabFilters}
                  className="text-xs font-semibold text-brand-700 dark:text-brand-300"
                >
                  Azzera ricerca e filtri
                </button>
              )}
            </div>
          ) : (
            (groupAllBills
              ? visibleGroupedBuckets
              : [
                  {
                    kind: 'all' as const,
                    label: 'Ordine cronologico',
                    targetTab: null,
                    items: unifiedOverviewBills,
                  },
                ]
            ).map((bucket) => {
              const bucketTotal = bucket.items.reduce((sum, i) => sum + i.amount, 0);
              const isGroupedBucket = groupAllBills && bucket.kind !== 'all';
              const isBucketDragged =
                isGroupedBucket && groupedDragState?.sectionId === bucket.kind;
              const isBucketCollapsed =
                isGroupedBucket &&
                !searchQuery.trim() &&
                Boolean(collapsedUtilitySections[bucket.kind as GroupedUtilityId]);
              return (
                <section
                  key={bucket.kind}
                  ref={
                    isMobileViewport && isGroupedBucket
                      ? getGroupedSectionRef(bucket.kind)
                      : undefined
                  }
                  className={`bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden transition-[transform,opacity] duration-200 ${
                    isBucketDragged ? 'opacity-40 scale-[0.985]' : ''
                  }`}
                >
                  <div
                    {...(isGroupedBucket
                      ? getGroupedHeaderHoldProps(bucket.kind, visibleGroupedKinds)
                      : {})}
                    onClick={
                      isGroupedBucket
                        ? () => {
                            if (groupedSuppressClickRef.current) {
                              groupedSuppressClickRef.current = false;
                              return;
                            }
                            triggerHaptic('light');
                            onToggleUtilitySection(bucket.kind as GroupedUtilityId);
                          }
                        : undefined
                    }
                    className={`px-3.5 py-3 bg-slate-50/80 dark:bg-slate-950/50 flex items-center justify-between gap-2 ${
                      !isBucketCollapsed ? 'border-b border-slate-100 dark:border-slate-800' : ''
                    } ${
                      isGroupedBucket ? 'cursor-pointer select-none [-webkit-touch-callout:none]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {isGroupedBucket && Boolean(groupedDragState) && (
                        <GripVertical className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                      {bucket.kind === 'luce' && (
                        <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      )}
                      {bucket.kind === 'acqua' && (
                        <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                      )}
                      {bucket.kind === 'tari' && (
                        <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      )}
                      {bucket.kind === 'gse' && (
                        <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                      <h3 className="text-[13.5px] font-bold text-slate-900 dark:text-slate-100 truncate">
                        {bucket.label}{' '}
                        <span className="font-mono font-normal text-slate-500 dark:text-slate-400 tabular-nums">
                          ({bucket.items.length})
                        </span>
                      </h3>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {bucket.kind !== 'all' && (
                        <span className="font-mono text-xs font-bold tabular-nums text-slate-800 dark:text-slate-200">
                          {bucket.kind === 'gse' ? '+' : ''}
                          {bucketTotal.toFixed(2).replace('.', ',')} €
                        </span>
                      )}
                      {isGroupedBucket && (
                        <span className="w-7 h-7 inline-flex items-center justify-center text-slate-400">
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              isBucketCollapsed ? '-rotate-90' : ''
                            }`}
                          />
                        </span>
                      )}
                    </div>
                  </div>

                  {!isBucketCollapsed && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {bucket.items.map((item) =>
                        renderMobileBillCardRow({
                          keyId: item.id,
                          kind: item.kind,
                          title: item.mobileTitle,
                          subtitle: !groupAllBills
                            ? `${item.kindLabel} · ${item.mobileMeta}`
                            : item.mobileMeta,
                          amountText: `${item.kind === 'gse' ? '+' : ''}${item.amount
                            .toFixed(2)
                            .replace('.', ',')} €`,
                          hasPdf: item.hasFile,
                          fileKey: item.fileKey,
                          actionTarget: item.actionTarget,
                          tariBill:
                            item.actionTarget.kind === 'tari' ? item.actionTarget.bill : undefined,
                        })
                      )}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      )}

      {utilityTab === 'luce' && (
        <div className="space-y-4">
          {sortedElecBills.length > 0 ? (
            <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
              {sortedElecBills.map((b) => {
                const fileKey = b.pdfFileKey || getElectricityBillFileKey(b.invoiceNumber);
                const hasPdf = Boolean(vaultMeta[fileKey]);
                const rawP = normalizeCleanPeriodLabel(
                  b.period,
                  b.issueDate,
                  b.year,
                  vaultMeta[fileKey]?.fileName
                );
                const display = formatElectricityBillDisplay(
                  b,
                  false,
                  vaultMeta[fileKey]?.fileName,
                  billPeriodDuplicates.elec.get(rawP) || 1
                );
                const mobileTitle = formatElectricityBillDisplay(
                  b,
                  false,
                  vaultMeta[fileKey]?.fileName,
                  1
                ).cleanPeriod;
                const canDelete = Boolean(
                  canDeleteElectricityBill &&
                    propElectricityBills?.some(
                      (persisted) => persisted.invoiceNumber === b.invoiceNumber
                    )
                );
                const sharePayload = buildElectricityBillSharePayload(b);
                const actionTarget: MobileBillActionTarget = {
                  kind: 'luce',
                  title: display.title,
                  subtitle: `${b.supplier} · ${b.kwh} kWh · #${b.invoiceNumber} · ${b.issueDate}`,
                  amountLabel: `${b.totalPaid.toFixed(2).replace('.', ',')} €`,
                  fileKey,
                  hasPdf,
                  canDelete,
                  canAttachPdf: !hasPdf,
                  sharePayload,
                  bill: b,
                };
                return renderMobileBillCardRow({
                  keyId: `elec-${b.invoiceNumber}`,
                  kind: 'luce',
                  title: mobileTitle,
                  subtitle: `${b.supplier} · ${b.kwh} kWh · ${b.issueDate}`,
                  amountText: `${b.totalPaid.toFixed(2).replace('.', ',')} €`,
                  hasPdf,
                  fileKey,
                  actionTarget,
                });
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessuna bolletta luce presente per i filtri selezionati.
            </div>
          )}

          {/* Contratto Octopus Mobile Card */}
          {hasOctopusSection && (
            <section className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl p-4 space-y-3.5">
              <div className="space-y-1">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Contratto · Avvio 2027 ·{' '}
                  {offerSummaries.some((o) => o.supplier.toLowerCase().includes('octopus'))
                    ? 'Fornitura attiva'
                    : 'In attivazione'}
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Octopus Energy — Fissa 24M
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Cod. <span className="font-mono text-slate-700 dark:text-slate-300">OCTOFIX24v09</span> · 100% rinnovabile · 0 € penali.
                  {octopusContractRecordsCount > 0 && ' PDF contratto salvato.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Materia Fissa
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                    0,1595 €/kWh
                  </div>
                  <div className="text-[11px] text-slate-500">bloccato 24 mesi</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Quota Fissa</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
                    6,00 €/mese
                  </div>
                  <div className="text-[11px] text-slate-500">72 €/anno</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Stima Reale / kWh
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-violet-700 dark:text-violet-300 mt-0.5">
                    {octopusEstimate.allInPerKwh !== null
                      ? `~${octopusEstimate.allInPerKwh.toFixed(3).replace('.', ',')} €/kWh`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">tutto incl. no TV</div>
                </div>
                <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Mercato oggi
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-0.5">
                    {marketMonitor.currentRate !== null
                      ? `${marketMonitor.currentRate.toFixed(4).replace('.', ',')} €/kWh`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Benchmark {myAnnualBenchmarkEur.toFixed(0)} €/a
                  </div>
                </div>
              </div>

              {octopusContractToManage && !readOnly && (
                <div className="flex flex-wrap items-center gap-2">
                  {vaultMeta[
                    octopusContractToManage.pdfFileKey ||
                      getElectricityBillFileKey(octopusContractToManage.invoiceNumber)
                  ] && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPreview({
                            title: 'Contratto Octopus Energy',
                            subtitle: 'Octopus Fissa 24M · OCTOFIX24v09',
                            fileKey:
                              octopusContractToManage.pdfFileKey ||
                              getElectricityBillFileKey(octopusContractToManage.invoiceNumber),
                            sharePayload: buildElectricityBillSharePayload(octopusContractToManage),
                          })
                        }
                        className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-brand-700 dark:text-brand-200 bg-brand-50 dark:bg-brand-500/15 rounded-xl"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Apri PDF</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onDownloadItem(buildElectricityBillSharePayload(octopusContractToManage))
                        }
                        className="min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 rounded-xl"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Scarica</span>
                      </button>
                    </>
                  )}
                  {confirmDeleteOctopus ? (
                    <div className="w-full flex items-center justify-between gap-2 px-3 py-2 bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/40 rounded-xl text-xs">
                      <span className="font-medium text-rose-700 dark:text-rose-200">
                        Rimuovere contratto?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void onDeleteOctopusContract()}
                          className="min-h-[36px] px-3 font-semibold text-white bg-rose-600 rounded-lg"
                        >
                          Sì
                        </button>
                        <button
                          type="button"
                          onClick={() => onSetConfirmDeleteOctopus(false)}
                          className="min-h-[36px] px-3 text-slate-600 dark:text-slate-300"
                        >
                          No
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSetConfirmDeleteOctopus(true)}
                      aria-label="Rimuovi contratto Octopus"
                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-500/10 rounded-xl"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}

              {marketMonitor.competitors.length > 0 && (
                <details className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <summary className="cursor-pointer py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2">
                      <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>Confronto mercato ({marketMonitor.competitors.length})</span>
                    </span>
                    {marketMonitor.bestCompetitor &&
                      marketMonitor.bestCompetitor.estAnnualEur !== null &&
                      marketMonitor.bestCompetitor.estAnnualEur < myAnnualBenchmarkEur - 5 && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                          {marketMonitor.bestCompetitor.supplier}
                        </span>
                      )}
                  </summary>
                  <div className="mt-2.5 space-y-2">
                    {marketMonitor.competitors.map((comp) => {
                      const isCheaper =
                        comp.estAnnualEur !== null &&
                        comp.estAnnualEur < myAnnualBenchmarkEur - 5;
                      return (
                        <a
                          key={comp.supplier}
                          href={comp.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`min-h-[52px] flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border ${
                            isCheaper
                              ? 'bg-emerald-50/90 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-400/40 text-emerald-900 dark:text-emerald-100'
                              : 'bg-slate-50 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold truncate">
                              <span>{comp.supplier}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {comp.offerName}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            {comp.rateEurKwh !== null ? (
                              <>
                                <div className="text-xs font-bold">
                                  {comp.rateEurKwh.toFixed(4).replace('.', ',')} €/kWh
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                  {comp.estAnnualEur !== null
                                    ? `~${comp.estAnnualEur.toFixed(0)}€/a`
                                    : ''}
                                </div>
                              </>
                            ) : (
                              <span className="text-[11px] font-semibold text-brand-700 dark:text-brand-300">
                                Vedi sito
                              </span>
                            )}
                          </div>
                        </a>
                      );
                    })}
                  </div>
                </details>
              )}
            </section>
          )}

          {/* Collapsible Guida Bolletta Luce */}
          <details className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span>La tua bolletta luce in parole semplici</span>
            </summary>
            <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div>
                <strong className="text-sky-700 dark:text-sky-300">1. PUN vs Fisso:</strong> Il
                PUN varia ogni mese; con una tariffa fissa blocchi il prezzo energia 12–24 mesi.
              </div>
              <div>
                <strong className="text-emerald-700 dark:text-emerald-300">2. Costi Fissi:</strong>{' '}
                Anche a 0 kWh paghi 24,35 €/mese (fornitore + rete 6 kW) + 9,00 €/mese Canone TV.
              </div>
              <div>
                <strong className="text-indigo-700 dark:text-indigo-300">3. Fissi ARERA:</strong>{' '}
                Canone TV e oneri di rete 6 kW restano identici con qualsiasi operatore.
              </div>
            </div>
          </details>
        </div>
      )}

      {utilityTab === 'acqua' && (
        <div className="space-y-4">
          {!readOnly && waterBillsCount > 0 && (
            <button
              type="button"
              disabled={repairingWaterPeriods}
              onClick={() => void onRepairWaterPeriods()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-cyan-800 dark:text-cyan-200 bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-500/30 rounded-2xl disabled:opacity-50"
            >
              {repairingWaterPeriods ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>Analizza periodi dai PDF archiviati</span>
            </button>
          )}

          {sortedWaterBills.length > 0 ? (
            <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
              {sortedWaterBills.map((w) => {
                const fileKey = w.pdfFileKey || getWaterBillFileKey(w.invoiceNumber);
                const hasPdf = Boolean(vaultMeta[fileKey]);
                const rawP = normalizeCleanPeriodLabel(
                  w.period,
                  w.issueDate,
                  w.year,
                  vaultMeta[fileKey]?.fileName
                );
                const display = formatWaterBillDisplay(
                  w,
                  vaultMeta[fileKey]?.fileName,
                  billPeriodDuplicates.water.get(rawP) || 1
                );
                const mobileTitle = formatWaterBillDisplay(
                  w,
                  vaultMeta[fileKey]?.fileName,
                  1
                ).cleanPeriod;
                const sharePayload = buildWaterBillSharePayload(w);
                const sheetSubtitle = [
                  `#${w.invoiceNumber}`,
                  w.issueDate,
                  w.fixedCostEur > 0
                    ? `Quota fissa incl. ${w.fixedCostEur.toFixed(2).replace('.', ',')} €`
                    : '',
                ]
                  .filter(Boolean)
                  .join(' · ');
                const actionTarget: MobileBillActionTarget = {
                  kind: 'acqua',
                  title: display.title,
                  subtitle: sheetSubtitle,
                  amountLabel: `${w.totalPaid.toFixed(2).replace('.', ',')} €`,
                  fileKey,
                  hasPdf,
                  canDelete: canDeleteWaterBill,
                  sharePayload,
                  bill: w,
                };
                return renderMobileBillCardRow({
                  keyId: `water-${w.id || w.invoiceNumber}`,
                  kind: 'acqua',
                  title: mobileTitle,
                  subtitle: `${w.cubicMeters.toFixed(1).replace('.', ',')} m³ · ${w.issueDate}`,
                  amountText: `${w.totalPaid.toFixed(2).replace('.', ',')} €`,
                  hasPdf,
                  fileKey,
                  actionTarget,
                });
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessuna bolletta acqua trovata per i filtri selezionati.
            </div>
          )}

          <WaterBillExplainerCard defaultOpen compact />

          <details className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>Contratto Acqua AcegasApsAmga</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">3040787553</span>
            </summary>
            <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Fornitura Padova · Cliente <span className="font-mono">1014119052</span> · Contatore{' '}
              <span className="font-mono">365230000000152556</span> · Addebito diretto ING. Prossima
              bolletta prevista: <strong>15/03/2027</strong> (autolettura 28/02 – 05/03/2027).
            </p>
          </details>
        </div>
      )}

      {utilityTab === 'tari' && (
        <div className="space-y-4">
          {!readOnly && tariBillsCount > 0 && (
            <button
              type="button"
              disabled={repairingTariNotices}
              onClick={() => void onRepairTariNotices()}
              className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-indigo-800 dark:text-indigo-200 bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-2xl disabled:opacity-50"
            >
              {repairingTariNotices ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>Analizza avvisi dai PDF archiviati</span>
            </button>
          )}

          {sortedTariBills.length > 0 ? (
            <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
              {sortedTariBills.map((t) => {
                const fileKey = t.pdfFileKey || getTariBillFileKey(t.noticeNumber);
                const hasPdf = Boolean(vaultMeta[fileKey]);
                const rawP = formatTariBillDisplay(t, 1).cleanPeriod;
                const display = formatTariBillDisplay(
                  t,
                  billPeriodDuplicates.tari.get(rawP) || 1
                );
                const sharePayload = buildTariBillSharePayload(t);
                const actionTarget: MobileBillActionTarget = {
                  kind: 'tari',
                  title: display.title,
                  subtitle: `Avviso #${t.noticeNumber} · Scad. ${t.dueDate}`,
                  amountLabel: `${t.totalPaid.toFixed(2).replace('.', ',')} €`,
                  fileKey,
                  hasPdf,
                  canDelete: canDeleteTariBill,
                  sharePayload,
                  bill: t,
                };
                return renderMobileBillCardRow({
                  keyId: `tari-${t.id || t.noticeNumber}`,
                  kind: 'tari',
                  title: rawP,
                  subtitle: `Scad. ${t.dueDate}`,
                  amountText: `${t.totalPaid.toFixed(2).replace('.', ',')} €`,
                  hasPdf,
                  fileKey,
                  actionTarget,
                  tariBill: t,
                });
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun avviso TARI trovato.
            </div>
          )}
        </div>
      )}

      {utilityTab === 'gse' && (
        <div className="space-y-4">
          {sortedGsePayments.length > 0 ? (
            <div className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
              {sortedGsePayments.map((p) => {
                const hasAtt = Boolean(p.attachmentFileKey && vaultMeta[p.attachmentFileKey]);
                const mk = p.paymentDate.slice(3) || String(p.year);
                const display = formatGsePaymentDisplay(
                  p,
                  billPeriodDuplicates.gse.get(mk) || 1
                );
                const gsePeriodBody = formatCleanGsePeriod(p, false)
                  .replace(/^(?:Acconto|Conguaglio|Bonifico)\s+/i, '')
                  .trim();
                const gseTypeShort = formatGsePaymentTypeLabel(p.paymentType).replace(' GSE', '');
                const mobileTitle = gsePeriodBody
                  ? `${gseTypeShort} ${gsePeriodBody}`
                  : formatGsePaymentTypeLabel(p.paymentType);
                const sharePayload = buildGseSharePayload(p, display.title);
                const subtitle = `${p.paymentDate}${p.reference ? ` · #${p.reference}` : ''}`;
                const actionTarget: MobileBillActionTarget = {
                  kind: 'gse',
                  title: display.title,
                  subtitle,
                  amountLabel: `+${p.amountEur.toFixed(2).replace('.', ',')} €`,
                  fileKey: p.attachmentFileKey || '',
                  hasPdf: hasAtt,
                  canDelete: canDeleteGsePayment,
                  sharePayload,
                  payment: p,
                };
                return renderMobileBillCardRow({
                  keyId: `gse-${p.id}`,
                  kind: 'gse',
                  title: mobileTitle,
                  subtitle: p.paymentDate,
                  amountText: `+${p.amountEur.toFixed(2).replace('.', ',')} €`,
                  hasPdf: hasAtt,
                  fileKey: p.attachmentFileKey || '',
                  actionTarget,
                });
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/75 px-4 py-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nessun bonifico GSE registrato.
            </div>
          )}

          <details className="bg-white dark:bg-slate-900/85 border border-slate-200/90 dark:border-slate-800 rounded-2xl px-4 py-3 text-xs">
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-2">
              <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>Impianto Huawei SUN2000-4KTL-L1 (4 kW) &amp; SSP</span>
            </summary>
            <p className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Con lo Scambio sul Posto (SSP) il GSE eroga in genere 2 acconti semestrali (giugno e
              novembre) e 1 conguaglio annuale (maggio/giugno dell&apos;anno successivo).
            </p>
          </details>
        </div>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
      {pickerSheetPortalNode && typeof document !== 'undefined'
        ? createPortal(pickerSheetPortalNode, document.body)
        : null}
    </div>
  );
}
