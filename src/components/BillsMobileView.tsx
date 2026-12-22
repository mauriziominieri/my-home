import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Download,
  Droplets,
  ExternalLink,
  Eye,
  FileCheck2,
  FileUp,
  GripVertical,
  HelpCircle,
  Layers,
  LayoutGrid,
  List,
  Loader2,
  Mail,
  MoreHorizontal,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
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
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { ReorderableDragState } from '../hooks/useReorderableSections';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import {
  BillIngestionScope,
  WaterBillExplainerCard,
} from './BillIngestionGuide';
import { SwipeableSheet } from './SwipeableSheet';
import { SortState } from './SortableHeader';
import {
  AllBillsSortKey,
  GroupedUtilityId,
  MobileBillActionTarget,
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

type MobileBillsLayoutMode = 'grid' | 'list';
type BillsArtKind = 'net' | 'gse' | 'luce' | 'acqua' | 'tari' | 'kwh' | 'mc' | 'status';

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const CARD_SURFACE_CYAN =
  'border-cyan-400/75 dark:border-cyan-400/45 bg-gradient-to-b from-cyan-50/90 to-cyan-100/45 dark:from-cyan-950/40 dark:to-cyan-900/45 shadow-[0_5px_14px_-3px_rgba(6,182,212,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(103,232,249,0.14)]';

const CARD_SURFACE_INDIGO =
  'border-indigo-400/75 dark:border-indigo-400/45 bg-gradient-to-b from-indigo-50/90 to-indigo-100/45 dark:from-indigo-950/40 dark:to-indigo-900/45 shadow-[0_5px_14px_-3px_rgba(99,102,241,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(165,180,252,0.14)]';

const CARD_SURFACE_ROSE =
  'border-rose-400/80 dark:border-rose-400/45 bg-gradient-to-b from-rose-50/90 to-rose-100/45 dark:from-rose-950/40 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]';

const BillsMetricArt = React.memo(function BillsMetricArt({
  kind,
  warn = false,
  className = 'w-11 h-11',
}: {
  kind: BillsArtKind;
  warn?: boolean;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'net':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M12.5 19.5 L20 12.8 L27.5 19.5 V26.5 H12.5 Z"
              fill="#34d399"
              stroke="#047857"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <rect x="17.5" y="21" width="5" height="5.5" rx="1" fill="#ecfdf5" />
          </>
        );
      case 'gse':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <circle cx="20" cy="20" r="5.5" fill="#f59e0b" stroke="#b45309" strokeWidth="1.2" />
            <g stroke="#b45309" strokeWidth="1.6" strokeLinecap="round">
              <line x1="20" y1="10.2" x2="20" y2="12.2" />
              <line x1="20" y1="27.8" x2="20" y2="29.8" />
              <line x1="10.2" y1="20" x2="12.2" y2="20" />
              <line x1="27.8" y1="20" x2="29.8" y2="20" />
              <line x1="13.1" y1="13.1" x2="14.6" y2="14.6" />
              <line x1="25.4" y1="25.4" x2="26.9" y2="26.9" />
              <line x1="26.9" y1="13.1" x2="25.4" y2="14.6" />
              <line x1="14.6" y1="25.4" x2="13.1" y2="26.9" />
            </g>
          </>
        );
      case 'luce':
      case 'kwh':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <path
              d="M21.8 10.5 L14 21.2 H19.6 L18 29.8 L26 18.4 H20.2 Z"
              fill="#0ea5e9"
              stroke="#0369a1"
              strokeWidth="1.1"
              strokeLinejoin="round"
            />
          </>
        );
      case 'acqua':
      case 'mc':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#cffafe" stroke="#0891b2" strokeWidth="1.3" />
            <path
              d="M20 11.4 C22.8 15.2 25.4 18.3 25.4 21.3 C25.4 24.6 23 27 20 27 C17 27 14.6 24.6 14.6 21.3 C14.6 18.3 17.2 15.2 20 11.4 Z"
              fill="#06b6d4"
              stroke="#0e7490"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M17.8 21.8 C18 23.2 18.9 24.1 20.3 24.3"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        );
      case 'tari':
        return (
          <>
            <circle
              cx="20"
              cy="20"
              r="12.5"
              fill={warn ? '#ffe4e6' : '#e0e7ff'}
              stroke={warn ? '#e11d48' : '#4f46e5'}
              strokeWidth="1.3"
            />
            <rect
              x="14"
              y="12.5"
              width="12"
              height="15"
              rx="2"
              fill={warn ? '#fda4af' : '#818cf8'}
              stroke={warn ? '#be123c' : '#3730a3'}
              strokeWidth="1.2"
            />
            <g stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round">
              <line x1="16.8" y1="16.8" x2="23.2" y2="16.8" />
              <line x1="16.8" y1="20.2" x2="23.2" y2="20.2" />
              <line x1="16.8" y1="23.6" x2="20.8" y2="23.6" />
            </g>
          </>
        );
      case 'status':
      default:
        return warn ? (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ffe4e6" stroke="#e11d48" strokeWidth="1.3" />
            <path
              d="M20 12.8 V21.2"
              stroke="#be123c"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="20" cy="25.5" r="1.5" fill="#be123c" />
          </>
        ) : (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M14.8 20.2 L18.4 23.8 L25.6 16.4"
              fill="none"
              stroke="#047857"
              strokeWidth="2.4"
              strokeLinecap="round"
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

interface BillKpiCardConfig {
  id: string;
  art: BillsArtKind;
  warn?: boolean;
  cornerLabel: string;
  cornerClass: string;
  title: string;
  value: string;
  unit?: string;
  sub: string;
  surfaceClass: string;
  targetTab?: UtilityTab;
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
  const [activeSheet, setActiveSheet] = useState<'filter' | 'add' | 'section' | null>(null);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [layoutMode, setLayoutMode] = useState<MobileBillsLayoutMode>(
    () => getAppSettings().billsMobileLayout
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().billsMobileShowKpis
  );
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  const [showGuides, setShowGuides] = useState<boolean>(
    () => getAppSettings().billsMobileShowGuides
  );
  const showGuidesRef = useRef(showGuides);
  showGuidesRef.current = showGuides;

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.billsMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.billsMobileLayout);
      }
      if (nextSettings.billsMobileShowKpis !== showKpisRef.current) {
        setShowKpis(nextSettings.billsMobileShowKpis);
      }
      if (nextSettings.billsMobileShowGuides !== showGuidesRef.current) {
        setShowGuides(nextSettings.billsMobileShowGuides);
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

  // Long-press haptics on mobile bill rows
  const longPressTimerRef = useRef<number | null>(null);
  const holdVisualTimerRef = useRef<number | null>(null);
  const popResetTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const longPressFiredAtRef = useRef<number>(0);
  const [holdingKey, setHoldingKey] = useState<string | null>(null);
  const [popKey, setPopKey] = useState<string | null>(null);

  function changeLayoutMode(next: MobileBillsLayoutMode) {
    triggerHaptic('selection');
    setLayoutMode(next);
    if (getAppSettings().billsMobileLayout !== next) {
      updateAppSettings({ billsMobileLayout: next });
    }
  }

  function toggleShowKpis() {
    triggerHaptic('selection');
    const next = !showKpisRef.current;
    setShowKpis(next);
    if (getAppSettings().billsMobileShowKpis !== next) {
      updateAppSettings({ billsMobileShowKpis: next });
    }
  }

  function toggleShowGuides() {
    triggerHaptic('selection');
    const next = !showGuidesRef.current;
    setShowGuides(next);
    if (getAppSettings().billsMobileShowGuides !== next) {
      updateAppSettings({ billsMobileShowGuides: next });
    }
  }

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

  useEffect(() => {
    if (!drawerOpen || typeof document === 'undefined') return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  // Android back button support for drawer & picker/settings sheets
  const overlayOpen = Boolean(drawerOpen || activeSheet);
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeBillsMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeBillsMobileOverlay) {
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
      if (activeSheet) {
        setActiveSheet(null);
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
  }, [overlayOpen, activeSheet, drawerOpen]);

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

  const renderKindIconTile = (
    kind: 'luce' | 'acqua' | 'tari' | 'gse',
    warn = false
  ) => {
    switch (kind) {
      case 'luce':
        return (
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500/18 to-sky-400/10 dark:from-sky-400/25 dark:to-sky-500/12 border border-sky-300/70 dark:border-sky-400/35 flex items-center justify-center shrink-0">
            <Zap className="w-[18px] h-[18px] text-sky-700 dark:text-sky-300" />
          </div>
        );
      case 'acqua':
        return (
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/18 to-cyan-400/10 dark:from-cyan-400/25 dark:to-cyan-500/12 border border-cyan-300/70 dark:border-cyan-400/35 flex items-center justify-center shrink-0">
            <Droplets className="w-[18px] h-[18px] text-cyan-700 dark:text-cyan-300" />
          </div>
        );
      case 'tari':
        return (
          <div
            className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
              warn
                ? 'bg-gradient-to-br from-rose-500/20 to-rose-400/10 dark:from-rose-400/25 dark:to-rose-500/12 border-rose-300/80 dark:border-rose-400/40'
                : 'bg-gradient-to-br from-indigo-500/18 to-sky-400/10 dark:from-indigo-400/25 dark:to-sky-500/12 border-indigo-300/70 dark:border-indigo-400/35'
            }`}
          >
            <Receipt
              className={`w-[18px] h-[18px] ${
                warn
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-indigo-700 dark:text-indigo-300'
              }`}
            />
          </div>
        );
      case 'gse':
        return (
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500/18 to-emerald-400/10 dark:from-emerald-400/25 dark:to-emerald-500/12 border border-emerald-300/70 dark:border-emerald-400/35 flex items-center justify-center shrink-0">
            <Sun className="w-[18px] h-[18px] text-emerald-700 dark:text-emerald-300" />
          </div>
        );
    }
  };

  const getSectionHeaderTone = (
    kind: 'luce' | 'acqua' | 'tari' | 'gse' | 'all',
    hasWarn = false
  ) => {
    if (kind === 'luce') {
      return {
        border: 'border-sky-200/75 dark:border-sky-500/20',
        text: 'text-sky-700 dark:text-sky-300',
        icon: 'text-sky-700/80 dark:text-sky-300/80',
      };
    }
    if (kind === 'acqua') {
      return {
        border: 'border-cyan-200/75 dark:border-cyan-500/20',
        text: 'text-cyan-700 dark:text-cyan-300',
        icon: 'text-cyan-700/80 dark:text-cyan-300/80',
      };
    }
    if (kind === 'tari') {
      return hasWarn
        ? {
            border: 'border-rose-200/80 dark:border-rose-500/25',
            text: 'text-rose-700 dark:text-rose-300',
            icon: 'text-rose-700/80 dark:text-rose-300/80',
          }
        : {
            border: 'border-indigo-200/75 dark:border-indigo-500/20',
            text: 'text-indigo-700 dark:text-indigo-300',
            icon: 'text-indigo-700/80 dark:text-indigo-300/80',
          };
    }
    if (kind === 'gse') {
      return {
        border: 'border-emerald-200/75 dark:border-emerald-500/20',
        text: 'text-emerald-700 dark:text-emerald-300',
        icon: 'text-emerald-700/80 dark:text-emerald-300/80',
      };
    }
    return {
      border: 'border-slate-200/90 dark:border-spesa-border',
      text: 'text-slate-600 dark:text-stone-300',
      icon: 'text-slate-500 dark:text-stone-400',
    };
  };

  const renderSectionHeader = (params: {
    kind: 'luce' | 'acqua' | 'tari' | 'gse' | 'all';
    label: string;
    count: number;
    totalText?: string;
    hasWarn?: boolean;
    collapsible?: boolean;
    collapsed?: boolean;
    showGrip?: boolean;
    onClick?: () => void;
    holdProps?: Record<string, unknown>;
  }) => {
    const tone = getSectionHeaderTone(params.kind, params.hasWarn);
    const content = (
      <>
        <span className="flex items-center gap-1.5 min-w-0">
          {params.showGrip && (
            <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
          )}
          <span
            className={`text-[12.5px] font-bold uppercase tracking-wide tabular-nums truncate ${tone.text}`}
          >
            {params.label} ({params.count})
          </span>
        </span>
        <span className="flex items-center gap-2 shrink-0">
          {params.totalText && (
            <span className="font-mono text-[11.5px] font-medium text-slate-500 dark:text-stone-400 tabular-nums">
              {params.totalText}
            </span>
          )}
          {params.collapsible &&
            (params.collapsed ? (
              <ChevronDown className={`w-4 h-4 shrink-0 ${tone.icon}`} />
            ) : (
              <ChevronUp className={`w-4 h-4 shrink-0 ${tone.icon}`} />
            ))}
        </span>
      </>
    );

    if (params.collapsible || params.onClick) {
      return (
        <button
          type="button"
          {...(params.holdProps || {})}
          aria-expanded={params.collapsible ? !params.collapsed : undefined}
          onClick={params.onClick}
          className={`w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b ${tone.border} hover:opacity-80 transition-opacity active:opacity-65 cursor-pointer select-none [-webkit-touch-callout:none]`}
        >
          {content}
        </button>
      );
    }

    return (
      <div
        className={`w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b ${tone.border}`}
      >
        {content}
      </div>
    );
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

  const activeSettingsOrFilterBadgeCount =
    (activeYearForTab !== 'all' ? 1 : 0) +
    (utilityTab === 'luce' && selectedBillSupplier !== 'all' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const sectionSwitcherButtonClass = useMemo(() => {
    switch (utilityTab) {
      case 'luce':
        return 'border-sky-300/85 dark:border-sky-500/40 bg-sky-50/90 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200';
      case 'acqua':
        return 'border-cyan-300/85 dark:border-cyan-500/40 bg-cyan-50/90 dark:bg-cyan-500/15 text-cyan-800 dark:text-cyan-200';
      case 'tari':
        return globalTariUnpaidCount > 0
          ? 'border-rose-300/85 dark:border-rose-500/40 bg-rose-50/90 dark:bg-rose-500/15 text-rose-800 dark:text-rose-200'
          : 'border-indigo-300/85 dark:border-indigo-500/40 bg-indigo-50/90 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-200';
      case 'gse':
      case 'tutte':
      default:
        return 'border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200';
    }
  }, [utilityTab, globalTariUnpaidCount]);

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

  const drawerLiveResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return unifiedOverviewBills.slice(0, 8);
  }, [searchQuery, unifiedOverviewBills]);

  const heroKpiCards = useMemo<BillKpiCardConfig[]>(() => {
    switch (utilityTab) {
      case 'luce':
        if (sortedElecBills.length === 0) return [];
        return [
          {
            id: 'luce-tot',
            art: 'luce',
            cornerLabel: selectedBillYear === 'all' ? `${sortedElecBills.length} fatture` : `${selectedBillYear}`,
            cornerClass:
              'border-sky-400/45 dark:border-sky-400/35 bg-sky-500/18 text-sky-800 dark:text-sky-200',
            title: 'Totale Luce',
            value: billsTotals.total.toFixed(2).replace('.', ','),
            unit: '€',
            sub: `Solo luce ${billsTotals.elec.toFixed(0)} € · TV ${billsTotals.tv.toFixed(0)} €`,
            surfaceClass: CARD_SURFACE_SKY,
          },
          {
            id: 'luce-kwh',
            art: 'kwh',
            cornerLabel: 'Consumi',
            cornerClass:
              'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
            title: 'Consumi & Media',
            value: `${billsTotals.kwh}`,
            unit: 'kWh',
            sub: `${billsTotals.avgElecPerKwh.toFixed(2).replace('.', ',')} €/kWh reale`,
            surfaceClass: CARD_SURFACE_EMERALD,
          },
        ];
      case 'acqua':
        if (sortedWaterBills.length === 0) return [];
        return [
          {
            id: 'acqua-tot',
            art: 'acqua',
            cornerLabel: `${sortedWaterBills.length} bollette`,
            cornerClass:
              'border-cyan-400/45 dark:border-cyan-400/35 bg-cyan-500/18 text-cyan-800 dark:text-cyan-200',
            title: 'Totale Acqua',
            value: waterTotals.total.toFixed(2).replace('.', ','),
            unit: '€',
            sub: selectedWaterYear === 'all' ? 'Tutti gli anni' : `Anno ${selectedWaterYear}`,
            surfaceClass: CARD_SURFACE_CYAN,
          },
          {
            id: 'acqua-mc',
            art: 'mc',
            cornerLabel: 'Fatturato',
            cornerClass:
              'border-sky-400/45 dark:border-sky-400/35 bg-sky-500/18 text-sky-800 dark:text-sky-200',
            title: 'Consumo Acqua',
            value: waterTotals.mc.toFixed(1).replace('.', ','),
            unit: 'm³',
            sub:
              waterTotals.avgPerMc > 0
                ? `${waterTotals.avgPerMc.toFixed(2).replace('.', ',')} €/m³ reale`
                : 'Media n.d.',
            surfaceClass: CARD_SURFACE_NEUTRAL,
          },
        ];
      case 'tari':
        if (sortedTariBills.length === 0) return [];
        return [
          {
            id: 'tari-tot',
            art: 'tari',
            cornerLabel: `${sortedTariBills.length} avvisi`,
            cornerClass:
              'border-indigo-400/45 dark:border-indigo-400/35 bg-indigo-500/18 text-indigo-800 dark:text-indigo-200',
            title: 'Totale TARI',
            value: tariTotals.total.toFixed(2).replace('.', ','),
            unit: '€',
            sub: selectedTariYear === 'all' ? 'Comune di Padova' : `Anno ${selectedTariYear}`,
            surfaceClass: CARD_SURFACE_INDIGO,
          },
          {
            id: 'tari-status',
            art: 'status',
            warn: tariTotals.unpaidCount > 0,
            cornerLabel: tariTotals.unpaidCount > 0 ? 'Attenzione' : 'In regola',
            cornerClass:
              tariTotals.unpaidCount > 0
                ? 'border-rose-400/45 dark:border-rose-400/35 bg-rose-500/18 text-rose-800 dark:text-rose-200'
                : 'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
            title: 'Stato Pagamenti',
            value:
              tariTotals.unpaidCount > 0
                ? `${tariTotals.unpaidCount}`
                : 'Pagato',
            unit: tariTotals.unpaidCount > 0 ? 'da pagare' : undefined,
            sub: 'Tocca stato riga per aggiornare',
            surfaceClass: tariTotals.unpaidCount > 0 ? CARD_SURFACE_ROSE : CARD_SURFACE_EMERALD,
          },
        ];
      case 'gse':
        return [
          {
            id: 'gse-tot',
            art: 'gse',
            cornerLabel: `${gseTotals.count} bonifici`,
            cornerClass:
              'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
            title: 'Incassato GSE',
            value: `+${gseTotals.total.toFixed(2).replace('.', ',')}`,
            unit: '€',
            sub: selectedGseYear === 'all' ? 'Scambio sul Posto' : `Anno ${selectedGseYear}`,
            surfaceClass: CARD_SURFACE_EMERALD,
          },
          {
            id: 'gse-avg',
            art: 'net',
            cornerLabel: 'Media',
            cornerClass:
              'border-slate-300/70 dark:border-spesa-border-strong bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300',
            title: 'Media Accredito',
            value: gseTotals.count > 0 ? gseTotals.avg.toFixed(2).replace('.', ',') : '—',
            unit: gseTotals.count > 0 ? '€' : undefined,
            sub: gseTotals.latest
              ? `Ultimo ${gseTotals.latest.paymentDate}`
              : 'Nessuno registrato',
            surfaceClass: CARD_SURFACE_NEUTRAL,
          },
        ];
      case 'tutte':
      default:
        return [
          {
            id: 'all-net',
            art: 'net',
            cornerLabel: allBillsYear === 'all' ? 'Netto' : allBillsYear,
            cornerClass:
              'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
            title: 'Spesa Netta Casa',
            value: overviewTotals.net.toFixed(2).replace('.', ','),
            unit: '€',
            sub: `Uscite ${overviewTotals.expenses.toFixed(0)} € · ${overviewTotals.count} v.`,
            surfaceClass: CARD_SURFACE_NEUTRAL,
          },
          {
            id: 'all-gse',
            art: 'gse',
            cornerLabel: `${gsePaymentsCount} GSE`,
            cornerClass:
              'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
            title: 'Rimborsi GSE',
            value: `+${overviewTotals.credits.toFixed(2).replace('.', ',')}`,
            unit: '€',
            sub: allBillsYear === 'all' ? 'Totale SSP accrediti' : `Anno ${allBillsYear}`,
            surfaceClass: CARD_SURFACE_EMERALD,
            targetTab: 'gse',
          },
          {
            id: 'all-luce',
            art: 'luce',
            cornerLabel: `${billsCount} Luce`,
            cornerClass:
              'border-sky-400/45 dark:border-sky-400/35 bg-sky-500/18 text-sky-800 dark:text-sky-200',
            title: 'Bollette Luce',
            value: billsTotals.total.toFixed(0),
            unit: '€',
            sub: `${billsTotals.kwh} kWh · ${billsTotals.avgElecPerKwh.toFixed(2).replace('.', ',')} €/kWh`,
            surfaceClass: CARD_SURFACE_SKY,
            targetTab: 'luce',
          },
          {
            id: 'all-acqua-tari',
            art: globalTariUnpaidCount > 0 ? 'tari' : 'acqua',
            warn: globalTariUnpaidCount > 0,
            cornerLabel:
              globalTariUnpaidCount > 0
                ? `${globalTariUnpaidCount} TARI da pag.`
                : 'Acqua + TARI',
            cornerClass:
              globalTariUnpaidCount > 0
                ? 'border-rose-400/45 dark:border-rose-400/35 bg-rose-500/18 text-rose-800 dark:text-rose-200'
                : 'border-cyan-400/45 dark:border-cyan-400/35 bg-cyan-500/18 text-cyan-800 dark:text-cyan-200',
            title: 'Acqua & TARI',
            value: (waterTotals.total + tariTotals.total).toFixed(0),
            unit: '€',
            sub: `Acqua ${waterTotals.total.toFixed(0)}€ · TARI ${tariTotals.total.toFixed(0)}€`,
            surfaceClass: globalTariUnpaidCount > 0 ? CARD_SURFACE_ROSE : CARD_SURFACE_CYAN,
            targetTab: globalTariUnpaidCount > 0 ? 'tari' : 'acqua',
          },
        ];
    }
  }, [
    utilityTab,
    sortedElecBills.length,
    selectedBillYear,
    billsTotals,
    sortedWaterBills.length,
    waterTotals,
    selectedWaterYear,
    sortedTariBills.length,
    tariTotals,
    selectedTariYear,
    gseTotals,
    selectedGseYear,
    allBillsYear,
    overviewTotals,
    gsePaymentsCount,
    billsCount,
    globalTariUnpaidCount,
  ]);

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
  }) => {
    const itemKey = `mbill_${params.keyId}`;
    const isUnpaidTari = Boolean(params.tariBill && !params.tariBill.paid);
    const isPaidTari = Boolean(params.tariBill && params.tariBill.paid);

    const cardSurfaceClass = isUnpaidTari
      ? 'border-rose-300/90 dark:border-rose-500/45 bg-gradient-to-b from-rose-50/75 via-white to-white dark:from-rose-950/40 dark:via-spesa-card/95 dark:to-spesa-card/95'
      : params.kind === 'gse'
        ? 'border-emerald-300/65 dark:border-emerald-500/30 bg-gradient-to-b from-emerald-50/55 via-white to-white dark:from-emerald-950/25 dark:via-spesa-card/95 dark:to-spesa-card/95'
        : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95';

    const cornerLabel = isUnpaidTari
      ? 'Da pagare'
      : isPaidTari
        ? 'Pagato'
        : params.kind === 'luce'
          ? 'Luce'
          : params.kind === 'acqua'
            ? 'Acqua'
            : params.kind === 'tari'
              ? 'TARI'
              : 'GSE';

    const cornerClass = isUnpaidTari
      ? 'bg-gradient-to-br from-rose-500 to-rose-600 text-white border-rose-600/35'
      : isPaidTari
        ? 'bg-emerald-600/90 dark:bg-emerald-500/85 text-white dark:text-stone-950 border-emerald-600/30'
        : params.kind === 'luce'
          ? 'bg-sky-50/90 dark:bg-sky-500/18 text-sky-800 dark:text-sky-200 border-sky-200/90 dark:border-sky-400/30'
          : params.kind === 'acqua'
            ? 'bg-cyan-50/90 dark:bg-cyan-500/18 text-cyan-800 dark:text-cyan-200 border-cyan-200/90 dark:border-cyan-400/30'
            : params.kind === 'tari'
              ? 'bg-indigo-50/90 dark:bg-indigo-500/18 text-indigo-800 dark:text-indigo-200 border-indigo-200/90 dark:border-indigo-400/30'
              : 'bg-emerald-50/90 dark:bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-400/30';

    if (layoutMode === 'grid') {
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
          className={`relative h-full flex flex-col justify-between rounded-2xl border overflow-hidden transition-all duration-200 shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.48),0_1px_3px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] active:scale-[0.97] cursor-pointer px-3 pt-8 pb-3 gap-2.5 ${cardSurfaceClass} ${getHapticCardClass(
            itemKey
          )}`}
        >
          {renderHoldProgressBar(itemKey)}

          <span
            className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[70%] truncate px-2 py-1 rounded-br-xl border-b border-r text-[9px] font-bold uppercase tracking-wider leading-none ${cornerClass}`}
          >
            {cornerLabel}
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
            className="absolute top-1.5 right-1.5 z-10 w-7 h-7 rounded-lg border border-slate-200/80 dark:border-spesa-border bg-slate-50/90 dark:bg-spesa-subtle/75 text-slate-500 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center active:scale-[0.92] transition-all"
          >
            <MoreHorizontal className="w-3.5 h-3.5" />
          </button>

          <div className="flex flex-col items-center text-center gap-1.5 min-w-0">
            {renderKindIconTile(params.kind, isUnpaidTari)}
            <div className="w-full space-y-0.5 min-w-0">
              <div className="text-[13px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-tight line-clamp-2 break-words">
                {params.title}
              </div>
              <div className="text-[10.5px] text-slate-500 dark:text-stone-400 font-medium tabular-nums truncate">
                {params.subtitle}
              </div>
            </div>
          </div>

          <div className="w-full pt-2 border-t border-slate-100/90 dark:border-spesa-border/70 flex flex-col items-center gap-1 text-center">
            <span
              className={`font-mono text-[15px] font-bold tabular-nums leading-none ${
                params.kind === 'gse'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : isUnpaidTari
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-slate-900 dark:text-stone-100'
              }`}
            >
              {params.amountText}
            </span>

            {params.tariBill ? (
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
                className={`inline-flex items-center gap-1 text-[10.5px] font-semibold transition-colors ${
                  params.tariBill.paid
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                <CheckCircle2 className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {params.tariBill.paid ? 'Non pagato' : 'Segna pagato'}
                </span>
              </button>
            ) : params.kind === 'gse' ? (
              params.hasPdf ? (
                <span className="inline-flex items-center gap-1 text-[10.5px] text-emerald-700 dark:text-emerald-300 font-semibold">
                  <FileCheck2 className="w-3 h-3 shrink-0" />
                  <span>Contabile</span>
                </span>
              ) : (
                <span className="text-[10.5px] text-slate-400 dark:text-stone-500">
                  Senza allegato
                </span>
              )
            ) : (
              !readOnly &&
              vaultMetaLoaded &&
              !params.hasPdf && (
                <button
                  type="button"
                  data-no-longpress="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    onAttachPdf(params.fileKey);
                  }}
                  className="inline-flex items-center gap-1 text-[10.5px] text-amber-600 dark:text-amber-400 font-semibold"
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Allega PDF</span>
                </button>
              )
            )}
          </div>
        </article>
      );
    }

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
        className={`relative flex flex-col rounded-2xl border overflow-hidden transition-all duration-200 shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.48),0_1px_3px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] active:scale-[0.99] cursor-pointer ${cardSurfaceClass} ${getHapticCardClass(
          itemKey
        )}`}
      >
        {renderHoldProgressBar(itemKey)}

        {/* Signature Promemoria corner ribbon tag */}
        <span
          className={`pointer-events-none absolute top-0 left-0 z-10 px-2.5 py-1 rounded-br-xl border-b border-r text-[9.5px] font-bold uppercase tracking-wider leading-none ${cornerClass}`}
        >
          {cornerLabel}
        </span>

        <div className="px-3.5 pt-7 pb-3.5 flex items-center gap-3">
          {renderKindIconTile(params.kind, isUnpaidTari)}

          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-snug break-words">
              {params.title}
            </div>
            <div className="text-[12px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-stone-400 font-medium tabular-nums">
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
                    <span>{params.tariBill.paid ? 'Segna non pagato' : 'Segna pagato'}</span>
                  </button>
                </>
              )}

              {params.kind === 'gse' ? (
                <>
                  <span aria-hidden="true">·</span>
                  {params.hasPdf ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-semibold">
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

          <div className="flex flex-col items-end gap-1 shrink-0 -mr-1">
            <span
              className={`font-mono text-[15px] font-bold tabular-nums leading-tight ${
                params.kind === 'gse'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : isUnpaidTari
                    ? 'text-rose-700 dark:text-rose-300'
                    : 'text-slate-900 dark:text-stone-100'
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
              className="w-8 h-8 rounded-lg border border-slate-200/80 dark:border-spesa-border bg-slate-50/90 dark:bg-spesa-subtle/70 text-slate-500 dark:text-stone-300 hover:bg-slate-100 dark:hover:bg-spesa-control inline-flex items-center justify-center active:scale-[0.94] transition-all"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  if (!isMobileViewport) {
    return null;
  }

  // ==================== PORTALED PICKER / SETTINGS SHEETS (z-[80]) ====================
  const pickerSheetPortalNode = activeSheet ? (
    <SwipeableSheet
      mobileBreakpoint="md"
      onDismiss={() => setActiveSheet(null)}
      backdropClassName="fixed inset-0 z-[80] md:hidden flex items-end bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
      sheetClassName="w-full max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
      ariaLabel={
        activeSheet === 'add'
          ? 'Nuova bolletta o accredito'
          : activeSheet === 'section'
            ? 'Scegli sezione utenza'
            : 'Impostazioni Bollette'
      }
    >
      <div className="pt-3 pb-1 flex justify-center shrink-0">
        <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
      </div>

      <div className="px-4 pb-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {activeSheet === 'add' ? (
            <Plus className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : activeSheet === 'section' ? (
            <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          ) : (
            <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <span className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            {activeSheet === 'add'
              ? 'Aggiungi o sincronizza'
              : activeSheet === 'section'
                ? 'Scegli utenza'
                : 'Impostazioni Bollette'}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activeSheet === 'filter' && hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                resetActiveTabFilters();
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveSheet(null)}
            className="min-h-[44px] px-3 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="p-4 overflow-y-auto overscroll-contain space-y-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {activeSheet === 'section' ? (
          <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
            {(
              [
                {
                  id: 'tutte' as const,
                  label: 'Tutte le bollette',
                  sub: `Netto ${overviewTotals.net.toFixed(0)} €`,
                  count: totalArchiveCount,
                  Icon: Layers,
                  iconTone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                },
                {
                  id: 'luce' as const,
                  label: 'Luce',
                  sub: `${billsTotals.total.toFixed(0)} € · ${billsTotals.kwh} kWh`,
                  count: billsCount,
                  Icon: Zap,
                  iconTone: 'bg-sky-500/15 text-sky-600 dark:text-sky-400',
                },
                {
                  id: 'acqua' as const,
                  label: 'Acqua',
                  sub: `${waterTotals.total.toFixed(0)} € · ${waterTotals.mc.toFixed(1).replace('.', ',')} m³`,
                  count: waterBillsCount,
                  Icon: Droplets,
                  iconTone: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-400',
                },
                {
                  id: 'tari' as const,
                  label: 'TARI',
                  sub:
                    globalTariUnpaidCount > 0
                      ? `${globalTariUnpaidCount} da pagare`
                      : `${tariTotals.total.toFixed(0)} € · In regola`,
                  subWarn: globalTariUnpaidCount > 0,
                  count: tariBillsCount,
                  Icon: Receipt,
                  iconTone:
                    globalTariUnpaidCount > 0
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
                },
                {
                  id: 'gse' as const,
                  label: 'GSE',
                  sub: `+${gseTotals.total.toFixed(0)} € accrediti`,
                  count: gsePaymentsCount,
                  Icon: Sun,
                  iconTone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                },
              ]
            ).map((opt) => {
              const active = utilityTab === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onSelectUtilityTab(opt.id);
                    setActiveSheet(null);
                  }}
                  className={`w-full min-h-[58px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                    active
                      ? 'bg-emerald-50/75 dark:bg-emerald-500/10'
                      : 'active:bg-slate-100 dark:active:bg-spesa-subtle'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${opt.iconTone}`}
                    >
                      <opt.Icon className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {opt.label}
                      </div>
                      <div
                        className={`text-xs tabular-nums truncate ${
                          'subWarn' in opt && opt.subWarn
                            ? 'font-semibold text-rose-600 dark:text-rose-400'
                            : 'text-slate-500 dark:text-stone-400'
                        }`}
                      >
                        {opt.sub}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-stone-400">
                      {opt.count}
                    </span>
                    {active && (
                      <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        ) : activeSheet === 'add' ? (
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
                className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform"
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
                className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-slate-100 dark:bg-spesa-subtle border border-slate-200/70 dark:border-spesa-border text-slate-900 dark:text-stone-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Mail className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">
                      {isGmailConnected
                        ? 'Sincronizza Gmail ora'
                        : 'Collega Gmail e sincronizza'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                      Scansiona subito la INBOX per nuove bollette
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet(null);
                onOpenIngestionGuide(utilityTab);
              }}
              className="w-full min-h-[50px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <HelpCircle className="w-5 h-5 text-brand-600 dark:text-brand-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Come arrivano le bollette</div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    Oggetti email, mittenti e regole di importazione
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
            </button>
          </div>
        ) : (
          <>
            {/* Sezione 1: Riepilogo compatto */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Riepilogo
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border px-3.5 py-3 space-y-2">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-stone-400">
                    Spesa netta casa
                  </span>
                  <span className="font-mono text-lg font-bold tabular-nums text-slate-900 dark:text-stone-50">
                    {overviewTotals.net.toFixed(2).replace('.', ',')} €
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                  <span>{totalArchiveCount} movimenti</span>
                  <span aria-hidden="true">·</span>
                  <span>Uscite {overviewTotals.expenses.toFixed(0)} €</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                    GSE +{overviewTotals.credits.toFixed(0)} €
                  </span>
                  {globalTariUnpaidCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          onSelectUtilityTab('tari');
                          setActiveSheet(null);
                        }}
                        className="font-semibold text-rose-600 dark:text-rose-400"
                      >
                        {globalTariUnpaidCount} TARI da pagare
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Sezione 2: Azioni e guide (spostate dall'alto) */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Azioni e guide
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                {!readOnly && onConnectGmail && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setActiveSheet(null);
                      onConnectGmail();
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                        <Mail className="w-[18px] h-[18px]" />
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          {isGmailConnected
                            ? 'Sincronizza Gmail ora'
                            : 'Collega Gmail e sincronizza'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          Scansiona la INBOX per nuove bollette
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActiveSheet(null);
                    onOpenIngestionGuide(utilityTab);
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <HelpCircle className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Come arrivano le bollette
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Gmail, mittenti e importazione manuale
                      </div>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                </button>

                {!readOnly && waterBillsCount > 0 && (
                  <button
                    type="button"
                    disabled={repairingWaterPeriods}
                    onClick={() => {
                      triggerHaptic('light');
                      void onRepairWaterPeriods();
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-cyan-500/15 text-cyan-600 dark:text-cyan-400 flex items-center justify-center shrink-0">
                        {repairingWaterPeriods ? (
                          <Loader2 className="w-[18px] h-[18px] animate-spin" />
                        ) : (
                          <RefreshCw className="w-[18px] h-[18px]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          Analizza periodi Acqua
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          Riallinea dai PDF archiviati
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                  </button>
                )}

                {!readOnly && tariBillsCount > 0 && (
                  <button
                    type="button"
                    disabled={repairingTariNotices}
                    onClick={() => {
                      triggerHaptic('light');
                      void onRepairTariNotices();
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors disabled:opacity-50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                        {repairingTariNotices ? (
                          <Loader2 className="w-[18px] h-[18px] animate-spin" />
                        ) : (
                          <RefreshCw className="w-[18px] h-[18px]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          Analizza avvisi TARI
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400">
                          Riallinea dai PDF archiviati
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {/* Sezione 3: Visualizzazione (salvata per tutti i dispositivi) */}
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
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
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
                        Riquadri spesa, consumi e GSE sopra la lista
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      showKpis
                        ? 'bg-emerald-600 dark:bg-emerald-500'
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
                    Formato bollette
                  </div>
                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                    role="group"
                    aria-label="Formato bollette"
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

                <button
                  type="button"
                  role="switch"
                  aria-checked={groupAllBills}
                  onClick={() => {
                    triggerHaptic('selection');
                    onToggleGroupAllBills();
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        groupAllBills
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Layers className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Raggruppa per utenza
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Divide Luce, Acqua, TARI e GSE in sezioni
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      groupAllBills
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        groupAllBills ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  role="switch"
                  aria-checked={showGuides}
                  onClick={toggleShowGuides}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        showGuides
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <HelpCircle className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Schede guida in fondo
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Spiegazioni su Luce, Acqua e impianto FV
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      showGuides
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        showGuides ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {/* Sezione 4: Filtri (sessione corrente) */}
            {availableYearsForTab.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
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
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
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

            {utilityTab === 'luce' && billSuppliers.length > 1 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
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
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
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
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                          : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {sup}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Sezione 5: Ordina (sessione corrente) */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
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
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                      </button>
                    );
                  })}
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
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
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
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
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
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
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
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-slate-200/70 dark:border-spesa-border'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  // ==================== PORTALED LIQUID-GLASS BOTTOM THUMB DOCK (z-[70] / z-[75]) ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end ${
        drawerOpen
          ? 'top-0 bottom-0 z-[75]'
          : 'bottom-0 z-[70] pointer-events-none px-4 pt-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] bg-gradient-to-t from-stone-950/[0.08] via-stone-950/[0.025] to-transparent dark:from-black/45 dark:via-black/14 dark:to-transparent'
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
          className="absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default pointer-events-auto bg-stone-950/50 backdrop-blur-[2px] animate-sheet-backdrop-in"
        />
      )}

      <div
        className={`pointer-events-auto touch-manipulation ${
          drawerOpen
            ? `relative z-10 max-h-[calc(100%-max(3.5rem,env(safe-area-inset-top)))] min-h-0 flex flex-col bg-white/96 dark:bg-spesa-card/96 backdrop-blur-2xl border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-[0_-10px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_-10px_28px_-8px_rgba(0,0,0,0.75)] ${
                !isDragging && dragOffsetY === 0 ? 'animate-search-drawer-up' : ''
              }`
            : 'w-full min-w-0'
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
                  className="min-h-[40px] -my-1 px-3 text-xs font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white rounded-xl shrink-0"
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
                    className="min-h-[46px] px-3.5 py-2 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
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
                    className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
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
                  className="min-h-[44px] px-3.5 py-2 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 font-semibold text-xs flex items-center gap-2 active:scale-[0.98]"
                >
                  <Mail className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
                  <span className="truncate">Come arrivano</span>
                </button>
              </div>

              {/* Live Search Results or Section Quick Jump */}
              {searchQuery.trim() ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                      Risultati ({unifiedOverviewBills.length})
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
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                      Nessuna bolletta trovata per &ldquo;{searchQuery.trim()}&rdquo;
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                      {drawerLiveResults.map((item) => (
                        <button
                          key={`live-${item.id}`}
                          type="button"
                          onClick={() => {
                            triggerHaptic('light');
                            closeDrawer();
                            onTriggerRowTap(item.actionTarget);
                          }}
                          className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                              {item.mobileTitle}
                            </div>
                            <div className="text-xs text-slate-500 dark:text-stone-400 truncate tabular-nums">
                              {item.kindLabel} · {item.mobileMeta}
                            </div>
                          </div>
                          <span
                            className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                              item.kind === 'gse'
                                ? 'text-emerald-700 dark:text-emerald-300'
                                : 'text-slate-900 dark:text-stone-100'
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
                  <div className="text-xs font-semibold text-slate-500 dark:text-stone-400 px-0.5">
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
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Zap className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                        <span>Luce</span>
                      </span>
                      <span className="font-mono text-slate-400 dark:text-stone-500 tabular-nums">
                        {billsCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        closeDrawer();
                        onSelectUtilityTab('acqua');
                      }}
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                        <span>Acqua</span>
                      </span>
                      <span className="font-mono text-slate-400 dark:text-stone-500 tabular-nums">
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
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Receipt className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        <span>TARI</span>
                      </span>
                      <span className="font-mono text-slate-400 dark:text-stone-500 tabular-nums">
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
                      className="min-h-[44px] px-3.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-200"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>GSE</span>
                      </span>
                      <span className="font-mono text-slate-400 dark:text-stone-500 tabular-nums">
                        {gsePaymentsCount}
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Single-Row Bottom Bar / Floating Liquid-Glass Capsule */}
        {drawerOpen ? (
          <form
            ref={idleFormRef}
            onSubmit={handleSearchFormSubmit}
            onTouchStart={(e) => handleSwipeStart(e, false)}
            onTouchMove={(e) => handleSwipeMove(e, false)}
            onTouchEnd={handleSwipeEnd}
            className="relative z-10 px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:py-2 border-t border-slate-100 dark:border-spesa-border"
          >
            <div className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="w-4 h-4 text-slate-400 dark:text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  ref={inputRef}
                  type="search"
                  enterKeyHint="search"
                  value={searchQuery}
                  onFocus={() => setDrawerOpen(true)}
                  onChange={(e) => onChangeSearchQuery(e.target.value)}
                  placeholder="Cerca fornitore, periodo, n° fattura..."
                  className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-emerald-500"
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
                    className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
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
                value={searchQuery}
                onFocus={() => setDrawerOpen(true)}
                onChange={(e) => {
                  if (!drawerOpen) setDrawerOpen(true);
                  onChangeSearchQuery(e.target.value);
                }}
                placeholder="Cerca..."
                className="w-0 flex-1 min-w-0 min-h-[34px] bg-transparent text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-500 dark:placeholder:text-stone-400 font-normal focus:outline-none"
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
                  className="w-8 h-8 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-full shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            {!readOnly && (canAddBill || canAddGse) && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setActiveSheet('add');
                }}
                aria-label="Aggiungi bolletta o bonifico"
                title="Aggiungi bolletta o bonifico"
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
      {/* ==================== CLEAN NATIVE MOBILE HEADER (1 row like Spesa) ==================== */}
      <header className="flex items-center justify-between gap-2 min-h-[44px]">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none truncate">
          Bollette
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('section');
            }}
            aria-label={`Sezione selezionata: ${activeTabLabel}. Tocca per cambiare`}
            className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all ${sectionSwitcherButtonClass}`}
          >
            {utilityTab === 'luce' ? (
              <Zap className="w-4 h-4 shrink-0" />
            ) : utilityTab === 'acqua' ? (
              <Droplets className="w-4 h-4 shrink-0" />
            ) : utilityTab === 'tari' ? (
              <Receipt className="w-4 h-4 shrink-0" />
            ) : utilityTab === 'gse' ? (
              <Sun className="w-4 h-4 shrink-0" />
            ) : (
              <Layers className="w-4 h-4 shrink-0" />
            )}
            <span className="uppercase tracking-wide">{activeTabLabel}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setActiveSheet('filter');
            }}
            aria-label="Impostazioni Bollette"
            className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 shrink-0 active:scale-[0.97] transition-transform"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeSettingsOrFilterBadgeCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
                aria-hidden="true"
              >
                {activeSettingsOrFilterBadgeCount}
              </span>
            )}
          </button>
        </div>
      </header>

      <AccessUnlockBanner
        warmSurface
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
        <div className="bg-emerald-50/90 dark:bg-emerald-500/15 border border-emerald-300/75 dark:border-emerald-500/35 rounded-2xl px-4 py-3 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-2">
          <span className="leading-relaxed">{attachNotice}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissAttachNotice}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 dark:text-stone-400 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Compact escape chip ONLY when session filters are active */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5">
          <div className="min-w-0 inline-flex items-stretch rounded-xl border bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-100 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActiveSheet('filter');
              }}
              className="min-w-0 min-h-[32px] px-2.5 text-[11.5px] font-semibold inline-flex items-center gap-1.5"
            >
              <Tag className="w-3 h-3 shrink-0" />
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
              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center border-l border-emerald-300/70 dark:border-emerald-500/30"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ==================== OPTIONAL HERO BENTO KPI STRIP (toggled in Impostazioni) ==================== */}
      {showKpis && heroKpiCards.length > 0 && (
        <section className="space-y-2">
          {layoutMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {heroKpiCards.map((card) => {
                const interactive = Boolean(card.targetTab);
                const TagEl = interactive ? 'button' : 'div';
                return (
                  <TagEl
                    key={card.id}
                    {...(interactive
                      ? {
                          type: 'button' as const,
                          onClick: () => {
                            triggerHaptic('selection');
                            onSelectUtilityTab(card.targetTab!);
                          },
                        }
                      : {})}
                    className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center ${
                      interactive
                        ? 'active:scale-[0.96] transition-all touch-manipulation select-none'
                        : ''
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                    >
                      {card.cornerLabel}
                    </span>

                    <BillsMetricArt kind={card.art} warn={card.warn} className="w-11 h-11" />

                    <div className="w-full space-y-0.5">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                        {card.title}
                      </div>
                      <div className="flex items-baseline justify-center gap-1 font-mono tabular-nums">
                        <span className="text-[19px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight">
                          {card.value}
                        </span>
                        {card.unit && (
                          <span className="text-[11px] font-medium text-slate-500 dark:text-stone-400">
                            {card.unit}
                          </span>
                        )}
                      </div>
                      <div className="text-[10.5px] font-medium text-slate-500 dark:text-stone-400 truncate">
                        {card.sub}
                      </div>
                    </div>
                  </TagEl>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1.5">
              {heroKpiCards.map((card) => {
                const interactive = Boolean(card.targetTab);
                const TagEl = interactive ? 'button' : 'div';
                return (
                  <TagEl
                    key={card.id}
                    {...(interactive
                      ? {
                          type: 'button' as const,
                          onClick: () => {
                            triggerHaptic('selection');
                            onSelectUtilityTab(card.targetTab!);
                          },
                        }
                      : {})}
                    className={`w-full min-h-[68px] rounded-2xl border ${card.surfaceClass} px-3.5 py-2.5 flex items-center justify-between gap-3 text-left ${
                      interactive
                        ? 'active:scale-[0.985] transition-all touch-manipulation select-none'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <BillsMetricArt
                        kind={card.art}
                        warn={card.warn}
                        className="w-10 h-10 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-xs font-semibold text-slate-700 dark:text-stone-200 truncate">
                            {card.title}
                          </span>
                          <span className="text-[10px] font-bold uppercase tracking-wide text-slate-400 dark:text-stone-500 shrink-0">
                            · {card.cornerLabel}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate mt-0.5">
                          {card.sub}
                        </div>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums shrink-0">
                      <div className="text-base font-bold text-slate-900 dark:text-stone-50 leading-tight">
                        {card.value}
                      </div>
                      {card.unit && (
                        <div className="text-[10px] text-slate-500 dark:text-stone-400">
                          {card.unit}
                        </div>
                      )}
                    </div>
                  </TagEl>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Section tabs, sort bar, and guide banner moved into Impostazioni / Header switcher */}

      {/* ==================== TAB CONTENT ==================== */}
      {utilityTab === 'tutte' && (
        <div className="space-y-4">
          {unifiedOverviewBills.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center space-y-2">
              <p className="text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessuna bolletta o bonifico trovato.
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetActiveTabFilters}
                  className="text-xs font-semibold text-emerald-700 dark:text-emerald-300"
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
              const tariHasUnpaid =
                bucket.kind === 'tari' &&
                bucket.items.some(
                  (item) => item.actionTarget.kind === 'tari' && !item.actionTarget.bill.paid
                );
              return (
                <section
                  key={bucket.kind}
                  ref={
                    isMobileViewport && isGroupedBucket
                      ? getGroupedSectionRef(bucket.kind)
                      : undefined
                  }
                  className={`space-y-2.5 pt-1 transition-[transform,opacity] duration-200 ${
                    isBucketDragged ? 'opacity-40 scale-[0.985]' : ''
                  }`}
                >
                  {renderSectionHeader({
                    kind: bucket.kind,
                    label: bucket.label,
                    count: bucket.items.length,
                    totalText:
                      bucket.kind !== 'all'
                        ? `${bucket.kind === 'gse' ? '+' : ''}${bucketTotal
                            .toFixed(2)
                            .replace('.', ',')} €`
                        : undefined,
                    hasWarn: tariHasUnpaid,
                    collapsible: isGroupedBucket,
                    collapsed: isBucketCollapsed,
                    showGrip: isGroupedBucket && Boolean(groupedDragState),
                    holdProps: isGroupedBucket
                      ? getGroupedHeaderHoldProps(bucket.kind, visibleGroupedKinds)
                      : undefined,
                    onClick: isGroupedBucket
                      ? () => {
                          if (groupedSuppressClickRef.current) {
                            groupedSuppressClickRef.current = false;
                            return;
                          }
                          triggerHaptic('light');
                          onToggleUtilitySection(bucket.kind as GroupedUtilityId);
                        }
                      : undefined,
                  })}

                  {!isBucketCollapsed && (
                    <div
                      className={
                        layoutMode === 'grid'
                          ? 'grid grid-cols-2 gap-2.5'
                          : 'grid grid-cols-1 gap-3'
                      }
                    >
                      {bucket.items.map((item) =>
                        renderMobileBillCardRow({
                          keyId: item.id,
                          kind: item.kind,
                          title: item.mobileTitle,
                          subtitle: item.mobileMeta,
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
          <section className="space-y-2.5 pt-1">
            {renderSectionHeader({
              kind: 'luce',
              label: 'Luce',
              count: sortedElecBills.length,
              totalText:
                sortedElecBills.length > 0
                  ? `${billsTotals.total.toFixed(2).replace('.', ',')} €`
                  : undefined,
            })}
            {sortedElecBills.length > 0 ? (
              <div
                className={
                  layoutMode === 'grid'
                    ? 'grid grid-cols-2 gap-2.5'
                    : 'grid grid-cols-1 gap-3'
                }
              >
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
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessuna bolletta luce presente per i filtri selezionati.
              </div>
            )}
          </section>

          {/* Contratto Octopus Mobile Card */}
          {hasOctopusSection && (
            <section className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl p-4 space-y-3.5`}>
              <div className="space-y-1">
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  Contratto · Avvio 2027 ·{' '}
                  {offerSummaries.some((o) => o.supplier.toLowerCase().includes('octopus'))
                    ? 'Fornitura attiva'
                    : 'In attivazione'}
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-stone-100">
                  Octopus Energy — Fissa 24M
                </h2>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Cod. <span className="font-mono text-slate-700 dark:text-stone-200">OCTOFIX24v09</span> · 100% rinnovabile · 0 € penali.
                  {octopusContractRecordsCount > 0 && ' PDF contratto salvato.'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Materia Fissa
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-0.5">
                    0,1595 €/kWh
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">bloccato 24 mesi</div>
                </div>
                <div className="bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">Quota Fissa</div>
                  <div className="text-sm font-bold font-mono tabular-nums text-sky-700 dark:text-sky-300 mt-0.5">
                    6,00 €/mese
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">72 €/anno</div>
                </div>
                <div className="bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Stima Reale / kWh
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-violet-700 dark:text-violet-300 mt-0.5">
                    {octopusEstimate.allInPerKwh !== null
                      ? `~${octopusEstimate.allInPerKwh.toFixed(3).replace('.', ',')} €/kWh`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">tutto incl. no TV</div>
                </div>
                <div className="bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border rounded-xl p-3">
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
                    Mercato oggi
                  </div>
                  <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-stone-100 mt-0.5">
                    {marketMonitor.currentRate !== null
                      ? `${marketMonitor.currentRate.toFixed(4).replace('.', ',')} €/kWh`
                      : '—'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400">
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
                          className="min-h-[36px] px-3 text-slate-600 dark:text-stone-300"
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
                <details className="pt-2 border-t border-slate-100 dark:border-spesa-border">
                  <summary className="cursor-pointer py-1.5 text-xs font-semibold text-slate-800 dark:text-stone-200 flex items-center justify-between gap-2">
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
                              : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-800 dark:text-stone-200'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-xs font-bold truncate">
                              <span>{comp.supplier}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 dark:text-stone-500 shrink-0" />
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                              {comp.offerName}
                            </div>
                          </div>
                          <div className="text-right font-mono tabular-nums shrink-0">
                            {comp.rateEurKwh !== null ? (
                              <>
                                <div className="text-xs font-bold">
                                  {comp.rateEurKwh.toFixed(4).replace('.', ',')} €/kWh
                                </div>
                                <div className="text-[10px] text-slate-500 dark:text-stone-400">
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
          {showGuides && (
            <details className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl px-4 py-3 text-xs`}>
              <summary className="cursor-pointer font-semibold text-slate-800 dark:text-stone-200 flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <span>La tua bolletta luce in parole semplici</span>
              </summary>
              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-spesa-border space-y-2.5 text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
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
          )}
        </div>
      )}

      {utilityTab === 'acqua' && (
        <div className="space-y-4">
          <section className="space-y-2.5 pt-1">
            {renderSectionHeader({
              kind: 'acqua',
              label: 'Acqua',
              count: sortedWaterBills.length,
              totalText:
                sortedWaterBills.length > 0
                  ? `${waterTotals.total.toFixed(2).replace('.', ',')} €`
                  : undefined,
            })}
            {sortedWaterBills.length > 0 ? (
              <div
                className={
                  layoutMode === 'grid'
                    ? 'grid grid-cols-2 gap-2.5'
                    : 'grid grid-cols-1 gap-3'
                }
              >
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
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessuna bolletta acqua trovata per i filtri selezionati.
              </div>
            )}
          </section>

          {showGuides && <WaterBillExplainerCard defaultOpen compact warmSurface />}

          <details className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl px-4 py-3 text-xs`}>
            <summary className="cursor-pointer font-semibold text-slate-800 dark:text-stone-200 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2">
                <Droplets className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>Contratto Acqua AcegasApsAmga</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500 dark:text-stone-400">3040787553</span>
            </summary>
            <p className="mt-3 pt-3 border-t border-slate-100 dark:border-spesa-border text-xs text-slate-600 dark:text-stone-300 leading-relaxed">
              Fornitura Padova · Cliente <span className="font-mono">1014119052</span> · Contatore{' '}
              <span className="font-mono">365230000000152556</span> · Addebito diretto ING. Prossima
              bolletta prevista: <strong>15/03/2027</strong> (autolettura 28/02 – 05/03/2027).
            </p>
          </details>
        </div>
      )}

      {utilityTab === 'tari' && (
        <div className="space-y-4">
          <section className="space-y-2.5 pt-1">
            {renderSectionHeader({
              kind: 'tari',
              label: 'TARI',
              count: sortedTariBills.length,
              hasWarn: tariTotals.unpaidCount > 0,
              totalText:
                sortedTariBills.length > 0
                  ? `${tariTotals.total.toFixed(2).replace('.', ',')} €`
                  : undefined,
            })}
            {sortedTariBills.length > 0 ? (
              <div
                className={
                  layoutMode === 'grid'
                    ? 'grid grid-cols-2 gap-2.5'
                    : 'grid grid-cols-1 gap-3'
                }
              >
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
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessun avviso TARI trovato.
              </div>
            )}
          </section>
        </div>
      )}

      {utilityTab === 'gse' && (
        <div className="space-y-4">
          <section className="space-y-2.5 pt-1">
            {renderSectionHeader({
              kind: 'gse',
              label: 'GSE',
              count: sortedGsePayments.length,
              totalText:
                sortedGsePayments.length > 0
                  ? `+${gseTotals.total.toFixed(2).replace('.', ',')} €`
                  : undefined,
            })}
            {sortedGsePayments.length > 0 ? (
              <div
                className={
                  layoutMode === 'grid'
                    ? 'grid grid-cols-2 gap-2.5'
                    : 'grid grid-cols-1 gap-3'
                }
              >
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
              <div className="rounded-2xl border border-dashed border-slate-300 dark:border-spesa-border-strong bg-white/60 dark:bg-spesa-card/45 py-8 px-5 text-center text-[13.5px] text-slate-500 dark:text-stone-400">
                Nessun bonifico GSE registrato.
              </div>
            )}
          </section>

          {showGuides && (
            <details className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl px-4 py-3 text-xs`}>
              <summary className="cursor-pointer font-semibold text-slate-800 dark:text-stone-200 flex items-center gap-2">
                <Sun className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Impianto Huawei SUN2000-4KTL-L1 (4 kW) &amp; SSP</span>
              </summary>
              <p className="mt-3 pt-3 border-t border-slate-100 dark:border-spesa-border text-xs text-slate-600 dark:text-stone-400 leading-relaxed">
                Con lo Scambio sul Posto (SSP) il GSE eroga in genere 2 acconti semestrali (giugno e
                novembre) e 1 conguaglio annuale (maggio/giugno dell&apos;anno successivo).
              </p>
            </details>
          )}
        </div>
      )}

      {typeof document !== 'undefined' ? createPortal(bottomDockPortalNode, document.body) : null}
      {pickerSheetPortalNode && typeof document !== 'undefined'
        ? createPortal(pickerSheetPortalNode, document.body)
        : null}
    </div>
  );
}
