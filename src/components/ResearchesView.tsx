import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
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
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Paintbrush,
  Paperclip,
  Pencil,
  Pin,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Share2,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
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
import {
  discardSimulatedFirestoreOps,
  getSimulatedFirestoreOps,
  isFirestoreQuotaExceededActive,
  restoreSimulatedDeletedAttachment,
  SimulatedFirestoreOp,
  subscribeFirestoreQuotaExceeded,
  subscribeSimulatedFirestoreOps,
} from '../firebase';
import {
  getAppSettings,
  subscribeAppSettings,
  updateAppSettings,
  useAppSettings,
} from '../utils/appSettings';
import {
  buildResearchDocumentRef,
  getDocumentsForResearch,
  parseResearchDocumentRef,
} from '../utils/carGroceryStore';
import {
  buildDocumentSharePayload,
  downloadShareableItem,
  formatFileSize,
  getLocalVaultFile,
  getVaultFile,
  isEnergyLabelText,
  MAX_CLOUD_FILE_BYTES,
  resolveDefaultCategoryForResearchDoc,
  resolveDocumentDisplayFileName,
  resolveProductOfficialDocAttachmentType,
  resolveVaultBlobPresentation,
  saveVaultFile,
  ShareableItemPayload,
  triggerFileDownload,
} from '../utils/documentVault';
import { isVaultLockedError } from '../utils/vaultCrypto';
import {
  areProductComponentsEqual,
  computeMissingLiveOptions,
  computeProductComponentsTotal,
  DEFAULT_RESEARCH_ROOM_ORDER,
  EXTRA_FAMILY_COVERAGE_INFO,
  findColorImageUrl,
  findColorNameForHex,
  findSizePrice,
  formatEuroIt,
  getResearchAttachmentTypeMeta as getAttachmentTypeMeta,
  getResearchCategoryLabel as getCategoryLabel,
  getResearchRoomLabel,
  getResearchStatusMeta as getStatusMeta,
  inferProductBrand,
  inferResearchRoom,
  InspectedDocumentLink,
  INTERNAL_HOME_WORK_URL,
  isDefaultExtraFamilyProduct,
  isHomeWorkCategory,
  isLocalResearchDraftId as isLocalDraftId,
  isNoLinkResearchUrl,
  joinResearchSpecsAndInfo as joinSpecsAndInfo,
  LOCAL_RESEARCH_DRAFT_PREFIX as LOCAL_DRAFT_PREFIX,
  LocalQueueChangeEntry,
  mergePreservedVariantOptions,
  normalizeBrandName,
  normalizeColorOptionKey,
  normalizeResearchRoom,
  normalizeResearchUrlInput as normalizeUrlInput,
  normalizeSizeOptionKey,
  OptionalResearchDocEntry,
  parseOptionalPriceInput,
  parseResearchSpecLines as parseSpecLines,
  QueuedDraftAttachment,
  replaceColorInTitle,
  replaceSizeInTitle,
  RESEARCH_ATTACHMENT_TYPE_OPTIONS as ATTACHMENT_TYPE_OPTIONS,
  RESEARCH_CATEGORY_OPTIONS as CATEGORY_OPTIONS,
  RESEARCH_ROOMS,
  RESEARCH_STATUS_OPTIONS as STATUS_OPTIONS,
  ResearchRoomId,
  ResearchRoomOrderKey,
  ResearchSortField,
  ResearchViewMode,
  resolveColorHex,
  resolveEffectiveFamilyWarranty,
  sanitizeColorImagesMap,
  sanitizeParentProductId,
  sanitizeProductComponents,
  sanitizeProductPeripherals,
  sanitizeSizePricesMap,
  SortDirection,
  sortSizeOptions,
  splitResearchSpecsAndInfo as splitSpecsAndInfo,
} from '../utils/researchHelpers';
import { HomeWorkDraftPreset, HomeWorksSection } from './HomeWorksSection';
import { AccessUnlockBanner } from './AccessUnlockBanner';
import { ShareSheetModal } from './ShareSheetModal';
import { PdfItalianTrimModal, PdfItalianTrimTarget } from './PdfItalianTrimModal';
import { LinkedFurnitureMapLinks } from './LinkedFurnitureMapLinks';
import { ResearchComponentsList } from './ResearchComponentsEditor';
import { ResearchesMobileView } from './ResearchesMobileView';
import { DragOverlaySectionMeta, SectionDragOverlay } from './SectionDragOverlay';
import { SplitSortControl, SplitSortOption } from './SplitSortControl';
import { SwipeableSheet } from './SwipeableSheet';
import { isTendeDaSoleProduct, TendeDaSoleTaxCard } from './TendeDaSoleTaxCard';
import { useReorderableSections } from '../hooks/useReorderableSections';
import {
  MultilingualPdfCandidate,
  useMultilingualPdfMap,
} from '../hooks/useMultilingualPdfMap';
import {
  autoTrimMultilingualManualPdf,
  buildPdfMultilangCacheKey,
  PdfExtractResult,
  setCachedPdfMultilingual,
} from '../utils/pdfItalianExtractor';
import {
  hasAvailableBackend,
  isStaticHostingOrigin,
  markSameOriginBackendUnavailable,
  resolveApiUrl,
} from '../utils/apiBase';
import {
  clientInspectWithOpenCatalogs,
  markOlderDocumentVersions,
} from '../utils/clientCatalogInspect';
import {
  diffResearchSpecs,
  diffVariantOptionLists,
  normalizeBulletCompareKey,
  normalizeSpecLabelKey,
  parseResearchQueueDiffDetails,
  ResearchSiteRefreshDiff,
} from '../utils/researchDiff';
import { MappaFurnitureItem } from '../utils/mappaModel';

interface ResearchesViewProps {
  researches: ProductResearchRecord[];
  researchDocuments: HomeDocumentRecord[];
  readOnly?: boolean;
  onSignIn?: () => void;
  linkedFurnitureByResearchId?: Record<string, MappaFurnitureItem[]>;
  onOpenFurnitureOnMap?: (furnitureId: string) => void;
  focusResearchRequest?: { researchId: string; nonce: number } | null;
  onConsumeFocusResearch?: () => void;
  onAddResearch: (
    item: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>
  ) => Promise<string | void>;
  onUpdateResearch: (
    id: string,
    item: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>
  ) => Promise<void>;
  onDeleteResearch: (id: string) => Promise<void>;
  onUploadResearchDocument: (
    researchId: string,
    docType: ArticleAttachmentType,
    title: string,
    provider: string,
    file: File,
    cloudUrl?: string,
    options?: { isOlderVersion?: boolean; replacesDocId?: string }
  ) => Promise<void>;
  onAddResearchDocumentLink?: (
    researchId: string,
    docType: ArticleAttachmentType,
    title: string,
    provider: string,
    cloudUrl: string,
    noteText?: string,
    options?: { isOlderVersion?: boolean }
  ) => Promise<void>;
  onUpdateResearchDocumentType?: (
    docId: string,
    researchId: string,
    docType: ArticleAttachmentType
  ) => Promise<void>;
  onUpdateResearchDocument?: (
    id: string,
    docItem: Omit<HomeDocumentRecord, 'id'>
  ) => Promise<void>;
  onRenameResearchDocument?: (
    doc: HomeDocumentRecord,
    nextTitle: string
  ) => Promise<void>;
  onDeleteResearchDocument: (docId: string) => Promise<void>;
}

const VIEW_MODE_STORAGE_KEY = 'myhome_researches_view_mode';
const GROUP_BY_ROOM_STORAGE_KEY = 'myhome_researches_group_by_room';
const SIZE_PRICES_CACHE_STORAGE_KEY = 'myhome_researches_size_prices_v1';
const COLOR_IMAGES_CACHE_STORAGE_KEY = 'myhome_researches_color_images_v1';
const UNAVAILABLE_VARIANTS_CACHE_STORAGE_KEY = 'myhome_researches_unavailable_variants_v1';

function italianDateToIsoInput(raw?: string): string {
  const s = (raw || '').trim();
  if (!s) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (!m) return '';
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const d = new Date(year, month - 1, day);
  if (d.getFullYear() !== year || d.getMonth() !== month - 1 || d.getDate() !== day) return '';
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isoInputToItalianDate(iso?: string): string {
  const s = (iso || '').trim();
  const match = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function isBackendApiUnavailable(): boolean {
  return !hasAvailableBackend();
}

function buildSizePriceCacheKey(rawUrl?: string): string {
  if (!rawUrl) return '';
  const trimmed = rawUrl.trim();
  const asinMatch = trimmed.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i);
  if (asinMatch?.[1]) {
    try {
      const host = new URL(trimmed).hostname.toLowerCase();
      if (host.includes('amazon.')) return `${host}/dp/${asinMatch[1].toUpperCase()}`;
    } catch {
      // ignore URL parse error
    }
  }
  return trimmed.split('#')[0].slice(0, 300);
}

function readCachedSizePrices(url?: string): Record<string, number> | undefined {
  if (typeof window === 'undefined' || !url) return undefined;
  const key = buildSizePriceCacheKey(url);
  if (!key) return undefined;
  try {
    const raw = window.localStorage.getItem(SIZE_PRICES_CACHE_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeSizePricesMap(parsed?.[key]);
  } catch {
    return undefined;
  }
}

function writeCachedSizePrices(url: string | undefined, sizePrices: Record<string, number> | undefined) {
  if (typeof window === 'undefined' || !url || !sizePrices) return;
  const clean = sanitizeSizePricesMap(sizePrices);
  const key = buildSizePriceCacheKey(url);
  if (!clean || !key) return;
  try {
    const raw = window.localStorage.getItem(SIZE_PRICES_CACHE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Record<string, number>>) : {};
    const existing = sanitizeSizePricesMap(parsed?.[key]) || {};
    const merged = sanitizeSizePricesMap({ ...existing, ...clean }) || clean;
    const next: Record<string, Record<string, number>> = { ...parsed, [key]: merged };
    const keys = Object.keys(next);
    if (keys.length > 60) {
      for (const oldKey of keys.slice(0, keys.length - 60)) {
        delete next[oldKey];
      }
    }
    window.localStorage.setItem(SIZE_PRICES_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

function readCachedColorImages(url?: string): Record<string, string> | undefined {
  if (typeof window === 'undefined' || !url) return undefined;
  const key = buildSizePriceCacheKey(url);
  if (!key) return undefined;
  try {
    const raw = window.localStorage.getItem(COLOR_IMAGES_CACHE_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeColorImagesMap(parsed?.[key]);
  } catch {
    return undefined;
  }
}

function writeCachedColorImages(
  url: string | undefined,
  colorImages: Record<string, string> | undefined
) {
  if (typeof window === 'undefined' || !url || !colorImages) return;
  const clean = sanitizeColorImagesMap(colorImages);
  const key = buildSizePriceCacheKey(url);
  if (!clean || !key) return;
  try {
    const raw = window.localStorage.getItem(COLOR_IMAGES_CACHE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Record<string, string>>) : {};
    const existing = sanitizeColorImagesMap(parsed?.[key]) || {};
    const merged = sanitizeColorImagesMap({ ...existing, ...clean }) || clean;
    const next: Record<string, Record<string, string>> = { ...parsed, [key]: merged };
    const keys = Object.keys(next);
    if (keys.length > 60) {
      for (const oldKey of keys.slice(0, keys.length - 60)) {
        delete next[oldKey];
      }
    }
    window.localStorage.setItem(COLOR_IMAGES_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

interface UnavailableVariantsEntry {
  sizes?: string[];
  colors?: string[];
}

function sanitizeUnavailableVariantsEntry(raw: unknown): UnavailableVariantsEntry | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as { sizes?: unknown; colors?: unknown };
  const sizes = Array.isArray(obj.sizes)
    ? obj.sizes.map((s) => String(s).trim().slice(0, 60)).filter(Boolean).slice(0, 24)
    : [];
  const colors = Array.isArray(obj.colors)
    ? obj.colors.map((c) => String(c).trim().slice(0, 60)).filter(Boolean).slice(0, 24)
    : [];
  if (sizes.length === 0 && colors.length === 0) return undefined;
  return {
    ...(sizes.length > 0 ? { sizes } : {}),
    ...(colors.length > 0 ? { colors } : {}),
  };
}

function readCachedUnavailableVariants(url?: string): UnavailableVariantsEntry | undefined {
  if (typeof window === 'undefined' || !url) return undefined;
  const key = buildSizePriceCacheKey(url);
  if (!key) return undefined;
  try {
    const raw = window.localStorage.getItem(UNAVAILABLE_VARIANTS_CACHE_STORAGE_KEY);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return sanitizeUnavailableVariantsEntry(parsed?.[key]);
  } catch {
    return undefined;
  }
}

function writeCachedUnavailableVariants(
  url: string | undefined,
  entry: UnavailableVariantsEntry | undefined
) {
  if (typeof window === 'undefined' || !url) return;
  const key = buildSizePriceCacheKey(url);
  if (!key) return;
  try {
    const raw = window.localStorage.getItem(UNAVAILABLE_VARIANTS_CACHE_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, UnavailableVariantsEntry>) : {};
    const clean = sanitizeUnavailableVariantsEntry(entry);
    const next: Record<string, UnavailableVariantsEntry> = { ...parsed };
    if (!clean) {
      delete next[key];
    } else {
      next[key] = clean;
    }
    const keys = Object.keys(next);
    if (keys.length > 60) {
      for (const oldKey of keys.slice(0, keys.length - 60)) {
        delete next[oldKey];
      }
    }
    window.localStorage.setItem(UNAVAILABLE_VARIANTS_CACHE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

const SITE_REFRESH_DIFF_STORAGE_KEY = 'myhome_research_site_diff_v1';

function readSiteRefreshDiffMap(): Record<string, ResearchSiteRefreshDiff> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(SITE_REFRESH_DIFF_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ResearchSiteRefreshDiff>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSiteRefreshDiffMap(nextMap: Record<string, ResearchSiteRefreshDiff>) {
  if (typeof window === 'undefined') return;
  try {
    const keys = Object.keys(nextMap);
    const trimmed =
      keys.length > 60
        ? Object.fromEntries(
            Object.entries(nextMap)
              .sort(([, a], [, b]) => (b.refreshedAt || 0) - (a.refreshedAt || 0))
              .slice(0, 60)
          )
        : nextMap;
    if (Object.keys(trimmed).length === 0) {
      window.localStorage.removeItem(SITE_REFRESH_DIFF_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SITE_REFRESH_DIFF_STORAGE_KEY, JSON.stringify(trimmed));
    }
  } catch {
    // ignore storage quota errors
  }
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

function ColorFieldInput({
  value,
  onChange,
  onCommit,
  options,
  compact = false,
}: {
  value: string;
  onChange: (next: string) => void;
  onCommit?: (next: string, prev: string) => void;
  options?: string[];
  compact?: boolean;
}) {
  const focusValueRef = useRef(value);
  const pickerHex = resolveColorHex(value || '#94a3b8');
  const cleanOptions = Array.isArray(options)
    ? options.map((o) => o.trim()).filter(Boolean)
    : [];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <label
          title="Scegli un colore dalla tavolozza"
          className="relative inline-flex items-center justify-center w-11 h-11 sm:w-8 sm:h-8 rounded-xl sm:rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 hover:border-sky-500 dark:hover:border-sky-400 cursor-pointer shrink-0 overflow-hidden"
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
          placeholder="Es. Borgogna, Argento, Glacier, Nero..."
          className={`flex-1 min-w-0 min-h-[44px] sm:min-h-0 px-3 sm:px-2.5 text-base sm:text-xs ${
            compact ? 'py-2 sm:py-1.5 bg-white dark:bg-slate-950' : 'py-2.5 sm:py-2 bg-white dark:bg-slate-900'
          } border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Rimuovi colore"
            title="Rimuovi colore"
            className="w-11 h-11 sm:w-auto sm:h-auto inline-flex items-center justify-center sm:p-1.5 text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl sm:rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        )}
      </div>
      {cleanOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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
                title={opt}
                className={`min-h-[38px] sm:min-h-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-xs sm:text-[11px] rounded-lg sm:rounded-md border transition-colors ${
                  isSelected
                    ? 'bg-sky-50 border-sky-500 text-sky-900 dark:bg-sky-500/20 dark:border-sky-400 dark:text-slate-100 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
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

function SizeFieldInput({
  value,
  onChange,
  onCommit,
  options,
  compact = false,
}: {
  value: string;
  onChange: (next: string) => void;
  onCommit?: (next: string, prev: string) => void;
  options?: string[];
  compact?: boolean;
}) {
  const focusValueRef = useRef(value);
  const cleanOptions = Array.isArray(options)
    ? sortSizeOptions(options.map((o) => o.trim()).filter(Boolean))
    : [];

  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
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
          className={`flex-1 min-w-0 min-h-[44px] sm:min-h-0 px-3 sm:px-2.5 text-base sm:text-xs ${
            compact ? 'py-2 sm:py-1.5 bg-white dark:bg-slate-950' : 'py-2.5 sm:py-2 bg-white dark:bg-slate-900'
          } border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500`}
        />
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="Rimuovi taglia"
            title="Rimuovi taglia"
            className="w-11 h-11 sm:w-auto sm:h-auto inline-flex items-center justify-center sm:p-1.5 text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-200 rounded-xl sm:rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
          </button>
        )}
      </div>
      {cleanOptions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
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
                className={`min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-xs sm:text-[11px] font-mono rounded-lg sm:rounded-md border transition-colors ${
                  isSelected
                    ? 'bg-sky-50 border-sky-500 text-sky-800 dark:bg-sky-500/20 dark:border-sky-400 dark:text-sky-200 font-semibold'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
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

function canonicalUrlForCompare(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const asinMatch = parsed.pathname.match(/\/(?:dp|gp\/product|gp\/aw\/d)\/([A-Z0-9]{10})(?:[/?]|$)/i);
    if (host.includes('amazon.') && asinMatch?.[1]) {
      const th = parsed.searchParams.get('th') || '';
      const psc = parsed.searchParams.get('psc') || '';
      return `${host}/dp/${asinMatch[1].toUpperCase()}${th ? `?th=${th}` : ''}${psc ? `&psc=${psc}` : ''}`;
    }
    const kept = new URLSearchParams();
    for (const [k, v] of parsed.searchParams.entries()) {
      const kl = k.toLowerCase();
      if (
        kl.startsWith('utm_') ||
        kl.startsWith('pd_rd_') ||
        kl.startsWith('pf_rd_') ||
        [
          'ref',
          'ref_',
          'crid',
          'dib',
          'dib_tag',
          'qid',
          'sprefix',
          'sr',
          'keywords',
          'sbo',
          'content-id',
          'aref',
          '_encoding',
          'fbclid',
          'gclid',
        ].includes(kl)
      ) {
        continue;
      }
      kept.set(k, v);
    }
    kept.sort();
    const qs = kept.toString();
    const cleanPath = parsed.pathname.replace(/\/+$/, '') || '/';
    return `${host}${cleanPath}${qs ? `?${qs}` : ''}`.toLowerCase();
  } catch {
    return trimmed.toLowerCase().replace(/#.*$/, '').replace(/\/+$/, '');
  }
}

function normalizeStrArrForCompare(arr?: string[]): string {
  if (!Array.isArray(arr) || arr.length === 0) return '';
  return Array.from(
    new Set(arr.map((v) => String(v).trim()).filter(Boolean))
  )
    .slice(0, 24)
    .join('\u0001');
}

function normalizeColorImagesForCompare(map?: Record<string, string>): string {
  const clean = sanitizeColorImagesMap(map);
  if (!clean) return '';
  return JSON.stringify(
    Object.keys(clean)
      .sort()
      .map((k) => [k, clean[k]])
  );
}

function normalizeMoneyForCompare(val?: number): number | undefined {
  if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) return undefined;
  return Math.min(1000000, Math.round(val * 100) / 100);
}

function hasResearchPayloadChanges(
  existing: ProductResearchRecord,
  next: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>
): boolean {
  const normStatus = (s?: ProductResearchStatus) => s || 'da_valutare';
  const nextStatus = normStatus(next.status);
  const existingStatus = normStatus(existing.status);
  const existingPaid =
    existingStatus === 'acquistato' ? normalizeMoneyForCompare(existing.paidPriceEur) : undefined;
  const nextPaid =
    nextStatus === 'acquistato' ? normalizeMoneyForCompare(next.paidPriceEur) : undefined;

  return !(
    (normalizeUrlInput(existing.url) || existing.url.trim()) ===
      (normalizeUrlInput(next.url) || next.url.trim()) &&
    existing.title.trim().slice(0, 160) === next.title.trim().slice(0, 160) &&
    existing.store.trim().slice(0, 60) === next.store.trim().slice(0, 60) &&
    existing.category === next.category &&
    existingStatus === nextStatus &&
    (normalizeResearchRoom(existing.room) || '') === (normalizeResearchRoom(next.room) || '') &&
    normalizeMoneyForCompare(existing.priceEur) === normalizeMoneyForCompare(next.priceEur) &&
    existingPaid === nextPaid &&
    (existing.imageUrl || '').trim().slice(0, 1000) === (next.imageUrl || '').trim().slice(0, 1000) &&
    (existing.brand || '').trim().slice(0, 60) === (next.brand || '').trim().slice(0, 60) &&
    (existing.color || '').trim().slice(0, 60) === (next.color || '').trim().slice(0, 60) &&
    normalizeStrArrForCompare(existing.availableColors) ===
      normalizeStrArrForCompare(next.availableColors) &&
    normalizeColorImagesForCompare(existing.colorImages) ===
      normalizeColorImagesForCompare(next.colorImages) &&
    (existing.size || '').trim().slice(0, 60) === (next.size || '').trim().slice(0, 60) &&
    normalizeStrArrForCompare(existing.availableSizes) ===
      normalizeStrArrForCompare(next.availableSizes) &&
    (existing.model || '').trim().slice(0, 80) === (next.model || '').trim().slice(0, 80) &&
    (existing.specs || '').trim().slice(0, 2000) === (next.specs || '').trim().slice(0, 2000) &&
    (existing.notes || '').trim().slice(0, 400) === (next.notes || '').trim().slice(0, 400) &&
    areProductComponentsEqual(existing.components, next.components) &&
    sanitizeParentProductId(existing.parentProductId) ===
      sanitizeParentProductId(next.parentProductId) &&
    resolveEffectiveFamilyWarranty(existing) === resolveEffectiveFamilyWarranty(next)
  );
}

function inferCategoryFromText(text: string): ProductResearchCategory {
  const low = text.toLowerCase();
  if (/(pittura|tinteggiat|imbianc|imbianchino|antimuffa|carta\s*da\s*parati|\bparato\b|posa\s*in\s*opera|manodopera|ristruttur|murator|idraulic|elettricist|finitur|stucco|cartongesso|piastrell|parquet|resina|decoratore)/.test(low)) {
    return 'lavori_casa';
  }
  if (/(forno|frigo|frigorifero|lavatrice|asciugatrice|lavastoviglie|induzione|piano\s*cottura|microonde|aspirapolvere|dyson|cappa|electrolux|\baeg\b|whirlpool|miele|hotpoint|indesit|beko|smeg|candy|haier|\bpnc\b)/.test(low)) {
    return 'elettrodomestici';
  }
  if (/(tv|monitor|laptop|macbook|pc|ipad|tablet|iphone|custodia|magsafe|cuffie|router|ssd|tastiera|mouse)/.test(low)) {
    return 'elettronica';
  }
  if (/(divano|tavolo|sedia|armadio|lampada|materasso|tappeto|arredo|arredamento|scrivania|scaffale|statuetta|busto|scultura|soprammobile|vaso|cornice|quadro|candela|cuscino|plaid|tenda|poltrona|pouf|libreria|comodino|cemento|ceramica|maisonsdumonde|zarahome|westwing|kavehome|sklum|nardioutdoor)/.test(low)) {
    return 'casa_arredo';
  }
  if (/(trapano|avvitatore|makita|utensil|scala|giardino|vernice|silicone|idropulitrice)/.test(low)) {
    return 'fai_da_te';
  }
  if (/(auto|gomme|pneumatici|panda|fiat|tergicristall|portabici)/.test(low)) {
    return 'auto';
  }
  if (/(scarpe|giacca|maglia|pantaloni|zaino|felpa)/.test(low)) {
    return 'abbigliamento';
  }
  return 'altro';
}

function clientFallbackInspectUrl(validUrl: string): {
  url: string;
  title: string;
  store: string;
  category: ProductResearchCategory;
  room?: ResearchRoomId;
  brand?: string;
  color?: string;
  availableColors?: string[];
  size?: string;
  availableSizes?: string[];
  model?: string;
  specs?: string;
  blockedBySite?: boolean;
  fallbackReason?: 'static_hosting' | 'backend_unreachable' | 'backend_timeout';
} {
  const parsed = new URL(validUrl);
  const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
  let store = host;
  if (host.includes('amazon.')) store = 'Amazon';
  else if (host.includes('maisonsdumonde.')) store = 'Maisons du Monde';
  else if (host.includes('zarahome.')) store = 'Zara Home';
  else if (host.includes('westwing.')) store = 'Westwing';
  else if (host.includes('kavehome.')) store = 'Kave Home';
  else if (host.includes('sklum.')) store = 'Sklum';
  else if (host.includes('mondoconv')) store = 'Mondo Convenienza';
  else if (host.includes('laredoute.')) store = 'La Redoute';
  else if (host.includes('conforama.')) store = 'Conforama';
  else if (host.includes('casashops.')) store = 'CASA';
  else if (host.includes('jysk.')) store = 'JYSK';
  else if (host.includes('electrolux.')) store = 'Electrolux';
  else if (host.includes('aeg.')) store = 'AEG';
  else if (host.includes('dyson.')) store = 'Dyson';
  else if (host.includes('mediaworld.')) store = 'MediaWorld';
  else if (host.includes('unieuro.')) store = 'Unieuro';
  else if (host.includes('ikea.')) store = 'IKEA';
  else if (host.includes('leroymerlin.')) store = 'Leroy Merlin';
  else if (host.includes('euronics.')) store = 'Euronics';
  else if (host.includes('decathlon.')) store = 'Decathlon';
  else if (host.includes('apple.')) store = 'Apple';
  else if (host.includes('samsung.')) store = 'Samsung';
  else if (host.includes('philips.')) store = 'Philips';
  else if (host.includes('ebay.')) store = 'eBay';

  let brand: string | undefined;

  const asinMatch = parsed.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?]|$)/i);
  const getQueryParamCI = (names: string[]): string | undefined => {
    for (const [k, v] of parsed.searchParams.entries()) {
      if (names.includes(k.toLowerCase())) {
        const clean = v.trim();
        if (clean) return clean.slice(0, 60);
      }
    }
    return undefined;
  };
  const queryPnc = getQueryParamCI(['pnc', 'productnumber', 'product_number', 'productcode', 'product_code']);
  const queryModel = getQueryParamCI(['model', 'modello', 'sku', 'mpn', 'prodid', 'productid', 'product_id', 'code', 'codice', 'artnr', 'partnumber', 'part_number']);
  const queryMachineNo = getQueryParamCI(['machineno', 'machine_no', 'serial', 'serialno', 'sn', 'matricola']);
  const queryElc = getQueryParamCI(['elc']);
  let model = asinMatch?.[1]?.toUpperCase() || queryPnc?.toUpperCase() || queryModel?.toUpperCase();

  const segments = parsed.pathname
    .split('/')
    .map((s) => {
      try {
        return decodeURIComponent(s).trim();
      } catch {
        return s.trim();
      }
    })
    .filter(
      (s) =>
        s.length >= 3 &&
        !/^(dp|gp|product|products|p|it|it-it|fr|en|de|es|shop|catalog|prodotto|prodotti|item|support|supporto|assistenza|go|redirect|manuals|manual|manuali|qr|search|find|ricerca|lookup|view|detail|details)$/i.test(
          s
        ) &&
        !/^b0[a-z0-9]{8}$/i.test(s) &&
        !/^[0-9]+$/.test(s)
    );
  const rawSlug = segments.sort((a, b) => b.length - a.length)[0] || '';
  let slug = rawSlug.replace(/\.(html?|php|aspx?)$/i, '').trim();
  const skuMatch = slug.match(/^(.+?)[-_](?:id[-_]?|p[-_]?)?(s?\d{5,10})$/i);
  if (skuMatch && skuMatch[1].length >= 4) {
    slug = skuMatch[1];
    if (!model) model = skuMatch[2].toUpperCase();
  }

  const rawTokens = slug
    .replace(/[-_+]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  const lowercaseWords = new Set([
    'in', 'di', 'a', 'da', 'con', 'per', 'su', 'tra', 'fra', 'e', 'ed', 'o',
    'del', 'della', 'dei', 'degli', 'delle', 'al', 'alla', 'nel', 'nella',
    'sul', 'sulla', 'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'una', 'uno',
  ]);
  const unitWords = new Set(['cm', 'mm', 'm', 'kg', 'gr', 'g', 'ml', 'l', 'lt', 'w', 'kw', 'v']);
  const dimAbbrev: Record<string, string> = {
    alt: 'Alt.',
    larg: 'Larg.',
    prof: 'Prof.',
    diam: 'Diam.',
    lungh: 'Lungh.',
  };

  const formatted = rawTokens.map((tok, idx) => {
    const low = tok.toLowerCase();
    if (unitWords.has(low)) return low;
    if (dimAbbrev[low] && idx + 1 < rawTokens.length && /^\d/.test(rawTokens[idx + 1])) {
      return dimAbbrev[low];
    }
    if (idx > 0 && lowercaseWords.has(low)) return low;
    return tok.charAt(0).toUpperCase() + tok.slice(1);
  });

  const fallbackTitle = queryPnc
    ? `Prodotto ${store} PNC ${queryPnc.toUpperCase()}`
    : model && !asinMatch
      ? `Prodotto ${store} ${model}`
      : `Prodotto ${store}`;
  const title = (formatted.join(' ') || fallbackTitle).slice(0, 160);

  const slugLower = slug.toLowerCase();
  const specsLines: string[] = [];
  if (queryPnc) specsLines.push(`Codice PNC: ${queryPnc.toUpperCase()}`);
  else if (model && !asinMatch) specsLines.push(`Codice articolo: ${model}`);
  if (queryMachineNo) specsLines.push(`Matricola / Machine No.: ${queryMachineNo}`);
  if (queryElc) specsLines.push(`ELC: ${queryElc.toUpperCase()}`);
  const matM = slugLower.match(
    /\bin-(cemento|legno-massello|legno|metallo|ceramica|porcellana|vetro|ottone|marmo|ferro|acciaio|lino|velluto|cotone|resina|terracotta|rattan|bambu|bambù)\b/
  );
  if (matM?.[1]) {
    const m = matM[1].replace(/-/g, ' ');
    specsLines.push(`Materiale: ${m.charAt(0).toUpperCase() + m.slice(1)}`);
  }
  const hM = slugLower.match(/(?:^|-)alt-(\d+(?:[.,]\d+)?)-(cm|mm|m)\b/);
  if (hM) specsLines.push(`Altezza: ${hM[1]} ${hM[2]}`);

  const category = inferCategoryFromText(`${title} ${brand || ''} ${validUrl}`);

  const specs = specsLines.length > 0 ? specsLines.join('\n') : undefined;
  brand = inferProductBrand({ title, url: validUrl, store, specs });
  const room = inferResearchRoom({ title, url: validUrl, specs, category });

  return {
    url: validUrl,
    title,
    store: store.slice(0, 60),
    category,
    room,
    brand,
    model,
    specs,
  };
}

function buildResearchSharePayload(item: ProductResearchRecord): ShareableItemPayload {
  const statusLabel = getStatusMeta(item.status).label;
  const roomLabel = getResearchRoomLabel(item.room);
  const resolvedBrand = inferProductBrand(item);
  const priceText = typeof item.priceEur === 'number' ? formatEuroIt(item.priceEur) : 'Non indicato';
  const paidText =
    item.status === 'acquistato' && typeof item.paidPriceEur === 'number'
      ? formatEuroIt(item.paidPriceEur)
      : '';
  const lines = [
    item.title,
    resolvedBrand ? `Marca: ${resolvedBrand}` : '',
    `Negozio: ${item.store}`,
    `Prezzo: ${priceText}`,
    paidText ? `Prezzo pagato: ${paidText}` : '',
    item.room ? `Stanza: ${roomLabel}` : '',
    item.color ? `Colore: ${item.color}` : '',
    item.size ? `Taglia / Capacità: ${item.size}` : '',
    item.model ? `Modello / Codice: ${item.model}` : '',
    `Categoria: ${getCategoryLabel(item.category)} · Stato: ${statusLabel}`,
    `Link: ${item.url}`,
    item.specs ? `Dettagli:\n${item.specs}` : '',
    item.notes ? `Note: ${item.notes}` : '',
  ].filter(Boolean);

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeHtml = `<!DOCTYPE html><html lang="it"><head><meta charset="utf-8"/><title>${esc(item.title)}</title></head><body style="font-family:sans-serif;padding:24px;background:#0f172a;color:#f1f5f9"><h1>${esc(item.title)}</h1><p>${resolvedBrand ? `<strong>Marca:</strong> ${esc(resolvedBrand)} · ` : ''}<strong>Negozio:</strong> ${esc(item.store)}</p><p><strong>Prezzo:</strong> ${priceText}${paidText ? ` · <strong>Pagato:</strong> ${paidText}` : ''}</p>${item.room ? `<p><strong>Stanza:</strong> ${esc(roomLabel)}</p>` : ''}${item.color ? `<p><strong>Colore:</strong> ${esc(item.color)}</p>` : ''}${item.size ? `<p><strong>Taglia / Capacità:</strong> ${esc(item.size)}</p>` : ''}${item.model ? `<p><strong>Modello / Codice:</strong> ${esc(item.model)}</p>` : ''}<p><strong>Stato:</strong> ${esc(statusLabel)}</p><p><a href="${item.url}" style="color:#38bdf8">${esc(item.url)}</a></p>${item.specs ? `<h3>Informazioni dal sito</h3><pre style="white-space:pre-wrap;font-family:sans-serif;background:#1e293b;padding:12px;border-radius:8px">${esc(item.specs)}</pre>` : ''}${item.notes ? `<p><strong>Note:</strong> ${esc(item.notes)}</p>` : ''}</body></html>`;

  return {
    title: item.title,
    subtitle: `${resolvedBrand ? `${resolvedBrand} · ` : ''}${item.store} · ${paidText || priceText} · ${statusLabel}`,
    cloudUrl: item.url,
    shareText: lines.join('\n'),
    fallbackFileName: `prodotto-${item.store.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.html`,
    htmlDocument: safeHtml,
  };
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

interface CollapsibleColorChipsProps {
  colors: string[];
  activeColor?: string;
  unavailableColors?: string[];
  addedColors?: string[];
  expanded: boolean;
  onToggleExpand: () => void;
  readOnly?: boolean;
  highlightActive?: boolean;
  onSelectColor: (color: string) => void;
}

function CollapsibleColorChips({
  colors,
  activeColor,
  unavailableColors,
  addedColors,
  expanded,
  onToggleExpand,
  readOnly = false,
  highlightActive = false,
  onSelectColor,
}: CollapsibleColorChipsProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  const [fitCount, setFitCount] = useState<number | null>(null);
  const [promotedColor, setPromotedColor] = useState<string | null>(null);

  const activeNorm = activeColor?.trim().toLowerCase() || '';

  useEffect(() => {
    if (expanded || !activeNorm) {
      setPromotedColor(null);
      return;
    }
    setPromotedColor((curr) =>
      curr && curr.trim().toLowerCase() === activeNorm ? curr : null
    );
  }, [expanded, activeNorm]);

  const orderedColors = useMemo(() => {
    if (!promotedColor || expanded) return colors;
    const promoNorm = promotedColor.trim().toLowerCase();
    const matched = colors.find((c) => c.trim().toLowerCase() === promoNorm);
    if (!matched) return colors;
    return [matched, ...colors.filter((c) => c !== matched)];
  }, [colors, promotedColor, expanded]);

  useLayoutEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const computeFit = () => {
      const measureEl = measureRef.current;
      if (!measureEl) return;
      const parentEl = wrapper.parentElement;
      const availableWidth =
        parentEl && parentEl.clientWidth > 0 ? parentEl.clientWidth : wrapper.clientWidth;
      if (availableWidth > 0) {
        measureEl.style.width = `${availableWidth}px`;
      }
      const chipEls = Array.from(measureEl.querySelectorAll<HTMLElement>('[data-color-chip]'));
      if (chipEls.length === 0) {
        setFitCount(colors.length);
        return;
      }
      const firstTop = chipEls[0].offsetTop;
      let count = 0;
      for (const el of chipEls) {
        if (el.offsetTop <= firstTop + 3) {
          count += 1;
        } else {
          break;
        }
      }
      const safeCount = Math.max(1, count);
      setFitCount(safeCount);

      if (!expanded && activeNorm && safeCount < orderedColors.length) {
        const activeIdx = orderedColors.findIndex(
          (c) => c.trim().toLowerCase() === activeNorm
        );
        if (activeIdx >= safeCount) {
          setPromotedColor(orderedColors[activeIdx]);
        }
      }
    };

    computeFit();

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(() => computeFit());
      ro.observe(wrapper.parentElement || wrapper);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', computeFit);
    return () => window.removeEventListener('resize', computeFit);
  }, [orderedColors, colors.length, expanded, activeNorm]);

  if (colors.length === 0) return null;

  const hasExtraColors = fitCount !== null && fitCount < orderedColors.length;
  const shownColors =
    expanded || fitCount === null ? orderedColors : orderedColors.slice(0, fitCount);

  return (
    <div ref={wrapperRef} className="relative space-y-1 shrink-0 max-w-full">
      {/* Hidden mirror row at parent available width to measure how many chips fit cleanly on 1 line */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="flex flex-wrap items-center gap-1 min-h-[24px] invisible absolute left-0 top-0 h-0 overflow-hidden pointer-events-none select-none"
      >
        <span className="text-[10px] uppercase tracking-wide text-slate-500 mr-0.5 leading-none">
          Colori:
        </span>
        {orderedColors.map((colOpt) => (
          <span
            key={colOpt}
            data-color-chip="1"
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] leading-4 font-semibold"
          >
            <ColorSwatchDot color={colOpt} size="sm" />
            <span>{colOpt}</span>
          </span>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-1 min-h-[24px]">
        <span
          className={`text-[10px] uppercase tracking-wide mr-0.5 leading-none ${
            highlightActive
              ? 'text-amber-700 dark:text-amber-300 font-semibold'
              : 'text-slate-500 dark:text-slate-500'
          }`}
        >
          Colori:
        </span>
        {shownColors.map((colOpt) => {
          const isActive = activeNorm === colOpt.trim().toLowerCase();
          const isMissingOnSite = Boolean(
            unavailableColors?.some(
              (u) => normalizeColorOptionKey(u) === normalizeColorOptionKey(colOpt)
            )
          );
          const isAddedOnSite = Boolean(
            addedColors?.some(
              (a) => normalizeColorOptionKey(a) === normalizeColorOptionKey(colOpt)
            )
          );
          const activeClasses = highlightActive
            ? 'bg-amber-50 border-amber-500 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400 dark:text-amber-100 font-semibold ring-1 ring-amber-400/60'
            : 'bg-sky-50 border-sky-500/80 text-sky-900 dark:bg-sky-500/15 dark:border-sky-400/70 dark:text-slate-100 font-semibold';
          const colorTitle = isMissingOnSite
            ? `Seleziona colore ${colOpt} (non più presente sul sito all'ultimo aggiornamento · opzione mantenuta)`
            : isAddedOnSite
              ? `Seleziona colore ${colOpt} (nuovo colore trovato sul sito)`
              : `Seleziona colore ${colOpt}`;
          return readOnly ? (
            <span
              key={colOpt}
              title={colorTitle}
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] leading-4 ${
                isMissingOnSite ? 'border-dashed ' : ''
              }${
                isActive
                  ? activeClasses
                  : isMissingOnSite
                    ? 'bg-slate-50/70 border-slate-300 text-slate-500 dark:bg-slate-950/40 dark:border-slate-700 dark:text-slate-400 opacity-85'
                    : isAddedOnSite
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-400/70 dark:text-emerald-200 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-950/70 dark:border-slate-800 dark:text-slate-400'
              }`}
            >
              <ColorSwatchDot color={colOpt} size="sm" />
              <span>{colOpt}</span>
              {isMissingOnSite && (
                <span className="text-[9px] font-medium opacity-75">(storico)</span>
              )}
              {isAddedOnSite && !isMissingOnSite && (
                <span className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                  +Nuovo
                </span>
              )}
            </span>
          ) : (
            <button
              key={colOpt}
              type="button"
              onClick={() => onSelectColor(colOpt)}
              title={colorTitle}
              className={`min-h-[34px] sm:min-h-0 inline-flex items-center gap-1.5 sm:gap-1 px-2.5 py-1 sm:px-2 sm:py-0.5 rounded-lg sm:rounded-md border text-xs sm:text-[11px] leading-4 transition-colors ${
                isMissingOnSite ? 'border-dashed ' : ''
              }${
                isActive
                  ? activeClasses
                  : isMissingOnSite
                    ? 'bg-slate-50/70 border-slate-300 text-slate-600 hover:border-slate-400 dark:bg-slate-950/40 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-500 opacity-85'
                    : isAddedOnSite
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:border-emerald-500 dark:bg-emerald-500/15 dark:border-emerald-400/70 dark:text-emerald-200 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 dark:bg-slate-950/70 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
              }`}
            >
              <ColorSwatchDot color={colOpt} size="sm" />
              <span>{colOpt}</span>
              {isMissingOnSite && (
                <span className="text-[9px] font-medium opacity-75">(storico)</span>
              )}
              {isAddedOnSite && !isMissingOnSite && (
                <span className="text-[9px] font-semibold text-emerald-700 dark:text-emerald-300">
                  +Nuovo
                </span>
              )}
            </button>
          );
        })}
      </div>

      {hasExtraColors && (
        <button
          type="button"
          onClick={onToggleExpand}
          className="min-h-[34px] sm:min-h-0 inline-flex items-center gap-1 px-2 py-1 sm:px-0 sm:py-0 rounded-lg sm:rounded-none bg-sky-50/70 sm:bg-transparent dark:bg-sky-500/10 sm:dark:bg-transparent text-xs sm:text-[11px] text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 font-medium"
        >
          {expanded ? (
            <>
              <ChevronUp className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              Mostra meno
            </>
          ) : (
            <>
              <ChevronDown className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
              Vedi tutti i colori ({colors.length})
            </>
          )}
        </button>
      )}
    </div>
  );
}

export function ResearchesView({
  researches,
  researchDocuments,
  readOnly = false,
  onSignIn,
  linkedFurnitureByResearchId = {},
  onOpenFurnitureOnMap,
  focusResearchRequest = null,
  onConsumeFocusResearch,
  onAddResearch,
  onUpdateResearch,
  onDeleteResearch,
  onUploadResearchDocument,
  onAddResearchDocumentLink,
  onUpdateResearchDocumentType,
  onUpdateResearchDocument,
  onRenameResearchDocument,
  onDeleteResearchDocument,
}: ResearchesViewProps) {
  const [trimPdfModalDoc, setTrimPdfModalDoc] = useState<{
    target: PdfItalianTrimTarget;
    docItem: HomeDocumentRecord;
  } | null>(null);

  const researchPdfCandidates = useMemo<MultilingualPdfCandidate[]>(
    () =>
      researchDocuments.map((docItem) => {
        const isImg = Boolean(docItem.fileMime?.startsWith('image/'));
        const isLinkOnlyDoc = !docItem.fileSize && Boolean(docItem.cloudUrl);
        const isPdf =
          !isImg &&
          (docItem.fileMime === 'application/pdf' ||
            /\.pdf(?:[?#]|$)/i.test(`${docItem.fileName || ''} ${docItem.cloudUrl || ''}`));
        return {
          id: docItem.id,
          fileKey: docItem.attachmentKey,
          fileName: docItem.fileName,
          fileSize: docItem.fileSize,
          notes: docItem.notes,
          isPdf,
          isEncrypted: Boolean(docItem.encrypted),
          isLinkOnly: isLinkOnlyDoc,
        };
      }),
    [researchDocuments]
  );

  const multilingualPdfMap = useMultilingualPdfMap(researchPdfCandidates, {
    allowRemoteFetch: true,
  });
  const [linkInput, setLinkInput] = useState('');
  const [inspecting, setInspecting] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [linkNotice, setLinkNotice] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingDraftItems, setPendingDraftItems] = useState<ProductResearchRecord[]>([]);
  const [pendingDraftFoundDocs, setPendingDraftFoundDocs] = useState<
    Record<string, InspectedDocumentLink[]>
  >({});
  const [optionalOlderDocsById, setOptionalOlderDocsById] = useState<
    Record<string, OptionalResearchDocEntry[]>
  >({});
  const [attachingOptionalDocUrl, setAttachingOptionalDocUrl] = useState<string | null>(null);
  const [retryingDocId, setRetryingDocId] = useState<string | null>(null);
  const knownOlderDocUrlsRef = useRef<Set<string>>(new Set());
  const pendingOptionalAttachedRef = useRef<
    Map<string, Map<string, { entry: OptionalResearchDocEntry; seenInDocs: boolean }>>
  >(new Map());

  function trackQueuedCloudDoc(
    researchId: string,
    entry: OptionalResearchDocEntry
  ) {
    const normUrl = (entry.url || '').split('#')[0].toLowerCase();
    if (!researchId || !normUrl) return;
    let resMap = pendingOptionalAttachedRef.current.get(researchId);
    if (!resMap) {
      resMap = new Map();
      pendingOptionalAttachedRef.current.set(researchId, resMap);
    }
    resMap.set(normUrl, {
      entry: { ...entry, excluded: true },
      seenInDocs: false,
    });
  }

  function clearOptionalOlderDocsForIds(...ids: Array<string | void>) {
    const cleanIds = ids.filter((id): id is string => typeof id === 'string' && id.length > 0);
    if (cleanIds.length === 0) return;
    cleanIds.forEach((id) => {
      pendingOptionalAttachedRef.current.delete(id);
    });
    setOptionalOlderDocsById((prev) => {
      let changed = false;
      const next = { ...prev };
      for (const id of cleanIds) {
        if (id in next) {
          delete next[id];
          changed = true;
        }
      }
      return changed ? next : prev;
    });
  }

  const allResearches = useMemo(
    () => [...pendingDraftItems, ...researches],
    [pendingDraftItems, researches]
  );

  // Optional draft preview state (if user clicks "Anteprima / Modifica")
  const [draftOpen, setDraftOpen] = useState(false);
  const [draftUrl, setDraftUrl] = useState('');
  const [draftTitle, setDraftTitle] = useState('');
  const [draftStore, setDraftStore] = useState('');
  const [draftBrand, setDraftBrand] = useState('');
  const [draftColor, setDraftColor] = useState('');
  const [draftAvailableColors, setDraftAvailableColors] = useState<string[]>([]);
  const [draftColorImages, setDraftColorImages] = useState<Record<string, string> | undefined>(
    undefined
  );
  const [draftSize, setDraftSize] = useState('');
  const [draftAvailableSizes, setDraftAvailableSizes] = useState<string[]>([]);
  const [draftSizePrices, setDraftSizePrices] = useState<Record<string, number> | undefined>(
    undefined
  );
  const [draftModel, setDraftModel] = useState('');
  const [draftCategory, setDraftCategory] = useState<ProductResearchCategory>('altro');
  const [draftStatus, setDraftStatus] = useState<ProductResearchStatus>('da_valutare');
  const [draftRoom, setDraftRoom] = useState<string>('');
  const [draftPrice, setDraftPrice] = useState('');
  const [draftPaidPrice, setDraftPaidPrice] = useState('');
  const [draftImageUrl, setDraftImageUrl] = useState('');
  const [draftTechSpecs, setDraftTechSpecs] = useState('');
  const [draftInfoText, setDraftInfoText] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [draftFamilyWarranty, setDraftFamilyWarranty] = useState(false);
  const [draftAttachments, setDraftAttachments] = useState<QueuedDraftAttachment[]>([]);
  const [draftFoundDocuments, setDraftFoundDocuments] = useState<InspectedDocumentLink[]>([]);
  const [draftAttachmentType, setDraftAttachmentType] =
    useState<ArticleAttachmentType>('scontrino_fattura');

  // Filters, sorting & layout mode (grid vs list)
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProductResearchStatus>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProductResearchCategory>('all');
  const [onlyExtraFamily, setOnlyExtraFamily] = useState(false);
  const [selectedRooms, setSelectedRooms] = useState<Array<'none' | ResearchRoomId>>([]);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const roomMenuRef = useRef<HTMLDivElement | null>(null);
  const [brandFilter, setBrandFilter] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<string>('all');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [sortField, setSortField] = useState<ResearchSortField>(
    () => getAppSettings().researchesSortField
  );
  const [sortDirection, setSortDirection] = useState<SortDirection>(
    () => getAppSettings().researchesSortDir
  );
  const [viewMode, setViewMode] = useState<ResearchViewMode>(
    () => getAppSettings().researchesViewMode
  );
  const [groupByRoom, setGroupByRoom] = useState<boolean>(
    () => getAppSettings().researchesGroupByRoom
  );
  const sortFieldRef = useRef(sortField);
  sortFieldRef.current = sortField;
  const sortDirectionRef = useRef(sortDirection);
  sortDirectionRef.current = sortDirection;
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const groupByRoomRef = useRef(groupByRoom);
  groupByRoomRef.current = groupByRoom;

  // Card editing / refresh / attachments / delete / share / copy / move feedback
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editUrl, setEditUrl] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editStore, setEditStore] = useState('');
  const [editBrand, setEditBrand] = useState('');
  const [editColor, setEditColor] = useState('');
  const [editAvailableColors, setEditAvailableColors] = useState<string[]>([]);
  const [editColorImages, setEditColorImages] = useState<Record<string, string> | undefined>(
    undefined
  );
  const [editSize, setEditSize] = useState('');
  const [editAvailableSizes, setEditAvailableSizes] = useState<string[]>([]);
  const [editModel, setEditModel] = useState('');
  const [editCategory, setEditCategory] = useState<ProductResearchCategory>('altro');
  const [editStatus, setEditStatus] = useState<ProductResearchStatus>('da_valutare');
  const [editRoom, setEditRoom] = useState<string>('');
  const [editPrice, setEditPrice] = useState('');
  const [editPaidPrice, setEditPaidPrice] = useState('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editTechSpecs, setEditTechSpecs] = useState('');
  const [editInfoText, setEditInfoText] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editComponents, setEditComponents] = useState<ProductResearchComponent[]>([]);
  const [editParentProductId, setEditParentProductId] = useState('');
  const [editFamilyWarranty, setEditFamilyWarranty] = useState(false);
  const [editSizePrices, setEditSizePrices] = useState<Record<string, number> | undefined>(
    undefined
  );
  const [savingEdit, setSavingEdit] = useState(false);
  const [inlinePaidEditId, setInlinePaidEditId] = useState<string | null>(null);
  const [inlinePaidValue, setInlinePaidValue] = useState('');
  const [pendingCardEdits, setPendingCardEdits] = useState<
    Record<
      string,
      {
        title?: string;
        color?: string;
        imageUrl?: string;
        colorImages?: Record<string, string>;
        size?: string;
        priceEur?: number | null;
        sizePrices?: Record<string, number>;
        room?: string | null;
        status?: ProductResearchStatus;
        paidPriceEur?: number | null;
        familyWarranty?: boolean;
        docTypes?: Record<string, ArticleAttachmentType>;
      }
    >
  >({});
  const [savingPendingId, setSavingPendingId] = useState<string | null>(null);
  const [lazyColorImages, setLazyColorImages] = useState<
    Record<string, Record<string, string>>
  >({});
  const [lazySizePrices, setLazySizePrices] = useState<
    Record<string, Record<string, number>>
  >({});
  const [unavailableVariantsById, setUnavailableVariantsById] = useState<
    Record<string, UnavailableVariantsEntry>
  >({});
  const [siteRefreshDiffById, setSiteRefreshDiffById] = useState<
    Record<string, ResearchSiteRefreshDiff>
  >(() => readSiteRefreshDiffMap());
  const dismissSiteRefreshDiff = (id: string) => {
    setSiteRefreshDiffById((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      writeSiteRefreshDiffMap(next);
      return next;
    });
  };
  const [lazySizePriceLoadingIds, setLazySizePriceLoadingIds] = useState<
    Record<string, boolean>
  >({});
  const lazyInspectingIdsRef = useRef<Set<string>>(new Set());
  const latestQuickColorRef = useRef<Record<string, string>>({});
  const latestQuickSizeRef = useRef<Record<string, string>>({});

  const [refreshingId, setRefreshingId] = useState<string | null>(null);
  const [expandedSpecsIds, setExpandedSpecsIds] = useState<Record<string, boolean>>({});
  const [expandedColorsIds, setExpandedColorsIds] = useState<Record<string, boolean>>({});
  const [openAttachmentsIds, setOpenAttachmentsIds] = useState<Record<string, boolean>>({});
  const [collapsedRooms, setCollapsedRooms] = useState<Record<string, boolean>>(
    () => getAppSettings().researchesCollapsedRooms
  );
  const collapsedRoomsRef = useRef(collapsedRooms);
  collapsedRoomsRef.current = collapsedRooms;
  const [highlightedResearchId, setHighlightedResearchId] = useState<string | null>(null);
  const focusScrollTimerRef = useRef<number | null>(null);
  const focusClearTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (focusScrollTimerRef.current !== null) {
        window.clearTimeout(focusScrollTimerRef.current);
        focusScrollTimerRef.current = null;
      }
      if (focusClearTimerRef.current !== null) {
        window.clearTimeout(focusClearTimerRef.current);
        focusClearTimerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!focusResearchRequest?.researchId) return;
    const targetId = focusResearchRequest.researchId;
    const target = allResearches.find((r) => r.id === targetId);
    if (target) {
      setSearchText('');
      setStatusFilter('all');
      setCategoryFilter('all');
      setOnlyExtraFamily(false);
      setSelectedRooms([]);
      setBrandFilter('all');
      setStoreFilter('all');
      const roomKey = normalizeResearchRoom(getEffectiveItem(target).room) || 'none';
      setCollapsedRooms((prev) => (prev[roomKey] ? { ...prev, [roomKey]: false } : prev));
      setHighlightedResearchId(target.id);
    }
    onConsumeFocusResearch?.();
    if (!target || typeof window === 'undefined') return;
    if (focusScrollTimerRef.current !== null) {
      window.clearTimeout(focusScrollTimerRef.current);
      focusScrollTimerRef.current = null;
    }
    if (focusClearTimerRef.current !== null) {
      window.clearTimeout(focusClearTimerRef.current);
      focusClearTimerRef.current = null;
    }
    let attempts = 0;
    const maxAttempts = 12;
    const tryScroll = () => {
      const mobileViewport = window.matchMedia('(max-width: 767px)').matches;
      const el = document.getElementById(
        mobileViewport ? `research-mobile-card-${target.id}` : `research-card-${target.id}`
      );
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'center' });
        focusScrollTimerRef.current = null;
        return;
      }
      attempts += 1;
      if (attempts < maxAttempts) {
        focusScrollTimerRef.current = window.setTimeout(tryScroll, 40);
      } else {
        focusScrollTimerRef.current = null;
      }
    };
    focusScrollTimerRef.current = window.setTimeout(tryScroll, 0);
    focusClearTimerRef.current = window.setTimeout(() => {
      setHighlightedResearchId((curr) => (curr === target.id ? null : curr));
      focusClearTimerRef.current = null;
    }, 3200);
  }, [focusResearchRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  const jumpToResearchCard = (targetId: string) => {
    if (!targetId || typeof window === 'undefined') return;
    setHighlightedResearchId(targetId);
    if (focusScrollTimerRef.current !== null) {
      window.clearTimeout(focusScrollTimerRef.current);
      focusScrollTimerRef.current = null;
    }
    if (focusClearTimerRef.current !== null) {
      window.clearTimeout(focusClearTimerRef.current);
      focusClearTimerRef.current = null;
    }
    let attempts = 0;
    const tryScroll = () => {
      const mobileViewport = window.matchMedia('(max-width: 767px)').matches;
      const el = document.getElementById(
        mobileViewport ? `research-mobile-card-${targetId}` : `research-card-${targetId}`
      );
      if (el) {
        el.scrollIntoView({ behavior: 'auto', block: 'center' });
        focusScrollTimerRef.current = null;
        return;
      }
      attempts += 1;
      if (attempts < 12) {
        focusScrollTimerRef.current = window.setTimeout(tryScroll, 40);
      } else {
        focusScrollTimerRef.current = null;
      }
    };
    focusScrollTimerRef.current = window.setTimeout(tryScroll, 0);
    focusClearTimerRef.current = window.setTimeout(() => {
      setHighlightedResearchId((curr) => (curr === targetId ? null : curr));
      focusClearTimerRef.current = null;
    }, 3200);
  };

  useEffect(() => {
    return subscribeAppSettings((next) => {
      if (next.researchesViewMode !== viewModeRef.current) {
        setViewMode(next.researchesViewMode);
      }
      if (next.researchesGroupByRoom !== groupByRoomRef.current) {
        setGroupByRoom(next.researchesGroupByRoom);
      }
      if (next.researchesSortField !== sortFieldRef.current) {
        setSortField(next.researchesSortField);
      }
      if (next.researchesSortDir !== sortDirectionRef.current) {
        setSortDirection(next.researchesSortDir);
      }
      const prevCollapsed = collapsedRoomsRef.current;
      const nextCollapsed = next.researchesCollapsedRooms;
      const prevKeys = Object.keys(prevCollapsed).filter((k) => prevCollapsed[k]);
      const nextKeys = Object.keys(nextCollapsed).filter((k) => nextCollapsed[k]);
      if (
        prevKeys.length !== nextKeys.length ||
        nextKeys.some((k) => !prevCollapsed[k])
      ) {
        setCollapsedRooms(nextCollapsed);
      }
    });
  }, []);

  const toggleRoomCollapsed = (roomKey: ResearchRoomOrderKey) => {
    setCollapsedRooms((prev) => {
      const next = { ...prev, [roomKey]: !prev[roomKey] };
      if (!next[roomKey]) {
        delete next[roomKey];
      }
      try {
        window.localStorage.setItem('myhome_researches_collapsed_rooms_v1', JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      updateAppSettings({ researchesCollapsedRooms: next });
      return next;
    });
  };
  const [cardAttachType, setCardAttachType] = useState<Record<string, ArticleAttachmentType>>({});
  const [cardLinkDrawerOpen, setCardLinkDrawerOpen] = useState<Record<string, boolean>>({});
  const [cardAttachLinkUrl, setCardAttachLinkUrl] = useState<Record<string, string>>({});
  const [uploadingResearchId, setUploadingResearchId] = useState<string | null>(null);
  const [downloadingDocId, setDownloadingDocId] = useState<string | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [togglingPinDocId, setTogglingPinDocId] = useState<string | null>(null);
  const cardFileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadTargetItemRef = useRef<ProductResearchRecord | null>(null);
  const uploadTargetDocTypeRef = useRef<ArticleAttachmentType | null>(null);
  const replaceLinkDocTargetRef = useRef<HomeDocumentRecord | null>(null);

  const [pendingDelete, setPendingDelete] = useState<ProductResearchRecord | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingDeleteDoc, setPendingDeleteDoc] = useState<{
    doc: HomeDocumentRecord;
    productTitle: string;
  } | null>(null);
  const [pendingEditDoc, setPendingEditDoc] = useState<{
    doc: HomeDocumentRecord;
    researchItem: ProductResearchRecord;
    titleInput: string;
    docType: ArticleAttachmentType;
    providerInput: string;
    issueDateInput: string;
    expiryDateInput: string;
    cloudUrlInput: string;
    notesInput: string;
    pinned: boolean;
  } | null>(null);
  const [savingEditDoc, setSavingEditDoc] = useState(false);
  const [openingDocId, setOpeningDocId] = useState<string | null>(null);
  const [vaultDocUrls, setVaultDocUrls] = useState<Record<string, string>>({});
  const [vaultDocFormatById, setVaultDocFormatById] = useState<
    Record<string, 'image' | 'pdf' | 'file'>
  >({});
  const [pendingRefresh, setPendingRefresh] = useState<ProductResearchRecord | null>(null);
  const [pendingEditSave, setPendingEditSave] = useState<{
    item: ProductResearchRecord;
    payload: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>;
    isNewDraft?: boolean;
    skipProductUpdate?: boolean;
    docTypeChanges?: Array<{
      docId: string;
      researchId: string;
      nextType: ArticleAttachmentType;
    }>;
  } | null>(null);
  const [shareItem, setShareItem] = useState<ShareableItemPayload | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [listCopied, setListCopied] = useState(false);
  const { settings: appSettings } = useAppSettings();
  const writesDisabled = appSettings.firestoreWritesDisabled;
  const [quotaExceeded, setQuotaExceeded] = useState(() => isFirestoreQuotaExceededActive());
  const localSaveActive = writesDisabled || quotaExceeded;
  const [simulatedOps, setSimulatedOps] = useState<SimulatedFirestoreOp[]>([]);
  const prevSimulatedOpsCountRef = useRef(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, string>>({});
  const [attachedThumbnails, setAttachedThumbnails] = useState<Record<string, string>>({});

  useEffect(() => {
    return subscribeSimulatedFirestoreOps(setSimulatedOps);
  }, []);

  useEffect(() => {
    if (prevSimulatedOpsCountRef.current > 0 && simulatedOps.length === 0) {
      pendingOptionalAttachedRef.current.clear();
      setOptionalOlderDocsById({});
    }
    prevSimulatedOpsCountRef.current = simulatedOps.length;
  }, [simulatedOps.length]);

  const [pinnedToastTexts, setPinnedToastTexts] = useState<{
    feedback: string | null;
    linkNotice: string | null;
    linkError: string | null;
  }>({
    feedback: null,
    linkNotice: null,
    linkError: null,
  });

  const isFeedbackPinned = Boolean(feedback && pinnedToastTexts.feedback === feedback);
  const isLinkNoticePinned = Boolean(linkNotice && pinnedToastTexts.linkNotice === linkNotice);
  const isLinkErrorPinned = Boolean(linkError && pinnedToastTexts.linkError === linkError);

  useEffect(() => {
    if (!feedback) {
      setPinnedToastTexts((prev) => (prev.feedback ? { ...prev, feedback: null } : prev));
      return;
    }
    if (isFeedbackPinned) return;
    const timer = window.setTimeout(() => {
      setFeedback(null);
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [feedback, isFeedbackPinned]);

  useEffect(() => {
    if (!linkNotice) {
      setPinnedToastTexts((prev) => (prev.linkNotice ? { ...prev, linkNotice: null } : prev));
      return;
    }
    if (isLinkNoticePinned) return;
    const timer = window.setTimeout(() => {
      setLinkNotice(null);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [linkNotice, isLinkNoticePinned]);

  useEffect(() => {
    if (!linkError) {
      setPinnedToastTexts((prev) => (prev.linkError ? { ...prev, linkError: null } : prev));
      return;
    }
    if (isLinkErrorPinned) return;
    const timer = window.setTimeout(() => {
      setLinkError(null);
    }, 9500);
    return () => window.clearTimeout(timer);
  }, [linkError, isLinkErrorPinned]);

  const localQueueChangesById = useMemo(() => {
    const map: Record<
      string,
      { isNew: boolean; changedFields: Set<string>; details: string[]; opIds: string[] }
    > = {};
    const ensureEntry = (id: string) => {
      if (!map[id]) {
        map[id] = { isNew: false, changedFields: new Set<string>(), details: [], opIds: [] };
      }
      return map[id];
    };
    const pushOpId = (entry: { opIds: string[] }, opId?: string) => {
      if (opId && !entry.opIds.includes(opId)) {
        entry.opIds.push(opId);
      }
    };
    const pushDetail = (entry: { details: string[] }, detail: string) => {
      const lower = detail.trim().toLowerCase();
      const isMultiItemDiff =
        lower.startsWith('specifica ') ||
        lower.startsWith('punto chiave ') ||
        lower.startsWith('colore aggiunt') ||
        lower.startsWith('colori aggiunt') ||
        lower.startsWith('colore rimoss') ||
        lower.startsWith('colori rimoss') ||
        lower.startsWith('taglia aggiunt') ||
        lower.startsWith('taglie aggiunt') ||
        lower.startsWith('taglia rimoss') ||
        lower.startsWith('taglie rimoss');
      const colonIdx = detail.indexOf(':');
      if (!isMultiItemDiff && colonIdx > 0) {
        const prefix = detail.slice(0, colonIdx + 1).toLowerCase();
        const existingIdx = entry.details.findIndex((d) =>
          d.toLowerCase().startsWith(prefix)
        );
        if (existingIdx >= 0) {
          entry.details[existingIdx] = detail;
          return;
        }
      }
      if (!entry.details.includes(detail)) {
        entry.details.push(detail);
      }
    };
    const handleTargetPath = (
      opId: string,
      path: string | undefined,
      opFields?: string[],
      opDetails?: string[],
      opKind?: string,
      opData?: Record<string, unknown>,
      opGroupKey?: string
    ) => {
      if (!path) {
        if (opGroupKey?.startsWith('research:')) {
          const resId = opGroupKey.slice(9);
          if (resId) {
            const entry = ensureEntry(resId);
            pushOpId(entry, opId);
          }
        }
        return;
      }
      const resMatch = path.match(/\/productResearches\/([^/]+)$/);
      if (resMatch?.[1]) {
        const resId = resMatch[1];
        const entry = ensureEntry(resId);
        pushOpId(entry, opId);
        if (opFields?.includes('__new__')) {
          entry.isNew = true;
        }
        (opFields || []).forEach((f) => {
          if (f !== '__new__' && f !== '__delete__') {
            entry.changedFields.add(f);
          }
        });
        (opDetails || []).forEach((d) => pushDetail(entry, d));
        return;
      }
      const artMatch = path.match(/\/homeArticles\/([^/]+)$/);
      if (artMatch?.[1]) {
        const docId = artMatch[1];
        const serial = typeof opData?.serialNumber === 'string' ? opData.serialNumber : '';
        const parsedRef = parseResearchDocumentRef(serial);
        let targetResId = parsedRef?.researchId;
        if (!targetResId) {
          const matchedDoc = researchDocuments.find((d) => d.id === docId);
          targetResId = parseResearchDocumentRef(matchedDoc?.referenceCode)?.researchId;
        }
        if (!targetResId && opGroupKey?.startsWith('research:')) {
          targetResId = opGroupKey.slice(9);
        }
        if (targetResId) {
          const entry = ensureEntry(targetResId);
          pushOpId(entry, opId);
          entry.changedFields.add('attachments');
          pushDetail(
            entry,
            opKind === 'delete' ? 'Allegato rimosso' : 'Allegati aggiornati'
          );
        }
      }
    };

    for (const op of simulatedOps) {
      if (op.kind === 'batch' && op.batchOps) {
        for (const sub of op.batchOps) {
          handleTargetPath(
            op.id,
            sub.path,
            op.changedFields,
            op.changedDetails,
            sub.op,
            sub.data,
            op.groupKey
          );
        }
      } else {
        handleTargetPath(
          op.id,
          op.path,
          op.changedFields,
          op.changedDetails,
          op.kind,
          op.data,
          op.groupKey
        );
      }
    }
    return map;
  }, [simulatedOps, researchDocuments]);

  useEffect(() => {
    const activeResearchIds = new Set(researches.map((r) => r.id));

    if (pendingOptionalAttachedRef.current.size > 0) {
      const toRestore: Array<{ resId: string; entry: OptionalResearchDocEntry }> = [];
      const removedParentIds: string[] = [];
      for (const [resId, urlMap] of pendingOptionalAttachedRef.current.entries()) {
        if (!activeResearchIds.has(resId)) {
          const anySeen = Array.from(urlMap.values()).some((t) => t.seenInDocs);
          if (anySeen) {
            pendingOptionalAttachedRef.current.delete(resId);
            removedParentIds.push(resId);
          }
          continue;
        }
        const currentDocs = getDocumentsForResearch(researchDocuments, resId);
        const currentUrls = new Set(
          currentDocs.map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase()).filter(Boolean)
        );
        for (const [normUrl, tracker] of urlMap.entries()) {
          if (currentUrls.has(normUrl)) {
            tracker.seenInDocs = true;
          } else if (tracker.seenInDocs) {
            urlMap.delete(normUrl);
            toRestore.push({ resId, entry: tracker.entry });
          }
        }
        if (urlMap.size === 0) {
          pendingOptionalAttachedRef.current.delete(resId);
        }
      }
      if (toRestore.length > 0 || removedParentIds.length > 0) {
        setOptionalOlderDocsById((prev) => {
          const next = { ...prev };
          for (const deadId of removedParentIds) {
            delete next[deadId];
          }
          for (const { resId, entry } of toRestore) {
            const normUrl = entry.url.split('#')[0].toLowerCase();
            const curr = next[resId] || [];
            if (!curr.some((d) => d.url.split('#')[0].toLowerCase() === normUrl)) {
              next[resId] = [...curr, { ...entry, excluded: true }];
            }
          }
          return next;
        });
      }
      if (toRestore.length > 0) {
        setOpenAttachmentsIds((prev) => {
          let changed = false;
          const next = { ...prev };
          for (const { resId } of toRestore) {
            if (!next[resId]) {
              next[resId] = true;
              changed = true;
            }
          }
          return changed ? next : prev;
        });
      }
    }

    // Prune excluded entries for URLs that were restored back into researchDocuments (e.g. X on a delete op)
    setOptionalOlderDocsById((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      let changed = false;
      const next: Record<string, OptionalResearchDocEntry[]> = {};
      for (const resId of keys) {
        const list = prev[resId] || [];
        if (!activeResearchIds.has(resId)) {
          changed = true;
          continue;
        }
        const currentUrls = new Set(
          getDocumentsForResearch(researchDocuments, resId)
            .map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase())
            .filter(Boolean)
        );
        const filtered = list.filter(
          (d) => !currentUrls.has((d.url || '').split('#')[0].toLowerCase())
        );
        if (filtered.length !== list.length) {
          changed = true;
        }
        if (filtered.length > 0) {
          next[resId] = filtered;
        }
      }
      return changed ? next : prev;
    });
  }, [researchDocuments, researches]);

  function hasQueuedOpForResearch(researchId: string): boolean {
    const ops = getSimulatedFirestoreOps();
    const targetSuffix = `/productResearches/${researchId}`;
    const linkedDocIds = new Set(
      researchDocuments
        .filter((d) => parseResearchDocumentRef(d.referenceCode)?.researchId === researchId)
        .map((d) => d.id)
    );
    const touchesPath = (path?: string, data?: Record<string, unknown>) => {
      if (!path) return false;
      if (path.endsWith(targetSuffix)) return true;
      const artMatch = path.match(/\/homeArticles\/([^/]+)$/);
      if (artMatch?.[1]) {
        if (linkedDocIds.has(artMatch[1])) return true;
        const serial = typeof data?.serialNumber === 'string' ? data.serialNumber : '';
        if (parseResearchDocumentRef(serial)?.researchId === researchId) return true;
      }
      return false;
    };
    return ops.some((op) => {
      if (op.kind === 'set' || op.kind === 'delete') {
        return touchesPath(op.path, op.data);
      }
      if (op.kind === 'batch' && op.batchOps) {
        return op.batchOps.some((sub) => touchesPath(sub.path, sub.data));
      }
      return false;
    });
  }

  useEffect(() => {
    return subscribeFirestoreQuotaExceeded((active) => {
      setQuotaExceeded(active);
      if (!active) return;
      setRefreshingId(null);
      setSavingPendingId(null);
      setSavingEdit(false);
      setSavingNew(false);
      setInspecting(false);
      setDeleting(false);
      setDeletingDocId(null);
      setUploadingResearchId(null);
      setLazySizePriceLoadingIds({});
    });
  }, []);

  useEffect(() => {
    if (!pendingDeleteDoc) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && deletingDocId !== pendingDeleteDoc?.doc.id) {
        setPendingDeleteDoc(null);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [pendingDeleteDoc, deletingDocId]);

  useEffect(() => {
    if (!pendingEditDoc) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && !savingEditDoc) {
        setPendingEditDoc(null);
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [pendingEditDoc, savingEditDoc]);

  useEffect(() => {
    if (!roomMenuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (roomMenuRef.current && !roomMenuRef.current.contains(e.target as Node)) {
        setRoomMenuOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setRoomMenuOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [roomMenuOpen]);

  // If a product has no external image URL (or it broke), render any uploaded image attachment as thumbnail
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];

    async function hydrateAttachedThumbnails() {
      const next: Record<string, string> = {};
      for (const item of allResearches) {
        if (isLocalDraftId(item.id)) continue;
        const effectiveImg = pendingCardEdits[item.id]?.imageUrl ?? item.imageUrl;
        const hasWorkingExternalImg = Boolean(effectiveImg) && brokenImages[item.id] !== effectiveImg;
        if (hasWorkingExternalImg) continue;
        const itemDocs = getDocumentsForResearch(researchDocuments, item.id, item.title);
        const candidates = itemDocs.filter(
          (d) =>
            Boolean(d.attachmentKey) &&
            (Boolean(d.fileMime?.startsWith('image/')) ||
              ((!d.fileMime || d.fileMime === 'application/octet-stream') &&
                /\.(?:png|jpe?g|webp|gif|bmp|svg|avif|heic|heif)$/i.test(
                  d.fileName || d.title || ''
                )))
        );
        for (const candidateDoc of candidates) {
          if (!candidateDoc.attachmentKey) continue;
          try {
            // Local cache only for product thumbnails -> 0 Firestore reads
            const stored = await getLocalVaultFile(candidateDoc.attachmentKey);
            if (cancelled || !stored?.blob) continue;
            const presentation = await resolveVaultBlobPresentation(
              stored.blob,
              stored.fileName || candidateDoc.fileName,
              stored.mimeType || candidateDoc.fileMime,
              candidateDoc.title
            );
            if (cancelled) continue;
            if (!presentation.mimeType.toLowerCase().startsWith('image/')) continue;
            const objUrl = URL.createObjectURL(presentation.typedBlob);
            createdUrls.push(objUrl);
            next[item.id] = objUrl;
            break;
          } catch {
            // ignore vault read error for thumbnail
          }
        }
      }
      if (!cancelled) {
        setAttachedThumbnails(next);
      } else {
        createdUrls.forEach((u) => URL.revokeObjectURL(u));
      }
    }

    void hydrateAttachedThumbnails();

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [allResearches, researchDocuments, brokenImages]);

  async function inspectProductLink(
    validUrl: string,
    refresh = false
  ): Promise<{
    url: string;
    title: string;
    store: string;
    category: ProductResearchCategory;
    room?: ResearchRoomId;
    priceEur?: number;
    imageUrl?: string;
    brand?: string;
    color?: string;
    availableColors?: string[];
    colorImages?: Record<string, string>;
    size?: string;
    availableSizes?: string[];
    sizePrices?: Record<string, number>;
    model?: string;
    specs?: string;
    notes?: string;
    documents?: InspectedDocumentLink[];
    extractedFrom?: 'page-meta' | 'url-slug';
    blockedBySite?: boolean;
    aiKeyMissing?: boolean;
    fallbackReason?: 'static_hosting' | 'backend_unreachable' | 'backend_timeout';
  }> {
    const normalizeInspectedDocs = (
      rawDocs?: Array<{
        title?: string;
        url?: string;
        kind?: string;
        isOlderVersion?: boolean;
        updatedDate?: string;
      }>
    ): InspectedDocumentLink[] | undefined => {
      if (!Array.isArray(rawDocs) || rawDocs.length === 0) return undefined;
      const cleanDocs: InspectedDocumentLink[] = [];
      const seenDocUrls = new Set<string>();
      for (const d of rawDocs) {
        const dUrl = typeof d?.url === 'string' ? d.url.trim() : '';
        const dTitle = typeof d?.title === 'string' ? d.title.trim() : '';
        if (!dUrl || !/^https?:\/\/.+/.test(dUrl) || !dTitle) continue;
        if (isEnergyLabelText(`${dTitle} ${dUrl}`)) continue;
        const norm = dUrl.split('#')[0].toLowerCase();
        if (seenDocUrls.has(norm)) continue;
        seenDocUrls.add(norm);
        const kind =
          d.kind === 'scheda' ||
          d.kind === 'bim_3d' ||
          d.kind === 'certificato' ||
          d.kind === 'manuale'
            ? d.kind
            : 'manuale';
        cleanDocs.push({
          title: dTitle.slice(0, 80),
          url: dUrl.slice(0, 1000),
          kind,
          isOlderVersion: Boolean(d.isOlderVersion),
          ...(typeof d.updatedDate === 'string' && d.updatedDate.trim()
            ? { updatedDate: d.updatedDate.trim().slice(0, 20) }
            : {}),
        });
        if (cleanDocs.length >= 12) break;
      }
      if (cleanDocs.length === 0) return undefined;
      return markOlderDocumentVersions(cleanDocs).map((docItem) => ({
        ...docItem,
        excluded: Boolean(docItem.isOlderVersion),
      }));
    };

    const tryClientCatalogEnrichment = async (
      reasonOnMiss: 'static_hosting' | 'backend_unreachable' | 'backend_timeout'
    ) => {
      const baseFallback = clientFallbackInspectUrl(validUrl);
      const catalogHit = await clientInspectWithOpenCatalogs({
        url: validUrl,
        store: baseFallback.store,
        brand: baseFallback.brand,
        model: baseFallback.model,
        title: baseFallback.title,
        specs: baseFallback.specs,
      });
      if (catalogHit) {
        const mergedTitle = catalogHit.title || baseFallback.title;
        const mergedSpecs = catalogHit.specs || baseFallback.specs;
        const mergedCategory =
          inferCategoryFromText(`${mergedTitle} ${catalogHit.brand || ''} ${validUrl}`) !== 'altro'
            ? inferCategoryFromText(`${mergedTitle} ${catalogHit.brand || ''} ${validUrl}`)
            : baseFallback.category;
        const resolvedRoom =
          baseFallback.room ||
          inferResearchRoom({
            title: mergedTitle,
            url: validUrl,
            specs: mergedSpecs,
            category: mergedCategory,
          });
        return {
          ...baseFallback,
          title: mergedTitle,
          brand: catalogHit.brand || baseFallback.brand,
          model: catalogHit.model || baseFallback.model,
          color: catalogHit.color || baseFallback.color,
          imageUrl: catalogHit.imageUrl,
          specs: mergedSpecs,
          category: mergedCategory,
          room: resolvedRoom,
          documents: normalizeInspectedDocs(catalogHit.documents),
          extractedFrom: 'page-meta' as const,
          blockedBySite: false,
        };
      }
      return { ...baseFallback, fallbackReason: reasonOnMiss };
    };

    const inspectApiUrl = resolveApiUrl('/api/researches/inspect');
    if (!inspectApiUrl) {
      return tryClientCatalogEnrichment('static_hosting');
    }

    const isSameOriginApi = inspectApiUrl.startsWith('/');
    let fallbackReason: 'static_hosting' | 'backend_unreachable' | 'backend_timeout' =
      'backend_unreachable';
    try {
      const resp = await fetchWithTimeout(
        inspectApiUrl,
        {
          method: 'POST',
          credentials: isSameOriginApi ? 'same-origin' : 'omit',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({ url: validUrl, refresh }),
        },
        29_000
      );
      if (resp.status === 405 || resp.status === 404) {
        if (isSameOriginApi && isStaticHostingOrigin()) {
          markSameOriginBackendUnavailable();
          fallbackReason = 'static_hosting';
        }
        return tryClientCatalogEnrichment(fallbackReason);
      }
      const respCt = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && respCt.includes('application/json')) {
        const data = (await resp.json()) as {
          url?: string;
          title?: string;
          store?: string;
          category?: string;
          room?: string;
          priceEur?: number;
          imageUrl?: string;
          brand?: string;
          color?: string;
          availableColors?: string[];
          colorImages?: Record<string, string>;
          size?: string;
          availableSizes?: string[];
          sizePrices?: Record<string, number>;
          model?: string;
          specs?: string;
          notes?: string;
          documents?: Array<{
            title?: string;
            url?: string;
            kind?: string;
            isOlderVersion?: boolean;
            updatedDate?: string;
          }>;
          extractedFrom?: 'page-meta' | 'url-slug';
          blockedBySite?: boolean;
          aiKeyMissing?: boolean;
        };
        const validCat = CATEGORY_OPTIONS.some((c) => c.value === data.category)
          ? (data.category as ProductResearchCategory)
          : 'altro';
        if (data.url && data.title && data.store) {
          const cleanColors = Array.isArray(data.availableColors)
            ? data.availableColors.map((c) => String(c).trim()).filter(Boolean).slice(0, 24)
            : [];
          const cleanSizes = Array.isArray(data.availableSizes)
            ? data.availableSizes.map((s) => String(s).trim()).filter(Boolean).slice(0, 24)
            : [];
          const cleanDocs = normalizeInspectedDocs(data.documents);
          const cleanColorImages = sanitizeColorImagesMap(data.colorImages);
          if (cleanColorImages) {
            writeCachedColorImages(validUrl, cleanColorImages);
            writeCachedColorImages(data.url, cleanColorImages);
          }
          const cleanSizePrices = sanitizeSizePricesMap(data.sizePrices);
          if (cleanSizePrices) {
            writeCachedSizePrices(validUrl, cleanSizePrices);
            writeCachedSizePrices(data.url, cleanSizePrices);
          }
          const resolvedRoom =
            normalizeResearchRoom(data.room) ||
            inferResearchRoom({
              title: data.title,
              url: data.url,
              specs: data.specs,
              category: validCat,
            });
          return {
            url: data.url,
            title: data.title,
            store: data.store,
            category: validCat,
            room: resolvedRoom,
            priceEur: typeof data.priceEur === 'number' ? data.priceEur : undefined,
            imageUrl:
              typeof data.imageUrl === 'string' && /^https?:\/\/.+/.test(data.imageUrl)
                ? data.imageUrl
                : undefined,
            brand: data.brand || undefined,
            color: data.color || undefined,
            availableColors: cleanColors.length > 0 ? cleanColors : undefined,
            colorImages: cleanColorImages,
            size: data.size || undefined,
            availableSizes: cleanSizes.length > 0 ? cleanSizes : undefined,
            sizePrices: cleanSizePrices,
            model: data.model || undefined,
            specs: data.specs || undefined,
            notes: data.notes || undefined,
            documents: cleanDocs,
            extractedFrom: data.extractedFrom,
            blockedBySite: Boolean(data.blockedBySite),
            aiKeyMissing: Boolean(data.aiKeyMissing),
          };
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (refresh) {
          throw new Error(
            'Il sito ha impiegato troppo tempo a rispondere. Riprova tra qualche istante.'
          );
        }
        fallbackReason = 'backend_timeout';
      }
      // Fallback to client open-catalog + URL slug parsing below
    }
    return tryClientCatalogEnrichment(fallbackReason);
  }

  async function autoAttachInspectedDocuments(
    researchId: string,
    productTitle: string,
    provider: string,
    docs: InspectedDocumentLink[],
    options?: { upgradeLinkOnly?: boolean }
  ): Promise<{ downloaded: number; linked: number }> {
    const eligibleDocs = docs.filter((d) => !isEnergyLabelText(`${d.title} ${d.url}`));
    if (!researchId || eligibleDocs.length === 0) return { downloaded: 0, linked: 0 };
    const existingDocs = getDocumentsForResearch(researchDocuments, researchId);
    const isLinkOnlyDocRecord = (d: HomeDocumentRecord): boolean =>
      !d.fileSize && Boolean((d.cloudUrl || '').trim());
    const isLinkOnlyTooLarge = (d: HomeDocumentRecord): boolean => {
      const n = (d.notes || '').toLowerCase();
      return n.includes('> 6') || n.includes('troppo grande');
    };
    const existingArchivedUrlSet = new Set(
      existingDocs
        .filter((d) => !isLinkOnlyDocRecord(d))
        .map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase())
        .filter(Boolean)
    );
    const existingLinkOnlyByUrl = new Map<string, HomeDocumentRecord>();
    for (const d of existingDocs) {
      if (isLinkOnlyDocRecord(d)) {
        const key = (d.cloudUrl || '').split('#')[0].toLowerCase();
        if (key && !existingLinkOnlyByUrl.has(key)) {
          existingLinkOnlyByUrl.set(key, d);
        }
      }
    }
    const existingFileNameSet = new Set(
      existingDocs
        .filter((d) => !isLinkOnlyDocRecord(d))
        .map((d) => (d.fileName || '').trim().toLowerCase())
        .filter(Boolean)
    );
    // Title-based deduplication only applies to legacy saved docs that have no cloudUrl stored;
    // docs with distinct URLs/filenames (e.g. multiple revisions of a manual or datasheet) must all be preserved.
    const legacyNoUrlTitleList = existingDocs
      .filter((d) => !(d.cloudUrl || '').trim())
      .map((d) => d.title.trim().toLowerCase())
      .filter(Boolean);

    const extractUniqueUrlFileName = (rawUrl: string): string => {
      try {
        const parsed = new URL(rawUrl);
        if (parsed.search && /[?&](id|file|doc|document|attachment|key)=/i.test(parsed.search)) {
          return '';
        }
        const segment = decodeURIComponent(parsed.pathname.split('/').pop() || '')
          .trim()
          .toLowerCase();
        if (/\.(pdf|zip|dwg|obj|3ds|fbx|rfa|ifc|doc|docx)$/i.test(segment)) {
          return segment;
        }
      } catch {
        // ignore URL parse errors
      }
      return '';
    };

    let downloaded = 0;
    let linked = 0;
    const docsToAttach = eligibleDocs.filter((d) => !d.excluded).slice(0, 12);

    for (const docItem of docsToAttach) {
      const normUrl = docItem.url.split('#')[0].toLowerCase();
      if (existingArchivedUrlSet.has(normUrl)) continue;
      const existingLinkDoc = existingLinkOnlyByUrl.get(normUrl);
      if (existingLinkDoc && (!options?.upgradeLinkOnly || isLinkOnlyTooLarge(existingLinkDoc))) {
        continue;
      }
      const urlFileName = extractUniqueUrlFileName(docItem.url);
      if (urlFileName && existingFileNameSet.has(urlFileName)) continue;

      const existingRefDocType = existingLinkDoc
        ? parseResearchDocumentRef(existingLinkDoc.referenceCode)?.docType
        : undefined;
      const docType: ArticleAttachmentType =
        existingRefDocType || resolveProductOfficialDocAttachmentType(docItem);
      const cleanDocTitle = docItem.title.trim().slice(0, 48);
      const cleanProd = productTitle.trim().slice(0, 28);
      const fullTitle = existingLinkDoc?.title?.trim()
        ? existingLinkDoc.title.trim().slice(0, 80)
        : cleanProd
          ? `${cleanDocTitle} · ${cleanProd}`.slice(0, 80)
          : cleanDocTitle.slice(0, 80);
      const cleanDocTitleLow = cleanDocTitle.toLowerCase();
      const fullTitleLow = fullTitle.toLowerCase();
      const alreadyHasLegacySameTitle = legacyNoUrlTitleList.some(
        (existingTitle) =>
          existingTitle === fullTitleLow ||
          existingTitle === cleanDocTitleLow ||
          existingTitle.startsWith(`${cleanDocTitleLow} · `)
      );
      if (alreadyHasLegacySameTitle) {
        continue;
      }

      const tryUploadBlobToVault = async (
        blob: Blob,
        contentTypeHeader: string,
        rawHeaderName?: string | null
      ): Promise<'uploaded' | 'duplicate' | 'failed'> => {
        const maxPreTrimBytes =
          (docType === 'manuale' || docType === 'altro') &&
          (contentTypeHeader.toLowerCase().includes('pdf') || /\.pdf$/i.test(docItem.url))
            ? 24_000_000
            : MAX_CLOUD_FILE_BYTES;
        if (blob.size <= 0 || blob.size > maxPreTrimBytes) return 'failed';
        const ctLow = contentTypeHeader.toLowerCase();
        if (ctLow.includes('text/html') || ctLow.includes('application/json')) return 'failed';
        const isOpaqueDocFileName = (candidate: string): boolean => {
          const base = candidate.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
          if (!base || base.length < 3) return true;
          if (/^(?:mmo|doc|file|attachment|download|asset)[_-]?\d[\d_-]*$/i.test(base)) return true;
          if (/^[a-f0-9-]{12,}$/i.test(base)) return true;
          if (/^[a-z]{0,4}[_-]?\d{5,}(?:[_-][a-z0-9]+)*$/i.test(base)) return true;
          if (/^\d[\d_-]*$/.test(base)) return true;
          const letters = (base.match(/[a-zA-Z]/g) || []).length;
          const digits = (base.match(/\d/g) || []).length;
          return digits > letters && digits >= 6;
        };
        let fileName = '';
        if (rawHeaderName) {
          try {
            fileName = decodeURIComponent(rawHeaderName).trim();
          } catch {
            fileName = rawHeaderName.trim();
          }
        }
        if (!fileName) {
          const urlSeg = extractUniqueUrlFileName(docItem.url);
          if (urlSeg) fileName = urlSeg;
        }
        const extMatch = fileName.match(/(\.[a-z0-9]{2,5})$/i);
        const resolvedExt = extMatch?.[1]
          ? extMatch[1].toLowerCase()
          : ctLow.includes('zip')
            ? '.zip'
            : '.pdf';
        if (!fileName || isOpaqueDocFileName(fileName)) {
          const readableBase = cleanDocTitle
            .replace(/\//g, '-')
            .replace(/["\r\n\\:?*<>|]+/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 72);
          fileName = `${readableBase || 'documento'}${resolvedExt}`;
        }
        if (existingFileNameSet.has(fileName.toLowerCase())) {
          const baseNoExt = fileName.replace(/\.[a-z0-9]{2,5}$/i, '');
          let suffix = 2;
          while (existingFileNameSet.has(`${baseNoExt} (${suffix})${resolvedExt}`.toLowerCase())) {
            suffix += 1;
          }
          fileName = `${baseNoExt} (${suffix})${resolvedExt}`;
        }
        const rawFile = new File([blob], fileName, {
          type: blob.type || ctLow || 'application/pdf',
        });
        let file = rawFile;
        const isPdfCandidate =
          rawFile.type === 'application/pdf' ||
          ctLow.includes('pdf') ||
          /\.pdf$/i.test(rawFile.name);
        if (isPdfCandidate && (docType === 'manuale' || docType === 'altro')) {
          const preTrim = await autoTrimMultilingualManualPdf(rawFile);
          if (preTrim.trimmed) file = preTrim.file;
        }
        if (file.size <= 0 || file.size > MAX_CLOUD_FILE_BYTES) {
          return 'failed';
        }
        try {
          await onUploadResearchDocument(
            researchId,
            docType,
            fullTitle,
            provider,
            file,
            docItem.url,
            docItem.isOlderVersion || existingLinkDoc
              ? {
                  ...(docItem.isOlderVersion ? { isOlderVersion: true } : {}),
                  ...(existingLinkDoc ? { replacesDocId: existingLinkDoc.id } : {}),
                }
              : undefined
          );
          if (existingLinkDoc) {
            try {
              await onDeleteResearchDocument(existingLinkDoc.id);
            } catch {
              // ignore cleanup failure after replacement upload
            }
          }
          downloaded += 1;
          existingFileNameSet.add(fileName.toLowerCase());
          existingArchivedUrlSet.add(normUrl);
          if (writesDisabled) {
            trackQueuedCloudDoc(researchId, {
              title: docItem.title.trim() || cleanDocTitle,
              url: docItem.url,
              kind: docItem.kind,
              isOlderVersion: docItem.isOlderVersion,
              excluded: true,
            });
          }
          return 'uploaded';
        } catch {
          return 'failed';
        }
      };

      let uploadOutcome: 'uploaded' | 'duplicate' | 'failed' = 'failed';
      let fetchFailureReason = '';
      const fetchDocApiUrl = resolveApiUrl('/api/researches/fetch-document');
      if (fetchDocApiUrl) {
        try {
          const resp = await fetchWithTimeout(
            fetchDocApiUrl,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                url: docItem.url,
                title: cleanDocTitle,
                allowLargePdf: docType === 'manuale' || docType === 'altro',
              }),
            },
            28_000
          );
          if (resp.status === 405 || resp.status === 404) {
            if (fetchDocApiUrl.startsWith('/') && isStaticHostingOrigin()) {
              markSameOriginBackendUnavailable();
            }
          } else {
            const ct = String(resp.headers.get('content-type') || '').toLowerCase();
            if (resp.ok && !ct.includes('application/json')) {
              const blob = await resp.blob();
              const preTrimLimit =
                (docType === 'manuale' || docType === 'altro') && ct.includes('pdf')
                  ? 24_000_000
                  : MAX_CLOUD_FILE_BYTES;
              if (blob.size > preTrimLimit) {
                fetchFailureReason = 'too_large';
              } else {
                uploadOutcome = await tryUploadBlobToVault(
                  blob,
                  ct,
                  resp.headers.get('x-document-filename')
                );
              }
            } else if (resp.ok && ct.includes('application/json')) {
              try {
                const errMeta = (await resp.json()) as { ok?: boolean; reason?: string };
                if (typeof errMeta?.reason === 'string') {
                  fetchFailureReason = errMeta.reason;
                }
              } catch {
                // ignore json parse issue
              }
            }
          }
        } catch {
          // Fall through to browser direct fetch fallback
        }
      }

      // Direct browser fetch fallback (uses user's residential IP when server datacenter IP is WAF-blocked or on static host)
      if (uploadOutcome === 'failed' && fetchFailureReason !== 'too_large') {
        try {
          const directResp = await fetchWithTimeout(
            docItem.url,
            { method: 'GET', mode: 'cors' },
            10_000
          );
          const directCt = String(directResp.headers.get('content-type') || '').toLowerCase();
          if (directResp.ok && !directCt.includes('text/html')) {
            const directBlob = await directResp.blob();
            const preTrimLimit =
              (docType === 'manuale' || docType === 'altro') && directCt.includes('pdf')
                ? 24_000_000
                : MAX_CLOUD_FILE_BYTES;
            if (directBlob.size > preTrimLimit) {
              fetchFailureReason = 'too_large';
            } else {
              uploadOutcome = await tryUploadBlobToVault(
                directBlob,
                directCt,
                directResp.headers.get('content-disposition')?.match(
                  /filename\*?=(?:UTF-8''|["']?)([^"';\r\n]+)["']?/i
                )?.[1]
              );
            }
          } else if (directCt.includes('text/html') && !fetchFailureReason) {
            fetchFailureReason = 'html_page';
          }
        } catch {
          // CORS or network block on direct fetch -> fall back to direct link below
        }
      }

      if (uploadOutcome === 'failed' && !existingLinkDoc && onAddResearchDocumentLink) {
        try {
          const reasonDetail =
            fetchFailureReason === 'too_large'
              ? 'File > 6 MB (limite archivio Firestore): salvato solo link diretto'
              : fetchFailureReason === 'blocked'
                ? 'Download bloccato dal sito di origine: salvato solo link diretto'
                : fetchFailureReason === 'html_page'
                  ? 'Link a pagina web (non PDF diretto): salvato solo link diretto'
                  : fetchFailureReason === 'network_error'
                    ? 'Sito non scaricabile automaticamente: salvato solo link diretto'
                    : 'Download automatico non disponibile: salvato solo link diretto';
          await onAddResearchDocumentLink(
            researchId,
            docType,
            fullTitle,
            provider,
            docItem.url,
            `${reasonDetail} (${provider})`,
            docItem.isOlderVersion ? { isOlderVersion: true } : undefined
          );
          linked += 1;
          existingLinkOnlyByUrl.set(normUrl, {} as HomeDocumentRecord);
          if (writesDisabled) {
            trackQueuedCloudDoc(researchId, {
              title: docItem.title.trim() || cleanDocTitle,
              url: docItem.url,
              kind: docItem.kind,
              isOlderVersion: docItem.isOlderVersion,
              excluded: true,
            });
          }
        } catch {
          // Ignore individual link-save errors
        }
      }
    }

    return { downloaded, linked };
  }

  function hasNewInspectedDocuments(
    researchId: string,
    productTitle: string,
    docs?: InspectedDocumentLink[],
    includeLinkOnlyUpgrade = false
  ): boolean {
    if (!researchId || !docs || docs.length === 0) return false;
    const existingDocs = getDocumentsForResearch(researchDocuments, researchId);
    const isLinkOnlyDocRecord = (d: HomeDocumentRecord): boolean =>
      !d.fileSize && Boolean((d.cloudUrl || '').trim());
    const isLinkOnlyTooLarge = (d: HomeDocumentRecord): boolean => {
      const n = (d.notes || '').toLowerCase();
      return n.includes('> 6') || n.includes('troppo grande');
    };
    const existingArchivedUrlSet = new Set(
      existingDocs
        .filter((d) => !isLinkOnlyDocRecord(d))
        .map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase())
        .filter(Boolean)
    );
    const existingNonUpgradeableLinkUrlSet = new Set(
      existingDocs
        .filter(
          (d) =>
            isLinkOnlyDocRecord(d) && (!includeLinkOnlyUpgrade || isLinkOnlyTooLarge(d))
        )
        .map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase())
        .filter(Boolean)
    );
    const existingFileNameSet = new Set(
      existingDocs
        .filter((d) => !isLinkOnlyDocRecord(d))
        .map((d) => (d.fileName || '').trim().toLowerCase())
        .filter(Boolean)
    );
    const legacyNoUrlTitleList = existingDocs
      .filter((d) => !(d.cloudUrl || '').trim())
      .map((d) => d.title.trim().toLowerCase())
      .filter(Boolean);
    const cleanProd = productTitle.trim().slice(0, 28);

    const activeDocs = docs.filter((d) => !d.excluded);
    if (activeDocs.length === 0) return false;

    for (const docItem of activeDocs.slice(0, 12)) {
      const normUrl = docItem.url.split('#')[0].toLowerCase();
      if (existingArchivedUrlSet.has(normUrl)) continue;
      if (existingNonUpgradeableLinkUrlSet.has(normUrl)) continue;
      let urlFileName = '';
      try {
        const parsed = new URL(docItem.url);
        if (!parsed.search || !/[?&](id|file|doc|document|attachment|key)=/i.test(parsed.search)) {
          const seg = decodeURIComponent(parsed.pathname.split('/').pop() || '')
            .trim()
            .toLowerCase();
          if (/\.(pdf|zip|dwg|obj|3ds|fbx|rfa|ifc|doc|docx)$/i.test(seg)) {
            urlFileName = seg;
          }
        }
      } catch {
        // ignore URL parse error
      }
      if (urlFileName && existingFileNameSet.has(urlFileName)) continue;

      const cleanDocTitle = docItem.title.trim().slice(0, 48);
      const fullTitle = cleanProd
        ? `${cleanDocTitle} · ${cleanProd}`.slice(0, 80)
        : cleanDocTitle.slice(0, 80);
      const cleanDocTitleLow = cleanDocTitle.toLowerCase();
      const fullTitleLow = fullTitle.toLowerCase();
      const alreadyHasLegacySameTitle = legacyNoUrlTitleList.some(
        (existingTitle) =>
          existingTitle === fullTitleLow ||
          existingTitle === cleanDocTitleLow ||
          existingTitle.startsWith(`${cleanDocTitleLow} · `)
      );
      if (!alreadyHasLegacySameTitle) return true;
    }
    return false;
  }

  const findExistingByCanonicalUrl = (rawUrl: string): ProductResearchRecord | undefined => {
    const targetCanon = canonicalUrlForCompare(rawUrl);
    if (!targetCanon) return undefined;
    return allResearches.find((existing) => {
      const effective = getEffectiveItem(existing);
      return canonicalUrlForCompare(effective.url) === targetCanon;
    });
  };

  async function handleQuickAddSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);

    const validUrl = normalizeUrlInput(linkInput);
    if (!validUrl) {
      setLinkError(
        'Incolla un link valido (es. https://www.amazon.it/... oppure www.mediaworld.it/...).'
      );
      return;
    }

    const existingByInputUrl = findExistingByCanonicalUrl(validUrl);
    if (existingByInputUrl) {
      setInspecting(true);
      try {
        const refreshedOk = await handleRefreshFromSite(existingByInputUrl);
        if (refreshedOk) {
          setLinkInput('');
          setDraftOpen(false);
        }
      } finally {
        setInspecting(false);
      }
      return;
    }

    setInspecting(true);
    try {
      const inspected = await inspectProductLink(validUrl);
      const existingByInspectedUrl = findExistingByCanonicalUrl(inspected.url);
      if (existingByInspectedUrl) {
        const refreshedOk = await handleRefreshFromSite(existingByInspectedUrl);
        if (refreshedOk) {
          setLinkInput('');
          setDraftOpen(false);
        }
        return;
      }

      const resolvedBrand = inferProductBrand(inspected);
      const resolvedRoom =
        normalizeResearchRoom(inspected.room) ||
        inferResearchRoom({
          title: inspected.title,
          url: inspected.url,
          specs: inspected.specs,
          category: inspected.category,
        });
      const resolvedFamilyWarranty = isDefaultExtraFamilyProduct(inspected);
      const candidatePayload: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'> = {
        url: inspected.url,
        title: inspected.title,
        store: inspected.store,
        category: inspected.category,
        status: 'da_valutare',
        room: resolvedRoom,
        priceEur: inspected.priceEur,
        imageUrl: inspected.imageUrl,
        brand: resolvedBrand,
        color: inspected.color,
        availableColors: inspected.availableColors,
        colorImages: sanitizeColorImagesMap(inspected.colorImages),
        size: inspected.size,
        availableSizes: inspected.availableSizes,
        sizePrices: inspected.sizePrices,
        model: inspected.model,
        specs: inspected.specs,
        notes: inspected.notes,
        ...(resolvedFamilyWarranty ? { familyWarranty: true } : {}),
      };

      const candCanonUrl = canonicalUrlForCompare(candidatePayload.url);
      const duplicateExisting = allResearches.find((existing) => {
        const effectiveExisting = getEffectiveItem(existing);
        const sameCanonUrl =
          Boolean(candCanonUrl) &&
          canonicalUrlForCompare(effectiveExisting.url) === candCanonUrl;
        const comparableCandidate: Omit<
          ProductResearchRecord,
          'id' | 'ownerId' | 'createdAtMs'
        > = {
          ...candidatePayload,
          url: effectiveExisting.url,
          status: effectiveExisting.status,
          room: effectiveExisting.room ?? candidatePayload.room,
          paidPriceEur: effectiveExisting.paidPriceEur,
          notes: effectiveExisting.notes || candidatePayload.notes,
        };
        if (sameCanonUrl && !hasResearchPayloadChanges(effectiveExisting, comparableCandidate)) {
          return true;
        }
        return !hasResearchPayloadChanges(effectiveExisting, {
          ...candidatePayload,
          status: effectiveExisting.status,
          room: effectiveExisting.room ?? candidatePayload.room,
          paidPriceEur: effectiveExisting.paidPriceEur,
        });
      });

      if (duplicateExisting) {
        setLinkInput('');
        setDraftOpen(false);
        setLinkNotice(
          `Il prodotto "${inspected.title}" è già presente nella pagina con gli stessi dati: nessuna nuova bozza aggiunta.`
        );
        return;
      }

      const selectedDocs = (inspected.documents || []).slice(0, 12);
      const activeDocsToAttach = selectedDocs.filter((d) => !d.excluded);
      const olderExcludedDocs = selectedDocs.filter((d) => Boolean(d.excluded));

      if (writesDisabled) {
        const createdId = await onAddResearch(candidatePayload);
        let autoStats = { downloaded: 0, linked: 0 };
        if (typeof createdId === 'string' && createdId) {
          if (activeDocsToAttach.length > 0) {
            autoStats = await autoAttachInspectedDocuments(
              createdId,
              candidatePayload.title,
              candidatePayload.brand || candidatePayload.store,
              activeDocsToAttach
            );
          }
          if (olderExcludedDocs.length > 0) {
            olderExcludedDocs.forEach((d) => {
              knownOlderDocUrlsRef.current.add(d.url.split('#')[0].toLowerCase());
            });
          }
          if (autoStats.downloaded > 0 || autoStats.linked > 0) {
            setOpenAttachmentsIds((prev) => ({
              ...prev,
              [createdId]: true,
            }));
          }
          clearOptionalOlderDocsForIds(createdId);
        }
        setLinkInput('');
        setDraftOpen(false);
        const savedAttachmentsCount = autoStats.downloaded + autoStats.linked;
        const linkOnlyHint =
          autoStats.linked > 0
            ? `${autoStats.linked} salvat${autoStats.linked === 1 ? 'o' : 'i'} come solo link diretto`
            : '';
        const olderHint =
          olderExcludedDocs.length > 0
            ? `${olderExcludedDocs.length} ${
                olderExcludedDocs.length === 1 ? 'versione vecchia ignorata' : 'versioni vecchie ignorate'
              }`
            : '';
        const directBits = [
          typeof inspected.priceEur === 'number' ? `€ ${inspected.priceEur.toFixed(2)}` : '',
          resolvedRoom ? `stanza ${getResearchRoomLabel(resolvedRoom)}` : '',
          inspected.color ? `colore ${inspected.color}` : '',
          inspected.size ? `taglia ${inspected.size}` : '',
          inspected.imageUrl ? 'immagine' : '',
          savedAttachmentsCount > 0
            ? `${savedAttachmentsCount} ${savedAttachmentsCount === 1 ? 'allegato' : 'allegati'}`
            : '',
          linkOnlyHint,
          olderHint,
        ].filter(Boolean);

        if (inspected.fallbackReason === 'static_hosting') {
          setLinkNotice(
            `Prodotto "${inspected.title}" salvato in coda locale dal solo link (GitHub Pages statico): il browser non può leggere ${inspected.store} per blocco CORS.`
          );
        } else if (
          inspected.blockedBySite &&
          inspected.extractedFrom !== 'page-meta' &&
          !inspected.documents?.length &&
          !inspected.imageUrl
        ) {
          setLinkNotice(
            `Prodotto "${inspected.title}" salvato in coda locale: ${inspected.store} blocca l'accesso automatico (anti-bot), puoi completare i dettagli manualmente.`
          );
        } else {
          setFeedback(
            `Prodotto "${inspected.title}" aggiunto alla coda Test${
              directBits.length > 0 ? ` (${directBits.join(', ')})` : ''
            }. Clicca "Salva" nella barra in alto per inviare su Firestore.`
          );
        }
        return;
      }

      const draftId = `${LOCAL_DRAFT_PREFIX}${Date.now()}_${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const draftRecord: ProductResearchRecord = {
        id: draftId,
        ownerId: 'local_draft',
        createdAtMs: Date.now(),
        ...candidatePayload,
      };

      setPendingDraftItems((prev) => [draftRecord, ...prev]);
      if (selectedDocs.length > 0) {
        setPendingDraftFoundDocs((prev) => ({
          ...prev,
          [draftId]: selectedDocs,
        }));
        setOpenAttachmentsIds((prev) => ({
          ...prev,
          [draftId]: true,
        }));
      }
      if (inspected.sizePrices) {
        setLazySizePrices((prev) => ({ ...prev, [draftId]: inspected.sizePrices! }));
      }
      if (inspected.colorImages) {
        setLazyColorImages((prev) => ({ ...prev, [draftId]: inspected.colorImages! }));
      }

      setLinkInput('');
      setDraftOpen(false);
      const selectedDocsCount = activeDocsToAttach.length;
      const olderDocsCount = olderExcludedDocs.length;
      const docsFoundLabel =
        selectedDocsCount > 0 || olderDocsCount > 0
          ? olderDocsCount > 0
            ? `${selectedDocsCount} ${selectedDocsCount === 1 ? 'documento' : 'documenti'} (+${olderDocsCount} ${olderDocsCount === 1 ? 'versione vecchia esclusa' : 'versioni vecchie escluse'})`
            : `${selectedDocsCount} ${selectedDocsCount === 1 ? 'documento' : 'documenti'}`
          : '';
      const foundBits = [
        typeof inspected.priceEur === 'number' ? `€ ${inspected.priceEur.toFixed(2)}` : '',
        resolvedRoom ? `stanza ${getResearchRoomLabel(resolvedRoom)}` : '',
        inspected.color ? `colore ${inspected.color}` : '',
        inspected.size ? `taglia ${inspected.size}` : '',
        inspected.imageUrl ? 'immagine' : '',
        inspected.specs ? 'dettagli tecnici' : '',
        docsFoundLabel,
      ].filter(Boolean);

      if (inspected.fallbackReason === 'static_hosting') {
        setLinkNotice(
          `Bozza "${inspected.title}" creata dal solo link (GitHub Pages statico): il browser non può leggere ${inspected.store} per blocco CORS. Configura l'URL Server Backend in Impostazioni (sincronizzato anche su iPhone/Chrome) oppure apri l'app su AI Studio / server locale.`
        );
      } else if (inspected.fallbackReason === 'backend_timeout') {
        setLinkNotice(
          `Bozza "${inspected.title}" creata dal solo link perché ${inspected.store} o il server ha impiegato troppo tempo a rispondere: riprova tra qualche istante con "Aggiorna dal sito".`
        );
      } else if (inspected.fallbackReason === 'backend_unreachable') {
        setLinkNotice(
          `Bozza "${inspected.title}" creata dal solo link perché il server di analisi (/api/researches/inspect) non ha risposto con dati JSON validi (sessione Chrome da ricaricare o server non attivo): ricarica la pagina o usa "Aggiorna dal sito".`
        );
      } else if (
        inspected.blockedBySite &&
        inspected.extractedFrom !== 'page-meta' &&
        !inspected.documents?.length &&
        !inspected.imageUrl
      ) {
        setLinkNotice(
          `Bozza "${inspected.title}" inserita in pagina da ${inspected.store} (non ancora salvata su Firestore). ${inspected.store} blocca l'accesso automatico (anti-bot)${
            inspected.aiKeyMissing
              ? ' e la ricerca online AI non è attiva su questo server (GEMINI_API_KEY non configurata)'
              : ''
          }: completa foto, nome modello o documenti e clicca "Salva modifiche" sulla scheda.`
        );
      } else {
        setFeedback(
          foundBits.length > 0
            ? `"${inspected.title}" inserito in pagina in bozza (${foundBits.join(', ')}). Nessuna scrittura su Firestore finché non clicchi "Salva modifiche".`
            : `Link di ${inspected.store} inserito in pagina in bozza: clicca "Salva modifiche" sulla scheda per salvarlo.`
        );
      }
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Errore durante l’analisi del link prodotto.'
      );
    } finally {
      setInspecting(false);
    }
  }

  async function handleOpenDraftFromLink(forceBlank = false) {
    if (readOnly) return;
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);

    const trimmed = forceBlank ? '' : linkInput.trim();
    if (!trimmed) {
      setDraftUrl('');
      setDraftTitle('');
      setDraftStore('');
      setDraftBrand('');
      setDraftColor('');
      setDraftAvailableColors([]);
      setDraftColorImages(undefined);
      setDraftSize('');
      setDraftAvailableSizes([]);
      setDraftSizePrices(undefined);
      setDraftModel('');
      setDraftCategory('altro');
      setDraftStatus('da_valutare');
      setDraftRoom('');
      setDraftPrice('');
      setDraftPaidPrice('');
      setDraftImageUrl('');
      setDraftTechSpecs('');
      setDraftInfoText('');
      setDraftNotes('');
      setDraftFamilyWarranty(false);
      setDraftAttachments([]);
      setDraftFoundDocuments([]);
      setDraftOpen(true);
      return;
    }

    const validUrl = normalizeUrlInput(trimmed);
    if (!validUrl) {
      setLinkError('Incolla un URL valido prima di aprire l’anteprima.');
      return;
    }

    setInspecting(true);
    try {
      const inspected = await inspectProductLink(validUrl);
      const resolvedBrand = inferProductBrand(inspected) || '';
      const split = splitSpecsAndInfo(inspected.specs);
      setDraftUrl(inspected.url);
      setDraftTitle(inspected.title);
      setDraftStore(inspected.store);
      setDraftBrand(resolvedBrand);
      setDraftColor(inspected.color || '');
      setDraftAvailableColors(inspected.availableColors || []);
      setDraftColorImages(inspected.colorImages);
      setDraftSize(inspected.size || '');
      setDraftAvailableSizes(inspected.availableSizes || []);
      setDraftSizePrices(inspected.sizePrices);
      setDraftModel(inspected.model || '');
      setDraftCategory(inspected.category);
      setDraftStatus('da_valutare');
      setDraftRoom(normalizeResearchRoom(inspected.room) || '');
      setDraftPrice(typeof inspected.priceEur === 'number' ? String(inspected.priceEur) : '');
      setDraftPaidPrice('');
      setDraftImageUrl(inspected.imageUrl || '');
      setDraftTechSpecs(split.techSpecs);
      setDraftInfoText(split.infoText);
      setDraftNotes(inspected.notes || '');
      setDraftFamilyWarranty(isDefaultExtraFamilyProduct(inspected));
      setDraftAttachments([]);
      setDraftFoundDocuments((inspected.documents || []).slice(0, 12));
      setDraftOpen(true);
      if (inspected.fallbackReason === 'static_hosting') {
        setLinkNotice(
          `GitHub Pages senza backend configurato: da ${inspected.store} è stato estratto solo il codice dal link. Configura l'URL Server Backend in Impostazioni oppure apri l'app su AI Studio / server locale.`
        );
      } else if (inspected.fallbackReason) {
        setLinkNotice(
          `Il server di analisi non ha risposto correttamente: precompilati solo i dati ricavati dall'URL. Ricarica la pagina o completa i campi manualmente.`
        );
      } else if (inspected.blockedBySite && inspected.extractedFrom !== 'page-meta' && !inspected.imageUrl && !inspected.documents?.length) {
        setLinkNotice(
          `${inspected.store} usa una protezione anti-bot${
            inspected.aiKeyMissing ? ' e la ricerca online AI non è attiva (GEMINI_API_KEY assente)' : ''
          }: titolo, negozio e codice dal link sono già precompilati; completa prezzo/foto o dettagli manualmente.`
        );
      }
    } finally {
      setInspecting(false);
    }
  }

  async function handleQueueDraftFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files || []);
    event.target.value = '';
    if (files.length === 0) return;
    setLinkError(null);
    const valid: QueuedDraftAttachment[] = [];
    for (const rawFile of files) {
      const isPdf = rawFile.type === 'application/pdf' || /\.pdf$/i.test(rawFile.name);
      const canTrimLarge =
        isPdf && (draftAttachmentType === 'manuale' || draftAttachmentType === 'altro');
      const preLimit = canTrimLarge ? 24_000_000 : MAX_CLOUD_FILE_BYTES;
      if (rawFile.size > preLimit) {
        setLinkError(
          `Il file "${rawFile.name}" supera il limite di ${Math.floor(preLimit / 1_000_000)} MB.`
        );
        continue;
      }

      let fileToQueue = rawFile;
      if (canTrimLarge) {
        const preTrim = await autoTrimMultilingualManualPdf(rawFile);
        if (preTrim.trimmed) {
          fileToQueue = preTrim.file;
        }
      }

      if (fileToQueue.size > MAX_CLOUD_FILE_BYTES) {
        setLinkError(
          `Il file "${fileToQueue.name}" supera il limite di ${Math.floor(MAX_CLOUD_FILE_BYTES / 1_000_000)} MB.`
        );
        continue;
      }

      valid.push({
        id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        file: fileToQueue,
        docType: draftAttachmentType,
        label: fileToQueue.name.replace(/\.[^.]+$/, '').slice(0, 50),
      });
    }
    if (valid.length > 0) {
      setDraftAttachments((prev) => [...prev, ...valid]);
    }
  }

  async function handleSaveDraft(e: React.FormEvent) {
    e.preventDefault();
    if (readOnly) return;
    setLinkError(null);
    const rawDraftUrl = draftUrl.trim();
    const validUrl = rawDraftUrl
      ? normalizeUrlInput(rawDraftUrl)
      : isHomeWorkCategory(draftCategory)
        ? INTERNAL_HOME_WORK_URL
        : null;
    if (!validUrl) {
      setLinkError(
        isHomeWorkCategory(draftCategory)
          ? 'Se inserisci un link deve essere un URL http(s) valido, altrimenti lascia vuoto.'
          : 'Inserisci un link http(s) valido.'
      );
      return;
    }
    const cleanTitle = draftTitle.trim();
    const cleanStore = draftStore.trim();
    if (!cleanTitle || !cleanStore) {
      setLinkError('Titolo e negozio / fornitore sono obbligatori.');
      return;
    }
    const validPrice = parseOptionalPriceInput(draftPrice);
    const validPaidPrice =
      draftStatus === 'acquistato' ? parseOptionalPriceInput(draftPaidPrice) : undefined;
    const validImg =
      draftImageUrl.trim() && /^https?:\/\/.+/.test(draftImageUrl.trim())
        ? draftImageUrl.trim().slice(0, 1000)
        : undefined;
    const combinedSpecs = joinSpecsAndInfo(draftTechSpecs, draftInfoText);

    const isDefaultFamilyProduct = isDefaultExtraFamilyProduct({
      title: cleanTitle,
      model: draftModel,
      url: validUrl,
      specs: combinedSpecs,
    });
    const resolvedDraftFamilyWarranty = draftFamilyWarranty
      ? true
      : isDefaultFamilyProduct
        ? false
        : undefined;

    setSavingNew(true);
    try {
      const createdId = await onAddResearch({
        url: validUrl,
        title: cleanTitle.slice(0, 160),
        store: cleanStore.slice(0, 60),
        category: draftCategory,
        status: draftStatus,
        room: normalizeResearchRoom(draftRoom),
        priceEur: validPrice,
        paidPriceEur: validPaidPrice,
        imageUrl: validImg,
        brand: draftBrand.trim() ? draftBrand.trim().slice(0, 60) : undefined,
        color: draftColor.trim() ? draftColor.trim().slice(0, 60) : undefined,
        availableColors: draftAvailableColors.length > 0 ? draftAvailableColors : undefined,
        colorImages: sanitizeColorImagesMap(draftColorImages),
        size: draftSize.trim() ? draftSize.trim().slice(0, 60) : undefined,
        availableSizes: draftAvailableSizes.length > 0 ? draftAvailableSizes : undefined,
        model: draftModel.trim() ? draftModel.trim().slice(0, 80) : undefined,
        specs: combinedSpecs || undefined,
        notes: draftNotes.trim() ? draftNotes.trim().slice(0, 400) : undefined,
        ...(typeof resolvedDraftFamilyWarranty === 'boolean'
          ? { familyWarranty: resolvedDraftFamilyWarranty }
          : {}),
      });

      let attachedTotal = 0;
      if (typeof createdId === 'string' && createdId && draftAttachments.length > 0) {
        for (const att of draftAttachments) {
          await onUploadResearchDocument(
            createdId,
            att.docType,
            `${cleanTitle.slice(0, 42)} · ${att.label}`.slice(0, 80),
            draftBrand.trim() || cleanStore,
            att.file
          );
          attachedTotal += 1;
        }
        setOpenAttachmentsIds((prev) => ({ ...prev, [createdId]: true }));
      }
      const selectedDraftDocs = draftFoundDocuments.filter((d) => !d.excluded);
      if (typeof createdId === 'string' && createdId && selectedDraftDocs.length > 0) {
        const autoStats = await autoAttachInspectedDocuments(
          createdId,
          cleanTitle,
          draftBrand.trim() || cleanStore,
          selectedDraftDocs
        );
        attachedTotal += autoStats.downloaded + autoStats.linked;
      }
      clearOptionalOlderDocsForIds(createdId);

      setLinkInput('');
      setDraftOpen(false);
      setDraftRoom('');
      setDraftPaidPrice('');
      setDraftAvailableColors([]);
      setDraftColorImages(undefined);
      setDraftSize('');
      setDraftAvailableSizes([]);
      setDraftSizePrices(undefined);
      setDraftTechSpecs('');
      setDraftInfoText('');
      setDraftFamilyWarranty(false);
      setDraftAttachments([]);
      setDraftFoundDocuments([]);
      const quotaSaved = !writesDisabled && isFirestoreQuotaExceededActive();
      setFeedback(
        writesDisabled
          ? `Prodotto "${cleanTitle}" salvato in locale (in coda per Firestore)${
              attachedTotal > 0
                ? ` con ${attachedTotal} ${attachedTotal === 1 ? 'allegato' : 'allegati'}`
                : ''
            }.`
          : quotaSaved
            ? `Quota Firestore esaurita: prodotto "${cleanTitle}" salvato in locale${
                attachedTotal > 0
                  ? ` con ${attachedTotal} ${attachedTotal === 1 ? 'allegato' : 'allegati'}`
                  : ''
              } (verrà inviato automaticamente al ripristino).`
            : `Prodotto "${cleanTitle}" salvato su Firestore${
                attachedTotal > 0
                  ? ` con ${attachedTotal} ${attachedTotal === 1 ? 'allegato' : 'allegati'}`
                  : ''
              }.`
      );
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Salvataggio non riuscito.');
    } finally {
      setSavingNew(false);
    }
  }


  function startEditItem(item: ProductResearchRecord) {
    const effective = getEffectiveItem(item);
    const split = splitSpecsAndInfo(effective.specs);
    setInlinePaidEditId(null);
    setEditingId(item.id);
    setEditUrl(effective.url);
    setEditTitle(effective.title);
    setEditStore(effective.store);
    setEditBrand(normalizeBrandName(effective.brand) || inferProductBrand(effective) || '');
    setEditColor(effective.color || '');
    setEditAvailableColors(
      effective.availableColors && effective.availableColors.length > 0
        ? mergePreservedVariantOptions({
            previousOptions: effective.availableColors,
            extraOptions: [effective.color, item.color],
            normalizeKey: normalizeColorOptionKey,
          }) || []
        : []
    );
    setEditColorImages(effective.colorImages);
    setEditSize(effective.size || '');
    setEditAvailableSizes(
      effective.availableSizes && effective.availableSizes.length > 0
        ? sortSizeOptions(
            mergePreservedVariantOptions({
              previousOptions: effective.availableSizes,
              extraOptions: [effective.size, item.size],
              normalizeKey: normalizeSizeOptionKey,
            }) || []
          )
        : []
    );
    setEditSizePrices(effective.sizePrices);
    setEditModel(effective.model || '');
    setEditCategory(effective.category);
    setEditStatus(effective.status);
    setEditRoom(normalizeResearchRoom(effective.room) || '');
    setEditPrice(typeof effective.priceEur === 'number' ? String(effective.priceEur) : '');
    setEditPaidPrice(
      typeof effective.paidPriceEur === 'number' ? String(effective.paidPriceEur) : ''
    );
    setEditImageUrl(effective.imageUrl || '');
    setEditTechSpecs(split.techSpecs);
    setEditInfoText(split.infoText);
    setEditNotes(effective.notes || '');
    setEditComponents(sanitizeProductComponents(effective.components) || []);
    setEditParentProductId(sanitizeParentProductId(effective.parentProductId) || '');
    setEditFamilyWarranty(resolveEffectiveFamilyWarranty(effective));
  }

  function handleRequestSaveEdit(e: React.FormEvent, item: ProductResearchRecord) {
    e.preventDefault();
    if (readOnly) return;
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);
    const rawEditUrl = editUrl.trim();
    const validUrl = rawEditUrl
      ? normalizeUrlInput(rawEditUrl)
      : isHomeWorkCategory(editCategory)
        ? INTERNAL_HOME_WORK_URL
        : null;
    if (!validUrl) {
      setLinkError(
        isHomeWorkCategory(editCategory)
          ? 'Se inserisci un link deve essere un URL http(s) valido, altrimenti lascia vuoto.'
          : 'Inserisci un link URL valido (es. https://...) prima di salvare.'
      );
      return;
    }
    const cleanTitle = editTitle.trim();
    const cleanStore = editStore.trim();
    if (!cleanTitle || !cleanStore) {
      setLinkError('Titolo e negozio / fornitore sono obbligatori.');
      return;
    }
    const validPrice = parseOptionalPriceInput(editPrice);
    const validPaidPrice =
      editStatus === 'acquistato' ? parseOptionalPriceInput(editPaidPrice) : undefined;
    const validImg =
      editImageUrl.trim() && /^https?:\/\/.+/.test(editImageUrl.trim())
        ? editImageUrl.trim().slice(0, 1000)
        : undefined;
    const combinedSpecs = joinSpecsAndInfo(editTechSpecs, editInfoText);

    const cleanEditColor = editColor.trim().slice(0, 60);
    const cleanEditSize = editSize.trim().slice(0, 60);
    const mergedEditColors =
      editAvailableColors.length > 0
        ? mergePreservedVariantOptions({
            previousOptions: editAvailableColors,
            extraOptions: [cleanEditColor || undefined],
            normalizeKey: normalizeColorOptionKey,
          })
        : undefined;
    const mergedEditSizes =
      editAvailableSizes.length > 0
        ? sortSizeOptions(
            mergePreservedVariantOptions({
              previousOptions: editAvailableSizes,
              extraOptions: [cleanEditSize || undefined],
              normalizeKey: normalizeSizeOptionKey,
            }) || []
          )
        : undefined;

    const resolvedEditFamilyWarranty = editFamilyWarranty
      ? true
      : typeof item.familyWarranty === 'boolean' ||
          isDefaultExtraFamilyProduct({
            title: cleanTitle,
            model: editModel,
            url: validUrl,
            specs: combinedSpecs,
          })
        ? false
        : undefined;

    const payload: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'> = {
      url: validUrl,
      title: cleanTitle.slice(0, 160),
      store: cleanStore.slice(0, 60),
      category: editCategory,
      status: editStatus,
      room: normalizeResearchRoom(editRoom),
      priceEur: validPrice,
      paidPriceEur: validPaidPrice,
      imageUrl: validImg,
      brand: editBrand.trim() ? editBrand.trim().slice(0, 60) : undefined,
      color: cleanEditColor || undefined,
      availableColors: mergedEditColors,
      colorImages: sanitizeColorImagesMap(editColorImages),
      size: cleanEditSize || undefined,
      availableSizes: mergedEditSizes,
      model: editModel.trim() ? editModel.trim().slice(0, 80) : undefined,
      specs: combinedSpecs || undefined,
      notes: editNotes.trim() ? editNotes.trim().slice(0, 400) : undefined,
      components: sanitizeProductComponents(editComponents),
      desiredComponents: sanitizeProductComponents(item.desiredComponents),
      peripherals: sanitizeProductPeripherals(item.peripherals),
      parentProductId:
        sanitizeParentProductId(editParentProductId) !== item.id
          ? sanitizeParentProductId(editParentProductId)
          : undefined,
      ...(typeof resolvedEditFamilyWarranty === 'boolean'
        ? { familyWarranty: resolvedEditFamilyWarranty }
        : {}),
    };

    if (isLocalDraftId(item.id)) {
      if (writesDisabled) {
        void executeSaveEdit({ item, isNewDraft: true, payload });
        return;
      }
      setPendingEditSave({
        item,
        isNewDraft: true,
        payload,
      });
      return;
    }

    if (!hasResearchPayloadChanges(item, payload)) {
      setEditingId((curr) => (curr === item.id ? null : curr));
      setLinkNotice(
        `Nessuna modifica rilevata per "${cleanTitle}": nessuna scrittura effettuata su Firestore.`
      );
      return;
    }

    if (writesDisabled) {
      void executeSaveEdit({ item, payload });
      return;
    }

    setPendingEditSave({
      item,
      payload,
    });
  }

  async function confirmSaveEdit() {
    if (!pendingEditSave || readOnly) return;
    await executeSaveEdit(pendingEditSave);
  }

  async function executeSaveEdit(targetSave: {
    item: ProductResearchRecord;
    payload: Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>;
    isNewDraft?: boolean;
    skipProductUpdate?: boolean;
    docTypeChanges?: Array<{
      docId: string;
      researchId: string;
      nextType: ArticleAttachmentType;
    }>;
  }) {
    if (readOnly) return;
    const { item, payload, isNewDraft, skipProductUpdate, docTypeChanges } = targetSave;
    setSavingEdit(true);
    setLinkError(null);
    setLinkNotice(null);
    try {
      if (isNewDraft || isLocalDraftId(item.id)) {
        const createdId = await onAddResearch(payload);
        let docStats = { downloaded: 0, linked: 0 };
        const queuedFoundDocs = (pendingDraftFoundDocs[item.id] || []).filter(
          (d) => !d.excluded
        );
        if (typeof createdId === 'string' && createdId && queuedFoundDocs.length > 0) {
          docStats = await autoAttachInspectedDocuments(
            createdId,
            payload.title,
            payload.brand || payload.store,
            queuedFoundDocs
          );
        }
        setPendingDraftItems((prev) => prev.filter((d) => d.id !== item.id));
        setPendingDraftFoundDocs((prev) => {
          if (!prev[item.id]) return prev;
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        setPendingEditSave(null);
        setEditingId((curr) => (curr === item.id ? null : curr));
        handleDiscardPendingCardEdit(item.id);
        clearOptionalOlderDocsForIds(item.id, createdId);
        const totalDocs = docStats.downloaded + docStats.linked;
        const quotaSaved = !writesDisabled && isFirestoreQuotaExceededActive();
        setFeedback(
          writesDisabled
            ? `Prodotto "${payload.title}" salvato in locale (in coda per Firestore)${
                totalDocs > 0 ? ` con ${totalDocs} ${totalDocs === 1 ? 'allegato' : 'allegati'}` : ''
              }.`
            : quotaSaved
              ? `Quota Firestore esaurita: prodotto "${payload.title}" salvato in locale${
                  totalDocs > 0 ? ` con ${totalDocs} ${totalDocs === 1 ? 'allegato' : 'allegati'}` : ''
                } (invio automatico al ripristino).`
              : `Prodotto "${payload.title}" salvato su Firestore${
                  totalDocs > 0 ? ` con ${totalDocs} ${totalDocs === 1 ? 'allegato' : 'allegati'}` : ''
                }.`
        );
        return;
      }

      const actuallyChanged = !skipProductUpdate && hasResearchPayloadChanges(item, payload);
      if (actuallyChanged) {
        await onUpdateResearch(item.id, payload);
      }
      if (docTypeChanges && docTypeChanges.length > 0 && onUpdateResearchDocumentType) {
        for (const chg of docTypeChanges) {
          await onUpdateResearchDocumentType(chg.docId, chg.researchId, chg.nextType);
        }
      }
      setPendingEditSave(null);
      setEditingId((curr) => (curr === item.id ? null : curr));
      handleDiscardPendingCardEdit(item.id);
      clearOptionalOlderDocsForIds(item.id);
      if (actuallyChanged) {
        dismissSiteRefreshDiff(item.id);
      }
      setBrokenImages((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      if (!actuallyChanged && (!docTypeChanges || docTypeChanges.length === 0)) {
        setLinkNotice(
          `Nessuna modifica rilevata per "${payload.title}": nessuna operazione effettuata.`
        );
      } else if (localSaveActive && !hasQueuedOpForResearch(item.id)) {
        setLinkNotice(
          `"${payload.title}" è tornato allo stato originale: modifiche locali annullate, nessuna operazione in coda per Firestore.`
        );
      } else {
        const quotaSaved = !writesDisabled && isFirestoreQuotaExceededActive();
        setFeedback(
          !actuallyChanged && docTypeChanges && docTypeChanges.length > 0
            ? writesDisabled
              ? `Tipologia degli allegati per "${payload.title}" salvata in locale (in coda per Firestore).`
              : quotaSaved
                ? `Quota Firestore esaurita: tipologia allegati per "${payload.title}" salvata in locale (invio automatico al ripristino).`
                : `Tipologia degli allegati per "${payload.title}" salvata su Firestore.`
            : writesDisabled
              ? `Modifiche a "${payload.title}" salvate in locale (in coda per Firestore).`
              : quotaSaved
                ? `Quota Firestore esaurita: modifiche a "${payload.title}" salvate in locale (invio automatico al ripristino).`
                : `Prodotto "${payload.title}" aggiornato e salvato su Firestore.`
        );
      }
    } catch (err) {
      setLinkError(
        err instanceof Error
          ? err.message
          : 'Errore durante il salvataggio delle modifiche.'
      );
      setPendingEditSave(null);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleRefreshFromSite(item: ProductResearchRecord): Promise<boolean> {
    if (readOnly) return false;
    setRefreshingId(item.id);
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);
    try {
      const inspected = await inspectProductLink(item.url, true);
      if (inspected.fallbackReason === 'static_hosting') {
        setLinkNotice(
          `Per aggiornare automaticamente "${item.title}" da ${inspected.store} su GitHub Pages, configura l'URL Server Backend in Impostazioni oppure usa l'app su AI Studio / server locale.`
        );
        return false;
      }
      const hasMultiColorSource =
        (item.availableColors?.length || 0) > 0 ||
        (inspected.availableColors?.length || 0) > 0;
      const nextAvailableColors = hasMultiColorSource
        ? mergePreservedVariantOptions({
            previousOptions: item.availableColors,
            liveOptions: inspected.availableColors,
            extraOptions: [item.color, inspected.color],
            normalizeKey: normalizeColorOptionKey,
          })
        : item.availableColors;

      const hasMultiSizeSource =
        (item.availableSizes?.length || 0) > 0 ||
        (inspected.availableSizes?.length || 0) > 0;
      const nextAvailableSizes = hasMultiSizeSource
        ? sortSizeOptions(
            mergePreservedVariantOptions({
              previousOptions: item.availableSizes,
              liveOptions: inspected.availableSizes,
              extraOptions: [item.size, inspected.size],
              normalizeKey: normalizeSizeOptionKey,
            }) || []
          )
        : item.availableSizes;

      const prevUnavailable =
        unavailableVariantsById[item.id] ?? readCachedUnavailableVariants(item.url);
      const missingColorsNow =
        inspected.availableColors && inspected.availableColors.length > 0
          ? computeMissingLiveOptions(
              nextAvailableColors,
              inspected.availableColors,
              normalizeColorOptionKey
            )
          : prevUnavailable?.colors || [];
      const missingSizesNow =
        inspected.availableSizes && inspected.availableSizes.length > 0
          ? computeMissingLiveOptions(
              nextAvailableSizes,
              inspected.availableSizes,
              normalizeSizeOptionKey
            )
          : prevUnavailable?.sizes || [];
      const nextUnavailableEntry = sanitizeUnavailableVariantsEntry({
        colors: missingColorsNow,
        sizes: missingSizesNow,
      });
      writeCachedUnavailableVariants(item.url, nextUnavailableEntry);
      setUnavailableVariantsById((prev) => {
        const next = { ...prev };
        if (nextUnavailableEntry) {
          next[item.id] = nextUnavailableEntry;
        } else {
          delete next[item.id];
        }
        return next;
      });

      const cachedColorImages = readCachedColorImages(item.url);
      const nextColorImages = sanitizeColorImagesMap({
        ...(cachedColorImages || {}),
        ...(lazyColorImages[item.id] || {}),
        ...(item.colorImages || {}),
        ...(inspected.colorImages || {}),
      });
      const cachedSizePrices = readCachedSizePrices(item.url);
      const mergedSizePrices = sanitizeSizePricesMap({
        ...(cachedSizePrices || {}),
        ...(lazySizePrices[item.id] || {}),
        ...(item.sizePrices || {}),
        ...(inspected.sizePrices || {}),
      });

      if (nextColorImages) {
        setLazyColorImages((prev) => ({ ...prev, [item.id]: nextColorImages }));
        writeCachedColorImages(item.url, nextColorImages);
      }
      if (mergedSizePrices) {
        setLazySizePrices((prev) => ({ ...prev, [item.id]: mergedSizePrices }));
        writeCachedSizePrices(item.url, mergedSizePrices);
      }

      const rawNextTitle = inspected.title || item.title;
      const nextStore = inspected.store || item.store;
      const nextSpecs = inspected.specs || item.specs;

      const resolvePreservedFields = (
        userBase: ProductResearchRecord
      ): Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'> => {
        const preservedColor = (userBase.color || '').trim() || undefined;
        const preservedSize = (userBase.size || '').trim() || undefined;
        const nextColor = preservedColor || inspected.color || undefined;
        const nextSize = preservedSize || inspected.size || undefined;

        let nextTitle = rawNextTitle;
        if (preservedColor) {
          nextTitle = replaceColorInTitle(
            nextTitle,
            preservedColor,
            inspected.color || userBase.color,
            nextAvailableColors
          ).slice(0, 160);
        }
        if (preservedSize) {
          nextTitle = replaceSizeInTitle(
            nextTitle,
            preservedSize,
            inspected.size || userBase.size,
            nextAvailableSizes
          ).slice(0, 160);
        }

        const variantColorImg = nextColor
          ? findColorImageUrl(nextColorImages, nextColor)
          : undefined;
        const inspectedMatchesPreservedColor =
          Boolean(preservedColor) &&
          Boolean(inspected.color) &&
          preservedColor!.toLowerCase() === inspected.color!.trim().toLowerCase();

        const nextImageUrl = preservedColor
          ? variantColorImg ||
            (inspectedMatchesPreservedColor
              ? inspected.imageUrl || userBase.imageUrl
              : userBase.imageUrl || inspected.imageUrl)
          : variantColorImg || inspected.imageUrl || userBase.imageUrl;

        const variantSizePrice = nextSize
          ? findSizePrice(mergedSizePrices, nextSize)
          : undefined;
        const inspectedMatchesPreservedSize =
          Boolean(preservedSize) &&
          Boolean(inspected.size) &&
          preservedSize!.toLowerCase().replace(/\s+/g, '') ===
            inspected.size!.trim().toLowerCase().replace(/\s+/g, '');

        const nextPriceEur = preservedSize
          ? typeof variantSizePrice === 'number'
            ? variantSizePrice
            : inspectedMatchesPreservedSize || !inspected.size
              ? inspected.priceEur ?? userBase.priceEur
              : userBase.priceEur ?? inspected.priceEur
          : typeof variantSizePrice === 'number'
            ? variantSizePrice
            : inspected.priceEur ?? userBase.priceEur;

        const nextBrand =
          normalizeBrandName(userBase.brand) ||
          inferProductBrand({
            title: nextTitle,
            url: item.url,
            store: nextStore,
            brand: inspected.brand || userBase.brand,
            specs: nextSpecs,
          });

        return {
          url: item.url,
          title: nextTitle,
          store: nextStore,
          category: userBase.category || inspected.category,
          status: userBase.status,
          room: normalizeResearchRoom(userBase.room),
          priceEur: nextPriceEur,
          paidPriceEur: userBase.status === 'acquistato' ? userBase.paidPriceEur : undefined,
          imageUrl: nextImageUrl,
          brand: nextBrand,
          color: nextColor,
          availableColors: nextAvailableColors,
          colorImages: nextColorImages,
          size: nextSize,
          availableSizes: nextAvailableSizes,
          model: inspected.model || userBase.model,
          specs: nextSpecs,
          notes: userBase.notes || inspected.notes,
          components: userBase.components,
          desiredComponents: userBase.desiredComponents,
          peripherals: userBase.peripherals,
          parentProductId: userBase.parentProductId,
          ...(typeof userBase.familyWarranty === 'boolean'
            ? { familyWarranty: userBase.familyWarranty }
            : {}),
        };
      };

      if (isLocalDraftId(item.id)) {
        const effectiveDraft = getEffectiveItem(item);
        const proposedDraftPayload = resolvePreservedFields(effectiveDraft);
        const draftChanged = hasResearchPayloadChanges(effectiveDraft, proposedDraftPayload);
        const currentQueuedDocs = pendingDraftFoundDocs[item.id] || [];
        const incomingDocs = (inspected.documents || []).slice(0, 12);
        const docsChanged =
          incomingDocs.length > 0 &&
          (incomingDocs.length !== currentQueuedDocs.length ||
            incomingDocs.some((d, idx) => d.url !== currentQueuedDocs[idx]?.url));
        if (draftChanged || docsChanged) {
          if (draftChanged) {
            setPendingDraftItems((prev) =>
              prev.map((d) =>
                d.id === item.id
                  ? {
                      ...d,
                      ...proposedDraftPayload,
                      sizePrices: mergedSizePrices ?? d.sizePrices,
                    }
                  : d
              )
            );
            handleDiscardPendingCardEdit(item.id);
          }
          if (docsChanged) {
            setPendingDraftFoundDocs((prev) => ({
              ...prev,
              [item.id]: incomingDocs,
            }));
            setOpenAttachmentsIds((prev) => ({
              ...prev,
              [item.id]: true,
            }));
          }
          setFeedback(
            docsChanged && !draftChanged
              ? `Trovati ${incomingDocs.length} ${
                  incomingDocs.length === 1 ? 'documento' : 'documenti'
                } per la bozza "${proposedDraftPayload.title}" (pronti al salvataggio).`
              : `Bozza "${proposedDraftPayload.title}" aggiornata dal sito (selezioni mantenute, ancora non salvata su Firestore).`
          );
        } else {
          setLinkNotice(
            `Nessuna modifica trovata online per la bozza "${effectiveDraft.title}".`
          );
        }
        return true;
      }

      const proposedPayload = resolvePreservedFields(item);
      const nextTitle = proposedPayload.title;
      const nextBrand = proposedPayload.brand;

      const fieldsChanged = hasResearchPayloadChanges(item, proposedPayload);
      const otherIdenticalItem = researches.find(
        (other) => other.id !== item.id && !hasResearchPayloadChanges(other, proposedPayload)
      );
      const willUpdateBase = fieldsChanged && !otherIdenticalItem;
      const olderInspectedDocs = (inspected.documents || []).filter((d) => Boolean(d.isOlderVersion));
      olderInspectedDocs.forEach((d) => {
        knownOlderDocUrlsRef.current.add(d.url.split('#')[0].toLowerCase());
      });
      const nonOlderInspectedDocs = (inspected.documents || []).filter((d) => !d.isOlderVersion);
      const hasNewDocs = hasNewInspectedDocuments(
        item.id,
        nextTitle,
        nonOlderInspectedDocs,
        true
      );

      const baseAfterRefresh: ProductResearchRecord = willUpdateBase
        ? { ...item, ...proposedPayload }
        : item;

      const preservePendingSelectionsAfterRefresh = () => {
        setPendingCardEdits((prev) => {
          const existingPending = prev[item.id];
          if (!existingPending) return prev;
          const nextEntry = { ...existingPending };
          if (nextEntry.color !== undefined) {
            const stagedColor = nextEntry.color.trim();
            if (stagedColor) {
              const stagedImg = findColorImageUrl(nextColorImages, stagedColor);
              if (stagedImg) {
                nextEntry.imageUrl = stagedImg;
              }
            }
          }
          if (nextEntry.size !== undefined) {
            const stagedSize = nextEntry.size.trim();
            if (stagedSize) {
              const stagedPrice = findSizePrice(mergedSizePrices, stagedSize);
              if (typeof stagedPrice === 'number') {
                nextEntry.priceEur = stagedPrice;
              }
            }
          }
          if (nextEntry.color !== undefined || nextEntry.size !== undefined) {
            let stagedTitle = baseAfterRefresh.title;
            const targetColor =
              nextEntry.color !== undefined ? nextEntry.color : baseAfterRefresh.color;
            const targetSize =
              nextEntry.size !== undefined ? nextEntry.size : baseAfterRefresh.size;
            if (targetColor) {
              stagedTitle = replaceColorInTitle(
                stagedTitle,
                targetColor,
                baseAfterRefresh.color,
                nextAvailableColors
              ).slice(0, 160);
            }
            if (targetSize) {
              stagedTitle = replaceSizeInTitle(
                stagedTitle,
                targetSize,
                baseAfterRefresh.size,
                nextAvailableSizes
              ).slice(0, 160);
            }
            nextEntry.title = stagedTitle;
          }
          const stillHasFields = hasPendingFieldDiff(baseAfterRefresh, nextEntry);
          const stillHasDocs = Boolean(
            nextEntry.docTypes && Object.keys(nextEntry.docTypes).length > 0
          );
          if (!stillHasFields && !stillHasDocs) {
            const copy = { ...prev };
            delete copy[item.id];
            return copy;
          }
          return { ...prev, [item.id]: nextEntry };
        });
      };

      if (olderInspectedDocs.length > 0) {
        const existingDocUrls = new Set(
          getDocumentsForResearch(researchDocuments, item.id, item.title)
            .map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase())
            .filter(Boolean)
        );
        const newOlderToStore = olderInspectedDocs.filter(
          (d) => !existingDocUrls.has(d.url.split('#')[0].toLowerCase())
        );
        if (newOlderToStore.length > 0) {
          setOptionalOlderDocsById((prev) => {
            const curr = prev[item.id] || [];
            const currUrls = new Set(curr.map((d) => d.url.split('#')[0].toLowerCase()));
            const toAppend = newOlderToStore.filter(
              (d) => !currUrls.has(d.url.split('#')[0].toLowerCase())
            );
            return toAppend.length > 0 ? { ...prev, [item.id]: [...curr, ...toAppend] } : prev;
          });
        }
      }

      const prevMissingColorKeys = new Set(
        (prevUnavailable?.colors || []).map(normalizeColorOptionKey)
      );
      const newlyMissingColors = missingColorsNow.filter(
        (c) => !prevMissingColorKeys.has(normalizeColorOptionKey(c))
      );
      const prevMissingSizeKeys = new Set(
        (prevUnavailable?.sizes || []).map(normalizeSizeOptionKey)
      );
      const newlyMissingSizes = missingSizesNow.filter(
        (s) => !prevMissingSizeKeys.has(normalizeSizeOptionKey(s))
      );
      const specsDiff = diffResearchSpecs(item.specs, proposedPayload.specs);
      const colorListDiff = diffVariantOptionLists(
        item.availableColors,
        proposedPayload.availableColors,
        'color'
      );
      const sizeListDiff = diffVariantOptionLists(
        item.availableSizes,
        proposedPayload.availableSizes,
        'size'
      );

      if (
        (!fieldsChanged || Boolean(otherIdenticalItem)) &&
        !hasNewDocs &&
        newlyMissingColors.length === 0 &&
        newlyMissingSizes.length === 0
      ) {
        preservePendingSelectionsAfterRefresh();
        dismissSiteRefreshDiff(item.id);
        setBrokenImages((prev) => {
          if (!prev[item.id]) return prev;
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        setLinkNotice(
          otherIdenticalItem
            ? `Nessuna riscrittura effettuata: i dati trovati online coincidono già con l'articolo "${otherIdenticalItem.title}" già presente (0 operazioni Firestore).`
            : `Nessuna modifica online per "${item.title}": i dati sul sito coincidono già con la scheda salvata (0 operazioni Firestore).`
        );
        return true;
      }

      if (willUpdateBase) {
        await onUpdateResearch(item.id, proposedPayload);
      }
      preservePendingSelectionsAfterRefresh();

      let docStats = { downloaded: 0, linked: 0 };
      if (hasNewDocs && nonOlderInspectedDocs.length > 0) {
        docStats = await autoAttachInspectedDocuments(
          item.id,
          nextTitle,
          nextBrand || nextStore,
          nonOlderInspectedDocs,
          { upgradeLinkOnly: true }
        );
      }

      setBrokenImages((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      const totalDocs = docStats.downloaded + docStats.linked;
      if (totalDocs > 0) {
        setOpenAttachmentsIds((prev) => ({ ...prev, [item.id]: true }));
      }

      const nextSiteDiff: ResearchSiteRefreshDiff = {
        refreshedAt: Date.now(),
        addedTechSpecs: specsDiff.addedTechSpecs,
        modifiedTechSpecs: specsDiff.modifiedTechSpecs,
        removedTechSpecs: specsDiff.removedTechSpecs,
        addedBullets: specsDiff.addedBullets,
        removedBullets: specsDiff.removedBullets,
        addedColors: colorListDiff.added,
        removedColors:
          newlyMissingColors.length > 0 ? newlyMissingColors : colorListDiff.removed,
        addedSizes: sizeListDiff.added,
        removedSizes: newlyMissingSizes.length > 0 ? newlyMissingSizes : sizeListDiff.removed,
        priceChange:
          normalizeMoneyForCompare(item.priceEur) !==
          normalizeMoneyForCompare(proposedPayload.priceEur)
            ? { prev: item.priceEur, next: proposedPayload.priceEur }
            : undefined,
        titleChanged: item.title.trim() !== proposedPayload.title.trim(),
        modelChanged: (item.model || '').trim() !== (proposedPayload.model || '').trim(),
        imageChanged: (item.imageUrl || '').trim() !== (proposedPayload.imageUrl || '').trim(),
        addedDocsCount: totalDocs > 0 ? totalDocs : undefined,
      };
      const hasAnyStructuredSiteDiff =
        nextSiteDiff.addedTechSpecs.length > 0 ||
        nextSiteDiff.modifiedTechSpecs.length > 0 ||
        nextSiteDiff.removedTechSpecs.length > 0 ||
        nextSiteDiff.addedBullets.length > 0 ||
        nextSiteDiff.removedBullets.length > 0 ||
        nextSiteDiff.addedColors.length > 0 ||
        nextSiteDiff.removedColors.length > 0 ||
        nextSiteDiff.addedSizes.length > 0 ||
        nextSiteDiff.removedSizes.length > 0 ||
        Boolean(nextSiteDiff.priceChange) ||
        Boolean(nextSiteDiff.titleChanged) ||
        Boolean(nextSiteDiff.modelChanged) ||
        Boolean(nextSiteDiff.imageChanged) ||
        Boolean(nextSiteDiff.addedDocsCount);
      if (hasAnyStructuredSiteDiff) {
        setSiteRefreshDiffById((prev) => {
          const updated = { ...prev, [item.id]: nextSiteDiff };
          writeSiteRefreshDiffMap(updated);
          return updated;
        });
      }

      if (
        inspected.blockedBySite &&
        inspected.extractedFrom !== 'page-meta' &&
        totalDocs === 0 &&
        !inspected.imageUrl
      ) {
        setLinkNotice(
          `Scheda "${nextTitle || item.title}" aggiornata dai dati del link, ma ${
            inspected.store || item.store
          } blocca l'accesso automatico (anti-bot)${
            inspected.aiKeyMissing ? ' e la ricerca online AI non è attiva su questo server' : ''
          }: eventuali foto, prezzi o documenti vanno inseriti manualmente.`
        );
      } else if (
        !willUpdateBase &&
        totalDocs === 0 &&
        newlyMissingColors.length === 0 &&
        newlyMissingSizes.length === 0
      ) {
        setLinkNotice(
          `Nessuna modifica online per "${nextTitle || item.title}": i link esterni già presenti non sono ancora scaricabili automaticamente (0 operazioni Firestore).`
        );
      } else {
        const docSummaryParts = [
          docStats.downloaded > 0
            ? `${docStats.downloaded} ${
                docStats.downloaded === 1 ? 'allegato scaricato' : 'allegati scaricati'
              }`
            : '',
          docStats.linked > 0 ? `${docStats.linked} link aggiunti` : '',
        ].filter(Boolean);
        const diffSummaryParts = [
          specsDiff.modifiedTechSpecs.length > 0
            ? `${specsDiff.modifiedTechSpecs.length} spec. aggiornate`
            : '',
          specsDiff.addedTechSpecs.length > 0
            ? `${specsDiff.addedTechSpecs.length} spec. aggiunte`
            : '',
          specsDiff.removedTechSpecs.length > 0
            ? `${specsDiff.removedTechSpecs.length} spec. rimosse`
            : '',
          specsDiff.addedBullets.length > 0
            ? `${specsDiff.addedBullets.length} info aggiunte`
            : '',
          specsDiff.removedBullets.length > 0
            ? `${specsDiff.removedBullets.length} info rimosse`
            : '',
          colorListDiff.added.length > 0
            ? `${colorListDiff.added.length} colori aggiunti`
            : '',
          newlyMissingColors.length > 0
            ? `${newlyMissingColors.length} colori non più sul sito`
            : '',
          sizeListDiff.added.length > 0
            ? `${sizeListDiff.added.length} taglie aggiunte`
            : '',
          newlyMissingSizes.length > 0
            ? `${newlyMissingSizes.length} taglie non più sul sito`
            : '',
        ].filter(Boolean);
        const preservedMissingLabels = [
          ...(nextUnavailableEntry?.sizes || []),
          ...(nextUnavailableEntry?.colors || []),
        ];
        const preservedMissingText =
          preservedMissingLabels.length > 0
            ? ` · Mantenute anche le opzioni non più sul sito: ${preservedMissingLabels.join(', ')}.`
            : '';
        setFeedback(
          willUpdateBase
            ? `Scheda "${nextTitle || item.title}" aggiornata dal sito${
                diffSummaryParts.length > 0 ? ` (${diffSummaryParts.join(', ')})` : ''
              }${
                docSummaryParts.length > 0 ? ` · ${docSummaryParts.join(', ')}` : ''
              } e ${
                writesDisabled
                  ? 'salvata in locale in coda per Firestore'
                  : 'salvata su Firestore'
              } (selezioni utente mantenute).${preservedMissingText}`
            : newlyMissingColors.length > 0 || newlyMissingSizes.length > 0
              ? `Aggiornate le disponibilità dal sito per "${nextTitle || item.title}"${
                  diffSummaryParts.length > 0 ? ` (${diffSummaryParts.join(', ')})` : ''
                }.${preservedMissingText}`
              : `Aggiunti solo i nuovi allegati (${docSummaryParts.join(', ')}) a "${
                  nextTitle || item.title
                }" senza riscrivere la scheda.${preservedMissingText}`
        );
      }
      return true;
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Non è stato possibile aggiornare i dati dal link.'
      );
      return false;
    } finally {
      setRefreshingId(null);
    }
  }

  function buildPreservedUpdatePayload(
    item: ProductResearchRecord,
    overrides: Partial<Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'>>
  ): Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'> {
    const next = {
      url: item.url,
      title: item.title,
      store: item.store,
      category: item.category,
      status: item.status,
      room: normalizeResearchRoom(item.room),
      priceEur: item.priceEur,
      paidPriceEur: item.status === 'acquistato' ? item.paidPriceEur : undefined,
      imageUrl: item.imageUrl,
      brand: item.brand,
      color: item.color,
      availableColors: item.availableColors,
      colorImages: item.colorImages,
      size: item.size,
      availableSizes: item.availableSizes,
      model: item.model,
      specs: item.specs,
      notes: item.notes,
      components: item.components,
      desiredComponents: item.desiredComponents,
      peripherals: item.peripherals,
      parentProductId: item.parentProductId,
      familyWarranty: item.familyWarranty,
      ...overrides,
    };
    if (next.status !== 'acquistato') {
      next.paidPriceEur = undefined;
    }
    return next;
  }

  function getEffectiveItem(item: ProductResearchRecord): ProductResearchRecord {
    const pending = pendingCardEdits[item.id];
    const resolvedColorImages =
      pending?.colorImages ||
      item.colorImages ||
      lazyColorImages[item.id] ||
      readCachedColorImages(item.url);
    const resolvedSizePrices =
      pending?.sizePrices ||
      item.sizePrices ||
      lazySizePrices[item.id] ||
      readCachedSizePrices(item.url);
    const hasStalePaid = item.status !== 'acquistato' && typeof item.paidPriceEur === 'number';
    if (!pending && !resolvedColorImages && !resolvedSizePrices && !hasStalePaid) return item;
    const effectiveStatus = pending?.status !== undefined ? pending.status : item.status;
    return {
      ...item,
      title: pending?.title !== undefined ? pending.title : item.title,
      color: pending?.color !== undefined ? pending.color : item.color,
      imageUrl: pending?.imageUrl !== undefined ? pending.imageUrl : item.imageUrl,
      colorImages: resolvedColorImages,
      size: pending?.size !== undefined ? pending.size : item.size,
      priceEur:
        pending?.priceEur !== undefined
          ? pending.priceEur === null
            ? undefined
            : pending.priceEur
          : item.priceEur,
      sizePrices: resolvedSizePrices,
      room:
        pending?.room !== undefined
          ? normalizeResearchRoom(pending.room || undefined)
          : item.room,
      status: effectiveStatus,
      paidPriceEur:
        effectiveStatus !== 'acquistato'
          ? undefined
          : pending?.paidPriceEur !== undefined
            ? pending.paidPriceEur === null
              ? undefined
              : pending.paidPriceEur
            : item.paidPriceEur,
      familyWarranty:
        pending?.familyWarranty !== undefined ? pending.familyWarranty : item.familyWarranty,
    };
  }

  function hasPendingFieldDiff(
    item: ProductResearchRecord,
    merged: {
      title?: string;
      color?: string;
      imageUrl?: string;
      size?: string;
      priceEur?: number | null;
      room?: string | null;
      status?: ProductResearchStatus;
      paidPriceEur?: number | null;
      familyWarranty?: boolean;
    }
  ): boolean {
    const nextTitle = merged.title !== undefined ? merged.title : item.title;
    const nextColor = merged.color !== undefined ? merged.color : item.color;
    const nextImageUrl = merged.imageUrl !== undefined ? merged.imageUrl : item.imageUrl;
    const nextSize = merged.size !== undefined ? merged.size : item.size;
    const nextPrice =
      merged.priceEur !== undefined
        ? merged.priceEur === null
          ? undefined
          : merged.priceEur
        : item.priceEur;
    const nextRoom =
      merged.room !== undefined
        ? normalizeResearchRoom(merged.room || undefined)
        : normalizeResearchRoom(item.room);
    const nextStatus = merged.status !== undefined ? merged.status : item.status;
    const nextPaid =
      nextStatus !== 'acquistato'
        ? undefined
        : merged.paidPriceEur !== undefined
          ? merged.paidPriceEur === null
            ? undefined
            : merged.paidPriceEur
          : item.paidPriceEur;
    const nextFamilyWarranty =
      merged.familyWarranty !== undefined
        ? merged.familyWarranty
        : resolveEffectiveFamilyWarranty(item);

    return !(
      nextTitle === item.title &&
      nextColor === item.color &&
      nextImageUrl === item.imageUrl &&
      nextSize === item.size &&
      nextPrice === item.priceEur &&
      nextRoom === normalizeResearchRoom(item.room) &&
      nextStatus === item.status &&
      nextPaid === item.paidPriceEur &&
      nextFamilyWarranty === resolveEffectiveFamilyWarranty(item)
    );
  }

  function stageCardEdit(
    item: ProductResearchRecord,
    patch: {
      title?: string;
      color?: string;
      imageUrl?: string;
      colorImages?: Record<string, string>;
      size?: string;
      priceEur?: number | null;
      sizePrices?: Record<string, number>;
      room?: string | null;
      status?: ProductResearchStatus;
      paidPriceEur?: number | null;
      familyWarranty?: boolean;
    }
  ) {
    setFeedback(null);
    setLinkError(null);
    setPendingCardEdits((prev) => {
      const merged = { ...(prev[item.id] || {}), ...patch };
      const nextStatus = merged.status !== undefined ? merged.status : item.status;
      if (nextStatus !== 'acquistato') {
        merged.paidPriceEur = item.paidPriceEur !== undefined ? null : undefined;
      }

      const fieldsChanged = hasPendingFieldDiff(item, merged);
      const hasDocTypeChanges = Boolean(merged.docTypes && Object.keys(merged.docTypes).length > 0);

      if (!fieldsChanged && !hasDocTypeChanges) {
        if (!prev[item.id]) return prev;
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }

      return { ...prev, [item.id]: merged };
    });
  }

  function applyQuickCardPatch(
    item: ProductResearchRecord,
    patch: {
      title?: string;
      color?: string;
      imageUrl?: string;
      colorImages?: Record<string, string>;
      size?: string;
      priceEur?: number | null;
      sizePrices?: Record<string, number>;
      room?: string | null;
      status?: ProductResearchStatus;
      paidPriceEur?: number | null;
      familyWarranty?: boolean;
    }
  ): Omit<ProductResearchRecord, 'id' | 'ownerId' | 'createdAtMs'> | null {
    if (writesDisabled && !isLocalDraftId(item.id)) {
      setFeedback(null);
      setLinkError(null);
      const nextPayload = buildPreservedUpdatePayload(item, {
        ...(patch.title !== undefined ? { title: patch.title } : {}),
        ...(patch.color !== undefined ? { color: patch.color } : {}),
        ...(patch.imageUrl !== undefined ? { imageUrl: patch.imageUrl } : {}),
        ...(patch.colorImages !== undefined ? { colorImages: patch.colorImages } : {}),
        ...(patch.size !== undefined ? { size: patch.size } : {}),
        ...(patch.priceEur !== undefined
          ? { priceEur: patch.priceEur === null ? undefined : patch.priceEur }
          : {}),
        ...(patch.sizePrices !== undefined ? { sizePrices: patch.sizePrices } : {}),
        ...(patch.room !== undefined
          ? { room: normalizeResearchRoom(patch.room || undefined) }
          : {}),
        ...(patch.status !== undefined ? { status: patch.status } : {}),
        ...(patch.paidPriceEur !== undefined
          ? {
              paidPriceEur:
                patch.paidPriceEur === null ? undefined : patch.paidPriceEur,
            }
          : {}),
        ...(patch.familyWarranty !== undefined ? { familyWarranty: patch.familyWarranty } : {}),
      });
      void onUpdateResearch(item.id, nextPayload);
      return nextPayload;
    }
    stageCardEdit(item, patch);
    return null;
  }

  function collectPendingDocTypeChanges(item: ProductResearchRecord) {
    const pendingDocTypes = pendingCardEdits[item.id]?.docTypes;
    if (!pendingDocTypes) return [];
    const itemDocsList = getDocumentsForResearch(researchDocuments, item.id, item.title);
    const changes: Array<{
      docId: string;
      researchId: string;
      nextType: ArticleAttachmentType;
    }> = [];
    for (const [docId, nextType] of Object.entries(pendingDocTypes)) {
      const docObj = itemDocsList.find((d) => d.id === docId);
      if (!docObj) continue;
      const parsedRef = parseResearchDocumentRef(docObj.referenceCode);
      const savedType = parsedRef?.docType || 'altro';
      if (savedType !== nextType) {
        changes.push({
          docId,
          researchId: parsedRef?.researchId || item.id,
          nextType,
        });
      }
    }
    return changes;
  }

  function handleDiscardPendingCardEdit(itemId: string) {
    setPendingCardEdits((prev) => {
      if (!prev[itemId]) return prev;
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    if (inlinePaidEditId === itemId) {
      setInlinePaidEditId(null);
      setInlinePaidValue('');
    }
  }

  function handleDiscardLocalDraft(draftId: string) {
    setPendingDraftItems((prev) => prev.filter((d) => d.id !== draftId));
    setPendingDraftFoundDocs((prev) => {
      if (!prev[draftId]) return prev;
      const next = { ...prev };
      delete next[draftId];
      return next;
    });
    setOpenAttachmentsIds((prev) => {
      if (!prev[draftId]) return prev;
      const next = { ...prev };
      delete next[draftId];
      return next;
    });
    if (editingId === draftId) {
      setEditingId(null);
    }
    handleDiscardPendingCardEdit(draftId);
    setFeedback('Bozza rimossa dalla pagina (nessuna operazione su Firestore).');
  }

  function requestCommitLocalDraft(item: ProductResearchRecord) {
    if (readOnly) return;
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);
    const effective = getEffectiveItem(item);
    setPendingEditSave({
      item,
      isNewDraft: true,
      payload: buildPreservedUpdatePayload(item, {
        title: effective.title,
        color: effective.color,
        imageUrl: effective.imageUrl,
        colorImages: effective.colorImages,
        size: effective.size,
        priceEur: effective.priceEur,
        room: normalizeResearchRoom(effective.room),
        status: effective.status,
        paidPriceEur: effective.paidPriceEur,
        familyWarranty: effective.familyWarranty,
      }),
    });
  }

  function requestCommitPendingCardEdit(item: ProductResearchRecord) {
    if (readOnly) return;
    if (isLocalDraftId(item.id)) {
      requestCommitLocalDraft(item);
      return;
    }
    const pending = pendingCardEdits[item.id];
    if (!pending) return;
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);
    const effective = getEffectiveItem(item);
    const fieldsChanged = hasPendingFieldDiff(item, pending);
    const docTypeChanges = collectPendingDocTypeChanges(item);
    if (!fieldsChanged && docTypeChanges.length === 0) {
      handleDiscardPendingCardEdit(item.id);
      return;
    }
    setPendingEditSave({
      item,
      skipProductUpdate: !fieldsChanged,
      docTypeChanges,
      payload: buildPreservedUpdatePayload(item, {
        title: effective.title,
        color: effective.color,
        imageUrl: effective.imageUrl,
        colorImages: effective.colorImages,
        size: effective.size,
        priceEur: effective.priceEur,
        room: normalizeResearchRoom(effective.room),
        status: effective.status,
        paidPriceEur: effective.paidPriceEur,
        familyWarranty: effective.familyWarranty,
      }),
    });
  }

  async function handleCommitPendingCardEdit(item: ProductResearchRecord) {
    if (readOnly) return;
    const pending = pendingCardEdits[item.id];
    if (!pending) return;
    const effective = getEffectiveItem(item);
    const fieldsChanged = hasPendingFieldDiff(item, pending);
    const docTypeChanges = collectPendingDocTypeChanges(item);
    setSavingPendingId(item.id);
    setLinkError(null);
    try {
      if (fieldsChanged) {
        await onUpdateResearch(
          item.id,
          buildPreservedUpdatePayload(item, {
            title: effective.title,
            color: effective.color,
            imageUrl: effective.imageUrl,
            colorImages: effective.colorImages,
            size: effective.size,
            priceEur: effective.priceEur,
            room: normalizeResearchRoom(effective.room),
            status: effective.status,
            paidPriceEur: effective.paidPriceEur,
            familyWarranty: effective.familyWarranty,
          })
        );
      }
      if (docTypeChanges.length > 0 && onUpdateResearchDocumentType) {
        for (const chg of docTypeChanges) {
          await onUpdateResearchDocumentType(chg.docId, chg.researchId, chg.nextType);
        }
      }
      setPendingCardEdits((prev) => {
        if (!prev[item.id]) return prev;
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
      clearOptionalOlderDocsForIds(item.id);
      if (localSaveActive && !hasQueuedOpForResearch(item.id)) {
        setLinkNotice(
          `"${effective.title}" è tornato allo stato originale: modifiche locali annullate, nessuna operazione in coda per Firestore.`
        );
      } else {
        const quotaSaved = !writesDisabled && isFirestoreQuotaExceededActive();
        setFeedback(
          writesDisabled
            ? `Modifiche a "${effective.title}" salvate in locale (in coda per Firestore).`
            : quotaSaved
              ? `Quota Firestore esaurita: modifiche a "${effective.title}" salvate in locale (invio automatico al ripristino).`
              : `Modifiche a "${effective.title}" salvate su Firestore.`
        );
      }
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Errore durante il salvataggio delle modifiche.'
      );
    } finally {
      setSavingPendingId(null);
    }
  }

  function handleQuickStatusChange(
    item: ProductResearchRecord,
    nextStatus: ProductResearchStatus
  ) {
    if (readOnly) return;
    if (nextStatus !== 'acquistato' && inlinePaidEditId === item.id) {
      setInlinePaidEditId(null);
      setInlinePaidValue('');
    }
    applyQuickCardPatch(item, {
      status: nextStatus,
      ...(nextStatus !== 'acquistato' ? { paidPriceEur: null } : {}),
    });
  }

  function handleQuickRoomChange(item: ProductResearchRecord, nextRoomRaw: string) {
    if (readOnly) return;
    const normalized = normalizeResearchRoom(nextRoomRaw);
    applyQuickCardPatch(item, { room: normalized ?? null });
  }

  function handleQuickExtraFamilyToggle(item: ProductResearchRecord) {
    if (readOnly) return;
    const curr = resolveEffectiveFamilyWarranty(getEffectiveItem(item));
    applyQuickCardPatch(item, { familyWarranty: !curr });
  }

  function handleQuickColorSelect(item: ProductResearchRecord, nextColor: string) {
    if (readOnly) return;
    latestQuickColorRef.current[item.id] = nextColor;
    const effective = getEffectiveItem(item);
    const mergedColorChoices = mergePreservedVariantOptions({
      previousOptions: effective.availableColors || item.availableColors,
      extraOptions: [effective.color, item.color, nextColor],
      normalizeKey: normalizeColorOptionKey,
    });
    const nextTitle = replaceColorInTitle(
      effective.title,
      nextColor,
      effective.color,
      mergedColorChoices
    ).slice(0, 160);
    const knownColorImages =
      effective.colorImages ||
      lazyColorImages[item.id] ||
      readCachedColorImages(item.url);
    const nextVariantImg = findColorImageUrl(knownColorImages, nextColor);
    if (nextVariantImg) {
      setBrokenImages((prev) => {
        if (!prev[item.id]) return prev;
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
    const immediatePayload = applyQuickCardPatch(item, {
      color: nextColor,
      title: nextTitle,
      ...(nextVariantImg ? { imageUrl: nextVariantImg } : {}),
    });

    if (
      (!knownColorImages || Object.keys(knownColorImages).length === 0) &&
      /^https?:\/\/.+/.test(item.url)
    ) {
      if (isBackendApiUnavailable()) {
        setLinkNotice(
          `Le foto dei singoli colori per "${item.title}" non sono ancora salvate su Firestore. Seleziona un colore o usa "Aggiorna dal sito" una volta dall'app AI Studio per sincronizzarle anche su questo browser.`
        );
        return;
      }
      if (!lazyInspectingIdsRef.current.has(item.id)) {
        lazyInspectingIdsRef.current.add(item.id);
        void inspectProductLink(item.url)
          .then(async (inspected) => {
            if (inspected.sizePrices && Object.keys(inspected.sizePrices).length > 0) {
              setLazySizePrices((prev) => ({
                ...prev,
                [item.id]: { ...(prev[item.id] || {}), ...inspected.sizePrices! },
              }));
              writeCachedSizePrices(item.url, inspected.sizePrices);
            }
            if (!inspected.colorImages || Object.keys(inspected.colorImages).length === 0) return;
            setLazyColorImages((prev) => ({
              ...prev,
              [item.id]: { ...(prev[item.id] || {}), ...inspected.colorImages! },
            }));
            writeCachedColorImages(item.url, inspected.colorImages);
            const targetColor = latestQuickColorRef.current[item.id] || nextColor;
            const fetchedVariantImg = findColorImageUrl(inspected.colorImages, targetColor);
            if (fetchedVariantImg) {
              setBrokenImages((prev) => {
                if (!prev[item.id]) return prev;
                const copy = { ...prev };
                delete copy[item.id];
                return copy;
              });
            }
            if (writesDisabled && !isLocalDraftId(item.id) && immediatePayload) {
              if (targetColor === nextColor) {
                void onUpdateResearch(item.id, {
                  ...immediatePayload,
                  colorImages: inspected.colorImages,
                  ...(fetchedVariantImg ? { imageUrl: fetchedVariantImg } : {}),
                });
              }
              return;
            }
            setPendingCardEdits((prev) => {
              if (!prev[item.id]) return prev;
              return {
                ...prev,
                [item.id]: {
                  ...prev[item.id],
                  colorImages: inspected.colorImages,
                  ...(fetchedVariantImg ? { imageUrl: fetchedVariantImg } : {}),
                },
              };
            });
          })
          .catch(() => {
            // ignore lazy variant image lookup failures
          })
          .finally(() => {
            lazyInspectingIdsRef.current.delete(item.id);
          });
      }
    }
  }

  function handleQuickSizeSelect(item: ProductResearchRecord, nextSize: string) {
    if (readOnly) return;
    latestQuickSizeRef.current[item.id] = nextSize;
    const effective = getEffectiveItem(item);
    const mergedSizeChoices = mergePreservedVariantOptions({
      previousOptions: effective.availableSizes || item.availableSizes,
      extraOptions: [effective.size, item.size, nextSize],
      normalizeKey: normalizeSizeOptionKey,
    });
    const nextTitle = replaceSizeInTitle(
      effective.title,
      nextSize,
      effective.size,
      mergedSizeChoices
    ).slice(0, 160);
    const knownSizePrices =
      effective.sizePrices || lazySizePrices[item.id] || readCachedSizePrices(item.url);
    const nextVariantPrice = findSizePrice(knownSizePrices, nextSize);

    const immediatePayload = applyQuickCardPatch(item, {
      size: nextSize,
      title: nextTitle,
      ...(typeof nextVariantPrice === 'number' ? { priceEur: nextVariantPrice } : {}),
    });

    if (
      (!knownSizePrices || Object.keys(knownSizePrices).length === 0) &&
      /^https?:\/\/.+/.test(item.url)
    ) {
      if (isBackendApiUnavailable()) {
        setLinkNotice(
          `I prezzi delle singole taglie per "${item.title}" non sono ancora salvati su Firestore. Usa "Aggiorna dal sito" una volta dall'app AI Studio per sincronizzarli anche su questo browser.`
        );
        return;
      }
      if (!lazyInspectingIdsRef.current.has(item.id)) {
        lazyInspectingIdsRef.current.add(item.id);
        setLazySizePriceLoadingIds((prev) => ({ ...prev, [item.id]: true }));
        void inspectProductLink(item.url)
          .then(async (inspected) => {
            if (inspected.colorImages && Object.keys(inspected.colorImages).length > 0) {
              setLazyColorImages((prev) => ({
                ...prev,
                [item.id]: { ...(prev[item.id] || {}), ...inspected.colorImages! },
              }));
              writeCachedColorImages(item.url, inspected.colorImages);
            }
            if (!inspected.sizePrices || Object.keys(inspected.sizePrices).length === 0) return;
            setLazySizePrices((prev) => ({
              ...prev,
              [item.id]: { ...(prev[item.id] || {}), ...inspected.sizePrices! },
            }));
            writeCachedSizePrices(item.url, inspected.sizePrices);
            const targetSize = latestQuickSizeRef.current[item.id] || nextSize;
            const fetchedPrice = findSizePrice(inspected.sizePrices, targetSize);
            if (writesDisabled && !isLocalDraftId(item.id) && immediatePayload) {
              if (targetSize === nextSize) {
                void onUpdateResearch(item.id, {
                  ...immediatePayload,
                  sizePrices: {
                    ...(immediatePayload.sizePrices || item.sizePrices || {}),
                    ...inspected.sizePrices,
                  },
                  ...(typeof fetchedPrice === 'number' ? { priceEur: fetchedPrice } : {}),
                });
              }
              return;
            }
            setPendingCardEdits((prev) => {
              if (!prev[item.id]) return prev;
              return {
                ...prev,
                [item.id]: {
                  ...prev[item.id],
                  sizePrices: {
                    ...(prev[item.id].sizePrices || item.sizePrices || {}),
                    ...inspected.sizePrices,
                  },
                  ...(typeof fetchedPrice === 'number' ? { priceEur: fetchedPrice } : {}),
                },
              };
            });
          })
          .catch(() => {
            // ignore lazy variant price lookup failures
          })
          .finally(() => {
            lazyInspectingIdsRef.current.delete(item.id);
            setLazySizePriceLoadingIds((prev) => {
              if (!prev[item.id]) return prev;
              const copy = { ...prev };
              delete copy[item.id];
              return copy;
            });
          });
      }
    }
  }

  function handleSaveInlinePaidPrice(item: ProductResearchRecord) {
    if (readOnly || getEffectiveItem(item).status !== 'acquistato') return;
    const validPaid = parseOptionalPriceInput(inlinePaidValue);
    applyQuickCardPatch(item, { paidPriceEur: validPaid ?? null });
    setInlinePaidEditId(null);
    setInlinePaidValue('');
  }

  function handleChangeViewMode(mode: ResearchViewMode) {
    setViewMode(mode);
    try {
      window.localStorage.setItem(VIEW_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage errors
    }
    updateAppSettings({ researchesViewMode: mode });
  }

  function handleToggleGroupByRoom() {
    setGroupByRoom((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(GROUP_BY_ROOM_STORAGE_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      updateAppSettings({ researchesGroupByRoom: next });
      return next;
    });
  }

  function triggerCardFileUpload(
    item: ProductResearchRecord,
    overrideDocType?: ArticleAttachmentType,
    replaceLinkDoc?: HomeDocumentRecord
  ) {
    if (readOnly) return;
    if (isLocalDraftId(item.id)) {
      setLinkNotice(
        'Salva prima il prodotto su Firestore con "Salva modifiche" per poter allegare file.'
      );
      return;
    }
    uploadTargetItemRef.current = item;
    uploadTargetDocTypeRef.current = overrideDocType || null;
    replaceLinkDocTargetRef.current = replaceLinkDoc || null;
    cardFileInputRef.current?.click();
  }

  async function handleCardFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    const rawFile = event.target.files?.[0];
    event.target.value = '';
    const targetItem = uploadTargetItemRef.current;
    const overrideDocType = uploadTargetDocTypeRef.current;
    const replaceLinkDoc = replaceLinkDocTargetRef.current;
    uploadTargetItemRef.current = null;
    uploadTargetDocTypeRef.current = null;
    replaceLinkDocTargetRef.current = null;
    if (!rawFile || !targetItem || readOnly) return;

    const docType =
      overrideDocType || cardAttachType[targetItem.id] || 'scontrino_fattura';
    const isPdf = rawFile.type === 'application/pdf' || /\.pdf$/i.test(rawFile.name);
    const canTrim =
      isPdf &&
      (docType === 'manuale' ||
        docType === 'altro' ||
        /(?:manual|istruzion|guida|libretto|uso|manutenzione|montagg)/i.test(rawFile.name));
    const preLimit = canTrim ? 24_000_000 : MAX_CLOUD_FILE_BYTES;
    if (rawFile.size > preLimit) {
      setLinkError(
        `Il file "${rawFile.name}" supera il limite di ${Math.floor(preLimit / 1_000_000)} MB su Firestore.`
      );
      return;
    }

    const typeLabel = getAttachmentTypeMeta(docType).label;
    const baseName = rawFile.name.replace(/\.[^.]+$/, '').slice(0, 36);
    const docTitle = replaceLinkDoc?.title
      ? replaceLinkDoc.title.slice(0, 80)
      : `${targetItem.title.slice(0, 36)} · ${baseName || typeLabel}`.slice(0, 80);
    setUploadingResearchId(targetItem.id);
    setLinkError(null);
    try {
      let fileToUpload = rawFile;
      let trimmedNote = '';
      if (canTrim) {
        const preTrim = await autoTrimMultilingualManualPdf(rawFile);
        if (preTrim.trimmed && preTrim.extract) {
          fileToUpload = preTrim.file;
          trimmedNote = ` (ridotto a solo IT: ${formatFileSize(preTrim.extract.originalSize)} → ${formatFileSize(preTrim.extract.newSize)})`;
        }
      }
      if (fileToUpload.size > MAX_CLOUD_FILE_BYTES) {
        throw new Error(
          `Il file "${fileToUpload.name}" supera il limite di ${Math.floor(MAX_CLOUD_FILE_BYTES / 1_000_000)} MB su Firestore.`
        );
      }

      await onUploadResearchDocument(
        targetItem.id,
        docType,
        docTitle,
        replaceLinkDoc?.provider || targetItem.brand || targetItem.store,
        fileToUpload,
        replaceLinkDoc?.cloudUrl,
        replaceLinkDoc ? { replacesDocId: replaceLinkDoc.id } : undefined
      );
      if (replaceLinkDoc) {
        try {
          await onDeleteResearchDocument(replaceLinkDoc.id);
        } catch {
          // ignore cleanup failure if replacement succeeded
        }
      }
      setOpenAttachmentsIds((prev) => ({ ...prev, [targetItem.id]: true }));
      const quotaSaved = !writesDisabled && isFirestoreQuotaExceededActive();
      setFeedback(
        replaceLinkDoc
          ? `File "${fileToUpload.name}" salvato nell'archivio al posto del link diretto${trimmedNote}.`
          : writesDisabled
            ? `File "${fileToUpload.name}" allegato a "${targetItem.title}" in locale (in coda per Firestore)${trimmedNote}.`
            : quotaSaved
              ? `Quota Firestore esaurita: file "${fileToUpload.name}" salvato in locale per "${targetItem.title}" (invio automatico al ripristino)${trimmedNote}.`
              : `File "${fileToUpload.name}" allegato a "${targetItem.title}" su Firestore${trimmedNote}.`
      );
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Errore durante il caricamento dell’allegato.'
      );
    } finally {
      setUploadingResearchId(null);
    }
  }

  async function handleCardAttachLink(item: ProductResearchRecord) {
    if (readOnly) return;
    if (isLocalDraftId(item.id)) {
      setLinkNotice('Salva prima il prodotto su Firestore con "Salva modifiche" per poter allegare link.');
      return;
    }
    const rawInput = (cardAttachLinkUrl[item.id] || '').trim();
    const validUrl = normalizeUrlInput(rawInput);
    if (!validUrl) {
      setLinkError('Inserisci un URL valido (es. https://...) da allegare al prodotto.');
      return;
    }

    const docType = cardAttachType[item.id] || 'manuale';
    const typeLabel = getAttachmentTypeMeta(docType).label;
    setUploadingResearchId(item.id);
    setLinkError(null);
    setLinkNotice(null);

    try {
      let binaryUploaded = false;
      let manualReason = '';
      const allowLarge = docType === 'manuale' || docType === 'altro';
      const fetchDocApiUrl = resolveApiUrl('/api/researches/fetch-document');
      try {
        const dlResp = fetchDocApiUrl
          ? await fetchWithTimeout(
              fetchDocApiUrl,
              {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  url: validUrl,
                  title: item.title,
                  allowLargePdf: allowLarge,
                }),
              },
              28_000
            )
          : await fetchWithTimeout(validUrl, { method: 'GET', mode: 'cors' }, 10_000);
        const dlCt = (dlResp.headers.get('content-type') || '').toLowerCase();
        if (dlResp.ok && !dlCt.includes('application/json') && !dlCt.includes('text/html')) {
          const blob = await dlResp.blob();
          const preLimit =
            allowLarge && dlCt.includes('pdf') ? 24_000_000 : MAX_CLOUD_FILE_BYTES;
          if (blob.size > preLimit) {
            manualReason = 'too_large';
          } else if (blob.size > 0) {
            const rawHeaderName =
              dlResp.headers.get('x-document-filename') ||
              dlResp.headers.get('content-disposition')?.match(
                /filename\*?=(?:UTF-8''|["']?)([^"';\r\n]+)["']?/i
              )?.[1];
            let fileName = '';
            if (rawHeaderName) {
              try {
                fileName = decodeURIComponent(rawHeaderName).trim();
              } catch {
                fileName = rawHeaderName.trim();
              }
            }
            if (!fileName) {
              try {
                const seg = decodeURIComponent(new URL(validUrl).pathname.split('/').pop() || '').trim();
                if (seg && seg.includes('.')) fileName = seg;
              } catch {
                // ignore URL parse error
              }
            }
            if (!fileName) {
              fileName = `documento-${Date.now().toString().slice(-5)}.${dlCt.includes('zip') ? 'zip' : 'pdf'}`;
            }
            const cleanBase = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 36);
            const docTitle = `${item.title.slice(0, 36)} · ${cleanBase || typeLabel}`.slice(0, 80);
            const rawFileObj = new File([blob], fileName, {
              type: dlCt.split(';')[0] || 'application/pdf',
            });
            let effectiveFileObj = rawFileObj;
            if (
              allowLarge &&
              (rawFileObj.type === 'application/pdf' || /\.pdf$/i.test(rawFileObj.name))
            ) {
              const preTrim = await autoTrimMultilingualManualPdf(rawFileObj);
              if (preTrim.trimmed) effectiveFileObj = preTrim.file;
            }
            if (effectiveFileObj.size > MAX_CLOUD_FILE_BYTES) {
              manualReason = 'too_large';
            } else {
              await onUploadResearchDocument(
                item.id,
                docType,
                docTitle,
                item.brand || item.store,
                effectiveFileObj,
                validUrl
              );
              binaryUploaded = true;
            }
            if (writesDisabled) {
              trackQueuedCloudDoc(item.id, {
                title: docTitle,
                url: validUrl,
                kind: docType === 'garanzia_extra_family' ? 'certificato' : 'manuale',
                excluded: true,
              });
            }
          }
        } else if (dlResp.ok && dlCt.includes('application/json')) {
          try {
            const errJson = (await dlResp.json()) as { reason?: string };
            if (typeof errJson?.reason === 'string') manualReason = errJson.reason;
          } catch {
            // ignore parse error
          }
        }
      } catch {
        // Fallback to link metadata inspection below
      }

      if (!binaryUploaded) {
        if (!onAddResearchDocumentLink) {
          throw new Error('Salvataggio link diretto non disponibile.');
        }
        let inspectedTitle = '';
        let inspectedSite = '';
        const inspectLinkApiUrl = resolveApiUrl('/api/documents/inspect-link');
        if (inspectLinkApiUrl) {
          try {
            const inspectResp = await fetch(inspectLinkApiUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: validUrl }),
            });
            if (inspectResp.ok) {
              const meta = (await inspectResp.json()) as { title?: string; siteName?: string };
              if (meta.title) inspectedTitle = meta.title.trim();
              if (meta.siteName) inspectedSite = meta.siteName.trim();
            }
          } catch {
            // ignore inspection error and fall back to URL slug
          }
        }

        let fallbackSlug = typeLabel;
        try {
          const seg = decodeURIComponent(new URL(validUrl).pathname.split('/').pop() || '')
            .replace(/\.[^.]+$/, '')
            .replace(/[_-]+/g, ' ')
            .trim();
          if (seg) fallbackSlug = seg;
        } catch {
          // ignore URL parse error
        }

        const docTitle = inspectedTitle
          ? inspectedTitle.slice(0, 80)
          : `${item.title.slice(0, 34)} · ${fallbackSlug.slice(0, 38)}`.slice(0, 80);
        const provider = (inspectedSite || item.brand || item.store || 'Prodotti').slice(0, 80);
        const linkNote =
          manualReason === 'too_large'
            ? `File > 6 MB (limite archivio Firestore): salvato solo link diretto (${typeLabel})`
            : manualReason === 'blocked'
              ? `Download bloccato dal sito: salvato solo link diretto (${typeLabel})`
              : manualReason === 'html_page'
                ? `Link a pagina web (non file diretto): ${typeLabel}`
                : `Solo link diretto allegato a prodotto (${typeLabel})`;
        await onAddResearchDocumentLink(
          item.id,
          docType,
          docTitle,
          provider,
          validUrl,
          linkNote
        );
        if (writesDisabled) {
          trackQueuedCloudDoc(item.id, {
            title: docTitle,
            url: validUrl,
            kind: docType === 'garanzia_extra_family' ? 'certificato' : 'manuale',
            excluded: true,
          });
        }
      }

      setCardAttachLinkUrl((prev) => ({ ...prev, [item.id]: '' }));
      setCardLinkDrawerOpen((prev) => ({ ...prev, [item.id]: false }));
      setOpenAttachmentsIds((prev) => ({ ...prev, [item.id]: true }));
      const quotaSaved = !writesDisabled && isFirestoreQuotaExceededActive();
      setFeedback(
        quotaSaved
          ? binaryUploaded
            ? `Quota Firestore esaurita: file dal link salvato in locale in "${item.title}" (invio automatico al ripristino).`
            : `Quota Firestore esaurita: link allegato in locale a "${item.title}" (invio automatico al ripristino).`
          : binaryUploaded
            ? `File dal link salvato in "${item.title}" e in Documenti → Prodotti.`
            : `Link allegato a "${item.title}" e sincronizzato in Documenti → Prodotti.`
      );
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Errore durante il salvataggio del link allegato.'
      );
    } finally {
      setUploadingResearchId(null);
    }
  }

  async function handleOpenDocInNewTab(docItem: HomeDocumentRecord) {
    const isLinkOnlyDoc = !docItem.fileSize && Boolean(docItem.cloudUrl);
    const existingUrl = isLinkOnlyDoc
      ? docItem.cloudUrl
      : vaultDocUrls[docItem.id] || (!docItem.attachmentKey ? docItem.cloudUrl : undefined);
    if (existingUrl) {
      const link = document.createElement('a');
      link.href = existingUrl;
      link.target = '_blank';
      link.rel = 'noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
      return;
    }
    if (!docItem.attachmentKey) return;
    setOpeningDocId(docItem.id);
    setLinkError(null);
    try {
      const stored = await getVaultFile(docItem.attachmentKey);
      if (!stored) {
        setLinkError(
          isFirestoreQuotaExceededActive()
            ? 'File non ancora presente nella cache locale di questo dispositivo e quota lettura Firebase esaurita: usa "Scarica tutti offline" in Documenti quando la quota si resetta.'
            : 'File allegato non disponibile nel vault locale o su Firestore.'
        );
        return;
      }
      const presentation = await resolveVaultBlobPresentation(
        stored.blob,
        stored.fileName || docItem.fileName,
        stored.mimeType || docItem.fileMime,
        docItem.title
      );
      const baseMime = presentation.mimeType.split(';')[0].trim().toLowerCase();
      setVaultDocFormatById((prev) => ({
        ...prev,
        [docItem.id]: baseMime.startsWith('image/')
          ? 'image'
          : baseMime === 'application/pdf'
            ? 'pdf'
            : 'file',
      }));
      if (!presentation.isPreviewableInBrowser) {
        await triggerFileDownload(presentation.typedBlob, presentation.fileName, {
          isEncrypted: stored.encrypted,
        });
        return;
      }
      const objectUrl = URL.createObjectURL(presentation.typedBlob);
      setVaultDocUrls((prev) => ({ ...prev, [docItem.id]: objectUrl }));
      const link = document.createElement('a');
      link.href = objectUrl;
      link.target = '_blank';
      link.rel = 'noreferrer';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      if (isVaultLockedError(err)) {
        setLinkError(
          'Allegato protetto con cifratura E2EE: impossibile decifrarlo in questa sessione.'
        );
      } else {
        setLinkError(err instanceof Error ? err.message : 'Impossibile aprire il file allegato.');
      }
    } finally {
      setOpeningDocId(null);
    }
  }

  async function handleDownloadDoc(docItem: HomeDocumentRecord) {
    setDownloadingDocId(docItem.id);
    setLinkError(null);
    try {
      const outcome = await downloadShareableItem(buildDocumentSharePayload(docItem));
      if (outcome === 'generated' && docItem.fileSize && isFirestoreQuotaExceededActive()) {
        setLinkNotice(
          'File PDF originale non ancora salvato nella cache locale di questo dispositivo e quota Firebase esaurita: scaricata la scheda riepilogativa HTML.'
        );
      }
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Impossibile scaricare il file allegato.');
    } finally {
      setDownloadingDocId(null);
    }
  }

  async function handleRetryLinkOnlyDocDownload(
    item: ProductResearchRecord,
    docItem: HomeDocumentRecord
  ) {
    if (readOnly || !docItem.cloudUrl) return;
    const targetUrl = docItem.cloudUrl.trim();
    const parsedRef = parseResearchDocumentRef(docItem.referenceCode);
    const docType: ArticleAttachmentType = parsedRef?.docType || 'manuale';
    const cleanTitle = (docItem.title || 'Documento').trim().slice(0, 80);
    const provider = (docItem.provider || item.brand || item.store || 'Prodotti').slice(0, 80);

    setRetryingDocId(docItem.id);
    setLinkError(null);
    setLinkNotice(null);

    try {
      let fetchedBlob: Blob | null = null;
      let fetchedCt = '';
      let rawHeaderName: string | null = null;
      let failureReason = '';

      const fetchDocApiUrl = resolveApiUrl('/api/researches/fetch-document');
      if (fetchDocApiUrl) {
        try {
          const resp = await fetchWithTimeout(
            fetchDocApiUrl,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url: targetUrl, title: cleanTitle }),
            },
            28_000
          );
          const ct = String(resp.headers.get('content-type') || '').toLowerCase();
          if (resp.ok && !ct.includes('application/json')) {
            const blob = await resp.blob();
            if (blob.size > MAX_CLOUD_FILE_BYTES) {
              failureReason = 'too_large';
            } else if (blob.size > 0 && !ct.includes('text/html')) {
              fetchedBlob = blob;
              fetchedCt = ct;
              rawHeaderName = resp.headers.get('x-document-filename');
            }
          } else if (resp.ok && ct.includes('application/json')) {
            const errMeta = (await resp.json().catch(() => null)) as { reason?: string } | null;
            if (typeof errMeta?.reason === 'string') {
              failureReason = errMeta.reason;
            }
          }
        } catch {
          // Fall through to direct browser CORS fetch
        }
      }

      if (!fetchedBlob && failureReason !== 'too_large') {
        try {
          const directResp = await fetchWithTimeout(targetUrl, { method: 'GET', mode: 'cors' }, 10_000);
          const directCt = String(directResp.headers.get('content-type') || '').toLowerCase();
          if (directResp.ok && !directCt.includes('text/html')) {
            const directBlob = await directResp.blob();
            if (directBlob.size > MAX_CLOUD_FILE_BYTES) {
              failureReason = 'too_large';
            } else if (directBlob.size > 0) {
              fetchedBlob = directBlob;
              fetchedCt = directCt;
              rawHeaderName =
                directResp.headers
                  .get('content-disposition')
                  ?.match(/filename\*?=(?:UTF-8''|["']?)([^"';\r\n]+)["']?/i)?.[1] || null;
            }
          } else if (directCt.includes('text/html') && !failureReason) {
            failureReason = 'html_page';
          }
        } catch {
          // Ignore CORS/network block
        }
      }

      if (!fetchedBlob) {
        setLinkNotice(
          failureReason === 'too_large'
            ? 'Il file supera il limite di 6 MB: resta salvato come link diretto (puoi comunque caricare un PDF ridotto dal pulsante Carica file).'
            : failureReason === 'html_page'
              ? 'Il link punta a una pagina web e non a un file PDF diretto: resta come collegamento esterno.'
              : 'Il sito blocca ancora il download automatico (e non risulta una copia archiviata utilizzabile): resta come link diretto oppure puoi usare Carica file.'
        );
        return;
      }

      let fileName = '';
      if (rawHeaderName) {
        try {
          fileName = decodeURIComponent(rawHeaderName).trim();
        } catch {
          fileName = rawHeaderName.trim();
        }
      }
      if (!fileName) {
        try {
          const seg = decodeURIComponent(new URL(targetUrl).pathname.split('/').pop() || '').trim();
          if (/\.[a-z0-9]{2,5}$/i.test(seg)) fileName = seg;
        } catch {
          // Ignore URL parse error
        }
      }
      if (!fileName) {
        fileName = `${cleanTitle.replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 48) || 'documento'}.${
          fetchedCt.includes('zip') ? 'zip' : 'pdf'
        }`;
      }

      const fileObj = new File([fetchedBlob], fileName, {
        type: fetchedBlob.type || fetchedCt.split(';')[0] || 'application/pdf',
      });

      await onUploadResearchDocument(
        item.id,
        docType,
        cleanTitle,
        provider,
        fileObj,
        targetUrl,
        { replacesDocId: docItem.id }
      );
      try {
        await onDeleteResearchDocument(docItem.id);
      } catch {
        // Ignore cleanup failure after replacement succeeded
      }
      setFeedback(
        `File "${fileName}" scaricato e salvato nell'archivio al posto del link diretto.`
      );
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Errore durante il nuovo tentativo di download.'
      );
    } finally {
      setRetryingDocId(null);
    }
  }

  async function handleDeleteDoc(docItem: HomeDocumentRecord): Promise<boolean> {
    if (readOnly) return false;
    setDeletingDocId(docItem.id);
    setLinkError(null);
    const deletedResearchId = parseResearchDocumentRef(docItem.referenceCode)?.researchId;
    const normDeletedUrl = (docItem.cloudUrl || '').split('#')[0].toLowerCase();
    if (deletedResearchId && normDeletedUrl) {
      pendingOptionalAttachedRef.current.get(deletedResearchId)?.delete(normDeletedUrl);
    }
    try {
      await onDeleteResearchDocument(docItem.id);
      setVaultDocUrls((prev) => {
        if (!(docItem.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[docItem.id];
        return copy;
      });
      setVaultDocFormatById((prev) => {
        if (!(docItem.id in prev)) return prev;
        const copy = { ...prev };
        delete copy[docItem.id];
        return copy;
      });
      if (deletedResearchId) {
        setPendingCardEdits((prev) => {
          const entry = prev[deletedResearchId];
          if (!entry?.docTypes || !(docItem.id in entry.docTypes)) return prev;
          const nextDocTypes = { ...entry.docTypes };
          delete nextDocTypes[docItem.id];
          const remainingDocTypes =
            Object.keys(nextDocTypes).length > 0 ? nextDocTypes : undefined;
          const copy = { ...prev };
          const targetItem = allResearches.find((r) => r.id === deletedResearchId);
          if (!remainingDocTypes && (!targetItem || !hasPendingFieldDiff(targetItem, entry))) {
            delete copy[deletedResearchId];
          } else {
            copy[deletedResearchId] = { ...entry, docTypes: remainingDocTypes };
          }
          return copy;
        });
      }
      const deletedLabel = resolveDocumentDisplayFileName(
        docItem.title,
        docItem.fileName,
        'Allegato'
      );
      setFeedback(
        localSaveActive
          ? `Allegato "${deletedLabel}" rimosso in locale (sincronizzazione eliminazione al ripristino).`
          : `Allegato "${deletedLabel}" eliminato definitivamente.`
      );
      return true;
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Impossibile eliminare l’allegato.');
      return false;
    } finally {
      setDeletingDocId(null);
    }
  }

  async function confirmDeleteDoc() {
    if (!pendingDeleteDoc || readOnly) return;
    const targetDoc = pendingDeleteDoc.doc;
    const ok = await handleDeleteDoc(targetDoc);
    if (ok) {
      setPendingDeleteDoc(null);
    }
  }

  async function handleToggleDocPinned(docItem: HomeDocumentRecord) {
    if (readOnly || !onUpdateResearchDocument || togglingPinDocId) return;
    setTogglingPinDocId(docItem.id);
    setLinkError(null);
    try {
      const { id: _ignoredId, ...rest } = docItem;
      await onUpdateResearchDocument(docItem.id, {
        ...rest,
        pinned: !docItem.pinned,
      });
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Impossibile aggiornare i preferiti dell’allegato.'
      );
    } finally {
      setTogglingPinDocId(null);
    }
  }

  function openEditDocModal(docItem: HomeDocumentRecord, productItem: ProductResearchRecord) {
    if (readOnly) return;
    const parsedRef = parseResearchDocumentRef(docItem.referenceCode);
    const savedDocType = parsedRef?.docType || 'altro';
    const effectiveDocType =
      pendingCardEdits[productItem.id]?.docTypes?.[docItem.id] ?? savedDocType;
    const initialTitle = resolveDocumentDisplayFileName(
      docItem.title,
      docItem.fileName,
      'Allegato'
    );
    setPendingEditDoc({
      doc: docItem,
      researchItem: getEffectiveItem(productItem),
      titleInput: initialTitle,
      docType: effectiveDocType,
      providerInput: docItem.provider || '',
      issueDateInput: docItem.issueDate || '',
      expiryDateInput: docItem.expiryDate || '',
      cloudUrlInput: docItem.cloudUrl || '',
      notesInput: docItem.notes || '',
      pinned: Boolean(docItem.pinned),
    });
  }

  async function confirmEditDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingEditDoc || readOnly || savingEditDoc) return;
    if (!onUpdateResearchDocument && !onRenameResearchDocument) return;

    const cleanTitle = pendingEditDoc.titleInput.trim().slice(0, 120);
    if (!cleanTitle) return;

    const rawCloudUrl = pendingEditDoc.cloudUrlInput.trim();
    let cleanCloudUrl: string | undefined;
    if (rawCloudUrl) {
      const normalized = normalizeUrlInput(rawCloudUrl);
      if (!normalized) {
        setLinkError('Inserisci un URL valido per il link dell’allegato (es. https://...).');
        return;
      }
      cleanCloudUrl = normalized;
    }

    const { doc, researchItem, docType, pinned } = pendingEditDoc;
    const parsedRef = parseResearchDocumentRef(doc.referenceCode);
    const origDocType: ArticleAttachmentType = parsedRef?.docType || 'altro';
    const cleanProvider = (
      pendingEditDoc.providerInput.trim() ||
      researchItem.brand ||
      researchItem.store ||
      'Prodotti'
    ).slice(0, 80);
    const cleanIssueDate = pendingEditDoc.issueDateInput.trim().slice(0, 20) || undefined;
    const cleanExpiryDate = pendingEditDoc.expiryDateInput.trim().slice(0, 20) || undefined;
    const cleanNotes = pendingEditDoc.notesInput.trim().slice(0, 300) || undefined;

    const onlyTitleChanged =
      docType === origDocType &&
      cleanProvider === (doc.provider || '').trim() &&
      cleanIssueDate === (doc.issueDate?.trim() || undefined) &&
      cleanExpiryDate === (doc.expiryDate?.trim() || undefined) &&
      cleanCloudUrl === (doc.cloudUrl?.trim() || undefined) &&
      cleanNotes === (doc.notes?.trim() || undefined) &&
      pinned === Boolean(doc.pinned);

    setSavingEditDoc(true);
    setLinkError(null);
    try {
      if (onlyTitleChanged && onRenameResearchDocument) {
        await onRenameResearchDocument(doc, cleanTitle);
      } else if (onUpdateResearchDocument) {
        const { id: _ignoredId, ...rest } = doc;
        const isLinkOnlyDoc = !doc.fileSize && Boolean(cleanCloudUrl || doc.cloudUrl);
        await onUpdateResearchDocument(doc.id, {
          ...rest,
          title: cleanTitle,
          category: resolveDefaultCategoryForResearchDoc(
            docType,
            `${cleanTitle} ${cleanCloudUrl || doc.fileName || cleanNotes || ''}`
          ),
          provider: cleanProvider,
          referenceCode: buildResearchDocumentRef(researchItem.id, docType),
          issueDate: cleanIssueDate,
          expiryDate: cleanExpiryDate,
          cloudUrl: cleanCloudUrl,
          notes: cleanNotes,
          pinned,
          attachmentKey: isLinkOnlyDoc ? undefined : doc.attachmentKey,
        });
      } else if (onRenameResearchDocument) {
        await onRenameResearchDocument(doc, cleanTitle);
        if (docType !== origDocType && onUpdateResearchDocumentType) {
          await onUpdateResearchDocumentType(doc.id, researchItem.id, docType);
        }
      }

      setPendingCardEdits((prev) => {
        const curr = prev[researchItem.id];
        if (!curr?.docTypes?.[doc.id]) return prev;
        const nextDocTypes = { ...curr.docTypes };
        delete nextDocTypes[doc.id];
        const nextEntry = {
          ...curr,
          docTypes: Object.keys(nextDocTypes).length > 0 ? nextDocTypes : undefined,
        };
        const hasAnyOther =
          nextEntry.title !== undefined ||
          nextEntry.color !== undefined ||
          nextEntry.imageUrl !== undefined ||
          nextEntry.colorImages !== undefined ||
          nextEntry.size !== undefined ||
          nextEntry.priceEur !== undefined ||
          nextEntry.room !== undefined ||
          nextEntry.status !== undefined ||
          nextEntry.paidPriceEur !== undefined ||
          nextEntry.familyWarranty !== undefined ||
          nextEntry.docTypes !== undefined;
        const nextMap = { ...prev };
        if (hasAnyOther) {
          nextMap[researchItem.id] = nextEntry;
        } else {
          delete nextMap[researchItem.id];
        }
        return nextMap;
      });

      setFeedback(`Allegato "${cleanTitle}" aggiornato.`);
      setPendingEditDoc(null);
    } catch (err) {
      setLinkError(
        err instanceof Error ? err.message : 'Impossibile salvare le modifiche dell’allegato.'
      );
    } finally {
      setSavingEditDoc(false);
    }
  }

  async function confirmDeleteResearch() {
    if (!pendingDelete || readOnly) return;
    setDeleting(true);
    try {
      const id = pendingDelete.id;
      if (editingId === id) setEditingId(null);
      handleDiscardPendingCardEdit(id);
      if (isLocalDraftId(id)) {
        handleDiscardLocalDraft(id);
      } else {
        await onDeleteResearch(id);
      }
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  async function confirmRefreshResearch() {
    if (!pendingRefresh || readOnly) return;
    const target = pendingRefresh;
    setPendingRefresh(null);
    await handleRefreshFromSite(target);
  }

  async function handleCopyUrl(item: ProductResearchRecord) {
    try {
      await navigator.clipboard.writeText(item.url);
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === item.id ? null : curr));
      }, 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  const matchedExistingForInput = useMemo(() => {
    const valid = normalizeUrlInput(linkInput);
    if (!valid) return undefined;
    const targetCanon = canonicalUrlForCompare(valid);
    if (!targetCanon) return undefined;
    return allResearches.find(
      (existing) => canonicalUrlForCompare(existing.url) === targetCanon
    );
  }, [linkInput, allResearches]);

  const availableStores = useMemo(() => {
    const set = new Set<string>();
    for (const r of allResearches) {
      if (r.store) set.add(r.store);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'it'));
  }, [allResearches]);

  const { availableBrands, hasUnbranded } = useMemo(() => {
    const set = new Set<string>();
    let missingBrand = false;
    for (const r of allResearches) {
      const b = inferProductBrand(r);
      if (b) set.add(b);
      else missingBrand = true;
    }
    return {
      availableBrands: Array.from(set).sort((a, b) => a.localeCompare(b, 'it')),
      hasUnbranded: missingBrand,
    };
  }, [allResearches]);

  const kpis = useMemo(() => {
    let toBuy = 0;
    let purchased = 0;
    let pendingBudget = 0;
    let purchasedSpent = 0;
    for (const r of allResearches) {
      if (r.status === 'da_acquistare') toBuy += 1;
      if (r.status === 'acquistato') {
        purchased += 1;
        const paidOrListed = typeof r.paidPriceEur === 'number' ? r.paidPriceEur : r.priceEur;
        if (typeof paidOrListed === 'number') purchasedSpent += paidOrListed;
      }
      if (
        typeof r.priceEur === 'number' &&
        (r.status === 'da_acquistare' || r.status === 'da_valutare')
      ) {
        pendingBudget += r.priceEur;
      }
    }
    return {
      total: allResearches.length,
      toBuy,
      purchased,
      pendingBudget,
      purchasedSpent,
    };
  }, [allResearches]);

  const extraFamilyCount = useMemo(
    () =>
      allResearches.filter((r) => resolveEffectiveFamilyWarranty(getEffectiveItem(r))).length,
    [allResearches, pendingCardEdits]
  );

  const filteredResearches = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    const filtered = allResearches.filter((item) => {
      const effectiveItem = getEffectiveItem(item);
      const effectiveBrand = inferProductBrand(item);
      if (statusFilter !== 'all' && effectiveItem.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (storeFilter !== 'all' && item.store !== storeFilter) return false;
      if (onlyExtraFamily && !resolveEffectiveFamilyWarranty(effectiveItem)) return false;
      if (brandFilter === 'none' && effectiveBrand) return false;
      if (
        brandFilter !== 'all' &&
        brandFilter !== 'none' &&
        (effectiveBrand || '').toLowerCase() !== brandFilter.toLowerCase()
      ) {
        return false;
      }
      if (selectedRooms.length > 0) {
        const normalizedItemRoom = normalizeResearchRoom(effectiveItem.room) || 'none';
        if (!selectedRooms.includes(normalizedItemRoom)) return false;
      }
      if (!q) return true;
      const haystack = [
        item.title,
        effectiveBrand || '',
        item.brand || '',
        item.store,
        item.color || '',
        ...(item.availableColors || []),
        item.size || '',
        ...(item.availableSizes || []),
        item.model || '',
        item.specs || '',
        item.notes || '',
        item.url,
        getCategoryLabel(item.category),
        getResearchRoomLabel(item.room),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });

    const dir = sortDirection === 'asc' ? 1 : -1;
    const compareTitles = (a: ProductResearchRecord, b: ProductResearchRecord) =>
      a.title.localeCompare(b.title, 'it', { numeric: true, sensitivity: 'base' });

    return [...filtered].sort((a, b) => {
      const aDraft = isLocalDraftId(a.id);
      const bDraft = isLocalDraftId(b.id);
      if (aDraft !== bDraft) return aDraft ? -1 : 1;
      switch (sortField) {
        case 'price': {
          const aHas = typeof a.priceEur === 'number';
          const bHas = typeof b.priceEur === 'number';
          if (aHas !== bHas) return aHas ? -1 : 1;
          if (!aHas && !bHas) return compareTitles(a, b);
          const diff = (a.priceEur! - b.priceEur!) * dir;
          return diff !== 0 ? diff : compareTitles(a, b);
        }
        case 'brand': {
          const ab = inferProductBrand(a) || '';
          const bb = inferProductBrand(b) || '';
          if (Boolean(ab) !== Boolean(bb)) return ab ? -1 : 1;
          if (!ab && !bb) return compareTitles(a, b);
          const diff = ab.localeCompare(bb, 'it', { sensitivity: 'base' }) * dir;
          return diff !== 0 ? diff : compareTitles(a, b);
        }
        case 'store': {
          const diff = a.store.localeCompare(b.store, 'it', { sensitivity: 'base' }) * dir;
          return diff !== 0 ? diff : compareTitles(a, b);
        }
        case 'room': {
          const aRoom = normalizeResearchRoom(a.room);
          const bRoom = normalizeResearchRoom(b.room);
          if (Boolean(aRoom) !== Boolean(bRoom)) return aRoom ? -1 : 1;
          if (!aRoom && !bRoom) return compareTitles(a, b);
          const diff =
            getResearchRoomLabel(aRoom).localeCompare(getResearchRoomLabel(bRoom), 'it') * dir;
          return diff !== 0 ? diff : compareTitles(a, b);
        }
        case 'status': {
          const ai = STATUS_OPTIONS.findIndex((s) => s.value === a.status);
          const bi = STATUS_OPTIONS.findIndex((s) => s.value === b.status);
          const diff = (ai - bi) * dir;
          return diff !== 0 ? diff : compareTitles(a, b);
        }
        case 'recent': {
          const diff = ((a.createdAtMs ?? 0) - (b.createdAtMs ?? 0)) * dir;
          return diff !== 0 ? diff : compareTitles(a, b);
        }
        case 'title':
        default:
          return compareTitles(a, b) * dir;
      }
    });
  }, [
    allResearches,
    searchText,
    statusFilter,
    categoryFilter,
    brandFilter,
    storeFilter,
    onlyExtraFamily,
    selectedRooms,
    sortField,
    sortDirection,
    pendingCardEdits,
  ]);

  const roomStats = useMemo(() => {
    const counts: Record<ResearchRoomId, number> = {
      salone: 0,
      cucina: 0,
      bagno1: 0,
      bagno2: 0,
      stanza_maurizio: 0,
      stanza_roberta: 0,
      stanza_matrimoniale: 0,
      terrazza_ovest: 0,
      terrazza_est: 0,
    };
    let unassigned = 0;
    for (const item of allResearches) {
      const normalized = normalizeResearchRoom(item.room);
      if (normalized) {
        counts[normalized] += 1;
      } else {
        unassigned += 1;
      }
    }
    return { counts, unassigned };
  }, [allResearches]);

  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<ProductResearchCategory, number>> = {};
    for (const item of allResearches) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [allResearches]);

  const statusCounts = useMemo(() => {
    const counts: Record<ProductResearchStatus, number> = {
      da_valutare: 0,
      da_acquistare: 0,
      acquistato: 0,
    };
    for (const item of allResearches) {
      counts[item.status] += 1;
    }
    return counts;
  }, [allResearches]);

  const pageTotals = useMemo(() => {
    let listTotal = 0;
    let paidTotal = 0;
    let paidCount = 0;
    for (const rawItem of filteredResearches) {
      const item = getEffectiveItem(rawItem);
      if (typeof item.priceEur === 'number') {
        listTotal += item.priceEur;
      }
      if (item.status === 'acquistato' && typeof item.paidPriceEur === 'number') {
        paidTotal += item.paidPriceEur;
        paidCount += 1;
      }
    }
    return {
      listTotal,
      paidTotal,
      paidCount,
      itemCount: filteredResearches.length,
    };
  }, [filteredResearches, pendingCardEdits, lazyColorImages, lazySizePrices]);

  const allLavoriItems = useMemo(
    () => allResearches.filter((r) => isHomeWorkCategory(getEffectiveItem(r).category)),
    [allResearches, pendingCardEdits]
  );

  const visibleLavoriItems = useMemo(
    () => filteredResearches.filter((r) => isHomeWorkCategory(getEffectiveItem(r).category)),
    [filteredResearches, pendingCardEdits]
  );

  const lavoriTotals = useMemo(() => {
    let listTotal = 0;
    let paidTotal = 0;
    let paidCount = 0;
    for (const rawItem of visibleLavoriItems) {
      const item = getEffectiveItem(rawItem);
      if (typeof item.priceEur === 'number') listTotal += item.priceEur;
      if (item.status === 'acquistato' && typeof item.paidPriceEur === 'number') {
        paidTotal += item.paidPriceEur;
        paidCount += 1;
      }
    }
    return {
      listTotal,
      paidTotal,
      paidCount,
      itemCount: visibleLavoriItems.length,
    };
  }, [visibleLavoriItems, pendingCardEdits]);

  const displayedProductResearches = useMemo(() => {
    if (categoryFilter === 'all' && !searchText.trim() && !onlyExtraFamily) {
      return filteredResearches.filter((r) => !isHomeWorkCategory(getEffectiveItem(r).category));
    }
    return filteredResearches;
  }, [filteredResearches, categoryFilter, searchText, onlyExtraFamily, pendingCardEdits]);

  const lavoriAttachmentCountById = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of allLavoriItems) {
      if (isLocalDraftId(item.id)) continue;
      map[item.id] = getDocumentsForResearch(
        researchDocuments,
        item.id,
        getEffectiveItem(item).title
      ).length;
    }
    return map;
  }, [allLavoriItems, researchDocuments, pendingCardEdits]);

  const handleOpenHomeWorkDraft = (preset?: HomeWorkDraftPreset) => {
    if (readOnly) return;
    setLinkError(null);
    setLinkNotice(null);
    setFeedback(null);
    setLinkInput('');
    setDraftUrl('');
    setDraftTitle(preset?.title || '');
    setDraftStore(preset?.store || '');
    setDraftBrand('');
    setDraftColor(preset?.color || '');
    setDraftAvailableColors([]);
    setDraftColorImages(undefined);
    setDraftSize('');
    setDraftAvailableSizes([]);
    setDraftSizePrices(undefined);
    setDraftModel('');
    setDraftCategory('lavori_casa');
    setDraftStatus('acquistato');
    setDraftRoom(preset?.room || '');
    setDraftPrice(typeof preset?.priceEur === 'number' ? String(preset.priceEur) : '');
    setDraftPaidPrice(typeof preset?.paidPriceEur === 'number' ? String(preset.paidPriceEur) : '');
    setDraftImageUrl('');
    setDraftTechSpecs('');
    setDraftInfoText('');
    setDraftNotes(preset?.notes || '');
    setDraftFamilyWarranty(false);
    setDraftAttachments([]);
    setDraftFoundDocuments([]);
    setDraftOpen(true);
    window.requestAnimationFrame(() => {
      document
        .getElementById('research-draft-form')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  };

  const groupedByRoom = useMemo(() => {
    const byRoomMap = new Map<'none' | ResearchRoomId, ProductResearchRecord[]>();
    for (const item of displayedProductResearches) {
      const effectiveRoom = getEffectiveItem(item).room;
      const key = normalizeResearchRoom(effectiveRoom) || 'none';
      const existing = byRoomMap.get(key);
      if (existing) existing.push(item);
      else byRoomMap.set(key, [item]);
    }

    const groups: {
      key: 'none' | ResearchRoomId;
      label: string;
      items: ProductResearchRecord[];
      listTotal: number;
      paidTotal: number;
      paidCount: number;
    }[] = [];

    const orderedKeys: ('none' | ResearchRoomId)[] = [
      ...RESEARCH_ROOMS.map((rm) => rm.id),
      'none',
    ];

    for (const key of orderedKeys) {
      const items = byRoomMap.get(key);
      if (!items || items.length === 0) continue;
      let listTotal = 0;
      let paidTotal = 0;
      let paidCount = 0;
      for (const rawItem of items) {
        const item = getEffectiveItem(rawItem);
        if (typeof item.priceEur === 'number') listTotal += item.priceEur;
        if (item.status === 'acquistato' && typeof item.paidPriceEur === 'number') {
          paidTotal += item.paidPriceEur;
          paidCount += 1;
        }
      }
      groups.push({
        key,
        label: key === 'none' ? 'Non assegnata' : getResearchRoomLabel(key),
        items,
        listTotal,
        paidTotal,
        paidCount,
      });
    }

    return groups;
  }, [displayedProductResearches, pendingCardEdits, lazyColorImages, lazySizePrices]);

  async function handleCopyFilteredList() {
    if (filteredResearches.length === 0) return;
    const lines = filteredResearches.map((item, idx) => {
      const effective = getEffectiveItem(item);
      const brand = inferProductBrand(effective);
      const room = getResearchRoomLabel(effective.room);
      const priceStr =
        typeof effective.priceEur === 'number'
          ? formatEuroIt(effective.priceEur)
          : 'Prezzo n/d';
      const paidStr =
        effective.status === 'acquistato' && typeof effective.paidPriceEur === 'number'
          ? ` · Pagato: ${formatEuroIt(effective.paidPriceEur)}`
          : '';
      const meta = [brand, effective.store, room !== 'Nessuna stanza' ? room : '', priceStr]
        .filter(Boolean)
        .join(' · ');
      return isNoLinkResearchUrl(effective.url)
        ? `${idx + 1}. ${effective.title} (${meta}${paidStr})`
        : `${idx + 1}. ${effective.title} (${meta}${paidStr})\n   ${effective.url}`;
    });
    const header = `Prodotti (${filteredResearches.length} articoli · Totale: ${formatEuroIt(
      pageTotals.listTotal
    )}${
      pageTotals.paidCount > 0
        ? ` · Pagato: ${formatEuroIt(pageTotals.paidTotal)} su ${pageTotals.paidCount}`
        : ''
    })`;
    try {
      await navigator.clipboard.writeText(`${header}\n\n${lines.join('\n')}`);
      setListCopied(true);
      window.setTimeout(() => setListCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  const {
    sectionOrder: roomSectionOrder,
    dragState: roomDragState,
    dragInitialIndexRef: roomDragInitialIndexRef,
    dragSlotPitch: roomDragSlotPitch,
    suppressClickRef: roomSuppressClickRef,
    setVisibleIds: setVisibleRoomIds,
    getSectionRef: getRoomSectionRef,
    getDragSlotRef: getRoomDragSlotRef,
    getHeaderHoldProps: getRoomHeaderHoldProps,
  } = useReorderableSections<ResearchRoomOrderKey>(
    'myhome_researches_rooms_order_v1',
    DEFAULT_RESEARCH_ROOM_ORDER
  );

  const visibleRoomIds = useMemo(() => {
    if (!groupByRoom) return [] as ResearchRoomOrderKey[];
    const present = new Set(groupedByRoom.map((g) => g.key));
    return roomSectionOrder.filter((k) => present.has(k));
  }, [groupByRoom, groupedByRoom, roomSectionOrder]);

  useEffect(() => {
    setVisibleRoomIds(visibleRoomIds);
  }, [visibleRoomIds, setVisibleRoomIds]);

  const orderedGroupedRooms = useMemo(() => {
    const map = new Map(groupedByRoom.map((g) => [g.key, g]));
    return visibleRoomIds
      .map((k) => map.get(k))
      .filter((g): g is (typeof groupedByRoom)[number] => Boolean(g));
  }, [groupedByRoom, visibleRoomIds]);

  const roomSectionMetaMap = useMemo(() => {
    const map = {} as Record<ResearchRoomOrderKey, DragOverlaySectionMeta>;
    for (const key of DEFAULT_RESEARCH_ROOM_ORDER) {
      const grp = groupedByRoom.find((g) => g.key === key);
      const label = key === 'none' ? 'Non assegnata' : getResearchRoomLabel(key);
      map[key] = {
        title: label,
        count: grp ? grp.items.length : 0,
        subtitle: grp ? formatEuroIt(grp.listTotal) : undefined,
        icon: <Home className="w-4 h-4" />,
        iconSurfaceClass: 'bg-sky-500/10 text-sky-600 dark:text-sky-400',
      };
    }
    return map;
  }, [groupedByRoom]);

  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    window.addEventListener('resize', sync);
    return () => {
      mq.removeEventListener('change', sync);
      window.removeEventListener('resize', sync);
    };
  }, []);

  const editingItem = useMemo(
    () => (editingId ? allResearches.find((r) => r.id === editingId) || null : null),
    [editingId, allResearches]
  );

  async function handleAttachOptionalOlderDoc(
    item: ProductResearchRecord,
    olderDoc: OptionalResearchDocEntry
  ) {
    if (attachingOptionalDocUrl || readOnly) return;
    const effective = getEffectiveItem(item);
    const normOlderUrl = olderDoc.url.split('#')[0].toLowerCase();
    if (olderDoc.isOlderVersion) {
      knownOlderDocUrlsRef.current.add(normOlderUrl);
    }
    setAttachingOptionalDocUrl(olderDoc.url);
    try {
      if (writesDisabled) {
        const restored = restoreSimulatedDeletedAttachment(
          item.id,
          olderDoc.url,
          olderDoc.restorableDocId,
          olderDoc.restorableAttachmentKey
        );
        if (restored) {
          setOptionalOlderDocsById((prev) => {
            const curr = prev[item.id] || [];
            const next = curr.filter((d) => d.url !== olderDoc.url);
            if (next.length === 0) {
              const copy = { ...prev };
              delete copy[item.id];
              return copy;
            }
            return { ...prev, [item.id]: next };
          });
          return;
        }
      }
      const attachRes = await autoAttachInspectedDocuments(
        item.id,
        effective.title,
        effective.brand || effective.store,
        [{ ...olderDoc, excluded: false }],
        { upgradeLinkOnly: true }
      );
      if (writesDisabled && attachRes.downloaded + attachRes.linked > 0) {
        trackQueuedCloudDoc(item.id, olderDoc);
      }
      setOptionalOlderDocsById((prev) => {
        const curr = prev[item.id] || [];
        const next = curr.filter((d) => d.url !== olderDoc.url);
        if (next.length === 0) {
          const copy = { ...prev };
          delete copy[item.id];
          return copy;
        }
        return { ...prev, [item.id]: next };
      });
    } finally {
      setAttachingOptionalDocUrl(null);
    }
  }

  function handleDiscardSimulatedOpsForItem(
    item: ProductResearchRecord,
    localQueueChange: LocalQueueChangeEntry
  ) {
    discardSimulatedFirestoreOps(localQueueChange.opIds);
    dismissSiteRefreshDiff(item.id);
    handleDiscardPendingCardEdit(item.id);
    if (editingId === item.id) {
      setEditingId(null);
    }
    setFeedback(
      localQueueChange.isNew
        ? `Prodotto simulato "${item.title}" eliminato dalla coda locale.`
        : `Modifiche simulate per "${item.title}" eliminate dalla coda locale.`
    );
  }

  return (
    <div className="space-y-4 sm:space-y-6 pb-8 sm:pb-4 min-w-0">
      {/* Hidden input for uploading attachments directly onto any card */}
      <input
        ref={cardFileInputRef}
        type="file"
        accept="application/pdf,.pdf,image/*,.doc,.docx,.txt"
        onChange={(e) => void handleCardFileSelected(e)}
        className="hidden"
      />

      {/* Dedicated Smartphone Experience (< 768px) */}
      <div className="md:hidden">
        <ResearchesMobileView
          allResearches={allResearches}
          filteredResearches={filteredResearches}
          researchDocuments={researchDocuments}
          readOnly={readOnly}
          writesDisabled={writesDisabled}
          onSignIn={onSignIn}
          linkedFurnitureByResearchId={linkedFurnitureByResearchId}
          onOpenFurnitureOnMap={onOpenFurnitureOnMap}
          highlightedResearchId={highlightedResearchId}
          getEffectiveItem={getEffectiveItem}
          extraFamilyCount={extraFamilyCount}
          pageTotals={pageTotals}
          roomStats={roomStats}
          statusCounts={statusCounts}
          categoryCounts={categoryCounts}
          allLavoriItems={allLavoriItems}
          visibleLavoriItems={visibleLavoriItems}
          lavoriTotals={lavoriTotals}
          displayedProductResearches={displayedProductResearches}
          lavoriAttachmentCountById={lavoriAttachmentCountById}
          onAddHomeWork={handleOpenHomeWorkDraft}
          availableBrands={availableBrands}
          hasUnbranded={hasUnbranded}
          availableStores={availableStores}
          searchText={searchText}
          setSearchText={setSearchText}
          statusFilter={statusFilter}
          setStatusFilter={setStatusFilter}
          categoryFilter={categoryFilter}
          setCategoryFilter={setCategoryFilter}
          onlyExtraFamily={onlyExtraFamily}
          setOnlyExtraFamily={setOnlyExtraFamily}
          selectedRooms={selectedRooms}
          setSelectedRooms={setSelectedRooms}
          brandFilter={brandFilter}
          setBrandFilter={setBrandFilter}
          storeFilter={storeFilter}
          setStoreFilter={setStoreFilter}
          sortField={sortField}
          setSortField={setSortField}
          sortDirection={sortDirection}
          setSortDirection={setSortDirection}
          groupByRoom={groupByRoom}
          onToggleGroupByRoom={handleToggleGroupByRoom}
          orderedGroupedRooms={orderedGroupedRooms}
          visibleRoomIds={visibleRoomIds}
          collapsedRooms={collapsedRooms}
          toggleRoomCollapsed={toggleRoomCollapsed}
          roomDragState={roomDragState}
          roomSuppressClickRef={roomSuppressClickRef}
          getRoomSectionRef={isMobileViewport ? getRoomSectionRef : undefined}
          getRoomHeaderHoldProps={getRoomHeaderHoldProps}
          linkInput={linkInput}
          setLinkInput={setLinkInput}
          inspecting={inspecting}
          matchedExistingForInput={matchedExistingForInput}
          onQuickAddSubmit={handleQuickAddSubmit}
          onOpenDraftFromLink={handleOpenDraftFromLink}
          linkError={linkError}
          setLinkError={setLinkError}
          linkNotice={linkNotice}
          setLinkNotice={setLinkNotice}
          attachedThumbnails={attachedThumbnails}
          brokenImages={brokenImages}
          onMarkBrokenImage={(id, url) =>
            setBrokenImages((prev) => ({ ...prev, [id]: url }))
          }
          pendingCardEdits={pendingCardEdits}
          localQueueChangesById={localQueueChangesById}
          siteRefreshDiffById={siteRefreshDiffById}
          onDismissSiteRefreshDiff={dismissSiteRefreshDiff}
          unavailableVariantsById={unavailableVariantsById}
          lazySizePriceLoadingIds={lazySizePriceLoadingIds}
          savingPendingId={savingPendingId}
          savingEdit={savingEdit}
          pendingEditSaveItemId={pendingEditSave?.item.id || null}
          refreshingId={refreshingId}
          copiedId={copiedId}
          listCopied={listCopied}
          onCopyFilteredList={handleCopyFilteredList}
          onCopyUrl={handleCopyUrl}
          onQuickStatusChange={handleQuickStatusChange}
          onQuickRoomChange={handleQuickRoomChange}
          onQuickExtraFamilyToggle={handleQuickExtraFamilyToggle}
          onQuickColorSelect={handleQuickColorSelect}
          onQuickSizeSelect={handleQuickSizeSelect}
          onStagePaidPrice={(item, paidPriceEur) =>
            applyQuickCardPatch(item, { paidPriceEur: paidPriceEur ?? null })
          }
          onStartEdit={startEditItem}
          onRequestRefresh={(item) => setPendingRefresh(item)}
          onRequestDelete={(item) => setPendingDelete(item)}
          onRequestShare={(effItem) => setShareItem(buildResearchSharePayload(effItem))}
          onDiscardLocalDraft={handleDiscardLocalDraft}
          onDiscardPendingCardEdit={handleDiscardPendingCardEdit}
          onRequestCommitPendingCardEdit={requestCommitPendingCardEdit}
          onDiscardSimulatedOpsForItem={handleDiscardSimulatedOpsForItem}
          pendingDraftFoundDocs={pendingDraftFoundDocs}
          setPendingDraftFoundDocs={setPendingDraftFoundDocs}
          optionalOlderDocsById={optionalOlderDocsById}
          attachingOptionalDocUrl={attachingOptionalDocUrl}
          onAttachOptionalOlderDoc={handleAttachOptionalOlderDoc}
          cardAttachType={cardAttachType}
          setCardAttachType={setCardAttachType}
          cardAttachLinkUrl={cardAttachLinkUrl}
          setCardAttachLinkUrl={setCardAttachLinkUrl}
          uploadingResearchId={uploadingResearchId}
          downloadingDocId={downloadingDocId}
          deletingDocId={deletingDocId}
          openingDocId={openingDocId}
          retryingDocId={retryingDocId}
          togglingPinDocId={togglingPinDocId}
          vaultDocUrls={vaultDocUrls}
          hasAddDocumentLinkSupport={Boolean(onAddResearchDocumentLink)}
          hasUpdateDocumentSupport={Boolean(onUpdateResearchDocument)}
          onTriggerCardFileUpload={triggerCardFileUpload}
          onCardAttachLink={handleCardAttachLink}
          onOpenDocInNewTab={handleOpenDocInNewTab}
          onDownloadDoc={handleDownloadDoc}
          onRetryLinkOnlyDocDownload={handleRetryLinkOnlyDocDownload}
          onToggleDocPinned={handleToggleDocPinned}
          onUpdateComponent={async (item, componentId, nextComponent) => {
            if (readOnly) return;
            const current = sanitizeProductComponents(item.components) || [];
            const nextComponents = current.map((c) =>
              c.id === componentId ? nextComponent : c
            );
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, { components: nextComponents })
            );
          }}
          onAddComponent={async (item, nextComponent) => {
            if (readOnly) return;
            const current = sanitizeProductComponents(item.components) || [];
            const nextComponents = [...current, nextComponent].slice(0, 24);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, { components: nextComponents })
            );
          }}
          onDeleteComponent={async (item, componentId) => {
            if (readOnly) return;
            const current = sanitizeProductComponents(item.components) || [];
            const nextComponents = current.filter((c) => c.id !== componentId);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, {
                components: nextComponents.length > 0 ? nextComponents : undefined,
              })
            );
          }}
          onAddDesiredComponent={async (item, nextComponent) => {
            if (readOnly) return;
            const current = sanitizeProductComponents(item.desiredComponents) || [];
            const nextDesired = [...current, nextComponent].slice(0, 24);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, { desiredComponents: nextDesired })
            );
          }}
          onUpdateDesiredComponent={async (item, componentId, nextComponent) => {
            if (readOnly) return;
            const current = sanitizeProductComponents(item.desiredComponents) || [];
            const nextDesired = current.map((c) =>
              c.id === componentId ? nextComponent : c
            );
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, { desiredComponents: nextDesired })
            );
          }}
          onDeleteDesiredComponent={async (item, componentId) => {
            if (readOnly) return;
            const current = sanitizeProductComponents(item.desiredComponents) || [];
            const nextDesired = current.filter((c) => c.id !== componentId);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, {
                desiredComponents: nextDesired.length > 0 ? nextDesired : undefined,
              })
            );
          }}
          onPromoteDesiredComponent={async (item, componentId) => {
            if (readOnly) return;
            const desired = sanitizeProductComponents(item.desiredComponents) || [];
            const target = desired.find((c) => c.id === componentId);
            if (!target) return;
            const current = sanitizeProductComponents(item.components) || [];
            if (current.length >= 24) return;
            const promoted: ProductResearchComponent = { ...target, purchased: true };
            const nextDesired = desired.filter((c) => c.id !== componentId);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, {
                components: [...current, promoted],
                desiredComponents: nextDesired.length > 0 ? nextDesired : undefined,
              })
            );
          }}
          onAddPeripheral={async (item, nextPeripheral) => {
            if (readOnly) return;
            const current = sanitizeProductPeripherals(item.peripherals) || [];
            const nextPeripherals = [...current, nextPeripheral].slice(0, 24);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, { peripherals: nextPeripherals })
            );
          }}
          onUpdatePeripheral={async (item, peripheralId, nextPeripheral) => {
            if (readOnly) return;
            const current = sanitizeProductPeripherals(item.peripherals) || [];
            const nextPeripherals = current.map((p) =>
              p.id === peripheralId ? nextPeripheral : p
            );
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, { peripherals: nextPeripherals })
            );
          }}
          onDeletePeripheral={async (item, peripheralId) => {
            if (readOnly) return;
            const current = sanitizeProductPeripherals(item.peripherals) || [];
            const nextPeripherals = current.filter((p) => p.id !== peripheralId);
            await onUpdateResearch(
              item.id,
              buildPreservedUpdatePayload(item, {
                peripherals: nextPeripherals.length > 0 ? nextPeripherals : undefined,
              })
            );
          }}
          onLinkPeripheralProduct={async (parentItem, childProductId) => {
            if (readOnly || childProductId === parentItem.id) return;
            const child = allResearches.find((r) => r.id === childProductId);
            if (!child) return;
            await onUpdateResearch(
              child.id,
              buildPreservedUpdatePayload(child, { parentProductId: parentItem.id })
            );
          }}
          onUnlinkPeripheralProduct={async (childProductId) => {
            if (readOnly) return;
            const child = allResearches.find((r) => r.id === childProductId);
            if (!child) return;
            await onUpdateResearch(
              child.id,
              buildPreservedUpdatePayload(child, { parentProductId: undefined })
            );
          }}
          onInspectComponentUrl={async (url) => {
            const inspected = await inspectProductLink(url);
            return {
              title: inspected.title,
              imageUrl: inspected.imageUrl,
              store: inspected.store,
              priceEur: inspected.priceEur,
            };
          }}
          multilingualPdfMap={multilingualPdfMap}
          onRequestEditDoc={
            onUpdateResearchDocument || onRenameResearchDocument
              ? (docItem, productItem) => openEditDocModal(docItem, productItem)
              : undefined
          }
          onRequestDeleteDoc={(docItem, productTitle) =>
            setPendingDeleteDoc({ doc: docItem, productTitle })
          }
          onOpenTrimPdfModal={(target, docItem) =>
            setTrimPdfModalDoc({ target, docItem })
          }
          draftForm={{
            open: draftOpen,
            onClose: () => setDraftOpen(false),
            onSubmit: (e) => void handleSaveDraft(e),
            url: draftUrl,
            setUrl: setDraftUrl,
            title: draftTitle,
            setTitle: setDraftTitle,
            store: draftStore,
            setStore: setDraftStore,
            brand: draftBrand,
            setBrand: setDraftBrand,
            color: draftColor,
            setColor: setDraftColor,
            availableColors: draftAvailableColors,
            colorImages: draftColorImages,
            size: draftSize,
            setSize: setDraftSize,
            availableSizes: draftAvailableSizes,
            sizePrices: draftSizePrices,
            model: draftModel,
            setModel: setDraftModel,
            category: draftCategory,
            setCategory: setDraftCategory,
            status: draftStatus,
            setStatus: setDraftStatus,
            room: draftRoom,
            setRoom: setDraftRoom,
            price: draftPrice,
            setPrice: setDraftPrice,
            paidPrice: draftPaidPrice,
            setPaidPrice: setDraftPaidPrice,
            imageUrl: draftImageUrl,
            setImageUrl: setDraftImageUrl,
            techSpecs: draftTechSpecs,
            setTechSpecs: setDraftTechSpecs,
            infoText: draftInfoText,
            setInfoText: setDraftInfoText,
            notes: draftNotes,
            setNotes: setDraftNotes,
            familyWarranty: draftFamilyWarranty,
            setFamilyWarranty: setDraftFamilyWarranty,
            attachments: draftAttachments,
            setAttachments: setDraftAttachments,
            foundDocuments: draftFoundDocuments,
            setFoundDocuments: setDraftFoundDocuments,
            attachmentType: draftAttachmentType,
            setAttachmentType: setDraftAttachmentType,
            onQueueFiles: (e) => void handleQueueDraftFiles(e),
            savingNew,
          }}
          editForm={{
            editingItem,
            onClose: () => {
              setPendingEditSave(null);
              setEditingId(null);
            },
            onSubmit: handleRequestSaveEdit,
            url: editUrl,
            setUrl: setEditUrl,
            title: editTitle,
            setTitle: setEditTitle,
            store: editStore,
            setStore: setEditStore,
            brand: editBrand,
            setBrand: setEditBrand,
            color: editColor,
            setColor: setEditColor,
            availableColors: editAvailableColors,
            colorImages: editColorImages,
            size: editSize,
            setSize: setEditSize,
            availableSizes: editAvailableSizes,
            sizePrices: editSizePrices,
            model: editModel,
            setModel: setEditModel,
            category: editCategory,
            setCategory: setEditCategory,
            status: editStatus,
            setStatus: setEditStatus,
            room: editRoom,
            setRoom: setEditRoom,
            price: editPrice,
            setPrice: setEditPrice,
            paidPrice: editPaidPrice,
            setPaidPrice: setEditPaidPrice,
            imageUrl: editImageUrl,
            setImageUrl: setEditImageUrl,
            techSpecs: editTechSpecs,
            setTechSpecs: setEditTechSpecs,
            infoText: editInfoText,
            setInfoText: setEditInfoText,
            notes: editNotes,
            setNotes: setEditNotes,
            components: editComponents,
            setComponents: setEditComponents,
            parentProductId: editParentProductId,
            setParentProductId: setEditParentProductId,
            familyWarranty: editFamilyWarranty,
            setFamilyWarranty: setEditFamilyWarranty,
            savingEdit,
          }}
        />
      </div>

      {/* Desktop Experience (>= 768px, unchanged) */}
      <div className="hidden md:block space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 tracking-tight">
            <ShoppingBag className="w-5 h-5 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Prodotti &amp; Link Online</span>
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
            Incolla un link da Amazon, MediaWorld, Electrolux, IKEA o qualsiasi negozio: estrae foto, prezzo, colore, modello e specifiche tecniche del sito e ti permette di allegare PDF, link, fatture o immagini su Firestore.
          </p>
        </div>
      </div>

      <AccessUnlockBanner
        isSignedIn={!readOnly}
        onSignIn={onSignIn}
        pageName="Prodotti"
        unlockedFeatures={[
          'Incolla link per ottenere scheda completa con foto, prezzo, colore e specifiche',
          'Allega file PDF, link diretti, ricevute, garanzie o foto direttamente a ciascun prodotto',
          'Segna e filtra i dispositivi coperti da Assicurazione Extra Family direttamente in elenco',
        ]}
      />

      {/* ==================== ASSICURAZIONE EXTRA FAMILY ==================== */}
      <section className="rounded-2xl sm:rounded-xl border border-emerald-200 bg-emerald-50/75 dark:border-emerald-500/35 dark:bg-emerald-950/20 px-4 py-3.5 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-300 dark:border-emerald-500/35 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-xs sm:text-sm font-semibold text-emerald-900 dark:text-emerald-200">
                {EXTRA_FAMILY_COVERAGE_INFO.title}
              </h3>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-300/80 dark:bg-emerald-500/20 dark:text-emerald-200 dark:border-emerald-500/40 tabular-nums">
                {extraFamilyCount} / {allResearches.length}{' '}
                {extraFamilyCount === 1 ? 'prodotto assicurato' : 'prodotti assicurati'}
              </span>
            </div>
            <p className="text-[11px] text-emerald-800/85 dark:text-emerald-200/80 leading-relaxed">
              {EXTRA_FAMILY_COVERAGE_INFO.description}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOnlyExtraFamily((prev) => !prev)}
          aria-pressed={onlyExtraFamily}
          className={`w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:px-3 sm:py-1.5 rounded-xl sm:rounded-lg text-xs font-semibold border transition-colors shrink-0 whitespace-nowrap ${
            onlyExtraFamily
              ? 'bg-emerald-600 text-white border-emerald-600 hover:bg-emerald-700 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-500 dark:hover:bg-emerald-400'
              : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-100/70 dark:bg-slate-900 dark:text-emerald-200 dark:border-emerald-500/40 dark:hover:bg-emerald-500/20'
          }`}
        >
          <ShieldCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5 shrink-0" />
          <span>
            {onlyExtraFamily
              ? `Mostra tutti (${allResearches.length})`
              : `Solo Extra Family (${extraFamilyCount})`}
          </span>
        </button>
      </section>

      {/* ==================== LAVORI & FINITURE ==================== */}
      {(categoryFilter === 'all' || categoryFilter === 'lavori_casa') && !onlyExtraFamily && (
        <HomeWorksSection
          items={visibleLavoriItems}
          allLavoriItems={allLavoriItems}
          getEffectiveItem={getEffectiveItem}
          attachmentCountById={lavoriAttachmentCountById}
          readOnly={readOnly}
          isFilteredToLavori={categoryFilter === 'lavori_casa'}
          onToggleFilterToLavori={() =>
            setCategoryFilter((prev) => (prev === 'lavori_casa' ? 'all' : 'lavori_casa'))
          }
          onAddHomeWork={handleOpenHomeWorkDraft}
          onEditItem={startEditItem}
          onDeleteItem={(item) => setPendingDelete(item)}
          hideItemsList={categoryFilter === 'lavori_casa'}
        />
      )}

      {/* ==================== AGGIUNGI O AGGIORNA DA LINK ==================== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-sky-50/90 via-white to-indigo-50/55 dark:from-slate-900 dark:via-slate-900 dark:to-brand-950/25 border-2 border-sky-300/85 dark:border-sky-500/40 rounded-2xl p-4 sm:p-6 space-y-4 shadow-md shadow-sky-950/5 dark:shadow-xl dark:shadow-black/30">
        <div
          className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500"
          aria-hidden="true"
        />

        <form onSubmit={handleQuickAddSubmit} className="space-y-3.5">
          <div className="flex items-start gap-1.5 justify-between">
            <label
              htmlFor="research-url-input"
              className="flex-1 flex items-start gap-3 cursor-pointer min-w-0"
            >
              <span className="w-9 h-9 rounded-xl bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 flex items-center justify-center shrink-0 shadow-sm shadow-sky-600/25">
                {matchedExistingForInput ? (
                  <RefreshCw className="w-4 h-4" />
                ) : (
                  <Link2 className="w-4 h-4" />
                )}
              </span>
              <span className="min-w-0">
                <span className="block text-sm sm:text-base font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                  Aggiungi o aggiorna un prodotto da link
                </span>
                <span className="block text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Incolla l&apos;URL di un prodotto nuovo per importare foto, prezzo, varianti e PDF, oppure un link già in lista per aggiornarlo dal sito.
                </span>
              </span>
            </label>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 min-w-0">
              <span
                className={`w-7 h-7 rounded-lg flex items-center justify-center absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors ${
                  matchedExistingForInput
                    ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-sky-100/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300'
                }`}
              >
                {matchedExistingForInput ? (
                  <RefreshCw className="w-3.5 h-3.5" />
                ) : (
                  <Link2 className="w-3.5 h-3.5" />
                )}
              </span>
              <input
                id="research-url-input"
                type="url"
                inputMode="url"
                disabled={readOnly || inspecting || savingNew}
                value={linkInput}
                onChange={(e) => {
                  setLinkInput(e.target.value);
                  if (linkError) setLinkError(null);
                }}
                placeholder={
                  readOnly
                    ? 'Accedi con Google per incollare nuovi link prodotto...'
                    : 'Incolla qui il link del prodotto (Amazon, Electrolux, MediaWorld, IKEA...)'
                }
                className={`w-full min-h-[48px] pl-11 pr-11 py-3 sm:py-3.5 text-base sm:text-[15px] font-medium text-slate-900 dark:text-slate-100 bg-white dark:bg-slate-950 border-2 rounded-xl shadow-xs placeholder:font-normal placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-4 transition-all disabled:opacity-60 ${
                  matchedExistingForInput
                    ? 'border-amber-400 dark:border-amber-500/70 focus:border-amber-500 focus:ring-amber-500/15'
                    : 'border-sky-200 dark:border-slate-700 focus:border-sky-500 dark:focus:border-sky-400 focus:ring-sky-500/15'
                }`}
              />
              {linkInput && !readOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setLinkInput('');
                    setLinkError(null);
                  }}
                  aria-label="Svuota link"
                  className="w-10 h-10 inline-flex items-center justify-center text-slate-400 hover:text-slate-800 dark:text-slate-500 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {!readOnly && (
              <div className="grid grid-cols-1 xs:grid-cols-2 sm:flex sm:flex-nowrap items-center gap-2 sm:shrink-0">
                <button
                  type="button"
                  disabled={inspecting || savingNew}
                  onClick={() => {
                    if (matchedExistingForInput) {
                      const targetId = matchedExistingForInput.id;
                      startEditItem(matchedExistingForInput);
                      setLinkInput('');
                      window.requestAnimationFrame(() => {
                        document
                          .getElementById(`research-card-${targetId}`)
                          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      });
                      return;
                    }
                    void handleOpenDraftFromLink();
                  }}
                  className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 sm:py-3 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  <Pencil className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>
                    {matchedExistingForInput
                      ? 'Modifica scheda'
                      : linkInput.trim()
                        ? 'Anteprima / Modifica'
                        : 'Inserimento manuale'}
                  </span>
                </button>
                <button
                  type="submit"
                  disabled={!linkInput.trim() || inspecting || savingNew}
                  className={`min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 sm:py-3 text-xs sm:text-sm font-semibold rounded-xl shadow-sm transition-colors whitespace-nowrap disabled:opacity-50 ${
                    matchedExistingForInput
                      ? 'text-white bg-amber-600 hover:bg-amber-700 dark:text-slate-950 dark:bg-amber-400 dark:hover:bg-amber-300 shadow-amber-600/20'
                      : 'text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 shadow-sky-600/20'
                  }`}
                >
                  {inspecting || savingNew ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>
                        {savingNew
                          ? 'Salvo...'
                          : matchedExistingForInput
                            ? 'Aggiorno dal sito...'
                            : 'Estraggo dati...'}
                      </span>
                    </>
                  ) : matchedExistingForInput ? (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>Aggiorna dal sito</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      <span>Aggiungi link</span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {matchedExistingForInput && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-300/80 dark:border-amber-500/35 text-xs text-amber-900 dark:text-amber-200">
              <span className="min-w-0 truncate">
                <span className="font-semibold">Prodotto già in lista:</span>{' '}
                <span>{getEffectiveItem(matchedExistingForInput).title}</span>
              </span>
              <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300 shrink-0">
                Premi Invio o &quot;Aggiorna dal sito&quot; per confrontare e aggiornare la scheda
              </span>
            </div>
          )}
        </form>

        {/* Optional Draft Review Form */}
        {draftOpen && !readOnly && (
          <form
            id="research-draft-form"
            onSubmit={handleSaveDraft}
            className="mt-3 bg-slate-50 dark:bg-slate-950/90 border border-sky-300 dark:border-sky-500/30 rounded-2xl sm:rounded-xl p-4 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="font-semibold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {isHomeWorkCategory(draftCategory)
                    ? 'Nuova voce Lavori & Finiture'
                    : 'Anteprima & Dettagli prodotto prima del salvataggio'}
                </span>
              </span>
              <button
                type="button"
                aria-label="Chiudi anteprima"
                onClick={() => setDraftOpen(false)}
                className="w-10 h-10 sm:w-8 sm:h-8 inline-flex items-center justify-center rounded-xl sm:rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:text-slate-200 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {draftImageUrl && /^https?:\/\/.+/.test(draftImageUrl) && (
              <div className="flex items-center gap-3 p-2.5 bg-white dark:bg-slate-900/80 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-lg">
                <div className="w-16 h-16 rounded-lg bg-white border border-slate-200 dark:border-slate-700 overflow-hidden shrink-0 flex items-center justify-center p-1">
                  <img
                    src={draftImageUrl}
                    alt={draftTitle || 'Anteprima'}
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-slate-900 dark:text-slate-200 line-clamp-2">
                    {draftTitle || 'Anteprima immagine trovata dal sito'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                    <span className="tabular-nums">{draftPrice ? `${draftPrice} €` : 'Prezzo non rilevato'}</span>
                    {draftStatus === 'acquistato' && draftPaidPrice && (
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium tabular-nums">
                        · Pagato {draftPaidPrice} €
                      </span>
                    )}
                    {draftColor && (
                      <span className="inline-flex items-center gap-1" title={`Colore: ${draftColor}`}>
                        <ColorSwatchDot color={draftColor} size="sm" />
                        <span>{draftColor}</span>
                      </span>
                    )}
                    {draftSize && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-[10px]">
                        {draftSize}
                      </span>
                    )}
                    {draftBrand && <span>· {draftBrand}</span>}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div className="sm:col-span-2 lg:col-span-1 space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Titolo prodotto *</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Es. Apple Custodia MagSafe in tessuto TechWoven..."
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Prezzo online (€ opz.)</label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  max="1000000"
                  value={draftPrice}
                  onChange={(e) => setDraftPrice(e.target.value)}
                  placeholder="Es. 58.00"
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              {draftStatus === 'acquistato' && (
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Prezzo pagato all&apos;acquisto (€ opz.)</label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max="1000000"
                    value={draftPaidPrice}
                    onChange={(e) => setDraftPaidPrice(e.target.value)}
                    placeholder="Es. 49.90"
                    className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-emerald-700 dark:text-emerald-200 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              )}

              <div className="sm:col-span-2 lg:col-span-2 space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {isHomeWorkCategory(draftCategory) ? 'Link URL (opzionale per lavori)' : 'Link URL prodotto *'}
                </label>
                <input
                  type="text"
                  inputMode="url"
                  required={!isHomeWorkCategory(draftCategory)}
                  maxLength={1000}
                  value={draftUrl}
                  onChange={(e) => setDraftUrl(e.target.value)}
                  placeholder={isHomeWorkCategory(draftCategory) ? 'Opzionale (es. link preventivo o scheda)' : 'https://...'}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  {isHomeWorkCategory(draftCategory) ? 'Fornitore / Impresa *' : 'Negozio / Sito *'}
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draftStore}
                  onChange={(e) => setDraftStore(e.target.value)}
                  placeholder={isHomeWorkCategory(draftCategory) ? 'Es. Imbianchino, Negozio parati' : 'Es. Amazon, MediaWorld'}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Marca</label>
                <input
                  type="text"
                  maxLength={60}
                  value={draftBrand}
                  onChange={(e) => setDraftBrand(e.target.value)}
                  placeholder="Es. Apple, Electrolux..."
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Modello / Codice / ASIN</label>
                <input
                  type="text"
                  maxLength={80}
                  value={draftModel}
                  onChange={(e) => setDraftModel(e.target.value)}
                  placeholder="Es. B0HJB2DT3H"
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Stanza di casa</label>
                <select
                  value={draftRoom}
                  onChange={(e) => setDraftRoom(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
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
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Categoria</label>
                <select
                  value={draftCategory}
                  onChange={(e) => setDraftCategory(e.target.value as ProductResearchCategory)}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Stato</label>
                <select
                  value={draftStatus}
                  onChange={(e) => {
                    const nextStatus = e.target.value as ProductResearchStatus;
                    setDraftStatus(nextStatus);
                    if (nextStatus !== 'acquistato') {
                      setDraftPaidPrice('');
                    }
                  }}
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">URL Immagine</label>
                <input
                  type="text"
                  inputMode="url"
                  maxLength={1000}
                  value={draftImageUrl}
                  onChange={(e) => setDraftImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Colore / Finitura</label>
                <ColorFieldInput
                  value={draftColor}
                  onChange={setDraftColor}
                  onCommit={(nextVal, prevVal) => {
                    setDraftTitle((prev) =>
                      replaceColorInTitle(prev, nextVal, prevVal, draftAvailableColors).slice(
                        0,
                        160
                      )
                    );
                    const variantImg = findColorImageUrl(draftColorImages, nextVal);
                    if (variantImg) setDraftImageUrl(variantImg);
                  }}
                  options={draftAvailableColors}
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Taglia / Capacità</label>
                <SizeFieldInput
                  value={draftSize}
                  onChange={setDraftSize}
                  onCommit={(nextVal, prevVal) => {
                    setDraftTitle((prev) =>
                      replaceSizeInTitle(prev, nextVal, prevVal, draftAvailableSizes).slice(0, 160)
                    );
                    const variantPrice = findSizePrice(draftSizePrices, nextVal);
                    if (typeof variantPrice === 'number') {
                      setDraftPrice(String(variantPrice));
                    }
                  }}
                  options={draftAvailableSizes}
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Specifiche tecniche (Etichetta: Valore, una per riga)
                  </label>
                  <textarea
                    rows={5}
                    value={draftTechSpecs}
                    onChange={(e) => setDraftTechSpecs(e.target.value)}
                    placeholder="Es. Sistema operativo: iOS&#10;Capacità della memoria: 1 TB&#10;Materiale: Polipropilene fiberglass&#10;Altezza schienale: 90 cm"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 resize-y"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      Informazioni &amp; Punti chiave (descrizioni dal sito)
                    </label>
                    <span
                      className={`text-[10px] font-mono tabular-nums ${
                        joinSpecsAndInfo(draftTechSpecs, draftInfoText).length > 1900
                          ? 'text-indigo-600 dark:text-indigo-300 font-semibold'
                          : 'text-slate-500'
                      }`}
                    >
                      {joinSpecsAndInfo(draftTechSpecs, draftInfoText).length}/2000
                    </span>
                  </div>
                  <textarea
                    rows={5}
                    value={draftInfoText}
                    onChange={(e) => setDraftInfoText(e.target.value)}
                    placeholder="Es. • DESIGN UNIBODY — In alluminio forgiato a caldo...&#10;• CUSCINI — Sfoderabili con zip, piedini antiscivolo"
                    className="w-full px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 resize-y"
                  />
                </div>
              </div>

              <div className="sm:col-span-2 lg:col-span-3 space-y-1">
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400">Note personali (opzionale)</label>
                <input
                  type="text"
                  maxLength={400}
                  value={draftNotes}
                  onChange={(e) => setDraftNotes(e.target.value)}
                  placeholder="Es. misure, confronto con altro modello, codice sconto..."
                  className="w-full min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-base sm:text-xs bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3 pt-1">
                <label
                  htmlFor="researchDraftFamilyWarranty"
                  className="w-full sm:w-auto min-h-[44px] sm:min-h-0 inline-flex items-center gap-2.5 px-3.5 py-2.5 sm:px-3 sm:py-2 rounded-xl sm:rounded-lg border border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/35 dark:bg-emerald-950/20 text-emerald-900 dark:text-emerald-200 cursor-pointer select-none"
                >
                  <input
                    id="researchDraftFamilyWarranty"
                    type="checkbox"
                    checked={draftFamilyWarranty}
                    onChange={(e) => setDraftFamilyWarranty(e.target.checked)}
                    className="w-5 h-5 sm:w-4 sm:h-4 accent-emerald-600 rounded cursor-pointer"
                  />
                  <ShieldCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="font-medium">Coperto da Assicurazione Extra Family</span>
                </label>
              </div>
            </div>

            {/* Draft Attachments Queue & Detected Official Documents */}
            <div className="border-t border-slate-200 dark:border-slate-800 pt-3 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="font-medium text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Allega file a questo prodotto (PDF, ricevute, foto)</span>
                </span>
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <select
                    value={draftAttachmentType}
                    onChange={(e) => setDraftAttachmentType(e.target.value as ArticleAttachmentType)}
                    className="flex-1 sm:flex-initial min-h-[44px] sm:min-h-0 px-3 sm:px-2 py-2 sm:py-1 text-base sm:text-[11px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-xl sm:rounded-lg text-slate-800 dark:text-slate-200 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                  >
                    {ATTACHMENT_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <label className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:px-2.5 sm:py-1 bg-white hover:bg-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 rounded-xl sm:rounded-lg text-xs font-medium cursor-pointer transition-colors shrink-0">
                    <Upload className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-sky-600 dark:text-sky-400" />
                    <span>Scegli file</span>
                    <input
                      type="file"
                      multiple
                      accept="application/pdf,.pdf,image/*,.doc,.docx,.txt"
                      onChange={(e) => void handleQueueDraftFiles(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              {draftFoundDocuments.length > 0 && (() => {
                const selectedDraftCount = draftFoundDocuments.filter((d) => !d.excluded).length;
                const olderDraftCount = draftFoundDocuments.filter((d) => Boolean(d.isOlderVersion)).length;
                return (
                  <div className="space-y-1.5">
                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                      Documenti ufficiali rilevati ({selectedDraftCount} selezionati su {draftFoundDocuments.length}
                      {olderDraftCount > 0 ? ` · ${olderDraftCount} versioni vecchie escluse di default` : ''} — clicca per includere/escludere):
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {draftFoundDocuments.map((docLink) => {
                        const isExcluded = Boolean(docLink.excluded);
                        const isOlder = Boolean(docLink.isOlderVersion);
                        return (
                          <button
                            key={docLink.url}
                            type="button"
                            onClick={() =>
                              setDraftFoundDocuments((prev) =>
                                prev.map((d) =>
                                  d.url === docLink.url ? { ...d, excluded: !d.excluded } : d
                                )
                              )
                            }
                            title={
                              isExcluded
                                ? 'Versione esclusa al salvataggio — clicca per includere'
                                : 'Incluso al salvataggio — clicca per escludere'
                            }
                            className={`min-h-[42px] sm:min-h-0 inline-flex items-center gap-2 sm:gap-1.5 px-3 py-2 sm:px-2.5 sm:py-1 rounded-xl sm:rounded-lg text-xs sm:text-[11px] border transition-colors text-left ${
                              isExcluded
                                ? isOlder
                                  ? 'bg-amber-50/45 border-dashed border-amber-300/80 text-amber-800/75 dark:bg-amber-950/15 dark:border-amber-500/35 dark:text-amber-200/70 opacity-80 hover:opacity-100'
                                  : 'bg-slate-100/70 border-dashed border-slate-300 text-slate-500 dark:bg-slate-900/50 dark:border-slate-700 dark:text-slate-400 opacity-75 hover:opacity-100'
                                : isOlder
                                  ? 'bg-amber-50 border-amber-400 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400/70 dark:text-amber-100'
                                  : 'bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-200'
                            }`}
                          >
                            <span
                              className={`inline-flex items-center justify-center w-4 h-4 sm:w-3.5 sm:h-3.5 rounded border shrink-0 ${
                                isExcluded
                                  ? 'border-slate-400 dark:border-slate-500 bg-white/60 dark:bg-slate-950/40'
                                  : isOlder
                                    ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                                    : 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950'
                              }`}
                            >
                              {!isExcluded && <Check className="w-3 h-3 sm:w-2.5 sm:h-2.5" />}
                            </span>
                            <span className={`truncate max-w-[180px] sm:max-w-[200px] ${isExcluded ? 'line-through' : 'font-medium'}`}>
                              {docLink.title}
                            </span>
                            {isOlder && (
                              <span className="px-1 py-0.2 rounded text-[9px] font-semibold bg-amber-200/80 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200">
                                {isExcluded ? 'Vecchia · esclusa' : 'Vecchia · inclusa'}
                              </span>
                            )}
                            <a
                              href={docLink.url}
                              target="_blank"
                              rel="noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              title="Apri anteprima originale in nuova scheda"
                              className="p-1.5 sm:p-0.5 text-sky-600 hover:text-sky-800 dark:text-sky-300 dark:hover:text-sky-100"
                            >
                              <ExternalLink className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                            </a>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
              {draftAttachments.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {draftAttachments.map((att) => {
                    const attMeta = getAttachmentTypeMeta(att.docType);
                    return (
                      <span
                        key={att.id}
                        className="inline-flex flex-wrap sm:flex-nowrap items-center gap-2 sm:gap-1.5 px-3 py-2 sm:px-2.5 sm:py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl sm:rounded-lg text-xs sm:text-[11px] text-slate-800 dark:text-slate-200 max-w-full"
                      >
                        <FileText className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span className="truncate max-w-[140px]">{att.file.name}</span>
                        <select
                          value={att.docType}
                          aria-label={`Tipo per ${att.file.name}`}
                          onChange={(e) => {
                            const nextType = e.target.value as ArticleAttachmentType;
                            setDraftAttachments((prev) =>
                              prev.map((x) =>
                                x.id === att.id ? { ...x, docType: nextType } : x
                              )
                            );
                          }}
                          className={`min-h-[36px] sm:min-h-0 px-2 py-1 sm:px-1.5 sm:py-0.5 rounded-lg sm:rounded border text-base sm:text-[10px] font-medium cursor-pointer dark:[color-scheme:dark] focus:outline-none ${attMeta.badgeClass}`}
                        >
                          {ATTACHMENT_TYPE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100">
                              {opt.label}
                            </option>
                          ))}
                        </select>
                        <span className="text-slate-500">({formatFileSize(att.file.size)})</span>
                        <button
                          type="button"
                          aria-label={`Rimuovi ${att.file.name}`}
                          onClick={() =>
                            setDraftAttachments((prev) => prev.filter((x) => x.id !== att.id))
                          }
                          className="w-8 h-8 sm:w-auto sm:h-auto inline-flex items-center justify-center text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg"
                        >
                          <X className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
              <button
                type="button"
                onClick={() => setDraftOpen(false)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-900 dark:border-slate-700 rounded-xl sm:rounded-lg"
              >
                Annulla
              </button>
              <button
                type="submit"
                disabled={savingNew}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 sm:py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl sm:rounded-lg disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                {savingNew ? 'Salvataggio...' : 'Salva prodotto'}
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="space-y-4 sm:space-y-6">
        {/* Summary Header, Rooms Bar, Filters & View Mode Switcher */}
        {(() => {
        const toggleRoomFilter = (roomKey: 'none' | ResearchRoomId) => {
          setSelectedRooms((prev) =>
            prev.includes(roomKey)
              ? prev.filter((r) => r !== roomKey)
              : [...prev, roomKey]
          );
        };

        const activeFilterCount =
          (searchText.trim() ? 1 : 0) +
          (statusFilter !== 'all' ? 1 : 0) +
          (selectedRooms.length > 0 ? 1 : 0) +
          (categoryFilter !== 'all' ? 1 : 0) +
          (brandFilter !== 'all' ? 1 : 0) +
          (storeFilter !== 'all' ? 1 : 0) +
          (onlyExtraFamily ? 1 : 0);
        const hasActiveFilters = activeFilterCount > 0;

        const resetAllFilters = () => {
          setSearchText('');
          setStatusFilter('all');
          setSelectedRooms([]);
          setCategoryFilter('all');
          setBrandFilter('all');
          setStoreFilter('all');
          setOnlyExtraFamily(false);
        };

        const activeChips: Array<{ key: string; label: string; onClear: () => void }> = [];
        if (searchText.trim()) {
          activeChips.push({
            key: 'search',
            label: `Ricerca: "${searchText.trim()}"`,
            onClear: () => setSearchText(''),
          });
        }
        selectedRooms.forEach((rmKey) => {
          activeChips.push({
            key: `room_${rmKey}`,
            label: `Stanza: ${
              rmKey === 'none' ? 'Non assegnata' : getResearchRoomLabel(rmKey) || rmKey
            }`,
            onClear: () => setSelectedRooms((prev) => prev.filter((r) => r !== rmKey)),
          });
        });
        if (categoryFilter !== 'all') {
          activeChips.push({
            key: 'category',
            label: `Categoria: ${getCategoryLabel(categoryFilter)}`,
            onClear: () => setCategoryFilter('all'),
          });
        }
        if (brandFilter !== 'all') {
          activeChips.push({
            key: 'brand',
            label: `Marca: ${brandFilter === 'none' ? 'Senza marca' : brandFilter}`,
            onClear: () => setBrandFilter('all'),
          });
        }
        if (storeFilter !== 'all') {
          activeChips.push({
            key: 'store',
            label: `Negozio: ${storeFilter}`,
            onClear: () => setStoreFilter('all'),
          });
        }
        if (statusFilter !== 'all') {
          activeChips.push({
            key: 'status',
            label: `Stato: ${getStatusMeta(statusFilter).label}`,
            onClear: () => setStatusFilter('all'),
          });
        }
        if (onlyExtraFamily) {
          activeChips.push({
            key: 'extraFamily',
            label: 'Solo Assicurazione Extra Family',
            onClear: () => setOnlyExtraFamily(false),
          });
        }

        const advancedFilterCount =
          (categoryFilter !== 'all' ? 1 : 0) +
          (brandFilter !== 'all' ? 1 : 0) +
          (storeFilter !== 'all' ? 1 : 0) +
          (statusFilter !== 'all' ? 1 : 0);

        const selectBaseClass =
          'w-full sm:w-auto min-w-0 max-w-full min-h-[44px] sm:min-h-0 px-3 py-2 text-base sm:text-xs rounded-xl sm:rounded-lg border [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-sky-500 transition-colors';
        const selectInactiveClass =
          'text-slate-800 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700';
        const selectActiveClass =
          'text-sky-800 dark:text-sky-100 font-semibold bg-sky-50 dark:bg-sky-500/15 border-sky-500 dark:border-sky-400/80 ring-1 ring-sky-500/25 dark:ring-sky-400/25';

        const activeSectionTitle =
          selectedRooms.length === 0
            ? 'La mia lista'
            : selectedRooms.length <= 2
            ? selectedRooms
                .map((rmKey) =>
                  rmKey === 'none' ? 'Non assegnata' : getResearchRoomLabel(rmKey)
                )
                .join(' · ')
            : `${selectedRooms.length} stanze selezionate`;

        return (
          <>
            <section
              className={`bg-white dark:bg-slate-900 border rounded-2xl sm:rounded-xl p-4 sm:p-5 space-y-4 transition-colors shadow-xs dark:shadow-none ${
                hasActiveFilters
                  ? 'border-sky-400 dark:border-sky-500/45 ring-1 ring-sky-500/15'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              {/* Row 1: Summary Title + Page Totals + View Switcher & Copy List */}
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 min-w-0">
                <div className="flex items-start gap-2 min-w-0 md:shrink-0">
                  <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                    <span>Spazio personale</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {allResearches.length}{' '}
                      {allResearches.length === 1 ? 'articolo aggiunto' : 'articoli aggiunti'}
                    </span>
                    {kpis.toBuy > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-sky-600 dark:text-sky-300 tabular-nums font-medium">
                          {kpis.toBuy} da acquistare
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 tracking-tight mt-0.5 truncate">
                    {activeSectionTitle}
                  </h3>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center md:justify-end gap-3 sm:gap-5 min-w-0">
                  {/* Totals */}
                  <div className="flex items-start justify-between sm:justify-start gap-3 sm:gap-5 min-w-0">
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        Valore totale pagina
                      </div>
                      <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100 leading-tight mt-0.5 whitespace-nowrap">
                        {formatEuroIt(pageTotals.listTotal)}
                      </div>
                      {lavoriTotals.itemCount > 0 && categoryFilter === 'all' && (
                        <div className="text-[10.5px] text-amber-700 dark:text-amber-300 tabular-nums mt-0.5 whitespace-nowrap">
                          incl. {formatEuroIt(lavoriTotals.listTotal)} Lavori
                        </div>
                      )}
                    </div>

                    <div className="w-px h-10 bg-slate-200 dark:bg-slate-800 self-center shrink-0" aria-hidden="true" />

                    <div className="min-w-0 text-right sm:text-left">
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        Totale pagato
                      </div>
                      <div className="text-lg sm:text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 leading-tight mt-0.5 whitespace-nowrap">
                        {formatEuroIt(pageTotals.paidTotal)}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5 whitespace-nowrap">
                        su {pageTotals.paidCount} su {pageTotals.itemCount}{' '}
                        {pageTotals.itemCount === 1 ? 'articolo' : 'articoli'}
                      </div>
                    </div>
                  </div>

                  <div
                    className="hidden sm:block w-px h-10 bg-slate-200 dark:bg-slate-800 shrink-0"
                    aria-hidden="true"
                  />

                  {/* View Mode Toggle + Independent Room Grouping + Copy List */}
                  <div className="w-full sm:w-auto flex flex-wrap items-center gap-2 min-w-0">
                    <div
                      role="group"
                      aria-label="Modalità visualizzazione"
                      className="flex-1 sm:flex-initial inline-flex items-center p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl shrink-0"
                    >
                      <button
                        type="button"
                        onClick={() => handleChangeViewMode('list')}
                        aria-pressed={viewMode === 'list'}
                        className={`flex-1 sm:flex-initial min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          viewMode === 'list'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-xs'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        <List className="w-3.5 h-3.5" />
                        <span>Elenco</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeViewMode('grid')}
                        aria-pressed={viewMode === 'grid'}
                        className={`flex-1 sm:flex-initial min-h-[38px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 sm:px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                          viewMode === 'grid'
                            ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold shadow-xs'
                            : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                        }`}
                      >
                        <LayoutGrid className="w-3.5 h-3.5" />
                        <span>Griglia</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleToggleGroupByRoom}
                      aria-pressed={groupByRoom}
                      title="Dividi i risultati per stanze (compatibile sia con Griglia che con Elenco)"
                      className={`flex-1 sm:flex-initial min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap ${
                        groupByRoom
                          ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700'
                      }`}
                    >
                      <Home className="w-3.5 h-3.5 shrink-0" />
                      <span>Dividi per stanze</span>
                    </button>

                    <button
                      type="button"
                      disabled={filteredResearches.length === 0}
                      onClick={() => void handleCopyFilteredList()}
                      title="Copia riepilogo della lista filtrata negli appunti"
                      className="w-full sm:w-auto min-h-[42px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 rounded-xl transition-colors whitespace-nowrap disabled:opacity-50"
                    >
                      {listCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          <span className="text-emerald-700 dark:text-emerald-300">Lista copiata</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                          <span>Copia lista</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-slate-800/80" />

              {/* Row 2: Stanze Single-Line Bar (Multi-select Dropdown + Active Quick Chips) */}
              <div className="flex items-center gap-2 min-w-0">
                <div ref={roomMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setRoomMenuOpen((prev) => !prev)}
                    aria-expanded={roomMenuOpen}
                    aria-haspopup="listbox"
                    title="Seleziona una o più stanze da filtrare"
                    className={`min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs rounded-xl sm:rounded-lg border transition-colors whitespace-nowrap ${
                      selectedRooms.length > 0
                        ? 'bg-sky-50 text-sky-800 border-sky-500 dark:bg-sky-500/15 dark:text-sky-100 dark:border-sky-400/80 ring-1 ring-sky-500/25 dark:ring-sky-400/25 font-semibold'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400 dark:bg-slate-950 dark:text-slate-200 dark:border-slate-800 dark:hover:border-slate-700'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>
                      {selectedRooms.length === 0
                        ? 'Stanze'
                        : selectedRooms.length === 1
                        ? selectedRooms[0] === 'none'
                          ? 'Non assegnata'
                          : getResearchRoomLabel(selectedRooms[0])
                        : `${selectedRooms.length} stanze`}
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                        roomMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {roomMenuOpen && (
                    <div
                      role="listbox"
                      aria-multiselectable="true"
                      aria-label="Seleziona una o più stanze"
                      className="absolute left-0 top-full mt-1.5 z-40 w-72 sm:w-64 max-w-[calc(100vw-2.5rem)] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl p-2 space-y-1"
                    >
                      <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-200 dark:border-slate-800/80 mb-1">
                        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          Seleziona più stanze
                        </span>
                        {selectedRooms.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setSelectedRooms([])}
                            className="text-xs sm:text-[11px] font-medium text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 py-1 px-1.5"
                          >
                            Mostra tutte
                          </button>
                        )}
                      </div>

                      <div className="max-h-72 overflow-y-auto space-y-0.5 pr-0.5">
                        {RESEARCH_ROOMS.map((rm) => {
                          const count = roomStats.counts[rm.id] || 0;
                          const isSelected = selectedRooms.includes(rm.id);
                          return (
                            <button
                              key={rm.id}
                              type="button"
                              role="option"
                              aria-selected={isSelected}
                              onClick={() => toggleRoomFilter(rm.id)}
                              className={`w-full min-h-[42px] sm:min-h-0 flex items-center justify-between gap-2 px-3 py-2 sm:px-2.5 sm:py-1.5 text-sm sm:text-xs rounded-lg transition-colors text-left ${
                                isSelected
                                  ? 'bg-sky-50 text-sky-900 dark:bg-sky-500/20 dark:text-sky-100 font-semibold'
                                  : count > 0
                                  ? 'text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800/80'
                                  : 'text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800/60 dark:hover:text-slate-300'
                              }`}
                            >
                              <span className="inline-flex items-center gap-2.5 sm:gap-2 min-w-0">
                                <span
                                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                    isSelected
                                      ? 'bg-sky-600 border-sky-600 text-white dark:bg-sky-400 dark:border-sky-400 dark:text-slate-950'
                                      : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                </span>
                                <span className="truncate">{rm.label}</span>
                              </span>
                              <span className="text-xs sm:text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                                {count}
                              </span>
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          role="option"
                          aria-selected={selectedRooms.includes('none')}
                          onClick={() => toggleRoomFilter('none')}
                          className={`w-full min-h-[42px] sm:min-h-0 flex items-center justify-between gap-2 px-3 py-2 sm:px-2.5 sm:py-1.5 text-sm sm:text-xs rounded-lg transition-colors text-left ${
                            selectedRooms.includes('none')
                              ? 'bg-sky-50 text-sky-900 dark:bg-sky-500/20 dark:text-sky-100 font-semibold'
                              : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5 sm:gap-2 min-w-0">
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                                selectedRooms.includes('none')
                                  ? 'bg-sky-600 border-sky-600 text-white dark:bg-sky-400 dark:border-sky-400 dark:text-slate-950'
                                  : 'border-slate-300 bg-white dark:border-slate-700 dark:bg-slate-950'
                              }`}
                            >
                              {selectedRooms.includes('none') && (
                                <Check className="w-3 h-3 stroke-[3]" />
                              )}
                            </span>
                            <span className="truncate">Non assegnata</span>
                          </span>
                          <span className="text-xs sm:text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                            {roomStats.unassigned}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="w-px h-5 bg-slate-200 dark:bg-slate-800 shrink-0" aria-hidden="true" />

                <div className="flex items-center gap-1.5 flex-nowrap overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden min-w-0 flex-1 py-0.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRooms([])}
                    className={`min-h-[40px] sm:min-h-0 px-3 py-2 sm:py-1.5 text-xs rounded-xl sm:rounded-lg border transition-colors whitespace-nowrap tabular-nums shrink-0 ${
                      selectedRooms.length === 0
                        ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500 font-semibold'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400 hover:text-slate-900 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:text-slate-100'
                    }`}
                  >
                    Tutte ({allResearches.length})
                  </button>

                  {RESEARCH_ROOMS.map((rm) => {
                    const count = roomStats.counts[rm.id] || 0;
                    const isActive = selectedRooms.includes(rm.id);
                    if (count === 0 && !isActive) return null;
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => toggleRoomFilter(rm.id)}
                        title={
                          isActive
                            ? `Rimuovi ${rm.label} dal filtro`
                            : `Aggiungi ${rm.label} al filtro (multi-selezione)`
                        }
                        className={`min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs rounded-xl sm:rounded-lg border transition-colors whitespace-nowrap tabular-nums shrink-0 ${
                          isActive
                            ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500 font-semibold'
                            : 'bg-slate-50 text-slate-700 border-slate-300 hover:border-slate-400 hover:text-slate-900 dark:bg-slate-950 dark:text-slate-200 dark:border-slate-800 dark:hover:border-slate-700 dark:hover:text-white'
                        }`}
                      >
                        {isActive && <Check className="w-3 h-3 shrink-0" />}
                        <span>
                          {rm.label}
                          {count > 0 ? ` (${count})` : ''}
                        </span>
                      </button>
                    );
                  })}

                  {(roomStats.unassigned > 0 || selectedRooms.includes('none')) && (
                    <button
                      type="button"
                      aria-pressed={selectedRooms.includes('none')}
                      onClick={() => toggleRoomFilter('none')}
                      title={
                        selectedRooms.includes('none')
                          ? 'Rimuovi Non assegnata dal filtro'
                          : 'Aggiungi Non assegnata al filtro (multi-selezione)'
                      }
                      className={`min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 sm:py-1.5 text-xs rounded-xl sm:rounded-lg border transition-colors whitespace-nowrap tabular-nums shrink-0 ${
                        selectedRooms.includes('none')
                          ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-500 dark:text-slate-950 dark:border-sky-500 font-semibold'
                          : 'bg-slate-100 text-slate-700 border-slate-300 hover:border-slate-400 hover:text-slate-900 dark:bg-slate-800/75 dark:text-slate-300 dark:border-slate-700/80 dark:hover:border-slate-600 dark:hover:text-slate-100'
                      }`}
                    >
                      {selectedRooms.includes('none') && <Check className="w-3 h-3 shrink-0" />}
                      <span>Non assegnata ({roomStats.unassigned})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Row 3: Search + Mobile Quick Status & Filters Toggle + Desktop Filters */}
              <div className="space-y-2.5 lg:space-y-0 flex flex-col lg:flex-row lg:flex-wrap lg:items-center lg:gap-2.5 min-w-0">
                <div className="flex items-center gap-2 w-full lg:flex-1 lg:min-w-[220px]">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className={`w-4 h-4 sm:w-3.5 sm:h-3.5 absolute left-3.5 sm:left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
                        searchText.trim() ? 'text-sky-600 dark:text-sky-300' : 'text-slate-400'
                      }`}
                    />
                    <input
                      type="text"
                      value={searchText}
                      onChange={(e) => setSearchText(e.target.value)}
                      placeholder="Filtra nome, marca, negozio, stanza..."
                      className={`w-full h-11 sm:h-9 pl-10 sm:pl-9 ${
                        searchText.trim() ? 'pr-10 sm:pr-8' : 'pr-3'
                      } text-base sm:text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-2xl sm:rounded-lg border focus:outline-none focus:border-sky-500 transition-colors ${
                        searchText.trim()
                          ? 'bg-sky-50 dark:bg-sky-500/10 border-sky-500 dark:border-sky-400/80 ring-1 ring-sky-500/20'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800'
                      }`}
                    />
                    {searchText.trim() && (
                      <button
                        type="button"
                        onClick={() => setSearchText('')}
                        aria-label="Cancella ricerca"
                        title="Cancella testo di ricerca"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 rounded-lg"
                      >
                        <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Mobile Filters Accordion Button */}
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((prev) => !prev)}
                    aria-expanded={mobileFiltersOpen}
                    className={`sm:hidden min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-2xl border transition-colors shrink-0 ${
                      mobileFiltersOpen || advancedFilterCount > 0
                        ? 'bg-sky-50 text-sky-800 border-sky-400 dark:bg-sky-500/15 dark:text-sky-100 dark:border-sky-400/70'
                        : 'bg-slate-50 text-slate-700 border-slate-300 dark:bg-slate-950 dark:text-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4 shrink-0" />
                    <span>Filtri</span>
                    {advancedFilterCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-md bg-sky-600 text-white dark:bg-sky-400 dark:text-slate-950 text-[10px] font-bold tabular-nums">
                        {advancedFilterCount}
                      </span>
                    )}
                  </button>
                </div>

                {/* Mobile Thumb-Swipeable Status Filter Bar */}
                <div className="sm:hidden flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden -mx-1 px-1 py-0.5">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                      statusFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                        : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    Tutti ({allResearches.length})
                  </button>
                  {STATUS_OPTIONS.map((st) => (
                    <button
                      key={st.value}
                      type="button"
                      onClick={() => setStatusFilter(st.value)}
                      className={`min-h-[40px] px-3 py-1.5 text-xs font-semibold rounded-xl whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                        statusFilter === st.value
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-950'
                          : 'bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {st.label} ({statusCounts[st.value]})
                    </button>
                  ))}
                </div>

                <div
                  className={`${
                    mobileFiltersOpen ? 'grid' : 'hidden sm:flex'
                  } grid-cols-1 sm:flex sm:flex-wrap sm:items-center gap-2 w-full lg:w-auto min-w-0`}
                >
                  <select
                    value={categoryFilter}
                    onChange={(e) =>
                      setCategoryFilter(e.target.value as 'all' | ProductResearchCategory)
                    }
                    aria-label="Filtra per categoria"
                    className={`${selectBaseClass} ${
                      categoryFilter !== 'all' ? selectActiveClass : selectInactiveClass
                    }`}
                  >
                    <option value="all">Tutte le categorie ({allResearches.length})</option>
                    {CATEGORY_OPTIONS.map((c) => {
                      const count = categoryCounts[c.value] || 0;
                      return (
                        <option key={c.value} value={c.value}>
                          {c.label}
                          {count > 0 ? ` (${count})` : ''}
                        </option>
                      );
                    })}
                  </select>

                  <select
                    value={brandFilter}
                    onChange={(e) => setBrandFilter(e.target.value)}
                    aria-label="Filtra per marca"
                    className={`${selectBaseClass} ${
                      brandFilter !== 'all' ? selectActiveClass : selectInactiveClass
                    }`}
                  >
                    <option value="all">Tutte le marche</option>
                    {hasUnbranded && <option value="none">Senza marca</option>}
                    {availableBrands.map((br) => (
                      <option key={br} value={br}>
                        {br}
                      </option>
                    ))}
                  </select>

                  <select
                    value={storeFilter}
                    onChange={(e) => setStoreFilter(e.target.value)}
                    aria-label="Filtra per negozio"
                    className={`${selectBaseClass} ${
                      storeFilter !== 'all' ? selectActiveClass : selectInactiveClass
                    }`}
                  >
                    <option value="all">Tutti i negozi</option>
                    {availableStores.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>

                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | ProductResearchStatus)
                    }
                    aria-label="Filtra per stato"
                    className={`hidden sm:block ${selectBaseClass} ${
                      statusFilter !== 'all' ? selectActiveClass : selectInactiveClass
                    }`}
                  >
                    <option value="all">Tutti gli stati ({allResearches.length})</option>
                    {STATUS_OPTIONS.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label} ({statusCounts[st.value]})
                      </option>
                    ))}
                  </select>

                  <SplitSortControl
                    value={sortField}
                    direction={sortDirection}
                    options={
                      [
                        { key: 'title', label: 'Nome', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                        { key: 'price', label: 'Prezzo', defaultDir: 'asc', ascLabel: 'Crescente (€)', descLabel: 'Decrescente (€)' },
                        { key: 'brand', label: 'Marca', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                        { key: 'store', label: 'Negozio', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                        { key: 'room', label: 'Stanza', defaultDir: 'asc', ascLabel: 'A → Z', descLabel: 'Z → A' },
                        { key: 'status', label: 'Stato', defaultDir: 'asc', ascLabel: 'Crescente', descLabel: 'Decrescente' },
                        { key: 'recent', label: 'Salvato', defaultDir: 'desc', ascLabel: 'Meno recenti', descLabel: 'Più recenti' },
                      ] satisfies SplitSortOption<ResearchSortField>[]
                    }
                    onChangeKey={(key, defaultDir) => {
                      setSortField(key);
                      setSortDirection(defaultDir);
                      updateAppSettings({
                        researchesSortField: key,
                        researchesSortDir: defaultDir,
                      });
                    }}
                    onToggleDirection={() =>
                      setSortDirection((prev) => {
                        const nextDir = prev === 'asc' ? 'desc' : 'asc';
                        updateAppSettings({ researchesSortDir: nextDir });
                        return nextDir;
                      })
                    }
                    ariaLabel="Ordina articoli per"
                    size="sm"
                    className="w-full sm:w-auto"
                  />
                </div>
              </div>

              {hasActiveFilters && (
                <div className="flex flex-wrap items-center gap-1.5 pt-2.5 border-t border-slate-200 dark:border-slate-800/80 text-xs sm:text-[11px]">
                  <span className="text-sky-700 dark:text-sky-300 font-medium mr-1 tabular-nums">
                    Filtri attivi ({filteredResearches.length}/{allResearches.length} risultati):
                  </span>
                  {activeChips.map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={chip.onClear}
                      title="Clicca per rimuovere questo filtro"
                      className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 px-2.5 py-1.5 sm:px-2 sm:py-0.5 max-w-full rounded-lg sm:rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-300 text-sky-800 dark:bg-sky-500/15 dark:hover:bg-sky-500/25 dark:border-sky-400/50 dark:text-sky-200 font-medium transition-colors"
                    >
                      <span className="truncate">{chip.label}</span>
                      <X className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-sky-600 dark:text-sky-300 shrink-0" />
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 px-3 py-1.5 sm:px-2.5 sm:py-0.5 rounded-lg sm:rounded-md text-indigo-700 hover:text-indigo-900 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 dark:text-indigo-200 dark:hover:text-indigo-100 dark:bg-indigo-500/15 dark:hover:bg-indigo-500/25 dark:border-indigo-400/40 transition-colors ml-auto whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                    <span>Azzera filtri ({activeFilterCount})</span>
                  </button>
                </div>
              )}
            </section>

            {/* Product Grid / List */}
            {displayedProductResearches.length === 0 ? (
              allResearches.length > 0 && visibleLavoriItems.length > 0 && categoryFilter === 'all' ? null : (
              <div className="bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-800 rounded-2xl sm:rounded-xl p-8 text-center space-y-3">
                <ShoppingBag className="w-8 h-8 text-slate-400 dark:text-slate-600 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {allResearches.length === 0
                      ? 'Nessun prodotto salvato'
                      : 'Nessun prodotto corrisponde ai filtri selezionati'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {allResearches.length === 0
                      ? 'Incolla un link prodotto nella barra in alto per aggiungerlo subito a questa pagina.'
                      : 'Prova a cambiare ricerca, stanza, negozio o stato.'}
                  </p>
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 sm:px-3.5 sm:py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-xl sm:rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rimuovi tutti i filtri</span>
                  </button>
                )}
              </div>
              )
            ) : (() => {
              const renderResearchCard = (item: ProductResearchRecord) => {
            const isLocalDraft = isLocalDraftId(item.id);
            const effectiveItem = getEffectiveItem(item);
            const hasPendingEdits = Boolean(pendingCardEdits[item.id]);
            const isSavingPendingHere = savingPendingId === item.id;
            const statusMeta = getStatusMeta(effectiveItem.status);
            const isEditing = editingId === item.id;
            const imageBroken = Boolean(effectiveItem.imageUrl) && brokenImages[item.id] === effectiveItem.imageUrl;
            const itemDocs = isLocalDraft
              ? []
              : getDocumentsForResearch(researchDocuments, item.id, effectiveItem.title);
            const itemDocUrlSet = new Set(
              itemDocs.map((d) => (d.cloudUrl || '').split('#')[0].toLowerCase()).filter(Boolean)
            );
            const optionalOlderDocs = !isLocalDraft
              ? (optionalOlderDocsById[item.id] || []).filter(
                  (d) => !itemDocUrlSet.has(d.url.split('#')[0].toLowerCase())
                )
              : [];
            const linkOnlyDocsCount = itemDocs.filter(
              (d) => !d.fileSize && Boolean(d.cloudUrl)
            ).length;
            const archivedDocsCount = itemDocs.length - linkOnlyDocsCount;
            const queuedDraftDocs = isLocalDraft
              ? (pendingDraftFoundDocs[item.id] || []).slice(0, 12)
              : [];
            const allSavedDocsLinkOnly =
              itemDocs.length > 0 &&
              linkOnlyDocsCount === itemDocs.length &&
              queuedDraftDocs.length === 0;
            const totalAttachmentCount =
              itemDocs.length + queuedDraftDocs.filter((d) => !d.excluded).length;
            const specEntries = parseSpecLines(item.specs);
            const filteredSpecEntries = specEntries.filter((entry) => {
              const lowL = entry.label?.toLowerCase();
              const isColorSpec = lowL === 'colore' || lowL === 'color';
              if (isColorSpec && effectiveItem.color) {
                const valNorm = entry.value.trim().toLowerCase();
                const knownColors = [
                  effectiveItem.color,
                  item.color,
                  ...(item.availableColors || []),
                ]
                  .filter(Boolean)
                  .map((c) => String(c).trim().toLowerCase());
                if (knownColors.includes(valNorm)) return false;
              }
              const isSizeSpec =
                lowL === 'taglia' ||
                lowL === 'size' ||
                lowL === 'capacità' ||
                lowL === 'capacità memoria' ||
                lowL === 'capacità di memoria' ||
                lowL === 'capacità della memoria' ||
                lowL === 'dimensione memoria' ||
                lowL === 'dimensioni memoria ram';
              if (isSizeSpec && effectiveItem.size) {
                const valCompact = entry.value.trim().toLowerCase().replace(/\s+/g, '');
                const knownSizes = [
                  effectiveItem.size,
                  item.size,
                  ...(item.availableSizes || []),
                ]
                  .filter(Boolean)
                  .map((s) => String(s).trim().toLowerCase().replace(/\s+/g, ''));
                if (knownSizes.includes(valCompact)) return false;
              }
              return true;
            });
            const isSpecsExpanded = Boolean(expandedSpecsIds[item.id]);
            const defaultVisibleSpecsCount = viewMode === 'list' ? 3 : 5;
            const visibleSpecs = isSpecsExpanded
              ? filteredSpecEntries
              : filteredSpecEntries.slice(0, defaultVisibleSpecsCount);
            const visibleTechSpecs = visibleSpecs.filter(
              (entry) => !entry.isBullet && Boolean(entry.label)
            );
            const visibleDescriptiveSpecs = visibleSpecs.filter(
              (entry) => entry.isBullet || !entry.label
            );

            const baseColorsList = effectiveItem.availableColors || item.availableColors;
            const allAvailableColors =
              baseColorsList && baseColorsList.length > 0
                ? mergePreservedVariantOptions({
                    previousOptions: baseColorsList,
                    extraOptions: [effectiveItem.color, item.color],
                    normalizeKey: normalizeColorOptionKey,
                  }) || []
                : [];
            const baseSizesList = effectiveItem.availableSizes || item.availableSizes;
            const allAvailableSizes =
              baseSizesList && baseSizesList.length > 0
                ? sortSizeOptions(
                    mergePreservedVariantOptions({
                      previousOptions: baseSizesList,
                      extraOptions: [effectiveItem.size, item.size],
                      normalizeKey: normalizeSizeOptionKey,
                    }) || []
                  )
                : [];
            const unavailableVariants =
              unavailableVariantsById[item.id] ?? readCachedUnavailableVariants(item.url);
            const unavailableColorList = unavailableVariants?.colors;
            const unavailableSizeKeys = new Set(
              (unavailableVariants?.sizes || []).map(normalizeSizeOptionKey)
            );
            const isColorsExpanded = Boolean(expandedColorsIds[item.id]);
            const isAttachOpen = Boolean(openAttachmentsIds[item.id]);
            const selectedAttachType = cardAttachType[item.id] || 'scontrino_fattura';
            const isUploadingHere = uploadingResearchId === item.id;
            const isRefreshingHere = refreshingId === item.id;
            const currentRoomId = normalizeResearchRoom(effectiveItem.room) || '';
            const currentRoomLabel = getResearchRoomLabel(effectiveItem.room);
            const localQueueChange = isLocalDraft ? undefined : localQueueChangesById[item.id];
            const pendingEdit = pendingCardEdits[item.id];
            const isFieldQueued = (field: string): boolean =>
              Boolean(localQueueChange?.changedFields.has(field));
            const isFieldStaged = (field: string): boolean => {
              if (!pendingEdit) return false;
              switch (field) {
                case 'color':
                  return pendingEdit.color !== undefined;
                case 'size':
                  return pendingEdit.size !== undefined;
                case 'room':
                  return pendingEdit.room !== undefined;
                case 'status':
                  return pendingEdit.status !== undefined;
                case 'priceEur':
                  return pendingEdit.priceEur !== undefined;
                case 'paidPriceEur':
                  return pendingEdit.paidPriceEur !== undefined;
                case 'title':
                  return pendingEdit.title !== undefined;
                case 'imageUrl':
                  return pendingEdit.imageUrl !== undefined;
                case 'familyWarranty':
                  return pendingEdit.familyWarranty !== undefined;
                case 'attachments':
                  return Boolean(
                    pendingEdit.docTypes && Object.keys(pendingEdit.docTypes).length > 0
                  );
                default:
                  return false;
              }
            };
            const effectiveFamilyWarranty = resolveEffectiveFamilyWarranty(effectiveItem);
            const isExtraFamilyChanged = isFieldQueued('familyWarranty');
            const isExtraFamilyStaged = isFieldStaged('familyWarranty');
            const isRoomChanged = isFieldQueued('room');
            const isRoomStaged = isFieldStaged('room');
            const isColorChanged = isFieldQueued('color');
            const isSizeChanged = isFieldQueued('size');
            const isStatusChanged = isFieldQueued('status');
            const isPriceChanged = isFieldQueued('priceEur');
            const isPaidPriceChanged = isFieldQueued('paidPriceEur');
            const isTitleChanged = isFieldQueued('title');
            const isBrandChanged = isFieldQueued('brand');
            const isStoreChanged = isFieldQueued('store');
            const isCategoryChanged = isFieldQueued('category');
            const isModelChanged = isFieldQueued('model');
            const isImageChanged = isFieldQueued('imageUrl');
            const isNotesChanged = isFieldQueued('notes');
            const isSpecsChanged = isFieldQueued('specs');
            const isAttachChanged = isFieldQueued('attachments');

            const storedRefreshDiff = !isLocalDraft ? siteRefreshDiffById[item.id] : undefined;
            const queueParsedDiff = localQueueChange
              ? parseResearchQueueDiffDetails(localQueueChange.details)
              : undefined;

            const currentTechByKey = new Map<string, string>();
            const currentBulletKeySet = new Set<string>();
            for (const entry of specEntries) {
              if (!entry.isBullet && entry.label) {
                currentTechByKey.set(
                  normalizeSpecLabelKey(entry.label),
                  entry.value.replace(/\s+/g, ' ').trim()
                );
              } else {
                currentBulletKeySet.add(normalizeBulletCompareKey(entry.value));
              }
            }
            const currentColorKeySet = new Set(allAvailableColors.map(normalizeColorOptionKey));
            const currentSizeKeySet = new Set(allAvailableSizes.map(normalizeSizeOptionKey));
            const unavailableColorKeySet = new Set(
              (unavailableColorList || []).map(normalizeColorOptionKey)
            );

            const rawAddedTech = [
              ...(storedRefreshDiff?.addedTechSpecs || []),
              ...(queueParsedDiff?.addedTechSpecs || []),
            ];
            const addedTechMap = new Map<string, { label: string; value: string }>();
            for (const t of rawAddedTech) {
              const k = normalizeSpecLabelKey(t.label);
              if (currentTechByKey.has(k) && !addedTechMap.has(k)) {
                addedTechMap.set(k, t);
              }
            }

            const rawModTech = [
              ...(storedRefreshDiff?.modifiedTechSpecs || []),
              ...(queueParsedDiff?.modifiedTechSpecs || []),
            ];
            const modifiedTechMap = new Map<
              string,
              { label: string; prevValue: string; nextValue: string }
            >();
            for (const t of rawModTech) {
              const k = normalizeSpecLabelKey(t.label);
              const curVal = currentTechByKey.get(k);
              if (
                curVal !== undefined &&
                curVal !== t.prevValue.replace(/\s+/g, ' ').trim() &&
                !modifiedTechMap.has(k)
              ) {
                modifiedTechMap.set(k, t);
              }
            }

            const rawRemTech = [
              ...(storedRefreshDiff?.removedTechSpecs || []),
              ...(queueParsedDiff?.removedTechSpecs || []),
            ];
            const removedTechMap = new Map<string, { label: string; prevValue: string }>();
            for (const t of rawRemTech) {
              const k = normalizeSpecLabelKey(t.label);
              if (!currentTechByKey.has(k) && !removedTechMap.has(k)) {
                removedTechMap.set(k, t);
              }
            }

            const addedBulletKeySet = new Set<string>();
            for (const b of [
              ...(storedRefreshDiff?.addedBullets || []),
              ...(queueParsedDiff?.addedBullets || []),
            ]) {
              const bk = normalizeBulletCompareKey(b);
              if (currentBulletKeySet.has(bk)) {
                addedBulletKeySet.add(bk);
              }
            }

            const removedBulletsMap = new Map<string, string>();
            for (const b of [
              ...(storedRefreshDiff?.removedBullets || []),
              ...(queueParsedDiff?.removedBullets || []),
            ]) {
              const bk = normalizeBulletCompareKey(b);
              if (!currentBulletKeySet.has(bk) && !removedBulletsMap.has(bk)) {
                removedBulletsMap.set(bk, b);
              }
            }

            const validAddedColors = Array.from(
              new Set(
                [
                  ...(storedRefreshDiff?.addedColors || []),
                  ...(queueParsedDiff?.addedColors || []),
                ].filter((c) => currentColorKeySet.has(normalizeColorOptionKey(c)))
              )
            );
            const validAddedSizes = Array.from(
              new Set(
                [
                  ...(storedRefreshDiff?.addedSizes || []),
                  ...(queueParsedDiff?.addedSizes || []),
                ].filter((s) => currentSizeKeySet.has(normalizeSizeOptionKey(s)))
              )
            );
            const validAddedSizeKeySet = new Set(validAddedSizes.map(normalizeSizeOptionKey));

            const validRemovedColors = Array.from(
              new Set(
                [
                  ...(storedRefreshDiff?.removedColors || []),
                  ...(queueParsedDiff?.removedColors || []),
                ].filter((c) => {
                  const ck = normalizeColorOptionKey(c);
                  return !currentColorKeySet.has(ck) || unavailableColorKeySet.has(ck);
                })
              )
            );
            const validRemovedSizes = Array.from(
              new Set(
                [
                  ...(storedRefreshDiff?.removedSizes || []),
                  ...(queueParsedDiff?.removedSizes || []),
                ].filter((s) => {
                  const sk = normalizeSizeOptionKey(s);
                  return !currentSizeKeySet.has(sk) || unavailableSizeKeys.has(sk);
                })
              )
            );

            const validRemovedTechList = Array.from(removedTechMap.values());
            const validRemovedBulletsList = Array.from(removedBulletsMap.values());

            if (isEditing && !readOnly) {
              const origBrand = (
                normalizeBrandName(item.brand) ||
                inferProductBrand(item) ||
                ''
              ).trim();
              const origPrice =
                typeof item.priceEur === 'number' ? Math.round(item.priceEur * 100) / 100 : undefined;
              const origPaid =
                item.status === 'acquistato' && typeof item.paidPriceEur === 'number'
                  ? Math.round(item.paidPriceEur * 100) / 100
                  : undefined;
              const nextPrice = parseOptionalPriceInput(editPrice);
              const nextPaid =
                editStatus === 'acquistato' ? parseOptionalPriceInput(editPaidPrice) : undefined;
              const normalizedEditUrl = normalizeUrlInput(editUrl) || editUrl.trim();
              const normalizedOrigUrl = normalizeUrlInput(item.url) || item.url.trim();
              const origSplit = splitSpecsAndInfo(item.specs);
              const isEditFormDirty =
                isLocalDraft ||
                editTitle.trim() !== item.title.trim() ||
                normalizedEditUrl !== normalizedOrigUrl ||
                editStore.trim() !== item.store.trim() ||
                editBrand.trim() !== origBrand ||
                editColor.trim() !== (item.color || '').trim() ||
                editSize.trim() !== (item.size || '').trim() ||
                editModel.trim() !== (item.model || '').trim() ||
                editCategory !== item.category ||
                editStatus !== item.status ||
                (normalizeResearchRoom(editRoom) || '') !== (normalizeResearchRoom(item.room) || '') ||
                nextPrice !== origPrice ||
                nextPaid !== origPaid ||
                editImageUrl.trim() !== (item.imageUrl || '').trim() ||
                editTechSpecs.trim() !== origSplit.techSpecs.trim() ||
                editInfoText.trim() !== origSplit.infoText.trim() ||
                editNotes.trim() !== (item.notes || '').trim() ||
                !areProductComponentsEqual(editComponents, item.components) ||
                (sanitizeParentProductId(editParentProductId) || '') !==
                  (sanitizeParentProductId(item.parentProductId) || '') ||
                editFamilyWarranty !== resolveEffectiveFamilyWarranty(item);

              return (
                <form
                  key={item.id}
                  onSubmit={(e) => {
                    if (!isEditFormDirty) {
                      e.preventDefault();
                      return;
                    }
                    handleRequestSaveEdit(e, item);
                  }}
                  className={`bg-white dark:bg-slate-900 border border-sky-400 dark:border-sky-500/50 rounded-xl p-3.5 sm:p-4 space-y-3 sm:space-y-2.5 text-sm sm:text-xs shadow-xs dark:shadow-none ${
                    viewMode === 'list' ? '' : 'sm:col-span-2'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
                    <span className="font-semibold text-sky-700 dark:text-sky-300">Modifica prodotto</span>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingEditSave(null);
                        setEditingId(null);
                      }}
                      aria-label="Chiudi modifica"
                      className="w-10 h-10 sm:w-auto sm:h-auto sm:p-1 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-600 dark:text-slate-400">Titolo *</label>
                    <input
                      type="text"
                      required
                      maxLength={160}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-600 dark:text-slate-400">
                      {isHomeWorkCategory(editCategory) ? 'Link URL (opzionale)' : 'Link URL *'}
                    </label>
                    <input
                      type={isHomeWorkCategory(editCategory) ? 'text' : 'url'}
                      inputMode="url"
                      required={!isHomeWorkCategory(editCategory)}
                      maxLength={1000}
                      value={isNoLinkResearchUrl(editUrl) && isHomeWorkCategory(editCategory) ? '' : editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      placeholder={isHomeWorkCategory(editCategory) ? 'Opzionale per lavori / finiture' : 'https://...'}
                      className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-2">
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">Negozio *</label>
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={editStore}
                        onChange={(e) => setEditStore(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">Prezzo online (€)</label>
                      <input
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        max="1000000"
                        value={editPrice}
                        onChange={(e) => setEditPrice(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    {editStatus === 'acquistato' && (
                      <div className="space-y-1">
                        <label className="text-xs text-slate-600 dark:text-slate-400">Prezzo pagato (€)</label>
                        <input
                          type="number"
                          inputMode="decimal"
                          step="0.01"
                          min="0"
                          max="1000000"
                          value={editPaidPrice}
                          onChange={(e) => setEditPaidPrice(e.target.value)}
                          placeholder="Pagato..."
                          className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-emerald-700 dark:text-emerald-200 focus:outline-none focus:border-emerald-500"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">Marca</label>
                      <input
                        type="text"
                        maxLength={60}
                        value={editBrand}
                        onChange={(e) => setEditBrand(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">Modello / Codice</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={editModel}
                        onChange={(e) => setEditModel(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">Stanza di casa</label>
                      <select
                        value={editRoom}
                        onChange={(e) => setEditRoom(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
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
                      <label className="text-xs text-slate-600 dark:text-slate-400">Categoria</label>
                      <select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as ProductResearchCategory)
                        }
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                      >
                        {CATEGORY_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">Stato</label>
                      <select
                        value={editStatus}
                        onChange={(e) => {
                          const nextStatus = e.target.value as ProductResearchStatus;
                          setEditStatus(nextStatus);
                          if (nextStatus !== 'acquistato') {
                            setEditPaidPrice('');
                          }
                        }}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                      >
                        {STATUS_OPTIONS.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-1 sm:col-span-2 space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">URL Immagine</label>
                      <input
                        type="url"
                        inputMode="url"
                        maxLength={1000}
                        value={editImageUrl}
                        onChange={(e) => setEditImageUrl(e.target.value)}
                        className="w-full min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs font-mono bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-600 dark:text-slate-400">Colore (scegli o scrivi)</label>
                    <ColorFieldInput
                      value={editColor}
                      onChange={setEditColor}
                      onCommit={(nextVal, prevVal) => {
                        setEditTitle((prev) =>
                          replaceColorInTitle(prev, nextVal, prevVal, editAvailableColors).slice(
                            0,
                            160
                          )
                        );
                        const variantImg = findColorImageUrl(editColorImages, nextVal);
                        if (variantImg) setEditImageUrl(variantImg);
                      }}
                      options={editAvailableColors}
                      compact
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-600 dark:text-slate-400">Taglia / Capacità</label>
                    <SizeFieldInput
                      value={editSize}
                      onChange={setEditSize}
                      onCommit={(nextVal, prevVal) => {
                        setEditTitle((prev) =>
                          replaceSizeInTitle(prev, nextVal, prevVal, editAvailableSizes).slice(
                            0,
                            160
                          )
                        );
                        const variantPrice = findSizePrice(editSizePrices, nextVal);
                        if (typeof variantPrice === 'number') {
                          setEditPrice(String(variantPrice));
                        }
                      }}
                      options={editAvailableSizes}
                      compact
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    <div className="space-y-1">
                      <label className="text-xs text-slate-600 dark:text-slate-400">
                        Specifiche tecniche (Etichetta: Valore)
                      </label>
                      <textarea
                        rows={5}
                        value={editTechSpecs}
                        onChange={(e) => setEditTechSpecs(e.target.value)}
                        placeholder="Es. Sistema operativo: iOS&#10;Capacità della memoria: 1 TB&#10;Dimensioni schermo: 6,9 Pollici"
                        className="w-full px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 resize-y"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs text-slate-600 dark:text-slate-400">
                          Informazioni &amp; Punti chiave
                        </label>
                        <span
                          className={`text-[10px] font-mono tabular-nums ${
                            joinSpecsAndInfo(editTechSpecs, editInfoText).length > 1900
                              ? 'text-indigo-600 dark:text-indigo-300 font-semibold'
                              : 'text-slate-500'
                          }`}
                        >
                          {joinSpecsAndInfo(editTechSpecs, editInfoText).length}/2000
                        </span>
                      </div>
                      <textarea
                        rows={5}
                        value={editInfoText}
                        onChange={(e) => setEditInfoText(e.target.value)}
                        placeholder="Es. • DESIGN UNIBODY — Il design unibody in alluminio..."
                        className="w-full px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 resize-y"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor={`researchEditParentProduct_${item.id}`}
                      className="text-xs text-slate-600 dark:text-slate-400 flex items-center gap-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      <span>Periferica di (prodotto collegato, opzionale)</span>
                    </label>
                    <select
                      id={`researchEditParentProduct_${item.id}`}
                      value={editParentProductId}
                      onChange={(e) => setEditParentProductId(e.target.value)}
                      className="w-full h-10 sm:h-8 px-3 sm:px-2.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-teal-500"
                    >
                      <option value="">Nessuno (prodotto indipendente)</option>
                      {[...allResearches]
                        .filter((cand) => cand.id !== item.id)
                        .sort((a, b) => {
                          const score = (r: ProductResearchRecord) => {
                            let s = 0;
                            if ((r.components?.length || 0) > 0) s += 50;
                            if (/\bpc\b|fisso|desktop|computer|workstation/i.test(r.title)) s += 35;
                            if (item.room && r.room === item.room) s += 10;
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
                    <label className="text-xs text-slate-600 dark:text-slate-400">Note personali (opzionale)</label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                      className="w-full px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:border-sky-500 resize-y"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`researchEditFamilyWarranty_${item.id}`}
                      className="inline-flex w-full sm:w-auto min-h-[44px] sm:min-h-0 items-center gap-2.5 sm:gap-2 px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-lg border border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/35 dark:bg-emerald-950/20 text-xs text-emerald-900 dark:text-emerald-200 cursor-pointer select-none"
                    >
                      <input
                        id={`researchEditFamilyWarranty_${item.id}`}
                        type="checkbox"
                        checked={editFamilyWarranty}
                        onChange={(e) => setEditFamilyWarranty(e.target.checked)}
                        className="w-5 h-5 sm:w-3.5 sm:h-3.5 accent-emerald-600 rounded cursor-pointer"
                      />
                      <ShieldCheck className="w-4 h-4 sm:w-3.5 sm:h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span className="font-medium">Coperto da Assicurazione Extra Family</span>
                    </label>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      disabled={savingEdit}
                      onClick={() => {
                        setPendingEditSave(null);
                        setEditingId(null);
                      }}
                      className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 sm:px-3 sm:py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {isEditFormDirty ? 'Annulla' : 'Chiudi'}
                    </button>
                    {isEditFormDirty && (
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="flex-1 sm:flex-none justify-center min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-4 py-2 sm:px-3.5 sm:py-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-lg disabled:opacity-50 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{savingEdit ? 'Salvataggio...' : 'Salva modifiche'}</span>
                      </button>
                    )}
                  </div>
                </form>
              );
            }

            const hasExternal = Boolean(effectiveItem.imageUrl) && !imageBroken;
            const displayThumb = hasExternal
              ? effectiveItem.imageUrl!
              : attachedThumbnails[item.id] || '';
            const effectiveBrand = inferProductBrand(effectiveItem);
            const hasUniqueNotes =
              Boolean(item.notes) &&
              (!item.specs || !item.specs.includes(item.notes!.slice(0, 40)));
            const hasExtraDetails = filteredSpecEntries.length > defaultVisibleSpecsCount;
            const isList = viewMode === 'list';

            const renderRoomControl = () =>
              readOnly ? (
                <span
                  className={`inline-flex items-center gap-1 text-[11px] shrink-0 ${
                    isRoomChanged
                      ? 'px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 border border-amber-400 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/70 font-semibold'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Home
                    className={`w-3 h-3 ${
                      isRoomChanged
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-sky-600 dark:text-sky-400'
                    }`}
                  />
                  <span>{currentRoomLabel}</span>
                </span>
              ) : (
                <label className="inline-flex items-center gap-1.5 sm:gap-1 text-xs sm:text-[11px] text-slate-600 dark:text-slate-300 shrink-0">
                  <Home
                    className={`w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0 ${
                      isRoomChanged
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-sky-600 dark:text-sky-400'
                    }`}
                  />
                  <select
                    aria-label={`Stanza per ${effectiveItem.title}`}
                    value={currentRoomId}
                    onChange={(e) => handleQuickRoomChange(item, e.target.value)}
                    className={`max-w-[165px] sm:max-w-none min-h-[38px] sm:min-h-0 border rounded-lg sm:rounded-md px-2 py-1.5 sm:px-2 sm:py-0.5 text-base sm:text-[11px] dark:[color-scheme:dark] focus:outline-none ${
                      isRoomChanged
                        ? 'bg-amber-50 dark:bg-amber-500/15 border-amber-400 dark:border-amber-400/80 text-amber-900 dark:text-amber-200 font-semibold ring-1 ring-amber-400/50 focus:border-amber-500'
                        : isRoomStaged
                          ? 'bg-sky-50 dark:bg-sky-500/15 border-sky-400 dark:border-sky-400/80 text-sky-900 dark:text-sky-200 font-semibold ring-1 ring-sky-400/50 focus:border-sky-500'
                          : 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-700 text-slate-800 dark:text-slate-200 focus:border-sky-500'
                    }`}
                  >
                    <option value="">Nessuna stanza</option>
                    {RESEARCH_ROOMS.map((rm) => (
                      <option key={rm.id} value={rm.id}>
                        {rm.label}
                      </option>
                    ))}
                  </select>
                </label>
              );

            const renderPaidPriceControl = () => {
              if (effectiveItem.status !== 'acquistato') return null;
              return inlinePaidEditId === item.id && !readOnly ? (
                <div className="flex items-center gap-1.5 sm:gap-1">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    max="1000000"
                    autoFocus
                    value={inlinePaidValue}
                    onChange={(e) => setInlinePaidValue(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSaveInlinePaidPrice(item);
                      } else if (e.key === 'Escape') {
                        setInlinePaidEditId(null);
                      }
                    }}
                    placeholder="Pagato €"
                    className="w-28 sm:w-24 min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-base sm:text-[11px] font-mono bg-slate-50 dark:bg-slate-950 border border-emerald-500/70 rounded-lg sm:rounded text-emerald-700 dark:text-emerald-200 focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveInlinePaidPrice(item)}
                    className="min-h-[40px] px-3 sm:min-h-0 sm:px-1.5 sm:py-0.5 text-xs sm:text-[10px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-emerald-500 dark:text-slate-950 rounded-lg sm:rounded dark:hover:bg-emerald-400"
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => setInlinePaidEditId(null)}
                    className="w-10 h-10 sm:w-auto sm:h-auto sm:p-0.5 inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-800 hover:bg-slate-100 dark:text-slate-500 dark:hover:text-slate-200 dark:hover:bg-slate-800"
                    aria-label="Annulla prezzo pagato"
                  >
                    <X className="w-4 h-4 sm:w-3 sm:h-3" />
                  </button>
                </div>
              ) : typeof effectiveItem.paidPriceEur === 'number' ? (
                readOnly ? (
                  <span
                    className={`inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap ${
                      isPaidPriceChanged
                        ? 'px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 ring-1 ring-amber-400/70'
                        : ''
                    }`}
                  >
                    <span>Pagato:</span>
                    <span className="font-mono tabular-nums">
                      {formatEuroIt(effectiveItem.paidPriceEur)}
                    </span>
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setInlinePaidEditId(item.id);
                      setInlinePaidValue(String(effectiveItem.paidPriceEur));
                    }}
                    title="Modifica prezzo pagato all'acquisto"
                    className={`inline-flex items-center gap-1.5 min-h-[36px] sm:min-h-0 py-1 sm:py-0 text-xs sm:text-sm font-semibold text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 whitespace-nowrap ${
                      isPaidPriceChanged
                        ? 'px-2 py-1 sm:px-1.5 sm:py-0.5 rounded-md bg-amber-50 dark:bg-amber-500/15 ring-1 ring-amber-400/70'
                        : isFieldStaged('paidPriceEur')
                          ? 'px-2 py-1 sm:px-1.5 sm:py-0.5 rounded-md bg-sky-50 dark:bg-sky-500/15 ring-1 ring-sky-400/70'
                          : ''
                    }`}
                  >
                    <span>Pagato:</span>
                    <span className="font-mono tabular-nums">
                      {formatEuroIt(effectiveItem.paidPriceEur)}
                    </span>
                    <Pencil className="w-3.5 h-3.5 opacity-75 shrink-0" />
                  </button>
                )
              ) : !readOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    setInlinePaidEditId(item.id);
                    setInlinePaidValue(
                      typeof effectiveItem.priceEur === 'number'
                        ? String(effectiveItem.priceEur)
                        : ''
                    );
                  }}
                  className="inline-flex items-center gap-1 min-h-[36px] sm:min-h-0 py-1 sm:py-0 text-xs sm:text-[11px] font-medium text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-300 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                  <span>Prezzo pagato</span>
                </button>
              ) : null;
            };

            const linkedPeripherals = allResearches.filter(
              (r) =>
                r.id !== item.id &&
                sanitizeParentProductId(getEffectiveItem(r).parentProductId) === item.id
            );
            const pcComponentsTotalEur = computeProductComponentsTotal(effectiveItem.components);
            const manualPeripheralsTotalEur = computeProductComponentsTotal(
              effectiveItem.peripherals
            );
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

            const renderPriceBlock = (alignRightOnDesktop: boolean) => {
              const hasListPrice = typeof effectiveItem.priceEur === 'number';
              const hasComputedStationPrice = !hasListPrice && pcStationTotalEur > 0;
              const stationWithListPrice =
                hasListPrice && peripheralsTotalEur > 0
                  ? Math.round(
                      ((pcComponentsTotalEur > 0
                        ? pcComponentsTotalEur
                        : effectiveItem.priceEur!) +
                        peripheralsTotalEur) *
                        100
                    ) / 100
                  : 0;
              const stackAlignClass = alignRightOnDesktop
                ? 'items-start md:items-end'
                : 'items-start';
              const subAlignClass = alignRightOnDesktop ? 'md:text-right' : '';

              return (
                <div className={`flex flex-col ${stackAlignClass} gap-1 min-w-0`}>
                  {hasListPrice ? (
                    <>
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono ${
                          alignRightOnDesktop
                            ? 'text-base sm:text-lg md:text-xl'
                            : 'text-lg sm:text-xl'
                        } font-bold tabular-nums leading-none ${
                          isPriceChanged
                            ? 'px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200 ring-1 ring-amber-400/70'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        <span>{formatEuroIt(effectiveItem.priceEur!)}</span>
                        {lazySizePriceLoadingIds[item.id] && (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-600 dark:text-sky-400" />
                        )}
                      </span>
                      {stationWithListPrice > 0 &&
                        stationWithListPrice !== effectiveItem.priceEur && (
                          <span
                            className={`text-[10.5px] font-medium tabular-nums text-slate-500 dark:text-slate-400 ${subAlignClass}`}
                          >
                            Postazione: {formatEuroIt(stationWithListPrice)}
                          </span>
                        )}
                    </>
                  ) : hasComputedStationPrice ? (
                    <>
                      <span
                        className={`inline-flex items-center gap-1.5 font-mono ${
                          alignRightOnDesktop
                            ? 'text-base sm:text-lg md:text-xl'
                            : 'text-lg sm:text-xl'
                        } font-bold tabular-nums leading-none ${
                          isPriceChanged
                            ? 'px-1.5 py-0.5 rounded-md bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200 ring-1 ring-amber-400/70'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        <span>{formatEuroIt(pcStationTotalEur)}</span>
                      </span>
                      <span
                        className={`text-[10.5px] font-medium tabular-nums text-slate-500 dark:text-slate-400 ${subAlignClass}`}
                      >
                        {pcComponentsTotalEur > 0 && peripheralsTotalEur > 0
                          ? `PC ${formatEuroIt(pcComponentsTotalEur)} · Perif. ${formatEuroIt(peripheralsTotalEur)}`
                          : pcComponentsTotalEur > 0
                            ? 'Da componenti'
                            : 'Solo periferiche'}
                      </span>
                    </>
                  ) : (
                    <span
                      className={
                        alignRightOnDesktop
                          ? 'text-[11px] sm:text-xs text-slate-500'
                          : 'text-xs text-slate-500'
                      }
                    >
                      Prezzo non rilevato
                    </span>
                  )}
                  {renderPaidPriceControl()}
                </div>
              );
            };

            const renderStatusControl = (compact = false) =>
              readOnly ? (
                <span
                  className={`${
                    compact ? 'px-2 py-1 sm:px-2 sm:py-0.5 text-[11px]' : 'px-2 py-1 sm:py-0.5 text-[11px]'
                  } font-semibold rounded-md border whitespace-nowrap ${statusMeta.badgeClass} ${
                    isStatusChanged ? 'ring-2 ring-amber-400/85 dark:ring-amber-400/80' : ''
                  }`}
                >
                  {statusMeta.label}
                </span>
              ) : (
                <select
                  aria-label={`Stato per ${effectiveItem.title}`}
                  value={effectiveItem.status}
                  onChange={(e) =>
                    handleQuickStatusChange(item, e.target.value as ProductResearchStatus)
                  }
                  className={`${
                    compact
                      ? 'min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-base sm:text-[11px]'
                      : 'min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 text-base sm:text-[11px]'
                  } font-semibold rounded-lg sm:rounded-md border dark:[color-scheme:dark] focus:outline-none ${statusMeta.badgeClass} ${
                    isStatusChanged
                      ? 'ring-2 ring-amber-400/85 dark:ring-amber-400/80'
                      : isFieldStaged('status')
                        ? 'ring-2 ring-sky-400/85 dark:ring-sky-400/80'
                        : ''
                  }`}
                >
                  {STATUS_OPTIONS.map((st) => (
                    <option
                      key={st.value}
                      value={st.value}
                      className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {st.label}
                    </option>
                  ))}
                </select>
              );

            const renderExtraFamilyControl = (compact = false) =>
              readOnly ? (
                effectiveFamilyWarranty ? (
                  <span
                    title="Coperto da Assicurazione Extra Family"
                    className={`inline-flex items-center gap-1 ${
                      compact
                        ? 'px-2 py-1 sm:px-2 sm:py-0.5 text-[11px]'
                        : 'px-2 py-0.5 text-[11px]'
                    } font-semibold rounded-md border bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/35 whitespace-nowrap ${
                      isExtraFamilyChanged ? 'ring-2 ring-amber-400/85 dark:ring-amber-400/80' : ''
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3 shrink-0" />
                    <span>Extra Family</span>
                  </span>
                ) : null
              ) : (
                <button
                  type="button"
                  onClick={() => handleQuickExtraFamilyToggle(item)}
                  aria-pressed={effectiveFamilyWarranty}
                  title={
                    effectiveFamilyWarranty
                      ? 'Assicurazione Extra Family attiva — clicca per disattivare'
                      : 'Attiva Assicurazione Extra Family su questo prodotto'
                  }
                  className={`inline-flex items-center gap-1 ${
                    compact
                      ? 'min-h-[38px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-0.5 text-xs sm:text-[11px]'
                      : 'min-h-[40px] sm:min-h-0 px-2.5 py-1.5 sm:px-2 sm:py-1 text-xs sm:text-[11px]'
                  } font-semibold rounded-lg sm:rounded-md border transition-colors whitespace-nowrap ${
                    effectiveFamilyWarranty
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/45 dark:hover:bg-emerald-500/25'
                      : 'bg-slate-50 text-slate-500 border-slate-200 hover:text-emerald-700 hover:border-emerald-300 dark:bg-slate-950/70 dark:text-slate-400 dark:border-slate-800 dark:hover:text-emerald-300 dark:hover:border-emerald-500/40'
                  } ${
                    isExtraFamilyChanged
                      ? 'ring-2 ring-amber-400/85 dark:ring-amber-400/80'
                      : isExtraFamilyStaged
                        ? 'ring-2 ring-sky-400/85 dark:ring-sky-400/80'
                        : ''
                  }`}
                >
                  <ShieldCheck
                    className={`w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0 ${
                      effectiveFamilyWarranty
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  />
                  <span>{effectiveFamilyWarranty ? 'Extra Family' : '+ Extra Family'}</span>
                </button>
              );

            const renderCardActionButtons = (inListFooter: boolean) => (
              <div
                className={
                  inListFooter
                    ? 'py-2 px-2.5 sm:pt-2 sm:px-3 sm:pb-2.5 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between sm:justify-start gap-1.5 bg-slate-50/80 dark:bg-slate-950/30'
                    : 'pt-2.5 border-t border-slate-200 dark:border-slate-800/80 flex flex-wrap items-center justify-between gap-2'
                }
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  {!isNoLinkResearchUrl(item.url) ? (
                    <>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className={`inline-flex items-center justify-center gap-1.5 ${
                          inListFooter
                            ? 'min-h-[40px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5'
                            : 'min-h-[40px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5'
                        } text-xs sm:text-[11px] font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-lg transition-colors whitespace-nowrap`}
                      >
                        <ExternalLink className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        {inListFooter ? (
                          <>
                            <span className="sm:hidden">Apri</span>
                            <span className="hidden sm:inline">Apri pagina</span>
                          </>
                        ) : (
                          <span>Apri pagina</span>
                        )}
                      </a>
                      <button
                        type="button"
                        onClick={() => void handleCopyUrl(item)}
                        title="Copia link"
                        aria-label="Copia link"
                        className={`inline-flex items-center justify-center gap-1 ${
                          inListFooter
                            ? 'min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 sm:px-2 sm:py-1.5'
                            : 'min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1.5'
                        } text-xs sm:text-[11px] font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap`}
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        )}
                        <span className={inListFooter ? 'hidden sm:inline' : ''}>
                          {copiedId === item.id ? 'Copiato' : 'Copia'}
                        </span>
                      </button>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/10 dark:text-amber-200 dark:border-amber-500/30 text-[11px] font-medium whitespace-nowrap">
                      Senza link
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShareItem(buildResearchSharePayload(effectiveItem))}
                    title="Condividi prodotto"
                    aria-label="Condividi prodotto"
                    className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 sm:p-1.5 inline-flex items-center justify-center text-slate-500 hover:text-sky-600 bg-slate-100 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-sky-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-lg transition-colors"
                  >
                    <Share2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  </button>

                  <LinkedFurnitureMapLinks
                    items={linkedFurnitureByResearchId[item.id] || []}
                    variant="desktop"
                    onSelect={(furnitureId) => onOpenFurnitureOnMap?.(furnitureId)}
                  />

                  {inListFooter && (
                    <button
                      type="button"
                      onClick={() =>
                        setOpenAttachmentsIds((prev) => ({
                          ...prev,
                          [item.id]: !isAttachOpen,
                        }))
                      }
                      title={
                        queuedDraftDocs.length > 0
                          ? `Allegati (${totalAttachmentCount} rilevati, pronti al salvataggio)`
                          : allSavedDocsLinkOnly
                            ? `Allegati (${totalAttachmentCount}): salvati solo come link diretti esterni (non archiviati come file)`
                            : linkOnlyDocsCount > 0
                              ? `Allegati (${totalAttachmentCount}): ${archivedDocsCount} file archiviati e ${linkOnlyDocsCount} solo link diretti`
                              : `Allegati (${totalAttachmentCount})`
                      }
                      className={`inline-flex items-center justify-center gap-1 min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1.5 text-xs sm:text-[11px] rounded-lg border transition-colors whitespace-nowrap ${
                        allSavedDocsLinkOnly
                          ? isAttachOpen
                            ? 'font-semibold text-amber-950 bg-amber-100 border-amber-400 dark:text-amber-100 dark:bg-amber-500/30 dark:border-amber-400/80 shadow-sm shadow-amber-500/15'
                            : 'font-semibold text-amber-900 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border-amber-300 dark:text-amber-200 dark:hover:text-amber-100 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:border-amber-400/60'
                          : totalAttachmentCount > 0
                            ? isAttachOpen
                              ? 'font-semibold text-emerald-900 bg-emerald-100 border-emerald-400 dark:text-emerald-100 dark:bg-emerald-500/30 dark:border-emerald-400/80 shadow-sm shadow-emerald-500/20'
                              : 'font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border-emerald-300 dark:text-emerald-200 dark:hover:text-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:border-emerald-400/60'
                            : 'font-medium text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-400 dark:hover:text-slate-200 dark:bg-slate-800/70 dark:hover:bg-slate-800 border-transparent'
                      } ${
                        isAttachChanged
                          ? 'ring-2 ring-amber-400/80'
                          : queuedDraftDocs.length > 0
                            ? 'ring-1 ring-sky-400/75'
                            : ''
                      }`}
                    >
                      {allSavedDocsLinkOnly ? (
                        <Link2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 text-amber-700 dark:text-amber-300" />
                      ) : (
                        <Paperclip
                          className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${
                            totalAttachmentCount > 0
                              ? 'text-emerald-600 dark:text-emerald-300'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        />
                      )}
                      <span className="sm:hidden inline-flex items-center gap-0.5 tabular-nums">
                        {totalAttachmentCount}
                        {linkOnlyDocsCount > 0 && !allSavedDocsLinkOnly && (
                          <Link2 className="w-2.5 h-2.5 text-amber-700 dark:text-amber-300" />
                        )}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1">
                        <span>Allegati ({totalAttachmentCount})</span>
                        {allSavedDocsLinkOnly ? (
                          <span className="px-1 py-0 rounded bg-amber-200/80 text-amber-950 dark:bg-amber-400/25 dark:text-amber-100 text-[9px] font-bold">
                            solo link
                          </span>
                        ) : linkOnlyDocsCount > 0 ? (
                          <span className="px-1 py-0 rounded bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200 text-[9px] font-semibold">
                            +{linkOnlyDocsCount} link
                          </span>
                        ) : null}
                      </span>
                    </button>
                  )}
                </div>

                {!readOnly && (
                  <div
                    className={`flex items-center gap-1 ${
                      inListFooter ? 'sm:pl-1.5 sm:border-l sm:border-slate-200 dark:sm:border-slate-800' : ''
                    }`}
                  >
                    <button
                      type="button"
                      disabled={isRefreshingHere}
                      onClick={() => setPendingRefresh(item)}
                      aria-label="Aggiorna prodotto"
                      title="Aggiorna prodotto dal sito (foto, prezzo, colore e dettagli)"
                      className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 sm:p-1.5 inline-flex items-center justify-center text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-sky-300 dark:hover:bg-slate-800 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${
                          isRefreshingHere ? 'animate-spin text-sky-600 dark:text-sky-400' : ''
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditItem(item)}
                      aria-label="Modifica prodotto"
                      title="Modifica"
                      className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 sm:p-1.5 inline-flex items-center justify-center text-slate-500 hover:text-sky-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-sky-400 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <Pencil className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        isLocalDraft ? handleDiscardLocalDraft(item.id) : setPendingDelete(item)
                      }
                      aria-label={isLocalDraft ? 'Scarta bozza' : 'Elimina prodotto'}
                      title={isLocalDraft ? 'Scarta bozza' : 'Elimina'}
                      className="min-h-[40px] min-w-[40px] sm:min-h-0 sm:min-w-0 p-2 sm:p-1.5 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-slate-800 rounded-lg transition-colors"
                    >
                      <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );

            return (
              <article
                id={`research-card-${item.id}`}
                key={item.id}
                className={`bg-white dark:bg-slate-900 border rounded-xl overflow-hidden flex flex-col transition-colors shadow-xs dark:shadow-none ${
                  highlightedResearchId === item.id
                    ? 'border-emerald-500 dark:border-emerald-400 ring-2 ring-emerald-500/40'
                    : isLocalDraft || hasPendingEdits
                      ? 'border-sky-400 dark:border-sky-400/75 ring-1 ring-sky-500/20'
                      : localQueueChange
                        ? 'border-amber-400/85 dark:border-amber-500/65 ring-1 ring-amber-400/25'
                        : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                }`}
              >
                <div className={isList ? 'flex flex-row items-start flex-1 min-w-0' : 'flex flex-col flex-1 min-w-0'}>
                  {/* Product Media Showcase */}
                  {displayThumb ? (
                    isNoLinkResearchUrl(item.url) ? (
                      <div
                        className={
                          isList
                            ? `group relative w-24 h-24 m-2 sm:w-36 md:w-40 sm:h-36 sm:self-start sm:my-2 sm:mx-2.5 rounded-lg bg-white border flex items-center justify-center p-1.5 overflow-hidden shrink-0 ${
                                isImageChanged
                                  ? 'border-amber-400 dark:border-amber-400 ring-2 ring-amber-400/75'
                                  : 'border-slate-200 dark:border-slate-800/80'
                              }`
                            : `group relative h-52 sm:h-56 w-full bg-white border-b flex items-center justify-center p-2.5 overflow-hidden shrink-0 ${
                                isImageChanged
                                  ? 'border-amber-400 dark:border-amber-400 ring-2 ring-inset ring-amber-400/65'
                                  : 'border-slate-200 dark:border-slate-800/80'
                              }`
                        }
                      >
                        <img
                          src={displayThumb}
                          alt={effectiveItem.title}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (hasExternal && effectiveItem.imageUrl) {
                              setBrokenImages((prev) => ({ ...prev, [item.id]: effectiveItem.imageUrl! }));
                            }
                          }}
                          className="w-full h-full object-contain"
                        />
                        {isImageChanged && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-white dark:text-slate-950 text-[9px] font-bold shadow-xs">
                            Foto
                          </span>
                        )}
                      </div>
                    ) : (
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noreferrer"
                        className={
                          isList
                            ? `group relative w-24 h-24 m-2 sm:w-36 md:w-40 sm:h-36 sm:self-start sm:my-2 sm:mx-2.5 rounded-lg bg-white border flex items-center justify-center p-1.5 overflow-hidden shrink-0 ${
                                isImageChanged
                                  ? 'border-amber-400 dark:border-amber-400 ring-2 ring-amber-400/75'
                                  : 'border-slate-200 dark:border-slate-800/80'
                              }`
                            : `group relative h-52 sm:h-56 w-full bg-white border-b flex items-center justify-center p-2.5 overflow-hidden shrink-0 ${
                                isImageChanged
                                  ? 'border-amber-400 dark:border-amber-400 ring-2 ring-inset ring-amber-400/65'
                                  : 'border-slate-200 dark:border-slate-800/80'
                              }`
                        }
                      >
                        <img
                          src={displayThumb}
                          alt={effectiveItem.title}
                          referrerPolicy="no-referrer"
                          onError={() => {
                            if (hasExternal && effectiveItem.imageUrl) {
                              setBrokenImages((prev) => ({ ...prev, [item.id]: effectiveItem.imageUrl! }));
                            }
                          }}
                          className="w-full h-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                        {isImageChanged && (
                          <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-white dark:text-slate-950 text-[9px] font-bold shadow-xs">
                            Foto
                          </span>
                        )}
                      </a>
                    )
                  ) : (
                    <div
                      className={
                        isList
                          ? 'relative w-24 h-24 m-2 sm:w-36 md:w-40 sm:h-36 sm:self-start sm:my-2 sm:mx-2.5 rounded-lg bg-gradient-to-b from-slate-100 to-slate-200/70 dark:from-slate-800/40 dark:to-slate-950/90 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-1 p-1.5 sm:p-2.5 text-center shrink-0'
                          : 'relative h-52 sm:h-56 w-full bg-gradient-to-b from-slate-100 to-slate-200/70 dark:from-slate-800/40 dark:to-slate-950/90 border-b border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center gap-2.5 p-4 text-center shrink-0'
                      }
                    >
                      {isNoLinkResearchUrl(item.url) ? (
                        <div className="flex flex-col items-center gap-0.5 sm:gap-1 text-amber-700 dark:text-amber-300">
                          <Paintbrush className={isList ? 'w-5 h-5 sm:w-6 sm:h-6' : 'w-8 h-8'} />
                          <span className={isList ? 'text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-full' : 'text-xs font-semibold text-slate-700 dark:text-slate-300'}>
                            {item.store}
                          </span>
                          <span className={isList ? 'hidden sm:inline text-[10px] text-amber-700/80 dark:text-amber-300/80 leading-tight' : 'text-[10px] text-amber-700/80 dark:text-amber-300/80 leading-tight'}>
                            Lavoro / finitura
                          </span>
                        </div>
                      ) : (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex flex-col items-center gap-0.5 sm:gap-1 text-slate-500 hover:text-sky-600 dark:text-slate-400 dark:hover:text-sky-300 transition-colors"
                        >
                          {effectiveItem.imageUrl ? (
                            <ImageOff className={isList ? 'w-5 h-5 sm:w-6 sm:h-6 text-slate-400 dark:text-slate-500' : 'w-8 h-8 text-slate-400 dark:text-slate-500'} />
                          ) : (
                            <ShoppingBag className={isList ? 'w-5 h-5 sm:w-6 sm:h-6 text-slate-400 dark:text-slate-500' : 'w-8 h-8 text-slate-400 dark:text-slate-500'} />
                          )}
                          <span className={isList ? 'text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-slate-300 truncate max-w-full' : 'text-xs font-semibold text-slate-700 dark:text-slate-300'}>
                            {item.store}
                          </span>
                          <span className={isList ? 'hidden sm:inline text-[10px] text-slate-500 leading-tight' : 'text-[10px] text-slate-500 leading-tight'}>
                            {effectiveItem.imageUrl
                              ? 'Immagine non disponibile'
                              : 'Anteprima foto non disponibile'}
                          </span>
                        </a>
                      )}
                      {!readOnly && (
                        <button
                          type="button"
                          disabled={isUploadingHere}
                          onClick={() => triggerCardFileUpload(item, 'targhetta_pnc')}
                          className={`inline-flex items-center gap-1 ${
                            isList
                              ? 'min-h-[30px] sm:min-h-0 px-2 py-1 text-[10px] sm:px-2.5 sm:py-1 sm:text-[11px]'
                              : 'min-h-[36px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 text-xs sm:text-[11px]'
                          } font-medium text-sky-700 bg-white hover:bg-slate-50 border border-slate-300 dark:text-sky-300 dark:bg-slate-900/90 dark:hover:bg-slate-800 dark:border-slate-700 rounded-md sm:rounded-lg transition-colors disabled:opacity-50`}
                        >
                          <Upload className={isList ? 'w-3 h-3' : 'w-3.5 h-3.5 sm:w-3 sm:h-3'} />
                          {isList ? (
                            <>
                              <span className="sm:hidden">{isUploadingHere ? '...' : 'Foto'}</span>
                              <span className="hidden sm:inline">{isUploadingHere ? 'Carico...' : 'Carica foto'}</span>
                            </>
                          ) : (
                            <span>{isUploadingHere ? 'Carico...' : 'Carica foto'}</span>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {/* Card Body */}
                  <div
                    className={
                      isList
                        ? 'pt-2.5 pb-2 pr-2.5 pl-0 sm:pt-2.5 sm:pb-1.5 sm:pr-3 sm:pl-0.5 flex-1 flex flex-col gap-2 sm:gap-2 min-w-0'
                        : 'p-3.5 pb-3 flex-1 flex flex-col gap-2.5 sm:gap-2 min-w-0'
                    }
                  >
                  {isList ? (
                    /* LIST MODE HEADER: Meta + Room + Status + Title on left, Price + Paid cleanly on right */
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/80">
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-1.5 sm:gap-x-2 gap-y-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          {effectiveBrand && (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isBrandChanged
                                  ? 'px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/60'
                                  : 'text-sky-600 dark:text-sky-300'
                              }`}
                              title={`Marca: ${effectiveBrand}`}
                            >
                              <Tag className="w-3 h-3 shrink-0" />
                              <span>{effectiveBrand}</span>
                            </span>
                          )}
                          {(!effectiveBrand ||
                            effectiveBrand.toLowerCase() !== item.store.toLowerCase()) && (
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                isStoreChanged
                                  ? 'px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/60'
                                  : 'text-slate-700 dark:text-slate-200'
                              }`}
                              title={`Negozio: ${item.store}`}
                            >
                              <Store className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{item.store}</span>
                            </span>
                          )}
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={
                              isCategoryChanged
                                ? 'px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/60 font-semibold'
                                : ''
                            }
                          >
                            {getCategoryLabel(item.category)}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700 hidden sm:inline" aria-hidden="true">
                            |
                          </span>
                          <div className="w-full sm:w-auto flex flex-wrap items-center gap-1.5">
                            {renderRoomControl()}
                            {renderStatusControl(true)}
                            {renderExtraFamilyControl(true)}
                          </div>
                        </div>

                        {isNoLinkResearchUrl(item.url) ? (
                          <div
                            className={`block text-[15px] sm:text-sm font-semibold leading-snug break-words line-clamp-2 sm:line-clamp-none ${
                              isTitleChanged
                                ? 'pl-2 border-l-2 border-amber-400 text-amber-900 dark:text-amber-200'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {effectiveItem.title}
                          </div>
                        ) : (
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className={`block text-[15px] sm:text-sm font-semibold leading-snug break-words line-clamp-2 sm:line-clamp-none ${
                              isTitleChanged
                                ? 'pl-2 border-l-2 border-amber-400 text-amber-900 hover:text-amber-700 dark:text-amber-200 dark:hover:text-amber-100'
                                : 'text-slate-900 hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-300'
                            }`}
                          >
                            {effectiveItem.title}
                          </a>
                        )}
                      </div>

                      <div className="flex flex-col items-start md:items-end justify-center shrink-0 md:border-l md:border-slate-200 dark:md:border-slate-800/80 md:pl-3">
                        {renderPriceBlock(true)}
                      </div>
                    </div>
                  ) : (
                    /* GRID MODE HEADER: 1. Meta + Room -> 2. Title */
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                          {effectiveBrand && (
                            <span
                              className={`inline-flex items-center gap-1 font-semibold ${
                                isBrandChanged
                                  ? 'px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/60'
                                  : 'text-sky-600 dark:text-sky-300'
                              }`}
                              title={`Marca: ${effectiveBrand}`}
                            >
                              <Tag className="w-3 h-3 shrink-0" />
                              <span>{effectiveBrand}</span>
                            </span>
                          )}
                          {(!effectiveBrand ||
                            effectiveBrand.toLowerCase() !== item.store.toLowerCase()) && (
                            <span
                              className={`inline-flex items-center gap-1 font-medium ${
                                isStoreChanged
                                  ? 'px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/60'
                                  : 'text-slate-700 dark:text-slate-200'
                              }`}
                              title={`Negozio: ${item.store}`}
                            >
                              <Store className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{item.store}</span>
                            </span>
                          )}
                          <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                            ·
                          </span>
                          <span
                            className={
                              isCategoryChanged
                                ? 'px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/60 font-semibold'
                                : ''
                            }
                          >
                            {getCategoryLabel(item.category)}
                          </span>
                        </div>

                        {renderRoomControl()}
                      </div>

                      {isNoLinkResearchUrl(item.url) ? (
                        <div
                          className={`block text-[15px] sm:text-sm font-semibold leading-snug break-words ${
                            isTitleChanged
                              ? 'pl-2 border-l-2 border-amber-400 text-amber-900 dark:text-amber-200'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {effectiveItem.title}
                        </div>
                      ) : (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className={`block text-[15px] sm:text-sm font-semibold leading-snug break-words ${
                            isTitleChanged
                              ? 'pl-2 border-l-2 border-amber-400 text-amber-900 hover:text-amber-700 dark:text-amber-200 dark:hover:text-amber-100'
                              : 'text-slate-900 hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-300'
                          }`}
                        >
                          {effectiveItem.title}
                        </a>
                      )}
                    </>
                  )}

                  {/* 3. Product Colors + Sizes + Model Code (inline wrap in list mode for compact height) */}
                  {(effectiveItem.color ||
                    allAvailableColors.length > 0 ||
                    effectiveItem.size ||
                    allAvailableSizes.length > 0 ||
                    item.model) && (
                    <div
                      className={
                        isList
                          ? 'flex flex-wrap items-start gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400'
                          : 'space-y-1.5 text-xs text-slate-500 dark:text-slate-400'
                      }
                    >
                      {allAvailableColors.length > 0 ? (
                        <CollapsibleColorChips
                          colors={allAvailableColors}
                          activeColor={effectiveItem.color}
                          unavailableColors={unavailableColorList}
                          addedColors={validAddedColors}
                          expanded={isColorsExpanded}
                          highlightActive={isColorChanged}
                          onToggleExpand={() =>
                            setExpandedColorsIds((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          readOnly={readOnly}
                          onSelectColor={(colOpt) => handleQuickColorSelect(item, colOpt)}
                        />
                      ) : effectiveItem.color ? (
                        <div className="flex flex-wrap items-center gap-1.5 min-h-[24px]">
                          <span
                            className={`inline-flex items-center gap-1.5 font-medium ${
                              isColorChanged
                                ? 'px-2 py-0.5 rounded-md border border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-100 font-semibold ring-1 ring-amber-400/60'
                                : 'text-slate-700 dark:text-slate-200'
                            }`}
                            title={`Colore: ${effectiveItem.color}`}
                          >
                            <ColorSwatchDot color={effectiveItem.color} size="md" />
                            <span>{effectiveItem.color}</span>
                          </span>
                        </div>
                      ) : null}

                      {allAvailableSizes.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1 min-h-[24px]">
                          <span
                            className={`text-[10px] uppercase tracking-wide mr-0.5 leading-none ${
                              isSizeChanged
                                ? 'text-amber-700 dark:text-amber-300 font-semibold'
                                : 'text-slate-500'
                            }`}
                          >
                            Taglia:
                          </span>
                          {allAvailableSizes.map((sizeOpt) => {
                            const sizeOptKey = normalizeSizeOptionKey(sizeOpt);
                            const isActive =
                              Boolean(effectiveItem.size) &&
                              normalizeSizeOptionKey(effectiveItem.size!) === sizeOptKey;
                            const isMissingOnSite = unavailableSizeKeys.has(sizeOptKey);
                            const isAddedOnSite = validAddedSizeKeySet.has(sizeOptKey);
                            const optPrice = findSizePrice(effectiveItem.sizePrices, sizeOpt);
                            const missingHint = isMissingOnSite
                              ? " · non più disponibile sul sito all'ultimo aggiornamento (opzione mantenuta)"
                              : isAddedOnSite
                                ? ' · nuova opzione trovata sul sito'
                                : '';
                            const sizeTooltip =
                              typeof optPrice === 'number'
                                ? `Seleziona taglia ${sizeOpt} · ${formatEuroIt(optPrice)}${missingHint}`
                                : `Seleziona taglia ${sizeOpt}${missingHint}`;
                            const activeSizeCls = isSizeChanged
                              ? 'bg-amber-50 border-amber-500 text-amber-900 dark:bg-amber-500/20 dark:border-amber-400 dark:text-amber-100 font-semibold ring-1 ring-amber-400/60'
                              : 'bg-sky-50 border-sky-500 text-sky-800 dark:bg-sky-500/15 dark:border-sky-400/70 dark:text-sky-200 font-semibold';
                            const dashedCls = isMissingOnSite ? 'border-dashed ' : '';
                            return readOnly ? (
                              <span
                                key={sizeOpt}
                                title={sizeTooltip}
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono text-[11px] leading-4 ${dashedCls}${
                                  isActive
                                    ? activeSizeCls
                                    : isMissingOnSite
                                      ? 'bg-slate-50/70 border-slate-300 text-slate-500 dark:bg-slate-950/40 dark:border-slate-700 dark:text-slate-400 opacity-85'
                                      : isAddedOnSite
                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 dark:bg-emerald-500/15 dark:border-emerald-400/70 dark:text-emerald-200 font-semibold'
                                        : 'bg-slate-50 border-slate-200 text-slate-500 dark:bg-slate-950/70 dark:border-slate-800 dark:text-slate-400'
                                }`}
                              >
                                <span>{sizeOpt}</span>
                                {isMissingOnSite && (
                                  <span className="text-[9px] font-sans font-medium opacity-75">
                                    (storico)
                                  </span>
                                )}
                                {isAddedOnSite && !isMissingOnSite && (
                                  <span className="text-[9px] font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                                    +Nuova
                                  </span>
                                )}
                              </span>
                            ) : (
                              <button
                                key={sizeOpt}
                                type="button"
                                onClick={() => handleQuickSizeSelect(item, sizeOpt)}
                                title={sizeTooltip}
                                className={`inline-flex items-center gap-1 min-h-[34px] sm:min-h-0 px-2.5 py-1 sm:px-2 sm:py-0.5 rounded-lg sm:rounded-md border font-mono text-xs sm:text-[11px] leading-4 transition-colors ${dashedCls}${
                                  isActive
                                    ? activeSizeCls
                                    : isMissingOnSite
                                      ? 'bg-slate-50/70 border-slate-300 text-slate-600 hover:border-slate-400 dark:bg-slate-950/40 dark:border-slate-700 dark:text-slate-400 dark:hover:border-slate-500 opacity-85'
                                      : isAddedOnSite
                                        ? 'bg-emerald-50 border-emerald-400 text-emerald-900 hover:border-emerald-500 dark:bg-emerald-500/15 dark:border-emerald-400/70 dark:text-emerald-200 font-semibold'
                                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300 dark:bg-slate-950/70 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-600'
                                }`}
                              >
                                <span>{sizeOpt}</span>
                                {isMissingOnSite && (
                                  <span className="text-[9px] font-sans font-medium opacity-75">
                                    (storico)
                                  </span>
                                )}
                                {isAddedOnSite && !isMissingOnSite && (
                                  <span className="text-[9px] font-sans font-semibold text-emerald-700 dark:text-emerald-300">
                                    +Nuova
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      ) : effectiveItem.size ? (
                        <div className="flex flex-wrap items-center gap-1.5 min-h-[24px]">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-md border font-mono text-[11px] leading-4 ${
                              isSizeChanged
                                ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-400 dark:bg-amber-500/20 dark:text-amber-100 font-semibold ring-1 ring-amber-400/60'
                                : 'border-slate-300 bg-slate-50 dark:border-slate-700 dark:bg-slate-950 text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {effectiveItem.size}
                          </span>
                        </div>
                      ) : null}

                      {item.model && (
                        <div
                          className={`inline-flex items-center min-h-[24px] font-mono text-[11px] ${
                            isModelChanged
                              ? 'px-1.5 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-900 dark:bg-amber-500/15 dark:border-amber-400/60 dark:text-amber-200'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Cod. {item.model}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 4. Grid Mode Price + Paid Price + Status Row */}
                  {!isList && (
                    <div className="flex flex-wrap items-center justify-between gap-2 py-2.5 border-y border-slate-200 dark:border-slate-800/80">
                      {renderPriceBlock(false)}

                      <div className="flex flex-wrap items-center gap-1.5">
                        {renderStatusControl()}
                        {renderExtraFamilyControl()}
                      </div>
                    </div>
                  )}

                  {/* 4a. Parent product reference badge (when this item is a peripheral of another product, e.g. PC fisso) */}
                  {(() => {
                    const parentId = sanitizeParentProductId(effectiveItem.parentProductId);
                    const parentRecord = parentId
                      ? allResearches.find((r) => r.id === parentId)
                      : undefined;
                    if (!parentRecord) return null;
                    return (
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => jumpToResearchCard(parentRecord.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-teal-300/90 dark:border-teal-500/40 bg-teal-50/80 dark:bg-teal-950/35 text-xs font-medium text-teal-800 dark:text-teal-200 hover:bg-teal-100/80 dark:hover:bg-teal-900/45 transition-colors max-w-full"
                          title={`Vai alla scheda di ${parentRecord.title}`}
                        >
                          <Link2 className="w-3.5 h-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
                          <span className="text-teal-700/80 dark:text-teal-300/80 shrink-0">
                            Periferica di:
                          </span>
                          <span className="font-semibold truncate">{parentRecord.title}</span>
                        </button>
                      </div>
                    );
                  })()}

                  {/* 4b. Multi-component current, desired & peripherals lists (e.g., PC builds) */}
                  {(() => {
                    const linkablePeripheralCandidates = [...allResearches]
                      .filter(
                        (r) =>
                          r.id !== item.id &&
                          sanitizeParentProductId(getEffectiveItem(r).parentProductId) !== item.id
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
                          if (effectiveItem.room && r.room === effectiveItem.room) s += 15;
                          if (r.category === 'elettronica') s += 10;
                          return s;
                        };
                        return score(b) - score(a) || a.title.localeCompare(b.title, 'it');
                      });
                    const shouldShowComponentsBlock =
                      (effectiveItem.components && effectiveItem.components.length > 0) ||
                      (effectiveItem.desiredComponents &&
                        effectiveItem.desiredComponents.length > 0) ||
                      (effectiveItem.peripherals && effectiveItem.peripherals.length > 0) ||
                      linkedPeripherals.length > 0;
                    if (!shouldShowComponentsBlock) return null;
                    return (
                    <ResearchComponentsList
                      components={effectiveItem.components || []}
                      desiredComponents={effectiveItem.desiredComponents || []}
                      peripherals={effectiveItem.peripherals || []}
                      linkedPeripherals={linkedPeripherals}
                      linkablePeripheralCandidates={linkablePeripheralCandidates}
                      compact={!isSpecsExpanded}
                      readOnly={readOnly}
                      showStationTotalFooter={false}
                      onUpdateComponent={async (componentId, nextComponent) => {
                        if (readOnly) return;
                        const current = sanitizeProductComponents(item.components) || [];
                        const nextComponents = current.map((c) =>
                          c.id === componentId ? nextComponent : c
                        );
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, { components: nextComponents })
                        );
                      }}
                      onDeleteComponent={async (componentId) => {
                        if (readOnly) return;
                        const current = sanitizeProductComponents(item.components) || [];
                        const nextComponents = current.filter((c) => c.id !== componentId);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            components:
                              nextComponents.length > 0 ? nextComponents : undefined,
                          })
                        );
                      }}
                      onAddComponent={async (nextComponent) => {
                        if (readOnly) return;
                        const current = sanitizeProductComponents(item.components) || [];
                        const nextComponents = [...current, nextComponent].slice(0, 24);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, { components: nextComponents })
                        );
                      }}
                      onAddDesiredComponent={async (nextComponent) => {
                        if (readOnly) return;
                        const current =
                          sanitizeProductComponents(item.desiredComponents) || [];
                        const nextDesired = [...current, nextComponent].slice(0, 24);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            desiredComponents: nextDesired,
                          })
                        );
                      }}
                      onUpdateDesiredComponent={async (componentId, nextComponent) => {
                        if (readOnly) return;
                        const current =
                          sanitizeProductComponents(item.desiredComponents) || [];
                        const nextDesired = current.map((c) =>
                          c.id === componentId ? nextComponent : c
                        );
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            desiredComponents: nextDesired,
                          })
                        );
                      }}
                      onDeleteDesiredComponent={async (componentId) => {
                        if (readOnly) return;
                        const current =
                          sanitizeProductComponents(item.desiredComponents) || [];
                        const nextDesired = current.filter((c) => c.id !== componentId);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            desiredComponents:
                              nextDesired.length > 0 ? nextDesired : undefined,
                          })
                        );
                      }}
                      onPromoteDesiredComponent={async (componentId) => {
                        if (readOnly) return;
                        const desired =
                          sanitizeProductComponents(item.desiredComponents) || [];
                        const target = desired.find((c) => c.id === componentId);
                        if (!target) return;
                        const current = sanitizeProductComponents(item.components) || [];
                        if (current.length >= 24) return;
                        const promoted: ProductResearchComponent = {
                          ...target,
                          purchased: true,
                        };
                        const nextDesired = desired.filter((c) => c.id !== componentId);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            components: [...current, promoted],
                            desiredComponents:
                              nextDesired.length > 0 ? nextDesired : undefined,
                          })
                        );
                      }}
                      onAddPeripheral={async (nextPeripheral) => {
                        if (readOnly) return;
                        const current = sanitizeProductPeripherals(item.peripherals) || [];
                        const nextPeripherals = [...current, nextPeripheral].slice(0, 24);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            peripherals: nextPeripherals,
                          })
                        );
                      }}
                      onUpdatePeripheral={async (peripheralId, nextPeripheral) => {
                        if (readOnly) return;
                        const current = sanitizeProductPeripherals(item.peripherals) || [];
                        const nextPeripherals = current.map((p) =>
                          p.id === peripheralId ? nextPeripheral : p
                        );
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            peripherals: nextPeripherals,
                          })
                        );
                      }}
                      onDeletePeripheral={async (peripheralId) => {
                        if (readOnly) return;
                        const current = sanitizeProductPeripherals(item.peripherals) || [];
                        const nextPeripherals = current.filter((p) => p.id !== peripheralId);
                        await onUpdateResearch(
                          item.id,
                          buildPreservedUpdatePayload(item, {
                            peripherals:
                              nextPeripherals.length > 0 ? nextPeripherals : undefined,
                          })
                        );
                      }}
                      onLinkPeripheralProduct={async (childProductId) => {
                        if (readOnly || childProductId === item.id) return;
                        const child = allResearches.find((r) => r.id === childProductId);
                        if (!child) return;
                        await onUpdateResearch(
                          child.id,
                          buildPreservedUpdatePayload(child, { parentProductId: item.id })
                        );
                      }}
                      onUnlinkPeripheralProduct={async (childProductId) => {
                        if (readOnly) return;
                        const child = allResearches.find((r) => r.id === childProductId);
                        if (!child) return;
                        await onUpdateResearch(
                          child.id,
                          buildPreservedUpdatePayload(child, { parentProductId: undefined })
                        );
                      }}
                      onJumpToProduct={jumpToResearchCard}
                      onInspectComponentUrl={async (url) => {
                        const inspected = await inspectProductLink(url);
                        return {
                          title: inspected.title,
                          imageUrl: inspected.imageUrl,
                          store: inspected.store,
                          priceEur: inspected.priceEur,
                        };
                      }}
                    />
                    );
                  })()}

                  {/* 5. Specifications & Notes with Vedi tutti i dettagli / Mostra meno in both Grid & List */}
                  {(filteredSpecEntries.length > 0 ||
                    hasUniqueNotes ||
                    validRemovedTechList.length > 0 ||
                    validRemovedBulletsList.length > 0) && (
                    <div
                      className={`${isList ? 'space-y-1' : 'space-y-2'} ${
                        isSpecsChanged
                          ? 'pl-2 border-l-2 border-amber-400 bg-amber-50/40 dark:bg-amber-500/10 rounded-r-md py-0.5'
                          : ''
                      }`}
                    >

                      {hasUniqueNotes && (
                        <p
                          className={`text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words ${
                            isList && !isSpecsExpanded ? 'line-clamp-1 sm:line-clamp-none' : ''
                          } ${
                            isNotesChanged && !isSpecsChanged
                              ? 'pl-2 border-l-2 border-amber-400 bg-amber-50/40 dark:bg-amber-500/10 rounded-r-md py-0.5'
                              : ''
                          }`}
                        >
                          {item.notes}
                        </p>
                      )}

                      {(visibleTechSpecs.length > 0 || validRemovedTechList.length > 0) && (
                        <ul
                          className={
                            isList
                              ? `${isSpecsExpanded || validRemovedTechList.length > 0 ? 'grid' : 'hidden sm:grid'} grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-0.5 text-[11px] text-slate-600 dark:text-slate-300 leading-snug`
                              : 'space-y-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed'
                          }
                        >
                          {visibleTechSpecs.map((entry, idx) => {
                            const isColorSpec =
                              entry.label?.toLowerCase() === 'colore' ||
                              entry.label?.toLowerCase() === 'color';
                            const labelKey = entry.label ? normalizeSpecLabelKey(entry.label) : '';
                            const isAddedSpec = labelKey ? addedTechMap.has(labelKey) : false;
                            const modSpec = labelKey ? modifiedTechMap.get(labelKey) : undefined;
                            return (
                              <li
                                key={`tech-${idx}`}
                                className={`flex items-start gap-1.5 min-w-0 ${
                                  isAddedSpec
                                    ? 'px-1.5 py-0.5 rounded bg-emerald-50/85 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/30'
                                    : modSpec
                                      ? 'px-1.5 py-0.5 rounded bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/30'
                                      : ''
                                }`}
                              >
                                <span className="text-sky-600 dark:text-sky-400 shrink-0">·</span>
                                <span className="min-w-0 break-words">
                                  {isColorSpec ? (
                                    <span
                                      className="inline-flex items-center gap-1.5"
                                      title={`Colore: ${entry.value}`}
                                    >
                                      <ColorSwatchDot color={entry.value} size="sm" />
                                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                                        {entry.value}
                                      </span>
                                    </span>
                                  ) : (
                                    <>
                                      <span className="text-slate-500 dark:text-slate-400">{entry.label}: </span>
                                      <span className="text-slate-800 dark:text-slate-200 font-medium">
                                        {entry.value}
                                      </span>
                                    </>
                                  )}
                                  {isAddedSpec && (
                                    <span className="ml-1.5 px-1 py-0 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200 text-[9px] font-semibold">
                                      Nuova
                                    </span>
                                  )}
                                  {modSpec && (
                                    <span className="ml-1.5 inline-flex flex-wrap items-center gap-1">
                                      <span className="px-1 py-0 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/25 dark:text-amber-200 text-[9px] font-semibold">
                                        Aggiornata
                                      </span>
                                      <span className="text-[10px] text-amber-800/90 dark:text-amber-300/90">
                                        (prima: {modSpec.prevValue})
                                      </span>
                                    </span>
                                  )}
                                </span>
                              </li>
                            );
                          })}
                          {validRemovedTechList.map((remSpec, idx) => (
                            <li
                              key={`tech-rem-${idx}`}
                              className="flex items-start gap-1.5 min-w-0 px-1.5 py-0.5 rounded border border-dashed border-rose-300/90 dark:border-rose-500/40 bg-rose-50/70 dark:bg-rose-950/20"
                            >
                              <span className="px-1 py-0 rounded bg-rose-100 text-rose-800 dark:bg-rose-500/25 dark:text-rose-200 text-[9px] font-semibold shrink-0 mt-0.5">
                                Rimossa
                              </span>
                              <span className="min-w-0 break-words line-through text-rose-800/80 dark:text-rose-200/80">
                                <span>{remSpec.label}: </span>
                                <span className="font-medium">{remSpec.prevValue}</span>
                              </span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {(visibleDescriptiveSpecs.length > 0 || validRemovedBulletsList.length > 0) && (
                        <div
                          className={
                            visibleTechSpecs.length > 0 || validRemovedTechList.length > 0
                              ? 'pt-1.5 mt-1.5 border-t border-slate-200 dark:border-slate-800/70 space-y-1.5'
                              : 'space-y-1.5'
                          }
                        >
                          {visibleDescriptiveSpecs.length > 0 && (
                            <ul
                              className={
                                isList
                                  ? `${isSpecsExpanded ? 'block' : 'hidden sm:block'} columns-1 ${
                                      visibleDescriptiveSpecs.length === 2 ||
                                      visibleDescriptiveSpecs.length === 4
                                        ? 'md:columns-2'
                                        : visibleDescriptiveSpecs.length >= 3
                                          ? 'md:columns-2 xl:columns-3'
                                          : ''
                                    } gap-x-5 text-[11px] text-slate-600 dark:text-slate-300 leading-snug`
                                  : 'space-y-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed'
                              }
                            >
                              {visibleDescriptiveSpecs.map((entry, idx) => {
                                const dashIdx = entry.value.indexOf(' — ');
                                const hasLeadHeadline = dashIdx > 2 && dashIdx <= 90;
                                const isAddedBullet = addedBulletKeySet.has(
                                  normalizeBulletCompareKey(entry.value)
                                );
                                return (
                                  <li
                                    key={`desc-${idx}`}
                                    className={`${
                                      isList
                                        ? 'break-inside-avoid mb-1.5 last:mb-0'
                                        : 'flex items-start gap-1.5 min-w-0'
                                    } ${
                                      isAddedBullet
                                        ? 'px-1.5 py-0.5 rounded bg-emerald-50/85 dark:bg-emerald-500/10 border border-emerald-200/80 dark:border-emerald-500/30'
                                        : ''
                                    }`}
                                  >
                                    <div className="flex items-start gap-1.5 min-w-0">
                                      <span className="text-sky-600 dark:text-sky-400 shrink-0">·</span>
                                      <span className="min-w-0 break-words">
                                        {hasLeadHeadline ? (
                                          <>
                                            <span className="text-slate-900 dark:text-slate-100 font-semibold">
                                              {entry.value.slice(0, dashIdx)}
                                            </span>
                                            <span className="text-slate-600 dark:text-slate-300">
                                              {entry.value.slice(dashIdx)}
                                            </span>
                                          </>
                                        ) : (
                                          <span>{entry.value}</span>
                                        )}
                                        {isAddedBullet && (
                                          <span className="ml-1.5 px-1 py-0 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200 text-[9px] font-semibold">
                                            Nuova
                                          </span>
                                        )}
                                      </span>
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          )}

                          {validRemovedBulletsList.length > 0 && (
                            <ul className="space-y-1 text-[11px] leading-snug">
                              {validRemovedBulletsList.map((remBullet, idx) => (
                                <li
                                  key={`desc-rem-${idx}`}
                                  className="flex items-start gap-1.5 min-w-0 px-2 py-1 rounded border border-dashed border-rose-300/90 dark:border-rose-500/40 bg-rose-50/75 dark:bg-rose-950/20"
                                >
                                  <span className="px-1.5 py-0 rounded bg-rose-100 text-rose-800 dark:bg-rose-500/25 dark:text-rose-200 text-[9px] font-semibold shrink-0 mt-0.5">
                                    Rimossa dal sito
                                  </span>
                                  <span className="min-w-0 break-words line-through text-rose-800/85 dark:text-rose-200/85">
                                    {remBullet}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {(hasExtraDetails || (isList && filteredSpecEntries.length > 0)) && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedSpecsIds((prev) => ({
                              ...prev,
                              [item.id]: !prev[item.id],
                            }))
                          }
                          className={`${
                            hasExtraDetails ? 'inline-flex' : 'inline-flex sm:hidden'
                          } items-center gap-1 min-h-[38px] sm:min-h-0 py-1 sm:py-0 text-xs sm:text-[11px] text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 font-medium`}
                        >
                          {isSpecsExpanded ? (
                            <>
                              <ChevronUp className="w-3 h-3" />
                              Mostra meno
                            </>
                          ) : (
                            <>
                              <ChevronDown className="w-3 h-3" />
                              Vedi tutti i dettagli ({filteredSpecEntries.length})
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {isTendeDaSoleProduct(effectiveItem.title) && (
                    <TendeDaSoleTaxCard variant="card" isList={isList} />
                  )}

                  {/* 6. Bottom-pinned Attachments & Actions */}
                  {(!isList || isAttachOpen) && (
                  <div className="mt-auto space-y-2">
                    {/* In Grid mode show attachments header row; in List mode show drawer only when expanded/populated */}
                    {(!isList && (totalAttachmentCount > 0 || !readOnly || isAttachOpen)) ||
                    (isList && isAttachOpen) ? (
                      <div className="border-t border-slate-200 dark:border-slate-800/70 pt-2 space-y-2">
                        {!isList && (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenAttachmentsIds((prev) => ({
                                  ...prev,
                                  [item.id]: !isAttachOpen,
                                }))
                              }
                              title={
                                allSavedDocsLinkOnly
                                  ? `Allegati (${totalAttachmentCount}): salvati solo come link diretti esterni (non archiviati come file)`
                                  : linkOnlyDocsCount > 0
                                    ? `Allegati (${totalAttachmentCount}): ${archivedDocsCount} file archiviati e ${linkOnlyDocsCount} solo link diretti`
                                    : `Allegati (${totalAttachmentCount})`
                              }
                              className={`inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1 rounded-lg border text-xs sm:text-[11px] transition-colors ${
                                allSavedDocsLinkOnly
                                  ? isAttachOpen
                                    ? 'font-semibold text-amber-950 bg-amber-100 border-amber-400 dark:text-amber-100 dark:bg-amber-500/30 dark:border-amber-400/80'
                                    : 'font-semibold text-amber-900 hover:text-amber-950 bg-amber-50 hover:bg-amber-100 border-amber-300 dark:text-amber-200 dark:hover:text-amber-100 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 dark:border-amber-400/60'
                                  : totalAttachmentCount > 0
                                    ? isAttachOpen
                                      ? 'font-semibold text-emerald-900 bg-emerald-100 border-emerald-400 dark:text-emerald-100 dark:bg-emerald-500/30 dark:border-emerald-400/80'
                                      : 'font-semibold text-emerald-800 hover:text-emerald-950 bg-emerald-50 hover:bg-emerald-100 border-emerald-300 dark:text-emerald-200 dark:hover:text-emerald-100 dark:bg-emerald-500/20 dark:hover:bg-emerald-500/30 dark:border-emerald-400/60'
                                    : 'font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200 border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/70'
                              } ${
                                isAttachChanged
                                  ? 'ring-2 ring-amber-400/80'
                                  : queuedDraftDocs.length > 0
                                    ? 'ring-1 ring-sky-400/75'
                                    : ''
                              }`}
                            >
                              {allSavedDocsLinkOnly ? (
                                <Link2 className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                              ) : (
                                <Paperclip
                                  className={`w-3.5 h-3.5 ${
                                    totalAttachmentCount > 0
                                      ? 'text-emerald-600 dark:text-emerald-300'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                />
                              )}
                              <span>Allegati ({totalAttachmentCount})</span>
                              {allSavedDocsLinkOnly ? (
                                <span className="px-1 py-0 rounded bg-amber-200/80 text-amber-950 dark:bg-amber-400/25 dark:text-amber-100 text-[9px] font-bold">
                                  solo link
                                </span>
                              ) : linkOnlyDocsCount > 0 ? (
                                <span className="px-1 py-0 rounded bg-amber-100 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200 text-[9px] font-semibold">
                                  +{linkOnlyDocsCount} link
                                </span>
                              ) : null}
                              {isAttachOpen ? (
                                <ChevronUp
                                  className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${
                                    allSavedDocsLinkOnly
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : totalAttachmentCount > 0
                                        ? 'text-emerald-600 dark:text-emerald-300'
                                        : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                />
                              ) : (
                                <ChevronDown
                                  className={`w-3.5 h-3.5 sm:w-3 sm:h-3 ${
                                    allSavedDocsLinkOnly
                                      ? 'text-amber-700 dark:text-amber-300'
                                      : totalAttachmentCount > 0
                                        ? 'text-emerald-600 dark:text-emerald-300'
                                        : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                />
                              )}
                            </button>

                            {!readOnly && (
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isUploadingHere}
                                  onClick={() => triggerCardFileUpload(item)}
                                  className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-medium whitespace-nowrap text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:border-sky-500/30 rounded-lg sm:rounded-md transition-colors disabled:opacity-50"
                                >
                                  {isUploadingHere ? (
                                    <Loader2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 animate-spin" />
                                  ) : (
                                    <Upload className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                  )}
                                  <span>{isUploadingHere ? 'Carico...' : 'Allega file'}</span>
                                </button>
                                {onAddResearchDocumentLink && (
                                  <button
                                    type="button"
                                    disabled={isUploadingHere}
                                    onClick={() => {
                                      setOpenAttachmentsIds((prev) => ({ ...prev, [item.id]: true }));
                                      setCardLinkDrawerOpen((prev) => ({
                                        ...prev,
                                        [item.id]: !prev[item.id],
                                      }));
                                    }}
                                    className="inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-medium whitespace-nowrap text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 dark:border-indigo-500/30 rounded-lg sm:rounded-md transition-colors disabled:opacity-50"
                                  >
                                    <Link2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                    <span>Allega link</span>
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {!readOnly && isAttachOpen && (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-[10px]">
                              <span className="text-slate-500 dark:text-slate-400 shrink-0">Tipo allegato:</span>
                              <select
                                value={selectedAttachType}
                                onChange={(e) =>
                                  setCardAttachType((prev) => ({
                                    ...prev,
                                    [item.id]: e.target.value as ArticleAttachmentType,
                                  }))
                                }
                                className="flex-1 min-w-[160px] max-w-xs min-h-[42px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1 text-base sm:text-[11px] bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg sm:rounded text-slate-800 dark:text-slate-200 dark:[color-scheme:dark] focus:outline-none focus:border-sky-500"
                              >
                                {ATTACHMENT_TYPE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                              {isList && (
                                <>
                                  <button
                                    type="button"
                                    disabled={isUploadingHere}
                                    onClick={() => triggerCardFileUpload(item)}
                                    className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-medium whitespace-nowrap text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 dark:text-sky-300 dark:bg-sky-500/10 dark:hover:bg-sky-500/20 dark:border-sky-500/30 rounded-lg sm:rounded-md transition-colors disabled:opacity-50"
                                  >
                                    {isUploadingHere ? (
                                      <Loader2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 animate-spin" />
                                    ) : (
                                      <Upload className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                    )}
                                    <span>{isUploadingHere ? 'Carico...' : 'Carica file'}</span>
                                  </button>
                                  {onAddResearchDocumentLink && (
                                    <button
                                      type="button"
                                      disabled={isUploadingHere}
                                      onClick={() =>
                                        setCardLinkDrawerOpen((prev) => ({
                                          ...prev,
                                          [item.id]: !prev[item.id],
                                        }))
                                      }
                                      className="inline-flex items-center gap-1.5 min-h-[42px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-medium whitespace-nowrap text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 dark:text-indigo-300 dark:bg-indigo-500/10 dark:hover:bg-indigo-500/20 dark:border-indigo-500/30 rounded-lg sm:rounded-md transition-colors disabled:opacity-50"
                                    >
                                      <Link2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                      <span>Allega link</span>
                                    </button>
                                  )}
                                </>
                              )}
                            </div>

                            {cardLinkDrawerOpen[item.id] && (
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-1.5 bg-slate-50 dark:bg-slate-950/75 border border-indigo-200 dark:border-indigo-500/30 rounded-lg p-2">
                                <input
                                  type="url"
                                  inputMode="url"
                                  disabled={isUploadingHere}
                                  value={cardAttachLinkUrl[item.id] || ''}
                                  onChange={(e) =>
                                    setCardAttachLinkUrl((prev) => ({
                                      ...prev,
                                      [item.id]: e.target.value,
                                    }))
                                  }
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      void handleCardAttachLink(item);
                                    }
                                  }}
                                  placeholder="https://... (PDF scheda prodotto, manuale, Google Drive)"
                                  className="flex-1 min-w-0 min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2.5 sm:py-1.5 text-base sm:text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg sm:rounded text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
                                />
                                <button
                                  type="button"
                                  disabled={isUploadingHere || !(cardAttachLinkUrl[item.id] || '').trim()}
                                  onClick={() => void handleCardAttachLink(item)}
                                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] sm:min-h-0 px-3.5 py-2 sm:px-2.5 sm:py-1.5 text-xs sm:text-[11px] font-semibold whitespace-nowrap text-white bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-400 dark:text-slate-950 rounded-lg sm:rounded transition-colors disabled:opacity-50"
                                >
                                  {isUploadingHere ? (
                                    <Loader2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 animate-spin" />
                                  ) : (
                                    <Link2 className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                                  )}
                                  <span>{isUploadingHere ? 'Salvo...' : 'Salva link'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}

                        {isAttachOpen && queuedDraftDocs.length > 0 && (() => {
                          const selectedCount = queuedDraftDocs.filter((d) => !d.excluded).length;
                          const olderExcludedCount = queuedDraftDocs.filter(
                            (d) => Boolean(d.isOlderVersion) && Boolean(d.excluded)
                          ).length;
                          return (
                            <div className="space-y-1.5">
                              <div className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium px-0.5 leading-relaxed">
                                {olderExcludedCount > 0 ? (
                                  <>
                                    Documenti rilevati: <span className="font-semibold">{selectedCount} selezionati</span> per il salvataggio ·{' '}
                                    <span className="text-amber-700 dark:text-amber-300 font-semibold">
                                      {olderExcludedCount} {olderExcludedCount === 1 ? 'versione vecchia ignorata' : 'versioni vecchie ignorate'}
                                    </span>{' '}
                                    di default (clicca su un file per tenerlo o escluderlo).
                                  </>
                                ) : (
                                  <>
                                    Documenti rilevati dal sito ({selectedCount}/{queuedDraftDocs.length}): verranno scaricati e salvati (anche in Documenti) cliccando &quot;Salva modifiche&quot; (clicca per includere/escludere).
                                  </>
                                )}
                              </div>
                              <div className={isList ? 'grid grid-cols-1 md:grid-cols-2 gap-1.5' : 'space-y-1.5'}>
                                {queuedDraftDocs.map((docLink) => {
                                  const mappedDocType: ArticleAttachmentType =
                                    resolveProductOfficialDocAttachmentType(docLink);
                                  const docMeta = getAttachmentTypeMeta(mappedDocType);
                                  const isOlder = Boolean(docLink.isOlderVersion);
                                  const isExcluded = Boolean(docLink.excluded);
                                  const toggleDocIncluded = () => {
                                    if (readOnly) return;
                                    setPendingDraftFoundDocs((prev) => {
                                      const curr = prev[item.id] || [];
                                      return {
                                        ...prev,
                                        [item.id]: curr.map((d) =>
                                          d.url === docLink.url ? { ...d, excluded: !d.excluded } : d
                                        ),
                                      };
                                    });
                                  };
                                  return (
                                    <div
                                      key={docLink.url}
                                      role="button"
                                      tabIndex={readOnly ? -1 : 0}
                                      aria-pressed={!isExcluded}
                                      onClick={toggleDocIncluded}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          toggleDocIncluded();
                                        }
                                      }}
                                      title={
                                        isExcluded
                                          ? 'File escluso dal salvataggio — clicca per includerlo comunque'
                                          : 'File selezionato per il salvataggio — clicca per escluderlo'
                                      }
                                      className={`flex items-center justify-between gap-2 rounded-lg sm:rounded-md min-h-[44px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1.5 text-xs sm:text-[11px] border transition-all select-none ${
                                        readOnly ? '' : 'cursor-pointer'
                                      } ${
                                        isExcluded
                                          ? isOlder
                                            ? 'bg-amber-50/40 dark:bg-amber-950/15 border-dashed border-amber-300/80 dark:border-amber-500/40 opacity-80 hover:opacity-100 hover:border-amber-400'
                                            : 'bg-slate-100/70 dark:bg-slate-900/60 border-dashed border-slate-300 dark:border-slate-700 opacity-75 hover:opacity-100'
                                          : isOlder
                                            ? 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-400 dark:border-amber-400/70 shadow-xs'
                                            : 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-500/35 hover:border-emerald-300 dark:hover:border-emerald-400/60'
                                      }`}
                                    >
                                      <div className="min-w-0 flex items-center gap-2">
                                        <span
                                          className={`inline-flex items-center justify-center w-5 h-5 sm:w-4 sm:h-4 rounded border shrink-0 transition-colors ${
                                            isExcluded
                                              ? isOlder
                                                ? 'border-amber-400 dark:border-amber-500/70 bg-white/70 dark:bg-slate-950/40'
                                                : 'border-slate-400 dark:border-slate-600 bg-white/70 dark:bg-slate-950/40'
                                              : isOlder
                                                ? 'border-amber-600 bg-amber-600 text-white dark:border-amber-400 dark:bg-amber-400 dark:text-slate-950'
                                                : 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-400 dark:bg-emerald-400 dark:text-slate-950'
                                          }`}
                                        >
                                          {!isExcluded && <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3" />}
                                        </span>
                                        <div className="min-w-0">
                                          <div
                                            className={`truncate transition-colors ${
                                              isExcluded
                                                ? 'text-slate-500 dark:text-slate-400 line-through'
                                                : 'text-slate-800 dark:text-slate-100 font-medium'
                                            }`}
                                          >
                                            {docLink.title}
                                          </div>
                                          <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                            <span className={`px-1.5 py-0.5 rounded border ${docMeta.badgeClass}`}>
                                              {docMeta.label}
                                            </span>
                                            {isOlder ? (
                                              <span
                                                className={`px-1.5 py-0.5 rounded font-medium ${
                                                  isExcluded
                                                    ? 'bg-amber-100 text-amber-800 border border-amber-300/80 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40'
                                                    : 'bg-amber-200/90 text-amber-950 border border-amber-400 dark:bg-amber-500/35 dark:text-amber-100 dark:border-amber-400/70'
                                                }`}
                                              >
                                                {isExcluded
                                                  ? 'Versione vecchia · ignorata'
                                                  : 'Versione vecchia · inclusa'}
                                              </span>
                                            ) : (
                                              <span
                                                className={`px-1.5 py-0.5 rounded font-medium ${
                                                  isExcluded
                                                    ? 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                    : 'bg-sky-100/80 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200'
                                                }`}
                                              >
                                                {isExcluded ? 'Escluso · clicca per includere' : 'In coda al salvataggio'}
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <a
                                          href={docLink.url}
                                          target="_blank"
                                          rel="noreferrer"
                                          onClick={(e) => e.stopPropagation()}
                                          title="Apri anteprima originale in nuova scheda"
                                          aria-label="Apri anteprima originale"
                                          className="w-10 h-10 sm:w-auto sm:h-auto sm:p-1 inline-flex items-center justify-center text-sky-600 hover:bg-sky-100/80 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg sm:rounded transition-colors"
                                        >
                                          <ExternalLink className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                        </a>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}

                        {isAttachOpen && (itemDocs.length > 0 || optionalOlderDocs.length > 0) && (
                          <div className="space-y-2">
                            {itemDocs.length > 0 && (
                              <div className={isList ? 'grid grid-cols-1 md:grid-cols-2 gap-1.5' : 'space-y-1.5'}>
                                {itemDocs.map((docItem) => {
                                    const parsedRef = parseResearchDocumentRef(docItem.referenceCode);
                                    const savedDocType = parsedRef?.docType || 'altro';
                                    const effectiveDocType =
                                      pendingCardEdits[item.id]?.docTypes?.[docItem.id] ?? savedDocType;
                                    const docMeta = getAttachmentTypeMeta(effectiveDocType);
                                    const resolvedDocFmt = vaultDocFormatById[docItem.id];
                                    const isImg =
                                      resolvedDocFmt === 'image' ||
                                      Boolean(docItem.fileMime?.startsWith('image/'));
                                    const isLinkOnlyDoc = !docItem.fileSize && Boolean(docItem.cloudUrl);
                                    const isRetryingHere = retryingDocId === docItem.id;
                                    const docNormUrl = (docItem.cloudUrl || '').split('#')[0].toLowerCase();
                                    const isWasOlderDoc =
                                      Boolean(docNormUrl) && knownOlderDocUrlsRef.current.has(docNormUrl);
                                    const openTabHref = isLinkOnlyDoc
                                      ? docItem.cloudUrl
                                      : vaultDocUrls[docItem.id];
                                    const notesLow = (docItem.notes || '').toLowerCase();
                                    const linkReasonShort = notesLow.includes('> 6') || notesLow.includes('troppo grande')
                                      ? 'File > 6 MB (limite archivio)'
                                      : notesLow.includes('bloccato')
                                        ? 'Download bloccato dal sito'
                                        : notesLow.includes('pagina web')
                                          ? 'Pagina web esterna'
                                          : 'Solo link esterno · file non archiviato';
                                    const cardDocDisplayTitle = (() => {
                                      const rawTitle = (docItem.title || '').trim();
                                      const prodLow = effectiveItem.title.trim().toLowerCase();
                                      const sepIdx = rawTitle.lastIndexOf(' · ');
                                      if (sepIdx > 0 && prodLow) {
                                        const left = rawTitle.slice(0, sepIdx).trim();
                                        const right = rawTitle.slice(sepIdx + 3).trim().toLowerCase();
                                        if (right && prodLow.startsWith(right)) {
                                          return left;
                                        }
                                        if (left && prodLow.startsWith(left.toLowerCase())) {
                                          return resolveDocumentDisplayFileName(
                                            docItem.fileName,
                                            rawTitle.slice(sepIdx + 3).trim() || rawTitle,
                                            rawTitle
                                          );
                                        }
                                      }
                                      return resolveDocumentDisplayFileName(
                                        rawTitle,
                                        docItem.fileName,
                                        'Allegato'
                                      );
                                    })();
                                    const isReceiptOrWarranty =
                                      effectiveDocType === 'scontrino_fattura' ||
                                      effectiveDocType === 'garanzia_extra_family';
                                    const tileColorClass =
                                      isLinkOnlyDoc || isWasOlderDoc
                                        ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300 ring-1 ring-inset ring-amber-200/80 dark:ring-amber-500/30'
                                        : isImg
                                          ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 ring-1 ring-inset ring-indigo-200/80 dark:ring-indigo-500/30'
                                          : isReceiptOrWarranty
                                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 ring-1 ring-inset ring-emerald-200/80 dark:ring-emerald-500/30'
                                            : 'bg-sky-50 dark:bg-sky-500/15 text-sky-600 dark:text-sky-300 ring-1 ring-inset ring-sky-200/80 dark:ring-sky-500/30';
                                    const categoryTextClass =
                                      isLinkOnlyDoc || isWasOlderDoc
                                        ? 'font-semibold text-amber-700 dark:text-amber-300'
                                        : isImg
                                          ? 'font-semibold text-indigo-700 dark:text-indigo-300'
                                          : isReceiptOrWarranty
                                            ? 'font-semibold text-emerald-700 dark:text-emerald-300'
                                            : 'font-semibold text-sky-700 dark:text-sky-300';
                                    const isPdfFile =
                                      !isImg &&
                                      (resolvedDocFmt === 'pdf' ||
                                        docItem.fileMime === 'application/pdf' ||
                                        /\.pdf(?:[?#]|$)/i.test(
                                          `${docItem.fileName || ''} ${docItem.cloudUrl || ''}`
                                        ));
                                    return (
                                      <div
                                        key={docItem.id}
                                        className={`flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-xs border transition-colors ${
                                          isLinkOnlyDoc || isWasOlderDoc
                                            ? 'bg-amber-50/55 dark:bg-amber-950/20 border-amber-300/80 dark:border-amber-500/40'
                                            : 'bg-white dark:bg-slate-900/90 border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                                        }`}
                                      >
                                        <div className="min-w-0 flex items-center gap-2.5">
                                          <div
                                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tileColorClass}`}
                                          >
                                            {isImg ? (
                                              <ImageIcon className="w-4 h-4" />
                                            ) : isLinkOnlyDoc ? (
                                              <Link2 className="w-4 h-4" />
                                            ) : (
                                              <FileText className="w-4 h-4" />
                                            )}
                                          </div>
                                          <div className="min-w-0">
                                            <div className="flex items-center gap-1 min-w-0">
                                              {docItem.pinned && (
                                                <Star
                                                  aria-label="Documento preferito"
                                                  className="w-3 h-3 fill-amber-500 text-amber-500 shrink-0"
                                                />
                                              )}
                                              {openTabHref ? (
                                                <a
                                                  href={openTabHref}
                                                  target="_blank"
                                                  rel="noreferrer"
                                                  className="block text-slate-900 hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-300 font-semibold truncate transition-colors"
                                                  title={`Apri in nuova scheda: ${docItem.title || docItem.fileName}`}
                                                >
                                                  {cardDocDisplayTitle}
                                                </a>
                                              ) : (
                                                <button
                                                  type="button"
                                                  disabled={openingDocId === docItem.id}
                                                  onClick={() => void handleOpenDocInNewTab(docItem)}
                                                  className="block w-full text-left text-slate-900 hover:text-sky-600 dark:text-slate-100 dark:hover:text-sky-300 font-semibold truncate transition-colors disabled:opacity-50"
                                                  title={`Apri in nuova scheda: ${docItem.title || docItem.fileName}`}
                                                >
                                                  {cardDocDisplayTitle}
                                                </button>
                                              )}
                                            </div>
                                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                                              <span className={categoryTextClass}>
                                                {docMeta.label}
                                              </span>
                                              {docItem.fileSize ? (
                                                <>
                                                  <span aria-hidden="true">·</span>
                                                  <span>{isImg ? 'Immagine' : isPdfFile ? 'PDF' : 'File'}</span>
                                                  <span aria-hidden="true">·</span>
                                                  <span className="font-mono">
                                                    {formatFileSize(docItem.fileSize)}
                                                  </span>
                                                </>
                                              ) : isLinkOnlyDoc ? (
                                                <>
                                                  <span aria-hidden="true">·</span>
                                                  <span
                                                    className="text-amber-700 dark:text-amber-300 font-medium"
                                                    title={
                                                      docItem.notes ||
                                                      'Solo link diretto esterno: file non archiviato in locale/Firestore (es. > 6 MB o download bloccato). Puoi comunque caricare un file manualmente.'
                                                    }
                                                  >
                                                    {linkReasonShort}
                                                  </span>
                                                </>
                                              ) : null}
                                              {docItem.expiryDate && (
                                                <>
                                                  <span aria-hidden="true">·</span>
                                                  <span>Scad. {docItem.expiryDate}</span>
                                                </>
                                              )}
                                            </div>
                                          </div>
                                        </div>

                                        <div className="flex items-center justify-end gap-0.5 shrink-0">
                                            {openTabHref ? (
                                              <a
                                                href={openTabHref}
                                                target="_blank"
                                                rel="noreferrer"
                                                title="Apri in nuova scheda"
                                                aria-label="Apri in nuova scheda"
                                                className="w-7 h-7 inline-flex items-center justify-center text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-500/15 rounded-lg transition-colors"
                                              >
                                                <ExternalLink className="w-3.5 h-3.5" />
                                              </a>
                                            ) : (
                                              <button
                                                type="button"
                                                disabled={openingDocId === docItem.id}
                                                onClick={() => void handleOpenDocInNewTab(docItem)}
                                                title="Apri in nuova scheda"
                                                aria-label="Apri in nuova scheda"
                                                className="w-7 h-7 inline-flex items-center justify-center text-sky-600 hover:bg-sky-50 dark:text-sky-300 dark:hover:bg-sky-500/15 rounded-lg transition-colors disabled:opacity-50"
                                              >
                                                {openingDocId === docItem.id ? (
                                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                  <ExternalLink className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            )}
                                            {isLinkOnlyDoc && !readOnly && (
                                              <>
                                                <button
                                                  type="button"
                                                  disabled={isRetryingHere || isUploadingHere}
                                                  onClick={() =>
                                                    void handleRetryLinkOnlyDocDownload(item, docItem)
                                                  }
                                                  title="Riprova a scaricare e archiviare il PDF dal sito (o da Wayback Machine)"
                                                  aria-label="Riprova download allegato"
                                                  className="w-7 h-7 inline-flex items-center justify-center text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/15 rounded-lg transition-colors disabled:opacity-50"
                                                >
                                                  {isRetryingHere ? (
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                  ) : (
                                                    <RefreshCw className="w-3.5 h-3.5" />
                                                  )}
                                                </button>
                                                <button
                                                  type="button"
                                                  disabled={isUploadingHere || isRetryingHere}
                                                  onClick={() =>
                                                    triggerCardFileUpload(
                                                      item,
                                                      parsedRef?.docType || 'manuale',
                                                      docItem
                                                    )
                                                  }
                                                  title="Salva file nell'archivio (<= 6 MB) al posto del link diretto"
                                                  aria-label="Sostituisci con file locale"
                                                  className="w-7 h-7 inline-flex items-center justify-center text-indigo-600 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/15 rounded-lg transition-colors disabled:opacity-50"
                                                >
                                                  {isUploadingHere ? (
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                  ) : (
                                                    <Upload className="w-3.5 h-3.5" />
                                                  )}
                                                </button>
                                              </>
                                            )}
                                            {!isLinkOnlyDoc && (
                                              <button
                                                type="button"
                                                disabled={downloadingDocId === docItem.id}
                                                onClick={() => void handleDownloadDoc(docItem)}
                                                title="Scarica allegato"
                                                aria-label="Scarica allegato"
                                                className="w-7 h-7 inline-flex items-center justify-center text-emerald-600 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/15 rounded-lg transition-colors disabled:opacity-50"
                                              >
                                                {downloadingDocId === docItem.id ? (
                                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                ) : (
                                                  <Download className="w-3.5 h-3.5" />
                                                )}
                                              </button>
                                            )}
                                            {!readOnly &&
                                              onUpdateResearchDocument &&
                                              isPdfFile &&
                                              Boolean(multilingualPdfMap[docItem.id]) && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  setTrimPdfModalDoc({
                                                    target: {
                                                      title: docItem.title || cardDocDisplayTitle,
                                                      fileName: resolveDocumentDisplayFileName(
                                                        docItem.fileName,
                                                        `${cardDocDisplayTitle}.pdf`,
                                                        `${cardDocDisplayTitle}.pdf`
                                                      ),
                                                      fileKey: isLinkOnlyDoc
                                                        ? undefined
                                                        : docItem.attachmentKey,
                                                      cloudUrl: docItem.cloudUrl,
                                                    },
                                                    docItem,
                                                  })
                                                }
                                                title="Estrai solo Italiano + copertina (riduci PDF)"
                                                aria-label="Riduci PDF a solo Italiano"
                                                className="w-7 h-7 inline-flex items-center justify-center text-brand-600 hover:bg-brand-50 dark:text-brand-300 dark:hover:bg-brand-500/15 rounded-lg transition-colors"
                                              >
                                                <Scissors className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                            {!readOnly && onUpdateResearchDocument && (
                                              <button
                                                type="button"
                                                disabled={togglingPinDocId === docItem.id}
                                                onClick={() => void handleToggleDocPinned(docItem)}
                                                aria-pressed={Boolean(docItem.pinned)}
                                                title={
                                                  docItem.pinned
                                                    ? 'Rimuovi dai preferiti'
                                                    : 'Aggiungi ai preferiti'
                                                }
                                                aria-label={
                                                  docItem.pinned
                                                    ? 'Rimuovi dai preferiti'
                                                    : 'Aggiungi ai preferiti'
                                                }
                                                className={`w-7 h-7 inline-flex items-center justify-center rounded-lg transition-colors disabled:opacity-50 ${
                                                  docItem.pinned
                                                    ? 'text-amber-500 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400'
                                                    : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:text-slate-500 dark:hover:text-amber-400 dark:hover:bg-amber-500/15'
                                                }`}
                                              >
                                                <Star
                                                  className={`w-3.5 h-3.5 ${
                                                    docItem.pinned ? 'fill-amber-500 dark:fill-amber-400' : ''
                                                  }`}
                                                />
                                              </button>
                                            )}
                                            {!readOnly && (onUpdateResearchDocument || onRenameResearchDocument) && (
                                              <button
                                                type="button"
                                                disabled={deletingDocId === docItem.id || isRetryingHere}
                                                onClick={() => openEditDocModal(docItem, effectiveItem)}
                                                title="Modifica allegato"
                                                aria-label="Modifica allegato"
                                                className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-sky-600 hover:bg-sky-50 dark:text-slate-500 dark:hover:text-sky-300 dark:hover:bg-sky-500/15 rounded-lg transition-colors disabled:opacity-50"
                                              >
                                                <Pencil className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                            {!readOnly && (
                                              <button
                                                type="button"
                                                disabled={deletingDocId === docItem.id || isRetryingHere}
                                                onClick={() =>
                                                  setPendingDeleteDoc({
                                                    doc: docItem,
                                                    productTitle: effectiveItem.title,
                                                  })
                                                }
                                                title="Elimina allegato"
                                                aria-label="Elimina allegato"
                                                className="w-7 h-7 inline-flex items-center justify-center text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-500 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 rounded-lg transition-colors disabled:opacity-50"
                                              >
                                                <Trash2 className="w-3.5 h-3.5" />
                                              </button>
                                            )}
                                        </div>
                                      </div>
                                    );
                                  })}
                              </div>
                            )}

                            {optionalOlderDocs.length > 0 && !readOnly && (() => {
                              const hasOlder = optionalOlderDocs.some((d) => Boolean(d.isOlderVersion));
                              const hasNormalRestorable = optionalOlderDocs.some((d) => !d.isOlderVersion);
                              const excludedHeading =
                                hasOlder && hasNormalRestorable
                                  ? `Versioni vecchie / ripristinabili (${optionalOlderDocs.length}) · spunta per includere:`
                                  : hasOlder
                                    ? `Versioni vecchie ignorate di default (${optionalOlderDocs.length}) · spunta per includere:`
                                    : `Allegati ripristinabili (${optionalOlderDocs.length}) · spunta per reincludere:`;
                              return (
                                <div className="space-y-1.5 pt-1 border-t border-dashed border-amber-300/70 dark:border-amber-500/35">
                                  <div className="text-[10px] font-medium text-amber-800 dark:text-amber-300 px-0.5">
                                    {excludedHeading}
                                  </div>
                                  <div className={isList ? 'grid grid-cols-1 md:grid-cols-2 gap-1.5' : 'space-y-1.5'}>
                                    {optionalOlderDocs.map((olderDoc) => {
                                      const mappedDocType: ArticleAttachmentType =
                                        resolveProductOfficialDocAttachmentType(olderDoc);
                                      const docMeta = getAttachmentTypeMeta(mappedDocType);
                                      const isOlder = Boolean(olderDoc.isOlderVersion);
                                      const isAttachingOlder = attachingOptionalDocUrl === olderDoc.url;
                                      const attachExcludedDoc = async () => {
                                        if (attachingOptionalDocUrl) return;
                                        const normOlderUrl = olderDoc.url.split('#')[0].toLowerCase();
                                        if (isOlder) {
                                          knownOlderDocUrlsRef.current.add(normOlderUrl);
                                        }
                                        setAttachingOptionalDocUrl(olderDoc.url);
                                        try {
                                          if (writesDisabled) {
                                            const restored = restoreSimulatedDeletedAttachment(
                                              item.id,
                                              olderDoc.url,
                                              olderDoc.restorableDocId,
                                              olderDoc.restorableAttachmentKey
                                            );
                                            if (restored) {
                                              setOptionalOlderDocsById((prev) => {
                                                const curr = prev[item.id] || [];
                                                const next = curr.filter((d) => d.url !== olderDoc.url);
                                                if (next.length === 0) {
                                                  const copy = { ...prev };
                                                  delete copy[item.id];
                                                  return copy;
                                                }
                                                return { ...prev, [item.id]: next };
                                              });
                                              return;
                                            }
                                          }
                                          const attachRes = await autoAttachInspectedDocuments(
                                            item.id,
                                            effectiveItem.title,
                                            effectiveItem.brand || effectiveItem.store,
                                            [{ ...olderDoc, excluded: false }],
                                            { upgradeLinkOnly: true }
                                          );
                                          if (
                                            writesDisabled &&
                                            attachRes.downloaded + attachRes.linked > 0
                                          ) {
                                            trackQueuedCloudDoc(item.id, olderDoc);
                                          }
                                          setOptionalOlderDocsById((prev) => {
                                            const curr = prev[item.id] || [];
                                            const next = curr.filter((d) => d.url !== olderDoc.url);
                                            if (next.length === 0) {
                                              const copy = { ...prev };
                                              delete copy[item.id];
                                              return copy;
                                            }
                                            return { ...prev, [item.id]: next };
                                          });
                                        } finally {
                                          setAttachingOptionalDocUrl(null);
                                        }
                                      };
                                      return (
                                        <div
                                          key={olderDoc.url}
                                          role="button"
                                          tabIndex={0}
                                          aria-pressed={false}
                                          onClick={() => void attachExcludedDoc()}
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' || e.key === ' ') {
                                              e.preventDefault();
                                              void attachExcludedDoc();
                                            }
                                          }}
                                          title={
                                            isOlder
                                              ? 'Versione precedente ignorata — clicca per includerla e scaricarla'
                                              : 'Allegato ripristinabile — clicca per reincluderlo e scaricarlo'
                                          }
                                          className={`flex items-center justify-between gap-2 rounded-lg sm:rounded-md min-h-[44px] sm:min-h-0 px-2.5 py-2 sm:px-2 sm:py-1.5 text-xs sm:text-[11px] border border-dashed transition-all select-none cursor-pointer ${
                                            attachingOptionalDocUrl ? 'opacity-60 pointer-events-none' : 'opacity-85 hover:opacity-100'
                                          } ${
                                            isOlder
                                              ? 'bg-amber-50/40 hover:bg-amber-100/60 dark:bg-amber-950/15 dark:hover:bg-amber-950/35 border-amber-300/80 dark:border-amber-500/40'
                                              : 'bg-slate-100/70 hover:bg-slate-200/60 dark:bg-slate-900/60 dark:hover:bg-slate-800/70 border-slate-300 dark:border-slate-700'
                                          }`}
                                        >
                                          <div className="min-w-0 flex items-center gap-2">
                                            <span
                                              className={`inline-flex items-center justify-center w-5 h-5 sm:w-4 sm:h-4 rounded border shrink-0 transition-colors ${
                                                isOlder
                                                  ? 'border-amber-400 dark:border-amber-500/70 bg-white/80 dark:bg-slate-950/40'
                                                  : 'border-slate-400 dark:border-slate-600 bg-white/80 dark:bg-slate-950/40'
                                              }`}
                                            >
                                              {isAttachingOlder && (
                                                <Loader2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 animate-spin text-amber-600 dark:text-amber-300" />
                                              )}
                                            </span>
                                            <div className="min-w-0">
                                              <div className="truncate text-slate-500 dark:text-slate-400 line-through">
                                                {olderDoc.title}
                                              </div>
                                              <div className="flex flex-wrap items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                                <span className={`px-1.5 py-0.5 rounded border ${docMeta.badgeClass}`}>
                                                  {docMeta.label}
                                                </span>
                                                <span
                                                  className={`px-1.5 py-0.5 rounded font-medium ${
                                                    isOlder
                                                      ? 'bg-amber-100 text-amber-800 border border-amber-300/80 dark:bg-amber-500/20 dark:text-amber-200 dark:border-amber-500/40'
                                                      : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                  }`}
                                                >
                                                  {isOlder ? 'Versione vecchia · ignorata' : 'Ripristinabile · clicca per includere'}
                                                </span>
                                              </div>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-1 shrink-0">
                                            <a
                                              href={olderDoc.url}
                                              target="_blank"
                                              rel="noreferrer"
                                              onClick={(e) => e.stopPropagation()}
                                              title="Apri anteprima originale in nuova scheda"
                                              aria-label="Apri anteprima originale"
                                              className="w-10 h-10 sm:w-auto sm:h-auto sm:p-1 inline-flex items-center justify-center text-sky-600 hover:bg-sky-100/80 dark:text-sky-300 dark:hover:bg-slate-800 rounded-lg sm:rounded transition-colors"
                                            >
                                              <ExternalLink className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                                            </a>
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>
                    ) : null}

                    {!isList && renderCardActionButtons(false)}
                  </div>
                  )}
                </div>
                </div>

                {isList && renderCardActionButtons(true)}

                {(isLocalDraft || hasPendingEdits) && !readOnly && (
                  <div className="px-3 py-2.5 sm:py-2 border-t border-sky-200 dark:border-sky-500/35 bg-sky-50 dark:bg-sky-950/35 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[11px]">
                    <span className="text-sky-800 dark:text-sky-200 font-medium inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-sky-500 dark:bg-sky-400 animate-pulse shrink-0" />
                      {isLocalDraft
                        ? (() => {
                            const selectedDraftDocsCount = queuedDraftDocs.filter(
                              (d) => !d.excluded
                            ).length;
                            const suffix =
                              selectedDraftDocsCount > 0
                                ? ` · ${selectedDraftDocsCount} ${
                                    selectedDraftDocsCount === 1
                                      ? 'allegato pronto'
                                      : 'allegati pronti'
                                  }`
                                : '';
                            return writesDisabled
                              ? `Bozza in pagina${suffix} · Non ancora salvata in coda locale`
                              : `Bozza in pagina${suffix} · Non ancora salvata su Firestore`;
                          })()
                        : 'Modifiche non salvate'}
                    </span>
                    <div className="w-full sm:w-auto flex items-center justify-end gap-2 sm:gap-1.5 sm:ml-auto">
                      <button
                        type="button"
                        disabled={isSavingPendingHere || savingEdit}
                        onClick={() =>
                          isLocalDraft
                            ? handleDiscardLocalDraft(item.id)
                            : handleDiscardPendingCardEdit(item.id)
                        }
                        className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3 py-2 sm:px-2 sm:py-1 text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-300 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-900/90 dark:hover:bg-slate-800 dark:border-slate-700 rounded-lg sm:rounded-md transition-colors disabled:opacity-50"
                      >
                        {isLocalDraft ? 'Scarta' : 'Annulla'}
                      </button>
                      <button
                        type="button"
                        disabled={isSavingPendingHere || savingEdit}
                        onClick={() => requestCommitPendingCardEdit(item)}
                        className="flex-1 sm:flex-none justify-center min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 px-3 py-2 sm:px-2.5 sm:py-1 font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 rounded-lg sm:rounded-md transition-colors disabled:opacity-50"
                      >
                        {isSavingPendingHere ||
                        (savingEdit && pendingEditSave?.item.id === item.id) ? (
                          <Loader2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 animate-spin" />
                        ) : (
                          <Check className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                        )}
                        <span>
                          {isSavingPendingHere ||
                          (savingEdit && pendingEditSave?.item.id === item.id)
                            ? 'Salvataggio...'
                            : 'Salva modifiche'}
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                {!isLocalDraft && !hasPendingEdits && localQueueChange && (
                  <div className="px-3 py-2 sm:py-1.5 border-t border-amber-200 dark:border-amber-500/35 bg-amber-50/90 dark:bg-amber-950/30 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-[11px]">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0 flex-1">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200 shrink-0">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500 dark:bg-amber-400 shrink-0" />
                        {localQueueChange.isNew
                          ? 'Nuovo in locale · Non ancora su Firestore'
                          : 'Modificato in locale · Non ancora su Firestore'}
                      </span>
                      {localQueueChange.details.length > 0 && (
                        <div className="flex flex-wrap items-center gap-1">
                          {localQueueChange.details.map((detail, idx) => (
                            <span
                              key={idx}
                              className="px-1.5 py-0.5 rounded bg-white/90 dark:bg-slate-900/80 border border-amber-300/80 dark:border-amber-500/40 text-[10px] font-medium text-amber-900 dark:text-amber-200"
                            >
                              {detail}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {!readOnly && localQueueChange.opIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          discardSimulatedFirestoreOps(localQueueChange.opIds);
                          dismissSiteRefreshDiff(item.id);
                          handleDiscardPendingCardEdit(item.id);
                          if (editingId === item.id) {
                            setEditingId(null);
                          }
                          setFeedback(
                            localQueueChange.isNew
                              ? `Prodotto simulato "${item.title}" eliminato dalla coda locale.`
                              : `Modifiche simulate per "${item.title}" eliminate dalla coda locale.`
                          );
                        }}
                        title={
                          localQueueChange.isNew
                            ? 'Elimina questo prodotto simulato dalla coda locale'
                            : 'Elimina le modifiche simulate di questo prodotto dalla coda locale'
                        }
                        className="inline-flex items-center justify-center gap-1.5 min-h-[40px] sm:min-h-0 px-3 py-1.5 sm:px-2 sm:py-1 text-xs sm:text-[11px] font-semibold rounded-lg sm:rounded-md border border-rose-300 bg-white/95 hover:bg-rose-50 text-rose-700 dark:border-rose-500/45 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-200 transition-colors shrink-0 ml-auto"
                      >
                        {localQueueChange.isNew ? (
                          <Trash2 className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                        ) : (
                          <RotateCcw className="w-3.5 h-3.5 sm:w-3 sm:h-3 shrink-0" />
                        )}
                        <span>
                          {localQueueChange.isNew ? 'Elimina simulato' : 'Elimina modifiche'}
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </article>
            );
              };

              const listOrGridClass =
                viewMode === 'list'
                  ? 'flex flex-col gap-3'
                  : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 items-stretch';

              if (groupByRoom) {
                const autoExpandRooms =
                  Boolean(searchText.trim()) || selectedRooms.length > 0;
                return (
                  <div className="space-y-4">
                    {orderedGroupedRooms.map((group) => {
                      const isRoomCollapsed =
                        !autoExpandRooms && Boolean(collapsedRooms[group.key]);
                      const roomContentId = `researches-room-section-${group.key}`;
                      return (
                        <section
                          key={group.key}
                          ref={isMobileViewport ? undefined : getRoomSectionRef(group.key)}
                          className={`bg-white dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden transition-all ${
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
                            className={`px-3.5 py-3 md:px-4 md:py-3.5 bg-slate-50/80 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-2 cursor-pointer hover:bg-slate-100/75 dark:hover:bg-slate-900/60 transition-colors select-none [-webkit-touch-callout:none] ${
                              !isRoomCollapsed
                                ? 'border-b border-slate-200 dark:border-slate-800'
                                : ''
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              {visibleRoomIds.length > 1 && (
                                <span
                                  role="presentation"
                                  data-section-grip="true"
                                  onClick={(e) => e.stopPropagation()}
                                  title="Trascina per riordinare la stanza"
                                  aria-label={`Trascina per riordinare ${group.label}`}
                                  className="inline-flex items-center justify-center w-8 h-8 -ml-1 rounded-lg text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/80 cursor-grab active:cursor-grabbing touch-none shrink-0 transition-colors"
                                >
                                  <GripVertical className="w-4 h-4" />
                                </span>
                              )}
                              <Home className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                              <h4 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {group.label}
                              </h4>
                              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                                ({group.items.length})
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 sm:gap-3 text-xs tabular-nums">
                              <span className="text-slate-600 dark:text-slate-400">
                                Valore:{' '}
                                <strong className="font-mono text-slate-900 dark:text-slate-100">
                                  {formatEuroIt(group.listTotal)}
                                </strong>
                              </span>
                              {group.paidCount > 0 && (
                                <span className="hidden sm:inline text-slate-600 dark:text-slate-400">
                                  Pagato:{' '}
                                  <strong className="font-mono text-emerald-600 dark:text-emerald-400">
                                    {formatEuroIt(group.paidTotal)}
                                  </strong>{' '}
                                  <span className="text-slate-500">
                                    ({group.paidCount}/{group.items.length})
                                  </span>
                                </span>
                              )}
                              {selectedRooms.length === 0 && (
                                <button
                                  type="button"
                                  data-no-section-drag="true"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedRooms([group.key]);
                                  }}
                                  className="min-h-[34px] inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:text-sky-900 bg-white hover:bg-sky-50 border border-slate-300 dark:text-sky-300 dark:hover:text-sky-200 dark:bg-slate-900 dark:hover:bg-slate-800 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap"
                                >
                                  <span className="sm:hidden">Solo</span>
                                  <span className="hidden sm:inline">Solo questa stanza</span>
                                  <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                </button>
                              )}
                              <button
                                type="button"
                                data-no-section-drag="true"
                                aria-expanded={!isRoomCollapsed}
                                aria-controls={roomContentId}
                                aria-label={
                                  isRoomCollapsed
                                    ? `Espandi stanza ${group.label}`
                                    : `Chiudi stanza ${group.label}`
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRoomCollapsed(group.key);
                                }}
                                className="w-8 h-8 inline-flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors shrink-0"
                              >
                                {isRoomCollapsed ? (
                                  <ChevronRight className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </button>
                            </div>
                          </div>

                          {!isRoomCollapsed && (
                            <div id={roomContentId} className={`p-3.5 sm:p-4 ${listOrGridClass}`}>
                              {group.items.map((item) => renderResearchCard(item))}
                            </div>
                          )}
                        </section>
                      );
                    })}
                  </div>
                );
              }

              return (
                <div className={listOrGridClass}>
                  {displayedProductResearches.map((item) => renderResearchCard(item))}
                </div>
              );
            })()}
          </>
        );
      })()}
      </div>
      </div>

      {shareItem && (
        <ShareSheetModal
          item={shareItem}
          readOnly={readOnly}
          onClose={() => setShareItem(null)}
        />
      )}

      {pendingDelete && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={deleting}
          onDismiss={() => setPendingDelete(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${pendingDelete.title}`}
        >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isLocalDraftId(pendingDelete.id)
                    ? 'Scartare questa bozza?'
                    : writesDisabled
                      ? 'Eliminare in locale (Modalità Test)?'
                      : 'Eliminare questo prodotto?'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {isLocalDraftId(pendingDelete.id) ? (
                    <>
                      Vuoi davvero rimuovere la bozza{' '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {pendingDelete.title}
                      </span>{' '}
                      ({pendingDelete.store}) dalla pagina?
                    </>
                  ) : writesDisabled ? (
                    <>
                      Modalità Test attiva (scritture Firestore disattivate): vuoi simulare la rimozione di{' '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {pendingDelete.title}
                      </span>{' '}
                      ({pendingDelete.store}) e degli eventuali file allegati in locale? L’eliminazione verrà inviata a Firestore solo quando riattiverai le scritture.
                    </>
                  ) : (
                    <>
                      Vuoi davvero rimuovere{' '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {pendingDelete.title}
                      </span>{' '}
                      ({pendingDelete.store}) e gli eventuali file allegati da Firestore?
                    </>
                  )}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 sm:pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void confirmDeleteResearch()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-xl sm:rounded-lg transition-colors"
              >
                {deleting
                  ? 'Eliminazione...'
                  : writesDisabled && !isLocalDraftId(pendingDelete.id)
                    ? 'Elimina in locale'
                    : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {pendingDeleteDoc && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={deletingDocId === pendingDeleteDoc.doc.id}
          onDismiss={() => setPendingDeleteDoc(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Eliminare ${resolveDocumentDisplayFileName(
            pendingDeleteDoc.doc.title,
            pendingDeleteDoc.doc.fileName,
            'Allegato'
          )}`}
        >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="text-base sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {writesDisabled
                    ? 'Eliminare allegato in locale (Modalità Test)?'
                    : 'Eliminare questo allegato?'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {writesDisabled ? 'Modalità Test attiva: vuoi rimuovere in locale ' : 'Vuoi davvero rimuovere '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100 break-words">
                    {resolveDocumentDisplayFileName(
                      pendingDeleteDoc.doc.title,
                      pendingDeleteDoc.doc.fileName,
                      'Allegato'
                    )}
                  </span>{' '}
                  da{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {pendingDeleteDoc.productTitle}
                  </span>{' '}
                  {writesDisabled
                    ? '(verrà rimosso da Firestore quando riattiverai le scritture)?'
                    : 'su Firestore?'}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 sm:pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={deletingDocId === pendingDeleteDoc.doc.id}
                onClick={() => setPendingDeleteDoc(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={deletingDocId === pendingDeleteDoc.doc.id}
                onClick={() => void confirmDeleteDoc()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-xl sm:rounded-lg transition-colors"
              >
                {deletingDocId === pendingDeleteDoc.doc.id
                  ? 'Eliminazione...'
                  : writesDisabled
                    ? 'Elimina in locale'
                    : 'Elimina'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {pendingEditDoc && (() => {
        const isLinkOnlyEditDoc = !pendingEditDoc.doc.fileSize && Boolean(pendingEditDoc.doc.cloudUrl);
        const issueIsoValue = italianDateToIsoInput(pendingEditDoc.issueDateInput);
        const expiryIsoValue = italianDateToIsoInput(pendingEditDoc.expiryDateInput);
        const hasLegacyIssueText =
          Boolean(pendingEditDoc.issueDateInput.trim()) && !issueIsoValue;
        const hasLegacyExpiryText =
          Boolean(pendingEditDoc.expiryDateInput.trim()) && !expiryIsoValue;

        return (
          <SwipeableSheet
            portal
            asForm
            mobileBreakpoint="sm"
            disabled={savingEditDoc}
            onSubmit={(e) => void confirmEditDoc(e)}
            onDismiss={() => {
              if (!savingEditDoc) setPendingEditDoc(null);
            }}
            backdropClassName="fixed inset-0 z-[95] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
            sheetClassName="w-full sm:max-w-lg max-h-[88dvh] flex flex-col bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden animate-sheet-slide-up"
            ariaLabel="Modifica allegato"
          >
            <div className="px-5 pt-4 pb-3 border-b border-slate-100 dark:border-spesa-border shrink-0">
              <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1.5 mb-3" />
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-2 rounded-xl bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 shrink-0">
                    <Pencil className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-base sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Modifica allegato
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {pendingEditDoc.researchItem.title}
                      {pendingEditDoc.doc.fileSize
                        ? ` · ${formatFileSize(pendingEditDoc.doc.fileSize)}`
                        : isLinkOnlyEditDoc
                          ? ' · Solo link esterno'
                          : ''}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={savingEditDoc}
                  onClick={() => setPendingEditDoc(null)}
                  aria-label="Chiudi modifica allegato"
                  className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  <X className="w-4.5 h-4.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4">
              {/* Titolo allegato */}
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Titolo allegato *
                </span>
                <input
                  type="text"
                  autoFocus
                  required
                  maxLength={120}
                  value={pendingEditDoc.titleInput}
                  onChange={(e) =>
                    setPendingEditDoc((prev) =>
                      prev ? { ...prev, titleInput: e.target.value } : null
                    )
                  }
                  placeholder="Es. Manuale istruzioni italiano, Ricevuta Amazon..."
                  className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                />
              </label>

              {/* Tipologia allegato */}
              {onUpdateResearchDocument && (
                <>
                  <div className="space-y-1.5">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Tipologia
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {ATTACHMENT_TYPE_OPTIONS.map((opt) => {
                        const selected = pendingEditDoc.docType === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() =>
                              setPendingEditDoc((prev) =>
                                prev ? { ...prev, docType: opt.value } : null
                              )
                            }
                            className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-xl sm:rounded-lg text-xs font-medium border transition-colors ${
                              selected
                                ? 'bg-sky-600 text-white border-sky-600 dark:bg-sky-400 dark:text-slate-950 dark:border-sky-400 font-semibold'
                                : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Fonte / Marca / Negozio */}
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Marca / Negozio / Fonte
                    </span>
                    <input
                      type="text"
                      maxLength={80}
                      value={pendingEditDoc.providerInput}
                      onChange={(e) =>
                        setPendingEditDoc((prev) =>
                          prev ? { ...prev, providerInput: e.target.value } : null
                        )
                      }
                      placeholder="Es. Amazon, Electrolux, MediaWorld..."
                      className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                    />
                  </label>

                  {/* Date documento e scadenza / garanzia */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Data documento
                        </label>
                        {pendingEditDoc.issueDateInput.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingEditDoc((prev) =>
                                prev ? { ...prev, issueDateInput: '' } : null
                              )
                            }
                            className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            Rimuovi
                          </button>
                        )}
                      </div>
                      {hasLegacyIssueText ? (
                        <input
                          type="text"
                          maxLength={20}
                          value={pendingEditDoc.issueDateInput}
                          onChange={(e) =>
                            setPendingEditDoc((prev) =>
                              prev ? { ...prev, issueDateInput: e.target.value } : null
                            )
                          }
                          placeholder="GG/MM/AAAA"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                        />
                      ) : (
                        <input
                          type="date"
                          value={issueIsoValue}
                          onChange={(e) =>
                            setPendingEditDoc((prev) =>
                              prev
                                ? { ...prev, issueDateInput: isoInputToItalianDate(e.target.value) }
                                : null
                            )
                          }
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                          Scadenza / Garanzia
                        </label>
                        {pendingEditDoc.expiryDateInput.trim() && (
                          <button
                            type="button"
                            onClick={() =>
                              setPendingEditDoc((prev) =>
                                prev ? { ...prev, expiryDateInput: '' } : null
                              )
                            }
                            className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                          >
                            Rimuovi
                          </button>
                        )}
                      </div>
                      {hasLegacyExpiryText ? (
                        <input
                          type="text"
                          maxLength={20}
                          value={pendingEditDoc.expiryDateInput}
                          onChange={(e) =>
                            setPendingEditDoc((prev) =>
                              prev ? { ...prev, expiryDateInput: e.target.value } : null
                            )
                          }
                          placeholder="GG/MM/AAAA"
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                        />
                      ) : (
                        <input
                          type="date"
                          value={expiryIsoValue}
                          onChange={(e) =>
                            setPendingEditDoc((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    expiryDateInput: isoInputToItalianDate(e.target.value),
                                  }
                                : null
                            )
                          }
                          className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 font-mono text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 [color-scheme:light] dark:[color-scheme:dark] focus:outline-none focus:border-brand-500"
                        />
                      )}
                    </div>
                  </div>

                  {/* Link esterno */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Link allegato (opzionale)
                      </label>
                      {pendingEditDoc.cloudUrlInput.trim() && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingEditDoc((prev) =>
                              prev ? { ...prev, cloudUrlInput: '' } : null
                            )
                          }
                          className="text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        >
                          Svuota
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      inputMode="url"
                      maxLength={1000}
                      value={pendingEditDoc.cloudUrlInput}
                      onChange={(e) =>
                        setPendingEditDoc((prev) =>
                          prev ? { ...prev, cloudUrlInput: e.target.value } : null
                        )
                      }
                      placeholder="https://..."
                      className="w-full min-h-[44px] sm:min-h-[38px] px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500"
                    />
                  </div>

                  {/* Note */}
                  <label className="block space-y-1.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Note
                    </span>
                    <textarea
                      rows={2}
                      maxLength={300}
                      value={pendingEditDoc.notesInput}
                      onChange={(e) =>
                        setPendingEditDoc((prev) =>
                          prev ? { ...prev, notesInput: e.target.value } : null
                        )
                      }
                      placeholder="Annotazioni, estensione garanzia, pagina utile..."
                      className="w-full px-3 py-2 text-base sm:text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-slate-100 focus:outline-none focus:border-brand-500 resize-none"
                    />
                  </label>

                  {/* Preferito + Sostituisci file */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={pendingEditDoc.pinned}
                      onClick={() =>
                        setPendingEditDoc((prev) =>
                          prev ? { ...prev, pinned: !prev.pinned } : null
                        )
                      }
                      className={`min-h-[42px] sm:min-h-[36px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                        pendingEditDoc.pinned
                          ? 'bg-amber-50 border-amber-300 text-amber-800 dark:bg-amber-500/15 dark:border-amber-500/40 dark:text-amber-300'
                          : 'bg-slate-50 border-slate-200 text-slate-600 dark:bg-slate-950 dark:border-slate-800 dark:text-slate-300'
                      }`}
                    >
                      <Star
                        className={`w-3.5 h-3.5 ${
                          pendingEditDoc.pinned ? 'fill-current text-amber-500' : ''
                        }`}
                      />
                      <span>{pendingEditDoc.pinned ? 'Preferito attivo' : 'Segna preferito'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={savingEditDoc || uploadingResearchId === pendingEditDoc.researchItem.id}
                      onClick={() => {
                        const targetItem = pendingEditDoc.researchItem;
                        const targetDoc = pendingEditDoc.doc;
                        const targetType = pendingEditDoc.docType;
                        setPendingEditDoc(null);
                        triggerCardFileUpload(targetItem, targetType, targetDoc);
                      }}
                      className="min-h-[42px] sm:min-h-[36px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50/80 dark:bg-indigo-950/35 text-xs font-semibold text-indigo-700 dark:text-indigo-300 disabled:opacity-50"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isLinkOnlyEditDoc ? 'Carica file' : 'Sostituisci file'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2 shrink-0">
              {!readOnly ? (
                <button
                  type="button"
                  disabled={savingEditDoc}
                  onClick={() => {
                    const targetDoc = pendingEditDoc.doc;
                    const targetTitle = pendingEditDoc.researchItem.title;
                    setPendingEditDoc(null);
                    setPendingDeleteDoc({
                      doc: targetDoc,
                      productTitle: targetTitle,
                    });
                  }}
                  aria-label="Elimina allegato"
                  className="min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:px-3 sm:py-2 text-sm sm:text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 rounded-xl sm:rounded-lg transition-colors inline-flex items-center gap-1.5 disabled:opacity-50 shrink-0"
                >
                  <Trash2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                  <span>Elimina</span>
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center justify-end gap-2 flex-1 sm:flex-initial">
                <button
                  type="button"
                  disabled={savingEditDoc}
                  onClick={() => setPendingEditDoc(null)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors disabled:opacity-50"
                >
                  Annulla
                </button>
                <button
                  type="submit"
                  disabled={savingEditDoc || !pendingEditDoc.titleInput.trim()}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 disabled:opacity-50 rounded-xl sm:rounded-lg transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  {savingEditDoc && <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />}
                  <span>{savingEditDoc ? 'Salvataggio...' : 'Salva'}</span>
                </button>
              </div>
            </div>
          </SwipeableSheet>
        );
      })()}

      {pendingRefresh && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={refreshingId === pendingRefresh.id}
          onDismiss={() => setPendingRefresh(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={`Aggiornare ${getEffectiveItem(pendingRefresh).title}`}
        >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 shrink-0">
                <RefreshCw
                  className={`w-5 h-5 ${
                    refreshingId === pendingRefresh.id ? 'animate-spin' : ''
                  }`}
                />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {writesDisabled && !isLocalDraftId(pendingRefresh.id)
                    ? 'Aggiornare il prodotto in locale?'
                    : 'Aggiornare questo prodotto?'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Vuoi ri-analizzare il link di{' '}
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {getEffectiveItem(pendingRefresh).title}
                  </span>{' '}
                  ({pendingRefresh.store}) per aggiornare i dati dal sito
                  {isLocalDraftId(pendingRefresh.id)
                    ? ' sulla bozza'
                    : writesDisabled
                      ? ' in locale (Modalità Test attiva: salvataggio su Firestore rimandato alla riattivazione)'
                      : ' su Firestore'}{' '}
                  mantenendo colore, taglia, stanza e stato selezionati?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 sm:pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={refreshingId === pendingRefresh.id}
                onClick={() => setPendingRefresh(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={refreshingId === pendingRefresh.id}
                onClick={() => void confirmRefreshResearch()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:text-slate-950 dark:bg-sky-400 dark:hover:bg-sky-300 disabled:opacity-50 rounded-xl sm:rounded-lg transition-colors"
              >
                {refreshingId === pendingRefresh.id ? 'Aggiornamento...' : 'Aggiorna'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {pendingEditSave && (
        <SwipeableSheet
          portal
          mobileBreakpoint="sm"
          disabled={savingEdit}
          onDismiss={() => setPendingEditSave(null)}
          backdropClassName="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-stone-950/60 backdrop-blur-[2px] p-0 sm:p-4 animate-sheet-backdrop-in"
          sheetClassName="w-full sm:max-w-md bg-white dark:bg-spesa-card border border-slate-200 dark:border-spesa-border-strong rounded-t-3xl sm:rounded-2xl shadow-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5 space-y-4 animate-sheet-slide-up"
          ariaLabel={pendingEditSave.payload.title}
        >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-spesa-strong rounded-full mx-auto -mt-1 mb-1" />
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-sky-100 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400 shrink-0">
                <Pencil className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base sm:text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {writesDisabled
                    ? pendingEditSave.isNewDraft
                      ? 'Salvare il nuovo prodotto in locale?'
                      : 'Salvare le modifiche in locale?'
                    : pendingEditSave.isNewDraft
                      ? 'Salvare il nuovo prodotto su Firestore?'
                      : 'Salvare le modifiche al prodotto?'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {writesDisabled ? (
                    <>
                      Modalità Test attiva (scritture su Firestore disattivate).{' '}
                      {pendingEditSave.isNewDraft ? 'Vuoi salvare in locale ' : 'Vuoi aggiornare in locale '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {pendingEditSave.payload.title}
                      </span>{' '}
                      ({pendingEditSave.payload.store})
                      {pendingEditSave.isNewDraft
                        ? ' nella coda locale? '
                        : pendingEditSave.skipProductUpdate &&
                            pendingEditSave.docTypeChanges &&
                            pendingEditSave.docTypeChanges.length > 0
                          ? ' con la nuova tipologia degli allegati? '
                          : ' con i nuovi dati? '}
                      L’operazione resterà visibile e verrà salvata su Firestore quando riattiverai le scritture.
                    </>
                  ) : (
                    <>
                      {pendingEditSave.isNewDraft ? 'Vuoi salvare ' : 'Vuoi aggiornare '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {pendingEditSave.payload.title}
                      </span>{' '}
                      ({pendingEditSave.payload.store})
                      {pendingEditSave.isNewDraft
                        ? ' tra i tuoi prodotti '
                        : pendingEditSave.skipProductUpdate &&
                            pendingEditSave.docTypeChanges &&
                            pendingEditSave.docTypeChanges.length > 0
                          ? ' salvando la nuova tipologia degli allegati '
                          : ' salvando i nuovi dati '}
                      su Firestore?
                    </>
                  )}
                </p>
                {pendingEditSave.isNewDraft &&
                  (pendingDraftFoundDocs[pendingEditSave.item.id]?.length || 0) > 0 && (() => {
                    const allQueued = pendingDraftFoundDocs[pendingEditSave.item.id] || [];
                    const queuedCount = Math.min(
                      allQueued.filter((d) => !d.excluded).length,
                      12
                    );
                    const excludedCount = allQueued.filter((d) => Boolean(d.excluded)).length;
                    if (queuedCount === 0 && excludedCount === 0) return null;
                    return (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium pt-1">
                        {queuedCount === 0
                          ? `Nessun documento rilevato verrà allegato (${excludedCount} ${excludedCount === 1 ? 'versione esclusa' : 'versioni escluse'}).`
                          : queuedCount === 1
                            ? `Verrà inoltre allegato 1 documento rilevato dal sito (disponibile anche nella pagina Documenti)${
                                excludedCount > 0 ? ` · ${excludedCount} ${excludedCount === 1 ? 'escluso' : 'esclusi'}` : ''
                              }.`
                            : `Verranno inoltre allegati ${queuedCount} documenti rilevati dal sito (disponibili anche nella pagina Documenti)${
                                excludedCount > 0 ? ` · ${excludedCount} ${excludedCount === 1 ? 'escluso' : 'esclusi'}` : ''
                              }.`}
                      </p>
                    );
                  })()}
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-3 sm:pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setPendingEditSave(null)}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 dark:text-slate-300 dark:hover:text-slate-100 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl sm:rounded-lg transition-colors disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void confirmSaveEdit()}
                className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:px-3.5 sm:py-2 text-sm sm:text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 dark:text-slate-950 dark:bg-emerald-400 dark:hover:bg-emerald-300 disabled:opacity-50 rounded-xl sm:rounded-lg transition-colors"
              >
                {savingEdit
                  ? 'Salvataggio...'
                  : writesDisabled
                    ? 'Salva in locale'
                    : 'Salva modifiche'}
              </button>
            </div>
        </SwipeableSheet>
      )}

      {(feedback || linkNotice || linkError) && (
        <div
          className="fixed bottom-[max(4.75rem,calc(env(safe-area-inset-bottom)+4.25rem))] md:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:w-full sm:max-w-md z-[85] flex flex-col gap-2 pointer-events-none"
          aria-live="polite"
        >
          {feedback && (
            <div
              role="status"
              onClick={() => {
                if (!isFeedbackPinned) {
                  setPinnedToastTexts((prev) => ({ ...prev, feedback }));
                }
              }}
              title={
                isFeedbackPinned
                  ? 'Notifica fissata: chiudila manualmente con la X'
                  : 'Clicca per fissare questa notifica e leggerla con calma'
              }
              className={`pointer-events-auto bg-emerald-50/95 dark:bg-emerald-950/95 backdrop-blur-md border border-emerald-300 dark:border-emerald-500/50 text-emerald-900 dark:text-emerald-100 rounded-xl px-3.5 py-2.5 text-xs shadow-xl flex items-start justify-between gap-2.5 transition-shadow ${
                isFeedbackPinned
                  ? 'ring-2 ring-emerald-400/80 dark:ring-emerald-400/70 select-text'
                  : 'cursor-pointer hover:ring-1 hover:ring-emerald-400/70'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <span className="block leading-relaxed break-words">{feedback}</span>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {isFeedbackPinned ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedToastTexts((prev) => ({ ...prev, feedback: null }));
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-200/70 dark:bg-emerald-500/25 text-emerald-900 dark:text-emerald-200 font-semibold hover:opacity-80"
                        title="Sblocca chiusura automatica"
                      >
                        <Pin className="w-2.5 h-2.5" />
                        <span>Fissato</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-emerald-700/80 dark:text-emerald-300/80">
                        <Pin className="w-2.5 h-2.5" />
                        <span>Clicca per fissare</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPinnedToastTexts((prev) => ({ ...prev, feedback: null }));
                  setFeedback(null);
                }}
                className="w-10 h-10 sm:w-auto sm:h-auto sm:p-0.5 inline-flex items-center justify-center rounded-lg text-emerald-700 hover:text-emerald-950 dark:text-emerald-300/80 dark:hover:text-emerald-100 shrink-0"
                aria-label="Chiudi notifica"
                title="Chiudi"
              >
                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          )}

          {linkNotice && (
            <div
              role="status"
              onClick={() => {
                if (!isLinkNoticePinned) {
                  setPinnedToastTexts((prev) => ({ ...prev, linkNotice }));
                }
              }}
              title={
                isLinkNoticePinned
                  ? 'Avviso fissato: chiudilo manualmente con la X'
                  : 'Clicca per fissare questo avviso e leggerlo con calma'
              }
              className={`pointer-events-auto bg-sky-50/95 dark:bg-sky-950/95 backdrop-blur-md border border-sky-300 dark:border-sky-500/50 text-sky-900 dark:text-sky-100 rounded-xl px-3.5 py-2.5 text-xs shadow-xl flex items-start justify-between gap-2.5 transition-shadow ${
                isLinkNoticePinned
                  ? 'ring-2 ring-sky-400/80 dark:ring-sky-400/70 select-text'
                  : 'cursor-pointer hover:ring-1 hover:ring-sky-400/70'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <span className="block leading-relaxed break-words">{linkNotice}</span>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {isLinkNoticePinned ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedToastTexts((prev) => ({ ...prev, linkNotice: null }));
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-200/70 dark:bg-sky-500/25 text-sky-900 dark:text-sky-200 font-semibold hover:opacity-80"
                        title="Sblocca chiusura automatica"
                      >
                        <Pin className="w-2.5 h-2.5" />
                        <span>Fissato</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-sky-700/80 dark:text-sky-300/80">
                        <Pin className="w-2.5 h-2.5" />
                        <span>Clicca per fissare</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPinnedToastTexts((prev) => ({ ...prev, linkNotice: null }));
                  setLinkNotice(null);
                }}
                className="w-10 h-10 sm:w-auto sm:h-auto sm:p-0.5 inline-flex items-center justify-center rounded-lg text-sky-600 hover:text-sky-900 dark:text-sky-300/80 dark:hover:text-sky-100 shrink-0"
                aria-label="Chiudi avviso"
                title="Chiudi"
              >
                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          )}

          {linkError && (
            <div
              role="alert"
              onClick={() => {
                if (!isLinkErrorPinned) {
                  setPinnedToastTexts((prev) => ({ ...prev, linkError }));
                }
              }}
              title={
                isLinkErrorPinned
                  ? 'Errore fissato: chiudilo manualmente con la X'
                  : 'Clicca per fissare questo errore e leggerlo con calma'
              }
              className={`pointer-events-auto bg-rose-50/95 dark:bg-rose-950/95 backdrop-blur-md border border-rose-300 dark:border-rose-500/50 text-rose-900 dark:text-rose-100 rounded-xl px-3.5 py-2.5 text-xs shadow-xl flex items-start justify-between gap-2.5 transition-shadow ${
                isLinkErrorPinned
                  ? 'ring-2 ring-rose-400/80 dark:ring-rose-400/70 select-text'
                  : 'cursor-pointer hover:ring-1 hover:ring-rose-400/70'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <span className="block leading-relaxed break-words">{linkError}</span>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {isLinkErrorPinned ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPinnedToastTexts((prev) => ({ ...prev, linkError: null }));
                        }}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-200/70 dark:bg-rose-500/25 text-rose-900 dark:text-rose-200 font-semibold hover:opacity-80"
                        title="Sblocca chiusura automatica"
                      >
                        <Pin className="w-2.5 h-2.5" />
                        <span>Fissato</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700/80 dark:text-rose-300/80">
                        <Pin className="w-2.5 h-2.5" />
                        <span>Clicca per fissare</span>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPinnedToastTexts((prev) => ({ ...prev, linkError: null }));
                  setLinkError(null);
                }}
                className="w-10 h-10 sm:w-auto sm:h-auto sm:p-0.5 inline-flex items-center justify-center rounded-lg text-rose-700 hover:text-rose-950 dark:text-rose-300/80 dark:hover:text-rose-100 shrink-0"
                aria-label="Chiudi errore"
                title="Chiudi"
              >
                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}
      <PdfItalianTrimModal
        target={trimPdfModalDoc?.target || null}
        onClose={() => setTrimPdfModalDoc(null)}
        onSaveTrimmedFile={async (result: PdfExtractResult) => {
          if (!trimPdfModalDoc || !onUpdateResearchDocument) return;
          const existingDoc = trimPdfModalDoc.docItem;
          const targetKey =
            existingDoc.attachmentKey ||
            `doc_${existingDoc.id}_${Date.now().toString(36).slice(-4)}`;
          const stored = await saveVaultFile(
            targetKey,
            result.file,
            result.file.name,
            'application/pdf',
            undefined,
            {
              actionLabel: 'PDF ridotto a solo Italiano',
              displayTitle: existingDoc.title,
              changedDetails: [
                `Pagine: ${result.rangeText} (${result.pageCount}/${result.originalPageCount})`,
                `${formatFileSize(result.originalSize)} → ${formatFileSize(result.newSize)}`,
              ],
            }
          );
          if (!stored.cloudSynced && !stored.savedLocallyOnly) {
            throw new Error('Impossibile salvare il PDF ridotto sul cloud.');
          }
          const { id: _ignoredId, ...rest } = existingDoc;
          const baseNote = (existingDoc.notes || '')
            .replace(/\s*·?\s*Solo IT \([^)]+\)/gi, '')
            .trim();
          const trimTag = `Solo IT (pag. ${result.rangeText})`;
          const nextNotes = baseNote ? `${baseNote} · ${trimTag}` : trimTag;
          setCachedPdfMultilingual(
            buildPdfMultilangCacheKey({
              fileKey: stored.key,
              fileSize: stored.size,
              fileName: stored.fileName,
            }),
            false
          );
          await onUpdateResearchDocument(existingDoc.id, {
            ...rest,
            attachmentKey: stored.key,
            fileName: stored.fileName,
            fileMime: stored.mimeType || 'application/pdf',
            fileSize: stored.size,
            notes: nextNotes.slice(0, 180),
          });
          setFeedback(
            `PDF "${existingDoc.title}" ridotto a solo Italiano (pag. ${result.rangeText}): ${formatFileSize(
              result.originalSize
            )} → ${formatFileSize(result.newSize)}.`
          );
        }}
      />
      <SectionDragOverlay
        dragState={roomDragState}
        visibleIds={visibleRoomIds}
        sectionMetaMap={roomSectionMetaMap}
        initialIndex={roomDragInitialIndexRef.current}
        slotPitch={roomDragSlotPitch}
        getDragSlotRef={getRoomDragSlotRef}
      />
    </div>
  );
}
