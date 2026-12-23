import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  Car,
  Check,
  CheckCircle2,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileUp,
  FolderOpen,
  GripVertical,
  HardDrive,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  MoreHorizontal,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  Star,
  Tag,
  Unlock,
  Upload,
  UserCheck,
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
  formatDisplayCedolinoTitle,
  formatDisplayCuTitle,
  formatShortProviderLabel,
  getCedolinoHolder,
  getOfficialCareerDocKind,
  isCedolinoDocument,
  isCorruptedPayslipCompanyLabel,
  RecurringDocumentsConfig,
  resolveCedolinoHolderConfigs,
  resolveLavoroHolder,
  ResolvedRecurringTemplate,
} from '../utils/recurringDocuments';
import { getAppSettings, subscribeAppSettings, updateAppSettings } from '../utils/appSettings';
import { triggerHaptic } from '../utils/haptics';
import { scheduleResetLockedMobileViewportScroll } from '../utils/mobileKeyboardScroll';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { RecurringDocumentsSection } from './RecurringDocumentsSection';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import { SettingsSortList } from './SettingsSortList';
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

type MobileSectionKey = 'periodici' | 'auto' | 'casa' | 'lavoro' | 'identita' | 'prodotti' | 'bollette';
type MobileDocsLayoutMode = 'grid' | 'list';
type DocsArtKind = 'archive' | 'recurring' | 'bills' | 'expiries' | 'shield' | 'offline';
type ActiveDocsSheet = 'category' | 'sort' | 'add' | 'link' | 'settings' | null;

const DEFAULT_MOBILE_SECTION_ORDER: MobileSectionKey[] = [
  'periodici',
  'auto',
  'casa',
  'lavoro',
  'identita',
  'prodotti',
  'bollette',
];

const MOBILE_SECTION_ORDER_STORAGE_KEY = 'myhome_docs_mobile_section_order_v1';

function sanitizeMobileSectionOrder(raw?: unknown): MobileSectionKey[] {
  if (!Array.isArray(raw)) return [...DEFAULT_MOBILE_SECTION_ORDER];
  const valid = new Set<MobileSectionKey>(DEFAULT_MOBILE_SECTION_ORDER);
  const clean: MobileSectionKey[] = [];
  for (const item of raw) {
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
}

function areMobileSectionOrdersEqual(a: MobileSectionKey[], b: MobileSectionKey[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const CARD_SURFACE_INDIGO =
  'border-indigo-400/75 dark:border-indigo-400/45 bg-gradient-to-b from-indigo-50/90 to-indigo-100/45 dark:from-indigo-950/40 dark:to-indigo-900/45 shadow-[0_5px_14px_-3px_rgba(99,102,241,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(165,180,252,0.14)]';

const CARD_SURFACE_ROSE =
  'border-rose-400/80 dark:border-rose-400/45 bg-gradient-to-b from-rose-50/90 to-rose-100/45 dark:from-rose-950/40 dark:to-rose-900/45 shadow-[0_5px_14px_-3px_rgba(244,63,94,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,164,175,0.14)]';

const DocumentsMetricArt = React.memo(function DocumentsMetricArt({
  kind,
  warn = false,
  className = 'w-11 h-11',
}: {
  kind: DocsArtKind;
  warn?: boolean;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'archive':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <path
              d="M11.5 16.5 C11.5 15.4 12.4 14.5 13.5 14.5 H17.2 L19 16.5 H26.5 C27.6 16.5 28.5 17.4 28.5 18.5 V25.5 C28.5 26.6 27.6 27.5 26.5 27.5 H13.5 C12.4 27.5 11.5 26.6 11.5 25.5 Z"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <rect x="14.5" y="19.5" width="11" height="1.8" rx="0.9" fill="#f0f9ff" />
            <rect x="14.5" y="22.8" width="7.5" height="1.8" rx="0.9" fill="#e0f2fe" />
          </>
        );
      case 'recurring':
        return (
          <>
            <circle
              cx="20"
              cy="20"
              r="12.5"
              fill={warn ? '#fef3c7' : '#e0e7ff'}
              stroke={warn ? '#d97706' : '#4f46e5'}
              strokeWidth="1.3"
            />
            <rect
              x="12.5"
              y="13.5"
              width="15"
              height="13.5"
              rx="2.2"
              fill={warn ? '#fbbf24' : '#818cf8'}
              stroke={warn ? '#b45309' : '#3730a3'}
              strokeWidth="1.2"
            />
            <path
              d="M15.5 11.8 V14.5 M24.5 11.8 V14.5"
              stroke={warn ? '#92400e' : '#312e81'}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path
              d="M16.2 20.8 L18.8 23.2 L24 18"
              fill="none"
              stroke="#ffffff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'bills':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M14 12.2 H26 V27.4 L23.5 25.6 L21.2 27.4 L18.8 25.6 L16.5 27.4 L14 25.6 Z"
              fill="#34d399"
              stroke="#047857"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <g stroke="#ecfdf5" strokeWidth="1.5" strokeLinecap="round">
              <line x1="16.8" y1="16.4" x2="23.2" y2="16.4" />
              <line x1="16.8" y1="19.8" x2="23.2" y2="19.8" />
              <line x1="16.8" y1="23.2" x2="20.6" y2="23.2" />
            </g>
          </>
        );
      case 'expiries':
        return (
          <>
            <circle
              cx="20"
              cy="20"
              r="12.5"
              fill={warn ? '#ffe4e6' : '#fef3c7'}
              stroke={warn ? '#e11d48' : '#d97706'}
              strokeWidth="1.3"
            />
            <circle
              cx="20"
              cy="20"
              r="7.4"
              fill={warn ? '#fda4af' : '#fde68a'}
              stroke={warn ? '#be123c' : '#b45309'}
              strokeWidth="1.2"
            />
            <path
              d="M20 15.8 V20.4 L23 22.2"
              fill="none"
              stroke={warn ? '#881337' : '#78350f'}
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'shield':
        return (
          <>
            <circle
              cx="20"
              cy="20"
              r="12.5"
              fill={warn ? '#fef3c7' : '#d1fae5'}
              stroke={warn ? '#d97706' : '#059669'}
              strokeWidth="1.3"
            />
            <path
              d="M20 11.6 L26.5 14.3 V19.6 C26.5 23.8 23.7 26.9 20 28.4 C16.3 26.9 13.5 23.8 13.5 19.6 V14.3 Z"
              fill={warn ? '#fbbf24' : '#10b981'}
              stroke={warn ? '#b45309' : '#047857'}
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            {warn ? (
              <>
                <path d="M20 16.5 V20.4" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                <circle cx="20" cy="23.3" r="1.2" fill="#ffffff" />
              </>
            ) : (
              <path
                d="M16.8 20 L19 22.2 L23.5 17.6"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </>
        );
      case 'offline':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#ede9fe" stroke="#7c3aed" strokeWidth="1.3" />
            <rect
              x="13.2"
              y="14"
              width="13.6"
              height="12"
              rx="2.4"
              fill="#a78bfa"
              stroke="#5b21b6"
              strokeWidth="1.2"
            />
            <path
              d="M20 16.5 V22.2 M17.5 20.2 L20 22.7 L22.5 20.2"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.8"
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
    baseLavoroRows: UnifiedDocumentRow[];
    lavoroRows: UnifiedDocumentRow[];
    lavoroHolderCounts: {
      total: number;
      maurizio: number;
      roberta: number;
      unassigned: number;
    };
    lavoroKindCounts: {
      all: number;
      cedolini: number;
      cu: number;
    };
    identitaRows: UnifiedDocumentRow[];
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
    lavoro: number;
    identita: number;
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
  onSelectSegment: (
    seg: 'all' | 'documenti' | 'lavoro' | 'identita' | 'macchina' | 'bollette' | 'ricerche' | 'periodici'
  ) => void;
  onSelectCategoryTab: (cat: 'all' | HomeDocumentCategory) => void;
  onSelectProductFilter: (groupKey: string) => void;
  onChangeYearFilter: (year: string) => void;
  onToggleExpiryOnly: () => void;
  onChangeBillKindFilter: (kind: BillKindFilter) => void;
  onToggleGroupByProduct: () => void;
  onToggleGroupBillsByType: () => void;
  onChangeSortBy: (sort: DocumentSortBy, explicitDir?: SortDirection) => void;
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
  onRevealImportedItem?: (item: SmartImportSummaryItem) => void;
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
  onOpenReminders?: (reminderId?: string) => void;
  formatExpiryNotice: (
    doc: HomeDocumentRecord
  ) => { text: string; tone: 'expired' | 'soon' | 'ok' } | null;
  isPdfDocumentCandidate: (doc: HomeDocumentRecord, localFile?: VaultFileMeta) => boolean;
  renderBillIcon: (kind: UnifiedBillShareItem['kind'], sizeClass?: string) => React.ReactNode;
  getBillIconBg: (kind: UnifiedBillShareItem['kind']) => string;
  unencryptedSensitiveCount: number;
  unencryptedSensitiveDocIds: Set<string>;
  batchEncrypting: boolean;
  onEncryptSensitiveDocuments: () => void;
  lavoroHolderFilter: 'all' | CedolinoHolder | 'unassigned';
  onChangeLavoroHolderFilter: (next: 'all' | CedolinoHolder | 'unassigned') => void;
  lavoroKindFilter: 'all' | 'cedolini' | 'cu';
  onChangeLavoroKindFilter: (next: 'all' | 'cedolini' | 'cu') => void;
}

interface DocsKpiCardConfig {
  id: string;
  art: DocsArtKind;
  warn?: boolean;
  cornerLabel: string;
  cornerClass: string;
  title: string;
  value: string;
  unit?: string;
  sub: string;
  surfaceClass: string;
  onClick?: () => void;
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
  lavoroHolderFilter,
  onChangeLavoroHolderFilter,
  lavoroKindFilter,
  onChangeLavoroKindFilter,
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
  onRevealImportedItem,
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
  unencryptedSensitiveCount,
  unencryptedSensitiveDocIds,
  batchEncrypting,
  onEncryptSensitiveDocuments,
}: DocumentsMobileViewProps) {
  const cedolinoHolderConfigs = useMemo(
    () => resolveCedolinoHolderConfigs(effectiveRecurringConfig),
    [effectiveRecurringConfig]
  );
  const [activePicker, setActivePicker] = useState<ActiveDocsSheet>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [layoutMode, setLayoutMode] = useState<MobileDocsLayoutMode>(
    () => getAppSettings().docsMobileLayout
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;

  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().docsMobileShowKpis
  );
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  const [periodiciExpanded, setPeriodiciExpanded] = useState(
    () => originFilter === 'periodici'
  );
  const [expandedSections, setExpandedSections] = useState({
    auto: false,
    casa: false,
    lavoro: false,
    identita: false,
    prodotti: false,
    bollette: false,
  });

  const [sectionOrder, setSectionOrder] = useState<MobileSectionKey[]>(() =>
    sanitizeMobileSectionOrder(getAppSettings().sectionOrders[MOBILE_SECTION_ORDER_STORAGE_KEY])
  );
  const [draggingSection, setDraggingSection] = useState<MobileSectionKey | null>(null);

  useEffect(() => {
    return subscribeAppSettings((nextSettings) => {
      if (nextSettings.docsMobileLayout !== layoutModeRef.current) {
        setLayoutMode(nextSettings.docsMobileLayout);
      }
      if (nextSettings.docsMobileShowKpis !== showKpisRef.current) {
        setShowKpis(nextSettings.docsMobileShowKpis);
      }
      const nextOrder = sanitizeMobileSectionOrder(
        nextSettings.sectionOrders[MOBILE_SECTION_ORDER_STORAGE_KEY]
      );
      if (!areMobileSectionOrdersEqual(nextOrder, sectionOrderRef.current)) {
        sectionOrderRef.current = nextOrder;
        setSectionOrder(nextOrder);
      }
    });
  }, []);

  function changeLayoutMode(next: MobileDocsLayoutMode) {
    triggerHaptic('selection');
    setLayoutMode(next);
    if (getAppSettings().docsMobileLayout !== next) {
      updateAppSettings({ docsMobileLayout: next });
    }
  }

  function toggleShowKpis() {
    triggerHaptic('selection');
    const next = !showKpisRef.current;
    setShowKpis(next);
    if (getAppSettings().docsMobileShowKpis !== next) {
      updateAppSettings({ docsMobileShowKpis: next });
    }
  }

  function toggleSection(key: 'auto' | 'casa' | 'lavoro' | 'identita' | 'prodotti' | 'bollette') {
    if (draggingSectionRef.current || Date.now() - sectionHoldSuppressClickAtRef.current < 600) {
      return;
    }
    triggerHaptic('light');
    setExpandedSections((prev) => ({ ...prev, [key]: !prev[key] }));
  }

  // Smooth swipe-to-dismiss & 60fps visualViewport tracking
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
      lavoro:
        prev.lavoro ||
        hasSearch ||
        expiryOnlyFilter ||
        originFilter === 'lavoro' ||
        activeTab !== 'all',
      identita:
        prev.identita ||
        hasSearch ||
        expiryOnlyFilter ||
        originFilter === 'identita' ||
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

  // sectionOrder persistence is synced via AppSettings when drag finishes.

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

  // Android back button support & scroll lock reset for drawer & swipeable sheets
  const overlayOpen = Boolean(drawerOpen || activePicker);
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeDocsMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeDocsMobileOverlay) {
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
      if (activePicker) {
        setActivePicker(null);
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
  }, [overlayOpen, activePicker, drawerOpen]);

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

  // Live instant search matches inside drawer while typing
  const drawerLiveResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { docs: [] as UnifiedDocumentRow[], bills: [] as UnifiedBillShareItem[] };
    const matchedDocs = domainDocumentBuckets.houseRows
      .concat(
        domainDocumentBuckets.lavoroRows,
        domainDocumentBuckets.identitaRows,
        domainDocumentBuckets.carRows,
        domainDocumentBuckets.productRows
      )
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

  const {
    houseRows,
    baseLavoroRows,
    lavoroRows,
    lavoroHolderCounts,
    lavoroKindCounts,
    identitaRows,
    productRows,
    carRows,
    productGroups,
  } = domainDocumentBuckets;
  const hasAnyContent =
    showRecurringSection ||
    (showDocsSection &&
      (houseRows.length > 0 ||
        baseLavoroRows.length > 0 ||
        identitaRows.length > 0 ||
        productRows.length > 0 ||
        carRows.length > 0)) ||
    (showBillsSection && allBillsForSharing.length > 0);

  useEffect(() => {
    if (!draggingSection) return;

    const getVisibleOrder = (order: MobileSectionKey[]): MobileSectionKey[] =>
      order.filter((k) => {
        if (k === 'periodici') return showRecurringSection;
        if (k === 'auto') return showDocsSection && carRows.length > 0;
        if (k === 'casa') return showDocsSection && houseRows.length > 0;
        if (k === 'lavoro') return showDocsSection && baseLavoroRows.length > 0;
        if (k === 'identita') return showDocsSection && identitaRows.length > 0;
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
      const nextOrder = [...sectionOrderRef.current];
      const curApp = getAppSettings();
      updateAppSettings({
        sectionOrders: {
          ...curApp.sectionOrders,
          [MOBILE_SECTION_ORDER_STORAGE_KEY]: nextOrder,
        },
      });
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
    lavoroRows.length,
    identitaRows.length,
    productRows.length,
    allBillsForSharing.length,
  ]);

  const activeCategoryChipLabel = useMemo(() => {
    if (expiryOnlyFilter) return `Scadenze (${expiryStats.totalAttentionCount})`;
    if (originFilter === 'periodici') return 'Periodici';
    if (originFilter === 'documenti') return 'Casa & Mutuo';
    if (originFilter === 'lavoro') return 'Cedolini & CU';
    if (originFilter === 'identita') return 'Identità & Anagrafe';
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
    if (originFilter === 'lavoro') return 'Lavoro';
    if (originFilter === 'identita') return 'Identità';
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
      (showDocsSection
        ? houseRows.length +
          lavoroRows.length +
          identitaRows.length +
          productRows.length +
          carRows.length
        : 0) +
      (showBillsSection ? allBillsForSharing.length : 0)
    );
  }, [
    originFilter,
    recurringTemplates.length,
    showDocsSection,
    showBillsSection,
    houseRows.length,
    lavoroRows.length,
    identitaRows.length,
    productRows.length,
    carRows.length,
    allBillsForSharing.length,
  ]);

  const isBillsScope = originFilter === 'bollette' || activeTab === 'bollette';

  const activeSettingsOrFilterBadgeCount =
    (hasAnyActiveFilter ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (isBillsScope
      ? billSortBy !== 'date_desc'
        ? 1
        : 0
      : sortBy !== 'pinned_name' || sortDirection !== 'asc'
        ? 1
        : 0);

  const heroKpiCards = useMemo<DocsKpiCardConfig[]>(() => {
    const fourthCard: DocsKpiCardConfig =
      expiryStats.totalAttentionCount > 0
        ? {
            id: 'docs-expiries',
            art: 'expiries',
            warn: expiryStats.expiredCount > 0,
            cornerLabel:
              expiryStats.expiredCount > 0
                ? `${expiryStats.expiredCount} scaduti`
                : 'In scadenza',
            cornerClass:
              expiryStats.expiredCount > 0
                ? 'border-rose-400/45 dark:border-rose-400/35 bg-rose-500/18 text-rose-800 dark:text-rose-200'
                : 'border-amber-400/45 dark:border-amber-400/35 bg-amber-500/18 text-amber-800 dark:text-amber-200',
            title: 'Scadenze',
            value: `${expiryStats.totalAttentionCount}`,
            unit: expiryStats.totalAttentionCount === 1 ? 'avviso' : 'avvisi',
            sub: expiryOnlyFilter ? 'Filtro attivo · tocca per uscire' : 'Tocca per filtrare',
            surfaceClass: expiryStats.expiredCount > 0 ? CARD_SURFACE_ROSE : CARD_SURFACE_AMBER,
            onClick: () => {
              triggerHaptic('selection');
              onToggleExpiryOnly();
            },
          }
        : !readOnly && unencryptedSensitiveCount > 0
          ? {
              id: 'docs-shield',
              art: 'shield',
              warn: true,
              cornerLabel: 'Da cifrare',
              cornerClass:
                'border-amber-400/45 dark:border-amber-400/35 bg-amber-500/18 text-amber-800 dark:text-amber-200',
              title: 'Protezione E2EE',
              value: `${unencryptedSensitiveCount}`,
              unit: 'sensibili',
              sub: batchEncrypting ? 'Cifratura in corso...' : 'Tocca per cifrare AES-256',
              surfaceClass: CARD_SURFACE_AMBER,
              onClick: () => {
                triggerHaptic('light');
                onEncryptSensitiveDocuments();
              },
            }
          : {
              id: 'docs-offline',
              art: 'offline',
              cornerLabel:
                vaultStats.missingOffline === 0 && vaultStats.totalFiles > 0
                  ? 'Pronti offline'
                  : 'Cache locale',
              cornerClass:
                'border-indigo-400/45 dark:border-indigo-400/35 bg-indigo-500/18 text-indigo-800 dark:text-indigo-200',
              title: 'Cache Offline',
              value: `${vaultStats.cachedCount}`,
              unit: `/ ${vaultStats.totalFiles}`,
              sub:
                vaultStats.missingOffline > 0
                  ? `${vaultStats.missingOffline} da scaricare`
                  : 'Tutti i file in locale',
              surfaceClass: CARD_SURFACE_NEUTRAL,
              onClick: () => {
                triggerHaptic('light');
                onOpenStorageSheet();
              },
            };

    return [
      {
        id: 'docs-archive',
        art: 'archive',
        cornerLabel: `${originCounts.ricerche} prodotti`,
        cornerClass:
          'border-sky-400/45 dark:border-sky-400/35 bg-sky-500/18 text-sky-800 dark:text-sky-200',
        title: 'Documenti',
        value: `${allUnifiedDocumentRows.length}`,
        unit: allUnifiedDocumentRows.length === 1 ? 'file' : 'file',
        sub: `${originCounts.documenti} casa · ${originCounts.lavoro} lavoro · ${originCounts.identita} identità`,
        surfaceClass: CARD_SURFACE_SKY,
        onClick: () => {
          triggerHaptic('selection');
          onSelectSegment('all');
        },
      },
      {
        id: 'docs-recurring',
        art: 'recurring',
        warn: recurringDueCount > 0,
        cornerLabel: recurringDueCount > 0 ? `${recurringDueCount} da fare` : 'In regola',
        cornerClass:
          recurringDueCount > 0
            ? 'border-amber-400/45 dark:border-amber-400/35 bg-amber-500/18 text-amber-800 dark:text-amber-200'
            : 'border-indigo-400/45 dark:border-indigo-400/35 bg-indigo-500/18 text-indigo-800 dark:text-indigo-200',
        title: 'Periodici',
        value: `${recurringTemplates.length}`,
        unit: 'portali',
        sub: 'ISEE, giacenze, 730',
        surfaceClass: recurringDueCount > 0 ? CARD_SURFACE_AMBER : CARD_SURFACE_INDIGO,
        onClick: () => {
          triggerHaptic('selection');
          onSelectSegment('periodici');
        },
      },
      {
        id: 'docs-bills',
        art: 'bills',
        cornerLabel: 'Luce · Acqua · GSE',
        cornerClass:
          'border-emerald-400/45 dark:border-emerald-400/35 bg-emerald-500/18 text-emerald-800 dark:text-emerald-200',
        title: 'Bollette & GSE',
        value: `${totalShareableBillsCount}`,
        unit: 'PDF/voci',
        sub: 'Condividi & scarica',
        surfaceClass: CARD_SURFACE_EMERALD,
        onClick: () => {
          triggerHaptic('selection');
          onSelectSegment('bollette');
        },
      },
      fourthCard,
    ];
  }, [
    allUnifiedDocumentRows.length,
    batchEncrypting,
    expiryOnlyFilter,
    expiryStats.expiredCount,
    expiryStats.totalAttentionCount,
    onEncryptSensitiveDocuments,
    onOpenStorageSheet,
    onSelectSegment,
    onToggleExpiryOnly,
    originCounts.documenti,
    originCounts.lavoro,
    originCounts.identita,
    originCounts.macchina,
    originCounts.ricerche,
    readOnly,
    recurringDueCount,
    recurringTemplates.length,
    totalShareableBillsCount,
    unencryptedSensitiveCount,
    vaultStats.cachedCount,
    vaultStats.missingOffline,
    vaultStats.totalFiles,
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
      !doc.referenceCode.startsWith('REC:') &&
      !doc.referenceCode.startsWith('SEC:')
        ? doc.referenceCode
        : '';
    const rawScopedTitle =
      hideLinkedProduct && origin.isApplianceOrArticle
        ? formatScopedDocumentTitle(doc.title, origin.groupTitle)
        : doc.title;
    const isCuDoc = getOfficialCareerDocKind(doc) === 'cu_cud';
    const isLavoroDoc = isCedolinoDocument(doc) || isCuDoc;
    const scopedTitle = isCedolinoDocument(doc)
      ? formatDisplayCedolinoTitle(rawScopedTitle)
      : isCuDoc
        ? formatDisplayCuTitle(rawScopedTitle)
        : rawScopedTitle;
    const displayNotes = formatDisplayDocumentNotes(doc.notes);
    const lavoroHolder = isLavoroDoc ? resolveLavoroHolder(doc) : null;
    const rawRowProvider =
      lavoroHolder && (!doc.provider?.trim() || isCorruptedPayslipCompanyLabel(doc.provider))
        ? cedolinoHolderConfigs[lavoroHolder]?.provider || doc.provider || ''
        : doc.provider;
    const cleanRowProvider = isLavoroDoc
      ? formatShortProviderLabel(rawRowProvider)
      : rawRowProvider;
    const providerRedundantInGroup =
      hideLinkedProduct &&
      origin.isApplianceOrArticle &&
      Boolean(cleanRowProvider?.trim()) &&
      origin.groupTitle.toLowerCase().startsWith(cleanRowProvider.trim().toLowerCase());
    const showCategoryInMeta =
      origin.key !== 'lavoro' &&
      (!(hideLinkedProduct && origin.isApplianceOrArticle) ||
        (doc.category !== 'Altro' && doc.category !== origin.attachmentTypeLabel));

    const cedolinoHolderLabel = lavoroHolder ? formatCedolinoHolderLabel(lavoroHolder) : '';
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
    if (origin.attachmentTypeLabel && !(isCuDoc && /^cu\b/i.test(scopedTitle.trim()))) {
      metaItems.push(origin.attachmentTypeLabel);
    }
    if (showCedolinoHolderInMeta) metaItems.push(cedolinoHolderLabel);
    if (cleanRef) metaItems.push(`#${cleanRef}`);
    if (doc.issueDate) metaItems.push(doc.issueDate);

    const selectKey = `doc:${row.rowKey}`;
    const isRowSelected = selectedItemKeys.has(selectKey);
    const itemKey = `mdoc_${row.rowKey}`;
    const hasCarLink = origin.key === 'macchina' && Boolean(onOpenCar);
    const hasRemLink = linkedReminderByDocId.has(doc.id) && Boolean(onOpenReminders);

    const isGrid = layoutMode === 'grid';
    const isExpired = expiryNotice?.tone === 'expired';
    const isSoon = expiryNotice?.tone === 'soon';
    const cardSurfaceClass =
      selectionMode && isRowSelected
        ? 'border-brand-400/85 dark:border-brand-400/55 bg-brand-50/55 dark:bg-brand-500/10'
        : isExpired
          ? 'border-rose-300/90 dark:border-rose-500/45 bg-gradient-to-b from-rose-50/75 via-white to-white dark:from-rose-950/35 dark:via-spesa-card/95 dark:to-spesa-card/95'
          : isSoon
            ? 'border-amber-300/90 dark:border-amber-500/45 bg-gradient-to-b from-amber-50/75 via-white to-white dark:from-amber-950/30 dark:via-spesa-card/95 dark:to-spesa-card/95'
            : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95';

    const ribbonLabel = isExpired
      ? 'Scaduto'
      : isSoon
        ? 'In scadenza'
        : origin.attachmentTypeLabel ||
          (isCedolinoDocument(doc) ? 'Cedolino' : doc.category || 'Doc');
    const ribbonClass = isExpired
      ? 'bg-gradient-to-br from-rose-500 to-rose-600 text-white border-rose-600/35'
      : isSoon
        ? 'bg-gradient-to-br from-amber-500 to-amber-600 text-white border-amber-600/35'
        : origin.key === 'macchina'
          ? 'bg-emerald-50/95 dark:bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-500/30'
          : origin.key === 'ricerche'
            ? 'bg-violet-50/95 dark:bg-violet-500/18 text-violet-800 dark:text-violet-200 border-violet-200/90 dark:border-violet-500/30'
            : 'bg-sky-50/95 dark:bg-sky-500/18 text-sky-800 dark:text-sky-200 border-sky-200/90 dark:border-sky-500/30';

    const fileStatusNode =
      localFile || (doc.attachmentKey && !readOnly) ? (
        doc.encrypted || localFile?.encrypted ? (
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
        )
      ) : !localFile && !doc.attachmentKey && doc.cloudUrl ? (
        <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium">
          <Link2 className="w-3 h-3 shrink-0" />
          Link
        </span>
      ) : null;

    const compactGridStatusNode =
      localFile || (doc.attachmentKey && !readOnly) ? (
        doc.encrypted || localFile?.encrypted ? (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
            <ShieldCheck className="w-3 h-3 shrink-0" />
            E2EE
          </span>
        ) : unencryptedSensitiveDocIds.has(doc.id) ? (
          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 font-medium whitespace-nowrap">
            <Unlock className="w-3 h-3 shrink-0" />
            Non cifrato
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium whitespace-nowrap">
            <FileCheck2 className="w-3 h-3 shrink-0" />
            {isPdf ? 'PDF' : 'File'}
          </span>
        )
      ) : !localFile && !doc.attachmentKey && doc.cloudUrl ? (
        <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 font-medium whitespace-nowrap">
          <Link2 className="w-3 h-3 shrink-0" />
          Link
        </span>
      ) : null;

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
        className={`relative flex flex-col rounded-2xl border overflow-hidden transition-all duration-200 select-none [-webkit-touch-callout:none] cursor-pointer active:scale-[0.985] shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.48),0_1px_3px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] ${cardSurfaceClass} ${getHapticCardClass(itemKey)}`}
      >
        {renderHoldProgressBar(itemKey)}

        {isGrid ? (
          (() => {
            const gridMetaItems = doc.issueDate
              ? metaItems.filter((item) => item !== doc.issueDate)
              : metaItems;
            return (
              <div className="flex flex-col flex-1 px-2.5 pb-2.5 gap-1.5">
                <div className="-mx-2.5 flex items-start justify-between gap-1 pr-1.5">
                  {ribbonLabel ? (
                    <span
                      className={`pointer-events-none self-start max-w-[74%] truncate px-2 py-1 rounded-br-xl border-b border-r text-[9.5px] font-bold uppercase tracking-wider leading-none ${ribbonClass}`}
                    >
                      {ribbonLabel}
                    </span>
                  ) : (
                    <span />
                  )}
                  <div className="flex items-center gap-0.5 pt-1 shrink-0">
                    {doc.pinned && (
                      <Star
                        aria-label="In evidenza"
                        className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0"
                      />
                    )}
                    {selectionMode ? (
                      <span
                        aria-hidden="true"
                        className={`w-6 h-6 inline-flex items-center justify-center ${
                          isRowSelected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-300 dark:text-stone-600'
                        }`}
                      >
                        {isRowSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                      </span>
                    ) : (
                      <button
                        type="button"
                        data-no-longpress="true"
                        aria-label={`Azioni per ${doc.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('light');
                          onOpenDocActionSheet(row);
                        }}
                        className="w-6 h-6 rounded-lg inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:bg-slate-100 dark:hover:bg-spesa-subtle shrink-0"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${catStyle.surfaceBg}`}
                  >
                    {origin.isApplianceOrArticle && !hideLinkedProduct && origin.imageUrl ? (
                      <img
                        src={origin.imageUrl}
                        alt=""
                        className="w-8 h-8 rounded-lg object-cover bg-white"
                      />
                    ) : (
                      <CatIcon className={`w-4 h-4 ${catStyle.iconColor}`} />
                    )}
                  </div>
                  <h3 className="text-[13px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-[1.2] line-clamp-2 break-words min-w-0">
                    {scopedTitle}
                  </h3>
                </div>

                {isLavoroDoc ? (
                  (Boolean(cleanRowProvider) && !providerRedundantInGroup) ||
                  showCedolinoHolderInMeta ? (
                    <div className="flex items-baseline gap-1 text-[11px] text-slate-500 dark:text-stone-400 leading-snug min-w-0">
                      {!providerRedundantInGroup && cleanRowProvider && (
                        <span className="truncate min-w-0">{cleanRowProvider}</span>
                      )}
                      {showCedolinoHolderInMeta && (
                        <span className="font-medium text-slate-700 dark:text-stone-300 whitespace-nowrap shrink-0">
                          {!providerRedundantInGroup && cleanRowProvider ? '· ' : ''}
                          {cedolinoHolderLabel}
                        </span>
                      )}
                    </div>
                  ) : null
                ) : (
                  gridMetaItems.length > 0 && (
                    <div className="text-[11px] text-slate-500 dark:text-stone-400 leading-snug truncate">
                      {gridMetaItems.join(' · ')}
                    </div>
                  )
                )}

                {expiryNotice && (
                  <div
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold tabular-nums leading-tight ${
                      isExpired
                        ? 'text-rose-600 dark:text-rose-400'
                        : isSoon
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-slate-500 dark:text-stone-400'
                    }`}
                  >
                    <Clock className="w-3 h-3 shrink-0" />
                    <span className="truncate">{expiryNotice.text}</span>
                  </div>
                )}

                <div className="mt-auto pt-1.5 border-t border-slate-100 dark:border-spesa-border/75 flex items-center justify-between gap-1.5 text-[10.5px] tabular-nums min-w-0">
                  <span className="shrink-0">
                    {compactGridStatusNode || (
                      <span className="text-slate-400 dark:text-stone-500">
                        {doc.issueDate || 'Scheda'}
                      </span>
                    )}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {compactGridStatusNode && doc.issueDate && (
                      <span className="text-slate-400 dark:text-stone-500 whitespace-nowrap">
                        {doc.issueDate}
                      </span>
                    )}
                    {hasRemLink && (
                      <button
                        type="button"
                        data-no-longpress="true"
                        onClick={(e) => {
                          e.stopPropagation();
                          triggerHaptic('light');
                          onOpenReminders?.(linkedReminderByDocId.get(doc.id)?.id);
                        }}
                        aria-label="Apri in Promemoria"
                        className="inline-flex items-center text-amber-700 dark:text-amber-300 shrink-0"
                      >
                        <Bell className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })()
        ) : (
          <div className={`relative ${ribbonLabel ? 'pt-7' : 'pt-3'} px-3.5 pb-3 flex items-start gap-3`}>
            {ribbonLabel && (
              <span
                className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[70%] truncate px-2.5 py-1 rounded-br-xl border-b border-r text-[9.5px] font-bold uppercase tracking-wider leading-none ${ribbonClass}`}
              >
                {ribbonLabel}
              </span>
            )}

            {selectionMode && (
              <span
                aria-hidden="true"
                className={`pt-2 shrink-0 ${
                  isRowSelected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-300 dark:text-stone-600'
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
              <div className="flex items-start gap-1.5 min-w-0">
                <h3 className="text-[14.5px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-snug line-clamp-2 break-words min-w-0">
                  {scopedTitle}
                </h3>
                {doc.pinned && (
                  <Star
                    aria-label="In evidenza"
                    className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0 mt-1"
                  />
                )}
              </div>

              <div className="text-[12px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-slate-500 dark:text-stone-400 leading-relaxed tabular-nums">
                {metaItems.map((item, idx) => (
                  <React.Fragment key={`${row.rowKey}-m-${idx}`}>
                    {idx > 0 && <span aria-hidden="true">·</span>}
                    <span
                      className={
                        idx === 0 && !providerRedundantInGroup
                          ? 'font-medium text-slate-700 dark:text-stone-200'
                          : undefined
                      }
                    >
                      {item}
                    </span>
                  </React.Fragment>
                ))}
                {fileStatusNode && (
                  <>
                    {metaItems.length > 0 && <span aria-hidden="true">·</span>}
                    {fileStatusNode}
                  </>
                )}
              </div>

              {expiryNotice && (
                <div
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold tabular-nums ${
                    isExpired
                      ? 'text-rose-600 dark:text-rose-400'
                      : isSoon
                        ? 'text-amber-700 dark:text-amber-300'
                        : 'text-slate-500 dark:text-stone-400'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  <span>{expiryNotice.text}</span>
                </div>
              )}

              {displayNotes && (
                <p className="text-xs text-slate-500 dark:text-stone-400 line-clamp-1">
                  {displayNotes}
                </p>
              )}

              {(hasCarLink || hasRemLink) && (
                <div className="flex flex-wrap items-center gap-3 pt-0.5 text-[11.5px] font-semibold">
                  {hasCarLink && (
                    <button
                      type="button"
                      data-no-longpress="true"
                      onClick={(e) => {
                        e.stopPropagation();
                        triggerHaptic('light');
                        onOpenCar?.();
                      }}
                      className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 hover:underline whitespace-nowrap"
                    >
                      <Car className="w-3 h-3 shrink-0" />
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
                        onOpenReminders?.(linkedReminderByDocId.get(doc.id)?.id);
                      }}
                      className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap"
                    >
                      <Bell className="w-3 h-3 shrink-0" />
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
              className="min-w-[40px] min-h-[40px] -mr-1.5 -mt-1 inline-flex items-center justify-center rounded-xl text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 active:bg-slate-100 dark:active:bg-spesa-subtle shrink-0"
            >
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
        )}
      </article>
    );
  }

  function renderMobileBillRow(b: UnifiedBillShareItem): React.ReactNode {
    const localFile = b.fileKey ? vaultMeta[b.fileKey] : undefined;
    const canOpen = !readOnly && Boolean(localFile);
    const selectKey = `bill:${b.id}`;
    const isBillSelected = selectedItemKeys.has(selectKey);
    const itemKey = `mbill_${b.id}`;
    const isGrid = layoutMode === 'grid';

    const billRibbonLabel =
      b.kind === 'luce'
        ? 'Luce'
        : b.kind === 'acqua'
          ? 'Acqua'
          : b.kind === 'tari'
            ? 'TARI'
            : 'GSE';
    const billRibbonClass =
      b.kind === 'luce'
        ? 'bg-amber-50/95 dark:bg-amber-500/18 text-amber-800 dark:text-amber-200 border-amber-200/90 dark:border-amber-500/30'
        : b.kind === 'acqua'
          ? 'bg-sky-50/95 dark:bg-sky-500/18 text-sky-800 dark:text-sky-200 border-sky-200/90 dark:border-sky-500/30'
          : b.kind === 'tari'
            ? 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200 border-slate-200/90 dark:border-spesa-border'
            : 'bg-emerald-50/95 dark:bg-emerald-500/18 text-emerald-800 dark:text-emerald-200 border-emerald-200/90 dark:border-emerald-500/30';

    const cardSurfaceClass =
      selectionMode && isBillSelected
        ? 'border-brand-400/85 dark:border-brand-400/55 bg-brand-50/55 dark:bg-brand-500/10'
        : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95';

    const amountText = `${b.kind === 'gse' ? '+' : ''}${b.amount.toFixed(2).replace('.', ',')} €`;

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
        className={`relative flex flex-col rounded-2xl border overflow-hidden transition-all duration-200 select-none [-webkit-touch-callout:none] cursor-pointer active:scale-[0.985] shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.48),0_1px_3px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] ${cardSurfaceClass} ${getHapticCardClass(itemKey)}`}
      >
        {renderHoldProgressBar(itemKey)}

        {isGrid ? (
          <div className="flex flex-col flex-1 px-2.5 pb-2.5 gap-2">
            <div className="-mx-2.5 flex items-start justify-between gap-1 pr-1.5">
              <span
                className={`pointer-events-none self-start px-2.5 py-1 rounded-br-xl border-b border-r text-[9.5px] font-bold uppercase tracking-wider leading-none ${billRibbonClass}`}
              >
                {billRibbonLabel}
              </span>
              {selectionMode ? (
                <span
                  aria-hidden="true"
                  className={`pt-1 pr-0.5 ${
                    isBillSelected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-300 dark:text-stone-600'
                  }`}
                >
                  {isBillSelected ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                </span>
              ) : (
                <button
                  type="button"
                  data-no-longpress="true"
                  aria-label={`Azioni per ${b.displayTitle}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerHaptic('light');
                    onOpenBillActionSheet(b);
                  }}
                  className="w-6 h-6 mt-1 rounded-lg inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:bg-slate-100 dark:hover:bg-spesa-subtle shrink-0"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="space-y-0.5 min-w-0">
              <h3 className="text-[13px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-[1.22] line-clamp-2 break-words">
                {b.displayTitle}
              </h3>
              <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                {b.subtitleParts.join(' · ')}
              </div>
            </div>

            <div className="mt-auto pt-1.5 border-t border-slate-100 dark:border-spesa-border/75 flex items-baseline justify-between gap-1 tabular-nums">
              <span
                className={`font-mono text-[13.5px] font-bold leading-none ${
                  b.kind === 'gse'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-900 dark:text-stone-100'
                }`}
              >
                {amountText}
              </span>
              {localFile ? (
                <span className="text-[10.5px] font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                  PDF
                </span>
              ) : !readOnly && b.fileKey ? (
                <button
                  type="button"
                  data-no-longpress="true"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAttachBillPdf(b.fileKey);
                  }}
                  className="text-[10.5px] font-semibold text-brand-700 dark:text-brand-300 shrink-0"
                >
                  Allega
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="relative pt-7 px-3.5 pb-3 flex items-center gap-3">
            <span
              className={`pointer-events-none absolute top-0 left-0 z-10 px-2.5 py-1 rounded-br-xl border-b border-r text-[9.5px] font-bold uppercase tracking-wider leading-none ${billRibbonClass}`}
            >
              {billRibbonLabel}
            </span>

            {selectionMode && (
              <span
                aria-hidden="true"
                className={`shrink-0 ${
                  isBillSelected ? 'text-brand-600 dark:text-brand-400' : 'text-slate-300 dark:text-stone-600'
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
              <h3 className="text-[14.5px] font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-snug truncate">
                {b.displayTitle}
              </h3>
              <div className="text-[12px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                {b.subtitleParts.join(' · ')}
              </div>
              {localFile ? (
                <div className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-400">
                  <FileCheck2 className="w-3 h-3 shrink-0" />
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
                  className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-brand-700 dark:text-brand-300 hover:underline"
                >
                  <FileUp className="w-3 h-3 shrink-0" />
                  <span>Allega PDF</span>
                </button>
              ) : null}
            </div>

            <div className="flex items-center gap-0.5 shrink-0">
              <span
                className={`font-mono text-[13.5px] font-bold tabular-nums ${
                  b.kind === 'gse'
                    ? 'text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-900 dark:text-stone-100'
                }`}
              >
                {amountText}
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
                className="min-w-[40px] min-h-[40px] -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 active:bg-slate-100 dark:active:bg-spesa-subtle"
              >
                <MoreHorizontal className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}
      </article>
    );
  }

  // ==================== PORTALED FLOATING LIQUID-GLASS CAPSULE & SEARCH DRAWER ====================
  const bottomDockPortalNode = (
    <div
      ref={portalRef}
      className={`group/portal md:hidden fixed left-0 right-0 flex flex-col justify-end pointer-events-none ${
        drawerOpen ? 'top-0 bottom-0 z-[75]' : 'bottom-0 z-40'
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
          className="pointer-events-auto absolute inset-0 w-full h-full appearance-none border-0 p-0 m-0 touch-none select-none !cursor-default bg-stone-950/25 dark:bg-black/50 backdrop-blur-[2px]"
        />
      )}

      <div
        className={`relative z-10 w-full max-w-lg mx-auto px-3.5 flex flex-col justify-end ${
          drawerOpen
            ? 'pointer-events-auto pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] group-data-[kb=1]/portal:pb-2 max-h-[min(420px,78%)]'
            : 'pb-[max(0.85rem,env(safe-area-inset-bottom))]'
        }`}
      >
        {/* Live matching results card directly above keyboard while typing (Promemoria style) */}
        {drawerOpen && searchQuery.trim() !== '' && (
          <div className="mb-2.5 flex-1 min-h-0 flex flex-col overflow-hidden rounded-3xl bg-white/92 dark:bg-spesa-card/92 backdrop-blur-2xl backdrop-saturate-[185%] border border-white/95 dark:border-white/[0.18] ring-1 ring-slate-900/[0.06] dark:ring-black/35 shadow-[0_14px_40px_-8px_rgba(15,23,42,0.24)] dark:shadow-[0_18px_44px_-8px_rgba(0,0,0,0.82)]">
            <div className="px-4 py-2 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
              <span className="text-[11.5px] font-bold uppercase tracking-wide text-slate-500 dark:text-stone-400 tabular-nums">
                Risultati ({drawerLiveResults.docs.length + drawerLiveResults.bills.length})
              </span>
              <button
                type="button"
                onClick={closeDrawer}
                className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-300 cursor-pointer"
              >
                Vedi lista
              </button>
            </div>
            <div
              ref={resultsScrollRef}
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-100 dark:divide-spesa-border/80"
            >
              {drawerLiveResults.docs.length === 0 && drawerLiveResults.bills.length === 0 ? (
                <div className="px-4 py-5 text-center text-[12px] text-slate-500 dark:text-stone-400">
                  Nessun documento trovato per &ldquo;{searchQuery.trim()}&rdquo;.
                </div>
              ) : (
                <>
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
                        className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-spesa-subtle/60 active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100 truncate">
                            {row.doc.title}
                          </div>
                          <div className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate">
                            {row.doc.provider} · {row.origin.label}
                          </div>
                        </div>
                        <Eye className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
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
                      className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-slate-50 dark:hover:bg-spesa-subtle/60 active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-[13.5px] font-bold text-slate-900 dark:text-stone-100 truncate">
                          {bill.displayTitle}
                        </div>
                        <div className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate tabular-nums">
                          {bill.subtitleParts.join(' · ')}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-800 dark:text-stone-100 shrink-0">
                        {bill.amount.toFixed(2).replace('.', ',')} €
                      </span>
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        )}

        {/* Single-Row Floating Liquid-Glass Capsule (exact Promemoria match) */}
        <form
          ref={idleFormRef}
          onSubmit={handleSearchFormSubmit}
          onClick={activateDrawerFromClick}
          className="pointer-events-auto w-full rounded-full backdrop-blur-2xl backdrop-saturate-[190%] bg-gradient-to-b from-white/92 via-white/82 to-white/76 dark:from-spesa-strong/82 dark:via-spesa-subtle/76 dark:to-spesa-card/88 border border-white/95 dark:border-white/[0.24] ring-1 ring-slate-900/[0.09] dark:ring-black/35 shadow-[0_14px_34px_-6px_rgba(15,23,42,0.24),0_4px_12px_-2px_rgba(15,23,42,0.10),inset_0_1.5px_0_rgba(255,255,255,0.96),inset_0_-1px_0_rgba(15,23,42,0.05)] dark:shadow-[0_16px_38px_-6px_rgba(0,0,0,0.80),0_4px_14px_-2px_rgba(0,0,0,0.45),inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-1px_0_rgba(0,0,0,0.35)] pl-2 pr-1.5 py-1.5 flex items-center gap-2"
        >
          <span
            className="w-9 h-9 rounded-full shrink-0 inline-flex items-center justify-center border bg-emerald-500/14 dark:bg-emerald-400/20 border-emerald-500/25 dark:border-emerald-300/25 text-emerald-700 dark:text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
            aria-hidden="true"
          >
            <Search className="w-[16px] h-[16px]" strokeWidth={2.3} />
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
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                closeDrawer();
              }
            }}
            placeholder="Cerca documenti..."
            aria-label="Cerca documenti"
            className="flex-1 min-w-0 bg-transparent border-0 outline-none focus:outline-none focus:ring-0 text-[16px] sm:text-[14.5px] font-medium text-slate-900 dark:text-stone-100 placeholder:text-slate-500/80 dark:placeholder:text-stone-400/90 py-1"
          />

          {searchQuery && (
            <button
              type="button"
              data-bar-action="true"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                onChangeSearchQuery('');
                inputRef.current?.focus({ preventScroll: true });
              }}
              aria-label="Svuota ricerca"
              className="w-8 h-8 rounded-full inline-flex items-center justify-center text-slate-500 dark:text-stone-300 hover:bg-slate-900/10 dark:hover:bg-white/15 shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {!readOnly && (
            <button
              type="button"
              data-bar-action="true"
              disabled={autoImporting}
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                if (drawerOpen) closeDrawer();
                setActivePicker('add');
              }}
              aria-label="Nuovo documento"
              className="min-h-[38px] px-3.5 rounded-full bg-gradient-to-br from-emerald-600 to-emerald-500 dark:from-emerald-500 dark:to-emerald-400 text-white dark:text-stone-950 text-[13px] font-bold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 shadow-[0_4px_12px_-2px_rgba(16,185,129,0.45)] active:scale-[0.95] transition-all cursor-pointer disabled:opacity-45"
            >
              <Plus className="w-4 h-4 stroke-[2.6]" />
              <span>Nuovo</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );

  // ==================== PICKER & SETTINGS SWIPEABLE SHEETS (z-[80]) ====================
  const pickerPortalNode = activePicker ? (
    <SwipeableSheet
      onDismiss={() => setActivePicker(null)}
      mobileBreakpoint="always"
      backdropClassName="md:hidden fixed inset-0 z-[80] bg-stone-950/60 backdrop-blur-[2px] flex items-end justify-center animate-sheet-backdrop-in"
      sheetClassName="w-full max-w-lg rounded-t-3xl bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-2xl max-h-[min(85vh,100%)] flex flex-col animate-sheet-slide-up"
      ariaLabel={
        activePicker === 'category'
          ? 'Filtra documenti'
          : activePicker === 'sort'
            ? 'Ordina e raggruppa'
            : activePicker === 'link'
              ? 'Importa da link'
              : activePicker === 'settings'
                ? 'Vista e Impostazioni Documenti'
                : 'Aggiungi o importa documento'
      }
    >
      <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong mx-auto mb-2 shrink-0" />
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-spesa-border shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          {activePicker === 'settings' && (
            <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          )}
          <h3 className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
            {activePicker === 'category'
              ? 'Filtra archivio'
              : activePicker === 'sort'
                ? 'Ordina & vista'
                : activePicker === 'link'
                  ? 'Importa da link'
                  : activePicker === 'settings'
                    ? 'Impostazioni Documenti'
                    : 'Nuovo documento'}
          </h3>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {activePicker === 'settings' && activeSettingsOrFilterBadgeCount > 0 && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onResetAllFilters();
                if (billSortBy !== 'date_desc') onChangeBillSortBy('date_desc');
                if (sortBy !== 'pinned_name') onChangeSortBy('pinned_name', 'asc');
                else if (sortDirection !== 'asc') onToggleSortDirection();
              }}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer"
            >
              Azzera
            </button>
          )}
          <button
            type="button"
            onClick={() => setActivePicker(null)}
            className="min-h-[44px] px-3.5 rounded-xl text-[13px] font-semibold text-slate-600 dark:text-stone-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            Chiudi
          </button>
        </div>
      </div>

      <div className="overflow-y-auto overscroll-contain py-3 space-y-2">
        {activePicker === 'settings' ? (
          <div className="space-y-5">
            {/* Sezione 1: Visualizzazione (Promemoria style) */}
            <div className="space-y-1.5">
              <div className="px-1 flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  Visualizzazione
                </span>
                <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                  Salvata per account
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'grid', label: 'Griglia', Icon: LayoutGrid },
                    { id: 'list', label: 'Elenco', Icon: List },
                  ] as const
                ).map((opt) => {
                  const active = layoutMode === opt.id;
                  const ModeIcon = opt.Icon;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => changeLayoutMode(opt.id)}
                      className={`min-h-[42px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center justify-center gap-2 transition-all active:scale-[0.97] cursor-pointer ${
                        active
                          ? 'bg-emerald-50/95 dark:bg-emerald-500/18 border-emerald-400/85 dark:border-emerald-400/50 text-emerald-800 dark:text-emerald-200'
                          : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200/80 dark:border-spesa-border text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <ModeIcon className="w-4 h-4 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border overflow-hidden">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showKpis}
                  onClick={toggleShowKpis}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100">
                      Mostra schede riepilogo
                    </div>
                    <div className="text-[11.5px] text-slate-500 dark:text-stone-400">
                      Archivio, periodici e scadenze in cima
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                      showKpis
                        ? 'bg-emerald-600 dark:bg-emerald-500 justify-end'
                        : 'bg-slate-300 dark:bg-spesa-strong justify-start'
                    }`}
                  >
                    <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                  </span>
                </button>
              </div>
            </div>

            {/* Sezione 2: Ordinamento (inline, no nested sub-sheet!) */}
            <div className="space-y-1.5">
              <div className="px-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                <ArrowUpDown className="w-3.5 h-3.5" />
                Ordinamento
              </div>
              {originFilter === 'bollette' || activeTab === 'bollette' ? (
                <>
                  {(() => {
                    const billParts = billSortOptionToParts(billSortBy);
                    return (
                      <SettingsSortList
                        value={billParts.key}
                        direction={billParts.dir}
                        options={[
                          { key: 'date', label: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                          { key: 'amount', label: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                          { key: 'name', label: 'Titolo', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                        ]}
                        accent="emerald"
                        onSelect={(key, dir) => onChangeBillSortBy(partsToBillSortOption(key, dir))}
                      />
                    );
                  })()}
                  {billKindFilter === 'all' && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border overflow-hidden">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={groupBillsByType}
                        onClick={() => {
                          triggerHaptic('selection');
                          onToggleGroupBillsByType();
                        }}
                        className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100">
                            Raggruppa per tipologia
                          </div>
                          <div className="text-[11.5px] text-slate-500 dark:text-stone-400">
                            Luce, Acqua, TARI e GSE separati
                          </div>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                            groupBillsByType
                              ? 'bg-emerald-600 dark:bg-emerald-500 justify-end'
                              : 'bg-slate-300 dark:bg-spesa-strong justify-start'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <SettingsSortList
                    value={sortBy}
                    direction={sortDirection}
                    options={DOC_SORT_OPTIONS.map((opt) => ({
                      key: opt.key,
                      label: opt.label,
                      defaultDir: opt.defaultDir,
                      ascLabel: opt.ascLabel,
                      descLabel: opt.descLabel,
                    }))}
                    accent="emerald"
                    onSelect={(key, nextDir) => {
                      if (key === sortBy) {
                        if (nextDir !== sortDirection) onToggleSortDirection();
                      } else {
                        onChangeSortBy(key, nextDir);
                      }
                    }}
                  />
                  {linkedProductFilterOptions.items.length > 0 && productFilter === 'all' && (
                    <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border overflow-hidden">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={groupByProduct}
                        onClick={() => {
                          triggerHaptic('selection');
                          onToggleGroupByProduct();
                        }}
                        className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100">
                            Raggruppa per prodotto
                          </div>
                          <div className="text-[11.5px] text-slate-500 dark:text-stone-400">
                            Unisce gli allegati dello stesso articolo
                          </div>
                        </div>
                        <span
                          aria-hidden="true"
                          className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                            groupByProduct
                              ? 'bg-emerald-600 dark:bg-emerald-500 justify-end'
                              : 'bg-slate-300 dark:bg-spesa-strong justify-start'
                          }`}
                        >
                          <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Sezione 3: Filtri rapidi */}
            <div className="space-y-2">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Filtri rapidi
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                {(expiryStats.totalAttentionCount > 0 || expiryOnlyFilter) && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={expiryOnlyFilter}
                    onClick={() => {
                      triggerHaptic('selection');
                      onToggleExpiryOnly();
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100">
                        Solo in scadenza o scaduti
                      </div>
                      <div className="text-[11.5px] text-slate-500 dark:text-stone-400">
                        {expiryStats.totalAttentionCount} documenti richiedono attenzione
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 inline-flex items-center ${
                        expiryOnlyFilter
                          ? 'bg-amber-600 dark:bg-amber-500 justify-end'
                          : 'bg-slate-300 dark:bg-spesa-strong justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActivePicker('category');
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100">
                      Sezione, categoria o prodotto
                    </div>
                    <div className="text-[11.5px] text-slate-500 dark:text-stone-400 truncate">
                      {hasAnyActiveFilter ? activeCategoryChipLabel : 'Tutto l’archivio'}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                </button>
              </div>

              {yearFilterOptions.length > 0 && (
                <div className="flex flex-wrap gap-1.5 px-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onChangeYearFilter('all');
                    }}
                    className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                      yearFilter === 'all'
                        ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                    }`}
                  >
                    Tutti gli anni
                  </button>
                  {yearFilterOptions.map((opt) => (
                    <button
                      key={opt.year}
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        onChangeYearFilter(opt.year);
                      }}
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold tabular-nums cursor-pointer ${
                        yearFilter === opt.year
                          ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                          : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {opt.year}
                    </button>
                  ))}
                </div>
              )}

              {(originFilter === 'bollette' || activeTab === 'bollette') && (
                <div className="space-y-1.5 px-0.5">
                  <div className="flex flex-wrap gap-1.5">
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
                            className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold tabular-nums cursor-pointer ${
                              active
                                ? 'bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950'
                                : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                            }`}
                          >
                            {opt.label} ({opt.count})
                          </button>
                        );
                      })}
                  </div>
                  {billKindFilter === 'acqua' && waterBillsCount > 0 && (
                    <button
                      type="button"
                      disabled={repairingWaterPeriods}
                      onClick={() => {
                        setActivePicker(null);
                        void onRepairWaterPeriods();
                      }}
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-3.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200 text-xs font-semibold cursor-pointer"
                    >
                      {repairingWaterPeriods ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <RefreshCw className="w-4 h-4" />
                      )}
                      <span>Analizza periodi bollette acqua</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Sezione 4: Archivio */}
            <div className="space-y-1.5">
              <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                Archivio
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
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
                      setActivePicker(null);
                    }}
                    className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <CheckSquare className="w-[18px] h-[18px] text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {selectionMode ? 'Termina selezione ZIP' : 'Seleziona per ZIP'}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                  </button>
                )}
                {!readOnly && unencryptedSensitiveCount > 0 && (
                  <button
                    type="button"
                    disabled={batchEncrypting}
                    onClick={() => {
                      triggerHaptic('light');
                      setActivePicker(null);
                      onEncryptSensitiveDocuments();
                    }}
                    className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer disabled:opacity-55"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <ShieldCheck className="w-[18px] h-[18px] text-amber-600 dark:text-amber-400 shrink-0" />
                      <span className="text-[13.5px] font-semibold text-amber-800 dark:text-amber-200 truncate">
                        {batchEncrypting
                          ? 'Cifratura in corso...'
                          : `Cifra ${unencryptedSensitiveCount} sensibili`}
                      </span>
                    </div>
                    <ChevronRight className="w-4 h-4 text-amber-600/70 dark:text-amber-400/70 shrink-0" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setActivePicker(null);
                    onOpenStorageSheet();
                  }}
                  className="w-full min-h-[52px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Database className="w-[18px] h-[18px] text-slate-500 dark:text-stone-400 shrink-0" />
                    <span className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100 truncate">
                      Archivio e cache offline
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500 dark:text-stone-400 tabular-nums shrink-0">
                    {vaultStats.cachedCount}/{vaultStats.totalFiles}
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : activePicker === 'category' ? (
          <>
            <div className="pt-0.5 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-stone-400">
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
                  label: 'Casa & Mutuo',
                  count: originCounts.documenti,
                  active: originFilter === 'documenti',
                  onPick: () => onSelectSegment('documenti'),
                },
                {
                  id: 'lavoro' as const,
                  label: 'Cedolini & CU',
                  count: originCounts.lavoro,
                  active: originFilter === 'lavoro',
                  onPick: () => onSelectSegment('lavoro'),
                },
                {
                  id: 'identita' as const,
                  label: 'Identità & Anagrafe',
                  count: originCounts.identita,
                  active: originFilter === 'identita',
                  onPick: () => onSelectSegment('identita'),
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
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                    : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-transparent'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                <span className="inline-flex items-center gap-2 shrink-0">
                  <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
                    {opt.count}
                  </span>
                  {opt.active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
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
                    : 'bg-slate-50 dark:bg-spesa-canvas/65 text-amber-700 dark:text-amber-300 border border-transparent'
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
                <div className="pt-2 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-stone-400">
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
                        ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                        : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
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
                          ? 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950'
                          : 'bg-slate-100 dark:bg-spesa-subtle text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      {opt.year} ({opt.count})
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="pt-2 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-stone-400">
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
                      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-100 border border-emerald-400/70 dark:border-emerald-400/45'
                      : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-transparent'
                  }`}
                >
                  <span className="truncate">{cat}</span>
                  <span className="inline-flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
                      {categoryCounts.get(cat) || 0}
                    </span>
                    {active && <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                  </span>
                </button>
              );
            })}

            {linkedProductFilterOptions.items.length > 0 && (
              <>
                <div className="pt-2 pb-0.5 px-1 text-xs font-semibold text-slate-500 dark:text-stone-400">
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
                          : 'bg-slate-50 dark:bg-spesa-canvas/65 text-slate-800 dark:text-stone-200 border border-transparent'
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
                        <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-stone-500">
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
                <div className="px-1 text-xs font-semibold text-slate-500 dark:text-stone-400">
                  Ordina bollette
                </div>
                {(() => {
                  const billParts = billSortOptionToParts(billSortBy);
                  return (
                    <SettingsSortList
                      value={billParts.key}
                      direction={billParts.dir}
                      options={[
                        { key: 'date', label: 'Data', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                        { key: 'amount', label: 'Importo', defaultDir: 'desc', ascLabel: 'Dal più basso', descLabel: 'Dal più alto' },
                        { key: 'name', label: 'Titolo', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                      ]}
                      accent="emerald"
                      onSelect={(key, dir) => onChangeBillSortBy(partsToBillSortOption(key, dir))}
                    />
                  );
                })()}
                {billKindFilter === 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleGroupBillsByType();
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100 dark:bg-spesa-subtle flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-100"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Raggruppa per tipologia (Luce, Acqua, TARI, GSE)</span>
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      {groupBillsByType ? 'Sì' : 'No'}
                    </span>
                  </button>
                )}
              </>
            ) : (
              <>
                <div className="px-1 text-xs font-semibold text-slate-500 dark:text-stone-400">
                  Ordina documenti
                </div>
                <SettingsSortList
                  value={sortBy}
                  direction={sortDirection}
                  options={DOC_SORT_OPTIONS.map((opt) => ({
                    key: opt.key,
                    label: opt.label,
                    defaultDir: opt.defaultDir,
                    ascLabel: opt.ascLabel,
                    descLabel: opt.descLabel,
                  }))}
                  accent="emerald"
                  onSelect={(key, nextDir) => {
                    if (key === sortBy) {
                      if (nextDir !== sortDirection) onToggleSortDirection();
                    } else {
                      onChangeSortBy(key, nextDir);
                    }
                  }}
                />

                {linkedProductFilterOptions.items.length > 0 && productFilter === 'all' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      onToggleGroupByProduct();
                    }}
                    className="w-full min-h-[46px] px-3.5 rounded-2xl bg-slate-100 dark:bg-spesa-subtle flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-stone-100"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Raggruppa allegati per prodotto</span>
                    </span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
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
            <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
              Incolla il link diretto a un PDF, manuale o pagina: scarica e abbina automaticamente il documento.
            </p>
            <input
              type="url"
              required
              disabled={autoImporting}
              value={importLinkUrl}
              onChange={(e) => onChangeImportLinkUrl(e.target.value)}
              placeholder="https://... (PDF, manuale o pagina)"
              className="w-full min-h-[46px] px-3.5 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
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
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-800 dark:text-stone-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-emerald-500"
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
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong space-y-2">
                    <input
                      type="text"
                      value={importLinkProductQuery}
                      onChange={(e) => onChangeImportLinkProductQuery(e.target.value)}
                      placeholder="Cerca prodotto..."
                      className="w-full h-10 px-3 text-base bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-lg text-slate-900 dark:text-stone-100"
                    />
                    <div className="max-h-36 overflow-y-auto divide-y divide-slate-200/70 dark:divide-spesa-border rounded-lg border border-slate-200/80 dark:border-spesa-border bg-white dark:bg-spesa-card">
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
                            className="w-full min-h-[40px] px-3 py-1.5 text-left text-xs font-medium text-slate-800 dark:text-stone-100 truncate"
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
              className="w-full min-h-[48px] px-4 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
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
              className="w-full min-h-[54px] px-4 py-3 rounded-2xl bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition-transform disabled:opacity-60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Sparkles className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Carica file o foto</div>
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
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl bg-slate-100 dark:bg-spesa-subtle text-slate-900 dark:text-stone-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Upload className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Nuovo documento manuale</div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    Scegli categoria, scadenza, note e allegato
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
            </button>

            <button
              type="button"
              disabled={autoImporting}
              onClick={() => {
                triggerHaptic('light');
                setActivePicker('link');
              }}
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl border border-slate-200 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 text-slate-900 dark:text-stone-100 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Link2 className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-sm font-bold truncate">Importa da link web / PDF</div>
                  <div className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                    Scarica un manuale o documento da URL
                  </div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
            </button>
          </div>
        )}
      </div>
    </SwipeableSheet>
  ) : null;

  return (
    <div className="md:hidden pb-[calc(6.5rem+env(safe-area-inset-bottom))] space-y-4 select-none [-webkit-touch-callout:none]">
      {/* ==================== PROMEMORIA-STYLE 1-ROW HEADER ==================== */}
      <header className="flex items-center justify-between gap-2 min-h-[44px]">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none truncate">
            Documenti
          </h1>
          {readOnly && (
            <p className="text-[11.5px] font-medium text-amber-700 dark:text-amber-300 mt-1">
              Sola lettura · accedi per modificare
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            setActivePicker('settings');
          }}
          aria-label="Impostazioni Documenti"
          className="relative w-11 h-11 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card text-slate-800 dark:text-stone-100 inline-flex items-center justify-center shrink-0 shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)] active:scale-[0.97] transition-transform cursor-pointer"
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
      </header>

      <AccessUnlockBanner
        warmSurface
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

      {/* ==================== HERO BENTO KPI STRIP (GRIGLIA / ELENCO) ==================== */}
      {showKpis && (
        <section>
          {layoutMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {heroKpiCards.map((card) => {
                const interactive = Boolean(card.onClick);
                const TagEl = interactive ? 'button' : 'div';
                return (
                  <TagEl
                    key={card.id}
                    {...(interactive
                      ? {
                          type: 'button' as const,
                          onClick: card.onClick,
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

                    <DocumentsMetricArt kind={card.art} warn={card.warn} className="w-11 h-11" />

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
                const interactive = Boolean(card.onClick);
                const TagEl = interactive ? 'button' : 'div';
                return (
                  <TagEl
                    key={card.id}
                    {...(interactive
                      ? {
                          type: 'button' as const,
                          onClick: card.onClick,
                        }
                      : {})}
                    className={`w-full min-h-[68px] rounded-2xl border ${card.surfaceClass} px-3.5 py-2.5 flex items-center justify-between gap-3 text-left ${
                      interactive
                        ? 'active:scale-[0.985] transition-all touch-manipulation select-none'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <DocumentsMetricArt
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

      {/* ==================== COMPACT ACTIVE FILTER ESCAPE CHIP ==================== */}
      {hasAnyActiveFilter && (
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 inline-flex items-stretch rounded-2xl border bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-100 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActivePicker('category');
              }}
              aria-label="Cambia sezione o filtro"
              className="min-w-0 min-h-[38px] px-3 text-xs font-semibold inline-flex items-center gap-1.5 active:bg-black/5 dark:active:bg-white/5"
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
              className="min-w-[38px] min-h-[38px] inline-flex items-center justify-center border-l border-emerald-300/70 dark:border-emerald-500/30 active:bg-black/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <span className="text-xs font-medium text-slate-500 dark:text-stone-400 tabular-nums shrink-0">
            {visibleCount}
          </span>
        </div>
      )}

      {/* ==================== PROGRESS & STATUS NOTICES ==================== */}
      {importProgressLabel && (
        <div className="bg-emerald-50/90 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 rounded-2xl px-4 py-3 text-xs font-medium text-emerald-900 dark:text-emerald-200 flex items-center gap-2.5">
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          <span className="truncate">{importProgressLabel}</span>
        </div>
      )}

      {smartImportResults.length > 0 && (() => {
        const hasError = smartImportResults.some((item) => item.status === 'error');
        const hasDuplicate = smartImportResults.some((item) => item.status === 'duplicate');
        const cardSurface = hasError
          ? 'bg-white dark:bg-spesa-card border-rose-200 dark:border-rose-500/35'
          : hasDuplicate
            ? 'bg-white dark:bg-spesa-card border-amber-200 dark:border-amber-500/35'
            : CARD_SURFACE_EMERALD;
        return (
          <div className={`border ${cardSurface} rounded-2xl p-4 space-y-2`}>
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 flex items-center gap-2">
                {hasError ? (
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : hasDuplicate ? (
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span>Esito importazione ({smartImportResults.length})</span>
              </div>
              <button
                type="button"
                aria-label="Chiudi esito"
                onClick={onDismissSmartImportResults}
                className="min-w-[40px] min-h-[40px] -mr-2 -my-2 flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="divide-y divide-slate-200/70 dark:divide-spesa-border">
              {smartImportResults.map((item, idx) => (
                <div key={`${item.fileName}_${idx}`} className="py-2.5 first:pt-1 last:pb-0 flex items-start justify-between gap-2.5 text-xs">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="font-semibold text-slate-800 dark:text-stone-100 break-words">
                      {item.fileName}
                    </div>
                    <div className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-stone-800 text-[11px] font-bold text-slate-700 dark:text-stone-200">
                      {item.destination}
                    </div>
                    <div
                      className={`text-[11.5px] leading-snug break-words ${
                        item.status === 'ok'
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : item.status === 'duplicate'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {item.detail}
                    </div>
                  </div>
                  {item.status !== 'error' && onRevealImportedItem && (
                    <button
                      type="button"
                      onClick={() => onRevealImportedItem(item)}
                      className="min-h-[36px] px-3 rounded-xl border border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Vedi</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {statusNotice && (
        <div className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl px-4 py-3 text-xs text-slate-800 dark:text-stone-100 flex items-center justify-between gap-2`}>
          <span className="leading-relaxed">{statusNotice}</span>
          <button
            type="button"
            aria-label="Chiudi avviso"
            onClick={onDismissStatusNotice}
            className="min-w-[40px] min-h-[40px] -mr-2 -my-1 inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:text-slate-700 dark:hover:text-stone-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ==================== MULTI-SELECT ZIP BAR ==================== */}
      {(selectionMode || (yearFilter !== 'all' && visibleSelectableEntries.length > 0)) && (
        <div className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl p-3.5 space-y-2.5`}>
          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-900 dark:text-stone-100 tabular-nums">
            <span className="inline-flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              {selectionMode
                ? `${selectedVisibleEntries.length} di ${visibleSelectableEntries.length} selezionati`
                : `Anno ${yearFilter} · ${visibleSelectableEntries.length} trovati`}
            </span>
            {selectionMode && (
              <button
                type="button"
                onClick={() => onClearSelection(true)}
                className="min-h-[36px] px-2 text-xs font-semibold text-slate-500 dark:text-stone-400"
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
                className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 text-xs font-semibold text-slate-800 dark:text-stone-100 bg-slate-100 dark:bg-spesa-subtle rounded-xl whitespace-nowrap"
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
                className="min-h-[42px] flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 text-xs font-semibold text-white dark:text-stone-950 bg-emerald-600 dark:bg-emerald-500 rounded-xl disabled:opacity-50 whitespace-nowrap"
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
        <div className={`border ${CARD_SURFACE_NEUTRAL} rounded-2xl p-6 text-center space-y-3`}>
          <div className="w-11 h-11 rounded-2xl bg-slate-100 dark:bg-spesa-subtle flex items-center justify-center mx-auto">
            <FolderOpen className="w-5 h-5 text-slate-400 dark:text-stone-400" />
          </div>
          <div className="space-y-1">
            <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
              {hasAnyActiveFilter
                ? 'Nessun documento trovato'
                : 'Nessun documento archiviato'}
            </div>
            <p className="text-xs text-slate-500 dark:text-stone-400 leading-relaxed">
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
                className="min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-800 dark:text-stone-100"
              >
                Azzera filtri
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={onTriggerSmartImportFiles}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-xs font-semibold"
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
              <span className="px-3 py-1 rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-xs font-semibold shadow-sm">
                Trascina su o giù per riordinare le sezioni
              </span>
            </div>
          )}

          {sectionOrder.map((sectionKey) => {
            const isBeingDragged = draggingSection === sectionKey;
            const dragCardClass = isBeingDragged
              ? 'ring-2 ring-emerald-500/80 dark:ring-emerald-400/75 border-emerald-300 dark:border-emerald-500/60 shadow-lg scale-[1.01] transition-transform'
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
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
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
                      className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-amber-200/75 dark:border-amber-500/20 hover:opacity-80 transition-opacity active:opacity-65 cursor-pointer select-none [-webkit-touch-callout:none]"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 tabular-nums truncate">
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <span>Periodici &amp; Portali ({recurringTemplates.length})</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        {!draggingSection && recurringDueCount > 0 ? (
                          <span className="text-[11.5px] font-semibold text-amber-700 dark:text-amber-300 tabular-nums">
                            {recurringDueCount} da fare
                          </span>
                        ) : (
                          <span className="text-[11.5px] font-medium text-slate-500 dark:text-stone-400">
                            ISEE, 730, ANPR
                          </span>
                        )}
                        <ChevronDown
                          className={`w-4 h-4 text-amber-700/80 dark:text-amber-300/80 transition-transform shrink-0 ${
                            !draggingSection && periodiciExpanded ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    {!draggingSection && periodiciExpanded && (
                      <div className="rounded-2xl border border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 overflow-hidden shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08)]">
                        <RecurringDocumentsSection
                          documents={documents}
                          config={effectiveRecurringConfig}
                          vaultMeta={vaultMeta}
                          readOnly={readOnly}
                          onSaveConfig={onSaveRecurringConfig}
                          onUploadForTemplate={onUploadForRecurringTemplate}
                          onOpenLavoroSection={() => onSelectSegment('lavoro')}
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
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('auto')}
                      className="py-2 px-0.5 flex items-center justify-between gap-2 border-b border-emerald-200/75 dark:border-emerald-500/20 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('auto')}
                        aria-expanded={!draggingSection && expandedSections.auto}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left hover:opacity-80 active:opacity-65 cursor-pointer"
                      >
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <span className="text-[12.5px] font-bold uppercase tracking-wide text-emerald-700 dark:text-emerald-300 tabular-nums truncate">
                          Auto · {carPlate} ({carRows.length})
                        </span>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        {!draggingSection && onOpenCar && (
                          <button
                            type="button"
                            data-no-section-drag="true"
                            onClick={() => {
                              triggerHaptic('light');
                              onOpenCar();
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Apri</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSection('auto')}
                          aria-expanded={!draggingSection && expandedSections.auto}
                          aria-label={expandedSections.auto ? 'Comprimi Auto' : 'Espandi Auto'}
                          className="p-0.5 text-emerald-700/80 dark:text-emerald-300/80 shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              !draggingSection && expandedSections.auto ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                    {!draggingSection && expandedSections.auto && (
                      <div
                        className={
                          layoutMode === 'grid'
                            ? 'grid grid-cols-2 gap-2.5 items-stretch'
                            : 'grid grid-cols-1 gap-3'
                        }
                      >
                        {carRows.map((row) => renderMobileDocRow(row, true))}
                      </div>
                    )}
                  </section>
                );

              case 'lavoro':
                if (!showDocsSection || baseLavoroRows.length === 0) return null;
                return (
                  <section
                    key="lavoro"
                    ref={(el) => {
                      sectionElemRefs.current.lavoro = el;
                    }}
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('lavoro')}
                      className="py-2 px-0.5 flex items-center justify-between gap-2 border-b border-indigo-200/75 dark:border-indigo-500/20 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('lavoro')}
                        aria-expanded={!draggingSection && expandedSections.lavoro}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left hover:opacity-80 active:opacity-65 cursor-pointer"
                      >
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <Briefcase className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        <span className="text-[12.5px] font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300 tabular-nums truncate">
                          Cedolini &amp; CU ({lavoroRows.length})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSection('lavoro')}
                        aria-expanded={!draggingSection && expandedSections.lavoro}
                        aria-label={
                          expandedSections.lavoro ? 'Comprimi Cedolini & CU' : 'Espandi Cedolini & CU'
                        }
                        className="p-0.5 text-indigo-700/80 dark:text-indigo-300/80 shrink-0"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            !draggingSection && expandedSections.lavoro ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                    {!draggingSection && expandedSections.lavoro && (
                      <div className="space-y-1.5">
                        <div
                          role="tablist"
                          aria-label="Filtra per intestatario"
                          className="flex items-center gap-5 border-b border-slate-200/80 dark:border-spesa-border overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden px-0.5"
                        >
                          {(
                            [
                              {
                                id: 'all' as const,
                                label: 'Tutti',
                                count: lavoroHolderCounts.total,
                                underlineClass: 'border-indigo-600 dark:border-indigo-400',
                              },
                              {
                                id: 'maurizio' as const,
                                label: 'Maurizio',
                                count: lavoroHolderCounts.maurizio,
                                underlineClass: 'border-sky-500 dark:border-sky-400',
                              },
                              {
                                id: 'roberta' as const,
                                label: 'Roberta',
                                count: lavoroHolderCounts.roberta,
                                underlineClass: 'border-violet-500 dark:border-violet-400',
                              },
                              ...(lavoroHolderCounts.unassigned > 0
                                ? [
                                    {
                                      id: 'unassigned' as const,
                                      label: 'Da assegnare',
                                      count: lavoroHolderCounts.unassigned,
                                      underlineClass: 'border-amber-500 dark:border-amber-400',
                                    },
                                  ]
                                : []),
                            ] as Array<{
                              id: 'all' | CedolinoHolder | 'unassigned';
                              label: string;
                              count: number;
                              underlineClass: string;
                            }>
                          ).map((tab) => {
                            const active = lavoroHolderFilter === tab.id;
                            return (
                              <button
                                key={tab.id}
                                role="tab"
                                aria-selected={active}
                                type="button"
                                onClick={() => {
                                  triggerHaptic('selection');
                                  onChangeLavoroHolderFilter(tab.id);
                                }}
                                className={`min-h-[40px] -mb-px inline-flex items-baseline gap-1.5 py-2 text-[13px] border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                                  active
                                    ? `${tab.underlineClass} font-semibold text-slate-900 dark:text-stone-100`
                                    : 'border-transparent font-medium text-slate-500 dark:text-stone-400'
                                }`}
                              >
                                <span>{tab.label}</span>
                                <span
                                  className={`text-[11px] font-medium ${
                                    active
                                      ? 'text-slate-500 dark:text-stone-400'
                                      : 'text-slate-400 dark:text-stone-500'
                                  }`}
                                >
                                  {tab.count}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        <div
                          role="group"
                          aria-label="Filtra per tipologia"
                          className="flex items-center gap-3.5 px-0.5 pt-0.5 text-xs"
                        >
                          <span className="text-[11px] font-medium text-slate-400 dark:text-stone-500">
                            Tipo
                          </span>
                          <div className="flex items-center gap-3.5">
                            {(
                              [
                                { id: 'all' as const, label: 'Tutti', count: lavoroKindCounts.all },
                                { id: 'cedolini' as const, label: 'Cedolini', count: lavoroKindCounts.cedolini },
                                { id: 'cu' as const, label: 'CU', count: lavoroKindCounts.cu },
                              ] as const
                            ).map((opt) => {
                              const active = lavoroKindFilter === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('selection');
                                    onChangeLavoroKindFilter(opt.id);
                                  }}
                                  className={`min-h-[30px] inline-flex items-baseline gap-1 py-1 border-b-[1.5px] transition-colors whitespace-nowrap tabular-nums ${
                                    active
                                      ? 'border-indigo-600 dark:border-indigo-400 text-indigo-700 dark:text-indigo-300 font-semibold'
                                      : 'border-transparent text-slate-500 dark:text-stone-400 font-medium'
                                  }`}
                                >
                                  <span>{opt.label}</span>
                                  {opt.id !== 'all' && (
                                    <span
                                      className={`text-[10.5px] font-medium ${
                                        active
                                          ? 'text-indigo-500 dark:text-indigo-400'
                                          : 'text-slate-400 dark:text-stone-500'
                                      }`}
                                    >
                                      {opt.count}
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {lavoroRows.length > 0 ? (
                          <div
                            className={
                              layoutMode === 'grid'
                                ? 'grid grid-cols-2 gap-2.5 items-stretch'
                                : 'grid grid-cols-1 gap-3'
                            }
                          >
                            {lavoroRows.map((row) => renderMobileDocRow(row, true))}
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-slate-200/80 dark:border-spesa-border bg-white/80 dark:bg-spesa-card/70 px-4 py-6 text-center text-xs text-slate-500 dark:text-stone-400">
                            Nessun{' '}
                            {lavoroKindFilter === 'cu'
                              ? 'CU'
                              : lavoroKindFilter === 'cedolini'
                                ? 'cedolino'
                                : 'cedolino o CU'}{' '}
                            per{' '}
                            <span className="font-semibold text-slate-700 dark:text-stone-200">
                              {lavoroHolderFilter === 'maurizio'
                                ? 'Maurizio'
                                : lavoroHolderFilter === 'roberta'
                                  ? 'Roberta'
                                  : 'questa selezione'}
                            </span>
                            .
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );

              case 'identita':
                if (!showDocsSection || identitaRows.length === 0) return null;
                return (
                  <section
                    key="identita"
                    ref={(el) => {
                      sectionElemRefs.current.identita = el;
                    }}
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('identita')}
                      className="py-2 px-0.5 flex items-center justify-between gap-2 border-b border-teal-200/75 dark:border-teal-500/20 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('identita')}
                        aria-expanded={!draggingSection && expandedSections.identita}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left hover:opacity-80 active:opacity-65 cursor-pointer"
                      >
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <UserCheck className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                        <span className="text-[12.5px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300 tabular-nums truncate">
                          Identità &amp; Anagrafe ({identitaRows.length})
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleSection('identita')}
                        aria-expanded={!draggingSection && expandedSections.identita}
                        aria-label={
                          expandedSections.identita
                            ? 'Comprimi Identità & Anagrafe'
                            : 'Espandi Identità & Anagrafe'
                        }
                        className="p-0.5 text-teal-700/80 dark:text-teal-300/80 shrink-0"
                      >
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${
                            !draggingSection && expandedSections.identita ? 'rotate-180' : ''
                          }`}
                        />
                      </button>
                    </div>
                    {!draggingSection && expandedSections.identita && (
                      <div
                        className={
                          layoutMode === 'grid'
                            ? 'grid grid-cols-2 gap-2.5 items-stretch'
                            : 'grid grid-cols-1 gap-3'
                        }
                      >
                        {identitaRows.map((row) => renderMobileDocRow(row, true))}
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
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
                  >
                    <button
                      type="button"
                      {...makeSectionHoldHandlers('casa')}
                      onClick={() => toggleSection('casa')}
                      aria-expanded={!draggingSection && expandedSections.casa}
                      className="w-full py-2 px-0.5 flex items-center justify-between gap-2 border-b border-sky-200/75 dark:border-sky-500/20 hover:opacity-80 transition-opacity active:opacity-65 cursor-pointer select-none [-webkit-touch-callout:none]"
                    >
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300 tabular-nums truncate">
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <span>Casa &amp; Mutuo ({houseRows.length})</span>
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-sky-700/80 dark:text-sky-300/80 shrink-0 transition-transform ${
                          !draggingSection && expandedSections.casa ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {!draggingSection && expandedSections.casa && (
                      <div
                        className={
                          layoutMode === 'grid'
                            ? 'grid grid-cols-2 gap-2.5 items-stretch'
                            : 'grid grid-cols-1 gap-3'
                        }
                      >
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
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('prodotti')}
                      className="py-2 px-0.5 flex items-center justify-between gap-2 border-b border-violet-200/75 dark:border-violet-500/20 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('prodotti')}
                        aria-expanded={!draggingSection && expandedSections.prodotti}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left hover:opacity-80 active:opacity-65 cursor-pointer"
                      >
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <span className="text-[12.5px] font-bold uppercase tracking-wide text-violet-700 dark:text-violet-300 tabular-nums truncate">
                          Prodotti ({productRows.length})
                        </span>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        {!draggingSection && onOpenResearches && (
                          <button
                            type="button"
                            data-no-section-drag="true"
                            onClick={() => {
                              triggerHaptic('light');
                              onOpenResearches();
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-violet-700 dark:text-violet-300 hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Apri</span>
                            <ExternalLink className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSection('prodotti')}
                          aria-expanded={!draggingSection && expandedSections.prodotti}
                          aria-label={
                            expandedSections.prodotti ? 'Comprimi Prodotti' : 'Espandi Prodotti'
                          }
                          className="p-0.5 text-violet-700/80 dark:text-violet-300/80 shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              !draggingSection && expandedSections.prodotti ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {!draggingSection &&
                      expandedSections.prodotti &&
                      (groupByProduct && productFilter === 'all' ? (
                        <div className="space-y-4">
                          {productGroups.map((group) => (
                            <div key={group.groupKey} className="space-y-2">
                              <div className="px-0.5 flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2 min-w-0">
                                  {group.imageUrl ? (
                                    <img
                                      src={group.imageUrl}
                                      alt=""
                                      className="w-7 h-7 rounded-lg object-cover border border-slate-200/80 dark:border-spesa-border-strong bg-white shrink-0"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-lg bg-violet-500/10 dark:bg-violet-400/10 flex items-center justify-center shrink-0">
                                      <ShoppingBag className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <h3 className="text-[13px] font-bold text-slate-900 dark:text-stone-100 leading-tight line-clamp-1">
                                      {group.title}
                                    </h3>
                                    {group.subtitle && (
                                      <p className="text-[11px] text-slate-500 dark:text-stone-400 truncate">
                                        {group.subtitle}
                                      </p>
                                    )}
                                  </div>
                                </div>
                                <span className="text-[11px] font-mono text-slate-400 dark:text-stone-500 tabular-nums shrink-0">
                                  {group.rows.length}
                                </span>
                              </div>

                              <div
                                className={
                                  layoutMode === 'grid'
                                    ? 'grid grid-cols-2 gap-2.5 items-stretch'
                                    : 'grid grid-cols-1 gap-3'
                                }
                              >
                                {group.rows.map((row) => renderMobileDocRow(row, true))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div
                          className={
                            layoutMode === 'grid'
                              ? 'grid grid-cols-2 gap-2.5 items-stretch'
                              : 'grid grid-cols-1 gap-3'
                          }
                        >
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
                    className={`space-y-2.5 pt-1 ${dragCardClass}`}
                  >
                    <div
                      {...makeSectionHoldHandlers('bollette')}
                      className="py-2 px-0.5 flex items-center justify-between gap-2 border-b border-amber-200/75 dark:border-amber-500/20 select-none [-webkit-touch-callout:none]"
                    >
                      <button
                        type="button"
                        onClick={() => toggleSection('bollette')}
                        aria-expanded={!draggingSection && expandedSections.bollette}
                        className="flex-1 min-w-0 flex items-center gap-1.5 text-left hover:opacity-80 active:opacity-65 cursor-pointer"
                      >
                        {draggingSection && (
                          <GripVertical className="w-3.5 h-3.5 text-slate-400 dark:text-stone-500 shrink-0" />
                        )}
                        <span className="text-[12.5px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300 tabular-nums truncate">
                          Bollette &amp; GSE ({allBillsForSharing.length})
                        </span>
                      </button>
                      <div className="flex items-center gap-2 shrink-0">
                        {!draggingSection && onOpenBills && (
                          <button
                            type="button"
                            data-no-section-drag="true"
                            onClick={() => {
                              triggerHaptic('light');
                              onOpenBills();
                            }}
                            className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-amber-700 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
                          >
                            <span>Apri</span>
                            <ExternalLink className="w-3 h-3" />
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
                          className="p-0.5 text-amber-700/80 dark:text-amber-300/80 shrink-0"
                        >
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${
                              !draggingSection && expandedSections.bollette ? 'rotate-180' : ''
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    {!draggingSection &&
                      expandedSections.bollette &&
                      (groupBillsByType && billKindFilter === 'all' ? (
                        <div className="space-y-4">
                          {groupedBillBuckets.map((bucket) => (
                            <div key={bucket.kind} className="space-y-2">
                              <div className="px-0.5 flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${getBillIconBg(
                                      bucket.kind
                                    )}`}
                                  >
                                    {renderBillIcon(bucket.kind, 'w-3.5 h-3.5')}
                                  </div>
                                  <span className="text-[12.5px] font-bold text-slate-800 dark:text-stone-200 truncate">
                                    {bucket.title} ({bucket.items.length})
                                  </span>
                                </div>
                                <span className="font-mono text-[12px] font-semibold tabular-nums text-slate-600 dark:text-stone-300 shrink-0">
                                  {bucket.kind === 'gse' ? '+' : ''}
                                  {bucket.total.toFixed(2).replace('.', ',')} €
                                </span>
                              </div>
                              <div
                                className={
                                  layoutMode === 'grid'
                                    ? 'grid grid-cols-2 gap-2.5 items-stretch'
                                    : 'grid grid-cols-1 gap-3'
                                }
                              >
                                {bucket.items.map((bill) => renderMobileBillRow(bill))}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div
                          className={
                            layoutMode === 'grid'
                              ? 'grid grid-cols-2 gap-2.5 items-stretch'
                              : 'grid grid-cols-1 gap-3'
                          }
                        >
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
