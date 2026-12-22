import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  GripVertical,
  Home,
  Image as ImageIcon,
  ImageOff,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  MoreHorizontal,
  Paintbrush,
  Paperclip,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ArticleAttachmentType,
  HomeDocumentRecord,
  ProductResearchCategory,
  ProductResearchComponent,
  ProductResearchPeripheral,
  ProductResearchRecord,
  ProductResearchStatus,
} from '../types/home';
import { ReorderableDragState } from '../hooks/useReorderableSections';
import {
  getDocumentsForResearch,
  parseResearchDocumentRef,
  resolveProductAttachmentSortTitle,
} from '../utils/carGroceryStore';
import {
  formatFileSize,
  resolveDocumentDisplayFileName,
  resolveProductOfficialDocAttachmentType,
} from '../utils/documentVault';
import {
  areProductComponentsEqual,
  computeProductComponentsTotal,
  findColorImageUrl,
  findColorNameForHex,
  findSizePrice,
  formatEuroIt,
  getResearchAttachmentTypeMeta,
  getResearchCategoryLabel,
  getResearchRoomLabel,
  getResearchStatusMeta,
  inferProductBrand,
  InspectedDocumentLink,
  isHomeWorkCategory,
  isLocalResearchDraftId,
  isNoLinkResearchUrl,
  joinResearchSpecsAndInfo,
  LocalQueueChangeEntry,
  normalizeColorOptionKey,
  normalizeResearchRoom,
  normalizeResearchUrlInput,
  normalizeSizeOptionKey,
  OptionalResearchDocEntry,
  parseOptionalPriceInput,
  parseResearchSpecLines,
  PendingCardEdit,
  QueuedDraftAttachment,
  replaceColorInTitle,
  replaceSizeInTitle,
  RESEARCH_ATTACHMENT_TYPE_OPTIONS,
  RESEARCH_CATEGORY_OPTIONS,
  RESEARCH_ROOMS,
  RESEARCH_STATUS_OPTIONS,
  ResearchRoomId,
  ResearchRoomOrderKey,
  ResearchSortField,
  resolveColorHex,
  resolveEffectiveFamilyWarranty,
  sanitizeParentProductId,
  SortDirection,
  sortSizeOptions,
  splitResearchSpecsAndInfo,
} from '../utils/researchHelpers';
import { HomeWorkDraftPreset, HomeWorksSection } from './HomeWorksSection';
import { LinkedFurnitureMapLinks, MappaLinkableTarget } from './LinkedFurnitureMapLinks';
import {
  InspectedComponentInfo,
  ResearchComponentsList,
} from './ResearchComponentsEditor';
import { ResearchSiteRefreshDiff } from '../utils/researchDiff';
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
import { PdfItalianTrimTarget } from './PdfItalianTrimModal';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import { SettingsSortList } from './SettingsSortList';
import { SwipeableSheet } from './SwipeableSheet';
import { isTendeDaSoleProduct, TendeDaSoleTaxCard } from './TendeDaSoleTaxCard';

type MobileResearchLayoutMode = 'grid' | 'list';
type ResearchArtKind = 'list_total' | 'paid' | 'extra' | 'rooms' | 'lavori';

const RESEARCHES_MOBILE_LAYOUT_KEY = 'myhome_researches_mobile_layout_v1';
const RESEARCHES_MOBILE_SHOW_KPI_KEY = 'myhome_researches_mobile_show_kpi_v1';

function readStoredLayout(): MobileResearchLayoutMode {
  if (typeof window === 'undefined') return 'grid';
  try {
    return window.localStorage.getItem(RESEARCHES_MOBILE_LAYOUT_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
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

const CARD_SURFACE_NEUTRAL =
  'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95 shadow-[0_4px_12px_-3px_rgba(15,23,42,0.09),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.52),0_1px_3px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.09)]';

const CARD_SURFACE_EMERALD =
  'border-emerald-400/75 dark:border-emerald-400/45 bg-gradient-to-b from-emerald-50/90 to-emerald-100/45 dark:from-emerald-950/40 dark:to-emerald-900/45 shadow-[0_5px_14px_-3px_rgba(16,185,129,0.14),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(167,243,208,0.14)]';

const CARD_SURFACE_AMBER =
  'border-amber-400/80 dark:border-amber-400/45 bg-gradient-to-b from-amber-50/90 to-amber-100/45 dark:from-amber-950/40 dark:to-amber-900/45 shadow-[0_5px_14px_-3px_rgba(245,158,11,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(253,230,138,0.14)]';

const CARD_SURFACE_SKY =
  'border-sky-400/75 dark:border-sky-400/45 bg-gradient-to-b from-sky-50/90 to-sky-100/45 dark:from-sky-950/40 dark:to-sky-900/45 shadow-[0_5px_14px_-3px_rgba(14,165,233,0.15),0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.85)] dark:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(125,211,252,0.14)]';

const ResearchMetricArt = React.memo(function ResearchMetricArt({
  kind,
  className = 'w-11 h-11',
}: {
  kind: ResearchArtKind;
  className?: string;
}) {
  const renderArt = () => {
    switch (kind) {
      case 'paid':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <rect
              x="12"
              y="14"
              width="16"
              height="12"
              rx="2.6"
              fill="#10b981"
              stroke="#047857"
              strokeWidth="1.2"
            />
            <circle cx="20" cy="20" r="3" fill="#ecfdf5" stroke="#047857" strokeWidth="1.1" />
            <path
              d="M14.2 17.2 H15.6 M24.4 22.8 H25.8"
              stroke="#ecfdf5"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
          </>
        );
      case 'extra':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#d1fae5" stroke="#059669" strokeWidth="1.3" />
            <path
              d="M20 11.8 L26.6 14.6 V20 C26.6 24.3 23.7 26.9 20 28.4 C16.3 26.9 13.4 24.3 13.4 20 V14.6 Z"
              fill="#34d399"
              stroke="#047857"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M17.2 20.1 L19.2 22.1 L23.2 17.9"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        );
      case 'rooms':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <path
              d="M13 19.6 L20 13.5 L27 19.6 V26.2 C27 26.9 26.4 27.4 25.8 27.4 H14.2 C13.6 27.4 13 26.9 13 26.2 Z"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <rect
              x="17.8"
              y="21.2"
              width="4.4"
              height="6.2"
              rx="1"
              fill="#fffbeb"
              stroke="#b45309"
              strokeWidth="1.1"
            />
          </>
        );
      case 'lavori':
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#fef3c7" stroke="#d97706" strokeWidth="1.3" />
            <rect
              x="13"
              y="13"
              width="12"
              height="6.2"
              rx="1.8"
              fill="#fbbf24"
              stroke="#b45309"
              strokeWidth="1.2"
            />
            <path
              d="M25 16.1 H26.8 C27.4 16.1 27.8 16.5 27.8 17.1 V19.6 C27.8 20.2 27.4 20.6 26.8 20.6 H20 V22.4"
              fill="none"
              stroke="#b45309"
              strokeWidth="1.3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="18.2"
              y="22.4"
              width="3.6"
              height="5.6"
              rx="1.2"
              fill="#d97706"
              stroke="#92400e"
              strokeWidth="1.1"
            />
          </>
        );
      case 'list_total':
      default:
        return (
          <>
            <circle cx="20" cy="20" r="12.5" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.3" />
            <path
              d="M14 16.5 H26 L25 26.5 C24.9 27.1 24.4 27.5 23.8 27.5 H16.2 C15.6 27.5 15.1 27.1 15 26.5 Z"
              fill="#38bdf8"
              stroke="#0369a1"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <path
              d="M17.2 16.5 V14.6 C17.2 13 18.4 12 20 12 C21.6 12 22.8 13 22.8 14.6 V16.5"
              fill="none"
              stroke="#0369a1"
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

export interface MobileResearchRoomGroup {
  key: ResearchRoomOrderKey;
  label: string;
  items: ProductResearchRecord[];
  listTotal: number;
  paidTotal: number;
  paidCount: number;
}

export interface MobileResearchUnavailableEntry {
  sizes?: string[];
  colors?: string[];
}

export interface MobileResearchDraftFormState {
  open: boolean;
  onClose: () => void;
  onSubmit: (e: React.FormEvent) => void;
  url: string;
  setUrl: (v: string) => void;
  title: string;
  setTitle: (v: string) => void;
  store: string;
  setStore: (v: string) => void;
  brand: string;
  setBrand: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
  availableColors: string[];
  colorImages?: Record<string, string>;
  size: string;
  setSize: (v: string) => void;
  availableSizes: string[];
  sizePrices?: Record<string, number>;
  model: string;
  setModel: (v: string) => void;
  category: ProductResearchCategory;
  setCategory: (v: ProductResearchCategory) => void;
  status: ProductResearchStatus;
  setStatus: (v: ProductResearchStatus) => void;
  room: string;
  setRoom: (v: string) => void;
  price: string;
  setPrice: (v: string) => void;
  paidPrice: string;
  setPaidPrice: (v: string) => void;
  imageUrl: string;
  setImageUrl: (v: string) => void;
  techSpecs: string;
  setTechSpecs: (v: string) => void;
  infoText: string;
  setInfoText: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
  familyWarranty: boolean;
  setFamilyWarranty: (v: boolean) => void;
  attachments: QueuedDraftAttachment[];
  setAttachments: React.Dispatch<React.SetStateAction<QueuedDraftAttachment[]>>;
  foundDocuments: InspectedDocumentLink[];
  setFoundDocuments: React.Dispatch<React.SetStateAction<InspectedDocumentLink[]>>;
  attachmentType: ArticleAttachmentType;
  setAttachmentType: (v: ArticleAttachmentType) => void;
  onQueueFiles: (e: React.ChangeEvent<HTMLInputElement>) => void;
  savingNew: boolean;
}

export interface MobileResearchEditFormState {
  editingItem: ProductResearchRecord | null;
  onClose: () => void;
  onSubmit: (e: React.FormEvent, item: ProductResearchRecord) => void;
  url: string;
  setUrl: (v: string) => void;
  title: string;
  setTitle: (v: string) => void;
  store: string;
  setStore: (v: string) => void;
  brand: string;
  setBrand: (v: string) => void;
  color: string;
  setColor: (v: string) => void;
  availableColors: string[];
  colorImages?: Record<string, string>;
  size: string;
  setSize: (v: string) => void;
  availableSizes: string[];
  sizePrices?: Record<string, number>;
  model: string;
  setModel: (v: string) => void;
  category: ProductResearchCategory;
  setCategory: (v: ProductResearchCategory) => void;
  status: ProductResearchStatus;
  setStatus: (v: ProductResearchStatus) => void;
  room: string;
  setRoom: (v: string) => void;
  price: string;
  setPrice: (v: string) => void;
  paidPrice: string;
  setPaidPrice: (v: string) => void;
  imageUrl: string;
  setImageUrl: (v: string) => void;
  techSpecs: string;
  setTechSpecs: (v: string) => void;
  infoText: string;
  setInfoText: (v: string) => void;
  notes: string;
  setNotes: (v: string) => void;
  components: ProductResearchComponent[];
  setComponents: (v: ProductResearchComponent[]) => void;
  parentProductId: string;
  setParentProductId: (v: string) => void;
  familyWarranty: boolean;
  setFamilyWarranty: (v: boolean) => void;
  savingEdit: boolean;
}

export interface ResearchesMobileViewProps {
  allResearches: ProductResearchRecord[];
  filteredResearches: ProductResearchRecord[];
  researchDocuments: HomeDocumentRecord[];
  readOnly: boolean;
  writesDisabled: boolean;
  onSignIn?: () => void;
  linkedFurnitureByResearchId?: Record<string, MappaLinkableTarget[]>;
  onOpenFurnitureOnMap?: (furnitureId: string) => void;
  highlightedResearchId?: string | null;
  getEffectiveItem: (item: ProductResearchRecord) => ProductResearchRecord;
  extraFamilyCount: number;
  pageTotals: {
    listTotal: number;
    paidTotal: number;
    paidCount: number;
    itemCount: number;
  };
  roomStats: {
    counts: Record<ResearchRoomId, number>;
    unassigned: number;
  };
  statusCounts: Record<ProductResearchStatus, number>;
  categoryCounts: Partial<Record<ProductResearchCategory, number>>;
  allLavoriItems: ProductResearchRecord[];
  visibleLavoriItems: ProductResearchRecord[];
  lavoriTotals: {
    listTotal: number;
    paidTotal: number;
    paidCount: number;
    itemCount: number;
  };
  displayedProductResearches: ProductResearchRecord[];
  lavoriAttachmentCountById: Record<string, number>;
  activePageTab: 'prodotti' | 'lavori';
  onChangePageTab: (tab: 'prodotti' | 'lavori') => void;
  onAddHomeWork: (preset?: HomeWorkDraftPreset) => void;
  availableBrands: string[];
  hasUnbranded: boolean;
  availableStores: string[];

  // Filters & sorting
  searchText: string;
  setSearchText: (v: string) => void;
  statusFilter: 'all' | ProductResearchStatus;
  setStatusFilter: (v: 'all' | ProductResearchStatus) => void;
  categoryFilter: 'all' | ProductResearchCategory;
  setCategoryFilter: (v: 'all' | ProductResearchCategory) => void;
  onlyExtraFamily: boolean;
  setOnlyExtraFamily: React.Dispatch<React.SetStateAction<boolean>>;
  selectedRooms: ResearchRoomOrderKey[];
  setSelectedRooms: React.Dispatch<React.SetStateAction<ResearchRoomOrderKey[]>>;
  brandFilter: string;
  setBrandFilter: (v: string) => void;
  storeFilter: string;
  setStoreFilter: (v: string) => void;
  sortField: ResearchSortField;
  setSortField: (v: ResearchSortField) => void;
  sortDirection: SortDirection;
  setSortDirection: React.Dispatch<React.SetStateAction<SortDirection>>;
  groupByRoom: boolean;
  onToggleGroupByRoom: () => void;

  // Room grouping & drag
  orderedGroupedRooms: MobileResearchRoomGroup[];
  visibleRoomIds: ResearchRoomOrderKey[];
  collapsedRooms: Record<string, boolean>;
  toggleRoomCollapsed: (key: ResearchRoomOrderKey) => void;
  roomDragState: ReorderableDragState<ResearchRoomOrderKey> | null;
  roomSuppressClickRef: React.MutableRefObject<boolean>;
  getRoomSectionRef?: (id: ResearchRoomOrderKey) => (el: HTMLElement | null) => void;
  getRoomHeaderHoldProps: (
    sectionId: ResearchRoomOrderKey,
    visibleIds?: readonly ResearchRoomOrderKey[]
  ) => {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
    onClickCapture: (e: React.MouseEvent<HTMLElement>) => void;
    onContextMenu: (e: React.MouseEvent<HTMLElement>) => void;
  };

  // Add / inspect from link
  linkInput: string;
  setLinkInput: (v: string) => void;
  inspecting: boolean;
  matchedExistingForInput?: ProductResearchRecord;
  onQuickAddSubmit: (e: React.FormEvent) => Promise<void> | void;
  onOpenDraftFromLink: (forceBlank?: boolean) => Promise<void> | void;
  linkError: string | null;
  setLinkError: (v: string | null) => void;
  linkNotice: string | null;
  setLinkNotice: (v: string | null) => void;

  // Card / Item states & images
  attachedThumbnails: Record<string, string>;
  brokenImages: Record<string, string>;
  onMarkBrokenImage: (id: string, url: string) => void;
  pendingCardEdits: Record<string, PendingCardEdit>;
  localQueueChangesById: Record<string, LocalQueueChangeEntry>;
  siteRefreshDiffById: Record<string, ResearchSiteRefreshDiff>;
  onDismissSiteRefreshDiff: (id: string) => void;
  unavailableVariantsById: Record<string, MobileResearchUnavailableEntry>;
  lazySizePriceLoadingIds: Record<string, boolean>;
  savingPendingId: string | null;
  savingEdit: boolean;
  pendingEditSaveItemId: string | null;
  refreshingId: string | null;
  copiedId: string | null;
  listCopied: boolean;
  onCopyFilteredList: () => Promise<void> | void;
  onCopyUrl: (item: ProductResearchRecord) => Promise<void> | void;

  // Card / Item actions
  onQuickStatusChange: (item: ProductResearchRecord, next: ProductResearchStatus) => void;
  onQuickRoomChange: (item: ProductResearchRecord, nextRoomRaw: string) => void;
  onQuickExtraFamilyToggle: (item: ProductResearchRecord) => void;
  onQuickColorSelect: (item: ProductResearchRecord, color: string) => void;
  onQuickSizeSelect: (item: ProductResearchRecord, size: string) => void;
  onStagePaidPrice: (item: ProductResearchRecord, paidPriceEur?: number) => void;
  onStartEdit: (item: ProductResearchRecord) => void;
  onRequestRefresh: (item: ProductResearchRecord) => void;
  onRequestDelete: (item: ProductResearchRecord) => void;
  onRequestShare: (item: ProductResearchRecord) => void;
  onDiscardLocalDraft: (id: string) => void;
  onDiscardPendingCardEdit: (id: string) => void;
  onRequestCommitPendingCardEdit: (item: ProductResearchRecord) => void;
  onDiscardSimulatedOpsForItem: (
    item: ProductResearchRecord,
    change: LocalQueueChangeEntry
  ) => void;

  // Attachments & Vault
  pendingDraftFoundDocs: Record<string, InspectedDocumentLink[]>;
  setPendingDraftFoundDocs: React.Dispatch<
    React.SetStateAction<Record<string, InspectedDocumentLink[]>>
  >;
  optionalOlderDocsById: Record<string, OptionalResearchDocEntry[]>;
  attachingOptionalDocUrl: string | null;
  onAttachOptionalOlderDoc: (
    item: ProductResearchRecord,
    olderDoc: OptionalResearchDocEntry
  ) => Promise<void>;
  cardAttachType: Record<string, ArticleAttachmentType>;
  setCardAttachType: React.Dispatch<
    React.SetStateAction<Record<string, ArticleAttachmentType>>
  >;
  cardAttachLinkUrl: Record<string, string>;
  setCardAttachLinkUrl: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  uploadingResearchId: string | null;
  downloadingDocId: string | null;
  deletingDocId: string | null;
  openingDocId: string | null;
  retryingDocId: string | null;
  togglingPinDocId: string | null;
  vaultDocUrls: Record<string, string>;
  hasAddDocumentLinkSupport: boolean;
  hasUpdateDocumentSupport: boolean;
  onTriggerCardFileUpload: (
    item: ProductResearchRecord,
    overrideDocType?: ArticleAttachmentType,
    replaceLinkDoc?: HomeDocumentRecord
  ) => void;
  onCardAttachLink: (item: ProductResearchRecord) => Promise<void> | void;
  onOpenDocInNewTab: (docItem: HomeDocumentRecord) => Promise<void> | void;
  onDownloadDoc: (docItem: HomeDocumentRecord) => Promise<void> | void;
  onRetryLinkOnlyDocDownload: (
    item: ProductResearchRecord,
    docItem: HomeDocumentRecord
  ) => Promise<void> | void;
  onToggleDocPinned?: (docItem: HomeDocumentRecord) => Promise<void> | void;
  onAddComponent?: (
    item: ProductResearchRecord,
    nextComponent: ProductResearchComponent
  ) => Promise<void> | void;
  onUpdateComponent?: (
    item: ProductResearchRecord,
    componentId: string,
    nextComponent: ProductResearchComponent
  ) => Promise<void> | void;
  onDeleteComponent?: (
    item: ProductResearchRecord,
    componentId: string
  ) => Promise<void> | void;
  onAddDesiredComponent?: (
    item: ProductResearchRecord,
    nextComponent: ProductResearchComponent
  ) => Promise<void> | void;
  onUpdateDesiredComponent?: (
    item: ProductResearchRecord,
    componentId: string,
    nextComponent: ProductResearchComponent
  ) => Promise<void> | void;
  onDeleteDesiredComponent?: (
    item: ProductResearchRecord,
    componentId: string
  ) => Promise<void> | void;
  onPromoteDesiredComponent?: (
    item: ProductResearchRecord,
    componentId: string
  ) => Promise<void> | void;
  onAddPeripheral?: (
    item: ProductResearchRecord,
    nextPeripheral: ProductResearchPeripheral
  ) => Promise<void> | void;
  onUpdatePeripheral?: (
    item: ProductResearchRecord,
    peripheralId: string,
    nextPeripheral: ProductResearchPeripheral
  ) => Promise<void> | void;
  onDeletePeripheral?: (
    item: ProductResearchRecord,
    peripheralId: string
  ) => Promise<void> | void;
  onLinkPeripheralProduct?: (
    parentItem: ProductResearchRecord,
    childProductId: string
  ) => Promise<void> | void;
  onUnlinkPeripheralProduct?: (childProductId: string) => Promise<void> | void;
  onInspectComponentUrl?: (url: string) => Promise<InspectedComponentInfo>;
  onRequestEditDoc?: (
    docItem: HomeDocumentRecord,
    productItem: ProductResearchRecord
  ) => void;
  onRequestDeleteDoc: (docItem: HomeDocumentRecord, productTitle: string) => void;
  onOpenTrimPdfModal: (target: PdfItalianTrimTarget, docItem: HomeDocumentRecord) => void;
  multilingualPdfMap: Record<string, boolean>;

  // Draft & Edit Sheet Forms
  draftForm: MobileResearchDraftFormState;
  editForm: MobileResearchEditFormState;
}

function ColorSwatchDot({
  color,
  size = 'md',
}: {
  color?: string;
  size?: 'sm' | 'md';
}) {
  const hex = resolveColorHex(color);
  const cls = size === 'sm' ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0';
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" className={cls}>
      <circle
        cx="8"
        cy="8"
        r="6.5"
        fill={hex}
        stroke="rgba(148,163,184,0.55)"
        strokeWidth="1.2"
      />
    </svg>
  );
}

function MobileColorFieldInput({
  value,
  onChange,
  onCommit,
  options,
}: {
  value: string;
  onChange: (next: string) => void;
  onCommit?: (next: string, prev: string) => void;
  options?: string[];
}) {
  const focusValueRef = useRef(value);
  const pickerHex = resolveColorHex(value || '#94a3b8');
  const cleanOptions = Array.isArray(options)
    ? options.map((o) => o.trim()).filter(Boolean)
    : [];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label
          title="Scegli un colore dalla tavolozza"
          className="relative inline-flex items-center justify-center w-11 h-11 rounded-xl bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong shrink-0 overflow-hidden cursor-pointer"
        >
          <ColorSwatchDot color={value || pickerHex} size="md" />
          <input
            type="color"
            value={pickerHex}
            onChange={(e) => {
              const prev = value;
              const chosen = e.target.value;
              const matchedName = findColorNameForHex(chosen);
              const nextVal = matchedName || chosen;
              onChange(nextVal);
              onCommit?.(nextVal, prev);
            }}
            aria-label="Seleziona colore dalla tavolozza"
            className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
          />
        </label>
        <input
          type="text"
          maxLength={60}
          value={value}
          onFocus={() => {
            focusValueRef.current = value;
          }}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => {
            const nextVal = e.target.value.trim();
            if (nextVal && nextVal.toLowerCase() !== focusValueRef.current.trim().toLowerCase()) {
              onCommit?.(nextVal, focusValueRef.current);
              focusValueRef.current = nextVal;
            }
          }}
          placeholder="Es. Borgogna, Argento, Nero..."
          className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-emerald-500"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Rimuovi colore"
            className="w-11 h-11 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl bg-slate-100 dark:bg-spesa-subtle shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {cleanOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {cleanOptions.map((opt) => {
            const isSelected = value.trim().toLowerCase() === opt.toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  const prev = value;
                  onChange(opt);
                  onCommit?.(opt, prev);
                  focusValueRef.current = opt;
                }}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-stone-100 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-spesa-canvas dark:border-spesa-border-strong dark:text-stone-300'
                }`}
              >
                <ColorSwatchDot color={opt} size="sm" />
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MobileSizeFieldInput({
  value,
  onChange,
  onCommit,
  options,
}: {
  value: string;
  onChange: (next: string) => void;
  onCommit?: (next: string, prev: string) => void;
  options?: string[];
}) {
  const focusValueRef = useRef(value);
  const cleanOptions = Array.isArray(options)
    ? sortSizeOptions(options.map((o) => o.trim()).filter(Boolean))
    : [];

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input
          type="text"
          maxLength={60}
          value={value}
          onFocus={() => {
            focusValueRef.current = value;
          }}
          onChange={(e) => onChange(e.target.value)}
          onBlur={(e) => {
            const nextVal = e.target.value.trim();
            if (nextVal && nextVal.toLowerCase() !== focusValueRef.current.trim().toLowerCase()) {
              onCommit?.(nextVal, focusValueRef.current);
              focusValueRef.current = nextVal;
            }
          }}
          placeholder="Es. 256 GB, 512 GB, 1 TB, M, 42..."
          className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-emerald-500"
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Rimuovi taglia"
            className="w-11 h-11 inline-flex items-center justify-center text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 rounded-xl bg-slate-100 dark:bg-spesa-subtle shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
      {cleanOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {cleanOptions.map((opt) => {
            const isSelected =
              value.trim().toLowerCase().replace(/\s+/g, '') ===
              opt.toLowerCase().replace(/\s+/g, '');
            return (
              <button
                key={opt}
                type="button"
                onClick={() => {
                  const prev = value;
                  onChange(opt);
                  onCommit?.(opt, prev);
                  focusValueRef.current = opt;
                }}
                className={`min-h-[38px] px-3 py-1.5 text-xs font-mono rounded-xl border transition-colors ${
                  isSelected
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900 dark:bg-emerald-500/20 dark:border-emerald-400 dark:text-emerald-100 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-spesa-canvas dark:border-spesa-border-strong dark:text-stone-300'
                }`}
              >
                {opt}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const SORT_LABELS: Record<ResearchSortField, string> = {
  title: 'Nome prodotto',
  price: 'Prezzo',
  brand: 'Marca',
  store: 'Negozio',
  room: 'Stanza di casa',
  status: 'Stato acquisto',
  recent: 'Più recenti',
};

export const ResearchesMobileView: React.FC<ResearchesMobileViewProps> = ({
  allResearches,
  filteredResearches,
  researchDocuments,
  readOnly,
  writesDisabled,
  onSignIn,
  linkedFurnitureByResearchId = {},
  onOpenFurnitureOnMap,
  highlightedResearchId = null,
  getEffectiveItem,
  extraFamilyCount,
  pageTotals,
  roomStats,
  statusCounts,
  categoryCounts,
  allLavoriItems,
  visibleLavoriItems,
  lavoriTotals,
  displayedProductResearches,
  lavoriAttachmentCountById,
  activePageTab,
  onChangePageTab,
  onAddHomeWork,
  availableBrands,
  hasUnbranded,
  availableStores,
  searchText,
  setSearchText,
  statusFilter,
  setStatusFilter,
  categoryFilter,
  setCategoryFilter,
  onlyExtraFamily,
  setOnlyExtraFamily,
  selectedRooms,
  setSelectedRooms,
  brandFilter,
  setBrandFilter,
  storeFilter,
  setStoreFilter,
  sortField,
  setSortField,
  sortDirection,
  setSortDirection,
  groupByRoom,
  onToggleGroupByRoom,
  orderedGroupedRooms,
  visibleRoomIds,
  collapsedRooms,
  toggleRoomCollapsed,
  roomDragState,
  roomSuppressClickRef,
  getRoomSectionRef,
  getRoomHeaderHoldProps,
  linkInput,
  setLinkInput,
  inspecting,
  matchedExistingForInput,
  onQuickAddSubmit,
  onOpenDraftFromLink,
  linkError,
  setLinkError,
  linkNotice,
  attachedThumbnails,
  brokenImages,
  onMarkBrokenImage,
  pendingCardEdits,
  localQueueChangesById,
  siteRefreshDiffById,
  onDismissSiteRefreshDiff,
  unavailableVariantsById,
  lazySizePriceLoadingIds,
  savingPendingId,
  savingEdit,
  pendingEditSaveItemId,
  refreshingId,
  copiedId,
  listCopied,
  onCopyFilteredList,
  onCopyUrl,
  onQuickStatusChange,
  onQuickRoomChange,
  onQuickExtraFamilyToggle,
  onQuickColorSelect,
  onQuickSizeSelect,
  onStagePaidPrice,
  onStartEdit,
  onRequestRefresh,
  onRequestDelete,
  onRequestShare,
  onDiscardLocalDraft,
  onDiscardPendingCardEdit,
  onRequestCommitPendingCardEdit,
  onDiscardSimulatedOpsForItem,
  pendingDraftFoundDocs,
  setPendingDraftFoundDocs,
  optionalOlderDocsById,
  attachingOptionalDocUrl,
  onAttachOptionalOlderDoc,
  cardAttachType,
  setCardAttachType,
  cardAttachLinkUrl,
  setCardAttachLinkUrl,
  uploadingResearchId,
  downloadingDocId,
  deletingDocId,
  openingDocId,
  retryingDocId,
  togglingPinDocId,
  vaultDocUrls,
  hasAddDocumentLinkSupport,
  hasUpdateDocumentSupport,
  onTriggerCardFileUpload,
  onCardAttachLink,
  onOpenDocInNewTab,
  onDownloadDoc,
  onRetryLinkOnlyDocDownload,
  onToggleDocPinned,
  onAddComponent,
  onUpdateComponent,
  onDeleteComponent,
  onAddDesiredComponent,
  onUpdateDesiredComponent,
  onDeleteDesiredComponent,
  onPromoteDesiredComponent,
  onAddPeripheral,
  onUpdatePeripheral,
  onDeletePeripheral,
  onLinkPeripheralProduct,
  onUnlinkPeripheralProduct,
  onInspectComponentUrl,
  onRequestEditDoc,
  onRequestDeleteDoc,
  onOpenTrimPdfModal,
  multilingualPdfMap,
  draftForm,
  editForm,
}) => {
  // Mobile-only overlay & view preference states
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [sectionSheetOpen, setSectionSheetOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [detailItemId, setDetailItemId] = useState<string | null>(null);
  const [actionItemId, setActionItemId] = useState<string | null>(null);
  const [scrollDetailToVault, setScrollDetailToVault] = useState(false);
  const [detailLinkDrawerOpen, setDetailLinkDrawerOpen] = useState(false);
  const [detailColorsExpanded, setDetailColorsExpanded] = useState(false);
  const [detailSpecsExpanded, setDetailSpecsExpanded] = useState(false);
  const [detailAddAttachOpen, setDetailAddAttachOpen] = useState(false);
  const [detailPaidDraft, setDetailPaidDraft] = useState('');
  const [detailPaidDirty, setDetailPaidDirty] = useState(false);
  const [layoutMode, setLayoutMode] = useState<MobileResearchLayoutMode>(
    () => getAppSettings().researchesMobileLayout
  );
  const [showKpis, setShowKpis] = useState<boolean>(
    () => getAppSettings().researchesMobileShowKpis
  );
  const layoutModeRef = useRef(layoutMode);
  layoutModeRef.current = layoutMode;
  const showKpisRef = useRef(showKpis);
  showKpisRef.current = showKpis;

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.researchesMobileLayout !== layoutModeRef.current) {
        setLayoutMode(next.researchesMobileLayout);
      }
      if (next.researchesMobileShowKpis !== showKpisRef.current) {
        setShowKpis(next.researchesMobileShowKpis);
      }
    });
  }, []);

  const toggleLayoutMode = (mode: MobileResearchLayoutMode) => {
    triggerHaptic('selection');
    setLayoutMode(mode);
    try {
      window.localStorage.setItem(RESEARCHES_MOBILE_LAYOUT_KEY, mode);
    } catch {
      // ignore storage errors
    }
    updateAppSettings({ researchesMobileLayout: mode });
  };

  const toggleShowKpis = () => {
    triggerHaptic('selection');
    const next = !showKpisRef.current;
    setShowKpis(next);
    try {
      window.localStorage.setItem(RESEARCHES_MOBILE_SHOW_KPI_KEY, next ? 'true' : 'false');
    } catch {
      // ignore storage errors
    }
    if (getAppSettings().researchesMobileShowKpis !== next) {
      updateAppSettings({ researchesMobileShowKpis: next });
    }
  };

  // Portaled dock touch/keyboard refs (exact DocumentsMobileView physics)
  const dockPortalRef = useRef<HTMLDivElement | null>(null);
  const idleFormRef = useRef<HTMLFormElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const resultsScrollRef = useRef<HTMLDivElement | null>(null);
  const idleTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const lastTouchActivateRef = useRef<number>(0);
  const touchStartYRef = useRef<number | null>(null);
  const touchStartTimeRef = useRef<number>(0);
  const dragAllowedRef = useRef<boolean>(false);
  const [dragOffsetY, setDragOffsetY] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const vaultSectionRef = useRef<HTMLDivElement | null>(null);
  const addUrlInputRef = useRef<HTMLInputElement | null>(null);

  // Resolve active items for open sheets
  const detailBaseItem = useMemo(
    () => (detailItemId ? allResearches.find((r) => r.id === detailItemId) || null : null),
    [detailItemId, allResearches]
  );
  const actionBaseItem = useMemo(
    () => (actionItemId ? allResearches.find((r) => r.id === actionItemId) || null : null),
    [actionItemId, allResearches]
  );

  // Clear stale detail/action selection if deleted
  useEffect(() => {
    if (detailItemId && !detailBaseItem) {
      setDetailItemId(null);
    }
  }, [detailItemId, detailBaseItem]);

  useEffect(() => {
    if (actionItemId && !actionBaseItem) {
      setActionItemId(null);
    }
  }, [actionItemId, actionBaseItem]);

  // Android hardware-back support & locked shell viewport scroll reset
  const overlayOpen = Boolean(
    drawerOpen ||
      addSheetOpen ||
      sectionSheetOpen ||
      settingsOpen ||
      detailItemId ||
      actionItemId ||
      draftForm.open ||
      editForm.editingItem
  );
  const wasOverlayOpenRef = useRef(false);
  const closedByPopstateRef = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (overlayOpen && !wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = true;
      closedByPopstateRef.current = false;
      try {
        window.history.pushState({ myhomeResearchesMobileOverlay: true }, '');
      } catch {
        // ignore
      }
    } else if (!overlayOpen && wasOverlayOpenRef.current) {
      wasOverlayOpenRef.current = false;
      scheduleResetLockedMobileViewportScroll();
      if (!closedByPopstateRef.current && window.history.state?.myhomeResearchesMobileOverlay) {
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
      if (actionItemId) {
        setActionItemId(null);
      } else if (editForm.editingItem) {
        editForm.onClose();
      } else if (draftForm.open) {
        draftForm.onClose();
      } else if (detailItemId) {
        setDetailItemId(null);
      } else if (sectionSheetOpen) {
        setSectionSheetOpen(false);
      } else if (settingsOpen) {
        setSettingsOpen(false);
      } else if (addSheetOpen) {
        setAddSheetOpen(false);
      } else if (drawerOpen) {
        searchInputRef.current?.blur();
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
    actionItemId,
    editForm,
    draftForm,
    detailItemId,
    sectionSheetOpen,
    settingsOpen,
    addSheetOpen,
    drawerOpen,
  ]);

  // Reset detail-local UI when switching product
  useEffect(() => {
    if (!detailBaseItem) {
      setDetailLinkDrawerOpen(false);
      setDetailColorsExpanded(false);
      setDetailSpecsExpanded(false);
      setDetailAddAttachOpen(false);
      setDetailPaidDirty(false);
      setDetailPaidDraft('');
      return;
    }
    const effective = getEffectiveItem(detailBaseItem);
    setDetailPaidDraft(
      typeof effective.paidPriceEur === 'number' ? String(effective.paidPriceEur) : ''
    );
    setDetailPaidDirty(false);
    setDetailColorsExpanded(false);
    setDetailSpecsExpanded(false);
    setDetailAddAttachOpen(false);
  }, [detailItemId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Scroll Detail Sheet directly to Vault when triggered from card "Allegati" button
  useEffect(() => {
    if (!detailBaseItem || !scrollDetailToVault) return;
    setDetailAddAttachOpen(true);
    const timer = window.setTimeout(() => {
      vaultSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setScrollDetailToVault(false);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [detailBaseItem, scrollDetailToVault]);

  // Focus Add Sheet URL field gently when opened
  useEffect(() => {
    if (!addSheetOpen) return;
    const timer = window.setTimeout(() => {
      addUrlInputRef.current?.focus();
    }, 160);
    return () => window.clearTimeout(timer);
  }, [addSheetOpen]);

  // Keep open Search Drawer docked cleanly above iOS/Android soft keyboard via visualViewport
  useEffect(() => {
    const portalEl = dockPortalRef.current;
    if (!portalEl) return;

    if (!drawerOpen) {
      portalEl.style.top = '';
      portalEl.style.height = '';
      delete portalEl.dataset.kb;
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
  }, [drawerOpen]);

  function activateDrawerFromClick(e: React.MouseEvent<HTMLFormElement>) {
    if (drawerOpen) return;
    if (Date.now() - lastTouchActivateRef.current < 450) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('button[data-bar-action="true"]')) return;
    triggerHaptic('light');
    setDrawerOpen(true);
    searchInputRef.current?.focus({ preventScroll: true });
  }

  function closeDrawer() {
    searchInputRef.current?.blur();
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

  function handleClearAllFilters() {
    triggerHaptic('selection');
    setSearchText('');
    setStatusFilter('all');
    setCategoryFilter('all');
    setOnlyExtraFamily(false);
    setSelectedRooms([]);
    setBrandFilter('all');
    setStoreFilter('all');
  }

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (categoryFilter !== 'all' ? 1 : 0) +
    selectedRooms.length +
    (brandFilter !== 'all' ? 1 : 0) +
    (storeFilter !== 'all' ? 1 : 0) +
    (sortField !== 'title' || sortDirection !== 'asc' ? 1 : 0);

  const hasAnyActiveFilter = activeFilterCount > 0 || Boolean(searchText.trim());

  const activeFilterSummaryTokens = useMemo(() => {
    const tokens: string[] = [];
    if (statusFilter !== 'all') tokens.push(getResearchStatusMeta(statusFilter).label);
    if (selectedRooms.length === 1) {
      tokens.push(
        selectedRooms[0] === 'none'
          ? 'Senza stanza'
          : getResearchRoomLabel(selectedRooms[0])
      );
    } else if (selectedRooms.length > 1) {
      tokens.push(`${selectedRooms.length} stanze`);
    }
    if (categoryFilter !== 'all') tokens.push(getResearchCategoryLabel(categoryFilter));
    if (brandFilter === 'none') tokens.push('Senza marca');
    else if (brandFilter !== 'all') tokens.push(brandFilter);
    if (storeFilter !== 'all') tokens.push(storeFilter);
    if (searchText.trim()) tokens.push(`“${searchText.trim()}”`);
    return tokens;
  }, [
    onlyExtraFamily,
    statusFilter,
    selectedRooms,
    categoryFilter,
    brandFilter,
    storeFilter,
    searchText,
  ]);

  const drawerLiveResults = useMemo(() => {
    if (!searchText.trim()) return [];
    return filteredResearches.slice(0, 7);
  }, [searchText, filteredResearches]);

  const assignedRoomsCount = useMemo(
    () => Object.values(roomStats.counts).filter((cnt) => cnt > 0).length,
    [roomStats.counts]
  );

  const heroKpiCards = useMemo(
    () => [
      {
        id: 'list_total',
        art: 'list_total' as ResearchArtKind,
        cornerLabel: 'Listino',
        cornerClass:
          'border-sky-300/80 bg-sky-100/90 text-sky-900 dark:border-sky-400/35 dark:bg-sky-500/20 dark:text-sky-200',
        surfaceClass: statusFilter === 'all' ? CARD_SURFACE_NEUTRAL : CARD_SURFACE_SKY,
        title: 'Totale lista',
        value: formatEuroIt(pageTotals.listTotal),
        subtitle: `${pageTotals.itemCount} ${pageTotals.itemCount === 1 ? 'prodotto' : 'prodotti'}`,
        subToneClass: 'text-slate-600 dark:text-stone-300',
        onTap: () => {
          triggerHaptic('selection');
          setStatusFilter('all');
        },
      },
      {
        id: 'paid',
        art: 'paid' as ResearchArtKind,
        cornerLabel: statusFilter === 'acquistato' ? 'Filtrato' : 'Acquisti',
        cornerClass:
          pageTotals.paidCount > 0 || statusFilter === 'acquistato'
            ? 'border-emerald-300/80 bg-emerald-100/90 text-emerald-900 dark:border-emerald-400/35 dark:bg-emerald-500/20 dark:text-emerald-200'
            : 'border-slate-200 bg-slate-100/90 text-slate-700 dark:border-spesa-border dark:bg-spesa-subtle dark:text-stone-300',
        surfaceClass:
          statusFilter === 'acquistato' || pageTotals.paidCount > 0
            ? CARD_SURFACE_EMERALD
            : CARD_SURFACE_NEUTRAL,
        title: 'Pagato reale',
        value:
          pageTotals.paidCount > 0
            ? formatEuroIt(pageTotals.paidTotal)
            : `${statusCounts.acquistato} acq.`,
        subtitle:
          statusCounts.da_acquistare > 0
            ? `${statusCounts.da_acquistare} da acquistare`
            : `${statusCounts.acquistato} acquistati`,
        subToneClass: 'text-emerald-700 dark:text-emerald-300 font-medium',
        onTap: () => {
          triggerHaptic('selection');
          setStatusFilter(
            statusFilter === 'acquistato'
              ? 'da_acquistare'
              : statusFilter === 'da_acquistare'
                ? 'all'
                : 'acquistato'
          );
        },
      },
      {
        id: 'rooms',
        art: 'rooms' as ResearchArtKind,
        cornerLabel: groupByRoom ? 'Attivo' : 'Casa',
        cornerClass: groupByRoom
          ? 'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200'
          : 'border-slate-200 bg-slate-100/90 text-slate-700 dark:border-spesa-border dark:bg-spesa-subtle dark:text-stone-300',
        surfaceClass: groupByRoom ? CARD_SURFACE_AMBER : CARD_SURFACE_NEUTRAL,
        title: 'Stanze',
        value: `${assignedRoomsCount} stanze`,
        subtitle: groupByRoom ? 'Divisi per stanza' : 'Elenco unico',
        subToneClass: groupByRoom
          ? 'text-amber-800 dark:text-amber-300 font-medium'
          : 'text-slate-600 dark:text-stone-300',
        onTap: () => {
          triggerHaptic('selection');
          onToggleGroupByRoom();
        },
      },
      {
        id: 'lavori',
        art: 'lavori' as ResearchArtKind,
        cornerLabel: `${allLavoriItems.length} voci`,
        cornerClass:
          'border-amber-300/80 bg-amber-100/90 text-amber-900 dark:border-amber-400/35 dark:bg-amber-500/20 dark:text-amber-200',
        surfaceClass: allLavoriItems.length > 0 ? CARD_SURFACE_AMBER : CARD_SURFACE_NEUTRAL,
        title: 'Lavori & Finiture',
        value: formatEuroIt(lavoriTotals.listTotal),
        subtitle:
          allLavoriItems.length > 0 ? 'Tocca per aprire sezione' : 'Nessun lavoro inserito',
        subToneClass:
          allLavoriItems.length > 0
            ? 'text-amber-800 dark:text-amber-300 font-medium'
            : 'text-slate-500 dark:text-stone-400',
        onTap: () => {
          triggerHaptic('selection');
          onChangePageTab('lavori');
        },
      },
    ],
    [
      allLavoriItems.length,
      assignedRoomsCount,
      groupByRoom,
      lavoriTotals.listTotal,
      onChangePageTab,
      onToggleGroupByRoom,
      pageTotals.itemCount,
      pageTotals.listTotal,
      pageTotals.paidCount,
      pageTotals.paidTotal,
      setStatusFilter,
      statusCounts.acquistato,
      statusCounts.da_acquistare,
      statusFilter,
    ]
  );

  const openDetailFor = (itemId: string, scrollToVault = false) => {
    triggerHaptic('light');
    setScrollDetailToVault(scrollToVault);
    setDetailItemId(itemId);
  };

  function renderMobileProductItem(item: ProductResearchRecord, inGroupedRoom = false) {
    const effective = getEffectiveItem(item);
    const isLocalDraft = isLocalResearchDraftId(item.id);
    const hasPendingEdits = Boolean(pendingCardEdits[item.id]);
    const localQueueChange = localQueueChangesById[item.id];
    const isSavingPendingHere = savingPendingId === item.id;
    const isRefreshingHere = refreshingId === item.id;
    const brand = inferProductBrand(effective);
    const roomLabel = normalizeResearchRoom(effective.room)
      ? getResearchRoomLabel(effective.room)
      : '';
    const hasExtraFamily = resolveEffectiveFamilyWarranty(effective);

    const itemDocs = isLocalDraft
      ? []
      : getDocumentsForResearch(researchDocuments, item.id, effective.title);
    const queuedDraftDocs = isLocalDraft
      ? (pendingDraftFoundDocs[item.id] || []).slice(0, 12)
      : [];
    const linkOnlyDocsCount = itemDocs.filter((d) => !d.fileSize && Boolean(d.cloudUrl)).length;
    const allDocsLinkOnly =
      itemDocs.length > 0 && linkOnlyDocsCount === itemDocs.length && queuedDraftDocs.length === 0;
    const totalAttachmentCount =
      itemDocs.length + queuedDraftDocs.filter((d) => !d.excluded).length;

    const effectiveImgUrl =
      effective.imageUrl && brokenImages[item.id] !== effective.imageUrl
        ? effective.imageUrl
        : undefined;
    const displayImgUrl = effectiveImgUrl || attachedThumbnails[item.id];

    const kickerParts = [brand, effective.store, !inGroupedRoom ? roomLabel : '']
      .filter(Boolean)
      .slice(0, 3);

    const statusTintClass =
      effective.status === 'acquistato'
        ? 'bg-emerald-500/12 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300'
        : effective.status === 'da_acquistare'
          ? 'bg-sky-500/12 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300'
          : 'bg-slate-100 text-slate-700 dark:bg-spesa-subtle dark:text-stone-300';

    const linkedFurniture = linkedFurnitureByResearchId[item.id] || [];
    const isHighlightedHere = highlightedResearchId === item.id;
    const pcComponentsTotalEur = computeProductComponentsTotal(effective.components);
    const manualPeripheralsTotalEur = computeProductComponentsTotal(effective.peripherals);
    const linkedPeripheralsTotalEur = allResearches.reduce((acc, rec) => {
      if (
        rec.id === item.id ||
        sanitizeParentProductId(getEffectiveItem(rec).parentProductId) !== item.id
      ) {
        return acc;
      }
      const effRec = getEffectiveItem(rec);
      const val =
        typeof effRec.paidPriceEur === 'number' && Number.isFinite(effRec.paidPriceEur)
          ? effRec.paidPriceEur
          : typeof effRec.priceEur === 'number' && Number.isFinite(effRec.priceEur)
            ? effRec.priceEur
            : 0;
      return acc + val;
    }, 0);
    const peripheralsTotalEur =
      Math.round((manualPeripheralsTotalEur + linkedPeripheralsTotalEur) * 100) / 100;
    const pcStationTotalEur =
      Math.round((pcComponentsTotalEur + peripheralsTotalEur) * 100) / 100;
    const hasListPrice = typeof effective.priceEur === 'number';
    const hasComputedStationPrice = !hasListPrice && pcStationTotalEur > 0;

    const containerClass = inGroupedRoom
      ? isHighlightedHere
        ? 'bg-emerald-50/60 dark:bg-emerald-950/25 ring-2 ring-inset ring-emerald-500/60 transition-colors'
        : 'bg-transparent'
      : `rounded-2xl border overflow-hidden transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] ${
          isHighlightedHere
            ? 'border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/40 bg-white dark:bg-spesa-card'
            : isLocalDraft || hasPendingEdits
              ? 'border-sky-300 dark:border-sky-500/50 bg-white dark:bg-spesa-card'
              : localQueueChange
                ? 'border-amber-300 dark:border-amber-500/45 bg-white dark:bg-spesa-card'
                : 'border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95'
        }`;

    const attachmentLabel =
      totalAttachmentCount === 0
        ? 'Allega'
        : totalAttachmentCount === 1
          ? '1 allegato'
          : `${totalAttachmentCount} allegati`;

    if (layoutMode === 'grid') {
      const gridCornerLabel =
        effective.status === 'acquistato'
          ? 'Acquistato'
          : effective.status === 'da_acquistare'
            ? 'Da acq.'
            : 'Valutare';
      const gridCornerClass =
        effective.status === 'acquistato'
          ? 'bg-emerald-600/90 dark:bg-emerald-500/85 text-white dark:text-stone-950 border-emerald-600/30'
          : effective.status === 'da_acquistare'
            ? 'bg-sky-50/95 dark:bg-sky-500/20 text-sky-800 dark:text-sky-200 border-sky-200/90 dark:border-sky-400/30'
            : 'bg-slate-100/95 dark:bg-spesa-subtle text-slate-700 dark:text-stone-300 border-slate-200/90 dark:border-spesa-border';
      const gridCardSurface = isHighlightedHere
        ? 'border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/40 bg-white dark:bg-spesa-card'
        : isLocalDraft || hasPendingEdits
          ? 'border-sky-300 dark:border-sky-500/50 bg-white dark:bg-spesa-card'
          : localQueueChange
            ? 'border-amber-300 dark:border-amber-500/45 bg-white dark:bg-spesa-card'
            : 'border-slate-200/95 dark:border-spesa-border-strong/85 bg-white dark:bg-spesa-card/95';
      const displayPriceText = hasListPrice
        ? formatEuroIt(effective.priceEur!)
        : hasComputedStationPrice
          ? formatEuroIt(pcStationTotalEur)
          : 'n/d';

      return (
        <article
          id={`research-mobile-card-${item.id}`}
          key={item.id}
          role="button"
          tabIndex={0}
          onClick={() => openDetailFor(item.id, false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDetailFor(item.id, false);
            }
          }}
          className={`relative h-full flex flex-col justify-between rounded-2xl border overflow-hidden transition-all duration-200 shadow-[0_4px_14px_-3px_rgba(15,23,42,0.08),0_1px_3px_0_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.92)] dark:shadow-[0_6px_18px_-4px_rgba(0,0,0,0.48),0_1px_3px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.08)] active:scale-[0.97] cursor-pointer px-3 pt-7 pb-3 gap-2 select-none [-webkit-touch-callout:none] ${gridCardSurface}`}
        >
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[9.5px] font-bold uppercase tracking-wide leading-none ${gridCornerClass}`}
          >
            {gridCornerLabel}
          </span>

          {(isLocalDraft || hasPendingEdits || localQueueChange || isRefreshingHere) && (
            <span
              aria-hidden="true"
              className={`absolute top-1.5 right-2 w-2 h-2 rounded-full ${
                isLocalDraft || hasPendingEdits
                  ? 'bg-sky-500'
                  : localQueueChange
                    ? 'bg-amber-500'
                    : 'bg-sky-400 animate-pulse'
              }`}
            />
          )}

          <div className="flex flex-col items-center gap-2 min-w-0">
            <div
              className={`w-16 h-16 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center ${
                displayImgUrl
                  ? 'bg-white p-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.06] dark:ring-white/10'
                  : 'bg-slate-100 dark:bg-spesa-subtle text-slate-400 dark:text-stone-400'
              }`}
            >
              {displayImgUrl ? (
                <img
                  src={displayImgUrl}
                  alt={effective.title}
                  loading="lazy"
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (effectiveImgUrl) {
                      onMarkBrokenImage(item.id, effectiveImgUrl);
                    }
                  }}
                  className="w-full h-full object-contain"
                />
              ) : effective.imageUrl ? (
                <ImageOff className="w-5 h-5" />
              ) : (
                <ShoppingBag className="w-5 h-5" />
              )}
            </div>

            <div className="w-full text-center min-w-0 space-y-0.5">
              {kickerParts.length > 0 && (
                <div className="text-[10.5px] font-medium text-slate-500 dark:text-stone-400 truncate">
                  {kickerParts[0]}
                </div>
              )}
              <h3 className="text-[12.5px] font-semibold leading-snug text-slate-900 dark:text-stone-50 line-clamp-2 min-h-[2.1em]">
                {effective.title}
              </h3>
            </div>
          </div>

          <div className="w-full pt-2 border-t border-slate-100 dark:border-spesa-border/80 flex items-end justify-between gap-1.5">
            <div className="min-w-0">
              <div className="font-mono text-[14.5px] font-bold tracking-tight text-slate-950 dark:text-stone-50 tabular-nums leading-none truncate">
                {displayPriceText}
              </div>
              {effective.status === 'acquistato' && typeof effective.paidPriceEur === 'number' ? (
                <div className="mt-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums truncate">
                  Pag. {formatEuroIt(effective.paidPriceEur)}
                </div>
              ) : totalAttachmentCount > 0 ? (
                <div className="mt-1 inline-flex items-center gap-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                  <Paperclip className="w-2.5 h-2.5 shrink-0" />
                  <span>{totalAttachmentCount}</span>
                </div>
              ) : effective.store ? (
                <div className="mt-1 text-[10px] text-slate-400 dark:text-stone-500 truncate">
                  {effective.store}
                </div>
              ) : null}
            </div>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerHaptic('light');
                setActionItemId(item.id);
              }}
              aria-label={`Azioni per ${effective.title}`}
              className="w-7 h-7 -mr-1 -mb-0.5 rounded-lg inline-flex items-center justify-center text-slate-400 dark:text-stone-400 hover:bg-slate-100 dark:hover:bg-spesa-subtle shrink-0"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </article>
      );
    }

    return (
      <article id={`research-mobile-card-${item.id}`} key={item.id} className={containerClass}>
        {/* Tappable product summary area -> opens Detail & Vault sheet */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => openDetailFor(item.id, false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              openDetailFor(item.id, false);
            }
          }}
          className="px-4 pt-4 pb-3 flex items-start gap-3.5 cursor-pointer select-none [-webkit-touch-callout:none] active:bg-slate-50/80 dark:active:bg-spesa-subtle/50 transition-colors"
        >
          {/* Studio Product Thumbnail */}
          <div
            className={`w-[90px] h-[90px] rounded-2xl overflow-hidden shrink-0 flex items-center justify-center ${
              displayImgUrl
                ? 'bg-white p-1.5 shadow-[0_1px_4px_rgba(15,23,42,0.08)] ring-1 ring-black/[0.06] dark:ring-white/10'
                : 'bg-slate-100 dark:bg-spesa-subtle text-slate-400 dark:text-stone-400'
            }`}
          >
            {displayImgUrl ? (
              <img
                src={displayImgUrl}
                alt={effective.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                onError={() => {
                  if (effectiveImgUrl) {
                    onMarkBrokenImage(item.id, effectiveImgUrl);
                  }
                }}
                className="w-full h-full object-contain"
              />
            ) : effective.imageUrl ? (
              <ImageOff className="w-6 h-6" />
            ) : (
              <ShoppingBag className="w-6 h-6" />
            )}
          </div>

          {/* Core Product Info */}
          <div className="min-w-0 flex-1">
            {(kickerParts.length > 0 || hasExtraFamily || isRefreshingHere) && (
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[11px] font-medium tracking-[0.01em] text-slate-500 dark:text-stone-400 truncate">
                  {kickerParts.join(' · ') || 'Prodotto'}
                </span>
                {(hasExtraFamily || isRefreshingHere) && (
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasExtraFamily && (
                      <span
                        title="Coperto da Assicurazione Extra Family"
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400"
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Extra</span>
                      </span>
                    )}
                    {isRefreshingHere && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-sky-400" />
                    )}
                  </div>
                )}
              </div>
            )}

            <h3 className="text-[15px] font-semibold leading-[1.34] tracking-[-0.01em] text-slate-900 dark:text-stone-50 line-clamp-2">
              {effective.title}
            </h3>

            {/* Dominant Price + Paid Price */}
            <div className="mt-2">
              <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                <span className="text-[17px] font-bold tracking-tight text-slate-950 dark:text-stone-50 tabular-nums">
                  {hasListPrice
                    ? formatEuroIt(effective.priceEur!)
                    : hasComputedStationPrice
                      ? formatEuroIt(pcStationTotalEur)
                      : 'Prezzo n/d'}
                </span>
                {effective.status === 'acquistato' && typeof effective.paidPriceEur === 'number' && (
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    Pagato {formatEuroIt(effective.paidPriceEur)}
                  </span>
                )}
              </div>
              {hasComputedStationPrice && (
                <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                  {pcComponentsTotalEur > 0 && peripheralsTotalEur > 0
                    ? `PC ${formatEuroIt(pcComponentsTotalEur)} · Perif. ${formatEuroIt(peripheralsTotalEur)}`
                    : pcComponentsTotalEur > 0
                      ? 'Da componenti'
                      : 'Solo periferiche'}
                </div>
              )}
              {hasListPrice &&
                peripheralsTotalEur > 0 &&
                Math.round(
                  ((pcComponentsTotalEur > 0 ? pcComponentsTotalEur : effective.priceEur!) +
                    peripheralsTotalEur) *
                    100
                ) /
                  100 !==
                  effective.priceEur && (
                  <div className="text-[11px] font-medium text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                    Postazione:{' '}
                    {formatEuroIt(
                      Math.round(
                        ((pcComponentsTotalEur > 0 ? pcComponentsTotalEur : effective.priceEur!) +
                          peripheralsTotalEur) *
                          100
                      ) / 100
                    )}
                  </div>
                )}
            </div>

            {/* Quiet Variant Subline */}
            {(effective.color || effective.size) && (
              <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-stone-400 min-w-0">
                {effective.color && (
                  <span className="inline-flex items-center gap-1.5 min-w-0">
                    <ColorSwatchDot color={effective.color} size="sm" />
                    <span className="truncate">{effective.color}</span>
                  </span>
                )}
                {effective.color && effective.size && (
                  <span aria-hidden="true" className="text-slate-300 dark:text-stone-600">
                    ·
                  </span>
                )}
                {effective.size && (
                  <span className="font-medium text-slate-600 dark:text-stone-300 shrink-0">
                    {effective.size}
                  </span>
                )}
              </div>
            )}

            {linkedFurniture.length > 0 && (
              <div className="mt-2">
                <LinkedFurnitureMapLinks
                  items={linkedFurniture}
                  variant="mobile-card"
                  stopPropagation
                  onSelect={(furnitureId) => {
                    triggerHaptic('selection');
                    onOpenFurnitureOnMap?.(furnitureId);
                  }}
                />
              </div>
            )}

            {isTendeDaSoleProduct(effective.title) && (
              <TendeDaSoleTaxCard variant="teaser" />
            )}
          </div>
        </div>

        {/* Clean Uncluttered Utility Strip */}
        <div className="mx-4 py-2 border-t border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2">
          {!readOnly ? (
            <select
              value={effective.status}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => {
                triggerHaptic('selection');
                onQuickStatusChange(item, e.target.value as ProductResearchStatus);
              }}
              aria-label={`Stato per ${effective.title}`}
              className={`min-h-[38px] px-2.5 py-1 rounded-xl border-0 text-xs font-semibold cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-500/40 dark:[color-scheme:dark] shrink-0 ${statusTintClass}`}
            >
              {RESEARCH_STATUS_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white text-slate-900 dark:bg-spesa-card dark:text-stone-100"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          ) : (
            <span
              className={`min-h-[34px] inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-semibold shrink-0 ${statusTintClass}`}
            >
              {getResearchStatusMeta(effective.status).label}
            </span>
          )}

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => openDetailFor(item.id, true)}
              className={`min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors ${
                allDocsLinkOnly
                  ? 'text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30'
                  : totalAttachmentCount > 0
                    ? 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                    : 'text-slate-500 dark:text-stone-400 hover:bg-slate-100 dark:hover:bg-spesa-subtle'
              }`}
            >
              {allDocsLinkOnly ? (
                <Link2 className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Paperclip className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="whitespace-nowrap">{attachmentLabel}</span>
            </button>

            {!isNoLinkResearchUrl(effective.url) ? (
              <a
                href={effective.url}
                target="_blank"
                rel="noreferrer"
                aria-label={`Apri ${effective.store} per ${effective.title}`}
                className="min-h-[40px] px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:bg-sky-50 dark:hover:bg-sky-950/40 transition-colors"
              >
                <span>Sito</span>
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              </a>
            ) : (
              <span className="min-h-[40px] px-2 inline-flex items-center text-[11px] font-medium text-amber-700 dark:text-amber-300">
                Senza link
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setActionItemId(item.id);
              }}
              aria-label={`Altre azioni per ${effective.title}`}
              className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200 hover:bg-slate-100 dark:hover:bg-spesa-subtle transition-colors"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Conditional Unsaved / Draft Bar */}
        {(isLocalDraft || hasPendingEdits) && !readOnly && (
          <div className="px-4 py-3 border-t border-sky-200 dark:border-sky-500/35 bg-sky-50/90 dark:bg-sky-950/35 flex flex-col gap-2.5">
            <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
              {isLocalDraft
                ? writesDisabled
                  ? 'Bozza in pagina · Non ancora salvata in coda locale'
                  : 'Bozza in pagina · Non ancora salvata su Firestore'
                : 'Modifiche in sospeso non salvate'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSavingPendingHere || savingEdit}
                onClick={() =>
                  isLocalDraft
                    ? onDiscardLocalDraft(item.id)
                    : onDiscardPendingCardEdit(item.id)
                }
                className="flex-1 min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-white dark:bg-spesa-card border border-slate-300 dark:border-spesa-border-strong rounded-xl disabled:opacity-50"
              >
                {isLocalDraft ? 'Scarta' : 'Annulla'}
              </button>
              <button
                type="button"
                disabled={isSavingPendingHere || savingEdit}
                onClick={() => onRequestCommitPendingCardEdit(item)}
                className="flex-[1.4] min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-stone-950 dark:bg-emerald-500 rounded-xl disabled:opacity-50"
              >
                {isSavingPendingHere || (savingEdit && pendingEditSaveItemId === item.id) ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4" />
                )}
                <span>
                  {isSavingPendingHere || (savingEdit && pendingEditSaveItemId === item.id)
                    ? 'Salvataggio...'
                    : 'Salva modifiche'}
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Conditional Test Mode Simulated Queue Bar */}
        {!isLocalDraft && !hasPendingEdits && localQueueChange && (
          <div className="px-4 py-2.5 border-t border-amber-200 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/30 flex items-center justify-between gap-2.5">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-amber-900 dark:text-amber-200 truncate">
                {localQueueChange.isNew
                  ? 'Nuovo in locale (coda Test)'
                  : 'Modificato in locale (coda Test)'}
              </div>
              {localQueueChange.details.length > 0 && (
                <div className="text-[11px] text-amber-800/85 dark:text-amber-300/85 truncate">
                  {localQueueChange.details.join(' · ')}
                </div>
              )}
            </div>
            {!readOnly && localQueueChange.opIds.length > 0 && (
              <button
                type="button"
                onClick={() => onDiscardSimulatedOpsForItem(item, localQueueChange)}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl border border-rose-300 bg-white text-rose-700 dark:border-rose-500/45 dark:bg-rose-950/50 dark:text-rose-200 shrink-0"
              >
                {localQueueChange.isNew ? (
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{localQueueChange.isNew ? 'Elimina' : 'Ripristina'}</span>
              </button>
            )}
          </div>
        )}
      </article>
    );
  }

  // Shared helper for rendering Variant Chips inside Detail Sheet
  const renderDetailContent = (baseItem: ProductResearchRecord) => {
    const effective = getEffectiveItem(baseItem);
    const isLocalDraft = isLocalResearchDraftId(baseItem.id);
    const hasPendingEdits = Boolean(pendingCardEdits[baseItem.id]);
    const localQueueChange = localQueueChangesById[baseItem.id];
    const isSavingPendingHere = savingPendingId === baseItem.id;
    const isRefreshingHere = refreshingId === baseItem.id;
    const isUploadingHere = uploadingResearchId === baseItem.id;
    const brand = inferProductBrand(effective);
    const hasExtraFamily = resolveEffectiveFamilyWarranty(effective);
    const unavailableEntry = unavailableVariantsById[baseItem.id];
    const refreshDiff = siteRefreshDiffById[baseItem.id];
    const isLoadingSizePrice = Boolean(lazySizePriceLoadingIds[baseItem.id]);
    const linkedPeripherals = allResearches.filter(
      (r) =>
        r.id !== baseItem.id &&
        sanitizeParentProductId(getEffectiveItem(r).parentProductId) === baseItem.id
    );
    const pcComponentsTotalEur = computeProductComponentsTotal(effective.components);
    const manualPeripheralsTotalEur = computeProductComponentsTotal(effective.peripherals);
    const linkedPeripheralsTotalEur = linkedPeripherals.reduce((acc, rec) => {
      const effRec = getEffectiveItem(rec);
      const val =
        typeof effRec.paidPriceEur === 'number' && Number.isFinite(effRec.paidPriceEur)
          ? effRec.paidPriceEur
          : typeof effRec.priceEur === 'number' && Number.isFinite(effRec.priceEur)
            ? effRec.priceEur
            : 0;
      return acc + val;
    }, 0);
    const peripheralsTotalEur =
      Math.round((manualPeripheralsTotalEur + linkedPeripheralsTotalEur) * 100) / 100;
    const pcStationTotalEur =
      Math.round((pcComponentsTotalEur + peripheralsTotalEur) * 100) / 100;
    const hasListPrice = typeof effective.priceEur === 'number';
    const hasComputedStationPrice = !hasListPrice && pcStationTotalEur > 0;

    const effectiveImgUrl =
      effective.imageUrl && brokenImages[baseItem.id] !== effective.imageUrl
        ? effective.imageUrl
        : undefined;
    const displayImgUrl = effectiveImgUrl || attachedThumbnails[baseItem.id];

    const allColors = buildUniqueVariantOptions(
      effective.availableColors || baseItem.availableColors,
      effective.color,
      baseItem.color,
      normalizeColorOptionKey
    );
    const allSizes = sortSizeOptions(
      buildUniqueVariantOptions(
        effective.availableSizes || baseItem.availableSizes,
        effective.size,
        baseItem.size,
        normalizeSizeOptionKey
      )
    );

    const specEntries = parseResearchSpecLines(effective.specs);
    const techSpecs = specEntries.filter((e) => !e.isBullet && Boolean(e.label));
    const bullets = specEntries.filter((e) => e.isBullet || !e.label);

    const itemDocs = isLocalDraft
      ? []
      : getDocumentsForResearch(researchDocuments, baseItem.id, effective.title);
    const queuedDraftDocs = isLocalDraft
      ? (pendingDraftFoundDocs[baseItem.id] || []).slice(0, 12)
      : [];
    const itemDocUrlSet = new Set(
      itemDocs.map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase()).filter(Boolean)
    );
    const optionalOlderDocs = !isLocalDraft
      ? (optionalOlderDocsById[baseItem.id] || []).filter(
          (d) => !itemDocUrlSet.has(d.url.split('#')[0].toLowerCase())
        )
      : [];
    const selectedAttachType = cardAttachType[baseItem.id] || 'scontrino_fattura';
    const attachLinkValue = cardAttachLinkUrl[baseItem.id] || '';
    const activeRoomValue = normalizeResearchRoom(effective.room) || '';

    const diffBulletsCount =
      (refreshDiff?.addedTechSpecs.length || 0) +
      (refreshDiff?.modifiedTechSpecs.length || 0) +
      (refreshDiff?.removedTechSpecs.length || 0) +
      (refreshDiff?.addedBullets.length || 0) +
      (refreshDiff?.removedBullets.length || 0);
    const totalDocCount = itemDocs.length + queuedDraftDocs.length;
    const showAttachComposer = detailAddAttachOpen || totalDocCount === 0;
    const colorThumbGallery = allColors
      .map((col) => ({
        color: col,
        url: findColorImageUrl(effective.colorImages, col),
      }))
      .filter((entry): entry is { color: string; url: string } => Boolean(entry.url));
    const visibleSpecs =
      detailSpecsExpanded || techSpecs.length <= 5 ? techSpecs : techSpecs.slice(0, 5);

    return (
      <>
        {/* Scrollable Immersive Sheet */}
        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-white dark:bg-spesa-card"
          data-no-sheet-swipe="true"
        >
          {/* Immersive Studio Hero Showcase */}
          {displayImgUrl ? (
            <div className="relative bg-white pt-3 pb-9 px-6">
              <div className="w-10 h-1 bg-slate-300/90 rounded-full mx-auto mb-3" />

              <div className="flex items-center justify-between gap-2 mb-2">
                {hasExtraFamily ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Extra Family</span>
                  </span>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => setDetailItemId(null)}
                  aria-label="Chiudi dettagli"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-full bg-slate-900/[0.07] hover:bg-slate-900/12 text-slate-700 transition-colors"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>

              <div className="h-52 flex items-center justify-center">
                <img
                  src={displayImgUrl}
                  alt={effective.title}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    if (effectiveImgUrl) onMarkBrokenImage(baseItem.id, effectiveImgUrl);
                  }}
                  className="max-h-full max-w-full object-contain"
                />
              </div>

              {/* Interactive Color Photo Strip (if multiple variant photos exist) */}
              {colorThumbGallery.length > 1 && (
                <div className="mt-3 flex items-center justify-center gap-2 overflow-x-auto py-0.5">
                  {colorThumbGallery.slice(0, 7).map((entry) => {
                    const isSelected =
                      (effective.color || '').trim().toLowerCase() ===
                      entry.color.trim().toLowerCase();
                    return (
                      <button
                        key={entry.color}
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          triggerHaptic('selection');
                          onQuickColorSelect(baseItem, entry.color);
                        }}
                        aria-label={`Colore ${entry.color}`}
                        className={`w-11 h-11 rounded-xl bg-white p-1 overflow-hidden shrink-0 transition-all ${
                          isSelected
                            ? 'ring-2 ring-slate-950 scale-105 shadow-sm'
                            : 'ring-1 ring-slate-200 opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={entry.url}
                          alt={entry.color}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="px-5 pt-3 pb-4 bg-gradient-to-b from-slate-100/80 to-white dark:from-spesa-subtle/60 dark:to-spesa-card">
              <div className="w-10 h-1 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mb-2.5" />
              <div className="flex items-center justify-between gap-2">
                {hasExtraFamily ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Extra Family</span>
                  </span>
                ) : (
                  <span className="text-xs font-medium text-slate-400 dark:text-stone-400">
                    Dettaglio prodotto
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setDetailItemId(null)}
                  aria-label="Chiudi dettagli"
                  className="w-9 h-9 -mr-1 inline-flex items-center justify-center rounded-full bg-slate-900/[0.06] dark:bg-spesa-subtle text-slate-600 dark:text-stone-300"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>
          )}

          {/* Elevated Overlapping Content Canvas */}
          <div
            className={`${
              displayImgUrl
                ? '-mt-5 relative z-10 rounded-t-[24px] bg-white dark:bg-spesa-card shadow-[0_-6px_24px_rgba(15,23,42,0.06)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.45)] pt-5'
                : 'pt-1'
            } px-5 pb-7 space-y-6`}
          >
            {/* Editorial Title + Price + Primary CTA */}
            <div className="space-y-3">
              <div className="text-xs font-medium text-slate-500 dark:text-stone-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                {brand && (
                  <span className="font-semibold text-slate-800 dark:text-stone-200">
                    {brand}
                  </span>
                )}
                {brand && <span aria-hidden="true">·</span>}
                <span>{effective.store}</span>
                <span aria-hidden="true">·</span>
                <span>{getResearchCategoryLabel(effective.category)}</span>
                {effective.model && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">{effective.model}</span>
                  </>
                )}
              </div>

              <h3 className="text-[20px] font-bold leading-[1.26] tracking-[-0.02em] text-slate-950 dark:text-stone-50">
                {effective.title}
              </h3>

              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="min-w-0">
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-[26px] font-bold tracking-tight text-slate-950 dark:text-stone-50 tabular-nums">
                      {hasListPrice
                        ? formatEuroIt(effective.priceEur!)
                        : hasComputedStationPrice
                          ? formatEuroIt(pcStationTotalEur)
                          : 'Prezzo n/d'}
                    </span>
                    {isLoadingSizePrice && (
                      <span className="inline-flex items-center gap-1 text-xs text-sky-600 dark:text-sky-400">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Aggiorno...</span>
                      </span>
                    )}
                  </div>
                  {hasComputedStationPrice && (
                    <div className="text-xs font-medium text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                      {pcComponentsTotalEur > 0 && peripheralsTotalEur > 0
                        ? `PC ${formatEuroIt(pcComponentsTotalEur)} · Perif. ${formatEuroIt(peripheralsTotalEur)}`
                        : pcComponentsTotalEur > 0
                          ? 'Da componenti'
                          : 'Solo periferiche'}
                    </div>
                  )}
                  {hasListPrice &&
                    peripheralsTotalEur > 0 &&
                    Math.round(
                      ((pcComponentsTotalEur > 0 ? pcComponentsTotalEur : effective.priceEur!) +
                        peripheralsTotalEur) *
                        100
                    ) /
                      100 !==
                      effective.priceEur && (
                      <div className="text-xs font-medium text-slate-500 dark:text-stone-400 tabular-nums mt-0.5">
                        Postazione:{' '}
                        {formatEuroIt(
                          Math.round(
                            ((pcComponentsTotalEur > 0
                              ? pcComponentsTotalEur
                              : effective.priceEur!) +
                              peripheralsTotalEur) *
                              100
                          ) / 100
                        )}
                      </div>
                    )}
                  {effective.status === 'acquistato' &&
                    typeof effective.paidPriceEur === 'number' && (
                      <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
                        Pagato {formatEuroIt(effective.paidPriceEur)}
                      </div>
                    )}
                </div>

                {!isNoLinkResearchUrl(effective.url) ? (
                  <a
                    href={effective.url}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-950 text-white hover:bg-slate-800 dark:bg-stone-100 dark:text-stone-950 dark:hover:bg-stone-200 text-xs font-semibold shadow-sm shrink-0 transition-colors"
                  >
                    <span>Apri {effective.store}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <span className="inline-flex items-center px-3 py-1.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/35 text-xs font-semibold shrink-0">
                    Senza link
                  </span>
                )}
              </div>

              {(linkedFurnitureByResearchId[baseItem.id] || []).length > 0 && (
                <div className="pt-1">
                  <LinkedFurnitureMapLinks
                    items={linkedFurnitureByResearchId[baseItem.id] || []}
                    variant="mobile-detail"
                    onSelect={(furnitureId) => {
                      triggerHaptic('selection');
                      setDetailItemId(null);
                      onOpenFurnitureOnMap?.(furnitureId);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Site Refresh Diff Banner (if present) */}
            {refreshDiff &&
              (diffBulletsCount > 0 ||
                refreshDiff.priceChange ||
                refreshDiff.addedDocsCount ||
                refreshDiff.titleChanged) && (
                <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-950/30 ring-1 ring-amber-300/70 dark:ring-amber-500/35 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                      Novità dal sito
                    </span>
                    <button
                      type="button"
                      onClick={() => onDismissSiteRefreshDiff(baseItem.id)}
                      className="min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-semibold text-amber-800 dark:text-amber-300 bg-white/80 dark:bg-spesa-canvas/70"
                    >
                      Segna letto
                    </button>
                  </div>
                  <div className="text-xs text-amber-900/90 dark:text-amber-200/90 space-y-1">
                    {refreshDiff.priceChange && (
                      <div>
                        Prezzo:{' '}
                        {typeof refreshDiff.priceChange.prev === 'number'
                          ? formatEuroIt(refreshDiff.priceChange.prev)
                          : 'n/d'}{' '}
                        →{' '}
                        <strong className="tabular-nums">
                          {typeof refreshDiff.priceChange.next === 'number'
                            ? formatEuroIt(refreshDiff.priceChange.next)
                            : 'n/d'}
                        </strong>
                      </div>
                    )}
                    {diffBulletsCount > 0 && (
                      <div>{diffBulletsCount} aggiornamenti nelle specifiche</div>
                    )}
                    {refreshDiff.addedDocsCount ? (
                      <div>+{refreshDiff.addedDocsCount} nuovi allegati</div>
                    ) : null}
                  </div>
                </div>
              )}

            {/* Status Track + iOS Grouped Preferences */}
            <div className="space-y-3">
              {/* Sliding Segmented Control */}
              <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-spesa-canvas/85 border border-slate-200/60 dark:border-spesa-border">
                {RESEARCH_STATUS_OPTIONS.map((opt) => {
                  const active = effective.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        triggerHaptic('selection');
                        onQuickStatusChange(baseItem, opt.value);
                      }}
                      className={`min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-semibold transition-all disabled:opacity-60 ${
                        active
                          ? opt.value === 'acquistato'
                            ? 'bg-emerald-600 text-white shadow-sm dark:bg-emerald-500 dark:text-stone-950'
                            : opt.value === 'da_acquistare'
                              ? 'bg-sky-600 text-white shadow-sm dark:bg-sky-400 dark:text-stone-950'
                              : 'bg-white text-slate-950 shadow-sm dark:bg-spesa-subtle dark:text-stone-50'
                          : 'text-slate-600 dark:text-stone-400'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {/* iOS-Style Grouped Inset Surface (Paid Price, Room, Extra Family) */}
              <div className="rounded-2xl border border-slate-200/75 dark:border-spesa-border bg-slate-50/90 dark:bg-spesa-canvas/65 divide-y divide-slate-200/70 dark:divide-spesa-border overflow-hidden">
                {effective.status === 'acquistato' && (
                  <div className="min-h-[50px] px-4 py-2 flex items-center justify-between gap-3">
                    <label
                      htmlFor={`detail-paid-${baseItem.id}`}
                      className="text-sm font-medium text-emerald-700 dark:text-emerald-300 shrink-0"
                    >
                      Prezzo pagato
                    </label>
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        id={`detail-paid-${baseItem.id}`}
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        max="1000000"
                        disabled={readOnly}
                        value={detailPaidDraft}
                        onChange={(e) => {
                          setDetailPaidDraft(e.target.value);
                          setDetailPaidDirty(true);
                        }}
                        placeholder={
                          typeof effective.priceEur === 'number'
                            ? effective.priceEur.toFixed(2)
                            : '0.00'
                        }
                        className="w-28 min-h-[38px] px-2.5 py-1 text-right text-base font-semibold tabular-nums bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-xl text-emerald-700 dark:text-emerald-300 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
                      />
                      {!readOnly && detailPaidDirty && (
                        <button
                          type="button"
                          onClick={() => {
                            triggerHaptic('selection');
                            onStagePaidPrice(baseItem, parseOptionalPriceInput(detailPaidDraft));
                            setDetailPaidDirty(false);
                          }}
                          className="min-h-[38px] px-3 py-1 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-xs font-semibold shrink-0"
                        >
                          Salva
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="min-h-[50px] px-4 py-2 flex items-center justify-between gap-3">
                  <label
                    htmlFor={`detail-room-${baseItem.id}`}
                    className="text-sm font-medium text-slate-800 dark:text-stone-200 shrink-0"
                  >
                    Stanza di casa
                  </label>
                  <select
                    id={`detail-room-${baseItem.id}`}
                    disabled={readOnly}
                    value={activeRoomValue}
                    onChange={(e) => {
                      triggerHaptic('selection');
                      onQuickRoomChange(baseItem, e.target.value);
                    }}
                    className="min-h-[38px] max-w-[60%] bg-transparent text-right text-base sm:text-sm font-medium text-sky-600 dark:text-sky-400 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none cursor-pointer disabled:opacity-60"
                  >
                    <option
                      value=""
                      className="bg-white text-slate-900 dark:bg-spesa-card dark:text-stone-100"
                    >
                      Nessuna
                    </option>
                    {RESEARCH_ROOMS.map((rm) => (
                      <option
                        key={rm.id}
                        value={rm.id}
                        className="bg-white text-slate-900 dark:bg-spesa-card dark:text-stone-100"
                      >
                        {rm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Tactile Color Swatches & Size Selectors */}
            {(allColors.length > 0 || allSizes.length > 0) && (
              <div className="space-y-4">
                {allColors.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                        Colore
                        {effective.color && (
                          <span className="font-normal text-slate-500 dark:text-stone-400">
                            {' '}
                            · {effective.color}
                          </span>
                        )}
                      </div>
                      {allColors.length > 8 && (
                        <button
                          type="button"
                          onClick={() => setDetailColorsExpanded((prev) => !prev)}
                          className="min-h-[34px] px-2 text-xs font-semibold text-sky-600 dark:text-sky-400 shrink-0"
                        >
                          {detailColorsExpanded
                            ? 'Meno'
                            : `Tutti (${allColors.length})`}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      {(detailColorsExpanded ? allColors : allColors.slice(0, 8)).map(
                        (colOpt) => {
                          const active =
                            (effective.color || '').trim().toLowerCase() ===
                            colOpt.trim().toLowerCase();
                          const isMissing = Boolean(
                            unavailableEntry?.colors?.some(
                              (u) =>
                                normalizeColorOptionKey(u) === normalizeColorOptionKey(colOpt)
                            )
                          );
                          const isAdded = Boolean(
                            refreshDiff?.addedColors?.some(
                              (a) =>
                                normalizeColorOptionKey(a) === normalizeColorOptionKey(colOpt)
                            )
                          );
                          const swatchHex = resolveColorHex(colOpt);
                          return (
                            <button
                              key={colOpt}
                              type="button"
                              disabled={readOnly}
                              title={
                                isMissing
                                  ? `${colOpt} (storico)`
                                  : isAdded
                                    ? `${colOpt} (+Nuovo)`
                                    : colOpt
                              }
                              aria-label={`Colore ${colOpt}`}
                              onClick={() => {
                                triggerHaptic('selection');
                                onQuickColorSelect(baseItem, colOpt);
                              }}
                              className={`relative w-9 h-9 rounded-full transition-transform active:scale-95 disabled:opacity-65 ${
                                active
                                  ? 'ring-2 ring-offset-2 ring-slate-950 dark:ring-stone-100 dark:ring-offset-spesa-card scale-105'
                                  : isMissing
                                    ? 'ring-1 ring-dashed ring-slate-400 dark:ring-stone-500 opacity-60'
                                    : 'ring-1 ring-black/15 dark:ring-white/20'
                              }`}
                              style={{ backgroundColor: swatchHex }}
                            >
                              {isAdded && !active && (
                                <span
                                  aria-hidden="true"
                                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-spesa-card"
                                />
                              )}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>
                )}

                {allSizes.length > 0 && (
                  <div className="space-y-2.5">
                    <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                      Taglia / Capacità
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {allSizes.map((szOpt) => {
                        const active =
                          normalizeSizeOptionKey(effective.size || '') ===
                          normalizeSizeOptionKey(szOpt);
                        const isMissing = Boolean(
                          unavailableEntry?.sizes?.some(
                            (u) => normalizeSizeOptionKey(u) === normalizeSizeOptionKey(szOpt)
                          )
                        );
                        const cachedSzPrice = findSizePrice(effective.sizePrices, szOpt);
                        return (
                          <button
                            key={szOpt}
                            type="button"
                            disabled={readOnly}
                            onClick={() => {
                              triggerHaptic('selection');
                              onQuickSizeSelect(baseItem, szOpt);
                            }}
                            className={`min-h-[44px] min-w-[72px] px-3.5 py-2 rounded-2xl text-left transition-all disabled:opacity-65 ${
                              active
                                ? 'bg-slate-950 text-white dark:bg-stone-100 dark:text-stone-950 shadow-sm'
                                : isMissing
                                  ? 'border border-dashed border-slate-300 dark:border-spesa-border-strong text-slate-500 dark:text-stone-400'
                                  : 'bg-slate-100 dark:bg-spesa-subtle text-slate-900 dark:text-stone-100'
                            }`}
                          >
                            <div className="text-xs font-semibold leading-tight">{szOpt}</div>
                            {typeof cachedSzPrice === 'number' && (
                              <div
                                className={`text-[11px] tabular-nums mt-0.5 ${
                                  active
                                    ? 'text-white/80 dark:text-stone-600'
                                    : 'text-slate-500 dark:text-stone-400'
                                }`}
                              >
                                {formatEuroIt(cachedSzPrice)}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Parent product reference badge (e.g. Monitor -> PC fisso) */}
            {(() => {
              const parentId = sanitizeParentProductId(effective.parentProductId);
              const parentRecord = parentId
                ? allResearches.find((r) => r.id === parentId)
                : undefined;
              if (!parentRecord) return null;
              return (
                <button
                  type="button"
                  onClick={() => setDetailItemId(parentRecord.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-teal-300/90 dark:border-teal-500/40 bg-teal-50/80 dark:bg-teal-950/35 text-xs font-medium text-teal-800 dark:text-teal-200 max-w-full"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                  <span className="text-teal-700/80 dark:text-teal-300/80 shrink-0">
                    Periferica di:
                  </span>
                  <span className="font-semibold truncate">{parentRecord.title}</span>
                </button>
              );
            })()}

            {/* Multi-component current, desired & peripherals lists (e.g., PC builds) */}
            {(() => {
              const linkablePeripheralCandidates = [...allResearches]
                .filter(
                  (r) =>
                    r.id !== baseItem.id &&
                    sanitizeParentProductId(getEffectiveItem(r).parentProductId) !== baseItem.id
                )
                .sort((a, b) => {
                  const score = (r: ProductResearchRecord) => {
                    let s = 0;
                    if (
                      /monitor|controller|joypad|gamepad|ps4|ps5|xbox|tastier|mouse|cuffi|headset|webcam|microfon|scherm|display|\blg\b/i.test(
                        `${r.title} ${r.brand || ''}`
                      )
                    ) {
                      s += 40;
                    }
                    if (effective.room && r.room === effective.room) s += 15;
                    if (r.category === 'elettronica') s += 10;
                    return s;
                  };
                  return score(b) - score(a) || a.title.localeCompare(b.title, 'it');
                });
              const hasAny =
                (effective.components && effective.components.length > 0) ||
                (effective.desiredComponents && effective.desiredComponents.length > 0) ||
                (effective.peripherals && effective.peripherals.length > 0) ||
                linkedPeripherals.length > 0;
              if (!hasAny) return null;
              return (
              <ResearchComponentsList
                components={effective.components || []}
                desiredComponents={effective.desiredComponents || []}
                peripherals={effective.peripherals || []}
                linkedPeripherals={linkedPeripherals}
                linkablePeripheralCandidates={linkablePeripheralCandidates}
                showStationTotalFooter={false}
                readOnly={
                  readOnly ||
                  (!onAddComponent &&
                    !onUpdateComponent &&
                    !onAddDesiredComponent &&
                    !onUpdateDesiredComponent &&
                    !onAddPeripheral &&
                    !onUpdatePeripheral &&
                    !onLinkPeripheralProduct)
                }
                onAddComponent={
                  onAddComponent
                    ? (nextComponent) => onAddComponent(baseItem, nextComponent)
                    : undefined
                }
                onUpdateComponent={
                  onUpdateComponent
                    ? (componentId, nextComponent) =>
                        onUpdateComponent(baseItem, componentId, nextComponent)
                    : undefined
                }
                onDeleteComponent={
                  onDeleteComponent
                    ? (componentId) => onDeleteComponent(baseItem, componentId)
                    : undefined
                }
                onAddDesiredComponent={
                  onAddDesiredComponent
                    ? (nextComponent) => onAddDesiredComponent(baseItem, nextComponent)
                    : undefined
                }
                onUpdateDesiredComponent={
                  onUpdateDesiredComponent
                    ? (componentId, nextComponent) =>
                        onUpdateDesiredComponent(baseItem, componentId, nextComponent)
                    : undefined
                }
                onDeleteDesiredComponent={
                  onDeleteDesiredComponent
                    ? (componentId) => onDeleteDesiredComponent(baseItem, componentId)
                    : undefined
                }
                onPromoteDesiredComponent={
                  onPromoteDesiredComponent
                    ? (componentId) => onPromoteDesiredComponent(baseItem, componentId)
                    : undefined
                }
                onAddPeripheral={
                  onAddPeripheral
                    ? (nextPeripheral) => onAddPeripheral(baseItem, nextPeripheral)
                    : undefined
                }
                onUpdatePeripheral={
                  onUpdatePeripheral
                    ? (peripheralId, nextPeripheral) =>
                        onUpdatePeripheral(baseItem, peripheralId, nextPeripheral)
                    : undefined
                }
                onDeletePeripheral={
                  onDeletePeripheral
                    ? (peripheralId) => onDeletePeripheral(baseItem, peripheralId)
                    : undefined
                }
                onLinkPeripheralProduct={
                  onLinkPeripheralProduct
                    ? (childProductId) => onLinkPeripheralProduct(baseItem, childProductId)
                    : undefined
                }
                onUnlinkPeripheralProduct={onUnlinkPeripheralProduct}
                onJumpToProduct={(productId) => setDetailItemId(productId)}
                onInspectComponentUrl={onInspectComponentUrl}
              />
              );
            })()}

            {/* Editorial Hairline Tech Specs, Highlights & Notes */}
            {(techSpecs.length > 0 || bullets.length > 0 || effective.notes) && (
              <div className="space-y-4">
                {techSpecs.length > 0 && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2 pb-1">
                      <h4 className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Specifiche tecniche
                      </h4>
                      {techSpecs.length > 5 && (
                        <button
                          type="button"
                          onClick={() => setDetailSpecsExpanded((prev) => !prev)}
                          className="min-h-[34px] px-2 text-xs font-semibold text-sky-600 dark:text-sky-400"
                        >
                          {detailSpecsExpanded
                            ? 'Riduci'
                            : `Vedi tutte (${techSpecs.length})`}
                        </button>
                      )}
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-spesa-border border-t border-slate-100 dark:border-spesa-border">
                      {visibleSpecs.map((spec, idx) => (
                        <div
                          key={idx}
                          className="py-2.5 flex items-baseline justify-between gap-4 text-[13px]"
                        >
                          <span className="text-slate-500 dark:text-stone-400 shrink-0 max-w-[44%]">
                            {spec.label}
                          </span>
                          <span className="text-slate-900 dark:text-stone-100 font-medium text-right break-words">
                            {spec.value}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {bullets.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                      Dettagli dal sito
                    </h4>
                    <ul className="space-y-1.5 text-[13px] text-slate-600 dark:text-stone-300 leading-relaxed">
                      {bullets.map((b, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-slate-400 dark:text-stone-500 mt-1 shrink-0">
                            ·
                          </span>
                          <span>{b.value}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {effective.notes && (
                  <div className="rounded-2xl border border-slate-200/75 dark:border-spesa-border bg-slate-50 dark:bg-spesa-canvas/65 px-4 py-3 text-[13px] text-slate-700 dark:text-stone-200 leading-relaxed">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-400 block mb-1">
                      Note personali
                    </span>
                    {effective.notes}
                  </div>
                )}
              </div>
            )}

            {isTendeDaSoleProduct(effective.title) && (
              <TendeDaSoleTaxCard variant="sheet" />
            )}

            {/* Attachments & Vault */}
            <div ref={vaultSectionRef} className="space-y-3 pt-1">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                  Documenti e allegati
                  {totalDocCount > 0 && (
                    <span className="ml-1.5 text-xs font-medium text-slate-400 dark:text-stone-400 tabular-nums">
                      {totalDocCount}
                    </span>
                  )}
                </h4>
                {!readOnly && totalDocCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setDetailAddAttachOpen((prev) => !prev)}
                    className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200"
                  >
                    {detailAddAttachOpen ? (
                      <>
                        <X className="w-3.5 h-3.5" />
                        <span>Chiudi</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-3.5 h-3.5" />
                        <span>Aggiungi</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {!readOnly && showAttachComposer && (
                <div className="rounded-2xl border border-slate-200/75 dark:border-spesa-border bg-slate-50/90 dark:bg-spesa-canvas/65 p-3.5 space-y-2.5">
                  <select
                    value={selectedAttachType}
                    onChange={(e) =>
                      setCardAttachType((prev) => ({
                        ...prev,
                        [baseItem.id]: e.target.value as ArticleAttachmentType,
                      }))
                    }
                    aria-label="Tipologia allegato da caricare"
                    className="w-full min-h-[42px] px-3 py-1.5 text-base sm:text-sm bg-white dark:bg-spesa-card border border-slate-200/80 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {RESEARCH_ATTACHMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isUploadingHere}
                      onClick={() => onTriggerCardFileUpload(baseItem)}
                      className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-spesa-card text-sky-700 dark:text-sky-300 shadow-xs ring-1 ring-slate-200/80 dark:ring-spesa-border-strong text-xs font-semibold disabled:opacity-50"
                    >
                      {isUploadingHere ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Upload className="w-4 h-4" />
                      )}
                      <span>{isUploadingHere ? 'Carico...' : 'Carica file'}</span>
                    </button>

                    {hasAddDocumentLinkSupport && (
                      <button
                        type="button"
                        disabled={isUploadingHere}
                        onClick={() => setDetailLinkDrawerOpen((prev) => !prev)}
                        className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-spesa-card text-indigo-700 dark:text-indigo-300 shadow-xs ring-1 ring-slate-200/80 dark:ring-spesa-border-strong text-xs font-semibold disabled:opacity-50"
                      >
                        <Link2 className="w-4 h-4" />
                        <span>Allega link</span>
                      </button>
                    )}
                  </div>

                  {detailLinkDrawerOpen && hasAddDocumentLinkSupport && (
                    <div className="flex flex-col gap-2 pt-1">
                      <input
                        type="url"
                        inputMode="url"
                        disabled={isUploadingHere}
                        value={attachLinkValue}
                        onChange={(e) =>
                          setCardAttachLinkUrl((prev) => ({
                            ...prev,
                            [baseItem.id]: e.target.value,
                          }))
                        }
                        placeholder="https://... (PDF, scheda, Google Drive)"
                        className="w-full min-h-[42px] px-3 py-2 text-base bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 focus:outline-none focus:border-emerald-500"
                      />
                      <button
                        type="button"
                        disabled={isUploadingHere || !attachLinkValue.trim()}
                        onClick={() => void onCardAttachLink(baseItem)}
                        className="min-h-[42px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-xs font-semibold disabled:opacity-50"
                      >
                        {isUploadingHere ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Link2 className="w-4 h-4" />
                        )}
                        <span>{isUploadingHere ? 'Salvo link...' : 'Salva link'}</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Queued Draft Found Documents */}
              {queuedDraftDocs.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Documenti rilevati dal sito (tocca per includere o escludere):
                  </div>
                  {queuedDraftDocs.map((docLink) => {
                    const isExcluded = Boolean(docLink.excluded);
                    const mappedType = resolveProductOfficialDocAttachmentType(docLink);
                    const meta = getResearchAttachmentTypeMeta(mappedType);
                    return (
                      <div
                        key={docLink.url}
                        role="button"
                        tabIndex={readOnly ? -1 : 0}
                        onClick={() => {
                          if (readOnly) return;
                          triggerHaptic('selection');
                          setPendingDraftFoundDocs((prev) => {
                            const curr = prev[baseItem.id] || [];
                            return {
                              ...prev,
                              [baseItem.id]: curr.map((d) =>
                                d.url === docLink.url ? { ...d, excluded: !d.excluded } : d
                              ),
                            };
                          });
                        }}
                        className={`p-3 rounded-2xl flex items-center justify-between gap-3 transition-colors ${
                          isExcluded
                            ? 'border border-dashed border-slate-300 dark:border-spesa-border-strong bg-slate-50/70 dark:bg-spesa-canvas/55 opacity-75'
                            : 'bg-emerald-50/75 dark:bg-emerald-950/25 ring-1 ring-emerald-200 dark:ring-emerald-500/35'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-lg border inline-flex items-center justify-center shrink-0 ${
                              isExcluded
                                ? 'border-slate-400 bg-white dark:bg-spesa-card dark:border-spesa-border-strong'
                                : 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-stone-950'
                            }`}
                          >
                            {!isExcluded && <Check className="w-3.5 h-3.5" />}
                          </span>
                          <div className="min-w-0">
                            <div
                              className={`text-xs font-semibold truncate ${
                                isExcluded
                                  ? 'line-through text-slate-500 dark:text-stone-400'
                                  : 'text-slate-900 dark:text-stone-100'
                              }`}
                            >
                              {docLink.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-stone-400">
                              {meta.label}
                              {docLink.isOlderVersion ? ' · Versione precedente' : ''}
                            </div>
                          </div>
                        </div>
                        <a
                          href={docLink.url}
                          target="_blank"
                          rel="noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          aria-label={`Apri ${docLink.title}`}
                          className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-sky-600 dark:text-sky-300 shrink-0"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Saved Documents Vault */}
              {itemDocs.length > 0 && (
                <div className="space-y-2.5">
                  {itemDocs.map((docItem) => {
                    const parsedRef = parseResearchDocumentRef(docItem.referenceCode);
                    const savedDocType = parsedRef?.docType || 'altro';
                    const effectiveDocType =
                      pendingCardEdits[baseItem.id]?.docTypes?.[docItem.id] ?? savedDocType;
                    const docMeta = getResearchAttachmentTypeMeta(effectiveDocType);
                    const isImg = docItem.fileMime?.startsWith('image/');
                    const isLinkOnlyDoc = !docItem.fileSize && Boolean(docItem.cloudUrl);
                    const isRetryingHere = retryingDocId === docItem.id;
                    const openTabHref = isLinkOnlyDoc ? docItem.cloudUrl : vaultDocUrls[docItem.id];
                    const displayTitle = resolveProductAttachmentSortTitle(
                      docItem,
                      effective.title
                    );
                    const isPdfFile =
                      docItem.fileMime === 'application/pdf' ||
                      /\.pdf(?:[?#]|$)/i.test(
                        `${docItem.fileName || ''} ${docItem.cloudUrl || ''}`
                      );
                    const canTrimPdf =
                      !readOnly &&
                      hasUpdateDocumentSupport &&
                      !isImg &&
                      isPdfFile &&
                      Boolean(multilingualPdfMap[docItem.id]);
                    const canOpenCard = Boolean(openTabHref || docItem.attachmentKey);
                    const cleanCustomNote =
                      docItem.notes &&
                      !/^(?:File allegato a prodotto|Documento ufficiale collegato)/i.test(
                        docItem.notes.trim()
                      )
                        ? docItem.notes.trim()
                        : '';

                    const isReceiptOrWarranty =
                      effectiveDocType === 'scontrino_fattura' ||
                      effectiveDocType === 'garanzia_extra_family';
                    const fileFormatLabel = isImg
                      ? 'Immagine'
                      : isLinkOnlyDoc
                        ? 'Solo link esterno'
                        : isPdfFile
                          ? 'PDF'
                          : 'File';
                    const tileColorClass = isLinkOnlyDoc
                      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-inset ring-amber-200/80 dark:ring-amber-500/30'
                      : isImg
                        ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 ring-1 ring-inset ring-indigo-200/80 dark:ring-indigo-500/30'
                        : isReceiptOrWarranty
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-200/80 dark:ring-emerald-500/30'
                          : 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 ring-1 ring-inset ring-sky-200/80 dark:ring-sky-500/30';
                    const categoryTextClass = isLinkOnlyDoc
                      ? 'font-semibold text-amber-700 dark:text-amber-300'
                      : isImg
                        ? 'font-semibold text-indigo-700 dark:text-indigo-300'
                        : isReceiptOrWarranty
                          ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                          : 'font-semibold text-sky-700 dark:text-sky-300';
                    const showFooterBar =
                      !isLinkOnlyDoc || canTrimPdf || !readOnly;

                    return (
                      <div
                        key={docItem.id}
                        className={`rounded-2xl border overflow-hidden transition-colors shadow-[0_1px_2px_rgba(15,23,42,0.03)] select-none [-webkit-touch-callout:none] ${
                          isLinkOnlyDoc
                            ? 'border-amber-300/80 dark:border-amber-500/35 bg-amber-50/45 dark:bg-amber-950/20'
                            : 'border-slate-200/90 dark:border-spesa-border-strong bg-white dark:bg-spesa-card'
                        }`}
                      >
                        <div
                          role={canOpenCard ? 'button' : undefined}
                          tabIndex={canOpenCard ? 0 : undefined}
                          aria-label={canOpenCard ? `Apri ${displayTitle}` : undefined}
                          onClick={() => {
                            if (!canOpenCard || openingDocId === docItem.id) return;
                            triggerHaptic('light');
                            void onOpenDocInNewTab(docItem);
                          }}
                          onKeyDown={(e) => {
                            if (!canOpenCard || openingDocId === docItem.id) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              void onOpenDocInNewTab(docItem);
                            }
                          }}
                          className={`px-3.5 py-3 flex items-center gap-3 transition-colors ${
                            canOpenCard
                              ? 'cursor-pointer active:bg-slate-50 dark:active:bg-spesa-subtle'
                              : ''
                          }`}
                        >
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${tileColorClass}`}
                          >
                            {isImg ? (
                              <ImageIcon className="w-4.5 h-4.5" />
                            ) : isLinkOnlyDoc ? (
                              <Link2 className="w-4.5 h-4.5" />
                            ) : (
                              <FileText className="w-4.5 h-4.5" />
                            )}
                          </div>
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-start gap-1.5 min-w-0">
                              {docItem.pinned && (
                                <Star
                                  aria-label="Documento preferito"
                                  className="w-3.5 h-3.5 fill-amber-500 text-amber-500 shrink-0 mt-0.5"
                                />
                              )}
                              <div className="text-[13.5px] font-semibold text-slate-900 dark:text-stone-100 leading-snug line-clamp-2 break-words min-w-0">
                                {displayTitle}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-slate-500 dark:text-stone-400 tabular-nums">
                              <span className={categoryTextClass}>{docMeta.label}</span>
                              <span aria-hidden="true">·</span>
                              <span>{fileFormatLabel}</span>
                              {docItem.fileSize ? (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">
                                    {formatFileSize(docItem.fileSize)}
                                  </span>
                                </>
                              ) : null}
                              {docItem.expiryDate && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Scad. {docItem.expiryDate}</span>
                                </>
                              )}
                              {docItem.pinned && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                                    Preferito
                                  </span>
                                </>
                              )}
                            </div>
                            {cleanCustomNote && (
                              <p className="text-[11.5px] text-slate-500 dark:text-stone-400 line-clamp-1 pt-0.5">
                                {cleanCustomNote}
                              </p>
                            )}
                          </div>
                          {canOpenCard && (
                            <span
                              aria-hidden="true"
                              className="w-7 h-7 inline-flex items-center justify-center text-slate-400 dark:text-stone-400 shrink-0"
                            >
                              {openingDocId === docItem.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-sky-600 dark:text-sky-400" />
                              ) : (
                                <ExternalLink className="w-4 h-4" />
                              )}
                            </span>
                          )}
                        </div>

                        {showFooterBar && (
                          <div className="px-2.5 py-1.5 bg-slate-50/90 dark:bg-spesa-canvas/70 border-t border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 min-w-0 flex-wrap">
                              {!isLinkOnlyDoc && (
                                <button
                                  type="button"
                                  disabled={downloadingDocId === docItem.id}
                                  onClick={() => {
                                    triggerHaptic('light');
                                    void onDownloadDoc(docItem);
                                  }}
                                  className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 active:scale-95 inline-flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                                >
                                  {downloadingDocId === docItem.id ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                  ) : (
                                    <Download className="w-3.5 h-3.5 shrink-0" />
                                  )}
                                  <span>
                                    {downloadingDocId === docItem.id ? 'Scarico...' : 'Scarica'}
                                  </span>
                                </button>
                              )}

                              {canTrimPdf && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    triggerHaptic('light');
                                    onOpenTrimPdfModal(
                                      {
                                        title: docItem.title || displayTitle,
                                        fileName: resolveDocumentDisplayFileName(
                                          docItem.fileName,
                                          `${displayTitle}.pdf`,
                                          `${displayTitle}.pdf`
                                        ),
                                        fileKey: isLinkOnlyDoc ? undefined : docItem.attachmentKey,
                                        cloudUrl: docItem.cloudUrl,
                                      },
                                      docItem
                                    );
                                  }}
                                  className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-brand-600 dark:text-brand-300 hover:bg-brand-50 dark:hover:bg-brand-500/15 active:scale-95 inline-flex items-center gap-1.5 transition-all whitespace-nowrap"
                                >
                                  <Scissors className="w-3.5 h-3.5 shrink-0" />
                                  <span>Solo IT</span>
                                </button>
                              )}

                              {isLinkOnlyDoc && !readOnly && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isRetryingHere || isUploadingHere}
                                    onClick={() => {
                                      triggerHaptic('light');
                                      void onRetryLinkOnlyDocDownload(baseItem, docItem);
                                    }}
                                    className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/15 active:scale-95 inline-flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                                  >
                                    {isRetryingHere ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                                    ) : (
                                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                                    )}
                                    <span>Riprova</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isUploadingHere || isRetryingHere}
                                    onClick={() => {
                                      triggerHaptic('light');
                                      onTriggerCardFileUpload(
                                        baseItem,
                                        parsedRef?.docType || 'manuale',
                                        docItem
                                      );
                                    }}
                                    className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 active:scale-95 inline-flex items-center gap-1.5 transition-all disabled:opacity-50 whitespace-nowrap"
                                  >
                                    <Upload className="w-3.5 h-3.5 shrink-0" />
                                    <span>Carica file</span>
                                  </button>
                                </>
                              )}
                            </div>

                            {!readOnly && (
                              <div className="flex items-center gap-0.5 shrink-0">
                                {hasUpdateDocumentSupport && onToggleDocPinned && (
                                  <button
                                    type="button"
                                    disabled={togglingPinDocId === docItem.id}
                                    onClick={() => {
                                      triggerHaptic('light');
                                      void onToggleDocPinned(docItem);
                                    }}
                                    aria-pressed={Boolean(docItem.pinned)}
                                    aria-label={
                                      docItem.pinned
                                        ? `Rimuovi ${displayTitle} dai preferiti`
                                        : `Aggiungi ${displayTitle} ai preferiti`
                                    }
                                    title={
                                      docItem.pinned
                                        ? 'Rimuovi dai preferiti'
                                        : 'Aggiungi ai preferiti'
                                    }
                                    className={`w-9 h-9 rounded-xl inline-flex items-center justify-center active:scale-95 transition-all disabled:opacity-50 ${
                                      docItem.pinned
                                        ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400'
                                        : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:text-stone-400 dark:hover:text-amber-400 dark:hover:bg-amber-500/15'
                                    }`}
                                  >
                                    <Star
                                      className={`w-4 h-4 ${
                                        docItem.pinned ? 'fill-amber-500 dark:fill-amber-400' : ''
                                      }`}
                                    />
                                  </button>
                                )}

                                {onRequestEditDoc && (
                                  <button
                                    type="button"
                                    disabled={deletingDocId === docItem.id || isRetryingHere}
                                    onClick={() => {
                                      triggerHaptic('light');
                                      onRequestEditDoc(docItem, baseItem);
                                    }}
                                    aria-label={`Modifica ${displayTitle}`}
                                    title="Modifica allegato"
                                    className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:text-stone-400 dark:hover:text-sky-300 dark:hover:bg-sky-500/15 active:scale-95 transition-all disabled:opacity-50"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                )}

                                <button
                                  type="button"
                                  disabled={deletingDocId === docItem.id || isRetryingHere}
                                  onClick={() => {
                                    triggerHaptic('light');
                                    onRequestDeleteDoc(docItem, effective.title);
                                  }}
                                  aria-label={`Elimina ${displayTitle}`}
                                  title="Elimina allegato"
                                  className="w-9 h-9 rounded-xl inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-stone-400 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 active:scale-95 transition-all disabled:opacity-50"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Optional Older / Excluded Versions */}
              {optionalOlderDocs.length > 0 && !readOnly && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    Versioni vecchie / non allegate ({optionalOlderDocs.length}) · tocca per includere:
                  </div>
                  {optionalOlderDocs.map((olderDoc) => {
                    const isAttachingOlder = attachingOptionalDocUrl === olderDoc.url;
                    return (
                      <button
                        key={olderDoc.url}
                        type="button"
                        disabled={Boolean(attachingOptionalDocUrl)}
                        onClick={() => void onAttachOptionalOlderDoc(baseItem, olderDoc)}
                        className="w-full min-h-[46px] px-3.5 py-2.5 rounded-2xl border border-dashed border-amber-300 dark:border-amber-500/40 bg-amber-50/50 dark:bg-amber-950/20 flex items-center justify-between gap-2 text-left disabled:opacity-60"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-slate-600 dark:text-stone-300 line-through truncate">
                            {olderDoc.title}
                          </div>
                          <div className="text-[11px] text-amber-700 dark:text-amber-300">
                            {olderDoc.isOlderVersion
                              ? 'Versione vecchia · tocca per includere'
                              : 'Allegato ripristinabile · tocca per includere'}
                          </div>
                        </div>
                        {isAttachingOlder ? (
                          <Loader2 className="w-4 h-4 animate-spin text-amber-600 shrink-0" />
                        ) : (
                          <Plus className="w-4 h-4 text-amber-700 dark:text-amber-300 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Sleek Floating Action Footer */}
        <div className="px-4 py-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-100 dark:border-spesa-border bg-white/95 dark:bg-spesa-card/95 backdrop-blur-md space-y-2 shrink-0">
          {(isLocalDraft || hasPendingEdits) && !readOnly && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isSavingPendingHere || savingEdit}
                onClick={() =>
                  isLocalDraft
                    ? onDiscardLocalDraft(baseItem.id)
                    : onDiscardPendingCardEdit(baseItem.id)
                }
                className="flex-1 min-h-[44px] px-3 py-2 text-xs font-semibold text-slate-700 dark:text-stone-200 bg-slate-100 dark:bg-spesa-subtle rounded-xl"
              >
                {isLocalDraft ? 'Scarta bozza' : 'Annulla modifiche'}
              </button>
              <button
                type="button"
                disabled={isSavingPendingHere || savingEdit}
                onClick={() => onRequestCommitPendingCardEdit(baseItem)}
                className="flex-[1.5] min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-600 dark:bg-emerald-500 dark:text-stone-950 rounded-xl"
              >
                <Check className="w-4 h-4" />
                <span>Salva modifiche</span>
              </button>
            </div>
          )}

          {!isLocalDraft &&
            !hasPendingEdits &&
            localQueueChange &&
            !readOnly &&
            localQueueChange.opIds.length > 0 && (
              <button
                type="button"
                onClick={() => onDiscardSimulatedOpsForItem(baseItem, localQueueChange)}
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-200 text-xs font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {localQueueChange.isNew
                    ? 'Elimina prodotto simulato dalla coda'
                    : 'Ripristina modifiche simulate'}
                </span>
              </button>
            )}

          <div className="flex items-center justify-around gap-1">
            {!readOnly && (
              <button
                type="button"
                disabled={isRefreshingHere}
                onClick={() => {
                  triggerHaptic('light');
                  onRequestRefresh(baseItem);
                }}
                className="flex-1 min-h-[44px] inline-flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 dark:text-stone-300 hover:bg-slate-100/80 dark:hover:bg-spesa-subtle text-[11px] font-medium disabled:opacity-50"
              >
                <RefreshCw className={`w-4 h-4 ${isRefreshingHere ? 'animate-spin' : ''}`} />
                <span>Aggiorna</span>
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setDetailItemId(null);
                  onStartEdit(baseItem);
                }}
                className="flex-1 min-h-[44px] inline-flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 dark:text-stone-300 hover:bg-slate-100/80 dark:hover:bg-spesa-subtle text-[11px] font-medium"
              >
                <Pencil className="w-4 h-4" />
                <span>Modifica</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onRequestShare(effective);
              }}
              className="flex-1 min-h-[44px] inline-flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 dark:text-stone-300 hover:bg-slate-100/80 dark:hover:bg-spesa-subtle text-[11px] font-medium"
            >
              <Share2 className="w-4 h-4" />
              <span>Condividi</span>
            </button>
            {!readOnly ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('warning');
                  setDetailItemId(null);
                  onRequestDelete(baseItem);
                }}
                className="flex-1 min-h-[44px] inline-flex flex-col items-center justify-center gap-0.5 rounded-xl text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 text-[11px] font-medium"
              >
                <Trash2 className="w-4 h-4" />
                <span>Elimina</span>
              </button>
            ) : !isNoLinkResearchUrl(effective.url) ? (
              <button
                type="button"
                onClick={() => void onCopyUrl(effective)}
                className="flex-1 min-h-[44px] inline-flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-600 dark:text-stone-300 hover:bg-slate-100/80 dark:hover:bg-spesa-subtle text-[11px] font-medium"
              >
                <Copy className="w-4 h-4" />
                <span>{copiedId === baseItem.id ? 'Copiato' : 'Copia link'}</span>
              </button>
            ) : null}
          </div>
        </div>
      </>
    );
  };

  // Bottom Portaled Search & Liquid-Glass Floating Capsule Dock
  const dockNode =
    typeof document !== 'undefined'
      ? createPortal(
          <div
            ref={dockPortalRef}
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
                  {/* Swipe-down handle */}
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

                  {/* Drawer body */}
                  <div
                    ref={resultsScrollRef}
                    onTouchStart={(e) => handleSwipeStart(e, true)}
                    onTouchMove={(e) => handleSwipeMove(e, true)}
                    onTouchEnd={handleSwipeEnd}
                    className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-4"
                  >
                    {/* Quick status & view toggles */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                        Filtri rapidi
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {(['all', 'da_valutare', 'da_acquistare', 'acquistato'] as const).map(
                          (st) => {
                            const active = statusFilter === st;
                            const label =
                              st === 'all' ? 'Tutti' : getResearchStatusMeta(st).label;
                            return (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  triggerHaptic('selection');
                                  setStatusFilter(st);
                                }}
                                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                                  active
                                    ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-stone-950 dark:border-emerald-500'
                                    : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-200'
                                }`}
                              >
                                {label}
                              </button>
                            );
                          }
                        )}
                      </div>
                    </div>

                    {/* Live Search Results */}
                    {searchText.trim() && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-500 dark:text-stone-400">
                            Risultati ({filteredResearches.length})
                          </span>
                          <button
                            type="button"
                            onClick={closeDrawer}
                            className="min-h-[36px] px-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            Vedi in lista
                          </button>
                        </div>
                        {drawerLiveResults.length === 0 ? (
                          <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 p-4 text-center text-xs text-slate-500 dark:text-stone-400">
                            Nessun prodotto per &ldquo;{searchText.trim()}&rdquo;
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50/75 dark:bg-spesa-canvas/65 divide-y divide-slate-200/75 dark:divide-spesa-border overflow-hidden">
                            {drawerLiveResults.map((item) => {
                              const eff = getEffectiveItem(item);
                              const thumb =
                                (eff.imageUrl && brokenImages[item.id] !== eff.imageUrl
                                  ? eff.imageUrl
                                  : undefined) || attachedThumbnails[item.id];
                              return (
                                <button
                                  key={`mres-${item.id}`}
                                  type="button"
                                  onClick={() => {
                                    closeDrawer();
                                    openDetailFor(item.id, false);
                                  }}
                                  className="w-full min-h-[56px] px-3 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                                >
                                  <div className="flex items-center gap-3 min-w-0">
                                    <div
                                      className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center overflow-hidden ${
                                        thumb
                                          ? 'bg-white p-1 ring-1 ring-black/[0.06]'
                                          : 'bg-slate-100 dark:bg-spesa-subtle text-slate-400 dark:text-stone-400'
                                      }`}
                                    >
                                      {thumb ? (
                                        <img
                                          src={thumb}
                                          alt=""
                                          className="w-full h-full object-contain"
                                        />
                                      ) : (
                                        <ShoppingBag className="w-4 h-4" />
                                      )}
                                    </div>
                                    <div className="min-w-0">
                                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100 truncate">
                                        {eff.title}
                                      </div>
                                      <div className="text-xs text-slate-500 dark:text-stone-400 truncate">
                                        {[inferProductBrand(eff), eff.store]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </div>
                                    </div>
                                  </div>
                                  <span className="text-xs font-bold text-slate-900 dark:text-stone-100 shrink-0 tabular-nums">
                                    {typeof eff.priceEur === 'number'
                                      ? formatEuroIt(eff.priceEur)
                                      : 'n/d'}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom Dock Input Bar OR Floating Liquid-Glass Capsule */}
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
                      ref={searchInputRef}
                      type="search"
                      enterKeyHint="search"
                      value={searchText}
                      onFocus={() => setDrawerOpen(true)}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Cerca prodotto, marca, stanza, nota..."
                      className="w-full h-11 pl-10 pr-9 rounded-2xl bg-slate-100 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 font-normal focus:outline-none focus:border-emerald-500"
                    />
                    {searchText && (
                      <button
                        type="button"
                        data-bar-action="true"
                        aria-label="Svuota ricerca"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchText('');
                          searchInputRef.current?.focus({ preventScroll: true });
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
                      className="w-8 h-8 rounded-full shrink-0 inline-flex items-center justify-center border bg-brand-500/14 dark:bg-brand-400/20 border-brand-500/25 dark:border-brand-300/25 text-brand-700 dark:text-brand-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.45)]"
                      aria-hidden="true"
                    >
                      <Search className="w-[15px] h-[15px]" strokeWidth={2.3} />
                    </span>

                    <input
                      ref={searchInputRef}
                      type="search"
                      size={1}
                      enterKeyHint="search"
                      value={searchText}
                      onFocus={() => setDrawerOpen(true)}
                      onChange={(e) => {
                        if (!drawerOpen) setDrawerOpen(true);
                        setSearchText(e.target.value);
                      }}
                      placeholder="Cerca..."
                      className="w-0 flex-1 min-w-0 min-h-[34px] bg-transparent text-base text-slate-900 dark:text-stone-100 placeholder:text-slate-500 dark:placeholder:text-stone-400 font-normal focus:outline-none"
                    />

                    {searchText && (
                      <button
                        type="button"
                        data-bar-action="true"
                        aria-label="Svuota ricerca"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSearchText('');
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
                        setAddSheetOpen(true);
                      }}
                      aria-label="Aggiungi prodotto da link o manualmente"
                      className="shrink-0 w-9 h-9 rounded-full bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-stone-950 text-white inline-flex items-center justify-center shadow-xs active:scale-95 transition-all"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )
      : null;

  return (
    <div className="md:hidden space-y-4 pb-[calc(6.5rem+env(safe-area-inset-bottom))] min-w-0 select-none [-webkit-touch-callout:none]">
      {/* ==================== CLEAN NATIVE MOBILE HEADER (1 row like Spesa & Bollette) ==================== */}
      <header className="flex items-center justify-between gap-2 min-h-[44px]">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-stone-100 leading-none truncate">
          Prodotti
        </h1>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSectionSheetOpen(true);
            }}
            aria-label={`Sezione selezionata: ${
              activePageTab === 'lavori' ? 'Lavori e finiture' : 'Prodotti'
            }. Tocca per cambiare`}
            className={`min-h-[44px] px-3 rounded-xl border text-[13px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 active:scale-[0.97] transition-all ${
              activePageTab === 'lavori'
                ? 'border-amber-300/85 dark:border-amber-500/40 bg-amber-50/90 dark:bg-amber-500/15 text-amber-800 dark:text-amber-200'
                : 'border-emerald-300/80 dark:border-emerald-500/35 bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
            }`}
          >
            {activePageTab === 'lavori' ? (
              <Paintbrush className="w-4 h-4 shrink-0" />
            ) : (
              <ShoppingBag className="w-4 h-4 shrink-0" />
            )}
            <span className="uppercase tracking-wide">
              {activePageTab === 'lavori' ? 'Lavori' : 'Prodotti'}
            </span>
            <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setSettingsOpen(true);
            }}
            title="Impostazioni e filtri Prodotti"
            aria-label="Impostazioni Prodotti"
            className="relative w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong text-slate-700 dark:text-stone-200 shrink-0 active:scale-[0.97] transition-transform"
          >
            <Settings className="w-[18px] h-[18px] text-slate-600 dark:text-stone-300 shrink-0" />
            {activeFilterCount > 0 && (
              <span
                className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-600 dark:bg-emerald-500 text-white dark:text-stone-950 text-[10px] font-bold tabular-nums inline-flex items-center justify-center leading-none"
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
        pageName="Prodotti"
        unlockedFeatures={[
          'Incolla link per ottenere scheda completa con foto, prezzo, colore e specifiche',
          'Allega file PDF, link diretti, ricevute, garanzie o foto direttamente a ciascun prodotto',
        ]}
      />

      {activePageTab === 'lavori' ? (
        <HomeWorksSection
          compact
          items={allLavoriItems}
          allLavoriItems={allLavoriItems}
          getEffectiveItem={getEffectiveItem}
          attachmentCountById={lavoriAttachmentCountById}
          readOnly={readOnly}
          isFilteredToLavori={false}
          onToggleFilterToLavori={() => onChangePageTab('prodotti')}
          onAddHomeWork={onAddHomeWork}
          onEditItem={onStartEdit}
          onDeleteItem={onRequestDelete}
          hideItemsList={false}
          linkedFurnitureByResearchId={linkedFurnitureByResearchId}
          onOpenFurnitureOnMap={onOpenFurnitureOnMap}
          layoutMode={layoutMode}
        />
      ) : (
      <>

      {/* Beveled Hero KPI Bento */}
      {showKpis && (
        <section aria-label="Riepilogo prodotti">
          {layoutMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-2.5">
              {heroKpiCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={card.onTap}
                  className={`relative overflow-hidden min-h-[132px] rounded-2xl border ${card.surfaceClass} px-3 pt-7 pb-3 flex flex-col items-center justify-between text-center active:scale-[0.96] transition-all touch-manipulation select-none`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-0 z-10 max-w-[78%] truncate rounded-br-xl border-b border-r px-2 py-1 text-[10px] font-bold uppercase tracking-wide leading-none tabular-nums ${card.cornerClass}`}
                  >
                    {card.cornerLabel}
                  </span>

                  <ResearchMetricArt kind={card.art} className="w-11 h-11" />

                  <div className="w-full space-y-0.5">
                    <div className="text-[11px] font-semibold text-slate-500 dark:text-stone-400 truncate">
                      {card.title}
                    </div>
                    <div className="font-mono text-[17px] font-bold tracking-tight text-slate-900 dark:text-stone-50 leading-tight tabular-nums truncate">
                      {card.value}
                    </div>
                    <div className={`text-[10.5px] truncate tabular-nums ${card.subToneClass}`}>
                      {card.subtitle}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden shadow-xs">
              {heroKpiCards.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={card.onTap}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-50 dark:active:bg-spesa-subtle transition-colors touch-manipulation"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <ResearchMetricArt kind={card.art} className="w-8 h-8 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-stone-100 truncate">
                        {card.title}
                      </div>
                      <div className={`text-[11px] truncate tabular-nums ${card.subToneClass}`}>
                        {card.subtitle}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-bold text-slate-900 dark:text-stone-50 tabular-nums">
                      {card.value}
                    </div>
                    <span
                      className={`inline-block mt-0.5 px-1.5 py-0.5 rounded-md border text-[9.5px] font-bold uppercase tracking-wide leading-none ${card.cornerClass}`}
                    >
                      {card.cornerLabel}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      )}



      {/* Compact escape chip ONLY when filters/search are active (like Bollette) */}
      {hasAnyActiveFilter && (
        <div className="flex flex-wrap items-center gap-1.5 px-0.5">
          <div className="min-w-0 inline-flex items-stretch rounded-xl border bg-emerald-50 dark:bg-emerald-500/15 border-emerald-400/70 dark:border-emerald-500/45 text-emerald-900 dark:text-emerald-100 overflow-hidden">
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
                handleClearAllFilters();
              }}
              aria-label="Azzera filtri"
              className="min-w-[32px] min-h-[32px] inline-flex items-center justify-center border-l border-emerald-300/70 dark:border-emerald-500/30"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Product Feed */}
      {displayedProductResearches.length === 0 ? (
        allResearches.length > 0 && visibleLavoriItems.length > 0 && categoryFilter === 'all' ? null : (
        <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong bg-white dark:bg-spesa-card/95 px-5 py-10 text-center space-y-3">
          <ShoppingBag className="w-8 h-8 text-slate-400 dark:text-stone-400 mx-auto" />
          <p className="text-sm text-slate-600 dark:text-stone-400">
            {allResearches.length === 0
              ? 'Nessun prodotto ancora salvato. Tocca + in basso per aggiungere un prodotto da link o manualmente.'
              : 'Nessun prodotto corrisponde ai filtri selezionati.'}
          </p>
          {hasAnyActiveFilter ? (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-xs font-semibold text-slate-800 dark:text-stone-100"
            >
              Mostra tutti i prodotti
            </button>
          ) : !readOnly ? (
            <button
              type="button"
              onClick={() => setAddSheetOpen(true)}
              className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>Aggiungi prodotto</span>
            </button>
          ) : null}
        </div>
        )
      ) : groupByRoom ? (
        <div className="space-y-3.5">
          {orderedGroupedRooms.map((group) => {
            const autoExpand = Boolean(searchText.trim()) || selectedRooms.length > 0;
            const isRoomCollapsed = !autoExpand && Boolean(collapsedRooms[group.key]);
            return (
              <section
                key={group.key}
                ref={getRoomSectionRef ? getRoomSectionRef(group.key) : undefined}
                className={`bg-white dark:bg-spesa-card/95 border border-slate-200 dark:border-spesa-border-strong rounded-2xl overflow-hidden transition-all ${
                  roomDragState?.sectionId === group.key
                    ? 'ring-2 ring-brand-500/70 opacity-60 scale-[0.99]'
                    : ''
                }`}
              >
                <div
                  {...getRoomHeaderHoldProps(group.key, visibleRoomIds)}
                  onClick={() => {
                    if (roomSuppressClickRef.current) {
                      roomSuppressClickRef.current = false;
                      return;
                    }
                    toggleRoomCollapsed(group.key);
                  }}
                  className={`px-4 py-3 bg-slate-50/75 dark:bg-spesa-canvas/65 flex items-center justify-between gap-2 cursor-pointer select-none [-webkit-touch-callout:none] ${
                    !isRoomCollapsed ? 'border-b border-slate-200/80 dark:border-spesa-border' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {Boolean(roomDragState) && (
                      <GripVertical className="w-4 h-4 text-slate-400 dark:text-stone-400 shrink-0" />
                    )}
                    <h3 className="text-[15px] font-semibold text-slate-900 dark:text-stone-100 truncate">
                      {group.label}
                    </h3>
                    <span className="text-xs font-medium text-slate-400 dark:text-stone-400 tabular-nums shrink-0">
                      {group.items.length}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[13px] font-semibold text-slate-700 dark:text-stone-200 tabular-nums">
                      {formatEuroIt(group.listTotal)}
                    </span>
                    <span className="w-7 h-7 -mr-1 inline-flex items-center justify-center text-slate-400 dark:text-stone-400">
                      {isRoomCollapsed ? (
                        <ChevronRight className="w-4 h-4" />
                      ) : (
                        <ChevronDown className="w-4 h-4" />
                      )}
                    </span>
                  </div>
                </div>

                {!isRoomCollapsed && (
                  <div
                    className={
                      layoutMode === 'grid'
                        ? 'grid grid-cols-2 gap-2.5 p-2.5 bg-slate-50/45 dark:bg-spesa-canvas/35'
                        : 'divide-y divide-slate-100 dark:divide-spesa-border'
                    }
                  >
                    {group.items.map((item) => renderMobileProductItem(item, true))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <div className={layoutMode === 'grid' ? 'grid grid-cols-2 gap-2.5' : 'space-y-3'}>
          {displayedProductResearches.map((item) => renderMobileProductItem(item, false))}
        </div>
      )}
      </>
      )}

      {dockNode}

      {/* ==================== 1. ADD PRODUCT SHEET ==================== */}
      {addSheetOpen && !readOnly && (
        <SwipeableSheet
          mobileBreakpoint="always"
          portal
          disabled={inspecting}
          onDismiss={() => setAddSheetOpen(false)}
          asForm
          onSubmit={async (e) => {
            await onQuickAddSubmit(e);
            setAddSheetOpen(false);
          }}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 animate-sheet-slide-up"
          ariaLabel="Aggiungi o aggiorna prodotto da link"
        >
          <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1" />
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 inline-flex items-center justify-center shrink-0">
                {matchedExistingForInput ? (
                  <RefreshCw className="w-4 h-4" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-slate-900 dark:text-stone-50 truncate">
                  {matchedExistingForInput
                    ? 'Aggiorna prodotto dal sito'
                    : 'Aggiungi prodotto'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-stone-400">
                  Incolla il link o scegli l&apos;inserimento manuale
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAddSheetOpen(false)}
              aria-label="Chiudi"
              className="w-10 h-10 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative">
            <input
              ref={addUrlInputRef}
              type="text"
              inputMode="url"
              value={linkInput}
              onChange={(e) => {
                setLinkInput(e.target.value);
                if (linkError) setLinkError(null);
              }}
              placeholder="https://www.amazon.it/... o link negozio"
              className="w-full min-h-[48px] pl-3.5 pr-11 py-2.5 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-2xl text-slate-900 dark:text-stone-100 placeholder:text-slate-400 dark:placeholder:text-stone-500 focus:outline-none focus:border-emerald-500"
            />
            {linkInput && (
              <button
                type="button"
                onClick={() => setLinkInput('')}
                aria-label="Svuota URL"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:text-stone-400 dark:hover:text-stone-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {matchedExistingForInput && (
            <div className="rounded-2xl border border-amber-300/80 dark:border-amber-500/40 bg-amber-50/75 dark:bg-amber-950/30 p-3 space-y-2">
              <div className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Già in lista: {getEffectiveItem(matchedExistingForInput).title}
              </div>
              <button
                type="button"
                onClick={() => {
                  setAddSheetOpen(false);
                  onStartEdit(matchedExistingForInput);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-spesa-card border border-amber-300 dark:border-amber-500/40 text-xs font-semibold text-amber-900 dark:text-amber-200"
              >
                Modifica scheda esistente
              </button>
            </div>
          )}

          {linkError && (
            <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/40 px-3 py-2 text-xs text-rose-700 dark:text-rose-200">
              {linkError}
            </div>
          )}
          {linkNotice && !linkError && (
            <div className="rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-500/40 px-3 py-2 text-xs text-sky-800 dark:text-sky-200">
              {linkNotice}
            </div>
          )}

          <button
            type="submit"
            disabled={inspecting || !linkInput.trim()}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:text-stone-950 text-sm font-semibold disabled:opacity-50"
          >
            {inspecting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : matchedExistingForInput ? (
              <RefreshCw className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>
              {inspecting
                ? 'Analisi in corso...'
                : matchedExistingForInput
                  ? 'Aggiorna dal sito'
                  : 'Importa da link'}
            </span>
          </button>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              disabled={inspecting || !linkInput.trim()}
              onClick={async () => {
                await onOpenDraftFromLink(false);
                setAddSheetOpen(false);
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 disabled:opacity-45"
            >
              Anteprima prima
            </button>
            <button
              type="button"
              disabled={inspecting}
              onClick={async () => {
                setLinkInput('');
                setAddSheetOpen(false);
                await onOpenDraftFromLink(true);
              }}
              className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-spesa-border-strong bg-slate-50 dark:bg-spesa-subtle text-xs font-semibold text-slate-700 dark:text-stone-200 disabled:opacity-45"
            >
              Inserimento manuale
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== 2. SECTION PICKER SHEET (like Spesa & Bollette) ==================== */}
      {sectionSheetOpen && (
        <SwipeableSheet
          mobileBreakpoint="always"
          portal
          onDismiss={() => setSectionSheetOpen(false)}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[85dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Scegli sezione Prodotti"
        >
          <div className="pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-spesa-strong" />
          </div>

          <div className="px-4 pb-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Scegli sezione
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

          <div className="p-4 overflow-y-auto overscroll-contain pb-[max(1.25rem,env(safe-area-inset-bottom))]">
            <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
              {(
                [
                  {
                    id: 'prodotti' as const,
                    label: 'Prodotti',
                    sub: `Totale ${formatEuroIt(Math.max(0, pageTotals.listTotal - (categoryFilter === 'all' ? lavoriTotals.listTotal : 0)))}`,
                    count: allResearches.length - allLavoriItems.length,
                    Icon: ShoppingBag,
                    iconTone: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
                  },
                  {
                    id: 'lavori' as const,
                    label: 'Lavori e finiture',
                    sub:
                      allLavoriItems.length > 0
                        ? `Totale ${formatEuroIt(lavoriTotals.listTotal)}`
                        : 'Nessun lavoro inserito',
                    count: allLavoriItems.length,
                    Icon: Paintbrush,
                    iconTone: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
                  },
                ]
              ).map((opt) => {
                const active = activePageTab === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      onChangePageTab(opt.id);
                      setSectionSheetOpen(false);
                    }}
                    className={`w-full min-h-[58px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition-colors ${
                      active
                        ? opt.id === 'lavori'
                          ? 'bg-amber-50/75 dark:bg-amber-500/10'
                          : 'bg-emerald-50/75 dark:bg-emerald-500/10'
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
                        <div className="text-xs tabular-nums truncate text-slate-500 dark:text-stone-400">
                          {opt.sub}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-stone-400">
                        {opt.count}
                      </span>
                      {active && (
                        <Check
                          className={`w-4 h-4 shrink-0 ${
                            opt.id === 'lavori'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== 2B. UNIFIED SETTINGS & FILTERS SHEET (like Bollette) ==================== */}
      {settingsOpen && (
        <SwipeableSheet
          mobileBreakpoint="always"
          portal
          onDismiss={() => setSettingsOpen(false)}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Impostazioni Prodotti"
        >
          <div className="pt-3 pb-1 flex justify-center shrink-0">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full" />
          </div>

          <div className="px-4 pb-3 border-b border-slate-100 dark:border-spesa-border flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Settings className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-base font-bold text-slate-900 dark:text-stone-100 truncate">
                Impostazioni Prodotti
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {hasAnyActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    handleClearAllFilters();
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
            {/* Sezione 1: Azioni */}
            {filteredResearches.length > 0 && (
              <div className="space-y-1.5">
                <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                  Azioni
                </div>
                <div className="rounded-2xl bg-slate-50 dark:bg-spesa-canvas/65 border border-slate-200/80 dark:border-spesa-border divide-y divide-slate-200/80 dark:divide-spesa-border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      void onCopyFilteredList();
                      setSettingsOpen(false);
                    }}
                    className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        {listCopied ? (
                          <Check className="w-[18px] h-[18px]" />
                        ) : (
                          <Copy className="w-[18px] h-[18px]" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                          {listCopied ? 'Elenco copiato!' : 'Copia elenco filtrato'}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                          {filteredResearches.length}{' '}
                          {filteredResearches.length === 1 ? 'articolo' : 'articoli'} negli appunti
                        </div>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 dark:text-stone-500 shrink-0" />
                  </button>
                </div>
              </div>
            )}

            {/* Sezione 2: Visualizzazione */}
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
                        Riquadri listino, pagato reale, stanze e lavori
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
                    Formato prodotti
                  </div>
                  <div
                    className="grid grid-cols-2 gap-1 p-1 bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-xl"
                    role="group"
                    aria-label="Formato prodotti"
                  >
                    <button
                      type="button"
                      onClick={() => toggleLayoutMode('grid')}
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
                      onClick={() => toggleLayoutMode('list')}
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
                  aria-checked={groupByRoom}
                  onClick={() => {
                    triggerHaptic('selection');
                    onToggleGroupByRoom();
                  }}
                  className="w-full min-h-[54px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-left active:bg-slate-100 dark:active:bg-spesa-subtle transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        groupByRoom
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-slate-200/70 dark:bg-spesa-subtle text-slate-600 dark:text-stone-300'
                      }`}
                    >
                      <Home className="w-[18px] h-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-stone-100">
                        Raggruppa per stanza di casa
                      </div>
                      <div className="text-xs text-slate-500 dark:text-stone-400">
                        Divide i prodotti per stanza con totali separati
                      </div>
                    </div>
                  </div>
                  <span
                    className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors ${
                      groupByRoom
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-slate-300 dark:bg-spesa-control'
                    }`}
                    aria-hidden="true"
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        groupByRoom ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {/* Sezione 3: Filtri & Ordinamento */}
            <div className="space-y-4">
              <div className="flex items-center gap-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filtri &amp; Ordinamento</span>
              </div>

              {/* Status Grid */}
              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
                  Stato acquisto
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { value: 'all', label: 'Tutti', count: allResearches.length },
                      {
                        value: 'da_valutare',
                        label: 'Da valutare',
                        count: statusCounts.da_valutare,
                      },
                      {
                        value: 'da_acquistare',
                        label: 'Da acquistare',
                        count: statusCounts.da_acquistare,
                      },
                      {
                        value: 'acquistato',
                        label: 'Acquistato',
                        count: statusCounts.acquistato,
                      },
                    ] as const
                  ).map((st) => {
                    const active = statusFilter === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setStatusFilter(st.value);
                        }}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border flex items-center justify-between text-xs font-semibold transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-600 dark:bg-emerald-500 dark:text-stone-950 dark:border-emerald-500'
                            : 'bg-slate-50 dark:bg-spesa-canvas/65 border-slate-200 dark:border-spesa-border text-slate-700 dark:text-stone-200'
                        }`}
                      >
                        <span>{st.label}</span>
                        <span className="font-mono tabular-nums opacity-80">{st.count}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ordina per */}
              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
                  Ordina per
                </div>
                <SettingsSortList
                  value={sortField}
                  direction={sortDirection}
                  options={[
                    { key: 'title', label: SORT_LABELS.title, defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                    { key: 'price', label: SORT_LABELS.price, defaultDir: 'asc', ascLabel: 'Crescente (€)', descLabel: 'Decrescente (€)' },
                    { key: 'brand', label: SORT_LABELS.brand, defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                    { key: 'store', label: SORT_LABELS.store, defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                    { key: 'room', label: SORT_LABELS.room, defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                    { key: 'status', label: SORT_LABELS.status, defaultDir: 'asc', ascLabel: 'Crescente', descLabel: 'Decrescente' },
                    { key: 'recent', label: SORT_LABELS.recent, defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                  ]}
                  accent="emerald"
                  onSelect={(key, dir) => {
                    setSortField(key);
                    setSortDirection(dir);
                  }}
                />
              </div>

              {/* Stanze Multi-select */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500">
                    Stanze di casa
                  </span>
                  {selectedRooms.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedRooms([])}
                      className="text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                    >
                      Tutte le stanze
                    </button>
                  )}
                </div>
                <div className="rounded-2xl border border-slate-200 dark:border-spesa-border-strong divide-y divide-slate-100 dark:divide-spesa-border overflow-hidden">
                  {RESEARCH_ROOMS.map((rm) => {
                    const cnt = roomStats.counts[rm.id] || 0;
                    const active = selectedRooms.includes(rm.id);
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('selection');
                          setSelectedRooms((prev) =>
                            prev.includes(rm.id)
                              ? prev.filter((k) => k !== rm.id)
                              : [...prev, rm.id]
                          );
                        }}
                        className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between text-sm ${
                          active
                            ? 'bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-100 font-semibold'
                            : 'bg-white dark:bg-spesa-canvas/45 text-slate-700 dark:text-stone-200'
                        }`}
                      >
                        <span>{rm.label}</span>
                        <span className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                          <span>{cnt}</span>
                          {active && (
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                  {roomStats.unassigned > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('selection');
                        setSelectedRooms((prev) =>
                          prev.includes('none')
                            ? prev.filter((k) => k !== 'none')
                            : [...prev, 'none']
                        );
                      }}
                      className={`w-full min-h-[44px] px-3.5 py-2 flex items-center justify-between text-sm ${
                        selectedRooms.includes('none')
                          ? 'bg-emerald-50/90 dark:bg-emerald-500/15 text-emerald-950 dark:text-emerald-100 font-semibold'
                          : 'bg-white dark:bg-spesa-canvas/45 text-slate-700 dark:text-stone-200'
                      }`}
                    >
                      <span>Non assegnata</span>
                      <span className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-stone-400 tabular-nums">
                        <span>{roomStats.unassigned}</span>
                        {selectedRooms.includes('none') && (
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        )}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              {/* Categoria, Marca, Negozio */}
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
                    Categoria
                  </label>
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as 'all' | ProductResearchCategory)
                    }
                    className="w-full min-h-[46px] px-3.5 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    <option value="all">Tutte le categorie</option>
                    {RESEARCH_CATEGORY_OPTIONS.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label} ({categoryCounts[c.value] || 0})
                      </option>
                    ))}
                  </select>
                </div>

                {(availableBrands.length > 0 || hasUnbranded) && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
                      Marca
                    </label>
                    <select
                      value={brandFilter}
                      onChange={(e) => setBrandFilter(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                    >
                      <option value="all">Tutte le marche</option>
                      {availableBrands.map((b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ))}
                      {hasUnbranded && <option value="none">Senza marca</option>}
                    </select>
                  </div>
                )}

                {availableStores.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-stone-500 px-1">
                      Negozio
                    </label>
                    <select
                      value={storeFilter}
                      onChange={(e) => setStoreFilter(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                    >
                      <option value="all">Tutti i negozi</option>
                      {availableStores.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {hasAnyActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    handleClearAllFilters();
                    setSettingsOpen(false);
                  }}
                  className="w-full min-h-[46px] px-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 flex items-center justify-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Azzera tutti i filtri</span>
                </button>
              )}
            </div>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== 3. PRODUCT DETAIL & VAULT SHEET ==================== */}
      {detailBaseItem && (
        <SwipeableSheet
          mobileBreakpoint="always"
          portal
          onDismiss={() => setDetailItemId(null)}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel={`Scheda ${getEffectiveItem(detailBaseItem).title}`}
        >
          {renderDetailContent(detailBaseItem)}
        </SwipeableSheet>
      )}

      {/* ==================== 4. QUICK ACTIONS SHEET ==================== */}
      {actionBaseItem && (() => {
        const eff = getEffectiveItem(actionBaseItem);
        const isRefreshingHere = refreshingId === actionBaseItem.id;
        return (
          <SwipeableSheet
            mobileBreakpoint="always"
            portal
            onDismiss={() => setActionItemId(null)}
            backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
            sheetClassName="w-full max-w-lg bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3 animate-sheet-slide-up"
            ariaLabel={`Azioni per ${eff.title}`}
          >
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1" />
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-spesa-border">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-stone-100 line-clamp-2">
                  {eff.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-stone-400 mt-0.5 tabular-nums">
                  {eff.store}
                  {typeof eff.priceEur === 'number' ? ` · ${formatEuroIt(eff.priceEur)}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActionItemId(null)}
                aria-label="Chiudi menu azioni"
                className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-400 dark:text-stone-400 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => {
                  const id = actionBaseItem.id;
                  setActionItemId(null);
                  openDetailFor(id, false);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-spesa-subtle flex items-center gap-3 text-sm font-semibold text-slate-900 dark:text-stone-100"
              >
                <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Apri scheda completa &amp; allegati</span>
              </button>

              {!isNoLinkResearchUrl(eff.url) && (
                <a
                  href={eff.url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setActionItemId(null)}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/55 flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-stone-200"
                >
                  <ExternalLink className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Apri sito {eff.store}</span>
                </a>
              )}

              {!readOnly && (
                <button
                  type="button"
                  disabled={isRefreshingHere}
                  onClick={() => {
                    setActionItemId(null);
                    onRequestRefresh(actionBaseItem);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/55 flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-stone-200 disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 text-sky-600 dark:text-sky-400 ${isRefreshingHere ? 'animate-spin' : ''}`} />
                  <span>Aggiorna prezzi e dati dal sito</span>
                </button>
              )}

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setActionItemId(null);
                    onStartEdit(actionBaseItem);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/55 flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-stone-200"
                >
                  <Pencil className="w-4 h-4 text-slate-600 dark:text-stone-300" />
                  <span>Modifica dettagli</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setActionItemId(null);
                  onRequestShare(eff);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/55 flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-stone-200"
              >
                <Share2 className="w-4 h-4 text-slate-600 dark:text-stone-300" />
                <span>Condividi / Scarica scheda</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void onCopyUrl(eff);
                  setActionItemId(null);
                }}
                className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-canvas/55 flex items-center gap-3 text-sm font-semibold text-slate-800 dark:text-stone-200"
              >
                <Copy className="w-4 h-4 text-slate-600 dark:text-stone-300" />
                <span>{copiedId === actionBaseItem.id ? 'Link copiato' : 'Copia URL link'}</span>
              </button>

              {!readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setActionItemId(null);
                    onRequestDelete(actionBaseItem);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/35 border border-rose-200 dark:border-rose-500/35 flex items-center gap-3 text-sm font-semibold text-rose-700 dark:text-rose-300"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>
                    {isLocalResearchDraftId(actionBaseItem.id)
                      ? 'Scarta bozza'
                      : 'Elimina prodotto'}
                  </span>
                </button>
              )}
            </div>
          </SwipeableSheet>
        );
      })()}

      {/* ==================== 5. DRAFT PREVIEW / MANUAL ADD SHEET ==================== */}
      {draftForm.open && !readOnly && (
        <SwipeableSheet
          mobileBreakpoint="always"
          portal
          disabled={draftForm.savingNew}
          onDismiss={draftForm.onClose}
          asForm
          onSubmit={draftForm.onSubmit}
          backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
          sheetClassName="w-full max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
          ariaLabel="Anteprima e dettagli nuovo prodotto"
        >
          <div className="px-4 pt-2.5 pb-3 border-b border-slate-200 dark:border-spesa-border shrink-0">
            <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mb-2.5" />
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-stone-50">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>Dettagli nuovo prodotto</span>
              </span>
              <button
                type="button"
                onClick={draftForm.onClose}
                aria-label="Chiudi anteprima"
                className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-4 space-y-4 text-xs"
            data-no-sheet-swipe="true"
          >
            {draftForm.imageUrl && /^https?:\/\/.+/.test(draftForm.imageUrl) && (
              <div className="w-full h-32 rounded-2xl bg-white border border-slate-200 dark:border-spesa-border-strong flex items-center justify-center p-2">
                <img
                  src={draftForm.imageUrl}
                  alt={draftForm.title || 'Anteprima'}
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                Titolo prodotto *
              </label>
              <input
                type="text"
                required
                maxLength={160}
                value={draftForm.title}
                onChange={(e) => draftForm.setTitle(e.target.value)}
                placeholder="Es. Lavatrice Samsung..."
                className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  {isHomeWorkCategory(draftForm.category) ? 'Fornitore / Impresa *' : 'Negozio *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draftForm.store}
                  onChange={(e) => draftForm.setStore(e.target.value)}
                  placeholder={isHomeWorkCategory(draftForm.category) ? 'Imbianchino, Negozio parati...' : 'Amazon, IKEA...'}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Prezzo (€)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="1000000"
                  value={draftForm.price}
                  onChange={(e) => draftForm.setPrice(e.target.value)}
                  placeholder="58.00"
                  className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>
            </div>

            {draftForm.status === 'acquistato' && (
              <div className="space-y-1">
                <label className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  Prezzo pagato (€)
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="1000000"
                  value={draftForm.paidPrice}
                  onChange={(e) => draftForm.setPaidPrice(e.target.value)}
                  placeholder="49.90"
                  className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-emerald-300 dark:border-emerald-500/40 rounded-xl text-emerald-700 dark:text-emerald-200"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                {isHomeWorkCategory(draftForm.category) ? 'Link URL (opzionale per lavori)' : 'Link URL *'}
              </label>
              <input
                type="text"
                inputMode="url"
                required={!isHomeWorkCategory(draftForm.category)}
                maxLength={1000}
                value={draftForm.url}
                onChange={(e) => draftForm.setUrl(e.target.value)}
                placeholder={isHomeWorkCategory(draftForm.category) ? 'Opzionale (preventivo / scheda)' : 'https://...'}
                className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Marca
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={draftForm.brand}
                  onChange={(e) => draftForm.setBrand(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Modello / ASIN
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={draftForm.model}
                  onChange={(e) => draftForm.setModel(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Stanza
                </label>
                <select
                  value={draftForm.room}
                  onChange={(e) => draftForm.setRoom(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                >
                  <option value="">Nessuna stanza</option>
                  {RESEARCH_ROOMS.map((rm) => (
                    <option key={rm.id} value={rm.id}>
                      {rm.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Stato
                </label>
                <select
                  value={draftForm.status}
                  onChange={(e) => {
                    const next = e.target.value as ProductResearchStatus;
                    draftForm.setStatus(next);
                    if (next !== 'acquistato') draftForm.setPaidPrice('');
                  }}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                >
                  {RESEARCH_STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                Categoria
              </label>
              <select
                value={draftForm.category}
                onChange={(e) => draftForm.setCategory(e.target.value as ProductResearchCategory)}
                className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
              >
                {RESEARCH_CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                URL Immagine
              </label>
              <input
                type="text"
                inputMode="url"
                maxLength={1000}
                value={draftForm.imageUrl}
                onChange={(e) => draftForm.setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                Colore / Finitura
              </label>
              <MobileColorFieldInput
                value={draftForm.color}
                onChange={draftForm.setColor}
                onCommit={(nextVal, prevVal) => {
                  draftForm.setTitle(
                    replaceColorInTitle(
                      draftForm.title,
                      nextVal,
                      prevVal,
                      draftForm.availableColors
                    ).slice(0, 160)
                  );
                  const variantImg = findColorImageUrl(draftForm.colorImages, nextVal);
                  if (variantImg) draftForm.setImageUrl(variantImg);
                }}
                options={draftForm.availableColors}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                Taglia / Capacità
              </label>
              <MobileSizeFieldInput
                value={draftForm.size}
                onChange={draftForm.setSize}
                onCommit={(nextVal, prevVal) => {
                  draftForm.setTitle(
                    replaceSizeInTitle(
                      draftForm.title,
                      nextVal,
                      prevVal,
                      draftForm.availableSizes
                    ).slice(0, 160)
                  );
                  const variantPrice = findSizePrice(draftForm.sizePrices, nextVal);
                  if (typeof variantPrice === 'number') {
                    draftForm.setPrice(String(variantPrice));
                  }
                }}
                options={draftForm.availableSizes}
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                Specifiche tecniche (Etichetta: Valore)
              </label>
              <textarea
                rows={4}
                value={draftForm.techSpecs}
                onChange={(e) => draftForm.setTechSpecs(e.target.value)}
                className="w-full px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Informazioni &amp; Punti chiave
                </label>
                <span className="text-[11px] font-mono text-slate-500 dark:text-stone-400 tabular-nums">
                  {joinResearchSpecsAndInfo(draftForm.techSpecs, draftForm.infoText).length}/2000
                </span>
              </div>
              <textarea
                rows={4}
                value={draftForm.infoText}
                onChange={(e) => draftForm.setInfoText(e.target.value)}
                className="w-full px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                Note personali
              </label>
              <input
                type="text"
                maxLength={400}
                value={draftForm.notes}
                onChange={(e) => draftForm.setNotes(e.target.value)}
                className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
              />
            </div>

            {/* Draft Attachments & Found Documents */}
            <div className="pt-2 border-t border-slate-200 dark:border-spesa-border space-y-2.5">
              <div className="text-xs font-semibold text-slate-700 dark:text-stone-300">
                Allega file (PDF, ricevute, foto)
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={draftForm.attachmentType}
                  onChange={(e) =>
                    draftForm.setAttachmentType(e.target.value as ArticleAttachmentType)
                  }
                  className="flex-1 min-w-0 min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                >
                  {RESEARCH_ATTACHMENT_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <label className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/35 text-xs font-semibold text-emerald-700 dark:text-emerald-200 cursor-pointer shrink-0">
                  <Upload className="w-4 h-4" />
                  <span>Scegli file</span>
                  <input
                    type="file"
                    multiple
                    accept="application/pdf,.pdf,image/*,.doc,.docx,.txt"
                    onChange={draftForm.onQueueFiles}
                    className="hidden"
                  />
                </label>
              </div>

              {draftForm.attachments.length > 0 && (
                <div className="space-y-1.5">
                  {draftForm.attachments.map((att) => (
                    <div
                      key={att.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-spesa-canvas border border-slate-200 dark:border-spesa-border-strong"
                    >
                      <span className="truncate text-xs text-slate-800 dark:text-stone-200">
                        {att.file.name} · {formatFileSize(att.file.size)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          draftForm.setAttachments((prev) => prev.filter((a) => a.id !== att.id))
                        }
                        aria-label={`Rimuovi ${att.file.name}`}
                        className="w-8 h-8 inline-flex items-center justify-center text-rose-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {draftForm.foundDocuments.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                    Documenti ufficiali rilevati ({draftForm.foundDocuments.filter((d) => !d.excluded).length}/{draftForm.foundDocuments.length}):
                  </div>
                  {draftForm.foundDocuments.map((docLink) => {
                    const isExcluded = Boolean(docLink.excluded);
                    return (
                      <button
                        key={docLink.url}
                        type="button"
                        onClick={() =>
                          draftForm.setFoundDocuments((prev) =>
                            prev.map((d) =>
                              d.url === docLink.url ? { ...d, excluded: !d.excluded } : d
                            )
                          )
                        }
                        className={`w-full min-h-[42px] px-3 py-2 rounded-xl border flex items-center gap-2 text-left text-xs ${
                          isExcluded
                            ? 'border-dashed border-slate-300 dark:border-spesa-border-strong opacity-70 line-through'
                            : 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-500/40 dark:bg-emerald-950/25'
                        }`}
                      >
                        <Check
                          className={`w-4 h-4 shrink-0 ${
                            isExcluded
                              ? 'opacity-20'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        />
                        <span className="truncate">{docLink.title}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-card flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={draftForm.savingNew}
              onClick={draftForm.onClose}
              className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-sm font-semibold text-slate-700 dark:text-stone-200 disabled:opacity-50"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={draftForm.savingNew}
              className="flex-[1.5] min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-sm font-semibold disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>{draftForm.savingNew ? 'Salvataggio...' : 'Salva prodotto'}</span>
            </button>
          </div>
        </SwipeableSheet>
      )}

      {/* ==================== 6. EDIT PRODUCT SHEET ==================== */}
      {editForm.editingItem && !readOnly && (() => {
        const target = editForm.editingItem;
        const origBrand = (
          inferProductBrand(target) ||
          target.brand ||
          ''
        ).trim();
        const origPrice =
          typeof target.priceEur === 'number'
            ? Math.round(target.priceEur * 100) / 100
            : undefined;
        const origPaid =
          target.status === 'acquistato' && typeof target.paidPriceEur === 'number'
            ? Math.round(target.paidPriceEur * 100) / 100
            : undefined;
        const nextPrice = parseOptionalPriceInput(editForm.price);
        const nextPaid =
          editForm.status === 'acquistato'
            ? parseOptionalPriceInput(editForm.paidPrice)
            : undefined;
        const normEditUrl = normalizeResearchUrlInput(editForm.url) || editForm.url.trim();
        const normOrigUrl = normalizeResearchUrlInput(target.url) || target.url.trim();
        const origSplit = splitResearchSpecsAndInfo(target.specs);
        const isDirty =
          isLocalResearchDraftId(target.id) ||
          editForm.title.trim() !== target.title.trim() ||
          normEditUrl !== normOrigUrl ||
          editForm.store.trim() !== target.store.trim() ||
          editForm.brand.trim() !== origBrand ||
          editForm.color.trim() !== (target.color || '').trim() ||
          editForm.size.trim() !== (target.size || '').trim() ||
          editForm.model.trim() !== (target.model || '').trim() ||
          editForm.category !== target.category ||
          editForm.status !== target.status ||
          (normalizeResearchRoom(editForm.room) || '') !==
            (normalizeResearchRoom(target.room) || '') ||
          nextPrice !== origPrice ||
          nextPaid !== origPaid ||
          editForm.imageUrl.trim() !== (target.imageUrl || '').trim() ||
          editForm.techSpecs.trim() !== origSplit.techSpecs.trim() ||
          editForm.infoText.trim() !== origSplit.infoText.trim() ||
          editForm.notes.trim() !== (target.notes || '').trim() ||
          !areProductComponentsEqual(editForm.components, target.components) ||
          (sanitizeParentProductId(editForm.parentProductId) || '') !==
            (sanitizeParentProductId(target.parentProductId) || '') ||
          editForm.familyWarranty !== resolveEffectiveFamilyWarranty(target);

        return (
          <SwipeableSheet
            mobileBreakpoint="always"
            topZonePx={164}
            bottomZonePx={75}
            portal
            disabled={editForm.savingEdit}
            onDismiss={editForm.onClose}
            asForm
            onSubmit={(e) => {
              if (!isDirty) {
                e.preventDefault();
                editForm.onClose();
                return;
              }
              editForm.onSubmit(e, target);
            }}
            backdropClassName="fixed inset-0 z-[80] flex items-end justify-center bg-stone-950/60 backdrop-blur-[2px] animate-sheet-backdrop-in"
            sheetClassName="w-full max-w-lg max-h-[92dvh] flex flex-col bg-white dark:bg-spesa-card border-t border-slate-200 dark:border-spesa-border-strong rounded-t-3xl shadow-2xl overflow-hidden animate-sheet-slide-up"
            ariaLabel={`Modifica ${target.title}`}
          >
            <div className="px-4 pt-2.5 pb-3 border-b border-slate-200 dark:border-spesa-border shrink-0">
              <div className="w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto mb-2.5" />
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-base font-bold text-slate-900 dark:text-stone-50">
                  <Pencil className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Modifica prodotto</span>
                </span>
                <button
                  type="button"
                  onClick={editForm.onClose}
                  aria-label="Chiudi modifica"
                  className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-stone-400"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div
              className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 pb-4 space-y-4 text-xs"
              data-no-sheet-swipe="true"
            >
              <div className="pt-4 space-y-1" data-allow-sheet-swipe="true">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Titolo *
                </label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={editForm.title}
                  onChange={(e) => editForm.setTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  {isHomeWorkCategory(editForm.category) ? 'Link URL (opzionale)' : 'Link URL *'}
                </label>
                <input
                  type={isHomeWorkCategory(editForm.category) ? 'text' : 'url'}
                  inputMode="url"
                  required={!isHomeWorkCategory(editForm.category)}
                  maxLength={1000}
                  value={isNoLinkResearchUrl(editForm.url) && isHomeWorkCategory(editForm.category) ? '' : editForm.url}
                  onChange={(e) => editForm.setUrl(e.target.value)}
                  placeholder={isHomeWorkCategory(editForm.category) ? 'Opzionale per lavori / finiture' : 'https://...'}
                  className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Negozio *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={60}
                    value={editForm.store}
                    onChange={(e) => editForm.setStore(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Prezzo online (€)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max="1000000"
                    value={editForm.price}
                    onChange={(e) => editForm.setPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                  />
                </div>
              </div>

              {editForm.status === 'acquistato' && (
                <div className="space-y-1">
                  <label className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    Prezzo pagato (€)
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max="1000000"
                    value={editForm.paidPrice}
                    onChange={(e) => editForm.setPaidPrice(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-emerald-300 dark:border-emerald-500/40 rounded-xl text-emerald-700 dark:text-emerald-200"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Marca
                  </label>
                  <input
                    type="text"
                    maxLength={60}
                    value={editForm.brand}
                    onChange={(e) => editForm.setBrand(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Modello / Codice
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={editForm.model}
                    onChange={(e) => editForm.setModel(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Stanza
                  </label>
                  <select
                    value={editForm.room}
                    onChange={(e) => editForm.setRoom(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    <option value="">Nessuna stanza</option>
                    {RESEARCH_ROOMS.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Stato
                  </label>
                  <select
                    value={editForm.status}
                    onChange={(e) => {
                      const next = e.target.value as ProductResearchStatus;
                      editForm.setStatus(next);
                      if (next !== 'acquistato') editForm.setPaidPrice('');
                    }}
                    className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                  >
                    {RESEARCH_STATUS_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Categoria
                </label>
                <select
                  value={editForm.category}
                  onChange={(e) => editForm.setCategory(e.target.value as ProductResearchCategory)}
                  className="w-full min-h-[44px] px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100 [color-scheme:light] dark:[color-scheme:dark]"
                >
                  {RESEARCH_CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  URL Immagine
                </label>
                <input
                  type="url"
                  inputMode="url"
                  maxLength={1000}
                  value={editForm.imageUrl}
                  onChange={(e) => editForm.setImageUrl(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 text-base font-mono bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Colore
                </label>
                <MobileColorFieldInput
                  value={editForm.color}
                  onChange={editForm.setColor}
                  onCommit={(nextVal, prevVal) => {
                    editForm.setTitle(
                      replaceColorInTitle(
                        editForm.title,
                        nextVal,
                        prevVal,
                        editForm.availableColors
                      ).slice(0, 160)
                    );
                    const variantImg = findColorImageUrl(editForm.colorImages, nextVal);
                    if (variantImg) editForm.setImageUrl(variantImg);
                  }}
                  options={editForm.availableColors}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Taglia / Capacità
                </label>
                <MobileSizeFieldInput
                  value={editForm.size}
                  onChange={editForm.setSize}
                  onCommit={(nextVal, prevVal) => {
                    editForm.setTitle(
                      replaceSizeInTitle(
                        editForm.title,
                        nextVal,
                        prevVal,
                        editForm.availableSizes
                      ).slice(0, 160)
                    );
                    const variantPrice = findSizePrice(editForm.sizePrices, nextVal);
                    if (typeof variantPrice === 'number') {
                      editForm.setPrice(String(variantPrice));
                    }
                  }}
                  options={editForm.availableSizes}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Specifiche tecniche (Etichetta: Valore)
                </label>
                <textarea
                  rows={4}
                  value={editForm.techSpecs}
                  onChange={(e) => editForm.setTechSpecs(e.target.value)}
                  className="w-full px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                    Informazioni &amp; Punti chiave
                  </label>
                  <span className="text-[11px] font-mono text-slate-500 dark:text-stone-400 tabular-nums">
                    {joinResearchSpecsAndInfo(editForm.techSpecs, editForm.infoText).length}/2000
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={editForm.infoText}
                  onChange={(e) => editForm.setInfoText(e.target.value)}
                  className="w-full px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>Periferica di (prodotto collegato)</span>
                </label>
                <select
                  value={editForm.parentProductId}
                  onChange={(e) => editForm.setParentProductId(e.target.value)}
                  className="w-full h-11 px-3 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                >
                  <option value="">Nessuno (prodotto indipendente)</option>
                  {[...allResearches]
                    .filter((cand) => cand.id !== target.id)
                    .sort((a, b) => {
                      const score = (r: ProductResearchRecord) => {
                        let s = 0;
                        if ((r.components?.length || 0) > 0) s += 50;
                        if (/\bpc\b|fisso|desktop|computer|workstation/i.test(r.title)) s += 35;
                        if (target.room && r.room === target.room) s += 10;
                        return s;
                      };
                      return score(b) - score(a) || a.title.localeCompare(b.title, 'it');
                    })
                    .map((cand) => (
                      <option key={cand.id} value={cand.id}>
                        {cand.title}
                        {cand.store ? ` (${cand.store})` : ''}
                      </option>
                    ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-600 dark:text-stone-400">
                  Note personali
                </label>
                <textarea
                  rows={2}
                  maxLength={400}
                  value={editForm.notes}
                  onChange={(e) => editForm.setNotes(e.target.value)}
                  className="w-full px-3 py-2 text-base bg-slate-50 dark:bg-spesa-canvas border border-slate-300 dark:border-spesa-border-strong rounded-xl text-slate-900 dark:text-stone-100"
                />
              </div>
            </div>

            <div className="px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] border-t border-slate-200 dark:border-spesa-border bg-white dark:bg-spesa-card flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={editForm.savingEdit}
                onClick={editForm.onClose}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-spesa-subtle text-sm font-semibold text-slate-700 dark:text-stone-200 disabled:opacity-50"
              >
                {isDirty ? 'Annulla' : 'Chiudi'}
              </button>
              {isDirty && (
                <button
                  type="submit"
                  disabled={editForm.savingEdit}
                  className="flex-[1.5] min-h-[46px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 text-white dark:bg-emerald-500 dark:text-stone-950 text-sm font-semibold disabled:opacity-50"
                >
                  <Check className="w-4 h-4" />
                  <span>{editForm.savingEdit ? 'Salvataggio...' : 'Salva modifiche'}</span>
                </button>
              )}
            </div>
          </SwipeableSheet>
        );
      })()}
    </div>
  );
};

function buildUniqueVariantOptions(
  list: string[] | undefined,
  currentVal: string | undefined,
  baseVal: string | undefined,
  normFn: (v: string) => string
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const push = (raw?: string) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = normFn(clean);
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  (list || []).forEach(push);
  if (out.length > 0) {
    push(currentVal);
    push(baseVal);
  }
  return out;
}
